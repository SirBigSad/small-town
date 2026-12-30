// Small Town: homes and what is in them (PLAN-REAL S15). S15-A: a house made of seven parts that wear out, break and get
// fixed or don't (D81), the cold snap, and a fire from the spark to what was saved (D95). S15-B: who fixes it and how well
// (D82), hail and wind, the adjuster and the crews who come after (D96). S15-C: what a house shows the street (D84).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, P = ST.P, HH = ST.HH, ch = ST.ch, ri = ST.ri, rnd = ST.rnd, ev = (k, w, o) => ST.ev(k, w, o), here = ST.here, clamp = ST.clamp;
  const age = (p) => (ST.C.day - p.b) / 365.25, r1 = (v) => Math.round(v * 10) / 10, okE = (T, i) => i != null && i > 0 && !!T.ei[i];
  const ROOF = 0, FURN = 1, WIRE = 2, PIPE = 3, N = 7;
  const COLD = [1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1]; // October to March
  // Most of a town's past keeps only what somebody would still bring up; its last ten years are kept as play is.
  const deep = (T) => ST.coarse && T.day < T.start - 3653;

  // ---------- A house made of parts (D81) ----------
  // On a home: l.yb (the year it was built), l.pt (the year each of the seven parts of D.PARTS was last new), l.br (null or
  // [[part, day it broke, its 'partfail' event (0: nobody was there), 1 once it was left]]), l.add (rooms built on), l.sd
  // (only while nobody lives there: the day it is worn to), l.pe (the event that brought this family here). How long each
  // part lasts in this house, its style and its bedrooms are worked out, never stored. Months in the year count too, so
  // parts do not all come due on January 1.
  let LC = { seed: null, a: [] }; // a part's life never changes: kept as worked out, for one town at a time
  const lives = (T, li) => {
    if (LC.seed !== T.seed) LC = { seed: T.seed, a: [] };
    let v = LC.a[li]; if (v) return v;
    v = LC.a[li] = []; for (let i = 0; i < N; i++) v.push(D.PARTS[i][1] + ST.hashK(T.seed, li, 'part', i) * (D.PARTS[i][2] - D.PARTS[i][1]));
    return v;
  };
  // A part somebody fixed lasts as well as the work was done (S15-B, D82): l.pf, at most one row a part, [part, who (-1 a man
  // from Milford, -2 a crew from out of state), the day, how well 0-100]; its life is that of the part x (0.5 + quality / 200).
  const pfOf = ST.partFix = (l, i) => { const a = l.pf; if (a) for (let n = 0; n < a.length; n++) if (a[n][0] === i) return a[n]; return null; };
  const LN = [0, 0, 0, 0, 0, 0, 0];
  const lifeNow = (T, l) => { const b = lives(T, l.i), a = l.pf; if (!a) return b; for (let i = 0; i < N; i++) LN[i] = b[i]; for (let n = 0; n < a.length; n++) LN[a[n][0]] *= 0.5 + a[n][3] / 200; return LN; }; // (read at once: the next house uses the same list)
  const yNow = (C) => C.y + C.m / 12;
  const isBr = (br, i) => { if (br) for (let n = 0; n < br.length; n++) if (br[n][0] === i) return br[n]; return null; };
  // The condition the parts add up to, 0 to 100: a part takes off more the nearer it is to its last year, and most once it
  // is broken. l.cd (S3-C, R50) moves toward it.
  const cdOfParts = (pt, br, lf, now) => {
    let w = 0;
    for (let i = 0; i < N; i++) { const x = Math.max(0, now - pt[i]) / lf[i]; w += D.PARTS[i][4] * (isBr(br, i) ? 1.5 : x >= 1 ? 1 : x * x); }
    return w > 100 ? 0 : 100 - w;
  };
  ST.partsCd = (T, l, C) => cdOfParts(l.pt, l.br, lifeNow(T, l), yNow(C));
  // The year a house on a founding lot went up (nobody wrote it down): before the mill came.
  const oldYb = (T, l) => 1900 + Math.floor(ST.hashK(T.seed, l.i, 'built') * 41);
  // When each part of an older house was last new, from its lot (no dice). cd: a condition the parts should add up to.
  const oldParts = (T, l, y, cd) => {
    const lf = lives(T, l.i), k = cd == null ? 1 : Math.sqrt(Math.max(0, 100 - cd) / 100) * 1.6, out = [];
    for (let i = 0; i < N; i++) out.push(Math.max(l.yb, Math.round(y - Math.min(0.97, ST.hashK(T.seed, l.i, 'age', i) * k) * lf[i])));
    return out;
  };
  // A house just built (ST.buildHome, the builder): everything new. The first houses stood here before the town did.
  ST.newHouse = (l) => {
    const T = ST.T, y = ST.year(ST.C.day), old = T.foundEv == null;
    ST.kset(l, 'yb').yb = old ? oldYb(T, l) : y; ST.kset(l, 'pt').pt = old ? oldParts(T, l, y) : [y, y, y, y, y, y, y];
    ST.kset(l, 'cd').cd = old ? Math.round(cdOfParts(l.pt, null, lives(T, l.i), y)) : 95;
  };
  ST.noHouse = (l) => { ['yb', 'pt', 'br', 'add', 'sd', 'pe', 'pf', 'mw'].forEach((k) => ST.kdel(l, k)); };
  const beds = (T, l) => { let s = D.HSTYLE[0]; for (let i = 1; i < D.HSTYLE.length; i++) if (l.yb >= D.HSTYLE[i][0]) s = D.HSTYLE[i]; return s[2] + Math.floor(ST.hashK(T.seed, l.i, 'beds') * (s[3] - s[2] + 1)) + (l.add || 0); };
  // The whole house as it stands: { yb, style, beds, parts: [{ k, i, y, age, life, due, br, orig }] }. Pure.
  ST.house = (l, day) => {
    const T = ST.T; if (!l || l.k !== 'home' || !l.pt) return null;
    const c = ST.ymd(day == null ? T.day : day), now = c.y + c.m / 12, lf = lifeNow(T, l).slice(); let st = D.HSTYLE[0]; D.HSTYLE.forEach((s) => { if (l.yb >= s[0]) st = s; });
    return { yb: l.yb, style: st[1], beds: beds(T, l), add: l.add || 0, parts: D.PARTS.map((p, i) => ({ k: p[0], i: i, y: l.pt[i], age: Math.max(0, c.y - l.pt[i]), life: lf[i], due: now - l.pt[i] > lf[i] - 1, br: isBr(l.br, i), fx: pfOf(l, i), orig: l.pt[i] <= l.yb })) };
  };
  // More than one and a half people to a room, the front room counted: grandmother is on the couch. Pure.
  ST.crowded = (h) => { if (h.m.length < 5 || h.pl < 0) return false; const T = ST.T, l = T.L[h.pl]; return l.k === 'home' && !!l.pt && h.m.length > 1.5 * (beds(T, l) + 1); };
  // A house with no heat in the cold months, or with the wet coming in: more sickness (health(), sim2.js).
  ST.coldRisk = (p, C) => {
    const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (!l || !l.br) return 1;
    return l.k !== 'home' ? 1 : isBr(l.br, FURN) && COLD[C.m] ? 1.4 : isBr(l.br, ROOF) || isBr(l.br, PIPE) ? 1.15 : 1;
  };

  // The part whose giving out left it that way, for what the sickness cites (sim2.js riskWhy): the furnace, else the wet. -1: none.
  ST.coldEv = (p, C) => {
    const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (!l || !l.br || l.k !== 'home' || !(ST.coldRisk(p, C) > 1.3)) return -1;
    const b = l.br.find((x) => x[0] === FURN); return b && okE(T, b[2]) ? b[2] : -1;
  };

  // What brought this family to this house (kept for the last ten years of the past and in play): what a broken part cites
  // when no weather broke it. Only a move or a marriage counts (BROUGHT), within three months of the day they came (l.wy, else
  // h.since), and never a secret; with none of that on record, the founding of the town. ST.settle takes the last family's away.
  const welcome17 = ST.welcome;
  ST.welcome = (h, cause, rate) => {
    const r = welcome17(h, cause, rate);
    if (rate == null && cause > 0 && h.pl >= 0) { const T = ST.T, l = T.L[h.pl]; if (l.k === 'home' && okE(T, cause)) { ST.kset(l, 'pe').pe = cause; ST.kdel(l, 'mw'); if (!deep(T)) X.hold(cause); } }
    return r;
  };
  const BROUGHT = ST.BROUGHT = { boughthome: 1, builthome: 1, arrived: 1, returned: 1, movedin: 1, movedout: 1, newhouse: 1, displaced: 1, rebuilt: 1, foreclosed: 1, homeplace: 1, wedding: 1, divorce: 1, separated: 1 };
  const cameBy = (T, h, l) => {
    if (okE(T, l.pe) && T.ei[l.pe].w.some((id) => h.m.indexOf(id) >= 0)) return l.pe;
    const wy = l.wy && l.wy.length ? l.wy[l.wy.length - 1] : null, d = wy && wy[1] > 0 ? wy[1] : h.since || 0, E = T.E;
    if (d > 0 && l.pe !== 0) {
      let a = 0, z = E.length; while (a < z) { const m = (a + z) >> 1; if (E[m].d < d - 90) a = m + 1; else z = m; }
      let b = null, bv = 1e9; for (let i = a; i < E.length && E[i].d <= d + 90; i++) { const e = E[i]; if (!BROUGHT[e.k] || (e.x && e.x.s) || !e.w.some((id) => h.m.indexOf(id) >= 0)) continue; const v = Math.abs(e.d - d) + (e.p === l.i ? 0 : 5); if (v < bv) { bv = v; b = e; } }
      ST.kset(l, 'pe').pe = b ? b.i : 0; // (0: looked for once and not on record)
      if (b) return b.i;
    }
    return T.foundEv;
  };
  ST.cameBy = cameBy;
  // The gutters left all winter (the list on the fridge, S16-C, D8): the water gets under the roof and into the basement.
  ST.gutterLeft = (h, p) => { const T = ST.T, l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || !l.pt || l.k !== 'home') return; l.pt[ROOF] = Math.max(l.yb, l.pt[ROOF] - 3); l.pt[FURN] = Math.max(l.yb, l.pt[FURN] - 2); ST.kset(l, 'cd').cd = r1(Math.max(0, l.cd - 1)); };
  // Nobody looked at the furnace before the cold: two years off it.
  ST.furnaceLeft = (h) => { const T = ST.T, l = h.pl >= 0 ? T.L[h.pl] : null; if (l && l.pt && l.k === 'home') l.pt[FURN] = Math.max(l.yb, l.pt[FURN] - 2); };
  // What a story about a broken part cites: the part giving out, else (small news, forgotten since) what brought them here.
  const partEv = (T, h, l, b) => (okE(T, b[2]) ? b[2] : cameBy(T, h, l));
  // Something that comes of an event of this same day comes after it (its hour), never before; any other day, any hour.
  const later = (T, i) => { const e = T.ei[i]; return e && e.d === ST.C.day && e.h != null ? Math.min(23, e.h + 2) : undefined; };
  // The work somebody did last goes again within two years (D82): the owner thinks less of whoever did it.
  const AGAIN = 730;
  const again = (T, h, l, i, ad, f, c, x, hr) => {
    const q = f[1] >= 0 ? P(f[1]) : null, y = { pt: i, y: l.pt[i], by: f[1] < 0 ? f[1] : here(q) ? 0 : -3 }; if (x.sn) y.sn = x.sn;
    if (!ST.coarse) for (let n = T.E.length - 1; n >= 0 && T.E[n].d >= f[2]; n--) { const e = T.E[n]; if (e.k === 'gotfixed' && e.p === l.i && e.x.pt === i) { y.cw = e.i; break; } }
    if (q && q !== ad && here(q)) { ST.bump1(ad, q, -10, -8); const s = shopOf(T); if (s && q.job && q.job.pl === s.i) s.biz.q = Math.max(10, s.biz.q - 2); }
    return ev('fixedagain', q && q !== ad && here(q) ? [ad.id, q.id] : [ad.id], { m: 1, p: l.i, h: hr, c: c, x: y, f: -1 });
  };
  // A part gives out. o: { c: the cold snap, m, x }.
  const fail = (T, h, l, i, ad, o) => {
    const x = Object.assign({ pt: i, y: l.pt[i] }, l.pt[i] <= l.yb ? { o: 1 } : null, o.x), f = l.pf && !x.hl ? pfOf(l, i) : null, c = [o.c > 0 ? o.c : cameBy(T, h, l)];
    const e = f && ST.C.day - f[2] < AGAIN ? again(T, h, l, i, ad, f, c, x, o.h) : ev('partfail', [ad.id], { m: o.m || 1, p: l.i, h: o.h, c: c, x: x, f: -1 });
    const b = [i, ST.C.day, e, 0]; if (!l.br) ST.kset(l, 'br').br = []; l.br.push(b); return b;
  };
  // A new part: the house looks better for it at once.
  const renew = (T, l, i) => {
    const b = isBr(l.br, i); if (b) { const e = T.ei[b[2]]; if (e && e.keep === 2) e.keep = 0; l.br.splice(l.br.indexOf(b), 1); if (!l.br.length) ST.kdel(l, 'br'); }
    l.pt[i] = ST.C.y; ST.kset(l, 'cd').cd = r1(Math.min(100, l.cd + D.PARTS[i][4] * 0.9));
  };
  // The council has the worst of a house put right (eyesoreDone, sim7.js): the n parts furthest gone.
  ST.houseRedo = (l, n) => {
    const T = ST.T, lf = lifeNow(T, l), now = yNow(ST.C);
    [0, 1, 2, 3, 4, 5, 6].map((i) => [i, isBr(l.br, i) ? 9 : (now - l.pt[i]) / lf[i]]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n).forEach((x) => { renew(T, l, x[0]); kept(l, x[0], -1, 75); });
  };
  // ---------- Who fixes it (D82) ----------
  // A broken part is fixed by somebody with a name: whoever at home is good at it (hobby skill over 50), family in another
  // house, a next-door neighbor who likes them (both a favor owed), the town's plumbing and heating shop (a 'trades' shop:
  // they go on its list), a side shop in somebody's yard, or a man from Milford. How well they do it is kept with the part.
  const kept = (l, i, who, q) => { const v = [i, who, ST.C.day, Math.round(q)], a = l.pf || (ST.kset(l, 'pf').pf = []); for (let n = 0; n < a.length; n++) if (a[n][0] === i) { a[n] = v; return; } a.push(v); };
  const hasBuild = (p) => ST.tal(p).some((t) => t[0] === 'building');
  const ROLE = (i) => (D.PARTS[i][5] === 'engine' ? 'plumber' : 'roofer');
  const skillOf = (p, i) => Math.min(100, Math.max((p.hb && p.hb[D.PARTS[i][5]]) || 0, p.job && p.job.role === ROLE(i) ? p.js || 40 : 0) + (p.tl > 40 && hasBuild(p) ? 10 : 0));
  const shopOf = ST.tradesShop = (T) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'trades' && l.biz && !l.biz.closed) return l; } return null; };
  // How likely somebody opening a shop makes it this one: good with their hands, more so with a gift for building (D14).
  ST.tradesFor = (p) => (0.15 + (p.hb && Math.max(p.hb.wood || 0, p.hb.engine || 0) > 45 ? 0.3 : 0)) * (hasBuild(p) ? (p.tl > 60 ? 3 : 2) : 1);
  // Everybody who works there and is up to it today: the owner and the crew. The plumber does the heat, the lights and the
  // water, the roofer what is made of wood; whoever is better at it otherwise.
  const crewOf = (l) => { const a = l.biz.staff.map(P); if (l.own >= 0) a.unshift(P(l.own)); return a.filter((p) => here(p) && !p.jail && !ST.laidUp(p)); };
  const proQ = (p, i) => Math.max(p.js || 40, skillOf(p, i));
  const workerFor = (l, i) => { let b = null, bv = -1; crewOf(l).forEach((p) => { const v = proQ(p, i) + (p.job && p.job.role === ROLE(i) ? 25 : 0); if (v > bv) { bv = v; b = p; } }); return b; };
  ST.tradesWorker = workerFor;
  // The parts (a bit under half the price) go over the hardware store's counter; the work is paid to whoever does it.
  // from: the household that pays, or null for the bank.
  const pay1 = (from, amt, why) => { if (from) ST.mv('h', from, 'out', null, amt, 'repairs'); else ST.bankIn(-amt); };
  const partsPaid = (T, from, v) => { pay1(from, v); const hw = ST.firstLot('hardware'); if (hw && hw.biz && !hw.biz.closed) { ST.mv('in', null, 'b', hw, v, 'repairs'); ST.kset(hw.biz, 'rin').rin = (hw.biz.rin || 0) + v; X.shopIn(hw, v); } else T.leak += v; };
  const workPaid = (T, from, v, shop, hh) => {
    if (shop) { if (from) ST.mv('h', from, 'b', shop, v, 'repairs'); else { ST.bankIn(-v); ST.mv('in', null, 'b', shop, v, 'repairs'); } ST.kset(shop.biz, 'rin').rin = (shop.biz.rin || 0) + v; X.shopIn(shop, v); }
    else if (hh) { if (from) ST.mv('h', from, 'h', hh, v, 'repairs'); else { ST.bankIn(-v); ST.mv('in', null, 'h', hh, v, 'repairs'); } }
    else { pay1(from, v); T.leak += v; }
  };
  const priceOf = (i) => { const c = Math.round(D.PARTS[i][3] * (0.85 + rnd() * 0.3) / 50) * 50; return [Math.round(c * 0.45), c - Math.round(c * 0.45)]; }; // [the parts, the work]
  // Fixed: who (a person, or -1, -2), how ('own', 'kin', 'nb', 'shop', 'side', 'mil', 'crew'), how well. The failure is kept
  // as a weak cause (x.cw: shown while it is remembered, never kept for this).
  const fixed = (T, h, l, b, ad, who, how, q, st) => {
    const i = b[0], pe = b[2], p = who && who.id != null ? who : null, x = { pt: i, by: how }; if (okE(T, pe)) x.cw = pe; if (st) x.st = st;
    renew(T, l, i); kept(l, i, p ? p.id : who, q);
    const e = ev('gotfixed', !p ? [ad.id] : how === 'own' ? [p.id] : [ad.id, p.id], { m: 1, p: l.i, h: later(T, pe), c: [cameBy(T, h, l)], x: x, f: 1 });
    if (how === 'kin' || how === 'nb') { X.owe(p, ad, e); ST.bump(ad, p, 4, 4); }
    return e;
  };
  // At home, whoever has the hands for it.
  const handyIn = (h, i, over) => { let b = null, bv = over; for (let n = 0; n < h.m.length; n++) { const q = P(h.m[n]), v = skillOf(q, i); if (v > bv && age(q) >= 16 && age(q) < 72 && here(q)) { bv = v; b = q; } } return b; };
  // Family in another house first (a brother-in-law counts), else a next-door neighbor who likes them.
  const helper = (T, h, ad, i) => {
    const able = (q, over) => here(q) && q.hh !== h.i && !q.jail && !ST.laidUp(q) && age(q) >= 18 && age(q) < 70 && !(i === 0 && ST.noLadder(q)) && skillOf(q, i) > over, sp = ad.sp >= 0 && here(P(ad.sp)) ? P(ad.sp) : null;
    let b = null, bv = 0;
    for (let n = 0; n < T.live.length; n++) {
      const q = T.P[T.live[n]]; if (!q.hb || q.hh === h.i || !able(q, 50)) continue;
      if (!ST.kin(ad, q) && !(sp && ST.kin(sp, q))) continue; if (ST.aff(q, ad) < -5 || ST.aff(ad, q) < -5) continue;
      const v = skillOf(q, i) + ST.aff(q, ad); if (!b || v > bv) { bv = v; b = q; }
    }
    if (b) return [b, 'kin'];
    const nb = ST.nbAdults(ad); for (let n = 0; n < nb.length; n++) { const q = nb[n]; if (!able(q, 40) || !(ST.aff(q, ad) > 20)) continue; const v = skillOf(q, i) + ST.aff(q, ad); if (!b || v > bv) { bv = v; b = q; } }
    return b ? [b, 'nb'] : null;
  };
  // The best of the side shops for this: never somebody without the hands for it, somebody the owner has no use for, or
  // whoever did it last at this house when it is broken again.
  const sideOf = (T, i, l, ad) => {
    const w = D.PARTS[i][5] === 'engine' ? ST.SIDEK.engine : ST.SIDEK.wood, f = pfOf(l, i); let b = null, bv = -1;
    for (let n = 0; n < T.L.length; n++) { const s = T.L[n].side; if (!s || s.k !== w) continue; const q = P(s.by); if (!here(q) || q.ill || skillOf(q, i) < 35 || ST.aff(ad, q) < -5 || (f && f[1] === q.id && ST.C.day - f[2] < 2 * AGAIN)) continue; const v = skillOf(q, i) + ST.aff(ad, q) / 4; if (v > bv) { bv = v; b = q; } }
    return b;
  };
  // What gets looked at first: heat, water, the roof, the wiring, then what only shows.
  const FIRST = [FURN, PIPE, ROOF, WIRE, 5, 6, 4], WLMAX = 12, WLROOF = 3;
  const onList = (s, h, i) => { const w = s && s.biz.wl; if (w) for (let n = 0; n < w.length; n++) if (w[n][0] === h.i && w[n][1] === i) return w[n]; return null; };
  // Somebody comes and is paid for all of it: the shop's list (now: the bank's money is in hand, so they come first), a side
  // shop, else a man from Milford. Returns false when the list is full and nobody else will come this month.
  const crewJob = (T, h, l, b, ad, from, pr) => {
    const st = ST.pick(D.CREWS), c = Math.round((pr[0] + pr[1]) * 0.7); partsPaid(T, from, Math.round(c * 0.3)); workPaid(T, from, c - Math.round(c * 0.3)); if (from && from === h) ST.kset(h, 'fix').fix = (h.fix || 0) + c;
    fixed(T, h, l, b, ad, -2, 'crew', 25 + ri(21), st);
  };
  const hire = (T, h, l, b, ad, from, pr, now) => {
    const i = b[0], s = shopOf(T), w = s ? workerFor(s, i) : null, own = from && from === h;
    if (s && w && !now && w.hh !== h.i) {
      const wl = s.biz.wl || []; let rf = 0; if (i === ROOF) for (let n = 0; n < wl.length; n++) if (wl[n][1] === ROOF) rf++;
      if (wl.length < WLMAX && (rf < WLROOF || !hailAgo(T, 150))) { wl.push([h.i, i, ST.C.day]); ST.kset(s.biz, 'wl').wl = wl; return true; }
      // The list is full, after a storm (three roofs ahead is most of a month's wait): a crew from out of state takes the job, cheap
      // and quick, or they wait.
      if (!hailAgo(T, 150) || !ch(0.5)) return false; crewJob(T, h, l, b, ad, from, pr); return true;
    }
    let sd = s && w && now ? null : sideOf(T, i, l, ad);
    // No shop in town, and a storm has been through: a side shop does a roof every two weeks, Milford has roofs of its own,
    // and the crews come knocking. Most have to wait a month and ask again.
    if (i === ROOF && !(s && w) && !now && hailAgo(T, 150)) {
      if (sd && T.L.some((x) => x.pf && x.pf.some((f) => f[0] === ROOF && f[1] === sd.id && ST.C.day - f[2] < 14))) sd = null;
      if (!sd) { if (ch(0.35)) { crewJob(T, h, l, b, ad, from, pr); return true; } if (!ch(0.3)) return false; }
    }
    const sh = sd ? HH(sd) : null; partsPaid(T, from, pr[0]);
    if (s && w && now) { workPaid(T, from, pr[1], s); fixed(T, h, l, b, ad, w, 'shop', proQ(w, i)); }
    else if (sd && sh && sh !== h) { workPaid(T, from, pr[1], null, sh); fixed(T, h, l, b, ad, sd, 'side', Math.max(35, skillOf(sd, i))); }
    else { workPaid(T, from, pr[1]); fixed(T, h, l, b, ad, -1, 'mil', 60 + ri(36)); }
    if (own && !now) ST.kset(h, 'fix').fix = (h.fix || 0) + pr[0] + pr[1];
    return true;
  };
  // How long one roof keeps them: a week with three on it, two weeks with fewer. Pure.
  ST.roofDays = (s) => (crewOf(s).length >= 3 ? 7 : 14);
  // Tuesdays: each of the crew takes one job off the list. A roof is a week's work or two (b.wr: the day they are done with
  // the one they are on), it takes one of them that whole time, and they do one at a time. Who goes first: family, the same church, the ones with the money
  // in hand, whoever they like, and a house with no heat in the cold or no water.
  ST.hook('day', (C) => {
    if (C.dow !== 2) return; const T = ST.T, s = shopOf(T); if (!s || !s.biz.wl || !s.biz.wl.length) return;
    const boss = s.own >= 0 ? P(s.own) : null, crew = crewOf(s), at = (w) => { const h = T.H[w[0]]; return h && !h.gone && h.pl >= 0 && h.m.length && T.L[h.pl].k === 'home' ? T.L[h.pl] : null; };
    const L = s.biz.wl.filter((w) => { const l = at(w); return l && l.br && isBr(l.br, w[1]); });
    const on = (s.biz.wr || 0) > C.day, gr = GREEN(C); let hands = crew.length - (on ? 1 : 0), roof = on;
    const go = X.ranked(L.filter((w) => gr || (w[1] !== 4 && w[1] !== 5)), (w) => { const h = T.H[w[0]], a = ST.adults(h)[0]; if (!a) return -99; return (boss ? (ST.kin(boss, a) ? 30 : 0) + (ST.cgOf(boss) >= 0 && ST.cgOf(boss) === ST.cgOf(a) ? 10 : 0) + ST.aff(boss, a) / 2 : 0) + (h.sav > 4000 ? 10 : 0) + (w[1] === PIPE || (w[1] === FURN && COLD[C.m]) ? 25 : 0) + (C.day - w[2]) / 2; }, 15);
    go.forEach((w) => {
      if (hands < 1 || (w[1] === ROOF && roof)) return; hands--;
      L.splice(L.indexOf(w), 1); const h = T.H[w[0]], l = at(w), i = w[1], b = isBr(l.br, i), ad = ST.adults(h)[0], k = workerFor(s, i); if (!ad || !k) return;
      const lh = h.own ? h : ST.lordHH(l, h), pr = priceOf(i); if (lh && lh.sav < pr[0] + pr[1]) return; // (it can't be paid for any longer: off the list)
      partsPaid(T, lh, pr[0]); workPaid(T, lh, pr[1], s); if (h.own) ST.kset(h, 'fix').fix = (h.fix || 0) + pr[0] + pr[1];
      if (i === ROOF) { roof = true; ST.kset(s.biz, 'wr').wr = C.day + ST.roofDays(s); }
      fixed(T, h, l, b, ad, k, 'shop', proQ(k, i));
    });
    if (L.length) s.biz.wl = L; else ST.kdel(s.biz, 'wl');
  });
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => { if (pl.biz) { ST.kdel(pl.biz, 'wl'); ST.kdel(pl.biz, 'wr'); } return c0(pl, causes, kind, red); }; } // (a list goes with its shop)

  // One broken part a month gets its chance. The work is paid out of what is put by (the family then lives on less until it
  // is made up: h.fix, X.hhMoney, sim4.js), or somebody who owes a favor comes over, or the bank is asked, or it is left.
  // only: that part and no other (a leaking roof once the insurance man has been, D96). Paint and porches wait for April to October.
  const GREEN = (C) => C.m >= 3 && C.m <= 9;
  const mend = (T, h, l, ad, only) => {
    const s = shopOf(T), gr = GREEN(ST.C); let b = null; for (let n = 0; n < N && !b; n++) { if (only != null ? FIRST[n] !== only : !gr && (FIRST[n] === 4 || FIRST[n] === 5)) continue; const x = isBr(l.br, FIRST[n]); if (x && !onList(s, h, x[0])) b = x; else if (x && x[0] === ROOF && scam(T, h, l, x, ad)) return; } if (!b) return;
    const i = b[0], fresh = b[1] >= ST.C.day - 31 || (ST.C.m === 3 && (i === 4 || i === 5)), need = i <= PIPE, pr = priceOf(i), cost = pr[0] + pr[1];
    if (i === ROOF && scam(T, h, l, b, ad)) return;
    if (!h.own) {
      // The landlord: a kind or sharp one sees to it, the bank about half the time (S3-B, R48).
      const lh = ST.lordHH(l, h), lord = lh ? ST.adults(lh)[0] : null, v = lord ? (lord.t[TR.kind] + lord.t[TR.wit]) / 200 : 0.4;
      if ((!lh || lh.sav > cost + 2000) && ch(fresh ? v : v * 0.25) && hire(T, h, l, b, ad, lh, pr)) return;
      left(T, h, l, b, ad, lord ? lord.id : -2); return;
    }
    const hand = handyIn(h, i, 50);
    // An owner over 72 with nobody handy at home, or one drinking hard, puts it off (S3-C, R50).
    const slow = (age(ad) > 72 && !hand) || ad.drink >= 2, will = (need ? (fresh ? 0.9 : 0.5) : fresh ? 0.45 : 0.12) * (slow ? 0.3 : 1) * ST.steadyX(ad), all = h.sav > cost + (need ? 800 : 5000);
    if (h.sav > pr[0] + (need ? 300 : 2500)) {
      if (!ch(only != null ? 0.95 : will)) { if (slow && need && !b[3]) left(T, h, l, b, ad, null, 1); return; }
      const f = hand ? [hand, 'own'] : age(ad) > 75 && !all ? null : helper(T, h, ad, i);
      if (f && (hand || ch(0.2 + f[0].t[TR.kind] / 200))) { partsPaid(T, h, pr[0]); ST.kset(h, 'fix').fix = (h.fix || 0) + pr[0]; fixed(T, h, l, b, ad, f[0], f[1], skillOf(f[0], i)); return; }
      if (all) { hire(T, h, l, b, ad, h, pr); return; }
    }
    const k = D.PARTS[i][5], o = ad.fv ? X.owedBy(ad, (q) => q.hh !== h.i && q.hb && q.hb[k] > 40 && age(q) < 70) : null;
    if (o && ch(0.35)) { X.callIn(ad, o, 'came over and fixed the ' + D.PARTS[i][0], [partEv(T, h, l, b)]); renew(T, l, i); kept(l, i, o.id, skillOf(o, i)); return; }
    if (age(ad) > 75 && !hand && ch(0.3)) { const q = ST.oldFix(h, l, ad); if (q) { renew(T, l, i); kept(l, i, q.id, skillOf(q, i)); return; } }
    if (need && !b[3] && !(h.why.denied != null && T.ei[h.why.denied] && ST.C.day - T.ei[h.why.denied].d < 365) && h.sav > -2500) {
      if (X.bankAsk(ad, cost, 'repair', partEv(T, h, l, b))) {
        const mi = X.bankMgr(), e = !deep(T) && mi >= 0 && mi !== ad.id ? ev('loan', [mi, ad.id], { m: 2, h: later(T, b[2]), c: [partEv(T, h, l, b)], p: l.i, x: { amt: cost, bank: 1, pt: i } }) : -1;
        ST.mv('in', null, 'h', h, cost, 'bankloan'); X.bankLend(h, ad, cost, 36, 'repair', e); hire(T, h, l, b, ad, h, pr, 1); return;
      }
    }
    left(T, h, l, b, ad);
  };
  // Left broken: a bucket in the hall, a space heater by the bed. ld: the landlord who has not come (-2 the bank).
  const left = (T, h, l, b, ad, ld, sl) => {
    if (b[3]) return; b[3] = 1;
    if (ld != null) h.ten = clamp(h.ten + 5, 0, 100);
    if (deep(T)) { const e = T.ei[b[2]]; if (b[0] === FURN && e && !e.keep) e.keep = 2; return; } // (kept until it is fixed: a fire may come of it)
    ev('leftbroken', ld != null && ld >= 0 ? [ad.id, ld] : [ad.id], { m: 1, p: l.i, h: later(T, b[2]), c: [partEv(T, h, l, b)], x: ld != null ? { pt: b[0], ld: 1 } : sl ? { pt: b[0], sl: 1 } : { pt: b[0] }, f: -1 });
  };
  // Storms of the last month, from the weather log.
  const stormy = (T) => { const w = T.wxl || ''; for (let i = Math.max(0, w.length - 30); i < w.length; i++) if (w.charCodeAt(i) === 116) return true; return false; };
  // Each month a lived-in house is looked over (house(), sim4.js, on the household's own day): parts past their life may
  // give out (the furnace in the cold months, the roof after a storm, windows in winter, the rest any time), broken ones
  // get their chance, and the condition follows.
  ST.houseMonth = (h, l, ad) => {
    const T = ST.T, C = ST.C;
    if (l.sd != null) { ST.houseCatchUp(l, C.day); ST.kdel(l, 'sd'); }
    let lf = lifeNow(T, l); const now = yNow(C), pt = l.pt;
    if (ad) {
      mowMonth(T, h, l);
      // What nobody was there to see break, the new family finds.
      if (l.br) for (let n = 0; n < l.br.length; n++) if (!l.br[n][2]) { const b = l.br[n]; b[2] = ev('partfail', [ad.id], { m: 1, p: l.i, c: [cameBy(T, h, l)], x: { pt: b[0], y: pt[b[0]], mt: 1 }, f: -1 }); b[1] = C.day; }
      for (let i = 0; i < N; i++) {
        const a = now - pt[i], f = l.pf ? pfOf(l, i) : null, poor = f && f[3] < 60 && C.day - f[2] < AGAIN && C.day - f[2] > 30 && a <= lf[i]; // (a cheap job may go again long before its time)
        if ((!poor && ((!f && a <= D.PARTS[i][1]) || a <= lf[i])) || isBr(l.br, i)) continue;
        const odds = i === FURN ? (COLD[C.m] ? 0.12 : 0) : i === ROOF ? (stormy(T) ? 0.16 : 0) : i === 6 ? (C.m <= 1 || C.m === 11 ? 0.14 : 0) : i === 4 ? (GREEN(C) ? 0.15 : 0) : i === 5 ? 0.06 : 0.035;
        if (odds && ch(poor ? odds * (60 - f[3]) / 200 : odds)) { fail(T, h, l, i, ad, { x: null }); break; }
      }
      if (l.br) {
        const c0 = COLD[C.m]; mend(T, h, l, ad);
        lf = lifeNow(T, l); const f = c0 && isBr(l.br, FURN), wet = isBr(l.br, ROOF) || isBr(l.br, PIPE);
        if (f || wet) { for (let n = 0; n < h.m.length; n++) { const q = P(h.m[n]); q.n[0] = Math.max(0, q.n[0] - 10); } h.ten = clamp(h.ten + 1, 0, 100); }
      }
      // A family short of room, with the money, builds one on.
      if (h.own && h.m.length > 4 && h.sav > 20000 && (l.add || 0) < 2 && age(ad) < 65 && ST.crowded(h) && ch(0.06)) {
        partsPaid(T, h, 2250); workPaid(T, h, 2750, shopOf(T)); ST.kset(l, 'add').add = (l.add || 0) + 1; ST.kset(l, 'cd').cd = r1(Math.min(100, l.cd + 4));
        if (!ST.coarse) ev('moment', [ad.id], { m: 1, p: l.i, x: { t: '{0} built a bedroom onto the back of the house. It was getting tight in there.', c: 'family' } });
      }
    }
    const tg = cdOfParts(l.pt, l.br, lf, now) - (h.own ? 0 : 5);
    ST.kset(l, 'cd').cd = r1(clamp(l.cd + (tg - l.cd) * 0.08, 0, 100));
  };
  // ---------- What a house shows the street (D84) ----------
  // ST.street(l, day): what anybody walking by would see, worked out from who lives there and the state of the house, never
  // stored but for l.mw = [day, who] (this summer somebody has taken on the mowing; gone in December and when the family
  // changes). Pure. Rows { k, ev: what it comes of (or -1), who, x }:
  //   grass   April to October: somebody over 70 deep in grief for a husband or wife, and nobody there to push a mower;
  //           a house empty two months
  //   lights  the Christmas lights are still up from the middle of January to the end of March, in a house with the blues
  //   smoke   a cold month and no smoke from the chimney: the furnace is broken and left, or everybody is away
  //   ramp, tarp, sale, paint, porch, hoop (a boy of 10 to 17; it rusts once he has grown up and gone)
  // whoever looks in on an old person who fell (sim8.js) goes a day sooner by the first three.
  const bySelf = (p, sp) => p.wid != null && !(p.sp >= 0 && here(P(p.sp))) ? ST.griefFor(p, sp) : 0;
  const pusher = (h, but) => { for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]), a = age(q); if (q !== but && a >= 12 && a < 75 && !q.ill && !q.jail) return true; } return false; };
  // Whoever it is that has let the yard go since the funeral, or null.
  const letGo = (T, h) => { for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (p.wid != null && age(p) > 70 && bySelf(p, p.wid) > 100 && okE(T, P(p.wid).dEv)) return pusher(h, p) ? null : p; } return null; };
  const mowing = (l) => { const m = l.mw, q = m ? P(m[1]) : null; return q && here(q) && !q.jail && !q.ill ? q : null; };
  ST.mowing = mowing;
  const LAME = { knees: 1, back: 1, arth: 1 };
  ST.street = (l, day) => {
    const T = ST.T, out = []; if (!l || l.k !== 'home' || !l.pt) return out; const c = ST.ymd(day == null ? T.day : day), h = l.hh.length ? T.H[l.hh[0]] : null, green = c.m >= 3 && c.m <= 9;
    if (!h) { if (green && l.v && T.day - l.v > 60) out.push({ k: 'grass', ev: -1, who: -1 }); if (l.sale && !l.hold) out.push({ k: 'sale', ev: -1, who: -1 }); }
    else {
      const w = green ? letGo(T, h) : null; if (w && !mowing(l)) out.push({ k: 'grass', ev: P(w.wid).dEv, who: w.id });
      else if (green && !w && !mowing(l)) { const q = ST.yardSick(T, h); if (q) out.push({ k: 'grass', ev: q.ill.ev, who: q.id, x: 'ill' }); } // (whoever keeps the yard is laid up: S21-A, D87)
      const ad = ST.adults(h)[0]; if (ad && ((c.m === 0 && c.d > 14) || c.m === 1 || c.m === 2) && (ad.low || ad.md < -25 || ad.grief > 60) && ST.hashK(T.seed, l.i, c.y, 'xmas') < 0.6) out.push({ k: 'lights', ev: ad.low && okE(T, ad.why.low) ? ad.why.low : ad.grief > 60 && okE(T, ad.why.grief) ? ad.why.grief : -1, who: ad.id });
      if (c.m >= 10 || c.m <= 2) { const b = l.br ? isBr(l.br, FURN) : null; if (b && b[3]) out.push({ k: 'smoke', ev: okE(T, b[2]) ? b[2] : -1, who: -1 }); else if (h.m.length && h.m.every((i) => P(i).out && ST.isOut(P(i), T.day))) out.push({ k: 'smoke', ev: -1, who: -1, x: 'out' }); }
      for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]), hc = p.hc && age(p) >= 74 ? p.hc.find((a) => LAME[a[0]] && T.day - a[1] > 1826) : null, hip = p.ill && /^a broken (hip|leg)/.test(p.ill.k) && age(p) >= 65; if ((hc && ST.hashK(T.seed, p.id, 'ramp') < 0.6) || hip) { const e = hip ? p.ill.ev : hc[3]; out.push({ k: 'ramp', ev: okE(T, e) ? e : -1, who: p.id }); break; } }
    }
    if (l.br) for (let n = 0; n < l.br.length; n++) { const b = l.br[n], k = b[0] === ROOF ? 'tarp' : b[0] === 4 ? 'paint' : b[0] === 5 ? 'porch' : null; if (k) out.push({ k: k, ev: okE(T, b[2]) ? b[2] : -1, who: -1 }); }
    if (l.blk) out.push({ k: 'blocks', ev: -1, who: -1, x: l.blk }); // (S20-C, D88)
    // The hoop on the garage, up when a boy of the house is ten; the next family leaves it there to rust.
    if (ST.hashK(T.seed, l.i, 'hoop') < 0.55) {
      const boy = h ? h.m.map(P).find((p) => p.sex === 'm' && age(p) >= 10 && age(p) < 18) : null; let gone = null;
      if (!boy) (l.mk || []).forEach((m) => { if (m[0] === 'heights') m[3].forEach((i) => { const p = P(i); if (p && p.sex === 'm' && age(p) >= 18 && age(p) < 45 && (!h || h.m.indexOf(i) < 0)) gone = !gone || p.b > gone.b ? p : gone; }); });
      if (boy || gone) out.push({ k: 'hoop', ev: -1, who: (boy || gone).id, x: boy ? 0 : 1 });
    }
    return out;
  };
  // What would make somebody going by stop and knock: the tall grass, the cold chimney, the lights in March. Or null.
  const KNOCK = { grass: 1, smoke: 1, lights: 1 };
  ST.streetSign = (p) => { const h = ST.HH(p), l = h && h.pl >= 0 ? ST.T.L[h.pl] : null, s = l ? ST.street(l, ST.C.day) : null; if (s) for (let i = 0; i < s.length; i++) if (KNOCK[s[i].k]) return s[i]; return null; };
  // Once a month in the green half of the year, on the household's own day: a kind neighbor who likes them and has seen the
  // grass just does it, and keeps at it till the fall. A good turn (X.owe).
  const mowMonth = (T, h, l) => {
    const C = ST.C; if (l.mw && (C.m === 11 || C.day - l.mw[0] > 250)) { ST.kdel(l, 'mw'); return; } /* (250: it stood empty in December, S17-C) */ if (C.m < 3 || C.m > 8 || (h.m.length > 2 && !h.m.some((i) => P(i).ill))) return;
    const g = letGo(T, h), p = g || ST.yardSick(T, h); if (!p || mowing(l)) return;
    const nb = ST.nbAdults(p); let o = null, bv = 0; for (let i = 0; i < nb.length; i++) { const q = nb[i]; if (q.t[TR.kind] <= 60 || !(ST.aff(q, p) > 10) || age(q) >= 75 || q.ill || q.jail) continue; const v = q.t[TR.kind] + ST.aff(q, p); if (!o || v > bv) { o = q; bv = v; } }
    if (!o || !ch(0.3)) return;
    const e = ev('mowed', [o.id, p.id], { m: 1, p: l.i, h: 9 + ri(9), c: [g ? P(p.wid).dEv : p.ill.ev], x: g ? { w: C.m } : { w: C.m, il: 1 }, f: 2 });
    ST.kset(l, 'mw').mw = [C.day, o.id]; X.owe(o, p, e); ST.bump(p, o, 8, 6); p.n[2] = Math.min(100, p.n[2] + 6);
  };

  // An empty house settles a whole year at a time (X.catchUp, sim13.js: no dice, the same however often it is looked at):
  // parts past their life give out with nobody to see, and nobody paints it. Once a year (streets(), sim4.js) and when
  // somebody moves in.
  ST.emptyYear = (o, k, h) => {
    const T = ST.T, day = (k + 1) * 365, y = ST.year(day), lf = lifeNow(T, T.L[o.li]);
    for (let i = 0; i < N; i++) if (y - o.pt[i] > lf[i] && !isBr(o.br, i) && (h * (i * 7 + 13)) % 1 < 0.45) o.br.push([i, day, 0, 0]);
    o.cd = r1(clamp(o.cd + (cdOfParts(o.pt, o.br, lf, y) - 6 - o.cd) * 0.4, 0, 100));
  };
  ST.emptyHouse = (l, day) => ({ uid: 'h' + l.i, li: l.i, sd: l.sd != null ? l.sd : l.v || day, pt: l.pt, br: (l.br || []).slice(), cd: l.cd });
  ST.houseCatchUp = (l, day) => {
    if (!l.pt) return; const o = X.catchUp(ST.emptyHouse(l, day), day, ST.emptyYear, 365, null);
    ST.kset(l, 'sd').sd = o.sd; ST.kset(l, 'cd').cd = o.cd; if (o.br.length) ST.kset(l, 'br').br = o.br;
  };

  // ---------- The cold snap ----------
  // The first bitter night (ST.bitter, sim8.js) in ten days ('coldsnap', at 2 in the morning; a root: weather has no cause). On each night of it the
  // furnaces and pipes past their life may give out; how many did is kept on it (x.n, x.p).
  ST.hook('day', (C) => {
    if (!COLD[C.m]) return; const T = ST.T, w = T.wxl; if (!w || w.charCodeAt(w.length - 1) !== 99) return; // 'c'
    let run = 1; while (run < w.length && w.charCodeAt(w.length - 1 - run) === 99) run++;
    let e = -1;
    if (w.slice(-11, -run).indexOf('c') < 0 && run === 1) e = ev('coldsnap', [], { m: 2, h: 2, x: { t: Math.round(T.wx.lo) } });
    else for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 21; i--) if (T.E[i].k === 'coldsnap') { e = T.E[i].i; break; }
    if (e < 0) return;
    const x = T.ei[e].x, now = yNow(C), p1 = run === 1 ? 0.45 : 0.25;
    for (let li = 0; li < T.L.length; li++) {
      const l = T.L[li]; if (l.k !== 'home' || !l.hh.length || !l.pt) continue;
      const old = now - l.pt[FURN] > (l.pf ? 9 : 18), pip = now - l.pt[PIPE] > (l.pf ? 20 : 40); if (!old && !pip) continue;
      const F = lifeNow(T, l)[FURN], W = lifeNow(T, l)[PIPE], h = T.H[l.hh[0]], ad = ST.adults(h)[0]; if (!ad) continue;
      for (let n = 0; n < 2; n++) {
        const i = n ? PIPE : FURN; if (!(now - l.pt[i] > (n ? W : F)) || isBr(l.br, i) || !ch(n ? p1 * 0.7 : p1)) continue;
        x[n ? 'p' : 'n'] = (x[n ? 'p' : 'n'] || 0) + 1;
        fail(T, h, l, i, ad, { c: e, h: n ? 6 : 3, m: !deep(T) && (x.n || 0) + (x.p || 0) === 1 ? 2 : 1, x: { sn: run } });
      }
      if (l.br) mend(T, h, l, ad);
    }
  });

  // ---------- Hail, wind and the men who come after (D96) ----------
  // One storm day in thirty from April to August, never two within ten months: hail, or a straight wind, along a strip of
  // the map (a band of x by hash of the day). Older roofs in it fail, trucks are dented, limbs come down on what is left. A
  // root: weather has no cause. x: { n roofs, tr trucks, sts the streets (three at most), w 1 for wind, sz which size of
  // hail (the words), ins and paid: what the adjuster wrote checks for }.
  const hailAgo = (T, d) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - d; i--) if (T.E[i].k === 'hailstorm') return T.E[i]; return null; };
  ST.hail = () => {
    const T = ST.T, C = ST.C, now = yNow(C); if (hailAgo(T, 300)) return;
    let lo = 1e9, hi = -1e9; const homes = T.L.filter((l) => l.k === 'home' && l.pt); homes.forEach((l) => { if (l.x < lo) lo = l.x; if (l.x > hi) hi = l.x; });
    const w = (hi - lo) * 0.24, x0 = lo + ST.hashK(T.seed, C.day, 'hail') * (hi - lo - w), wind = ST.hashK(T.seed, C.day, 'wind') < 0.35, L = homes.filter((l) => l.x >= x0 && l.x <= x0 + w && l.hh.length);
    const hit = L.filter((l) => !isBr(l.br, ROOF) && ch(0.06 + 0.5 * Math.min(1, (now - l.pt[ROOF]) / lifeNow(T, l)[ROOF]))); if (hit.length < 2) return;
    let tr = 0; const hurt = []; L.forEach((l) => { ST.kset(l, 'cd').cd = r1(Math.max(0, l.cd - 5)); l.hh.forEach((i) => { const t = T.H[i].truck; if (t && !wind && ch(0.6)) { hurt.push(T.H[i]); tr++; } }); });
    const by = {}; hit.forEach((l) => { by[l.st] = (by[l.st] || 0) + 1; });
    const e = ev('hailstorm', [], { m: 3, h: 15 + Math.floor(ST.hashK(T.seed, C.day, 'hailh') * 5), x: { n: hit.length, tr: tr, sts: Object.keys(by).sort((a, b) => by[b] - by[a] || (a < b ? -1 : 1)).slice(0, 3) } }), x = T.ei[e].x;
    let dents = 0; hurt.forEach((h) => { const v = ST.vehHit(h, null, e, 2, '', 10, 5); if (v && dents < 5 && h.sav > 3000 && ST.hashK(T.seed, h.i, C.day, 'dents') < 0.3) { dents++; ST.toBay(v, h, e, 2, 260, 5); } }); // (what the hail did to them stays on them, S20-C; a few have it beaten out, S22-C)
    if (wind) x.w = 1; else x.sz = Math.floor(ST.hashK(T.seed, C.day, 'size') * 4);
    const hs = []; hit.forEach((l) => { const h = T.H[l.hh[0]], ad = ST.adults(h)[0]; if (!ad) return; fail(T, h, l, ROOF, ad, { c: e, h: T.ei[e].h, x: { hl: wind ? 2 : 1 } }); hs.push([h.i, l.i]); });
    ST.todo(C.day + 5 + ri(4), 'adjuster', { ev: e, hs: hs });
  };
  // A week later the insurance adjuster drives round: a house that is insured (more of them as the years go by, D.ERA ins,
  // and fewer where there is little put by) gets four fifths of a new roof, paid to whoever owns it.
  ST.TODO.adjuster = (t) => {
    const T = ST.T, e = T.ei[t.ev], ins = ST.WY(ST.C.y).ins; if (!e) return;
    t.hs.forEach((a) => {
      const h = T.H[a[0]], l = T.L[a[1]], o = h && !h.gone && h.pl === l.i ? (h.own ? h : ST.lordHH(l, h)) : null; if (!o) return;
      if (ST.hashK(T.seed, l.i, o.i, 'insured') > ins + (o.sav > 10000 ? 0.15 : o.sav < 1000 ? -0.25 : 0)) return;
      const v = Math.round(D.PARTS[ROOF][3] * 0.8 / 10) * 10; ST.mv('in', null, 'h', o, v, 'insurance'); e.x.ins = (e.x.ins || 0) + 1; e.x.paid = (e.x.paid || 0) + v;
    });
    // And the same week everybody with a hole in the roof is on the telephone about it: the shop's list fills up.
    t.hs.forEach((a) => { const h = T.H[a[0]], l = T.L[a[1]], ad = h && !h.gone && h.pl === l.i && l.br && isBr(l.br, ROOF) ? ST.adults(h)[0] : null; if (ad) mend(T, h, l, ad, ROOF); });
  };
  // A week or more with a tarp on the roof, and somebody knocks: a crew from out of state wants half up front. Whoever
  // is not careful with money may pay it, and that is the last anybody sees of them.
  const scam = (T, h, l, b, ad) => {
    if (!h.own || b[3] === 1 || ST.C.day - b[1] < 6 || (ad.t[TR.wit] >= 45 && age(ad) < 75) || h.sav < 1500) return false;
    const e = hailAgo(T, 150); if (!e || b[1] !== e.d || !ch(0.06 * (ST.TEST.scam || 1))) return false;
    const v = Math.round(D.PARTS[ROOF][3] * (0.3 + rnd() * 0.2) / 50) * 50; ST.mv('h', h, 'out', null, v, 'scammed'); b[3] = 1; h.ten = clamp(h.ten + 6, 0, 100); ad.n[3] = Math.max(0, ad.n[3] - 8);
    ev('scammed', [ad.id], { m: 2, p: l.i, c: [e.i], x: { n: v, st: ST.pick(D.CREWS) }, f: -2 });
    return true;
  };

  // ---------- A fire, from the spark to what was saved (D95) ----------
  // A house getting by on space heaters, or on wiring over 40 years old, burns a little easier (ST.firePick, sim7.js).
  const heater = (T, l) => { const b = l.br && COLD[ST.C.m] ? isBr(l.br, FURN) : null; return b && okE(T, b[2]) ? b : null; };
  ST.fireLean = (l) => (l.k !== 'home' || !l.pt ? 1 : (heater(ST.T, l) ? 12 : 1) * (ST.C.y - l.pt[WIRE] > 40 ? 1.3 : 1));
  // What started it, from the house itself: { k: the words, c: what it cites, wy: how old the wiring was }.
  ST.fireWhy = (l) => {
    const T = ST.T, C = ST.C; if (l.k !== 'home' || !l.pt) return { k: ST.pick(['old wiring', 'a kitchen fire', 'a lightning strike', 'a chimney fire']), c: [] };
    const wy = C.y - l.pt[WIRE], hb = heater(T, l), wb = isBr(l.br, WIRE), old = l.hh.length && T.H[l.hh[0]].m.some((id) => age(P(id)) > 70);
    const W = [['a kitchen fire', 2], ['old wiring', wy > 40 ? 2 + (wy - 40) / 8 + (wb ? 3 : 0) : 0], ['a space heater', hb ? 9 : 0],
      ['a chimney fire', COLD[C.m] && ST.hashK(T.seed, l.i, 'flue') < (old ? 0.6 : 0.3) ? 2.5 : 0], ['a lightning strike', C.m >= 3 && C.m <= 8 ? 0.8 : 0]];
    let r = rnd() * W.reduce((a, x) => a + x[1], 0), k = W[0][0]; for (let i = 0; i < W.length; i++) { r -= W[i][1]; if (r < 0) { k = W[i][0]; break; } }
    return { k: k, c: k === 'a space heater' ? [hb[2]] : k === 'old wiring' && wb && okE(T, wb[2]) ? [wb[2]] : [], wy: k === 'old wiring' ? wy : 0 };
  };
  // The siren (the volunteer fire department is the circle 'vfd', sim4.js: up to 14, its drills on Tuesdays). Each one
  // comes from wherever the day has them, unless they are out of town, sick, or too drunk to drive. x.t = [the minute the
  // siren went, how many came, of how many, the minute it was out], counted from the hour of the fire. The sooner the
  // first truck and the more hands, the less is lost.
  let bell = null;
  ST.fireBell = (l, ei) => {
    const T = ST.T, C = ST.C, e = T.ei[ei], g = X.group('vfd'); bell = { e: ei, ids: [], f: 1.2, min: 25 }; if (!g || g.m.length < 6) return;
    const hall = T.L[X.gplace(g)] || l, sp = e.x.sp ? 1 : 0, night = e.h >= 23 || e.h < 6, ids = [];
    for (let i = 0; i < g.m.length; i++) {
      const p = P(g.m[i]); if (!p || !here(p) || p.jail || p.ill || e.w.indexOf(p.id) >= 0) continue;
      const w = ST.whereIs(p, C.day, e.h); if (w.pl < 0) continue;
      if (p.drink >= 2 && (e.h >= 21 || e.h < 2)) continue;
      // Not everyone gets there: asleep through it, alone with the kids, on the line at the mill. Hashed, never rolled.
      if (ST.hashK(T.seed, p.id, 'siren', C.day) > 0.78 + (p.t[TR.nerve] - 60) / 250 - (T.L[w.pl].k === 'mill' ? 0.3 : 0) - (night ? 0.06 : 0)) continue;
      ids.push(p.id);
    }
    const n = ids.length, far = Math.hypot(l.x - hall.x, l.y - hall.y), snow = ST.shutOn && ST.shutOn(C.day, T) ? 5 : 0;
    const min = Math.max(3, Math.round(3 + far / 130 + (night ? 3 : 0) + Math.max(0, 9 - n) * 1.1 + snow - sp * 2 + ST.hashK(T.seed, l.i, 'truck', C.day) * 3)), f = clamp(0.62 + min * 0.055 - (n - 9) * 0.045, 0.5, 1.7);
    const at = Math.floor(ST.hashK(T.seed, l.i, 'bell', C.day) * 55);
    bell = { e: ei, ids: ids, f: f, min: min }; e.x.t = [at, n, g.m.length, at + min + Math.round(35 * f) + 8];
  };
  ST.fireCame = (l, e) => (bell && e && bell.e === e.i ? bell.ids : []);
  ST.fireOdds = (e, pan) => (!bell || bell.e !== e.i ? 0.5 : bell.ids.length < 2 ? 0.05 : clamp(0.3 + bell.ids.length * 0.05 + pan - (bell.min - 8) * 0.035, 0.08, 0.92));
  // What a fire costs: the plain loss, more or less by how fast they came; half when a neighbor saw it early (S4-B).
  ST.burned = (ei, n) => { const x = ST.T.ei[ei].x, f = bell && bell.e === ei ? bell.f : 1, v = Math.round(n * f * (x.sp ? 0.5 : 1) / 50) * 50; x.dm = (x.dm || 0) + v; return v; };
  // Somebody new on the volunteer fire company: a fire in the last year brings people in, else what brought them to town
  // or to be grown.
  ST.vfdJoin = (g, p) => {
    const T = ST.T, C = ST.C; let f = -1, own = -1;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 270; i--) if (T.E[i].k === 'fire') { f = T.E[i].i; break; }
    if (f < 0) for (let i = T.E.length - 1; i >= 0 && own < 0; i--) { const e = T.E[i], k = e.k; if ((k === 'arrived' || k === 'graduated' || k === 'returned' || k === 'founded') && (k === 'founded' || e.w.indexOf(p.id) >= 0)) own = e.i; if (e.d < p.b) break; }
    ev('vfdjoin', [p.id], { m: 1, p: X.gplace(g), h: 19, c: [f > 0 ? f : own > 0 ? own : g.ev], x: f > 0 ? { f: 1 } : null, f: 1 });
  };

  // ======================= S20-A: money in the pocket and the coffee can (D11), the short month (D90) =======================
  // p.pk: the cash somebody has on them. p.can: what they keep hidden at home, known to nobody else ("Only you know"). Both
  // in whole 1990 dollars, moved only through ST.mv (kinds 'p' and 'c'). While the town is played everybody who works here
  // is paid on the real payday (D.PAY): the pay goes into the household's savings (h.sav) less a pocket share of 5 to 15%.
  // X.hhMoney counts what the paydays brought (got) and what went to pockets (pk), so a month comes to the same as before.
  // T.pds: the day real paydays began (the first day played). The town's past keeps one sum a month and empty pockets.
  // h.pf: how much of the pocket money a home had room for last month (undefined: all of it). h.sm: the day of its last short month.
  // b.lp: [its 'latepay' event, the payday that was missed, the day it was made good]. p.ps: the first day of a week without
  // the usual place (no pocket money left). p.why.can: the event that started the coffee can. p.why.skip: the short month
  // they went without the doctor. The simulation reads all of it: any change here changes towns, raise ST.SIM.
  const pkBase = ST.pkBase = (T, p, day) => (p.st === 'commute' ? (T.econ && T.econ.rec ? 2190 : 2350) : p.st === 'retired' ? 1150 : p.st === 'home' ? 900 : p.st === 'jobless' && p.jl && day - p.jl < 180 ? 800 : day - p.b >= 6574 ? 400 : 0);
  // The old way was to hand over the pay envelope; somebody single, or on poor terms at home, keeps more of it. Pure.
  ST.pkRate = (p) => {
    let r = 0.1 - (p.t[TR.trad] - 50) / 1200; const s = p.sp >= 0 && !p.sep ? p.r[p.sp] : null;
    if (p.sp < 0) r += 0.02; else if (s && s[0] < 30) r += 0.03; return r < 0.05 ? 0.05 : r > 0.15 ? 0.15 : r;
  };
  const money = (n) => Math.max(0, Math.round(n));
  // What part of a month's pay this day brings at a place that pays by the week (Fridays), every other week (every other
  // Friday) or by the month (the last weekday of it); 0 on any other day. Pure.
  const payHow = ST.payHow = (k) => D.PAY[k] || 'w';
  ST.payday = (k, day) => {
    const how = payHow(k), c = ST.ymd(day);
    if (how === 'm') { const last = ST.ymd(day + 1).m !== c.m, l2 = c.dow === 5 && (ST.ymd(day + 2).m !== c.m || ST.ymd(day + 3).m !== c.m); return (last && c.dow > 0 && c.dow < 6) || l2 ? 1 : 0; }
    if (c.dow !== 5) return 0; return how === 'w' ? 12 / 52 : Math.floor(day / 7) % 2 === 0 ? 12 / 26 : 0;
  };
  const nextPay = (k, day) => { for (let d = day; d < day + 40; d++) if (ST.payday(k, d)) return d; return day; };
  // One person's pay for part of a month, brought home, with their own share kept back. (The same cuts as X.hhMoney.)
  const payOne = (T, p, l, f, sw, rec) => {
    const h = HH(p); if (!h || h.gone || p.stk || p.jail) return;
    let w = ST.wage(p) * f; if (sw) w *= 0.8; else if (rec && !l.biz.pub) w *= 0.93; w = Math.round(w); if (w <= 0) return;
    ST.mv('in', null, 'h', h, w, 'income'); const k = money(w * ST.pkRate(p) * (h.pf === undefined ? 1 : h.pf)); if (k) ST.mv('h', h, 'p', p, k, 'pocket');
  };
  ST.hook('day', (C) => {
    if (ST.coarse) return; const T = ST.T;
    if (T.pds === undefined) { // the first day played: everybody has something on them already
      ST.kset(T, 'pds').pds = C.day;
      for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]], h = HH(p); if (!h || C.day - p.b < 6574 || !here(p) || p.pk) continue; const n = Math.min(money((8 + ST.hashK(T.seed, p.id, 'pk') * 45)), money(h.sav * 0.02)); if (n) ST.mv('h', h, 'p', p, n, 'pocket'); }
    }
    const fri = C.dow === 5, eom = C.d >= 26 && ST.payday('school', C.day) > 0; if (!fri && !eom) return;
    const rec = !!(T.econ && T.econ.rec);
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i], b = l.biz; if (!b || b.closed || b.stk || !b.staff || !b.staff.length) continue;
      let f = ST.payday(l.k, C.day); const lp = b.lp; if (lp) { if (lp[1] === C.day) f = 0; else if (lp[2] === C.day) f += payHow(l.k) === 'w' ? 12 / 52 : 12 / 26; }
      if (!f) continue; const sw = l.i === T.millId && !!b.sw;
      for (let j = 0; j < b.staff.length; j++) { const p = T.P[b.staff[j]]; if (p.job && p.job.role !== 'owner') payOne(T, p, l, f, sw, rec); }
    }
  });
  // A week of pocket money: those not paid at a payday here draw theirs from the house; then the cigarettes, the gas, a
  // scratch ticket, the usual at the diner or the bar, and this and that. Not enough left for the usual: not this week, and
  // the shop's month is that much lighter (b.sx, ST.shelfMonth). (All of it was counted in the month's spending already.)
  ST.hook('week', (p) => {
    if (ST.coarse) return; const T = ST.T, h = HH(p); if (!h || T.pds === undefined) return; const day = ST.C.day;
    if (!(p.job && p.job.role !== 'owner')) {
      const b = p.job ? T.L[p.job.pl].biz : null, m = p.job ? (b.dw != null ? b.dw : ST.wage(p)) : p.stk ? 0 : pkBase(T, p, day);
      if (m > 0) { const k = money(m * ST.pkRate(p) * 12 / 52 * (h.pf === undefined ? 1 : h.pf)); if (k) ST.mv('h', h, 'p', p, k, 'pocket'); }
    }
    let c = p.pk, out = 0; if (p.ps > 0 && day >= p.ps + 7) p.ps = 0; if (c <= 0 && !p.rt) return;
    const take = (n) => { n = Math.min(n, c); c -= n; out += n; };
    if (ST.smokes(p)) take(8); if (h.truck && day - p.b >= 5844) take(5);
    if (ST.WY(ST.C.y).lottery >= 1 && day - p.b >= 6574 && ST.hashK(T.seed, p.id, 'scratch') < 0.3) take(2);
    if (p.rt) for (let i = 0; i < p.rt.length; i++) {
      const l = T.L[p.rt[i][0]]; if (!l || !l.biz || l.biz.closed || !ST.SERVES[l.k]) continue;
      const n = Math.round(ST.usualMonth(p, l) / 4.35 * (h.sav < 0 ? 0.5 : 1)); if (!n) continue;
      if (c >= n) take(n); else { p.ps = day + 1; ST.kset(l.biz, 'sx').sx = (l.biz.sx || 0) - n; }
    }
    if (c > 22) take(Math.round((c - 22) * (0.65 + rnd() * 0.3))); else if (c > 10) take(ri(6));
    if (out) ST.mv('p', p, 'out', null, out, 'pocketspent');
  });
  ST.pocketMonth = (h, mo) => { const f = mo.pkw > 0 ? Math.round(Math.min(1, mo.pk / mo.pkw) * 20) / 20 : 1; if (f >= 1) ST.kdel(h, 'pf'); else ST.kset(h, 'pf').pf = Math.max(0.2, f); };
  // Dead, gone or in jail (ST.dropRoles): what was in the pocket and the can goes to the house they were part of.
  ST.pocketEnd = (p) => {
    const h = HH(p), k = h && !h.gone ? 'h' : 'out', o = k === 'h' ? h : null; p.ps = 0;
    if (p.pk) ST.mv('p', p, k, o, p.pk, 'pocketback'); if (p.can) { ST.mv('c', p, k, o, p.can, 'canback'); delete p.why.can; }
  };

  // ---------- Paychecks that come late (D11) ----------
  // On the first of a month, after the families' books: an owner who can't meet Friday's payroll (ST.payShort, S19-B) or has had a bad month with less than twenty weeks' pay in the till (most of that is owed for goods), or the
  // mill on short weeks, may miss the next payday or the one after, once in ten months at most. It is made good a week later.
  // (S20-S21 review: with eight weeks' pay and two bad months nobody ever qualified while the town was played, in 90 years; now it
  // is one late payday in a town about every three years.)
  const LATEGAP = 300;
  ST.lateDue = (T, l) => { const b = l.biz; return !!b && !b.closed && !b.pub && !b.stk && b.staff.length > 1 && !(b.lp && ST.C.day - b.lp[1] < LATEGAP) && (l.i === T.millId ? !!b.sw : (l.own >= 0 && l.k !== 'farm' && b.red > 0 && b.cash < 20 * ST.payDue(l)) || ST.payShort(l)); };
  const lateOdds = (T, l) => (l.i === T.millId ? 0.1 : ST.payShort(l) ? 0.2 : l.biz.red > 1 ? 0.06 : 0.03);
  const lateWhy = (T, l) => {
    const b = l.biz; if (l.i === T.millId) return b.sw; if (b.tn && okE(T, b.tn[1])) return b.tn[1];
    const L = ST.hardCause(l); for (let i = 0; i < L.length; i++) if (okE(T, L[i])) return L[i]; return ST.eqRoot(T, l);
  };
  ST.hook('month', (C) => {
    const T = ST.T; for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (!l.biz || l.biz.pub || !ST.lateDue(T, l) || !ch(lateOdds(T, l) * (ST.TEST.late || 1))) continue;
      ST.todo(nextPay(l.k, C.day + 1 + ri(12)), 'latepay', { pl: l.i });
    }
  });
  ST.TODO.latepay = (t) => {
    const T = ST.T, C = ST.C, l = T.L[t.pl]; if (!l || !ST.lateDue(T, l)) return; const b = l.biz, o = l.own >= 0 ? P(l.own) : null, W = [];
    for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p.job && p.job.role !== 'owner' && here(p)) W.push(p); } if (!W.length) return;
    const e = X.hold(ev('latepay', (o ? [o.id] : []).concat(W.slice(0, 5).map((p) => p.id)), { m: 2, h: 16, p: l.i, c: [lateWhy(T, l)], x: { n: W.length }, f: -1 }));
    ST.kset(b, 'lp').lp = [e, C.day, C.day + 7]; const bar = ST.firstLot('bar'), seen = {};
    W.forEach((p) => {
      const h = HH(p); if (o) ST.bump1(p, o, -4, -6); if (!h || seen[h.i]) return; seen[h.i] = 1; h.ten = Math.min(100, h.ten + (h.sav < 6000 ? 5 : 2));
      // The first things left unpaid: the tabs (ST.shortEv, sim16.js), and Friday's beer goes on the one at the bar.
      if (h.sav < 25000 && bar && bar.biz && !bar.biz.closed && bar !== l && h.m.some((i) => T.P[i].drink >= 1 && C.day - T.P[i].b >= 7670)) { const n = 10 + ri(4) * 5; if (ST.tabRoom(bar, h, n)) ST.tabPut(bar, h, n, [e]); }
    });
  };

  // ---------- The coffee can (D11) ----------
  // Somebody not quite honest, or married to a drinker, with a money trouble on record, starts to put a tenth of their pocket
  // money away and says nothing. Once a month, with the household's books: the husband or wife may come across it.
  const canMax = (T, p) => 250 + Math.floor(ST.hashK(T.seed, p.id, 'can') * 1000), SPK = ['tight', 'broke', 'shortmonth', 'loan', 'unpaid', 'laidoff', 'fired', 'windfall', 'foreclosed', 'secondjob', 'latepay', 'bill', 'gambled'];
  const canWhy = (T, p, s, h) => {
    if (s.drink >= 2 && okE(T, s.why.drinking)) return s.why.drinking; if (okE(T, h.why.tight)) return h.why.tight; if (okE(T, h.why.broke)) return h.why.broke;
    let b = null; (p.mem || []).forEach((m) => { const e = T.ei[m[0]]; if (e && SPK.indexOf(e.k) >= 0 && (!b || e.d > b.d)) b = e; }); return b ? b.i : -1;
  };
  const atHome = (p, h) => { const s = p.sp >= 0 && !p.sep ? P(p.sp) : null; return s && s.hh === h.i && here(s) ? s : null; };
  // The can comes to light: found on a shelf, or somebody at the bank said a word (S22-B, D77: cz the 'leak').
  const canFound = ST.canFound = (p, s, h, cz) => {
    const T = ST.T, n = p.can, dr = s.drink >= 2 && ch(0.5), x = { s: 1, n: n }; if (T.ei[cz].k === 'leak') x.lk = 1; if (dr) x.dr = 1; if (h.truck && h.own) x.g = 1;
    const e = X.hold(ev('foundstash', [p.id, s.id], { m: 2, h: 19, p: h.pl, c: [cz], x: x, f: -1 }));
    ST.mv('c', p, dr ? 'out' : 'h', dr ? null : h, n, 'can'); delete p.why.can; h.ten = Math.min(100, h.ten + 10); ST.bump1(s, p, -8, -15); if (dr) ST.bump1(p, s, -12, -12);
    const g = 'grudge' + p.id, had = s.why[g]; s.why[g] = e; ST.argue(s, p, 'money'); if (had == null) delete s.why[g]; else s.why[g] = had;
  };
  ST.canMonth = (h, ad) => {
    const T = ST.T, C = ST.C; let on = false;
    for (let i = 0; i < ad.length; i++) {
      const p = ad[i]; if (!p.can) continue; on = true; const s = atHome(p, h);
      if (!s) { ST.mv('c', p, 'h', h, p.can, 'canback'); delete p.why.can; continue; } // nobody to hide it from
      if (p.can >= 60 && ch(s.t[TR.nosy] / 100 / 60 * (ST.TEST.can || 1))) {
        canFound(p, s, h, p.why.can);
        continue;
      }
      const m = p.job ? ST.wage(p) : pkBase(T, p, C.day), a = Math.max(3, money(m * ST.pkRate(p) * 0.1));
      if (p.can < canMax(T, p)) { if (ST.coarse || T.pds === undefined) { if (h.sav > -1000) ST.mv('h', h, 'c', p, a, 'can'); } else if (p.pk > a) ST.mv('p', p, 'c', p, a, 'can'); }
    }
    if (on || ad.length < 2 || !ch(0.0012 * (h.sav < 4000 ? 6 : h.sav < 9000 ? 3 : 1) * (ST.TEST.can || 1))) return; // (oftener where money is short)
    for (let i = 0; i < ad.length; i++) {
      const p = ad[i], s = atHome(p, h); if (!s || !(s.drink >= 2 || p.t[TR.honest] < 50)) continue; const c = canWhy(T, p, s, h); if (!(c > 0) || h.sav < 200) continue;
      p.why.can = X.hold(c); ST.mv('h', h, 'c', p, 20 + ri(5) * 10, 'can'); return;
    }
  };

  // ---------- The month that comes up short (D90) ----------
  // Nothing left to spend and little in the bank: the family chooses one way through, by who they are, who they have and the
  // decade. ST.SHORTWAYS, each { k: the word kept in the event (x.k), ok(h, ad, mo): null, or [how much it is like them, what
  // do() needs], do(h, ad, mo, what, x, e): what it costs them }. ('saved': the month's costs were paid in full above, and this
  // is the part of them the family did without.) A later part adds its own ways to the end of the list.
  const kinFor = (T, h, p) => {
    if (T.D.some((d) => !d.paid && !d.bad && d.bh === h.i)) return null; let b = null, bv = 45;
    ST.sibs(p).concat(p.pa, p.kids).forEach((id) => { const q = id >= 0 ? P(id) : null, qh = q && here(q) && q.hh !== h.i && age(q) >= 21 ? HH(q) : null; if (!qh || qh.sav < 5000) return; const v = q.t[TR.kind] * 0.6 + ST.aff(q, p) / 2 + Math.min(20, qh.sav / 2000); if (v > bv) { bv = v; b = q; } }); return b;
  };
  const LESS = [['beans', 0, 9999], ['walk', 0, 9999], ['heat', 0, 9999], ['phone', 1960, 2005], ['cable', 1985, 9999], ['milk', 0, 1985]];
  ST.SHORTWAYS = [
    { k: 'doctor', ok: (h, ad) => { const p = ad.find((q) => !q.ill && !(q.why.skip > 0) && ((q.hc && q.hc.length) || age(q) >= 50)); return p ? [28 + p.t[TR.nerve] / 5 + p.t[TR.trad] / 8, p] : null; }, do: (h, ad, mo, p, x, e) => { p.why.skip = e; ST.mv('in', null, 'h', h, 60, 'saved'); } },
    { k: 'kin', ok: (h, ad) => { const q = kinFor(ST.T, h, ad[0]); return q ? [46 - (ad[0].t[TR.nerve] - 50) / 3 + ST.aff(ad[0], q) / 8, q] : null; },
      do: (h, ad, mo, q, x, e) => { const T = ST.T, C = ST.C, p = ad[0], amt = 500 + ri(3) * 250; ST.mv('h', HH(q), 'h', h, amt, 'loan'); const l = ev('loan', [q.id, p.id], { m: 1, h: 20, x: { amt: amt, s: 1 }, c: [e] }); X.hold(l); T.D.push({ i: T.D.length, a: q.id, b: p.id, bh: h.i, amt: amt, d: C.day, ev: l, paid: 0, bad: 0 }); X.promise('pay', p, q, l, C.day + 1100, { amt: amt }); ST.bump(p, q, 6, 5); } },
    { k: 'tab', ok: (h, ad) => { const T = ST.T, i = ST.storeOf(T, h, 'grocery'), l = i >= 0 ? T.L[i] : null; return l && l.biz && !l.biz.closed && ST.tabRoom(l, h, 80) ? [ST.C.y < 1980 ? 52 : ST.C.y < 1995 ? 40 : 26, l] : null; }, do: (h, ad, mo, l, x, e) => { x.pl = l.i; ST.tabPut(l, h, 60 + ri(4) * 20, [e]); } },
    { k: 'overtime', ok: (h, ad) => { const p = millHand(ST.T, ad); return p ? [44 + p.t[TR.amb] / 5, p] : null; }, do: (h, ad, mo, p) => { ST.mv('in', null, 'h', h, 420, 'overtime'); if (p.bd !== null) p.bd[0] = Math.max(0, p.bd[0] - 50); p.n[0] = Math.max(0, p.n[0] - 10); } },
    { k: 'job2', ok: (h, ad) => (h.j2 || !ad.some((p) => ((p.job && p.job.role !== 'owner') || p.st === 'commute') && age(p) < 62) ? null : [24 + ad[0].t[TR.amb] / 3, ad]), do: (h, ad, mo, w, x, e) => { ST.secondJob(h, ad, e); if (h.j2) x.w = h.j2.w; } },
    { k: 'can', ok: (h, ad) => { const p = canHere(ad); return p ? [90, p] : null; }, do: (h, ad, mo, p, x) => { x.s = 1; x.n = p.can; ST.mv('c', p, 'h', h, p.can, 'can'); delete p.why.can; } },
    { k: 'less', ok: (h, ad) => [4 + ad[0].t[TR.trad] / 6, null], do: (h, ad, mo, w, x) => { const y = ST.C.y, L = LESS.filter((r) => y >= r[1] && y <= r[2] && (r[0] !== 'heat' || ST.C.m >= 9 || ST.C.m <= 3) && (r[0] !== 'walk' || h.truck) && (r[0] !== 'milk' || h.m.some((i) => age(P(i)) < 12))); x.v = L[ri(L.length)][0]; ST.mv('in', null, 'h', h, 90, 'saved'); } }
  ];
  const canHere = (ad) => { for (let i = 0; i < ad.length; i++) if (ad[i].can >= 100) return ad[i]; return null; };
  const millHand = (T, ad) => { const b = T.L[T.millId].biz; if (!b || b.closed || b.sw || b.stk || !b.shifts) return null; for (let i = 0; i < ad.length; i++) { const q = ad[i]; if (q.job && q.job.pl === T.millId && q.job.role !== 'owner' && age(q) < 62) return q; } return null; };
  ST.shortMonth = (h, ad, mo, mem) => {
    // (Over 9,000 put by and nobody sits down to choose what to go without, however big the hospital's bill: one family had 60,000.)
    const T = ST.T, C = ST.C, bills = mo.out + mo.heat + mo.fuel + mo.med + mo.bank; if (h.sav > 9000 || h.sav > bills * 3 || h.sav < -9000 || (h.sm !== undefined && C.day - h.sm < 720)) return;
    // Less in the bank than the month's bills. A home with somebody on the line at the mill, or with a coffee can in it, comes to the table
    // sooner, and while there is still something in the bank: there the extra shifts and the can are at hand. (S20-S21 review: in seven towns neither was ever chosen.)
    const k = canHere(ad) ? 2 : millHand(T, ad) ? 1 : 0; if (h.sav > bills * (k > 1 ? 3 : k ? 1.8 : 1) || (!k && mo.inc - mo.out > mo.out * 0.35 && h.sav > 0) || !ch((k > 1 ? 0.35 : k ? 0.12 : 0.035) * ST.shelfX(h) * (ST.TEST.short || 1))) return; // (a full shelf keeps most of them away: S21-B, D94)
    const c = ST.tightCause(h, mem, ad); if (!c) return;
    let best = null, bv = -1; const can = []; for (let i = 0; i < ST.SHORTWAYS.length; i++) { const w = ST.SHORTWAYS[i], r = w.ok(h, ad, mo); if (!r) continue; const v = r[0] + rnd() * 34; can.push([r[0], w.k]); if (v > bv) { bv = v; best = [w, r[1]]; } }
    const w = best[0], who = best[1] && best[1].hist ? P(best[1].own) : best[1] && best[1].b !== undefined && best[1].hh === h.i ? best[1] : ad[0], kin = w.k === 'kin' ? best[1] : null;
    const x = { k: w.k, y: c[0], sv: Math.round(h.sav), bl: Math.round(bills) }, o = can.filter((r) => r[1] !== w.k && r[1] !== 'can').sort((a, b) => b[0] - a[0]).slice(0, 2).map((r) => r[1]); if (o.length) x.o = o;
    const e = X.hold(ev('shortmonth', kin ? [who.id, kin.id] : [who.id], { m: 2, h: 20, p: h.pl, c: [c[1]], x: x, f: -1 }));
    ST.kset(h, 'sm').sm = C.day; w.do(h, ad, mo, best[1], T.ei[e].x, e);
  };
  // ======================= S20-B: things with a past (D89), moving day and estate sales (D93) =======================
  // T.thg: what people care about, { i, k, own, hist, ev, by, at }: k a kind in D.THING, own the person it belongs to (it is in
  // the house where they live, and goes where they go), hist up to six [person, from day, how they came by it] with the first
  // kept, ev what it was made for, by who made it or gave it (both only when there is one), at nothing while it is with its owner, else
  // ['p', day to have it back by, its 'pawned' event, dollars] in the pawn shop, ['s', day, event] stolen, ['l', day, -1, lot] left
  // behind in a basement (l.left is its number), ['g', day, event, how] gone for good. T.thn: the next number.
  // How: 0 had it from the start, 1 made for them or earned, 2 a will, 3 an estate sale, 4 a husband or wife who died, 5 given,
  // 6 bought from a neighbor, 7 found in the basement, 8 borrowed and never given back (S23-A: t.at ['b', day, event, who has it]). At most three a person and 400 in all. The simulation reads all of it.
  const THMAX = 400, MINE = 3;
  const things = (T) => T.thg || (ST.kset(T, 'thg').thg = []);
  ST.thingOf = (i) => { const L = ST.T.thg; if (L) for (let n = 0; n < L.length; n++) if (L[n].i === i) return L[n]; return null; };
  ST.thingsBy = (id) => { const L = ST.T.thg, o = []; if (L) for (let n = 0; n < L.length; n++) if (L[n].own === id && !L[n].at) o.push(L[n]); return o; };
  // What a household has: everything that belongs to somebody living in it.
  ST.thingsOf = (h) => { const T = ST.T, L = T.thg, o = []; if (L && h) for (let n = 0; n < L.length; n++) { const p = T.P[L[n].own]; if (!L[n].at && p.hh === h.i && !p.d) o.push(L[n]); } return o; };
  const mineN = (T, id) => { const L = T.thg; let n = 0; if (L) for (let i = 0; i < L.length; i++) if (L[i].own === id && (!L[i].at || L[i].at[0] === 'p')) n++; return n; };
  ST.thingN = (t) => D.THING[t.k][0];
  // Whose it was before, when that says more than the thing's own name (the words are ST.thingW, view2.js), or undefined.
  const fromOf = (t) => { const n = t.hist.length; return n > 1 && t.hist[n - 1][1] >= 0 ? t.hist[n - 2][0] : undefined; };
  const thx = (t, x) => { x = x || {}; x.th = t.i; x.tk = t.k; const f = fromOf(t); if (f !== undefined) x.fr = f; return x; };
  ST.makeThing = (k, own, by, e, how) => {
    const T = ST.T, L = things(T); if (mineN(T, own) >= MINE) return null;
    if (L.length >= THMAX) { let g = -1; for (let i = 0; i < L.length && g < 0; i++) if (L[i].at && L[i].at[0] === 'g') g = i; if (g < 0) return null; L.splice(g, 1); }
    ST.kset(T, 'thn').thn = (T.thn || 0) + 1; const t = { i: T.thn, k: k, own: own, hist: [[own, ST.C.day, how]] }; if (e > 0) t.ev = X.hold(e); if (by >= 0) t.by = by; L.push(t); return t;
  };
  ST.giveThing = (t, id, how) => { t.own = id; t.at = null; t.hist.push([id, ST.C.day, how]); if (t.hist.length > 6) t.hist.splice(1, 1); };
  const gone = (t, e, how) => { t.at = ['g', ST.C.day, e > 0 ? e : -1, how]; };
  // What somebody who died left, dealt out one at a time to L, in order: somebody who lives away takes one, nobody ends up with
  // more than three.
  ST.thingsDeal = (p, L, how) => {
    const T = ST.T, A = ST.thingsBy(p.id), had = {}; let n = 0;
    for (let i = 0; i < A.length; i++) for (let j = 0; j < L.length; j++) { const q = L[(n + j) % L.length]; if (!q || q.d || (q.aw && had[q.id]) || mineN(T, q.id) >= MINE) continue; ST.giveThing(A[i], q.id, how); had[q.id] = 1; n = (n + j + 1) % L.length; break; }
  };
  // What no will gave away: the husband or wife, else the children, else whoever else is grown in the house. With nobody left in
  // the house and no child in town it is sold with everything else (the estate sale), a few Saturdays on.
  ST.hook('die', (p, e) => {
    const T = ST.T; let any = false; const G = T.thg; if (G) for (let i = 0; i < G.length && !any; i++) any = G[i].own === p.id;
    const h = p.hh0 != null && p.hh0 >= 0 ? T.H[p.hh0] : null, last = !p.aw && !!h && h.gone === ST.C.day && !h.m.length && age(p) >= 18, s = p.wid0 != null && P(p.wid0) && !P(p.wid0).d ? P(p.wid0) : null;
    if (any && s && s.wid === p.id && !(s.aw && !p.aw)) ST.thingsDeal(p, [s], 4);
    const kids = []; let home = false; for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (!k || k.d) continue; if (here(k) && HH(k)) { home = true; kids.push(k); } else if (p.aw || !last) kids.push(k); }
    if (any && kids.length) ST.thingsDeal(p, kids, 2);
    if (any && h && h.m.length) { const L = h.m.map(P).filter((q) => age(q) >= 18); if (L.length) ST.thingsDeal(p, L, 5); }
    if (last && !home && !(s && here(s))) { let d = ST.C.day + 14 + ri(8); while (ST.ymd(d).dow !== 6 || ST.hol(d)) d++; ST.todo(d, 'estatesale', { p: p.id, h: h.i, pl: homeWas(T, p), ev: e }); return; }
    if (any) { const A = ST.thingsBy(p.id); for (let i = 0; i < A.length; i++) gone(A[i], e, 'nobody'); }
  });
  // The house the last one in it just left empty (its row in l.wy ends today), or -1.
  const homeWas = (T, p) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i], w = l.wy; if (w && w.length && !l.hh.length && w[w.length - 1][2] === ST.C.day && w[w.length - 1][0] === p.ln) return l.i; } return -1; };
  // Pleasant View, or a nursing home by any name, has no room for a cedar chest: what they had goes to the family now.
  ST.hook('ev', (e) => {
    if (e.k === 'pleasantview') { const T = ST.T, p = P(e.w[0]), s = p.sp >= 0 ? P(p.sp) : null, L = (s && here(s) ? [s] : []).concat(p.kids.map(P).filter((k) => here(k) && age(k) >= 18)); if (T.thg && L.length) ST.thingsDeal(p, L, 5); }
    // A quilt for a wedding: made by a mother, a grandmother or an aunt who sews.
    else if (e.k === 'wedding' && e.w.length > 1 && !ST.T.P[e.w[0]].kids.length && ch(0.3)) { const T = ST.T, w = T.P[e.w[0]].sex === 'f' ? T.P[e.w[0]] : T.P[e.w[1]], m = quilter(T, w) || quilter(T, T.P[w.id === e.w[0] ? e.w[1] : e.w[0]]); if (m) ST.makeThing('quilt', w.id, m.id, e.i, 1); }
    // Twenty-five years at one place, and a watch for it.
    // (At the mill, the bank and the school, and not for everybody: S20-S21 review, it had crowded out the family things.)
    else if (e.k === 'lastshift' && e.x.yrs >= 25) { const l = ST.T.L[e.p], q = l && (l.k === 'mill' || l.k === 'bank' || l.k === 'school'); if (ch(q ? 0.38 : 0.12)) ST.makeThing('gwatch', e.w[0], -1, e.i, 1); }
    else if (!ST.coarse && MOVEK[e.k]) moveDay(ST.T, e);
  });
  const quilter = (T, p) => {
    const L = []; for (let i = 0; i < p.pa.length; i++) { const a = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (!a) continue; L.push(a); for (let j = 0; j < a.pa.length; j++) if (a.pa[j] >= 0) { const g = T.P[a.pa[j]]; L.push(g); for (let n = 0; n < g.kids.length; n++) if (g.kids[n] !== a.id) L.push(T.P[g.kids[n]]); } }
    let b = null, bv = 12; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.sex !== 'f' || !here(q) || age(q) < 38) continue; const v = q.hb && q.hb.quilt ? q.hb.quilt : 0; if (v > bv) { bv = v; b = q; } } return b;
  };

  // ---------- Pawned, sold, stolen, burned ----------
  const canPawn = (h) => { const L = ST.thingsOf(h); let b = null; for (let i = 0; i < L.length; i++) if (D.THING[L[i].k][3] && age(P(L[i].own)) >= 18 && (!b || D.THING[L[i].k][2] < D.THING[b.k][2])) b = L[i]; return b; };
  const PAWNDAYS = 90;
  // A third of what it is worth, and a day to have it back by. Nobody else is told ("Only you know").
  const pawn = (t, h, c) => {
    const T = ST.T, C = ST.C, p = P(t.own), amt = Math.round(D.THING[t.k][2] * (0.3 + rnd() * 0.15) / 5) * 5, due = C.day + PAWNDAYS + ri(100);
    ST.mv('in', null, 'h', h, amt, 'pawned'); const e = X.hold(ev('pawned', [p.id], { m: 2, h: 11, c: c, x: thx(t, { s: 1, n: amt, due: due }), f: -2 }));
    t.at = ['p', due, e, amt]; ST.todo(due, 'redeem', { th: t.i, ev: e }); return e;
  };
  ST.TODO.redeem = (t0) => {
    const T = ST.T, t = ST.thingOf(t0.th); if (!t || !t.at || t.at[0] !== 'p' || t.at[2] !== t0.ev) return; const p = P(t.own), h = here(p) && !p.jail ? HH(p) : null, cost = Math.round(t.at[3] * 1.25), pe = T.ei[t0.ev];
    if (h && (h.sav >= cost + 100 || (p.t[TR.trad] > 50 && h.sav > -3000 && ch(0.5)))) { ST.mv('h', h, 'out', null, cost, 'redeemed'); t.at = null; if (pe) pe.x.ok = ST.C.day; if (!ST.coarse) ev('gotback', [p.id], { m: 1, h: 11, c: [t0.ev], x: thx(t, { s: 1, n: cost }), f: 2 }); return; }
    if (p.d) { gone(t, -1, 'pawn'); if (pe) pe.x.ok = -1; return; } // (nobody left to go back for it: no story about it either, S20-C)
    const e = ev('lostthing', [p.id], { m: 1, h: 17, c: [t0.ev], x: thx(t, { s: 1 }), f: -2 }); X.hold(e); gone(t, e, 'pawn'); if (pe) pe.x.ok = -1;
    for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (here(k) && k.t[TR.trad] > 50 && age(k) >= 12) { ST.bump1(k, p, -6, -3); ST.mem(k, e, -1); } }
  };
  // Broke, or money going out faster than it comes in (needs(), sim4.js): the pawn shop, else the dealer from Milford for good.
  ST.tightThing = (p, h, c) => {
    c = c.filter((i) => okE(ST.T, i)); if (!c.length) return; const w = canPawn(h); if (w) { if (ch(0.4)) pawn(w, h, c.slice(0, 2)); return; } // (mostly it is the kitchen table that decides it)
    const L = ST.thingsOf(h).filter((t) => D.THING[t.k][2] >= 100); if (!L.length) return; const t = L[0], amt = Math.round(D.THING[t.k][2] * (0.8 + rnd() * 0.6) / 10) * 10; ST.mv('in', null, 'h', h, amt, 'heirloom');
    const e = ev('soldthing', [p.id], { m: 1, h: 15, c: c.slice(0, 2), x: thx(t, { n: amt }), f: -2 }); gone(t, X.hold(e), 'dealer');
    p.kids.map(P).forEach((k) => { if (here(k) && k.t[TR.trad] > 50) { ST.bump1(k, p, -6, -3); ST.mem(k, e, -1); } });
  };
  // Two more ways through a short month (D90).
  const buyerFor = (T, h, p, amt) => { let b = null, bv = 5; for (const id in p.r) { const q = T.P[id]; if (!here(q) || q.hh === h.i || q.jail || age(q) < 25) continue; const qh = HH(q); if (!qh || qh.sav < amt * 4 + 1500 || p.r[id][0] <= 5) continue; const v = p.r[id][0] + (q.hb && q.hb.hunt ? 30 : 0); if (v > bv && mineN(T, +id) < MINE) { bv = v; b = q; } } return b; };
  const toSell = (h) => { const L = ST.thingsOf(h); for (let i = 0; i < L.length; i++) if (D.THING[L[i].k][4] && age(P(L[i].own)) >= 18) return L[i]; return null; };
  ST.SHORTWAYS.push(
    { k: 'pawn', ok: (h) => { const t = canPawn(h); return t ? [48 + (50 - P(t.own).t[TR.trad]) / 5, t] : null; }, do: (h, ad, mo, t, x, e) => { x.s = 1; thx(t, x); pawn(t, h, [e]); } },
    { k: 'sell', ok: (h) => { const t = toSell(h), b = t ? buyerFor(ST.T, h, P(t.own), D.THING[t.k][2]) : null; return b ? [22 + ST.aff(P(t.own), b) / 8, { hist: 1, own: t.own, t: t, b: b }] : null; },
      do: (h, ad, mo, w, x) => { const t = w.t, amt = Math.round(D.THING[t.k][2] * (0.7 + rnd() * 0.3) / 10) * 10; thx(t, x); x.by = w.b.id; x.n = amt; ST.mv('h', HH(w.b), 'h', h, amt, 'soldthing'); ST.giveThing(t, w.b.id, 6); ST.bump(P(w.own), w.b, 3, 3); } }
  );
  // A break-in takes a thing half the time, when there is one worth carrying; the right arrest brings it back.
  ST.stolenThing = (vh, e) => { const L = ST.thingsOf(vh).filter((t) => D.THING[t.k][5]); if (!L.length || !ch(0.5)) return; const t = L[0], p = P(t.own), E = ST.T.ei[e]; thx(t, E.x); E.x.own = t.own; t.at = ['s', ST.C.day, X.hold(e)]; ST.mem(p, e, -3); p.n[2] = Math.max(0, p.n[2] - 12); };
  ST.stolenBack = (c) => { const L = ST.T.thg; if (L) for (let i = 0; i < L.length; i++) { const t = L[i]; if (!t.at || t.at[0] !== 's' || t.at[2] !== c.ev) continue; t.at = null; const p = P(t.own); if (!here(p)) return; ev('gotback', [p.id], { m: 1, h: 14, c: [c.ev], x: thx(t, { st: 1 }), f: 3 }); return; } };
  // A fire or a tornado takes some of what was in the house.
  ST.thingsLost = (h, e) => { const L = ST.thingsOf(h); for (let i = 0; i < L.length; i++) if (ch(0.3)) gone(L[i], X.hold(e), ST.T.ei[e].k === 'fire' ? 'fire' : 'storm'); };
  // Once a year (longGone, sim3.js): what belonged to somebody who died far from here without a word goes to their family, and twenty
  // years after a thing was gone, or was carried off by somebody with nobody left here, the town forgets it.
  ST.thingsTidy = (T, C) => {
    if (!T.thg) return; const cut = C.day - 7305;
    for (let i = 0; i < T.thg.length; i++) { const t = T.thg[i], p = T.P[t.own]; if (!t.at && p.d && C.day - p.d > 60) { const s = p.wid0 != null ? T.P[p.wid0] : p.sp >= 0 ? T.P[p.sp] : null; ST.thingsDeal(p, (s && !s.d ? [s] : []).concat(p.kids.map(P).filter((k) => k && !k.d)), 2); if (T.P[t.own].d) gone(t, -1, 'nobody'); } }
    T.thg = T.thg.filter((t) => { const p = T.P[t.own]; return !(t.at && t.at[0] !== 'p' && t.at[1] < cut) && !(!t.at && p.aw && p.aw < cut && !p.kids.some((k) => here(T.P[k])) && !p.pa.some((k) => k >= 0 && here(T.P[k]))); });
  };

  // ---------- Moving day (D93) ----------
  // While the town is played: friends and family carry the furniture, the ones with a truck first; each is owed a favor for it.
  const MOVEK = { boughthome: 1, builthome: 1, movedin: 1 };
  const moveDay = (T, e) => {
    if (e.x && e.x.rent) return; const p = P(e.w[0]), L = []; if (!p || !here(p)) return; let tr = 0;
    for (const id in p.r) { const q = T.P[id], r = p.r[id]; if (r[0] < 30 || !here(q) || q.hh === p.hh || q.hh < 0 || q.jail || q.ill || q.out || q.d) continue; const a = age(q); if (a < 16 || a > 68) continue; L.push([r[0] + (HH(q).truck ? 40 : 0), q]); }
    if (L.length < 3) return; L.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id); L.length = 3; const w = L.map((x) => x[1]), hs = {}; w.forEach((q) => { const h = HH(q); if (h.truck && !hs[h.i]) { hs[h.i] = 1; tr++; } });
    const m = ev('movehelp', w.map((q) => q.id).concat([p.id]), { m: 1, h: Math.min(20, Math.max(9, e.h + 1)), p: e.p, c: [e.i], x: { ln: p.ln, tr: tr }, f: 1 });
    w.forEach((q) => { ST.bump(p, q, 3, 3); X.owe(q, p, m); });
  };
  // A piano that won't go through the door stays in the basement for whoever comes next (l.left; ST.settle, sim1.js).
  const pianoIn = (t, l) => { if (!l || l.k !== 'home' || l.hh.length || l.left) return false; t.at = ['l', ST.C.day, -1, l.i]; ST.kset(l, 'left').left = t.i; return true; };
  // (Leaving town too, sim2.js; and one that nobody wanted at the estate sale.)
  ST.pianoStay = (h, l) => { if (!l || l.k !== 'home' || l.left) return; const L = ST.thingsOf(h); for (let i = 0; i < L.length; i++) if (L[i].k === 'piano' && ch(0.65)) { const w = l.hh; if (w.length === 1 && w[0] === h.i) { l.hh = []; pianoIn(L[i], l); l.hh = w; } else pianoIn(L[i], l); break; } };
  ST.pianoMove = (h, old, pl) => {
    const T = ST.T;
    if (old && pl.i !== old.i) ST.pianoStay(h, old);
    if (pl.k !== 'home' || !pl.left) return; const t = ST.thingOf(pl.left); ST.kdel(pl, 'left'); if (!t || !t.at || t.at[0] !== 'l') return;
    const p = ST.adults(h)[0], from = t.own; if (!p || mineN(T, p.id) >= MINE) { gone(t, -1, 'nobody'); return; } if (from === p.id) { t.at = null; return; }
    ST.giveThing(t, p.id, 7); ev('foundpiano', [p.id], { m: 1, h: 16, p: pl.i, c: [arrivedBy(T, h)], x: thx(t), f: 2 });
  };
  const arrivedBy = (T, h) => { const p = P(h.m[0]); let b = -1; if (p.mem) for (let i = p.mem.length - 1; i >= 0 && b < 0; i--) if (T.ei[p.mem[i][0]]) b = p.mem[i][0]; return b > 0 ? b : T.foundEv; };

  // ---------- The estate sale (D93) ----------
  // The last one in a house died and no child lives here. Everything is on tables in the yard: their things, the truck, the
  // tools. x.it: up to six [what, who bought it, dollars, the thing's number]; what is a D.ESTATE code, 'th' or 'truck'. Who buys
  // goes by how they stood with the dead, what they need, and a hash. The money goes to the children away, or the county.
  ST.TODO.estatesale = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p), h = T.H[t.h], A = ST.thingsBy(p.id), H = (a, b) => ST.hashK(T.seed, p.id, a, b, 'sale'), away = p.kids.map(P).filter((k) => k && !k.d && k.aw && !k.jail);
    const lots = A.map((x) => ['th', D.THING[x.k][2], x.k === 'rifle' || x.k === 'deer' ? ['hunt'] : x.k === 'piano' ? ['piano'] : x.k === 'quilt' ? ['quilt'] : x.k === 'recipe' || x.k === 'skillet' ? ['bake'] : [], x]); const veh = ST.veh(h); if (veh) lots.push(['truck', ST.vehWorth(veh, C.y), []]);
    const o = Math.floor(H('goods', 0) * D.ESTATE.length); for (let i = 0; i < 3 && lots.length < 6; i++) lots.push(D.ESTATE[(o + i * 3) % D.ESTATE.length]);
    // Who comes: fourteen at most, the ones who knew them first.
    const L = []; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (q.hh < 0 || q.jail || q.ill || q.out || C.day - q.b < 7670) continue; const s = T.H[q.hh].sav; if (s < 1500) continue; const r = q.r[p.id]; const v = (r ? r[0] * 0.6 + 12 : 0) + H('who', q.id) * 60; L.push([v, q]); }
    L.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id); if (L.length > 14) L.length = 14;
    const it = [], got = {}; let sold = null;
    lots.forEach((x, n) => {
      const amt = Math.max(2, Math.round(x[1] * (x[0] === 'truck' ? 0.7 + H('amt', n) * 0.25 : 0.5 + H('amt', n) * 0.6))); let b = null, bv = -1e9;
      for (let i = 0; i < L.length; i++) { const q = L[i][1], qh = HH(q); if (!qh || qh.sav < amt * 3 + 500 || got[q.id] > 1) continue; let v = L[i][0] * 0.5 + H('want' + n, q.id) * 40 - (got[q.id] ? 25 : 0); for (let j = 0; j < x[2].length; j++) if (q.hb && q.hb[x[2][j]] > 15) v += 35;
        if (x[0] === 'truck') { const qt = ST.veh(qh); if (qt && (qt.c > 35 || qt.c > veh.c)) continue; v += qt ? 10 : 60; } if (x[0] === 'th' && mineN(T, q.id) >= MINE) continue; if (v > bv) { bv = v; b = q; } }
      if (!b) { if (x[0] === 'th' && !(x[3].k === 'piano' && pianoIn(x[3], T.L[t.pl]))) gone(x[3], -1, 'sale'); return; }
      got[b.id] = (got[b.id] || 0) + 1; ST.mv('h', HH(b), 'out', null, amt, 'estatesale'); it.push(x[0] === 'th' ? ['th', b.id, amt, x[3].i, x[3].k] : [x[0], b.id, amt]);
      if (x[0] === 'th') { if (!sold) sold = [x[3], b]; ST.giveThing(x[3], b.id, 3); } else if (x[0] === 'truck') { const t0 = ST.veh(HH(b)); theirs(HH(b), veh, 5, null, p.id); if (t0) vgone(t0, t0.c < 15 ? 's' : 't'); it[it.length - 1].push(veh.y, veh.mk, veh.i); }
    });
    if (veh) { ST.kset(h, 'truck').truck = null; if (veh.own[veh.own.length - 1][0] === h.i) vgone(veh, veh.c < 15 ? 's' : 't'); } if (!it.length) return;
    const w = p.will ? P(p.will.m) : null, main = w && away.length > 1 && away.indexOf(w) >= 0 ? w : away.length > 1 ? away[0] : null, run = main || L[0][1], tot = it.reduce((a, x) => a + x[2], 0);
    const e = ev('estatesale', [p.id].concat([run.id]), { m: 2, h: 9, p: t.pl, c: [okE(T, t.ev) ? t.ev : p.dEv], x: { it: it, n: tot }, f: 0 }); { const lb = ST.lentSale(p); if (lb.length) T.ei[e].x.lb = lb; } // (what was never theirs to sell: S23-A)
    // Somebody who lives away drives in for the one thing they wanted, and it went that morning. With no child away, a grandchild, a
    // sister's boy: here in town too, when nobody thought to tell them (x.hr).
    if (!sold) return; const miss = (k) => k && !k.d && k !== run && k.id !== sold[1].id && !k.jail && !got[k.id] && age(k) >= 20 && (k.aw || (here(k) && k.hh !== sold[1].hh)) && k.hh !== h.i;
    let late = away.find((k) => miss(k) && ST.aff(k, p) > -10) || null; const own = !!late;
    if (!late) { const K = []; p.kids.forEach((i) => P(i).kids.forEach((j) => K.push(P(j)))); ST.sibs(p).forEach((i) => { K.push(P(i)); P(i).kids.forEach((j) => K.push(P(j))); }); let bv = 0; K.forEach((k) => { if (!miss(k)) return; const v = ST.aff(k, p) + (k.aw ? 25 : 0) + (ST.kin(p, k) === 'grandchild' ? 20 : 0); if (v > bv) { bv = v; late = k; } }); }
    let fr = 0; if (!late) { let bv = 40; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (!q.r[p.id] || !miss(q)) continue; const v = ST.aff(q, p); if (v > bv) { bv = v; late = q; fr = 1; } } } // (or an old friend)
    if (!late || !ch(own ? 0.95 : fr ? 0.4 : 0.85)) return;
    const x = { th: sold[0].i, tk: sold[0].k, by: sold[1].id, fr: p.id }; if (!late.aw) x.hr = 1; X.hold(e); const le = X.hold(ev('toolatesale', [late.id, run.id], { m: 2, h: 14, c: [e], x: x, f: -3 }));
    ST.bump1(late, run, -20, -8); late.why['grudge' + run.id] = le;
  };
  // Old saves (T.v 26): every family thing a home had (h.hl) becomes somebody's own, with the hand it came from; pockets and
  // cans start empty, and the first day played fills the pockets. No dice; nothing is left behind, and running it twice changes nothing.
  X.VSTEP[26] = (T) => {
    if (!T.thg) { ST.kset(T, 'thg').thg = []; ST.kset(T, 'thn').thn = 0; }
    const byN = {}; D.THINGK.forEach((k) => { byN[D.THING[k][0]] = k; });
    // (A family burned out and staying with kin: its own things are on the kin's shelf, listed in the to-do by name and day. They are
    // that family's, whoever's house they are in: S20-S21 review.)
    const guest = (h, t) => { const L = T.todo || []; for (let i = 0; i < L.length; i++) { const d = L[i]; if (d.k !== 'rebuild' || !d.m || d.kh !== h.i || !d.hl || d.hl.indexOf(t.n + '|' + t.d) < 0) continue; const m = d.m.filter((j) => h.m.indexOf(j) >= 0), a = m.find((j) => T.day - T.P[j].b >= 6574); if (m.length) return T.P[a != null ? a : m[0]]; } return null; };
    T.H.forEach((h) => {
      const L = h.hl; if (!L) return;
      if (!h.gone && h.m.length) L.forEach((t) => {
        const head = guest(h, t) || T.P[h.m.find((i) => T.day - T.P[i].b >= 6574)] || T.P[h.m[0]], own = t.kid != null && h.m.indexOf(t.kid) >= 0 ? t.kid : t.of != null && h.m.indexOf(t.of) >= 0 ? t.of : head.id, f = t.from != null && T.P[t.from] && t.from !== own ? T.P[t.from] : null, hist = f ? [[f.id, t.d, 0], [own, f.d || t.d, 2]] : [[own, t.d, 0]];
        T.thn++; T.thg.push({ i: T.thn, k: byN[t.n] || 'chest', own: own, hist: hist });
      });
      ST.kdel(h, 'hl');
    });
    (T.todo || []).forEach((t) => { if (t.k === 'rebuild' && t.hl) delete t.hl; });
  };

  // ======================= S20-C: cars and trucks with a whole life (D88) =======================
  // T.V: every truck and car the town has driven, in the order they came, { i, mk (a place in D.TRUCKS), y, col, c how it runs
  // 0-100, mi, own, wr, mark, at }: own up to six [household, from day, how they came by it, whose name, who from or -1], the first kept; wr up
  // to six [event, day, what kind, where] (0 a wreck, by its spot, 1 into something, 2 hail, 3 an axle); mark what a wreck left on
  // it [D.VMARK, colour] or null; at null while somebody drives it, else ['b', day, lot, the day it is hauled off] up on blocks,
  // ['s', day] the scrapyard, ['t', day] sold out of town, ['a', day] gone with its people, ['d', day] the derby, ['k', day] in a
  // relative's yard. T.vn: the next number. h.truck { v } and h.truck2 { v, who } point here; l.blk is what stands behind a house.
  // How: 0 had it when they came, 1 new, 2 used, from Milford, 3 bought from whoever had it, 4 handed down, 5 an estate sale,
  // 6 came with somebody who moved in, 7 theirs already, and taken along. The simulation reads all of it.
  const VMAX = 250;
  ST.vehAt = (i) => { const V = ST.T.V; if (!V) return null; let a = 0, b = V.length - 1; while (a <= b) { const m = (a + b) >> 1, k = V[m].i; if (k === i) return V[m]; if (k < i) a = m + 1; else b = m - 1; } return null; };
  ST.veh = (h) => (h && h.truck ? ST.vehAt(h.truck.v) : null);
  ST.veh2 = (h) => (h && h.truck2 ? ST.vehAt(h.truck2.v) : null);
  // What an event keeps of one, enough to name it after it is long gone.
  ST.vehX = (v) => ({ mk: v.mk, y: v.y, col: v.col, vh: v.i });
  // At 250 the ones gone longest with the least to tell are let go.
  const forgetVeh = (V, n) => { const L = V.filter((v) => v.at && v.at[0] !== 'b' && v.at[0] !== 'k'); L.sort((a, b) => a.wr.length + a.own.length - b.wr.length - b.own.length || a.at[1] - b.at[1] || a.i - b.i); const off = {}; for (let i = 0; i < n && i < L.length; i++) off[L[i].i] = 1; for (let i = V.length - 1; i >= 0; i--) if (off[V[i].i]) V.splice(i, 1); };
  const newVeh = (mk, y, c) => {
    const T = ST.T, V = T.V || (ST.kset(T, 'V').V = []); if (V.length >= VMAX) forgetVeh(V, V.length - VMAX + 1);
    ST.kset(T, 'vn').vn = (T.vn || 0) + 1; const a = Math.max(0, ST.C.y - y), v = { i: T.vn, mk: ST.truckCode(mk, y), y: y, col: ri(D.COLORS.length), c: c, mi: Math.round(a * (7000 + 5000 * ST.hashK(T.seed, T.vn, 'mi'))), own: [], wr: [], mark: null, at: null };
    V.push(v); return v;
  };
  const nameOn = (h) => { const p = ST.adults(h)[0] || P(h.m[0]); return p ? p.id : -1; };
  // It is h's now: the household's, or a young person's own (who).
  const theirs = (h, v, how, who, from) => {
    v.at = null; v.own.push([h.i, ST.C.day, how, who != null ? who : nameOn(h), from != null ? from : -1]); if (v.own.length > 6) v.own.splice(1, 1);
    if (who != null) ST.kset(h, 'truck2').truck2 = { v: v.i, who: who }; else ST.kset(h, 'truck').truck = { v: v.i };
  };
  const vgone = (v, k) => { v.at = [k, ST.C.day]; };
  ST.buyTruck = (h, y, c, how, who) => { const v = newVeh(ri(D.TRUCKS.length), y, c); theirs(h, v, how, who); return v; };
  // A month's driving: more for whoever works in Milford, by the year from the hash.
  ST.milesAMonth = (v, com, y) => Math.round((5500 + 5000 * ST.hash(v.i, y, 88) + com * 9000) / 12);
  // The one thing people know it by: what a wreck did to it, else something it has once it is a few years old.
  const OWNMARK = 6, OLDMARK = 5;
  ST.vehMark = (v, y) => { if (v.mark) return v.mark; if (y - v.y < OLDMARK) return null; const n = Math.floor(ST.hashK(ST.T.seed, v.i, 'mark') * (D.VMARK.length - OWNMARK) * 1.3); return n + OWNMARK < D.VMARK.length ? [n + OWNMARK, 0] : null; };

  // Something happened to it. p: who was driving (their own car, when they have one), k and where: the row in wr, dmg what it
  // took. The event remembers which one it was (x.vh).
  ST.vehHit = (h, p, e, k, where, dmg, low) => {
    const T = ST.T, own2 = p && h && h.truck2 && h.truck2.who === p.id, v = own2 ? ST.veh2(h) : ST.veh(h), E = T.ei[e]; if (!v) return null;
    v.wr.push([e, ST.C.day, k, where]); if (v.wr.length > 6) v.wr.splice(1, 1); v.c = r1(Math.max(low || 0, v.c - dmg));
    const u = ST.hashK(T.seed, v.i, ST.C.day, 'hit'); if (k === 2) { if (u < 0.4) v.mark = [5, 0]; } else if (k < 2 && u < 0.7) { const m = Math.floor(u / 0.7 * 5); v.mark = [m, m ? 0 : (v.col + 1 + Math.floor(ST.hashK(T.seed, v.i, 'door') * (D.COLORS.length - 1))) % D.COLORS.length]; }
    if (E && k !== 2) (E.x || (E.x = {})).vh = v.i; return v;
  };
  // After a wreck: past mending, or somebody died in it. (Until the wreck is told to its end nobody inherits what was in it.)
  let WRECKED = -1;
  ST.wreckOn = (v) => { WRECKED = v ? v.i : -1; };
  ST.vehTotal = (h, v, e, dead) => {
    WRECKED = -1; if (!v || v.at || (!dead && v.c > 6)) return; const was = v.own[v.own.length - 1][0]; if (was !== h.i) return;
    if (h.truck2 && h.truck2.v === v.i) ST.kdel(h, 'truck2'); else if (h.truck && h.truck.v === v.i) ST.kset(h, 'truck').truck = null; else return;
    if (dead || !blocks(h, v, e)) vgone(v, 's');
  };
  // Up on blocks behind the house, one at a time. e: the wreck that did it, or -1 (it gave out).
  const blocks = (h, v, e) => {
    const T = ST.T, C = ST.C, l = h.pl >= 0 ? T.L[h.pl] : null, ad = h.gone ? null : ST.adults(h)[0]; if (!l || l.k !== 'home' || l.blk || !ad) return false;
    const x = ST.vehX(v), last = v.wr.length ? v.wr[v.wr.length - 1] : null; let c = okE(T, e) ? e : last && okE(T, last[0]) && C.day - last[1] < 1100 ? last[0] : -1; x.ln = ad.ln;
    if (c < 0) c = ev('moment', [ad.id], { m: 1, h: 8, c: [last && okE(T, last[0]) ? last[0] : ST.hhRoot(T, h, null)], x: Object.assign({ t: '{0}’s {v} quit for good on the county road.', c: 'money' }, ST.vehX(v)) }); // (an older wreck, else what brought them here)
    ST.kset(l, 'blk').blk = v.i; v.at = ['b', C.day, l.i, C.day + 1100 + ri(4400)];
    ev('onblocks', [ad.id], { m: 1, h: 17, p: l.i, c: [c], x: x }); return true;
  };
  const offBlocks = (T, v) => { const l = T.L[v.at[2]]; if (l && l.blk === v.i) ST.kdel(l, 'blk'); vgone(v, 's'); };

  // ---------- Where the old one goes ----------
  const drivesIn = (h) => { for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (age(p) >= 16 && ST.drives(p)) return true; } return false; };
  // How many days whoever has it has had it.
  ST.heldFor = (v) => (v.own.length ? ST.C.day - v.own[v.own.length - 1][1] : 9999);
  // Who hands it over: whoever it went by, while they live there; else the first grown-up in the house.
  const seller = (h, v) => { const r = v.own[v.own.length - 1], q = r && r[0] === h.i ? P(r[3]) : null; return q && !q.d && q.hh === h.i ? q.id : nameOn(h); };
  // Whoever in town would take it: no truck, or one that is about done, and the money for it.
  const buyerOf = (T, h, v, price) => {
    if (ST.heldFor(v) < 365) return null; // (nobody sells on what they bought this year: S20-S21 review)
    const old = ST.C.y - v.y > 17; let b = null, bv = -1; for (let i = 0; i < T.H.length; i++) {
      const o = T.H[i]; if (o.gone || o === h || o.truck === undefined || o.sav < price + 1500 || !o.m.length) continue; if (old && o.sav > 7000) continue; /* (they would get a new one: truck(), sim4.js) */ const t = o.truck ? ST.vehAt(o.truck.v) : null; if (t && (t.c > 28 || t.c + 20 > v.c || o.sav < price + 4000)) continue;
      const s = (t ? 0 : 1) + ST.hashK(T.seed, v.i, o.i, ST.C.day); if (s > bv && drivesIn(o)) { bv = s; b = o; }
    } return b;
  };
  // What one is worth, in 1990 dollars like every sum: 9,000 new, a seventh less each year, and less the worse it runs. The town
  // sells by it, and so does the card on the notice board (W.truckAsk).
  ST.vehWorth = (v, y) => Math.max(200, Math.round(9000 * Math.pow(0.857, Math.max(0, y - v.y)) * (0.35 + 0.65 * Math.max(0, Math.min(100, v.c)) / 100) / 10) * 10);
  const sellTo = (h, o, v, price, why) => { const t = ST.veh(o); ST.mv('h', o, 'h', h, price, why); theirs(o, v, 3, null, seller(h, v)); if (t) vgone(t, t.c < 15 ? 's' : 't'); };
  // Sold to pay the bills: to somebody in town when there is somebody, else out of town. Gives the event what it needs.
  ST.sellTruck = (h, v) => {
    const T = ST.T, x = ST.vehX(v), price = Math.round(ST.vehWorth(v, ST.C.y) * 0.09) * 10, o = buyerOf(T, h, v, price); ST.kset(h, 'truck').truck = null; // (a tenth off: they need it sold)
    if (o) { sellTo(h, o, v, price, 'soldtruck'); x.to = nameOn(o); } else { ST.mv('in', null, 'h', h, price, 'soldtruck'); vgone(v, 't'); } return x;
  };
  // Handed down: to p, from g. c: the event behind it, or 0; cw: a small one, remembered only for a while.
  const handDown = (v, p, g, c, cw) => {
    const T = ST.T, h = HH(p), x = ST.vehX(v), young = age(p) < 22 && !h.truck2 && (h.truck || h.m.indexOf(p.pa[0]) >= 0 || h.m.indexOf(p.pa[1]) >= 0); if (cw > 0) x.cw = cw; if (!(c > 0)) c = okE(T, p.drv) ? p.drv : okE(T, p.bEv) ? p.bEv : T.foundEv; v.c = Math.max(v.c, 18); // (a weekend under the hood)
    if (young) theirs(h, v, 4, p.id, g.id); else { const t = ST.veh(h); theirs(h, v, 4, null, g.id); if (t) vgone(t, t.c < 15 ? 's' : 't'); }
    const e = ev('handmedown', [p.id, g.id], { m: 1, h: 17, c: c > 0 ? [c] : [], x: x, f: 2 }); ST.mem(p, e, 2); if (!g.d) ST.bump(p, g, 4, 3); return e;
  };
  // Somebody in the house of 16 to 21 with a license and nothing to drive, else a grown child in town with no truck.
  const heirTo = (T, h) => {
    if (!h.truck2) for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]), a = age(p); if (a >= 16 && a < 22 && p.drv > 0 && !p.jail && !p.nodrive && p.pa.some((k) => h.m.indexOf(k) >= 0)) return p; }
    for (let i = 0; i < h.m.length; i++) { const L = P(h.m[i]).kids; for (let j = 0; j < L.length; j++) { const k = P(L[j]), kh = here(k) && !k.jail ? HH(k) : null; if (kh && kh !== h && kh.truck === null && age(k) >= 18 && ST.drives(k)) return k; } } return null;
  };
  const giver = (h, p, v) => { const s = v ? P(seller(h, v)) : null; if (s && s !== p && (p.pa.indexOf(s.id) >= 0 || ST.kin(p, s) === 'grandparent')) return s; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q !== p && (p.pa.indexOf(q.id) >= 0 || (ST.kin(p, q) === 'grandparent'))) return q; } const q = ST.adults(h)[0]; return q && q !== p ? q : null; };
  // h has no more use for v (its pointer is already off it): handed down, sold in town, left on blocks, or gone. cw(): the
  // small event that set it free, made only when it is needed.
  const passOn = (h, v, cw) => {
    const T = ST.T, p = v.c > 3 ? heirTo(T, h) : null, g = p ? giver(h, p, v) : null;
    if (g) { handDown(v, p, g, 0, cw()); return; }
    if (v.c >= 20) { const price = ST.vehWorth(v, ST.C.y), o = buyerOf(T, h, v, price); if (o) { sellTo(h, o, v, price, 'truck'); return; } }
    if (v.c >= 20 && ST.C.y - v.y < 8 && !h.gone && h.m.length) { ST.mv('in', null, 'h', h, Math.round(ST.vehWorth(v, ST.C.y) * 0.07) * 10, 'truck'); vgone(v, 't'); return; } // (nobody here for a good one: the dealer in Milford takes it, for less)
    if (v.c < 25 && ch(0.25) && blocks(h, v, -1)) return;
    vgone(v, v.c < 15 ? 's' : 't');
  };
  // A new one, and the old one goes somewhere.
  ST.tradeUp = (h, old, ad) => {
    ST.kset(h, 'truck').truck = null; const v = ST.buyTruck(h, ST.C.y - ri(4), 88 + ri(10), 1); let m = -1;
    const say = () => { if (m < 0 && ad) m = ev('moment', [ad.id], { m: 1, x: { t: '{0} pulled up in a new {m}. People noticed.', c: 'town', mk: v.mk, y: v.y, vh: v.i } }); return m; };
    if (!ST.coarse && ch(0.5)) say(); passOn(h, old, say);
  };
  // Nothing to drive, and money again: a used one from the lot in Milford.
  ST.findTruck = (h) => { if (!drivesIn(h)) return; ST.mv('h', h, 'out', null, 3000, 'truck'); ST.buyTruck(h, ST.C.y - 3 - ri(8), 60 + ri(30), 2); };
  // Sixteen, and a license (sim10.js): a grandparent's who no longer drives, or is past 80 and hardly does, when nobody else there drives it; else the family's own,
  // when it is old and they can buy the next one. True when there was one.
  const stillUsed = (gh, g) => { for (let i = 0; i < gh.m.length; i++) { const q = P(gh.m[i]), a = age(q); if (q !== g && a >= 18 && a < 80 && !q.jail && ST.drives(q)) return true; } return false; };
  ST.handCar = (p, c) => {
    const T = ST.T, h = HH(p); if (!h) return false; const lic = okE(T, c) ? c : okE(T, p.bEv) ? p.bEv : 0;
    for (let i = 0; i < p.pa.length; i++) { const a = p.pa[i] >= 0 ? P(p.pa[i]) : null; if (!a) continue; for (let j = 0; j < a.pa.length; j++) {
      const g = a.pa[j] >= 0 ? P(a.pa[j]) : null, gh = g && here(g) && !g.jail ? HH(g) : null, v = gh && gh !== h ? ST.veh(gh) : null; if (!v || v.c < 8 || !(g.nodrive || age(g) > 80) || stillUsed(gh, g)) continue;
      ST.kset(gh, 'truck').truck = null; handDown(v, p, g, lic); return true;
    } }
    const v = ST.veh(h), par = v ? giver(h, p, v) : null; if (!v || !par || v.c > 60 || v.c < 5 || h.sav < 9000 || !ch(0.55)) return false;
    ST.mv('h', h, 'out', null, 5000, 'truck'); ST.kset(h, 'truck').truck = null; ST.buyTruck(h, ST.C.y - 1 - ri(4), 82 + ri(12), 2); handDown(v, p, par, lic); return true;
  };
  // Once a month: a young person's car goes where they go, and is let go when they have outgrown it.
  ST.hook('hh', (h) => {
    const t = h.truck2; if (!t) return; const p = P(t.who), v = ST.vehAt(t.v); if (v && p && !p.d && !p.aw && !p.jail && p.hh === h.i && age(p) <= 24) return;
    ST.kset(h, 'truck2').truck2 = null; if (!v) return;
    if (p.aw) vgone(v, 'a'); else if (p.d || p.jail) vgone(v, 't');
    else if (p.hh === h.i) { if (h.truck) passOn(h, v, () => -1); else theirs(h, v, 7); }
    else { const o = HH(p); if (o && !o.truck) { if (o.truck === undefined) X.seedThing(o); theirs(o, v, 7); } else if (o) passOn(o, v, () => -1); else vgone(v, 't'); }
  });
  // Two households become one (joinHH, sim1.js): the better truck stays.
  ST.carsJoin = (old, h, p) => {
    const a = ST.veh(old), b = ST.veh(h); if (old.truck2) { const t = old.truck2; if (h.truck2 || !P(t.who) || P(t.who) !== p) { const w = ST.vehAt(t.v); if (w) vgone(w, 't'); } else { ST.kset(h, 'truck2').truck2 = t; const w = ST.vehAt(t.v); if (w) theirs(h, w, 7, t.who); } ST.kset(old, 'truck2').truck2 = null; }
    if (!a) return; ST.kset(old, 'truck').truck = null; if (a.at) return;
    if (!b) { if (h.truck === undefined) X.seedThing(h); theirs(h, a, 6, null, p.id); return; }
    if (a.c > b.c) { theirs(h, a, 6, null, p.id); passOn(h, b, () => -1); } else passOn(h, a, () => -1);
  };
  // A household ends (ST.dissolve, sim1.js): what it drove goes with whoever left, or is sold; what the dead drove waits for the
  // die hook below and the estate sale.
  ST.carsLeft = (h, why) => {
    const v = ST.veh(h), w = ST.veh2(h), k = why === 'movedaway' ? 'a' : 't';
    if (w) { ST.kset(h, 'truck2').truck2 = null; vgone(w, k); } if (v && why !== 'estate') { ST.kset(h, 'truck').truck = null; vgone(v, k); }
  };
  // The last one in the house died: the truck goes to a grown child in town who needs one more than the others.
  ST.hook('die', (p, e) => {
    const h = p.hh0 != null && p.hh0 >= 0 ? ST.T.H[p.hh0] : null, v = h && h.gone === ST.C.day && !h.m.length ? ST.veh(h) : null; if (!v || v.i === WRECKED) return;
    let b = null, bv = v.c - 15, home = false; for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]), kh = k && here(k) && !k.jail ? HH(k) : null; if (!kh) continue; home = true; if (age(k) < 16 || !ST.drives(k)) continue; const t = ST.veh(kh), c = t ? t.c : -1; if (c < bv) { bv = c; b = k; } }
    if (!home && ST.T.todo.some((t) => t.k === 'estatesale' && t.p === p.id)) return; // (it waits for the estate sale; with no sale coming, a husband or wife living apart, it is sold: S21-C)
    ST.kset(h, 'truck').truck = null; if (b && v.c >= 8) handDown(v, b, p, e); else vgone(v, v.c < 15 ? 's' : 't'); // (with no child in town it is sold with everything else)
  });
  // A family burned out and taken in by kin keeps its truck in their yard till the house is up (sim3.js).
  ST.carKept = (h) => { const v = ST.veh(h); if (!v) return 0; ST.kset(h, 'truck').truck = null; v.at = ['k', ST.C.day]; return v.i; };
  ST.carBack = (h, i) => { const v = ST.vehAt(i); if (!v || !v.at || v.at[0] !== 'k') return; if (h.truck) { vgone(v, 't'); return; } if (h.truck === undefined) X.seedThing(h); theirs(h, v, 7); };
  // Once a year (longGone, sim3.js): what has stood on blocks long enough is hauled off, and twenty years after one is gone the
  // town forgets it; five years, when there is nothing to tell.
  ST.vehTidy = (T, C) => {
    const V = T.V; if (!V) return; const cut = C.day - 7305;
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone || (!h.truck && !h.truck2) || C.day - h.gone < 60) continue; const v = ST.veh(h), w = ST.veh2(h); if (v && !v.at) vgone(v, 't'); if (w && !w.at) vgone(w, 't'); if (h.truck) ST.kset(h, 'truck').truck = null; if (h.truck2) ST.kset(h, 'truck2').truck2 = null; }
    for (let i = 0; i < V.length; i++) { const v = V[i], a = v.at; if (!a) continue; if (a[0] === 'b') { const l = T.L[a[2]]; if (a[3] <= C.day || !l || l.blk !== v.i || l.k !== 'home') offBlocks(T, v); } else if (a[0] === 'k' && C.day - a[1] > 500) vgone(v, 't'); }
    T.V = V.filter((v) => !v.at || v.at[0] === 'b' || v.at[0] === 'k' || v.at[1] > (v.wr.length || v.own.length > 1 ? cut : C.day - 1826));
  };
  // Old saves (T.v 26): every truck a home had becomes one of these: same owner, same make, year, colour and day (no dice).
  const vstep = (T) => {
    if (T.V) return; const V = []; ST.kset(T, 'V').V = V; ST.kset(T, 'vn').vn = 0; const cy = ST.year(T.day), code = (m) => { const i = D.TRUCKS.indexOf(m); return i < 0 ? 0 : i; }, of = {};
    const put = (h, t, who) => {
      const ad = h.m.length ? T.P[h.m.find((i) => T.day - T.P[i].b >= 6574)] || T.P[h.m[0]] : null, n = ++T.vn;
      V.push({ i: n, mk: ST.truckCode(code(t.mk), t.y), y: t.y, col: t.col != null ? t.col : Math.floor(ST.hashK(T.seed, h.i, 'col') * D.COLORS.length) % D.COLORS.length, c: r1(t.c), mi: Math.round(Math.max(0, cy - t.y) * (7000 + 5000 * ST.hashK(T.seed, n, 'mi'))), own: [[h.i, t.d != null ? t.d : T.day, 0, who != null ? who : ad ? ad.id : -1, -1]], wr: [], mark: null, at: null });
      if (who != null) of[who] = V[n - 1]; else h.m.forEach((i) => { if (!of[i]) of[i] = V[n - 1]; }); return n;
    };
    T.H.forEach((h) => {
      const t = h.truck, t2 = h.truck2, on = !h.gone && h.m.length; if (t2) ST.kset(h, 'truck2').truck2 = on && T.P[t2.who] ? { v: put(h, t2, t2.who), who: t2.who } : null;
      if (t) ST.kset(h, 'truck').truck = on ? { v: put(h, t) } : null;
    });
    // The wrecks on record since they had it, and the makes in what was written down, as places in the list.
    T.E.forEach((e) => {
      const x = e.x; if (x && typeof x.mk === 'string' && D.TRUCKS.indexOf(x.mk) >= 0) x.mk = code(x.mk);
      const k = e.k === 'crash' ? 0 : e.k === 'fender' ? 1 : e.k === 'axle' ? 3 : -1, v = k >= 0 ? of[e.w[0]] : null; if (!v || e.d < v.own[0][1]) return;
      v.wr.push([e.i, e.d, k, k === 0 ? x && x.at : k === 1 ? x && x.w : x && x.st]); if (v.wr.length > 6) v.wr.splice(1, 1); if (x) x.vh = v.i;
    });
  };
  { const s = X.VSTEP[26]; X.VSTEP[26] = (T) => { s(T); vstep(T); }; }

  // ======================= S21-A: who does what, and what's for supper (D87, D86) =======================
  // h.ch, in a home with two or more who could: seven rows in the order of D.CHORES (cooking, dishes, laundry, yard, bills, the
  // animals, looking after somebody), each null or [who, since what day, the event that changed it or -1]. Somebody alone, or
  // the only grown-up with small children, does all of it and has no h.ch. (The plan's h.ck was taken: it is the meth cook's
  // event, sim6.js. The cook is row 0.) Dealt out when a home begins, by the manners of the year (share below), who works, how
  // set in their ways the two of them are, and hashes, never the dice; changed by life: the holder dies, leaves, breaks a hip,
  // has a stroke or grows too old for it, a baby comes, a child is old enough, somebody needs looking after; and now and then
  // two people just swap. Those roll.
  // h.unf: one of a couple has held four or more of them and the other one at most, with both at work or both at home:
  // [who does it, who doesn't, since, the last 'chorefight' or -1]. After a year it wears on the marriage (sim2.js).
  {
  const COOK = 0, DISH = 1, WASH = 2, YARD = 3, BILLS = 4, FEED = 5, CARE = 6, NC = 7, MOVED = { divorce: 1, separated: 1 };
  // A man's share of each by the year: 1955 and 2015, a straight line between.
  const MSHARE = [[0.05, 0.27], [0.08, 0.32], [0.04, 0.24], [0.88, 0.7], [0.55, 0.45], [0.5, 0.5]];
  const mshare = (k, y) => { const a = MSHARE[k], t = clamp((y - 1955) / 60, 0, 1); return a[0] + (a[1] - a[0]) * t; };
  const gone = (p) => !p || p.d || p.aw || p.jail;
  const frail = (T, p, k) => {
    const a = age(p); if (a < D.CHORES[k][2]) return true;
    if (p.ill && p.ill.k !== 'the flu') return true;
    if (a > (k === YARD ? 78 : 90)) return true;
    if (p.hc && k !== FEED) for (let i = 0; i < p.hc.length; i++) if (p.hc[i][0] === 'mem' && (p.hc[i][2] || 1) >= 2) return true;
    return false;
  };
  const can = (T, h, p, k) => !gone(p) && p.hh === h.i && !frail(T, p, k);
  const works = (p) => !!p.job || p.st === 'commute';
  // Who takes one on: weighed, then one number from 0 to 1 (a hash or a roll) picks.
  const WHO = [], WGT = [];
  const taker = (T, h, k, u, but) => {
    WHO.length = WGT.length = 0; let tot = 0; const s = mshare(k, ST.C.y), hd = P(h.m[0]);
    for (let i = 0; i < h.m.length; i++) {
      const p = P(h.m[i]); if (p === but || !can(T, h, p, k)) continue; const a = age(p);
      let w = p.sex === 'm' ? s : 1 - s; if (p.sex === 'm' && k < YARD) w *= 1.4 - p.t[TR.trad] / 125;
      if (a < 18) w *= k === DISH || k === YARD ? 0.3 : k === FEED ? 1.6 : 0.05; else { if (!works(p) && p.st !== 'student') w *= 1.8; if (p !== hd && (p.pa.indexOf(hd.id) >= 0 || a > 75)) w *= 0.3; }
      WHO.push(p); WGT.push(w); tot += w;
    }
    if (!WHO.length) return null; u *= tot; for (let i = 0; i < WHO.length; i++) if ((u -= WGT[i]) < 0) return WHO[i]; return WHO[WHO.length - 1];
  };
  const cared = (T, h) => { for (let i = 0; i < h.m.length; i++) { const c = P(h.m[i]); if (c.why.caring != null && ST.caringNow(c)) return c; } return null; };
  // Two or more who could take something on, one of them grown.
  const shared = (h) => { let n = 0, g = 0; for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (gone(p)) continue; const a = age(p); if (a >= 12) n++; if (a >= 18) g++; } return n > 1 && g > 0; };
  // Dealt out from nothing (no dice).
  const dealt = (T, h, since) => {
    const r = [null, null, null, null, null, null, null];
    for (let k = 0; k < CARE; k++) { if (k === FEED && !h.an.length) continue; const p = taker(T, h, k, ST.hashK(T.seed, h.i, k, 'chore')); if (p) r[k] = [p.id, Math.max(since, p.b, k === FEED ? since : p.b + D.CHORES[k][2] * 366 | 0), -1]; }
    ST.kset(h, 'ch').ch = r; return r;
  };
  // Whoever has a chore (a place in D.CHORES), or null when nobody there can: the one on record, else the only grown-up. Pure.
  ST.choreOf = (h, k) => {
    const T = ST.T; if (!h || !h.m.length) return null; const r = h.ch ? h.ch[k] : null, p = r ? P(r[0]) : null; if (p && p.hh === h.i && !gone(p) && !frail(T, p, k)) return p;
    if (h.ch && k >= FEED) return null; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (age(q) >= 18 && can(T, h, q, k)) return q; } return null;
  };
  ST.cookOf = (h) => ST.choreOf(h, COOK);
  // What took it off somebody's hands: the death, the leaving, the divorce, the illness; or -1.
  const offHands = (T, h, q) => {
    if (!q) return -1; if (q.d) return okE(T, q.dEv) ? q.dEv : -1; if (q.aw) return okE(T, q.awEv) ? q.awEv : -1;
    if (q.ill && okE(T, q.ill.ev)) return q.ill.ev; if (q.hh !== h.i) { const a = q.why.divorce, b = q.why.sep, c = okE(T, b) ? b : a; return okE(T, c) && ST.C.day - T.ei[c].d < 200 && MOVED[T.ei[c].k] ? c : -1; }
    if (q.hc) for (let i = 0; i < q.hc.length; i++) if (q.hc[i][0] === 'mem' && okE(T, q.hc[i][3])) return q.hc[i][3];
    return -1;
  };
  const give = (h, k, p, e) => { h.ch[k] = p ? [p.id, ST.C.day, e] : null; if (k === COOK && p) ownDish(ST.T, h, p); };
  const count = (h, id) => { let n = 0; for (let k = 0; k < NC; k++) if (h.ch[k] && h.ch[k][0] === id) n++; return n; };
  // On the home's own day of the month (every third month in the far past, three months at once).
  const choreMonth = (h) => {
    const T = ST.T, C = ST.C; let x3 = 1; if (C.far) { if ((C.m + h.i) % 3) return; x3 = 3; }
    if (h.gone || !h.m.length) return;
    if (!shared(h)) { if (h.ch) { ST.kdel(h, 'ch'); if (h.unf) ST.kdel(h, 'unf'); } dishMonth(T, h); return; }
    if (!h.ch) dealt(T, h, C.day); const L = h.ch;
    // Somebody here needs looking after, or no longer does; animals came, or the last one went.
    { const c = cared(T, h), r = L[CARE]; if (c ? !r || r[0] !== c.id : r) L[CARE] = c ? [c.id, C.day, c.why.caring] : null; }
    if (!h.an.length) L[FEED] = null; else if (!L[FEED]) give(h, FEED, taker(T, h, FEED, rnd()), -1);
    // Whoever had it can't any more.
    for (let k = 0; k < CARE; k++) { const r = L[k]; if (!r) { if (k !== FEED) { const p = taker(T, h, k, 0.5); if (p) give(h, k, p, -1); } continue; } const q = P(r[0]); if (!can(T, h, q, k)) give(h, k, taker(T, h, k, rnd(), q), offHands(T, h, q)); }
    // A baby, and a child old enough.
    for (let i = 0; i < h.m.length; i++) {
      const p = P(h.m[i]), a = C.day - p.b; if (a < 31 * x3 && okE(T, p.bEv) && P(p.pa[0]) && P(p.pa[0]).hh === h.i) { const u = C.y > 1978 ? rnd() : 1, k = u < 0.18 ? DISH : u < 0.25 ? COOK : -1, m = p.pa[0]; if (k >= 0 && L[k] && L[k][0] === m) { const o = taker(T, h, k, 0.5, P(m)); if (o && age(o) >= 18) give(h, k, o, p.bEv); } }
      else if (a >= 4383 && a < 4383 + 31 * x3 && ch(0.45)) { const k = p.sex === 'm' ? (ch(0.65) ? YARD : DISH) : ch(0.7) ? DISH : YARD, r = L[k]; if (r && age(P(r[0])) >= 18 && count(h, r[0]) >= 3) give(h, k, p, okE(T, p.bEv) ? p.bEv : -1); }
    }
    // Now and then it is just asked again, by the manners of the day.
    if (ch(0.03 * x3)) { const k = ri(FEED), r = L[k], p = r ? taker(T, h, k, rnd()) : null; if (p && p.id !== r[0]) give(h, k, p, -1); }
    unfair(T, C, h, x3); dishMonth(T, h);
  };
  const LONG = 365, KEEPF = 1500;
  const unfair = (T, C, h, x3) => {
    const p = P(h.m[0]), s = p.sp >= 0 && !p.sep ? P(p.sp) : null; let w = null, o = null;
    if (s && !gone(s) && s.hh === h.i && !gone(p) && !p.ill && !s.ill && works(p) === works(s) && p.st !== 'student' && s.st !== 'student') { const a = count(h, p.id), b = count(h, s.id); if (a > 3 && b < 2) { w = p; o = s; } else if (b > 3 && a < 2) { w = s; o = p; } }
    const u = h.unf; if (!w) { if (u) ST.kdel(h, 'unf'); return; }
    if (!u || u[0] !== w.id || u[1] !== o.id) { ST.kset(h, 'unf').unf = [w.id, o.id, C.day, -1]; return; }
    if (u[3] > 0 && !okE(T, u[3])) u[3] = -1; if (C.day - u[2] < LONG) return;
    // Hardly ever said when it was how everybody lived; said more the more it is not.
    const said = 0.012 + 0.03 * clamp((C.y - 1958) / 40, 0, 1), last = u[3] > 0 ? C.day - T.ei[u[3]].d : 9999;
    if (last < 300 || !ch(said * x3)) return;
    let r = null; for (let k = 0; k < NC; k++) if (h.ch[k] && h.ch[k][0] === w.id && okE(T, h.ch[k][2]) && (!r || h.ch[k][1] > r[1])) r = h.ch[k];
    const e = ev('chorefight', [w.id, o.id], { m: 1, p: h.pl, h: 18 + ri(3), c: [r ? r[2] : begun(T, h, w)], x: { n: count(h, w.id), y: Math.floor((C.day - u[2]) / 365) }, f: -1 });
    u[3] = e; ST.keepTo(e, C.day + KEEPF); ST.clash(w, o, 'the dishes', e); ST.bump(w, o, -5, -3); h.ten = Math.min(100, h.ten + 5);
    // Some hear it.
    if (ch(clamp(0.2 + (o.t[TR.kind] - 50) / 150 + (C.y - 1970) / 160, 0.05, 0.6))) { const n = count(h, w.id) > 5 ? 2 : 1; for (let i = 0, k = DISH; k < FEED && i < n; k++) if (h.ch[k] && h.ch[k][0] === w.id && can(T, h, o, k)) { give(h, k, o, e); i++; } }
  };
  // How it began, when nothing since changed it: the wedding, what brought them to the house, or their first child.
  const begun = (T, h, p) => { const s = P(p.sp), w = s && p.ms > 0 ? ST.evOn(T, p.ms, { wedding: 1 }, p.id) : -1; if (okE(T, w)) return w; const c = h.pl >= 0 && T.L[h.pl].k === 'home' ? cameBy(T, h, T.L[h.pl]) : T.foundEv; if (c !== T.foundEv) return c; for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (k && s && k.pa.indexOf(s.id) >= 0 && okE(T, k.bEv)) return k.bEv; } return T.foundEv; };
  // For sim2.js: how much the split takes off a marriage in a week, and the fight a separation or a divorce can name.
  ST.choreDrag = (h, p, s) => { const u = h ? h.unf : null; return u && ST.C.day - u[2] > LONG && (u[0] === p.id || u[0] === s.id) && (u[1] === p.id || u[1] === s.id) ? 0.2 : 0; };
  ST.choreWhy = (h, p, s) => (ST.choreDrag(h, p, s) && h.unf[3] > 0 && okE(ST.T, h.unf[3]) ? h.unf[3] : -1);
  // Whether a divorce came down to that: it is in what it names (or what the separation named), and nothing worse is.
  const WORSE = { hardhouse: 1, leftwith: 1, drinking: 1, relapse: 1, binge: 1, affair: 1, confront: 1, jailed: 1, convicted: 1 };
  ST.choreParted = (cz) => { const T = ST.T; let f = false, bad = false; const look = (L, n) => { for (let i = 0; L && i < L.length; i++) { const c = T.ei[L[i]]; if (!c) continue; if (c.k === 'chorefight') f = true; else if (WORSE[c.k]) bad = true; else if (n && c.k === 'separated') look(c.c, 0); } }; look(cz, 1); return f && !bad; };
  // Who feeds the animals, a child too (sim15.js: who it grows fond of).
  ST.feedsThem = (h) => { const r = h.ch ? h.ch[FEED] : null, p = r ? P(r[0]) : null; return p && p.hh === h.i && !gone(p) && !p.out ? p : null; };

  // ---------- What's for supper (D86) ----------
  // h.dish: up to four dishes this home is known for, [place in D.DISHES, whose it was first, the year it came to this table,
  // the 'learneddish' that brought it back or 0]. A cook brings one of their own and one from their mother's table; the other
  // of the couple brings one from theirs. When the cook dies, what nobody else makes stops: T.dsh, [dish, whose, the death, the year, the cook
  // who had it], 60 at most, till somebody kind who came after them learns it (a roll a year in each such home, 'learneddish').
  const DN = D.DISHES.length, DMAX = 4, LOSTMAX = 60;
  const hasD = (L, c, o) => { if (L) for (let i = 0; i < L.length; i++) if (L[i][0] === c && (o == null || L[i][1] === o)) return true; return false; };
  const mine = (T, p) => Math.floor(ST.hashK(T.seed, p.id, 'dish') * DN) % DN;
  const addD = (h, c, o, y, e) => { const L = h.dish || (ST.kset(h, 'dish').dish = []); if (L.length >= DMAX || hasD(L, c)) return false; L.push([c, o, y, e || 0]); return true; };
  const ownDish = (T, h, p) => { if (!h.dish) return; const c = mine(T, p); if (!lostD(T, c, p.id)) addD(h, c, p.id, ST.C.y); };
  const lostD = (T, c, o) => { const L = T.dsh; if (L) for (let i = 0; i < L.length; i++) if (L[i][0] === c && L[i][1] === o) return true; return false; };
  // From a mother's table: what her home is known for, an older hand's first; gone or somewhere else, her own, unless it was lost with her.
  const fromHome = (T, p) => {
    for (let i = 0; i < 2; i++) { const m = p.pa[i] >= 0 ? P(p.pa[i]) : null; if (!m) continue; const h = !m.d && !m.aw && m.hh >= 0 && m.hh !== p.hh ? T.H[m.hh] : null;
      if (h && h.dish && h.dish.length) { let b = h.dish[0]; for (let j = 1; j < h.dish.length; j++) if (P(h.dish[j][1]).b < P(b[1]).b) b = h.dish[j]; return [b[0], b[1]]; }
      if (i === 0 && !lostD(T, mine(T, m), m.id)) return [mine(T, m), m.id]; }
    return null;
  };
  const setTable = (T, h) => {
    ST.kset(h, 'dish').dish = []; const p = ST.cookOf(h); if (!p) return; const y = Math.max(ST.year(h.since || ST.C.day), ST.year(p.b) + 18), s = p.sp >= 0 && P(p.sp).hh === h.i ? P(p.sp) : null;
    const a = fromHome(T, p); if (a) addD(h, a[0], a[1], y); if (!lostD(T, mine(T, p), p.id)) addD(h, mine(T, p), p.id, y);
    const b = s ? fromHome(T, s) : null; if (b) addD(h, b[0], b[1], y);
  };
  const dishMonth = (T, h) => { if (!h.dish) setTable(T, h); else if (!h.dish.length) { const p = ST.cookOf(h); if (p) ownDish(T, h, p); } if (T.dsh && T.dsh.length && (ST.C.m + h.i) % 12 === 0) learn(T, ST.C, h); };
  ST.hook('hh', choreMonth);
  // The cook dies: what no other table in town makes stops with them.
  ST.hook('die', (p, e) => {
    const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : p.hh0 != null && p.hh0 >= 0 ? T.H[p.hh0] : null, L = h ? h.dish : null; if (!L || !L.length || (h.ch && h.ch[COOK] ? h.ch[COOK][0] !== p.id : h.m.some((i) => age(P(i)) >= 18))) return;
    for (let i = 0; i < L.length; i++) {
      const c = L[i][0], o = L[i][1], q = P(o); if ((o !== p.id && !q.d) || lostD(T, c, o)) continue; let other = false;
      for (let j = 0; j < T.H.length && !other; j++) { const g = T.H[j]; if (g !== h && !g.gone && g.dish && g.m.length) other = hasD(g.dish, c, o); }
      if (other) continue; const A = T.dsh || (ST.kset(T, 'dsh').dsh = []); A.push([c, o, e, ST.C.y, p.id]); if (A.length > LOSTMAX) A.shift();
    }
    h.dish = [];
  });
  // Once a year on a home's own day, in a month of its own: whoever cooks there, if they are kind enough to want to and came after
  // somebody whose dish has stopped, has a go at it, and now and then gets it right.
  const LEARN = 0.16;
  const learn = (T, C, h) => {
    const A = T.dsh, b = ST.cookOf(h); if (!b || !(b.t[TR.kind] > 50) || age(b) < 20) return;
    for (let i = 0; i < A.length; i++) {
      const r = A[i], o = r[1], w = r[4]; let kin = false; if (r[3] === C.y || o === b.id) continue;
      for (let j = 0; j < 2 && !kin; j++) { const q = b.pa[j] >= 0 ? P(b.pa[j]) : null; if (q) kin = q.id === o || q.id === w || (q.pa[0] >= 0 && (q.pa[0] === o || q.pa[0] === w)) || (q.pa[1] >= 0 && (q.pa[1] === o || q.pa[1] === w)); }
      if (!kin || hasD(h.dish, r[0])) continue; if (!ch(LEARN)) return;
      const e = X.hold(ev('learneddish', [b.id, o], { m: 1, h: 17 + ri(2), p: h.pl, c: [r[2]], x: { d: r[0], y: C.y - r[3] }, f: 2 }));
      if (h.dish.length >= DMAX) h.dish.pop(); h.dish.unshift([r[0], o, C.y, e]); A.splice(i, 1); return;
    }
  };
  // Once a year: what a home that is gone had, and dishes nobody has made in seventy years.
  ST.hook('year', () => {
    const T = ST.T, C = ST.C; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone && (h.ch || h.dish || h.unf)) { ST.kdel(h, 'ch'); ST.kdel(h, 'dish'); ST.kdel(h, 'unf'); } }
    if (T.dsh && T.dsh.length) T.dsh = T.dsh.filter((r) => C.y - r[3] <= 70);
  });
  // What the table does to whoever eats at it, in pounds (sim18.js): its dishes, less when there is no money.
  ST.foodLb = (h) => { const L = h.dish; if (!L) return 0; let n = 0; for (let i = 0; i < L.length; i++) n += D.DISHES[L[i][0]][1]; n = n > 10 ? 10 : n < -10 ? -10 : n; return h.sav < 0 ? n * 0.5 - 4 : n; };
  // How much a home buys at the grocery next to the same home anywhere (sim4.js, sim16.js): beans in a bad month, a pot roast on
  // Sunday otherwise; nobody to cook eats out of cans and at the diner. About 1 over the whole town.
  // Less again while the garden comes in, and while there are jars to open (S21-B, D94).
  ST.tableX = (h) => (h.sav < 0 ? 0.9 : ST.cookOf(h) ? 1.02 : 0.86) * (h.jar > 0 && (ST.C.m < 4 || ST.C.m > 9) ? 0.93 : ST.C.m > 5 && ST.C.m < 9 && h.pl >= 0 && ST.T.L[h.pl].gdn ? 0.95 : 1);
  // The day of the week they do the shopping (display: the errands in close.js). Thursday to Saturday for most. Pure.
  const GDAYS = [5, 6, 6, 4, 5, 3, 2, 1];
  ST.groceryDay = (h) => GDAYS[Math.floor(ST.hashK(ST.T.seed, h.i, 'grocery') * 8)];
  // The yard when whoever keeps it is laid up and nobody else there can: { who, ev }, or null (ST.street, mowMonth above).
  ST.yardSick = (T, h) => {
    let w = null; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (gone(q)) continue; const a = age(q); if (a >= 12 && a < 75 && !q.ill) return null; if (q.ill && a >= 18 && okE(T, q.ill.ev) && ST.C.day - T.ei[q.ill.ev].d > 21) w = w || q; }
    return w;
  };
  // Old saves (T.v 27): who does what and the family dishes, from who lives there (no dice). Safe to run twice.
  const v27 = (T) => {
    const was = ST.C, y = ST.ymd(T.day); ST.C = Object.assign({ day: T.day }, y);
    try { for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone || !h.m.length) continue; if (!h.ch && shared(h)) dealt(T, h, h.since || T.day); if (!h.dish) setTable(T, h); } } finally { ST.C = was; }
  };
  { const s = X.VSTEP[27]; X.VSTEP[27] = (T) => { if (s) s(T); v27(T); }; }
  }

  // ======================= S21-B: gardens and the canning shelf (D94) =======================
  // l.gdn, a garden behind a house: [who keeps it, 1 a few rows to 3 half the yard, since what year, the last year it was
  // planted, what got at it this year (GOT: 1 frost, 2 deer, 4 raccoons, added up), that frost's 'frostkill' or -1]. It is
  // theirs only while they live there (ST.gardenOf). Somebody bold plants on their own day in April and may lose it to a late
  // frost ('frost', a root, from the day's own low: ST.C.day's T.wx); the careful plant in May. Picked in September by the
  // rain and the heat of the summer (T.wxl): the rest goes to the neighbors, or into jars.
  // l.asp: the asparagus bed of a gardener who is gone, [who, since what year]: it still comes up. (Seen only.)
  // h.jar: quarts on the shelf, 90 at most. From November to April a home eats from them and buys that much less
  // (ST.jarSave, X.hhMoney's jr and jn), a home with nothing left faster; a full shelf (FULL) keeps most short months away.
  // The simulation reads all of it: any change here changes towns, raise ST.SIM.
  {
  const FULL = ST.JARFULL = 14, JARMAX = 90, QUART = 3, WINTER = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1];
  const keeps = (p, h) => here(p) && !p.d && !p.jail && p.hh === h.i && age(p) < 88 && !(p.ill && p.ill.k !== 'the flu') && !p.out;
  const yardOk = (l) => l.k === 'home' || l.k === 'farm';
  // The garden that is really there: its row, or null when whoever kept it has moved, died or never planted this year. Pure.
  ST.gardenOf = (l, y) => { const g = l && l.gdn; if (!g || !l.hh.length) return null; const p = P(g[0]); return !p || p.d || p.aw || p.hh < 0 || ST.T.H[p.hh].pl !== l.i || (y != null && g[3] !== y) ? null : g; };
  const skill = (p) => (p.hb && p.hb.garden) || 0;
  // Who would take one up: whoever gardens, else somebody set in the old ways. How likely, by who they are and the year.
  const digs = (p, y) => { const s = skill(p), v = (s > 25 ? 0.5 : s > 0 ? 0.3 : 0) + Math.max(0, p.t[TR.trad] - 52) / 170; return v * clamp(1.35 - (y - 1950) / 110, 0.6, 1.35); };
  const bold = (T, p) => ST.hashK(T.seed, p.id, 'early') < 0.75 - p.t[TR.nerve] / 110;
  const april = (T, C, h, l) => {
    const g = l.gdn; let p = g ? P(g[0]) : null;
    if (g && !keeps(p, h)) {
      let b = null, bv = 0.12; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q === p || age(q) < 18 || !keeps(q, h)) continue; const v = digs(q, C.y) + (q.sp === p.id || q.wid === p.id || q.pa.indexOf(p.id) >= 0 ? 0.1 : 0); if (v > bv) { bv = v; b = q; } }
      if (b) { g[0] = b.id; if (!(b.sp === p.id || b.wid === p.id || b.pa.indexOf(p.id) >= 0)) { if (C.y - g[2] >= 6 && !l.asp && beds(l, p.id)) ST.kset(l, 'asp').asp = [p.id, g[2]]; g[2] = C.y; } }
      else if (p.hh === h.i && !p.d && !p.jail) return; // (laid up: nothing goes in this year)
      else { if (C.y - g[2] >= 6 && beds(l, p.id)) ST.kset(l, 'asp').asp = [p.id, g[2]]; ST.kdel(l, 'gdn'); }
      p = b;
    }
    if (!l.gdn) {
      if (!ch(0.45)) return; let b = null, bv = 0; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (age(q) < 21 || !keeps(q, h)) continue; const v = digs(q, C.y); if (v > bv) { bv = v; b = q; } }
      if (!b || !ch(Math.min(0.9, bv * (h.sav < 4000 ? 1.8 : 1)))) return; p = b;
      ST.kset(l, 'gdn').gdn = [p.id, l.k === 'farm' ? 3 : 1 + (ST.hashK(T.seed, l.i, 'plot') < 0.45 ? 1 : 0) + (h.m.length > 4 ? 1 : 0), C.y, 0, 0, -1];
    }
    if (bold(T, p)) { l.gdn[3] = C.y; l.gdn[4] = 0; l.gdn[5] = -1; }
  };
  // What the summer was like for tomatoes, from the last ninety days of the log: too little rain, or far too much, or heat.
  const summer = (T) => { const w = T.wxl || ''; let r = 0, hot = 0; for (let i = Math.max(0, w.length - 90); i < w.length; i++) { const k = w.charCodeAt(i); if (k === 114 || k === 116) r++; else if (k === 104) hot++; } return clamp((r < 16 ? 0.55 : r < 22 ? 0.8 : r > 45 ? 0.75 : 1) - hot * 0.015, 0.35, 1); };
  ST.gardenYear = summer;
  // The ones who put it up in jars: the old way, less every year. A freezer does it now.
  const canner = (h, p, y) => { let t = p.t[TR.trad]; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (age(q) >= 40 && q.t[TR.trad] > t) t = q.t[TR.trad]; } return clamp(0.34 + (t - 45) / 120 + (1985 - y) / 230 + (h.sav < 4000 ? 0.32 : 0) + (age(p) > 64 ? 0.1 : 0), 0.06, 0.85); };
  const pick9 = (T, C, h, l) => {
    const g = l.gdn; if (!g || g[3] !== C.y) return; const p = P(g[0]); if (p.d || p.hh !== h.i) return;
    let n = g[1] * 52 * (0.65 + skill(p) / 160) * summer(T); if (g[4] & 1) n *= 0.55; if (g[4] & 2) n *= 0.6; if (g[4] & 4) n *= 0.8; if (p.ill || p.out) n *= 0.5;
    const up = Math.min(JARMAX, Math.round((h.jar || 0) * 0.6 + n * canner(h, p, C.y))); if (up > 0) ST.kset(h, 'jar').jar = up; else if (h.jar) ST.kdel(h, 'jar');
    p.n[3] = Math.min(100, p.n[3] + 6); if (p.hb && p.hb.garden && p.hb.garden < 90) p.hb.garden = Math.round((p.hb.garden + 1.5) * 10) / 10;
    // The rest goes over the fence, wanted or not.
    const rest = Math.round(n * (1 - canner(h, p, C.y))); if (rest < 14 || p.t[TR.kind] < 35 || T.H.length < 2) return;
    const nb = ST.nbAdults(p); let to = null, k = 0; for (let i = 0; i < nb.length && k < 6; i++) { const q = nb[i]; if (!(ST.aff(q, p) > -20)) continue; ST.bump(q, p, 3, 2); k++; if (!to || ST.aff(q, p) > ST.aff(to, p)) to = q; }
    if (to && !ST.coarse && ch(0.3)) ev('moment', [p.id, to.id], { m: 1, h: 17, p: l.i, c: [ST.hhRoot(T, h, null)], x: { t: rest > 30 ? GIVE[ri(GIVE.length)].replace('#', String(rest)) : GIVES[ri(GIVES.length)], c: 'family' }, f: 1 });
  };
  const GIVE = ['{0} gave away # zucchini. People on that street started locking their cars.', '{0} left a sack of zucchini on {1}’s porch, rang the bell and ran. That makes # so far.', '{0} gave {1} tomatoes, beans and more squash than anybody asked for.'], GIVES = ['{0} brought {1} the first ripe tomatoes.', '{0} passed a basket of beans over the fence to {1}.'];
  // Deer and raccoons get in, on a summer day of the home's own (sim15.js: how many deer, which streets the raccoons have found).
  const july = (T, C, h, l) => {
    const g = l.gdn; if (!g || g[3] !== C.y) return; const dog = h.an.length && ST.hasPet(h, 'dog'), edge = l.k === 'farm' || l.z === 'creek' || /Ridge|Orchard|Creek/.test(l.st || '');
    const d = (edge ? 0.3 : 0.09) * ST.deerX() * (dog ? 0.4 : 1), r = ST.coonSt(T, l.st, C.y) ? 0.3 * (dog ? 0.5 : 1) : 0.02, u = rnd(); const w = u < d ? 2 : u < d + r ? 4 : 0; if (!w) return; g[4] |= w;
    if (!ST.coarse && ch(0.5)) ev('moment', [g[0]], { m: 1, h: 7, p: l.i, c: [ST.hhRoot(T, h, null)], x: { t: w === 2 ? ['Deer got into {0}’s beans overnight.', '{0} came out with the coffee and found the deer had been in the garden.'][ri(2)] : ['Raccoons had {0}’s sweet corn the night before {0} meant to pick it.', 'Something with small hands got into {0}’s garden.'][ri(2)], c: 'family' }, f: -1 });
  };
  ST.hook('hh', (h) => {
    const m = ST.C.m; if (m < 3 || m > 8 || m === 5 || m === 7) return; if (h.gone || !h.m.length || h.pl < 0) return; const T = ST.T, l = T.L[h.pl]; if (!yardOk(l)) return;
    if (m === 3) april(T, ST.C, h, l); else if (!l.gdn) return;
    else if (m === 4) { const g = l.gdn, p = P(g[0]); if (g[3] !== ST.C.y && keeps(p, h)) { g[3] = ST.C.y; g[4] = 0; g[5] = -1; } }
    else if (m === 6) july(T, ST.C, h, l); else pick9(T, ST.C, h, l);
  });
  // The frost after the first of April, once something is in the ground. Some go out at night with every bedsheet in the house.
  ST.hook('day', (C) => {
    if (C.m < 3 || C.m > 4 || (C.m === 3 && C.d < 2)) return; const T = ST.T; if (!(T.wx.lo <= 31)) return;
    let e = -1; const far = C.far; for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i], g = l.gdn; if (!g || g[3] !== C.y || g[4] & 1 || !ST.gardenOf(l)) continue; const p = P(g[0]);
      if (!far && e < 0) { e = ev('frost', [], { m: 1, h: 5, x: { lo: T.wx.lo } }); }
      if (ch(0.25 + skill(p) / 250)) continue; // (covered in time)
      g[4] |= 1; if (far) continue; const k = ev('frostkill', [p.id], { m: 1, h: 7, p: l.i, c: [e], x: { lo: T.wx.lo }, f: -1 }); if (T.ei[k]) ST.keepTo(k, C.day + 400); g[5] = k; p.n[3] = Math.max(0, p.n[3] - 6);
    }
    if (e > 0 && T.ei[e] && T.ei[e].keep) T.ei[e].keep = C.day + 401; // (as long as whatever it killed is on record)
  });
  // Once a year: the jars of a home that is gone, and a garden behind a house that is not there or has stood empty.
  ST.hook('year', () => {
    const T = ST.T, y = ST.C.y; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone && h.jar) ST.kdel(h, 'jar'); }
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.asp && (!yardOk(l) || y - l.asp[1] > 80)) ST.kdel(l, 'asp'); const g = l.gdn; if (!g) continue; if (g[5] > 0 && !T.ei[g[5]]) g[5] = -1; if (!yardOk(l) || (!l.hh.length && y - g[3] > 1)) { if (yardOk(l) && y - g[2] >= 6 && beds(l, g[0])) ST.kset(l, 'asp').asp = [g[0], g[2]]; ST.kdel(l, 'gdn'); } }
  });
  // What a month's groceries are lighter by, in dollars and in quarts: a garden in the summer, the shelf in the winter. Pure.
  const JS = [0, 0];
  ST.jarSave = (h, m, y) => {
    JS[0] = JS[1] = 0; if (WINTER[m]) { if (h.jar > 0) { const n = Math.min(h.jar, Math.round((3 + h.m.length * 1.5) * (h.sav < 1500 ? 1.7 : 1))); JS[0] = n * QUART; JS[1] = n; } }
    else if (m >= 6 && m <= 8 && h.pl >= 0) { const l = ST.T.L[h.pl]; if (l.gdn) { const g = ST.gardenOf(l, y); if (g) JS[0] = Math.round(8 + g[1] * 9 * (g[4] ? 0.5 : 1)); } }
    return JS;
  };
  ST.jarEat = (h, n) => { const k = (h.jar || 0) - n; if (k > 0) ST.kset(h, 'jar').jar = k; else ST.kdel(h, 'jar'); };
  // How much less likely a month comes up short with a full shelf (ST.shortMonth above).
  // One gardener in five put in asparagus, and it outlives them (no dice).
  const beds = (l, i) => ST.hashK(ST.T.seed, l.i, i, 'asp') < 0.2;
  ST.shelfX = (h) => (WINTER[ST.C.m] && h.jar >= FULL ? 0.3 : 1);
  // And a way through one, for a shelf that is not full: nothing but what is in the jars.
  ST.SHORTWAYS.push({ k: 'jars', ok: (h, ad) => (WINTER[ST.C.m] && h.jar >= 8 ? [48 + ad[0].t[TR.trad] / 6, h] : null), do: (h, ad, mo, w, x) => { x.n = Math.min(h.jar, 14); ST.jarEat(h, x.n); ST.mv('in', null, 'h', h, 70, 'saved'); } });
  // The fair (sim11.js): only somebody with a garden this year wins with vegetables, and what the frost and the deer left counts.
  ST.tomatoes = (T, p, y) => { const h = HH(p), g = h && h.pl >= 0 ? ST.gardenOf(T.L[h.pl], y) : null; return !g || g[0] !== p.id ? null : g[4] & 1 ? -18 : g[4] ? -8 : 4; };
  // Two who keep taking it from each other: the ribbon's winner and last time's.
  ST.tomatoRival = (T, C, w) => {
    let q = null; for (let n = 1; n <= 3 && !q; n++) { const o = T.fy[C.y - n], r = o ? o.ribbons.find((x) => x[1] === 'garden' && x[0] !== w.id && C.day - P(x[0]).b > 6574 + n * 366) : null; if (r) q = P(r[0]); } if (!q || !here(q) || q.jail) return;
    ST.bump1(q, w, -6, -3); if (!ST.coarse) ev('moment', [w.id, q.id], { m: 1, h: 12, p: ST.firstLot('park') ? ST.firstLot('park').i : undefined, c: [HH(w) ? ST.hhRoot(T, HH(w), null) : T.foundEv], x: { t: ['{0}’s tomatoes took the ribbon. {1} looked at them for a long time and said they were very red.', '{0} beat {1} for the tomato ribbon at the fair. {1} asked, twice, what {0} feeds them.'][ri(2)], c: 'town' }, f: 1 });
  };
  }

  // ======================= S21-C: herds (D57) =======================
  // b.hd, on a farm with animals: { k: 'dairy' or 'beef', n: how many cows, sick: the day half of them went (0 never), ev: that
  // event or -1, mx: the most it ever had, ck: the last milk check (a beef herd's month), cd: the one before }. null once the last
  // of the herd is sold; undefined on a farm that only ever grew crops. b.cats: the barn cats, nobody's and everybody's.
  // About half of a dairy's month is the milk check, a quarter of a beef farm's year the calves sold in October (businesses(), sim3.js).
  // The simulation reads all of it: any change here changes towns, raise ST.SIM.
  {
  const kindOf = (T, l) => { const r = ST.hashK(T.seed, l.i, 'dairy'); return r < 0.55 ? 'dairy' : r < 0.85 ? 'beef' : ''; };
  // How many cows its barn and its ground carry, more as the years go by. Pure.
  const room = (T, l, k, y) => { const r = ST.hashK(T.seed, l.i, 'barn'), g = Math.min(70, Math.max(0, y - 1966)); return Math.round(k === 'dairy' ? (22 + r * 22) * (1 + g * 0.012) : (18 + r * 30) * (1 + g * 0.005)); };
  ST.herdRoom = (T, l) => (l.biz && l.biz.hd ? room(T, l, l.biz.hd.k, ST.year(T.day)) : 0);
  const herdOf = (T, l, y, f) => { const k = kindOf(T, l); if (!k) return null; const n = Math.max(6, Math.round(room(T, l, k, y) * f)); return { k: k, n: n, sick: 0, ev: -1, mx: n, ck: 0, cd: 0 }; };
  const cats = (T, l) => 3 + Math.floor(ST.hashK(T.seed, l.i, 'cats') * 8);
  { const o0 = ST.openBiz; ST.openBiz = (lot, type, owner, cash) => { const l = o0(lot, type, owner, cash); if (type === 'farm') { const T = ST.T, hd = herdOf(T, l, ST.year(T.day), 0.95); if (hd) ST.kset(l.biz, 'hd').hd = hd; ST.kset(l.biz, 'cats').cats = cats(T, l); } return l; }; }
  // What the milk brings that year next to an ordinary one: the price (D.ERA milk) times what a cow gives, which has nearly
  // trebled. About 1 over the years; half of a swing is made up by feeding less or milking more.
  const milkX = (y) => { const v = ST.WY(y).milk * (0.55 + Math.max(0, Math.min(60, y - 1964)) * 0.018); return 0.5 + 0.5 * v; };
  const SH = { dairy: 0.5, beef: 0.25 }; let part = 0;
  ST.herdTrade = (T, l, C, s) => {
    const h = l.biz.hd; part = 0; if (!h) return s; const sh = SH[h.k], full = Math.min(1, h.n / room(T, l, h.k, C.y)), dry = ST.dryY(T) === C.y ? 0.9 : 1;
    const v = sh * 1.14 * full * dry * (h.k === 'dairy' ? milkX(C.y) : C.m === 9 ? 7 : 5 / 11), f = (1 - sh) * s + v; part = f > 0 ? v / f : 0; return f;
  };
  const okEv = (T, i) => i != null && i > 0 && !!T.ei[i];
  const start = (T, l, o) => { const a = [o ? o.why.biz : -1, l.biz.ev, T.foundEv]; for (let i = 0; i < 3; i++) if (okEv(T, a[i])) return a[i]; return -1; };
  // The last of the herd goes up the ramp: with the farm itself (end), or because it was too few, or too much work, to go on.
  // What is left after what was owed on them goes into the farm's till; whoever bought its milk has to look elsewhere (D68).
  const LEFT = { dairy: 260, beef: 220 };
  ST.herdSale = (l, causes, end) => {
    const T = ST.T, b = l.biz, h = b && b.hd; if (!h) return -1; const o = l.own >= 0 ? P(l.own) : null, w = o && here(o) ? [o.id] : [];
    const c = []; [h.ev].concat(causes || []).forEach((x) => { if (okEv(T, x) && c.indexOf(x) < 0) c.push(x); }); if (!c.length) c.push(start(T, l, o));
    // (While the shops still know where their milk comes from.)
    const g = h.k === 'dairy' ? T.L.find((x) => x.k === 'grocery' && x.biz && !x.biz.closed && x.biz.sup && x.biz.sup.some((r) => r[1] === l.i)) : null;
    const e = X.hold(ev('herdsale', w, { m: 3, h: 10, p: l.i, c: c.slice(0, 3), x: { n: h.n, mx: h.mx, hk: h.k, fam: l.fam || (o ? o.ln : ''), end: end ? 1 : 0 }, f: -2 }));
    ST.mv('in', null, 'b', l, h.n * LEFT[h.k], 'herdsold'); X.dbAdd(l, 'i', h.n * LEFT[h.k]); if (o && !o.d) ST.mem(o, e, -2);
    ST.kset(b, 'hd').hd = null; ST.placesChanged(); if (h.k === 'dairy') ST.lostSup(l, e, 'the ' + l.n);
    const q = g && g.own >= 0 ? P(g.own) : null; if (w.length && q && here(q) && !q.jail && !o.jail && q !== o && q.hh !== o.hh) { X.hold(ev('calledpete', [o.id, q.id], { m: 1, h: 18, p: l.i, c: [e], x: {}, f: 0 })); ST.bump1(q, o, 5, 6); }
    return e;
  };
  { const c0 = ST.closeBiz; ST.closeBiz = (pl, causes, kind, red) => { const e = pl.k === 'farm' && pl.biz && pl.biz.hd ? ST.herdSale(pl, causes, 1) : -1; return c0(pl, e > 0 ? causes.filter((x) => okEv(ST.T, x)).slice(0, 2).concat([e]) : causes, kind, red); }; }
  // A herd's month, after the farm's own (businesses(), sim3.js): the check is written down; it grows back toward what the barn
  // holds; about one year in a hundred, oftener in a drought, half of it dies in a few weeks; and some let the last ones go.
  ST.herdMonth = (l, o, net) => {
    const T = ST.T, C = ST.C, b = l.biz; if (C.m === 5) ST.kset(b, 'cats').cats = clamp((b.cats || cats(T, l)) + ri(4) - 2 + (b.cats < 4 ? 1 : 0), 2, 13);
    const h = b.hd; if (!h) { if (o && C.m === 3) restock(T, l, o, C); return; } h.cd = h.ck; h.ck = Math.round(Math.max(0, net) * part);
    const R = room(T, l, h.k, C.y); if (h.n < R) { if (ch(0.7)) h.n += Math.max(1, Math.round(R * 0.01)); if (h.n > h.mx) h.mx = h.n; } if (!o) return;
    const dry = ST.dryY(T) === C.y;
    if (h.n > 9 && (!h.sick || C.day - h.sick > 1800) && ch((dry ? 4 : 1) * (ST.TEST.herdsick || 1) / 1200)) {
      const from = h.n; h.n = Math.max(4, Math.round(h.n * (0.45 + rnd() * 0.12))); h.sick = C.day;
      const bad = dry ? ST.dryEv(T) : lately(T, C.day - 150); h.ev = X.hold(ev('herdsick', [o.id], { m: 3, h: 6, p: l.i, c: [bad > 0 ? bad : start(T, l, o)], x: { n: from - h.n, left: h.n, hk: h.k, fam: l.fam || o.ln, dry: dry ? 1 : 0 }, f: -3 })); ST.mem(o, h.ev, -2); o.n[3] = Math.max(0, o.n[3] - 15);
      const bill = Math.min(1800, Math.max(0, b.cash)); if (bill) { ST.mv('b', l, 'out', null, bill, 'herdvet'); X.dbAdd(l, 'o', bill); } return;
    }
    if (h.sick && !okEv(T, h.ev)) h.ev = -1;
    // Letting them go: after a sickness with little in the till; too old for five in the morning with nobody after them; or years
    // of milk that brings less than the feed (x.lo: a few small dairies quit it even with money in the bank).
    const cheap = h.k === 'dairy' && ST.WY(C.y).milk < 0.9, sick = h.sick && C.day - h.sick < 900 && b.cash < 9000 ? 0.08 : 0, old = age(o) >= 66 ? (h.k === 'dairy' ? 0.02 : 0.008) : 0, low = !cheap ? 0 : b.red >= 4 || ST.farmDebt(l) > 0.6 * ST.landV(l) ? 0.04 : 0.005, other = !(sick + old + low) || T.L.some((q) => q !== l && q.biz && !q.biz.closed && q.biz.hd), u = (sick + old * (other ? 1 : 0.4) + low * (other ? 1 : 0.3)) * (ST.TEST.herdsale || 1); // (the last herd in town holds on longer)
    if (u && ch(u)) { const e = ST.herdSale(l, [HH(o) ? HH(o).why.land : -1, dry ? ST.dryEv(T) : -1, sick ? -1 : T.econ.rec, sick ? -1 : start(T, l, o)], 0); if (e > 0 && low && !sick && !old) T.ei[e].x.lo = 1; }
  };
  // The hard weather of the last months, or -1.
  const HARD = { blizzard: 1, coldsnap: 1, flood: 1, heatwave: 1, tornado: 1 }, lately = (T, from) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > from; i--) if (HARD[T.E[i].k]) return T.E[i].i; return -1; };
  // A barn that stood empty: a younger farmer with something in the till buys a few head at the sale barn in Milford.
  const restock = (T, l, o, C) => {
    if (l.biz.cash < 12000 || age(o) > 60 || ST.dryY(T) === C.y || !ch(T.L.some((q) => q.biz && !q.biz.closed && q.biz.hd) ? 0.06 : 0.35)) return; /* (sooner in a town with no herd left) */ const h = herdOf(T, l, C.y, 0.35); if (!h) return; ST.kset(l.biz, 'hd').hd = h; ST.placesChanged();
    ST.mv('b', l, 'out', null, h.n * LEFT[h.k], 'herdbought'); X.dbAdd(l, 'o', h.n * LEFT[h.k]); if (!ST.coarse) ev('moment', [o.id], { m: 1, h: 15, p: l.i, c: [start(T, l, o)], x: { t: '{0} came home from the sale barn in Milford with ' + h.n + ' head of cattle and stood looking at them until dark.', c: 'work' }, f: 1 });
  };
  // Calving: one night in the first half of March the light in the barn stays on. (ST.awake, sim8.js: who is up.)
  ST.hook('day', (C) => {
    if (C.m !== 2 || C.d < 2 || C.d > 15 || ST.coarse) return; const T = ST.T;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i], b = l.biz; if (l.k !== 'farm' || !b || b.closed || !b.hd || l.own < 0 || 2 + Math.floor(ST.hashK(T.seed, l.i, 'calf') * 14) !== C.d) continue; const o = P(l.own); if (!here(o) || o.jail) continue; ev('calving', [o.id], { m: 1, h: 3, p: l.i, c: [start(T, l, o)], x: { fam: l.fam || o.ln, hk: b.hd.k, n: Math.max(2, Math.round(b.hd.n * (0.6 + rnd() * 0.3))) }, f: 1 }); }
  });
  // Old saves (T.v 27): the farms still running get the herd their barn would hold by now, and their cats (no dice). Safe to run twice.
  const v27 = (T) => { const y = ST.ymd(T.day).y; T.L.forEach((l) => { const b = l.biz; if (l.k !== 'farm' || !b || b.closed || b.cats !== undefined) return; if (!l.corp) { const h = herdOf(T, l, y, 1); if (h) ST.kset(b, 'hd').hd = h; } ST.kset(b, 'cats').cats = cats(T, l); }); };
  { const s = X.VSTEP[27]; X.VSTEP[27] = (T) => { if (s) s(T); v27(T); }; }
  }

  // ---------- Old saves (T.v 21) ----------
  // Every house gets a year and seven parts from its lot (no dice), worn to about the condition the house was in. What
  // stood on a lot before is not known (no l.kh). Safe to run twice.
  X.VSTEP[21] = (T) => {
    const y = ST.year(T.day), f = T.ei && T.ei[T.foundEv] ? T.ei[T.foundEv].d : -1;
    T.L.forEach((l) => {
      if (l.k !== 'home' || l.pt) return;
      ST.kset(l, 'yb').yb = l.b && l.b > f ? ST.year(l.b) : oldYb(T, l); ST.kset(l, 'pt').pt = oldParts(T, l, y, l.cd == null ? 60 : l.cd);
      if (l.cd == null) ST.kset(l, 'cd').cd = 60;
    });
  };
  X.VMAX = 21;

  (ST.simLoaded = ST.simLoaded || {}).sim17 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
