// „Моите доклади“: отговорът се вижда директно; „Нов“ и точките са за непрочетен отговор;
// прочетено = видяно на екрана (запазва се локално); нов updatedAt пак е непрочетен.
// Firestore е имитация (window.__replies). Пускане: node tests/my_reports_read.js
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9612; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const A = 'ABCDEFGH23', B = 'BCDEFGHJ34';
const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };
const seed = () => ({ checkedDay: '', list: [
  { code: A, t: Date.now() - 2000, desc: 'Първи доклад без отговор', status: 'pending', reply: '', fixedInVersion: '', replyAt: 0, seenAt: 0, notifiedAt: 0 },
  { code: B, t: Date.now() - 1000, desc: 'Втори доклад с отговор', status: 'pending', reply: '', fixedInVersion: '', replyAt: 0, seenAt: 0, notifiedAt: 0 }] });
const stubInit = () => { window.__replies = {};
  window.firebase = { firestore: Object.assign(() => ({ collection: () => ({ doc: (id) => ({ get: async () => { const r = window.__replies[id]; return r ? { exists: true, data: () => r } : { exists: false }; } }) }) }), { FieldValue: { serverTimestamp: () => 'TS' } }) }; };
async function open(browser, { lang = 'bg', w = 412, sd = seed(), mobile = true } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: 800 }, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript(stubInit);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, l, d]) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', l); localStorage.setItem('aquaAssistSeenVersion', '3.6.121'); localStorage.setItem('aquaassist_my_reports', JSON.stringify(d)); }, [STATE, lang, sd]);
  await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  await p.evaluate(() => { fbReady = true; });
  return { ctx, p, errs };
}
const check1 = (p) => p.evaluate(async () => { const s = loadMyReports(); s.checkedDay = ''; s.attemptAt = 0; saveMyReports(s); await checkBugReplies(); });
const dots = (p) => p.evaluate(() => ({ more: !document.getElementById('replyDotMore').classList.contains('hidden'), sec: !document.getElementById('myReportsDot').classList.contains('hidden') }));
const cards = (p) => p.evaluate(() => [...document.querySelectorAll('#myReportsList > div')].map(c => ({ code: c.querySelector('.font-mono') ? c.querySelector('.font-mono').textContent : '', status: c.querySelector('.font-semibold') ? c.querySelector('.font-semibold').textContent : '', badge: [...c.querySelectorAll('span')].some(x => ['Нов', 'New'].includes(x.textContent.trim())), reply: c.querySelector('.bg-slate-800') ? c.querySelector('.bg-slate-800').textContent : null, replyHasTags: !!(c.querySelector('.bg-slate-800') && c.querySelector('.bg-slate-800').querySelector('b')) })));
const seeCard = (p, code) => p.evaluate((c) => { const el = [...document.querySelectorAll('#myReportsList > div')].find(x => x.querySelector('.font-mono') && x.querySelector('.font-mono').textContent === c); if (el) el.scrollIntoView({ block: 'center' }); }, code);

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // 1) Без отговор: „Изчаква отговор“, без точки и без „Нов“
  {
    const { ctx, p, errs } = await open(browser, { sd: { checkedDay: '', list: [seed().list[0]] } });
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const c = await cards(p); const d = await dots(p);
    out.no_reply = { cards: c, dots: d };
    check(c.length === 1 && /Изчаква отговор/.test(c[0].status) && !c[0].badge && !d.more && !d.sec, 'без отговор се показва точка или „Нов“');
    check(errs.length === 0, 'JS грешки (без отговор): ' + errs.join(' | '));
    await ctx.close();
  }

  // 2) Нов отговор на доклад B: точки и „Нов“; отговорът е видим директно
  {
    const { ctx, p, errs } = await open(browser);
    await p.evaluate((b) => { window.__replies[b] = { status: 'answered', text: 'Благодарим, проверяваме.', updatedAt: { toMillis: () => 1000 } }; }, B);
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const c = await cards(p); const d = await dots(p);
    out.new_reply = { cards: c, dots: d };
    const cb = c.find(x => x.code === B);
    check(cb && cb.badge && cb.reply === 'Благодарим, проверяваме.' && /Има отговор/.test(cb.status), 'липсва видим отговор или „Нов“');
    check(!c.find(x => x.code === A).badge, 'докладът без отговор има „Нов“');
    check(d.more && d.sec, 'липсват точки върху „Още“ и „Моите доклади“');
    // 3) Видян на екрана → изчезва всичко и остава изчистено след презареждане
    await seeCard(p, B); await p.waitForTimeout(700);
    const d2 = await dots(p); const c2 = await cards(p);
    out.seen = { dots: d2, badgeB: c2.find(x => x.code === B).badge };
    check(!d2.more && !d2.sec && !c2.find(x => x.code === B).badge, 'след като отговорът е видян, точките или „Нов“ не изчезнаха');
    const stored = await p.evaluate(() => loadMyReports().list.find(x => x.code === 'BCDEFGHJ34').seenUpdatedAt);
    check(stored === 1000, 'прочетеното не е запазено локално: ' + stored);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await p.evaluate(() => { fbReady = true; switchTab('more'); }); await p.waitForTimeout(400);
    const d3 = await dots(p);
    out.after_reload = d3;
    check(!d3.more && !d3.sec, 'след презареждане точките се върнаха');
    // 4) Нов updatedAt → отново непрочетен
    await p.evaluate((b) => { window.__replies[b] = { status: 'fixed', text: 'Поправено е.', fixedInVersion: '3.6.130', updatedAt: { toMillis: () => 2000 } }; }, B);
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const c4 = await cards(p); const d4 = await dots(p);
    out.updated = { card: c4.find(x => x.code === B), dots: d4 };
    check(d4.more && c4.find(x => x.code === B).badge, 'променен отговор не стана отново непрочетен');
    check(/Поправено във версия 3\.6\.130/.test(c4.find(x => x.code === B).status), 'липсва „Поправено във версия“: ' + c4.find(x => x.code === B).status);
    await p.evaluate((b) => { window.__replies[b].text = '<b>Текст</b> с HTML'; }, B); await check1(p);
    await seeCard(p, B); await p.waitForTimeout(600);
    const c5 = await cards(p);
    out.html_safe = c5.find(x => x.code === B).replyHasTags;
    check(out.html_safe === false, 'HTML в отговора се изпълни');
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // 5) Тесен екран 320 px: без хоризонтално превъртане, дълъг отговор се пренася
  {
    const { ctx, p, errs } = await open(browser, { w: 320 });
    await p.evaluate((b) => { window.__replies[b] = { status: 'answered', text: 'Дълъг отговор без интервали: ' + 'абвгдежзийклмнопрстуфхцчшщъьюя'.repeat(12), updatedAt: { toMillis: () => 3000 } }; }, B);
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    out.narrow_320_overflow = over;
    check(over <= 0, '320 px: хоризонтално превъртане ' + over);
    await ctx.close();
  }

  // 6) Изтриване на доклад с отговор
  {
    const { ctx, p, errs } = await open(browser);
    await p.evaluate((b) => { window.__replies[b] = { status: 'answered', text: 'Тест', updatedAt: { toMillis: () => 4000 } }; }, B);
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    await p.evaluate((b) => { const el = [...document.querySelectorAll('#myReportsList > div')].find(x => x.querySelector('.font-mono') && x.querySelector('.font-mono').textContent === b); el.querySelector('button.hover\\:text-red-300').click(); }, B);
    await p.waitForTimeout(300);
    await p.evaluate(() => { const ok = document.querySelector('[data-act="ok"]'); if (ok) ok.click(); });
    await p.waitForTimeout(400);
    const c = await cards(p); const d = await dots(p);
    out.deleted = { remaining: c.map(x => x.code), dots: d };
    check(!c.find(x => x.code === B) && !d.more && !d.sec, 'след изтриване записът или точките останаха');
    check(errs.length === 0, 'JS грешки (изтриване): ' + errs.join(' | '));
    await ctx.close();
  }

  // 7) Английски
  {
    const { ctx, p, errs } = await open(browser, { lang: 'en' });
    await p.evaluate((b) => { window.__replies[b] = { status: 'fixed', text: 'Fixed.', fixedInVersion: '3.6.130', updatedAt: { toMillis: () => 5000 } }; }, B);
    await check1(p); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const c = await cards(p);
    out.en = c.find(x => x.code === B);
    check(out.en && /Fixed in version 3\.6\.130/.test(out.en.status) && out.en.badge, 'английският статус или „New“ не е верен: ' + JSON.stringify(out.en));
    check(errs.length === 0, 'EN JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
