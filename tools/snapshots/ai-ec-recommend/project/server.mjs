// 開発サーバー：商品ページ（/products/<商品ID>）とおすすめ。起動のときに、今日までのログでモデルを作る
//   npm run dev（node --watch：ファイルを保存すると再起動）
import { createServer } from 'node:http';
import { loadShop } from './src/data.mjs';
import { buildModel } from './src/model.mjs';
import { recommend } from './src/recommend.mjs';
import { productPage } from './src/page.mjs';
import { productSvg } from './src/art.mjs';
import { serveFile } from './src/static.mjs';

const PORT = Number(process.env.PORT || 4642);
const t0 = Date.now();
const shop = await loadShop();
const model = await buildModel(shop);
console.log(`おすすめのモデル：閲覧 ${shop.events.filter((e) => e.type === 'view').length.toLocaleString()}・購入 ${shop.events.filter((e) => e.type === 'buy').length.toLocaleString()} 件から（${Date.now() - t0}ms）`);

const cookie = (req, name) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '='))?.slice(name.length + 1) || null;

createServer(async (req, res) => {
  const t = Date.now();
  const url = new URL(req.url, 'http://localhost');
  const done = (code, type, body, headers = {}) => {
    res.writeHead(code, { 'content-type': type, ...headers });
    res.end(body);
    if (!url.pathname.startsWith('/img/')) console.log(`${req.method} ${url.pathname}${url.search} ${code} ${Date.now() - t}ms`);
  };
  const member = cookie(req, 'member');
  const m = url.pathname.match(/^\/products\/([\w-]+)$/);
  if (m) {
    const p = shop.product(m[1]);
    if (!p) return done(404, 'text/plain; charset=utf-8', '商品が見つかりません');
    const viewed = recommend(model.viewed, shop, p.id, { member });
    const bought = recommend(model.bought, shop, p.id, { member });
    return done(200, 'text/html; charset=utf-8', productPage(p, { viewed, bought, member }));
  }
  const img = url.pathname.match(/^\/img\/([\w-]+)\.svg$/);
  if (img && shop.product(img[1])) return done(200, 'image/svg+xml', productSvg(shop.product(img[1])));
  if (url.pathname === '/login' || url.pathname === '/logout') {
    const value = url.pathname === '/login' ? `member=${url.searchParams.get('member')}; Path=/; HttpOnly` : 'member=; Path=/; Max-Age=0';
    return done(302, 'text/plain', '', { location: url.searchParams.get('back') || '/', 'set-cookie': value });
  }
  if (url.pathname === '/') return done(302, 'text/plain', '', { location: '/products/dripper-1' });
  if (await serveFile(req, res)) return;
  done(404, 'text/plain', 'not found');
}).listen(PORT, () => console.log(`サンプル雑貨店：http://localhost:${PORT}`));
