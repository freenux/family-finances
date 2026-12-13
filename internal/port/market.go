package port

import (
	"context"
	"family-finances/internal/domain"
)

// 适配器只定义地址和解析规则。发送请求和审计由用例统一控制。
type MarketProvider interface {
	Endpoint() string
	Decode([]byte) ([]domain.MarketSample, error)
}

type MarketAudit struct {
	Time, Host, Fields, Status string
}

type MarketAuditRepo interface {
	BeginMarket(context.Context, string, []string) (int64, error)
	FinishMarket(context.Context, int64, string) error
	RecentMarket(context.Context) ([]MarketAudit, error)
}
