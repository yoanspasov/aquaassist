// Изключените напомняния и интервалите се запазват: презареждане, повторно отваряне, два аквариума,
// импорт (почистване на записа), стари данни без полето, просрочени и известия без изключените.
// Пускане: node tests/reminders_persist.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9613; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const OLD = Date.now() - 60 * 86400000; // задача „торове“ отдавна направена → просрочена
const tank = (name, extra = {}) => ({ name, aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [], maintenanceLog: [{ id: 'taskFertilize', label: 'Торове', t: OLD }], ...extra });
async function open(browser, { tanks, lang = 'bg', w = 412, active = 0 }) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: 800 }, isMobile: w < 1000, hasTouch: w < 1000 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([t, l, a]) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify({ schemaVersion: 1, theme: 'ocean', active: a, tanks: t })); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', l); localStorage.setItem('aquaAssistSeenVersion', '3.6.121'); }, [tanks, lang, active]);
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  return { ctx, p, errs };
}
const reopen = async (ctx) => { const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140))); await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort()); await p.goto(BASE); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 }); return { p, errs }; };
const state = (p, id) => p.evaluate((id) => { const t = store.tanks[store.active]; return { off: !!(t.remindersOff && t.remindersOff.includes(id)), interval: (t.intervals || {})[id] || null, overdue: overdueLabels().length }; }, id);
const toggleBtn = (p, id) => p.evaluate((id) => { document.querySelector(`button[onclick="toggleReminderEnabled('${id}')"]`).click(); }, id);

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // 1) Изключване → презареждане → затваряне и отваряне → още е изключено; интервалът се запазва
  {
    const { ctx, p, errs } = await open(browser, { tanks: [tank('А')] });
    await p.evaluate(() => switchTab('history')); await p.waitForTimeout(200);
    out.before = await state(p, 'taskFertilize');
    check(out.before.overdue >= 1 && !out.before.off, '1: торовете не са просрочени отначало');
    await toggleBtn(p, 'taskFertilize'); await p.waitForTimeout(150);
    await p.evaluate(() => setReminderInterval('taskPlants', '21')); await p.waitForTimeout(150);
    out.after_toggle = await state(p, 'taskFertilize');
    check(out.after_toggle.off && out.after_toggle.overdue === 0, '1: изключеното напомняне още се брои като просрочено');
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await p.evaluate(() => switchTab('history')); await p.waitForTimeout(200);
    out.after_reload = await state(p, 'taskFertilize');
    out.after_reload_plants = await state(p, 'taskPlants');
    check(out.after_reload.off && out.after_reload.overdue === 0, '1: след презареждане напомнянето е включено');
    check(out.after_reload_plants.interval === 21, '1: интервалът не се запази: ' + out.after_reload_plants.interval);
    const r2 = await reopen(ctx); await r2.p.evaluate(() => switchTab('history')); await r2.p.waitForTimeout(200);
    out.reopened = await state(r2.p, 'taskFertilize');
    check(out.reopened.off, '1: след затваряне и отваряне напомнянето е включено');
    // 2) Включване отново → запазва се
    await toggleBtn(r2.p, 'taskFertilize'); await r2.p.waitForTimeout(150);
    await r2.p.reload(); await r2.p.waitForFunction(() => typeof switchTab === 'function'); await r2.p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await r2.p.evaluate(() => switchTab('history')); await r2.p.waitForTimeout(200);
    out.reenabled = await state(r2.p, 'taskFertilize');
    check(!out.reenabled.off && out.reenabled.overdue >= 1, '2: включеното отново напомняне не се запази');
    check(errs.length === 0 && r2.errs.length === 0, 'JS грешки: ' + errs.concat(r2.errs).join(' | '));
    await ctx.close();
  }

  // 3) Импорт (почистване на записа): изключеното остава изключено
  {
    const { ctx, p, errs } = await open(browser, { tanks: [tank('Б', { remindersOff: ['taskFertilize'] })] });
    const cleaned = await p.evaluate(() => cleanTank(JSON.parse(JSON.stringify(store.tanks[0])), 'x').remindersOff);
    out.import_clean = cleaned;
    check(Array.isArray(cleaned) && cleaned.includes('taskFertilize'), '3: почистването на записа губи изключеното напомняне');
    check(errs.length === 0, '3 JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // 4) Два аквариума: изключването е само за единия
  {
    const { ctx, p, errs } = await open(browser, { tanks: [tank('А', { remindersOff: ['taskFertilize'] }), tank('Б')] });
    await p.evaluate(() => switchTank(1)); await p.waitForTimeout(200);
    const b = await state(p, 'taskFertilize');
    await p.evaluate(() => switchTank(0)); await p.waitForTimeout(200);
    const a = await state(p, 'taskFertilize');
    out.two_tanks = { second_off: b.off, first_off: a.off };
    check(!b.off && a.off, '4: изключването не е отделно за всеки аквариум');
    check(errs.length === 0, '4 JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // 5) Стари данни без полето: всичко включено; а английски и тесен екран без преливане
  {
    const { ctx, p, errs } = await open(browser, { tanks: [tank('В')], lang: 'en', w: 320 });
    await p.evaluate(() => switchTab('history')); await p.waitForTimeout(200);
    out.old_data_en_320 = { state: await state(p, 'taskFertilize'), overflow: await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) };
    check(!out.old_data_en_320.state.off && out.old_data_en_320.overflow <= 0, '5: стари данни или 320 px не са наред');
    check(errs.length === 0, '5 JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
