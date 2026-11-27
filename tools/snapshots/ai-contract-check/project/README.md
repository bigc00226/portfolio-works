# contract-check — 契約書チェック支援（自主開発）

中小企業の法務・総務が、業務委託契約書・秘密保持契約書（NDA）を読むときの **確認の補助** です。
**法的な助言ではありません。** 見つけるのは「人が読んで確かめるべき条項」の目印だけで、判断は人（必要なら専門家）が行います。

- **条項の分割**：第◯条（算用数字・漢数字）→ 項 → 号
- **個人情報のマスキング**：GiNZA の固有表現（人名・組織・日付・金額）＋ ルール（電話番号・住所・口座番号・金額）
- **注意する条項**：係り受けのルールで、損害賠償の上限なし・一方的な解除・自動更新・承諾なしの再委託・専属的合意管轄
- **評価**：注釈つきのサンプル（`data/gold.json`）で適合率・再現率
- **データ**：`data/contracts/` の契約書はすべて架空（自分で書いたもの。会社・人・住所・電話番号・口座は架空）

```powershell
uv venv; uv pip install -r pyproject.toml --group dev
python -m contract.split                 # 条・項・号に分けて、番号を確かめる
python -m contract.evaluate --pii        # マスキングの評価
python -m contract.evaluate              # 注意する条項の評価
python -m contract.report data/contracts/system_hoshu.txt   # HTML のレポート
pytest
```
