// Small Town: where and when. The plumbing every realism stage uses: caches kept beside the town (never saved), the hook
// lists the later layers hang their work on, short absences, causes kept from pruning, and where everyone is at any hour.
// Loaded after sim4.js and before view.js (see the script order in CLAUDE.md). No screen code here.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X;
  const P = (id) => ST.T.P[id], here = ST.here, HH = ST.HH, hash = ST.hash;
  const ageAt = (p, day) => ST.age(p, day != null ? day : ST.T.day);

  // ---------- why people move (S10-D, Y9) ----------
  // The simulation writes these into the town: a change to them, or to D.MOVEWHY, changes towns (raise ST.SIM).
  // ST.moveWhy: the reason behind a leaving's or a coming's text. ST.moveNum: how many people an event moved (0 when
  // another event of that day counts them). ST.moved: marks the event (x.rs) and adds the people to the year's counters, T.yr.mi (came) or T.yr.mo (left),
  // which the year's row in T.stats keeps. ST.movedMore: children who go along with someone already counted. No dice.
  ST.moveWhy = (t) => D.MOVEWHY[t] || 'ot';
  ST.MOVEIN = { arrived: 1, returned: 1, roadstay: 1 };
  ST.MOVEOUT = { left: 1, college: 1, enlisted: 1, drafted: 1, ran: 1, ranoff: 1, pleasantview: 1, leftwith: 1 };
  ST.moveNum = (e) => (e.k === 'leftwith' ? (e.x && e.x.k === 'sis' ? 1 + (e.x.n || 0) : 0) : e.k === 'roadstay' ? 1 : ST.MOVEIN[e.k] || ST.MOVEOUT[e.k] ? (e.x && e.x.n) || e.w.length : 0);
  // (S10+S11 review: a fresh start counts under what it followed, the event it cites: a death in the family, a split, or
  // the money. It used to be 'after trouble', and the town looked like nothing but trouble.)
  const FRESH = { death: 'fm', diedaway: 'fm', divorce: 'sp' };
  ST.moveOf = (T, e, why) => { if (why !== 'a fresh start') return ST.moveWhy(why); const c = e && e.c && T.ei[e.c[0]]; return (c && FRESH[c.k]) || ST.moveWhy(why); };
  ST.moved = (ei, why, n) => {
    const T = ST.T, e = T.ei[ei], rs = ST.moveOf(T, e, why); if (e) { e.x.rs = rs; if (n !== e.w.length && e.k !== 'leftwith' && e.k !== 'roadstay') e.x.n = n; }
    const by = e && ST.MOVEIN[e.k] ? T.yr.mi : T.yr.mo; by[rs] = (by[rs] || 0) + n;
  };
  ST.movedMore = (ei, n) => { const T = ST.T, e = T.ei[ei]; if (!n || !e || !e.x.rs) return; e.x.n = (e.x.n || e.w.length) + n; T.yr.mo[e.x.rs] = (T.yr.mo[e.x.rs] || 0) + n; };
  ST.newYr = () => ({ b: 0, d: 0, mar: 0, div: 0, inn: 0, mi: {}, mo: {} });

  // ---------- caches beside the town (PLAN 1.4) ----------
  // ST.K(T) is a plain object kept for one town in memory and never saved (TIME.peek's copy gets its own, empty).
  // The one law: whatever the simulation reads from it must equal a fresh rebuild from saved state at that moment.
  // So every write it is built from clears it, or it carries a stamp it checks (the day, or the place counter lv).
  //   K.day   per-day scratch, emptied at the top of every ST.stepDay
  //   K.lv    the place counter: bumped by ST.placesChanged() whenever a lot changes kind or a business opens or closes
  //   K.wd    whereIs's lookups for one day: { day, lv, ymd, lot: { kind: lot index } } (display cost only for now)
  //   K.out   the people away for a short while (p.out set), rebuilt from T.P when null
  const KM = new WeakMap();
  let kT = null, kK = null;
  ST.K = (T) => { if (T === kT) return kK; let k = KM.get(T); if (!k) KM.set(T, (k = { lv: 0, day: {} })); kT = T; kK = k; return k; };
  ST.placesChanged = () => { const T = ST.T; if (!T) return; const k = ST.K(T); k.lv = (k.lv || 0) + 1; k.nbChk = 1; k.wd = null; k.find = null; k.slot = null; k.dbv = null; };
  // Each check returns a message when a cache differs from a fresh rebuild, or null. tests/real.js runs them every 30 days.
  ST.KCHK = [];
  // The first lot of a kind (open or closed), as T.L.find((l) => l.k === k) gives it, kept in K.find until the places
  // change (S1-A: health() looked up the clinic for every person every week). Same answer, so the same town.
  ST.firstLot = (k) => {
    const T = ST.T, K = ST.K(T), f = K.find || (K.find = {});
    let i = f[k]; if (i === undefined) { const l = T.L.find((x) => x.k === k && !x.bo); i = f[k] = l ? l.i : -1; }
    return i >= 0 ? T.L[i] : undefined;
  };
  ST.KCHK.push((T) => { const f = ST.K(T).find; if (!f) return null; for (const k in f) { const l = T.L.find((x) => x.k === k && !x.bo); if ((l ? l.i : -1) !== f[k]) return 'the kept first ' + k + ' lot differs from a rebuild'; } return null; });

  // The kept list of each person's ties (ST.rkeys, sim1.js) must always read like Object.keys(p.r).
  ST.KCHK.push((T) => {
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i], k = ST.rkPeek(p); if (k && k.join() !== Object.keys(p.r).join()) return 'the kept list of ties of ' + ST.full(p) + ' differs from Object.keys'; }
    return null;
  });

  // The kept feuds (ST.feuds) must read like the ties that have one, and no memory may be of an event K.ms doesn't know.
  ST.KCHK.push((T) => {
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i], f = ST.fdPeek(p); if (f && f.join() !== Object.keys(p.r).filter((k) => p.r[k][4]).join()) return 'the kept feuds of ' + ST.full(p) + ' differ from the ties'; }
    const s = ST.K(T).ms; if (s) for (const id of ST.memIds(T)) if (!s.has(id)) return 'somebody remembers event ' + id + ', which the kept list of remembered events (K.ms) does not know';
    return null;
  });

  // The living split by id % 7 for the weekly turn (ST.turns, sim3.js) must match a fresh split of T.live.
  ST.KCHK.push((T) => {
    const b = ST.turns(T.live);
    for (let k = 0; k < 7; k++) if (b[k].join() !== T.live.filter((id) => id % 7 === k).join()) return 'the weekly turn list ' + k + ' differs from T.live';
    return null;
  });

  // ---------- hook lists (PLAN 1.3) ----------
  // Later layers add their work here. Hooks run in the order they were added, which is the script order, so the dice
  // order never changes. A hook never adds itself conditionally (never "if there is a window", never "if a setting is on").
  //   day (C)        every day, after ST.X.daily (coarse too)
  //   weekAll (p, a) every person of every age, every week, before the under-5s stop (coarse too)
  //   week (p)       every adult's weekly look, at its end
  //   month (C)      once a month, after ST.X.monthly's own work
  //   hh (h)         each household, monthly on its own day (1 + h.i % 28, S5-D), after its truck, house and loans
  //   year (y)       at the end of ST.X.yearly
  //   die (p, e)     after a death is written down, before the funeral is planned
  //   born (kid, e)  after a birth is written down
  //   ev (e)         after every event (keep it to one quick test)
  ST.HK = { day: [], weekAll: [], week: [], month: [], hh: [], year: [], die: [], born: [], ev: [] };
  // The thin past (S1.2-C): the past is written in coarse steps and keeps fewer small events on purpose. Each entry is
  // [chance in the past, chance in play]; the simulation reads it in place of the literals (tests/real.js greps that no
  // `ST.coarse ?` chance is written anywhere else), and tests/life.js scales the past's counts by it so a recording
  // artifact never reads as a jump at the seam. talk: the share of the town that talks on a day.
  ST.THIN = { argue: [0.12, 0.8], favor: [0.25, 0.7], talk: [0.2, 0.6], editorial: [0.55, 0.85], blows: [0.45, 0.25] }; // (blows: a shove that comes to a fight, more often in the past, which keeps one argument in seven: the seam check read 36% to 91% more fights in play, S17-C)
  ST.hook = (name, fn) => { ST.HK[name].push(fn); };

  // ---------- causes kept from pruning (PLAN 1.6) ----------
  // A small event (m 1) is forgotten after three weeks unless kept. Anything that stores an event id to cite later keeps it.
  X.hold = (id) => { const T = ST.T, e = id != null && id > 0 ? T.ei[id] : null; if (e) e.keep = 1; return id; };
  // The kinds that may start a chain with no cause of their own. tests/real.js holds the same list (ROOTS).
  ST.ROOTKINDS = ['editorial', 'millshift', 'worldday', 'lockdown', 'draftnight', 'gasprices', 'bigbox', 'recordwx', 'snowday', 'heatwave', 'icestorm', 'thanks', 'opener',
    'shutdown', 'decoration', 'firsttv', 'pit', 'jubilee', 'cutback', 'stranger', 'bday', 'summerjob', 'bankbought', 'windfall', 'hens', 'craze', 'wander', 'derby', 'project', 'fairqueen', 'coldsnap', 'hailstorm', 'flu', 'tstorm', 'fourth', 'frost'];
  // Multipliers the forced tests in tests/real.js set for a moment. Always empty in the app: the simulation reads (ST.TEST.k || 1).
  ST.TEST = {};

  // ---------- every dollar (S0.7-A, Y76) ----------
  // Money moves only through these three (and later ST.pay, which calls ST.mv). Holders: 'h' a household's h.sav (pass the
  // household), 'b' a business's l.biz.cash (pass the lot), 't' the town's T.bud.cash; 'in' and 'out' are money from and
  // to outside the town (wages from Milford, the bank, the state, goods from away, families leaving with their savings).
  // (S20-A, D11) Two more holders, both a person: 'p' what they have in their pocket (p.pk) and 'c' what they keep hidden at
  // home (p.can). Whole dollars, only ever moved by ST.mv.
  // ST.mv does exactly `from -= amt; to += amt` with the amount the caller worked out once, so every sum is the very
  // same float the code had before it was routed here (same towns, no SIM raise). It returns nothing.
  // ST.mvSet(kind, holder, value, why, amt1, why1, ...) is for a line that is not a plain move (a month's rounded sum, a
  // cap, a clamp, start money): it assigns `value` exactly and records value minus the old amount as in or out; the
  // optional pairs name the parts of it (signed: + in, - out), and the rest is recorded under `why`.
  // ST.mvEnd(kind, holder, why) writes nothing: it records what a holder still holds as it ends (a household gone, a
  // shop replaced), so the ledger knows that money left the town's books.
  // The record is kept only while a test sets ST.TEST.ledger (tests/ledger.js; never in the app): totals per why in
  // `in`, `out` and `mv` (inside the town), the net per holder in `net`, and with `where` the caller's line.
  const mvKey = (k, o) => (k === 'h' ? 'h' + o.i : k === 'b' ? 'b' + o.i + '.' + o.biz.open : k === 't' ? 't' : k + o.id);
  const mvNote = (L, k, o, amt, why) => {
    if (k === 'in' || k === 'out') return;
    const key = mvKey(k, o); L.net[key] = (L.net[key] || 0) + amt;
    if (L.where) L.lines.push([ST.T.day, key, amt, why, ((new Error().stack || '').split('\n').slice(1).find((x) => x.indexOf('sim5.js') < 0) || '').trim()]);
  };
  const mvRec = (L, fk, f, tk, t, amt, why) => {
    // A negative amount in is money out (a shop's month at a loss), and the other way round.
    const box = fk === 'in' ? (amt < 0 ? L.out : L.in) : tk === 'out' ? (amt < 0 ? L.in : L.out) : L.mv;
    box[why] = (box[why] || 0) + (box === L.mv ? amt : Math.abs(amt));
    mvNote(L, fk, f, -amt, why); mvNote(L, tk, t, amt, why);
  };
  ST.mv = (fk, f, tk, t, amt, why) => {
    if (fk === 'h') f.sav -= amt; else if (fk === 'b') f.biz.cash -= amt; else if (fk === 't') ST.T.bud.cash -= amt; else if (fk === 'p') f.pk -= amt; else if (fk === 'c') f.can -= amt;
    if (tk === 'h') t.sav += amt; else if (tk === 'b') t.biz.cash += amt; else if (tk === 't') ST.T.bud.cash += amt; else if (tk === 'p') t.pk += amt; else if (tk === 'c') t.can += amt;
    const L = ST.TEST.ledger; if (L && L.T === ST.T) mvRec(L, fk, f, tk, t, amt, why);
  };
  const mvSigned = (L, k, o, a, why) => { if (a > 0) mvRec(L, 'in', null, k, o, a, why); else if (a < 0) mvRec(L, k, o, 'out', null, -a, why); };
  ST.mvSet = function (k, o, v, why) {
    const old = k === 'h' ? o.sav : k === 'b' ? o.biz.cash : ST.T.bud.cash;
    if (k === 'h') o.sav = v; else if (k === 'b') o.biz.cash = v; else ST.T.bud.cash = v;
    const L = ST.TEST.ledger; if (!L || L.T !== ST.T) return;
    let rest = v - old;
    for (let i = 4; i + 1 < arguments.length; i += 2) { mvSigned(L, k, o, arguments[i], arguments[i + 1]); rest -= arguments[i]; }
    mvSigned(L, k, o, rest, why);
  };
  // ST.mvNew(kind, holder, why) writes nothing: a holder made with money in it (a shop opened with the owner's stake).
  ST.mvNew = (k, o, why) => { const L = ST.TEST.ledger; if (!L || L.T !== ST.T) return; mvSigned(L, k, o, k === 'h' ? o.sav : o.biz.cash, why); };
  ST.mvEnd = (k, o, why) => {
    const L = ST.TEST.ledger; if (!L || L.T !== ST.T) return;
    const v = k === 'h' ? o.sav : o.biz.cash; if (!v) return;
    mvSigned(L, k, o, -v, why); (L.ends = L.ends || {})[mvKey(k, o)] = [ST.T.day, v, why];
  };
  // NEVER CALLED BY THE SIMULATION (the ledger's checks: tests/ledger.js and the laws m-ledger, m-holder-gone). Pure.
  // ST.mvHeld(T): every living holder's money by key: households not gone, every business with cash (open or closed:
  // a closed shop still holds what it had), and the town. ST.mvGaps(T, L): the holders whose money now differs from
  // what they held when the ledger started (L.s0) plus every move recorded since (L.net), by more than tol (50 cents).
  ST.mvHeld = (T) => {
    const o = {};
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone) o['h' + h.i] = h.sav; }
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.biz && l.biz.cash != null) o[mvKey('b', l)] = l.biz.cash; }
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; if (p.pk) o['p' + p.id] = p.pk; if (p.can) o['c' + p.id] = p.can; }
    o.t = T.bud.cash;
    return o;
  };
  ST.mvGaps = (T, L, tol) => {
    const now = ST.mvHeld(T), s0 = L.s0 || {}, out = [], seen = {};
    const look = (k) => { if (seen[k]) return; seen[k] = 1; const a = (s0[k] || 0) + (L.net[k] || 0), b = now[k] || 0; if (Math.abs(a - b) > (tol == null ? 0.5 : tol)) out.push({ key: k, start: s0[k] || 0, net: L.net[k] || 0, now: b, gap: b - a }); };
    Object.keys(now).forEach(look); Object.keys(s0).forEach(look); Object.keys(L.net).forEach(look);
    return out;
  };

  // ---------- short absences (PLAN 1.5) ----------
  // p.out = [last day away, kind]: in the hospital, on a trip, at deer camp. Jobs, roles and the household stay (p.aw is
  // leaving town for good). The day after the last day, they are back.
  const OUTWORDS = { hospital: 'in the hospital', trip: 'away on a trip', camp: 'at deer camp', court: 'at the courthouse in Cedar Ridge' };
  ST.setOut = (p, until, kind) => { p.out = [until, kind]; ST.K(ST.T).out = null; };
  ST.isOut = (p, day) => !!p.out && (day == null ? ST.T.day : day) <= p.out[0];
  ST.outDay = (C) => {
    const T = ST.T, K = ST.K(T);
    let o = K.out;
    if (!o) { o = K.out = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].out) o.push(i); }
    if (!o.length) return;
    for (let i = o.length - 1; i >= 0; i--) { const p = T.P[o[i]]; if (!p.out || C.day > p.out[0] || !here(p)) { p.out = null; o.splice(i, 1); } }
  };
  ST.KCHK.push((T) => {
    const o = ST.K(T).out; if (!o) return null;
    const fresh = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].out) fresh.push(i);
    return o.slice().sort((a, b) => a - b).join() === fresh.join() ? null : 'the list of people away (' + o.length + ') differs from a rebuild (' + fresh.length + ')';
  });

  // ---------- where everyone is (moved here from view.js and view2.js) ----------
  // The simulation reads these from build 16 on. Any change here changes towns: raise ST.SIM.
  // (ST.whereIs, OPEN, ST.meetAt, ST.usualAt, ST.spotOf and the town's clock ST.atHour below.) Display-only wording for
  // "where" goes in ST.nowLine and the view code instead.
  const OPEN = ST.OPEN = { bar: [15, 25], diner: [5, 15], grocery: [7, 20], cafe: [6, 15], alley: [16, 23], pizza: [11, 22], salon: [9, 17], school: [7, 16], mill: [6, 14], farm: [6, 18] };
  // The mill's shifts (S4-B, R6): days 6 to 2, second 2 to 10, nights 10 to 6 (Sunday night to Thursday night; a hand's
  // shift is p.job.sh, sim8.js). OPEN.mill is the day shift.
  const MILLSH = ST.MILLSH = [[6, 14], [14, 22], [22, 30]];
  // A job's hours: the shift at the mill, else the place's opening hours.
  ST.jobHrs = (p, l) => (l.k === 'mill' && p.job.sh ? MILLSH[p.job.sh] : ST.hasHours(l) ? ST.shiftUsual(ST.T, l, p) : OPEN[l.k] || [8, 17]); // (a shop's: the shift they mostly work, S14-A)
  // A night hand is at work from 10 at night (Sunday to Thursday) to 6 the next morning, and asleep 8 to 3 after it.
  ST.nightOn = (dow, hour) => (hour >= 22 ? dow <= 4 : hour < 6 && dow >= 1 && dow <= 5);
  const nightHand = (T, p) => !!p.job && !p.stk && p.job.sh === 2 && T.L[p.job.pl].k === 'mill';
  // The hours a job holds someone on a weekday (a night hand's sleep after the shift too): a usual waits for them.
  ST.jobBusy = (T, p, dow, hour) => {
    if (p.stk) return dow >= 1 && dow <= 5 && hour >= 7 && hour < 15; // on the picket line (S9-C, R54)
    if (nightHand(T, p)) return ST.nightOn(dow, hour) || (dow >= 1 && dow <= 5 && hour >= 6 && hour < 16);
    { const l = T.L[p.job.pl]; if (ST.hasHours(l)) { const v = ST.rosterOf(T, l, p, dow); return hour >= (v & 63) && hour < (v >> 6); } } // the shop's roster (S14-A, D67)
    if (dow === 0 || dow === 6) return false;
    const o = ST.jobHrs(p, T.L[p.job.pl]); return hour >= o[0] && hour < o[1];
  };
  // One day's date and place lookups, kept while the day and the places stay the same.
  const dayLook = (T, day) => {
    const K = ST.K(T); let w = K.wd;
    if (!w || w.day !== day || w.lv !== K.lv || w.wxd !== T.wxd) {
      const c = ST.ymd(day), hol = ST.hol ? ST.hol(day, c) : null;
      w = K.wd = { day: day, lv: K.lv, wxd: T.wxd, ymd: c, lot: lotBlank(), w: null, hol: hol, hp: ST.hol ? ST.hol(day - 1) : null, so: ST.schoolOff ? ST.schoolOff(day, c) : '', hs: null, tb: null, gm: null, sw: !!(ST.shutWk && ST.shutWk(day, c)), swp: !!(ST.shutWk && ST.shutWk(day - 1)), hrs: ST.hoursOn(T, day, c.dow) };
      // A holiday (S5-A, sim8.js): the places closed to everyone read as not there, and the family tables.
      if (hol) { const hs = w.hs = ST.holShutKinds(hol); if (hs) for (const k in hs) w.lot[k] = -1; if (hol === 'thanks' || hol === 'xmas') w.tb = tableSeats(T, c.y); }
    }
    if (!w.w) { w.w = ST.wxDay ? ST.wxDay(T, day) : NOWX; w.gm = ST.gameOn(T, day, w.ymd.dow, w.w); } // the day's weather (S4-A, sim8.js) and its football game (S9-B, sim11.js)
    return w;
  };
  // Who sits at which family table this year (S5-A, R30, T.tg): the host's home for each guest, -1 for the rest.
  const tableSeats = (T, y) => {
    const tg = T.tg; if (!tg) return null; let a = null;
    for (const k in tg) { const t = tg[k], host = T.P[t.h]; if (t.y !== y || !t.g || !host || host.hh < 0 || !T.H[host.hh]) continue; const pl = T.H[host.hh].pl; if (pl < 0) continue; if (!a) a = new Int32Array(T.P.length).fill(-1); for (let i = 0; i < t.g.length; i++) { const q = T.P[t.g[i]]; if (q && !q.d && !q.aw) a[q.id] = pl; } } // (Christmas reuses November's table: nobody who has died or moved away since, S5 review)
    return a;
  };
  const NOWX = { wx: null, bad: false, gbad: false, snow: false, sd: false, shut: false, out: null, sat: false, plow: null };
  // The places whereIs looks up, all in one fixed shape (-9 until looked up): faster to read than a growing map.
  const NOLOT = -9, lotBlank = () => ({ bar: NOLOT, church: NOLOT, school: NOLOT, park: NOLOT, pizza: NOLOT, diner: NOLOT, cafe: NOLOT, library: NOLOT, cemetery: NOLOT, grocery: NOLOT, hardware: NOLOT, hall: NOLOT, alley: NOLOT, grace: NOLOT });
  const findLot = (T, k) => { const l = T.L.find((x) => (k === 'grace' ? x.gr === 1 : x.k === k) && !x.bo && !(x.biz && x.biz.closed)); return l ? l.i : -1; }; // ('grace': Grace Baptist, S9-A; it always comes after First Church)
  ST.KCHK.push((T) => {
    const K = ST.K(T), w = K.wd; if (!w || w.lv !== K.lv) return null;
    if (JSON.stringify(w.ymd) !== JSON.stringify(ST.ymd(w.day))) return 'the date kept for day ' + w.day + ' is wrong';
    for (const k in w.lot) if (w.lot[k] !== NOLOT && w.lot[k] !== (w.hs && w.hs[k] ? -1 : findLot(T, k))) return 'the kept place for ' + k + ' is ' + w.lot[k] + ', a rebuild says ' + findLot(T, k);
    return null;
  });
  // Kept as plain functions (no closures made on each call): the Map asks for everyone, and the town's clock (ST.atHour)
  // asks for everyone three times a day.
  const lotOf = (T, look, k) => { const m = look.lot; let v = m[k]; if (v === NOLOT || v === undefined) v = m[k] = findLot(T, k); return v; };
  const spotFor = (T, look, p, day, c, hour) => { const sp = look.sp || (look.sp = {}); let pl = sp[p.id]; if (pl === undefined) pl = sp[p.id] = ST.spotOf(p, day, c, (k) => lotOf(T, look, k)); if (pl < 0 || (look.w.bad && OUTK[T.L[pl].k])) return null; const act = ST.spotAct(T.L[pl], hour); return act ? { pl: pl, act: act } : null; };
  const hasDog = (h) => h.an.length > 0 && ST.hasPet(h, 'dog'); // (sim15.js)
  const youngKid = (p, day) => { const k = p.kids, T = ST.T; for (let i = 0; i < k.length; i++) { const q = T.P[k[i]]; if (ageAt(q, day) < 12 && here(q)) return true; } return false; };
  // Places out of doors, given up on a day of storms, deep snow, ice, bitter cold or heat (S4-A); places that stay open
  // when the town is snowed shut.
  const FAIRAN = { steer: 'walking the steer', hog: 'walking the hog', sheep: 'walking the lamb' }; // (S21-C, D57)
  const OUTK = { park: 1 }, SHUTOK = { police: 1, clinic: 1, farm: 1, hall: 1 };
    const NOHRS = [0, 0];
  // whereCore gives the place and leaves the words in wAct (and the circle in wG, a usual in wRt): no object is made, so
  // the town's clock can ask for everyone three times a day cheaply. ST.whereIs wraps it.
  let wAct = '', wG = -1, wRt = 0;
  // Home in bed with something catching on that day (p.cg, S16-B: a cold keeps nobody home). Pure.
  ST.abed = (p, day) => { const g = p.cg; return g !== null && day >= g[5] && day < g[5] + D.CATCH[g[0]].bed && day < g[6]; };
  // In bed today, from that or from anything worse.
  ST.laidUp = (p) => p.ill !== null || (p.cg !== null && ST.abed(p, ST.T.day));
  const ret = (pl, act) => { wAct = act; return pl; };
  const illFrom = (T, p) => { const e = p.ill.ev != null ? T.ei[p.ill.ev] : null; return e ? e.d : -Infinity; };
  const retAt = (pl, act, home) => (pl >= 0 ? ret(pl, act) : ret(home, 'at home'));
  const retO = (o) => { wAct = o.act; if (o.g != null) wG = o.g; if (o.rt) wRt = 1; return o.pl; };
  // In church on Sunday morning, or on Christmas Eve (S9-A, R58, sim11.js): their household's church, or -1. A child is
  // there only when a grown-up from home really is (I17): whereCore asks for them, never for a child, so it goes no deeper.
  const pewOf = (T, p, day, hour, look, a, eve) => {
    const g = eve ? ST.eveGoes(T, p, day) : ST.goes(T, p, day, ST.sunTh(T, look.hol)); if (g < 0) return -1;
    const pl = lotOf(T, look, g === 1 ? 'grace' : 'church'); if (pl < 0 || a >= 18) return pl;
    const m = p.hh >= 0 ? T.H[p.hh].m : []; let ok = false;
    for (let i = 0; i < m.length && !ok; i++) { const q = T.P[m[i]]; if (q !== p && ageAt(q, day) >= 18 && here(q)) ok = whereCore(q, day, hour, look, T) === pl; }
    wG = -1; wRt = 0; return ok ? pl : -1;
  };
  // look: the day's lookups when the caller already has them (the town's clock asks for everyone at once).
  // A shop is empty once it has shut (S14-A, D67): whoever would be there is at home. look.hrs: [the lot] -> its hours that
  // day, from + to * 64 (sim16.js). Teenagers cruising Main are outside it.
  const whereCore = (p, day, hour, look0, T0) => {
    const T = T0 || ST.T, look = look0 || dayLook(T, day), pl = whereIn(p, day, hour, look, T); if (pl < 0) return pl;
    const v = look.hrs[pl]; if (!v || (hour >= (v & 63) && hour < ((v >> 6) & 63)) || (hour === 0 && v & 4096) || wAct === 'cruising Main') { const s = look.hrs.s; if (!s || !s[pl] || hour < s[pl][0] || hour >= s[pl][1]) return pl; }
    const home = p.hh >= 0 ? T.H[p.hh].pl : -1; if (pl === home) return pl;
    wG = -1; wRt = 0; return ret(home, hour >= 22 || hour < 6 ? 'asleep' : 'at home');
  };
  const whereIn = (p, day, hour, look, T) => {
    wG = -1; wRt = 0;
    const h = p.hh >= 0 ? T.H[p.hh] : null, home = h ? h.pl : -1, c = look.ymd, a = Math.floor(((p.d || day) - p.b) / 365.25), wk = c.dow === 0 || c.dow === 6;
    if (T.search && T.search.d === day) { const sa = ST.searchAt(T, p, hour); if (sa) return ret(sa[0], sa[1]); } // the night of a search (S8-C, R44)
    if (p.out && day <= p.out[0]) return ret(-2, OUTWORDS[p.out[1]] || 'out of town');
    const r2 = hash(p.id, day, 77), wx = look.w;
    // The night shift at the mill (S4-B, R6): at work through the small hours, Sunday night to Thursday night, unless
    // ill, just widowed or with a new baby (the snow shuts only the day shift).
    if ((hour < 6 || hour >= 22) && nightHand(T, p) && ST.nightOn(c.dow, hour) && !(look.hol && hour >= 22 && ST.holOff('mill', look.hol)) && !(look.hp && hour < 6 && ST.holOff('mill', look.hp)) && !(look.sw && hour >= 22) && !(look.swp && hour < 6) && !(p.ill && !p.d && illFrom(T, p) <= day) && !(p.cg !== null && ST.abed(p, day)) && !(ST.homeBound && ST.homeBound(p, day, T))) return ret(p.job.pl, 'working the night shift');
    // The power out on their street (S4-A): the night at kin's, or at the church.
    if (wx.out && (hour >= 20 || hour < 7) && home >= 0 && ST.outOn(T.L[home].st, hour < 7 ? day - 1 : day, T)) { const k = ST.kinRefuge(T, p, wx.out); if (k >= 0) return ret(k, hour >= 22 || hour < 6 ? 'asleep at family’s, the power out at home' : 'at family’s, the power out at home'); const cl = lotOf(T, look, 'church'); if (cl >= 0) return ret(cl, hour >= 22 || hour < 6 ? 'sleeping at the church' : 'at the church, the power out at home'); }
    if (hour < 5 || hour >= 23) { if (p.drink >= 2 && hour >= 23 && r2 < 0.4 && lotOf(T, look, 'bar') >= 0) return retAt(lotOf(T, look, 'bar'), 'closing down the bar', home); return ret(home, 'asleep'); }
    // Seriously ill (p.ill): home sick all day, from the day it began (S1.5, D1). Rare: a few at a time.
    if ((p.ill && !p.d && illFrom(T, p) <= day) || (p.cg !== null && ST.abed(p, day))) return ret(home, 'home sick'); // (and a week in bed with the flu, S16-B)
    // Fallen at home and not yet found (S5-B, R4): nobody sees them anywhere.
    if (p.fell && !p.d && day >= p.fell) return ret(home, 'at home');
    if (a < 5 && ((c.dow === 0 && (hour === 10 || hour === 11)) || (look.hol === 'xmaseve' && (hour === 19 || hour === 20)))) { const pw = pewOf(T, p, day, hour, look, a, hour >= 19); if (pw >= 0) return ret(pw, hour >= 19 ? 'at the Christmas Eve service' : look.hol === 'easter' ? 'at church for Easter' : 'at church'); }
    if (a < 5 && !(look.tb && hour >= 12 && hour < 19 && look.tb[p.id] >= 0)) return ret(home, 'at home'); // (the little ones go to the family table too)
    // Nobody goes to work dying, newly widowed, with a new baby or deep in a low stretch (S4-A, I23): home all day.
    if (a >= 16) { const hb = ST.homeBound ? ST.homeBound(p, day, T) : null; if (hb) return ret(home, hb); }
    // Deep snow or ice (S4-A, D97): the road crew is out on the plow from four; everyone else stays in until their street
    // is plowed. 16 inches or a blizzard shuts the town for the day (the police and the clinic still open).
    if (wx.plow) {
      if (p.job && p.job.role === 'road crew' && T.L[p.job.pl].k === 'hall' && hour >= 4 && hour < 18 && (hour < wx.plow.ord.reduce((m, x) => Math.max(m, x[1]), 5))) return ret(p.job.pl, 'out on the plow');
      const st = home >= 0 ? T.L[home].st : null, op = st && wx.plow.by[st] != null ? wx.plow.by[st] : 0;
      if (hour < op) return ret(home, 'snowed in, waiting on the plow');
    }
    if (wx.shut) { if (p.job && SHUTOK[T.L[p.job.pl].k] && hour >= 8 && hour < 17) return ret(p.job.pl, 'working'); return ret(home, hour >= 22 ? 'asleep' : 'snowed in'); }
    if (T.lan && T.lan.length && (hour === 16 || hour === 17) && a >= 7 && a < 15 && !look.hol && !wx.bad) { const n = ST.dogHunt(T, p, day); if (n >= 0) { const pk = lotOf(T, look, 'park'), pet = ST.animal(n); return retAt(pk, 'looking for ' + (pet ? pet.n : 'a lost dog'), home); } } // (S18-B, D53)
    // Thanksgiving and Christmas dinner (S5-A, R30): at the family table, at the host's, from noon to seven.
    if (look.tb && hour >= 12 && hour < 19 && look.tb[p.id] >= 0) { const tp = look.tb[p.id], hn = look.hol === 'xmas' ? 'Christmas' : 'Thanksgiving'; return ret(tp, tp === home ? 'having ' + hn + ' dinner at home' : 'at ' + hn + ' dinner'); }
    // The day someone they still grieve died (S2-B, R11): up at the grave in the late afternoon.
    // (S7-C: after work for someone whose shift runs through the afternoon; real.js found two second-shift hands at the grave)
    if (hour >= 16 && hour < 18 && p.gl && a >= 10 && ST.annivOn(p, day, T) && !(p.job && p.job.pl >= 0 && T.L[p.job.pl].biz && ST.jobBusy(T, p, c.dow, hour))) { const cm = lotOf(T, look, 'cemetery'); if (cm >= 0) return ret(cm, 'at the grave'); }
    // Laid off from the mill this month (S4-C, R17): he still drives to the gate at seven on Monday.
    if (hour === 7 && c.dow === 1 && p.aft && ST.atGate && ST.atGate(p, day, T)) return ret(T.millId, 'at the mill gate');
    if (look.hol === 'memorial' && (hour === 10 || hour === 11) && a >= 12 && ST.decorates(T, p)) { const cm = lotOf(T, look, 'cemetery'); if (cm >= 0) return ret(cm, 'at the cemetery with flowers'); } // Decoration Day (S9-A, R63)
    if (p.g) { const mt = meetAt(p, c, hour); if (mt && !(wx.bad && OUTK[T.L[mt.pl].k]) && !(look.hs && look.hs[T.L[mt.pl].k])) return retO(mt); }
    // A usual (S1-B): the Sunday grave, the dog walk, the stool at the counter, Friday night at the pizza place.
    if (p.rt && a >= 10) { const u = usualAt(p, c, day, hour, wk); if (u && !(wx.bad && OUTK[T.L[u.pl].k]) && !(look.hs && look.hs[T.L[u.pl].k])) return retO(u); }
    // Free time for someone with no usual and no circle goes to the month's spot (S1-B), not a new place every day.
    const free = !p.rt && !(p.g && p.g.length) && a >= 16, r = hash(p.id, day, hour >> 1);
    if (c.dow === 0 && hour >= 10 && hour < 12) { const pw = pewOf(T, p, day, hour, look, a, false); if (pw >= 0) return ret(pw, look.hol === 'easter' ? 'at church for Easter' : 'at church'); }
    // Christmas Eve (S5-A): the service at seven.
    if (look.hol === 'xmaseve' && hour >= 19 && hour < 21 && !(p.job && ST.jobBusy(T, p, c.dow, hour))) { const pw = pewOf(T, p, day, hour, look, a, true); if (pw >= 0) return ret(pw, 'at the Christmas Eve service'); }
    const fall = c.m === 8 || c.m === 9;
    // The football game (S9-B, R59, I19: ST.gameOn, sim11.js): Friday at seven, or Saturday at one when the weather put it
    // off. At home the crowd is at the school field; away, the bus and the cars go to the other town from five to eleven.
    if (look.gm) {
      const g = look.gm, sat = c.dow === 6;
      if (g[1]) { if ((sat ? hour >= 13 && hour < 16 : hour >= 19 && hour < 22) && (p.st === 'student' ? a >= 12 : r2 < 0.35)) return retAt(lotOf(T, look, 'school'), 'at the game', home); }
      else if ((sat ? hour >= 11 && hour < 18 : hour >= 17 && hour < 23) && (p.st === 'student' ? a >= 14 : r2 < 0.2 && a < 80) && !(p.job && ST.jobBusy(T, p, c.dow, hour))) return ret(-2, 'at the game in ' + g[0]);
    }
    // Friday night on Main (S8-B, R39): the ones with a license and a car, theirs or a friend's.
    if (p.st === 'student' && c.dow === 5 && (hour === 21 || hour === 22) && a >= 16 && !wx.bad && ST.cruises(T, p)) return retAt(lotOf(T, look, 'diner'), 'cruising Main', home);
    if (p.st === 'student') {
      const summer = ST.schoolOff ? !!look.so : (c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4)) || (c.m === 11 && c.d > 21) || (c.m === 0 && c.d === 1); // the summer, the breaks and the holidays (S5-A, ST.schoolOff in sim8.js)
      // A snow day: no school; sledding on the hill in the park, or at home.
      if (wx.sd && hour >= 8 && hour < 15) return a >= 6 && hour >= 10 && r < 0.5 && !(p.mem && ST.fearOf(p, 'water')) ? retAt(lotOf(T, look, 'park'), 'sledding', home) : ret(home, 'home for the snow day');
      // The harvest (S5-C, p.sj): after school and on Saturdays at the farm until November.
      if (p.sj && p.sj.k === 'harvest' && day <= p.sj.until && T.L[p.sj.pl] && T.L[p.sj.pl].k === 'farm' && ((!wk && hour >= 15 && hour < 18) || (c.dow === 6 && hour >= 7 && hour < 17))) return ret(p.sj.pl, 'helping with the harvest');
      // A summer job (S9-B, R62): weekdays at the shop, the farm or the pool until August 20.
      if (p.sj && p.sj.k === 'summer' && summer && !wk && day <= p.sj.until && T.L[p.sj.pl] && !(look.hs && look.hs[T.L[p.sj.pl].k])) { const jl = T.L[p.sj.pl], fm = jl.k === 'farm'; if (hour >= (fm ? 7 : 9) && hour < (fm ? 15 : 16) && !(jl.biz && jl.biz.closed) && !(wx.bad && OUTK[jl.k])) return ret(jl.i, jl.k === 'park' ? 'on the lifeguard chair' : 'working for the summer'); }
      // October on a farm (S9-C, R52): a week out of school for the crop.
      if (c.m === 9 && hour >= 7 && hour < 18 && !wx.bad) { const fl = ST.cropOut(T, p, day, c, a); if (fl >= 0) return ret(fl, 'bringing in the crop'); }
      if (!wk && !summer && hour >= 8 && hour < 15) return T.flags.schoolClosed ? ret(-2, 'at school in Milford') : retAt(lotOf(T, look, 'school'), 'in class', home);
      if (hour >= 15 && hour < 18 || (summer || wk) && hour >= 10 && hour < 18) { if (fall && p.sex === 'm' && a >= 14.4 && !wk && hour < 17 && !wx.gbad) return retAt(lotOf(T, look, 'school'), 'at practice', home); return r < 0.4 ? (p.mem && ST.fearOf(p, 'water') || wx.bad ? ret(home, 'at home') : retAt(lotOf(T, look, 'park'), 'at the park', home)) : r < 0.5 && a > 12 ? retAt(lotOf(T, look, 'pizza') >= 0 ? lotOf(T, look, 'pizza') : lotOf(T, look, 'diner'), 'hanging around', home) : ret(home, 'at home'); }
      // The animal for the fair (S21-C, D57): an hour's walk on a halter every summer evening, until the fair has it.
      if (p.fp && hour === 19 && c.m >= 5 && c.m <= 7 && p.fp.pl >= 0 && !wx.bad && FAIRAN[p.fp.k] && day < ST.fairSat(c.y) - 2) return ret(p.fp.pl, FAIRAN[p.fp.k]);
      return ret(home, hour >= 21 ? 'asleep' : 'at home');
    }
    // The county commissioner at the courthouse in Cedar Ridge, weekdays nine to four; the doctor, once the county cut the
    // clinic to Tuesdays, at the hospital in Milford the other days (S10-B, R74).
    if (!wk && T.seat && T.seat.com === p.id && hour >= 9 && hour < 16 && !(look.hol && ST.holOff('hall', look.hol))) return ret(-2, 'at the courthouse in ' + T.seat.name);
    if (!wk && T.flags.docTue && c.dow !== 2 && p.job && p.job.role === 'doctor' && hour >= 7 && hour < 17 && !(look.hol && ST.holOff('clinic', look.hol))) return ret(-2, 'at the hospital in Milford');
    // Out on strike (S9-C, R54): the picket line at the mill gate from seven to three.
    if (p.stk && !wk && hour >= 7 && hour < 15 && !(look.hol && ST.holOff('mill', look.hol))) return ret(T.millId, 'on the picket line');
    if (p.job && !p.stk) {
      const l = T.L[p.job.pl], ros = D.HOURS[l.k] !== undefined && ST.hasHours(l), v = ros ? ST.rosterOf(T, l, p, c.dow) : 0, o = ros ? NOHRS : ST.jobHrs(p, l); let s = ros ? v & 63 : o[0], e = ros ? v >> 6 : o[1];
      if (wx.sd && l.k === 'school' && hour >= 7 && hour < 16) return ret(home, 'home, no school today');
      // A holiday (S5-A): the mill, the offices and the shops closed; the school out for the summer, a break or a holiday.
      const hoff = (look.hol && !ST.holWork(l.k, look.hol, hour)) || (l.k === 'school' && !!look.so) || (l.k === 'mill' && look.sw); // (and the mill's shutdown week, S5-C)
      if (look.hol === 'xmaseve' && !ST.HOLOFFK[l.k] && e > 17) e = 17; // the shops close early on Christmas Eve
      // After the night shift (S4-B): breakfast at the diner at half past six now and then, home by seven, asleep till three.
      if (hoff) { /* the day off: free time below */ }
      else if (e > 24) { if (c.dow >= 1 && c.dow <= 5 && hour >= 6 && hour < 16) { if (hour === 6 && r2 < 0.45 && lotOf(T, look, 'diner') >= 0) return ret(lotOf(T, look, 'diner'), 'breakfast after the night shift'); return ret(home, hour < 8 ? 'home from the night shift' : hour < 15 ? 'asleep after the night shift' : 'up after sleeping the day'); } }
      else if (ros) { // on the shop's roster (S14-A, D67): off it, their time is their own
        const late = l.k === 'bar' && hour === 0 && (ST.rosterOf(T, l, p, (c.dow + 6) % 7) >> 6) > 24;
        if (late || (hour >= s && hour < e)) { if (hour === 12 && r < 0.25 && l.k !== 'diner' && l.biz.staff.length > 2 && lotOf(T, look, 'diner') >= 0) return retAt(lotOf(T, look, 'diner'), 'at lunch', home); return ret(l.i, p.job.role === 'owner' ? (l.k === 'bar' ? 'behind the bar' : 'running the place') : 'working'); }
      }
      else {
        const works = !wk || l.k === 'farm' || (l.k === 'church' && c.dow === 0) || (l.k === 'police' && r2 < 0.5);
        if (works && hour >= s && hour < e) { if (hour === 12 && r < 0.25 && lotOf(T, look, 'diner') >= 0 && l.k !== 'diner') return retAt(lotOf(T, look, 'diner'), 'at lunch', home); return ret(l.i, p.job.role === 'owner' ? 'running the place' : 'working'); }
      }
    } else if (p.st === 'commute' && !wk && !(look.hol && ST.holOff('hall', look.hol)) && hour >= 6 && hour < 18) return ret(-2, 'at work in ' + p.com.town);
    else if (!p.job) {
      // Out of work, and nobody at home knows it: out of the door at eight as ever, and back when the shift lets out (S17-C, D30).
      if (p.un !== null && !wk && !look.hol && hour >= 8 && hour < 16 && !p.gl && ST.hides(p, 'laid')) return r < 0.6 && !wx.bad ? retAt(lotOf(T, look, 'park'), 'on a bench at the park', home) : retAt(lotOf(T, look, 'library'), 'at the library', home);
      if (hour >= 6 && hour < 9 && (p.t[TR.soc] > 48 || p.st === 'retired') && r2 < 0.6) return retAt(lotOf(T, look, 'cafe') >= 0 && r2 < 0.2 ? lotOf(T, look, 'cafe') : lotOf(T, look, 'diner'), 'having coffee', home);
      if (p.st === 'jobless' && p.drink >= 1 && hour >= 15 && hour < 18 && r2 < 0.7) return retAt(lotOf(T, look, 'bar'), 'drinking early', home);
      if (hour >= 9 && hour < 17) { if (r < 0.34 && free) { const s0 = spotFor(T, look, p, day, c, hour); if (s0) return retO(s0); } if (r < 0.18) return retAt(lotOf(T, look, 'grocery'), 'shopping', home); if (r < 0.26) return retAt(lotOf(T, look, 'library'), 'at the library', home); if (r < 0.34 && a > 60 && !ST.fearOf(p, 'water') && !wx.bad) return retAt(lotOf(T, look, 'park'), 'on a bench at the park', home); if (r < 0.4 && (p.wid != null || p.gl)) return retAt(lotOf(T, look, 'cemetery'), 'visiting the grave', home); }
    }
    if (hour >= 17 && hour < 19 && r < 0.2 && a >= 10 && !wx.bad && h && hasDog(h) && !(T.lan && T.lan.length && ST.dogOut(T, h.i, day)) && lotOf(T, look, 'park') >= 0 && !(p.mem && ST.fearOf(p, 'water'))) return retAt(lotOf(T, look, 'park'), 'walking the dog', home);
    // evenings and days off
    if (hour >= 17 && hour < 23) {
      if (p.drink >= 1 && r2 < (p.drink === 1 ? (c.dow >= 4 ? 0.16 : 0.05) : 0.2 + p.drink * 0.15) * (a > 74 ? 0.3 : 1)) return retAt(lotOf(T, look, 'bar'), p.drink >= 2 ? 'drinking' : 'having a beer', home);
      if (c.dow === 3 && hour >= 18 && hour < 20 && p.t[TR.faith] > 70) return retAt(lotOf(T, look, 'church'), 'at Wednesday service', home);
      if (c.dow === 1 && c.d <= 7 && hour >= 18 && hour < 21 && (T.council.seats.indexOf(p.id) >= 0 || (p.t[TR.nosy] > 72 && r2 < 0.5))) return retAt(lotOf(T, look, 'hall'), 'at the council meeting', home);
      if (hour < 21 && r < 0.1 && p.t[TR.soc] > 50 && free) { const s0 = spotFor(T, look, p, day, c, hour); if (s0) return retO(s0); }
      if (hour < 21 && r < 0.1 && p.t[TR.soc] > 50) return retAt(lotOf(T, look, 'alley') >= 0 ? lotOf(T, look, 'alley') : lotOf(T, look, 'diner'), lotOf(T, look, 'alley') >= 0 ? 'bowling' : 'having supper out', home);
      if (hour < 20 && r < 0.18) return retAt(lotOf(T, look, 'grocery'), 'shopping', home);
    } else if ((wk || (look.hol && look.hol !== 'xmaseve')) && hour >= 9 && hour < 17) {
      if (r < 0.36 && free && !(r >= 0.2 && r < 0.3 && p.kids.length)) { const s0 = spotFor(T, look, p, day, c, hour); if (s0) return retO(s0); }
      if (r < 0.12) return retAt(lotOf(T, look, 'grocery'), 'shopping', home); if (r < 0.2) return retAt(lotOf(T, look, 'hardware'), 'at the hardware store', home); if (r < 0.3 && youngKid(p, day) && !wx.bad) return retAt(lotOf(T, look, 'park'), 'at the park with the kids', home); if (r < 0.36) return retAt(lotOf(T, look, 'diner'), 'having breakfast out', home);
    }
    return ret(home, hour >= 22 || hour < 6 ? 'asleep' : 'at home');
  };
  // ---------- the town's clock (S1-C, R1) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // Three sampled hours a day (8 in the morning, noon, 7 in the evening). ST.atHour(h) writes down where everyone living
  // aged 16 and over is at that hour today (children only talk with children, and do that at school), the first time the
  // simulation asks for it that day (only in play; never in the town's past). The simulation only ever asks for one hour
  // a day (ST.clockHour, from a hash), so the clock is one pass over the town a day. Each place is whereCore's, so the
  // clock and the Map agree (tests/real.js compares them on 20 days); a pass costs about 0.15-0.2 ms on a desktop. It is
  // kept in ST.K(T).at = { day, h8, h12, h19 }, each { pos: [id] -> the place (-9 for someone not counted), by: [place] ->
  // [ids] } with only the public places in by, and emptied at the top of every day. What it holds depends on when in the
  // day it was written (someone hired at noon), so the screens never read it and never write it (PLAN 1.4): they call
  // ST.whereIs.
  // Talk (ST.interact) uses it: the people sitting together are the ones who talk, argue and pass news on.
  const ATH = ST.ATHOURS = [8, 12, 19];
  // Which of the three hours the town's clock writes down today (from a hash of the seed and the day, never the dice):
  // only that hour's roster is built, so the clock costs one pass over the town a day, not three. Talk with whoever p is
  // really with happens at that hour; talkPlace still looks at all three hours for two people (ST.placeAt).
  ST.clockHour = (T) => { const K = ST.K(T); if (K.ch && K.ch[0] === T.day) return K.ch[1]; const h = ATH[Math.floor(ST.hashK(T.seed, T.day, 'clock') * ATH.length)]; K.ch = [T.day, h]; return h; };
  const PRIV = { home: 1, apts: 1, trailer: 1, lot: 1, farm: 1 };
  // A place where people who do not live there meet: a shop, the church, the park, the school, the mill. Not a house.
  const isPub = (l) => !!l && !PRIV[l.k] && !l.ruin;
  ST.isPublic = (pl) => pl != null && pl >= 0 && isPub(ST.T.L[pl]);
  // The same for every lot at once, kept until the places change (the place counter lv): 1 public, 0 not.
  const pubLots = (T) => { const K = ST.K(T); let u = K.pub; if (!u || u.lv !== K.lv || u.a.length !== T.L.length) { const a = new Uint8Array(T.L.length); for (let i = 0; i < a.length; i++) a[i] = isPub(T.L[i]) ? 1 : 0; u = K.pub = { lv: K.lv, a: a }; } return u.a; };
  ST.KCHK.push((T) => { const K = ST.K(T), u = K.pub; if (!u || u.lv !== K.lv || u.a.length !== T.L.length) return null; for (let i = 0; i < u.a.length; i++) if (!!u.a[i] !== isPub(T.L[i])) return 'the kept list of public places is wrong at ' + i; return null; });
  const NOAT = -9, A16 = 16 * 365.25;
  ST.atHour = (hour) => {
    const T = ST.T, K = ST.K(T), day = T.day;
    let a = K.at; if (!a || a.day !== day) a = K.at = { day: day };
    const key = 'h' + hour; let x = a[key]; if (x) return x;
    const live = T.live, pos = new Int32Array(T.P.length).fill(NOAT), by = new Array(T.L.length), pub = pubLots(T), look = dayLook(T, day), c = look.ymd, wk = c.dow === 0 || c.dow === 6;
    x = a[key] = { pos: pos, by: by };
    for (let i = 0; i < live.length; i++) {
      const id = live[i], p = T.P[id]; if (day - p.b < A16) continue;
      if (p.out && day <= p.out[0]) { pos[id] = -2; continue; } // away: whereCore's first answer, without the call
      const pl = whereCore(p, day, hour, look, T);
      pos[id] = pl;
      if (pl >= 0 && pub[pl] === 1) { const b = by[pl]; if (b) b.push(id); else by[pl] = [id]; }
    }
    return x;
  };
  // Where the simulation has someone at one of the three hours today: the town's clock where it is written, else whereIs.
  // Never writes the clock (a talk written down only because the player follows someone asks too).
  ST.placeAt = (p, hour) => {
    const T = ST.T, a = ST.K(T).at;
    if (a !== null && a !== undefined && a.day === T.day) { const x = hour === 12 ? a.h12 : hour === 8 ? a.h8 : hour === 19 ? a.h19 : undefined; if (x && p.id < x.pos.length && x.pos[p.id] !== NOAT) return x.pos[p.id]; }
    // While the day's talks go round, what was worked out for one talk is kept for the next (the same three hours).
    if (pmOn && (hour === 12 || hour === 8 || hour === 19)) { const i = p.id * 3 + (hour === 12 ? 0 : hour === 8 ? 1 : 2); if (i < pmA.length) { const v = pmA[i]; return v !== NOAT ? v : (pmA[i] = whereCore(p, T.day, hour)); } }
    return whereCore(p, T.day, hour);
  };
  // The day's talks (sim3.js stepDay) turn this on before the first and off after the last.
  let pmA = new Int32Array(0), pmOn = false;
  ST.placeKeep = (on) => { if (on) { const n = ST.T.P.length * 3; if (pmA.length < n) pmA = new Int32Array(n + 600); pmA.fill(NOAT); } pmOn = on; };
  // The kinds whose hour is set on purpose (the rest get a daytime hour from the dice): what a later day-by-hour view
  // places at their hour. Talk's argue, favor, told and feud carry the hour the two of them were together (S1-C).
  ST.HOURED = ['barrule', 'eqfail', 'inspected', 'toldat', 'toast', 'slip', 'saying', 'saidorder', 'drawershort', 'accused', 'caughtdrawer', 'closedfor', 'argue', 'favor', 'told', 'feud', 'usual', 'movedseats', 'birth', 'blizzard', 'burglary', 'cantata', 'cleared', 'crash', 'death', 'dui',
    'election', 'fair', 'fender', 'fight', 'fire', 'flood', 'founded', 'funeral', 'game', 'ggame', 'graduated', 'gteam', 'homecoming', 'killing',
    'license', 'millfight', 'pageant', 'pancake', 'parade', 'play', 'rescue', 'rivalry', 'robbery', 'titlerun', 'torch', 'tornado', 'vandal', 'verdict',
    'vfdretire', 'reunion', 'pit', 'firstkiss', 'vote', 'wander', 'wedding',
    'search', 'found', 'leftwith', 'policecall', 'hardhouse',
    'champion', 'auction', 'fairqueen', 'derby', 'capsule', 'capsuleopen', 'harvestbee', 'farmauction', 'pennyauction', 'unionvote', 'strike', 'crossed',
    'recordwx', 'wellsdry', 'creeklow', 'bench', 'worldday', 'worldpeace', 'draftnight', 'memorial',
    'stranger', 'firstoutsider', 'lockdown', 'masksfight', 'lotchurch', 'openagain', 'notback',
    'named', 'honored', 'scholarship', 'toldagain', 'lastwitness', 'editorial', 'lettered', 'printed', 'correction'];
  ST.KCHK.push((T) => {
    const a = ST.K(T).at; if (!a || a.day !== T.day) return null;
    for (let n = 0; n < ATH.length; n++) {
      const x = a['h' + ATH[n]]; if (!x) continue;
      for (let pl = 0; pl < x.by.length; pl++) { const ids = x.by[pl]; if (ids) for (let i = 0; i < ids.length; i++) if (x.pos[ids[i]] !== pl) return 'the town\'s clock at ' + ATH[n] + ' has ' + ids[i] + ' in two places'; }
    }
    return null;
  });
  // Pure: the same answer whenever it is asked. The screens use it; the simulation asks ST.placeAt (the town's clock).
  ST.whereIs = (p, day, hour) => { const pl = whereCore(p, day, hour), o = { pl: pl, act: wAct }; if (wG >= 0) o.g = wG; if (wRt) o.rt = 1; return o; };
  // Where a circle meets, if this person's circle is meeting right now.
  const meetAt = ST.meetAt = (p, c, hour) => { const T = ST.T; if (!p.g || !T.G) return null; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && X.meets(g, c, hour)) { const pl = X.gplace(g); if (pl >= 0) return hour != null && p.job && ST.jobBusy(T, p, c.dow, hour) ? null : { pl: pl, act: D.GROUPS[g.k].act, g: g.i }; } } return null; }; // (at work, at work wins, as for a usual: S4-B; asked last, for it is the dearer question)

  // ---------- hashing with any number of keys (PLAN 1.10, S1-A) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // ST.hash (sim1.js) stays as it was for old towns and old screens: it takes three numbers, drops a fourth, turns a word
  // into 0 and loses bits on a seed near 1e9. ST.hashK takes any number of keys (numbers or words), keeps a big seed's
  // high bits, and mixes each key in turn, so neighbouring keys do not give neighbouring answers. Pure; 0 to 1.
  // Every new hash from S1 on uses it, with T.seed first.
  const hmix = (h, k) => { k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593); h ^= k; h = (h << 13) | (h >>> 19); return (Math.imul(h, 5) + 0xe6546b64) | 0; };
  ST.hashK = function () {
    let h = 0x2545f491, n = 0;
    for (let i = 0; i < arguments.length; i++) {
      const k = arguments[i];
      if (typeof k === 'string') { let s = 0x811c9dc5; for (let j = 0; j < k.length; j++) s = Math.imul(s ^ k.charCodeAt(j), 0x01000193); h = hmix(h, s); h = hmix(h, k.length); n += 2; }
      else { const v = +k || 0, w = v | 0; h = hmix(h, w); h = hmix(h, w === v ? (w < 0 ? -1 : 0) : Math.floor(v / 4294967296) | 0); n += 2; }
    }
    h ^= n; h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // ---------- next door (S1-A, R2) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // For a lot people live on (a house, the apartments, the trailer park, a farm): the 4 to 6 nearest such lots on the same
  // street, then up to 2 back-to-back lots across the block (on another street, centres within 60 map units). Pure
  // geometry, kept in ST.K(T).nb by lot index and cleared by ST.placesChanged() whenever a lot changes kind (lv).
  // Households sharing a lot (the apartments, the trailer park) are next door to each other too.
  const LIVES = { home: 1, apts: 1, trailer: 1, farm: 1 };
  const cx = (l) => l.x + l.w / 2, cy = (l) => l.y + l.h / 2;
  const nbOf = (T, i) => {
    const l = T.L[i], same = [], back = [];
    for (let j = 0; j < T.L.length; j++) {
      const o = T.L[j]; if (j === i || !LIVES[o.k]) continue;
      const dx = cx(o) - cx(l), dy = cy(o) - cy(l), d = Math.sqrt(dx * dx + dy * dy);
      if (o.st === l.st) same.push([d, j]); else if (d <= 60) back.push([d, j]);
    }
    const by = (a, b) => a[0] - b[0] || a[1] - b[1];
    same.sort(by); back.sort(by);
    const out = [];
    for (let n = 0; n < same.length && out.length < 6; n++) if (n < 4 || same[n][0] <= 130) out.push(same[n][1]);
    for (let n = 0; n < back.length && n < 2; n++) out.push(back[n][1]);
    return out;
  };
  ST.nbLots = (i) => {
    const T = ST.T, K = ST.K(T), l = T.L[i]; if (!l || !LIVES[l.k]) return [];
    if (K.nbChk) { K.nbChk = 0; const n = T.L.length, o = K.nbSig; let same = !!o && o.length === n; const sg = new Uint8Array(n); for (let j = 0; j < n; j++) { sg[j] = LIVES[T.L[j].k] ? 1 : 0; if (same && o[j] !== sg[j]) same = false; } if (!same) K.nb = null; K.nbSig = sg; }
    else if (!K.nbSig) { const n = T.L.length, sg = new Uint8Array(n); for (let j = 0; j < n; j++) sg[j] = LIVES[T.L[j].k] ? 1 : 0; K.nbSig = sg; }
    const nb = K.nb || (K.nb = []);
    return nb[i] || (nb[i] = nbOf(T, i));
  };
  // The households next door to household h (by index), in the order of the lots, nearest first. Never h itself.
  ST.nbHH = (h) => {
    const T = ST.T; if (!h || h.pl == null || h.pl < 0 || h.gone) return [];
    const out = [], l = T.L[h.pl]; if (!l) return out;
    for (let n = 0; n < l.hh.length; n++) if (l.hh[n] !== h.i) out.push(l.hh[n]);
    const ls = ST.nbLots(h.pl);
    for (let n = 0; n < ls.length; n++) { const o = T.L[ls[n]].hh; for (let m = 0; m < o.length; m++) if (o[m] !== h.i) out.push(o[m]); }
    return out;
  };
  // The grown-ups (18 and over, in town) living next door to p, nearest house first.
  ST.nbAdults = (p) => {
    const T = ST.T, h = HH(p), out = []; if (!h) return out;
    const hs = ST.nbHH(h), day = ST.C ? ST.C.day : T.day;
    for (let n = 0; n < hs.length; n++) { const o = T.H[hs[n]]; if (!o || o.gone) continue; for (let m = 0; m < o.m.length; m++) { const q = T.P[o.m[m]]; if (here(q) && ageAt(q, day) >= 18) out.push(q); } }
    return out;
  };
  // One grown-up next door to p, picked with one roll (ST.interact's branch): the same answer as
  // ST.nbAdults(p)[ri(length)], without building the lists (it runs on about one talk in eight, in history too).
  // null, and no roll, when nobody grown lives next door.
  const pickBuf = new Int32Array(4096);
  ST.nbPick = (p) => {
    const T = ST.T, h = HH(p); if (!h || h.pl == null || h.pl < 0) return null;
    const l = T.L[h.pl]; if (!l) return null;
    const ls = ST.nbLots(h.pl), lim = (ST.C ? ST.C.day : T.day) - 18 * 365.25, buf = pickBuf, P0 = T.P, H0 = T.H, me = h.i;
    let n = 0;
    for (let a = -1; a < ls.length; a++) {
      const hh = a < 0 ? l.hh : T.L[ls[a]].hh;
      for (let i = 0; i < hh.length; i++) {
        const hi = hh[i]; if (hi === me) continue; const o = H0[hi]; if (!o || o.gone) continue;
        const m = o.m; for (let j = 0; j < m.length && n < buf.length; j++) { const q = P0[m[j]]; if (!q.d && !q.aw && q.b <= lim) buf[n++] = q.id; }
      }
    }
    if (!n) return null;
    return P0[buf[ST.ri(n)]];
  };
  // Do p and q live next door to each other? Either way round: the nearest six on a long street are not always mutual.
  // (Read from the lots without building the lists: the same answer as looking in ST.nbHH either way round.)
  ST.isNb = (p, q) => {
    const a = HH(p), b = HH(q); if (!a || !b || a === b || a.gone || b.gone || a.pl == null || b.pl == null || a.pl < 0 || b.pl < 0) return false;
    if (a.pl === b.pl) return true;
    return ST.nbLots(a.pl).indexOf(b.pl) >= 0 || ST.nbLots(b.pl).indexOf(a.pl) >= 0;
  };
  ST.KCHK.push((T) => {
    const K = ST.K(T), nb = K.nb; if (!nb || K.nbChk) return null;
    for (const i in nb) { const f = LIVES[T.L[i].k] ? nbOf(T, +i) : []; if (nb[i].join() !== f.join()) return 'the lots next door to lot ' + i + ' differ from a rebuild'; }
    return null;
  });

  // A new family next door: the kindest grown-up on the street may bring something over. If nobody does, the household
  // keeps h.unw (the day it came) until someone does, or for a year. Nobody rolls when nobody lives next door.
  const kindest = (L) => { let b = null; for (let n = 0; n < L.length; n++) { const q = L[n]; if (!b || q.t[TR.kind] > b.t[TR.kind] || (q.t[TR.kind] === b.t[TR.kind] && q.id < b.id)) b = q; } return b; };
  // A family new to the street: come to town, or bought or built a house here (a move across town is new to the street too).
  const NEWHOME = { arrived: 1, boughthome: 1, builthome: 1 };
  ST.welcome = (h, cause, rate) => {
    const T = ST.T, ad = ST.adults(h); if (!ad.length) return -1;
    const o = kindest(ST.nbAdults(ad[0]).filter((q) => q.hh !== h.i)); if (!o) { if (!h.unw) ST.kset(h, 'unw').unw = ST.C.day; return -1; }
    if (!ST.ch(o.t[TR.kind] / (rate || 150))) { if (!h.unw) ST.kset(h, 'unw').unw = ST.C.day; return -1; }
    const e = ST.ev('welcomed', [o.id, ad[0].id], { m: 1, c: [cause], f: 1 });
    ad.forEach((q) => ST.bump(o, q, 8, 6));
    ST.kdel(h, 'unw'); return e;
  };
  ST.hook('hh', (h) => {
    if (!h.unw) return;
    const T = ST.T;
    if (h.gone || !h.m.length || T.day - h.unw > 365) { ST.kdel(h, 'unw'); return; }
    // Later on, a neighbour may still come by: the first welcome cites the family's arrival when it is still on record.
    const ad = ST.adults(h);
    let cause = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= h.unw; i--) { const e = T.E[i]; if (NEWHOME[e.k] && e.d === h.unw && ad.some((q) => e.w.indexOf(q.id) >= 0)) { cause = e.i; break; } }
    if (cause > 0) ST.welcome(h, cause, 600);
  });
  // An old feud next door can end: when trouble comes to one side (a death in the house, a blizzard), someone kind in the
  // house next door, the one in the feud or someone living with them (families take sides, and a wife may still bring
  // supper), may bring help without being asked, and the other may take the hand held out. People who fall into feuds are
  // seldom kind themselves, so the help mostly comes from the rest of the house. The giver is the first kind grown-up of
  // that house, the one in the feud first; one roll for them, one for the answer.
  ST.feudThaw = (m, cause) => {
    const T = ST.T; if (!here(m) || !m.r) return -1;
    const ks = ST.rkeys(m);
    for (let i = 0; i < ks.length; i++) {
      const r = m.r[ks[i]]; if (!r[4]) continue;
      const n = P(+ks[i]); if (!here(n) || !ST.isNb(m, n)) continue;
      const h = HH(n); let o = ageAt(n) >= 18 && n.t[TR.kind] > 55 ? n : null;
      if (!o && h) for (let j = 0; j < h.m.length && !o; j++) { const x = P(h.m[j]); if (x !== n && here(x) && ageAt(x) >= 18 && x.t[TR.kind] > 55 && !(x.r[m.id] && x.r[m.id][4])) o = x; }
      if (!o || !ST.ch(o.t[TR.kind] / 200)) continue;
      const e = ST.ev('peaceoffer', [o.id, m.id], { m: 2, c: [cause, r[4]], f: 1, x: o !== n ? { f: n.id } : undefined });
      if (o !== n) ST.bump(m, o, 8, 5);
      if (ST.ch((m.t[TR.kind] + 50 - m.t[TR.temper]) / 150)) ST.peace(m, n, e); else ST.bump(m, n, 6, 3);
      return e;
    }
    return -1;
  };
  ST.hook('die', (p, e) => {
    const T = ST.T, h = p.hh0 != null ? T.H[p.hh0] : null; if (!h || !h.m.length) return;
    for (let i = 0; i < h.m.length; i++) { const m = P(h.m[i]); if (here(m) && ageAt(m) >= 18 && ST.feudThaw(m, e) >= 0) return; }
  });

  // ---------- the age bands (S1-A item 11, the owner's wish 11; PLAN 1.15) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // A dating pair (p.dt) with one partner 18 or over on `day` and the other under 18 today may go on only as the
  // carry-over couple: together since before the older one's 18th birthday (p.dts), born at most 730 days apart.
  // True when the pair has to end. Pure.
  const Y18 = 18 * 365.25;
  ST.carry = (p, q) => { const old = p.b <= q.b ? p : q, yo = old === p ? q : p; return !!(p.dts && p.dts < old.b + Y18 && yo.b - old.b <= 730); };
  ST.crosses18 = (p, q, day) => {
    const old = p.b <= q.b ? p : q, yo = old === p ? q : p, now = ST.C ? ST.C.day : ST.T.day;
    if (day - old.b < Y18 || now - yo.b >= Y18) return false;
    return !ST.carry(p, q);
  };
  // The pair ends quietly ('drifted'), and they stay on good terms, so they may start again once both are 18. The event
  // cites the pair's 'dating' when it is still on record, else the older one's birth (the birthday that ended it).
  ST.drift = (p, q) => {
    const T = ST.T, old = p.b <= q.b ? p : q, yo = old === p ? q : p;
    p.dt = q.dt = -1; p.dts = q.dts = 0;
    ST.bump(p, q, 10, 4);
    let c = -1;
    for (let i = T.E.length - 1, n = 0; i >= 0 && n < 4000; i--, n++) { const e = T.E[i]; if (e.k === 'dating' && !e.fo && e.w.indexOf(p.id) >= 0 && e.w.indexOf(q.id) >= 0) { c = e.i; break; } if (e.d < old.b) break; }
    const back = (x) => { for (let i = T.E.length - 1, n = 0; i >= 0 && n < 4000; i--, n++) { const e = T.E[i]; if (e.m >= 2 && e.w.indexOf(x.id) >= 0) return e.i; } return -1; };
    const cs = [c, old.bEv || -1, yo.bEv || -1]; if (!cs.some((x) => x > 0 && T.ei[x])) cs.push(back(old), back(yo));
    return ST.ev('drifted', [old.id, yo.id], { m: 1, c: cs, f: -1 });
  };

  // ---------- regulars: everyone has a usual (S1-B, R3) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // p.rt holds up to 3 habits, each [place, days, hour, since, cause, why]: days is a bit per weekday (1 << dow, Sunday
  // 0), hour the hour it starts, since the day it began, cause the event it came from (kept from pruning with X.hold),
  // why a short word for the reason it exists: 'grave' (a husband, wife or child buried), 'dog' (the walk),
  // 'jobless' (out of work and drinking), 'teen' (Friday nights), 'retired' (coffee every morning), 'reg' and 'grief'
  // (the lonely regular of sim4's regular(), widowed for 'grief'), 'putter' (kept for later stages). A habit lasts while
  // its reason holds; X.rtWhy says whether it does, and every day ends with the ones that lapsed dropped (no dice).
  // Circles (D.GROUPS) stay the group habit; the slot index below holds both.
  const RTMAX = 3, ALLDAYS = 127, WEEKDAYS = 62, Y18R = 18 * 365.25;
  // Places that are not businesses but where a habit may still go.
  const RTPUB = { cemetery: 1, park: 1, church: 1, library: 1 };
  X.rtPlaceOk = (l) => !!l && (l.biz ? !l.biz.closed : !!RTPUB[l.k]) && !l.ruin;
  X.rtHas = (p, why) => { const rt = p.rt; if (rt) for (let i = 0; i < rt.length; i++) if (rt[i][5] === why) return rt[i]; return null; };
  X.rtReg = (p) => X.rtHas(p, 'reg') || X.rtHas(p, 'grief');
  X.rtAt = (p, pl) => { const rt = p.rt; if (rt) for (let i = 0; i < rt.length; i++) if (rt[i][0] === pl) return rt[i]; return null; };
  // Every write of p.rt clears the slot index and keeps the list of who has a usual (K.rth) up to date.
  const rtDirty = (T, p) => { const K = ST.K(T); K.slot = null; K.dbv = null; if (K.rth && p) { const i = K.rth.indexOf(p.id); if (p.rt && i < 0) K.rth.push(p.id); else if (!p.rt && i >= 0) K.rth.splice(i, 1); } };
  X.setRt = (p, e) => {
    const T = ST.T; if (!p.rt) p.rt = [];
    for (let i = 0; i < p.rt.length; i++) if (p.rt[i][5] === e[5]) { p.rt.splice(i, 1); break; } // one habit per reason
    for (let i = p.rt.length - 1; i >= 0; i--) if (p.rt[i][0] === e[0]) p.rt.splice(i, 1); // and one a place: the new one takes over
    if (p.rt.length >= RTMAX) p.rt.shift();
    p.rt.push(e); X.hold(e[4]); rtDirty(T, p);
    return e;
  };
  X.dropRt = (p, i) => { const T = ST.T; if (!p.rt) return; p.rt.splice(i, 1); if (!p.rt.length) p.rt = null; rtDirty(T, p); };
  // Does the reason for a habit still hold? Pure: a buried husband or wife stops being visited weekly once remarried and
  // grief has faded (a child's grave never), the dog walk needs a dog at home, the afternoons at the bar a person still
  // out of work, Friday nights someone under 18, the morning coffee someone retired and not back at work.
  X.rtWhy = (p, e, day) => {
    const T = ST.T, w = e[5];
    if (w === 'jobless') return p.st === 'jobless';
    if (w === 'teen') return day - p.b < Y18R;
    if (w === 'dog') { const h = HH(p); return !!h && h.an.length > 0 && !!ST.walkDog(h); } // (sim15.js: one that can still manage it)
    if (w === 'retired' || w === 'putter') return p.st === 'retired' && !p.job;
    if (w === 'grave' || w === 'grief') {
      // S2-B: a child's grave is visited for good; a parent's while the grief lasts (30 or more); a husband's or wife's
      // until the one left marries again and that grief is under 30. (The lonely regular reads the whole grief.)
      const c = e[4] > 0 ? T.ei[e[4]] : null, dead = c && c.k === 'death' ? c.w[0] : -1;
      if (dead >= 0 && p.kids.indexOf(dead) >= 0) return true;
      const dep = w === 'grave' && dead >= 0 ? ST.griefFor(p, dead) : p.grief || 0;
      if (w === 'grave' && dead >= 0 && p.pa.indexOf(dead) >= 0) return dep >= 30;
      return !(p.sp >= 0 && dep < 30);
    }
    return true;
  };
  // Who has a habit: kept beside the town (never saved), built once and kept up to date by every write of p.rt (any order).
  const rtHolders = (T) => { const K = ST.K(T); if (!K.rth) { K.rth = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].rt) K.rth.push(i); } return K.rth; };
  ST.KCHK.push((T) => { const o = ST.K(T).rth; if (!o) return null; const f = []; for (let i = 0; i < T.P.length; i++) if (T.P[i].rt) f.push(i); return o.slice().sort((a, b) => a - b).join() === f.join() ? null : 'the list of people with a usual differs from a rebuild'; });
  // The end of every day (sim3.js stepDay): habits whose reason or place is gone are dropped. Someone who left town for
  // good, or died, keeps none; someone in jail keeps theirs for when they are back. No dice.
  ST.rtEnd = () => {
    const T = ST.T, ids = rtHolders(T); if (!ids.length) return;
    for (let n = ids.length - 1; n >= 0; n--) {
      const p = T.P[ids[n]]; if (!p.rt) continue;
      if (p.d || (p.aw && !p.jail)) { p.rt = null; rtDirty(T, p); continue; }
      if (p.aw) continue;
      for (let i = p.rt.length - 1; i >= 0; i--) { const e = p.rt[i]; if (!X.rtPlaceOk(T.L[e[0]]) || !X.rtWhy(p, e, T.day)) X.dropRt(p, i); }
    }
  };

  // The slot index: who is usually where, by place, hour and weekday (key place * 10000 + hour * 10 + weekday). Built
  // from everyone living's habits and the circles that meet at a public place (a circle that meets in a home follows
  // its leader's house, so it stays out). Kept for one list of the living (T.live is only ever replaced), cleared by
  // every write of p.rt, every join, drop and end of a circle (sim4.js), and when the places change.
  const slotKey = (pl, hr, dow) => pl * 10000 + hr * 10 + dow;
  const slotBuild = (T) => {
    const m = {}, add = (k, id) => { (m[k] || (m[k] = [])).push(id); };
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]], rt = p.rt; if (!rt) continue;
      for (let j = 0; j < rt.length; j++) { const e = rt[j]; for (let d = 0; d < 7; d++) if (e[1] & (1 << d)) add(slotKey(e[0], e[2], d), p.id); }
    }
    for (let i = 0; i < (T.G || []).length; i++) {
      const g = T.G[i], gd = D.GROUPS[g.k]; if (g.gone || !gd || gd.home) continue;
      const pl = X.gplace(g); if (pl < 0) continue;
      for (let d = 0; d < gd.dow.length; d++) { const k = slotKey(pl, gd.hr, gd.dow[d]); for (let j = 0; j < g.m.length; j++) add(k, g.m[j]); }
    }
    return m;
  };
  ST.slots = (T) => { T = T || ST.T; const K = ST.K(T); if (!K.slot || K.slot.live !== T.live) K.slot = { live: T.live, m: slotBuild(T) }; return K.slot.m; };
  ST.KCHK.push((T) => { const s = ST.K(T).slot; if (!s || s.live !== T.live) return null; return JSON.stringify(s.m) === JSON.stringify(slotBuild(T)) ? null : 'the slot index (who is usually where) differs from a rebuild'; });
  // Every slot key of a person on a weekday (dow) or on any day (dow null).
  const slotKeys = (p, dow) => {
    const T = ST.T, out = [];
    if (p.rt) for (let j = 0; j < p.rt.length; j++) { const e = p.rt[j]; for (let d = 0; d < 7; d++) if ((e[1] & (1 << d)) && (dow == null || d === dow)) out.push(slotKey(e[0], e[2], d)); }
    if (p.g && T.G) for (let j = 0; j < p.g.length; j++) {
      const g = T.G[p.g[j]], gd = g && D.GROUPS[g.k]; if (!g || g.gone || !gd || gd.home) continue;
      const pl = X.gplace(g); if (pl < 0) continue;
      for (let d = 0; d < gd.dow.length; d++) if (dow == null || gd.dow[d] === dow) out.push(slotKey(pl, gd.hr, gd.dow[d]));
    }
    return out;
  };
  // One of the people p usually sees on this weekday (ST.interact's branch), with one roll; null and no roll when none.
  // ST.slotHit: the slot key (place, hour, weekday) of the last pick, for the place and hour of the talk (S1-C).
  const mateBuf = [], keyBuf = [];
  ST.slotPick = (p, dow) => {
    const T = ST.T; if (!p.rt && !(p.g && p.g.length)) return null;
    const K = ST.K(T), S = K.slot && K.slot.live === T.live ? K.slot : null;
    let ks;
    if (S) { const pk = S.pk || (S.pk = []); let a = pk[p.id]; if (!a) a = pk[p.id] = [null, null, null, null, null, null, null]; ks = a[dow] || (a[dow] = slotKeys(p, dow)); } else ks = slotKeys(p, dow);
    if (!ks.length) return null;
    const m = ST.slots(T), buf = mateBuf; buf.length = 0;
    const kb = keyBuf; kb.length = 0;
    for (let i = 0; i < ks.length; i++) { const ids = m[ks[i]]; if (ids) for (let j = 0; j < ids.length; j++) { const q = T.P[ids[j]]; if (q !== p && here(q) && !q.out) { buf.push(q); kb.push(ks[i]); } } }
    if (!buf.length) return null;
    const n = ST.ri(buf.length), q = buf[n]; ST.slotHit = kb[n]; buf.length = 0; kb.length = 0; return q;
  };
  // The others who share a slot key with p (here), in slot order. key: one key, or all of p's.
  ST.slotMates = (p, key) => {
    const T = ST.T, m = ST.slots(T), ks = key != null ? [key] : slotKeys(p, null), out = [], seen = {};
    for (let i = 0; i < ks.length; i++) { const ids = m[ks[i]]; if (ids) for (let j = 0; j < ids.length; j++) { const q = T.P[ids[j]]; if (q !== p && here(q) && !seen[q.id]) { seen[q.id] = 1; out.push(q); } } }
    return out;
  };
  // Do p and q usually turn up at the same place and hour (a habit or a circle)?
  ST.slotMate = (p, q) => { const a = slotKeys(p, null); if (!a.length) return false; const b = slotKeys(q, null); for (let i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) return true; return false; };
  ST.slotKey = slotKey;
  // The first weekday of a habit (for its slot key when any day will do).
  const firstDow = (e) => { for (let d = 0; d < 7; d++) if (e[1] & (1 << d)) return d; return 0; };
  X.rtKey = (e) => slotKey(e[0], e[2], firstDow(e));

  // The latest event on record a person remembers, or their birth: what a habit cites when nothing nearer is on record.
  const lastKept = (p, kinds) => {
    const T = ST.T;
    if (p.mem) for (let i = p.mem.length - 1; i >= 0; i--) { const e = T.ei[p.mem[i][0]]; if (e && (!kinds || kinds[e.k])) return e.i; }
    if (kinds) return -1;
    return p.bEv && T.ei[p.bEv] ? p.bEv : -1;
  };
  const openLot = (k) => { const L = ST.T.L; for (let i = 0; i < L.length; i++) { const x = L[i]; if (x.k === k && !x.bo && !(x.biz && x.biz.closed) && !x.ruin) return x; } return null; };
  // A new habit, with its 'usual' event: "{0} has started going to {p} {when}." (town; m 1, not kept).
  const MOVEIN = { arrived: 1, movedin: 1, boughthome: 1, builthome: 1, wedding: 1, returned: 1 }, RETIRED = { retired: 1 };
  // The people p is in a feud with, here in town (ids, smallest first; most people have none).
  const feudBuf = [];
  const feudsOf = (p) => { const T = ST.T, out = feudBuf, ks = ST.feuds(p); out.length = 0; for (let i = 0; i < ks.length; i++) { const q = T.P[+ks[i]]; if (q && here(q)) out.push(q); } return out; };
  // Does q usually turn up at this place and hour on one of these weekdays (a habit, or a circle meeting there)? The same
  // answer as looking for q in the slot index under those keys, without building it.
  const usuallyAt = (q, pl, days, hour) => {
    const T = ST.T, rt = q.rt;
    if (rt) for (let i = 0; i < rt.length; i++) if (rt[i][0] === pl && rt[i][2] === hour && (rt[i][1] & days)) return true;
    if (q.g) for (let i = 0; i < q.g.length; i++) {
      const g = T.G[q.g[i]], gd = g && D.GROUPS[g.k]; if (!g || g.gone || !gd || gd.home || gd.hr !== hour || X.gplace(g) !== pl) continue;
      for (let d = 0; d < gd.dow.length; d++) if (days & (1 << gd.dow[d])) return true;
    }
    return false;
  };
  // Someone p is in a feud with who already turns up at this place and hour on one of these weekdays.
  const feudSlot = (p, pl, days, hour) => {
    const fs = feudsOf(p);
    for (let i = 0; i < fs.length; i++) if (usuallyAt(fs[i], pl, days, hour)) { fs.length = 0; return true; }
    fs.length = 0; return false;
  };
  X.feudSlot = feudSlot; // regular() in sim4.js asks it too

  // Why the dog walk began: the dog's coming home when it is on record, else the day the walker (or the grown-ups of the
  // house) moved in or married into it, else the walker's own birth in that house.
  const dogCause = (p, h, pet) => {
    const T = ST.T; if (pet.ev > 0 && T.ei[pet.ev]) return pet.ev;
    let c = lastKept(p, MOVEIN); if (c > 0) return c;
    const ad = ST.adults(h); for (let i = 0; i < ad.length; i++) if (ad[i] !== p) { c = lastKept(ad[i], MOVEIN); if (c > 0) return c; }
    return p.bEv && T.ei[p.bEv] ? p.bEv : -1;
  };
  // A new habit begins with a cause on record, never at a place p already goes to, and never in the seat of someone p is
  // in a feud with (who moved seats once does not come back to the same stool; the dog walk goes out in the morning).
  // Returns the 'usual' event, or -1 when it does not begin.
  const startRt = (p, l, days, hour, cause, why, of) => {
    const T = ST.T;
    if (!(cause > 0 && T.ei[cause]) || X.rtAt(p, l.i)) return -1;
    if (feudSlot(p, l.i, days, hour)) { const alt = hour === 6 ? 19 : 6; if (why !== 'dog' || feudSlot(p, l.i, days, alt) || !ST.walkOk(p, alt)) return -1; hour = alt; }
    const e = ST.ev('usual', [p.id], { m: 1, p: l.i, h: hour, c: [cause], x: Object.assign({ w: why, dm: days }, of != null ? { of: of } : null) });
    X.setRt(p, [l.i, days, hour, ST.C.day, cause > 0 && T.ei[cause] ? cause : -1, why]);
    return e;
  };
  X.startRt = startRt; // the retiree's mornings at the diner (S4-C, sim8.js)
  // The month's look at each household (the hh hook): habits begin. In the town's past only in its last five years
  // (the habits of long ago would all have ended); always in play. Gate, then roll.
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C;
    if (ST.coarse && T.day < T.start - 1826) return;
    // The dog's walk (S13-C, D46): one walker a house, whoever the dog likes best, at the hour that suits them (ST.walkOf,
    // sim15.js). It changes hands with the favorite, and its hour with the walker's work.
    if (h.an.length) walkSet(h);
    for (let n = 0; n < h.m.length; n++) {
      const p = T.P[h.m[n]]; if (!here(p) || p.low || p.out || p.ill) continue;
      const a = ageAt(p, C.day);
      // A feud on the same stool: the one with less nerve finds somewhere else to sit.
      if (p.rt) { movedSeats(p); if (p.rt && p.rt.length >= RTMAX) continue; }
      // 1. A husband, wife or child buried in the last five years: Sunday after church at the grave.
      if (a >= 18 && !X.rtHas(p, 'grave')) {
        // (S2-B: and a mother or father they still grieve, from p.gl.)
        let dead = null; const cand = p.kids.concat(p.wid != null ? [p.wid] : []); if (p.gl) for (let i = 0; i < p.gl.length; i++) if (p.pa.indexOf(p.gl[i][0]) >= 0 && p.gl[i][1] >= 60) cand.push(p.gl[i][0]);
        for (let i = 0; i < cand.length; i++) { const o = cand[i] >= 0 ? T.P[cand[i]] : null; if (o && o.d && o.bur && !o.aw && C.day - o.d < 1826 && o.dEv && T.ei[o.dEv] && (!dead || o.d > dead.d)) dead = o; }
        if (dead) { const cem = openLot('cemetery'); if (cem && ST.ch(0.1 + p.t[TR.faith] / 500)) { if (startRt(p, cem, 1, 12, dead.dEv, 'grave', dead.id) >= 0) continue; } }
      }
      // 2. (A dog at home: above.)
      // 3. Out of work and drinking: the bar at three on weekdays.
      if (p.st === 'jobless' && p.drink >= 1 && a >= 21 && !X.rtHas(p, 'jobless')) {
        const bar = openLot('bar'), c = p.why.jobless != null && T.ei[p.why.jobless] ? p.why.jobless : -1;
        if (bar && c > 0 && ST.ch(0.3)) { if (startRt(p, bar, WEEKDAYS, 15, c, 'jobless') >= 0) continue; }
      }
      // 4. Teens: Friday night at the pizza place (with none in town, the bowling alley, else the park).
      if (a >= 14 && a < 18 && !X.rtHas(p, 'teen')) {
        const pz = openLot('pizza') || openLot('alley') || openLot('park');
        if (pz && ST.ch(0.02 + p.t[TR.soc] / 1000)) { if (startRt(p, pz, 32, 19, p.bEv || -1, 'teen') >= 0) continue; }
      }
      // 5. Retired and not in the coffee crowd: the diner or the cafe every weekday morning, where friends already go.
      if (p.st === 'retired' && !p.job && p.t[TR.soc] > 40 && !X.rtHas(p, 'retired') && !X.rtReg(p) && !inCoffee(p)) {
        if (ST.ch(p.t[TR.soc] / 600)) {
          const din = openLot('diner'), caf = openLot('cafe');
          let l = din && caf ? null : din || caf;
          if (!l && din) { const f = (pl) => { let n2 = 0; for (const k in p.r) { if (p.r[k][0] > 40) { const o = T.P[+k]; if (here(o) && o.rt && o.rt.some((x) => x[0] === pl)) n2++; } } return n2; }; const fd = f(din.i), fc = f(caf.i); l = fd > fc ? din : fc > fd ? caf : p.t[TR.soc] > 55 ? din : caf; }
          if (l && startRt(p, l, WEEKDAYS, 7, lastKept(p, RETIRED), 'retired') >= 0) continue;
        }
      }
    }
  });
  const walkSet = (h) => {
    const T = ST.T, a = ST.walkDog(h), w = a ? ST.walkOf(a) : null; let cur = null;
    for (let n = 0; n < h.m.length; n++) { const q = T.P[h.m[n]]; if (q.rt) for (let i = q.rt.length - 1; i >= 0; i--) if (q.rt[i][5] === 'dog') { if (cur || !w || w.w !== q.id) X.dropRt(q, i); else cur = q.rt[i]; } }
    if (!w) return; const p = T.P[w.w];
    if (cur) { if (cur[2] !== w.h && !feudSlot(p, cur[0], cur[1], w.h)) X.setRt(p, [cur[0], cur[1], w.h, cur[3], cur[4], 'dog']); return; }
    if (p.low || p.out || p.ill || (p.rt && p.rt.length >= RTMAX) || (!ST.coarse && ST.hol(ST.C.day))) return; // (and not on a holiday, when they are at somebody's table)
    const park = openLot('park'); if (park && ST.ch(0.3)) startRt(p, park, ALLDAYS, w.h, dogCause(p, h, a), 'dog');
  };
  const inCoffee = (p) => { const T = ST.T; if (!p.g) return false; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && g.k === 'coffee') return true; } return false; };
  // 6. Two people in a feud with the same usual: the one with less nerve (the higher id on a tie) moves seats.
  const movedSeats = (p) => {
    const fs = feudsOf(p); if (!fs.length) return;
    const qs = fs.slice(); fs.length = 0;
    for (let i = p.rt.length - 1; i >= 0; i--) {
      const e = p.rt[i], days = 1 << firstDow(e);
      for (let j = 0; j < qs.length; j++) {
        const q = qs[j]; if (!usuallyAt(q, e[0], days, e[2])) continue;
        if (p.t[TR.nerve] > q.t[TR.nerve] || (p.t[TR.nerve] === q.t[TR.nerve] && p.id < q.id)) continue;
        ST.ev('movedseats', [p.id, q.id], { m: 1, p: e[0], h: e[2], c: [p.r[q.id][4]] });
        X.dropRt(p, i); break;
      }
      if (!p.rt) return;
    }
  };

  // A place closes (ST.closeBiz, after the 'closed' event): its regulars, and the circles left with nowhere open to
  // meet, scatter. One 'scattered' event names them (the first 12); then each, in id order, rolls once: half find the
  // same kind of place elsewhere, three in ten stay home (lonelier), and the drinkers among the rest take to the bar.
  const ALT = { diner: 'cafe', cafe: 'diner' };
  ST.scatter = (pl, closed) => {
    const T = ST.T, C = ST.C, who = {}, from = {};
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (!p.rt) continue; for (let j = 0; j < p.rt.length; j++) if (p.rt[j][0] === pl.i) { who[p.id] = 1; from[p.id] = p.rt[j]; } }
    for (let i = 0; i < (T.G || []).length; i++) {
      const g = T.G[i], gd = D.GROUPS[g.k]; if (g.gone || !gd || gd.home || gd.pl.indexOf(pl.k) < 0 || X.gplace(g) >= 0) continue;
      for (let j = 0; j < g.m.length; j++) { const p = T.P[g.m[j]]; if (here(p) && !who[p.id]) { who[p.id] = 1; from[p.id] = [pl.i, gd.dow.reduce((s, d) => s | (1 << d), 0), gd.hr, C.day, -1, 'reg']; } }
    }
    const ids = Object.keys(who).map(Number).sort((x, y) => x - y); if (!ids.length) return -1;
    const sc = ST.ev('scattered', ids.slice(0, 12), { m: 2, p: pl.i, c: [closed], x: { n: ids.length } });
    for (let i = 0; i < ids.length; i++) {
      const p = T.P[ids[i]], old = from[p.id];
      if (p.rt) for (let j = p.rt.length - 1; j >= 0; j--) if (p.rt[j][0] === pl.i) X.dropRt(p, j);
      const r = ST.rnd();
      let to = null;
      if (r < 0.5) to = openLot(pl.k) || (ALT[pl.k] ? openLot(ALT[pl.k]) : null);
      else if (r >= 0.8 && p.drink >= 1 && pl.k !== 'bar' && ageAt(p) >= 21) { const bar = openLot('bar'); if (bar) { X.setRt(p, [bar.i, ALLDAYS, 18, C.day, sc, old[5] === 'teen' ? 'teen' : 'reg']); continue; } }
      if (to && to.i !== pl.i) X.setRt(p, [to.i, old[1], old[2], C.day, sc, old[5]]);
      else p.n[2] = Math.max(0, p.n[2] - 15);
    }
    return sc;
  };
  // A death: the others who shared a usual or a circle with them notice the empty seat (play only), and the dead keep
  // no habits.
  ST.hook('die', (p, e) => {
    const T = ST.T;
    if (!ST.coarse && (p.rt || (p.g && p.g.length))) {
      const ks = slotKeys(p, null), m = ST.slots(T);
      for (let i = 0; i < ks.length; i++) {
        const ids = m[ks[i]]; if (!ids) continue;
        const mates = []; for (let j = 0; j < ids.length && mates.length < 8; j++) { const q = T.P[ids[j]]; if (q !== p && here(q) && mates.indexOf(q.id) < 0) mates.push(q.id); }
        if (mates.length) { ST.ev('emptyseat', [p.id].concat(mates), { m: 1, p: Math.floor(ks[i] / 10000), c: [e] }); break; }
      }
    }
    if (p.rt) { p.rt = null; rtDirty(T, p); }
  });
  // Where a habit puts someone at this hour, if it does. A habit pauses while they are ill, in a low stretch or away;
  // at work, at work wins. Grave visits and the dog walk take an hour; the rest two, on most days.
  const RTACT = { grave: 'visiting the grave', dog: 'walking the dog', jobless: 'drinking early', teen: 'hanging around with friends', retired: 'having morning coffee', putter: 'puttering around' };
  const RTLEN = { grave: 1, dog: 1, putter: 3 }; // (puttering: the diner from nine till noon, S4-C)
  const usualAt = ST.usualAt = (p, c, day, hour, wk) => {
    const T = ST.T, rt = p.rt; if (!rt || p.low || p.ill || p.aw || p.d) return null;
    for (let i = 0; i < rt.length; i++) {
      const e = rt[i], w = e[5]; if (!(e[1] & (1 << c.dow)) || hour < e[2] || hour >= e[2] + (RTLEN[w] || 2)) continue;
      const l = T.L[e[0]]; if (!X.rtPlaceOk(l) || !X.rtWhy(p, e, day)) continue;
      if (p.ps > 0 && day >= p.ps && day < p.ps + 7 && ST.SERVES[l.k]) continue; // (no pocket money left: not this week, S20-A, D11)
      if (l.k === 'park' && p.mem && ST.fearOf(p, 'water')) continue; // afraid of the water since the flood: not down by the creek (D14)
      if (w === 'dog' && T.lan && T.lan.length && ST.dogOut(T, p.hh, day)) continue; // (it is out somewhere, S18-B)
      if (w === 'teen' && (c.m === 8 || c.m === 9) && !T.flags.schoolClosed) continue; // football Fridays: at the game
      if (p.job && ST.jobBusy(T, p, c.dow, hour)) continue; // at work (a shift at the mill: S4-B)
      if (!wk && hour >= 9 && hour < 16 && T.seat && T.seat.com === p.id) continue; // (the county commissioner is at the courthouse)
      if (!wk && p.st === 'commute' && hour >= 6 && hour < 18) continue;
      if ((!RTLEN[w] || w === 'putter') && ST.hash(p.id, day, 78) >= 0.85) continue; // (a retiree's morning at the diner too, S4-C)
      const act = w === 'reg' || w === 'grief' ? (l.k === 'bar' ? 'on the same stool as always' : 'on the usual stool at the counter') : RTACT[w] || 'out';
      return { pl: l.i, act: act, rt: 1 };
    }
    return null;
  };
  // Everyone with no habit and no circle has a spot for their free time, the same all month: a place that fits them
  // (no bar for a sober churchgoer, no church for someone who never goes). Display reads it through ST.whereIs.
  const SPOTK = ['diner', 'cafe', 'park', 'library', 'alley', 'grocery', 'hardware', 'bar', 'church'];
  const SPOTACT = { diner: 'having coffee', cafe: 'having coffee', park: 'at the park', library: 'at the library', alley: 'bowling', grocery: 'shopping', hardware: 'at the hardware store', bar: 'having a beer', church: 'sitting quietly at church' };
  const SPOTOPEN = { library: [9, 18], hardware: [8, 18], park: [6, 21], church: [8, 20] };
  ST.spotOf = (p, day, c, find) => {
    const T = ST.T, ok = [];
    for (let i = 0; i < SPOTK.length; i++) {
      const k = SPOTK[i];
      // Deep grief (over 150) makes even a sober churchgoer's spot the bar some months (S2-B, R11); fear of the water keeps
      // someone from the park on Creek Rd (D14).
      if (k === 'bar' && (p.drink === 0 && p.t[TR.faith] > 60 && !(p.grief > 150 && ST.griefMax(p) > 150) && !(T.tone && T.tone.g > 40) || ageAt(p, day) < 21)) continue;
      if (k === 'park' && p.mem && ST.fearOf(p, 'water')) continue;
      if (k === 'church' && p.t[TR.faith] < 40) continue;
      const pl = find(k); if (pl >= 0) ok.push(pl);
    }
    if (!ok.length) return -1;
    return ok[Math.floor(ST.hashK(T.seed, p.id, 'spot', c.y * 12 + c.m) * ok.length)];
  };
  ST.spotAct = (l, hour) => { const o = OPEN[l.k] || SPOTOPEN[l.k] || [8, 17]; return hour >= o[0] && hour < o[1] ? SPOTACT[l.k] || 'out' : null; };

  // ---------- the real years (R67) ----------
  // ST.WY(year): the row of D.ERA for that year. Numbers between two anchor rows are drawn on a straight line; before a
  // column's first row it takes that row, after its last row it holds it, except prices, which keep rising 2.5% a year.
  // Pure (no dice, nothing saved), kept per whole year. Nested words: WY.shame.divorce; WY.tech.tv and WY.tv are the same.
  const WYM = {};
  const COLS = (() => { const c = {}; D.ERA.forEach(([, r]) => { for (const k in r) if (typeof r[k] === 'number') (c[k] = c[k] || []).push(r); }); return c; })();
  const lerp = (k, y) => {
    const rows = D.ERA.filter(([, r]) => typeof r[k] === 'number');
    if (y <= rows[0][0]) return rows[0][1][k];
    const last = rows[rows.length - 1];
    if (y >= last[0]) return k === 'px' ? last[1][k] * Math.pow(1.025, y - last[0]) : last[1][k];
    for (let i = 1; i < rows.length; i++) if (y <= rows[i][0]) { const [y0, a] = rows[i - 1], [y1, b] = rows[i]; return a[k] + (b[k] - a[k]) * (y - y0) / (y1 - y0); }
    return last[1][k];
  };
  const TECH = ['tv', 'cable', 'pc', 'net', 'cell', 'smart', 'party'], RETAIL = ['bigbox', 'chain', 'online'];
  let wyY = NaN, wyW = null;
  ST.WY = (y) => {
    if (y === wyY) return wyW;
    const w = wyOf(y); wyY = y; wyW = w; return w;
  };
  const wyOf = (y) => {
    y = Math.floor(y);
    if (WYM[y]) return WYM[y];
    const w = { y: y, shame: {}, tech: {}, retail: {} };
    for (const k in COLS) { const v = Math.round(lerp(k, y) * 10000) / 10000; if (k.indexOf('shame.') === 0) w.shame[k.slice(6)] = v; else w[k] = v; }
    TECH.forEach((k) => { w.tech[k] = w[k]; }); RETAIL.forEach((k) => { w.retail[k] = w[k]; });
    const pl = D.ERA.find(([yy, r]) => yy === y && r.plague); w.plague = pl ? pl[1].plague : null;
    w.days = D.WORLDDAYS.filter((d) => d[0] === y);
    return (WYM[y] = w);
  };
  // NEVER CALLED BY THE SIMULATION: tests/tune.js scales a year curve of D.ERA in its own process and forgets the years.
  ST.WYreset = () => { wyY = NaN; for (const y in WYM) delete WYM[y]; };

  // Did prices (or the pump price) go up by more than 4% on the year before? People only grumble when they did (I38).
  ST.pricesUp = (y) => ST.WY(y).px / ST.WY(y - 1).px > 1.04;
  ST.gasUp = (y) => (ST.WY(y).px * ST.WY(y).gas) / (ST.WY(y - 1).px * ST.WY(y - 1).gas) > 1.04;

  // ---------- dollars that age (R46, display) ----------
  // The simulation counts in 1990 dollars. ST.cash(n, day) shows n as the dollars of that day's year: "$2,970" for 10,000
  // in 1970. Rounded so it reads like a person would say it: under $10 to the cent, under $100 to the dollar, under
  // $10,000 to ten dollars, above that to a hundred. cents: always show cents (petrol). day left out: the town's today.
  const commas = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  ST.cash = (n, day, cents) => {
    const T = ST.T, d = day != null ? day : T ? T.day : 0, v = (+n || 0) * ST.WY(ST.year(d)).px, a = Math.abs(v), neg = v < 0 && a >= 0.005;
    let s;
    if (a < 10 || cents) s = commas(a.toFixed(2).replace(/\.\d+$/, '')) + '.' + a.toFixed(2).split('.')[1];
    else if (a < 100) s = String(Math.round(a));
    else if (a < 10000) s = commas(String(Math.round(a / 10) * 10));
    else s = commas(String(Math.round(a / 100) * 100));
    return (neg ? '−$' : '$') + s;
  };
  // A small price the way people say it: "18 cents", "a dime", "a quarter", or dollars.
  ST.cents = (n, day) => {
    const T = ST.T, d = day != null ? day : T ? T.day : 0, c = Math.round((+n || 0) * ST.WY(ST.year(d)).px * 100);
    if (c >= 100) return ST.cash(n, d);
    return { 5: 'a nickel', 10: 'a dime', 25: 'a quarter', 50: 'half a dollar' }[c] || (c <= 1 ? 'a penny' : c + ' cents');
  };

  // ---------- where wrecks happen (I3) ----------
  // A wreck's spot by its key (old wrecks stored the words 'Main and Church', or nothing: both read as that corner),
  // and the same with the little word in front: "at Main and Church", "on the creek bridge". Pure.
  const ONSPOT = { creek: 1, route9: 1, pit: 1, mill: 1 };
  ST.spot = (key) => D.SPOTS.find((s) => s[1] === key || s[0] === key) || D.SPOTS.find((s) => s[1] === 'main');
  ST.spotName = (key) => ST.spot(key)[0];
  ST.spotAt = (key) => { const s = ST.spot(key); return (ONSPOT[s[1]] ? 'on ' : 'at ') + s[0]; };

  // ---------- the census every ten years (S1.2-A, Y2) ----------
  // On April 1 of every year ending in 0 the town counts itself, and once more on the day it is founded (f: 1, the first
  // year of its story). A row: { y, f, n, hh, age, kinds, ms, born, work, sav, church, drink, smoke }:
  //   n people living here, hh homes with someone living in them, age 36 counts (18 five-year bands 0-4 ... 85+, men then
  //   women), kinds { couple, alone, single, three, other } (one of each per home: three generations under one roof first,
  //   then a married or living-together pair, then one grown-up with children under 18), ms { married, widowed, divorced,
  //   never } of the grown-ups (18 and over), born how many were born here, work { mill, shops, farm, town, commute, none }
  //   (town: the school, town hall, church, clinic, police, bank and library; none: grown-ups with no job), sav the middle
  //   home's savings in that year's dollars (rounded to 100), church grown-ups who go to church on Sundays (the faithful, as ST.whereIs sends them) or have it as a usual, drink grown-ups who
  //   drink hard (p.drink >= 2), smoke grown-ups who smoke (S16-C; -1 on a row counted before it).
  // X.census only counts: no dice, no events, no writes; the day hook is the only writer, into T.cen. Rows made for an old
  // save by the T.v 6 step (sim4.js) carry part: 1 (only n and age) or none: 1 (no count could be kept).
  const CJOB = { mill: 'mill', farm: 'farm' };
  X.census = (T, y, f) => {
    const day = T.day, age = new Array(36).fill(0), kinds = { couple: 0, alone: 0, single: 0, three: 0, other: 0 }, ms = { married: 0, widowed: 0, divorced: 0, never: 0 };
    const work = { mill: 0, shops: 0, farm: 0, town: 0, commute: 0, none: 0 }, homes = [], seen = {};
    let born = 0, church = 0, drink = 0, smoke = 0, asked = 0;
    const L = T.live, hasChurch = T.L.some((l) => l.k === 'church' && !(l.biz && l.biz.closed));
    for (let i = 0; i < L.length; i++) {
      const p = T.P[L[i]], a = (day - p.b) / 365.25, band = Math.min(17, Math.max(0, Math.floor(a / 5)));
      age[(p.sex === 'f' ? 18 : 0) + band]++;
      if (p.nat) born++;
      if (p.hh >= 0 && !seen[p.hh]) { seen[p.hh] = 1; homes.push(p.hh); }
      const l = p.job ? T.L[p.job.pl] : null;
      if (p.st === 'commute') work.commute++;
      else if (l) work[CJOB[l.k] || (l.biz && l.biz.pub ? 'town' : 'shops')]++;
      else if (a >= 18) work.none++;
      if (a < 18) continue;
      if (p.sp >= 0) ms.married++; else if (p.wid != null) ms.widowed++; else if (p.ex && p.ex.length) ms.divorced++; else ms.never++;
      if (hasChurch && ST.goes(T, p, day, 52) >= 0) church++;
      else if (p.rt) for (let j = 0; j < p.rt.length; j++) { const q = T.L[p.rt[j][0]]; if (q && q.k === 'church') { church++; break; } }
      if (p.drink >= 2) drink++; if (p.hab != null) { asked++; if (ST.smokes(p)) smoke++; }
    }
    const savs = [];
    for (let i = 0; i < homes.length; i++) {
      const h = T.H[homes[i]], m = [];
      for (let j = 0; j < h.m.length; j++) { const p = T.P[h.m[j]]; if (here(p)) m.push(p); }
      if (!m.length) continue;
      savs.push(h.sav || 0);
      if (m.length === 1) { kinds.alone++; continue; }
      const ids = {}; m.forEach((p) => { ids[p.id] = 1; });
      let three = false, pair = false, grown = 0, kids = 0;
      for (let j = 0; j < m.length; j++) {
        const p = m[j], a = (day - p.b) / 365.25;
        if (a >= 18) grown++; else kids++;
        if ((p.sp >= 0 && ids[p.sp]) || (p.dt >= 0 && ids[p.dt])) pair = true;
        for (let k = 0; k < 2 && !three; k++) { const q = p.pa[k] >= 0 ? T.P[p.pa[k]] : null; if (q && ((q.pa[0] >= 0 && ids[q.pa[0]]) || (q.pa[1] >= 0 && ids[q.pa[1]]))) three = true; }
      }
      kinds[three ? 'three' : pair ? 'couple' : grown === 1 && kids ? 'single' : 'other']++;
    }
    savs.sort((a, b) => a - b);
    const mid = savs.length ? (savs.length % 2 ? savs[(savs.length - 1) / 2] : (savs[savs.length / 2 - 1] + savs[savs.length / 2]) / 2) : 0;
    const sav = Math.round(mid * ST.WY(y).px / 100) * 100; // a count of money, not money: it moves nothing
    const row = { y: y, f: 1, o: [], n: L.length, hh: savs.length, age: age, kinds: kinds, ms: ms, born: born, work: work, sav: sav, church: church, drink: drink, smoke: asked ? smoke : -1 };
    if (!f) delete row.f;
    return row;
  };
  // April 1 of a year ending in 0 (one date test on every other day, in the past too). A town founded on such a day has
  // its founding count already, and the day's count is not made twice. Called by ST.stepDay as the day begins, before
  // anything happens that day (S1.2 review: a death or a baby earlier the same day made the count hard to check).
  ST.cenCount = (C) => {
    if (C.d !== 1 || C.m !== 3 || C.y % 10 !== 0) return;
    const T = ST.T, cen = T.cen || (T.cen = []), last = cen[cen.length - 1];
    if (last && last.y === C.y) return;
    cen.push(X.census(T, C.y));
  };
  // Who lived here on a day, from the dates every person keeps (born, arrived, died, moved away): the T.v 6 step's
  // rebuilt counts, and the check that a full count matches (laws.js census-n, tests/real.js). A person who left and came
  // back, or who was in jail, keeps only the latest dates, so the count can only be close for them (they are listed apart).
  // The count is made as the day begins, before anything that day: a baby born, a newcomer arriving, a death or a
  // leaving on April 1 itself goes into the next count. The founding count (f) is made once the founders have arrived.
  // (The founding count also takes a founding family's baby born that very day: night issue #32.)
  ST.livedOn = (T, day, p, f) => (f ? p.b <= day : p.b < day) && (f ? (p.arr || p.b) <= day : (p.arr || p.b) < day) && !(p.d && p.d < day) && !(p.aw && p.aw < day);
  ST.unsure = (p) => !!(p.back || p.jail);
  // An absence ends (back home, out of jail): a full count made while they were away keeps their id in its list o, so
  // the count can be checked exactly later (laws.js census-n), though the person keeps only their latest dates. Only
  // counts; no dice. Called just before p.aw is cleared.
  ST.cenAway = (p) => {
    const T = ST.T, from = p.aw; if (!from || !T.cen) return;
    for (let i = 0; i < T.cen.length; i++) { const r = T.cen[i]; if (!r.o) continue; const d = ST.dnum(r.y, 3, 1); if (d > from && d <= ST.C.day && r.o.indexOf(p.id) < 0) r.o.push(p.id); }
  };

  // ---------- a town's fingerprint (S0.5-B, Y81 and Y82) ----------
  // NEVER CALLED BY THE SIMULATION. Pure: no dice, no clock. The phone's tools (tools.js), the twin check (first.js,
  // many.js) and tests/bottle.js use them to tell whether the phone and the computer made the very same town. The
  // phone's browser has no MD5, so: FNV-1a over the string's UTF-16 code units, twice with two different starting
  // values, as two 32-bit halves: 16 hex characters. The same answer in node and in any browser.
  ST.fp = (str) => {
    const s = String(str);
    let a = 0x811c9dc5, b = 0x050c5d1f;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x01000193) ^ (b >>> 15); }
    const hx = (n) => ('0000000' + (n >>> 0).toString(16)).slice(-8);
    return hx(a) + hx(b);
  };
  // What the player sets, which the hash leaves out: the save's real time, the clock's minute, the town's name, who heard
  // what at the diner, who and what you follow (people, stories, animals, T.fa, S13-B, and shops, T.fp, S14-C: nothing reads those two), your pins and notes. Following changes which small events are kept
  // (since S1-0 never the dice or anyone's life) and renaming changes words (the name is on the school and the mill),
  // so the phone keeps them in a journal instead (tools.js) and tests/bottle.js plays them back on their days.
  ST.PLAYERKEYS = ['app', 'min', 'name', 'heard', 'follow', 'pins', 'notes', 'watch', 'fa', 'fp'];
  // The fingerprint of a town's light save without those keys. The same as parsing ST.packLight(), deleting them and
  // writing it out again, but without a second copy: the keys are blanked for a moment (JSON leaves undefined out) and
  // put back, never deleted, so the town's own key order, and so every later save, stays the same.
  ST.fpTown = (T) => {
    const real = ST.T, t = T || real, kept = [];
    ST.T = t;
    try {
      ST.PLAYERKEYS.forEach((k) => { if (Object.prototype.hasOwnProperty.call(t, k)) { kept.push([k, t[k]]); t[k] = undefined; } });
      return ST.fp((ST.packLight || ST.pack)());
    } finally { kept.forEach((x) => { t[x[0]] = x[1]; }); ST.T = real; }
  };

  // S0.6 (Y75): every repair X.tidy makes to an old town as it opens is reported here, with the person or town fields it
  // may change (tests/museum.js reads them from S0.7). Nothing in the simulation reads it: it only keeps the names (at most
  // 50) in ST.repairsWaiting, outside the town, until tools.js (loaded after app.js has opened the town) takes them and
  // replaces it, counting each repair in the tester's storage. It reads no dice and writes nothing in the town.
  ST.noteRepair = ST.noteRepair || ((name, fields) => { const q = ST.repairsWaiting || (ST.repairsWaiting = []); if (q.length < 50) q.push([name, fields]); });

  (ST.simLoaded = ST.simLoaded || {}).sim5 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
