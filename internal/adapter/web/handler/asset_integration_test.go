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

func TestAssetPlansIntegration(t *testing.T) {
	ctx := context.Background()
	db, err := sqlite.Open(filepath.Join(t.TempDir(), "plans.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if err = sqlite.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := sqlite.NewAssetSnapshotRepo(db)
	svc := usecase.NewAssetSnapshotService(repo)
	h := handler.New(handler.Deps{AssetSvc: svc, Log: slog.Default()})
	router := chi.NewRouter()
	router.Put("/api/assets/{period}", h.SaveAssetSnapshot)
	read := func(label string) usecase.QuarterView {
		t.Helper()
		v, err := svc.Quarter(ctx, label, nil)
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
	v := read("2024Q4")
	put := func(command string, status int) usecase.QuarterView {
		t.Helper()
		rec := httptest.NewRecorder()
		body := fmt.Sprintf(`{"version":%q,%s}`, v.Version, command)
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodPut, "/api/assets/"+v.Period, strings.NewReader(body)))
		if rec.Code != status {
			t.Fatalf("%s 状态 = %d; want %d, %s", command, rec.Code, status, rec.Body.String())
		}
		var next usecase.QuarterView
		if status == 200 {
			if err := json.Unmarshal(rec.Body.Bytes(), &next); err != nil {
				t.Fatal(err)
			}
		}
		return next
	}
	apply := func(cmd string) {
		t.Helper()
		v = put(cmd, 200)
		if got := read(v.Period); got.Version != v.Version {
			t.Fatalf("重新读取 %s 后草稿被改变", cmd)
		}
	}
	const house = `"action":"plan","code":"asset.house","plans":{"House":{"Method":"estimate","Area":12345,"Unit":12345}}`
	preview := put(house+`,"preview":true`, 200)
	if preview.Values[domain.House].Total() != 1523990 || read(v.Period).Version != v.Version {
		t.Fatal("预览未正确四舍五入到分，或更改了草稿")
	}
	put(house+`,"address":"test"`, 400)
	apply(house)
	apply(`"action":"undo","code":"asset.house"`)
	if v.Values[domain.House].Total() != 0 || len(v.PendingPlans) != 1 {
		t.Fatal("撤销估值后未恢复原余额")
	}
	apply(house)
	apply(`"action":"plan","code":"asset.car","plans":{"Car":{"Year":2021,"Method":"manual","Manual":30000,"Annual":1200,"Km":45000}}`)
	apply(`"action":"balance","code":"asset.deposit","amounts":[50000,0]`)
	apply(`"action":"balance","code":"liability.mortgage","amounts":[60000,60000]`)
	put(`"action":"plan","code":"liability.mortgage","plans":{"Debt":{"Kind":"equal","Months":12,"Extra":3000}}`, 400)
	apply(`"action":"opening","amounts":[30000,30000]`)
	apply(`"action":"plan","code":"liability.mortgage","plans":{"Debt":{"Kind":"equal","Months":12,"Extra":3000}}`)
	apply(`"action":"plan","code":"asset.pension","plans":{"Fund":{"A":2000,"B":1000,"Draw":500,"Offset":2000}}`)
	apply(`"action":"plan","code":"asset.deposit","plans":{"Bank":{"Due":"2024-12-31","Principal":50000,"Months":2,"Rate":120,"Mode":"renew"}}`)
	apply(`"action":"balance","code":"asset.cash","amounts":[10000,10000]`)
	apply(`"action":"balance","code":"asset.equity_cn","amounts":[0,0]`)
	apply(`"action":"archive"`)
	snap, err := repo.GetByPeriod(ctx, v.Period)
	if err != nil || snap.Data[domain.Car] != 30000 || snap.NetWorth != 1523990+30000+50100+20000+6500-87000 {
		t.Fatalf("归档合计不符: %+v %v", snap, err)
	}
	put(`"action":"remove","code":"asset.deposit"`, 400)
	v = read("2025Q1")
	if v.Plans.Bank.Due != "2025-02-28" || v.Plans.Bank.Principal != 50100 || v.Impact.Gain != 0 || len(v.PendingPlans) != 3 || v.Plans.Debt.Months != 9 || v.Plans.Debt.Extra != 0 || v.Plans.Fund.Draw != 0 || v.Plans.Fund.Offset != 0 || v.Impact.Contribution != 9000 {
		t.Fatalf("续存、估值待办或计划继承有误: %+v", v)
	}
	put(`"action":"archive"`, 400)
	apply(`"action":"remove","code":"asset.deposit"`)
	if v.Values[domain.Deposit].Total() != 50100 {
		t.Fatal("移除提醒不应减少存款余额")
	}
	if got := read("2025Q2"); got.Plans.Debt != nil || got.Plans.Fund != nil || got.Values[domain.Mortgage].Total() != 87000 {
		t.Fatal("跨季缺档时不能自动套用三个月的房贷计划")
	}
}

func TestAssetMarketIntegration(t *testing.T) {
	ctx := context.Background()
	db, err := sqlite.Open(filepath.Join(t.TempDir(), "market.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if err = sqlite.Migrate(db); err != nil {
		t.Fatal(err)
	}
	svc := usecase.NewAssetSnapshotService(sqlite.NewAssetSnapshotRepo(db))
	renderer, err := web.NewRenderer()
	if err != nil {
		t.Fatal(err)
	}
	audits := sqlite.NewMarketAuditRepo(db)
	h := handler.New(handler.Deps{AssetSvc: svc, Render: renderer, MarketAudit: audits, TxRepo: sqlite.NewTransactionRepo(db), Log: slog.Default()})
	router := chi.NewRouter()
	router.Put("/api/assets/{period}", h.SaveAssetSnapshot)
	router.Get("/assets", h.Assets)
	for _, tt := range []struct{ period, extra string }{
		{"2023Q1", ""},
		{"2024Q1", `,"Manual":{"asset.car":[100,300]},"Plans":{"Car":{"Year":2020,"Method":"old","Annual":1000}}`},
	} {
		t.Run(tt.period, func(t *testing.T) {
			payload := fmt.Sprintf(`{"Period":%q,"Checked":{"asset.car":true},"Values":{"asset.car":[100,300]}%s}`, tt.period, tt.extra)
			if _, err = db.Exec("INSERT INTO asset_quarters(period,payload) VALUES(?,?)", tt.period, payload); err != nil {
				t.Fatal(err)
			}
			read := func() usecase.QuarterView {
				t.Helper()
				v, err := svc.Quarter(ctx, tt.period, nil)
				if err != nil {
					t.Fatal(err)
				}
				return v
			}
			put := func(ver, cmd string, want int) usecase.QuarterView {
				t.Helper()
				rec := httptest.NewRecorder()
				router.ServeHTTP(rec, httptest.NewRequest("PUT", "/api/assets/"+tt.period, strings.NewReader(fmt.Sprintf(`{"version":%q,%s}`, ver, cmd))))
				if rec.Code != want {
					t.Fatalf("got = %d, %s; want %d", rec.Code, rec.Body.String(), want)
				}
				var v usecase.QuarterView
				if want == 200 {
					if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
						t.Fatal(err)
					}
				}
				return v
			}
			v := read()
			if v.Values[domain.Car] != (domain.Balance{100, 300}) {
				t.Fatal("旧版草稿的两人份额丢失")
			}
			samples := fmt.Sprintf(`"code":"asset.car","samples":[{"Date":"%s-03-15","Selected":true,"Price":"10.01","Memo":"null <样本>"},{"Date":"%s-03-16","Selected":true,"Price":"10.02"}]`, tt.period[:4], tt.period[:4])
			preview := put(v.Version, `"action":"samples","preview":true,`+samples, 200)
			if preview.Comparison == nil || preview.Comparison.Price != 1002 || read().Version != v.Version {
				t.Fatal("预览异常或写入草稿")
			}
			saved := put(v.Version, `"action":"samples",`+samples, 200)
			if saved.Values[domain.Car].Total() != 400 || saved.Version != read().Version {
				t.Fatal("保存样本不应改动余额")
			}
			put(v.Version, `"action":"adopt",`+samples, 409)
			v = put(saved.Version, `"action":"adopt",`+samples, 200)
			if v.Values[domain.Car] != (domain.Balance{251, 751}) || v.Version != read().Version {
				t.Fatal("采用估值后份额或版本不符")
			}
			v = put(v.Version, `"action":"samples","code":"asset.car","samples":[]`, 200)
			if len(read().Markets[domain.Car].Adopted.Samples) != 2 {
				t.Fatal("编辑样本覆盖了确认依据")
			}
			v = put(v.Version, `"action":"revertMarket","code":"asset.car"`, 200)
			if v.Values[domain.Car].Total() != 400 {
				t.Fatal("撤销未恢复原估值")
			}
			v = put(v.Version, `"action":"adopt",`+samples, 200)
			for _, code := range []string{domain.Cash, domain.Equity} {
				v = put(v.Version, fmt.Sprintf(`"action":"balance","code":%q,"amounts":[500,200]`, code), 200)
			}
			v = put(v.Version, `"action":"archive"`, 200)
			put(v.Version, `"action":"samples",`+samples, 400)
			put(v.Version, `"action":"adopt",`+samples, 400)
			put(v.Version, `"action":"revertMarket","code":"asset.car"`, 400)
			if !read().Frozen || read().Markets[domain.Car].Adopted.Price != 1002 {
				t.Fatal("归档依据丢失")
			}
			var data string
			if err := db.QueryRow("SELECT data FROM asset_snapshots WHERE period=?", tt.period).Scan(&data); err != nil || strings.Contains(data, "样本") || !strings.Contains(data, `"asset.car":1002`) {
				t.Fatalf("快照只能含家庭合计，got = %s, %v", data, err)
			}
		})
	}
	if records, err := audits.RecentMarket(ctx); err != nil || len(records) != 0 {
		t.Fatal("本地手录不产生外发记录")
	}
	if _, err = audits.BeginMarket(ctx, "market.invalid", []string{"city", "quarter"}); err != nil {
		t.Fatal(err)
	}
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest("GET", "/assets?period=2024Q1", nil))
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), "market.invalid") || strings.Contains(rec.Body.String(), "演示设置") {
		t.Fatal("资产页没有正确显示外发记录")
	}
}
