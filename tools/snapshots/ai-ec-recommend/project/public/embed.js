// 埋め込み（文章 → 384 次元のベクトル）をブラウザーの中で計算する（transformers.js・WebAssembly）
// モデルはプロジェクト内に置いたものを使い、商品データを外に送らない
import { pipeline, env } from './vendor/transformers.min.js';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/models/';
env.backends.onnx.wasm.wasmPaths = '/vendor/';

export const MODEL = 'Xenova/multilingual-e5-small';
let extractor = null;

export async function load() {
  extractor ??= await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
  return extractor;
}

/** e5 は「query: 」「passage: 」の接頭辞をつけて使う（商品どうしの比較は query: にそろえる） */
export async function embed(texts, kind = 'query') {
  const ex = await load();
  const out = await ex(texts.map((t) => `${kind}: ${t}`), { pooling: 'mean', normalize: true });
  return out.tolist();
}
