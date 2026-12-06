// Проверка на „Моментен статус“ (таб „Начало“): подредба Температура → pH → NH3 → Нитрити (NO2).
// Стойности, статус по paramStatus (както „Параметри на водата“), единици mg/l / ppm, стрелка, клик, EN, ширини.
// Пускане: node tests/home_status.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9594;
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

const DAY = 86400000;
const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const out = {};

function tankWith({ temp = '25', ph = '7', nh3 = '0', no2 = '0', no3 = '10', history = [] } = {}) {
  return { name: 'C', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp, ph, nh3, no2, no3, kh: '4', fish: [], history, waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] };
}
const hist = (no2s) => no2s.map((v, i) => ({ t: Date.now() - (no2s.length - i) * DAY, temp: 25, ph: 7, nh3: 0, no2: v, no3: 10, gh: 6, kh: 4, cl2: 0 }));

async function open(browser, { lang = 'bg', volume = 'L', tank, width = 412 }) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, l, u]) => {
    localStorage.clear();
    localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st));
    localStorage.setItem('aquaAssistantHasData_v1', '1');
    localStorage.setItem('aquaAssistLang', l);
    localStorage.setItem('aquaAssistSeenVersion', '3.6.121');
    localStorage.setItem('aquassist_volume_unit', u);
  }, [{ schemaVersion: 1, theme: 'ocean', active: 0, tanks: [tank] }, lang, volume]);
  await p.reload();
  await p.waitForFunction(() => typeof switchTab === 'function');
  await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  await p.waitForTimeout(200);
  return { ctx, p, errs };
}

// Карти в „Моментен статус“: етикет, стойност (текст), единица, статус-икона
const cards = (p) => p.evaluate(() => [...document.querySelectorAll('#miniStatus > div')].map(c => ({
  label: c.querySelector('.text-\\[11px\\]') ? c.querySelector('.text-\\[11px\\]').textContent.trim() : '',
  value: c.querySelector('p.text-xl') ? c.querySelector('p.text-xl').textContent.replace(/\s+/g, ' ').trim() : '',
  icon: (c.querySelector('i.fa-solid.absolute') || {}).className || '',
  arrow: !!c.querySelector('.fa-arrow-up, .fa-arrow-down'),
  hasChart: !!c.querySelector('svg'),
  noHistory: c.textContent.includes('няма история') || c.textContent.includes('no history'),
})));

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // ---------- 1. Празен аквариум (без история): подредба и „—“ ----------
  {
    const { ctx, p, errs } = await open(browser, { tank: tankWith({ temp: '', ph: '', nh3: '', no2: '' }) });
    const c = await cards(p);
    out.empty_bg = c;
    const labels = c.map(x => x.label);
    check(JSON.stringify(labels) === JSON.stringify(['Температура', 'pH ниво', 'Амоняк (NH3)', 'Нитрити (NO2)']), 'подредба/етикети (BG): ' + labels.join(' | '));
    check(!labels.some(l => /Нитрати/.test(l)), 'картата за нитрати още е на „Начало“');
    check(c.every(x => x.noHistory), 'празният аквариум трябва да показва „няма история“');
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 2. Стойности, история и стрелка; статус като в „Параметри на водата“ ----------
  {
    const { ctx, p, errs } = await open(browser, { tank: tankWith({ temp: '25', ph: '7', nh3: '0', no2: '0.03', history: hist([0.005, 0.03]) }) });
    const c = await cards(p);
    out.values_bg = c;
    const no2 = c.find(x => x.label === 'Нитрити (NO2)');
    check(no2 && /0\.03/.test(no2.value) && /mg\/l/.test(no2.value), 'NO2 стойност/единица: ' + (no2 && no2.value));
    check(no2 && no2.arrow, 'липсва стрелка за промяна на NO2 (историята е 0.005 → 0.03)');
    check(no2 && no2.hasChart, 'липсва диаграма на NO2');
    // Статусът на картата трябва да съвпада с paramStatus за същата стойност
    const expected = await p.evaluate(() => PARAM_STATUS_UI[paramStatus('valNO2', 0.03)] ? PARAM_STATUS_UI[paramStatus('valNO2', 0.03)].icon : null);
    const cls = no2 ? no2.icon : '';
    check(expected && cls.includes(expected), 'статусът на NO2 картата не съвпада с paramStatus: ' + cls + ' / ' + expected);
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 3. Извън нормата: нитрити 0.5 mg/l ----------
  {
    const { ctx, p } = await open(browser, { tank: tankWith({ no2: '0.5', history: hist([0.5]) }) });
    const c = await cards(p);
    out.bad_bg = c.find(x => x.label === 'Нитрити (NO2)');
    const expected = await p.evaluate(() => PARAM_STATUS_UI[paramStatus('valNO2', 0.5)].icon);
    check(out.bad_bg && out.bad_bg.icon.includes(expected), 'NO2 0.5 трябва да е със статуса „извън нормата“');
    await ctx.close();
  }

  // ---------- 4. Галони: единицата е ppm ----------
  {
    const { ctx, p } = await open(browser, { volume: 'gal', tank: tankWith({ no2: '0.01', history: hist([0.01]) }) });
    const c = await cards(p);
    out.gal = c.find(x => x.label === 'Нитрити (NO2)');
    check(out.gal && /ppm/.test(out.gal.value) && !/mg\/l/.test(out.gal.value), 'при галони NO2 трябва да е в ppm: ' + (out.gal && out.gal.value));
    await ctx.close();
  }

  // ---------- 5. Английски ----------
  {
    const { ctx, p, errs } = await open(browser, { lang: 'en', tank: tankWith({ no2: '0.01', history: hist([0.01]) }) });
    const c = await cards(p);
    out.en = c;
    const labels = c.map(x => x.label);
    check(JSON.stringify(labels) === JSON.stringify(['Temperature', 'pH level', 'Ammonia (NH3)', 'Nitrite (NO2)']), 'подредба/етикети (EN): ' + labels.join(' | '));
    check(!labels.some(l => /Нитрат|Nitrate/.test(l)), 'EN: картата за нитрати още е на „Начало“');
    check(errs.length === 0, 'EN JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 6. Клик отваря редакцията на параметрите ----------
  {
    const { ctx, p } = await open(browser, { tank: tankWith({ no2: '0.01', history: hist([0.01]) }) });
    const cardEl = p.locator('#miniStatus > div').nth(3);
    await cardEl.click();
    await p.waitForTimeout(300);
    const st = await p.evaluate(() => ({ tab: currentTab, editing: typeof paramsEditing !== 'undefined' ? paramsEditing : null }));
    out.click = st;
    check(st.tab === 'aquarium', 'клик върху NO2 картата не отваря таба „Аквариум“: ' + st.tab);
    await ctx.close();
  }

  // ---------- 7. Ширини 320/360/412: без хоризонтално превъртане, 4 карти ----------
  for (const w of [320, 360, 412]) {
    const { ctx, p } = await open(browser, { width: w, tank: tankWith({ no2: '0.01', history: hist([0.005, 0.01]) }) });
    const m = await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: document.querySelectorAll('#miniStatus > div').length }));
    out['width_' + w] = m;
    check(m.overflow <= 0, `${w}px: хоризонтално превъртане ${m.overflow}`);
    check(m.n === 4, `${w}px: карти ${m.n}`);
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
