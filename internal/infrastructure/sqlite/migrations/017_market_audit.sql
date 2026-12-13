-- +goose Up
CREATE TABLE market_audit (
    id INTEGER PRIMARY KEY,
    attempted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    host TEXT NOT NULL,
    fields TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','success','failed','timeout'))
);

-- +goose Down
DROP TABLE market_audit;
