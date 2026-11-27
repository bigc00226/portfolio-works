# anpi — 安否確認アプリ（Kotlin Multiplatform）

地震情報（気象庁の防災情報 XML）で安否確認を自動で始め、社員のアプリで回答を集め、部署ごとに集計して管理画面に届ける。

- `shared`：共通のロジック（Kotlin Multiplatform の commonMain）：震度・対象の判定・部署の木の集計・再通知
- `server`：Ktor（電文の受信・アプリの API・管理画面への WebSocket）
- `composeApp`：社員のアプリ（Compose Multiplatform）
- 要件：`docs/requirements.md`

## 開発

```powershell
.\gradlew.bat :shared:jvmTest :server:test      # テスト（JVM）
.\gradlew.bat :server:run                       # サーバー（4725 番、管理画面は /admin）
curl.exe -X POST --data-binary "@samples/jma/32-35_07_02_100915_VXSE51.xml" http://localhost:4725/api/jma
```

`samples/jma/` のサンプル電文の出典：気象庁「防災情報XMLフォーマット」技術資料（https://xml.kishou.go.jp/tec_material.html）。
公共データ利用規約（第1.0版）に準拠して利用（電文はそのまま。アプリの表示は電文から作ったもの）。
