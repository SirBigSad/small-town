// The 200-year run (PLAN-REAL S0.6-B, Y72) with the list count (Y73): finds what only breaks after a century.
//   node tests/long.js                       seeds 3, 7 and 11, 200 years each (about 10 minutes a seed)
//   node tests/long.js --quick               seed 7, 50 years: the local check after a simulation change
//   node tests/long.js --seeds 7 --years 80  any seeds, any length
//   node tests/long.js --all                 notes every stop and goes on (to measure them all in one run)
//   node tests/long.js --self-test           checks the checks on made-up towns, the year tables and the old saves' lists (check.js)
// Founds each seed through tests/found.js on many.js's start day, plays day by day (ST.coarse = false) and every 5 years
// writes a line to tests/long-out/seed-N.tsv (gitignored). Every 5 years: the list walk against tests/lists.json, the laws
// (src/laws.js) and ST.audit. Every 25 years: saved and reopened goes like left running for 30 days, and the main screens
// drawn by tests/drawall.js. Every year (S0.7-A, Y76): the ledger (tests/ledger.js) balances to the dollar, its totals per
// why go to tests/long-out/money-N.tsv, and savings, shop cash and the budget are neither flat 30 years nor run away, and
// no shop's prices stand still 30 years. Stops at the first sign of trouble with the year and the cause (exit 1). Never in build.yml:
// run on purpose and by the night shift. Tests only: nothing here is in the app, and it never changes a town's dice.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const args = process.argv.slice(2), has = (a) => args.includes(a), arg = (a, d) => { const i = args.indexOf(a); return i >= 0 && args[i + 1] != null ? args[i + 1] : d; };
const LISTS = path.join(__dirname, 'lists.json'), OUT = path.join(__dirname, 'long-out');
const YR = 365, CI = !!process.env.CI;

// ---------- the list walk (Y73) ----------
// Every list in a saved town by path: arrays as [] and maps whose keys are all numbers (ids, years) as {}; other objects
// are walked by key. For each path: items n, JSON bytes b, instances, the biggest instance, the same counted inside living
// people only (nL, bL; for paths under T.P[]) and the 5 biggest holders (the top-level owner, e.g. a person).
// Maps keyed by a name rather than an id (S3-A: T.fam, by birth surname) are walked as maps too.
const NAMEKEYED = { 'T.fam': 1, 'T.spots': 1, 'T.recs': 1 };
const isMap = (o) => { const k = Object.keys(o); if (!k.length) return false; for (let i = 0; i < k.length; i++) if (!/^-?\d+$/.test(k[i])) return false; return true; };
function walkLists(T, opts) {
  opts = opts || {};
  const out = {}, liveSet = {}; (T.live || []).forEach((id) => { liveSet[id] = 1; });
  const add = (path, o, len, owner, live) => {
    let r = out[path]; if (!r) r = out[path] = { n: 0, b: 0, inst: 0, max: 0, nL: 0, bL: 0, top: [] };
    const b = opts.noBytes ? 0 : JSON.stringify(o).length;
    r.n += len; r.b += b; r.inst++; if (len > r.max) r.max = len; if (live) { r.nL += len; r.bL += b; }
    if (owner != null && len > 0) { const t = r.top, had = t.find((x) => x[1] === owner); if (had) { if (len > had[0]) { had[0] = len; t.sort((a, c) => c[0] - a[0]); } } else if (t.length < 5 || len > t[t.length - 1][0]) { t.push([len, owner]); t.sort((a, c) => c[0] - a[0]); if (t.length > 5) t.pop(); } }
  };
  const walk = (o, p, owner, live) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) {
      const q = p + '[]'; add(q, o, o.length, owner, live);
      const top = owner == null && q.indexOf('[]') === q.length - 2 && q.split('[]').length === 2;
      for (let i = 0; i < o.length; i++) walk(o[i], q, top ? q.slice(0, -2) + '[' + i + ']' : owner, top && p === 'T.P' ? !!liveSet[i] && !o[i].d && !o[i].aw : live);
    } else if (isMap(o) || (NAMEKEYED[p] && Object.keys(o).length)) {
      const q = p + '{}', k = Object.keys(o); add(q, o, k.length, owner, live);
      for (let i = 0; i < k.length; i++) walk(o[k[i]], q, owner == null && p.indexOf('[]') < 0 && p.indexOf('{}') < 0 ? q.slice(0, -2) + '{' + k[i] + '}' : owner, live);
    } else { const k = Object.keys(o); for (let i = 0; i < k.length; i++) walk(o[k[i]], p + '.' + k[i], owner, live); }
  };
  walk(T, 'T', null, true);
  return out;
}
// Fold a whole town walk into one row per path (what the series keep).
const ruleFor = (rules, p) => rules[p] || null;
// The top-level list a path sits under (T.E for T.E[].w[]), if that list is history ({ hist }).
function histParent(rules, p) {
  for (const q in rules) if (rules[q].hist != null && p !== q && p.indexOf(q) === 0 && /^[.[{]/.test(p.slice(q.length))) return q;
  return null;
}
// Least squares: slope and R^2.
function fit(xs, ys) {
  const n = xs.length; if (n < 3) return { slope: 0, r2: 0 };
  let sx = 0, sy = 0; for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; }
  const mx = sx / n, my = sy / n; let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  const slope = sxx ? sxy / sxx : 0; return { slope: slope, r2: syy ? (sxy * sxy) / (sxx * syy) : 0, mean: my };
}
const kb = (b) => (Math.abs(b) < 102.4 ? Math.round(b / 1.024) / 1000 : Math.round(b / 102.4) / 10);
// Judge the walks so far against the rules. samples: [{ y (years since arrival), live (living people), w (walkLists) }].
// Returns plain lines; each is a stop. `last` only judges the newest walk for caps, rules and new paths (the earlier ones
// were judged when they were new); the straight line and hist rates use the whole series.
function judgeLists(rules, samples, opts) {
  opts = opts || {};
  const bad = [], s = samples[samples.length - 1], names = opts.names || (() => '');
  const holders = (r) => r.top.map(([n, o]) => names(o) + ' holds ' + n).join('; ');
  // A list with `known` (a leak already found, waiting for its stage) is noted as KNOWN, never a stop.
  const note = (rule, m) => bad.push(rule.known ? 'KNOWN ' + m + ' (' + rule.known + ')' : m);
  Object.keys(s.w).forEach((p) => {
    const r = s.w[p], rule = ruleFor(rules, p);
    if (!rule) { bad.push('New list with no rule: ' + p + ' (' + kb(r.b) + ' KB)'); return; }
    if (rule.cap != null && r.max > rule.cap) note(rule, p + ' is over its cap of ' + rule.cap + ': ' + holders(r));
    if (rule.fixed != null && r.n !== r.inst * rule.fixed) note(rule, p + ' should always hold ' + rule.fixed + ', not ' + r.max + ': ' + holders(r));
    if (rule.grows != null && s.live && (p.indexOf('T.P[].') === 0 ? r.nL : r.n) / s.live > rule.grows) note(rule, p + ' holds ' + Math.round((p.indexOf('T.P[].') === 0 ? r.nL : r.n) / s.live * 10) / 10 + ' per person, more than ' + rule.grows);
  });
  if (samples.length < 2) return bad;
  const y0 = samples[0].y, span = s.y - y0;
  // History that grows by design: at most kb KB a year over the run.
  Object.keys(rules).forEach((p) => { const rule = rules[p]; if (rule.hist == null || !s.w[p] || !samples[0].w[p] || span < 10) return;
    const rate = (s.w[p].b - samples[0].w[p].b) / 1024 / span; if (rate > rule.hist) note(rule, p + ' grows ' + Math.round(rate * 10) / 10 + ' KB a year, more than its ' + rule.hist + ' (history)'); });
  // A straight line over the last 100 years (or the whole run if shorter, at least 40 years) while the living stay flat.
  const win = samples.filter((x) => x.y >= s.y - 100 && x.y >= y0 + (opts.skip == null ? 10 : opts.skip));
  if (win.length < 8 || s.y - win[0].y < 40) return bad;
  const xs = win.map((x) => x.y), pop = fit(xs, win.map((x) => x.live));
  if (pop.mean && pop.slope / pop.mean >= 0.001) return bad;
  // Judged on the number of items (bytes would grow with the ids' digits alone): inside living people for a person's lists,
  // per item of its history list for lists inside history without a cap (with one, each item only fills up to it), otherwise all of them. Growth of under 3
  // items (0.05 per history item) or 2% over the window is noise.
  const wspan = s.y - win[0].y;
  Object.keys(s.w).forEach((p) => {
    const rule = ruleFor(rules, p); if (!rule || rule.hist != null || rule.fills) return; // (fills: a small cap on each house, lot or person, so the whole list climbs to it and stops; held to its cap above)
    if (rule.cap != null && !/[\]}]\./.test(p) && s.w[p].inst === 1) return; // (one list with a cap, the town's own: it can only fill up to it, however slowly: the days it was snowed shut)
    const hp = histParent(rules, p), under = p.indexOf('T.P[].') === 0, per = hp && !under;
    if (per && (rule.cap != null || rule.fixed != null)) return; // inside history and capped: each item fills up to its cap, never past it
    const val = (x, f) => { const r = x.w[p]; if (!r) return 0; if (under) return f === 'b' ? r.bL : r.nL; if (per) return x.w[hp] && x.w[hp].n ? r[f] / x.w[hp].n : 0; return r[f]; };
    const f = fit(xs, win.map((x) => val(x, 'n'))), rise = f.slope * wspan;
    if (!(f.r2 > 0.95 && f.slope > 0 && rise >= (per ? 0.05 : 3) && rise >= 0.02 * f.mean)) return;
    const fb = fit(xs, win.map((x) => val(x, 'b')));
    note(rule, p + ' grows ' + (per ? Math.round(f.slope * 1000) / 1000 + ' items per ' + hp + ' item' : Math.round(f.slope * 100) / 100 + ' items (' + kb(fb.slope) + ' KB)') + ' a year for ' + wspan + ' years' + (s.w[p].top.length ? ': biggest, ' + holders(s.w[p]) : ''));
  });
  return bad;
}
// A number that repeats exactly with a period under 8 years for 40 years and swings by at least 3: a timer, not a life.
// A constant series is not a repeat. series: yearly numbers. Returns the period or 0.
function repeats(series) {
  if (series.length < 40) return 0;
  const s = series.slice(-40), lo = Math.min.apply(null, s), hi = Math.max.apply(null, s);
  if (hi - lo < 3) return 0;
  for (let p = 2; p < 8; p++) { let ok = true; for (let i = p; i < s.length && ok; i++) if (s[i] !== s[i - p]) ok = false; if (ok) return p; }
  return 0;
}
// Every table keyed to a real year (rows [year, { column: value }], or an object keyed by years) must say per column
// what it does after its last row: after: { column: 'hold' | 'trend' | 'cycle' }.
function yearTables(D) {
  const bad = [], yr = (v) => typeof v === 'number' && v >= 1900 && v <= 2100 && v === Math.floor(v);
  Object.keys(D).forEach((k) => {
    const t = D[k]; let cols = null;
    if (Array.isArray(t) && t.length > 1 && t.every((r) => Array.isArray(r) && r.length === 2 && yr(r[0]) && r[1] && typeof r[1] === 'object')) { cols = {}; t.forEach((r) => Object.keys(r[1]).forEach((c) => { cols[c] = 1; })); }
    else if (t && typeof t === 'object' && !Array.isArray(t)) { const ks = Object.keys(t).filter((x) => x !== 'after'); if (ks.length > 1 && ks.every((x) => /^(19|20)\d\d$/.test(x))) { cols = {}; ks.forEach((y) => { const r = t[y]; if (r && typeof r === 'object') Object.keys(r).forEach((c) => { cols[c] = 1; }); else cols.value = 1; }); } }
    if (!cols) return;
    if (!t.after) { bad.push('the year table D.' + k + ' does not say what happens after its last year (after)'); return; }
    Object.keys(cols).forEach((c) => { if (!/^(hold|trend|cycle)$/.test(t.after[c])) bad.push('D.' + k + ': the column ' + c + ' has no after rule (hold, trend or cycle)'); });
  });
  return bad;
}
module.exports = { walkLists, judgeLists, repeats, yearTables, fit };
if (require.main !== module) return;

// ---------- the run ----------
const DA = require('./drawall.js'), ST = DA.load(), F = require('./found.js'), calibrate = require('./calib.js'), KW = require('./kinweb.js'), LED = require('./ledger.js');
const rules = JSON.parse(fs.readFileSync(LISTS, 'utf8')).lists;
// The light save's lists: the record's rows (ST.packLight) are turned back into events, so a list inside one is judged by
// its name; the record's own bytes are what the save really holds.
const walkLight = (str) => { const o = JSON.parse(str), b = JSON.stringify(o.E).length; ST.evIn(o.E); const w = walkLists(o); w['T.E[]'].b = b; return w; };
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

if (has('--self-test')) process.exit(selfTest() ? 0 : 1);

const QUICK = has('--quick'), ALL = has('--all'), seeds = (arg('--seeds', QUICK ? '7' : '3,7,11')).split(',').map(Number), YEARS = +arg('--years', QUICK ? 50 : 200);
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
let stopped = 0, stops = 0;
const tb = yearTables(ST.D); if (tb.length) { tb.forEach((m) => console.log('STOP ' + m)); process.exit(1); }
seeds.forEach((seed) => { if (!stopped) stopped = run(seed) ? 0 : 1; });
if (ALL && stops) console.log(stops + ' stops noted.');
process.exit(stopped || (stops ? 1 : 0));

function run(seed) {
  const t0 = Date.now(), T0 = F.found(seed, F.START), file = path.join(OUT, 'seed-' + seed + '.tsv');
  let T = T0; const start = T.day;
  const head = ['year', 'people', 'households', 'age0_17', 'age18_64', 'age65', 'births', 'deaths', 'weddings', 'shops', 'budget', 'bank', 'surnames', 'cousins1', 'cousins2', 'open', 'packKB', 'saveMs', 'msDay'];
  fs.writeFileSync(file, head.join('\t') + '\n');
  const top0 = (() => { const c = {}; let m = 0; T.live.forEach((id) => { const l = T.P[id].ln; m = Math.max(m, c[l] = (c[l] || 0) + 1); }); return m / (T.live.length || 1); })(); // (the biggest name's share as the past left it)
  console.log('Seed ' + seed + ': founded in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, ' + T.live.length + ' people. Playing ' + YEARS + ' years.');
  const knownSeen = {}, samples = [], yearly = {}, kinds = {}, ms = [], growers = [];
  let lastE = T.E.length ? T.E[T.E.length - 1].i : -1, cal = calibrate(), c0 = cpu();
  // A stop prints the year and the cause and ends the run; with --all it is noted (once per cause) and the run goes on, to
  // measure every stop in one run.
  const seen = {}, stop = (y, why) => { const key = why.replace(/\d+/g, '#').slice(0, 60); if (ALL && seen[key]) return true; seen[key] = 1; console.log((ALL ? 'STOP (going on) seed ' : 'STOP seed ') + seed + ', year ' + y + ' (' + ST.year(T.day) + '): ' + why); stops++; return ALL; };
  const stopAll = (y, list) => { let go = true; list.forEach((m) => { if (!stop(y, m)) go = false; }); return go; };
  const names = (o) => { const m = /^T\.P\[(\d+)\]$/.exec(o); if (!m) return o; const p = T.P[+m[1]]; return p ? ST.full(p) + (p.d ? ', dead since ' + ST.year(p.d) : p.aw ? ', moved away' : '') : o; };
  const kindsHere = () => { const o = {}; T.L.forEach((l) => { const store = l.biz && !l.biz.pub && l.k !== 'mill'; if (!(store || l.k === 'church' || l.k === 'school')) return; if (l.biz && l.biz.closed) return; (o[l.k] = o[l.k] || []).push(l.i); }); return o; };
  let had = kindsHere(); const gone = {};
  // The ledger (S0.7-A): on from the arrival day; each year's result is judged after the played year it ends in.
  const mfile = path.join(OUT, 'money-' + seed + '.tsv'); fs.writeFileSync(mfile, 'year\tok\tin\tout\theld\tmedian\tshops\tbudget\tpeople\ttop10\tgini\tin by why\tout by why\n');
  let led = LED.start(ST, { top: 8 }); const money = [], priceYears = {};
  const takeYear = (y, r) => {
    if (!r.ok) if (!stopAll(y, r.lines.map((m) => 'money: ' + m))) return false;
    const sp = r.spread, why = (o) => Object.keys(o).filter((k) => Math.abs(o[k]) >= 1).sort((a, c) => o[c] - o[a]).map((k) => k + ' ' + Math.round(o[k])).join(', ');
    money.push({ y: r.year, median: sp.median, shops: r.shops, budget: r.budget, people: r.people, top10: sp.top10 });
    fs.appendFileSync(mfile, [r.year, r.ok ? 1 : 0, Math.round(r.sumIn), Math.round(r.sumOut), Math.round(r.held), Math.round(sp.median), Math.round(r.shops), Math.round(r.budget), r.people, Math.round(sp.top10 * 100), sp.gini.toFixed(3), why(r.totals.in), why(r.totals.out)].join('\t') + '\n');
    return true;
  };
  const moneyCheck = (y) => {
    const bad = [], m = money, last = m[m.length - 1]; if (!last) return bad;
    // Flat: under 1% change in 30 years (sim dollars are 1990 dollars: real terms). Runaway: over 50 times year 5, per person.
    [['median', 'household median savings'], ['shops', 'the shops\' cash'], ['budget', 'the town budget']].forEach(([k, w]) => {
      if (m.length >= 31) { const win = m.slice(-31).map((x) => x[k]), lo = Math.min.apply(null, win), hi = Math.max.apply(null, win), mid = Math.max(1, Math.abs(win.reduce((a, x) => a + x, 0) / win.length)); if (hi - lo < 0.01 * mid) bad.push(w + ' has stood still for 30 years (' + Math.round(lo) + ' to ' + Math.round(hi) + ')'); }
      const y5 = m[Math.min(4, m.length - 1)]; if (m.length > 5 && y5[k] > 0 && last[k] / last.people > 50 * y5[k] / y5.people) bad.push(w + ' ran away: ' + Math.round(last[k] / last.people) + ' a person, over 50 times its ' + Math.round(y5[k] / y5.people) + ' in year 5');
    });
    // A shop kind whose prices have not moved in 30 years.
    T.L.forEach((l) => { if (!l.biz || l.biz.pub || l.biz.closed || l.biz.pr == null) return; const p = priceYears[l.k] = priceYears[l.k] || []; if (p.length && p[p.length - 1][0] === y) p[p.length - 1][1].push(l.biz.pr); else p.push([y, [l.biz.pr]]); });
    Object.keys(priceYears).forEach((k) => { const p = priceYears[k].slice(-30); if (p.length === 30 && p[29][0] === y && p[0][0] === y - 29) { const a = p.map((x) => x[1].reduce((s, v) => s + v, 0) / x[1].length); if (Math.max.apply(null, a) - Math.min.apply(null, a) < 1e-9) bad.push('the ' + k + '\'s prices have not moved in 30 years'); } });
    return bad;
  };
  const webs = []; // the family web, one a decade (S10-D, Y7: tests/kinweb.js)
  const line = (y) => {
    const live = T.live.map(ST.P), ages = live.map((p) => ST.age(p, T.day));
    const shops = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill').length;
    const sur = {}; live.forEach((p) => { sur[p.ln] = 1; });
    let c1 = 0, c2 = 0; live.forEach((p) => { ['sp', 'dt'].forEach((f) => { if (p[f] > p.id && T.P[p[f]] && !T.P[p[f]].d) { const c = KW.cousins(T, p, T.P[p[f]]); if (c === 1) c1++; else if (c === 2) c2++; } }); });
    let feud = 0; live.forEach((p) => { for (const k in p.r) if (p.r[k][4] && +k > p.id) feud++; });
    const open = T.cases.filter((c) => c.st !== 'closed' && c.st !== 'cold').length + Math.round(live.filter((p) => p.eng).length / 2) + feud + T.W.filter((w) => !w.st).length;
    return { people: live.length, households: T.H.filter((h) => !h.gone && h.m.length).length, age0_17: ages.filter((a) => a < 18).length, age18_64: ages.filter((a) => a >= 18 && a < 65).length, age65: ages.filter((a) => a >= 65).length,
      shops: shops, budget: Math.round(T.bud.net || 0), bank: Math.round(T.bud.cash), surnames: Object.keys(sur).length, cousins1: c1, cousins2: c2, open: open };
  };
  for (let y = 1; y <= YEARS; y++) {
    const yStart = T.day; c0 = cpu();
    const yrs = [];
    try { while (T.day < start + y * YR) { ST.stepDay(); const r = led.step(); if (r) yrs.push(r); } } catch (e) { if (!stop(y, 'threw: ' + e.message + ' ' + ((e.stack || '').split('\n')[1] || '').trim())) return false; }
    for (const r of yrs) if (!takeYear(y, r)) return false;
    if (!stopAll(y, moneyCheck(y))) return false;
    // This year's births, deaths and weddings (events are pruned, so read the new ones by id).
    const c = { birth: 0, death: 0, wedding: 0 }; for (let i = T.E.length - 1; i >= 0 && T.E[i].i > lastE; i--) if (c[T.E[i].k] != null && T.E[i].d >= yStart) c[T.E[i].k]++;
    lastE = T.E.length ? T.E[T.E.length - 1].i : lastE;
    const n = line(y); n.births = c.birth; n.deaths = c.death; n.weddings = c.wedding;
    Object.keys(n).forEach((k) => { (yearly[k] = yearly[k] || []).push(n[k]); });
    ms.push((cpu() - c0) / (T.day - yStart) / cal * 1000); // CPU ms a day per second of the calibration loop
    const b = ST.LAWS.bounds(T); if (n.people < b[0] || n.people > b[1]) if (!stop(y, 'the town has ' + n.people + ' people (allowed ' + b[0] + '-' + b[1] + ')')) return false;
    // A church, the school or a kind of store gone for 30 years with no event saying why.
    const now = kindsHere(); Object.keys(had).forEach((k) => { if (!now[k] && !gone[k]) gone[k] = { y: y, d: T.day, lots: had[k] }; });
    Object.keys(now).forEach((k) => { delete gone[k]; had[k] = now[k]; });
    for (const k in gone) if (y - gone[k].y >= 30 && !gone[k].ok) {
      const why = T.E.find((e) => gone[k].lots.indexOf(e.p) >= 0 && Math.abs(e.d - gone[k].d) < 2 * YR && /clos|sold|shut|fire|burn|merge|took|foreclos/.test(e.k));
      if (!why) if (!stop(y, 'the ' + k + ' has been gone 30 years and no event says why')) return false;
      gone[k].ok = 1;
    }
    for (const k in yearly) { const p = repeats(yearly[k]); if (p) if (!stop(y, 'the number "' + k + '" repeats every ' + p + ' years for 40 years (' + yearly[k].slice(-12).join(' ') + '): a timer, not a life')) return false; }
    if (y % 5) continue;
    // Every 5 years: the line, the lists, the laws, the audit.
    const ts = Date.now(), light = ST.packLight(); zlib.gzipSync(light); const saveMs = Date.now() - ts;
    const packKB = Math.round(light.length / 1024);
    // (15 MB from S8 and S9, 9 before: seeds 3, 7 and 11 hold 12.3 to 13.2 MB after 200 years, growing in a straight line,
    // with 340 to 370 people. The owner's "I'm not too worried about speed and size".)
    // (PREP before S14: it had crept to 16.2 to 17.4 MB. The record is written as rows and old dead talk forgets where it
    // was heard, ST.packLight: about 14 MB again, with nothing lost that a screen shows.)
    // (18 MB from S20: at S19 200 years ended at 13.5 to 14.1 MB. The long dead's needs, fears and empty school days went, 0.2 MB,
    // the last there was that no screen shows; the rest is lives and what happened in them, and S20 and S21 add more of both.
    // The owner's wish on size again: "I'm not too worried about speed and size".)
    if (packKB > 18 * 1024) if (!stop(y, 'the save is ' + packKB + ' KB, over 18 MB')) return false;
    const msDay = Math.round(median(ms.slice(-5)) * 1000) / 1000;
    const sum = (k) => yearly[k].slice(-5).reduce((a, x) => a + x, 0);
    const row = [ST.year(T.day), n.people, n.households, n.age0_17, n.age18_64, n.age65, sum('births'), sum('deaths'), sum('weddings'), n.shops, n.budget, n.bank, n.surnames, n.cousins1, n.cousins2, n.open, packKB, saveMs, msDay];
    fs.appendFileSync(file, row.join('\t') + '\n');
    const w = walkLight(light); samples.push({ y: y, live: n.people, w: w, kb: packKB });
    const lb = judgeLists(rules, samples, { names: names });
    lb.filter((m) => /^KNOWN /.test(m)).forEach((m) => { const k = m.replace(/\d+/g, '#').slice(0, 60); if (!knownSeen[k]) { knownSeen[k] = 1; console.log('  ' + m); } });
    if (!stopAll(y, lb.filter((m) => !/^KNOWN /.test(m)))) return false;
    { const mm = money[money.length - 1]; if (mm) console.log('    money ' + mm.y + ': every dollar accounted for; median savings ' + Math.round(mm.median) + ', shops ' + Math.round(mm.shops) + ', budget ' + Math.round(mm.budget) + ' (1990 dollars); richest tenth ' + Math.round(mm.top10 * 100) + '%'); }
    const r = ST.lawCheck(T, { sim: ST.SIM }); if (!stopAll(y, ST.lawLines(r).map((m) => 'broken ' + m))) return false;
    const au = ST.audit(T, { laws: false }); if (!stopAll(y, au.slice(0, 5).map((m) => 'the audit: ' + m))) return false;
    // surname-200 (S3-D, Y8): the biggest surname stays under 8% of the living for all 200 years; printed each decade.
    // (The past leaves about one town in fifteen with one big old family of 8 or 9%: twelve towns measured in the S12-S13
    // review had 3 to 9%, 6.3 on average, and seed 7 now has thirty Lanes, two families of kin who came in 1966 and 1971.
    // That is a town with a clan in it. The rule is that no name takes a town over: past 8% it may not grow by more than
    // three points on what the past left, and it never reaches 12%.)
    { const sc = {}; T.live.forEach((id) => { const l = T.P[id].ln; sc[l] = (sc[l] || 0) + 1; }); const cs = Object.keys(sc).map((k) => sc[k]).sort((a, c) => c - a), nl = T.live.length || 1, top1 = (cs[0] || 0) / nl, top3 = ((cs[0] || 0) + (cs[1] || 0) + (cs[2] || 0)) / nl, pc = (x) => Math.round(x * 100) + '%';
      if (y % 10 === 0) console.log('    surnames ' + ST.year(T.day) + ': ' + cs.length + ', the biggest ' + pc(top1) + ' of the town, the three biggest ' + pc(top3));
      if (top1 >= Math.min(0.12, Math.max(0.08, top0 + 0.03))) if (!stop(y, 'surname-200: year ' + ST.year(T.day) + ': 3 surnames now cover ' + pc(top3) + ' of the town, the biggest ' + pc(top1) + '. Real towns: the biggest name stays near 5%.')) return false; }
    // The family web (S10-D, Y7): how related everyone is, each decade in one line.
    if (y % 10 === 0) { webs.push(KW.web(T, T.day - 3652)); if (webs.length === 1 || (webs[webs.length - 1].full >= 0.25 && webs[webs.length - 2].full < 0.25)) console.log('    ' + Math.round(webs[webs.length - 1].full * 100) + '% have four known grandparents: second cousins and babies’ parents are judged ' + (webs[webs.length - 1].full >= 0.25 ? 'from here on.' : 'once a quarter do.')); console.log('    ' + KW.webLine(webs, seed));
      if (!stopAll(y, KW.judgeWeb(webs).filter((j) => j.verdict === 'FAIL').map((j) => j.id + ': ' + j.words))) return false; }
    // The rare lives (S8-D, Y6): printed every 25 years, each beside its ceiling (three times the real share, tests/life.js).
    if (y % 25 === 0) {
      const YR = 365.25, bs = T.P.filter((c) => c.b > T.P[0].arr && !c.adp && !c.off && c.pa[0] >= 0), old = bs.filter((c) => (c.b - T.P[c.pa[0]].b) / YR >= 45).length, dad = bs.filter((c) => c.pa[1] >= 0 && (c.b - T.P[c.pa[1]].b) / YR >= 70).length;
      const wo = T.P.filter((p) => p.sex === 'f' && !p.off && ((p.d || T.day) - p.b) / YR > 45), ten = wo.filter((p) => p.kids.filter((k) => !T.P[k].adp).length > 10).length, wed = T.P.filter((p) => !p.off && (p.sp >= 0 || p.wid != null || p.ex.length)), four = wed.filter((p) => p.ex.length + (p.wid != null ? 1 : 0) + (p.sp >= 0 ? 1 : 0) >= 4).length;
      const w85 = T.live.filter((id) => (T.day - T.P[id].b) / YR >= 85), at = w85.filter((id) => T.P[id].job).length;
      console.log('    rare lives by ' + ST.year(T.day) + ': babies to mothers of 45 and over ' + old + ' of ' + bs.length + ' (at most 0.5%), to fathers of 70 and over ' + dad + ', women with more than ten children ' + ten + ' of ' + wo.length + ', married four times or more ' + four + ' of ' + wed.length + ', at work past 85 ' + at + ' of ' + w85.length);
    }
    if (ms.length >= 10) { const base = median(ms.slice(0, 5)), cur = median(ms.slice(-5)); if (cur > base * 2.5) { if (CI) console.log('WARN seed ' + seed + ' year ' + y + ': a day takes ' + (cur / base).toFixed(1) + ' times as long as in year 5'); else if (!stop(y, 'a day takes ' + (cur / base).toFixed(1) + ' times as long as in year 5')) return false; } }
    if (y >= 150 && y % 25 === 0) { const g = growth(samples, 10, 50, true), h = growth(samples, 100, y, true); if (g > 0 && h > g * 1.25) if (!stop(y, 'the save grows ' + (h * 1000).toFixed(0) + ' bytes a year per person in years 100-' + y + ', more than 1.25 times its ' + (g * 1000).toFixed(0) + ' in years 10-50')) return false; }
    console.log('  ' + row[0] + ': ' + n.people + ' people, ' + n.households + ' homes, ' + n.shops + ' shops, bank ' + n.bank + ', save ' + packKB + ' KB (' + saveMs + ' ms), ' + msDay + ' cal-ms a day');
    if (y % 10 === 0 && samples.length > 2) {
      const prev = samples[samples.length - 3].w, big = Object.keys(w).map((p) => [p, w[p].b, w[p].b - (prev[p] ? prev[p].b : 0)]).sort((a, c) => c[2] - a[2]).slice(0, 10);
      growers.push([ST.year(T.day), big]); console.log('    biggest growers this decade: ' + big.map((x) => x[0] + ' ' + kb(x[1]) + ' KB (' + (x[2] >= 0 ? '+' : '') + kb(x[2]) + ')').join(', '));
    }
    if (y % 25) continue;
    // Every 25 years: saved and reopened goes like left running, and the screens of the town's year.
    // The ledger plays those 30 days twice too: kept before, put back after the reopen, and only the second run counts.
    const str = ST.pack(), lk = led.keep();
    for (let i = 0; i < 30; i++) { ST.stepDay(); led.step(); } const kept = ST.pack();
    ST.unpack(str); led.back(lk); for (let i = 0; i < 30; i++) { ST.stepDay(); const r = led.step(); if (r && !takeYear(y, r)) return false; }
    if (ST.pack() !== kept) if (!stop(y, 'saved and reopened, the town went differently from one left running')) return false;
    T = ST.T; // carry on from the reopened town: the same town
    const dr = DA.quick(ST, T); if (dr.bad.length) if (!stop(y, 'the screens: ' + dr.bad.slice(0, 4).join('; '))) return false;
    console.log('    reopened goes like left running; ' + dr.drawn + ' screens drawn.');
    cal = calibrate();
  }
  const g1 = growth(samples, 10, Math.min(50, YEARS)), g2 = YEARS >= 150 ? growth(samples, 100, YEARS) : null;
  console.log('Seed ' + seed + ': ' + YEARS + ' years in ' + Math.round((Date.now() - t0) / 1000) + ' s. Save ' + samples[0].kb + ' KB at year 5, ' + samples[samples.length - 1].kb + ' KB at the end; growth ' + g1.toFixed(1) + ' KB a year in years 10-50' + (g2 != null ? ', ' + g2.toFixed(1) + ' in years 100-' + YEARS + ' (per person ' + (growth(samples, 100, YEARS, true) / growth(samples, 10, 50, true)).toFixed(2) + ' times as fast)' : '') + '; a day ' + median(ms.slice(0, 5)).toFixed(3) + ' then ' + median(ms.slice(-5)).toFixed(3) + ' cal-ms. Lines in ' + path.relative(process.cwd(), file) + '.');
  return true;
}
// KB a year of the save between two years (least squares over the 5-year lines); per living person (the mean over those
// years) for the acceleration stop, so a town that grew is not taken for a save that speeds up.
function growth(samples, a, b, perHead) {
  const w = samples.filter((s) => s.y >= a && s.y <= b); if (w.length < 2) return 0;
  const g = fit(w.map((s) => s.y), w.map((s) => s.kb)).slope; return perHead ? g / (w.reduce((t, s) => t + s.live, 0) / w.length) : g;
}

// ---------- the self-test (run by check.js) ----------
// A made-up town over 100 years: a list that grows one item a year and a counter with a 5-year period must both be named;
// a constant counter and a history list growing steadily must not stop it; a year table without after fails; the real
// D.ERA passes and ST.WY gives the same answers for 1900-2300 as before after was written; the old saves' lists are ruled.
function selfTest() {
  let ok = true; const no = (m) => { ok = false; console.log('FAIL long.js self-test: ' + m); };
  KW.selfTest().forEach((m) => no('the family web: ' + m)); // (S10-D)
  const fr = { 'T.P[]': { hist: 50 }, 'T.live[]': { grows: 1 }, 'T.junk[]': { thin: 'made up: nothing thins it' }, 'T.hist[]': { hist: 5 }, 'T.hist[][]': { fixed: 2 }, 'T.P[].kids[]': { cap: 9 } };
  const samples = [], cnt = [], flat = [];
  for (let y = 0; y <= 100; y++) {
    const T = { live: [], P: [], junk: [], hist: [] };
    for (let i = 0; i < 200; i++) { T.P.push({ id: i, kids: [1, 2], d: 0 }); T.live.push(i); }
    for (let i = 0; i < y; i++) T.junk.push({ a: i }); for (let i = 0; i < y * 20; i++) T.hist.push([i, 'x']);
    cnt.push(10 + [0, 1, 2, 3, 4][y % 5]); flat.push(7);
    if (y % 5 === 0) samples.push({ y: y, live: 200, w: walkLists(T) });
  }
  const bad = judgeLists(fr, samples, { skip: 0 });
  if (!bad.some((m) => /^T\.junk\[\] grows/.test(m))) no('a list growing one item a year was not named (' + bad.join('; ') + ')');
  if (bad.some((m) => /T\.hist|T\.P\[\]/.test(m))) no('history growing steadily stopped the run: ' + bad.join('; '));
  if (repeats(cnt) !== 5) no('a counter with a 5-year period was not named');
  if (repeats(flat)) no('a constant counter was taken for a timer');
  const over = judgeLists(fr, [{ y: 0, live: 1, w: walkLists({ live: [0], P: [{ kids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }], x: [1] }) }], { names: (o) => o });
  if (!over.some((m) => /T\.P\[\]\.kids\[\] is over its cap of 9: T\.P\[0\] holds 10/.test(m))) no('a list over its cap was not named with its holder (' + over.join('; ') + ')');
  if (!over.some((m) => /New list with no rule: T\.x\[\]/.test(m))) no('a list with no rule was not named');
  if (!yearTables({ OLD: [[1990, { a: 1 }], [2000, { a: 2 }]] }).length) no('a year table without after passed');
  if (!yearTables({ OLD: Object.assign([[1990, { a: 1, b: 2 }], [2000, { a: 2 }]], { after: { a: 'hold' } }) }).length) no('a year table with a column missing from after passed');
  const tb = yearTables(ST.D); if (tb.length) no(tb.join('; '));
  // (The year curves added since, S1.2-C's divx, wedx, birthx, leavex and wedage and S13-C's catin, S14-A's sunday S16-A's lb and S16-B's pox and measles, S16-C's smoke, S18-A's fix, tied and bed S21-C's milk and S22-B's cheq, are left out: the hash is of the columns before them.)
  const wy = []; for (let y = 1900; y <= 2300; y++) { const o = Object.assign({}, ST.WY(y)); ['ins', 'divx', 'wedx', 'birthx', 'leavex', 'wedage', 'catin', 'sunday', 'lb', 'pox', 'measles', 'smoke', 'fix', 'tied', 'bed', 'milk', 'cheq'].forEach((k) => delete o[k]); wy.push(o); }
  if (require('crypto').createHash('sha256').update(JSON.stringify(wy)).digest('hex').slice(0, 16) !== '4d9727526584afd4') no('ST.WY gives different answers for 1900-2300 than before after was written');
  // The old saves: their lists may be missing, never unruled.
  ['old-save-build4.json.gz', 'old-save-build14.json.gz', 'old-save-prev.json.gz'].forEach((f) => {
    const file = path.join(__dirname, f); if (!fs.existsSync(file)) return;
    ST.unpack(zlib.gunzipSync(fs.readFileSync(file)).toString());
    const lt = JSON.parse(ST.packLight()); ST.evIn(lt.E); const w = walkLists(lt, { noBytes: true }), un = Object.keys(w).filter((p) => !rules[p]);
    if (un.length) no(f + ' has lists with no rule: ' + un.slice(0, 6).join(', '));
  });
  // Every rule is one of the kinds, and says why when it is a thinning rule or a known leak.
  Object.keys(rules).forEach((p) => { const r = rules[p], k = ['cap', 'thin', 'grows', 'fixed', 'hist'].filter((x) => r[x] != null);
    if (k.length !== 1) no(p + ' needs exactly one rule (cap, thin, grows, fixed or hist), not ' + (k.join(', ') || 'none'));
    if (r.thin != null && !(typeof r.thin === 'string' && r.thin.length > 8)) no(p + ': a thinning rule says how, and by what'); });
  if (ok) console.log('long.js self-test: a growing list and a 5-year timer are caught, history and a constant are not, year tables need after, ST.WY unchanged, old saves\' lists all ruled.');
  return ok;
}
