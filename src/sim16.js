// Small Town: shops (PLAN-REAL S14). S14-A: the shop's real books and the owner's share (D60), opening hours, who opens and
// who closes, a note on the door, and the drawer that comes up short (D67).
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
  ST.shopBook = (pl, net, wages, up, draw, owner) => {
    const bk = D.BOOKS[pl.k], goods = Math.max(0, Math.round(net * bk[0] / (1 - bk[0]))), sales = net + goods, pw = Math.min(up, Math.round(up * bk[1] * season(ST.T, ST.C)));
    X.dbAdd(pl, 'i', sales, 'o', goods + wages + up + draw, 's', pl.biz.staff.length, 'g', goods);
    X.dbAdd(pl, 'w', wages, 'p', pw, 't', draw, 'd', ST.shopDebt(pl, owner));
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
    const de = X.hold(ev('drawershort', [owner.id], { m: 1, p: pl.i, h: Math.min(22, D.HOURS[pl.k][1]), c: [th.cz], x: { n: th.amt, by: p.id }, f: -1 }));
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

  // ---------- Old saves (T.v 20) ----------
  // Books kept before S14 held the takings with the goods left out: the old year and life lines get the goods put back in
  // on both sides (D.BOOKS), so sales do not seem to jump in the year of the update; the other columns start empty.
  // Safe to run twice: a line that already has its goods is left alone.
  X.VSTEP[20] = (T) => {
    const goods = (r, k, at) => { if (r.length !== at + 4) return r; const g = Math.round((r[at + 2] || 0) * D.BOOKS[k][0] / (1 - D.BOOKS[k][0])); r[at + 2] += g; r[at + 3] += g; r.push(g); return r; };
    const str = (s, k) => (s ? X.dbLine(X.dbParse(s).map((r) => goods(r, k, 1))) : s);
    T.L.forEach((l) => {
      const db = l.db; if (db && D.BOOKS[db.c]) { db.y = str(db.y, db.c); db.x = str(db.x, db.c); const n = D.DB[db.c].length + 1; db.m.concat(db.w).forEach((r) => { goods(r, db.c, 1); while (r.length < n) r.push(0); }); }
      if (l.dbx) l.dbx.forEach((r) => { if (D.BOOKS[r[1]]) goods(r, r[1], 3); });
    });
  };
  X.VMAX = 20;

  (ST.simLoaded = ST.simLoaded || {}).sim16 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
