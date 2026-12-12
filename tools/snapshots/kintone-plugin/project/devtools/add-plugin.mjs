/*
 * 開発用の kintone で、修繕依頼アプリ（41）にプラグインを追加する
 * （本番の kintone では「アプリの設定 → プラグイン → 追加する」。ここでは REST API の「アプリにプラグインを追加する」）
 *   npm run add-plugin   （npm run upload のあと）
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

// プラグイン ID は署名の鍵で決まる：公開鍵の SHA-256 の先頭 32 桁を a〜p に置きかえたもの
const key = crypto.createPublicKey(fs.readFileSync('private.ppk'));
const hash = crypto.createHash('sha256').update(key.export({ type: 'spki', format: 'der' })).digest('hex');
const id = [...hash.slice(0, 32)].map((c) => 'abcdefghijklmnop'[parseInt(c, 16)]).join('');

const user = `${process.env.KINTONE_USERNAME}:${process.env.KINTONE_PASSWORD}`;
const res = await fetch(`${process.env.KINTONE_BASE_URL}/k/v1/preview/app/plugins.json`, {
  method: 'POST',
  headers: { 'X-Cybozu-Authorization': Buffer.from(user).toString('base64'), 'Content-Type': 'application/json' },
  body: JSON.stringify({ app: 41, ids: [id] }),
});
if (!res.ok) throw new Error(await res.text());
console.log(`アプリ 41 にプラグインを追加しました（${id}）`);
console.log('アプリの設定でプラグインを設定して、「アプリを更新」で反映します');
