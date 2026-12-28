// The monkey (PLAN-REAL S0.7-C, Y87): random taps cannot break the app.
//   node tests/monkey.js                   2,000 random steps with seed 1 (about 4 minutes; needs Playwright)
//   node tests/monkey.js --seed 41         another seed: its own steps, always the same ones for the same seed
//   node tests/monkey.js --steps 500       a shorter run
//   node tests/monkey.js --from-old        starts from the build 14 save (tests/old-save-build14.json.gz) instead
//   node tests/monkey.js --replay "<taps>" replays taps, as the crash diary's Send text lists them after "Taps before it:"
//                                          ("town wheel paper > paper go catch > ..."), from the fixed town
//   node tests/monkey.js --self-test       plants a fault (an action that throws after three given taps) and checks that
//                                          seed 1 finds it and cuts the steps down to exactly those three taps
// The app runs in a real browser (Chromium, 390x844) with a stand-in for the phone (window.Native, recording calls), the
// same set-up as tests/app.js. It starts from a fixed town: seed 7 founded once through tests/found.js and kept in
// tests/.monkey/seed7.json (gitignored), so each run starts in seconds. The steps are chosen by the monkey's own dice (a
// small generator here, seeded by --seed; never the town's dice, never Math.random): tap a button on screen (more often the
// tab bar, an open sheet and pushed pages), swipe a card (Meet the town, Catch up), drag a sheet down, skip a day or a
// week, Rewind, flip a setting (Roger, Less motion, left-handed, text size, buzzes), leave the app and come back, or close
// and reopen it. Each step is kept as [screen, act, arg], the crash diary's form.
// After every step: no page error, at most 3 live Rogers, no "undefined", "NaN" or "[object" on the screen, the screen not
// empty, the tab bar shown on the five main screens and hidden on pushed pages. Every 200 steps: the laws (src/laws.js) on
// the live town, and the town saved and reopened goes the same 7 days as one left running (on copies; the live town is
// never touched). On a failure the steps are cut down (ddmin), each try replayed from the fixed town, to the shortest list
// that still fails, printed in words with the replay command. A replayed step whose button is not on screen is skipped.
// Tests only: nothing here is in the app. The night shift (.github/workflows/night.yml) runs seeds 1 to 3.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src'), CACHE = path.join(__dirname, '.monkey');
const ARGV = process.argv.slice(2), opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const SELF = ARGV.includes('--self-test'), OLD = ARGV.includes('--from-old'), REPLAY = opt('--replay', null);
const SEED = +opt('--seed', 1), STEPS = +opt('--steps', SELF ? 600 : 2000), PORT = +opt('--port', process.env.PORT || 8781);
const SHRINK_MS = +opt('--shrink-minutes', 15) * 60000;
const VW = 390, VH = 844;

// ---------- the fixed town ----------
function fixedTown() {
  if (OLD) {
    const str = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build14.json.gz'))).toString(), o = JSON.parse(str);
    return { str: str, first: '', key: '' , label: 'the build 14 save (' + (o.name || 'a town') + ')' };
  }
  const file = path.join(CACHE, 'seed7.json');
  let str = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  // The cache belongs to this version of the simulation: a town founded by older rules is founded again.
  ['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'].forEach((f) => require('../src/' + f + '.js'));
  const ST = global.ST;
  if (str) { try { const o = JSON.parse(str); if (o.sim !== ST.SIM) str = null; } catch (e) { str = null; } }
  if (!str) {
    const F = require('./found.js'); F.found(7); str = ST.packLight();
    fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, str);
  }
  const o = JSON.parse(str);
  return { str: str, first: str, key: o.seed + ':' + o.start, label: 'seed 7' };
}

// ---------- the monkey's own dice (never the town's, never Math.random) ----------
function dice(seed) {
  let s = (seed * 2654435761 + 12345) >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------- the page ----------
let TOWN = null;
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/__town' || u === '/__first') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(u === '/__town' ? TOWN.str : TOWN.first); return; }
  const f = path.join(SRC, u.replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(SRC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
});
// The phone's side: the town in localStorage (so it survives a reload), the day you arrived from the test server, every
// other bridge call recorded and answered as the phone would.
const phone = (key) => `(() => {
  const L = localStorage, get = (u) => { try { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 ? x.responseText : ''; } catch (e) { return ''; } };
  if (!L.getItem('mk.on')) {
    L.setItem('mk.on', '1');
    L.setItem('smalltown.settings', JSON.stringify(${key ? `{ first: ${JSON.stringify(key)} }` : '{}'}));
    const o = JSON.parse(get('/__town')); o.app = { rt: Date.now(), seen: null }; L.setItem('mk.town', JSON.stringify(o));
  }
  const mem = { first: null, keep: {}, tools: {}, out: '', inc: '' }, rec = (n) => { (window.__calls = window.__calls || []).push(n); };
  window.Native = {
    save(j) { rec('save'); try { if (!j) L.removeItem('mk.town'); else L.setItem('mk.town', j); return 'ok'; } catch (e) { return 'fail'; } },
    load() { return L.getItem('mk.town') || ''; }, loadBackup() { return ''; }, stash() { rec('stash'); }, stashNewest() { rec('stashNewest'); },
    saveFirst(j) { mem.first = j; return 'ok'; }, loadFirst() { return mem.first || get('/__first'); },
    schedule(j) { rec('schedule'); JSON.parse(j); }, askNotif() { rec('askNotif'); }, notifAllowed() { return 'true'; }, openNotifSettings() { rec('openNotifSettings'); },
    testAlert() { rec('testAlert'); }, share(t) { rec('share'); }, haptic(k) { rec('haptic'); }, bars() {}, keepAwake() {}, fontScale() { return '1'; },
    keepPut(n, j) { mem.keep[n] = j; return 'ok'; }, keepGet(n) { return mem.keep[n] || ''; }, keepDel(n) { delete mem.keep[n]; }, keepList() { return JSON.stringify(Object.keys(mem.keep)); },
    saveFile(t, j) { rec('saveFile'); mem.out = j; setTimeout(() => ST.APP.fileDone && ST.APP.fileDone('saved'), 0); },
    openFile() { rec('openFile'); mem.inc = ''; setTimeout(() => ST.APP.fileIn && ST.APP.fileIn(), 0); }, takeFile() { const s = mem.inc; mem.inc = ''; return s; },
    widgetCount() { return '0'; }, widget() { rec('widget'); }, takeOpen() { return ''; },
    toolPut(n, s) { mem.tools[n] = s; return 'ok'; }, toolGet(n) { return mem.tools[n] || ''; }, toolDel(n) { delete mem.tools[n]; }, toolList() { return JSON.stringify(Object.keys(mem.tools)); },
    toolBusy() {}, diaryJava() { return ''; }, diaryClear() {}, device() { return 'monkey'; }, charging() { return '0'; }, shareBottle() { rec('shareBottle'); return 'ok'; }
  };
  window.__hidden = false; Object.defineProperty(document, 'hidden', { get: () => window.__hidden, configurable: true });
})();`;

// The planted fault for --self-test: the tab bar throws on Map after News and then People were tapped (in that order,
// with anything between). It is put in by the test page after each load, never by the app.
const SEQ = [['wheel', 'paper'], ['wheel', 'people'], ['wheel', 'map']];
const PLANT = (seq) => { const A = ST.APP, f = A.ACT.wheel; let k = 0; A.ACT.wheel = (a, el) => { if (seq[k][0] === 'wheel' && String(a) === seq[k][1]) k++; if (k === seq.length) { k = 0; throw new Error('planted fault'); } return f(a, el); }; };

// Acts the monkey never taps: they leave the fixed town for another one (a new town, a kept town, a file, a code),
// and the town can't come back from them within the run.
const LEAVE = { newtown2: 1, startnew: 1, found: 1, namego: 1, codego: 1, keepnew2: 1, towngo2: 1, fileopen2: 1 };
// Slow acts (skipping years, until something big, What if, the health check, the twin check): tapped, but seldom.
const SLOW = { skip2: 1, nextbig: 1, lapsego: 1, whatif2: 1, whatifnew: 1, hcgo: 1, twingo: 1 };
const SETS = [['rogerset', null, 'Roger on or off'], ['calmset', null, 'Less motion'], ['lefty', null, 'Left-handed'], ['textsize', '1.3', 'Text size Larger'], ['textsize', '0', 'Text size Phone'], ['buzzset', null, 'Buzzes']];
const WORD = { '~swipe': (a) => 'swipe a card ' + a, '~drag': () => 'drag the sheet down', '~hide': () => 'leave the app and come back', '~reload': () => 'close and reopen the app',
  '!skipd': (a) => (a === '7' ? 'Skip a week' : 'Skip a day'), '!reset2': () => 'Rewind', '!rogerset': () => 'Roger on or off', '!calmset': () => 'Less motion', '!lefty': () => 'Left-handed',
  '!textsize': (a) => 'Text size ' + a, '!buzzset': () => 'Buzzes' };
const words = (st) => st.w || (WORD[st.s[1]] ? WORD[st.s[1]](st.s[2]) : st.s[1] + (st.s[2] != null ? ' ' + st.s[2] : ''));
const tapText = (s) => s.map((x) => x.s[0] + ' ' + x.s[1] + (x.s[2] != null ? ' ' + x.s[2] : '')).join(' > ');

// One browser page on the fixed town. Returns { pg, ctx, errs }.
async function openPage(br, plant) {
  const ctx = await br.newContext({ viewport: { width: VW, height: VH } }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push('page error: ' + String(e && e.message || e).split('\n')[0]));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('error: ' + m.text().split('\n')[0]); });
  await pg.addInitScript(phone(TOWN.key));
  await pg.goto('http://127.0.0.1:' + PORT + '/index.html');
  await ready(pg, plant);
  return { pg: pg, ctx: ctx, errs: errs };
}
async function ready(pg, plant) {
  await pg.waitForFunction(() => window.ST && ST.APP && ST.T && !ST.APP.V.busy, null, { timeout: 90000 });
  if (plant) await pg.evaluate(`(${PLANT})(${JSON.stringify(SEQ)})`);
}
async function settle(pg) {
  // Most taps draw at once; a skip, Rewind or a long job holds V.busy until it ends.
  if (await pg.evaluate(() => !!ST.APP.V.busy)) await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 120000, polling: 50 });
  await pg.waitForTimeout(25);
}
// The buttons on screen: in an open sheet only the sheet's; otherwise the screen's and the tab bar's.
const BUTTONS = () => {
  const sh = document.querySelector('#sheet'), open = sh && !sh.hidden;
  const roots = open ? [sh] : [document.querySelector('#screen'), document.querySelector('#tabbar')];
  const out = [];
  roots.forEach((root) => {
    if (!root) return;
    root.querySelectorAll('[data-act]').forEach((el) => {
      if (el.closest('[hidden]')) return;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') return;
      const t = (el.getAttribute('aria-label') || el.innerText || '').trim().split('\n')[0].slice(0, 30);
      out.push([el.dataset.act, el.dataset.arg == null ? null : String(el.dataset.arg), root.id, t]);
    });
  });
  return { screen: ST.APP.V.screen, open: !!open, list: out, cards: document.querySelectorAll('#screen .pcard:not(.flying)').length };
};
// A tap on the n-th button with that act and arg, if it is still on screen.
const TAP = ([act, arg, n]) => {
  const sh = document.querySelector('#sheet'), open = sh && !sh.hidden;
  const roots = open ? [sh] : [document.querySelector('#screen'), document.querySelector('#tabbar')];
  let k = 0;
  for (const root of roots) {
    if (!root) continue;
    for (const el of root.querySelectorAll('[data-act]')) {
      if (el.dataset.act !== act || (el.dataset.arg == null ? null : String(el.dataset.arg)) !== arg || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      if (k++ === n) { if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; }
    }
  }
  return false;
};
// An act from a button that is not on the page (as tests/app.js does): skip, Rewind, the settings.
const PRESS = ([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); };
// What must hold after every step.
const LOOKS = () => {
  const sc = document.querySelector('#screen'), tb = document.querySelector('#tabbar'), V = ST.APP.V, txt = sc ? sc.innerText : '';
  const MAIN = { town: 1, people: 1, map: 1, paper: 1, more: 1 }, bad = [];
  const m = /undefined|NaN|\[object/.exec(txt);
  if (m) { const i = m.index; bad.push('the screen shows "' + m[0] + '": …' + txt.slice(Math.max(0, i - 40), i + 30).replace(/\s+/g, ' ') + '…'); }
  if (!sc || !sc.innerHTML.trim() || !txt.trim()) bad.push('the screen is empty');
  const frogs = window.Frog ? Frog.count() : 0; if (frogs > 3) bad.push(frogs + ' live Rogers at once (at most 3)');
  if (ST.T && !V.busy) {
    if (MAIN[V.screen] && tb.hidden) bad.push('no tab bar on the main screen ' + V.screen);
    if (!MAIN[V.screen] && !tb.hidden) bad.push('the tab bar shows on the pushed page ' + V.screen);
  }
  return { screen: V.screen, bad: bad };
};
// Every 200 steps: the laws on the live town, and saved-and-reopened against left running for 7 days, on copies.
const DEEP = () => {
  const bad = []; if (!ST.T) return bad;
  if (ST.lawCheck) ST.lawLines(ST.lawCheck(ST.T)).slice(0, 3).forEach((l) => bad.push(l));
  const real = ST.T, realC = ST.C, coarse = ST.coarse;
  try {
    ST.coarse = false;
    const s = ST.pack();
    ST.unpack(s); for (let i = 0; i < 7; i++) ST.stepDay(); const a = ST.pack();
    ST.unpack(s); for (let i = 0; i < 3; i++) ST.stepDay(); ST.unpack(ST.pack()); for (let i = 0; i < 4; i++) ST.stepDay(); const b = ST.pack();
    if (a !== b) bad.push('the town saved and reopened went differently over 7 days from the town left running');
  } catch (e) { bad.push('saving and reopening threw: ' + e.message); } finally { ST.T = real; ST.C = realC; ST.coarse = coarse; }
  return bad;
};

// One step on the page. st.s = [screen, act, arg]; st.n = which of the matching buttons. Returns false if skipped.
async function doStep(P, st) {
  const pg = P.pg, act = st.s[1], arg = st.s[2];
  if (act === '~reload') { await pg.reload(); await ready(pg, P.plant); return true; }
  if (act === '~hide') {
    await pg.evaluate(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
    await pg.waitForTimeout(30);
    await pg.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
    return true;
  }
  if (act === '~swipe') {
    const b = await pg.locator('#screen .pcard[data-d="0"]:not(.flying)').first().boundingBox().catch(() => null);
    if (!b) return false;
    const x0 = b.x + b.width / 2, y0 = b.y + b.height / 2, dx = arg === 'left' ? -1 : arg === 'right' ? 1 : 0, dy = arg === 'up' ? -1 : 0;
    await pg.mouse.move(x0, y0); await pg.mouse.down();
    for (let i = 1; i <= 8; i++) { await pg.mouse.move(x0 + dx * i * 24, y0 + dy * i * 24 + i); await pg.waitForTimeout(12); }
    await pg.mouse.up(); await pg.waitForTimeout(350);
    return true;
  }
  if (act === '~drag') {
    const b = await pg.locator('#sheet:not([hidden]) .stop').first().boundingBox().catch(() => null);
    if (!b) return false;
    const x0 = b.x + 30, y0 = b.y + b.height / 2;
    await pg.mouse.move(x0, y0); await pg.mouse.down();
    for (let i = 1; i <= 8; i++) { await pg.mouse.move(x0, y0 + i * 30); await pg.waitForTimeout(12); }
    await pg.mouse.up(); await pg.waitForTimeout(300);
    return true;
  }
  if (act[0] === '!') { await pg.evaluate(PRESS, [act.slice(1), arg]); return true; }
  return pg.evaluate(TAP, [act, arg, st.n || 0]);
}

// Plays the steps on a fresh page. Returns { fail: null | { at, what }, done }.
// deep: run the 200-step check every 200 steps (and once at the end when endDeep).
async function play(br, steps, o) {
  o = o || {};
  const P = await openPage(br, o.plant); P.plant = o.plant;
  let fail = null;
  try {
    for (let i = 0; i < steps.length && !fail; i++) {
      try { await doStep(P, steps[i]); await settle(P.pg); } catch (e) { fail = { at: i, what: 'the step threw: ' + String(e.message).split('\n')[0] }; break; }
      if (P.errs.length) { fail = { at: i, what: P.errs[0] }; break; }
      const l = await P.pg.evaluate(LOOKS); if (l.bad.length) { fail = { at: i, what: l.bad[0] + ' (on ' + l.screen + ')' }; break; }
      if (o.deep && (i + 1) % 200 === 0) { const d = await P.pg.evaluate(DEEP); if (d.length) { fail = { at: i, what: d[0], deep: 1 }; break; } }
    }
    if (!fail && o.endDeep) { const d = await P.pg.evaluate(DEEP); if (d.length) fail = { at: steps.length - 1, what: d[0], deep: 1 }; }
  } finally { await P.ctx.close(); }
  return { fail: fail };
}

// The monkey's walk: chooses each step from what is on screen, with its own dice.
async function walk(br, seed, n, plant, onStep) {
  const r = dice(seed), P = await openPage(br, plant); P.plant = plant;
  const steps = []; let fail = null;
  const pickW = (items) => { let t = 0; items.forEach((x) => { t += x.w; }); let v = r() * t; for (const x of items) { v -= x.w; if (v < 0) return x; } return items[items.length - 1]; };
  try {
    for (let i = 0; i < n; i++) {
      const b = await P.pg.evaluate(BUTTONS), sc = b.screen, main = { town: 1, people: 1, map: 1, paper: 1, more: 1 }[sc];
      const kinds = [{ k: 'tap', w: 72 }, { k: 'swipe', w: b.cards ? 10 : 0 }, { k: 'drag', w: b.open ? 4 : 0 }, { k: 'skip', w: 3 }, { k: 'rewind', w: 0.4 },
        { k: 'set', w: 3 }, { k: 'hide', w: 2.5 }, { k: 'reload', w: 0.6 }];
      const k = pickW(kinds).k; let st;
      if (k === 'tap') {
        const items = []; const seen = {};
        b.list.forEach((x) => {
          const [act, arg, root, t] = x; if (LEAVE[act] || (act === 'reset2' && arg !== 'rewind')) return;
          const id = act + '|' + arg, nth = seen[id] || 0; seen[id] = nth + 1;
          const w = SLOW[act] ? 0.15 : root === 'tabbar' ? 4 : root === 'sheet' ? 3 : !main ? 2 : 1;
          items.push({ w: w, s: [sc, act, arg], n: nth, t: t });
        });
        if (!items.length) { st = { s: [sc, '~hide', null] }; } else { const x = pickW(items); st = { s: x.s, n: x.n, w: x.t ? x.t + ' (' + x.s[1] + ')' : null }; }
      } else if (k === 'swipe') st = { s: [sc, '~swipe', ['left', 'right', 'up'][Math.floor(r() * 3)]] };
      else if (k === 'drag') st = { s: [sc, '~drag', null] };
      else if (k === 'skip') st = { s: [sc, '!skipd', r() < 0.7 ? '1' : '7'] };
      else if (k === 'rewind') st = { s: [sc, '!reset2', 'rewind'] };
      else if (k === 'set') { const x = SETS[Math.floor(r() * SETS.length)]; st = { s: [sc, '!' + x[0], x[1]] }; }
      else st = { s: [sc, k === 'hide' ? '~hide' : '~reload', null] };
      steps.push(st);
      try { await doStep(P, st); await settle(P.pg); } catch (e) { fail = { at: i, what: 'the step threw: ' + String(e.message).split('\n')[0] }; break; }
      if (P.errs.length) { fail = { at: i, what: P.errs[0] }; break; }
      const l = await P.pg.evaluate(LOOKS); if (l.bad.length) { fail = { at: i, what: l.bad[0] + ' (on ' + l.screen + ')' }; break; }
      if ((i + 1) % 200 === 0) { const d = await P.pg.evaluate(DEEP); if (d.length) { fail = { at: i, what: d[0], deep: 1 }; break; } }
      if (onStep) onStep(i + 1);
    }
  } finally { await P.ctx.close(); }
  return { steps: steps, fail: fail };
}

// Delta debugging (ddmin): the shortest list of steps that still fails, each try replayed from the fixed town.
async function ddmin(br, steps, fails, deadline) {
  let c = steps.slice(), n = 2, tries = 0;
  while (c.length >= 2 && Date.now() < deadline) {
    const size = Math.ceil(c.length / n), parts = [];
    for (let i = 0; i < c.length; i += size) parts.push(c.slice(i, i + size));
    let cut = false;
    for (let i = 0; i < parts.length && !cut; i++) { tries++; if (await fails(parts[i])) { c = parts[i]; n = 2; cut = true; } }
    for (let i = 0; i < parts.length && !cut && n > 2; i++) { const rest = [].concat(...parts.filter((_, j) => j !== i)); tries++; if (await fails(rest)) { c = rest; n = Math.max(n - 1, 2); cut = true; } }
    if (!cut) { if (n >= c.length) break; n = Math.min(c.length, n * 2); }
  }
  return { steps: c, tries: tries, done: Date.now() < deadline };
}

const num = (n) => n.toLocaleString('en-US');
async function shrinkAndSay(br, label, seed, res, plant) {
  const upto = res.steps.slice(0, res.fail.at + 1);
  console.log('FAIL Monkey seed ' + seed + ' broke at step ' + num(res.fail.at + 1) + ' on ' + label + ': ' + res.fail.what);
  const same = (f) => !!f && (res.fail.deep ? !!f.deep : !f.deep);
  const fails = async (s) => same((await play(br, s, { plant: plant, deep: false, endDeep: !!res.fail.deep })).fail);
  const t0 = Date.now(), m = await ddmin(br, upto, fails, t0 + SHRINK_MS);
  console.log('Shortest way (' + m.steps.length + (m.steps.length === 1 ? ' tap' : ' taps') + ', ' + m.tries + ' tries, ' + Math.round((Date.now() - t0) / 1000) + ' s' + (m.done ? '' : ', stopped early') + '): ' + m.steps.map(words).join(', '));
  console.log('Replay: node tests/monkey.js' + (OLD ? ' --from-old' : '') + ' --replay "' + tapText(m.steps) + '"');
  return m.steps;
}

// "town wheel paper > paper go catch": the crash diary's taps, or the monkey's own replay line.
function parseTaps(s) {
  s = String(s).replace(/^.*Taps before it:\s*/s, '').trim();
  return s.split(/\s*>\s*/).filter(Boolean).map((t) => { const m = /^(\S+)\s+(\S+)(?:\s+(.+))?$/.exec(t.trim()); return m ? { s: [m[1], m[2], m[3] == null ? null : m[3]] } : null; }).filter(Boolean);
}

(async () => {
  TOWN = fixedTown();
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
  const br = await chromium.launch(); let bad = 0;
  try {
    if (REPLAY) {
      const steps = parseTaps(REPLAY);
      console.log('Replaying ' + steps.length + ' steps on ' + TOWN.label + ': ' + steps.map(words).join(', '));
      const r = await play(br, steps, { deep: false, endDeep: true });
      if (r.fail) { bad++; console.log('FAIL broke at step ' + (r.fail.at + 1) + ' (' + words(steps[r.fail.at]) + '): ' + r.fail.what); }
      else console.log('Replayed cleanly: nothing broke.');
    } else if (SELF) {
      const t0 = Date.now(), res = await walk(br, 1, STEPS, true);
      const no = (m) => { bad++; console.log('FAIL monkey.js --self-test: ' + m); };
      if (!res.fail || !/planted fault/.test(res.fail.what)) no('seed 1 did not find the planted fault in ' + STEPS + ' steps' + (res.fail ? ' (it found: ' + res.fail.what + ')' : ''));
      else {
        const min = await shrinkAndSay(br, TOWN.label + ' (with a planted fault)', 1, res, true);
        const got = min.map((x) => x.s[1] + ' ' + x.s[2]).join(','), want = SEQ.map((x) => x.join(' ')).join(',');
        if (got !== want) no('the planted fault was cut to ' + min.length + ' steps (' + got + '), not to the three taps ' + want);
        else console.log('monkey.js --self-test: seed 1 found the planted fault at step ' + (res.fail.at + 1) + ' and cut it to its 3 taps (' + Math.round((Date.now() - t0) / 1000) + ' s).');
      }
    } else {
      const t0 = Date.now();
      const res = await walk(br, SEED, STEPS, false, (i) => { if (i % 500 === 0) console.log('  ' + num(i) + ' steps, ' + Math.round((Date.now() - t0) / 1000) + ' s'); });
      if (res.fail) { bad++; await shrinkAndSay(br, TOWN.label, SEED, res, false); }
      else console.log('Monkey seed ' + SEED + ': ' + num(STEPS) + ' random steps on ' + TOWN.label + ', nothing broke (' + Math.round((Date.now() - t0) / 1000) + ' s).');
    }
  } catch (e) { bad++; console.log('FAIL monkey.js itself broke: ' + e.message); }
  finally { await br.close(); srv.close(); }
  if (bad) process.exitCode = 1;
})();
