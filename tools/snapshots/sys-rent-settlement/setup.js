/*
 * One-time setup of the sys-rent-settlement work folder (movie-work/sys-rent-settlement), all PHP through php-wasm:
 *
 *   node tools/snapshots/sys-rent-settlement/php.js composer create-project laravel/laravel moveout-settlement --prefer-dist --no-scripts
 *     (or, with composer.lock already there: … composer install --no-scripts)
 *   node tools/snapshots/sys-rent-settlement/php.js composer require dompdf/dompdf --no-scripts
 *   node tools/snapshots/sys-rent-settlement/php.js composer require pestphp/pest pestphp/pest-plugin-laravel --dev -W --no-scripts
 *   node tools/snapshots/sys-rent-settlement/setup.js      ← this file: what Composer's skipped scripts would do, plus
 *     .env for the app, the PDF font (BIZ UDPGothic, SIL OFL 1.1) in storage/fonts, the skeleton's example tests removed
 *
 * Then: node tools/snapshots/sys-rent-settlement/capture.js
 */
const fs = require('fs');
const path = require('path');
const PW = require('./php');

const APPDIR = path.join(PW.WORK, PW.APP);
const FONTS = path.join(PW.WORK, '..', 'sys-inventory-order', 'assets', 'fonts');

(async () => {
  const env = path.join(APPDIR, '.env');
  if (!fs.existsSync(env)) fs.copyFileSync(path.join(APPDIR, '.env.example'), env);
  let s = fs.readFileSync(env, 'utf8');
  const set = (k, v) => { const re = new RegExp(`^#?\\s*${k}=.*$`, 'm'); s = re.test(s) ? s.replace(re, `${k}=${v}`) : s.replace(/\s*$/, `\n${k}=${v}\n`); };
  set('APP_NAME', '"退去精算 DEMO"');
  set('APP_URL', 'http://127.0.0.1:4700');
  set('APP_LOCALE', 'ja');
  set('APP_FAKER_LOCALE', 'ja_JP');
  set('APP_TODAY', '2026-11-02');
  fs.writeFileSync(env, s);
  fs.mkdirSync(path.join(APPDIR, 'database'), { recursive: true });
  if (!fs.existsSync(path.join(APPDIR, 'database', 'database.sqlite'))) fs.writeFileSync(path.join(APPDIR, 'database', 'database.sqlite'), '');
  // the PDF font: BIZ UDPGothic (Morisawa, SIL Open Font License 1.1), the copy the sys-inventory-order video already uses
  fs.mkdirSync(path.join(APPDIR, 'storage', 'fonts'), { recursive: true });
  for (const f of ['BIZUDPGothic-Regular.ttf', 'BIZUDPGothic-Bold.ttf', 'OFL.txt']) fs.copyFileSync(path.join(FONTS, f), path.join(APPDIR, 'storage', 'fonts', f));
  // not part of this app: the skeleton's example tests and its AI-agent notes
  for (const f of ['tests/Unit/ExampleTest.php', 'tests/Feature/ExampleTest.php', 'CLAUDE.md', 'AGENTS.md', '.mcp.json']) fs.rmSync(path.join(APPDIR, f), { force: true });
  for (const args of [['artisan', 'package:discover', '--ansi'], ...(/^APP_KEY=\S+/m.test(s) ? [] : [['artisan', 'key:generate', '--ansi']])]) {
    const r = await PW.cli(args);
    console.log('php', args.join(' '), '→', r.code, (r.out + r.err).trim().slice(-400));
    if (r.code !== 0) process.exit(1);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
