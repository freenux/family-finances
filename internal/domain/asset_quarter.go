package domain

// 两个成员按 Husband、Wife 排列。旧快照没有归属信息，第三项只保留其未分配金额。
type Balance [3]int64
type Pair [2]int64

func (b Balance) Total() int64 { return b[0] + b[1] + b[2] }

const (
	Cash    = "asset.cash"
	Equity  = "asset.equity_cn"
	Deposit = "asset.deposit"
)

// 资产页按合并后的科目录入，报表仍可读取原有的历史快照。
var QuarterCatalog = []AssetAccount{
	{Cash, "现金及活期", "asset", 1},
	{Equity, "股票及基金", "asset", 2},
	{Deposit, "定期存款及银行理财", "asset", 3},
	{"asset.pension", "公积金及养老金", "asset", 4},
	{"asset.house", "自住房产", "asset", 5},
	{"asset.gold", "黄金及另类", "asset", 6},
	{"liability.mortgage", "房贷余额", "liability", 7},
	{"liability.consumer", "信用卡及消费贷", "liability", 8},
}

func CombinedCode(code string) string {
	switch code {
	case "asset.mmf":
		return Cash
	case "asset.wealth":
		return Deposit
	case "asset.equity_global":
		return Equity
	}
	return code
}

type CashFlows struct {
	Matched                                        [3]Pair // 按月的实际工资
	Income, Wechat, Alipay, Other, Special, Credit Pair
	Pending                                        int
}

type AssetQuarter struct {
	Period, Base      string
	Previous, Values  map[string]Balance
	Checked           map[string]bool
	Pay, Transfer     Pair
	Paid              [3][2]bool
	Opening, Estimate Balance
	Salary            Pair
	Overseas          int64
	Flows             CashFlows
	Frozen, Legacy    bool
}
