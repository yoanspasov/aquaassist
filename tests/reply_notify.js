// Проверка на известията за отговор на доклад: нов отговор (точки, съобщение, системно известие), без повтор,
// миграция на стари отговори, офлайн, опит на 10 минути и без промяна когато няма отговор.
// Firestore е имитация (window.__replies), нищо не се изпраща. Пускане: node tests/reply_notify.js
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9610; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const CODE = 'ABCDEFGH23';
const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };
const stubInit = () => {
  window.__replies = {}; window.__gets = 0; window.__notes = [];
  window.firebase = { firestore: Object.assign(() => ({ collection: () => ({ doc: (id) => ({ get: async () => {
    window.__gets++;
    if (window.__getFail) { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
    const r = window.__replies[id]; return r ? { exists: true, data: () => r } : { exists: false }; } }) }) }), { FieldValue: { serverTimestamp: () => 'TS' } }) };
};
async function open(browser, { lang = 'bg', notify = false, perm = false, seed = null } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true, permissions: perm ? ['notifications'] : [] });
  await ctx.addInitScript(stubInit);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, l, n, sd]) => {
    localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1');
    localStorage.setItem('aquaAssistLang', l); localStorage.setItem('aquaAssistSeenVersion', '3.6.121');
    localStorage.setItem('aquaAssistSyncCode', ''); if (n) localStorage.setItem('aquaAssistantNotify', '1');
    if (sd) localStorage.setItem('aquaassist_my_reports', JSON.stringify(sd));
  }, [STATE, lang, notify, seed]);
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  await p.evaluate(() => {
    fbReady = true; window.__toasts = [];
    const orig = showToast; showToast = function (m, t) { window.__toasts.push(m); return orig(m, t); };
    window.__resetCheck = () => { const s = loadMyReports(); s.checkedDay = ''; s.attemptAt = 0; saveMyReports(s); };
  });
  return { ctx, p, errs };
}
const rec = (p) => p.evaluate(() => loadMyReports().list[0]);
const dots = (p) => p.evaluate(() => ({ more: !document.getElementById('replyDotMore').classList.contains('hidden'), sec: !document.getElementById('myReportsDot').classList.contains('hidden') }));
const pending = (seed) => ({ list: [{ code: CODE, t: Date.now(), desc: 'Тестов доклад', status: 'pending', reply: '', fixedInVersion: '', replyAt: 0, seenAt: 0, notifiedAt: 0 }], checkedDay: '' });
const setReply = (p, extra) => p.evaluate((x) => { const v = Object.assign({}, x); if (x.ms !== undefined) { v.updatedAt = { toMillis: () => x.ms }; delete v.ms; } window.__replies['ABCDEFGH23'] = v; }, extra);
const check1 = (p) => p.evaluate(async () => { window.__resetCheck(); await checkBugReplies(); });

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // ---------- 1. Нов отговор: съобщение, точки, notifiedAt ----------
  {
    const { ctx, p, errs } = await open(browser, { seed: pending() });
    await setReply(p, { status: 'answered', text: 'Благодарим, проверяваме.', ms: 1000 });
    await check1(p);
    out.first = { toasts: await p.evaluate(() => window.__toasts), dots: await dots(p), rec: await rec(p) };
    check(out.first.toasts.length === 1 && out.first.toasts[0] === 'Имаш нов отговор на твой доклад', 'липсва съобщение за новия отговор: ' + JSON.stringify(out.first.toasts));
    check(out.first.dots.more && out.first.dots.sec, 'точките на „Още“ и „Моите доклади“ не се показват');
    check(out.first.rec.notifiedAt === 1000, 'notifiedAt не е записан');
    // Повторна проверка (нов ден/опит), същият отговор — без второ съобщение
    await check1(p);
    out.second = { toasts: await p.evaluate(() => window.__toasts.length) };
    check(out.second.toasts === 1, 'същият отговор се съобщи повторно');
    // Отваряне на „Още“ — без ново съобщение
    await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    check(await p.evaluate(() => window.__toasts.length) === 1, 'при отваряне на „Още“ се показа повторно съобщение');
    // Отваряне на отговора — точките изчезват
    await p.evaluate(() => { document.querySelector('#myReportsList > div').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(800);
    out.opened = await dots(p);
    check(!out.opened.more && !out.opened.sec, 'точките не изчезнаха след отваряне на отговора');
    // Обновен отговор (нов updatedAt) — отново съобщение
    await setReply(p, { status: 'fixed', text: 'Поправено е.', fixedInVersion: '3.6.121', ms: 2000 });
    await check1(p);
    out.updated = { toasts: await p.evaluate(() => window.__toasts.length), rec: await rec(p) };
    check(out.updated.toasts === 2 && out.updated.rec.notifiedAt === 2000, 'обновен отговор не е съобщен');
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 2. Без отговор: нищо не се променя ----------
  {
    const { ctx, p, errs } = await open(browser, { seed: pending() });
    await check1(p);
    out.none = { toasts: await p.evaluate(() => window.__toasts.length), rec: await rec(p), dots: await dots(p) };
    check(out.none.toasts === 0 && out.none.rec.notifiedAt === 0 && out.none.rec.status === 'pending', 'без отговор нещо се промени');
    check(!out.none.dots.more && !out.none.dots.sec, 'без отговор се показва точка');
    check(errs.length === 0, 'JS грешки (без отговор): ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 3. Миграция: стари отговори (без notifiedAt) не се съобщават ----------
  {
    const old = { list: [{ code: CODE, t: Date.now(), desc: 'Стар', status: 'answered', reply: 'Стар отговор', fixedInVersion: '', replyAt: 500, seenAt: 500 }], checkedDay: '' };
    const { ctx, p, errs } = await open(browser, { seed: old });
    await setReply(p, { status: 'answered', text: 'Стар отговор', ms: 500 });
    await check1(p);
    out.migration = { toasts: await p.evaluate(() => window.__toasts.length), rec: await rec(p) };
    check(out.migration.toasts === 0 && out.migration.rec.notifiedAt === 500, 'стар отговор се съобщи след миграцията');
    check(errs.length === 0, 'JS грешки (миграция): ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 4. Офлайн: тихо ----------
  {
    const { ctx, p, errs } = await open(browser, { seed: pending() });
    await ctx.setOffline(true);
    await setReply(p, { status: 'answered', text: 'Офлайн', ms: 3000 });
    await check1(p);
    out.offline = { toasts: await p.evaluate(() => window.__toasts.length), gets: await p.evaluate(() => window.__gets) };
    check(out.offline.toasts === 0 && out.offline.gets === 0, 'офлайн се правят четения или съобщения');
    check(errs.length === 0, 'JS грешки (офлайн): ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 5. Опит на 10 минути: при грешка не се трупат четения ----------
  {
    const { ctx, p } = await open(browser, { seed: pending() });
    await p.evaluate(() => { window.__getFail = true; });
    await check1(p);
    const g1 = await p.evaluate(() => window.__gets);
    await p.evaluate(async () => { const s = loadMyReports(); s.checkedDay = ''; saveMyReports(s); await checkBugReplies(); });
    const g2 = await p.evaluate(() => window.__gets);
    out.attempt_limit = { first: g1, second: g2 };
    check(g1 > 0 && g2 === g1, 'опитът не е ограничен: ' + g1 + ' → ' + g2);
    await ctx.close();
  }

  // ---------- 6. Системно известие: само с включени известия и разрешение ----------
  for (const [label, notify, perm, expect] of [['on', true, true, 1], ['off', false, true, 0], ['noperm', true, false, 0]]) {
    const { ctx, p, errs } = await open(browser, { notify, perm, seed: pending() });
    await p.evaluate(() => {
      const fake = { showNotification: (t, o) => { window.__notes.push({ t, tag: o && o.tag, body: o && o.body }); return Promise.resolve(); } };
      try { Object.defineProperty(navigator.serviceWorker, 'ready', { configurable: true, get: () => Promise.resolve(fake) }); } catch (e) {}
    });
    await setReply(p, { status: 'answered', text: 'Системно', ms: 4000 });
    await check1(p);
    await p.waitForTimeout(150);
    const notes = await p.evaluate(() => window.__notes.length);
    out['system_' + label] = { notes, tag: await p.evaluate(() => (window.__notes[0] || {}).tag || null) };
    check(notes === expect, `системно известие (${label}): ${notes}, очаквано ${expect}`);
    if (expect) check(out['system_' + label].tag === 'bug-reply', 'липсва таг bug-reply');
    check(errs.length === 0, `JS грешки (системно ${label}): ` + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 7. Английски и тесен екран ----------
  for (const w of [320, 412]) {
    const { ctx, p, errs } = await open(browser, { lang: 'en', seed: pending() });
    await p.setViewportSize({ width: w, height: 700 });
    await setReply(p, { status: 'answered', text: 'Thanks', ms: 5000 });
    await check1(p);
    const t = await p.evaluate(() => { const el = document.querySelector('.aqua-toast'); return el ? el.textContent.trim() : ''; });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    out['en_' + w] = { toast: t, overflowX: over };
    check(t === 'You have a new reply to your report', 'EN съобщението на екрана не е на английски: ' + t);
    check(errs.length === 0, `EN JS грешки (${w}): ` + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
