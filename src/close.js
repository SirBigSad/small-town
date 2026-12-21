// Small Town: the close-up layer ST.Z (PLAN-REAL S1.5-A, D109 and D112). Display only.
// The town's dice decide everything that can change the town (the sim files). When someone looks closely, a close-up
// works out the detail behind what really happened: which hour, which place, what was said. Every close-up is
// Z.<name>(T, subject, day, opts) and returns plain data that words.js and the screens turn into words.
// The rules (PLAN 1.13): a close-up never rolls the dice (ST.rnd, ri, pick, ch), never writes the town, never reads or
// builds the town's clock (ST.K(T).at), and agrees with what the simulation decided. Variety comes from Z.h, a hash of the
// town's seed and any keys. It first places the decided facts (Z.anchors) and only then fills the gaps, and every fill
// passes Z.fits. Each close-up kind registers Z.CHECK[kind] = (T, out) => message or null, run by tests/real.js.
// ST.ZK keeps a few numbers of close-ups that would read differently later (D112): outside the town, in the browser's
// storage under smalltown.zk (on Android too), never read by the simulation, TIME.peek or TIME.plan.
// Loaded after view2.js; never in first.js or a worker.
(function (ST) {
  'use strict';
  const Z = ST.Z = ST.Z || {};
  Z.CHECK = Z.CHECK || {};
  // ---------- stable variety ----------
  // Z.h(...keys): 0 to 1, from the town's seed and every key (ST.hashK keeps them all; ST.hash would drop the third on).
  Z.h = function () { const T = ST.T; return ST.hashK.apply(null, [T ? T.seed : 0].concat(Array.prototype.slice.call(arguments))); };
  Z.pick = (arr, ...keys) => (arr && arr.length ? arr[Math.floor(Z.h(...keys) * arr.length)] : undefined);
  // Fisher-Yates with one hash per index, so neighbouring indexes do not move together (rule 2 holds: no comparator).
  Z.shuffle = (arr, ...keys) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Z.h(...keys, i) * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  // ---------- the decided facts ----------
  // The events of one day, found by halving: T.E is in day order (ST.ev writes the day the town is on).
  const dayEvents = (T, day) => {
    const E = T.E; let lo = 0, hi = E.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d < day) lo = m + 1; else hi = m; }
    const out = []; for (let i = lo; i < E.length && E[i].d === day; i++) out.push(E[i]);
    return out;
  };
  Z.dayEvents = dayEvents;
  // A small display cache, kept per town and emptied when the town moves on (its day or its event counter changes).
  let memo = null;
  const cache = (T) => { if (!memo || memo.T !== T || memo.day !== T.day || memo.eid !== T.eid) memo = { T: T, day: T.day, eid: T.eid, m: new Map() }; return memo.m; };
  Z.clear = () => { memo = null; };
  const HSET = () => { if (!Z._hs || Z._hs.src !== ST.HOURED) { Z._hs = new Set(ST.HOURED || []); Z._hs.src = ST.HOURED; } return Z._hs; };
  // Z.anchors(T, kind, id, day): what the simulation decided for a subject on a day. kind 'p' a person, 'l' a place.
  //   ev     that day's events with them in it (or at the place): { i, k, h, pl }; h only for the kinds whose hour is set
  //          on purpose (ST.HOURED), else null (the event is shown inside the block it falls in, never moved)
  //   at     where ST.whereIs puts a person at 8, 12 and 19 (the screens never read the town's own clock)
  //   rt     a person's usuals that fall on that weekday [place, hour, why]; for a place, the regulars due that day
  //   out    a person away for a short while that day (p.out's kind), else null
  //   db     a place's daybook lines when it keeps books (S1.5-B), else null
  //   hours  { hour: place } the hours a person's place is decided: at's three hours, then each houred event at its hour
  Z.anchors = (T, kind, id, day) => {
    day = day == null ? T.day : day;
    const c = cache(T), key = kind + id + ':' + day; let a = c.get(key); if (a) return a;
    const hs = HSET(), evs = dayEvents(T, day), dow = ST.ymd(day).dow;
    a = { kind: kind, id: id, day: day, ev: [], at: null, rt: [], out: null, db: null, hours: {} };
    if (kind === 'p') {
      const p = T.P[id]; if (!p) { c.set(key, a); return a; }
      evs.forEach((e) => { if (e.w.indexOf(id) >= 0) a.ev.push({ i: e.i, k: e.k, h: hs.has(e.k) ? e.h : null, pl: e.p != null && e.p >= 0 ? e.p : null }); });
      if (p.out && ST.isOut(p, day)) a.out = p.out[1];
      (p.rt || []).forEach((r) => { if (r[1] & (1 << dow)) a.rt.push([r[0], r[2], r[5]]); });
      if (!p.d || day < p.d) {
        a.at = {}; (ST.ATHOURS || [8, 12, 19]).forEach((h) => { const w = ST.whereIs(p, day, h); a.at[h] = w.pl; a.hours[h] = w.pl; });
      }
      a.ev.forEach((e) => { if (e.h != null && e.pl != null) a.hours[e.h] = e.pl; });
    } else if (kind === 'l') {
      const l = T.L[id]; if (!l) { c.set(key, a); return a; }
      evs.forEach((e) => { if (e.p === id) a.ev.push({ i: e.i, k: e.k, h: hs.has(e.k) ? e.h : null, pl: id }); });
      T.live.forEach((pid) => { const p = T.P[pid]; (p.rt || []).forEach((r) => { if (r[0] === id && (r[1] & (1 << dow))) a.rt.push([pid, r[2], r[5]]); }); });
      a.db = l.db || null;
    }
    c.set(key, a); return a;
  };
  // Z.fits(anchors, item): may a made-up detail go here? item { h, pl } is somewhere at an hour; item { col, n } is an
  // amount against a decided total (anchors.tot[col], what is left of it). Nothing fits a person who is away.
  Z.fits = (an, it) => {
    if (!an || !it) return false;
    if (it.h != null) { if (an.out) return false; const d = an.hours[it.h]; if (d != null && it.pl != null && d !== it.pl) return false; }
    if (it.col != null && an.tot && an.tot[it.col] != null && (it.n || 0) > an.tot[it.col]) return false;
    return true;
  };
  // The anchors agree with the town: each event is that day's and names the subject (or is at the place), each houred
  // event keeps its own hour and place, a usual is due that weekday, and asking twice gives the same answer.
  Z.CHECK.anchors = (T, out) => {
    if (!out) return 'no anchors';
    const ev = T.ei;
    for (let i = 0; i < out.ev.length; i++) {
      const x = out.ev[i], e = ev[x.i]; if (!e) return 'an anchor names event ' + x.i + ', which the town does not have';
      if (e.d !== out.day) return 'event ' + x.i + ' is not of day ' + out.day;
      if (out.kind === 'p' && e.w.indexOf(out.id) < 0) return 'event ' + x.i + ' (' + e.k + ') does not have person ' + out.id + ' in it';
      if (out.kind === 'l' && e.p !== out.id) return 'event ' + x.i + ' is not at place ' + out.id;
      if (x.h != null && (x.h !== e.h || (out.kind === 'p' && x.pl != null && out.hours[x.h] !== x.pl && !out.ev.some((y) => y !== x && y.h === x.h && y.pl === out.hours[x.h])))) return 'event ' + x.i + ' is not at its own hour and place';
    }
    if (out.kind === 'p') {
      const p = T.P[out.id], dow = ST.ymd(out.day).dow;
      if (out.rt.some((r) => !(p.rt || []).some((q) => q[0] === r[0] && q[2] === r[1] && (q[1] & (1 << dow))))) return 'a usual that is not due that day';
      if (out.at) for (const h in out.at) if (ST.whereIs(p, out.day, +h).pl !== out.at[h]) return 'the place at ' + h + ' is not where the town has them';
    }
    Z.clear(); const again = Z.anchors(T, out.kind, out.id, out.day);
    if (JSON.stringify(again) !== JSON.stringify(out)) return 'asked twice, the anchors differ';
    return null;
  };
  // Every close-up the tests draw and time (screens.js: under 15 ms each; real.js: every check on 300 samples).
  // [kind, (T, subject, day) => out]: each later close-up adds itself here.
  Z.LIST = Z.LIST || [];
  Z.LIST.push(['anchors', (T, s, day) => Z.anchors(T, s.kind || 'p', s.id, day)]);

  // ---------- kept close-ups (D112) ----------
  // ST.ZK.d = { [townKey]: { u: last use, items: [[zkey, day, line, ...numbers]] } }; items in the order they were last
  // read (the least recently read first, dropped first at the cap). At most 200 items a town and four towns (the least
  // recently used town goes, as with Meet the town's places). Never inside the town.
  // townKey: the seed and the day the town began. Kept towns of the same seed and start share it; a copy that went another
  // way is told apart by each item's line: the last event of weight 2 or more on or before its day, as id and kind.
  const ZK = ST.ZK = ST.ZK || { MAXI: 200, MAXT: 4, d: {}, io: null, dirty: false, key: null };
  ZK.townKey = (T) => T.seed + ':' + (T.start - (T.off || 0));
  const lineOf = (T, day) => {
    const E = T.E; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d <= day) lo = m + 1; else hi = m; }
    for (let i = lo - 1; i >= 0; i--) if (E[i].m >= 2) return E[i].i + E[i].k;
    return '';
  };
  ZK.lineOf = lineOf;
  // Read what the phone kept (app.js sets ZK.io = { get, set } over localStorage; in node there is none, memory only).
  ZK.load = () => { let o = null; try { o = ZK.io ? JSON.parse(ZK.io.get() || 'null') : null; } catch (e) { o = null; } ZK.d = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; return ZK.d; };
  ZK.save = () => { if (!ZK.dirty || !ZK.io) return; try { ZK.io.set(JSON.stringify(ZK.d)); ZK.dirty = false; } catch (e) { /* no room: kept in memory */ } };
  ZK.count = (k) => { const t = ZK.d[k || ZK.key]; return t ? t.items.length : 0; };
  // A town has been opened (founded, loaded, rewound, a restore point, a file, a kept town): anything kept for a day after
  // the town's day is dropped, and so is anything from another line of the same town.
  ZK.open = (T) => {
    if (!T) return;
    const k = ZK.key = ZK.townKey(T); let t = ZK.d[k];
    if (t && Array.isArray(t.items)) {
      const n = t.items.length;
      t.items = t.items.filter((x) => Array.isArray(x) && x[1] <= T.day && lineOf(T, x[1]) === x[2]);
      if (t.items.length !== n) ZK.dirty = true;
    } else { t = ZK.d[k] = { u: 0, items: [] }; ZK.dirty = true; }
    ZK.touch(k);
  };
  ZK.touch = (k) => {
    const all = Object.keys(ZK.d), top = all.reduce((m, x) => Math.max(m, ZK.d[x].u || 0), 0);
    if (ZK.d[k].u !== top || all.filter((x) => ZK.d[x].u === top).length > 1) { ZK.d[k].u = top + 1; ZK.dirty = true; }
    const ks = Object.keys(ZK.d).sort((a, b) => (ZK.d[a].u || 0) - (ZK.d[b].u || 0) || (a < b ? -1 : 1));
    while (ks.length > ZK.MAXT) { delete ZK.d[ks.shift()]; ZK.dirty = true; }
  };
  // Z.keep(zkey, day, make): the numbers kept for this close-up of this day, else make() (pure) and keep what it gives.
  // For close-ups that read the town as it is now for a day gone by (a day strip, a talk opened later, a room).
  Z.keep = (zkey, day, make) => {
    const T = ST.T; if (!T) return make();
    if (ZK.key !== ZK.townKey(T) || !ZK.d[ZK.key]) ZK.open(T);
    const t = ZK.d[ZK.key], it = t.items;
    for (let i = it.length - 1; i >= 0; i--) if (it[i][0] === zkey && it[i][1] === day) {
      const x = it[i]; if (i !== it.length - 1) { it.splice(i, 1); it.push(x); ZK.dirty = true; }
      return x.slice(3);
    }
    const nums = make();
    if (day > T.day) return nums; // the future is never kept
    it.push([zkey, day, lineOf(T, day)].concat(nums)); ZK.dirty = true;
    while (it.length > ZK.MAXI) it.shift();
    return nums;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
