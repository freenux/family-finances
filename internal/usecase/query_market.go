package usecase

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"slices"
	"sort"
	"strings"
	"time"

	"family-finances/internal/domain"
	"family-finances/internal/port"
)

// 暂无外部行情源。启用时，confirmedHost 和 fields 必须来自本次用户确认。
type QueryMarket struct {
	Provider  port.MarketProvider
	Audit     port.MarketAuditRepo
	Hosts     []string
	transport http.RoundTripper
	timeout   time.Duration
}

func (q QueryMarket) Execute(ctx context.Context, confirmedHost, code string, fields map[string]string) ([]domain.MarketSample, error) {
	const denied = AssetInputError("未授权的行情查询")
	if q.Provider == nil || q.Audit == nil || len(fields) == 0 {
		return nil, denied
	}
	u, err := url.Parse(q.Provider.Endpoint())
	if err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Host != confirmedHost || !slices.Contains(q.Hosts, u.Host) {
		return nil, denied
	}
	allowed := []string{"city", "quarter"}
	switch code {
	case domain.House:
		allowed = append(allowed, "community", "areaBand")
	case domain.Car:
		allowed = append(allowed, "model", "year", "mileageBand")
	default:
		return nil, denied
	}
	names := make([]string, 0, len(fields))
	for k, v := range fields {
		if !slices.Contains(allowed, k) || strings.TrimSpace(v) == "" || len(v) > 128 {
			return nil, denied
		}
		names = append(names, k)
	}
	sort.Strings(names)
	body, _ := json.Marshal(fields)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u.String(), bytes.NewReader(body))
	if err != nil {
		return nil, denied
	}
	req.Header.Set("Content-Type", "application/json")
	timeout := q.timeout
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	client := http.Client{Timeout: timeout, Transport: q.transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	id, err := q.Audit.BeginMarket(ctx, u.Host, names)
	if err != nil {
		return nil, errors.New("无法写入隐私记录，已取消查询")
	}
	status := "failed"
	defer func() {
		end, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Second)
		defer cancel()
		_ = q.Audit.FinishMarket(end, id, status)
	}()
	const failed = AssetInputError("未能获取行情，原样本不变")
	resp, err := client.Do(req)
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			status = "timeout"
		}
		return nil, failed
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, failed
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20+1))
	if err != nil || len(data) > 1<<20 {
		if errors.Is(err, context.DeadlineExceeded) {
			status = "timeout"
		}
		return nil, failed
	}
	rows, err := q.Provider.Decode(data)
	if err != nil {
		return nil, failed
	}
	status = "success"
	return rows, nil
}
