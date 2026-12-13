package usecase

import (
	"math/big"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"family-finances/internal/domain"
)

type SampleInput struct {
	Date, Memo, Price string
	Selected, Listing bool
}

func hundredths(s string) (int64, error) {
	whole, part, decimal := strings.Cut(strings.TrimSpace(s), ".")
	if whole != "" && len(whole) <= 10 && len(part) <= 2 && (!decimal || part != "") && strings.Trim(whole+part, "0123456789") == "" {
		n, err := strconv.ParseInt(whole+part+strings.Repeat("0", 2-len(part)), 10, 64)
		if err == nil && n > 0 {
			return n, nil
		}
	}
	return 0, AssetInputError("面积和成交价必须大于零，最多保留两位小数")
}

func marketShares(n int64, base domain.Balance) domain.Balance {
	if base[2] != 0 || base.Total() <= 0 {
		return domain.Balance{0, 0, n}
	}
	wife := new(big.Int).Mul(big.NewInt(n), big.NewInt(base[1]))
	b := wife.Quo(wife, big.NewInt(base.Total())).Int64()
	return domain.Balance{n - b, b}
}

// CompareMarket 只计算参考值，调用方明确采用后才能改动余额。
func CompareMarket(q domain.AssetQuarter, c AssetChange) (domain.MarketBook, *domain.MarketEvidence, error) {
	book := domain.MarketBook{Adopted: q.Markets[c.Code].Adopted}
	if c.Code != domain.House && c.Code != domain.Car {
		return book, nil, AssetInputError("仅支持房产和车辆比对")
	}
	if len(c.Samples) > 30 {
		return book, nil, AssetInputError("每项最多保留 30 条样本")
	}
	if c.Code == domain.House && (c.Area != "" || len(c.Samples) > 0) {
		area, err := hundredths(c.Area)
		if err != nil || area > 200000 {
			return book, nil, AssetInputError("请填写有效面积，最大 2000 平方米，最多两位小数")
		}
		book.Area = area
	}
	p, err := domain.ParsePeriod(q.Period)
	if err != nil {
		return book, nil, err
	}
	end := p.End.AddDate(0, 0, -1)
	result := &domain.MarketEvidence{Area: book.Area, WasChecked: q.Checked[c.Code]}
	if book.Adopted != nil {
		result.WasChecked = book.Adopted.WasChecked
	}
	var prices []int64
	for _, row := range c.Samples {
		day, err := time.ParseInLocation(time.DateOnly, row.Date, end.Location())
		if err != nil || day.After(end) || day.Year() < 1 {
			return book, nil, AssetInputError("请检查成交日期，不能晚于快照季末")
		}
		price, err := hundredths(row.Price)
		if err != nil {
			return book, nil, err
		}
		if utf8.RuneCountInString(row.Memo) > 80 {
			return book, nil, AssetInputError("备注最多 80 字")
		}
		sample := domain.MarketSample{Date: row.Date, Memo: strings.TrimSpace(row.Memo), Price: price, Selected: row.Selected, Listing: row.Listing}
		book.Samples = append(book.Samples, sample)
		if row.Selected && !row.Listing && !day.Before(end.AddDate(0, 0, -90)) {
			prices = append(prices, price)
			result.Samples = append(result.Samples, sample)
		}
	}
	if len(prices) < 2 {
		return book, nil, nil
	}
	sort.Slice(prices, func(i, j int) bool { return prices[i] < prices[j] })
	n := len(prices)
	result.Median = (prices[(n-1)/2] + prices[n/2] + 1) / 2
	result.Price = result.Median
	if c.Code == domain.House {
		result.Price = ratio(result.Median, book.Area, 100)
	}
	if !bounded(result.Price) || result.Price == 0 {
		return book, nil, AssetInputError("估值超出范围，请核对价格和面积")
	}
	base := q.Values[c.Code]
	result.Difference = result.Price - base.Total()
	result.Original = base
	if book.Adopted != nil {
		result.Original = book.Adopted.Original
	}
	if c.Code == domain.Car {
		result.DepreciationDifference = result.Price - q.Impact.Car
	}
	result.Shares = marketShares(result.Price, result.Original)
	return book, result, nil
}

func changeMarket(q *domain.AssetQuarter, c AssetChange) (*domain.MarketEvidence, error) {
	if c.Code != domain.House && c.Code != domain.Car {
		return nil, AssetInputError("仅支持房产和车辆比对")
	}
	if q.Markets == nil {
		q.Markets = map[string]domain.MarketBook{}
	}
	if c.Action == "revertMarket" {
		b := q.Markets[c.Code]
		if b.Adopted == nil {
			return nil, AssetInputError("没有已采用的成交估值")
		}
		if b.Adopted.WasChecked {
			q.Checked[c.Code] = true
		} else {
			delete(q.Checked, c.Code)
		}
		b.Adopted = nil
		q.Markets[c.Code] = b
		return nil, recalculate(q)
	}
	book, estimate, err := CompareMarket(*q, c)
	if err != nil {
		return nil, err
	}
	if c.Action == "adopt" {
		if estimate == nil {
			return nil, AssetInputError("至少选择两笔季末前 90 天内的成交样本")
		}
		book.Adopted = estimate
		q.Checked[c.Code] = true
	}
	q.Markets[c.Code] = book
	return estimate, recalculate(q)
}

func clearMarket(q *domain.AssetQuarter, code string) {
	if b, ok := q.Markets[code]; ok {
		b.Adopted = nil
		q.Markets[code] = b
	}
}
