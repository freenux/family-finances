package usecase

import (
	"context"
	"time"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

type RiskBaseline struct {
	Monthly    int64
	Months     int
	Start, End string
}

// AssetRiskView 只取截至快照季末已结束的 12 个自然月。零支出月份提示用户核对覆盖范围。
func AssetRiskView(ctx context.Context, tx port.TransactionRepo, label string, now time.Time) (RiskBaseline, error) {
	var out RiskBaseline
	p, err := domain.ParsePeriod(label)
	if err != nil {
		return out, err
	}
	now = now.In(p.End.Location())
	if now.Before(p.End) {
		p.End = time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	}
	buckets := buildMonthBuckets(p, 12)
	out.Start, out.End = buckets[0].Label, buckets[11].Label
	daily, special, err := tx.SumByBuckets(ctx, buckets, domain.DirectionExpense, domain.AccountFamily)
	if err != nil {
		return out, err
	}
	series, _ := scopeAmountSeries(daily, special, domain.ScopeDaily)
	var amount int64
	for _, b := range series {
		if b.Amount > 0 {
			out.Months++
		}
		amount += b.Amount
	}
	out.Monthly = ratio(amount, 1, 12)
	return out, nil
}
