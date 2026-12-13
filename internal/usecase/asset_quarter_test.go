package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

func TestQuarterCash(t *testing.T) {
	p, _ := domain.ParsePeriod("2025Q1")
	tests := []struct {
		name  string
		group port.CashGroup
		want  domain.Balance
	}{
		{"微信支出", port.CashGroup{Source: domain.SourceWechat}, domain.Balance{900, 2000}},
		{"支付宝专项仍扣现金", port.CashGroup{Source: domain.SourceAlipay, Special: true}, domain.Balance{900, 2000}},
		{"信用支付不提前扣活期", port.CashGroup{Deferred: true}, domain.Balance{1000, 2000}},
		{"待审核不计", port.CashGroup{Status: domain.TxStatusPendingReview}, domain.Balance{1000, 2000}},
		{"排除不计", port.CashGroup{Status: domain.TxStatusExcluded}, domain.Balance{1000, 2000}},
		{"配偶收入", port.CashGroup{Direction: domain.DirectionIncome, Account: domain.AccountWife}, domain.Balance{1000, 2100}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			g := tt.group
			if g.Account == "" {
				g.Account = domain.AccountHusband
			}
			if g.Status == "" {
				g.Status = domain.TxStatusConfirmed
			}
			if g.Direction == "" {
				g.Direction = domain.DirectionExpense
			}
			g.Count = 1
			g.Amount = 100
			q, err := loadQuarter(p, port.QuarterInput{Groups: []port.CashGroup{g}})
			if err != nil {
				t.Fatal(err)
			}
			if err = applyChange(&q, AssetChange{Action: "opening", Amounts: []int64{1000, 2000}}, true); err != nil {
				t.Fatal(err)
			}
			if got := q.Values[domain.Cash]; got != tt.want {
				t.Fatalf("现金 = %v; want %v", got, tt.want)
			}
		})
	}
}

func TestQuarterSalaryAndCorrections(t *testing.T) {
	p, _ := domain.ParsePeriod("2025Q1")
	salary := port.CashGroup{Month: "2025-01", Category: "income.salary.husband", Direction: domain.DirectionIncome, Status: domain.TxStatusConfirmed, Account: domain.AccountHusband, Amount: 135}
	in := port.QuarterInput{Groups: []port.CashGroup{salary, salary}}
	q, err := loadQuarter(p, in)
	if err != nil {
		t.Fatal(err)
	}
	apply := func(c AssetChange) {
		t.Helper()
		if err := applyChange(&q, c, true); err != nil {
			t.Fatal(err)
		}
	}
	apply(AssetChange{Action: "salary", Amounts: []int64{300, 200}, Paid: [][]bool{{true, true}, {true, false}, {false, false}}})
	if q.Salary != (domain.Pair{570, 200}) {
		t.Fatalf("工资 = %v; want [570 200]，同月实收优先", q.Salary)
	}
	apply(AssetChange{Action: "transfer", Amounts: []int64{30, 100}})
	if got := q.Values[domain.Cash].Total() + q.Values[domain.Equity].Total(); got != 770 {
		t.Fatalf("转入投资后净资产 = %d; want 770", got)
	}
	apply(AssetChange{Action: "balance", Code: domain.Cash, Amounts: []int64{530, 109}})
	in.Saved = &q
	copy, err := loadQuarter(p, in)
	if err != nil || copy.Values[domain.Cash].Total() != 639 || !copy.Checked[domain.Cash] {
		t.Fatalf("未保留校准值: %+v %v", copy, err)
	}
	salary.Month = "2025-02"
	in.Groups = append(in.Groups, salary)
	updated, err := loadQuarter(p, in)
	if err != nil || updated.Checked[domain.Cash] || updated.Estimate[0] != 375 {
		t.Fatalf("新工资替换计划后应重新核对: %+v %v", updated, err)
	}
}

func TestQuarterRejectsBadInput(t *testing.T) {
	svc := NewAssetSnapshotService(&fakeAssetSnapshotRepo{})
	ctx := context.Background()
	svc.now = func() time.Time { return time.Date(2025, 1, 1, 0, 0, 0, 0, time.Local) }
	for _, period := range []string{"", "2025-01", "2025", "2025Q01", "2025Q0", "2025Q+1"} {
		if _, err := svc.Quarter(ctx, period, nil); err == nil {
			t.Errorf("错误期间 %q 未拒绝", period)
		}
	}
	tests := []struct {
		name string
		cmd  AssetChange
	}{
		{"缺少成员", AssetChange{Action: "opening", Amounts: []int64{1}}},
		{"负数", AssetChange{Action: "balance", Code: domain.Cash, Amounts: []int64{-1, 2}}},
		{"未知科目", AssetChange{Action: "balance", Code: "other", Amounts: []int64{1, 2}}},
		{"重复合并项", AssetChange{Action: "balance", Code: "asset.wealth", Amounts: []int64{1, 2}}},
		{"海外超限", AssetChange{Action: "balance", Code: domain.Equity, Amounts: []int64{1, 2}, Overseas: 4}},
		{"不完整月份", AssetChange{Action: "salary", Amounts: []int64{1, 2}, Paid: [][]bool{{true}}}},
		{"超限", AssetChange{Action: "opening", Amounts: []int64{maxBalance + 1, 2}}},
		{"未核对", AssetChange{Action: "archive"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			v, err := svc.Quarter(ctx, "2024Q4", nil)
			if err != nil {
				t.Fatal(err)
			}
			tt.cmd.Version = v.Version
			var invalid AssetInputError
			if _, err = svc.Quarter(ctx, v.Period, &tt.cmd); !errors.As(err, &invalid) {
				t.Fatalf("err = %v; want 业务校验失败", err)
			}
		})
	}
}

func TestQuarterNotClosed(t *testing.T) {
	repo := &fakeAssetSnapshotRepo{}
	svc := NewAssetSnapshotService(repo)
	ctx := context.Background()
	svc.now = func() time.Time { return time.Date(2025, 3, 31, 23, 59, 59, 0, time.Local) }
	v, err := svc.Quarter(ctx, "2025Q1", nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, code := range []string{domain.Cash, domain.Equity} {
		v, err = svc.Quarter(ctx, "2025Q1", &AssetChange{Action: "balance", Code: code, Amounts: []int64{0, 0}, Version: v.Version})
		if err != nil {
			t.Fatal(err)
		}
	}
	if _, err = svc.Quarter(ctx, v.Period, &AssetChange{Action: "archive", Version: v.Version}); err == nil {
		t.Fatal("未结束的季度不应允许归档")
	}
}

func TestLegacyQuarter(t *testing.T) {
	p, _ := domain.ParsePeriod("2025Q1")
	sn := &domain.AssetSnapshot{Period: "2024Q3", Data: map[string]int64{
		"asset.cash": 10, "asset.mmf": 20, "asset.deposit": 30, "asset.wealth": 40, "asset.equity_cn": 50, "asset.equity_global": 60}}
	for _, in := range []port.QuarterInput{{Current: sn}, {Previous: sn}} {
		q, err := loadQuarter(p, in)
		if err != nil {
			t.Fatal(err)
		}
		for code, want := range map[string]int64{domain.Cash: 30, domain.Equity: 110, domain.Deposit: 70} {
			if got := q.Values[code]; got != (domain.Balance{0, 0, want}) {
				t.Fatalf("旧数据 %s = %v; want 未分配 %d", code, got, want)
			}
		}
		if q.Frozen != (in.Current != nil) {
			t.Fatal("旧快照应只读，新草稿应可编辑")
		}
	}
}
