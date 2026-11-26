// public/ の静的ファイル（商品ページの CSS・埋め込み用のページとモデル）
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream', '.svg': 'image/svg+xml' };

/** GET のファイル配信。見つからなければ false */
export async function serveFile(req, res) {
  const rel = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1));
  if (!rel || rel.startsWith('..')) return false;
  try {
    const body = await readFile(join('public', rel));
    res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream' });
    res.end(body);
    return true;
  } catch {
    return false;
  }
}

/** スクリプト（埋め込み）用：空いているポートで起動 */
export function serve() {
  return new Promise((ok) => {
    const server = createServer(async (req, res) => { if (!(await serveFile(req, res))) { res.writeHead(404); res.end(); } });
    server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
  });
}
