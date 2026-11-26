import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePayer } from '../src/kana.ts';

test('半角カナを全角に、法人格の略語（先頭・末尾・途中）を外す', () => {
  assert.equal(normalizePayer('ﾕ)ﾃｽﾄｾｲｻｸｼﾖ'), 'テストセイサクシヨ');
  assert.equal(normalizePayer('ﾐﾎﾝｹﾝｾﾂ(ｶ'), 'ミホンケンセツ');
  assert.equal(normalizePayer('ﾐﾎﾝｹﾝｾﾂ(ｶ)ｵｵｻｶｼﾃﾝ'), 'ミホンケンセツオオサカシテン');
});

test('小さい文字は大きく、長音は「ー」に、空白は詰めて、得意先のカナと同じ形に', () => {
  assert.equal(normalizePayer('ﾐﾎﾝ ｶｲ'), normalizePayer('ミホンカイ'));
  assert.equal(normalizePayer('テストセイサクショ'), 'テストセイサクシヨ');
  assert.equal(normalizePayer('ﾃｽﾄﾎ-ﾑ'), 'テストホーム');
});

test('濁点・半濁点は前の文字と合わせて 1 文字に', () => {
  assert.equal(normalizePayer('ｶ)ﾃﾞﾓｼﾖｳｶｲ'), 'デモシヨウカイ');
  assert.equal(normalizePayer('ｻﾝﾌﾟﾙｺｳｷﾞﾖｳ(ｶ'), 'サンプルコウギヨウ');
});
