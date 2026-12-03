// Проверка на „Ръководство“: бутон във футъра, зареждане при първо отваряне (не при старт), връзките в съдържанието,
// смяна на езика, затваряне и подредба на тесен екран. Пускане: node tests/guide.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const DIR = path.join(__dirname, '..'); const PORT = 9608; const BASE = `http://localhost:${PORT}/`;
const CT = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': CT[path.extname(p)] || 'application/octet-stream' }); res.end(d); }); }).listen(PORT);
const fail = []; const check = (c, m) => { if (!c) fail.push(m); }; const out = {};
const STATE = { schemaVersion: 1, theme: 'ocean', active: 0, tanks: [{ name: 'Тест', aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', nh3: '0', no2: '0', no3: '10', kh: '4', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }] };
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  // ---------- 1. Футър и отваряне; зареждане на guide.js само при отваряне ----------
  for (const [w, h, mobile] of [[320, 568, true], [360, 640, true], [412, 800, true], [1280, 800, false]]) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
    const guideReqs = []; p.on('request', r => { if (/guide\.js/.test(r.url())) guideReqs.push(r.url()); });
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.113'); }, STATE);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    const key = `${w}`;
    out[key + '_before_open'] = { guideLoaded: await p.evaluate(() => !!window.GUIDE), requested: guideReqs.length };
    check(!out[key + '_before_open'].guideLoaded && guideReqs.length === 0, key + ': guide.js се зарежда още при старт');
    const footer = await p.evaluate(() => {
      const b = [...document.querySelectorAll('footer button')].find(x => x.textContent.trim() === 'Ръководство');
      if (!b) return { found: false };
      const r = b.getBoundingClientRect();
      return { found: true, visible: r.width > 0 && r.height > 0, inView: r.right <= innerWidth + 1, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    out[key + '_footer'] = footer;
    check(footer.found && footer.visible && footer.inView, key + ': бутонът „Ръководство“ във футъра не се вижда');
    check(footer.overflowX <= 0, key + ': хоризонтално превъртане с футъра');
    await p.evaluate(() => [...document.querySelectorAll('footer button')].find(x => x.textContent.trim() === 'Ръководство').click());
    await p.waitForFunction(() => window.GUIDE && document.querySelectorAll('#guideToc button').length > 0, null, { timeout: 8000 });
    const tocCount = await p.evaluate(() => document.querySelectorAll('#guideToc button').length);
    out[key + '_toc'] = tocCount;
    check(guideReqs.length === 1, key + ': guide.js не е зареден точно веднъж при отваряне: ' + guideReqs.length);
    check(tocCount === 22, key + ': съдържание с ' + tocCount + ' раздела, очаквани 22');
    check(await p.evaluate(() => !document.getElementById('guideModal').classList.contains('hidden')), key + ': прозорецът не се отваря');
    check(errs.length === 0, key + ' JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }

  // ---------- 2. Връзките в съдържанието работят; съдържанието е текст, без празни точки ----------
  {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.113'); }, STATE);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await p.evaluate(() => openGuide()); await p.waitForFunction(() => document.querySelectorAll('#guideToc button').length > 0, null, { timeout: 8000 });
    const n = await p.evaluate(() => document.querySelectorAll('#guideToc button').length);
    const broken = [];
    for (let i = 0; i < n; i++) {
      const res = await p.evaluate((i) => {
        const b = document.querySelectorAll('#guideToc button')[i];
        b.click();
        return new Promise(r => setTimeout(() => {
          const body = document.getElementById('guideBody').getBoundingClientRect();
          const sec = document.getElementById('guide-' + b.textContent.trim()) || [...document.querySelectorAll('#guideBody > div')][i];
          const sr = sec ? sec.getBoundingClientRect() : null;
          r({ title: b.textContent.trim(), ok: !!sr && sr.top >= body.top - 40 && sr.top <= body.bottom - 20, top: sr ? Math.round(sr.top - body.top) : null });
        }, 350));
      }, i);
      if (!res.ok) broken.push(res);
    }
    out.toc_links = { count: n, broken };
    check(broken.length === 0, 'връзки, които не водят до раздела: ' + JSON.stringify(broken));
    const texts = await p.evaluate(() => [...document.querySelectorAll('#guideBody li, #guideBody p')].map(x => x.textContent.trim()));
    check(texts.length > 60 && texts.every(t => t.length > 0 && !/undefined|\[object/.test(t)), 'празен или счупен текст в ръководството');
    check(await p.evaluate(() => document.querySelectorAll('#guideBody script, #guideBody img, #guideBody a').length) === 0, 'съдържанието съдържа HTML елементи (трябва да е само текст)');
    // Затваряне
    await p.evaluate(() => closeGuide());
    check(await p.evaluate(() => document.getElementById('guideModal').classList.contains('hidden')), 'затварянето не работи');
    // Английски: съдържанието и връзките се прерисуват при смяна на езика, докато е отворено
    await p.evaluate(() => openGuide()); await p.waitForTimeout(200);
    await p.evaluate(() => setLanguage('en')); await p.waitForTimeout(300);
    const en = await p.evaluate(() => ({ toc: [...document.querySelectorAll('#guideToc button')].map(b => b.textContent.trim()), first: document.querySelector('#guideBody h4') ? document.querySelector('#guideBody h4').textContent.trim() : '' }));
    out.en = { first: en.first, toc0: en.toc[0], count: en.toc.length };
    check(en.first === 'Getting started' && en.toc.length === 22, 'английското съдържание не е заредено: ' + JSON.stringify(out.en));
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }
  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close(); process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
