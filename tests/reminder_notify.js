// Проверка на напомнянията за аквариума: през service worker (showNotification), не през new Notification().
// Пускане: node tests/reminder_notify.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9611; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };
async function open(browser, notify) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, n]) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.121'); localStorage.setItem('aquaAssistantNotify', n ? '1' : '0'); }, [STATE, notify]);
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  // Имитация: разрешение „granted“, спирам директния конструктор и записвам системните известия
  await p.evaluate(() => {
    window.__ctor = 0; window.__notes = [];
    window.Notification = function () { window.__ctor++; };
    window.Notification.permission = 'granted'; window.Notification.requestPermission = () => Promise.resolve('granted');
    const fake = { showNotification: (t, o) => { window.__notes.push({ t, tag: o && o.tag, body: o && o.body }); return Promise.resolve(); } };
    try { Object.defineProperty(navigator.serviceWorker, 'ready', { configurable: true, get: () => Promise.resolve(fake) }); } catch (e) {}
    // Предизвикваме напомняне: нитрати над 40 (клон „Нитратите са високи“)
    window.__remind = async () => { document.getElementById('valNO3').innerText = '50'; checkDueNotifications(); await new Promise(r => setTimeout(r, 150)); };
  });
  return { ctx, p, errs };
}
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  // 1. Включени: едно известие през service worker, без new Notification, с таг reminder
  {
    const { ctx, p, errs } = await open(browser, true);
    await p.evaluate(() => { lastNotifiedDay = null; });
    await p.evaluate(() => window.__remind());
    out.on = await p.evaluate(() => ({ notes: window.__notes.length, tag: (window.__notes[0] || {}).tag || null, ctor: window.__ctor, body: (window.__notes[0] || {}).body || null }));
    check(out.on.notes === 1 && out.on.tag === 'aquaassist-reminder', 'липсва системно напомняне: ' + JSON.stringify(out.on));
    check(out.on.ctor === 0, 'все още се вика new Notification()');
    // 2. Същият ден: без повторно напомняне
    await p.evaluate(() => window.__remind());
    out.same_day = await p.evaluate(() => window.__notes.length);
    check(out.same_day === 1, 'напомнянето се повтори в същия ден: ' + out.same_day);
    check(errs.length === 0, 'JS грешки (включени): ' + errs.join(' | '));
    await ctx.close();
  }
  // 3. Изключени: нищо не се показва
  {
    const { ctx, p, errs } = await open(browser, false);
    await p.evaluate(() => { lastNotifiedDay = null; });
    await p.evaluate(() => window.__remind());
    out.off = await p.evaluate(() => ({ notes: window.__notes.length, ctor: window.__ctor }));
    check(out.off.notes === 0 && out.off.ctor === 0, 'при изключени известия се показва напомняне: ' + JSON.stringify(out.off));
    check(errs.length === 0, 'JS грешки (изключени): ' + errs.join(' | '));
    await ctx.close();
  }
  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
