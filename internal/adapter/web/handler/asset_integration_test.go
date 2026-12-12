package handler_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/xuri/excelize/v2"

	"family-finances/internal/adapter/web"
	"family-finances/internal/adapter/web/handler"
	"family-finances/internal/domain"
	"family-finances/internal/infrastructure/sqlite"
	"family-finances/internal/port"
	"family-finances/internal/usecase"
)

func TestAssetQuarterIntegration(t *testing.T) {
	ctx := context.Background()
	db, err := sqlite.Open(filepath.Join(t.TempDir(), "family.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if err = sqlite.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := sqlite.NewAssetSnapshotRepo(db)
	tx := sqlite.NewTransactionRepo(db)
	svc := usecase.NewAssetSnapshotService(repo)
	render, err := web.NewRenderer()
	if err != nil {
		t.Fatal(err)
	}
	h := handler.New(handler.Deps{AssetSvc: svc, Render: render, Log: slog.Default()})
	router := chi.NewRouter()
	router.Get("/assets", h.Assets)
	router.Put("/api/assets/{period}", h.SaveAssetSnapshot)
	const period = "2024Q4"
	read := func(q string) usecase.QuarterView {
		t.Helper()
		v, err := svc.Quarter(ctx, q, nil)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	put := func(body string, want int) usecase.QuarterView {
		t.Helper()
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodPut, "/api/assets/"+period, strings.NewReader(body)))
		if rec.Code != want {
			t.Fatalf("状态 = %d; want %d, %s", rec.Code, want, rec.Body.String())
		}
		var v usecase.QuarterView
		if want == http.StatusOK {
			if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
				t.Fatal(err)
			}
		}
		return v
	}
	change := func(version, cmd string, want int) usecase.QuarterView {
		t.Helper()
		return put(fmt.Sprintf(`{"version":%q,%s}`, version, cmd), want)
	}
	page := httptest.NewRecorder()
	router.ServeHTTP(page, httptest.NewRequest(http.MethodGet, "/assets?period="+period, nil))
	if page.Code != 200 || !strings.Contains(page.Body.String(), "定期存款及银行理财") {
		t.Fatal("资产模板未渲染合并科目")
	}
	put(`{"data":{"asset.cash":0}}`, 400)
	put(`{"action":"archive"}{}`, 400)
	initial := read(period)
	change(initial.Version, `"action":"opening","amounts":[null,0]`, 400)
	v := change(initial.Version, `"action":"opening","amounts":[10000,20000]`, 200)
	change(initial.Version, `"action":"opening","amounts":[0,0]`, 409)
	v = change(v.Version, `"action":"salary","amounts":[1000,2000],"paid":[[true,true],[false,false],[false,false]]`, 200)
	v = change(v.Version, `"action":"balance","code":"asset.cash","amounts":[11000,22000]`, 200)

	// 微信真实解析器、分类规则、批次去重和流水变更。
	file := excelize.NewFile()
	defer file.Close()
	for i, row := range [][]string{
		{"交易时间", "交易类型", "交易对方", "商品", "收/支", "金额(元)", "支付方式", "当前状态", "交易单号"},
		{"2024-10-01 00:00:00", "商户消费", "咖啡", "咖啡", "支出", "¥6.25", "零钱", "支付成功", "wx-1"},
		{"2024-10-02 08:00:00", "商户消费", "咖啡", "咖啡", "支出", "¥2.11", "信用卡", "支付成功", "wx-2"},
		{"2024-10-03 08:00:00", "转账", "内部", "转账", "支出", "¥10.00", "零钱", "支付成功", "wx-3"},
		{"2024-11-01 08:00:00", "商户消费", "未分类对象", "待审核", "支出", "¥5.00", "零钱", "支付成功", "wx-4"},
		{"2025-01-01 00:00:00", "商户消费", "咖啡", "咖啡", "支出", "¥2.00", "零钱", "支付成功", "wx-5"},
	} {
		if err = file.SetSheetRow("Sheet1", fmt.Sprintf("A%d", i+1), &row); err != nil {
			t.Fatal(err)
		}
	}
	buffer, err := file.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}
	importer := usecase.NewImportBill(tx, sqlite.NewCategoryRepo(db))
	for i := 0; i < 2; i++ {
		res, err := importer.Execute(ctx, usecase.ImportBillInput{Source: domain.SourceWechat, Account: domain.AccountWife, Filename: "test.xlsx", Reader: bytes.NewReader(buffer.Bytes())})
		if err != nil {
			t.Fatal(err)
		}
		if i == 1 && res.SkippedDuplicates != 5 {
			t.Fatalf("重复行 = %d; want 5", res.SkippedDuplicates)
		}
	}
	change(v.Version, `"action":"archive"`, 409)
	v = read(period)
	if v.Checked[domain.Cash] || v.Flows.Pending != 1 || v.Flows.Credit[1] != 211 || v.Estimate != (domain.Balance{11000, 21375}) {
		t.Fatalf("导入后重算错误: %+v", v)
	}
	change(v.Version, `"action":"archive"`, 400)
	if _, err = repo.GetByPeriod(ctx, period); !errors.Is(err, port.ErrNotFound) {
		t.Fatal("草稿不应进入财报")
	}
	v = change(v.Version, `"action":"balance","code":"asset.cash","amounts":[11000,21000]`, 200)
	v = change(v.Version, `"action":"balance","code":"asset.equity_cn","amounts":[5000,2000],"overseas":1500`, 200)
	v = change(v.Version, `"action":"balance","code":"asset.deposit","amounts":[20000,30000]`, 200)
	v = change(v.Version, `"action":"balance","code":"liability.mortgage","amounts":[35000,0]`, 200)
	v = change(v.Version, `"action":"archive"`, 200)
	snap, err := repo.GetByPeriod(ctx, period)
	if err != nil || snap.NetWorth != 54000 || snap.Data["asset.equity_cn"] != 5500 || snap.Data["asset.equity_global"] != 1500 {
		t.Fatalf("快照 = %+v; want 54000, err %v", snap, err)
	}
	change(v.Version, `"action":"balance","code":"asset.cash","amounts":[0,0]`, 400)
	now := time.Now()
	if err = tx.Insert(ctx, domain.Transaction{ID: "late", Source: domain.SourceManual, Account: domain.AccountWife, Amount: 100, Status: domain.TxStatusConfirmed, Direction: domain.DirectionExpense, OccurredAt: time.Date(2024, 12, 15, 0, 0, 0, 0, time.Local), CreatedAt: now, UpdatedAt: now}); err != nil {
		t.Fatal(err)
	}
	if got := read(period); !got.Frozen || got.Version != v.Version {
		t.Fatal("补录修改了历史快照")
	}
	next := read("2025Q1")
	if next.Opening != (domain.Balance{11000, 21000}) || next.Estimate[1] != 20800 || next.Pay[0] != 1000 || next.Salary[0] != 0 || next.Values[domain.Deposit].Total() != 50000 {
		t.Fatalf("下季继承或边界不正确: %+v", next)
	}
}
