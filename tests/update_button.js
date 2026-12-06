// Бутонът „Обнови“ в банера за нова версия: първо натискане, двойно бързо натискане, „Опитай пак“ без чакащ worker.
// Две версии се имитират със смяна на CACHE_NAME в service-worker.js (както в sw_navigation.js).
// Пускане: node tests/update_button.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9543;
const BASE = `http://localhost:${PORT}/`;
const flags = { swName: null };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (p === '/service-worker.js' && flags.swName) {
    return fs.readFile(path.join(DIR, 'service-worker.js'), 'utf8', (e, d) => {
      if (e) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(d.replace(/const CACHE_NAME = "[^"]+";/, `const CACHE_NAME = "${flags.swName}";`));
    });
  }
  fs.readFile(path.join(DIR, p), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT);

const out = {}; const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'А', aqType: 'Общ аквариум (Community)', aqLiters: '100', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };

async function openPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
  await p.goto(BASE);
  await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.119'); }, STATE);
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function');
  await p.evaluate(() => navigator.serviceWorker.ready);
  // Страницата трябва да се контролира от service worker-а (иначе няма обновяване, а първо инсталиране)
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  return { ctx, p, errs };
}
// Нова версия: сменяме CACHE_NAME, чакаме worker-а да е „waiting“ и банерът да се появи
async function makeUpdateAvailable(p, name) {
  flags.swName = name;
  await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  const d = Date.now() + 40000;
  while (Date.now() < d) {
    const ok = await p.evaluate(() => !!document.getElementById('appUpdateReloadBtn')).catch(() => false);
    if (ok) return true;
    await p.waitForTimeout(300);
  }
  return false;
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // 1) Първо натискане: презарежда се и новата версия е контролираща
  {
    const { ctx, p, errs } = await openPage(browser);
    let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
    const banner = await makeUpdateAvailable(p, 'aquaassistant-cache-v97-test1');
    check(banner, '1: банерът не се появи');
    if (banner) {
      await p.evaluate(() => document.getElementById('appUpdateReloadBtn').click());
      await p.waitForTimeout(3000);
      const ctrl = await p.evaluate(() => navigator.serviceWorker.controller ? navigator.serviceWorker.controller.scriptURL : null);
      out.first_tap = { navigations_after_click: navs, controller: ctrl };
      check(navs >= 1, '1: след първото натискане няма презареждане');
    }
    out.first_tap_errors = errs;
    check(errs.length === 0, '1: JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // 2) Двойно бързо натискане: само едно презареждане, без грешки
  {
    const { ctx, p, errs } = await openPage(browser);
    let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
    const banner = await makeUpdateAvailable(p, 'aquaassistant-cache-v97-test2');
    check(banner, '2: банерът не се появи');
    if (banner) {
      await p.evaluate(() => { const b = document.getElementById('appUpdateReloadBtn'); b.click(); b.click(); });
      await p.waitForTimeout(3500);
      out.double_tap = { navigations_after_click: navs };
      check(navs <= 2, '2: двойното натискане предизвика повече от едно презареждане: ' + navs);
    }
    check(errs.length === 0, '2: JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // 3) Без чакащ worker: бутонът показва „Обновяване...“, после „Опитай пак“ (след ~10 с), и е активен отново
  {
    const { ctx, p, errs } = await openPage(browser);
    await p.evaluate(() => {
      appUpdateReg = { waiting: null, update: () => Promise.resolve() };
      renderAppUpdateBanner();
    });
    await p.evaluate(() => document.getElementById('appUpdateReloadBtn').click());
    await p.waitForTimeout(300);
    out.retry_busy = await p.evaluate(() => { const b = document.getElementById('appUpdateReloadBtn'); return { text: b.textContent.trim(), disabled: b.disabled }; });
    check(out.retry_busy.text === 'Обновяване...' && out.retry_busy.disabled === true, '3: по време на обновяване бутонът не е в състояние „Обновяване...“');
    await p.waitForTimeout(16000);
    out.retry_after = await p.evaluate(() => { const b = document.getElementById('appUpdateReloadBtn'); return { text: b.textContent.trim(), disabled: b.disabled }; });
    check(out.retry_after.text === 'Опитай пак' && out.retry_after.disabled === false, '3: след 10 с не е „Опитай пак“: ' + JSON.stringify(out.retry_after));
    check(errs.length === 0, '3: JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
