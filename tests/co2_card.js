// Проверка на картата „Разтворен CO2“: заглавието вляво, стойността и значката вдясно, на един ред.
// Ширини 320/360/412/600 px; BG/EN; литри/галони; ниво ниско/добро/високо/опасно.
// Пускане: node tests/co2_card.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9571;
const BASE = `http://localhost:${PORT}/`;
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT);

// Нива: CO2 = 3 × KH × 10^(7 − pH)
const LEVELS = {
  low: { ph: 7.5, kh: 1 },      // ≈ 0.95
  good: { ph: 7, kh: 4 },       // ≈ 12
  high: { ph: 6.8, kh: 5 },     // ≈ 26 (добро, близо до горната граница)
  danger: { ph: 6.5, kh: 4 }    // ≈ 38 (опасно)
};
const tank = (l) => ({ name: 'C', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: String(LEVELS[l].ph), kh: String(LEVELS[l].kh), nh3: '0', no2: '0', no3: '10', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] });
const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const out = {};

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const lang of ['bg', 'en']) for (const unit of ['L', 'gal']) for (const w of [320, 360, 412, 600]) for (const lvl of ['low', 'good', 'high', 'danger']) {
    const key = `${lang}_${unit}_${w}_${lvl}`;
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: 800 } });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 120)));
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate(([st, l, u]) => {
      localStorage.clear();
      localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st));
      localStorage.setItem('aquaAssistantHasData_v1', '1');
      localStorage.setItem('aquaAssistLang', l);
      localStorage.setItem('aquaAssistSeenVersion', '3.6.100');
      localStorage.setItem('aquassist_volume_unit', u);
    }, [{ schemaVersion: 1, theme: 'ocean', active: 0, tanks: [tank(lvl)] }, lang, unit]);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForTimeout(300);
    await p.evaluate(() => { switchTab('aquarium'); updateCO2Display(); }); await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const box = document.getElementById('co2Box');
      if (box.classList.contains('hidden')) return { hidden: true };
      const r = el => el.getBoundingClientRect();
      const t = box.querySelector('.co2-text'), v = box.querySelector('.co2-value'), b = document.getElementById('co2Badge');
      const tr_ = r(t), vr = r(v), br = r(b), cr = r(box);
      const valueText = document.getElementById('valCO2').innerText + ' ' + box.querySelector('.conc-unit').innerText;
      return {
        hidden: false,
        titleBox: [Math.round(tr_.left), Math.round(tr_.right), Math.round(tr_.top), Math.round(tr_.bottom)],
        valueBox: [Math.round(vr.left), Math.round(vr.right), Math.round(vr.top), Math.round(vr.bottom)],
        badgeBox: [Math.round(br.left), Math.round(br.right), Math.round(br.top), Math.round(br.bottom)],
        cardBox: [Math.round(cr.left), Math.round(cr.right)],
        valueText, badgeText: b.innerText.trim(),
        badgeH: Math.round(br.height),
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        sameRow: Math.abs(vr.top - tr_.top) < 40
      };
    });
    out[key] = m;
    if (!m.hidden) {
      const narrow = w < 340;
      check(m.badgeH <= 60, `${key}: значката е на твърде много редове (${m.badgeH}px)`);
      check(!narrow ? m.valueBox[0] >= m.titleBox[1] - 1 : true, `${key}: стойността не е вдясно от заглавието`);
      check(m.valueBox[1] <= m.cardBox[1] && m.valueBox[0] >= m.cardBox[0], `${key}: стойността излиза от картата`);
      check(m.badgeBox[1] <= m.cardBox[1] && m.badgeBox[0] >= m.cardBox[0], `${key}: значката излиза от картата`);
      if (!narrow) check(m.sameRow, `${key}: стойността и заглавието не са на един ред`);
      // Вдясно подравнено: значката завършва близо до десния край на стойността
      if (!narrow) check(Math.abs(m.badgeBox[1] - m.valueBox[1]) <= 2, `${key}: значката не е подравнена вдясно със стойността`);
    }
    check(errs.length === 0, `${key}: грешки ${errs.join(' | ')}`);
    await ctx.close();
  }
  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
