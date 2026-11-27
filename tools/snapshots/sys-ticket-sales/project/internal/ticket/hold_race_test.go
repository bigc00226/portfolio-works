package ticket

import (
	"errors"
	"fmt"
	"sync"
	"testing"
)

// 同時の申込で売り越さない（負荷テストで見つかった売り越しの再発防止）
func TestHoldConcurrentNoOversell(t *testing.T) {
	s, _ := newStore(t)
	var mu sync.Mutex
	seats := map[string]int{}
	got := map[int]int{} // 席種 → 仮押さえできた枚数
	var wg sync.WaitGroup
	for i := range 200 {
		class := []int{classS, classFree}[i%2] // S席 120 席・自由席 100 枚に、2 枚ずつ 100 人ずつ
		wg.Add(1)
		go func() {
			defer wg.Done()
			h, err := s.Hold(ctx, HoldRequest{BuyerID: fmt.Sprintf("race-%03d", i), ClassID: class, Qty: 2, IdemKey: "k"})
			if errors.Is(err, ErrSoldOut) {
				return
			}
			if err != nil {
				t.Error(err)
				return
			}
			mu.Lock()
			defer mu.Unlock()
			got[class] += h.Qty
			for _, seat := range h.Seats {
				seats[seat]++
			}
		}()
	}
	wg.Wait()
	if got[classS] != 120 || got[classFree] != 100 {
		t.Fatalf("S席 %d 枚（120）・自由席 %d 枚（100）", got[classS], got[classFree])
	}
	for seat, n := range seats {
		if n > 1 {
			t.Errorf("%s を %d 人に", seat, n)
		}
	}
}
