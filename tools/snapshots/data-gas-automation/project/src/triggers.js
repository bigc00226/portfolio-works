/** トリガーを作り直す：10 分おきに取り込み、毎朝 7 時台に前日のまとめ */
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('importOrders').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('sendMorningSummary').timeBased().atHour(7).everyDays(1).create();
  console.log(`トリガー ${ScriptApp.getProjectTriggers().length} 件を作りました`);
}
