package usecase

import (
	"family-finances/internal/domain"
	"family-finances/internal/port"
	"testing"
)

func planFixture(t *testing.T) domain.AssetQuarter {
	t.Helper()
	p, _ := domain.ParsePeriod("2026Q3")
	base := &domain.AssetQuarter{Period: "2026Q2", Values: map[string]domain.Balance{
		domain.Cash: {9200000, 5800000}, domain.Equity: {18500000, 11500000},
		domain.House: shared(320000000), domain.Car: shared(14000000),
		domain.Mortgage: shared(124000000), domain.Pension: {8500000, 6500000},
		domain.Deposit: {18000000, 12000000},
	}}
	q, err := loadQuarter(p, port.QuarterInput{Base: base, Previous: &domain.AssetSnapshot{Period: base.Period}})
	if err != nil {
		t.Fatal(err)
	}
	return q
}

func TestQuarterPlans(t *testing.T) {
	q := planFixture(t)
	q.Flows.Income = domain.Pair{8200000, 0}
	q.Transfer = domain.Pair{1200000, 800000}
	q.Checked[domain.Equity] = true
	q.Values[domain.Equity] = domain.Balance{20200000, 12600000}
	q.Plans = domain.AssetPlans{
		House: &domain.HousePlan{Area: 12000, Unit: 2600000, Valuation: domain.Valuation{Method: "estimate"}},
		Car:   &domain.CarPlan{Year: 2023, Km: 45000, Annual: 1200, Valuation: domain.Valuation{Method: "estimate"}},
		Debt:  &domain.LoanPlan{Kind: "fixed", Rate: 310, Months: 240},
		Fund:  &domain.FundPlan{A: 250000, B: 180000, Offset: 100000},
		Bank:  &domain.DepositPlan{Due: "2026-09-20", Mode: "pending", Principal: 10000000, Rate: 180, Months: 12},
	}
	if err := recalculate(&q); err != nil {
		t.Fatal(err)
	}
	if len(pendingPlans(q)) != 3 || q.Impact.Interest != 958102 || q.Impact.Car != 13580000 || q.Values[domain.House].Total() != 320000000 {
		t.Fatalf("推算 = %+v; want 利息 958102，车辆 13580000，未确认估值不计入", q.Impact)
	}
	if err := applyChange(&q, AssetChange{Action: "archive"}, true); err == nil {
		t.Fatal("不能跳过到期核对")
	}
	q.Plans.Bank.Mode = "cash"
	q.Checked[domain.House] = true
	q.Checked[domain.Car] = true
	for i := 0; i < 2; i++ {
		if err := recalculate(&q); err != nil {
			t.Fatal(err)
		}
		n := netChanges(q)
		if n != (NetChanges{Surplus: 8200000, Investment: 980000, Contributions: 1290000, LoanInterest: -958102, House: -8000000, Car: -420000}) {
			t.Fatalf("归因 = %+v; want 原型中六项变动相加为 1091898 分，校准和其他为零", n)
		}
		data := map[string]int64{}
		for k, v := range q.Values {
			data[k] = v.Total()
		}
		if got := ComputeNetWorth(data); got != 301091898 {
			t.Fatalf("净资产 = %d; want 301091898", got)
		}
	}
	q.Checked[domain.Cash] = true
	q.Plans.Debt.Extra = 500000
	q.Plans.Fund.Draw = 70000
	if err := recalculate(&q); err != nil {
		t.Fatal(err)
	}
	if q.Checked[domain.Cash] || netChanges(q).Other != 0 {
		t.Fatal("提前还款与提取要重新核对现金，不能改变净资产")
	}
	q.Plans.Debt.Recorded = true
	q.Plans.Bank.Recorded = true
	q.Plans.Fund.Recorded = true
	q.Flows.Other[0] += q.Impact.Principal + q.Impact.Interest - q.Plans.Fund.Offset
	q.Flows.Income[0] += q.Impact.Returned + q.Plans.Fund.Draw
	before := q.Estimate.Total()
	if err := recalculate(&q); err != nil {
		t.Fatal(err)
	}
	if q.Estimate.Total() != before || netChanges(q).Surplus != 8200000 || netChanges(q).Other != 0 {
		t.Fatalf("已有流水时不能重复计算: %+v", netChanges(q))
	}
}

func TestLoanSchedule(t *testing.T) {
	tests := []struct {
		name, kind                               string
		rate, months, extra, principal, interest int64
	}{
		{"等额本金", "equal", 1200, 12, 500, 3500, 330},
		{"零利率", "fixed", 0, 12, 500, 3500, 0},
		{"不足三期", "equal", 1200, 2, 0, 12000, 180},
		{"到期付清", "fixed", 500, 1, 0, 12000, 50},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var out domain.PlanImpact
			err := loanSchedule(12000, domain.LoanPlan{Kind: tt.kind, Rate: tt.rate, Months: tt.months, Extra: tt.extra}, &out)
			if err != nil || out.Principal != tt.principal || out.Interest != tt.interest || int64(len(out.Parts)) != min(tt.months, 3) {
				t.Fatalf("还款 = %+v, %v; want 本金 %d 利息 %d", out, err, tt.principal, tt.interest)
			}
		})
	}
}

func TestMaturity(t *testing.T) {
	tests := []struct {
		mode       string
		cash, bank int64
	}{
		{"cash", 101800, 0}, {"principal", 1800, 100000}, {"renew", 0, 101800}, {"pending", 0, 100000},
	}
	for _, tt := range tests {
		t.Run(tt.mode, func(t *testing.T) {
			q := planFixture(t)
			q.Plans.Bank = &domain.DepositPlan{Due: "2026-09-30", Owner: 1, Principal: 100000, Rate: 180, Months: 12, Mode: tt.mode}
			for i := 0; i < 2; i++ {
				if err := recalculate(&q); err != nil {
					t.Fatal(err)
				}
				if q.Estimate[1] != 5800000+tt.cash || q.Estimate[0] != 9200000 || q.Values[domain.Deposit][1] != 11900000+tt.bank {
					t.Fatalf("到期 = %+v; want Wife 活期增加 %d，本金及留存利息 %d", q.Impact, tt.cash, tt.bank)
				}
			}
		})
	}
}

func TestRejectPlan(t *testing.T) {
	tests := []struct {
		name  string
		plans domain.AssetPlans
	}{
		{"负面积", domain.AssetPlans{House: &domain.HousePlan{Area: -1}}},
		{"未来上牌", domain.AssetPlans{Car: &domain.CarPlan{Year: 2027, Valuation: domain.Valuation{Method: "old"}}}},
		{"超期", domain.AssetPlans{Debt: &domain.LoanPlan{Kind: "fixed", Months: 481}}},
		{"提前还款超额", domain.AssetPlans{Debt: &domain.LoanPlan{Kind: "equal", Months: 1, Extra: 1}}},
		{"冲抵超额", domain.AssetPlans{Fund: &domain.FundPlan{Offset: 1}}},
		{"一方余额不足", domain.AssetPlans{Fund: &domain.FundPlan{Draw: 14000000}}},
		{"越季", domain.AssetPlans{Bank: &domain.DepositPlan{Mode: "cash", Due: "2026-10-01", Principal: 10, Months: 1}}},
		{"成员错误", domain.AssetPlans{Bank: &domain.DepositPlan{Mode: "cash", Due: "2026-07-01", Owner: 2, Principal: 10, Months: 1}}},
		{"本金超额", domain.AssetPlans{Bank: &domain.DepositPlan{Mode: "renew", Due: "2026-07-01", Principal: 18000001, Months: 1}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			q := planFixture(t)
			q.Plans = tt.plans
			if err := recalculate(&q); err == nil {
				t.Fatal("无效计划未拒绝")
			}
		})
	}
}

func TestPlanBasisAndLegacyAttribution(t *testing.T) {
	q := planFixture(t)
	q.Values[domain.Mortgage] = shared(120000000)
	q.Values[domain.Pension] = shared(16000000)
	q.Values[domain.Deposit] = shared(31000000)
	q.Manual = nil
	if n := netChanges(q); n.Other != 6000000 {
		t.Fatalf("一期归档调整 = %d; want 6000000", n.Other)
	}
	q = planFixture(t)
	q.Plans.Debt = &domain.LoanPlan{Kind: "equal", Months: 120}
	if err := recalculate(&q); err != nil {
		t.Fatal(err)
	}
	p, _ := domain.ParsePeriod(q.Period)
	newer := &domain.AssetSnapshot{Period: "2026Q2", Data: map[string]int64{domain.Mortgage: 98000000}}
	q.Base = "2026Q1"
	got, err := loadQuarter(p, port.QuarterInput{Previous: newer, Saved: &q})
	if err != nil || !got.ReviewBasis || got.Values[domain.Mortgage] != q.Values[domain.Mortgage] {
		t.Fatalf("补录基准后应保留原计划并提示核对，got = %+v err = %v", got, err)
	}
}
