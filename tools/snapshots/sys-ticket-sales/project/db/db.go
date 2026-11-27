// Package db はテーブル（migrations/）と開発用データ（seed.sql）を入れる
package db

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"sort"

	"github.com/jackc/pgx/v5/pgxpool"
)

// DevURL は開発用の DB（npm run db の PGlite）。pglite-server はすべての接続を 1 つのセッションで順番に処理するので、
// 1 つの文を 1 つのメッセージで送る simple_protocol にする（プリペアドステートメントは、接続をまたいで混ざる）
const DevURL = "postgres://postgres@127.0.0.1:4741/postgres?sslmode=disable&default_query_exec_mode=simple_protocol&pool_max_conns=16"

//go:embed migrations/*.sql seed.sql
var files embed.FS

// Migrate はまだ入れていないマイグレーションを、名前の順に入れる
func Migrate(ctx context.Context, pool *pgxpool.Pool, log func(string)) error {
	if _, err := pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)`); err != nil {
		return err
	}
	names, err := fs.Glob(files, "migrations/*.sql")
	if err != nil {
		return err
	}
	sort.Strings(names)
	for _, name := range names {
		var done bool
		if err := pool.QueryRow(ctx, `SELECT EXISTS (SELECT FROM schema_migrations WHERE name = $1)`, name).Scan(&done); err != nil {
			return err
		}
		if done {
			continue
		}
		sql, err := files.ReadFile(name)
		if err != nil {
			return err
		}
		tx, err := pool.Begin(ctx)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, string(sql)); err != nil {
			tx.Rollback(ctx)
			return fmt.Errorf("%s: %w", name, err)
		}
		if _, err := tx.Exec(ctx, `INSERT INTO schema_migrations VALUES ($1)`, name); err != nil {
			tx.Rollback(ctx)
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
		if log != nil {
			log("migrated " + name[len("migrations/"):])
		}
	}
	return nil
}

// Reset はテーブルを作り直して、開発用データを入れる
func Reset(ctx context.Context, pool *pgxpool.Pool, log func(string)) error {
	if _, err := pool.Exec(ctx, `DROP SCHEMA public CASCADE; CREATE SCHEMA public`); err != nil {
		return err
	}
	if err := Migrate(ctx, pool, log); err != nil {
		return err
	}
	seed, err := files.ReadFile("seed.sql")
	if err != nil {
		return err
	}
	if _, err := pool.Exec(ctx, string(seed)); err != nil {
		return fmt.Errorf("seed.sql: %w", err)
	}
	var classes, capacity, seats int
	if err := pool.QueryRow(ctx, `SELECT count(*), sum(capacity), (SELECT count(*) FROM seats) FROM seat_classes`).Scan(&classes, &capacity, &seats); err != nil {
		return err
	}
	if log != nil {
		log(fmt.Sprintf("seed: 公演 1・席種 %d（定員 %d）・指定席 %d 席", classes, capacity, seats))
	}
	return nil
}

// ResetSales は販売のデータ（仮押さえ・チケット）だけを空にする（テストと負荷テスト）
func ResetSales(ctx context.Context, pool *pgxpool.Pool) error {
	_, err := pool.Exec(ctx, `TRUNCATE tickets, holds RESTART IDENTITY;
		UPDATE seats SET hold_id = NULL;
		UPDATE seat_classes SET taken = 0`)
	return err
}
