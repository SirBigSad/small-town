// Small Town: the deep layer's sim side (PLAN-REAL S1.5). S1.5-B: daybooks that fold into years (D111, X.dbAdd) and
// catching up only when touched (D110, X.catchUp). Later in the stage: the pure little things (D12, ST.lt).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X;

  // ---------- Daybooks (D111) ----------
  // l.db on every place with a business or a public role (read l.db || null):
  //   { c: the kind it keeps books as, o: the day the business opened (a new business on the lot starts a new book),
  //     w: [[weekStartDay, ...columns]] the last 8 weeks (play only),
  //     my: the year of the month lines, m: [[month 0-11, ...columns]] that year's months,
  //     y: 'year:n,n,n,n;...' one line a year for the last 20 years, x: 'decade:n,n,n,n;...' the years before that }
  // Columns from D.DB[kind] (D.DB.base: regular visits, staff on, money in, money out), whole sim dollars or counts; in
  // the year and decade lines the numbers are written in base 36 (X.dbParse reads them back), to keep the save small.
  // When a place closes its book folds into one life line in l.dbx ([closedDay, kind, openDay, ...columns]), kept 30 years.
  // Money is written where it is decided (businesses(), mill(), the town budget); regular visits come from the slot index
  // (the week's usuals and circles there), at the Monday close in play and once a month in history. Nothing in the town
  // reads a daybook yet (later stages do); it never rolls the dice.
  const cols = (c) => D.DB[c] || D.DB.base;
  const keeps = (l) => !!(l.biz && !l.biz.closed);
  const line = (key, n) => { const a = [key]; for (let i = 0; i < n; i++) a.push(0); return a; };
  const put = (a, j, n, max) => { if (max) { if (n > (a[j] || 0)) a[j] = n; } else a[j] = (a[j] || 0) + n; };
  // 'key:n,n;key:n,n' (numbers in base 36) <-> [[key, n, n], ...]
  const parse = (s) => { if (!s) return []; const out = s.split(';'); for (let i = 0; i < out.length; i++) { const kv = out[i].split(':'), a = [+kv[0]], ns = kv[1] ? kv[1].split(',') : []; for (let j = 0; j < ns.length; j++) a.push(parseInt(ns[j], 36) || 0); out[i] = a; } return out; };
  const write = (rows) => rows.map((a) => a[0] + ':' + a.slice(1).map((n) => n.toString(36)).join(',')).join(';');
  // Add row b's columns into row a (by each column's fold rule).
  const fold = (a, b, cs) => { for (let j = 1; j < b.length; j++) put(a, j, b[j] || 0, D.DBMAX[cs[j - 1]]); };
  X.dbParse = parse;
  // The light save writes a book's month lines short, like its years (ST.packLight); ST.unpack reads them back with dbParse.
  X.dbOut = (db) => Object.assign({}, db, { m: write(db.m) });

  const start = (l) => {
    if (l.db) close(l);
    l.db = { c: l.k, o: l.biz.open, w: [], my: ST.C.y, m: [], y: '', x: '' };
    return l.db;
  };
  // A book whose business is gone becomes one life line.
  const close = (l) => {
    const db = l.db; if (!db) return;
    const cs = cols(db.c), all = line(0, cs.length);
    parse(db.x).concat(parse(db.y), db.m).forEach((a) => fold(all, a, cs));
    all[0] = l.biz && l.biz.closed ? l.biz.closed : ST.C.day;
    all.splice(1, 0, db.c, db.o);
    (l.dbx = l.dbx || []).push(all);
    l.db = null; // (never deleted: a deleted key would make every lot slower to read)
  };
  X.dbClose = (l) => { if (l.db) close(l); };
  // The year fold: the months of an earlier year become one year line, and year lines older than 20 years go into their
  // decade's line. Run by the 2 January hook, or earlier by the first entry of a new year (1 January's monthly pass), which
  // gives the same lines.
  const yearFold = (db, C) => {
    if (db.my === C.y) return;
    const cs = cols(db.c);
    if (db.m.length) {
      const yl = line(db.my, cs.length); for (let i = 0; i < db.m.length; i++) fold(yl, db.m[i], cs);
      db.y = db.y ? db.y + ';' + write([yl]) : write([yl]);
      // The oldest year line comes first: fold any older than 20 years into its decade's line.
      let xs = null;
      while (db.y && +db.y.slice(0, db.y.indexOf(':')) < C.y - 20) {
        const k = db.y.indexOf(';'), a = parse(k < 0 ? db.y : db.y.slice(0, k))[0], dk = Math.floor(a[0] / 10) * 10;
        db.y = k < 0 ? '' : db.y.slice(k + 1);
        if (!xs) xs = parse(db.x);
        let x = xs.find((r) => r[0] === dk); if (!x) { x = line(dk, cs.length); xs.push(x); }
        fold(x, a, cs);
      }
      if (xs) db.x = write(xs);
    }
    db.m = []; db.my = C.y;
  };
  const mline = (db, cs, C) => { if (db.my !== C.y) yearFold(db, C); let m = db.m[db.m.length - 1]; if (!m || m[0] !== C.m) { m = line(C.m, cs.length); db.m.push(m); } return m; };
  const BASE = { v: 1, s: 2, i: 3, o: 4 };
  // X.dbAdd(l, col, n [, col2, n2 [, col3, n3 [, col4, n4]]]): add to the open lines of a place's book (up to four
  // columns at once, so a shop's month is one call). A place with no book, or whose business is new since its book began, starts one.
  const add1 = (db, cs, own, m, w, col, n) => {
    const j = own ? own.indexOf(col) + 1 : BASE[col]; if (!j) return;
    n = Math.round(n); const max = D.DBMAX[col];
    put(m, j, n, max); if (w) put(w, j, n, max);
  };
  X.dbAdd = (l, c1, n1, c2, n2, c3, n3, c4, n4) => {
    const b = l.biz; if (!b || b.closed) return;
    let db = l.db; if (!db || db.o !== b.open || db.c !== l.k) db = start(l);
    const own = D.DB[db.c], cs = own || D.DB.base, C = ST.C, m = mline(db, cs, C);
    let w = null;
    if (!ST.coarse) {
      const ws = C.day - (C.dow + 6) % 7; w = db.w[db.w.length - 1];
      if (!w || w[0] !== ws) { w = line(ws, cs.length); db.w.push(w); if (db.w.length > 8) db.w.shift(); }
    }
    add1(db, cs, own, m, w, c1, n1);
    if (c2) add1(db, cs, own, m, w, c2, n2);
    if (c3) add1(db, cs, own, m, w, c3, n3);
    if (c4) add1(db, cs, own, m, w, c4, n4);
  };
  // Regular visits a week, by place: every (person, weekday) the slot index puts there (ST.slots, sim5.js), counted
  // straight from the usuals and the circles without building the index. Pure; a change to the slot index's rules goes here too.
  const visits = (T) => {
    const pc = {}, live = T.live;
    for (let i = 0; i < live.length; i++) {
      const rt = T.P[live[i]].rt; if (!rt) continue;
      for (let j = 0; j < rt.length; j++) { const d = rt[j][1]; let n = 0; for (let k = 0; k < 7; k++) if (d & (1 << k)) n++; pc[rt[j][0]] = (pc[rt[j][0]] || 0) + n; }
    }
    const G = T.G || [];
    for (let i = 0; i < G.length; i++) {
      const g = G[i], gd = D.GROUPS[g.k]; if (g.gone || !gd || gd.home) continue;
      const pl = X.gplace(g); if (pl >= 0) pc[pl] = (pc[pl] || 0) + gd.dow.length * g.m.length;
    }
    return pc;
  };
  // Kept in ST.K(T).dbv for one list of the living, and cleared wherever the slot index is (every usual and circle
  // change, and when the places change: sim4.js, sim5.js).
  X.dbVisits = (T) => { const K = ST.K(T); if (!K.dbv || K.dbv.live !== T.live) K.dbv = { live: T.live, pc: visits(T) }; return K.dbv.pc; };
  ST.KCHK.push((T) => { const K = ST.K(T); if (K.dbv && K.dbv.live === T.live && JSON.stringify(K.dbv.pc) !== JSON.stringify(visits(T))) return 'the books\' count of regular visits (ST.K(T).dbv) differs from a rebuild'; const pc = visits(T), m = ST.slots(T), q = {}; for (const k in m) { const pl = (k / 10000) | 0; q[pl] = (q[pl] || 0) + m[k].length; } return JSON.stringify(pc) === JSON.stringify(q) ? null : 'the books\' count of regular visits differs from the slot index'; });
  // Year y of a place's book: { v, s, i, o } by the columns' rules, or null. Pure; the place page reads it.
  ST.dbYear = (l, y) => {
    const db = l && l.db; if (!db) return null;
    const cs = cols(db.c), a = line(y, cs.length);
    if (db.my === y) { if (!db.m.length) return null; db.m.forEach((m) => fold(a, m, cs)); } else { const r = parse(db.y).find((x) => x[0] === y); if (!r) return null; fold(a, r, cs); }
    const o = {}; cs.forEach((c, i) => { o[c] = a[i + 1] || 0; }); return o;
  };

  // The Monday close (play) and the year fold (2 January, history and play).
  ST.hook('day', (C) => {
    const mon = C.dow === 1 && !ST.coarse, jan2 = C.m === 0 && C.d === 2;
    if (!mon && !jan2) return;
    const T = ST.T, L = T.L;
    if (mon) {
      const pc = X.dbVisits(T);
      for (let i = 0; i < L.length; i++) {
        const l = L[i];
        if (!keeps(l)) { if (l.db) close(l); continue; }
        let db = l.db; if (!db || db.o !== l.biz.open || db.c !== l.k) db = start(l);
        // Shops' books on a Monday may already have opened this week's line (businesses() runs before the hooks).
        const cs = cols(db.c), n = db.w.length, last = db.w[n - 1], w = last && last[0] === C.day ? db.w[n - 2] : last, v = pc[l.i] || 0;
        if (w) { put(w, 1, v, 0); put(w, 2, l.biz.staff.length, 1); put(mline(db, cs, C), 1, v, 0); }
        if (!last || last[0] !== C.day) { db.w.push(line(C.day, cs.length)); if (db.w.length > 8) db.w.shift(); }
      }
    }
    if (jan2) {
      const gone = C.day - 30 * 365;
      for (let i = 0; i < L.length; i++) {
        const l = L[i];
        if (l.dbx && l.dbx[0][0] < gone) { l.dbx = l.dbx.filter((a) => a[0] >= gone); if (!l.dbx.length) l.dbx = null; }
        if (!l.db) continue;
        if (!keeps(l)) close(l); else yearFold(l.db, C);
      }
    }
  });
  // In history there are no weeks: a month of regular visits on the 1st, from the usuals and circles of that day.
  ST.hook('month', () => {
    if (!ST.coarse) return;
    const T = ST.T, L = T.L, C = ST.C, pc = X.dbVisits(T);
    for (let i = 0; i < L.length; i++) {
      const l = L[i]; if (!keeps(l)) continue;
      let db = l.db; if (!db || db.o !== l.biz.open || db.c !== l.k) db = start(l);
      put(mline(db, cols(db.c), C), 1, Math.round((pc[l.i] || 0) * 30.44 / 7), 0);
    }
  });

  // ---------- Catching up only when touched (D110) ----------
  // o.uid: a kind tag and the id ('a12' an animal, 'h40' a house, 'v7' a vehicle, 'd3' a herd, 'm5' a main); o.sd: the
  // day it is settled to; o.fx: its fixed points, decided once with the dice when it is made. X.catchUp runs
  // step(o, k, h, env) for every whole period k from o.sd up to toDay, with h = ST.hashK(T.seed, o.uid, k) for the
  // variety; step never rolls the dice, and env(k) reads only saved history (never today's state), so settling 30
  // periods at once gives exactly what 30 single settles would. Only the simulation's own touch points call it (the hh
  // hook, the month hook, an event that touches the object); display settles a copy (X.catchUpCopy), so looking never
  // changes the result. An object with no sd settles from its creation day (o.b), or from now.
  X.catchUp = (o, toDay, step, period, env) => {
    const T = ST.T; period = period || 1;
    const from = o.sd != null ? o.sd : o.b != null ? o.b : toDay;
    let k = Math.floor(from / period), ran = false;
    while ((k + 1) * period <= toDay) { step(o, k, ST.hashK(T.seed, o.uid, k), env); k++; ran = true; }
    if (ran) o.sd = k * period; else if (o.sd == null) o.sd = from;
    return o;
  };
  X.catchUpCopy = (o, day, step, period, env) => X.catchUp(JSON.parse(JSON.stringify(o)), day, step, period, env);

  (ST.simLoaded = ST.simLoaded || {}).sim13 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
