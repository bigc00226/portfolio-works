package ticket

import (
	"errors"
	"sync"
	"testing"
	"time"
)

func TestWebhookSignature(t *testing.T) {
	secret, body, now := []byte("dev-webhook-secret"), []byte(`{"id":"evt_1"}`), at("22:05:00")
	if err := VerifySignature(secret, Sign(secret, body, now), body, now.Add(3*time.Second)); err != nil {
		t.Fatalf("正しい署名: %v", err)
	}
	if err := VerifySignature(secret, Sign(secret, body, now), []byte(`{"id":"evt_2"}`), now); !errors.Is(err, ErrSignature) {
		t.Fatalf("書き換えた本文: %v", err)
	}
	if err := VerifySignature(secret, Sign(secret, body, now.Add(-10*time.Minute)), body, now); !errors.Is(err, ErrSignature) {
		t.Fatalf("10 分前の通知: %v", err)
	}
}

// 決済代行は、受け取りの返事（2xx）が届かないと同じ通知を送り直す（同時に 2 通届くこともある）
func TestWebhookResentIssuesOnce(t *testing.T) {
	s, _ := newStore(t)
	h := hold(t, s, "buyer-1", classS, 2)
	ev := paid(h)
	var wg sync.WaitGroup
	for range 2 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := s.ConfirmPayment(ctx, ev); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	res, err := s.ConfirmPayment(ctx, ev) // 3 通目
	if err != nil {
		t.Fatal(err)
	}
	if n := count(t, `SELECT count(*) FROM tickets WHERE hold_id = $1`, h.ID); n != 2 {
		t.Fatalf("同じ通知が 3 回届いて、チケットが %d 枚（2 枚のはず）", n)
	}
	if res != Duplicate {
		t.Fatalf("3 通目の結果 %q（duplicate のはず）", res)
	}
}

func TestWebhookAfterExpiryRefunds(t *testing.T) {
	s, clk := newStore(t)
	h := hold(t, s, "buyer-1", classFree, 2)
	clk.Set(at("22:10:30"))
	if _, err := s.ReleaseExpired(ctx); err != nil {
		t.Fatal(err)
	}
	if res, err := s.ConfirmPayment(ctx, paid(h)); err != nil || res != Refund {
		t.Fatalf("期限切れの後の支払い: %q %v（refund のはず）", res, err)
	}
}
