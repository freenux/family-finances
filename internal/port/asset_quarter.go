package port

import (
	"context"
	"errors"

	"family-finances/internal/domain"
)

var ErrQuarterConflict = errors.New("流水或草稿已更新，请刷新后重新核对")

type CashGroup struct {
	Month             string
	Account           domain.Account
	Source            domain.Source
	Direction         domain.Direction
	Status            domain.TxStatus
	Category          string
	Special, Deferred bool
	Amount            int64
	Count             int
}

type QuarterInput struct {
	Saved, Base       *domain.AssetQuarter
	Current, Previous *domain.AssetSnapshot
	Plan              domain.Pair
	Groups            []CashGroup
}

// 在同一个一致性视图下读取流水、校验版本并保存。返回 nil 表示只读。
type QuarterUpdate func(QuarterInput) (*domain.AssetQuarter, *domain.AssetSnapshot, error)
type AssetBookRepo interface {
	AssetSnapshotRepo
	WithQuarter(context.Context, domain.Period, QuarterUpdate) error
}
