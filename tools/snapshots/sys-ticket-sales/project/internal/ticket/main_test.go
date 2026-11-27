package ticket

import (
	"bytes"
	"context"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"ticket-sales/db"
)

var (
	ctx      = context.Background()
	testPool *pgxpool.Pool
)

const (
	classS    = 1 // S席（指定席 120 席）
	classA    = 2 // A席（指定席 80 席）
	classFree = 3 // 自由席（100 枚）
)

// TestMain：テスト用の PostgreSQL（PGlite・メモリ上）を pglite-server で起動して、テーブルと開発用データを入れる
func TestMain(m *testing.M) {
	code, err := run(m)
	if err != nil {
		fmt.Fprintln(os.Stderr, "テスト用の DB:", err)
		os.Exit(1)
	}
	os.Exit(code)
}

func run(m *testing.M) (int, error) {
	l, err := net.Listen("tcp", "127.0.0.1:0") // 空いているポート
	if err != nil {
		return 0, err
	}
	port := l.Addr().(*net.TCPAddr).Port
	l.Close()
	server := filepath.Join("..", "..", "node_modules", "@electric-sql", "pglite-socket", "dist", "scripts", "server.js")
	cmd := exec.Command("node", server, "--db=memory://", fmt.Sprintf("--port=%d", port), "--max-connections=24")
	var out syncBuf
	cmd.Stdout, cmd.Stderr = &out, &out
	if err := cmd.Start(); err != nil {
		return 0, err
	}
	defer func() { cmd.Process.Kill(); cmd.Wait() }()
	for i := 0; !strings.Contains(out.String(), "listening"); i++ {
		if i > 900 {
			return 0, fmt.Errorf("pglite-server が起動しません: %s", out.String())
		}
		time.Sleep(100 * time.Millisecond)
	}
	url := fmt.Sprintf("postgres://postgres@127.0.0.1:%d/postgres?sslmode=disable&default_query_exec_mode=simple_protocol&pool_max_conns=16", port)
	if testPool, err = pgxpool.New(ctx, url); err != nil {
		return 0, err
	}
	defer testPool.Close()
	if err := db.Reset(ctx, testPool, nil); err != nil {
		return 0, err
	}
	return m.Run(), nil
}

type syncBuf struct {
	mu sync.Mutex
	b  bytes.Buffer
}

func (s *syncBuf) Write(p []byte) (int, error) { s.mu.Lock(); defer s.mu.Unlock(); return s.b.Write(p) }
func (s *syncBuf) String() string              { s.mu.Lock(); defer s.mu.Unlock(); return s.b.String() }

// newStore：販売のデータを空にした Store と、時計（11/7 22:00 から進む）
func newStore(t *testing.T) (*Store, *DevClock) {
	t.Helper()
	if err := db.ResetSales(ctx, testPool); err != nil {
		t.Fatal(err)
	}
	clk := &DevClock{}
	clk.Set(at("22:00:00"))
	return NewStore(testPool, clk), clk
}

// at は 11/7 の時刻
func at(hms string) time.Time {
	t, _ := time.ParseInLocation("2006-01-02 15:04:05", "2026-11-07 "+hms, JST)
	return t
}

// hold は仮押さえ（できなければテストを止める）
func hold(t *testing.T, s *Store, buyer string, class, qty int) *Hold {
	t.Helper()
	h, err := s.Hold(ctx, HoldRequest{BuyerID: buyer, ClassID: class, Qty: qty, IdemKey: buyer + "-1"})
	if err != nil {
		t.Fatalf("%s の仮押さえ: %v", buyer, err)
	}
	return h
}

// paid は仮押さえの支払いの通知（サンプルペイが送るもの）
func paid(h *Hold) PaymentEvent {
	return PaymentEvent{ID: fmt.Sprintf("evt_%d", h.ID), Type: "payment.succeeded",
		Data: PaymentData{PaymentID: fmt.Sprintf("pay_%d", h.ID), HoldID: h.ID, Amount: h.Amount}}
}

// count は SQL で数えた数
func count(t *testing.T, sql string, args ...any) int {
	t.Helper()
	var n int
	if err := testPool.QueryRow(ctx, sql, args...).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}
