// Small Town: the body and the mind's habits (PLAN-REAL S16). S16-A (D3): sleep, weight, fitness and pain that move with
// a life, and what being tired, worn out or in pain does to it. (S16-B: old injuries and catching illness. S16-C: what
// people notice, habits, the list on the fridge.)
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, ch = ST.ch, okE = (T, i) => i != null && i > 0 && !!T.ei[i];
  const r1 = (v) => Math.round(v * 10) / 10;

  // ---------- Sleep, weight, fitness, pain (D3) ----------
  // p.bd, grown-ups who live here (null for everybody else): [hours of sleep a night x 10, pounds, fitness 0-100, pain
  // 0-100], and while the last big turn that moves their weight is under three years old also [.., the day it came, what
  // they weighed that day, its event]. Each number has a place it is heading for, worked out from how they live (aim), and
  // goes part of the way there: every week in play, every fourth week in the town's past with a step four times as long.
  // Nothing here rolls the dice.
  const TIRED = ST.TIREDAT = 55; // under five and a half hours
  ST.tired = (p) => p.bd !== null && p.bd[0] < TIRED;
  // Work that keeps a body strong and lean, and work done sitting down. What is in neither is on its feet all day.
  const HEAVY = { 'line worker': 1, machinist: 1, farmhand: 1, loader: 1, stocker: 1, roofer: 1, plumber: 1, 'road crew': 1, mechanic: 1, janitor: 1, coach: 1, butcher: 1 };
  const DESK = { 'office clerk': 1, clerk: 1, 'town clerk': 1, 'desk clerk': 1, 'bank manager': 1, teller: 1, secretary: 1, receptionist: 1, principal: 1, editor: 1, reporter: 1, librarian: 1, driver: 1, 'police chief': 1, doctor: 1, pastor: 1, 'pharmacy tech': 1 };
  const workOf = (T, p) => { // 1 heavy, -1 at a desk, 0 on their feet or no work
    if (p.st === 'commute') return -1; if (!p.job) return 0; const r = p.job.role; if (HEAVY[r]) return 1; if (DESK[r]) return -1;
    if (r !== 'owner') return 0; const k = T.L[p.job.pl].k; return k === 'farm' || k === 'garage' || k === 'trades' ? 1 : k === 'mill' ? -1 : 0;
  };
  // What someone is built to weigh at 35 (their own hash; a few are very big), before the years, the work and the luck.
  const hk = (T, p, k) => ST.hashK(T.seed, p.id, k);
  const frame = (T, p) => { const h = hk(T, p, 'bone') + hk(T, p, 'build') - 1; return (p.sex === 'm' ? 167 : 141) + h * (h > 0 ? 88 : 48); };
  // The years do the rest: food and work changed, and the whole country put on weight (D.ERA lb). Pure; faces.js draws a
  // face on a day the body is not on record from it.
  ST.bodyAt = (T, p, day) => { const a = (day - p.b) / 365.25; return frame(T, p) + ST.WY(ST.year(day)).lb + (Math.min(a, 55) - 35) * 0.5 - Math.max(0, a - 70) * 0.9; };
  // The usual for their build: how much bigger or smaller than that somebody looks (faces.js).
  ST.bodyMid = (p) => (p.sex === 'm' ? 178 : 153);
  // What hurts, and how much on its worst ordinary day.
  const ACHE = { back: 46, hand: 42, knees: 36, arth: 34, arm: 30 };
  ST.ACHE = ACHE;
  const acheOf = (T, p, c, day) => { const y = (day - c[1]) / 365.25; return ACHE[c[0]] + (hk(T, p, c[0]) - 0.5) * 28 + (c[0] === 'hand' ? -Math.min(24, y * 2) : c[0] === 'arm' ? 0 : Math.min(12, y * 0.8)); };
  // Where the pain is heading: the worst of it, and a third of the rest. Pure.
  const painAim = ST.painAim = (T, p, day, wk) => {
    let m = 0, s = 0; const hc = p.hc, a = (day - p.b) / 365.25;
    if (hc) for (let i = 0; i < hc.length; i++) if (ACHE[hc[i][0]]) { const v = acheOf(T, p, hc[i], day); s += v; if (v > m) m = v; }
    if (p.ill) { const v = p.ill.inj || /^a broken /.test(p.ill.k) ? 58 : p.ill.k === 'cancer' ? 45 : 18; s += v; if (v > m) m = v; }
    let v = m + (s - m) / 3; if (m > 20 && wk > 0) v += 8; if (a > 65) v += (a - 65) * 0.5; if (p.pill) v -= 15;
    return v < 0 ? 0 : v > 100 ? 100 : v;
  };
  const babyIn = (T, p, day) => { const h = p.hh >= 0 ? T.H[p.hh] : null; if (h) for (let i = h.m.length - 1; i >= 0; i--) { const k = T.P[h.m[i]]; if (day - k.b < 365) return k; } return null; };
  const HEAVYW = ST.WAKEW; // the kinds of worry that keep someone up (sim8.js)
  // Where a body is heading. Written into scratch numbers, read at once: A[0-3], and the turn that moves the weight most.
  const A = [0, 0, 0, 0]; let turn = 0, turnBy = 0;
  const push = (v, e) => { A[1] += v; const n = v < 0 ? -v : v; if (n > turnBy) { turnBy = n; turn = e > 0 ? e : 0; } };
  const aim = (T, p, day, first) => {
    const a = (day - p.b) / 365.25, w = p.why, wk = workOf(T, p), b = p.bd, hb = p.hb; turn = 0; turnBy = 7.9;
    const kid = babyIn(T, p, day), mine = kid !== null && kid.pa.indexOf(p.id) >= 0;
    // Asleep: what somebody needs, less what keeps them up.
    let s = 70 + (hk(T, p, 'sleep') + hk(T, p, 'sleep2') - 1) * 15; // (some do on six hours and some need eight; nobody is tired from this alone)
    if (kid !== null) s -= mine ? 15 : 5; // (somebody else's baby is heard through a wall)
    if (p.job && p.job.sh === 2) s -= 10; // nights at the mill (R6)
    if (p.sx > 60) s -= 5; if (p.drink >= 2) s -= 5; if (p.grief > 100) s -= 8; if (b !== null && b[3] > 50) s -= 4;
    if (!first && (day > T.start - 380 || (s < 63 && s > 45))) { const o = ST.worryNow(p, T); if (o && HEAVYW[o.k]) s -= 5; } // (long ago asked only of those near the line: it is the dearest question here)
    A[0] = s;
    // On the scale.
    A[1] = ST.bodyAt(T, p, day) - wk * 8;
    if (p.st === 'jobless' && w.jobless != null) push(hk(T, p, 'idle') < 0.75 ? 14 : -9, w.jobless);
    if (p.grief > 40) push((p.grief > 250 ? 250 : p.grief) / 250 * (hk(T, p, 'mourn') < 0.6 ? -20 : 18), w.grief);
    if (mine) push(p.sex === 'f' ? 14 : 5, kid.bEv);
    if (p.ill && !p.ill.inj) push(p.ill.k === 'cancer' ? -34 : -18, p.ill.ev);
    if (p.drink >= 2) push(10, w.drinking);
    if (p.st === 'retired' && p.ret && day - p.ret < 1826) push(8, w.retired);
    if (p.sx > 60) A[1] += 5; if (p.low) A[1] += hk(T, p, 'lowwt') < 0.5 ? -8 : 8;
    // How far they can walk before they have to sit down.
    const walks = p.rt !== null && X.rtHas(p, 'dog') !== null;
    if (walks) A[1] -= 5;
    let f = 58 + (hk(T, p, 'fit') - 0.5) * 28 - Math.max(0, a - 30) * 0.45 + wk * (wk > 0 ? 12 : 8) + (walks ? 9 : 0);
    if (hb) { let n = 0; if (hb.hunt > 30) n++; if (hb.garden > 30) n++; if (hb.bowl > 30) n++; if (hb.fish > 30) n++; f += n > 2 ? 8 : n * 3; }
    if (p.st === 'jobless') f -= 4; if (p.drink >= 2) f -= 6 * (p.drink - 1); if (p.ill) f -= 22; if (p.low) f -= 6; if (s < TIRED) f -= 4;
    if (b !== null) { const o = b[1] - (p.sex === 'm' ? 200 : 170); if (o > 0) f -= o / 4; f -= b[3] / 5; }
    A[2] = f < 0 ? 0 : f > 100 ? 100 : f;
    A[3] = painAim(T, p, day, wk);
  };
  const seed = (T, p, day) => { aim(T, p, day, true); p.bd = [Math.round(A[0]), r1(A[1] < 85 ? 85 : A[1]), r1(A[2]), Math.round(A[3])]; };
  const TURNDAYS = 1095;
  ST.hook('week', (p) => {
    const T = ST.T, day = ST.C.day; let k = 1;
    if (ST.coarse) { if ((((day / 7) | 0) + p.id) % 4 !== 0) return; k = 4; }
    if (p.d || p.aw || p.jail) return;
    const b = p.bd; if (b === null) { seed(T, p, day); return; }
    aim(T, p, day, false);
    // A turn just come: what they weighed that day is kept, for "up 14 lb since the layoff". Gone after three years.
    if (turn > 0 && b[6] !== turn) { const e = T.ei[turn]; if (e && day - e.d < 60) { b[4] = e.d; b[5] = b[1]; b[6] = turn; } }
    else if (b.length > 4 && day - b[4] > TURNDAYS) b.length = 4;
    b[0] = Math.round(b[0] + (A[0] - b[0]) * (k === 1 ? 0.35 : 1));
    b[1] = r1(b[1] + (A[1] - b[1]) * 0.022 * k); if (b[1] < 85) b[1] = 85; else if (b[1] > 480) b[1] = 480;
    b[2] = r1(b[2] + (A[2] - b[2]) * 0.03 * k);
    b[3] = Math.round(b[3] + (A[3] - b[3]) * (k === 1 ? 0.35 : 1));
  });
  // The dead and the ones who left carry no body (it starts again from their age if they come home).
  ST.hook('die', (p) => { p.bd = null; });
  ST.hook('month', () => { const L = ST.T.P; for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.bd !== null && (p.aw || p.d)) p.bd = null; } });

  // ---------- What it does ----------
  // A big or a worn-out body: a weak heart and sugar come sooner and weigh heavier (CONDS and X.risk, sim4.js), 1 to 1.4.
  ST.bodyRisk = (p) => { const b = p.bd; if (b === null) return 1; const w = b[1] > 250 ? 1.3 + Math.min(0.1, (b[1] - 250) / 300) : 1, f = b[2] < 20 ? 1.3 : 1; return w > 1 && f > 1 ? 1.4 : w > f ? w : f; };
  // Pain bad enough to want something for it.
  ST.sore = (p) => p.bd !== null && p.bd[3] > 50;
  // One of a list, somebody short of sleep a little likelier (one roll, as ST.pick).
  ST.pickTired = (L, x) => { let n = 0; for (let i = 0; i < L.length; i++) n += ST.tired(L[i]) ? x : 1; let r = ST.rnd() * n; for (let i = 0; i < L.length; i++) { r -= ST.tired(L[i]) ? x : 1; if (r < 0) return L[i]; } return L[L.length - 1]; };
  // Why somebody sleeps so little: { k, ev, day }, the latest of the things that keep them up, or null. ev is -1 with
  // nothing on record. Pure. Asked when something happens to a tired person, and by the screens.
  ST.tiredWhy = (p, T0) => {
    const T = T0 || ST.T, day = T.day, w = p.why; let best = null;
    const put = (k, e, d) => { if (okE(T, e)) d = T.ei[e].d; else e = -1; if (!best || (e > 0) > (best.ev > 0) || ((e > 0) === (best.ev > 0) && d > best.day)) best = { k: k, ev: e, day: d }; };
    const kid = babyIn(T, p, day); if (kid) put('baby', kid.bEv, kid.b);
    if (p.job && p.job.sh === 2) { let e = p.job.se; if (!okE(T, e)) { e = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= (p.job.since || 0) - 1; i--) if (T.E[i].k === 'hired' && T.E[i].w[0] === p.id) { e = T.E[i].i; break; } } put('night', e, p.job.ss || p.job.since || 0); }
    if (p.grief > 100) put('grief', w.grief, 0);
    if (p.sx > 60) { const e = ST.strainCause(p); put('strain', e === w.guilt ? -1 : e, 0); }
    if (p.drink >= 2) put('drink', w.drinking, 0);
    if (!best || best.ev < 0) { const o = ST.worryNow(p, T); if (o && HEAVYW[o.k]) put(o.k === 'secret' ? 'secret' : 'worry', o.ev, 0); }
    if (!best && ST.sore(p)) { const c = (p.hc || []).filter((x) => ACHE[x[0]]).pop(); put('pain', c ? c[3] : -1, 0); }
    return best;
  };
  // Something went wrong while somebody was short of sleep: said on the event (x.tired, x.tw what kept them up) and cited.
  // A secret is never named. Call it before the event is made: c is the list of its causes, x what it carries.
  ST.tiredMark = (p, c, x) => { if (!ST.tired(p)) return; const w = ST.tiredWhy(p); x.tired = 1; if (!w) return; const e = w.ev > 0 ? ST.T.ei[w.ev] : null; if (w.k === 'secret' || (e && e.x && e.x.s)) return; x.tw = w.k; if (e && c.indexOf(e.i) < 0) c.push(e.i); };

  // ---------- Old saves (T.v 22) ----------
  // Every grown-up who lives here gets a body from their age, work and troubles as they stand (no dice). Safe to run twice.
  X.VSTEP[22] = (T) => { const L = T.live || []; for (let i = 0; i < L.length; i++) { const p = T.P[L[i]]; if (p && p.bd == null && !p.d && !p.aw && !p.jail && p.st !== 'student' && T.day - p.b >= 6575) seed(T, p, T.day); } };
  X.VMAX = 22;

  (ST.simLoaded = ST.simLoaded || {}).sim18 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
