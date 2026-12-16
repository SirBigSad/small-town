// Small Town: where and when. The plumbing every realism stage uses: caches kept beside the town (never saved), the hook
// lists the later layers hang their work on, short absences, causes kept from pruning, and where everyone is at any hour.
// Loaded after sim4.js and before view.js (see the script order in CLAUDE.md). No screen code here.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X;
  const P = (id) => ST.T.P[id], here = ST.here, HH = ST.HH;
  const ageAt = (p, day) => ST.age(p, day != null ? day : ST.T.day);

  // ---------- caches beside the town (PLAN 1.4) ----------
  // ST.K(T) is a plain object kept for one town in memory and never saved (TIME.peek's copy gets its own, empty).
  // The one law: whatever the simulation reads from it must equal a fresh rebuild from saved state at that moment.
  // So every write it is built from clears it, or it carries a stamp it checks (the day, or the place counter lv).
  //   K.day   per-day scratch, emptied at the top of every ST.stepDay
  //   K.lv    the place counter: bumped by ST.placesChanged() whenever a lot changes kind or a business opens or closes
  //   K.wd    whereIs's lookups for one day: { day, lv, ymd, lot: { kind: lot index } } (display cost only for now)
  //   K.out   the people away for a short while (p.out set), rebuilt from T.P when null
  const KM = new WeakMap();
  ST.K = (T) => { let k = KM.get(T); if (!k) KM.set(T, (k = { lv: 0, day: {} })); return k; };
  ST.placesChanged = () => { const T = ST.T; if (!T) return; const k = ST.K(T); k.lv = (k.lv || 0) + 1; k.nb = null; k.wd = null; k.find = null; k.slot = null; };
  // Each check returns a message when a cache differs from a fresh rebuild, or null. tests/real.js runs them every 30 days.
  ST.KCHK = [];
  // The first lot of a kind (open or closed), as T.L.find((l) => l.k === k) gives it, kept in K.find until the places
  // change (S1-A: health() looked up the clinic for every person every week). Same answer, so the same town.
  ST.firstLot = (k) => {
    const T = ST.T, K = ST.K(T), f = K.find || (K.find = {});
    let i = f[k]; if (i === undefined) { const l = T.L.find((x) => x.k === k); i = f[k] = l ? l.i : -1; }
    return i >= 0 ? T.L[i] : undefined;
  };
  ST.KCHK.push((T) => { const f = ST.K(T).find; if (!f) return null; for (const k in f) { const l = T.L.find((x) => x.k === k); if ((l ? l.i : -1) !== f[k]) return 'the kept first ' + k + ' lot differs from a rebuild'; } return null; });

  // The kept list of each person's ties (ST.rkeys, sim1.js) must always read like Object.keys(p.r).
  ST.KCHK.push((T) => {
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i], k = ST.rkPeek(p); if (k && k.join() !== Object.keys(p.r).join()) return 'the kept list of ties of ' + ST.full(p) + ' differs from Object.keys'; }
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
  //   hh (h)         each household, monthly, after its truck, house and loans
  //   year (y)       at the end of ST.X.yearly
  //   die (p, e)     after a death is written down, before the funeral is planned
  //   born (kid, e)  after a birth is written down
  //   ev (e)         after every event (keep it to one quick test)
  ST.HK = { day: [], weekAll: [], week: [], month: [], hh: [], year: [], die: [], born: [], ev: [] };
  ST.hook = (name, fn) => { ST.HK[name].push(fn); };

  // ---------- causes kept from pruning (PLAN 1.6) ----------
  // A small event (m 1) is forgotten after three weeks unless kept. Anything that stores an event id to cite later keeps it.
  X.hold = (id) => { const T = ST.T, e = id != null && id > 0 ? T.ei[id] : null; if (e) e.keep = 1; return id; };
  // The kinds that may start a chain with no cause of their own. tests/real.js holds the same list (ROOTS).
  ST.ROOTKINDS = ['worldday', 'lockdown', 'draftnight', 'gasprices', 'bigbox', 'recordwx', 'snowday', 'heatwave', 'icestorm', 'thanks', 'opener',
    'shutdown', 'decoration', 'firsttv', 'pit', 'jubilee', 'cutback', 'stranger', 'bday', 'summerjob', 'bankbought'];
  // Multipliers the forced tests in tests/real.js set for a moment. Always empty in the app: the simulation reads (ST.TEST.k || 1).
  ST.TEST = {};

  // ---------- every dollar (S0.7-A, Y76) ----------
  // Money moves only through these three (and later ST.pay, which calls ST.mv). Holders: 'h' a household's h.sav (pass the
  // household), 'b' a business's l.biz.cash (pass the lot), 't' the town's T.bud.cash; 'in' and 'out' are money from and
  // to outside the town (wages from Milford, the bank, the state, goods from away, families leaving with their savings).
  // ST.mv does exactly `from -= amt; to += amt` with the amount the caller worked out once, so every sum is the very
  // same float the code had before it was routed here (same towns, no SIM raise). It returns nothing.
  // ST.mvSet(kind, holder, value, why, amt1, why1, ...) is for a line that is not a plain move (a month's rounded sum, a
  // cap, a clamp, start money): it assigns `value` exactly and records value minus the old amount as in or out; the
  // optional pairs name the parts of it (signed: + in, - out), and the rest is recorded under `why`.
  // ST.mvEnd(kind, holder, why) writes nothing: it records what a holder still holds as it ends (a household gone, a
  // shop replaced), so the ledger knows that money left the town's books.
  // The record is kept only while a test sets ST.TEST.ledger (tests/ledger.js; never in the app): totals per why in
  // `in`, `out` and `mv` (inside the town), the net per holder in `net`, and with `where` the caller's line.
  const mvKey = (k, o) => (k === 'h' ? 'h' + o.i : k === 'b' ? 'b' + o.i + '.' + o.biz.open : 't');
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
    if (fk === 'h') f.sav -= amt; else if (fk === 'b') f.biz.cash -= amt; else if (fk === 't') ST.T.bud.cash -= amt;
    if (tk === 'h') t.sav += amt; else if (tk === 'b') t.biz.cash += amt; else if (tk === 't') ST.T.bud.cash += amt;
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
  const OUTWORDS = { hospital: 'in the hospital', trip: 'away on a trip', camp: 'at deer camp', court: 'at the county court' };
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

  // ---------- where everyone is (moved here from view.js and view2.js, unchanged) ----------
  // From stage 1 on, the simulation reads where people are, so ANY change to ST.whereIs, OPEN or ST.meetAt changes towns
  // and needs ST.SIM raised (sim1.js). Display-only wording for "where" goes in ST.nowLine and the view code instead.
  const OPEN = ST.OPEN = { bar: [15, 25], diner: [5, 15], grocery: [7, 20], cafe: [6, 15], alley: [16, 23], pizza: [11, 22], salon: [9, 17], school: [7, 16], mill: [6, 15], farm: [6, 18] };
  // One day's date and place lookups, kept while the day and the places stay the same.
  const dayLook = (T, day) => {
    const K = ST.K(T); let w = K.wd;
    if (!w || w.day !== day || w.lv !== K.lv) w = K.wd = { day: day, lv: K.lv, ymd: ST.ymd(day), lot: {} };
    return w;
  };
  const findLot = (T, k) => { const l = T.L.find((x) => x.k === k && !(x.biz && x.biz.closed)); return l ? l.i : -1; };
  ST.KCHK.push((T) => {
    const K = ST.K(T), w = K.wd; if (!w || w.lv !== K.lv) return null;
    if (JSON.stringify(w.ymd) !== JSON.stringify(ST.ymd(w.day))) return 'the date kept for day ' + w.day + ' is wrong';
    for (const k in w.lot) if (w.lot[k] !== findLot(T, k)) return 'the kept place for ' + k + ' is ' + w.lot[k] + ', a rebuild says ' + findLot(T, k);
    return null;
  });
  ST.whereIs = (p, day, hour) => {
    const T = ST.T, h = HH(p), home = h ? h.pl : -1, look = dayLook(T, day), c = look.ymd, a = ageAt(p, day), wk = c.dow === 0 || c.dow === 6;
    const r = ST.hash(p.id, day, hour >> 1), r2 = ST.hash(p.id, day, 77);
    const find = (k) => { const m = look.lot; return k in m ? m[k] : (m[k] = findLot(T, k)); };
    const at = (pl, act) => ({ pl: pl >= 0 ? pl : home, act: pl >= 0 ? act : 'at home' });
    if (p.out && day <= p.out[0]) return { pl: -2, act: OUTWORDS[p.out[1]] || 'out of town' };
    if (hour < 5 || hour >= 23) { if (p.drink >= 2 && hour >= 23 && r2 < 0.4 && find('bar') >= 0) return at(find('bar'), 'closing down the bar'); return { pl: home, act: 'asleep' }; }
    if (a < 5) return { pl: home, act: 'at home' };
    if (p.g && ST.meetAt) { const mt = ST.meetAt(p, c, hour); if (mt) return mt; }
    if (c.dow === 0 && hour >= 10 && hour < 12 && p.t[TR.faith] > 52) return at(find('church'), 'at church');
    const fall = c.m === 8 || c.m === 9;
    if (c.dow === 5 && fall && hour >= 19 && hour < 22 && !T.flags.schoolClosed && (p.st === 'student' ? a >= 12 : r2 < 0.35)) return at(find('school'), 'at the game');
    if (p.st === 'student') {
      const summer = c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4);
      if (!wk && !summer && hour >= 8 && hour < 15) return T.flags.schoolClosed ? { pl: -2, act: 'at school in Milford' } : at(find('school'), 'in class');
      if (hour >= 15 && hour < 18 || (summer || wk) && hour >= 10 && hour < 18) { if (fall && p.sex === 'm' && a >= 14.4 && !wk && hour < 17) return at(find('school'), 'at practice'); return r < 0.4 ? at(find('park'), 'at the park') : r < 0.5 && a > 12 ? at(find('pizza') >= 0 ? find('pizza') : find('diner'), 'hanging around') : { pl: home, act: 'at home' }; }
      return { pl: home, act: hour >= 21 ? 'asleep' : 'at home' };
    }
    // A regular: the same stool at the counter in the morning, or at the bar in the evening.
    if (p.reg != null && p.reg >= 0 && a >= 18) {
      const rl = T.L[p.reg], bar = rl && rl.k === 'bar', jo = p.job ? OPEN[T.L[p.job.pl].k] || [8, 17] : null;
      if (rl && rl.biz && !rl.biz.closed && r2 < 0.8 && (bar ? hour >= 18 && hour < 21 : hour >= 7 && hour < 9 && (wk || (!jo || hour < jo[0]) && p.st !== 'commute'))) return { pl: rl.i, act: bar ? 'on the same stool as always' : 'at the counter, a regular' };
    }
    if (p.job) {
      const l = T.L[p.job.pl], o = OPEN[l.k] || [8, 17]; let s = o[0], e = o[1];
      if (l.k === 'bar') { if (hour >= s || hour < 1) return { pl: l.i, act: p.job.role === 'owner' ? 'behind the bar' : 'working' }; }
      else {
        const works = !wk || ['diner', 'grocery', 'farm', 'cafe', 'pizza', 'alley', 'salon', 'hardware', 'motel', 'dollar', 'bakery'].indexOf(l.k) >= 0 && (c.dow === 6 || l.k === 'diner' || l.k === 'farm') || (l.k === 'church' && c.dow === 0) || (l.k === 'police' && r2 < 0.5);
        if (works && hour >= s && hour < e) { if (hour === 12 && r < 0.25 && find('diner') >= 0 && l.k !== 'diner') return at(find('diner'), 'at lunch'); return { pl: l.i, act: p.job.role === 'owner' ? 'running the place' : 'working' }; }
      }
    } else if (p.st === 'commute' && !wk && hour >= 6 && hour < 18) return { pl: -2, act: 'at work in ' + p.com.town };
    else if (!p.job) {
      if (hour >= 6 && hour < 9 && (p.t[TR.soc] > 48 || p.st === 'retired') && r2 < 0.6) return at(find('cafe') >= 0 && r2 < 0.2 ? find('cafe') : find('diner'), 'having coffee');
      if (p.st === 'jobless' && p.drink >= 1 && hour >= 15 && hour < 18 && r2 < 0.7) return at(find('bar'), 'drinking early');
      if (hour >= 9 && hour < 17) { if (r < 0.18) return at(find('grocery'), 'shopping'); if (r < 0.26) return at(find('library'), 'at the library'); if (r < 0.34 && a > 60) return at(find('park'), 'on a bench at the park'); if (r < 0.4 && p.wid != null) return at(find('cemetery'), 'visiting the grave'); }
    }
    if (hour >= 17 && hour < 19 && r < 0.2 && a >= 10 && h && h.pets.some((x) => x.k === 'dog') && find('park') >= 0) return at(find('park'), 'walking the dog');
    // evenings and days off
    if (hour >= 17 && hour < 23) {
      if (p.drink >= 1 && r2 < (p.drink === 1 ? (c.dow >= 4 ? 0.16 : 0.05) : 0.2 + p.drink * 0.15) * (a > 74 ? 0.3 : 1)) return at(find('bar'), p.drink >= 2 ? 'drinking' : 'having a beer');
      if (c.dow === 3 && hour >= 18 && hour < 20 && p.t[TR.faith] > 70) return at(find('church'), 'at Wednesday service');
      if (c.dow === 1 && c.d <= 7 && hour >= 18 && hour < 21 && (T.council.seats.indexOf(p.id) >= 0 || (p.t[TR.nosy] > 72 && r2 < 0.5))) return at(find('hall'), 'at the council meeting');
      if (hour < 21 && r < 0.1 && p.t[TR.soc] > 50) return at(find('alley') >= 0 ? find('alley') : find('diner'), find('alley') >= 0 ? 'bowling' : 'having supper out');
      if (hour < 20 && r < 0.18) return at(find('grocery'), 'shopping');
    } else if (wk && hour >= 9 && hour < 17) {
      if (r < 0.12) return at(find('grocery'), 'shopping'); if (r < 0.2) return at(find('hardware'), 'at the hardware store'); if (r < 0.3 && p.kids.some((k) => ageAt(P(k), day) < 12 && here(P(k)))) return at(find('park'), 'at the park with the kids'); if (r < 0.36) return at(find('diner'), 'having breakfast out');
    }
    return { pl: home, act: hour >= 22 || hour < 6 ? 'asleep' : 'at home' };
  };
  // Where a circle meets, if this person's circle is meeting right now.
  ST.meetAt = (p, c, hour) => { const T = ST.T; if (!p.g || !T.G) return null; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && X.meets(g, c, hour)) { const pl = X.gplace(g); if (pl >= 0) return { pl: pl, act: D.GROUPS[g.k].act, g: g.i }; } } return null; };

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
      else { const v = +k || 0; h = hmix(h, v | 0); h = hmix(h, Math.floor(v / 4294967296) | 0); n += 2; }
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
    const nb = K.nb || (K.nb = {});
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
  const pickBuf = [];
  ST.nbPick = (p) => {
    const T = ST.T, h = HH(p); if (!h || h.pl == null || h.pl < 0) return null;
    const l = T.L[h.pl]; if (!l) return null;
    const ls = ST.nbLots(h.pl), lim = (ST.C ? ST.C.day : T.day) - 18 * 365.25, buf = pickBuf; buf.length = 0;
    for (let a = -1; a < ls.length; a++) {
      const hh = a < 0 ? l.hh : T.L[ls[a]].hh;
      for (let i = 0; i < hh.length; i++) {
        const hi = hh[i]; if (hi === h.i) continue; const o = T.H[hi]; if (!o || o.gone) continue;
        const m = o.m; for (let j = 0; j < m.length; j++) { const q = T.P[m[j]]; if (!q.d && !q.aw && q.b <= lim) buf.push(q); }
      }
    }
    if (!buf.length) return null;
    const q = buf[ST.ri(buf.length)]; buf.length = 0; return q;
  };
  // Do p and q live next door to each other? Either way round: the nearest six on a long street are not always mutual.
  // (Read from the lots without building the lists: the same answer as looking in ST.nbHH either way round.)
  ST.isNb = (p, q) => {
    const a = HH(p), b = HH(q); if (!a || !b || a === b || a.gone || b.gone || a.pl == null || b.pl == null || a.pl < 0 || b.pl < 0) return false;
    if (a.pl === b.pl) return true;
    return ST.nbLots(a.pl).indexOf(b.pl) >= 0 || ST.nbLots(b.pl).indexOf(a.pl) >= 0;
  };
  ST.KCHK.push((T) => {
    const nb = ST.K(T).nb; if (!nb) return null;
    for (const i in nb) { const f = LIVES[T.L[i].k] ? nbOf(T, +i) : []; if (nb[i].join() !== f.join()) return 'the lots next door to lot ' + i + ' differ from a rebuild'; }
    return null;
  });

  // A new family next door: the kindest grown-up on the street may bring something over. If nobody does, the household
  // keeps h.unw (the day it came) until someone does, or for a year. Nobody rolls when nobody lives next door.
  const kindest = (L) => { let b = null; for (let n = 0; n < L.length; n++) { const q = L[n]; if (!b || q.t[TR.kind] > b.t[TR.kind] || (q.t[TR.kind] === b.t[TR.kind] && q.id < b.id)) b = q; } return b; };
  ST.welcome = (h, cause, rate) => {
    const T = ST.T, ad = ST.adults(h); if (!ad.length) return -1;
    const o = kindest(ST.nbAdults(ad[0]).filter((q) => q.hh !== h.i)); if (!o) { if (!h.unw) h.unw = ST.C.day; return -1; }
    if (!ST.ch(o.t[TR.kind] / (rate || 150))) { if (!h.unw) h.unw = ST.C.day; return -1; }
    const e = ST.ev('welcomed', [o.id, ad[0].id], { m: 1, c: [cause], f: 1 });
    ad.forEach((q) => ST.bump(o, q, 8, 6));
    delete h.unw; return e;
  };
  ST.hook('hh', (h) => {
    if (!h.unw) return;
    const T = ST.T;
    if (h.gone || !h.m.length || T.day - h.unw > 365) { delete h.unw; return; }
    // Later on, a neighbour may still come by: the first welcome cites the family's arrival when it is still on record.
    const ad = ST.adults(h);
    let cause = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= h.unw; i--) { const e = T.E[i]; if (e.k === 'arrived' && e.d === h.unw && ad.some((q) => e.w.indexOf(q.id) >= 0)) { cause = e.i; break; } }
    if (cause > 0) ST.welcome(h, cause, 600);
  });
  // An old feud next door can end: when trouble comes to one side (a death in the house, a blizzard), a kind neighbour on
  // the other side may bring help without being asked, and the other may take the hand held out.
  ST.feudThaw = (m, cause) => {
    const T = ST.T; if (!here(m) || !m.r) return -1;
    const ks = ST.rkeys(m);
    for (let i = 0; i < ks.length; i++) {
      const r = m.r[ks[i]]; if (!r[4]) continue;
      const n = P(+ks[i]); if (!here(n) || ageAt(n) < 18 || n.t[TR.kind] <= 55 || !ST.isNb(m, n)) continue;
      if (!ST.ch(n.t[TR.kind] / 200)) continue;
      const e = ST.ev('peaceoffer', [n.id, m.id], { m: 2, c: [cause, r[4]], f: 1 });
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
    for (let i = T.E.length - 1, n = 0; i >= 0 && n < 4000; i--, n++) { const e = T.E[i]; if (e.k === 'dating' && e.w.indexOf(p.id) >= 0 && e.w.indexOf(q.id) >= 0) { c = e.i; break; } if (e.d < old.b) break; }
    const back = (x) => { for (let i = T.E.length - 1, n = 0; i >= 0 && n < 4000; i--, n++) { const e = T.E[i]; if (e.m >= 2 && e.w.indexOf(x.id) >= 0) return e.i; } return -1; };
    const cs = [c, old.bEv || -1, yo.bEv || -1]; if (!cs.some((x) => x > 0 && T.ei[x])) cs.push(back(old), back(yo));
    return ST.ev('drifted', [old.id, yo.id], { m: 1, c: cs, f: -1 });
  };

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
  ST.WY = (y) => {
    y = Math.floor(y);
    if (WYM[y]) return WYM[y];
    const w = { y: y, shame: {}, tech: {}, retail: {} };
    for (const k in COLS) { const v = Math.round(lerp(k, y) * 10000) / 10000; if (k.indexOf('shame.') === 0) w.shame[k.slice(6)] = v; else w[k] = v; }
    TECH.forEach((k) => { w.tech[k] = w[k]; }); RETAIL.forEach((k) => { w.retail[k] = w[k]; });
    const pl = D.ERA.find(([yy, r]) => yy === y && r.plague); w.plague = pl ? pl[1].plague : null;
    w.days = D.WORLDDAYS.filter((d) => d[0] === y);
    return (WYM[y] = w);
  };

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
  // what at the diner, who and what you follow, your pins and notes. Following changes which small events are kept
  // (since S1-0 never the dice or anyone's life) and renaming changes words (the name is on the school and the mill),
  // so the phone keeps them in a journal instead (tools.js) and tests/bottle.js plays them back on their days.
  ST.PLAYERKEYS = ['app', 'min', 'name', 'heard', 'follow', 'pins', 'notes', 'watch'];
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
