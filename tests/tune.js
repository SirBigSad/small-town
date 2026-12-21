// The tuning desk's sweep (S1.2-C, Y15). For each value of one tuning key it founds 12 towns (seeds 1-12, or --seeds) with their
// past, plays each 10 years, and holds the results up to the real numbers (src/yard.js) the way tests/life.js does. It
// shows how each measure the key moves (ST.TUNE[key].moves, or a year curve's own list below) goes from value to value,
// names every other measure that moved more than 15% as "also moves", and suggests the value whose results land inside
// the most bands, once it has held on the next 12 seeds too (tuning must not chase noise). It changes nothing in src/: the
// value is set only in its own town processes (life.js --tune), and the builder copies the suggestion into sim1.js or
// data.js by hand.
//   node tests/tune.js <key> <v1,v2,...>   a key of ST.TUNE (div 0.02,0.03,0.04) or a year curve's factor (divx 0.8,1,1.2)
//   node tests/tune.js <curve>@<year> <v1,...>   one anchor row of a year curve (divx@1985 2,2.5,3)
//   --years n (10)   --seeds a-b (1-12 by default; the confirming seeds are the same number of seeds after them)   --jobs n
//   node tests/tune.js --self   made-up results: the suggestion follows the value that lands in the band (check.js)
const path = require('path');
global.ST = global.ST || {};
const LIFE = require('./life.js'), ST = global.ST, D = ST.D;
const ARGS = process.argv.slice(2), has = (a) => ARGS.indexOf(a) >= 0, arg = (a, d) => { const i = ARGS.indexOf(a); return i >= 0 && ARGS[i + 1] != null && ARGS[i + 1][0] !== '-' ? ARGS[i + 1] : d; };
// What each year curve moves (ST.TUNE keys say it themselves).
const CURVES = { divx: ['div', 'ms-divorced', 'single'], wedx: ['wed', 'afm-m', 'afm-f', 'ms-married', 'ms-never'], birthx: ['birth', 'tfr', 'pph'], leavex: ['in', 'out', 'pph'] };
const NAMES = { div: 'Divorce chance', divsep: 'Separation to divorce', divcool: 'Cool marriages ending', wed: 'Engagement chance', birthx: 'Births by year', divx: 'Divorces by year', wedx: 'Weddings by year', leavex: 'Moving by year', away: 'Families moving away', arrivevac: 'Newcomers taking empty houses', conceive: 'Babies' };

const movesOf = (key) => { const k = key.split('@')[0]; return ST.TUNE[k] ? ST.TUNE[k].moves : CURVES[k] || null; };
// Score one value's judged rows: how many rows of the moved measures are inside their band, and how far outside the
// rest are (in band widths). More inside wins; then the smaller distance.
function score(J, moves) {
  let inside = 0, dist = 0, n = 0;
  J.forEach((r) => {
    if (moves.indexOf(r.m) < 0 || r.how === 'direction' || r.verdict === 'SKIP' || r.v == null || isNaN(r.v) || r.lo == null) return;
    n++; if (r.v >= r.lo && r.v <= r.hi) inside++; else dist += (r.v < r.lo ? r.lo - r.v : r.v - r.hi) / Math.max(1e-9, r.hi - r.lo);
  });
  return { inside: inside, dist: dist, n: n };
}
const better = (a, b) => a.inside > b.inside || (a.inside === b.inside && a.dist < b.dist);
function suggest(results) { let best = null; results.forEach((x) => { if (!best || better(x.s, best.s)) best = x; }); return best; }
const decW = (r) => r.dec + 's';
const num = (v) => (Math.abs(v) >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000);
function rowsOf(J) { const o = {}; J.forEach((r) => { if (r.how !== 'direction' && r.v != null && !isNaN(r.v)) o[r.id] = r; }); return o; }

async function sweep(key, vals, seeds, years, jobs) {
  const rows = LIFE.rowsFrom(D.REAL), out = [];
  for (const v of vals) {
    const tabs = await LIFE.runParallel(seeds, years, jobs, key + '=' + JSON.stringify(v));
    const J = LIFE.judge(rows, LIFE.aggregate(tabs), { sim: ST.SIM });
    out.push({ v: v, J: J });
  }
  return out;
}
function words(key, res, moves) {
  const lines = [], first = rowsOf(res[0].J), last = rowsOf(res[res.length - 1].J);
  moves.forEach((m) => {
    Object.keys(first).filter((id) => first[id].m === m).forEach((id) => {
      const r = first[id]; lines.push('  ' + (LIFE.MEAS[m] || { name: m }).name + ', ' + decW(r) + ': ' + res.map((x) => { const y = rowsOf(x.J)[id]; return y ? num(y.v) : '-'; }).join(', ') + ' (real ' + num(r.lo) + ' to ' + num(r.hi) + ')');
    });
  });
  // Also moves: more than 15%, and more than the towns' own luck would give (two standard errors of the difference), so a
  // short sweep on a few towns does not name every measure.
  const se = (r) => { if (r.how === 'share' && r.n > 0) return Math.sqrt(Math.max(1e-9, r.v * (1 - r.v)) / r.n); if (r.k > 0) return Math.abs(r.v) / Math.sqrt(r.k); return Infinity; };
  const also = {}; Object.keys(first).forEach((id) => { const a = first[id], b = last[id]; if (!b || moves.indexOf(a.m) >= 0 || !a.v) return; if (Math.abs(b.v / a.v - 1) > 0.15 && Math.abs(b.v - a.v) > 2 * Math.sqrt(se(a) * se(a) + se(b) * se(b))) also[a.m] = 1; });
  return { lines: lines, also: Object.keys(also).map((m) => (LIFE.MEAS[m] || { name: m }).name) };
}

function self() {
  const bad = [], want = (what, got, exp) => { if (got !== exp) bad.push(what + ': got ' + got + ', expected ' + exp); };
  // A fake measure "div" for 1970s, band 2.8-4.3: the value whose result lands inside is suggested, and it moves with the band.
  const fake = (vals, f) => vals.map((v) => ({ v: v, s: score([{ id: 'div-1970', m: 'div', dec: 1970, how: 'rate', verdict: 'OK', v: f(v), lo: 2.8, hi: 4.3 }], ['div']) }));
  want('the value inside the band', suggest(fake([0.01, 0.02, 0.03, 0.04], (v) => v * 80)).v, 0.04);
  want('the band moves the suggestion', suggest(fake([0.01, 0.02, 0.03, 0.04], (v) => v * 110)).v, 0.03);
  want('none inside: the nearest', suggest(fake([0.01, 0.02], (v) => v * 100)).v, 0.02);
  want('a measure not moved is not scored', score([{ id: 'x', m: 'wed', dec: 1970, how: 'rate', verdict: 'OK', v: 1, lo: 2, hi: 3 }], ['div']).n, 0);
  want('every key names its measures', Object.keys(ST.TUNE).every((k) => movesOf(k) && movesOf(k).length), true);
  bad.forEach((b) => console.log('FAIL tune.js --self: ' + b));
  console.log(bad.length ? 'tune.js --self: ' + bad.length + ' problem(s)' : 'tune.js --self: ok (the suggestion follows the band)');
  return bad.length === 0;
}

if (require.main === module) {
  if (has('--self')) process.exit(self() ? 0 : 1);
  const key = ARGS[0], vals = (ARGS[1] || '').split(',').filter((x) => x !== '').map((x) => JSON.parse(x));
  const moves = key && movesOf(key);
  if (!moves || !vals.length) { console.log('Usage: node tests/tune.js <key> <v1,v2,...>   (keys: ' + Object.keys(ST.TUNE).concat(Object.keys(CURVES)).join(', ') + ')'); process.exit(1); }
  const years = +arg('--years', 10), jobs = Math.max(1, +arg('--jobs', Math.min(8, require('os').cpus().length)));
  const sr = /^(\d+)-(\d+)$/.exec(arg('--seeds', '1-12')); if (!sr || +sr[2] < +sr[1]) { console.log('--seeds wants a range like 1-12'); process.exit(1); }
  const s0 = +sr[1], ns = +sr[2] - s0 + 1, A = Array.from({ length: ns }, (_, i) => i + s0), B = Array.from({ length: ns }, (_, i) => i + s0 + ns);
  const cur = ST.TUNE[key] ? ST.TUNE[key].v : 1; // a curve's factor 1 is the curve as written
  const t0 = Date.now();
  (async () => {
    const res = await sweep(key, vals, A, years, jobs);
    res.forEach((x) => { x.s = score(x.J, moves); });
    const w = words(key, res, moves), best = suggest(res);
    console.log((NAMES[key.split('@')[0]] || key) + ' (' + key + '), ' + vals.length + ' steps (' + vals.join(', ') + '), seeds ' + A[0] + '-' + A[A.length - 1] + ':');
    w.lines.forEach((l) => console.log(l));
    res.forEach((x) => console.log('  ' + x.v + ': ' + x.s.inside + ' of ' + x.s.n + ' inside their band'));
    // Confirmed on the next seeds (13-24 by default) against the value in the code now.
    const conf = await sweep(key, best.v === cur ? [cur] : [best.v, cur], B, years, jobs);
    conf.forEach((x) => { x.s = score(x.J, moves); });
    const held = conf.length === 1 || !better(conf[1].s, conf[0].s);
    console.log(held ? 'Suggest ' + best.v + (best.v === cur ? ' (the value it has now)' : '') + ': it held on seeds 13-24 (' + conf[0].s.inside + ' of ' + conf[0].s.n + ' inside' + (conf[1] ? ', against ' + conf[1].s.inside + ' with ' + cur : '') + ').' : 'No change suggested: ' + best.v + ' did not hold on seeds ' + B[0] + '-' + B[B.length - 1] + ' (' + conf[0].s.inside + ' inside against ' + conf[1].s.inside + ' with ' + cur + ').');
    console.log('Also moves: ' + (w.also.length ? w.also.join(', ') : 'nothing else by more than 15%') + '. (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  })().catch((e) => { console.log('FAIL tune.js: ' + (e && e.stack || e)); process.exit(1); });
}
module.exports = { score, suggest, movesOf, CURVES };
