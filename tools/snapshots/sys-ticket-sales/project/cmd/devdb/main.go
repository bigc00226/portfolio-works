// devdb：開発用の DB（npm run db の PGlite）にテーブルと開発用データを入れる
//
//	go run ./cmd/devdb           テーブルを作り直して、開発用データを入れる
//	go run ./cmd/devdb migrate   まだ入れていないマイグレーションだけ
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"

	"ticket-sales/db"
)

func main() {
	ctx := context.Background()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		url = db.DevURL
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		fail(err)
	}
	defer pool.Close()
	say := func(s string) { fmt.Println(s) }
	if len(os.Args) > 1 && os.Args[1] == "migrate" {
		err = db.Migrate(ctx, pool, say)
	} else {
		err = db.Reset(ctx, pool, say)
	}
	if err != nil {
		fail(err)
	}
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}
