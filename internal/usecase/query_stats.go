package usecase

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

// StatsView 给 /api/stats 返回的结构，和前端 statsPage() 使用的叶子结构对齐。
type StatsView struct {
	Period           string             `json:"period"`
	Granularity      string             `json:"granularity"` // month|quarter|year
	Direction        string             `json:"direction"`   // income|expense
	Account          string             `json:"account"`     // husband|wife|family
	Scope            string             `json:"scope"`       // daily|all|special；饼图/构成/对比条/Top 榜单全部跟随它变化
	Total            int64              `json:"total"`
	SettledThrough   string             `json:"settledThrough"`
	SettledDays      int                `json:"settledDays"`
	Categories       []StatsCategorySeg `json:"categories"`
	MonthlyCompare   []StatsBucket      `json:"monthlyCompare"`
	QuarterlyCompare []StatsBucket      `json:"quarterlyCompare"`
	TopTransactions  []StatsTopTx       `json:"topTransactions"`
}

type StatsCategorySeg struct {
	CategoryID string   `json:"category_id"`
	Name       string   `json:"name"`
	Amount     int64    `json:"amount"`
	Color      string   `json:"color"`
	YoY        *float64 `json:"yoy"`
	Chain      *float64 `json:"chain,omitempty"`
}

type StatsBucket struct {
	Label string `json:"label"`
	// Amount 该请求口径下的金额：daily→日常额；all→日常+专项；special→专项额。
	// Chain/YoY 也是基于这个同一口径重算的，不是恒定日常——切到"全部"或"仅专项"时数值会跟着变。
	Amount int64    `json:"amount"`
	Chain  *float64 `json:"chain"` // 环比：相对上一期（同口径）的增长率，小数（0.12 = +12%）；基期金额为 0 时为 nil
	YoY    *float64 `json:"yoy"`   // 同比：相对去年同期（同口径）的增长率，小数；基期金额为 0 时为 nil
	// Special 语义统一为"Amount 里属于专项的那一截"，三种口径下含义不同：
	//   daily   → nil（日常口径下没有专项部分，前端不画斜纹）
	//   all     → 专项金额（该期无专项时为 nil）
	//   special → 等于 Amount（前端：实心段 = Amount－Special，斜纹段 = Special，仅专项口径下实心段自然为 0）
	Special *int64 `json:"special"`
}

type StatsTopTx struct {
	ID       string `json:"id"`
	Date     string `json:"date"` // "05-08"
	Who      string `json:"who"`  // counterparty
	Desc     string `json:"desc"` // description + note 组合
	Amount   int64  `json:"amount"`
	Category string `json:"category"` // 二级科目名
	Account  string `json:"account"`
	Special  string `json:"special"` // 所属专项名；空 = 日常开支
}

// 分类颜色：稳定分配，前端用它画饼图 + 分类列表（Stripe 品牌色系，见 DESIGN.md）
var statsPalette = []string{
	"#533afd", "#ea2261", "#1c1e54", "#f96bee", "#9b6829",
	"#665efd", "#64748d", "#4434d4", "#b9b9f9", "#0d253d",
	"#2e2b8c", "#d9b06a",
}

type QueryStats struct {
	txRepo port.TransactionRepo
}

func NewQueryStats(tx port.TransactionRepo) *QueryStats {
	return &QueryStats{txRepo: tx}
}

// Execute 聚合一个周期（月/季/年）×方向×账户×口径的完整统计视图。
// topLimit 传 <=0 时默认 10。
//
// 各部分口径：
//   - 饼图/构成跟随 scope，统计至上月底；
//   - 月/季对比条也跟随 scope——Amount/Chain/YoY 都基于该口径重算；Special 字段是
//     "Amount 里的专项那一截"，供前端叠斜纹段（语义见 StatsBucket 注释）；
//   - 本期 Top 流水使用构成的结算区间和口径。
func (uc *QueryStats) Execute(ctx context.Context, p domain.Period, dir domain.Direction, account domain.Account, scope domain.Scope, topLimit int, now time.Time) (StatsView, error) {
	if topLimit <= 0 {
		topLimit = 10
	}
	if dir != domain.DirectionIncome && dir != domain.DirectionExpense {
		return StatsView{}, fmt.Errorf("invalid direction: %s", dir)
	}

	settled := p
	if cutoff := domain.CurrentMonth(now).Start; cutoff.Before(settled.End) {
		settled.End = cutoff
	}
	segs, total, err := uc.categoryComposition(ctx, settled, dir, account, scope)
	if err != nil {
		return StatsView{}, err
	}
	var settledThrough string
	var settledDays int
	if settled.Start.Before(settled.End) {
		settledThrough = settled.End.AddDate(0, -1, 0).Format("2006-01")
		// 用日历日期计算天数，避免夏令时影响日均值。
		start := time.Date(settled.Start.Year(), settled.Start.Month(), 1, 0, 0, 0, 0, time.UTC)
		end := time.Date(settled.End.Year(), settled.End.Month(), 1, 0, 0, 0, 0, time.UTC)
		settledDays = int(end.Sub(start) / (24 * time.Hour))
	}

	// 2. 月度/季度对比桶：显示 N 期；为算同比/环比，额外多查基期。
	//    月度：显示 6 个，YoY 基期取 12 个月前 → 连查 18 个月；
	//    季度：显示 4 个，YoY 基期取 4 个季度前 → 连查 8 个季度。
	const (
		monthShow = 6
		quartShow = 4
	)
	//    不管请求的 scope 是什么，月桶、季桶各只查一次，一次同时拿回 daily + special
	//    两组（见 port.TransactionRepo.SumByBuckets）；展示用的 Amount/Special 序列
	//    由 scopeAmountSeries 按 scope 在内存里拼出来。
	monthlyAll := buildMonthBuckets(p, monthShow+12)
	quarterlyAll := buildQuarterBuckets(p, quartShow+4)
	monthlyDaily, monthlySpecial, err := uc.txRepo.SumByBuckets(ctx, monthlyAll, dir, account)
	if err != nil {
		return StatsView{}, err
	}
	quarterlyDaily, quarterlySpecial, err := uc.txRepo.SumByBuckets(ctx, quarterlyAll, dir, account)
	if err != nil {
		return StatsView{}, err
	}
	monthlyAmount, monthlySpecialSeg := scopeAmountSeries(monthlyDaily, monthlySpecial, scope)
	quarterlyAmount, quarterlySpecialSeg := scopeAmountSeries(quarterlyDaily, quarterlySpecial, scope)
	monthly := bucketsToStatsWithCompare(monthlyAmount, monthShow, 12)
	quarterly := bucketsToStatsWithCompare(quarterlyAmount, quartShow, 4)
	attachSpecial(monthly, monthlySpecialSeg)
	attachSpecial(quarterly, quarterlySpecialSeg)

	// 3. 本期 Top 流水
	var tops []port.TopTransaction
	if settledDays > 0 {
		tops, err = uc.txRepo.TopTransactions(ctx, settled, dir, account, scope, topLimit)
		if err != nil {
			return StatsView{}, err
		}
	}
	topOut := make([]StatsTopTx, 0, len(tops))
	for _, t := range tops {
		desc := t.Description
		if t.Note != "" {
			if desc != "" {
				desc = desc + "（" + t.Note + "）"
			} else {
				desc = t.Note
			}
		}
		catName := t.CategoryName
		if catName == "" {
			catName = "未分类"
		}
		topOut = append(topOut, StatsTopTx{
			ID:       t.ID,
			Date:     t.OccurredAt.Format("01-02"),
			Who:      firstNonEmpty(t.Counterparty, "—"),
			Desc:     desc,
			Amount:   t.Amount,
			Category: catName,
			Account:  string(t.Account),
			Special:  t.SpecialName,
		})
	}

	return StatsView{
		Period:           p.Label,
		Granularity:      granLabel(p.Type),
		Direction:        string(dir),
		Account:          string(account),
		Scope:            string(scope),
		Total:            total,
		SettledThrough:   settledThrough,
		SettledDays:      settledDays,
		Categories:       segs,
		MonthlyCompare:   monthly,
		QuarterlyCompare: quarterly,
		TopTransactions:  topOut,
	}, nil
}

func (uc *QueryStats) categoryComposition(ctx context.Context, p domain.Period, dir domain.Direction, account domain.Account, scope domain.Scope) ([]StatsCategorySeg, int64, error) {
	segs := []StatsCategorySeg{}
	if !p.Start.Before(p.End) {
		return segs, 0, nil
	}
	aggs, err := uc.txRepo.AggregateByCategory(ctx, p, account, scope)
	if err != nil {
		return nil, 0, err
	}
	var total int64
	for _, a := range aggs {
		if a.Amount != 0 && strings.HasPrefix(a.ParentID, string(dir)+".") {
			segs = append(segs, StatsCategorySeg{CategoryID: a.CategoryID, Name: a.Name, Amount: a.Amount})
			total += a.Amount
		}
	}
	if len(segs) == 0 {
		return segs, total, nil
	}

	yoy, err := uc.categoryAmounts(ctx, domain.Period{Start: p.Start.AddDate(-1, 0, 0), End: p.End.AddDate(-1, 0, 0)}, account, scope)
	if err != nil {
		return nil, 0, err
	}
	var chain map[string]int64
	if p.Type != domain.PeriodAnnual {
		previous := p.Previous()
		// 环比基期取上一期已结算月数相同的一段。
		months := (p.End.Year()-p.Start.Year())*12 + int(p.End.Month()-p.Start.Month())
		previous.End = previous.Start.AddDate(0, months, 0)
		chain, err = uc.categoryAmounts(ctx, previous, account, scope)
		if err != nil {
			return nil, 0, err
		}
	}
	sort.SliceStable(segs, func(i, j int) bool { return segs[i].Amount > segs[j].Amount })
	for i := range segs {
		seg := &segs[i]
		seg.Color = statsPalette[i%len(statsPalette)]
		seg.YoY = pctDelta(seg.Amount, yoy[seg.CategoryID])
		seg.Chain = pctDelta(seg.Amount, chain[seg.CategoryID])
	}
	return segs, total, nil
}

func (uc *QueryStats) categoryAmounts(ctx context.Context, p domain.Period, account domain.Account, scope domain.Scope) (map[string]int64, error) {
	aggs, err := uc.txRepo.AggregateByCategory(ctx, p, account, scope)
	if err != nil {
		return nil, err
	}
	amounts := make(map[string]int64, len(aggs))
	for _, a := range aggs {
		amounts[a.CategoryID] = a.Amount
	}
	return amounts, nil
}

func granLabel(t domain.PeriodType) string {
	switch t {
	case domain.PeriodMonthly:
		return "month"
	case domain.PeriodQuarterly:
		return "quarter"
	case domain.PeriodAnnual:
		return "year"
	}
	return string(t)
}

// buildMonthBuckets 返回 n 个月度桶，最后一个对齐到 p 所在的月份。
// 若 p 是季度/年度，则以其 End-1 所在的月份作为末尾。
func buildMonthBuckets(p domain.Period, n int) []port.PeriodBucket {
	last := p.End.AddDate(0, 0, -1)
	lastStart := time.Date(last.Year(), last.Month(), 1, 0, 0, 0, 0, last.Location())
	out := make([]port.PeriodBucket, n)
	for i := 0; i < n; i++ {
		s := lastStart.AddDate(0, -(n - 1 - i), 0)
		e := s.AddDate(0, 1, 0)
		out[i] = port.PeriodBucket{
			Label: fmt.Sprintf("%04d-%02d", s.Year(), s.Month()),
			Start: s, End: e,
		}
	}
	return out
}

// buildQuarterBuckets 返回 n 个季度桶，最后一个对齐到 p 所在的季度。
func buildQuarterBuckets(p domain.Period, n int) []port.PeriodBucket {
	last := p.End.AddDate(0, 0, -1)
	q := (int(last.Month())-1)/3 + 1
	lastStart := time.Date(last.Year(), time.Month((q-1)*3+1), 1, 0, 0, 0, 0, last.Location())
	out := make([]port.PeriodBucket, n)
	for i := 0; i < n; i++ {
		s := lastStart.AddDate(0, -3*(n-1-i), 0)
		e := s.AddDate(0, 3, 0)
		qq := (int(s.Month())-1)/3 + 1
		out[i] = port.PeriodBucket{
			Label: fmt.Sprintf("%dQ%d", s.Year(), qq),
			Start: s, End: e,
		}
	}
	return out
}

// scopeAmountSeries 把"日常""专项"两组同源桶（同一批 buildXxxBuckets 输出查出来的，
// 长度、顺序、Label 完全一致，因此按下标对齐即可，不必再按 Label 匹配）按请求口径
// 拼成两条序列：
//
//   - amount：展示用的金额序列，也是 bucketsToStatsWithCompare 算环比/同比的输入；
//
//   - specialSeg：喂给 attachSpecial 的"专项段"序列，语义 = amount 里属于专项的那一截。
//
//     daily   → amount=daily；specialSeg=nil（没有专项段，前端不画斜纹）
//     all     → amount=daily+special；specialSeg=special
//     special → amount=special；specialSeg=amount 本身（这样 Special 字段等于 Amount）
func scopeAmountSeries(daily, special []port.PeriodBucket, scope domain.Scope) (amount, specialSeg []port.PeriodBucket) {
	switch scope {
	case domain.ScopeSpecial:
		out := make([]port.PeriodBucket, len(special))
		copy(out, special)
		return out, out
	case domain.ScopeAll:
		out := make([]port.PeriodBucket, len(daily))
		copy(out, daily)
		for i := range out {
			if i < len(special) {
				out[i].Amount += special[i].Amount
			}
		}
		return out, special
	default: // domain.ScopeDaily
		out := make([]port.PeriodBucket, len(daily))
		copy(out, daily)
		return out, nil
	}
}

// bucketsToStatsWithCompare 从完整序列（长度 = show + yoyOffset）末尾取 show 条，
// 并为每条计算环比（相对前一桶）、同比（相对 yoyOffset 桶之前）。
// 基期金额为 0 时对应的比率为 nil，避免除零与“无穷增长”误导。
func bucketsToStatsWithCompare(bs []port.PeriodBucket, show, yoyOffset int) []StatsBucket {
	n := len(bs)
	if show > n {
		show = n
	}
	out := make([]StatsBucket, show)
	start := n - show
	for i := 0; i < show; i++ {
		idx := start + i
		b := bs[idx]
		seg := StatsBucket{Label: b.Label, Amount: b.Amount}
		if idx-1 >= 0 {
			seg.Chain = pctDelta(b.Amount, bs[idx-1].Amount)
		}
		if idx-yoyOffset >= 0 {
			seg.YoY = pctDelta(b.Amount, bs[idx-yoyOffset].Amount)
		}
		out[i] = seg
	}
	return out
}

// attachSpecial 把"专项段"序列（语义由调用方 scopeAmountSeries 决定）贴到已算好
// 同比环比的展示桶上（按 label 对齐，两边用的是同一批桶，长度可能不同——展示桶只取了
// 末尾 show 条）。金额为 0 时留 nil，前端就不用画那段斜纹。
func attachSpecial(out []StatsBucket, special []port.PeriodBucket) {
	byLabel := make(map[string]int64, len(special))
	for _, b := range special {
		byLabel[b.Label] = b.Amount
	}
	for i := range out {
		if amt, ok := byLabel[out[i].Label]; ok && amt != 0 {
			v := amt
			out[i].Special = &v
		}
	}
}

// pctDelta 返回 (cur-base)/base，base 为 0 时返回 nil。
func pctDelta(cur, base int64) *float64 {
	if base == 0 {
		return nil
	}
	v := float64(cur-base) / float64(base)
	return &v
}

func firstNonEmpty(xs ...string) string {
	for _, x := range xs {
		if x != "" {
			return x
		}
	}
	return ""
}
