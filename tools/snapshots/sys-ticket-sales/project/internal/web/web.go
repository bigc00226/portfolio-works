// Package web は購入画面・運営画面と API（net/http）
package web

import (
	"crypto/rand"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync/atomic"
	"time"

	"ticket-sales/internal/ticket"
)

//go:embed templates/*.html
var templates embed.FS

//go:embed static
var static embed.FS

// Config は画面と API の設定
type Config struct {
	Dev           bool             // 開発用の /dev/…（時計・販売データの初期化）
	WebhookSecret []byte           // サンプルペイの通知の署名の鍵
	PayURL        string           // サンプルペイ（支払いの画面）
	Clock         *ticket.DevClock // 開発用の時計
}

// Hooks は支払いの通知（webhook）の件数
type Hooks struct {
	Received     int64 `json:"received"`
	Confirmed    int64 `json:"confirmed"`
	Duplicate    int64 `json:"duplicate"`
	Refund       int64 `json:"refund"`
	BadSignature int64 `json:"badSignature"`
}

type server struct {
	store *ticket.Store
	cfg   Config
	log   *slog.Logger
	tmpl  *template.Template
	names map[int]string // 席種の名前
	hooks [5]atomic.Int64
}

// New は画面と API のハンドラー
func New(store *ticket.Store, cfg Config, log *slog.Logger, classes []ticket.Class) http.Handler {
	s := &server{store: store, cfg: cfg, log: log, names: map[int]string{}}
	for _, c := range classes {
		s.names[c.ID] = c.Name
	}
	s.tmpl = template.Must(template.New("").Funcs(s.funcs()).ParseFS(templates, "templates/*.html"))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", s.home)
	mux.HandleFunc("GET /holds/{id}", s.holdPage)
	mux.HandleFunc("GET /admin", s.admin)
	mux.HandleFunc("POST /api/holds", s.postHold)
	mux.HandleFunc("GET /api/holds/{id}", s.getHold)
	mux.HandleFunc("GET /api/admin/stats", s.stats)
	mux.HandleFunc("POST /webhooks/samplepay", s.webhook)
	mux.Handle("GET /static/", http.FileServerFS(static))
	if cfg.Dev {
		mux.HandleFunc("POST /dev/clock", s.devClock)
		mux.HandleFunc("POST /dev/reset", s.devReset)
	}
	return mux
}

/* ------------------------------------------------------------------ 画面 */

func (s *server) home(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	buyer := s.buyer(w, r)
	ev, err := s.store.Event(ctx)
	if err != nil {
		s.fail(w, err)
		return
	}
	classes, err := s.store.Classes(ctx)
	if err != nil {
		s.fail(w, err)
		return
	}
	seats, err := s.store.SeatMap(ctx, buyer)
	if err != nil {
		s.fail(w, err)
		return
	}
	mine, err := s.store.Mine(ctx, buyer)
	if err != nil {
		s.fail(w, err)
		return
	}
	type row struct {
		Label string
		Seats []ticket.SeatState
	}
	var rows []row
	for _, st := range seats {
		if len(rows) == 0 || rows[len(rows)-1].Label != st.Row {
			rows = append(rows, row{Label: st.Row})
		}
		rows[len(rows)-1].Seats = append(rows[len(rows)-1].Seats, st)
	}
	s.render(w, "home.html", map[string]any{"Title": ev.Name + "｜チケットの先着販売", "Page": "home", "Buyer": buyer,
		"NowMs": s.store.Now().UnixMilli(), "Event": ev, "Classes": classes, "Rows": rows, "Mine": mine})
}

func (s *server) holdPage(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	buyer := s.buyer(w, r)
	h, ok := s.ownHold(w, r, buyer)
	if !ok {
		return
	}
	ev, err := s.store.Event(ctx)
	if err != nil {
		s.fail(w, err)
		return
	}
	tickets, err := s.store.Tickets(ctx, h.ID)
	if err != nil {
		s.fail(w, err)
		return
	}
	s.render(w, "hold.html", map[string]any{"Title": "購入の確認｜" + ev.Name, "Page": "home", "Buyer": buyer,
		"NowMs": s.store.Now().UnixMilli(), "Event": ev, "Hold": h, "ClassName": s.names[h.ClassID], "Tickets": tickets})
}

func (s *server) admin(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	ev, err := s.store.Event(ctx)
	if err != nil {
		s.fail(w, err)
		return
	}
	stats, err := s.store.Stats(ctx)
	if err != nil {
		s.fail(w, err)
		return
	}
	recent, err := s.store.Recent(ctx, 8)
	if err != nil {
		s.fail(w, err)
		return
	}
	var total ticket.ClassStat
	for _, st := range stats {
		total.Capacity += st.Capacity
		total.Taken += st.Taken
		total.PaidQty += st.PaidQty
		total.HeldQty += st.HeldQty
		total.Tickets += st.Tickets
	}
	last, released := s.store.ExpiryStatus()
	s.render(w, "admin.html", map[string]any{"Title": "運営画面｜" + ev.Name, "Page": "admin", "Buyer": s.buyer(w, r),
		"Now": s.store.Now(), "Event": ev, "Stats": stats, "Total": total, "Recent": recent, "Hooks": s.hookCounts(),
		"ExpiryLast": last, "ExpiryReleased": released})
}

/* ------------------------------------------------------------------ API */

type holdView struct {
	*ticket.Hold
	ClassName string `json:"className"`
	PayURL    string `json:"payUrl"`
}

func (s *server) view(r *http.Request, h *ticket.Hold) holdView {
	back := "http://" + r.Host + "/holds/" + strconv.FormatInt(h.ID, 10)
	pay := fmt.Sprintf("%s/checkout?hold=%d&amount=%d&return=%s", s.cfg.PayURL, h.ID, h.Amount, url.QueryEscape(back))
	return holdView{h, s.names[h.ClassID], pay}
}

// postHold：申込（仮押さえ）。Idempotency-Key が同じ再送には、最初の仮押さえを返す
func (s *server) postHold(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ClassID int `json:"classId"`
		Qty     int `json:"qty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, errBody("申込の形式が正しくありません"))
		return
	}
	key := r.Header.Get("Idempotency-Key")
	if key == "" || len(key) > 100 {
		writeJSON(w, http.StatusBadRequest, errBody("Idempotency-Key が必要です"))
		return
	}
	h, err := s.store.Hold(r.Context(), ticket.HoldRequest{BuyerID: s.buyer(w, r), ClassID: in.ClassID, Qty: in.Qty, IdemKey: key})
	switch {
	case errors.Is(err, ticket.ErrSoldOut):
		writeJSON(w, http.StatusConflict, errBody(err.Error()))
	case errors.Is(err, ticket.ErrLimit), errors.Is(err, ticket.ErrQty), errors.Is(err, ticket.ErrNotFound):
		writeJSON(w, http.StatusUnprocessableEntity, errBody(err.Error()))
	case err != nil:
		s.log.Error("仮押さえ", "err", err)
		writeJSON(w, http.StatusInternalServerError, errBody("サーバーのエラーです"))
	case h.Replayed:
		w.Header().Set("Idempotent-Replayed", "true")
		writeJSON(w, http.StatusOK, s.view(r, h))
	default:
		s.log.Info("仮押さえ", "id", h.ID, "席種", s.names[h.ClassID], "枚数", h.Qty, "席", strings.Join(h.Seats, " "), "期限", h.ExpiresAt.Format("15:04:05"))
		writeJSON(w, http.StatusCreated, s.view(r, h))
	}
}

func (s *server) getHold(w http.ResponseWriter, r *http.Request) {
	if h, ok := s.ownHold(w, r, s.buyer(w, r)); ok {
		writeJSON(w, http.StatusOK, s.view(r, h))
	}
}

// webhook：サンプルペイからの支払いの通知（署名を確かめてから確定）
func (s *server) webhook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, errBody("本文を読めません"))
		return
	}
	s.hooks[0].Add(1)
	// 署名の時刻は、サーバーの本当の時刻と比べる（開発用の時計ではなく）
	if err := ticket.VerifySignature(s.cfg.WebhookSecret, r.Header.Get("Samplepay-Signature"), body, time.Now()); err != nil {
		s.hooks[4].Add(1)
		s.log.Warn("通知の署名", "err", err)
		writeJSON(w, http.StatusUnauthorized, errBody(err.Error()))
		return
	}
	var ev ticket.PaymentEvent
	if err := json.Unmarshal(body, &ev); err != nil || ev.Type != "payment.succeeded" {
		writeJSON(w, http.StatusBadRequest, errBody("通知の形式が正しくありません"))
		return
	}
	res, err := s.store.ConfirmPayment(r.Context(), ev)
	if err != nil {
		s.log.Error("支払いの通知", "event", ev.ID, "err", err)
		writeJSON(w, http.StatusInternalServerError, errBody("処理できませんでした")) // サンプルペイが送り直す
		return
	}
	level := slog.LevelInfo
	switch res {
	case ticket.Confirmed:
		s.hooks[1].Add(1)
	case ticket.Duplicate:
		s.hooks[2].Add(1)
	case ticket.Refund:
		s.hooks[3].Add(1)
		level = slog.LevelWarn
	}
	s.log.Log(r.Context(), level, "支払いの通知", "event", ev.ID, "hold", ev.Data.HoldID, "結果", string(res))
	writeJSON(w, http.StatusOK, map[string]any{"result": res})
}

func (s *server) stats(w http.ResponseWriter, r *http.Request) {
	st, err := s.store.Stats(r.Context())
	if err != nil {
		s.fail(w, err)
		return
	}
	last, released := s.store.ExpiryStatus()
	writeJSON(w, http.StatusOK, map[string]any{"classes": st, "webhooks": s.hookCounts(), "expiry": map[string]any{"last": last, "released": released}})
}

/* ------------------------------------------------------------------ 開発用 */

func (s *server) devClock(w http.ResponseWriter, r *http.Request) {
	var in struct {
		At time.Time `json:"at"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, errBody(err.Error()))
		return
	}
	s.cfg.Clock.Set(in.At)
	writeJSON(w, http.StatusOK, map[string]any{"now": s.store.Now()})
}

func (s *server) devReset(w http.ResponseWriter, r *http.Request) {
	if err := s.store.ResetSales(r.Context()); err != nil {
		s.fail(w, err)
		return
	}
	for i := range s.hooks {
		s.hooks[i].Store(0)
	}
	s.log.Info("開発用：販売のデータを空にしました")
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

/* ------------------------------------------------------------------ 共通 */

// buyer：買い手（開発中はブラウザーごとのランダムな ID を cookie に。本番はログインした会員）
func (s *server) buyer(w http.ResponseWriter, r *http.Request) string {
	if c, err := r.Cookie("buyer"); err == nil && c.Value != "" {
		return c.Value
	}
	b := make([]byte, 4)
	rand.Read(b)
	id := fmt.Sprintf("u%x", b)
	http.SetCookie(w, &http.Cookie{Name: "buyer", Value: id, Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode})
	r.AddCookie(&http.Cookie{Name: "buyer", Value: id})
	return id
}

// ownHold は買い手自身の仮押さえ（ほかの人のものは見つからない扱い）
func (s *server) ownHold(w http.ResponseWriter, r *http.Request, buyer string) (*ticket.Hold, bool) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	h, err := s.store.HoldByID(r.Context(), id)
	if errors.Is(err, ticket.ErrNotFound) || (err == nil && h.BuyerID != buyer) {
		http.NotFound(w, r)
		return nil, false
	}
	if err != nil {
		s.fail(w, err)
		return nil, false
	}
	return h, true
}

func (s *server) hookCounts() Hooks {
	return Hooks{s.hooks[0].Load(), s.hooks[1].Load(), s.hooks[2].Load(), s.hooks[3].Load(), s.hooks[4].Load()}
}

func (s *server) render(w http.ResponseWriter, name string, data any) {
	w.Header().Set("content-type", "text/html; charset=utf-8")
	if err := s.tmpl.ExecuteTemplate(w, name, data); err != nil {
		s.log.Error("画面", "name", name, "err", err)
	}
}

func (s *server) fail(w http.ResponseWriter, err error) {
	s.log.Error("エラー", "err", err)
	http.Error(w, "サーバーのエラーです", http.StatusInternalServerError)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("content-type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func errBody(msg string) map[string]string { return map[string]string{"error": msg} }

func (s *server) funcs() template.FuncMap {
	clock := func(v any, layout string) string {
		switch t := v.(type) {
		case time.Time:
			if !t.IsZero() {
				return t.In(ticket.JST).Format(layout)
			}
		case *time.Time:
			if t != nil {
				return t.In(ticket.JST).Format(layout)
			}
		}
		return "—"
	}
	return template.FuncMap{
		"yen": func(n int) string { return comma(n) + " 円" },
		"kind": func(k string) string {
			if k == ticket.Reserved {
				return "指定席"
			}
			return "自由席"
		},
		"left": func(c ticket.Class) int { return c.Capacity - c.Taken },
		"sub":  func(a, b int) int { return a - b },
		"pct": func(a, b int) float64 {
			if b == 0 {
				return 0
			}
			return math.Round(float64(a)*1000/float64(b)) / 10
		},
		"hm":   func(v any) string { return clock(v, "15:04") },
		"hms":  func(v any) string { return clock(v, "15:04:05") },
		"name": func(id int) string { return s.names[id] },
		"join": func(seats []string) string {
			if len(seats) == 0 {
				return "—"
			}
			return strings.Join(seats, " ")
		},
		"mask": func(id string) string { // 買い手の ID は伏せる
			if len(id) <= 2 {
				return id
			}
			return id[:2] + strings.Repeat("*", len(id)-2)
		},
		"status": func(st string) string {
			return map[string]string{"held": "仮押さえ中", "paid": "購入済み", "expired": "期限切れ"}[st]
		},
	}
}

func comma(n int) string {
	s := strconv.Itoa(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}
