# 営業日で期限を入れる（kintone プラグイン）

修繕依頼アプリ（店舗から総務への依頼）で、受付日と緊急度から **対応期限** を入れるプラグイン。
これまでは総務の担当がカレンダーを見て手で数えていて、祝日を数え間違えることがあった。

## 決めたこと

- 期限は **受付日の次の営業日から数えて N 営業日目**（N は緊急度ごと。いまは 高 1・中 3・低 5）
- 営業日でない日：土日・国民の祝日（総務より：年末年始 12/29〜1/3 も休み）
- 祝日は内閣府の「国民の祝日」の CSV から作る（毎年 2 月ごろに翌年の分が足される）
- 使うフィールドと営業日数は、プラグインの設定で選ぶ（ほかのアプリでも使えるように）
- 期限は手で変えない（プラグインが入れて、入力できないようにする）

## 作り

- `cli-kintone plugin init`（JavaScript のテンプレート）で作った
- js/eigyobi.js：営業日の計算（画面とテスト〔node:test〕で同じファイルを使う）
- js/holidays.js：`npm run holidays` で data/syukujitsu.csv（Shift_JIS）から作る
- js/desktop.js：レコードの追加・編集の画面／js/config.js・html/config.html：プラグインの設定画面
- 開発中は、kintone の代わり（kintone-local・http://localhost:4796）で動かす

```
npm run seed         # 開発用のアプリとデータ（dev-data/）
npm run kintone      # 開発用の kintone
npm run holidays     # 祝日（js/holidays.js）
npm test             # テスト
npm run keygen       # 署名の鍵 private.ppk（最初の 1 回だけ）
npm run build        # dist/plugin.zip
npm run upload       # kintone に読み込む（2 回目からは更新）
npm run add-plugin   # 開発用のアプリにプラグインを追加（最初の 1 回だけ）
npm run lint
```

private.ppk はリポジトリに入れない。なくすと同じプラグインとして更新できなくなる（プラグイン ID は鍵で決まる）ので、チームの保管場所に置く。
