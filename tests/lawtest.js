// The laws catch their own faults (S0.6-A, LAWTEST; run by tests/check.js). For every law in src/laws.js a small setup
// breaks it on a copy of seed 7 (just after its past is written): the law must report something it did not report
// before, and no law of another group may report anything different (`also` names a law of another group the fault
// cannot help breaking, with the reason). So a law that can never fail, fails here. Laws are called directly, whatever
// their `from`. A setup may return a function that undoes what it changed outside the town (a display function).
//   node tests/lawtest.js   on its own; check.js requires it and calls run(ST, pack)
'use strict';
const YR = 365.25;
const ageOf = (T, p) => (T.day - p.b) / YR;
const live = (T) => T.live.map((id) => T.P[id]);
const first = (arr, f, what) => { if (typeof f === 'string') { what = f; f = () => true; } const x = arr.find(f); if (!x) throw new Error('no ' + what + ' in the test town'); return x; };
// Someone on record who lives away: in nobody's household and not among the living, so only the law under test sees them.
// They came and went in the last ten days (arr and aw), so the ten-year counts, which are exact from S1.2-C (census-n),
// never had them.
function addPerson(T, o) {
  const base = first(T.P, (p) => p.aw && !p.d && p.sp < 0, 'person away');
  const p = JSON.parse(JSON.stringify(base)), id = T.P.length;
  Object.assign(p, { id: id, fn: 'Zed', ln: 'Lawtest' + id, bn: 'Lawtest' + id, pa: [-1, -1], sp: -1, ex: [], kids: [], hh: -1, job: null, r: {}, mem: [], kn: null, ko: null, dn: 0, from: '', came: '', ox: 0,
    dt: -1, dts: 0, g: null, preg: null, after: null, wid: null, wid0: null, reg: -1, d: 0, arr: T.day - 10, aw: T.day - 10, hc: null, eng: 0, sep: 0, fv: null, fe: null, md: 0, mdh: '', sx: 0, sxm: 0, fool: 0, gl: null, lw: 0, lwm: 0, chg: null, tf: -1, tm: -1, tfe: 0, adp: 0, off: 0, cls: 0, ltr: 0 }, o || {});
  Object.assign(p, { low: 0, lw: 0, lwm: 0, aft: null, ment: -1, nodrive: 0, carer: -1 }); // (the one copied may be in a low stretch, S4-C's towns)
  T.P.push(p); return p;
}
// A new event at the end of the record (today, unless d is given), shaped like the last one of its kind.
function addEv(T, k, w, o) {
  o = o || {}; let src = null; for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === k) { src = T.E[i]; break; }
  const e = JSON.parse(JSON.stringify(src || { k: k, w: [], m: 2, h: 12 }));
  e.i = T.eid++; e.d = o.d != null ? o.d : T.day; e.w = w; delete e.c; if (o.x) e.x = o.x; if (o.c) e.c = o.c;
  T.E.push(e); T.ei[e.i] = e; return e;
}
// An empty house for a made-up household: an empty home if the town has one, else the trailer park (which holds many).
const emptyHome = (T) => T.L.find((x) => x.k === 'home' && !x.hh.length && !x.ruin) || first(T.L, (x) => x.k === 'trailer', 'empty house or trailer park');
const unmarried = (T, f) => live(T).filter((p) => p.sp < 0 && p.dt < 0 && !p.sep && f(p));
const nonKin = (ST, a, b) => !ST.kin(a, b) && !ST.step(a, b);

const LAWTEST = {
  // ---- Bodies ----
  'b-mother-age': (ST, T) => { const m = first(T.P, (p) => p.sex === 'f' && p.d === 0 && ageOf(T, p) > 30 && !p.kids.length, 'woman'); const k = addPerson(T, { pa: [m.id, -1], b: m.b + 13 * YR }); m.kids.push(k.id); },
  'b-father-age': (ST, T) => { const mum = (f) => T.P.find((p) => p.sex === 'f' && !p.d && Math.abs(p.b - f.b) < 3 * YR && p.kids.every((id) => Math.abs(T.P[id].b - (f.b + 14 * YR)) > 400)), f = first(T.P, (p) => p.sex === 'm' && !p.d && ageOf(T, p) > 30 && mum(p), 'man with a woman of his age'), m = mum(f); const k = addPerson(T, { pa: [m.id, f.id], b: f.b + 14 * YR }); m.kids.push(k.id); f.kids.push(k.id); },
  'b-mood': (ST, T) => { first(live(T), (p) => ageOf(T, p) > 30, 'grown-up').md = 140; },
  'b-grief': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30 && !(x.gl && x.gl.length) && !(x.rt && x.rt.length), 'grown-up with no grief and no usual'); p.gl = [[p.id, 50, T.day, 'love']]; p.grief = 50; }, // (a grave usual would end with the grief it stands on: p-regular)
  // S7-D: a baby's death on record that names nothing.
  'b-baby-death': (ST, T) => { const m = first(T.P, (p) => p.sex === 'f' && !p.d && ageOf(T, p) > 25 && ageOf(T, p) < 40 && p.kids.every((id) => T.day - T.P[id].b > 700), 'young mother'); const k = addPerson(T, { pa: [m.id, -1], b: T.day - 40 }); k.d = T.day; m.kids.push(k.id); addEv(T, 'death', [k.id], { x: { c: 'a fever', a: 0 } }); },
  'b-pills': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30 && !x.pill, 'grown-up'); p.pill = 2; delete p.why.pills; },
  'b-low': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30 && !x.low, 'grown-up'); p.low = T.day - 30; p.lw = 0; },
  'b-old': (ST, T) => { addPerson(T, { b: T.day - 112 * YR }); },
  'b-born-dead': (ST, T) => { addPerson(T, { b: T.day - 1000, d: T.day - 2000 }); },
  'b-one-death': (ST, T) => { const p = addPerson(T, { b: T.day - 70 * YR, d: T.day }); addEv(T, 'death', [p.id]); addEv(T, 'death', [p.id]); },
  'b-dead-flag': (ST, T) => { const p = addPerson(T, { b: T.day - 70 * YR }); addEv(T, 'death', [p.id]); },
  'b-twins': (ST, T) => { const m = first(T.P, (p) => p.sex === 'f' && ageOf(T, p) > 60 && !p.kids.length, 'older woman'); [30, 30.3].forEach((a) => { const k = addPerson(T, { pa: [m.id, -1], b: Math.round(m.b + a * YR) }); m.kids.push(k.id); }); },
  'b-preg': (ST, T) => { const p = addPerson(T, { sex: 'm', b: T.day - 30 * YR }); p.preg = { due: T.day + 100, fa: -1, told: 0 }; },
  'b-child-job': (ST, T) => { const k = first(live(T), (p) => ageOf(T, p) > 10 && ageOf(T, p) < 13 && !p.job, 'child'), l = first(T.L, (x) => x.biz && !x.biz.pub && !x.biz.closed && x.own >= 0, 'shop'); k.job = { pl: l.i, role: 'clerk' }; l.biz.staff.push(k.id); },
  'b-young-preg': (ST, T) => { const g = first(live(T), (p) => p.sex === 'f' && ageOf(T, p) >= 18.5 && ageOf(T, p) < 44 && !p.preg && p.sp < 0, 'single woman'), b = first(live(T), (p) => p.sex === 'm' && ageOf(T, p) > 30, 'man'); g.preg = { due: T.day + 200, fa: b.id, told: 0, c: Math.round(g.b + 17 * YR) }; },
  'b-birth-orphan': (ST, T) => { const m = first(T.P, (p) => p.sex === 'f' && p.d && !p.off && (p.d - p.b) / YR > 20 && (p.d - p.b) / YR < 50.9 && !p.kids.some((id) => p.d - T.P[id].b < 290), 'woman who died before 50'); m.kids.push(addPerson(T, { pa: [m.id, -1], b: m.d + 1 }).id); },
  'b-father-dead': (ST, T) => { const f = first(T.P, (p) => p.sex === 'm' && p.d && !p.off && (p.d - p.b) / YR > 20 && p.d < T.day - 400, 'man who died'); f.kids.push(addPerson(T, { pa: [-1, f.id], b: f.d + 365 }).id); },
  'b-marry-18': { also: ['t-marry-after', 'k-memory-event'], set: (ST, T) => { const a = addPerson(T, { sex: 'f', b: T.day - Math.round(17 * YR) }), b = addPerson(T, { sex: 'm', b: T.day - Math.round(17.5 * YR) }); addEv(T, 'wedding', [a.id, b.id]); } },
  'b-half-wed': (ST, T) => { const w = first(live(T), (p) => p.sex === 'f' && p.sp >= 0 && T.P[p.sp].sp === p.id && p.pa[1] >= 0 && T.P[p.sp].tf < 0, 'wife with a father on record'); T.P[w.sp].tf = w.pa[1]; },
  'b-half-child': (ST, T) => { const w = first(live(T), (p) => p.sex === 'f' && p.pa[1] >= 0 && p.kids.some((id) => T.P[id].nat && T.P[id].pa[1] >= 0 && !(T.P[id].tf >= 0) && !(T.P[T.P[id].pa[1]].tf >= 0) && T.P[id].pa[0] === p.id), 'mother with a father on record'), k = T.P[w.kids.find((id) => T.P[id].nat && T.P[id].pa[1] >= 0 && !(T.P[id].tf >= 0) && !(T.P[T.P[id].pa[1]].tf >= 0) && T.P[id].pa[0] === w.id)]; T.P[k.pa[1]].tf = w.pa[1]; },
  'b-child-marry': (ST, T) => { let L = unmarried(T, (p) => p.sex === 'f' && ageOf(T, p) >= 13 && ageOf(T, p) < 16); if (!L.length) { L = unmarried(T, (p) => p.sex === 'f' && ageOf(T, p) >= 8 && ageOf(T, p) < 18).slice(0, 1); L.forEach((p) => { p.b = T.day - 5200; }); } /* (a small town has a year with no girl of that age now and then: one a little younger or older stands in) */ const g = first(L, 'girl of 13 to 15'), b = first(unmarried(T, (p) => p.sex === 'm' && ageOf(T, p) >= 13 && ageOf(T, p) < 18 && nonKin(ST, p, g)), 'boy of 13 to 17'); g.sp = b.id; b.sp = g.id; g.ms = b.ms = 0; },
  'b-adult-under18': (ST, T) => { const a = first(live(T), (p) => ageOf(T, p) > 30, 'grown-up'), k = first(live(T), (p) => ageOf(T, p) > 14 && ageOf(T, p) < 16, 'teen'); addEv(T, 'dating', [a.id, k.id]); },
  // (Someone with no usual (S1-B): a usual's reason, such as being retired, would end with the change and p-regular see it.)
  'b-grown-student': (ST, T) => { first(live(T), (p) => ageOf(T, p) > 25 && !p.job && !p.rt, 'grown-up').st = 'student'; },
  // ---- Time ----
  't-before-birth': (ST, T) => { const p = addPerson(T, { b: T.day + 10 }); addEv(T, 'hired', [p.id]); },
  't-after-death': (ST, T) => { const p = addPerson(T, { b: T.day - 70 * YR, d: T.day - 100 }); addEv(T, 'hired', [p.id]); },
  't-cause-order': (ST, T) => { const last = T.E[T.E.length - 1], e = first(T.E, (x) => x.d < last.d - 400 && x.k === 'hired', 'old event'); e.c = (e.c || []).concat([last.i]); },
  't-cause-kept': (ST, T) => { const e = first(T.E, (x) => x.k === 'hired', 'event'); e.c = (e.c || []).concat([T.eid + 5000]); },
  't-future': (ST, T) => { addEv(T, 'hired', [first(live(T), (p) => ageOf(T, p) > 30, 'grown-up').id], { d: T.day + 5 }); },
  't-eid': (ST, T) => { addEv(T, 'hired', [first(live(T), (p) => ageOf(T, p) > 30, 'grown-up').id], { d: T.day - 400 }); },
  't-marry-after': { also: ['b-marry-18'], set: (ST, T) => { const k = first(live(T), (p) => ageOf(T, p) > 11 && ageOf(T, p) < 13, 'child'), a = first(live(T), (p) => ageOf(T, p) > 30, 'grown-up'); addEv(T, 'wedding', [k.id, a.id]); } },
  't-divorce-after': (ST, T) => { const p = first(live(T), (p) => p.sp >= 0 && p.ms && !p.sep, 'married'), q = T.P[p.sp]; p.sep = q.sep = p.ms - 10; },
  't-job-start': (ST, T) => { const p = first(live(T), (p) => p.job && p.job.since != null && ageOf(T, p) > 30, 'worker'); p.job.since = Math.round(p.b + 10 * YR); },
  't-home-since': (ST, T) => { const h = first(T.H, (x) => !x.gone && x.m.length && x.since != null && x.since >= Math.min.apply(null, x.m.map((id) => T.P[id].b)), 'household'); h.since = Math.min.apply(null, h.m.map((id) => T.P[id].b)) - 1000; },
  't-year-table': (ST) => { const wy = ST.WY; ST.WY = (y) => { const w = Object.assign({}, wy(y)); if (y === 1990) w.gas = undefined; return w; }; return () => { ST.WY = wy; }; },
  't-date-words': (ST, T) => { const ds = ST.dateStr; ST.dateStr = (d, l) => (d === T.day ? 'Dec 15, 1900' : ds(d, l)); return () => { ST.dateStr = ds; }; },
  // ---- Family ----
  // Someone their own ancestor is two generations each older than the other: a father younger than his son as well.
  'f-own-ancestor': { also: ['b-father-age'], set: (ST, T) => { const a = addPerson(T, { sex: 'm', b: T.day - 60 * YR }), b = addPerson(T, { sex: 'm', b: T.day - 30 * YR }); a.pa = [-1, b.id]; b.pa = [-1, a.id]; a.kids = [b.id]; b.kids = [a.id]; } },
  'f-close-marriage': (ST, T) => { const ok = (x) => ST.here(x) && ageOf(T, x) > 25 && x.dt < 0 && !x.sep && x.why.sep == null /* (nor somebody separated before: t-divorce-after) */ && !(x.rt && x.rt.length), /* (a usual's reason could end with the marriage) */ p = first(live(T), (x) => ok(x) && ST.sibs(x).some((id) => ok(T.P[id]) && !ST.halfBlood(x, T.P[id])), 'grown brother or sister'), /* (not two with one parent by blood: that is b-half-wed's own fault) */ s = T.P[ST.sibs(p).find((id) => ok(T.P[id]) && !ST.halfBlood(p, T.P[id]))]; p.sp = s.id; s.sp = p.id; p.ms = s.ms = T.day; },
  'f-sibs-parent': (ST, T) => { const p = first(live(T), (x) => x.pa[0] >= 0 && x.kids.length === 0 && ageOf(T, x) > 20, 'grown child'), o = first(live(T), (x) => x.pa[0] >= 0 && x.pa[0] !== p.pa[0] && x.pa[1] !== p.pa[1] && x.id !== p.id && ageOf(T, x) > 20 && !ST.step(x, p) && !ST.step(p, x), 'unrelated person'); T.P[p.pa[0]].kids.push(o.id); },
  'f-two-parents': (ST, T) => { const p = first(live(T), (x) => x.pa[0] >= 0 && x.pa[1] >= 0 && ageOf(T, x) < 50, 'child of two'), o = first(live(T), (x) => ageOf(T, x) > ageOf(T, p) + 20 && p.pa.indexOf(x.id) < 0, 'grown-up'); o.kids.push(p.id); },
  'f-kids-both': (ST, T) => { const p = first(live(T), (x) => x.kids.length > 0, 'parent'); p.kids = p.kids.slice(1); },
  'f-spouse-both': (ST, T) => { const p = first(live(T), (x) => x.sp >= 0 && ageOf(T, x) > 30 && x.ms && (x.ms - Math.max(x.b, T.P[x.sp].b)) / YR >= 18, 'married'), q = first(unmarried(T, (x) => ageOf(T, x) > 30 && nonKin(ST, x, p) && (!p.ms || (p.ms - x.b) / YR >= 18)), 'single'); p.sp = q.id; },
  'f-dead-spouse': (ST, T) => { const p = first(unmarried(T, (x) => ageOf(T, x) > 30 && !x.rt), 'single'), d = first(T.P, (x) => x.d && x.sp < 0 && nonKin(ST, x, p) && x.d - 400 - p.b >= 18 * YR && x.d - 400 - x.b >= 18 * YR, 'dead'); p.sp = d.id; d.sp = p.id; p.ms = d.ms = d.d - 400; },
  'f-widow': (ST, T) => { const p = first(live(T), (x) => x.wid == null && ageOf(T, x) > 30, 'person'); p.wid = first(live(T), (x) => x.id !== p.id, 'living').id; },
  'f-dating-both': (ST, T) => { const p = first(unmarried(T, (x) => ageOf(T, x) > 30), 'single'), q = first(unmarried(T, (x) => ageOf(T, x) > 30 && x.id > p.id && nonKin(ST, x, p)), 'single'); q.dt = p.id; },
  'f-step-dating': (ST, T) => { const L = unmarried(T, (x) => ageOf(T, x) >= 18); let a = null, b = null; L.some((x) => L.some((y) => { if (x.id < y.id && ST.step(x, y)) { a = x; b = y; return true; } return false; })); if (!a) { const M = live(T).filter((x) => x.sp < 0 && !x.sep && ageOf(T, x) >= 18); M.some((x) => M.some((y) => { if (x.id < y.id && ST.step(x, y)) { a = x; b = y; return true; } return false; })); }
    if (!a) throw new Error('no step pair'); [a, b].forEach((x) => { if (x.dt >= 0 && T.P[x.dt].dt === x.id) T.P[x.dt].dt = -1; }); a.dt = b.id; b.dt = a.id; a.dts = b.dts = T.start; },
  'f-sep': (ST, T) => { first(unmarried(T, (x) => ageOf(T, x) > 30), 'single').sep = T.day; },
  'f-child-alone': (ST, T) => {
    const l = emptyHome(T), k = first(live(T), (x) => ageOf(T, x) > 8 && ageOf(T, x) < 12 && x.hh >= 0 && !(x.rt || []).some((r) => r[5] === 'dog'), 'child with no dog to walk') /* (a dog walk would end with the move: law p-regular) */, oh = T.H[k.hh];
    const h = { i: T.H.length, m: [k.id], pl: l.i, sav: 0, own: 0, an: [], ten: 0, since: T.day, gone: 0, why: {}, cg: -1, truck: null, hl: [], pg: [] };
    T.H.push(h); l.hh.push(h.i); oh.m.splice(oh.m.indexOf(k.id), 1); k.hh = h.i;
  },
  'f-names': (ST, T) => { const a = first(live(T), (x) => ageOf(T, x) > 30 && x.after == null, 'person'), b = first(live(T), (x) => x.id !== a.id && x.ln !== a.ln && ST.sibs(x).indexOf(a.id) < 0 && x.after == null, 'person'); b.fn = a.fn; b.ln = a.ln; },
  'f-sib-names': (ST, T) => { const p = first(live(T), (x) => ST.sibs(x).some((id) => ST.here(T.P[id]) && T.P[id].fn !== x.fn), 'brother or sister'), s = T.P[ST.sibs(p).find((id) => ST.here(T.P[id]))]; s.fn = p.fn; },
  // ---- Knowing ----
  'k-before': (ST, T) => { const r = first(T.R, (x) => T.ei[x.ev], 'rumour'); r.born = T.ei[r.ev].d - 10; },
  'k-dead-learn': (ST, T) => { const r = T.R[T.R.length - 1], d = first(T.P, (x) => x.d && x.d < r.born - 30 && r.kn[x.id] == null, 'dead'); r.kn[d.id] = 0; },
  'k-unborn': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 10 && ageOf(T, x) < 20, 'young'), e = first(T.E, (x) => x.d < p.b - 100 && x.k !== 'birth', 'old event'); p.mem.push([e.i, 0]); },
  'k-own-gossip': (ST, T) => { const r = first(T.R, (x) => !x.dead && x.ab.length && x.kn[x.ab[0]] != null, 'rumour its subject knows'), by = first(live(T), (x) => r.ab.indexOf(x.id) < 0, 'teller'); r.v.push({ w: r.ab.slice(), tw: 1, by: by.id }); r.kn[r.ab[0]] = r.v.length - 1; },
  // A parent who heard talk about their own child (kept alive here), with a stance that would have them believe it: the
  // law reads the diary's words (ST.rumorReact), so it fails only because those words now say “I always thought so.”
  'k-parent-rumour': (ST, T) => { let r = null; live(T).some((p) => (p.kn || []).some((ri) => { const x = T.R[ri], s = T.P[x.v[x.kn[p.id]].w[0]]; if (s && s.pa.indexOf(p.id) >= 0) { r = x; return true; } return false; }));
    // A town where no parent has heard talk about their child yet: one hears the first version of a story about theirs.
    if (!r) T.R.some((x, ri) => { const s = x.v && x.v[0] && T.P[x.v[0].w[0]], par = s && s.pa.map((id) => (id >= 0 ? T.P[id] : null)).find((q) => q && !q.d && !q.aw && x.kn[q.id] == null); if (!par) return false; x.kn[par.id] = 0; par.kn = (par.kn || []).concat([ri]); r = x; return true; });
    if (!r) throw new Error('no parent who heard talk about their child'); r.dead = 0; const st = ST.rumorStance; ST.rumorStance = () => 'yes'; return () => { ST.rumorStance = st; }; },
  'k-secret-open': (ST, T) => { const r = first(T.R, (x) => x.pub && T.ei[x.ev] && T.ei[x.ev].x, 'rumour everyone heard'); T.ei[r.ev].x.s = 1; },
  'k-old': (ST, T) => { const r = first(T.R, (x) => x.ab.length && T.P[x.ab[0]], 'rumour'), q = first(live(T), (p) => r.kn[p.id] == null, 'someone who has not heard'); r.old = 1; r.dead = 1; q.ko = (q.ko || []).concat([r.i]); },
  'k-confided': (ST, T) => { const r = first(T.R, (x) => !x.dead, 'living rumour'), q = first(live(T), (p) => r.kn[p.id] == null, 'someone who has not heard'); r.cf = Object.assign({}, r.cf || {}); r.cf[q.id] = r.ab[0] != null ? r.ab[0] : 0; },
  'k-trail': (ST, T) => { const r = first(T.R, (x) => !x.dead && Object.keys(x.kn).length, 'living rumour'), q = first(live(T), (p) => r.kn[p.id] == null, 'someone who has not heard'); r.at = Object.assign({}, r.at || {}); r.at[q.id] = [-1, 12]; },
  'k-rumour-subject': (ST, T) => { T.R[0].ab = T.R[0].ab.concat([T.P.length + 50]); },
  // S2-A: who believes it.
  'k-doubt': (ST, T) => { const r = first(T.R, (x) => !x.dead && Object.keys(x.kn).length, 'rumor'), q = first(live(T), (p) => r.kn[p.id] == null, 'someone who has not heard'); r.dq = r.dq || {}; r.dq[q.id] = 1; },
  // A story that came out (made public here if none has: k-secret-open is of the same group), and someone who is no
  // family of anyone in it still refusing it.
  'k-refuse-out': (ST, T) => { const nk = (x, p) => r0(x, p), r0 = (x, p) => x.kn[p.id] != null && x.ab.indexOf(p.id) < 0 && x.ab.concat(x.v[x.kn[p.id]] ? x.v[x.kn[p.id]].w : []).every((a) => a === p.id || (p.sp !== a && !ST.kin(p, T.P[a])));
    // (S5-D: if no story's hearers include someone who is no kin, someone who is no kin hears the first live story.)
    const fam = (x, p) => x.ab.concat(x.v[x.kn[p.id] || 0] ? x.v[x.kn[p.id] || 0].w : []).some((a) => a !== p.id && (p.sp === a || (p.ex && p.ex.indexOf(a) >= 0) || ST.kin(p, T.P[a])));
    let r = T.R.find((x) => !x.dead && live(T).some((p) => nk(x, p) && !fam(x, p)));
    if (!r) { r = first(T.R, (x) => !x.dead && x.v && x.v.length && live(T).some((p) => x.ab.indexOf(p.id) < 0 && !fam(x, p)), 'rumor someone who is no kin could hear'); const p0 = live(T).find((p) => r.ab.indexOf(p.id) < 0 && !fam(r, p)); r.kn[p0.id] = 0; }
    const q = live(T).find((p) => nk(r, p) && !fam(r, p)); r.pub = 1; r.no = r.no || {}; r.no[q.id] = 1; },
  // (A quiet story about someone living; if nobody but them has heard it in the test town, someone living hears it.)
  // (k-defend, S6-B: never someone the law leaves out, a husband or wife who must face it.)
  'k-defend': (ST, T) => { const r = first(T.R, (x) => !x.dead && !x.pub && x.ab.length && x.ab.every((id) => !T.P[id].d), 'quiet rumor'); if (!Object.keys(r.kn).some((k) => r.ab.indexOf(+k) < 0 && !(r.no && r.no[k]) && T.P[+k] && !T.P[+k].d && !T.P[+k].cf && !r.ab.some((a) => T.P[a] && (T.P[a].sp === +k || (T.P[+k].ex && T.P[+k].ex.indexOf(a) >= 0))))) { const o = T.P[T.live.find((id) => r.ab.indexOf(id) < 0 && !T.P[id].aw && !T.P[id].cf && !r.ab.some((a) => T.P[a] && (T.P[a].sp === id || (T.P[id].ex && T.P[id].ex.indexOf(a) >= 0))))]; r.kn[o.id] = 0; (o.kn = o.kn || []).push(r.i); } const q = +Object.keys(r.kn).find((k) => r.ab.indexOf(+k) < 0 && !(r.no && r.no[k]) && T.P[+k] && !T.P[+k].d && !T.P[+k].cf && !r.ab.some((a) => T.P[a] && (T.P[a].sp === +k || (T.P[+k].ex && T.P[+k].ex.indexOf(a) >= 0)))); addEv(T, 'defend', [q, r.ab[0], r.ab[0]], { x: { r: r.i }, c: [r.ev] }); },
  'k-memory-event': (ST, T) => { first(live(T), (x) => x.mem && x.mem.length, 'person with memories').mem.push([T.eid + 5000, 0]); },
  // ---- Place ----
  'p-spot': (ST, T) => { T.spots.county = { n: 1, bad: 3, dead: 0, evs: [], name: 'Raines Bend', ev: T.eid + 5000, rail: 0 }; },
  'p-honor': (ST, T) => { const l = first(T.L, (x) => x.k === 'park', 'park'); ST.kset(l, 'hon').hon = [['green', live(T)[0].id, T.eid + 5000]]; },
  'p-editor': (ST, T) => { T.ed.fued = [T.P.length + 50]; },
  's-photo': (ST, T) => { T.ph.push({ ev: T.foundEv, d: T.day, who: [T.P.length + 50], pl: -1, by: -1, at: '' }); },
  's-lore-teller': (ST, T) => { T.lore = (T.lore || []).concat([{ ev: T.foundEv, lv: 1, t: [T.P.length + 50], wit: 0, q: 0, g: 0 }]); },
  'p-closed-shop': (ST, T) => { const l = first(T.L, (x) => x.biz && !x.biz.pub && !x.biz.closed && x.biz.staff.length && x.k !== 'farm', 'shop with staff'); l.biz.closed = T.day; l.biz.cash = 0; },
  'p-job-books': (ST, T) => { const l = first(T.L, (x) => x.biz && x.biz.staff.length, 'staffed place'); l.biz.staff = l.biz.staff.slice(1); },
  'p-mentor': (ST, T) => { const p = first(live(T), (x) => x.job && x.ment < 0, 'worker'); p.ment = p.id; },
  'p-church': (ST, T) => { first(T.H, (h) => !h.gone && h.m.length, 'household').cg = 5; },
  'b-draft': (ST, T) => { first(live(T), (p) => p.sex === 'f', 'woman').dn = 12; },
  't-missing': (ST, T) => { const p = addPerson(T, { b: T.day - 40 * YR, aw: T.day - 900, awWhy: ST.MISSW }); p.sex = 'm'; p.awEv = addEv(T, 'missing', [p.id], { d: T.day - 900, x: { war: 'Vietnam' } }).i; addEv(T, 'visit', [p.id], { d: T.day - 5 }); },
  'p-stone': (ST, T) => { T.stone.push([first(live(T), (p) => !p.d, 'living person').id, 1970, 'Vietnam', 0]); },
  'f-cousin-couple': (ST, T) => { const ok = (x) => ST.here(x) && ageOf(T, x) > 20 && x.sp < 0 && x.dt < 0, L = live(T).filter(ok), a = first(L, (x) => L.some((y) => y !== x && Math.abs(ageOf(T, x) - ageOf(T, y)) < 15 && ST.kin(x, y) === ''), 'two single grown-ups'), b = L.find((y) => y !== a && Math.abs(ageOf(T, a) - ageOf(T, y)) < 15 && ST.kin(a, y) === ''); a.dt = b.id; b.dt = a.id; a.dts = b.dts = T.day;
    // (A shared grandmother, through a parent each who has nobody on record.)
    // (Her children must be far enough apart to be hers, or b-twins speaks up too: S20 PREP.)
    const ps = [a, b].map((x) => T.P[x.pa.find((id) => id >= 0 && T.P[id].pa.every((g) => g < 0))]), apart = (x) => { const B = x.kids.map((k) => T.P[k].b).concat(ps.filter((q) => x.kids.indexOf(q.id) < 0).map((q) => q.b)).sort((m, n) => m - n); return B.every((v, i) => !i || v - B[i - 1] > 300); }; let G = T.P.find((x) => x.d && x.sex === 'f' && ps[0] && ps[1] && apart(x) && (ps[0].b - x.b) / 365.25 > 17 && (ps[1].b - x.b) / 365.25 > 17 && (ps[0].b - x.b) / 365.25 < 44 && (ps[1].b - x.b) / 365.25 < 44 && ps.indexOf(x) < 0);
    if (ps[0] && ps[1] && ps[0] !== ps[1] && G) ps.forEach((x) => { x.pa = [G.id, -1]; if (G.kids.indexOf(x.id) < 0) G.kids.push(x.id); }); else { const LV = live(T).filter((x) => ageOf(T, x) > 20), isC = (x, y) => y !== x && ST.kin(x, y) === 'cousin', p2 = first(LV, (x) => LV.some((y) => isC(x, y)), 'two grown first cousins'); a.dt = b.dt = -1; const c = LV.find((y) => isC(p2, y)); p2.dt = c.id; c.dt = p2.id; p2.dts = c.dts = T.day; } },
  'p-bought': (ST, T) => { first(T.L, (l) => l.k === 'home' && l.hh.length, 'house').bo = 1; },
  't-weather-book': (ST, T) => { delete T.wyH[T.wy.y - 3]; },
  'p-grave': (ST, T) => { T.gr.push([first(live(T), (p) => !p.d, 'living person').id, 2000, 0, -1]); },
  'm-farm-debt': (ST, T) => { const own = T.L.filter((l) => l.k === 'farm').map((l) => l.fh); first(T.H, (h) => !h.gone && h.m.length && own.indexOf(h.i) < 0, 'household').fd = 5000; },
  'p-strike': (ST, T) => { first(live(T), (p) => p.job && p.job.pl !== T.millId, 'worker elsewhere').stk = T.day; },
  'p-side': (ST, T) => { const l = first(T.L, (x) => x.k === 'home' && !x.side, 'house'), d = first(T.P, (x) => x.d, 'dead person'); l.side = { k: 'Small engines', since: T.day - 400, ev: -1, by: d.id }; },
  'k-after': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30 && !x.aft, 'grown-up'); p.aft = ['wed', T.eid + 9999, T.day + 100]; },
  'p-owner': (ST, T) => { const l = first(T.L, (x) => x.biz && !x.biz.pub && !x.biz.closed && x.own >= 0 && x.k !== 'mill' && x.k !== 'dollar', 'owned shop'); l.own = -1; },
  'p-overfull': (ST, T) => { const l = first(T.L, (x) => (x.k === 'apts' || x.k === 'trailer') && x.hh.length, 'apartments'); l.cap = l.hh.length - 1; },
  'p-two-hh': (ST, T) => { const a = first(T.L, (x) => x.k === 'home' && x.hh.length === 1, 'house'), b = first(T.L, (x) => x.k === 'home' && x.hh.length === 1 && x !== a, 'house'); a.hh.push(b.hh[0]); },
  'p-ruin': (ST, T) => { first(T.L, (x) => x.k === 'home' && x.hh.length, 'house').ruin = 1; },
  'p-regular': (ST, T) => { first(live(T), (x) => ageOf(T, x) > 30, 'grown-up').reg = first(T.L, (x) => x.k === 'home', 'house').i; },
  'p-one-kind': (ST, T) => { const sh = T.L.filter((x) => x.biz && !x.biz.pub && !x.biz.closed && x.k !== 'farm' && x.k !== 'mill'); sh[1].k = sh[0].k; },
  'p-home': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30 && T.H[x.hh].m.some((id) => T.P[id].b < x.b), 'person not the oldest at home'); const h = T.H[p.hh]; h.m.splice(h.m.indexOf(p.id), 1); },
  'p-live-list': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 40 && x.sp < 0 && !x.kids.length && T.H[x.hh].m.length === 1, 'person living alone'); T.live.splice(T.live.indexOf(p.id), 1); },
  'p-school': (ST, T) => { first(live(T), (x) => ageOf(T, x) > 9 && ageOf(T, x) < 11, 'child').st = 'child'; },
  'p-council': (ST, T) => { T.council.seats[0] = first(T.P, (x) => x.aw && !x.d, 'person away').id; },
  // ---- Money ----
  'm-finite': (ST, T) => { first(T.H, (x) => !x.gone && x.m.length, 'household').sav = NaN; },
  'm-budget': (ST, T) => { T.bud.cash = 500000; },
  'm-loan-people': (ST, T) => { T.D.push({ i: T.D.length, a: T.P.length + 50, b: T.live[0], bh: -1, amt: 100, d: T.day, ev: -1, paid: 0, bad: 0 }); },
  'm-loan-living': (ST, T) => { const d = first(T.P, (x) => x.d && T.day - x.d > 400, 'dead'); T.D.push({ i: T.D.length, a: T.live[0], b: d.id, bh: -1, amt: 100, d: d.d - 100, ev: -1, paid: 0, bad: 0 }); },
  'm-gone-cash': (ST, T) => { first(T.H, (x) => x.gone && !x.sav, 'household gone').sav = 5; },
  // The ledger's laws judge a town only while a test keeps its ledger (ST.TEST.ledger); each test turns one on and off.
  'm-ledger': (ST, T) => { ST.TEST.ledger = require('./ledger.js').fresh(ST, T); first(T.H, (x) => !x.gone && x.m.length, 'household').sav += 100; return () => { delete ST.TEST.ledger; }; },
  'm-pocket': (ST, T) => { addPerson(T, { b: T.day - 40 * YR, pk: 12, can: 0 }); },
  'm-holder-gone': (ST, T) => { ST.TEST.ledger = require('./ledger.js').fresh(ST, T); const h = first(T.H, (x) => x.gone && !x.sav, 'household gone'); h.gone = T.day; h.sav = 5; return () => { delete ST.TEST.ledger; }; },
  // (A town with no closed shop gets one: a copy of a shop, closed long ago, off the edge of the map, with nobody in it.)
  'm-closed-cash': (ST, T) => { let l = T.L.find((x) => x.biz && !x.biz.pub && x.biz.closed); if (!l) { const src = first(T.L, (x) => x.biz && !x.biz.pub && x.k !== 'mill' && x.k !== 'farm' && x.k !== 'garage' && x.k !== 'motel', 'shop'); l = JSON.parse(JSON.stringify(src)); Object.assign(l, { i: T.L.length, n: 'Lawtest Shop', x: -400, y: -400, st: 'Lawtest Rd', z: 'edge', own: -1, hh: [], was: [] }); Object.assign(l.biz, { staff: [], closed: T.day - 900, cash: 0 }); T.L.push(l); } l.biz.cash = (l.biz.cash || 0) + 100; },
  'm-negative': (ST, T) => { first(T.H, (x) => !x.gone && x.m.length && !(x.why && x.why.broke != null) && !T.D.some((d) => d.bh === x.i), 'household').sav = -20000; },
  'm-price': (ST, T) => { first(T.L, (x) => x.biz && x.biz.pr != null, 'shop with prices').biz.pr = 0; },
  // ---- Story ----
  's-case-ends': (ST, T) => { first(T.cases, (c) => T.day - c.d > 4 * YR, 'old case').st = 'trial'; },
  's-engaged': (ST, T) => { const e = first(T.E.slice().reverse(), (x) => x.k === 'engaged' && T.day - x.d > 4 * YR, 'old engagement'), later = T.E.reduce((o, x) => { if (x.k === 'engaged' && x.d > e.d) x.w.forEach((id) => { o[id] = 1; }); return o; }, {}), ok = (x) => x.b < e.d - 25 * YR && !x.eng && !later[x.id], p = first(unmarried(T, ok), 'single'), q = first(unmarried(T, (x) => ok(x) && x.id > p.id && x.sex !== p.sex && nonKin(ST, x, p)), 'single'); e.w = [p.id, q.id]; p.dt = q.id; q.dt = p.id; p.dts = q.dts = e.d; p.eng = q.eng = 1; },
  's-house-argue': (ST, T) => { first(T.L, (x) => x.k === 'home', 'house').hold = { d: T.day - 2000 }; },
  's-feud-cause': (ST, T) => { delete first(T.E, (x) => x.k === 'feud' && x.c && x.c.length, 'feud').c; },
  's-words': (ST, T) => { addEv(T, 'nosuchkind', [T.live[0]]); },
  's-cause-kinds': (ST, T) => { delete first(T.E, (x) => x.k === 'fender' && x.c && x.c.length, 'fender bender').c; },
  's-wreck-witness': (ST, T) => { T.P[first(T.E, (x) => x.k === 'crash', 'wreck').w[0]].drv = -1; },
  's-stoplight': (ST, T) => { T.council.issues.push({ k: 'stoplight', born: T.day, ev: first(T.E, (x) => x.k === 'hired', 'event').i, tries: 0 }); },
  's-promise': (ST, T) => { const w = first(T.W, (x) => !x.st && x.due < T.day + 5000, 'open promise'); w.due = T.day - 800; },
  's-alone-case': (ST, T) => { T.cases[0].ev = T.eid + 5000; },
  // ---- Population ----
  'n-range': (ST) => { const b = ST.LAWS.bounds; ST.LAWS.bounds = () => [1000, 2000]; return () => { ST.LAWS.bounds = b; }; },
  'n-floors': (ST, T) => { T.bud.hist = T.bud.hist.concat([-1, -1, -1, -1, -1, -1, -1, -1, -1, -1]); },
  'm-move-why': (ST, T) => { const e = first(T.E, (x) => (x.k === 'left' || x.k === 'arrived') && x.w.length && x.d > T.day - 3650, 'a move'); e.x.rs = 'nope'; },
  'census-n': (ST, T) => { const r = T.cen[T.cen.length - 1]; r.n += 400; r.age[5] += 400; },
  'k-job': (ST, T) => { const p = first(live(T), (x) => ST.age(x, T.day) > 30, 'grown-up'), k = first(live(T), (x) => x !== p && ST.age(x, T.day) < 14, 'child'); p.kw = [[k.id, 'drink', -1, T.day, 0]]; },
  'p-register': (ST, T) => { const l = first(T.L, (x) => x.k === 'garage' && x.biz && !x.biz.closed, 'garage'); ST.kset(l.biz, 'reg').reg = [[T.day - 5, 1, 'fair', 3, -1]]; },
  't-plan': (ST, T) => { const p = T.live.map((i) => T.P[i]).find((q) => ST.age(q) > 30); p.plan = { k: 'house', ty: '', steps: [['save', 0, -1, -1, 0], ['find', 1, -1, -1, T.day - 4], ['loan', 0, -1, -1, 0], ['move', 0, -1, -1, 0]], since: T.day - 9, ev: -1, at: T.day, nx: T.day, lot: -1, ln: 0 }; },
  'm-lent': (ST, T) => { const a = T.live[0], b = T.live[1]; ST.kset(T, 'lent').lent = [[a, b, 'ladder', T.day - 9, 21, -1, 0], [a, b, 'ladder', T.day - 5, 21, -1, 0]]; },
  'p-bays': (ST, T) => { const l = first(T.L, (x) => x.k === 'garage' && x.biz && !x.biz.closed, 'garage'); ST.kset(l.biz, 'bay').bay = [[T.V[0].i, T.day - 5, 0, T.day + 3, -1, 200, 5, 0], [T.V[0].i, T.day - 5, 0, T.day + 3, -1, 200, 5, 0]]; },
  'p-checks': (ST, T) => { const l = first(T.L, (x) => x.k === 'grocery' && x.biz && !x.biz.closed, 'grocery'); ST.kset(l.biz, 'bc').bc = [[T.live[0], 40, T.day - 5, 0, T.foundEv]]; },
  'p-mill': (ST, T) => { const b = T.L[T.millId].biz; if (!b.cu.length) b.cu.push([0, 0.3, T.day + 900, -1]); b.cu.push(b.cu[0].slice()); },
  'p-cars': (ST, T) => { const h = T.H.filter((x) => !x.gone && x.truck); h[1].truck = { v: h[0].truck.v }; },
  'p-animals': (ST, T) => { const a = T.A.find((x) => !x.d && x.hh >= 0); T.H[a.hh].an = T.H[a.hh].an.filter((i) => i !== a.i); },
  'n-households': (ST, T) => { const l = emptyHome(T); T.H.push({ i: T.H.length, m: [], pl: l.i, sav: 0, own: 0, an: [], ten: 0, since: T.day, gone: 0, why: {}, cg: -1, truck: null, hl: [], pg: [] }); l.hh.push(T.H.length - 1); },
  'n-groups': (ST, T) => { const p = first(live(T), (x) => ageOf(T, x) > 30, 'grown-up'), g = first(T.G, (x) => !x.gone && x.m.indexOf(p.id) < 0, 'circle'); p.g = (p.g || []).concat([g.i]); }
};

// Each law's full answer (not cut at 12), as a sorted list of what it says.
// what: the sorted lines; who: the sorted people (names change when a test renames someone, ids do not).
function answers(ST, T) { const out = {}, keep = ST.T; ST.T = T; try { ST.LAWS.forEach((x) => { let r; try { r = x.check(T) || []; } catch (e) { r = [{ what: 'threw ' + e.message, who: [] }]; } out[x.id] = { what: r.map((g) => g.what).sort(), who: r.map((g) => (g.who || []).join(',')).sort().join(';') }; }); } finally { ST.T = keep; } return out; }

// What a law's line must never hold: a missing value, an arrow, a raw number of an event or household, the old
// "label: name" form, or "their" where the person's own his or her belongs.
const UNPLAIN = /undefined|NaN|null|\[object|<-|\b(event|household|kind) \d|^[a-z -]+: |\btheir own\b/;
// Runs every test on copies of the town in `pack`. Answers a list of failures (empty when every law catches its fault).
function run(ST, pack) {
  const fails = [], keepT = ST.T, keepC = ST.C;
  try {
    // A town whose talk has all died down (every rumour dead, as seed 7 can be just after its past) gets its newest few
    // stories back on their feet first, so the Knowing laws have talk to break; the base answers use the same town.
    { const T0 = ST.unpack(pack); if (T0.R && T0.R.length && !T0.R.some((r) => !r.dead)) { T0.R.filter((r) => r.ab.length && r.ab.every((id) => T0.P[id] && !T0.P[id].d)).slice(-6).forEach((r) => { r.dead = 0; }); pack = ST.pack(); } }
    const base = answers(ST, ST.unpack(pack));
    ST.LAWS.forEach((law) => { if (!LAWTEST[law.id]) fails.push('law ' + law.id + ' has no test that breaks it'); });
    Object.keys(LAWTEST).forEach((id) => {
      const law = ST.LAWS.byId(id); if (!law) { fails.push('LAWTEST names ' + id + ', which is not a law'); return; }
      const t = typeof LAWTEST[id] === 'function' ? { set: LAWTEST[id] } : LAWTEST[id];
      const T = ST.unpack(pack); let undo = null, got;
      try { undo = t.set(ST, T); got = answers(ST, T); } catch (e) { fails.push('law ' + id + ': its test could not break the town: ' + e.message); return; } finally { if (typeof undo === 'function') undo(); }
      const was = {}; base[id].what.forEach((w) => { was[w] = (was[w] || 0) + 1; });
      const fresh = got[id].what.filter((w) => { if (was[w]) { was[w]--; return false; } return true; });
      if (!fresh.length) fails.push('law ' + id + ' did not catch its own fault');
      // The lines are shown to the player under the law: plain words, no ids, codes or missing values.
      fresh.forEach((w) => { if (UNPLAIN.test(w)) fails.push('law ' + id + ' says something that is not plain words: ' + w); });
      ST.LAWS.forEach((o) => { if (o.group === law.group || (t.also || []).indexOf(o.id) >= 0) return; if (got[o.id].who !== base[o.id].who) fails.push('law ' + id + '’s fault also changed ' + o.id + ' (another group): ' + (got[o.id].what.filter((w) => base[o.id].what.indexOf(w) < 0)[0] || 'fewer answers')); });
    });
  } finally { ST.T = keepT; ST.C = keepC; }
  return fails;
}
module.exports = { LAWTEST, run, answers };
if (require.main === module) {
  ['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'words', 'audit', 'laws'].forEach((f) => require('../src/' + f + '.js'));
  const { found } = require('./found.js'); found(7); const t = Date.now(), f = run(global.ST, global.ST.pack());
  f.forEach((m) => console.log('FAIL', m));
  console.log(f.length ? f.length + ' problems' : 'Each of the ' + global.ST.LAWS.length + ' laws catches its own fault (' + ((Date.now() - t) / 1000).toFixed(1) + ' s).');
  if (f.length) process.exit(1);
}
