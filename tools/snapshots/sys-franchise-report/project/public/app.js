// 確認用の画面：GraphQL（/graphql）を開発用ユーザー（x-dev-user）として呼ぶだけの小さなページ
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const yen = (n) => n.toLocaleString('ja-JP');
const USERS = [
  ['mori', '森（本部）'],
  ['tanaka', '田中（SV）'],
  ['aoki', '青木（オーナー・みほんフーズ）'],
  ['ishii', '石井（オーナー・ためし屋）'],
  ['nakamura', '中村（店長・北町店）'],
];
const ROLE = { hq: '本部', sv: 'SV', owner: 'オーナー', manager: '店長' };
const VIEWS = { hq: ['monthly', 'invoices'], sv: ['monthly'], owner: ['monthly', 'invoices'], manager: ['reports'] };
const VIEW_LABEL = { monthly: '月次', reports: '日報', invoices: '請求書' };

const state = { login: localStorage.getItem('fc-dev-user') || 'mori', me: null, view: null, month: '2026-10', rmonth: '2026-11', confirm: false, msg: null, edit: null };

async function gql(op, query, variables = {}) {
  const res = await fetch('/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-dev-user': state.login },
    body: JSON.stringify({ operationName: op, query, variables }),
  });
  const body = await res.json();
  if (op !== 'Me' && body.extensions) $('#devSql').textContent = `GraphQL ${op} · SQL ${body.extensions.sql} 本 · ${body.extensions.ms} ms`;
  return body;
}

const MONTHLY = `query Monthly($month: String!) {
  stores { id code name franchisee { name } sv { name } month(month: $month) { days netSales royalty minimumApplied closed } }
}`;
const REPORTS = `query Reports($month: String!) {
  stores { name }
  dailyReports(month: $month) { id businessDate netSales customers note updatedAt }
}`;
const SUBMIT = `mutation Submit($input: DailyReportInput!) { submitDailyReport(input: $input) { id businessDate netSales } }`;
const CLOSE = `mutation Close($month: String!) { closeMonth(month: $month) { month stores invoices { number } } }`;
const INVOICES = `query Invoices($month: String!) {
  invoices(month: $month) { number franchiseeName issuedAt subtotal tax total lines { storeCode storeName netSales royalty minimumApplied } }
}`;

const monthSelect = (id, value, list) =>
  `<select id="${id}" class="mon">${list.map((m) => `<option value="${m}"${m === value ? ' selected' : ''}>${m.replace('-', ' 年 ')} 月</option>`).join('')}</select>`;
const message = () => (state.msg ? `<div class="msg ${state.msg.kind}">${esc(state.msg.text)}</div>` : '');

async function monthly() {
  const { data } = await gql('Monthly', MONTHLY, { month: state.month });
  const rows = data.stores;
  const sum = (k) => rows.reduce((a, r) => a + r.month[k], 0);
  const closed = rows.length > 0 && rows.every((r) => r.month.closed);
  const hq = state.me.role === 'hq';
  $('#main').innerHTML = `
    <div class="bar"><h1>月次の売上とロイヤリティ</h1>${monthSelect('month', state.month, ['2026-11', '2026-10'])}
      ${hq ? `<button type="button" id="close" class="btn primary"${closed ? ' disabled' : ''}>${closed ? '締め済み' : state.month.slice(5).replace(/^0/, '') + ' 月を締める'}</button>` : ''}</div>
    ${state.confirm ? `<div class="confirm" id="confirmBox"><p><b>${state.month.replace('-', ' 年 ')} 月を締めます。</b>店舗ごとの売上とロイヤリティを確定し、加盟店ごとに請求書を作ります。締めた月の日報は変更できません。</p>
      <button type="button" id="doClose" class="btn danger">締める</button><button type="button" id="cancelClose" class="btn">やめる</button></div>` : ''}
    ${message()}
    <div class="cards">
      <div class="card"><span>店舗</span><b>${rows.length}</b> 店</div>
      <div class="card"><span>税抜売上の合計</span><b>${yen(sum('netSales'))}</b> 円</div>
      <div class="card"><span>ロイヤリティの合計（税抜）</span><b>${yen(sum('royalty'))}</b> 円</div>
      <div class="card"><span>最低額の適用</span><b>${rows.filter((r) => r.month.minimumApplied).length}</b> 店</div>
    </div>
    <table class="grid">
      <thead><tr><th>コード</th><th>店舗</th><th>加盟店</th><th>SV</th><th class="n">日報</th><th class="n">税抜売上（円）</th><th class="n">ロイヤリティ（円）</th><th>状態</th></tr></thead>
      <tbody>${rows.map((r) => `<tr data-code="${r.code}"><td>${r.code}</td><td>${esc(r.name)}</td><td>${esc(r.franchisee.name)}</td><td>${esc(r.sv?.name ?? '')}</td>
        <td class="n">${r.month.days} 日</td><td class="n">${yen(r.month.netSales)}</td>
        <td class="n">${yen(r.month.royalty)}${r.month.minimumApplied ? ' <em class="tag">最低額</em>' : ''}</td>
        <td>${r.month.closed ? '<span class="st done">締め済み</span>' : '<span class="st">未締め</span>'}</td></tr>`).join('')}</tbody>
    </table>`;
  $('#month').addEventListener('change', (e) => { state.month = e.target.value; state.msg = null; render(); });
  $('#close')?.addEventListener('click', () => { state.confirm = true; render(); });
  $('#cancelClose')?.addEventListener('click', () => { state.confirm = false; render(); });
  $('#doClose')?.addEventListener('click', async () => {
    const res = await gql('Close', CLOSE, { month: state.month });
    state.confirm = false;
    state.msg = res.errors
      ? { kind: 'err', text: res.errors[0].message }
      : { kind: 'ok', text: `${res.data.closeMonth.month} を締めました（${res.data.closeMonth.stores} 店・請求書 ${res.data.closeMonth.invoices.length} 枚）` };
    render();
  });
}

async function reports() {
  const { data } = await gql('Reports', REPORTS, { month: state.rmonth });
  const e = state.edit || {};
  $('#main').innerHTML = `
    <div class="bar"><h1>日報 — ${esc(data.stores[0]?.name ?? '')}</h1>${monthSelect('rmonth', state.rmonth, ['2026-11', '2026-10'])}</div>
    <form class="form" id="form">
      <label>営業日<input id="date" placeholder="YYYY-MM-DD" value="${esc(e.businessDate ?? '')}"></label>
      <label>税抜売上（円）<input id="sales" inputmode="numeric" value="${esc(e.netSales ?? '')}"></label>
      <label>客数<input id="customers" inputmode="numeric" value="${esc(e.customers ?? '')}"></label>
      <label class="wide">メモ<input id="note" value="${esc(e.note ?? '')}"></label>
      <button type="submit" class="btn primary" id="submit">報告する</button>
    </form>
    ${message()}
    <table class="grid">
      <thead><tr><th>営業日</th><th class="n">税抜売上（円）</th><th class="n">客数</th><th>メモ</th><th>更新</th><th></th></tr></thead>
      <tbody>${data.dailyReports.map((r) => `<tr data-date="${r.businessDate}"><td>${r.businessDate}</td><td class="n">${yen(r.netSales)}</td><td class="n">${r.customers}</td><td>${esc(r.note)}</td>
        <td class="dim">${new Date(r.updatedAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
        <td><a href="#" class="edit" data-id="${r.id}">修正</a></td></tr>`).join('')}</tbody>
    </table>`;
  $('#rmonth').addEventListener('change', (ev) => { state.rmonth = ev.target.value; state.msg = null; state.edit = null; render(); });
  document.querySelectorAll('.edit').forEach((a) => a.addEventListener('click', (ev) => {
    ev.preventDefault();
    state.edit = data.dailyReports.find((r) => String(r.id) === a.dataset.id);
    state.msg = null;
    render();
  }));
  $('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const input = { businessDate: $('#date').value.trim(), netSales: Number($('#sales').value), customers: Number($('#customers').value), note: $('#note').value || null };
    const res = await gql('Submit', SUBMIT, { input });
    state.msg = res.errors ? { kind: 'err', text: res.errors[0].message } : { kind: 'ok', text: `${res.data.submitDailyReport.businessDate} の日報を報告しました` };
    if (!res.errors) state.edit = null;
    render();
  });
}

async function invoices() {
  const { data, errors } = await gql('Invoices', INVOICES, { month: state.month });
  const list = data?.invoices ?? [];
  $('#main').innerHTML = `
    <div class="bar"><h1>請求書（ロイヤリティ）</h1>${monthSelect('month', state.month, ['2026-11', '2026-10'])}</div>
    ${errors ? `<div class="msg err">${esc(errors[0].message)}</div>` : ''}
    ${list.length ? '' : '<p class="empty">この月の請求書はまだありません（月次の締めで作られます）</p>'}
    <div class="invs">${list.map((i) => `<section class="inv" data-no="${i.number}">
      <div class="inv-hd"><b>${esc(i.franchiseeName)} 御中</b><span>${i.number}</span><span>発行 ${new Date(i.issuedAt).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' })}</span></div>
      <table class="grid"><thead><tr><th>店舗</th><th class="n">税抜売上（円）</th><th class="n">ロイヤリティ（円）</th></tr></thead>
      <tbody>${i.lines.map((l) => `<tr><td>${l.storeCode} ${esc(l.storeName)}</td><td class="n">${yen(l.netSales)}</td><td class="n">${yen(l.royalty)}${l.minimumApplied ? ' <em class="tag">最低額</em>' : ''}</td></tr>`).join('')}</tbody></table>
      <dl class="tot"><dt>小計（10% 対象）</dt><dd>${yen(i.subtotal)} 円</dd><dt>消費税（10%）</dt><dd>${yen(i.tax)} 円</dd><dt class="g">合計</dt><dd class="g">${yen(i.total)} 円</dd></dl>
    </section>`).join('')}</div>`;
  $('#month').addEventListener('change', (e) => { state.month = e.target.value; render(); });
}

async function render() {
  $('#nav').innerHTML = VIEWS[state.me.role].map((v) => `<a href="#${v}" data-view="${v}" class="${v === state.view ? 'on' : ''}">${VIEW_LABEL[v]}</a>`).join('');
  if (state.view === 'monthly') await monthly();
  else if (state.view === 'reports') await reports();
  else await invoices();
}

async function start() {
  $('#devUser').innerHTML = USERS.map(([id, label]) => `<option value="${id}"${id === state.login ? ' selected' : ''}>${label}</option>`).join('');
  const { data } = await gql('Me', 'query Me { me { name role } }');
  state.me = data.me;
  $('#me').innerHTML = `<b>${esc(state.me.name)}</b><span>${ROLE[state.me.role]}</span>`;
  const views = VIEWS[state.me.role];
  const want = location.hash.slice(1);
  state.view = views.includes(want) ? want : views[0];
  await render();
}

$('#devSwitch').addEventListener('click', () => {
  state.login = $('#devUser').value;
  localStorage.setItem('fc-dev-user', state.login);
  location.hash = '';
  location.reload();
});
$('#nav').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-view]');
  if (!a) return;
  e.preventDefault();
  state.view = a.dataset.view;
  state.msg = null;
  state.confirm = false;
  history.replaceState(null, '', '#' + state.view);
  render();
});
start();
