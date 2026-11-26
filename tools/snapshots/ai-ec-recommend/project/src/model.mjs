// おすすめのモデル：閲覧と購入の協調フィルタリング（サーバーの起動時に、今日までのログで作る）
import { itemCF } from './cf.mjs';
import { readFile } from 'node:fs/promises';
import { contentSim } from './content.mjs';
import { hybrid } from './hybrid.mjs';

export async function buildModel(shop) {
  const viewed = itemCF(shop.sessions, 'view');
  const bought = itemCF(shop.sessions, 'buy');
  // 履歴の少ない新商品は、商品説明の近さ（埋め込み）で補う
  const content = contentSim(JSON.parse(await readFile('cache/item-vectors.json', 'utf8')));
  return { viewed: hybrid(viewed, content), bought: hybrid(bought, content) };
}
