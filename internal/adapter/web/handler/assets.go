package handler

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"family-finances/internal/domain"
	"family-finances/internal/port"
	"family-finances/internal/usecase"
)

type assetsVM struct {
	pageBase
	BookJSON    string
	CatalogJSON string
	RiskJSON    string
	Audits      []port.MarketAudit
}

func (h *Handler) assetError(w http.ResponseWriter, err error) {
	var input usecase.AssetInputError
	switch {
	case errors.As(err, &input):
		http.Error(w, input.Error(), http.StatusBadRequest)
	case errors.Is(err, port.ErrQuarterConflict):
		http.Error(w, err.Error(), http.StatusConflict)
	default:
		h.serverError(w, err)
	}
}

func (h *Handler) Assets(w http.ResponseWriter, r *http.Request) {
	label := r.URL.Query().Get("period")
	if label == "" {
		label = defaultPeriodFor(domain.PeriodQuarterly, time.Now()).Label
	}
	view, err := h.assetSvc.Quarter(r.Context(), label, nil)
	if err != nil {
		h.assetError(w, err)
		return
	}
	var risk usecase.RiskBaseline
	var audits []port.MarketAudit
	if h.txRepo != nil {
		risk, err = usecase.AssetRiskView(r.Context(), h.txRepo, label, time.Now())
		if err != nil {
			h.assetError(w, err)
			return
		}
	}
	if h.marketAudit != nil {
		audits, err = h.marketAudit.RecentMarket(r.Context())
		if err != nil {
			h.assetError(w, err)
			return
		}
	}
	riskJSON, _ := json.Marshal(risk)
	book, _ := json.Marshal(view)
	catalog, _ := json.Marshal(domain.QuarterCatalog)
	w.Header().Set("Cache-Control", "no-store")
	h.renderPage(w, http.StatusOK, "assets", assetsVM{
		pageBase:    pageBase{Title: "家庭资产", Nav: "assets", Flash: h.flash.pop(w, r)},
		RiskJSON:    string(riskJSON),
		Audits:      audits,
		BookJSON:    string(book),
		CatalogJSON: string(catalog),
	})
}

// PUT /api/assets/{period} 每次只允许一项操作，总额和核对状态由服务端计算。
func (h *Handler) SaveAssetSnapshot(w http.ResponseWriter, r *http.Request) {
	var cmd usecase.AssetChange
	// JSON null 解码到 int64 会静默变成 0，不能当作用户确认的余额。
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<10))
	if err != nil || containsNull(body) {
		http.Error(w, "金额和到账选项不能为空", http.StatusBadRequest)
		return
	}
	decoder := json.NewDecoder(bytes.NewReader(body))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&cmd); err != nil || decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "资产更新格式有误，请刷新页面重试", http.StatusBadRequest)
		return
	}
	view, err := h.assetSvc.Quarter(r.Context(), chiURLParam(r, "period"), &cmd)
	if err != nil {
		h.assetError(w, err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, view)
}

// PrevAssetSnapshot GET /api/assets/{period}/prev；返回 period 的上一季度快照数据，供"从上季复制"使用
func (h *Handler) PrevAssetSnapshot(w http.ResponseWriter, r *http.Request) {
	period := chiURLParam(r, "period")
	p, err := domain.ParsePeriod(period)
	if err != nil || p.Type != domain.PeriodQuarterly {
		http.Error(w, "非法的期间", http.StatusBadRequest)
		return
	}
	data, found, err := h.assetSvc.GetData(r.Context(), p.Previous().Label)
	if err != nil {
		h.serverError(w, err)
		return
	}
	if !found {
		data = map[string]int64{}
	}
	writeJSON(w, map[string]any{"data": data, "found": found, "period": p.Previous().Label})
}

// 备注可以包含字符串 null，但输入值不能为 JSON 空值。
func containsNull(body []byte) bool {
	d := json.NewDecoder(bytes.NewReader(body))
	d.UseNumber()
	for {
		t, err := d.Token()
		if err != nil {
			return false
		}
		if t == nil {
			return true
		}
	}
}
