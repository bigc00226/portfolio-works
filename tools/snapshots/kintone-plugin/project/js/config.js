/**
 * プラグインの設定画面：使うフィールド（受付日・緊急度・対応期限）と、緊急度ごとの営業日数
 * 設定の値は文字列だけなので、営業日数は JSON にして保存する
 */
(function (PLUGIN_ID) {
  'use strict';

  const formEl = document.querySelector('.js-submit-settings');
  const cancelButtonEl = document.querySelector('.js-cancel-button');
  const receivedEl = document.querySelector('.js-received');
  const urgencyEl = document.querySelector('.js-urgency');
  const dueEl = document.querySelector('.js-due');
  const daysEl = document.querySelector('.js-days');
  const closedEl = document.querySelector('.js-closed'); // 会社の休業日

  const config = kintone.plugin.app.getConfig(PLUGIN_ID);
  const saved = config.days ? JSON.parse(config.days) : {};
  closedEl.value = config.closed || '';

  /** select に、その種類のフィールドを並べる */
  function fill(selectEl, fields, type, value) {
    for (const f of fields.filter((x) => x.type === type)) {
      selectEl.add(new Option(f.label, f.code, false, f.code === value));
    }
  }

  /** 緊急度の選択肢ごとに、営業日数の欄 */
  function renderDays(field) {
    daysEl.textContent = '';
    if (!field) return;
    const options = Object.values(field.options);
    options.sort((a, b) => Number(a.index) - Number(b.index));
    for (const o of options) {
      const row = daysEl.insertRow();
      row.insertCell().textContent = o.label;
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', min: '0', required: true });
      input.className = 'kintoneplugin-input-text';
      input.dataset.option = o.label;
      input.value = saved[o.label] ?? '';
      row.insertCell().append(input, ' 営業日');
    }
  }

  const url = kintone.api.url('/k/v1/preview/app/form/fields.json', true);
  kintone.api(url, 'GET', { app: kintone.app.getId() }).then((resp) => {
    const fields = Object.values(resp.properties);
    fill(receivedEl, fields, 'DATE', config.received);
    fill(urgencyEl, fields, 'DROP_DOWN', config.urgency);
    fill(dueEl, fields, 'DATE', config.due);
    renderDays(resp.properties[urgencyEl.value]);
    urgencyEl.addEventListener('change', () => {
      renderDays(resp.properties[urgencyEl.value]);
    });
  });

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const DAY = String.raw`\d{4}-\d\d-\d\d`;
    const ok = new RegExp(`^${DAY}([〜～~]${DAY})?$`);
    const lines = closedEl.value.split('\n').map((l) => l.trim());
    const bad = lines.find((l) => l && !ok.test(l));
    if (bad) {
      alert(`休業日の書き方が違います：${bad}`);
      return;
    }
    const days = {};
    for (const input of daysEl.querySelectorAll('input')) {
      days[input.dataset.option] = Number(input.value);
    }
    const next = {
      received: receivedEl.value,
      urgency: urgencyEl.value,
      due: dueEl.value,
      days: JSON.stringify(days),
      closed: lines.filter(Boolean).join('\n'),
    };
    kintone.plugin.app.setConfig(next, () => {
      window.location.href = '../../flow?app=' + kintone.app.getId();
    });
  });

  cancelButtonEl.addEventListener('click', () => {
    window.location.href = '../../' + kintone.app.getId() + '/plugin/';
  });
})(kintone.$PLUGIN_ID);
