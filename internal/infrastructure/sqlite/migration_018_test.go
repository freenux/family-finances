package sqlite

import (
	"context"
	"github.com/pressly/goose/v3"
	"testing"
)

func TestMarketAuditMigration018(t *testing.T) {
	db := newMigratedDB(t)
	if err := goose.DownTo(db, "migrations", 17); err != nil {
		t.Fatal(err)
	}
	if tableExists(t, db, "market_audit") || !tableExists(t, db, "asset_quarters") {
		t.Fatal("回滚 018 只能移除审计表")
	}
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := NewMarketAuditRepo(db)
	ctx := context.Background()
	id, err := repo.BeginMarket(ctx, "market.invalid", []string{"city", "community"})
	if err != nil {
		t.Fatal(err)
	}
	if err = repo.FinishMarket(ctx, id, "success"); err != nil {
		t.Fatal(err)
	}
	rows, err := NewMarketAuditRepo(db).RecentMarket(ctx)
	if err != nil || len(rows) != 1 || rows[0].Time == "" || rows[0].Host != "market.invalid" || rows[0].Fields != "city,community" || rows[0].Status != "success" {
		t.Fatalf("got = %v, %v; want 单条持久化外发记录", rows, err)
	}
}
