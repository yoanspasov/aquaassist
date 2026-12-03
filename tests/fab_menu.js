// Проверка на плаващия бутон „+“ (меню по табове) и на бутона за литри „L“ в настройките.
// Табове: Аквариум и Още имат собствено меню; останалите — както досега.
// Пускане: node tests/fab_menu.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9603;
const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT);

const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };
const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const out = {};

async function open(browser, { lang = 'bg', w = 412, h = 800 } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, l]) => {
    localStorage.clear();
    localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st));
    localStorage.setItem('aquaAssistantHasData_v1', '1');
    localStorage.setItem('aquaAssistLang', l);
    localStorage.setItem('aquaAssistSeenVersion', '3.6.110');
  }, [STATE, lang]);
  await p.reload();
  await p.waitForFunction(() => typeof switchTab === 'function');
  await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  await p.waitForTimeout(200);
  return { ctx, p, errs };
}
const visibleItems = (p) => p.evaluate(() => [...document.querySelectorAll('#fabMenu > button')].filter(b => !b.classList.contains('hidden')).map(b => b.querySelector('span').textContent.trim()));
const tapFab = async (p, tab) => { await p.evaluate((t) => { switchTab(t); window.scrollTo(0, 0); }, tab); await p.waitForTimeout(250); await p.click('#fabBtn'); await p.waitForTimeout(250); };
const clickItem = async (p, label) => { await p.evaluate((l) => { const b = [...document.querySelectorAll('#fabMenu > button')].find(x => !x.classList.contains('hidden') && x.querySelector('span').textContent.trim() === l); b.click(); }, label); await p.waitForTimeout(500); };

const EXPECT = {
  aquarium: ['Редакция на аквариума', 'Смяна на вода', 'Ново измерване', 'Добави риба или растение'],
  more: ['Нова бележка', 'Докладвай проблем', 'Моите доклади'],
  home: ['Смяна на вода', 'Запиши параметри', 'Добави', 'Нова бележка', 'Разход', 'Провери симптоми'],
  history: ['Смяна на вода', 'Нова бележка'],
};

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // ---------- 1. Какво се вижда във всеки таб ----------
  {
    const { ctx, p, errs } = await open(browser);
    for (const tab of ['aquarium', 'more', 'home', 'history', 'add', 'inhabitants', 'encyclopedia']) {
      await tapFab(p, tab);
      const items = await visibleItems(p);
      out['items_' + tab] = items;
      if (tab === 'aquarium') check(JSON.stringify(items) === JSON.stringify(EXPECT.aquarium), 'Аквариум: ' + items.join(' | '));
      if (tab === 'more') check(JSON.stringify(items) === JSON.stringify(EXPECT.more), 'Още: ' + items.join(' | '));
      if (tab === 'history') check(items.length === 2, 'История: ' + items.join(' | '));
      if (tab === 'home' || tab === 'add' || tab === 'inhabitants' || tab === 'encyclopedia') check(items.length === 6, tab + ': очаквани 6 действия, виждат се ' + items.length);
      // затваряне: повторно натискане затваря менюто
      await p.click('#fabBtn'); await p.waitForTimeout(200);
      const closed = await p.evaluate(() => document.getElementById('fabMenu').classList.contains('hidden'));
      check(closed, tab + ': менюто не се затваря при повторно натискане');
    }
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 2. Действията на „Аквариум“ работят ----------
  {
    const { ctx, p, errs } = await open(browser);
    await tapFab(p, 'aquarium'); await clickItem(p, 'Редакция на аквариума');
    out.act_rename = await p.evaluate(() => ({ modal: !document.getElementById('tankNameModal').classList.contains('hidden'), menuHidden: document.getElementById('fabMenu').classList.contains('hidden') }));
    check(out.act_rename.modal && out.act_rename.menuHidden, 'Редакция на аквариума не отваря прозореца за името');
    await p.evaluate(() => closeTankNameModal());
    await tapFab(p, 'aquarium'); await clickItem(p, 'Ново измерване');
    out.act_measure = await p.evaluate(() => ({ tab: currentTab, editing: paramsEditing }));
    check(out.act_measure.tab === 'aquarium' && out.act_measure.editing === true, 'Ново измерване не отваря редакцията на параметрите');
    await tapFab(p, 'aquarium'); await clickItem(p, 'Добави риба или растение');
    out.act_add = await p.evaluate(() => currentTab);
    check(out.act_add === 'add', 'Добави риба или растение не отива в таб „Добави“: ' + out.act_add);
    await tapFab(p, 'aquarium'); await clickItem(p, 'Смяна на вода');
    out.act_water = await p.evaluate(() => currentTab);
    check(out.act_water === 'home', 'Смяна на вода не отива в „Начало“: ' + out.act_water);
    check(errs.length === 0, 'JS грешки (Аквариум): ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 3. Действията на „Още“ работят ----------
  {
    const { ctx, p, errs } = await open(browser);
    await tapFab(p, 'more'); await clickItem(p, 'Нова бележка');
    out.act_note = await p.evaluate(() => ({ tab: currentTab, focus: document.activeElement && document.activeElement.id }));
    check(out.act_note.tab === 'more', 'Нова бележка не остава в „Още“');
    await tapFab(p, 'more'); await clickItem(p, 'Докладвай проблем');
    out.act_bug = await p.evaluate(() => !document.getElementById('reportBugModal').classList.contains('hidden'));
    check(out.act_bug === true, 'Докладвай проблем не отваря формата');
    await p.evaluate(() => closeReportBugModal());
    await tapFab(p, 'more'); await clickItem(p, 'Моите доклади');
    out.act_myreports = await p.evaluate(() => ({ tab: currentTab, y: window.scrollY }));
    check(out.act_myreports.tab === 'more' && out.act_myreports.y > 0, 'Моите доклади не скролира до секцията');
    check(errs.length === 0, 'JS грешки (Още): ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 4. Английски текстове в менюто ----------
  {
    const { ctx, p, errs } = await open(browser, { lang: 'en' });
    await tapFab(p, 'aquarium');
    out.en_aquarium = await visibleItems(p);
    check(JSON.stringify(out.en_aquarium) === JSON.stringify(['Edit aquarium', 'Water change', 'New measurement', 'Add a fish or plant']), 'EN Аквариум: ' + out.en_aquarium.join(' | '));
    await p.click('#fabBtn'); await p.waitForTimeout(200);
    await tapFab(p, 'more');
    out.en_more = await visibleItems(p);
    check(JSON.stringify(out.en_more) === JSON.stringify(['New note', 'Report a problem', 'My reports']), 'EN Още: ' + out.en_more.join(' | '));
    check(errs.length === 0, 'EN JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 5. Меню в рамките на екрана и без да се покрива от навигацията (320/360/412 px) ----------
  for (const [w, h] of [[320, 568], [360, 640], [412, 800]]) {
    const { ctx, p } = await open(browser, { w, h });
    for (const tab of ['aquarium', 'more']) {
      await tapFab(p, tab);
      const m = await p.evaluate(() => {
        const r = document.getElementById('fabMenu').getBoundingClientRect();
        const nav = document.querySelector('nav').getBoundingClientRect();
        const first = [...document.querySelectorAll('#fabMenu > button')].find(b => !b.classList.contains('hidden')).getBoundingClientRect();
        const top = document.elementFromPoint(first.left + first.width / 2, first.top + first.height / 2);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), navBottom: Math.round(nav.bottom), inside: r.top >= 0 && r.bottom <= innerHeight, overNav: r.top < nav.bottom, hitsMenu: !!(top && document.getElementById('fabMenu').contains(top)), overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      out[`menu_${w}_${tab}`] = m;
      check(m.inside, `${w}px ${tab}: менюто излиза извън екрана`);
      check(!m.overNav, `${w}px ${tab}: менюто е върху навигацията`);
      check(m.hitsMenu, `${w}px ${tab}: върху менюто има друг елемент`);
      check(m.overflowX <= 0, `${w}px ${tab}: хоризонтално превъртане`);
    }
    await ctx.close();
  }

  // ---------- 6. Бутонът за литри в настройките: винаги „L“ ----------
  for (const lang of ['bg', 'en']) {
    const { ctx, p, errs } = await open(browser, { lang });
    const labels = await p.evaluate(() => {
      const btns = [...document.querySelectorAll('button[onclick^="setVolumeUnit("]')];
      return btns.map(b => b.textContent.trim());
    });
    out['volume_buttons_' + lang] = labels;
    check(labels.includes('L') && labels.includes('gal') && !labels.some(t => /^Л$/.test(t)), `${lang}: бутоните за обем са ${labels.join(' / ')}`);
    check(errs.length === 0, `${lang} JS грешки: ` + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
