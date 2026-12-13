package usecase

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"family-finances/internal/domain"
)

func TestQueryMarket(t *testing.T) {
	var leaked atomic.Bool
	other := httptest.NewTLSServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { leaked.Store(true) }))
	defer other.Close()
	for _, tt := range []struct{ name, mode, field, status string }{
		{"已确认字段", "success", "", "success"},
		{"接收方不匹配", "confirm", "", ""},
		{"主机未授权", "host", "", ""},
		{"禁止重定向", "redirect", "", "failed"},
		{"查询超时", "timeout", "", "timeout"},
		{"读取响应体超时", "bodyTimeout", "", "timeout"},
		{"返回无法解析", "decode", "", "failed"},
		{"审计不可写", "audit", "", ""},
		{"禁止备注", "", "memo", ""},
		{"禁止余额", "", "balance", ""},
		{"禁止估值", "", "valuation", ""},
		{"禁止发送不相关字段", "", "model", ""},
	} {
		t.Run(tt.name, func(t *testing.T) {
			var calls atomic.Int32
			srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls.Add(1)
				data, _ := io.ReadAll(r.Body)
				if r.Method != "POST" || string(data) != `{"city":"城市甲","quarter":"2025Q1"}` || r.URL.RawQuery != "" {
					t.Error("请求包含未经确认的信息")
				}
				switch tt.mode {
				case "redirect":
					http.Redirect(w, r, other.URL, http.StatusTemporaryRedirect)
				case "timeout":
					time.Sleep(200 * time.Millisecond)
				case "bodyTimeout":
					// 先发出响应头和部分正文，再等待客户端读取超时。
					io.WriteString(w, "o")
					w.(http.Flusher).Flush()
					<-r.Context().Done()
				case "decode":
					io.WriteString(w, "invalid")
				default:
					io.WriteString(w, "ok")
				}
			}))
			defer srv.Close()
			audit := &fakeMarketAudit{reject: tt.mode == "audit"}
			host := strings.TrimPrefix(srv.URL, "https://")
			q := QueryMarket{Provider: fakeMarketProvider(srv.URL + "/sample"), Hosts: []string{host}, Audit: audit, transport: srv.Client().Transport}
			if tt.mode == "timeout" || tt.mode == "bodyTimeout" {
				q.timeout = 100 * time.Millisecond
			}
			if tt.mode == "host" {
				q.Hosts = []string{"example.invalid"}
			}
			if tt.mode == "confirm" {
				host = "unconfirmed.invalid"
			}
			fields := map[string]string{"city": "城市甲", "quarter": "2025Q1"}
			if tt.field != "" {
				fields[tt.field] = "secret"
			}
			rows, err := q.Execute(context.Background(), host, domain.House, fields)
			if (err == nil) != (tt.status == "success") || err == nil && (len(rows) != 1 || rows[0].Price != 321) {
				t.Fatalf("got = %v, %v; want %s", rows, err, tt.status)
			}
			if tt.status == "" {
				if calls.Load() != 0 || audit.entry.Host != "" {
					t.Fatalf("未通过审计或授权时不能外发，调用次数 %d", calls.Load())
				}
			} else if calls.Load() != 1 || audit.entry.Host != host || audit.entry.Fields != "city,quarter" || audit.entry.Status != tt.status || audit.entry.Time != "" {
				t.Fatalf("got = %+v; want 仅含主机、字段名和结果 %s", audit.entry, tt.status)
			}
		})
	}
	if leaked.Load() {
		t.Fatal("重定向泄露了查询数据")
	}
}
