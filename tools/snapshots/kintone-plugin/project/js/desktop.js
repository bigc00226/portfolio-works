/**
 * レコードの追加・編集の画面（PC とスマートフォン）：受付日と緊急度から、対応期限を営業日で入れる
 * （フィールドと営業日数は、プラグインの設定で選んだもの）
 */
(function (PLUGIN_ID) {
  'use strict';

  const config = kintone.plugin.app.getConfig(PLUGIN_ID);
  if (!config.received) return; // まだ設定されていない

  const days = JSON.parse(config.days); // 例 { 高: 1, 中: 3, 低: 5 }
  const closed = Eigyobi.closedDays(config.closed);
  const EDIT = [
    'app.record.create',
    'app.record.edit',
    'app.record.index.edit',
    'mobile.app.record.create',
    'mobile.app.record.edit',
  ];
  const on = (suffix) => EDIT.map((e) => `${e}.${suffix}`);

  /** 受付日と緊急度から対応期限（どちらかが空なら空） */
  function setDue(record) {
    const received = record[config.received].value;
    const n = days[record[config.urgency].value];
    record[config.due].value =
      received && n !== undefined
        ? Eigyobi.addBusinessDays(received, n, closed)
        : '';
  }

  kintone.events.on(on('show'), (event) => {
    event.record[config.due].disabled = true; // 期限はプラグインが入れる
    if (event.type.endsWith('record.create.show')) setDue(event.record);
    return event;
  });

  kintone.events.on(
    [...on(`change.${config.received}`), ...on(`change.${config.urgency}`)],
    (event) => {
      setDue(event.record);
      return event;
    },
  );
})(kintone.$PLUGIN_ID);
