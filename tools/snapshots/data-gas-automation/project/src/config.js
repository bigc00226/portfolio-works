/**
 * 設定：受注一覧のシート・Gmail のラベル・まとめの宛先
 * シートの ID はスクリプト プロパティの SHEET_ID（コードには書かない）
 */
const CONFIG = {
  sheetName: '受注一覧',
  label: '受注', // Gmail のフィルタで、法人注文フォームのメールに付く
  doneLabel: '取込済み', // 受注一覧に入れたメールに付ける
  summaryTo: 'eigyo@example.invalid',
  soonDays: 3, // 納品希望日が近い注文（日）
};

/** 受注一覧の列（メール ID は、同じメールを 2 回入れないため） */
const HEADER = ['受信日時', '注文番号', '会社名', 'ご担当者', '商品コード', '商品名', '数量', '納品希望日', 'メール ID'];

function orderBook_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
}

function orderSheet_() {
  return orderBook_().getSheetByName(CONFIG.sheetName);
}

/** 受注一覧の、見出しを除いたすべての行 */
function orderRows_(sheet) {
  const n = sheet.getLastRow() - 1;
  return n > 0 ? sheet.getRange(2, 1, n, HEADER.length).getValues() : [];
}
