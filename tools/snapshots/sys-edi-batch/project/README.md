# edi-batch — 受注データ連携バッチ

取引先から届く発注データ（CSV・固定長）を確認して、受注明細に取り込む Spring Batch のジョブ。

- Spring Boot 4.2 / Spring Batch 6.1 / Java 21 / PostgreSQL
- 要件と取引先ごとのファイル形式：`docs/requirements.md`

## 開発

```powershell
npm run db                                   # 開発用の PostgreSQL（PGlite・4721 番）
.\mvnw.cmd test                              # テスト（テスト用の PGlite をメモリ上に起動）
.\mvnw.cmd -q package -DskipTests            # target\edi-batch.jar
java -jar target\edi-batch.jar import inbox\T0012\ORD20261105-0640.csv
java -jar target\edi-batch.jar calendar 2026-12
java -jar target\edi-batch.jar admin         # 管理画面 http://localhost:4720
```
