package usecase

import (
	"context"
	"testing"
	"time"

	"family-finances/internal/domain"
)

func TestHundredths(t *testing.T) {
	for _, tt := range []struct {
		s    string
		want int64
	}{
		{"0.01", 1}, {"12.3", 1230}, {"9999999999.99", 999999999999}, {"0", 0}, {"1.", 0}, {"0.001", 0}, {"-1", 0}, {"1e3", 0}, {"90000000000", 0}, {"NaN", 0},
	} {
		t.Run(tt.s, func(t *testing.T) {
			got, err := hundredths(tt.s)
			if got != tt.want || (tt.want == 0) != (err != nil) {
				t.Fatalf("got = %v, %v; want %v（精确到分或百分之一平方米）", got, err, tt.want)
			}
		})
	}
}

func TestCompareMarket(t *testing.T) {
	q := domain.AssetQuarter{Period: "2025Q1", Values: map[string]domain.Balance{domain.House: {60, 40}}}
	for _, tt := range []struct {
		name, area    string
		prices        []string
		median, price int64
		invalid       bool
	}{
		{"奇数取中位数", "100.01", []string{"15002", "15000", "15001"}, 1500100, 150025001, false},
		{"偶数先舍入到分", "1.50", []string{"0.01", "0.04", "0.05", "0.02"}, 3, 5, false},
		{"大金额", "1", []string{"9999999999.99", "9999999999.99"}, maxBalance, maxBalance, false},
		{"金额超限", "2000", []string{"9999999999.99", "9999999999.99"}, 0, 0, true},
		{"面积超限", "2000.01", []string{"1", "2"}, 0, 0, true},
	} {
		t.Run(tt.name, func(t *testing.T) {
			c := AssetChange{Code: domain.House, Area: tt.area}
			for _, n := range tt.prices {
				c.Samples = append(c.Samples, SampleInput{Date: "2024-12-31", Price: n, Selected: true})
			}
			_, v, err := CompareMarket(q, c)
			if tt.invalid {
				if err == nil {
					t.Fatal("超限必须拒绝")
				}
				return
			}
			if err != nil || v == nil || v.Median != tt.median || v.Price != tt.price || v.Difference != tt.price-100 {
				t.Fatalf("got = %+v, %v; want 中位数 %d，总额 %d", v, err, tt.median, tt.price)
			}
		})
	}
	c := AssetChange{Code: domain.Car, Samples: []SampleInput{
		{Date: "2024-12-30", Price: "10", Selected: true},
		{Date: "2024-12-31", Price: "20", Selected: true},
		{Date: "2025-03-31", Price: "30", Listing: true, Selected: true},
		{Date: "2025-03-31", Price: "40"},
	}}
	book, v, err := CompareMarket(q, c)
	if v != nil || err != nil || len(book.Samples) != 4 {
		t.Fatal("过旧、挂牌及取消选择的样本只能保留，不能参与估值")
	}
	c.Action = "adopt"
	if _, err = changeMarket(&q, c); err == nil {
		t.Fatal("不足两笔不能采用")
	}
	c.Samples[3].Selected = true
	_, v, err = CompareMarket(q, c)
	if err != nil || v == nil || v.Price != 3000 {
		t.Fatalf("90 天边界 got = %+v, %v; want 3000", v, err)
	}
	c.Samples[3].Date = "2025-04-01"
	if _, _, err = CompareMarket(q, c); err == nil {
		t.Fatal("不能引用季末之后的样本")
	}
}

func TestMarketShares(t *testing.T) {
	for _, tt := range []struct {
		name       string
		amount     int64
		base, want domain.Balance
	}{
		{"尾差归 Husband", 11, domain.Balance{1, 3}, domain.Balance{3, 8}},
		{"大金额乘法", maxBalance, domain.Balance{maxBalance, maxBalance}, domain.Balance{500000000000, 499999999999}},
		{"历史未分配", 35, domain.Balance{0, 0, 1}, domain.Balance{0, 0, 35}},
		{"首次记录", 35, domain.Balance{}, domain.Balance{0, 0, 35}},
		{"单人持有", 35, domain.Balance{0, 1}, domain.Balance{0, 35}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			if got := marketShares(tt.amount, tt.base); got != tt.want {
				t.Fatalf("got = %v; want %v", got, tt.want)
			}
		})
	}
}

func TestAssetRiskView(t *testing.T) {
	repo := &fakeTransactionRepo{bucketAmts: map[string]int64{"2024-05": 10000, "2025-04": 2000, "2025-05": 900000}, specialBuckets: map[string]int64{"2025-04": 6000000}}
	r, err := AssetRiskView(context.Background(), repo, "2025Q2", time.Date(2025, 5, 7, 0, 0, 0, 0, time.Local))
	if err != nil || r.Months != 2 || r.Monthly != 1000 || r.Start != "2024-05" || r.End != "2025-04" || repo.bucketCalls != 1 {
		t.Fatalf("got = %+v, %v; want 最近十二个完整月，排除当月和专项，日常月均 1000 分", r, err)
	}
}

func TestMarketReplacesPlanAndReverts(t *testing.T) {
	q := planFixture(t)
	q.Plans.Car = &domain.CarPlan{Year: 2023, Annual: 1200, Km: 45000, Valuation: domain.Valuation{Method: "estimate"}}
	if err := recalculate(&q); err != nil {
		t.Fatal(err)
	}
	command := AssetChange{Action: "adopt", Code: domain.Car, Samples: []SampleInput{{Date: "2026-09-15", Price: "130000", Selected: true}, {Date: "2026-09-16", Price: "150000", Selected: true}}}
	v, err := changeMarket(&q, command)
	if err != nil || v.DepreciationDifference != 420000 || len(pendingPlans(q)) != 0 {
		t.Fatalf("got = %+v, %v; want 较折旧高 420000 分，且无需重复确认", v, err)
	}
	command.Samples[0].Price = "120000"
	v, err = changeMarket(&q, command)
	if err != nil || v.Original.Total() != 14000000 || v.Price != 13500000 {
		t.Fatalf("got = %+v, %v; want 多次采用仍保留原值", v, err)
	}
	if _, err = changeMarket(&q, AssetChange{Action: "revertMarket", Code: domain.Car}); err != nil || len(pendingPlans(q)) != 1 || q.Values[domain.Car].Total() != 14000000 {
		t.Fatal("撤销应恢复待核对状态和原值")
	}
	if _, exists := q.Checked[domain.Car]; exists {
		t.Fatal("撤销后未核对的车辆不应保留核对键")
	}
	if _, err = changeMarket(&q, command); err != nil {
		t.Fatal(err)
	}
	if err = applyChange(&q, AssetChange{Action: "plan", Code: domain.Car, Plans: q.Plans}, true); err != nil || q.Markets[domain.Car].Adopted != nil || q.Values[domain.Car].Total() != 13580000 {
		t.Fatal("重新采用折旧后仍受成交估值影响")
	}
	if _, err = changeMarket(&q, command); err != nil {
		t.Fatal(err)
	}
	if _, err = changeMarket(&q, AssetChange{Action: "revertMarket", Code: domain.Car}); err != nil || !q.Checked[domain.Car] {
		t.Fatal("撤销后应保留此前已核对的折旧估值状态")
	}
}
