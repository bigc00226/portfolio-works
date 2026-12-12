/** 毎朝：前日の法人注文をまとめて、営業チームに送る */
function sendMorningSummary() {
  const tz = Session.getScriptTimeZone();
  const ymd = (d) => Utilities.formatDate(d, tz, 'yyyy/MM/dd');
  const day = ymd(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const limit = ymd(new Date(Date.now() + CONFIG.soonDays * 24 * 60 * 60 * 1000));
  const rows = orderRows_(orderSheet_()).filter((r) => ymd(r[0]) === day);
  const qty = rows.reduce((sum, r) => sum + r[6], 0);
  const soon = rows.filter((r) => ymd(r[7]) <= limit).sort((a, b) => a[7] - b[7]);
  const body = [
    `${day} の法人注文（${CONFIG.sheetName}より）`,
    '',
    `件数：${rows.length} 件　合計数量：${qty} 点`,
    '',
    `納品希望日が ${CONFIG.soonDays} 日以内：${soon.length} 件`,
    ...soon.map((r) => `  ${ymd(r[7]).slice(5)}  ${r[2]}  ${r[4]} ${r[5]} × ${r[6]}`),
    '',
    `受注一覧：${orderBook_().getUrl()}`,
  ];
  GmailApp.sendEmail(CONFIG.summaryTo, `【受注】${day} の法人注文 ${rows.length} 件`, body.join('\n'));
  console.log(`${CONFIG.summaryTo} に送りました：${day} の ${rows.length} 件`);
}
