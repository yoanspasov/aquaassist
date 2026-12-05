// Проверка на пояснението под „Известия“ в настройките: текст, видимост, пренос на редове, без застъпване.
// Пускане: node tests/notify_note.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9606; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const BG = 'Напомнянията за аквариума се показват само докато приложението е отворено и на телефон може да не се показват. Отговорите на доклади се показват в приложението и, ако са включени известията, като известие на телефона. Не са push известия: когато приложението е затворено, не получаваш известие.';
const EN = 'Reminders about your aquarium appear only while the app is open and may not be shown on a phone. Replies to your reports appear in the app and, if notifications are on, as a phone notification. They are not push notifications: when the app is closed, you get no notification.';
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const lang of ['bg', 'en']) for (const [w, h] of [[320, 568], [360, 640], [412, 800], [1280, 800]]) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate((l) => { localStorage.clear(); localStorage.setItem('aquaAssistLang', l); localStorage.setItem('aquaAssistSeenVersion', '3.6.114'); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistantState_v2', JSON.stringify({ schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'T', aqType: 'Общ аквариум (Community)', aqLiters: '100', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] })); }, lang);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await p.click('#settingsBtn'); await p.waitForTimeout(250);
    const info = await p.evaluate(() => {
      const b = document.getElementById('notifyBtn'); const n = b.nextElementSibling; const r = n.getBoundingClientRect(); const nb = b.getBoundingClientRect(); const ib = document.getElementById('installBtn').getBoundingClientRect();
      return { text: n.textContent.trim(), visible: r.height > 0 && getComputedStyle(n).display !== 'none', below: r.top >= nb.bottom - 1, overlapsNext: r.bottom > ib.top + 1 && getComputedStyle(document.getElementById('installBtn')).display !== 'none', overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, lines: Math.round(r.height / 14) };
    });
    const key = `${lang}_${w}`; out[key] = { lines: info.lines, visible: info.visible, below: info.below, overlapsNext: info.overlapsNext, overflowX: info.overflowX };
    check(info.text === (lang === 'bg' ? BG : EN), key + ': текстът не е точният');
    check(info.visible && info.below, key + ': пояснението не е под бутона / не се вижда');
    check(!info.overlapsNext, key + ': застъпва следващия елемент');
    check(info.overflowX <= 0, key + ': хоризонтално превъртане');
    check(errs.length === 0, key + ' JS грешки: ' + errs.join(' | '));
    if (w === 320 && lang === 'bg') await (await p.$('#notifyBtn')).evaluate(el => el.parentElement.scrollIntoView());
    if (w === 320 && lang === 'bg') await p.screenshot({ path: process.env.SHOT_DIR + '/notify_note_320_bg.png' });
    await ctx.close();
  }
  out.failures = fail; console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
