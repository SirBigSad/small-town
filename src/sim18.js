// Small Town: the body and the mind's habits (PLAN-REAL S16). S16-A (D3): sleep, weight, fitness and pain that move with
// a life, and what being tired, worn out or in pain does to it. (S16-B: old injuries and catching illness. S16-C: what
// people notice, habits, the list on the fridge.)
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, ch = ST.ch, ev = ST.ev, here = ST.here, okE = (T, i) => i != null && i > 0 && !!T.ei[i];
  const r1 = (v) => Math.round(v * 10) / 10;

  // ---------- Sleep, weight, fitness, pain (D3) ----------
  // p.bd, grown-ups who live here (null for everybody else): [hours of sleep a night x 10, pounds, fitness 0-100, pain
  // 0-100], and while the last big turn that moves their weight is under three years old also [.., the day it came, what
  // they weighed that day, its event]. Each number has a place it is heading for, worked out from how they live (aim), and
  // goes part of the way there: every week in play, every fourth week in the town's past with a step four times as long.
  // Nothing about the four numbers rolls the dice.
  const TIRED = ST.TIREDAT = 55; // under five and a half hours
  ST.tired = (p) => p.bd !== null && p.bd[0] < TIRED;
  // Work that keeps a body strong and lean, and work done sitting down. What is in neither is on its feet all day.
  const HEAVY = { 'line worker': 1, machinist: 1, farmhand: 1, loader: 1, stocker: 1, roofer: 1, plumber: 1, 'road crew': 1, mechanic: 1, janitor: 1, coach: 1, butcher: 1 };
  const DESK = { 'office clerk': 1, clerk: 1, 'town clerk': 1, 'desk clerk': 1, 'bank manager': 1, teller: 1, secretary: 1, receptionist: 1, principal: 1, editor: 1, reporter: 1, librarian: 1, driver: 1, 'animal control officer': 1, 'dog warden': 1, 'police chief': 1, doctor: 1, pastor: 1, 'pharmacy tech': 1 };
  const workOf = (T, p) => { // 1 heavy, -1 at a desk, 0 on their feet or no work
    if (p.st === 'commute') return -1; if (!p.job) return 0; const r = p.job.role; if (HEAVY[r]) return 1; if (DESK[r]) return -1;
    if (r !== 'owner') return 0; const k = T.L[p.job.pl].k; return k === 'farm' || k === 'garage' || k === 'trades' ? 1 : k === 'mill' ? -1 : 0;
  };
  // What someone is built to weigh at 35 (their own hash; a few are very big), before the years, the work and the luck.
  const hk = (T, p, k) => ST.hashK(T.seed, p.id, k);
  // What somebody is built with never changes, so it is worked out once: [their build, the sleep they need, how fit they
  // are made, and which way being idle, mourning and a low stretch move their weight]. Kept beside the town, for one seed.
  let MADE = [], madeOf = null;
  const made = (T, p) => {
    if (madeOf !== T.seed) { madeOf = T.seed; MADE = []; } const m = MADE[p.id]; if (m !== undefined && m[6] === p.sex) return m;
    const h = hk(T, p, 'bone') + hk(T, p, 'build') - 1;
    return (MADE[p.id] = [(p.sex === 'm' ? 167 : 141) + h * (h > 0 ? 88 : 48), (hk(T, p, 'sleep') + hk(T, p, 'sleep2') - 1) * 15, (hk(T, p, 'fit') - 0.5) * 28, hk(T, p, 'idle') < 0.75 ? 14 : -9, hk(T, p, 'mourn') < 0.6 ? -20 : 18, hk(T, p, 'lowwt') < 0.5 ? -8 : 8, p.sex]);
  };
  // The years do the rest: food and work changed, and the whole country put on weight (D.ERA lb). Pure; faces.js draws a
  // face on a day the body is not on record from it.
  ST.bodyAt = (T, p, day) => { const a = (day - p.b) / 365.25; return made(T, p)[0] + ST.WY(ST.year(day)).lb + (Math.min(a, 55) - 35) * 0.5 - Math.max(0, a - 70) * 0.9; };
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
    if (p.inj !== null) for (let i = 0; i < p.inj.length; i++) { const v = injPain(T, p, p.inj[i]); s += v; if (v > m) m = v; } // (an old injury come back, S16-B)
    if (p.ill) { const v = p.ill.inj || /^a broken /.test(p.ill.k) ? 58 : p.ill.k === 'cancer' ? 45 : 18; s += v; if (v > m) m = v; }
    let v = m + (s - m) / 3; if (m > 20 && wk > 0) v += 8; if (a > 65) v += (a - 65) * 0.5; if (p.pill) v -= 15;
    return v < 0 ? 0 : v > 100 ? 100 : v;
  };
  const babyIn = (T, p, day) => { const h = p.hh >= 0 ? T.H[p.hh] : null; if (h) for (let i = h.m.length - 1; i >= 0; i--) { const k = T.P[h.m[i]]; if (day - k.b < 365) return k; } return null; };
  const HEAVYW = ST.WAKEW; // the kinds of worry that keep someone up (sim8.js)
  const TURNDAYS = 1095;
  // Where a body is heading. Written into scratch numbers, read at once: A[0-3], and the turn that moves the weight most.
  const A = [0, 0, 0, 0]; let turn = 0, turnBy = 0;
  const push = (v, e) => { A[1] += v; const n = v < 0 ? -v : v; if (n > turnBy) { turnBy = n; turn = e > 0 ? e : 0; } };
  const aim = (T, p, day, first) => {
    const a = (day - p.b) / 365.25, w = p.why, wk = workOf(T, p), b = p.bd, hb = p.hb, mk = made(T, p); turn = 0; turnBy = 7.9;
    const kid = babyIn(T, p, day), mine = kid !== null && kid.pa.indexOf(p.id) >= 0;
    // Asleep: what somebody needs, less what keeps them up.
    let s = 70 + mk[1]; // (some do on six hours and some need eight; nobody is tired from this alone)
    if (kid !== null) s -= mine ? 15 : 5; // (somebody else's baby is heard through a wall)
    if (p.job && p.job.sh === 2) s -= 10; // nights at the mill (R6)
    if (p.sx > 60) s -= 5; if (p.drink >= 2) s -= 5; if (p.grief > 100) s -= 8; if (b !== null && b[3] > 50) s -= 4;
    if (!first && (day > T.start - 380 || (s < 63 && s > 45))) { if (ST.worryWakes(p, T)) s -= 5; } // (long ago asked only of those near the line: it is the dearest question here)
    A[0] = s;
    // On the scale.
    A[1] = ST.bodyAt(T, p, day) - wk * 8;
    if (p.st === 'jobless' && w.jobless != null) push(mk[3], w.jobless);
    if (p.grief > 40) push((p.grief > 250 ? 250 : p.grief) / 250 * mk[4], w.grief);
    if (mine) push(p.sex === 'f' ? 14 : 5, kid.bEv);
    if (p.ill && !p.ill.inj) push(p.ill.k === 'cancer' ? -34 : -18, p.ill.ev);
    else if (p.sy !== null) push(p.sy[0] === 'cancer' ? -26 : -12, p.sy[2]); // (it shows before it has a name, S16-B)
    if (p.drink >= 2) push(10, w.drinking);
    if (p.st === 'retired' && p.ret && day - p.ret < 1826) push(8, w.retired);
    if (p.drink === 0 && w.sober != null && okE(T, w.sober) && day - T.ei[w.sober].d < 500) push(-22, w.sober); // (off the drink: S16-C)
    if (p.quit !== null && p.quit[3] > 0 && day - p.quit[3] < TURNDAYS) push(9, p.quit[4]); // (off the cigarettes)
    if (p.sx > 60) A[1] += 5; if (p.low) A[1] += mk[5]; if (p.hh >= 0 && T.H[p.hh].dish) A[1] += ST.foodLb(T.H[p.hh]); // (what is on the table: S21-A, D86)
    // How far they can walk before they have to sit down.
    let walks6 = 0; // (the six o'clock walk, and the cigarettes: S16-C)
    const walks = p.rt !== null && X.rtHas(p, 'dog') !== null;
    if (walks) A[1] -= 5; if (p.hab !== null && p.hab.length) { if (ST.habOf(p, 'walk') !== null) { walks6 = 6; A[1] -= 3; } if (ST.smokes(p)) walks6 -= 6; }
    let f = 58 + mk[2] - Math.max(0, a - 30) * 0.45 + wk * (wk > 0 ? 12 : 8) + (walks ? 9 : 0) + walks6;
    if (hb) { let n = 0; if (hb.hunt > 30) n++; if (hb.garden > 30) n++; if (hb.bowl > 30) n++; if (hb.fish > 30) n++; f += n > 2 ? 8 : n * 3; }
    if (p.st === 'jobless') f -= 4; if (p.drink >= 2) f -= 6 * (p.drink - 1); if (p.ill) f -= 22; if (p.low) f -= 6; if (s < TIRED) f -= 4; if (p.inj !== null) { const g = ST.gait(p); if (g) f -= g === 3 ? 16 : 8; } if (p.cg !== null && p.cg[3] === 1) f -= 6;
    if (b !== null) { const o = b[1] - (p.sex === 'm' ? 200 : 170); if (o > 0) f -= o / 4; f -= b[3] / 5; }
    A[2] = f < 0 ? 0 : f > 100 ? 100 : f;
    A[3] = painAim(T, p, day, wk);
  };
  const seed = (T, p, day) => { aim(T, p, day, true); p.bd = [Math.round(A[0]), r1(A[1] < 85 ? 85 : A[1]), r1(A[2]), Math.round(A[3])]; };
  ST.hook('week', (p) => {
    const T = ST.T, day = ST.C.day, k = !ST.coarse ? 2 : ST.C.far ? 8 : 4; if ((((day / 7) | 0) + p.id) % k !== 0) return; // (weeks at once: two in play, S22 PREP)
    if (p.d || p.aw || p.jail) return;
    const b = p.bd; if (b === null) { seed(T, p, day); return; }
    aim(T, p, day, false);
    // A turn just come: what they weighed that day is kept, for "up 14 lb since the layoff". Gone after three years.
    if (turn > 0 && b[6] !== turn) { const e = T.ei[turn]; if (e && day - e.d < 60) { b[4] = e.d; b[5] = b[1]; b[6] = turn; } }
    if (b.length > 4 && day - b[4] > TURNDAYS) b.length = 4;
    b[0] = Math.round(b[0] + (A[0] - b[0]) * (k === 2 ? 0.58 : 1));
    b[1] = r1(b[1] + (A[1] - b[1]) * 0.022 * k); if (b[1] < 85) b[1] = 85; else if (b[1] > 480) b[1] = 480;
    b[2] = r1(b[2] + (A[2] - b[2]) * 0.03 * k);
    b[3] = Math.round(b[3] + (A[3] - b[3]) * (k === 2 ? 0.58 : 1));
  });
  // The dead and the ones who left carry no body (it starts again from their age if they come home).
  ST.hook('die', (p) => { p.bd = null; });
  ST.hook('month', () => { const L = ST.T.P; for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.bd !== null && (p.aw || p.d)) p.bd = null; if (p.wn !== null && p.aw) p.wn = null; } });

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
    if (!best || best.ev < 0) { const o = ST.worryNow(p, T); if (o && HEAVYW[o.k]) put(o.k === 'secret' || o.k === 'untold' ? 'secret' : 'worry', o.ev, 0); }
    if (!best && ST.sore(p)) { const c = (p.hc || []).filter((x) => ACHE[x[0]]).pop(); put('pain', c ? c[3] : -1, 0); }
    return best;
  };
  // Something went wrong while somebody was short of sleep: said on the event (x.tired, x.tw what kept them up) and cited.
  // A secret is never named. Call it before the event is made: c is the list of its causes, x what it carries.
  ST.tiredMark = (p, c, x) => { if (!ST.tired(p)) return; const w = ST.tiredWhy(p); x.tired = 1; if (!w) return; const e = w.ev > 0 ? ST.T.ei[w.ev] : null; if (w.k === 'secret' || (e && e.x && e.x.s)) return; x.tw = w.k; if (e && c.indexOf(e.i) < 0) c.push(e.i); };

  // ======================= S16-B: old injuries that come back (D4) =======================
  // p.inj, four at most: [the part, the day, the event that did it, how it is now, the day it got that way]. Now: 0 healed,
  // 1 a limp, 2 no more ladders, 3 a cane, 4 replaced. A hand, an arm, a wrist, a leg or a face heals for good and is let go
  // after twenty years; a knee, a hip, a back or a neck comes back when they are older (the day hook below), so it stays.
  const BACK = { knee: 1, hip: 1, back: 2, neck: 2 }, YR = 365.25;
  ST.injure = (p, part, ev) => {
    if (!p || p.d || !okE(ST.T, ev)) return; const a = p.inj || (p.inj = []); X.hold(ev);
    if (a.length >= 4) { let n = a.findIndex((x) => !BACK[x[0]]); if (n < 0) n = 0; a.splice(n, 1); }
    a.push([part, ST.C.day, ev, 0, ST.C.day]);
  };
  // Which knee, arm or hip it was, for the words (their own hash of the day). Pure.
  ST.injSide = (T, p, x) => (x[0] === 'back' || x[0] === 'neck' || x[0] === 'face' ? '' : ST.hashK(T.seed, p.id, x[1], 'side') < 0.5 ? 'left' : 'right');
  ST.noLadder = (p) => { if (p.inj !== null) for (let i = 0; i < p.inj.length; i++) if (p.inj[i][3] > 0 && p.inj[i][3] < 4) return true; return false; };
  // How they walk: 0 like anybody, 1 with a limp, 3 with a cane.
  ST.gait = (p) => { let n = 0; if (p.inj !== null) for (let i = 0; i < p.inj.length; i++) { const s = p.inj[i][3]; if ((s === 1 || s === 3) && s > n) n = s; } return n; };
  // A wreck: a knee against the dash, a back or a neck, an arm; three times in ten nothing that stays. A child: an arm.
  ST.wreckHurt = (p, e) => {
    if (p.d) return; const T = ST.T, r = ST.hashK(T.seed, p.id, ST.C.day, 'inj'), kid = ST.C.day - p.b < 6575;
    const part = kid ? (r < 0.35 ? 'arm' : '') : r < 0.26 ? 'knee' : r < 0.44 ? 'back' : r < 0.6 ? 'neck' : r < 0.7 ? 'arm' : '';
    if (part) { ST.injure(p, part, e); if (part === 'back') X.pillStart(p, e); }
  };
  // A fight at the bar: a hand for the one who started it, a face for the other.
  ST.brawlHurt = (p, o, e) => { const T = ST.T; if (ST.hashK(T.seed, p.id, ST.C.day, 'fist') < 0.35) ST.injure(p, 'hand', e); if (ST.hashK(T.seed, o.id, ST.C.day, 'nose') < 0.35) ST.injure(o, 'face', e); };
  const INJACHE = [0, 14, 16, 22, 0];
  const injPain = (T, p, x) => { let v = INJACHE[x[3]]; if (v && x[0] === 'knee' && X.hasCond(p, 'knees')) v = 8; return v; };
  // Once a year, on the person's own day (ST.calDays): from fifty an old knee, hip, back or neck may come back; from
  // sixty-five a limp may turn into a cane; and a knee or a hip can be replaced in Milford, from 1975, when there is the money (never in the weeks of Thanksgiving and Christmas).
  const NEWJOINT = 3600; // 1990 dollars; Medicare or the insurance at work pays most of it
  const injYear = (T, p, C) => {
    const a = (C.day - p.b) / YR, L = p.inj;
    for (let i = L.length - 1; i >= 0; i--) {
      const x = L[i], b = BACK[x[0]];
      if (!b) { if (C.day - x[1] > 7305) L.splice(i, 1); continue; }
      if (x[3] === 4 || a < 50) continue;
      if (x[3] === 0) { const y = C.day - x[1]; if (y > 1095 && ch(y > 7305 ? 0.13 : 0.05)) { x[3] = b; x[4] = C.day; if (b === 1) tdAdd(p, 'knee', x[2], 90); } continue; }
      if (x[3] === 1 && a >= 65 && ch(0.12)) { x[3] = 3; x[4] = C.day; }
      if (b !== 1 || C.y < 1975 || a >= 84 || C.day - x[1] < 1095 || p.ill || p.out || p.jail || p.sy || tdHas(p, 'knee') || C.dow === 0 || C.dow === 6 || (C.m === 10 && C.d > 17) || (C.m === 11 && C.d > 16) || !ch(0.26)) continue;
      const h = p.hh >= 0 ? T.H[p.hh] : null; if (!h) continue;
      const cost = a >= 65 && C.y >= 1967 ? NEWJOINT / 4 : ST.insured(h) ? NEWJOINT / 5 : NEWJOINT; if (h.sav < cost + 1200) continue; // (not this year)
      const e = ev('replaced', [p.id], { m: 2, h: 9, c: [x[2]], x: { part: x[0], side: ST.injSide(T, p, x), yrs: Math.round((C.day - x[1]) / YR), amt: Math.round(cost) }, f: 1 });
      ST.mv('h', h, 'out', null, Math.round(cost), 'newjoint'); x[3] = 4; x[4] = C.day;
      if (x[0] === 'knee' && p.hc) p.hc = p.hc.filter((c) => c[0] !== 'knees');
      ST.setOut(p, C.day + 4, 'hospital'); ST.K(T).at = null; X.hold(e);
    }
    if (!L.length) p.inj = null;
  };
  ST.hook('day', (C) => { const T = ST.T, ps = ST.calDays(T, C.y).p[C.doy]; if (ps) for (let i = 0; i < ps.length; i++) { const p = T.P[ps[i]]; if (p.inj !== null && !p.d && !p.aw) injYear(T, p, C); } });

  // ======================= S16-B: what goes around (D5) =======================
  // p.cg = [what (D.CATCH), the day they caught it, who from (-1 nobody here), how it is (0 coming on, 1 sick, 2 over), its
  // event, the day it shows, the day it is over, where they got it]. T.cgs: what is going around now, [{ k, ev, d the day it
  // began, n sick so far, a caught it so far (the ones it is still coming on in too), s first cases, h 1 when something kept cites it }]. It begins with one case on the year's own day
  // (a hash) and goes from one person to the next only where two people really are together: a house, a classroom, a shift, a
  // pew, a stool at the counter. In the past only houses and classrooms are asked. A chickenpox or a measles is had once.
  const CT = D.CATCH, CAP = 0.4;
  const HOW = { home: [0.42, 0.35], class: [0.42, 0.37], work: [0.2, 0], church: [0.1, 0], usual: [0.13, 0] }; // [in play, in the past]
  // Those with anything (kept in ST.K, smallest id first; a rebuild gives the same).
  const cgBuild = (T) => { const o = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].cg !== null) o.push(i); return o; };
  const cgList = (T) => { const K = ST.K(T); return K.cg || (K.cg = cgBuild(T)); };
  ST.KCHK.push((T) => { const c = ST.K(T).cg; return !c || c.join() === cgBuild(T).join() ? null : 'the list of the sick (' + c.length + ') differs from a rebuild'; });
  const cgOff = (T, p) => { p.cg = null; const L = cgList(T), i = L.indexOf(p.id); if (i >= 0) L.splice(i, 1); };
  const cgOn = (T, p, g) => { const L = cgList(T); if (p.cg === null) { let i = L.length; while (i > 0 && L[i - 1] > p.id) i--; L.splice(i, 0, p.id); } p.cg = g; };
  const ageY = (p, day) => (day - p.b) / YR;
  // Can they catch it? Not while they have something, nor again within two months, nor the childhood ones twice.
  const open = (T, p, k, day) => {
    if (p.d || p.aw || p.jail || p.out || (p.cg !== null && (p.cg[3] < 2 || p.cg[0] === k || (k === 'flu' && p.cg[0] === 'pneu')))) return false;
    const c = CT[k], a = ageY(p, day); return c.kids ? a >= 2 && a < 18 && !(p.cgh & c.kids) : a >= 0.5;
  };
  const infect = (T, C, p, k, from, how) => { const S = seasonOf(T, k); if (S) S.a = (S.a || S.n) + 1; const c = CT[k], s = C.day + Math.max(1, c.inc + (k === 'flu' || k === 'cold' ? ST.ri(2) : ST.ri(3) - 1)); cgOn(T, p, [k, C.day, from, 0, -1, s, s + c.len, how]); };
  const room = (p, C) => Math.floor((ST.dnum(C.m < 7 ? C.y - 1 : C.y, 8, 1) - p.b) / YR / 2); // two grades to a room
  ST.classroom = room;
  // (Some winters are worse than others: the season's own hash.) One roll for each group they share with others that week; one of the others catches it.
  const spread = (T, C, p, S, again) => { // again: the second time, five days on, at home only
    const k = S.k, wk = ST.coarse ? 1 : 0, f = (ST.lockOn() ? 0.3 : 1) * (k === 'cold' ? 0.8 : k === 'flu' ? 1.15 : k === 'pox' || k === 'measles' ? 1.7 : 1) * (0.65 + ST.hashK(T.seed, S.d, 'bad') * 0.7); let n = 0; const pool = [];
    const roll = (how) => { if (pool.length && (S.a || S.n) < T.live.length * CAP && ch(HOW[how][wk] * f)) { infect(T, C, pool[ST.ri(pool.length)], k, p.id, how); n++; } pool.length = 0; };
    const add = (q) => { if (q && q !== p && open(T, q, k, C.day)) pool.push(q); };
    if (p.hh >= 0) { const m = T.H[p.hh].m; for (let i = 0; i < m.length; i++) add(T.P[m[i]]); roll('home'); }
    if (again) return;
    if (p.st === 'student' && !ST.schoolOff(C.day, C)) { const r = room(p, C), L = C.students; for (let i = 0; i < L.length; i++) { const q = T.P[L[i]]; if (q.hh !== p.hh && room(q, C) === r) add(q); } roll('class'); }
    if (wk) return;
    if (p.job && !p.stk) { const l = T.L[p.job.pl], b = l.biz; if (b && !b.closed) { for (let i = 0; i < b.staff.length; i++) { const q = T.P[b.staff[i]]; if (q.hh !== p.hh && q.job && (q.job.sh || 0) === (p.job.sh || 0)) add(q); } if (l.own >= 0 && l.own !== p.id && l.k !== 'mill') add(T.P[l.own]); roll('work'); } }
    if (ageY(p, C.day) >= 16) { const sun = C.day - (C.dow || 7), g = ST.goes(T, p, sun); if (g >= 0) { for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (q.hh !== p.hh && ageY(q, C.day) >= 16 && open(T, q, k, C.day) && ST.goes(T, q, sun) === g) pool.push(q); } roll('church'); } }
    if (p.rt !== null || (p.g && p.g.length)) { const m = ST.slotMates(p, null); for (let i = 0; i < m.length; i++) if (m[i].hh !== p.hh) add(m[i]); roll('usual'); }
  };
  const seasonOf = (T, k) => { const L = T.cgs; if (L) for (let i = 0; i < L.length; i++) if (L[i].k === k) return L[i]; return null; };
  // It begins: the event everybody who catches it goes back to, and the first one to have it (out of town, most likely).
  const begin = (T, C, k) => { const e = ev('flu', [], { m: 1, h: 8, x: { k: k, n: 0 } }); T.ei[e].keep = C.day + 250; const S = { k: k, ev: e, d: C.day, n: 0, s: 0, a: 0 }; if (!T.cgs) ST.kset(T, 'cgs').cgs = []; T.cgs.push(S); firstCase(T, C, S); };
  const firstCase = (T, C, S) => { S.s++; const kid = CT[S.k].kids, A = kid || ch(0.5) ? C.students : T.live, L = []; for (let i = 0; i < A.length; i++) { const p = T.P[A[i]]; if (open(T, p, S.k, C.day)) L.push(p); } if (L.length) infect(T, C, L[ST.ri(L.length)], S.k, -1, ''); };
  // The day it shows: they go down with it, and pass it on (most of that happens before they know).
  const onset = (T, C, p) => {
    const g = p.cg, k = g[0], S = seasonOf(T, k), c = CT[k]; g[3] = 1; if (c.kids) p.cgh |= c.kids;
    if (!S) return; S.n++; const fe = T.ei[S.ev]; if (fe) fe.x.n = S.n;
    if (g[2] >= 0 && T.P[g[2]].d) g[2] = -1; // (whoever gave it to them has died since: it was going around)
    if (c.bed) p.n[4] = Math.max(2, p.n[4] - 25);
    if (!ST.coarse) { const o = g[2] >= 0 ? T.P[g[2]] : null, ge = o && o.cg !== null && o.cg[0] === k ? o.cg[4] : -1, x = { k: k, at: g[7] }; if (ge > 0 && T.ei[ge]) x.cw = ge; g[4] = ev('caught', o ? [p.id, o.id] : [p.id], { m: 1, h: 7 + ST.ri(4), c: [S.ev], x: x, f: 0 }); }
    spread(T, C, p, S);
  };
  // The day it is over. The flu can go to the lungs of the old, the very young and anyone whose heart or lungs were bad already
  // (less often with a doctor in town); pneumonia kills some of the old.
  const over = (T, C, p) => {
    const g = p.cg, k = g[0], S = seasonOf(T, k), a = ageY(p, C.day), med = ST.WY(C.y).med;
    if (k === 'flu') {
      const weak = a >= 65 || (p.hc && (X.hasCond(p, 'heart') || X.hasCond(p, 'lungs')));
      if (weak && !p.ill && ch((a >= 75 ? 0.09 : 0.05) * (ST.docFor(p) ? 0.7 : 1.2))) {
        const fe = S ? S.ev : -1; let e = fe;
        if (!ST.coarse) { e = ev('caught', [p.id], { m: 1, h: 9, c: [fe], x: { k: 'pneu' }, f: 0 }); keepTo(e, C.day + 90); if (S) S.h = 1; }
        cgOn(T, p, ['pneu', C.day, -1, 1, e, C.day, C.day + CT.pneu.len, '']); if (S && okE(T, fe)) { S.h = 1; X.hold(fe); } return;
      }
    }
    if (k === 'pneu' && a >= 60 && ch((a >= 80 ? 0.3 : 0.16) / med)) { const e = okE(T, g[4]) ? g[4] : S && okE(T, S.ev) ? S.ev : p.bEv; X.hold(e); if (S && okE(T, S.ev)) { S.h = 1; X.hold(S.ev); } ST.die(p, 'pneumonia', [e]); return; } // (its cause is kept for good: S17-C)
    // One in ten grown-ups is left with a cough, and ought to see the doctor about it (on the list: S16-C).
    if (k === 'flu' && a >= 18 && ch(0.1)) tdAdd(p, 'cough', okE(T, g[4]) ? g[4] : S ? S.ev : -1, 25);
    g[3] = 2; if (ST.coarse) cgOff(T, p);
  };
  // What a sudden death of the lungs, or in the night, owes to what was going around: the season's event.
  ST.cgCite = (p, c) => { const T = ST.T, g = p.cg; if (g === null || g[3] < 1 || (c !== 'pneumonia' && c !== 'heart failure' && c !== 'in their sleep')) return []; const S = seasonOf(T, g[0]), e = okE(T, g[4]) ? g[4] : S ? S.ev : -1; if (S && okE(T, e)) { S.h = 1; X.hold(S.ev); } return okE(T, e) && (g[0] === 'flu' || g[0] === 'pneu') ? [X.hold(e)] : []; };
  // Every day: is something starting; who goes down with it, who passes it on a second time, who is over it.
  const START = [['flu', 11, 72, 'flu'], ['cold', 8, 40, 'fall'], ['cold', 2, 40, 'spring'], ['pox', 2, 70, 'pox'], ['measles', 2, 70, 'meas']];
  ST.hook('day', (C) => {
    const T = ST.T;
    if (CT.flu.mo.indexOf(C.m) >= 0 || CT.cold.mo.indexOf(C.m) >= 0 || C.m === 4) for (let i = 0; i < START.length; i++) {
      const s = START[i], y = C.m < s[1] ? C.y - 1 : C.y, d0 = ST.dnum(y, s[1], 5); if (C.day < d0 || C.day > d0 + s[2] || C.day !== d0 + Math.floor(ST.hashK(T.seed, y, s[3]) * s[2])) continue;
      if (CT[s[0]].kids && ST.hashK(T.seed, y, s[3], 'yr') >= ST.WY(C.y)[s[0]]) continue;
      if (seasonOf(T, s[0]) || ST.lockOn()) continue; begin(T, C, s[0]);
    }
    if (!T.cgs || !T.cgs.length) { const L0 = ST.K(T).cg; if (L0 && !L0.length) return; }
    const L = cgList(T).slice(), left = {};
    for (let i = 0; i < L.length; i++) {
      const p = T.P[L[i]], g = p.cg; if (g === null) continue;
      if (p.d || p.aw) { cgOff(T, p); continue; }
      if (g[3] === 0) { if (C.day >= g[5]) onset(T, C, p); }
      else if (g[3] === 1) { if (C.day >= g[6]) over(T, C, p); else if (C.day === g[5] + 5 && g[0] !== 'pneu') { const S = seasonOf(T, g[0]); if (S) spread(T, C, p, S, 1); } }
      else if (C.day - g[6] > 45) { cgOff(T, p); continue; }
      if (p.cg !== null && p.cg[3] < 2) left[p.cg[0]] = 1;
    }
    if (T.cgs) for (let i = T.cgs.length - 1; i >= 0; i--) {
      const S = T.cgs[i]; if (left[S.k] || (S.k === 'flu' && left.pneu)) continue;
      // Gone out before it went round: in its first weeks somebody else brings it home.
      if (C.day - S.d < 50 && S.s < 4 && S.n < T.live.length * 0.12) { firstCase(T, C, S); continue; }
      // Over. The winters with the flu are kept for good while anybody caught it in play; the rest are let go after a year.
      const e = T.ei[S.ev]; if (e && !S.h && e.keep !== 1 && !(S.k === 'flu' && !ST.coarse && S.n > 9)) e.keep = C.day + 370; T.cgs.splice(i, 1); if (!T.cgs.length) ST.kdel(T, 'cgs');
    }
  });
  ST.hook('die', (p) => { if (p.cg !== null) cgOff(ST.T, p); if (p.sy !== null) { const e = ST.T.ei[p.sy[5]]; if (e) e.x.s = 0; p.sy = null; } });

  // ---------- Putting off the doctor (D5) ----------
  // Some illnesses show before they have a name. p.sy, while someone tells himself it is nothing: [the illness it will turn
  // out to be, the day it first showed, that event, the day they will go, how many weeks somebody at home has been after them
  // about it, the event of them saying so (Only you know)]. The proud and the set in their ways wait longest; a husband or wife
  // who is fond of them and lies awake over it (D9) gets them there sooner. Every week takes a little off their chances (named(), sim2.js).
  const SIGNS = {
    cancer: ['{0} has taken in the belt two notches and says it’s the heat.', '{0} has had a cough for a month now.', '{0} isn’t finishing supper lately.'],
    'a bad heart': ['{0} stopped halfway up the stairs and pretended to look at a picture.', '{0} sat down in the middle of the grocery and said it was the heat.'],
    'lung trouble': ['{0} has had a cough for a month now.', '{0} coughs all night and says it’s the dust.'],
    'kidney failure': ['{0}’s shoes don’t fit by evening anymore.', '{0} is tired all day and won’t say why.']
  };
  ST.putOff = (p, a, k, cz) => {
    if (a < 45 || !SIGNS[k]) return false; const T = ST.T, C = ST.C, s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null, near = s && here(s) && ST.aff(s, p) > 50;
    const st = (p.t[TR.nerve] + p.t[TR.trad]) / 2 - (near ? 6 : 0) + (50 - steady(p)) / 4; /* (whoever puts things off puts this off too: S16-C) */ if (st < 54 || !ch(0.35 + (st - 54) / 50)) return false;
    const L = SIGNS[k], e = X.hold(ev('moment', [p.id], { m: 1, c: cz, x: { t: L[Math.floor(ST.hashK(T.seed, p.id, C.day, 'sign') * L.length)], c: 'loss' }, f: 0 }));
    p.sy = [k, C.day, e, C.day + 42 + ST.ri(Math.round(40 + (st - 54) * 4)), 0, -1]; return true;
  };
  // Their weekly look while it goes on; true on the week they go at last.
  ST.syWeek = (p) => {
    const T = ST.T, C = ST.C, y = p.sy; if (!okE(T, y[2])) y[2] = -1;
    if (C.day >= y[3]) { y[4] = Math.max(1, Math.round((C.day - y[1]) / 7)); return true; }
    if (y[5] < 0 && C.day - y[1] >= 28) y[5] = X.hold(ev('putoff', [p.id], { m: 2, h: 20, c: [y[2]], x: { s: 1, k: y[0] }, f: 0 }));
    const s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null;
    if (s && here(s) && ST.aff(s, p) > 50 && y[3] - C.day > 10) { const w = ST.worryNow(s, T); if (w && w.k === 'sick' && w.o === p.id) y[3] -= 4; }
    return false;
  };

  // ======================= S16-C: the list on the fridge (D8) =======================
  // p.td, five at most: [what, the day it went on, the event it came of, the day it is due, who it is about or -1]. What:
  //   sorry   an apology owed to somebody they like (an argument told of, sim2.js)
  //   dish    a dish somebody brought food in, to take back ('soup', sim10.js)
  //   cough   a cough that stayed after the flu     knee  an old injury come back: see the doctor about it
  //   taxes   every March, with a fee for the ones who mail it late     furnace  somebody to look at the furnace before the cold
  //   thanks  the thank-you notes after a wedding
  //   gutter  the gutters, every fall (the head of a home of their own)     bill  the light bill, in a month with nothing left
  // How steady somebody is (ST.steady, 0 to 100: honest, easy in their nerves, off the drink) is how likely a week is to see
  // the next thing done. What is put off costs something (late below). A broken part of the house isn't on record here: it is
  // in l.br, and how soon it is mended goes by the same steadiness (sim17.js mend). In the past asked every fourth week.
  const TDMAX = 5, SORRYDAYS = 3650, DISHES = 3; // (three dishes on one counter, and the rest go back the same day)
  const steady = ST.steady = (p) => { const s = (p.t[TR.honest] + 100 - p.t[TR.nerve]) / 2 - p.drink * 12 - (p.low ? 20 : 0) - (p.grief > 150 ? 10 : 0); return s < 0 ? 0 : s > 100 ? 100 : s; };
  // How much sooner or later than most they see to things: 0.55 to 1.45.
  ST.steadyX = (p) => 0.55 + steady(p) * 0.009;
  const doIt = (p, k) => { const s = steady(p), c = s < 27 ? 0.04 : s > 72 ? 0.95 : (s - 25) / 50; return k === 1 ? c : 1 - Math.pow(1 - c, k); };
  // Kept until a day, not for good: a small event stays while it is on somebody's list.
  const keepTo = ST.keepTo = (i, day) => { const e = ST.T.ei[i]; if (e && e.m === 1 && (!e.keep || (e.keep > 2 && e.keep < day))) { e.keep = day; if (e.c) for (let j = 0; j < e.c.length; j++) keepTo(e.c[j], day + 1); } return i; }; // (and what it came of as long, so nothing on record points at something forgotten)
  const tdHas = ST.listHas = (p, k, o) => { const a = p.td; if (a !== null) for (let i = 0; i < a.length; i++) if (a[i][0] === k && (o == null || a[i][4] === o)) return a[i]; return null; };
  const tdAdd = ST.listAdd = (p, k, e, days, o) => {
    if (p.d || p.aw || p.jail || !okE(ST.T, e) || ST.C.day - p.b < 6575 || (p.td !== null && (p.td.length >= TDMAX || (k === 'dish' && p.td.filter((x) => x[0] === k).length >= DISHES) || tdHas(p, k, o == null ? -1 : o)))) return false;
    keepTo(e, ST.C.day + (k === 'sorry' ? SORRYDAYS : days) + 120); (p.td || (p.td = [])).push([k, ST.C.day, e, ST.C.day + days, o == null ? -1 : o]); return true;
  };
  const tdOff = (p, i) => { p.td.splice(i, 1); if (!p.td.length) p.td = null; };
  // An argument between two who like each other: whoever has the shorter temper owes the apology.
  ST.oweSorry = (p, q, e) => {
    if (p.hh === q.hh || ST.rel(p, q)[4] || ST.aff(p, q) <= 0 || ST.aff(q, p) <= 0) return; const a = p.t[TR.temper] >= q.t[TR.temper] ? p : q; tdAdd(a, 'sorry', e, 30, a === p ? q.id : p.id);
  };
  const say = (k, w, t, c) => { if (!ST.coarse) ev('moment', w, { m: 1, h: 17 + ST.ri(3), c: c, x: { t: t, c: k }, f: 1 }); };
  // Done, this week.
  const done = (T, p, x) => {
    const o = x[4] >= 0 ? T.P[x[4]] : null;
    if (x[0] === 'sorry') { ST.speakAgain(p, o); ST.bump(p, o, 9, 8); say('family', [p.id, o.id], '{0} went over to {1}’s and said {0e} was sorry.', [x[2]]); }
    else if (x[0] === 'dish') { if (o && here(o)) { ST.bump1(o, p, 3, 2); say('family', [p.id, o.id], '{0} took {1}’s dish back, with something in it.', [x[2]]); } }
    else if (x[0] === 'lent') { const r = lentRow(T, x[4], p.id); if (r) { say('family', [p.id, x[4]], '{0} finally took {1} back ' + (typeof r[2] === 'number' ? D.THING[ST.thingOf(r[2]).k][1] : D.LEND[r[2]][1]) + ' {1e} had lent {0o}.', [x[2]]); lentBack(T, r, 3); } }
    else if (x[0] === 'knee' || x[0] === 'cough') p.n[4] = Math.min(100, p.n[4] + 4);
  };
  // Left too long. True when that is the end of it.
  const late = (T, C, p, x) => {
    const k = x[0], o = x[4] >= 0 ? T.P[x[4]] : null, over = C.day - x[3], h = p.hh >= 0 ? T.H[p.hh] : null;
    if (k === 'sorry') return over > SORRYDAYS - 60 || ST.aff(p, o) < -20 || !!ST.rel(p, o)[4];
    if (k === 'knee') return over > 1100;
    if (over < 0) return false;
    if (k === 'dish') { if (over < 45) return false; if (o && here(o)) { ST.bump1(o, p, -6, -4); lendIt(T, o, p, 'dish', x[2], x[1]); } return true; } // (it isn't on the list any more, but it is still her dish: S23-A)
    if (k === 'lent') return over > 90 || !lentRow(T, x[4], p.id);
    if (k === 'cough') { if (p.cg !== null && p.cg[3] < 2) return true; if (!p.ill && p.sy === null && !p.out && ch(0.5)) lungs(T, C, p, x[2]); return true; }
    if (k === 'gutter') { if (h) ST.gutterLeft(h, p); return true; }
    if (k === 'furnace') { if (h) ST.furnaceLeft(h); return true; }
    if (k === 'thanks') { const e = okE(T, x[2]) ? T.ei[x[2]] : null, ks = ST.rkeys(p); if (e) for (let i = 0, n = 0; i < ks.length && n < 6; i++) { const q = T.P[+ks[i]]; if (here(q) && q.hh !== p.hh && p.r[ks[i]][0] > 40 && ageY(q, C.day) > 40) { ST.bump1(q, p, -3, -1); n++; } } return true; }
    if (k === 'taxes') { if (h && C.y >= 1950) { ST.mv('h', h, 'out', null, 45, 'latefee'); if (!ST.coarse && okE(T, x[2])) ev('moment', [p.id], { m: 1, h: 17, c: [x[2]], x: { t: '{0} mailed the taxes late, and there will be a fee.', c: 'money' }, f: -1 }); } return true; }
    if (k === 'bill') { if (h && h.sav < 1500) shutoff(T, C, p, h, x[2]); return true; }
    return true;
  };
  // A cough left until it is pneumonia.
  const lungs = (T, C, p, c) => {
    let e = c; if (!ST.coarse) e = ev('caught', [p.id], { m: 1, h: 9, c: [c], x: { k: 'pneu', co: 1 }, f: 0 });
    cgOn(T, p, ['pneu', C.day, -1, 1, e, C.day, C.day + CT.pneu.len, '']); keepTo(e, C.day + 60);
  };
  // The lights go off until the bill is paid, a few days and a fee later (h.lo: [the day they are back on, the event]).
  const shutoff = (T, C, p, h, c) => {
    const e = ev('shutoff', [p.id], { m: 2, h: 10, p: h.pl, c: [c], x: { ln: ST.hhName(h) }, f: -2 }), n = 2 + ST.ri(6);
    ST.kset(h, 'lo').lo = [C.day + n, e]; ST.mv('h', h, 'out', null, 40, 'lightsback'); h.ten = Math.min(100, h.ten + 4);
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; q.n[0] = Math.max(0, q.n[0] - 20); q.n[1] = Math.max(0, q.n[1] - 20); }
  };
  ST.lightsOut = (h, day) => !!(h && h.lo && day < h.lo[0]);
  const listWeek = (T, C, p, k) => {
    // The one due first; whatever they say about the rest of it.
    const L = p.td; let b = 0; for (let i = L.length - 1; i >= 0; i--) { const o = L[i][4] >= 0 ? T.P[L[i][4]] : null; if (o && o.d) { tdOff(p, i); if (p.td === null) return; } }
    for (let i = 1; i < L.length; i++) if (L[i][3] < L[b][3]) b = i;
    const x = L[b], o = x[4] >= 0 ? T.P[x[4]] : null, able = !p.out && !p.ill && !(p.cg !== null && p.cg[3] === 1);
    if (able && (x[0] !== 'sorry' || (here(o) && !o.jail)) && ch(x[0] === 'sorry' ? Math.pow(steady(p) / 100, 3) * 0.013 * k : doIt(p, k) * (x[0] === 'knee' ? 0.5 : 1))) { done(T, p, x); tdOff(p, b); if (p.td === null) return; }
    for (let i = p.td.length - 1; i >= 0; i--) if (late(T, C, p, p.td[i])) { tdOff(p, i); if (p.td === null) return; }
  };
  // On a home's own day of the month: the light bill, when there is nothing left to pay it with; and in October the gutters.
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (h.gone || !h.m.length || h.pl < 0 || (h.sav >= 300 && C.m !== 9 && C.m !== 2 && C.m !== 8)) return;
    const p = ST.adults(h)[0]; if (!p || !here(p)) return;
    if (h.sav < 300 && !(h.lo && C.day - h.lo[0] < 1100)) { const c = okE(T, h.why.broke) ? h.why.broke : h.why.tight; if (okE(T, c) && ch(0.18)) tdAdd(ST.choreOf(h, 4) || p, 'bill', c, 45); } // (whoever pays the bills, S21-A, D87)
    if (C.m === 9 && h.own && T.L[h.pl].k === 'home' && T.L[h.pl].pt && (C.day - p.b) / YR < 76 && ch(0.7)) tdAdd(p, 'gutter', ST.cameBy(T, h, T.L[h.pl]), 45);
    if (C.m === 2 && h.own && T.L[h.pl].k === 'home' && ch(0.55)) tdAdd(p, 'taxes', ST.cameBy(T, h, T.L[h.pl]), ST.dnum(C.y, 3, 15) - C.day);
    if (C.m === 8 && h.own && T.L[h.pl].k === 'home' && T.L[h.pl].pt && ch(0.4)) tdAdd(p, 'furnace', ST.cameBy(T, h, T.L[h.pl]), 50);
  });
  // The thank-you notes: the bride's to write, as a rule.
  ST.hook('ev', (e) => { if (e.k !== 'wedding' || e.w.length < 2) return; const a = ST.T.P[e.w[0]], b = ST.T.P[e.w[1]]; tdAdd(a.sex === 'f' || b.sex !== 'f' ? a : b, 'thanks', e.i, 60); });
  // The one the apology was owed to dies: it never got said ('toolate'), and it stays with them (p.rg, R14).
  ST.hook('die', (p, de) => {
    const T = ST.T; p.td = null; p.hab = null; p.quit = null;
    for (const id in p.r) { const o = T.P[+id]; if (!o || o.d || o.td === null || !here(o)) continue; const x = tdHas(o, 'sorry', p.id); if (!x) continue; tdOff(o, o.td.indexOf(x)); if (okE(T, x[2])) ST.regretOf(o, 'sorry', ev('toolate', [o.id, p.id], { m: 2, c: [x[2], de], f: -2 }), p.id); }
  });

  // ======================= S16-C: habits (D7) =======================
  // p.hab (null: not looked at yet, a grown-up's first week), four at most: [what, how strong 0-100, what brings it on, since].
  // What: smoke; word (the crossword at six) and walk (a walk at six in the morning), brought on by the house (its lot); beer
  // (one after work), by the job (its place); mom (calling her on Sunday), by their mother (her number). With its cue there a
  // habit grows stronger; with the cue gone (moved, retired, a death) it goes a little every week. Who would take to what is
  // their own hash. p.quit: [what, tries, the day of the last one, the first day without or 0, the event].
  const HABMAX = 4;
  const hab = ST.habOf = (p, k) => { const a = p.hab; if (a) for (let i = 0; i < a.length; i++) if (a[i][0] === k) return a[i]; return null; };
  ST.smokes = (p) => hab(p, 'smoke') !== null && !(p.quit !== null && p.quit[3] > 0);
  const momOf = (T, p) => { for (let i = 0; i < p.pa.length; i++) { const m = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (m && m.sex === 'f') return m; } return null; };
  // Whether they smoke from their first year grown (or their first day here): the year's share of the country (D.ERA smoke),
  // more with a parent, a husband or wife who does, or the crowd they ran with at school.
  const smoker = (T, p, day, a) => {
    let f = ST.WY(ST.year(day)).smoke * (p.sex === 'm' ? 1.12 : 0.88) * (a > 70 ? 0.55 : a < 20 ? 1.12 : 1) * (p.edu === 2 ? 0.65 : 1.06), near = false;
    for (let i = 0; i < p.pa.length; i++) { const q = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (q && ST.smokes(q)) near = true; } if (p.sp >= 0 && ST.smokes(T.P[p.sp])) near = true;
    f *= near ? 1.35 : 0.88; if (p.ch && p.ch.crowd === 'smokers') f *= 2; return hk(T, p, 'smoke') < f;
  };
  const wants = (T, p, k, a) => {
    const h = p.hh >= 0 ? T.H[p.hh] : null;
    if (k === 'word') return h && h.pl >= 0 && a > 32 && p.t[TR.wit] > 52 && hk(T, p, 'word') < 0.22 ? h.pl : -1;
    if (k === 'walk') return h && h.pl >= 0 && a > 42 && a < 82 && hk(T, p, 'walk') < 0.13 && !ST.gait(p) && X.rtHas(p, 'dog') === null ? h.pl : -1;
    if (k === 'beer') return p.job && p.drink > 0 && a >= 21 && hk(T, p, 'beer') < 0.5 ? p.job.pl : -1;
    if (k === 'mom') { const m = momOf(T, p); return m && !m.d && m.hh !== p.hh && a > 19 && hk(T, p, 'mom') < 0.5 && ST.aff(p, m) > 25 ? m.id : -1; }
    return -1;
  };
  const FORMS = ['mom', 'beer', 'word', 'walk'];
  const habSeed = (T, p, day) => {
    const a = ageY(p, day), L = p.hab = []; if (smoker(T, p, day, a)) L.push(['smoke', 80, -1, Math.round(p.b + 17.5 * YR)]);
    for (let i = 0; i < FORMS.length; i++) { const c = wants(T, p, FORMS[i], a); if (c >= 0) L.push([FORMS[i], 50 + Math.floor(hk(T, p, 'str' + i) * 40), c, Math.max(Math.round(p.b + 20 * YR), day - Math.floor(hk(T, p, 'since' + i) * 2500))]); }
  };
  const habWeek = (T, C, p, k) => {
    const L = p.hab, h = p.hh >= 0 ? T.H[p.hh] : null, a = ageY(p, C.day);
    for (let i = L.length - 1; i >= 0; i--) {
      const x = L[i], w = x[0]; let on = true;
      if (w === 'smoke') { if (p.quit !== null && p.quit[3] > 0) on = false; }
      else if (w === 'mom') {
        const m = T.P[x[2]]; if (m.d) { L.splice(i, 1); if (!ST.coarse && okE(T, m.dEv) && C.day - m.d < 40) say('loss', [p.id], '{0} picked up the phone on Sunday to call Mom, the way {0e} always did, and put it down again.', [m.dEv]); continue; }
        if (m.hh >= 0 && m.hh === p.hh) on = false; else p.n[2] = Math.min(100, p.n[2] + 1);
      }
      else if (w === 'beer') { if (p.drink === 0 && okE(T, p.why.sober)) { L.splice(i, 1); continue; } on = !!p.job && p.job.pl === x[2]; }
      else on = !!h && h.pl === x[2] && !(w === 'walk' && ST.gait(p) > 0);
      x[1] += on ? k : -5 * k; if (x[1] > 100) x[1] = 100;
      if (!on && (w === 'word' || w === 'walk') && x[1] < 50 && h && h.pl >= 0 && h.pl !== x[2] && !(w === 'walk' && ST.gait(p) > 0)) { if (ch(0.5)) { x[2] = h.pl; continue; } x[1] = Math.min(x[1], 20); } // (half of them take it up again in the new place)
      if (x[1] <= 0 && w !== 'smoke') L.splice(i, 1);
    }
    // Once a year: something new becomes a habit. (Smoking starts young or not at all.)
    if (L.length < HABMAX && ((((C.day / 28) | 0) + p.id) % 13) === 0 && (k > 1 || ((C.day / 7) | 0) % 4 === p.id % 4)) for (let i = 0; i < FORMS.length && L.length < HABMAX; i++) if (hab(p, FORMS[i]) === null) { const c = wants(T, p, FORMS[i], a); if (c >= 0 && ch(FORMS[i] === 'mom' ? 0.7 : 0.35)) L.push([FORMS[i], 30, c, C.day]); }
    if (hab(p, 'smoke') !== null) quitWeek(T, C, p, k);
  };
  // What frightens somebody into it: a child born, something found in the chest, the lungs, someone close who died of theirs.
  const LUNG = { cancer: 1, 'a bad heart': 1, 'lung trouble': 1, pneumonia: 1, 'heart failure': 1, 'a heart attack': 1 };
  const scare = (T, p, day) => {
    for (let i = p.kids.length - 1; i >= 0; i--) { const q = T.P[p.kids[i]]; if (day - q.b < 60 && okE(T, q.bEv)) return ['baby', q.bEv]; }
    if (p.ill && !p.ill.inj && LUNG[p.ill.k] && okE(T, p.ill.ev)) return ['ill', p.ill.ev];
    if (p.hc) for (let i = 0; i < p.hc.length; i++) { const c = p.hc[i]; if ((c[0] === 'heart' || c[0] === 'lungs' || c[0] === 'bp') && day - c[1] < 100 && okE(T, c[3])) return ['ill', c[3]]; }
    if (p.cg !== null && p.cg[0] === 'pneu' && okE(T, p.cg[4])) return ['ill', p.cg[4]];
    const g = p.why.grief; if (okE(T, g) && day - T.ei[g].d < 90 && T.ei[g].k === 'death' && T.P[T.ei[g].w[0]] && LUNG[T.P[T.ei[g].w[0]].cz]) return ['dead', g];
    const s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null; if (s && s.ill && LUNG[s.ill.k] && okE(T, s.ill.ev)) return ['sp', s.ill.ev];
    return null;
  };
  const quitWeek = (T, C, p, k) => {
    const q = p.quit;
    if (q !== null && q[3] > 0) {
      // Without one: the pull is strongest in the first weeks; a funeral, strain, a drink or somebody smoking across the
      // table brings it back, and every try holds a little better than the last.
      const n = (C.day - q[3]) / 7, s = p.sp >= 0 ? T.P[p.sp] : null, g = p.why.grief, fn = okE(T, g) && C.day - T.ei[g].d < 28 && T.ei[g].k === 'death', sm = s !== null && !p.sep && ST.smokes(s);
      if (n >= 52) { // it held
        p.hab.splice(p.hab.indexOf(hab(p, 'smoke')), 1); if (okE(T, q[4])) { X.hold(q[4]); T.ei[q[4]].x.held = 1; } return;
      }
      let r = 0.27 / (1 + n / 4) * Math.pow(1 / 1.2, q[1] - 1) * (p.sx > 50 ? 1.6 : 1) * (sm ? 1.5 : 1) * (p.drink > 0 ? 1.25 : 1) * (fn ? 4 : 1); if (k > 1) r = 1 - Math.pow(1 - Math.min(0.9, r), k);
      if (!ch(Math.min(0.9, r))) return;
      q[3] = 0; const x = hab(p, 'smoke'); x[1] = 60; if (ST.coarse) return;
      let w = fn ? 'fun' : p.sx > 50 ? 'strain' : sm ? 'sp' : p.drink > 0 ? 'bar' : 'day', c = fn ? g : -1;
      if (w === 'strain') { const e = ST.strainCause(p); if (okE(T, e) && !(T.ei[e].x && T.ei[e].x.s)) c = e; }
      const qe = okE(T, q[4]) ? T.ei[q[4]] : null; if (!okE(T, c)) c = qe && qe.c ? qe.c[0] : -1; if (!okE(T, c)) return;
      ev('smokedagain', w === 'sp' ? [p.id, s.id] : [p.id], { m: 1, h: 18, c: [c], x: qe ? { w: w, n: q[1], days: C.day - q[2], cw: qe.i } : { w: w, n: q[1], days: C.day - q[2] }, f: 0 }); return;
    }
    // Still smoking. Every fourth week: a scare, somebody at home who minds, or one of those Mondays, more of them each decade.
    if ((k === 1 && (((C.day / 7) | 0) + p.id) % 4 !== 0) || (q !== null && C.day - q[2] < 150)) return;
    const f = scare(T, p, C.day), s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null, mind = s && here(s) && !ST.smokes(s) && ST.aff(s, p) > 40;
    if (!ch(f ? 0.22 : (0.03 + Math.max(0, 0.44 - ST.WY(C.y).smoke) * 0.45) / 13 * (mind ? 1.4 : 0.9))) return;
    const n = q ? q[1] + 1 : 1; let e = -1;
    // (With nothing on record that set it off there is no event, only the try.)
    if (f) { e = ev('quitsmoking', f[0] === 'sp' || (f[0] === 'baby' && mind) ? [p.id, s.id] : [p.id], { m: 1, h: 8, c: [f[1]], x: { w: f[0], n: n }, f: 1 }); keepTo(e, C.day + 400); if (T.cgs) for (let i = 0; i < T.cgs.length; i++) if (T.cgs[i].ev === f[1]) T.cgs[i].h = 1; } // (the season stays on record, as long as this can)
    p.quit = ['smoke', n, C.day, C.day, e];
  };
  // A smoker's heart and lungs give out sooner, and everybody else's a little later than the average the town was tuned to.
  ST.smokeRisk = (p) => (ST.smokes(p) ? 1.8 : 1) / (1 + 0.8 * ST.WY(ST.C.y).smoke);

  ST.hook('week', (p) => {
    const T = ST.T, C = ST.C; let k = 1;
    if (ST.coarse) { if ((((C.day / 7) | 0) + p.id) % 4 !== 1) return; k = 4; }
    if (p.d || p.aw || p.jail || p.bd === null) return;
    if (p.td !== null) listWeek(T, C, p, k);
    if (p.hab === null) habSeed(T, p, C.day); else if (p.hab.length) habWeek(T, C, p, k); else if (k > 1 && (((C.day / 28) | 0) + p.id) % 13 === 0) habWeek(T, C, p, k); else if (k === 1 && (((C.day / 7) | 0) + p.id) % 52 === 0) habWeek(T, C, p, 4);
    if (k === 1 && (((C.day / 7) | 0) + p.id) % 4 === 0) noticed(T, C, p);
  });
  ST.hook('month', () => { const L = ST.T.P; for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.aw || p.d) { if (p.td !== null) p.td = null; if (p.rf !== null) p.rf = null; /* (what was said fades with the leaving, S17-A) */ if (p.quit !== null) p.quit = null; if (p.d && p.hab !== null) p.hab = null; } } });

  // ======================= S16-C: what they notice (D10) =======================
  // ST.eye(p): what somebody has an eye for, by their work and their nature, worked out and never kept: { thin, cough, limp,
  // drink } around 1. (A mechanic's ear for an engine and a teacher's for a tired child come with the trucks and the school.)
  const EYES = { doctor: { thin: 2, cough: 2, limp: 1.6, drink: 1.5 }, nurse: { thin: 2, cough: 2, limp: 1.6, drink: 1.4 }, 'pharmacy tech': { cough: 1.6, thin: 1.4 }, bartender: { drink: 2.2, thin: 1.2 }, server: { thin: 1.6, cough: 1.2, drink: 1.2 }, stylist: { thin: 1.5, drink: 1.2 }, pastor: { thin: 1.4, drink: 1.4 }, coach: { limp: 2 } };
  const EYE1 = {};
  ST.eye = (p) => { const e = (p.job && EYES[p.job.role]) || EYE1, n = p.t[TR.nosy] > 65 ? 1.3 : 1; return { thin: (e.thin || 1) * n, cough: (e.cough || 1) * n, limp: e.limp || 1, drink: (e.drink || 0.8) * n }; };
  // What there is to see about somebody now: [what, the event behind it], or null. Pure.
  const showing = ST.showing = (T, p, day) => {
    if (p.sy !== null && day - p.sy[1] > 13 && okE(T, p.sy[2])) return ['cough', p.sy[2]];
    const b = p.bd; if (b !== null && b.length > 4 && b[1] - b[5] <= -13 && okE(T, b[6]) && !(p.ill && !p.ill.inj)) return ['thin', b[6]];
    if (p.inj !== null) for (let i = 0; i < p.inj.length; i++) { const x = p.inj[i]; if ((x[3] === 1 || x[3] === 3) && day - x[4] < 200 && okE(T, x[2])) return ['limp', x[2]]; }
    if (p.drink >= 2 && okE(T, p.why.drinking) && day - T.ei[p.why.drinking].d < 400) return ['drink', p.why.drinking];
    return null;
  };
  // Once a month, in play: whoever is at the same place at the town's hour and knows them rolls once, (nosy + kind) / 600 by
  // what they have an eye for. p.nt: [what was noticed last, the day, the event]; the same thing is not noticed again within a year.
  const noticed = (T, C, p) => {
    const s = showing(T, p, C.day); if (s === null || p.out || p.ill || (p.nt !== null && p.nt[0] === s[0] && C.day - p.nt[1] < 365)) return;
    const hr = ST.clockHour(T), A = ST.atHour(hr), pl = p.id < A.pos.length ? A.pos[p.id] : -9, by = pl >= 0 ? A.by[pl] : null; if (!by) return;
    for (let i = 0; i < by.length; i++) {
      const o = T.P[by[i]]; if (o === p || o.hh === p.hh || !p.r[o.id] || C.day - o.b < 6575) continue;
      if (ch((o.t[TR.nosy] + o.t[TR.kind]) / 600 * ST.eye(o)[s[0]])) { saw(T, C, o, p, s, hr, pl); return; }
    }
  };
  // What they make of it: kindness (they say something, or come by), or talk. A thin face is talked of as an illness, and
  // that is wrong as often as not: a man off the drink, or out of work.
  const saw = (T, C, o, p, s, hr, pl) => {
    const k = s[0], x = { k: k }, kd = k === 'limp' || ST.aff(o, p) > 45 ? 1 : o.t[TR.kind] / (o.t[TR.kind] + o.t[TR.nosy]), kind = ch(kd); let r = null;
    if (!kind) { const L = T.R; for (let i = L.length - 1; i >= 0 && L[i].born > C.day - 1100; i--) { const u = L[i]; if (u.dead || u.v[0].w.indexOf(p.id) < 0) continue; if (k === 'drink' ? u.k === 'drinking' : u.k === 'health' && !u.ab.length) { r = u; break; } } }
    const talk = !kind && !(k === 'drink' && !r) && !(r && r.kn[o.id] != null);
    x.w = talk ? 'talk' : 'kind'; const e = ev('noticed2', [o.id, p.id], { m: 1, nm: 1, h: hr, p: pl, c: [s[1]], x: x }); p.nt = [k, C.day, e]; keepTo(e, C.day + 370);
    if (talk) {
      if (r) ST.learn(o, r, r.v[0].dead ? r.v.length - 1 : 0, null);
      else if (p.sy !== null) { r = ST.rumor('health', [p.id], e, [o.id]); X.hold(e); }
      else { r = ST.rumor('health', [], e, [o.id]); r.v[0].w = [p.id]; r.v[0].tw = 2; r.v[0].by = o.id; X.hold(e); }
      T.ei[e].x.r = r.i; return;
    }
    ST.bump1(p, o, 6, 5); ST.bump1(o, p, 2, 1); p.n[2] = Math.min(100, p.n[2] + 8); if (p.md < 0) p.md = Math.min(0, p.md + 5);
    if (k === 'cough') p.sy[3] = Math.max(C.day + 5, p.sy[3] - 21); // (told to have it looked at: they go three weeks sooner)
    if (k === 'limp') { const t = tdHas(p, 'knee'); if (t) t[3] = C.day; }
  };

  // ======================= S23-A: plans with steps (D13) =======================
  // p.plan (null for nobody's business): { k: 'shop', 'house', 'school', 'seat' or 'leave' (D.PLAN), ty: the kind of shop, steps: [[the step,
  // 0 to come, 1 done or minus the times it was blocked, who helped or stood in the way or -1, its event or -1, the day]], since, ev: what
  // started it (kept while the plan lives), at: the day the step they are on began, nx: nothing more before that day, lot, ln: the loan
  // the bank has said yes to }. A plan moves once in four weeks at most. Each step done or blocked is a 'planstep' (work or family, m 1)
  // that goes back to what started the plan, and names the step before it (x.cw). The last one, done or given up, is m 2: it carries how
  // the whole thing went (x.hw), and a shop's opening cites it. Blocked twice on the same step, it is given up: one try at the dream
  // (sim10.js). Nothing here reads who is followed.
  const HHo = (p) => (p.hh >= 0 ? ST.T.H[p.hh] : null), PLANLIFE = 2600, SAVE = { shop: 9000, leave: 3000 };
  const stepAt = ST.planAt = (pl) => { for (let i = 0; i < pl.steps.length; i++) if (pl.steps[i][1] !== 1) return i; return -1; };
  ST.planStart = (p, k, cz, o) => {
    const T = ST.T, C = ST.C; cz = cz.filter((x) => okE(T, x)); if (!cz.length && p.mem && p.mem.length && okE(T, p.mem[p.mem.length - 1][0])) cz = [p.mem[p.mem.length - 1][0]]; if (!cz.length || p.plan !== null || (okE(T, p.why.noplan) && C.day - T.ei[p.why.noplan].d < 730)) return false;
    let ev0 = cz[0]; for (let i = 1; i < cz.length; i++) if (T.ei[cz[i]].d > T.ei[ev0].d) ev0 = cz[i]; // (the latest of them is what set it off)
    const wife = p.sp >= 0 && here(T.P[p.sp]) && T.P[p.sp].hh === p.hh, job = !!p.job || p.st === 'commute', steps = [];
    D.PLAN[k].forEach((c) => { if ((c === 'home' && !wife) || (c === 'quit' && !job)) return; steps.push([c, 0, -1, -1, 0]); });
    p.plan = { k: k, ty: (o && o.ty) || '', steps: steps, since: C.day, ev: keepTo(ev0, C.day + PLANLIFE), at: C.day, nx: C.day + 14, lot: -1, ln: 0 }; return true;
  };
  const plansOf = (T, k) => { let n = 0; for (let i = 0; i < T.live.length; i++) { const pl = T.P[T.live[i]].plan; if (pl !== null && pl.k === k) n++; } return n; };
  // Whose plan has a shop on Main spoken for already (they have seen it, and nobody else gets it while they sort out the rest), or a kind
  // of shop. (startBiz and a plan's look around, sim2.js. Asked a few times a year.)
  ST.planHeld = (T, p, lot, ty) => { for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]], pl = q.plan; if (pl === null || q === p || pl.k !== 'shop' || pl.lot < 0) continue; if (lot >= 0 ? pl.lot === lot : pl.ty === ty) return true; } return false; };
  const evIn = (T, p, ks) => { if (p.mem) for (let i = p.mem.length - 1; i >= 0; i--) { const e = T.ei[p.mem[i][0]]; if (e && ks[e.k] === 1) return e.i; } return -1; };
  // A place of their own: the shop (or the farm) somebody with drive has been thinking about. What set it off: the dream, being out of
  // work, money that came in, or the closing that left a window on Main dark.
  ST.planShop = (p, h) => {
    const T = ST.T, ty = ST.shopWant(T, p); if (!ty || (!ST.shopSpot(T, ty, p) && !ch(0.025))) return false; let shut = -1; // (with nothing empty to look at, hardly anybody starts)
    if (ty !== 'farm') for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - 7305 && shut < 0; i--) { const e = T.E[i]; if (e.k === 'closed' && e.p >= 0 && T.L[e.p].biz && T.L[e.p].biz.closed && T.L[e.p].z === 'main') shut = e.i; }
    const cz = [p.dr && !p.dr.ok && (p.dr.k === 'shop' || p.dr.k === 'farm') ? p.dr.ev : -1, p.why.jobless, h.why.windfall, evIn(T, p, SETOFF)];
    return ST.planStart(p, 'shop', cz.some((x) => okE(T, x)) ? cz : [shut, ST.wantHH(T, h)], { ty: ty });
  };
  const SETOFF = { passedover: 1, laidoff: 1, fired: 1, layoffs: 1, divorce: 1, retired: 1 };
  // Whoever rents and has their heart set on a house makes a plan of it, instead of one roll at the bank (households(), sim3.js).
  ST.planHouse = (h, p) => (p.plan === null && p.goal && p.goal.k === 'home' && !(okE(ST.T, h.why.denied) && ST.C.day - ST.T.ei[h.why.denied].d < 365) && ST.homeWant(h, p) !== null ? ST.planStart(p, 'house', [ST.wantHH(ST.T, h)]) : false);
  // The other goals with steps to them, looked at when somebody takes stock (mind(), sim2.js): a seat on the council, in the year before
  // the race, and evening classes in Milford (from 1964) for somebody with drive and no college.
  ST.planMind = (p, a, h) => {
    const T = ST.T, C = ST.C; if (!h || p.jail || p.ill) return;
    if (a >= 28 && a < 71 && p.rep > 0 && p.goal && (p.goal.k === 'office' || (p.dr && p.dr.k === 'seat' && !p.dr.ok)) && (C.y % 2 === 1 || C.m < 7) && !T.council.race && T.council.seats.indexOf(p.id) < 0 && C.day - p.arr > 1800) {
      if (!ch(0.045) || plansOf(T, 'seat') > 3) return; let el = T.council.lastFail != null ? T.council.lastFail : -1; if (!okE(T, el)) { el = -1; for (let j = T.E.length - 1; j >= 0 && el < 0; j--) if (T.E[j].k === 'election' || T.E[j].k === 'vote') el = T.E[j].i; }
      ST.planStart(p, 'seat', [el]); return;
    }
    if (p.edu >= 2 || a >= 44 || C.y < 1964 || p.t[TR.amb] < 52 || h.sav < 2000 || p.drink >= 2 || (p.job && p.job.role === 'owner') || p.st === 'student' || !ch(0.005)) return;
    const baby = p.kids.length ? T.P[p.kids[p.kids.length - 1]].bEv : -1, so = evIn(T, p, SETOFF); ST.planStart(p, 'school', okE(T, so) ? [so] : [baby, ST.wantHH(T, h)]);
  };
  // How much further up the list knocking on doors puts somebody when the race is announced (announce(), sim3.js).
  ST.planRun = (p) => (p.plan !== null && p.plan.k === 'seat' && p.plan.steps[1][1] === 1 ? 60 : 0);
  // The last step of a plan is kept for good when it led to a shop, or in the town's last ten years of past and in play.
  const lastM = (T, pl, up) => ((pl.k === 'shop' && !up) || !ST.coarse || ST.C.day > T.start - 3652 ? 2 : 1);
  const stepEv = (T, p, pl, i, m, x, who, c, f, lot) => {
    const s = pl.steps[i], C = ST.C; x.k = pl.k; x.sc = s[0]; x.n = i + 1; x.tot = pl.steps.length; if (pl.ty) x.ty = pl.ty;
    if (!okE(T, pl.ev)) { const m = p.mem || []; for (let j = m.length - 1; j >= 0 && !okE(T, pl.ev); j--) if (okE(T, m[j][0])) pl.ev = m[j][0]; } // (what set it off has been let go: the last thing that still weighs on them)
    let cw = -1; for (let j = pl.steps.length - 1; j >= 0; j--) if (okE(T, pl.steps[j][3]) && pl.steps[j][3] > cw) cw = pl.steps[j][3]; if (cw > 0) x.cw = cw;
    if (pl.k === 'leave' && s[0] !== 'go' && !(pl.steps[2] && pl.steps[2][1] === 1) && !(s[0] === 'tell' && !x.b)) x.s = 1; // (nobody at home knows yet)
    s[4] = C.day; if (who >= 0) s[2] = who; if (m === 2 && pl.k === 'shop' && !x.up) x.hw = pl.steps.map((r) => [r[0], r[1], r[2], r[4]]);
    const e = ev('planstep', who >= 0 ? [p.id, who] : [p.id], { m: m, h: 9 + ((p.id + C.day) % 10), p: lot != null ? lot : -1, c: [okE(T, pl.ev) ? pl.ev : cw].concat(c || []), x: x, f: f, nm: m < 2 || x.s ? 1 : 0 });
    if (okE(T, pl.ev)) keepTo(pl.ev, C.day + 800); s[3] = e; if (m === 1 && (!ST.coarse || C.day > T.start - 800)) keepTo(e, C.day + 800); return e;
  };
  const did = (T, p, pl, i, x, who, wait, c, lot) => {
    const last = i === pl.steps.length - 1; pl.steps[i][1] = 1; if (who >= 0) pl.steps[i][2] = who;
    const e = stepEv(T, p, pl, i, last ? lastM(T, pl) : 1, x || {}, who, c, last ? 2 : 1, lot); pl.at = ST.C.day; pl.nx = ST.C.day + (wait || 20);
    p.n[3] = Math.min(100, p.n[3] + (last ? 12 : 3)); if (last) p.plan = null; return e;
  };
  const stuck = (T, p, pl, i, b, who, wait, c, over) => {
    const s = pl.steps[i]; s[1] = s[1] - 1; const up = over || s[1] <= -2, x = { b: b }; if (up) x.up = 1;
    const e = stepEv(T, p, pl, i, up ? lastM(T, pl, 1) : 1, x, who, c, up ? -2 : -1); pl.at = ST.C.day; pl.nx = ST.C.day + wait;
    p.n[3] = Math.max(0, p.n[3] - (up ? 10 : 4)); if (!up) return e;
    p.plan = null; p.why.noplan = e; if (ST.T.ei[e].m === 1) keepTo(e, ST.C.day + 740);
    if (p.dr && !p.dr.ok && b !== 'lost' && (p.dr.k === pl.k || (p.dr.k === 'farm' && pl.ty === 'farm') || (p.dr.k === 'seat' && pl.k === 'seat'))) ST.dreamTried(p, e);
    return e;
  };
  // Who has the keys to an empty shop: whoever closed it, or a child of theirs who won't sign. [who, 1 when they won't have it].
  const holder = (T, p, lot) => {
    let o = null; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((e.k === 'closed' || e.k === 'opened' || e.k === 'tookover' || e.k === 'handover') && e.p === lot.i) { o = e.k === 'handover' ? T.P[e.w[1]] || T.P[e.w[0]] : T.P[e.w[0]]; break; } }
    if (!o || o === p) return null; if (here(o)) return o.hh === p.hh ? null : [o, ST.aff(o, p) < -10 || ch(0.12) ? 1 : 0];
    let k = null; for (let i = 0; i < o.kids.length; i++) { const q = T.P[o.kids[i]]; if (q !== p && here(q) && q.hh !== p.hh && ST.C.day - q.b > 7670 && (!k || ST.aff(q, p) < ST.aff(k, p))) k = q; }
    return k ? [k, ST.aff(k, p) < (o.kids.indexOf(p.id) >= 0 ? 15 : -10) || ch(0.12) ? 1 : 0] : null;
  };
  const friendOf = (T, p, f) => { const ks = ST.rkeys(p); let b = null, bv = 25; for (let i = 0; i < ks.length; i++) { const r = p.r[ks[i]]; if (r[0] <= bv) continue; const q = T.P[+ks[i]]; if (f(q)) { bv = r[0]; b = q; } } return b; };
  const grown = (p) => ST.C.day - p.b > 6575;
  const STEP = {
    save: (T, C, p, h, pl, i) => {
      const lot = pl.k === 'house' ? ST.homeWant(h, p) : null, kid = pl.k === 'shop' && p.pa.some((id) => id >= 0 && T.P[id].hh === p.hh) && h.m[0] !== p.id;
      if (pl.k === 'house' ? lot !== null && h.sav > 11500 : h.sav > (kid ? 26000 : SAVE[pl.k])) { const x = {}; if (pl.k !== 'leave' && !kid) x.a = Math.round(Math.min(h.sav * (pl.k === 'house' ? 0.7 : 1), 40000) / 500) * 500; did(T, p, pl, i, x, -1); return; }
      if (C.day - pl.at > 730) stuck(T, p, pl, i, 'money', -1, 60, [h.why.tight, h.why.broke]);
    },
    home: (T, C, p, h, pl, i) => {
      const s = p.sp >= 0 ? T.P[p.sp] : null; if (!s || !here(s) || s.hh !== p.hh) { pl.steps[i][1] = 1; pl.at = C.day; return; }
      if (ch(0.62 + ST.aff(s, p) / 250 + (h.sav > 18000 ? 0.12 : 0) - s.t[TR.nerve] / 500 + (pl.steps[i][1] < 0 ? 0.12 : 0))) { did(T, p, pl, i, null, s.id); return; }
      ST.bump1(p, s, -5, -2); if (pl.steps[i][1] < 0) ST.bump1(p, s, -8, -4); stuck(T, p, pl, i, 'no', s.id, 120);
    },
    find: (T, C, p, h, pl, i) => {
      if (pl.k === 'house') { const l = ST.homeWant(h, p); if (!l) { if (C.day - pl.at > 240) stuck(T, p, pl, i, 'none', -1, 240); return; } pl.lot = l.i; did(T, p, pl, i, l.k === 'home' ? { st: l.st } : { st: l.st, bare: 1 }, -1, 0, null, l.i); return; }
      if (!ST.shopFits(T, pl.ty, p)) { const ty = ST.shopWant(T, p); if (!ty) { stuck(T, p, pl, i, 'none', -1, 240); return; } pl.ty = ty; }
      // (The town has no bar, or no grocery: whoever is looking around Main opens that, unless it is their own old trade they are after.)
      if (pl.ty !== 'farm' && !(p.last && T.L[p.last.pl] && T.L[p.last.pl].k === pl.ty)) { const nd = ST.shopNeed(T, p); if (nd && { grocery: 1, diner: 1, bar: 1, hardware: 1, garage: 1 }[pl.ty] !== 1) pl.ty = nd; }
      const l = ST.shopSpot(T, pl.ty, p); if (!l) { if (C.day - pl.at > 200) stuck(T, p, pl, i, 'none', -1, 300); return; }
      const w = holder(T, p, l); if (w && w[1]) { ST.bump1(p, w[0], -10, -5); stuck(T, p, pl, i, 'hold', w[0].id, 150); return; }
      pl.lot = l.i; did(T, p, pl, i, l.n ? { was: l.n } : {}, w ? w[0].id : -1, 0, null, l.i);
    },
    loan: (T, C, p, h, pl, i) => {
      let amt; if (pl.k === 'house') { const l = pl.lot >= 0 && T.L[pl.lot].k === 'home' ? T.L[pl.lot] : null; amt = Math.round((l ? X.value(l) : X.value({ cd: 95, st: T.L[pl.lot].st, z: T.L[pl.lot].z })) * 0.8); }
      else amt = Math.round((12000 - ST.shopPut(p, h, pl.ty === 'farm')) / 500) * 500;
      if (amt < 500) { did(T, p, pl, i, { own: 1 }, -1); return; }
      const m = X.bankMgr(), who = m >= 0 && m !== p.id && T.P[m].hh !== p.hh ? m : -1;
      if (X.bankAsk(p, amt, pl.k, pl.ev)) { pl.ln = amt; did(T, p, pl, i, { a: amt }, who); return; }
      stuck(T, p, pl, i, 'bank', who, pl.k === 'house' ? 300 : 210, [X.denied]);
    },
    quit: (T, C, p, h, pl, i) => {
      if (p.job && p.job.role === 'owner') { p.plan = null; return; }
      if (!p.job && p.st !== 'commute') { pl.steps[i][1] = 1; pl.at = C.day; return; }
      const l = p.job ? T.L[p.job.pl] : null, b = l && !l.biz.pub && l.own >= 0 && here(T.P[l.own]) && l.own !== p.id ? l.own : -1;
      did(T, p, pl, i, l ? { at: l.i } : { away: p.com.town }, b, 25, null, l ? l.i : -1);
    },
    open: (T, C, p, h, pl, i) => {
      if (!ST.shopFits(T, pl.ty, p)) { stuck(T, p, pl, i, 'taken', -1, 60); if (p.plan !== null) pl.ty = ST.shopWant(T, p) || pl.ty; return; }
      if (!ST.shopSpot(T, pl.ty, p)) { stuck(T, p, pl, i, 'taken', -1, 200); return; }
      ST.startBiz(p, h, -1, { ty: pl.ty, ln: pl.ln, fin: (l) => did(T, p, pl, i, {}, -1, 0, null, l.i) });
    },
    move: (T, C, p, h, pl, i) => {
      const l = pl.lot >= 0 ? T.L[pl.lot] : null; if (l && l.k === 'home' && l.hh.length && pl.steps[i][1] === 0) { stuck(T, p, pl, i, 'taken', -1, 50); return; }
      const ad = ST.adults(h); if (ad[0] !== p) { p.plan = null; return; }
      if (!ST.buyHome(h, ad, { lot: pl.lot, fin: (x) => did(T, p, pl, i, {}, -1, 0, null, x.i) }) && C.day - pl.at > 200) stuck(T, p, pl, i, 'money', -1, 200);
    },
    apply: (T, C, p, h, pl, i) => { const f = friendOf(T, p, (q) => here(q) && q.edu === 2 && q.hh !== p.hh && grown(q)); if (f) ST.bump(p, f, 2, 3); did(T, p, pl, i, {}, f ? f.id : -1, 30); },
    pay: (T, C, p, h, pl, i) => { if (h.sav < 3600) { if (C.day - pl.at > 400) stuck(T, p, pl, i, 'money', -1, 300, [h.why.tight, h.why.broke]); return; } ST.mv('h', h, 'out', null, 2400, 'tuition'); did(T, p, pl, i, { a: 2400 }, -1, 240); },
    class: (T, C, p, h, pl, i) => {
      const kids = p.kids.some((k) => T.P[k].hh === p.hh && C.day - T.P[k].b < 4400), baby = babyIn(T, p, C.day);
      if ((baby && baby.pa.indexOf(p.id) >= 0 && pl.steps[i][1] === 0) || ST.tired(p) || p.low || p.grief > 150) { stuck(T, p, pl, i, baby && baby.pa.indexOf(p.id) >= 0 ? 'baby' : 'tired', -1, 200, [baby && baby.pa.indexOf(p.id) >= 0 ? baby.bEv : p.why.grief]); return; }
      const s = p.sp >= 0 && here(T.P[p.sp]) && T.P[p.sp].hh === p.hh ? T.P[p.sp] : null, g = kids ? s || friendOf(T, p, (q) => here(q) && q.hh !== p.hh && grown(q)) : null; if (g) ST.bump1(p, g, 4, 4);
      did(T, p, pl, i, kids && g ? { kd: 1 } : {}, g ? g.id : -1, 250);
    },
    grad: (T, C, p, h, pl, i) => { p.edu = 2; p.js = Math.min(100, p.js + 12); p.rep = Math.min(100, p.rep + 3); p.md = Math.min(100, p.md + 12) | 0; did(T, p, pl, i, { yr: Math.max(1, Math.round((C.day - pl.since) / 365)) }, -1); },
    talk: (T, C, p, h, pl, i) => { const s = p.sp >= 0 && here(T.P[p.sp]) && T.P[p.sp].hh === p.hh ? T.P[p.sp] : friendOf(T, p, (q) => here(q) && q.hh !== p.hh && grown(q)); if (s && ST.aff(s, p) < 0 && pl.steps[i][1] === 0) { stuck(T, p, pl, i, 'no', s.id, 60); return; } did(T, p, pl, i, {}, s ? s.id : -1); },
    knock: (T, C, p, h, pl, i) => {
      if (C.y % 2 === 1 && C.m < 9) return; // (nobody opens the door for that a year and a half ahead)
      const fd = ST.feuds(p).find((id) => here(T.P[+id])); if (fd != null && pl.steps[i][1] === 0) { p.rep = Math.max(-100, p.rep - 2); stuck(T, p, pl, i, 'feud', +fd, 45, [p.why['grudge' + fd]]); return; }
      const f = friendOf(T, p, (q) => here(q) && q.hh !== p.hh && grown(q) && q.t[TR.soc] > 45); p.rep = Math.min(100, p.rep + 3); if (f) ST.bump(p, f, 3, 3); did(T, p, pl, i, {}, f ? f.id : -1);
    },
    file: (T, C, p, h, pl, i) => { if (C.y % 2 === 0 && ((C.m === 8 && C.d > 8) || C.m > 8) && C.day - pl.at > 20) stuck(T, p, pl, i, 'full', -1, 300); },
    vote: (T, C, p, h, pl) => { if (!T.council.race && C.day - pl.at > 120) p.plan = null; }, // (dropped out of a race that never came to a vote)
    lead: (T, C, p, h, pl, i) => {
      let k = null; const S = ST.sibs(p); for (let j = 0; j < S.length && !k; j++) { const q = T.P[S[j]]; if (q.aw && !q.d && !q.jail) k = q; } if (!k) k = friendOf(T, p, (q) => q.aw && !q.d && !q.jail && grown(q));
      if (ch(k ? 0.75 : 0.45)) { did(T, p, pl, i, {}, k ? k.id : -1); return; } if (C.day - pl.at > 150) stuck(T, p, pl, i, 'none', -1, 120);
    },
    tell: (T, C, p, h, pl, i) => {
      const L = p.pa.map((id) => (id >= 0 ? T.P[id] : null)).filter((q) => q && here(q)), sick = L.find((q) => q.ill); if (!L.length) { const f = friendOf(T, p, (q) => here(q) && grown(q)); did(T, p, pl, i, {}, f ? f.id : -1); return; }
      if (sick && pl.steps[i][1] === 0) { stuck(T, p, pl, i, 'kin', sick.id, 240, [sick.ill.ev]); return; }
      const q = L.reduce((a, b) => (ST.aff(b, p) > ST.aff(a, p) ? b : a)); q.n[2] = Math.max(0, q.n[2] - 8); did(T, p, pl, i, {}, q.id);
    },
    go: (T, C, p, h, pl, i) => {
      const cz = [p.dr.ev, p.why.jobless, p.why.divorce, p.why.grief]; const e = did(T, p, pl, i, {}, -1);
      const l = ST.leave1(p, 'the city', [e].concat(cz), 2); if (T.ei[l]) T.ei[l].x.dr = 1;
    }
  };
  const planGo = (T, C, p) => {
    const pl = p.plan, h = HHo(p); if (!h || p.jail) { p.plan = null; return; } if (C.day < pl.nx || p.ill || p.out) return;
    // What makes a plan pointless: it came about some other way.
    const own = p.job && p.job.role === 'owner';
    if ((own && pl.k !== 'house' && pl.k !== 'seat') || (pl.k === 'house' && (h.own || h.tmp || ST.adults(h)[0] !== p)) || (pl.k === 'seat' && T.council.seats.indexOf(p.id) >= 0) || (pl.k === 'school' && p.edu >= 2) || (pl.k === 'shop' && C.day - p.b > 22280)) { p.plan = null; return; }
    let i = stepAt(pl); if (i < 0) { p.plan = null; return; }
    // Somebody to stay for.
    if (pl.k === 'leave' && (p.sp >= 0 || (p.dt >= 0 && ch(0.12)) || p.kids.length || !p.dr || p.dr.ok)) { const o = p.sp >= 0 ? p.sp : p.dt; if (o >= 0 && here(T.P[o])) stuck(T, p, pl, i, 'love', o, 0, null, 1); else p.plan = null; return; }
    STEP[pl.steps[i][0]](T, C, p, h, pl, i);
  };
  ST.planGo = (p) => planGo(ST.T, ST.C, p);
  ST.hook('ev', (e) => {
    if (e.k !== 'announce' && e.k !== 'election') return; const T = ST.T, L = e.k === 'announce' ? e.w : T.council.race ? T.council.race.c : [];
    for (let j = 0; j < L.length; j++) {
      const p = T.P[L[j]], pl = p.plan; if (pl === null || pl.k !== 'seat') continue; const S = pl.steps;
      if (e.k === 'announce') { if (S[2][1] === 1) continue; for (let i = 0; i < 2; i++) if (S[i][1] !== 1) S[i][1] = 1; did(T, p, pl, 2, {}, -1, 0, [e.i]); }
      else if (S[2][1] === 1) { if (e.w.indexOf(p.id) >= 0) did(T, p, pl, 3, {}, -1, 0, [e.i]); else stuck(T, p, pl, 3, 'lost', -1, 0, [e.i], 1); }
    }
  });
  ST.hook('week', (p) => { if (p.plan !== null && (((ST.C.day / 7) | 0) + p.id) % 4 === 2) { if (here(p)) planGo(ST.T, ST.C, p); else p.plan = null; } });

  // ======================= S23-A: the borrowed ladder (D23) =======================
  // T.lent, LENTMAX at most: [whose it is, who has it, what (a D.LEND code, or the number of a thing with a past), the day, how many days
  // it was meant for, the favor behind it, the day it was last asked about]. A good turn (X.owe, sim4.js) now and then sends somebody home
  // with a ladder; a dish nobody took back (the list on the fridge) is one too. Kept from the last ten years of the past on.
  // Past its time the lender thinks a little less of them every month, and asks ('stillgot', play only: that puts it on the list).
  // After three years it has quietly changed owners: nobody says so. A thing with a past is at t.at = ['b', day, event, who has it].
  const LENTMAX = 80, KEEPS = 1096;
  const lentOf = (T) => T.lent || (ST.kset(T, 'lent').lent = []);
  const codeOf = (r) => (typeof r[2] === 'number' ? 'thing' : r[2]);
  const lentRow = ST.lentRow = (T, a, b) => { const L = T.lent; let r = null; if (L) for (let i = 0; i < L.length; i++) if (L[i][0] === a && L[i][1] === b && (!r || L[i][6] > r[6])) r = L[i]; return r; };
  const lentOff = (T, r) => { const i = T.lent.indexOf(r); if (i >= 0) T.lent.splice(i, 1); };
  const lendIt = (T, o, p, w, e, day) => {
    const L = lentOf(T); for (let i = 0; i < L.length; i++) if (L[i][0] === o.id && (L[i][2] === w || (L[i][1] === p.id && w === 'dish'))) return null;
    if (L.length >= LENTMAX) return null; const r = [o.id, p.id, w, day, typeof w === 'number' ? 21 : D.LEND[w][2], keepTo(e, ST.C.day + KEEPS + 400), 0]; L.push(r); return r;
  };
  // Back where it belongs.
  const lentBack = (T, r, up) => {
    lentOff(T, r); const o = T.P[r[0]], p = T.P[r[1]], h = o.hh >= 0 ? T.H[o.hh] : null; if (up && here(o) && !p.d) ST.bump1(o, p, up, 2);
    if (r[2] === 'cash' && h && p.hh >= 0) ST.mv('h', T.H[p.hh], 'h', h, 20, 'lentback'); else if (typeof r[2] === 'number') { const t = ST.thingOf(r[2]); if (t && t.at && t.at[0] === 'b') t.at = null; }
  };
  // It is theirs now.
  const lentKept = (T, r) => { lentOff(T, r); if (typeof r[2] !== 'number') return; const t = ST.thingOf(r[2]); if (t && t.at && t.at[0] === 'b') ST.giveThing(t, r[1], 8); };
  const LENDK = { favor: 'o', heater: 'o', mowed: 'o', movehelp: 'm', gotfixed: 'r' };
  ST.lendOn = (o, p, e) => {
    const T = ST.T, C = ST.C, k = LENDK[e.k]; if (!k || C.day < T.start - 3652 || o.hh === p.hh || p.hh < 0 || !here(o) || !here(p) || !grown(o) || !grown(p) || !ch(0.4)) return;
    if (k === 'o' && ch(0.1)) { const A = ST.thingsBy(o.id); for (let i = 0; i < A.length; i++) if (A[i].k === 'rifle' || A[i].k === 'deer' || A[i].k === 'skillet') { if (lendIt(T, o, p, A[i].i, e.i, C.day)) A[i].at = ['b', C.day, e.i, p.id]; return; } }
    const O = []; for (let i = 0; i < D.LENDK.length; i++) { const w = D.LEND[D.LENDK[i]]; if (w[3].indexOf(k) >= 0 && (w[4] === '' || (o.hb && o.hb[w[4]] > 10))) O.push(D.LENDK[i]); } if (!O.length) return;
    const w = ST.pick(O), oh = HHo(o), ph = HHo(p); if (w === 'cash' && (oh.sav < 500 || ph.sav > 2500)) return; if (lendIt(T, o, p, w, e.i, C.day) && w === 'cash') ST.mv('h', oh, 'h', ph, 20, 'lent');
  };
  ST.hook('month', (C) => {
    const T = ST.T, L = T.lent; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i], o = T.P[r[0]], p = T.P[r[1]], n = C.day - r[3];
      if (p.d) { if (C.day - p.d > 60) lentBack(T, r, 0); continue; } // (whoever cleared out the house brought it over)
      if (o.d || !here(o)) { lentKept(T, r); continue; }
      if (!here(p)) { if (!p.jail) { ST.bump1(o, p, -8, -6); lentKept(T, r); } continue; } // (it went with them, in the truck)
      if (o.hh === p.hh) { r[2] === 'cash' ? lentOff(T, r) : lentBack(T, r, 0); continue; }
      if (n > KEEPS) { lentKept(T, r); continue; }
      const over = n - r[4]; if (over > 0) ST.bump1(o, p, -1, 0);
      if (tdHas(p, 'lent', o.id)) continue;
      if (n > 6 && ch((over > 0 ? 0.13 : 0.4) * ST.steadyX(p)) && !(r[2] === 'cash' && HHo(p).sav < 50)) { lentBack(T, r, 1); continue; }
      if (!ST.coarse && over > 45 && !o.jail && !o.out && C.day - r[6] > 200 && okE(T, r[5]) && ch(0.22 * (ST.TEST.stillgot || 1))) {
        r[6] = C.day; const x = { mo: Math.max(2, Math.round(n / 30.4)), w: codeOf(r) }; if (x.w === 'thing') { const t = ST.thingOf(r[2]); x.tk = t.k; x.th = t.i; }
        const e = ev('stillgot', [o.id, p.id], { m: 1, h: 10 + ST.ri(9), c: [r[5]], x: x, f: 0 }); keepTo(e, C.day + 200); if (x.w !== 'cash') tdAdd(p, 'lent', e, 40, o.id);
      }
    }
  });
  // The lender dies: whoever has their things now is owed the ladder; with nobody left here, nobody asks for it again.
  ST.hook('die', (p) => {
    const T = ST.T, L = T.lent; if (!L) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i]; if (r[0] !== p.id) continue; let q = p.wid0 != null && T.P[p.wid0] && here(T.P[p.wid0]) ? T.P[p.wid0] : null; for (let j = 0; j < p.kids.length && !q; j++) { const k = T.P[p.kids[j]]; if (here(k) && grown(k)) q = k; }
      if (!q) { lentKept(T, r); continue; } if (q.id === r[1] || q.hh === T.P[r[1]].hh) { if (typeof r[2] === 'number') lentKept(T, r); else lentOff(T, r); continue; }
      r[0] = q.id; if (typeof r[2] === 'number') { const t = ST.thingOf(r[2]); if (t && t.at) { const at = t.at; ST.giveThing(t, q.id, 2); t.at = at; } }
    }
  });
  // What turns up in the yard at an estate sale (sim17.js) that was never theirs: "Whose is this?" [[what, whose, since], ...]
  ST.lentSale = (p) => {
    const T = ST.T, L = T.lent, out = []; if (L) for (let i = L.length - 1; i >= 0; i--) { const r = L[i]; if (r[1] !== p.id || r[2] === 'cash') continue; if (out.length < 4 && here(T.P[r[0]])) out.push([codeOf(r) === 'thing' ? ST.thingOf(r[2]).k : r[2], r[0], r[3]]); lentBack(T, r, 0); } return out;
  };
  // ======================= S23-B: gifts that show how well you know someone (D22) =======================
  // p.wn (null until they are first asked): up to WANTMAX things they want, [a D.WANT code, the year they began to, whoever they told last or -1, 1 once it
  // is a regret]. Looked over on each birthday from the past's last year on: a hash, never dice; what a child has outgrown goes, and what
  // nobody gave them in twenty years is a small regret (p.rg, sim10.js). Gifts are given in play: at a round birthday, a round anniversary, at Christmas.
  const WANTMAX = 3, REGRETY = 20;
  const wantFits = (T, p, a, y, w) => a >= w[2] && a <= w[3] && y >= w[6] && y <= w[7] && (w[5] === '' || w[5] === p.sex) && (w[4] === '' || !!(p.hb && p.hb[w[4]] > 8));
  ST.wantYear = (p) => {
    const T = ST.T, C = ST.C, a = Math.floor(ageY(p, C.day) + 0.01), hs = (k) => ST.hashK(T.seed, p.id, C.y, k), first = p.wn === null; if (a < 4 || a > 95) return;
    let W = first ? [] : p.wn; for (let i = W.length - 1; i >= 0; i--) if (!D.WANT[W[i][0]] || a > D.WANT[W[i][0]][3]) W.splice(i, 1);
    let n = first ? (hs('wants') < 0.2 ? 0 : hs('wants') < 0.65 ? 1 : 2) : W.length < WANTMAX && hs('wants') < 0.22 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      let b = null, bv = -1; for (let i = 0; i < D.WANTK.length; i++) { const c = D.WANTK[i], w = D.WANT[c]; if (!wantFits(T, p, a, C.y, w) || W.some((x) => x[0] === c)) continue; const v = hs(c) * (w[4] ? 1.6 : 1) * (w[3] < 25 ? 1.5 : 1); if (v > bv) { bv = v; b = c; } } if (!b) break;
      const w = D.WANT[b], g = first ? Math.floor(hs(b + 'since') * hs(b + 'since') * Math.min(34, a - Math.max(w[2], w[3] < 25 ? a - 3 : 18))) : 0; W.push([b, Math.max(w[6], C.y - Math.max(0, g)), -1, 0]);
    }
    for (let i = 0; i < W.length; i++) if (!W[i][3] && C.y - W[i][1] >= REGRETY && (!p.rg || p.rg.length < 3)) { W[i][3] = 1; ST.regretOf(p, 'want', -1, W[i][0]); p.md = Math.max(-100, p.md - 3); }
    p.wn = W;
  };
  // How well somebody knows what to give (0 to 1): the years they have known each other, trust, how much they notice people, and above all whether they were ever told.
  ST.knowsWant = (g, p, w) => { const r = g.r[p.id]; if (!r || r[0] < 20) return 0; const y = (ST.C.day - Math.min(r[2], p.sp === g.id && p.ms ? p.ms : r[2])) / YR; return Math.min(0.92, 0.04 + Math.min(0.28, y / 70) + Math.max(0, r[1]) / 330 + g.t[TR.soc] / 600 + (w[2] === g.id ? 0.45 : 0)); };
  // One gift from g to p: the thing they always wanted, or a guess. mul: how likely on this day. Returns [giver, code or the place in D.WRONGGIFT, 1 when it was
  // what they wanted, to whom, the year they began to want it, dollars], or null for a guess on a day nobody would remember.
  const giveOne = (T, C, g, p, mul, big) => {
    const h = HHo(g), W = p.wn, a = ageY(p, C.day), sav = h ? Math.max(0, h.sav) : 0, can = Math.min(420, 25 + sav * 0.015, Math.max(12, sav)); let w = null;
    if (W !== null && W.length && ageY(g, C.day) >= 14) { for (let i = 0; i < W.length; i++) if (W[i][2] === g.id && D.WANT[W[i][0]][1] <= can) w = W[i]; if (!w) { const x = W[Math.floor(ST.hashK(T.seed, g.id, p.id, C.day, 'gift') * W.length)]; if (D.WANT[x[0]][1] <= can) w = x; } }
    if (w !== null && ch(ST.knowsWant(g, p, w) * mul)) {
      const d = D.WANT[w[0]], usd = d[1], l = d[8] ? T.L.find((x) => x.k === d[8] && x.biz && !x.biz.closed) : null; if (usd <= sav) ST.mv('h', h, l ? 'b' : 'out', l || null, usd, 'gift');
      W.splice(W.indexOf(w), 1); if (w[3] && p.rg) { const i = p.rg.findIndex((r) => r[0] === 'want' && r[2] === w[0]); if (i >= 0) p.rg.splice(i, 1); }
      ST.bump1(p, g, 6, 3); p.n[2] = Math.min(100, p.n[2] + 6); p.md = Math.min(100, p.md + 8); if (d[9]) { p.sx = Math.max(0, p.sx - 8); if (g.hh === p.hh) g.sx = Math.max(0, g.sx - 4); } if (d[4] && p.hb && p.hb[d[4]] > 0) p.hb[d[4]] = Math.min(100, p.hb[d[4]] + 2);
      return [g.id, w[0], 1, p.id, w[1], usd, w[2] === g.id ? 1 : 0];
    }
    ST.bump1(p, g, 1, 0); if (!big) return null;
    const L = []; for (let i = 0; i < D.WRONGGIFT.length; i++) { const x = D.WRONGGIFT[i]; if (a >= x[2] && C.y >= x[3] && x[1] <= can + 10) L.push(i); }
    const i = L[Math.floor(ST.hashK(T.seed, g.id, p.id, C.day, 'guess') * L.length)]; if (h && D.WRONGGIFT[i][1] <= h.sav) ST.mv('h', h, 'out', null, D.WRONGGIFT[i][1], 'gift');
    return [g.id, i, 0, p.id, 0, D.WRONGGIFT[i][1], 0];
  };
  const presentEv = (T, r, wh, n, c, hr, pl) => { const x = { g: r[1], hit: r[2], wh: wh, n: n, usd: r[5] }; if (r[2]) x.y = r[4]; if (r[6]) x.told = 1; return ev('present', [r[0], r[3]], { m: 1, h: hr, p: pl, c: c, x: x, f: r[2] ? 2 : 0 }); };
  // A round birthday or anniversary (bdayOf and annivOf, sim8.js): the three closest who came bring something. One 'present' for the day: what
  // they always wanted if anybody got it right, else the closest one's guess. Returns what the day's event keeps (x.pr): [who, what, 1 or 0, for whom], ...
  ST.giveOn = (p, L, e, wh, n) => {
    const T = ST.T, C = ST.C, out = []; let b = null; for (let i = 0; i < L.length && out.length < 3; i++) { const g = L[i]; if (g === p || !here(g) || g.hh < 0 || ageY(g, C.day) < 14 || (g.hh !== p.hh && ST.aff(g, p) < 60)) continue; const r = giveOne(T, C, g, p, 1, true); if (!b || (r[2] && !b[2])) b = r; out.push(r.slice(0, 4)); }
    if (b) presentEv(T, b, wh, n, [e], T.ei[e].h, T.ei[e].p); return out.length ? out : null;
  };
  // Christmas morning: whoever is closest to them gives them something. It is worth telling when it was what they always wanted, and now and then when it wasn't.
  ST.hook('day', (C) => {
    if (ST.coarse || C.m !== 11 || C.d !== 25) return; const T = ST.T, L = T.live.slice(); let th = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 45 && th < 0; i--) if (T.E[i].k === 'thanks') th = T.E[i].i;
    for (let i = 0; i < L.length; i++) {
      const p = T.P[L[i]]; if (!here(p) || p.jail || p.hh < 0 || p.wn === null || !p.wn.length) continue; const kid = !grown(p); let g = null, gv = 30, c = -1;
      const look = (q, plus) => { if (!q || q === p || !here(q) || q.jail || q.hh < 0 || !grown(q)) return; const v = ST.aff(q, p) + plus; if (v > gv) { gv = v; g = q; } };
      if (p.sp >= 0 && !p.sep) look(T.P[p.sp], 60); for (let j = 0; j < 2; j++) if (p.pa[j] >= 0) look(T.P[p.pa[j]], kid ? 60 : 0); if (!kid) for (let j = 0; j < p.kids.length; j++) look(T.P[p.kids[j]], 0); if (!g) continue;
      c = g.id === p.sp ? ST.wedEv(p) : p.kids.indexOf(g.id) >= 0 ? g.bEv : p.bEv; if (!okE(T, c)) c = th; if (!okE(T, c)) continue;
      const r = giveOne(T, C, g, p, kid ? 0.45 : 0.18, ST.hashK(T.seed, p.id, C.day, 'told of') < 0.06); if (r) presentEv(T, r, 'xmas', 0, [c], 8, T.H[p.hh].pl);
    }
  });
  ST.hook('die', (p) => { p.wn = null; });

  // Old saves (T.v 29): nothing lent yet. (What people want, p.wn, is filled in at their next birthday: S23-B.) Goals become plans when their people next take stock. No dice; safe to run twice.
  X.VSTEP[29] = (T) => { if (!T.lent) ST.kset(T, 'lent').lent = []; };
  { const init18 = X.init; X.init = (T) => { init18(T); if (!T.lent) ST.kset(T, 'lent').lent = []; }; }

  // ---------- Old saves (T.v 22) ----------
  // Every grown-up who lives here gets a body from their age, work and troubles as they stand, and the habits they have (no
  // dice). The lists start empty. Safe to run twice.
  X.VSTEP[22] = (T) => { const L = T.live || []; for (let i = 0; i < L.length; i++) { const p = T.P[L[i]]; if (p && p.bd == null && !p.d && !p.aw && !p.jail && p.st !== 'student' && T.day - p.b >= 6575) { seed(T, p, T.day); if (p.hab == null) habSeed(T, p, T.day); } } };
  X.VMAX = 29; // (step 23 is in sim14.js: S17; step 24 in sim15.js: S18; step 25 in sim16.js: S19; step 26 in sim17.js: S20; step 27 in sim17.js: S21; step 28 in sim16.js: S22; step 29 above: S23)

  (ST.simLoaded = ST.simLoaded || {}).sim18 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
