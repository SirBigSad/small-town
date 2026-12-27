// Small Town: homes and what is in them (PLAN-REAL S15). S15-A: a house made of seven parts that wear out, break and get
// fixed or don't (D81), the cold snap, and a fire from the spark to what was saved (D95).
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
  const yNow = (C) => C.y + C.m / 12;
  const isBr = (br, i) => { if (br) for (let n = 0; n < br.length; n++) if (br[n][0] === i) return br[n]; return null; };
  // The condition the parts add up to, 0 to 100: a part takes off more the nearer it is to its last year, and most once it
  // is broken. l.cd (S3-C, R50) moves toward it.
  const cdOfParts = (pt, br, lf, now) => {
    let w = 0;
    for (let i = 0; i < N; i++) { const x = Math.max(0, now - pt[i]) / lf[i]; w += D.PARTS[i][4] * (isBr(br, i) ? 1.5 : x >= 1 ? 1 : x * x); }
    return w > 100 ? 0 : 100 - w;
  };
  ST.partsCd = (T, l, C) => cdOfParts(l.pt, l.br, lives(T, l.i), yNow(C));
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
  ST.noHouse = (l) => { ['yb', 'pt', 'br', 'add', 'sd', 'pe'].forEach((k) => ST.kdel(l, k)); };
  const beds = (T, l) => { let s = D.HSTYLE[0]; for (let i = 1; i < D.HSTYLE.length; i++) if (l.yb >= D.HSTYLE[i][0]) s = D.HSTYLE[i]; return s[2] + Math.floor(ST.hashK(T.seed, l.i, 'beds') * (s[3] - s[2] + 1)) + (l.add || 0); };
  // The whole house as it stands: { yb, style, beds, parts: [{ k, i, y, age, life, due, br, orig }] }. Pure.
  ST.house = (l, day) => {
    const T = ST.T; if (!l || l.k !== 'home' || !l.pt) return null;
    const c = ST.ymd(day == null ? T.day : day), now = c.y + c.m / 12, lf = lives(T, l.i); let st = D.HSTYLE[0]; D.HSTYLE.forEach((s) => { if (l.yb >= s[0]) st = s; });
    return { yb: l.yb, style: st[1], beds: beds(T, l), add: l.add || 0, parts: D.PARTS.map((p, i) => ({ k: p[0], i: i, y: l.pt[i], age: Math.max(0, c.y - l.pt[i]), life: lf[i], due: now - l.pt[i] > lf[i] - 1, br: isBr(l.br, i), orig: l.pt[i] <= l.yb })) };
  };
  // More than one and a half people to a room, the front room counted: grandmother is on the couch. Pure.
  ST.crowded = (h) => { if (h.m.length < 5 || h.pl < 0) return false; const T = ST.T, l = T.L[h.pl]; return l.k === 'home' && !!l.pt && h.m.length > 1.5 * (beds(T, l) + 1); };
  // A house with no heat in the cold months, or with the wet coming in: more sickness (health(), sim2.js).
  ST.coldRisk = (p, C) => {
    const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (!l || !l.br) return 1;
    return l.k !== 'home' ? 1 : isBr(l.br, FURN) && COLD[C.m] ? 1.4 : isBr(l.br, ROOF) || isBr(l.br, PIPE) ? 1.15 : 1;
  };

  // What brought this family to this house (kept for the last ten years of the past and in play), else the last thing the
  // town remembers about them: what a broken part cites when no weather broke it.
  const welcome17 = ST.welcome;
  ST.welcome = (h, cause, rate) => {
    const r = welcome17(h, cause, rate);
    if (rate == null && cause > 0 && h.pl >= 0) { const T = ST.T, l = T.L[h.pl]; if (l.k === 'home' && okE(T, cause)) { ST.kset(l, 'pe').pe = cause; if (!deep(T)) X.hold(cause); } }
    return r;
  };
  const cameBy = (T, h, l) => {
    if (okE(T, l.pe) && T.ei[l.pe].w.some((id) => h.m.indexOf(id) >= 0)) return l.pe;
    for (let i = T.E.length - 1, n = 0; i >= 0 && n < 3000; i--, n++) { const e = T.E[i]; if (e.m >= 2 && e.k !== 'loandenied' && e.w.some((id) => h.m.indexOf(id) >= 0)) return e.i; }
    return T.foundEv;
  };
  // A part gives out. o: { c: the cold snap, m, x }.
  const fail = (T, h, l, i, ad, o) => {
    const x = Object.assign({ pt: i, y: l.pt[i] }, l.pt[i] <= l.yb ? { o: 1 } : null, o.x), e = ev('partfail', [ad.id], { m: o.m || 1, p: l.i, h: o.h, c: [o.c > 0 ? o.c : cameBy(T, h, l)], x: x, f: -1 });
    const b = [i, ST.C.day, e, 0]; if (!l.br) ST.kset(l, 'br').br = []; l.br.push(b); return b;
  };
  // A new part: the house looks better for it at once.
  const renew = (T, l, i) => {
    const b = isBr(l.br, i); if (b) { const e = T.ei[b[2]]; if (e && e.keep === 2) e.keep = 0; l.br.splice(l.br.indexOf(b), 1); if (!l.br.length) ST.kdel(l, 'br'); }
    l.pt[i] = ST.C.y; ST.kset(l, 'cd').cd = r1(Math.min(100, l.cd + D.PARTS[i][4] * 0.9));
  };
  // The council has the worst of a house put right (eyesoreDone, sim7.js): the n parts furthest gone.
  ST.houseRedo = (l, n) => {
    const T = ST.T, lf = lives(T, l.i), now = yNow(ST.C);
    [0, 1, 2, 3, 4, 5, 6].map((i) => [i, isBr(l.br, i) ? 9 : (now - l.pt[i]) / lf[i]]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n).forEach((x) => renew(T, l, x[0]));
  };
  // The work is paid for: a bit under half goes over the hardware store's counter.
  const paidWork = (T, cost) => { const hw = ST.firstLot('hardware'); if (hw && hw.biz && !hw.biz.closed) { ST.mv('in', null, 'b', hw, cost * 0.45, 'repairs'); ST.kset(hw.biz, 'rin').rin = (hw.biz.rin || 0) + Math.round(cost * 0.45); X.shopIn(hw, cost * 0.45); } else T.leak += cost * 0.45; };
  const DIDT = ['{0} put a new roof on the house.', '{0} had a new furnace put in.', '{0} had the house rewired.', '{0} got the pipes done.', '{0} had the house painted. It was time.', '{0} rebuilt the front porch.', '{0} put in new windows.'];
  const DIDH = ['{0} put a new roof on the house with {0h} own two hands.', '{0} got a new furnace going without calling anybody.', '{0} rewired the house, one room at a time.', '{0} spent the weekend under the sink, and the pipes hold.', '{0} painted the house. It took all week.', '{0} rebuilt the front porch with {0h} own two hands.', '{0} put in new windows, one a night.'];
  const handyIn = (h, i, over) => { const s = D.PARTS[i][5]; for (let n = 0; n < h.m.length; n++) { const q = P(h.m[n]); if (q.hb && q.hb[s] > over && age(q) >= 16 && age(q) < 72) return q; } return null; };
  // What gets looked at first: heat, water, the roof, the wiring, then what only shows.
  const FIRST = [FURN, PIPE, ROOF, WIRE, 5, 6, 4];
  // One broken part a month gets its chance. Paid out of what is put by (the family then lives on less until it is made
  // up: h.fix, X.hhMoney, sim4.js), or somebody who owes a favor comes over, or the bank is asked, or it is left.
  const mend = (T, h, l, ad) => {
    let b = null; for (let n = 0; n < N && !b; n++) b = isBr(l.br, FIRST[n]); if (!b) return;
    const i = b[0], fresh = b[1] >= ST.C.day - 31, need = i <= PIPE, hand = handyIn(h, i, 55), cost = Math.round(D.PARTS[i][3] * (0.85 + rnd() * 0.3) * (hand ? 0.55 : 1) / 50) * 50;
    if (!h.own) {
      // The landlord: a kind or sharp one sees to it, the bank about half the time (S3-B, R48).
      const lh = ST.lordHH(l, h), lord = lh ? ST.adults(lh)[0] : null, v = lord ? (lord.t[TR.kind] + lord.t[TR.wit]) / 200 : 0.4;
      if ((!lh || lh.sav > cost + 2000) && ch(fresh ? v : v * 0.25)) { if (lh) ST.mv('h', lh, 'out', null, cost, 'repairs'); else ST.bankIn(-cost); paidWork(T, cost); renew(T, l, i); return; }
      left(T, h, l, b, ad, lord ? lord.id : -2); return;
    }
    // An owner over 72 with nobody handy at home, or one drinking hard, puts it off (S3-C, R50).
    const slow = (age(ad) > 72 && !hand) || ad.drink >= 2, will = (need ? (fresh ? 0.9 : 0.5) : fresh ? 0.45 : 0.12) * (slow ? 0.3 : 1);
    if (h.sav > cost + (need ? 800 : 5000)) {
      if (!ch(will)) { if (slow && need && !b[3]) left(T, h, l, b, ad, null, 1); return; }
      ST.mv('h', h, 'out', null, cost, 'repairs'); ST.kset(h, 'fix').fix = (h.fix || 0) + cost; paidWork(T, cost); renew(T, l, i);
      if (!ST.coarse && (need || ch(0.5))) { const q = hand || ad; ev('moment', [q.id], { m: 1, p: l.i, x: { t: (hand ? DIDH : DIDT)[i], c: 'money' } }); }
      return;
    }
    const s = D.PARTS[i][5], o = ad.fv ? X.owedBy(ad, (q) => q.hh !== h.i && q.hb && q.hb[s] > 40 && age(q) < 70) : null;
    if (o && ch(0.35)) { X.callIn(ad, o, 'came over and fixed the ' + D.PARTS[i][0], [b[2]]); renew(T, l, i); return; }
    if (age(ad) > 75 && !hand && ch(0.3) && ST.oldFix(h, l, ad)) { renew(T, l, i); return; }
    if (need && !b[3] && !(h.why.denied != null && T.ei[h.why.denied] && ST.C.day - T.ei[h.why.denied].d < 365) && h.sav > -2500) {
      if (X.bankAsk(ad, cost, 'repair', b[2])) {
        const mi = X.bankMgr(), e = !deep(T) && mi >= 0 && mi !== ad.id ? ev('loan', [mi, ad.id], { m: 2, c: [b[2]], p: l.i, x: { amt: cost, bank: 1, pt: i } }) : -1;
        ST.mv('in', null, 'h', h, cost, 'bankloan'); X.bankLend(h, ad, cost, 36, 'repair', e); ST.mv('h', h, 'out', null, cost, 'repairs'); paidWork(T, cost); renew(T, l, i); return;
      }
    }
    left(T, h, l, b, ad);
  };
  // Left broken: a bucket in the hall, a space heater by the bed. ld: the landlord who has not come (-2 the bank).
  const left = (T, h, l, b, ad, ld, sl) => {
    if (b[3]) return; b[3] = 1;
    if (ld != null) h.ten = clamp(h.ten + 5, 0, 100);
    if (deep(T)) { const e = T.ei[b[2]]; if (b[0] === FURN && e && !e.keep) e.keep = 2; return; } // (kept until it is fixed: a fire may come of it)
    ev('leftbroken', ld >= 0 ? [ad.id, ld] : [ad.id], { m: 1, p: l.i, c: [b[2]], x: ld != null ? { pt: b[0], ld: 1 } : sl ? { pt: b[0], sl: 1 } : { pt: b[0] }, f: -1 });
  };
  // Storms of the last month, from the weather log.
  const stormy = (T) => { const w = T.wxl || ''; for (let i = Math.max(0, w.length - 30); i < w.length; i++) if (w.charCodeAt(i) === 116) return true; return false; };
  // Each month a lived-in house is looked over (house(), sim4.js, on the household's own day): parts past their life may
  // give out (the furnace in the cold months, the roof after a storm, windows in winter, the rest any time), broken ones
  // get their chance, and the condition follows.
  ST.houseMonth = (h, l, ad) => {
    const T = ST.T, C = ST.C;
    if (l.sd != null) { ST.houseCatchUp(l, C.day); ST.kdel(l, 'sd'); }
    const lf = lives(T, l.i), now = yNow(C), pt = l.pt;
    if (ad) {
      // What nobody was there to see break, the new family finds.
      if (l.br) for (let n = 0; n < l.br.length; n++) if (!l.br[n][2]) { const b = l.br[n]; b[2] = ev('partfail', [ad.id], { m: 1, p: l.i, c: [cameBy(T, h, l)], x: { pt: b[0], y: pt[b[0]], mt: 1 }, f: -1 }); b[1] = C.day; }
      for (let i = 0; i < N; i++) {
        const a = now - pt[i]; if (a <= D.PARTS[i][1] || a <= lf[i] || isBr(l.br, i)) continue;
        const odds = i === FURN ? (COLD[C.m] ? 0.12 : 0) : i === ROOF ? (stormy(T) ? 0.16 : 0) : i === 6 ? (C.m <= 1 || C.m === 11 ? 0.14 : 0) : i === 4 ? 0.09 : i === 5 ? 0.06 : 0.035;
        if (odds && ch(odds)) { fail(T, h, l, i, ad, { x: null }); break; }
      }
      if (l.br) {
        const c0 = COLD[C.m]; mend(T, h, l, ad);
        const f = c0 && isBr(l.br, FURN), wet = isBr(l.br, ROOF) || isBr(l.br, PIPE);
        if (f || wet) { for (let n = 0; n < h.m.length; n++) { const q = P(h.m[n]); q.n[0] = Math.max(0, q.n[0] - 10); } h.ten = clamp(h.ten + 1, 0, 100); }
      }
      // A family short of room, with the money, builds one on.
      if (h.own && h.m.length > 4 && h.sav > 20000 && (l.add || 0) < 2 && age(ad) < 65 && ST.crowded(h) && ch(0.06)) {
        ST.mv('h', h, 'out', null, 5000, 'repairs'); paidWork(T, 5000); ST.kset(l, 'add').add = (l.add || 0) + 1; ST.kset(l, 'cd').cd = r1(Math.min(100, l.cd + 4));
        if (!ST.coarse) ev('moment', [ad.id], { m: 1, p: l.i, x: { t: '{0} built a bedroom onto the back of the house. It was getting tight in there.', c: 'family' } });
      }
    }
    const tg = cdOfParts(l.pt, l.br, lf, now) - (h.own ? 0 : 5);
    ST.kset(l, 'cd').cd = r1(clamp(l.cd + (tg - l.cd) * 0.08, 0, 100));
  };
  // An empty house settles a whole year at a time (X.catchUp, sim13.js: no dice, the same however often it is looked at):
  // parts past their life give out with nobody to see, and nobody paints it. Once a year (streets(), sim4.js) and when
  // somebody moves in.
  ST.emptyYear = (o, k, h) => {
    const T = ST.T, day = (k + 1) * 365, y = ST.year(day), lf = lives(T, o.li);
    for (let i = 0; i < N; i++) if (y - o.pt[i] > lf[i] && !isBr(o.br, i) && (h * (i * 7 + 13)) % 1 < 0.45) o.br.push([i, day, 0, 0]);
    o.cd = r1(clamp(o.cd + (cdOfParts(o.pt, o.br, lf, y) - 6 - o.cd) * 0.4, 0, 100));
  };
  ST.emptyHouse = (l, day) => ({ uid: 'h' + l.i, li: l.i, sd: l.sd != null ? l.sd : l.v || day, pt: l.pt, br: (l.br || []).slice(), cd: l.cd });
  ST.houseCatchUp = (l, day) => {
    if (!l.pt) return; const o = X.catchUp(ST.emptyHouse(l, day), day, ST.emptyYear, 365, null);
    ST.kset(l, 'sd').sd = o.sd; ST.kset(l, 'cd').cd = o.cd; if (o.br.length) ST.kset(l, 'br').br = o.br;
  };

  // ---------- The cold snap ----------
  // The first night under 10 degrees in ten days ('coldsnap', a root: weather has no cause). On each night of it the
  // furnaces and pipes past their life may give out; how many did is kept on it (x.n, x.p).
  ST.hook('day', (C) => {
    if (!COLD[C.m]) return; const T = ST.T, w = T.wxl; if (!w || w.charCodeAt(w.length - 1) !== 99) return; // 'c'
    let run = 1; while (run < w.length && w.charCodeAt(w.length - 1 - run) === 99) run++;
    let e = -1;
    if (w.slice(-11, -run).indexOf('c') < 0 && run === 1) e = ev('coldsnap', [], { m: 2, h: 5, x: { t: Math.round(T.wx.lo) } });
    else for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 21; i--) if (T.E[i].k === 'coldsnap') { e = T.E[i].i; break; }
    if (e < 0) return;
    const x = T.ei[e].x, now = yNow(C), p1 = run === 1 ? 0.45 : 0.25;
    for (let li = 0; li < T.L.length; li++) {
      const l = T.L[li]; if (l.k !== 'home' || !l.hh.length || !l.pt) continue;
      const old = now - l.pt[FURN] > 18, pip = now - l.pt[PIPE] > 40; if (!old && !pip) continue;
      const lf = lives(T, li), h = T.H[l.hh[0]], ad = ST.adults(h)[0]; if (!ad) continue;
      for (let n = 0; n < 2; n++) {
        const i = n ? PIPE : FURN; if (!(now - l.pt[i] > lf[i]) || isBr(l.br, i) || !ch(n ? p1 * 0.7 : p1)) continue;
        x[n ? 'p' : 'n'] = (x[n ? 'p' : 'n'] || 0) + 1;
        fail(T, h, l, i, ad, { c: e, h: n ? 6 : 3, m: !deep(T) && (x.n || 0) + (x.p || 0) === 1 ? 2 : 1, x: { sn: run } });
      }
      if (l.br) mend(T, h, l, ad);
    }
  });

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
