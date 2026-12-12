/*
 * データの置き場所（--data のフォルダー）
 *   apps.json            アプリ（フィールド・レイアウト・一覧・カスタマイズ・プラグイン・APIトークン）、ユーザー
 *   records/<app>.json   レコード
 *   files/               添付ファイル・カスタマイズのファイル（files.json が一覧）
 *   plugins/<id>/        読み込んだプラグイン（contents.zip を展開したもの）
 * 時刻は KINTONE_LOCAL_NOW_FILE（ISO の日時を書いたファイル）があればその時刻から進む時計、なければ実際の時刻。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function open(dir) {
  const P = (...a) => path.join(dir, ...a);
  fs.mkdirSync(P('records'), { recursive: true });
  fs.mkdirSync(P('files'), { recursive: true });
  fs.mkdirSync(P('plugins'), { recursive: true });
  const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
  const conf = readJson(P('apps.json'), { apps: [], users: [], plugins: [] });
  conf.plugins = conf.plugins || [];
  const files = readJson(P('files', 'files.json'), {});
  const recs = {};
  const temp = new Map(); // fileKey → { name, contentType, size, buf, at }

  // the clock: KINTONE_LOCAL_NOW_FILE holds a time (ISO); it runs on from there (from the file's last change)
  const now = () => {
    const f = process.env.KINTONE_LOCAL_NOW_FILE;
    if (f && fs.existsSync(f)) {
      const t = new Date(fs.readFileSync(f, 'utf8').trim());
      if (!isNaN(t)) return new Date(t.getTime() + Math.max(0, Date.now() - fs.statSync(f).mtimeMs));
    }
    return new Date();
  };
  const stamp = () => { const t = now(); t.setUTCSeconds(0, 0); return t.toISOString().replace('.000Z', 'Z'); };

  function saveConf() { fs.writeFileSync(P('apps.json'), JSON.stringify(conf, null, 1)); }
  function app(id) { return conf.apps.find((a) => String(a.id) === String(id)) || null; }
  function records(id) {
    const k = String(id);
    if (!recs[k]) recs[k] = readJson(P('records', `${k}.json`), []);
    return recs[k];
  }
  const dirty = new Set();
  let timer = null;
  function saveRecords(id) {
    dirty.add(String(id));
    if (timer) return;
    timer = setTimeout(flush, 50);
  }
  function flush() {
    clearTimeout(timer); timer = null;
    for (const k of dirty) fs.writeFileSync(P('records', `${k}.json`), JSON.stringify(recs[k]));
    dirty.clear();
  }

  /* ---------------------------------------------------------------- files */
  function putTemp(name, contentType, buf) {
    const fileKey = crypto.randomUUID();
    temp.set(fileKey, { name, contentType: contentType || 'application/octet-stream', size: String(buf.length), buf, at: Date.now() });
    return fileKey;
  }
  /** a fileKey written to a FILE field: an upload (temporary key) becomes a stored file; a stored key stays */
  function attach(fileKey) {
    if (!fileKey) return null;
    if (files[fileKey]) return { ...files[fileKey], fileKey };
    const t = temp.get(fileKey);
    if (!t) return null;
    const key = (now().toISOString().replace(/\D/g, '').slice(0, 14) + crypto.randomBytes(18).toString('hex').toUpperCase()).slice(0, 49);
    fs.writeFileSync(P('files', key), t.buf);
    files[key] = { contentType: t.contentType, name: t.name, size: t.size };
    fs.writeFileSync(P('files', 'files.json'), JSON.stringify(files, null, 1));
    temp.delete(fileKey);
    return { ...files[key], fileKey: key };
  }
  /** a fileKey written to a record's FILE field: only an upload's (temporary) key — the keys a record GET returns are for
   *  downloads only (cybozu.dev フィールド形式「取得時のレスポンスに含まれるファイルキーは、ファイルダウンロードにのみ利用できます」) */
  function attachUpload(fileKey) {
    return fileKey && temp.has(fileKey) ? attach(fileKey) : null;
  }
  function readFile(fileKey) {
    if (files[fileKey]) return { ...files[fileKey], buf: fs.readFileSync(P('files', fileKey)) };
    const t = temp.get(fileKey);
    return t ? { ...t } : null;
  }
  function takeTemp(fileKey) { const t = temp.get(fileKey); return t || null; }

  /* ---------------------------------------------------------------- users */
  function user(code) { return conf.users.find((u) => u.code === code) || null; }
  function login(name, password) { return conf.users.find((u) => u.code === name && u.password === password) || null; }

  process.on('exit', flush);
  return { dir, conf, app, records, saveRecords, saveConf, flush, now, stamp, putTemp, attach, attachUpload, readFile, takeTemp, user, login, P };
}

module.exports = { open };
