// Node のスクリプトから埋め込みを使う：ヘッドレス Chrome で public/embed.js を動かす
// （ネイティブのランタイムを入れずに、日本語に対応した埋め込みモデルを使うため）
import puppeteer from 'puppeteer-core';
import { serve } from './static.mjs';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export async function openEmbedder() {
  const srv = await serve();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.goto(`${srv.url}/embed.html`);
  await page.waitForFunction('window.ready === true || !!window.loadError', { timeout: 120000 });
  const err = await page.evaluate(() => window.loadError);
  if (err) throw new Error(err);
  return {
    model: await page.evaluate(() => window.MODEL),
    embed: (texts, kind) => page.evaluate((t, k) => window.embed(t, k), texts, kind),
    async close() { await browser.close(); srv.close(); },
  };
}
