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
  const D = ST.D, Z = ST.Z = ST.Z || {};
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

  // ---------- the day hour by hour (S1.5-C, D1), with one shared fill of errands ----------
  // One fill for the whole town a day (Z.errands): every close-up that puts people at hours reads it, so the day strip,
  // the Map and later the till never disagree (PLAN 1.13 rules 10 and 11). An errand comes from a real need: the bills
  // once a month at the bank, a prescription for a heart, blood pressure, sugar, lungs or joints (or for someone ill at
  // home, fetched by someone they live with), a check-up at the clinic for anyone with a condition, the truck at the
  // garage. It goes only into a gap: an hour the town has them at home and awake, never 8, 12 or 7 in the evening (the
  // hours the town's clock writes down), never an hour of a usual or of an event of theirs, and only while the place is
  // open (the bank shuts at 3, so it comes first).
  // Opening hours the simulation does not keep (it keeps D.HOURS for the shops and ST.OPEN), and the days a place
  // is open (bit d for weekday d, Sunday 0).
  Z.HRS = { bank: [9, 15], clinic: [8, 17], hall: [8, 17], paper: [8, 17] };
  Z.DAYS = { library: 62, bank: 62, hall: 62, clinic: 62 };
  Z.hrsOf = (l) => D.HOURS[l.k] || ST.OPEN[l.k] || Z.HRS[l.k] || [8, 17];
  const hadHrs = (l) => { const o = Z.hrsOf(l); return D.HOURS[l.k] && o[1] - o[0] > 9 ? (l.k === 'bar' ? [17, 24] : [o[0], o[0] + 8]) : o; }; // the shift somebody who has since left most likely had
  Z.openAt = (l, h, dow, day) => {
    if (!l || l.ruin || (l.biz && l.biz.closed)) return false;
    // Shut for the holiday (S5-A): the bank and the shops on Christmas, the pharmacy on Thanksgiving.
    if (day != null && ST.hol) { const hd = ST.hol(day); if (hd && ST.holShut(l.k, hd)) return false; }
    if (l.biz && ST.hasHours(l)) return ST.shopOpen(ST.T, l, day == null ? ST.T.day : day, h) || (h === 0 && l.k === 'bar' && !!ST.shopHours(ST.T, l, (day == null ? ST.T.day : day) - 1)); // (S14-A, D67)
    if (Z.DAYS[l.k] != null && !(Z.DAYS[l.k] & (1 << dow))) return false;
    const o = ST.OPEN[l.k] || Z.HRS[l.k] || [8, 17]; return h >= o[0] && h < o[1];
  };
  const RXK = { heart: 1, bp: 1, sugar: 1, lungs: 1, arth: 1 };
  // (care, S7 review: someone looking after a mother, father or husband in another house goes over most days; R32's
  // caring showed in neither day)
  const ERK = { bill: ['bank', 'paying the bills'], pay: ['bank', 'cashing the paycheck'], mail: [null, 'mailing off the bills'], rx: ['pharmacy', 'picking up a prescription'], rxfor: ['pharmacy', 'picking up medicine'], chk: ['clinic', 'at the doctor for a check-up'], truck: ['garage', 'getting the truck looked at'], care: ['home', 'looking in on'], part: ['hardware', 'picking up a part'], food: ['grocery', 'doing the week’s shopping', 0],
    // (S14 review: the trips to the smaller shops, so their tapes have names on them. every: one a household in so many days,
    // or one each for a grown-up who goes; the hour is any free one the place is open.)
    bread: ['bakery', 'buying bread', 8], hair: ['salon', 'getting a haircut', 0], flowers: ['florist', 'buying flowers', 25], odds: ['dollar', 'at the dollar store', 18], old: ['thrift', 'looking through the thrift shop', 20], feed: ['feed', 'buying feed', 14], fixit: ['trades', 'asking about a repair', 40], car: ['garage', 'getting the car looked at', 45], groom: ['groomer', 'picking up the dog, all clean', 50], shots: ['vet', 'at the vet, for the shots', 160] };
  const SHOPE = { food: 1, bread: 1, hair: 1, flowers: 1, odds: 1, old: 1, feed: 1, fixit: 1, car: 1, groom: 1, shots: 1 };
  Z.HRS.home = Z.HRS.trailer = [9, 21];
  Z.ERK = ERK;
  // The first weekday a place of this kind is open on or after the target day of the month (target 1-28).
  const onDay = (c, target, kind) => {
    if (c.d < target || c.d > target + 3) return false;
    let dow = ((c.dow - (c.d - target)) % 7 + 7) % 7, d = target; const ok = Z.DAYS[kind] || (D.HOURS[kind] ? D.HOURS[kind][2] : 127);
    for (let n = 0; n < 4 && !(ok & (1 << dow)); n++) { d++; dow = (dow + 1) % 7; }
    return d === c.d;
  };
  // Where the mail goes out: the post office at the library, or the counter it became (S10-B, R74).
  const postLot = (T) => { const l = ST.postAt(T); return T.flags.post == null ? lotK(T, 'library') : l ? l.i : -1; };
  const lotK = (T, k) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === k && !(l.biz && l.biz.closed) && !l.ruin) return i; } return -1; };
  // The houred events of each person that day: { id: [{ i, k, h, pl }] }, one pass over the day's events.
  const LONGEV = { wedding: 1, funeral: 1, vote: 1, graduated: 1, pageant: 1, election: 1 };
  Z.LONGEV = LONGEV;
  const dayIdx = (T, day) => {
    const c = cache(T), key = 'ix:' + day; let x = c.get(key); if (x) return x;
    x = new Map(); const hs = HSET();
    dayEvents(T, day).forEach((e) => { if (!hs.has(e.k) || e.p == null || e.p < 0 || e.h == null) return; e.w.forEach((id) => { let a = x.get(id); if (!a) x.set(id, a = []); a.push({ i: e.i, k: e.k, h: e.h, pl: e.p }); }); });
    c.set(key, x); return x;
  };
  // The houred event that puts a person somewhere at this hour: at its own hour (the last one written wins, as in
  // Z.anchors), or in the second hour of a wedding, a funeral, a council meeting or another long one.
  const evAt = (T, id, day, h) => {
    const a = dayIdx(T, day).get(id); if (!a) return null;
    let own = null, long = null;
    for (let n = 0; n < a.length; n++) { const e = a[n]; if (e.h === h) own = e; else if (e.h === h - 1 && LONGEV[e.k]) long = e; }
    return own ? [own, 1] : long ? [long, 2] : null;
  };
  const ATSET = { 8: 1, 12: 1, 19: 1 };
  // Is hour h a gap for p that day (at home and awake, nothing decided)? rt: the usuals due that weekday.
  const gap = (T, p, day, h, home) => {
    if (ATSET[h] || evAt(T, p.id, day, h)) return false;
    const rt = p.rt; if (rt) { const dow = ST.ymd(day).dow; for (let i = 0; i < rt.length; i++) { const r = rt[i]; if ((r[1] & (1 << dow)) && h >= r[2] && h < r[2] + 2) return false; } }
    const w = ST.whereIs(p, day, h); return w.pl === home && home >= 0 && w.act === 'at home';
  };
  // Whether this was a real payday for them: where they work, not the owner, and the pay came (S20-A, D11).
  Z.paidOn = (T, p, day) => { const l = p.job && p.job.role !== 'owner' && p.job.since <= day ? T.L[p.job.pl] : null, b = l && l.biz; if (!b || b.closed || p.stk) return false; const lp = b.lp; return lp && lp[1] === day ? false : (lp && lp[2] === day) || ST.payday(l.k, day) > 0; };
  const homeOf = (T, p) => { const h = p.hh >= 0 ? T.H[p.hh] : null; return h ? h.pl : -1; };
  const canGo = (T, p, day) => !!p && (!p.d || day < p.d) && !p.aw && day >= p.b + 18 * 365.25 && !(p.out && day <= p.out[0]) && !p.ill && !p.jail && !(p.hc && p.hc.some((x) => x[0] === 'mem' && (x[2] || 1) >= 2)); // (a memory going: someone else runs the errands)
  // The first hour p could do an errand at lot pl that day, skipping hours already taken.
  const firstGap = (T, p, day, pl, used) => {
    const l = T.L[pl], dow = ST.ymd(day).dow, home = homeOf(T, p);
    for (let h = 7; h <= 21; h++) if (!used[h] && Z.openAt(l, h, dow, day) && gap(T, p, day, h, home)) return h;
    return -1;
  };
  // Any hour they could do it, by a hash of the day (the trips to the shops): the town does not all go at eight.
  const someGap = (T, p, day, pl, used, k) => {
    const l = T.L[pl], dow = ST.ymd(day).dow, home = homeOf(T, p), a = [];
    for (let h = 8; h <= 20; h++) if (!used[h] && Z.openAt(l, h, dow, day) && gap(T, p, day, h, home)) a.push(h);
    return a.length ? a[Math.floor(Z.h('when', p.id, day, k) * a.length)] : -1;
  };
  // Z.errands(T, day): { day, by: { id: [[place, hour, kind, for whom, -1, or for a 'part' -2 less its number]] } }, every errand in town that day.
  Z.errands = (T, day) => {
    day = day == null ? T.day : day;
    const c = cache(T), key = 'er:' + day; let out = c.get(key); if (out) return out;
    // A day the town is snowed shut (S4-A): no errands (the shops are closed and the streets are bad).
    if (ST.shutOn && ST.shutOn(day, T)) { out = { day: day, by: {}, n: 0 }; c.set(key, out); return out; }
    const cd = ST.ymd(day), ym = cd.y * 12 + cd.m, need = new Map(), LOT = {};
    const lot = (k) => (LOT[k] != null ? LOT[k] : (LOT[k] = lotK(T, k)));
    const add = (p, k, pl, who) => { let a = need.get(p.id); if (!a) need.set(p.id, a = []); a.push([pl, k, who]); };
    // A household's errand goes to the first grown-up (in an order hashed for that month) who has a gap for it.
    const byHH = (h, k, pl, salt, who) => { const ids = Z.shuffle(h.m, k, salt, h.i, ym); for (let n = 0; n < ids.length; n++) { const q = T.P[ids[n]]; if (q.id !== who && canGo(T, q, day) && firstGap(T, q, day, pl, {}) >= 0) { add(q, k, pl, who == null ? -1 : who); return; } } };
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i]; if (!h || h.gone || !h.m || !h.m.length) continue;
      if (lot('bank') >= 0 && onDay(cd, 1 + Math.floor(Z.h('bill', h.i, ym) * 10), 'bank')) byHH(h, 'bill', lot('bank'), 0, null);
      if (lot('bank') < 0) { const po = postLot(T); if (po >= 0 && onDay(cd, 1 + Math.floor(Z.h('bill', h.i, ym) * 10), T.L[po].k)) byHH(h, 'mail', po, 0, null); } // (no bank left: the bills go in the mail)
      if (h.truck && lot('garage') >= 0 && (day + Math.floor(Z.h('truck', h.i) * 120)) % 120 === 0 && (D.HOURS.garage[2] & (1 << cd.dow))) byHH(h, 'truck', lot('garage'), 0, null);
    }
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p || (p.d && day >= p.d)) continue;
      const hc = p.hc || [];
      if (lot('pharmacy') >= 0 && hc.some((x) => RXK[x[0]] && x[1] <= day) && onDay(cd, 1 + Math.floor(Z.h('rx', p.id, ym) * 27), 'pharmacy')) {
        // They go themselves when they can and have a free hour; else someone they live with fetches it.
        if (canGo(T, p, day) && ST.age(p, day) < 85 && firstGap(T, p, day, lot('pharmacy'), {}) >= 0) add(p, 'rx', lot('pharmacy'), -1);
        else if (p.hh >= 0 && T.H[p.hh]) byHH(T.H[p.hh], 'rxfor', lot('pharmacy'), 'rx', p.id);
      }
      if (p.ill && p.hh >= 0 && T.H[p.hh] && lot('pharmacy') >= 0) {
        const e = p.ill.ev != null ? T.ei[p.ill.ev] : null;
        if (e && day > e.d && (day - e.d) % 7 === 1 && (D.HOURS.pharmacy[2] & (1 << cd.dow))) byHH(T.H[p.hh], 'rxfor', lot('pharmacy'), 'ill', p.id);
      }
      if (hc.length && lot('clinic') >= 0 && canGo(T, p, day) && (T.flags.docTue ? cd.dow === 2 && (Math.floor(day / 7) + Math.floor(Z.h('chk', p.id) * 13)) % 13 === 0 : (day + Math.floor(Z.h('chk', p.id) * 91)) % 91 === 0 && (Z.DAYS.clinic & (1 << cd.dow)))) add(p, 'chk', lot('clinic'), -1);
    }
    // Payday (S20-A, D11): whoever was paid today and has an hour free before three takes the check to the bank, about half of
    // them; the rest are at work till it shuts, or have it paid in by the 1990s. Never on a payday that did not come (b.lp).
    if (lot('bank') >= 0 && T.pds !== undefined && day >= T.pds && Z.DAYS.bank & (1 << cd.dow)) for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p || !Z.paidOn(T, p, day) || Z.h('pay', p.id) >= (cd.y < 1995 ? 0.6 : 0.2) || !canGo(T, p, day)) continue; add(p, 'pay', lot('bank'), -1);
    }
    // Something in the house gave out (S15-A, D81): somebody goes to the hardware store about it, once, in the week after.
    if (lot('hardware') >= 0 && (D.HOURS.hardware[2] & (1 << cd.dow))) for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 7; i--) {
      const e = T.E[i]; if ((e.k !== 'partfail' && e.k !== 'fixedagain') || e.d >= day || e.x.mt) continue; const d1 = e.d + 1 + Math.floor(Z.h('part', e.p, e.d) * 4), l = T.L[e.p];
      if (day === (ST.ymd(d1).dow === 0 || !(D.HOURS.hardware[2] & (1 << ST.ymd(d1).dow)) ? d1 + 1 : d1) && l.hh.length) byHH(T.H[l.hh[0]], 'part', lot('hardware'), e.d, -2 - e.x.pt); // (for which part: -2 the roof, -3 the furnace ...)
    }
    // The smaller shops (S14 review): bread, a haircut, flowers, feed for the animals, and what the house is short of.
    { const once = (k, id, n) => (day + Math.floor(Z.h(k, id) * n)) % n === 0, shopL = (k) => { const i = lot(ERK[k][0]); return i >= 0 && !T.L[i].biz.pub && ST.shopHours(T, T.L[i], day) ? i : -1; }, go = {}; for (const k in SHOPE) go[k] = shopL(k);
      for (let i = 0; i < T.H.length; i++) {
        const h = T.H[i]; if (!h || h.gone || !h.m || !h.m.length) continue;
        for (const k in go) if (go[k] >= 0 && ERK[k][2] && ((k !== 'feed' && k !== 'shots') || ST.petsOf(h).length) && (k !== 'groom' || ST.petOf(h, 'dog')) && once(k, h.i, ERK[k][2])) byHH(h, k, go[k], 0, null);
      }
      // The week's shopping, on the household's own day, by whoever cooks if they can get there (S21-A, D86); at the store that home uses.
      for (let i = 0; i < T.H.length; i++) {
        const h = T.H[i]; if (!h || h.gone || !h.m || !h.m.length || cd.dow !== ST.groceryDay(h)) continue; const at = ST.storeOf(T, h, 'grocery'); if (!(at >= 0) || !T.L[at].biz || T.L[at].biz.closed || !ST.shopHours(T, T.L[at], day)) continue;
        const c = ST.cookOf(h); if (c && canGo(T, c, day) && firstGap(T, c, day, at, {}) >= 0) add(c, 'food', at, -1); else byHH(h, 'food', at, 0, null);
      }
      if (go.hair >= 0) for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p && Z.h('hairs', p.id) < 0.7 && once('hair', p.id, 35) && canGo(T, p, day)) add(p, 'hair', go.hair, -1); } }
    // Looking in on the one they care for, in another house, on about four days in seven.
    if (ST.caringNow) for (let i = 0; i < T.live.length; i++) {
      const c = T.P[T.live[i]]; if (!c || c.why.caring == null || !ST.caringNow(c) || !canGo(T, c, day)) continue;
      const q = T.P[T.ei[c.why.caring].w[0]], ql = q ? homeOf(T, q) : -1;
      if (!q || q.hh === c.hh || ql < 0 || !Z.HRS[T.L[ql].k] || Z.h('care', c.id, day) >= 0.6) continue;
      add(c, 'care', ql, q.id);
    }
    // Each person's errands in the order the places shut (the bank first), each at the first gap left.
    const by = {}; let n = 0;
    Array.from(need.keys()).sort((a, b) => a - b).forEach((id) => {
      const p = T.P[id], a = need.get(id).slice(), used = {}, list = [];
      const shut = (x) => { const l = T.L[x[0]], o = Z.hrsOf(l); return o[1]; };
      a.sort((x, y) => shut(x) - shut(y) || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2]);
      a.forEach((x) => { const h = SHOPE[x[1]] ? someGap(T, p, day, x[0], used, x[1]) : firstGap(T, p, day, x[0], used); if (h >= 0) { used[h] = 1; list.push([x[0], h, x[1], x[2]]); } });
      if (list.length) { list.sort((x, y) => x[1] - y[1]); by[id] = list; n += list.length; }
    });
    out = { day: day, by: by, n: n };
    c.set(key, out); return out;
  };
  // The words for an errand: "picking up medicine for Ruth", "paying the bills".
  Z.erAct = (x) => { const q = x[3] >= 0 ? ST.T.P[x[3]] : null; return x[2] === 'part' ? 'at the hardware store about the ' + ((ST.PARTW[-2 - x[3]] || {}).n || 'house') : x[2] === 'care' ? 'looking in on ' + (q ? q.fn : 'family') : ERK[x[2]][1] + (q ? ' for ' + q.fn : ''); };
  const EVACT = { worldpeace: 'watching the news with everybody else', memorial: 'at the stone in Founders Park', harvestbee: 'bringing in a neighbor’s crop', farmauction: 'at the auction in the yard', pennyauction: 'at the auction in the yard', unionvote: 'at the union vote', strike: 'walking out of the mill', crossed: 'going in past the pickets', champion: 'at the 4-H judging', auction: 'at the fair auction', fairqueen: 'being crowned fair queen', derby: 'in the demolition derby', capsule: 'putting something in the time capsule', capsuleopen: 'at the opening of the time capsule', search: 'missing', found: 'found at last', leftwith: 'leaving in the night', policecall: 'out front, with the police there', hardhouse: 'at home', wedding: 'at the wedding', funeral: 'at the funeral', vote: 'at the council meeting', election: 'at the count', argue: 'in an argument', fight: 'in a fight', graduated: 'at graduation', pageant: 'at the pageant', game: 'at the game', ggame: 'at the game', homecoming: 'at homecoming', parade: 'at the parade', fair: 'at the fair', pancake: 'at the pancake breakfast', cantata: 'at the cantata', play: 'at the school play', crash: 'in a wreck', fender: 'in a fender bender', fire: 'at the fire', birth: 'a baby on the way', millfight: 'in a fight at the mill' };
  // Z.where(T, p, day, hour): where the day strip and the Map have someone at that hour, and why (src):
  //   'ev'  a houred event of theirs at its hour ('ev2' the second hour of a long one); it wins, as in Z.anchors
  //   'at'  8, 12 or 19: where the town's clock has them (ST.whereIs, the same inputs)
  //   'er'  an errand from Z.errands
  //   ''    otherwise ST.whereIs
  Z.where = (T, p, day, hour) => {
    const w = ST.whereIs(p, day, hour);
    if (w.pl === -2 || (p.d && day >= p.d)) return w;
    const e = evAt(T, p.id, day, hour);
    if (e && (e[1] === 1 || !ATSET[hour])) { const x = e[0]; return { pl: x.pl, act: x.pl === w.pl ? w.act : EVACT[x.k] || 'at ' + ST.plName(T.L[x.pl], day), ev: x.i, src: e[1] === 1 ? 'ev' : 'ev2' }; }
    if (ATSET[hour]) { w.src = 'at'; return w; }
    const er = Z.errands(T, day).by[p.id];
    if (er) for (let n = 0; n < er.length; n++) if (er[n][1] === hour) return { pl: er[n][0], act: Z.erAct(er[n]), src: 'er', er: er[n][2] };
    w.src = ''; return w;
  };
  // ---- Z.day(T, p, day): the day strip ----
  // { id, day, past, wake, bed, up, hours[24], acts[24], fix: { hour: why }, blocks: [{ from, to, pl, act, mood, ev }] }.
  // hours[h] is Z.where's place at every hour (6-22 are checked), except on a day gone by where a later event shows the
  // town has changed since (fix): a job they did not have yet, a home they had not moved to, a usual not begun, a place
  // not open yet becomes "at home"; a job they have lost since puts them back at work. That day's places are kept
  // (Z.keep), so a strip read again later reads the same even after those events are gone from the record.
  const JOBGOT = { hired: 1, promoted: 1, tookover: 1, handover: 1, secondjob: 1, commute: 1 }, JOBLOST = { laidoff: 1, retired: 1, layoffs: 1, jailed: 1 };
  const MOVEK = { movedin: 1, movedout: 1, boughthome: 1, builthome: 1, newhouse: 1, displaced: 1, rebuilt: 1, foreclosed: 1, homeplace: 1, wedding: 1, divorce: 1, separated: 1 };
  const RTK = { usual: 1, groupnew: 1, movedseats: 1 }, OPENK = { opened: 1, dollaropen: 1, rivalopen: 1, nplantopen: 1, millreopen: 1 };
  Z.FIXK = { job: JOBGOT, lost: JOBLOST, move: MOVEK, rt: RTK, open: OPENK };
  const wakeOf = (T, p, day, c) => {
    const a = ST.age(p, day), h = p.hh >= 0 ? T.H[p.hh] : null, wk = c.dow === 0 || c.dow === 6;
    if (a >= 16 && h && h.m.some((id) => { const q = T.P[id]; return q !== p && p.kids.indexOf(id) >= 0 && ST.here(q) && day - q.b < 365; })) return [5, 'up with the baby'];
    if (a < 12) return [7, 'up'];
    if (p.st === 'student') return [wk ? 9 : 7, 'up'];
    // A shift at the mill (S4-B, the D1 back-edit): days up at five, second shift a late morning; a night hand is at work
    // through the small hours (the strip starts there).
    // A shop's roster (S14-A, D67): the shift they have that day; a day off is a slow morning.
    if (p.job && ST.hasHours(T.L[p.job.pl])) { const v = ST.rosterOf(T, T.L[p.job.pl], p, c.dow), s = v & 63; if (v) return s >= 12 ? [8, 'up, working later'] : [Math.max(4, Math.min(7, s - 1)), 'up for work']; }
    else if (p.job && !wk) { const o = ST.jobHrs ? ST.jobHrs(p, T.L[p.job.pl]) : ST.OPEN[T.L[p.job.pl].k] || [8, 17]; if (o[0] >= 12) return [8, 'up, on second shift later']; return [Math.max(4, Math.min(7, o[0] - 1)), 'up for work']; }
    const early = ST.lt ? ST.lt(p, 'early') : null;
    const e = early != null ? !!early && early !== 'late' : Z.h('early', p.id) < 0.5;
    return p.st === 'retired' ? (e ? [6, 'up early, as always'] : [8, 'up']) : [e ? 6 : 7, 'up'];
  };
  const MOODS = { early: ['groggy', 'grumpy before coffee', 'bright'], mid: ['steady', 'busy', 'cheerful'], slump: ['flagging', 'a little tired', 'steady'], eve: ['easy', 'tired', 'content'], late: ['winding down', 'sleepy', 'restless'] };
  // Children have their own words; nobody is grumpy before coffee while having it; the three o'clock slump is at three.
  const KIDMOODS = { early: ['sleepy', 'bright', 'wide awake'], mid: ['busy', 'cheerful', 'full of beans'], slump: ['fidgety', 'cheerful', 'a little tired'], eve: ['easy', 'tired', 'happy'], late: ['sleepy', 'yawning', 'restless'] };
  const COFFEE = /coffee|breakfast/;
  // Many words, so someone sick in bed all day for weeks does not read the same day after day (PLAN 1.8 step 11).
  const MOODS2 = { ill: ['poorly', 'worn out', 'aching', 'feverish', 'under the weather', 'laid up', 'weak', 'sore all over', 'resting', 'not up to much', 'dozing on and off', 'propped up on pillows'], grief: ['heavy-hearted', 'quiet', 'far away', 'teary', 'numb', 'lost in thought', 'red-eyed', 'hollow', 'worn thin', 'staring out the window', 'slow to answer', 'aching inside'] };
  // One word a block from a small curve through the day (grumpy before coffee, the three o'clock slump), hashed per hour;
  // someone ill or grieving has their own words. From S2-A it follows p.md.
  const MOODSLOW = { early: ['heavy', 'flat', 'slow to get going', 'dragging', 'gray'], mid: ['quiet', 'going through the motions', 'distracted', 'short with people', 'flat'], slump: ['flat', 'tired', 'far away', 'heavy', 'staring at nothing'], eve: ['quiet', 'low', 'tired', 'withdrawn', 'heavy'], late: ['restless', 'lying awake', 'low', 'turning things over', 'wide awake and low'] };
  const DIM = ['quiet', 'so-so', 'subdued'];
  const BRIGHT = /^(cheerful|bright|content|full of beans|happy|wide awake)$/;
  // The mood that lasts on a day: today p.md, a past month from the mood line p.mdh (one letter a month, newest last).
  const mdOn = (T, p, day) => { const back = Math.floor((T.day - day) / 30.44); if (back <= 0 || !p.mdh || !ST.mdVal) return p.md || 0; return back < p.mdh.length ? ST.mdVal(p.mdh.charAt(p.mdh.length - 1 - back)) : p.md || 0; };
  Z.mdOn = mdOn;
  const moodAt = (T, p, day, h, act) => {
    const r = Z.h('mood', p.id, day, h);
    if (p.ill) return MOODS2.ill[(Math.floor(Z.h('illw', p.id) * 12) + day * 5 + h) % 12]; // every word in turn, day by day
    if (p.grief > 60) return MOODS2.grief[(Math.floor(Z.h('grw', p.id) * 12) + day * 5 + h) % 12]; // (in turn too: someone home all day in a low stretch, S4-C)
    const part = h < 9 ? 'early' : h < 14 ? 'mid' : h < 17 ? 'slump' : h < 21 ? 'eve' : 'late';
    const age = ST.age(p, day), md = mdOn(T, p, day);
    // A long bad mood (under -40) has its own words, never cheerful; a middling low one loses the bright words.
    if (md < -40) return MOODSLOW[part][Math.floor(r * 5)];
    if (age < 14 || (age < 18 && part === 'early')) { const k = KIDMOODS[part][Math.floor(r * 3)]; return md < -15 && BRIGHT.test(k) ? DIM[Math.floor(Z.h('dim', p.id, day, h) * 3)] : k; }
    const m = MOODS[part][Math.floor(r * 3)];
    if (md < -15 && BRIGHT.test(m)) return DIM[Math.floor(Z.h('dim', p.id, day, h) * 3)];
    if (h === 15 && m === 'a little tired') return 'a three o’clock slump';
    return m === 'grumpy before coffee' && COFFEE.test(act || '') ? 'glad of the coffee' : m;
  };
  Z.day = (T, p, day) => {
    p = typeof p === 'number' ? T.P[p] : p; day = day == null ? T.day : day;
    const c = cache(T), key = 'dy:' + p.id + ':' + day; let out = c.get(key); if (out) return out;
    const cd = ST.ymd(day), home = homeOf(T, p), hours = [], acts = [], src = [], fix = {};
    const via = []; // 1: the hour comes from a usual or a circle
    for (let h = 0; h < 24; h++) { const w = Z.where(T, p, day, h); hours.push(w.pl); acts.push(w.act); src.push(w.src || ''); via.push(w.rt || w.g != null ? 1 : 0); }
    const past = day < T.day;
    if (past) {
      // Later events of theirs that make today's state wrong for that day, the first of each kind (nearest the day).
      const later = {}, E = T.E; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d <= day) lo = m + 1; else hi = m; }
      for (let i = lo; i < E.length; i++) {
        const e = E[i]; const mine = e.w.indexOf(p.id) >= 0;
        if (mine && JOBGOT[e.k] && !later.job) later.job = e; if (mine && JOBLOST[e.k] && !later.lost && !later.job) later.lost = e;
        if (mine && MOVEK[e.k] && !later.move) later.move = e; if (mine && RTK[e.k] && e.p != null && !later['rt' + e.p]) later['rt' + e.p] = e;
        if (mine && e.k === 'arrived' && !later.came) later.came = e;
        if (OPENK[e.k] && e.p != null && e.p >= 0 && !later['op' + e.p]) later['op' + e.p] = e;
      }
      const jp = p.job ? p.job.pl : -1, wk = cd.dow === 0 || cd.dow === 6;
      for (let h = 6; h <= 22; h++) {
        let pl = hours[h], why = null; const s = src[h];
        if (later.came) { pl = -2; why = later.came.i; acts[h] = 'not in town yet'; }
        else if (s === 'ev' || s === 'ev2') continue; // that day's own events stand
        else if (later.job && pl === jp && pl >= 0 && later.job.p === jp) { pl = home; why = later.job.i; acts[h] = 'at home'; }
        else if (later.lost && pl === home && !wk && later.lost.p != null && later.lost.p >= 0 && T.L[later.lost.p] && h >= hadHrs(T.L[later.lost.p])[0] && h < hadHrs(T.L[later.lost.p])[1] && s !== 'at') { pl = later.lost.p; why = later.lost.i; acts[h] = 'working'; }
        else if (later.move && pl === home && pl >= 0) { pl = -1; why = later.move.i; acts[h] = acts[h] === 'asleep' ? 'asleep' : 'at home'; }
        else if (pl >= 0 && pl !== home && ((via[h] && later['rt' + pl]) || later['op' + pl])) { why = ((via[h] && later['rt' + pl]) || later['op' + pl]).i; pl = home; acts[h] = 'at home'; }
        if (why != null) { hours[h] = pl; fix[h] = why; }
      }
    }
    // Wake and bed: no later than the first hour away from home, no earlier than the last.
    let [wake, up] = wakeOf(T, p, day, cd), bed = p.drink >= 2 ? 24 : ST.age(p, day) < 12 ? 20 : p.st === 'retired' ? 22 : 23;
    const athome = (h) => hours[h] === home || hours[h] === -1;
    for (let h = 4; h < wake; h++) if (!athome(h) || (acts[h] !== 'at home' && acts[h] !== 'asleep' && acts[h] !== 'home sick')) { wake = h; up = 'up early'; break; }
    for (let h = 23; h >= bed; h--) if (!athome(h)) { bed = h + 1; break; }
    for (let h = 0; h < 24; h++) {
      if ((h < wake || h >= bed) && athome(h)) acts[h] = 'asleep';
      else if (athome(h) && acts[h] === 'asleep') acts[h] = 'at home';
    }
    if (athome(wake) && acts[wake] === 'at home') acts[wake] = up;
    if (athome(18) && acts[18] === 'at home') acts[18] = 'supper at home';
    // Tomorrow's weather is known a day early (S4-A, the D1 back-edit): the shovel by the door, the fans set out.
    { const tw = ST.wxOn ? ST.wxOn(day + 1, T) : null; if (athome(20) && acts[20] === 'at home' && ST.age(p, day) >= 16) { if (tw === 'S' || tw === 'i') acts[20] = 'at home, the shovel by the door for tomorrow'; else if (tw === 'h') acts[20] = 'at home, fans set out for tomorrow’s heat'; } }
    if (p.job && hours[12] === p.job.pl && /^(working|running the place)$/.test(acts[12])) acts[12] = 'lunch at work';
    else if (athome(12) && acts[12] === 'at home' && ST.age(p, day) >= 5) acts[12] = 'lunch at home';
    // A day gone by: keep its places, words, waking and bed (and say which hours the kept copy changed: those read as
    // fixed too), so the day reads the same later, whatever changes in the town. The words run by run ("working~7|...").
    if (past) {
      const rle = () => { const r = []; for (let h = 6; h <= 22; h++) { const l = r[r.length - 1]; if (l && l[0] === acts[h]) l[1]++; else r.push([acts[h], 1]); } return r.map((x) => x[0] + '~' + x[1]).join('|'); };
      const kept = Z.keep('day:' + p.id, day, () => hours.slice(6, 23).concat([rle(), wake, bed, up]));
      const ka = []; String(kept[17] || '').split('|').forEach((x) => { const i = x.lastIndexOf('~'); for (let n = 0; n < +x.slice(i + 1); n++) ka.push(x.slice(0, i)); });
      for (let h = 6; h <= 22; h++) {
        const k = kept[h - 6]; if (k !== hours[h]) { hours[h] = k; fix[h] = 'kept'; }
        if (ka.length === 17) acts[h] = ka[h - 6]; else if (fix[h] === 'kept') acts[h] = k === -2 ? 'out of town' : k === home || k === -1 ? 'at home' : T.L[k] ? 'at ' + ST.plName(T.L[k], day) : 'out';
      }
      if (kept.length >= 21) {
        wake = kept[18]; bed = kept[19]; up = kept[20];
        // (The hours before six and after ten are not kept: up and in bed as that day was, even if the job has gone since.)
        for (let h = 4; h < 24; h++) if ((h < 6 || h > 22) && athome(h)) { if (h < wake || h >= bed) acts[h] = 'asleep'; else if (h === wake) acts[h] = up; else if (acts[h] === 'asleep' || acts[h] === 'up for work') acts[h] = 'at home'; }
      }
    }
    // Blocks: the hours from waking to bed, joined where the place and the words stay the same (two hours of coffee at
    // the same place are one sitting, whichever reason put them there).
    const CUP = /^having (morning )?coffee$/;
    for (let h = 1; h < 24; h++) if (hours[h] === hours[h - 1] && CUP.test(acts[h]) && CUP.test(acts[h - 1])) acts[h] = acts[h - 1];
    const blocks = [];
    for (let h = Math.max(4, wake); h < Math.min(24, bed); h++) {
      const b = blocks[blocks.length - 1];
      if (b && b.pl === hours[h] && b.act === acts[h]) b.to = h + 1;
      else blocks.push({ from: h, to: h + 1, pl: hours[h], act: acts[h], src: src[h], mood: moodAt(T, p, day, h, acts[h]), ev: [] });
    }
    // A second trip to the same shop in one day reads as going back for something; a second coffee as another cup; a
    // shop of two hours or more as the big shop. Words only: the places stay the town's.
    const seen = {};
    for (let n = 0; n < blocks.length; n++) {
      const b = blocks[n];
      if (b.act === 'shopping') { if (seen['s' + b.pl]) b.act = 'back for something forgotten'; else if (b.to - b.from >= 2) b.act = 'doing the big shop'; seen['s' + b.pl] = 1; }
      else if (/^having (morning )?coffee/.test(b.act)) { if (seen.c) b.act = 'another cup of coffee'; seen.c = 1; }
    }
    // That day's events go in the block they fall in: a houred one at its own hour, any other at the block its hour is
    // in (it happened wherever they were then; it is never moved anywhere else).
    const inBlock = (h) => { for (let n = 0; n < blocks.length; n++) if (h >= blocks[n].from && h < blocks[n].to) return blocks[n]; return h < (blocks[0] || {}).from ? blocks[0] : blocks[blocks.length - 1]; };
    dayEvents(T, day).forEach((e) => { if (e.w.indexOf(p.id) < 0 || ST.hushed && ST.hushed(e)) return; const b = inBlock(e.h == null ? 12 : e.h); if (b) b.ev.push(e.i); });
    // Out the door to the night shift: no bed that night (S4-B).
    const night = !!p.job && p.job.sh === 2 && hours[22] === p.job.pl && hours[23] === p.job.pl;
    out = { id: p.id, day: day, past: past, wake: wake, up: up, bed: bed, night: night, hours: hours, acts: acts, src: src, fix: fix, blocks: blocks };
    c.set(key, out); return out;
  };
  // The checks (PLAN 1.13): the strip agrees with the town at every hour from 6 to 22.
  Z.CHECK.errands = (T, out) => {
    if (!out || !out.list) return 'no errands';
    const day = out.day, dow = ST.ymd(day).dow, seen = {};
    for (let n = 0; n < out.list.length; n++) {
      const x = out.list[n], p = T.P[out.id != null ? out.id : x[4]], pl = x[0], h = x[1];
      if (!ERK[x[2]]) return 'an errand of an unknown kind ' + x[2];
      if (!Z.openAt(T.L[pl], h, dow, day)) return 'an errand at ' + ST.plName(T.L[pl]) + ' at ' + h + ', when it is shut';
      if (x[2] === 'care' ? homeOf(T, T.P[x[3]]) !== pl : x[2] === 'mail' ? pl !== postLot(T) : x[2] === 'food' ? T.L[pl].k !== 'grocery' && T.L[pl].k !== 'dollar' : T.L[pl].k !== ERK[x[2]][0]) return 'an errand for the ' + ERK[x[2]][0] + ' at ' + ST.plName(T.L[pl]);
      if (x[2] === 'pay' && !Z.paidOn(T, p, day)) return ST.full(p) + ' cashes a paycheck on a day that was no payday';
      if (x[2] === 'part' && !T.E.some((e) => (e.k === 'partfail' || e.k === 'fixedagain') && e.d < day && e.d > day - 7 && T.L[e.p].hh.indexOf(p.hh) >= 0)) return ST.full(p) + ' is after a part for a house where nothing broke';
      if (!gap(T, p, day, h, homeOf(T, p))) return ST.full(p) + '’s errand at ' + h + ' is over something decided';
      const k = p.id + ':' + h; if (seen[k]) return ST.full(p) + ' has two errands at ' + h; seen[k] = 1;
    }
    return null;
  };
  Z.CHECK.day = (T, out) => {
    if (!out || !out.hours) return 'no day';
    if (out.none) return null;
    const p = T.P[out.id], day = out.day, an = Z.anchors(T, 'p', p.id, day), er = Z.errands(T, day).by[p.id] || [];
    // S2-A (D1 back-edit): the mood words follow the mood that lasts; under -40 never cheerful.
    if (mdOn(T, p, day) < -40 && !p.ill && !(p.grief > 60)) { const b = (out.blocks || []).find((x) => BRIGHT.test(x.mood || '')); if (b) return 'someone in a long bad mood is “' + b.mood + '” at ' + b.from; }
    for (let h = 6; h <= 22; h++) {
      const got = out.hours[h];
      if (out.fix[h] != null) {
        if (!out.past) return 'a fixed hour on today';
        if (out.fix[h] !== 'kept' && !T.ei[out.fix[h]]) return 'hour ' + h + ' was changed for an event the town does not have';
        if (out.fix[h] !== 'kept' && T.ei[out.fix[h]].d <= day) return 'hour ' + h + ' was changed for an event from before the day';
        continue;
      }
      if (!an.at) { if (got !== -2 && !(p.d && day >= p.d)) return 'a day strip for someone not alive that day'; continue; }
      const own = an.ev.filter((e) => e.h === h && e.pl != null), long = an.ev.filter((e) => e.h === h - 1 && e.pl != null && LONGEV[e.k]);
      const x = er.find((y) => y[1] === h);
      let want;
      if (got === -2 && ST.whereIs(p, day, h).pl === -2) continue;
      if (own.length) want = own[own.length - 1].pl;
      else if (ATSET[h]) want = an.at[h];
      else if (long.length) want = long[long.length - 1].pl;
      else if (x) want = x[0];
      else want = ST.whereIs(p, day, h).pl;
      if (got !== want) return 'at ' + h + ' the strip has place ' + got + ', the town ' + want;
    }
    // The Map at the same hours shows the same place (today only: the Map has no other day).
    if (day === T.day && ST.snapshot) for (let h = 6; h <= 22; h += 4) { const s = ST.snapshot({ day: day, hour: h, min: 0 }).where[p.id]; if (s && out.fix[h] == null && s.pl !== out.hours[h]) return 'at ' + h + ' the Map has place ' + s.pl + ', the strip ' + out.hours[h]; }
    for (let n = 0; n < out.blocks.length; n++) { const b = out.blocks[n]; if (b.to <= b.from || (n && b.from !== out.blocks[n - 1].to)) return 'the blocks do not follow on'; }
    // S4-A (the D1 back-edit): no hour out in the park on a day of storms, deep snow, ice, bitter cold or heat (sledding
    // on a snow day aside), and no errand on a day the town is snowed shut.
    const wc = ST.wxOn ? ST.wxOn(day, T) : null;
    if (ST.WXBAD && ST.WXBAD[wc]) for (let h = 6; h <= 22; h++) { const pl = out.hours[h]; if (out.fix[h] == null && pl >= 0 && T.L[pl] && T.L[pl].k === 'park' && out.acts[h] !== 'sledding' && !an.ev.some((e) => e.h === h)) return 'out at the park at ' + h + ' on a day of ' + ST.WXWORD[wc]; }
    if (ST.shutOn && ST.shutOn(day, T) && er.length) return 'an errand on a day the town is snowed shut';
    return null;
  };
  // No person is in two close-ups at different places in the same hour: the strip, the errands and the Map.
  Z.CHECK.cross = (T, out) => {
    if (!out) return 'nothing to cross';
    const day = out.day, ids = out.kind === 'p' ? [out.id] : (out.ids || []);
    for (let n = 0; n < ids.length; n++) {
      const p = T.P[ids[n]]; if (!p || (p.d && day >= p.d) || p.aw) continue;
      const d = Z.day(T, p, day), er = Z.errands(T, day).by[p.id] || [];
      for (let i = 0; i < er.length; i++) if (d.fix[er[i][1]] == null && d.hours[er[i][1]] !== er[i][0]) return ST.full(p) + ' is on an errand at ' + er[i][0] + ' at ' + er[i][1] + ' but the strip has ' + d.hours[er[i][1]];
      if (day === T.day && ST.snapshot) { const h = 6 + Math.floor(Z.h('cross', p.id, day) * 17), s = ST.snapshot({ day: day, hour: h, min: 0 }).where[p.id]; if (s && s.pl !== d.hours[h]) return ST.full(p) + ' is at ' + s.pl + ' on the Map at ' + h + ' and at ' + d.hours[h] + ' on the strip'; }
    }
    return null;
  };
  Z.LIST.push(['errands', (T, s, day) => {
    const all = Z.errands(T, day);
    if ((s.kind || 'p') === 'p') return { id: s.id, day: day, list: all.by[s.id] || [] };
    const list = []; Object.keys(all.by).forEach((id) => all.by[id].forEach((x) => { if (x[0] === s.id) list.push(x.concat([+id])); }));
    return { day: day, list: list };
  }]);
  Z.LIST.push(['day', (T, s, day) => ((s.kind || 'p') === 'p' && T.P[s.id] && !T.P[s.id].aw && (!T.P[s.id].d || day < T.P[s.id].d) && day >= T.P[s.id].b ? Z.day(T, T.P[s.id], day) : { hours: [], none: 1, id: s.id, day: day })]);
  Z.LIST.push(['cross', (T, s, day) => {
    if ((s.kind || 'p') === 'p') return { kind: 'p', id: s.id, day: day };
    const all = Z.errands(T, day), ids = []; Object.keys(all.by).forEach((id) => { if (all.by[id].some((x) => x[0] === s.id)) ids.push(+id); });
    return { kind: 'l', ids: ids, day: day };
  }]);

  // ---------- a life in numbers (S1.5-D, D17) ----------
  // Z.counts(T, p, day): a few big numbers of a life, worked out from what the town keeps, as of that day (or the day
  // they died). Each line { k, n, al, kept, pl, what }: n the count, al true when it can only say "at least" (earlier
  // spells are not on record: in the town's past most hires were never written down, and small events are let go after
  // three weeks), kept the number of kept events it stands on (n is never less), pl a place to tap. Kinds, most telling
  // first: work (hours at a place of work: the kept 'retired' events' years and role, the last job, the job now, times
  // that place's hours), coffee (cups at the diner or cafe from their usuals there and the coffee crowd), church
  // (Sundays, for the faithful the town sends to church), commute (miles to work out of town), bar (nights), grave
  // (Sunday visits), dog (evening walks), funerals (the family funerals on record), school (days in school here), then
  // the ones every life has: days in town, birthdays here and hours asleep. Display only; it changes nothing.
  const DPW = 5 / 7, YR = 365.25;
  Z.MILES = { Milford: 14, 'Cedar Ridge': 22, Paxton: 18, Dunmore: 26, Ashby: 31, Lowell: 24, Griggs: 19, Fairmount: 28, Calloway: 35 };
  Z.SHIFT = (l) => { if (!l) return 8; const o = D.HOURS[l.k] || ST.OPEN[l.k] || Z.HRS[l.k]; return o ? Math.max(6, Math.min(l.k === 'farm' ? 10 : 9, o[1] - o[0])) : 8; };
  // The kept events a life in numbers stands on, by person: retired, funeral, usual. One pass a town and event counter.
  let ckIdx = null;
  const keptIdx = (T) => {
    if (ckIdx && ckIdx.T === T && ckIdx.eid === T.eid && ckIdx.n === T.E.length) return ckIdx.by;
    const by = {}, add = (id, k, e) => { const o = by[id] || (by[id] = { retired: [], funeral: [], usual: [], pie: [] }); o[k].push(e); };
    for (let i = 0; i < T.E.length; i++) {
      const e = T.E[i];
      if (e.k === 'retired') add(e.w[0], 'retired', e);
      else if (e.k === 'funeral') for (let j = 1; j < e.w.length; j++) add(e.w[j], 'funeral', e);
      else if (e.k === 'usual') add(e.w[0], 'usual', e);
      else if ((e.k === 'soup' && e.x && e.x.k === 'death') || e.k === 'casserole') add(e.w[0], 'pie', e); // (S7-B, D6; S7-C, R34: casseroles after the funeral)
    }
    ckIdx = { T: T, eid: T.eid, n: T.E.length, by: by };
    return by;
  };
  // A place's name inside a sentence: "the mill", "the Police Station", "the Clinic", "Town Hall", "Cline's Diner".
  const THE = { police: 1, library: 1, clinic: 1 };
  const nameIn = Z.nameIn = (l, day) => {
    if (!l) return 'the counter';
    if (l.k === 'mill') return 'the mill';
    const n = ST.plName(l, day);
    if (/^The /.test(n)) return 'the ' + n.slice(4);
    return THE[l.k] && !/^the /.test(n) ? 'the ' + n : n;
  };
  const bits = (m) => { let n = 0; for (let d = 0; d < 7; d++) if (m & (1 << d)) n++; return n; };
  Z.counts = (T, p, day) => {
    p = typeof p === 'number' ? T.P[p] : p; day = day == null ? T.day : day;
    const end = p.d ? Math.min(day, p.d) : day, out = { id: p.id, day: day, lines: [] };
    if (end < p.b) return out;
    const kept = keptIdx(T)[p.id] || { retired: [], funeral: [], usual: [], pie: [] }, lines = out.lines, Y18 = p.b + 18 * YR;
    const here0 = p.nat || !p.arr ? p.b : Math.max(p.b, p.arr), yrs = (a, b) => Math.max(0, (b - a) / YR);
    // Work: one line a place, the biggest first.
    const work = {}, spell = (pl, y, startDay, ev) => {
      if (!(y > 0)) return; const l = T.L[pl], w = work[pl] || (work[pl] = { pl: pl, n: 0, kept: 0, first: startDay, l: l });
      w.n += y * YR * DPW * Z.SHIFT(l); w.kept += ev ? 1 : 0; w.first = Math.min(w.first, startDay);
    };
    kept.retired.forEach((e) => { if (e.d <= end && e.x && e.x.yrs > 0 && e.p >= 0) spell(e.p, e.x.yrs, e.d - e.x.yrs * YR, e); });
    if (p.last && p.last.pl >= 0 && p.last.yrs > 0 && !kept.retired.some((e) => e.p === p.last.pl && e.x && e.x.yrs === p.last.yrs)) spell(p.last.pl, p.last.yrs, end - p.last.yrs * YR, null);
    if (p.job && p.job.pl >= 0 && p.job.since < end && p.job.role !== 'student') spell(p.job.pl, yrs(p.job.since, end), p.job.since, null);
    // The night shift (S4-B, the D17 back-edit): the hours of this spell on nights, since the move to it.
    if (p.job && p.job.sh === 2 && work[p.job.pl] && T.L[p.job.pl] && T.L[p.job.pl].k === 'mill') work[p.job.pl].nt = yrs(Math.max(p.job.ss || p.job.since, p.job.since), end) * YR * DPW * 8;
    const ws = Object.keys(work).map((k) => work[k]).sort((a, b) => b.n - a.n || a.pl - b.pl);
    ws.slice(0, 2).forEach((w) => lines.push({ k: 'work', n: Math.round(w.n), nt: Math.round(w.nt || 0), kept: w.kept, al: w.first - Y18 > 4 * YR, pl: w.pl, what: nameIn(w.l, end) }));
    // Coffee at the counter: the usuals at the diner or cafe, two cups a visit, and the coffee crowd's weekday mornings.
    // Cups are counted by place (the coffee crowd at the place it meets), never from before that place opened, and the
    // place with the most gets the line.
    const cupAt = {}, opened = (l) => (l.biz && l.biz.open != null ? l.biz.open : -Infinity);
    (p.rt || []).forEach((r) => { const l = T.L[r[0]]; if (l && (l.k === 'diner' || l.k === 'cafe') && r[3] < end) cupAt[r[0]] = (cupAt[r[0]] || 0) + yrs(Math.max(r[3], here0, opened(l)), end) * 52.18 * bits(r[1]) * 2; });
    (T.G || []).forEach((g) => { if (g.k !== 'coffee' || g.gone || g.m.indexOf(p.id) < 0 || !(g.since < end) || !ST.X.gplace) return; const pl = ST.X.gplace(g), l = pl >= 0 ? T.L[pl] : null; if (l) cupAt[pl] = (cupAt[pl] || 0) + yrs(Math.max(g.since, here0, opened(l)), end) * 52.18 * 5 * 2; });
    let cupPl = -1; Object.keys(cupAt).forEach((k) => { if (cupPl < 0 || cupAt[k] > cupAt[cupPl] || (cupAt[k] === cupAt[cupPl] && +k < cupPl)) cupPl = +k; });
    const cups = cupPl >= 0 ? cupAt[cupPl] : 0; let cupKept = 0;
    kept.usual.forEach((e) => { if (e.p === cupPl && e.d <= end) cupKept++; });
    if (Math.max(cupKept, Math.round(cups)) >= 2) lines.push({ k: 'coffee', n: Math.max(cupKept, Math.round(cups)), kept: cupKept, al: true, pl: cupPl, what: nameIn(T.L[cupPl], end) });
    // Sundays in church: the faithful go every Sunday (as ST.whereIs sends them), from the age of five or the year they came.
    const cgk = p.d || p.aw ? ST.cgOf(p) : ST.goes(T, p, T.day, 52), ch = ST.churchLot(T, cgk === 1 ? 1 : 0);
    // (S9-A: the ones their household's church really sees most Sundays; the dead by their own faith.)
    if (p.d || p.aw ? p.t[ST.D.TR.faith] > 52 : ST.goes(T, p, T.day, 52) >= 0) { const from = Math.max(here0, p.b + 5 * YR), n = Math.round(yrs(from, end) * 52.18); if (n > 0) lines.push({ k: 'church', n: n, kept: 0, al: false, pl: ch ? ch.i : -1, what: 'church' }); }
    // Miles to work out of town: there and back each working day since the commute began.
    // The light save forgets the commute of someone dead 30 years (ST.packLight): so does this, either way.
    if (p.st === 'commute' && p.com && p.com.since < end && !(p.d && T.day - p.d > ST.LONG)) { const mi = Z.MILES[p.com.town] || 20, n = Math.round(yrs(p.com.since, end) * YR * DPW * mi * 2); if (n > 0) lines.push({ k: 'commute', n: n, kept: 0, al: false, pl: -1, what: p.com.town }); }
    // The other usuals: nights at the bar, Sundays at a grave, evening walks with the dog.
    (p.rt || []).forEach((r) => {
      const l = T.L[r[0]]; if (!l || r[3] >= end) return; const n = Math.round(yrs(r[3], end) * 52.18 * bits(r[1])), k = r[5] === 'grave' ? 'grave' : r[5] === 'dog' ? 'dog' : l.k === 'bar' ? 'bar' : null;
      if (k && n > 0) lines.push({ k: k, n: Math.max(n, kept.usual.filter((e) => e.p === r[0] && e.d <= end).length), kept: kept.usual.filter((e) => e.p === r[0] && e.d <= end).length, al: true, pl: r[0], what: nameIn(l, end) });
    });
    const fun = kept.funeral.filter((e) => e.d <= end).length;
    if (fun) lines.push({ k: 'funerals', n: fun, kept: fun, al: true, pl: -1, what: '' });
    // Dishes taken to a house after a death (S7-B, the D17 back-edit): p.pie counts them all (the past keeps few of its
    // soups), the kept ones say at least as many; a day gone by counts only those on record by then.
    const pk = kept.pie.filter((e) => e.d <= end).length, pie = end >= T.day ? Math.max(p.pie || 0, pk) : pk;
    if (pie >= 2) lines.push({ k: 'pies', n: pie, kept: pk, al: true, pl: -1, what: '' });
    // School: about 180 days a year from six to eighteen, the years they lived here.
    const sFrom = Math.max(here0, p.b + 6 * YR), sTo = Math.min(end, p.b + 18 * YR), sch = T.L.find((l) => l.k === 'school');
    if (sTo > sFrom) { const n = Math.round(yrs(sFrom, sTo) * 180); if (n > 0) lines.push({ k: 'school', n: n, kept: 0, al: false, pl: sch ? sch.i : -1, what: 'school' }); }
    // Every life has these: days in town, birthdays here, hours asleep.
    const days = Math.max(0, Math.floor(end - here0));
    // The first families came with the town itself (as the obituary says), so theirs count from its first day.
    lines.push({ k: 'days', n: days, kept: 0, al: false, pl: -1, what: T.name || 'town', base: 1, found: !p.nat && p.arr != null && T.founded && p.arr <= ST.dnum(T.founded, 3, 1) ? 1 : 0 });
    const bd = Math.max(0, Math.floor((end - p.b) / YR) - Math.floor((here0 - p.b) / YR));
    if (bd > 0) lines.push({ k: 'birthdays', n: bd, kept: 0, al: false, pl: -1, what: '', base: 1 });
    const kid = Math.min(days, Math.max(0, Y18 - here0)), sleep = Math.round(kid * 10 + (days - kid) * 7.5);
    if (sleep > 0) lines.push({ k: 'sleep', n: sleep, kept: 0, al: false, pl: -1, what: '', base: 1 });
    // A little one: about seven diapers a day under three, so a baby's numbers make three lines too.
    const nap = Math.round(Math.min(end, p.b + 3 * YR) - Math.max(p.b, here0)) * 7;
    if (end - p.b < 3 * YR && nap > 0) lines.push({ k: 'diapers', n: nap, kept: 0, al: false, pl: -1, what: '', base: 1 });
    return out;
  };
  // Each count is at least the number of kept events it stands on, a whole number, not after the day, and asking twice
  // gives the same.
  Z.CHECK.counts = (T, out) => {
    if (!out || !out.lines) return 'no counts';
    for (let i = 0; i < out.lines.length; i++) {
      const x = out.lines[i];
      if (!(x.n >= 0) || x.n !== Math.round(x.n)) return x.k + ' is not a whole number: ' + x.n;
      if (x.n < (x.kept || 0)) return x.k + ' counts ' + x.n + ', fewer than its ' + x.kept + ' kept events';
    }
    const p = T.P[out.id];
    if (p) {
      const fun = T.E.filter((e) => e.k === 'funeral' && e.d <= (p.d ? Math.min(out.day, p.d) : out.day) && e.w.indexOf(p.id) > 0).length, f = out.lines.find((x) => x.k === 'funerals');
      if (fun && (!f || f.n < fun)) return 'funerals attended ' + (f ? f.n : 0) + ', the town keeps ' + fun;
      ckIdx = null; if (JSON.stringify(Z.counts(T, p, out.day)) !== JSON.stringify(out)) return 'asked twice, the counts differ';
    }
    return null;
  };
  Z.LIST.push(['counts', (T, s, day) => ((s.kind || 'p') === 'p' && T.P[s.id] ? Z.counts(T, T.P[s.id], day) : { lines: [] })]);

  // ---------- What people say (D21, S6-C) ----------
  // Z.sayAbout(T, p, day): up to five people who know p in different ways each say one line, from what that speaker
  // knows and believes: their closest friend, their worst enemy, someone they work with, a relative and someone who
  // only heard the talk. A line about a story carries the speaker's own stance on it (believes, doubts, won't believe
  // it, R9) and says it the way they hold it, even when it is not true (wrong: the page says Only you know). Otherwise
  // the name that stuck to p (R27), the family name (R26) or how the speaker feels. Never a secret the speaker does not
  // hold. Display only: never rolls, never writes. { id, day, lines: [{ id, role, t, r, stance, wrong }] }.
  const SAYROLE = ['friend', 'enemy', 'work', 'kin', 'heard', 'nb']; // (nb only when nobody only heard the talk)
  const okSpk = (T, q, p, day) => !!q && q !== p && !q.d && !q.aw && !q.jail && day - q.b >= 5113; // 14 and up
  // The story about p that q tells: live talk they hold, and with old (an enemy, someone who only heard the talk) the
  // old talk they still think about (q.ko).
  const storyOf = (T, q, p, old) => {
    const list = (q.kn || []).concat(old && q.ko ? q.ko : []); if (!list.length) return null; let best = null;
    for (let i = 0; i < list.length; i++) {
      const r = T.R[list[i]]; if (!r || r.dead || (r.old && !old)) continue; const ver = r.kn[q.id]; if (ver == null || !r.v[ver] || r.v[ver].w.indexOf(p.id) < 0) continue;
      if (r.ab.indexOf(q.id) >= 0) continue; // their own story is not theirs to tell
      if (!best || (ST.SEV[r.k] || 5) > (ST.SEV[best[0].k] || 5)) best = [r, ver];
    }
    return best;
  };
  const SAYW = {
    believes: (t) => [t + '. Everybody knows it.', 'You heard? ' + t + '.', t + '. I’d bet money on it.'],
    doubts: (t) => ['People say ' + t + '. I don’t know.', 'Supposedly ' + t + '. I’m not so sure.'],
    refuses: (t) => ['Some people say ' + t + '. It isn’t true.', 'I don’t care what they say. It isn’t true.']
  };
  const lower1 = (t) => t.replace(/^The /, 'the ');
  Z.sayAbout = (T, p, day) => {
    const out = { id: p ? p.id : -1, day: day, lines: [] }; if (!p || p.d || p.aw) return out;
    const used = {}; used[p.id] = 1;
    const pick = (role, list) => { const c = list.filter((q) => okSpk(T, q, p, day) && !used[q.id]); if (!c.length) return null; const q = role === 'heard' || role === 'work' || role === 'kin' ? Z.pick(c, 'say', role, p.id, ST.year(day)) : c[0]; used[q.id] = 1; return q; };
    const ties = Object.keys(p.r).map((k) => [T.P[+k], p.r[k]]).filter((x) => x[0]);
    const byAff = ties.filter((x) => x[0].r[p.id]).sort((a, b) => b[0].r[p.id][0] - a[0].r[p.id][0] || a[0].id - b[0].id);
    const sp = {};
    sp.friend = pick('friend', byAff.filter((x) => x[0].r[p.id][0] > 30 && !ST.kin(x[0], p) && x[0].id !== p.sp).map((x) => x[0]));
    sp.enemy = pick('enemy', byAff.slice().reverse().filter((x) => x[0].r[p.id][0] < -20 || x[0].r[p.id][4]).map((x) => x[0]));
    const job = p.job && T.L[p.job.pl] && T.L[p.job.pl].biz ? T.L[p.job.pl].biz.staff.map((id) => T.P[id]) : [];
    sp.work = pick('work', job);
    sp.kin = pick('kin', p.pa.concat(p.kids).concat(p.sp >= 0 ? [p.sp] : []).concat(ST.sibs ? ST.sibs(p) : []).map((id) => (id >= 0 ? T.P[id] : null)).filter((q) => q));
    // Someone who only heard talk about them: holds a story about p, hardly knows them.
    const heard = [];
    (T.R || []).forEach((r) => { if (r.dead || r.ab.indexOf(p.id) < 0) return; for (const k in r.kn) { const q = T.P[+k]; if (q && (!r.old || (q.ko && q.ko.indexOf(r.i) >= 0)) && (!q.r[p.id] || Math.abs(q.r[p.id][0]) < 15) && heard.indexOf(q) < 0) heard.push(q); } });
    heard.sort((a, b) => a.id - b.id);
    sp.heard = pick('heard', heard);
    // Nobody who only heard talk: someone from next door who hardly knows them says what they know of the name.
    if (!sp.heard && ST.nbAdults) sp.nb = pick('nb', ST.nbAdults(p).filter((q) => !q.r[p.id] || Math.abs(q.r[p.id][0]) < 25).sort((a, b) => a.id - b.id));
    const fn = p.fn, nm = ST.full(p), him = ST.pro(p, 'him'), he = ST.pro(p, 'he');
    SAYROLE.forEach((role) => {
      const q = sp[role]; if (!q) return;
      const v = (list, n) => Z.pick(list, 'sayl', role, q.id, p.id, n || 0);
      const a = q.r[p.id] ? q.r[p.id][0] : 0;
      const st = storyOf(T, q, p, role === 'heard' || role === 'enemy');
      const line = { id: q.id, role: role, t: '', r: -1, stance: null, wrong: false };
      // A story: whoever only heard the talk and an enemy always tell theirs; anyone who doubts it or won't believe it
      // says so; the rest only something that matters (ST.SEV 5 and up).
      const stance0 = st ? (ST.stanceOf ? ST.stanceOf(q, st[0]) : 'believes') : null;
      if (st && (role === 'heard' || role === 'enemy' || stance0 !== 'believes' || (ST.SEV[st[0].k] || 5) >= 5)) {
        const r = st[0], ver = st[1], stance = stance0;
        line.r = r.i; line.stance = stance; line.wrong = r.v[ver].tw === 2 || !!(r.x && r.x.unproven);
        if (r.old && stance === 'believes') line.t = v(['Back in ' + ST.year(r.born) + ', ' + lower1(ST.oldText(r, ver)) + '. People don’t forget.', 'Folks still remember ' + ST.year(r.born) + '. ' + ST.oldText(r, ver) + '.']);
        else {
          const near = role === 'kin' || role === 'friend', said = near && stance === 'believes' ? ((t) => [t + '. I wish it weren’t so.', t + '. We all know it.']) : SAYW[stance];
          line.t = v(said(lower1(r.old ? ST.oldText(r, ver) : ST.rumorText(r, ver))).map((t) => t.charAt(0).toUpperCase() + t.slice(1)));
        }
      } else if (p.tag && ST.tagWords && role !== 'kin' && role !== 'friend' && ST.tagPts(q, p, 1)) {
        const w = ST.tagWords(p.tag, p); if (w) line.t = 'That’s ' + nm + '. ' + w[1];
      }
      if (!line.t) {
        // What is between them on record: a favour p did them, a grudge with its year.
        const fe = p.fe && p.fe[q.id], gr = q.why['grudge' + p.id], ge = gr != null ? T.ei[gr] : null;
        const pg = p.why['grudge' + q.id], pge = pg != null ? T.ei[pg] : null, pub = (e) => e && e.d <= day && !(e.x && e.x.s);
        if ((role === 'kin' || role === 'friend') && pub(pge)) line.t = v(['We had a falling-out in ' + ST.year(pge.d) + '. I hope ' + he + ' forgives me someday.', 'Things haven’t been right between us since ' + ST.year(pge.d) + '. That’s on me.']);
        else if ((role === 'friend' || role === 'work') && fe && a > 0) line.t = v([fn + ' was there for me when I needed it.', 'I still owe ' + fn + ' one.', fn + ' helped me out once. I don’t forget a thing like that.']);
        else if (role === 'enemy' && ge && ge.d <= day && !(ge.x && ge.x.s && ge.w.indexOf(q.id) < 0)) line.t = v(['Not since ' + ST.year(ge.d) + '. I haven’t forgotten.', 'We haven’t been right since ' + ST.year(ge.d) + '.', 'Ask anybody what happened in ' + ST.year(ge.d) + '.']);
        else if (role === 'friend') line.t = v(['Best friend I’ve got.', 'I’d do anything for ' + fn + '.', fn + '? One of the good ones.', 'You won’t find better than ' + fn + '.']);
        else if (role === 'enemy') line.t = (q.r[p.id] && q.r[p.id][4]) ? v(['We don’t speak. That’s all I’ll say.', 'Don’t get me started on ' + fn + '.']) : v(['Don’t get me started on ' + fn + '.', 'I keep my distance from ' + him + '.', 'Let’s just say we don’t see eye to eye.']);
        else if (role === 'work') line.t = a > 20 ? v(['Good to work with. Shows up.', fn + ' pulls ' + ST.pro(p, 'his') + ' weight.']) : a < -10 ? v(['Does the least ' + he + ' can get away with.', 'I don’t say much to ' + him + ' at work.']) : v(['Keeps to ' + ST.pro(p, 'himself') + ' at work.', 'Does the job.']);
        else if (role === 'kin') { const rel = ST.relLabel ? ST.relLabel(q, p) : ''; line.t = (rel && !/^(Knows|Neighbor)/.test(rel) ? 'That’s my ' + rel.toLowerCase().replace(/^late /, '') + '. ' : '') + (a > 30 ? v(['Proud of ' + him + '.', 'I worry about ' + him + ' some.', 'Wouldn’t trade ' + him + ' for anything.']) : a < -10 ? v(['We don’t talk much these days.', 'Family is family. That’s all.']) : v(['We get along.', 'Family. You know how it is.'])); }
        else if (role === 'nb') {
          const f = ST.W && ST.W.famName ? ST.W.famName(p) : null;
          line.t = f && f.s >= 8 ? v(['Lives just down from us. The ' + p.bn + 's are good people.', 'Waves when ' + he + ' goes by. Good family, the ' + p.bn + 's.']) : f && f.s <= -8 ? v(['Lives next door. You know how the ' + p.bn + 's are.', 'We keep to our side of the fence.']) : v(['Lives next door. Keeps to ' + ST.pro(p, 'himself') + ', mostly.', 'I see ' + him + ' over the fence now and then. Seems all right.']);
        } else {
          const f = ST.W && ST.W.famName ? ST.W.famName(p) : null;
          line.t = f ? (f.s >= 8 ? 'The ' + p.bn + 's? Good people, always have been.' : f.s <= -8 ? 'You know how the ' + p.bn + 's are.' : 'Don’t really know ' + him + '. ' + p.bn + ', isn’t it?') : 'Don’t really know ' + him + '.';
        }
      }
      line.t = Z.say(q, line.t, { seed: day, flat: line.r >= 0 }); // (in their own way, D26)
      out.lines.push(line);
    });
    return out;
  };
  // Each story line is the speaker's own: they hold that story, in the stance they say it with; no line from a secret
  // event the speaker was not part of.
  Z.CHECK.sayAbout = (T, out) => {
    if (!out || !out.lines) return 'no lines';
    for (let i = 0; i < out.lines.length; i++) {
      const x = out.lines[i], q = T.P[x.id]; if (!q) return 'a speaker who is nobody';
      if (x.r >= 0) {
        const r = T.R[x.r]; if (!r || r.kn[q.id] == null) return q.fn + ' tells a story ' + ST.pro(q, 'he') + ' never heard';
        const st = ST.stanceOf ? ST.stanceOf(q, r) : 'believes'; if (st !== x.stance) return q.fn + ' says it as ' + x.stance + ' but ' + st;
      }
      if (!x.t) return 'an empty line';
    }
    const ids = out.lines.map((x) => x.id); if (ids.some((id, i) => ids.indexOf(id) !== i)) return 'one speaker twice';
    return null;
  };
  Z.LIST.push(['sayAbout', (T, s, day) => ((s.kind || 'p') === 'p' && T.P[s.id] ? Z.sayAbout(T, T.P[s.id], day) : { lines: [] })]);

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

  // ---------- How two people talk to each other (D24, S2-C) ----------
  // Z.register(a, b, day): how a speaks to b. { k, call, pet } with k one of
  //   tender  (husband and wife, or dating, love over 60),
  //   careful (a peace made, or a hand held out, between them in the last three years),
  //   curt    (love under -10, or a marriage gone cold: love under 20),
  //   formal  (over 25 years apart, not family, trust under 40: "Mr. Eads"),
  //   teasing (love over 40 and both outgoing),
  //   plain.
  // call: what a calls b ("Mr. Eads", "Gary", "Mom"); pet: a couple's pet name ("Hon"), kept while love stays at 30 or
  // more. The love and trust are as they stand now; the years, the marriage and the peace are as they were on the day.
  // Pure, display only: never rolls, never writes.
  const PETS = ['Hon', 'Babe', 'Sweetheart', 'Darlin’', 'Sugar', 'Love'];
  const peaceWithin = (T, a, b, day) => {
    const E = T.E;
    for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (e.d > day) continue; if (e.d < day - 1096) break; if ((e.k === 'peace' || e.k === 'peaceoffer') && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0) return e; }
    return null;
  };
  Z.register = (a, b, day) => {
    const T = ST.T; if (!a || !b || a === b) return null;
    if (day == null) day = T.day;
    const r = a.r[b.id], aff = r ? r[0] : 0, tr = r ? r[1] : 0, k0 = ST.kin(a, b), adultA = day - a.b >= 6574, adultB = day - b.b >= 6574;
    const wed = a.sp === b.id && (!a.ms || a.ms <= day), dating = a.dt === b.id && (!a.dts || a.dts <= day), couple = wed || dating;
    const pet = couple && aff >= 30 && adultA && adultB ? Z.pick(PETS, 'pet', Math.min(a.id, b.id), Math.max(a.id, b.id), a.id) : '';
    const parent = a.pa.indexOf(b.id) >= 0, child = b.pa.indexOf(a.id) >= 0;
    let k = 'plain';
    if (couple && aff > 60) k = 'tender';
    else if (peaceWithin(T, a, b, day)) k = 'careful';
    else if (aff < -10 || (wed && aff < 20)) k = 'curt';
    else if (!k0 && Math.abs(a.b - b.b) > 9131 && tr < 40) k = 'formal';
    else if (aff > 40 && a.t[ST.D.TR.soc] > 55 && b.t[ST.D.TR.soc] > 55) k = 'teasing';
    // A son or daughter grown and on the outs with a parent calls them by their first name.
    let call = b.fn;
    if (parent) call = adultA && adultB && k === 'curt' ? b.fn : b.sex === 'f' ? 'Mom' : 'Dad';
    else if (k === 'formal' && b.b < a.b) call = (b.sex === 'f' ? (b.sp >= 0 || b.wid != null || b.ex.length ? 'Mrs. ' : 'Miss ') : 'Mr. ') + b.ln;
    else if (child && !adultB) call = b.nk || b.fn;
    return { k: k, call: call, pet: pet };
  };
  // A line a might say to b in that register: "Hon, did you eat?" / "Did you eat." / "Morning, Mr. Eads."
  Z.regLine = (a, b, g, day) => {
    if (!g) return '';
    const couple = a.sp === b.id || a.dt === b.id, home = couple || (a.hh === b.hh && a.hh >= 0);
    if (home) {
      if (g.k === 'tender') return (g.pet || g.call) + ', did you eat?';
      if (g.k === 'curt') return g.call + '. There’s a plate in the oven.';
      if (g.k === 'careful') return g.call + '. I made enough for two, if you want it.';
      if (g.k === 'teasing') return 'You ate all of it again, didn’t you, ' + g.call + '?';
      return g.pet ? g.pet + ', there’s supper on the stove.' : 'Did you eat?';
    }
    if (g.k === 'formal') return 'Morning, ' + g.call + '.';
    if (g.k === 'curt') return g.call + '.';
    if (g.k === 'careful') return g.call + '. Good to see you.';
    if (g.k === 'teasing') return 'Well, look what the cat dragged in.';
    if (g.k === 'tender') return (g.pet || g.call) + '. There you are.';
    return 'Hi, ' + g.call + '.';
  };
  Z.REGWORD = { tender: 'tender', careful: 'careful with each other', curt: 'short with each other', formal: 'formal', teasing: 'always teasing', plain: '' };
  // The register at up to three dates of a tie, oldest first, each where it changed: [[year, line, kind]]. Display only.
  Z.regStory = (a, b, day) => {
    const T = ST.T, r = a.r[b.id]; if (!r) return [];
    const both18 = Math.max(a.b, b.b) + 6574, t0 = Math.max(r[2] || 0, both18, a.ms && a.sp === b.id ? a.ms : 0);
    if (t0 > day) return [];
    const ds = [t0, Math.round((t0 + day) / 2), day], out = []; let last = '';
    ds.forEach((d) => { const g = Z.register(a, b, d); if (!g) return; const l = Z.regLine(a, b, g, d), key = g.k + '|' + g.pet + '|' + g.call; if (key === last) return; last = key; out.push([ST.year(d), l, g.k === 'plain' && g.pet ? 'pet' : g.k]); });
    return out;
  };
  // The tie story gets "How they talk" (and the day a grown child started using a first name).
  const tieMore0 = ST.tieMore;
  ST.tieMore = (a, b, now, F, add) => {
    if (tieMore0) tieMore0(a, b, now, F, add);
    if (a.d || b.d || now.day - a.b < 4748 || now.day - b.b < 4748) return;
    // Only when they have a way of talking of their own, or it changed over the years (not a plain “Hi, Bonnie.”).
    const st = Z.regStory(a, b, now.day); if (!st.length || (st.length === 1 && st[0][2] === 'plain')) return;
    add('How they talk: ' + st.map((x) => (st.length > 1 ? x[0] + ' ' : '') + '“' + (ST.W && ST.W.adult ? ST.W.adult(x[1]) : x[1]) + '”').join(' / '));
    if (a.pa.indexOf(b.id) >= 0) { const g = Z.register(a, b, now.day); if (g.call === b.fn) { const gr = a.why['grudge' + b.id], gy = gr != null && ST.T.ei[gr] ? ST.year(ST.T.ei[gr].d) : ST.year(a.b + 6574); add(a.fn + ' started calling ' + (b.sex === 'f' ? 'Mom' : 'Dad') + ' “' + b.fn + '” in ' + gy + '.', gr); } }
  };
  // ---------- everyone talks like themselves (D26, S12-B) ----------
  // Z.voice(p): how a person talks, from hashes of who they are (nothing saved), the same every time they open their mouth:
  //   say   the saying they come back to [words, 0 opens a line or 1 closes one], and from: the parent they have it from
  //   call  what they call people ("hon", "bud"), or '' for someone who uses names; cfrom: the parent they have it from
  //   yes, no    how they say so
  //   slang the word for something good that stuck when they were sixteen (ST.slang)
  //   reg   [saying, yes, town] of someone who came from somewhere else (p.from, D.VOICE.town), or null
  //   sw    how they swear: 0 not at all, 1 a hell now and then, 2 often, 3 like a sailor
  // Families sound alike: about half of all children take the saying or the word for people of the parent who shared a
  // roof with them the longest, who may have it from theirs.
  const VB = () => ST.D.VOICE;
  const VMK = { T: null, m: null };
  // The parent a child grew up with the longest (until eighteen): death, leaving, and who kept them after a divorce.
  const raisedBy = (T, p) => {
    const a = p.pa[0] >= 0 ? T.P[p.pa[0]] : null, b = p.pa[1] >= 0 ? T.P[p.pa[1]] : null; if (!a || !b) return a || b;
    const end = p.b + 6574, till = (q) => Math.min(end, q.d || end, q.aw || end); let ta = till(a), tb = till(b);
    if (a.ex && a.ex.indexOf(b.id) >= 0) { const e = T.E.find((x) => x.k === 'custody' && x.d < end && x.w.indexOf(p.id) >= 0 && x.w.indexOf(p.id) < x.w.length - 2); if (e) { if (e.w[e.w.length - 2] === a.id) tb = Math.min(tb, e.d); else ta = Math.min(ta, e.d); } }
    return ta === tb ? (ST.hashK(T.seed, p.id, 'raised') < 0.5 ? a : b) : ta > tb ? a : b;
  };
  Z.voice = (p) => {
    const T = ST.T; if (VMK.T !== T || VMK.n !== T.P.length + ':' + T.day) { VMK.T = T; VMK.n = T.P.length + ':' + T.day; VMK.m = {}; }
    if (VMK.m[p.id]) return VMK.m[p.id];
    const V = VB(), h = (k) => ST.hashK(T.seed, p.id, 'voice', k), from = (L, k) => L[Math.floor(h(k) * L.length)], y = ST.year(p.b), own = y < 1950 ? V.say.concat(V.old) : y >= 1984 ? V.say.concat(V.young) : V.say;
    const v = { say: from(own, 'say'), from: -1, call: h('names') < (p.sex === 'f' ? 0.7 : 0.6) ? from(p.sex === 'f' ? V.callf : V.callm, 'call') : '', cfrom: -1, yes: from(V.yes, 'yes'), no: from(V.no, 'no'), slang: '', reg: null, sw: 0 };
    const par = raisedBy(T, p), pv = par ? Z.voice(par) : null;
    if (pv) {
      const k = h('kin'), word = pv.call && (par.sex === p.sex); // (a son does not call the men at the mill hon)
      if (k < 0.32 || (k < 0.56 && !word)) { v.say = pv.say; v.from = par.id; } else if (k < 0.56) { v.call = pv.call; v.cfrom = par.id; }
    }
    if (ST.slang) v.slang = from(ST.slang(p), 'slang');
    const r = p.from && V.town[p.from]; if (r) { v.reg = [V.from[r][0], V.from[r][1], p.from]; if (h('ryes') < 0.6) v.yes = V.from[r][1]; }
    if (p.t && T.day - p.b >= 6574) { const TR = ST.D.TR, s = p.t[TR.temper] * 0.6 - p.t[TR.trad] * 0.25 - p.t[TR.faith] * 0.35 + (p.drink >= 2 ? 24 : 0) + h('sw') * 40; v.sw = p.t[TR.faith] > 78 || (p.job && p.job.role === 'pastor') ? 0 : s < 26 ? 0 : s < 44 ? 1 : s < 58 ? 2 : 3; }
    return (VMK.m[p.id] = v);
  };
  // How freely p swears in front of these people: never where a child can hear and never in church; a person of the old
  // ways minds their mouth in front of the pastor, and anyone else holds back a little there.
  const swearFor = (T, p, v, co, pl) => {
    let s = v.sw; if (!s || (pl >= 0 && T.L[pl] && T.L[pl].k === 'church')) return 0;
    for (let i = 0; i < co.length; i++) { const q = co[i]; if (!q || q === p) continue; if (T.day - q.b < 6574) return 0; if (q.job && q.job.role === 'pastor') { if (p.t[ST.D.TR.trad] > 60) return 0; s = Math.min(s, 1); } }
    return s;
  };
  // What p calls the one they are talking to at the end of a line: a couple's pet name, Mom or Dad, Mr. Eads, the word they
  // have for everybody (grown-ups only, and a man's word only to a man), or the name. '' between two who do not get on.
  const callFor = (p, q, v, h) => {
    const T = ST.T, g = Z.register(p, q, T.day); if (!g || q.fn === p.fn || g.k === 'curt' || g.k === 'careful') return '';
    if (g.pet) return g.pet.toLowerCase(); if (g.call !== q.fn && g.call !== q.nk) return g.call;
    const both = T.day - p.b >= 6574 && T.day - q.b >= 6574;
    return both && v.call && (p.sex === 'f' || q.sex === 'm') && ST.kin(p, q) !== 'parent' && h < 0.75 ? v.call : q.fn;
  };
  // (A place or a street keeps its capitals at the front of a line, "The Clinic" loses the first: "Truth is, the school roof leaks".)
  const placeFirst = (t) => ST.T.L.some((l) => (l.n && !/^The /.test(l.n) && t.indexOf(l.n) === 0) || (l.st && !/^the /.test(l.st) && t.indexOf(l.st) === 0));
  const lowFirst = (t) => { if (/^(The|Will (you|it|they|he|she|we|that))\b/.test(t)) return t.charAt(0).toLowerCase() + t.slice(1); if (placeFirst(t)) return t; const w = (t.match(/^[A-Z][A-Za-z’'.-]*/) || [''])[0], w0 = w.replace(/[’'].*$|\.$/, ''); return !w0 || /^(I|I’m|I’d|I’ll|I’ve)$/.test(w) || (bigWord(w0) && !/’(t|ll|re|ve|d|m)$/.test(w)) ? t : t.charAt(0).toLowerCase() + t.slice(1); };
  Z.lowFirst = lowFirst;
  const front = (o, t) => (/, $/.test(o) ? o + lowFirst(t) : o + t);
  const GOOD = /^(Good for them|Good for you|Good\. Real good|Now that’s something|Who says that)\.( |$)/;
  // Z.say(p, line, o): the one way a quote, a talk line or a card on the board is put into words: the line as p would say
  // it. o: { to: who hears it, co: everyone else who does, pl: where, seed, flat: a hard or careful line (only what they
  // call each other is added), plain: written down, nothing added, prev: what was said just before (a "No kidding" only ever answers something), used: {} (one talk's memory, so nobody comes back to
  // the same saying twice in it) }. Ends in W.adult, so with Grown-up content off no strong word is left. Never rolls.
  // (A thing that simply happened is not a matter of how somebody sees it: used.fact.)
  const OPINION = /^(The way I see it|If you ask me|To be fair|Truth is|Not going to lie|I’ll say this much|Here’s the thing)$/;
  Z.say = (p, line, o) => {
    o = o || {}; let t = String(line || ''); if (!t || o.plain || !p || !p.t || !p.pa || !ST.T.P[p.id]) return adultW(t);
    const T = ST.T, v = Z.voice(p), sd = o.seed || 0, u = o.used || {}, h = (k) => ST.hashK(T.seed, p.id, sd, t.length, k), co = (o.to ? [o.to] : []).concat(o.co || []), child = T.day - p.b < 4748; if (child) return adultW(t);
    let end = false;
    if (!o.flat) {
      // Yes and no in their own way; something good in the word they had for it at sixteen.
      t = t.replace(/^Yes([.,]) ?/, (m, c) => v.yes + c + (m.slice(-1) === ' ' ? ' ' : '')).replace(/^No\. /, () => (h('no') < 0.5 ? v.no + '. ' : 'No. '));
      if (v.slang && GOOD.test(t) && h('good') < (T.day - p.b < 10000 ? 0.6 : 0.12)) t = t.replace(GOOD, (m, a, c) => 'That’s ' + v.slang + '.' + c);
      const s1 = t.split(/(?<=[.?!]) /)[0], open = t.length >= 18 && !/\?$/.test(s1) && !/^(And|But|So|Yes|Yep|No|Nope|Nah|Well|Oh|Hey|Look|Thank|Sorry|I’m sorry|Don’t|Please|You heard|What|Honestly|I swear|I mean|Truth|Here|Good|Better|Not|Like|Home|Best|Nice|Bills|Yep|Same|Every|Later|Never|Then|Guess|Did|Congratulations|Word|We lost|It’s over|It’s final|I know|I heard|I saw|I was there)\b/.test(t) && !/^[0-9$]/.test(t), sw = swearFor(T, p, v, co, o.pl == null ? -1 : o.pl), r = h('open');
      const say = v.say, opens = say[1] === 0;
      if (open && opens && !u['s' + p.id] && r < 0.15 && !(u.fact && OPINION.test(say[0]))) { u['s' + p.id] = 1; t = front(say[0] + (/^I (swear|mean)$|Honestly/.test(say[0]) || !/^(I’ll tell you what|Here’s the thing)$/.test(say[0]) ? ', ' : '. '), t); }
      else if (open && v.reg && o.prev && !/\?$/.test(o.prev) && r < 0.2 && !u['r' + p.id]) { u['r' + p.id] = 1; t = v.reg[0] + '. ' + t; }
      else if (open && r > 0.2 && r < 0.2 + sw * 0.06 && !(o.to && (p.sp === o.to.id || p.dt === o.to.id)) && !u['w' + p.id]) { u['w' + p.id] = 1; const L = VB().swear[sw]; t = front(L[Math.floor(h('which') * L.length)], t); }
      else if (open && !sw && p.t[ST.D.TR.trad] > 55 && r > 0.4 && r < 0.44) t = front(VB().mild[Math.floor(h('which') * 4)], t);
      else if (!opens && !u['s' + p.id] && t.length >= 18 && /[^.]\.$/.test(t) && r > 0.86) { u['s' + p.id] = 1; t += ' ' + say[0]; end = true; }
    }
    // Who they are talking to, on the end of the last sentence: short enough, no name or comma in it already.
    if (o.to && !end && h('call') < (o.flat ? 0.16 : 0.2) && !u['c' + p.id]) {
      const c = callFor(p, o.to, v, h('name')), m = /^((?:.*[.?!] )?)([^.?!]+)([.?])$/.exec(t), last = m ? m[2] : '';
      if (c && m && last.length > 5 && last.length < 52 && !/[,“”:]/.test(last) && !/[A-Z][^ ]*$/.test(last) && t.indexOf(o.to.fn) < 0 && t.indexOf(c) < 0 && !/(^|[.?!] )(Mm-hm|Uh-huh)/.test(last)) { u['c' + p.id] = 1; t = m[1] + last + ', ' + c + m[3]; }
    }
    return adultW(t);
  };
  // With Grown-up content off no strong word is left in anything anybody says; with it on, none where a child can hear.
  Z.CHECK.voice = (T, o) => {
    if (!o || o.none) return null; const strong = new RegExp('\\b(' + ST.D.STRONG.map((x) => x[0]).join('|') + ')\\b', 'i');
    if (!o.v || !o.v.say || !o.v.yes) return 'someone with no voice';
    for (const x of o.off) if (strong.test(x)) return 'a strong word with Grown-up content off: ' + x;
    for (const x of o.kid) if (strong.test(x)) return 'a strong word in front of a child: ' + x;
    for (const x of o.off.concat(o.kid, o.on)) if (/undefined|NaN|null|  | ,|,,|\.\.[^.]/.test(x)) return 'a line that reads wrong: ' + x;
    return null;
  };
  Z.LIST.push(['voice', (T, s, day) => {
    const p = (s.kind || 'p') === 'p' ? T.P[s.id] : null; if (!p || p.d || p.aw || T.day - p.b < 4748) return { none: 1 };
    const W = ST.W, L = ['There wasn’t a soul on the road that night.', 'I found something out of town. It’s a drive.', 'Good for them. I mean that.', 'Yes. Every one of them.'], q = T.P[T.live[(p.id * 7 + day) % T.live.length]], kid = T.P[T.live.find((i) => T.day - T.P[i].b < 6574)], soft0 = W ? W.softOn : false, f = (to) => { const out = []; for (let i = 0; i < 12; i++) out.push(Z.say(p, L[i % 4], { to: to, seed: day + i })); return out; };
    try { if (W) W.softOn = true; const off = W ? f(q) : []; if (W) W.softOn = false; return { v: Z.voice(p), off: off, on: f(q), kid: kid ? f(kid) : [] }; } finally { if (W) W.softOn = soft0; }
  }]);

  // Words always written with a capital: everyone's first and last names (kept per town and number of people), the
  // places and the days. Display only.
  const BIGW = ['Mom', 'Dad', 'God', 'Lord', 'Milford', 'Main', 'Christmas', 'Easter', 'Thanksgiving', 'Mr', 'Mrs', 'Miss', 'Dr', 'Doc',
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let bigK = null, bigS = null;
  const bigWord = (w) => {
    const T = ST.T;
    if (!bigS || bigK !== T || bigS.n !== T.P.length + T.L.length) {
      const m = {}; BIGW.forEach((x) => { m[x] = 1; });
      T.P.forEach((q) => { m[q.fn] = 1; m[q.ln] = 1; if (q.nk) m[q.nk] = 1; });
      T.name.split(' ').forEach((x) => { m[x] = 1; }); T.L.forEach((l) => { const x = /^([A-Z][a-z]+)’s\b/.exec(l.n || ''); if (x) m[x[1]] = 1; });
      bigK = T; bigS = { n: T.P.length + T.L.length, m: m };
    }
    return !!bigS.m[w];
  };
  // Talk: the first thing a says to b opens in their register ("Mr. Eads, ..." / "Hon, ...").
  const talk0 = ST.talk;
  if (talk0) ST.talk = (a, b, now, n, op) => {
    const o = talk0(a, b, now, n, op);
    if (!o || !o.lines || !o.lines.length || o.topic === 'A feud' || now.day - a.b < 4748 || now.day - b.b < 4748) return o;
    const i = o.lines.findIndex((l) => l.w === a.id); if (i < 0) return o;
    const g = Z.register(a, b, now.day); if (!g) return o; const L = o.lines[i], t = L.t;
    const lead = g.k === 'formal' ? g.call : g.k === 'tender' && g.pet ? g.pet : g.k === 'curt' && a.pa.indexOf(b.id) >= 0 ? g.call : '';
    // A line that opens with a number ("12163 days.") takes no lead; one that opens with a name or another word that is
    // always written large ("Jack called Sunday.") keeps its capital: "Missy. Jack called Sunday."
    if (!lead || !t || t.toLowerCase().indexOf(lead.toLowerCase()) >= 0 || /^[0-9$]/.test(t)) return o;
    const w0 = (t.match(/^[A-Z][A-Za-z’'.-]*/) || [''])[0].replace(/[’'].*$|\.$/, '');
    if (w0 && !/^(I|I’m|I’d|I’ll|I’ve)\b/.test(t) && !bigWord(w0)) L.t = lead + ', ' + t.charAt(0).toLowerCase() + t.slice(1);
    else L.t = lead + '. ' + t;
    return o;
  };

  // ---------- a talk on record, written out (S12-A, D25, D31) ----------
  // The town keeps its last 400 talks (T.tk, sim14.js): who, where, when, what about, what passed. Z.talk writes the words
  // from the record, so a talk on the screen is one that happened, and ends with what it changed.
  const jr = (t) => (t ? t.replace(/\b([JS]r)\.\.(?!\.)/g, '$1.') : t); // (one stop after "Jr." is enough)
  const nmF = { p: (id) => (ST.T.P[id] ? ST.full(ST.T.P[id]) : 'someone'), f: (id) => (ST.T.P[id] ? ST.T.P[id].fn : 'someone') };
  const cap1 = (t) => t.replace(/^./, (x) => x.toUpperCase());
  const lc1 = (t) => (/^(The|Things|Somebody|Someone) /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  const adultW = (t) => (ST.W && ST.W.adult ? ST.W.adult(t) : t);
  // A record's own name, so a screen can open the same talk again after older ones have been let go.
  Z.tkKey = (r) => r.slice(0, 7).join('.');
  Z.tkFind = (T, key) => { const L = T.tk || []; for (let i = L.length - 1; i >= 0; i--) if (Z.tkKey(L[i]) === key) return L[i]; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'misheard' && e.x.tk && Z.tkKey(e.x.tk) === key) return e.x.tk; } return null; }; // (one that was half heard is kept with its event, S12-C)
  const tkOut = (r, now) => r[0] < now.day || (r[0] === now.day && r[1] <= now.hour);
  // Who was at it: the two, or the circle's members (as they are now, the living and here).
  Z.tkWho = (T, r) => { if (r[4] >= 0) return [r[3], r[4]]; const g = T.G[r[9]], m = g ? g.m.filter((id) => id !== r[3] && ST.here(T.P[id])) : []; return [r[3]].concat(m); };
  // The talks on record so far, newest first: one person's, two people's that day, a place's that day.
  Z.talksOf = (T, id, now, max) => { const L = T.tk || [], out = []; for (let i = L.length - 1; i >= 0 && out.length < (max || 1e9); i--) { const r = L[i]; if (tkOut(r, now) && (r[3] === id || r[4] === id || (r[4] < 0 && Z.tkWho(T, r).indexOf(id) >= 0))) out.push(r); } return out.sort((a, b) => b[0] - a[0] || b[1] - a[1]); };
  Z.talksBy = (T, a, b, now) => { const L = T.tk || [], out = []; for (let i = L.length - 1; i >= 0 && L[i][0] === now.day; i--) { const r = L[i]; if (tkOut(r, now)) { const w = Z.tkWho(T, r); if (w.indexOf(a) >= 0 && w.indexOf(b) >= 0) out.push(r); } } return out.sort((x, y) => y[1] - x[1]); };
  Z.talksAt = (T, pl, now) => { const L = T.tk || [], out = []; for (let i = L.length - 1; i >= 0 && L[i][0] === now.day; i--) { const r = L[i]; if (r[2] === pl && tkOut(r, now)) out.push(r); } return out.sort((x, y) => (y[5] === 'small' ? 0 : 1) - (x[5] === 'small' ? 0 : 1) || y[1] - x[1]); };
  // "this morning at 8", "yesterday at noon", "Tuesday evening at 7"
  Z.tkWhen = (r, now) => {
    const h = r[1], n = now.day - r[0], part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening', at = h === 12 ? 'noon' : String(h % 12 || 12);
    if (h === 12) return (n <= 0 ? 'today' : n === 1 ? 'yesterday' : ST.DOW[ST.ymd(r[0]).dow]) + ' at noon';
    return (n <= 0 ? 'this ' + part : n === 1 ? 'yesterday ' + part : ST.DOW[ST.ymd(r[0]).dow] + ' ' + part) + ' at ' + at;
  };
  // A story about a girl under 18 expecting is never told out loud (D.TEENPREG).
  const hushR = (T, r) => { const e = T.ei[r.ev]; return r.k === 'pregnant' && (!e || (ST.teenPreg && ST.teenPreg(e)) || r.ab.some((id) => T.P[id] && r.born - T.P[id].b < 6574)); };
  const EVN = { robbery: 'the robbery', lostcustomer: 'the mill losing a customer', newcustomer: 'the mill’s new customer', board: 'the safety board at the mill', herdsick: 'the sickness in the barn', herdsale: 'the herd being sold', frost: 'the late frost', bigbuck: 'the big buck', estatesale: 'the estate sale', latepay: 'the late paychecks', hailstorm: 'the storm', coldsnap: 'the cold snap', soldout: 'the empty shelves', layoffs: 'the layoffs', shortweeks: 'the short weeks at the mill', fullweeks: 'full weeks at the mill', millnotice: 'the notice at the mill', millclosed: 'the mill closing', millreopen: 'the mill opening again', millaccident: 'the accident at the mill', strike: 'the strike', unionvote: 'the union vote', recession: 'hard times', election: 'the election', vote: 'the council vote', flood: 'the flood', tornado: 'the tornado', blizzard: 'the blizzard', fire: 'the fire', title: 'the championship', gtitle: 'the championship', fair: 'the fair', recordwx: 'the weather', drought: 'the drought', search: 'the search', lockdown: 'the lockdown', titlerun: 'the title run', season: 'the season', gteam: 'the girls’ team', gseason: 'the girls’ season', rivalry: 'the big game', coachfired: 'the coach being let go', countyrace: 'the county race', announce: 'who’s running', budget: 'the town budget', cuts: 'the cuts at town hall', cutback: 'the county cutting back', serviceloss: 'what the county took away', petition: 'the petition', recall: 'the recall', bypassprop: 'the bypass', bypassbuilt: 'the bypass', newstreet: 'the new street', staked: 'the new street', repaved: 'the paving', jubilee: 'the town’s birthday', capsule: 'the time capsule', millreprieve: 'the mill being saved', strikeover: 'the strike', nplant: 'the new plant', nplantopen: 'the new plant', millshift: 'the new shift at the mill', recovery: 'work coming back', dollaropen: 'the dollar store', lastwitness: 'the old days', outburst: 'the shouting in town', gasprices: 'the price of gas', bankbought: 'the bank being sold', bigbox: 'the big store on the highway', auction: 'the livestock auction', farmauction: 'the farm auction', pricewar: 'the price war', reunion: 'the class reunion', fairqueen: 'the fair queen', outage: 'the lights going out', heatwave: 'the heat', snowday: 'the snow', icestorm: 'the ice storm', fishkill: 'the dead fish in the creek', wellsdry: 'the wells going dry', creeklow: 'the creek', dryend: 'the rain at last', rooster: 'the rooster', pancake: 'the pancake breakfast', graduated: 'graduation', expand: 'the shop getting bigger', tablefight: 'the scene at Thanksgiving', fundraiser: 'the fundraiser', torch: 'the new volunteer', llseason: 'Little League' };
  const EVP = { calledpete: ' and that telephone call', frostkill: '’s tomatoes freezing', coyote: ' and the coyotes', caughtdrawer: ' getting caught with the money', windfall: ' coming into money', checked: ' knocking on the right door', cameback: ' coming home', betrayed: '’s secret getting out', lastofkind: ', and nobody like that again', pleasantview: ' going to Pleasant View', ranoff: ' running off', bday: '’s birthday', will: '’s will', outburst: ' losing it in public', harvestbee: '’s crop coming in', orphans: ' finding a home', scholarship: '’s scholarship', evicted: ' being put out', rescue: ' pulling somebody out of the water', separated: '’s marriage', breakup: '’s breakup', calledoff: ' calling off the wedding', reunited: ' getting back together', engaged: '’s engagement', wedanniv: '’s anniversary', funeral: '’s funeral', hurt: ' getting hurt', fell: '’s fall', wander: ' wandering off', fight: '’s fight', burglary: '’s break-in', badcheque: '’s name by the register', jailed: ' in jail', released: ' getting out of jail', dui: ' and the drunk driving', fender: '’s fender bender', dogbite: '’s dog', barking: ' and that dog next door', henskilled: '’s dog and the hens', claim: ' going to court', tookover: ' taking over the shop', handover: ' buying the shop', lastpayment: ' paying off the shop', barrule: '’s new rule at the bar', sideshop: '’s side shop', homeplace: ' and the family farm', boughtrent: ' buying a house to rent', spotted: ' spotting the fire', truckclip: '’s bike and the mill truck', promoted: '’s new job', retired: ' retiring', lastshift: '’s last day', boughthome: '’s new house', builthome: '’s new house', foreclosed: ' losing the house', soldtruck: '’s truck', benefit: '’s benefit supper', closed: '’s place closing', sold: ' selling the house', argue: '’s argument', farmback: ' and the old farm', chainbuy: ' selling the store', boughtout: ' selling to the town', farmsold: ' selling the fields', landsold: ' selling the land', farmauction: '’s farm auction', adoption: '’s adoption', arrived: ', new in town', movedin: ' moving in with family', offer: '’s offer from a college', champion: '’s blue ribbon', injured: '’s injury', buck: '’s buck', firstdeer: '’s first deer', walkedoff: ' walking off the job', fired: ' getting fired', passedover: ' being passed over', opened: '’s new shop', feud: '’s feud', found: ' being found', death: ' dying', diedaway: ' dying', wedding: '’s wedding', birth: ' being born', divorce: '’s divorce', charged: ' being charged', verdict: '’s trial', left: ' leaving', returned: ' coming home', crash: '’s wreck' };
  const evAbout = (T, id) => { const e = T.ei[id]; if (!e) return 'the town news'; if (EVN[e.k]) return EVN[e.k]; const p = T.P[e.w[0]], q = T.P[e.w[1]]; if (e.k === 'dating' && p && q) return p.fn + ' and ' + ST.full(q); if (e.k === 'cameback' && q) return ST.full(q) + ' coming home'; if (e.k === 'closed' && !p) return 'a place closing'; if (e.k === 'honored' && p) return 'the vote to name something for ' + ST.full(p); if (e.k === 'named') return 'the new name on the map'; return p ? (e.k === 'caring' && q ? ST.full(q) + ' looking after ' + p.fn : EVP[e.k] ? ST.full(p) + EVP[e.k] : 'news about ' + ST.full(p)) : 'the town news'; };
  const FAMK = { house: 1, debt: 1, windfall: 1 }; // stories about a whole family
  const ASKN = { ill: 'what the doctor said', job: 'a job', bank: 'the bank', court: 'the trial', vote: 'the union vote' };
  const one = (T, r, p) => (r[4] >= 0 && T.P[r[3]].fn === T.P[r[4]].fn ? ST.full(p) : p.fn); // (two of one name)
  // What a talk was about, in a few words: "about the layoffs".
  Z.tkAbout = (T, r) => {
    const x = r[8];
    switch (r[5]) {
      case 'news': { const u = T.R[r[6]]; if (!u) return 'something in town'; if (hushR(T, u)) return 'something they kept their voices down for'; if (u.k === 'mill') return 'the mill closing'; const b = r[4] >= 0 ? r[4] : r[8], v = u.v[u.kn[b]] || u.v[u.kn[r[3]]] || u.v[0], s = T.P[v.w[0]]; return !s ? 'the talk in town' : FAMK[u.k] ? 'the ' + s.ln + ' family' : ST.full(s); }
      case 'secret': return 'something private';
      case 'ask': { const s = T.P[x[3]], n = one(T, r, s); return x[0] === 'baby' ? 'how ' + n + ' is feeling' : ASKN[x[0]] || 'how ' + n + ' is doing'; }
      case 'worry': return 'what’s worrying ' + one(T, r, T.P[r[3]]);
      case 'event': return evAbout(T, x);
      case 'place': return ST.D.EVER[x] ? ST.D.EVER[x].n : 'this and that';
      case 'issue': return ST.askW(x[0]);
      case 'weather': return 'the weather';
    }
    return 'this and that';
  };
  const SKY = {
    t: [['Did you hear that thunder?', 'I counted to three between the flash and the bang.'], ['Some storm.', 'The lights flickered twice at our place.'], ['You get any of that wind?', 'It took my trash can to the neighbor’s.']],
    S: [['You dug out yet?', 'I found the car. That’s a start.'], ['That’s a lot of snow.', 'I shoveled it twice and it looks the same.'], ['How are the roads?', 'What roads?']],
    s: [['Snowing again.', 'It’s pretty till you have to shovel it.'], ['You got your boots?', 'By the door since November.'], ['It won’t stick.', 'You said that last time.'], ['The kids are praying for a day off.', 'So are the teachers.'], ['Smells like snow.', 'You’ve been saying that since Halloween.']],
    i: [['Watch that step. It’s all ice.', 'I walked here like a penguin.'], ['Roads are a sheet of glass.', 'I drove ten miles an hour the whole way.'], ['You salt your steps?', 'Twice.']],
    h: [['Hot enough for you?', 'I’m not going outside again till October.'], ['Did you sleep in that heat?', 'On the kitchen floor.'], ['Too hot to eat.', 'Never too hot for ice cream.']],
    c: [['My truck wouldn’t start.', 'Nothing starts in this cold.'], ['Cold enough for you?', 'My nose hairs froze.'], ['You leave the tap dripping?', 'All night. I’m not losing a pipe.']],
    r: [['Wet out there.', 'Good for the garden, anyway.'], ['You bring an umbrella?', 'It’s in the other car.'], ['Rain’s not letting up.', 'I can hear it in my gutters.'], ['It’s coming down sideways.', 'I ran from the truck and it didn’t help.'], ['I hung the wash out.', 'You didn’t.', 'I did.'], ['The creek likes this more than I do.', 'The ducks look happy.']],
    0: [['Nice enough out.', 'I’ll take it.'], ['Can’t complain about this weather.', 'You’ll find a way.'], ['Quiet sky.', 'That’s how I like it.'], ['Not a cloud.', 'Give it an hour.'], ['You could hang wash out today.', 'I did. Twice.'], ['A day like this, you forgive the rest of them.', 'Not all of them.']]
  };
  // What somebody has been putting off for a month, asked about over nothing in particular (S16-C, D8): half the times such a
  // talk would be about the weather. Never an apology owed, nor a bill.
  Z.listTalk = (r, b) => {
    const T = ST.T, h = b.hh >= 0 ? T.H[b.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (ST.hash(b.id, r[0], 77) > 0.5) return null;
    const g = (b.td || []).find((x) => (x[0] === 'gutter' || x[0] === 'cough' || x[0] === 'knee') && r[0] - x[1] > 21), q = !g && l && l.br && h.own && ST.adults(h)[0] === b ? l.br.find((x) => r[0] - x[1] > 28) : null; if (!g && !q) return null;
    const ends = ['It’s been on the list a while.', 'So is Christmas.', 'I’ll get to it.'], w = ends[Math.floor(ST.hash(b.id, r[0], 78) * 3)];
    return g && g[0] !== 'gutter' ? ['You ever see somebody about that ' + (g[0] === 'cough' ? 'cough' : 'leg') + '?', 'It’s on the list.', w === 'I’ll get to it.' ? 'You said that last month.' : 'Put it at the top.'] : ['You ever fix ' + (q ? (q[0] === 6 ? 'those ' : 'that ') + ST.D.PARTS[q[0]][0] : 'that gutter') + '?', 'It’s on the list.', w === 'I’ll get to it.' ? 'You said that last month.' : w];
  };
  // What a place talks about any week of the year (D32, D.EVER), by its code.
  const EVERL = {
    prices: [['Did you see what they want for eggs?', 'I put them back.', 'I bought them. I’m still mad.'], ['I came in for one thing.', 'How much was it?', 'Don’t ask.'], ['Everything’s gone up but my paycheck.', 'Mine went up. A nickel.']],
    knees: [['It’s going to rain. My knee says so.', 'Your knee is never wrong.', 'I wish it would miss one.'], ['How’s the back?', 'It got here before I did.'], ['I made a noise getting out of the car.', 'We all make the noise.']],
    pie: [['Is there any of the apple left?', 'One piece.', 'Then I was never on a diet.'], ['My mother’s crust was better.', 'Don’t say that out loud in here.'], ['Pie before supper?', 'Who’s going to stop us?']],
    hair: [['Just a trim, I said.', 'That’s a trim?', 'That’s what I said.'], ['Do I look like my mother?', 'A little. From this side.'], ['I’ve had the same haircut since high school.', 'We know.']],
    recipe: [['What do you put in that potato salad?', 'I can’t tell you.', 'Can’t or won’t?'], ['It needed salt.', 'It needed a decent burial.'], ['She gave me the recipe and left something out.', 'They always leave something out.']],
    team: [['You think they’ve got a chance this year?', 'They’ve got a chance every year. That’s what kills me.'], ['That line couldn’t stop a grocery cart.', 'They’re kids.', 'Slow kids.'], ['We’d have won that one in my day.', 'You sat on the bench in your day.', 'I sat on it hard.']],
    kids: [['They’re never home.', 'They’re home when they’re hungry.'], ['Did we stay out that late?', 'Later. Nobody called around, that’s all.'], ['They don’t look up anymore.', 'Neither do we.']],
    fish: [['Anything biting?', 'Mosquitoes.'], ['It was this long.', 'It was that long yesterday.', 'It grew.'], ['Where’d you catch it?', 'In the water.', 'Fine. Keep your secrets.']],
    truck: [['How’s she running?', 'Rough in the morning. Same as me.'], ['You ought to trade that thing in.', 'It knows the way home.'], ['It’s making that noise again.', 'Turn the radio up.']],
    boss: [['He asked me to smile more.', 'What did you do?', 'I smiled. It scared him.'], ['Is it Friday yet?', 'Feels like it’s been Tuesday for a week.'], ['They want it done yesterday.', 'Then it’s already late. Take your time.']],
    mail: [['Anything good?', 'Bills. And a catalog for somebody who moved.'], ['Is the line always this long?', 'Only when I’m in it.'], ['I got somebody else’s letter again.', 'Did you read it?', 'I held it up to the light.']],
    fix: [['What are you building?', 'A mess, so far.'], ['Third trip in today.', 'What did you forget?', 'What size it was.'], ['You could just call somebody.', 'And tell them what? That I can’t?']],
    garden: [['Tomatoes in yet?', 'Too early.', 'You say that every year.'], ['Something’s eating my beans.', 'Rabbits.', 'I know it’s rabbits. I’ve met them.'], ['You want some zucchini?', 'Nobody wants zucchini.', 'I’ll leave it on your porch.']],
    supper: [['What are you bringing?', 'Deviled eggs. What are you bringing?', 'Deviled eggs.'], ['Who made that casserole?', 'Nobody will say.'], ['How many hams is too many?', 'We’ll find out Sunday.']]
  };
  // What people say for (first) and against (second) a question before the council (D36), by its code.
  const ISSG = [['I’d vote for it tonight.', 'It’s overdue, if you ask me.', 'I don’t see what’s so bad about it.', 'Somebody has to get something done around here.'], ['I’d vote no tonight.', 'I don’t like it. I can’t say it any plainer.', 'Nobody asked me, but no.', 'We got along without it this long.']];
  const ISSL = {
    licence: [['It’s a bar. Where else would they go?', 'One fight in a year. I’ve seen worse at a church supper.'], ['Somebody’s going to get killed coming home from there.', 'Two dry months. It won’t hurt anybody to try it.']],
    '': [['It’s time we did something about it.', 'I’m for it. I’ve thought about it.'], ['We’ve done fine without it.', 'I’m against it. I’ve thought about it.']],
    stoplight: [['I nearly got hit at Main and Church again. Put the light in.', 'A light costs less than a funeral.'], ['One light, and people will sit there with nobody coming.', 'We have eyes. We can look both ways.']],
    levy: [['The school roof leaks. Pay for it.', 'Those books are older than the teacher. Vote the money.'], ['My taxes went up already. The school can wait.', 'Every year the school needs more. Where does it stop?']],
    taxbreak: [['Give the mill its break. No mill, no town.', 'If the mill goes, there won’t be any taxes to argue about.'], ['I pay my taxes. The mill can pay its own.', 'They’ll take the break and leave anyway.']],
    curfew: [['Nothing good happens to a kid after eleven at night.', 'Send them home. We were all in bed by then.'], ['They’re kids. Let them be out.', 'I don’t want the police telling my kids when to go to bed.']],
    levee: [['One more wet spring and Creek Rd is a lake. Build it.', 'I’ve carried enough wet furniture. Build the levee.'], ['That’s a lot of money for a pile of dirt.', 'The creek goes where it wants. Always has.']],
    dollar: [['I’d like to buy soap without driving to Milford.', 'Some of us have to count. Let them open.'], ['You let one of those in and Main St is done.', 'It’ll be cheap till everybody else closes.']],
    park: [['That slide is older than I am. Buy a new one.', 'Little ones need somewhere to go.'], ['The swings still swing.', 'We need roads before we need a slide.']],
    deputy: [['One deputy can’t be everywhere. Hire another.', 'I called about a noise and it took an hour. Hire somebody.'], ['Another badge is another truck and another radio. No.', 'What’s he going to do all day? Write me a ticket?']],
    pool: [['Kids swim in that creek. Give them a pool.', 'A pool would keep them busy all summer.'], ['Do you know what a pool costs to fill?', 'We have a creek.']],
    sundays: [['If I want a beer on Sunday, that’s between me and Sunday.', 'People just drive to Milford for it. Let them buy it here.'], ['Six days is enough to buy a bottle.', 'Leave us one quiet day.']],
    bypass: [['If the cars go around, so does the money. Fight it.', 'My cousin’s town got a bypass. There’s nothing left of it.'], ['Let the trucks go around. I’d like to sleep.', 'The state will build it whatever we say.']],
    sidewalks: [['Somebody’s going to break a hip out there. Pour the concrete.', 'I’d like to walk to church without a flashlight.'], ['That’s what the road is for.', 'It’s a lot of concrete for four people out walking.']],
    siren: [['You get four minutes with a siren. You get none without.', 'I want to hear it coming. Buy the siren.'], ['The sky tells you. Look up.', 'It’ll go off by mistake and scare everybody to death.']],
    merge: [['You lose the school, you lose the town.', 'I’m not putting a six-year-old on a bus to Milford.'], ['Milford has a science lab. We have a sink.', 'We can’t keep a school open for so few kids.']],
    masks: [['It’s a piece of cloth. Wear it.', 'My mother’s eighty. Please, just wear it.'], ['Nobody’s telling me what to put on my face.', 'If you’re scared, stay home. I’m working.']],
    fireworks: [['What’s the Fourth without fireworks?', 'Twenty minutes a year the whole town looks the same way. Pay for it.'], ['That’s money we light on fire.', 'My dog hides in the tub till the sixth.']],
    leash: [['Tie the dog up. It’s not much to ask.', 'I’m tired of being chased on my own street.'], ['A dog wants to run. That’s a dog.', 'Mine never hurt anybody. Why should he pay for yours?']],
    trucks: [['Those trucks shake my dishes. Send them around.', 'A kid on a bike and a log truck. Think about that.'], ['The trucks buy gas and lunch. Leave them be.', 'Where are they supposed to go?']],
    chickens: [['It’s a chicken. It’s not a tiger.', 'I’d like a fresh egg in the morning. Who does that hurt?'], ['You haven’t lived next door to a rooster.', 'If I wanted a farm, I’d have bought one.']],
    tower: [['I have to stand on the porch to get one bar. Build it.', 'I’d like a phone that works in my own kitchen.'], ['Not next to the school. Put it somewhere else.', 'I don’t want to look at that thing every day.']],
    noise: [['Ten o’clock is late enough. People work.', 'I hear their music through my pillow.'], ['It’s a town, not a library.', 'Friday night is allowed to be loud.']],
    taxup: [['The town’s broke. Somebody has to pay for the plow.', 'You want the road fixed? That’s how it gets fixed.'], ['I can’t pay any more. I can’t.', 'Tell them to spend less first.']],
    taxdown: [['It’s our money. Give some of it back.', 'My tax bill is bigger than my truck payment. Cut it.'], ['Cut the taxes and see who plows your street.', 'You’ll save forty dollars and lose the library.']],
    eyesore: [['That porch has been falling down for ten years. Make them fix it.', 'I have to look at it every morning. Fix it or sell it.'], ['Some people can’t afford paint. Leave them alone.', 'It’s their house. It can fall down if they want.']],
    cleanup: [['I used to fish that creek. Make them clean it up.', 'The mill made the mess. The mill can clean it.'], ['Push them hard enough and they’ll close.', 'It’s a mill. It’s never going to be clean.']],
    buyout: [['They’ve been flooded twice. Let them out of there.', 'Buy the houses. It’s cheaper than bailing them out again.'], ['They knew where the creek was when they moved in.', 'My taxes aren’t for buying other people’s houses.']],
    keepit: [['They keep taking things. This time we say no.', 'If we don’t fight, it’s gone. And it won’t come back.'], ['You can’t fight the county. We’ve tried.', 'That’s money we’d spend to lose anyway.']],
    guardrail: [['How many more before they put a rail up?', 'I know who we lost there. Put the rail up.'], ['People could slow down. That’s free.', 'You can’t put a rail around every bend in the county.']],
    honor: [['People ought to remember. A name on a sign is not much.', 'It’s been earned. Put the name up.'], ['There were others who did as much. What about them?', 'It’s been called what it’s called my whole life.']],
    police: [['Somebody from outside ought to look at it. That’s only fair.', 'Some people get a ride home. Some get a night in jail. Ask why.'], ['We don’t need strangers going through our business.', 'They do a hard job. Let them do it.']]
  };
  // A worry told to someone trusted: what they said, what they got back, and one more. o: who it is about.
  // o: who it is about, w: 'shop' or 'farm'. Somebody comes back to the same worry another way (the next one round, below).
  const WOR = {
    layoff: () => [['I keep waiting for my name to be on the list.', 'It won’t be you.', 'You don’t know that. Nobody does.'], ['I walk in every morning and wonder if it’s the day.', 'So does everybody on that floor.'], ['They put a chair outside the office. Nobody will sit in it.', 'It’s a chair.', 'It wasn’t there last week.'], ['If they let me go, I don’t know what else I know how to do.', 'You’d learn. You learned this.'], ['I stopped buying lunch. In case.', 'In case of what?', 'You know what.']],
    sick: (o, he, him, He) => [[o.fn + ' isn’t getting better. I can’t sleep.', 'What do the doctors say?', 'They say wait.'], ['I sit with ' + o.fn + ' and I don’t know what to say.', 'You don’t have to say anything. Just sit.'], [o.fn + ' says ' + he + '’s fine. ' + He + '’s not fine.', 'No. But let ' + him + ' say it.'], ['I count ' + o.fn + '’s pills every night. I count them twice.', 'Then who’s counting you?']],
    grief: () => [['I thought it would be easier by now.', 'Who told you that?', 'Everybody.'], ['I had a bad night again.', 'You can call me. I mean it. Any hour.'], ['I had something funny to tell, and nobody to tell it to.', 'Tell me.', 'It isn’t funny now.'], ['I still can’t open the closet.', 'It can stay shut. There’s no rule.'], ['People have stopped asking how I am.', 'How are you?', 'Not good.']],
    strain: () => [['I’m worn down to nothing.', 'Then sit. Five minutes. The world can wait.'], ['I snapped at everybody this week.', 'You’re tired. We all see it.', 'That’s no excuse.'], ['I sat in the truck for half an hour before I could go in the house.', 'I’ve done that.', 'What did you do about it?'], ['I can’t remember the last time I slept through.', 'Let something go. One thing.', 'Tell me which one.'], ['Everybody needs something from me.', 'I don’t. Drink your coffee.']],
    work: () => [['I’ve asked everywhere. Nobody’s hiring.', 'Something will turn up.', 'That’s what everybody says.'], ['I don’t know what to do with myself all day.', 'Come by. I’ll find you something.'], ['I put a clean shirt on every morning. For what?', 'For the day somebody calls.'], ['They said they’d keep my name on file.', 'Maybe they will.', 'It’s a drawer. I saw it.']],
    money: () => [['I looked at the bills and put them back in the drawer.', 'How bad is it?', 'Bad enough that I’m telling you.'], ['We’re short again this month.', 'Are you eating?', 'We’re eating.'], ['I let the phone ring now. I know who it is.', 'You can’t hide from them forever.', 'I can hide till Friday.'], ['I put two things back at the register.', 'Everybody’s done it.', 'I never had.']],
    shop: (o, he, him, He, w) => [['The ' + w + '’s losing money. Every month.', 'Does anybody know?', 'You do.'], ['I did the books last night. I wish I hadn’t.', 'Slow year. It’ll turn.', 'It had better.'], ['I haven’t paid myself since I don’t know when.', 'How long can you do that?', 'I’m finding out.'], ['I don’t want to be the one who loses the ' + w + '.', 'You haven’t lost it.', 'Not yet.']],
    payroll: () => [['Friday’s payday and I don’t have it.', 'All of it?', 'Not by half.'], ['I wrote the checks. I haven’t handed them out.', 'When do you?', 'When the bank opens, if it’s good news.'], ['They have kids. All of them have kids. What do I tell them?', 'The truth. Early.'], ['I counted the drawer twice. It didn’t get any bigger.', 'Who owes you?', 'Half the town.']],
    marriage: (o, he, him, He) => [['Things aren’t right at home.', 'Have you told ' + him + '?', 'I don’t know how to start.'], [He + ' hardly talks to me anymore.', 'Is it something you did?', 'I wish I knew.'], ['We eat supper with the TV on so we don’t have to talk.', 'Turn it off one night.', 'I’m afraid to.'], ['I can’t remember the last time ' + he + ' laughed at something I said.', 'When did you last say something funny?', 'That’s fair.']],
    child: (o, he, him, He) => [['I’m worried about ' + o.fn + '.', o.fn + ' knows where the door is.', 'I hope so.'], ['I don’t know how to help ' + o.fn + '.', 'Maybe you just let ' + him + ' know you’re there.'], ['I talked to ' + o.fn + '. ' + He + ' said everything’s fine.', 'And?', 'I raised ' + him + '. I know fine when I hear it.'], ['I lie there going over it. What I should have done with ' + o.fn + '.', 'You did what you knew.']],
    health: () => [['I haven’t told anybody how tired I get.', 'See the doctor.', 'And hear what?'], ['I’m not what I was. I feel it on the stairs.', 'None of us are.'], ['I have to stop halfway up the hill now. I say I’m looking at the view.', 'It’s a nice view.', 'It’s a parking lot.'], ['I get up in the night and just listen to it. My own heart.', 'What’s it say?', 'It says go back to bed.'], ['I had to sit down putting my boots on.', 'I’ve sat down for that for years.'], ['There’s a box on the counter with the days of the week on it. That’s my pills now.', 'I have the big one. It’s got mornings and nights.']],
    parent: (o, he, him, He) => { const m = o.sex === 'f' ? 'Mom' : 'Dad'; return [[m + '’s getting old. I see it every time.', 'Do you get over there much?', 'Not as much as I should.'], ['I worry about ' + m + ' on those steps.', 'Put a rail in. ' + He + '’ll complain, and then ' + he + '’ll use it.'], [m + ' told me the same story twice on Sunday.', 'Was it a good one?', 'It was better the first time.'], ['I call ' + m + ' every night. If ' + he + ' doesn’t pick up, I drive over.', 'And?', He + '’s in the garden. Every time.'], [m + ' won’t hear a word about moving in with us.', 'Would you?', 'No.']]; },
    mortgage: () => [['Some nights I lie there adding up what we still owe on the house.', 'Don’t do that at night.', 'When else is it quiet?'], ['We’ll be old when that house is ours.', 'We’ll be old anyway.'], ['I got the letter from the bank. It’s the same letter every month.', 'Then why do you open it?', 'In case it’s good news.'], ['The roof, the furnace, and the payment on the first.', 'Pick two.', 'That’s what I’ve been doing.'], ['Do you ever think you bought too much house?', 'Every time it rains.'], ['I did the numbers again. I got the same numbers.', 'You’re keeping up, though.', 'Just.']],
    bills: () => [['There’s always one more bill.', 'There is. Everywhere.'], ['Kids need shoes again.', 'They always need shoes again.'], ['I told the kids we’d see about it. We won’t.', 'They know what that means. We did.'], ['It comes in and it goes right back out.', 'Mine doesn’t even sit down.']],
    staff: () => [['I don’t think the place can keep us all on.', 'Did somebody say so?', 'Nobody says it. You can tell.'], ['They cut my hours. They said it was the weather.', 'Was it?', 'It was sunny.'], ['The boss stopped asking how my weekend was.', 'That’s not good.', 'No.']],
    alone: () => [['The house is so quiet.', 'Come for supper Sunday.', 'I might.'], ['I still set out two cups some mornings.', 'I know. Come sit with us.'], ['I cook for one now. I never got the hang of it.', 'Cook for two and bring me the other one.'], ['I leave the radio on when I go out. So there’s somebody there.', 'I do that for the dog.']]
  };
  // What lies behind a worry, for the bottom of the page: only something recent that really is the reason. (The day a farm
  // was bought is not why it loses money, and a cough from 1998 is not why somebody is tired now.)
  const WEV = { layoff: 500, sick: 1100, grief: 3650, work: 1100, money: 730, child: 1100, health: 730, alone: 3650 };
  const WEVK = { strain: { death: 1, layoffs: 1, laidoff: 1, divorce: 1, separated: 1, diagnosed: 1, caring: 1, foreclosed: 1, evicted: 1, fire: 1, birth: 1, broke: 1, medbills: 1, crash: 1, charged: 1, jailed: 1, millnotice: 1, shortweeks: 1 } };
  const worryEv = (T, x, day) => { const e = T.ei[x[1]]; if (!e) return -1; const n = WEV[x[0]] || (WEVK[x[0]] && WEVK[x[0]][e.k] ? 400 : 0); return n && day - e.d <= n ? e.i : -1; };
  // An open question, asked again (D31): [the friend asks, the answer as it stands, and back].
  const ASK = {
    ill: (T, s, x) => { const k = T.ei[x[1]] && T.ei[x[1]].x ? T.ei[x[1]].x.k : ''; return x[2] === 'wait' ? ['What did the doctor say?', cap1(k || 'something') + '. We wait and see now.', 'I’m here. Whatever you need.'] : x[2] === 'bad' ? ['What are they telling you?', 'It isn’t good. They stopped talking about next year.', 'I’m so sorry.'] : x[2] === 'new' ? ['Are you over it?', 'I was. Now it’s something else.', 'I’m here. Whatever you need.'] : ['What did the doctor say?', 'All clear. I made them say it twice.', 'Thank God.']; },
    job: (T, s, x) => ({ yes: ['Did you hear about that job?', 'I got it.', 'I knew you would.'], away: ['Did you hear about that job?', 'Not here. I found something out of town. It’s a drive.', 'It’s work.'], no: ['Did you hear about that job?', 'They gave it to somebody else.', 'Their loss.'], else: ['Did you hear about that job?', 'Not that one. I found something else.', 'Good. That’s good.'], lost: ['How’s that job working out?', 'It didn’t last.', 'I’m sorry. Something else will come.'] }[x[2]] || ['Still looking for work?', 'No. I’m done looking. I call it retired.', 'Good for you.']),
    bank: (T, s, x) => (x[2] === 'yes' ? ['How did it go at the bank?', 'They said yes. Now I have to pay it back.', 'That’s how they get you.'] : T.ei[x[1]] && T.ei[x[1]].x && T.ei[x[1]].x.why === 'nocash' ? ['How did it go at the bank?', 'They didn’t have it to lend. A bank.', 'Now I’ve heard everything.'] : ['How did it go at the bank?', 'They said no. It took about a minute.', 'I’m sorry. That’s not right.']),
    court: (T, s, x) => (x[2] === 'wait' ? ['When do you go to court?', x[4] != null ? cap1(ST.MON[ST.ymd(x[4]).m]) + ' ' + ST.ymd(x[4]).d + '. I count the days.' : 'They won’t tell me yet.', 'I’ll be there if you want me there.'] : x[2] === 'clear' ? ['How did it go in court?', 'They let me go.', 'I never doubted it.'] : x[2] === 'guilty' ? ['How did it go in court?', 'Guilty. You must have heard.', 'I heard. I wanted to hear it from you.'] : ['Whatever happened with court?', 'It never went anywhere.', 'Then it’s over.']),
    baby: (T, s, x) => (x[2] === 'wait' ? ['You look pale. Are you all right?', 'Just tired.', 'If you say so.'] : x[2] === 'lost' ? ['You haven’t been yourself. Are you all right?', 'I was going to have a baby. Now I’m not.', 'Oh, ' + s.fn + '. I’m so sorry.'] : x[2] === 'born' ? ['So that’s why you looked so pale.', 'That’s why. Come and see the baby.', 'I’m on my way.'] : ['You look pale. Are you all right?', 'I’m having a baby.', 'I knew it. I didn’t want to say.']),
    vote: (T, s, x) => ({ wait: ['Which way is the union vote going?', 'Nobody’s saying. That’s how you know it’s close.', 'Be careful who you say it to.'], won: ['How did the union vote go?', 'We won it.', 'Good. It’s about time.'], down: ['How did the union vote go?', 'It lost.', 'So what happens now?'] }[x[2]] || ['Whatever happened with that union vote?', 'It never came to a vote.', 'Maybe that’s for the best.'])
  };
  // A secret told in confidence (S6-A, R20), in the owner's own words.
  const TOLD = (T, u, a) => {
    const o = u.v[0].w.find((id) => id !== a.id), op = o != null ? T.P[o] : null;
    switch (u.k) {
      case 'affair': return op ? 'I’ve been seeing ' + op.fn + ' ' + op.ln + '.' : 'I’ve been seeing somebody.';
      case 'gay': return op ? op.fn + ' and I aren’t just friends.' : 'There’s something about me I’ve never said out loud.';
      case 'theft': return 'I took something that wasn’t mine. More than once.';
      case 'pills': return 'It’s the pills. I can’t stop. I’ve tried.';
      case 'low': return 'Some days I can’t get out of bed. It isn’t the flu.';
      case 'drinking': return 'I drink more than you think. More than anybody thinks.';
      case 'guilt': return 'There’s something I can’t put down. I think about it every night. I think it was my fault.';
      case 'past': return 'There’s something from before I came here. I never told anybody.';
      case 'debt': return 'We’re behind on everything. I can’t fix it.';
      case 'health': return 'I’m sick. Really sick.';
    }
    return 'There’s something I’ve never told anybody.';
  };
  // What somebody says who has had enough of the talk at the table, by circle.
  const TABLE = { coffee: 'Somebody warm this up for me.', poker: 'Are we playing cards or not?', circle: 'Can we get back to the bake sale?', quilt: 'Mind your stitches.', bowl: 'You’re up.', garden: 'Hand me that trowel.', hunt: 'Keep your voice down. You’ll scare every deer in the county.', vfd: 'Back to the hoses.', lodge: 'Can we get back to the agenda?', choir: 'From the top, please.' };
  Z.evAbout = evAbout; // (the place page's Talked about here, D32)
  // [the dog, whose it is, 1 on the bed or 0 on a chain] when one of the two sees it the way of the years they were thirty in, or null.
  const petWays = (T, a, b) => { const y = ST.year(T.day); for (const p of [b, a]) { const o = p === b ? a : b, h = p.hh >= 0 && o.hh !== p.hh ? T.H[p.hh] : null, x = h ? ST.petOf(h, 'dog') : null; if (!x || (T.day - p.b) / 365.25 < 20 || (T.day - o.b) / 365.25 < 20) continue; const was = ST.WY(Math.max(1966, ST.year(o.b) + 30)).tied, now = ST.WY(y).tied; if (was - now > 0.15 && ST.inBed(x)) return [x, p, 1]; if (y >= 1980 && ST.chained(x) && was < 0.3) return [x, p, 0]; } return null; };
  // A dog or cat of either of them that was failing by that day, and whose it is: [animal, person], or null.
  const sickPet = (T, a, b, day) => { if ((T.day - a.b) / 365.25 < 13 || (T.day - b.b) / 365.25 < 13) return null; for (const p of [b, a]) { const h = p.hh >= 0 ? T.H[p.hh] : null, x = h ? ST.petsOf(h).find((y) => y.k !== 'horse' && y.fx.fl && y.fx.fl <= day) : null; if (x) return [x, p]; } return null; };
  // ---------- the news, the way people say it (S12-A, D26) ----------
  // A thing that happened as somebody would say it over a counter: short, no dollar amounts, nothing only the town's own
  // record would know. SPOKE[kind](e, n, x, pro) gives a few ways to say it; n(i): the name of the i-th person in it, as
  // the two talking would call them; pro(i, form): he or she. A kind that is not here is told as the Ledger has it.
  const nw = (n) => ST.W.numw(n).toLowerCase(), yrsW = (n) => nw(n) + (n === 1 ? ' year' : ' years'), upN = (t) => t.replace(/^./, (c) => c.toUpperCase()), a1 = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const pair = (e, n) => n(0) + (e.w.length > 1 ? ' and ' + n(1) : ''), fam = (e) => (P1(e.w[0]) ? P1(e.w[0]).ln : ''), P1 = (id) => ST.T.P[id], were = (e) => (e.w.length > 1 ? 'are' : 'is');
  const evPl = (e) => { const l = e.p != null && e.p >= 0 ? ST.T.L[e.p] : null; return l ? (e.x && e.x.pn) || ST.plWord(l, e.d) : 'the place'; };
  const SPOKE = {
    left: (e, n, x) => (e.w.length > 1 || x.n > 1 ? ['The ' + ST.plural(fam(e)) + ' are gone. Packed up and left.', 'The ' + ST.plural(fam(e)) + ' moved away.', 'There’s a truck gone from the ' + fam(e) + ' place. The whole family left.'] : [n(0) + ' left town.', n(0) + ' packed up and went.', n(0) + ' moved away.']),
    death: (e, n) => [n(0) + ' died.', n(0) + ' passed away.', 'We lost ' + n(0) + '.'], diedaway: (e, n) => [n(0) + ' died. Word came to the family.'],
    returned: (e, n, x) => { const y = x.yrs > 1 ? upN(yrsW(x.yrs)) + ' away.' : ''; return [pair(e, n) + ' ' + were(e) + ' back.' + (y ? ' ' + y : ''), pair(e, n) + ' moved back home.', 'Look who moved back. ' + pair(e, n) + '.']; },
    cameback: (e, n) => [n(1) + ' came home to sit with ' + n(0) + '.'],
    arrived: (e, n, x) => (e.w.length > 1 || x.n > 1 ? ['There’s a new family in town. The ' + ST.plural(fam(e)) + '.', 'Somebody new moved in. ' + upN(fam(e)) + ', the name is.', 'The ' + ST.plural(fam(e)) + ' moved in. ' + (x.from ? 'From ' + x.from + '.' : 'I took a pie over.')] : ['There’s somebody new in town. ' + n(0) + '.', n(0) + ' just moved here.' + (x.from ? ' From ' + x.from + '.' : '')]),
    retired: (e, n, x, pro) => [n(0) + ' retired.' + (x.yrs > 4 ? ' ' + upN(yrsW(x.yrs)) + '.' : ''), n(0) + ' hung it up. No more alarm clock.', n(0) + '’s done working. ' + pro(0, 'He') + ' earned it.'],
    boughthome: (e, n, x) => [pair(e, n) + ' bought ' + (x.was ? 'the old ' + x.was + ' place.' : 'a house.'), (x.was ? 'The old ' + x.was + ' place sold. ' : 'A house sold. ') + pair(e, n) + ' got it.'], builthome: (e, n) => [pair(e, n) + ' built a house. From the ground up.'],
    fender: (e, n, x, pro) => [n(0) + ' put ' + (e.w.length > 1 ? n(1) + '’s' : 'the') + ' car into ' + (x.w || 'a pole') + '.', 'Somebody hit ' + (x.w || 'a pole') + '. It was ' + n(0) + '. ' + pro(0, 'He') + '’s fine.'],
    wedding: (e, n) => [n(0) + ' and ' + n(1) + ' got married.', n(0) + ' and ' + n(1) + ' did it. They’re married.', 'That was a nice wedding, ' + n(0) + ' and ' + n(1) + '.'], engaged: (e, n, x) => x.shotgun ? [n(0) + ' and ' + n(1) + ' are getting married. Soon.'] : [n(0) + ' and ' + n(1) + ' are getting married.', n(0) + ' and ' + n(1) + ' got engaged.'],
    caring: (e, n) => [n(1) + ' is looking after ' + n(0) + ' now.', n(1) + '’s over there every day, looking after ' + n(0) + '.'],
    birth: (e, n, x, pro) => [n(1) + ' had the baby. ' + (P1(e.w[0]).sex === 'f' ? 'A girl.' : 'A boy.'), n(1) + '’s baby came. They named ' + pro(0, 'him') + ' ' + P1(e.w[0]).fn + '.'], adoption: (e, n) => [n(0) + ' and ' + n(1) + ' brought a child home. ' + P1(e.w[2]).fn + '.', n(0) + ' and ' + n(1) + ' adopted. ' + P1(e.w[2]).fn + ', the name is.'],
    champion: (e, n, x) => [n(0) + '’s ' + (x.k || 'steer') + ' won at the fair.', n(0) + ' took grand champion. With a ' + (x.k || 'steer') + '.'],
    lastshift: (e, n) => [n(0) + ' worked ' + ST.pro(P1(e.w[0]), 'his') + ' last day.', 'That was ' + n(0) + '’s last day. There were speeches.'], promoted: (e, n, x) => ['They made ' + n(0) + ' ' + (x.role || 'foreman') + '.', n(0) + '’s ' + (x.role || 'foreman') + ' now.'],
    argue: (e, n, x) => [n(0) + ' and ' + n(1) + ' had words over ' + x.t + '.', n(0) + ' and ' + n(1) + ' went at it. Over ' + x.t + '.'],
    divorce: (e, n) => [n(0) + ' and ' + n(1) + ' got divorced.', 'It’s final. ' + n(0) + ' and ' + n(1) + '.'], separated: (e, n) => [n(0) + ' and ' + n(1) + ' split up. One of them moved out.', n(0) + ' and ' + n(1) + ' aren’t under one roof anymore.'],
    breakup: (e, n) => [n(0) + ' and ' + n(1) + ' broke up.', 'It’s over with ' + n(0) + ' and ' + n(1) + '.'], calledoff: (e, n) => ['The wedding’s off. ' + n(0) + ' and ' + n(1) + '.', n(0) + ' and ' + n(1) + ' called it off.'], reunited: (e, n) => [n(0) + ' and ' + n(1) + ' are back together.', n(0) + ' and ' + n(1) + ' patched it up.'],
    dating: (e, n) => [n(0) + ' and ' + n(1) + ' are going together.', n(0) + ' is seeing ' + n(1) + '.', 'I saw ' + n(0) + ' with ' + n(1) + ' again. That’s not an accident.'],
    funeral: (e, n, x) => (x.n < 20 ? ['Not many came for ' + n(0) + '. The ones who mattered did.', 'It was a small funeral for ' + n(0) + '.'] : ['They buried ' + n(0) + '. The place was full.', 'It was a good funeral for ' + n(0) + '. As they go.']),
    wedanniv: (e, n, x) => [n(0) + ' and ' + n(1) + ', ' + yrsW(x.n) + ' married.', upN(yrsW(x.n)) + '. ' + n(0) + ' and ' + n(1) + '. I can’t do anything for ' + yrsW(x.n) + '.'],
    bday: (e, n, x) => [n(0) + ' turned ' + x.n + '.', upN(String(ST.pro(P1(e.w[0]), 'he'))) + '’s ' + x.n + '. ' + n(0) + '. Think about that.'], foreclosed: (e, n, x) => (x.own ? ['The bank took the ' + fam(e) + ' house.', 'The ' + ST.plural(fam(e)) + ' lost the house.'] : ['The ' + ST.plural(fam(e)) + ' got put out of their place.']), evicted: (e) => ['The ' + ST.plural(fam(e)) + ' got put out of their place.'],
    rivalry: (e, n, x) => (x.win ? ['We beat ' + x.n + '.', 'We beat ' + x.n + '. ' + x.us + ' to ' + x.them + '.', 'How about that game? We beat ' + x.n + '.'] : ['We lost to ' + x.n + '.', x.n + ' beat us. ' + x.them + ' to ' + x.us + '.']),
    layoffs: (e, n, x) => ['The mill let ' + (x.n === 1 ? 'somebody' : x.n < 13 ? nw(x.n) : x.n) + ' go.', 'More layoffs at the mill.'], lostcustomer: (e, n, x) => ['The mill lost ' + ST.custName(x.ci) + '.', ST.custName(x.ci) + ' is done with the mill. All those ' + ST.custMakes(x.ci) + '.'], newcustomer: (e, n, x) => ['The mill got a new customer. ' + ST.custName(x.ci) + '.', 'They’re making ' + ST.custMakes(x.ci) + ' at the mill now.'], board: (e, n, x) => (x.up ? ['Did you see the board at the mill? ' + ST.commaN(x.n) + ' days.'] : ['The board at the mill’s back to zero.', ST.commaN(x.n) + ' days on that board, and now it’s zero.']), shortweeks: () => ['The mill’s on short weeks.', 'They’re down to four days at the mill.'], fullweeks: () => ['The mill’s back to full weeks.', 'Five days again at the mill.'], millshift: () => ['The mill’s putting on another shift.', 'They’re running late at the mill again. Good money.'],
    millclosed: () => ['The mill’s closed.', 'It’s over. The mill’s shut.'], millnotice: () => ['There’s a notice up at the mill.'], millreopen: () => ['The mill’s open again.'], millreprieve: () => ['The mill’s staying open. For now.'], expand: (e, n) => [evPl(e) + ' is getting bigger.', 'They’re adding on at ' + evPl(e) + '.', 'They’re hiring at ' + evPl(e) + '. More room, more hands.'],
    recession: () => ['Times are getting hard. You can feel it.', 'Nobody’s buying anything.'], recovery: () => ['Business is picking up.', 'It’s getting better out there. A little.'],
    injured: (e, n, x) => [n(0) + ' blew out a knee.', n(0) + '’s hurt. The knee. That’s the season.'], handover: (e, n) => [n(0) + ' bought ' + evPl(e) + ' off ' + n(1) + '. No bank. They shook on it.', n(1) + ' let ' + n(0) + ' have ' + evPl(e) + ', ten years to pay.'], lastpayment: (e, n) => [n(0) + ' paid off ' + evPl(e) + '. Every last month of it.'], barrule: (e) => ['There’s a new rule at ' + evPl(e) + '. ' + ST.ruleW(e.x.r, e.x).replace(/^./, (c) => c.toUpperCase()) + '.'], tookover: (e, n) => [n(0) + ' runs ' + evPl(e) + ' now.', n(0) + ' took over ' + evPl(e) + '.'],
    reunion: (e, n, x) => ['The class of ' + x.y + ' got together in the gym.', 'They had the reunion. Class of ' + x.y + '.'], windfall: (e, n, x) => (x.k === 'ticket' ? [n(0) + ' won on a scratch ticket. Real money.', n(0) + ' hit it on a scratch ticket.'] : [n(0) + ' came into some money. From a relative.', 'Somebody left ' + n(0) + ' a pile of money.']),
    caughtdrawer: (e, n) => [n(0) + ' got caught with a hand in the drawer at ' + evPl(e) + '.', 'It was ' + n(0) + ' taking the money at ' + evPl(e) + '. All that time.'], hailstorm: (e, n, x) => (x.w ? ['Did you hear that wind?', 'There are shingles in my yard, and they aren’t mine.'] : ['Did you see the hail?', 'It came through ' + nw(x.n) + ' roofs.']), scammed: (e, n) => ['Those roofers took ' + n(0) + '’s money and left.'], gotfixed: (e) => ['They got the ' + ST.PARTW[e.x.pt].n + ' fixed at the ' + fam(e) + ' place.'], fixedagain: (e) => ['The ' + ST.PARTW[e.x.pt].n + ' went again at the ' + fam(e) + ' place.'], coldsnap: (e, n, x) => ['It was ' + (x.t < 0 ? Math.abs(x.t) + ' below' : x.t) + ' this morning.', x.n > 1 ? cap1(nw(x.n)) + ' furnaces went out in that cold.' : 'My eyelashes froze walking over here.'], partfail: (e) => ['The ' + ST.PARTW[e.x.pt].n + ' went over at the ' + fam(e) + ' place.'], leftbroken: (e) => ['They still haven’t fixed the ' + ST.PARTW[e.x.pt].n + ' at the ' + fam(e) + ' place.'], vfdjoin: (e, n) => [n(0) + ' joined the fire department.'], soldout: (e) => ['There isn’t a ' + ST.goodOf(e.x.g)[2] + ' left at ' + evPl(e) + '.', evPl(e).replace(/^./, (c) => c.toUpperCase()) + ' was out of ' + ST.goodOf(e.x.g)[1] + ' by ' + ST.hourW(e.h) + '.'], lostsupplier: (e) => [evPl(e).replace(/^./, (c) => c.toUpperCase()) + ' gets its ' + ST.supplyW(e.x.k, e.x.g) + ' from Milford now.'], closedfor: (e, n) => [evPl(e) + ' had a note on the door. For ' + n(0) + '.', 'They locked up at ' + evPl(e) + ' for the funeral.'],
    closed: (e, n, x) => [(x.name || evPl(e)) + ' closed.', (x.name || evPl(e)) + ' is shut. There’s paper in the window.'], opened: (e, n, x) => [n(0) + ' opened a place. ' + evPl(e) + '.', 'Have you been in ' + evPl(e) + ' yet? ' + n(0) + '’s place.'],
    herdsick: (e, n, x) => ['Half the ' + x.fam + ' herd is dead.', 'It went right through the ' + x.fam + ' barn.'], herdsale: (e, n, x) => ['The ' + ST.plural(x.fam) + ' sold the last of the herd.', 'I saw the trucks go by with the ' + x.fam + ' cows in them.'],
    frost: (e) => ['Did you see the frost this morning?', 'It froze again. In ' + (ST.ymd(e.d).m === 3 ? 'April' : 'May') + '.'], frostkill: (e, n) => ['The frost got ' + n(0) + '’s tomatoes.'], coyote: (e, n, x) => [x.hens ? 'Something got into ' + n(0) + '’s hens. Coyotes.' : 'Coyotes got ' + n(0) + '’s cat.'],
    bigbuck: (e, n, x) => (x.e === 'shot' ? ['Did you hear? ' + n(0) + ' got ' + ST.buckName(x.n) + '.'] : x.e === 'died' ? ['They found ' + ST.buckName(x.n) + ' dead up on the ridge. Old age.'] : ['I saw him. ' + ST.buckName(x.n, true) + '. Twenty yards, and me without a rifle.', 'Has anybody got a shot at ' + ST.buckName(x.n) + ' yet?']),
    learneddish: (e, n) => [n(0) + ' got ' + n(1) + '’s ' + ST.D.DISHES[e.x.d][0] + ' right. It only took ' + (e.x.y > 1 ? e.x.y + ' years' : 'a year') + '.', 'I had ' + n(1) + '’s ' + ST.D.DISHES[e.x.d][0] + ' again. ' + n(0) + ' made it. I didn’t know I missed it.'],
    mowed: (e, n) => [n(0) + ' has been mowing ' + n(1) + '’s grass.', 'Somebody cut the grass over at ' + n(1) + '’s. It was ' + n(0) + '.'],
    checked: (e, n, x, pro) => [n(0) + ' found ' + n(1) + ' on the floor. ' + pro(1, 'He') + '’d been there a while.', 'If ' + n(0) + ' hadn’t gone to look, I don’t know about ' + n(1) + '.'], fell: (e, n) => [n(0) + ' had a fall.'], hurt: (e, n) => [n(0) + ' lost two fingers at the mill.', n(0) + ' got hurt on the line.'],
    vote: (e, n, x) => ['They voted on ' + ST.askW(x.k) + '. ' + (x.pass ? 'It passed.' : 'It went down.'), (x.pass ? 'It passed. ' : 'It didn’t pass. ') + upN(ST.askW(x.k)) + '.'],
    election: (e, n, x) => ['It’s ' + n(0) + ' for mayor' + (x.changed ? '.' : ' again.'), n(0) + ' won. ' + (x.changed ? 'New mayor.' : 'Two more years.')], mayor: (e, n) => [n(0) + '’s the mayor now.'], announce: (e, n, x) => [(P1(x.mayor) ? nameOf(x.mayor) : n(0)) + ' is running for mayor.'], budget: (e, n, x) => [x.net < 0 ? 'The town spent more than it took in.' : 'The town came out ahead this year.'],
    betrayed: (e, n, x, pro) => [n(1) + ' couldn’t keep ' + pro(1, 'his') + ' mouth shut about ' + n(0) + '.', n(0) + ' told ' + n(1) + ' something private. Now it’s all over town.'],
    offer: (e, n) => ['A college wants ' + n(0) + '. To play ball.', n(0) + ' got a letter from a college.'], graduated: (e, n, x) => ['The seniors graduated. ' + (x.n === 1 ? 'There was only the one.' : 'All ' + nw(x.n) + ' of them.')], scholarship: (e, n) => [n(0) + ' got the scholarship.'],
    season: (e, n, x) => ['The team finished ' + x.w + ' and ' + x.l + '.', x.w > x.l ? x.w + ' and ' + x.l + '. I’ll take it.' : x.w + ' and ' + x.l + '. Well. They tried.'], gseason: (e, n, x) => ['The girls finished ' + x.w + ' and ' + x.l + '.'], llseason: (e, n, x) => ['The Little League finished ' + x.w + ' and ' + x.l + '.'], title: () => ['We won the title.', 'They did it. They won the whole thing.'], gtitle: () => ['The girls won the title.'], titlerun: (e, n, x) => ['The team hasn’t lost yet.', upN(nw(x.w)) + ' and nothing. Can you believe it?'],
    fair: (e, n, x) => [n(0) + ' won the pie contest.' + (x.n > 1 ? ' Again.' : '')], fairqueen: (e, n) => [n(0) + ' is fair queen.', 'They made ' + n(0) + ' fair queen.'], auction: (e, n, x) => [n(1) + ' paid too much for ' + n(0) + '’s ' + (x.k || 'steer') + '. On purpose.'],
    movedin: (e, n) => [n(0) + ' moved in with ' + n(1) + '.'], buck: (e, n, x) => [n(0) + ' got a buck. ' + upN(a1(nw(x.pts))) + '-pointer.'], firstdeer: (e, n) => [n(0) + ' got a first deer.'], opener: () => ['Did you get out for the opener?'],
    snowday: (e, n, x) => (x.i ? ['No school. It was all ice.', 'They closed the school for the ice.'] : ['No school. Too much snow.', nw(x.n).replace(/^./, (c) => c.toUpperCase()) + ' inches. They closed the school.']), icestorm: () => ['Ice on everything.', 'It was all ice out there.'], blizzard: () => ['That was some blizzard.'], heatwave: () => ['It’s been too hot to breathe.', 'Over ninety-five again.'], recordwx: (e, n, x) => [x.k === 'hi' ? x.v + ' degrees. That’s the hottest it’s ever been here.' : x.k === 'lo' ? x.v + ' degrees. That’s the coldest it’s ever been here.' : 'They say that weather was a record.'], drought: () => ['The corn’s done for. It never rained.', 'It’s so dry the ground’s cracking.'], flood: (e, n, x) => (x.levee ? ['The creek came up, and the levee held.'] : ['The creek got into the houses.', 'Creek Rd was under water.']), tornado: () => ['That was a tornado.', 'I never heard a sound like that wind.'], outage: () => ['The lights went out.'], fishkill: () => ['There’s dead fish at the creek bridge.', 'The creek’s full of dead fish.'],
    crash: (e, n) => [n(0) + ' wrecked the car.', n(0) + ' was in a wreck.'], benefit: (e, n) => ['They had a supper for ' + n(0) + '. People came.', 'The supper for ' + n(0) + ' did all right.'], fundraiser: () => ['The church took up a collection. A good one.'], search: (e, n, x) => ['Half the town was out looking for ' + n(0) + '.', 'We were out there with flashlights, calling for ' + n(0) + '.'], found: (e, n) => ['They found ' + n(0) + '. ' + n(1) + ' did.', n(1) + ' found ' + n(0) + '. Alive, thank God.'],
    lastofkind: (e, n) => ['There won’t be another ' + n(0) + '.', 'It isn’t the same without ' + n(0) + '.'], lastwitness: (e, n) => [n(0) + ' was the last one who was there. Now nobody was.'], charged: (e, n) => ['They charged ' + n(0) + '.', n(0) + '’s been charged. It’s in the paper.'], jailed: (e, n) => [n(0) + '’s in jail.', 'They sent ' + n(0) + ' to jail.'], released: (e, n) => [n(0) + '’s out.', 'I saw ' + n(0) + ' on the street. Home from jail.'], dui: (e, n) => ['They picked up ' + n(0) + ' for drunk driving.'], verdict: (e, n, x) => [x.guilty ? 'Guilty. ' + n(0) + '.' : 'They let ' + n(0) + ' go.'],
    pleasantview: (e, n) => [n(0) + ' went to Pleasant View.', 'They moved ' + n(0) + ' to the home in Milford.'], pancake: () => ['Did you make it to the pancake breakfast?', 'I ate six pancakes. For the fire department.'], dogbite: (e, n, x) => [n(0) + '’s dog bit ' + n(1) + '.', x.n + ' bit somebody. ' + n(1) + '.'].concat(x.nf ? [n(0) + '’s dog got ' + n(1) + '. No fence, of course.'] : []),
    barking: (e, n, x) => ['Did you hear that dog of the ' + ST.plural(x.ln) + '’ last night?', n(0) + ' called the town about ' + n(1) + '’s dog.'], henskilled: (e, n, x) => [n(0) + '’s dog got into ' + n(1) + '’s hens.', upN(nw(x.c)) + ' of ' + n(1) + '’s hens. That dog.'], claim: (e, n) => [n(0) + ' is taking ' + n(1) + ' to court. Over ' + (e.x && e.x.why === 'wreck' ? 'that wreck' : 'a dog') + '.'],
    tornout: (e, n, x) => ['You know what ' + n(1) + ' did with ' + n(0) + '’s bill at the store? Put it in the stove.', n(1) + ' tore ' + n(0) + ' out of the book. Nobody owes a thing.'],
    towndog: (e, n, x) => ['There’s a dog living on Main St. I call ' + ST.apro(x, 'him') + ' ' + x.n + '.', 'Somebody’s been feeding that stray downtown.'], towndogdied: (e, n, x) => ['The dog from downtown died.', 'No more ' + x.n + ' outside the diner.'], repaved: (e, n, x) => ['They paved ' + x.st + '.', x.st + '’s smooth as a table now.'],
    sold: (e, n) => [n(0) + ' sold the house.'], nplantopen: () => ['The plant in Milford’s open again.'], nplant: () => ['They’re putting in a plant over in Milford.'], sideshop: (e, n, x) => [n(0) + ' hung out a sign. ' + upN(String(x.k || 'odd jobs').toLowerCase()) + '.'], harvestbee: (e, n) => ['They all went out and brought in ' + n(0) + '’s crop.', upN(nw(e.x.n || 8)) + ' pickups went out to ' + n(0) + '’s field.'], dollaropen: () => ['The Dollar Barn’s open.'], ranoff: (e, n) => [n(0) + ' ran off.'],
    outburst: (e, n, x, pro) => [n(0) + ' lost it in front of everybody.', n(0) + ' said some things ' + pro(0, 'he') + '’ll have to live with.'], countyrace: (e) => [ST.text(e)], wander: (e, n, x, pro) => ['They found ' + n(0) + ' out walking at three in the morning.'].concat(e.w.length > 1 ? [n(0) + ' got out in the night. ' + n(1) + ' drove ' + pro(0, 'him') + ' home.'] : []), truckclip: (e, n) => ['A mill truck hit ' + n(0) + '’s bike.'], boughtrent: (e, n) => [n(0) + ' bought a house to rent out.'], soldtruck: (e, n, x) => [n(0) + ' sold the ' + (x.mk || 'truck') + '.'], walkedoff: (e, n) => [n(0) + ' walked off the job.', n(0) + ' quit. Just walked out.'], rescue: (e, n) => [n(0) + ' pulled ' + n(1) + ' out of that water.'], rooster: (e, n) => [n(0) + '’s rooster is at it again.'],
    robbery: (e, n) => ['Somebody held up ' + evPl(e) + ' at closing. ' + n(0) + ' was all alone.', evPl(e).replace(/^the /, 'The ') + ' got robbed. ' + n(0) + ' was locking up.'], badcheque: (e, n) => ['Did you see whose name is up by the register? ' + n(0) + '.', n(0) + ' bounced a check at ' + evPl(e) + '. It’s taped up for everybody.'],
    burglary: (e) => ['Somebody broke into the ' + fam(e) + ' place.'], passedover: (e, n, x) => ['They passed over ' + n(0) + '. ' + n(1) + ' got it.'], fight: (e, n) => [n(0) + ' and ' + n(1) + ' got into a fight.'], feud: (e, n) => [n(0) + ' and ' + n(1) + ' aren’t speaking.'], tablefight: (e, n) => [n(0) + ' and ' + n(1) + ' got into it over the turkey.'], will: (e, n) => [n(0) + '’s will was read. Most of it went to ' + n(1) + '.'], orphans: (e, n) => [n(e.w.length - 1) + ' took in ' + (e.w.length > 2 ? 'the kids.' : n(0) + '.')], serviceloss: (e, n, x) => [ST.text(e).split('. ')[0].replace(/\.?$/, '.')], shoplocal: (e, n) => [n(0) + ' wants everybody to shop on Main St. There’s a pledge.'], fire: (e) => ['There was a fire at ' + evPl(e) + '.', evPl(e).replace(/^./, (c) => c.toUpperCase()) + ' caught fire.']
  };
  const nameOf = (id) => (P1(id) ? ST.full(P1(id)) : 'somebody');
  // How it is taken: 1 good news, -1 bad, 0 neither. By kind first, then by what sort of thing it is.
  const TONE = { robbery: -1, badcheque: -1, newcustomer: 1, lostcustomer: -1, board: 0, returned: 1, cameback: -1, arrived: 1, retired: 1, boughthome: 1, builthome: 1, wedding: 1, engaged: 1, birth: 1, adoption: 1, champion: 1, lastshift: 1, promoted: 1, wedanniv: 1, bday: 1, windfall: 1, opened: 1, expand: 1, offer: 1, graduated: 1, scholarship: 1, title: 1, gtitle: 1, titlerun: 1, fair: 1, fairqueen: 1, firstdeer: 1, buck: 1, found: 1, rescue: 1, reunited: 1, dating: 1, fullweeks: 1, millshift: 1, millreopen: 1, millreprieve: 1, recovery: 1, farmback: 1, tookover: 1, handover: 1, lastpayment: 1, sideshop: 1, harvestbee: 1, benefit: 1, dryend: 1, millionth: 1, reunion: 1, movedin: 0,
    herdsick: -1, herdsale: -1, frost: -1, frostkill: -1, coyote: -1, latepay: -1, shortmonth: -1, foundstash: -1, learneddish: 1, left: 0, death: -1, diedaway: -1, funeral: -1, caring: -1, checked: -1, fell: -1, hurt: -1, crash: -1, injured: -1, divorce: -1, separated: -1, breakup: -1, calledoff: -1, foreclosed: -1, evicted: -1, layoffs: -1, shortweeks: -1, millclosed: -1, millnotice: -1, recession: -1, closed: -1, hailstorm: -1, barking: -1, henskilled: -1, tornout: 1, towndog: 1, towndogdied: -1, scammed: -1, gotfixed: 1, mowed: 1, fixedagain: -1, coldsnap: -1, partfail: -1, leftbroken: -1, vfdjoin: 1, soldout: -1, lostsupplier: -1, caughtdrawer: -1, closedfor: -1, betrayed: -1, lastofkind: -1, lastwitness: -1, charged: 0, jailed: -1, dui: -1, pleasantview: -1, ranoff: -1, outburst: 0, wander: -1, truckclip: -1, soldtruck: -1, walkedoff: 0, burglary: -1, passedover: -1, feud: 0, will: 0, orphans: -1, search: -1, millaccident: -1, killing: -1, flood: -1, tornado: -1, fire: -1, drought: -1, fishkill: -1, serviceloss: -1, lockdown: -1 };
  const toneOf = (e) => (e.k === 'rivalry' ? (e.x && e.x.win ? 1 : -2) : (e.k === 'season' || e.k === 'gseason' || e.k === 'llseason') ? (e.x.w > e.x.l ? 1 : -2) : e.k === 'flood' && e.x && e.x.levee ? 1 : TONE[e.k] != null ? TONE[e.k] : ST.cat(e) === 'loss' ? -1 : 0);
  // Whose news it is: the first in it, or the first two. The others were guests, helpers, jurors or on the council.
  const FIRST1 = { lostcustomer: 1, newcustomer: 1, retired: 1, champion: 1, lastshift: 1, bday: 1, layoffs: 1, closed: 1, opened: 1, election: 1, benefit: 1, search: 1, fair: 1, harvestbee: 1, verdict: 1, funeral: 0, budget: 0, shortweeks: 1, fullweeks: 1, millshift: 1, expand: 1, pancake: 1, announce: 1, countyrace: 1 };
  const whose = (e) => (FIRST1[e.k] != null ? e.w.slice(0, FIRST1[e.k]) : e.k === 'birth' ? e.w.slice(1, 3) : e.w.length > 2 && ['title', 'gtitle', 'graduated', 'reunion', 'returned', 'arrived', 'left', 'serviceloss', 'vote'].indexOf(e.k) >= 0 ? e.w : e.w.slice(0, 2));
  // What is said to the one it happened to, and back: [the other, theirs, (the other again)]. By kind; a function gets their place in it.
  const SELF = {
    divorce: [['I heard. I’m sorry.', 'Don’t be. It was a long time coming.'], ['Are you doing all right?', 'Some days. Ask me on a good one.']], separated: [['I heard. Are you all right?', 'I don’t know yet.'], ['Do you need anything?', 'I need it to be next year.']],
    breakup: [['I heard about you two.', 'Yeah. It’s over.'], ['You all right?', 'I will be.']], calledoff: [['I heard about the wedding.', 'There isn’t one. That’s about all of it.'], ['You all right?', 'Better now than after.']],
    herdsick: [['I heard about your cows.', 'Half of them. In two weeks.'], ['How’s the barn?', 'Too much room in it.']], herdsale: [['I heard you sold the herd.', 'I still wake up at five.'], ['How is it, without them?', 'Quiet.']],
    frostkill: [['I heard the frost got your tomatoes.', 'I put them in too early. I do it every year.']], coyote: (i, e) => (e && e.x && e.x.hens ? [['I heard about your hens.', 'I’m putting up a better fence.']] : [['I heard about your cat.', 'I keep leaving the porch light on.']]), bigbuck: (i, e) => (e && e.x && e.x.e === 'shot' ? [['I heard you got him.', 'I almost didn’t shoot.']] : [['I heard you found him.', 'I did. He looked like he was asleep.']]),
    learneddish: [['I heard you got that dish right.', 'It was the nutmeg. All that time, it was the nutmeg.'], ['You made it. I can smell it on your coat.', 'Come by. There’s plenty.']],
    mowed: (i) => (i ? [['Your yard looks nice.', 'That isn’t me. I just hear the mower.'], ['Who’s doing your grass?', 'I didn’t ask anybody. It just got done.']] : [['That was good of you, the grass.', 'I had the mower out anyway.'], ['You’re wearing out that mower.', 'It’s ten minutes. It’s nothing.']]),
    checked: (i) => (i ? [['You gave us a scare.', 'I gave myself one.'], ['How are you feeling?', 'Sore. And lucky.']] : [['It’s a good thing you went to look.', 'I almost didn’t. I think about that.'], ['You saved a life, you know.', 'I knocked on a door. That’s all.']]),
    caring: (i) => (i ? [['How’s it going over there?', 'Some days are good. Some days are long.'], ['Are you getting any rest?', 'When I can.', 'Call me. I’ll sit a while.']] : [['Are they looking after you?', 'Better than I deserve.'], ['How are you getting on?', 'With help. I don’t like needing it.']]),
    cameback: (i) => (i ? [['It’s good of you to come home.', 'Where else would I be?']] : [['You’ve got company now.', 'I told them not to fuss. I’m glad they did.']]),
    lastshift: [['How was the last day?', 'I didn’t know where to put my hands.'], ['No more alarm clock.', 'I still woke up at five.']], retired: [['How’s it feel, being done?', 'Ask me when I’ve found something to do.'], ['No more alarm clock.', 'I still wake up at five.']],
    arrived: [['Are you all settled in?', 'We’re still living out of boxes.'], ['How do you like it here?', 'It’s quiet. I like the quiet.']], returned: [['It’s good to have you back.', 'It’s strange. Everything’s where I left it.'], ['Back for good?', 'That’s the plan.']],
    boughthome: [['How’s the new house?', 'It leaks. But it’s ours.'], ['Are you all moved in?', 'The boxes are. We’re getting there.']], builthome: [['How’s the new house?', 'It still smells like paint.']], sold: [['I heard the house sold.', 'It did. I drove past it twice already.']],
    fender: (i) => (i ? [['How’s the car?', 'It has a new shape.'], ['I heard about your car.', 'Everybody has. It’s only a car.']] : [['I heard about the car.', 'Everybody’s heard about the car.'], ['Are you still allowed to drive?', 'Very funny.']]),
    wedding: [['Congratulations.', 'Thank you. It hasn’t sunk in yet.'], ['You’re an old married pair now.', 'It hasn’t been a month. Give us time.']], engaged: [['So it’s true?', 'It’s true.', 'Well, how about that.'], ['Have you set a day?', 'We’re working on it. Everybody has an opinion.']], wedanniv: [['How did you do it, all those years?', 'One of us goes for a walk.'], ['That was a nice party.', 'I didn’t know we knew that many people.']],
    birth: [['How’s the baby?', 'Loud. Perfect. Loud.'], ['Are you getting any sleep?', 'What’s sleep?']], bday: [['You don’t look it.', 'I feel it.']],
    layoffs: [['That can’t have been easy, letting people go.', 'I know every one of their kids.'], ['Is that the last of it?', 'I hope so. I don’t know.']], shortweeks: [['How long are the short weeks going to last?', 'Till the orders come back. I wish I knew.']],
    injured: [['How’s the knee?', 'It’s a knee. I used to have two.'], ['When can you play again?', 'They won’t say. That’s how I know.']], hurt: [['How’s the hand?', 'I still feel them. The ones that aren’t there.']], crash: [['Are you all right?', 'Sore. The car’s worse.'], ['I heard about the wreck.', 'I don’t remember most of it.']],
    foreclosed: [['I heard about the house. I’m sorry.', 'We’ll manage. We have to.'], ['Have you got somewhere to go?', 'For now.']], evicted: [['Have you got somewhere to go?', 'For now.']], soldtruck: [['I didn’t see the truck out front.', 'It’s gone. The bills aren’t.']],
    closed: [['I’m sorry about the shop.', 'I still have the key in my pocket.'], ['What’ll you do now?', 'Sleep. Then I’ll think.']], opened: [['How’s the new place?', 'I’ve never been so tired. I love it.'], ['How’s business?', 'Ask me in a year.']], lastpayment: (i) => (i ? [['No more envelopes.', 'I kept the last one.']] : [['So it’s all yours.', 'It’s been mine for ten years. Now it’s paid for.']]), handover: (i) => (i ? [['You sold it on a handshake?', 'I’ve watched that hand work for years.']] : [['How’s it feel, being the boss?', 'Ask me after a hundred and twenty payments.']]), tookover: (i) => (i ? [['Do you miss the place?', 'I go by and look in the window.']] : [['How’s it feel, being the boss?', 'Like doing the same work with more paper.']]),
    promoted: [['Do I have to call you boss now?', 'Only when somebody’s looking.'], ['I heard you moved up.', 'More money. More headaches.']], passedover: (i) => (i ? [['I heard you got it.', 'I did. It’s a little awkward in there.']] : [['That job should’ve been yours.', 'I know it. So do they.']]), walkedoff: [['I heard you quit.', 'I walked out and kept walking.']],
    champion: [['I heard you won.', 'I did. I cried when they led it off.']], auction: (i) => (i ? [['You paid too much.', 'I know what I paid.']] : [['That was a good price you got.', 'They paid too much. I think they meant to.']]), offer: [['So is it true about the college?', 'I read the letter four times.'], ['Are you going to go?', 'If my grades hold up.']], fair: [['I heard you won the pie.', 'It’s the lard. Don’t tell anybody.']], fairqueen: [['Look at you, fair queen.', 'My face hurt from smiling.']], buck: [['I heard about that buck.', 'It gets bigger every time I tell it.']], firstdeer: [['I heard you got your deer.', 'I shook for an hour after.']],
    windfall: [['Is it true about the money?', 'It’s true. The phone hasn’t stopped.'], ['What’ll you do with it?', 'Fix the roof first. After that I’ll go crazy.']], vote: [['You had a long night at the council.', 'You should try it from my chair.'], ['I saw how you voted.', 'Then you know what I think.']], election: [['Congratulations, I guess.', 'Ask me again after the first budget.'], ['You got my vote.', 'So you’re the one.']], mayor: [['Do I have to stand up when you come in?', 'Sit down.']], announce: [['So you’re running.', 'Somebody has to.']],
    betrayed: (i) => (i ? [['You shouldn’t have said anything.', 'I know. I can’t take it back.']] : [['I heard. That wasn’t right.', 'I told one person. One.']]), search: [['You had us all out looking.', 'So they tell me. I don’t remember much of it.']], found: (i) => (i ? [['You’re the one who found ' + '{0}.', 'I just walked where nobody else had.']] : [['We were all out looking for you.', 'So they tell me. Thank you.']]), wander: (i) => (i ? [['That was good of you, driving {0} home.', 'Anybody would have.']] : [['Are you warm enough?', 'I’m fine. Where are we going?']]), rescue: (i) => (i ? [['You were lucky.', 'I wasn’t lucky. I had help.']] : [['You’re a hero, you know.', 'I was standing there. That’s all.']]),
    benefit: [['The whole town turned out for you.', 'I didn’t know what to say to them.']], harvestbee: [['I heard they got your crop in.', 'I stood there and couldn’t say a word.']], charged: [['I heard.', 'Everybody heard. I have a lawyer. That’s all I can say.']], jailed: [['I heard.', 'Then you know.']], released: [['It’s good to see you.', 'It’s good to be seen.'], ['How is it, being home?', 'Quiet. I keep waiting for somebody to count me.']], dui: [['I heard about the other night.', 'I know. You don’t have to say it.']], verdict: [['I’m glad that’s over.', 'So am I.']], outburst: [['You had a lot to say the other day.', 'I know. I’d take it back if I could.']], robbery: [['I heard about that night. Are you all right?', 'I count the drawer with the door locked now.'], ['Did you see who it was?', 'I saw a hood and a hand. That’s what I told them.']], badcheque: [['I saw your name up there.', 'I know. I’m good for it. Next month.'], ['Anybody can have a bad month.', 'Most people don’t get theirs taped to the wall.']], burglary: [['I heard they broke in.', 'It’s not what they took. It’s that they were in there.']],
    dating: [['I hear you’re seeing somebody.', 'Who told you?', 'Everybody.']], reunited: [['You two worked it out.', 'We’re trying.']], graduated: [['So what now?', 'Everybody asks me that.'], ['You did it.', 'Barely.']], title: [['You did it. You really did it.', 'I still can’t believe it.'], ['The whole town’s proud of you boys.', 'I haven’t bought my own supper since.']], gtitle: [['You did it. You really did it.', 'I still can’t believe it.']], rivalry: [['I was at the game.', 'Then you saw it. I still see it.']], llseason: [['How are the kids?', 'They argue with the umpire. I’m proud of them.']],
    reunion: [['How was the reunion?', 'Everybody got old but me.']], movedin: (i) => (i ? [['How’s it going with {0} there?', 'We’re finding out who gets the good chair.']] : [['How’s the new place?', 'It isn’t home. But it’s close.']]), repaved: [['I see your street got paved.', 'I know what people say. It needed it.']], pancake: [['How many pancakes did you make?', 'I see them when I close my eyes.']], dogbite: (i) => (i ? [['How’s the leg?', 'It’ll heal. I walk the other way now.']] : [['How’s the dog?', 'On a chain now. I feel bad for the both of them.']]), truckclip: [['How’s the arm?', 'It’s fine. The bike’s dead.']], serviceloss: [['I heard about your job.', 'They told us on a Tuesday.']],
    left: [['So you’re really going.', 'We’re really going.']], feud: [['Are you two ever going to talk?', 'Not today.']], fight: [['I heard about the other night.', 'You should see my hand.']], argue: [['I heard you two had words.', 'It was nothing. It was mostly nothing.']], tablefight: [['I heard about your Thanksgiving.', 'We never did get to the pie.']], rooster: [['Your rooster got me up.', 'He gets everybody up. He’s fair about it.']], will: [['I heard about the will.', 'It’s a lot to carry, somebody else’s house.']], sideshop: [['I saw your sign.', 'I’ve had two calls already.']], orphans: [['How are you all doing over there?', 'We’re finding our feet.']], hitbycar: [['I heard about your dog.', 'He was a good dog.']]
  };
  // By tone, when the kind has no words of its own.
  const SELF1 = [['I heard. Good for you.', 'Thank you. It hasn’t sunk in yet.'], ['So it’s true?', 'It’s true.', 'Well, how about that.']], SELF_1 = [['I heard. I’m sorry.', 'Thank you. That means something.'], ['How are you holding up?', 'One day at a time.']], SELF0 = [['I heard about it.', 'I figured you had.'], ['I saw you in the paper.', 'They spelled it right, for once.']];
  // The two of them, when it happened to both.
  const BOTH1 = [['I still can’t believe it.', 'Neither can I.'], ['We did all right.', 'We did.']], BOTH_1 = [['I keep going over it.', 'So do I.'], ['Some time we’ve had.', 'I’m still thinking about it.']];
  // What the other one says back to news they had heard already: by kind, then by tone.
  const BACK = {
    death: ['I heard. I can’t get my head around it.', 'I know. That family has had enough.', 'I know. Somebody should take a plate over.', 'I heard. I had to sit down.', 'I know. I keep expecting to see that face on Main St.', 'I heard it at the store. Everybody went quiet.', 'I know. I turned the radio off when I heard.', 'I heard. You always think there’s more time.'], funeral: ['I know. I didn’t know what to say to anybody.', 'I heard. They did it right.', 'I know. I sent a card.', 'I heard. The food alone would’ve fed a county.', 'I know. I still don’t like funerals. Who does.'], lastofkind: ['No. There won’t.', 'I keep looking at the empty chair.'], lastwitness: ['I should’ve asked more questions.', 'That’s how it goes. Then it’s only a story.'], pleasantview: ['I know. It’s hard to see the house dark.', 'It was time. That doesn’t make it easy.'],
    divorce: ['I know. Everybody saw it coming but the two of them.', 'I won’t take sides. Not out loud.', 'I heard. You never know what goes on in a house.', 'I know. I’ll miss having them both over.', 'I heard. The house is what I think about.'], separated: ['I know. I feel for the both of them.', 'I won’t take sides. Not out loud.'], breakup: ['I heard. It happens.', 'I know. They’ll live.'], calledoff: ['I know. I already bought the dress.', 'I heard. Better now than after.'], feud: ['I won’t take sides. Not out loud.', 'I know. I seat them at different ends.'],
    left: ['I saw the truck. It’s one more dark house.', 'I heard. I meant to say goodbye.', 'I know. I’ll miss them.', 'I know. They didn’t make a fuss about it.', 'I heard. Everybody says they’ll write.', 'I saw the lights off. I figured.', 'I heard. I hope it’s better where they’re going.'], returned: ['I know. I saw the lights on.', 'I heard. This place pulls you back.', 'I know it. Good.', 'I heard. Everybody comes back once.', 'I know. I nearly didn’t recognize the car.'], arrived: ['I met them. They seem all right.', 'I know. I waved.', 'I heard. It’s about time we got somebody new.', 'I heard. I took a casserole over.', 'I saw the boxes. A lot of boxes.'], retired: ['I heard. What’ll happen with all that time?', 'I know. Good. It was time.', 'I heard. I’d last about a week.', 'I know. The rest of us are counting.', 'I heard. Lucky.'], lastshift: ['I heard there was cake.', 'I know. That’s the end of something.', 'I heard. I give it a month before the walls close in.', 'I know. Somebody else has that locker now.', 'I heard. That’s a lot of mornings.'],
    boughthome: ['I saw the truck out front.', 'I know. That house needs somebody.', 'I heard. I hope they like yard work.', 'I know. I always liked that porch.', 'I heard what they paid. Well, I heard a number.', 'I waved. They waved.'], fender: ['I heard. I’d have paid to see it.', 'I saw the dent.', 'I know. Nobody was hurt. That’s the main thing.', 'I heard the bang.', 'I know. I’m keeping my car in the garage.', 'I heard. It’ll be a while before that one’s forgotten.'], wedding: ['I know. I cried, and I don’t cry.', 'I heard it was nice.', 'I know. Good for them.', 'I heard. The cake was gone by eight.', 'I know. They looked like kids up there.', 'I heard there was dancing till they turned the lights on.'], engaged: ['I heard. It’s about time.', 'I know. I’m saving my good shoes.', 'I heard. I give it a year. A good one.', 'I know. I saw the ring from across the street.'], birth: ['I heard. Everybody’s doing fine.', 'I know. I’ve seen the pictures. Twice.', 'I heard. One more for the school.', 'I know. The light’s on over there all night.'], wedanniv: ['I know. I had the cake.', 'I heard. That’s a long time to share a bathroom.', 'I know. They still hold hands. I’ve seen it.', 'I heard. I don’t know how anybody does it.', 'I know. There was dancing. Sort of.'], bday: ['I heard. I hope I look that good.', 'I know. Where does it go?', 'I heard. I sent a card.'], caring: ['I know. That’s not an easy thing to do.', 'I heard. I should take something over.', 'I know. You see who people are.', 'I heard. I couldn’t do it.', 'I know. Somebody ought to spell them for a day.'],
    champion: ['I saw it. That was a big animal.', 'I heard. The whole barn was clapping.', 'I know. That’s a lot of early mornings.', 'I heard. I’ve never seen anybody so clean at a fair.'], injured: ['I was there. You could hear it.', 'I know. That poor kid.'], offer: ['I heard. The whole school’s talking.', 'I know. That’s something.'], rivalry: null, layoffs: ['I know. Those are families. Every one of them.', 'I heard. When the mill sneezes, the whole town catches cold.', 'I know. The bar was full by noon.', 'I heard. You don’t know what to say to them.'], lostcustomer: ['I heard. That’s a lot of work to lose.', 'I know. Everybody on my street is doing the math.', 'I heard. They’ll find somebody else. They’d better.'], newcustomer: ['I heard. It’s good to hear the trucks.', 'I know. Maybe they’ll take a few people on.'], board: ['I saw it on the way in.', 'I know. I drive past that board every day.'], shortweeks: ['I know. When the mill sneezes, the whole town catches cold.', 'I heard. It’s the start of something. It always is.', 'I know. We’re all doing the math.'], recession: ['I know. I put half of it back on the shelf.', 'We’ve seen it before. We’ll see it again.'],
    caughtdrawer: ['I heard. I’d have trusted that one with my house keys.', 'I know. You never think it’s somebody you know.', 'I heard. Forty dollars at a time.'], hailstorm: ['I know. I had the car in the yard.', 'We were lucky. Some people weren’t.', 'I know. My ears are still ringing.'], scammed: ['I heard. He came to my door too.', 'I know. A nice truck and a clipboard.'], gotfixed: ['Good. It was time.', 'I heard. That’s one less thing.'], fixedagain: ['I heard. You get what you pay for.', 'Again? They just did that.'], coldsnap: ['I know. I left the taps dripping.', 'I’ve got the oven door open.', 'I heard. Check your pipes.'], partfail: ['It’s always something.', 'I heard. That’s not cheap.'], leftbroken: ['I know. They haven’t got it to spend.', 'I noticed. I didn’t say anything.'], vfdjoin: ['Good. They need the hands.', 'I heard. Better them than me.'], soldout: ['I know. I got there too late.', 'I got the last one. Don’t tell anybody.', 'I heard. The truck can’t get through.'], lostsupplier: ['I noticed. It isn’t the same.', 'I know. Everything comes from Milford now.'], closedfor: ['I saw the note. I’m glad they did.', 'I know. That’s how it should be.'],
    closed: ['I know. I’ve been going there for years. Now where do we go?', 'I heard. One more empty window.', 'I heard. I should have gone in more.', 'I know. I walked by and tried the door anyway.'], opened: ['I’ve been in. It’s nice.', 'I heard. I hope it lasts.', 'I know. I give it a year, and I hope I’m wrong.', 'I heard. I’ll go in Saturday.'], handover: ['I know. It’s in good hands.', 'I heard. On a handshake. Good for them.'], lastpayment: ['I heard. Ten years. That’s keeping your word.'], barrule: ['I know. I read it off the board.', 'I heard. It won’t last. It might.'], tookover: ['I know. It’s in good hands.', 'I heard. We’ll see what changes.'], windfall: ['I heard. It couldn’t happen to me.', 'I know. Suddenly everybody’s a cousin.', 'I heard three different numbers.', 'I know. I bought a ticket on the way home.'], foreclosed: ['I know. I had to look away.', 'I heard. That could be any of us.'], evicted: ['I heard. That could be any of us.', 'I know. I saw the couch out on the lawn.'], checked: ['I heard. It’s the kind of thing you think about at night.', 'I know. That’s why you knock.'], vote: null, election: null, betrayed: ['I heard. Remind me who not to tell anything.', 'I know. That’s a rotten thing to do.'], argue: ['I heard them from the street.', 'I know. They’ll be fine by Sunday.'], promoted: ['I heard. It’s about time.', 'I know. We’ll see if it goes to anybody’s head.'], dating: ['I know. I have eyes.', 'I heard. Good. That’s good.'],
    herdsick: ['I heard. You can work forty years and that’s two weeks.', 'I know. I drove out. There’s nothing to say.'], herdsale: ['I know. I had to pull over and let the trucks by.', 'I heard. There have been cows on that hill as long as I’ve been here.'],
    frost: ['I know. I had every sheet in the house out there.', 'I know it. I told everybody to wait till Mother’s Day.'], coyote: ['I heard them last night. I brought ours in.', 'I know. They come right up to the porches now.'], bigbuck: ['I’ve seen him. I didn’t tell anybody where.', 'My cousin says twenty points. My cousin says a lot of things.'],
    snowday: ['I know. I had to shovel it.', 'The kids were thrilled. I wasn’t.'], icestorm: ['I know. I walked like a penguin.', 'I know it. I fell getting the paper.'], blizzard: ['I’ve never seen it like that.', 'I couldn’t find my car.'], heatwave: ['I know. I slept on the kitchen floor.', 'I know it. I’m not going out again till October.'], recordwx: ['I believe it.', 'I’ve never seen it like that. Not in all my years.'], drought: ['I know. The creek’s down to stones.', 'I know. I water the tomatoes with the dishwater.', 'I know it. They’re praying for rain at church.'], flood: ['I know. I’ve never seen it like that.', 'We were lucky. Some people weren’t.'], tornado: ['I know. I was in the cellar.', 'We were lucky. Some people weren’t.'], fishkill: ['I smelled it before I saw it.', 'And nobody knows a thing about it, I bet.'], outage: ['I know. I found the candles after it came back on.', 'I know. We ate the ice cream.', 'I heard it go. Then nothing.'],
    search: ['I know. I couldn’t sleep.', 'I was out there till two.', 'I heard them calling, all the way from my porch.', 'I went out with a flashlight. I didn’t know what else to do.', 'I left my porch light on all night.', 'I couldn’t sit home. Could you?'], gasprices: ['I know. I put in half a tank and called it full.', 'I saw the sign. I kept driving.'], wander: ['I heard. Somebody ought to put a bell on that door.', 'I know. That family doesn’t sleep.'], released: ['I know. Let people be.', 'I heard. I hope it sticks.'], fair: ['I know. I had a piece.', 'I heard. Nobody else had a chance.'], boughtrent: ['I heard. One more landlord.', 'I know. Let’s see if the roof gets fixed.'], sideshop: ['I saw the sign.', 'I know. I might have some work for that.'], millshift: ['I know. People can pay their bills.', 'I heard. It’s about time there were some hours.'], fullweeks: ['I know. People can pay their bills.', 'I heard. I’ll believe it when it lasts.'], graduated: ['I know. They looked about twelve.', 'I heard. There goes another bunch.'], reunion: ['I saw them all out in the parking lot.', 'I heard. They were loud.'], levee: ['I know. I went down to look.', 'I heard. That levee paid for itself.'], found: ['I heard. I sat down when they told me.', 'I know. Thank God.'], crash: ['I heard. I hate that road.', 'I know. It could have been worse.', 'I heard. I slow down there now.', 'I heard the siren. I counted who was home.'], charged: ['I saw it. You never know with people.', 'I heard. Let’s wait and see what they prove.', 'I know. I can’t stop thinking about the family.', 'I heard. It’ll be all over the county.'], robbery: ['I heard. Over a drawer of ones and fives.', 'I know. All alone in there.', 'I heard. In this town.'], badcheque: ['I saw it. I looked at the gum instead.', 'I know. It could be any of us.'], burglary: ['I heard. We lock the door now.', 'I know. I put the dog in the front room.', 'I heard. In this town.'], dogbite: ['I heard. Somebody ought to fix that gate.', 'I know. I cross the street at that house.', 'I heard. The dog’s not the one I blame.', 'I heard. My boots would’ve been gone too.', 'I know. It was bound to happen.', 'I heard. Everybody’s dog is an angel till it isn’t.'], pancake: ['I was there. I’m still full.', 'I never miss it.'], budget: ['It’s our money. I read every line.', 'I saw it in the paper.'], repaved: ['I noticed. Now do mine.', 'I saw. It took them long enough.'], auction: ['I saw. That’s how it’s done here.', 'I know. That’s why I like this place.'], buck: ['I heard. It was bigger this morning than it was last night.', 'I saw it. It’s a nice one.'], season: null, title: ['I was there. I lost my voice.', 'I know. The whole town was out in the street.'], hurt: ['I heard. That machine ought to be scrap.', 'I know. That could be anybody on the line.', 'I heard. They stopped the line for an hour.'], movedin: ['I heard. That’s a full house.', 'I know. Good for them.'], outburst: ['I was there. I looked at my shoes.', 'I heard. It’s been building up.'], serviceloss: ['I know. One more thing we have to drive for.', 'They take a little more every year.'], fairqueen: ['I saw. She waved at me.', 'I know. Good for her.'], harvestbee: ['I know. That’s what a town’s for.', 'I heard. Nobody even asked them.', 'I know. You don’t see that in a city.'], benefit: ['I was there. That’s what a town’s for.', 'I know. I put in what I could.'], will: ['I heard. Somebody’s always sore after.', 'It’s not our business. But I heard.'], dollaropen: ['I went in to look. I came out with four things.', 'I’m not setting foot in it. We’ll see how long that lasts.'], ranoff: ['I heard. I hope there’s been a call.', 'I know. I hope somebody’s looking.'], rooster: ['I know. I hear him from my place.', 'Somebody’s going to eat that bird.'],
    expand: ['I heard. I know somebody who could use the work.', 'I saw the trucks going in.', 'I know. That’s a few more paychecks on Main St.', 'I heard. I’ll believe it when the roof’s on.', 'I know it. You don’t bet against that place.', 'I heard. Better here than Milford.'],
    adoption: ['I heard. That’s the best news I’ve had all month.', 'I know. I’ve been knitting.', 'I met the little one. Shy.', 'I know. That house was too quiet.', 'I heard. Some kid just got lucky. So did they.'],
    jailed: ['I heard. I don’t know what to think.', 'I know. It’s the family I feel for.', 'I heard. It’s been coming a while.', 'I know. There’s nothing good about it for anybody.'],
    unionvote: ['I know. I heard about it from both sides.', 'I heard. Half the bar was for it, and half wasn’t.', 'I know. We’ll see what the mill does now.', 'I heard. I kept my mouth shut.']
  };
  const BACK1 = ['I heard. Good for them.', 'I know. This town needed some good news.', 'I heard. Now that’s something.', 'I know it. I’m glad.', 'I heard. It’s about time somebody caught a break.', 'I know. That made my day.', 'I heard it twice before breakfast.'], BACK_1 = ['I heard. It’s a shame.', 'I know. I don’t know what to say about it.', 'I heard. I don’t like to think about it.', 'I heard. That’s hard.', 'I know. It could be any of us.', 'I heard. I didn’t want it to be true.'], BACK0 = ['I heard.', 'I know. Everybody’s got an opinion.', 'I heard something about it.', 'I know. I’m staying out of it.', 'That’s what they tell me.', 'I heard. I only got half the story.'], BACK_2 = ['I know. Don’t remind me.', 'There’s always next year.'];
  // How somebody comes to it. Never the same way for a death as for a wedding.
  const OPEN = { good: ['', 'You heard? ', 'Did you hear? ', 'Guess what. '], bad: ['', '', 'I suppose you heard. ', 'I keep thinking about it. '], dead: ['', '', 'I suppose you heard. ', 'I can’t believe it. '], plain: ['', 'You heard? ', 'Did you see? '] };
  // The same news days later (PREP): nobody tells it as new any more. By tone, how it comes up again and what is said back;
  // LATEW is for what the sky or the council did, which nobody "hears about" twice. THIRD is what the first one may say last.
  const LATE = { good: ['', 'I was just thinking about it. ', 'People are still talking about it. ', 'It’s still the best news in town. '], bad: ['', 'I’m still thinking about it. ', 'It’s still all anybody talks about. ', 'I can’t stop turning it over. '], dead: ['', 'I still can’t believe it. ', 'I keep thinking about it. ', 'It hasn’t sunk in. '], plain: ['', 'People are still going on about it. ', 'I keep hearing about it. ', 'It came up again at the counter. '] };
  const LATEB = { good: ['I know. You’re the fifth one to tell me. I don’t mind.', 'I know. It’s nice to have something good to talk about.', 'I know. I was just saying so.'], bad: ['I know. It takes a while.', 'I know. Everybody I see brings it up.', 'I know. I thought it would have died down by now.'], plain: ['I know. That’s old news by now.', 'I know. Everybody I see brings it up.', 'So I keep hearing.'] };
  const NOLATE = { snowday: 1, icestorm: 1, blizzard: 1, heatwave: 1, recordwx: 1, drought: 1, outage: 1, opener: 1, pancake: 1, titlerun: 1 };
  const THIRD = { good: ['It’s nice to see.', 'Well. Good.', 'You don’t hear that every day.', 'It’s about time.'], bad: ['It makes you think.', 'You want to help, and you don’t know how.', 'I don’t know what you do about a thing like that.', 'Well. I don’t like it.'], plain: ['Well. We’ll see.', 'That’s how it goes around here.', 'That’s all I know about it.', 'Well. That’s that, I suppose.'] };
  const HOUSEK = { arrived: 1, boughthome: 1, builthome: 1, foreclosed: 1, evicted: 1, sold: 1 }; // (a whole house's news)
  const NOKIN = { lostcustomer: 1, newcustomer: 1, board: 1, layoffs: 1, shortweeks: 1, fullweeks: 1, millshift: 1, millnotice: 1, millreopen: 1, millreprieve: 1, millclosed: 1, expand: 1, vote: 1, repaved: 1, budget: 1, announce: 1, pancake: 1, rivalry: 1, season: 1, gseason: 1, llseason: 1, dollaropen: 1, truckclip: 0 };
  const near2 = (p, q) => p === q || (p.hh >= 0 && p.hh === q.hh) || ['spouse', 'parent', 'child', 'sibling'].indexOf(ST.kin(p, q)) >= 0;
  // Z.evTalk(T, e, a, b, pick): what two people say about something that happened: { L: [[who, line]], flat }. pick(list,
  // key) chooses. When it happened to one of them, the other asks after it; when it happened to somebody close to the one
  // hearing it, they are asked how that one is doing; else it is told, and answered by somebody who had heard.
  Z.evTalk = (T, e, a, b, pick, day) => {
    const late = !NOLATE[e.k] && day != null && day - e.d >= 4; // (four days on it is not news: nobody asks whether you heard)
    const x = e.x || {}, tone = toneOf(e), W0 = whose(e), in0 = (q) => (W0.indexOf(q.id) >= 0 || (HOUSEK[e.k] && q.hh >= 0 && W0.some((id) => P1(id) && P1(id).hh === q.hh)) ? 0 : -1), ia = in0(a), ib = in0(b), L = [], S = (p, t) => { if (t) L.push([p, t]); }, three = (l, p, q) => { S(p, l[0]); S(q, l[1]); S(p, l[2]); }, flat = tone < 0;
    const nm = (i) => { const p = P1(e.w[i]); return !p ? 'somebody' : near2(p, a) || near2(p, b) ? p.fn : p.fn + ' ' + p.ln; }, fill = (l) => l.map((t) => t.replace('{0}', P1(e.w[0]) ? P1(e.w[0]).fn : 'them'));
    if (ia >= 0 && ib >= 0) { three(pick(tone > 0 ? BOTH1 : BOTH_1, 1), a, b); return { L: L, flat: true, own: 1 }; }
    if (ia >= 0 || ib >= 0) {
      const me = ia >= 0 ? a : b, o = me === a ? b : a, s0 = SELF[e.k], s = typeof s0 === 'function' ? s0(Math.max(0, e.w.indexOf(me.id)), e) : s0;
      // (Somebody who voted against the winner does not say they voted for them; a husband does not ask how the house is.)
      const ls = (s || (tone > 0 ? SELF1 : tone < 0 ? SELF_1 : SELF0)).filter((l) => !(e.k === 'election' && /my vote/.test(l[0]) && ST.aff(o, me) < 20) && !(me.hh === o.hh && /house\?|moved in|settled in|somewhere to go|have you back|truck out front|how do you like it here/i.test(l[0])));
      three(fill(pick(ls.length ? ls : BOTH_1, 1)), o, me); return { L: L, flat: flat || tone === 0, own: 1 };
    }
    // Somebody close to one of the two.
    // (What the mill, a team or the council did is nobody's family news.)
    const kin = (q) => (NOKIN[e.k] ? [] : W0).concat(e.k === 'funeral' || e.k === 'death' ? e.w.slice(0, 1) : []).map(P1).find((p) => p && p !== q && near2(p, q)), ka = kin(a), kb = kin(b);
    if (kb && kb.d && (e.k === 'death' || e.k === 'funeral' || e.k === 'lastofkind' || e.k === 'diedaway')) { three(ka ? pick([['I keep thinking about ' + kb.fn + '.', 'So do I.'], ['The house is quiet without ' + kb.fn + '.', 'I keep the radio on.']], 1) : pick([['I was sorry to hear about ' + kb.fn + '.', 'Thank you. It doesn’t seem real.'], ['How are you holding up?', 'One day at a time.', 'Call me. Any hour.']], 1), a, b); return { L: L, flat: true, own: 1 }; }
    if (kb && !kb.d) {
      const he = ST.pro(kb, 'he'), kn = kb.fn === a.fn || kb.fn === b.fn ? ST.full(kb) : kb.fn, young = kb.b > b.b + 4000;
      three(ka ? pick(tone > 0 ? [['I’m happy for ' + kn + '.', 'So am I. Don’t tell ' + ST.pro(kb, 'him') + ' I said so.'], ['How about ' + kn + '?', 'I know. I’m glad.']] : tone < 0 ? [['I’m worried about ' + kn + '.', 'So am I.'], ['Have you talked to ' + kn + '?', 'Last night. ' + ST.pro(kb, 'He') + ' says ' + he + '’s all right.']] : [['Have you talked to ' + kn + '?', 'Not since. I will.']], 1)
        : pick(tone > 0 ? [['I heard about ' + kn + '. That’s good news.', 'It is. ' + ST.pro(kb, 'He') + ' won’t stop talking about it.'], young ? ['You must be proud of ' + kn + '.', 'I am. Don’t tell ' + ST.pro(kb, 'him') + '.'] : ['Tell ' + kn + ' I heard.', 'Everybody has. I’ll tell ' + ST.pro(kb, 'him') + '.']] : tone < 0 ? [['How’s ' + kn + ' doing?', 'One day at a time.'], ['I heard about ' + kn + '. If you need anything, call.', 'I will. Thank you.']] : [['I heard about ' + kn + '.', 'I know. I’d rather not get into it.'], ['How’s ' + kn + '?', 'Same as ever. Busy.']], 1), a, b);
      return { L: L, flat: tone <= 0, own: 1 };
    }
    // Told, and answered by somebody who had heard it already.
    const says = SPOKE[e.k] ? SPOKE[e.k](e, nm, x, (i, f) => (P1(e.w[i]) ? ST.pro(P1(e.w[i]), f) : f)) : [], line = says.length ? pick(says, 'spoke') : ST.text(e).split(/(?<=[.?!]) (?=[A-Z])/)[0].replace(/ for \$[\d,]+/g, ''), dead = e.k === 'death' || e.k === 'funeral' || e.k === 'diedaway' || e.k === 'killing' || e.k === 'millaccident' || /^There won’t|^It isn’t the same|was the last one/.test(line);
    // (Something that is a question already, or about the weather outside the window, needs no way in.)
    const op = /^(Look who|Have you|Did you|How about|It’s final|It’s over|I saw|I never|I ate|That was|We lost|I suppose)/.test(line) || /\?$/.test(line.split(/(?<=[.?!]) /)[0]) || e.k === 'funeral' || ['snowday', 'icestorm', 'heatwave', 'blizzard', 'drought', 'recession', 'recovery'].indexOf(e.k) >= 0 ? '' : pick((late ? LATE : OPEN)[dead ? 'dead' : tone > 0 ? 'good' : tone === -1 ? 'bad' : 'plain'], 'open');
    // Each tells it the way they hold it (S17-B, D20), and says so when the other one has it differently. Not when somebody died of it.
    const va = ST.vers(e) && x.dead == null && !x.died && e.w.indexOf(b.id) < 0 && !(ka && !ka.d) ? ST.versionOf(a, e) : null, vb = va ? ST.versionOf(b, e) : null, nv = (id) => nm(e.w.indexOf(id));
    if (va) { S(a, op + line + ' ' + ST.verText(e, va.b, va.s, nv)); if (vb && vb.b !== va.b) { S(b, pick(['That’s not how I heard it. ', 'That isn’t what they told me. ', 'I heard it the other way. '], 2) + ST.verText(e, vb.b, vb.s, nv)); return { L: L, flat: flat }; } }
    else S(a, op + line);
    if (ka && !ka.d) { S(b, tone > 0 ? pick([ka.b > a.b + 4000 && e.k !== 'dating' ? 'I heard. You must be proud.' : 'I heard. Good for ' + ST.pro(ka, 'him') + '.', 'I know. I’m glad.'], 2) : tone < 0 ? pick(['I heard. How are you doing with it?', 'I heard. I’m sorry.'], 2) : 'I heard.'); if (/doing with it\?$/.test(L[L.length - 1][1])) S(a, 'We’re managing.'); return { L: L, flat: true, own: 1 }; }
    if (ka && ka.d) { S(b, pick(['I’m so sorry.', 'I heard. I’m sorry.'], 2)); return { L: L, flat: true, own: 1 }; }
    if (e.w.indexOf(b.id) >= 0) { S(b, pick(['I know. I was there.', 'I was there.'], 2)); return { L: L, flat: flat }; }
    const subj = P1(e.w[0]), mill = b.job && b.job.pl === T.millId;
    if (e.k === 'election' && subj) S(b, ST.aff(b, subj) > 10 ? 'I voted for ' + ST.pro(subj, 'him') + '. I’ll say it.' : 'Not with my vote.');
    else if (e.k === 'vote') S(b, x.pass ? pick(['I heard. About time.', 'We’ll see who pays for it.', 'I’ll believe it when I see it.'], 2) : pick(['What do we even have a council for?', 'I heard. Good. We don’t need it.', 'They’ll bring it up again. They always do.'], 2));
    else if (mill && (e.k === 'layoffs' || e.k === 'shortweeks' || e.k === 'millnotice' || e.k === 'millclosed')) S(b, 'I know. I’m waiting to see if my name’s next.');
    else if (tone === -2) S(b, pick(BACK_2, 2));
    else if (e.k === 'llseason') S(b, pick(['I know. I went to a few.', 'I heard. They were cute out there.'], 2));
    else if (e.k === 'season' || e.k === 'gseason') S(b, pick(['I know. I went to most of them.', 'I heard it on the radio.'], 2));
    else if (e.k === 'rivalry') S(b, pick(['I know. I was there.', 'I know it. I can still hear it.', 'I heard it on the radio.'], 2));
    else if (/^(Did you make it|Did you get out|Have you been)/.test(line)) S(b, /^Have you/.test(line) ? 'I went the first week. It’s nice.' : pick(['I was there early.', 'I wouldn’t miss it.'], 2));
    else S(b, e.k === 'flood' && x.levee ? pick(BACK.levee, 2) : e.k === 'snowday' && x.i ? pick(BACK.icestorm, 2) : late && !dead && pick([1, 0, 0], 'late') ? pick(LATEB[tone > 0 ? 'good' : tone < 0 ? 'bad' : 'plain'], 2) : pick(BACK[e.k] && BACK[e.k].length ? BACK[e.k].filter((t) => (!/I know\. That poor kid/.test(t) || (subj && T.day - subj.b < 7300)) && (e.k !== 'left' || e.w.length > 1 || x.n > 1 || !/dark house|lights off/.test(t))) : tone > 0 ? BACK1 : tone < 0 ? (x.an != null || e.k === 'putdown' || e.k === 'pet' ? BACK_1.filter((t) => !/any of us/.test(t)) : BACK_1) : BACK0, 2));
    if (dead && e.k !== 'funeral' && !/^There won’t|^It isn’t the same|was the last one/.test(line) && L.length < 3 && pick([1, 0], 'dead3')) S(a, pick(['You just never know.', 'I keep thinking it could have been any of us.', 'It won’t be the same.', 'You’re supposed to have more time than that.'], 3));
    else if (!dead && !NOLATE[e.k] && L.length < 3 && !/\?$/.test(L[L.length - 1][1]) && pick([1, 0, 0], 'third')) S(a, pick(THIRD[tone > 0 ? 'good' : tone < 0 ? 'bad' : 'plain'], 3));
    return { L: L, flat: flat };
  };
  Z.SPOKE = SPOKE; // (tests/screens.js says every one of them)
  // Z.talk(T, record, now): { r, a, b, others, group, pl, when, about, topic, ev, lines: [{ w, t }], after: [{ t, sec }] }.
  Z.talk = (T, r, now) => {
    now = now || { day: T.day, hour: 23 };
    const P = T.P, a = P[r[3]], grp = r[4] < 0 ? T.G[r[9]] : null, who = Z.tkWho(T, r), others = grp ? who.slice(1).map((id) => P[id]) : [], x = r[8], bits = r[7], B0 = ST.TKB;
    const b = grp ? (r[5] === 'news' && P[x] && x !== a.id ? P[x] : r[5] === 'issue' && P[x[5]] ? P[x[5]] : others.length ? others[Math.floor(Z.h('tkb', r[0], r[3]) * others.length)] : null) : P[r[4]];
    const L = [], out = { r: r, a: a, b: b, others: others, group: grp, pl: r[2], when: Z.tkWhen(r, now), about: Z.tkAbout(T, r), topic: '', ev: -1, lines: L, after: [] };
    if (!b) { out.topic = 'Small talk'; L.push({ w: -1, t: 'Nobody from that table is around to ask.' }); return out; }
    const TR = ST.D.TR, h = (k) => Z.h('tk', r[0], r[1], r[3], r[4], k), pick = (arr, k) => arr[Math.floor(h(k) * arr.length)], pro = ST.pro;
    let flat = false; const used = {}, S = (p, t) => { if (t) L.push({ w: p.id, t: Z.say(p, jr(t), { to: grp ? null : p === a ? b : a, co: others.concat(a, b), pl: r[2], seed: r[0] * 7 + L.length, flat: flat, used: used, prev: L.length ? L[L.length - 1].t : '' }) }); }, N = (t) => L.push({ w: -1, t: adultW(t) });
    const F = (p) => (who.some((id) => id !== p.id && P[id] && P[id].fn === p.fn) || (r[5] === 'ask' && P[x[3]] !== p && P[x[3]].fn === p.fn) ? ST.full(p) : p.fn); out.nm = F; // (a father and son of one name are told apart)
    // Somebody nosy caught half of it (S12-C, D33): the private talk is kept with that event, so its words say so.
    let heard = null; if (bits & B0.priv) { const key = Z.tkKey(r); for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= r[0]; i--) { const e = T.E[i]; if (e.k === 'misheard' && e.x.tk && Z.tkKey(e.x.tk) === key) { heard = P[e.w[0]]; break; } } }
    const three = (l, p, q) => { S(p, l[0]); S(q, l[1]); S(p, l[2]); };
    const aft = (t, sec) => out.after.push({ t: adultW(jr(t)), sec: sec ? 1 : 0 });
    const priv = !!(bits & B0.priv), caught = () => { if (heard) aft(ST.full(heard) + ' caught half of it, and filled in the rest.', 1); };
    if (r[5] === 'news' || r[5] === 'secret') {
      const u = T.R[r[6]]; out.ev = u && T.ei[u.ev] ? u.ev : -1; out.topic = r[5] === 'secret' ? 'A secret' : 'Gossip';
      if (u) {
        const ver = u.kn[b.id] != null ? u.kn[b.id] : u.kn[a.id] != null ? u.kn[a.id] : 0, v = u.v[ver] || u.v[0], subj = P[v.w[0]], text = ST.rumorText(u, u.v[ver] ? ver : 0, nmF), likes = subj && subj !== b ? ST.aff(b, subj) : 0;
        const dq = !!(bits & B0.doubted), no = !!(bits & B0.refused), knew = !(bits & B0.learned);
        if (hushR(T, u)) { out.ev = -1; out.topic = 'Kept quiet'; N(F(a) + ' and ' + F(b) + ' kept their voices down.'); S(a, 'That family has enough to carry. Leave it alone.'); S(b, 'I wasn’t going to say a word.'); aft('They talked about a family in town, and let it go.'); return out; }
        if (r[5] === 'secret') { flat = true; three(pick([['Can I tell you something?', 'You know you can.'], ['I have to tell somebody.', 'Then tell me.'], ['This stays with you.', 'It won’t go past me.'], ['Have you got a minute?', 'Sit down.']], 1), a, b); S(a, TOLD(T, u, a)); S(b, no ? 'No. I don’t want to believe that.' : dq ? 'Are you sure? Maybe it isn’t as bad as you think.' : pick(['It stays with me.', 'Thank you for telling me.', 'How long have you been carrying that?'], 3)); }
        else if (u.k === 'mill') { S(a, pick(['Have you heard? The mill is going to close.', 'Word is the mill is closing.', 'I heard it from somebody on the line. The mill is closing.'], 1)); S(b, knew ? 'You’re not the first to tell me.' : no || dq ? pick(['People have been saying that for years.', 'I’ll believe it when it’s in the Ledger.'], 2) : b.job && b.job.pl === T.millId ? 'They’d have told us. Wouldn’t they?' : 'Lord help this town if it does.'); }
        else if (v.w.indexOf(b.id) >= 0 && u.ab.indexOf(b.id) < 0) { flat = true; S(a, 'People are saying something about you. I thought you should hear it from me.'); S(b, 'What are they saying?'); S(a, 'You won’t like it. It isn’t kind.'); S(b, 'It isn’t true, either. Who started it?'); }
        else if (b.sp >= 0 && v.w.indexOf(b.sp) >= 0) { flat = true; S(a, 'I hate to be the one to tell you this.'); S(b, 'Then say it.'); S(a, text + '.'); S(b, no ? 'You’re wrong about ' + pro(P[b.sp], 'him') + '. Don’t say it again.' : dq ? 'Who told you that?' : 'How long has everybody known?'); }
        else {
          const hard = ['hard', 'health', 'low', 'pills', 'guilt', 'blood', 'past'].indexOf(u.k) >= 0, fam = !!FAMK[u.k]; flat = true;
          const op = pick(hard ? ['I’m only telling you because I’m worried. ', 'This isn’t gossip. ', 'Somebody ought to know. '] : ['You didn’t hear this from me. ', 'I shouldn’t say anything. But ', 'Keep this to yourself. ', 'Have you heard? '], 1); S(a, op + (/But $/.test(op) ? lc1(text) : text) + '.');
          S(b, fam ? (no ? 'No. I won’t believe that.' : knew ? 'You’re not the first to tell me.' : dq ? 'Who told you that?' : u.k === 'windfall' ? pick(['Good for them.', 'Must be nice.'], 2) : u.k === 'debt' ? pick(['I had no idea.', 'I wondered why they stopped coming out.'], 2) : pick(['I wouldn’t sleep a night in there.', 'It’s only a house.'], 2)) : no ? pick(['No. ' + subj.fn + '? I won’t believe that.', 'Not ' + subj.fn + '. Don’t say that to me.'], 2) : knew ? pick(['You’re not the first to tell me.', 'That’s twice now I’ve heard that.'], 2) : dq ? pick(['Who told you that?', 'I’ll believe it when I see it.', 'People say a lot of things.'], 2) : likes > 35 ? 'Oh, no. Is ' + pro(subj, 'he') + ' all right?' : likes < -15 && !hard ? pick(['I always wondered about ' + pro(subj, 'him') + '.', 'That doesn’t surprise me one bit.'], 2) : hard ? pick(['I’m sorry to hear that.', 'That’s a shame. It is.', 'Does anybody else know?'], 2) : b.t[TR.nosy] < 35 ? 'Well. That’s ' + pro(subj, 'his') + ' business.' : pick(['Since when?', 'Does anybody else know?', 'I had a feeling.'], 2));
          S(a, /anybody else know\?$/.test(L[L.length - 1].t) ? 'Not from me, they don’t.' : pick(no || dq ? ['I’m only saying what I heard.', 'Believe what you want.'] : ['That’s all I know.', 'I have it from somebody who’d know.'], 3));
        }
        const sec = !u.pub && !u.dead;
        if (r[5] === 'secret') aft(F(b) + ' is now carrying ' + F(a) + '’s secret.' + (no ? ' ' + pro(b, 'He') + ' won’t believe it.' : dq ? ' ' + pro(b, 'He') + ' isn’t sure it’s true.' : ''), 1);
        else if (knew) aft(F(b) + ' had heard it before.' + (ST.stanceOf && u.kn[b.id] != null && ST.stanceOf(b, u) === 'believes' ? ' Now ' + pro(b, 'he') + ' believes it.' : ''), sec);
        else aft(F(b) + ' learned that ' + lc1(text) + '. ' + pro(b, 'He') + (no ? ' won’t believe it.' : dq ? ' doubts it.' : ' believes it.'), sec);
        const wrong = v.tw === 2 || v.w.join() !== u.v[0].w.join(); if (wrong || (u.x && u.x.unproven)) aft(wrong ? 'It isn’t true.' : 'Nobody has proved it.', 1);
        caught();
      }
    } else if (r[5] === 'ask') {
      const s = P[x[3]], o = s === a ? b : a; out.topic = 'Asked after'; out.ev = T.ei[x[1]] ? x[1] : -1; flat = true;
      three(ASK[x[0]](T, s, x), o, s);
      aft(x[2] === 'wait' ? F(o) + ' will ask again.' : F(s) + ' was glad to be asked after.', 0); if (heard) caught(); else if (priv) aft('That was between the two of them.', 1);
    } else if (r[5] === 'worry') {
      const o = x[2] >= 0 ? P[x[2]] : null, f = WOR[x[0]] || WOR.strain, w = a.job && T.L[a.job.pl] && T.L[a.job.pl].k === 'farm' ? 'farm' : 'shop', l = f(o || b, pro(o || b, 'he'), pro(o || b, 'him'), pro(o || b, 'He'), w); out.topic = 'On ' + pro(a, 'his') + ' mind'; out.ev = worryEv(T, x, r[0]); flat = true;
      // (The next way of saying it every forty days, which is as often as they come back to the same worry: sim14.js p.wt.)
      three(l[(Math.floor(Z.h('wor', a.id, x[0]) * l.length) + Math.floor(r[0] / 40)) % l.length], a, b);
      if (heard) caught(); else aft('Nobody else heard it.', 1); aft(F(a) + ' trusts ' + F(b) + '.', 1);
    } else if (r[5] === 'event' && T.ei[x]) {
      const e = T.ei[x], t = ST.hushed(e) ? { L: [[a, 'I won’t say a word about it.'], [b, 'Then I won’t ask.']], flat: true } : Z.evTalk(T, e, a, b, pick, r[0]); out.ev = e.i; out.topic = 'The news'; flat = !!t.flat;
      t.L.forEach((l) => { used.fact = 1; S(l[0], l[1]); }); used.fact = 0;
      out.after.push({ t: 'Nothing changed. ' + (t.own ? 'It was good to be asked.' : e.m >= 3 ? 'The whole town has heard by now.' : 'It was going around already.'), sec: 0 });
    } else if (r[5] === 'issue') {
      // What the council is about to vote on, or somebody is running on (S12-C, D36): what each of them thought, and
      // whether one came away thinking otherwise. x: [question, a's view, b's view, who changed or -1, what now].
      const k = x[0], w = ST.askW(k), I = ISSL[k] || ISSL[''], m = P[x[3]], side = (v, n) => { const l = h(n + 'g') < 0.7 ? I[v > 0 ? 0 : 1] : ISSG[v > 0 ? 0 : 1]; return l[Math.floor(h(n) * l.length)]; }, va = x[1], vb = x[2]; out.topic = 'The vote'; out.ev = -1;
      S(a, va ? side(va, 'is1') : pick(['I can’t make up my mind about ' + w + '.', 'What do you think about ' + w + '?', 'I go back and forth on ' + w + '.'], 'is0'));
      if (!vb) S(b, va ? pick(['Maybe. I haven’t decided.', 'I can see it both ways.', 'Ask me the night of the vote.'], 'is2') : pick(['Same here.', 'I was hoping you’d know.'], 'is2'));
      else if (va && (va > 0) === (vb > 0)) { const s2 = side(vb, 'is3'); S(b, s2 === L[0].t || side(va, 'is1') === s2 ? pick(['That’s what I’ve been saying.', 'You and me both.'], 'is4') : s2); }
      else S(b, side(vb, 'is3'));
      // (The one who comes round has heard both sides first.)
      if (m === b) S(a, va ? pick(['Think about it, though.', 'I’m only telling you how it looks to me.', 'Ask anybody who’d have to live with it.'], 'is7') : pick(['Is it that simple, though?', 'I keep hearing the other side of it, too.'], 'is7'));
      if (m) { const o = m === a ? b : a, to = x[4], was = m === a ? va : vb, soft = Math.abs(to) < Math.abs(was), away = ((to - was) > 0) !== ((m === a ? vb : va) - was > 0) || was === (m === a ? vb : va); S(m, away ? pick(['If you’re on that side of it, maybe I’m on the other.', 'Funny. The more you talk, the less I agree.'], 'is5') : soft ? pick(['Huh. I hadn’t thought of it that way.', 'You may have a point.', 'I don’t know. Maybe I’ve had it wrong.'], 'is5') : was === 0 ? pick(['All right. You’ve talked me into it.', 'When you put it like that, I’m with you.'], 'is5') : pick(['I was already leaning that way. Now I’m sure.', 'That settles it for me.'], 'is5'));
        aft(F(m) + ' was ' + ST.viewW(was) + '. Now ' + pro(m, 'he') + '’s ' + ST.viewW(to) + '.', 0); if (away) aft(pro(m, 'He') + ' doesn’t much like agreeing with ' + F(o) + '.', 1); }
      else { if ((va > 0 && vb < 0) || (va < 0 && vb > 0)) S(a, pick(['We’ll see how they vote.', 'Well. That’s why they count hands.', 'We’re not going to settle it here.'], 'is6')); aft('Nobody changed their mind.', 0); }
    } else if ((r[5] === 'weather' || r[5] === 'place') && Z.listTalk(r, b)) { out.topic = 'Things to get to'; three(Z.listTalk(r, b), a, b);
    } else if (r[5] === 'weather') { out.topic = 'The weather'; three(pick(SKY[x] || SKY[0], 1), a, b); }
    else if (r[5] === 'place') { out.topic = 'The usual talk'; three(pick((EVERL[x] || SKY[0]).filter((l) => !/going to rain/.test(l[0]) || (ST.rainSoon(r[0]) && ST.weatherAche(a))), 1), a, b); } // (a knee says rain only the day before it rains: S16-B)
    // Whose dog is sick (S13-A): only one that is failing, and only when it had begun by then.
    else if (sickPet(T, a, b, r[0]) && h('sick') < 0.35) {
      const [an, own] = sickPet(T, a, b, r[0]), o = own === a ? b : a, H = (f) => ST.apro(an, f); out.topic = 'An old ' + an.k;
      three(o.hh === own.hh ? pick([[an.n + ' didn’t eat again.', 'Sit with ' + H('him') + ' a while.', 'I was going to.'], ['Leave the light on for ' + an.n + ' tonight.', 'I always do.']], 1) : pick([['How’s ' + an.n + '?', an.fx.il ? 'Sick. The vet says it’s ' + ST.D.BREEDS[an.br][6] + '.' : 'Old. ' + H('He') + ' sleeps all day now.', 'Give ' + H('him') + ' a scratch from me.'], ['I didn’t see ' + an.n + ' out this morning.', H('He') + ' doesn’t get up much anymore.', 'That’s hard. I’m sorry.']], 1), o, own);
    }
    // The old and the new way with a dog (S18-A, D59): somebody who was thirty when they lived outside, and whoever lets one sleep on the bed.
    else if (petWays(T, a, b) && h('ways') < 0.3) {
      const [an, own, bed] = petWays(T, a, b), o = own === a ? b : a, H = (f) => ST.apro(an, f); out.topic = 'How to keep a dog';
      three(bed ? pick([[an.n + ' sleeps on the bed? In my day a dog slept in the yard.', H('He') + ' snores less than the last man who said that.'], ['We never let a dog past the kitchen.', H('He') + ' has a pillow.', 'A pillow.'], ['My father kept his on a chain and it never hurt them.', 'Did you ever ask one?']], 1) : pick([['You still keep ' + an.n + ' on that chain?', H('He') + '’s a dog.', H('He') + '’s a cold dog.'], ['You could let ' + an.n + ' in, nights like this.', 'We never did.', 'I know you never did.']], 1), o, own);
    }
    else {
      const o = ST.talk(a, b, { day: r[0], hour: r[1], min: 0 }, r[1], { small: 1 }); out.topic = o.topic || 'Small talk'; out.ev = o.ev; o.lines.forEach((l) => L.push(l));
    }
    if (grp) { const third = others.filter((p) => p !== b && (T.day - p.b) / 365.25 >= 13)[0]; if (third && TABLE[grp.k] && h('tbl') < 0.7) S(third, TABLE[grp.k]); }
    if (bits & B0.annoyed) { out.after = out.after.filter((y) => y.t.indexOf('Nothing changed') !== 0); N(pick(['Then it turned into an argument.', 'It didn’t end well. They raised their voices.'], 'arg')); const ae = dayEvents(T, r[0]).find((e) => e.k === 'argue' && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0); aft('They argued' + (ae && ae.x && ae.x.t ? ' about ' + ae.x.t : '') + '. They like each other less.', 0); }
    if (!out.after.length) out.after.push({ t: 'Nothing changed. It was just talk.', sec: 0 });
    return out;
  };
  // Every record says something true: whoever learned a story in it knows that story (while the town keeps who knows), the
  // words name who the story is about, nobody under 13 is in a talk about anything but kids' things, and it has its lines.
  Z.CHECK.talk = (T, o) => {
    if (!o || o.none) return null; const r = o.r, B0 = ST.TKB; if (!r || !o.lines || !o.lines.length) return 'a talk with nothing said';
    if (r[0] > T.day) return 'a talk that has not happened yet';
    if (o.lines.some((l) => !l.t || /undefined|NaN|null/.test(l.t))) return 'a talk says “' + o.lines.map((l) => l.t).join(' / ') + '”';
    if (r[7] & B0.learned) {
      const u = T.R[r[6]], b = r[4] >= 0 ? r[4] : r[8]; if (!u) return 'news of a story nobody has';
      if (!u.dead && !u.old && u.kn[b] == null) return T.P[b].fn + ' learned a story ' + ST.pro(T.P[b], 'he') + ' does not know';
      const v = u.kn[b] != null ? u.v[u.kn[b]] : null, s = v && T.P[v.w[0]], t = o.lines.map((l) => l.t).concat(o.after.map((l) => l.t)).join(' ');
      if (s && !hushR(T, u) && r[5] === 'news' && t.indexOf(s.fn) < 0 && t.indexOf(s.ln) < 0) return 'news that never names ' + ST.full(s);
    }
    if (r[5] === 'issue' && (Math.abs(r[8][1]) > 2 || Math.abs(r[8][2]) > 2 || (r[8][3] >= 0 && r[8][3] !== o.a.id && r[8][3] !== o.b.id))) return 'a mind changed by somebody who was not there';
    if (r[4] >= 0 && r[5] !== 'small' && (r[0] - T.P[r[3]].b < 13 * 365 || r[0] - T.P[r[4]].b < 13 * 365)) return 'a child in a talk about ' + r[5];
    return null;
  };
  Z.LIST.push(['talk', (T, s, day) => { const r = (s.kind || 'p') === 'p' ? Z.talksOf(T, s.id, { day: day, hour: 23 }, 1)[0] : (T.tk || []).filter((x) => x[2] === s.id && x[0] <= day).pop(); return r ? Z.talk(T, r) : { none: 1, lines: [] }; }]);

  // ---------- an animal's day, and its whole life (S13-B, D44) ----------
  // Z.aday(T, a, day): where an animal is hour by hour, worked out from its people's own days (Z.day, Z.errands), so it is
  // never anywhere they aren't: on the walk with its walker at the walk hour, along in the truck on its favorite's errand
  // (a dog that was taught to ride), otherwise at home, at the window in the last hour before its favorite comes back.
  // { id, day, home (the lot, or -1), hours[24] the lot, w[24] the person beside it or -1, k[24], blocks: [{ from, to, k, w, pl, v }] };
  // none: 1 for a day it wasn't here. k: walk, ride, window, bed, eat, supper, rest, with, idle; for a stray den and roam.
  // S13-C: vigil (beside somebody it loves who is sick at home: a dog won't leave, D47) and out (a cat that goes out, D49).
  const WALKING = /^walking the dog$/, GONEFOR = 3;
  // The hours of a day a dog was lost (S18-B, D53): [from, to), or null. From the list while it is out (T.lan), else from the
  // day it was found, on record for a while after.
  ST.lostOn = Z.lostOn = (a, day) => {
    const T = ST.T; if (!a || a.k !== 'dog') return null; let d0 = -1, d1 = 0, h1 = 17, h0 = 21;
    if (a.lost) { d0 = a.lost[0]; if (T.ei[a.lost[1]]) h0 = T.ei[a.lost[1]].h; }
    else for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= day; i--) { const e = T.E[i], x = e.x; if (x && x.an === a.i && (e.k === 'founddog' || (e.k === 'hitbycar' && x.lost))) { const n = x.days || x.lost; if (e.d - n > day) continue; d0 = e.d - n; d1 = e.d; h1 = e.h; const c = T.ei[(e.c || [])[0]]; if (c) h0 = c.h; break; } }
    return d0 < 0 || day < d0 ? null : [day === d0 ? h0 : 0, d1 && day === d1 ? h1 : 24];
  };
  Z.homeOn = (a, day) => { let h = -2; for (let i = 0; i < a.hx.length; i++) if (a.hx[i][1] <= day) h = a.hx[i][0]; return h; };
  Z.aday = (T, a, day) => {
    a = typeof a === 'number' ? ST.animal(a) : a; day = day == null ? T.day : day;
    const c = cache(T), key = 'ad:' + (a ? a.i : -1) + ':' + day; let out = c.get(key); if (out) return out;
    const hh = a ? Z.homeOn(a, day) : -2, h = hh >= 0 ? T.H[hh] : null;
    if (!a || day < a.b || (a.d && day >= a.d) || (a.hh < -1 && day >= a.gd) || hh < -1 || (h && (h.gone || !h.m.length))) { out = { id: a ? a.i : -1, day: day, none: 1, hours: [], w: [], k: [], blocks: [] }; c.set(key, out); return out; }
    const hours = [], w = [], k = [], v = [], H = (x) => Z.h('aday', a.uid, day, x), wx = ST.wxOn ? ST.wxOn(day, T) : null, wet = wx != null && String(wx) !== '0' && wx !== 'h', set = (n, kk, ww, pl, vv) => { k[n] = kk; w[n] = ww; hours[n] = pl; v[n] = vv || 0; };
    let home = -1;
    if (!h) for (let n = 0; n < 24; n++) { const r = H('r' + (n >> 2)); set(n, n < 6 || n > 20 || r < 0.35 ? 'den' : 'roam', -1, -1, Math.floor(H('v' + (n >> 2)) * 3)); }
    else {
      const ok = (q) => q && q.hh === hh && !q.d && !q.aw && day >= q.b && day >= (q.arr || 0);
      // Its people in the house, the best loved first; everybody else there after them.
      const ids = a.bo.slice().sort((x, y) => y[1] - x[1]).map((b) => b[0]).concat(h.m).filter((id, i, l) => l.indexOf(id) === i && ok(T.P[id])).slice(0, 5), ds = ids.map((id) => Z.day(T, T.P[id], day));
      home = ds.some((d) => d.hours.some((x, n) => n >= 6 && n <= 22 && x === -1)) ? -1 : h.pl;
      const turn = (part, n) => (Math.floor(H('v') * n) + part) % n; // (a different one each part of the day)
      const at = (d, n) => d.hours[n] === h.pl || d.hours[n] === -1, awake = (d, n) => at(d, n) && d.acts[n] !== 'asleep';
      const fav = ST.favOf(a), fi = ids.indexOf(fav), fd = fi >= 0 ? ds[fi] : null, bond = ST.bondOf(a, fav), feed = ST.feeder(h), fed = feed ? ids.indexOf(feed.id) : -1, bad = !!a.fx.fl && a.fx.fl <= day;
      for (let n = 0; n < 24; n++) {
        const part = Math.floor(n / 3), r = H('p' + part);
        // Somebody it loves is sick in bed: the dog stays there, but for its supper and its walk.
        const sk = a.k === 'dog' && !bad && n !== 7 && n !== 18 ? ids.findIndex((id, i) => { const q = T.P[id], e = q.ill && !q.ill.inj ? T.ei[q.ill.ev] : null; return e && e.d <= day && ST.bondOf(a, id) > 40 && at(ds[i], n); }) : -1;
        if (sk >= 0) { set(n, 'vigil', ids[sk], home); continue; }
        // A cat that goes out: most evenings, half its nights.
        if (a.k === 'cat' && !a.in && !bad && !wet && ((n === 17 && a.h2 >= 0) || n >= 20 || n < 5) && Z.h('out', a.uid, n < 5 ? day - 1 : day) < (n === 17 ? 0.8 : 0.5)) { set(n, 'out', -1, -1, n === 17 ? 1 : n < 5 ? 0 : 2 * turn(part, 2)); continue; }
        if (n < 6 || n >= 22) { set(n, 'bed', bond > 30 && fd && at(fd, n) && ST.inBed(a) ? fav : -1, home, Math.floor(Z.h('bed', a.uid) * 3)); continue; }
        if (n === 7) { set(n, 'eat', fed >= 0 && awake(ds[fed], 7) ? feed.id : -1, home); continue; }
        if (n === 18) { set(n, 'supper', -1, home); continue; }
        if (bad && r < 0.75) { set(n, 'rest', -1, home, turn(part, 3)); continue; }
        const near = ds.findIndex((d, i) => awake(d, n) && ST.bondOf(a, ids[i]) > 15);
        if (near >= 0 && r < 0.55) { set(n, 'with', ids[near], home, turn(part, wet && a.k === 'dog' ? 2 : 3)); continue; }
        if (a.k === 'horse' && wet) { set(n, 'rest', -1, home); continue; }
        set(n, 'idle', -1, home, a.k === 'dog' ? (wet ? 1 + turn(part, 2) : turn(part, 4)) : a.k === 'cat' && (wet || a.in) ? turn(part, 2) * 2 : turn(part, 3));
      }
      // The window: its favorite has gone for good and it still waits at the old hour, or is only late.
      const gone = a.pn && a.pn <= day && fav >= 0 && !fd ? T.P[fav] : null;
      if (gone) { let hr = ST.homeAt(gone); if (!(hr > 8 && hr < 22) || hr === 18) hr = 17; set(hr - 1, 'window', fav, home); set(hr, 'window', fav, home); }
      else if (fd && bond > 40) for (let n = 9; n < 22; n++) if (!at(fd, n) && at(fd, n + 1)) { let m = 1; while (m < GONEFOR && !at(fd, n - m)) m++; if (m >= GONEFOR) set(n, 'window', fav, home); }
      if (a.k === 'dog') {
        // Along in the truck on an errand, for a dog that was taught to ride: never on a hot day, or when it is failing.
        if (fd && (a.tr & 32) && h.truck && !bad && wx !== 'h') (Z.errands(T, day).by[fav] || []).forEach((x) => { if (fd.hours[x[1]] === x[0]) set(x[1], 'ride', fav, x[0]); });
        // The walk, at the walker's own hour and place. One that is failing stays home while the other dog goes.
        for (let i = 0; i < ds.length; i++) for (let n = 0; n < 24; n++) if (!bad && ds[i].hours[n] >= 0 && WALKING.test(ds[i].acts[n])) set(n, 'walk', ids[i], ds[i].hours[n]);
      }
    }
    const lo = h ? Z.lostOn(a, day) : null; if (lo) for (let n = lo[0]; n < lo[1]; n++) set(n, 'lost', -1, -1);
    const blocks = []; for (let n = 0; n < 24; n++) { const b = blocks[blocks.length - 1]; if (b && b.k === k[n] && b.w === w[n] && b.pl === hours[n] && b.v === v[n]) b.to = n + 1; else blocks.push({ from: n, to: n + 1, k: k[n], w: w[n], pl: hours[n], v: v[n] }); }
    out = { id: a.i, day: day, home: home, hours: hours, w: w, k: k, blocks: blocks };
    c.set(key, out); return out;
  };
  // With its walker at the walk hour, on its favorite's errand along in the truck, and at home otherwise; whoever it is
  // beside is there too, and nobody is waited for who is home. So it is never in two places in an hour (Z.CHECK.cross).
  Z.CHECK.aday = (T, o) => {
    if (!o) return 'no day'; if (o.none) return null;
    const a = ST.animal(o.id), fav = ST.favOf(a), hh = Z.homeOn(a, o.day), h = hh >= 0 ? T.H[hh] : null;
    if (o.hours.length !== 24 || o.blocks.reduce((s, b) => s + b.to - b.from, 0) !== 24) return 'the day of ' + a.n + ' has gaps';
    for (let n = 0; n < 24; n++) {
      const kk = o.k[n], p = o.w[n] >= 0 ? T.P[o.w[n]] : null, d = p && !p.d && !p.aw && p.hh === hh ? Z.day(T, p, o.day) : null, pl = o.hours[n], who = (a.n || 'a stray') + ' at ' + n;
      if (!h) { if (pl !== -1 || p) return who + ': a stray with a home'; continue; }
      if (kk === 'walk' || kk === 'ride') { if (!d || d.hours[n] !== pl) return who + ' is on a ' + kk + ' where nobody is'; if (kk === 'walk' && !WALKING.test(d.acts[n])) return who + ' is out on a walk nobody takes'; if (kk === 'ride' && (p.id !== fav || !(Z.errands(T, o.day).by[p.id] || []).some((x) => x[1] === n && x[0] === pl))) return who + ' rides along on no errand'; continue; }
      { const lo = Z.lostOn(a, o.day), is = !!lo && n >= lo[0] && n < lo[1]; if (is !== (kk === 'lost')) return who + (is ? ' is at home while it is lost' : ' is lost and nobody is looking'); if (is) { if (pl !== -1 || p) return who + ' is lost with somebody'; continue; } }
      if (kk === 'out') { if (a.k !== 'cat' || a.in || pl !== -1 || p) return who + ' is out and shouldn’t be'; continue; }
      if (kk === 'vigil' && (a.k !== 'dog' || !p || !p.ill)) return who + ' sits with somebody who isn’t sick';
      if (pl !== o.home || (pl !== -1 && pl !== h.pl)) return who + ' is away from home alone';
      if ((a.k === 'dog' && !(a.fx.fl && a.fx.fl <= o.day) && h.m.some((id) => { const q = T.P[id]; if (!q || q.d || q.aw || day0(q, o.day)) return false; const e = Z.day(T, q, o.day); return a.bo.some((b) => b[0] === id) && WALKING.test(e.acts[n]) && e.hours[n] >= 0; }))) return who + ' is at home while the dog is being walked';
      const home = d && (d.hours[n] === h.pl || d.hours[n] === -1);
      if (kk === 'window' ? !p || home : p && !home) return who + (kk === 'window' ? ' waits for somebody who is home' : ' is with somebody who isn’t there');
    }
    return null;
  };
  const day0 = (q, day) => day < q.b || day < (q.arr || 0);
  const anOf = (T, s, day) => { const p = T.P[s.id], h = p && p.hh >= 0 ? T.H[p.hh] : null, L = h ? ST.petsOf(h) : []; return (s.kind || 'p') !== 'p' || !T.A || !T.A.length ? null : L.length ? L[Math.floor(Z.h('an', s.id, day) * L.length)] : T.A[Math.floor(Z.h('an2', s.id, day) * T.A.length)]; };
  Z.LIST.push(['aday', (T, s, day) => Z.aday(T, anOf(T, s, day), day)]);

  // Z.animalLife(T, a): a whole life written out, { id, lines: [{ y (the year, 0 for none), t }] }, only from what is on record about it.
  const famW = (T, i) => { const q = T.H[i]; return q && ((!q.gone && q.m.length) || T.P.some((p) => p.hh === i)) ? 'the ' + ST.hhName(q) + ' household' : 'a family that isn’t here anymore'; };
  Z.animalLife = (T, a) => {
    if (!a) return { id: -1, lines: [], none: 1 };
    const A = (f) => ST.apro(a, f), Y = ST.year, out = [], put = (y, t) => out.push({ y: y, t: t }), by = a.by >= 0 && T.P[a.by] ? T.P[a.by].fn : '', over = !!a.d || (a.hh < -1 && !a.sh);
    const MONTH = (d) => ST.MONTHS[ST.ymd(d).m] + ' ' + Y(d), n = a.n || 'This one', ma = a.ma >= 0 ? ST.animal(a.ma) : null;
    put(Y(a.b), n + ' was born in ' + Y(a.b) + (ma ? (ma.n ? ', one of ' + ma.n + '’s.' : ', to one of the cats behind the diner.') : a.w === 'litter' ? ', in ' + (a.f ? 'the ' + a.f + ' litter.' : 'a litter out at a farm.')  : a.w === 'came' ? ', before the family came to town.' : a.w === 'bought' ? ', at a breeder’s in Milford.' : a.w === 'gift' ? '.' : a.w === 'born' ? ', at home.' : '. Nobody knows where.'));
    const how = { blizzard: A('He') + ' was taken in out of the blizzard', litter: (by ? by + ' brought ' + A('him') + ' home' : A('He') + ' came home'), born: A('He') + ' was the one they kept', shelter: A('He') + ' came from the shelter in Milford', porch: A('He') + ' came to the porch and wouldn’t leave', gift: A('He') + ' was a Christmas present', stray: (by ? by : 'One of the kids') + ' brought ' + A('him') + ' home, a stray', bought: (by || 'The family') + ' bought ' + A('him') + (a.k === 'horse' ? ' at the sale in Milford' : ''), came: A('He') + ' came to town with ' + (by || 'the family') };
    a.hx.forEach((x, i) => {
      const y = Y(x[1]), q = i && x[2] >= 0 ? T.P[x[2]] : null; // (its person married or found another place, and took it along)
      if (q) { put(y, 'In ' + y + ' ' + A('he') + ' moved with ' + q.fn + '.'); return; }
      if (x[0] === -3 || x[0] === -2) { put(y, 'In ' + y + ' ' + (x[0] === -3 ? A('he') + ' went to the shelter in Milford.' : 'somebody in Milford took ' + A('him') + ' home.')); return; } // (S18-C)
      if (x[0] === -1) put(y, i ? 'In ' + y + ' nobody could take ' + A('him') + ' in, and ' + A('he') + ' was on ' + A('his') + ' own.' : A('He') + ' was first seen on ' + A('his') + ' own in ' + y + '.');
      else if (x[1] === a.g && how[a.w]) put(y, how[a.w] + (a.hx.length > 1 && !(by && /anymore$/.test(famW(T, x[0]))) ? ', to ' + famW(T, x[0]) : '') + ', in ' + y + '.');
      else put(y, i ? 'In ' + y + (ST.W.anWhy(a, x) ? ', when ' + ST.W.anWhy(a, x) + ',' : '') + ' ' + A('he') + ' went to live with ' + famW(T, x[0]) + '.' : 'By ' + y + ' ' + A('he') + ' lived with ' + famW(T, x[0]) + '.');
    });
    const fv = T.P[ST.favOf(a)], bond = fv ? ST.bondOf(a, fv.id) : 0;
    if (fv && bond > 30) put(0, a.pn && !over ? A('He') + ' loved ' + ST.full(fv) + ' best, and still waits for ' + ST.pro(fv, 'him') + '.' : ST.full(fv) + (over ? ' was' : ' is') + ' the one ' + A('he') + (over ? ' loved best.' : ' loves best.'));
    { const who = (a.tt || []).map((t) => t[1]).filter((id, i, l) => l.indexOf(id) === i); if (who.length) put(0, ST.list(who.map((id) => (T.P[id] ? T.P[id].fn : 'Somebody') + ' taught ' + A('him') + ' to ' + ST.list(a.tt.filter((t) => t[1] === id).map((t) => ST.W.trickW(t[0]))))) + '.'); }
    if (a.nn && a.nn.length > 1) put(0, 'Downtown ' + A('he') + (over ? ' was ' : ' is ') + ST.list(a.nn.map((r) => r[0] + ' to ' + (T.P[r[1]] ? T.P[r[1]].fn : 'somebody'))) + '.'); // (S18-C: the town dog)
    const hb = ST.W.habit(a); if (hb) put(0, A('He') + (over ? ' never stopped ' : ' has never stopped ') + hb + '.');
    // The named ones by name (five at most), the nameless ones as one count, never "one with no name" six times.
    const kidNames = (ks) => {
      const nm = ks.filter((x) => x.n).map((x) => x.n), no = ks.length - nm.length;
      if (!nm.length) return ks.length > 1 ? ', none with a name' : ', with no name';
      return ': ' + ST.list(nm.slice(0, 5).concat(nm.length > 5 ? ['more'] : no ? [ST.W.numw(no).toLowerCase() + ' with no name'] : []));
    };
    // (In town are the ones that live here now, not one that went home with a family in Milford.)
    const kids = T.A.filter((x) => x.ma === a.i || x.pa === a.i), khere = kids.filter((x) => !x.d && x.hh >= -1), ks = !over && khere.length ? khere : kids;
    if (kids.length) put(0, A('He') + (ks === khere ? ' has ' : ' had ') + ST.W.numw(ks.length).toLowerCase() + ' of ' + A('his') + ' own' + (ks === khere ? ' in town' : '') + kidNames(ks) + '.');
    // (One that slowed down and found another home after it: in its place among the years.)
    if (a.fx.fl && a.fx.fl > a.b) { const l = { y: Y(a.fx.fl), t: 'In ' + MONTH(a.fx.fl) + ' ' + A('he') + (a.fx.il ? ' got sick. It ' + (over ? 'was' : 'is') + ' ' + ST.D.BREEDS[a.br][6] + '.' : ' began to slow down.') }, at = out.findIndex((o) => o.y > l.y); if (at < 0) out.push(l); else out.splice(at, 0, l); }
    // What the vet did, and the nights it was out (S18-B), in their place among the years.
    T.E.forEach((e) => {
      const x = e.x; if (!x || x.an !== a.i || (e.k !== 'vetbill' && e.k !== 'founddog') || (e.k === 'vetbill' && !x.ok)) return;
      const l = { y: Y(e.d), t: 'In ' + MONTH(e.d) + ' ' + (e.k === 'founddog' ? A('he') + ' was lost for ' + (x.days === 1 ? 'a day' : ST.numS(x.days) + ' days') + (x.self ? ', and walked home' : '') + '.' : 'the vet saved ' + A('him') + '. It cost ' + ST.cash(x.amt, e.d) + '.') }, at = out.findIndex((o) => o.y > l.y); if (at < 0) out.push(l); else out.splice(at, 0, l);
    });
    if (a.d) {
      let e = null; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= a.d; i--) { const x = T.E[i]; if (x.x && x.x.an === a.i && (x.k === 'diedold' || x.k === 'putdown' || x.k === 'hitbycar' || x.k === 'coyote')) e = x; }
      const w = e ? T.P[e.w[0]] : null, yr = ST.animalAge(a), old = yr < 1 ? 'not a year old' : yr === 1 ? 'a year old' : yr + ' years old';
      put(Y(a.d), (e && e.k === 'putdown' ? (a.k === 'horse' ? w.fn + ' had the vet out for ' + A('him') : w.fn + ' drove ' + A('him') + ' to the vet for the last time') : e && e.k === 'hitbycar' ? (e.x.lost ? A('He') + ' got lost, and a truck on Route 9 hit ' + A('him') : A('He') + ' chased one car too many') : e && e.k === 'coyote' ? 'Coyotes got ' + A('him') : A('He') + ' died' + (e ? ' at home' : a.hh === -3 ? ' at the shelter in Milford' : '')) + ' in ' + MONTH(a.d) + ', ' + old + '.');
      if (T.L.some((l) => l.ag && l.ag.some((g) => g[0] === a.n && g[4] === a.k && g[2] === Y(a.d) && g[1] === Y(a.b)))) put(Y(a.d), 'There is a little wood cross out back with ' + A('his') + ' name on it.');
      const miss = T.live.map((i) => T.P[i]).filter((p) => p.pgl && p.pgl[0] === a.i && p.pgl[1] >= 14); if (miss.length) put(0, ST.list(miss.map((p) => p.fn)) + (miss.length === 1 ? ' still misses ' : ' still miss ') + A('him') + '.');
    } else if (a.hx.length && a.hx[a.hx.length - 1][0] < -1) { /* (said among its homes) */ } else if (a.hh === -2) put(Y(a.gd), a.k === 'horse' ? 'Sold in ' + Y(a.gd) + '.' : a.w === 'loose' ? 'In ' + Y(a.gd) + ' ' + A('he') + ' moved on.' : A('He') + ' left town with ' + A('his') + ' family in ' + Y(a.gd) + '.');
    else if (a.hh === -3) put(Y(a.gd), 'In ' + Y(a.gd) + ' ' + A('he') + ' went to the shelter in Milford.');
    return { id: a.i, lines: out };
  };
  // Every year in it is in the life and in order, and it starts with the birth and ends, for the dead, with the end.
  Z.CHECK.animalLife = (T, o) => {
    if (!o) return 'no life'; if (o.none) return null; const a = ST.animal(o.id), y0 = ST.year(a.b), y1 = ST.year(a.d || a.gd || T.day); let y = y0;
    if (!o.lines.length || o.lines[0].y !== y0) return 'the life of ' + a.n + ' does not start at the beginning';
    for (const l of o.lines) { if (!l.t || /undefined|NaN|null|(^|[ ,])’s/.test(l.t)) return 'the life of ' + a.n + ' reads “' + l.t + '”'; if (!l.y) continue; if (l.y < y || l.y > y1) return 'the life of ' + a.n + ' has ' + l.y + ' after ' + y; y = l.y; }
    return a.d && !o.lines.some((l) => l.y === ST.year(a.d)) ? 'the life of ' + a.n + ' has no end' : null;
  };
  Z.LIST.push(['animalLife', (T, s, day) => Z.animalLife(T, anOf(T, s, day))]);

  // ---------- Inside a house (S15-C, D83) ----------
  // Z.inside(T, l, day): the rooms of a lived-in house as they are now, from the family's real history. { l, h, beds, rooms:
  // [{ k, w: who sleeps there or whose it was, s, e: what began it and what ended it ({ ev, d } or null), it: [things] }] }.
  // k: front, kitchen, hall, couple, own, kids, nursery, couch, kept (a child who died), away (one who left), sewing,
  // hobby, desk, spare. A thing is { k, ev, w, ... }; the words are W.inside (words.js). A house nobody lives in: { none }.
  // (Nothing is kept in ST.ZK: a room only reads differently when something happened to the family.)
  const roomK = { kept: 1, away: 1 };
  Z.inside = (T, l, day) => {
    const h = l && l.k === 'home' && l.pt && l.hh.length ? T.H[l.hh[0]] : null; if (!h || !h.m.length) return { none: true, l: l };
    const key = 'in' + l.i, C0 = cache(T), had = C0.get(key); if (had) return had;
    const P = (i) => T.P[i], H = (...k) => Z.h.apply(null, ['inside', l.i].concat(k)), ageOf = (p, d) => ((d || T.day) - p.b) / 365.25, ok = (e) => e != null && e > 0 && !!T.ei[e], at = (e, d) => (ok(e) ? { ev: e, d: T.ei[e].d } : d != null && d > 0 ? { ev: -1, d: d } : null);
    const c = ST.ymd(T.day), m = h.m.map(P), wy = l.wy && l.wy.length ? l.wy[l.wy.length - 1] : null, mi = wy && wy[1] > 0 ? wy[1] : -1, came = mi > 0 && !(ok(l.pe) && Math.abs(T.ei[l.pe].d - mi) <= 90 && ST.year(T.ei[l.pe].d) === ST.year(mi)) ? at(-1, mi) : at(l.pe, mi), H5 = ST.house(l), beds = H5.beds, rooms = [], front = { k: 'front', w: [], s: came, e: null, it: [] }, kit = { k: 'kitchen', w: [], s: came, e: null, it: [] }, hall = { k: 'hall', w: [], s: came, e: null, it: [] };
    // The day somebody came to live here, when it was after the family did: the last move or marriage of theirs, or for a child
    // the day a parent did (S15 review: a boy taken in at ten had a room “since” the year he was born). 0: with the rest.
    const JOINK = { movedin: 1, returned: 1, arrived: 1, released: 1, reunited: 1, wedding: 1, separated: 1, divorce: 1, custody: 1, orphans: 1, displaced: 1, homeplace: 1, foreclosed: 1, checked: 1 }, JD = {}; h.m.forEach((i) => { JD[i] = null; });
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > mi; i--) { const e = T.E[i]; if (JOINK[e.k] && !(e.k === 'orphans' && h.m.indexOf(e.w[e.w.length - 1]) >= 0 && e.w.length < 2)) for (let j = 0; j < e.w.length; j++) if (JD[e.w[j]] === null && !(e.k === 'orphans' && j === e.w.length - 1)) JD[e.w[j]] = e; }
    const joined = (p) => { let e = JD[p.id]; if (ageOf(p) < 18) p.pa.forEach((i) => { const q = JD[i]; if (q && q.d > p.b && (!e || q.d > e.d)) e = q; }); return e && e.d > p.b && e.d > mi ? e : null; };
    // Who sleeps where: couples, a baby in the nursery while there is a room for it, the rest a room each while they last.
    let U = [], cots = []; const used = {};
    m.forEach((p) => { if (used[p.id]) return; const s = p.sp >= 0 ? P(p.sp) : null; used[p.id] = 1; if (s && s.hh === p.hh && !p.sep && !used[s.id] && h.m.indexOf(s.id) >= 0) { used[s.id] = 1; U.push({ k: 'couple', w: [p.id, s.id] }); } else U.push({ k: ageOf(p) < 2 ? 'nursery' : ageOf(p) < 18 ? 'kids' : 'own', w: [p.id] }); });
    const yng = (u) => Math.min.apply(null, u.w.map((i) => ageOf(P(i)))), old = (u) => Math.max.apply(null, u.w.map((i) => ageOf(P(i))));
    const join = (a, b) => { a.w = a.w.concat(b.w); if (a.k === 'nursery') a.k = 'kids'; U.splice(U.indexOf(b), 1); };
    const pairOf = (f) => { for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) if (f(U[i], U[j])) return [U[i], U[j]]; return null; }, isKid = (u) => u.k === 'kids' || u.k === 'nursery', sx = (u) => P(u.w[0]).sex;
    while (U.length > beds) {
      const pr = pairOf((a, b) => a.k === 'kids' && b.k === 'kids' && a.w.length + b.w.length <= 2 && sx(a) === sx(b)) || pairOf((a, b) => isKid(a) && isKid(b) && a.w.length + b.w.length <= 2 && old(a) < 10 && old(b) < 10) || pairOf((a, b) => a.k === 'kids' && b.k === 'kids' && a.w.length + b.w.length <= 4 && sx(a) === sx(b) && a.w.concat(b.w).every((i) => P(i).sex === sx(a)));
      if (pr) { join(pr[0], pr[1]); continue; }
      const nu = U.find((u) => u.k === 'nursery'), cp = U.find((u) => u.k === 'couple') || U.find((u) => u.k === 'own'); if (nu && cp) { cp.w = cp.w.concat(nu.w); cp.crib = 1; U.splice(U.indexOf(nu), 1); continue; }
      // Nowhere left: somebody grown sleeps on the couch in the front room (never whoever the house belongs to).
      const q = U.filter((u) => u.k === 'own' && u.w.length === 1 && u.w.indexOf(h.m[0]) < 0).sort((a, b) => yng(b) - yng(a) || a.w[0] - b.w[0])[0]; if (q && !rooms.length) { q.k = 'couch'; U.splice(U.indexOf(q), 1); rooms.push({ k: 'couch', w: q.w, s: null, e: null, it: [] }); continue; }
      const kp = pairOf((a, b) => isKid(a) && isKid(b)); if (kp) { join(kp[0], kp[1]); continue; }
      // The couch is taken: two grown people of a kind share a room, and after that it is cots in the front room.
      const op = pairOf((a, b) => a.k === 'own' && b.k === 'own' && !a.crib && !b.crib && a.w.length + b.w.length <= 2 && sx(a) === sx(b)); if (op) { op[0].two = 1; join(op[0], op[1]); continue; }
      const ct = U.filter((u) => u.w.indexOf(h.m[0]) < 0).sort((a, b) => yng(b) - yng(a) || a.w[0] - b.w[0])[0]; if (!ct) break; cots = cots.concat(ct.w); U.splice(U.indexOf(ct), 1);
    }
    // Rooms nobody sleeps in: a child who died here, one who left not long ago, then what a room is for once they have gone.
    let free = beds - U.length; const ex = [], ad = m.filter((p) => ageOf(p) >= 18), kids = [];
    ad.forEach((p) => p.kids.forEach((i) => { if (kids.indexOf(i) < 0 && P(i) && !P(i).off && h.m.indexOf(i) < 0) kids.push(i); }));
    const marks = {}; (l.mk || []).forEach((x) => { if (x[0] === 'heights') x[3].forEach((i) => { marks[i] = 1; }); });
    const gone = []; kids.map(P).forEach((k) => {
      const left = k.d ? k.d : k.aw ? k.aw : k.hh >= 0 && T.H[k.hh] ? T.H[k.hh].since || 0 : 0; if (!(left > mi) || left > T.day || !(k.d ? marks[k.id] || k.hh0 === h.i : marks[k.id])) return;
      if (k.d && ageOf(k, k.d) > 30) return; gone.push({ k: k, d: left, e: k.d ? at(k.dEv, k.d) : k.aw ? at(k.awEv, k.aw) : at(-1, left), born: k.b > mi ? at(k.bEv, k.b) : came });
    });
    gone.sort((a, b) => b.d - a.d || a.k.id - b.k.id);
    gone.forEach((g) => {
      if (free <= 0) return; const k = g.k, pa = ad.filter((p) => p.kids.indexOf(k.id) >= 0), g1 = pa.reduce((a, p) => Math.max(a, ST.griefFor(p, k.id)), 0);
      if (k.d ? !(g1 > 60 || (pa.some((p) => ageOf(p) > 60 && (p.grief || 0) >= 0) && H('kept', k.id) < 0.5) || T.day - k.d < 400) : !(k.aw && !k.jail && T.day - g.d < 3653 && ageOf(k, g.d) < 27 && H('away', k.id) < 0.6 && pa.some((p) => ST.aff(p, k) > 0))) return;
      if (ex.filter((r) => roomK[r.k]).length > 1) return; free--; g.on = 1;
      const it = [{ k: k.d ? 'asleft' : 'waits', w: k.id }]; if (ageOf(k, g.d) < 2) it[0].k = 'crib'; else it.push(kidThing(T, k, g.d, H)); ex.push({ k: k.d ? 'kept' : 'away', w: [k.id], s: g.born, e: g.e, it: it });
    });
    const last = gone.find((g) => !g.on && !g.k.d) || null, hob = (ks) => ad.filter((p) => p.hb && ks.some((x) => p.hb[x] > 50)).sort((a, b) => a.id - b.id)[0];
    while (free > 0) {
      const n = ex.length, sw = !ex.some((r) => r.k === 'sewing') && hob(['quilt']), mu = !ex.some((r) => r.k === 'hobby') && hob(['piano', 'guitar', 'paint', 'read']), rm = !ex.some((r) => r.k === 'desk') && ST.hasTech(h, 'pc'), s = last && !ex.some((r) => r.s && last.e && r.s.d === last.e.d) ? last.e : came, wh = last && s === last.e ? last.k.id : -1;
      if (sw) ex.push({ k: 'sewing', w: [sw.id], was: wh, s: s, e: null, it: [{ k: 'frame', w: sw.id }] });
      else if (mu) { const x = ['piano', 'guitar', 'paint', 'read'].filter((y) => mu.hb[y] > 50).sort((a, b) => mu.hb[b] - mu.hb[a])[0]; ex.push({ k: 'hobby', w: [mu.id], was: wh, s: s, e: null, it: [{ k: 'hob', w: mu.id, x: x }] }); }
      else if (rm) ex.push({ k: 'desk', w: [], was: wh, s: s, e: null, it: [{ k: 'desk' }] });
      else ex.push({ k: 'spare', w: [], was: wh, s: s, e: null, it: [{ k: ex.some((r) => r.k === 'spare') ? 'boxes' : 'made' }] });
      free--; if (ex.length === n) break;
    }
    // What stands in each: the front room.
    const sick = m.find((p) => p.ill && !p.ill.inj && ok(p.ill.ev) && (p.ill.lw || p.care >= 0)), cared = m.find((p) => p.care >= 0 && P(p.care) && !P(p.care).d && P(p.care).why.caring != null && ok(P(p.care).why.caring) && T.ei[P(p.care).why.caring].w[0] === p.id && T.ei[P(p.care).why.caring].x && T.ei[P(p.care).why.caring].x.k !== 'old'), bed = sick || cared;
    if (bed) front.it.push({ k: 'bed', w: bed.id, ev: sick ? sick.ill.ev : P(cared.care).why.caring, by: bed.care >= 0 && P(bed.care) && !P(bed.care).d ? bed.care : -1 });
    const man = m.filter((p) => p.sex === 'm' && ageOf(p) >= 40).sort((a, b) => a.b - b.b || a.id - b.id)[0];
    if (man) { const from = Math.max(mi > 0 ? mi : man.b + 30 * 365, man.b + 30 * 365); front.it.push({ k: 'chair', w: man.id, y: Math.floor((T.day - from) / 365.25), x: Math.floor(H('chair', man.id) * 3) }); }
    if (l.br) l.br.forEach((b) => { const ev = ok(b[2]) ? b[2] : -1; if (b[0] === 1 && (c.m >= 9 || c.m <= 3)) front.it.push({ k: 'heater', ev: ev }); else if (b[0] === 0) hall.it.push({ k: 'bucket', ev: ev }); else if (b[0] === 3) kit.it.push({ k: 'pipe', ev: ev }); else if (b[0] === 2) hall.it.push({ k: 'switch', ev: ev }); else if (b[0] === 6) front.it.push({ k: 'pane', ev: ev }); });
    if (ST.hasTech(h, 'tv')) front.it.push({ k: 'tv', x: ST.hasTech(h, 'cable') ? 2 : ST.hasTech(h, 'color') ? 1 : 0 });
    if ((c.m === 11 && c.d >= 8) || (c.m === 0 && c.d <= 5)) front.it.push({ k: 'tree', n: m.filter((p) => ageOf(p) < 13).length });
    const ph = ST.photosAt(T, 'h' + h.i).slice().sort((a, b) => b.d - a.d); if (ph.length) front.it.push({ k: 'photos', ph: ph.slice(0, 3).map((o) => o.ev), n: ph.length });
    ST.thingsOf(h).slice(0, 2).forEach((t, n) => front.it.push({ k: 'heir', n: n, x: ST.thingN(t), w: t.hist.length > 1 ? t.hist[t.hist.length - 2][0] : t.by >= 0 ? t.by : -1 }));
    ST.petsOf(h).filter((a) => a.n && (a.k === 'dog' || a.k === 'cat')).slice(0, 2).forEach((a) => { const fr = H('pet', a.i) < 0.6; (fr ? front : kit).it.push({ k: 'pet', a: a.i, x: fr ? Math.floor(H('petx', a.i) * 2) : 2 }); });
    // The kitchen: the door frame, the fridge, the table.
    const hm = Object.keys(marks).map((i) => P(+i)).filter((p) => p && ad.concat(m).some((q) => q === p || q.kids.indexOf(p.id) >= 0)).sort((a, b) => a.b - b.b).map((p) => p.id); if (hm.length) kit.it.push({ k: 'marks', ids: hm.slice(0, 6) });
    const dr = m.filter((p) => ageOf(p) >= 3 && ageOf(p) < 11).sort((a, b) => a.b - b.b); if (dr.length) kit.it.push({ k: 'draw', ids: dr.slice(0, 3).map((p) => p.id), x: dr.slice(0, 3).map((p) => Math.floor(H('draw', p.id, Math.floor(T.day / 60)) * 8)) });
    const mg = [], cz = {}; let fairE = null; for (let i = T.E.length - 1, d0 = Math.max(mi, T.day - 15 * 365); i >= 0 && T.E[i].d > d0; i--) { const e = T.E[i]; if (e.k === 'trip' && !cz[e.x.to] && mg.length < 3 && e.w.some((q) => h.m.indexOf(q) >= 0)) { cz[e.x.to] = 1; mg.push(e.i); } else if (!fairE && (e.k === 'champion' || e.k === 'fairqueen') && h.m.indexOf(e.w[0]) >= 0) fairE = e; else if (e.k === 'soup' && e.d > T.day - 14 && h.m.indexOf(e.w[1]) >= 0 && P(e.w[0])) (cz.dish = cz.dish || []).push(e); }
    if (mg.length) kit.it.push({ k: 'magnet', evs: mg }); if (fairE) kit.it.push({ k: 'ribbon', ev: fairE.i, w: fairE.w[0] });
    if (cz.dish) kit.it.push({ k: 'dish', ev: cz.dish[0].i, ids: cz.dish.slice(0, 3).map((e) => e.w[0]).filter((x, i, a) => a.indexOf(x) === i) });
    const wd = m.find((p) => p.wid != null && P(p.wid) && !(p.sp >= 0 && P(p.sp).hh === p.hh) && ST.griefFor(p, p.wid) > 40 && ok(P(p.wid).dEv)); if (wd) kit.it.push({ k: 'seat', w: wd.id, ev: P(wd.wid).dEv });
    if (h.sav < 0) kit.it.push({ k: 'bills' });
    const bd = m.map((p) => { for (let i = 1; i <= 14; i++) if (ST.doyKey(T.day + i) === ST.doyKey(p.b)) return [i, p]; return null; }).filter(Boolean).sort((a, b) => a[0] - b[0])[0]; if (bd) kit.it.push({ k: 'cal', w: bd[1].id, d: T.day + bd[0], n: ST.year(T.day + bd[0]) - ST.year(bd[1].b) });
    // The bedrooms.
    U.sort((a, b) => ({ couple: 0, own: 1, nursery: 2, kids: 3 }[a.k] - { couple: 0, own: 1, nursery: 2, kids: 3 }[b.k]) || a.w[0] - b.w[0]);
    U.forEach((u) => {
      const p = P(u.w[0]), r = { k: u.k, w: u.w, s: null, e: null, it: [] }, wed = u.k === 'couple' ? p.ms : 0;
      const jn = joined(p); r.s = jn && jn.d > wed ? at(jn.i, jn.d) : u.k === 'nursery' || (u.k === 'kids' && p.b > mi) ? at(p.bEv, p.b) : wed > mi ? at(-1, wed) : came;
      if (u.k === 'couple') { r.it.push({ k: 'sides', w: p.id, w2: u.w[1], x: Math.floor(H('sides', p.id) * 4) }); if (u.crib) r.it.push({ k: 'cribin', w: u.w[2] }); }
      else if (u.k === 'own' && u.two) { u.w.forEach((i, n) => r.it.push({ k: n ? 'ownbed' : 'twobeds', w: i, w2: u.w[1], x: Math.floor(H('own', i) * 4) })); }
      else if (u.k === 'own') { if (wd === p) r.it.push({ k: 'oneside', w: p.id, ev: P(p.wid).dEv }); else r.it.push({ k: 'ownbed', w: p.id, x: Math.floor(H('own', p.id) * 4) }); const s = ageOf(p) < 45 ? ST.lt(p, 'song') : null; if (s && H('song', p.id) < 0.5) r.it.push({ k: 'song', w: p.id, x: s }); if (u.crib) r.it.push({ k: 'cribin', w: u.w[u.w.length - 1] }); }
      else if (u.k === 'nursery') r.it.push({ k: 'crib2', w: p.id, x: Math.floor(H('mob', p.id) * 4) });
      else { u.w.forEach((i) => { if (u.w.length < 4) r.it.push(kidThing(T, P(i), T.day, H)); }); if (u.w.length > 1) r.it.push({ k: 'share', n: u.w.length, x: Math.floor(H('share', u.w[0]) * 3) }); }
      rooms.push(r);
    });
    const cr = rooms.filter((r) => r.k === 'couch'); cr.forEach((r) => { const b = front.it.find((x) => x.k === 'bed'); if (b) b.x = 1; front.it.unshift({ k: 'couch', w: r.w[0] }); rooms.splice(rooms.indexOf(r), 1); front.w = r.w.slice(); });
    if (cots.length) { front.it.unshift({ k: 'cots', ids: cots.slice() }); front.w = front.w.concat(cots); }
    if (!front.it.length) front.it.push({ k: 'plain', x: Math.floor(H('plain') * 4) }); if (!kit.it.length) kit.it.push({ k: 'kplain', x: Math.floor(H('kplain') * 4) });
    const out = { l: l, h: h, beds: beds, house: H5, rooms: [front, kit].concat(hall.it.length ? [hall] : [], rooms, ex) }; C0.set(key, out); return out;
  };
  // One thing in a child's room at the age they were on that day: a toy, a color, the song on the wall, what they were good at.
  function kidThing(T, p, day, H) {
    const a = (day - p.b) / 365.25, hb = p.hb ? Object.keys(p.hb).filter((k) => p.hb[k] > 12).sort((x, y) => p.hb[y] - p.hb[x] || (x < y ? -1 : 1))[0] : null;
    if (a < 5) return { k: 'toy', w: p.id, x: ST.lt(p, 'toy') }; if (a >= 8 && hb && H('khob', p.id) < 0.7) return { k: 'khob', w: p.id, x: hb };
    if (a >= 13 && !p.d) { const s = ST.lt(p, 'song'); if (s) return { k: 'song', w: p.id, x: s }; }
    return { k: 'color', w: p.id, x: ST.lt(p, 'color') };
  }
  // Everybody who lives there sleeps in one place and one only, no more bedrooms than the house has; what began a room and
  // what ended it are on record and in that order; a kept room is a child's who died or left; asking twice says the same.
  Z.CHECK.inside = (T, o) => {
    if (!o || o.none) return null; const h = o.h, n = {}, w = 'the house on lot ' + o.l.i;
    let k = 0; for (const r of o.rooms) {
      if (r.k === 'front' && r.it.filter((x) => x.k === 'couch').length > 1) return w + ' has more than one person on the couch';
      if (r.k !== 'front' && r.k !== 'kitchen' && r.k !== 'hall') k++;
      if (!roomK[r.k] && r.k !== 'sewing' && r.k !== 'hobby') r.w.forEach((i) => { n[i] = (n[i] || 0) + 1; });
      for (const s of [r.s, r.e]) if (s && ((s.ev > 0 && (!T.ei[s.ev] || T.ei[s.ev].d !== s.d)) || s.d > T.day)) return w + ': the ' + r.k + ' room begins or ends with something that is not on record';
      if (r.s && r.e && r.e.d < r.s.d) return w + ': the ' + r.k + ' room ended before it began';
      if (roomK[r.k]) { const p = T.P[r.w[0]]; if (!p || h.m.indexOf(p.id) >= 0 || (r.k === 'kept') !== !!p.d || !h.m.some((i) => T.P[i].kids.indexOf(p.id) >= 0) || !r.e) return w + ' keeps the room of ' + (p ? ST.full(p) : 'nobody'); }
      for (const x of r.it) { if (x.ev > 0 && !T.ei[x.ev]) return w + ': a thing in the ' + r.k + ' room comes of nothing'; if (x.k === 'heater' && !(o.l.br && o.l.br.some((b) => b[0] === 1))) return w + ' has a space heater and a good furnace'; if (x.k === 'draw' && x.ids.some((i) => h.m.indexOf(i) < 0)) return w + ' has drawings by nobody who lives there'; }
    }
    if (k > o.beds) return w + ' has ' + k + ' bedrooms, not ' + o.beds; const bad = h.m.find((i) => n[i] !== 1); if (bad != null) return ST.full(T.P[bad]) + ' sleeps in ' + (n[bad] || 0) + ' rooms';
    const a = JSON.stringify(o.rooms); Z.clear(); return JSON.stringify(Z.inside(T, o.l, T.day).rooms) === a ? null : w + ' reads differently the second time';
  };
  Z.LIST.push(['inside', (T, s) => Z.inside(T, s.kind === 'p' && T.P[s.id].hh >= 0 && T.H[T.P[s.id].hh].pl >= 0 ? T.L[T.H[T.P[s.id].hh].pl] : null)]);

  // ---------- A shop's books (S14-A, D60, D67) ----------
  // Why a month of a shop's books looks as it does: the things on record that month at the shop or about it, the ones that
  // hurt first, four at most. ym: the year * 12 + the month. [{ e: the event, bad, t: the words }]. Pure.
  const NEARBY = { layoffs: -1, lostcustomer: -1, strike: -1, strikeend: 1, millclosed: -1, millnotice: -1, millreopen: 1, bigbox: -1, dollaropen: -1, blizzard: -1, flood: -1, icestorm: -1, heatwave: -1, lockdown: -1, recession: -1, recovery: 1, gasprices: -1, shortweeks: -1, fullweeks: 1, tornado: -1, drought: -1, bypassbuilt: -1, nplantopen: 1 };
  const INSIDE = { robbery: -1, herdsick: -1, herdsale: -1, eqfail: -1, emptyseat: -1, fire: -1, burglary: -1, theft: -1, embezzle: -1, caughtdrawer: -1, soldout: 1, lostsupplier: -1, notthesame: -1, opened: 0, tookover: 0, handover: 0, lastpayment: 0, expand: 1, closedfor: -1, laidoff: -1, fined: -1 };
  const rivalOf = (T, l, e) => (e.k === 'opened' || e.k === 'rivalopen') && e.p !== l.i && T.L[e.p] && ((e.x && e.x.type) || T.L[e.p].k) === l.k;
  const FARMK = { drought: 1, recession: 1, recovery: 1, flood: 1, tornado: 1 };
  const whyFor = (T, l, e) => (rivalOf(T, l, e) ? -1 : e.k === 'inspected' ? (e.p === l.i && e.x.n < 75 ? -1 : null) : e.k === 'hailstorm' ? (l.k === 'trades' || l.k === 'hardware' ? 1 : null) : e.p === l.i && INSIDE[e.k] != null ? INSIDE[e.k] : e.k === 'recordwx' && l.k !== 'farm' ? (e.x.k === 'lo' || e.x.k === 'snow' ? -1 : null) : NEARBY[e.k] != null && (l.k !== 'farm' || FARMK[e.k]) ? NEARBY[e.k] : null);
  // Money that walked out of a shop in a month (a theft, an embezzlement), which its book counts with what went out.
  const GONE = { theft: 1, embezzle: 1 };
  Z.missing = (l, ym) => { const T = ST.T, y = Math.floor(ym / 12), m = ym % 12, own = (l.i * 11) % 28 + 1; let n = 0; const d0 = ST.dnum(y, m, 1), d1 = m === 11 ? ST.dnum(y + 1, 0, 1) : ST.dnum(y, m + 1, 1); for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= d0; i--) { const e = T.E[i]; if (GONE[e.k] && e.p === l.i && e.d < d1) n += e.x.amt || 0; } return n; };
  const whyWords = (T, l, e) => {
    const q = T.P[e.w[0]], n = q ? ST.full(q) : '';
    if (rivalOf(T, l, e)) return ST.pnEv(e, T).replace(/^./, (c) => c.toUpperCase()) + ' opened';
    if (e.k === 'hailstorm') return (e.x.w ? 'The wind' : 'The hail') + ', and the roofs after it';
    if (e.k === 'eqfail') return e.x.it === 'sign' ? 'A letter out on the sign' : e.x.it === 'roof' ? 'The roof leaked' : 'The ' + ST.eqName(e.x.it) + ' quit'; if (e.k === 'inspected') return 'A ' + e.x.n + ' in the window';
    if (e.k === 'herdsick') return 'Half the herd died'; if (e.k === 'herdsale') return 'The herd was sold';
    if (e.k === 'emptyseat') return 'Lost ' + n;
    if (e.k === 'closedfor') return 'Shut for ' + (q ? q.fn + '’s' : 'a') + ' funeral';
    if (e.k === 'opened') return 'The first month';
    if (e.k === 'soldout') return 'Sold out of ' + ST.goodOf(e.x.g)[1];
    if (e.k === 'lostsupplier') return cap1(ST.supplyW(e.x.k, e.x.g)) + ' from Milford now';
    if (e.k === 'notthesame') return n + (T.ei[e.c[0]] && T.ei[e.c[0]].k === 'death' ? '’s cooking is missed' : ' gone from the kitchen');
    if (e.k === 'tookover' || e.k === 'handover') return n + ' took over';
    if (e.k === 'laidoff') return 'Let ' + n + ' go';
    if (e.k === 'caughtdrawer') return 'Money missing from the drawer';
    if (e.k === 'theft' || e.k === 'embezzle') return 'Money went missing';
    return ST.W ? ST.W.headline(e) : ST.text(e);
  };
  Z.booksWhy = (l, ym) => {
    const T = ST.T, y = Math.floor(ym / 12), m = ym % 12, d0 = ST.dnum(y, m, 1), d1 = m === 11 ? ST.dnum(y + 1, 0, 1) : ST.dnum(y, m + 1, 1), out = [], seen = {}; let i = T.E.length - 1;
    while (i >= 0 && T.E[i].d >= d1) i--;
    for (; i >= 0 && T.E[i].d >= d0; i--) { const e = T.E[i], b = whyFor(T, l, e); if (b == null || seen[e.k] || (ST.hushed && ST.hushed(e)) || !ST.visible(e, { day: T.day, hour: 23, minute: 59 })) continue; const t = whyWords(T, l, e); if (!t) continue; seen[e.k] = 1; out.push({ e: e, bad: b < 0 ? 1 : 0, m: e.m + (e.p === l.i ? 2 : 0), t: t }); }
    return out.sort((a, b) => b.bad - a.bad || b.m - a.m || a.e.i - b.e.i).slice(0, 4);
  };
  // One written month of a shop's book: { ym, i, o, g, w, p, l, t, d, up (upkeep, insurance and taxes: the rest of what
  // went out), full: the columns were kept that month }, or null. mi: 0 the last month written up, 1 the one before.
  Z.booksMonth = (l, mi) => {
    const db = l.db; if (!db || !D.BOOKS[db.c]) return null; const pc = D.DB[db.c].indexOf('p') + 1; let L = db.m.filter((r) => r[pc] > 0); if (!L.length) L = db.m.filter((r) => r[3] > 0 && r[4] > 1000); /* (the month's own day has come: the town's tax alone is no month) */ const r = L[L.length - 1 - (mi || 0)]; if (!r) return null;
    const c = D.DB[db.c], o = { ym: db.my * 12 + r[0] }; c.forEach((k, i) => { o[k] = r[i + 1] || 0; }); o.up = o.o - o.g - o.w - o.p - o.l - o.t - (o.c || 0); /* (c: what went out on the book, S19-A) */ o.full = o.w > 0 || o.p > 0; return o;
  };
  // When nothing on record says why: this month against the one before it, line by line, and what its time of year does. The
  // words only, no event: [{ e: null, bad, t }]. Null when there is nothing before to hold it against.
  const SEASW = { florist: ['A slow month for flowers', 'More flowers sold'], hardware: ['Fewer people fixing things', 'Everybody is fixing something'], trades: ['A quiet month for repairs', 'Everything broke at once'], salon: ['Fewer heads to do', 'A full book of appointments'], motel: ['Empty rooms', 'More cars off Route 9'], garage: ['Fewer trucks in the bays', 'Every bay full'], bar: ['Quiet at the bar', 'Busy at the bar'], pharmacy: ['Fewer prescriptions', 'More prescriptions'], grocery: ['Smaller baskets', 'Bigger baskets'], feed: ['Fewer sacks of feed', 'More sacks of feed'], groomer: ['Fewer dogs in the tub', 'Muddy dogs, all month'], vet: ['A quiet waiting room', 'A full waiting room'] };
  Z.booksPlain = (l) => {
    const m = Z.booksMonth(l, 0), op = l.biz.open ? ST.ymd(l.biz.open).y * 12 + ST.ymd(l.biz.open).m : 0; let b = m && Z.booksMonth(l, 1); if (!m || !m.full) return null;
    if (!b || b.ym === m.ym) { const y = Math.floor(m.ym / 12) - 1, r = op < y * 12 ? ST.dbYear(l, y) : null; if (!r || !(r.i > 0)) return null; b = { ym: -1, full: 1 }; ['i', 'o', 'g', 'w', 'p', 'l', 't', 'c'].forEach((k) => { b[k] = (r[k] || 0) / 12; }); b.up = b.o - b.g - b.w - b.p - b.l - b.t - b.c; } // (January: against last year's ordinary month)
    if (!b.i || !b.full || op >= b.ym && b.ym > 0) return null;
    const r = m.i / b.i, mo = m.ym % 12, S = l.k === 'farm' ? [mo < 3 || mo > 10 ? 'The slow end of the farm year' : 'Less to sell this month', mo > 6 && mo < 11 ? 'Harvest money' : 'More to sell this month'] : SEASW[l.k] || ['Fewer people through the door', 'More people through the door'], out = [];
    if (r < 0.985) out.push({ e: null, bad: 1, t: S[0] }); else if (r > 1.015) out.push({ e: null, bad: 0, t: S[1] });
    const cost = [['g', 'on goods'], ['w', 'on wages'], ['p', 'on power and heat'], ['up', 'on upkeep and taxes']].map((c) => [m[c[0]] - b[c[0]], c]).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]))[0];
    if (Math.abs(cost[0]) > Math.max(20, b.o * 0.02) && (cost[1][0] !== 'g' || (cost[0] > 0) !== (r > 1))) out.push({ e: null, bad: cost[0] > 0 ? 1 : 0, t: (cost[0] > 0 ? 'More ' : 'Less ') + cost[1][1] });
    if (!out.length) out.push({ e: null, bad: 0, t: b.ym < 0 ? 'Much like a month last year' : 'Much the same as the month before' });
    return { r: r, was: b, why: out };
  };
  Z.books = (T, l) => { const m = l && l.biz && !l.biz.closed ? Z.booksMonth(l, 0) : null; return m ? { l: l, m: m, why: Z.booksWhy(l, m.ym), plain: Z.booksPlain(l) } : { none: true }; };
  // The columns never come to more than what went out, and every reason is something of that month at the shop or about it.
  Z.CHECK.booksWhy = (T, o) => {
    if (!o) return 'no books'; if (o.none) return null; const l = o.l, m = o.m;
    if (m.full && m.up < 0) return ST.plName(l) + ' paid out ' + m.o + ', less than its columns';
    if (o.plain) for (const x of o.plain.why) if (x.e || !x.t || /undefined|null|NaN/.test(x.t)) return 'a plain reason reads “' + x.t + '”';
    for (const x of o.why) { const c = ST.ymd(x.e.d); if (c.y * 12 + c.m !== m.ym) return 'a reason from another month: ' + x.t; if (x.e.p !== l.i && whyFor(T, l, x.e) == null) return 'a reason that has nothing to do with ' + ST.plName(l) + ': ' + x.t; if (!x.t || /undefined|null|NaN/.test(x.t)) return 'a reason reads “' + x.t + '”'; }
    return null;
  };
  Z.LIST.push(['booksWhy', (T, s, day) => { const L = T.L.filter((l) => l.biz && !l.biz.closed && D.BOOKS[l.k]); return Z.books(T, L[(s.id + day) % L.length]); }]);
  // ---------- The till tape (S14-C, D61) ----------
  // Z.tillShare(T, l, day): the day's share of the shop's takings, in 1990 dollars: the month its book was last written up by
  // then (the year's average once the month is folded away), over the days it opens, more on its busy days and a little up or
  // down by a hash. 0 on a day it is shut; null before the first month is in the book.
  const BUSY = { diner: [1.2, 0.9, 0.9, 0.95, 1, 1.2, 1.35], cafe: [1.1, 1, 1, 1, 1, 1.1, 1.25], bar: [0.8, 0.6, 0.7, 0.8, 1, 1.7, 1.8], pizza: [0.9, 0.7, 0.8, 0.9, 1, 1.7, 1.4], alley: [1, 0.6, 0.7, 0.9, 1, 1.6, 1.6], ord: [0.9, 1, 0.9, 0.95, 1, 1.15, 1.3] };
  // What that day's weddings and funerals ordered here (S19-B, D72): [[the event, its row of x.ord]]. It comes on top of the share.
  Z.orders = (T, l, day) => { const o = []; dayEvents(T, day).forEach((e) => { if ((e.k === 'wedding' || e.k === 'funeral') && e.x && e.x.ord) e.x.ord.forEach((r) => { if (r[0] === l.i) o.push([e, r]); }); }); return o; };
  Z.tillShare = (T, l, day) => {
    const b = l.biz; if (!b || b.closed || b.pub || !D.HOURS[l.k]) return null; if (!ST.shopHours(T, l, day) || (ST.shutOn && ST.shutOn(day, T))) return 0;
    const c = ST.ymd(day), own = (l.i * 11) % 28 + 1, db = l.db; let ym = c.y * 12 + c.m - (c.d >= own ? 0 : 1), mo = 0;
    if (db && db.c === l.k && db.my === Math.floor(ym / 12)) { const r = db.m.find((x) => x[0] === ym % 12); if (r) mo = r[3]; }
    if (!(mo > 0)) { const r = ST.dbYear(l, Math.floor(ym / 12)) || ST.dbYear(l, Math.floor(ym / 12) - 1); if (r && r.i > 0) mo = r.i / (db && db.my === Math.floor(ym / 12) ? Math.max(1, db.m.filter((x) => x[3] > 0).length) : 12); }
    if (!(mo > 0)) return null;
    const W = BUSY[l.k] || BUSY.ord, days = ST.shopDays(T, l); let w = 0; for (let d = 0; d < 7; d++) if (days & (1 << d)) w += W[d];
    return Math.round((mo * 12 / 365.25 * 7 * W[c.dow] / Math.max(0.1, w) * (0.86 + 0.28 * Z.h('till', l.i, day)) + Z.orders(T, l, day).reduce((a, x) => a + x[1][2], 0)) * 100) / 100;
  };
  // What somebody who is no regular pays, and the words for it (1990 dollars): at a place that serves, what they always have.
  const THINGS = { salon: [['a trim', 8], ['a wash and set', 11], ['a haircut', 9], ['a perm', 28]], thrift: [['a shirt', 2], ['a box of paperbacks', 3], ['a lamp', 5], ['two chairs', 14]], florist: [['a bunch of carnations', 6], ['a potted plant', 7], ['a dozen roses', 18]], garage: [['an oil change', 18], ['new brake pads', 55], ['a tune-up', 40], ['a tire and an alignment', 62], ['a radiator hose', 24]], motel: [['a room for the night', 28]], trades: [['a faucet washer and some advice', 4], ['a furnace filter', 9], ['a bundle of shingles', 14], ['a length of pipe', 7]], groomer: [['a bath and a brush', 14], ['a bath and a haircut', 21], ['nails clipped', 5]], vet: [['a rabies shot', 12], ['a look at a sore paw', 24], ['worm pills', 9]] };
  const MENS = [['a haircut', 9], ['a trim', 8], ['a haircut and a shave', 12]];
  const AVG = { diner: 4.6, cafe: 3, bar: 6, bakery: 3.4, pizza: 8, alley: 6, grocery: 14, hardware: 11, garage: 45, salon: 13, thrift: 6, florist: 11, feed: 22, pharmacy: 9, motel: 30, dollar: 6, trades: 60, groomer: 15, vet: 22 };
  // The hour a good sold out: 0 when it was gone before today, 99 while there is some left. The first to go went at the hour
  // of the day's 'soldout'; the others somewhere between that and closing.
  Z.goneAt = (T, l, i, day) => {
    if (ST.shelf(T, l, i, day) > 0) return 99; const st = l.biz.st; if (!st || st[0] !== day) return 0; const g = D.GOODS[l.k][i]; let e = null;
    for (let n = T.E.length - 1; n >= 0 && T.E[n].d >= day; n--) if (T.E[n].d === day && T.E[n].k === 'soldout' && T.E[n].p === l.i && (!e || T.E[n].x.g === g[0])) e = T.E[n];
    const H = ST.shopHours(T, l, day), z = H ? H.c - 1 : 19, h0 = e ? e.h : H ? H.o + 4 : 12; return e && e.x.g === g[0] ? h0 : Math.min(z, h0 + 1 + Math.floor(Z.h('gone', l.i, day, i) * Math.max(1, z - h0)));
  };
  // Nobody buys rock salt in June, or sunburn cream in January.
  const WINT = { salt: 1, shovel: 1, heater: 1 }, SUMM = { fan: 1, sunburn: 1 }, FALL = { corn: 1, vest: 1, lick: 1 };
  const inSeason = (g, m) => (WINT[g] ? m > 7 || m < 3 : SUMM[g] ? m > 3 && m < 9 : FALL[g] ? m > 6 : true);
  const bought = (T, l, p, h, day, kind, again) => {
    if (ST.SERVES[l.k]) { const u = ST.usual(p, l, h), n = l.k !== 'bar' || !p.drink || u.why === 'tight' || u.d === 'a cola' ? 1 : p.drink >= 2 ? 3 : 2; return [n > 1 ? u.w.replace(/^a (draft beer|whiskey)/, (n === 2 ? 'two' : 'three') + ' $1s') : u.w, u.px * n]; }
    if (kind === 'rx' || kind === 'rxfor') return ['medicine', 8 + Math.round(Z.h('rxpx', p.id, day) * 18)];
    if (kind === 'mail') return ['stamps', 2.5];
    if (kind === 'part') return ['a part for the house', 12 + Math.round(Z.h('partpx', p.id, day) * 60)];
    const G = l.k !== 'garage' && l.k !== 'florist' ? D.GOODS[l.k] : null, mo = ST.ymd(day).m;
    if (G) {
      const n = l.k === 'grocery' && !again ? 3 + Math.floor(Z.h('basket', p.id, day) * 7) : 1 + Math.floor(Z.h('basket', p.id, day) * 2), L = Z.shuffle(G.map((g, i) => i), 'goods', p.id, day, again ? h : 0).filter((i) => G[i][3] < 12 && inSeason(G[i][0], mo) && Z.goneAt(T, l, i, day) > h).slice(0, n); if (!L.length) return ['nothing they came for', 0];
      const w = L.slice(0, 2).map((i) => G[i][1]); return [L.length > 2 ? w.join(', ') + ' and ' + (L.length - 2 === 1 ? 'one more thing' : ST.num(L.length - 2) + ' more things') : w.join(' and '), L.reduce((a, i) => a + G[i][3], 0) * (l.k === 'grocery' ? 1.4 : 1)];
    }
    const t = Z.pick(THINGS[l.k] === THINGS.salon && p.sex === 'm' ? MENS : THINGS[l.k] || [['a few things', 6]], 'thing', p.id, day); return t.slice();
  };
  // Who is in the shop at an hour and is no part of the staff on shift: read once for the whole town and kept for the day.
  // Only the people who can be there: the ones the day strip has there. [{ id, h }], each person's first hour of a visit.
  const insideDay = (T, day) => {
    const c = cache(T), key = 'in:' + day; let m = c.get(key); if (m) return m; m = {}; c.set(key, m);
    const L = {}; T.L.forEach((l) => { if (l.biz && !l.biz.closed && !l.biz.pub && D.HOURS[l.k]) L[l.i] = 1; });
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (p.aw || day < p.b + 6 * 365.25 || (p.d && day >= p.d)) continue; const home = homeOf(T, p); let was = -1;
      for (let h = 6; h < 24; h++) { const w = Z.where(T, p, day, h); if (w.pl !== was && w.pl >= 0 && w.pl !== home && L[w.pl] && !/^(working|running the place|behind the bar)/.test(w.act)) (m[w.pl] = m[w.pl] || []).push({ id: p.id, h: h, er: w.src === 'er', act: w.act }); was = w.pl; }
    }
    return m;
  };
  // ---------- the year at a shop (S19-B, D75) ----------
  // Z.storeYear(l, y): { l, y, id: the owner, r: the year's line in its book (ST.dbYear), left, t: the owner's lines, evs: the
  // events behind them }, for a year the same owner ran it from end to end, or null. Pure.
  const MOF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  Z.storeYear = (l, y) => {
    const T = ST.T, b = l && l.biz; if (!b || b.closed || b.pub || l.own < 0 || !l.db || !D.BOOKS[l.db.c]) return null; const o = T.P[l.own], r = ST.dbYear(l, y), r0 = ST.dbYear(l, y - 1), d0 = ST.dnum(y, 0, 1), d1 = ST.dnum(y + 1, 0, 1);
    if (!o || o.d || !r || !(r.i > 0) || T.day < d1 || b.open >= d0 || (o.job && o.job.pl === l.i ? o.job.since : 0) >= d0) return null; const $ = (n) => ST.cash(Math.round(n), d0 + 180), t = [], evs = [], left = r.i - r.o, seen = {}, say = (k, L) => { t.push(L[Math.floor(Z.h('yr', l.i, y, k) * L.length)]); };
    t.push('We took in ' + $(r.i) + ' and paid out ' + $(r.o) + '. ' + (Math.abs(left) < r.i * 0.004 ? 'It came out even.' : left > 0 ? 'That leaves ' + $(left) + '.' : 'That’s ' + $(-left) + ' the wrong way.'));
    if (r0 && r0.i > 0 && b.open < ST.dnum(y - 1, 0, 1)) { const q = r.i / r0.i; say('was', q > 1.06 ? ['Better than ' + (y - 1) + '.', 'A better year than the last one.'] : q < 0.94 ? ['Worse than ' + (y - 1) + '.', (y - 1) + ' was better.'] : ['About like ' + (y - 1) + '.', 'Much the same as the year before.']); }
    if (r.w > 0) t.push('Wages came to ' + $(r.w) + (r.t > 0 ? ', and I took home ' + $(r.t) + '.' : ', and I took home nothing.'));
    const W1 = { lastpayment: () => 'I made the last payment. The place is paid for.', barrule: (e) => 'We have a new rule: ' + ST.ruleW(e.x.r, e.x) + '.', eqfail: (e) => (e.x.it === 'sign' ? 'The sign lost its “' + e.x.lt + '.”' : e.x.it === 'roof' ? 'The roof leaked.' : 'The ' + ST.eqName(e.x.it) + ' quit in ' + MOF[ST.ymd(e.d).m] + '.'), inspected: (e) => 'The county gave us ' + (/^8/.test(e.x.n) ? 'an ' : 'a ') + e.x.n + '.', soldout: (e) => 'We sold out of ' + ST.goodOf(e.x.g)[1] + '.', lostsupplier: () => 'We lost a supplier.', tornout: (e) => 'I tore a page out of the book, and I’d do it again.', caughtdrawer: () => 'Somebody had a hand in the drawer. I don’t want to talk about it.', laidoff: (e) => 'I had to let ' + T.P[e.w[0]].fn + ' go.', emptyseat: (e) => 'We lost ' + T.P[e.w[0]].fn + '.', fire: () => 'We had the fire.', burglary: () => 'Somebody broke in.', robbery: () => 'We got robbed at closing.', closedfor: () => 'We shut for a funeral.' };
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= d0; i--) { const e = T.E[i]; if (e.d >= d1 || e.p !== l.i || !W1[e.k] || seen[e.k] || !T.P[e.w[0]] && (e.k === 'laidoff' || e.k === 'emptyseat')) continue; seen[e.k] = 1; evs.push(e); }
    evs.sort((a, b2) => b2.m - a.m || a.i - b2.i); evs.length = Math.min(4, evs.length); evs.sort((a, b2) => a.d - b2.d || a.i - b2.i); evs.forEach((e) => t.push(W1[e.k](e)));
    const dy = ST.hasHours(l) ? ST.shopDays(T, l) : 127, od = [1, 2, 3, 4, 5, 6, 0].find((d) => dy & (1 << d));
    say('end', left > -r.i * 0.004 ? [od == null ? 'We’ll open up, same as always.' : 'We’ll open ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][od] + ', same as always.', 'I’ve had worse years. Thank you for coming in.', 'That’s a living. I’m not complaining.'] : ['I don’t know how many more like that I have in me.', 'We’ll see about next year.', 'The coffee’s still on. Come in.']);
    return { l: l, y: y, id: o.id, r: r, left: left, t: t.map((x) => (ST.W ? ST.W.adult(x) : x)), evs: evs };
  };
  // The year's figures are the ones on its line in the daybook, and everything it tells happened there that year.
  Z.CHECK.storeYear = (T, o) => {
    if (!o || o.none) return null; const nm = ST.plName(o.l) + ' in ' + o.y, r = ST.dbYear(o.l, o.y), $ = (n) => ST.cash(Math.round(n), ST.dnum(o.y, 0, 1) + 180); if (!r || r.i !== o.r.i || r.o !== o.r.o || Math.abs(r.i - r.o - o.left) > 0.01) return nm + ' is not the year in its book';
    if (o.t[0].indexOf($(r.i)) < 0 || o.t[0].indexOf($(r.o)) < 0) return nm + ' says ' + o.t[0]; for (const e of o.evs) if (e.p !== o.l.i || ST.year(e.d) !== o.y) return nm + ' tells of ' + ST.text(e); for (const t of o.t) if (!t || /undefined|null|NaN/.test(t)) return nm + ' reads “' + t + '”'; return null;
  };
  Z.LIST.push(['storeYear', (T, s, day) => { const L = Z.shops(T); return (L.length && Z.storeYear(L[(s.id * 3 + day) % L.length], ST.year(day) - 1 - (s.id % 3))) || { none: 1 }; }]);
  // Z.till(l, day): the till tape of a shop's day. { l, day, shut, total (Z.tillShare; null before the first month's books),
  // first (the first month: only the names), behind: ST.roster's shifts, out: the goods with none left [words, the hour each went], lines: [{ h, k, id, t, v }] } with k
  //   'reg'  one of its regulars at their hour, with their usual      'in'  somebody the day strip has there
  //   'er'   an errand (exactly the ones Z.errands sends there)       'to'  what another shop in town buys here (pl)
  //   'del'  the truck, and who drives it (v 0)                       'ev'  something that happened there that day (v 0)
  //   'ord'  what a wedding or a funeral that day ordered (ev, by: who did it; S19-B)
  //   'rest' everybody else in a part of the day (n of them, to: the hour it ends)
  // The money of the lines comes to the total. Pure: never the dice, never writes.
  Z.till = (l, day) => {
    const T = ST.T; day = day == null ? T.day : day; const c = cache(T), key = 'till:' + l.i + ':' + day; let o = c.get(key); if (o) return o;
    const b = l.biz, H = b && !b.closed ? ST.shopHours(T, l, day) : null, share = Z.tillShare(T, l, day), OR = share === 0 ? [] : Z.orders(T, l, day), os = OR.reduce((a, x) => a + x[1][2], 0), tot = share == null ? null : Math.round((share - os) * 100) / 100, dow = ST.ymd(day).dow, evs = [];
    dayEvents(T, day).forEach((e) => { if (e.p === l.i && !(ST.hushed && ST.hushed(e)) && ST.visible(e, { day: day, hour: 23, minute: 59 })) evs.push({ h: e.h, k: 'ev', ev: e.i, v: 0, t: ST.W ? ST.W.headline(e) : ST.text(e) }); });
    o = { l: l, day: day, shut: !H || share === 0, total: share || 0, first: share == null, behind: H ? ST.roster(T, l, day) : [], out: [], lines: evs };
    c.set(key, o); if (o.shut) return o;
    const pr = (b.pr || 100) / 100, add = (h, k, id, t, v, more) => { const x = { h: h, k: k, id: id, t: t, v: v }; if (more) Object.assign(x, more); o.lines.push(x); return x; }, sold = [];
    OR.forEach((x) => add(H.o, 'ord', -1, ST.W ? ST.W.ordLine(x[0], x[1]) : x[1][1], x[1][2], { ev: x[0].i, by: x[1][3] }));
    const er = Z.errands(T, day).by, seen = {};
    for (const id in er) er[id].forEach((x) => { if (x[0] !== l.i) return; const p = T.P[id], w = bought(T, l, p, x[1], day, x[2], 0); seen[id + ':' + x[1]] = 1; sold.push(add(x[1], 'er', p.id, x[2] === 'truck' ? w[0] : x[2] === 'part' ? 'something for the ' + ((ST.PARTW[-2 - x[3]] || {}).n || 'house') : x[2] === 'mail' ? 'stamps, for the bills' : SHOPE[x[2]] ? w[0] : Z.erAct(x).replace(/^picking up /, ''), w[1] * pr)); });
    const came = {}; (insideDay(T, day)[l.i] || []).forEach((x, n, all) => {
      if (x.h < H.o || x.h >= H.c || x.er || seen[x.id + ':' + x.h]) return; const p = T.P[x.id], r = ST.X.rtAt(p, l.i), on = !!r && (r[1] & (1 << dow)) !== 0;
      // (in at six and still in the chair at nine, their hour, is their usual too: the last time they came in before it)
      const reg = on && (Math.abs(x.h - r[2]) < 2 || (x.h < r[2] && Z.where(T, p, day, r[2]).pl === l.i && !all.some((y) => y.id === x.id && y.h > x.h && y.h <= r[2])));
      const w = bought(T, l, p, reg ? r[2] : x.h, day, null, came[x.id]); came[x.id] = 1;
      // (A regular who is there early is on the tape at their own hour, the one Regulars gives.)
      const at = reg && x.h < r[2] && r[2] < H.c && Z.where(T, p, day, r[2]).pl === l.i ? r[2] : x.h; sold.push(add(at, reg ? 'reg' : 'in', p.id, w[0], w[1] * pr));
    });
    // The shops in town that buy here, on the day the goods go over; and the trucks that come here.
    const wk = 12 * 7 / 365.25;
    T.L.forEach((x) => { const s = x.biz && !x.biz.closed && !x.biz.pub && x.biz.sup, S = D.SUPPLY[x.k]; if (!s || !S || s.length !== S.length) return; s.forEach((r, i) => { if (r[1] !== l.i || ST.truckDow(T, x, r[0]) !== dow) return; const m = Z.booksMonth(x, 0); if (m && m.g) sold.push(add(H.o, 'to', -1, S[i][1], m.g * S[i][3] * wk, { pl: x.i })); }); });
    { const S = D.SUPPLY[l.k], s = b.sup; if (S && s && s.length === S.length) s.forEach((r, i) => { if (ST.truckDow(T, l, r[0]) !== dow) return; const d = ST.driverOf(T, l, i, day); add(H.o, 'del', d && d.p ? d.p.id : -1, S[i][1], 0, { from: r[1], by: d ? (d.p ? d.p.fn : d.n) : '' }); }); }
    (D.GOODS[l.k] || []).forEach((g, i) => { const h = Z.goneAt(T, l, i, day); if (h < 99) o.out.push([g[1], h]); });
    // The rest of the day's share is everybody else, by the part of the day. Everybody pays the price on the board; when the
    // names come to more than the day took in, the ones just passing through are left off the tape, and then it goes on somebody's
    // tab (said so, and no money): never a cheaper plate (S14 review).
    // (Prices end in 0 or 5 in the money of the year, as on the menu.)
    const px = ST.WY(ST.year(day)).px; let sum = 0; sold.forEach((x) => { x.v = x.v > 0 ? Math.max(1, Math.round(x.v * px * 20)) / 20 / px : 0; sum += x.v; });
    if (tot == null) o.total = Math.round((sum + os) * 100) / 100;
    else {
      if (sum > tot) {
        const by = (k) => sold.filter((x) => x.k === k && x.v > 0).sort((a, b) => Z.h('tab', l.i, day, a.id) - Z.h('tab', l.i, day, b.id) || a.h - b.h), off = (x) => { sum -= x.v; };
        by('in').forEach((x) => { if (sum > tot) { off(x); sold.splice(sold.indexOf(x), 1); o.lines.splice(o.lines.indexOf(x), 1); } });
        // (A family the owner won't write down any more has nothing on the tab: they are asked last, and pay on Friday.)
        const cut = (x) => { const p = T.P[x.id], r = b.tab && p && p.hh >= 0 ? b.tab[p.hh] : null; return r && r[4] ? 1 : 0; };
        by('er').concat(by('reg')).map((x, i) => [cut(x), i, x]).sort((a, z) => a[0] - z[0] || a[1] - z[1]).forEach((r) => { const x = r[2]; if (sum > tot) { off(x); x.v = 0; x.t += r[0] ? ', to pay Friday' : ', on the tab'; x.tab = 1; } });
        if (sum > tot) { const f = tot / sum; sum = 0; sold.forEach((x) => { x.v = Math.round(x.v * f * 100) / 100; sum += x.v; }); } // (only what other shops buy here is left, and that is a share of a month)
      }
      const cuts = [H.o]; [11, 14, 17, 20].forEach((h) => { if (h > H.o + 1 && h < H.c - 1) cuts.push(h); }); cuts.push(Math.min(24, H.c));
      const ws = []; let w = 0; for (let i = 0; i < cuts.length - 1; i++) { const x = (cuts[i + 1] - cuts[i]) * (0.7 + 0.6 * Z.h('part', l.i, day, i)); ws.push(x); w += x; }
      let left = Math.round((tot - sum) * 100) / 100, owe = 0; const all = left, avg = (AVG[l.k] || 8) * pr;
      ws.forEach((x, i) => { const v0 = i === ws.length - 1 ? left : Math.round(all * x / w * 100) / 100, v = Math.round((v0 + owe) * 100) / 100; left = Math.round((left - v0) * 100) / 100; owe = v > 0.5 || i === ws.length - 1 ? 0 : v; if (!owe && v > 0) add(cuts[i], 'rest', -1, '', v, { to: cuts[i + 1], n: Math.max(1, Math.round(v / avg)) }); });
    }
    const ord = { ev: 0, ord: 1, del: 1, to: 2, reg: 3, 'in': 4, er: 5, rest: 6 };
    o.lines.sort((x, y) => x.h - y.h || ord[x.k] - ord[y.k] || (x.id || 0) - (y.id || 0));
    return o;
  };
  // The tape adds up to the day's share within a dollar, everybody on it is where the day strip has them, every regular in
  // that day is on it, and the errands are the same ones as in Z.errands.
  Z.CHECK.till = (T, o) => {
    if (!o) return 'no tape'; if (o.none) return null; const nm = ST.plName(o.l) + ' on ' + ST.dateStr(o.day), sum = o.lines.reduce((a, x) => a + x.v, 0);
    if (o.shut) return o.lines.some((x) => x.k !== 'ev') ? nm + ' sold something on a day it was shut' : null;
    if (Math.abs(sum - o.total) > 1) return nm + ' took ' + sum.toFixed(2) + ', and its share of the books is ' + o.total; const sh = Z.tillShare(T, o.l, o.day); if (!o.first && Math.abs(sh - o.total) > 0.01) return nm + ' is not the day’s share';
    for (const x of o.lines) { if (x.v < 0 || x.v !== x.v || (x.k !== 'rest' && !x.t) || /undefined|null|NaN/.test(x.t)) return nm + ' has a line that reads “' + x.t + '” ' + x.v; if (x.id >= 0 && x.k !== 'del' && !(x.v > 0) && !x.tab && !/^nothing/.test(x.t)) return nm + ' charged nothing for ' + x.t; if (x.id >= 0 && x.k !== 'del') { const w = Z.where(T, T.P[x.id], o.day, x.h); if (w.pl !== o.l.i) return ST.full(T.P[x.id]) + ' is on the tape of ' + nm + ' at ' + x.h + ' and was at ' + w.pl; } }
    const er = Z.errands(T, o.day).by, a = [], b = []; for (const id in er) er[id].forEach((x) => { if (x[0] === o.l.i) a.push(id + ':' + x[1]); }); o.lines.forEach((x) => { if (x.k === 'er') b.push(x.id + ':' + x.h); });
    if (a.sort().join() !== b.sort().join()) return nm + ': the errands on the tape are ' + b.join() + ', not ' + a.join();
    const dow = ST.ymd(o.day).dow, H = ST.shopHours(T, o.l, o.day), RW = T.live.map((i) => T.P[i]).filter((p) => p.rt);
    for (const p of RW) { const r = ST.X.rtAt(p, o.l.i); if (!r || p.aw || !(r[1] & (1 << dow)) || r[2] < H.o || r[2] >= H.c || (p.job && p.job.pl === o.l.i)) continue; const w = Z.where(T, p, o.day, r[2]); if (w.pl === o.l.i && !o.lines.some((x) => x.id === p.id && x.h <= r[2])) return ST.full(p) + ' is at the usual place at ' + r[2] + ' and not on the tape of ' + nm; }
    return null;
  };
  Z.shops = (T) => T.L.filter((l) => l.biz && !l.biz.closed && !l.biz.pub && D.HOURS[l.k]);
  Z.LIST.push(['till', (T, s, day) => { const L = Z.shops(T); return L.length ? Z.till(L[(s.id * 7 + day) % L.length], day) : { none: 1 }; }]);

  // ---------- what is said at the counter (S19-C, D35) ----------
  // Z.counter(T, l, day, id, h): somebody on the till tape at an hour and whoever was behind the counter. The shop and the moment
  // give the subject, the first of these that is so: 'one' buying for one, in the first month after a husband or wife died;
  // 'tab' on the book, 'cut' on it and told no more goes down; 'out' what they came for is gone; 'pr' the prices went up this year; 'eq' the machine that is broken;
  // 'usual' the clerk knows their order; 'spec' the special; 'day' the rest. { l, day, h, p, c, got, k, ev, lines, sec } or
  // { none: 1 }. Display only: it changes nothing.
  Z.counter = (T, l, day, id, h) => {
    const p = T.P[id], b = l.biz, ros = b && !b.closed && p ? ST.roster(T, l, day).filter((x) => x.id !== id && x.from <= h && x.to > h && T.P[x.id]) : []; if (!ros.length) return { none: 1 };
    const row = Z.till(l, day).lines.find((x) => x.id === id && x.h === h && (x.k === 'reg' || x.k === 'in' || x.k === 'er')); if (!row) return { none: 1 };
    const c = T.P[ros[Math.floor(Z.h('ctrw', l.i, day, id) * ros.length)].id], o = { l: l, day: day, h: h, p: p, c: c, got: row.t.replace(/, (on the tab|to pay Friday)$/, ''), k: 'day', ev: -1, lines: [], sec: '' }, H = p.hh >= 0 ? T.H[p.hh] : null, kid = (day - p.b) / 365.25 < 18, y = ST.year(day), used = {};
    // (One after another through the lines, from a different one every day: two people in a row don't get the same words.)
    const nth = Z.till(l, day).lines.filter((x) => x.id >= 0 && x.k !== 'del').indexOf(row), mo = ST.ymd(day).m, pick = (L, k) => { const F = L.filter((x) => (!x.m || x.m.indexOf(mo) >= 0) && (!x.g || x.g.test(row.t))).map((x) => x.l || x); return F[(Math.floor(Z.h('ctr', l.i, day, k) * F.length) + nth) % F.length]; }, say = (L, flat) => L.forEach((t, i) => { const s = (i % 2 ? p : c), t2 = t[0] === '>' ? null : t; if (t2 == null) { o.lines.push({ w: -1, t: ST.W ? ST.W.adult(t.slice(1)) : t.slice(1) }); return; } o.lines.push({ w: s.id, t: Z.say(s, t2, { to: s === c ? p : c, co: [p, c], pl: l.i, seed: day * 7 + id + i, flat: !!flat, used: used, prev: i ? o.lines[o.lines.length - 1].t : '' }) }); });
    const wd = p.wid != null && p.wid >= 0 ? T.P[p.wid] : null, serve = !!ST.SERVES[l.k], tr = b.tab && H ? b.tab[H.i] : null, G = D.GOODS[l.k] || [], M = D.MENU[l.k];
    if (wd && wd.d && wd.d <= day && day - wd.d <= 30 && H && H.m.length === 1) {
      o.k = 'one'; say(serve ? pick([['Sit anywhere you like.', 'Just the one of me.'], ['I’ll bring it over. Take your time.', 'I keep looking at the other chair.']], 1) : pick([['Is that everything?', 'I don’t need so much anymore.'], ['Half a loaf?', 'A whole one goes stale on me now.'], ['Can I carry that out for you?', 'It’s light. It’s only for one.']], 1), true);
      o.lines.push({ w: -1, t: c.fn + ' rang it up and didn’t say anything about how small it was.' }); return o;
    }
    if (tr && tr[1] <= day) {
      const ad = kid ? p.pa.map((q) => (q >= 0 ? T.P[q] : null)).filter((q) => q && !q.d && q.hh === p.hh)[0] : null;
      if (tr[4] && tr[5] <= day) {
        o.k = 'cut'; o.ev = T.ei[tr[3]] ? tr[3] : -1; const fam = 'The ' + ST.plural(ST.hhName(H));
        say(row.tab ? ['I can’t write any more down for you.', 'Friday. I’ll have it Friday.', 'Friday, then.'] : ad ? ['Did your ' + (ad.sex === 'm' ? 'father' : 'mother') + ' send money this time?', 'It’s in the envelope.', 'All right. Tell ' + ST.pro(ad, 'him') + ' I said hello.'] : pick(tr[4] === 2 ? [['It’s cash from now on. I’m sorry.', 'I heard you the first time. Here.'], ['About what you owe.', 'I know what I owe.', 'Then you know why I have to ask.'], ['Cash?', 'It’s all there. You can count it.']] : [['I can’t put any more down for you. Not till some of it’s paid.', 'I brought cash.'], ['It’ll have to be cash today.', 'It is cash. Don’t look so worried.'], ['I went over the book last night.', 'I know. I’m working on it. I’ll pay for these.']], 1), true);
        o.sec = fam + ' still owe ' + ST.cash(Math.round(tr[0]), T.day) + ' there. ' + (tr[4] === 2 ? (ST.keeper(T, l) || c).fn + ' has asked for all of it, and nothing more gets written down.' : 'Nothing more gets written down until some of it is paid.'); return o;
      }
      const n = 2 + Math.floor(Z.h('twice', H.i, l.i, Math.floor(day / 7)) * 2), w = n === 2 ? 'twice' : 'three times'; o.k = 'tab'; o.ev = T.ei[tr[3]] ? tr[3] : -1;
      say(ad ? ['Your ' + (ad.sex === 'm' ? 'father' : 'mother') + '’s got you on the book ' + w + ' this week, honey.', 'I was told to say thank you.'] : pick([['On the book again?', 'If that’s all right. ' + (serve ? 'Till Friday.' : 'Till the check comes.')], ['I’ll write it down.', 'Put it on the tab, and thank you.'], ['That’s ' + w + ' this week.', 'I know it. I’m keeping count too. Put it on the tab.']], 1), true);
      o.sec = 'The ' + ST.plural(ST.hhName(H)) + ' owe ' + ST.cash(Math.round(tr[0]), T.day) + ' there. ' + c.fn + ' didn’t say it loud enough for the next person to hear.'; return o;
    }
    const gone = G.map((g, i) => [g, i]).filter((g) => inSeason(g[0][0], mo) && Z.goneAt(T, l, g[1], day) <= h)[0];
    if (gone && Z.h('ctg', l.i, day, id) < 0.6) {
      const e = dayEvents(T, day).find((x) => x.k === 'soldout' && x.p === l.i); o.k = 'out'; o.ev = e ? e.i : -1; const n = gone[0][1];
      say(pick([['Before you ask, there’s no ' + n + '.', 'I drove past two other places to come here.'], ['Did you find everything?', 'All but the ' + n + '.', 'Come early tomorrow. I’ll put some back for you.'], ['No more ' + n + ' today.', 'Who bought it all?']], 2)); return o;
    }
    const r0 = ST.dbYear(l, y - 1), mine = row.t.toLowerCase(), im = M ? (l.k === 'pizza' ? null : M.find((x) => mine.indexOf(x[0].toLowerCase()) >= 0)) : null, ig = M ? null : G.find((g) => mine.indexOf(g[1]) >= 0), it = im ? [im[0], im[1]] : ig ? [ig[1], ig[3]] : null; // (only what they are buying)
    if (it && r0 && r0.b > 0 && (b.pr || 100) * ST.WY(y).px > r0.b * ST.WY(y - 1).px * 1.01 && y === ST.year(T.day) && ST.ymd(day).m < 5 && !kid && Z.h('ctp', l.i, day, id) < 0.15) {
      const a = ST.menuCash(it[1], ST.dnum(y - 1, 6, 1), r0.b), z = ST.menuCash(it[1], day, b.pr); if (a !== z) { o.k = 'pr'; o.was = a; o.now = z; const w = it[0].toLowerCase(), W1 = w.replace(/^./, (x) => x.toUpperCase()); say(pick([['Same as always?', 'Same as always, only the ' + w + ' was ' + a + ' last year.', 'It’s ' + z + ' now. I don’t like it either.'], [W1 + (/s$/.test(w) ? ' are ' : ' is ') + z + ' now. I’m sorry.', 'It’ll be a car payment before long.'], ['I had to go up on the ' + w + '.', 'From ' + a + ' to what?', z + '.']], 3)); return o; }
    }
    const br = (b.eq || []).find((r) => r[3] && T.ei[r[3]] && T.ei[r[3]].d <= day);
    if (br && Z.h('cte', l.i, day, id) < 0.4) { const n = br[0] === 'sign' ? 'sign' : ST.eqName(br[0]), pl = /^(taps|dryers|tubs)$/.test(br[0]); o.k = 'eq'; o.ev = br[3]; say(br[0] === 'sign' ? ['Anything else?', 'You know there’s a letter out on your sign?', 'I’ve been told.'] : br[0] === 'roof' ? ['Mind the bucket.', 'It’s raining in here.', 'Only over there.'] : ['The ' + n + (pl ? ' are' : ' is') + ' still out. Bear with us.', 'Kick ' + (pl ? 'them' : 'it') + '.', 'I have.']); return o; }
    const k = ST.knowsOrder(p, l), u = serve ? ST.usual(p, l, h) : null;
    if (u && k && (k.id === c.id || Z.h('ctu', id, l.i) < 0.5) && row.k === 'reg') { o.k = 'usual'; say(pick([['The usual?', 'You know me.'], [u.w.replace(/^./, (x) => x.toUpperCase()) + '. It’s already started.', 'You saw me park.'], ['Let me guess.', 'One of these days I’ll surprise you.', 'No, you won’t.']], 4)); return o; }
    const sp = M ? ST.special(T, l, day) : null;
    if (sp && Z.h('cts', l.i, day, id) < 0.5) { const d = sp.dish[0].toLowerCase(); o.k = 'spec'; say(pick([['The special’s ' + d + '.', 'Is it any good?', 'I had it for lunch.'], ['Special today is ' + d + '.', 'What was it yesterday?', 'Not that.'], ['Did you see the board?', 'I saw it. ' + d.replace(/^./, (x) => x.toUpperCase()) + '.', 'There’s not a lot left.'], ['Can I talk you into the ' + d + '?', 'You could last time.'], [d.replace(/^./, (x) => x.toUpperCase()) + ' today.', 'Like my mother’s?', 'I never met your mother. Better.'], ['You’re not even going to ask about the special?', 'What’s the special?', cap1(d) + '. Now it’s gone cold.'], ['Somebody already had two helpings of the ' + d + '.', 'Who?', 'I don’t tell.']], 5)); return o; }
    say(pick(kid && l.k !== 'bar' && Z.h('ctk', l.i, day, id) < 0.7 ? CTRW.kid : CTRW[l.k] || (serve ? CTRW.serve : CTRW.shop), 6)); return o;
  };
  // A line that only fits some months says which ones, and one about what they are buying, what: { m: [0 to 11], g: words on the tape, l: the lines }.
  const COLDM = [9, 10, 11, 0, 1, 2], HOTM = [5, 6, 7], SPRM = [2, 3, 4];
  const CTRW = {
    kid: [['Does your mother know you’re buying that?', 'She gave me the money.'], ['Count it out for me.', 'It’s all there. I counted it twice.'], ['You’ve grown.', 'Everybody says that.'], ['Who’s with you?', 'Nobody. I’m allowed.'], ['Don’t run with that.', 'I wasn’t going to. Not in here.']],
    serve: [['What’ll it be?', 'I’m still deciding.', 'Take your time. It’s the same menu.'], ['Quiet today.', 'I like it quiet.'], ['Is that all you’re having?', 'I ate at home. Don’t tell anybody.'], ['Is somebody joining you?', 'Not that I know of.'], ['For here?', 'For here. Nobody’s home yet.'], ['Do you want the change?', 'Put it in the jar.']],
    diner: [['What’ll it be?', 'I’m still deciding.', 'Take your time. It’s the same menu.'], { g: /coffee/, l: ['You want a warm-up on that?', 'I’d better not. Well, all right.'] }, ['Quiet today.', 'I like it quiet.'], ['Is that all you’re having?', 'I ate at home. Don’t tell anybody.'], { g: /, | and (?!milk|sugar|two)/, l: ['Mind that plate, it’s hot.', 'They’re always hot.', 'And I always say it.'] }, ['Pie’s fresh.', 'You say that every day.', 'It’s true every day.'], ['Counter or a booth?', 'Counter. I don’t want anybody to think I’m staying.'], { g: /eggs/, l: ['How do you want them?', 'The way you did them last time.', 'I dropped them last time.'] }, ['You’re in somebody’s seat.', 'He’ll live.', 'I’m only telling you.'], ['Who’s watching the kids?', 'I thought you were.'], { m: COLDM, l: ['Shut that door, please.', 'It’s shut. That’s the window.'] }, { m: HOTM, l: ['Is the fan on?', 'That’s as fast as it goes.'] }],
    bakery: [['Those are still warm.', 'That’s why I came at this hour.'], ['A dozen?', 'Six. Well. A dozen.'], ['Do you want the end piece?', 'Always.'], ['Is that for a party?', 'It’s for the truck.'], ['We’re out of the good ones.', 'What are these?', 'The other good ones.'], ['How early do you get up for this?', 'You don’t want to know.']],
    feed: [['Do you want help loading that?', 'I’ve got a back. For now.'], ['How are the hens?', 'Eating. That’s about all they do.'], ['One sack or two?', 'Two. I’m not driving in again this week.'], ['Is that for the dog or the cows?', 'The dog thinks it’s for him.'], ['You still owe me a pallet.', 'I’m sitting on it. I’ll bring it back.'], { m: SPRM, l: ['Is the ground dry enough yet?', 'My boots say no.'] }, { m: HOTM, l: ['Did you get any rain out your way?', 'Four drops. I counted.'] }, { m: COLDM, l: ['Is your water froze up?', 'Every morning. I take a hammer to it.'] }],
    grocery: [['Paper or a box?', 'I’ll just carry it.'], ['Find everything all right?', 'And three things I didn’t need.'], ['How’s everybody at your place?', 'Hungry. All the time.'], ['You were just in here.', 'I made a list. I left it at home.'], ['You’re three cents short.', 'Look under the mat. There.'], ['Milk’s in the back, on the left.', 'I know where the milk is. I’m looking for a person.'], ['Those went up again.', 'I saw. I put one back.'], ['Is that for supper?', 'If nobody asks what it is.'], { g: /eggs/, l: ['Do you want the eggs on top?', 'I’d like them whole, yes.'] }, ['Did you get the coupon out of the paper?', 'It’s on the kitchen table.', 'They always are.'], { m: COLDM, l: ['It’s supposed to turn cold.', 'It’s always supposed to do something.'] }, { m: HOTM, g: /\bice\b/, l: ['Get that ice home quick.', 'It’ll be a bag of water by the bridge.'] }],
    pizza: [['It’ll be ten minutes.', 'You said that ten minutes ago.'], ['Same kind?', 'If I change it, there’ll be a fight at home.'], ['Eating here?', 'If I take it home I have to share it.'], ['Careful, that’s right out of the oven.', 'I’m going to burn my mouth. I always do.'], ['Extra napkins?', 'You’ve met my kids.']],
    alley: [['What size shoe?', 'The same as last week.'], ['Lane three sticks.', 'I like three. I can blame it.'], ['What did you bowl?', 'I don’t want to talk about it.'], ['You want your name up on the board?', 'Not with that score.']],
    shop: [['Find everything all right?', 'And three things I didn’t need.'], ['How’s everybody at your place?', 'Fine, as far as I know.'], ['You were just in here.', 'I made a list. I left it at home.'], ['Is it a present?', 'It’s for me. Wrap it anyway.'], ['Do you want a bag for that?', 'It has a handle.'], ['Do you need a hand out with that?', 'I’ve got two of my own.'], { m: COLDM, l: ['It’s supposed to turn cold.', 'It’s always supposed to do something.'] }, ['You’re three cents short.', 'Look under the mat. There.']],
    trades: [['Is it dripping or running?', 'It was dripping when I left.'], ['Did you shut the water off first?', 'I did the second time.'], ['How long has it done that?', 'Since I fixed it.'], ['You want somebody to come out?', 'What does that cost?', 'More than the washer.']],
    bar: [['Same stool?', 'If nobody’s died in it.', 'Not this week.'], ['You want to run it through the night?', 'Just the one. Well. We’ll see.'], ['How was work?', 'It was work.'], ['Another?', 'I’m thinking about it.', 'You’ve been thinking about it since supper.'], ['Who picked this song?', 'You did.']],
    hardware: [['What are you fixing?', 'What I fixed last week.'], { g: /nails/, l: ['You need the long ones or the short ones?', 'I’ll take both. I’ll be back anyway.'] }, ['What’s it for?', 'A thing that goes on the other thing.', 'Aisle three.'], ['Did it hold?', 'For about an hour.'], ['We’ve got the good kind and the kind that lasts a year.', 'It only has to last till I sell the place.'], { g: /paint|nails|for the/, l: ['Did you measure it?', 'I looked at it hard.'] }, ['You want the receipt?', 'I’d better. They’ll ask at home.', 'They already called.'], ['We don’t carry that one anymore.', 'Since when?', 'Since you bought the last one.'], ['Is that the whole job?', 'That’s today’s part of it.'], { m: SPRM, l: ['Starting on the porch?', 'Starting to talk about it.'] }, { m: HOTM, g: /paint/, l: ['That paint won’t dry in this.', 'Neither will I.'] }, { m: COLDM, l: ['Cold enough for you?', 'It’s cold enough for my truck.'] }],
    garage: [['Does it still make the noise?', 'Only when I drive it.'], ['She’ll run. I wouldn’t take her to Milford.', 'I wasn’t going to.'], ['Who looked at this before me?', 'My brother-in-law.', 'It shows.'], ['It’ll be ready by four.', 'Which day?']],
    salon: [['Just a little off?', 'A little. My sister said that once, and I wore a hat till June.'], ['Did you hear?', 'I’m under the dryer. I hear everything.'], ['Something different this time?', 'No. God, no. The same.'], ['How’s that feel in the back?', 'Like somebody else’s neck.']],
    pharmacy: [['One in the morning, with food.', 'What if I forget?', 'Then don’t forget.'], ['How’s that cough?', 'It’s got its own chair at the table.'], ['Is this for you or for the dog?', 'Does it matter?', 'It does to the dog.'], ['You’re early for this one.', 'I like to have some in the house.']],
    motel: [['Just the night?', 'That’s what I said last time.'], ['Ice is down at the end.', 'Is it working?', 'It’s cold. That’s most of it.']]
  };
  // Whoever talks was on shift, the customer is on the tape at that hour, and the tab only comes up for a household that has one there.
  Z.CHECK.counter = (T, o) => {
    if (!o || o.none) return null; const nm = ST.full(o.p) + ' at the counter of ' + ST.plName(o.l), t = o.lines.map((x) => x.t).join(' '); if (!o.lines.length || /undefined|null|NaN|\{/.test(t)) return nm + ' reads “' + t + '”';
    if (!ST.roster(T, o.l, o.day).some((x) => x.id === o.c.id && x.from <= o.h && x.to > o.h)) return nm + ': ' + ST.full(o.c) + ' wasn’t behind it'; if (!Z.till(o.l, o.day).lines.some((x) => x.id === o.p.id && x.h === o.h)) return nm + ' isn’t on the tape';
    const tab = o.l.biz.tab && o.l.biz.tab[o.p.hh]; if ((o.k === 'tab' || o.k === 'cut') !== !!o.sec || (o.k === 'tab' && (!tab || (tab[4] && tab[5] <= o.day))) || (o.k === 'cut' && !(tab && tab[4]))) return nm + ' talks of a tab that isn’t there'; if (/on the (tab|book)\b/.test(t) && o.k !== 'tab') return nm + ' says tab for no reason'; return null;
  };
  Z.LIST.push(['counter', (T, s, day) => { const L = Z.shops(T); if (!L.length) return { none: 1 }; const l = L[(s.id * 5 + day) % L.length], w = Z.till(l, day).lines.filter((x) => x.id >= 0 && x.k !== 'del'); if (!w.length) return { none: 1 }; const x = w[(s.id + day) % w.length]; return Z.counter(T, l, day, x.id, x.h); }]);
  // ---------- a shop's whole life (S19-C, D74) ----------
  // Z.shopLife(l): { l, rows: [{ d, y, t, ev }] }, oldest first: who opened it (and whether they had always wanted to), the first
  // dollar, its best year and its worst (its daybook, in dollars of one kind), the months it nearly went under, everybody who
  // took it over or bought it, the last payment, and how it stands. { none: 1 } for no shop. Display only.
  Z.shopLife = (l) => {
    const T = ST.T, b = l && l.biz; if (!b || b.pub || l.own < 0 || b.closed) return { none: 1 }; const rows = [], add = (d, t, ev, y) => rows.push({ d: d, y: y || String(ST.year(d)), t: ST.W ? ST.W.adult(t) : t, ev: ev != null && T.ei[ev] ? ev : -1 }), now = { day: T.day, hour: 23, minute: 59 };
    let op = null, n0 = 0, nl = null; const own = [], bad = []; for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if (e.p !== l.i || e.d < b.open - 1 || !ST.visible(e, now)) continue; if (e.k === 'opened' && !op) op = e; else if (e.k === 'tookover' || e.k === 'handover' || e.k === 'lastpayment') own.push(e); else if (e.k === 'tooknothing') { n0++; nl = e; } else if (e.k === 'fire' || e.k === 'burglary' || e.k === 'robbery') bad.push(e); }
    const f = op && T.P[op.w[0]];
    // Opened through a plan (S23-A, D13): the steps before the doors, from the plan's last one, which the opening goes back to.
    const pe = op && (op.c || []).map((i) => T.ei[i]).find((e) => e && e.k === 'planstep' && e.x.hw); if (pe) pe.x.hw.forEach((r) => { const o = r[2] >= 0 ? T.P[r[2]] : null, t = r[1] === 1 && r[3] > 0 ? { save: f.fn + ' had enough put by to start', home: (o ? o.fn : 'Everybody at home') + ' said yes', find: f.fn + ' found the place', loan: 'The bank said yes, or ' + f.fn + ' never had to ask', quit: f.fn + ' gave notice at the old job' }[r[0]] : null; if (t) add(Math.min(r[3], op.d), t, -1); });
    if (f) { const dr = f.dr && f.dr.k === 'shop' && f.dr.since < op.d ? op.d - f.dr.since : -1; add(op.d, f.fn + ' ' + f.ln + ' opened it' + (dr > 730 ? ', after wanting to for ' + ST.numS(Math.round(dr / 365.25)) + ' years' : ''), op.i); add(op.d + 0.1, 'The first dollar went in a frame by the register', -1); } else add(b.open, 'It was here before most people can remember', -1, T.day - b.open > 25 * 365 ? 'Since ' + ST.year(b.open) : null);
    let hi = null, lo = null, n = 0; const y1 = ST.year(T.day) - 1; for (let y = Math.max(ST.year(b.open) + 1, y1 - 60); y <= y1; y++) { const r = ST.dbYear(l, y); if (!r || !(r.i > 0)) continue; n++; if (!hi || r.i > hi[1]) hi = [y, r.i]; if (!lo || r.i < lo[1]) lo = [y, r.i]; }
    if (n >= 4 && hi[0] !== lo[0]) { const m = (y) => ST.dnum(y, 11, 31); add(m(hi[0]), 'The best year on its books: ' + ST.cash(Math.round(hi[1]), T.day) + ' in today’s money', -1); add(m(lo[0]), 'The leanest year: ' + ST.cash(Math.round(lo[1]), T.day) + ' in today’s money', -1); } // (both in the money of one year, or the best could read lower than the worst)
    if (nl) add(nl.d, n0 > 1 ? 'The last of ' + ST.numS(n0) + ' months the owner took home nothing' : 'A month the owner took home nothing', nl.i);
    bad.slice(-2).forEach((e) => add(e.d, e.k === 'fire' ? 'The fire' : 'Somebody broke in', e.i));
    own.forEach((e) => { const a = T.P[e.w[0]], o = T.P[e.w[1]]; if (!a) return; add(e.d, e.k === 'lastpayment' ? ST.full(a) + ' made the last payment' : e.k === 'handover' ? ST.full(a) + ' bought it from ' + (o ? o.fn : 'the owner') + ' on a handshake' : ST.full(a) + (e.x.how === 'bought' ? ' bought it' : ' took it over from ' + (o ? o.fn : 'family')), e.i); });
    rows.sort((x, y) => x.d - y.d); const d = b.shk != null ? T.D[b.shk] : null; if (d) add(T.day, ST.num(Math.ceil(d.left / d.mo)) + ' payments to go, to ' + (T.P[d.a].d ? T.P[d.a].fn + '’s family' : ST.full(T.P[d.a])), d.ev, 'Now'); if (l.on) add(T.day, 'The papers say ' + l.on[0] + '. Everybody still says ' + l.n, -1, 'Now');
    return { l: l, rows: rows };
  };
  Z.CHECK.shopLife = (T, o) => { if (!o || o.none) return null; const nm = ST.plName(o.l), sum = (k) => { const r = o.rows.find((x) => x.t.indexOf(k) === 0), m = r && /\$([\d,.]+)/.exec(r.t); return m ? +m[1].replace(/,/g, '') : null; }, best = sum('The best year'), lean = sum('The leanest year'); if (best !== null && !(best >= lean)) return nm + '’s best year (' + best + ') is under its leanest (' + lean + ')'; let p = -1e9; for (const r of o.rows) { if (!r.t || /undefined|null|NaN/.test(r.t + r.y)) return nm + '’s life reads “' + r.t + '” ' + r.y; if (r.d < p) return nm + '’s life is out of order'; p = r.d; if (r.ev >= 0 && T.ei[r.ev].p !== o.l.i) return nm + '’s life tells of somewhere else'; } return null; };
  Z.LIST.push(['shopLife', (T, s, day) => { const L = Z.shops(T); return L.length ? Z.shopLife(L[(s.id + day) % L.length]) : { none: 1 }; }]);

  // ---------- why somebody feels the way they do (S17-A, D19) ----------
  // Z.reasons(T, a, b): what is behind how a feels about b, four at most: [{ k, t (words, no full stop), ev, d, bad, fw how it
  // lasts ('never fades', 'still stings', 'fading'), sec }]. What never fades (a.rk), what was said in an argument (a.rf), the
  // grudge, and the kept events between the two that D.FADE gives a time to; then what is simply so between them, with no day
  // to it (src 'gen', ev -1, fw ''): family, the best friend from grade school, next door, the same shift, a story a believes
  // about b. The ones that match the feeling come first; a bad day between family who are fond of each other reads 'forgiven'.
  const DAYY = 365.25, YOU = (t, a) => t.replace(/\{A\}/g, a.fn).replace(/\{his\}/g, ST.pro(a, 'his')).replace(/\{him\}/g, ST.pro(a, 'him')).replace(/\{he\}/g, ST.pro(a, 'he'));
  const RSN = {
    betrayed: 'Told a secret {A} had shared in confidence', confess: 'Let {A} be convicted of what {b} did', slander: 'Spread a story about {A} that wasn’t true', brokeword: 'Broke a promise to {A}', dogbite: 'Owns the dog that bit {A}', barking: 'Has a dog that barks half the night', henskilled: 'Owns the dog that killed {A}’s hens', claim: 'Took {A} to court over a dog', tabcalled: 'Called in what {A} owed at the store', onbook: 'Carried {A} on the book in a hard year', rooster: 'Has the rooster that wakes {A} up',
    tablefight: 'They got into it at the holiday table', masksfight: 'They fought about the masks', plowedlast: 'Left {A}’s street till last with the plow', accused: 'Asked {A} about missing money', breakup: 'They broke up', divorce: 'The divorce', feud: 'They stopped speaking',
    favor: 'Did {A} a good turn', help: 'Was there for {A} in a bad stretch', welcomed: 'Came by with something to eat when {A} was new on the street', confided: 'Listened when {A} had to tell somebody', covered: 'Lied to cover for {A}', rescue: 'Pulled {A} out of the flood', sponsor: 'Helped {A} stop drinking',
    peace: 'They made peace', wedding: 'They got married', checked: 'Went over to check on {A}, just in time', reunited: 'They got back together', cameback: 'Came when {A} sent word', defend: 'Stood up for {A}', walkfriends: 'They walk their dogs together', casserole: 'Brought supper after the funeral', soup: 'Brought supper over',
    repaid: 'Paid {A} back', meals: 'Brings {A} supper', caring: 'Looked after {A}', worldpeace: 'They made peace the day the whole country stopped'
  };
  const rsnText = (T, e, a, b, code) => {
    const P = T.P, nm = (i) => (P[i] ? ST.full(P[i]) : 'somebody'), x = e.x || {};
    if (code === 'evicted' || e.k === 'evicted') return 'Put {his} family out of the house';
    if (code === 'killing' || e.k === 'killing') return e.k === 'crash' ? 'Was drunk and driving in the wreck that killed ' + nm(e.w[1]) : 'Killed ' + nm(e.w[1]);
    if (code === 'stole') return P[e.w[1]] ? 'Took up with {his} ' + (P[e.w[1]].sex === 'm' ? 'husband' : 'wife') + ', ' + P[e.w[1]].fn : '';
    if (code === 'wrong') return e.k === 'confess' ? 'Let {A} be convicted of the ' + (ST.CASEWORD[x.k] || 'crime') : '';
    if (e.k === 'confront') return x.true ? 'Was seeing somebody else' : 'Got accused of an affair that never was';
    if (e.k === 'unpaid') return 'Never paid back the ' + ST.cash(x.amt || 0, e.d);
    if (e.k === 'passedover') return 'Got the job {A} wanted' + (x.role ? ': ' + x.role : '');
    if (e.k === 'fight') return 'They came to blows' + (e.p >= 0 && T.L[e.p] ? ' at ' + ST.plWord(T.L[e.p], e.d) : '');
    if (e.k === 'argue') return code === 'clash' ? 'They argued about ' + x.t : code === 'insult' ? (x.sd >= 0 ? ST.saidLine(e).replace(P[e.w[0]].fn + ' ', '').replace(/\.$/, '').replace(/^./, (c) => c.toUpperCase()) : 'Got personal in an argument' + (x.t ? ' about ' + x.t : '')) : code === 'words' ? (x.t ? 'They argued about ' + x.t : 'They argued') + ', and {A} said something {he} can’t take back' : 'They argued about ' + x.t;
    return (RSN[e.k] || '').replace('{b}', ST.pro(b, 'he'));
  };
  const lasts = (T, d, F) => { if (!F || !F[0]) return !F ? '' : F[1] < 0 ? 'never fades' : 'never forgotten'; const f = (T.day - d) / DAYY / F[0]; return f > 1 ? 'not let go' : f > 0.55 ? 'fading' : F[1] < 0 ? 'still stings' : 'still counts'; };
  Z.fadeWord = (T, e, k) => lasts(T, e.d, D.FADE[k || e.k]);
  Z.reasons = (T, a, b) => {
    const out = [], seen = {}, FD = D.FADE, day = T.day, own = a.sp === b.id || a.pa.indexOf(b.id) >= 0 || b.pa.indexOf(a.id) >= 0;
    const add = (e, k, F, src) => {
      if (!e || e.d > day || seen[e.i] || D.TEENPREG[e.k] || (e.k === 'favor' && seen.favor) || (e.k === 'argue' && src === 'ev' && seen.argue)) return; const t = rsnText(T, e, a, b, k); if (!t) return;
      seen[e.i] = 1; seen[e.k] = 1; out.push({ k: k, src: src, t: adultW(YOU(t, a)), ev: e.i, d: e.d, bad: F[1] < 0 ? 1 : 0, never: F[0] ? 0 : 1, fw: lasts(T, e.d, F), sec: ST.hushed(e) || e.k === 'confided' || e.k === 'covered' ? 1 : 0 });
    };
    const rk = a.rk && a.rk[b.id]; if (rk) add(T.ei[rk[1]], rk[0], [0, -1], 'rk');
    // (The argument itself may be forgotten; what it was about, and what was said, are kept with the reason.)
    const aff0 = ST.aff(a, b); if (a.rf) for (let i = a.rf.length - 1; i >= 0; i--) {
      const x = a.rf[i], F = FD[x[1]]; if (x[0] !== b.id || day - x[2] > F[0] * DAYY || (x[1] === 'clash' && aff0 >= 15)) continue; let e = x[4] > 0 ? T.ei[x[4]] : null; if (e && (e.k !== 'argue' || e.d !== x[2])) e = null;
      if (x.length < 5) e = T.E.find((y) => y.k === 'argue' && y.d === x[2] && y.w.indexOf(a.id) >= 0 && y.w.indexOf(b.id) >= 0) || null; // (a row from before the event was kept with it)
      if (e) { add(e, x[1], F, 'rf'); continue; } const t = rsnText(T, { k: 'argue', i: -1, d: x[2], w: [b.id, a.id], x: x[1] === 'clash' ? { t: x[3] } : { sd: x[3] } }, a, b, x[1]);
      if (t) out.push({ k: x[1], src: 'rf', t: adultW(YOU(t, a)), ev: -1, d: x[2], bad: 1, never: 0, fw: lasts(T, x[2], F), sec: 0 });
    }
    const g = a.d ? null : T.ei[a.why['grudge' + b.id]]; if (g && FD[g.k] && FD[g.k][1] < 0) add(g, g.k, FD[g.k], 'why');
    if (a.r[b.id] || own) for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i], F = FD[e.k]; if (!F || e.w.length < 2 || e.k === 'killing') continue; const ia = e.w.indexOf(a.id), ib = e.w.indexOf(b.id); if (ia < 0 || ib < 0 || ia > 1 || ib > 1 || (F[2] >= 0 && ia !== F[2]) || (F[0] && day - e.d > F[0] * DAYY) || !ST.visible(e, { day: day, hour: 23 })) continue;
      if ((e.k === 'wedding' && a.sp !== b.id) || (e.k === 'argue' && e.x.end === 'sorry')) continue;
      add(e, e.k, F, 'ev');
    }
    const aff = aff0, want = aff < 0 ? 1 : 0; let L = out;
    if (own && aff > 0) L.forEach((r) => { if (r.bad) { r.fw = 'forgiven'; r.never = 0; } }); else if (aff >= 40) L = L.filter((r) => !r.bad);
    L.sort((x, y) => (y.bad === want) - (x.bad === want) || y.never - x.never || y.d - x.d || x.ev - y.ev); L = L.slice(0, 4);
    const G = plainly(T, a, b, aff), room = Math.min(4 - L.filter((r) => r.bad === want).length, L.length ? 2 : 3); if (G.length && room > 0) { const n = L.filter((r) => r.bad === want).length; L.splice.apply(L, [n, 0].concat(G.slice(0, room))); L = L.slice(0, 4); }
    return L;
  };
  // What is simply so between two people, with no day to it: at most three, the plainest first.
  const plainly = (T, a, b, aff) => {
    const out = [], P = (i) => T.P[i], day = T.day, ca = a.ch || {}, cb = b.ch || {}, m = b.sex === 'm', G = (k, t, bad, ev, sec) => out.push({ k: k, src: 'gen', t: adultW(YOU(t.replace(/\{He\}/g, ST.pro(b, 'He')).replace(/\{(him|his|he)b\}/g, (x, w) => ST.pro(b, w)), a)), ev: ev > 0 && T.ei[ev] && !ST.hushed(T.ei[ev]) ? ev : -1, d: -1, bad: bad, never: 0, fw: '', sec: sec ? 1 : 0 });
    if (aff < 0) {
      if (ca.bully === b.id) G('bully', 'Picked on {A} in grade school', 1); if (cb.bully === a.id) G('bully', '{A} picked on {himb} in grade school', 1);
      if (a.ex.indexOf(b.id) >= 0) G('ex', 'They used to be married', 1);
      for (let i = 0, K = ST.knows(a); i < K.length; i++) { const k = K[i]; if (k.own || k.r.v[k.ver].w.indexOf(b.id) < 0 || D.TEENPREG[k.r.k]) continue; G('story', '{A} believes a story that went around about {himb}' + (k.wrong ? ', and it isn’t true' : ''), 1, k.r.ev, k.wrong); break; }
      if (a.hh >= 0 && a.hh !== b.hh) { const q = T.H[a.hh].m.map(P).find((x) => x !== a && x.why['grudge' + b.id] != null && T.ei[x.why['grudge' + b.id]]); if (q) G('side', q.fn + ' has something against {himb}, and {A} took ' + ST.pro(q, 'his') + ' side', 1, q.why['grudge' + b.id]); }
      if (ST.ffAcross(a, b)) G('ff', 'Their families don’t get along', 1); if (a.vw && b.vw) for (const k in a.vw) if (typeof a.vw[k] === 'number' && typeof b.vw[k] === 'number' && a.vw[k] * b.vw[k] < 0 && D.ISSUES[k]) { G('vote', 'They don’t agree about ' + D.ISSUES[k], 1); break; }
      if (a.kids.some((k) => P(k).sp === b.id)) G('inlaw', 'Married into the family, and {A} has never warmed to {himb}', 1);
      // What makes a talk between the two go badly (sim2.js ST.interact): a house on edge, a sharp tongue, one loud and one quiet.
      if (!out.length) {
        const TR = D.TR, h = a.hh >= 0 && a.hh === b.hh ? T.H[a.hh] : null, ka = a.t[TR.kind], kb = b.t[TR.kind], gap = a.t[TR.soc] - b.t[TR.soc];
        if (h && h.ten > 35) G('house', 'The two of them live in a house that’s always on edge', 1); if (kb < 45 && kb <= ka) G('sharp', '{He} has a sharp way with people', 1); else if (ka + kb < 92) G('sharp', ka < 45 ? '{A} is short with people, and got it right back' : 'Neither of them has much give', 1);
        if (Math.abs(gap) > 38) G('loud', gap < 0 ? '{He} never stops talking, and {A} likes it quiet' : '{He} hardly says a word, and {A} takes it for cold', 1); if (a.ox !== b.ox && Math.abs(a.ox - b.ox) > 40 && out.length < 2) G('ox', b.ox > a.ox ? '{He} isn’t from here, and {A} can’t get past it' : '{A} isn’t from here, and {heb} never made it easy', 1);
        if (b.tag && b.tag[2] < 0 && out.length < 2) G('tag', '{A} goes by what people say about {himb}', 1);
      }
      return out.slice(0, 3);
    }
    if (aff < 12) return out; const kin = ST.kin(a, b), near = (x) => x.b < day - 5113;
    if (kin === 'parent') G('kin', m ? '{He} is {A}’s father' : '{He} is {A}’s mother', 0); else if (kin === 'child') G('kin', m ? '{He} is {A}’s son' : '{He} is {A}’s daughter', 0); else if (kin === 'spouse') G('kin', m ? '{He} is {A}’s husband' : '{He} is {A}’s wife', 0);
    else if (kin === 'sibling') G('kin', m ? '{He} is {A}’s brother' : '{He} is {A}’s sister', 0); else if (kin === 'cousin') G('kin', 'They’re cousins', 0); else if (kin) G('kin', '{He} is family: {A}’s ' + ST.relLabel(a, b).toLowerCase(), 0);
    else if (a.dt === b.id) G('kin', a.eng ? 'They’re engaged' : 'They’re going together', 0);
    else if (a.kids.some((k) => P(k).sp === b.id) || b.kids.some((k) => P(k).sp === a.id) || (a.sp >= 0 && ST.kin(P(a.sp), b)) || (b.sp >= 0 && ST.kin(P(b.sp), a))) G('kin', 'They’re family by marriage', 0);
    if (ca.bf === b.id || cb.bf === a.id) G('bf', 'Best friends since grade school', 0);
    if (a.ment === b.id) G('ment', 'Showed {A} the ropes at work', 0); else if (b.ment === a.id) G('ment', '{A} showed {himb} the ropes at work', 0); if (ca.teach === b.id) G('teach', 'Was the teacher who believed in {A}', 0); else if (cb.teach === a.id) G('teach', '{A} taught {himb} in school', 0);
    if (a.cp === b.id) G('ride', 'They drive to work together', 0);
    if (a.job && b.job && a.job.pl === b.job.pl && (a.job.sh || 0) === (b.job.sh || 0) && T.L[a.job.pl]) G('work', 'They work ' + (T.L[a.job.pl].k === 'mill' ? 'the same shift at the mill' : 'together at ' + ST.plName(T.L[a.job.pl])), 0);
    if (a.hh !== b.hh && a.hh >= 0 && b.hh >= 0 && ST.isNb(a, b)) G('nb', 'They live next door to each other', 0);
    if (a.g && b.g) { const g = a.g.find((i) => b.g.indexOf(i) >= 0 && T.G[i] && !T.G[i].gone && D.GROUPS[T.G[i].k]); if (g != null) G('group', 'They’re both in ' + D.GROUPS[T.G[g].k].n, 0); }
    if (a.hbBy) for (const k in a.hbBy) if (a.hbBy[k] === b.id) { G('hobby', 'Taught {A} ' + D.HOBBY[k].toLowerCase(), 0); break; }
    if (!kin && near(a) && near(b) && Math.abs(a.b - b.b) < 700 && Math.max(a.arr || 0, b.arr || 0) < Math.max(a.b, b.b) + 5110) G('class', day - a.b < 7000 ? 'They’re in school together' : 'They went to school together', 0);
    if (!kin && out.length < 2 && a.kids.length && b.kids.length) { const k = a.kids.map(P).find((c) => c && c.ch && b.kids.indexOf(c.ch.bf) >= 0); if (k) G('kids', 'Their children grew up best friends', 0); }
    if (!kin && out.length < 2 && b.t[D.TR.kind] > 60) G('kind', '{He} is easy to like', 0); else if (!kin && out.length < 2 && a.t[D.TR.soc] < 40 && b.t[D.TR.soc] < 40) G('quiet', 'Neither of them needs much talk', 0);
    if (!out.length || (!kin && out.length < 2)) { const m = ST.metOf(a, b), y = m ? (day - m.d) / DAYY : 0; if (m && (y >= 2 || !out.length)) G('known', y >= 2 ? 'They’ve known each other since ' + ST.year(m.d) : 'They hit it off the first time they talked', 0); }
    return out.slice(0, 3);
  };
  // Every reason on the screen is on the record: a kept event of the two, or something a is still holding.
  Z.CHECK.reasons = (T, o) => {
    if (!o || o.none) return null; const nm = ST.full(o.a) + ' about ' + ST.full(o.b); if (o.L.length > 4) return 'more than four reasons: ' + nm;
    for (const x of o.L) {
      if (!x.t || /undefined|NaN|null|\{/.test(x.t)) return nm + ' reads “' + x.t + '”'; if (x.src === 'gen') { if (x.fw || x.d !== -1) return nm + ': “' + x.t + '” has a day it can’t have'; continue; }
      if (x.src === 'rf' && x.ev < 0) { if (!(o.a.rf || []).some((f) => f[0] === o.b.id && f[1] === x.k && f[2] === x.d)) return nm + ': “' + x.t + '” is not theirs'; continue; }
      const e = T.ei[x.ev]; if (!e) return 'a reason nobody has a record of: ' + nm; if (!x.fw) return nm + ' reads “' + x.t + '”';
      if (x.src === 'rk' ? !(o.a.rk && o.a.rk[o.b.id] && o.a.rk[o.b.id][1] === x.ev) : x.src === 'rf' ? !(o.a.rf || []).some((f) => f[0] === o.b.id && f[1] === x.k && f[2] === e.d) : x.src === 'why' ? o.a.why['grudge' + o.b.id] !== x.ev : e.w.indexOf(o.a.id) < 0 || e.w.indexOf(o.b.id) < 0) return nm + ': “' + x.t + '” is not theirs';
      if (x.src !== 'rk' && x.src !== 'why' && D.FADE[x.k][0] && T.day - e.d > D.FADE[x.k][0] * DAYY + 1) return nm + ': “' + x.t + '” should have faded';
    }
    return null;
  };
  Z.LIST.push(['reasons', (T, s, day) => {
    const p = (s.kind || 'p') === 'p' ? T.P[s.id] : null, ks = p ? Object.keys(p.r).map(Number).filter((i) => T.P[i]) : []; if (!ks.length) return { none: 1 };
    const k = p.rk ? Object.keys(p.rk) : [], q = T.P[k.length && day % 3 === 0 ? +k[day % k.length] : p.rf && day % 3 === 1 ? p.rf[0][0] : ks[(p.id * 7 + day) % ks.length]]; return { a: p, b: q, L: Z.reasons(T, p, q) };
  }]);

  // ---------- an argument, step by step (S17-A, D29) ----------
  // Z.ladder(T, e): the argument as it climbed, in lines like a talk's: { lines: [{ w, t, st }], ob the old business dragged in,
  // after }, or null for one from before arguments had steps. w -1: what happened, not what was said. They take turns: whoever
  // is first on the event says the first, the third and the fifth.
  const LAD = {
    money: [['We can’t keep spending like this.', 'Where does it go? That’s all I’m asking.'], ['You think I don’t know that?', 'It goes to the same place it always goes.']],
    'the kids': [['You let them walk all over you.', 'Somebody has to tell those kids no.'], ['Don’t tell me how to talk to them.', 'You’re not the one who’s there.']],
    'the fence line': [['That fence is two feet on my side.', 'You moved the stakes.'], ['It’s been there thirty years.', 'Get it surveyed, then. I’ll wait.']],
    'the mill': [['The mill doesn’t owe anybody anything.', 'You’d think that place was a church, how you talk.'], ['It fed your family, too.', 'Say that to somebody who worked there.']],
    'the council': [['The council couldn’t run a bake sale.', 'They voted for it, so we pay for it.'], ['Then run for it. Go on.', 'You weren’t even there.']],
    'a loan never paid back': [['I haven’t forgotten what I’m owed.', 'You said a month. It’s been a lot more than a month.'], ['I told you I’d get to it.', 'You’re going to do this here?']],
    'something said at church': [['I heard what you said on Sunday.', 'You said it in church, of all places.'], ['I said what everybody was thinking.', 'It wasn’t about you.']],
    'a parking spot': [['That’s my spot. You know that’s my spot.', 'There’s a whole street out there.'], ['I don’t see your name on it.', 'You want to do this over a parking spot?']],
    'the dishes': [['I do every dish in this house.', 'I work the same hours you do. Then I come home and do yours.'], ['I was going to get to it.', 'You never said anything.']],
    'the trash cans': [['Raccoons were in the trash again. Yours.', 'It’s your bird feeder that brings them.'], ['Put your cans out in the morning, like everybody else.', 'You put yours out the night before, too.']],
    'the dog': [['Your dog was in my trash again.', 'He barks all night. All night.'], ['He’s a dog. Dogs bark.', 'Put a lid on it, then.']],
    'an old slight': [['You never said one word about it. Not one.', 'I waited years for you to bring it up.'], ['You’re still on that?', 'I don’t know what you want me to say.']],
    politics: [['You believe everything you hear.', 'You voted for this. Own it.'], ['At least I vote.', 'Here we go.']],
    'who was owed an apology': [['You owe me an apology.', 'I’m still waiting to hear you say it.'], ['I owe you? That’s rich.', 'You first.']],
    'high school': [['You haven’t changed a bit since high school.', 'You thought you ran that school.'], ['You’re still mad about that?', 'Neither have you.']],
    '': [['You know what you did.', 'I’m not letting this one go.'], ['I don’t have to listen to this.', 'Say it, then.']],
    young: [['You started it.', 'You always do this.'], ['I did not.', 'You’re not the boss of me.']]
  };
  // (What was said when it got personal: D.QUOTE s0 to s8, the same words T.qt keeps, S17-B.)
  const LSAID = (i) => D.QUOTE['s' + i] || '';
  const LEND = { back: ['Forget it. It isn’t worth it.', 'Fine. Have it your way.', 'I don’t want to fight with you.'], sorry: ['I’m sorry. That was uncalled for.', 'I shouldn’t have said that. I’m sorry.', 'I’m sorry. It’s been a long week.'] };
  // Something p, or one of p's family, once said to q or one of theirs, thrown back word for word (x.oq, S17-B, D28).
  const KINW = /^(Father|Mother|Son|Daughter|Brother|Sister|Half-brother|Half-sister|Grandfather|Grandmother|Grandson|Granddaughter|Uncle|Aunt|Nephew|Niece|Cousin)$/;
  const kinTo = (a, b, my) => { const l = ST.relLabel(a, b); return KINW.test(l) ? my + ' ' + l.toLowerCase() : ST.full(b); };
  // When something was, seen from another day: 'last week', 'in March', 'in 2019'.
  const backThen = (d, day) => (day - d < 1 ? 'today' : day - d < 5 ? 'the other day' : day - d < 12 ? 'last week' : day - d < 45 ? 'last month' : ST.year(d) === ST.year(day) ? 'in ' + ST.MONTHS[ST.ymd(d).m] : 'in ' + ST.year(d));
  const wordBack = (T, p, q, x, day) => {
    const sp = T.P[x.oq[0]], oe = T.ei[x.ob], to = oe && T.P[oe.w[1]], y = backThen(x.oq[2], day), who = !to || to === q ? 'me' : kinTo(q, to, 'my'), c = x.oq[1], said = '‘' + ST.quoteText(c, x.oq[3]).replace(/\.$/, '') + '.’ ';
    // (A promise broken, or a prediction that came to nothing: S17 review.)
    if (c === 'yes' || c === 'no') return said + (sp === p ? 'That was your word, ' + y + '. Then you voted the other way.' : 'That was ' + kinTo(p, sp, 'your') + ', ' + y + '. And then the vote went the other way.');
    if (!/^s\d/.test(c)) return said + (sp === p ? 'You said that ' + y + '. How did that turn out?' : 'That’s what ' + kinTo(p, sp, 'your') + ' said ' + y + '. How did that turn out?');
    return said + (sp === p ? 'You said that to ' + who + ' ' + y + '.' : 'That’s what ' + kinTo(p, sp, 'your') + ' said to ' + who + ' ' + y + '.') + ' Word for word.';
  };
  // The old business, said out loud: by what it was, when p did it; else the year of it. And the last time the two had it out.
  const OBL = {
    unpaid: ['I’m still waiting on that money from {y}.', 'You want to talk about money? Let’s talk about {y}.'], loan: ['I haven’t forgotten who lent who what, {y0}.'], dui: ['At least I never got pulled over drunk, {y0}.', 'Everybody in this town knows about your arrest.'], drinking: ['You were drunk for half of {y}. Don’t tell me how to act.'], relapse: ['You said you were done with the drink. Then came {y}.'], binge: ['I saw what you were like {y0}. We all did.'],
    fired: ['They let you go {y0}. I wonder why.'], jailed: ['I never sat in a cell. You did, {y0}.'], arrest: ['I never had the police at my door. You did, {y0}.'], divorce: ['Ask anybody you used to be married to what you’re like.', 'Even your marriage gave up on you {y0}.'], separated: ['No wonder the two of you split up {y0}.'], breakup: ['This is just like {y}. This is why we’re not together.'], confront: ['Don’t talk to me about trust. Not after {y}.'],
    crash: ['You wrecked {y0}, and you want to tell me to be careful?'], fight: ['You settled it with your fists {y0}. Is that where this is going?'], dogbite: ['Your dog bit somebody {y0}. You never even said sorry.'], keys: ['They took your car keys {y0}. Maybe there was a reason.'], broke: ['You went broke {y0}, and you’re telling me about money?'], foreclosed: ['You lost the house {y0}. Don’t tell me how to live.'], brokeword: ['Your word isn’t worth much. People found that out {y0}.'], slander: ['You told lies about me {y0}. I haven’t forgotten.'], passedover: ['You got that job {y0}, and we both know who should have.'], betrayed: ['I told you something {y0}, and you told the whole town.'], crossed: ['You crossed the line {y0}. I was standing on it.'], tablefight: ['You ruined that whole holiday, {y0}.'], masksfight: ['You’re still on about {y}?'], ultimatum: ['I heard you had to be told to quit drinking or get out, {y0}.'], brokeagain: ['How is it you’re always the one out of money?'], vandal: ['You broke windows for fun when you were a kid. I remember {y}.']
  };
  const EITHER = { divorce: 1, separated: 1, fight: 1 };
  const CULP = { unpaid: 1, passedover: 1, slander: 1, betrayed: 1 }; // (who did it is the second one on the event; and only the first one can say so)
  const TWOK = { divorce: ['You signed those papers {y0}. You don’t get to talk to me like that.', 'This is why we’re divorced.'], separated: ['This is {y} all over again.', 'We tried living apart {y0}. Maybe we should have left it at that.'], breakup: OBL.breakup, loan: OBL.loan, fight: ['The last time we did this, {y0}, it came to blows. You want to try it again?'], tablefight: OBL.tablefight, masksfight: OBL.masksfight };
  const TOPICW = { 'the dishes': 'the dishes', 'who was owed an apology': 'that apology', 'an old slight': 'that old business', 'something said at church': 'what got said at church', 'a loan never paid back': 'that loan', 'a parking spot': 'the parking spot' };
  const CLASHW = ['It’s {t} all over again. We did this {y0}.', 'We went through this {y0}, and you didn’t listen then either.', 'First it was {t} {y0}. Now it’s this.'];
  const oldLine = (T, p, q, x, ob, day, pick) => {
    const fill = (t, d, tt) => t.replace('{y0}', backThen(d, day)).replace('{y}', String(ST.year(d))).replace('{t}', tt || '');
    if (ob >= 0) {
      const e = T.ei[ob], who = CULP[e.k] || 0, two = e.w.indexOf(p.id) >= 0 && e.w.indexOf(q.id) >= 0, his = (e.w[who] === p.id || (EITHER[e.k] && e.w.indexOf(p.id) >= 0)) && (!who || two) && !(e.x && e.x.dead != null);
      return fill(pick(two && TWOK[e.k] ? TWOK[e.k] : his && OBL[e.k] ? OBL[e.k] : ['You want to bring up old business? What about {y}?', 'I haven’t forgotten {y}. Don’t think I have.'], 'l4'), e.d);
    }
    const w = x.obw; if (w && w[0] === 'clash') return fill(pick(w[1] === x.t ? CLASHW.slice(0, 2) : CLASHW.slice(1), 'l4'), w[2], TOPICW[w[1]] || w[1]); if (w) return w[0] === 'bully' ? 'You’ve been at me since grade school. I’m not nine years old anymore.' : 'You never got over grade school, did you?';
    return pick(['You’ve been like this as long as I’ve known you.', 'I’ve kept my mouth shut for years. Not today.', 'It’s always the same with you. Every time.'], 'l4');
  };
  Z.ladder = (T, e) => {
    const x = e && e.x; if (!e || e.k !== 'argue' || !(x.st > 0) || !T.P[e.w[0]] || !T.P[e.w[1]]) return null;
    const p = T.P[e.w[0]], q = T.P[e.w[1]], h = (k) => ST.hashK(T.seed, p.id, q.id, e.d, k), pick = (a, k) => a[Math.floor(h(k) * a.length)], L = [], used = {}, young = e.d - p.b < 6574 || e.d - q.b < 6574, mixed = p.sex !== q.sex, home = p.hh === q.hh;
    const S = (s, t, st) => L.push({ w: s.id, st: st, t: Z.say(s, t, { to: st > 0 && st < 3 ? (s === p ? q : p) : null, co: [p, q], pl: e.p, seed: e.d * 7 + st, flat: true, used: used, prev: L.length ? L[L.length - 1].t : '' }) }), N = (t, st) => L.push({ w: -1, st: st, t: adultW(t) }), top = young ? LAD.young : LAD[x.t] || LAD[''];
    const ob = x.ob != null && T.ei[x.ob] && (T.ei[x.ob].k !== 'argue' || x.oq) && !ST.hushed(T.ei[x.ob]) ? x.ob : -1;
    S(p, pick(top[0], 'l1'), 1);
    if (x.st >= 2) S(q, pick(top[1], 'l2'), 2);
    if (x.st >= 3) { if (LSAID(x.sd)) S(p, LSAID(x.sd), 3); else N(p.fn + ' laughed at ' + q.fn + ' in front of everybody.', 3); }
    if (x.st >= 4) S(q, x.oq && T.P[x.oq[0]] ? wordBack(T, p, q, x, e.d) : oldLine(T, p, q, x, ob, e.d, pick), 4);
    if (x.st >= 5) S(p, pick(mixed ? ['You’ll be sorry you said that.', 'Everybody in town is going to hear about this.'] : ['Say that again and see what happens.', 'You’ll be sorry you said that.', 'Keep talking. I dare you.'], 'l5'), 5);
    const f = x.end === 'shove' ? T.E.find((y) => y.k === 'fight' && y.d === e.d && y.c.indexOf(e.i) >= 0) : null;
    if (x.st >= 6) N(q.fn + ' shoved ' + p.fn + '.' + (f ? ' Then it came to blows.' : ' Somebody got between them.'), 6);
    const by = x.by === q.id ? q : p, o = by === p ? q : p;
    if (x.end === 'back' || x.end === 'sorry') S(by, pick(LEND[x.end], 'end'), 0); else if (x.end === 'walk') N(by.fn + (home ? pick([' went outside and stayed there.', ' left the room.'], 'end') : pick([' walked out.', ' turned around and left.'], 'end')), 0); else if (x.end === 'hold') N(x.st < 3 ? 'They left it at that.' : pick(['Neither of them gave an inch.', by.fn + ' just looked at ' + o.fn + ' until it was over.'], 'end'), 0);
    const now = p.ns && p.ns[3] === e.i;
    return { e: e, p: p, q: q, lines: L, ob: ob, fight: f ? f.i : -1, after: x.ns ? (now ? 'They aren’t speaking.' : x.ns < 14 ? 'They didn’t speak for days.' : 'They didn’t speak for a long while after.') : '' };
  };
  Z.CHECK.ladder = (T, o) => {
    if (!o || o.none) return null; const x = o.e.x, nm = 'the argument of ' + ST.full(o.p) + ' and ' + ST.full(o.q); let s = 0;
    for (const l of o.lines) { if (!l.t || /undefined|NaN|null|\{/.test(l.t)) return nm + ' reads “' + l.t + '”'; if (l.st) { if (l.st !== s + 1) return nm + ' jumps from step ' + s + ' to ' + l.st; s = l.st; if (l.w >= 0 && l.w !== (s % 2 ? o.p.id : o.q.id)) return nm + ': the wrong one says step ' + s; } }
    if (s !== x.st) return nm + ' shows ' + s + ' of ' + x.st + ' steps'; if (o.p.b > o.e.d || o.q.b > o.e.d) return nm + ' was before one was born';
    return (o.ob >= 0) && ST.hushed(T.ei[o.ob]) ? nm + ' gives away a secret' : null;
  };
  Z.LIST.push(['ladder', (T, s, day) => { let n = (s.id * 5 + day) % 23; for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === 'argue' && T.E[i].x.st && !n--) return Z.ladder(T, T.E[i]); return { none: 1 }; }]);

  // ---------- speeches (S17-B, D41) ----------
  // Z.speech(T, e): what was said at a funeral (by x.sp), a wedding (by the best man, x.bm) or a council meeting (the crank,
  // 'spoke'): { k, p who speaks, e, lines, cite [the kept events it is about], knew [what it says of them with no event to it: knewBy], q [the line quoted, from T.qt, or null], w what a
  // drunk best man said wrong }, or null. Nothing is stored: it is worked out from what the two of them share.
  const EULK = {
    birth: (c) => (c.e.w[0] === c.s.id ? c.He + ' used to tell me about the day I was born. ' + c.y + '. Every birthday, the same story.' : c.e.w[0] === c.d.id ? 'I remember the day ' + c.n + ' was born.' : 'I was with ' + c.him + ' the day ' + c.fn(0) + ' was born, in ' + c.y + '.'),
    caring: (c) => (c.e.w[0] === c.d.id ? 'I sat with ' + c.him + ' a lot of evenings at the end. We didn’t say much. We didn’t have to.' : 'When I was sick, in ' + c.y + ', it was ' + c.n + ' who came. Every day.'),
    funeral: (c) => (c.e.w[0] === c.d.id || c.e.w[0] === c.s.id ? '' : 'In ' + c.y + ' we stood together at ' + c.fn(0) + '’s funeral. I held on to ' + c.his + ' arm the whole time.'),
    movedin: (c) => 'In ' + c.y + ' we ended up under one roof again. I wouldn’t trade that time.',
    keys: (c) => (c.e.w[1] === c.s.id ? 'I’m the one who took ' + c.his + ' car keys away. I got a week of silence, and then a phone call asking for a ride.' : ''),
    handover: (c) => (c.e.w[0] === c.s.id ? 'In ' + c.y + ' ' + c.he + ' sold me ' + evPl(c.e) + ' on a handshake. ' + c.he.replace(/^./, (x) => x.toUpperCase()) + ' never once asked where the payment was.' : ''),
    tookover: (c) => (c.e.w[0] === c.s.id ? 'In ' + c.y + ' ' + c.he + ' handed me the keys to ' + evPl(c.e) + '. The next morning ' + c.he + ' came in to see if I was doing it right.' : ''),
    lastshift: (c) => (c.e.w[0] === c.d.id ? 'I was there on ' + c.his + ' last day at work, in ' + c.y + '. ' + c.He + ' said it was a lot of fuss over nothing.' : 'On my last day at work, in ' + c.y + ', ' + c.n + ' was there to see me out the door.'),
    arrived: (c) => 'We came to this town together, in ' + c.y + '.', boughthome: (c) => 'I still think of the day we got the house, in ' + c.y + '.', builthome: (c) => 'We built that house in ' + c.y + '. ' + c.He + ' knew every nail in it.',
    fire: (c) => 'I keep thinking about the fire, in ' + c.y + '. ' + c.He + ' counted heads, and then ' + c.he + ' said the rest was only things.',
    wedding: (c) => (c.e.w[0] + c.e.w[1] === c.d.id + c.s.id ? 'I married ' + c.him + ' in ' + c.y + '. I’d do it again tomorrow.' : ''),
    election: (c) => 'We sat on the council together. We didn’t always vote the same, and it never mattered after.', vote: (c) => 'We sat on the council together. We didn’t always vote the same, and it never mattered after.',
    firstdeer: (c) => (c.e.w[0] === c.s.id ? c.He + ' was with me when I got my first deer, in ' + c.y + '. I think ' + c.he + ' was prouder than I was.' : ''), graduated: (c) => 'We graduated together, in ' + c.y + '.', cameback: (c) => 'I came home in ' + c.y + ' to sit with somebody we both loved.',
    benefit: (c) => (c.e.w[0] === c.s.id ? 'When I was in trouble, in ' + c.y + ', ' + c.he + ' was one of the first through the door.' : ''), tablefight: (c) => 'We had our fights. There was one in ' + c.y + ' that nobody at that table will ever forget. We got past it.', rescue: (c) => (c.e.w[0] === c.d.id ? 'I’m standing here because of ' + c.him + '. Most of you know what happened in ' + c.y + '.' : '')
  };
  // What the whole town went through, for two who were both here for it.
  const EULT = { flood: 'the flood', tornado: 'the tornado', blizzard: 'the blizzard', title: 'the year we won it all', gtitle: 'the year the girls won it all', millclosed: 'the day the mill closed', millreopen: 'the day the mill opened back up', schoolclosed: 'the day they closed the school', drought: 'that dry summer' };
  // Who the dead was to whoever is speaking: 'my father', 'my friend'. And what they called them, for the last line.
  const wasTo = (s, d) => { const k = ST.kin(s, d), m = d.sex === 'm'; return k === 'parent' ? [m ? 'father' : 'mother', m ? 'Dad' : 'Mom'] : k === 'sibling' ? [m ? 'brother' : 'sister', ''] : k === 'child' ? [m ? 'son' : 'daughter', ''] : k === 'grandparent' ? [m ? 'grandfather' : 'grandmother', m ? 'Grandpa' : 'Grandma'] : k === 'grandchild' ? ['grandchild', ''] : k === 'uncle' ? [m ? 'uncle' : 'aunt', ''] : k === 'cousin' ? ['cousin', ''] : s.wid0 === d.id || s.wid === d.id ? [m ? 'husband' : 'wife', ''] : ['friend', '']; };
  const here2 = (p, day) => p.b < day - 2922 && (p.nat || !(p.arr > day)) && !(p.d && p.d < day);
  // The kept events two people share before a day that nobody has to hide, the newest first.
  const sharedEv = (T, a, b, day, ok) => { const L = []; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d >= day || e.m < 2 || !ok[e.k] || e.w.indexOf(a) < 0 || e.w.indexOf(b) < 0 || ST.hushed(e)) continue; L.push(e); } return L; };
  // What somebody was like, said by one who knew them: [[key, line]], each of it so: the job they shared, what they loved, how they were.
  const knewBy = (T, d, s, W, pr) => {
    const L = [], t = d.t, R = D.TR, he = pr('he'), He = pr('He'), him = pr('him'), his = pr('his'), add = (k, l) => L.push([k, l]), kid = W[1] === 'Dad' || W[1] === 'Mom', age = ((d.d || T.day) - d.b) / 365.25, wk = (p) => (p.job ? p.job.pl : p.last ? p.last.pl : -1);
    if (W[0] === 'husband' || W[0] === 'wife') { const y = d.ms > 0 ? Math.floor(((d.d || T.day) - d.ms) / 365.25) : 0; if (y > 2 && s.ms === d.ms) add('years', 'We had ' + ST.W.wordsN(y).toLowerCase() + ' years. I wanted one more. You always want one more.'); add('side', 'I still sleep on my side of the bed.'); }
    if (s.ch && s.ch.bf === d.id) add('bf', He + ' was my best friend from grade school on. I never had to explain myself to ' + him + '.');
    if (age < 18) return L;
    if (d.id !== s.id && wk(d) >= 0 && wk(d) === wk(s) && T.L[wk(d)]) add('work', wk(d) === T.millId ? 'We worked in that mill together. ' + He + ' looked out for the new ones.' : 'We worked together at ' + ST.plWord(T.L[wk(d)], d.d || T.day) + '. ' + He + ' was never once late with ' + his + ' share of it.');
    if (d.hb) { let k = null; for (const j in d.hb) if (D.HOBBY[j] && d.hb[j] > 55 && (!k || d.hb[j] > d.hb[k])) k = j; if (k) { const n = D.HOBBY[k].toLowerCase(); add('hobby', ST.hash(d.id, 7, 3) < 0.5 ? 'If ' + he + ' had ' + his + ' way, it would have been ' + n + ' from breakfast to bed.' : 'Get ' + him + ' started on ' + n + ' and you had better sit down.'); } }
    if (t[R.kind] > 62) add('kind', kid ? 'I never once heard ' + him + ' say a mean thing about anybody. I tested it.' : He + ' would give you the coat off ' + his + ' back, and then ask if you were warm enough.'); if (t[R.kind] < 38) add('hard', He + ' was not an easy person. ' + He + ' would be the first to tell you.');
    if (t[R.wit] > 62) add('wit', He + ' was the quickest one in any room. You found out about it a minute later.'); if (t[R.temper] > 65) add('temper', He + ' had a temper. It came fast and it went fast, and then ' + he + ' would fix you something to eat.'); if (t[R.temper] < 36) add('calm', 'I can count on one hand the times I heard ' + him + ' raise ' + his + ' voice.');
    if (t[R.soc] > 64) add('talk', He + ' could not go out for milk in under an hour. ' + He + ' had to talk to everybody.'); if (t[R.soc] < 36) add('quiet', He + ' didn’t say much. When ' + he + ' did, you listened.'); if (t[R.honest] > 64) add('honest', 'If you didn’t want to know, you didn’t ask ' + him + '.'); if (t[R.faith] > 66) add('faith', He + ' knew where ' + he + ' was going, and ' + he + ' wasn’t afraid.');
    if (t[R.nosy] > 66) add('nosy', He + ' knew everybody’s business, and I’m going to miss hearing it.'); if (t[R.trad] > 66) add('trad', He + ' liked things done the way they had always been done. Look at us, in our good shoes.'); if (d.kids.length > 3 && !kid) add('kids', He + ' raised ' + ST.W.wordsN(d.kids.length).toLowerCase() + ' children, and fed half of everybody else’s.');
    return L;
  };
  // What a best man who had been drinking said (x.tt), in his own words. o: g the groom, r the bride, to the other one it was about.
  const TOASTL = {
    girl: (o, to) => ['I’ll be honest. I always figured it would be ' + to.fn + ' up there with him. Remember ' + to.fn + '? Everybody liked ' + to.fn + '.'],
    ex: (o, to) => ['So here’s to ' + o.g.fn + ' and ' + to.fn + '.', o.r.fn + '. I meant ' + o.r.fn + '. ' + to.fn + ' was the last one.'],
    dad: (o, to) => ['I know ' + to.fn + ' isn’t happy about today. ' + to.fn + ' told me so. ' + to.fn + ' told me what ' + ST.pro(to, 'he') + ' thinks of ' + o.g.fn + ', and it took a while.'],
    first: (o, to) => ['Some of us were at the last one. It was a nice wedding, too. No hard feelings, ' + to.fn + ', if you’re here.'],
    slip: (o) => { const T = ST.T, e = T.E.slice().reverse().find((y) => y.k === 'slip' && y.w[0] === o.g.id); return ['He asked me not to tell this one.', e ? 'This is a man who ' + D.SLIPW[e.x.k][0].replace('{his}', 'his') + '. In front of everybody.' : 'This is a man who can’t walk past a pie.']; },
    dui: () => ['He called me the night they arrested him, did he ever tell you that? Oh. Well. He was very polite to the officer.'], debt: () => ['He’s paying for all this with money he hasn’t got, but that never stopped him before. Ask him what he owes me.'],
    work: (o) => ['Now, he’s had some trouble holding on to a job. That’s all right. ' + o.r.fn + ' has one.'], fight: () => ['You should have seen him in that fight. He got one good one in. Then he sat down for a while.'],
    truck: () => ['Don’t let him drive you home tonight. Ask that ditch out on the county road.', 'It still has the shape of his truck in it.'], home: (o) => ['He’s a grown man and his mother still does his wash. I looked in the bag, ' + o.r.fn + '. Good luck.'],
    dream: (o) => ['This one told me he was going to ' + ({ foreman: 'be foreman', shop: 'have his own place on Main', seat: 'be on the council', leave: 'be a thousand miles from here', farm: 'have his own farm' }[o.dr] || 'do big things') + ' by thirty. So. Here we all are.'],
    smoke: (o) => ['He told ' + o.r.fn + ' he quit smoking. He’s told me that, too. He told me by the back door, with one lit.'], wait: (o) => ['I told him to wait a year. I’ll say it to your face, ' + o.r.fn + '. I said, wait a year.'],
    school: () => ['I sat next to him in school. I copied off him once. Once.', 'I had to stay after and explain to the teacher how two people could get that wrong.'], drink: () => ['The bar runs out at ten, so he and I have an arrangement with the man in the kitchen. I wasn’t supposed to say that.'],
    long: (o) => ['That brings me to ' + o.bit + '. Sit down, I’m only halfway.']
  };
  Z.speech = (T, e) => {
    const x = e && e.x; if (!x || ST.hushed(e)) return null; const h = (k) => ST.hashK(T.seed, e.w[0], e.d, k), pick = (a, k) => a[Math.floor(h(k) * a.length)], out = { k: e.k, p: -1, e: e, lines: [], cite: [], knew: [], q: null, w: '' }, S = (t) => { if (t) out.lines.push(adultW(t)); };
    if (e.k === 'funeral') {
      const d = T.P[e.w[0]], s = x.sp != null ? T.P[x.sp] : null; if (!d || !s || d.id === s.id) return null; const W = wasTo(s, d), pr = (f) => ST.pro(d, f), mems = [], K = {};
      sharedEv(T, d.id, s.id, e.d, EULK).forEach((y) => { const g = y.k === 'vote' ? 'election' : y.k; if (K[g]) return; const t = EULK[y.k]({ e: y, d: d, s: s, n: d.fn, y: ST.year(y.d), he: pr('he'), He: pr('He'), him: pr('him'), his: pr('his'), fn: (i) => T.P[y.w[i]].fn }); if (t && y.d < (d.d || e.d)) { K[g] = 1; mems.push([y, t]); } });
      // With one thing or none on record between them: what this one was like, from who they were, and now and then what the whole town went through.
      const kn = mems.length > 1 ? [] : knewBy(T, d, s, W, pr).map((y) => [ST.hashK(T.seed, d.id, e.d, y[0]), y[1], y[0]]).sort((p, q) => p[0] - q[0]).slice(0, 2 - mems.length);
      for (let i = 0; i < T.E.length && !mems.length && (!kn.length || h('towny') < 0.12); i++) { const y = T.E[i], w = EULT[y.k]; if (!w || K.town || y.m < 3 || y.d >= (d.d || e.d) || !here2(d, y.d) || !here2(s, y.d)) continue; K.town = 1; mems.push([y, 'We both lived through ' + w + ', in ' + ST.year(y.d) + '. ' + pick([pr('He') + ' could tell it better than I can.', 'I can’t think of it without thinking of ' + pr('him') + '.', pr('He') + ' didn’t scare easy.', pr('He') + ' brought it up every year, on the day.'], 'town')]); }
      if (!mems.length && !kn.length) return null;
      out.p = s.id; S(pick(['I’m not much of a talker, so I’ll keep this short.', 'I wrote something down, and then I left it on the kitchen table.', 'Thank you for coming. ' + d.fn + ' would have said it was too much fuss.', 'They asked me to say something. I said I’d try.', 'I’ve started this four times.', 'Give me a second. All right.', 'I look around this room and I think, ' + d.fn + ' would have liked the turnout. ' + pr('He') + ' wouldn’t have said so.'], 'open') + ' ' + d.fn + ' was my ' + W[0] + '.');
      // Two of what they share, one from early and one from late.
      const a = mems.length > 2 ? [mems[mems.length - 1], mems[Math.floor(h('mem') * (mems.length - 1))]] : mems.slice().sort((p, q) => p[0].d - q[0].d); a.forEach((m) => { S(m[1]); out.cite.push(m[0].i); }); kn.slice(0, 2 - a.length).forEach((m) => { S(m[1]); out.knew.push(m[2]); });
      // What was said about them once, or what they said themselves.
      const q = (T.qt || []).filter((y) => T.ei[y[4]] && y[3] < e.d && ((y[6] === 'praise' && y[2][0] === d.id && y[0] !== s.id) || (y[0] === d.id && y[1] !== 'team' && y[1] !== 's2' && y[1] !== 's6' && (y[6] !== 'sharp' || h('sq') < 0.4)))).map((y) => [ST.hashK(T.seed, d.id, y[3], y[1]), y]).sort((p, r) => p[0] - r[0]).map((y) => y[1])[0];
      if (q) { out.q = q; S(q[6] === 'praise' ? 'When ' + pr('he') + ' retired, ' + ST.full(T.P[q[0]]) + ' got up and said, “' + ST.quoteText(q[1], q[2][0]) + '” ' + pick(['That’s all true.', 'I couldn’t say it better.', pr('He') + ' turned red. I was there.'], 'pr') + '' : 'In ' + ST.year(q[3]) + ' ' + pr('he') + ' said, “' + ST.quoteText(q[1], q[2][0]) + '” ' + (q[6] === 'sharp' ? pick([pr('He') + ' could be hard. ' + pr('He') + ' knew it, too.', 'We didn’t always deserve it. Sometimes we did.', 'You always knew where you stood with ' + pr('him') + '.'], 'hard') : q[6] === 'promise' ? pick([q[7] === -1 ? 'And ' + pr('he') + ' did what ' + pr('he') + ' said.' : 'You could always argue with ' + pr('him') + ' about it. People did.', pr('He') + ' cared about this town.'], 'vow') : pick(['That was ' + pr('him') + ' all over.', q[7] === -1 ? 'And ' + pr('he') + ' was right.' : pr('He') + ' always thought well of a place.'], 'pq'))); }
      // A big number of that life, worked out the same way as on the person's page (D17).
      const n = Z.counts(T, d, d.d || e.d).lines.find((y) => !y.base && y.k !== 'funerals' && y.k !== 'school'); if (n && ST.W && ST.W.numLine) S(pick(['Somebody worked it out for me.', 'I sat down with a pencil last night.', 'People like a number, so here’s one.', 'You add up a life and it comes out funny.'], 'num') + ' ' + ST.W.numLine(n) + '.');
      S(W[1] ? 'Goodbye, ' + W[1] + '.' : pick(['That’s all I have. Goodbye, ' + d.fn + '.', 'I’m going to miss you, ' + d.fn + '.', 'I don’t know how to finish this. So I won’t. Thank you.', 'Rest now, ' + d.fn + '.', 'That’s it. Go and eat something. ' + pr('He') + ' would want you to.'], 'end')); return out;
    }
    if (e.k === 'wedding') {
      const b = x.bm != null ? T.P[x.bm] : null, g = T.P[T.P[e.w[0]].sex === 'm' || T.P[e.w[1]].sex !== 'm' ? e.w[0] : e.w[1]], r = T.P[g.id === e.w[0] ? e.w[1] : e.w[0]]; if (!b) return null; out.p = b.id;
      const k = ST.kin(b, g), GR = { graduated: 1, title: 1, lastshift: 1 }, m = sharedEv(T, b.id, g.id, e.d, GR)[0], y = m ? ST.year(m.d) : 0, to = x.to != null ? T.P[x.to] : null;
      S(pick([g.fn + ' asked me to say a few words. I told him he’d be sorry.', 'For those who don’t know me, I’m ' + b.fn + '. I’ve got ' + g.fn + ' to thank for that shirt he made me wear.', 'I’m ' + b.fn + ', and I’ve been told to keep it clean.', 'Can everybody hear me? You’ll wish you couldn’t.', 'I had this written down on a napkin. Somebody ate off the napkin.', 'Quiet down. The sooner I start, the sooner there’s cake.'], 'open'));
      if (m) { out.cite.push(m.i); S(m.k === 'graduated' ? 'We graduated together in ' + y + '. One of us knew the answers. It wasn’t ' + g.fn + '.' : m.k === 'title' ? 'We won it all together in ' + y + ', and I thought that was the happiest I’d ever see him. It wasn’t. It’s today.' : 'We’ve worked side by side. You learn a lot about a man at six in the morning.'); }
      else S(k === 'sibling' ? 'I’ve shared a bathroom with ' + g.fn + '. ' + r.fn + ', I’m sorry. He’s your problem now.' : pick(['I’ve known ' + g.fn + ' long enough to know when he’s happy. Look at him.', 'If your car won’t start at two in the morning, ' + g.fn + ' is who you call. I’ve checked.', g.fn + ' owns one good suit, and you’re looking at it.', 'I’ve seen ' + g.fn + ' nervous twice. Once was a bear. This is worse.', g.fn + ' still has my good ladder. I’m bringing it up now because there are witnesses.', g.fn + ' was up at five this morning. He washed the truck. Twice.', 'I’ve fished with ' + g.fn + ' for years. He has never once caught the one he told you about.'], 'known'));
      if (x.tt) { out.w = x.tt; (TOASTL[x.tt] && (TOASTL[x.tt].length < 2 || to) ? TOASTL[x.tt] : TOASTL.long)({ g: g, r: r, to: to, dr: g.dr ? g.dr.k : '', bit: pick(['the summer after that', 'the business with the boat', 'the year we both had mustaches', 'the time with the borrowed canoe', 'how we came to own half a horse'], 'long') }, to).forEach((t) => S(t)); S(pick(['Why is nobody laughing?', 'That got a laugh at the bar.', 'What? It’s true.', 'I’m getting looks. I’ll wrap it up.', 'All right. All right. I’m nearly done.', 'Well, I thought it was funny.'], 'laugh')); }
      else S(pick([r.fn + ', he talked about you so much I felt like I’d met you twice before I did.', r.fn + ', the first time he told us about you, he forgot his own hat. I knew then.', 'And then he met ' + r.fn + ', and he started combing his hair.', r.fn + ', he’s better with you around. We all noticed. Nobody said so till now.'], 'her'));
      S('To ' + g.fn + ' and ' + r.fn + '.'); return out;
    }
    if (e.k === 'spoke') {
      const p = T.P[e.w[0]], I = ISSL[x.k] || ISSL[''], i = x.for ? 0 : 1, v = (e.c || []).map((c) => T.ei[c]).find((y) => y && y.k === 'vote'); if (!p) return null; out.p = p.id; const l1 = pick(I[i], 'a'), rest = I[i].concat(ISSG[i]).filter((t) => t !== l1);
      S(pick(['Is this thing on? All right.', 'I’ll only take a minute.', 'You all know me.'], 'open')); S('It’s about ' + ST.askW(x.k) + '.'); S(l1); S(pick(rest, 'b')); S(pick(['I said so last time, and I’ll say so next time.', 'Write that down. I want it in the minutes.', 'That’s all I have. For now.'], 'end')); if (v) out.cite.push(v.i); return out;
    }
    return null;
  };
  // A eulogy is about something both of them had a part in, or both lived through; whatever is quoted is on record in the town's quotes;
  // and the best man said the wrong thing the dice gave him, or nothing wrong.
  Z.CHECK.speech = (T, o) => {
    if (!o || o.none) return null; const e = o.e, nm = 'the speech at ' + ST.text(e); if (o.lines.length < 3) return nm + ' has ' + o.lines.length + ' lines';
    for (const l of o.lines) if (!l || /undefined|NaN|null|\{/.test(l)) return nm + ' reads “' + l + '”';
    if (o.q && (T.qt || []).indexOf(o.q) < 0) return nm + ' quotes what nobody said';
    for (const i of o.cite) { const y = T.ei[i]; if (!y) return nm + ' is about something no longer on record'; if (ST.hushed(y)) return nm + ' gives away a secret'; if (y.d > e.d) return nm + ' is about something later'; if (e.k === 'funeral' && !(y.w.indexOf(o.p) >= 0 && y.w.indexOf(e.w[0]) >= 0) && !EULT[y.k]) return nm + ' is about something they don’t share'; }
    if (e.k === 'funeral' && !o.cite.length && !o.knew.length) return nm + ' is about nothing'; return e.k === 'wedding' && o.w !== (e.x.tt || '') ? nm + ' says the wrong wrong thing' : null;
  };
  Z.LIST.push(['speech', (T, s, day) => { let n = (s.id * 3 + day) % 17; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((e.k === 'funeral' && e.x.sp != null) || (e.k === 'wedding' && e.x.bm != null) || e.k === 'spoke') if (!n--) return Z.speech(T, e) || { none: 1 }; } return { none: 1 }; }]);
  // ---------- supper (S17-C, D27) ----------
  // Z.supper(T, h, day): one household's supper on one day. Who is at the table is what the day strip has at six; the rest are
  // where the day strip has them, with a plate kept warm. What people bring to it is from their own day: a talk they really had
  // (T.tk), something that happened, a day at work or at school. What somebody at the table keeps not saying (p.un, D30) is only
  // for the player. Seats are kept for a day gone by (Z.keep): [person, place at six] pairs. Never rolls, never writes the town.
  // out: { h, day, lot, seats [id], away [{ id, t, warm }], meal, mev, chair { id, t, ev } or null, lines [{ w: id or -1, t, ev }],
  //   quiet [{ id, t, ev }], thin, hol } or { none: 1 }.
  const MEAL = ['Meatloaf and green beans', 'Spaghetti', 'Pork chops and applesauce', 'Chili', 'A tuna casserole', 'Soup and grilled cheese', 'Breakfast for supper', 'Sloppy joes', 'Chicken and rice', 'Hamburgers', 'Stew', 'Fish sticks and peas'], SUNDAY = ['Pot roast', 'Fried chicken', 'A ham, and it will be ham till Wednesday', 'Roast chicken and mashed potatoes'], POOR = ['Beans and cornbread', 'Pancakes', 'Macaroni', 'Potato soup', 'Eggs and toast'], LATEM = ['Leftovers', 'Sandwiches', 'Soup from a can', 'Whatever was in the freezer'];
  const TEENQ = [['How was school?', 'Fine.'], ['Anything happen today?', 'Nothing.'], ['What did you learn today?', 'Nothing.'], ['Who did you eat lunch with?', 'People.']];
  const KIDQ = [['What did you do at school today?', 'We had a fire drill. It was the best day.'], ['How was school?', 'Somebody threw up at recess.'], ['What did you learn today?', 'That a snail has teeth.'], ['How was school?', 'I got picked second.'], ['How was the spelling test?', 'There was a spelling test?']];
  const KIDX = ['Can I be excused?', 'Is there more?', 'I’m not eating the green ones.', 'Why do I have to have milk?', 'Can {dog} have mine?'], WORKL = ['Busy today. My feet hurt.', 'Slow day. I counted the ceiling tiles.', 'Somebody burned the coffee again.', 'Same as yesterday, only longer.', 'I had a sandwich standing up. That was lunch.', 'Nobody quit and nothing broke. I’ll take it.', 'Everybody wanted everything by noon.', 'I dropped a whole box of something. Twice.', 'I had to be nice all day. I’m done now.', 'We ran out of coffee by two.'], MILLL = ['The line went down for an hour. We swept.', 'I can still hear the place ringing.', 'Hot in there today. Hot every day.', 'Ran all day and nobody got hurt. That’s a good day.', 'My ears are still on the floor over there.', 'New fellow put his lunch on the belt. It’s in Milford by now.', 'They want it faster. They always want it faster.'], HOMEL = ['I got the wash done. Look at it already.', 'I sat down once today. This is it.', 'It was quiet here. I didn’t mind.', 'The phone rang twice and it was nobody.', 'I cleaned out the icebox. Don’t ask.', 'I moved the couch. Then I moved it back.', 'I ironed for two hours. I listened to the whole ball game.', 'There’s a new noise in the washer.'], OLDL = ['I fixed the drawer. It took all day.', 'I had a nap. I’m not sorry.', 'I read the whole paper. Even the ads.', 'I went out for one screw and came back with a rake.', 'I watched the birds. The blue jay is winning.', 'I wrote a letter. Two pages.', 'I looked for my glasses till noon.', 'I walked to the corner and back. That’s plenty.'];
  const CHEW = ['Nobody said much. Forks and plates.', 'The radio did most of the talking.', 'It was a quiet one. Not a bad quiet.'];
  // How much a table would rather talk about one thing than another: how big it is, who in it they know and how well, and whether it was on their street.
  const newsPts = (T, e, at, h) => {
    let k = 0; for (let i = 0; i < e.w.length && i < 4; i++) { const o = T.P[e.w[i]]; if (!o) continue; at.forEach((p) => { if (p === o) return; const r = p.r[o.id]; if (r) k = Math.max(k, 1 + Math.abs(r[0]) / 40); if (ST.kin(p, o)) k = 4; }); if (h.m.indexOf(o.id) >= 0) k = 4; else if (o.hh >= 0 && T.H[o.hh] && T.H[o.hh].pl >= 0 && at[0] && ST.isNb(at[0], o)) k = Math.max(k, 3); }
    return (e.m >= 5 ? 6 : e.m >= 4 ? 4 : e.m >= 3 ? 2 : 0.5) + k;
  };
  // What somebody can say of their own day, each line so (S17 review): [[key, line, event]]. An errand they ran, somebody they talked
  // with, who was out sick at work, what the shop took in, the mill's orders, a child in bed, a sore knee, the list on the fridge,
  // the dog, a birthday coming, the weather they came home in.
  const ERSAY = { food: 'I did the shopping. Don’t open the good cookies till Friday.', bill: 'I paid the bills today. That’s that for another month.', mail: 'I bought stamps and sent off the bills.', rx: 'I picked up my pills. The bottle gets smaller and the price doesn’t.', chk: 'I had my checkup at the clinic. They took my blood and gave me a cookie.', truck: 'I had the truck looked at. It’ll run a while yet.', bread: 'I stopped for bread. I got the last good loaf.', hair: 'I got my hair cut. Nobody has to say anything.', flowers: 'I picked up some flowers. For no reason. Can’t I do that?', feed: 'I got the feed. It’s still in the truck.', supply: 'I had to go for the things we were out of. We were out of a lot.' };
  const WXSAY = { S: ['I dug out the car before I could go anywhere.', 'The plow buried the driveway again.'], s: ['It snowed on me the whole way home.', 'I tracked snow in. I’ll get it.'], i: ['The road was all ice. I drove home at a walk.', 'I nearly went down on the front step. Somebody salt it.'], h: ['It was too hot to think today.', 'I sat in the car a minute with the windows down. It didn’t help.'], c: ['I couldn’t feel my hands till noon.', 'The car didn’t want to start this morning. I didn’t either.'], r: ['I got soaked between the car and the door.', 'It rained on my wash.'], t: ['Did you hear that thunder? I was out in it.', 'That storm took a branch off somebody’s tree on our street.'] };
  const ownDay = (T, p, day, h, seats, H, wkd, hrs) => {
    const L = [], add = (k, t, ev) => L.push([k, t, ev > 0 ? ev : -1]), P = (i) => T.P[i], now = day >= T.day - 1, dow = ST.ymd(day).dow, W = ST.W, l = wkd ? T.L[p.job.pl] : null, two = (a, k) => a[Math.floor(H(k, p.id) * a.length)];
    (Z.errands(T, day).by[p.id] || []).forEach((x) => { if (x[1] >= 18) return; const q = x[3] >= 0 ? P(x[3]) : null, w = ERSAY[x[2]]; add('er', x[2] === 'part' ? 'I went by the hardware store about the ' + ((ST.PARTW[-2 - x[3]] || {}).n || 'house') + '. They want how much?' : x[2] === 'care' && q ? 'I looked in on ' + q.fn + '. ' + ST.pro(q, 'He') + ' asked about all of you.' : x[2] === 'rxfor' && q ? 'I picked up the medicine for ' + (seats.indexOf(q.id) >= 0 ? q.fn + '. It’s on the counter' : q.fn) + '.' : w || 'I was at ' + ST.plWord(T.L[x[0]], day) + ' at ' + (x[1] === 12 ? 'noon' : ST.clock(x[1]).replace(/ [AP]M/i, '')) + '.'); });
    if (l && l.biz && !l.biz.closed) {
      if (now) { const s = l.biz.staff.map(P).find((q) => q && q !== p && ST.abed(q, day)); if (s) add('out', s.fn + ' was out sick. I did ' + ST.pro(s, 'his') + ' work and mine.'); }
      if (l.i === T.millId) { if (now && l.biz.ord < 75) add('ord', two(['Orders are down. You can hear it. It’s quiet in there.', 'They sent people to sweep again. There’s nothing to run.'], 'ord')); else if (now && l.biz.ord > 105) add('ord', two(['They want it faster. They always want it faster.', 'We’re behind on orders. That’s the good kind of behind.'], 'ord')); }
      else if (l.own === p.id) { const m = Z.tillShare(T, l, day); if (m > 0) add('till', 'We took in ' + ST.cash(Math.max(5, Math.round(m / 5) * 5), day) + ' at the shop today.' + (now && l.biz.red > 1 ? ' It won’t cover it.' : '')); }
      if (p.job.since > day - 120 && p.job.since < day) add('new', 'I still don’t know where they keep anything at work.'); else if (now && day - p.job.since > 9000) add('old', ST.W.wordsN(Math.floor((day - p.job.since) / 365.25)) + ' years I’ve been going in that door.');
    }
    if (now) {
      const kid = h.m.map(P).find((c) => c !== p && c.b > day - 4700 && ST.abed(c, day)); if (kid) add('kid', kid.fn + ' kept down half a piece of toast today. That’s something.');
      const j = (p.inj || []).find((x) => x[3] === 1 || x[3] === 3); if (j && H('inj', p.id) < 0.4) add('inj', 'My ' + j[0] + ' has been talking to me all day.'); else if (ST.tired(p) && H('tir', p.id) < 0.5) add('tired', two(['I could have gone to sleep standing up today.', 'I slept about three hours. Don’t ask me anything hard.'], 'tir'));
      (p.td || []).forEach((x) => { const o = x[4] >= 0 ? P(x[4]) : null; if (x[0] === 'dish' && o) add('td', 'Somebody remind me to take ' + o.fn + '’s dish back.'); else if (x[0] === 'lent' && o && ST.lentRow(ST.T, o.id, p.id)) { const r = ST.lentRow(ST.T, o.id, p.id); add('td', 'I still have ' + o.fn + '’s ' + ST.lentW(typeof r[2] === 'number' ? 'thing' : r[2], r[2]) + '. I’m taking it back.'); } else if (x[0] === 'gutter') add('td', 'I still have to get to those gutters.'); else if (x[0] === 'taxes') add('td', 'The taxes have to go in the mail. I know. I know.'); else if (x[0] === 'thanks') add('td', 'We have a stack of thank-you notes to write. We. Not me.'); else if (x[0] === 'furnace') add('td', 'Somebody has to look at that furnace before it gets cold.'); });
      const lt = h.pl >= 0 ? T.L[h.pl] : null; if (lt && lt.br && lt.br.length && h.own && ST.adults(h)[0] === p) { const n = ST.D.PARTS[lt.br[0][0]][0]; add('part', n === 'paint' ? 'The house needs paint. I say it every year.' : 'I looked at the ' + n + ' again. It hasn’t fixed itself.', lt.br[0][2]); }
    }
    { const a = ST.X.rtHas(p, 'dog'), d = ST.petsOf(h).find((y) => y.k === 'dog'); if (a && d && (a[1] >> dow) & 1 && a[2] < 18) add('dog', two([d.n + ' and I went the long way round the park.', d.n + ' met everybody at the park today. Twice.'], 'dog')); }
    { const c0 = ST.ymd(day), near = h.m.concat(p.kids, p.pa).map((i) => (i >= 0 ? P(i) : null)); for (let i = 0; i < near.length; i++) { const q = near[i]; if (!q || q === p || q.d || q.b > day - 300) continue; const b = ST.ymd(q.b), n = Math.round(ST.dnum(c0.y, b.m, Math.min(b.d, 28)) - day); if (n > 0 && n < 6) { add('bday', q.fn + '’s birthday is ' + (n === 1 ? 'tomorrow' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][(dow + n) % 7]) + '. Has anybody done anything about it?'); break; } } }
    { const w = WXSAY[ST.wxOn(day)]; if (w && hrs.some((x) => x !== h.pl)) add('wx', two(w, 'wx')); }
    // Somewhere they went that wasn't work or home.
    for (let i = 9; i < 18; i++) { const at = hrs[i], q = at >= 0 && at !== h.pl && !(p.job && p.job.pl === at) ? T.L[at] : null; if (q && !q.hh.length) { add('at', two((/^(diner|cafe|bar|library|park|alley|church\d?|bakery|pizza)$/.test(q.k) ? ['I sat a while at {p}. It was nice to sit.', 'If anybody was looking for me at {h}, I was at {p}.', 'I got to {p} around {h}. I stayed longer than I meant to.'] : []).concat(['I was over at {p} around {h}.', 'I got to {p} around {h}. It’s a different crowd at that hour.', 'I was at {p} by {h}. That was the big outing.']), 'at').replace('{p}', ST.plWord(q, day)).replace('{h}', (i === 12 ? 'noon' : ST.clock(i).replace(/ [AP]M/i, '')))); break; } }
    return L;
  };
  Z.supper = (T, h, day) => {
    day = day == null ? T.day : day; if (typeof h === 'number') h = T.H[h]; if (!h || h.gone || h.m.length < 2 || !(h.pl >= 0) || day > T.day) return { none: 1 };
    const C0 = cache(T), key = 'sup' + h.i + ':' + day, had = C0.get(key); if (had) return had;
    const P = (i) => T.P[i], H = (...k) => Z.h.apply(null, ['sup', h.i, day].concat(k)), pick = (L, k) => L[Math.floor(H(k) * L.length)], ageOf = (p) => (day - p.b) / 365.25, W = ST.W;
    const make = () => { const a = []; h.m.forEach((id) => { const p = P(id); if (!p || p.b > day || (p.arr != null && p.arr > day)) return; const d = Z.day(T, p, day), pl = d.hours[18]; a.push(id, d.acts && d.acts[18] === 'asleep' ? -3 : pl); }); return a; };
    const nums = day < T.day ? Z.keep('sup:' + h.i, day, make) : make(), lot = h.pl, seats = [], away = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const p = P(nums[i]), at = nums[i + 1]; if (!p) continue; if (at === lot || at === -1) { seats.push(p.id); continue; }
      const l = at >= 0 ? T.L[at] : null, work = p.job && l && p.job.pl === at;
      away.push({ id: p.id, warm: work || p.st === 'commute' ? 1 : 0, t: at === -3 ? 'in bed already' : work ? 'at work at ' + ST.plName(l, day) : p.out && day <= p.out[0] ? 'away' : l ? 'at ' + ST.plName(l, day) : p.st === 'commute' && at === -2 ? 'not home from work yet' : 'out' });
    }
    const out = { h: h, day: day, lot: lot, seats: seats, away: away, meal: '', mev: -1, chair: null, lines: [], quiet: [], thin: '', hol: '' }, dow = ST.ymd(day).dow, hol = ST.hol ? ST.hol(day) : null;
    C0.set(key, out);
    const at = seats.map(P), grown = at.filter((p) => ageOf(p) >= 18), teens = at.filter((p) => ageOf(p) >= 13 && ageOf(p) < 18), kids = at.filter((p) => ageOf(p) >= 5 && ageOf(p) < 13), evs = dayEvents(T, day);
    // What is on it: a dish somebody brought by, the lights off, a Sunday, a thin month, or nobody home to cook.
    for (let d = day; d > day - 3 && d >= 0 && out.mev < 0; d--) dayEvents(T, d).forEach((e) => { if (out.mev < 0 && (e.k === 'soup' || e.k === 'casserole') && h.m.indexOf(e.w[1]) >= 0 && P(e.w[0]) && !(e.d === day && e.h > 18)) { out.mev = e.i; out.meal = String(ST.D.SOUPS[e.x && e.x.d] || 'a casserole').replace(/^./, (c) => c.toUpperCase()) + ', from ' + ST.full(P(e.w[0])); } });
    // One of the family dishes about one night in three; who cooked it and who did the dishes (S21-A, D86, D87).
    const fd = !out.meal && !hol && h.sav >= 0 && dow !== 0 && h.dish && !(ST.lightsOut && ST.lightsOut(h, day)) && H('fd') < 0.34 ? h.dish.filter((r) => r[2] < ST.ymd(day).y) : []; if (fd.length) { const r = fd[Math.floor(H('fd2') * fd.length)]; out.meal = ST.dishName(r[0], r[1], h).replace(/^./, (c) => c.toUpperCase()); out.dish = r[0]; }
    if (!out.meal) out.meal = ST.lightsOut && ST.lightsOut(h, day) ? 'Cold sandwiches, by candlelight' : hol === 'thanks' ? 'Turkey again, cold, on white bread' : hol === 'xmas' ? 'Ham, and too much pie' : h.sav < 0 ? pick(POOR, 'm') : dow === 0 ? pick(SUNDAY, 'm') : grown.length && grown.every((p) => p.job) && H('late') < 0.6 ? pick(LATEM, 'm') : pick(MEAL, 'm');
    { const on = (k) => { const r = h.ch ? h.ch[k] : null, p = r && r[1] <= day ? P(r[0]) : null; return p && seats.indexOf(p.id) >= 0 ? p : null; }, c = on(0), d = on(1), cold = out.mev > 0 || /^(Cold|Sandwiches|Leftovers|Turkey again)/.test(out.meal); out.who = c && d && !cold ? (c === d ? c.fn + ' cooked it, and will do the dishes too.' : c.fn + ' cooked, so ' + d.fn + ' does the dishes.') : d && cold ? d.fn + ' does the dishes.' : ''; }
    if (hol === 'thanks' || hol === 'xmas') out.hol = hol;
    // A chair nobody sits in: somebody of this house who died within the year, or a son or daughter gone from it.
    for (let i = 0; i < T.P.length && !out.chair; i++) { const p = P(i); if (p.d && p.d <= day && day - p.d < 400 && p.hh0 === h.i && p.d - p.b > 1100) out.chair = { id: p.id, ev: p.dEv > 0 && T.ei[p.dEv] ? p.dEv : -1, t: 'Nobody sits in ' + p.fn + '’s chair.' }; }
    if (!out.chair) grown.forEach((g) => g.kids.forEach((i) => { const p = P(i); if (!out.chair && p && !p.d && p.aw && !p.jail && !p.off && p.aw <= day && day - p.aw < 330 && p.aw - p.b > 6200 && p.aw - p.b < 10000) out.chair = { id: p.id, ev: p.awEv > 0 && T.ei[p.awEv] ? p.awEv : -1, t: p.fn + '’s chair is pushed in. ' + ST.pro(p, 'He') + ' left in ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][ST.ymd(p.aw).m] + '.' }; }));
    const L = out.lines, used = {}, S = (p, q, t, ev, flat) => { if (t) L.push({ w: p.id, t: Z.say(p, t, { to: q, co: at.filter((x) => x !== p), pl: lot, seed: day * 7 + L.length, flat: flat, used: used, prev: L.length ? L[L.length - 1].t : '' }), ev: ev > 0 ? ev : -1 }); }, N = (t, ev) => L.push({ w: -1, t: adultW(t), ev: ev > 0 ? ev : -1 });
    if (seats.length > 1 && grown.length && /^Meatloaf|’s meatloaf/.test(out.meal) && H('again') < 0.5) N('Meatloaf again. Nobody said anything, which is how you know.');
    if (seats.length > 1 && grown.length) {
      const quietUn = {}; grown.forEach((p) => { (p.un || []).forEach((u) => { if (u[2] <= day && seats.indexOf(u[1]) >= 0) quietUn[p.id] = quietUn[p.id] || u; }); });
      const wk = dow > 0 && dow < 6, school = wk && !(ST.schoolOff && ST.schoolOff(day)) && !T.flags.schoolClosed, q0 = grown[Math.floor(H('q') * grown.length)];
      // Under one roof and not speaking.
      const cold = at.find((p) => p.ns !== null && p.ns[1] <= day && seats.indexOf(p.ns[0]) >= 0), coldQ = cold ? P(cold.ns[0]) : null, no = (a, b) => !!cold && ((a === cold && b === coldQ) || (a === coldQ && b === cold));
      if (cold) { const m = at.find((p) => p !== cold && p !== coldQ && ageOf(p) >= 5); N(m ? cold.fn + ' asked ' + m.fn + ' to ask ' + coldQ.fn + ' for the salt.' : cold.fn + ' and ' + coldQ.fn + ' are not speaking. The salt was reached for, not asked for.', T.ei[cold.ns[3]] ? cold.ns[3] : -1); }
      // The young ones first: they are asked, and it is nothing.
      const well = (p) => p.st === 'student' && !(day >= T.day - 1 && ST.abed(p, day)), yg = teens.find(well) || kids.find(well), theirs = yg ? evs.find((e) => e.w[0] === yg.id && e.h < 18 && !ST.hushed(e) && !ST.teenPreg(e) && !(e.x && e.x.s) && e.k !== 'moment') : null;
      if (yg && no(q0, yg) === false && (school || theirs)) {
        const l = ageOf(yg) >= 13 ? pick(theirs ? TEENQ.slice(1, 2) : TEENQ, 'tq') : pick(KIDQ, 'kq'); S(q0, yg, l[0], -1, true); S(yg, q0, l[1], -1, true);
        if (theirs && ageOf(yg) >= 13) N('It wasn’t nothing.', theirs.i);
      }
      // Each grown-up's own day: somebody they talked to, or a day's work.
      let told = 0; const B0 = ST.TKB, saidT = [];
      for (let i = 0; i < grown.length && told < 2; i++) {
        const p = grown[(i + Math.floor(H('first') * grown.length)) % grown.length], q = grown.find((x) => x !== p && !no(x, p)) || at.find((x) => x !== p && ageOf(x) >= 13); if (!q) continue;
        const u = quietUn[p.id];
        if (u && u[0] === 'laid' && wk) { S(q, p, 'How was work?', -1, true); S(p, q, pick(['Fine. Same as ever.', 'Long day.', 'Busy. You know how it is.'], 'lie'), -1, true); told++; continue; }
        const r = (T.tk || []).find((x) => x[0] === day && x[1] < 18 && x[2] >= 0 && x[2] !== lot && x[4] >= 0 && (x[3] === p.id || x[4] === p.id) && seats.indexOf(x[3] === p.id ? x[4] : x[3]) < 0 && !(x[7] & B0.priv) && (x[5] === 'news' || x[5] === 'event' || x[5] === 'issue' || x[5] === 'ask' || x[5] === 'weather' || x[5] === 'place') && T.L[x[2]]);
        const o = r ? P(r[3] === p.id ? r[4] : r[3]) : null, ab = r ? Z.tkAbout(T, r) : '';
        if (o && ageOf(o) >= 16 && !/kept their voices|something private/.test(ab)) {
          const same = p.job && p.job.pl === r[2] && o.job && o.job.pl === r[2], big = r[5] === 'news' || r[5] === 'event' || r[5] === 'issue', he = ST.pro(o, 'he');
          S(p, q, (same ? 'I had a word with ' + o.fn + ' at work. ' : pick(['I ran into ' + ST.full(o) + ' at ', 'I saw ' + ST.full(o) + ' at '], 'ran' + p.id) + ST.plWord(T.L[r[2]], day) + '. ') + (big ? pick(['All ' + he + ' talked about was ' + ab + '.', ST.pro(o, 'He') + ' wanted to talk about ' + ab + '.', 'We got onto ' + ab + '.'], 'abt' + p.id) : r[5] === 'ask' ? (r[3] === o.id ? ST.pro(o, 'He') + ' wanted to know ' + ab.replace(new RegExp('\\b' + p.fn + '\\b'), 'I') + '.' : 'I asked ' + ab.replace(new RegExp('\\b' + o.fn + '\\b'), he) + '.') : pick(['We stood there and talked about ' + ab + '.', 'We talked about ' + ab + '. Mostly ' + he + ' did.', 'It was ' + ab + ' for ten minutes.'], 'abt' + p.id)).replace('how I is ', 'how I’m '), r[5] === 'event' && T.ei[r[8]] ? r[8] : -1); told++; continue;
        }
        const d = Z.day(T, p, day), wkd = p.job && d.hours.slice(6, 18).some((x) => x === p.job.pl), own = ownDay(T, p, day, h, seats, H, wkd, d.hours).filter((x) => saidT.indexOf(x[0]) < 0);
        if (own.length && H('real', p.id) < 0.93) { const x = pick(own, 'mine' + p.id); saidT.push(x[0]); S(p, q, x[1], x[2]); told++; continue; }
        const li = wkd ? (p.job.pl === T.millId ? MILLL : WORKL) : p.st === 'home' ? HOMEL : p.st === 'retired' ? OLDL : null;
        const lf = li ? li.filter((x) => saidT.indexOf(x) < 0) : []; if (lf.length && H('own', p.id) < 0.75) { const x = pick(lf, 'own' + p.id); saidT.push(x); S(p, q, x, -1); told++; }
      }
      // The news, between two of them; in some houses not in front of the children.
      const nw = evs.filter((e) => e.h < 18).concat(dayEvents(T, day - 1)).filter((e) => e.m >= 2 && e.k !== 'moment' && !ST.hushed(e) && ST.printable(e) && !ST.teenPreg(e) && !(e.x && e.x.s)).map((e) => [newsPts(T, e, at, h) + H('nw', e.i) * 2.5, e]).filter((x) => x[0] > 4).sort((a, b) => b[0] - a[0] || a[1].i - b[1].i).map((x) => x[1])[0], tk = at.filter((p) => ageOf(p) >= 16);
      const a = tk[Math.floor(H('na') * tk.length)], b = a ? tk.find((p) => p !== a && !no(p, a)) : null, small = kids[Math.floor(H('kx') * kids.length)], dogH = ST.petsOf(h).find((y) => y.k === 'dog'), kidS = () => { const bf = small.ch && P(small.ch.bf), M = KIDX.filter((x) => dogH || !/\{dog\}/.test(x)); if (bf && ST.here(bf) && school && H('bf') < 0.45) return pick(['I sat with ' + bf.fn + ' at lunch.', 'Can ' + bf.fn + ' come over Saturday?', bf.fn + ' gets to stay up till nine.'], 'bfw'); return pick(M, 'kid').replace('{dog}', dogH ? dogH.n : ''); };
      if (nw && a && b) {
        const t = Z.evTalk(T, nw, a, b, (arr, k) => arr[Math.floor(H('ev', k) * arr.length)], day), rule = kids.length + teens.length && toneOf(nw) < 0 && t.L.length && t.L[0][0] === a && nw.w.indexOf(a.id) < 0 && nw.w.indexOf(b.id) < 0 ? grown.find((p) => p !== a && ageOf(p) >= 35 && p.t[ST.D.TR.trad] > 65 && !no(p, a)) : null;
        if (rule) { S(a, b, t.L[0][1], nw.i, t.flat); S(rule, a, 'Not at the table.', -1, true); }
        else t.L.slice(0, 3).forEach((x, i) => { S(x[0], x[0] === a ? b : a, x[1], i ? -1 : nw.i, t.flat); if (!i && small && H('cut') < 0.5) S(small, a, kidS(), -1, true); });
      } else if (small && L.length) S(small, q0, kidS(), -1, true);
      if (!L.length) N(pick(CHEW, 'chew'));
      // What is not said across it. Only the player knows.
      if (W && W.UNTOLD) grown.forEach((p) => { const u = quietUn[p.id]; if (!u) return; out.quiet.push({ id: p.id, ev: T.ei[u[4]] ? u[4] : -1, t: adultW(pick([p.fn + ' passed ' + P(u[1]).fn + ' the potatoes and didn’t tell ' + ST.pro(P(u[1]), 'him') + ' ', p.fn + ' nearly told ' + P(u[1]).fn + ' ', p.fn + ' still hasn’t told ' + P(u[1]).fn + ' '], 'un' + p.id) + W.UNTOLD[u[0]](p) + '.') }); });
    } else if (seats.length === 1 && ageOf(at[0]) >= 10) N('Just ' + at[0].fn + ' tonight. ' + (ageOf(at[0]) < 18 ? ST.pro(at[0], 'He') + ' ate in front of the television.' : pick([ST.pro(at[0], 'He') + ' ate standing at the counter.', 'One plate, one fork, and the radio.'], 'one')).replace('television', ST.year(day) < 1955 ? 'radio' : 'television'));
    else if (!seats.length) N('Nobody sat down to supper here.');
    else N(at.some((p) => ageOf(p) >= 10) ? at.slice().sort((x, y) => x.b - y.b)[0].fn + ' had charge of the table. The grown-ups weren’t home yet.' : 'The grown-ups weren’t home yet. Somebody from next door sat with them.');
    if (h.sup && day - h.sup[0] > 90 && P(h.sup[1]) && P(h.sup[2])) out.thin = P(h.sup[1]).fn + ' and ' + P(h.sup[2]).fn + ' are hardly ever both home for supper. It’s been that way since ' + ST.year(h.sup[0]) + '.';
    return out;
  };
  // Nobody at the table whom the day strip, the Map or the errands put somewhere else at six; only people at the table speak;
  // and what isn't said is about somebody sitting there.
  Z.CHECK.supper = (T, o) => {
    if (!o || o.none) return null; const nm = 'supper at the ' + ST.plural(ST.hhName(o.h)) + '’'; if (new Set(o.seats).size !== o.seats.length) return nm + ' seats somebody twice';
    for (const id of o.seats) {
      const p = T.P[id]; if (!p || (p.d && p.d <= o.day)) return nm + ' seats somebody who is gone'; if (o.away.some((x) => x.id === id)) return nm + ' has ' + p.fn + ' in two places';
      if (o.day !== T.day || o.h.m.indexOf(id) < 0) continue; const d = Z.day(T, p, o.day).hours[18]; if (d !== o.lot && d !== -1) return nm + ' seats ' + ST.full(p) + ', who is at ' + d + ' at six';
      if ((Z.errands(T, o.day).by[id] || []).some((x) => x[1] === 18)) return nm + ' seats ' + ST.full(p) + ', who is on an errand at six';
    }
    if (!o.meal) return nm + ' has nothing on the table'; if (o.chair && o.seats.indexOf(o.chair.id) >= 0) return nm + ' has somebody in the empty chair';
    for (const l of o.lines) if ((l.w >= 0 && o.seats.indexOf(l.w) < 0) || !l.t || /undefined|NaN|null|\{|  /.test(l.t)) return nm + ' reads “' + l.t + '”';
    for (const x of o.quiet) if (o.seats.indexOf(x.id) < 0 || /undefined|null/.test(x.t)) return nm + ' keeps quiet about “' + x.t + '”';
    return null;
  };
  Z.LIST.push(['supper', (T, s, day) => { const h = (s.kind || 'p') === 'p' ? T.H[T.P[s.id].hh] : T.L[s.id].hh && T.L[s.id].hh.length ? T.H[T.L[s.id].hh[0]] : null; return h ? Z.supper(T, h, day) : { none: 1 }; }]);
  // ---------- the kitchen-table month (S20-B, D90) ----------
  // Z.month(T, h, day): what this month's money goes to, line by line, as X.hhMoney decides it: { m, inc, lines: [[k, words, dollars]],
  // total, left, short: a short month of the last two months, bill: a bill nobody planned for this month }. The living costs the
  // town counts as one sum are shared out here; every other line is the town's own. The lines add up to the month to the dollar.
  Z.month = (T, h, day) => {
    if (!h || h.gone || !h.m.length) return { none: 1 };
    const mo = ST.X.hhMoney(h, day), c = ST.ymd(day), P = (i) => T.P[i], kids = h.m.filter((i) => { const a = (day - P(i).b) / 365.25; return a >= 4 && a < 18; }).length, pl = h.pl >= 0 ? T.L[h.pl] : null, H = (k) => Z.h('month', h.i, c.y * 12 + c.m, k);
    const total = Math.round(mo.out + mo.heat + mo.fuel + mo.med + mo.bank + mo.spend), live = mo.out - mo.hs - mo.drinkers * 160 - mo.pl - mo.lv + mo.jr, L = [], add = (k, w, n) => { n = Math.round(n); if (n > 0) L.push([k, w, n]); };
    add('house', mo.rent || !h.own ? 'Rent' : h.mort > 0 ? 'The mortgage, insurance and taxes' : 'Insurance and taxes on the house', mo.hs);
    const shoes = c.m === 7 && kids ? 0.08 + 0.02 * Math.min(4, kids) : 0, tr = h.truck ? 0.11 + H('truck') * 0.05 : 0;
    // (Lighter while the garden comes in, and while there are jars to open: S21-B, D94.)
    add('food', mo.jn ? 'Groceries, with ' + (mo.jn === 1 ? 'a jar' : mo.jn + ' jars') + ' off the shelf' : mo.jr ? 'Groceries, with the garden coming in' : 'Groceries', live * (0.44 + H('food') * 0.05 - shoes / 2) - mo.jr); add('lights', 'Lights, water' + (c.y >= 1960 ? ' and the phone' : ''), live * (0.14 + (c.m === 6 || c.m === 7 ? 0.03 : 0)));
    if (tr) add('truck', (ST.isCar(ST.veh(h)) ? 'The car' : 'The truck') + (H('tr') < 0.25 ? ': insurance and a tire' : H('tr') < 0.5 ? ': insurance and an oil change' : ': insurance'), live * tr);
    if (shoes) add('shoes', kids > 1 ? 'Shoes and school clothes for the kids' : 'Shoes and school clothes', live * shoes);
    add('heat', pl && pl.k === 'home' ? 'Heat' + (c.m === 0 || c.m === 1 ? ', in the cold' : '') : 'Heat', mo.heat); add('fuel', 'Gas for the drive to work', mo.fuel); add('med', 'Doctor and hospital bills', mo.med + mo.pl); add('drink', 'Beer and whiskey', mo.drinkers * 160); add('levy', 'The town levy', mo.lv); add('bank', 'Other bank loans', mo.bank);
    add('pocket', 'Pocket money', mo.pk); // (The rest of what they spend, in plain lines: S20-S21 review. What is too small for a line goes in with the soap.)
    const el = mo.spend - mo.pk, ml = kids ? 0.2 : 0; if (el > 60) { const a = 0.2 + H('cl') * 0.08, b = 0.24 + H('out') * 0.12; add('kids', kids > 1 ? 'The kids: school lunches, a birthday, ' + (H('kd') < 0.5 ? 'a field trip' : 'new sneakers') : 'School lunches and a birthday present', el * ml); add('clothes', H('cw') < 0.5 ? 'Clothes and the cleaners' : 'Clothes', el * a); add('out', c.y < 1955 ? 'Supper out and the picture show' : H('ow') < 0.5 ? 'Eating out' : 'Eating out, twice', el * b); add('home', H('hw') < 0.33 ? 'Around the house: light bulbs, paint' : H('hw') < 0.66 ? 'Around the house: a new lamp' : 'Around the house', el * (0.9 - ml - a - b)); L.forEach((r) => { if (r[2] > 180 && r[0] === 'home') r[1] = 'Furniture, and fixing up the house'; if (r[2] > 250 && r[0] === 'kids') r[1] = 'The kids: lunches, lessons, shoes, a birthday'; }); }
    let s = 0; L.forEach((r) => { s += r[2]; }); const rest = total - s; if (rest > 0) L.push(['odds', 'Soap, stamps, haircuts and the rest', rest]); else if (rest < 0) { const r = L.find((x) => x[0] === 'food') || L[0]; r[2] += rest; }
    const o = { h: h.i, day: day, m: c.m, inc: Math.round(mo.inc), lines: L, total: total, left: Math.round(mo.inc) - total, short: 0, bill: 0 };
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 62; i--) { const e = T.E[i]; if (e.d > day) continue; if (e.k === 'shortmonth' && !o.short && h.m.indexOf(e.w[0]) >= 0) o.short = e.i; if (e.k === 'bill' && !o.bill && e.d > day - 31 && h.m.indexOf(e.w[0]) >= 0) o.bill = e.i; }
    return o;
  };
  Z.CHECK.month = (T, o) => {
    if (!o || o.none) return null; const h = T.H[o.h], mo = ST.X.hhMoney(h, o.day), want = Math.round(mo.out + mo.heat + mo.fuel + mo.med + mo.bank + mo.spend), s = o.lines.reduce((a, r) => a + r[2], 0), nm = 'the month at the ' + ST.plural(ST.hhName(h)) + '’';
    if (s !== want) return nm + ' adds up to ' + s + ', not ' + want; if (o.inc !== Math.round(mo.inc) || o.left !== o.inc - s) return nm + ' leaves the wrong sum'; const b = o.lines.find((r) => !(r[2] > 0) || !r[1]); if (b) return nm + ' has a line “' + b.join() + '”';
    return h.sm > o.day - 62 && h.sm <= o.day && !o.short && T.E.some((e) => e.k === 'shortmonth' && e.d === h.sm && h.m.indexOf(e.w[0]) >= 0) ? nm + ' says nothing of the short month' : null;
  };
  Z.LIST.push(['month', (T, s, day) => { const h = (s.kind || 'p') === 'p' ? T.H[T.P[s.id].hh] : T.L[s.id].hh && T.L[s.id].hh.length ? T.H[T.L[s.id].hh[0]] : null; return Z.month(T, h, day); }]);
  // ---------- the paper trail (S20-C, D91) ----------
  // Z.papers(T, e): the piece of paper an event left behind: { k, eye, title, name, lines, omit: the events it leaves out, mark:
  // whether it left anything out, what }. A paper leaves out only what is a secret (x.s) or a shame (D.SHAME0's kinds and the
  // rest of SHAMEK): the player sees "Only you know: not how it was" and what is missing. Nothing for anybody under 18.
  const SHAMEK = { chorefight: 1, affair: 1, caughtaffair: 1, dui: 1, charged: 1, convicted: 1, jailed: 1, fight: 1, laidoff: 1, fired: 1, divorce: 1, separated: 1, evicted: 1, foreclosed: 1, shortmonth: 1, pawned: 1, lostthing: 1, soldtruck: 1, drinking: 1, relapse: 1, binge: 1, broke: 1, tight: 1, loandenied: 1, askedmoney: 1, tabcalled: 1, caughtdrawer: 1, grounded: 1, ranoff: 1, leftschool: 1, onblocks: 1, low: 1, brokedown: 1 };
  const shameful = (e) => !!e && (!!(e.x && e.x.s) || !!SHAMEK[e.k]) && !ST.teenPreg(e);
  const grown = (T, i, d) => { const p = T.P[i]; return p && d - p.b >= 6574; }, fulls = (L) => ST.list(L.map((p) => ST.full(p)));
  // What was going on with these people between two days that no paper says.
  const leftOut = (T, ids, from, to, only) => { const o = []; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from; i--) { const e = T.E[i]; if (e.d <= to && shameful(e) && (!only || only[e.k]) && (ids.indexOf(e.w[0]) >= 0 || ((e.k === 'divorce' || e.k === 'separated' || e.k === 'affair' || e.k === 'fight') && ids.indexOf(e.w[1]) >= 0)) && grown(T, e.w[0], e.d)) o.push(e.i); } return o; };
  const clock12 = (h) => (h === 12 ? 'noon' : numS(h > 12 ? h - 12 : h || 12) + (h < 12 ? ' in the morning' : h < 17 ? ' in the afternoon' : ' in the evening'));
  const numS = (n) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
  const DEADSH = { affair: 1, dui: 1, jailed: 1, convicted: 1, drinking: 1, relapse: 1, divorce: 1, foreclosed: 1, evicted: 1 };
  const PAPER = {
    wedding: (T, e, a, b) => {
      const l = e.p >= 0 ? T.L[e.p] : null, br = [a, b].map((p) => p.pa.map((i) => T.P[i]).filter((q) => q && (!q.d || q.d > e.d)))[a.sex === 'f' ? 0 : 1], kid = a.sex === 'f' ? a : b, ot = kid === a ? b : a, nm = (p) => p.fn + ' ' + ST.lnAt(p, e.i) + ST.sfx(p); /* (the names they had before the wedding) */
      return { eye: 'An invitation, ' + ST.year(e.d), title: 'Come to the wedding', name: 'the invitation', lines: [(br.length ? fulls(br) + ' would like you to come and see ' + (br.length > 1 ? 'their' : ST.pro(br[0], 'his')) + ' ' + (kid.sex === 'f' ? 'daughter' : 'son') + ' ' + kid.fn + ' marry ' + nm(ot).replace(/\.$/, '') + '.' : nm(a) + ' and ' + nm(b) + ' are getting married, and would like you there.'), ST.dateStr(e.d) + ', at ' + clock12(e.h) + (l ? ', at ' + ST.plName(l, e.d).replace(/^The /, 'the ') : '') + '.', 'Supper after. Bring the children.'], omit: leftOut(T, [a.id, b.id], e.d - 700, e.d, { affair: 1, jailed: 1, dui: 1, separated: 1, divorce: 1 }), what: 'What nobody wrote on the invitation:' };
    },
    birth: (T, e, a) => { const pr = e.w.slice(1).map((i) => T.P[i]); return { eye: 'A birth announcement, ' + ST.year(e.d), title: 'It’s a ' + (a.sex === 'f' ? 'girl' : 'boy'), name: 'the announcement', lines: [ST.full(a) + ', born ' + ST.dateStr(e.d) + '.', 'Proud parent' + (pr.length > 1 ? 's' : '') + ': ' + ST.list(pr.map((p) => p.fn)) + '.', 'Mother and baby are doing fine.'], omit: leftOut(T, pr.map((p) => p.id), e.d - 300, e.d, { affair: 1, separated: 1 }), what: 'What the card doesn’t say:' }; },
    funeral: (T, e, a) => {
      const sv = [], sp = a.wid0 == null && a.sp >= 0 ? T.P[a.sp] : null, kids = a.kids.map((i) => T.P[i]).filter((q) => q && (!q.d || q.d > e.d)); if (sp && (!sp.d || sp.d > e.d)) sv.push(ST.full(sp)); kids.slice(0, 6).forEach((q) => sv.push(ST.full(q)));
      const l = e.p >= 0 ? T.L[e.p] : null; return { eye: 'A funeral card, ' + ST.year(e.d), title: 'In loving memory', name: 'the funeral card', lines: [ST.full(a) + ', ' + ST.year(a.b) + ' to ' + ST.year(a.d) + '.', ST.dateStr(e.d) + ', at ' + clock12(e.h) + (l ? ', at ' + ST.plName(l, e.d).replace(/^The /, 'the ') : ', at the cemetery') + '.', a.t[ST.D.TR.kind] > 60 ? 'Never sent anybody away hungry.' : a.t[ST.D.TR.wit] > 60 ? 'The first to laugh and the last to leave.' : 'A good neighbor and a hard worker.'].concat(sv.length ? ['Leaves behind ' + ST.list(sv).replace(/\.$/, '') + '.'] : []), omit: leftOut(T, [a.id], a.b, e.d, DEADSH), what: 'What the card leaves out:' };
    },
    will: (T, e, a, b) => { const cut = e.x.cut ? e.w.slice(2).map((i) => T.P[i]) : [], rest = a.kids.map((i) => T.P[i]).filter((k) => k && k !== b && cut.indexOf(k) < 0 && (!k.d || k.d > e.d)); return { eye: 'Last will and testament', title: 'The will of ' + ST.full(a), name: 'the will', lines: ['I, ' + ST.full(a) + ' of ' + T.name + ', say what follows in my right mind.', 'To ' + b.fn + ' I leave ' + (e.x.house ? 'the house and ' : '') + 'most of what there is.'].concat(rest.length ? ['What remains goes to ' + ST.list(rest.map((k) => k.fn)) + ', to share.'] : [], cut.length ? ['To ' + ST.list(cut.map((k) => k.fn)) + ' I leave nothing, and ' + (cut.length > 1 ? 'they know' : ST.pro(cut[0], 'he') + ' knows') + ' why.'] : []), omit: [], what: '' }; },
    evicted: (T, e, a, b) => ({ eye: 'A notice on the door, ' + ST.year(e.d), title: 'Notice to leave', name: 'the notice', lines: ['To ' + ST.full(a) + ' and everybody living at the house on ' + (e.x.st || (e.p >= 0 ? T.L[e.p].st : 'this street')) + '.', 'The rent has not been paid. You have been asked more than once.', 'The house is to be empty, with the keys in the door, by the end of the week.', 'Signed, ' + ST.fullS(b) + ' ' + ST.dateStr(e.d) + '.'], omit: [], what: '' }),
    // (For a tenant it is the landlord who writes, or the office at the apartments, and nobody thanks anybody.)
    foreclosed: (T, e, a) => (!e.x.own ? { eye: 'A notice under the door, ' + ST.year(e.d), title: 'Notice to leave', name: 'the notice', lines: ['To ' + ST.full(a) + '.', 'The rent has not been paid. As of ' + ST.dateStr(e.d) + ' the ' + (e.p >= 0 && T.L[e.p].k !== 'home' ? 'apartment' : 'place') + ' is no longer yours.', 'Leave the keys in the door.', e.p >= 0 && T.L[e.p].k !== 'home' ? 'Signed, the office, ' + ST.plName(T.L[e.p], e.d) + '.' : 'Signed, your landlord.'], omit: [], what: '' } : { eye: 'A letter from the bank, ' + ST.year(e.d), title: 'Notice of foreclosure', name: 'the letter', lines: ['To ' + ST.full(a) + '.', 'The payments on the house have not been made. As of ' + ST.dateStr(e.d) + ' the house belongs to the bank.', 'We thank you for your business.'], omit: [], what: '' }),
    laidoff: (T, e, a) => ({ eye: 'A letter with the last check, ' + ST.year(e.d), title: 'Your last day', name: 'the letter', lines: ['Dear ' + a.fn + ',', e.x.k === 'closed' ? 'We closed the doors for good on ' + ST.dateStr(e.d) + ', and there is no work here for anybody now.' : 'As of ' + ST.dateStr(e.d) + ' there is no more work for you here. This is not about anything you did.', (e.x.yrs >= 2 ? 'Thank you for ' + e.x.yrs + ' years. ' : '') + 'Your last check is in this envelope.'].concat(e.p >= 0 ? [ST.pnEv(e, T).replace(/^./, (c) => c.toUpperCase()) + '.'] : []), omit: [], what: '' }),
    pawned: (T, e, a) => ({ eye: 'A pawn ticket, ' + ST.year(e.d), title: 'Ticket ' + (1000 + Math.floor(Z.h('ticket', e.d, a.id) * 9000)), name: 'the ticket', lines: ['One ' + ST.D.THING[e.x.tk][1] + '. Loaned on it: ' + ST.cash(e.x.n, e.d) + '.', 'Hold until ' + ST.dateStr(e.x.due) + '. After that it goes in the window.', 'Milford. No names given out.'], omit: [], what: '' })
  };
  // The police blotter, a line in the Ledger with the name left off.
  const BLOT = { dui: () => 'was stopped on the way home and taken in for drunk driving', fight: () => 'and another were told to go home after a fight', burglary: 0, robbery: 0, charged: () => 'was charged after a long look by the police', jailed: () => 'was taken to the county jail' };
  const blotter = (T, e, a) => { const yr = Math.floor((e.d - a.b) / 365.25); return { eye: 'The Ledger, ' + ST.dateStr(e.d), title: 'Police blotter', name: 'the blotter', lines: [e.k === 'robbery' ? 'A shop' + (e.p >= 0 ? ' on ' + T.L[e.p].st : '') + ' was held up at closing time. Nobody was hurt. Anybody who saw something is asked to call.' : e.k === 'burglary' ? 'A home' + (e.p >= 0 ? ' on ' + T.L[e.p].st : '') + ' was broken into overnight. Anybody who saw something is asked to call.' : 'A ' + (a.sex === 'f' ? 'woman' : 'man') + ' of ' + yr + ' ' + BLOT[e.k](e) + '.', e.k === 'robbery' ? 'Don’t close alone, the police say.' : e.k === 'burglary' ? 'Lock your doors, the police say.' : 'The blotter never gives a name. It doesn’t have to.'], omit: [], what: 'What the line leaves out:' }; };
  Z.papers = (T, e) => {
    if (!e || (!PAPER[e.k] && BLOT[e.k] == null)) return { none: 1 };
    const w = (e.w || []).map((i) => T.P[i]), kid = (p) => e.d - p.b < 6574; if (!w[0] || w.some((p) => !p) || (e.k === 'birth' ? w.slice(1).some(kid) : e.k === 'will' ? kid(w[0]) : w.some(kid)) || ST.teenPreg(e) || (w[1] == null && (e.k === 'wedding' || e.k === 'birth' || e.k === 'will' || e.k === 'evicted'))) return { none: 1 };
    const o = (PAPER[e.k] || blotter)(T, e, w[0], w[1]);
    // The drink behind it, when nobody said so.
    if (!PAPER[e.k]) o.omit = (e.c || []).filter((i) => T.ei[i] && T.ei[i].w[0] === e.w[0] && shameful(T.ei[i]) && grown(T, e.w[0], T.ei[i].d));
    o.omit = o.omit.filter((i) => i !== e.i); o.k = e.k; o.ev = e.i; o.mark = o.omit.length > 0; o.lines = o.lines.map(adultW); return o;
  };
  // Z.xmas(T, h, y): the letter a household sent at Christmas of year y: what happened to the ones who live there, told by the one
  // most set in the old ways. It leaves out what is a secret or a shame, and sometimes puts it another way.
  const LET = {
    birth: (e, n) => 'We have a baby! ' + n(0) + ' came on ' + ST.dateStr(e.d).split(',')[0] + ', and the house has not been quiet since.', wedding: (e, n) => n(0) + ' and ' + n(1) + ' got married, and everybody danced.', graduated: (e, n, w) => ST.list(w.map((p) => p.fn)) + ' finished high school. We cried, and we’re not sorry.', promoted: (e, n) => n(0) + ' got a better job, and earned it.', retired: (e, n) => n(0) + ' retired, and is already underfoot.',
    boughthome: () => 'We bought a house. It needs paint, and so do we.', builthome: () => 'We built a house, and we’re still finding nails.', firstcar: (e, n) => n(0) + ' has a car now. Pray for the mailboxes.', handmedown: (e, n) => n(0) + ' drives the old ' + ST.truckMk(e.x.mk, e.x.y) + ' now. It still runs, so far.', engaged: (e, n) => n(0) + ' and ' + n(1) + ' are engaged. More on that next year.',
    champion: (e, n) => n(0) + ' won at the fair, and the ribbon is on the wall.', fairqueen: (e, n) => n(0) + ' was fair queen this year.', death: (e, n) => 'We lost ' + n(0) + ' this year. The table is too big without ' + ST.pro(ST.P(e.w[0]), 'him') + '.', hurt: (e, n) => n(0) + ' got hurt this year, and is on the mend.', replaced: (e, n) => n(0) + ' has a new joint and is better at stairs than before.', soberyears: (e, n) => n(0) + ' had a good year. We’re proud.', enlisted: (e, n) => n(0) + ' went into the service. Write to ' + ST.pro(ST.P(e.w[0]), 'him') + ' if you can.', opened: (e, n) => n(0) + ' opened a shop. Come buy something.',
    bday: (e, n) => (e.x.n >= 30 ? n(0) + ' turned ' + e.x.n + ', and ' + (e.x.k > 9 ? 'the kitchen was full' : 'there was cake left over') + '.' : ''), pet: (e, n) => (e.x.k === 'got' ? 'We have a new ' + e.x.a + ' called ' + e.x.n + '. ' + (e.x.a === 'cat' ? 'The good chair is gone.' : 'The good shoes are gone.') : ''), putdown: (e) => (e.x.n ? 'We said goodbye to ' + e.x.n + '. The house is quieter.' : ''), license: (e, n) => n(0) + ' has a license. You’ve been warned.', college: (e, n) => n(0) + ' went off to college. The phone rings when the money runs out.',
    learneddish: (e, n) => n(0) + ' finally got ' + n(1) + '’s ' + ST.D.DISHES[e.x.d][0] + ' right, and we ate it for three days.', movedout: (e, n) => n(0) + ' moved out this year. We set the table for one too many for a week.', letter: (e, n) => 'We heard from ' + n(0) + ', which made the whole month.', awaybaby: (e, n) => n(0) + ' has a baby, a long way off. We have worn out the pictures.', awaywed: (e, n) => n(0) + ' got married, far from here.', wedanniv: (e, n) => n(0) + ' and ' + n(1) + ' had an anniversary, and went out for supper.', buck: (e, n) => n(0) + ' got a good buck. You’ll hear about it if you visit.', vfdjoin: (e, n) => n(0) + ' joined the fire department.', scholarship: (e, n) => n(0) + ' won a scholarship. We always said so.', quitsmoking: (e, n) => n(0) + ' quit smoking. Send candy.', firstcheck: (e, n) => n(0) + ' has a first job, and is rich for the moment.'
  };
  const KIDS = { birth: 1, wedding: 1, engaged: 1, college: 1, movedout: 1, letter: 1, awaybaby: 1, awaywed: 1, enlisted: 1, graduated: 1 }; // (a child who lives somewhere else counts for these)
  // The same news from somebody who lives alone and is writing about themselves. (null: leave it out.)
  const LETME = {
    retired: () => 'I retired, and I’m already underfoot in my own kitchen.', promoted: () => 'I got a better job, and I think I earned it.', boughthome: () => 'I bought a house. It needs paint, and so do I.', builthome: () => 'I built a house, and I’m still finding nails.', firstcar: () => 'I have a car now. Pray for the mailboxes.', handmedown: (e) => 'I drive an old ' + ST.truckMk(e.x.mk, e.x.y) + ' now. It still runs, so far.', graduated: () => 'I finished high school.', champion: () => 'I won at the fair, and the ribbon is on the wall.', fairqueen: null,
    hurt: () => 'I got hurt this year, and I’m on the mend.', replaced: () => 'I have a new joint, and I’m better at stairs than before.', soberyears: () => 'I had a good year, one day at a time.', enlisted: null, opened: () => 'I opened a shop. Come buy something.', bday: (e) => (e.x.n >= 30 ? 'I turned ' + e.x.n + ', and there was cake left over.' : ''), pet: (e) => (e.x.k === 'got' ? 'I have a new ' + e.x.a + ' called ' + e.x.n + '. ' + (e.x.a === 'cat' ? 'The good chair is gone.' : 'My good shoes are gone.') : ''), putdown: (e) => (e.x.n ? 'I said goodbye to ' + e.x.n + '. The house is quieter.' : ''), license: () => 'I have a license. You’ve been warned.',
    learneddish: (e, n) => 'I finally got ' + n(1) + '’s ' + ST.D.DISHES[e.x.d][0] + ' right, and ate it for three days.', movedout: () => 'I have a place of my own now. I own four forks.', letter: null, buck: () => 'I got a good buck. You’ll hear about it if you visit.', vfdjoin: () => 'I joined the fire department.', scholarship: () => 'I won a scholarship.', quitsmoking: () => 'I quit smoking. Send candy.', firstcheck: () => 'I have a first job, and I’m rich for the moment.', birth: null, college: null, wedding: null, engaged: (e, n, w, me) => 'I’m engaged, to ' + n(e.w[0] === me.id ? 1 : 0) + '. More on that next year.', wedanniv: null
  };
  const ALONE = [[/^We bought/, 'I bought'], [/\bWe have\b/g, 'I have'], [/\bwe have\b/g, 'I have'], [/\bWe’re\b/g, 'I’m'], [/\bwe’re\b/g, 'I’m'], [/\bWe\b/g, 'I'], [/\bwe\b/g, 'I'], [/\bus\b/g, 'me'], [/\bour\b/g, 'my']]; // (the rest, a child's news from somebody alone)
  const QUIETY = { we: ['It was a quiet year here, and we have no complaints.', 'Nothing much to report, which is how we like it.', 'Another year, and everybody still fits at the table.', 'We are all well, and the roof held.', 'The days go by. The dishes get done, and that is about the size of it.', 'No news is good news, and we have a lot of good news.', 'Everybody is a year older and nobody is much wiser.', 'We thought of you all, and meant to write sooner.'],
    me: ['It was a quiet year here, and I have no complaints.', 'Nothing much to report, which is how I like it.', 'Another year, and the porch light still works.', 'I’m well, and the roof held.', 'The days go by. I get up, I put the coffee on, and that is about the size of it.', 'I kept busy, though I couldn’t tell you with what.', 'I thought of you all, and meant to write sooner.', 'I’m a year older and not much wiser.'] };
  const LAID = { they: ['{n} has been home more this year, and the garage has never looked so good.', '{n} has had some time off, and we have all been put to work.', 'The mornings are slower around here, with {n} home. The gutters are clean.', '{n} is looking for something new, and will hear any ideas.'], me: ['I’ve been home more this year, and the garage has never looked so good.', 'I’ve had some time off. More than I asked for.', 'The mornings are slower around here. The gutters are clean.', 'I’m looking for something new, and will hear any ideas.'] };
  const FIRED = { they: ['{n} is between things, and getting a lot done around the house.', '{n} is trying something different. More when we know what.', '{n} is taking a little time to think.'], me: ['I’m between things, and getting a lot done around the house.', 'I’m trying something different. More when I know what.', 'I’m taking a little time to think.'] };
  const NEWCAR = ['New to {us}, anyway.', 'It has some miles on it, and so {have}.', 'It starts every time, so far.'], NEWNEW = ['Brand new, and nobody is allowed to eat in it.', 'The first new one {we} ever bought. It still smells like the lot.', 'New. {We} have been washing it every Sunday.'];
  const putW = (L) => (n, me, r) => { const a = L[me ? 'me' : 'they']; return a[Math.floor(r * a.length)].replace('{n}', n); };
  const PUT = { laidoff: putW(LAID), fired: putW(FIRED), soldtruck: () => 'We’re walking more, and it does us good.', ranoff: () => 'The kids are growing up fast.', foreclosed: () => 'We moved to a smaller place. Less to dust.', evicted: () => 'We moved this year. It was time for a change.', onblocks: () => 'The truck is resting out back.' };
  Z.xmas = (T, h, y) => {
    if (!h || h.gone || !h.m.length || !y) return { none: 1 };
    const to = Math.min(ST.dnum(y, 11, 10), T.day), from = ST.dnum(y, 0, 1), M = h.m.map((i) => T.P[i]), ad = M.filter((p) => T.day - p.b >= 6574 && !p.jail && !p.aw); if (!ad.length || to < from || T.day < ST.dnum(y, 11, 10)) return { none: 1 };
    const w = ad.slice().sort((a, b) => b.t[ST.D.TR.trad] - a.t[ST.D.TR.trad] || a.id - b.id)[0], n = [], omit = [], put = [], seen = {}, ch = ST.firstLot('church'), al = M.length === 1, mine = (t) => (al ? ALONE.reduce((s, r) => s.replace(r[0], r[1]), t) : t);
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from; i--) {
      const e = T.E[i], w0 = T.P[e.w[0]]; if (e.d > to || !w0 || ST.teenPreg(e)) continue; const home = (j) => h.m.indexOf(j) >= 0;
      if (shameful(e)) { if (!home(e.w[0]) || !grown(T, e.w[0], e.d)) continue; omit.push(e.i); if (PUT[e.k] && !seen['p' + e.k]) { seen['p' + e.k] = 1; put.push(PUT[e.k](w0.fn, al && w0 === w, Z.h('put', h.i, y, e.k))); } continue; }
      if (!LET[e.k] || ST.hushed(e) || (e.k === 'death' && !grown(T, e.w[0], e.d))) continue;
      const own = (e.k === 'graduated' ? e.w : e.w.slice(0, 2)).map((j) => T.P[j]).filter((p) => p && (home(p.id) || (KIDS[e.k] && p.pa.some((q) => q >= 0 && home(q)))));
      if (e.k === 'death' ? w0.hh0 !== h.i : e.k === 'birth' ? !home(e.w[0]) && !own.some((p) => p !== w0) : e.k === 'wedding' || e.k === 'engaged' || e.k === 'graduated' ? !own.length : own.indexOf(w0) < 0) continue; if (seen[e.k + e.w[0]]) continue; seen[e.k + e.w[0]] = 1;
      if (e.k === 'birth' && !home(e.w[0])) { n.unshift([e.k, own.filter((p) => p !== w0)[0].fn + ' had a baby, ' + w0.fn + '. We have pictures, and you will be shown them.', e]); continue; }
      const nf = (j) => T.P[e.w[j]].fn, t = al && (e.w[0] === w.id || (e.k === 'engaged' && e.w[1] === w.id)) && LETME[e.k] !== undefined ? LETME[e.k] && LETME[e.k](e, nf, own, w) : LET[e.k](e, nf, own); if (t) n.unshift([e.k, t, e]);
    }
    // An engagement whose wedding is in the same letter goes without saying.
    for (let i = n.length - 1; i >= 0; i--) if (n[i][0] === 'engaged' && n.some((x) => x[0] === 'wedding' && x[2].w.indexOf(n[i][2].w[0]) >= 0 && x[2].w.indexOf(n[i][2].w[1]) >= 0)) n.splice(i, 1);
    const v = ST.veh(h), r0 = v && v.own[v.own.length - 1], car = r0 && r0[1] >= from && r0[1] <= to && r0[2] > 0 && r0[2] < 4 ? v : null, used = {}, say = (t, s) => Z.say(w, t, { seed: y * 7 + s, used: used, pl: ch ? ch.i : -1 }), dead = n.filter((x) => x[0] === 'death'), body = n.filter((x) => x[0] !== 'death').slice(0, 5).map((x) => x[1]);
    const lines = ['Dear friends,'].concat(body.length || dead.length || put.length || car ? [] : [say(QUIETY[al ? 'me' : 'we'][Math.floor(Z.h('letter', h.i, y) * 8)], 0)], dead.slice(0, 2).map((x) => mine(x[1])), body.map((t, i) => say(mine(t), i + 1)), car ? ['There’s a' + (/^(8\d|11|18)$/.test(String(car.y).slice(2)) ? 'n ' : ' ') + ST.yrMk(car) + ' in the driveway now. ' + ((L) => L[Math.floor(Z.h('car', h.i, y) * L.length)])(r0[2] === 1 && car.y >= y - 1 ? NEWNEW : NEWCAR).replace('{us}', al ? 'me' : 'us').replace('{have}', al ? 'have I' : 'have we').replace('{we}', al ? 'I' : 'we').replace('{We}', al ? 'I' : 'We')] : [], put.slice(0, 2).map(mine), ['Merry Christmas from ' + (M.length === 1 ? w.fn : M.length > 6 ? 'all ' + (M.length < 13 ? numS(M.length) : M.length) + ' of us' : ST.list(M.map((p) => p.fn))) + '.'].concat(M.length > 1 ? ['Written by ' + w.fn + ', at the kitchen table.'] : []));
    return { k: 'xmas', h: h.i, y: y, by: w.id, eye: 'Christmas ' + y, title: 'A letter from the ' + ST.plural(ST.hhName(h)), name: 'the Christmas letter', lines: lines.map(adultW), omit: omit.reverse(), mark: omit.length > 0, what: 'What the letter leaves out:' };
  };
  // A paper leaves out only a secret or a shame, and says so to the player when it does.
  Z.CHECK.papers = (T, o) => {
    if (!o || o.none) return null; const nm = o.name + ' (' + o.eye + ')'; if (!o.lines.length || o.lines.some((t) => /undefined|NaN|null|  | ,|,,|\.\.|\{|’s’s/.test(t))) return nm + ' reads wrong: ' + o.lines.join(' / ');
    const b = o.omit.find((i) => !T.ei[i] || !((T.ei[i].x && T.ei[i].x.s) || SHAMEK[T.ei[i].k])); if (b != null) return nm + ' leaves out something nobody would hide: ' + (T.ei[b] ? ST.text(T.ei[b]) : b); if (!!o.mark !== o.omit.length > 0) return nm + (o.mark ? ' is marked and leaves nothing out' : ' leaves something out and does not say so');
    if (o.k !== 'xmas') return null; const h = T.H[o.h], miss = T.E.find((e) => SHAMEK[e.k] && ST.year(e.d) === o.y && e.d <= ST.dnum(o.y, 11, 10) && h.m.indexOf(e.w[0]) >= 0 && grown(T, e.w[0], e.d) && !ST.teenPreg(e) && o.omit.indexOf(e.i) < 0); return miss ? nm + ' says nothing of what it left out: ' + ST.text(miss) : null;
  };
  Z.LIST.push(['papers', (T, s, day) => { let n = (s.id * 3 + day) % 29; if (n % 5 === 0 && s.kind !== 'l' && T.P[s.id] && T.P[s.id].hh >= 0) return Z.xmas(T, T.H[T.P[s.id].hh], ST.year(day) - 1); for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((PAPER[e.k] || BLOT[e.k] != null) && !n--) return Z.papers(T, e); } return { none: 1 }; }]);
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
