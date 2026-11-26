// 商品の仮の画像（SVG）：カテゴリの色と、シリーズの名前（撮影前の仮画像）
const COLOR = { coffee: ['#7a5236', '#f4ead9'], tea: ['#4f7a4a', '#e8f0df'], kitchen: ['#a2552c', '#f6e6d8'], bath: ['#3f6f8f', '#e1edf4'], stationery: ['#5a4f8c', '#e9e6f6'], outdoor: ['#4c6b3c', '#e5edd9'], daily: ['#7d7d7d', '#eeeeee'], interior: ['#8c5a6b', '#f4e6eb'] };
const MARK = { coffee: '珈', tea: '茶', kitchen: '厨', bath: '浴', stationery: '文', outdoor: '外', daily: '日', interior: '室' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function productSvg(p) {
  const [fg, bg] = COLOR[p.category];
  const name = p.name.replace(/（.*$/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${bg}"/>`
    + `<circle cx="200" cy="168" r="92" fill="${fg}" opacity=".14"/><text x="200" y="205" font-size="104" text-anchor="middle" fill="${fg}" font-family="serif">${MARK[p.category]}</text>`
    + `<text x="200" y="318" font-size="${name.length > 12 ? 21 : 25}" text-anchor="middle" fill="${fg}" font-family="sans-serif" font-weight="700">${esc(name)}</text>`
    + `<text x="200" y="352" font-size="19" text-anchor="middle" fill="${fg}" opacity=".75" font-family="sans-serif">${esc(p.variant || '')}</text></svg>`;
}
