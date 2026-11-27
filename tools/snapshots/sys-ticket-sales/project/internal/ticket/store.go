// Package ticket は先着販売の中心：仮押さえ・支払いの確定・期限切れの解放
package ticket

import (
	"context"
	"errors"
	"fmt"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"ticket-sales/db"
)

const (
	HoldFor     = 10 * time.Minute // 仮押さえの時間
	MaxPerBuyer = 4                // 1 人の上限（仮押さえ中 ＋ 購入済み）
	Reserved    = "reserved"       // 指定席（席ごと）
	Free        = "free"           // 自由席（枚数だけ）
)

var (
	ErrQty      = errors.New("枚数は 1〜4 枚です")
	ErrSoldOut  = errors.New("売り切れです（残りが足りません）")
	ErrLimit    = errors.New("1 人 4 枚までです")
	ErrNotFound = errors.New("見つかりません")
)

// Querier は *pgxpool.Pool と pgx.Tx のどちらでも
type Querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// Class は席種
type Class struct {
	ID       int    `json:"id"`
	Code     string `json:"code"`
	Name     string `json:"name"`
	Kind     string `json:"kind"`
	Price    int    `json:"price"`
	Capacity int    `json:"capacity"`
	Taken    int    `json:"taken"` // 仮押さえ中 ＋ 購入済みの枚数
}

// Hold は仮押さえ（支払うと購入）
type Hold struct {
	ID        int64      `json:"id"`
	BuyerID   string     `json:"-"`
	ClassID   int        `json:"classId"`
	Qty       int        `json:"qty"`
	Amount    int        `json:"amount"`
	Status    string     `json:"status"` // held / paid / expired
	Seats     []string   `json:"seats"`
	CreatedAt time.Time  `json:"createdAt"`
	ExpiresAt time.Time  `json:"expiresAt"`
	PaidAt    *time.Time `json:"paidAt,omitempty"`
	Replayed  bool       `json:"-"` // Idempotency-Key の再送で、前の仮押さえを返した
}

// HoldRequest は申込
type HoldRequest struct {
	BuyerID string
	ClassID int
	Qty     int
	IdemKey string
}

// Store は販売のデータ（PostgreSQL）
type Store struct {
	db       *pgxpool.Pool
	clock    Clock
	lastRun  atomic.Int64 // 期限切れの解放が最後に動いた時刻（UNIX ミリ秒）
	released atomic.Int64 // 期限切れで解放した件数
}

func NewStore(pool *pgxpool.Pool, clock Clock) *Store { return &Store{db: pool, clock: clock} }

// Now はアプリの時計の今
func (s *Store) Now() time.Time { return s.clock.Now() }

// ResetSales は販売のデータを空にする（開発用）
func (s *Store) ResetSales(ctx context.Context) error {
	s.released.Store(0)
	return db.ResetSales(ctx, s.db)
}

// Event は公演
type Event struct {
	Name     string
	Venue    string
	StartsAt time.Time
}

// Date は開演の日時（2026/12/19（土）18:00 開演）
func (e *Event) Date() string {
	t := e.StartsAt.In(JST)
	return fmt.Sprintf("%s（%s）%s 開演", t.Format("2006/01/02"), [...]string{"日", "月", "火", "水", "木", "金", "土"}[t.Weekday()], t.Format("15:04"))
}

// Event は公演（開発用データは 1 公演）
func (s *Store) Event(ctx context.Context) (*Event, error) {
	var e Event
	err := s.db.QueryRow(ctx, `SELECT name, venue, starts_at FROM events ORDER BY id LIMIT 1`).Scan(&e.Name, &e.Venue, &e.StartsAt)
	return &e, err
}

const classSQL = `SELECT id, code, name, kind, price, capacity, taken FROM seat_classes`

func scanClass(row pgx.Row) (Class, error) {
	var c Class
	err := row.Scan(&c.ID, &c.Code, &c.Name, &c.Kind, &c.Price, &c.Capacity, &c.Taken)
	if errors.Is(err, pgx.ErrNoRows) {
		return c, ErrNotFound
	}
	return c, err
}

// Class は席種（いまの枚数つき）
func (s *Store) Class(ctx context.Context, id int) (*Class, error) {
	c, err := scanClass(s.db.QueryRow(ctx, classSQL+` WHERE id = $1`, id))
	return &c, err
}

// Classes は公演の席種
func (s *Store) Classes(ctx context.Context) ([]Class, error) {
	rows, err := s.db.Query(ctx, classSQL+` ORDER BY id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (Class, error) { return scanClass(r) })
}

const holdSQL = `SELECT id, buyer_id, class_id, qty, amount, status, created_at, expires_at, paid_at FROM holds`

func scanHold(row pgx.Row) (*Hold, error) {
	var h Hold
	err := row.Scan(&h.ID, &h.BuyerID, &h.ClassID, &h.Qty, &h.Amount, &h.Status, &h.CreatedAt, &h.ExpiresAt, &h.PaidAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	h.CreatedAt, h.ExpiresAt = h.CreatedAt.In(JST), h.ExpiresAt.In(JST)
	if h.PaidAt != nil {
		t := h.PaidAt.In(JST)
		h.PaidAt = &t
	}
	return &h, nil
}

// seatsOf は仮押さえに割り当てた指定席（前の列から）
func seatsOf(ctx context.Context, q Querier, holdID int64) ([]string, error) {
	rows, err := q.Query(ctx, `SELECT row_label || '-' || num FROM seats WHERE hold_id = $1 ORDER BY id`, holdID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}

// HoldByID は仮押さえ（席つき）
func (s *Store) HoldByID(ctx context.Context, id int64) (*Hold, error) {
	h, err := scanHold(s.db.QueryRow(ctx, holdSQL+` WHERE id = $1`, id))
	if err != nil {
		return nil, err
	}
	h.Seats, err = seatsOf(ctx, s.db, id)
	return h, err
}

// Ticket は発券したチケット
type Ticket struct {
	Code string `json:"code"`
	Seat string `json:"seat,omitempty"`
}

// Tickets は仮押さえ（購入）のチケット
func (s *Store) Tickets(ctx context.Context, holdID int64) ([]Ticket, error) {
	rows, err := s.db.Query(ctx, `SELECT t.code, COALESCE(s.row_label || '-' || s.num, '')
		FROM tickets t LEFT JOIN seats s ON s.id = t.seat_id WHERE t.hold_id = $1 ORDER BY t.id`, holdID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[Ticket])
}

// Mine は買い手の仮押さえ中 ＋ 購入済みの枚数
func (s *Store) Mine(ctx context.Context, buyer string) (int, error) {
	var n int
	err := s.db.QueryRow(ctx, `SELECT COALESCE(SUM(qty), 0) FROM holds WHERE buyer_id = $1 AND status IN ('held', 'paid')`, buyer).Scan(&n)
	return n, err
}

// SeatState は座席表の 1 席
type SeatState struct {
	Row   string
	Num   int
	Class int
	State string // free / taken / mine
}

// SeatMap は指定席の座席表（買い手の席は mine）
func (s *Store) SeatMap(ctx context.Context, buyer string) ([]SeatState, error) {
	rows, err := s.db.Query(ctx, `SELECT s.row_label, s.num, s.class_id,
		  CASE WHEN h.id IS NULL OR h.status = 'expired' THEN 'free' WHEN h.buyer_id = $1 THEN 'mine' ELSE 'taken' END
		FROM seats s LEFT JOIN holds h ON h.id = s.hold_id ORDER BY s.id`, buyer)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[SeatState])
}

// ClassStat は席種ごとの販売の状況（運営画面・負荷テスト）
type ClassStat struct {
	Class
	HeldQty int `json:"heldQty"` // 仮押さえ中の枚数
	PaidQty int `json:"paidQty"` // 購入済みの枚数
	Seats   int `json:"seats"`   // 指定席：仮押さえ中・購入済みに割り当てた席
	Tickets int `json:"tickets"` // 発券した枚数
}

// Stats は席種ごとの販売の状況
func (s *Store) Stats(ctx context.Context) ([]ClassStat, error) {
	rows, err := s.db.Query(ctx, `SELECT c.id, c.code, c.name, c.kind, c.price, c.capacity, c.taken,
		  COALESCE(SUM(h.qty) FILTER (WHERE h.status = 'held'), 0),
		  COALESCE(SUM(h.qty) FILTER (WHERE h.status = 'paid'), 0),
		  (SELECT count(*) FROM seats x JOIN holds y ON y.id = x.hold_id WHERE x.class_id = c.id AND y.status IN ('held', 'paid')),
		  (SELECT count(*) FROM tickets t JOIN holds y ON y.id = t.hold_id WHERE y.class_id = c.id)
		FROM seat_classes c LEFT JOIN holds h ON h.class_id = c.id
		GROUP BY c.id ORDER BY c.id`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (ClassStat, error) {
		var st ClassStat
		err := r.Scan(&st.ID, &st.Code, &st.Name, &st.Kind, &st.Price, &st.Capacity, &st.Taken, &st.HeldQty, &st.PaidQty, &st.Seats, &st.Tickets)
		return st, err
	})
}

// Recent は新しい仮押さえ（運営画面）
func (s *Store) Recent(ctx context.Context, n int) ([]Hold, error) {
	rows, err := s.db.Query(ctx, holdSQL+` ORDER BY id DESC LIMIT $1`, n)
	if err != nil {
		return nil, err
	}
	list, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (Hold, error) {
		h, err := scanHold(r)
		if err != nil {
			return Hold{}, err
		}
		return *h, nil
	})
	for i := range list {
		if err == nil {
			list[i].Seats, err = seatsOf(ctx, s.db, list[i].ID)
		}
	}
	return list, err
}
