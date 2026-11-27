package ticket

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// PaymentEvent は決済代行（サンプルペイ）からの通知
type PaymentEvent struct {
	ID   string      `json:"id"`   // evt_…（送り直しでも同じ）
	Type string      `json:"type"` // payment.succeeded
	Data PaymentData `json:"data"`
}

type PaymentData struct {
	PaymentID string `json:"payment_id"`
	HoldID    int64  `json:"hold_id"`
	Amount    int    `json:"amount"`
}

// Result は通知を処理した結果
type Result string

const (
	Confirmed Result = "confirmed" // 確定して発券
	Duplicate Result = "duplicate" // 同じ支払いの送り直し（処理済み）
	Refund    Result = "refund"    // 期限切れ・二重の支払い → 返金
)

var ErrSignature = errors.New("署名が正しくありません")

// Sign は通知の署名 t=<UNIX 秒>,v1=<HMAC-SHA256("t.本文")>（サンプルペイのモックとテスト）
func Sign(secret, body []byte, t time.Time) string {
	mac := hmac.New(sha256.New, secret)
	fmt.Fprintf(mac, "%d.", t.Unix())
	mac.Write(body)
	return fmt.Sprintf("t=%d,v1=%x", t.Unix(), mac.Sum(nil))
}

// VerifySignature は Samplepay-Signature を確かめる（5 分より前・先の時刻の通知は断る）
func VerifySignature(secret []byte, header string, body []byte, now time.Time) error {
	var ts int64
	var sig []byte
	for _, part := range strings.Split(header, ",") {
		k, v, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch k {
		case "t":
			ts, _ = strconv.ParseInt(v, 10, 64)
		case "v1":
			sig, _ = hex.DecodeString(v)
		}
	}
	if ts == 0 || len(sig) == 0 {
		return ErrSignature
	}
	if d := now.Sub(time.Unix(ts, 0)); d > 5*time.Minute || d < -5*time.Minute {
		return fmt.Errorf("%w（時刻が %s ずれています）", ErrSignature, d.Round(time.Second))
	}
	mac := hmac.New(sha256.New, secret)
	fmt.Fprintf(mac, "%d.", ts)
	mac.Write(body)
	if !hmac.Equal(mac.Sum(nil), sig) {
		return ErrSignature
	}
	return nil
}

// ConfirmPayment は支払いの通知で仮押さえを確定し、チケットを発券する
func (s *Store) ConfirmPayment(ctx context.Context, ev PaymentEvent) (Result, error) {
	h, err := s.HoldByID(ctx, ev.Data.HoldID)
	if err != nil {
		return "", err
	}
	if ev.Data.Amount != h.Amount {
		return "", fmt.Errorf("金額が違います（通知 %d 円・仮押さえ %d 円）", ev.Data.Amount, h.Amount)
	}
	if h.Status == "expired" {
		return Refund, nil // 期限切れの後の支払い：返金
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)
	// 「仮押さえ」から「支払い済み」に変えられたときだけ発券する（送り直し・同時の 2 通目は 0 行）
	tag, err := tx.Exec(ctx, `UPDATE holds SET status = 'paid', paid_at = $2, payment_id = $3
		WHERE id = $1 AND status = 'held'`, h.ID, s.clock.Now(), ev.Data.PaymentID)
	if err != nil {
		return "", err
	}
	if tag.RowsAffected() == 0 {
		return handled(ctx, tx, h.ID, ev.Data.PaymentID)
	}
	if err := issueTickets(ctx, tx, h); err != nil {
		return "", err
	}
	return Confirmed, tx.Commit(ctx)
}

// handled：もう「仮押さえ」ではない。同じ支払いの送り直しなら何もしない、ほか（期限切れ・別の支払い）は返金
func handled(ctx context.Context, q Querier, holdID int64, paymentID string) (Result, error) {
	var status string
	var paid *string
	if err := q.QueryRow(ctx, `SELECT status, payment_id FROM holds WHERE id = $1`, holdID).Scan(&status, &paid); err != nil {
		return "", err
	}
	if status == "paid" && paid != nil && *paid == paymentID {
		return Duplicate, nil
	}
	return Refund, nil
}

// issueTickets は 1 枚ずつ入場用の番号を発行する（指定席は席ごと）
func issueTickets(ctx context.Context, q Querier, h *Hold) error {
	seats := make([]*int, h.Qty) // 自由席は NULL
	rows, err := q.Query(ctx, `SELECT id FROM seats WHERE hold_id = $1 ORDER BY id`, h.ID)
	if err != nil {
		return err
	}
	for i := 0; rows.Next(); i++ {
		var id int
		if err := rows.Scan(&id); err != nil {
			return err
		}
		if i < len(seats) {
			seats[i] = &id
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	for _, seat := range seats {
		if _, err := q.Exec(ctx, `INSERT INTO tickets (hold_id, seat_id, code) VALUES ($1, $2, $3)`, h.ID, seat, newCode()); err != nil {
			return err
		}
	}
	return nil
}

// newCode は入場用の番号（推測できないランダムな 12 文字）
func newCode() string {
	const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 12)
	rand.Read(b)
	for i := range b {
		b[i] = abc[int(b[i])%len(abc)]
	}
	return string(b[:4]) + "-" + string(b[4:8]) + "-" + string(b[8:])
}
