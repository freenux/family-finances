package usecase

import (
	"math/big"
	"time"

	"family-finances/internal/domain"
)

func bounded(values ...int64) bool {
	for _, v := range values {
		if v < 0 || v > maxBalance {
			return false
		}
	}
	return true
}

// 所有货币运算四舍五入到分。乘法和等额本息幂运算使用大整数。
func rounded(n, d *big.Int) int64 {
	half := new(big.Int).Rsh(d, 1)
	return half.Add(n, half).Quo(half, d).Int64()
}

func ratio(n, a, b int64) int64 {
	return rounded(new(big.Int).Mul(big.NewInt(n), big.NewInt(a)), big.NewInt(b))
}

func shared(n int64) domain.Balance {
	return domain.Balance{(n + 1) / 2, n / 2}
}

// 房贷按原比例分配。
func distribute(n int64, base domain.Balance) domain.Balance {
	if base.Total() == 0 {
		return shared(n)
	}
	if base[2] != 0 {
		return domain.Balance{0, 0, n}
	}
	a := ratio(n, base[0], base.Total())
	return domain.Balance{a, n - a}
}

func loanSchedule(start int64, plan domain.LoanPlan, out *domain.PlanImpact) error {
	months, rate := plan.Months, plan.Rate
	if start <= 0 || start > 2*maxBalance {
		return AssetInputError("请先在资产明细填写还款前的房贷本金")
	}
	if months < 1 || months > 480 || rate < 0 || rate > 2000 || !bounded(plan.Extra) || (plan.Kind != "fixed" && plan.Kind != "equal") {
		return AssetInputError("请检查还款方式、利率、期数和提前还款金额")
	}
	const base = 120000
	payment := ratio(start, 1, months)
	if plan.Kind == "fixed" && rate > 0 {
		up := new(big.Int).Exp(big.NewInt(base+rate), big.NewInt(months), nil)
		down := new(big.Int).Exp(big.NewInt(base), big.NewInt(months), nil)
		down.Sub(up, down).Mul(down, big.NewInt(base))
		payment = rounded(up.Mul(up, big.NewInt(start*rate)), down)
	}
	debt := start
	for m := int64(0); m < min(months, 3) && debt > 0; m++ {
		fee := ratio(debt, rate, base)
		principal := payment
		if plan.Kind == "fixed" {
			principal -= fee
		}
		principal = min(debt, max(principal, 0))
		if m == months-1 {
			principal = debt
		}
		out.Parts = append(out.Parts, domain.Installment{Principal: principal, Interest: fee})
		debt -= principal
		out.Interest += fee
	}
	if plan.Extra > debt {
		return AssetInputError("提前还款不能超过正常还款后的剩余本金")
	}
	out.Principal = start - debt + plan.Extra
	return nil
}

func valuation(q *domain.AssetQuarter, code string, v domain.Valuation, estimate int64) error {
	if !bounded(v.Manual, estimate) {
		return AssetInputError("估值超出范围")
	}
	switch v.Method {
	case "estimate":
		if estimate <= 0 {
			return AssetInputError("缺少估值依据，请补充参数或改为手动估值")
		}
	case "manual":
		estimate = v.Manual
	case "old":
		return nil
	default:
		return AssetInputError("请选择估值方式")
	}
	if q.Checked[code] {
		q.Values[code] = marketShares(estimate, q.Values[code])
	}
	return nil
}

func valuations(q *domain.AssetQuarter, p domain.Period) error {
	if h := q.Plans.House; h != nil {
		if h.Area < 0 || h.Area > 200000 || h.Unit < 0 || h.Unit > 50000000 {
			return AssetInputError("面积或参考单价超出范围")
		}
		q.Impact.House = ratio(h.Area, h.Unit, 100)
		if err := valuation(q, domain.House, h.Valuation, q.Impact.House); err != nil {
			return err
		}
	}
	if c := q.Plans.Car; c != nil {
		age := int64(p.Start.Year()) - c.Year
		if c.Model < 0 || c.Model > 2 || c.Year < 1980 || age < 0 || c.Km < 0 || c.Km > 2000000 || c.Annual < 0 || c.Annual > 5000 {
			return AssetInputError("请检查车型、上牌年份、里程和折旧率")
		}
		// 与原型一致，里程差按万公里取整，恰好半万时向上取整。
		diff := (c.Km - 15000*age + 5000)
		step := diff / 10000
		if diff < 0 && diff%10000 != 0 {
			step--
		}
		rate := min(int64(6000), max(int64(0), c.Annual+(3-age)*75+step*50))
		start := q.Values[domain.Car].Total()
		q.Impact.CarRate = rate
		q.Impact.Car = start - ratio(start, rate, 40000)
		return valuation(q, domain.Car, c.Valuation, q.Impact.Car)
	}
	return nil
}

func housing(q *domain.AssetQuarter) error {
	out := &q.Impact
	var total, extra, offset int64
	debt := q.Values[domain.Mortgage]
	if l := q.Plans.Debt; l != nil {
		if err := loanSchedule(debt.Total(), *l, out); err != nil {
			return err
		}
		total = out.Principal + out.Interest
		extra = l.Extra
		q.Values[domain.Mortgage] = distribute(debt.Total()-out.Principal, debt)
	}
	if f := q.Plans.Fund; f != nil {
		if !bounded(f.A, f.B, f.Offset, f.Draw) || f.Offset > total-extra {
			return AssetInputError("请检查金额，公积金冲抵不能超过本季正常月供")
		}
		offset = f.Offset
		balance := q.Values[domain.Pension]
		if balance[2] != 0 {
			return AssetInputError("请先在资产明细分配两人的公积金余额")
		}
		out.Contribution = 3 * (f.A + f.B)
		for i, v := range (domain.Pair{f.A, f.B}) {
			balance[i] += 3*v - shared(offset)[i] - shared(f.Draw)[i]
			if !bounded(balance[i]) {
				return AssetInputError("一方公积金余额不足或超限，请核对均摊的冲抵和提取金额")
			}
			if !f.Recorded {
				out.Withdrawals[i] = shared(f.Draw)[i]
			}
		}
		q.Values[domain.Pension] = balance
	}
	if l := q.Plans.Debt; l != nil && !l.Recorded {
		paid := distribute(total-offset, debt)
		if paid[2] != 0 {
			paid = shared(total - offset)
		}
		out.Payments = domain.Pair{paid[0], paid[1]}
	}
	return nil
}

func maturity(q *domain.AssetQuarter, p domain.Period) error {
	d := q.Plans.Bank
	if d == nil {
		return nil
	}
	date, err := time.ParseInLocation(time.DateOnly, d.Due, p.Start.Location())
	if err != nil || date.Before(p.Start) {
		return AssetInputError("到期日不得早于本季开始日")
	}
	if d.Owner < 0 || d.Owner > 1 || !bounded(d.Principal) || d.Principal == 0 || d.Months < 1 || d.Months > 120 || d.Rate < 0 || d.Rate > 2000 {
		return AssetInputError("请检查持有人、本金、利率和存期")
	}
	balance := q.Values[domain.Deposit]
	if balance[2] != 0 || balance[d.Owner] < d.Principal {
		return AssetInputError("请先在资产明细填写持有人到期前的定期存款及银行理财余额，本金不能超过该余额")
	}
	q.Impact.Due = date.Before(p.End)
	if d.Mode == "pending" {
		return nil
	}
	if !q.Impact.Due {
		return AssetInputError("未到期的存款只能保存提醒")
	}
	gain := ratio(d.Principal, d.Months*d.Rate, 120000)
	q.Impact.Gain = gain
	switch d.Mode {
	case "cash":
		q.Impact.Returned = d.Principal + gain
	case "principal":
		q.Impact.Returned = gain
	case "renew":
	default:
		return AssetInputError("请选择到期去向")
	}
	if !d.Recorded {
		q.Impact.Receipts[d.Owner] = q.Impact.Returned
	}
	balance[d.Owner] += gain - q.Impact.Returned
	if !bounded(balance[d.Owner]) {
		return AssetInputError("续存余额超出范围")
	}
	q.Values[domain.Deposit] = balance
	return nil
}

// 每次从相同的起点重算，不能在上一次推算结果上重复扣款。
func calculatePlans(q *domain.AssetQuarter) error {
	p, err := domain.ParsePeriod(q.Period)
	if err != nil {
		return err
	}
	q.Impact = domain.PlanImpact{}
	for _, code := range planCodes {
		if v, ok := q.Manual[code]; ok {
			q.Values[code] = v
		} else if v, ok := q.Previous[code]; ok {
			q.Values[code] = v
		} else {
			delete(q.Values, code)
		}
	}
	if err := valuations(q, p); err != nil {
		return err
	}
	if err := housing(q); err != nil {
		return err
	}
	return maturity(q, p)
}

var planCodes = []string{domain.House, domain.Car, domain.Mortgage, domain.Pension, domain.Deposit}

func changePlan(q *domain.AssetQuarter, c AssetChange) error {
	clearMarket(q, c.Code)
	plans := c.Plans
	clear := c.Action == "remove"
	if clear {
		plans = domain.AssetPlans{}
	}
	var valid bool
	switch c.Code {
	case domain.House:
		q.Plans.House = plans.House
		valid = plans.House != nil
	case domain.Car:
		q.Plans.Car = plans.Car
		valid = plans.Car != nil
	case domain.Mortgage:
		q.Plans.Debt = plans.Debt
		valid = plans.Debt != nil
	case domain.Pension:
		q.Plans.Fund = plans.Fund
		valid = plans.Fund != nil
	case domain.Deposit:
		q.Plans.Bank = plans.Bank
		valid = plans.Bank != nil
	default:
		return AssetInputError("未知的资产计划")
	}
	if !clear && !valid {
		return AssetInputError("请填写对应的计划参数")
	}
	if c.Code == domain.House || c.Code == domain.Car {
		_, manual := q.Manual[c.Code]
		q.Checked[c.Code] = valid || manual
	}
	if err := recalculate(q); err != nil {
		return err
	}
	if loan := q.Plans.Debt; c.Code == domain.Mortgage && loan != nil && !loan.Recorded && loan.Extra > 0 && (q.Estimate[0] < 0 || q.Estimate[1] < 0) {
		return AssetInputError("一方预计活期不足，请先核对工资、期初余额或提前还款金额")
	}
	return nil
}

// 只从紧邻的已归档季度延续计划。一次性操作和核对状态均不延续。
func carryPlans(q *domain.AssetQuarter, base *domain.AssetQuarter, p domain.Period) {
	if base == nil || base.Period != p.Previous().Label {
		return
	}
	prev := base.Plans
	q.Plans.House = prev.House
	if prev.Car != nil && base.Values[domain.Car].Total() > 0 {
		car := *prev.Car
		car.Method = "estimate"
		q.Plans.Car = &car
	}
	if prev.Debt != nil && prev.Debt.Months > 3 && base.Values[domain.Mortgage].Total() > 0 {
		loan := *prev.Debt
		loan.Months -= 3
		loan.Extra = 0
		loan.Recorded = false
		q.Plans.Debt = &loan
	}
	if f := prev.Fund; f != nil && bounded(base.Values[domain.Pension][0]+3*f.A, base.Values[domain.Pension][1]+3*f.B) {
		q.Plans.Fund = &domain.FundPlan{A: f.A, B: f.B}
	}
	if prev.Bank == nil || prev.Bank.Mode == "cash" {
		return
	}
	bank := *prev.Bank
	if bank.Mode != "pending" {
		due, _ := time.Parse(time.DateOnly, bank.Due)
		month := time.Date(due.Year(), due.Month()+time.Month(bank.Months), 1, 0, 0, 0, 0, time.UTC)
		end := month.AddDate(0, 1, -1)
		bank.Due = month.AddDate(0, 0, min(due.Day(), end.Day())-1).Format(time.DateOnly)
		if bank.Mode == "renew" {
			bank.Principal += base.Impact.Gain
		}
		bank.Mode = "pending"
		bank.Recorded = false
	}
	if len(bank.Due) == len(time.DateOnly) && bank.Due >= p.Start.Format(time.DateOnly) {
		q.Plans.Bank = &bank
	}
}

func pendingPlans(q domain.AssetQuarter) []string {
	var pending []string
	if q.Plans.House != nil && !q.Checked[domain.House] {
		pending = append(pending, domain.House)
	}
	if q.Plans.Car != nil && !q.Checked[domain.Car] {
		pending = append(pending, domain.Car)
	}
	if q.Impact.Due && q.Plans.Bank.Mode == "pending" {
		pending = append(pending, domain.Deposit)
	}
	return pending
}

type NetChanges struct {
	Surplus, Investment, Contributions, LoanInterest, House, Car, Calibration, Other int64
}

func netChanges(q domain.AssetQuarter) NetChanges {
	v := q.Values
	diff := func(code string) int64 { return v[code].Total() - q.Previous[code].Total() }
	f := q.Flows
	x := q.Impact
	n := NetChanges{
		Surplus:       q.Salary.Total() + f.Income.Total() - f.Wechat.Total() - f.Alipay.Total() - f.Special.Total() - f.Other.Total(),
		Investment:    diff(domain.Equity) - q.Transfer.Total() + x.Gain,
		Contributions: x.Contribution, LoanInterest: -x.Interest,
		House: diff(domain.House), Car: diff(domain.Car),
		Calibration: v[domain.Cash].Total() - q.Estimate.Total(),
	}
	if l := q.Plans.Debt; l != nil && l.Recorded {
		n.Surplus += x.Principal + x.Interest
		if q.Plans.Fund != nil {
			n.Surplus -= q.Plans.Fund.Offset
		}
	}
	if d := q.Plans.Bank; d != nil && d.Recorded {
		n.Surplus -= x.Returned
	}
	if fund := q.Plans.Fund; fund != nil && fund.Recorded {
		n.Surplus -= fund.Draw
	}
	// 单独统计非计划变动，便于核对各项之和与快照净变化是否一致。
	n.Other = q.Opening.Total() - q.Previous[domain.Cash].Total()
	for _, a := range domain.QuarterCatalog {
		change := diff(a.Code)
		switch a.Code {
		case domain.Cash, domain.Equity, domain.House, domain.Car:
			continue
		case domain.Deposit:
			change -= x.Gain - x.Returned
		case domain.Pension:
			if fund := q.Plans.Fund; fund != nil {
				change -= x.Contribution - fund.Offset - fund.Draw
			}
		case domain.Mortgage:
			change += x.Principal
		}
		if a.Group == "liability" {
			change = -change
		}
		n.Other += change
	}
	return n
}
