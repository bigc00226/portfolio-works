/*
 * 見積書の日本語フォント：Noto Sans JP（SIL Open Font License 1.1）。npm の @expo-google-fonts/noto-sans-jp と同じファイルを
 * jsDelivr から読む（テストは node_modules の同じファイル）。SRI：CDN のファイルが変わっていたら読まない
 */
const FONT_URL = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-sans-jp@0.4.4/400Regular/NotoSansJP_400Regular.ttf';
const FONT_SRI = 'sha384-AbB/KQNjXBB8EFOInr+xnuLKP3AXwT7s/urfSbyEiZIONdVQEvhIdrJlmfkpJ2aV';

let font: Promise<ArrayBuffer> | undefined;
/** 1 回だけ読む（5.7 MB） */
export function loadFont(): Promise<ArrayBuffer> {
  font ??= fetch(FONT_URL, { integrity: FONT_SRI }).then((r) => r.arrayBuffer());
  return font;
}
