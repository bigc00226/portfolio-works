/*
 * 振込依頼人名（銀行の半角カナ）と得意先のカナを、照合できる同じ形にそろえる
 *   ｶ)ﾃﾞﾓｼﾖｳｶｲ → デモシヨウカイ
 */

/** 半角カナ → 全角カナ（NFKC：濁点・半濁点も前の文字と合わせて 1 文字に） */
const toFullKana = (s: string) => s.normalize('NFKC');

/** 長音：銀行の名義では「-」 */
const LONG = /(?<=[ァ-ヴ])[-‐－]/g;

/** 小さい文字：銀行の名義では大きい文字 */
const SMALL: Record<string, string> = { ァ: 'ア', ィ: 'イ', ゥ: 'ウ', ェ: 'エ', ォ: 'オ', ッ: 'ツ', ャ: 'ヤ', ュ: 'ユ', ョ: 'ヨ', ヮ: 'ワ' };
const SMALL_RE = /[ァィゥェォッャュョヮ]/g;

/** 法人格の略語（株式会社 カ・有限会社 ユ・合同会社 ド・合名会社 メ・合資会社 シ・医療法人 イ・財団法人 ザイ・社団法人 シヤ）
 *  先頭は「カ)…」、途中は「…(カ)…」、末尾は「…(カ」 */
const ENTITY = 'カ|ユ|ド|メ|シ|イ|ザイ|シヤ';
const ENTITY_RE = new RegExp(`^(?:${ENTITY})\\)|\\((?:${ENTITY})\\)|\\((?:${ENTITY})$`, 'g');

export function normalizePayer(name: string): string {
  return toFullKana(name)
    .toUpperCase()
    .replace(LONG, 'ー')
    .replace(SMALL_RE, (c) => SMALL[c])
    .replace(ENTITY_RE, '')
    .replace(/[\s.,・]/g, '');
}
