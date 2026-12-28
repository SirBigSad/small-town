// The family web (PLAN-REAL S10-D, Y7): how related a town becomes over 200 years. Tests only (tests/long.js, run.js
// --web); nothing under src/ reads it, it never rolls the dice and never writes the town.
//   anc(T, p, g)      { id: generations up } of everyone p comes from on record, up to g generations (p too, at 0)
//   relCoef(T, a, b)  how much two people share by blood: parent and child .5, brothers and sisters .5, half .25, first
//                     cousins .125, second cousins .03125, double first cousins .25 (every path up to 4 generations)
//   web(T, since)     the numbers of the town today, and of the marriages and babies since that day
//   judgeWeb(rows, o) the verdicts over a run's rows (one web a decade); o.s72: Milford's spouses are here (S72-A)
// Known limit: the founding families have no parents on record, so the first two or three generations count as strangers.
// `full` is the share of the living with four known grandparents; cousin2 and kin-baby are judged only from a quarter.
const GEN = 4;
function anc(T, p, g) {
  const out = { [p.id]: 0 }; let fr = [p];
  for (let i = 1; i <= (g == null ? GEN : g) && fr.length; i++) { const nx = []; fr.forEach((q) => q.pa.forEach((id) => { if (id >= 0 && T.P[id] && out[id] == null) { out[id] = i; nx.push(T.P[id]); } })); fr = nx; }
  return out;
}
// Twice the chance that a gene of one is the same as the other's by descent: the younger one's half of each parent.
function relCoef(T, a, b) {
  const f = (x, y, dx, dy) => {
    if (x === y) return 0.5;
    if (x.b < y.b || (x.b === y.b && x.id < y.id)) { const t = x, d = dx; x = y; y = t; dx = dy; dy = d; } // (a parent is always the older one)
    if (dx >= GEN) return 0;
    let s = 0; x.pa.forEach((id) => { if (id >= 0 && T.P[id]) s += f(T.P[id], y, dx + 1, dy) / 2; }); return s;
  };
  return 2 * f(a, b, 0, 0);
}
const shares = (A, B) => { for (const k in A) if (B[k] != null) return true; return false; };
const up = (A, n) => Object.keys(A).filter((k) => A[k] === n);
// 1: they share a grandparent and no parent; 2: a great-grandparent and nothing nearer; 0: neither.
function cousins(T, a, b) {
  const A = anc(T, a, 3), B = anc(T, b, 3), at = (n) => up(A, n).some((k) => B[k] === n);
  if (at(1) || A[b.id] != null || B[a.id] != null) return 0; return at(2) ? 1 : at(3) ? 2 : 0;
}
function web(T, since) {
  const ST = global.ST, live = T.live.map((id) => T.P[id]), S = live.map((p) => anc(T, p, GEN)), n = live.length, kin = new Array(n).fill(0);
  // (who comes from whom, so that only people who share someone are ever compared)
  const by = {}; S.forEach((s, i) => { for (const k in s) (by[k] = by[k] || []).push(i); });
  const rel = live.map(() => ({})); Object.keys(by).forEach((k) => { const L = by[k]; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (!rel[L[i]][L[j]]) { rel[L[i]][L[j]] = rel[L[j]][L[i]] = 1; kin[L[i]]++; kin[L[j]]++; } });
  const o = { year: ST.year(T.day), people: n, kinN: n ? kin.reduce((a, x) => a + x, 0) / n : 0, none: n ? kin.filter((x) => !x).length / n : 0, c1: [], c2: 0, pairs: 0, baby: 0, babies: 0, wed: 0, out: 0, pool: 0 };
  o.full = n ? live.filter((p) => { const a = p.pa.map((id) => (id >= 0 ? T.P[id] : null)); return a[0] && a[1] && a.every((q) => q.pa.every((id) => id >= 0)); }).length / n : 0;
  live.forEach((p) => ['sp', 'dt'].forEach((f) => { const q = p[f] > p.id ? T.P[p[f]] : null; if (!q || q.d) return; const c = cousins(T, p, q); if (c === 1) o.c1.push([p.id, q.id]); const day = f === 'sp' ? p.ms : p.dts; if (day >= since) { o.pairs++; if (c === 2) o.c2++; } }));
  T.P.forEach((k) => { if (k.off || k.adp || k.b < since || k.arr !== k.b || k.pa[0] < 0 || k.pa[1] < 0) return; o.babies++; o.baby += relCoef(T, T.P[k.pa[0]], T.P[k.pa[1]]); }); if (o.babies) o.baby /= o.babies;
  // A marriage to an outsider: one of the two was not born here, or came home already married.
  T.E.forEach((e) => {
    if (e.d < since) return;
    if (e.k === 'wedding' && T.P[e.w[0]] && T.P[e.w[1]]) { o.wed++; if (!T.P[e.w[0]].nat || !T.P[e.w[1]].nat) o.out++; }
    else if (e.k === 'returned' && e.x && e.x.nw && e.x.nw.some((id) => T.P[id] && T.P[id].sp === e.w[0])) { o.wed++; o.out++; }
  });
  o.outS = o.wed ? o.out / o.wed : 0;
  const day = T.day, sg = live.map((p, i) => [p, i]).filter(([p]) => p.sp < 0 && !p.jail && (day - p.b) / 365.25 >= 20 && (day - p.b) / 365.25 < 41);
  if (sg.length) o.pool = sg.reduce((a, [p, i]) => a + live.filter((q, j) => i !== j && !rel[i][j] && ST.okPair(p, q)).length, 0) / sg.length;
  return o;
}
const pc = (x, d) => Math.round(x * 100 * (d || 1)) / (d || 1) + '%';
function judgeWeb(rows, o) {
  const out = [], r = rows[rows.length - 1], T = global.ST && global.ST.T, nm = (id) => (T && T.P[id] ? global.ST.full(T.P[id]) : 'person ' + id), ripe = r.full >= 0.25;
  const add = (id, verdict, words) => out.push({ id: id, verdict: verdict, words: words });
  add('cousin1', r.c1.length ? 'FAIL' : 'OK', r.c1.length ? r.c1.map(([a, b]) => nm(a) + ' and ' + nm(b)).join('; ') + ' are first cousins, and married or going together' : 'no first cousins married');
  const c2 = r.pairs ? r.c2 / r.pairs : 0;
  // (A decade has about 40 new couples, so one or two of them being second cousins is chance: over 3% fails only when that
  // many would come less than once in 20 at 3%, else it is SOFT.)
  const beyond = (n, mu) => { let t = Math.exp(-mu), s = 0; for (let i = 0; i < n; i++) { s += t; t *= mu / (i + 1); } return 1 - s < 0.05; };
  add('cousin2', !ripe ? 'SKIP' : c2 > 0.03 && beyond(r.c2, r.pairs * 0.03) ? 'FAIL' : c2 > 0.01 ? 'SOFT' : 'OK', 'second cousins are ' + pc(c2, 10) + ' of the decade’s new couples (' + r.c2 + ' of ' + r.pairs + ')');
  // (PREP before S16.) The line, 0.004, is an eighth of what second cousins share: about one baby in eight with parents
  // who are second cousins. A town has 30 to 50 babies a decade, so two such couples with three children each reach it by
  // chance (seed 3 read 0.00401 for 2046 to 2056, with a decade well under it on each side). So the line is held over two
  // decades together, every baby counted once; one decade alone is SOFT over it and fails only at twice the line, which
  // chance does not reach. A town that keeps marrying its own still fails, at the latest ten years later.
  const a2 = rows[rows.length - 2], n2 = a2 ? a2.babies + r.babies : 0, two = n2 ? (a2.baby * a2.babies + r.baby * r.babies) / n2 : r.baby, r5 = (x) => Math.round(x * 1e5) / 1e5;
  add('kin-baby', !ripe ? 'SKIP' : r.baby > 0.008 || (a2 && two > 0.004) ? 'FAIL' : r.baby > 0.004 ? 'SOFT' : 'OK', 'the parents of the decade’s babies share ' + r5(r.baby) + ' of their blood' + (a2 ? ' (' + r5(two) + ' over two decades)' : ''));
  // As the pool of people one could marry shrinks by a third or more, more must marry somebody from outside.
  const hi = Math.max.apply(null, rows.map((x) => x.pool)), lo = r.pool;
  if (rows.length < 3 || !(hi > 0) || lo > hi * 2 / 3) add('outside-spouse', 'SKIP', 'the pool has not fallen by a third');
  else { const mx = rows.reduce((a, x) => a + x.pool, 0) / rows.length, my = rows.reduce((a, x) => a + x.outS, 0) / rows.length, sxx = rows.reduce((a, x) => a + (x.pool - mx) * (x.pool - mx), 0), sl = sxx ? rows.reduce((a, x) => a + (x.pool - mx) * (x.outS - my), 0) / sxx : 0;
    add('outside-spouse', sl < -1e-9 ? 'OK' : o && o.s72 ? 'FAIL' : 'SOFT', 'the pool fell from ' + Math.round(hi) + ' to ' + Math.round(lo) + ' people and marriages to outsiders ' + (sl < -1e-9 ? 'rose' : 'did not rise')); }
  return out;
}
// "Year 2160, seed 7: 23 blood relatives each, up from 9. 61% of new marriages to outsiders. No first cousins married. OK."
function webLine(rows, seed, o) {
  const r = rows[rows.length - 1], a = rows[rows.length - 2], J = judgeWeb(rows, o), worst = ['FAIL', 'SOFT'].find((v) => J.some((j) => j.verdict === v)) || 'OK';
  return 'Year ' + r.year + ', seed ' + seed + ': ' + Math.round(r.kinN) + ' blood relatives each' + (a ? (Math.round(r.kinN) === Math.round(a.kinN) ? ', as ten years before' : (r.kinN > a.kinN ? ', up from ' : ', down from ') + Math.round(a.kinN)) : '') + ' (' + pc(r.none) + ' have none). ' + pc(r.outS) + ' of new marriages to outsiders, a pool of ' + Math.round(r.pool) + '. '
    + (r.c1.length ? J[0].words : 'No first cousins married') + '. ' + worst + (worst === 'OK' ? '.' : ': ' + J.filter((j) => j.verdict === worst).map((j) => j.id + ', ' + j.words).join('; ') + '.');
}
// A made-up family tree, a made-up cousin couple and made-up runs: every verdict tried. Returns what is wrong.
function selfTest() {
  const bad = [], want = (w, got, exp) => { if (got !== exp) bad.push(w + ': got ' + got + ', wanted ' + exp); };
  const P = [], mk = (m, f, y) => { P.push({ id: P.length, pa: [m, f], b: y * 365, sp: -1, dt: -1, nat: 1, arr: y * 365 }); return P.length - 1; };
  const T = { P: P, live: [], E: [], day: 100 * 365 }, r = (a, b) => relCoef(T, P[a], P[b]);
  const gf = mk(-1, -1, 0), gm = mk(-1, -1, 0), a1 = mk(gm, gf, 25), a2 = mk(gm, gf, 27), gm2 = mk(-1, -1, 0), h = mk(gm2, gf, 30);
  const s1 = mk(-1, -1, 25), s2 = mk(-1, -1, 27), c1 = mk(a1, s1, 50), c2 = mk(a2, s2, 52), d1 = mk(c1, mk(-1, -1, 50), 75), d2 = mk(c2, mk(-1, -1, 52), 77);
  want('brothers and sisters', r(a1, a2), 0.5); want('half brothers and sisters', r(a1, h), 0.25); want('first cousins', r(c1, c2), 0.125); want('second cousins', r(d1, d2), 0.03125); want('a parent', r(a1, c1), 0.5);
  const o1 = mk(-1, -1, 0), o2 = mk(-1, -1, 0), b1 = mk(o1, o2, 25), b2 = mk(o1, o2, 26), e1 = mk(a1, b1, 51), e2 = mk(a2, b2, 53); want('double first cousins', r(e1, e2), 0.25);
  want('strangers', r(s1, s2), 0); want('first cousins by name', cousins(T, P[c1], P[c2]), 1); want('second cousins by name', cousins(T, P[d1], P[d2]), 2); want('sisters are no cousins', cousins(T, P[a1], P[a2]), 0);
  const row = (x) => Object.assign({ year: 2100, people: 300, kinN: 9, none: 0, c1: [], c2: 0, pairs: 20, baby: 0, babies: 30, pool: 40, outS: 0.4, wed: 20, out: 8, full: 0.5 }, x), v = (rows, id, o) => judgeWeb(rows, o).find((j) => j.id === id).verdict;
  want('a cousin couple', v([row({ c1: [[c1, c2]] })], 'cousin1'), 'FAIL'); want('no cousin couple', v([row()], 'cousin1'), 'OK');
  want('five in 28 second cousins', v([row({ c2: 5, pairs: 28 })], 'cousin2'), 'FAIL'); want('two in 42 second cousins', v([row({ c2: 2, pairs: 42 })], 'cousin2'), 'SOFT'); want('before the grandparents are known', v([row({ c2: 2, full: 0.1 })], 'cousin2'), 'SKIP');
  want('babies of second cousins, two decades in a row', v([row({ baby: 0.005 }), row({ baby: 0.006 })], 'kin-baby'), 'FAIL'); want('one decade of them', v([row({ baby: 0.001 }), row({ baby: 0.00401 })], 'kin-baby'), 'SOFT'); want('one decade far over', v([row({ baby: 0.001 }), row({ baby: 0.012 })], 'kin-baby'), 'FAIL'); want('a small share', v([row({ baby: 0.001 }), row({ baby: 0.002 })], 'kin-baby'), 'OK');
  const flat = [40, 32, 25, 20].map((p) => row({ pool: p })), rise = [40, 32, 25, 20].map((p, i) => row({ pool: p, outS: 0.3 + i * 0.1 }));
  want('a halved pool and nobody from outside', v(flat, 'outside-spouse'), 'SOFT'); want('the same once Milford is here', v(flat, 'outside-spouse', { s72: 1 }), 'FAIL'); want('a halved pool and more from outside', v(rise, 'outside-spouse'), 'OK');
  return bad;
}
module.exports = { anc, relCoef, cousins, web, judgeWeb, webLine, selfTest };
if (require.main === module) { const b = selfTest(); b.forEach((m) => console.log('FAIL kinweb.js: ' + m)); console.log(b.length ? 'kinweb.js: ' + b.length + ' problem(s)' : 'kinweb.js: ok (the family tree, cousin couples, the pool)'); process.exit(b.length ? 1 : 0); }
