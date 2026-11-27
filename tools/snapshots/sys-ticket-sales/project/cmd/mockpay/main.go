// mockpay：開発用の決済代行のモック「サンプルペイ」（実際の決済はしない・http://localhost:4743）。
// 支払うと、販売 API に署名つきの通知（webhook）を送る。2xx の返事がなければ送り直す（at-least-once）。
// -dup：届いた通知をもう一度送る割合（返事が届かず送り直したときに、同じ通知が 2 回届くのを再現）
package main

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"flag"
	"fmt"
	"html/template"
	"log"
	mrand "math/rand/v2"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"time"

	"ticket-sales/internal/ticket"
)

type provider struct {
	hook   string
	dup    float64
	secret []byte
	client *http.Client
}

func main() {
	addr := flag.String("addr", "localhost:4743", "待ち受けるアドレス")
	hook := flag.String("webhook", "http://localhost:4740/webhooks/samplepay", "通知の送り先")
	dup := flag.Float64("dup", 0.1, "届いた通知をもう一度送る割合")
	flag.Parse()
	log.SetFlags(0)
	secret := os.Getenv("SAMPLEPAY_WEBHOOK_SECRET")
	if secret == "" {
		secret = "dev-webhook-secret"
	}
	p := &provider{hook: *hook, dup: *dup, secret: []byte(secret), client: &http.Client{Timeout: 10 * time.Second}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /checkout", p.page)
	mux.HandleFunc("POST /checkout", p.payForm)
	mux.HandleFunc("POST /v1/payments", p.payAPI)
	log.Printf("サンプルペイ（開発用のモック）http://%s → 通知の送り先 %s（同じ通知をもう一度送る割合 %.0f%%）", *addr, *hook, *dup*100)
	log.Fatal(http.ListenAndServe(*addr, mux))
}

// pay は支払いを受け付けて、通知を送る（送るのは裏で）
func (p *provider) pay(holdID int64, amount int) string {
	ev := ticket.PaymentEvent{ID: "evt_" + random(), Type: "payment.succeeded",
		Data: ticket.PaymentData{PaymentID: "pay_" + random(), HoldID: holdID, Amount: amount}}
	go func() {
		p.deliver(ev)
		if mrand.Float64() < p.dup {
			p.deliver(ev) // 同じ通知がもう一度届く
		}
	}()
	return ev.Data.PaymentID
}

// deliver は通知を送る。2xx でなければ 1・2・4・8 秒あけて送り直す
func (p *provider) deliver(ev ticket.PaymentEvent) {
	body, _ := json.Marshal(ev)
	for try, wait := 1, time.Second; try <= 5; try, wait = try+1, wait*2 {
		req, _ := http.NewRequest(http.MethodPost, p.hook, bytes.NewReader(body))
		req.Header.Set("content-type", "application/json")
		req.Header.Set("Samplepay-Signature", ticket.Sign(p.secret, body, time.Now()))
		res, err := p.client.Do(req)
		if err == nil {
			var out struct {
				Result string `json:"result"`
				Error  string `json:"error"`
			}
			json.NewDecoder(res.Body).Decode(&out)
			res.Body.Close()
			if res.StatusCode/100 == 2 {
				log.Printf("通知 %s（仮押さえ %d）→ %d %s", ev.ID, ev.Data.HoldID, res.StatusCode, out.Result)
				return
			}
			log.Printf("通知 %s → %d %s（%s 後に送り直し）", ev.ID, res.StatusCode, out.Error, wait)
		} else {
			log.Printf("通知 %s → 届かない（%s 後に送り直し）", ev.ID, wait)
		}
		time.Sleep(wait)
	}
}

var pageTmpl = template.Must(template.New("").Parse(`<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>サンプルペイ｜お支払い</title>
<style>
body { margin: 0; background: #eef3ef; font: 17px/1.6 "Segoe UI", "Yu Gothic UI", "Meiryo", sans-serif; color: #1d2a22; }
.sp-top { background: #1c6b46; color: #fff; padding: 14px 32px; font-weight: 700; font-size: 20px; }
.sp-top span { font-weight: 400; font-size: 14px; margin-left: 12px; opacity: .85; }
.sp-card { width: 460px; margin: 56px auto; background: #fff; border-radius: 14px; padding: 28px 34px; box-shadow: 0 4px 18px rgba(0,0,0,.08); }
.sp-shop { color: #5d6b62; margin: 0; }
.sp-amount { font-size: 40px; font-weight: 700; margin: 6px 0 2px; }
.sp-row { display: flex; justify-content: space-between; border-top: 1px solid #e2e8e4; padding: 10px 0; }
.sp-btn { width: 100%; margin-top: 18px; padding: 14px; border: 0; border-radius: 10px; background: #1c6b46; color: #fff; font: inherit; font-weight: 700; font-size: 19px; cursor: pointer; }
.sp-note { color: #5d6b62; font-size: 14px; margin-top: 14px; }
</style></head>
<body><div class="sp-top">サンプルペイ<span>開発用のモック（実際の決済はしません）</span></div>
<main class="sp-card">
<p class="sp-shop">TICKET DEMO（チケットの先着販売）</p>
<p class="sp-amount">{{.Amount}} 円</p>
<div class="sp-row"><span>ご注文</span><span>仮押さえ #{{.Hold}}</span></div>
<div class="sp-row"><span>お支払い方法</span><span>テスト用の残高</span></div>
<form method="post" action="/checkout">
<input type="hidden" name="hold" value="{{.Hold}}"><input type="hidden" name="amount" value="{{.Raw}}"><input type="hidden" name="return" value="{{.Return}}">
<button class="sp-btn" id="payBtn">支払う</button>
</form>
<p class="sp-note">支払うと、販売 API に署名つきの通知（webhook）を送り、元の画面に戻ります。</p>
</main></body></html>`))

func (p *provider) page(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	amount, _ := strconv.Atoi(q.Get("amount"))
	pageTmpl.Execute(w, map[string]any{"Hold": q.Get("hold"), "Raw": amount, "Amount": comma(amount), "Return": q.Get("return")})
}

func (p *provider) payForm(w http.ResponseWriter, r *http.Request) {
	hold, _ := strconv.ParseInt(r.FormValue("hold"), 10, 64)
	amount, _ := strconv.Atoi(r.FormValue("amount"))
	p.pay(hold, amount)
	back, err := url.Parse(r.FormValue("return"))
	if err != nil || back.Hostname() != "localhost" { // 戻り先は開発中の販売 API だけ
		http.Error(w, "戻り先が正しくありません", http.StatusBadRequest)
		return
	}
	http.Redirect(w, r, back.String(), http.StatusSeeOther)
}

// payAPI は画面なしの支払い（負荷テスト用）
func (p *provider) payAPI(w http.ResponseWriter, r *http.Request) {
	var in struct {
		HoldID int64 `json:"hold_id"`
		Amount int   `json:"amount"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.Header().Set("content-type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"payment_id": p.pay(in.HoldID, in.Amount)})
}

func random() string {
	b := make([]byte, 6)
	rand.Read(b)
	return fmt.Sprintf("%x", b)
}

func comma(n int) string {
	s := strconv.Itoa(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}
