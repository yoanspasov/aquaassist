// Проверка на „Докладвай бъг“ (анонимен доклад): валидации, 60-секунден лимит, диагностика,
// резервно копиране (без интернет), английски език, стари ключове и какво се записва.
// Firestore е заменен с имитация (записва документа в window.__sent) — нищо не се изпраща.
// Пускане: node tests/bug_report.js   (PLAYWRIGHT_CORE — виж tests/en_scan.js)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const DIR = path.join(__dirname, '..');
const PORT = 9572;
const BASE = `http://localhost:${PORT}/`;
const SHOT_DIR = process.env.SHOT_DIR || DIR;
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  fs.readFile(path.join(DIR, p), (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT);

const SECRET_NAME = 'Моят частен аквариум';
const SECRET_SYNC = 'secret-abc123';
const SECRET_NAME_INPUT = 'Иван Петров';
const SECRET_EMAIL = 'ivan.petrov@example.com';
const state = {
  schemaVersion: 1, theme: 'ocean', active: 0,
  tanks: [{ name: SECRET_NAME, aqType: 'Общ аквариум (Community)', aqLiters: '100', temp: '25', ph: '7', fish: [], history: [], waterChangeLog: [], maintenanceLog: [], inhabitantLog: [], timeline: [], expenses: [], dosing: [] }]
};

const fail = []; const check = (c, m) => { if (!c) fail.push(m); };
const out = {};

// Имитация на Firestore и на клипборда (записват в страницата, нищо не излиза навън)
const stubInit = () => {
  window.__sent = [];
  // Документът се записва с ID = кода (doc(code).set). __rejectSets: първите N записа се отхвърлят (сблъсък).
  // __replies: имитация на колекцията bugReplies (get по код). __getFail: имитация на липсващи правила.
  window.__ids = []; window.__rejectSets = 0; window.__setCalls = 0; window.__gets = 0; window.__replies = {}; window.__getFail = false;
  window.firebase = {
    firestore: Object.assign(() => ({ collection: (name) => ({ doc: (id) => (name === 'bugReplies' ? {
      get: async () => {
        window.__gets++;
        if (window.__getFail) { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
        const r = window.__replies[id];
        return r ? { exists: true, data: () => r } : { exists: false };
      } } : {
      set: async (d) => {
        window.__setCalls++;
        if (window.__rejectSets > 0) { window.__rejectSets--; const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }
        window.__sent.push(d); window.__ids.push(id); return {};
      } }) }) }),
      { FieldValue: { serverTimestamp: () => '__SERVER_TS__' } })
  };
  try {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__clip = t; } } });
  } catch (e) {}
};

async function newPage(browser, { lang = 'bg', legacyKeys = false, offline = false, withFirebase = true, volume = 'L', temp = 'C' } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 } });
  await ctx.addInitScript(stubInit);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
  await p.goto(BASE);
  await p.evaluate(([st, l, legacy, sync, volume, temp]) => {
    localStorage.clear();
    localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st));
    localStorage.setItem('aquaAssistantHasData_v1', '1');
    localStorage.setItem('aquaAssistLang', l);
    localStorage.setItem('aquaAssistSeenVersion', '3.6.121');
    localStorage.setItem('aquaAssistSyncCode', sync);
    localStorage.setItem('aquassist_volume_unit', volume);
    localStorage.setItem('aquaassist_temp_unit', temp);
    if (legacy) { localStorage.setItem('aquaAssistReporterName', 'Иван'); localStorage.setItem('aquaAssistReporterEmail', 'ivan@x.bg'); }
  }, [state, lang, legacyKeys, SECRET_SYNC, volume, temp]);
  await p.reload();
  await p.waitForFunction(() => typeof switchTab === 'function');
  await p.waitForTimeout(250);
  if (withFirebase) {
    await p.evaluate(() => { fbReady = true; });
  }
  if (offline) await ctx.setOffline(true);
  return { ctx, p, errs };
}

async function openAndFill(p, { section = 'Aquarium', text = 'Рибките не ядат от три дни.', diag = false } = {}) {
  await p.evaluate(() => openReportBugModal());
  if (section) await p.selectOption('#bugTabSelect', section);
  await p.fill('#bugDescription', text);
  if (diag) await p.check('#bugAttachDiag');
  await p.waitForTimeout(50);
}

async function submit(p) {
  await p.click('#submitBugBtn');
  await p.waitForTimeout(400);
}

// Съобщението за формата е в #bugStatus (видимо вътре във формата); toast е резервен.
const lastToast = (p) => p.evaluate(() => { const s = document.getElementById('bugStatus'); if (s && !s.classList.contains('hidden') && s.textContent) return s.textContent.trim(); const t = document.querySelectorAll('.aqua-toast'); return t.length ? t[t.length - 1].textContent.trim() : ''; });
const sentCount = (p) => p.evaluate(() => window.__sent.length);
const sentDoc = (p, i = 0) => p.evaluate((i) => window.__sent[i] ? JSON.parse(JSON.stringify(window.__sent[i])) : null, i);

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  // ---------- 1. Валиден доклад (без диагностика), български ----------
  {
    const { ctx, p, errs } = await newPage(browser, { legacyKeys: true });
    // Старите ключове за име и имейл трябва да са изтрити при зареждане
    const legacy = await p.evaluate(() => ({ n: localStorage.getItem('aquaAssistReporterName'), e: localStorage.getItem('aquaAssistReporterEmail') }));
    check(legacy.n === null && legacy.e === null, 'старите ключове за име/имейл не са изтрити');
    out.legacy_keys_after_load = legacy;

    // Формата има само раздел, описание, брояч, отметка и изпрати
    const fields = await p.evaluate(() => ({
      nameInput: !!document.getElementById('bugReporterName'),
      emailInput: !!document.getElementById('bugReporterEmail'),
      replyCheckbox: !!document.getElementById('bugWantReply'),
      section: !!document.getElementById('bugTabSelect'),
      desc: !!document.getElementById('bugDescription'),
      counter: document.getElementById('bugCounter') ? document.getElementById('bugCounter').textContent : null,
      diagCheckbox: !!document.getElementById('bugAttachDiag') && !document.getElementById('bugAttachDiag').checked
    }));
    out.form_fields = fields;
    check(!fields.nameInput && !fields.emailInput && !fields.replyCheckbox, 'формата още има име/имейл/отметка за отговор');
    check(fields.section && fields.desc && fields.diagCheckbox, 'липсва раздел, описание или неотметната диагностика');

    await openAndFill(p, { section: 'Aquarium', text: 'Рибките не ядат от три дни.' });
    await submit(p);
    check((await sentCount(p)) === 1, 'валидният доклад не е изпратен');
    const doc = await sentDoc(p, 0);
    out.doc_valid = doc;
    const allowed = ['description', 'section', 'appVersion', 'lang', 'osFamily', 'browserFamily', 'createdAt'];
    check(JSON.stringify(Object.keys(doc).sort()) === JSON.stringify(allowed.slice().sort()), 'неочаквани полета в документа: ' + Object.keys(doc).join(','));
    check(doc.appVersion === '3.6.121' && doc.lang === 'bg' && doc.section === 'Aquarium', 'грешна версия/език/раздел');
    check(doc.createdAt === '__SERVER_TS__', 'времето не е от сървъра');
    const json = JSON.stringify(doc);
    for (const bad of [SECRET_NAME, SECRET_SYNC, SECRET_NAME_INPUT, SECRET_EMAIL, 'syncCode', 'reporterName', 'reporterEmail', 'userAgent']) {
      check(!json.includes(bad), 'документът съдържа: ' + bad);
    }
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    // Екран на телефон
    await p.evaluate(() => openReportBugModal());
    await p.fill('#bugDescription', 'Рибките не ядат от три дни.');
    await p.waitForTimeout(80);
    await p.screenshot({ path: path.join(SHOT_DIR, 'bug_report_phone_bg.png') });
    await p.evaluate(() => closeReportBugModal());
    await ctx.close();
  }

  // ---------- 2. Твърде кратко, твърде дълго, без раздел ----------
  {
    const { ctx, p } = await newPage(browser);
    await openAndFill(p, { text: 'кратко' });
    await submit(p);
    out.toast_short = await lastToast(p);
    check((await sentCount(p)) === 0 && /поне 10/.test(out.toast_short), 'кратко описание не е спряно: ' + out.toast_short);

    await openAndFill(p, { text: 'a'.repeat(10) + 'b'.repeat(10) });
    await p.evaluate(() => { document.getElementById('bugDescription').value = 'x'.repeat(1001); });
    await submit(p);
    out.toast_long = await lastToast(p);
    check((await sentCount(p)) === 0 && /твърде дълго/.test(out.toast_long), 'дълго описание не е спряно: ' + out.toast_long);

    await openAndFill(p, { section: '', text: 'Валиден текст за проверка' });
    await submit(p);
    out.toast_nosection = await lastToast(p);
    check((await sentCount(p)) === 0 && /раздел/.test(out.toast_nosection), 'без раздел не е спряно: ' + out.toast_nosection);
    await ctx.close();
  }

  // ---------- 3. Втори доклад в рамките на 60 секунди ----------
  {
    const { ctx, p } = await newPage(browser);
    await openAndFill(p, { text: 'Първи доклад за проверка' });
    await submit(p);
    check((await sentCount(p)) === 1, 'първият доклад не е изпратен');
    await openAndFill(p, { text: 'Втори доклад веднага след първия' });
    await submit(p);
    out.toast_cooldown = await lastToast(p);
    check((await sentCount(p)) === 1 && /изчакай още \d+ сек/.test(out.toast_cooldown), 'вторият доклад не е спрян: ' + out.toast_cooldown);
    // Симулация на изтекли 60 секунди (променяме времето на последното изпращане в паметта)
    await p.evaluate(() => { bugLastSentAt = Date.now() - 61000; });
    await openAndFill(p, { text: 'Доклад след изтичане на минутата' });
    await submit(p);
    check((await sentCount(p)) === 2, 'след 60 секунди докладът не мина');
    await ctx.close();
  }

  // ---------- 4. С диагностика ----------
  {
    const { ctx, p, errs } = await newPage(browser);
    await openAndFill(p, { text: 'Диагностичен доклад за проверка', diag: true });
    // Грешка в кода след отваряне на формата (тестова, хвърлена асинхронно)
    await p.evaluate(() => { setTimeout(() => { throw new Error('тестова грешка'); }, 0); });
    await p.waitForTimeout(100);
    const preview = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    out.preview_diag = preview;
    check(!preview.includes(SECRET_NAME) && !preview.includes(SECRET_SYNC), 'прегледът показва име или syncCode');
    await submit(p);
    const doc = await sentDoc(p, 0);
    out.doc_diag = doc;
    check(doc && doc.tempUnit === 'C' && doc.volumeUnit === 'L' && doc.tankCount === 1, 'липсват технически данни');
    check(doc && doc.lastError === 'тестова грешка', 'липсва последната грешка');
    const json = JSON.stringify(doc || {});
    check(!json.includes(SECRET_NAME) && !json.includes(SECRET_SYNC), 'диагностиката съдържа аквариум/syncCode');
    // Прегледът без отметка не съдържа диагностика
    await ctx.close();
  }

  // ---------- 5. Без интернет: резервно копиране ----------
  {
    const { ctx, p } = await newPage(browser, { offline: true });
    await openAndFill(p, { text: 'Доклад без интернет за проверка', diag: true });
    await submit(p);
    const clip = await p.evaluate(() => window.__clip || '');
    out.clip_offline = clip;
    check(clip.length > 0, 'резервното копиране не е направено');
    check(clip.includes('Доклад без интернет за проверка') && clip.includes('Section: Aquarium'), 'копието няма описание/раздел');
    for (const bad of [SECRET_NAME, SECRET_SYNC, SECRET_NAME_INPUT, SECRET_EMAIL, 'Иван', 'От:', 'Имейл:', 'syncCode']) {
      check(!clip.includes(bad), 'копието съдържа: ' + bad);
    }
    check((await sentCount(p)) === 0, 'офлайн е изпратен доклад');
    await ctx.close();
  }

  // ---------- 6. Английски ----------
  {
    const { ctx, p } = await newPage(browser, { lang: 'en' });
    await p.evaluate(() => openReportBugModal());
    const labels = await p.evaluate(() => ({
      hint: [...document.querySelectorAll('#reportBugModal span')].some(s => s.textContent.trim() === 'No name, no email. Do not write personal data in the description.'),
      diag: [...document.querySelectorAll('#reportBugModal span')].some(s => /Attach diagnostic info/.test(s.textContent)),
      preview: [...document.querySelectorAll('#reportBugModal p')].some(s => s.textContent.trim() === 'Will be sent:')
    }));
    out.en_labels = labels;
    check(labels.hint && labels.diag && labels.preview, 'английските текстове липсват: ' + JSON.stringify(labels));
    await p.selectOption('#bugTabSelect', 'Aquarium');
    await p.fill('#bugDescription', 'Fish are not eating for three days.');
    await submit(p);
    const doc = await sentDoc(p, 0);
    out.doc_en = doc;
    check(doc && doc.lang === 'en' && doc.section === 'Aquarium', 'английският доклад е с грешен език/раздел');
    await ctx.close();
  }

  // ---------- 7. Диагностика, която показва какво ще се изпрати (преглед) ----------
  {
    const { ctx, p } = await newPage(browser);
    await p.evaluate(() => openReportBugModal());
    const before = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    await p.check('#bugAttachDiag');
    const after = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    out.preview_before = before; out.preview_after = after;
    check(!/Температура|Брой аквариуми/.test(before) && /Брой аквариуми: 1/.test(after), 'прегледът не се обновява при отметката');
    await ctx.close();
  }

  // ---------- 8. Единици и език: преглед на потребителя и фиксиран изпратен текст ----------
  const cyr = (s) => /[А-Яа-я]/.test(s);
  {
    // EN, литри, °C — преглед на английски; изпратеният документ и копието са с L / C
    const { ctx, p } = await newPage(browser, { lang: 'en', volume: 'L', temp: 'C' });
    await openAndFill(p, { section: 'Aquarium', text: 'Diagnostic check on English', diag: true });
    const preview = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    out.preview_en_L = preview;
    check(preview.includes('Volume: Liters (L)') && preview.includes('Temperature: °C'), 'EN преглед: липсват Liters (L) или °C');
    check(!cyr(preview), 'EN преглед съдържа български текст: ' + preview);
    await submit(p);
    const doc = await sentDoc(p, 0);
    check(doc && doc.volumeUnit === 'L' && doc.tempUnit === 'C' && doc.lang === 'en', 'EN документ: грешни единици/език');
    await ctx.close();
  }
  {
    // EN, галони, °F — преглед и документ
    const { ctx, p } = await newPage(browser, { lang: 'en', volume: 'gal', temp: 'F' });
    await openAndFill(p, { section: 'Other', text: 'Gallons and Fahrenheit check', diag: true });
    const preview = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    out.preview_en_gal = preview;
    check(preview.includes('Volume: Gallons (gal)') && preview.includes('Temperature: °F'), 'EN gal преглед: грешен ред');
    check(!cyr(preview), 'EN gal преглед съдържа български текст');
    await submit(p);
    const doc = await sentDoc(p, 0);
    check(doc && doc.volumeUnit === 'gal' && doc.tempUnit === 'F', 'документ gal/F: грешни стойности');
    await ctx.close();
  }
  {
    // BG, литри — преглед на български; изпратеният текст (копие без интернет) е на английски
    const { ctx, p } = await newPage(browser, { lang: 'bg', volume: 'L', temp: 'C', offline: true });
    await openAndFill(p, { section: 'History', text: 'Проверка на българския преглед', diag: true });
    const preview = await p.evaluate(() => document.getElementById('bugPreview').textContent);
    out.preview_bg = preview;
    check(preview.includes('Обем: Литри (л)') && preview.includes('Температура: °C'), 'BG преглед: грешен ред');
    await submit(p);
    const clip = await p.evaluate(() => window.__clip || '');
    out.clip_bg_ui = clip;
    const head = clip.split('\n\n')[0];
    check(!cyr(head), 'изпратеният текст (етикетите) съдържа български: ' + head);
    check(head.includes('Section: History') && head.includes('Volume unit: L') && head.includes('Temperature unit: C'), 'копието: грешни фиксирани стойности');
    await ctx.close();
  }

  // ---------- 9. Непознат браузър и ОС: изпраща се „Other“ (не български текст) ----------
  {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 }, userAgent: 'Mozilla/5.0 (Hurd) TestAgent/1.0' });
    await ctx.addInitScript(stubInit);
    const p = await ctx.newPage();
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.121'); }, state);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function'); await p.waitForTimeout(250);
    await p.evaluate(() => { fbReady = true; });
    await openAndFill(p, { section: 'More', text: 'Непознат браузър за проверка' });
    await submit(p);
    const doc = await sentDoc(p, 0);
    out.doc_unknown_ua = doc;
    check(doc && doc.osFamily === 'Other' && doc.browserFamily === 'Other', 'непознатото устройство не е „Other“: ' + JSON.stringify(doc && { o: doc.osFamily, b: doc.browserFamily }));
    await ctx.close();
  }

  // ---------- 10. Видимост на съобщенията, таймаут при висящо изпращане, ръчно копиране ----------
  // Потвърждава, че съобщението е видимо (не е покрито от формата) и че нищо не заседва.
  const visibleStatus = (p) => p.evaluate(() => {
    const s = document.getElementById('bugStatus');
    if (!s || s.classList.contains('hidden') || !s.textContent) return { visible: false };
    const r = s.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { visible: !!(top && s.contains(top)), text: s.textContent.trim() };
  });
  function stubHang(mode) {
    window.__sent = []; window.__clip = '';
    window.__ids = []; window.__replies = {}; window.__gets = 0;
    window.firebase = { firestore: Object.assign(() => ({ collection: () => ({ doc: (id) => ({ set: (d) => {
      if (mode === 'hang') return new Promise(() => {});
      if (mode === 'reject') { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; return Promise.reject(e); }
      window.__sent.push(d); window.__ids.push(id); return Promise.resolve({}); },
      get: async () => ({ exists: false }) }) }) }), { FieldValue: { serverTimestamp: () => 'TS' } }) };
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { if (window.__clipFail) throw new Error('denied'); window.__clip = t; } } }); } catch (e) {}
  }
  async function openHang(mode) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 412, height: 800 } });
    await ctx.addInitScript(stubHang, mode);
    const p = await ctx.newPage();
    await p.route(/gstatic|googleapis|cdnjs|cloudflareinsights/, r => r.abort());
    await p.goto(BASE);
    await p.evaluate((st) => { localStorage.clear(); localStorage.setItem('aquaAssistantState_v2', JSON.stringify(st)); localStorage.setItem('aquaAssistantHasData_v1', '1'); localStorage.setItem('aquaAssistLang', 'bg'); localStorage.setItem('aquaAssistSeenVersion', '3.6.121'); }, state);
    await p.reload(); await p.waitForFunction(() => typeof switchTab === 'function');
    await p.waitForFunction(() => !document.getElementById('splashScreen'), null, { timeout: 20000 });
    await p.evaluate(() => { fbReady = true; });
    return { ctx, p };
  }
  {
    // (а) Без раздел: съобщението е видимо във формата
    const { ctx, p } = await openHang('ok');
    await openAndFill(p, { section: '', text: 'Валиден текст за видимост' });
    await submit(p);
    const v = await visibleStatus(p);
    out.visible_no_section = v;
    check(v.visible && /избери раздел/.test(v.text), 'съобщението за раздел не е видимо във формата: ' + JSON.stringify(v));
    await ctx.close();
  }
  {
    // (б) Висящо изпращане: след таймаут минава към копиране и бутонът се отключва
    const { ctx, p } = await openHang('hang');
    await openAndFill(p, { section: 'More', text: 'Висящо изпращане за проверка' });
    await p.click('#submitBugBtn');
    await p.waitForTimeout(1000);
    const during = await p.evaluate(() => ({ disabled: document.getElementById('submitBugBtn').disabled, status: document.getElementById('bugStatus').textContent }));
    out.hang_during = during;
    check(during.disabled === true && /Изпращане/.test(during.status), 'при изпращане бутонът/съобщението не са в състояние „изпраща“');
    await p.waitForTimeout(15500);
    const after = await p.evaluate(() => ({ disabled: document.getElementById('submitBugBtn').disabled, modalOpen: !document.getElementById('reportBugModal').classList.contains('hidden'), clip: window.__clip || '' }));
    out.hang_after = after;
    check(after.disabled === false, 'бутонът е заседнал след таймаута');
    check(after.clip.includes('Висящо изпращане за проверка'), 'след таймаута докладът не е копиран');
    await ctx.close();
  }
  {
    // (в) Firestore отказва и клипбордът отказва: текстът се показва за ръчно копиране
    const { ctx, p } = await openHang('reject');
    await p.evaluate(() => { window.__clipFail = true; });
    await openAndFill(p, { section: 'Home', text: 'Ръчно копиране за проверка' });
    await submit(p);
    const box = await p.evaluate(() => { const b = document.getElementById('bugCopyBox'); return { shown: !b.classList.contains('hidden'), value: b.value }; });
    const v = await visibleStatus(p);
    out.manual_copy = { box, status: v };
    check(box.shown && box.value.includes('Ръчно копиране за проверка') && box.value.includes('Section: Home'), 'полето за ръчно копиране не показва доклада');
    check(v.visible && /ръчно/.test(v.text), 'съобщението за ръчно копиране не е видимо');
    await ctx.close();
  }

  // ---------- 11. Анонимен код, „Моите доклади“, отговори, лимит 20, липсващи правила ----------
  const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/;
  const myReports = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('aquaassist_my_reports') || 'null'); } catch (e) { return null; } });
  const codeText = (p) => p.evaluate(() => document.getElementById('bugCodeText').textContent);
  const panelShown = (p) => p.evaluate(() => !document.getElementById('bugCodePanel').classList.contains('hidden') && document.getElementById('bugFormBody').classList.contains('hidden'));
  {
    const { ctx, p, errs } = await newPage(browser, { lang: 'bg' });
    await openAndFill(p, { section: 'Aquarium', text: 'Код на доклада за проверка' });
    await submit(p);
    const code = await codeText(p);
    out.code_first = code;
    check(CODE_RE.test(code), 'кодът не е 10 знака от азбуката: ' + code);
    check(await panelShown(p), 'след успешно изпращане панелът с кода не е видим');
    const ids = await p.evaluate(() => window.__ids.slice());
    check(ids.length === 1 && ids[0] === code, 'ID на документа не е кодът: ' + JSON.stringify(ids));
    const doc = await sentDoc(p, 0);
    out.doc_with_code = doc;
    check(!('code' in doc) && !JSON.stringify(doc).includes(code), 'кодът е записан като поле');
    const mine = await myReports(p);
    out.my_reports_after_send = mine;
    check(mine && mine.list.length === 1 && mine.list[0].code === code && mine.list[0].status === 'pending', 'локалният списък не съдържа доклада');
    const st = await p.evaluate(() => localStorage.getItem('aquaAssistantState_v2') || '');
    check(!st.includes('aquaassist_my_reports') && !st.includes(code), 'кодът/списъкът попадна в данните на аквариумите');
    // Копиране
    await p.click('#bugCopyCodeBtn'); await p.waitForTimeout(150);
    const clip = await p.evaluate(() => window.__clip || '');
    check(clip === code, 'копирането не записва кода: ' + clip);
    // Сблъсък: първите два записа се отхвърлят → третият код минава
    await p.evaluate(() => { window.__rejectSets = 2; window.__setCalls = 0; bugLastSentAt = 0; });
    await openAndFill(p, { section: 'History', text: 'Втори доклад със сблъсък' });
    await submit(p);
    const code2 = await codeText(p);
    const calls = await p.evaluate(() => window.__setCalls);
    out.collision = { code2, calls };
    check(calls === 3 && CODE_RE.test(code2) && code2 !== code, 'сблъсъкът не е обработен с нов код (опити: ' + calls + ')');
    check(errs.length === 0, 'JS грешки: ' + errs.join(' | '));
    // „Още → Моите доклади“ без отговор
    await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const list = await p.evaluate(() => [...document.querySelectorAll('#myReportsList > div')].map(c => ({ code: c.querySelector('.font-mono').textContent, status: c.querySelector('.font-semibold').textContent })));
    out.more_no_reply = list;
    check(list.length === 2 && list.every(x => /Изчаква отговор/.test(x.status)), 'без отговор статусът не е „Изчаква отговор“: ' + JSON.stringify(list));
    // Отговор от „админа“ (имитация на Firebase Console), проверка веднъж на ден
    await p.evaluate((c) => { window.__replies[c] = { status: 'fixed', text: 'Поправено е. <b>Благодарим</b>!', fixedInVersion: '3.6.110', updatedAt: { toMillis: () => 1700000000000 } }; }, code);
    await p.evaluate(() => { const s = loadMyReports(); s.checkedDay = ''; s.attemptAt = 0; saveMyReports(s); });
    const getsBefore = await p.evaluate(() => window.__gets);
    await p.evaluate(() => switchTab('aquarium')); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(400);
    const dot = await p.evaluate(() => !document.getElementById('replyDotMore').classList.contains('hidden'));
    const card = await p.evaluate((c) => { const el = [...document.querySelectorAll('#myReportsList > div')].find(x => x.querySelector('.font-mono').textContent === c); return el ? { status: el.querySelector('.font-semibold').textContent, isNew: /Нов/.test(el.textContent), html: el.innerHTML.includes('<b>') } : null; }, code);
    out.with_reply = { dot, card };
    check(dot, 'точката на „Още“ не се показва при нов отговор');
    check(card && /Поправено/.test(card.status) && /3\.6\.110/.test(card.status), 'статусът на отговора не е „Поправено (3.6.110)“: ' + JSON.stringify(card));
    check(card && card.isNew, 'липсва маркер „Нов“');
    check(card && !card.html, 'текстът на отговора е вписан като HTML');
    // Разгъване: текстът е обикновен текст, маркерът „Нов“ и точката изчезват
    await p.evaluate((c) => { const el = [...document.querySelectorAll('#myReportsList > div')].find(x => x.querySelector('.font-mono').textContent === c); el.scrollIntoView({ block: 'center' }); }, code);
    await p.waitForTimeout(800);
    const shown = await p.evaluate((c) => { const el = [...document.querySelectorAll('#myReportsList > div')].find(x => x.querySelector('.font-mono').textContent === c); const rb = el.querySelector('.whitespace-pre-wrap') || el.querySelector('div.break-words:not(.font-mono)'); return { text: rb ? rb.textContent : '', hidden: rb ? rb.classList.contains('hidden') : true }; }, code);
    out.reply_text = shown;
    check(shown.text === 'Поправено е. <b>Благодарим</b>!' && !shown.hidden, 'текстът на отговора не е показан точно като текст: ' + JSON.stringify(shown));
    check(await p.evaluate(() => document.getElementById('replyDotMore').classList.contains('hidden')), 'точката не изчезна след прочитане');
    // Веднъж на ден: при нова отваряне няма нови четения
    const getsAfter = await p.evaluate(() => window.__gets);
    await p.evaluate(() => switchTab('aquarium')); await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const getsAgain = await p.evaluate(() => window.__gets);
    out.gets = { before: getsBefore, after: getsAfter, again: getsAgain };
    check(getsAgain === getsAfter && getsAfter > getsBefore, 'отговорите се четат повече от веднъж на ден');
    // Празно състояние и изтриване
    await p.evaluate(() => { const s = loadMyReports(); s.list = []; saveMyReports(s); renderMyReports(); });
    const empty = await p.evaluate(() => document.getElementById('myReportsList').textContent);
    out.empty_state = empty;
    check(/Още нямаш изпратени доклади/.test(empty), 'липсва празното състояние');
    await ctx.close();
  }
  {
    // Липсващи правила за bugReplies: тихо, без грешка; показва се последно известното
    const { ctx, p, errs } = await newPage(browser, { lang: 'bg' });
    await p.evaluate(() => { window.__getFail = true; const s = loadMyReports(); s.list = [{ code: 'ABCDEFGH23', t: Date.now(), desc: 'Стар доклад', status: 'answered', reply: 'Стар отговор', fixedInVersion: '', replyAt: 5, seenAt: 5 }]; s.checkedDay = ''; s.attemptAt = 0; saveMyReports(s); });
    await p.evaluate(() => switchTab('more')); await p.waitForTimeout(400);
    await p.waitForTimeout(4500); // стартовата проверка (4 с)
    const txt = await p.evaluate(() => document.getElementById('myReportsList').textContent);
    out.no_rules = { text: txt.slice(0, 120), errs };
    check(/ABCDEFGH23/.test(txt) && /Има отговор/.test(txt), 'при липсващи правила не е показано последно известното');
    check(errs.length === 0, 'при липсващи правила има грешка: ' + errs.join(' | '));
    await ctx.close();
  }
  {
    // Лимит 20 записа, най-новият първи
    const { ctx, p } = await newPage(browser, { lang: 'bg' });
    await p.evaluate(() => { for (let i = 0; i < 22; i++) addMyReport('CODE' + String(i).padStart(3, '0'), 'Запис ' + i); });
    const mine = await myReports(p);
    out.cap = { length: mine.list.length, first: mine.list[0].code, last: mine.list[mine.list.length - 1].code };
    check(mine.list.length === 20, 'лимитът 20 не работи: ' + mine.list.length);
    check(mine.list[0].code === 'CODE021', 'най-новият запис не е първи: ' + mine.list[0].code);
    check(mine.list[19].code === 'CODE002', 'най-старите записи не са изрязани правилно: ' + mine.list[19].code);
    await ctx.close();
  }
  {
    // Английски
    const { ctx, p, errs } = await newPage(browser, { lang: 'en' });
    await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const h = await p.evaluate(() => [...document.querySelectorAll('#secMyReports h2')].map(x => x.textContent.trim()));
    out.en_heading = h;
    check(h.includes('My reports'), 'английското заглавие липсва: ' + h.join(' | '));
    check(errs.length === 0, 'EN JS грешки: ' + errs.join(' | '));
    await ctx.close();
  }
  for (const w of [320, 360, 412]) {
    const { ctx, p } = await newPage(browser, { lang: 'bg' });
    await p.evaluate(() => { addMyReport('ABCDEFGH23', 'Дълъг текст на доклада за проверка на ширината на екрана и пренасянето на редовете'); });
    await p.setViewportSize({ width: w, height: 800 });
    await p.evaluate(() => switchTab('more')); await p.waitForTimeout(300);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    out['more_width_' + w] = over;
    check(over <= 0, `Още ${w}px: хоризонтално превъртане ${over}`);
    await ctx.close();
  }

  out.failures = fail;
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
