package ticket

import (
	"context"
	"errors"
	"fmt"
	"time"
)

// Hold は席を 10 分間仮押さえする（指定席は空いている席を前の列から、自由席は枚数だけ）
func (s *Store) Hold(ctx context.Context, r HoldRequest) (*Hold, error) {
	if r.Qty < 1 || r.Qty > MaxPerBuyer {
		return nil, ErrQty
	}
	// 同じ申込の再送（Idempotency-Key が同じ）は、最初の仮押さえを返す
	if h, err := holdByKey(ctx, s.db, r); h != nil || err != nil {
		return h, err
	}
	c, err := s.Class(ctx, r.ClassID)
	if err != nil {
		return nil, err
	}
	if c.Taken+r.Qty > c.Capacity {
		return nil, ErrSoldOut // 残りが足りない
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	// 同じ買い手の申込は 1 つずつ（二度押し・4 枚までの確認が同時に通らないように）
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, r.BuyerID); err != nil {
		return nil, err
	}
	if h, err := holdByKey(ctx, tx, r); h != nil || err != nil {
		return h, err
	}
	if err := checkLimit(ctx, tx, r); err != nil { // 1 人 4 枚まで
		return nil, err
	}
	// 残りがあるときだけ増やす（確かめるのと増やすのを 1 本の UPDATE で）
	tag, err := tx.Exec(ctx, `UPDATE seat_classes SET taken = taken + $2
		WHERE id = $1 AND taken + $2 <= capacity`, c.ID, r.Qty)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, ErrSoldOut
	}
	h, err := insertHold(ctx, tx, r, c, s.clock.Now())
	if err != nil {
		return nil, err
	}
	if c.Kind == Reserved { // 指定席：空いている席を前の列から
		if h.Seats, err = pickSeats(ctx, tx, h.ID, c.ID, r.Qty); err != nil {
			return nil, err
		}
	}
	return h, tx.Commit(ctx)
}

// holdByKey は同じ買い手・同じ Idempotency-Key の仮押さえ（なければ nil）
func holdByKey(ctx context.Context, q Querier, r HoldRequest) (*Hold, error) {
	h, err := scanHold(q.QueryRow(ctx, holdSQL+` WHERE buyer_id = $1 AND idem_key = $2`, r.BuyerID, r.IdemKey))
	if errors.Is(err, ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	h.Replayed = true
	h.Seats, err = seatsOf(ctx, q, h.ID)
	return h, err
}

// checkLimit：1 人 4 枚まで（仮押さえ中 ＋ 購入済み）
func checkLimit(ctx context.Context, q Querier, r HoldRequest) error {
	var mine int
	if err := q.QueryRow(ctx, `SELECT COALESCE(SUM(qty), 0) FROM holds
		WHERE buyer_id = $1 AND status IN ('held', 'paid')`, r.BuyerID).Scan(&mine); err != nil {
		return err
	}
	if mine+r.Qty > MaxPerBuyer {
		return fmt.Errorf("%w（仮押さえ中・購入済み %d 枚）", ErrLimit, mine)
	}
	return nil
}

func insertHold(ctx context.Context, q Querier, r HoldRequest, c *Class, now time.Time) (*Hold, error) {
	h := &Hold{BuyerID: r.BuyerID, ClassID: c.ID, Qty: r.Qty, Amount: c.Price * r.Qty, Status: "held", CreatedAt: now, ExpiresAt: now.Add(HoldFor)}
	err := q.QueryRow(ctx, `INSERT INTO holds (buyer_id, class_id, qty, amount, idem_key, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
		h.BuyerID, h.ClassID, h.Qty, h.Amount, r.IdemKey, h.CreatedAt, h.ExpiresAt).Scan(&h.ID)
	return h, err
}

// pickSeats は空いている指定席を前の列から qty 席、仮押さえに割り当てる
func pickSeats(ctx context.Context, q Querier, holdID int64, classID, qty int) ([]string, error) {
	// 空いている席だけをまとめて押さえる（同時の申込は、ロック中の席を飛ばして次の席へ）
	tag, err := q.Exec(ctx, `UPDATE seats SET hold_id = $1
		WHERE id IN (SELECT id FROM seats WHERE class_id = $2 AND hold_id IS NULL
		             ORDER BY id LIMIT $3 FOR UPDATE SKIP LOCKED)`, holdID, classID, qty)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() < int64(qty) {
		return nil, ErrSoldOut
	}
	return seatsOf(ctx, q, holdID)
}
