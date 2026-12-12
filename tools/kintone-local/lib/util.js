/* multipart/form-data, zip files (the plugin package) and the plugin's ID / signature */
'use strict';
const zlib = require('zlib');
const crypto = require('crypto');

/** multipart/form-data → { fields: {name: string}, files: [{ name, filename, contentType, buf }] } */
function multipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) throw new Error('boundary がありません。');
  const boundary = Buffer.from('--' + (m[1] || m[2]).trim());
  const out = { fields: {}, files: [] };
  let pos = buf.indexOf(boundary);
  while (pos >= 0) {
    const start = pos + boundary.length;
    if (buf.slice(start, start + 2).toString() === '--') break;
    const headEnd = buf.indexOf('\r\n\r\n', start);
    const next = buf.indexOf(boundary, headEnd);
    if (headEnd < 0 || next < 0) break;
    const head = buf.slice(start + 2, headEnd).toString('utf8');
    const body = buf.slice(headEnd + 4, next - 2);
    const name = (/name="([^"]*)"/i.exec(head) || [])[1];
    const fn = /filename\*=UTF-8''([^;\r\n]+)/i.exec(head) ? decodeURIComponent(/filename\*=UTF-8''([^;\r\n]+)/i.exec(head)[1]) : (/filename="([^"]*)"/i.exec(head) || [])[1];
    const ct = (/content-type:\s*([^\r\n]+)/i.exec(head) || [])[1];
    if (fn != null) out.files.push({ name, filename: fn, contentType: ct, buf: body });
    else if (name) out.fields[name] = body.toString('utf8');
    pos = next;
  }
  return out;
}

/** the entries of a zip file → { name: Buffer } */
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip ファイルではありません。');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip ファイルが壊れています。');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    const lnl = buf.readUInt16LE(local + 26), lxl = buf.readUInt16LE(local + 28);
    const data = buf.slice(local + 30 + lnl + lxl, local + 30 + lnl + lxl + csize);
    if (!name.endsWith('/')) out[name] = method === 0 ? data : zlib.inflateRawSync(data);
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

/** the plugin's ID from its public key (the same rule as @kintone/plugin-packer: sha256 → 32 hex digits → a–p) */
function pluginId(pubkeyDer) {
  const hex = crypto.createHash('sha256').update(pubkeyDer).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(c <= '9' ? c.charCodeAt(0) + 49 : c.charCodeAt(0) + 10)).join('');
}

/** a plugin package (zip: contents.zip + PUBKEY + SIGNATURE) → { id, manifest, files } — the signature is checked */
function readPlugin(buf) {
  const outer = unzip(buf);
  if (!outer['contents.zip'] || !outer.PUBKEY || !outer.SIGNATURE) throw new Error('プラグインのファイルではありません。');
  const ok = crypto.verify('sha1', outer['contents.zip'], { key: outer.PUBKEY, format: 'der', type: 'spki' }, outer.SIGNATURE);
  if (!ok) throw new Error('プラグインの署名が正しくありません。');
  const files = unzip(outer['contents.zip']);
  if (!files['manifest.json']) throw new Error('manifest.json がありません。');
  const manifest = JSON.parse(files['manifest.json'].toString('utf8'));
  return { id: pluginId(outer.PUBKEY), manifest, files };
}

module.exports = { multipart, unzip, pluginId, readPlugin };
