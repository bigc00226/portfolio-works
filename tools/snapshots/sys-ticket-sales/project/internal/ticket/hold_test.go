package ticket

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

func TestHoldReservedFromFront(t *testing.T) {
	s, _ := newStore(t)
	a := hold(t, s, "buyer-1", classS, 2)
	b := hold(t, s, "buyer-2", classS, 3)
	if !slices.Equal(a.Seats, []string{"A-1", "A-2"}) || !slices.Equal(b.Seats, []string{"A-3", "A-4", "A-5"}) {
		t.Fatalf("席が前の列から順になっていない: %v %v", a.Seats, b.Seats)
	}
	if a.Amount != 15600 || !a.ExpiresAt.Equal(a.CreatedAt.Add(HoldFor)) {
		t.Fatalf("金額 %d 円・期限 %s", a.Amount, a.ExpiresAt)
	}
}

func TestHoldFreeSoldOut(t *testing.T) {
	s, _ := newStore(t)
	for i := range 25 {
		hold(t, s, fmt.Sprintf("buyer-%d", i), classFree, 4) // 25 人 × 4 枚 = 100 枚
	}
	_, err := s.Hold(ctx, HoldRequest{BuyerID: "late", ClassID: classFree, Qty: 1, IdemKey: "k"})
	if !errors.Is(err, ErrSoldOut) {
		t.Fatalf("101 枚目: %v（売り切れのはず）", err)
	}
}

func TestHoldLimitPerBuyer(t *testing.T) {
	s, _ := newStore(t)
	hold(t, s, "buyer-1", classS, 3)
	_, err := s.Hold(ctx, HoldRequest{BuyerID: "buyer-1", ClassID: classFree, Qty: 2, IdemKey: "second"})
	if !errors.Is(err, ErrLimit) {
		t.Fatalf("3 枚 ＋ 2 枚: %v（1 人 4 枚までのはず）", err)
	}
}

func TestHoldIdempotencyKey(t *testing.T) {
	s, _ := newStore(t)
	r := HoldRequest{BuyerID: "buyer-1", ClassID: classA, Qty: 2, IdemKey: "8f3c1e"}
	a, err := s.Hold(ctx, r)
	if err != nil {
		t.Fatal(err)
	}
	b, err := s.Hold(ctx, r) // 同じ申込の再送（通信のやり直し）
	if err != nil {
		t.Fatal(err)
	}
	if b.ID != a.ID || !b.Replayed {
		t.Fatalf("再送で別の仮押さえ: %d と %d", a.ID, b.ID)
	}
	if n := count(t, `SELECT taken FROM seat_classes WHERE id = $1`, classA); n != 2 {
		t.Fatalf("A席の枚数 %d（2 のはず）", n)
	}
}
