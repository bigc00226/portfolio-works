package ticket

import (
	"fmt"
	"sync"
	"testing"
	"time"
)

// 期限の直後に、期限切れの解放と支払いの通知（期限の直前に払った人の分）が重なる
func TestReleaseKeepsPaidHolds(t *testing.T) {
	s, clk := newStore(t)
	var holds []*Hold
	for i := range 100 {
		holds = append(holds, hold(t, s, fmt.Sprintf("buyer-%03d", i), classFree, 1)) // 22:00 に自由席 1 枚ずつ
	}
	clk.Set(at("22:10:05")) // 期限（22:10）を過ぎた
	var wg sync.WaitGroup
	wg.Add(1)
	go func() { // 期限切れの解放（ワーカー）
		defer wg.Done()
		if _, err := s.ReleaseExpired(ctx); err != nil {
			t.Error(err)
		}
	}()
	time.Sleep(5 * time.Millisecond)
	for _, h := range holds { // 支払いの通知
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := s.ConfirmPayment(ctx, paid(h)); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	bad := count(t, `SELECT count(*) FROM holds h WHERE status = 'expired' AND EXISTS (SELECT FROM tickets t WHERE t.hold_id = h.id)`)
	if bad > 0 {
		t.Fatalf("発券したのに失効した仮押さえ：%d 件（その席がまた売られる）", bad)
	}
	paidQty := count(t, `SELECT COALESCE(SUM(qty), 0) FROM holds WHERE status = 'paid'`)
	if taken := count(t, `SELECT taken FROM seat_classes WHERE id = $1`, classFree); taken != paidQty {
		t.Fatalf("自由席の枚数 %d・支払い済み %d", taken, paidQty)
	}
}
