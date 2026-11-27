package ticket

import (
	"context"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
)

// RunExpiry は期限切れの仮押さえを一定の間隔で解放する（席を販売に戻す）。ctx が終わるまで動く
func (s *Store) RunExpiry(ctx context.Context, every time.Duration, log *slog.Logger) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			n, err := s.ReleaseExpired(ctx)
			s.lastRun.Store(s.Now().UnixMilli())
			if err != nil {
				log.Error("期限切れの解放", "err", err)
				continue
			}
			if n > 0 {
				s.released.Add(int64(n))
				log.Info("期限切れの仮押さえを解放", "件数", n)
			}
		}
	}
}

// ExpiryStatus は期限切れの解放が最後に動いた時刻と、解放した件数
func (s *Store) ExpiryStatus() (time.Time, int64) {
	ms := s.lastRun.Load()
	if ms == 0 {
		return time.Time{}, s.released.Load()
	}
	return time.UnixMilli(ms).In(JST), s.released.Load()
}

type expiredHold struct {
	ID      int64
	ClassID int
	Qty     int
}

// ReleaseExpired は期限の過ぎた仮押さえを失効させて、席と枚数を戻す
func (s *Store) ReleaseExpired(ctx context.Context) (int, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	// まだ「仮押さえ」のものだけを失効にする（支払いの確定と重なっても、通るのはどちらか一方）
	rows, err := tx.Query(ctx, `UPDATE holds SET status = 'expired'
		WHERE status = 'held' AND expires_at <= $1
		RETURNING id, class_id, qty`, s.clock.Now())
	if err != nil {
		return 0, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[expiredHold])
	if err != nil {
		return 0, err
	}
	for _, h := range list {
		if err := release(ctx, tx, h); err != nil {
			return 0, err
		}
	}
	return len(list), tx.Commit(ctx)
}

// release は仮押さえの席（指定席）と枚数を戻す
func release(ctx context.Context, q Querier, h expiredHold) error {
	if _, err := q.Exec(ctx, `UPDATE seats SET hold_id = NULL WHERE hold_id = $1`, h.ID); err != nil {
		return err
	}
	_, err := q.Exec(ctx, `UPDATE seat_classes SET taken = taken - $2 WHERE id = $1`, h.ClassID, h.Qty)
	return err
}
