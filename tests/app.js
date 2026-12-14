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
  schedule(j) { this.planned = j; }, askNotif() {}, haptic() {}, bars() {}, keepAwake(v) { this.awake = v; },
  wc: '0', widgetCount() { return this.wc; }, widget(j) { this.wid = j; }, open: '', takeOpen() { const o = this.open; this.open = ''; return o; } };
  window.__hidden = false; Object.defineProperty(document, 'hidden', { get: () => window.__hidden, configurable: true });`;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise((r) => srv.listen(8768, '127.0.0.1', r));
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.addInitScript(PHONE);
  await pg.goto('http://127.0.0.1:8768/index.html');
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
  await act('wheel', 'catch'); await act('wheel', 'town');
  await away(4000);
  ok(await ev(() => !ST.APP.V.away), 'after opening Catch up and leaving again, it is gone');

  // A failed save is reported.
  await ev(() => { Native.fail = true; }); await away(1000);
  ok(/couldn’t be saved/.test(await toast()) && await ev(() => ST.APP.S.saveFail === true), 'a failed save says so');
  await ev(() => { Native.fail = false; }); await away(1000);
  ok(await ev(() => !ST.APP.S.saveFail), 'and the warning clears once saving works again');

  // At the fast speeds only the date shows.
  await ev(() => { ST.APP.S.speed = 43200; }); await act('wheel', 'town'); await wait(1500);
  ok(!/am|pm/.test(await ev(() => document.querySelector('#clock').textContent)), 'a month a minute shows only the date');
  await ev(() => { ST.APP.S.speed = 1; }); await act('wheel', 'town');

  // The town on your clock: at real time it keeps step with the phone, moving on when it is behind
  // and waiting when the clocks go back an hour.
  await ev(() => { const A = ST.APP; A.S.speed = 1; A.S.paused = false; A.S.sync = true; A.S.clk = 0; ST.T.min = (A.phoneMin() - 30 + 1440) % 1440; });
  await wait(2500);
  ok(await ev(() => Math.abs(ST.APP.clockGap()) <= 1), 'at real time the town catches up with the phone’s clock');
  await ev(() => { ST.T.min = (ST.APP.phoneMin() + 60) % 1440; window.__m = ST.T.min; window.__dd = ST.T.day; });
  await wait(2500);
  ok(await ev(() => ST.T.day === window.__dd && Math.abs(ST.T.min - window.__m) < 0.5), 'clocks gone back an hour: the town waits');
  await ev(() => { ST.APP.S.clk = 0; ST.T.min = (ST.APP.phoneMin() + 1440 - 1) % 1440; });

  // Keep the screen on.
  await act('awakeset');
  ok(await ev(() => Native.awake === 'true' && ST.APP.S.awake === true), 'Keep the screen on asks the phone to stay awake');
  await act('awakeset');
  ok(await ev(() => Native.awake === 'false'), 'and turning it off lets the phone sleep');

  // Alerts: leaving plans them (each says what a tap opens), the morning paper and the widget's moments.
  await ev(() => { ST.APP.S.alerts = true; ST.APP.S.paper = 7; ST.APP.S.away = 30; ST.APP.S.aoff = null; Native.wc = '1'; ST.T.follow = ST.T.live.slice(0, 30); });
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
  const pl = await ev(() => { const l = JSON.parse(Native.planned), w = JSON.parse(Native.wid), t = Date.now(); return { papers: l.filter((a) => a.ch === 'paper').length, opens: l.every((a) => a.open && a.at > t - 5000), ev: l.find((a) => /^e:/.test(a.open)), wname: w.name === ST.T.name, frames: w.frames.length }; });
  ok(pl.papers === 3 && pl.opens && pl.wname && pl.frames > 1, 'leaving plans alerts with what they open, three morning papers and the widget (' + pl.frames + ' moments)');
  // Tapping an alert, once its time has come, opens that story: the town caught up to it really has it.
  if (pl.ev) {
    await ev((a) => { Native.open = a.open; ST.APP.S.lastReal -= a.at - Date.now() + 120000; window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }, pl.ev);
    await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
    ok(await ev((a) => ST.APP.V.screen === 'event' && ST.APP.V.arg === +a.open.split(':')[1] && ST.T.ei[ST.APP.V.arg].d === +a.open.split(':')[2], pl.ev), 'tapping an alert opens the story it was about');
  } else { ok(false, 'leaving planned an alert about an event'); await ev(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }); }
  await ev(() => { Native.open = 'paper'; ST.APP.opened(); });
  ok(await ev(() => ST.APP.V.screen === 'paper' && ST.APP.V.pr === 'day'), 'the morning paper opens the Paper');
  await ev(() => { ST.APP.S.away = 1; ST.APP.V.away = null; });
  await act('go', 'notify'); await act('aoff', 'crime'); await act('planpeek');
  ok(await ev(() => ST.APP.S.aoff.crime === 1 && /If you left now/i.test(document.querySelector('#screen').innerText)), 'the Alerts screen switches kinds of alert off and says what would come');
  await act('aoff', 'crime'); await act('paperat', 'off');
  await ev(() => { Native.wc = '0'; ST.APP.S.alerts = false; });
  // With no widget on the home screen yet, leaving still keeps the widget's data, so one added later shows the town.
  await ev(() => { ST.APP.S.paper = null; Native.wid = null; window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
  ok(await ev(() => { const w = JSON.parse(Native.wid || '{}'); return w.name === ST.T.name && w.frames && w.frames.length >= 1 && !!w.frames[0].date; }), 'leaving keeps the widget’s data even before a widget is added');
  await ev(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  await act('wheel', 'town');

  // The almanac and What if? look ahead on a copy: the town itself is untouched.
  await ev(() => { ST.T.follow = ST.T.live.slice(0, 30); });
  await ev(() => { ST.APP.S.paused = true; });
  const packed0 = await ev(() => { const a = JSON.parse(ST.pack()); delete a.app; return JSON.stringify(a); });
  await act('wheel', 'people'); await act('wheel', 'town'); await wait(300);
  ok(/almanac/i.test(await ev(() => document.querySelector('#screen').innerText)), 'the Town screen shows the almanac for people you follow');
  await act('go', 'whatif'); await act('whatif2', 'luck');
  await pg.waitForFunction(() => ST.APP.V.wi && !ST.APP.V.wi.busy, null, { timeout: 60000 });
  ok(await ev(() => !!ST.APP.V.wi.res && /As it will be/.test(document.querySelector('#screen').innerText)), 'What if? shows two versions of the next year');
  ok(await ev((n) => { const a = JSON.parse(ST.pack()); delete a.app; return JSON.stringify(a) === n; }, packed0), 'and the town itself is unchanged');
  await ev(() => { ST.APP.S.paused = false; });
  await act('wheel', 'town');

  // The map's slider shows earlier today.
  await ev(() => { ST.APP.S.paused = true; ST.T.min = 15 * 60; });
  await act('wheel', 'map');
  await ev(() => { const s = document.querySelector('#scrub'); s.value = 8; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await ev(() => /8:00 am/.test(document.querySelector('#clock').textContent) && !!document.querySelector('[data-act="scrubnow"]')), 'the map slider shows the map at 8 am');
  // A building's sheet on the scrubbed map: who was there at that hour, and no Listen in (that is only for now).
  const homeAt8 = await ev(() => { const n = { day: ST.T.day, hour: 8, min: 0 }, snap = ST.snapshot(n); const l = ST.T.L.find((x) => (snap.at[x.i] || []).length >= 2); return l ? l.i : -1; });
  if (homeAt8 >= 0) {
    await act('place', String(homeAt8));
    ok(await ev(() => { const t = document.querySelector('#sheet').innerText; return /Here at 8:00 am/i.test(t) && !/Here now/i.test(t) && !document.querySelector('#sheet [data-act="listenpl"]'); }), 'the scrubbed map’s place sheet says who was there at 8 am, with no Listen in');
    await act('closesheet');
  }
  await act('scrubnow');
  ok(await ev(() => /3:00 pm/.test(document.querySelector('#clock').textContent)), 'and Now goes back to the present');
  await ev(() => { ST.APP.S.paused = false; });

  // Time-lapse runs the town on while the screen is open, and stops when you leave it.
  await act('go', 'lapse'); const ld = await ev(() => ST.T.day);
  await act('lapsepace', '91'); await act('lapsego'); await wait(3000);
  ok(await ev((d) => ST.APP.lapse.on && ST.T.day > d + 30 && document.querySelector('#lyear').textContent == ST.ymd(ST.T.day).y, ld), 'the time-lapse moves the years along');
  await act('back'); await wait(300);
  const ld2 = await ev(() => ST.T.day); await wait(1500);
  ok(await ev((d) => !ST.APP.lapse.on && ST.T.day <= d + 1, ld2), 'and stops when you leave it');

  // Skip ahead a year: the town runs on, then the archive opens.
  const sd = await ev(() => ST.T.day);
  await act('skip2', '1');
  await pg.waitForFunction(() => !ST.APP.V.busy && ST.APP.V.screen === 'paper', null, { timeout: 120000 });
  ok(await ev((d) => ST.T.day >= d + 365 && ST.APP.V.pr === 'all' && ST.APP.V.away && JSON.parse(Native.files.town).day === ST.T.day, sd), 'Skip a year runs the town on a year, saves it and opens the archive');
  // Skip to the next big thing for someone you follow, and Stop here.
  await act('nextbig');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 120000 });
  ok(await ev(() => ST.APP.V.screen === 'event' || /Nothing big/.test(document.querySelector('#toast').textContent)), 'Skip to the next big thing stops at it');
  const sd2 = await ev(() => ST.T.day);
  await ev(() => { ST.T.follow = []; }); await act('skip2', '10'); await wait(400); await act('stopskip');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  ok(await ev((d) => ST.T.day < d + 3000 && ST.APP.V.screen === 'paper', sd2), 'Stop here ends a skip early');
  await act('wheel', 'town'); await ev(() => { ST.APP.V.away = null; });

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
  await ev(() => { for (let i = 0; i < 30; i++) ST.stepDay(); ST.APP.lapse.cur = { i: 5, d: ST.T.day, m: 4, text: 'Old news' }; ST.APP.lapse.past = [ST.APP.lapse.cur]; });
  await act('reset2', 'rewind');
  await pg.waitForFunction(() => ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(await ev((d) => ST.T.day === d, firstDay), 'Rewind goes back to the first day');
  ok(await ev(() => !ST.APP.lapse.cur && !ST.APP.lapse.past.length && !ST.APP.lapse.q.length), 'and the time-lapse forgets the old town’s headlines');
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
  await p3.goto('http://127.0.0.1:8768/index.html'); await p3.waitForTimeout(1500);
  ok(await p3.evaluate(() => ST.APP.V.screen !== 'welcome' && !!ST.T && /before it was used/.test(document.querySelector('#toast').textContent)), 'a save that won’t open: the one before it is used');
  await p3.close();
  const p4 = await br.newPage(); p4.on('pageerror', (e) => errors.push(String(e)));
  await p4.addInitScript({ content: PHONE + ';Native.files = { town: "{\\"P\\": 5, \\"x\\": \\"' + 'y'.repeat(120) + '\\"}" };' });
  await p4.goto('http://127.0.0.1:8768/index.html'); await p4.waitForTimeout(1500);
  ok(await p4.evaluate(() => ST.APP.V.screen === 'welcome' && !ST.T && /couldn’t be opened/.test(document.querySelector('#screen').innerText)), 'neither opens: the welcome screen says so, and nothing runs behind it');
  await p4.close();

  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await br.close(); srv.close();
  console.log(fails ? fails + ' problems' : 'All app checks passed.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
