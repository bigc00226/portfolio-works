# invoice-reconcile

BtoB の請求・入金消込（自主開発・会社名や金額はすべて架空）。Node.js + TypeScript + PostgreSQL。

銀行の「振込入金通知」（全銀協フォーマット）を取り込み、振込名義から得意先を特定して、未消込の請求と消し込みます。
迷うものは確認画面で担当者が決め、消込済みの入金を仕訳の CSV にします。

## 開発の始め方

```sh
npm run db                    # PostgreSQL（開発用：PGlite のサーバー、data/pgdata）
npm run db:reset              # テーブルと開発用データ（得意先・未消込の請求）
npm run import -- <ファイル>  # 振込入金通知の取り込み
npm run reconcile             # 自動の消込
npm run review                # 確認画面 http://localhost:3000
npm run export                # 仕訳の CSV（out/）
npm test
```

`samples/nyukin_20261105.txt` は、全銀協フォーマットに沿って作ったサンプルデータです（銀行・会社はすべて架空）。
