// server：チケットの先着販売 API と画面（http://localhost:4740）。期限切れの仮押さえは 5 秒ごとに解放
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"ticket-sales/db"
	"ticket-sales/internal/ticket"
	"ticket-sales/internal/web"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	clock := &ticket.DevClock{} // 開発中は /dev/clock でずらせる
	if t, err := time.Parse(time.RFC3339, os.Getenv("DEV_CLOCK")); err == nil {
		clock.Set(t) // 開発用：時計を合わせて起動
	}
	log := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{
		ReplaceAttr: func(groups []string, a slog.Attr) slog.Attr {
			if a.Key == slog.TimeKey && len(groups) == 0 {
				return slog.String(slog.TimeKey, clock.Now().Format("15:04:05"))
			}
			return a
		},
	}))
	pool, err := pgxpool.New(ctx, env("DATABASE_URL", db.DevURL))
	if err != nil {
		log.Error("DB", "err", err)
		os.Exit(1)
	}
	defer pool.Close()
	store := ticket.NewStore(pool, clock)
	classes, err := store.Classes(ctx)
	if err != nil {
		log.Error("DB", "err", err)
		os.Exit(1)
	}
	go store.RunExpiry(ctx, 5*time.Second, log)

	cfg := web.Config{
		Dev:           env("APP_ENV", "dev") == "dev",
		WebhookSecret: []byte(env("SAMPLEPAY_WEBHOOK_SECRET", "dev-webhook-secret")),
		PayURL:        env("SAMPLEPAY_URL", "http://localhost:4743"),
		Clock:         clock,
	}
	srv := &http.Server{Addr: "localhost:4740", Handler: web.New(store, cfg, log, classes), ReadHeaderTimeout: 5 * time.Second}
	go func() {
		<-ctx.Done()
		srv.Shutdown(context.Background())
	}()
	log.Info("起動しました", "url", "http://localhost:4740", "運営画面", "/admin", "期限切れの解放", "5 秒ごと")
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		log.Error("server", "err", err)
		os.Exit(1)
	}
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
