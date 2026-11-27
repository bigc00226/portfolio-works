// loadtest：販売開始の瞬間に、たくさんの人が同時に申し込む（開発用の環境で。最初に販売のデータを空にする）
//
//	go run ./cmd/loadtest -buyers 1000        仮押さえだけ
//	go run ./cmd/loadtest -buyers 1000 -pay   仮押さえできた人は、サンプルペイで支払う（通知で確定）
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"math/rand/v2"
	"net/http"
	"os"
	"slices"
	"strings"
	"sync"
	"time"

	"ticket-sales/internal/ticket"
)

type stats struct {
	Classes  []ticket.ClassStat `json:"classes"`
	Webhooks struct {
		Received  int `json:"received"`
		Confirmed int `json:"confirmed"`
		Duplicate int `json:"duplicate"`
		Refund    int `json:"refund"`
	} `json:"webhooks"`
}

type result struct {
	class, qty, status int
	seats              []string
	took               time.Duration
	err                error
}

func main() {
	n := flag.Int("buyers", 1000, "同時に申し込む人数")
	pay := flag.Bool("pay", false, "仮押さえできた人は支払う")
	api := flag.String("url", "http://localhost:4740", "販売 API")
	payURL := flag.String("payurl", "http://localhost:4743", "サンプルペイ")
	conns := flag.Int("conns", 200, "同時に開く接続の上限（Windows の接続の待ち行列は 200 まで）")
	flag.Parse()
	client := &http.Client{Timeout: 2 * time.Minute, Transport: &http.Transport{MaxConnsPerHost: *conns, MaxIdleConnsPerHost: *conns}}

	if _, err := call(client, *api+"/dev/reset", "", nil, nil); err != nil { // 販売のデータを空に（開発用）
		fail(err)
	}
	before := getStats(client, *api)
	capacity, names := 0, []string{}
	for _, c := range before.Classes {
		capacity += c.Capacity
		names = append(names, fmt.Sprintf("%s %d", c.Name, c.Capacity))
	}
	fmt.Printf("負荷テスト：%s 人が同時に申込（1 人 1〜4 枚・席種はランダム・接続は %d 本まで）／ 定員 %d（%s）\n", comma(*n), *conns, capacity, strings.Join(names, "・"))

	res := make([]result, *n)
	start := make(chan struct{})
	var wg sync.WaitGroup
	for i := range *n {
		r := rand.New(rand.NewPCG(uint64(i), 2026)) // 人ごとに決まった申込（何度でも同じ）
		class := []int{1, 1, 1, 1, 2, 2, 2, 3, 3, 3}[r.IntN(10)] // S席 4 割・A席 3 割・自由席 3 割
		qty := 1 + r.IntN(4)
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start // 全員そろってから一斉に
			t0 := time.Now()
			var h struct {
				ID     int64    `json:"id"`
				Amount int      `json:"amount"`
				Seats  []string `json:"seats"`
			}
			code, err := call(client, *api+"/api/holds", fmt.Sprintf("load-%04d", i), map[string]int{"classId": class, "qty": qty}, &h)
			res[i] = result{class: class, qty: qty, status: code, seats: h.Seats, took: time.Since(t0), err: err}
			if err != nil {
				res[i].status = 0
			}
			if *pay && code == http.StatusCreated {
				call(client, *payURL+"/v1/payments", "", map[string]any{"hold_id": h.ID, "amount": h.Amount}, nil)
			}
		}()
	}
	time.Sleep(300 * time.Millisecond)
	t0 := time.Now()
	close(start)
	wg.Wait()
	elapsed := time.Since(t0)

	var ok, soldOut, other int
	var firstErr string
	got := map[int]int{}        // 席種 → 仮押さえできた（201）枚数
	holders := map[string]int{} // 席 → その席を受け取った人数
	lat := make([]time.Duration, 0, len(res))
	for _, r := range res {
		lat = append(lat, r.took)
		switch r.status {
		case http.StatusCreated:
			ok++
			got[r.class] += r.qty
			for _, s := range r.seats {
				holders[s]++
			}
		case http.StatusConflict:
			soldOut++
		default:
			other++
			if firstErr == "" {
				firstErr = fmt.Sprint(r.status, " ", r.err)
			}
		}
	}
	slices.Sort(lat)
	q := func(p float64) string { return dur(lat[int(p*float64(len(lat)-1))]) }
	fmt.Printf("申込 %s 件 → 仮押さえ %d・売り切れ %d・エラー %d（%.1f 秒）\n", comma(len(res)), ok, soldOut, other, elapsed.Seconds())
	if other > 0 {
		fmt.Println("  最初のエラー:", firstErr)
	}
	fmt.Printf("応答時間 p50 %s・p95 %s・p99 %s（最大 %s）\n\n", q(.5), q(.95), q(.99), dur(lat[len(lat)-1]))

	after := getStats(client, *api)
	dup := map[int]int{} // 席種 → 2 人以上が受け取った席
	for seat, k := range holders {
		if k > 1 {
			dup[seatClass(seat)]++
		}
	}
	fmt.Println(pad("席種", 14) + lpad("定員", 6) + lpad("仮押さえ（応答）", 20) + lpad("超過", 8) + lpad("同じ席を 2 人以上に", 22) + lpad("DB の枚数", 12))
	var sum [5]int
	for _, c := range after.Classes {
		over := max(0, got[c.ID]-c.Capacity)
		d := "-"
		if c.Kind == ticket.Reserved {
			d = fmt.Sprint(dup[c.ID])
		}
		label := c.Name
		if c.Kind == ticket.Reserved {
			label += " 指定席"
		}
		fmt.Println(pad(label, 14) + lpad(fmt.Sprint(c.Capacity), 6) + lpad(fmt.Sprint(got[c.ID]), 20) + lpad(fmt.Sprint(over), 8) + lpad(d, 22) + lpad(fmt.Sprint(c.Taken), 12))
		sum[0], sum[1], sum[2], sum[3], sum[4] = sum[0]+c.Capacity, sum[1]+got[c.ID], sum[2]+over, sum[3]+dup[c.ID], sum[4]+c.Taken
	}
	fmt.Println(pad("合計", 14) + lpad(fmt.Sprint(sum[0]), 6) + lpad(fmt.Sprint(sum[1]), 20) + lpad(fmt.Sprint(sum[2]), 8) + lpad(fmt.Sprint(sum[3]), 22) + lpad(fmt.Sprint(sum[4]), 12))
	bad := other > 0
	if sum[2] > 0 || sum[3] > 0 {
		bad = true
		fmt.Printf("\x1b[31m⚠ 売り越し：定員 %d に %d 枚（%d 枚多い）・同じ席を 2 人以上に %d 席\x1b[0m\n", sum[0], sum[1], sum[1]-sum[0], sum[3])
	} else {
		fmt.Printf("\x1b[32m✓ 売り越しなし：仮押さえ %d 枚 ≦ 定員 %d・どの席も 1 人だけ\x1b[0m\n", sum[1], sum[0])
	}

	if *pay {
		paid, tickets := 0, 0
		var st stats
		for wait := 0; wait < 180; wait++ { // 通知が届いて確定するまで（最大 90 秒）
			time.Sleep(500 * time.Millisecond)
			st = getStats(client, *api)
			paid, tickets = 0, 0
			for _, c := range st.Classes {
				paid += c.PaidQty
				tickets += c.Tickets
			}
			if paid >= sum[1] && wait >= 6 {
				break
			}
		}
		w := st.Webhooks
		fmt.Printf("\n支払い %d 件 → 通知の受信 %d 回：確定 %d 件・同じ通知の送り直し %d 回（処理済みなので何もしない）・返金 %d 件\n", ok, w.Received, w.Confirmed, w.Duplicate, w.Refund)
		if tickets != paid || paid != sum[1] {
			bad = true
			fmt.Printf("\x1b[31m⚠ 発券 %d 枚・支払い済み %d 枚・仮押さえ %d 枚が合わない\x1b[0m\n", tickets, paid, sum[1])
		} else {
			fmt.Printf("\x1b[32m✓ 発券 %d 枚 ＝ 支払い済み %d 枚（二重の発券なし）\x1b[0m\n", tickets, paid)
		}
	}
	if bad {
		os.Exit(1)
	}
}

// call は JSON で POST する（buyer があれば、その買い手の cookie と Idempotency-Key をつける）
func call(client *http.Client, url, buyer string, in, out any) (int, error) {
	body, _ := json.Marshal(in)
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	req.Header.Set("content-type", "application/json")
	if buyer != "" {
		req.Header.Set("Cookie", "buyer="+buyer)
		req.Header.Set("Idempotency-Key", buyer+"-1")
	}
	res, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	if out != nil && res.StatusCode < 300 {
		err = json.NewDecoder(res.Body).Decode(out)
	}
	return res.StatusCode, err
}

func getStats(client *http.Client, api string) stats {
	var st stats
	res, err := client.Get(api + "/api/admin/stats")
	if err != nil {
		fail(err)
	}
	defer res.Body.Close()
	if err := json.NewDecoder(res.Body).Decode(&st); err != nil {
		fail(err)
	}
	return st
}

// seatClass は席の列から席種（A〜F 列は S席、G〜J 列は A席）
func seatClass(seat string) int {
	if seat[0] <= 'F' {
		return 1
	}
	return 2
}

func dur(d time.Duration) string {
	if d < time.Second {
		return fmt.Sprintf("%d ms", d.Milliseconds())
	}
	return fmt.Sprintf("%.2f 秒", d.Seconds())
}

func comma(n int) string {
	s := fmt.Sprint(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}

// 端末での幅（全角は 2）
func width(s string) int {
	w := 0
	for _, r := range s {
		if r >= 0x2e80 {
			w += 2
		} else {
			w++
		}
	}
	return w
}
func pad(s string, w int) string  { return s + strings.Repeat(" ", max(0, w-width(s))) }
func lpad(s string, w int) string { return strings.Repeat(" ", max(0, w-width(s))) + s }

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
