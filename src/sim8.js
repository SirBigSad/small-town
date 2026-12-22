// Small Town: working days and weather (PLAN-REAL S4). S4-A: weather people live through (R5; I22): a letter a day in
// the weather log, tomorrow decided a day early, snow days, ice storms and the power going out, heat waves, games and
// the parade moved off a bad day; nobody goes to work dying (I23); the plow's order, potholes and broken axles (D97).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, P = ST.P, here = ST.here, HH = ST.HH;
  const ri = ST.ri, ch = ST.ch, clamp = ST.clamp;
  const ev = (k, w, o) => ST.ev(k, w, o);
  const ageAt = (p, day) => (day - p.b) / 365.25;

  // ---------- The weather log (R5) ----------
  // One letter a day: '0' clear, 'r' rain, 't' storm, 's' snow with under 6 inches down in the spell, 'S' 6 inches or
  // more, 'h' a high over 95, 'c' a low below 0, 'i' freezing rain. Kept in T.wxl (the last 400 days) up to T.wxd; the
  // day after it is T.wxn, rolled a day early (sim3.js weather()).
  ST.wxChar = (w) => (!w || !w.k ? '0' : w.k === 'snow' ? ((w.sf || 0) >= 6 ? 'S' : 's') : w.k === 'ice' ? 'i' : w.k === 'storm' ? 't' : w.k === 'rain' ? 'r' : w.hi > 95 ? 'h' : w.lo < 0 ? 'c' : '0');
  // The letter for a day: a past day or today from the log, tomorrow from T.wxn; null for a day not known. Pure.
  ST.wxOn = (day, T0) => {
    const T = T0 || ST.T, l = T.wxl, d0 = T.wxd;
    if (d0 == null || !l) return T.wxn && T.wxn.d === day ? ST.wxChar(T.wxn) : null;
    if (day === d0 + 1) return T.wxn ? ST.wxChar(T.wxn) : null;
    const back = d0 - day; return back >= 0 && back < l.length ? l.charAt(l.length - 1 - back) : null;
  };
  // Days that keep people in: no park, no dog walk, no garden club, no Friday game (a storm, deep snow, ice, bitter cold
  // or the heat); a game moves (storm, deep snow, ice); the plow goes out and school closes (deep snow, ice).
  const BAD = ST.WXBAD = { t: 1, S: 1, i: 1, c: 1, h: 1 }, GAMEBAD = ST.WXGAME = { t: 1, S: 1, i: 1 }, SNOWK = ST.WXSNOW = { S: 1, i: 1 };
  ST.WXWORD = { 0: 'clear', r: 'rain', t: 'storms', s: 'snow', S: 'deep snow', h: 'hot', c: 'bitter cold', i: 'freezing rain' };
  const SUMMER = (c) => c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4);
  const schoolLot = (T) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'school' && !(l.biz && l.biz.closed)) return l; } return null; };
  // A school day with deep snow or ice: no school (T.flags.snowday is the day the town last had one). Pure.
  ST.snowDayOn = (day, T0) => {
    const T = T0 || ST.T, c = ST.ymd(day); if (c.dow === 0 || c.dow === 6 || SUMMER(c) || T.flags.schoolClosed) return false;
    return !!SNOWK[ST.wxOn(day, T)] && !!schoolLot(T);
  };
  // 16 inches or a blizzard: the mill, the church and the shops close (T.flags.shut; the last 12 such days in shuts).
  ST.shutDay = (day) => { const f = ST.T.flags; f.shut = day; const s = f.shuts || (f.shuts = []); if (s.indexOf(day) < 0) { s.push(day); if (s.length > 12) s.shift(); } };
  ST.shutOn = (day, T0) => { const s = (T0 || ST.T).flags.shuts; return !!s && s.indexOf(day) >= 0; };
  // The power out on a street that day (T.flags.out = { sts, from, until, ev }).
  ST.outOn = (st, day, T0) => { const o = (T0 || ST.T).flags.out; return !!o && day >= o.from && day <= o.until && o.sts.indexOf(st) >= 0; };
  // A day's weather for ST.whereIs, worked out once a day (sim5.js keeps it with the day's other lookups).
  ST.wxDay = (T, day) => {
    const c = ST.wxOn(day, T), o = T.flags.out;
    return { wx: c, bad: !!BAD[c], gbad: !!GAMEBAD[c], snow: !!SNOWK[c], sd: ST.snowDayOn(day, T), shut: ST.shutOn(day, T),
      out: o && day >= o.from && day <= o.until + 1 ? o : null, sat: satGame(T, day), plow: SNOWK[c] ? ST.plowOrder(T, day) : null };
  };
  // A Friday game put off by the weather is played the next day at one (and played anyway if that day is bad too).
  const inSeason = (c) => (c.m === 8 || c.m === 9) && c.dow === 5 && c.d > 3;
  const satGame = (T, day) => { const f = ST.ymd(day - 1); return f.dow === 5 && inSeason(f) && !!GAMEBAD[ST.wxOn(day - 1, T)] && !T.flags.schoolClosed; };
  ST.gameMoved = satGame;

  // ---------- The plow (D97) ----------
  // The driver is the road crew man (or woman) with the most years at the hall, worked out each time. On a snow or ice day
  // the plow starts at four: his mother's street, his own, the council members' streets, Main St, then the rest by length,
  // Creek Rd last. A street opens at the hour the plow is done with it; until then the people on it stay in.
  const COUNTY = 'the county road';
  ST.plowDriver = (T0) => {
    const T = T0 || ST.T; let best = null;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k !== 'hall' || !l.biz || l.biz.closed) continue; for (let n = 0; n < l.biz.staff.length; n++) { const q = T.P[l.biz.staff[n]]; if (q && q.job && q.job.role === 'road crew' && !q.d && !q.aw && (!best || q.job.since < best.job.since || (q.job.since === best.job.since && q.id < best.id))) best = q; } }
    return best;
  };
  const stOf = (T, p) => { const h = p && p.hh >= 0 ? T.H[p.hh] : null; return h && h.pl >= 0 && T.L[h.pl] ? T.L[h.pl].st : null; };
  ST.plowOrder = (T, day) => {
    const K = ST.K(T), kd = K.day || (K.day = {}), key = 'plow' + day; if (kd[key] !== undefined) return kd[key];
    const c = ST.wxOn(day, T); if (!SNOWK[c]) return (kd[key] = null);
    const n = {}, names = [];
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (!l.st || l.st === COUNTY) continue; if (n[l.st] == null) { n[l.st] = 0; names.push(l.st); } n[l.st]++; }
    const drv = ST.plowDriver(T), ord = [], put = (st) => { if (st && n[st] != null && ord.indexOf(st) < 0 && st !== 'Creek Rd') ord.push(st); };
    if (drv) { const mo = drv.pa.map((id) => (id >= 0 ? T.P[id] : null)).find((q) => q && q.sex === 'f' && here(q) && !q.d); put(stOf(T, mo)); put(stOf(T, drv)); }
    T.council.seats.forEach((id) => { const q = T.P[id]; if (q && here(q)) put(stOf(T, q)); });
    put('Main St');
    names.slice().sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1)).forEach(put);
    if (n['Creek Rd'] != null) ord.push('Creek Rd');
    const f = (c === 'i' ? 0.6 : 1) * (ST.shutOn(day, T) ? 1.5 : 1) * (drv ? 1 : 1.3);
    let t = 4; const by = {}, hr = [];
    for (let i = 0; i < ord.length; i++) { t += (0.2 + n[ord[i]] / 30) * f; by[ord[i]] = Math.min(18, Math.ceil(t)); hr.push([ord[i], by[ord[i]]]); }
    by[COUNTY] = 9; // the county's own plow
    return (kd[key] = { by: by, ord: hr, drv: drv ? drv.id : -1, f: f });
  };
  // The hour a street is open on a day (0 when no plow is needed).
  ST.plowAt = (st, day, T0) => { const T = T0 || ST.T, o = SNOWK[ST.wxOn(day, T)] ? ST.plowOrder(T, day) : null; return o && st && o.by[st] != null ? o.by[st] : 0; };

  // ---------- Who stays home (I23) ----------
  // Widowed this week, a new mother for two weeks (a father three days), deep in a low stretch (p.lw 2 or 3). The words
  // are whereIs's; ST.nowLine says them in full. (Someone seriously ill is home sick all day already, sim5.js.)
  ST.homeBound = (p, day, T0) => {
    const T = T0 || ST.T;
    if (p.wid != null && p.wid >= 0) { const s = T.P[p.wid]; if (s && s.d && day >= s.d && day - s.d < 7) return 'at home, just widowed'; }
    if (p.kids.length) { const k = T.P[p.kids[p.kids.length - 1]]; if (k && day >= k.b && day - k.b < (p.sex === 'f' ? 14 : 3)) return 'home with the new baby'; }
    if (p.lw >= 2) return 'keeping to the house';
    return null;
  };
  // Kin who live off the streets without power: the house p goes to for the night in an outage, or -1.
  ST.kinRefuge = (T, p, o) => {
    const look = (id) => { const q = id >= 0 ? T.P[id] : null; if (!q || q.d || q.aw || q.hh < 0 || q.hh === p.hh) return -1; const h = T.H[q.hh]; return h && h.pl >= 0 && o.sts.indexOf(T.L[h.pl].st) < 0 ? h.pl : -1; };
    const ids = p.pa.concat(p.kids, ST.sibs(p));
    for (let i = 0; i < ids.length; i++) { const pl = look(ids[i]); if (pl >= 0) return pl; }
    return -1;
  };

  // ---------- The day's weather events ----------
  const lastOf = (T, k, day) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= day; i--) if (T.E[i].k === k && T.E[i].d === day) return T.E[i].i; return -1; };
  const aloneOld = (T, sts) => {
    const out = [];
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]], h = HH(p); if (!h || h.m.length !== 1 || ageAt(p, ST.C.day) <= 75 || h.pl < 0) continue; if (!sts || sts.indexOf(T.L[h.pl].st) >= 0) out.push(p); }
    return out;
  };
  // A neighbour checks on someone old and alone (the blizzard's rule, S1-A): one who likes them well enough and is kind
  // rolls 0.6; failing that, a kind one they are on the outs with may still come, and that mends a good deal.
  const checkOn = (p, e, kind) => {
    const nb = ST.nbAdults(p), ok = nb.filter((o) => o.t[TR.kind] > 50 && ST.aff(o, p) > -20), out = nb.filter((o) => o.t[TR.kind] > 60 && ST.aff(o, p) <= -20);
    if (ok.length && ch(0.6)) { const o = ok[0]; ST.bump(p, o, 10, 8); if (kind === 'heater') { const h = ev('heater', [o.id, p.id], { m: 2, c: [e], h: 18 }); X.owe(o, p, h); } else if (!ST.coarse || ch(0.3)) ev('help', [o.id, p.id], { m: 1, c: [e], x: { k: kind } }); return o; }
    if (out.length && ch(0.3)) { const o = out[0]; ST.bump(p, o, 25, 15); if (kind === 'heater') { const h = ev('heater', [o.id, p.id], { m: 2, c: [e], h: 18, x: { feud: 1 } }); X.owe(o, p, h); } else ev('help', [o.id, p.id], { m: 1, c: [e], x: { k: kind } }); return o; }
    return null;
  };
  function outage(C, ice) {
    const T = ST.T, sts = [];
    T.L.forEach((l) => { if (l.st && l.st !== COUNTY && l.hh.length && sts.indexOf(l.st) < 0) sts.push(l.st); });
    if (!sts.length) return;
    const pick1 = sts.splice(ri(sts.length), 1)[0], two = sts.length && ch(0.4) ? sts.splice(ri(sts.length), 1)[0] : null, hit = two ? [pick1, two] : [pick1];
    const days = 1 + ri(3), e = ev('outage', [], { m: 3, c: [ice], h: 5, x: { sts: hit, n: days } });
    const o = T.flags.out = { sts: hit, from: C.day, until: C.day + days - 1, ev: e };
    let shel = 0, people = 0;
    T.H.forEach((h) => {
      if (h.gone || !h.m.length || h.pl < 0 || hit.indexOf(T.L[h.pl].st) < 0) return;
      h.m.forEach((id) => { const p = T.P[id]; if (!here(p)) return; people++; p.n[0] = clamp(p.n[0] - 10, 0, 100); p.n[4] = clamp(p.n[4] - 10, 0, 100); if (ST.kinRefuge(T, p, o) < 0) shel++; });
    });
    T.ei[e].x.p = people;
    const church = T.L.find((l) => l.k === 'church' && !(l.biz && l.biz.closed));
    if (shel && church) o.sh = ev('shelter', [], { m: 2, c: [e], p: church.i, h: 21, x: { n: shel } });
    aloneOld(T, hit).forEach((p) => { if (!checkOn(p, e, 'heater') && ch(0.12)) ST.die(p, 'the cold, alone in the house with the power out', [e]); });
  }
  function heatwave(C) {
    const T = ST.T, e = ev('heatwave', [], { m: 2, h: 15, x: { n: 3 } }), al = [];
    T.flags.heat = { from: C.day - 2, ev: e, al: al };
    aloneOld(T, null).forEach((p) => { if (!checkOn(p, e, 'heat')) al.push(p.id); });
  }
  // The street the plow reached last, three snow days in a winter: its most hot-headed grown-up holds it against the driver.
  function plowedLast(T, C, sd) {
    const o = ST.plowOrder(T, C.day); if (!o || !o.ord.length || o.drv < 0) return;
    const last = o.ord[o.ord.length - 1], wy = C.m >= 6 ? C.y : C.y - 1;
    const f = T.flags.plw && T.flags.plw.y === wy ? T.flags.plw : (T.flags.plw = { y: wy, n: {} });
    const n = f.n[last[0]] = (f.n[last[0]] || 0) + 1; if (n !== 3) return;
    const drv = T.P[o.drv]; let who = null;
    T.live.forEach((id) => { const p = T.P[id]; if (p === drv || ageAt(p, C.day) < 18 || stOf(T, p) !== last[0]) return; if (!who || p.t[TR.temper] > who.t[TR.temper] || (p.t[TR.temper] === who.t[TR.temper] && p.id < who.id)) who = p; });
    if (!who) return;
    ST.bump1(who, drv, -10, -6);
    // (In the town's past only the grudge is kept: the event would keep the snow day it cites, and that the ice storm.)
    if (!ST.coarse) ev('plowedlast', [who.id, drv.id], { m: 1, c: [sd], h: last[1], x: { st: last[0], hr: last[1] } });
  }
  ST.hook('day', (C) => {
    const T = ST.T, c = ST.wxOn(C.day, T); if (c == null) return;
    // An ice storm: the first day of freezing rain in a spell.
    if (c === 'i' && ST.wxOn(C.day - 1, T) !== 'i') T.flags.ice = ev('icestorm', [], { m: 1, h: 6 }); // (kept only when something cites it: a snow day or an outage)
    if (c === 'i' && (C.m === 11 || C.m <= 1) && !(T.flags.out && T.flags.out.until >= C.day) && ch(1 / 40 * (ST.TEST.outage || 1))) outage(C, T.flags.ice);
    if (T.flags.out && T.flags.out.until < C.day - 30) T.flags.out = null; // (kept a month after, so past days still read right)
    // A heat wave: the third day running over 95.
    if (c === 'h') {
      if (T.flags.heat) { const e = T.ei[T.flags.heat.ev]; if (e) e.x.n = C.day - T.flags.heat.from + 1; }
      else if (ST.wxOn(C.day - 1, T) === 'h' && ST.wxOn(C.day - 2, T) === 'h') heatwave(C);
    } else if (T.flags.heat) T.flags.heat = null;
    // A snow day: no school, and the plow goes out.
    if (ST.snowDayOn(C.day, T)) {
      // (In the town's past a snow day cites nothing: citing keeps an event, and every ice storm would stay on record.)
      const w = T.wx, bz = lastOf(T, 'blizzard', C.day), cs = ST.coarse ? [] : bz >= 0 ? [bz] : c === 'i' && T.flags.ice != null && T.ei[T.flags.ice] ? [T.flags.ice] : [];
      const sd = ev('snowday', [], { m: ST.coarse ? 1 : 2, h: 6, c: cs, x: { n: w.k === 'snow' ? w.sf : 0, i: c === 'i' ? 1 : 0 } });
      T.flags.snowday = C.day; T.flags.sdEv = sd;
      plowedLast(T, C, sd);
    }
  });
  // The heat on the old (R5): a heat wave weighs on everyone over 75 (more on one nobody checked on).
  const risk0 = X.risk;
  X.risk = (p) => { const m = risk0(p), h = ST.T.flags.heat; return h && ST.C && ageAt(p, ST.C.day) > 75 ? m * (h.al.indexOf(p.id) >= 0 ? 1.6 : 1.3) : m; };
  // What a sudden death of someone old in a heat wave cites (sim2.js).
  ST.heatCite = (p) => { const h = ST.T.flags.heat; return h && ageAt(p, ST.C.day) > 75 && ST.T.ei[h.ev] ? [h.ev] : []; };

  // ---------- Potholes and axles (D97) ----------
  // Every four lots along a street is a block; a block's wear is the street's plus a fixed offset (-10 to +10). In
  // February to April a block under 25 opens a pothole one month in six (T.sts[st].ph = [[block, day, event]]); it stays
  // until the street is repaved, or the crew patches it four months on. A truck on a street with a pothole breaks an axle
  // one month in ten.
  const blocks = (T, st) => { const a = []; for (let i = 0; i < T.L.length; i++) if (T.L[i].st === st) a.push(i); return a; };
  ST.hook('month', (C) => {
    const T = ST.T; if (!T.sts) return;
    for (const st in T.sts) {
      if (st === COUNTY) continue;
      const s = T.sts[st];
      if (s.ph && s.ph.length) { s.ph = s.ph.filter((x) => C.day - x[1] < 120); if (!s.ph.length) s.ph = null; else axle(T, C, st, s); }
      if (C.m < 1 || C.m > 3) continue;
      const lots = blocks(T, st);
      for (let b = 0; b * 4 < lots.length; b++) {
        if (s.ph && s.ph.some((x) => x[0] === b)) continue;
        if (s.cd + ST.hashK(T.seed, st, b, 'blk') * 20 - 10 >= 25 || !ch(1 / 6)) continue;
        const lot = lots.slice(b * 4, b * 4 + 4).map((i) => T.L[i]).find((l) => l.hh.length) || T.L[lots[b * 4]];
        const cause = s.ev != null && T.ei[s.ev] ? s.ev : lastOf2(T, 'budget'); if (cause < 0) continue;
        // (In the town's past a pothole is not held: sixty years of potholes and the budgets they cite would stay on
        // record for nothing. A broken axle cites it while it is there, else what wore the street.)
        const x = { st: st, b: b, ln: lot.hh.length && T.H[lot.hh[0]].m.length ? T.P[T.H[lot.hh[0]].m[0]].ln : '' };
        const e = ev('pothole', [], { m: 1, p: lot.i, c: [cause], x: x });
        (s.ph || (s.ph = [])).push([b, C.day, ST.coarse ? e : X.hold(e), cause]);
      }
    }
  });
  const lastOf2 = (T, k) => { for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === k) return T.E[i].i; return -1; };
  // (One roll a month for each street with a pothole open, on the 1st, before the month's new ones: a truck on it, picked by a
  // hash of the month, breaks an axle one month in ten.)
  const axle = (T, C, st, s) => {
    const hs = []; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone && h.truck && h.pl >= 0 && T.L[h.pl].st === st && h.m.length) hs.push(h); }
    if (!hs.length || !ch(0.1)) return;
    const h = hs[Math.floor(ST.hashK(T.seed, st, C.y * 12 + C.m, 'axle') * hs.length)];
    const ad = ST.adults(h).filter((p) => ST.drives(p)); if (!ad.length) return;
    const ph = s.ph[s.ph.length - 1], cite = T.ei[ph[2]] ? ph[2] : T.ei[ph[3]] ? ph[3] : -1; if (cite < 0) return;
    const p = ad[0], cost = 300 + ri(5) * 100, g = T.L.find((l) => l.k === 'garage' && l.biz && !l.biz.closed);
    ST.mv('h', h, 'out', null, cost, 'axle');
    if (g) ST.mv('in', null, 'b', g, cost * 0.7, 'axle');
    h.truck.c = Math.max(0, h.truck.c - 8);
    ev('axle', [p.id], { m: ST.coarse ? 1 : 2, c: [cite], x: { st: st, amt: cost } });
  };

  // ---------- New towns and old saves ----------
  const init0 = X.init;
  X.init = (T) => { init0(T); T.wxl = ''; };
  // Data version 10 (S4): the weather log starts with today, and tomorrow is today's weather again (no dice).
  X.VSTEP[10] = (T) => {
    if (T.wxl == null) { T.wxl = T.wx && T.wx.k ? ST.wxChar(T.wx) : ''; T.wxd = T.day; }
    if (!T.wxn && T.wx) T.wxn = { a: (T.wx.a || 0) * 0.7, hi: T.wx.hi, lo: T.wx.lo, wet: T.wx.wet || 0, k: T.wx.k || 'clear', snow: T.wx.snow || 0, sf: T.wx.sf || 0, d: T.day + 1 };
  };
  X.VMAX = 10;

  (ST.simLoaded = ST.simLoaded || {}).sim8 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
