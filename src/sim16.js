// Small Town: shops (PLAN-REAL S14). S14-A: the shop's real books and the owner's share (D60), opening hours, who opens and
// who closes, a note on the door, and the drawer that comes up short (D67). S14-B: what is on the shelves (D62), who it comes
// from and the truck that brings it (D68), the menu, the day's special and the dish one cook is known for (D64). S14-C: what
// each regular always has, and who knows it (D63).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, P = ST.P, HH = ST.HH, ch = ST.ch, ri = ST.ri, rnd = ST.rnd, ev = ST.ev, here = ST.here, clamp = ST.clamp;

  // ---------- The month's books (D60) ----------
  // businesses() (sim3.js) decides a shop's month on the shop's own day: what it took over and above the goods it sold
  // (net), its wages and its upkeep. ST.ownerPay pays the owner a share of what is left into the owner's household, and
  // nothing when nothing is left: b.dw (this month's share; X.hhMoney counts it as the owner's pay, already received) and
  // b.tn [the day of the last month with nothing, its 'tooknothing' event]. ST.shopBook writes the month into the daybook
  // (l.db, sim13.js) by the columns of D.DB: the goods go in and out at cost (D.BOOKS), so sales look like a shop's sales
  // and the till moves by the same dollars; the power bill is the part of the upkeep that follows the weather.
  const SHARE = 0.6, DRY = 3650;
  ST.ownerPay = (pl, owner, got) => {
    const b = pl.biz, h = owner ? HH(owner) : null;
    if (!h) { if (b.dw) b.dw = 0; return 0; }
    const d = Math.max(0, Math.round(got * SHARE));
    if (d) ST.mv('b', pl, 'h', h, d, 'ownerpay');
    ST.kset(b, 'dw').dw = d;
    if (!d && pl.k !== 'farm') nothing(pl, owner); // (a farm's winter leaves nothing every year: no story)
    return d;
  };
  // The first month in ten years the owner took nothing home: a small event that says why, kept for a closing to cite.
  const nothing = (pl, owner) => {
    const C = ST.C, b = pl.biz, tn = b.tn;
    if (tn && C.day - tn[0] < DRY) { tn[0] = C.day; return; }
    const c = shopCause(pl, owner);
    ST.kset(b, 'tn').tn = [C.day, c > 0 ? X.hold(ev('tooknothing', [owner.id], { m: 1, p: pl.i, c: [c], f: -2 })) : -1];
  };
  // What is hurting a shop most right now, as an event on record: hard times, the bypass, a store that took its trade
  // (hardCause, sim3.js), else something at the shop or the mill in the last half year, else the day it opened.
  const HURT = { layoffs: 1, shortweeks: 1, strike: 1, millnotice: 1, millclosed: 1, blizzard: 1, flood: 1, tornado: 1 }, ATPL = { fire: 1, burglary: 1, theft: 1, scattered: 1, caughtdrawer: 1, tookover: 1 };
  const shopCause = ST.shopCause = (pl, owner) => {
    const T = ST.T, C = ST.C, hc = ST.hardCause(pl); for (let i = 0; i < hc.length; i++) if (hc[i] > 0 && T.ei[hc[i]]) return hc[i];
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 183; i--) { const e = T.E[i]; if ((HURT[e.k] && e.d <= C.day) || (e.p === pl.i && ATPL[e.k]) || ((e.k === 'opened' || e.k === 'rivalopen') && e.p !== pl.i && T.L[e.p] && T.L[e.p].k === pl.k)) return e.i; }
    const o = [pl.biz.ev, owner && owner.why.biz].find((x) => x > 0 && T.ei[x]); return o || -1;
  };
  const COLD = { 11: 1, 0: 1, 1: 1 }, HOT = { 6: 1, 7: 1 };
  // The power bill's season: the dark cold months, the heat of the summer, and each bitter or burning day of the last four weeks.
  const season = (T, C) => { const s = COLD[C.m] ? 1.3 : HOT[C.m] ? 1.05 : 0.85, w = T.wxl || ''; let n = 0; for (let i = Math.max(0, w.length - 28); i < w.length; i++) { const k = w.charCodeAt(i); if (k === 99 || k === 104 || k === 105) n++; } return s + 0.03 * n; };
  // What is owed on the place: its own loan, the bank's loan the owner took out for it, and what is owed on a farm's land.
  ST.shopDebt = (pl, owner) => { const h = owner ? HH(owner) : null; return Math.round((pl.biz.loan || 0) + (h ? ST.shopOwed(h) + (pl.k === 'farm' ? h.fd || 0 : 0) : 0)); };
  ST.shopBook = (pl, net, wages, up, draw, owner, frt) => { // frt: what more it paid for goods from Milford (S14-B, D68)
    const bk = D.BOOKS[pl.k], goods = Math.max(0, Math.round(net * bk[0] / (1 - bk[0]))), sales = net + goods, pw = Math.min(up, Math.round(up * bk[1] * season(ST.T, ST.C)));
    X.dbAdd(pl, 'i', sales, 'o', goods + frt + wages + up + draw, 's', pl.biz.staff.length, 'g', goods + frt);
    X.dbAdd(pl, 'w', wages, 'p', pw, 't', draw, 'd', ST.shopDebt(pl, owner)); if (pl.k !== 'farm') X.dbAdd(pl, 'b', pl.biz.pr || 100);
    if (ST.TEST.takings) ST.TEST.takings(pl, sales);
    if (ST.TEST.books) ST.TEST.books(pl, { i: sales, g: goods, w: wages, p: pw, u: up - pw, t: draw, net: net });
  };

  // ---------- Hours, and who opens (D67) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // D.HOURS[kind]: [opens, shuts, days, Sundays]. Nothing of it is saved: ST.shopDays (the days of the week a shop is open)
  // and the week's roster are worked out from the staff, their years there and a hash of the place, and kept in
  // ST.K(T).ros by lot while the staff, the owner and the days stay the same.
  ST.shopDays = (T, l) => {
    const H = D.HOURS[l.k]; let d = H[2]; const r = H[3]; if (!r) return d;
    const o = l.own >= 0 ? T.P[l.own] : null, old = !!o && o.t[TR.trad] > 60;
    if (r === 3 || (r === 2 && !old) || (r === 4 && T.flags.sundays) || (r === 1 && !old && ST.hashK(T.seed, l.i, l.biz.open, 'sun') < ST.WY(ST.year(T.day)).sunday)) d |= 1;
    return d;
  };
  const NONE = [];
  // One week: by[id] = 14 numbers, from and to for each weekday (0 and 0 when off).
  const build = (T, l, days) => {
    const H = D.HOURS[l.k], o = H[0], c = H[1], long = c - o > 9, by = {}, crew = [], h = Math.floor(ST.hashK(T.seed, l.i, 'ros') * 7), open = [];
    for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p && p.job && p.id !== l.own) crew.push(p); }
    crew.sort((a, b) => a.job.since - b.job.since || a.id - b.id);
    for (let d = 0; d < 7; d++) if (days & (1 << d)) open.push(d);
    const own = l.own >= 0 ? l.own : -1, wk = open.filter((d) => d !== 6), n = crew.length;
    crew.forEach((p) => { by[p.id] = new Array(14).fill(0); }); if (own >= 0) by[own] = new Array(14).fill(0);
    open.forEach((d) => {
      const on = [];
      // Five days a week each: two off in a row at a place open every day, one weekday at a place open six.
      crew.forEach((p, i) => { const off = open.length === 7 ? (h + i * 2) % 7 === d || (h + i * 2 + 1) % 7 === d : open.length === 6 ? wk[(h + i) % wk.length] === d : false; if (!off) on.push([p.id, (i + h) % 2]); });
      // The owner is there every day it is open, but for Sundays with somebody to mind the place.
      if (own >= 0 && !(d === 0 && on.length)) on.push([own, on.length ? 1 - on[0][1] : 0]);
      if (!on.length) on.push([crew.length ? crew[0].id : -1, 0]);
      if (on[0][0] < 0) return;
      const sh = on.map((x) => (!long ? [o, c] : x[1] ? [c - 8, c] : [o, o + 8]));
      // Somebody unlocks the door and somebody locks it, and no hour in between is left with nobody.
      let a = 0, z = 0; for (let i = 1; i < sh.length; i++) { if (sh[i][0] < sh[a][0]) a = i; if (sh[i][1] > sh[z][1]) z = i; }
      sh[a][0] = o; sh[z][1] = c;
      on.forEach((x, i) => { by[x[0]][d * 2] = sh[i][0]; by[x[0]][d * 2 + 1] = sh[i][1]; });
    });
    return by;
  };
  const rosterWk = (T, l) => {
    const K = ST.K(T), m = K.ros || (K.ros = {}), b = l.biz; let r = m[l.i];
    if (r && r.staff === b.staff && r.n === b.staff.length && r.own === l.own && r.k === l.k) { if (r.day === T.day) return r; const d = ST.shopDays(T, l); if (d === r.days) { r.day = T.day; return r; } }
    const days = ST.shopDays(T, l);
    return (m[l.i] = { staff: b.staff, n: b.staff.length, own: l.own, k: l.k, day: T.day, days: days, by: build(T, l, days) });
  };
  ST.KCHK.push((T) => { const m = ST.K(T).ros; for (const i in m) { const l = T.L[i], r = m[i]; if (!l.biz || l.biz.closed || !D.HOURS[l.k] || r.staff !== l.biz.staff || r.n !== l.biz.staff.length || r.own !== l.own || r.k !== l.k) continue; if (JSON.stringify(r.by) !== JSON.stringify(build(T, l, r.days))) return 'the kept roster of ' + ST.plName(l) + ' differs from a rebuild'; } return null; });
  // A shop with hours and a roster (not the farms, the mill or the town's own places).
  ST.hasHours = (l) => !!(l && D.HOURS[l.k] && l.biz && !l.biz.closed && !l.biz.pub);
  // p's shift at their shop on this day of the week: from + to * 64, or 0 when off.
  ST.rosterOf = (T, l, p, dow) => { const a = rosterWk(T, l).by[p.id]; return a ? a[dow * 2] + a[dow * 2 + 1] * 64 : 0; };
  // The shift p works on the first day they work (Tuesday if they can): what a usual or the dog is fitted around.
  ST.shiftUsual = (T, l, p) => { const a = rosterWk(T, l).by[p.id]; if (a) for (let i = 0; i < 7; i++) { const d = (i + 2) % 7; if (a[d * 2 + 1]) return [a[d * 2], a[d * 2 + 1]]; } return [D.HOURS[l.k][0], D.HOURS[l.k][1]]; };
  // The hours of every shop on one day, for whereIs (sim5.js): [lot] -> from + to * 64, 1 when shut all day (nobody is there
  // at any hour), with 4096 more for a bar that was open past midnight; undefined for a place with no hours. .s: the shops
  // shut for a funeral, by lot: [from, to], or null.
  ST.hoursOn = (T, day, dow) => {
    const K = ST.K(T); let s = K.shops; if (!s || s.lv !== K.lv || s.n !== T.L.length) { s = K.shops = { lv: K.lv, n: T.L.length, a: [] }; for (let i = 0; i < T.L.length; i++) if (ST.hasHours(T.L[i])) s.a.push(i); }
    const o = []; o.s = null;
    for (let i = 0; i < s.a.length; i++) {
      const l = T.L[s.a[i]], b = l.biz; if (!ST.hasHours(l)) continue; const H = D.HOURS[l.k], d = rosterWk(T, l).days;
      o[l.i] = (d & (1 << dow) ? H[0] + H[1] * 64 : 1) + (H[1] > 24 && d & (1 << ((dow + 6) % 7)) ? 4096 : 0);
      if (b.shut && b.shut[0] === day) (o.s || (o.s = {}))[l.i] = [b.shut[2], b.shut[3]];
    }
    return o;
  };
  ST.KCHK.push((T) => { const K = ST.K(T), s = K.shops; if (!s || s.lv !== K.lv || s.n !== T.L.length) return null; const a = []; for (let i = 0; i < T.L.length; i++) if (ST.hasHours(T.L[i])) a.push(i); return a.join() === s.a.join() ? null : 'the kept list of shops with hours differs from a rebuild'; });
  // The day's hours of a shop: { o, c } or null when it is shut all day; hol: the holiday, if one. Pure.
  ST.shopHours = (T, l, day) => {
    const c = ST.ymd(day), hol = ST.hol ? ST.hol(day, c) : null, H = D.HOURS[l.k]; if (!(rosterWk(T, l).days & (1 << c.dow)) || (hol && ST.holOff(l.k, hol))) return null;
    return { o: H[0], c: hol === 'xmaseve' && !ST.HOLOFFK[l.k] ? Math.min(17, H[1]) : H[1], shut: l.biz.shut && l.biz.shut[0] === day ? [l.biz.shut[2], l.biz.shut[3]] : null };
  };
  ST.shopOpen = (T, l, day, hour) => { const h = ST.shopHours(T, l, day); return !!h && hour >= h.o && hour < h.c && !(h.shut && hour >= h.shut[0] && hour < h.shut[1]); };
  // Who works on a day, whoever unlocks the door first: [{ id, from, to }]. Pure.
  ST.roster = (T, l, day) => {
    if (!ST.shopHours(T, l, day)) return NONE; const dow = ST.ymd(day).dow, by = rosterWk(T, l).by, out = [];
    for (const id in by) { const a = by[id]; if (a[dow * 2 + 1]) out.push({ id: +id, from: a[dow * 2], to: a[dow * 2 + 1] }); }
    return out.sort((a, b) => a.from - b.from || a.to - b.to || a.id - b.id);
  };

  // A death close to a shop (its owner's family, or somebody who worked there ten years or more): on the day of the
  // funeral the door is locked for three hours with a note on it. b.shut = [the day, the 'closedfor' event, from, to].
  // Play only.
  const CLOSE = { parent: 1, child: 1, sibling: 1 };
  const shutFor = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p); if (!p || !T.ei[t.ev]) return;
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (!ST.hasHours(l) || !(rosterWk(T, l).days & (1 << C.dow))) continue;
      const o = l.own >= 0 ? T.P[l.own] : null;
      if (!(o && here(o) && (p.wid0 === o.id || CLOSE[ST.kin(o, p)])) && !(p.last && p.last.pl === i && p.last.yrs >= 10 && p.last.cut == null)) continue;
      const H = D.HOURS[l.k], a = Math.max(H[0], t.hr === 14 ? 13 : 10), z = Math.min(H[1], t.hr === 14 ? 16 : 13); if (z - a < 1) continue;
      ST.kset(l.biz, 'shut').shut = [C.day, ev('closedfor', o && here(o) ? [p.id, o.id] : [p.id], { m: 1, p: i, h: a, c: [t.ev], x: { a: a, z: z }, f: -1 }), a, z];
      ST.K(T).wd = null; // whereIs looks the day up again
    }
  };
  { const f0 = ST.funeral; ST.funeral = (t) => { const r = f0(t); if (!ST.coarse) shutFor(t); return r; }; }

  // ---------- The drawer (D67) ----------
  // Someone behind the counter whose honesty is under 30 and who is short of money (a household with next to nothing put by, drinking
  // hard, or on the pills) takes a little on their shifts: b.short { their id: how many times }. The owner counts the
  // drawer every night; after three short nights on one person's shifts, a sharp owner (wit / 150 a month) knows
  // ('drawershort') and asks somebody, the one trusted least first. Asked wrongly, somebody honest is hurt ('accused');
  // asked rightly, the next time ends it ('caughtdrawer': let go, and now and then the police). b.sus: { e: the
  // 'drawershort' events, n: who was cleared, id: who it is thought to be }. Once a month a shop, from businesses().
  const TROUBLE = ['pills', 'drinking', 'divorce', 'grief'], HTROUBLE = ['broke', 'tight'], POOR = 6000; // (the plan's "in the red" was true of one dishonest hand's month in a hundred)
  const strait = (T, p) => { // the money trouble, as an event on record, or -1
    const h = HH(p); if (!h || p.t[TR.honest] >= 30 || !(h.sav < POOR || p.drink >= 2 || p.pill >= 1)) return -1;
    if (h.sav < POOR) for (let i = 0; i < 2; i++) { const e = h.why[HTROUBLE[i]]; if (e > 0 && T.ei[e]) return e; }
    for (let i = 0; i < 4; i++) { const e = p.why[TROUBLE[i]]; if (e > 0 && T.ei[e]) return e; }
    return -1;
  };
  ST.drawerMonth = (pl, owner) => {
    const T = ST.T, C = ST.C, b = pl.biz, S = b.staff; let th = null;
    if (b.short) { let n = 0; for (const id in b.short) { if (S.indexOf(+id) < 0) { const o = {}; for (const k in b.short) if (k !== id) o[k] = b.short[k]; b.short = o; } else n++; } if (!n) { ST.kdel(b, 'short'); if (b.sus) ST.kdel(b, 'sus'); } }
    for (let i = 0; i < S.length; i++) {
      const p = T.P[S[i]]; if (p.t[TR.honest] >= 30 || p.id === owner.id) continue;
      const cz = strait(T, p); if (cz < 0 || !ch(0.7)) continue;
      const amt = 20 + 10 * ri(9); ST.mv('b', pl, 'h', HH(p), amt, 'drawer'); X.dbAdd(pl, 'o', amt);
      const o = b.short || {}; o[p.id] = (o[p.id] || 0) + 1; ST.kset(b, 'short').short = o;
      if (o[p.id] >= 3 && (!th || o[p.id] > o[th.p.id])) th = { p: p, cz: cz, amt: amt };
    }
    if (!th || !ch(owner.t[TR.wit] / 150)) return;
    const p = th.p, s = b.sus || { e: [], n: [], id: -1 };
    if (s.id === p.id) return caught(pl, owner, p, s, th);
    const de = X.hold(ev('drawershort', [owner.id], { m: 1, p: pl.i, h: Math.min(22, D.HOURS[pl.k][1]), c: [th.cz], x: s.e.length ? { n: th.amt, by: p.id, ag: 1 } : { n: th.amt, by: p.id }, f: -1 }));
    s.e.push(de); if (s.e.length > 4) s.e.shift();
    // Whom the owner asks: whoever is trusted least, with some luck; the one whose shifts come up short a little sooner.
    const sus = S.map((id) => T.P[id]).filter((q) => q !== p && s.n.indexOf(q.id) < 0).concat([p]);
    let w = null, wv = -1e9; for (let i = 0; i < sus.length; i++) { const v = -ST.aff(owner, sus[i]) + (sus[i] === p ? 25 : 0) + rnd() * 60; if (v > wv) { wv = v; w = sus[i]; } }
    if (w === p) s.id = p.id;
    else {
      const e = ev('accused', [w.id, owner.id], { m: 1, p: pl.i, h: Math.min(22, D.HOURS[pl.k][1]), c: [de], f: -2 });
      ST.bump(owner, w, -5, -5); ST.bump(w, owner, -20, -15); if (ST.aff(w, owner) < -20) w.why['grudge' + owner.id] = X.hold(e);
      s.n.push(w.id); if (s.n.length > 6) s.n.shift();
    }
    ST.kset(b, 'sus').sus = s;
  };
  const caught = (pl, owner, p, s, th) => {
    const T = ST.T, b = pl.biz, kin = !!ST.kin(owner, p) || owner.sp === p.id, n = b.short[p.id], court = !kin && ch(0.4);
    const e = ev('caughtdrawer', [p.id, owner.id], { m: 3, p: pl.i, h: Math.min(22, D.HOURS[pl.k][1]), c: s.e.concat([th.cz]), x: { n: n, ct: court ? 1 : 0 }, f: -3 });
    p.why.theft = e; p.rep = clamp(p.rep - (kin ? 6 : 20), -100, 100);
    if (!kin) { const r = ST.rumor('theft', [p.id], e, [p.id, owner.id]); if (r) ST.goPub(r); }
    ST.lose(p, 'fired', [e]); ST.bump(owner, p, kin ? -20 : -50, -50); ST.bump(p, owner, -15, -15);
    if (court) { const k = X.caseOpen('theft', e, p.id, owner.id, pl.i); k.sus = [p.id]; k.pts = 1.15 + rnd() * 0.6; }
    const o = {}; let m = 0; for (const k in b.short) if (+k !== p.id) { o[k] = b.short[k]; m++; }
    if (m) b.short = o; else ST.kdel(b, 'short');
    ST.kdel(b, 'sus');
  };

  // ---------- The shelves (D62) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // What is left of a good (D.GOODS[kind]) is worked out when it is asked for: full on the day its truck comes, then an
  // ordinary day's trade less each day. b.st = [day, left, left, ...] is there only after a run on the shelves, until the
  // next truck; a shop without it has had ordinary days. Goods are counted, never saved one by one.
  // The truck: one weekday for each supplier (Monday to Friday), the next day the road is open when it is deep snow, ice or
  // the town is snowed shut. A bakery bakes every morning.
  const NOROAD = { S: 1, i: 1 };
  ST.truckDow = (T, l, key) => 1 + Math.floor(ST.hashK(T.seed, l.i, key, 'truck') * 5);
  ST.supRow = (l, key) => { const S = D.SUPPLY[l.k] || []; for (let i = 0; i < S.length; i++) if (S[i][0] === key) return i; return S.length - 1; };
  // The last day up to `day` a truck got through with this good. Pure.
  ST.lastTruck = (T, l, key, day) => {
    if (l.k === 'bakery') return day;
    const r = D.SUPPLY[l.k][ST.supRow(l, key)], dd = ST.truckDow(T, l, r ? r[0] : 'all'), dow = ST.ymd(day).dow;
    for (let b = (dow - dd + 7) % 7; b < 28; b += 7) { let x = day - b; while (x <= day && (NOROAD[ST.wxOn(x, T)] || ST.shutOn(x, T))) x++; if (x <= day) return x; }
    return day - 7;
  };
  // An ordinary day's trade in a good, and how much of it the shop has when the truck has just been: a week and two thirds of
  // it, less when the till is thin. Pure.
  const aDay = (T, g) => g[4] * T.live.length / 9000;
  ST.shelfFull = (T, l, g) => { const c = l.biz.cash; return Math.max(2, Math.ceil(aDay(T, g) * (l.k === 'bakery' ? 1.5 : 12) * (c < 0 ? 0.6 : c < 4000 ? 0.8 : 1))); };
  // Now and then the truck brings the grocery more of something than it can sell (a fifth of its goods in any week, by hash of
  // the truck's day): six tenths of a full shelf over, and the diner's kitchen gets it cheap (ST.special).
  ST.shelf = (T, l, i, day) => {
    const g = D.GOODS[l.k][i], tr = ST.lastTruck(T, l, g[0], day), st = l.biz.st, run = !!st && st[0] >= tr && st[0] <= day, f = run ? 0 : ST.shelfFull(T, l, g);
    const n = Math.round((run ? st[i + 1] : l.k === 'grocery' && ST.hashK(T.seed, l.i, tr, g[0], 'over') < 0.2 ? f * 1.6 : f) - aDay(T, g) * (day - (run ? st[0] : tr)));
    return Math.max(run ? 0 : 1, n);
  };
  const hasTag = (g, tag) => g[5] !== '' && (' ' + g[5] + ' ').indexOf(' ' + tag + ' ') >= 0;
  ST.goodTag = hasTag;
  // A day that empties shelves: the first open day of deep snow or ice, a sudden bitter cold, the third day over 95, opening day
  // of deer season, the last Saturday of August. Only on such a day does anything roll or get written. What sells out is not
  // there again until its truck comes; the ordinary trade in it goes to Milford until then (b.sx, dollars of sales more or
  // less than an ordinary month, into the month's takings in businesses()). In the town's past only the storms on record count.
  const STORMK = { blizzard: 3, icestorm: 1, recordwx: 2, snowday: 1 };
  const stormEv = (T, C) => { let b = -1, v = 0; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 4; i--) { const e = T.E[i], w = e.k === 'recordwx' ? (e.x.k === 'snow' || e.x.k === 'lo' ? 2 : 0) : STORMK[e.k] || 0; if (w > v) { v = w; b = e.i; } } return b; };
  const runOn = (T, C, tags, cause) => {
    const out = [], day = C.day;
    for (let n = 0; n < T.L.length; n++) {
      const l = T.L[n], G = D.GOODS[l.k]; if (!G || !ST.hasHours(l)) continue;
      let any = false; for (let i = 0; i < G.length && !any; i++) for (let t = 0; t < tags.length; t++) if (hasTag(G[i], tags[t])) any = true;
      if (!any) continue; const hr = ST.shopHours(T, l, day); if (!hr) continue;
      const left = G.map((g, i) => ST.shelf(T, l, i, day)), gone = []; let sx = 0;
      for (let i = 0; i < G.length; i++) {
        const g = G[i]; let m = 0; for (let t = 0; t < tags.length; t++) if (hasTag(g, tags[t])) m = Math.max(m, D.RUNX[tags[t]]);
        if (!m) continue;
        const per = aDay(T, g), want = Math.max(1, Math.round(per * m * (0.45 + rnd() * 0.9))), have = left[i], sold = Math.min(have, want), px = g[3] * (l.biz.pr || 100) / 100;
        left[i] = have - sold; if (tags[0] !== 'opener') sx += Math.max(0, sold - per) * px; // (what the hunters buy is already counted, opener(), sim8.js)
        if (left[i] > 0 || have < 1) continue;
        const wait = (ST.truckDow(T, l, (D.SUPPLY[l.k][ST.supRow(l, g[0])] || ['all'])[0]) - C.dow + 7) % 7 || 7, lost = per * wait * px;
        sx -= lost; T.leak += Math.round(lost);
        gone.push([g[0], Math.min(hr.c - 1, hr.o + Math.max(1, Math.floor((hr.c - hr.o) * have / want))), hasTag(g, 'es') ? 1 : 0]);
      }
      ST.kset(l.biz, 'st').st = [day].concat(left); if (Math.round(sx)) ST.kset(l.biz, 'sx').sx = (l.biz.sx || 0) + Math.round(sx);
      if (gone.length) { gone.sort((a, b) => b[2] - a[2] || a[1] - b[1]); out.push([l, gone]); }
    }
    if (!out.length) return;
    out.sort((a, b) => b[1][0][2] - a[1][0][2] || a[1][0][1] - b[1][0][1] || a[0].i - b[0].i);
    const storm = tags[0] === 'storm'; let ck = cause > 0 && T.ei[cause] ? T.ei[cause].k : '';
    for (let i = 0; i < out.length; i++) {
      const l = out[i][0], g = out[i][1], big = i === 0 && storm && g[0][2], o = l.own >= 0 && here(T.P[l.own]) ? T.P[l.own] : null, c = cause > 0 ? cause : tags[0] === 'school' ? ST.shopCause(l, o) : -1;
      if (!(c > 0) || (ST.coarse && !big)) continue;
      const x = { g: g[0][0], n: g.length - 1 }; if (big && (g[0][0] === 'salt' || g[0][0] === 'bread') && (ck === 'blizzard' || ck === 'icestorm' || ck === 'recordwx') && ch(0.5)) x.lg = 1; // (a winter people may still be telling about, sim4.js lore())
      ev('soldout', o ? [o.id] : [], { m: big ? 2 : 1, p: l.i, h: g[0][1], c: [c], x: x, f: -1 });
    }
  };
  ST.hook('day', (C) => {
    const T = ST.T, c = ST.wxOn(C.day, T), p = ST.wxOn(C.day - 1, T);
    if (!ST.shutOn(C.day, T) && ((NOROAD[c] && (!NOROAD[p] || C.dow === 1)) || (ST.shutOn(C.day - 1, T)))) {
      const e = stormEv(T, C); if (!ST.coarse || (e > 0 && STORMK[T.ei[e].k] > 1)) runOn(T, C, ['storm', 'snow'], e); return;
    }
    if (ST.coarse) return;
    if (c === 'c' && p !== 'c') { const e = stormEv(T, C); runOn(T, C, ['cold'], e > 0 && T.ei[e].k === 'recordwx' ? e : -1); }
    if (T.flags.heat && T.ei[T.flags.heat.ev] && T.ei[T.flags.heat.ev].d === C.day) runOn(T, C, ['heat'], T.flags.heat.ev);
    if (C.m === 10 && C.dow === 6 && C.d <= 7 && T.ei[T.flags.opener] && T.ei[T.flags.opener].d === C.day) runOn(T, C, ['opener'], T.flags.opener);
    if (C.m === 7 && C.dow === 6 && C.d >= 25 && !T.flags.schoolClosed) runOn(T, C, ['school'], -1);
  });
  // The month's shelves (businesses()): what the runs brought in and what empty shelves lost, less what the goods cost.
  ST.shelfMonth = (pl) => {
    const b = pl.biz, day = ST.C.day; if (b.st && day - b.st[0] > 14) ST.kdel(b, 'st'); // (every truck has been)
    if (!b.sx) return 0; const sx = b.sx; ST.kset(b, 'sx').sx = 0; return Math.round(sx * (1 - D.BOOKS[pl.k][0]));
  };

  // ---------- Where it comes from (D68) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // b.sup: one row for each of D.SUPPLY[kind]: [its key, the lot in town that sells it or -1 for Milford, who drives (a
  // number, ST.driverOf)]. Each month the shop's goods money for a row goes into the seller's till; the seller pays for its
  // own goods out of it, and the owner's share counts it like any sale (b.rin). What nobody in town sells comes from Milford
  // at a tenth more when somebody in town could have made it.
  ST.dairy = (T, l) => l.k === 'farm' && !l.corp && ST.hashK(T.seed, l.i, 'dairy') < 0.55;
  const sells = (T, s, kind, pl) => !!s && s !== pl && !!s.biz && !s.biz.closed && !s.biz.pub && !s.ruin && (kind === 'dairy' ? ST.dairy(T, s) : s.k === kind && !s.corp);
  const seller = (T, pl, kind) => { let b = -1, bv = -1; if (kind) for (let i = 0; i < T.L.length; i++) if (sells(T, T.L[i], kind, pl)) { const v = ST.hashK(T.seed, pl.i, i, 'sup'); if (v > bv) { bv = v; b = i; } } return b; };
  const supOf = (T, pl) => { const S = D.SUPPLY[pl.k]; if (!S || !S.length) return null; const b = pl.biz; if (!b.sup || b.sup.length !== S.length) ST.kset(b, 'sup').sup = S.map((r) => [r[0], seller(T, pl, r[2]), Math.floor(ST.hashK(T.seed, pl.i, r[0], 'drv') * 997)]); return b.sup; };
  const goodsOf = (pl, net) => { const g = D.BOOKS[pl.k][0]; return Math.max(0, Math.round(net * g / (1 - g))); };
  ST.freight = (pl, net) => { const T = ST.T, s = supOf(T, pl), S = D.SUPPLY[pl.k], goods = goodsOf(pl, net); let f = 0; if (s) for (let i = 0; i < s.length; i++) if (S[i][2] && s[i][1] < 0) f += Math.round(goods * S[i][3] * 0.1); return f; };
  ST.supMonth = (pl, net) => {
    const T = ST.T, s = supOf(T, pl), S = D.SUPPLY[pl.k]; if (!s) return; const goods = goodsOf(pl, net);
    for (let i = 0; i < s.length; i++) {
      if (!S[i][2]) continue; const r = s[i];
      if (r[1] >= 0 && !sells(T, T.L[r[1]], S[i][2], pl)) r[1] = -1; // (something else now)
      if (r[1] < 0) { const n = seller(T, pl, S[i][2]); if (n < 0 || !ch(0.25)) continue; r[1] = n; } // somebody in town sells it again
      const sl = T.L[r[1]], amt = Math.round(goods * S[i][3]); if (amt < 1) continue;
      ST.mv('in', null, 'b', pl, amt, 'goodsold'); ST.mv('b', pl, 'b', sl, amt, 'goods'); X.shopIn(sl, amt);
      const cost = Math.round(amt * D.BOOKS[sl.k][0]); ST.mv('b', sl, 'out', null, cost, 'goodscost'); X.dbAdd(sl, 'o', cost, 'g', cost);
      ST.kset(sl.biz, 'rin').rin = (sl.biz.rin || 0) + amt - cost;
    }
  };
  // Who drives: from a place in town, whoever has worked there longest but the one at the stove (or the owner); from Milford
  // the same face for about ten years, then another. { p: a person } or { n: a first name }. Pure.
  ST.driverOf = (T, pl, i, day) => {
    const r = pl.biz.sup && pl.biz.sup[i]; if (!r) return null;
    if (r[1] >= 0) { const s = T.L[r[1]], c = s.biz.staff.map((id) => T.P[id]).filter((p) => p && p.job && here(p) && COOK[p.job.role] === undefined).sort((a, b) => a.job.since - b.job.since || a.id - b.id)[0] || (s.own >= 0 ? T.P[s.own] : null); return c ? { p: c } : null; }
    const k = Math.floor((ST.year(day) + r[2]) / 11), f = ST.hashK(r[2], k, 'sex') < 0.2, L = f ? D.F : D.M, y = k * 11 - r[2] - 35, N = L[Math.max(0, Math.min(L.length - 1, Math.floor((y - D.NDEC) / 10)))]; return { n: N[Math.floor(ST.hashK(r[2], k, 'name') * Math.min(40, N.length))] }; // (a name of when they were born)
  };
  // A seller closes or stops: each shop that bought there finds somebody else in town, or has to send to Milford. Only the
  // two it matters most to are told of, and only when the seller had been open a year.
  const lostSup = ST.lostSup = (pl, e, name) => {
    const T = ST.T, hit = [];
    for (let n = 0; n < T.L.length; n++) {
      const l = T.L[n], b = l.biz, s = b && !b.closed && !b.pub ? b.sup : null, S = s && D.SUPPLY[l.k]; if (!s || l === pl) continue;
      for (let i = 0; i < s.length; i++) if (s[i][1] === pl.i) { s[i][1] = seller(T, l, S[i][2]); if (s[i][1] < 0) hit.push([l, S[i]]); }
    }
    hit.sort((a, b) => b[1][3] * D.BOOKS[b[0].k][0] - a[1][3] * D.BOOKS[a[0].k][0] || a[0].i - b[0].i);
    if (ST.C.day - pl.biz.open < 365) return;
    hit.slice(0, 2).forEach((h, i) => { const o = h[0].own >= 0 && here(T.P[h[0].own]) ? [h[0].own] : []; ev('lostsupplier', o, { m: i ? 1 : 2, p: h[0].i, c: [e], x: { g: h[1][0], sn: name, k: h[0].k }, f: -1 }); });
  };
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => { const nm = pl.k === 'farm' ? 'the ' + pl.n : pl.n, e = c0(pl, causes, kind, red); lostSup(pl, e, nm); return e; }; }

  // ---------- The menu (D64) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // Diners, coffee shops, bakeries and the pizza place have a menu (D.MENU). The day's special is a dish whose main thing the
  // town's grocery has plenty of that day (more than half a full shelf; the more of it the sooner, most of all what the truck
  // brought too much of), or that is in season; never one whose main thing is sold out, and null when the shelves are
  // bare and nothing is in season. b.sig = [the dish, the cook it belongs to, since when]; b.box = [the day the cook was
  // gone, the 'notthesame' event or -1, the dish]: the dish comes from a box, and for a year the place is 5% worse off.
  const COOK = { cook: 1, baker: 1 };
  ST.kitchenFrom = (T, l) => { const s = l.biz.sup; if (s) for (let i = 0; i < s.length; i++) if (s[i][0] === 'groceries') return s[i][1] >= 0 ? T.L[s[i][1]] : null; return null; };
  ST.special = (T, l, day) => {
    const M = D.MENU[l.k]; if (!M || !l.biz || l.biz.closed) return null; const gl = ST.kitchenFrom(T, l), g = gl && gl.biz && !gl.biz.closed && gl.k === 'grocery' ? gl : null, m = ST.ymd(day).m, G = D.GOODS.grocery; let b = null, bv = -1;
    for (let i = 1; i < M.length; i++) {
      const sea = M[i][3].indexOf(m) >= 0; let r = 0; if (g) { const j = G.findIndex((x) => x[0] === M[i][2]); r = ST.shelf(T, g, j, day) / ST.shelfFull(T, g, G[j]); }
      if ((!sea && r < 0.5) || (g && r <= 0)) continue; if (M[i][3].length && !sea) continue; // (no peach pie in January)
      const v = 0.5 * ST.hashK(T.seed, l.i, day, i, 'spec') + (sea ? 0.2 : 0) + 0.8 * r; if (v > bv) { bv = v; b = { i: i, dish: M[i], why: r > 1 ? 'over' : r >= 0.5 ? 'plenty' : 'season', g: g }; }
    }
    return b;
  };
  ST.menuX = (pl) => {
    if (!D.MENU[pl.k]) return 1; const b = pl.biz; let f = b.sig ? 1.02 : 1;
    if (b.box && ST.C.day - b.box[0] < 365) f *= 0.95; if (!ST.special(ST.T, pl, ST.C.day)) f *= 0.98; return f;
  };
  const GONEK = { retired: 5, death: 6, left: 4, fired: 4, laidoff: 4, opened: 4, hired: 3, jailed: 3, promoted: 3, college: 3, enlisted: 3, drafted: 3, leftwith: 3, ranoff: 3, ran: 3, commute: 2, diagnosed: 2 };
  const goneEv = (T, C, p) => { let b = -1, v = 0; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 45; i--) { const e = T.E[i]; if (e.d > C.day || e.w.indexOf(p.id) < 0) continue; const w = GONEK[e.k] || (e.m >= 2 ? 1 : 0); if (w > v) { v = w; b = e.i; } } return b; };
  // The one at the stove: whoever has cooked there longest, else the owner. Two years there before a dish is theirs.
  const cookOf = (T, C, pl, owner) => { const b = pl.biz; let c = null; for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p.job && COOK[p.job.role] && (!c || p.job.since < c.job.since)) c = p; } if (!c) c = owner; return c && c.job && C.day - c.job.since >= 730 ? c : null; };
  ST.menuMonth = (pl, owner) => {
    const M = D.MENU[pl.k]; if (!M) return; const T = ST.T, C = ST.C, b = pl.biz, s = b.sig;
    if (s) {
      const p = T.P[s[1]]; if (pl.own === p.id || b.staff.indexOf(p.id) >= 0) return;
      // A child, a husband or a wife who takes over at the stove has the recipe.
      const n = cookOf(T, C, pl, owner) || owner; if (n && (p.kids.indexOf(n.id) >= 0 || p.sp === n.id || p.wid0 === n.id)) { s[1] = n.id; s[2] = C.day; return; }
      const e = goneEv(T, C, p), regs = []; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (!q.rt || q === p || !here(q)) continue; const h = X.rtAt(q, pl.i); if (h && C.day - h[3] >= 3650) regs.push(q); }
      let id = -1; if (e > 0 && regs.length) { regs.forEach((q) => { q.n[2] = Math.max(0, q.n[2] - 6); }); id = X.hold(ev('notthesame', [p.id].concat(regs.slice(0, 7).map((q) => q.id)), { m: 1, p: pl.i, c: [e], x: { d: s[0], n: regs.length, k: pl.k }, f: -1 })); }
      ST.kset(b, 'box').box = [C.day, id, s[0]]; ST.kdel(b, 'sig'); return;
    }
    const c = cookOf(T, C, pl, owner); if (!c) return;
    let k = -1, kv = -1; for (let i = 0; i < M.length; i++) { if (!M[i][4] || (b.box && b.box[2] === i)) continue; const v = ST.hashK(T.seed, c.id, pl.i, i, 'sig'); if (v > kv) { kv = v; k = i; } }
    if (k >= 0) ST.kset(b, 'sig').sig = [k, c.id, c.job.since];
  };

  // ---------- The usual (S14-C, D63) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // ST.usual(p, l, hour, plain): what somebody has at a place that serves food or drink: { w: the words, px: its price in
  // 1990 dollars, why: null, 'heart' or 'tight', d: the drink's words }. From their little things (ST.lt: the coffee, the
  // eggs) and the menu; the same for life but for a reason: a bad heart (decaf, egg whites, no fried food) and a month in
  // the red (the coffee and nothing else). plain: the order as if money were no trouble. Pure: nothing is saved, no dice.
  const SERVES = { diner: 8, cafe: 8, bakery: 8, bar: 17, pizza: 18, alley: 18 }, FRONT = { server: 1, barista: 1, 'counter help': 1, bartender: 1 };
  ST.SERVES = SERVES; ST.tight = (p) => { const h = HH(p); return !!h && h.sav < 0; };
  const cup = (v) => (v === 'black' ? 'black coffee' : v === 'black, and strong' ? 'strong black coffee' : v === 'weak, with milk' ? 'weak coffee with milk' : v === 'iced, even in winter' ? 'iced coffee' : v === 'cream and two sugars' ? 'coffee with cream and two sugars' : v === 'black, no sugar' ? 'plain black coffee' : v.indexOf('decaf now, ') === 0 ? 'decaf ' + (v === 'decaf now, black' ? 'coffee' : 'coffee ' + v.slice(11)) : v.indexOf('with') === 0 ? 'coffee ' + v : v);
  const egg = (v) => (v === 'egg whites' ? 'egg whites' : v === 'scrambled' || v === 'poached' || v === 'hard-boiled' ? v + ' eggs' : v === 'fried hard' ? 'two eggs fried hard' : 'two eggs ' + v);
  ST.usual = (p, l, hour, plain) => {
    const k = l && l.k; if (!SERVES[k]) return null;
    const T = ST.T, H = (x) => ST.hashK(T.seed, p.id, k, x, 'order'), M = D.MENU[k], hr = hour == null ? SERVES[k] : hour, a = (ST.C.day - p.b) / 365.25;
    const eg = ST.lt(p, 'eggs'), hrt = eg === 'egg whites', tight = !plain && ST.tight(p); let d, dp, f = '', fp = 0, why = null;
    const menu = (i) => { fp = M[i][1]; f = M[i][0].replace(/^./, (c) => c.toLowerCase()); };
    if (k === 'bar') { const no = a < 21 || !p.drink; d = no ? 'cola' : H('drink') < 0.25 ? 'whiskey' : 'draft beer'; dp = no ? 0.75 : d === 'whiskey' ? 1.75 : 1.25; if (!hrt && H('food') < 0.35) { f = 'a pickled egg'; fp = 0.5; } }
    else if (k === 'pizza' || k === 'alley') { d = a < 16 ? ST.lt(p, 'coffee') : H('drink') < 0.6 ? 'cola' : 'root beer'; dp = 0.75; if (k === 'alley') { f = hrt ? 'a pretzel' : 'fries'; fp = 0.95; } else if (hr >= 17 && H('food') < 0.25) menu(2); else { f = (H('two') < 0.4 ? 'two slices' : 'a slice') + ' of ' + (H('food') < 0.6 || hrt ? 'cheese' : 'sausage') + ' pizza'; fp = H('two') < 0.4 ? 2.5 : 1.25; } }
    else {
      d = cup(ST.lt(p, 'coffee')); dp = k === 'cafe' ? 0.8 : 0.75; const r = H('food');
      if (k === 'bakery') { const i = r < 0.6 ? 0 : 1; fp = M[i][1]; f = i ? 'a cinnamon roll' : 'a doughnut'; }
      else if (hr < 11) {
        const toast = ['rye', 'white', 'wheat', 'cinnamon'][Math.floor(H('toast') * 4)] + ' toast', eats = eg !== 'does not eat eggs';
        if (r < 0.4 || (hrt && r < 0.7)) { if (eats) { f = egg(eg) + (hrt ? ' and dry toast' : ' and ' + toast); fp = k === 'cafe' ? 2.4 : 2.95; } else if (k === 'cafe' || hrt) { f = toast; fp = 0.95; } else menu(2); }
        else if (r < 0.75 || k === 'cafe') { f = toast; fp = 0.95; } else menu(2);
      } else { const o = []; for (let i = 1; i < M.length; i++) if (!M[i][3].length && M[i][0].indexOf('gg') < 0 && M[i][0] !== 'Pancakes') o.push(i); menu(o[Math.floor(r * o.length)]); }
    }
    if (hrt && k !== 'bar' && k !== 'pizza' && k !== 'alley') why = 'heart';
    if (tight) { f = ''; fp = 0; why = 'tight'; }
    const w = /^(cola|root beer|draft beer|orange soda|whiskey|lemonade)$/.test(d) ? (d === 'orange soda' ? 'an ' : 'a ') + d : d;
    return { w: f ? (k === 'bar' || k === 'pizza' || k === 'alley' ? w + ' and ' + f : f.indexOf(' and ') > 0 ? w + ', ' + f : w + ' and ' + f) : w, px: Math.round((dp + fp) * 100) / 100, why: why, d: w };
  };
  // An ordinary month of a regular's usual at a place, in 1990 dollars at its prices: their days a week there. Pure.
  ST.usualMonth = (p, l) => { const r = X.rtAt(p, l.i); if (!r || !SERVES[l.k]) return 0; let n = 0; for (let d = 0; d < 7; d++) if (r[1] & (1 << d)) n++; return ST.usual(p, l, r[2], true).px * n * 4.35 * (l.biz && l.biz.pr || 100) / 100; };
  // On the first of the month, with the families' money (X.spend, sim4.js): a regular whose household is in the red spends
  // half as much at the usual place (coffee and nothing else), and the shop's month is that much lighter (b.sx, ST.shelfMonth).
  ST.usualTight = () => {
    const T = ST.T; for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p.rt || !here(p) || !ST.tight(p)) continue;
      for (let j = 0; j < p.rt.length; j++) { const l = T.L[p.rt[j][0]]; if (!SERVES[l.k] || !l.biz || l.biz.closed) continue; const v = Math.round(ST.usualMonth(p, l) / 2); if (v) ST.kset(l.biz, 'sx').sx = (l.biz.sx || 0) - v; }
    }
  };
  // Who knows the order: whoever has waited on this regular longest, two years at least, and is on shift at their hour on
  // a day they come. not: somebody to leave out. Pure.
  const FRONTY = 730;
  ST.knowsOrder = (p, l, not) => {
    const T = ST.T, r = X.rtAt(p, l.i); if (!r || !l.biz || !SERVES[l.k]) return null; let b = null;
    for (let i = 0; i < l.biz.staff.length; i++) {
      const q = T.P[l.biz.staff[i]]; if (q === p || q === not || !q.job || !FRONT[q.job.role] || !here(q) || ST.C.day - Math.max(q.job.since, r[3]) < FRONTY || (b && q.job.since >= b.job.since)) continue;
      for (let d = 0; d < 7; d++) { if (!(r[1] & (1 << d))) continue; const v = ST.rosterOf(T, l, q, d); if (r[2] >= (v & 63) && r[2] < (v >> 6)) { b = q; break; } }
    }
    return b;
  };
  // Somebody who worked the front two years or more is going (ST.unhire, sim1.js, before they are off the staff): the
  // regulars of ten years and more whose order nobody else on at that hour knows have to say it out loud within two weeks.
  // One small event for a place, citing the leaving.
  ST.serverGone = (p, l) => {
    const T = ST.T, C = ST.C; if (!SERVES[l.k] || !FRONT[p.job.role] || l.biz.closed || C.day - p.job.since < FRONTY) return;
    let L = null; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (!q.rt || q === p || !here(q)) continue; const r = X.rtAt(q, l.i); if (r && C.day - r[3] >= 3650 && !ST.knowsOrder(q, l, p)) (L || (L = [])).push([r[3], q.id]); }
    if (L) ST.todo(C.day + 3 + Math.floor(ST.hashK(T.seed, p.id, l.i, 'saidorder') * 11), 'saidorder', { p: p.id, pl: l.i, rg: L.sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, 7).map((x) => x[1]), n: L.length });
  };
  ST.TODO.saidorder = (t) => {
    const T = ST.T, l = T.L[t.pl], p = T.P[t.p], b = l.biz; if (!b || b.closed || b.staff.indexOf(p.id) >= 0) return;
    let L = t.rg.map((i) => T.P[i]).filter((q) => here(q) && X.rtAt(q, l.i)); if (!L.length) return;
    // Two let go in the same week: the regulars say it once.
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - 183; i--) { const o = T.E[i]; if (o.k === 'saidorder' && o.p === l.i) L = L.filter((q) => o.w.indexOf(q.id) < 0); } if (!L.length) return;
    const e = goneEv(T, ST.C, p); if (e < 0) return;
    L.forEach((q) => { q.n[2] = Math.max(0, q.n[2] - 3); });
    X.hold(ev('saidorder', L.map((q) => q.id), { m: 1, p: l.i, h: X.rtAt(L[0], l.i)[2], c: [e], x: { n: Math.max(L.length, t.n - t.rg.length + L.length), sv: p.id, k: l.k }, f: -1 }));
  };
  // T.fp: the shops the player follows (S14-C, D61), at most ten. Display only, never read here (ST.PLAYERKEYS).
  const init20 = X.init; X.init = (T) => { init20(T); T.fp = []; };

  // ---------- Old saves (T.v 20) ----------
  // Books kept before S14 held the takings with the goods left out: the old year and life lines get the goods put back in
  // on both sides (D.BOOKS), so sales do not seem to jump in the year of the update; the other columns start empty.
  // Safe to run twice: a line that already has its goods is left alone.
  // S14-B: every open shop picks who it buys from (by hash); the shelves start full. S14-C: no shop is followed yet.
  X.VSTEP[20] = (T) => {
    if (!T.fp) T.fp = [];
    const goods = (r, k, at) => { if (r.length !== at + 4) return r; const g = Math.round((r[at + 2] || 0) * D.BOOKS[k][0] / (1 - D.BOOKS[k][0])); r[at + 2] += g; r[at + 3] += g; r.push(g); return r; };
    const str = (s, k) => (s ? X.dbLine(X.dbParse(s).map((r) => goods(r, k, 1))) : s);
    T.L.forEach((l) => {
      const db = l.db; if (db && D.BOOKS[db.c]) { db.y = str(db.y, db.c); db.x = str(db.x, db.c); const n = D.DB[db.c].length + 1; db.m.concat(db.w).forEach((r) => { goods(r, db.c, 1); while (r.length < n) r.push(0); }); }
      if (l.dbx) l.dbx.forEach((r) => { if (D.BOOKS[r[1]]) goods(r, r[1], 3); });
      if (l.biz && !l.biz.closed && !l.biz.pub && !l.biz.sup) supOf(T, l);
    });
  };
  X.VMAX = 20;

  (ST.simLoaded = ST.simLoaded || {}).sim16 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
