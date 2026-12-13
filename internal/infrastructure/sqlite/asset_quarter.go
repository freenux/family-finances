package sqlite

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	driver "modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

// 全口径，专项单列。按账单当地月份分组，避免 UTC 转换把月初工资算到上月。
const cashGroupsSQL = `
SELECT substr(occurred_at,1,7), account, source, direction, status,
       coalesce(category_id,''), special_id IS NOT NULL, deferred_payment,
       sum(amount), count(*)
FROM transactions
WHERE occurred_at >= ? AND occurred_at < ? AND status <> 'excluded'
GROUP BY 1,2,3,4,5,6,7,8`

func quarterInputs(ctx context.Context, tx *sql.Tx, p domain.Period) (port.QuarterInput, error) {
	var in port.QuarterInput
	snapshot := func(condition string) (*domain.AssetSnapshot, error) {
		sn, err := scanSnapshot(tx.QueryRowContext(ctx, selectSnapshotSQL+condition, p.Label))
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return &sn, err
	}
	book := func(q, arg string) (*domain.AssetQuarter, error) {
		var payload string
		err := tx.QueryRowContext(ctx, q, arg).Scan(&payload)
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		if err != nil {
			return nil, err
		}
		var v domain.AssetQuarter
		if err = json.Unmarshal([]byte(payload), &v); err != nil {
			return nil, err
		}
		return &v, nil
	}
	const byPeriod = "SELECT payload FROM asset_quarters WHERE period = ?"
	var err error
	if in.Saved, err = book(byPeriod, p.Label); err != nil {
		return in, err
	}
	if in.Current, err = snapshot(" WHERE period = ?"); err != nil {
		return in, err
	}
	if in.Current != nil && in.Saved != nil {
		return in, nil
	}
	if in.Previous, err = snapshot(" WHERE period < ? ORDER BY period DESC LIMIT 1"); err != nil {
		return in, err
	}
	start := p.Start
	if in.Previous != nil {
		if in.Base, err = book(byPeriod, in.Previous.Period); err != nil {
			return in, err
		}
		base, err := domain.ParsePeriod(in.Previous.Period)
		if err != nil {
			return in, err
		}
		start = base.End
	}
	if in.Current != nil {
		return in, nil
	}
	if in.Saved == nil {
		prior, err := book("SELECT payload FROM asset_quarters WHERE period < ? ORDER BY period DESC LIMIT 1", p.Label)
		if err != nil {
			return in, err
		}
		if prior != nil {
			in.Plan = prior.Pay
		}
	}
	rows, err := tx.QueryContext(ctx, cashGroupsSQL, start, p.End)
	if err != nil {
		return in, err
	}
	defer rows.Close()
	for rows.Next() {
		var g port.CashGroup
		if err := rows.Scan(&g.Month, &g.Account, &g.Source, &g.Direction, &g.Status, &g.Category, &g.Special, &g.Deferred, &g.Amount, &g.Count); err != nil {
			return in, err
		}
		in.Groups = append(in.Groups, g)
	}
	return in, rows.Err()
}

func (r *AssetSnapshotRepo) WithQuarter(ctx context.Context, p domain.Period, update port.QuarterUpdate) (result error) {
	// WAL 读事务升级为写事务时，其他连接可能已经提交了新流水。
	defer func() {
		var e *driver.Error
		if errors.As(result, &e) && e.Code()&0xff == sqlite3.SQLITE_BUSY {
			result = port.ErrQuarterConflict
		}
	}()
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	in, err := quarterInputs(ctx, tx, p)
	if err != nil {
		return err
	}
	draft, snap, err := update(in)
	if err != nil || draft == nil {
		return err
	}
	if in.Current != nil {
		return errors.New("已归档的快照不可修改")
	}
	data, err := json.Marshal(draft)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO asset_quarters(period,payload) VALUES(?,?)
 ON CONFLICT(period) DO UPDATE SET payload=excluded.payload`, p.Label, string(data))
	if err != nil {
		return err
	}
	if snap != nil {
		data, err = json.Marshal(snap.Data)
		if err != nil {
			return err
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO asset_snapshots(id,period,snapshot_date,data,net_worth,created_at)
 VALUES(?,?,?,?,?,?)`, snap.ID, p.Label, snap.SnapshotDate, string(data), snap.NetWorth, snap.CreatedAt)
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}
