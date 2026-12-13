package sqlite

import (
	"context"
	"database/sql"
	"strings"

	"family-finances/internal/port"
)

type MarketAuditRepo struct{ db *sql.DB }

func NewMarketAuditRepo(db *sql.DB) *MarketAuditRepo { return &MarketAuditRepo{db} }
func (r *MarketAuditRepo) BeginMarket(ctx context.Context, host string, keys []string) (int64, error) {
	res, err := r.db.ExecContext(ctx, "INSERT INTO market_audit(host,fields) VALUES(?,?)", host, strings.Join(keys, ","))
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}
func (r *MarketAuditRepo) FinishMarket(ctx context.Context, id int64, status string) error {
	_, err := r.db.ExecContext(ctx, "UPDATE market_audit SET status=? WHERE id=?", status, id)
	return err
}
func (r *MarketAuditRepo) RecentMarket(ctx context.Context) ([]port.MarketAudit, error) {
	rows, err := r.db.QueryContext(ctx, "SELECT attempted_at,host,fields,status FROM market_audit ORDER BY id DESC LIMIT 50")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []port.MarketAudit
	for rows.Next() {
		var v port.MarketAudit
		if err := rows.Scan(&v.Time, &v.Host, &v.Fields, &v.Status); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}
