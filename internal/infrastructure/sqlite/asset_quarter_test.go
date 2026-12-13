package sqlite

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/pressly/goose/v3"

	"family-finances/internal/domain"
	"family-finances/internal/port"
	"family-finances/internal/usecase"
)

func TestQuarterCashCoveringIndex(t *testing.T) {
	repo := newTestAssetSnapshotRepo(t)
	plan := planFor(t, repo.db, cashGroupsSQL, "2025-01-01", "2025-04-01")
	if !strings.Contains(plan, "COVERING INDEX idx_tx_cash_flows") {
		t.Fatalf("现金汇总未走覆盖索引: %s", plan)
	}
}

func TestQuarterAtomicArchive(t *testing.T) {
	repo := newTestAssetSnapshotRepo(t)
	ctx := context.Background()
	p, _ := domain.ParsePeriod("2024Q4")
	now := time.Now()
	snap := &domain.AssetSnapshot{ID: "existing", Period: "2024Q3", CreatedAt: now, SnapshotDate: now}
	if err := repo.Upsert(ctx, snap); err != nil {
		t.Fatal(err)
	}
	// 故意复用主键，确认归档失败时核对记录也回滚。
	snap.Period = p.Label
	save := func(_ port.QuarterInput) (*domain.AssetQuarter, *domain.AssetSnapshot, error) {
		return &domain.AssetQuarter{Period: p.Label, Frozen: true}, snap, nil
	}
	if err := repo.WithQuarter(ctx, p, save); err == nil {
		t.Fatal("重复主键应导致写入失败")
	}
	var n int
	if err := repo.db.QueryRow("SELECT count(*) FROM asset_quarters").Scan(&n); err != nil || n != 0 {
		t.Fatalf("归档后残留草稿 = %d; want 0, err %v", n, err)
	}
	snap.ID = "new"
	if err := repo.WithQuarter(ctx, p, save); err != nil {
		t.Fatal(err)
	}
	if err := repo.Upsert(ctx, snap); err == nil {
		t.Fatal("旧接口不应覆盖已归档快照")
	}
}

func TestMigration017PreservesSnapshots(t *testing.T) {
	db := newMigratedDB(t)
	if err := goose.DownTo(db, "migrations", 16); err != nil {
		t.Fatal(err)
	}
	if tableExists(t, db, "asset_quarters") || columnExists(t, db, "transactions", "deferred_payment") {
		t.Fatal("降级未清理新增结构")
	}
	_, err := db.Exec(`INSERT INTO asset_snapshots(id,period,snapshot_date,data,net_worth) VALUES('old','2025Q3',CURRENT_TIMESTAMP,'{"asset.deposit":100,"asset.wealth":200}',300)`)
	if err != nil {
		t.Fatal(err)
	}
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	if err := Analyze(db); err != nil {
		t.Fatal(err)
	}
	repo := NewAssetSnapshotRepo(db)
	svc := usecase.NewAssetSnapshotService(repo)
	ctx := context.Background()
	view, err := svc.Quarter(ctx, "2025Q3", nil)
	if err != nil || !view.Frozen || !view.Legacy || view.Values[domain.Deposit].Total() != 300 {
		t.Fatalf("升级后历史快照 = %+v, err %v", view, err)
	}
	draft, err := svc.Quarter(ctx, "2026Q1", nil)
	if err != nil || draft.Frozen || draft.Previous[domain.Deposit][2] != 300 || draft.Base != "2025Q3" {
		t.Fatalf("跳季继承错误: %+v, err %v", draft, err)
	}
	sn, err := repo.GetByPeriod(ctx, "2025Q3")
	if err != nil || sn.Data["asset.wealth"] != 200 || sn.Data[domain.Deposit] != 100 {
		t.Fatalf("原始数据发生变化: %+v, err %v", sn, err)
	}
}

func TestConcurrentQuarterEdits(t *testing.T) {
	repo := newTestAssetSnapshotRepo(t)
	svc := usecase.NewAssetSnapshotService(repo)
	ctx := context.Background()
	view, err := svc.Quarter(ctx, "2024Q1", nil)
	if err != nil {
		t.Fatal(err)
	}
	start := make(chan struct{})
	done := make(chan error, 2)
	for i := int64(1); i <= 2; i++ {
		go func() {
			<-start
			_, err := svc.Quarter(ctx, "2024Q1", &usecase.AssetChange{Action: "opening", Amounts: []int64{i, i}, Version: view.Version})
			done <- err
		}()
	}
	close(start)
	a, b := <-done, <-done
	if (a == nil) == (b == nil) || !(errors.Is(a, port.ErrQuarterConflict) || errors.Is(b, port.ErrQuarterConflict)) {
		t.Fatalf("两个并发请求应只成功一个，得到 %v 和 %v", a, b)
	}
	got, err := svc.Quarter(ctx, "2024Q1", nil)
	if err != nil || got.Opening[0] == 0 || got.Opening[0] != got.Opening[1] {
		t.Fatalf("并发写入不完整: %v %v", got.Opening, err)
	}
}
