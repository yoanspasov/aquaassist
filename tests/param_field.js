// Проверка на празното поле „—“ в „Параметри на водата“ (редакция): изчистване при фокус,
// маркиране на число, връщане на „—“ при напускане и запис без „—“ в данните. Мобилен и компютърен режим, °C и °F.
// Пускане: node tests/param_field.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9604;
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

const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const out = {};
const tank = (o = {}) => ({ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '', ph: '', nh3: '', no2: '', no3: '', kh: '', gh: '', cl2: '', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [], ...o });

async function open(browser, { mobile = false, tankO = {}, tempUnit = 'C' } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: mobile ? 412 : 1280, height: 800 }, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, u]) => {
    localStorage.clear();
    localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st));
    localStorage.setItem('aquaAssistantHasData_v1', '1');
    localStorage.setItem('aquaAssistLang', 'bg');
    localStorage.setItem('aquaAssistSeenVersion', '3.6.120');
    localStorage.setItem('aquaassist_temp_unit', u);
  }, [{ schemaVersion: 1, theme: 'ocean', active: 0, tanks: [tank(tankO)] }, tempUnit]);
  await p.reload();
  await p.waitForFunction(() => typeof switchTab === 'function');
  await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
  await p.evaluate(() => switchTab('aquarium'));
  await p.waitForTimeout(200);
  return { ctx, p, errs };
}
const txt = (p, id) => p.evaluate((i) => document.getElementById(i).innerText, id);
const selText = (p) => p.evaluate(() => String(window.getSelection()));
const stored = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('aquaAssistantState_v2')).tanks[0]);
const focusField = async (p, id, mobile) => {
  if (mobile) await p.tap('#' + id); else await p.click('#' + id);
  await p.waitForTimeout(120);
};
const blurAll = async (p) => { await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(80); };

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  for (const mobile of [false, true]) {
    const tag = mobile ? 'mobile' : 'desktop';
    // ---------- 1. Празно поле: фокус изчиства „—“, писане директно ----------
    {
      const { ctx, p, errs } = await open(browser, { mobile });
      await p.click('#paramEditBtn'); await p.waitForTimeout(200);
      out[tag + '_before'] = await txt(p, 'valNO2');
      check(out[tag + '_before'].trim() === '—', tag + ': празното поле не е „—“ отначало: ' + out[tag + '_before']);
      await focusField(p, 'valNO2', mobile);
      out[tag + '_focus_text'] = await txt(p, 'valNO2');
      check(out[tag + '_focus_text'].trim() === '', tag + ': „—“ не е изчистено при фокус: ' + JSON.stringify(out[tag + '_focus_text']));
      await p.keyboard.type('213');
      await p.waitForTimeout(80);
      out[tag + '_typed'] = await txt(p, 'valNO2');
      check(out[tag + '_typed'].trim() === '213', tag + ': написаното е „' + out[tag + '_typed'] + '“, очаквано „213“');
      await blurAll(p);
      out[tag + '_after_blur'] = await txt(p, 'valNO2');
      check(out[tag + '_after_blur'].trim() === '213', tag + ': стойността се загуби при напускане');
      check(errs.length === 0, tag + ' JS грешки: ' + errs.join(' | '));
      await ctx.close();
    }

    // ---------- 2. Число: фокус маркира цялото число; новото го заменя ----------
    {
      const { ctx, p, errs } = await open(browser, { mobile, tankO: { ph: '7.2' } });
      await p.click('#paramEditBtn'); await p.waitForTimeout(200);
      await focusField(p, 'valPH', mobile);
      out[tag + '_sel_number'] = await selText(p);
      check(out[tag + '_sel_number'] === '7.2', tag + ': числото не е маркирано: „' + out[tag + '_sel_number'] + '“');
      await p.keyboard.type('6.9');
      await p.waitForTimeout(80);
      out[tag + '_replaced'] = await txt(p, 'valPH');
      check(out[tag + '_replaced'].trim() === '6.9', tag + ': числото не е заменено: ' + out[tag + '_replaced']);
      check(errs.length === 0, tag + ' JS грешки (число): ' + errs.join(' | '));
      await ctx.close();
    }

    // ---------- 3. Напускане без въвеждане: връща „—“ ----------
    {
      const { ctx, p, errs } = await open(browser, { mobile });
      await p.click('#paramEditBtn'); await p.waitForTimeout(200);
      await focusField(p, 'valNO3', mobile);
      await blurAll(p);
      out[tag + '_empty_leave'] = await txt(p, 'valNO3');
      check(out[tag + '_empty_leave'].trim() === '—', tag + ': при напускане празното поле не е върнало „—“: ' + out[tag + '_empty_leave']);
      check(errs.length === 0, tag + ' JS грешки (напускане): ' + errs.join(' | '));
      await ctx.close();
    }

    // ---------- 4. Запис: „—“ никога не влиза в данните ----------
    {
      const { ctx, p, errs } = await open(browser, { mobile });
      await p.click('#paramEditBtn'); await p.waitForTimeout(200);
      await focusField(p, 'valNO2', mobile);
      await p.keyboard.type('0.02');
      await blurAll(p);
      await p.click('#paramEditBtn'); await p.waitForTimeout(400); // запис
      const t = await stored(p);
      out[tag + '_stored'] = { no2: t.no2, ph: t.ph, nh3: t.nh3, no3: t.no3, gh: t.gh, kh: t.kh, cl2: t.cl2 };
      check(t.no2 === '0.02', tag + ': NO2 не е записан като 0.02: ' + t.no2);
      const bad = Object.entries(out[tag + '_stored']).filter(([k, v]) => v === '—' || (typeof v === 'string' && v.includes('—')));
      check(bad.length === 0, tag + ': „—“ е записано: ' + JSON.stringify(bad));
      check(errs.length === 0, tag + ' JS грешки (запис): ' + errs.join(' | '));
      await ctx.close();
    }
  }

  // ---------- 5. °F: фокус маркира показаното число, записът е в °C ----------
  {
    const { ctx, p, errs } = await open(browser, { tankO: { temp: '25' }, tempUnit: 'F' });
    await p.click('#paramEditBtn'); await p.waitForTimeout(200);
    out.F_shown = await txt(p, 'valTemp');
    check(out.F_shown.trim() === '77', '°F: показаната температура е „' + out.F_shown + '“, очаквано 77');
    await focusField(p, 'valTemp', false);
    out.F_sel = await selText(p);
    check(out.F_sel === '77', '°F: показаното число не е маркирано: „' + out.F_sel + '“');
    await p.keyboard.type('80');
    await blurAll(p);
    await p.click('#paramEditBtn'); await p.waitForTimeout(400);
    const t = await stored(p);
    out.F_stored_temp = t.temp;
    check(Math.abs(parseFloat(t.temp) - 26.67) < 0.02, '°F: записаната температура е „' + t.temp + '“, очаквано ~26.67 °C');
    check(errs.length === 0, '°F JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 6. Празна температура: фокус изчиства „—“, напускане връща „—“, запис без „—“ ----------
  {
    const { ctx, p, errs } = await open(browser, { tankO: { temp: '' } });
    await p.click('#paramEditBtn'); await p.waitForTimeout(200);
    await focusField(p, 'valTemp', false);
    const cleared = await txt(p, 'valTemp');
    check(cleared.trim() === '', '°C: празната температура не е изчистена: ' + JSON.stringify(cleared));
    await blurAll(p);
    out.temp_leave = await txt(p, 'valTemp');
    check(out.temp_leave.trim() === '—', '°C: при напускане не е върнато „—“: ' + out.temp_leave);
    await p.click('#paramEditBtn'); await p.waitForTimeout(400);
    const t = await stored(p);
    check(t.temp === '' || t.temp === undefined, '°C: празната температура е записана като: ' + JSON.stringify(t.temp));
    check(errs.length === 0, 'temp JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
