// Small Town: shops (PLAN-REAL S14). S14-A: the shop's real books and the owner's share (D60), opening hours, who opens and
// who closes, a note on the door, and the drawer that comes up short (D67). S14-B: what is on the shelves (D62), who it comes
// from and the truck that brings it (D68), the menu, the day's special and the dish one cook is known for (D64). S14-C: what
// each regular always has, and who knows it (D63). S19-A: on the book, and where a family shops. S19-B: the machines, the
// inspector, the owner's worries, and what weddings and funerals order. S19-C: the rules of the bar, and a shop's hand-overs.
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, P = ST.P, HH = ST.HH, ch = ST.ch, ri = ST.ri, rnd = ST.rnd, ev = ST.ev, here = ST.here, clamp = ST.clamp, age = ST.age;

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
  const HURT = { layoffs: 1, shortweeks: 1, strike: 1, millnotice: 1, millclosed: 1, blizzard: 1, flood: 1, tornado: 1 }, ATPL = { fire: 1, burglary: 1, robbery: 1, theft: 1, scattered: 1, caughtdrawer: 1, tookover: 1, handover: 1 };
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
  // cut (b.cut, S19-B, D75): one more day off each, and the owner minds the place.
  const build = (T, l, days, cut, al) => {
    const H = D.HOURS[l.k], o = H[0], c = H[1], long = c - o > 9, by = {}, crew = [], h = Math.floor(ST.hashK(T.seed, l.i, 'ros') * 7), open = [];
    for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p && p.job && p.id !== l.own) crew.push(p); }
    crew.sort((a, b) => a.job.since - b.job.since || a.id - b.id);
    for (let d = 0; d < 7; d++) if (days & (1 << d)) open.push(d);
    const own = l.own >= 0 ? l.own : -1, wk = open.filter((d) => d !== 6), n = crew.length;
    crew.forEach((p) => { by[p.id] = new Array(14).fill(0); }); if (own >= 0) by[own] = new Array(14).fill(0);
    open.forEach((d) => {
      const on = [];
      // Five days a week each: two off in a row at a place open every day, one weekday at a place open six.
      crew.forEach((p, i) => { const off = open.length === 7 ? (h + i * 2) % 7 === d || (h + i * 2 + 1) % 7 === d || (cut && (h + i * 2 + 2) % 7 === d) : open.length === 6 ? wk[(h + i) % wk.length] === d || (cut && wk[(h + i + 1) % wk.length] === d) : cut && wk[(h + i) % wk.length] === d; if (!off) on.push([p.id, (i + h) % 2]); });
      // The owner is there every day it is open, but for Sundays with somebody to mind the place.
      if (own >= 0 && !(d === 0 && on.length)) on.push([own, on.length ? 1 - on[0][1] : 0]);
      if (!on.length) on.push([crew.length ? crew[0].id : -1, 0]);
      if (on[0][0] < 0) return;
      const sh = on.map((x) => (!long ? [o, c] : x[1] ? [c - 8, c] : [o, o + 8]));
      // Somebody unlocks the door and somebody locks it, and no hour in between is left with nobody.
      let a = 0, z = 0; for (let i = 1; i < sh.length; i++) { if (sh[i][0] < sh[a][0]) a = i; if (sh[i][1] > sh[z][1]) z = i; }
      sh[a][0] = o; sh[z][1] = c;
      if (al && sh.length > 1) { let y = -1; for (let i = 0; i < sh.length; i++) if (i !== z && (y < 0 || sh[i][1] > sh[y][1] || (sh[i][1] === sh[y][1] && sh[i][0] > sh[y][0]))) y = i; sh[y][1] = c; } // (robbed once: nobody closes alone, S22-B, D79)
      on.forEach((x, i) => { by[x[0]][d * 2] = sh[i][0]; by[x[0]][d * 2 + 1] = sh[i][1]; });
    });
    return by;
  };
  const two = (b) => { const R = b.rules; if (R) for (let i = 0; i < R.length; i++) if (R[i][0] === 'alone') return true; return false; }; // nobody closes alone there
  const rosterWk = (T, l) => {
    const K = ST.K(T), m = K.ros || (K.ros = {}), b = l.biz; let r = m[l.i];
    if (r && r.staff === b.staff && r.n === b.staff.length && r.own === l.own && r.k === l.k && r.cut === !!b.cut && r.al === two(b)) { if (r.day === T.day) return r; const d = ST.shopDays(T, l); if (d === r.days) { r.day = T.day; return r; } }
    const days = ST.shopDays(T, l);
    return (m[l.i] = { staff: b.staff, n: b.staff.length, own: l.own, k: l.k, cut: !!b.cut, al: two(b), day: T.day, days: days, by: build(T, l, days, !!b.cut, two(b)) });
  };
  ST.KCHK.push((T) => { const m = ST.K(T).ros; for (const i in m) { const l = T.L[i], r = m[i]; if (!l.biz || l.biz.closed || !D.HOURS[l.k] || r.staff !== l.biz.staff || r.n !== l.biz.staff.length || r.own !== l.own || r.k !== l.k || r.cut !== !!l.biz.cut || r.al !== two(l.biz)) continue; if (JSON.stringify(r.by) !== JSON.stringify(build(T, l, r.days, r.cut, r.al))) return 'the kept roster of ' + ST.plName(l) + ' differs from a rebuild'; } return null; });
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
  ST.dairy = (T, l) => l.k === 'farm' && !l.corp && !!l.biz && !!l.biz.hd && l.biz.hd.k === 'dairy'; // (a farm that still milks: S21-C, D57, sim17.js)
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
    if (k === 'bar') { const no = a < 21 || !p.drink || (l.biz && l.biz.dry > ST.C.day); d = no ? 'cola' : H('drink') < 0.25 ? 'whiskey' : 'draft beer'; dp = no ? 0.75 : d === 'whiskey' ? 1.75 : 1.25; if (!hrt && H('food') < 0.35) { f = 'a pickled egg'; fp = 0.5; } }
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

  // ---------- Where a family shops (S19-A, D73) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // Every home shops at the open store of its kind that has been there longest, unless something moved it: h.shop =
  // { kind: [the lot, or -1 for Milford; why; the event or -1] } for the five kinds of ST.SHOPK, only where it differs or
  // was chosen. Why: 'g' a grudge (their own or the family's) against whoever owns the other one, 'b' the owner carried
  // them on the book, 'w' somebody of the house works there, 'k' family does, 'c' the same church, 'n' the name over the
  // door, 'p' the price, 'l' the Shop Local pledge. X.spend (sim4.js) gives each shop the homes that picked it.
  const SHOPK = ST.SHOPK = { grocery: 1, hardware: 1, bar: 1, pharmacy: 1, garage: 1 }, SKEYS = Object.keys(SHOPK), DOLLARK = { grocery: 1, hardware: 1, pharmacy: 1 };
  const ok = (T, i) => i != null && i > 0 && !!T.ei[i];
  const openMap = (T) => { const by = {}; for (let i = 0; i < T.L.length; i++) { const l = T.L[i], b = l.biz; if (b && !b.pub && !b.closed && (SHOPK[l.k] || D.TABK[l.k] || l.k === 'dollar')) (by[l.k] || (by[l.k] = [])).push(l); } for (const k in by) if (by[k].length > 1) by[k].sort((a, b) => a.biz.open - b.biz.open || a.i - b.i); return by; };
  // The open shops by kind, the oldest first: kept while the places stay the same.
  const openOf = (T, k) => { const K = ST.K(T); let s = K.stores; if (!s || s.lv !== K.lv || s.n !== T.L.length) s = K.stores = { lv: K.lv, n: T.L.length, by: openMap(T) }; return s.by[k] || NONE; };
  ST.KCHK.push((T) => { const K = ST.K(T), s = K.stores; if (!s || s.lv !== K.lv || s.n !== T.L.length) return null; const f = (m) => Object.keys(m).sort().map((k) => k + ':' + m[k].map((l) => l.i)).join(); return f(openMap(T)) === f(s.by) ? null : 'the kept list of open stores differs from a rebuild'; });
  const isOpen = (T, i, k) => { const l = i >= 0 ? T.L[i] : null; return !!l && !!l.biz && !l.biz.closed && !l.biz.pub && (l.k === k || (l.k === 'dollar' && !!DOLLARK[k])); };
  // The lot of the store a home uses for a kind: -1 Milford, -2 when there is none here at all. Pure.
  ST.storeOf = (T, h, k) => { const r = h.shop ? h.shop[k] : null, L = openOf(T, k); if (r && (r[0] === -1 ? L.length > 0 : isOpen(T, r[0], k))) return r[0]; return L.length ? L[0].i : -2; };
  // Why nobody of this house will give the owner a dollar: their own grudge (deeper than `at`), or a hot family feud.
  const crossed = (T, ad, o, at) => {
    if (!o) return -1;
    for (let i = 0; i < ad.length; i++) { const q = ad[i]; if (q === o || q.hh === o.hh) return -1; const r = q.r[o.id]; if (r && r[0] < at) { const e = q.why['grudge' + o.id]; if (ok(T, e)) return e; } }
    if (T.ff && T.ff.length) for (let i = 0; i < ad.length; i++) { const f = ST.ffOf(ad[i].bn, o.bn); if (f && f.heat >= 40 && ok(T, f.ev)) return f.ev; }
    return -1;
  };
  const adultsOf = (T, h) => { const a = []; for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (ST.C.day - p.b >= 6574) a.push(p); } return a; };
  const churchOfP = (p) => ST.cgOf(p);
  // How much a shop pulls (as in X.spend before S19: its quality, its prices and the owner's name).
  const pull = (T, l) => Math.max(0.2, (l.biz.q || 50) / 50) * Math.pow(100 / (l.biz.pr || 100), 2) * (l.own >= 0 ? 0.9 + T.P[l.own].rep / 400 : 1);
  // Somebody of the house, or family of theirs, on the payroll or over the door.
  const tieTo = (T, ad, l) => {
    const S = l.biz.staff; let k = null;
    for (let i = -1; i < S.length; i++) { const q = i < 0 ? (l.own >= 0 ? T.P[l.own] : null) : T.P[S[i]]; if (!q || (i >= 0 && q.id === l.own)) continue; for (let j = 0; j < ad.length; j++) { if (ad[j] === q) return ['w', q.id]; if (!k && ad[j].hh !== q.hh && ST.kin(ad[j], q)) k = ['k', q.id]; } }
    return k;
  };
  ST.tieTo = tieTo;
  // Where this home would shop for a kind now: [lot, why, event], or null for the ordinary store with nothing to say.
  const choice = (T, h, k, ad) => {
    const L = openOf(T, k); if (!L.length) return null;
    const old = h.shop ? h.shop[k] : null, at = old && old[1] === 'g' ? -20 : -40, dl = DOLLARK[k] ? openOf(T, 'dollar')[0] : null, opt = []; let gr = -1;
    for (let i = 0; i < L.length; i++) { const e = crossed(T, ad, L[i].own >= 0 ? T.P[L[i].own] : null, at); if (e > 0) gr = e; else opt.push(L[i]); }
    if (!opt.length) return [dl ? dl.i : -1, 'g', gr];
    if (L.length === 1 && !dl) return old && old[1] === 'b' && old[0] === L[0].i && ok(T, old[2]) ? old : null;
    if (gr > 0 && opt.length === 1) return [opt[0].i, 'g', gr];
    if (old && old[1] === 'b' && ok(T, old[2])) for (let i = 0; i < opt.length; i++) if (opt[i].i === old[0]) return old;
    for (let i = 0; i < opt.length; i++) { const t = tieTo(T, ad, opt[i]); if (t) return [opt[i].i, t[0], -1]; }
    const local = !!dl && !!T.local && T.local.hh.indexOf(h.i) >= 0, cg = churchOfP(ad[0]), war = T.war && T.war.k === k ? T.war : null, w = []; let tot = 0;
    for (let i = 0; i < opt.length; i++) { const o = opt[i].own >= 0 ? T.P[opt[i].own] : null, c = !!o && cg >= 0 && churchOfP(o) === cg; let v = pull(T, opt[i]); if (opt.length > 1) v *= (c ? 1.3 : 1) * (o ? 1 + clamp(ST.famS(o), -30, 30) / 100 : 1); w.push(v); tot += v; }
    if (dl) { const v = 1.15 * (local ? 0.15 : 1) * (h.sav < 0 ? 2 : 1); w.push(v); tot += v; }
    // In a price war the town splits street by street; else each home by itself.
    const own = ST.hashK(T.seed, h.i, k, 'store'), pl = war && h.pl >= 0 ? T.L[h.pl] : null; let u = own; if (pl) { u = ST.hashK(T.seed, pl.st, k, war.d, 'store') + own * 0.3; u -= Math.floor(u); }
    u *= tot; let i = 0; while (i < w.length - 1 && u >= w[i]) u -= w[i++];
    if (i >= opt.length) return [dl.i, 'p', T.flags.dollarOpen];
    const l = opt[i], o = l.own >= 0 ? T.P[l.own] : null;
    if (opt.length > 1) {
      if (war && l.biz.pr < opt[i ? 0 : 1].biz.pr - 3) return [l.i, 'p', war.ev];
      if (o && cg >= 0 && churchOfP(o) === cg) return [l.i, 'c', -1];
      if (o && ST.famS(o) > 8) return [l.i, 'n', -1];
      return [l.i, '', -1];
    }
    return local ? [l.i, 'l', T.local.ev] : null;
  };
  // A home's look at its stores, on its own day of the month (every fourth month in the town's past): only a grudge moves it
  // at once; a price or a taste moves one home in eight a month, and never more than a fifth of a shop's homes in a year (a
  // price war's street by street split aside). 'leftstore' when it had shopped there for real and something on record is why.
  // The 4th word of a row is the day the home came to that store, 0 when it always has. Only a grudge makes it change again within
  // five years, or a store that closes (HOLD): prices alone had sent a family back and forth.
  const HOLD = 1826, putStore = (h, k, r) => {
    const o = {}, s = h.shop; let n = 0; if (r && r.length < 4) r.push(0); if (s) for (const x in s) if (x !== k) { o[x] = s[x]; n++; }
    if (r) { o[k] = r; n++; } if (n) ST.kset(h, 'shop').shop = o; else if (s) ST.kdel(h, 'shop');
  };
  const homesAt = (T, l) => { let n = 0; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone && h.m.length && ST.storeOf(T, h, l.k) === l.i) n++; } return n; };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (ST.coarse && (C.m + h.i) & 3) return; const ad = adultsOf(T, h); if (!ad.length) return;
    for (let j = 0; j < SKEYS.length; j++) {
      const k = SKEYS[j], r = choice(T, h, k, ad), was = ST.storeOf(T, h, k), old = h.shop ? h.shop[k] : null, L = openOf(T, k); if (!L.length) { if (old && was === -2) putStore(h, k, null); continue; } // (none here: the dollar store, or Milford)
      const to = r ? r[0] : L[0].i;
      if (to === was) {
        if (r) { if (!old || old[0] !== r[0] || old[1] !== r[1] || old[2] !== r[2]) { if (r[2] > 0) X.hold(r[2]); putStore(h, k, [r[0], r[1], r[2], old && old[0] === to ? old[3] : 0]); } }
        else if (old) { const d = old[0] === to ? old[3] : 0; if (!(d > 0 && C.day - d < HOLD)) putStore(h, k, null); else if (old[1]) putStore(h, k, [to, '', -1, d]); } // (nothing keeps them there any longer, but they have only just come)
        continue;
      }
      const l = was >= 0 ? T.L[was] : null, war = !!T.war && T.war.k === k, g = r && r[1] === 'g';
      if (!g && old && old[0] === was && old[3] > 0 && C.day - old[3] < HOLD) continue;
      if (!g && !ch(1 - Math.pow(war ? 0.7 : 0.88, ST.coarse ? 4 : 1))) continue; // (in the past one look stands for four months)
      if (l && l.k === k && !war) {
        const b = l.biz; if (!b.lv || b.lv[0] !== C.y) ST.kset(b, 'lv').lv = [C.y, 0, homesAt(T, l)];
        if (b.lv[1] >= Math.max(1, Math.floor(b.lv[2] * 0.2))) continue; b.lv[1]++;
      }
      const e = r && r[2] > 0 ? r[2] : -1; putStore(h, k, r ? [r[0], r[1], r[2], C.day] : [to, '', -1, C.day]);
      if (!l || l.k !== k || e < 0 || !(g || ch(0.2))) continue; X.hold(e);
      ev('leftstore', [ad[0].id], { m: 1, p: l.i, c: [e], x: { ln: ST.hhName(h), to: to, y: r[1], k: k }, f: 0 });
    }
  });
  // For X.spend: how much of the town's trade in each of the five kinds goes to each store: { kind: { lot: 0 to 1 } }, -1 Milford.
  ST.storeShares = (T) => {
    const out = {}, tot = {}; for (let j = 0; j < SKEYS.length; j++) { out[SKEYS[j]] = {}; tot[SKEYS[j]] = 0; }
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i]; if (h.gone || !h.m.length) continue;
      const f = (h.sav < -2500 ? 0.6 : h.sav < 0 ? 0.8 : h.sav > 3000 ? 1.1 : 1) * (0.55 + h.m.length * 0.17); let d = 0.05; for (let j = 0; j < h.m.length; j++) { const p = T.P[h.m[j]]; d += p.drink >= 2 ? 1.6 : p.drink === 1 ? 0.5 : 0; }
      for (let j = 0; j < SKEYS.length; j++) { const k = SKEYS[j], s = ST.storeOf(T, h, k), v = k === 'bar' ? d : k === 'grocery' ? f * ST.tableX(h) : f; if (s === -2) continue; out[k][s] = (out[k][s] || 0) + v; tot[k] += v; }
    }
    for (let j = 0; j < SKEYS.length; j++) { const k = SKEYS[j]; if (tot[k]) for (const l in out[k]) out[k][l] /= tot[k]; }
    return out;
  };
  // One kind's trade, shop by shop, into spent; returns what goes to Milford with those who will not shop here. (A home or two
  // in a town always drives to Milford: KEEP says how much of that an ordinary month already counts on.)
  const KEEP = 1.03;
  ST.shareOf = (T, k, at, list, lvl, spent) => { let n = 0; for (let i = 0; i < list.length; i++) { const v = at[list[i].i] || 0; spent[list[i].i] = lvl * v * KEEP; n += v; } return at[-1] ? lvl * at[-1] : 0; };

  // ---------- On the book (S19-A, D65) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // The grocery, the hardware store, the feed store, the bar and the pharmacy (D.TABK) carry a family through a hard month:
  // b.tab = { household: [owed, since, the last day anything was paid, its 'onbook' event, how it stands (0 carried, 1 no
  // more on the book, 2 called in), since when] }, 25 at most. The goods are the shop's own money: what goes on the book
  // comes out of b.cash and into the family's month (ST.mv 'tab'), and comes back when they pay ('tabpay'). A shop carries
  // no more than three tenths of its cash, and takes nobody new after three bad months running. Once a month a shop, from
  // businesses(), before its month is written down.
  // A store that belongs to a chain has no book, as far as the company knows: whoever has worked there longest keeps one under the
  // counter (ST.keeper; x.un on 'onbook'), and it is that person people owe, and thank. The diner and the garage carry people too.
  // An owner calls in one tab a year at most (b.tcl, the day of the last one).
  const TABMAX = 25, TABSHARE = 0.3, CALLY = 365, TABNEED = { grocery: 300, hardware: 60, feed: 90, bar: 50, pharmacy: 45, diner: 45, garage: 80 };
  ST.keeper = (T, l) => {
    if (l.own >= 0) return T.P[l.own]; if (!l.chain || !l.biz) return null; let b = null; for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p.job && here(p) && !p.jail && T.day - p.b >= 7670 && (!b || p.job.since < b.job.since || (p.job.since === b.job.since && p.id < b.id))) b = p; } return b;
  };
  const callOk = (b) => !(b.tcl > 0 && ST.C.day - b.tcl < CALLY);
  ST.tabOwed = (b) => { let n = 0; if (b.tab) for (const i in b.tab) n += b.tab[i][0]; return n; };
  // Why a home is short this month, as events on record, the nearest first: on strike, a job lost, or the hard times it is
  // living through with the lost job behind them if there is one ([event, ...]); null when it is not short. Pure.
  const JOBK = { laidoff: 1, fired: 1, layoffs: 1, strike: 1, shortweeks: 1, latepay: 1 };
  const behind = (T, i) => { const c = T.ei[i].c; if (c) for (let j = 0; j < c.length; j++) { const e = T.ei[c[j]]; if (!e) continue; if (JOBK[e.k]) return e.i; if (e.k === 'tight' && e.c) for (let n = 0; n < e.c.length; n++) { const x = T.ei[e.c[n]]; if (x && JOBK[x.k]) return x.i; } } return -1; };
  ST.shortEv = (T, h) => {
    if (h.sav >= 40000) return null; const ml = T.L[T.millId], S = ml && ml.biz ? ml.biz.stk : null; let j = -1;
    for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (p.stk && S && ok(T, S.ev)) return [S.ev]; if (p.st === 'jobless' && p.jl && T.day - p.jl < 500 && ok(T, p.why.jobless) && T.day - p.b >= 6574) j = p.why.jobless; }
    if (j > 0 && h.sav < 25000) return [j];
    if (h.sav < 25000) for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]], b = p.job !== null && p.job.role !== 'owner' ? T.L[p.job.pl].biz : null; if (b && b.lp && T.day - b.lp[1] < 35 && T.day >= b.lp[1] && ok(T, b.lp[0])) return [b.lp[0]]; } // (a paycheck that came late, S20-A)
    const b = h.sav >= 4000 ? -1 : ok(T, h.why.broke) ? h.why.broke : ok(T, h.why.tight) ? h.why.tight : -1; if (b < 0) return null;
    const w = behind(T, b); return w > 0 ? [w, b] : [b];
  };
  const tabNeed = (T, h, k) => {
    if (k === 'grocery') return 1; if (k === 'bar') { for (let i = 0; i < h.m.length; i++) if (T.P[h.m[i]].drink >= 1 && T.day - T.P[h.m[i]].b >= 7670) return 0.8; return 0; }
    if (k === 'pharmacy') { for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (p.ill || (p.hc && p.hc.length)) return 0.8; } return 0; }
    if (k === 'diner') return h.m.length < 3 ? 0.25 : 0.08; if (k === 'garage') return h.truck ? 0.18 : 0;
    if (k === 'feed') { const l = h.pl >= 0 ? T.L[h.pl] : null; return (l && l.k === 'farm') || ST.petOf(h, 'horse') ? 0.8 : 0; }
    return h.own ? 0.25 : 0;
  };
  // Whether the owner will write a name in the book: who they are to each other, how the town thinks of them and their name.
  const trusts = (o, p) => ST.aff(o, p) / 2 + p.rep / 3 + ST.famPts(p, 10) + (o.t[TR.kind] - 50) / 3 + Math.min(12, (ST.C.day - Math.max(p.b, p.arr || 0)) / 730) - (p.drink >= 2 ? 12 : 0) - (o.t[TR.amb] - 50) / 6;
  const tabPay = (l, h, r, amt) => { amt = Math.round(Math.min(amt, r[0])); if (amt < 1) return; ST.mv('h', h, 'b', l, amt, 'tabpay'); X.shopIn(l, amt); X.dbAdd(l, 'r', amt); r[0] -= amt; r[2] = ST.C.day; };
  const dropTab = (b, hi) => { const o = {}; let n = 0; for (const i in b.tab) if (+i !== +hi) { o[i] = b.tab[i]; n++; } if (n) b.tab = o; else ST.kdel(b, 'tab'); };
  ST.tabMonth = (pl) => {
    const T = ST.T, C = ST.C, b = pl.biz, k = pl.k, owner = ST.keeper(T, pl); let owed = 0, n = 0;
    if (b.tab) for (const i in b.tab) {
      const h = T.H[i], r = b.tab[i], hd = h.gone || !h.m.length ? null : ST.adults(h)[0]; if (!hd || !owner || hd === owner || h.m.indexOf(owner.id) >= 0) { dropTab(b, i); continue; } // (moved away with it, or married into it)
      const short = ST.shortEv(T, h) !== null;
      if (!short && h.sav > 1500) tabPay(pl, h, r, h.sav > 15000 ? r[0] : Math.max(50, (h.sav - 1500) * 0.06)); else if (!short && h.sav > 300) tabPay(pl, h, r, 40);
      if (r[0] < 1) { dropTab(b, i); continue; }
      if (r[4] === 0 && C.day - r[2] > 90 && ch(0.3)) {
        const v = (owner.t[TR.kind] - 50) + ST.aff(owner, hd) / 3 - (owner.t[TR.amb] - 50) / 2 - b.red * 10 - (b.cash < 3000 ? 15 : 0) + rnd() * 50;
        if (v < 0 && callOk(b)) callIn(T, C, pl, owner, h, hd, r); else if (v < 18) { r[4] = 1; r[5] = C.day; }
      } else if (r[4] && C.day - r[5] > 730 && C.day - r[2] > 365) { // never paid: written off, and not forgotten
        const e = ok(T, r[3]) ? r[3] : -1; if (e > 0 && r[0] >= 120 && ST.aff(owner, hd) < 20) { ST.bump1(owner, hd, -20, -30); if (ST.aff(owner, hd) < 0) owner.why['grudge' + hd.id] = e; if (r[0] >= 200 && ch(0.5)) ST.ffAdd(owner, hd, e); }
        dropTab(b, i); continue;
      }
      if (r[0] < 1) { dropTab(b, i); continue; }
      owed += r[0]; n++;
    }
    if (!owner) return;
    // Who goes on it this month, or further onto it.
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i]; if (h.gone || h.sav >= 40000 || !h.m.length || h.m.indexOf(owner.id) >= 0) continue;
      const r = b.tab ? b.tab[i] : null; if (r && r[4]) continue; const e = ST.shortEv(T, h); if (!e) continue;
      const nd = tabNeed(T, h, k); if (!nd || (SHOPK[k] ? ST.storeOf(T, h, k) !== pl.i : openOf(T, k)[0] !== pl)) continue;
      const mon = TABNEED[k] * (0.55 + h.m.length * 0.17), amt = Math.round(mon * (0.35 + rnd() * 0.35) / 10) * 10; if (r && r[0] + amt > mon * 3) continue;
      if (owed + amt > b.cash * TABSHARE) continue;
      if (!r) {
        if (n >= TABMAX || b.red >= 3 || ST.checkUp(T, b, h) || (k === 'bar' && ST.barRule(pl, 'book')) || (e.length > 1 || JOBK[T.ei[e[0]].k] ? nd * 0.8 : nd * 0.07) < rnd()) continue; /* (hard times with no job lost behind them: most get by) */ const hd = ST.adults(h)[0]; if (!hd || trusts(owner, hd) < 6 + rnd() * 10) continue;
        n++; putOn(pl, owner, h, hd, amt, e);
      } else { r[0] += amt; lent(pl, h, amt); }
      owed += amt;
    }
  };
  const lent = (pl, h, amt) => { ST.mv('b', pl, 'h', h, amt, 'tab'); X.dbAdd(pl, 'o', amt, 'c', amt); };
  // A family goes on the book: e the events that brought them there.
  const putOn = (pl, owner, h, hd, amt, e) => {
    const C = ST.C, b = pl.biz, k = pl.k, ox = { ln: ST.hhName(h), k: k }; if (pl.own < 0) ox.un = 1; const id = X.hold(ev('onbook', [hd.id, owner.id], { m: 1, p: pl.i, c: e, x: ox, f: 0 }));
    const o = {}; if (b.tab) for (const j in b.tab) o[j] = b.tab[j]; o[h.i] = [amt, C.day, C.day, id, 0, 0]; ST.kset(b, 'tab').tab = o; ST.bump1(hd, owner, 6, 4);
    if (SHOPK[k]) putStore(h, k, [pl.i, 'b', id, h.shop && h.shop[k] && h.shop[k][0] === pl.i ? h.shop[k][3] : 0]); // (whoever carried them in a hard year has them for good)
    lent(pl, h, amt);
  };
  // One thing put on a shop's book outside its month (S20-A: a late payday, a short month): whether the owner would, and doing it.
  ST.tabRoom = (pl, h, amt) => {
    const T = ST.T, b = pl.biz, o = ST.keeper(T, pl), hd = ST.adults(h)[0], r = b.tab ? b.tab[h.i] : null;
    if (!o || !hd || h.m.indexOf(o.id) >= 0 || (r && (r[4] || r[0] > 400)) || ST.tabOwed(b) + amt > b.cash * TABSHARE) return false;
    return !!r || (!ST.checkUp(T, b, h) && b.red < 3 && !(pl.k === 'bar' && ST.barRule(pl, 'book')) && (!b.tab || Object.keys(b.tab).length < TABMAX) && trusts(o, hd) >= 8);
  };
  ST.tabPut = (pl, h, amt, e) => { const r = pl.biz.tab ? pl.biz.tab[h.i] : null; if (r) { r[0] += amt; lent(pl, h, amt); } else putOn(pl, ST.keeper(ST.T, pl), h, ST.adults(h)[0], amt, e); };
  const callIn = (T, C, pl, owner, h, hd, r) => {
    const n = r[0], e = ev('tabcalled', [hd.id, owner.id], { m: 2, p: pl.i, c: [r[3]], x: { ln: ST.hhName(h), n: n, k: pl.k }, f: -2 });
    ST.kset(pl.biz, 'tcl').tcl = C.day; if (h.sav > 0) tabPay(pl, h, r, h.sav * 0.5); r[3] = X.hold(e); r[4] = 2; r[5] = C.day;
    ST.adults(h).forEach((p) => { ST.bump1(p, owner, -20, -12); if (ST.aff(p, owner) < -20 && p.why['grudge' + owner.id] == null) p.why['grudge' + owner.id] = e; }); ST.mem(hd, e, -2);
    if (h.shop && h.shop[pl.k] && h.shop[pl.k][1] === 'b') putStore(h, pl.k, null);
  };
  // Somebody on the book dies. When they were all the house had to pay with, the owner may tear out the pages: nobody owes
  // anything, and the family never forgets who did it. Else, with nobody left in the house, the estate pays what it can.
  const tabDeath = (p, h, e) => {
    const T = ST.T, left = h.m.map((i) => T.P[i]).filter((q) => q !== p && !q.d && age(q) >= 18), last = !left.length;
    if (!last && (left.length > 1 || h.sav > 12000)) return;
    for (const k in D.TABK) for (const l of openOf(T, k)) {
      const b = l.biz, r = b.tab ? b.tab[h.i] : null, o = r ? ST.keeper(T, l) : null; if (!r || !o || o === p) continue;
      if (r[0] >= 40 && here(o) && !o.jail && b.red < 6 && ch(clamp(0.5 + (o.t[TR.kind] - 50) / 90 + ST.aff(o, p) / 150 - (r[4] === 2 ? 0.35 : 0) - b.red * 0.06, 0.05, 0.95))) {
        const id = X.hold(ev('tornout', [p.id, o.id], { m: 3, p: l.i, c: [e, r[3]], x: { ln: ST.hhName(h), n: r[0], k: k }, f: 2 }));
        const fam = left.concat(p.kids.map((i) => T.P[i])).filter((q, i, a) => q && !q.d && here(q) && q !== o && age(q) >= 14 && a.indexOf(q) === i).slice(0, 8);
        const own = [o].concat(o.sp >= 0 ? [T.P[o.sp]] : [], o.kids.map((i) => T.P[i]).filter((q) => q && here(q) && age(q) >= 14)).slice(0, 4);
        fam.forEach((q) => { own.forEach((x) => { if (x !== q && here(x)) ST.bump1(q, x, 30, x === o ? 20 : 10); }); ST.mem(q, id, 3); if (SHOPK[k] && age(q) >= 18 && HH(q)) { const s = HH(q).shop; putStore(HH(q), k, [l.i, 'b', id, s && s[k] && s[k][0] === l.i ? s[k][3] : 0]); } });
        dropTab(b, h.i);
      } else if (last) { if (h.sav > 0) tabPay(l, h, r, h.sav); dropTab(b, h.i); }
    }
  };
  // (The last one of a house: before the estate is shared out, X.settle in sim4.js. Somebody left: once the day's work of a death is done.)
  { const s0 = X.settle; X.settle = (p, h, e, guest) => { if (!guest) tabDeath(p, h, e); return s0(p, h, e, guest); }; }
  ST.hook('die', (p, e) => { const h = p.hh0 != null && p.hh0 >= 0 ? ST.T.H[p.hh0] : null; if (h && !h.gone && h.m.length) tabDeath(p, h, e); });
  // A shop that closes takes what the families on its book can give it that week; the rest is lost with it (x.tb, for the words).
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => {
    const T = ST.T, b = pl.biz, n = b.tab ? ST.tabOwed(b) : 0; let c = 0;
    if (b.tab) { for (const i in b.tab) { const h = T.H[i], r = b.tab[i]; c++; if (!h.gone && h.m.length && h.sav > 500) tabPay(pl, h, r, h.sav * 0.4); } ST.kdel(b, 'tab'); }
    const e = c0(pl, causes, kind, red); if (n >= 200 && T.ei[e] && T.ei[e].x) { T.ei[e].x.tb = n; T.ei[e].x.tn = c; } return e;
  }; }
  // An 'onbook' event stays on record only while it matters: a family still on the book, one that shops there because of it,
  // or something later that came of it. Once a year the rest are let go like any small thing.
  ST.hook('year', () => {
    const T = ST.T, use = {}, L = []; for (let i = 0; i < T.E.length; i++) { const e = T.E[i], c = e.c; if (e.k === 'onbook' && e.keep) L.push(e); if (c) for (let j = 0; j < c.length; j++) use[c[j]] = 1; }
    if (!L.length) return; for (let i = 0; i < T.L.length; i++) { const t = T.L[i].biz && T.L[i].biz.tab; if (t) for (const k in t) use[t[k][3]] = 1; }
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone && h.shop) for (const k in h.shop) use[h.shop[k][2]] = 1; }
    for (let i = 0; i < T.live.length; i++) { const w = T.P[T.live[i]].why; for (const k in w) if (k.charCodeAt(0) === 103) use[w[k]] = 1; const r = T.P[T.live[i]].rk; if (r) for (const k in r) use[r[k][1]] = 1; } // (a grudge over it, or something never forgiven)
    if (T.ff) for (let i = 0; i < T.ff.length; i++) use[T.ff[i].ev] = 1; // (what two families' feud began with: S22-A)
    for (let i = 0; i < L.length; i++) if (!use[L[i].i]) L[i].keep = 0;
  });
  // ---------- The building and its machines (S19-B, D69) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // b.eq = [[code (D.EQ), the year it was bought, the year it was patched up or 0, its 'eqfail' event while it is broken or 0]],
  // one for each of D.EQUIP[kind]. A cooler past its life goes in a heat wave, a roof in a storm, the rest in any month;
  // a failure costs a day's trade and a choice (ST.eqFail): a new one, patched for four more years, or left broken, which costs
  // a little every month until there is money. b.sgn = [which letter of the name is out, since when, the event]: hardly anybody
  // fixes a letter, and it becomes part of the town.
  const eqLife = ST.eqLife = (T, l, c, y) => { const q = D.EQ[c]; return q[1] + Math.floor(ST.hashK(T.seed, l.i, c, y, 'eq') * (q[2] - q[1] + 1)); };
  const eqDue = ST.eqDue = (T, l, it) => (it[2] ? it[2] + 4 : it[1] + eqLife(T, l, it[0], it[1]));
  // What a shop has, by hash, as if every worn-out machine had been replaced in its time: some of it second-hand the day it opened. Pure.
  const eqMake = (T, l, y) => {
    const K = D.EQUIP[l.k]; if (!K) return null; const y0 = Math.min(y, ST.year(l.biz.open)), out = [];
    for (let i = 0; i < K.length; i++) {
      const c = K[i]; if (y < D.EQ[c][5]) continue; let b = Math.max(D.EQ[c][5], y0 - Math.floor(ST.hashK(T.seed, l.i, c, l.biz.open, 'eq0') * D.EQ[c][1] * 0.7));
      for (let n = 0; n < 40; n++) { const z = b + eqLife(T, l, c, b) + 1 + Math.floor(ST.hashK(T.seed, l.i, c, b, 'late') * 3); if (z > y) break; b = z; }
      out.push([c, b, 0, 0]);
    }
    return out;
  };
  const eqOf = (T, l) => { const b = l.biz; if (!b.eq && D.EQUIP[l.k]) ST.kset(b, 'eq').eq = eqMake(T, l, ST.year(T.day)); return b.eq || NONE; };
  // An ordinary day's sales, from the last month in the book. Pure.
  const daySales = (l) => { const m = l.db && l.db.m; return m && m.length ? Math.min(900, m[m.length - 1][3] / 26) : 90; };
  // Whether this Friday's pay (a week of it, S20-A) is more than there is for it (D75): ST.payroll gives both numbers, or null. After a
  // month without a living in it the suppliers want their money first, six weeks of goods; till then they wait. Pure.
  const goodsDue = (l) => { const m = l.db && l.db.m, r = m && m.length && l.biz.red >= 1 && D.DB[l.db.c] ? m[m.length - 1] : null, k = r ? D.DB[l.db.c].indexOf('g') + 1 : 0; return k ? Math.round(1.5 * (r[k] || 0)) : 0; };
  ST.payDue = (l) => { const T = ST.T, S = l.biz.staff; let n = 0; for (let i = 0; i < S.length; i++) if (S[i] !== l.own) n += ST.wage(T.P[S[i]]); return Math.round(n * 12 / 52); };
  ST.payShort = (l) => { const b = l.biz; return !!b && !b.closed && !b.pub && l.own >= 0 && l.k !== 'mill' && l.k !== 'farm' && (b.red >= 1 || b.cash < 6000) && b.staff.length > 0 && ST.payDue(l) > Math.max(0, b.cash - goodsDue(l)); };
  ST.payroll = (l) => (ST.payShort(l) ? { need: ST.payDue(l), cash: Math.max(0, Math.round(l.biz.cash - goodsDue(l))), sup: goodsDue(l) > 0 ? 1 : 0 } : null);
  const eqDone = (T, it) => { const e = T.ei[it[3]]; if (e && e.keep === 2) e.keep = 0; it[3] = 0; };
  // A new one or a repair, paid out of the till; what a plumber does goes to the town's own shop when there is one.
  const HEATK = { walkin: 1, cooler: 1, icer: 1, roof: 1, boiler: 1, furnace: 1 };
  const eqPay = (T, pl, c, amt) => {
    const s = HEATK[c] && pl.k !== 'trades' ? ST.tradesShop(T) : null, v = s ? Math.round(amt * 0.45) : 0;
    ST.mv('b', pl, 'out', null, amt - v, 'machine'); if (v) { ST.mv('b', pl, 'b', s, v, 'machine'); X.shopIn(s, v); ST.kset(s.biz, 'rin').rin = (s.biz.rin || 0) + v; }
    X.dbAdd(pl, 'o', amt);
  };
  const eqNew = (T, pl, it, amt) => { eqPay(T, pl, it[0], amt); it[1] = ST.C.y; it[2] = 0; if (it[3]) eqDone(T, it); if (it[0] === 'sign' && pl.biz.sgn) ST.kdel(pl.biz, 'sgn'); };
  // Another name over the door: the dead letter goes with the old one.
  ST.newSign = (pl) => { const b = pl.biz, it = b && b.eq ? b.eq.find((r) => r[0] === 'sign') : null; if (it && it[3]) eqDone(ST.T, it); if (b && b.sgn) ST.kdel(b, 'sgn'); };
  // Something gives out: c what finished it off (a heat wave, a storm), or nothing but age.
  const MEAT = { walkin: 1, cooler: 1 }, FOODK = { diner: 1, grocery: 1, bar: 1, pizza: 1, cafe: 1, bakery: 1 };
  ST.eqFail = (pl, it, c, hr) => {
    const T = ST.T, C = ST.C, b = pl.biz, o = pl.own >= 0 ? T.P[pl.own] : null, k = it[0], cost = Math.round(D.EQ[k][3] * (0.9 + rnd() * 0.2) / 10) * 10, x = { it: k, y: it[1], n: C.y - it[1] };
    const short = ST.payShort(pl), amb = o ? o.t[TR.amb] : 40; let w = o ? [o.id] : [];
    if (k === 'sign') { const L = []; for (let i = 0; i < pl.n.length; i++) if (/[A-Za-z]/.test(pl.n[i])) L.push(i); const at = L[ri(L.length)]; x.lt = pl.n[at].toUpperCase(); x.do = !short && amb > 68 && b.cash > 6000 ? 'new' : 'no'; if (x.do === 'no') ST.kset(b, 'sgn').sgn = [at, C.day, 0]; }
    else {
      const lost = daySales(pl); ST.kset(b, 'sx').sx = (b.sx || 0) - Math.round(lost);
      x.do = short || b.cash < cost * 0.5 ? 'no' : b.cash > cost * 2.5 && (it[2] || amb + rnd() * 70 > (cost > 1200 ? 95 : 85)) ? 'new' : 'fix'; // (patched once already: a new one)
      // The meat goes into the freezer in the church basement, and the owner owes the pastor one.
      if (MEAT[k] && FOODK[pl.k]) { const ch0 = ST.firstLot('church'), pa = ch0 && ch0.biz && !ch0.biz.closed ? ch0.biz.staff.map(P).find((p) => p.job && p.job.role === 'pastor' && here(p)) : null; if (pa && o && pa !== o) { x.ch = 1; w = [o.id, pa.id]; } }
    }
    const e = ev('eqfail', w, { m: 1, p: pl.i, h: hr, c: [c], x: x, f: -1 });
    if (x.ch) { X.owe(T.P[w[1]], o, e); ST.bump1(o, T.P[w[1]], 5, 5); }
    if (x.do === 'new') eqNew(T, pl, it, cost);
    else if (x.do === 'fix') { eqPay(T, pl, k, Math.round(cost * 0.35)); it[2] = C.y; if (it[3]) eqDone(T, it); }
    else { if (it[3]) eqDone(T, it); it[3] = e; if (T.ei[e] && !T.ei[e].keep) T.ei[e].keep = 2; if (b.sgn && k === 'sign') b.sgn[2] = e; }
    return e;
  };
  // What an old machine came in with: the day the shop opened, or changed hands.
  const eqRoot = ST.eqRoot = (T, pl) => { const b = pl.biz, o = pl.own >= 0 ? T.P[pl.own] : null; return ok(T, b.ev) ? b.ev : o && ok(T, o.why.biz) ? o.why.biz : T.foundEv; };
  const lateOf = (pl) => 9 + Math.floor(ST.hashK(ST.T.seed, pl.i, ST.C.day, 'eqh') * 8);
  ST.hook('day', (C) => { // the first day of a heat wave (sim8.js): the old coolers
    const T = ST.T, f = T.flags.heat; if (!f || !T.ei[f.ev] || T.ei[f.ev].d !== C.day) return;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i], b = l.biz; if (!b || b.closed || !D.EQUIP[l.k]) continue; const E = eqOf(T, l); for (let j = 0; j < E.length; j++) if (D.EQ[E[j][0]][4] === 'heat' && !E[j][3]) { const over = C.y - eqDue(T, l, E[j]); if (over >= 0 && ch(Math.min(1, (0.45 + over * 0.1) * (ST.TEST.eq || 1)))) ST.eqFail(l, E[j], f.ev, 16); } }
  });
  { const s0 = ST.storm; ST.storm = () => { // the first day of a storm: the old roofs
    s0(); const T = ST.T, C = ST.C; let e = -1;
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i], b = l.biz; if (!b || b.closed || !D.EQUIP[l.k]) continue; const E = eqOf(T, l), it = E.find((r) => r[0] === 'roof'); if (!it || it[3]) continue; const over = C.y - eqDue(T, l, it); if (over < 0 || !ch(Math.min(1, (0.05 + over * 0.02) * (ST.TEST.eq || 1)))) continue;
      if (e < 0) { for (let n = T.E.length - 1; n >= 0 && T.E[n].d === C.day; n--) if (T.E[n].k === 'hailstorm' || T.E[n].k === 'tornado' || T.E[n].k === 'tstorm') { e = T.E[n].i; break; } if (e < 0 && !ST.coarse) e = ev('tstorm', [], { m: 1, h: 20 }); }
      ST.eqFail(l, it, e > 0 ? e : eqRoot(T, l), 21); // (in the town's past a storm nobody wrote down stays that way)
    }
  }; }
  // What the machines, the score in the window and a lost license cost a month's trade. (The 1.006: a machine used to be
  // part of the upkeep and is paid for by itself now, about $30 a month.)
  ST.eqX = (pl) => {
    const b = pl.biz, day = ST.C.day; let f = b.eq ? 1.006 : 1; if (b.eq) for (let i = 0; i < b.eq.length; i++) if (b.eq[i][3]) f *= b.eq[i][0] === 'sign' ? 0.995 : 0.965;
    if (b.hs && b.hs[0] < 75 && day - b.hs[1] < 92) f *= 0.9; if (b.dry && day < b.dry) f *= 0.45; return f;
  };

  // ---------- The inspector (S19-B, D70) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // ST.inspector(y): who the county sends, the same one for about ten years, by a hash of the decade. Pure.
  ST.inspector = (y) => { const T = ST.T, k = Math.floor((y + 3) / 10), f = ST.hashK(T.seed, k, 'insp') < 0.1 + (y > 1980 ? 0.25 : 0), L = f ? D.F : D.M, N = L[Math.max(0, Math.min(L.length - 1, Math.floor((k * 10 - 48 - D.NDEC) / 10)))]; return { f: f ? 1 : 0, fn: N[Math.floor(ST.hashK(T.seed, k, 'inspf') * Math.min(40, N.length))], ln: D.L[Math.floor(ST.hashK(T.seed, k, 'inspl') * D.L.length)] }; };
  // One visit: the machines past their time, what the owner tries to hide, the cats out back, whoever cooks. b.hs = [the
  // score, the day, what cost it most, the event]. Under 75 people read it in the window, and a tenth of the trade is gone for three months.
  ST.inspect = (pl) => {
    const T = ST.T, C = ST.C, b = pl.biz, o = pl.own >= 0 ? T.P[pl.own] : null, E = eqOf(T, pl), L = [];
    for (let i = 0; i < E.length; i++) { const it = E[i]; if (it[0] === 'sign') continue; const over = C.y - eqDue(T, pl, it); L.push([it[3] ? 13 : over >= 0 ? Math.min(11, 4 + over * 1.5) : it[2] ? 3 : 0, it[0], it[3]]); }
    if (o && pl.k !== 'bar' && pl.k !== 'alley' && o.t[TR.honest] < 45 && ch(0.4)) L.push([7 + (45 - o.t[TR.honest]) / 4, 'dates', 0]);
    const cats = pl.k === 'diner' ? ST.colony(pl.i).length : 0; if (cats > 1 && ch(0.35)) L.push([Math.min(12, 5 + cats), 'cats', 0]); // (somebody fed them early, most years)
    let c = null; for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p.job && COOK[p.job.role] && (!c || p.job.since < c.job.since)) c = p; } c = c || o; if (c && (c.js || 40) < 55) L.push([(55 - (c.js || 40)) / 4, 'kitchen', 0]);
    let n = 100 - rnd() * rnd() * 22, top = null; for (let i = 0; i < L.length; i++) { n -= L[i][0]; if (L[i][0] >= 3 && (!top || L[i][0] > top[0])) top = L[i]; } n = Math.round(clamp(n, 41, 100)); if (n >= 94) top = null; // (nothing worth writing down)
    const x = { n: n, y: top ? top[1] : '' }; if (top && top[2] && ok(T, top[2])) x.cw = top[2]; else if (b.hs && ok(T, b.hs[3])) x.cw = b.hs[3];
    // Only the town's lowest of the year stays on record.
    let low = null; for (let i = 0; i < T.L.length; i++) { const l = T.L[i], h = l.biz && !l.biz.closed ? l.biz.hs : null; if (l !== pl && h && ST.year(h[1]) === C.y && (!low || h[0] < low[0])) low = h; }
    const m = !low || n < low[0] ? 2 : 1; if (m === 2 && low && ok(T, low[3])) { const o = T.ei[low[3]]; o.m = 1; for (let i = T.E.length - 1; i >= 0 && T.E[i].i > o.i; i--) if (T.E[i].c && T.E[i].c.indexOf(o.i) >= 0) { o.keep = 1; break; } } // (something it led to still names it: found on seed 1010)
    const e = ev('inspected', o ? [o.id] : [], { m: m, p: pl.i, h: Math.max(10, D.HOURS[pl.k][0] + 1), c: [eqRoot(T, pl)], x: x, f: n < 75 ? -1 : n > 94 ? 1 : 0 });
    ST.kset(b, 'hs').hs = [n, C.day, x.y, e]; return e;
  };
  // (Nobody from the county comes on a holiday, and no owner is behind the bar then to make a rule: the next day.)
  const holDay = () => !!ST.holOff && ST.holOff('hall', ST.hol(ST.C.day));
  ST.TODO.inspect = (t) => { const l = ST.T.L[t.pl]; if (holDay()) { ST.todo(ST.C.day + 1, 'inspect', { pl: t.pl }); return; } if (l.biz && !l.biz.closed && D.INSPECT[l.k]) ST.inspect(l); };

  // The bar's license (D70): the council renews it every May. Nobody votes on it unless there was a fight there, or somebody drove
  // home drunk from it, or the county gave it a bad score, in the year before; then it is an issue like any other. Voted down, the bar pours
  // nothing for two months (b.dry), and then has it back. b.lic = [the year it was last up, the vote or 0, 1 if it was lost].
  const BADK = { fight: 1, dui: 1, tablefight: 0 };
  ST.stanceBar = (p) => { const T = ST.T, l = T.council.issues.find((i) => i.k === 'licence'), b = l ? l.pl : -1; return 6 - (p.t[TR.faith] - 50) * 0.5 - (p.t[TR.trad] - 50) * 0.25 - (ST.remembers(p, 'fight') >= 0 ? 14 : 0) + (p.job && T.L[p.job.pl].k === 'bar' ? 60 : 0) + (p.rt && X.rtAt(p, b) ? 25 : p.drink ? 8 : 0); };
  const licence = (T, C, pl) => {
    let bad = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 365; i--) { const e = T.E[i]; if (BADK[e.k] && (e.p === pl.i || (e.k === 'dui' && X.rtAt(P(e.w[0]), pl.i)))) { bad = e.i; if (e.k === 'fight') break; } }
    if (bad < 0 && pl.biz.hs && pl.biz.hs[0] < 75 && C.day - pl.biz.hs[1] < 365 && ok(T, pl.biz.hs[3])) bad = pl.biz.hs[3];
    ST.kset(pl.biz, 'lic').lic = [C.y, 0, 0]; if (bad > 0 && ST.raise('licence', bad)) T.council.issues[T.council.issues.length - 1].pl = pl.i;
  };
  ST.licenceDone = (is, e, pass) => {
    const T = ST.T, l = T.L[is.pl]; if (pass) delete T.flags.licence; if (!l || !l.biz || l.biz.closed) return;
    ST.kset(l.biz, 'lic').lic = [ST.C.y, X.hold(e), pass ? 0 : 1]; if (!pass) ST.kset(l.biz, 'dry').dry = ST.C.day + 61;
  };

  // ---------- The owner's worries (S19-B, D75) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // When this Friday's pay is more than there is for it the owner does one of four things, by nature: calls in the biggest tab
  // on the book, sends everybody home a day a week (b.cut = the day: a fifth less pay, and a day less each on the roster, until
  // a month pays a living again), asks the bank, or waits. A repair waits by itself (ST.eqFail). No event of its own: it shows in what comes of it.
  { const w1 = ST.wage; ST.wage = (p) => { const w = w1(p); if (!p.job || p.job.role === 'owner') return w; const b = ST.T.L[p.job.pl].biz; return b && b.cut ? w * 0.8 : w; }; }
  const worried = (T, C, pl, o) => {
    const b = pl.biz, t = o.t, O = [['wait', 8 + t[TR.trad] / 4]]; if (b.staff.some((i) => i !== pl.own) && !b.cut) O.push(['cut', 18 + (100 - t[TR.kind]) / 5]);
    let big = -1; if (b.tab && callOk(b)) for (const i in b.tab) { const r = b.tab[i], h = T.H[i]; if (r[4] < 2 && r[0] >= 40 && C.day - r[1] > 45 && !h.gone && ST.adults(h).length && (big < 0 || r[0] > b.tab[big][0])) big = +i; } if (big >= 0) O.push(['tab', 18 + (50 - t[TR.kind]) / 3 + t[TR.amb] / 6]);
    if (HH(o) && !ST.saidNo(b) && (b.loan || 0) + ST.shopOwed(HH(o)) < 12000 && b.q > 35) O.push(['bank', 8 + t[TR.amb] / 4]);
    const c = X.ranked(O, (x) => x[1], 22)[0][0];
    if (c === 'cut') ST.kset(b, 'cut').cut = C.day;
    else if (c === 'tab') { const h = T.H[big]; callIn(T, C, pl, o, h, ST.adults(h)[0], b.tab[big]); if (b.tab[big] && b.tab[big][0] < 1) dropTab(b, big); }
    else if (c === 'bank') ST.shopLoan(o, pl, 4000, eqRoot(T, pl));
  };
  // Once a month a shop, after its month is written down (businesses(), sim3.js).
  ST.eqMonth = (pl, owner) => {
    const T = ST.T, C = ST.C, b = pl.biz, E = eqOf(T, pl), short = ST.payShort(pl);
    for (let i = 0; i < E.length; i++) {
      const it = E[i], q = D.EQ[it[0]], sign = it[0] === 'sign';
      if (it[3]) { // broken: until there is money for it (a letter in the sign: hardly ever)
        if (!short && b.cash > q[3] * 1.6 && ch(sign ? 0.004 : 0.4)) { if (sign || b.cash > q[3] * 3) eqNew(T, pl, it, q[3]); else { eqPay(T, pl, it[0], Math.round(q[3] * 0.35)); it[2] = C.y; eqDone(T, it); } }
        continue;
      }
      const over = C.y - eqDue(T, pl, it); if (over < 0) continue;
      if (over >= 5 && !sign && b.cash > q[3] * 3) { if (ch(0.1)) eqNew(T, pl, it, q[3]); continue; } // (changed before it could break: no story)
      if (!q[4] && ch(Math.min(1, (0.05 + over * 0.01) * (ST.TEST.eq || 1)))) ST.eqFail(pl, it, eqRoot(T, pl), lateOf(pl));
    }
    const K = D.EQUIP[pl.k]; if (K && E.length < K.length && b.cash > 9000 && ch(0.05)) for (let i = 0; i < K.length; i++) if (C.y >= D.EQ[K[i]][5] && !E.some((r) => r[0] === K[i])) { const it = [K[i], C.y, 0, 0]; E.push(it); eqPay(T, pl, K[i], D.EQ[K[i]][3]); break; } // (the first espresso machine in town)
    // The county comes once a year, on a weekday.
    if (D.INSPECT[pl.k] && C.m === Math.floor(ST.hashK(T.seed, pl.i, 'insp') * 12)) { if (C.dow === 0 || C.dow === 6) ST.todo(C.day + (C.dow === 0 ? 1 : 2), 'inspect', { pl: pl.i }); else ST.TODO.inspect({ pl: pl.i }); }
    if (pl.k === 'bar' && C.m === 4) licence(T, C, pl); if (b.dry && C.day >= b.dry) ST.kdel(b, 'dry');
    if (b.bc) checkMonth(T, C, pl); if (b.hid) motelMonth(T, pl); if (b.cut && (!owner || (!short && b.red === 0))) ST.kdel(b, 'cut');
    if (owner && short) worried(T, C, pl, owner);
    if (b.shk != null && owner) handPay(T, C, pl, owner); if (pl.k === 'bar') barMonth(T, C, pl);
  };

  // ---------- Weddings and funerals ring the till (S19-B, D72) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // What a wedding or a funeral orders from the town's shops: x.ord on its event, [[the lot, what, how much (1990 dollars), who did
  // it or -1, the day of the week and the year her hair had been done there every week, or 0, 0]]: cake, flowers, hair, rooms (for family who moved away), food. Real money: the family's, or the guests' ('in').
  const openShop = (T, k) => openOf(T, k)[0] || T.L.find((l) => l.k === k && l.biz && !l.biz.closed && !l.biz.pub) || null;
  const order = (T, ord, k, what, amt, h, who, nt) => {
    const l = openShop(T, k); if (!l) return; amt = Math.round(amt); if (h && h.sav < amt + 200) return; // (somebody's aunt does it)
    if (h) ST.mv('h', h, 'b', l, amt, 'order'); else ST.mv('in', null, 'b', l, amt, 'order'); X.shopIn(l, amt);
    const g = Math.round(amt * D.BOOKS[k][0]); ST.mv('b', l, 'out', null, g, 'goodscost'); X.dbAdd(l, 'o', g, 'g', g); ST.kset(l.biz, 'rin').rin = (l.biz.rin || 0) + amt - g;
    ord.push([l.i, what, amt, who >= 0 ? who : -1, 0, 0]);
    if (what === 'rooms') ST.signIn(l, 'kin', Math.min(2, Math.max(1, Math.round(amt / 28 / nt))), nt, -1);
  };
  // Her usual at the salon goes with her the day she dies (sim5.js): the funeral's own to-do carries it, [the lot, the days, since].
  { const d0 = ST.die; ST.die = function (p) {
    let s = null; if (p && !p.d && p.rt && p.sex === 'f') for (let i = 0; i < p.rt.length; i++) { const l = ST.T.L[p.rt[i][0]]; if (l && l.k === 'salon') s = [l.i, p.rt[i][1], ST.year(p.rt[i][3])]; }
    const r = d0.apply(this, arguments); if (s) { const t = ST.T.todo.find((x) => x.k === 'funeral' && x.p === p.id); if (t) t.sal = s; } return r;
  }; }
  // Whoever has cut hair there longest. Pure.
  const stylist = (T) => { const l = openShop(T, 'salon'); let b = l && l.own >= 0 ? T.P[l.own] : null; if (l) for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p.job && here(p) && (!b || p.job.since < b.job.since)) b = p; } return b ? b.id : -1; };
  const awayKin = (T, p) => { const L = p.pa.concat(p.kids, ST.sibs(p)); let n = 0; for (let i = 0; i < L.length; i++) { const q = L[i] >= 0 ? T.P[L[i]] : null; if (q && !q.d && q.aw) n++; } return n; };
  const todays = (T, k, id, n0) => { for (let i = T.E.length - 1; i >= n0; i--) { const e = T.E[i]; if (e.k === k && e.w[0] === id) return e; } return null; };
  { const w0 = ST.wedding; ST.wedding = (t) => {
    const T = ST.T, n0 = T.E.length, r = w0(t), e = todays(T, 'wedding', t.a, n0); if (!e) return r;
    const p = P(t.a), q = P(t.b), br = p.sex === 'f' ? p : q, ord = []; let h = null; for (let i = 0; i < br.pa.length && !h; i++) { const f = br.pa[i] >= 0 ? P(br.pa[i]) : null; if (f && !f.d && here(f) && HH(f) && HH(f).sav > 3000 && br.ex.length === 0) h = HH(f); } h = h || HH(p) || HH(q); if (!h) return r;
    const big = clamp(h.sav / 12000, 0.6, 2);
    order(T, ord, 'bakery', 'cake', 55 * big, h); order(T, ord, 'florist', 'flowers', 70 * big, h); if (br.sex === 'f') order(T, ord, 'salon', 'hair', 24, h, stylist(T));
    const g = Math.min(8, awayKin(T, p) + awayKin(T, q)); if (g) order(T, ord, 'motel', 'rooms', Math.ceil(g / 2) * 56, null, -1, 2); if (ord.length) e.x.ord = ord; return r;
  }; }
  { const f0 = ST.funeral; ST.funeral = (t) => {
    const T = ST.T, n0 = T.E.length, r = f0(t), e = todays(T, 'funeral', t.p, n0); if (!e) return r;
    const p = P(t.p), ord = [], w = p.wid0 != null && p.wid0 >= 0 ? P(p.wid0) : null, k = w && here(w) ? w : p.kids.map(P).find((c) => here(c) && age(c) >= 21), h = k ? HH(k) : null, n = e.x.n || 0;
    // (Most of the flowers are from everybody else.)
    order(T, ord, 'florist', 'flowers', 60 + n * 4, null); if (p.sex === 'f' && (p.d || T.day) - p.b > 40 * 365) { const n1 = ord.length, s = t.sal; order(T, ord, 'salon', 'viewing', 24, h, stylist(T)); if (ord.length > n1 && s && s[0] === ord[n1][0]) { let d = 0; while (d < 6 && !(s[1] & (1 << d))) d++; ord[n1][4] = d; ord[n1][5] = s[2]; } }
    order(T, ord, openShop(T, 'bakery') ? 'bakery' : 'diner', 'food', 30 + n, h); const g = Math.min(8, awayKin(T, p)); if (g) order(T, ord, 'motel', 'rooms', Math.ceil(g / 2) * 28, null, -1, 1); if (ord.length) e.x.ord = ord; return r;
  }; }

  // ---------- The rules of the bar (S19-C, D66) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // b.rules = [[code, the night's event, the day it went up, its 'barrule' event]], five at most, gone when somebody else owns
  // the place. Each comes of a real night, and goes up the day after it:
  //   'pol'  no politics: a fight there over a vote, or an argument over one that nearly was
  //   'keys' keys go in the jar: one of its drinkers wrecked the car. Half as many wrecks after it, and somebody drives them home
  //   'cut'  three drinks, then coffee: one of them was stopped on the way home. Three in ten fewer are
  //   'out'  a fight and you're out a month: three in ten fewer fights
  //   'ends' two men sit at opposite ends (x.a and x.b of its event): a fight between two families' enemies
  //   'book' nobody new on the book: a bar tab that had to be called in
  // Its drinkers are whoever drinks and has it as their bar (ST.storeOf): the usual hours (p.rt) are only kept in the last years.
  const barOpen = (T) => openOf(T, 'bar')[0] || null;
  ST.barRule = (l, k) => { const R = l.biz && l.biz.rules; if (R) for (let i = 0; i < R.length; i++) if (R[i][0] === k) return R[i]; return null; };
  ST.atBar = (T, p) => { const h = p.drink >= 1 ? HH(p) : null; if (!h || !barOpen(T)) return -1; const s = ST.storeOf(T, h, 'bar'); return s >= 0 ? s : -1; };
  const ruleFor = (T, p, k) => { const i = ST.atBar(T, p); return i >= 0 ? ST.barRule(T.L[i], k) : null; };
  // Somebody drives home from it having had too much: 1 a wreck, 2 their keys were in the jar, 0 neither. One roll.
  ST.driveRoll = (p, x) => { const r = rnd(); return r >= x ? 0 : r >= x * 0.5 && ruleFor(ST.T, p, 'keys') ? 2 : 1; };
  const barman = (T, l) => { let b = null; for (let i = 0; i < l.biz.staff.length; i++) { const p = T.P[l.biz.staff[i]]; if (p.job && here(p) && p.id !== l.own && (!b || p.job.since < b.job.since)) b = p; } return b || (l.own >= 0 ? T.P[l.own] : null); };
  ST.barman = barman;
  ST.tookKeys = (p) => {
    const T = ST.T, l = T.L[ST.atBar(T, p)], b = barman(T, l), r = ST.barRule(l, 'keys'); if (!b || b === p || !ok(T, r[3])) return;
    ST.bump1(p, b, 4, 6); if (!ST.coarse) ev('moment', [b.id, p.id], { m: 1, p: l.i, h: 23, c: [r[3]], x: { t: '{0} put {1f}’s keys in the jar and drove {1m} home.', c: 'town' }, f: 0 });
  };
  ST.cutOff = (p) => !!ruleFor(ST.T, p, 'cut') && ch(0.3);
  ST.keptOut = (l) => !!ST.barRule(l, 'out') && ch(0.3);
  // How likely a shove at a place is to come to blows, against anywhere else.
  const POLT = { politics: 1, 'the council': 1, 'the election': 1, 'the vote': 1 };
  const political = (t) => { if (!t) return false; if (POLT[t]) return true; for (const k in D.ISSUES) if (D.ISSUES[k] === t) return true; return false; };
  ST.barX = (pl, t) => { const l = pl >= 0 ? ST.T.L[pl] : null; return !l || l.k !== 'bar' || !l.biz || !l.biz.rules ? 1 : (ST.barRule(l, 'out') ? 0.7 : 1) * (political(t) && ST.barRule(l, 'pol') ? 0.3 : 1); };
  // What two men at the bar have to fight over besides each other: the election, when they want different people, or what the
  // council is about to vote on, when they are on opposite sides of it. '' when neither. No dice.
  ST.fightOver = (p, o) => {
    const T = ST.T, c = T.council; let a = null, b = null;
    if (c.race && c.race.c.length > 1) { let av = -1e9, bv = -1e9; for (let i = 0; i < c.race.c.length; i++) { const q = T.P[c.race.c[i]]; if (!q || q.d) continue; const x = ST.aff(p, q), y = ST.aff(o, q); if (x > av) { av = x; a = q; } if (y > bv) { bv = y; b = q; } } if (a && a !== b) return 'the election'; }
    for (let i = 0; i < c.issues.length; i++) { const k = c.issues[i].k, x = ST.stance(p, k), y = ST.stance(o, k); if (D.ISSUES[k] && ((x > 10 && y < -10) || (x < -10 && y > 10))) return D.ISSUES[k]; }
    return '';
  };
  const RULEK = { fight: 1, crash: 1, dui: 1, argue: 1, tabcalled: 1 };
  const ruleDue = (l, k, e, odds, o) => { if (ST.barRule(l, k) || (l.biz.rules && l.biz.rules.length >= 5) || !ch(odds)) return; ST.todo(ST.C.day + 1, 'barrule', Object.assign({ pl: l.i, r: k, ev: X.hold(e.i) }, o)); };
  ST.hook('ev', (e) => {
    if (RULEK[e.k] !== 1) return; const T = ST.T, x = e.x || {};
    if (e.k === 'crash' || e.k === 'dui') { if (e.k === 'crash' && !x.drunk) return; const i = ST.atBar(T, T.P[e.w[0]]); if (i >= 0) ruleDue(T.L[i], e.k === 'dui' ? 'cut' : 'keys', e, e.k === 'dui' ? 0.35 : 0.9); return; }
    const l = e.p != null && e.p >= 0 ? T.L[e.p] : null; if (!l || l.k !== 'bar' || !l.biz || l.biz.closed) return;
    if (e.k === 'tabcalled') { ruleDue(l, 'book', e, 0.6); return; }
    let t = x.t; if (!t && e.c) for (let i = 0; i < e.c.length; i++) { const a = T.ei[e.c[i]]; if (a && a.k === 'argue' && a.x) t = a.x.t; }
    if (e.k === 'argue') { if (x.st >= 4 && political(t)) ruleDue(l, 'pol', e, 0.7); return; }
    if (political(t) && !ST.barRule(l, 'pol')) ruleDue(l, 'pol', e, 0.9);
    else { const p = T.P[e.w[0]], q = T.P[e.w[1]], r = p.r[q.id]; if (r && r[4] && !ST.barRule(l, 'ends')) ruleDue(l, 'ends', e, 0.6, { a: p.id, b: q.id }); else ruleDue(l, 'out', e, 0.5); }
  });
  ST.TODO.barrule = (t) => {
    const T = ST.T, l = T.L[t.pl], b = l.biz; if (l.k !== 'bar' || !b || b.closed || ST.barRule(l, t.r) || !ok(T, t.ev)) return;
    if (holDay()) { ST.todo(ST.C.day + 1, 'barrule', Object.assign({ pl: t.pl, r: t.r, ev: t.ev }, t.a == null ? {} : { a: t.a, b: t.b })); return; }
    const p = l.own >= 0 ? T.P[l.own] : barman(T, l); if (!p || !here(p)) return; const x = { r: t.r };
    if (t.r === 'ends') { if (!here(T.P[t.a]) || !here(T.P[t.b])) return; x.a = t.a; x.b = t.b; }
    const e = X.hold(ev('barrule', [p.id], { m: 1, p: l.i, h: 16, c: [t.ev], x: x, f: 0 })); ST.kset(b, 'rules').rules = (b.rules || []).concat([[t.r, t.ev, ST.C.day, e]]);
  };
  // Once a month, one of its own is sick: a jar goes on the bar, and whoever drinks there puts something in it.
  // b.jar = [who it was for, the day, what was in it, the illness, its 'help' event, kept while it is the last one].
  const barMonth = (T, C, l) => {
    const b = l.biz; if (b.closed) return;
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p.ill || !p.ill.ev || p.drink < 1 || !here(p) || !ok(T, p.ill.ev) || (b.jar && b.jar[3] === p.ill.ev) || (T.ei[p.ill.ev].x && T.ei[p.ill.ev].x.s) || ST.atBar(T, p) !== l.i) continue;
      const seen = {}, L = []; let n = 0; seen[p.hh] = 1;
      for (let j = 0; j < T.live.length; j++) { const q = T.P[T.live[j]]; if (q.drink < 2 || seen[q.hh] || !here(q) || age(q) < 21 || ST.atBar(T, q) !== l.i) continue; const h = HH(q); if (!h || h.sav < 400) continue; seen[q.hh] = 1; const g = Math.min(25, 5 + Math.round(h.sav * 0.001)); L.push([h, g]); n += g; }
      if (L.length < 3) continue; const w = barman(T, l); if (!w || w === p) continue;
      if (b.jar) { const o = T.ei[b.jar[4]]; if (o && o.keep === 2) o.keep = 0; } L.forEach((r) => ST.mv('h', r[0], 'h', HH(p), r[1], 'help'));
      ST.bump1(p, w, 8, 8); const e = ev('help', [w.id, p.id], { m: 1, p: l.i, h: 18, c: [p.ill.ev], x: { k: 'jar', n: n, g: L.length }, f: 2 }); ST.kset(b, 'jar').jar = [p.id, C.day, n, p.ill.ev, e]; if (T.ei[e].keep !== 1) T.ei[e].keep = 2; return;
    }
  };

  // ---------- A shop changes hands (S19-C, D74) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // An owner stops working, and nobody in the family wants the place: the one who has worked there longest buys it on a handshake.
  // The loan is a T.D entry from the old owner to the new one with a few more fields: hs the lot, left what is still owed, mo
  // what a month costs; b.shk is its number in T.D. A hundred and twenty payments, each out of what the new owner took home
  // that month (ST.handPay); a month that paid nothing pays nothing, and the ten years run longer. The sign stays: the town
  // goes on saying the old name, and l.on = [the name on the papers, since, the old owner] waits until nobody is left who
  // knew the old owner, or forty years. Then the sign is painted over.
  ST.shake = (pl, old, cause) => {
    const T = ST.T, C = ST.C, b = pl.biz, late = ST.tuneAt('retAge', C.y) - 8; let s = null;
    for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p === old || !p.job || p.job.role === 'owner' || !here(p) || p.jail || !HH(p) || p.hh === old.hh || C.day - p.job.since < 1096 || age(p) < 22 || age(p) > late || ST.aff(old, p) < -20 || p.drink >= 3) continue; if (!s || p.job.since < s.job.since) s = p; }
    if (!s) return false;
    const r = pl.db ? ST.dbYear(pl, C.y - 1) : null, mo = clamp(Math.round((r && r.t ? r.t / 12 : 600) * 0.12 / 5) * 5, 40, 400), was = pl.n, yrs = Math.round((C.day - s.job.since) / 365.25);
    ST.unhire(s); s.job = { pl: pl.i, role: 'owner', since: C.day }; s.st = 'work'; delete s.why.jobless; pl.own = s.id; ST.newOwner(pl, old, null);
    const mine = D.BIZ[pl.k].own ? D.BIZ[pl.k].own(s.ln) : ''; if (mine && mine !== was) ST.kset(pl, 'on').on = [mine, pl.on ? pl.on[1] : C.day, pl.on ? pl.on[2] : old.id]; else if (pl.on) ST.kdel(pl, 'on');
    const e = X.hold(ev('handover', [s.id, old.id], { m: 3, c: [cause], p: pl.i, x: { amt: mo * 120, mo: mo, yrs: yrs, how: 'hand', on: mine && mine !== was ? mine : '' }, f: 3 })); s.why.biz = e;
    ST.kset(b, 'shk').shk = T.D.length; T.D.push({ i: T.D.length, a: old.id, b: s.id, bh: -1, amt: mo * 120, d: C.day, ev: e, paid: 0, bad: 0, hs: pl.i, left: mo * 120, mo: mo });
    X.took(pl, s, old, 'bought', cause); ST.bump(s, old, 12, 15); return true;
  };
  // Who the payments go to: the old owner, else the husband or wife left, else a child of theirs here; null when it goes by mail.
  const payTo = (T, d) => { const a = T.P[d.a]; if (!a.d) return here(a) ? HH(a) : null; const w = a.wid0 != null && a.wid0 >= 0 ? T.P[a.wid0] : null; if (w && here(w)) return HH(w); for (let i = 0; i < a.kids.length; i++) { const k = T.P[a.kids[i]]; if (here(k) && HH(k) && age(k) >= 18) return HH(k); } return null; };
  const handOver = (T, d, fk, from, amt) => { const h = payTo(T, d); amt = Math.min(amt, d.left); if (amt < 1) return; d.left -= amt; if (fk === 'h' && h === from) return; ST.mv(fk, from, h ? 'h' : 'out', h, amt, 'shoppay'); if (fk === 'b') X.dbAdd(from, 'o', amt); };
  const handPay = (T, C, pl, o) => {
    const b = pl.biz, d = T.D[b.shk], h = HH(o); if (!d || d.b !== o.id || b.closed) return; if (!h || !(b.dw > d.mo) || h.sav < d.mo) return; handOver(T, d, 'h', h, d.mo); if (d.left > 0) return;
    d.paid = C.day; ST.kdel(b, 'shk'); const a = T.P[d.a], pt = payTo(T, d);
    ev('lastpayment', [o.id, a.id], { m: 2, c: [d.ev], p: pl.i, x: { on: pl.on ? pl.on[0] : '', yrs: Math.round((C.day - d.d) / 365.25), to: a.d && pt && pt.m.length ? pt.m[0] : -1 }, f: 3 });
    if (here(a)) ST.bump(o, a, 10, 12); o.n[3] = Math.min(100, o.n[3] + 12);
  };
  // The shop goes on to somebody else: what is still owed for it goes with it inside the family; else whoever is leaving pays
  // what they can, and the rest is let go. The rules of a bar were the old owner's.
  ST.newOwner = (pl, old, heir) => {
    const T = ST.T, b = pl.biz; if (b.rules && pl.k === 'bar') { ST.kset(b, 'orl').orl = ST.C.day; ST.kdel(b, 'rules'); } if (b.nol) ST.kdel(b, 'nol'); if (b.tcl) ST.kdel(b, 'tcl'); if (b.shk == null) return; const d = T.D[b.shk]; if (heir) { d.b = heir.id; return; }
    const h = HH(old); if (h && h.sav > 0) handOver(T, d, 'h', h, Math.round(h.sav * 0.5)); d[d.left > 0 ? 'bad' : 'paid'] = d.left > 0 ? 1 : ST.C.day; if (d.left > 0) d.fg = 1; ST.kdel(b, 'shk');
  };
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => {
    const T = ST.T, b = pl.biz; if (b.shk != null) { const d = T.D[b.shk]; if (b.cash > 0) handOver(T, d, 'b', pl, Math.round(b.cash * 0.5)); d[d.left > 0 ? 'bad' : 'paid'] = d.left > 0 ? 1 : ST.C.day; if (d.left > 0) d.fg = 1; ST.kdel(b, 'shk'); }
    if (pl.on) ST.kdel(pl, 'on'); return c0(pl, causes, kind, red);
  }; }
  ST.hook('year', ST.oldNames = () => { // the old name goes when the last who knew the old owner does
    const T = ST.T, C = ST.C; for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i], n = l.on; if (!n || !l.biz || l.biz.closed) continue; let some = C.day - n[1] < 40 * 365.25; if (some) { some = false; for (let j = 0; j < T.live.length && !some; j++) { const p = T.P[T.live[j]]; some = !p.aw && p.b < n[1] - 2190 && (p.arr || 0) < n[1]; } }
      if (some) continue; l.was.push(l.n); l.n = n[0]; ST.kdel(l, 'on'); ST.newSign(l);
    }
  });

  // Old saves (T.v 25): no family is on the book and every home shops at the store it always did; both start with the next
  // month. Every open shop gets its machines, their ages by hash (S19-B). No bar has a house rule yet, and no shop was sold on a handshake (S19-C). The books of the shops that will carry families get their two new columns, empty. Safe to run twice.
  X.VSTEP[25] = (T) => { T.L.forEach((l) => { const db = l.db; if (!db || !D.TABK[db.c]) return; const n = D.DB[db.c].length + 1; db.m.concat(db.w).forEach((r) => { while (r.length < n) r.push(0); }); }); T.L.forEach((l) => { if (l.biz && !l.biz.closed && !l.biz.pub) eqOf(T, l); }); };

  // ======================= The mill in full (S22-A, D71) =======================
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // On the mill (b): cu up to four customers [which of D.MILLCUST, share of a full mill's orders, the day the contract runs
  // out, the event it signed with]; lc the event of the last one it lost; ln its three lines [which of D.MILLLINE, the year
  // of its machine, how many work it]; sb the day somebody was last hurt badly enough to miss work (the board at the gate
  // counts the days since), sbe that accident, sbr the most days the board ever showed.
  const okE = (T, i) => i > 0 && !!T.ei[i], r3 = (x) => Math.round(x * 1000) / 1000, YR = 365.25;
  const SPLIT = [[0.36, 0.28, 0.21, 0.17], [0.42, 0.24, 0.2, 0.14], [0.32, 0.3, 0.22, 0.16]], MOST = 1.16, FELT = 1826;
  const cuSum = (b) => { let s = 0; const cu = b.cu || []; for (let i = 0; i < cu.length; i++) s += cu[i][1]; return s; };
  // How busy they keep it (b.mkt, 1 a full mill): small jobs make up a third of what is missing.
  const busy = (b) => { const s = cuSum(b); return r3(clamp(s < 1 ? s + (1 - s) * 0.33 : s, 0.55, MOST)); };
  // The companies the mill could sell to in a year and doesn't.
  const custFree = (b, y) => { const out = []; for (let i = 0; i < D.MILLCUST.length; i++) if (D.MILLCUST[i][2] <= y && D.MILLCUST[i][3] > y + 3 && !(b.cu || []).some((r) => r[0] === i)) out.push(i); return out; };
  // The customers, the machines and the board of a mill as it opens or as an old save has it, all by hash (never the
  // dice). sum: what the shares come to; since: the event they signed with.
  const custSet = (T, b, day, sum, since, n) => {
    const y = ST.year(day), cu = ST.kset(b, 'cu').cu = [], sp = SPLIT[Math.floor(ST.hashK(T.seed, y, 'split') * 3)]; let tot = 0; for (let i = 0; i < n; i++) tot += sp[i];
    for (let i = 0; i < n; i++) { const f = custFree(b, y); cu.push([f[Math.floor(ST.hashK(T.seed, i, 'cust', y) * f.length)], r3(sp[i] / tot * sum), Math.round(day + YR * (1 + i * 1.3 + 2 * ST.hashK(T.seed, i, 'until', y))), since]); }
    ST.kset(b, 'mkt').mkt = busy(b);
  };
  const oldSum = (b) => { const m = b.mkt || 1; return clamp(m < 1 ? 1 - (1 - m) / 0.67 : m, 0.4, MOST); }; // (what the shares must come to for the mill to be as busy as it was)
  // The press on line two was old when it came here; the others go new in the good years.
  const lineSet = (T, b, now) => { const f = T.founded, h = (k) => ST.hashK(T.seed, k, 'machine'), late = (a, k) => { let m = a; const w = 21 + Math.floor(h(k) * 8); while (m + w <= now) m += w; return m; }; ST.kset(b, 'ln').ln = [[0, late(f - 3 - Math.floor(h(0) * 5), 0), 0], [1, f - 22 - Math.floor(h(1) * 8), 0], [2, late(f - 1 - Math.floor(h(2) * 3), 2), 0]]; };
  // The mill opens, at the founding (first) or again after years shut: everybody it sells to is new, and the board at the
  // gate starts to count.
  ST.millOpens = (T, pl, e, first) => {
    const b = pl.biz, day = first ? T.day : ST.C.day;
    custSet(T, b, day, first ? 1 : 0.86, okE(T, e) ? X.hold(e) : -1, first ? 4 : 3); if (!b.ln) lineSet(T, b, ST.year(day)); crews(T, b);
    ST.kset(b, 'sb').sb = day; ST.kset(b, 'sbe').sbe = -1; if (!first) ST.kset(b, 'lc').lc = -1; boardTodo(day);
  };
  // Which line a hand works on: their own, by hash (0, 1 or 2; -1 for the office and the owner). Pure.
  const HAND = { 'line worker': 1, machinist: 1 };
  ST.lineOf = (T, p) => (p.job && HAND[p.job.role] && p.job.pl === T.millId ? Math.floor(ST.hashK(T.seed, p.id, 'line') * 3) : -1);
  const crews = (T, b) => { const ln = b.ln; for (let i = 0; i < 3; i++) ln[i][2] = 0; for (let i = 0; i < b.staff.length; i++) { const k = ST.lineOf(T, T.P[b.staff[i]]); if (k >= 0) ln[k][2]++; } };
  // How likely an accident is on a hand's line beside the other two: the older the machine, the likelier. 1 on average.
  const wear = (r, y) => 8 + Math.max(0, y - r[1]);
  const lineRisk = (b, k, y) => { const ln = b.ln, s = wear(ln[0], y) + wear(ln[1], y) + wear(ln[2], y); return 3 * wear(ln[k], y) / s; };
  ST.lineX = (T, p) => { const b = T.L[T.millId].biz, k = b && b.ln ? ST.lineOf(T, p) : -1; return k < 0 ? 1 : lineRisk(b, k, ST.C.y); };
  // The line an accident happened on: the hand's own; the foreman or the owner was on the floor, at the oldest machine.
  const oldLine = (b) => { let k = 0; for (let i = 1; i < 3; i++) if (b.ln[i][1] < b.ln[k][1]) k = i; return k; };
  ST.oldLine = oldLine;
  ST.lineAt = (T, p) => { const k = ST.lineOf(T, p); return k >= 0 ? k : oldLine(T.L[T.millId].biz); };
  // Old machines foul the creek faster (R56): 1 to 3 points a month.
  ST.lineDirt = (b) => { if (!b.ln) return 2; const y = ST.C.y; return clamp(Math.round((y * 3 - b.ln[0][1] - b.ln[1][1] - b.ln[2][1]) / 3 / 9), 1, 3); };
  // A new machine on the line that needs it most: line two's old press only once it is past sixty. min: how old it must be.
  ST.newMachine = (T, b, min) => {
    const ln = b.ln, y = ST.C.y; if (!ln) return -1; let k = -1;
    for (let i = 0; i < 3; i++) { const a = y - ln[i][1]; if (a < Math.max(10, i === 1 ? 60 : min)) continue; if (k < 0 || ln[i][1] < ln[k][1]) k = i; }
    if (k >= 0) ln[k][1] = y; return k;
  };
  // How good the mill is to buy from, 0.2 to 0.9: the hands' skill (R8), against old machines and a third shift run thin (R6).
  ST.millQ = (T, b) => {
    let s = 0, n = 0; for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p && p.job && HAND[p.job.role]) { s += p.js || 30; n++; } }
    const a = (ST.C.y * 3 - b.ln[0][1] - b.ln[1][1] - b.ln[2][1]) / 3;
    return clamp(0.55 + (n ? s / n - 50 : 0) / 160 - Math.max(0, a - 20) / 130 - (b.shifts === 3 ? 0.05 : 0), 0.2, 0.9);
  };
  // The event of a customer lost in the last five years and not made up for, or -1: why the mill is short of work.
  ST.custGone = (T, b) => (okE(T, b.lc) && ST.C.day - T.ei[b.lc].d < FELT && cuSum(b) < 0.97 ? b.lc : -1);
  const FAR = (y) => (y < 1978 ? 'Ohio' : y < 1995 ? 'Tennessee' : y < 2002 ? 'Mexico' : 'China');
  // One customer goes. why: 'gone' (out of business), 'strike', 'hard' (hard times), 'old' (old machines, late boxes) or 'price'.
  const custLost = (T, C, pl, b, i, why) => {
    const r = b.cu[i], sum = cuSum(b), pc = Math.round(100 * r[1] / sum), own = pl.own >= 0 ? [pl.own] : [], rec = why === 'hard' ? T.econ.rec : why === 'strike' ? b.se : -1;
    b.cu.splice(i, 1);
    ST.kset(b, 'lc').lc = X.hold(ev('lostcustomer', own, { m: pc >= 24 ? 4 : pc >= 15 ? 3 : 2, p: pl.i, c: [okE(T, r[3]) ? r[3] : T.foundEv, okE(T, rec) ? rec : -1], x: { ci: r[0], pc: pc, why: why, to: why === 'gone' ? '' : FAR(C.y) }, f: -2 }));
  };
  const custNew = (T, C, pl, b) => {
    const f = custFree(b, C.y), room = MOST - cuSum(b); if (!f.length || room < 0.1) return;
    const c = f[ri(f.length)], sh = r3(Math.min(room, 0.12 + 0.3 * Math.pow(rnd(), 1.4))), n = 3 + ri(5), pc = Math.round(100 * sh / (cuSum(b) + sh));
    const e = X.hold(ev('newcustomer', pl.own >= 0 ? [pl.own] : [], { m: pc >= 24 ? 3 : 2, p: pl.i, c: [okE(T, b.lc) ? b.lc : T.foundEv], x: { ci: c, pc: pc, yrs: n }, f: 2 }));
    b.cu.push([c, sh, C.day + Math.round(n * YR), e]);
  };
  // The mill's month (mill(), sim3.js): contracts that run out are signed again or not, by how good the mill is, a strike in
  // the last four years, hard times, and, from the 1990s, cheaper mills far away; new customers come as there is room.
  ST.millTrade = (pl, b) => {
    const T = ST.T, C = ST.C; if (!b.ln) lineSet(T, b, C.y); crews(T, b); if (!b.cu) custSet(T, b, C.day, oldSum(b), T.foundEv, 4);
    if (b.ord > 106 && ch(0.012)) ST.newMachine(T, b, 26);
    const q = ST.millQ(T, b), hard = T.econ.rec > 0 ? 0.12 : 0, struck = okE(T, b.se) && C.day - T.ei[b.se].d < 1461 ? 0.2 : 0, far = C.y >= 2001 ? 0.07 : C.y >= 1995 ? 0.05 : 0;
    for (let i = b.cu.length - 1; i >= 0; i--) {
      const r = b.cu[i], end = D.MILLCUST[r[0]][3], shut = C.y > end || (C.y === end && C.m >= 1 + ST.hashK(T.seed, r[0], 'shut') * 11);
      if (!shut && C.day < r[2]) continue;
      const age = clamp((0.62 - q) * 0.5, 0, 0.3), all = (0.07 + age + hard + struck + far) * (ST.TEST.custlost || 1);
      if (shut || ch(all)) { const u = rnd() * (0.07 + age + hard + struck + far); custLost(T, C, pl, b, i, shut ? 'gone' : u < struck ? 'strike' : u < struck + hard ? 'hard' : u < struck + hard + age ? 'old' : 'price'); }
      else { r[1] = r3(clamp(r[1] * (0.9 + rnd() * 0.22), 0.08, 0.5)); r[2] = C.day + Math.round((3 + ri(5)) * YR); }
    }
    const sum = cuSum(b); if (b.cu.length < 4 && sum < 1.02 && ch(0.085 * (0.4 + q) * (hard ? 0.6 : 1) * (sum < 0.75 ? 2.5 : 1))) custNew(T, C, pl, b);
    ST.kset(b, 'mkt').mkt = busy(b);
  };

  // ---------- The safety board at the gate ----------
  // An injury that heals: a back, an arm, a leg, a wrist or a knee, and weeks at home (body(), sim4.js, asks each time a hand
  // is hurt on the line; the rest lose fingers there, as before). True when this was one of them.
  const HURTS = [['back', 'a hurt back', 14, 30], ['arm', 'a broken arm', 35, 30], ['wrist', 'a broken wrist', 30, 30], ['leg', 'a broken leg', 50, 40], ['knee', 'a hurt knee', 21, 40]];
  ST.millHurt = (p) => {
    if (!ch(0.55)) return false;
    const T = ST.T, C = ST.C, s = HURTS[ri(HURTS.length)], c = [], x = {}; ST.tiredMark(p, c, x); x.ln = ST.lineAt(T, p); x.pt = s[0];
    const e = ev('hurt', [p.id], { m: 2, p: T.millId, c: c, x: x, f: -2 }); p.ill = { k: s[1], until: C.day + s[2] + ri(s[3]), ev: e, inj: 1 };
    ST.injure(p, s[0], e); ST.mem(p, e, -1); ST.boardZero(p, e, x.ln, s[0]); return true;
  };
  // Somebody was hurt or killed: the board goes back to zero. A year or more on it is news, and near the record the whole
  // town feels it (R64, sim11.js). pt: what was hurt ('' for a death).
  ST.boardZero = (p, e, k, pt) => {
    const T = ST.T, C = ST.C, b = T.L[T.millId].biz; if (!b || b.closed) return; const n = b.sb > 0 ? C.day - b.sb : 0, was = b.sbr || 0;
    ST.kset(b, 'sb').sb = C.day; ST.kset(b, 'sbe').sbe = X.hold(e); if (n > was) ST.kset(b, 'sbr').sbr = n; boardTodo(C.day);
    if (n < 90 || (n < 365 && ST.coarse)) return;
    const x = { n: n, ln: k, pt: pt }; if (was > 0 && n > was) x.rec = 1; if (n >= 365 && n >= was * 0.75) x.near = 1;
    ev('board', [p.id], { m: n >= 365 ? 3 : 1, p: T.millId, c: [e], x: x, f: -1 });
  };
  const UP = [365, 1000, 2000], boardTodo = (day) => ST.todo(day + UP[0], 'board', { sb: day, n: 0 });
  // A year without anybody hurt, then a thousand days, then two: the town hears of it (in play; the past keeps only the days the board went back to zero).
  ST.TODO.board = (t) => {
    const T = ST.T, b = T.L[T.millId].biz; if (!b || b.closed || b.sb !== t.sb) return;
    if (!ST.coarse) ev('board', [], { m: 2, p: T.millId, c: [okE(T, b.sbe) ? b.sbe : T.foundEv], x: { up: UP[t.n], n: UP[t.n] }, f: 1 });
    if (UP[t.n + 1]) ST.todo(t.sb + UP[t.n + 1], 'board', { sb: t.sb, n: t.n + 1 });
  };

  // ---------- Old saves (T.v 28) ----------
  // The mill's customers and lines by hash, buying what it sold before (b.mkt), and the board counted from the last
  // accident on record. Never rolls; safe to run twice.
  X.VSTEP[28] = (T) => {
    const pl = T.L[T.millId], b = pl && pl.biz; if (!b || b.cu) return; if (!b.ln) lineSet(T, b, ST.year(T.day)); if (b.closed || T.flags.millClosed) { ST.kset(b, 'cu').cu = []; return; }
    custSet(T, b, T.day, oldSum(b), okE(T, T.foundEv) ? T.foundEv : -1, 4); crews(T, b);
    let last = b.open2 || b.open || T.day, le = -1, most = 0;
    T.E.forEach((e) => { if ((e.k !== 'hurt' && e.k !== 'millaccident') || e.p !== T.millId || e.d > T.day) return; if (e.d > last) { most = Math.max(most, e.d - last); last = e.d; } le = e.i; });
    ST.kset(b, 'sb').sb = last; ST.kset(b, 'sbe').sbe = le; ST.kset(b, 'sbr').sbr = most;
    const n = UP.findIndex((u) => last + u > T.day); if (n >= 0 && !T.todo.some((t) => t.k === 'board')) T.todo.push({ d: last + UP[n], k: 'board', sb: last, n: n });
  };


  // ======================= S22-B: jobs that know things (D77), bad checks and the robbery (D79) =======================
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // p.kw: what somebody knows through the job, six at most: [who, what, the event behind it (-1 for a baby on the way), the day, the lot].
  //   'pain'  the pharmacy: pain pills, every month (R43)      'nerve' the pharmacy: pills for the nerves, in a deep low stretch
  //   'affair' the salon: she talks in the chair (R20)         'preg'  the salon: a baby nobody has been told of (never under 18)
  //   'red'   the bank: the account is overdrawn               'stash' the bank: small bills kept back every week (D11, p.can)
  //   'drink' the bar: how many they really have               'empt'  the plumber: the empties behind the furnace
  //   'loot'  the plumber: a box in the basement that never belonged to them (R25)
  //   'back'  the motel: whose truck is in the back lot (S22-C)  'deer', 'beer' the garage: who hit the deer, whose cab smelled of beer
  // They keep it to themselves (r.jb: nobody passes it on in talk, sim2.js gossip) until
  // the month it slips out ('leak'); then it goes round like any rumor, and in a week or three the family works out where it came from.
  const KWMAX = 6, KWR = { pain: 'pills', nerve: 'low', affair: 'affair', red: 'debt', drink: 'drinking', empt: 'drinking', loot: 'theft', beer: 'drinking', back: 'affair' };
  ST.KWR = KWR;
  const kwIdx = (q, id, c) => { const K = q.kw; if (K !== null) for (let i = 0; i < K.length; i++) if (K[i][0] === id && K[i][1] === c) return i; return -1; };
  // Whether it is still so (display reads it too). Pure.
  ST.kwNow = (T, r) => {
    const s = T.P[r[0]]; if (!s || s.d || s.aw) return false; const h = HH(s);
    switch (r[1]) {
      case 'pain': return s.pill >= 1; case 'nerve': return !!s.low && s.lw >= 1; case 'affair': return s.afr >= 0; case 'preg': return !!s.preg && !s.preg.told;
      case 'back': return s.afr >= 0; case 'deer': return T.day - r[3] < 400; case 'beer': return T.day - r[3] < 1096;
      case 'red': return !!h && h.sav < 0; case 'stash': return s.can > 0; case 'drink': case 'empt': return s.drink >= 2; default: return true;
    }
  };
  // The live story a fact's event started about them, or null.
  const talkOf = (T, id, s) => { const r = ST.rumourOf(T, id, s); return r && !r.dead ? r : null; };
  ST.kwAdd = (q, s, c, id, pl) => {
    const T = ST.T; if (q === s || q.hh === s.hh || !here(q) || kwIdx(q, s.id, c) >= 0 || (c !== 'preg' && !ok(T, id))) return false;
    const r = KWR[c] ? talkOf(T, id, s) : null; if (r && (r.pub || r.old)) return false; // (the whole town has heard)
    const K = q.kw || (q.kw = []); if (K.length >= KWMAX) { let g = 0; for (let i = 0; i < K.length; i++) if (!ST.kwNow(T, K[i])) { g = i; break; } K.splice(g, 1); }
    K.push([s.id, c, id > 0 ? X.hold(id) : -1, ST.C.day, pl]);
    if (r && r.kn[q.id] == null) { ST.learn(q, r, 0, null); if (r.kn[q.id] != null) (r.jb || (r.jb = {}))[q.id] = s.id; }
    return true;
  };
  // Whoever at a shop looks after this one: the same person every time, by hash (R3).
  const HANDS = { pharmacy: { owner: 1, 'pharmacy tech': 1 }, salon: { owner: 1, stylist: 1 }, bank: { teller: 1 }, bar: { owner: 1, bartender: 1 }, motel: { owner: 1, 'desk clerk': 1 }, garage: { owner: 1, mechanic: 1 } };
  const handAt = (T, l, s) => {
    const L = []; if (!l || !l.biz || l.biz.closed) return null; const R = HANDS[l.k]; if (!R) return null;
    for (let i = 0; i < l.biz.staff.length; i++) { const q = T.P[l.biz.staff[i]]; if (q.job && R[q.job.role] && here(q) && !q.jail && age(q) >= 18) L.push(q); }
    return L.length ? L[Math.floor(ST.hashK(T.seed, s.id, l.i, 'hand') * L.length)] : null;
  };
  const LASTP = { pain: 'pills', drink: 'drinking' };
  const knowOf = (T, s, h) => {
    const w = s.why, L = [];
    if (s.pill >= 1 && ok(T, w.pills)) L.push('pain'); if (s.low && s.lw >= 2 && ok(T, w.low)) L.push('nerve'); if (s.drink >= 2 && ok(T, w.drinking) && ch(0.15)) L.push('drink');
    if (s.afr >= 0 && (s.sex === 'f' || ST.hashK(T.seed, s.id, 'chair') < 0.25)) L.push('affair'); if (s.preg && !s.preg.told && age(s) >= 19 && s.preg.due - ST.C.day < 220) L.push('preg'); if (s.can >= 60 && ok(T, w.can) && ch(0.12)) L.push('stash'); if (s.afr >= 0 && ST.motelLot(T) && ch(T.council.seats.indexOf(s.id) >= 0 ? 0.6 : 0.12)) L.push('back');
    if (!L.length) return; const c = L[L.length > 1 ? ri(L.length) : 0], k = c === 'pain' || c === 'nerve' ? 'pharmacy' : c === 'drink' ? 'bar' : c === 'stash' ? 'bank' : c === 'back' ? 'motel' : 'salon';
    let l = null; if (SHOPK[k]) { const i = ST.storeOf(T, h, k); l = i >= 0 && T.L[i].k === k ? T.L[i] : null; } else l = k === 'bank' ? ST.firstLot('bank') : openShop(T, k);
    const q = handAt(T, l, s); if (!q) return;
    ST.kwAdd(q, s, c, c === 'nerve' ? w.low : c === 'preg' ? -1 : c === 'stash' ? w.can : c === 'affair' || c === 'back' ? ST.affairEv(s, T.P[s.afr]) : w[LASTP[c]], l.i);
    if (c === 'back' && h.sav > 300) { ST.mv('h', h, 'b', l, 28, 'room'); X.shopIn(l, 28); ST.kset(l.biz, 'rin').rin = (l.biz.rin || 0) + 28; } // (cash, and nothing in the book)
  };
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C, m = h.m; if (!m.length) return;
    for (let i = 0; i < m.length; i++) {
      const p = T.P[m[i]]; if (p.kw !== null) kwMonth(T, C, p);
      if ((p.pill >= 1 || p.low || p.afr >= 0 || p.drink >= 2 || p.preg !== null || p.can >= 60) && !p.jail && C.day - p.b >= 6574 && ch(0.2)) knowOf(T, p, h);
    }
    if (h.sav >= 0) return;
    if (ch(0.05)) { const s = ST.adults(h)[0], id = ok(T, h.why.broke) ? h.why.broke : h.why.tight, l = s && ok(T, id) ? ST.firstLot('bank') : null, q = l ? handAt(T, l, s) : null; if (q) ST.kwAdd(q, s, 'red', id, l.i); }
    // A check that comes back: bills nobody could pay a little while ago, and the groceries still have to be bought.
    if (h.sm !== undefined && C.day - h.sm < 500 && ch(0.2 * ST.WY(C.y).cheq * (ST.TEST.check || 1))) badCheck(T, C, h);
  });
  // The plumber, down in the basement with a flashlight.
  ST.hook('ev', (e) => {
    if (e.k !== 'gotfixed' || e.x.by !== 'shop' || e.w.length < 2 || e.x.pt < 1 || e.x.pt > 3) return; const T = ST.T, q = T.P[e.w[1]], l = ST.tradesShop(T), h = HH(T.P[e.w[0]]); if (!q || !l || !h || !ch(0.6)) return;
    for (let i = 0; i < h.m.length; i++) { const s = T.P[h.m[i]], w = s.why; if (age(s) < 18) continue; if (ok(T, w.theft) && T.ei[w.theft].d > ST.C.day - 1826 && (T.ei[w.theft].k !== 'theft' || (T.ei[w.theft].x || {}).s) && T.ei[w.theft].k !== 'caughtdrawer') { ST.kwAdd(q, s, 'loot', w.theft, l.i); return; } if (s.drink >= 2 && ok(T, w.drinking)) { ST.kwAdd(q, s, 'empt', w.drinking, l.i); return; } }
  });
  // Once a month each holder keeps it, or doesn't: an honest one, a born closed mouth (by hash) or one with steady nerves never slips.
  const closed = (T, q) => ST.hashK(T.seed, q.id, 'discreet') * 40 + q.t[TR.nerve] * 0.3;
  ST.discreet = closed;
  const kwMonth = (T, C, q) => {
    const K = q.kw; for (let i = K.length - 1; i >= 0; i--) { const s = T.P[K[i][0]]; if (!s || s.d || (K[i][2] > 0 && !T.ei[K[i][2]]) || (C.day - K[i][3] > (K[i][1] === 'loot' ? 3653 : 1096) && (K[i][1] === 'loot' || !ST.kwNow(T, K[i])))) K.splice(i, 1); }
    if (!K.length) { q.kw = null; return; } if (q.jail) return;
    const x = 100 - q.t[TR.honest] - closed(T, q); if (x <= 0 || !ch(x / 2000 * (ST.TEST.leak || 1))) return;
    const L = K.filter((r) => (KWR[r[1]] || r[1] === 'stash') && ST.kwNow(T, r) && here(T.P[r[0]]) && age(T.P[r[0]]) >= 18 && ST.year(r[3]) > C.y - 12); if (L.length) ST.leak(q, L[L.length > 1 ? ri(L.length) : 0]);
  };
  const tellTo = (T, q, s, r) => { let b = null, bv = 0; for (const k in q.r) { const v = q.r[k][0]; if (v <= bv) continue; const o = T.P[+k]; if (!o || !here(o) || o.jail || age(o) < 18 || o === s || o.hh === s.hh || (r && (r.kn[o.id] != null || r.ab.indexOf(o.id) >= 0))) continue; b = o; bv = v; } return b; };
  ST.leak = (q, row) => {
    const T = ST.T, C = ST.C, s = T.P[row[0]], c = row[1], id = row[2], h = HH(s), kind = KWR[c], at = 10 + Math.floor(ST.hashK(T.seed, q.id, C.day, 'leak') * 9); if (!h || !ok(T, id)) return -1;
    if (c === 'stash') { // a word at the window to the wrong one: the husband or wife
      const w = s.sp >= 0 && !s.sep ? T.P[s.sp] : null; if (!w || w.hh !== s.hh || !here(w)) return -1; const e = X.hold(ev('leak', [q.id, s.id], { m: 2, p: row[4], h: at, c: [id], x: { k: c, to: w.id }, f: -1 }));
      q.kw.splice(q.kw.indexOf(row), 1); if (!q.kw.length) q.kw = null; ST.canFound(s, w, h, e); ST.todo(C.day + 5 + ri(18), 'traced', { p: s.id, q: q.id, pl: row[4], ev: e }); return e;
    }
    let r = talkOf(T, id, s); if (r && r.pub) return -1; const o = tellTo(T, q, s, r); if (!o) return -1;
    if (r && r.old) { r.old = 0; r.re = C.day; }
    if (!r) { const lv = c === 'affair' || c === 'back' ? T.P[s.afr] : null; r = ST.rumor(kind, lv ? [s.id, lv.id] : c === 'red' ? ST.adults(h).map((x) => x.id) : [s.id], id, (lv ? [s.id, lv.id] : c === 'red' || c === 'drink' || c === 'empt' ? h.m.filter((i) => age(T.P[i]) >= 12) : [s.id]).concat([q.id])); }
    else if (r.kn[q.id] == null) ST.learn(q, r, 0, null); if (r.kn[q.id] == null) return -1; if (r.jb) delete r.jb[q.id];
    const e = X.hold(ev('leak', [q.id, s.id], { m: 2, p: row[4], h: at, c: [id], x: { k: c, r: r.i, to: o.id }, f: -1 }));
    if (!q.kw) return e; q.kw.splice(q.kw.indexOf(row), 1); if (!q.kw.length) q.kw = null;
    ST.learn(o, r, r.kn[q.id], q); const o2 = tellTo(T, q, s, r); if (o2) ST.learn(o2, r, r.kn[q.id], q);
    ST.todo(C.day + 5 + ri(18), 'traced', { p: s.id, q: q.id, pl: row[4], ev: e }); return e;
  };
  // They work out who it was. The family takes its trade somewhere else (D73) and tells its own, and the shop feels it.
  ST.TODO.traced = (t) => {
    const T = ST.T, C = ST.C, s = T.P[t.p], q = T.P[t.q], h = here(s) ? HH(s) : null, l = T.L[t.pl]; if (!h || !ok(T, t.ev) || !l) return;
    if (here(q)) { ST.bump1(s, q, -24, -40); if (ST.aff(s, q) < -10 && s.why['grudge' + q.id] == null) s.why['grudge' + q.id] = t.ev; q.rep = clamp(q.rep - 5, -100, 100); }
    const kin = [h], F = s.pa.concat(s.kids, ST.sibs(s)); if (s.sp >= 0 && T.P[s.sp].hh === s.hh && here(q)) ST.bump1(T.P[s.sp], q, -12, -20);
    for (let i = 0; i < F.length; i++) { const k = F[i] >= 0 ? T.P[F[i]] : null; if (!k || !here(k) || age(k) < 18) continue; if (here(q) && k !== q) ST.bump1(k, q, -8, -12); const x = HH(k); if (x && kin.indexOf(x) < 0 && ch(0.4)) kin.push(x); }
    const b = l.biz; if (!b || b.closed) return; if (b.q != null && !b.pub) b.q = Math.max(10, b.q - 3);
    for (let i = 0; i < kin.length; i++) {
      const x = kin[i]; if (SHOPK[l.k] && ST.storeOf(T, x, l.k) === l.i && !tieTo(T, adultsOf(T, x), l)) {
        let to = -1; const L = openOf(T, l.k); for (let n = 0; n < L.length; n++) if (L[n] !== l) { to = L[n].i; break; } if (to < 0 && DOLLARK[l.k] && openOf(T, 'dollar')[0]) to = openOf(T, 'dollar')[0].i;
        putStore(x, l.k, [to, 't', t.ev, C.day]); if (b.lv && b.lv[0] === C.y) b.lv[1]++;
        ev('leftstore', [(i ? ST.adults(x)[0] : s).id], { m: 1, p: l.i, c: [t.ev], x: { ln: ST.hhName(x), to: to, y: 't', k: l.k }, f: 0 });
      }
      if (!b.pub) for (let n = 0; n < x.m.length; n++) { const p = T.P[x.m[n]]; if (p.rt && X.rtAt(p, l.i)) { const a = p.rt.filter((r) => r[0] !== l.i); p.rt = a.length ? a : null; } }
    }
  };
  ST.hook('die', (p) => { p.kw = null; });

  // ---------- The list by the register (D79) ----------
  // On the grocery: b.bc = [[who wrote it, how much, the day it came back, the day it was paid or 0, its 'badcheque' event]], eight at
  // most. While a name is up nobody of that house is carried on the book there, and the family name is the worse for it.
  const BCMAX = 8, bcDown = (T, r) => { if (!r[3]) { const p = T.P[r[0]]; if (p) ST.famBack(p.bn, 2); } };
  ST.checkUp = (T, b, h) => { const a = b.bc; if (a) for (let i = 0; i < a.length; i++) if (!a[i][3] && h.m.indexOf(a[i][0]) >= 0) return a[i]; return null; };
  const badCheck = (T, C, h) => {
    const i = ST.storeOf(T, h, 'grocery'), l = i >= 0 ? T.L[i] : null; if (!l || l.k !== 'grocery') return; const b = l.biz, p = ST.adults(h)[0], tab = b.tab ? b.tab[h.i] : null;
    if (!p || (tab && !tab[4]) || ST.checkUp(T, b, h) || tieTo(T, [p], l)) return; let se = -1; for (let n = T.E.length - 1; n >= 0 && T.E[n].d >= h.sm; n--) if (T.E[n].k === 'shortmonth' && h.m.indexOf(T.E[n].w[0]) >= 0) { se = T.E[n].i; break; } if (se < 0) return;
    const amt = 15 + 5 * ri(12); if (b.cash < amt + 500) return; ST.mv('b', l, 'h', h, amt, 'badcheck'); X.dbAdd(l, 'o', amt);
    const e = X.hold(ev('badcheque', [p.id], { m: 2, p: l.i, h: 17, c: [se], x: { n: amt }, f: -1 })); p.rep = clamp(p.rep - 3, -100, 100); ST.mem(p, e, -1);
    const a = b.bc || (ST.kset(b, 'bc').bc = []); if (a.length >= BCMAX) { let g = a.findIndex((r) => r[3]); if (g < 0) g = 0; bcDown(T, a[g]); a.splice(g, 1); } a.push([p.id, amt, C.day, 0, e]);
    // Everybody in the line can read it, and the cashier has a word to say.
    let q = null; for (let n = 0; n < b.staff.length; n++) { const x = T.P[b.staff[n]]; if (x.job && x.job.role === 'cashier' && here(x)) { q = x; break; } } q = q || (l.own >= 0 ? T.P[l.own] : null); if (!q || !here(q)) return;
    const r = talkOf(T, id0(T, h), p) || ST.rumor('debt', ST.adults(h).map((x) => x.id), e, ST.adults(h).map((x) => x.id)); if (r.pub || r.old) return; if (r.kn[q.id] == null) ST.learn(q, r, 0, null);
    for (let n = 0, m = 0; n < 12 && m < 3; n++) { const x = T.P[T.live[ri(T.live.length)]]; if (!here(x) || x.jail || age(x) < 18 || r.kn[x.id] != null || !HH(x) || ST.storeOf(T, HH(x), 'grocery') !== l.i) continue; ST.learn(x, r, 0, q); m++; }
  };
  const id0 = (T, h) => (ok(T, h.why.broke) ? h.why.broke : ok(T, h.why.tight) ? h.why.tight : -1);
  const checkMonth = (T, C, l) => {
    const b = l.biz, a = b.bc; if (b.closed) { a.forEach((r) => bcDown(T, r)); ST.kdel(b, 'bc'); return; }
    for (let i = a.length - 1; i >= 0; i--) {
      const r = a[i], p = T.P[r[0]], h = p && here(p) ? HH(p) : null; if (!h || (r[3] ? C.day - r[3] > 365 : C.day - r[2] > 1826)) { bcDown(T, r); a.splice(i, 1); continue; }
      if (!r[3] && (h.sav > r[1] + 300 || (h.sav > -2000 && ch(0.12)))) { ST.mv('h', h, 'b', l, r[1], 'checkpaid'); X.shopIn(l, r[1]); X.dbAdd(l, 'r', r[1]); bcDown(T, r); r[3] = C.day; }
    }
    if (!a.length) ST.kdel(b, 'bc');
  };
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => { if (pl.biz.bc) { pl.biz.bc.forEach((r) => bcDown(ST.T, r)); ST.kdel(pl.biz, 'bc'); } if (pl.biz.rules && pl.k !== 'bar') ST.kdel(pl.biz, 'rules'); return c0(pl, causes, kind, red); }; }

  // ---------- Robbed at closing (D79) ----------
  // Somebody dishonest with money trouble on record (four times as soon if they drink or are on the pills) walks into a shop where one person is locking
  // up alone that evening (the roster, D67). After it the shop has a buzzer on the door and nobody closes alone (b.rules 'buzz', 'alone').
  const ROBK = { grocery: 3, pharmacy: 3, dollar: 3, diner: 2, pizza: 2, motel: 2, hardware: 1, feed: 1, salon: 1 };
  ST.robShop = (p) => {
    const T = ST.T, C = ST.C, h = HH(p); if (!h || h.sav > 4000) return -1; const cz = ok(T, h.why.broke) ? h.why.broke : ok(T, h.why.tight) ? h.why.tight : ok(T, p.why.jobless) ? p.why.jobless : p.pill >= 1 && ok(T, p.why.pills) ? p.why.pills : -1; if (cz < 0) return -1;
    const L = []; let tot = 0;
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i], w = ROBK[l.k]; if (!w || !ST.hasHours(l) || two(l.biz) || l.biz.cash < 1500 || l.biz.staff.indexOf(p.id) >= 0) continue; const H = ST.shopHours(T, l, C.day); if (!H || H.shut || H.c > 23) continue;
      const on = ST.roster(T, l, C.day).filter((r) => r.to >= H.c); if (on.length !== 1) continue; const q = T.P[on[0].id]; if (age(q) < 18 || !here(q) || q.jail || q.hh === p.hh || ST.kin(p, q)) continue; const v = w * (l.k === 'pharmacy' && p.pill >= 1 ? 6 : 1); L.push([l, q, H.c, v]); tot += v;
    }
    if (!L.length) return -1; let u = rnd() * tot, n = 0; while (n < L.length - 1 && u >= L[n][3]) u -= L[n++][3]; const l = L[n][0], q = L[n][1], b = l.biz;
    const amt = Math.round(Math.min(b.cash * 0.15, 80 + ri(12) * 40) / 10) * 10, x = { amt: amt, cu: p.id }; if (l.k === 'pharmacy' && p.pill >= 1) x.pills = 1; ST.mv('b', l, 'h', h, amt, 'robbery'); X.dbAdd(l, 'o', amt);
    const e = X.hold(ev('robbery', [q.id], { m: 4, p: l.i, h: L[n][2] - 1, c: [cz], x: x, f: -3 })); p.why.theft = e; // (who did it: x.cu, Only you know, as for a break-in)
    q.md = Math.max(-100, (q.md || 0) - 30); q.sx = Math.min(100, q.sx + 15); q.t[TR.nerve] = clamp(q.t[TR.nerve] + 5, 2, 98); ST.mem(q, e, -3); // (and four months of it: p.aft 'rob', sim8.js)
    const R = (b.rules || []).filter((r) => r[0] !== 'buzz' && r[0] !== 'alone'); ST.kset(b, 'rules').rules = R.concat([['buzz', e, C.day, e], ['alone', e, C.day, e]]); ST.mv('b', l, 'out', null, 60, 'buzzer'); X.dbAdd(l, 'o', 60); ST.K(T).wd = null; // (whereIs looks the day up again)
    X.caseOpen('robbery', e, p.id, q.id, l.i); ST.plant(p, e, null); return e;
  };

  // ======================= S22-C: room 6 at the motel (D78), the garage (D80) =======================
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // b.reg, on the motel: its register, the last thirty, [day, nights, what brought them, room, the event behind it or -1]. Codes (D.GUESTS):
  // fair, hunt, insp, hail, crew, kin, reun, road. b.hid: people of the town who live there by the week, { who (the first grown-up of the
  // home): [room, since, why, the event] }, why 'apart', 'divorce' or 'fire'. Their household is a real one (h.pl is the motel, h.tmp set, as
  // for a family burned out, sim3.js). Room 6 is where they go; room 9 is nearest the back lot, and never goes in the book (p.kw 'back').
  const REG = 30, NIGHT = 28, WEEK = 84, INNMAX = 4, HIDR = [6, 7, 5, 8, 4, 10];
  const twoOf = (T) => { const o = [null, null]; for (let i = 0; i < T.L.length; i++) { const l = T.L[i], n = l.k === 'motel' ? 0 : l.k === 'garage' ? 1 : -1; if (n >= 0 && o[n] === null && l.biz && !l.biz.closed) o[n] = l; } return o; };
  const innGar = (T) => { const K = ST.K(T); let s = K.inn; if (!s || s.lv !== K.lv || s.n !== T.L.length) s = K.inn = { lv: K.lv, n: T.L.length, o: twoOf(T) }; return s.o; };
  ST.KCHK.push((T) => { const K = ST.K(T), s = K.inn; if (!s || s.lv !== K.lv || s.n !== T.L.length) return null; const o = twoOf(T); return o[0] === s.o[0] && o[1] === s.o[1] ? null : 'the kept motel and garage differ from a rebuild'; });
  ST.motelLot = (T) => innGar(T)[0];
  // How likely the next one to open a shop opens a motel, where there is none: less since the bypass took the road away.
  ST.motelFor = (T) => (T.flags.bypassOpen ? 0.6 : 0.8);
  ST.signIn = (l, code, rooms, nights, e) => {
    const C = ST.C, b = l.biz, R = b.reg || (ST.kset(b, 'reg').reg = []), used = {}; for (let i = 0; i < R.length; i++) if (R[i][0] + R[i][1] > C.day) used[R[i][3]] = 1; if (b.hid) for (const k in b.hid) used[b.hid[k][0]] = 1;
    let r = Math.floor(ST.hashK(ST.T.seed, l.i, C.day, code) * 12); for (let n = 0, t = 0; n < rooms && t < 12; t++) { r = r % 12 + 1; if (r === 6 || r === 9 || used[r]) continue; used[r] = 1; R.push([C.day, nights, code, r, e > 0 ? e : -1]); n++; }
    while (R.length > REG) R.shift();
  };
  const roomPay = (l, from, h, amt) => { ST.mv(from, h, 'b', l, amt, 'room'); X.shopIn(l, amt); ST.kset(l.biz, 'rin').rin = (l.biz.rin || 0) + amt; };
  // Guests from out of town: on the register, and what they pay.
  ST.guests = (l, code, rooms, nights, rate, e) => { ST.signIn(l, code, rooms, nights, e); roomPay(l, 'in', null, rooms * nights * (rate || NIGHT)); };
  const INNEV = { opener: ['hunt', 3, 3], inspected: ['insp', 1, 1], hailstorm: ['hail', 1, 4], reunion: ['reun', 2, 2] };
  ST.hook('ev', (e) => {
    const g = INNEV[e.k]; if (g === undefined) return; const T = ST.T, l = ST.motelLot(T); if (!l || (e.k === 'inspected' && ST.hashK(T.seed, e.p, e.d, 'inn') > 0.35)) return; ST.guests(l, g[0], g[1], g[2], 0, e.i);
    if (e.k === 'hailstorm' && e.x.n > 5) ST.guests(l, 'crew', 2, 9, 0, e.i); // (the men who come after, S15-B)
  });
  // Fair week (R60): three families from away, Wednesday to Sunday. And who has gone home, or somewhere better.
  ST.hook('day', (C) => {
    const T = ST.T, l = ST.motelLot(T); if (l === null) return;
    if (C.m === 7 && C.day === ST.fairSat(C.y) - 3) ST.guests(l, 'fair', 3, 4, 0, -1);
    const H = l.biz.hid; if (H) for (const k in H) if (!roomer(T, l, k)) roomOut(l, k);
  });
  const roomer = (T, l, id) => { const p = T.P[id], h = p && here(p) ? HH(p) : null; return h && h.pl === l.i ? p : null; };
  const roomOut = (l, id) => { const b = l.biz, o = ST.bag(); let n = 0; for (const k in b.hid) if (+k !== +id) { o[k] = b.hid[k]; n++; } if (n) b.hid = o; else ST.kdel(b, 'hid'); };
  // Who lives at the motel now: [person, room, since, why, event]. Pure.
  ST.roomers = (T, l) => { const out = [], H = l && l.biz && !l.biz.closed ? l.biz.hid : null; if (H) for (const k in H) { const p = roomer(T, l, k); if (p) out.push([p, H[k][0], H[k][1], H[k][2], H[k][3]]); } return out; };
  // Thrown out, or moved out: a room by the week for some who have a house or a parent to go to, and for most who have neither.
  ST.roomFor = (T, p, other) => { const l = ST.motelLot(T); if (!l || age(p) >= 70 || (l.biz.hid && Object.keys(l.biz.hid).length >= INNMAX)) return null; return ch(other ? 0.15 : 0.6) ? l : null; };
  ST.roomIn = (h, l, why, e) => {
    const T = ST.T, C = ST.C, b = l.biz, p = ST.adults(h)[0] || P(h.m[0]), o = ST.bag(b.hid), used = {}; for (const k in o) used[o[k][0]] = 1; let r = HIDR[0]; for (let i = 0; i < HIDR.length; i++) if (!used[HIDR[i]]) { r = HIDR[i]; break; }
    if (why !== 'fire') ST.kset(h, 'tmp').tmp = 1; o[p.id] = [r, C.day, why, X.hold(e)]; ST.kset(b, 'hid').hid = o; ST.todo(C.day + 14, 'stayedat', { p: p.id, pl: l.i, ev: e }); if (why !== 'fire') ST.todo(C.day + 21 + ri(50), 'roomsix', { p: p.id, pl: l.i, ev: e });
  };
  ST.TODO.stayedat = (t) => { const T = ST.T, l = T.L[t.pl], r = l.biz && l.biz.hid ? l.biz.hid[t.p] : null; if (!r || r[3] !== t.ev || !roomer(T, l, t.p) || !ok(T, t.ev)) return; ev('stayedat', [t.p], { m: 1, p: l.i, h: 21, c: [t.ev], x: { rm: r[0], d: r[1], y: r[2] } }); };
  // Looking for something better: a house, a parent's back room, or, after most of a year, another town.
  const moveOn = (T, l, p, e, last) => {
    const h = HH(p), home = ST.vacantHome(p, Math.max(0, h.sav)), rm = l.biz.hid && l.biz.hid[p.id] ? l.biz.hid[p.id][0] : 6;
    if (home) { ST.settle(h, home); ST.kdel(h, 'tmp'); roomOut(l, p.id); if (!last) ev('moment', [p.id], { m: 1, h: 11, p: home.i, c: [e], x: { t: '{0} carried two boxes and a lamp out of room ' + rm + ' at the motel, into a place of {0h} own.', c: 'family' } }); return true; }
    let par = null; for (let i = 0; i < p.pa.length && !par; i++) { const q = p.pa[i] >= 0 ? P(p.pa[i]) : null; if (q && here(q) && !q.jail && HH(q) && HH(q) !== h) par = q; }
    if (par && (last || ch(0.5))) { const ph = HH(par); h.m.slice().forEach((i) => ST.joinHH(P(i), ph)); ph.ten += 8; roomOut(l, p.id); return true; }
    if (last) { roomOut(l, p.id); ST.leaveHH(h, T.ei[e] && T.ei[e].k === 'divorce' ? 'after the divorce' : 'separated', [e]); return true; } return false;
  };
  ST.TODO.roomsix = (t) => {
    const T = ST.T, C = ST.C, l = T.L[t.pl], r = l.biz && l.biz.hid ? l.biz.hid[t.p] : null, p = r && r[3] === t.ev ? roomer(T, l, t.p) : null; if (!p || p.jail) { if (p) ST.todo(C.day + 60, 'roomsix', { p: t.p, pl: t.pl, ev: t.ev }); return; }
    if (!moveOn(T, l, p, ok(T, t.ev) ? t.ev : ST.hhRoot(T, HH(p), null), C.day - r[1] > 300)) ST.todo(C.day + 25 + ri(20), 'roomsix', { p: t.p, pl: t.pl, ev: t.ev });
  };
  // What the ones who stay owe: by the week, once a month. (A family burned out: the insurance pays.)
  const motelMonth = (T, l) => { ST.roomers(T, l).forEach((x) => { const h = HH(x[0]); if (x[3] === 'fire') roomPay(l, 'in', null, WEEK * 4); else roomPay(l, 'h', h, WEEK * 4); }); };

  // ---------- The garage ----------
  // b.bay, on the garage: up to four [vehicle (0: a stranger's), the day it came in, the part (a place in D.BAYPART), the day it is done, the
  // event behind it or -1, what it costs, what it does for it, 1 when the insurance pays most of it]. A fifth waits out front (to-do 'bayin').
  // Whoever works on it sees what it was (kw 'deer', 'beer'), and for a wreck on record has the true version (e.x.mch, sim14.js).
  const BAYS = 4, r1 = (x) => Math.round(x * 10) / 10;
  const garage = (T) => innGar(T)[1];
  ST.inBay = (v) => { const l = v ? garage(ST.T) : null, a = l ? l.biz.bay : null; if (a) for (let i = 0; i < a.length; i++) if (a[i][0] === v.i) return a[i]; return null; };
  const okV = (v) => { const T = ST.T; if (!v || v.at || !v.own.length) return null; const h = T.H[v.own[v.own.length - 1][0]]; return h && !h.gone && h.m.length ? h : null; };
  // What it costs, when it is done: the household (on the book when it can't, D65), the garage, and a third of it for the part from Milford.
  const billFor = (T, l, h, row) => {
    const n = row[5], own = row[7] ? Math.min(n, 250) : n;
    if (l) {
      const b = l.biz, cz = h.sav < own + 100 ? (ST.shortEv(T, h) || []).filter((i) => ok(T, i)) : []; if (cz.length && ST.tabRoom(l, h, own)) ST.tabPut(l, h, own, cz);
      ST.mv('h', h, 'b', l, own, 'garage'); if (n > own) ST.mv('in', null, 'b', l, n - own, 'garage'); const pt = Math.round(n * 0.3); ST.mv('b', l, 'out', null, pt, 'parts'); X.shopIn(l, n); X.dbAdd(l, 'o', pt, 'g', pt); ST.kset(b, 'rin').rin = (b.rin || 0) + n - pt;
    } else { ST.mv('h', h, 'out', null, own, 'garage'); T.leak += own; }
  };
  // v (or null: nothing of theirs on record), whose, the event, k as in v.wr (0 a wreck, 1 into something, 2 hail, 3 an axle, 4 it quit),
  // the cost, and how much better it runs after.
  ST.toBay = (v, h, e, k, cost, fix) => {
    const T = ST.T, ins = (k === 0 || k === 2) && ST.hashK(T.seed, h.i, 'carins') < 0.6 ? 1 : 0, row = [v ? v.i : 0, 0, 0, 0, e > 0 ? e : -1, cost, fix, ins];
    if (!v || !garage(T)) { billFor(T, null, h, row); if (v) v.c = r1(Math.min(97, v.c + fix)); return; }
    const L = D.BAYKIND[k]; row[2] = L[ri(L.length)]; if (k === 0) ST.todo(ST.C.day + 1, 'bayin', { r: row }); else bayIn(T, row); // (a wreck is towed in the next morning)
  };
  // The last thing that happened to it, or -1: one that just quits did it on its own.
  const oldHit = (T, v) => { for (let i = v.wr.length - 1; i >= 0; i--) if (ok(T, v.wr[i][0])) return v.wr[i][0]; return -1; };
  const bayIn = (T, row) => {
    const l = garage(T), C = ST.C, b = l ? l.biz : null, v = row[0] ? ST.vehAt(row[0]) : null, h = row[0] ? okV(v) : null; if (row[0] && (!h || ST.inBay(v))) return;
    if (!l) { if (h) { billFor(T, null, h, row); v.c = r1(Math.min(97, v.c + row[6])); } return; }
    if (b.bay && b.bay.length >= BAYS) { ST.todo(C.day + 2 + ri(3), 'bayin', { r: row }); return; }
    const E = row[4] > 0 ? T.ei[row[4]] : null; if (E && E.k === 'crash') E.x.bay = 1;
    const wait = row[0] ? ch(E && E.k === 'crash' ? 0.2 : 0.025) ? 15 + ri(18) : 2 + ri(9) : 3; row[1] = C.day; row[3] = C.day + wait;
    if (h && wait > 14 && !ok(T, row[4])) { const q = ST.adults(h)[0]; if (q) row[4] = ev('moment', [q.id], { m: 1, h: 8, c: [oldHit(T, v)], x: Object.assign({ t: '{0}’s {v} wouldn’t start this morning.', c: 'money' }, ST.vehX(v)) }); }
    if (row[4] > 0 && wait > 14) X.hold(row[4]); // (cited in two weeks)
    if (b.bay) b.bay.push(row); else ST.kset(b, 'bay').bay = [row]; ST.todo(row[3], 'bayout', { v: row[0], day: C.day }); if (h && wait > 14) ST.todo(C.day + 14, 'inthebay', { v: row[0], day: C.day });
    if (h) mechanic(T, l, v, h, row);
  };
  ST.TODO.bayin = (t) => bayIn(ST.T, t.r);
  const mechanic = (T, l, v, h, row) => {
    const own = ST.adults(h)[0], q = own ? handAt(T, l, own) : null, E = row[4] > 0 ? T.ei[row[4]] : null; if (!q) return;
    if (E && E.k === 'crash') {
      const s = P(E.w[0]); if (E.w.indexOf(q.id) < 0) E.x.mch = q.id;
      if (!s.d && age(s) >= 18) { if (E.x.deer) ST.kwAdd(q, s, 'deer', E.i, l.i); else if (E.x.sm) ST.kwAdd(q, s, 'beer', E.i, l.i); }
      if (E.w.length > 1 && !E.x.pass && E.x.dead == null && !E.x.died && !E.x.deer) ST.todo(ST.C.day + 8 + ri(20), 'sue', { ev: E.i });
    }
    // (One who isn't honest backs it into the door and offers to have a look at the light. Nobody ever finds out.)
    if (!ST.coarse && q.hh !== h.i && q.t[TR.honest] < 35 && ch(0.05 * (ST.TEST.light || 1))) { row[5] += 30; ev('moment', [q.id, own.id], { m: 1, p: l.i, h: 10, c: [E ? E.i : oldHit(T, v)], x: Object.assign({ s: 1, t: '{0} cracked the tail light on {1}’s {v} backing it into the bay. “Want me to look at that light? No charge to look.” The new one was thirty dollars.', c: 'money', tl: 1 }, ST.vehX(v)) }); }
  };
  ST.TODO.bayout = (t) => {
    const T = ST.T, l = garage(T), a = l ? l.biz.bay : null, n = a ? a.findIndex((r) => r[0] === t.v && r[1] === t.day) : -1; if (n < 0) return; const row = a[n]; a.splice(n, 1); if (!a.length) ST.kdel(l.biz, 'bay');
    if (!row[0]) { ST.mv('in', null, 'b', l, row[5], 'garage'); X.shopIn(l, row[5]); ST.kset(l.biz, 'rin').rin = (l.biz.rin || 0) + row[5]; return; }
    const v = ST.vehAt(row[0]), h = okV(v); if (!h) return; billFor(T, l, h, row); v.c = r1(Math.min(97, v.c + row[6]));
  };
  ST.TODO.inthebay = (t) => {
    const T = ST.T, l = garage(T), a = l ? l.biz.bay : null, row = a ? a.find((r) => r[0] === t.v && r[1] === t.day) : null; if (!row || !ok(T, row[4])) return; const v = ST.vehAt(row[0]), h = okV(v), p = h ? ST.adults(h)[0] : null; if (!p) return;
    ev('inthebay', [p.id], { m: 1, p: l.i, h: 9, c: [row[4]], x: Object.assign({ pt: row[2] }, ST.vehX(v)) });
  };
  // A family from the road (S10-C, R77): their car is in a bay for the three nights.
  ST.roadCar = (o) => { const T = ST.T, L = D.BAYKIND[4]; if (garage(T)) bayIn(T, [0, 0, L[ri(L.length)], 0, o.ev, 140, 0, 0]); };
  // Hit by a car on foot, and nobody has said sorry: small claims (sim15.js). The one who mended the truck may be asked what the cab smelled of.
  ST.TODO.sue = (t) => {
    const T = ST.T, e = T.ei[t.ev]; if (!e || e.w.length < 2) return; const q = P(e.w[0]), p = P(e.w[1]), bad = e.x.drunk || e.x.sm; if (!here(q) || !here(p) || p.hh === q.hh || q.jail || age(p) < 18 || age(q) < 18 || ST.kin(p, q) || ST.aff(p, q) > 30 || !ch((bad ? 0.6 : 0.25) * (ST.TEST.sue || 1))) return;
    ST.claim(p, q, e.i, 200 + ri(8) * 100, 'wreck', null); const m = e.x.mch != null ? P(e.x.mch) : null, cs = T.cases[T.cases.length - 1]; if (!bad || !m || !here(m) || m === p || m.t[TR.honest] < 40) return;
    cs.wit = [[m.id, q.id, 1]]; const g = garage(T); X.hold(ev('witness', [m.id, q.id], { m: 2, p: g ? g.i : -1, h: 10, c: [cs.ev, e.i], x: { cs: cs.i, k: 'claim', t: 1, how: 'bay' } })); ST.bump1(q, m, -18, -20);
  };
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => {
    const T = ST.T, b = pl.biz, H = b.hid ? ST.roomers(T, pl) : [], B = b.bay || []; if (b.bay) ST.kdel(b, 'bay');
    B.forEach((r) => { const v = r[0] ? ST.vehAt(r[0]) : null, h = v ? okV(v) : null; if (h) { billFor(T, null, h, r); v.c = r1(Math.min(97, v.c + r[6])); } }); // (towed to Milford)
    H.forEach((x) => { const h = HH(x[0]); if (x[3] !== 'fire') moveOn(T, pl, x[0], x[4], true); else { const home = ST.vacantHome(x[0], Math.max(0, h.sav)); if (home) ST.settle(h, home); } }); if (b.hid) ST.kdel(b, 'hid');
    return c0(pl, causes, kind, red);
  }; }

  // T.fp: the shops the player follows (S14-C, D61), at most ten. Display only, never read here (ST.PLAYERKEYS).
  const init20 = X.init; X.init = (T) => { init20(T); T.fp = []; ST.millOpens(T, T.L[T.millId], T.foundEv, 1); };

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
