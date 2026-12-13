package usecase

import (
	"context"
	"fmt"
	"io"
	"time"

	"github.com/google/uuid"

	"family-finances/internal/adapter/bill"
	"family-finances/internal/domain"
	"family-finances/internal/port"
)

type ImportBill struct {
	txRepo   port.TransactionRepo
	ruleRepo port.CategoryRuleRepo
	trigger  func()
}

func NewImportBill(txRepo port.TransactionRepo, ruleRepo port.CategoryRuleRepo) *ImportBill {
	return &ImportBill{txRepo: txRepo, ruleRepo: ruleRepo}
}

// WithTrigger 挂一个导入成功后的钩子（例如唤醒 LLM 后台分类）
func (uc *ImportBill) WithTrigger(f func()) *ImportBill {
	uc.trigger = f
	return uc
}

type ImportBillInput struct {
	Source        domain.Source
	Account       domain.Account
	Member        string // 成员标注（可空）
	Filename      string
	Reader        io.Reader
	IncludeSalary bool
}

// Execute 解析账单 → 本地规则分类 → 批量入库（事务内去重）。
// 未命中分类的行以 status=pending_review + category_id=NULL 落地，等 LLM 或人工处理。
// "应跳过"的支出行与命中往来科目（转账/借还款/报销垫付）的行以 status=excluded 落地，
// 不进任何聚合，但在流水页上有名有姓，能被人工纠正——见 domain.IsTransferCategory。
// 收入默认跳过（可勾选同时导入平台明确标注为工资的收入；命中往来科目时也会以不计收支导入以抵平垫付/借款）。
func (uc *ImportBill) Execute(ctx context.Context, in ImportBillInput) (port.ImportResult, error) {
	parser, ok := bill.ParserFor(in.Source)
	if !ok {
		return port.ImportResult{}, fmt.Errorf("不支持的账单来源: %s", in.Source)
	}
	return uc.ExecuteWithParser(ctx, in, parser)
}

// ExecuteWithParser 用显式解析器走同一条 解析→规则分类→事务去重入库 链路
// （通用 CSV 导入用：解析器由映射动态构造，不在 ParserFor 注册表里）。
func (uc *ImportBill) ExecuteWithParser(ctx context.Context, in ImportBillInput, parser bill.Parser) (port.ImportResult, error) {
	if !in.Account.IsStorageAccount() {
		return port.ImportResult{}, fmt.Errorf("未指定账户归属（husband/wife）")
	}

	rawRows, err := parser.Parse(in.Reader)
	if err != nil {
		return port.ImportResult{}, fmt.Errorf("解析账单失败: %w", err)
	}
	customRules, err := uc.ruleRepo.ListActiveRules(ctx)
	if err != nil {
		return port.ImportResult{}, fmt.Errorf("读取分类规则失败: %w", err)
	}

	batchID := uuid.NewString()
	now := time.Now()
	var (
		rows           []port.ImportRow
		periodStart    time.Time
		periodEnd      time.Time
		skippedInvalid int
		pendingCat     int
		transferRows   int
	)
	for _, r := range rawRows {
		catID, skip, _ := ClassifyByCustomRules(r, customRules)
		isTransfer := domain.IsTransferCategory(catID)

		// 收入行默认跳过：可勾选导入工资收入，另外放行命中往来科目的收入（报销到账、收回借款），
		// 否则"垫付出去/借出去"那半边抵不平；其余工资/租金/收红包仍然不导入，免得淹没待核对队列。
		if r.Direction == domain.DirectionIncome {
			if in.IncludeSalary && (r.PlatformCategory == "工资" || r.PlatformCategory == "工资收入") {
				catID = "income.salary." + string(in.Account)
				skip = false
				isTransfer = false
			} else if !isTransfer {
				skippedInvalid++
				continue
			}
		}
		status := domain.TxStatusConfirmed
		switch {
		case skip || isTransfer:
			// skip 是 category_id 为空的老式"跳过导入"规则（用户自建的还可能有）；
			// isTransfer 是迁移 016 之后内置规则的落点。两者都是不计收支。
			status = domain.TxStatusExcluded
			transferRows++
		case catID == "":
			status = domain.TxStatusPendingReview
			pendingCat++
		}
		rows = append(rows, port.ImportRow{
			TransactionNo: r.TransactionNo,
			Tx: domain.Transaction{
				ID:               uuid.NewString(),
				Source:           r.Source,
				Account:          in.Account,
				Member:           in.Member,
				ImportBatchID:    batchID,
				OccurredAt:       r.OccurredAt,
				Counterparty:     r.Counterparty,
				Description:      r.Description,
				PlatformCategory: r.PlatformCategory,
				Amount:           r.Amount,
				Direction:        r.Direction,
				Status:           status,
				CategoryID:       catID,
				DeferredPayment:  r.DeferredPayment,
				RawRow:           r.RawRow,
				CreatedAt:        now,
				UpdatedAt:        now,
			},
		})

		if periodStart.IsZero() || r.OccurredAt.Before(periodStart) {
			periodStart = r.OccurredAt
		}
		if r.OccurredAt.After(periodEnd) {
			periodEnd = r.OccurredAt
		}
	}

	batch := domain.ImportBatch{
		ID:          batchID,
		Source:      parser.Source(),
		Account:     in.Account,
		Filename:    in.Filename,
		PeriodStart: periodStart,
		PeriodEnd:   periodEnd,
		TotalRows:   len(rawRows),
		CreatedAt:   now,
	}

	res, err := uc.txRepo.InsertBatch(ctx, batch, rows)
	if err != nil {
		return port.ImportResult{}, err
	}
	res.TotalRows = len(rawRows)
	res.SkippedInvalid = skippedInvalid
	res.PendingCategory = pendingCat
	res.TransferRows = transferRows
	res.EarliestOccurredAt = periodStart
	if uc.trigger != nil && pendingCat > 0 {
		uc.trigger()
	}
	return res, nil
}
