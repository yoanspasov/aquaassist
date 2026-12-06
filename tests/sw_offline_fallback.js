// Етап Б2: без кеш и без отговор от мрежата страницата не остава празна — след ~10 с се показва съобщение с „Опитай пак“.
// Пускане: node tests/sw_offline_fallback.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9542;
const BASE = `http://localhost:${PORT}/`;
const flags = { indexHold: false };
const held = [];
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (p === '/index.html' && flags.indexHold) { held.push(res); return; } // мрежата „виси“ — няма отговор
  fs.readFile(path.join(DIR, p), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT);

const out = {}; const fail = []; const check = (c, m) => { if (!c) fail.push(m); };

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
  await p.goto(BASE);
  await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.118'); },
    { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'А', aqType: 'Общ аквариум (Community)', aqLiters: '100', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] });
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function');
  // Service worker-ът трябва да е активен и да е записал страницата в кеша
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForTimeout(1500);
  // Изчистваме кеша и правим мрежата да не отговаря
  await p.evaluate(async () => { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); });
  flags.indexHold = true;
  const t0 = Date.now();
  await p.goto(BASE, { waitUntil: 'commit', timeout: 60000 }).catch(() => {});
  let shownAt = null;
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline && shownAt === null) {
    const has = await p.evaluate(() => (document.body && document.body.innerText || '').includes('Опитай пак')).catch(() => false);
    if (has) shownAt = Date.now() - t0;
    else await p.waitForTimeout(100);
  }
  out.offline_message_after_ms = shownAt;
  check(shownAt !== null && shownAt >= 8000 && shownAt <= 13000, 'съобщението не се показа в 8–13 с: ' + shownAt);
  // Натискане на „Опитай пак“ след като връзката е възстановена
  flags.indexHold = false;
  for (const r of held.splice(0)) { try { r.writeHead(503); r.end(); } catch (e) {} }
  await p.evaluate(() => document.querySelector('button') && document.querySelector('button').click()).catch(() => {});
  await p.waitForFunction(() => typeof switchTab === 'function', null, { timeout: 25000 }).then(() => { out.retry_loaded = true; }).catch(() => { out.retry_loaded = false; });
  check(out.retry_loaded === true, 'след „Опитай пак“ приложението не се зареди');
  out.errors = errs;
  check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
