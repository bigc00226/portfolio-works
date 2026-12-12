# 案件管理アプリ（見積）のカスタマイズ

みほん生活館（架空）法人営業の kintone「案件管理」アプリ（12）に、見積の入力を助ける JavaScript カスタマイズを入れる。

## やりたいこと

- **見積明細の計算**：単価 × 数量で金額、小計・消費税・合計を入力しながら出す（手で計算して書かない）
- **消費税**：10% と 8%（軽減税率）が混ざる。インボイスの決まりどおり、税率ごとに合計してから 1 回だけ端数を切り捨てる
- **取引先の自動入力**：取引先コードを入れたら、取引先マスタ（11）から取引先名・支払条件を入れる
- **受注予定日**：過去の日付では保存できないようにする（今日は入れられる）

## 作り

- TypeScript で書き、esbuild で 1 つのファイル（dist/desktop.js）にして、cli-kintone でアプリに適用する
- フィールドの型は @kintone/dts-gen でアプリから作る（src/types/anken.d.ts）
- 計算と日付の処理は src/calc.ts・src/date.ts に分けて、vitest でテストする
- 開発中は、手元の kintone の代わり（kintone-local・http://localhost:4796）で動かす

## 見積書の PDF（2026-11 追加）

- 案件のレコードの「見積書を作る」ボタンで、見積書の PDF を作って **見積書フィールドに添付** し、新しいタブで開く
- PDF はブラウザーで作る（pdf-lib）。サーバーは置かない。金額はレコードの値、税率ごとの内訳は画面と同じ calc.ts で出す
- 日本語のフォントは Noto Sans JP（SIL Open Font License 1.1）。PDF には **使った文字だけ** を入れる（フォントは 5.7 MB）
- フォントは jsDelivr から版を決めて読み、SRI で中身を確かめる（src/font.ts）。テストは node_modules の同じファイル
- **前に作った見積書（お客様に出した版）は消さない**。同じ日に作り直したときだけ、新しいほうにする

```
npm run seed      # 開発用のアプリとデータ（dev-data/）
npm run kintone   # 開発用の kintone を起動
npm run typegen   # フィールドの型
npm test          # テスト
npm run deploy    # ビルドして、アプリに適用（JavaScript と CSS）
```
