-- +goose Up
-- 草稿和归档时的核对依据。只有已确认的家庭总额进入 asset_snapshots。
CREATE TABLE asset_quarters (
  period TEXT PRIMARY KEY,
  payload TEXT NOT NULL
);
ALTER TABLE transactions ADD COLUMN deferred_payment INTEGER NOT NULL DEFAULT 0;
CREATE INDEX idx_tx_cash_flows ON transactions
  (occurred_at, status, account, direction, category_id, special_id, source, deferred_payment, amount);

-- +goose Down
DROP INDEX idx_tx_cash_flows;
ALTER TABLE transactions DROP COLUMN deferred_payment;
DROP TABLE asset_quarters;
