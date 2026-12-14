// Checks how the app behaves around time, saving and Rewind, in a real browser with a stand-in for the phone.
// Run from the repo: node tests/app.js   (needs Playwright; takes about three minutes)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const srv = http.createServer((q, r) => {
  const f = path.join(SRC, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(SRC) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
});
// The phone's side of the app: files kept in memory, and a switch that makes saving fail.
const PHONE = `window.Native = { files: {}, fail: false, planned: null,
  save(j) { if (this.fail) return 'fail'; if (!j) { delete this.files.town; delete this.files.backup; return 'ok'; } if (this.files.town) this.files.backup = this.files.town; this.files.town = j; return 'ok'; },
  load() { return this.files.town || this.files.backup || ''; }, loadBackup() { return this.files.backup || ''; },
  stash() { this.files.old = this.files.town; delete this.files.town; delete this.files.backup; },
  saveFirst(j) { this.files.first = j; return 'ok'; }, loadFirst() { return this.files.first || ''; },
  schedule(j) { this.planned = j; }, askNotif() {}, haptic() {}, bars() {} };
  window.__hidden = false; Object.defineProperty(document, 'hidden', { get: () => window.__hidden, configurable: true });`;
let fails = 0;
const PORT = +process.env.PORT || 8768; // another free port when two copies run at once: PORT=8790 node tests/app.js
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.addInitScript(PHONE);
  await pg.goto('http://127.0.0.1:' + PORT + '/index.html');
  const ev = (f, a) => pg.evaluate(f, a), wait = (ms) => pg.waitForTimeout(ms);
  const away = (ms) => ev((ms) => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); ST.APP.S.lastReal -= ms; window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }, ms);
  const act = (a, b) => ev(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
  const toast = () => ev(() => document.querySelector('#toast').textContent);

  await pg.click('[data-act="found"]');
  await pg.waitForFunction(() => window.ST && ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(await ev(() => !!Native.files.first && ST.APP.S.first === ST.T.seed + ':' + ST.T.start), 'founding keeps a copy of the day you arrived');

  // The clock passes midnight at real time.
  await ev(() => { ST.APP.S.speed = 1; ST.APP.S.paused = false; ST.T.min = 1439.92; window.__d0 = ST.T.day; });
  await wait(8000);
  ok(await ev(() => ST.T.day === window.__d0 + 1 && ST.T.min < 2), 'at real time the clock passes 11:59 pm');

  // A phone clock moved back doesn't give a negative time.
  await ev(() => { const real = Date.now; window.__realNow = real; Date.now = () => real() - 3600000; });
  await wait(2500);
  ok(await ev(() => ST.T.min >= 0 && !/-/.test(document.querySelector('#clock').textContent)), 'phone clock moved back: no negative time');
  await ev(() => { Date.now = window.__realNow; });
  await wait(1200);

  // A short absence still counts.
  const m0 = await ev(() => ST.T.day * 1440 + ST.T.min);
  await away(60000);
  const m1 = await ev(() => ST.T.day * 1440 + ST.T.min);
  ok(m1 - m0 >= 1, 'a one-minute absence moves the town on (' + (m1 - m0).toFixed(2) + ' town minutes)');

  // "Since you left" survives a quick look at another app, and ends after Catch up has been opened.
  await away(3 * 86400000);
  const a1 = await ev(() => ST.APP.V.away && ST.APP.V.away.hrs);
  ok(a1 >= 70, 'after three days away there is a "Since you left" (' + a1 + ' hours)');
  await away(4000);
  const a2 = await ev(() => ST.APP.V.away && ST.APP.V.away.hrs);
  ok(a2 >= a1, 'a quick glance away keeps it (' + a2 + ' hours)');
  ok((await ev(() => document.querySelector('#screen').innerText)).toLowerCase().includes('since you left'), 'and it still shows on the Town screen');
  ok(/went by in|Nothing worth telling/.test(await ev(() => document.querySelector('#screen').innerText)), 'and it starts with a short written summary');
  await act('wheel', 'catch'); await act('wheel', 'town');
  await away(4000);
  ok(await ev(() => !ST.APP.V.away), 'after opening Catch up and leaving again, it is gone');

  // Stage 4: seeing more of what the town already knows. Opening these must not change the town.
  const screenText = () => ev(() => document.querySelector('#screen').innerText);
  await ev(() => { ST.APP.S.paused = true; window.__strip = () => { const o = JSON.parse(ST.pack()); delete o.app; return JSON.stringify(o); }; window.__pack = window.__strip(); });
  await act('go', 'coming'); ok(await ev(() => ST.APP.V.screen === 'coming') && /Coming up/.test(await screenText()), 'Coming up opens from a button');
  await act('back'); await act('wheel', 'more');
  ok(/Coming up/.test(await screenText()) && /Only you know/.test(await screenText()), 'More has tiles for Coming up and Only you know');
  await act('chart', 'mill'); ok(await ev(() => ST.APP.V.chart === 'mill' && !!document.querySelector('.chart rect[data-act="year"]')), 'the year-by-year chart flips to mill jobs');
  await ev(() => document.querySelector('.chart rect[data-act="year"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok(await ev(() => ST.APP.V.screen === 'year'), 'tapping a year on the chart opens that year');
  await act('back'); await act('go', 'secrets'); ok(/Only you know/.test(await screenText()) && await ev(() => ST.APP.V.screen === 'secrets'), 'Only you know opens');
  await pg.setViewportSize({ width: 360, height: 780 });
  ok(await ev(() => { const h = document.querySelector('#screen h1'); return h && h.scrollWidth <= h.clientWidth; }), 'its title fits on a narrow phone');
  await pg.setViewportSize({ width: 390, height: 844 });
  const rid = await ev(() => { const r = ST.T.R.filter((x) => !x.dead && Object.keys(x.kn).length > 2).pop(); return r ? r.i : -1; });
  if (rid >= 0) { await act('rumor', rid); ok(await ev(() => ST.APP.V.screen === 'rumor') && /How the story spread/.test(await screenText()) && /likeliest way/.test(await screenText()), 'a rumor opens with how it spread, said to be the likeliest way'); await act('back'); }
  const wid = await ev(() => { const p = ST.T.live.map(ST.P).find((x) => ST.whyOf(x).length); return p ? p.id : -1; });
  if (wid >= 0) { await act('person', wid); await ev(() => [...document.querySelectorAll('.shead')].find((x) => x.innerText.trim() === 'WHY' || x.innerText.trim() === 'Why').nextElementSibling.querySelector('[data-act="event"]').click()); ok(await ev(() => ST.APP.V.screen === 'event'), 'a reason on a person’s page opens the event behind it'); await act('back'); }
  const vote = await ev(() => { const e = ST.T.E.filter((x) => x.k === 'vote').pop(); return e ? e.i : -1; });
  if (vote >= 0) { await act('event', vote); ok(/Why each one voted/.test(await screenText()), 'a council vote shows why each one voted'); await act('back'); }
  const fam = await ev(() => ST.T.P[0].bn); await act('family', fam); ok(/generation/.test(await screenText()), 'the family tree names generations');
  // Stage 4, second half.
  await act('go', 'threads'); ok(/Threads to watch/.test(await screenText()), 'Threads to watch opens');
  const tkey = await ev(() => { const t = ST.threads(ST.APP.now())[0]; return t ? t.key : null; });
  if (tkey) {
    await act('watch', tkey); ok(await ev((k) => ST.T.watch.indexOf(k) === 0, tkey), 'Follow keeps the story on the town');
    await act('wheel', 'town'); ok(/Stories you follow/i.test(await screenText()), 'and it shows on the Town screen');
    await act('watch', tkey); ok(await ev((k) => ST.T.watch.indexOf(k) < 0, tkey), 'and Following again lets it go');
    await ev(() => { delete ST.T.watch; });
  }
  await act('go', 'weather'); ok(await ev(() => ST.APP.V.screen === 'weather') && /forecast/i.test(await screenText()), 'the weather opens with a forecast');
  await act('back');
  const plc = await ev(() => ST.T.L.find((l) => l.k === 'home' && l.hh.length).i);
  await act('history', plc); ok(await ev(() => ST.APP.V.screen === 'history') && /Families, in order|Nothing on record/.test(await screenText()), 'a place’s whole story opens');
  await act('back');
  const dk = await ev(() => { const p = ST.T.live.map(ST.P).find((x) => ST.age(x) > 20); return p.id + ':' + (ST.T.day - 3); });
  await act('diary', dk); ok(await ev((k) => ST.APP.V.screen === 'diary' && ST.APP.V.arg === k, dk) && /diary/i.test(await screenText()), 'a diary opens on a given day');
  await act('back');
  if (await ev(() => ST.T.day - ST.T.start <= 14)) {
    await act('wheel', 'town'); ok(/Start with the past/i.test(await screenText()), 'the first days show four doors into the past');
    await act('pastdone'); ok(!/Start with the past/i.test(await screenText()) && await ev(() => !!ST.APP.S.past), 'and Done puts them away');
  }
  ok(await ev(() => window.__strip() === window.__pack), 'none of that changed the town');
  await act('wheel', 'town'); await ev(() => { ST.APP.S.paused = false; });

  // A failed save is reported.
  await ev(() => { Native.fail = true; }); await away(1000);
  ok(/couldn’t be saved/.test(await toast()) && await ev(() => ST.APP.S.saveFail === true), 'a failed save says so');
  await ev(() => { Native.fail = false; }); await away(1000);
  ok(await ev(() => !ST.APP.S.saveFail), 'and the warning clears once saving works again');

  // At the fast speeds only the date shows.
  await ev(() => { ST.APP.S.speed = 43200; }); await act('wheel', 'town'); await wait(1500);
  ok(!/am|pm/.test(await ev(() => document.querySelector('#clock').textContent)), 'a month a minute shows only the date');
  await ev(() => { ST.APP.S.speed = 1; }); await act('wheel', 'town');

  // A day that goes wrong while watching: back to the last save, time paused, no freeze.
  await ev(() => { ST.APP.V.away = null; window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; window.__saved = JSON.parse(Native.files.town).day; window.__step = ST.stepDay; ST.stepDay = () => { ST.T.E.push({ bad: 1 }); throw new Error('test fault'); }; ST.T.min = 1439.95; });
  await wait(6000);
  ok(await ev(() => /went wrong/.test(document.querySelector('#toast').textContent) && ST.APP.S.paused && !ST.APP.V.busy && ST.APP.V.screen === 'town' && ST.T.day === window.__saved && !ST.T.E.some((e) => e.bad)), 'a bad day while watching: last save back, time paused');
  // ...and during a long catch-up, where it used to freeze at every launch.
  await ev(() => { let n = 0; ST.stepDay = () => { if (++n === 300) throw new Error('test fault'); window.__step(); }; ST.APP.S.paused = false; });
  await away(400 * 86400000);
  ok(await ev(() => ST.APP.V.busy && ST.APP.V.screen === 'founding'), 'a long absence shows the catching-up screen');
  ok(await ev(() => ST.back() === 'true' && ST.APP.V.screen === 'founding'), 'Back does nothing while catching up');
  ok(await ev(() => document.querySelector('.eye').textContent.indexOf('Founding') < 0), 'catching up is not called "Founding"');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  ok(await ev(() => ST.APP.S.paused && ST.APP.V.screen === 'town'), 'a bad day while catching up: no freeze, time paused');
  await ev(() => { ST.stepDay = window.__step; ST.APP.S.paused = false; });

  // Rewind uses the kept copy, so it is exactly the first day.
  const firstDay = await ev(() => JSON.parse(Native.files.first).day);
  await ev(() => { for (let i = 0; i < 30; i++) ST.stepDay(); });
  await act('reset2', 'rewind');
  await pg.waitForFunction(() => ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(await ev((d) => ST.T.day === d, firstDay), 'Rewind goes back to the first day');
  const same = await ev(() => { const a = JSON.parse(ST.pack()), b = JSON.parse(Native.files.first); delete a.app; delete a.min; delete b.min; delete a.heard; return JSON.stringify(a) === JSON.stringify(b); });
  ok(same, 'and the town is exactly the kept copy');

  // A town without a copy gets one built in the background, identical to the one made at founding.
  const kept = await ev(() => Native.files.first);
  await ev(() => { delete Native.files.first; ST.APP.S.first = null; ST.APP.S.noFirst = null; ST.APP.prepareFirst(); });
  await pg.waitForFunction(() => !!ST.APP.S.first, null, { timeout: 240000 });
  ok(await ev((k) => Native.files.first === k, kept), 'a copy built again from the seed matches the original exactly');
  // A town whose people don't match (founded by an older version) is marked as not rewindable.
  await ev(() => { delete Native.files.first; ST.APP.S.first = null; ST.T.P[3].fn = 'Zebulon'; ST.APP.prepareFirst(); });
  await pg.waitForFunction(() => !!ST.APP.S.noFirst, null, { timeout: 240000 });
  await act('reset');
  ok(/Not possible for this town/.test(await ev(() => document.querySelector('#sheet').innerText)), 'an older town: Rewind explains it can’t');
  await act('closesheet');
  // A town from builds 1 and 2 (no day offset) can't be rewound, and Rewind doesn't quietly found a different town.
  const t0 = await ev(() => { ST.APP.S.noFirst = null; ST.T.off = undefined; return ST.T.seed; });
  await act('reset');
  ok(/Not possible for this town/.test(await ev(() => document.querySelector('#sheet').innerText)), 'a town from builds 1 and 2: Rewind explains it can’t');
  await act('closesheet'); await act('reset2', 'rewind'); await wait(500);
  ok(await ev((s) => ST.T.seed === s && !ST.APP.V.busy, t0), 'and Rewind leaves it alone');
  await ev(() => { ST.T.off = 100000; });

  // "A different town" keeps the old one until the new one is founded.
  const name = await ev(() => ST.T.name);
  await act('newtown2');
  ok(await ev(() => ST.APP.V.screen === 'welcome' && !!Native.files.town), 'A different town: the old save is still there');
  await act('keepold');
  await wait(800);
  ok(await ev((n) => ST.APP.V.screen === 'town' && ST.T && ST.T.name === n, name), 'and "Go back to" brings it back');

  // A save that won't open: the backup is tried.
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; });
  const files = await ev(() => JSON.stringify(Native.files));
  const p3 = await br.newPage(); p3.on('pageerror', (e) => errors.push(String(e)));
  await p3.addInitScript({ content: PHONE + ';Native.files = ' + files + '; Native.files.town = "{\\"P\\": 5, \\"bad\\": 1, \\"x\\": \\"' + 'y'.repeat(120) + '\\"}";' });
  await p3.goto('http://127.0.0.1:' + PORT + '/index.html'); await p3.waitForTimeout(1500);
  ok(await p3.evaluate(() => ST.APP.V.screen !== 'welcome' && !!ST.T && /before it was used/.test(document.querySelector('#toast').textContent)), 'a save that won’t open: the one before it is used');
  await p3.close();
  const p4 = await br.newPage(); p4.on('pageerror', (e) => errors.push(String(e)));
  await p4.addInitScript({ content: PHONE + ';Native.files = { town: "{\\"P\\": 5, \\"x\\": \\"' + 'y'.repeat(120) + '\\"}" };' });
  await p4.goto('http://127.0.0.1:' + PORT + '/index.html'); await p4.waitForTimeout(1500);
  ok(await p4.evaluate(() => ST.APP.V.screen === 'welcome' && !ST.T && /couldn’t be opened/.test(document.querySelector('#screen').innerText)), 'neither opens: the welcome screen says so, and nothing runs behind it');
  await p4.close();

  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await br.close(); srv.close();
  console.log(fails ? fails + ' problems' : 'All app checks passed.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
