// Small Town: the weather's memory, droughts and floods, world days and the draft (PLAN S10). Part of the simulation: a
// change here raises ST.SIM. S10-A: every year has a character of its own and the town keeps its records (R71), a
// drought can last and a flood leaves marks (R72), where everybody was on the days the whole country stopped (R70),
// and the draft and the boys who went (R68). Loaded after sim11.js, before sim13.js.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, ch = ST.ch, ri = ST.ri, rnd = ST.rnd, pick = ST.pick;
  const P = (id) => ST.T.P[id], here = (p) => ST.here(p), HH = (p) => ST.HH(p), age = (p) => ST.age(p, ST.C.day);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ev = (k, w, o) => ST.ev(k, w, o);
  Object.assign(ST.SEV, { strings: 6 }); // (S10-A, R68: talk about a favor called in, like the officer who lets someone off)
  const okE = (T, i) => i != null && i > 0 && !!T.ei[i];

  // ======================= Weather with a memory (R71) =======================
  // T.wy: this year's character, two rolls on January 1: t (up to 2.5 degrees warmer or colder than usual) and wet (-1 a
  // dry year, 1 a wet one), with the year's own sums so far (n days, th the highs, wd wet days, sn inches of snow, j4 the
  // high on the Fourth, xm the low at Christmas). When the year ends it becomes one short string in T.wyH: a letter for
  // the warmth (c, m, h), one for the rain (d, m, w), a digit for the snow (0 to 3), then "July 4th high/Christmas low".
  // rollDay (sim3.js) adds t, wet and the slow warming (0.02 of a degree a year since the town began).
  ST.wyBias = (T, y) => (T.wy ? T.wy.t : 0) + 0.02 * Math.max(0, y - T.founded);
  ST.wyWet = (T) => (T.wy ? T.wy.wet : 0);
  const newWy = (y, t, wet) => ({ y: y, t: t, wet: wet, n: 0, th: 0, wd: 0, sn: 0, j4: null, xm: null });
  const band = (T, w) => {
    const hi = w.th / w.n - 61, k = 365 / w.n, wd = w.wd * k, sn = w.sn * k;
    return (hi > 2.4 ? 'h' : hi < -1.2 ? 'c' : 'm') + (wd > 125 ? 'w' : wd < 97 ? 'd' : 'm') + (sn > 34 ? '3' : sn > 21 ? '2' : sn > 8 ? '1' : '0');
  };
  ST.wyYear = () => {
    const T = ST.T, C = ST.C, w = T.wy;
    if (w && w.n > 150) T.wyH[w.y] = band(T, w) + (w.j4 != null || w.xm != null ? (w.j4 != null ? w.j4 : '') + '/' + (w.xm != null ? w.xm : '') : '');
    const r1 = rnd(), r2 = rnd();
    T.wy = newWy(C.y, Math.round((r1 * 2 - 1) * 25) / 10, Math.round((r2 * 2 - 1) * 100) / 100);
    dryYear(T, C);
  };
  // What a past year was like: { t, w, s, j4, xm }, or null when nobody wrote it down. Pure.
  ST.wyOf = (T, y) => {
    const s = T.wyH ? T.wyH[y] : null; if (!s) return null;
    const a = s.length > 3 ? s.slice(3).split('/') : ['', ''];
    return { t: s[0], w: s[1], s: +s[2], j4: a[0] === '' ? null : +a[0], xm: a[1] === '' || a[1] == null ? null : +a[1] };
  };
  // A worse year of the same kind that p lived through at 15 or older, or 0: hot for 'hi', cold or deep in snow for 'lo'
  // and 'snow', wet for 'wetrun', dry for 'dry'. The first one of their life when there are several (no dice). Pure.
  const WORSE = { hi: (o) => o.t === 'h', lo: (o) => o.t === 'c', snow: (o) => o.s >= 3, wetrun: (o) => o.w === 'w', dry: (o) => o.w === 'd' };
  ST.wyWorse = (T, p, k, day) => {
    const y1 = ST.year(day), y0 = Math.max(ST.year(p.b) + 15, ST.year(p.arr || p.b));
    for (let y = y0; y < y1 - 3; y++) { const o = ST.wyOf(T, y); if (o && WORSE[k](o)) return y; }
    return 0;
  };
  // Every day, once the weather is in (sim3.js): the year's sums, and the four records of the town, T.rec { from, hi, lo,
  // snow, wetrun }, each [how much, the day]. A record broken once the town has kept them five years is news
  // ('recordwx'), one piece of news a spell (a hotter day inside two months only moves the record).
  const REC = [['hi', 15, 1], ['lo', 5, -1], ['snow', 20, 1], ['wetrun', 18, 1]];
  ST.wxMark = (w, t) => {
    const T = ST.T, C = ST.C, y = T.wy; if (!y || !T.rec) return;
    y.n++; y.th += w.hi; if (w.wet) y.wd++; if (t.f) y.sn += t.f;
    if (C.m === 6 && C.d === 4) y.j4 = w.hi; else if (C.m === 11 && C.d === 25) y.xm = w.lo;
    for (let i = 0; i < 4; i++) {
      const k = REC[i][0], v = i === 0 ? w.hi : i === 1 ? w.lo : i === 2 ? (w.k === 'snow' ? w.sf : 0) : w.wet, o = T.rec[k];
      if (o && !((v - o[0]) * REC[i][2] > 0)) continue;
      if (!o && !(v || i < 2)) continue;
      T.rec[k] = [v, C.day];
      if (!o || C.y < T.rec.from + 5 || C.day - o[1] < 60) continue;
      const e = X.hold(ev('recordwx', [], { m: 3, h: REC[i][1], x: { k: k, v: v, was: o[0], wasY: ST.year(o[1]) } }));
      letter(T, C, k, e);
    }
  };
  // Somebody old who remembers a worse year has something to say about a record. T.flags.wxlet [who, the record, the year
  // they mean]: they bring it up when they talk; from S11-B the letter gets written.
  function letter(T, C, k, e) {
    const c = []; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (age(p) > 70 && (p.t[TR.trad] > 55 || p.t[TR.temper] > 60) && ST.wyWorse(T, p, k, C.day)) c.push(p); }
    if (!c.length || !ch(0.4)) return;
    const p = c[ri(c.length)]; T.flags.wxlet = [p.id, e, ST.wyWorse(T, p, k, C.day)];
  }

  // ======================= Droughts (R72) =======================
  // T.dr { start, yrs, ev }: the last drought, its first year, how many dry years in a row and its first summer's event.
  // One starts in the driest years (about one in fourteen) and is on until a January 1 finds a year wet enough.
  const DRYSTART = -0.86, DRYON = -0.2;
  ST.dryY = (T) => (T.dr ? T.dr.start + T.dr.yrs - 1 : -1);
  ST.dryEv = (T) => (T.dr && okE(T, T.dr.ev) ? T.dr.ev : -1);
  // What a dry year does to a farm's month: the harvest halved, and the months before it short in the years after the first.
  ST.dryFarm = (T, C) => (ST.dryY(T) !== C.y ? 1 : C.m >= 6 ? 0.55 : 0.85);
  function dryYear(T, C) {
    const r = T.dr;
    if (r && ST.dryY(T) === C.y - 1) {
      if (T.wy.wet < DRYON) { r.yrs++; if (r.yrs === 2) { ST.todo(C.day + 175 + ri(40), 'wellsdry', { y: C.y }); ST.todo(C.day + 225 + ri(30), 'creeklow', { y: C.y }); } return; }
      if (r.yrs > 1 && okE(T, r.ev)) ST.todo(C.day + 95 + ri(40), 'dryend', { ev: r.ev, n: r.yrs });
      return;
    }
    if (T.wy.wet < DRYSTART * (ST.TEST.dry || 1)) ST.todo(C.day + 190, 'drought');
  }
  // (sim3.js's to-do 'drought': the first dry summer.)
  ST.dryStart = (e) => { const T = ST.T; X.hold(e); ST.kset(T, 'dr').dr = { start: ST.C.y, yrs: 1, ev: e }; };
  // The second dry summer: the wells give out, and one more farm is hit hard.
  ST.TODO.wellsdry = (t) => {
    const T = ST.T, C = ST.C; if (ST.dryY(T) !== C.y) return;
    const f = T.L.filter((l) => l.k === 'farm' && l.biz && !l.biz.closed && l.own >= 0 && here(P(l.own))), l = f.length ? pick(f) : null;
    const e = X.hold(ev('wellsdry', l ? [l.own] : [], { m: 3, h: 9, p: l ? l.i : -1, c: [ST.dryEv(T)], x: { n: T.dr.yrs }, f: -2 }));
    if (l) { ST.mv('b', l, 'out', null, 4000, 'drought'); ST.mem(P(l.own), e, -2); }
  };
  // And the creek so low that something shows: a clue in an open case, else what the old people had told about.
  ST.TODO.creeklow = () => {
    const T = ST.T, C = ST.C; if (ST.dryY(T) !== C.y) return;
    const c = T.cases.filter((x) => x.st === 'open' && x.cu >= 0 && C.day - x.d < 3000 && okE(T, x.ev)).pop(), x = {};
    if (c) { c.pts += 2; x.cs = c.i; } else x.f = Math.floor(ST.hashK(T.seed, C.y, 'low') * D.CREEKLOW.length);
    ev('creeklow', [], { m: 2, h: 11, c: c ? [ST.dryEv(T), c.ev] : [ST.dryEv(T)], x: x });
  };
  ST.TODO.dryend = (t) => { const T = ST.T; if (okE(T, t.ev)) ev('dryend', [], { m: 2, h: 16, c: [t.ev], x: { n: t.n }, f: 1 }); };

  // ======================= Floods that leave marks (R72) =======================
  // l.fl [how many floods since the last dry dozen years, the last one's day] on the homes and the trailer park by the
  // creek; a house loses 15% of its worth for each in ten years (ST.valueF, sim7.js), and for a few years there is mold.
  // Houses under water twice in twelve years: the council is asked to buy them out ('buyout', D.ISSUES).
  ST.floodF = (l) => { const f = l.fl; return f && ST.T.day - f[1] < 3653 ? 1 - 0.15 * Math.min(3, f[0]) : 1; };
  ST.floodLots = (e) => {
    const T = ST.T, C = ST.C; let twice = 0;
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (!((l.k === 'home' && l.z === 'creek') || l.k === 'trailer')) continue;
      const f = l.fl; ST.kset(l, 'fl').fl = [f && C.day - f[1] < 4383 ? f[0] + 1 : 1, C.day];
      if (l.k === 'home' && l.hh.length && l.fl[0] >= 2) twice++;
    }
    if (twice && !T.bo) ST.raise('buyout', e);
  };
  const twiceWet = (T, l) => l.k === 'home' && l.z === 'creek' && l.hh.length > 0 && l.fl && l.fl[0] >= 2 && ST.C.day - l.fl[1] < 4383;
  // Where they stand on it: the wet houses for it, except the old who won't leave; the careful with money against.
  ST.stanceBuy = (p) => {
    const T = ST.T, h = HH(p), l = h && h.pl >= 0 ? T.L[h.pl] : null, wet = l && l.z === 'creek' && l.fl;
    return (wet ? (stays(h, l) ? -30 : 45) : 0) + (p.t[TR.kind] - 50) / 3 + (ST.remembers(p, 'flood') >= 0 ? 14 : 0) - (T.bud && T.bud.cash < 30000 ? 14 : 0) + 4;
  };
  // Old, set in their ways, and in that house since long before: they will not sell.
  const livedSince = (h, l) => { const w = l.wy && l.wy[l.wy.length - 1]; return w && w[2] === 0 && w[1] > 0 ? w[1] : h.since; };
  const stays = (h, l) => { const o = ST.adults(h).reduce((a, p) => (!a || p.b < a.b ? p : a), null); return !!(o && age(o) > 62 && ST.C.day - livedSince(h, l) > 15 * 365 && o.t[TR.trad] > 48); };
  const eld = (h) => ST.adults(h).reduce((a, p) => (!a || p.b < a.b ? p : a), null);
  ST.buyoutGo = (e) => {
    const T = ST.T, l = T.L.filter((x) => twiceWet(T, x)).sort((a, b) => b.fl[0] - a.fl[0] || a.i - b.i).slice(0, 5).map((x) => x.i); // (five at most: the creek side stays a place)
    ST.kset(T, 'bo').bo = { ev: X.hold(e), ref: [], n: 0 };
    if (l.length) ST.todo(ST.C.day + 40 + ri(20), 'buyout', { ev: e, l: l });
  };
  // One house at a time, three weeks apart. Three parts of the price come from the state, one from the town.
  ST.TODO.buyout = (t) => {
    const T = ST.T, C = ST.C, l = T.L[t.l[0]], rest = t.l.slice(1), h = l && l.hh.length ? T.H[l.hh[0]] : null;
    if (rest.length) ST.todo(C.day + 18 + ri(8), 'buyout', { ev: t.ev, l: rest });
    if (!l || l.k !== 'home' || !T.bo) return;
    const o = h && !h.gone ? eld(h) : null, price = X.value(l), fe = floodEv(T);
    if (o) {
      const ids = [o.id].concat(o.sp >= 0 && P(o.sp).hh === h.i ? [o.sp] : []);
      if (T.bo.ref.indexOf(o.id) >= 0) return;
      if (stays(h, l)) { T.bo.ref.push(o.id); X.hold(ev('boughtout', ids, { m: 2, h: 18, p: l.i, c: [t.ev, fe], x: { no: 1, yrs: Math.floor((C.day - livedSince(h, l)) / 365.25) } })); return; }
      const c = T.L.filter((x) => x.k === 'home' && x.z !== 'creek' && !x.hh.length && !x.ab && !x.hold);
      const own = h.own && l.own === h.i, owed = own ? (h.pr || 0) : 0, to = c.length ? ST.homeScore(c, o, Math.max(0, h.sav)) : null, lot = to ? null : ST.emptyLot('res');
      // Nowhere in town to go yet: asked again every two months, for three years; then they stay by the water.
      if (!to && !lot) { if ((t.tr || 0) < 18) ST.todo(C.day + 60, 'buyout', { ev: t.ev, l: [l.i], tr: (t.tr || 0) + 1 }); return; }
      const lord = own ? null : ST.lordHH(l, h), town = T.bud && T.bud.cash > 25000 ? Math.round(price / 4) : 0;
      pay(T, own ? h : lord, price, town, owed);
      if (own) { ST.bankEnd(h, 'house'); h.own = 0; l.own = -1; }
      if (to) ST.settle(h, to); else { ST.mv('h', h, 'out', null, Math.min(Math.max(0, h.sav), Math.round(price * 0.8)), 'house'); ST.buildHome(h, lot); }
      const e = X.hold(ev('boughtout', ids, { m: 2, h: 10, p: l.i, c: [t.ev, fe], x: { amt: own ? price : 0, to: h.pl } }));
      h.m.map(P).forEach((p) => ST.mem(p, e, -1));
    }
    T.bo.n++; toPark(T, l, t.ev);
  };
  function pay(T, h, price, town, owed) {
    if (town) ST.mv('t', null, h ? 'h' : 'out', h, town, 'buyout');
    if (h) { ST.mv('in', null, 'h', h, price - town, 'buyout'); if (owed) ST.mv('h', h, 'out', null, Math.min(owed, price), 'payoff'); }
    else ST.bankIn(price);
  }
  const floodEv = (T) => { for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === 'flood') return T.E[i].i; return -1; };
  // The house comes down and the grass is let grow: the lot is a park for good (l.bo the vote).
  function toPark(T, l, e) {
    l.k = 'park'; l.n = 'Creekside Green'; l.own = -1; l.hh = []; l.ab = 0; l.v = 0; l.b = ST.C.day; ST.kset(l, 'bo').bo = e;
    ['lord', 'lp', 'ow', 'sale', 'sold', 'hold', 'ruin', 'mk', 'side', 'hedge', 'hgl', 'hge'].forEach((k) => ST.kdel(l, k)); ST.placesChanged();
  }
  // The last of those who would not sell has died: a bench on the grass, with a name on it.
  ST.hook('die', (p, e) => {
    const T = ST.T, b = T.bo; if (!b || !b.ref || b.ref.indexOf(p.id) < 0) return;
    b.ref = b.ref.filter((id) => id !== p.id && !P(id).d && !P(id).aw); if (b.ref.length) return;
    const l = T.L.find((x) => x.bo) || ST.firstLot('park'); if (!l) return;
    ST.todo(ST.C.day + 60 + ri(120), 'bench', { p: p.id, ev: e, l: l.i });
  });
  ST.TODO.bench = (t) => { const T = ST.T, l = T.L[t.l]; if (!l || l.k !== 'park') return; const e = X.hold(ev('bench', [t.p], { m: 3, h: 15, p: l.i, c: [t.ev, T.bo ? T.bo.ev : -1], f: 1 })); ST.kset(l, 'bench').bench = [t.p, e]; };
  // Mold behind the paneling, for a few years (play only: the past keeps no small moments).
  const MOLD = ['{0} pulled off the paneling in the back room. Mold, right up to where the water stood.', '{0} has the windows open again. The house still smells of the creek when it rains.', '{0} threw out the last of the boxes the flood got to.', '{0} bleached the baseboards again. It keeps coming back.'];
  ST.hook('hh', (h) => {
    if (ST.coarse || h.pl < 0) return; const T = ST.T, l = T.L[h.pl]; if (!l.fl || ST.C.day - l.fl[1] > 1300 || ST.C.day - l.fl[1] < 40 || !ch(0.07)) return;
    const a = ST.adults(h)[0], fe = floodEv(T); if (a && fe > 0) ev('moment', [a.id], { m: 1, h: 14, p: l.i, c: [fe], x: { t: pick(MOLD), c: 'weather' } });
  });

  // ======================= World days (R70) =======================
  // The days the whole country stopped (D.WORLDDAYS). The event keeps where everyone over 6 was at that hour: x.at { a
  // place: [ids] }, x.h how many were at home. No dice, nothing kept on anyone. Two people in a feud who find themselves
  // side by side may let it go.
  const nextWD = (T) => { const K = ST.K(T); if (K.wdn === undefined || (K.wdn && K.wdn[0] < T.day)) { K.wdn = null; for (let i = 0; i < D.WORLDDAYS.length; i++) { const w = D.WORLDDAYS[i], d = ST.dnum(w[0], w[1], w[2]); if (d >= T.day) { K.wdn = [d, w[3], w[4]]; break; } } } return K.wdn; };
  ST.hook('day', (C) => { const n = nextWD(ST.T); if (n && n[0] === C.day) worldday(ST.T, C, n[1], n[2]); });
  function worldday(T, C, hour, k) {
    const at = {}, who = []; let h = 0;
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!here(p) || age(p) < 6) continue; who.push(p);
      const w = ST.whereIs(p, C.day, hour).pl, hh = HH(p); if (hh && w === hh.pl) { h++; continue; }
      if (w >= 0) (at[w] = at[w] || []).push(p.id);
    }
    const e = X.hold(ev('worldday', [], { m: 4, h: hour, x: { k: k, at: at, h: h } })), feel = k === 'moon' ? 1 : -1;
    who.forEach((p) => ST.mem(p, e, feel));
    Object.keys(at).forEach((pl) => { const g = at[pl].map(P); for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const a = g[i], b = g[j], r = a.r[b.id]; if (!r || !r[4] || age(a) < 16 || age(b) < 16) continue; const w1 = rnd(), w2 = rnd(); if (w1 < forgive(a) && w2 < forgive(b)) { const pe = X.hold(ev('worldpeace', [a.id, b.id], { m: 2, h: hour, p: +pl, c: [e, r[4]], f: 2 })); ST.peace(a, b, pe); } } });
  }
  const forgive = (p) => (p.t[TR.kind] + 100 - p.t[TR.temper]) / 400 * (ST.TEST.peace || 1);
  // Where p was on a world day (its event): a place, 'home', or null when they were not in town, too small, or it is not
  // sure (away since, with the dates written over). Pure.
  ST.whereOn = (T, p, e) => {
    const at = e.x && e.x.at; if (!at) return null;
    for (const k in at) if (at[k].indexOf(p.id) >= 0) return +k;
    if ((e.d - p.b) / 365.25 < 6 || (p.arr || p.b) > e.d || (p.d && p.d < e.d) || (p.aw && p.aw <= e.d) || (p.back && p.back > e.d) || p.off) return null;
    return 'home';
  };

  // ======================= The draft (R68) =======================
  // 1966 to November 1969 the board calls one in 75 of the men of 19 to 25 a month (1 in 150 took nobody from half the
  // towns: only three to five of them here are single; at 75 ten towns in twelve send at least one). On December 1, 1969 every man here
  // born 1944 to 1950 draws a number for life (p.dn, 1 to 366), and on the lottery nights of 1970 to 1972 the men who
  // turn 19 that year. A low number (under 125) that is called: half of them in 1970, three in ten in 1971, one in ten in
  // 1972. Kept home: students (they are away), married men, a farm owner's son, bad knees or ears, and the son of a
  // council member somebody owes ('pulledstrings', talk nobody was meant to hear). A few run for Canada.
  const LOTS = [[1969, 11, 1, 1944, 1950, 0.5], [1970, 6, 1, 1951, 1951, 0.3], [1971, 7, 5, 1952, 1952, 0.1], [1972, 1, 2, 1953, 1953, 0]];
  ST.LOWDN = 125;
  const paOf = (p) => p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x));
  const defer = (T, p) => {
    if (p.sp >= 0 || p.eng || p.kids.length) return 'wed';
    if (ST.served(p)) return 'served';
    if (p.ill || p.jail || p.out || p.low || X.hasCond(p, 'knees') || X.hasCond(p, 'ears') || X.hasCond(p, 'back') || X.hasCond(p, 'heart') || X.hasCond(p, 'lungs')) return 'body';
    if (paOf(p).some((q) => q.job && q.job.role === 'owner' && T.L[q.job.pl].k === 'farm') || (p.job && p.job.role === 'owner')) return 'farm';
    return '';
  };
  const puller = (T, p) => paOf(p).find((q) => T.council.seats.indexOf(q.id) >= 0 && q.fv && Object.keys(q.fv).length);
  const goEv = (T, p) => { for (let i = 0; i < (p.mem || []).length; i++) { const e = T.ei[p.mem[i][0]]; if (e && (e.k === 'graduated' || e.k === 'hired' || e.k === 'arrived') && e.w.indexOf(p.id) >= 0) return e.i; } return okE(T, p.bEv) ? p.bEv : T.foundEv; };
  ST.hook('month', (C) => {
    if (C.y > 1969 || C.y < 1966 || (C.y === 1969 && C.m > 10) || !ST.WY(C.y).draft) return;
    const T = ST.T, l = T.live.slice();
    for (let i = 0; i < l.length; i++) { const p = T.P[l[i]]; if (p.sex !== 'm' || !here(p)) continue; const a = age(p); if (a < 19 || a >= 26 || !(rnd() < (ST.TEST.draft || 1) / 75)) continue; if (!defer(T, p)) callUp(T, p, X.hold(goEv(T, p))); }
  });
  ST.hook('day', (C) => {
    if (C.y < 1969 || C.y > 1972) return;
    for (let i = 0; i < LOTS.length; i++) if (LOTS[i][0] === C.y && LOTS[i][1] === C.m && LOTS[i][2] === C.d) draftnight(ST.T, C, LOTS[i]);
  });
  function draftnight(T, C, L) {
    const men = [], low = [];
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.sex !== 'm' || !here(p) || p.dn) continue; const y = ST.year(p.b); if (y < L[3] || y > L[4]) continue; p.dn = 1 + ri(366); men.push(p); }
    if (!men.length) return;
    men.sort((a, b) => a.dn - b.dn || a.id - b.id);
    const e = X.hold(ev('draftnight', men.slice(0, 8).map((p) => p.id), { m: L[0] === 1969 ? 4 : 3, h: 20, x: { n: men.length, y: L[3] === L[4] ? L[3] : 0, low: men.filter((p) => p.dn < ST.LOWDN).length, no: men[0].dn }, f: -1 }));
    men.forEach((p) => { ST.mem(p, e, p.dn < ST.LOWDN ? -2 : 1); if (p.dn < ST.LOWDN) { p.sx = Math.min(100, (p.sx || 0) + 20); if (!defer(T, p)) low.push(p); } });
    low.forEach((p) => {
      const q = puller(T, p);
      if (q) { const s = X.hold(ev('pulledstrings', [q.id, p.id], { m: 2, h: 21, c: [e], x: { s: 1, k: 'draft' }, f: -1 })), r = ST.rumor('strings', [q.id, p.id], s, [q.id, p.id]); T.ei[s].x.r = r.i; return; }
      if (ch(L[5] * (ST.TEST.draft || 1))) ST.todo(C.day + 40 + ri(300), 'induct', { p: p.id, ev: e });
    });
  }
  ST.TODO.induct = (t) => { const T = ST.T, p = P(t.p); if (!p || p.d || !here(p) || defer(T, p)) return; callUp(T, p, okE(T, t.ev) ? t.ev : T.foundEv); };
  // The letter: most go; one in twelve, more of those not set in the old ways, is across the border by the weekend.
  function callUp(T, p, cause) {
    if (ch(clamp((60 - p.t[TR.trad]) / 250, 0.01, 0.2) * (ST.TEST.ran || 1))) {
      const pa = paOf(p), e = ST.leave1(p, 'ran to Canada', [cause], 3); if (!okE(T, e)) return;
      // It splits the house: a parent set in the old ways, or who served, can't forgive it, and the other can't forgive that.
      const hard = pa.find((q) => q.t[TR.trad] > 55 || ST.served(q)); p.why.ran = e;
      if (hard) { ST.bump(hard, p, -45, -30); hard.why['grudge' + p.id] = e; const o = pa.find((q) => q !== hard); if (o) ST.bump(o, hard, -14, -8); T.ei[e].x.pa = hard.id; }
      return;
    }
    const e = ST.leave1(p, 'drafted', [cause], 3, 700 + ri(60)); if (okE(T, e) && p.dn) T.ei[e].x.dn = p.dn;
  }
  // The war someone in the service from one day to another was sent to: its name, or '' (peacetime, or never sent: two in
  // three were). Pure.
  const WARS = [[1965, 1973, 'Vietnam'], [1991, 1991, 'the Gulf'], [2001, 2002, 'Afghanistan'], [2003, 2011, 'Iraq']];
  ST.warOf = (p, d0, d1) => { const a = ST.year(d0), b = ST.year(d1); if (ST.hashK(ST.T.seed, p.id, 'sent') > 0.67 || (p.sex === 'f' && a < 1985)) return ''; for (let i = WARS.length - 1; i >= 0; i--) if (a <= WARS[i][1] && b >= WARS[i][0]) return WARS[i][2]; return ''; };
  // Each year away in the service (ST.awayYear, sim2.js, on their own day of the year), in a war year: killed (one in
  // twenty-five in the worst of it), or, rarely, missing. True when they will not be back.
  ST.MISSW = 'missing in the war'; ST.RANW = 'ran to Canada';
  ST.warYear = (p) => {
    const T = ST.T, C = ST.C, W = ST.WY(C.y).war; if (!W || p.awWhy !== 'enlisted' || C.day - p.aw < 90) return false;
    const war = ST.warOf(p, C.day - 365, C.day); if (!war) return false;
    const r = rnd() / (ST.TEST.war || 1), k = W >= 2 ? 0.055 : 0.014, sv = okE(T, p.awEv) ? p.awEv : T.foundEv;
    if (r < k) {
      const e = X.hold(ev('killedaway', [p.id], { m: 5, h: 10, c: [sv], x: { war: war }, f: -3 })), d = ST.die(p, 'the war', [e], 6, true);
      if (okE(T, d)) { T.ei[d].m = 2; T.ei[d].x.war = war; }
      ST.todo(nextMem(C.day + 20), 'stone', { p: p.id, ev: e, war: war }); return true;
    }
    if (r < k + (W >= 2 ? 0.007 : 0)) {
      const e = X.hold(ev('missing', [p.id], { m: 4, h: 10, c: [sv], x: { war: war }, f: -3 })); p.awWhy = ST.MISSW; p.awEv = e;
      p.pa.concat(ST.sibs(p)).forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && !q.d) { ST.mem(q, e, -3); if (here(q)) q.sx = Math.min(100, (q.sx || 0) + 25); } });
      ST.todo(nextMem(C.day + 200), 'stone', { p: p.id, ev: e, war: war, mia: 1 }); return true;
    }
    return false;
  };
  const nextMem = (d) => { const y = ST.year(d); for (let i = y; i < y + 2; i++) for (let k = 25; k <= 31; k++) { const m = ST.dnum(i, 4, k); if (ST.ymd(m).dow === 1 && m >= d) return m; } return d + 365; };
  // A name cut into the stone in Founders Park, on Memorial Day. T.stone [[who, the year, the war, 1 missing]].
  ST.TODO.stone = (t) => {
    const T = ST.T, p = P(t.p), pk = ST.firstLot('park'); if (!p || T.stone.some((s) => s[0] === p.id)) return;
    const first = !T.stone.length; T.stone.push([p.id, okE(T, t.ev) ? ST.year(T.ei[t.ev].d) : ST.C.y, t.war, t.mia ? 1 : 0]);
    X.hold(ev('memorial', [p.id], { m: 3, h: 10, p: pk ? pk.i : -1, c: [t.ev], x: { war: t.war, n: T.stone.length, first: first ? 1 : 0, mia: t.mia ? 1 : 0 } }));
  };
  // Home from a war (backFrom, sim3.js): most come back quieter, some to the bottle.
  ST.warHome = (p, aw, sv) => {
    const T = ST.T, C = ST.C, war = ST.warOf(p, aw, C.day); if (!war || !here(p)) return;
    if (!ch(war === 'Vietnam' ? 0.75 : 0.5)) return;
    const e = X.hold(ev('warhome', [p.id], { m: 3, h: 20, c: [sv], x: { war: war }, f: -2 }));
    if (!p.low) { p.low = C.day; p.lw = 1; p.lwm = 0; p.why.low = e; }
    if (!p.drink && ch(0.5)) p.drink = 1;
  };

  // ======================= Old saves (T.v 16) =======================
  // Past years stay unwritten, the records start now, a drought on record is carried over, and the stone holds the names of
  // those killed in the service on record. No dice; safe to run twice.
  const state16 = (T) => {
    const y = ST.year(T.day);
    if (!T.wy) T.wy = newWy(y, 0, 0);
    if (!T.wyH) T.wyH = {};
    if (!T.rec) T.rec = { from: y };
    if (T.dr === undefined && T.droughtY != null && T.droughtEv != null && T.ei[T.droughtEv]) { T.ei[T.droughtEv].keep = 1; ST.kset(T, 'dr').dr = { start: T.droughtY, yrs: 1, ev: T.droughtEv }; }
    ST.kdel(T, 'droughtY'); ST.kdel(T, 'droughtEv');
    if (!T.stone) { T.stone = []; T.E.forEach((e) => { if (e.k === 'killedaway' && e.w.length) T.stone.push([e.w[0], ST.year(e.d), (e.x && e.x.war) || '', 0]); }); }
  };
  const init16 = X.init; X.init = (T) => { init16(T); T.wy = newWy(ST.year(T.day), 0, 0); T.wyH = {}; T.rec = { from: ST.year(T.day) }; T.stone = []; };
  const tidy16 = X.tidy; X.tidy = (T) => { tidy16(T); if ((T.v || 1) >= 16) state16(T); };
  X.VSTEP[16] = state16;
  X.VMAX = 16;

  (ST.simLoaded = ST.simLoaded || {}).sim12 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
