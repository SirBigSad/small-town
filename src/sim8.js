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
  // more, 'h' a high over 95, 'c' a bitter low (ST.bitter: under 10 or 11; this town's winters rarely go below 5), 'i' freezing rain. Kept in T.wxl (the last 400 days) up to T.wxd; the
  // day after it is T.wxn, rolled a day early (sim3.js weather()).
  // What this town calls bitter: a low under 10 the year it began, and under 11 once it is forty years old, as its winters get
  // milder (the warming in ST.wyBias, sim12.js): so a cold snap comes about every second winter all through. Whole degrees, as
  // the lows are; by the winter, so it never changes in the middle of one.
  ST.bitter = (T) => { const c = ST.ymd(T.day); return Math.round(10 + Math.max(0, c.y + (c.m > 5 ? 1 : 0) - T.founded) / 80); };
  ST.wxChar = (w) => (!w || !w.k ? '0' : w.k === 'snow' ? ((w.sf || 0) >= 6 ? 'S' : 's') : w.k === 'ice' ? 'i' : w.k === 'storm' ? 't' : w.k === 'rain' ? 'r' : w.hi > 95 ? 'h' : w.lo < ST.bitter(ST.T) ? 'c' : '0');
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
  const SUMMER = (c) => (c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4)) || (c.m === 11 && c.d > 21) || (c.m === 0 && c.d === 1); // and the Christmas break (as sim3.js's school term)
  const schoolLot = (T) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'school' && !(l.biz && l.biz.closed)) return l; } return null; };
  // A school day with deep snow or ice: no school (T.flags.snowday is the day the town last had one). Pure.
  ST.snowDayOn = (day, T0) => {
    const T = T0 || ST.T, c = ST.ymd(day); if (c.dow === 0 || c.dow === 6 || (ST.schoolOff ? ST.schoolOff(day, c) : SUMMER(c)) || T.flags.schoolClosed) return false;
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
    const p = ad[0], cost = 300 + ri(5) * 100, e = ev('axle', [p.id], { m: ST.coarse ? 1 : 2, c: [cite], x: { st: st, amt: cost } });
    ST.toBay(ST.vehHit(h, null, e, 3, st, 8), h, e, 3, cost, 4); // (S22-C, D80)
  };


  // ---------- Shifts at the mill (R6; I29) ----------
  // The mill runs one, two or three shifts by its orders (b.shifts: two once orders pass 90, three past 110, with a little
  // give so it does not change every month; b.sh2 once it has ever run two). A hand's shift is p.job.sh (0 days 6 to 2,
  // 1 second 2 to 10, 2 nights 10 to 6, Sunday night to Thursday night: ST.MILLSH in sim5.js). A new hand fills the shift
  // that needs one most; once a month one hand moves toward the shares (a day slot open goes to the longest-serving hand
  // on a later shift, too many on days sends the newest day hand to the later shift short of one); when a shift is cut
  // its hands go to the shifts left, longest-serving first. Nights pay 12% more. The foreman and the office stay on days.
  const SHR = ST.SHIFTROLE = { 'line worker': 1, machinist: 1 };
  const SHARE = ST.SHIFTSHARE = [[1], [0.6, 0.4], [0.45, 0.33, 0.22]];
  ST.SHIFTWORD = ['days', 'second shift', 'nights'];
  ST.shiftOf = (p, T0) => { const T = T0 || ST.T; return p && p.job && p.job.pl === T.millId && !p.d && !p.aw ? p.job.sh || 0 : 0; };
  // How far apart two people's working hours are: 0 the same, 1 a shift apart, 2 nights against days (anyone not on a
  // later shift at the mill keeps day hours).
  ST.shiftGap = (a, b) => { const x = ST.shiftOf(a), y = ST.shiftOf(b); return Math.abs(x - y); };
  const handsOf = (T, b) => { const a = []; for (let i = 0; i < b.staff.length; i++) { const q = T.P[b.staff[i]]; if (q && q.job && SHR[q.job.role]) a.push(q); } return a; };
  const needShift = (T, b, n, skip) => {
    const hs = handsOf(T, b), cnt = [0, 0, 0]; let tot = 0;
    for (let i = 0; i < hs.length; i++) if (hs[i] !== skip) { cnt[hs[i].job.sh || 0]++; tot++; }
    const sh = SHARE[n - 1]; let best = 0, bv = -1e9;
    for (let s = 0; s < n; s++) { const v = sh[s] * (tot + 1) - cnt[s]; if (v > bv + 1e-9) { bv = v; best = s; } }
    return best;
  };
  // The past before its last twelve years keeps none of this (founding cost and the save, PLAN 1.7): the shifts and the
  // strain still run, only the events and the kept causes wait for the years the player can reach back to.
  const recent = (T, yrs) => !ST.coarse || ST.C.day >= T.start - yrs * 365.25;
  const wedHere = (T, p) => { const s = p.sp >= 0 ? T.P[p.sp] : null; return !!s && here(s) && s.hh === p.hh; };
  const hire0 = ST.hire;
  ST.hire = (p, pl, role, cause) => {
    hire0(p, pl, role, cause);
    if (pl.k === 'mill' && pl.biz) { p.job.sh = SHR[role] ? needShift(ST.T, pl.biz, pl.biz.shifts || 1, p) : 0; p.job.ss = ST.C.day; p.job.se = -1; }
  };
  // The hire event of a hand put on a later shift says so (x.sh); one married is kept, as the shifts may come between
  // them (in play every one is, as anything stored to be cited later is: PLAN 1.6).
  ST.shiftHire = (p, e, cause) => {
    const T = ST.T; if (!p.job || !p.job.sh) return;
    if (e >= 0 && T.ei[e]) (T.ei[e].x = T.ei[e].x || {}).sh = p.job.sh;
    // (Its hour from a hash, never the dice: a followed hand already has a hire on record, so rolling here would make
    // following change the town, PLAN S1-0.)
    else if (!ST.coarse || (wedHere(T, p) && recent(T, 12))) e = ev('hired', [p.id], { m: 1, h: 7 + Math.floor(ST.hash(p.id, p.job.pl, ST.C.day) * 14), p: p.job.pl, c: [cause], x: { role: p.job.role, sh: p.job.sh, mo: 0 } });
    else e = -1;
    p.job.se = e >= 0 && (!ST.coarse || (wedHere(T, p) && recent(T, 12))) ? X.hold(e) : -1;
  };
  // A hand moved to another shift. Onto a later one: an event like a hire's (x.mv, kept as above). Back on days from a
  // later one: 'backtodays' in play, citing the cut and the move that put them there.
  const setShift = (T, C, pl, q, to, cz) => {
    const from = q.job.sh || 0; if (from === to) return;
    q.job.sh = to; q.job.ss = C.day;
    if (to > 0) {
      if (cz > 0 && T.ei[cz] && (!ST.coarse || (wedHere(T, q) && recent(T, 12)))) { const e = ev('hired', [q.id], { m: 1, p: pl.i, c: [cz], x: { role: q.job.role, sh: to, mv: 1 } }); q.job.se = X.hold(e); } else q.job.se = -1;
    } else {
      const c = [cz, q.job.se].filter((x) => x != null && x > 0 && T.ei[x]);
      if (!ST.coarse && c.length) ev('backtodays', [q.id], { m: 1, p: pl.i, c: c, x: { sh: from } });
      q.job.se = -1;
    }
  };
  ST.millShifts = (pl, b) => {
    const T = ST.T, C = ST.C, n0 = b.shifts || 1, o = b.ord;
    let n = o > 110 ? 3 : o > 90 ? 2 : 1;
    if (n < n0 && o > (n0 === 3 ? 104 : 84)) n = n0; // a few points' give before a shift is cut
    if (n >= 2) ST.kset(b, 'sh2').sh2 = 1;
    ST.kset(b, 'shifts').shifts = n;
    // A shift started or cut is the town's news ('millshift', kept as b.so): the moves it brings cite it.
    if (n !== n0 && recent(T, 12)) { const c = [b.sw, T.flags.millShaky, T.econ.rec].filter((x) => x > 0 && T.ei[x]); ST.kset(b, 'so').so = X.hold(ev('millshift', pl.own >= 0 ? [pl.own] : [], { m: 2, p: pl.i, c: c, x: { n: n, from: n0 }, f: n > n0 ? 1 : -1 })); }
    // The foreman and the office are on days: anyone promoted off the line comes back from a later shift.
    for (let i = 0; i < b.staff.length; i++) { const q = T.P[b.staff[i]]; if (q && q.job && q.job.sh && !SHR[q.job.role]) { q.job.sh = 0; q.job.ss = C.day; q.job.se = -1; } }
    const hs = handsOf(T, b).sort((x, y) => x.job.since - y.job.since || x.id - y.id), cz = b.sw || T.flags.millShaky || (b.so > 0 && T.ei[b.so] ? b.so : -1);
    if (n < n0) { for (let i = 0; i < hs.length; i++) if ((hs[i].job.sh || 0) >= n) setShift(T, C, pl, hs[i], needShift(T, b, n, hs[i]), cz); return; }
    for (let i = 0; i < hs.length; i++) if ((hs[i].job.sh || 0) >= n) hs[i].job.sh = 0; // (a hand from an old save on a shift that does not run)
    if (n < 2 || !hs.length) return;
    const tgt = SHARE[n - 1].map((x) => x * hs.length);
    for (let k = 0; k < 3; k++) { // up to three moves a month
      const cnt = [0, 0, 0]; hs.forEach((q) => cnt[q.job.sh || 0]++);
      if (cnt[0] < tgt[0] - 1) { const q = hs.find((x) => (x.job.sh || 0) > 0); if (q) setShift(T, C, pl, q, 0, cz); else break; }
      else if (cnt[0] > tgt[0] + 1) {
        let to = 1, bv = -1e9; for (let s = 1; s < n; s++) { const v = tgt[s] - cnt[s]; if (v > bv) { bv = v; to = s; } }
        let q = null; for (let i = hs.length - 1; i >= 0 && !q; i--) if (!hs[i].job.sh) q = hs[i];
        if (q) setShift(T, C, pl, q, to, cz); else break;
      } else if (n === 3 && cnt[1] < tgt[1] - 1 && cnt[2] > 0) { const q = hs.find((x) => x.job.sh === 2); if (q) setShift(T, C, pl, q, 1, cz); else break; }
      else break;
    }
  };
  // Night pay: 12% more.
  const wage0 = ST.wage;
  ST.wage = (p) => (p.job && p.job.sh === 2 ? wage0(p) * 1.12 : wage0(p));
  // Married to someone on another shift: a point of warmth lost every few weeks, and, after a year of it, the town hears it
  // ('shifts': once a year in play, once in three years in the past, citing the move or hire that put them there).
  // Divorce cites it while it is fresh (ST.shiftWhy). Nights also cost sleep.
  ST.hook('week', (p) => {
    if (!p.job || !p.job.sh) return;
    const T = ST.T, C = ST.C; if (p.job.pl !== T.millId) return;
    if (p.job.sh === 2) p.n[0] = clamp(p.n[0] - 5, 3, 100);
    if (!wedHere(T, p)) return;
    const s = T.P[p.sp], gap = ST.shiftGap(p, s); if (!gap || (ST.shiftOf(s) > p.job.sh)) return; // (once a couple: from the later shift)
    if (ST.hash(p.id, (C.day / 7) | 0, 94) < 0.33 * gap / 2 + 0.17) { ST.bump1(p, s, -1); ST.bump1(s, p, -1); }
    const since = Math.max(p.job.ss || p.job.since, p.ms || 0, s.ms || 0); if (C.day - since < 365) return;
    const last = p.why.shifts != null && T.ei[p.why.shifts] ? T.ei[p.why.shifts].d : -1e9;
    if (C.day - last < (ST.coarse || last < T.start ? 1096 : 365) || !recent(T, 10)) return; // (one told in the past waits its three years: no burst on arrival, S4-C)
    const se = p.job.se; if (!(se > 0 && T.ei[se])) return;
    const e = ev('shifts', [p.id, s.id], { m: 2, c: [se], h: 18, x: { sh: p.job.sh }, f: -1 });
    p.why.shifts = e; s.why.shifts = e;
  });
  ST.shiftWhy = (p, s) => { const T = ST.T; for (const q of [p, s]) { const e = q.why.shifts; if (e != null && T.ei[e] && ST.C.day - T.ei[e].d < 1096) return e; } return -1; };

  // ---------- Gas, the drive to work and the carpool (R7) ----------
  // A gallon costs 1.2 x WY.gas in 1990 dollars; a commuter's month of gas is 120 x WY.gas, half in a carpool. In a year
  // the price jumps (gas at 1.3 or more and up 3% on the year before) the town hears it ('gasprices', a ROOT, in the year
  // hook); in a month gas is dear and the house has under $2,000, a commuter may give the job up ('quitcommute').
  ST.GALLON = 1.2;
  ST.fuelBill = (h, day) => {
    const T = ST.T; let n = 0;
    for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (p.st === 'commute' && p.com) n += p.cp >= 0 ? 0.5 : 1; }
    return n ? Math.round(120 * ST.WY(ST.year(day)).gas * n) : 0;
  };
  ST.hook('year', (y) => {
    const T = ST.T, w = ST.WY(y), v = ST.WY(y - 1); // (the hook runs on 1 January: the price for the year starting)
    if (w.gas >= 1.3 && w.gas > v.gas * 1.03) T.flags.gasEv = ev('gasprices', [], { m: 2, h: 8, x: { n: Math.round(ST.GALLON * w.gas * 100) / 100 } });
  });
  const gasCite = (T) => (T.flags.gasEv != null && T.ei[T.flags.gasEv] && ST.C.day - T.ei[T.flags.gasEv].d < 1100 ? T.flags.gasEv : -1);
  const endPool = (T, p, why) => {
    const q = p.cp >= 0 ? T.P[p.cp] : null; p.cp = -1; const pe = p.cpe; p.cpe = 0;
    if (!q || q.cp !== p.id) return;
    q.cp = -1; q.cpe = 0;
    // The one left driving alone, when the other retired or died (in play the retirement cites the carpool itself).
    if (why != null && here(q) && q.st === 'commute') { const c = [why, pe].filter((x) => x != null && x > 0 && T.ei[x]); if (c.length) ev('drovealone', [q.id, p.id], { m: 1, h: 7, c: [c[0]] }); }
  };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C, g = ST.WY(C.y).gas; if (g <= 1.3 || h.sav >= 2000) return;
    const cz = gasCite(T); if (cz < 0) return;
    for (let i = 0; i < h.m.length; i++) {
      const p = T.P[h.m[i]]; if (p.st !== 'commute' || !p.com || !ch(0.08)) continue;
      const town = p.com.town, e = ev('quitcommute', [p.id], { m: 2, c: [cz], x: { town: town, what: p.com.what }, f: -1 });
      p.st = 'jobless'; p.jl = C.day; p.why.jobless = e; endPool(T, p, null); p.com = null;
    }
  });
  ST.hook('die', (p, e) => { if (p.cp >= 0) endPool(ST.T, p, e); });
  // (S4-C) A rider who stops driving to work mid-month (hired here, laid off, retired, staying home) ends the pair that
  // day, not on the first of the month, so nobody "rides to work with" someone who no longer does.
  ST.hook('day', () => {
    const T = ST.T;
    // (Who shares a ride is kept while the living are the same list and nobody new pairs up; a pair that ended is passed by.)
    const K = ST.K(T); let c = K.cp; if (!c || c.live !== T.live) { c = K.cp = { live: T.live, ids: [] }; for (let i = 0; i < T.live.length; i++) if (T.P[T.live[i]].cp >= 0) c.ids.push(T.live[i]); }
    for (let i = 0; i < c.ids.length; i++) { const p = T.P[c.ids[i]]; if (p.cp < 0) continue; const q = T.P[p.cp]; if (p.st !== 'commute' || p.aw || !q || q.cp !== p.id) endPool(T, p, p.st === 'retired' ? p.cpe : null); }
  });
  ST.KCHK.push((T) => { const c = ST.K(T).cp; if (!c || c.live !== T.live) return null; for (let i = 0; i < T.live.length; i++) if (T.P[T.live[i]].cp >= 0 && c.ids.indexOf(T.live[i]) < 0) return 'someone who shares a ride is not in the kept list (K.cp)'; return null; });
  // Monthly: pairs that stop (one no longer drives to the same town, or moved too far) break up; then commuters to the
  // same town who live within 150 of each other on the map pair up in id order. Weekday mornings in the truck (week hook).
  const homeXY = (T, p) => { const h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; return l ? [l.x + l.w / 2, l.y + l.h / 2] : null; };
  // (On the month's first working day, as the mill's month, S5-D: not New Year's Day.)
  ST.hook('day', (C) => {
    if (!ST.firstWork(C) || ST.upSkip(ST.T, C)) return;
    const T = ST.T, cm = [];
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.st === 'commute' && p.com && !p.aw) cm.push(p); else if (p.cp >= 0) endPool(T, p, p.st === 'retired' ? p.cpe : null); }
    const near = (a, b) => { const x = homeXY(T, a), y = homeXY(T, b); return !!x && !!y && Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) <= 150; };
    for (let i = 0; i < cm.length; i++) { const p = cm[i]; if (p.cp < 0) continue; const q = T.P[p.cp]; if (!q || !here(q) || q.cp !== p.id || q.st !== 'commute' || !q.com || q.com.town !== p.com.town || !near(p, q)) { p.cp = -1; p.cpe = 0; } }
    for (let i = 0; i < cm.length; i++) {
      const p = cm[i]; if (p.cp >= 0) continue;
      for (let j = i + 1; j < cm.length; j++) {
        const q = cm[j]; if (q.cp >= 0 || q.hh === p.hh || q.com.town !== p.com.town || !near(p, q)) continue;
        p.cp = q.id; q.cp = p.id; ST.K(T).cp = null;
        const late = p.com.since >= q.com.since ? p : q, early = late === p ? q : p;
        const c = [why(late, 'commute'), why(early, 'commute'), gasCite(T)].filter((x) => x >= 0);
        const e = c.length && recent(T, 10) ? ev('carpool', [p.id, q.id], { m: 1, h: 7, c: [c[0]], x: { town: p.com.town } }) : 0;
        p.cpe = q.cpe = e && !ST.coarse ? X.hold(e) : 0;
        break;
      }
    }
  });
  const why = (o, k) => { const x = o.why[k]; return x != null && ST.T.ei[x] ? x : -1; };
  ST.hook('week', (p) => {
    if (p.cp < 0 || p.cp < p.id) return;
    const T = ST.T, q = T.P[p.cp]; if (!q || !here(q) || q.cp !== p.id) return;
    // Forty minutes in the truck every weekday: one talk a week, now and then an argument (by temper).
    if (ch(0.5)) { const hot = (p.t[TR.temper] + q.t[TR.temper]) / 400; if (ch(hot)) ST.bump(p, q, -2, -1); else ST.bump(p, q, 2, 1); }
  });

  // The night shift is off the night of a mill holiday and of each day of shutdown week (S5-A, S5-C), as in whereIs.
  const millNightOff = (d) => (ST.hol ? ST.holOff('mill', ST.hol(d)) : false) || (ST.shutWk ? ST.shutWk(d) : false);
  // ---------- Who is awake at 3 am (D2) ----------
  // Worked out, never saved: the night hands at work, one parent of a baby under one (by a hash of the night), the deeply
  // grieving most nights, someone under a lot of strain or with something on their mind some nights, the bartender until
  // half past two, one deputy on nights, farmers with a herd in calving season (February and March; S21-C). [person, why] for an hour
  // from 11 at night to 5 in the morning; the night is the one that began the evening before (hour < 6: day - 1).
  const WAKEW = ST.WAKEW = { layoff: 1, sick: 1, secret: 1, money: 1, work: 1, shop: 1, payroll: 1, marriage: 1, child: 1, untold: 1 };
  ST.AWAKEWHY = ['shift', 'baby', 'grief', 'strain', 'worry', 'bar', 'police', 'calving', 'out'];
  ST.awake = (T, day, hour) => {
    T = T || ST.T; const out = []; if (!(hour >= 23 || hour < 6)) return out;
    const K = ST.K(T), kd = K.day || (K.day = {}), key = 'aw' + day + ':' + hour; if (kd[key]) return kd[key];
    const night = hour < 6 ? day - 1 : day, c = ST.ymd(day), cal = (c.m === 1 || c.m === 2), ngt = hour < 6 ? (c.dow + 6) % 7 : c.dow;
    const seen = {}, put = (p, w) => { if (!seen[p.id]) { seen[p.id] = 1; out.push([p.id, w]); } };
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (p.out && day <= p.out[0]) continue;
      const a = (day - p.b) / 365.25; if (a < 16 && !(a >= 15 && p.ch && p.ch.crowd === 'smokers')) continue;
      const hk = (k) => ST.hashK(T.seed, p.id, night, k);
      // The smokers' crowd, out late (S8-B, R39): some weekend nights, a few school nights.
      if (p.ch && p.ch.crowd === 'smokers' && p.st === 'student' && a < 18 && (hour < 3 || hour === 23) && !p.ill && !p.preg && hk('late') < (ngt === 5 || ngt === 6 ? 0.14 : 0.03) * (T.flags.curfew ? 0.6 : 1)) { put(p, 'out'); continue; }
      if (a < 16) continue;
      if (p.job) {
        const l = T.L[p.job.pl];
        if (l.k === 'mill' && p.job.sh === 2 && !p.stk && ST.nightOn(c.dow, hour) && !p.ill && !(p.cg !== null && ST.abed(p, day)) && !ST.homeBound(p, day, T) && !millNightOff(hour < 6 ? day - 1 : day)) { put(p, 'shift'); continue; } // as whereIs: not ill, not kept home, not a mill holiday or shutdown week (S5)
        if (l.k === 'bar' && (hour < 3 || hour >= 23) && ST.hasHours(l) && (ST.rosterOf(T, l, p, ngt) >> 6) > 24) { put(p, 'bar'); continue; }
        if (l.k === 'police' && p.job.role === 'deputy') { const st = l.biz.staff.filter((id) => T.P[id] && T.P[id].job.role === 'deputy'); if (st.length && st[Math.floor(ST.hashK(T.seed, l.i, night, 'cop') * st.length)] === p.id) { put(p, 'police'); continue; } }
        if (l.k === 'farm' && cal && l.biz.hd && hour >= 1 && hour < 5 && hk('calf') < 0.5) { put(p, 'calving'); continue; }
      }
      if (p.kids.length) { const k = T.P[p.kids[p.kids.length - 1]]; if (k && !k.d && k.hh === p.hh && day - k.b >= 0 && day - k.b < 365) { const o = k.pa[0] === p.id ? k.pa[1] : k.pa[0], other = o >= 0 ? T.P[o] : null, two = other && other.hh === p.hh && !other.d; if (!two || (ST.hashK(T.seed, k.id, night, 'baby') < 0.5) === (k.pa[0] === p.id)) { put(p, 'baby'); continue; } } }
      if (p.gl && ST.griefMax(p) > 100 && hk('grief') < 0.7) { put(p, 'grief'); continue; }
      if (p.sx > 70 && hk('sx') < 0.35) { put(p, 'strain'); continue; }
    }
    // Something heavy on their mind: a share of nights. The simulation reads this list, so the worry is worked out fresh
    // (ST.worryNow), never from the week's display cache (whoever looked first must not change the town); only the
    // heavy kinds keep someone up, so a few windows are lit, not a quarter of the town.
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (seen[p.id] || (day - p.b) < 18 * 365.25 || (p.out && day <= p.out[0])) continue; if (ST.hashK(T.seed, p.id, night, 'wor') < 0.08 && ST.worryNow) { const w = ST.worryNow(p, T); if (w && WAKEW[w.k]) put(p, 'worry'); } }
    return (kd[key] = out);
  };
  // Why someone is up at that hour, or ''.
  ST.awakeWhy = (T, p, day, hour) => { const a = ST.awake(T, day, hour); for (let i = 0; i < a.length; i++) if (a[i][0] === p.id) return a[i][1]; return ''; };
  // Who is on the road in the small hours (a night crash, sim2.js): someone up for a reason that has them driving.
  const DRIVEW = { shift: 1, bar: 1, police: 1, calving: 1 };
  ST.awakeDriver = (T, day, hour, p0) => {
    const a = ST.awake(T, day, hour).filter((x) => DRIVEW[x[1]] && ST.drives(T.P[x[0]]));
    if (!a.length) return null;
    const f = a.find((x) => x[0] === p0.id); if (f) return [p0, f[1]];
    const x = a[Math.floor(ST.hashK(T.seed, day, hour, 'drv') * a.length)]; return [T.P[x[0]], x[1]];
  };
  // A fire in the small hours: someone awake at home next door sees the flames ('spotted'): half the loss (sim3.js
  // ruin()). Only those up at home (a baby, grief, strain, worry): the night hand, the bartender and the deputy are at work.
  const ATHOMEW = { baby: 1, grief: 1, strain: 1, worry: 1 };
  ST.spotFire = (l, e) => {
    const T = ST.T, f = T.ei[e]; if (!f || !(f.h < 5 || f.h >= 23)) return;
    const nb = ST.nbLots(l.i), day = ST.C.day, aw = ST.awake(T, day, f.h); if (!aw.length) return;
    for (let i = 0; i < aw.length; i++) {
      if (!ATHOMEW[aw[i][1]]) continue; const p = T.P[aw[i][0]], h = p.hh >= 0 ? T.H[p.hh] : null; if (!h || h.pl < 0 || h.pl === l.i || nb.indexOf(h.pl) < 0 || f.w.indexOf(p.id) >= 0) continue;
      (f.x = f.x || {}).sp = 1;
      ev('spotted', [p.id].concat(f.w.slice(0, 1)), { m: 2, p: l.i, h: f.h, c: [e], x: { why: aw[i][1], ln: f.x.name || '' } });
      if (f.w.length) ST.bump(T.P[f.w[0]], p, 15, 12);
      return;
    }
  };

  // ---------- The trade passed on (S4-C, R8) ----------
  // A new hand is put with an old one: the coworker at the place with the most skill and a kind streak (p.js over 60,
  // kind over 45, five years there or more) becomes their mentor (p.ment; on the hire event as x.ment). While the two
  // work together the young one learns faster (+0.15 a week) and they warm to each other once a month. A promotion goes
  // by years and skill both (sim3.js); one who was passed over takes it hard ('passedover'). A long career (20 years or
  // more) ends with a last shift ('lastshift'); a skilled hand nobody there can replace leaves Help wanted, filled from away.
  const MENTDAYS = 1826, r1 = (x) => Math.round(x * 10) / 10;
  const hire2 = ST.hire;
  ST.hire = (p, pl, role, cause) => {
    hire2(p, pl, role, cause);
    p.ment = -1;
    if (!pl.biz || role === 'owner') return;
    const T = ST.T, C = ST.C, s = pl.biz.staff, c = [];
    for (let i = 0; i < s.length; i++) { const q = T.P[s[i]]; if (q && q !== p && !q.d && !q.aw && q.job && q.job.role !== 'owner' && (q.js || 0) > 60 && q.t[TR.kind] > 45 && C.day - q.job.since >= MENTDAYS) c.push(q); }
    if (!c.length) return;
    p.ment = c.length === 1 ? c[0].id : X.ranked(c, (q) => q.js + q.t[TR.kind] / 2, 20)[0].id;
  };
  // Mentor and apprentice: both living and at the same place.
  ST.mentNow = (p, T0) => { const T = T0 || ST.T, m = p.ment >= 0 ? T.P[p.ment] : null; return !!m && !m.d && !m.aw && !!p.job && !!m.job && m.job.pl === p.job.pl ? m : null; };
  // How many at their place this one trained (the place page's "trained 3").
  ST.trained = (q, T0) => { const T = T0 || ST.T; if (!q.job) return 0; const s = T.L[q.job.pl] && T.L[q.job.pl].biz ? T.L[q.job.pl].biz.staff : []; let n = 0; for (let i = 0; i < s.length; i++) if (T.P[s[i]] && T.P[s[i]].ment === q.id) n++; return n; };
  ST.hook('weekAll', (p) => { if (p.aft && ST.C.day > p.aft[2]) p.aft = null; }); // the weeks after are over (a teen home again too)
  ST.hook('week', (p) => {
    const C = ST.C;
    if (p.ment < 0 || !p.job) return;
    const m = ST.mentNow(p); if (!m) return;
    if (p.js < 92) p.js = r1(p.js + 0.15);
    if ((((C.day / 7) | 0) + p.id) % 4 === 0) { ST.bump1(p, m, 2, 1); ST.bump1(m, p, 2, 1); }
  });
  // The end of a working life at a place (a retirement, or a death): when the one leaving was skilled (js over 70) and
  // nobody left there is over 50, the job is posted as Help wanted (T.flags.hw: { place: [role, day] }) and filled from
  // away (sim3.js world(), through T.need) within the year.
  ST.jobGone = (p) => {
    const T = ST.T, C = ST.C; if (!p.job || p.job.role === 'owner' || (p.js || 0) <= 70) return;
    const pl = T.L[p.job.pl]; if (!pl || !pl.biz || pl.biz.closed) return;
    const s = pl.biz.staff; for (let i = 0; i < s.length; i++) { const q = T.P[s[i]]; if (q && q !== p && (q.js || 0) > 50) return; }
    const hw = T.flags.hw || (T.flags.hw = {}); if (!hw[pl.i]) hw[pl.i] = [p.job.role, C.day];
  };
  // hiring() (sim3.js): at the start of each round, a posting a year old, or for a job no longer open, comes down; the
  // rest go into T.need (where world() finds them, and the Help wanted card reads them). A job posted is not filled from
  // town (ST.hwHold): it waits for someone from away.
  ST.hwSweep = (T) => {
    const hw = T.flags.hw; if (!hw) return;
    for (const k in hw) { const l = T.L[+k], x = hw[k]; if (!l || !l.biz || l.biz.closed || ST.C.day - x[1] > 365 || ST.rolesOpen(l).indexOf(x[0]) < 0) delete hw[k]; else T.need[k] = x[0]; }
    if (!Object.keys(hw).length) T.flags.hw = null;
  };
  ST.hwHold = (T, pl, role) => { const hw = T.flags.hw, x = hw && hw[pl.i]; return !!x && x[0] === role; };
  // A last shift (called just before the one retiring is let go, with the 'retired' event): 20 years or more at a place.
  // The coworkers who think well of them (over 20) are there, the warmest gives the speech; each is a little closer for it.
  // The apprentices carry "Taught by ..." in their Shaped by.
  ST.lastShift = (p, re) => {
    const T = ST.T, C = ST.C; if (!p.job) return -1;
    const pl = T.L[p.job.pl], yrs = (C.day - p.job.since) / 365;
    ST.jobGone(p);
    if (yrs < 20 || !pl || !pl.biz) return -1;
    const s = pl.biz.staff, cw = [];
    for (let i = 0; i < s.length; i++) { const q = T.P[s[i]]; if (q && q !== p && !q.d && !q.aw && ST.aff(q, p) > 20) cw.push(q); }
    if (pl.own >= 0 && pl.own !== p.id) { const o = T.P[pl.own]; if (o && here(o) && cw.indexOf(o) < 0 && ST.aff(o, p) > 20) cw.push(o); }
    if (!cw.length) return -1;
    cw.sort((a, b) => ST.aff(b, p) - ST.aff(a, p) || a.id - b.id); cw.length = Math.min(cw.length, 12);
    const e = ev('lastshift', [p.id].concat(cw.map((q) => q.id)), { m: 3, p: pl.i, h: 15, c: [X.hold(re)], x: { yrs: Math.round(yrs), role: p.job.role, n: cw.length }, f: 2 });
    for (let i = 0; i < cw.length; i++) ST.bump(cw[i], p, 6, 4);
    for (let i = 0; i < s.length; i++) { const q = T.P[s[i]]; if (q && q.ment === p.id && !q.d) { const t = 'Taught by ' + ST.full(p); const sh = q.sh || (q.sh = []); if (sh.indexOf(t) < 0 && sh.length < 9) sh.push(t); } }
    return e;
  };

  // ---------- The weeks after a big change (S4-C, R17) ----------
  // p.aft = [kind, event, until]: set from the event itself (the ev hook) for a wedding (180 days), a new baby (120), a
  // job after six months or more out of work (90), a layoff (120), retiring (240), a divorce (180), getting out of jail
  // (180), coming back to town (120) and moving in with a grown child (120). Read by talk (sim2.js interact), the mood
  // word, the quote and the diary, the mill gate on Mondays, and the first months of retirement below.
  const AFT = { wedding: ['wed', 180], birth: ['baby', 120], hired: ['job', 90], laidoff: ['laid', 120], retired: ['ret', 240], divorce: ['div', 180], released: ['rel', 180], returned: ['back', 120], movedin: ['kid', 120], robbery: ['rob', 120] };
  ST.AFTK = AFT;
  const setAft = (T, id, k, e) => { const p = T.P[id]; if (!p || p.d || p.aw) return; p.aft = [k[0], X.hold(e.i), e.d + k[1]]; };
  ST.hook('ev', (e) => {
    const k = AFT[e.k]; if (!k) return;
    const T = ST.T, w = e.w;
    switch (e.k) {
      case 'wedding': case 'divorce': if (w.length > 1) setAft(T, w[1], k, e); setAft(T, w[0], k, e); return;
      case 'birth': { const b = T.P[w[0]]; if (b) for (let i = 0; i < b.pa.length; i++) if (b.pa[i] >= 0) setAft(T, b.pa[i], k, e); return; }
      case 'hired': if (e.x && e.x.mo >= 6 && !e.x.mv) setAft(T, w[0], k, e); return;
      case 'laidoff': if (!(e.x && e.x.k === 'commute')) setAft(T, w[0], k, e); return;
      case 'movedin': { const a = T.P[w[0]], b = T.P[w[1]]; if (a && b && a.kids.indexOf(b.id) >= 0) setAft(T, w[0], k, e); return; }
      default: setAft(T, w[0], k, e);
    }
  });
  ST.aftOf = (p, day) => (p && p.aft && day <= p.aft[2] ? p.aft[0] : '');
  // The day the weeks after began.
  ST.aftFrom = (p) => p.aft[2] - AFT[{ wed: 'wedding', baby: 'birth', job: 'hired', laid: 'laidoff', ret: 'retired', div: 'divorce', rel: 'released', back: 'returned', kid: 'movedin', rob: 'robbery' }[p.aft[0]]][1];
  // Laid off from the mill a month ago at most: a man still drives to the gate at seven on Mondays (ST.whereIs).
  ST.atGate = (p, day, T) => !!p.aft && p.aft[0] === 'laid' && p.sex === 'm' && p.st === 'jobless' && !!p.last && p.last.pl === T.millId && day - ST.aftFrom(p) <= 31 && day <= p.aft[2] && !!T.L[T.millId] && !!T.L[T.millId].biz && !T.L[T.millId].biz.closed;
  // The first months of retirement: with no usual and no circle, the days are long (purpose -5 a month for three
  // months). Then they find something: a sign in the yard for someone good with engines or wood who owns the house
  // ('sideshop': l.side on their lot, $150 a month), else mornings at the diner till noon (the 'putter' usual).
  const SIDEK = { engine: 'Small engines', wood: 'Furniture repair' };
  ST.SIDEK = SIDEK;
  const sideCount = (T) => { let n = 0; for (let i = 0; i < T.L.length; i++) if (T.L[i].side) n++; return n; };
  const sideFor = (p) => { const hb = p.hb || {}; return (hb.engine || 0) > 50 && (hb.engine || 0) >= (hb.wood || 0) ? 'engine' : (hb.wood || 0) > 50 ? 'wood' : null; };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C, l = h.pl >= 0 ? T.L[h.pl] : null;
    // A side shop in the yard brings in a little each month while its owner lives here and works it.
    if (l && l.side && sideOk(T, l, C.day)) ST.mv('in', null, 'h', h, 150, 'sideshop');
    for (let i = 0; i < h.m.length; i++) {
      const p = T.P[h.m[i]]; if (!p.aft || p.aft[0] !== 'ret' || p.st !== 'retired' || p.job) continue;
      if (p.rt || (p.g && p.g.length)) continue;
      const days = C.day - ST.aftFrom(p);
      if (days < 90) { p.n[3] = Math.max(0, p.n[3] - 5); continue; }
      if (days >= 120) continue; // once, in the fourth month
      const re = p.aft[1] > 0 && T.ei[p.aft[1]] ? p.aft[1] : -1; if (re < 0) continue;
      const sk = sideFor(p);
      if (sk && l && l.k === 'home' && h.own && !l.side && !l.ruin && sideCount(T) < 3) { // (a town has work for three at most)
        const e = ev('sideshop', [p.id], { m: 2, p: l.i, h: 10, c: [re], x: { k: SIDEK[sk] } });
        ST.kset(l, 'side').side = { k: SIDEK[sk], since: C.day, ev: X.hold(e), by: p.id }; p.n[3] = Math.min(100, p.n[3] + 20); ST.placesChanged();
        continue;
      }
      if (ST.coarse && C.day < T.start - 1826) continue; // (habits of long ago would have ended: sim5.js)
      const din = ST.firstLot('diner'); if (!din || (din.biz && din.biz.closed) || !X.startRt) continue;
      if (X.startRt(p, din, 62, 9, re, 'putter') >= 0) p.n[3] = Math.min(100, p.n[3] + 10);
    }
  });
  // The sign comes down when its owner dies (the die hook), and on the first of the month once they have moved away, taken
  // a job, moved out of the house or turned 86.
  const sideOk = (T, l, day) => { const by = T.P[l.side.by], h = by && by.hh >= 0 ? T.H[by.hh] : null; return !!by && !by.d && !by.aw && !!h && h.pl === l.i && !by.job && ageAt(by, day) <= 86; };
  ST.hook('month', (C) => { const T = ST.T; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.side && !sideOk(T, l, C.day)) { ST.kdel(l, 'side'); ST.placesChanged(); } } });
  ST.hook('die', (p) => { const T = ST.T; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.side && l.side.by === p.id) { ST.kdel(l, 'side'); ST.placesChanged(); } } });

  // ---------- The child who could have been (S4-C, D14) ----------
  // Up to two gifts each, from a hash of the town's seed and the person (never saved, never the dice): engines, music,
  // numbers, drawing, words, sports, healing, building, each with how far it could go (0-100). p.tl is how much has
  // grown: a child of 6 to 17 grows it, a little each month, for each of a mentor who shares it (a parent, grandparent,
  // aunt or uncle, or a neighbour, with that skill over 50; at work, their own mentor), a steady home (no parent in a low
  // stretch or drinking hard, money in the bank) and a good school (q over 60); with none of the three it slips back.
  // A grown gift makes a grown-up learn their job a fifth faster, and a fifth more likely to be hired for it.
  const TAL = D.TALENTS = ['mechanic', 'music', 'numbers', 'drawing', 'words', 'sport', 'healing', 'building'];
  ST.TALHB = { mechanic: ['engine'], music: ['guitar', 'piano', 'sing'], numbers: ['cards'], drawing: ['paint'], words: ['read'], sport: ['bowl', 'hunt'], healing: [], building: ['wood'] };
  ST.TALJOB = { mechanic: ['mechanic', 'machinist', 'driver'], music: [], numbers: ['office clerk', 'teller', 'bank manager', 'town clerk', 'secretary', 'cashier'], drawing: ['stylist'], words: ['editor', 'reporter', 'teacher', 'librarian', 'pastor', 'secretary'], sport: ['coach'], healing: ['doctor', 'nurse', 'pharmacy tech'], building: ['road crew', 'line worker', 'farmhand', 'janitor', 'plumber', 'roofer'] };
  ST.tal = (p, T0) => {
    const T = T0 || ST.T, K = ST.K(T), c = K.tal || (K.tal = {}); let t = c[p.id]; if (t) return t;
    const r = ST.hashK(T.seed, p.id, 'tal'), n = r < 0.3 ? 0 : r < 0.82 ? 1 : 2; t = [];
    for (let i = 0; i < n; i++) { const k = TAL[Math.floor(ST.hashK(T.seed, p.id, 'tal', i + 1) * TAL.length)]; if (t.some((x) => x[0] === k)) continue; t.push([k, Math.round(20 + 80 * ST.hashK(T.seed, p.id, 'talp', i + 1))]); }
    return (c[p.id] = t);
  };
  ST.KCHK.push((T) => { const c = ST.K(T).tal; if (!c) return null; for (const id in c) { const p = T.P[+id]; if (!p) return 'a kept gift for someone not in the town'; const a = c[id]; delete c[id]; const b = JSON.stringify(ST.tal(p, T)); c[id] = a; if (b !== JSON.stringify(a)) return 'the kept gifts of ' + ST.full(p) + ' differ from a rebuild'; } return null; });
  // How far a gift has grown: up to its potential.
  ST.talGrown = (p, i) => { const t = ST.tal(p)[i]; return t ? Math.min(p.tl || 0, t[1]) : 0; };
  // The one who shows a child a gift (kin or next door with the skill), else the work mentor, else null. Pure.
  // Real skill (over 65), not a passing hobby, so whether a child grows depends on who is around them.
  const talSkill = (q, k) => { const hs = ST.TALHB[k], hb = q.hb; if (hb) for (let i = 0; i < hs.length; i++) if ((hb[hs[i]] || 0) > 65) return true; return !!q.job && ST.TALJOB[k].indexOf(q.job.role) >= 0 && (q.js || 0) > 65; };
  ST.talShow = (p, k, T0) => {
    const T = T0 || ST.T, ok = (q) => q && q !== p && here(q) && !q.d && talSkill(q, k);
    for (let i = 0; i < p.pa.length; i++) { const a = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (!a) continue; if (ok(a)) return a;
      for (let j = 0; j < a.pa.length; j++) { const g = a.pa[j] >= 0 ? T.P[a.pa[j]] : null; if (ok(g)) return g; }
      const sb = ST.sibs(a); for (let j = 0; j < sb.length; j++) { const u = T.P[sb[j]], r = u && u.r[p.id]; if (r && r[0] >= 30 && ok(u)) return u; } } // an uncle or aunt who is close to them
    if (p.hh >= 0) { const nb = ST.nbAdults(p); for (let i = 0; i < nb.length; i++) { const r = nb[i].r[p.id]; if (r && r[0] >= 20 && ok(nb[i])) return nb[i]; } } // a neighbor who has taken to them
    const m = ST.mentNow(p, T); return m && ok(m) ? m : null;
  };
  ST.talSteady = (p, T0) => {
    const T = T0 || ST.T, h = p.hh >= 0 ? T.H[p.hh] : null; if (!h || h.sav <= 1500) return false; // something put by, not just out of the red
    for (let i = 0; i < p.pa.length; i++) { const a = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (a && !a.d && a.hh === p.hh && (a.lw || a.low || a.drink >= 2 || a.sx > 70 || a.pill >= 2)) return false; }
    return true;
  };
  const goodSchool = (T) => { const s = schoolLot(T); return !!s && !!s.biz && s.biz.q > 60 && !T.flags.schoolClosed; };
  ST.hook('weekAll', (p, a) => {
    if (a < 6 || a >= 18) return;
    const C = ST.C; const w = C.far ? 8 : 4; if ((((C.day / 7) | 0) + p.id) % w) return; // once in four weeks, four weeks' worth (eight in the far past)
    const t = ST.tal(p); if (!t.length) return;
    const T = ST.T; let n = 0, top = 0;
    for (let i = 0; i < t.length; i++) top = Math.max(top, t[i][1]);
    for (let i = 0; i < t.length; i++) if (ST.talShow(p, t[i][0], T)) { n++; break; }
    if (ST.talSteady(p, T)) n++;
    if (goodSchool(T)) n++;
    p.tl = n ? Math.min(top, r1((p.tl || 0) + 0.05 * w * n)) : Math.max(0, r1((p.tl || 0) - 0.05 * w));
  });
  // A grown gift (over 40) that fits the job: 1.2, else 1. Pure.
  ST.talFit = (p, role) => { if ((p.tl || 0) <= 40 || !role) return 1; const t = ST.tal(p); for (let i = 0; i < t.length; i++) if (Math.min(p.tl, t[i][1]) > 40 && ST.TALJOB[t[i][0]].indexOf(role) >= 0) return 1.2; return 1; };
  // Shaped by at 18: "Had a gift for engines, shown by an uncle". (A "Taught by" from work before 18 is kept.)
  ST.TALWORD = { mechanic: 'engines', music: 'music', numbers: 'numbers', drawing: 'drawing', words: 'words', sport: 'sports', healing: 'looking after people', building: 'building things' };
  ST.TALFINE = { mechanic: 'mechanic', music: 'musician', numbers: 'bookkeeper', drawing: 'artist', words: 'writer', sport: 'athlete', healing: 'nurse', building: 'carpenter' };
  ST.showWord = (p, q) => {
    if (!q) return '';
    if (p.pa.indexOf(q.id) >= 0) return q.sex === 'f' ? 'Mom' : 'Dad';
    if (p.pa.some((id) => id >= 0 && ST.P(id) && ST.P(id).pa.indexOf(q.id) >= 0)) return q.sex === 'f' ? 'Grandma' : 'Grandpa';
    if (p.pa.some((id) => id >= 0 && ST.P(id) && ST.sibs(ST.P(id)).indexOf(q.id) >= 0)) return q.sex === 'f' ? 'an aunt' : 'an uncle';
    if (p.ment === q.id) return 'an old hand at work';
    return 'a neighbor';
  };
  const grown1 = X.grown;
  X.grown = (p, sh) => {
    if (p.sh) for (let i = 0; i < p.sh.length; i++) if (/^Taught by /.test(p.sh[i])) sh.push(p.sh[i]);
    grown1(p, sh);
    if ((p.tl || 0) > 60) {
      const t = ST.tal(p).filter((x) => x[1] > 60).sort((a, b) => b[1] - a[1])[0];
      if (t) { const q = ST.talShow(p, t[0]), w = ST.showWord(p, q); sh.push('Had a gift for ' + ST.TALWORD[t[0]] + (w ? ', shown by ' + w : '')); }
    }
  };

  // ---------- Holidays (S5-A, I21) ----------
  // ST.hol(day) names the day's holiday (pure, no dice): New Year's Day, Easter (the Gregorian computus), Memorial Day
  // (the last Monday of May), the Fourth of July, Labor Day (the first Monday of September), Thanksgiving (the fourth
  // Thursday of November), Christmas Eve and Christmas. ST.schoolOff(day) says why there is no school: the summer, the
  // winter break (December 23 to January 2), the spring break (the week after Easter) or a holiday (Memorial Day, Labor
  // Day, Thanksgiving and the Friday after it).
  const EAST = new Map();
  ST.easter = (y) => {
    const k = y + ':' + ((ST.T && ST.T.off) || 0); let d = EAST.get(k); if (d != null) return d;
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k2 = c % 4, l = (32 + 2 * e + 2 * i - h - k2) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    d = ST.dnum(y, mo - 1, da); EAST.set(k, d); return d;
  };
  const holC = (c, day) => {
    const m = c.m, d = c.d, w = c.dow;
    if (m === 0) return d === 1 ? 'newyear' : null;
    if (m === 6) return d === 4 ? 'july4' : null;
    if (m === 11) return d === 25 ? 'xmas' : d === 24 ? 'xmaseve' : null;
    if (m === 4) return w === 1 && d > 24 ? 'memorial' : null;
    if (m === 8) return w === 1 && d <= 7 ? 'labor' : null;
    if (m === 10) return w === 4 && d >= 22 && d <= 28 ? 'thanks' : null;
    if ((m === 2 || m === 3) && w === 0 && day === ST.easter(c.y)) return 'easter';
    return null;
  };
  ST.hol = (day, c0) => holC(c0 || ST.ymd(day), day);
  ST.HOLWORD = { newyear: 'New Year’s Day', easter: 'Easter', memorial: 'Memorial Day', july4: 'the Fourth of July', labor: 'Labor Day', thanks: 'Thanksgiving', xmaseve: 'Christmas Eve', xmas: 'Christmas' };
  ST.schoolOff = (day, c0) => {
    const c = c0 || ST.ymd(day), m = c.m, d = c.d;
    if ((m >= 5 && m <= 7 && !(m === 5 && d < 4))) return 'summer';
    if ((m === 11 && d >= 23) || (m === 0 && d <= 2)) return 'winter';
    if ((m === 2 || m === 3) && c.dow >= 1 && c.dow <= 5) { const e = ST.easter(c.y); if (day > e && day <= e + 5) return 'spring'; }
    const h = holC(c, day); if (h === 'memorial' || h === 'labor' || h === 'thanks') return 'holiday';
    if (m === 10 && c.dow === 5 && d >= 23 && d <= 29) return 'holiday'; // the Friday after Thanksgiving
    return '';
  };
  // Who has the day off (a job's place by kind): the mill on Christmas, New Year's, Thanksgiving and the Fourth; the
  // town hall, the library and the bank on every holiday but Easter and Christmas Eve; the clinic on Christmas, New
  // Year's and Thanksgiving; the shops on Christmas, Easter and Thanksgiving; the bar on Christmas; the church's staff
  // on the weekday holidays but Christmas. The police, the motel and the farms never close (the farms stop at noon on
  // Thanksgiving and Christmas). ST.holShut(kind, hol): no one goes there that day, staff or customers.
  const OFFICE = { newyear: 1, memorial: 1, july4: 1, labor: 1, thanks: 1, xmas: 1 }, SHOP = { xmas: 1, easter: 1, thanks: 1 };
  const HOLOFF = { mill: { xmas: 1, newyear: 1, thanks: 1, july4: 1 }, hall: OFFICE, library: OFFICE, bank: OFFICE, paper: OFFICE, clinic: { newyear: 1, thanks: 1, xmas: 1 }, bar: { xmas: 1 },
    church: { newyear: 1, memorial: 1, july4: 1, labor: 1, thanks: 1 }, police: {}, motel: {}, farm: {}, school: {} };
  ST.holOff = (k, hol) => !!hol && !!(HOLOFF[k] || SHOP)[hol];
  ST.holShut = (k, hol) => !!hol && k !== 'church' && !!(HOLOFF[k] || SHOP)[hol];
  // The kinds closed to everyone on a holiday, for whereIs's lookups (sim5.js): null on an ordinary day.
  const SHUTK = ['bar', 'pizza', 'diner', 'cafe', 'grocery', 'hardware', 'alley', 'library'];
  ST.HOLOFFK = HOLOFF;
  ST.holShutKinds = (hol) => { if (!hol) return null; let o = null; for (let i = 0; i < SHUTK.length; i++) if (ST.holShut(SHUTK[i], hol)) (o || (o = {}))[SHUTK[i]] = 1; return o; };
  // A job's place closed this hour for the holiday (whereIs): the farms work the morning, then go to the table.
  ST.holWork = (k, hol, hour) => (k === 'farm' ? !((hol === 'thanks' || hol === 'xmas') && hour >= 12) : !ST.holOff(k, hol));

  // ---------- The family table (S5-A, R30) ----------
  // T.tg = { bloodline: { h: host, y: the year of the last table, g: who sat at it, n: how many came (away children
  // home for it too), s: 1 once the family split, pt: the other half's bloodline, in: 1 once handed down, dh / dd: the host who died
  // and the death, until the next Thanksgiving hands the table on } }. A bloodline's key is the id of the first host, the eldest of the family here.
  // On Thanksgiving (in play and in the past): elders over 60 with grown family here host, 30 tables at most; each
  // table seats the host's children, grandchildren and great-grandchildren here, their husbands and wives and whoever
  // they are going with, and children away who promised to come home (or miss their mother enough). Two at the same
  // table who are feuding: the one with less nerve stays home, else one roll that they get into it. Everyone at a
  // table warms to two others. Christmas dinner is the same table (whereIs puts them at the host's from noon to seven).
  const TABLES = 30;
  const descHere = (T, p, sp, out, seen) => {
    const st = p.kids.slice(); if (sp) for (let i = 0; i < sp.kids.length; i++) if (st.indexOf(sp.kids[i]) < 0) st.push(sp.kids[i]);
    while (st.length) { const id = st.shift(); if (seen[id]) continue; seen[id] = 1; const q = T.P[id]; if (!q) continue; if (here(q) && !q.jail) out.push(q); for (let i = 0; i < q.kids.length; i++) st.push(q.kids[i]); }
    return out;
  };
  // (A new table needs a host over 60; a table handed down, any grown child with a house of their own.)
  const canHost = (T, p, C, t) => here(p) && !p.jail && !p.ill && ageAt(p, C.day) > (t && t.in ? 25 : 60) && p.hh >= 0 && T.H[p.hh] && T.H[p.hh].pl >= 0;
  const SEATS = 24;
  // A table: the host and husband or wife, then their family here; a table handed down (t.in) also seats the host's
  // brothers and sisters and theirs, unless the family split. 24 chairs at most. Whoever is in the hospital that day (p.out) has no chair.
  const tableOf = (T, t, host, seated, C) => {
    const g = [], add = (q) => { if (g.length < SEATS && q && here(q) && !q.jail && (q === host || !q.out || q.out[0] < C.day) && !seated[q.id] && q.hh >= 0) { seated[q.id] = 1; g.push(q.id); return true; } return false; };
    add(host); const sp = host.sp >= 0 ? T.P[host.sp] : null; if (sp) add(sp);
    if (t.in) for (let i = 0; i < 2; i++) if (host.pa[i] >= 0) add(T.P[host.pa[i]]); // the old mother at her daughter's table
    const seen = {}, ds = descHere(T, host, sp, [], seen);
    // (A family that split: the brothers and sisters go to the side they are closer to; the two who fell out never sit together.)
    const rv = t.s && t.pt != null && T.tg[t.pt] ? T.P[T.tg[t.pt].h] : null;
    if (t.in) { const sb = ST.sibs(host); for (let i = 0; i < sb.length; i++) { const q = T.P[sb[i]]; if (!q || seen[q.id] || (t.s && (!rv || q === rv || ST.aff(q, host) < ST.aff(q, rv)))) continue; seen[q.id] = 1; if (here(q) && !q.jail) ds.push(q); descHere(T, q, q.sp >= 0 ? T.P[q.sp] : null, ds, seen); } }
    for (let i = 0; i < ds.length; i++) { const q = ds[i]; if (!add(q)) continue; if (q.sp >= 0) add(T.P[q.sp]); if (q.dt >= 0 && ageAt(q, C.day) >= 16) add(T.P[q.dt]); }
    return g;
  };
  const awayHome = (T, host, C) => {
    // Children away: those who promised to come home this year come, the others by how much they miss home.
    const sp = host.sp >= 0 ? T.P[host.sp] : null, kids = host.kids.concat(sp ? sp.kids.filter((k) => host.kids.indexOf(k) < 0) : []), out = [];
    for (let i = 0; i < kids.length; i++) {
      const q = T.P[kids[i]]; if (!q || q.d || !q.aw || q.jail || ageAt(q, C.day) < 18 || !ST.canCome(q)) continue;
      const pr = T.W && T.W.some((w) => w.k === 'home' && !w.st && w.a === q.id);
      if (pr || ch(Math.max(0, ST.aff(q, host)) / 250)) out.push(q.id);
    }
    return out;
  };
  const lastWed = (T, p) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= p.ms; i--) { const e = T.E[i]; if (e.k === 'wedding' && e.d === p.ms && e.w.indexOf(p.id) >= 0) return e.i; } return -1; };
  const isDesc = (T, host, q) => { const seen = {}, st = [q.id]; while (st.length) { const id = st.pop(); if (seen[id]) continue; seen[id] = 1; const x = T.P[id]; if (!x) continue; for (let i = 0; i < 2; i++) { const a = x.pa[i]; if (a === host.id || (host.sp >= 0 && a === host.sp)) return true; if (a >= 0) st.push(a); } } return false; };
  // Bad blood between two at a table: a feud (its event), or a grudge that still has its reason on record. Returns the
  // event to cite, or -1.
  const rub = (T, a, b) => {
    const r = a.r[b.id], q = b.r[a.id]; if (!r && !q) return -1;
    if (r && r[4] && T.ei[r[4]]) return r[4];
    if (Math.min(r ? r[0] : 0, q ? q[0] : 0) >= -10) return -1;
    const g = a.why['grudge' + b.id] != null ? a.why['grudge' + b.id] : b.why['grudge' + a.id];
    return g != null && T.ei[g] ? g : -1;
  };
  // A host who died since last year (t.h -1, t.dd the death): the child the family gathers round (kind and friendly)
  // takes the table and seats the brothers and sisters too; two of them with bad blood between them (a feud, or the
  // will): two dinners; no grown child here: the table is gone.
  const succeed = (T, k, t, C, two) => {
    const dead = T.P[t.dh], kids = dead ? dead.kids.map((id) => T.P[id]).filter((q) => q && here(q) && !q.jail && ageAt(q, C.day) >= 25 && q.hh >= 0 && T.H[q.hh] && T.H[q.hh].pl >= 0) : [];
    if (!kids.length) { delete T.tg[k]; return; }
    let worst = null;
    // (Bad blood with no reason on record still splits a family when it runs deep: under -25.)
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) { const c = rub(T, kids[i], kids[j]), v = Math.min(ST.aff(kids[i], kids[j]), ST.aff(kids[j], kids[i])); if ((c >= 0 || v < -25) && (!worst || v < worst[0])) worst = [v, kids[i], kids[j], c]; }
    const ord = X.ranked(kids, (q) => q.t[TR.kind] + q.t[TR.soc], 20);
    t.in = 1; const dd = t.dd; t.dd = null; t.dh = null;
    // (Each side needs a family of its own here to sit down with, else the one alone just stays home.)
    const fam = (q) => 1 + (q.sp >= 0 && here(T.P[q.sp]) ? 1 : 0) + q.kids.filter((id) => here(T.P[id])).length;
    if (worst && dd != null && T.ei[dd] && fam(worst[1]) >= 2 && fam(worst[2]) >= 2) {
      const a = ord.indexOf(worst[1]) < ord.indexOf(worst[2]) ? worst[1] : worst[2], b = a === worst[1] ? worst[2] : worst[1];
      t.h = a.id; t.s = 1; t.pt = b.id;
      T.tg[b.id] = { h: b.id, y: 0, g: [], n: 0, s: 1, pt: +k, in: 1 };
      two.push([k, b.id, dd, worst[3]]);
    } else t.h = ord[0].id;
  };
  function thanksgiving(T, C) {
    const tg = T.tg || (T.tg = {}), seated = new Uint8Array(T.P.length), firsts = [], fights = [];
    // Last year's tables, for the empty chair and the first time at the table.
    const lastG = {}; for (const k in tg) lastG[k] = tg[k].g || [];
    const two = []; for (const k of Object.keys(tg)) if (tg[k].h === -1) succeed(T, k, tg[k], C, two);
    // The tables already kept.
    // (The eldest host first: a host whose mother still hosts sits at her table, and that table goes.)
    const hb = (k) => { const q = T.P[tg[k].h]; return q ? q.b : Infinity; };
    const keys = Object.keys(tg).sort((a, b) => hb(a) - hb(b) || a - b);
    const done = {}, seat1 = (k) => {
      done[k] = 1; const t = tg[k], host = t.h >= 0 ? T.P[t.h] : null;
      if (!host || !canHost(T, host, C, t)) { if (host && here(host)) { t.h = -1; t.dh = host.id; t.dd = host.ill && host.ill.ev != null && T.ei[host.ill.ev] ? X.hold(host.ill.ev) : null; succeed(T, k, t, C, two); } if (!tg[k] || tg[k].h < 0 || !canHost(T, T.P[tg[k].h], C, t)) { delete tg[k]; return; } }
      const h2 = T.P[t.h];
      t.g = tableOf(T, t, h2, seated, C); t.y = C.y;
      if (t.g.length < (t.s ? 2 : 3)) { t.g.forEach((id) => { seated[id] = 0; }); delete tg[k]; } // (half a family that split: two is a table)
    };
    for (const k of keys) seat1(k);
    for (const k of Object.keys(tg)) if (!done[k]) seat1(k); // (the other half of a family that split just now)
    // New tables: the eldest with grown family here, the biggest families and the friendliest first.
    let n = Object.keys(tg).length;
    if (n < TABLES) {
      const cands = [];
      for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (seated[p.id] || !canHost(T, p, C)) continue; const sp = p.sp >= 0 ? T.P[p.sp] : null, ds = descHere(T, p, sp, [], {}).filter((q) => !seated[q.id] && ageAt(q, C.day) >= 18); if (ds.length) cands.push([p, ds.length]); }
      const sc = new Map(); cands.forEach((x) => sc.set(x[0], x[1] * 4 + x[0].t[TR.soc] / 10));
      const order = X.ranked(cands.map((x) => x[0]), (p) => sc.get(p), 6);
      for (let i = 0; i < order.length && n < TABLES; i++) {
        const p = order[i]; if (seated[p.id]) continue;
        const t = { h: p.id, y: C.y, g: [], n: 0, s: 0 };
        t.g = tableOf(T, t, p, seated, C);
        if (t.g.length < 3) { t.g.forEach((id) => { seated[id] = 0; }); continue; }
        tg[p.id] = t; n++;
      }
    }
    // At each table: the children away who came home, feuds, warming, the firsts.
    let people = 0; const top = [], gaps = [];
    for (const k in tg) {
      const t = tg[k], host = T.P[t.h]; if (!t.g || t.y !== C.y) continue;
      // Two at the table who are feuding: the one with less nerve stays home; else one roll that they get into it.
      let fought = 0;
      for (let i = 0; i < t.g.length; i++) {
        const a = T.P[t.g[i]];
        for (let j = i + 1; j < t.g.length; j++) {
          const b = T.P[t.g[j]], c = rub(T, a, b); if (c < 0) continue;
          const fe = !!(a.r[b.id] && a.r[b.id][4]), lo = a.t[TR.nerve] <= b.t[TR.nerve] ? a : b;
          if (lo.t[TR.nerve] < (fe ? 50 : 30) && lo !== host) { t.g.splice(t.g.indexOf(lo.id), 1); if (lo === a) { i--; break; } j--; continue; }
          if (!fought && ch(fe ? 0.35 : 0.2)) { fought = 1; ST.bump(a, b, -8, -4); fights.push([a.id, b.id, host.id, c]); }
        }
      }
      if (!fought) { const gp = ST.gapAt(t.g); if (gp && !ST.coarse) gaps.push([gp[0], gp[1], host.id]); } // (the old rules and the new ones, S10-B, R75)
      const hm = awayHome(T, host, C); t.n = t.g.length + hm.length; people += t.g.length;
      // Everyone at the table warms to two others, and the day lifts them.
      for (let i = 0; i < t.g.length; i++) {
        const a = T.P[t.g[i]]; a.n[2] = Math.min(100, a.n[2] + 10);
        for (let m = 0; m < 2; m++) { const b = T.P[t.g[ri(t.g.length)]]; if (b !== a) ST.bump(a, b, 3, 1); }
      }
      // A family that split: cousins at the other table drift apart faster (a tenth a year).
      if (t.s && t.pt != null && tg[t.pt] && tg[t.pt].y === C.y) { const o = tg[t.pt].g; for (let i = 0; i < t.g.length; i++) { const a = T.P[t.g[i]]; for (let j = 0; j < o.length; j++) { const r = a.r[o[j]]; if (r && r[0] > 0 && ST.kin(a, T.P[o[j]]) === 'cousin') r[0] = Math.round(r[0] * 0.9); } } }
      top.push([host.id, t.n]);
      if (ST.coarse) continue;
      // The firsts (play only): a new husband or wife at the table, an empty chair, the first holiday as a widow.
      // (A husband or wife who died is told once, as the widow's first holiday, not as an empty chair too.)
      const lg = lastG[k] || [], wd = {};
      for (let i = 0; i < t.g.length; i++) {
        const q = T.P[t.g[i]];
        if (q !== host && q.sp >= 0 && q.ms > C.day - 366 && !isDesc(T, host, q) && isDesc(T, host, T.P[q.sp])) { const we = lastWed(T, q); if (we >= 0) firsts.push(['firsttable', [q.id, host.id], [we], { ok: ST.aff(host, q) >= 0 ? 1 : 0 }, T.H[host.hh].pl]); }
        if (q.wid != null && T.P[q.wid] && T.P[q.wid].d > C.day - 366 && T.ei[T.P[q.wid].dEv]) { wd[q.wid] = 1; firsts.push(['firstholiday', [q.id, q.wid], [T.P[q.wid].dEv], { host: q === host ? 1 : 0 }, T.H[host.hh].pl]); }
      }
      for (let i = 0; i < lg.length; i++) { const q = T.P[lg[i]]; if (q && q.d && !wd[q.id] && q.d > C.day - 366 && q.dEv && T.ei[q.dEv]) { firsts.push(['emptychair', [host.id, q.id], [q.dEv], {}, T.H[host.hh].pl]); break; } }
    }
    top.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const te = ev('thanks', [], { m: 1, h: 12, x: { tables: top.length, n: people, top: top.slice(0, 5) } });
    for (let i = 0; i < gaps.length; i++) ev('argue', [gaps[i][0], gaps[i][1]], { m: 1, h: 15, p: T.H[T.P[gaps[i][2]].hh].pl, c: [te], x: { t: 'the way people live now', gap: 1 } });
    // Two Thanksgivings this year: the host died, and the children could not sit at one table.
    for (let i = 0; i < two.length; i++) { const a = tg[two[i][0]], b = tg[two[i][1]]; if (a && b && a.y === C.y && b.y === C.y) ev('twodinners', [a.h, b.h], { m: 3, h: 15, p: T.H[T.P[a.h].hh].pl, c: two[i][3] >= 0 ? [two[i][2], two[i][3]] : [two[i][2]], x: { a: a.n, b: b.n } }); }
    for (let i = 0; i < fights.length; i++) {
      const f = fights[i]; let ag = 0; // (the same two at it again: x.ag, so the words say so, S5 review)
      for (let j = T.E.length - 1; j >= 0 && !ag; j--) { const o = T.E[j]; if (o.k === 'tablefight' && o.w.indexOf(f[0]) >= 0 && o.w.indexOf(f[1]) >= 0 && o.w.indexOf(f[0]) < 2 && o.w.indexOf(f[1]) < 2) ag = 1; }
      ev('tablefight', [f[0], f[1], f[2]], { m: 2, h: 16, p: T.H[T.P[f[2]].hh].pl, c: [f[3]], x: ag ? { ag: 1 } : undefined });
    }
    for (let i = 0; i < firsts.length; i++) { const f = firsts[i]; ev(f[0], f[1], { m: 1, h: 14, p: f[4], c: f[2], x: f[3] }); }
    // whereIs reads the tables: forget the day's lookups made before they were set.
    const K = ST.K(T); K.wd = null; K.at = null;
  }
  ST.hook('day', (C) => { if (C.m === 10 && C.dow === 4 && C.d >= 22 && C.d <= 28) thanksgiving(ST.T, C); });
  // When a host dies: the widow or widower keeps the table; else it waits for Thanksgiving (the will may yet set the
  // children against each other), when succeed() above hands it on.
  ST.hook('die', (p, e) => {
    const T = ST.T, tg = T.tg; if (!tg) return;
    for (const k in tg) {
      const t = tg[k]; if (t.h !== p.id) continue;
      const w = p.wid0 != null ? T.P[p.wid0] : null;
      if (w && here(w) && !w.d) { t.h = w.id; continue; }
      t.h = -1; t.dh = p.id; t.dd = e != null && e > 0 ? X.hold(e) : null;
    }
  });

  // ---------- Birthdays and anniversaries (S5-B, R31) ----------
  // In play only (the past keeps no birthdays): each day the day of the year's index (ST.K(T).bdoy, built from the
  // living's births and wedding days, rebuilt when the list of the living changes or someone marries; February 29 is
  // kept on the 28th) gives the round birthdays and wedding anniversaries. Who came: the household and everyone here
  // fond of them (over 40), 20 at most, nearest first; children away came (a promise to come home, or how much they
  // miss home), called, or forgot (the parent thinks less of them, p.why.forgot: the will remembers). A sixteenth
  // birthday sends them to take the driving test that week (ST.drivingTest, sim2.js).
  const ROUNDB = { 16: 1, 18: 1, 21: 1, 30: 1, 40: 1, 50: 1, 60: 1, 70: 1, 75: 1, 80: 1, 90: 1, 100: 1 }, ROUNDW = { 10: 1, 25: 1, 40: 1, 50: 1, 60: 1 };
  ST.ROUNDB = ROUNDB; ST.ROUNDW = ROUNDW;
  const bdoyBuild = (T) => {
    const b = {}, w = {}, add = (m, k, id) => { (m[k] || (m[k] = [])).push(id); };
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; add(b, ST.doyKey(p.b), p.id); if (p.sp >= 0 && p.ms && p.id < p.sp) add(w, ST.doyKey(p.ms), p.id); }
    return { b: b, w: w };
  };
  ST.bdoy = (T) => { const K = ST.K(T); if (!K.bdoy || K.bdoy.live !== T.live) K.bdoy = { live: T.live, m: bdoyBuild(T) }; return K.bdoy.m; };
  ST.hook('ev', (e) => { if (e.k === 'wedding' || e.k === 'divorce') { const K = ST.K(ST.T); K.bdoy = null; } });
  ST.KCHK.push((T) => { const o = ST.K(T).bdoy; if (!o || o.live !== T.live) return null; return JSON.stringify(o.m) === JSON.stringify(bdoyBuild(T)) ? null : 'the birthday index differs from a rebuild'; });
  // The round birthday or anniversary in the next days (display: Coming up, "Turns 80 on Saturday"). Pure:
  // { k: 'bday' or 'wedanniv', n, day } or null.
  ST.roundNext = (p, day, span) => {
    if (!p || p.d || p.aw) return null;
    for (let d = day; d < day + (span || 7); d++) {
      const c = ST.ymd(d); if (c.m === 1 && c.d === 29) continue; const k = ST.doyKey(d);
      if (ST.doyKey(p.b) === k) { const n = c.y - ST.year(p.b); if (ROUNDB[n]) return { k: 'bday', n: n, day: d }; }
      const s = p.sp >= 0 ? ST.T.P[p.sp] : null;
      if (s && here(s) && !p.sep && p.ms && ST.doyKey(p.ms) === k) { const n = c.y - ST.year(p.ms); if (ROUNDW[n]) return { k: 'wedanniv', n: n, day: d }; }
    }
    return null;
  };
  // The wedding of a couple, on its day (T.E is in day order: a binary search to the day).
  const wedEv = (T, p) => {
    const E = T.E; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d < p.ms) lo = m + 1; else hi = m; }
    for (let i = lo; i < E.length && E[i].d === p.ms; i++) if (E[i].k === 'wedding' && E[i].w.indexOf(p.id) >= 0) return E[i].i;
    return -1;
  };
  ST.wedEv = (p) => wedEv(ST.T, p);
  // Who came, for the people the day is for (ps): the household and those fond of them, closest first; children away.
  const guests = (T, ps, C) => {
    const seen = {}, out = [], sc = new Map();
    for (let n = 0; n < ps.length; n++) seen[ps[n].id] = 1;
    for (let n = 0; n < ps.length; n++) {
      const p = ps[n], h = HH(p);
      if (h) for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (!seen[q.id] && here(q)) { seen[q.id] = 1; out.push(q); sc.set(q, 200 + ST.aff(q, p)); } }
      const ks = ST.rkeys(p);
      for (let i = 0; i < ks.length; i++) { const q = T.P[+ks[i]]; if (!q || seen[q.id] || !here(q)) continue; const v = ST.aff(q, p); if (v > 40 && ageAt(q, C.day) >= 5) { seen[q.id] = 1; out.push(q); sc.set(q, v + (ST.kin(q, p) ? 30 : 0)); } }
    }
    out.sort((a, b) => sc.get(b) - sc.get(a) || a.id - b.id);
    return out; // (all of them: the event keeps the first 20, x.k the true count, S5 review: 'Eighteen people came' on every anniversary)
  };
  // Children away: a promise to come home, or how much they miss home; else they called, or forgot.
  const awayKids = (T, ps, C) => {
    const came = [], called = [], forgot = [], seen = {};
    for (let n = 0; n < ps.length; n++) for (let i = 0; i < ps[n].kids.length; i++) {
      const q = T.P[ps[n].kids[i]]; if (!q || seen[q.id] || q.d || !q.aw || q.jail || q.awWhy === ST.MISSW || ageAt(q, C.day) < 18) continue; seen[q.id] = 1; // (nobody hears from the missing; the one who went to Canada can telephone)
      const v = Math.max(0, ST.aff(q, ps[0])), pr = T.W && T.W.some((w) => w.k === 'home' && !w.st && w.a === q.id);
      if (ST.canCome(q) && (pr || ch(v / 220))) came.push(q.id); else if (ch(0.35 + v / 140)) called.push(q.id); else forgot.push(q.id);
    }
    return { came: came, called: called, forgot: forgot };
  };
  const bdayOf = (T, p, n, C) => {
    const g = guests(T, [p], C), ak = awayKids(T, [p], C), all = [p.id].concat(ak.came, g.map((q) => q.id)), w = all.slice(0, 20), h = HH(p);
    const c = p.bEv > 0 && T.ei[p.bEv] ? [p.bEv] : [];
    const x = { n: n, k: all.length - 1 }; if (ak.called.length) x.called = ak.called; if (ak.forgot.length) x.forgot = ak.forgot;
    const e = ev('bday', w, { m: n >= 100 ? 4 : n >= 80 ? 2 : 1, h: n >= 18 && n < 70 ? 19 : 15, p: h && h.pl >= 0 ? h.pl : undefined, c: c, x: x, f: 2 });
    p.n[2] = Math.min(100, p.n[2] + 10);
    for (let i = 1; i < Math.min(w.length, 4); i++) { const q = T.P[w[i]]; if (here(q)) ST.bump(p, q, 2, 1); }
    if (ak.forgot.length) { for (let i = 0; i < ak.forgot.length; i++) ST.bump1(p, T.P[ak.forgot[i]], -10, -4); p.why.forgot = X.hold(e); }
    if (ST.giveOn) { const o = ST.giveOn(p, g, e, 'bday', n); if (o) T.ei[e].x.pr = o; } // (what they were given: S23-B, D22, sim18.js)
    if (n === 16 && p.drv === 0 && ST.drivingTest) ST.drivingTest(p, 16, e);
  };
  const annivOf = (T, p, s, n, C) => {
    const we = wedEv(T, p); if (we < 0) return; // (a wedding from before the town's story begins: no anniversary on record)
    const g = guests(T, [p, s], C), ak = awayKids(T, [p, s], C), all = [p.id, s.id].concat(ak.came, g.map((q) => q.id)), w = all.slice(0, 20);
    const x = { n: n, k: all.length - 2 }; if (ak.called.length) x.called = ak.called; if (ak.forgot.length) x.forgot = ak.forgot;
    const h = HH(p), e = ev('wedanniv', w, { m: n >= 50 ? 3 : 2, h: 18, p: h && h.pl >= 0 ? h.pl : undefined, c: [we], x: x, f: 2 });
    ST.bump(p, s, 4, 2);
    if (ST.giveOn) { const a = ST.giveOn(p, [s], e, 'wed', n), b = ST.giveOn(s, [p], e, 'wed', n); if (a || b) T.ei[e].x.pr = (a || []).concat(b || []); }
    if (ak.forgot.length) for (let k = 0; k < 2; k++) { const a = k ? s : p; for (let i = 0; i < ak.forgot.length; i++) { const q = T.P[ak.forgot[i]]; if (a.kids.indexOf(q.id) >= 0) { ST.bump1(a, q, -10, -4); a.why.forgot = X.hold(e); } } }
  };
  ST.hook('day', (C) => {
    if (ST.coarse && C.day >= ST.T.start - 366 && ST.wantYear) { const b = ST.bdoy(ST.T).b[ST.doyKey(C.day)]; if (b) for (let i = 0; i < b.length; i++) { const p = ST.T.P[b[i]]; if (here(p)) ST.wantYear(p); } } // (what they want, from the past's last year on: S23-B)
    if (ST.coarse || (C.m === 1 && C.d === 29)) return;
    const T = ST.T, m = ST.bdoy(T), k = ST.doyKey(C.day), b = m.b[k], w = m.w[k];
    if (b) for (let i = 0; i < b.length; i++) { const p = T.P[b[i]]; if (!here(p)) continue; if (ST.wantYear) ST.wantYear(p); const n = C.y - ST.year(p.b); if (ROUNDB[n]) bdayOf(T, p, n, C); }
    if (w) for (let i = 0; i < w.length; i++) { const p = T.P[w[i]], s = p.sp >= 0 ? T.P[p.sp] : null; if (!here(p) || !s || !here(s) || p.sep || ST.doyKey(p.ms) !== k) continue; const n = C.y - ST.year(p.ms); if (ROUNDW[n] && n > 0) annivOf(T, p, s, n, C); }
  });

  // ---------- Somebody notices (S5-B, R4) ----------
  // Someone over 80 who lives alone can fall at home and not get up (about one in 60 a week, ST.TEST.fell for the
  // tests; the plan's 1 in 400 gave about four falls a town in 60 years, since most who are widowed past 78 move in with family, so 1 in 120). Who notices is whoever would have seen them on an ordinary day: their circles (the coffee crowd most of all),
  // the people at their usual place and hour, and the neighbours who are fond of them. In play the fall waits, lying
  // there, for 3 to 7 days (p.fell the day, p.fld the last day they can last): each day those whose meeting or usual came
  // round without them, and the neighbours from the second day, look in with a chance of kindness / 100 times the days
  // missed / 3, the fondest first; found, it is 'checked' and a broken hip (p.ill, longer the later they were found);
  // not found by the last day, a death. In the past the fall is settled with one roll: 0.15, +0.35 in a circle, +0.25
  // with a usual, +0.2 with a kind neighbour, +0.1 when the house shows the street something is wrong (S15-C), 0.85 at most; the one who would most likely have come is named.
  // (The latest frailty on record, not a cough from thirty years before: S5 review.)
  const FRAIL = { knees: 1, back: 1, arth: 1, heart: 1, bp: 1, mem: 1 };
  const fallCause = (T, p) => {
    const hc = p.hc || []; let best = -1; for (let i = 0; i < hc.length; i++) if (FRAIL[hc[i][0]] && hc[i][3] > best && T.ei[hc[i][3]]) best = hc[i][3];
    if (best > 0) return best;
    const w = p.wid != null ? T.P[p.wid] : null; if (w && w.dEv > 0 && T.ei[w.dEv]) return w.dEv;
    const r = p.why.retired; if (r != null && T.ei[r]) return r;
    return p.bEv > 0 && T.ei[p.bEv] ? p.bEv : -1;
  };
  const inGroup = (T, p) => { if (!p.g) return null; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && g.m.length > 1) return g; } return null; };
  const kindNb = (T, p) => { const ns = ST.nbAdults(p); for (let i = 0; i < ns.length; i++) if (ST.aff(ns[i], p) > 20 && ns[i].t[TR.kind] > 50) return ns[i]; return null; };
  const canLook = (q, C) => here(q) && !q.jail && !q.fell && ageAt(q, C.day) >= 14;
  // Everyone who might come looking: [person, how they know (a circle's key, 'rt' a usual, 'nb' next door), place].
  const lookers = (T, p, C) => {
    const out = [], seen = {}; seen[p.id] = 1;
    const add = (q, by, pl) => { if (q && !seen[q.id] && canLook(q, C)) { seen[q.id] = 1; out.push([q, by, pl]); } };
    if (p.g) for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (!g || g.gone || g.k === 'hunt') continue; const pl = X.gplace(g); /* (deer camp is miles off: nobody there looks in, S5 review) */ for (let j = 0; j < g.m.length; j++) add(T.P[g.m[j]], g.k, pl); }
    if (p.rt) for (let i = 0; i < p.rt.length; i++) { const e = p.rt[i], ms = ST.slotMates(p, X.rtKey(e)); for (let j = 0; j < ms.length; j++) add(ms[j], 'rt', e[0]); }
    const ns = ST.nbAdults(p); for (let i = 0; i < ns.length; i++) if (ST.aff(ns[i], p) > 20) add(ns[i], 'nb', -1);
    return out;
  };
  // An injury, not an illness (S5 review): p.ill.inj marks it, so health() lets it heal with no death roll; a long illness
  // already on record is never overwritten by it.
  // After the fall, half the time a son or daughter here takes them in (S5 review: the same people fell again and again).
  const brokenHip = (T, p, ce, k, C) => {
    ST.injure(p, 'hip', ce);
    if (!p.ill) p.ill = { k: 'a broken hip', until: C.day + 40 + 20 * k + ri(30), ev: ce, inj: 1 };
    const h = HH(p); if (!(ce > 0) || !h || h.m.length !== 1 || !ch(0.5)) return;
    const kid = p.kids.map((id) => T.P[id]).filter((c) => c && here(c) && !c.jail && HH(c) && c.hh !== h.i && !HH(c).tmp && ageAt(c, C.day) >= 21 && ST.aff(c, p) > -20)[0];
    if (kid) ST.moveInWith(h, HH(kid), p, kid, [ce]);
  };
  // sg: what the house showed the street (ST.streetSign, sim17.js, D84), which sent them a day sooner: said (x.sg) and cited.
  const checkedEv = (T, p, q, by, pl, n, k, fe, C, sg) => {
    const x = { by: by, pl: pl, n: n, k: k }; if (sg) x.sg = sg.k;
    const h = HH(p), ce = ev('checked', [q.id, p.id], { m: 3, h: 8 + ri(10), p: h && h.pl >= 0 ? h.pl : undefined, c: sg && sg.ev > 0 && T.ei[sg.ev] && sg.ev !== fe ? [fe, sg.ev] : [fe], x: x });
    ST.bump(p, q, 20, 15); q.rep = clamp(q.rep + 3, -100, 100);
    return ce;
  };
  const fallNow = (T, p, C) => {
    const cz = fallCause(T, p); if (cz < 0) return;
    const h = HH(p), hr = 6 + ri(16), fe = X.hold(ev('fell', [p.id], { m: 2, h: hr, p: h.pl >= 0 ? h.pl : undefined, c: [cz], x: { s: 1 } }));
    if (!ST.coarse) { p.fell = C.day; p.fld = C.day + 3 + ri(5); p.why.fell = fe; const K = ST.K(T); K.wd = null; K.at = null; if (K.fl) K.fl.push(p.id); return; }
    const g = inGroup(T, p), nb = kindNb(T, p), sg = ST.streetSign(p), surv = Math.min(0.85, 0.15 + (g ? 0.35 : 0) + (p.rt && p.rt.length ? 0.25 : 0) + (nb ? 0.2 : 0) + (sg ? 0.1 : 0));
    if (!ch(surv)) { ST.die(p, 'a fall at home', [fe], hr); return; }
    const ls = lookers(T, p, C);
    let best = null, bv = -1e9; for (let i = 0; i < ls.length; i++) { const v = ls[i][0].t[TR.kind] + ST.aff(ls[i][0], p); if (v > bv) { bv = v; best = ls[i]; } }
    // (Nobody to name: they got to the telephone themselves.)
    const k = 1 + ri(2), ce = best ? checkedEv(T, p, best[0], best[1], best[2], best[1] === 'nb' ? k - 1 : best[1] === 'rt' || best[1] === 'coffee' ? 2 : 1, k, fe, C, best[1] === 'nb' ? sg : null) : fe;
    brokenHip(T, p, ce, k, C);
  };
  ST.hook('week', (p) => {
    if (p.fell || p.ill || p.d || p.aw) return;
    const C = ST.C; if (C.day - p.b < 80 * 365.25) return;
    const h = HH(p); if (!h || h.m.length !== 1 || h.pl < 0) return;
    // An icy January more than August (S5-D). 1 in 60 a week from S8-D (fewer of the old live alone now), 1 in 85 from S5-D, 1 in 120 at S5-B: with long illnesses starting
    // less often in the cold months, more of the old are sick in bed through the winter, when most falls come, and the
    // falls had dropped from about 8 a town in 60 years to about 5 (64 over seeds 1-12).
    if (ch((ST.TEST.fell || 1) / 60 * ST.cal('die', C.m))) fallNow(ST.T, p, C);
  });
  // Each day in play: the days the meetings and usuals came round without them, and who looks in.
  const missed = (g, e, from, to) => {
    let n = 0; for (let d = from + 1; d <= to; d++) { const c = ST.ymd(d); if (g ? X.meets(g, c) : (e[1] & (1 << c.dow))) n++; } return n;
  };
  // (S5 review: the plan's / 3 found all 17 falls in 30 played town-years and none died, where the past's one roll lets
  // about four in ten die; missing someone once is seldom enough to go and look. FINDK 14, with only the three fondest
  // looking, let about one in four die in 30 played town-years at twice the fall rate.)
  const FINDK = 14;
  const fallDay = (T, p, C) => {
    const fe = p.why.fell != null && T.ei[p.why.fell] ? p.why.fell : -1, k = C.day - p.fell;
    if (k <= 0) return;
    const ls = lookers(T, p, C), cand = [], sg = ST.streetSign(p); // (a sign in the yard counts as one more day missed: S15-C, D84)
    for (let i = 0; i < ls.length; i++) {
      const q = ls[i][0], by = ls[i][1]; let n = 0;
      if (by === 'nb') n = k - 1;
      else if (by === 'rt') { for (let j = 0; j < p.rt.length; j++) if (p.rt[j][0] === ls[i][2] && (p.rt[j][1] & (1 << C.dow))) n = Math.max(n, missed(null, p.rt[j], p.fell, C.day)); }
      else { for (let j = 0; j < p.g.length; j++) { const g = T.G[p.g[j]]; if (g && !g.gone && g.k === by && X.meets(g, C)) n = missed(g, null, p.fell, C.day); } }
      if (sg && by === 'nb') n = Math.max(n, 0) + 1; else if (sg && n > 0) n++;
      if (n > 0) cand.push([q, by, ls[i][2], n]);
    }
    cand.sort((a, b) => ST.aff(b[0], p) - ST.aff(a[0], p) || a[0].id - b[0].id);
    for (let i = 0; i < cand.length && i < 3; i++) { // (only the three fondest think to go and look: a whole church crowd does not)
      const c = cand[i]; if (!ch(c[0].t[TR.kind] / 100 * c[3] / FINDK)) continue;
      p.fell = 0; p.fld = 0; delete p.why.fell;
      brokenHip(T, p, fe > 0 ? checkedEv(T, p, c[0], c[1], c[2], sg ? Math.max(1, c[3] - 1) : c[3], k, fe, C, c[1] === 'nb' ? sg : null) : -1, k, C);
      const K = ST.K(T); K.wd = null; K.at = null; return;
    }
    if (C.day >= p.fld) { p.fell = 0; p.fld = 0; delete p.why.fell; ST.die(p, 'a fall at home', fe > 0 ? [fe] : [], 6 + ri(16)); }
  };
  // (Who is lying there, kept beside the town as ST.K(T).fl and rebuilt from T.P when empty: never a daily walk of everyone.)
  const fallen = (T) => { const K = ST.K(T); if (!K.fl) { K.fl = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].fell) K.fl.push(i); } return K.fl; };
  ST.KCHK.push((T) => { const o = ST.K(T).fl; if (!o) return null; const f = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].fell) f.push(i); return o.slice().sort((a, b) => a - b).join() === f.join() ? null : 'the list of people lying where they fell differs from a rebuild'; });
  ST.hook('day', (C) => {
    if (ST.coarse) return;
    const T = ST.T, fl = fallen(T); if (!fl.length) return;
    const ids = fl.slice(); for (let i = 0; i < ids.length; i++) { const p = T.P[ids[i]]; if (p.fell) fallDay(T, p, C); }
    for (let i = fl.length - 1; i >= 0; i--) if (!T.P[fl[i]].fell) fl.splice(i, 1);
  });
  // Found days later (S5-B): someone living alone who dies of something natural, in no circle and with no neighbour fond
  // of them, and whom no one in the family checked on within two days, is found 2 to 9 days later (x.late; x.fb who
  // found them, a neighbour or family, when anyone did), and the family here carries it (why.guilt). Called by ST.die
  // (sim2.js) right after the death is written, while the household is still theirs.
  const UNNAT = /wreck|mill|fight|flood|fire|tornado|prison|farm accident|overdose|hunting/;
  ST.foundLate = (p, e, away) => {
    const T = ST.T, C = ST.C, h = HH(p), x = T.ei[e];
    if (p.fell) { p.fell = 0; const fl = ST.K(T).fl, i = fl ? fl.indexOf(p.id) : -1; if (i >= 0) fl.splice(i, 1); } p.fld = 0;
    if (away || !x || !h || h.m.length !== 1 || h.pl < 0 || UNNAT.test(p.cz || '') || ageAt(p, C.day) < 40) return;
    // (A fall nobody found in time is always found after: soon by those who would have come, later with nobody.)
    const fall = p.cz === 'a fall at home', ns = ST.nbAdults(p); let near = !!inGroup(T, p);
    for (let i = 0; i < ns.length && !near; i++) if (ST.aff(ns[i], p) > 20) near = true;
    if (near && !fall) return;
    const kin = [], fam = p.kids.concat(ST.sibs(p)); for (let i = 0; i < fam.length; i++) { const q = T.P[fam[i]]; if (q && here(q) && !q.jail && kin.indexOf(q) < 0) kin.push(q); }
    kin.sort((a, b) => ST.aff(b, p) - ST.aff(a, p) || a.id - b.id);
    if (!fall) for (let i = 0; i < kin.length; i++) if (ST.aff(kin[i], p) > 30 && ch(0.3 + ST.aff(kin[i], p) / 200)) return; // (called, and drove over when nobody answered)
    const fb = kin[0] || ns[0] || null, xx = x.x || (x.x = {});
    xx.late = near ? 1 + ri(3) : 2 + ri(8); if (fb) xx.fb = fb.id;
    for (let i = 0; i < kin.length; i++) { kin[i].why.guilt = e; }
  };

  // ---------- The working year (S5-C, R61) ----------
  // The seasonal-job helper (R62 in S9 reuses it): p.sj = { pl, until, k } for work that is not a job (p.job, b.staff):
  // never promoted, never laid off, over on its last day. whereIs (sim5.js) reads it.
  X.sj = (p, pl, until, k) => { p.sj = { pl: pl.i, until: until, k: k }; const K = ST.K(ST.T); K.wd = null; K.at = null; };
  X.sjEnd = (p) => { p.sj = null; const K = ST.K(ST.T); K.wd = null; K.at = null; };
  // The harvest (hiring(), sim3.js, on September 8): each farm still working takes up to two students of 14 and over
  // until November 1, its own family's first, then a farm hand's children, then whoever wants the money; their grades
  // slip a little for the term, and the farm pays the household at the end ($180 a month in 1990 dollars).
  ST.harvest = (T, C) => {
    const until = ST.dnum(C.y, 10, 1), studs = C.students.map(P).filter((p) => { const a = ageAt(p, C.day); return a >= 14 && a < 19 && !p.sj && !p.jail && !p.ill && HH(p); });
    if (!studs.length) return;
    for (let i = 0; i < T.L.length && studs.length; i++) {
      const l = T.L[i]; if (l.k !== 'farm' || !l.biz || l.biz.closed) continue;
      const hands = l.biz.staff, rk = X.ranked(studs, (p) => (HH(p).pl === l.i ? 60 : 0) + (p.pa.some((id) => hands.indexOf(id) >= 0) ? 30 : 0) + p.t[TR.amb] / 2, 40);
      for (let n = 0; n < 2 && n < rk.length; n++) { const p = rk[n]; if (HH(p).pl !== l.i && p.t[TR.amb] < 35) continue; X.sj(p, l, until, 'harvest'); studs.splice(studs.indexOf(p), 1); }
    }
  };
  const harvestEnd = (T, C) => {
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p.sj || p.sj.k !== 'harvest') continue;
      const l = T.L[p.sj.pl], h = HH(p); X.sjEnd(p);
      if (p.gp != null) p.gp = Math.max(0.3, Math.round((p.gp - 0.05) * 10) / 10);
      if (l && l.biz && !l.biz.closed && h && HH(p).pl !== l.i) { const amt = 360; ST.mv('b', l, 'h', h, amt, 'harvest'); X.dbAdd(l, 'o', amt, 'w', amt); }
    }
  };
  ST.hook('day', (C) => { if (C.m === 10 && C.d === 1) harvestEnd(ST.T, C); });
  // Shutdown week at the mill: Monday to Friday of the week of the Fourth (the week after, when the Fourth falls on a
  // weekend). Pure. The mill's hands have the week off (whereIs); a household with a mill hand and more than $1,500 put
  // by goes away for it, in play ('trip', citing the 'shutdown' of that year).
  ST.shutMon = (y) => { const d = ST.dnum(y, 6, 4), w = ST.ymd(d).dow; return d + (w === 0 ? 1 : w === 6 ? 2 : 1 - w); };
  ST.shutWk = (day, c0) => { const c = c0 || ST.ymd(day); if (c.m < 5 || c.m > 6) return false; const m = ST.shutMon(c.y); return day >= m && day <= m + 4; };
  const TRIPS = ['the lake', 'the beach', 'Gatlinburg', 'the state park', 'the Smokies', 'Myrtle Beach', 'family in Ohio', 'Niagara Falls', 'a cabin on the river', 'the Dells'];
  ST.TRIPS = TRIPS;
  const shutdown = (T, C) => {
    const ml = T.L[T.millId]; if (!ml || !ml.biz || ml.biz.closed || T.flags.millClosed) return;
    const e = ev('shutdown', [], { m: 1, p: ml.i, h: 6, x: { n: ml.biz.staff.length } }), seen = {};
    for (let i = 0; i < ml.biz.staff.length; i++) {
      const q = T.P[ml.biz.staff[i]], h = HH(q); if (!h || seen[h.i] || h.pl < 0) continue; seen[h.i] = 1;
      if (h.sav <= 1500 || !ch(0.5)) continue;
      const go = h.m.map(P).filter((p) => here(p) && !p.jail && !p.ill && !p.out && !p.fell && !(p.low && p.lw >= 2));
      const ad = go.filter((p) => ageAt(p, C.day) >= 18); if (!ad.length) continue;
      const amt = 250 + ri(6) * 50; ST.mv('h', h, 'out', null, amt, 'trip');
      for (let n = 0; n < go.length; n++) ST.setOut(go[n], C.day + 5, 'trip');
      ev('trip', ad.slice(0, 2).map((p) => p.id), { m: 1, h: 7, c: [e], x: { to: TRIPS[Math.floor(ST.hashK(T.seed, h.i, C.y, 'trip') * TRIPS.length)], n: go.length, amt: amt } });
    }
  };
  ST.hook('day', (C) => { if (!ST.coarse && ((C.m === 6 && C.d <= 7) || (C.m === 5 && C.d >= 29)) && C.dow === 1 && C.day === ST.shutMon(C.y)) shutdown(ST.T, C); });
  // Opening day of deer season: the first Saturday of November, the day deer camp first meets. The 'opener' is the
  // day's own event (the root: a meeting makes none). Every hunter (deer camp's members, and grown-ups who hunt well,
  // hb.hunt over 25) is at camp Saturday to Monday (p.out 'camp', so the mill and the school are short on Monday).
  // The best roll by skill gets the buck that goes up on the diner wall (l.wall, the last eight); the feed store
  // sells $40 a hunter; a child of 12 to 14 someone taught to hunt gets a first deer (with a grandparent's good rifle,
  // when one who has died left it to the family); about one opener in a hundred someone is shot.
  const wallLot = (T) => { for (const k of ['diner', 'cafe', 'bar']) { const l = T.L.find((x) => x.k === k && x.biz && !x.biz.closed); if (l) return l; } return null; };
  let RFROM = -1; // (whose rifle it was: set by rifleOf just before it is read)
  const rifleOf = (T, p) => {
    const gps = []; for (let i = 0; i < p.pa.length; i++) { const a = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (a) for (let j = 0; j < a.pa.length; j++) if (a.pa[j] >= 0) gps.push(a.pa[j]); }
    if (!gps.length) return null;
    const hs = [HH(p)].concat(p.pa.map((id) => (id >= 0 && T.P[id] && here(T.P[id]) ? HH(T.P[id]) : null)));
    for (let i = 0; i < hs.length; i++) { const h = hs[i]; if (!h) continue; const L = ST.thingsOf(h); for (let j = 0; j < L.length; j++) { const t = L[j]; if ((t.k !== 'rifle' && t.k !== 'deer') || t.own === p.id) continue; for (let n = t.hist.length - 2; n >= 0; n--) if (gps.indexOf(t.hist[n][0]) >= 0 && T.P[t.hist[n][0]].d) { RFROM = t.hist[n][0]; return t; } } }
    return null;
  };
  // A buck of the past taken down from the wall, and its opener unless a first deer or a shooting cites it.
  const letGo = (T, id) => { const b = T.ei[id]; if (!b || b.m !== 1 || b.keep !== 2) return; b.keep = 0; const o = b.c && T.ei[b.c[0]]; if (o && o.m === 1 && !(o.x && o.x.u)) o.keep = 0; };
  const opener = (T, C) => {
    const g = X.group('hunt'), seen = {}, hunters = [], kids = [];
    const ok = (p) => here(p) && !p.jail && !p.ill && !p.out && !p.fell && !(ST.homeBound && ST.homeBound(p, C.day)) && !(p.low && p.lw >= 2);
    if (g) for (let i = 0; i < g.m.length; i++) { const p = T.P[g.m[i]]; if (p && ok(p) && !seen[p.id]) { seen[p.id] = 1; hunters.push(p); } }
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (seen[p.id] || !p.hb || !p.hb.hunt || !ok(p)) continue; const a = ageAt(p, C.day);
      if (a >= 18 && a < 78 && p.hb.hunt > 25) { seen[p.id] = 1; hunters.push(p); }
      else if (a >= 12 && a < 15 && p.hbBy && p.hbBy.hunt != null && p.why.firstdeer == null) kids.push(p);
    }
    if (!hunters.length) return;
    const e = ev('opener', [], { m: 1, h: 5, x: { n: hunters.length } });
    T.flags.opener = e; // (this year's: deer on the county road in November and December)
    for (let i = 0; i < hunters.length; i++) ST.setOut(hunters[i], C.day + 2, 'camp');
    ST.lostHunter(T, C, hunters, e); // someone overdue on the Monday (S8-C, R44)
    // The buck.
    let best = null, bv = -1; for (let i = 0; i < hunters.length; i++) { const v = hunters[i].hb.hunt * (0.3 + 1.2 * ST.rnd()); if (v > bv) { bv = v; best = hunters[i]; } }
    // (S21-B, D58, sim15.js: the herd, and the big one, when it was him.)
    const bg = ST.buckDay(T, C, hunters, best, e), pts = bg >= 0 ? 14 + ri(4) : clamp(5 + Math.round(bv / 35) + ri(3), 6, 12), wl = wallLot(T);
    // (In the past a buck is m 1: kept while it is on the wall, let go with its opener once it comes down.)
    const be = ev('buck', [best.id], { m: ST.coarse ? 1 : 2, p: wl ? wl.i : undefined, h: 7, c: [e], x: bg >= 0 ? { pts: pts, wall: wl ? 1 : 0, big: bg } : { pts: pts, wall: wl ? 1 : 0 } }); if (bg >= 0) ST.buckShot(T, C, hunters, best, e);
    if (HH(best)) ST.kset(HH(best), 'jar').jar = Math.min(90, (HH(best).jar || 0) + 10); // (venison, put up: S21-B, D94)
    best.rep = clamp(best.rep + 3, -100, 100); best.n[3] = Math.min(100, best.n[3] + 15);
    if (wl) { const w = wl.wall || (ST.kset(wl, 'wall').wall = []); if (!T.ei[be].keep) T.ei[be].keep = 2; /* (2: kept for the wall alone; anything citing it makes it 1) */ w.push([best.id, pts, C.y, be]); if (w.length > 8) letGo(T, w.shift()[3]); }
    // The feed store's day (corn, salt licks, orange vests).
    const fd = T.L.find((x) => x.k === 'feed' && x.biz && !x.biz.closed);
    if (fd) { const amt = 40 * hunters.length; ST.mv('in', null, 'b', fd, amt, 'hunt'); ST.kset(fd.biz, 'rin').rin = (fd.biz.rin || 0) + amt; X.dbAdd(fd, 'i', amt); if (ST.TEST.takings) ST.TEST.takings(fd, amt); }
    // A first deer.
    for (let i = 0; i < kids.length; i++) {
      const p = kids[i]; ST.setOut(p, C.day + 2, 'camp'); if (!ch(0.6 + p.hb.hunt / 200)) continue;
      const rf = rifleOf(T, p), by = rf ? T.P[RFROM] : T.P[p.hbBy.hunt], te = p.why.huntby != null && T.ei[p.why.huntby] ? p.why.huntby : -1;
      if (!by) continue;
      // (The rifle's late owner is named in x.rf, not among those it names: the dead are not in an event, law t-after-death.)
      const fe = ev('firstdeer', here(by) ? [p.id, by.id] : [p.id], { m: 2, h: 8, c: [te > 0 ? te : e], x: rf ? { rf: RFROM } : {} }); if (te < 0) T.ei[e].x.u = 1;
      p.why.firstdeer = X.hold(fe); p.hb.hunt = Math.min(100, p.hb.hunt + 10); p.n[3] = Math.min(100, p.n[3] + 20);
      if (rf) ST.giveThing(rf, p.id, 5); else ST.makeThing('deer', p.id, by.id, fe, 1); // (it is theirs now, or a first rifle of their own: S20-B, D89)
      if (here(by)) ST.bump(p, by, 8, 5);
    }
    if (ST.coarse && !wl && !T.ei[e].x.u) T.ei[e].keep = 0;
    // About one opener in a hundred: someone is shot.
    if (hunters.length >= 2 && ch(0.01 * (ST.TEST.hunt || 1))) {
      const rk = X.ranked(hunters, (p) => -p.hb.hunt - p.t[TR.nerve] / 3, 30), sh = rk[0], vic = rk.filter((p) => p !== sh)[ri(hunters.length - 1)];
      T.ei[e].x.u = 1; const dead = ch(0.12), ae = ev('huntaccident', [vic.id, sh.id], { m: 4, h: 7, c: [e], x: { dead: dead ? 1 : 0 }, f: -3 });
      sh.why.guilt = ae; sh.rep = clamp(sh.rep - 10, -100, 100); ST.mem(sh, ae, -3); X.hold(ae);
      if (dead) { const fam = vic.kids.concat(vic.sp >= 0 ? [vic.sp] : [], vic.pa); ST.die(vic, 'a hunting accident', [ae], 7); fam.forEach((id) => { const q = id >= 0 ? T.P[id] : null; if (q && here(q) && q !== sh && ch(0.6)) { ST.bump1(q, sh, -40, -30); q.why['grudge' + sh.id] = ae; } }); }
      else { X.cast(vic); ST.injure(vic, 'arm', ae); ST.mem(vic, ae, -3); if (ch(0.35)) { ST.bump1(vic, sh, -30, -20); vic.why['grudge' + sh.id] = ae; } else ST.bump1(vic, sh, -8, -4); }
    }
  };
  ST.hook('day', (C) => { if (C.m === 10 && C.dow === 6 && C.d <= 7) opener(ST.T, C); });
  // A deer on the county road after dark, in November and December (rare): a wreck at the bend.
  // (On a day of the month from a hash, S5-D: not every deer on the 1st.) As often as there are deer (S21-B, D58), and on
  // Route 9 by the feed store too.
  ST.hook('day', (C) => {
    if (C.m !== 10 && C.m !== 11) return; const T = ST.T; if (C.d !== 1 + Math.floor(ST.hashK(T.seed, 'deer', C.y, C.m) * 28) || !ch(0.06 * ST.deerX() * (ST.TEST.deer || 1))) return;
    const p = T.P[T.live[ri(T.live.length)]]; if (!here(p) || p.jail || ageAt(p, C.day) < 17 || ageAt(p, C.day) > 80 || !ST.drives(p)) return;
    const e = ST.crash(p, false, { at: ST.hashK(T.seed, 'deerat', C.y, C.m) < 0.35 ? 'route9' : 'county', h: 17 + ri(6) }); if (e > 0 && T.ei[e]) { T.ei[e].x.deer = 1; ST.verDeer(T.ei[e]); }
  });

  // ---------- Every argument starts on a porch (S5-C, R66) ----------
  // The leash law, backyard chickens, the mill trucks and the sidewalks come before the council only after something
  // happens (sim3.js's issues() no longer picks them out of the air): a dog bites the child next door, a rooster wakes the
  // street, a mill truck clips a child's bike, someone old falls on a broken sidewalk. The issue keeps the two households
  // (is.fam: the one it happened to for the rule by 30, the other against by 30, sim3.js's stance) and who brought it up
  // (is.by); voted down, it rests five years (T.council.block). A council member in a scandal whose standing falls under
  // -40 can be petitioned against, and at 30% of the grown-ups signed, recalled ('recall'), unless an election is within
  // 90 days.
  ST.INCK = { leash: 'dogbite', chickens: 'rooster', trucks: 'truckclip' }; // (the sidewalks also come up when the town has money to spare)
  // The year's budget is kept while a street is worn under 30: a fall on its sidewalk cites it.
  ST.hook('ev', (e) => { if (e.k !== 'budget') return; const T = ST.T, s = T.sts; if (!s) return; for (const k in s) if (s[k].cd < 30) { e.keep = 1; T.flags.bdg = e.i; return; } });
  const BACK = { arrived: 1, movedin: 1, boughthome: 1, builthome: 1, returned: 1, wedding: 1 };
  // The events of those kinds, picked out of the record once for one T.E (it only grows at its end, and is a new list
  // whenever small events are let go), so nobody walks sixty years of news to find the day a family came.
  const backs = (T) => { const K = ST.K(T), E = T.E; let b = K.bk; if (!b || b.E !== E) b = K.bk = { E: E, n: 0, l: [] }; for (; b.n < E.length; b.n++) if (BACK[E[b.n].k]) b.l.push(E[b.n]); return b.l; };
  ST.KCHK.push((T) => { const b = ST.K(T).bk; if (!b || b.E !== T.E) return null; const l = T.E.slice(0, b.n).filter((e) => BACK[e.k]); return l.length === b.l.length && l.every((e, i) => e === b.l[i]) ? null : 'the kept list of comings home and movings in (K.bk) differs from the record'; });
  // What a household's dog (or hens) goes back to: the dog's own event, else the family's arrival here, else the town's founding.
  const hhRoot = (T, h, pet) => {
    if (pet && pet.ev > 0 && T.ei[pet.ev]) return pet.ev;
    const ids = h.m; const lim = (h.since != null ? h.since : 0) - 1;
    const B = backs(T); for (let i = B.length - 1; i >= 0 && B[i].d >= lim; i--) { const e = B[i]; for (let j = 0; j < e.w.length; j++) if (ids.indexOf(e.w[j]) >= 0) return e.i; }
    if (T.foundEv > 0 && T.ei[T.foundEv]) return T.foundEv;
    return -1;
  };
  ST.hhRoot = hhRoot; // (the animals too, sim15.js)
  const rooster = (T, h, nb, C) => {
    const ow = ST.adults(h)[0], q = ST.adults(nb)[0]; if (!ow || !q || !(h.hens[1] > 0) || !T.ei[h.hens[1]]) return;
    const e = ev('rooster', [ow.id, q.id], { m: 1, p: nb.pl, h: 5, c: [h.hens[1]] });
    ST.bump(q, ow, -8, -4);
    if (ST.raise('chickens', e, { fam: [h.i, nb.i], by: q.id, inc: 1 })) { T.ei[e].m = 2; q.why['grudge' + ow.id] = e; } // (the morning it went to the council is kept)
  };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (h.pl < 0) { if (h.hens) ST.kset(h, 'hens').hens = null; return; }
    const l = T.L[h.pl];
    // Hens on a farm or down on Creek Rd (one household in about 20 a year that has none), a rooster among them.
    if (h.hens && h.hens[2] !== h.pl) ST.kset(h, 'hens').hens = null;
    if (!h.hens && (l.k === 'farm' || l.z === 'creek') && ch(0.004)) { const ad = ST.adults(h)[0]; if (ad) ST.kset(h, 'hens').hens = [C.day, X.hold(ev('hens', [ad.id], { m: 1, p: l.i, h: 10 })), h.pl]; }
    const nbs = h.hens ? ST.nbHH(h) : null; // (a dog and the child next door, or the hens: sim15.js, S18-C)
    if (nbs) for (let i = 0; i < nbs.length; i++) { const o = T.H[nbs[i]]; if (o && !o.gone && o.m.length && !o.hens && o.pl >= 0 && T.L[o.pl].k !== 'farm' && ch((ST.TEST.rooster || 1) / 300)) { rooster(T, h, o, C); break; } }
    // Someone over 70 on a street worn under 30 (S3-C) falls on the broken sidewalk.
    if (ST.stCd(l.st) < 30) for (let i = 0; i < h.m.length; i++) {
      const p = T.P[h.m[i]]; if (!here(p) || p.ill || p.jail || ageAt(p, C.day) < 70 || !ch(0.002 * (ST.TEST.walk || 1))) continue;
      const s = T.sts && T.sts[l.st], cz = s && s.ev > 0 && T.ei[s.ev] ? s.ev : T.flags.bdg > 0 && T.ei[T.flags.bdg] ? T.flags.bdg : -1;
      if (cz < 0) continue;
      const e = ev('sidewalkfall', [p.id], { m: 2, h: 9 + ri(8), c: [cz], x: { st: l.st } });
      p.ill = { k: 'a broken wrist', until: C.day + 30 + ri(30), ev: e, inj: 1 }; ST.injure(p, 'wrist', e); ST.mem(p, e, -2);
      const kin = p.kids.map(P).filter((q) => here(q) && ageAt(q, C.day) >= 21)[0];
      ST.raise('sidewalks', e, { fam: [h.i, -1], by: kin ? kin.id : p.id, inc: 1 });
      break;
    }
  });
  // A mill truck clips a child's bike on Mill Rd, in a month when orders are over 110 (the trucks run day and night).
  // (On a day of the month from a hash, S5-D.)
  ST.hook('day', (C) => {
    const T = ST.T, ml = T.L[T.millId], b = ml && ml.biz; if (C.d !== 1 + Math.floor(ST.hashK(T.seed, 'clip', C.y, C.m) * 28) || !b || b.closed || T.flags.millClosed || b.ord <= 110 || !ch(0.03 * (ST.TEST.clip || 1))) return;
    let cz = b.so > 0 && T.ei[b.so] ? b.so : -1;
    if (cz < 0) for (let j = T.E.length - 1; j >= 0 && T.E[j].d > C.day - 1100; j--) if (T.E[j].k === 'expand' || T.E[j].k === 'fullweeks') { cz = T.E[j].i; break; }
    if (cz < 0) return;
    const kids = []; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]], a = ageAt(p, C.day), h = HH(p); if (a >= 7 && a < 16 && here(p) && h && h.pl >= 0 && !p.ill) kids.push(p); }
    if (!kids.length) return;
    // (The houses at the west end, nearest Mill Rd, first.)
    const near = kids.filter((p) => T.L[HH(p).pl].x < 260), k = (near.length ? near : kids)[ri((near.length ? near : kids).length)];
    const e = ev('truckclip', [k.id], { m: 3, h: 15 + ri(4), c: [cz], x: { hurt: ch(0.5) ? 1 : 0 } });
    if (T.ei[e].x.hurt) { X.cast(k); ST.injure(k, 'arm', e); } ST.mem(k, e, -2);
    const par = k.pa.map((id) => (id >= 0 ? T.P[id] : null)).filter((q) => q && here(q))[0];
    const own = ml.own >= 0 && T.P[ml.own] && here(T.P[ml.own]) ? T.P[ml.own] : null;
    if (par && own) { ST.bump1(par, own, -12, -6); par.why['grudge' + own.id] = e; }
    ST.raise('trucks', e, { fam: [k.hh, own ? own.hh : -1], by: par ? par.id : -1, inc: 1 });
  });
  // A council member in a scandal (a kept event of theirs among these kinds): marked, and at the month, if the town's
  // view of them has fallen under -40 within the year, a petition goes round.
  const SCANDAL = { arrest: 1, dui: 1, embezzle: 1, jailed: 1, confessed: 1, charged: 1, fight: 1, killing: 1, outburst: 1, slander: 1 };
  ST.hook('ev', (e) => {
    if (!SCANDAL[e.k] || !e.w.length) return; const T = ST.T, c = T.council; if (!c || !c.seats) return;
    for (let i = 0; i < e.w.length && i < 2; i++) if (c.seats.indexOf(e.w[i]) >= 0) { const p = T.P[e.w[i]]; p.why.scandal = X.hold(e.i); }
  });
  // The day of the nearest regular election (the first Tuesday after the first Monday of November, in an even year).
  const elecDay = (y) => { const d = ST.dnum(y, 10, 2), w = ST.ymd(d).dow; return d + ((2 - w + 7) % 7); };
  ST.nearElection = (day) => { const y = ST.ymd(day).y; for (let k = y - 1; k <= y + 1; k++) if (k % 2 === 0 && Math.abs(elecDay(k) - day) < 90) return true; return false; };
  ST.hook('month', (C) => {
    const T = ST.T, c = T.council; if (!c || !c.seats) return;
    for (let i = 0; i < c.seats.length; i++) {
      const o = T.P[c.seats[i]]; if (!o || !here(o)) continue; const s = o.why.scandal;
      if (s == null || !T.ei[s] || C.day - T.ei[s].d > 365 || o.rep >= -40 || o.why.petition === s) continue;
      o.why.petition = s; petition(T, o, s, C); break;
    }
  });
  const petition = (T, o, s, C) => {
    const ad = [], sg = [];
    for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (q !== o && here(q) && !q.jail && ageAt(q, C.day) >= 18) ad.push(q); }
    for (let i = 0; i < ad.length; i++) { const q = ad[i]; if (-ST.aff(q, o) + (-o.rep - 40) / 2 + (ST.rnd() - 0.5) * 40 > 15) sg.push(q); }
    if (sg.length < 5) return;
    const rk = X.ranked(sg, (q) => -ST.aff(q, o) + q.t[TR.nerve] / 2, 20), lead = rk[0];
    const pe = ev('petition', [lead.id, o.id], { m: 3, c: [s], x: { rc: o.id, n: sg.length, of: ad.length, sg: rk.slice(0, 30).map((q) => q.id) } });
    ST.bump1(o, lead, -20, -10); o.why['grudge' + lead.id] = pe;
    if (sg.length >= 0.3 * ad.length && !ST.nearElection(C.day)) ST.todo(C.day + 30, 'recall', { id: o.id, ev: pe });
  };
  (ST.TODO = ST.TODO || {}).recall = (t) => {
    const T = ST.T, C = ST.C, c = T.council, o = T.P[t.id]; if (!o || !here(o) || c.seats.indexOf(o.id) < 0 || !T.ei[t.ev]) return;
    let yes = 0, no = 0;
    for (let i = 0; i < T.live.length; i++) { const v = T.P[T.live[i]]; if (v === o || !here(v) || v.jail || ageAt(v, C.day) < 18) continue; if (-ST.aff(v, o) + (-o.rep) / 3 + (ST.rnd() - 0.5) * 40 > 5) yes++; else no++; }
    const out = yes > no, wasM = c.mayor === o.id, hall = T.L.find((l) => l.k === 'hall');
    const e = ev('recall', [o.id], { m: out ? 4 : 3, p: hall ? hall.i : undefined, h: 21, c: [t.ev], x: { yes: yes, no: no, out: out ? 1 : 0, mayor: wasM ? 1 : 0 }, f: out ? -2 : 1 });
    if (out) { c.seats = c.seats.filter((id) => id !== o.id); if (wasM) c.mayor = -1; (c.dec = c.dec || []).push(o.id); ST.kset(T, 'seatGap').seatGap = 1; o.rep = clamp(o.rep - 10, -100, 100); o.n[3] = Math.max(0, o.n[3] - 30); ST.mem(o, e, -3); }
    else o.rep = clamp(o.rep + 5, -100, 100);
  };

  // ---------- The calendar fingerprint (S5-D, Y11) ----------
  // Ordinary life falls on the right days of the year and the week, and no day carries a pile of events only because
  // the code runs there. The tables (D.WEDMO, D.WEDDOW, D.CONMO, D.DMO) are in data.js; tests/life.js holds the town to
  // them (bmo-q3, bmo-peak, wmo, wsat, dmo, jan1, dow-flat).
  // A month's factor for conceptions ('con') or for the deaths of people 60 and over ('die'): the table's, scaled by the
  // tuning desk's amplitude (1 the real table, 0 flat). Mean 1 over the twelve months, so a year's totals do not move.
  ST.cal = (k, m) => { const t = k === 'con' ? D.CONMO : D.DMO, a = k === 'con' ? ST.TUNE.conmo.v : ST.TUNE.dmo.v; return 1 + (t[m] - 1) * a; };
  const WEDHOL = { xmas: 1, thanks: 1, easter: 1, newyear: 1 };
  const wedRow = (y) => { const R = D.WEDMO; let r = R[0][1].w; for (let i = 0; i < R.length; i++) if (R[i][0] <= y) r = R[i][1].w; return r; };
  // The wedding day for a couple engaged on day e0 (ST.C.day), from the day d the engagement rolled: pure, no dice.
  // A month is kept as (its weight / the year's heaviest) to the power 1.5, else the wedding moves on to one of the next
  // five months in proportion to their weights squared (the plan's "the heaviest of the next five" put three weddings in
  // ten in June, where real Junes hold one in eight; plain weights left June to October ten points under the table), never more
  // than 300 days past the engagement; then the weekday (mostly Saturday) from D.WEDDOW, the first on or after it, and
  // never Christmas Day, Thanksgiving, Easter or New Year's Day (a week on).
  ST.wedDay = (d, p, q, e0) => {
    const T = ST.T, start = e0 != null ? e0 : ST.C.day, c = ST.ymd(d), w = wedRow(c.y);
    let mx = 0; for (let i = 0; i < 12; i++) if (w[i] > mx) mx = w[i];
    const u1 = ST.hashK(T.seed, p.id, q.id, 'wm'), f = Math.pow(w[c.m] / mx, 1.5);
    if (u1 >= f) {
      let sum = 0; for (let j = 1; j <= 5; j++) sum += w[(c.m + j) % 12] * w[(c.m + j) % 12];
      let t = (u1 - f) / (1 - f) * sum, j = 1;
      for (; j < 5; j++) { t -= w[(c.m + j) % 12] * w[(c.m + j) % 12]; if (t < 0) break; }
      const m = c.m + j, nd = ST.dnum(c.y + Math.floor(m / 12), m % 12, 1);
      if (nd <= start + 300) d = nd;
    }
    const u2 = ST.hashK(T.seed, p.id, q.id, 'wd'), W = D.WEDDOW;
    let dow = 6; for (let i = 0, a = u2; i < 7; i++) { a -= W[i]; if (a < 0) { dow = i; break; } }
    d += (dow - ST.ymd(d).dow + 7) % 7;
    while (WEDHOL[ST.hol(d)]) d += 7;
    return d;
  };
  // The yearly turns that name people, each on its own day of the year: everyone ever in the town (ST.awayYear does
  // nothing for those here or dead, ST.moveAway1 nothing for those away) by ST.hashK(T.seed, p.id, year), every household
  // (ST.moveAwayHH, ST.sendHomeYear) by ST.hashK(T.seed, 'h', h.i, year), and the bypass's toll on Main St (sim3.js
  // ST.highway) by ST.hashK(T.seed, 'hwy', year), farms coming back or sold (sim4.js X.farms, 'farm') and a wrong
  // conviction owned up to (X.conscience, 'cons') the same way. Before S5-D all of it ran on January 1. Kept in ST.K(T).awd for the
  // year (never saved): built from the ids on the first day it is asked for, people and households added to the lists
  // since are put in their buckets as they come, so a town reopened in June and one left running hold the same buckets.
  ST.calDays = (T, y) => {
    const K = ST.K(T); let A = K.awd;
    if (!A || A.y !== y) A = K.awd = { y: y, p: {}, np: 0, h: {}, nh: 0, hwy: Math.floor(ST.hashK(T.seed, 'hwy', y) * 365), farm: Math.floor(ST.hashK(T.seed, 'farm', y) * 365), cons: Math.floor(ST.hashK(T.seed, 'cons', y) * 365) };
    for (; A.np < T.P.length; A.np++) { const d = Math.floor(ST.hashK(T.seed, A.np, y) * 365); (A.p[d] || (A.p[d] = [])).push(A.np); }
    for (; A.nh < T.H.length; A.nh++) { const d = Math.floor(ST.hashK(T.seed, 'h', A.nh, y) * 365); (A.h[d] || (A.h[d] = [])).push(A.nh); }
    return A;
  };
  // Favors owed by the dead are let go on the person's day, and the dead are owed nothing (night issues #16-18 and
  // #25-30: p.fv and p.fe grew for ever with every death). Never rolls.
  const favTidy = (T, p) => {
    if (p.fv) { for (const k in p.fv) { const o = T.P[+k]; if (!o || o.d) delete p.fv[k]; } if (!Object.keys(p.fv).length) p.fv = null; }
    if (p.fe) { for (const k in p.fe) { const o = T.P[+k]; if (!o || o.d) delete p.fe[k]; } if (!Object.keys(p.fe).length) p.fe = null; }
  };
  ST.hook('die', (p) => { p.fv = null; p.fe = null; });
  ST.hook('day', (C) => {
    const T = ST.T, A = ST.calDays(T, C.y), ps = A.p[C.doy], hs = A.h[C.doy], old = ST.upSkip(T, C, true); // (a save from before S5-D had them on January 1)
    if (ps) for (let i = 0; i < ps.length; i++) { const p = T.P[ps[i]]; if (p.d) continue; favTidy(T, p); if (old) continue; if (p.aw) ST.awayYear(p); else { ST.moveAway1(p); if (ST.dreamYear) ST.dreamYear(p); } }
    if (hs && !old) for (let i = 0; i < hs.length; i++) { const h = T.H[hs[i]]; ST.moveAwayHH(h); ST.sendHomeYear(T, h); }
    if (old) return;
    if (C.doy === A.hwy) ST.highway();
    if (C.doy === A.farm) X.farms();
    if (C.doy === A.cons) X.conscience();
  });
  ST.KCHK.push((T) => {
    const A = ST.K(T).awd; if (!A) return null;
    for (const d in A.p) for (let i = 0; i < A.p[d].length; i++) { const id = A.p[d][i]; if (Math.floor(ST.hashK(T.seed, id, A.y) * 365) !== +d) return 'the calendar bucket holds ' + id + ' on the wrong day'; }
    return A.np > T.P.length || A.nh > T.H.length ? 'the calendar buckets hold people or homes the town does not have' : null;
  });

  // ---------- New towns and old saves ----------
  const init0 = X.init;
  X.init = (T) => { init0(T); T.wxl = ''; T.tg = {}; T.council.block = {}; };
  // Data version 10 (S4): the weather log starts with today, and tomorrow is today's weather again (no dice).
  X.VSTEP[10] = (T) => {
    if (T.wxl == null) { T.wxl = T.wx && T.wx.k ? ST.wxChar(T.wx) : ''; ST.kset(T, 'wxd').wxd = T.day; }
    if (!T.wxn && T.wx) ST.kset(T, 'wxn').wxn = { a: (T.wx.a || 0) * 0.7, hi: T.wx.hi, lo: T.wx.lo, wet: T.wx.wet || 0, k: T.wx.k || 'clear', snow: T.wx.snow || 0, sf: T.wx.sf || 0, d: T.day + 1 };
  };
  // Data version 11 (S5): no family tables yet (the first Thanksgiving picks the hosts), no issue resting yet.
  X.VSTEP[11] = (T) => { if (!T.tg) T.tg = {}; if (T.council && !T.council.block) T.council.block = {}; for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; if (p.d) { p.fv = null; p.fe = null; } } }; // (and the dead are owed no favors, S5-D)
  X.VMAX = 11;

  (ST.simLoaded = ST.simLoaded || {}).sim8 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
