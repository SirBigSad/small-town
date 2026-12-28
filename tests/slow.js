// Speed on a cheap phone (PLAN-REAL S1.3-C, Y84). The app in Chromium at 390x844 with the CPU slowed six times
// (CDP Emulation.setCPUThrottlingRate), the way a cheap phone runs it. It times:
//   start-up to the first draw of Today (a saved seed 7 opening), each of the five tabs, People with 400 rows (the
//   first screen; the rest is drawn as you scroll), Catch up, 20 swipes in Meet the town (the longest frame), the clock
//   at a month a minute, and memory after an hour's worth of play at the fastest speed (performance.memory and the
//   CDP heap); with --found also founding a town on the page.
// Budgets (PLAN 1.7.4): start-up 4 s, a tab 300 ms, People's first screen 150 ms, Catch up 300 ms, a swipe 16 ms a
// frame. Warnings only: it prints its table and WARN lines and exits 0 unless the page itself fails (an error, or a
// screen that never comes). The night shift runs it; CI never waits for it.
//   node tests/slow.js [--rate 6] [--minutes 3] [--found] [--port 8783]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src'), CACHE = path.join(__dirname, '.monkey');
const ARGV = process.argv.slice(2), opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const RATE = +opt('--rate', 6), MINUTES = +opt('--minutes', 3), FOUND = ARGV.includes('--found'), PORT = +opt('--port', process.env.PORT || 8783);
const BUDGET = { start: 4000, tab: 300, people: 150, catch: 300, frame: 16 };

// The town: seed 7 as founded, kept beside the monkey's (tests/.monkey/seed7.json, gitignored) for this version.
function town() {
  const file = path.join(CACHE, 'seed7.json');
  ['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'].forEach((f) => require('../src/' + f + '.js'));
  const ST = global.ST;
  let str = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (str) { try { if (JSON.parse(str).sim !== ST.SIM) str = null; } catch (e) { str = null; } }
  if (!str) { require('./found.js').found(7); str = ST.packLight(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, str); }
  return str;
}
const TOWN = town();
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/__town') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(TOWN); return; }
  const f = path.join(SRC, u.replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(SRC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
});
// A desktop browser keeps the town in localStorage: put seed 7 there before the app starts, and note the first frame
// on which Today is drawn.
const INIT = `(() => {
  if (!localStorage.getItem('slow.on')) {
    localStorage.setItem('slow.on', '1');
    const x = new XMLHttpRequest(); x.open('GET', '/__town', false); x.send();
    const o = JSON.parse(x.responseText); o.app = { rt: Date.now(), seen: null };
    localStorage.setItem('smalltown.town', JSON.stringify(o));
    localStorage.setItem('smalltown.settings', JSON.stringify({ news: 'none', tips: { all: 1 }, decks: {} }));
  }
  window.__first = 0;
  const look = () => { if (window.ST && ST.APP && ST.APP.V.screen === 'town' && !ST.APP.V.busy && document.querySelector('#screen .clockrow')) { window.__first = performance.now(); return; } requestAnimationFrame(look); };
  requestAnimationFrame(look);
})();`;

const rows = [], warns = [];
const row = (what, ms, budget) => { rows.push([what, ms, budget]); if (budget && ms > budget) warns.push(what + ': ' + Math.round(ms) + ' ms (budget ' + budget + ' ms)'); };
(async () => {
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
  const br = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const pg = await br.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e)));
  const cdp = await pg.context().newCDPSession(pg);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await pg.addInitScript(INIT);
  const ev = (f, a) => pg.evaluate(f, a);
  // One action, timed from the tap to the next frame painted.
  const timed = (a, b) => ev(([a, b]) => new Promise((res) => {
    const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el);
    const t0 = performance.now(); el.click(); el.remove(); requestAnimationFrame(() => setTimeout(() => res(performance.now() - t0), 0));
  }), [a, b]);
  try {
    console.log('Speed on a cheap phone: CPU ' + RATE + ' times slower, 390x844, seed 7.');
    await pg.goto('http://127.0.0.1:' + PORT + '/index.html');
    await pg.waitForFunction(() => window.__first > 0, null, { timeout: 180000, polling: 200 });
    row('Start-up to Today', await ev(() => window.__first), BUDGET.start);
    await ev(() => { ST.APP.S.paused = true; });
    // Each tab twice: the first time, and again once its parts are warm.
    for (const t of ['people', 'map', 'paper', 'more', 'town']) { const a = await timed('wheel', t); const b = await timed('wheel', t); row('Tab ' + t + ' (first, again)', Math.max(a, b), BUDGET.tab); rows[rows.length - 1].push(Math.round(a) + ', ' + Math.round(b)); }
    // People with 400 rows: the first screen.
    await timed('wheel', 'people');
    const pp = await ev(() => new Promise((res) => { ST.APP.V.pcap = 400; const t0 = performance.now(); ST.APP.redraw(); requestAnimationFrame(() => setTimeout(() => res({ ms: performance.now() - t0, n: document.querySelectorAll('#screen .row').length }), 0)); }));
    row('People, 400 rows, first screen (' + pp.n + ' rows drawn)', pp.ms, BUDGET.people);
    const sc = await ev(() => new Promise((res) => { const s = document.querySelector('#screen'), t0 = performance.now(); let k = 0; const go = () => { s.scrollTop = s.scrollHeight; if (++k < 30) setTimeout(go, 60); else res({ ms: performance.now() - t0, n: document.querySelectorAll('#screen .row').length }); }; go(); }));
    row('People, scrolled to the bottom (' + sc.n + ' rows)', sc.ms, 0);
    // Catch up.
    await timed('wheel', 'town');
    row('Catch up', await timed('wheel', 'catch'), BUDGET.catch);
    await timed('wheel', 'town');
    // Meet the town: 20 swipes, the frames in between.
    await timed('meet', 'top');
    const dk = await ev(() => new Promise((res) => {
      let last = performance.now(), worst = 0, n = 0, sum = 0, k = 0, on = true;
      const f = (t) => { const d = t - last; last = t; if (d > 0) { worst = Math.max(worst, d); sum += d; n++; } if (on) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      const swipe = () => { if (k++ >= 20 || ST.APP.V.screen !== 'deck') { on = false; res({ worst: worst, avg: n ? sum / n : 0, swipes: k - 1 }); return; } ST.APP.ACT.deck('next'); setTimeout(swipe, 350); };
      swipe();
    }));
    row('Meet the town, ' + dk.swipes + ' swipes: longest frame (average ' + Math.round(dk.avg) + ' ms)', dk.worst, BUDGET.frame);
    await timed('wheel', 'town');
    // The clock at a month a minute, as it runs on the phone: the speed log's own numbers.
    await ev(() => { ST.APP.S.paused = false; ST.APP.S.speed = 43200; ST.APP.SP.t0 = Date.now(); ST.APP.SP.ticks = 0; ST.APP.SP.ms = 0; ST.APP.SP.days = 0; });
    const d0 = await ev(() => ST.T.day), t0 = Date.now();
    await pg.waitForTimeout(MINUTES * 60000 + 4000);
    const run = await ev(() => ({ day: ST.T.day, log: ST.APP.TOOLS.speedLog().slice(-60), tip: ST.APP.S.slowTip }));
    const msDay = run.log.filter((x) => x.msDay != null), lag = run.log.length ? run.log.reduce((s, x) => s + x.lag, 0) / run.log.length : 0;
    row('A month a minute, ' + MINUTES + ' min: ' + (run.day - d0) + ' town days (' + Math.round((run.day - d0) / ((Date.now() - t0) / 60000)) + ' a minute, 30 wanted)', msDay.length ? msDay.reduce((s, x) => s + x.msDay, 0) / msDay.length : 0, 0);
    rows[rows.length - 1].push('ms a town day; behind ' + Math.round(lag * 100) + '%' + (run.tip === 1 ? ', the slow tip came' : ''));
    if (lag > 0.2) warns.push('the clock fell behind at a month a minute: ' + Math.round(lag * 100) + '%');
    // The rest of an hour's play (60 town months) straight through, then memory.
    await ev(() => { ST.APP.S.paused = true; });
    const want = d0 + 60 * 30;
    while (await ev(() => ST.T.day) < want) await ev((w) => { const t = Date.now(); while (ST.T.day < w && Date.now() - t < 2000) ST.stepDay(); }, want);
    await ev(() => { ST.APP.redraw(); });
    try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) { /* older Chromium */ }
    const mem = await ev(() => (performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : null));
    const heap = await cdp.send('Runtime.getHeapUsage').catch(() => null);
    row('Memory after an hour of play (5 town years): JS heap', mem ? mem.used / 1048576 : 0, 0);
    rows[rows.length - 1].push('MB' + (heap ? ', CDP heap ' + Math.round(heap.usedSize / 1048576) + ' of ' + Math.round(heap.totalSize / 1048576) + ' MB' : ''));
    if (FOUND) {
      await ev(() => { localStorage.clear(); });
      const f0 = Date.now();
      await ev(() => { ST.APP.ACT.startnew('start'); });
      await pg.waitForSelector('#tname', { timeout: 30000 }); await pg.fill('#tname', 'Slow Creek'); await pg.click('[data-act="found"]');
      await pg.waitForFunction(() => ST.APP.V.screen === 'hello' && !ST.APP.V.busy, null, { timeout: 1800000, polling: 1000 });
      row('Founding a town on the page', Date.now() - f0, 0);
    }
  } catch (e) { errors.push('slow.js stopped: ' + (e && e.message || e)); }
  console.log('');
  rows.forEach((r) => console.log((r[2] && r[1] > r[2] ? 'WARN ' : '     ') + r[0] + ': ' + (Math.round(r[1] * 10) / 10) + (r[3] ? ' ' + r[3] : / Memory|month a minute/.test(r[0]) ? '' : ' ms') + (r[2] ? '  (budget ' + r[2] + ' ms)' : '')));
  console.log('');
  if (warns.length) console.log(warns.length + (warns.length === 1 ? ' warning' : ' warnings') + ' (warnings only, nothing blocks): ' + warns.join('; '));
  else console.log('Every budget met.');
  if (errors.length) console.log('FAIL page errors: ' + errors.slice(0, 5).join(' | '));
  await br.close(); srv.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
