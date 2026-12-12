/** 法人注文フォームのメールの本文から、注文を 1 件取り出す（読めなければ null） */
function parseOrder(body) {
  const get = (name) => {
    const m = body.match(new RegExp('^' + name + '：(.*)$', 'm'));
    return m ? m[1].trim() : '';
  };
  const order = {
    no: get('注文番号'),
    company: get('会社名'),
    person: get('ご担当者'),
    code: get('商品コード'),
    item: get('商品名'),
    qty: toQty_(get('数量')),
    due: get('納品希望日'),
  };
  return order.no && order.code && order.qty > 0 ? order : null;
}

/** 数量：全角の数字や、単位（個・点・枚・本・箱）が付いていても数にする（数でなければ NaN） */
function toQty_(text) {
  const t = text.normalize('NFKC').replace(/\s/g, '').replace(/(個|点|枚|本|箱)$/, '');
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

/** 受注ラベルのメールのうち、まだ取り込んでいないものを受注一覧に足す（同じメールは 2 回入れない） */
function importOrders() {
  const sheet = orderSheet_();
  const done = GmailApp.getUserLabelByName(CONFIG.doneLabel) || GmailApp.createLabel(CONFIG.doneLabel);
  const seen = new Set(orderRows_(sheet).map((r) => r[HEADER.length - 1]));
  const threads = GmailApp.search(`label:${CONFIG.label} -label:${CONFIG.doneLabel}`);
  const rows = [];
  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const o = parseOrder(msg.getPlainBody());
      if (!o || seen.has(msg.getId())) continue;
      rows.push([msg.getDate(), o.no, o.company, o.person, o.code, o.item, o.qty, o.due, msg.getId()]);
    }
  }
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADER.length).setValues(rows);
  threads.forEach((t) => t.addLabel(done)); // シートに書けてからラベルを付ける
  console.log(`受注メール ${rows.length} 件を${CONFIG.sheetName}に追加しました`);
}

/** 突き合わせ：受注ラベルのメールが、すべて受注一覧にあるか */
function auditOrders() {
  const ids = new Set(orderRows_(orderSheet_()).map((r) => r[HEADER.length - 1]));
  const missing = [];
  let total = 0;
  for (const thread of GmailApp.search(`label:${CONFIG.label}`)) {
    for (const msg of thread.getMessages()) {
      total++;
      if (!ids.has(msg.getId())) missing.push(msg);
    }
  }
  console.log(`受注メール ${total} 件・${CONFIG.sheetName} ${ids.size} 行`);
  if (missing.length) {
    const read = missing.filter((m) => !m.isUnread()).length;
    const nos = missing.slice(0, 3).map((m) => (parseOrder(m.getPlainBody()) || { no: m.getSubject() }).no);
    console.error(`${CONFIG.sheetName}にないメール ${missing.length} 件（うち既読 ${read} 件）：${nos.join('、')}${missing.length > 3 ? ' ほか' : ''}`);
  }
}
