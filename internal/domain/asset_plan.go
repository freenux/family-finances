package domain

// 只保留家庭汇总和计算参数。利率为基点，金额为分，面积为百分之一平方米。
type AssetPlans struct {
	House *HousePlan
	Car   *CarPlan
	Debt  *LoanPlan
	Fund  *FundPlan
	Bank  *DepositPlan
}

type Valuation struct {
	Method string // estimate / manual / old
	Manual int64
}

type HousePlan struct {
	Valuation
	Area, Unit int64
}

type CarPlan struct {
	Valuation
	Model, Year, Km, Annual int64
}

type LoanPlan struct {
	Kind                string // fixed 等额本息 / equal 等额本金
	Rate, Months, Extra int64
	Recorded            bool
}

type FundPlan struct {
	A, B, Offset, Draw int64
	Recorded           bool
}

type DepositPlan struct {
	Due, Mode               string
	Principal, Rate, Months int64
	Owner                   int
	Recorded                bool
}

type Installment struct {
	Principal, Interest int64
}

type PlanImpact struct {
	House, Car, CarRate               int64
	Parts                             []Installment
	Principal, Interest, Contribution int64
	Gain, Returned                    int64
	Due                               bool
	// 各项对现金推算值的实际影响，已包含在流水里的部分不再加减。
	Payments, Withdrawals, Receipts Pair
}

func (p Pair) Total() int64 { return p[0] + p[1] }
