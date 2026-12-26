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

  // ---------- the day hour by hour (S1.5-C, D1), with one shared fill of errands ----------
  // One fill for the whole town a day (Z.errands): every close-up that puts people at hours reads it, so the day strip,
  // the Map and later the till never disagree (PLAN 1.13 rules 10 and 11). An errand comes from a real need: the bills
  // once a month at the bank, a prescription for a heart, blood pressure, sugar, lungs or joints (or for someone ill at
  // home, fetched by someone they live with), a check-up at the clinic for anyone with a condition, the truck at the
  // garage. It goes only into a gap: an hour the town has them at home and awake, never 8, 12 or 7 in the evening (the
  // hours the town's clock writes down), never an hour of a usual or of an event of theirs, and only while the place is
  // open (the bank shuts at 3, so it comes first).
  // Opening hours the simulation does not keep (it keeps ST.OPEN, which wins where it has the kind), and the days a place
  // is open (bit d for weekday d, Sunday 0).
  Z.HRS = { bank: [9, 15], pharmacy: [9, 18], clinic: [8, 17], garage: [8, 17], hall: [8, 17], paper: [8, 17] };
  Z.DAYS = { library: 62, grocery: 62, dollar: 62, bank: 62, hall: 62, clinic: 62, pharmacy: 126, garage: 126 };
  Z.openAt = (l, h, dow, day) => {
    if (!l || l.ruin || (l.biz && l.biz.closed)) return false;
    // Shut for the holiday (S5-A): the bank and the shops on Christmas, the pharmacy on Thanksgiving.
    if (day != null && ST.hol) { const hd = ST.hol(day); if (hd && ST.holShut(l.k, hd)) return false; }
    if (Z.DAYS[l.k] != null && !(Z.DAYS[l.k] & (1 << dow))) return false;
    const o = ST.OPEN[l.k] || Z.HRS[l.k] || [8, 17]; return h >= o[0] && h < o[1];
  };
  const RXK = { heart: 1, bp: 1, sugar: 1, lungs: 1, arth: 1 };
  // (care, S7 review: someone looking after a mother, father or husband in another house goes over most days; R32's
  // caring showed in neither day)
  const ERK = { bill: ['bank', 'paying the bills'], mail: [null, 'mailing off the bills'], rx: ['pharmacy', 'picking up a prescription'], rxfor: ['pharmacy', 'picking up medicine'], chk: ['clinic', 'at the doctor for a check-up'], truck: ['garage', 'getting the truck looked at'], care: ['home', 'looking in on'] };
  Z.HRS.home = Z.HRS.trailer = [9, 21];
  Z.ERK = ERK;
  // The first weekday a place of this kind is open on or after the target day of the month (target 1-28).
  const onDay = (c, target, kind) => {
    if (c.d < target || c.d > target + 3) return false;
    let dow = ((c.dow - (c.d - target)) % 7 + 7) % 7, d = target; const ok = Z.DAYS[kind] || 127;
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
  const homeOf = (T, p) => { const h = p.hh >= 0 ? T.H[p.hh] : null; return h ? h.pl : -1; };
  const canGo = (T, p, day) => !!p && (!p.d || day < p.d) && !p.aw && day >= p.b + 18 * 365.25 && !(p.out && day <= p.out[0]) && !p.ill && !p.jail && !(p.hc && p.hc.some((x) => x[0] === 'mem' && (x[2] || 1) >= 2)); // (a memory going: someone else runs the errands)
  // The first hour p could do an errand at lot pl that day, skipping hours already taken.
  const firstGap = (T, p, day, pl, used) => {
    const l = T.L[pl], dow = ST.ymd(day).dow, home = homeOf(T, p);
    for (let h = 7; h <= 21; h++) if (!used[h] && Z.openAt(l, h, dow, day) && gap(T, p, day, h, home)) return h;
    return -1;
  };
  // Z.errands(T, day): { day, by: { id: [[place, hour, kind, for whom or -1]] } }, every errand in town that day.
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
      if (h.truck && lot('garage') >= 0 && (day + Math.floor(Z.h('truck', h.i) * 120)) % 120 === 0 && (Z.DAYS.garage & (1 << cd.dow))) byHH(h, 'truck', lot('garage'), 0, null);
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
        if (e && day > e.d && (day - e.d) % 7 === 1 && (Z.DAYS.pharmacy & (1 << cd.dow))) byHH(T.H[p.hh], 'rxfor', lot('pharmacy'), 'ill', p.id);
      }
      if (hc.length && lot('clinic') >= 0 && canGo(T, p, day) && (T.flags.docTue ? cd.dow === 2 && (Math.floor(day / 7) + Math.floor(Z.h('chk', p.id) * 13)) % 13 === 0 : (day + Math.floor(Z.h('chk', p.id) * 91)) % 91 === 0 && (Z.DAYS.clinic & (1 << cd.dow)))) add(p, 'chk', lot('clinic'), -1);
    }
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
      const shut = (x) => { const l = T.L[x[0]], o = ST.OPEN[l.k] || Z.HRS[l.k] || [8, 17]; return o[1]; };
      a.sort((x, y) => shut(x) - shut(y) || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2]);
      a.forEach((x) => { const h = firstGap(T, p, day, x[0], used); if (h >= 0) { used[h] = 1; list.push([x[0], h, x[1], x[2]]); } });
      if (list.length) { list.sort((x, y) => x[1] - y[1]); by[id] = list; n += list.length; }
    });
    out = { day: day, by: by, n: n };
    c.set(key, out); return out;
  };
  // The words for an errand: "picking up medicine for Ruth", "paying the bills".
  Z.erAct = (x) => { const q = x[3] >= 0 ? ST.T.P[x[3]] : null; return x[2] === 'care' ? 'looking in on ' + (q ? q.fn : 'family') : ERK[x[2]][1] + (q ? ' for ' + q.fn : ''); };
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
  const JOBGOT = { hired: 1, promoted: 1, tookover: 1, secondjob: 1, commute: 1 }, JOBLOST = { laidoff: 1, retired: 1, layoffs: 1, jailed: 1 };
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
    if (p.job && !wk) { const o = ST.jobHrs ? ST.jobHrs(p, T.L[p.job.pl]) : ST.OPEN[T.L[p.job.pl].k] || [8, 17]; if (o[0] >= 12) return [8, 'up, on second shift later']; return [Math.max(4, Math.min(7, o[0] - 1)), 'up for work']; }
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
        else if (later.lost && pl === home && !wk && later.lost.p != null && later.lost.p >= 0 && T.L[later.lost.p] && h >= (ST.OPEN[T.L[later.lost.p].k] || [8, 17])[0] && h < (ST.OPEN[T.L[later.lost.p].k] || [8, 17])[1] && s !== 'at') { pl = later.lost.p; why = later.lost.i; acts[h] = 'working'; }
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
      if (kept.length >= 21) { wake = kept[18]; bed = kept[19]; up = kept[20]; }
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
      if (x[2] === 'care' ? homeOf(T, T.P[x[3]]) !== pl : x[2] === 'mail' ? pl !== postLot(T) : T.L[pl].k !== ERK[x[2]][0]) return 'an errand for the ' + ERK[x[2]][0] + ' at ' + ST.plName(T.L[pl]);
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
  Z.SHIFT = (l) => { if (!l) return 8; const o = ST.OPEN[l.k] || Z.HRS[l.k]; return o ? Math.max(6, Math.min(l.k === 'farm' ? 10 : 9, o[1] - o[0])) : 8; };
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
    if (cups >= 1) lines.push({ k: 'coffee', n: Math.max(cupKept, Math.round(cups)), kept: cupKept, al: true, pl: cupPl, what: nameIn(T.L[cupPl], end) });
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
  const lowFirst = (t) => { const w = (t.match(/^[A-Z][A-Za-z’'.-]*/) || [''])[0], w0 = w.replace(/[’'].*$|\.$/, ''); return !w0 || /^(I|I’m|I’d|I’ll|I’ve)$/.test(w) || (bigWord(w0) && !/’(t|ll|re|ve|d|m)$/.test(w)) ? t : t.charAt(0).toLowerCase() + t.slice(1); };
  Z.lowFirst = lowFirst;
  const front = (o, t) => (/, $/.test(o) ? o + lowFirst(t) : o + t);
  const GOOD = /^(Good for them|Good for you|Good\. Real good|Now that’s something|Who says that)\.( |$)/;
  // Z.say(p, line, o): the one way a quote, a talk line or a card on the board is put into words: the line as p would say
  // it. o: { to: who hears it, co: everyone else who does, pl: where, seed, flat: a hard or careful line (only what they
  // call each other is added), plain: written down, nothing added, used: {} (one talk's memory, so nobody comes back to
  // the same saying twice in it) }. Ends in W.adult, so with Grown-up content off no strong word is left. Never rolls.
  Z.say = (p, line, o) => {
    o = o || {}; let t = String(line || ''); if (!t || o.plain || !p || !p.t || !p.pa || !ST.T.P[p.id]) return adultW(t);
    const T = ST.T, v = Z.voice(p), sd = o.seed || 0, u = o.used || {}, h = (k) => ST.hashK(T.seed, p.id, sd, t.length, k), co = (o.to ? [o.to] : []).concat(o.co || []), child = T.day - p.b < 4748; if (child) return adultW(t);
    let end = false;
    if (!o.flat) {
      // Yes and no in their own way; something good in the word they had for it at sixteen.
      t = t.replace(/^Yes([.,]) ?/, (m, c) => v.yes + c + (m.slice(-1) === ' ' ? ' ' : '')).replace(/^No\. /, () => (h('no') < 0.5 ? v.no + '. ' : 'No. '));
      if (v.slang && GOOD.test(t) && h('good') < (T.day - p.b < 10000 ? 0.6 : 0.12)) t = t.replace(GOOD, (m, a, c) => 'That’s ' + v.slang + '.' + c);
      const s1 = t.split(/(?<=[.?!]) /)[0], open = t.length >= 18 && !/\?$/.test(s1) && !/^(And|But|So|Yes|Yep|No|Nope|Nah|Well|Oh|Hey|Look|Thank|Sorry|I’m sorry|Don’t|Please|You heard|What|Honestly|I swear|I mean|Truth|Here|Good|Better|Not|Like|Home|Best|Nice|Bills|Yep|Same|Every|Later|Never|Then|Guess|Did)\b/.test(t) && !/^[0-9$]/.test(t), sw = swearFor(T, p, v, co, o.pl == null ? -1 : o.pl), r = h('open');
      const say = v.say, opens = say[1] === 0;
      if (open && opens && !u['s' + p.id] && r < 0.15) { u['s' + p.id] = 1; t = front(say[0] + (/^I (swear|mean)$|Honestly/.test(say[0]) || !/^(I’ll tell you what|Here’s the thing)$/.test(say[0]) ? ', ' : '. '), t); }
      else if (open && v.reg && r < 0.2 && !u['r' + p.id]) { u['r' + p.id] = 1; t = v.reg[0] + '. ' + t; }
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
      T.L.forEach((l) => { if (l.n) l.n.split(/[\s’']+/).forEach((x) => { if (/^[A-Z]/.test(x)) m[x] = 1; }); });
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
  const EVN = { layoffs: 'the layoffs', shortweeks: 'the short weeks at the mill', fullweeks: 'full weeks at the mill', millnotice: 'the notice at the mill', millclosed: 'the mill closing', millreopen: 'the mill opening again', millaccident: 'the accident at the mill', strike: 'the strike', unionvote: 'the union vote', recession: 'hard times', election: 'the election', vote: 'the council vote', flood: 'the flood', tornado: 'the tornado', blizzard: 'the blizzard', fire: 'the fire', title: 'the championship', gtitle: 'the championship', fair: 'the fair', recordwx: 'the weather', drought: 'the drought', search: 'the search', lockdown: 'the lockdown', titlerun: 'the title run', season: 'the season', gteam: 'the girls’ team', gseason: 'the girls’ season', rivalry: 'the big game', coachfired: 'the coach being let go', countyrace: 'the county race', announce: 'who’s running', budget: 'the town budget', cuts: 'the cuts at town hall', cutback: 'the county cutting back', serviceloss: 'what the county took away', petition: 'the petition', recall: 'the recall', bypassprop: 'the bypass', bypassbuilt: 'the bypass', newstreet: 'the new street', staked: 'the new street', repaved: 'the paving', jubilee: 'the town’s birthday', capsule: 'the time capsule', millreprieve: 'the mill being saved', strikeover: 'the strike', nplant: 'the new plant', nplantopen: 'the new plant', millshift: 'the new shift at the mill', recovery: 'work coming back', dollaropen: 'the dollar store', lastwitness: 'the old days', outburst: 'the shouting in town', gasprices: 'the price of gas', bankbought: 'the bank being sold', bigbox: 'the big store on the highway', auction: 'the livestock auction', farmauction: 'the farm auction', pricewar: 'the price war', reunion: 'the class reunion', fairqueen: 'the fair queen', outage: 'the lights going out', heatwave: 'the heat', snowday: 'the snow', icestorm: 'the ice storm', fishkill: 'the dead fish in the creek', wellsdry: 'the wells going dry', creeklow: 'the creek', dryend: 'the rain at last', rooster: 'the rooster', pancake: 'the pancake breakfast', graduated: 'graduation', expand: 'the shop getting bigger', tablefight: 'the scene at Thanksgiving', fundraiser: 'the fundraiser', torch: 'the new volunteer', llseason: 'Little League' };
  const EVP = { separated: '’s marriage', breakup: '’s breakup', calledoff: ' calling off the wedding', reunited: ' getting back together', engaged: '’s engagement', wedanniv: '’s anniversary', funeral: '’s funeral', hurt: ' getting hurt', fell: '’s fall', wander: ' wandering off', fight: '’s fight', burglary: '’s break-in', jailed: ' in jail', released: ' getting out of jail', dui: ' and the drunk driving', fender: '’s fender bender', dogbite: '’s dog', tookover: ' taking over the shop', sideshop: '’s side shop', homeplace: ' and the family farm', boughtrent: ' buying a house to rent', spotted: ' spotting the fire', truckclip: '’s bike and the mill truck', promoted: '’s new job', retired: ' retiring', lastshift: '’s last day', boughthome: '’s new house', builthome: '’s new house', foreclosed: ' losing the house', evicted: ' being put out', soldtruck: '’s truck', benefit: '’s benefit supper', closed: '’s place closing', sold: ' selling the house', argue: '’s argument', farmback: ' and the old farm', chainbuy: ' selling the store', boughtout: ' selling to the town', farmsold: ' selling the fields', landsold: ' selling the land', farmauction: '’s farm auction', adoption: '’s adoption', arrived: ', new in town', movedin: ' moving in with family', offer: '’s offer from a college', champion: '’s blue ribbon', injured: '’s injury', buck: '’s buck', firstdeer: '’s first deer', walkedoff: ' walking off the job', fired: ' getting fired', passedover: ' being passed over', opened: '’s new shop', feud: '’s feud', found: ' being found', death: ' dying', diedaway: ' dying', wedding: '’s wedding', birth: ' being born', divorce: '’s divorce', charged: ' being charged', verdict: '’s trial', left: ' leaving', returned: ' coming home', crash: '’s wreck' };
  const evAbout = (T, id) => { const e = T.ei[id]; if (!e) return 'the town news'; if (EVN[e.k]) return EVN[e.k]; const p = T.P[e.w[0]], q = T.P[e.w[1]]; if (e.k === 'dating' && p && q) return p.fn + ' and ' + ST.full(q); if (e.k === 'cameback' && q) return ST.full(q) + ' coming home'; if (e.k === 'closed' && !p) return 'a place closing'; if (e.k === 'honored' && p) return 'the vote to name something for ' + ST.full(p); if (e.k === 'named') return 'the new name on the map'; return p ? (EVP[e.k] ? ST.full(p) + EVP[e.k] : 'what happened to ' + ST.full(p)) : 'the town news'; };
  const FAMK = { house: 1, debt: 1, windfall: 1 }; // stories about a whole family
  const ASKN = { ill: 'what the doctor said', job: 'a job', bank: 'the bank', court: 'the trial', vote: 'the union vote' };
  // What a talk was about, in a few words: "about the layoffs".
  Z.tkAbout = (T, r) => {
    const x = r[8];
    switch (r[5]) {
      case 'news': { const u = T.R[r[6]]; if (!u) return 'something in town'; if (hushR(T, u)) return 'something they kept their voices down for'; if (u.k === 'mill') return 'the mill closing'; const b = r[4] >= 0 ? r[4] : r[8], v = u.v[u.kn[b]] || u.v[u.kn[r[3]]] || u.v[0], s = T.P[v.w[0]]; return !s ? 'the talk in town' : FAMK[u.k] ? 'the ' + s.ln + ' family' : ST.full(s); }
      case 'secret': return 'something private';
      case 'ask': { const s = T.P[x[3]]; return x[0] === 'baby' ? 'how ' + s.fn + ' is feeling' : ASKN[x[0]] || 'how ' + s.fn + ' is doing'; }
      case 'worry': return 'what’s worrying ' + T.P[r[3]].fn;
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
  // What a place talks about any week of the year (D32, D.EVER), by its code.
  const EVERL = {
    prices: [['Did you see what they want for eggs?', 'I put them back.', 'I bought them. I’m still mad.'], ['I came in for one thing.', 'How much was it?', 'Don’t ask.'], ['Everything’s gone up but my paycheck.', 'Mine went up. A nickel.']],
    knees: [['It’s going to rain. My knee says so.', 'Your knee said that last week.', 'It rained last week.'], ['How’s the back?', 'It got here before I did.'], ['I made a noise getting out of the car.', 'We all make the noise.']],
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
  const WOR = {
    layoff: () => [['I keep waiting for my name to be on the list.', 'It won’t be you.', 'You don’t know that. Nobody does.'], ['I walk in every morning and wonder if it’s the day.', 'So does everybody on that floor.']],
    sick: (o, he, him, He) => [[o.fn + ' isn’t getting better. I can’t sleep.', 'What do the doctors say?', 'They say wait.'], ['I sit with ' + o.fn + ' and I don’t know what to say.', 'You don’t have to say anything. Just sit.']],
    grief: () => [['I thought it would be easier by now.', 'Who told you that?', 'Everybody.'], ['I had a bad night again.', 'You can call me. I mean it. Any hour.']],
    strain: () => [['I’m worn down to nothing.', 'Then sit. Five minutes. The world can wait.'], ['I snapped at everybody this week.', 'You’re tired. We all see it.', 'That’s no excuse.']],
    work: () => [['I’ve asked everywhere. Nobody’s hiring.', 'Something will turn up.', 'That’s what everybody says.'], ['I don’t know what to do with myself all day.', 'Come by. I’ll find you something.']],
    money: () => [['I looked at the bills and put them back in the drawer.', 'How bad is it?', 'Bad enough that I’m telling you.'], ['We’re short again this month.', 'Are you eating?', 'We’re eating.']],
    shop: () => [['The shop’s losing money. Every month.', 'Does anybody know?', 'You do.'], ['I did the books last night. I wish I hadn’t.', 'Slow year. It’ll turn.', 'It had better.']],
    marriage: (o, he, him, He) => [['Things aren’t right at home.', 'Have you told ' + him + '?', 'I don’t know how to start.'], [He + ' hardly talks to me anymore.', 'Is it something you did?', 'I wish I knew.']],
    child: (o, he, him, He) => [['I’m worried about ' + o.fn + '.', o.fn + ' knows where the door is.', 'I hope so.'], ['I don’t know how to help ' + o.fn + '.', 'Maybe you just let ' + him + ' know you’re there.']],
    health: () => [['I haven’t told anybody how tired I get.', 'See the doctor.', 'And hear what?'], ['I’m not what I was. I feel it on the stairs.', 'None of us are.']],
    parent: (o, he, him, He) => [[(o.sex === 'f' ? 'Mom' : 'Dad') + '’s getting old. I see it every time.', 'Do you get over there much?', 'Not as much as I should.'], ['I worry about ' + (o.sex === 'f' ? 'Mom' : 'Dad') + ' on those steps.', 'Put a rail in. ' + He + '’ll complain, and then ' + he + '’ll use it.']],
    mortgage: () => [['Some nights I lie there adding up what we still owe on the house.', 'Don’t do that at night.', 'When else is it quiet?']],
    bills: () => [['There’s always one more bill.', 'There is. Everywhere.'], ['Kids need shoes again.', 'They always need shoes again.']],
    staff: () => [['I don’t think the place can keep us all on.', 'Did somebody say so?', 'Nobody says it. You can tell.']],
    alone: () => [['The house is so quiet.', 'Come for supper Sunday.', 'I might.'], ['I still set out two cups some mornings.', 'I know. Come sit with us.']]
  };
  // An open question, asked again (D31): [the friend asks, the answer as it stands, and back].
  const ASK = {
    ill: (T, s, x) => { const k = T.ei[x[1]] && T.ei[x[1]].x ? T.ei[x[1]].x.k : ''; return x[2] === 'wait' ? ['What did the doctor say?', cap1(k || 'something') + '. We wait and see now.', 'I’m here. Whatever you need.'] : x[2] === 'bad' ? ['What are they telling you?', 'It isn’t good. They stopped talking about next year.', 'I’m so sorry.'] : x[2] === 'new' ? ['Are you over it?', 'I was. Now it’s something else.', 'I’m here. Whatever you need.'] : ['What did the doctor say?', 'All clear. I made them say it twice.', 'Thank God.']; },
    job: (T, s, x) => ({ yes: ['Did you hear about that job?', 'I got it.', 'I knew you would.'], away: ['Did you hear about that job?', 'Not here. I found something out of town. It’s a drive.', 'It’s work.'], no: ['Did you hear about that job?', 'They gave it to somebody else.', 'Their loss.'] }[x[2]] || ['Still looking for work?', 'No. I’m done looking. I call it retired.', 'Good for you.']),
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
  // A dog or cat of either of them that was failing by that day, and whose it is: [animal, person], or null.
  const sickPet = (T, a, b, day) => { if ((T.day - a.b) / 365.25 < 13 || (T.day - b.b) / 365.25 < 13) return null; for (const p of [b, a]) { const h = p.hh >= 0 ? T.H[p.hh] : null, x = h ? ST.petsOf(h).find((y) => y.k !== 'horse' && y.fx.fl && y.fx.fl <= day) : null; if (x) return [x, p]; } return null; };
  // Z.talk(T, record, now): { r, a, b, others, group, pl, when, about, topic, ev, lines: [{ w, t }], after: [{ t, sec }] }.
  Z.talk = (T, r, now) => {
    now = now || { day: T.day, hour: 23 };
    const P = T.P, a = P[r[3]], grp = r[4] < 0 ? T.G[r[9]] : null, who = Z.tkWho(T, r), others = grp ? who.slice(1).map((id) => P[id]) : [], x = r[8], bits = r[7], B0 = ST.TKB;
    const b = grp ? (r[5] === 'news' && P[x] && x !== a.id ? P[x] : r[5] === 'issue' && P[x[5]] ? P[x[5]] : others.length ? others[Math.floor(Z.h('tkb', r[0], r[3]) * others.length)] : null) : P[r[4]];
    const L = [], out = { r: r, a: a, b: b, others: others, group: grp, pl: r[2], when: Z.tkWhen(r, now), about: Z.tkAbout(T, r), topic: '', ev: -1, lines: L, after: [] };
    if (!b) { out.topic = 'Small talk'; L.push({ w: -1, t: 'Nobody from that table is around to ask.' }); return out; }
    const TR = ST.D.TR, h = (k) => Z.h('tk', r[0], r[1], r[3], r[4], k), pick = (arr, k) => arr[Math.floor(h(k) * arr.length)], pro = ST.pro;
    let flat = false; const used = {}, S = (p, t) => { if (t) L.push({ w: p.id, t: Z.say(p, t, { to: grp ? null : p === a ? b : a, co: others.concat(a, b), pl: r[2], seed: r[0] * 7 + L.length, flat: flat, used: used }) }); }, N = (t) => L.push({ w: -1, t: adultW(t) });
    const three = (l, p, q) => { S(p, l[0]); S(q, l[1]); S(p, l[2]); };
    const aft = (t, sec) => out.after.push({ t: adultW(t), sec: sec ? 1 : 0 });
    const priv = !!(bits & B0.priv);
    if (r[5] === 'news' || r[5] === 'secret') {
      const u = T.R[r[6]]; out.ev = u && T.ei[u.ev] ? u.ev : -1; out.topic = r[5] === 'secret' ? 'A secret' : 'Gossip';
      if (u) {
        const ver = u.kn[b.id] != null ? u.kn[b.id] : u.kn[a.id] != null ? u.kn[a.id] : 0, v = u.v[ver] || u.v[0], subj = P[v.w[0]], text = ST.rumorText(u, u.v[ver] ? ver : 0, nmF), likes = subj && subj !== b ? ST.aff(b, subj) : 0;
        const dq = !!(bits & B0.doubted), no = !!(bits & B0.refused), heard = !(bits & B0.learned);
        if (hushR(T, u)) { out.ev = -1; out.topic = 'Kept quiet'; N(a.fn + ' and ' + b.fn + ' kept their voices down.'); S(a, 'That family has enough to carry. Leave it alone.'); S(b, 'I wasn’t going to say a word.'); aft('They talked about a family in town, and let it go.'); return out; }
        if (r[5] === 'secret') { flat = true; S(a, pick(['Can I tell you something?', 'I have to tell somebody.', 'This stays with you.'], 1)); S(b, pick(['You know you can.', 'Of course.', 'Sit down.'], 2)); S(a, TOLD(T, u, a)); S(b, no ? 'No. I don’t want to believe that.' : dq ? 'Are you sure? Maybe it isn’t as bad as you think.' : pick(['It stays with me.', 'Thank you for telling me.', 'How long have you been carrying that?'], 3)); }
        else if (u.k === 'mill') { S(a, pick(['Have you heard? The mill is going to close.', 'Word is the mill is closing.', 'I heard it from somebody on the line. The mill is closing.'], 1)); S(b, heard ? 'You’re not the first to tell me.' : no || dq ? pick(['People have been saying that for years.', 'I’ll believe it when it’s in the Ledger.'], 2) : b.job && b.job.pl === T.millId ? 'They’d have told us. Wouldn’t they?' : 'Lord help this town if it does.'); }
        else if (v.w.indexOf(b.id) >= 0 && u.ab.indexOf(b.id) < 0) { flat = true; S(a, 'People are saying something about you. I thought you should hear it from me.'); S(b, 'What are they saying?'); S(a, 'You won’t like it. It isn’t kind.'); S(b, 'It isn’t true, either. Who started it?'); }
        else if (b.sp >= 0 && v.w.indexOf(b.sp) >= 0) { flat = true; S(a, 'I hate to be the one to tell you this.'); S(b, 'Then say it.'); S(a, text + '.'); S(b, no ? 'You’re wrong about ' + pro(P[b.sp], 'him') + '. Don’t say it again.' : dq ? 'Who told you that?' : 'How long has everybody known?'); }
        else {
          const hard = ['hard', 'health', 'low', 'pills', 'guilt', 'blood', 'past'].indexOf(u.k) >= 0, fam = !!FAMK[u.k]; flat = true;
          const op = pick(hard ? ['I’m only telling you because I’m worried. ', 'This isn’t gossip. ', 'Somebody ought to know. '] : ['You didn’t hear this from me. ', 'I shouldn’t say anything. But ', 'Keep this to yourself. ', 'Have you heard? '], 1); S(a, op + (/But $/.test(op) ? lc1(text) : text) + '.');
          S(b, fam ? (no ? 'No. I won’t believe that.' : heard ? 'You’re not the first to tell me.' : dq ? 'Who told you that?' : u.k === 'windfall' ? pick(['Good for them.', 'Must be nice.'], 2) : u.k === 'debt' ? pick(['I had no idea.', 'I wondered why they stopped coming out.'], 2) : pick(['I wouldn’t sleep a night in there.', 'It’s only a house.'], 2)) : no ? pick(['No. ' + subj.fn + '? I won’t believe that.', 'Not ' + subj.fn + '. Don’t say that to me.'], 2) : heard ? pick(['You’re not the first to tell me.', 'That’s twice now I’ve heard that.'], 2) : dq ? pick(['Who told you that?', 'I’ll believe it when I see it.', 'People say a lot of things.'], 2) : likes > 35 ? 'Oh, no. Is ' + pro(subj, 'he') + ' all right?' : likes < -15 && !hard ? pick(['I always wondered about ' + pro(subj, 'him') + '.', 'That doesn’t surprise me one bit.'], 2) : hard ? pick(['I’m sorry to hear that.', 'That’s a shame. It is.', 'Does anybody else know?'], 2) : b.t[TR.nosy] < 35 ? 'Well. That’s ' + pro(subj, 'his') + ' business.' : pick(['Since when?', 'Does anybody else know?', 'I had a feeling.'], 2));
          S(a, /anybody else know\?$/.test(L[L.length - 1].t) ? 'Not from me, they don’t.' : pick(no || dq ? ['I’m only saying what I heard.', 'Believe what you want.'] : ['That’s all I know.', 'I have it from somebody who’d know.'], 3));
        }
        const sec = !u.pub && !u.dead;
        if (r[5] === 'secret') aft(b.fn + ' is now carrying ' + a.fn + '’s secret.' + (no ? ' ' + pro(b, 'He') + ' won’t believe it.' : dq ? ' ' + pro(b, 'He') + ' isn’t sure it’s true.' : ''), 1);
        else if (heard) aft(b.fn + ' had heard it before.' + (ST.stanceOf && u.kn[b.id] != null && ST.stanceOf(b, u) === 'believes' ? ' Now ' + pro(b, 'he') + ' believes it.' : ''), sec);
        else aft(b.fn + ' learned that ' + lc1(text) + '. ' + pro(b, 'He') + (no ? ' won’t believe it.' : dq ? ' doubts it.' : ' believes it.'), sec);
        const wrong = v.tw === 2 || v.w.join() !== u.v[0].w.join(); if (wrong || (u.x && u.x.unproven)) aft(wrong ? 'It isn’t true.' : 'Nobody has proved it.', 1);
      }
    } else if (r[5] === 'ask') {
      const s = P[x[3]], o = s === a ? b : a; out.topic = 'Asked after'; out.ev = T.ei[x[1]] ? x[1] : -1; flat = true;
      three(ASK[x[0]](T, s, x), o, s);
      aft(x[2] === 'wait' ? o.fn + ' will ask again.' : s.fn + ' was glad to be asked after.', 0); if (priv) aft('That was between the two of them.', 1);
    } else if (r[5] === 'worry') {
      const o = x[2] >= 0 ? P[x[2]] : null, f = WOR[x[0]]; out.topic = 'On ' + pro(a, 'his') + ' mind'; out.ev = T.ei[x[1]] ? x[1] : -1; flat = true;
      three(pick(f ? f(o || b, pro(o || b, 'he'), pro(o || b, 'him'), pro(o || b, 'He')) : WOR.strain(), 1), a, b);
      aft('Nobody else heard it. ' + a.fn + ' trusts ' + b.fn + '.', 1);
    } else if (r[5] === 'event' && T.ei[x]) {
      const e = T.ei[x], ia = e.w.indexOf(a.id) >= 0, ib = e.w.indexOf(b.id) >= 0; out.ev = e.i; out.topic = 'The news';
      if (ia || ib) {
        const me = ia ? a : b, o = ia ? b : a, ct = ST.cat(e); flat = true;
        three(ia && ib ? pick([['I keep going over it.', 'So do I.'], ['Some time we’ve had.', 'I’m still thinking about it.']], 1) : ct === 'loss' ? pick([['I was sorry to hear.', 'Thank you. It means something.'], ['How are you holding up?', 'One day at a time.']], 1) : ct === 'trouble' ? pick([['I heard what happened. Are you all right?', 'I will be.'], ['I won’t ask.', 'Good. Don’t.']], 1) : e.m >= 3 && (ct === 'love' || ct === 'family' || ct === 'school') ? pick([['I heard. I’m happy for you.', 'Thank you. It hasn’t sunk in yet.'], ['So it’s true?', 'It’s true.', 'Well, how about that.']], 1) : pick([['I heard about it. How are you?', 'Ask me next week.'], ['Everybody’s talking about you.', 'They’ll find something else by Friday.']], 1), o, me);
      } else ST.talk(a, b, { day: r[0], hour: r[1], min: 0 }, 0, { ev: e.i }).lines.forEach((l) => L.push(l));
      out.after.push({ t: 'Nothing changed. They both knew already.', sec: 0 });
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
        aft(m.fn + ' was ' + ST.viewW(was) + '. Now ' + pro(m, 'he') + '’s ' + ST.viewW(to) + '.', 0); if (away) aft(pro(m, 'He') + ' doesn’t much like agreeing with ' + o.fn + '.', 1); }
      else { if ((va > 0 && vb < 0) || (va < 0 && vb > 0)) S(a, pick(['We’ll see how they vote.', 'Well. That’s why they count hands.', 'We’re not going to settle it here.'], 'is6')); aft('Nobody changed their mind.', 0); }
    } else if (r[5] === 'weather') { out.topic = 'The weather'; three(pick(SKY[x] || SKY[0], 1), a, b); }
    else if (r[5] === 'place') { out.topic = 'The usual talk'; three(pick(EVERL[x] || SKY[0], 1), a, b); }
    // Whose dog is sick (S13-A): only one that is failing, and only when it had begun by then.
    else if (sickPet(T, a, b, r[0]) && h('sick') < 0.35) {
      const [an, own] = sickPet(T, a, b, r[0]), o = own === a ? b : a, H = (f) => ST.apro(an, f); out.topic = 'An old ' + an.k;
      three(o.hh === own.hh ? pick([[an.n + ' didn’t eat again.', 'Sit with ' + H('him') + ' a while.', 'I was going to.'], ['Leave the light on for ' + an.n + ' tonight.', 'I always do.']], 1) : pick([['How’s ' + an.n + '?', an.fx.il ? 'Sick. The vet says it’s ' + ST.D.BREEDS[an.br][6] + '.' : 'Old. ' + H('He') + ' sleeps all day now.', 'Give ' + H('him') + ' a scratch from me.'], ['I didn’t see ' + an.n + ' out this morning.', H('He') + ' doesn’t get up much anymore.', 'That’s hard. I’m sorry.']], 1), o, own);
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
        if (n < 6 || n >= 22) { set(n, 'bed', a.k !== 'horse' && bond > 60 && fd && at(fd, n) ? fav : -1, home, Math.floor(Z.h('bed', a.uid) * 3)); continue; }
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
    const A = (f) => ST.apro(a, f), Y = ST.year, out = [], put = (y, t) => out.push({ y: y, t: t }), by = a.by >= 0 && T.P[a.by] ? T.P[a.by].fn : '', over = !!a.d || a.hh < -1;
    const MONTH = (d) => ST.MONTHS[ST.ymd(d).m] + ' ' + Y(d), n = a.n || 'This one', ma = a.ma >= 0 ? ST.animal(a.ma) : null;
    put(Y(a.b), n + ' was born in ' + Y(a.b) + (ma ? ', one of ' + ma.n + '’s.' : a.w === 'litter' ? ', in ' + (a.f ? 'the ' + a.f + ' litter.' : 'a litter out at a farm.')  : a.w === 'came' ? ', before the family came to town.' : a.w === 'bought' ? ', at a breeder’s in Milford.' : a.w === 'gift' ? '.' : '. Nobody knows where.'));
    const how = { blizzard: A('He') + ' was taken in out of the blizzard', litter: (by ? by + ' brought ' + A('him') + ' home' : A('He') + ' came home'), shelter: A('He') + ' came from the shelter in Milford', porch: A('He') + ' came to the porch and wouldn’t leave', gift: A('He') + ' was a Christmas present', stray: (by ? by : 'One of the kids') + ' brought ' + A('him') + ' home, a stray', bought: (by || 'The family') + ' bought ' + A('him') + (a.k === 'horse' ? ' at the sale in Milford' : ''), came: A('He') + ' came to town with ' + (by || 'the family') };
    a.hx.forEach((x, i) => {
      const y = Y(x[1]);
      if (x[0] === -1) put(y, i ? 'In ' + y + ' nobody could take ' + A('him') + ' in, and ' + A('he') + ' was on ' + A('his') + ' own.' : A('He') + ' was first seen on ' + A('his') + ' own in ' + y + '.');
      else if (x[1] === a.g && how[a.w]) put(y, how[a.w] + (a.hx.length > 1 ? ', to ' + famW(T, x[0]) : '') + ', in ' + y + '.');
      else put(y, i ? 'In ' + y + ' ' + A('he') + ' went to live with ' + famW(T, x[0]) + '.' : 'By ' + y + ' ' + A('he') + ' lived with ' + famW(T, x[0]) + '.');
    });
    const fv = T.P[ST.favOf(a)], bond = fv ? ST.bondOf(a, fv.id) : 0;
    if (fv && bond > 30) put(0, a.pn && !over ? A('He') + ' loved ' + ST.full(fv) + ' best, and still waits for ' + ST.pro(fv, 'him') + '.' : ST.full(fv) + (over ? ' was' : ' is') + ' the one ' + A('he') + (over ? ' loved best.' : ' loves best.'));
    { const who = (a.tt || []).map((t) => t[1]).filter((id, i, l) => l.indexOf(id) === i); if (who.length) put(0, ST.list(who.map((id) => (T.P[id] ? T.P[id].fn : 'Somebody') + ' taught ' + A('him') + ' to ' + ST.list(a.tt.filter((t) => t[1] === id).map((t) => ST.W.trickW(t[0]))))) + '.'); }
    const hb = ST.W.habit(a); if (hb) put(0, A('He') + (over ? ' never stopped ' : ' has never stopped ') + hb + '.');
    const kids = T.A.filter((x) => x.ma === a.i || x.pa === a.i); if (kids.length) put(0, A('He') + (over ? ' had ' : ' has ') + ST.W.numw(kids.length).toLowerCase() + ' of ' + A('his') + ' own in town: ' + ST.list(kids.slice(0, 5).map((x) => x.n || 'one with no name').concat(kids.length > 5 ? ['more'] : [])) + '.');
    // (One that slowed down and found another home after it: in its place among the years.)
    if (a.fx.fl && a.fx.fl > a.b) { const l = { y: Y(a.fx.fl), t: 'In ' + MONTH(a.fx.fl) + ' ' + A('he') + (a.fx.il ? ' got sick. It ' + (over ? 'was' : 'is') + ' ' + ST.D.BREEDS[a.br][6] + '.' : ' began to slow down.') }, at = out.findIndex((o) => o.y > l.y); if (at < 0) out.push(l); else out.splice(at, 0, l); }
    if (a.d) {
      let e = null; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= a.d; i--) { const x = T.E[i]; if (x.x && x.x.an === a.i && (x.k === 'diedold' || x.k === 'putdown' || x.k === 'hitbycar')) e = x; }
      const w = e ? T.P[e.w[0]] : null, yr = ST.animalAge(a), old = yr < 1 ? 'not a year old' : yr === 1 ? 'a year old' : yr + ' years old';
      put(Y(a.d), (e && e.k === 'putdown' ? (a.k === 'horse' ? w.fn + ' had the vet out for ' + A('him') : w.fn + ' drove ' + A('him') + ' to the vet for the last time') : e && e.k === 'hitbycar' ? A('He') + ' chased one car too many' : A('He') + ' died' + (e ? ' at home' : '')) + ' in ' + MONTH(a.d) + ', ' + old + '.');
      if (T.L.some((l) => l.ag && l.ag.some((g) => g[0] === a.n && g[4] === a.k && g[2] === Y(a.d) && g[1] === Y(a.b)))) put(Y(a.d), 'There is a little wood cross out back with ' + A('his') + ' name on it.');
      const miss = T.live.map((i) => T.P[i]).filter((p) => p.pgl && p.pgl[0] === a.i && p.pgl[1] >= 14); if (miss.length) put(0, ST.list(miss.map((p) => p.fn)) + (miss.length === 1 ? ' still misses ' : ' still miss ') + A('him') + '.');
    } else if (a.hh === -2) put(Y(a.gd), a.k === 'horse' ? 'Sold in ' + Y(a.gd) + '.' : a.w === 'loose' ? 'In ' + Y(a.gd) + ' ' + A('he') + ' moved on.' : A('He') + ' left town with ' + A('his') + ' family in ' + Y(a.gd) + '.');
    else if (a.hh === -3) put(Y(a.gd), 'In ' + Y(a.gd) + ' ' + A('he') + ' went to the shelter in Milford.');
    return { id: a.i, lines: out };
  };
  // Every year in it is in the life and in order, and it starts with the birth and ends, for the dead, with the end.
  Z.CHECK.animalLife = (T, o) => {
    if (!o) return 'no life'; if (o.none) return null; const a = ST.animal(o.id), y0 = ST.year(a.b), y1 = ST.year(a.d || a.gd || T.day); let y = y0;
    if (!o.lines.length || o.lines[0].y !== y0) return 'the life of ' + a.n + ' does not start at the beginning';
    for (const l of o.lines) { if (!l.t || /undefined|NaN|null/.test(l.t)) return 'the life of ' + a.n + ' reads “' + l.t + '”'; if (!l.y) continue; if (l.y < y || l.y > y1) return 'the life of ' + a.n + ' has ' + l.y + ' after ' + y; y = l.y; }
    return a.d && !o.lines.some((l) => l.y === ST.year(a.d)) ? 'the life of ' + a.n + ' has no end' : null;
  };
  Z.LIST.push(['animalLife', (T, s, day) => Z.animalLife(T, anOf(T, s, day))]);
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
