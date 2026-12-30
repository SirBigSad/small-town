// Small Town: the weather's memory, droughts and floods, world days and the draft (PLAN S10). Part of the simulation: a
// change here raises ST.SIM. S10-A: every year has a character of its own and the town keeps its records (R71), a
// drought can last and a flood leaves marks (R72), where everybody was on the days the whole country stopped (R70),
// and the draft and the boys who went (R68). S10-B: what the
// years bring into a house (R69), Main St against the world (R55), the county (R74), and manners by the decade (R75). S10-C: newcomers (R76), strangers on Route 9 (R77) and 2020 (R73).
// S11-A: bad bends that earn names and places named for people (R79), legends that need tellers (R78). S11-B: the Ledger's editor (R80). Loaded after sim11.js, before sim13.js.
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
  // they mean]: they bring it up when they talk, and a few days later they write to the Ledger about it (S11-B, 'wxletter').
  function letter(T, C, k, e) {
    const c = []; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (age(p) > 70 && (p.t[TR.trad] > 55 || p.t[TR.temper] > 60) && ST.wyWorse(T, p, k, C.day)) c.push(p); }
    if (!c.length || !ch(0.4)) return;
    const p = c[ri(c.length)]; T.flags.wxlet = [p.id, e, ST.wyWorse(T, p, k, C.day)]; ST.todo(C.day + 3 + ri(9), 'wxletter', { p: p.id, ev: e, y: T.flags.wxlet[2] });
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
    if (l) { ST.mv('b', l, 'out', null, 4000, 'drought'); X.dbAdd(l, 'o', 4000); ST.mem(P(l.own), e, -2); }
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
  const stays = (h, l) => { const o = ST.adults(h).reduce((a, p) => (!a || p.b < a.b ? p : a), null); return !!(o && age(o) > 56 && ST.C.day - livedSince(h, l) > 12 * 365 && o.t[TR.trad] > 40); };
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
    ST.lotIs(l, 'park'); l.n = 'Creekside Green'; l.own = -1; l.hh = []; l.ab = 0; l.v = 0; l.b = ST.C.day; ST.kset(l, 'bo').bo = e;
    ['lord', 'lp', 'ow', 'sale', 'sold', 'hold', 'ruin', 'mk', 'side', 'hedge', 'hgl', 'hge', 'nick'].forEach((k) => ST.kdel(l, k)); ST.placesChanged();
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
    // And at home that evening, somebody crosses the street: two who had fallen out, in a feud, over a grudge or just no
    // longer speaking, who live on the same street, sit in the same church or keep the same usual place (S10+S11 review:
    // only two in a feud under one roof at that hour counted, and that never happened).
    const near = (a, b) => { const x = HH(a), y = HH(b); if (!x || !y || x === y) return ''; if (a.rt && b.rt) for (let i = 0; i < a.rt.length; i++) if (b.rt.some((r) => r[0] === a.rt[i][0])) return 'rt' + a.rt[i][0]; if (x.pl >= 0 && y.pl >= 0 && T.L[x.pl].st && T.L[x.pl].st === T.L[y.pl].st) return 'st' + y.pl; return x.cg != null && x.cg === y.cg && a.t[TR.faith] > 45 && b.t[TR.faith] > 45 ? 'ch' : ''; };
    let done = 0;
    for (let i = 0; i < who.length && done < 2; i++) {
      const a = who[i]; if (age(a) < 16) continue;
      for (const k in a.r) {
        const b = P(+k), r = a.r[k]; if (!b || b.id < a.id || !here(b) || b.aw || age(b) < 16) continue;
        const g = a.why['grudge' + b.id], g2 = b.why['grudge' + a.id], cz = r[4] || (okE(T, g) ? g : okE(T, g2) ? g2 : 0); if (!cz || (!r[4] && r[0] > -20 && ST.aff(b, a) > -20)) continue;
        const w = near(a, b); if (!w) continue; const w1 = rnd(), w2 = rnd(); if (w1 >= forgive(a) * 1.3 || w2 >= forgive(b) * 1.3) continue;
        const pl = w[0] === 'c' ? ST.churchLot(T, HH(a).cg) : T.L[+w.slice(2)];
        const pe = X.hold(ev('worldpeace', [a.id, b.id], { m: 2, h: 19, p: pl ? pl.i : -1, c: [e, cz], x: { v: w.slice(0, 2) }, f: 2 })); ST.peace(a, b, pe); done++; break;
      }
    }
  }
  const forgive = (p) => (p.t[TR.kind] + 100 - p.t[TR.temper]) / 400 * (ST.TEST.peace || 1);
  // Where p was on a world day (its event): a place, 'home', or null when they were not in town, too small, or it is not
  // sure (away since, with the dates written over). Pure.
  const LEAVEK = { left: 1, college: 1, enlisted: 1, drafted: 1, ran: 1, ranoff: 1, jailed: 1, pleasantview: 1, movedaway: 1 };
  const firstLeft = (T, p) => { const pa = p.pa; for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if (!LEAVEK[e.k] || e.d < p.b) continue; if (e.w.indexOf(p.id) >= 0 || (e.x && e.x.fam && e.d < p.b + 6575 && pa.some((id) => id >= 0 && e.w.indexOf(id) >= 0))) return e.d; } return 0; };
  ST.whereOn = (T, p, e) => {
    const at = e.x && e.x.at; if (!at) return null;
    for (const k in at) if (at[k].indexOf(p.id) >= 0) return +k;
    if ((e.d - p.b) / 365.25 < 6 || (p.arr || p.b) > e.d || (p.d && p.d < e.d) || p.off) return null;
    if (!(p.aw && p.aw <= e.d) && !(p.back && p.back > e.d)) return 'home';
    // Away since, maybe back since: at home that day if it was before the first time they are on record as leaving, by
    // name or with the family that took them along (and born or come here before it).
    const f = firstLeft(T, p); return f && f > e.d ? 'home' : null;
  };

  // ======================= The draft (R68) =======================
  // 1966 to November 1969 the board calls one in 45 of the men of 19 to 25 a month (1 in 150 took nobody from half the
  // towns: only three to five of them here are single). On December 1, 1969 every man here
  // born 1944 to 1950 draws a number for life (p.dn, 1 to 366), and on the lottery nights of 1970 to 1972 the men who
  // turn 19 that year. A low number (under 125) that is called: eight in ten of them in 1970, half in 1971, one in five in
  // 1972. Kept home: students (they are away), married men (being engaged keeps nobody home), a farm owner's son, bad knees or ears, and the son of a
  // council member somebody owes, or of somebody a council member owes ('pulledstrings', talk nobody was meant to hear). A few run for Canada.
  const LOTS = [[1969, 11, 1, 1944, 1950, 0.8], [1970, 6, 1, 1951, 1951, 0.5], [1971, 7, 5, 1952, 1952, 0.2], [1972, 1, 2, 1953, 1953, 0]];
  ST.LOWDN = 125;
  const paOf = (p) => p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x));
  const defer = (T, p) => {
    if (p.sp >= 0 || p.kids.length) return 'wed';
    if (ST.served(p)) return 'served';
    if (p.ill || p.jail || p.out || p.low || X.hasCond(p, 'knees') || X.hasCond(p, 'ears') || X.hasCond(p, 'back') || X.hasCond(p, 'heart') || X.hasCond(p, 'lungs')) return 'body';
    if (paOf(p).some((q) => q.job && q.job.role === 'owner' && T.L[q.job.pl].k === 'farm') || (p.job && p.job.role === 'owner')) return 'farm';
    return '';
  };
  // Who could make that telephone call: a mother or father on the council whom people owe, or one somebody on the council
  // owes a favor (S13-A: the first alone made it happen in one town in twenty, and in none of 40).
  const puller = (T, p) => { const S = T.council.seats, pa = paOf(p), a = pa.find((q) => S.indexOf(q.id) >= 0 && q.fv && Object.keys(q.fv).length); return a || pa.find((q) => q.fv && !ST.served(q) && S.some((i) => i !== q.id && q.fv[i] > 0)); };
  const goEv = (T, p) => { for (let i = 0; i < (p.mem || []).length; i++) { const e = T.ei[p.mem[i][0]]; if (e && (e.k === 'graduated' || e.k === 'hired' || e.k === 'arrived') && e.w.indexOf(p.id) >= 0) return e.i; } return okE(T, p.bEv) ? p.bEv : T.foundEv; };
  ST.hook('month', (C) => {
    if (C.y > 1969 || C.y < 1966 || (C.y === 1969 && C.m > 10) || !ST.WY(C.y).draft) return;
    const T = ST.T, l = T.live.slice();
    for (let i = 0; i < l.length; i++) { const p = T.P[l[i]]; if (p.sex !== 'm' || !here(p)) continue; const a = age(p); if (a < 19 || a >= 26 || !(rnd() < (ST.TEST.draft || 1) / 45)) continue; if (!defer(T, p)) callUp(T, p, X.hold(goEv(T, p))); }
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
  // The letter: most go; about one in six, more of those not set in the old ways, is across the border by the weekend.
  function callUp(T, p, cause) {
    if (ch(clamp((68 - p.t[TR.trad]) / 150, 0.02, 0.35) * (ST.TEST.ran || 1))) {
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
  // Whether someone away could walk in the door: never the missing, and not the one who ran for Canada before the pardon of
  // 1977. Everything that brings the ones away home for a day asks it.
  ST.canCome = (p) => p.awWhy !== ST.MISSW && !(p.awWhy === ST.RANW && ST.C.y < 1977);
  ST.warYear = (p) => {
    const T = ST.T, C = ST.C, W = ST.WY(C.y).war; if (!W || p.awWhy !== 'enlisted' || C.day - p.aw < 90) return false;
    const war = ST.warOf(p, C.day - 365, C.day); if (!war) return false;
    const r = rnd() / (ST.TEST.war || 1), k = W >= 2 ? 0.05 : 0.014, sv = okE(T, p.awEv) ? p.awEv : T.foundEv;
    if (r < k) {
      const e = X.hold(ev('killedaway', [p.id], { m: 5, h: 10, c: [sv], x: { war: war }, f: -3 })), d = ST.die(p, 'the war', [e], 6, true);
      if (okE(T, d)) { T.ei[d].m = 2; T.ei[d].x.war = war; }
      ST.todo(nextMem(C.day + 20), 'stone', { p: p.id, ev: e, war: war }); return true;
    }
    if (r < k + (W >= 2 ? 0.018 : 0)) { // (S12-S13 prep: 0.007 met nobody in 16 towns' pasts; about one town in ten now)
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

  // ======================= What the years bring into a house (R69) =======================
  // h.tech: a bit for each thing a house has (D.TECH). Each house has its own place in the line for each thing (techAt, 0
  // to 1: a hash, and the money put by, how set in their ways and how old its grown-ups are) and gets it, one roll a month,
  // once as large a share of the country has it (D.ERA). A black and white television was already nearly everywhere by
  // 1966; the party lines go the other way, taken out one by one until 1980. A house just begun starts with what a house
  // like it would have (techNow; never rolls), and so does every house of an old save.
  const TECH = D.TECH, TBIT = {}; TECH.forEach((t) => { TBIT[t[0]] = t[1]; });
  const share = (w, t) => (t[0] === 'tv' ? Math.min(0.98, 0.92 + (w.y - 1966) * 0.002) : w[t[3]]);
  const techEase = (T, h) => {
    let tr = 0, old = Infinity, n = 0; for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (ST.age(p, T.day) < 18) continue; tr += p.t[TR.trad]; n++; if (p.b < old) old = p.b; }
    if (!n) return 0.5; const a = (T.day - old) / 365.25;
    return clamp(0.45 - (h.sav || 0) / 120000 + (tr / n - 50) / 160 + (a - 45) / 110, 0, 1);
  };
  const techAt = (T, h, t, ez) => (t[0] === 'tv' ? 0.97 * ST.hashK(T.seed, h.i, 'tv') : 0.02 + 0.75 * ST.hashK(T.seed, h.i, t[0]) + 0.4 * (t[0] === 'party' ? 1 - ez : ez));
  const techNow = (T, h) => { const w = ST.WY(ST.year(T.day)), ez = techEase(T, h); let b = 0; for (let i = 0; i < TECH.length; i++) if (share(w, TECH[i]) > techAt(T, h, TECH[i], ez)) b |= TECH[i][1]; return b; };
  ST.hasTech = (h, k) => !!(h && h.tech && h.tech & TBIT[k]);
  // Two people who can reach each other from their pockets. Pure.
  ST.phones = (p, q) => { const T = ST.T, a = p.hh >= 0 ? T.H[p.hh].tech : 0, b = q.hh >= 0 ? T.H[q.hh].tech : 0; return !!(a & 96 && b & 96); };
  const streetHas = (T, st, h) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.st !== st || !l.hh || !l.hh.length) continue; for (let j = 0; j < l.hh.length; j++) { const o = T.H[l.hh[j]]; if (o !== h && !o.gone && o.tech & 2) return true; } } return false; };
  // The first color television on a street (T.sts[street].tv, once a street, only while it was news: to 1978).
  function firstTv(T, C, h, cause) {
    const l = T.L[h.pl], s = l && T.sts ? T.sts[l.st] : null; if (!s || s.tv) return;
    const had = C.y > 1978 || streetHas(T, l.st, h); s.tv = 1; if (had) return;
    const o = ST.adults(h)[0]; if (!o) return;
    const e = ev('firsttv', [o.id], { m: 2, h: cause > 0 ? 21 : 19, p: l.i, c: cause > 0 ? [cause] : [], x: { st: l.st, moon: cause > 0 ? 1 : 0 }, f: 2 }); s.tv = e;
    if (ST.nbHH) ST.nbHH(h).forEach((x) => { const n = ST.adults(typeof x === 'number' ? T.H[x] : x)[0]; if (n) ST.bump(n, o, 5, 2); });
  }
  // The nosiest grown-up of a house, over a line of 60.
  const nosy = (T, h) => { let b = null; for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (p.t[TR.nosy] > 60 && (!b || p.t[TR.nosy] > b.t[TR.nosy]) && ST.age(p, T.day) >= 18 && here(p) && !p.out) b = p; } return b; };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (h.pl < 0) return;
    if (h.tech == null) { ST.kset(h, 'tech').tech = techNow(T, h); if (h.tech & 2) firstTv(T, C, h, -1); }
    const w = ST.WY(C.y); let ez = -1, go = null;
    for (let i = 1; i < TECH.length; i++) {
      const t = TECH[i], s = share(w, t), has = (h.tech & t[1]) !== 0; if (t[0] === 'party' ? !has : has || !s) continue;
      if (ez < 0) ez = techEase(T, h);
      if (t[0] === 'party' ? s < techAt(T, h, t, ez) : s > techAt(T, h, t, ez)) { go = t; break; }
    }
    if (go && ch(0.12)) { h.tech = h.tech ^ go[1]; if (go[0] === 'color') firstTv(T, C, h, -1); }
    // Listening in on the party line: a story about somebody, heard crooked.
    if (h.tech & 128 && C.y < 1980 && ch((ST.TEST.party || 1) / 70)) {
      const p = nosy(T, h), st = T.L[h.pl].st, c = [], on = []; if (!p) return;
      for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.st !== st || !l.hh) continue; for (let j = 0; j < l.hh.length; j++) { const o = T.H[l.hh[j]]; if (o !== h && o.tech & 128) for (let k = 0; k < o.m.length; k++) if (on.push(o.m[k]) && T.P[o.m[k]].kn && T.P[o.m[k]].kn.length && age(T.P[o.m[k]]) >= 16) c.push(o.m[k]); } }
      if (on.length && (ch(0.65) ? (ST.halfCall(p, on), 1) : 0)) return; // (half a call, and the rest filled in: S23-B, D37, sim14.js)
      if (!c.length) return; const q = T.P[c[ri(c.length)]], r = T.R[q.kn[ri(q.kn.length)]];
      if (!r || r.dead || r.old || r.kn[p.id] != null || r.ab.indexOf(p.id) >= 0 || r.v[r.kn[q.id]] === undefined || r.v[r.kn[q.id]].dead) return;
      ST.learn(p, r, r.v.length < 4 ? ST.bend(r, r.kn[q.id], p, q) : r.kn[q.id], null);
    } else if (h.tech & 16 && ch(1 / 12)) { // and, with the internet, from people they never sit down with
      const p = nosy(T, h), q = p ? T.P[T.live[ri(T.live.length)]] : null; if (q && q !== p && here(q) && age(q) >= 16 && q.hh >= 0 && T.H[q.hh].tech & 16) ST.gossip(q, p);
    }
  });
  // The night of the moon: whoever on a street without one was nearest to buying a color set has bought it for this.
  ST.hook('day', (C) => {
    if (C.y !== 1969 || C.m !== 6 || C.d !== 20) return; const T = ST.T;
    let e = null; for (let i = T.E.length - 1; i >= 0 && T.E[i].d === C.day; i--) if (T.E[i].k === 'worldday') e = T.E[i]; if (!e) return;
    let b = null, bv = 9; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone || !h.m.length || h.pl < 0 || h.tech & 2) continue; const s = T.sts && T.sts[T.L[h.pl].st]; if (!s || s.tv || streetHas(T, T.L[h.pl].st, h)) continue; const v = techAt(T, h, TECH[1], techEase(T, h)); if (v < bv) { bv = v; b = h; } }
    if (b) { ST.kset(b, 'tech').tech = (b.tech || 1) | 2; firstTv(T, C, b, e.i); }
  });

  // ======================= Main St against the world (R55) =======================
  // The Dollar Barn (sim3.js) and the bypass are in town; the rest comes from outside. A supercenter opens in Milford
  // once, in a year between 1988 and 1996 (T.flags.bbq 1 once it is planned, 2 when it was there before the town's story
  // began; T.flags.bigbox its event): from then on 15 cents of every dollar the grocery, the hardware store, the pharmacy
  // and the thrift store would have had are spent there. A chain buys one shop (l.chain its event) and a bigger bank buys
  // the bank (T.bank.rule 1: nobody's feelings count any more). And the parcels: up to 8 cents more a dollar.
  const BOX = { grocery: 1, hardware: 1, pharmacy: 1, thrift: 1 }, MAIL = { hardware: 1, pharmacy: 0.6, thrift: 1, florist: 0.6, feed: 0.5, grocery: 0.25, bakery: 0 };
  ST.boxOn = (T) => !!(T.flags.bigbox || T.flags.bbq === 2);
  ST.awayTrade = (T, spent, SPEND, level) => {
    const bb = ST.boxOn(T) ? 0.15 : 0, on = 0.08 * ST.WY(ST.C.y).online; if (!bb && !on) return 0;
    let leak = 0; for (const i in spent) { const k = T.L[i].k, f = (BOX[k] ? bb : 0) + (MAIL[k] || 0) * on; if (!f) continue; const v = spent[i] * f; spent[i] -= v; leak += v * (SPEND[k] || 60) * 85; }
    return leak;
  };
  // A line for Milford's news (T.N.news, as neighbor() in sim4.js writes them).
  const milford = (T, t) => { if (!T.N) return; T.N.news.push([ST.C.y, t]); if (T.N.news.length > 8) T.N.news.shift(); };
  const lastK = (T, k, days) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > T.day - days; i--) if (T.E[i].k === k) return T.E[i].i; return -1; };
  const some = (T, key, n) => ST.C.day + 20 + Math.floor(ST.hashK(T.seed, key, ST.C.y) * (n || 300));
  ST.hook('year', () => {
    const T = ST.T, C = ST.C, F = T.flags, w = ST.WY(C.y);
    if (!F.bbq) { if (C.y > 1996) F.bbq = 2; else if (C.y >= 1988) { F.bbq = 1; const y = C.y + ri(1997 - C.y); ST.todo(ST.dnum(y, 0, 1) + 60 + Math.floor(ST.hashK(T.seed, 'bigbox') * 240), 'bigbox', {}); } }
    if (!F.chained && w.chain > 0 && ST.boxOn(T) && ch((ST.TEST.chain || 1) * (0.05 + 0.15 * w.chain))) ST.todo(some(T, 'chain'), 'chainbuy', {});
    if (T.bank && !T.bank.rule && !T.bank.away && w.chain > 0 && ch((ST.TEST.chain || 1) * 0.12 * w.chain * (w.econ < 0 || T.econ.rec ? 3 : 1))) ST.todo(some(T, 'bankbuy'), 'bankbought', {});
    if (!F.mail && w.online > 0.5) { F.mail = 1; if (T.lost && T.founded < C.y - 1) { const t = 'The parcel trucks come through from {n} twice a day now.'.replace('{n}', T.N ? T.N.name : 'Milford'); milford(T, t); ev('nnews', [], { m: 1, x: { t: t } }); } }
    services(T, C, w); county(T, C);
  });
  ST.TODO.bigbox = () => {
    const T = ST.T, F = T.flags; if (F.bigbox) return;
    F.bigbox = X.hold(ev('bigbox', [], { m: 4, h: 9, x: {}, f: -1 })); milford(T, 'A supercenter opened out by the highway. The parking lot is bigger than our Main St.');
  };
  const CHAINN = { pharmacy: 'Corner Rx', grocery: 'Pantry Fair', hardware: 'Home & Barn' };
  ST.TODO.chainbuy = () => {
    const T = ST.T, C = ST.C, F = T.flags; if (F.chained) return;
    let l = null; ['pharmacy', 'grocery', 'hardware'].forEach((k) => { if (l) return; l = T.L.find((x) => x.k === k && x.biz && !x.biz.closed && !x.chain && x.own >= 0 && here(P(x.own))) || null; });
    if (!l) return;
    const o = P(l.own), h = HH(o), amt = 25000 + ri(20) * 1000, was = l.n, yrs = Math.floor((C.day - (o.job ? o.job.since : l.biz.open)) / 365.25);
    ST.unhire(o); l.own = -1; l.n = CHAINN[l.k]; l.was.push(was); ST.newSign(l);
    const st = l.biz.staff.map(P).sort((a, b) => a.job.since - b.job.since)[0] || null; // whoever had been there longest costs the most
    const e = F.chained = X.hold(ev('chainbuy', [o.id].concat(st ? [st.id] : []), { m: 3, h: 10, p: l.i, c: [okE(T, F.bigbox) ? F.bigbox : X.hold(T.foundEv)], x: { amt: amt, was: was, nn: l.n, yrs: yrs, let: st ? st.id : -1 }, f: -1 }));
    ST.kset(l, 'chain').chain = e; if (h) ST.mv('in', null, 'h', h, amt, 'chainbuy'); ST.newOwner(l, o, null); if (l.on) ST.kdel(l, 'on'); // (still paying for it on a handshake: S19-C)
    if (age(o) >= 58) ST.retire(o); else { o.st = 'jobless'; o.jl = C.day; o.why.jobless = e; }
    if (st) ST.lose(st, 'laidoff', [e]); ST.placesChanged();
    milford(T, 'The same chain that bought our ' + D.BIZ[l.k].label + ' has one in {n} now.'.replace('{n}', T.N ? T.N.name : 'Milford'));
  };
  const BANKN = ['Tri-County Savings', 'Midland Valley Bank', 'Prairie States Trust'];
  ST.TODO.bankbought = () => {
    const T = ST.T, l = ST.firstLot('bank'), B = T.bank; if (!l || !l.biz || l.biz.closed || B.rule) return;
    const mi = X.bankMgr(), m = mi >= 0 ? P(mi) : null, was = l.n, rc = okE(T, T.econ.rec) ? T.econ.rec : lastK(T, 'recession', 1096);
    B.rule = 1; l.n = BANKN[Math.floor(ST.hashK(T.seed, 'bankn') * BANKN.length)]; l.was.push(was);
    const e = X.hold(ev('bankbought', m ? [m.id] : [], { m: 4, h: 9, p: l.i, c: rc > 0 ? [rc] : [], x: { was: was, nn: l.n }, f: -1 })); B.sold = e;
    // Their own manager comes with them. The old one is let go, or takes the pension.
    if (m && m.job && m.job.role === 'bank manager') { if (age(m) >= 58) { ST.unhire(m); ST.retire(m); } else ST.lose(m, 'laidoff', [e]); }
    if (ST.rolesOpen(l).indexOf('bank manager') >= 0) ST.arrive('bank manager', l);
    milford(T, l.n + ' bought the bank in {n} too.'.replace('{n}', T.N ? T.N.name : 'Milford'));
  };

  // ======================= The county (R74) =======================
  // T.seat: Cedar Ridge, the county seat, 60 km off: its courthouse, and the county commissioner from here if there is one
  // (com, since when, the 'countyrace' event, the year of the next race). T.lost: what the county has taken away, [which,
  // the event, the year]. First a notice ('cutback'), a year ahead; the council may vote to fight it ('keepit'), which
  // buys two to five years; then it goes: the post office, the doctor (Tuesdays only: T.flags.docTue), the bank's branch.
  const newSeat = (T, y) => ({ name: 'Cedar Ridge', km: 60, com: -1, since: 0, ev: 0, next: y + 3 + Math.floor(ST.hashK(T.seed, 'seat') * 6) });
  const SVC = ['post', 'doctor', 'bank'];
  const svcOpen = (T, k) => { if (T.lost.some((x) => x[0] === k) || T.todo.some((t) => (t.k === 'cutback' || t.k === 'svcgo') && t.svc === k)) return false; if (k === 'post') return true; const l = ST.firstLot(k === 'doctor' ? 'clinic' : 'bank'); return !!(l && l.biz && !l.biz.closed) && (k !== 'bank' || !!T.bank.rule); };
  function services(T, C, w) {
    if (!T.lost || !w.consol || T.todo.some((t) => t.k === 'svcgo')) return;
    if (!ch((ST.TEST.cut || 1) * 0.16 * w.consol * clamp((480 - T.live.length) / 150, 0.3, 1.4))) return;
    const c = SVC.filter((k) => svcOpen(T, k)); if (c.length) ST.todo(some(T, 'cut'), 'cutback', { svc: c[ri(c.length)] });
  }
  ST.TODO.cutback = (t) => {
    const T = ST.T, C = ST.C, c = T.council; if (T.lost.some((x) => x[0] === t.svc)) return;
    delete T.flags.keepit; if (c.rest) delete c.rest.keepit;
    const e = X.hold(ev('cutback', [], { m: 3, h: 9, c: okE(T, t.ev) ? [t.ev] : t.svc === 'bank' && okE(T, T.bank.sold) ? [T.bank.sold] : [], x: { v: t.svc, ag: t.ev ? 1 : 0 }, f: -1 }));
    c.issues = c.issues.filter((i) => i.k !== 'keepit'); if (ST.raise('keepit', e)) { const is = c.issues[c.issues.length - 1]; is.svc = t.svc; if (t.ev) is.ag = 1; } // (fought once already: fewer have the heart for it)
    ST.todo(C.day + 365, 'svcgo', { svc: t.svc, ev: e });
  };
  // The council votes to fight it: letters to the county, a bus to the hearing, $3,000 out of the town's money.
  ST.stanceKeep = (p) => { const T = ST.T, is = T.council.issues.find((i) => i.k === 'keepit'), v = is && is.svc, h = HH(p); return (is && is.ag ? -30 : -6) + (p.t[TR.trad] - 50) / 3 + (age(p) > 62 ? 12 : 0) + (v === 'doctor' && (p.ill || (p.hc && p.hc.length)) ? 14 : 0) + (p.job && T.L[p.job.pl].k === (v === 'bank' ? 'bank' : v === 'doctor' ? 'clinic' : 'library') ? 40 : 0) - (T.bud && T.bud.cash < 30000 ? 30 : 0) - (h && h.sav < 0 ? 8 : 0) - (100 - p.t[TR.nerve]) / 8; };
  ST.kept = () => { if (ST.T.bud) ST.mv('t', null, 'out', null, 3000, 'keepit'); };
  ST.TODO.svcgo = (t) => {
    const T = ST.T, C = ST.C, c = T.council, F = T.flags, v = okE(T, F.keepit) && F.keepit > t.ev ? F.keepit : -1;
    const lv = c.last.keepit, no = okE(T, lv) && lv > t.ev && !T.ei[lv].x.pass ? lv : -1;
    c.issues = c.issues.filter((i) => i.k !== 'keepit'); delete F.keepit;
    if (v > 0) { X.hold(v); ST.todo(C.day + 365 + ri(1096), 'cutback', { svc: t.svc, ev: v }); return; }
    const cz = [okE(T, t.ev) ? t.ev : T.foundEv, no], lib = ST.firstLot('library'); let l = null, w = [], x = { v: t.svc };
    if (t.svc === 'post') {
      l = ST.firstLot('grocery'); if (!l || !l.biz || l.biz.closed) l = ST.firstLot('dollar'); if (!l || !l.biz || l.biz.closed) l = ST.firstLot('hall'); if (!l) return;
      const q = lib && lib.biz && !lib.biz.closed ? lib.biz.staff.map(P).find((p) => p.job.role === 'librarian') : null;
      if (q) { w = [q.id]; x.yrs = Math.floor((C.day - q.job.since) / 365.25); }
      if (lib && / & Post Office$/.test(lib.n)) lib.n = 'Library'; F.post = l.i; x.to = l.k; if (l.k !== 'hall') x.nm = l.n;
    } else if (t.svc === 'doctor') {
      l = ST.firstLot('clinic'); const q = l && l.biz ? l.biz.staff.map(P).find((p) => p.job.role === 'doctor') : null; if (!l) return; if (q) w = [q.id];
    } else { l = ST.firstLot('bank'); if (!l || !l.biz || l.biz.closed) return; w = l.biz.staff.slice(0, 3); }
    const e = X.hold(ev('serviceloss', w, { m: 4, h: 9, p: l.i, c: cz, x: x, f: -2 })); T.lost.push([t.svc, e, C.y]);
    if (t.svc === 'doctor') F.docTue = e;
    if (t.svc === 'bank') { T.bank.away = 1; l.biz.staff.slice().map(P).forEach((p) => ST.lose(p, 'closed', [e])); l.biz.cap = 0; l.biz.closed = C.day; ST.placesChanged(); X.dbClose(l); ST.scatter(l, e); }
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (age(p) > 65) p.n[1] = Math.max(0, p.n[1] - 6); }
  };
  // Where the post office counter is (T.flags.post, the lot it went to, or none while it is still at the library). When the
  // shop it went to shuts or turns into something else it moves on with it: to the grocery, the dollar store, else the
  // town hall. Pure: the screens and an errand ask it.
  const POSTK = ['grocery', 'dollar', 'hall'];
  ST.postAt = (T) => {
    if (T.flags.post == null) return null; const ok = (l) => !!l && POSTK.indexOf(l.k) >= 0 && !(l.biz && l.biz.closed) && !l.ruin, l0 = T.L[T.flags.post]; if (ok(l0)) return l0;
    for (let i = 0; i < POSTK.length; i++) for (let j = 0; j < T.L.length; j++) if (T.L[j].k === POSTK[i] && ok(T.L[j])) return T.L[j];
    return null;
  };
  // Is there a doctor for p this week? With the clinic open Tuesdays only, about three weeks in ten.
  ST.docFor = (p) => {
    const T = ST.T, b = ST.firstLot('clinic').biz; let d = false; for (let i = 0; i < b.staff.length && !d; i++) d = P(b.staff[i]).job.role === 'doctor';
    return d && (!T.flags.docTue || ST.hashK(T.seed, p.id, 'tue', Math.floor(ST.C.day / 7)) < 0.3);
  };
  // With no doctor the odds are worse, and far worse in the years before a real ambulance (D.ERA amb).
  ST.noDoc = (y) => Math.max(1.12, 1.25 / ST.WY(y).amb);
  // Someone from here runs for county commissioner every eight to ten years, against somebody nobody here has met.
  function county(T, C) {
    const S = T.seat; if (!S) return;
    if (S.com >= 0 && !here(P(S.com))) S.com = -1;
    if (C.y < S.next) return; S.next = C.y + 8 + ri(3);
    let d = ST.dnum(C.y, 10, 2); while (ST.ymd(d).dow !== 2) d++; ST.todo(d, 'crace', {});
  }
  ST.TODO.crace = () => {
    const T = ST.T, C = ST.C, S = T.seat, c = []; if (!S) return;
    for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]), a = age(p); if (a >= 30 && a < 71 && p.rep > 8 && !p.jail && !p.ill && !p.out && p.drink < 2 && T.council.mayor !== p.id && (!p.job || p.job.role === 'owner') && p.st !== 'commute' && p.st !== 'student') c.push(p); }
    if (!c.length) return;
    const p = X.ranked(c, (q) => q.rep + q.t[TR.amb] / 2 + (q.id === S.com ? 60 : 0), 20)[0], again = p.id === S.com;
    const m = ST.hashK(T.seed, 'opp', C.y) < 0.75, era = ST.era(C.day - 50 * 365), NL = ST.NAMEL[m ? 'm' : 'f'].own[era];
    const opp = ST.wpick(NL, ST.hashK(T.seed, 'oppf', C.y)) + ' ' + D.L[Math.floor(ST.hashK(T.seed, 'oppl', C.y) * D.L.length)];
    const pct = clamp(Math.round(22 + p.rep * 0.3 + p.t[TR.amb] * 0.08 + p.t[TR.soc] * 0.06 + rnd() * 16 + (again ? 6 : 0) + (ST.TEST.crace || 0)), 22, 74), won = pct > 50 ? 1 : 0;
    const lost = T.lost.length ? T.lost[T.lost.length - 1][1] : -1, cz = [okE(T, S.ev) ? S.ev : -1, okE(T, lost) ? lost : lastK(T, 'cutback', 3000)].filter((x) => x > 0); if (!cz.length) { const v = lastK(T, 'election', 5000); cz.push(v > 0 ? v : T.foundEv); }
    const rd = won && T.sts ? T.sts['the county road'] : null, x = { won: won, pct: pct, opp: opp, again: again ? 1 : 0 };
    if (won) { if (rd && rd.cd < 60) x.road = 1; else x.amt = 8000; }
    const e = S.ev = X.hold(ev('countyrace', [p.id], { m: 3, h: 21, c: cz, x: x, f: won ? 3 : -1 }));
    if (won) { S.com = p.id; S.since = C.day; p.rep = clamp(p.rep + 8, -100, 100); if (x.road) { rd.cd = 95; rd.fix = C.day; if (rd.ph) rd.ph = null; rd.ev = e; } else ST.mv('in', null, 't', null, 8000, 'county'); }
    else { S.com = -1; p.n[3] = Math.max(5, p.n[3] - 12); }
  };
  ST.hook('die', (p) => { const S = ST.T.seat; if (S && S.com === p.id) S.com = -1; });
  // A trial is in Cedar Ridge: the one accused and the jury are away for the day (play), and somebody from the family
  // makes the drive.
  ST.courtDay = (def, pool, cause) => {
    const T = ST.T, C = ST.C; if (ST.coarse) return;
    [def].concat(pool).forEach((p) => { if (here(p) && !p.out && !p.fell) ST.setOut(p, C.day, 'court'); });
    const s = def.sp >= 0 ? P(def.sp) : null, k = [s].concat(def.pa.map((id) => (id >= 0 ? P(id) : null)), def.kids.map(P)).find((q) => q && here(q) && !q.out && !q.ill && age(q) >= 18 && pool.indexOf(q) < 0);
    if (k) { ev('moment', [k.id, def.id], { m: 1, h: 13, c: [cause], x: { t: '{0} drove to the courthouse in ' + T.seat.name + ' to sit behind {1}.', c: 'family' } }); ST.setOut(k, C.day, 'court'); }
  };

  // ======================= Manners and shame by the decade (R75) =======================
  // What a story costs the one it is about, in the eyes of whoever hears it: the kind's weight (D.SHAME0, else ST.SEV),
  // the year (D.ERA shame.*; someone over 60 keeps the rules of the years they were 20 in), and how set in the old ways
  // they are. Pure. ST.learn, a divorce and a baby with no wedding read it; so does the person page.
  const SHK = { drinking: 'drink', jail: 'jail', divorce: 'divorce', pregnant: 'pregnant', gay: 'gay' };
  ST.SEV.gay = 8;
  ST.shameOf = (k, y) => { const s = SHK[k] ? ST.WY(y).shame[SHK[k]] : 0; return s || 1; };
  ST.norm = (k, q, day) => {
    const b = D.SHAME0[k] || ST.SEV[k] || 5, s = SHK[k]; let sh = 1;
    if (s) { const y = ST.year(day); sh = ST.WY((day - q.b) / 365.25 > 60 ? Math.min(y, ST.year(q.b) + 20) : y).shame[s] || 1; }
    return b * sh * (1 + (q.t[TR.trad] - 50) / 150);
  };
  // Two men or two women going together: nobody here was told, in the years it could cost them the job, the house and the
  // pew (shame.gay over 1.5, until the late 1990s). They could marry from June 2015.
  ST.secretPair = (p, q, y) => p.sex === q.sex && ST.WY(y).shame.gay > 1.5;
  ST.noWed = (p, q, C) => p.sex === q.sex && (C.y < 2015 || (C.y === 2015 && C.m < 6));
  ST.hush = (p, q, e) => { if (!okE(ST.T, e)) return; const r = ST.rumor('gay', [p.id, q.id], e, [p.id, q.id]); ST.T.ei[e].x.r = r.i; };
  // The year it stops being a secret worth keeping: whoever is still together no longer hides it.
  ST.hook('year', () => {
    const T = ST.T, C = ST.C; if (!(ST.WY(C.y).shame.gay <= 1.5 && ST.WY(C.y - 1).shame.gay > 1.5)) return;
    T.R.forEach((r) => { if (r.k !== 'gay' || r.dead) return; if (!r.pub) X.out(r.ev); r.dead = 1; });
  });
  ST.divorceCost = () => Math.round(D.SHAME0.divorce * ST.shameOf('divorce', ST.C.y));
  // A divorce, in the town's eyes: standing (all of it for the one who strayed, half for the one left), and the church
  // circle and the choir, each by her own rules.
  ST.divorceTalk = (p, s, kind, rc) => {
    const T = ST.T, C = ST.C;
    [p, s].forEach((x) => {
      x.rep = clamp(x.rep - (kind === 'affair' && x === p ? Math.round(rc / 2) : rc), -100, 100); if (!x.g || !here(x)) return;
      for (let i = 0; i < x.g.length; i++) { const g = T.G[x.g[i]], d = g && !g.gone ? D.GROUPS[g.k] : null; if (!d || d.priv || !d.pl || d.pl.indexOf('church') < 0) continue; for (let j = 0; j < g.m.length; j++) { const o = P(g.m[j]); if (o && o !== x && here(o) && o !== p && o !== s && !ST.kin(o, x) && o.t[TR.faith] > 50) ST.bump1(o, x, -ST.norm('divorce', o, C.day), -4); } }
    });
  };
  // A baby born to a mother with no husband (kept on the birth as x.rc).
  ST.hook('born', (kid, e) => {
    const T = ST.T, mo = kid.pa[0] >= 0 ? P(kid.pa[0]) : null; if (!mo || mo.sp >= 0 || mo.wid != null) return;
    const rc = Math.round(D.SHAME0.pregnant / 2 * ST.shameOf('pregnant', ST.C.y)), fa = kid.pa[1] >= 0 ? P(kid.pa[1]) : null;
    mo.rep = clamp(mo.rep - rc, -100, 100); if (fa && here(fa) && fa.sp < 0) fa.rep = clamp(fa.rep - Math.round(rc / 2), -100, 100);
    if (T.ei[e]) (T.ei[e].x = T.ei[e].x || {}).rc = rc;
  });
  // The holiday table (sim8.js): two of the family who see the world very differently get into it. One roll a table.
  ST.gapAt = (g) => {
    let a = null, b = null, bv = 35; for (let i = 0; i < g.length; i++) { const p = P(g[i]); if (age(p) < 16) continue; for (let j = i + 1; j < g.length; j++) { const q = P(g[j]), d = Math.abs(p.t[TR.trad] - q.t[TR.trad]); if (d > bv && age(q) >= 16 && ST.kin(p, q)) { a = p; b = q; bv = d; } } }
    if (!a || !ch(0.12)) return null; ST.bump(a, b, -5, -2); return a.b <= b.b ? [a.id, b.id] : [b.id, a.id];
  };

  // ======================= Newcomers (R76) =======================
  // Nobody comes for no reason. p.came is the reason (kin, wife, hire, plant, cheap, remote; follow the brother or sister
  // who came after them, wed someone brought home, road a stranger who stayed), p.from the town they left, and p.ox how
  // much of an outsider they still are: 60 to 90 the day they come, less every January 1, and much less for marrying
  // someone from here, for children in the school or for a seat on the council. 0 for everyone born here or here first.
  const CHEAPK = { foreclosed: 1, recession: 1, layoffs: 1, nplant: 1, millclosed: 1, shiftcut: 1, underwater: 1, movedaway: 1, left: 1 };
  const OPENK = { opened: 1, retired: 1, lastshift: 1, fired: 1, walkedoff: 1, tookover: 1, handover: 1, expand: 1, promoted: 1, millshift: 1, death: 1 };
  const last = (T, f, days) => { const d0 = ST.C.day - days; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < d0) break; if (f(e)) return e.i; } return -1; };
  const found = (T) => (okE(T, T.foundEv) ? T.foundEv : -1);
  // Why the one who was here first is here: their own coming, their house, their wedding or their work, else the founding.
  const rootOf = (T, r) => {
    let b = -1, s = 0; const RK = { arrived: 4, returned: 3, boughthome: 2, wedding: 2, builthome: 2, hired: 1, opened: 2 };
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i], k = RK[e.k]; if (k > s && e.w.indexOf(r.id) >= 0) { s = k; b = e.i; if (s === 4) break; } if (e.d < r.arr) break; }
    return b > 0 ? b : okE(T, r.bEv) ? r.bEv : found(T);
  };
  // What left the place short of a hand: the shop's opening, someone's last day, a second shift.
  const openOf = (T, l) => { let e = last(T, (x) => x.p === l.i && OPENK[x.k], 1100); if (e < 0 && l.biz && okE(T, l.biz.ev)) e = l.biz.ev; return e > 0 ? e : found(T); };
  // Someone whose brother or sister may still turn up: nobody here is their mother or father.
  const noFolk = (T, r) => r.pa[1] < 0 && (r.pa[0] < 0 || (P(r.pa[0]).off && P(r.pa[0]).kids.length < 4));
  ST.whyCome = (role, pl) => {
    const T = ST.T, C = ST.C; if (role && pl) return { k: 'hire', l: pl, c: [openOf(T, pl)] };
    // (S12-S13 prep: people move for family while they are young, seldom at 55, so a young brother or sister here is the
    // one who gets followed: ST.TUNE.kinage. With only old ones here, fewer come for kin and more for work.)
    const kin = [], jobs = []; let kw = 0;
    for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]), a = age(p); if (a >= 21 && a < 62 /* (a sister of 58 has a brother too, S10-D) */ && here(p) && !p.jail && noFolk(T, p) && HH(p) && HH(p).sav > 3000) { kin.push(p); kw += ST.tuneAt('kinage', a); } }
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (!l.biz || l.biz.closed) continue; const o = ST.rolesOpen(l).filter((x) => x !== 'owner' && !D.COLLEGE[x]); if (o.length) jobs.push([l, o[0]]); }
    const plant = last(T, (e) => e.k === 'nplantopen', 1800), cheap = last(T, (e) => CHEAPK[e.k], 1100), rem = C.y >= 2010, net = rem ? (okE(T, T.flags.lock) ? T.flags.lock : found(T)) : -1;
    const hv = T.hv || 1, km = Math.min(1, kw / 4), W = [['kin', 40 * km], ['hire', jobs.length ? 30 : 0], ['wife', 15 * km], ['plant', plant > 0 ? 12 : 0], ['cheap', cheap > 0 ? (hv < 0.85 ? 20 : hv < 1 ? 10 : 4) : 0], ['remote', rem ? (C.y >= 2020 ? 12 : 5) : 0]];
    // (S10-D, Y9) A few come to retire, taken half out of the ones who come because a house is cheap.
    let s = 0; W.forEach((w) => { s += w[1]; }); const rt = ST.TUNE.retin.v * (s || 1); s += rt - Math.min(rt, W[4][1] / 2); W[4][1] -= Math.min(rt, W[4][1] / 2); W.push(['retire', rt]);
    let r = rnd() * (s || 1), k = s ? 'kin' : 'cheap';
    for (let i = 0; i < W.length; i++) { if (!W[i][1]) continue; k = W[i][0]; r -= W[i][1]; if (r < 0) break; }
    if (k === 'kin' || k === 'wife') { let v = rnd() * kw, q = kin[kin.length - 1]; for (let i = 0; i < kin.length; i++) { v -= ST.tuneAt('kinage', age(kin[i])); if (v < 0) { q = kin[i]; break; } } return { k: k, r: q, c: [rootOf(T, q)] }; }
    if (k === 'hire') { const j = jobs[ri(jobs.length)]; return { k: k, l: j[0], role: j[1], c: [openOf(T, j[0])] }; }
    return { k: k, c: [k === 'plant' ? plant : k === 'remote' ? net : cheap > 0 ? cheap : found(T)] };
  };
  // A brother or sister of r, from the mother they share, who never lived here: made once, and the next one is hers too.
  ST.sibFrom = (r, sex, ln) => {
    const T = ST.T, C = ST.C, mo = r.pa[0] >= 0 ? P(r.pa[0]) : null, kids = mo ? mo.kids.map(P) : [r], day0 = C.day - Math.round(20.5 * 365.25);
    let b = 0; const sg = ch(0.5) ? 1 : -1, g0 = 560 + ri(1500);
    for (let n = 0; n < 24 && !b; n++) {
      const x = r.b + (n % 2 ? -sg : sg) * (g0 + Math.floor(n / 2) * 400); if (x > day0 || C.day - x > 60 * 365) continue;
      if (kids.some((k) => Math.abs(k.b - x) < 500) || (mo && (x - mo.b < 18.5 * 365.25 || x - mo.b > 43 * 365.25))) continue; b = x;
    }
    if (!b) { const p = ST.mkPerson({ sex: sex, ln: ln, b: Math.min(day0, r.b + sg * g0), arr: C.day }); return p; } // (a cousin, near enough)
    let m = mo;
    if (!m) {
      m = ST.mkPerson({ sex: 'f', ln: r.bn, b: Math.min(b, r.b) - Math.round((19 + rnd() * 6) * 365.25), arr: C.day });
      m.off = 1; m.aw = C.day; m.awWhy = 'away'; m.st = 'home'; m.edu = 1; m.bn = pick(D.L); m.kids.push(r.id); r.pa = [m.id, -1];
    }
    const p = ST.mkPerson({ sex: sex, ln: ln, b: b, pa: [m.id, -1], arr: C.day }); m.kids.push(p.id); return p;
  };
  // Marks the family that just came: where from, why, and how far from home they are. Returns what the event keeps.
  ST.newcomers = (mem, lead, W, x) => {
    const T = ST.T, from = W.from || (W.r && W.r.from ? W.r.from : pick(D.FARTOWN)), near = W.k === 'kin' || W.k === 'wife' || W.k === 'follow' ? 12 : 0;
    mem.forEach((p) => { const a = age(p); p.ox = a < 5 ? 10 : a < 18 ? 35 : 60 + ri(31) - near; if (a >= 18) { p.from = from; p.came = W.k; } });
    x.why = W.k; x.from = from; if (W.r) x.kin = W.r.id; if (W.l) x.at = W.l.i; else if (W.k === 'plant' && T.N) x.town = T.N.name; return x;
  };
  ST.settleIn = (lead, W, e) => {
    const T = ST.T, C = ST.C; if (W.fol) T.ei[e].m = 1;
    if (W.r) { const s = W.k === 'wife' && lead.sp >= 0 ? P(lead.sp) : lead, o = s === lead ? (lead.sp >= 0 ? P(lead.sp) : null) : lead; ST.bump(s, W.r, 45 + ri(25), 50); if (o) ST.bump(o, W.r, 14, 14); if (W.r.sp >= 0) ST.bump(s, P(W.r.sp), 12, 12); }
    if (!W.fol && ch(0.3)) { X.hold(e); ST.todo(C.day + 365 + ri(1096), 'kinfollow', { p: lead.id, e: e }); }
  };
  ST.TODO.kinfollow = (t) => {
    const T = ST.T, p = P(t.p); if (!p || !here(p) || p.jail || age(p) > 58 || !okE(T, t.e) || !HH(p) || HH(p).sav < 0) return;
    if (!noFolk(T, p)) return; const h = ST.arrive('', null, { k: 'follow', r: p, c: [t.e], fol: 1 }); if (!h) return;
    const q = P(h.m[0]); ev('kinfollowed', [p.id, q.id], { m: 2, p: h.pl, c: [t.e], x: { rs: 'fm' }, f: 2 });
  };
  // Hard times take a family away, and the brother or sister who came for them, or before them, has less to stay for.
  ST.clanGo = (ad, e) => {
    const T = ST.T, F = T.flags; if (!(T.econ.rec || F.millClosed || F.millShaky)) return;
    for (let i = 0; i < ad.length; i++) { if (!ad[i].came) continue; const s = ST.sibs(ad[i]).map((x) => (typeof x === 'number' ? P(x) : x)).find((q) => q && here(q) && q.came); if (s) { if (ch(0.35)) { X.hold(e); ST.todo(ST.C.day + 60 + ri(240), 'clango', { p: s.id, e: e }); } return; } }
  };
  ST.TODO.clango = (t) => {
    const T = ST.T, p = P(t.p); if (!p || !here(p) || !okE(T, t.e)) return; const h = HH(p); if (!h || h.gone || h.tmp) return;
    if (h.m.map(P).some((q) => (q.job && q.job.role === 'owner') || q.jail || age(q) >= 70 || T.council.seats.indexOf(q.id) >= 0)) return;
    ST.leaveHH(h, 'to be near family', [t.e]);
  };
  // A little less of an outsider every year (no dice), and once in a while a family that has grown to eight grown-ups
  // here puts its money together and opens a shop.
  ST.hook('year', (y) => {
    const T = ST.T, C = ST.C, clan = {};
    for (let i = 0; i < T.live.length; i++) {
      const p = P(T.live[i]); if (p.came && p.pa[0] >= 0 && age(p) >= 18) { const c = clan[p.pa[0]] = clan[p.pa[0]] || []; if (HH(p)) HH(p).m.forEach((id) => { if (c.indexOf(id) < 0 && age(P(id)) >= 18) c.push(id); }); p.kids.forEach((id) => { if (c.indexOf(id) < 0 && here(P(id)) && age(P(id)) >= 18) c.push(id); }); }
      if (!p.ox) continue;
      const sch = age(p) < 18 || p.kids.some((k) => { const c = P(k); return here(c) && c.hh === p.hh && age(c) >= 5 && age(c) < 18; });
      p.ox = Math.max(0, p.ox - (sch ? 5 : 3) - (y - ST.year(p.arr) === 10 ? 15 : 0));
    }
    for (const k in clan) {
      if (clan[k].length < 8 || !ch(0.1)) continue;
      let b = null; clan[k].map(P).forEach((p) => { const h = HH(p); if (p.came && !p.jail && age(p) < 60 && !(p.job && p.job.role === 'owner') && h && h.sav > 9000 && (!b || h.sav > HH(b).sav)) b = p; });
      if (b) ST.startBiz(b, HH(b), rootOf(T, b));
    }
  });
  const wed0 = X.onWedding;
  X.onWedding = (p, q, e) => { wed0(p, q, e); if (p.ox && !q.ox) p.ox = Math.max(0, p.ox - 20); else if (q.ox && !p.ox) q.ox = Math.max(0, q.ox - 20); };
  // What being from somewhere else costs a candidate in v's eyes: the more so the more v holds with the old ways.
  ST.oxPts = (v, c) => (v.hh === c.hh || v.ox > 30 ? 0 : c.ox * v.t[TR.trad] / 700);
  ST.newSeats = (e, inn) => {
    const T = ST.T;
    inn.forEach((id) => { const p = P(id); if (!p.ox) return; if (p.ox > 40 && !T.flags.outsider && !p.nat) T.flags.outsider = X.hold(ev('firstoutsider', [id], { m: 4, h: 21, p: T.ei[e].p, c: [e], x: { from: p.from }, f: 1 })); p.ox = Math.max(0, p.ox - 20); });
  };

  // ======================= Strangers on Route 9 (R77) =======================
  // T.pass (6 at most): people passing through, who are not people of the town: { n: their name, from, k: 'regular' (j: a
  // trucker or a salesman, eats at the diner every second Thursday), 'family' (their car gave out: three nights at the
  // motel) or 'drifter' (sleeps in the park), since, at: the place, seen: how many times, ev: the day somebody first
  // noticed them ('stranger', kept while they come), until: their last day }.
  const roadF = (T) => ST.WY(ST.C.y).road * (T.flags.bypassOpen ? 0.4 : 1);
  const openL = (T, k) => T.L.find((l) => l.k === k && l.biz && !l.biz.closed);
  const letGo = (T, o) => { const e = T.ei[o.ev]; if (e) e.keep = 0; };
  ST.drifterNow = () => { const T = ST.T, day = ST.C.day; if (T.pass) for (let i = 0; i < T.pass.length; i++) if (T.pass[i].k === 'drifter' && T.pass[i].since <= day && T.pass[i].until >= day) return T.pass[i]; return null; };
  const plural = (n) => n + (/(s|x|z|ch|sh)$/.test(n) ? 'es' : 's');
  function newPass(T, C) {
    const r = rnd(), reg = T.pass.filter((o) => o.k === 'regular').length, diner = openL(T, 'diner'), motel = openL(T, 'motel'), park = T.L.find((l) => l.k === 'park');
    const k = r < 0.3 ? 'regular' : r < 0.7 ? 'family' : 'drifter', at = k === 'regular' ? diner : k === 'family' ? motel : C.m > 2 && C.m < 10 ? park : null;
    if (!at || (k === 'regular' && reg >= 2) || (k === 'drifter' && ST.drifterNow())) return;
    const d = C.day, b = d - (24 + ri(30)) * 365, sex = k === 'regular' || ch(0.7) ? 'm' : 'f', fn = ST.firstName(sex, b, ''), o = { n: k === 'family' ? 'the ' + plural(pick(D.L)) : fn, from: pick(D.FARTOWN), k: k, since: d, at: at.i, seen: 1, ev: 0, until: k === 'regular' ? d + 1100 + ri(2600) : k === 'family' ? d + 3 : d + 10 + ri(30) };
    if (T.pass.some((x) => x.n === o.n)) return; // (two men called Steven at one counter)
    if (k === 'regular') o.j = ch(0.6) ? 'trucker' : 'salesman';
    // (The past keeps the regulars and the drifters; a family with a dead alternator is news for a week.)
    if (ST.coarse && k === 'family') { if (motel) motelPay(motel); return; }
    o.ev = X.hold(ev('stranger', [], { m: 1, p: at.i, h: k === 'regular' ? 12 : k === 'family' ? 18 : 7, x: { n: o.n, from: o.from, k: k, j: o.j || '' }, f: 0 }));
    T.pass.push(o); if (k === 'family') motelPay(motel, o);
  }
  // Three nights at the motel, and the bill (it goes in the book like any other).
  const motelPay = (l, o) => { ST.guests(l, 'road', 1, 3, 30, o ? o.ev : -1); if (o) ST.roadCar(o); }; // (on the register, and their car in a bay: S22-C, sim16.js)
  ST.hook('month', (C) => {
    const T = ST.T; if (!T.pass) return;
    for (let i = T.pass.length - 1; i >= 0; i--) {
      const o = T.pass[i], l = T.L[o.at];
      if (o.until < C.day || (o.k === 'regular' && (!l.biz || l.biz.closed))) { letGo(T, o); T.pass.splice(i, 1); continue; }
      if (o.k === 'regular' && !ST.lockOn()) { o.seen += 2; if (o.seen >= 20 && ch((ST.TEST.stay || 1) / 10) && stay(T, C, o, l)) T.pass.splice(i, 1); }
    }
    if (T.pass.length < 6 && !ST.lockOn() && ch(0.5 * roadF(T))) newPass(T, C);
  });
  // The one who pours the coffee, and the man who comes by every second Thursday: he may stay for her.
  function stay(T, C, o, l) {
    const bar = openL(T, 'bar'), c = [l, bar].reduce((s, x) => s.concat(x ? x.biz.staff : []), []).map(P).filter((p) => p.job && (p.job.role === 'server' || p.job.role === 'bartender' || p.job.role === 'owner') && p.sp < 0 && p.dt < 0 && !p.eng && !p.preg && p.or !== 's' && p.t[TR.soc] > (ST.TEST.stay ? 0 : 60) && age(p) >= 23 && age(p) < 55 && here(p));
    if (!c.length || !okE(T, o.ev)) return false;
    const p = c[ri(c.length)], sex = p.sex === 'f' ? 'm' : 'f'; if (sex !== 'm' && !ST.TEST.stay) return false; // (the road's regulars are men)
    const h = HH(p); if (!h || !(ST.adults(h).length === 1 || ST.vacantHome(p, h.sav))) return false;
    let ln = '', fn = o.n; const free = D.L.filter((x) => ST.freeName(fn, x) && x !== p.fn); ln = pick(free);
    const q = ST.mkPerson({ sex: sex, fn: sex === 'm' ? fn : undefined, ln: ln, b: Math.max(C.day - 58 * 365, Math.min(C.day - 23 * 365, p.b - ri(2400))), arr: C.day });
    q.st = 'jobless'; q.jl = C.day; q.edu = 1; q.from = o.from; q.came = 'road'; q.ox = 60 + ri(21);
    p.r[q.id] = [58, 50, C.day, C.day, 0]; q.r[p.id] = [58, 50, C.day, C.day, 0]; ST.rkDirty(p); ST.rkDirty(q);
    p.dt = q.id; q.dt = p.id; p.dts = q.dts = C.day; p.cr = -1; T.yr.inn++;
    ST.wedding({ a: p.id, b: q.id, ev: o.ev, hall: 1, hr: 11 }); ST.relive();
    const we = last(T, (x) => x.k === 'wedding' && x.w.indexOf(q.id) >= 0, 1);
    const se = ev('roadstay', [q.id, p.id], { m: 3, p: l.i, c: [o.ev, we], x: { j: o.j, from: o.from, seen: o.seen }, f: 3 }); ST.moved(se, 'road', 1); return true;
  }

  // ======================= 2020 (R73) =======================
  // T.flags.lock is the day the town shut down ('lockdown') and what everything after it goes back to; T.flags.lockEnd the
  // day it opened up again. While it lasts nobody meets, the counters do a third of their trade, church is in the parking
  // lot, ten can come to a funeral, and the old die of it. Always in the past for a town founded today.
  const PLR = D.ERA.find((x) => x[1].plague)[1].plague, plg = () => [ST.dnum(PLR.from[0], PLR.from[1], PLR.from[2]), ST.dnum(PLR.to[0], PLR.to[1], PLR.to[2]) + 1]; // (asked for each town: the days are counted from its own offset)
  const LOCKK = { diner: 0.4, bar: 0.3, salon: 0.4, alley: 0.3, cafe: 0.5, motel: 0.5 };
  ST.lockOn = () => { const F = ST.T.flags; return !!F.lock && !F.lockEnd; };
  // What a place takes in while it lasts: worst for the first hundred days. Afterwards about half of them never quite get
  // back to where they were.
  ST.lockTrade = (T, pl) => {
    const k = LOCKK[pl.k]; if (!k) return 1; const F = T.flags;
    if (F.lockEnd) return ST.hashK(T.seed, pl.i, 'lock') < 0.5 && ST.C.day - F.lockEnd < 5500 ? 0.9 : 1;
    const e = T.ei[F.lock]; return e && ST.C.day - e.d < 110 ? k : k + 0.3;
  };
  ST.lockHit = (T, pl) => { const e = T.flags.lock && LOCKK[pl.k] ? T.ei[T.flags.lock] : null; return e && ST.C.day - e.d < 900 ? e.i : -1; };
  const risk0 = X.risk; X.risk = (p) => risk0(p) * (ST.lockOn() && age(p) > 70 ? 1.5 : 1);
  ST.plagueCite = (p) => (ST.lockOn() && okE(ST.T, ST.T.flags.lock) && ch(age(p) > 70 ? 0.6 : 0.2) ? [ST.T.flags.lock] : []);
  // Masks: the old, the careful and those who mind other people's business are for them; those set in the old ways are not.
  ST.stanceMask = (p) => (50 - p.t[TR.trad]) * 0.6 + (p.t[TR.nosy] - 45) * 0.35 + (p.t[TR.kind] - 50) * 0.2 + (age(p) > 65 ? 12 : 0) - (p.job && p.job.role === 'owner' ? 8 : 0);
  if (ST.INCK) ST.INCK.masks = 'lockdown';
  function maskFight(T) {
    const e = T.flags.lock;
    for (let n = 0; n < 40; n++) {
      const p = P(T.live[ri(T.live.length)]); if (age(p) < 18) continue; const s = ST.stanceMask(p); if (Math.abs(s) < 8) continue;
      const ks = Object.keys(p.r).map((id) => P(+id)).filter((q) => q && here(q) && q.hh !== p.hh && age(q) >= 18 && p.r[q.id][0] > 35 && !p.r[q.id][4] && ST.stanceMask(q) * s < 0 && Math.abs(ST.stanceMask(q)) > 6 && q.sp !== p.id && q.dt !== p.id);
      if (!ks.length) continue; const q = ks[ri(ks.length)], a = s > 0 ? p : q, b = a === p ? q : p, g = openL(T, 'grocery');
      const f = ev('masksfight', [a.id, b.id], { m: 2, h: 10 + ri(7), p: g ? g.i : -1, c: [e, T.council.last.masks], f: -1 }); ST.bump(a, b, -20, -10); if (b.t[TR.temper] > 60) b.why['grudge' + a.id] = X.hold(f); return;
    }
  }
  ST.hook('day', (C) => {
    if (C.y < PLR.from[0] || C.y > PLR.to[0]) return; const PLG = plg(), T = ST.T, F = T.flags; if (C.day < PLG[0] || C.day > PLG[1]) return;
    if (C.day === PLG[0]) {
      F.lock = X.hold(ev('lockdown', [], { m: 5, h: 20, c: [last(T, (e) => e.k === 'worldday' && e.x.k === 'lockdown', 1)], f: -3 })); delete F.lockEnd;
      ST.todo(C.day + 21, 'rideout', {}); /* (in April, after the count of the 1st: they still live in the city, S10-D) */ ST.todo(C.day + 45, 'relief', {}); ST.todo(C.day + 80, 'masks', {});
    } else if (F.lock && !F.lockEnd && C.day === PLG[1]) reopen(T, C);
    else if (F.lock && C.dow === 0 && C.day - PLG[0] < 14 && C.day - PLG[0] >= 7) { const l = ST.churchLot(T, 0); if (l && l.biz) { const pa = ST.pastorAt(T, 0); ev('lotchurch', pa ? [pa.id] : [], { m: 2, h: 10, p: l.i, c: [F.lock], f: 1 }); } }
  });
  ST.hook('month', () => { if (ST.lockOn() && ST.C.day - plg()[0] > 60 && ch(0.4)) ST.todo(ST.C.day + ri(27), 'maskfight', {}); }); // (a day of its own: on the 1st they all fell on the first of the month)
  ST.TODO.maskfight = () => { if (ST.lockOn()) maskFight(ST.T); };
  ST.TODO.rideout = () => {
    const T = ST.T, e = T.flags.lock; if (!ST.lockOn()) return; let n = 0;
    for (let i = 0, m = T.P.length; i < m && n < 6; i++) {
      const p = T.P[i], a = p.aw && !p.d && !p.off && !p.jail ? age(p) : 0; if (a < 20 || a > 38 || p.awWhy === 'enlisted' || p.awWhy === 'college' || p.awWhy === ST.MISSW || !p.pa.some((id) => id >= 0 && here(P(id)))) continue;
      if (!ch(0.2)) continue; const city = ST.awayTown(p); if (!ST.comeBack(p, 'to ride it out', [e])) continue; n++;
      const re = last(T, (x) => x.k === 'returned' && x.w.indexOf(p.id) >= 0, 1); if (re > 0) T.ei[re].m = 1;
      ev('rodeitout', [p.id], { m: 2, p: HH(p).pl, c: [e, re], x: { city: city, rs: 'fm' }, f: 1 });
    }
  };
  // The relief money, for the places that had to shut their doors.
  ST.TODO.relief = () => { const T = ST.T; if (!ST.lockOn()) return; T.L.forEach((l) => { if (LOCKK[l.k] && l.biz && !l.biz.closed && !l.biz.pub) { ST.mv('in', null, 'b', l, 5000, 'relief'); X.dbAdd(l, 'i', 5000); if (ST.TEST.takings) ST.TEST.takings(l, 5000); } }); };
  ST.TODO.masks = () => { if (ST.lockOn()) ST.raise('masks', ST.T.flags.lock, { inc: 1 }); };
  function reopen(T, C) {
    const F = T.flags; F.lockEnd = C.day; delete F.masks; T.council.issues = T.council.issues.filter((i) => i.k !== 'masks');
    X.hold(ev('openagain', [], { m: 3, h: 12, c: [F.lock], x: { n: last2(T) }, f: 3 }));
    // Fourteen months is long enough to lose a habit: some of the regulars never come back to their stool.
    const by = {};
    T.live.forEach((id) => { const p = P(id); if (!p.rt) return; for (let i = p.rt.length - 1; i >= 0; i--) { const pl = p.rt[i][0]; if (LOCKK[T.L[pl].k] && ch(0.24)) { X.dropRt(p, i); (by[pl] = by[pl] || []).push(id); break; } } });
    Object.keys(by).forEach((pl) => X.hold(ev('notback', by[pl].slice(0, 6), { m: 2, h: 8, p: +pl, c: [F.lock], x: { n: by[pl].length }, f: -1 })));
  }
  // How many the town lost to it.
  const last2 = (T) => { let n = 0; T.P.forEach((p) => { if (p.cz === 'the virus') n++; }); return n; };

  // ======================= Named places (S11-A, R79) =======================
  // T.spots: each stretch of road where somebody has wrecked (the keys of D.SPOTS): n wrecks, bad the ones with somebody
  // hurt or killed, dead how many died, evs up to five of the bad ones (held), name what people call it ('' until then),
  // ev the 'named' event, rail the vote that put up a guardrail (0 for none). Three bad wrecks or two deaths and people
  // start calling it something: after the youngest who died there, else the plain hard names (D.SPOTNICK).
  const spot0 = () => ({ n: 0, bad: 0, dead: 0, evs: [], name: '', ev: 0, rail: 0 });
  const deadIn = (e) => (e.x && e.x.dead != null ? e.x.dead : e.x && e.x.died ? e.w[0] : -1);
  const isBad = (e) => e.w.length > 1 || deadIn(e) >= 0;
  const spotAdd = (T, e) => {
    const k = ST.spot(e.x && e.x.at)[1], s = T.spots[k] || (T.spots[k] = spot0()); // (a wreck from before the spots had keys was at Main and Church)
    s.n++; if (!isBad(e)) return s;
    s.bad++; if (deadIn(e) >= 0) s.dead++;
    s.evs.push(X.hold(e.i));
    if (s.evs.length > 5) { let at = s.evs.findIndex((i) => okE(T, i) && deadIn(T.ei[i]) < 0); if (at < 0) at = 0; s.evs.splice(at, 1); }
    return s;
  };
  // Called at the end of ST.crash (sim2.js), once who died is known.
  ST.spotMark = (id) => {
    const T = ST.T, C = ST.C, e = T.ei[id]; if (!T.spots || !e) return;
    const s = spotAdd(T, e), k = ST.spot(e.x.at)[1]; if (!isBad(e)) return;
    if (!s.name) { if ((s.bad >= 3 || s.dead >= 2) && !T.todo.some((t) => t.k === 'spotname' && t.at === k)) ST.todo(C.day + 15 + ri(45), 'spotname', { at: k }); return; }
    if (s.rail) return;
    // Another one at a named place: the question comes up again, sooner than anybody meant it to.
    const is = T.council.issues.find((x) => x.k === 'guardrail');
    if (!is) railAsk(T, k); else if (is.at === k && is.next > C.day + 14) is.next = C.day + 14;
  };
  const victims = (T, s) => s.evs.filter((i) => okE(T, i)).map((i) => P(deadIn(T.ei[i]))).filter(Boolean);
  ST.TODO.spotname = (t) => {
    const T = ST.T, s = T.spots && T.spots[t.at]; if (!s || s.name) return;
    const evs = s.evs.filter((i) => okE(T, i)); if (!evs.length) return;
    const v = victims(T, s).sort((a, b) => b.b - a.b || a.id - b.id)[0], nk = D.SPOTNICK[t.at] || D.SPOTNICK.county;
    s.name = v ? v.ln + ' ' + nk[0] : nk[1];
    s.ev = X.hold(ev('named', v ? [v.id] : [], { m: 3, h: 10, c: evs, x: { at: t.at, n: s.name, dead: s.dead }, f: -1 }));
    railAsk(T, t.at);
  };
  // The one who brings the guardrail to the council: a mother, a father, a husband or wife, a grown child, a brother or
  // sister of somebody who died there, from the newest wreck back. -1 when they have nobody left here.
  const askerFor = (T, s) => {
    const vs = victims(T, s).reverse();
    for (let n = 0; n < vs.length; n++) {
      const v = vs[n]; let best = null, bv = 0;
      for (let i = 0; i < T.live.length; i++) {
        const q = P(T.live[i]); if (!here(q) || q.aw || q.jail || age(q) < 18) continue;
        const par = v.pa.indexOf(q.id) >= 0, c = par ? (q.sex === 'f' ? 6 : 5) : q.wid === v.id ? 4 : q.pa.indexOf(v.id) >= 0 ? 3 : ST.kin(q, v) === 'sibling' ? 2 : 0;
        if (c > bv) { bv = c; best = q; }
      }
      if (best) return best.id;
    }
    return -1;
  };
  function railAsk(T, k) { const s = T.spots[k], o = { at: k }, by = askerFor(T, s); if (by >= 0) o.by = by; return okE(T, s.ev) && ST.raise('guardrail', s.ev, o); }
  // While the one who brought it is alive and here, it comes back every year, however often it fails (sim3.js meeting).
  ST.railKeeps = (is) => { const p = is.k === 'guardrail' && is.by != null ? P(is.by) : null; return !!p && here(p) && !p.aw; };
  const issueOf = (k) => { const c = ST.T.council; return c && c.issues.length ? c.issues.find((i) => i.k === k) || null : null; };
  // How somebody feels about the guardrail: family of the hurt and the dead by 40, whoever still remembers a wreck, every
  // year it has come back, and the cost, for the careful with money and when the town is short.
  ST.railFamily = (p, k) => {
    const T = ST.T, s = T.spots && T.spots[k]; if (!s) return false;
    return s.evs.some((i) => okE(T, i) && T.ei[i].w.some((id) => id === p.id || (P(id) && ST.kin(p, P(id)))));
  };
  ST.stanceRail = (p) => {
    const T = ST.T, is = issueOf('guardrail'); if (!is) return 0;
    const s = T.spots[is.at], since = s ? s.evs.filter((i) => i > s.ev).length : 0;
    return -7 + (p.t[TR.kind] - 50) / 4 + (p.t[TR.nerve] - 50) / 6 - (p.t[TR.trad] > 60 ? 10 : 0) + (ST.remembers(p, 'crash') >= 0 ? 14 : 0) + (ST.railFamily(p, is.at) ? 40 : 0)
      + 8 * since + 3 * is.tries - (T.bud && T.bud.cash < 30000 ? 10 : 0);
  };
  // It goes up: 6,000 out of the town's money, and half the wrecks there from now on (ST.crash).
  ST.railUp = (is, e) => {
    const T = ST.T, s = T.spots[is.at]; if (!s) return;
    s.rail = X.hold(e); if (T.bud) ST.mv('t', null, 'out', null, 6000, 'guardrail');
    for (const k in T.spots) { const o = T.spots[k]; if (k !== is.at && o.name && !o.rail && o.evs.some((i) => i > o.ev)) { railAsk(T, k); break; } }
  };
  ST.railOn = (k) => { const s = ST.T.spots; return !!(s && s[k] && s[k].rail); };

  // A house that burned or was wrecked and never built back (l.nick): what the lot goes by until somebody builds there.
  ST.nickLot = (l, what) => { ST.kset(l, 'nick').nick = what; };

  // ======================= Places named for people (S11-A, R79) =======================
  // A death in a flood or at the mill, or of a coach, a pastor or a mayor of twenty years, and somebody asks the council to
  // name a place for them. l.hon: what on that lot carries a name, [[the place (D.HONK), who, the 'honored' event], ...].
  // T.council.my: how many years the living mayors have served, { id: years }.
  const HONW = { coach: ['field', 'gym', 'pavilion'], pastor: ['green', 'room', 'pavilion'], mayor: ['hall', 'room', 'green'], mill: ['pavilion', 'green', 'room'], flood: ['hole', 'pavilion', 'green'] };
  const honLot = (T, k) => { const l = ST.firstLot(D.HONK[k][0]); return l && !(k === 'gym' && T.flags.schoolClosed) && !(l.hon || []).some((h) => h[0] === k) ? l : null; };
  ST.hook('year', () => {
    const T = ST.T, c = T.council, my = c.my || (c.my = {}); if (c.mayor >= 0) my[c.mayor] = (my[c.mayor] || 0) + 1;
    for (const k in my) { const p = P(+k); if (!p || p.d || p.aw) delete my[k]; }
  });
  const longJob = (p, r) => { const y = p.job && p.job.role === r ? (ST.C.day - p.job.since) / 365.25 : p.last && p.last.role === r ? p.last.yrs : 0; return y >= 20; };
  ST.hook('die', (p, e) => {
    const T = ST.T, de = T.ei[e]; if (!T.spots || p.aw || !de) return;
    const cz = (de.x && de.x.c) || '', y = T.council.my ? T.council.my[p.id] || 0 : 0;
    const why = cz === 'the flood' ? 'flood' : cz === 'an accident at the mill' ? 'mill' : longJob(p, 'coach') ? 'coach' : longJob(p, 'pastor') ? 'pastor' : y >= 20 ? 'mayor' : '';
    if (why && p.rep > -30) ST.todo(ST.C.day + 40 + ri(90), 'honorask', { p: p.id, ev: e, why: why, n: 0 });
  });
  ST.TODO.honorask = (t) => {
    const T = ST.T, p = P(t.p); if (!p || !okE(T, t.ev)) return;
    if (issueOf('honor')) { if (t.n < 4) ST.todo(ST.C.day + 200, 'honorask', { p: t.p, ev: t.ev, why: t.why, n: t.n + 1 }); return; }
    const hk = HONW[t.why].find((k) => honLot(T, k)); if (hk) ST.raise('honor', t.ev, { who: p.id, hk: hk });
  };
  // How somebody feels about it: what they thought of the one it is for, family by 40, and a family at odds with them
  // against it, whatever the rest of the town says.
  ST.honorFoe = (p, q) => (p.why && p.why['grudge' + q.id] != null) || ST.aff(p, q) < -25 || !!(ST.ffAcross && ST.ffAcross(p, q));
  ST.stanceHonor = (p) => {
    const is = issueOf('honor'), q = is ? P(is.who) : null; if (!q) return 0;
    return 6 + ST.aff(p, q) * 0.4 + (q.rep || 0) / 10 + (p.id === q.id || ST.kin(p, q) ? 40 : 0) + (p.t[TR.trad] - 50) / 6 - (ST.honorFoe(p, q) ? 45 : 0);
  };
  ST.honorGo = (is, e) => {
    const T = ST.T, l = honLot(T, is.hk), q = P(is.who); if (!l || !q) return;
    const he = X.hold(ev('honored', [q.id], { m: 3, h: 12, p: l.i, c: [e, is.ev], x: { hk: is.hk }, f: 1 }));
    ST.kset(l, 'hon').hon = (l.hon || []).concat([[is.hk, q.id, he]]);
    T.lore.push(lore0(he, ST.C.y)); if (!T.flags.schol) T.flags.schol = he;
  };
  // In June the town gives 500 dollars in the first honored one's name to a graduate whose family has the least and whose
  // grades are good enough (sim3.js graduation).
  ST.scholar = (grads, e) => {
    const T = ST.T, h = T.flags.schol; if (!okE(T, h) || !T.bud || T.bud.cash < 5000) return;
    let best = null; grads.forEach((p) => { const g = HH(p); if (!g || !here(p) || (p.gp != null && p.gp < 2.6)) return; if (!best || g.sav < HH(best).sav) best = p; });
    if (!best) return;
    ST.mv('t', null, 'h', HH(best), 500, 'scholarship');
    ev('scholarship', [best.id], { m: ST.coarse ? 1 : 2, h: 15, p: T.ei[e].p, c: [h, e], x: { who: T.ei[h].w[0], amt: 500 }, f: 2 });
  };

  // ======================= Legends need tellers (S11-A, R78) =======================
  // T.lore: { ev, lv how far it has grown (0 once nobody tells it), t up to three who tell it or were told it (the newest
  // last), wit how many living people were there (counted once a year), q the last year it had a teller, g how many hands
  // it has been through }. A legend grows only while somebody over 60 who likes company and has a usual place (or the
  // town's storyteller) carries it, or somebody grown who was told it as a child.
  const lore0 = (e, y) => ({ ev: X.hold(e), lv: 1, t: [], wit: 0, q: y, g: 0 });
  ST.lore0 = lore0;
  // Days the whole town was there for; the rest only those who still carry it.
  const TOWNK = { flood: 1, tornado: 1, founded: 1, blizzard: 1, strike: 1, millclosed: 1, schoolclosed: 1, title: 1, gtitle: 1, bypasscancel: 1, soldout: 1 }; // (soldout: the winter the shelves were bare, S14-B, D62)
  // Whose last living witness is worth a line of its own: the town's days, and the hard ones that only those who were
  // there still carry.
  ST.LASTK = Object.assign({ crash: 1, killing: 1, millaccident: 1, search: 1, huntaccident: 1, fire: 1 }, TOWNK); delete ST.LASTK.soldout;
  const carries = (p, id) => { const m = p.mem; if (m) for (let i = 0; i < m.length; i++) if (m[i][0] === id) return true; return false; };
  ST.sawIt = (T, p, e) => (TOWNK[e.k] ? p.b < e.d - 3652 && ST.livedOn(T, e.d, p, e.i === T.foundEv ? 1 : 0) : carries(p, e.i));
  ST.tells = (p, l) => { const T = ST.T, e = T.ei[l.ev]; return carries(p, l.ev) || (l.t || []).indexOf(p.id) >= 0 || !!(e && ST.sawIt(T, p, e)); };
  ST.loreYear = () => {
    const T = ST.T, C = ST.C, by = {}, live = T.live, old = T.lore.map((l) => T.ei[l.ev]).filter((e) => e && TOWNK[e.k]);
    for (let i = 0; i < live.length; i++) {
      const p = P(live[i]); if (p.aw || p.jail || !p.mem || age(p) <= 60 || ST.memStage(p) >= 2) continue;
      if (!(ST.isChar && ST.isChar(p, 'teller')) && !(p.t[TR.soc] > 50 && p.rt && p.rt.length)) continue;
      p.mem.forEach((m) => { (by[m[0]] || (by[m[0]] = [])).push(p); });
      old.forEach((e) => { if (!carries(p, e.i) && ST.sawIt(T, p, e)) (by[e.i] || (by[e.i] = [])).push(p); }); // (nobody forgets the flood they stood in)
    }
    T.lore.forEach((l) => {
      const e = T.ei[l.ev]; if (!e) return;
      if (!l.t) { l.t = []; l.wit = 0; l.q = C.y; l.g = 0; }
      let n = 0; for (let i = 0; i < live.length; i++) if (ST.sawIt(T, P(live[i]), e)) n++; l.wit = n;
      const first = by[l.ev] || [], heirs = l.t.map(P).filter((p) => p && here(p) && !p.aw && !p.jail && age(p) >= 18 && first.indexOf(p) < 0), all = first.concat(heirs);
      if (!all.length) { if (C.y - l.q >= 15 && l.lv > 0) { l.lv--; l.q = C.y; } return; } // fifteen years with nobody to tell it
      l.q = C.y; if (l.lv < 3 && ch(0.16)) l.lv++;
      const who = all[ri(all.length)]; if (l.t.indexOf(who.id) < 0 && !heirs.length) { l.t.push(who.id); if (l.t.length > 3) l.t.shift(); }
      if (!ch(0.2)) return;
      // To a grandchild first, else a child who likes them.
      let kid = null, kv = 20;
      for (const id in who.r) { const q = P(+id); if (!q || !here(q) || q.aw || l.t.indexOf(q.id) >= 0) continue; const a = age(q); if (a < 6 || a >= 18) continue; const v = ST.aff(q, who) + (ST.grands(q).indexOf(who.id) >= 0 ? 60 : q.pa.indexOf(who.id) >= 0 ? 40 : 0); if (v > kv) { kv = v; kid = q; } }
      if (kid) ST.todo(C.day + 5 + ri(340), 'toldagain', { p: who.id, q: kid.id, ev: l.ev });
    });
  };
  // A big day becomes a legend only if somebody who was there is still here to start telling it.
  ST.lorable = (e) => { const T = ST.T; if (e.k === 'worldday') return true; for (let i = 0; i < T.live.length; i++) if (ST.sawIt(T, P(T.live[i]), e)) return true; return false; };
  ST.TODO.toldagain = (t) => {
    const T = ST.T, p = P(t.p), q = P(t.q), l = T.lore.find((x) => x.ev === t.ev); if (!l || !l.t || !p || !q || !here(p) || !here(q) || p.aw || q.aw || p.jail || l.t.indexOf(q.id) >= 0 || age(q) >= 21) return;
    const h = HH(p), was = ST.sawIt(T, p, T.ei[l.ev]) || carries(p, l.ev); l.g = was ? 1 : Math.min(9, l.g + 1);
    ev('toldagain', [q.id, p.id], { m: 1, h: 19, p: h ? h.pl : -1, c: [l.ev], x: { g: l.g, saw: was ? 1 : 0 }, f: 1 });
    ST.bump(p, q, 3, 2); if (l.t.indexOf(p.id) < 0) l.t.push(p.id); l.t.push(q.id); while (l.t.length > 3) l.t.shift();
  };
  // The last one living who was there (counted again at a death, and only when last year's count was small).
  ST.hook('die', (p, e) => {
    const T = ST.T; if (!T.lore || p.aw || !okE(T, e)) return;
    for (let i = 0; i < T.lore.length; i++) {
      const l = T.lore[i], le = T.ei[l.ev]; if (!le || !l.t || l.wit < 1 || l.wit > 12 || !ST.LASTK[le.k] || le.d > ST.C.day - 9100 || !ST.sawIt(T, p, le)) continue;
      let left = false; for (let n = 0; n < T.live.length && !left; n++) { const q = P(T.live[n]); if (q !== p && !q.d && ST.sawIt(T, q, le)) left = true; }
      if (left) continue;
      l.wit = 0; ev('lastwitness', [p.id], { m: 3, h: Math.min(23, (T.ei[e].h != null ? T.ei[e].h : 12) + 1), c: [l.ev, e], x: { k: le.k }, f: -1 });
      return; // (one a death: the oldest legend first)
    }
  });
  if (ST.INCK) { ST.INCK.guardrail = 'named'; ST.INCK.honor = 'death'; }

  // ======================= The Ledger has an editor (S11-B, R80) =======================
  // The Ledger office is a public place on Main St (l.k 'paper') with an editor and a reporter, whom its readers pay, not
  // the town. In a town from an older build with no empty lot on Main it shares the library's (l.ppr 1).
  // T.ed: { id the editor now (-1 none), last the one before, since, gone the event that ended the last one's time, gap the
  // day the chair was found empty, asked 1 once the family was asked, bias { issue: 1 for, -1 against } the sides this
  // editor has taken, fued up to three people the editor can't stand, run up to three latest editorials [event, issue,
  // side, day], pr up to three false stories in print [the 'printed' event, rumour, version], wr the
  // last letters to come in, twelve at most [writer, household, question or '', day] }.
  const newEd = () => ({ id: -1, last: -1, since: 0, gone: -1, gap: 0, asked: 0, bias: {}, fued: [], run: [], pr: [], wr: [] });
  const isPaper = (l) => l.k === 'paper' || (l.ppr === 1 && !!l.biz && !l.biz.closed);
  ST.paperLot = (T0) => { const L = (T0 || ST.T).L; for (let i = 0; i < L.length; i++) if (isPaper(L[i])) return L[i]; return null; };
  // Paid by the town: the staff of its offices, not the Ledger's.
  ST.townPaid = (p) => { if (!p.job) return false; const b = ST.T.L[p.job.pl].biz; return !!b && !!b.pub && p.job.role !== 'editor' && p.job.role !== 'reporter'; };
  ST.paperOpen = (l, day) => { ST.lotIs(l, 'paper'); l.n = 'The Ledger'; l.b = day; ST.kset(l, 'biz').biz = ST.shape('B', { pub: 1, cap: D.PUB.paper.roles.length, staff: [], open: day }); ST.placesChanged(); return l; };
  // For a town that has none: an empty lot on Main St picked by a hash, else the library's back room, else an empty lot
  // somewhere in town. No dice.
  const paperPlace = (T) => {
    if (ST.paperLot(T)) return;
    const lots = (z) => T.L.filter((l) => l.k === 'lot' && !l.ruin && !l.hold && !l.hh.length && (z ? l.z === z : l.z === 'res' || l.z === 'new')), one = (a) => a[Math.floor(ST.hashK(T.seed, 'paper') * a.length)];
    const m = lots('main'), lib = T.L.find((l) => l.k === 'library' && l.biz && !l.biz.closed);
    if (m.length) ST.paperOpen(one(m), T.day);
    else if (lib) { ST.kset(lib, 'ppr').ppr = 1; lib.biz.cap += D.PUB.paper.roles.length; if (T === ST.T) ST.placesChanged(); }
    else { const r = lots(''); if (r.length) ST.paperOpen(one(r), T.day); }
  };
  const holder = (T) => { const l = ST.paperLot(T); if (l) for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p.job && p.job.role === 'editor') return p; } return null; };
  ST.editor = (T0) => { const T = T0 || ST.T, p = T.ed && T.ed.id >= 0 ? T.P[T.ed.id] : null; return p && p.job && p.job.role === 'editor' ? p : null; };
  // Who the editor can't stand: the three liked least, under -12.
  const foes = (T, p) => { const a = []; for (const k in p.r) { const q = T.P[+k], v = p.r[k][0]; if (v < -12 && q && here(q) && !q.aw && age(q) >= 18) a.push([v, q.id]); } a.sort((x, y) => x[0] - y[0] || x[1] - y[1]); return a.slice(0, 3).map((x) => x[1]); };
  const GONEK = { retired: 1, death: 1, left: 1, fired: 1, laidoff: 1, jailed: 1, movedaway: 1, diedaway: 1, promoted: 1, arrest: 1 };
  const edSync = (T, C) => {
    const o = T.ed, p = holder(T), id = p ? p.id : -1;
    if (id === o.id) return p;
    if (o.id >= 0) { o.last = o.id; o.gone = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 45; i--) if (GONEK[T.E[i].k] && T.E[i].w.indexOf(o.last) >= 0) { o.gone = X.hold(T.E[i].i); break; } }
    o.id = id; o.since = C.day; o.gap = id >= 0 ? 0 : C.day; o.asked = 0;
    if (p) { o.bias = {}; o.fued = foes(T, p); }
    return p;
  };
  // The next editor (hiring(), sim3.js): somebody in the last one's family, asked once; else a newcomer, looked for five
  // months; else whoever in town will do it. True when there is nothing more to do this month.
  ST.paperHire = (pl) => {
    const T = ST.T, C = ST.C, o = T.ed; if (!o) return false; edSync(T, C);
    const was = o.last >= 0 ? P(o.last) : null; if (!was) return false; if (!o.gap) o.gap = C.day;
    if (!o.asked) {
      o.asked = 1; let best = null, bv = 0;
      for (let i = 0; i < T.live.length; i++) {
        const p = P(T.live[i]), a = age(p); if (p === was || a < 20 || a > 60 || !here(p) || p.aw || p.jail || p.ill || p.low || p.st === 'retired' || !ST.kin(p, was) || (p.job && (p.job.role === 'owner' || p.job.role === 'editor' || D.COLLEGE[p.job.role])) || ST.cutFrom(p, pl)) continue;
        const v = 20 + p.t[TR.wit] / 2 + ST.aff(was, p) / 3 + (p.edu === 2 ? 15 : 0) - p.drink * 15 + rnd() * 20; if (v > bv) { bv = v; best = p; }
      }
      if (best && ch(0.75)) {
        ST.hire(best, pl, 'editor', o.gone);
        ev('hired', [best.id], { m: 2, p: pl.i, c: [o.gone], x: { role: 'editor', mo: 0, kin: was.id }, f: 2 }); edSync(T, C); return true;
      }
    }
    if (C.day - o.gap < 150) { T.need[pl.i] = 'editor'; return true; }
    return false;
  };

  // ---------- editorials ----------
  // At most three on one question, four months apart. The side is the editor's own stance, how they feel about whoever
  // brought it, and the mayor they can't stand; once taken it stays. It moves an undecided seat by 5 (ST.edLean, meeting()).
  const edSide = (T, p, is) => {
    let v = ST.stance(p, is.k); const by = is.by != null ? P(is.by) : null, my = T.council.mayor >= 0 ? P(T.council.mayor) : null;
    if (by && by !== p) v += ST.aff(p, by) * 0.3;
    if (my && T.ed.fued.indexOf(my.id) >= 0) v += ST.stance(my, is.k) > 0 ? -12 : 12;
    return v > 6 ? 1 : v < -6 ? -1 : 0;
  };
  function editorial(T, C, p) {
    const is = T.council.issues.find((i) => (i.edn || 0) < 3 && !(i.edd > C.day - 120)); if (!is || !ch(ST.THIN.editorial[ST.coarse ? 0 : 1])) return;
    const o = T.ed, s = o.bias[is.k] || edSide(T, p, is); if (!s) return;
    const n = (is.edn || 0) + 1, x = { k: is.k, sd: s, n: n, v: Math.floor(C.y / 3) % 2 }; if (is.at) x.at = is.at; if (is.who != null) { x.who = is.who; x.hk = is.hk; }
    const my = T.council.mayor; if (o.fued.indexOf(my) >= 0) x.foe = my;
    const e = ev('editorial', [p.id], { m: ST.coarse ? 1 : 2, p: ST.paperLot(T).i, h: 7, c: [is.ev, is.last, is.ede], x: x, nm: 1 });
    if (ST.coarse) T.ei[e].keep = C.day + 800; // (in the past kept only as long as a vote or an election may name it)
    o.bias[is.k] = s; is.edn = n; is.edd = C.day; is.ede = e; is.eds = s;
    o.run.push([e, is.k, s, C.day]); if (o.run.length > 3) o.run.shift();
    // Those who feel strongly the other way hold it against the editor.
    T.council.seats.forEach((id) => { const q = P(id); if (q !== p && ST.stance(q, is.k) * s < -25) ST.bump1(q, p, -4, -2); });
  }
  ST.edLean = (is, s0) => (is.eds && s0 > -15 && s0 < 15 && okE(ST.T, is.ede) ? is.eds * 5 : 0);
  // Whom the editorials of the last two years favor in a council race: race.ed { id: 1 or -1 }, by what each promised or
  // how each voted, and against a mayor the editor can't stand. It counts for 3 a voter (X.voteScore).
  ST.edRace = (race) => {
    const T = ST.T, o = T.ed; if (!o || !ST.editor(T)) return; const run = o.run.filter((r) => r[3] > ST.C.day - 800 && okE(T, r[0])); if (!run.length) return;
    const out = {}; let any = 0;
    race.c.concat(race.m).forEach((id) => {
      if (out[id] != null || id === o.id) return; let v = 0; const pr = race.prom && race.prom[id];
      run.forEach((r) => { if (pr && pr[0] === r[1]) v += pr[1] * r[2] * 2; const l = T.ei[T.council.last[r[1]]]; if (l && l.x.ay) { if (l.x.ay.indexOf(id) >= 0) v += r[2]; else if (l.x.nay.indexOf(id) >= 0) v -= r[2]; } });
      if (o.fued.indexOf(id) >= 0) v -= 1;
      if (v) { out[id] = v > 0 ? 1 : -1; any = 1; }
    });
    if (any) race.ed = out;
  };
  // The editorial behind a race (by a quarter of the votes or less) the Ledger's side won, or -1.
  ST.edWon = (ed, w, l, gap) => { const T = ST.T, o = T.ed; if (gap > 0.25 || (ed[w.id] || 0) <= (ed[l.id] || 0)) return -1; for (let i = o.run.length - 1; i >= 0; i--) if (okE(T, o.run[i][0])) return X.hold(o.run[i][0]); return -1; };

  // ---------- easy on family, hard on the ones they never liked ----------
  // e.x.soft: 1, bad news about the editor's own family, given less room in the paper; -1, about somebody the editor can't
  // stand, given more (W.paperNews). In play only: nobody reads the past's papers day by day.
  const SOFTK = { arrest: 1, dui: 1, charged: 1, guilty: 1, embezzle: 1, jailed: 1, fight: 1, killing: 1, crash: 1, evicted: 1, foreclosed: 1, outburst: 1, fired: 1, divorce: 1, walkedoff: 1, dogbite: 1, confessed: 1, closed: 1 };
  ST.hook('ev', (e) => {
    if (ST.coarse || !SOFTK[e.k] || !e.w.length) return; const T = ST.T, p = ST.editor(T); if (!p) return;
    const q = P(e.w[0]); if (!q) return;
    if (q === p || ST.kin(p, q)) (e.x || (e.x = {})).soft = 1;
    else if (T.ed.fued.indexOf(q.id) >= 0) { (e.x || (e.x = {})).soft = -1; if (!q.d) ST.bump1(q, p, -5, -3); }
  });

  // ---------- letters ----------
  // A few people with a temper or fixed ways are looked at each month: an answer to an editorial, a question before the
  // council or one just decided the other way, or a grudge over something everybody saw. The editor prints it (x.pr 1) or
  // it stays in a drawer (x.pr 0, x.s 1: only you know).
  const GRUDGEK = { promoted: 1, vote: 1, millfight: 1, evicted: 1, dogbite: 1, barking: 1, henskilled: 1, tabcalled: 1, rooster: 1, truckclip: 1, crossed: 1, plowedlast: 1, farmsold: 1 };
  const lettered = (T, C, w, c, x, l) => { const e = ev('lettered', w, { m: 1, h: 7, p: l.i, c: c, x: x }); if (!ST.coarse) T.ei[e].keep = C.day + 150; return e; };
  function letters(T, C, ed, l) {
    // (S10+S11 review: in play nearly nobody wrote in, so more people are looked at; and the same hand, or the same question
    // from one house, does not fill the page twice running.)
    const pl = !ST.coarse, wr = T.ed.wr || (T.ed.wr = []), lastQ = wr.length ? wr[wr.length - 1][2] : '';
    if (!ch(pl ? 0.8 : 0.6)) return; let best = null, bv = 0; const dec = [];
    const wrote = (p, k) => wr.some((x) => (x[0] === p.id && x[3] > C.day - 330) || (k && x[2] === k && x[1] === p.hh && x[3] > C.day - 1100));
    for (const k in T.council.last) { const v = T.ei[T.council.last[k]]; if (v && v.d > C.day - 120 && !T.council.issues.some((x) => x.k === k && okE(T, x.ede) && x.edd > v.d)) dec.push(v); } // (what was decided lately)
    for (let i = 0; i < (pl ? 45 : 12); i++) {
      const p = P(T.live[ri(T.live.length)]); if (p === ed || age(p) < 18 || !here(p) || p.aw || p.jail || p.ill || p.low || (p.t[TR.temper] < 58 && p.t[TR.trad] < (pl ? 56 : 62)) || wrote(p, '')) continue;
      for (let n = 0; n < T.council.issues.length; n++) {
        const is = T.council.issues[n], s = ST.stance(p, is.k); if (Math.abs(s) < (pl ? 16 : 22) || wrote(p, is.k)) continue;
        const re = is.eds && is.eds * s < 0 && is.edd > C.day - 100 && okE(T, is.ede), c = re ? is.ede : okE(T, is.last) ? is.last : is.ev; if (!okE(T, c)) continue;
        const v = Math.abs(s) + (re ? 25 : 0) + p.t[TR.temper] / 4 - (is.k === lastQ ? 60 : 0); if (v > bv) { bv = v; best = { p: p, w: [p.id], c: [c, is.ev], x: { t: re ? 'reply' : 'issue', k: is.k, sd: s > 0 ? 1 : -1 } }; if (is.at) best.x.at = is.at; if (is.who != null) { best.x.who = is.who; best.x.hk = is.hk; } }
      }
      dec.forEach((g) => {
        const s = ST.stance(p, g.x.k), v = Math.abs(s) + 10 + p.t[TR.temper] / 4 - (g.x.k === lastQ ? 60 : 0); if (Math.abs(s) < (pl ? 16 : 22) || wrote(p, g.x.k) || (s > 0) === !!g.x.pass || v <= bv) return; // (only whoever lost it writes)
        bv = v; best = { p: p, w: [p.id], c: [g.i], x: { t: 'vote', k: g.x.k, sd: s > 0 ? 1 : -1 } }; if (g.x.at) best.x.at = g.x.at; if (g.x.who != null) { best.x.who = g.x.who; best.x.hk = g.x.hk; }
      });
      if (p.t[TR.temper] < (pl ? 58 : 66)) continue;
      for (const k in p.why) {
        if (k.slice(0, 6) !== 'grudge') continue; const g = T.ei[p.why[k]], q = P(+k.slice(6)); if (!g || !GRUDGEK[g.k] || g.d < C.day - (pl ? 900 : 400) || !q || q === ed || q.d || !here(q) || q.aw || age(q) < 18) continue;
        const v = 40 + p.t[TR.temper] / 3 + ri(20); if (v > bv) { bv = v; best = { p: p, w: [p.id, q.id], q: q, c: [g.i], x: { t: 'grudge', k: g.k } }; }
      }
    }
    if (!best) return;
    // Left in the drawer when the editor can't stand the writer, or it is about the editor's own family, or a thin-skinned
    // editor is told off.
    const no = T.ed.fued.indexOf(best.p.id) >= 0 || (best.q && ST.kin(ed, best.q)) || (best.x.t === 'reply' && ed.t[TR.temper] > 55 && ST.aff(ed, best.p) < 15);
    wr.push([best.p.id, best.p.hh, best.x.t === 'grudge' ? '' : best.x.k, C.day]); if (wr.length > 12) wr.shift();
    best.x.pr = no ? 0 : 1; if (no) best.x.s = 1; lettered(T, C, best.w, best.c, best.x, l);
    if (no) ST.bump1(best.p, ed, -6, -4); else if (best.q) ST.bump(best.q, best.p, -5, -3);
  }
  ST.TODO.wxletter = (t) => { const T = ST.T, C = ST.C, p = P(t.p), l = ST.paperLot(T); if (!p || !here(p) || p.aw || p.jail || !l || !okE(T, t.ev)) return; lettered(T, C, [p.id], [t.ev], { t: 'wx', y: t.y, pr: 1 }, l); };
  // The street the plow reached last again: its hothead has a word about it.
  ST.hook('ev', (e) => { if (e.k === 'plowedlast' && ST.T.ed && e.w.length > 1) ST.todo(e.d + 3, 'plowletter', { p: e.w[0], ev: e.i }); });
  ST.TODO.plowletter = (t) => { const T = ST.T, C = ST.C, p = P(t.p), l = ST.paperLot(T), ed = ST.editor(T); if (!p || !ed || p === ed || !here(p) || p.aw || !l || !okE(T, t.ev)) return; const g = T.ei[t.ev], no = T.ed.fued.indexOf(p.id) >= 0, x = { t: 'plow', st: g.x.st, pr: no ? 0 : 1 }; if (no) x.s = 1; lettered(T, C, [p.id, g.w[1]], [t.ev], x, l); };

  // ---------- a false story in print, and the correction ----------
  // Only talk about money, a theft or a fire, only between grown-ups, never what goes on in a house, a bed or a sickroom.
  const PRINTK = { theft: 1, arson: 1, windfall: 1 };
  function printFalse(T, C, ed, l) {
    if (!ed.kn || !ed.kn.length || T.ed.pr.length >= 3) return;
    for (let i = ed.kn.length - 1; i >= 0; i--) {
      const r = T.R[ed.kn[i]]; if (!r || r.dead || r.old || !PRINTK[r.k] || (r.cf && r.cf[ed.id] >= 0) || (r.jb && r.jb[ed.id] != null) || C.day - r.born > 400) continue;
      const vn = r.kn[ed.id], v = r.v[vn]; if (!v || v.tw !== 2 || v.dead || ST.stanceOf(ed, r) !== 'believes' || !okE(T, r.ev) || r.ab.indexOf(ed.id) >= 0) continue;
      const q = P(v.w.find((id) => r.ab.indexOf(id) < 0)); if (!q || q === ed || q.d || !here(q) || q.aw || age(q) < 18 || ST.kin(ed, q) || r.ab.some((id) => age(P(id)) < 18) || T.ed.pr.some((x) => x[1] === r.i) || !ch(0.4)) continue;
      ST.printStory(r, vn, q); return;
    }
  }
  ST.printStory = (r, vn, q) => {
    const T = ST.T, C = ST.C, ed = ST.editor(T), l = ST.paperLot(T); if (!ed || !l) return -1;
    const e = X.hold(ev('printed', [q.id, ed.id], { m: 2, h: 7, p: l.i, c: [r.ev], x: { r: r.i, k: r.k }, f: -1 }));
    // Eight or so more read it at breakfast and believe what they read.
    for (let i = 0, n = 0; i < 24 && n < 8; i++) { const o = P(T.live[ri(T.live.length)]); if (o === q || o === ed || age(o) < 18 || !here(o) || o.aw || r.kn[o.id] != null || r.ab.indexOf(o.id) >= 0 || (o.sp >= 0 && r.ab.indexOf(o.sp) >= 0)) continue; ST.learn(o, r, vn, ed); n++; }
    T.ed.pr.push([e, r.i, vn]); ST.todo(C.day + 6 + ri(12), 'correct', { ev: e, r: r.i, vn: vn, q: q.id }); return e;
  };
  // The one it named walks in with the truth. Everyone who believed it was taken in (p.fool, ST.fooled), once: if talk had
  // already shown it false ('slander'), that counted them.
  ST.TODO.correct = (t) => {
    const T = ST.T, C = ST.C, r = T.R[t.r], q = P(t.q), ed = ST.editor(T), l = ST.paperLot(T); T.ed.pr = T.ed.pr.filter((x) => x[0] !== t.ev);
    if (!r || !r.v[t.vn] || !okE(T, t.ev) || !q || q.d || !ed || !l) return;
    const v = r.v[t.vn]; let sl = -1; if (v.dead) { for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= r.born; i--) if (T.E[i].k === 'slander' && T.E[i].x.r === r.i && T.E[i].w[0] === q.id) { sl = T.E[i].i; break; } }
    else { v.dead = 1; ST.fooled(r, t.vn); const sev = ST.SEV[r.k] || 5; for (const k in r.kn) if (r.kn[k] === t.vn) { const o = P(+k); if (o && !o.d && o !== q) ST.bump1(o, q, sev * 0.7, 4); } }
    q.rep = clamp(q.rep + 6, -100, 100); ed.rep = clamp(ed.rep - 4, -100, 100); ST.bump1(q, ed, -12, -10);
    ev('correction', [ed.id, q.id], { m: 2, h: 7, p: l.i, c: [t.ev, sl], x: { r: r.i, k: r.k } });
  };

  ST.hook('month', (C) => {
    const T = ST.T, o = T.ed; if (!o) return;
    if (C.m === 0) paperPlace(T); // (the building went: it opens again somewhere)
    const p = edSync(T, C), l = p ? ST.paperLot(T) : null; if (!p) return;
    if (C.m === 0) o.fued = foes(T, p); else if (o.fued.length) o.fued = o.fued.filter((id) => { const q = P(id); return !q.d && here(q) && !q.aw; });
    ST.todo(C.day + 1 + hn(26, 0, C.day, 'edweek'), 'edmonth', {}); // (a day of its own, S11-C: on the 1st they piled on January 1)
  });
  ST.TODO.edmonth = () => { const T = ST.T, C = ST.C, p = T.ed ? edSync(T, C) : null, l = p ? ST.paperLot(T) : null; if (!p || !l || p.out || p.ill || p.jail) return; editorial(T, C, p); letters(T, C, p, l); printFalse(T, C, p, l); };

  // ---------- S11-C, R81: photographs that hang on walls ----------
  // T.ph, at most 200, oldest first: { ev, d: the day it shows, who: up to 10 people in it, pl, by: who took it (-1
  // somebody), at: where it hangs now, 'h<household>', 'l<lot>' or '' (a drawer) } and lost: the fire it burned in. Where a
  // photo hangs is kept on the photo alone (ST.photosAt reads a wall), so a wall and the pile can never disagree. A photo of
  // something small keeps that event (keep 2: for the photo alone; anything citing it makes it 1). No dice, and never a
  // look at who is followed: the hours, the choice of what gets a picture and who took it come from hashes.
  const PHMAX = 200, WALLMAX = 6, PHK = { wedding: 1, graduated: 1, title: 1, gtitle: 1, homecoming: 1, bday: 1, wedanniv: 1, visit: 1 }, TEAMPH = { title: 1, gtitle: 1, homecoming: 1 };
  const hn = (n, a, b, k) => Math.floor(ST.hashK(ST.T.seed, a, b, k) * n);
  const phAge = (o) => (ST.C.day - o.d) / 365.25, phVal = (o) => { const e = ST.T.ei[o.ev]; return (e ? e.m : 0) * 10 + phKeep(o, e) - phAge(o) / 3; };
  // What a picture means beyond its day (S10+S11 review: two in three were gone within ten years, and the pile was mostly
  // Christmas visits): the wedding of two still married most, then any wedding with one of them living, then the teams.
  const phKeep = (o, e) => { if (!e) return 0; if (TEAMPH[e.k]) return 30; if (e.k === 'visit') return -14; if (e.k !== 'wedding') return 0; const a = P(e.w[0]), b = P(e.w[1]); return !a || !b || (a.d && b.d) ? 0 : !a.d && !b.d && a.sp === b.id ? 60 : 25; };
  // Two of Christmas are plenty for one house: the older one goes when a third comes.
  const phVisits = (T, at) => { const v = at ? ST.photosAt(T, at).filter((x) => T.ei[x.ev] && T.ei[x.ev].k === 'visit') : []; if (v.length > 2) phOut(T, T.ph.indexOf(v[0])); };
  ST.photosAt = (T, at) => { const out = [], a = T.ph; if (a && at) for (let i = 0; i < a.length; i++) if (a[i].at === at) out.push(a[i]); return out; };
  ST.photoOf = (T, ev) => { const a = T.ph; if (a) for (let i = a.length - 1; i >= 0; i--) if (a[i].ev === ev) return a[i]; return null; };
  // A wall holds six. The one that means least comes down: at home a wedding of theirs last, elsewhere by size and age.
  const hang = (T, o, at) => {
    o.at = at; if (!at) return; const w = ST.photosAt(T, at); if (w.length <= WALLMAX) return;
    const h = at[0] === 'h' ? T.H[+at.slice(1)] : null, v = (x) => (x === o ? 6 : 0) + (h && T.ei[x.ev] && T.ei[x.ev].k === 'wedding' && h.m.indexOf(x.who[0]) >= 0 ? 100 : 0) + phVal(x);
    let lo = w[0]; for (let i = 1; i < w.length; i++) if (v(w[i]) < v(lo)) lo = w[i];
    lo.at = '';
  };
  // Every photo on one wall goes to another (or into a drawer): a household joining another, an estate, a shop shutting.
  ST.photosMove = (from, to) => { const T = ST.T; if (!T.ph) return 0; const w = ST.photosAt(T, from); for (let i = 0; i < w.length; i++) w[i].at = ''; if (to) for (let i = 0; i < w.length; i++) hang(T, w[i], to); return w.length; };
  // A fire or the tornado takes what was on the walls.
  ST.photosLost = (at, e) => { const T = ST.T; if (!T.ph) return; ST.photosAt(T, at).forEach((o) => { o.at = ''; o.lost = e; X.hold(e); }); };
  const phDrop = (T) => { let k = 0; for (let i = 1; i < T.ph.length; i++) if (phVal(T.ph[i]) < phVal(T.ph[k])) k = i; phOut(T, k); };
  const phOut = (T, k) => { const e = T.ei[T.ph[k].ev]; T.ph.splice(k, 1); if (e && e.m === 1 && e.keep === 2) e.keep = 0; };
  // Whoever took it: the guest who paints best (an eye for it), fond of one of them; for a team or a class, anybody in town.
  const phBy = (T, e, who, open) => {
    let b = -1, bv = 0;
    for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]), s = p.hb ? p.hb.paint : 0; if (!(s >= 10) || who.indexOf(p.id) >= 0 || p.aw || p.jail || p.b > e.d - 5000) continue; if (!open && !who.slice(0, 2).some((id) => P(id) && ST.aff(p, P(id)) > 20)) continue; const v = s + hn(20, p.id, e.d, 'eye'); if (v > bv) { bv = v; b = p.id; } }
    return b;
  };
  // Who is in it: at a wedding the two of them, their parents, brothers and sisters and children; else whoever the day names.
  const phWho = (T, e) => {
    const out = [], add = (id) => { const p = id >= 0 ? P(id) : null; if (p && out.length < 10 && out.indexOf(id) < 0 && p.b <= e.d && (!p.d || p.d >= e.d) && (!p.aw || p.aw > e.d || e.w.indexOf(id) >= 0)) out.push(id); };
    e.w.forEach(add);
    if (e.k === 'wedding') { e.w.slice(0, 2).forEach((id) => P(id).pa.forEach(add)); e.w.slice(0, 2).forEach((id) => { P(id).kids.forEach(add); ST.sibs(P(id)).forEach(add); }); }
    if (e.k === 'visit') { const h = HH(P(e.w[1])); if (h) h.m.forEach(add); }
    return out;
  };
  ST.hook('ev', (e) => {
    const T = ST.T; if (!T.ph) return;
    if (PHK[e.k]) {
      if (!e.w.length || (e.k === 'bday' && e.x.n < 80) || (e.k === 'wedanniv' && e.x.n < 50) || (e.k === 'visit' && hn(3, e.w[0], e.d, 'pic'))) return;
      if (e.m === 1 && !e.keep) e.keep = 2;
      ST.todo(e.d + 1 + hn(ST.year(e.d) >= 2005 ? 4 : 16, e.w[0], e.d, 'print'), 'photo', { ev: e.i });
    } else if (e.k === 'tookover' || e.k === 'handover' || e.k === 'closed' || e.k === 'chainbuy') { if (e.p >= 0 && ST.photosAt(T, 'l' + e.p).length) ST.todo(e.d + 6 + hn(25, e.p, e.d, 'down'), 'photodown', { ev: e.i, l: e.p }); }
    else if (e.k === 'divorce') for (let i = 0; i < T.ph.length; i++) { const o = T.ph[i]; if (o.at && o.who[0] >= 0 && e.w.indexOf(o.who[0]) >= 0 && e.w.indexOf(o.who[1]) >= 0 && T.ei[o.ev] && (T.ei[o.ev].k === 'wedding' || T.ei[o.ev].k === 'wedanniv')) o.at = ''; }
  });
  // The pictures come back from the drugstore (the same week, once phones take them), and one goes up.
  ST.TODO.photo = (t) => {
    const T = ST.T, C = ST.C, e = T.ei[t.ev]; if (!e || !T.ph || ST.photoOf(T, e.i)) return;
    const team = TEAMPH[e.k] || e.k === 'graduated', who = phWho(T, e); if (!who.length) return;
    let at = '';
    if (team) {
      // The team goes up where it ate afterwards, if whoever runs the diner played or is fond of one of the families; else at school.
      const din = TEAMPH[e.k] ? T.L.find((l) => l.k === 'diner' && l.biz && !l.biz.closed && l.own >= 0) : null, o = din ? P(din.own) : null, sch = ST.firstLot('school');
      const fond = o && (who.some((id) => id === o.id || ST.aff(o, P(id)) > 20 || P(id).pa.some((q) => q >= 0 && (q === o.id || ST.aff(o, P(q)) > 20))) || T.ph.some((x) => x.who.indexOf(o.id) >= 0 && T.ei[x.ev] && TEAMPH[T.ei[x.ev].k]));
      at = fond ? 'l' + din.i : sch ? 'l' + sch.i : '';
    } else { const p = P(e.k === 'visit' ? e.w[1] : e.w[0]), q = e.w.length > 1 && e.k !== 'visit' && e.k !== 'bday' ? P(e.w[1]) : null, h = here(p) && HH(p) ? HH(p) : q && here(q) ? HH(q) : null; at = h ? 'h' + h.i : ''; }
    const o = { ev: e.i, d: e.d, who: who, pl: e.p != null && e.p >= 0 ? e.p : e.k === 'visit' && HH(P(e.w[1])) ? HH(P(e.w[1])).pl : -1, by: phBy(T, e, who, team), at: '' };
    T.ph.push(o); hang(T, o, at); if (e.k === 'visit') phVisits(T, at); if (T.ph.length > PHMAX) phDrop(T);
    if (ST.coarse || !T.ph.length || T.ph[T.ph.length - 1] !== o) return;
    const k = e.keep; ev('photo', who.filter((id) => !P(id).d).slice(0, 2).concat(o.by >= 0 ? [o.by] : []), { m: 1, h: 17, p: at[0] === 'l' ? +at.slice(1) : at ? T.H[+at.slice(1)].pl : -1, c: [e.i], x: { ph: e.i, by: o.by, at: at ? at[0] : '' }, f: 1 }); if (e.m === 1 && k === 2) e.keep = 2;
  };
  // A place changes hands or shuts: a chain takes the old pictures down, and so does a new owner with little feeling for
  // old things. The regulars don't forget it, and whoever in the picture was fondest of the place asks for it.
  ST.TODO.photodown = (t) => {
    const T = ST.T, C = ST.C, l = T.L[t.l], e = T.ei[t.ev]; if (!l || !e || !T.ph) return;
    const w = ST.photosAt(T, 'l' + l.i); if (!w.length) return;
    const cl = e.k === 'closed', co = e.k === 'chainbuy', nw = e.k === 'tookover' || e.k === 'handover' ? P(e.w[0]) : null, old = cl || co ? (e.w.length ? P(e.w[0]) : null) : P(e.w[1]);
    if (cl && l.biz && !l.biz.closed && l.own >= 0 && l.k === 'school') return;
    if (nw && nw.t[TR.trad] >= (e.x.how === 'bought' ? 50 : 25)) return; // (they stay up)
    let best = null, bv = -1e9, bo = null;
    w.forEach((o) => o.who.forEach((id) => { const p = P(id); if (!p || !here(p) || p.aw || p.jail || age(p) < 16 || !HH(p) || (nw && p.id === nw.id)) return; const v = (p.rt && p.rt.some((r) => r[0] === l.i) ? 60 : 0) + (old && old !== p ? ST.aff(p, old) : 0) + phVal(o) * 2 + hn(10, id, l.i, 'ask'); if (v > bv) { bv = v; best = p; bo = o; } }));
    const home = old && here(old) && HH(old) ? 'h' + HH(old).i : '';
    w.forEach((o) => { if (o !== bo) { o.at = ''; if (home) hang(T, o, home); } }); if (bo) hang(T, bo, 'h' + HH(best).i);
    let mad = 0; if (nw) for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]); if (p !== nw && p.rt && p.rt.some((r) => r[0] === l.i)) { ST.bump1(p, nw, -5, 0); mad++; } }
    const top = bo || w.reduce((a, b) => (phVal(b) > phVal(a) ? b : a)), x = { ph: top.ev, n: w.length, mad: mad }; if (best) x.to = best.id; if (cl) x.cl = 1; if (co) x.co = 1;
    ev('photodown', (best ? [best.id] : []).concat(nw && !nw.d ? [nw.id] : old && !cl && !old.d && old !== best ? [old.id] : []), { m: 1, h: 16, p: l.i, c: [e.i, top.ev], x: x, f: best ? 1 : -1 });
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
    // (S10-B) What each house has by now, the streets that long have color, the county seat, the supercenter there before
    // the story began on this phone, and who was born at the hospital in Milford.
    if (!T.seat) {
      T.seat = newSeat(T, y); T.lost = []; const F = T.flags;
      if (!F.bbq) F.bbq = y > 1996 ? 2 : 0; if (y > 2013) F.mail = 1;
      T.H.forEach((h) => { if (!h.gone && h.m.length && h.tech == null) ST.kset(h, 'tech').tech = techNow(T, h); });
      if (T.sts) T.H.forEach((h) => { const s = !h.gone && h.pl >= 0 && h.tech & 2 ? T.sts[T.L[h.pl].st] : null; if (s && !s.tv) s.tv = 1; });
      T.P.forEach((p) => { if (!p.nat || p.bp) return; const v = ST.WY(ST.year(p.b)).hosp; if (v > 0 && (v >= 1 || ST.hashK(T.seed, p.id, 'hosp') < v)) p.bp = 1; });
    }
    // (S10-C) Nobody on the road yet, and whoever came here later than the first families is still a little from away.
    if (!T.pass) { T.pass = []; T.P.forEach((p) => { if (!p.d && !p.aw && !p.nat && !p.ox && p.arr > ST.dnum(T.founded, 3, 1) + 40 && p.arr > p.b + 300) p.ox = Math.max(0, Math.round(80 - (T.day - p.arr) / 365.25 * 6)); }); }
  };
  // (S10-D, Y9) The year's counters start now, from what is still on record of this year; the years behind it that still
  // have a leaving or a coming on record are counted from those and marked part: 1 (small moves may be long forgotten).
  const moveFill = (T) => {
    const bare = T.stats.filter((s) => !s.mi), now = T.yr && !T.yr.mi; if (!bare.length && !now) return;
    if (bare.some((s) => s.part === undefined) || now) {
      const by = {}; T.E.forEach((e) => { const n = ST.moveNum(e); if (!n || !e.x || !(e.x.why || e.k === 'roadstay')) return; const y = ST.year(e.d), b = by[y] || (by[y] = { mi: {}, mo: {} }), m = ST.MOVEIN[e.k] ? b.mi : b.mo, r = ST.moveOf(T, e, e.k === 'roadstay' ? 'road' : e.x.why); m[r] = (m[r] || 0) + n; });
      bare.forEach((s) => { const b = by[s.y]; if (b) { s.mi = b.mi; s.mo = b.mo; s.part = 1; } else s.part = 0; });
      if (now) { const b = by[ST.year(T.day)] || { mi: {}, mo: {} }, y = T.yr; T.yr = { b: y.b, d: y.d, mar: y.mar, div: y.div, inn: y.inn, mi: b.mi, mo: b.mo }; }
    }
  };
  const init16 = X.init; X.init = (T) => { init16(T); T.wy = newWy(ST.year(T.day), 0, 0); T.wyH = {}; T.rec = { from: ST.year(T.day) }; T.stone = []; T.seat = newSeat(T, ST.year(T.day)); T.lost = []; T.pass = []; };
  const tidy16 = X.tidy; X.tidy = (T) => { tidy16(T); if ((T.v || 1) >= 16) { state16(T); moveFill(T); } };
  X.VSTEP[16] = (T) => { state16(T); moveFill(T); };
  // Data version 17 (S11-A, and S11-B's office for the Ledger): the wrecks on record put on their spots (nobody has named one yet), and every legend with no
  // teller written down yet. No dice; safe to run twice.
  const state17 = (T) => {
    if (!T.spots) { T.spots = {}; T.E.forEach((e) => { if (e.k === 'crash' && e.x && e.x.at) spotAdd(T, e); }); }
    if (T.lore) T.lore.forEach((l) => { if (!l.t) { l.t = []; l.wit = 0; l.q = ST.year(T.day); l.g = 0; } });
    if (T.council && !T.council.my) T.council.my = {};
    if (!T.ed) { ST.kset(T, 'ed').ed = newEd(); paperPlace(T); } // (S11-B) the Ledger's office; hiring finds the editor
    if (!T.ph) T.ph = []; // (S11-C) no pictures from before
    if (T.ed && !T.ed.wr) T.ed.wr = [];
  };
  const init17 = X.init; X.init = (T) => { init17(T); T.spots = {}; T.ed = newEd(); T.ph = []; if (T.council) T.council.my = {}; };
  const tidy17 = X.tidy; X.tidy = (T) => { tidy17(T); if ((T.v || 1) >= 17) state17(T); };
  X.VSTEP[17] = state17;
  X.VMAX = 17;

  (ST.simLoaded = ST.simLoaded || {}).sim12 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
