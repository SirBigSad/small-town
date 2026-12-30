// Small Town: the laws of the town (Y75). About 80 plain rules that every town must keep: nobody older than 110, nobody
// knowing about a thing before it happened, no shop with two owners' worth of nobody, and so on. Each law is pure and
// only reads the town; none rolls the dice. The Town health check shows them, and every test that founds a town
// (tests/check.js, many.js, real.js, the bottle) fails on a broken one.
//   ST.LAWS = [{ id, group, words, from, on, check(T) -> [{ who: [ids], what }] }]
//   from: the town rules version (ST.SIM) from which the law holds. A town is judged by the laws with from <= T.sim (the
//         version it was founded in); the others are "not for this town". opts.sim overrides it (the tests use ST.SIM).
//   on:   'state' (judges what is there now) or 'events' (judges the record). From S1 (T.vd) a town upgraded through a
//         law's `from` is judged by it: a state law from the upgrade day on, an events law on events from T.vd[from]
//         (the town's own record of the day each version step ran, given to the law as T.lawFrom; opts.sim switches this off).
//   ST.lawCheck(T, opts) -> { ok: [ids], broken: [{ id, words, who, what, n }], skipped: [ids], pc: [ids] } (at most 12
//   who/what each; pc: laws this town cannot be judged by here, the ledger's laws without a ledger, counted neither way)
// Display and tests only: index.html (after audit.js), tests/screens.js, check.js, many.js, real.js, bottle.js. Never
// loaded by a worker and never read by a sim file.
(function (ST) {
  'use strict';
  const YR = 365.25;
  const GROUPS = [['b', 'Bodies'], ['t', 'Time'], ['f', 'Family'], ['k', 'Knowing'], ['p', 'Place'], ['m', 'Money'], ['s', 'Story'], ['n', 'Population']];
  const L = [];
  const law = (id, group, words, from, on, check) => { L.push({ id: id, group: group, words: words, from: from, on: on, check: check }); };
  const nm = (p) => (p ? ST.full(p) : 'someone');
  const ageAt = (p, day) => (day - p.b) / YR;
  const fl = (x) => Math.floor(x);
  const money = (n, T) => (ST.cash ? ST.cash(Math.round(n), T.day) : '$' + Math.round(n));
  const yr = (day) => ST.year(day);
  const live = (T) => T.live.map((id) => T.P[id]);
  const herep = (p) => !!p && !p.d && !p.aw;
  const evName = (e) => { const t = ST.text ? ST.text(e) : e.k; return t && t.length > 90 ? t.slice(0, 87) + '…' : t; };
  // Kin by blood, as ST.kin names them, whether or not the two are married (ST.kin answers 'spouse' first).
  const blood = (a, b) => { const s = a.sp; if (s !== b.id) return ST.kin(a, b); a.sp = -1; try { return ST.kin(a, b); } finally { a.sp = s; } };
  const shops = (T) => T.L.filter((l) => l.z === 'main' && l.biz && !l.biz.pub && !l.biz.closed).length;
  // Which events are kept: the oldest kept id (events before it were let go by the town's memory).
  const his = (p) => (p && p.sex === 'f' ? 'her' : 'his'), him = (p) => (p && p.sex === 'f' ? 'her' : 'him');
  const hhName = (T, h) => (h && h.m.length && T.P[h.m[0]] ? 'the ' + T.P[h.m[0]].ln + ' household' : 'a household');
  const kept0 = (T) => { for (let i = 0; i < T.E.length; i++) if (T.ei[T.E[i].i]) return T.E[i].i; return Infinity; };

  // ---------- Bodies ----------
  // Moods and strain (S2-A, R10, R15): in range, and none carried by the dead.
  law('b-mood', 'b', 'Every mood is between -100 and 100 and every strain between 0 and 100, and the dead carry neither', 8, 'state', (T) => {
    const out = []; T.P.forEach((p) => { const md = p.md || 0, sx = p.sx || 0;
      if (!(md >= -100 && md <= 100) || !(sx >= 0 && sx <= 100)) out.push({ who: [p.id], what: nm(p) + ' has a mood of ' + md + ' and a strain of ' + sx });
      else if (p.d && (md || sx || p.mdh)) out.push({ who: [p.id], what: nm(p) + ' died but still carries a mood' }); });
    return out;
  });
  // Grief and the low stretch (S2-B, R11, R12): grief is for the dead and adds up; a low stretch has a start and a depth.
  law('b-grief', 'b', 'Everyone grieved is dead, nobody grieves more than four at once, and the grief adds up', 8, 'state', (T) => {
    const out = []; T.P.forEach((p) => { const g = p.gl; if (!g) return;
      if (p.d) out.push({ who: [p.id], what: nm(p) + ' died but still grieves' });
      else if (g.length > 4 || g.some((x) => !T.P[x[0]] || !T.P[x[0]].d || x[1] < 10) || g.reduce((a, x) => a + x[1], 0) !== p.grief) out.push({ who: [p.id], what: nm(p) + ' grieves someone not dead, or more than four, or the grief does not add up' }); });
    return out;
  });
  law('b-low', 'b', 'A low stretch began on a day that has come, is 1, 2 or 3 deep, and nobody dead is in one', 8, 'state', (T) => {
    const out = []; T.P.forEach((p) => { const lo = p.low || 0, lw = p.lw || 0;
      if (p.d && (lo || lw)) out.push({ who: [p.id], what: nm(p) + ' died in a low stretch that never ended' });
      else if ((lo > 0) !== (lw > 0) || lw > 3 || lo > T.day) out.push({ who: [p.id], what: nm(p) + ' is in a low stretch ' + (lo > T.day ? 'that has not begun' : 'with no depth or no start') }); });
    return out;
  });
  // Pills (S2-C, R43): 0 to 3, only for grown-ups, never for the dead, and with the event that started them on record.
  law('b-pills', 'b', 'Nobody is on the pills before 18 or after dying, or without the injury that started it', 8, 'state', (T) => {
    const out = []; T.P.forEach((p) => { const v = p.pill || 0; if (!v) return;
      if (p.d) out.push({ who: [p.id], what: nm(p) + ' died but is still on the pills' });
      else if (v > 3 || v < 0 || ageAt(p, T.day) < 18) out.push({ who: [p.id], what: nm(p) + ' is on the pills at ' + v + ', aged ' + fl(ageAt(p, T.day)) });
      else if (p.why.pills == null || !T.ei[p.why.pills]) out.push({ who: [p.id], what: nm(p) + ' is on the pills with nothing on record that started it' }); });
    return out;
  });
  law('b-mother-age', 'b', 'No mother is under 16 or over 50 when her baby is born', 1, 'state', (T) => {
    const out = []; T.P.forEach((c) => { const m = c.pa[0] >= 0 ? T.P[c.pa[0]] : null; if (!m || c.adp) return; const a = ageAt(m, c.b); if (a >= 51 && (T.sim || 1) < 17 && c.b < T.founded) return; /* founding families before S11-D had some */ if (a < 16 || a >= 51) out.push({ who: [m.id, c.id], what: nm(m) + ' was ' + fl(a) + ' when ' + nm(c) + ' was born' }); }); return out;
  });
  // A town from before version v, upgraded since: what happened before the upgrade was made by other rules (S9-C).
  const before = (T, v, d) => (T.sim || 1) < v && T.vd && T.vd[v] != null && d < T.vd[v];
  law('b-father-age', 'b', 'No father is under 16, and when the mother is under 18 the father is 16 to 19', 14, 'state', (T) => {
    const out = []; T.P.forEach((c) => {
      const f = c.pa[1] >= 0 ? T.P[c.pa[1]] : null, m = c.pa[0] >= 0 ? T.P[c.pa[0]] : null; if (!f || c.adp || before(T, 14, c.b)) return; const a = ageAt(f, c.b);
      if (a < 16) out.push({ who: [f.id, c.id], what: nm(f) + ' was ' + fl(a) + ' when ' + nm(c) + ' was born' });
      else if (m && ageAt(m, c.b) < 18 && a >= 20) out.push({ who: [f.id, m.id, c.id], what: nm(c) + '’s mother ' + nm(m) + ' was ' + fl(ageAt(m, c.b)) + ' and the father, ' + nm(f) + ', ' + fl(a) });
    }); return out;
  });
  // b-old and t-after-death held in 40 towns after two years, but the 200-year run (tests/long.js, S0.6-B) broke them:
  // someone reached 111-133 (seeds 3, 7, 11), and talk named the dead at the diner (seed 7, year 20). From 6: S1.2-C ends
  // every life by the 106th birthday (away too) and talk, gossip, the fire brigade and the choir no longer name the dead.
  law('b-old', 'b', 'Nobody lives past 110', 6, 'state', (T) => T.P.filter((p) => ((p.d || T.day) - p.b) / YR > 110).map((p) => ({ who: [p.id], what: nm(p) + ' reached ' + fl(((p.d || T.day) - p.b) / YR) })));
  law('b-born-dead', 'b', 'Nobody dies before being born', 1, 'state', (T) => T.P.filter((p) => p.d && p.d < p.b).map((p) => ({ who: [p.id], what: nm(p) + ' died ' + (p.b - p.d) + ' days before being born' })));
  law('b-one-death', 'b', 'Each person dies once', 1, 'events', (T) => {
    const seen = {}, out = []; T.E.forEach((e) => { if (e.k !== 'death' || !e.w.length) return; const p = T.P[e.w[0]]; if (!p) return; if (seen[p.id]) out.push({ who: [p.id], what: nm(p) + ' died twice, ' + (yr(seen[p.id]) === yr(e.d) ? 'both in ' + yr(e.d) : 'in ' + yr(seen[p.id]) + ' and ' + yr(e.d)) }); seen[p.id] = e.d; }); return out;
  });
  law('b-dead-flag', 'b', 'The dead are marked dead and are not counted among the living', 1, 'state', (T) => {
    const out = [], lv = {}; T.live.forEach((id) => { lv[id] = 1; });
    T.E.forEach((e) => { if (e.k !== 'death' || !e.w.length) return; const p = T.P[e.w[0]]; if (p && !p.d) out.push({ who: [p.id], what: nm(p) + ' has a death on record but is not marked dead' }); });
    T.P.forEach((p) => { if (p.d && lv[p.id]) out.push({ who: [p.id], what: nm(p) + ' is dead but still counted among the living' }); });
    return out;
  });
  // S7-D (Y4): a child who dies under five is a death in a family, on record from the birth or the parents' wedding.
  law('b-baby-death', 'b', 'Every death of a child under five cites the birth, or the parents’ wedding', 13, 'events', (T) => T.E.filter((e) => {
    if (e.k !== 'death' || !e.x || !(e.x.a < 5) || !e.w.length) return false; const p = T.P[e.w[0]]; if (!p) return false;
    const c = e.c || [], wed = (x) => { const w = T.ei[x]; return !!(w && w.k === 'wedding' && p.pa.every((id) => id < 0 || w.w.indexOf(id) >= 0)); };
    if (c.some((x) => x === p.bEv || wed(x))) return false;
    return !!(p.bEv && T.ei[p.bEv]) || !c.length;
  }).map((e) => ({ who: [e.w[0]], what: nm(T.P[e.w[0]]) + ' died a child, and the death names neither the birth nor the parents’ wedding' })));
  law('b-twins', 'b', 'A mother’s babies born less than 280 days apart are twins, born the same day', 6, 'state', (T) => {
    // A town upgraded to these rules is judged on the children who came after (born, or arrived with a family): the ones
    // made before were made under the old ones (S1.2-C fixed how founding and newcomer families space their children).
    const up = (T.sim || 1) < 6 && T.vd && T.vd[6] != null ? T.vd[6] : -Infinity, came = (k) => Math.max(k.b, k.arr || k.b);
    const out = []; T.P.forEach((m) => { if (m.sex !== 'f' || m.kids.length < 2) return; const ks = m.kids.map((id) => T.P[id]).filter((k) => k && k.pa[0] === m.id && !k.adp).sort((a, b) => a.b - b.b); for (let i = 1; i < ks.length; i++) { const g = ks[i].b - ks[i - 1].b; if (g > 0 && g < 280 && came(ks[i]) >= up) out.push({ who: [m.id, ks[i - 1].id, ks[i].id], what: nm(m) + ' had ' + nm(ks[i - 1]) + ' and ' + nm(ks[i]) + ' ' + g + ' days apart' }); } }); return out;
  });
  law('b-preg', 'b', 'Only women carry a baby, one at a time, by a father on record', 6, 'state', (T) => {
    const out = []; T.P.forEach((p) => { const g = p.preg; if (!g) return; if (p.sex !== 'f') out.push({ who: [p.id], what: nm(p) + ' is expecting but is not a woman' }); else if (Array.isArray(g) || !(g.due > 0)) out.push({ who: [p.id], what: nm(p) + ' is expecting more than once' }); else if (g.fa >= 0 && !T.P[g.fa]) out.push({ who: [p.id], what: nm(p) + '’s baby has a father nobody knows of' }); else if (p.d) out.push({ who: [p.id], what: nm(p) + ' died while expecting and is still expecting' }); }); return out;
  });
  // S8-A (R40, R23): a baby on the way under 18, and half brothers and sisters by blood.
  law('b-young-preg', 'b', 'A baby on the way with anyone under 18: only a girl of 16 or 17 and the boy she was going with, 16 to 19', 14, 'state', (T) => {
    const out = [], judge = (m, f, day) => {
      if (!m || !f) return; const a = ageAt(m, day), b = ageAt(f, day); if (a >= 18 && b >= 18) return;
      if (a >= 16 && a < 18 && b >= 16 && b < 20 && Math.abs(m.b - f.b) <= 805) return;
      out.push({ who: [m.id, f.id], what: nm(m) + ', ' + fl(a) + ', and ' + nm(f) + ', ' + fl(b) + ', are expecting' });
    };
    T.P.forEach((p) => { if (p.preg && p.preg.c && !p.d && !before(T, 14, p.preg.c)) { judge(p, T.P[p.preg.fa], p.preg.c); if (p.preg.tf != null) judge(p, T.P[p.preg.tf], p.preg.c); } }); return out;
  });
  law('b-half-wed', 'b', 'No half brother and sister by blood marry', 14, 'state', (T) => T.P.filter((p) => p.sp > p.id && T.P[p.sp] && T.P[p.sp].sp === p.id && ST.halfBlood && ST.halfBlood(p, T.P[p.sp])).map((p) => ({ who: [p.id, p.sp], what: nm(p) + ' and ' + nm(T.P[p.sp]) + ' share a parent by blood and are married' })));
  law('b-half-child', 'b', 'No baby comes of a half brother and sister by blood', 14, 'state', (T) => {
    const out = [], half = (m, f) => !!m && !!f && ST.halfBlood && ST.halfBlood(m, f);
    T.P.forEach((p) => {
      if (p.preg && p.preg.c && !p.d && !before(T, 14, p.preg.c)) { const f = T.P[p.preg.tf != null ? p.preg.tf : p.preg.fa]; if (half(p, f)) out.push({ who: [p.id, f.id], what: nm(p) + ' and ' + nm(f) + ' are half brother and sister, with a baby on the way' }); }
      if (!p.nat || !p.pa.length || before(T, 14, p.b - 280)) return; const m = T.P[p.tm >= 0 ? p.tm : p.pa[0]], f = T.P[p.tf >= 0 ? p.tf : p.pa[1]];
      if (half(m, f)) out.push({ who: [p.id, m.id, f.id], what: nm(p) + ' is the child of ' + nm(m) + ' and ' + nm(f) + ', half brother and sister' });
    }); return out;
  });
  law('b-child-job', 'b', 'Nobody under 14 works', 1, 'state', (T) => live(T).filter((p) => p.job && ageAt(p, T.day) < 14).map((p) => ({ who: [p.id], what: nm(p) + ' is ' + fl(ageAt(p, T.day)) + ' and has a job' })));
  law('b-child-marry', 'b', 'Nobody marries under 16. Under 18, only someone 16 to 19, with a baby on the way or born', 14, 'state', (T) => {
    const out = []; T.P.forEach((p) => {
      if (p.sp < 0 || p.sp < p.id && T.P[p.sp] && T.P[p.sp].sp === p.id) return; const q = T.P[p.sp]; if (!q) return; const d = p.ms || T.day, a = ageAt(p, d), b = ageAt(q, d);
      if (Math.min(a, b) >= 18 || before(T, 14, d)) return;
      const young = a < b ? p : q, ya = Math.min(a, b);
      if (ya < 16) { out.push({ who: [p.id, q.id], what: nm(young) + ' was married at ' + fl(ya) }); return; }
      const mo = p.sex === 'f' ? p : q, fa = mo === p ? q : p, baby = (mo.preg && mo.preg.fa === fa.id) || mo.kids.some((id) => fa.kids.indexOf(id) >= 0);
      if (Math.max(a, b) >= 20 || !baby) out.push({ who: [p.id, q.id], what: nm(p) + ' and ' + nm(q) + ' married at ' + fl(a) + ' and ' + fl(b) });
    }); return out;
  });
  // S8-D (Y6): three hard limits a town may never break, whatever the odds. The mother and father are the ones by blood
  // where they differ (ST: p.tm, p.tf). Every wedding on record is judged, not only the marriages of today.
  law('b-birth-orphan', 'b', 'No baby is born after its mother died', 14, 'state', (T) => {
    const out = []; T.P.forEach((c) => { const m = T.P[c.tm >= 0 ? c.tm : c.adp ? -1 : c.pa[0]]; if (m && m.d && c.b > m.d && !before(T, 14, c.b)) out.push({ who: [m.id, c.id], what: nm(c) + ' was born ' + (c.b - m.d) + ' days after ' + nm(m) + ' died' }); }); return out;
  });
  law('b-father-dead', 'b', 'No baby is born more than ten months after its father died', 14, 'state', (T) => {
    const out = []; T.P.forEach((c) => { (c.adp ? [c.tf] : [c.pa[1], c.tf]).forEach((id) => { const f = id >= 0 ? T.P[id] : null; if (f && f.d && c.b - f.d > 300 && !before(T, 14, c.b)) out.push({ who: [f.id, c.id], what: nm(c) + ' was born ' + (c.b - f.d) + ' days after the father, ' + nm(f) + ', died' }); }); }); return out;
  });
  law('b-marry-18', 'b', 'Every wedding on record under 18 was between two people of 16 to 19 with a baby on the way or born', 14, 'events', (T) => {
    const out = [], EX = { expecting: 1, miscarried: 1, stillborn: 1 };
    T.E.forEach((e) => {
      if (e.k !== 'wedding' || e.w.length < 2) return; const p = T.P[e.w[0]], q = T.P[e.w[1]]; if (!p || !q) return;
      const a = ageAt(p, e.d), b = ageAt(q, e.d); if (Math.min(a, b) >= 18) return;
      const mo = p.sex === 'f' ? p : q, fa = mo === p ? q : p;
      const baby = (mo.preg && mo.preg.fa === fa.id) || mo.kids.some((id) => fa.kids.indexOf(id) >= 0 && T.P[id].b < e.d + 290) || T.E.some((x) => EX[x.k] && x.w.indexOf(mo.id) >= 0 && x.w.indexOf(fa.id) >= 0 && Math.abs(x.d - e.d) < 400);
      if (Math.min(a, b) < 16 || Math.max(a, b) >= 20 || !baby) out.push({ who: [p.id, q.id], what: nm(p) + ' and ' + nm(q) + ' married at ' + fl(a) + ' and ' + fl(b) + ' in ' + yr(e.d) });
    }); return out;
  });
  // The owner's rule (wish 11): an adult never starts anything with someone under 18. The one tie across 18 is the couple
  // already together before the older one turned 18, two years apart at most, still going together.
  law('b-adult-under18', 'b', 'No grown-up starts going with anyone under 18. A couple who got together before the older one turned 18, two years apart at most, may stay together', 5, 'events', (T) => {
    const out = [], seen = {};
    const pair = (a, b, day, how) => {
      const k = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id) + ':' + day; if (seen[k]) return; seen[k] = 1;
      const x = ageAt(a, day), y = ageAt(b, day), old = x >= y ? a : b, yo = old === a ? b : a;
      if (Math.max(x, y) >= 18 && Math.min(x, y) < 18) out.push({ who: [old.id, yo.id], what: nm(old) + ', ' + fl(Math.max(x, y)) + ', started ' + how + ' ' + nm(yo) + ', ' + fl(Math.min(x, y)) + ', in ' + yr(day) });
    };
    T.E.forEach((e) => { if ((e.k === 'dating' || e.k === 'affair') && e.w.length >= 2 && T.P[e.w[0]] && T.P[e.w[1]]) pair(T.P[e.w[0]], T.P[e.w[1]], e.d, e.k === 'affair' ? 'an affair with' : 'going with'); });
    T.P.forEach((p) => {
      if (p.dt < 0 || p.dt < p.id || p.d) return; const q = T.P[p.dt]; if (!q || q.d) return;
      // A start day is on the record too: one from before the town was upgraded to these rules (T.lawFrom, set by
      // lawCheck) was made under the old ones and is not judged, like the events before that day.
      if (p.dts && !(T.lawFrom && p.dts < T.lawFrom)) pair(p, q, p.dts, 'going with');
      const a = ageAt(p, T.day), b = ageAt(q, T.day); if (Math.min(a, b) >= 18 || Math.max(a, b) < 18) return;
      const old = a >= b ? p : q, yo = old === p ? q : p, t18 = old.b + 18 * YR;
      if (!(p.dts && p.dts < t18) || Math.abs(p.b - q.b) > 2 * YR + 1) out.push({ who: [old.id, yo.id], what: nm(old) + ', ' + fl(Math.max(a, b)) + ', is going with ' + nm(yo) + ', ' + fl(Math.min(a, b)) });
    });
    return out;
  });
  law('b-grown-student', 'b', 'Nobody 19 or older is still a schoolchild', 1, 'state', (T) => live(T).filter((p) => p.st === 'student' && ageAt(p, T.day) >= 19).map((p) => ({ who: [p.id], what: nm(p) + ' is ' + fl(ageAt(p, T.day)) + ' and still in school' })));

  // ---------- Time ----------
  law('t-before-birth', 't', 'No event names someone before they were born', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => { e.w.forEach((id) => { const p = T.P[id]; if (p && e.d < p.b && !(e.k === 'birth' && id === e.w[0])) out.push({ who: [id], what: nm(p) + ' is in “' + evName(e) + '” (' + yr(e.d) + '), before being born in ' + yr(p.b) }); }); }); return out;
  });
  law('t-after-death', 't', 'No event names someone after their death, except what comes after a death', 6, 'events', (T) => {
    const A = ST.D.AFTERDEATH || {}, out = []; T.E.forEach((e) => { const a = A[e.k]; if (a === 1 || (typeof a === 'string' && String(ST.text(e)).indexOf(a) >= 0)) return; e.w.forEach((id) => { const p = T.P[id]; if (p && p.d && e.d > p.d) out.push({ who: [id], what: nm(p) + ' is in “' + evName(e) + '” (' + yr(e.d) + '), ' + (e.d - p.d) + ' days after dying' }); }); }); return out;
  });
  law('t-cause-order', 't', 'Causes come before what they cause', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => { (e.c || []).forEach((c) => { const x = T.ei[c]; if (x && x.d > e.d) out.push({ who: e.w.slice(0, 2), what: '“' + evName(e) + '” is put down to “' + evName(x) + '”, which came later' }); }); }); return out;
  });
  law('t-cause-kept', 't', 'Every cause is still on record', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => { (e.c || []).forEach((c) => { if (!T.ei[c]) out.push({ who: e.w.slice(0, 2), what: '“' + evName(e) + '” is put down to something the town no longer has on record' }); }); }); return out;
  });
  law('t-future', 't', 'Nothing on record is dated after today', 1, 'events', (T) => T.E.filter((e) => e.d > T.day).map((e) => ({ who: e.w.slice(0, 2), what: '“' + evName(e) + '” is dated ' + (e.d - T.day) + ' days from now' })));
  law('t-eid', 't', 'Everything on record is kept in the order it happened', 1, 'events', (T) => {
    const out = []; for (let i = 1; i < T.E.length; i++) { const a = T.E[i - 1], b = T.E[i]; if (b.i <= a.i || b.d < a.d) out.push({ who: b.w.slice(0, 2), what: '“' + evName(b) + '” (' + ST.dateStr(b.d) + ') is on record after “' + evName(a) + '” (' + ST.dateStr(a.d) + ')' }); } return out;
  });
  law('t-marry-after', 't', 'Nobody marries before turning 16', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => { if (e.k !== 'wedding') return; e.w.slice(0, 2).forEach((id) => { const p = T.P[id]; if (p && ageAt(p, e.d) < 16) out.push({ who: [id], what: nm(p) + ' married at ' + fl(ageAt(p, e.d)) + ' in ' + yr(e.d) }); }); });
    T.P.forEach((p) => { if (p.sp >= 0 && p.ms && ageAt(p, p.ms) < 16) out.push({ who: [p.id], what: nm(p) + ' has been married since the age of ' + fl(ageAt(p, p.ms)) }); });
    return out;
  });
  law('t-divorce-after', 't', 'A divorce comes after the wedding', 1, 'events', (T) => {
    const wed = {}, out = [], key = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
    T.E.forEach((e) => {
      if (e.w.length < 2) return; const k = key(e.w[0], e.w[1]);
      if (e.k === 'wedding' && wed[k] == null) wed[k] = e.d;
      else if (e.k === 'divorce' && wed[k] != null && e.d < wed[k]) out.push({ who: e.w.slice(0, 2), what: nm(T.P[e.w[0]]) + ' and ' + nm(T.P[e.w[1]]) + ' divorced before their wedding' });
    });
    T.P.forEach((p) => { if (p.sp >= 0 && p.sep && p.ms && p.sep < p.ms) out.push({ who: [p.id, p.sp], what: nm(p) + ' separated before the wedding' }); });
    return out;
  });
  law('t-job-start', 't', 'Nobody starts a job before turning 14', 1, 'state', (T) => T.P.filter((p) => p.job && p.job.since != null && ageAt(p, p.job.since) < 14).map((p) => ({ who: [p.id], what: nm(p) + ' started work at ' + fl(ageAt(p, p.job.since)) })));
  law('t-home-since', 't', 'A household is not older than its oldest member', 6, 'state', (T) => {
    const out = []; T.H.forEach((h) => { if (h.gone || !h.m.length || h.since == null) return; const b = Math.min.apply(null, h.m.map((id) => T.P[id].b)); if (h.since < b) out.push({ who: h.m.slice(0, 3), what: 'the household of ' + nm(T.P[h.m[0]]) + ' dates from ' + yr(h.since) + ', before any of them was born' }); }); return out;
  });
  law('t-year-table', 't', 'Every year of the town has its prices and its news from the wider world', 1, 'state', (T) => {
    const out = []; if (!ST.WY) return out; const y1 = yr(T.day);
    for (let y = Math.min(T.founded || y1, y1); y <= y1; y++) { const w = ST.WY(y), bad = Object.keys(w || {}).filter((k) => w[k] === undefined || (typeof w[k] === 'number' && !isFinite(w[k]))); if (!w || bad.length) out.push({ who: [], what: 'the year ' + y + ' is missing ' + (w ? 'some of its facts' : 'everything') }); }
    return out;
  });
  law('t-date-words', 't', 'Today’s date reads right', 1, 'state', (T) => {
    const s = ST.dateStr(T.day), y = yr(T.day); return /NaN|undefined/.test(s) || s.indexOf(String(y)) < 0 ? [{ who: [], what: 'today reads “' + s + '”, not the year ' + y }] : [];
  });

  // ---------- Family ----------
  law('f-own-ancestor', 'f', 'Nobody is their own ancestor', 1, 'state', (T) => {
    const out = []; T.P.forEach((p) => { let front = p.pa.filter((id) => id >= 0); const seen = {}; for (let g = 0; g < 12 && front.length; g++) { const nx = []; for (let i = 0; i < front.length; i++) { const id = front[i]; if (id === p.id) { out.push({ who: [p.id], what: nm(p) + ' is ' + his(p) + ' own ancestor' }); return; } if (seen[id] || !T.P[id]) continue; seen[id] = 1; T.P[id].pa.forEach((x) => { if (x >= 0) nx.push(x); }); } front = nx; } }); return out;
  });
  law('f-close-marriage', 'f', 'Nobody marries or goes with close family, first cousins included', 1, 'state', (T) => {
    const out = []; T.P.forEach((p) => { [['sp', 'is married to'], ['dt', 'is going with']].forEach(([f, how]) => { const id = p[f]; if (id < 0 || id < p.id || p.d) return; const q = T.P[id]; if (!q) return; const k = blood(p, q); if (k) out.push({ who: [p.id, q.id], what: nm(p) + ' ' + how + ' ' + nm(q) + ' (' + k + ')' }); }); }); return out;
  });
  // (S10-D, Y7) The stricter one, judged in towns of this kind: found through the grandparents on record, whoever they are.
  law('f-cousin-couple', 'f', 'No first cousins are married or together', 16, 'state', (T) => {
    const gr = (p) => { const o = {}; p.pa.forEach((id) => { const q = id >= 0 ? T.P[id] : null; if (q) q.pa.forEach((g) => { if (g >= 0) o[g] = 1; }); }); return o; };
    const out = []; T.P.forEach((p) => { ['sp', 'dt'].forEach((f) => { const id = p[f]; if (id < 0 || id < p.id || p.d) return; const q = T.P[id]; if (!q || p.pa.some((x) => x >= 0 && q.pa.indexOf(x) >= 0)) return; const a = gr(p), b = gr(q); if (Object.keys(a).some((g) => b[g])) out.push({ who: [p.id, q.id], what: nm(p) + ' and ' + nm(q) + ' are first cousins' }); }); }); return out;
  });
  law('f-sibs-parent', 'f', 'Brothers and sisters share a parent on record', 1, 'state', (T) => {
    const out = [], seen = {}; T.live.forEach((id) => { const p = T.P[id]; ST.sibs(p).forEach((sid) => { const s = T.P[sid], k = Math.min(id, sid) + ':' + Math.max(id, sid); if (!s || seen[k]) return; seen[k] = 1; const share = p.pa.some((x) => x >= 0 && s.pa.indexOf(x) >= 0); if (!share && !ST.step(p, s)) out.push({ who: [p.id, sid], what: nm(p) + ' and ' + nm(s) + ' are listed as brother or sister with no parent in common' }); }); }); return out;
  });
  law('f-two-parents', 'f', 'Nobody has more than two parents on record', 1, 'state', (T) => {
    const n = {}, out = []; T.P.forEach((p) => { p.kids.forEach((k) => { n[k] = (n[k] || 0) + 1; }); });
    T.P.forEach((p) => { if (p.pa.length !== 2 || (n[p.id] || 0) > 2) out.push({ who: [p.id], what: nm(p) + ' has ' + Math.max(p.pa.length, n[p.id] || 0) + ' parents on record' }); }); return out;
  });
  law('f-kids-both', 'f', 'A parent lists the child and the child lists the parent', 1, 'state', (T) => {
    const out = []; T.P.forEach((p) => {
      p.kids.forEach((k) => { const c = T.P[k]; if (!c || c.pa.indexOf(p.id) < 0) out.push({ who: [p.id, k], what: nm(p) + ' lists ' + nm(c) + ' as a child, but not the other way round' }); });
      p.pa.forEach((x) => { if (x >= 0 && (!T.P[x] || T.P[x].kids.indexOf(p.id) < 0)) out.push({ who: [p.id, x], what: nm(p) + ' lists ' + nm(T.P[x]) + ' as a parent, but not the other way round' }); });
    }); return out;
  });
  law('f-spouse-both', 'f', 'A marriage goes both ways', 1, 'state', (T) => T.P.filter((p) => p.sp >= 0 && (!T.P[p.sp] || T.P[p.sp].sp !== p.id)).map((p) => ({ who: [p.id], what: nm(p) + ' is married to ' + (T.P[p.sp] ? nm(T.P[p.sp]) : 'someone not on record') + ', but not the other way round' })));
  law('f-dead-spouse', 'f', 'Nobody is married to the dead', 1, 'state', (T) => T.P.filter((p) => p.sp >= 0 && T.P[p.sp] && T.P[p.sp].d).map((p) => ({ who: [p.id, p.sp], what: nm(p) + ' is still married to ' + nm(T.P[p.sp]) + ', who died in ' + yr(T.P[p.sp].d) })));
  law('f-widow', 'f', 'Only someone whose husband or wife died is widowed', 1, 'state', (T) => T.P.filter((p) => p.wid != null && p.wid >= 0 && (!T.P[p.wid] || !T.P[p.wid].d)).map((p) => ({ who: [p.id, p.wid], what: nm(p) + ' is widowed, but ' + nm(T.P[p.wid]) + ' is alive' })));
  law('f-dating-both', 'f', 'Going together goes both ways', 1, 'state', (T) => T.P.filter((p) => p.dt >= 0 && (!T.P[p.dt] || T.P[p.dt].dt !== p.id)).map((p) => ({ who: [p.id], what: nm(p) + ' is going with ' + (T.P[p.dt] ? nm(T.P[p.dt]) : 'someone not on record') + ', but not the other way round' })));
  // (Two already going together whose parents marry later did not start as step-relatives: a parent's wedding after the
  // day they started is left out.)
  const stepLater = (T, p, q) => [p.id, q.id].concat(p.pa, q.pa).some((id) => id >= 0 && T.P[id] && T.P[id].ms > (p.dts || 0));
  law('f-step-dating', 'f', 'No stepbrothers, stepsisters or stepparents start going together', 1, 'state', (T) => live(T).filter((p) => p.dt >= 0 && p.dt > p.id && T.P[p.dt] && ST.step(p, T.P[p.dt]) && T.P[p.dt].dts >= T.start && !stepLater(T, p, T.P[p.dt])).map((p) => ({ who: [p.id, p.dt], what: nm(p) + ' is going with a step-relative' })));
  law('f-sep', 'f', 'A separated couple are both on record as married and separated', 1, 'state', (T) => live(T).filter((p) => p.sep && (p.sp < 0 || !T.P[p.sp].sep)).map((p) => ({ who: [p.id], what: nm(p) + ' is separated from nobody' })));
  law('f-child-alone', 'f', 'No child here lives without a grown-up at home', 1, 'state', (T) => {
    const out = [], adult = (id) => ageAt(T.P[id], T.day) >= 18;
    // (A home with nobody over 16 needs no line of its own: each child in it is named below.)
    live(T).forEach((p) => { if (ageAt(p, T.day) < 18 && !(p.hh >= 0 && T.H[p.hh] && T.H[p.hh].m.some(adult))) out.push({ who: [p.id], what: nm(p) + ' is a child with no grown-up at home' }); });
    return out;
  });
  law('f-names', 'f', 'No two people living here read the same', 1, 'state', (T) => {
    const out = [], full = {}, plain = {};
    const twice = {};
    live(T).forEach((p) => { const k = ST.full(p); if (full[k] != null) { twice[p.id] = 1; out.push({ who: [full[k], p.id], what: 'two people living here are called ' + k }); } else full[k] = p.id; });
    live(T).forEach((p) => { if (p.after != null && p.after >= 0) return; const k = p.fn + ' ' + p.ln; if (plain[k] != null) { if (!twice[p.id]) out.push({ who: [plain[k], p.id], what: 'two people living here are both ' + k }); } else plain[k] = p.id; });
    return out;
  });
  law('f-sib-names', 'f', 'No two living brothers or sisters share a first name', 1, 'state', (T) => {
    const out = []; live(T).forEach((p) => { ST.sibs(p).forEach((id) => { const o = T.P[id]; if (o.id > p.id && !o.d && o.fn === p.fn) out.push({ who: [p.id, o.id], what: nm(p) + ' has a brother or sister here with the same first name' }); }); }); return out;
  });

  // ---------- Knowing ----------
  // The town keeps no day for when each person heard a rumour (only the day it was born, r.born) or formed a memory, so
  // k-before judges a rumour by its birth day (its memory half is t-future's test for memories), and k-dead-learn sees a
  // dead knower only on a rumour born after the death. Both get the hearer's own day once a stage stores it (a back-edit
  // to the stage that adds a hearing day: the plan's k-before "hearer day" wording).
  // S4-C (R17): the weeks after a big change name the change, and it is on record.
  law('k-after', 'k', 'The weeks after a big change name what happened, and it is on record', 10, 'state', (T) => live(T).filter((p) => p.aft && p.aft[2] >= T.day && !(p.aft[1] > 0 && T.ei[p.aft[1]] && T.ei[p.aft[1]].d <= T.day)).map((p) => ({ who: [p.id], what: nm(p) + ' is still in the weeks after something not on record' })));
  law('k-before', 'k','Nobody knows about something before it happened', 1, 'events', (T) => {
    const out = []; T.R.forEach((r) => { const e = T.ei[r.ev]; if (e && r.born < e.d) out.push({ who: r.ab.slice(0, 2), what: 'word of “' + evName(e) + '” went round ' + (e.d - r.born) + ' days before it happened' }); });
    T.P.forEach((p) => { (p.mem || []).forEach((m) => { const e = T.ei[m[0]]; if (e && e.d > T.day) out.push({ who: [p.id], what: nm(p) + ' remembers “' + evName(e) + '” before it happened' }); }); });
    return out;
  });
  law('k-dead-learn', 'k', 'The dead learn nothing after they die', 1, 'events', (T) => {
    const out = []; T.R.forEach((r) => { Object.keys(r.kn).forEach((k) => { const p = T.P[+k]; if (p && p.d && r.born > p.d) out.push({ who: [p.id], what: nm(p) + ' heard about ' + (T.ei[r.ev] ? '“' + evName(T.ei[r.ev]) + '”' : 'something') + ' after dying' }); }); });
    T.P.forEach((p) => { if (!p.d) return; (p.mem || []).forEach((m) => { const e = T.ei[m[0]]; if (e && e.d > p.d) out.push({ who: [p.id], what: nm(p) + ' remembers “' + evName(e) + '”, ' + (e.d - p.d) + ' days after dying' }); }); });
    return out;
  });
  law('k-unborn', 'k', 'Nobody remembers seeing what happened before they were 3 (being told is fine)', 6, 'events', (T) => {
    const out = []; T.P.forEach((p) => { (p.mem || []).forEach((m) => { const e = T.ei[m[0]]; if (e && e.d < p.b + 3 * YR && !(e.k === 'birth' && e.w[0] === p.id)) out.push({ who: [p.id], what: nm(p) + ' remembers “' + evName(e) + '” from ' + (e.d < p.b ? 'before being born' : 'the age of ' + fl(ageAt(p, e.d))) }); }); }); return out;
  });
  law('k-own-gossip', 'k', 'Nobody is told their own news as gossip', 1, 'state', (T) => {
    const out = []; T.R.forEach((r) => { r.ab.forEach((id) => { const v = r.kn[id]; if (v != null && v > 0 && r.v[v] && r.v[v].by >= 0) out.push({ who: [id], what: nm(T.P[id]) + ' was told ' + his(T.P[id]) + ' own news by ' + nm(T.P[r.v[v].by]) }); }); }); return out;
  });
  // Judged by the words a diary writes (ST.rumorReact, view2.js) on each of the next 7 days, not by the stance behind them:
  // about one's own child, husband or wife, every line must be a denial.
  const DENY = /isn’t true|don’t believe/;
  law('k-parent-rumour', 'k', 'No mother or father believes a rumor about their own child, and no husband or wife one about the other', 1, 'state', (T) => {
    const out = []; if (!ST.rumorReact) return out;
    T.live.forEach((id) => {
      const p = T.P[id]; (p.kn || []).forEach((ri) => {
        const r = T.R[ri]; if (!r || r.dead) return; const ver = r.kn[p.id]; if (ver == null || !r.v[ver]) return; const s = T.P[r.v[ver].w[0]]; if (!s || s === p) return;
        if (!(s.pa.indexOf(p.id) >= 0 || p.kids.indexOf(s.id) >= 0 || p.sp === s.id)) return;
        for (let d = T.day; d < T.day + 7; d++) { const t = ST.rumorReact(p, r, ver, d); if (!DENY.test(t)) { out.push({ who: [p.id, s.id], what: nm(p) + '’s diary takes talk about ' + nm(s) + ' as true: “' + t + '”' }); break; } }
      });
    });
    return out;
  });
  law('k-secret-open', 'k', 'A secret that came out is no longer “Only you know”', 1, 'state', (T) => {
    const out = [], open = (i, why) => { const e = T.ei[i]; if (e && e.x && e.x.s) out.push({ who: e.w.slice(0, 2), what: '“' + evName(e) + '” is still a secret though ' + why }); };
    T.R.forEach((r) => { if (r.pub && !(T.ei[r.ev] && T.ei[r.ev].k === 'misheard')) open(r.ev, 'half the town heard'); }); // (S12-C: a wrong story is out, not the talk somebody heard half of)
    (T.cases || []).forEach((c) => { if (c.fixed || (c.verdict && c.def === c.cu)) open(c.ev, 'the court found it out'); });
    return out;
  });
  law('k-rumour-subject', 'k', 'Every rumor is about someone on record', 1, 'state', (T) => {
    const out = []; T.R.forEach((r) => { const ids = r.ab.concat.apply(r.ab, r.v.map((v) => v.w)); if (ids.some((id) => !T.P[id]) || Object.keys(r.kn).some((k) => !T.P[+k])) out.push({ who: [], what: 'talk about ' + (T.ei[r.ev] ? '“' + evName(T.ei[r.ev]) + '”' : 'something') + ' names someone nobody has on record' }); }); return out;
  });
  // The rumour trail (S1-C): where and when the first 30 to hear a story heard it.
  law('k-trail', 'k', 'A story’s trail keeps where the first 30 who heard it heard it, and only theirs', 5, 'state', (T) => {
    const out = []; T.R.forEach((r) => { if (!r.at) return; let n = 0; for (const k in r.at) { n++; const a = r.at[k]; if (r.kn[k] == null && !(r.dead && !Object.keys(r.kn).length)) out.push({ who: T.P[+k] ? [+k] : [], what: (T.P[+k] ? nm(T.P[+k]) : 'someone not on record') + ' is on the trail of talk ' + (T.P[+k] ? (T.P[+k].sex === 'f' ? 'she' : 'he') + ' never heard' : 'about ' + (T.ei[r.ev] ? '“' + evName(T.ei[r.ev]) + '”' : 'something')) }); else if (!a || a.length !== 2 || !(a[0] === -1 || a[0] === -2 || T.L[a[0]])) out.push({ who: [+k], what: 'talk was heard at a place not on the map' }); } if (n > 30) out.push({ who: [], what: 'talk keeps ' + n + ' places on its trail' }); });
    return out;
  });
  // Who believes it (S2-A, R9): r.dq (doubts) and r.no (won't believe it), each only someone who heard it.
  law('k-doubt', 'k', 'Only someone who heard a story doubts it or refuses to believe it, and never both', 8, 'state', (T) => {
    const out = []; T.R.forEach((r) => { const dq = r.dq || {}, no = r.no || {};
      for (const k in dq) { if (r.kn[k] == null) out.push({ who: T.P[+k] ? [+k] : [], what: (T.P[+k] ? nm(T.P[+k]) : 'someone not on record') + ' doubts talk ' + (T.P[+k] && T.P[+k].sex === 'f' ? 'she' : 'he') + ' never heard' }); else if (no[k]) out.push({ who: [+k], what: nm(T.P[+k]) + ' both doubts and refuses the same talk' }); }
      for (const k in no) if (r.kn[k] == null) out.push({ who: T.P[+k] ? [+k] : [], what: (T.P[+k] ? nm(T.P[+k]) : 'someone not on record') + ' won’t believe talk ' + (T.P[+k] && T.P[+k].sex === 'f' ? 'she' : 'he') + ' never heard' }); });
    return out;
  });
  // Once a story is out, the doubters come round and only family of the people in it still won't believe it.
  law('k-refuse-out', 'k', 'Once a story is out, nobody doubts it any more, and only family of the people in it still refuse to believe it', 8, 'state', (T) => {
    const out = []; T.R.forEach((r) => { if (!r.pub) return;
      for (const k in r.dq || {}) out.push({ who: [+k], what: nm(T.P[+k]) + ' still doubts talk the whole town knows' });
      // (Night #31: an ex-husband or ex-wife is still family to the story they would not believe; S6-A: so is a widow, even one
      // who married again, now that old talk outlives the one it is about.)
      for (const k in r.no || {}) { const q = T.P[+k], v = r.v[r.kn[k]], w = r.ab.concat(v ? v.w : []); if (q && !q.d && !w.some((a) => a !== q.id && T.P[a] && (q.sp === a || q.wid === a || (q.ex && q.ex.indexOf(a) >= 0) || ST.kin(q, T.P[a]) || (T.P[a].d && ST.relLabel && /^Late (husband|wife)/.test(ST.relLabel(q, T.P[a])))))) out.push({ who: [q.id], what: nm(q) + ' still won’t believe talk the whole town knows, and is no family of anyone in it' }); } });
    return out;
  });
  // Standing up for someone (S2-A): only against a story one won't believe, while it is still talk.
  law('k-defend', 'k', 'Nobody stands up for someone against a story they believe', 8, 'events', (T) => {
    const out = []; T.E.forEach((e) => { if (e.k !== 'defend' || !e.x) return; const r = T.R[e.x.r]; if (!r || r.dead || r.pub || r.kn[e.w[0]] == null) return;
      // (Night #34: a husband or wife who refused an affair and stood up for someone in it, then had to face it, ST.faceIt. A wrong story, S12-C, has its people in its versions only.)
      const q = T.P[e.w[0]]; if (q && (q.cf || (r.k === 'affair' && r.ab.concat(r.v.reduce((l, v) => l.concat(v.w || []), [])).some((a) => T.P[a] && (T.P[a].sp === q.id || (q.ex && q.ex.indexOf(a) >= 0)))))) return;
      if (!(r.no && r.no[e.w[0]])) out.push({ who: e.w.slice(0, 2), what: nm(T.P[e.w[0]]) + ' stood up for ' + nm(T.P[e.w[1]]) + ' against talk ' + (T.P[e.w[0]] && T.P[e.w[0]].sex === 'f' ? 'she' : 'he') + ' believes' }); });
    return out;
  });
  // Old talk (S6-A, R19): a story that died down but is still remembered is never also dead, and whoever remembers it heard it.
  law('k-old', 'k', 'Old talk is still remembered: it is never dead too, and only someone who heard a story remembers it', 12, 'state', (T) => {
    const out = []; T.R.forEach((r) => { if (r.old && r.dead) out.push({ who: r.ab.filter((id) => T.P[id]), what: 'Old talk about ' + (T.P[r.ab[0]] ? nm(T.P[r.ab[0]]) : 'someone') + ' is both remembered and forgotten' }); });
    T.P.forEach((p) => { if (p.d || !p.ko) return; p.ko.forEach((i) => { const r = T.R[i]; if (!r || r.dead || r.kn[p.id] == null) out.push({ who: [p.id], what: nm(p) + ' remembers old talk ' + (p.sex === 'f' ? 'she' : 'he') + ' never heard, or that is forgotten' }); }); });
    return out;
  });
  // Told in confidence (S6-A, R20): whoever a secret was told to has heard it.
  law('k-confided', 'k', 'Someone told a secret in confidence has heard it', 12, 'state', (T) => {
    const out = []; T.R.forEach((r) => { if (!r.cf || r.dead) return; for (const k in r.cf) { const q = T.P[+k]; if (q && !q.d && r.kn[k] == null) out.push({ who: [q.id], what: nm(q) + ' was told a secret in confidence and never heard it' }); } });
    return out;
  });
  law('k-memory-event', 'k', 'Every memory is of something on record', 6, 'state', (T) => {
    const out = []; T.P.forEach((p) => { (p.mem || []).forEach((m) => { if (!T.ei[m[0]]) out.push({ who: [p.id], what: nm(p) + ' remembers something the town no longer has on record' }); }); }); return out;
  });

  // ---------- Place ----------
  law('p-closed-shop', 'p', 'Nobody works at a closed shop', 1, 'state', (T) => live(T).filter((p) => p.job && T.L[p.job.pl] && T.L[p.job.pl].biz && T.L[p.job.pl].biz.closed).map((p) => ({ who: [p.id], what: nm(p) + ' works at ' + ST.plName(T.L[p.job.pl]) + ', which is closed' })));
  law('p-job-books', 'p', 'Every job is on the books', 1, 'state', (T) => {
    const out = [];
    T.P.forEach((p) => { if (!p.job) return; const l = T.L[p.job.pl]; if (!l || !l.biz) out.push({ who: [p.id], what: nm(p) + ' works at a place that is not a business' }); else if (p.job.role === 'owner' ? l.own !== p.id : l.biz.staff.indexOf(p.id) < 0) out.push({ who: [p.id], what: nm(p) + ' works at ' + ST.plName(l) + ', which doesn’t have ' + him(p) + ' on its books' }); if (p.d || p.aw) out.push({ who: [p.id], what: nm(p) + ' is gone but still has a job' }); });
    T.L.forEach((l) => { if (l.biz) l.biz.staff.forEach((id) => { const p = T.P[id]; if (!p.job || p.job.pl !== l.i) out.push({ who: [id], what: nm(p) + ' is on the staff of ' + ST.plName(l) + ' but works somewhere else' }); }); });
    return out;
  });
  law('p-owner', 'p', 'Every open business has its owner here', 1, 'state', (T) => {
    const out = []; T.L.forEach((l) => { if (!l.biz) return; if (l.own >= 0 && l.biz.pub == null && (!herep(T.P[l.own]) || !T.P[l.own].job || T.P[l.own].job.pl !== l.i)) out.push({ who: [l.own], what: 'the owner of ' + ST.plName(l) + ', ' + nm(T.P[l.own]) + ', is gone or works somewhere else' }); if (!l.biz.pub && !l.biz.closed && l.own < 0 && l.k !== 'mill' && l.k !== 'dollar' && !l.corp && !l.chain) out.push({ who: [], what: ST.plName(l) + ' is open with no owner' }); }); return out;
  });
  law('p-overfull', 'p', 'No apartment house or trailer park holds more than it has room for', 1, 'state', (T) => T.L.filter((l) => (l.k === 'apts' || l.k === 'trailer') && l.hh.length > l.cap).map((l) => ({ who: [], what: ST.plName(l) + ' holds ' + l.hh.length + ' households but has room for ' + l.cap })));
  law('p-two-hh', 'p', 'One household to a house', 1, 'state', (T) => T.L.filter((l) => l.k === 'home' && l.hh.length > 1).map((l) => ({ who: l.hh.map((i) => (T.H[i] ? T.H[i].m[0] : null)).filter((x) => x != null), what: 'two households in one house on ' + l.st })));
  law('p-ruin', 'p', 'Nobody lives in a burned-out house', 1, 'state', (T) => T.L.filter((l) => l.ruin && l.hh.length).map((l) => ({ who: [], what: 'a household lives on the burned-out lot on ' + l.st })));
  // S1-B: one regulars system. The old stool (p.reg) is gone after data version 5; every usual (p.rt) is at a place that
  // is open (or the cemetery, the park, the church or the library), for a reason that still holds (X.rtWhy).
  law('p-regular', 'p', 'A regular goes to a place that is open, for a reason that still holds', 1, 'state', (T) => {
    const out = [], X = ST.X;
    live(T).forEach((p) => {
      if (p.reg >= 0) { out.push({ who: [p.id], what: nm(p) + ' is still a regular the old way (' + (T.L[p.reg] ? ST.plName(T.L[p.reg]) : 'nowhere') + ')' }); return; }
      if (!p.rt || !X.rtWhy) return;
      p.rt.forEach((e) => {
        const l = T.L[e[0]];
        if (!X.rtPlaceOk(l)) out.push({ who: [p.id], what: nm(p) + ' has a usual at ' + (l ? ST.plName(l) : 'a place that is gone') + ', which is not open' });
        else if (!X.rtWhy(p, e, T.day)) out.push({ who: [p.id], what: nm(p) + ' still goes to ' + ST.plName(l) + ' (' + e[5] + ') though the reason has ended' });
      });
    });
    return out;
  });
  // S4-C (R8, R17): a mentor is someone else on record; a sign in the yard is a living person's.
  law('p-mentor', 'p', 'Whoever trained someone is someone else on record', 10, 'state', (T) => T.P.filter((p) => p.ment != null && p.ment >= 0 && (p.ment === p.id || !T.P[p.ment])).map((p) => ({ who: [p.id], what: nm(p) + ' is down as trained by ' + (p.ment === p.id ? 'themselves' : 'nobody on record') })));
  law('p-side', 'p', 'A sign in the yard belongs to someone living', 10, 'state', (T) => T.L.filter((l) => l.side && (!T.P[l.side.by] || T.P[l.side.by].d || l.k !== 'home')).map((l) => ({ who: T.P[l.side.by] ? [l.side.by] : [], what: 'a sign for ' + l.side.k.toLowerCase() + ' still stands at ' + ST.plName(l) + (T.P[l.side.by] && T.P[l.side.by].d ? ', and ' + nm(T.P[l.side.by]) + ' has died' : '') })));
  // S9-A (R58, R63): the two churches, and one line in the cemetery's book for each grave.
  law('p-church', 'p', 'There are two churches, and a family belongs to one of them or to neither', 15, 'state', (T) => {
    const c = T.L.filter((l) => l.k === 'church'), out = c.length === 2 && c.filter((l) => l.gr === 1).length === 1 && !c[0].gr ? [] : [{ who: [], what: 'the town has ' + c.length + (c.length === 1 ? ' church' : ' churches') }];
    T.H.forEach((h) => { if (!h.gone && h.m.length && [-1, 0, 1].indexOf(h.cg) < 0) out.push({ who: h.m.slice(0, 3), what: 'the ' + ST.hhName(h) + ' family’s church is not on record' }); }); return out;
  });
  law('p-grave', 'p', 'Everyone buried at Hillside has one grave, and only the dead have one', 15, 'state', (T) => {
    const out = [], n = {}; (T.gr || []).forEach((g) => { n[g[0]] = (n[g[0]] || 0) + 1; const p = T.P[g[0]]; if (!p || !p.d || !p.bur) out.push({ who: p ? [p.id] : [], what: nm(p) + ' has a grave and is not buried there' }); });
    T.P.forEach((p) => { if (p.d && p.bur && n[p.id] !== 1) out.push({ who: [p.id], what: nm(p) + ' has ' + (n[p.id] || 'no') + (n[p.id] > 1 ? ' graves' : ' grave') }); }); return out;
  });
  // S10-A (R68, R71, R72): draft numbers, the stone in Founders Park, the weather book and the lots the creek won.
  // S11-A (R78, R79)
  law('p-spot', 'p', 'A bad spot’s name and count come from the wrecks there', 17, 'state', (T) => {
    const out = []; Object.keys(T.spots || {}).forEach((k) => { const s = T.spots[k], w = ST.spotName(k), say = (t) => out.push({ who: [], what: w + ' ' + t });
      if (s.dead > s.bad || s.bad > s.n) say('counts more bad wrecks than wrecks');
      if (s.name && !(T.ei[s.ev] && T.ei[s.ev].k === 'named')) say('has a name nobody gave it');
      if (s.evs.length > 5 || s.evs.some((i) => !T.ei[i] || T.ei[i].k !== 'crash' || ST.spot(T.ei[i].x && T.ei[i].x.at)[1] !== k)) say('lists a wreck that was not there'); }); return out;
  });
  law('p-honor', 'p', 'A place is named only for someone who has died, after a vote', 17, 'state', (T) => {
    const out = []; T.L.forEach((l) => (l.hon || []).forEach((h) => { const p = T.P[h[1]], e = T.ei[h[2]]; if (!p || !p.d || !e || e.k !== 'honored') out.push({ who: p ? [p.id] : [], what: 'a place is named for ' + (p ? nm(p) : 'nobody') + (p && !p.d ? ', who is alive' : ' with no vote on record') }); })); return out;
  });
  // S11-B (R80)
  law('p-editor', 'p', 'The Ledger has at most one editor, and the paper’s notes are about people who lived here', 17, 'state', (T) => {
    const o = T.ed, out = [], l = ST.paperLot(T); if (!o) return [{ who: [], what: 'the Ledger has nothing on record' }];
    const n = l ? l.biz.staff.filter((i) => T.P[i].job && T.P[i].job.role === 'editor') : []; if (n.length > 1) out.push({ who: n, what: 'the Ledger has ' + n.length + ' editors' });
    if (T.L.filter((x) => x.k === 'paper').length > 1) out.push({ who: [], what: 'there are two newspaper offices' });
    if (o.id >= 0 && !T.P[o.id]) out.push({ who: [], what: 'the editor is nobody' });
    if (o.fued.length > 3 || o.fued.some((i) => !T.P[i] || i === o.id)) out.push({ who: [], what: 'the editor can’t stand somebody who was never here' }); return out;
  });
  // S11-C (R81)
  law('s-photo', 's', 'At most 200 photographs are kept, six to a wall, each of a day on record and people who were there', 17, 'state', (T) => {
    const a = T.ph, out = [], n = {}; if (!a) return [{ who: [], what: 'there is nowhere to keep a photograph' }]; if (a.length > 200) out.push({ who: [], what: a.length + ' photographs are kept' });
    a.forEach((o) => { const e = T.ei[o.ev], i = +String(o.at || '').slice(1), t = 'a picture from ' + yr(o.d);
      if (!e || !o.who.length || o.who.length > 10 || o.who.some((id) => !T.P[id] || T.P[id].b > o.d || (T.P[id].d && T.P[id].d < o.d))) out.push({ who: o.who.filter((id) => T.P[id]).slice(0, 2), what: t + (e ? ' shows somebody who could not be in it' : ' is of nothing on record') });
      if (o.at) { n[o.at] = (n[o.at] || 0) + 1; if (o.at[0] === 'h' ? !T.H[i] || T.H[i].gone : !T.L[i] || !T.L[i].biz) out.push({ who: [], what: t + ' hangs on a wall that is gone' }); } });
    Object.keys(n).forEach((k) => { if (n[k] > 6) out.push({ who: [], what: 'one wall has ' + n[k] + ' photographs' }); }); return out;
  });
  law('s-lore-teller', 's', 'A legend has at most three tellers, and only people who have lived here', 17, 'state', (T) => {
    const out = []; (T.lore || []).forEach((l) => { if (!(l.lv >= 0 && l.lv <= 3) || !T.ei[l.ev]) out.push({ who: [], what: 'a legend has nothing behind it' }); else if (!l.t || l.t.length > 3 || l.t.some((id) => !T.P[id])) out.push({ who: [], what: 'the story of ' + yr(T.ei[l.ev].d) + ' has tellers nobody knows' }); }); return out;
  });
  law('b-draft', 'b', 'Only men born from 1944 to 1953 have a draft number, from 1 to 366', 16, 'state', (T) => T.P.filter((p) => p.dn && (p.sex !== 'm' || !(p.dn >= 1 && p.dn <= 366) || yr(p.b) < 1944 || yr(p.b) > 1953)).map((p) => ({ who: [p.id], what: nm(p) + ', born in ' + yr(p.b) + ', has draft number ' + p.dn })));
  law('p-stone', 'p', 'The stone in the park names those lost in a war, once each', 16, 'state', (T) => {
    const out = [], n = {}; (T.stone || []).forEach((s) => { const p = T.P[s[0]]; n[s[0]] = (n[s[0]] || 0) + 1; if (n[s[0]] === 2) out.push({ who: [s[0]], what: nm(p) + '’s name is on the stone twice' }); if (!s[3] && !(p && p.d)) out.push({ who: [s[0]], what: nm(p) + ' is on the stone and is alive' }); }); return out;
  });
  // (S10+S11 review: a man missing in the war came home for Christmas and telephoned on his mother's birthday.)
  law('t-missing', 't', 'Nobody missing in the war comes home, writes or calls while they are missing', 17, 'events', (T) => {
    const M = {}, SEEN = { returned: 1, visit: 1, letter: 1, cameback: 1, awaywed: 1, awaybaby: 1, awayjob: 1, awaydiv: 1, awayill: 1, wedding: 1, reunion: 1 }, out = []; let any = 0;
    T.P.forEach((p) => { if (p.aw && !p.d && p.awWhy === ST.MISSW && T.ei[p.awEv] && T.ei[p.awEv].k === 'missing') { M[p.id] = T.ei[p.awEv].d; any = 1; } }); if (!any) return out;
    T.E.forEach((e) => { const who = (SEEN[e.k] ? e.w : []).concat((e.x && e.x.called) || []); who.forEach((id) => { if (M[id] != null && e.d > M[id]) out.push({ who: [id], what: nm(T.P[id]) + ' is missing in the war and is in the news of ' + yr(e.d) }); }); });
    return out;
  });
  // S10-D (Y9): why people move.
  law('m-move-why', 'n', 'Everyone who came or left has a reason on record', 16, 'events', (T) => T.E.filter((e) => (ST.MOVEIN[e.k] || (ST.MOVEOUT[e.k] && ST.moveNum(e))) && ST.D.MOVERS.indexOf(e.x && e.x.rs) < 0).map((e) => ({ who: e.w.slice(0, 2), what: (e.w.length ? nm(T.P[e.w[0]]) : 'someone') + (ST.MOVEIN[e.k] ? ' came' : ' left') + ' in ' + yr(e.d) + ' and nobody wrote down why' })));
  law('p-bought', 'p', 'Nobody lives on a lot the town bought back from the creek', 16, 'state', (T) => T.L.filter((l) => l.bo != null && (l.k !== 'park' || (l.hh || []).length)).map((l) => ({ who: [], what: 'the lot on ' + l.st + ' the town bought back is ' + (l.k === 'park' ? 'lived on' : 'not a park') })));
  law('t-weather-book', 't', 'Every year since the town began to write it down has its weather', 16, 'state', (T) => {
    const out = [], r0 = T.rec; if (!r0 || !T.wyH || !T.wy) return [{ who: [], what: 'nobody keeps the weather' }];
    for (let y = r0.from + 1; y < T.wy.y; y++) if (!/^[cmh][dmw][0-3](-?\d*\/-?\d*)?$/.test(T.wyH[y] || '')) out.push({ who: [], what: 'the weather of ' + y + ' is not written down' });
    ['hi', 'lo', 'snow', 'wetrun'].forEach((k) => { if (r0[k] && r0[k][1] > T.day) out.push({ who: [], what: 'a weather record is from ' + yr(r0[k][1]) + ', which has not come yet' }); }); return out;
  });
  // S9-C (R52, R54): what is owed on a farm, and who is out on strike.
  law('m-farm-debt', 'm', 'Only the family that has a farm owes on its land', 15, 'state', (T) => {
    const has = {}; T.L.forEach((l) => { if (l.k === 'farm' && l.biz && !l.biz.closed && !l.corp && l.fh >= 0) has[l.fh] = 1; });
    return T.H.filter((h) => h.fd && (h.fd < 0 || !has[h.i])).map((h) => ({ who: h.m.slice(0, 2), what: 'the ' + ST.hhName(h) + ' family owes ' + h.fd + ' on a farm it does not have' }));
  });
  law('p-strike', 'p', 'Only mill hands are on strike, and only while there is one', 15, 'state', (T) => {
    const l = T.L[T.millId], S = l && l.biz && l.biz.stk; return T.P.filter((p) => p.stk && !(S && p.job && p.job.pl === T.millId && !p.d)).map((p) => ({ who: [p.id], what: nm(p) + ' is out on a strike that is not on' }));
  });
  law('p-one-kind', 'p', 'Main St has one shop of each kind (two only in a price war)', 1, 'state', (T) => {
    const kinds = {}; T.L.forEach((l) => { if (l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'farm') (kinds[l.k] = kinds[l.k] || []).push(ST.plName(l)); });
    return Object.keys(kinds).filter((k) => kinds[k].length > (T.war && T.war.k === k ? 2 : 1)).map((k) => ({ who: [], what: kinds[k].slice(0, -1).join(', ') + ' and ' + kinds[k][kinds[k].length - 1] + ' are the same kind of shop' }));
  });
  law('p-home', 'p', 'Every household has a home and everyone has a household', 1, 'state', (T) => {
    const out = [];
    T.live.forEach((id) => { const p = T.P[id]; if (p.hh < 0 || !T.H[p.hh] || T.H[p.hh].gone) out.push({ who: [id], what: nm(p) + ' has no household' }); else if (T.H[p.hh].m.indexOf(id) < 0) out.push({ who: [id], what: nm(p) + '’s household doesn’t list ' + him(p) }); });
    T.H.forEach((h) => { if (h.gone) return; if (h.pl < 0 || !T.L[h.pl] || T.L[h.pl].hh.indexOf(h.i) < 0) out.push({ who: h.m.slice(0, 2), what: hhName(T, h) + ' has no home' }); h.m.forEach((id) => { if (T.P[id].hh !== h.i) out.push({ who: [id], what: nm(T.P[id]) + ' is listed in a household that isn’t ' + his(T.P[id]) }); }); });
    T.L.forEach((l) => { l.hh.forEach((i) => { if (!T.H[i] || T.H[i].gone || T.H[i].pl !== l.i) out.push({ who: [], what: ST.plName(l) + ' still lists a household that left' }); }); });
    return out;
  });
  law('p-live-list', 'p', 'Everyone living here is counted, and nobody else', 1, 'state', (T) => {
    const out = [], lv = {}; T.live.forEach((id) => { lv[id] = 1; const p = T.P[id]; if (!p || p.d || p.aw) out.push({ who: [id], what: nm(p) + ' is gone but still counted as living here' }); });
    T.P.forEach((p) => { if (!p.d && !p.aw && !lv[p.id]) out.push({ who: [p.id], what: nm(p) + ' lives here but isn’t counted' }); });
    return out;
  });
  law('p-school', 'p', 'Children from 6 to 15 who live here are in school', 1, 'state', (T) => live(T).filter((p) => { const a = ageAt(p, T.day); return a >= 6 && a < 16 && p.st !== 'student'; }).map((p) => ({ who: [p.id], what: nm(p) + ' is ' + fl(ageAt(p, T.day)) + ' and not in school' })));
  law('p-council', 'p', 'Everyone on the council lives here', 1, 'state', (T) => T.council.seats.filter((id) => !herep(T.P[id])).map((id) => ({ who: [id], what: nm(T.P[id]) + ' is on the council but no longer lives here' })));

  // ---------- Money ----------
  law('m-finite', 'm', 'Every amount of money is a proper number', 1, 'state', (T) => {
    const out = [], ok = (v) => typeof v === 'number' && isFinite(v);
    T.H.forEach((h) => { if (!ok(h.sav)) out.push({ who: h.m.slice(0, 2), what: hhName(T, h) + '’s savings are not a proper number' }); });
    T.L.forEach((l) => { if (l.biz && ((l.biz.cash != null && !ok(l.biz.cash)) || (l.biz.pr != null && !ok(l.biz.pr)))) out.push({ who: [], what: ST.plName(l) + '’s cash or prices are not a proper number' }); });
    if (!ok(T.bud.cash)) out.push({ who: [], what: 'the town budget is not a proper number' });
    T.D.forEach((d) => { if (!ok(d.amt)) out.push({ who: [d.a, d.b], what: 'a loan from ' + nm(T.P[d.a]) + ' to ' + nm(T.P[d.b]) + ' has no proper amount' }); });
    return out;
  });
  law('m-budget', 'm', 'The town budget stays in range', 1, 'state', (T) => (Math.abs(T.bud.cash) > 400001 ? [{ who: [], what: 'the town budget is ' + money(T.bud.cash, T) + ', far out of range' }] : []));
  law('m-loan-people', 'm', 'Loans are between people on record', 1, 'state', (T) => T.D.filter((d) => !T.P[d.a] || !T.P[d.b]).map(() => ({ who: [], what: 'a loan names someone nobody has on record' })));
  law('m-loan-living', 'm', 'Nobody dead still owes on an open loan', 1, 'state', (T) => T.D.filter((d) => !d.paid && !d.bad && T.P[d.b] && T.P[d.b].d && T.day - T.P[d.b].d > 40).map((d) => ({ who: [d.b, d.a], what: nm(T.P[d.b]) + ' died in ' + yr(T.P[d.b].d) + ' still owing ' + nm(T.P[d.a]) })));
  law('m-gone-cash', 'm', 'A household that left or ended holds no money', 6, 'state', (T) => T.H.filter((h) => h.gone && h.sav).map((h) => ({ who: h.m.slice(0, 2), what: hhName(T, h) + ' is gone but still holds ' + money(h.sav, T) })));
  law('m-closed-cash', 'm', 'A closed shop holds no cash', 6, 'state', (T) => T.L.filter((l) => l.biz && !l.biz.pub && l.biz.closed && l.biz.cash).map((l) => ({ who: [], what: ST.plName(l) + ' is closed but still holds ' + money(l.biz.cash, T) })));
  // S0.7-A (Y76): every dollar accounted for. Both need the ledger, which only a test on the computer keeps
  // (ST.TEST.ledger, tests/ledger.js); without one they are not judged, and the Town health check says "Checked on the
  // computer" (pc): ST.lawCheck lists them in res.pc, neither holding nor broken. m-ledger: every holder's money is
  // what it had when the ledger started plus every move on record. m-holder-gone: a household that ended while the
  // ledger ran had what it still held written down as it went.
  const ledgerOf = (T) => { const L = ST.TEST && ST.TEST.ledger; return L && L.T === T && L.s0 ? L : null; };
  const holderName = (T, key) => { if (key === 't') return 'the town budget'; if (key[0] === 'h') return hhName(T, T.H[+key.slice(1)]); const l = T.L[+key.slice(1).split('.')[0]]; return l ? ST.plName(l) : 'a shop'; };
  law('m-ledger', 'm', 'Every dollar is accounted for: money only moves, it never appears or vanishes', 1, 'state', (T) => {
    const L = ledgerOf(T); if (!L || !ST.mvGaps) return [];
    return ST.mvGaps(T, L).map((g) => ({ who: g.key[0] === 'h' && T.H[+g.key.slice(1)] ? T.H[+g.key.slice(1)].m.slice(0, 2) : [], what: money(Math.abs(g.gap), T) + (g.gap > 0 ? ' appeared from nowhere at ' : ' vanished from ') + holderName(T, g.key) }));
  });
  L[L.length - 1].pc = 1;
  // (S20-A, D11) Cash in a pocket and a coffee can belong to somebody who lives here; a can has the event that started it.
  law('m-pocket', 'm', 'Only somebody living here has money in a pocket or a coffee can, and never less than nothing', 26, 'state', (T) => T.P.filter((p) => (p.pk || p.can) && (p.d || p.aw || p.pk < 0 || p.can < 0 || (p.can > 0 && !(p.why.can > 0 && T.ei[p.why.can])))).map((p) => ({ who: [p.id], what: nm(p) + (p.d ? ', who is dead,' : p.aw ? ', who has left,' : '') + ' has $' + p.pk + ' in the pocket and $' + p.can + ' hidden' })));
  law('m-holder-gone', 'm', 'When a household ends, what it still had is written down as leaving with it', 1, 'state', (T) => {
    const L = ledgerOf(T); if (!L) return [];
    return T.H.filter((h) => h.gone && h.gone >= L.since && h.sav && !(L.ends && L.ends['h' + h.i] && L.ends['h' + h.i][1] === h.sav)).map((h) => ({ who: h.m.slice(0, 2), what: hhName(T, h) + ' ended in ' + yr(h.gone) + ' holding ' + money(h.sav, T) + ' and nothing says where it went' }));
  });
  L[L.length - 1].pc = 1;
  law('m-negative', 'm', 'No household is deep in debt with nothing on record', 1, 'state', (T) => T.H.filter((h) => !h.gone && h.m.length && h.sav < -9500 && !(h.why && h.why.broke != null) && !T.D.some((d) => d.bh === h.i && !d.paid && !d.bad)).map((h) => ({ who: h.m.slice(0, 2), what: 'the household of ' + nm(T.P[h.m[0]]) + ' is ' + money(-h.sav, T) + ' in debt with no loan or hard times on record' })));
  law('m-price', 'm', 'No price is zero or less', 1, 'state', (T) => {
    const out = []; T.L.forEach((l) => { if (l.biz && l.biz.pr != null && !(l.biz.pr > 0)) out.push({ who: [], what: ST.plName(l) + '’s prices are zero or less' }); });
    if (ST.WY) { const w = ST.WY(yr(T.day)); if (!(w.px > 0) || !(w.gas > 0)) out.push({ who: [], what: 'prices for ' + yr(T.day) + ' are missing' }); }
    return out;
  });

  // ---------- Story ----------
  law('s-case-ends', 's', 'Every court case ends within 3 years', 1, 'state', (T) => (T.cases || []).filter((c) => c.st !== 'closed' && c.st !== 'cold' && T.day - c.d > 3 * YR).map((c) => ({ who: [c.cu], what: (T.ei[c.ev] ? 'the case over “' + evName(T.ei[c.ev]) + '”' : 'a court case') + ' from ' + yr(c.d) + ' is still open' })));
  law('s-engaged', 's', 'Every engagement ends in a wedding or is broken off within 3 years', 6, 'state', (T) => {
    const last = {}; T.E.forEach((e) => { if (e.k === 'engaged') e.w.forEach((id) => { last[id] = e.d; }); });
    return live(T).filter((p) => p.eng && p.dt > p.id && last[p.id] != null && T.day - last[p.id] > 3 * YR).map((p) => ({ who: [p.id, p.dt], what: nm(p) + ' has been engaged to ' + nm(T.P[p.dt]) + ' since ' + yr(last[p.id]) }));
  });
  law('s-house-argue', 's', 'A house the children argue over is settled within about 3 years, and stays in the family or is sold', 1, 'state', (T) => {
    const out = T.L.filter((l) => l.hold && T.day - l.hold.d > 1200).map((l) => ({ who: [], what: 'the house on ' + l.st + ' has been argued over since ' + yr(l.hold.d) }));
    T.E.forEach((e) => { if (e.k === 'homeplace' && e.x && e.x.k === 'argue') { const nx = T.E.find((b) => b.p === e.p && b.i > e.i && (b.k === 'homeplace' || b.k === 'boughthome' || b.k === 'arrived' || b.k === 'movedin')); if (nx && nx.k !== 'homeplace') out.push({ who: e.w.slice(0, 2), what: 'strangers took the house on ' + T.L[e.p].st + ' while the family argued over it' }); } });
    return out;
  });
  law('s-feud-cause', 's', 'Every feud has a cause', 1, 'events', (T) => T.E.filter((e) => e.k === 'feud' && !(e.c && e.c.length)).map((e) => ({ who: e.w.slice(0, 2), what: 'the feud between ' + nm(T.P[e.w[0]]) + ' and ' + nm(T.P[e.w[1]]) + ' (' + yr(e.d) + ') has no cause' })));
  law('s-words', 's', 'Everything on record can be told in words', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => { const t = ST.text(e); if (!t || t === e.k || /undefined|NaN|null|\[object/.test(t)) out.push({ who: e.w.slice(0, 2), what: 'something from ' + ST.dateStr(e.d) + ' can’t be told in words' }); }); return out;
  });
  law('s-cause-kinds', 's', 'Things that always have a reason have one', 1, 'events', (T) => T.E.filter((e) => (e.k === 'fender' || e.k === 'calledin' || e.k === 'homeplace') && !(e.c && e.c.length)).map((e) => ({ who: e.w.slice(0, 2), what: '“' + evName(e) + '” has no reason on record' })));
  law('s-wreck-witness', 's', 'The driver in a wreck could drive, and whoever else was hurt could have been there', 1, 'events', (T) => {
    const out = []; T.E.forEach((e) => {
      if ((e.k === 'crash' || e.k === 'dui' || e.k === 'fender') && T.P[e.w[0]] && T.P[e.w[0]].drv < 0) out.push({ who: [e.w[0]], what: nm(T.P[e.w[0]]) + ' drove without a license' });
      if (e.k !== 'crash' || e.w.length < 2 || !e.x || !e.x.at) return;
      const v = T.P[e.w[1]], a = ageAt(v, e.d), m = (v.hc || []).find((c) => c[0] === 'mem');
      if (a < 6 && !(e.x.pass && v.pa.indexOf(e.w[0]) >= 0)) out.push({ who: [v.id], what: nm(v) + ', ' + fl(a) + ', was hit in a wreck without a parent driving' });
      if (m && e.d - m[1] > 560) out.push({ who: [v.id], what: nm(v) + ' was in a wreck long after losing ' + his(v) + ' memory' });
    }); return out;
  });
  law('s-stoplight', 's', 'Only a wreck at Main and Church brings up the stoplight', 1, 'state', (T) => T.council.issues.filter((i) => i.k === 'stoplight' && i.ev > 0 && T.ei[i.ev] && !(T.ei[i.ev].k === 'crash' && T.ei[i.ev].x.at === 'main')).map((i) => ({ who: [], what: 'the stoplight came up after “' + evName(T.ei[i.ev]) + '”, not a wreck at Main and Church' })));
  law('s-promise', 's', 'Every promise is kept or broken within its time and a year', 1, 'state', (T) => (T.W || []).filter((w) => !w.st && w.due != null && T.day > w.due + YR).map((w) => ({ who: [w.a, w.b].filter((x) => x >= 0), what: nm(T.P[w.a]) + ' made a promise in ' + yr(w.d) + ' that was due in ' + yr(w.due) + ' and is still open' })));
  law('s-alone-case', 's', 'No court case without its crime on record', 1, 'state', (T) => (T.cases || []).filter((c) => !T.ei[c.ev]).map((c) => ({ who: [c.cu], what: 'a court case from ' + yr(c.d) + ' has no crime on record' })));

  // ---------- Population ----------
  // How many may live here: 90 to 420 for the first 50 years after you arrive, then 120 to 900 (the 200-year run, tests/long.js, stops on the same numbers).
  const bounds = (T) => (T.day - T.start < 50 * YR ? [90, 420] : [120, 900]);
  law('n-range', 'n', 'The town is neither empty nor overrun', 1, 'state', (T) => { const b = ST.LAWS.bounds(T), n = T.live.length; return n < b[0] || n > b[1] ? [{ who: [], what: n + ' people live here; the town keeps ' + b[0] + ' to ' + b[1] }] : []; });
  law('n-floors', 'n', 'When its past is written the town has at least 150 people, 60 households and 3 shops, and was never 10 years in the red', 1, 'state', (T) => {
    const out = [], end = T.day < T.start;
    if (end && T.live.length < 150) out.push({ who: [], what: 'only ' + T.live.length + ' people at the end of history' });
    if (end && T.H.filter((h) => !h.gone && h.m.length).length < 60) out.push({ who: [], what: 'fewer than 60 households at the end of history' });
    if (end && shops(T) < 3) out.push({ who: [], what: 'only ' + shops(T) + ' shops open on Main St at the end of history' });
    let run = 0, worst = 0; ((T.bud && T.bud.hist) || []).forEach((v) => { run = v < 0 ? run + 1 : 0; worst = Math.max(worst, run); });
    if (worst >= 10) out.push({ who: [], what: 'the town budget was in the red ' + worst + ' years running' });
    return out;
  });
  // S1.2-A (Y2): a census row counted on its April 1 matches who lived here then by the dates everyone keeps (born,
  // arrived, died, moved away). Someone who left and came back, or was in jail, keeps only the latest of those dates, so
  // they may be counted either way: the row lies between the sure count and the sure count plus them. Rebuilt rows
  // (part, from an old save) and rows with no count are not judged.
  law('census-n', 'n', 'Every ten-year count of the town matches who lived here that day', 6, 'state', (T) => {
    const out = [];
    (T.cen || []).forEach((r) => {
      if (r.part || r.none) return;
      const day = ST.dnum(r.y, 3, 1); // the founding count too: a town is founded on April 1 of its first year
      let sure = 0, maybe = 0;
      // A count that kept who was away that day and came back later (o, from S1.2's review) is checked exactly.
      if (Array.isArray(r.o)) T.P.forEach((p) => { if (ST.livedOn(T, day, p, r.f) && r.o.indexOf(p.id) < 0) sure++; });
      else T.P.forEach((p) => { if (ST.unsure(p)) { if (p.b <= day) maybe++; } else if (ST.livedOn(T, day, p, r.f)) sure++; });
      if (r.n < sure || r.n > sure + maybe) out.push({ who: [], what: 'the ' + r.y + ' count says ' + r.n + ' people, but ' + sure + (maybe ? ' to ' + (sure + maybe) : '') + ' lived here then' });
      const a = (r.age || []).reduce((x, v) => x + v, 0); if (a !== r.n) out.push({ who: [], what: 'the ' + r.y + ' count\u2019s ages add up to ' + a + ', not ' + r.n });
      if (r.kinds) { const k = r.kinds.couple + r.kinds.alone + r.kinds.single + r.kinds.three + r.kinds.other; if (k !== r.hh) out.push({ who: [], what: 'the ' + r.y + ' count has ' + r.hh + ' homes but ' + k + ' kinds of home' }); }
    });
    return out;
  });
  // S13-A (D43): every animal here is in one home that counts it (or a stray on its own), alive, and loves only real people.
  law('p-animals', 'p', 'Every animal lives in one home, and that home knows it', 19, 'state', (T) => {
    const out = [], n = {}; if (!T.A) return out;
    const an = (a) => (a.n || 'a stray') + ' the ' + a.k;
    T.H.forEach((h) => (h.an || []).forEach((i) => { const a = T.A.find((x) => x.i === i); n[i] = (n[i] || 0) + 1; if (!a) out.push({ who: [], what: 'a home counts an animal nobody knows' }); else if (h.gone) out.push({ who: [], what: an(a) + ' was left behind in a home that is gone' }); else if (a.d || a.hh !== h.i) out.push({ who: [], what: an(a) + ' is counted in a home it does not live in' }); }));
    T.A.forEach((a) => { if (!a.d && a.hh >= 0 && n[a.i] !== 1) out.push({ who: [], what: an(a) + (n[a.i] ? ' is counted twice' : ' has a home that does not count it') }); if (a.bo.some((b) => !T.P[b[0]])) out.push({ who: [], what: an(a) + ' loves somebody who never was' }); });
    return out;
  });
  // S20-C (D88): what a family drives is one car or truck on record, theirs alone, and not at the scrapyard.
  law('p-cars', 'p', 'Every car and truck in a driveway is one of the town’s, in one driveway', 26, 'state', (T) => {
    const out = [], n = {}, by = {}; if (!T.V) return out; T.V.forEach((v) => { by[v.i] = v; });
    T.H.forEach((h) => { if (h.gone) return; [h.truck, h.truck2].forEach((t) => { if (!t) return; const v = by[t.v], w = 'the ' + ST.yrMk(v || { mk: 0, y: 1990 }), at = ' at the ' + ST.hhName(h) + ' place'; n[t.v] = (n[t.v] || 0) + 1; if (!v) out.push({ who: [], what: 'a truck nobody has on record' + at }); else if (v.at) out.push({ who: [], what: w + at + ' was gone already' }); else if (n[t.v] > 1) out.push({ who: [], what: w + at + ' is in two driveways' }); }); });
    (T.todo || []).forEach((t) => { const h = t.k === 'estatesale' ? T.H[t.h] : null; if (h && h.truck) n[h.truck.v] = 1; }); // (it stands behind the empty house until the sale)
    T.V.forEach((v) => { if (!v.at && !n[v.i]) out.push({ who: [], what: 'the ' + ST.yrMk(v) + ' is in nobody’s driveway' }); });
    return out;
  });
  // S22-B (D77, D79): what somebody knows through the job, and the names by the register.
  law('k-job', 'k', 'What somebody knows through the job is about a grown-up from another home, learned after it happened, and kept', 28, 'state', (T) => {
    const out = []; T.P.forEach((p) => {
      if (!p.kw) return; if (p.d) return out.push({ who: [p.id], what: nm(p) + ' is dead and still knows something through the job' }); if (p.kw.length > 6) out.push({ who: [p.id], what: nm(p) + ' knows more than six things through the job' });
      p.kw.forEach((r) => { const s = T.P[r[0]], e = r[2] > 0 ? T.ei[r[2]] : null; if (!s || s === p || ST.age(s, r[3]) < 18) out.push({ who: [p.id], what: nm(p) + ' knows something through the job about ' + (s === p ? 'nobody else' : s ? nm(s) + ', who was not grown up' : 'somebody not on record') }); else if (r[3] > T.day || (e && e.d > r[3])) out.push({ who: [p.id], what: nm(p) + ' knew about ' + nm(s) + ' through the job before it happened' }); });
    });
    T.R.forEach((r) => { if (!r.jb || r.dead) return; for (const k in r.jb) { const q = T.P[+k]; if (q && !q.d && r.kn[k] == null) out.push({ who: [q.id], what: nm(q) + ' keeps a story from work that ' + (q.sex === 'f' ? 'she' : 'he') + ' never heard' }); } }); return out;
  });
  law('p-checks', 'p', 'Only a grocery has names by the register, eight at most, each over a check that came back there', 28, 'state', (T) => {
    const out = []; T.L.forEach((l) => { const a = l.biz && l.biz.bc; if (!a) return; if (l.k !== 'grocery' || l.biz.closed || a.length > 8) out.push({ who: [], what: ST.plName(l) + (l.k !== 'grocery' || l.biz.closed ? ' has names by a register it doesn’t have' : ' has more than eight names by the register') }); a.forEach((r) => { const p = T.P[r[0]], e = T.ei[r[4]]; if (!p || !(r[1] > 0) || !e || e.p !== l.i || e.d > r[2] || (r[3] && r[3] < r[2])) out.push({ who: p ? [p.id] : [], what: (p ? nm(p) : 'Somebody') + ' is on the list at ' + ST.plName(l) + ' for no check on record' }); }); }); return out;
  });
  // S22-C (D78, D80): who lives at the motel, its register, and what is in the bays.
  law('p-register', 'p', 'The motel has one guest to a room by the week, and a register of thirty at most', 28, 'state', (T) => {
    const out = [], bad = (l, w) => out.push({ who: [], what: ST.plName(l) + ' ' + w }); T.L.forEach((l) => {
      const b = l.biz, H = b && b.hid, R = b && b.reg, s = {}; if (!H && !R) return; if (l.k !== 'motel') return bad(l, 'keeps a register and is no motel'); if (R && R.length > 30) bad(l, 'has more than thirty in its register');
      (R || []).forEach((r) => { if (!ST.D.GUESTS[r[2]] || r[0] > T.day || !(r[1] > 0) || r[3] < 1 || r[3] > 12 || r[3] === 9) bad(l, 'has a line in its register nobody wrote'); });
      if (H && b.closed) bad(l, 'is closed and still has people living there'); for (const k in H || {}) { const p = T.P[+k], h = p && p.hh >= 0 ? T.H[p.hh] : null; if (s[H[k][0]]) bad(l, 'has two in room ' + H[k][0]); s[H[k][0]] = 1; if (!p || H[k][1] > T.day) bad(l, 'has somebody by the week who never came'); else if (h && h.pl === l.i && !h.tmp) out.push({ who: [p.id], what: nm(p) + ' lives in room ' + H[k][0] + ' for good' }); }
    }); return out;
  });
  law('p-bays', 'p', 'The garage has four bays, and a car or truck is in one of them once', 28, 'state', (T) => {
    const out = [], s = {}, V = {}; (T.V || []).forEach((v) => { V[v.i] = 1; }); T.L.forEach((l) => {
      const a = l.biz && l.biz.bay; if (!a) return; const bad = (w) => out.push({ who: [], what: ST.plName(l) + ' ' + w }); if (l.k !== 'garage' || l.biz.closed) bad('has bays and no garage'); if (a.length > 4) bad('has more than four bays');
      a.forEach((r) => { if (r[0] && !V[r[0]]) bad('has a truck in a bay that was never in town'); if (r[0] && s[r[0]]) bad('has the same truck in two bays'); s[r[0]] = 1; if (r[1] > T.day || r[3] < T.day) bad('has had one in a bay since its part came'); });
    }); return out;
  });
  // S23-A (D13, D23): plans go a step at a time, and what is lent is lent to somebody.
  law('t-plan', 't', 'Nobody’s plan skips a step, or goes on after being blocked twice', 29, 'state', (T) => {
    const out = []; T.P.forEach((p) => {
      const pl = p.plan; if (!pl) return; const bad = (w) => out.push({ who: [p.id], what: nm(p) + ' ' + w }), K = ST.D.PLAN[pl.k]; if (!K || !pl.steps.length) return bad('has a plan nobody knows');
      if (p.d || p.aw) bad('still has a plan here'); let to = 0, k = -1; pl.steps.forEach((s) => { const j = K.indexOf(s[0]); if (j <= k) bad('has the steps of a plan out of order'); k = j; if (s[1] === 1 && to) bad('did a step before the one in front of it'); if (s[1] !== 1) to = 1; if (s[1] <= -2) bad('goes on with a plan that was blocked twice'); if (s[4] > T.day) bad('did a step before its day came'); });
      if (!to) bad('has a plan with nothing left to do'); if (pl.since > T.day) bad('has a plan from after today');
    }); return out;
  });
  law('m-lent', 'm', 'What is lent has a lender, a borrower and a day, once', 29, 'state', (T) => {
    const out = [], s = {}, th = {}; const L = T.lent || []; if (L.length > 80) out.push({ who: [], what: 'more than eighty things are lent' });
    L.forEach((r) => { const o = T.P[r[0]], p = T.P[r[1]], bad = (w) => out.push({ who: o ? [o.id] : [], what: (o ? nm(o) : 'somebody') + ' ' + w }); if (!o || !p || o === p) return bad('lent something to nobody'); if (r[3] > T.day || T.day - r[3] > 1200) bad('lent something on ' + (r[3] > T.day ? 'a day that has not come' : 'a day long gone, and it is still on record')); if (typeof r[2] !== 'number') { if (!ST.D.LEND[r[2]]) bad('lent something nobody knows'); } else { th[r[2]] = r; } const k = r[0] + ':' + r[2] + (r[2] === 'dish' || r[2] === 'cash' ? ':' + r[1] : ''); if (s[k]) bad('lent the same thing twice'); s[k] = 1; });
    (T.thg || []).forEach((t) => { const b = t.at && t.at[0] === 'b', r = th[t.i]; if (b ? !r || r[0] !== t.own || r[1] !== t.at[3] : !!r) out.push({ who: [t.own], what: nm(T.P[t.own]) + '’s things don’t match what is lent' }); }); return out;
  });
  // S22-A (D71): who the mill sells to, its three lines and the board at the gate.
  law('p-mill', 'p', 'The mill has at most four customers and three lines, and its safety board is right', 28, 'state', (T) => {
    const l = T.L[T.millId], b = l && l.biz, out = [], bad = (w) => out.push({ who: [], what: 'the mill ' + w }), s = {}; if (!b || b.closed) return out;
    if (!b.cu || b.cu.length > 4) return [{ who: [], what: 'the mill has ' + (b.cu ? b.cu.length : 'no') + ' customers on record' }];
    b.cu.forEach((r) => { const c = ST.D.MILLCUST[r[0]]; if (!c) return bad('sells to somebody who never was'); if (s[r[0]]) bad('sells to ' + c[0] + ' twice'); s[r[0]] = 1; if (!(r[1] > 0 && r[1] < 1) || r[2] < T.day - 62) bad('has a contract with ' + c[0] + ' that ran out in ' + yr(r[2])); if (yr(T.day) > c[3] + 1) bad('sells to ' + c[0] + ', which closed in ' + c[3]); });
    if (!b.ln || b.ln.length !== 3 || b.ln.some((r, i) => r[0] !== i || r[1] > yr(T.day))) bad('doesn’t have its three lines');
    if (!(b.sb > 0) || b.sb > T.day) bad('has no day on its safety board');
    else { const e = T.E.filter((x) => (x.k === 'hurt' || x.k === 'millaccident') && x.p === T.millId && x.d > b.sb && x.d <= T.day)[0]; if (e) out.push({ who: [e.w[0]], what: 'was hurt at the mill after the last day on its safety board' }); }
    return out;
  });
  law('n-households', 'n', 'No household is empty', 1, 'state', (T) => T.H.filter((h) => !h.gone && !h.m.length).map((h) => ({ who: [], what: 'a household with nobody in it is still open' })));
  law('n-groups', 'n', 'Circles and their members list each other', 1, 'state', (T) => {
    const out = []; T.G.forEach((g) => { if (g.gone) return; g.m.forEach((id) => { const p = T.P[id]; if (!p.g || p.g.indexOf(g.i) < 0) out.push({ who: [id], what: nm(p) + ' is in ' + ST.groupName(g) + ' but doesn’t have it on record' }); }); });
    T.P.forEach((p) => { (p.g || []).forEach((gi) => { if (!T.G[gi] || T.G[gi].m.indexOf(p.id) < 0) out.push({ who: [p.id], what: nm(p) + ' lists a circle that doesn’t list ' + him(p) }); }); });
    return out;
  });

  ST.LAWS = L;
  ST.LAWS.groups = GROUPS;
  ST.LAWS.bounds = bounds;
  ST.LAWS.byId = (id) => L.find((x) => x.id === id) || null;
  // The town's own version: the one it was founded in (towns from before versions were kept count as 1).
  ST.lawSim = (T, opts) => (opts && opts.sim) || T.sim || 1;
  ST.lawCheck = (T, opts) => {
    opts = opts || {};
    const sim = ST.lawSim(T, opts), only = opts.only ? (Array.isArray(opts.only) ? opts.only : [opts.only]) : null, res = { ok: [], broken: [], skipped: [], pc: [], sim: sim };
    const keepT = ST.T; ST.T = T;
    try {
      L.forEach((x) => {
        if (only && only.indexOf(x.id) < 0) return;
        // A law from a later version than the town's still holds once the town was upgraded through that version
        // (T.vd[from], the day the step ran, sim4.js): a state law from then on, an events law on what happened since.
        // Never a law newer than this code (from > ST.SIM: it waits for the stage that makes it true).
        const up = x.from > sim && x.from <= ST.SIM && !(opts && opts.sim) && T.vd && T.vd[x.from] != null ? T.vd[x.from] : null;
        if (x.from > sim && up == null) { res.skipped.push(x.id); return; }
        if (x.pc && !ledgerOf(T)) { res.pc.push(x.id); return; }
        let got, U = T;
        if (up != null && x.on === 'events') { U = Object.assign({}, T); U.E = T.E.filter((e) => e.d >= up); U.lawFrom = up; ST.T = U; }
        try { got = x.check(U) || []; } catch (e) { got = [{ who: [], what: 'the check itself went wrong: ' + (e && e.message || e) }]; } finally { ST.T = T; }
        if (!got.length) res.ok.push(x.id);
        else res.broken.push({ id: x.id, group: x.group, words: x.words, who: got.slice(0, 12).map((g) => g.who || []), what: got.slice(0, 12).map((g) => g.what), n: got.length });
      });
    } finally { ST.T = keepT; }
    return res;
  };
  // Plain lines for a test's failure list: "law b-old (Nobody lives past 110), 2: Edna Ruiz reached 112; ...".
  ST.lawLines = (res, max) => res.broken.map((b) => 'law ' + b.id + ' (' + b.words + ')' + (b.n > 1 ? ', ' + b.n : '') + ': ' + b.what.slice(0, max || 3).join('; '));
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
