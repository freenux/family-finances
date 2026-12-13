package usecase

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"maps"
	"strings"

	"github.com/google/uuid"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

type AssetInputError string

func (e AssetInputError) Error() string { return string(e) }

type AssetChange struct {
	Action   string
	Version  string
	Code     string
	Amounts  []int64
	Paid     [][]bool
	Overseas int64
	Plans    domain.AssetPlans
	Preview  bool
	Area     string
	Samples  []SampleInput
}

type QuarterView struct {
	domain.AssetQuarter
	Version      string
	History      []NetWorthPoint
	Closed       bool
	PendingPlans []string
	Changes      NetChanges
	Comparison   *domain.MarketEvidence `json:",omitempty"`
}

func quarterVersion(q domain.AssetQuarter) string {
	b, _ := json.Marshal(q)
	return fmt.Sprintf("%x", sha256.Sum256(b))
}

// Quarter 用同一份流水和期初余额计算页面和归档。只保存用户明确确认的修改。
func (s *AssetSnapshotService) Quarter(ctx context.Context, label string, change *AssetChange) (QuarterView, error) {
	var view QuarterView
	p, err := domain.ParsePeriod(label)
	if err != nil || p.Type != domain.PeriodQuarterly || len(label) != 6 || p.Label != label || p.Start.Year() < 1000 || domain.CurrentQuarter(p.Start).Label != label {
		return view, AssetInputError("请选择有效季度")
	}
	now := s.now()
	view.Closed = !now.Before(p.End)
	err = s.repo.WithQuarter(ctx, p, func(in port.QuarterInput) (*domain.AssetQuarter, *domain.AssetSnapshot, error) {
		q, err := loadQuarter(p, in)
		if err != nil {
			return nil, nil, err
		}
		view.AssetQuarter = q
		view.Version = quarterVersion(q)
		if change == nil {
			return nil, nil, nil
		}
		if change.Preview && change.Action != "plan" && change.Action != "samples" {
			return nil, nil, AssetInputError("仅支持预览资产计划或成交比对")
		}
		if q.Frozen {
			return nil, nil, AssetInputError("已确认的快照不能修改")
		}
		if change.Version != view.Version {
			return nil, nil, port.ErrQuarterConflict
		}
		if change.Action == "samples" || change.Action == "adopt" || change.Action == "revertMarket" {
			view.Comparison, err = changeMarket(&q, *change)
		} else {
			err = applyChange(&q, *change, view.Closed)
		}
		if err != nil {
			return nil, nil, err
		}
		view.AssetQuarter = q
		view.Version = quarterVersion(q)
		if change.Preview {
			return nil, nil, nil
		}
		if !q.Frozen {
			return &q, nil, nil
		}
		data := map[string]int64{}
		for code, v := range q.Values {
			data[code] = v.Total()
		}
		data[domain.Equity] -= q.Overseas
		data["asset.equity_global"] = q.Overseas
		return &q, &domain.AssetSnapshot{ID: uuid.NewString(), Period: label, SnapshotDate: p.End.AddDate(0, 0, -1), CreatedAt: now, Data: data, NetWorth: ComputeNetWorth(data)}, nil
	})
	if err != nil {
		return QuarterView{}, err
	}
	view.PendingPlans = pendingPlans(view.AssetQuarter)
	view.Changes = netChanges(view.AssetQuarter)
	if change == nil {
		snaps, err := s.repo.ListAll(ctx)
		if err != nil {
			return QuarterView{}, err
		}
		for _, sn := range snaps {
			view.History = append(view.History, NetWorthPoint{Period: sn.Period, NetWorth: sn.NetWorth})
		}
	}
	return view, nil
}

func oldBalances(sn *domain.AssetSnapshot) map[string]domain.Balance {
	data := map[string]domain.Balance{}
	if sn == nil {
		return data
	}
	for k, n := range sn.Data {
		key := domain.CombinedCode(k)
		b := data[key]
		b[2] += n
		data[key] = b
	}
	return data
}

func loadQuarter(p domain.Period, in port.QuarterInput) (domain.AssetQuarter, error) {
	q := domain.AssetQuarter{Period: p.Label, Pay: in.Plan, Checked: map[string]bool{}}
	if in.Saved != nil {
		q = *in.Saved
		if in.Current != nil {
			return q, nil
		}
		q.Checked = maps.Clone(q.Checked)
		if q.Checked == nil {
			q.Checked = map[string]bool{}
		}
		q.Markets = maps.Clone(q.Markets)
	}
	previous := oldBalances(in.Previous)
	if in.Base != nil {
		previous = maps.Clone(in.Base.Values)
	}
	q.Previous = previous
	if q.Manual == nil {
		q.Manual = map[string]domain.Balance{}
		// 一期草稿只有已核对的期末余额。
		for _, code := range planCodes {
			if q.Checked[code] {
				q.Manual[code] = q.Values[code]
			}
		}
	} else {
		q.Manual = maps.Clone(q.Manual)
	}
	if in.Current != nil {
		q.Legacy = true
		q.Frozen = true
		q.Values = oldBalances(in.Current)
		if in.Previous != nil {
			q.Base = in.Previous.Period
		}
		return q, nil
	}
	if in.Previous != nil {
		if in.Saved == nil {
			carryPlans(&q, in.Base, p)
		} else if q.Base != in.Previous.Period {
			// 补录了更近的快照，保留已填写的计划参数，重新核对估值。
			for code, b := range q.Markets {
				if b.Adopted != nil {
					clearMarket(&q, code)
					delete(q.Checked, code)
				}
			}
			if q.Plans.House != nil {
				delete(q.Checked, domain.House)
			}
			if q.Plans.Car != nil {
				delete(q.Checked, domain.Car)
			}
			// 原计划使用的本金或公积金可能已经变化。保留旧基数供用户核对。
			for code, active := range map[string]bool{
				domain.Mortgage: q.Plans.Debt != nil,
				domain.Pension:  q.Plans.Fund != nil,
				domain.Deposit:  q.Plans.Bank != nil,
				domain.Car:      q.Plans.Car != nil,
			} {
				if _, manual := q.Manual[code]; active && !manual && in.Saved.Previous[code] != previous[code] {
					q.Manual[code] = in.Saved.Previous[code]
					q.ReviewBasis = true
				}
			}
			delete(q.Checked, domain.Cash)
			delete(q.Checked, domain.Equity)
		}
		q.Base = in.Previous.Period
		q.Opening = previous[domain.Cash]
		if !q.Checked[domain.Equity] {
			q.Overseas = in.Previous.Data["asset.equity_global"]
		}
	}
	values := maps.Clone(previous)
	for code := range q.Checked {
		values[code] = q.Values[code]
	}
	q.Values = values
	flows, err := cashFlows(p, in.Groups)
	if err != nil {
		return q, err
	}
	q.Flows = flows
	err = recalculate(&q)
	return q, err
}

// 全口径现金流。已确认工资按成员和月份优先于计划，消费按支付方式排除未还的信用消费。
func cashFlows(p domain.Period, groups []port.CashGroup) (domain.CashFlows, error) {
	var f domain.CashFlows
	var volume int64
	for _, g := range groups {
		if g.Status == domain.TxStatusPendingReview {
			f.Pending += g.Count
			continue
		}
		if g.Status != domain.TxStatusConfirmed || !g.Account.IsStorageAccount() {
			continue
		}
		if g.Amount < 0 || g.Amount > 1_000_000_000_000_000-volume {
			return f, AssetInputError("流水金额超出可计算范围")
		}
		volume += g.Amount
		i := 0
		if g.Account == domain.AccountWife {
			i = 1
		}
		if g.Direction == domain.DirectionIncome {
			matched := false
			if strings.HasPrefix(g.Category, "income.salary.") {
				for m := range f.Matched {
					if g.Month == p.Start.AddDate(0, m, 0).Format("2006-01") {
						f.Matched[m][i] += g.Amount
						matched = true
						break
					}
				}
			}
			if !matched {
				f.Income[i] += g.Amount
			}
			continue
		}
		switch {
		case g.Deferred:
			f.Credit[i] += g.Amount
		case g.Special:
			f.Special[i] += g.Amount
		case g.Source == domain.SourceWechat:
			f.Wechat[i] += g.Amount
		case g.Source == domain.SourceAlipay:
			f.Alipay[i] += g.Amount
		default:
			f.Other[i] += g.Amount
		}
	}
	return f, nil
}

func recalculate(q *domain.AssetQuarter) error {
	if err := calculatePlans(q); err != nil {
		return err
	}
	for code, b := range q.Markets {
		if b.Adopted != nil {
			q.Values[code] = b.Adopted.Shares
		}
	}
	f := q.Flows
	old := q.Estimate
	q.Estimate = q.Opening
	q.Salary = domain.Pair{}
	for i, pay := range q.Pay {
		for m, row := range f.Matched {
			if row[i] > 0 {
				q.Salary[i] += row[i]
			} else if q.Paid[m][i] {
				q.Salary[i] += pay
			}
		}
		q.Estimate[i] += q.Salary[i] + f.Income[i] - f.Wechat[i] - f.Alipay[i] - f.Special[i] - f.Other[i] - q.Transfer[i]
		q.Estimate[i] += q.Impact.Receipts[i] + q.Impact.Withdrawals[i] - q.Impact.Payments[i]
	}
	if old != q.Estimate {
		delete(q.Checked, domain.Cash)
	}
	if !q.Checked[domain.Cash] {
		q.Values[domain.Cash] = q.Estimate
	}
	if !q.Checked[domain.Equity] {
		stock := q.Previous[domain.Equity]
		for i, n := range q.Transfer {
			stock[i] += n
		}
		q.Values[domain.Equity] = stock
	}
	return nil
}

const maxBalance int64 = 999_999_999_999

func applyChange(q *domain.AssetQuarter, c AssetChange, closed bool) error {
	if c.Action == "undo" {
		clearMarket(q, c.Code)
		if (c.Code != domain.House || q.Plans.House == nil) && (c.Code != domain.Car || q.Plans.Car == nil) {
			return AssetInputError("没有可撤销的估值")
		}
		delete(q.Checked, c.Code)
		return recalculate(q)
	}
	if c.Action == "plan" || c.Action == "remove" {
		return changePlan(q, c)
	}
	if c.Action == "archive" {
		if len(pendingPlans(*q)) != 0 {
			return AssetInputError("请先核对房车估值和到期存款")
		}
		if !closed {
			return AssetInputError("季度结束后才能归档，草稿已保留")
		}
		if !q.Checked[domain.Cash] || !q.Checked[domain.Equity] {
			return AssetInputError("请先核对现金和股票市值")
		}
		q.Frozen = true
		return nil
	}
	if len(c.Amounts) != 2 {
		return AssetInputError("请填写两人的金额")
	}
	for _, n := range c.Amounts {
		if n > maxBalance || n < -maxBalance || (n < 0 && c.Action != "transfer") {
			return AssetInputError("金额超出范围")
		}
	}
	pair := domain.Pair(c.Amounts)
	switch c.Action {
	case "salary":
		if len(c.Paid) != 3 {
			return AssetInputError("请确认三个月的到账情况")
		}
		q.Pay = pair
		for m, row := range c.Paid {
			if len(row) != 2 {
				return AssetInputError("请确认两人的到账情况")
			}
			for i, paid := range row {
				q.Paid[m][i] = paid && q.Flows.Matched[m][i] == 0
			}
		}
	case "transfer":
		if q.Transfer != pair {
			delete(q.Checked, domain.Equity)
		}
		q.Transfer = pair
	case "opening":
		if q.Base != "" {
			return AssetInputError("已有历史快照，不能覆盖期初余额")
		}
		q.Opening = domain.Balance{pair[0], pair[1]}
	case "balance":
		found := false
		for _, a := range domain.QuarterCatalog {
			if a.Code == c.Code {
				found = true
				break
			}
		}
		if !found {
			return AssetInputError("未知的资产科目")
		}
		if c.Code == domain.Equity {
			if c.Overseas < 0 || c.Overseas > pair[0]+pair[1] {
				return AssetInputError("海外权益不能超过股票及基金总市值")
			}
			q.Overseas = c.Overseas
		}
		clearMarket(q, c.Code)
		q.Values[c.Code] = domain.Balance{pair[0], pair[1]}
		switch c.Code {
		case domain.House:
			q.Plans.House = nil
		case domain.Car:
			q.Plans.Car = nil
		}
		for _, code := range planCodes {
			if code == c.Code {
				q.Manual[code] = q.Values[code]
			}
		}
		q.Checked[c.Code] = true
	default:
		return AssetInputError("不支持的更新操作")
	}
	return recalculate(q)
}
