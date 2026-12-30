// Small Town: animals (S13). The simulation reads this. Any change here changes towns: raise ST.SIM.
// Every animal in town is somebody (D43): a breed, a temper, a body that greys, a home, the people it loves (D45), and an
// end that comes slowly enough to see (D51). Their few big days (how long they live, an illness that gets them) are set
// with the dice the day they come; the body in between is caught up when its household has its day of the month (D110).
(function (ST) {
  'use strict';
  const X = ST.X, D = ST.D, TR = D.TR, P = ST.P, here = ST.here, HH = ST.HH, ch = ST.ch, ri = ST.ri, rnd = ST.rnd, pick = ST.pick;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ev = (k, w, o) => ST.ev(k, w, o);
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const okE = (T, i) => i != null && i > 0 && !!T.ei[i];

  // ---------- the animals (D43) ----------
  // T.A, in the order they came (T.ai the next number), each:
  //   i, uid ('a12', the hash's name for it, X.catchUp), n name ('' a stray nobody has named), k 'dog', 'cat' or 'horse',
  //   br its breed (D.BREEDS), mx 1 part something else, sx, b born, d died (0 alive), hh its household (-1 a stray, -2 gone
  //   from town with its people or sold, -3 at the shelter in Milford), gd the day it went, ma and pa its mother and father
  //   (-1 nobody knows), tm temper (bits, D.TEMPB), fx its fixed points { life: the day it dies, il: the day an illness
  //   begins, 0 for none, fl: the day it began to fail, 0 before, wild: 1 a hard life, till somebody takes it in }, sd the day its body is settled to, bd the body [weight as a
  //   percent of what it should be, gray 0-100, stiff 0-3], ev the event it came by (kept; -1 long ago), w how it came
  //   (D.PETHOW), by who brought it, g the day it came, f the family whose litter it was from, hx up to 6 homes
  //   [household, from day, and whose move it came along with, if it did], bo up to 4 [person, bond 0-100], pn the day it began to pine for its favorite (0: it doesn't),
  //   tr its tricks (bits, D.TRICKB), tt who taught them, up to 3 [trick, person] (S13-B, D48),
  //   in 1 a cat kept indoors, h2 a second household that feeds it (-1 none) and n2 what they call it there, col the place a
  //   wild cat lives behind (the diner's back lot, -1 none) (S13-C, D49),
  //   fixd 1 it can have no young, fx.lit the day her next litter comes (0 none), lt a mother's litters, 3 at most, each
  //   [day, how many, the father or -1, how many still look for a home, its event, to the shelter, to people out of town,
  //   lost], or null, ob the old house a dog walks back to [lot, since, the event it moved by, times so far], or null (S18-A, D52, D54).
  //   lost null, or [the day it got out, the event, the lot it is at, 0 near home or 1 out by Route 9 or 2 somewhere in town]
  //   (S18-B, D53), vv a cat with two homes: null, or [the day this house last took it for its shots, the day the other did] (D50).
  //   A home in hx may also say why (a 4th word: 'divorce', 'apart', 'death', 'left', 'jail', 'home' (nursing), 'college',
  //   'service', 'back').
  // The dead and the gone keep their name, homes and favorite person for 15 years, 150 at most.
  const GONEMAX = 150, ANMAX = 4, BOMAX = 4;
  D.PETHOW = { born: 'one of a litter born at home', blizzard: 'the stray they took in during the blizzard', litter: 'from a litter out at a farm', shelter: 'from the shelter in Milford', porch: 'showed up on the porch one day and stayed', gift: 'a Christmas present', stray: 'a stray one of the kids brought home', bought: 'bought from a breeder in Milford', came: 'came to town with the family' };
  // One by its number: kept in an index beside the town (K.an) while the list is the same one, else read again. The list
  // only ever grows at its end or is replaced by a shorter one (thin). byNum: the same answer by halving, for the check.
  ST.animal = (i) => {
    const A = ST.T.A, K = ST.K(ST.T); let x = K.an; if (!x || x.A !== A) x = K.an = { A: A, n: 0, m: new Map() };
    while (x.n < A.length) { const a = A[x.n++]; x.m.set(a.i, a); } return x.m.get(i) || null;
  };
  ST.KCHK.push((T) => { const x = ST.K(T).an; if (!x || x.A !== T.A) return null; if (x.n > T.A.length || x.m.size !== x.n) return 'the kept index of the animals is longer than their list'; for (let j = 0; j < x.n; j++) if (byNum(T, T.A[j].i) !== T.A[j] || x.m.get(T.A[j].i) !== T.A[j]) return 'the kept index of the animals differs from their list'; return null; });
  const byNum = (T, i) => { const A = T.A; let lo = 0, hi = A.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1, v = A[m].i; if (v === i) return A[m]; if (v < i) lo = m + 1; else hi = m - 1; } return null; };
  // A household's animals, the longest there first. h.an holds their numbers.
  ST.petsOf = (h) => { const out = []; if (h && h.an) for (let i = 0; i < h.an.length; i++) { const a = ST.animal(h.an[i]); if (a) out.push(a); } return out; };
  ST.petOf = (h, k) => { const n = h && h.an; if (n) for (let i = 0; i < n.length; i++) { const a = ST.animal(n[i]); if (a && a.k === k) return a; } return null; };
  ST.hasPet = (h, k) => !!ST.petOf(h, k);
  const years = (a, day) => ((a.d || day) - a.b) / 365.25;
  ST.animalAge = (a, day) => Math.max(0, Math.floor(years(a, day != null ? day : ST.T.day)));
  // The one it loves most (the longest known on a tie), here or gone: the person's number, -1 for nobody.
  const top = (a) => { let b = null; for (let i = 0; i < a.bo.length; i++) if (!b || a.bo[i][1] > b[1]) b = a.bo[i]; return b; };
  ST.favOf = (a) => { const b = a && a.bo ? top(a) : null; return b ? b[0] : -1; };
  ST.bondOf = (a, id) => { if (a && a.bo) for (let i = 0; i < a.bo.length; i++) if (a.bo[i][0] === id) return a.bo[i][1]; return 0; };
  const atHome = (q, h) => q && here(q) && !q.jail && q.hh === h.i;
  // The day it starts to go downhill: when the illness begins, else two to six months before the end.
  ST.failDay = (a) => (a.fx.il ? a.fx.il : a.fx.life - 60 - Math.floor(ST.hashK(ST.T.seed, a.uid, 'fail') * 121));
  // Has that day come? (The hash is only worked out in the months it can be.)
  const failing = (a, day) => (a.fx.il ? day >= a.fx.il : day >= a.fx.life - 180 && day >= ST.failDay(a));
  // Why it is here, for an event that needs a cause: the day it came, else what brought its family here.
  const root = (a, h) => { const T = ST.T; if (okE(T, a.ev)) return a.ev; return h ? ST.hhRoot(T, h, null) : T.foundEv; };

  // ---------- where they live ----------
  // (A cat somebody else was feeding too starts over where it goes: S13-C.)
  const put = (a, h, w, why) => { if (a.hh !== -1 || a.h2 === h.i) { a.h2 = -1; a.n2 = ''; a.vv = null; } a.col = -1; a.in = a.k === 'cat' && ST.hashK(ST.T.seed, a.uid, 'indoors') < ST.WY(ST.C.y).catin && !(h.pl >= 0 && ST.T.L[h.pl].k === 'farm') ? 1 : 0; a.hh = h.i; h.an.push(a.i); { const l = a.hx[a.hx.length - 1]; if (l && a.hx.length > 1 && l[1] === ST.C.day) { a.hx.pop(); if (w == null && l[2] >= 0) w = l[2]; } } /* (two moves in a day are one) */ a.hx.push(why ? [h.i, ST.C.day, w >= 0 ? w : -1, why] : w >= 0 ? [h.i, ST.C.day, w] : [h.i, ST.C.day]); a.ob = null; a.sh = null; a.cp = null; if (a.hx.length > 6) a.hx.splice(1, 1); };
  const drop = (a) => { const h = a.hh >= 0 ? ST.T.H[a.hh] : null; if (h) { const i = h.an.indexOf(a.i); if (i >= 0) h.an.splice(i, 1); } };
  const goAway = (a, to) => { drop(a); a.hh = to; a.gd = ST.C.day; thin(a); };
  ST.anMove = (a, h, w, why) => { if (!a || a.d || a.hh === h.i) return; drop(a); put(a, h, w, why); };
  // Two households become one: the animals come along, each with whoever of theirs it loves best (id: the last one out).
  ST.anAll = (from, to, id) => { from.an.slice().forEach((i) => { const a = ST.animal(i); if (!a) return; let w = null; for (let j = 0; j < a.bo.length; j++) { const b = a.bo[j]; if ((b[0] === id || from.m.indexOf(b[0]) >= 0 || P(b[0]).hh === to.i) && (!w || b[1] > w[1])) w = b; } ST.anMove(a, to, w ? w[0] : id != null ? id : -1); }); };
  // A household ends. A family that moves away takes its animals along; when the last one in the house has died, or gone
  // where a dog can't follow (the nursing home, college, the service, jail), somebody has to take them in: settled at the end of the day,
  // once everybody else has found a roof (ST.AQ, emptied every day, never saved).
  ST.AQ = [];
  ST.anLeft = (h, why) => {
    const T = ST.T, C = ST.C;
    h.an.slice().forEach((i) => {
      const a = ST.animal(i); if (!a) return; let q = null, g = null;
      for (let j = 0; j < a.bo.length && !q; j++) { const p = P(a.bo[j][0]); if (p.d === C.day || (p.aw === C.day && (p.jail || p.awWhy === ST.PVW || p.awWhy === 'enlisted' || p.awWhy === 'drafted' || p.awWhy === 'college' || p.awWhy === 'ran off to Milford'))) q = p; else if (!g && p.aw === C.day) g = p; }
      if (!q && why === 'movedaway') {
        // Most go along. In the older days more were left behind, and one nobody was close to sooner than a favorite (S18-A,
        // D54): with somebody next door, as a rule.
        const b = top(a), v = b ? b[1] : 0; if (a.k === 'horse' || !g || !okE(T, g.awEv) || !ch(clamp(0.42 - (C.y - 1966) * 0.0065, 0.04, 0.42) * (v > 60 ? 0.4 : v > 40 ? 0.8 : 1.3))) { goAway(a, -2); return; }
        const nb = ST.nbHH(h); let t = -1; for (let j = 0; j < nb.length && t < 0; j++) { const o = T.H[nb[j]]; if (!o || o.gone || o.tmp || o.an.length > 1) continue; const p = ST.adults(o).find((x) => atHome(x, o) && likes(x, a.k)); if (p) t = p.id; }
        ST.AQ.push([a.i, g.id, g.awEv, h.pl, t]); return;
      }
      ST.AQ.push([a.i, q ? q.id : -1, q ? (q.d ? q.dEv : q.awEv) : -1, h.pl, -1]);
    });
  };
  // Why it had to find another home, by what happened to whoever it lived with.
  const whyOf = (o) => (o.d ? 'death' : o.jail ? 'jail' : o.awWhy === ST.PVW ? 'home' : o.awWhy === 'college' ? 'college' : o.awWhy === 'enlisted' || o.awWhy === 'drafted' ? 'service' : 'left');
  // On record: it changed homes, and what for (S18-A, D54). Its old house (a lot) is where a dog goes back to for a year,
  // when it isn't far. who: [whoever has it now, whoever it was with] or the second one alone.
  const farOf = (T, i, j) => { const a = T.L[i], b = T.L[j]; return a && b ? Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) : 1e9; };
  const NEARH = 300, rehomed = (a, who, c, why, to, lot) => {
    const T = ST.T, C = ST.C, e = ev('rehomed', who, { m: 1, h: 17, c: [c], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, why: why, to: to } });
    if (to === 'home' && a.k === 'dog' && lot >= 0 && a.hh >= 0 && !a.fx.fl && (!ST.coarse || C.day > T.start - 5840)) { const at = T.H[a.hh].pl; if (at >= 0 && at !== lot && HOUSE[T.L[lot].k] && farOf(T, at, lot) < NEARH) a.ob = [lot, C.day, X.hold(e), 0]; }
    return e;
  };
  // Two part (a divorce, or one of them moves out first: sim2.js split): each animal goes with whoever it loves best, if that one
  // left the house; the rest stay. When the one who left is gone from town, the dog may go too, oftener as the years go by.
  // The event says who got the one that mattered most (x.pt: [the animal, the person]).
  ST.anSplit = (h, out, keep, e, why) => {
    if (!h.an.length) return; const T = ST.T, C = ST.C, nh = here(out) && out.hh >= 0 && out.hh !== h.i ? T.H[out.hh] : null; let best = null, bv = -1;
    h.an.slice().forEach((i) => {
      const a = ST.animal(i); if (!a || a.k === 'horse') return; const b = top(a), f = b ? P(b[0]) : null, v = b ? b[1] : 0, lot = h.pl; let own = keep;
      if (nh && f && f.hh === nh.i && v > 25 && nh.an.length < ANMAX) { ST.anMove(a, nh, -1, why); own = out; rehomed(a, [out.id, keep.id], e, why, 'home', lot); }
      else if (!nh && f === out && v > 40 && ch(clamp(0.2 + (C.y - 1966) * 0.01, 0.2, 0.75))) { goAway(a, -2); own = out; rehomed(a, [out.id, keep.id], e, why, 'gone', -1); }
      if (v + (a.k === 'dog' ? 5 : 0) > bv) { bv = v + (a.k === 'dog' ? 5 : 0); best = [a.i, own.id]; }
    });
    if (best) { const s = T.ei[e]; (s.x = s.x || {}).pt = best; }
  };
  // A grown child gets a place of their own (sim2.js): the one that is theirs, really, goes along half the time.
  ST.anOut = (p, h, nh) => { for (let i = h.an.length - 1; i >= 0; i--) { const a = ST.animal(h.an[i]), b = a && a.k !== 'horse' ? top(a) : null; if (b && b[0] === p.id && b[1] > 60 && !nh.an.length && ch(0.5)) ST.anMove(a, nh, p.id); } };
  const NOPET = (p) => ST.lt(p, 'pet') === 'neither';
  const likes = (p, k) => { const v = ST.lt(p, 'pet'); return v === 'both' || v === k; };
  // Who takes in an animal whose person is gone: whoever in town it already loves, then the family, then a friend who likes
  // animals; else the shelter in Milford (from the 1970s on, more often than not), or it is on its own.
  const taker = (T, a, q) => {
    const ok = (p) => p && here(p) && !p.jail && p.hh >= 0 && age(p) >= 16 && T.H[p.hh] && !T.H[p.hh].gone && T.H[p.hh].an.length < ANMAX;
    const bo = a.bo.slice().sort((x, y) => y[1] - x[1]); for (let i = 0; i < bo.length; i++) { const p = P(bo[i][0]); if (here(p) && !p.jail && p.hh >= 0 && !T.H[p.hh].gone) return p; }
    if (a.h2 >= 0 && !T.H[a.h2].gone) { const p = ST.adults(T.H[a.h2]).filter(ok)[0]; if (p) return p; } // (the ones who thought it was theirs all along, S13-C)
    if (!q || a.k === 'horse') return null;
    const kin = q.kids.concat(ST.sibs(q), q.pa); for (let i = 0; i < kin.length; i++) { const p = kin[i] >= 0 ? P(kin[i]) : null; if (ok(p) && age(p) >= 18 && (!NOPET(p) || p.t[TR.kind] > 60)) return p; }
    let best = null, bv = 35; for (const k in q.r) { const v = q.r[k][0]; if (v > bv) { const p = P(+k); if (ok(p) && age(p) >= 21 && likes(p, a.k)) { best = p; bv = v; } } }
    return best;
  };
  ST.anEnd = () => {
    const T = ST.T, q = ST.AQ; if (!q.length) return;
    for (let i = 0; i < q.length; i++) {
      const a = ST.animal(q[i][0]); if (!a || a.d || (a.hh >= 0 && !T.H[a.hh].gone)) continue;
      const o = q[i][1] >= 0 ? P(q[i][1]) : null, nb = q[i][4] >= 0 ? P(q[i][4]) : null, t = nb && here(nb) && nb.hh >= 0 && !T.H[nb.hh].gone && T.H[nb.hh].an.length < ANMAX ? nb : taker(T, a, o), c = okE(T, q[i][2]) ? q[i][2] : root(a, null), why = o ? whyOf(o) : 'left';
      if (t) {
        const own = a.bo.some((b) => b[0] === t.id), wt = own && HH(t).since >= ST.C.day - 1; ST.anMove(a, HH(t), wt ? t.id : undefined, wt ? '' : why); if (a.by < 0) a.by = t.id; // (somebody it loved, in a home of their own from today: they moved together)
        if (o && !wt) rehomed(a, [t.id, o.id], c, why, 'home', q[i][3]);
        continue;
      }
      const to = a.k === 'horse' ? -2 : ST.C.y >= 1972 && ch(0.6) ? -3 : -1;
      if (to === -1) { drop(a); a.hh = -1; a.ob = null; a.lost = null; a.hx.push([-1, ST.C.day, -1, why]); if (a.hx.length > 6) a.hx.splice(1, 1); } else if (to !== -3) goAway(a, to); else pen(a, -1);
      if (o && a.k === 'horse') ev('pet', [o.id], { m: 1, h: 17, c: [c], x: { k: 'sold', n: a.n, a: a.k, an: a.i, sx: a.sx } });
      else if (o) { const re = rehomed(a, [o.id], c, why, to === -3 ? 'shelter' : 'loose', -1); if (a.sh) a.sh[1] = near() ? X.hold(re) : re; else if (to === -1) a.ev = near() ? X.hold(re) : re; }
    }
    q.length = 0;
  };

  // ---------- one more animal ----------
  const dec = (y) => clamp(Math.floor((y - 1960) / 10), 0, 6);
  const breedFor = (k, y) => { const B = D.BREEDS, j = dec(y); let s = 0; for (let i = 0; i < B.length; i++) if (B[i][1] === k) s += B[i][7][j]; let r = rnd() * s; for (let i = 0; i < B.length; i++) if (B[i][1] === k && (r -= B[i][7][j]) < 0) return i; return B.findIndex((x) => x[1] === k); };
  // Bold or timid, friendly or for one person only, lazy or wild: the breed leans one way, the hash decides; with a mother and a
  // father on record, more often than not it is one of theirs (S18-A, D52).
  const temperOf = (T, uid, br, ma, pa) => { const lean = D.BREEDS[br][5]; let tm = 0; for (let j = 0; j < 3; j++) { const lo = 1 << (j * 2), hi = lo * 2; if (ma) { const q = ST.hashK(T.seed, uid, 'blood', j), o = q < 0.3 ? ma : q < 0.6 ? pa : null; if (o) { tm |= o.tm & (lo | hi); continue; } } const r = ST.hashK(T.seed, uid, 'temper', j), a = lean & lo ? 0.55 : lean & hi ? 0.1 : 0.27; tm |= r < a ? lo : r > 1 - (lean & hi ? 0.55 : lean & lo ? 0.1 : 0.27) ? hi : 0; } return tm; };
  // (A pup never gets its mother's name, its father's, or that of one of hers from before: ma, pa.)
  const nameFor = (k, sx, ma, pa) => {
    const T = ST.T, used = {}, fam = {}; if (ma) fam[ma.n] = 1; if (pa) fam[pa.n] = 1; for (let i = 0; i < T.A.length; i++) { const a = T.A[i]; if (!a.d && a.hh >= -1) used[a.n] = 1; if (ma && a.ma === ma.i) fam[a.n] = 1; }
    const L = D.PETN[k][sx], L2 = ma ? L.filter((n) => !fam[n]) : L, free = L2.filter((n) => !used[n]); return pick(free.length ? free : L2.length ? L2 : L);
  };
  const mk = (T, o) => ({ i: T.ai, uid: 'a' + T.ai++, n: o.n, k: o.k, br: o.br, mx: o.mx, sx: o.sx, b: o.b, d: 0, hh: -1, gd: 0, ma: o.ma, pa: -1, tm: 0, fx: o.fx, sd: o.b, bd: [100, 0, 0], ev: o.ev, w: o.w, by: o.by, g: o.g, f: o.f, hx: [], bo: [], pn: 0, tr: 0, tt: [], in: 0, h2: -1, n2: '', col: -1, fixd: 0, lt: null, ob: null, lost: null, vv: null, sh: null, nn: null, cp: null, job: '', rp: null });
  // Its life, set the day it comes: about as long as its kind lives, or cut short by an illness (about one in six).
  const lifeFor = (br, mx, b) => {
    const L = (D.BREEDS[br][3] + (mx ? 0.5 : 0)) * 365.25; let life = b + Math.round(L * (0.82 + (rnd() + rnd()) * 0.19)), il = 0;
    if (ch(0.16)) { il = b + Math.round(L * (0.45 + 0.4 * rnd())); life = il + 45 + ri(90); }
    const min = ST.C.day + 240; if (life < min) { life = min + ri(900); il = 0; }
    return { life: life, il: il, fl: 0, lit: 0 };
  };
  const MIXED = { bought: 0, came: 0.4, litter: 0.6, gift: 0.3, shelter: 0.85, stray: 0.9, porch: 0.9, blizzard: 0.9 };
  const make = (k, how, by, o) => {
    const T = ST.T, C = ST.C, ma = o && o.ma ? o.ma : null, br = ma ? ma.br : breedFor(k, C.y), mx = k === 'dog' ? (ma && ma.mx ? 1 : ch(MIXED[how]) ? 1 : 0) : 0, s0 = ch(0.5) ? 'm' : 'f', sx = D.BREEDS[br][0] === 'calico' ? 'f' : s0; // (a calico is nearly always a she)
    const b = o && o.b != null ? o.b : k === 'horse' ? C.day - 1100 - ri(3000) : how === 'litter' || how === 'gift' || how === 'bought' ? C.day - 50 - ri(20) : how === 'came' ? C.day - 365 - ri(2500) : C.day - 250 - ri(1400);
    const a = mk(T, { n: how === 'loose' ? '' : nameFor(k, sx), k: k, br: br, mx: mx, sx: sx, b: b, ma: ma ? ma.i : -1, fx: lifeFor(br, mx, b), ev: -1, w: how, by: by ? by.id : -1, g: C.day, f: (o && o.f) || '' });
    a.tm = temperOf(T, a.uid, br); T.A.push(a); return a;
  };
  // Fixed or not, decided as it comes to a home by how common that is that year (D.ERA fix); a female who isn't has a first
  // litter coming about half the time, some day from her second spring on (S18-A, D52). From the hash.
  const LITP = 0.8, fixing = (a) => {
    if (a.k === 'horse' || a.fixd) return; const T = ST.T, day = ST.C.day, H = (k) => ST.hashK(T.seed, a.uid, k); a.fixd = H('fixd') < ST.WY(ST.C.y).fix ? 1 : 0;
    a.fx.lit = 0; if (a.fixd || a.sx !== 'f' || H('lit') >= LITP) return; const d = Math.max(day + 40, a.b + 380) + Math.floor(H('litd') * 1300); if (d < a.b + 3000) a.fx.lit = d;
  };
  // Into a home: everybody there starts to get to know it, whoever brought it a little ahead.
  // (One born wild behind the diner had a hard, short life ahead of it: with a home it gets the years of any other cat.)
  const settleIn = (a, h, by) => { put(a, h); a.pn = 0; if (a.fx.wild) a.fx = lifeFor(a.br, a.mx, a.b); fixing(a); const m = h.m.map(P).filter((p) => age(p) >= 2).sort((x, y) => (y === by) - (x === by) || y.b - x.b); a.bo = a.bo.filter((b) => b[1] >= 40 && here(P(b[0]))).slice(0, 1); for (let i = 0; i < m.length && a.bo.length < BOMAX; i++) if (!ST.bondOf(a, m[i].id)) a.bo.push([m[i].id, m[i] === by ? 30 : 18]); };
  // The day it came goes on record. In the town's long past, only for one that could still be alive at the arrival.
  const cameEv = (a, by, c) => { const T = ST.T; if (ST.coarse && ST.C.day < T.start - 5840) return; a.ev = X.hold(ev('pet', [by.id], { m: 1, h: a.w === 'gift' ? 8 : 16, c: c || [ST.hhRoot(T, HH(by), null)], x: { k: 'got', n: a.n, a: a.k, w: a.w, f: a.f, an: a.i, sx: a.sx, br: a.br, mx: a.mx } })); };
  // A stray taken in (the 'fed a stray dog' and 'stray kitten' moments, sim3.js): one that has been hanging around town, else
  // one nobody had seen before. Null when the household has one of the kind, or two animals, or nobody there likes the kind,
  // and six times in ten anyway: feeding one is not keeping it.
  X.strayIn = (h, k, by) => {
    if (!h || h.gone || h.an.length >= 2 || ST.hasPet(h, k) || !h.m.some((i) => age(P(i)) >= 18 && likes(P(i), k)) || !ch(0.4)) return null;
    const T = ST.T, C = ST.C; let a = null; for (let i = 0; i < T.A.length && !a; i++) { const s = T.A[i]; if (!s.d && s.hh === -1 && s.k === k && s.i !== T.tdog && (k === 'dog' || C.day - s.b < 300)) a = s; }
    if (!a) a = make(k, 'stray', by, k === 'cat' ? { b: C.day - 60 } : null);
    if (!a.n) a.n = nameFor(k, a.sx); a.w = 'stray'; a.by = by.id; a.g = C.day; settleIn(a, h, by); return a;
  };
  // Money: what a pup, a kitten or a horse from somebody who breeds them costs, in the town's own dollars (1990's).
  const PRICE = { dog: 160, cat: 60, horse: 900 };
  X.adopt = (h, ad, how0, kind) => {
    const T = ST.T, C = ST.C; if (!ad || h.pl < 0) return null;
    let bliz = -1; if (!how0) for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 21; i--) if (T.E[i].k === 'blizzard') { bliz = T.E[i].i; break; }
    const kids = h.m.map(P).filter((p) => age(p) >= 5 && age(p) < 16), by = kids.length && ch(0.6) ? pick(kids) : ad;
    let dg = 0, ct = 0; for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (age(p) < 8) continue; const v = ST.lt(p, 'pet'); if (v !== 'cat') dg++; if (v !== 'dog') ct++; }
    const k = kind || (ST.hasPet(h, 'dog') ? (ch(0.75) ? 'cat' : 'dog') : ch(0.14 + 0.78 * dg / Math.max(1, dg + ct)) ? 'dog' : 'cat');
    let how = how0 || (bliz >= 0 ? 'blizzard' : C.m === 11 && C.d >= 10 && kids.length ? 'gift' : h.sav > 5000 && ch(k === 'dog' ? 0.16 + (C.y - 1966) * 0.002 : 0.04) ? 'bought' : pick(['litter', 'litter', 'porch', 'shelter']));
    if (how === 'shelter' && C.y < 1972) how = 'litter';
    // Somebody in town with a litter still looking for homes has the first say (S18-A, D52); else a farm out in the county.
    if (!how0 && how !== 'bought' && how !== 'blizzard') { let m = waiting(T, k, h); if (!m && !kind && !ST.hasPet(h, k === 'dog' ? 'cat' : 'dog') && (k === 'dog' ? ct : dg)) m = waiting(T, k === 'dog' ? 'cat' : 'dog', h); if (m && ch(0.9)) return pupHome(m, h, by); } // (free ones down the street are hard to turn down, whichever kind they are)
    if (how === 'shelter') { const w = penned(T, k); if (w) return fetched(w, h, by); } // (S18-C: one that is waiting there)
    if (how === 'bought') ST.mv('h', h, 'out', null, PRICE[k], 'pet');
    const a = make(k, how, by, null);
    settleIn(a, h, by); cameEv(a, by, bliz >= 0 ? [bliz] : null); return a;
  };

  // ---------- litters (S18-A, D52) ----------
  // A female who isn't fixed has young on her day: the father is a male of her kind whose way crosses hers (in the same house,
  // next door or on the street, on the same walk, or one with no home). Eight weeks on they go to new homes: one may stay, then
  // family, friends and neighbors, whoever wants one that month, and the rest by an ad, or to the shelter in Milford. Before
  // 1980 a hard man might do worse. Nothing here runs but on those days.
  const WEANED = 50, LASTCALL = 160, kinOf = (a, b) => a.ma === b.i || a.pa === b.i || b.ma === a.i || b.pa === a.i || (a.ma >= 0 && a.ma === b.ma);
  const sire = (a, h) => {
    const T = ST.T, day = ST.C.day, st = h.pl >= 0 ? T.L[h.pl].st : '', nb = ST.nbHH(h), rt = (x) => { for (let i = 0; i < x.m.length; i++) { const r = X.rtHas(P(x.m[i]), 'dog'); if (r) return r[2]; } return -1; }, my = a.k === 'dog' ? rt(h) : -1, L = []; let s = 0;
    for (let i = 0; i < T.A.length; i++) {
      const x = T.A[i]; if (x.d || x.k !== a.k || x.sx !== 'm' || x.fixd || x.hh < -1 || day - x.b < 300 || day - x.b > 4000 || x.in || kinOf(a, x)) continue;
      const o = x.hh >= 0 ? T.H[x.hh] : null, w = !o ? (x.col >= 0 ? 0.2 : 1) : o === h || nb.indexOf(o.i) >= 0 ? 4 : o.pl < 0 ? 0 : T.L[o.pl].st === st ? 2 : my >= 0 && rt(o) === my ? 2 : a.k === 'cat' ? 0.3 : 0.15; if (!w) continue; // (a tom wanders the whole town, and now and then a dog does)
      s += w; L.push([x, s]);
    }
    if (!L.length) return null; const r = rnd() * s; for (let i = 0; i < L.length; i++) if (r < L[i][1]) return L[i][0]; return L[L.length - 1][0];
  };
  const owner = (a, h) => { const f = P(ST.favOf(a)); return f && atHome(f, h) && age(f) >= 18 ? f : ST.feeder(h) || ST.adults(h)[0] || P(h.m[0]); };
  const litter = (a, h) => {
    const T = ST.T, C = ST.C; a.fx.lit = 0; if (a.fx.fl || a.fixd || a.in) return; const s = sire(a, h);
    if (!s && a.k === 'dog' && !ch(0.35)) { if (C.day - a.b < 2600) a.fx.lit = C.day + 180 + ri(60); return; } // (nobody came by: another heat, another try)
    const n = a.k === 'cat' ? 3 + ri(3) : D.BREEDS[a.br][2] < 15 ? 2 + ri(3) : 3 + ri(6), w = owner(a, h), so = s && s.hh >= 0 ? owner(s, T.H[s.hh]) : null;
    const e = ev('litter', [w.id], { m: 1, h: 5, c: [root(a, h)], x: { n: a.n, a: a.k, an: a.i, sx: 'f', c: n, f: s ? s.n : '', fa: s ? s.i : -1, fw: so && so !== w && so.hh !== w.hh ? so.id : -1, fh: s && s.hh === h.i ? 1 : 0 } });
    if (!ST.coarse || C.day > T.start - 5840) X.hold(e); // (its young point at it weeks later)
    const L = a.lt = a.lt || []; L.push([C.day, n, s ? s.i : -1, n, e, 0, 0, 0]); if (L.length > 3) L.shift();
    if (ch(ST.WY(C.y).fix * 0.7)) a.fixd = 1; else if (L.length < 3 && C.day - a.b < 2400 && ch(0.35)) a.fx.lit = C.day + 330 + ri(500);
  };
  // A mother in town with young of this kind still to place, the oldest litter first; never the house that asks. null: none.
  const waiting = (T, k, h) => { let b = null, bd = 1e9; const day = ST.C.day; for (let i = 0; i < T.A.length; i++) { const a = T.A[i]; if (!a.lt || a.d || a.k !== k || a.hh < 0 || a.hh === h.i || !T.H[a.hh].m.length) continue; /* (the last of that house left this week, and the dog is not rehomed yet: nobody there to give one away, night issue #75) */ const r = a.lt[a.lt.length - 1]; if (r[3] > 0 && day - r[0] >= WEANED - 10 && r[0] < bd) { b = a; bd = r[0]; } } return b; };
  // One of hers goes to a home (h, taken by by): it has a mother and, mostly, a father on record, and looks and acts like them.
  const pupHome = (ma, h, by) => {
    const T = ST.T, C = ST.C, r = ma.lt[ma.lt.length - 1], pa = r[2] >= 0 ? ST.animal(r[2]) : null, mh = T.H[ma.hh], keep = mh === h, giver = owner(ma, mh), k = ma.k; r[3]--;
    let br = pa && ch(0.5) ? pa.br : ma.br, sx = ch(0.5) ? 'm' : 'f'; if (D.BREEDS[br][0] === 'calico' && sx === 'm') br = D.BREEDS.findIndex((b) => b[0] === 'tabby');
    const mx = k === 'dog' && (ma.mx || !pa || pa.mx || pa.br !== ma.br) ? 1 : 0, a = mk(T, { n: nameFor(k, sx, ma, pa), k: k, br: br, mx: mx, sx: sx, b: r[0], ma: ma.i, fx: lifeFor(br, mx, r[0]), ev: -1, w: keep ? 'born' : 'litter', by: by.id, g: C.day, f: keep ? '' : ST.hhName(mh) });
    a.pa = r[2]; a.tm = temperOf(T, a.uid, br, ma, pa); T.A.push(a); settleIn(a, h, by);
    if (!keep) { ST.bump(by, giver, 5, 2); ST.bump(giver, by, 5, 2); }
    if (ST.coarse && C.day < T.start - 5840) return a;
    const x = { n: a.n, a: k, an: a.i, sx: sx, m: ma.n, mi: ma.i, br: br, mx: mx, keep: keep ? 1 : 0 }; if (okE(T, r[4])) x.cw = r[4];
    a.ev = X.hold(ev('pupto', keep ? [by.id] : [by.id, giver.id], { m: 1, h: 16, c: [root(ma, mh)], x: x })); return a;
  };
  const homes = (a, h) => {
    const T = ST.T, C = ST.C, r = a.lt[a.lt.length - 1], d = C.day - r[0], g = owner(a, h); if (d < WEANED) return;
    const okH = (o) => !o.gone && o.pl >= 0 && !o.tmp && o.an.length < 2 && !ST.hasPet(o, a.k) && o.sav > -3000;
    if (d < WEANED + 32) {
      if (h.an.length < 3 && ch(0.3 + (h.m.some((i) => { const y = age(P(i)); return y >= 4 && y < 15; }) ? 0.2 : 0))) pupHome(a, h, g);
      // Whoever they know best is asked first: family, then friends and next door (the roll once, then the order: rule 2).
      const L = [], nb = ST.nbHH(h), seen = {}; for (const k in g.r) { const v = g.r[k][0]; if (v < 25) continue; const p = P(+k); if (!here(p) || p.jail || p.hh < 0 || p.hh === h.i || seen[p.hh] || age(p) < 18 || !likes(p, a.k) || (p.pgl && p.pgl[1] > 22) || !okH(T.H[p.hh])) continue; seen[p.hh] = 1; L.push([v + (ST.kin(g, p) ? 30 : 0) + (nb.indexOf(p.hh) >= 0 ? 20 : 0) + rnd() * 25, p]); }
      L.sort((x, y) => y[0] - x[0] || x[1].id - y[1].id);
      for (let i = 0; i < L.length && i < 8 && r[3] > 0; i++) if (ch(0.4)) pupHome(a, T.H[L[i][1].hh], L[i][1]);
      return;
    }
    if (d < LASTCALL || !r[3]) return;
    // The last call: an ad, the shelter, or worse.
    const n = r[3]; r[3] = 0;
    if (C.y < 1980 && g.t[TR.kind] < 40 && ch(0.45)) { r[7] = n; const x = { s: 1, n: a.n, a: a.k, an: a.i, sx: 'f', c: n }; if (okE(T, r[4])) x.cw = r[4]; ev('pupsgone', [g.id], { m: 1, h: 5, c: [root(a, h)], x: x, f: -1 }); return; }
    for (let i = 0; i < n; i++) if (C.y >= 1972 && ch(0.4)) { r[5]++; if (i < 2) penPup(a, r); } else r[6]++;
    const pa = r[2] >= 0 ? ST.animal(r[2]) : null; if (r[6] && a.k === 'dog' && !a.mx && pa && !pa.mx && pa.br === a.br) ST.mv('in', null, 'h', h, r[6] * PRICE.dog / 2, 'pups');
  };
  X.anLitter = litter; X.anHomes = homes; // (the tests)
  // ---------- a dog that walks back (S18-A, D54) ----------
  // For a year, some months, it turns up at the house it used to live in. Whoever lives there now feeds it, and it gets to know them.
  const goBack = (a, h) => {
    const T = ST.T, C = ST.C, o = a.ob, l = T.L[o[0]]; if (C.day - o[1] > 365 || a.fx.fl || !HOUSE[l.k] || h.pl === l.i || !okE(T, o[2])) { a.ob = null; return; } if (!ch(0.35)) return;
    o[3]++; const w = owner(a, h), r = l.hh.length ? ST.adults(T.H[l.hh[0]]).find((p) => atHome(p, T.H[l.hh[0]])) : null, b = r ? a.bo.find((x) => x[0] === r.id) : null;
    if (r) { if (b) b[1] = Math.min(100, b[1] + 5); else if (a.bo.length < BOMAX) a.bo.push([r.id, 16]); }
    ev('walkedback', r && r !== w ? [w.id, r.id] : [w.id], { m: 1, p: l.i, h: 7 + (C.day % 3), c: [o[2]], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, st: l.st, e: r ? 0 : 1, t: o[3] } });
  };

  // ---------- on a chain, or on the bed (S18-A, D59) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // How the town keeps its animals goes by the year (D.ERA tied and bed): a dog on a chain by the shed, in a house with old-fashioned
  // people sooner; an animal that sleeps on somebody's bed. Pure: the hash, the year and who it lives with.
  ST.chained = (a) => {
    const T = ST.T; if (a.k !== 'dog' || a.d || a.hh < 0 || a.fx.fl || D.BREEDS[a.br][2] < 20 || T.day - a.b < 200) return false; const h = T.H[a.hh], l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || !HOUSE[l.k]) return false;
    const y = ST.WY(ST.year(T.day)).tied; if (!(y > 0)) return false; const p = ST.adults(h)[0], t = p ? p.t[TR.trad] - p.t[TR.kind] : 0; return ST.hashK(T.seed, a.uid, 'chain') < y * (t > 20 ? 1.35 : t < -20 ? 0.65 : 1);
  };
  ST.inBed = (a) => { const T = ST.T; return a.k !== 'horse' && a.hh >= 0 && !ST.chained(a) && ST.hashK(T.seed, a.uid, 'bed') < ST.WY(ST.year(T.day)).bed + (a.k === 'cat' ? 0.25 : 0); };
  // Who would open a place to wash other people's dogs (from 2008, D.BIZFROM): somebody kind who likes them.
  ST.groomFor = (p) => (likes(p, 'dog') && p.t[TR.kind] > 45 ? 0.4 : 0.06);

  // ---------- a household's day of the month ----------
  // The body (D110): past half its life it grays, past seven tenths it stiffens. One step a month, from its own fixed points
  // and the hash alone, so a year caught up at once gives what twelve months would.
  const PERIOD = 30;
  const step = (a, k, h) => { const r = ((k + 1) * PERIOD - a.b) / (a.fx.life - a.b), b = a.bd; if (r > 0.5 && b[1] < 100) b[1] = Math.min(100, b[1] + (h < 0.4 ? 0 : h < 0.8 ? 1 : 3)); if (r > 0.7 && b[2] < 2 && (h * 97) % 1 < 0.07) b[2]++; };
  X.anSettle = (a, day) => X.catchUp(a, day, step, PERIOD);
  X.anStep = step; X.anPeriod = PERIOD;
  const homeness = (p) => (p.st === 'retired' || p.st === 'home' || p.st === 'jobless' ? 2 : age(p) < 18 ? 1 : 0);
  // Whoever feeds them: the grown-up home the most.
  // (S21-A, D87: whoever has that chore, when it is a grown-up; ST.feedsThem in sim17.js also answers with a child.)
  ST.feeder = (h) => { const q = h.ch ? ST.feedsThem(h) : null; if (q && age(q) >= 18) return q; let b = null, v = -1; for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (!here(p) || p.out || age(p) < 18) continue; const s = homeness(p); if (s > v) { b = p; v = s; } } return b; };
  // How close it would get to someone in the house in the end (D45): who feeds it, who walks it, who is home, children, and
  // people who like its kind; a chemistry nobody can explain; and it keeps clear of a drinker who yells.
  // (That chemistry never changes, so it is kept on the pair's own row under a symbol: never saved, never read by anything else.)
  const CHEM = Symbol('chemistry'), chem = (a, b) => (b[CHEM] === undefined ? (b[CHEM] = Math.floor(ST.hashK(ST.T.seed, a.uid, b[0], 'bond') * 18)) : b[CHEM]);
  const target = (a, p, feed, one, b) => {
    const T = ST.T, y = age(p); let t = 28 + homeness(p) * 9 + (feed === p ? 17 : 0) + (a.k === 'dog' && X.rtHas(p, 'dog') ? 15 : 0) + (y >= 6 && y < 15 ? 10 : 0) + (y >= 5 ? (likes(p, a.k) ? 10 : NOPET(p) ? -14 : 0) : 0) + (a.by === p.id ? 8 : 0) + chem(a, b);
    for (let i = 0; i < a.tt.length; i++) if (a.tt[i][1] === p.id) t += 5; // (S13-B: every trick they worked at together)
    if ((p.t[TR.temper] > 70 && p.drink >= 2) || hits(ST.T.H[a.hh], p)) t -= 45;
    if (a.k !== 'dog') t -= 8;
    if (a.tm & 8 && one !== p.id) t = Math.round(t * 0.6);
    return clamp(t, 0, 100);
  };
  // The one who hurts somebody at home (R42): the dog knows (S13-C, D47).
  const hits = (h, p) => { const e = h && h.hard != null ? ST.T.ei[h.hard] : null; return !!e && e.w[0] === p.id; };
  const bonds = (a, h) => {
    let k = 1; if (ST.C.far) { if ((ST.C.m + a.i) % 3) return; k = 3; } // (the far past: three months at once)
    const feed = (h.ch ? ST.feedsThem(h) : null) || ST.feeder(h), t0 = top(a), one = t0 ? t0[0] : -1;
    for (let i = a.bo.length - 1; i >= 0; i--) { const b = a.bo[i], q = P(b[0]); if (atHome(q, h)) { const t = target(a, q, feed, one, b); b[1] = b[1] < t ? Math.min(t, b[1] + 3 * k) : Math.max(t, b[1] - 3 * k); } else if (b !== t0) { b[1] -= k; if (b[1] < 8 || q.d) a.bo.splice(i, 1); } }
    for (let i = 0; i < h.m.length; i++) {
      const p = P(h.m[i]); if (!atHome(p, h) || age(p) < 2 || a.bo.some((b) => b[0] === p.id)) continue;
      if (a.bo.length < BOMAX) { a.bo.push([p.id, 10]); continue; }
      let lo = -1; for (let j = 0; j < a.bo.length; j++) if (!atHome(P(a.bo[j][0]), h) && a.bo[j] !== t0 && (lo < 0 || a.bo[j][1] < a.bo[lo][1])) lo = j; if (lo >= 0) a.bo[lo] = [p.id, 10];
    }
  };
  // The hour someone comes home on a working day, for the window: the end of the shift, of school, or no hour at all (-1).
  ST.homeAt = (p) => { const T = ST.T; if (p.job && p.job.pl >= 0 && T.L[p.job.pl]) return ST.jobHrs(p, T.L[p.job.pl])[1] % 24; if (p.st === 'commute') return 18; return p.st === 'student' || (age(p) >= 5 && age(p) < 18) ? 15 : -1; };
  // What took someone out of the house: the death, the leaving, else the last thing on record about them these six weeks.
  const wentBy = (T, q, a, h) => { if (q.d && okE(T, q.dEv)) return q.dEv; if (q.aw && okE(T, q.awEv)) return q.awEv; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - 45; i--) { const e = T.E[i]; if (e.m >= 2 && !(e.x && e.x.s) && e.w.indexOf(q.id) >= 0) return e.i; } return root(a, h); };
  // The favorite has gone (D45): it pines, two to seven months, then somebody else is its person.
  const pine = (a, h) => {
    const T = ST.T, day = ST.C.day, b = top(a); if (!b) return; const q = P(b[0]);
    if (atHome(q, h)) { a.pn = 0; return; }
    const over = () => { a.pn = 0; a.bo.splice(a.bo.indexOf(b), 1); if (!q.d) { const n = top(a); b[1] = Math.min(b[1] >> 1, n ? n[1] - 5 : 0); if (b[1] >= 8) a.bo.push(b); } };
    if (!a.pn) {
      if (b[1] < 40) { over(); return; }
      a.pn = day; const c = wentBy(T, q, a, h), ce = T.ei[c], w = ST.feeder(h) || P(h.m[0]);
      ev('pining', [q.id, w.id], { m: 1, h: 18, c: [c], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, d: ce && (ce.i === q.dEv || ce.i === q.awEv || ce.d > day - 45) ? Math.max(1, day - ce.d) : 0, hr: ST.homeAt(q), dead: q.d ? 1 : 0 } });
    } else if (day - a.pn > 60 + Math.floor(ST.hashK(T.seed, a.uid, q.id, 'pine') * 141)) over();
  };
  // Weight goes where this month pushes it: a lazy one runs to fat, a poor house and a broken heart make it thin, and one that is failing wastes away.
  const weigh = (a, h, fed) => { const t = 100 + (fed || 0) + (a.tm & 16 ? 14 : a.tm & 32 ? -4 : 3) - (h && h.sav < -500 ? 8 : 0) - (h ? 0 : 16) - (a.pn ? 12 : 0) - (a.fx.fl ? 22 : 0), v = a.bd[0]; a.bd[0] = v < t ? Math.min(t, v + 2) : Math.max(t, v - 3); };

  // ---------- the last day (D51) ----------
  // Trimmed for the years it is only remembered: its people but the one it loved most, its body and its days to come.
  function thin(a) { const b = top(a); a.bo = b ? [b] : []; a.fx = { life: a.fx.life, il: a.fx.il, fl: a.fx.fl, lit: 0 }; a.pn = 0; a.ob = null; a.lost = null; if (a.lt) { const r = a.lt[a.lt.length - 1]; r[6] += r[3]; r[3] = 0; } }
  const HOUSE = { home: 1, farm: 1 };
  // Buried out back: the family remembers (h.pg), and the wooden cross stays with the house (l.ag, 4 at most: name, born,
  // died, whose, kind, 1 once another family has found it).
  const bury = (a, h, e, by) => {
    const T = ST.T, y0 = ST.year(a.b), y1 = ST.C.y, l = h.pl >= 0 ? T.L[h.pl] : null;
    const pg = ST.kset(h, 'pg').pg = h.pg || []; pg.push({ n: a.n, k: a.k, y0: y0, y1: y1, ev: e, by: by, sx: a.sx }); if (pg.length > 6) pg.shift();
    if (l && HOUSE[l.k] && !h.tmp && a.k !== 'horse') { const g = ST.kset(l, 'ag').ag = l.ag || []; g.push([a.n, y0, y1, h.i, a.k, 0]); if (g.length > 4) g.shift(); }
  };
  // Whether a child under 13 goes along or is kept home: kind parents let them come, those of the old ways don't.
  const comes = (a, k) => { const T = ST.T, ps = k.pa.map((i) => (i >= 0 ? P(i) : null)).filter((p) => p && here(p)); let v = 0; ps.forEach((p) => { v += p.t[TR.kind] - p.t[TR.trad]; }); return v / Math.max(1, ps.length) + ST.hashK(T.seed, a.uid, k.id, 'goes') * 60 - 40 > 0; };
  // To the vet, or at home in its own time: the drive to Milford is rare in the 1960s and the common way by 2020; a sick
  // one oftener than an old one, a house behind on the bills half as often, and somebody has to have a truck.
  const vetOdds = (y, ill, poor) => clamp(0.15 + (y - 1962) * 0.0105, 0.12, 0.75) * (ill ? 1.25 : 0.9) * (poor ? 0.5 : 1);
  const lastDay = (a, h, bill) => { // (bill: put down at the vet’s, after what it would have cost: S18-B)
    const T = ST.T, C = ST.C, ad = ST.adults(h).filter((p) => atHome(p, h) && !p.out), b0 = top(a), fav = b0 ? P(b0[0]) : null, dec1 = fav && ad.indexOf(fav) >= 0 ? fav : ad.slice().sort((x, y) => x.b - y.b)[0] || null;
    const loved = b0 && b0[1] > 60, near = !ST.coarse || C.day > T.start - 3650, yrs = Math.floor((C.day - a.b) / 365.25), c = bill ? [root(a, h), bill] : [root(a, h)], x = { n: a.n, a: a.k, an: a.i, sx: a.sx, yrs: yrs, br: a.br, mx: a.mx, fl: a.fx.fl };
    if (a.fx.il) x.il = 1; if (bill) x.vb = T.ei[bill].x.leg ? 2 : 1;
    let drv = null; if (dec1 && !dec1.nodrive && h.truck) drv = dec1; else if (dec1) drv = ad.find((p) => h.truck && !p.nodrive) || null; if (bill && !drv) drv = dec1;
    let e; const vet = drv && (bill || ch(vetOdds(C.y, a.fx.il, h.sav < 0)));
    if (vet) {
      const kids = h.m.map(P).filter((p) => atHome(p, h) && age(p) >= 4 && age(p) < 13).sort((p, q) => ST.bondOf(a, q.id) - ST.bondOf(a, p.id)), kid = kids[0] || null; if (kid) x.g = comes(a, kid) ? 1 : 0;
      const vl = ST.vetShop(), o = { m: near ? 2 : 1, h: 10, c: c, x: x, f: 0 }; if (vl) o.p = vl.i; e = ev('putdown', kid ? [drv.id, kid.id] : [drv.id], o);
    } else { const w = dec1 || P(h.m[0]); e = ev('diedold', fav && fav !== w && atHome(fav, h) ? [w.id, fav.id] : [w.id], { m: loved && near ? 2 : 1, h: 6, c: c, x: x, f: 0 }); }
    end(a, h, e, fav ? fav.id : dec1 ? dec1.id : h.m[0]);
  };
  // The end of a life, however it came (event e): whoever loved it takes it hard (a loss of its own, p.pgl: [the animal,
  // how deep, the day, its name]), and it is buried out back. by: whose it was.
  const end = (a, h, e, by) => {
    const T = ST.T, C = ST.C;
    for (let i = 0; i < a.bo.length; i++) {
      const p = P(a.bo[i][0]), v = a.bo[i][1]; if (!atHome(p, h) || v < 40) continue; const d = Math.min(60, Math.round(20 + (v - 40) * 0.67));
      if (T.ei[e].m >= 2) ST.mem(p, e, v > 60 ? -2 : -1); else p.md = clamp(p.md - 9, -100, 100) | 0;
      if (v > 60) { p.n[2] = Math.max(0, p.n[2] - 10); p.md = clamp(p.md - 25, -100, 100) | 0; tipped(p, e); }
      if (!p.pgl || p.pgl[1] < d) p.pgl = [a.i, d, C.day, a.n];
    }
    a.d = C.day; bury(a, h, e, by); drop(a); thin(a);
  };
  // Just out of a low stretch this last year, and now this (S13-C, D47): three times in ten it comes back.
  const tipped = (p, e) => {
    const T = ST.T, C = ST.C, l = p.why.lifted; if (l == null) return; const le = T.ei[l];
    if (p.low || age(p) < 18 || !le || C.day - le.d > 365 || !ch(0.3)) return;
    p.low = C.day; p.lw = 1; p.lwm = 0; delete p.why.lifted;
    p.why.low = ev('tippedback', [p.id], { m: 2, h: 21, c: [e, l], x: { s: 1, n: T.ei[e].x.n, a: T.ei[e].x.a, an: T.ei[e].x.an }, f: -2 });
  };
  X.anLast = lastDay; // (the tests)

  // ---------- the vet (S18-B, D50) ----------
  // Until somebody opens a vet's in town (D.BIZ vet, from 1985) the doc drives over from Milford on Tuesdays. An illness begins:
  // the house may call him, and he says what it is and what it would cost (D.VET, in the town's own dollars, less of it in the
  // days when there was less he could do). They find the money, or they don't: from what is put by, from somebody in the family,
  // from the bank, or they let it go. One roll settles whether they mean to, by the bill, how close they are to it and how
  // soft-hearted they are. Nothing here runs but on those days.
  ST.vetShop = () => { const T = ST.T; if (ST.C && ST.C.y < D.BIZFROM.vet) return null; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'vet' && l.biz && !l.biz.closed) return l; } return null; };
  // The doc from Milford by name: a new one every twenty-five years or so. From the hash.
  ST.vetDoc = (day) => { const T = ST.T, g = Math.floor((ST.year(day) - 1948) / 25); return D.L[Math.floor(ST.hashK(T.seed, g, 'vetdoc') * D.L.length)]; };
  const tuesday = (day) => { let d = day + 1; while (ST.ymd(d).dow !== 2) d++; return d; };
  const callVet = (a, h, e) => {
    const T = ST.T, C = ST.C, w = top(a), v = w ? w[1] : 0; if (!ch(clamp(0.38 + (C.y - 1966) * 0.012, 0.35, 0.95) * (v > 60 ? 1 : v > 35 ? 0.85 : 0.6))) return;
    let d = C.day + 1; if (ST.vetShop()) { const k = ST.ymd(d).dow; if (k === 6) d += 2; else if (k === 0) d++; } else d = tuesday(C.day); ST.todo(d, 'vet', { a: a.i, ev: e });
  };
  const payVet = (h, amt) => {
    const l = ST.vetShop(); if (!l) { ST.mv('h', h, 'out', null, amt, 'vet'); return; }
    ST.mv('h', h, 'b', l, amt, 'vet'); ST.kset(l.biz, 'rin').rin = (l.biz.rin || 0) + amt; X.shopIn(l, amt);
  };
  // Somebody in either family with a home of their own and the money: the closest is asked first, and last of all, when nobody
  // else would, the one there is bad blood with (three at most are asked).
  const kinFor = (T, p, h, amt) => {
    if (T.D.some((d) => !d.paid && !d.bad && d.bh === h.i)) return null; const s = p.sp >= 0 && P(p.sp).hh === h.i ? P(p.sp) : null, C = [], seen = {};
    const L = ST.sibs(p).concat(p.pa, p.kids, s ? ST.sibs(s) : [], s ? s.pa : []); for (let i = 0; i < L.length; i++) { const q = L[i] >= 0 ? P(L[i]) : null; if (!q || seen[q.id] || !here(q) || q.jail || q.hh < 0 || q.hh === h.i || age(q) < 21 || T.H[q.hh].sav < amt + 1500) continue; seen[q.id] = 1; C.push([(ST.aff(q, p) + ST.aff(p, q)) / 2 + T.H[q.hh].sav / 4000 + rnd() * 20, q]); }
    C.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
    for (let i = 0; i < C.length; i++) { if (i > 1 && i < C.length - 1) continue; const q = C[i][1]; if (ch(clamp(0.45 + q.t[TR.kind] / 200 + ST.aff(q, p) / 250, 0.35, 0.95))) return q; } return null;
  };
  // What a home has to hand for a thing like this: a little, and a small part of what is put by, by the household (from the
  // hash). The rest is put away for later, and not everybody will touch it for a dog.
  const toHand = (T, h) => (h.sav <= 0 ? 0 : Math.min(h.sav, 200 + h.sav * (0.01 + 0.045 * ST.hashK(T.seed, h.i, 'tohand'))));
  const VETW = { 'a bad heart': 0.12, 'bad kidneys': 0.12 };
  ST.TODO.vet = (t) => {
    const T = ST.T, C = ST.C, a = ST.animal(t.a), h = a && !a.d && a.hh >= 0 ? T.H[a.hh] : null; if (!h || h.gone || h.pl < 0 || (!t.leg && !a.fx.fl)) return;
    if (a.lost) { ST.todo(tuesday(C.day), 'vet', { a: t.a, ev: t.ev, leg: t.leg, st: t.st }); return; }
    const ad = owner(a, h); if (!ad || age(ad) < 18 || !atHome(ad, h)) return;
    const ill = D.BREEDS[a.br][6], near = !ST.coarse || C.day > T.start - 5840, shop = ST.vetShop(), b0 = top(a), v = b0 ? b0[1] : 0;
    const amt = Math.round(D.VET[t.leg ? 'leg' : ill] * clamp(0.4 + (C.y - 1966) * 0.027, 0.4, 1.9) * (0.8 + rnd() * 0.4) / 10) * 10;
    const kids = h.m.map(P).filter((p) => atHome(p, h) && age(p) >= 4 && age(p) < 18 && ST.bondOf(a, p.id) >= 25);
    const hand = toHand(T, h), x = { n: a.n, a: a.k, an: a.i, sx: a.sx, br: a.br, amt: amt, sv: Math.round(hand), do: 'no' }; if (h.sav - hand >= amt) x.pa = 1; if (t.leg) { x.leg = 1; x.st = t.st; } if (okE(T, t.ev)) { x.cw = t.ev; if (near) X.hold(t.ev); }
    const o = { m: 1, h: 10, c: [root(a, h)], x: x, f: 0 }; if (shop) o.p = shop.i; const e = ev('vetbill', [ad.id], o); if (near) X.hold(e);
    const will = ch(clamp(0.24 + v / 150 + (ad.t[TR.kind] - 50) / 200 + (C.y - 1966) * 0.006 + (kids.length ? 0.1 : 0) - amt / 9000, 0.08, 0.97));
    let ok = false;
    if (will && (hand >= amt || (x.pa && ch(v > 60 ? 0.35 : 0.25)))) { // (out of what was put away for later: x.pa 2)
      if (hand < amt) x.pa = 2; x.do = 'pay'; ok = true; }
    else if (will) {
      const need = Math.max(200, Math.ceil((amt - hand * 0.5) / 50) * 50), q = kinFor(T, ad, h, need);
      if (q) {
        const r = ad.r[q.id], g = ad.why['grudge' + q.id], g2 = q.why['grudge' + ad.id], ge = okE(T, g) ? g : okE(T, g2) ? g2 : -1, yr = Math.max(r ? Math.floor((C.day - r[3]) / 365.25) : 0, ge > 0 && ST.aff(ad, q) < 0 ? Math.floor((C.day - T.ei[ge].d) / 365.25) : 0), lx = { amt: need, s: 1, n: a.n, a: a.k, an: a.i, sx: a.sx, br: a.br }; if (t.leg) lx.leg = 1; if (yr >= 2) lx.yr = yr;
        ST.mv('h', T.H[q.hh], 'h', h, need, 'loan'); const le = X.hold(ev('loan', [q.id, ad.id], { m: 2, h: 20, c: [e, yr >= 2 ? ge : -1], x: lx }));
        T.D.push({ i: T.D.length, a: q.id, b: ad.id, bh: h.i, amt: need, d: C.day, ev: le, paid: 0, bad: 0 }); X.promise('pay', ad, q, le, C.day + 1100, { amt: need }); if (yr >= 2) ST.bump(ad, q, 22, 14); else ST.bump(ad, q, 10, 8); x.do = 'kin'; ok = true;
      } else if (C.y >= 1975 && need >= 300 && h.sav > -2500 && X.bankAsk(ad, need, 'vet', e)) {
        const mi = X.bankMgr(), lx = { amt: need, bank: 1, n: a.n, a: a.k, an: a.i, sx: a.sx, br: a.br }; if (t.leg) lx.leg = 1;
        const le = near && mi >= 0 && mi !== ad.id ? ev('loan', [mi, ad.id], { m: 2, h: 14, c: [e], x: lx }) : -1; ST.mv('in', null, 'h', h, need, 'bankloan'); X.bankLend(h, ad, need, 24, 'vet', le); x.do = 'bank'; ok = true;
      }
    }
    const rem = (f) => { for (let i = 0; i < kids.length; i++) ST.mem(kids[i], e, f); };
    if (ok) {
      payVet(h, amt); x.ok = 1;
      if (t.leg) { a.bd[2] = Math.max(a.bd[2], 1); if (b0) b0[1] = Math.min(100, b0[1] + 4); rem(1); return; }
      if (!ch(clamp(0.55 + (C.y - 1966) * 0.006 - (VETW[ill] || 0), 0.3, 0.9))) { x.ok = 0; rem(-1); return; } // (money spent, and it was no use)
      const L = D.BREEDS[a.br][3] * 365.25; a.fx.il = 0; a.fx.fl = 0; a.fx.life = Math.max(C.day + 420 + ri(500), a.b + Math.round(L * (0.88 + rnd() * 0.2))); a.bd[2] = Math.min(a.bd[2], 1); rem(1); return;
    }
    if (ch(t.leg ? 0.5 : 0.65)) { rem(-2); lastDay(a, h, e); return; }
    x.do = 'home'; if (t.leg) a.bd[2] = Math.max(a.bd[2], 2); rem(-1);
  };
  // A cat that two houses think is theirs goes to the vet twice a year, in two carriers, by two names (from 1972 on).
  const SHOT = 22, shots = (a, h, o) => {
    const T = ST.T, C = ST.C; if (C.y < 1972) return; const m1 = Math.floor(ST.hashK(T.seed, a.uid, 'shots') * 12), m2 = (m1 + 2 + Math.floor(ST.hashK(T.seed, a.uid, 'shots2') * 8)) % 12;
    if (C.m === m1) { (a.vv = a.vv || [0, 0])[0] = C.day; payVet(h, SHOT); } else if (C.m === m2) { (a.vv = a.vv || [0, 0])[1] = C.day; payVet(o, SHOT); }
  };
  // Who would open one (from 1985): somebody who has been to college and likes them.
  ST.vetFor = (p) => (p.edu === 2 && ST.lt(p, 'pet') !== 'neither' ? 0.7 : 0.03);

  // ---------- the lost dog (S18-B, D53) ----------
  // A dog gets out for a reason: the fireworks, a storm, a gate a child left open. A timid one is under a neighbor's porch, a bold
  // one is out by Route 9, the rest are somewhere in town. T.lan holds the ones that are out, [the animal, its household, the
  // day it got out, the day it was over (0 still out), the event of either] until the day after: whereIs reads it (nobody walks a
  // dog that isn't there, and the street's kids are out looking), so it changes at the end of a day only.
  const GOTOUT = 5, SPOTK = { park: 1, cemetery: 1, church: 1, school: 1, mill: 1, garage: 1, feed: 1, trailer: 1, grocery: 1, diner: 1, bar: 1 };
  const canBolt = (a) => a.k === 'dog' && !a.d && a.hh >= 0 && !a.lost && !a.fx.fl && ST.C.day - a.b > 200;
  const loses = (a, why, c, hr) => {
    const T = ST.T, C = ST.C, h = T.H[a.hh], l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || !HOUSE[l.k] || h.tmp || !h.m.length) return -1; let at = -1, k = 2;
    if (a.tm & 2 || (!(a.tm & 1) && ch(0.35))) { const nb = ST.nbHH(h).filter((i) => T.H[i].pl >= 0 && T.H[i].pl !== l.i); if (nb.length) { at = T.H[nb[ri(nb.length)]].pl; k = 0; } }
    else if (a.tm & 1 && ch(0.75)) { const L = T.L.filter((x) => x.k === 'farm' && x !== l); if (L.length) { at = L[ri(L.length)].i; k = 1; } }
    if (at < 0) { const L = T.L.filter((x) => SPOTK[x.k] && x !== l); if (!L.length) return -1; at = L[ri(L.length)].i; k = 2; }
    const fv = P(ST.favOf(a)), w = fv && atHome(fv, h) ? fv : ST.feeder(h) || P(h.m[0]), near = !ST.coarse || C.day > T.start - 3650;
    const e = ev('lostdog', [w.id], { m: near ? 2 : 1, h: hr, p: l.i, c: [c], x: { n: a.n, a: 'dog', an: a.i, sx: a.sx, br: a.br, mx: a.mx, why: why }, f: 0 });
    a.lost = [C.day, e, at, k]; T.lan.push([a.i, h.i, C.day, 0, e]); return e;
  };
  X.anLoses = loses; // (the tests)
  // The noise: one dog in town at most takes off, a timid one long before the rest. c: the storm on record, else (null) this
  // night's own event, written down only when a dog runs from it.
  const bolts = (odds, why, c, hr) => {
    const T = ST.T; if (!ch(Math.min(1, odds * (ST.TEST.lost || 1)))) return; const L = []; let s = 0;
    for (let i = 0; i < T.A.length; i++) { const a = T.A[i]; if (!canBolt(a)) continue; const l = T.L[T.H[a.hh].pl]; if (!l || !HOUSE[l.k] || T.H[a.hh].tmp) continue; s += (a.tm & 2 ? 5 : a.tm & 1 ? 1.5 : 2) * (ST.inBed(a) ? 0.6 : 1); L.push([a, s]); }
    if (!L.length) return; const r = rnd() * s; let a = L[L.length - 1][0]; for (let i = 0; i < L.length; i++) if (r < L[i][1]) { a = L[i][0]; break; }
    loses(a, why, c > 0 ? c : ev(why === 'july4' ? 'fourth' : 'tstorm', [], { m: 1, h: hr - 1 }), hr);
  };
  ST.storm = () => { const T = ST.T; let c = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d === ST.C.day; i--) if (T.E[i].k === 'hailstorm' || T.E[i].k === 'tornado') { c = T.E[i].i; break; } bolts(c > 0 ? 0.25 : 0.032, 'storm', c, 21); };
  ST.hook('day', (C) => { if (C.m === 6 && C.d === 4) bolts(ST.T.flags.fireworks ? 0.3 : 0.2, 'july4', -1, 22); });
  // A child in the house, and the gate.
  const gate = (a, h) => {
    const T = ST.T; if (!ch(0.0012 * (ST.TEST.lost || 1)) || !canBolt(a)) return false; let kid = null; for (let i = 0; i < h.m.length && !kid; i++) { const p = P(h.m[i]); if (atHome(p, h) && age(p) >= 4 && age(p) < 13) kid = p; } if (!kid) return false;
    const e = loses(a, 'gate', root(a, h), 20); if (e < 0) return false; T.ei[e].x.kd = kid.id; return true;
  };
  // The end of a day with a dog out: the road, then whoever is looking, each at the hour the others are home from school and
  // work. Somebody who is where it is that day sees it soonest. By the twelfth day it finds its own way home.
  const looking = () => {
    const T = ST.T, C = ST.C;
    for (let i = T.lan.length - 1; i >= 0; i--) {
      const r = T.lan[i], a = ST.animal(r[0]); if (r[3]) { if (C.day > r[3]) T.lan.splice(i, 1); continue; }
      const h = a && a.lost && !a.d && a.hh >= 0 ? T.H[a.hh] : null; if (!h || h.gone || !h.m.length) { if (a) a.lost = null; T.lan.splice(i, 1); continue; } r[1] = h.i;
      const L = a.lost, days = C.day - L[0]; if (!days) continue; const sp = T.L[L[2]], fv = P(ST.favOf(a)), w = fv && atHome(fv, h) ? fv : ST.feeder(h) || P(h.m[0]), near = !ST.coarse || C.day > T.start - 3650;
      const X0 = { n: a.n, a: 'dog', an: a.i, sx: a.sx, br: a.br, mx: a.mx };
      if (L[3] === 1 && ch(0.035)) { const e = ev('hitbycar', [w.id], { m: near ? 2 : 1, h: 18, c: [L[1]], x: Object.assign(X0, { yrs: Math.floor((C.day - a.b) / 365.25), st: 'Route 9', lost: days }), f: 0 }); r[3] = C.day; r[4] = e; end(a, h, e, w.id); continue; }
      let f = null; const tries = (p, o) => { if (!f && p && here(p) && !p.jail && !p.out && !p.ill && age(p) >= 6 && age(p) < 85 && ch(o >= 0.05 && ST.placeAt(p, 17) === L[2] ? 0.12 : o)) f = p; };
      const st = h.pl >= 0 ? T.L[h.pl].st : ''; for (let j = 0; j < h.m.length; j++) tries(P(h.m[j]), 0.035);
      let n = 0; for (let j = 0; j < T.L.length && n < 10; j++) { const l = T.L[j]; if (l.st !== st || !HOUSE[l.k] || l.i === h.pl) continue; for (let u = 0; u < l.hh.length; u++) { const o = T.H[l.hh[u]]; for (let q = 0; q < o.m.length && n < 10; q++) { const p = P(o.m[q]); if (ST.hunts(p, C.day)) { tries(p, 0.02); n++; } } } }
      if (sp.hh) for (let u = 0; u < sp.hh.length; u++) { const o = T.H[sp.hh[u]]; for (let q = 0; q < o.m.length; q++) tries(P(o.m[q]), 0.05); } if (sp.biz && !sp.biz.closed) for (let u = 0; u < Math.min(4, sp.biz.staff.length); u++) tries(P(sp.biz.staff[u]), 0.05);
      const self = !f && days >= 9 && ch(days >= 14 ? 1 : 0.3); if (!f && !self) continue;
      const x = Object.assign(X0, { days: days, k: L[3] }); if (self) x.self = 1; else if (L[3] === 0 && sp.hh.length) { x.ln = ST.hhName(T.H[sp.hh[0]]); x.ft = Math.floor(ST.hashK(T.seed, a.uid, 'feet') * 4); }
      const o = f && f !== w ? f : null, e = ev('founddog', o ? [w.id, o.id] : [w.id], { m: near ? 2 : 1, h: 17, p: self ? h.pl : L[2], c: [L[1]], x: x, f: 1 }); r[3] = C.day; r[4] = e; a.lost = null; a.bd[0] = Math.max(70, a.bd[0] - Math.min(12, days));
      if (o && o.hh !== h.i) h.m.map(P).forEach((p) => { if (atHome(p, h)) ST.bump(p, o, 10, 8); }); if (near) { ST.mem(w, e, 1); if (o) ST.mem(o, e, 1); } if (f) for (let j = 0; j < a.bo.length; j++) if (a.bo[j][0] === f.id) a.bo[j][1] = Math.min(100, a.bo[j][1] + 5);
    }
  };
  { const anEnd0 = ST.anEnd; ST.anEnd = () => { anEnd0(); if (ST.T.lan.length) looking(); }; }
  // The simulation reads these. Any change here changes towns: raise ST.SIM.
  // Is this household's dog out that day? And a child of 7 to 14 who goes looking after school, the first five days: the dog's
  // number, or -1 (sim5.js whereIn, only while one is out). The day it got out doesn't count, the day it is found does.
  ST.dogOut = (T, hh, day) => { const L = T.lan; for (let i = 0; i < L.length; i++) if (L[i][1] === hh && L[i][2] < day && (!L[i][3] || day <= L[i][3])) return true; return false; };
  ST.hunts = (p, day) => { const y = (day - p.b) / 365.25; return y >= 7 && y < 15 && !p.d && !p.ill && ST.hashK(ST.T.seed, p.id, 'hunts') < 0.7; };
  ST.dogHunt = (T, p, day) => {
    const L = T.lan, h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (!l || !HOUSE[l.k]) return -1;
    for (let i = 0; i < L.length; i++) { const r = L[i]; if (r[2] >= day || day > r[2] + GOTOUT || (r[3] && day > r[3])) continue; const o = T.H[r[1]]; if ((o === h || (o.pl >= 0 && T.L[o.pl].st === l.st)) && ST.hunts(p, day)) return r[0]; } return -1;
  };

  // ---------- tricks, and the habit it never lost (S13-B, D48) ----------
  D.TRICKB = { sit: 1, shake: 2, paper: 4, herd: 8, tree: 16, ride: 32 };
  const TT = { 1: ' to sit, and it took all week.', 2: ' to shake and will show anyone who asks.', 4: ' to bring in the paper, most of it in one piece.', 8: ' to bring the animals in at night.', 16: ' to tree a coon.', 32: ' to ride in the truck without climbing in anybody’s lap.' };
  X.taughtW = (a, bit) => '{0} taught ' + a.n + TT[bit];
  const TREES = { beagle: 1, coonhound: 1 };
  // What this dog could still learn from this person: herding needs a farm, treeing a coon a
  // hound, and riding along a truck and somebody who drives it.
  const could = (a, h, p, bit) => {
    if (a.tr & bit) return false; const br = D.BREEDS[a.br][0], l = h.pl >= 0 ? ST.T.L[h.pl] : null;
    return bit === 8 ? !!l && l.k === 'farm' : bit === 16 ? !!TREES[br] && age(p) >= 12 : bit === 32 ? !!h.truck && !p.nodrive && age(p) >= 16 : true;
  };
  const teaches = (p, h) => atHome(p, h) && !p.out && !p.ill && age(p) >= 8 && (age(p) < 18 || p.t[TR.kind] > 50);
  const learn = (a, p, bit) => { a.tr |= bit; a.tt.push([bit, p.id]); for (let i = 0; i < a.bo.length; i++) if (a.bo[i][0] === p.id) a.bo[i][1] = Math.min(100, a.bo[i][1] + 5); };
  const canLearn = (a) => a.k === 'dog' && a.tt.length < 3 && !a.fx.fl && ST.C.day - a.b > 90;
  // Someone teaches the household's dog this trick (the 'taught the dog' moment, sim3.js): the dog, or null when it can't be.
  X.teach = (h, p, bit) => { const a = ST.petOf(h, 'dog'); if (!a || !canLearn(a) || !teaches(p, h) || ST.bondOf(a, p.id) <= 50 || !could(a, h, p, bit)) return null; learn(a, p, bit); return a; };
  // One dog's month: one time in twenty somebody it is close to teaches it something (a second trick half as often, a
  // third a third, and an old dog hardly ever). On record in play only: a small moment, kept three weeks.
  const tricks = (a, h) => {
    if (!canLearn(a) || !ch(0.05 / (1 + a.tt.length))) return; const C = ST.C;
    if (a.bd[2] > 0 && !ch(0.3)) return;
    let p = null, v = 50; for (let i = 0; i < a.bo.length; i++) { const q = P(a.bo[i][0]); if (a.bo[i][1] > v && teaches(q, h)) { p = q; v = a.bo[i][1]; } } if (!p) return;
    const L = []; for (const k in D.TRICKB) if (could(a, h, p, D.TRICKB[k])) L.push(D.TRICKB[k]); if (!L.length) return;
    const bit = L[ri(L.length)]; learn(a, p, bit);
    if (!ST.coarse) ev('moment', [p.id], { m: 1, h: 16 + (C.day % 3), c: [root(a, h)], x: { t: X.taughtW(a, bit), c: 'family', an: a.i, tr: bit } });
  };

  // ---------- dogs that work (S21-C, D57) ----------
  // a.job: 'herd', a herding dog on a farm with a herd; 'hunt', a hound in a house with somebody who hunts; '' any other. a.rp, a
  // coonhound's reputation: [how many it has treed, the most in one night, that day]. One roll a Saturday night from October
  // to January, and one a season in the far past. The simulation reads both. Any change here changes towns: raise ST.SIM.
  const HERDS = { collie: 1, 'border collie': 1, shepherd: 1, heeler: 1 }, hunter = (h) => { let b = null, v = 25; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q.hb && q.hb.hunt > v && age(q) >= 18 && here(q) && !q.jail) { b = q; v = q.hb.hunt; } } return b; };
  const works = (a, h, l) => {
    const br = D.BREEDS[a.br][0]; if (HERDS[br]) { const b = l && l.k === 'farm' && l.biz && !l.biz.closed && l.own >= 0 && P(l.own).hh === h.i ? l.biz : null; a.job = b && b.hd ? 'herd' : ''; if (a.job && !(a.tr & 8)) shows(a, h, P(l.own), 8); return; }
    if (!TREES[br]) { if (a.job) a.job = ''; return; } const p = hunter(h); a.job = p ? 'hunt' : ''; if (p && !(a.tr & 16)) shows(a, h, p, 16);
  };
  // The one it works for shows it how, sooner than any trick.
  const shows = (a, h, p, bit) => { if (!canLearn(a) || !teaches(p, h) || !could(a, h, p, bit) || !ch(0.15)) return; learn(a, p, bit); if (!ST.coarse) ev('moment', [p.id], { m: 1, h: 16, c: [root(a, h)], x: { t: X.taughtW(a, bit), c: 'family', an: a.i, tr: bit } }); };
  const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];
  ST.NUMC = (n) => NUMW[n] || String(n);
  const coonNight = (T, a, C, far) => {
    if (a.d || a.job !== 'hunt' || !(a.tr & 16) || a.fx.fl || a.hh < 0 || a.lost || a.bd[2] > 1) return; const h = T.H[a.hh], p = hunter(h); if (!p || p.ill || p.out) return;
    const nose = 0.45 + ST.hashK(T.seed, a.uid, 'nose') * 0.55, u = rnd(), n = far ? 2 + Math.floor(nose * 7 * u) : Math.floor(nose * 13 * u * u * u * u); if (!n) return;
    const r = a.rp || (a.rp = [0, 0, 0]); r[0] += far ? n * 5 : n; if (n <= r[1]) return; r[1] = n; r[2] = C.day; if (n < 7 || C.far) return;
    const he = a.sx === 'f' ? 'her' : 'him', me = p.sex === 'f' ? 'she' : 'he', e = ev('moment', [p.id], { m: 1, h: 23, c: [root(a, h)], x: { t: a.n + ' treed ' + ST.NUMC(n) + ' coons in one night. ' + (n > 8 ? '{0} says ' + me + ' wouldn’t sell ' + he + ' for a new truck, and ' + me + '’s been offered one.' : '{0} has told it at the feed store twice already.'), c: 'work', an: a.i, coons: n }, f: 1 }); if (n > 8) { p.why.hound = X.hold(e); p.rep = clamp(p.rep + 1, -100, 100); }
  };
  ST.hook('day', (C) => { if (C.dow !== 6 || (C.m < 9 && C.m !== 0)) return; if (C.far && (C.m !== 10 || C.d > 7)) return; const T = ST.T; for (let i = 0; i < T.A.length; i++) if (T.A[i].job === 'hunt') coonNight(T, T.A[i], C, C.far); });
  // What another hunter would give for it, in the dollars of 1990: nothing much until it has treed a few. Pure.
  ST.houndPrice = (a) => (!a.rp ? 0 : Math.round(Math.min(3500, 120 + a.rp[1] * a.rp[1] * 14 + a.rp[0] * 3) * (a.bd[2] > 0 ? 0.3 : 1) / 25) * 25);
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // The one habit no dog ever loses, from the hash and the breed: 'cars', 'howl', 'dig' or 'shoes'. '' for a cat or a horse.
  const HABITS = ['cars', 'howl', 'dig', 'shoes'], LEAN = { beagle: 1, coonhound: 1, setter: 1, terrier: 2, dachshund: 2, lab: 3, 'golden retriever': 3, collie: 0, 'border collie': 0, heeler: 0, shepherd: 0 };
  ST.habitOf = (a) => { if (a.k !== 'dog') return ''; const T = ST.T, ln = LEAN[D.BREEDS[a.br][0]]; return ln != null && ST.hashK(T.seed, a.uid, 'habit1') < 0.3 ? HABITS[ln] : HABITS[Math.floor(ST.hashK(T.seed, a.uid, 'habit') * 4)]; };
  // A dog that chases cars: about one a town every few years is hit, twice as often out where the trucks go fast (the farms
  // on the county road and Mill Rd; nobody lives on Route 9 itself), half as often while the town has a leash law.
  const FASTRD = { 'the county road': 2, 'Mill Rd': 2, 'Route 9': 2 };
  const chase = (a, h, l) => {
    const T = ST.T, C = ST.C; if (a.k !== 'dog' || !l || a.fx.fl || C.day - a.b < 150 || ST.habitOf(a) !== 'cars' ) return false;
    const q = (FASTRD[l.st] || 1) * (T.flags.leash ? 0.5 : 1) / 400, z = rnd(); if (z >= q * 1.8) return false;
    if (z >= q) { if (a.bd[2] > 0) return false; ST.todo(C.day + 1, 'vet', { a: a.i, ev: -1, leg: 1, st: l.st }); return false; } // (only a leg: to the vet in the morning, S18-B)
   
    const fv = P(ST.favOf(a)), w = fv && atHome(fv, h) ? fv : ST.feeder(h) || P(h.m[0]), near = !ST.coarse || C.day > T.start - 3650;
    const e = ev('hitbycar', [w.id], { m: near ? 2 : 1, h: 15 + (C.day % 4), c: [root(a, h)], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, yrs: Math.floor((C.day - a.b) / 365.25), br: a.br, mx: a.mx, st: l.st }, f: 0 });
    end(a, h, e, w.id); return true;
  };
  X.anChase = chase; X.anTricks = tricks; // (the tests)

  // ---------- bad blood over a dog (S18-C, D55) ----------
  // The simulation reads these. Any change here changes towns: raise ST.SIM.
  // A yard with a fence: one put up after a bite (l.fence, the day), else some had one all along, from the hash.
  const near = () => !ST.coarse || ST.C.day > ST.T.start - 3650;
  // Never said sorry, not for the child and not for the hens: one time in three two families hold it against each other (ST.ffNew, sim10.js).
  const DOGFEUD = 0.35;
  ST.fenced = (l) => !!l && (l.fence > 0 || ST.hashK(ST.T.seed, l.i, 'fence') < (l.k === 'farm' ? 0.1 : 0.3));
  // The town's own animal officer, on the hall's payroll (called the dog warden until 1980), or null.
  const ACO = { 'animal control officer': 1, 'dog warden': 1 };
  ST.dogOfficer = () => { const l = ST.firstLot('hall'), s = l && l.biz ? l.biz.staff : null; if (s) for (let i = 0; i < s.length; i++) { const p = P(s[i]); if (p.job && ACO[p.job.role] && here(p) && !p.jail) return p; } return null; };
  const big = (a) => D.BREEDS[a.br][2], fit = (a) => a.k === 'dog' && !a.lost && !a.fx.fl && ST.C.day - a.b > 200;
  const said = (T, h, o, a, b) => { for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (!here(p) || age(p) < 16) continue; for (let j = 0; j < o.m.length; j++) { const q = P(o.m[j]); if (here(q) && age(q) >= 12) ST.bump(p, q, a, b); } } };
  // A bold dog, or one with only one person, bites a child about once every few years in a town: over a yard with no fence, after a
  // bike on its street, or on the walk by the park. Sorry or not, a fence or none, and the leash law, whose reason this is.
  const bites = (a, h, l) => {
    const T = ST.T, C = ST.C; if (!(a.tm & 9) || !fit(a) || !ch((ST.TEST.bite || 1) * (T.flags.leash ? 0.5 : 1) / 900)) return; const L = [], nb = ST.nbHH(h), open = !ST.fenced(l), hr = 15 + ri(4);
    const kid = (o, lo, hi) => { for (let j = 0; j < o.m.length; j++) { const q = P(o.m[j]), y = age(q); if (here(q) && !q.out && y >= lo && y < hi) return q; } return null; }, add = (o, lo, hi, how, w) => { const q = o && !o.gone && o !== h ? kid(o, lo, hi) : null; if (q) L.push([q, how, w]); };
    if (open) {
      for (let i = 0; i < nb.length; i++) add(T.H[nb[i]], 2, 12, 'yard', 4);
      if (HOUSE[l.k] && C.m > 1 && C.m < 11 && !ST.chained(a)) for (let i = 0; i < T.L.length; i++) { const x = T.L[i]; if (x.st === l.st && x !== l && HOUSE[x.k]) for (let j = 0; j < x.hh.length; j++) add(T.H[x.hh[j]], 7, 13, 'bike', 2); }
    }
    const w = L.length < 3 ? ST.walkOf(a) : null, pk = w ? w.st[1] : null; if (pk) for (let i = 0; i < T.L.length; i++) { const x = T.L[i]; if (x.st === pk && HOUSE[x.k]) for (let j = 0; j < x.hh.length; j++) add(T.H[x.hh[j]], 4, 12, 'walk', 0.7); }
    if (!L.length) return; let s = 0; for (let i = 0; i < L.length; i++) s += L[i][2]; let r = rnd() * s, k = L[L.length - 1]; for (let i = 0; i < L.length; i++) if ((r -= L[i][2]) < 0) { k = L[i]; break; }
    const c = k[0], o = T.H[c.hh], ow = owner(a, h); if (age(ow) < 18) return; const pl = k[1] === 'yard' ? l.i : k[1] === 'walk' ? -1 : l.i, x = { n: a.n, an: a.i, sx: a.sx, how: k[1], st: k[1] === 'walk' ? pk : l.st }; if (k[1] !== 'walk') x.nf = 1; const of = ST.dogOfficer(); if (of && of !== ow && of.hh !== h.i) x.of = of.id;
    const q = { m: 3, h: k[1] === 'walk' ? w.h : hr, c: [root(a, h)], x: x }; if (pl >= 0) q.p = pl; const e = ev('dogbite', [ow.id, c.id], q);
    said(T, o, h, -15, -8); said(T, h, o, -15, -8); const par = ST.adults(o).find((p) => c.pa.indexOf(p.id) >= 0) || ST.adults(o)[0]; ST.bump(c, ow, -20, -8); if (par) { ST.bump(par, ow, -20, -10); par.why['grudge' + ow.id] = e; } ST.mem(c, e, -2);
    ST.raise('leash', e, { fam: [o.i, h.i], by: par ? par.id : c.id, inc: 1 });
    const amt = Math.round((30 + ri(5) * 10) * clamp(0.4 + (C.y - 1966) * 0.027, 0.4, 1.9) / 5) * 5;
    if (ch(clamp(0.55 + (ow.t[TR.kind] - 50) / 90, 0.12, 0.95))) { x.sorry = 1; if (h.sav > amt) ST.mv('h', h, 'h', o, amt, 'sorry'); if (par) ST.bump(par, ow, 8, 0); } else if (par) { if (ch(0.4)) claim(par, ow, e, amt * 3, 'bite', a); if (ch(DOGFEUD)) ST.ffNew(par, ow, X.hold(e)); }
    if (x.nf && !(T.todo || []).some((t) => t.k === 'fence' && t.l === l.i) && ch(x.sorry ? 0.6 : 0.3)) ST.todo(C.day + 6 + ri(20), 'fence', { l: l.i, h: h.i, ev: X.hold(e), n: a.n, a: a.i });
  };
  // A fence goes up, by the hardware store when there is one.
  const FENCE = 260;
  ST.TODO.fence = (t) => {
    const T = ST.T, C = ST.C, h = T.H[t.h], l = T.L[t.l]; if (!h || h.gone || h.pl !== l.i || l.fence > 0 || !h.m.length) return; const amt = Math.round(FENCE * clamp(0.4 + (C.y - 1966) * 0.027, 0.4, 1.9) / 10) * 10, p = ST.feeder(h); if (!p || h.sav < amt + 200) return;
    const s = ST.firstLot('hardware'); if (s && s.biz && !s.biz.closed) { ST.mv('h', h, 'b', s, amt, 'fence'); ST.kset(s.biz, 'rin').rin = (s.biz.rin || 0) + amt; X.shopIn(s, amt); } else ST.mv('h', h, 'out', null, amt, 'fence');
    ST.kset(l, 'fence').fence = C.day; ev('fenced', [p.id], { m: 1, p: l.i, h: 11, c: [t.ev], x: { n: t.n, an: t.a, st: l.st } });
  };
  // A dog left alone all day, one on a chain, one that howls: now and then somebody who can hear it calls the hall. By the third call
  // it is bad blood, and the officer drives out (once somebody has called, the next call comes twice as easily). a.cp: [how many calls, the last day, the last one's event, who called, 1 it is kept in at night now].
  const barks = (a, h, l) => {
    const z = rnd() * (a.cp ? 90 : 200) / (ST.TEST.bark || 1); if (z >= 1.6 || !fit(a) || !HOUSE[l.k] || (a.cp && a.cp[4])) return; const T = ST.T, C = ST.C;
    let alone = 1; for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (age(p) >= 18 && here(p) && homeness(p)) { alone = 0; break; } } const n = alone + (ST.chained(a) ? 1 : 0) + (ST.habitOf(a) === 'howl' ? 1 : 0); if (!n || (n < 2 && z >= 1)) return;
    const L = [], put1 = (o) => { if (o && !o.gone && o !== h) for (let j = 0; j < o.m.length; j++) { const p = P(o.m[j]); if (atHome(p, o) && !p.out && age(p) >= 21) L.push(p); } }, sl = ST.sightlines(l.i), nb = ST.nbHH(h); for (let i = 0; i < sl.length; i++) T.L[sl[i]].hh.forEach((j) => put1(T.H[j])); for (let i = 0; i < nb.length; i++) if (sl.indexOf(T.H[nb[i]].pl) < 0) put1(T.H[nb[i]]); if (!L.length) return;
    let q = a.cp && a.cp[3] >= 0 && C.day - a.cp[1] < 1100 ? L.find((p) => p.id === a.cp[3]) : null; const t = a.cp && C.day - a.cp[1] < 1100 ? a.cp[0] + 1 : 1; if (!q || ch(0.3)) q = L[ri(L.length)];
    const ow = owner(a, h), of = ST.dogOfficer(), x = { n: a.n, an: a.i, sx: a.sx, ln: ow.ln, t: t }, w = [q.id, ow.id], third = t === 3, c = [root(a, h)]; if (q.id === ow.id) return; if (of && of !== q && of !== ow) { x.of = of.id; if (third) w.push(of.id); } if (a.cp && okE(T, a.cp[2]) && t > 1) x.cw = a.cp[2];
    const e = ev('barking', w, { m: third ? 2 : 1, h: 22, p: l.i, c: c, x: x });
    if (third) { ST.bump(q, ow, -20, -10); ST.bump(ow, q, -20, -10); q.why['grudge' + ow.id] = X.hold(e); } else { ST.bump(q, ow, -5, -3); ST.bump(ow, q, -4, -2); }
    a.cp = [Math.min(t, 99), C.day, e, q.id, t >= 3 && ch(clamp(0.3 + (ow.t[TR.kind] - 50) / 120, 0.05, 0.7)) ? 1 : 0]; if (near() && !third && t < 3) X.hold(e);
  };
  // Hens behind a house, and a big dog next door that nothing holds: a bad morning. Paid for, or never forgiven.
  const hensHit = (h) => {
    if (!ch((ST.TEST.hens || 1) / 320)) return; const T = ST.T, C = ST.C, nb = ST.nbHH(h), me = ST.adults(h)[0]; if (!me) return;
    for (let i = 0; i < nb.length; i++) {
      const o = T.H[nb[i]], l = o && !o.gone && o.pl >= 0 ? T.L[o.pl] : null; if (!l || ST.fenced(l)) continue; let a = null; for (let j = 0; j < o.an.length && !a; j++) { const y = ST.animal(o.an[j]); if (y && fit(y) && big(y) >= 20 && (y.tm & 33 || ST.hashK(T.seed, y.uid, 'hens') < 0.35) && !ST.chained(y)) a = y; } if (!a) continue;
      const ow = owner(a, o); if (ow === me || age(ow) < 18) return; const n = 2 + ri(4), of = ST.dogOfficer(), x = { n: a.n, an: a.i, sx: a.sx, br: a.br, mx: a.mx, c: n }; if (of && of !== ow && of !== me) x.of = of.id;
      const e = ev('henskilled', [ow.id, me.id], { m: 2, p: h.pl, h: 6, c: [root(a, o), h.hens[1]], x: x }), amt = n * 5;
      if (ch(clamp(0.6 + (ow.t[TR.kind] - 50) / 80 + ST.aff(ow, me) / 250, 0.1, 0.95))) { x.sorry = 1; if (o.sav > amt) ST.mv('h', o, 'h', h, amt, 'hens'); ST.bump(me, ow, -20, -10); ST.bump(ow, me, -4, 0); return; }
      ST.bump(me, ow, -40, -18); ST.bump(ow, me, -20, -10); me.why['grudge' + ow.id] = e; ST.never(me, ow, 'hens', X.hold(e)); if (ch(DOGFEUD)) ST.ffNew(me, ow, e); if (ch(0.45)) claim(me, ow, e, amt * 3, 'hens', a); return;
    }
  };
  // Small claims: the county judge hears it in a month or two, with no jury and no jail, and the most that comes of it is money.
  // A case like the police's (T.cases, k 'claim', st 'filed' then 'closed'), but no crime: the town's crime count leaves it out.
  const claim = (p, q, e, amt, why, a) => {
    const T = ST.T, C = ST.C, day = C.day + 30 + ri(40), n0 = T.crime, c = ev('claim', [p.id, q.id], { m: 1, h: 10, c: [e], x: { why: why, amt: amt, n: a.n, an: a.i, sx: a.sx } }), cs = X.caseOpen('claim', X.hold(c), q.id, p.id, T.ei[e].p != null ? T.ei[e].p : -1);
    T.crime = n0; cs.st = 'filed'; cs.def = q.id; cs.amt = amt; T.ei[c].x.cs = cs.i; X.hold(e); p.why['grudge' + q.id] = e; ST.bump(q, p, -12, -6); ST.todo(day, 'claim', { cs: cs.i, ev: e });
  };
  ST.TODO.claim = (t) => {
    const T = ST.T, c = T.cases[t.cs]; if (!c || c.st !== 'filed') return; const p = P(c.v), q = P(c.cu); c.st = 'closed'; c.verdict = 0; if (!here(p) || !here(q)) return; // (one of them is gone: it is dropped)
    const won = ch(0.72), h = HH(q), o = HH(p), pays = won ? Math.max(0, Math.min(c.amt, Math.floor(h ? h.sav : 0))) : 0; c.verdict = won ? 1 : 0;
    const e = ev('claimdone', [p.id, q.id], { m: near() ? 2 : 1, h: 11, c: [c.ev, t.ev], x: { cs: c.i, won: won ? 1 : 0, amt: c.amt, pd: pays, why: T.ei[c.ev].x.why, n: T.ei[c.ev].x.n, an: T.ei[c.ev].x.an }, f: 0 }); c.vev = X.hold(e); if (pays && o && h !== o) ST.mv('h', h, 'h', o, pays, 'claim'); ST.bump(won ? q : p, won ? p : q, -8, -4);
  };

  // ---------- the shelter in Milford, and the officer (S18-C, D56) ----------
  // One the town sends there waits in a pen (hh -3 with a.sh: [since, the event that sent it]), ten of ours at most; anything over that
  // is gone from here for good. On Saturdays people drive over. After sixty days a family in Milford has it, or it is put down, less and less
  // often as the years go by; or the officer, some of them, takes the old one home and never tells the hall.
  const PENS = 10, STAY = 60;
  ST.penned = (T) => (T || ST.T).A.filter((a) => a.sh && !a.d && a.hh === -3).sort((a, b) => a.sh[0] - b.sh[0] || a.i - b.i);
  const pens = (T) => { let n = 0; for (let i = 0; i < T.A.length; i++) if (T.A[i].sh && !T.A[i].d) n++; return n; };
  const pen = (a, e) => { const T = ST.T, full = pens(T) >= PENS; goAway(a, -3); a.hx.push([-3, ST.C.day]); if (a.hx.length > 6) a.hx.splice(1, 1); a.h2 = -1; a.n2 = ''; a.vv = null; a.cp = null; a.col = -1; if (!full) a.sh = [ST.C.day, e > 0 ? e : -1]; if (!a.n) a.n = nameFor(a.k, a.sx); };
  // Two of a litter nobody wanted, by the hash of nothing more than their turn.
  const penPup = (ma, r) => { const T = ST.T, k = ma.k; if (ST.coarse && ST.C.day < T.start - 5840) return; const pa = r[2] >= 0 ? ST.animal(r[2]) : null, sx = ma.br >= 0 && D.BREEDS[ma.br][0] === 'calico' ? 'f' : ch(0.5) ? 'm' : 'f', mx = k === 'dog' && (ma.mx || !pa || pa.mx || pa.br !== ma.br) ? 1 : 0; const a = mk(T, { n: nameFor(k, sx, ma, pa), k: k, br: ma.br, mx: mx, sx: sx, b: r[0], ma: ma.i, fx: lifeFor(ma.br, mx, r[0]), ev: -1, w: 'litter', by: -1, g: ST.C.day, f: ST.hhName(T.H[ma.hh]) }); a.pa = r[2]; a.tm = temperOf(T, a.uid, ma.br, ma, pa); T.A.push(a); pen(a, okE(T, r[4]) ? r[4] : -1); };
  // The one of that kind that has waited longest, or null.
  const penned = (T, k) => { let b = null; for (let i = 0; i < T.A.length; i++) { const a = T.A[i]; if (a.sh && !a.d && a.k === k && (!b || a.sh[0] < b.sh[0])) b = a; } return b; };
  const fetched = (a, h, by) => {
    const T = ST.T, C = ST.C, s = a.sh, c = okE(T, s[1]) ? s[1] : okE(T, a.ev) ? a.ev : ST.hhRoot(T, h, null); a.w = 'shelter'; a.by = by.id; a.g = C.day; a.gd = 0; settleIn(a, h, by);
    a.ev = ev('pethome', [by.id], { m: 1, h: 15, c: [c], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, br: a.br, mx: a.mx, days: C.day - s[0] }, f: 1 }); if (near()) X.hold(a.ev); return a;
  };
  X.anFetch = fetched; X.anPen = pen; // (the tests)
  // The day the officer took the job: why it is him out there. (Hired before anybody wrote it down: what brought him here.)
  const HIRED = { hired: 1 }, ofEv = (T, of) => { const e = of.job ? ST.evOn(T, of.job.since, HIRED, of.id) : -1; if (e > 0) return e; const r = ST.hhRoot(T, HH(of), null); return r === T.foundEv && okE(T, of.bEv) ? of.bEv : r; };
  // The shelter is the whole county's: while there is room, one somebody found out on a county road waits there too.
  const county = (T) => { if (!near() || pens(T) >= 2 || !ch(0.06)) return; const a = make(ch(0.6) ? 'dog' : 'cat', 'loose', null, null); pen(a, -1); };
  // Saturday at the shelter: maybe somebody from here takes one home. Then the ones whose time is up.
  const saturday = (T, C) => {
    for (let i = 0; i < T.A.length; i++) {
      const a = T.A[i]; if (!a.sh || a.d) continue; const days = C.day - a.sh[0];
      if (ch(0.22)) { const p = P(T.live[ri(T.live.length)]), h = p.hh >= 0 ? T.H[p.hh] : null; if (h && here(p) && !p.jail && !p.out && age(p) >= 21 && p.t[TR.kind] > 55 && likes(p, a.k) && !h.an.length && h.pl >= 0 && !h.tmp && h.sav > 200 && !(p.pgl && p.pgl[1] > 22)) { fetched(a, h, p); continue; } }
      if (days < STAY) continue; const of = ST.dogOfficer(), oh = of ? HH(of) : null, c = okE(T, a.sh[1]) ? a.sh[1] : okE(T, a.ev) || !of ? root(a, null) : ofEv(T, of);
      if (oh && oh.pl >= 0 && !oh.tmp && oh.an.length < 2 && C.day - a.b > 1500 && softy(T, of)) { a.w = 'shelter'; a.by = of.id; a.g = C.day; a.gd = 0; settleIn(a, oh, of); a.ev = ev('tookhome', [of.id], { m: near() ? 2 : 1, h: 18, c: [c], x: { s: 1, n: a.n, a: a.k, an: a.i, sx: a.sx, days: days }, f: 1 }); X.hold(a.ev); continue; }
      if (ch(clamp(0.85 - (C.y - 1972) * 0.017, 0.05, 0.85))) { ev('shelterend', of ? [of.id] : [], { m: 1, h: 9, c: [c], x: { s: 1, n: a.n, a: a.k, an: a.i, sx: a.sx, days: days }, f: 0 }); a.sh = null; a.d = C.day; thin(a); } else { a.sh = null; a.hh = -2; a.gd = C.day; a.hx.push([-2, C.day]); if (a.hx.length > 6) a.hx.splice(1, 1); }
    }
    county(T);
  };
  // Six officers in ten can't leave the old ones there. A trait from the hash; only the player ever knows. Display reads it too.
  const softy = (T, p) => ST.hashK(T.seed, p.id, 'oldones') < 0.6; ST.softOfficer = (p) => softy(ST.T, p);
  // On Tuesdays the officer goes round: a stray dog he can catch goes to Milford, and some child sees him do it.
  const rounds = (T, C) => {
    const of = ST.dogOfficer(); if (!of || of.out || of.ill || C.y < 1972) return;
    // (Most of the kids can't stand him, and it doesn't wear off while he drives that truck.)
    if (C.d < 8 && near()) for (let j = 0; j < T.live.length; j++) { const p = P(T.live[j]), y = age(p); if (y >= 6 && y < 14 && p.pa.indexOf(of.id) < 0 && here(p) && ST.hashK(T.seed, p.id, 'dogman') < 0.7 && ST.aff(p, of) > -5) ST.bump1(p, of, -5, 0); }
    for (let i = 0; i < T.A.length; i++) {
      const a = T.A[i]; if (a.d || a.hh !== -1 || a.k !== 'dog' || a.i === T.tdog || !ch(0.07)) continue; if (pens(T) >= PENS) return;
      let kid = null; if (near()) { for (let j = 0; j < T.live.length; j++) { const p = P(T.live[j]), y = age(p); if (y < 6 || y >= 14 || !here(p) || p.pa.indexOf(of.id) >= 0 || !ch(0.6)) continue; ST.bump1(p, of, -5, 0); if (!kid || ch(0.15)) kid = p; } } else for (let j = 0; j < 12 && !kid; j++) { const p = P(T.live[ri(T.live.length)]), y = age(p); if (here(p) && y >= 6 && y < 14 && p.pa.indexOf(of.id) < 0) { ST.bump1(p, of, -5, 0); kid = p; } }
      const c = okE(T, a.ev) ? [a.ev, ofEv(T, of)] : [ofEv(T, of)]; pen(a, -1); const e = ev('pickedup', kid ? [of.id, kid.id] : [of.id], { m: 1, h: 16, c: c, x: { n: a.n, a: a.k, an: a.i, sx: a.sx } }); a.sh[1] = near() ? X.hold(e) : e; return;
    }
  };

  // ---------- the town dog (S18-C, D56) ----------
  // Now and then, when there is none, a stray settles downtown (T.tdog, his number; -1 none). Everybody kind who is on Main St at noon feeds
  // him, and each has a name for him (a.nn: [[name, whose]], five at most; a.n the first). Nobody owns him, nobody may pick him up,
  // and the day he dies the town finds out it never agreed on what he was called.
  const settles = (T, C) => {
    const L = []; for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]); if (!here(p) || p.jail || p.out || p.ill || age(p) < 18 || p.t[TR.kind] <= 60 || NOPET(p)) continue; const l = T.L[ST.placeAt(p, 12)]; if (l && l.z === 'main') L.push(p); }
    if (L.length < 2) return; L.sort((x, y) => y.t[TR.kind] - x.t[TR.kind] || x.id - y.id); let a = null; for (let i = 0; i < T.A.length && !a; i++) { const s = T.A[i]; if (!s.d && s.hh === -1 && s.k === 'dog' && !s.fx.fl && ST.failDay(s) - C.day > 500) a = s; }
    if (!a) { a = make('dog', 'loose', null, null); a.hx.push([-1, C.day]); } if (ST.failDay(a) - C.day < 1100) { a.fx.life += 1100; a.fx.il = 0; } // (he is a tough one)
    const p = L[0]; if (!a.n) a.n = nameFor('dog', a.sx); a.nn = [[a.n, p.id]]; a.bo = [[p.id, 45]]; T.tdog = a.i; const l = ST.placeAt(p, 12), e = X.hold(ev('moment', [p.id], { m: 1, h: 12, p: l, c: [root(a, null)], x: { t: '{0} fed a stray dog on Main St and gave it a name: ' + a.n + '.', c: 'town', an: a.i } }));
    ST.todo(C.day + 25 + ri(30), 'tdog', { a: a.i, ev: e, w: L.slice(1, 5).map((x) => x.id) });
  };
  ST.TODO.tdog = (t) => {
    const T = ST.T, a = ST.animal(t.a); if (!a || a.d || T.tdog !== a.i) return; const used = {}; a.nn.forEach((x) => { used[x[0]] = 1; });
    t.w.forEach((i) => { const p = P(i); if (!here(p) || p.jail) return; const L = D.PETN.dog[a.sx].filter((n) => !used[n]), n = L[ri(L.length)]; used[n] = 1; a.nn.push([n, i]); if (a.bo.length < BOMAX) a.bo.push([i, 35]); });
    const w = a.nn.map((x) => x[1]).filter((i) => here(P(i))); a.ev = X.hold(ev('towndog', w.slice(0, 3), { m: 2, h: 12, c: [t.ev], x: { a: 'dog', an: a.i, sx: a.sx, n: a.n, nn: a.nn.map((x) => x.slice()) }, f: 1 }));
  };
  const townDog = (T, C) => {
    const a = ST.animal(T.tdog); if (!a || a.d || a.hh !== -1) { T.tdog = -1; return; }
    X.anSettle(a, C.day); weigh(a, null, a.nn.length * 5); if (!a.fx.fl && C.day >= ST.failDay(a)) { a.fx.fl = C.day; a.bd[2] = 3; } for (let i = 0; i < a.bo.length; i++) { const b = a.bo[i]; b[1] = here(P(b[0])) ? Math.min(75, b[1] + 1) : Math.max(1, b[1] - 1); }
    if (C.day < a.fx.life) return; const who = a.nn.map((x) => x[1]).filter((i) => here(P(i)) && !P(i).jail), nm = a.nn[Math.floor(ST.hashK(T.seed, a.uid, 'clerk') * a.nn.length)][0];
    const e = ev('towndogdied', who.slice(0, 3), { m: 3, h: 9, c: [root(a, null)], x: { a: 'dog', an: a.i, sx: a.sx, n: a.n, nn: a.nn.map((x) => x.slice()), on: nm, yrs: Math.floor((C.day - a.b) / 365.25) }, f: -1 });
    for (let i = 0; i < a.bo.length; i++) { const p = P(a.bo[i][0]), v = a.bo[i][1]; if (!here(p) || v < 40) continue; ST.mem(p, e, -1); p.md = clamp(p.md - 12, -100, 100) | 0; const d = Math.min(40, v - 25); if (!p.pgl || p.pgl[1] < d) p.pgl = [a.i, d, C.day, a.nn.find((x) => x[1] === p.id) ? a.nn.find((x) => x[1] === p.id)[0] : a.n]; }
    if (who.length > 1) { ev('argue', [who[0], who[1]], { m: 1, h: 18, c: [e], x: { t: 'what the town dog’s name was' } }); ST.bump(P(who[0]), P(who[1]), -4, -2); }
    a.d = C.day; a.gd = 0; thin(a); T.tdog = -1;
  };
  ST.hook('day', (C) => { if (C.dow !== 6 && C.dow !== 2) return; const T = ST.T; if (C.dow === 2) { rounds(T, C); return; } saturday(T, C); if (C.d > 7) return; if (T.tdog >= 0) townDog(T, C); else if (ch((ST.TEST.tdog || 1) / 60)) settles(T, C); });
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (h.gone || !h.m.length) return; // (the last one left earlier this same day: ST.anLeft has its animals)
    if (h.an.length) for (let i = h.an.length - 1; i >= 0; i--) {
      const a = ST.animal(h.an[i]); if (!a) { h.an.splice(i, 1); continue; } if (a.lost) continue; // (out there somewhere: S18-B)
      const l = h.pl >= 0 ? T.L[h.pl] : null;
      if (a.k === 'horse' && !(l && (l.k === 'farm' || l.z === 'creek'))) { const w = ST.feeder(h) || P(h.m[0]); ev('pet', [w.id], { m: 1, h: 11, c: [root(a, h)], x: { k: 'sold', n: a.n, a: a.k, an: a.i, sx: a.sx } }); goAway(a, -2); continue; }
      X.anSettle(a, C.day); bonds(a, h); pine(a, h); weigh(a, h);
      if (!a.fx.fl && failing(a, C.day)) {
        a.fx.fl = C.day; a.bd[2] = 3; const q = P(ST.favOf(a)), w = q && atHome(q, h) ? q : ST.feeder(h) || P(h.m[0]);
        const fe = ev('failing', [w.id], { m: 1, h: 20, c: [root(a, h)], x: { n: a.n, a: a.k, an: a.i, sx: a.sx, il: a.fx.il ? 1 : 0, br: a.br, v: Math.floor(ST.hashK(T.seed, a.uid, 'how') * 3) } });
        if (a.fx.il) callVet(a, h, fe);
      }
      if (C.day >= a.fx.life) { lastDay(a, h); continue; }
      if (a.fx.lit && C.day >= a.fx.lit) litter(a, h); if (a.lt && a.lt[a.lt.length - 1][3] > 0) homes(a, h); if (a.ob) goBack(a, h);
      if (a.k === 'dog') { if (chase(a, h, l)) continue; works(a, h, l); tricks(a, h); if (l) { bites(a, h, l); barks(a, h, l); } } else if (a.k === 'cat') { if (snatched(a, h)) continue; roams(a, h); }
      if (a.k === 'dog' && (gate(a, h))) continue; if (a.k === 'cat' && ch(0.003)) { const f = P(T.live[ri(T.live.length)]); if (f.hh !== h.i && age(f) > 8) { ev('pet', [h.m[0], f.id], { m: 1, h: 17, c: [root(a, h)], x: { k: 'found', n: a.n, a: a.k, an: a.i, sx: a.sx } }); h.m.map(P).forEach((p) => ST.bump(p, f, 8, 8)); } }
    }
    if (h.hens) { hensHit(h); henhouse(h); } cans(h); // (coyotes and raccoons: S21-B, D58)
    if (!ST.coarse && h.hard != null && h.an.length) cower(h);
    want(h);
  });
  // ---------- the walk (S13-C, D46) ----------
  // How close the closest of a household's animals (of one kind, or any) is to somebody who lives there.
  ST.petBond = (p, k) => { const n = p.hh >= 0 ? ST.T.H[p.hh].an : null; let v = 0; if (n) for (let i = 0; i < n.length; i++) { const a = ST.animal(n[i]); if (!a || (k && a.k !== k)) continue; const b = a.bo; for (let j = 0; j < b.length; j++) if (b[j][0] === p.id && b[j][1] > v) v = b[j][1]; } return v; };
  // The dog that gets walked: the first in the house that can still manage it. The simulation reads this.
  ST.walkDog = (h) => { const n = h.an; for (let i = 0; i < n.length; i++) { const a = ST.animal(n[i]); if (a && a.k === 'dog' && !a.fx.fl) return a; } return null; };
  // Is somebody free at this hour on a working day?
  ST.walkOk = (p, hour) => !(p.job && ST.jobBusy(ST.T, p, 2, hour)) && !(p.st === 'commute' && hour >= 6 && hour < 18);
  // The hour that suits the walker: nine for whoever is home all day (church is at ten), after school for a child, six in
  // the morning before work for an early riser, else an hour after work.
  const walkHr = (p) => {
    const T = ST.T, y = age(p); if (y < 18 && !p.job) return y < 14 ? 16 : 18;
    if (p.st === 'commute') return 19;
    if (!p.job || !T.L[p.job.pl]) return 9;
    const o = ST.jobHrs(p, T.L[p.job.pl]); if (o[1] > 24) return 17; if (o[0] >= 7 && o[0] < 13 && ST.lt(p, 'early') === 'early') return 6;
    if (o[1] >= 20) return 9; return clamp(o[1] + 1, 16, 20);
  };
  // ST.walkOf(a): who walks this dog, when and by which streets: { w, h, st: [the home street, the park's] }, or null.
  // Pure. The simulation reads this (the walk is a usual, p.rt 'dog': sim5.js). Any change here changes towns: raise ST.SIM.
  ST.walkOf = (a) => {
    const T = ST.T, h = a.k === 'dog' && !a.d && a.hh >= 0 ? T.H[a.hh] : null; if (!h || h.pl < 0 || a.fx.fl || T.day - a.b < 120) return null;
    let p = null, v = 25; for (let i = 0; i < a.bo.length; i++) { const q = P(a.bo[i][0]); if (a.bo[i][1] > v && atHome(q, h) && age(q) >= 10 && age(q) < 86) { p = q; v = a.bo[i][1]; } } if (!p) return null;
    const park = ST.firstLot('park'); return { w: p.id, h: walkHr(p), st: [T.L[h.pl].st].concat(park && park.st !== T.L[h.pl].st ? [park.st] : []) };
  };
  // Two walkers met at the park at their own hour (ST.interact, sim2.js): are they on the walk, and do the dogs get on?
  ST.walkSlot = (p, q, pl, hour) => { const a = X.rtHas(p, 'dog'), b = X.rtHas(q, 'dog'); return !!a && !!b && a[0] === pl && b[0] === pl && a[2] === hour && b[2] === hour && p.hh !== q.hh; };
  const dogsOf = (p, q) => { const T = ST.T, a = p.hh >= 0 ? ST.walkDog(T.H[p.hh]) : null, b = q.hh >= 0 ? ST.walkDog(T.H[q.hh]) : null; return a && b && !a.lost && !b.lost ? [a, b] : null; };
  // 1 both dogs are there, 2 one that has only one person and one afraid of nothing, 4 two that like everybody.
  ST.walkMeet = (p, q) => { const x = dogsOf(p, q); if (!x) return 0; const a = x[0].tm, b = x[1].tm; return 1 + ((a & 8 && b & 1) || (b & 8 && a & 1) ? 2 : 0) + (a & 4 && b & 4 ? 4 : 0); };
  // Nothing in common but the walk (not next door, not at work together, not in a circle together): the day two walkers have become friends, once a pair, both grown up. On the lower
  // number's p.why ('walk' + the other), so a courtship that grows out of it can say so.
  ST.WALKPAL = 60;
  ST.walkPals = (p, q) => {
    if (ST.aff(p, q) <= ST.WALKPAL || ST.aff(q, p) <= ST.WALKPAL || age(p) < 18 || age(q) < 18 || ST.kin(p, q)) return; const lo = p.id < q.id ? p : q, k = 'walk' + (lo === p ? q : p).id; if (lo.why[k] != null || (p.job && q.job && p.job.pl === q.job.pl) || (p.g && q.g && p.g.some((g) => q.g.indexOf(g) >= 0)) || ST.isNb(p, q)) return;
    const T = ST.T, x = dogsOf(p, q), rt = X.rtHas(p, 'dog'); if (!x || !rt || (!ST.coarse && (ST.placeAt(p, rt[2]) !== rt[0] || ST.placeAt(q, rt[2]) !== rt[0]))) return; /* (on record a day they were both really on it: not at the Thanksgiving table) */ const c1 = root(x[0], HH(p)), c2 = root(x[1], HH(q));
    lo.why[k] = ev('walkfriends', [p.id, q.id], { m: 1, p: rt[0], h: rt[2], c: c1 === c2 ? [c1] : [c1, c2], x: { hr: rt[2], n: x[0].n, n2: x[1].n, an: x[0].i }, f: 1 });
    if (p.sp < 0 && q.sp < 0) { X.hold(lo.why[k]); if (p.dt < 0 && ST.okPair(p, q) && ST.ready(p) > 0 && ST.ready(q) > 0 && ch(0.7)) ST.goOut(p, q); } // (two with nobody at home: seven times in ten the walk gets longer, but not in the first months after a death)
  };
  // Friends from the walk (kept on them for good), and the event that says so while the town still has it.
  ST.walkPal = (p, q) => (p.id < q.id ? p.why['walk' + q.id] : q.why['walk' + p.id]) != null;
  ST.walkEv = (p, q) => { const lo = p.id < q.id ? p : q, e = lo.why['walk' + (lo === p ? q : p).id]; return e != null && okE(ST.T, e) ? e : -1; };

  // ---------- the dog that won't go near him (S13-C, D47) ----------
  // In a home where one hurts the other (R42), a child of the house, or a neighbor who can see in, may notice what the dog
  // does, and say so. In play only. It is how somebody outside comes to know, and what they do is sim10.js's (ST.hardMonth).
  const cower = (h) => {
    const T = ST.T, x = ST.hardOpen(h), a = x ? ST.petOf(h, 'dog') : null; if (!a || a.lost || ST.bondOf(a, x.p.id) > 40) return;
    const L = h.m.map(P).filter((k) => atHome(k, h) && age(k) >= 6 && age(k) < 18); ST.sightlines(h.pl).forEach((i) => T.L[i].hh.forEach((j) => T.H[j].m.forEach((id) => { const o = P(id); if (ST.wellOne(o)) L.push(o); })));
    if (!L.length) return; const o = L[ri(L.length)], kid = o.hh === h.i; if (rnd() >= (o.t[TR.nosy] + o.t[TR.kind]) / 400 * (ST.TEST.cower || 1)) return;
    const to = kid ? ST.hardTell(h) : o; if (!to) return;
    const ne = ev('noticed2', kid ? [o.id, to.id, x.p.id] : [o.id, x.p.id], { m: 2, nm: 1, h: 17, c: [x.e.i, root(a, h)], x: { s: 1, k: 'dog', n: a.n, an: a.i, sx: a.sx, kid: kid ? 1 : 0 } });
    ST.mem(o, ne, 0); if (to !== o) ST.mem(to, ne, 0); // (the one it is about never hears of it)
    ST.hardDog(x.e, to, ne);
  };

  // ---------- cats live their own lives (S13-C, D49) ----------
  // A cat that goes out is fed by somebody kind next door too, who has no cat, and gives it a name: both think it is theirs.
  const roams = (a, h) => {
    if (a.in || a.fx.fl || ST.C.day - a.b < 240) return; const T = ST.T;
    if (a.h2 >= 0) { const o = T.H[a.h2]; if (o.gone || o.pl < 0 || !o.m.length || ST.hasPet(o, 'cat')) { a.h2 = -1; a.n2 = ''; a.vv = null; } else shots(a, h, o); return; }
    const nb = ST.nbHH(h); if (!nb.length || !ch(nb.length / 100)) return;
    const o = T.H[nb[ri(nb.length)]]; if (!o || o.gone || o.tmp || ST.hasPet(o, 'cat')) return; const by = ST.adults(o).find((p) => atHome(p, o) && p.t[TR.kind] > 60 && !NOPET(p)); if (!by) return;
    a.h2 = o.i; a.n2 = nameFor('cat', a.sx); const w = P(ST.favOf(a)), me = w && atHome(w, h) ? w : ST.feeder(h) || P(h.m[0]);
    ev('twohomes', [me.id, by.id], { m: 1, h: 18, c: [root(a, h)], x: { s: 1, n: a.n, n2: a.n2, a: 'cat', an: a.i, sx: a.sx, ln: ST.hhName(o) } });
  };
  // The cats nobody owns, out behind the diner (a.col the place): a few turn up, some have kittens, nine at most and
  // never more than fifteen animals on their own in town. When the diner shuts they are strays like any other.
  const COLMAX = 9, wild = (T, l, ma, pa) => { const C = ST.C, a = make('cat', 'loose', null, { b: ma ? C.day - 40 : C.day - 200 - ri(900), ma: ma }); a.pa = pa ? pa.i : -1; a.fx = { life: C.day + 400 + ri(2300), il: 0, fl: 0, lit: 0, wild: 1 }; a.col = l.i; a.hx.push([-1, C.day]); };
  const colony = (T, l, cats, n) => {
    if (!l) return; let k = cats.length; if (k < 3 && ch(0.3)) { wild(T, l, null); k++; }
    let tom = null; for (let i = 0; i < cats.length && !tom; i++) if (cats[i].sx === 'm' && ST.C.day - cats[i].b > 300) tom = cats[i]; // (S18-A: theirs, as far as the cook can tell)
    for (let i = 0; i < cats.length; i++) { const a = cats[i]; if (a.sx === 'f' && ST.C.day - a.b > 300 && ch(0.045)) for (let j = 1 + ri(3); j > 0 && k < COLMAX && k + n < 14; j--) { wild(T, l, a, tom); k++; } }
  };
  ST.colony = (pl) => ST.T.A.filter((a) => !a.d && a.hh === -1 && a.col === pl);

  // A new one: how likely, by who lives there. People who move here bring theirs along.
  const want = (h) => {
    const T = ST.T, C = ST.C, n = h.an.length, l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || h.tmp || n >= ANMAX) return;
    const ad = ST.adults(h); if (!ad.length) return;
    if (!n && C.day - h.since < 32 && C.day - ad[0].arr < 32 && ad[0].arr > ad[0].b) { if (!ad.every(NOPET) && ch(0.42)) { X.adopt(h, ad[0], 'came'); return; } }
    const farm = l.k === 'farm'; let r = farm ? [0.05, 0.03, 0.012, 0.006][n] : [0.0165, 0.0058, 0.0016, 0][n]; if (!ch(r * 2.2 * 0.86)) return; // (the cheap roll first)
    let no = 0, both = 0; for (let i = 0; i < ad.length; i++) { const v = ST.lt(ad[i], 'pet'); if (v === 'neither') no++; else if (v === 'both') both++; if (ad[i].pgl && ad[i].pgl[1] > 22) return; }
    let f = no === ad.length ? 0.18 : no ? 0.7 : both ? 1.5 : 1; if (h.m.some((i) => { const y = age(P(i)); return y >= 5 && y < 15; })) f *= 1.5; if (l.k !== 'home' && !farm) f *= 0.55; if (ad.every((p) => age(p) > 78)) f *= 0.4; if (h.sav < -1000) f *= 0.5;
    if (!ch(Math.min(1, f / 2.2))) return;
    const horse = farm && !ST.hasPet(h, 'horse') && h.sav > 3000 && ch(0.35); X.adopt(h, ad[0], horse ? 'bought' : null, horse ? 'horse' : null);
  };

  // ---------- strays ----------
  // Now and then one turns up (put out on the county road, or left behind), six on their own at most. Somebody kind takes it
  // in, or after a year and a half it moves on. A lost life on the road ends where nobody sees it.
  const STRAYMAX = 6;
  // Somebody sees it first (in the last ten years and in play): what its being caught, or taken in, comes of.
  const SEENAT = ['nosing around the trash behind Main St', 'asleep on the church steps', 'crossing Route 9 between the trucks', 'out along the creek, all ribs', 'sitting by the mill gate, watching everybody go in'];
  const sighted = (T, a) => { let p = null, h = null; for (let i = 0; i < 8; i++) { p = P(T.live[ri(T.live.length)]); h = HH(p); if (h && here(p) && !p.jail && !p.out && age(p) >= 12) break; h = null; } if (!h) return; a.ev = X.hold(ev('moment', [p.id], { m: 1, h: 17, c: [ST.hhRoot(T, h, null)], x: { t: '{0} saw a stray ' + a.k + ' ' + SEENAT[ri(SEENAT.length)] + '.', c: 'town', an: a.i } })); };
  ST.hook('month', (C) => {
    const T = ST.T, din = ST.firstLot('diner'), back = din && din.biz && !din.biz.closed ? din : null, cats = []; let n = 0;
    for (let i = 0; i < T.A.length; i++) {
      const a = T.A[i]; if (a.d || a.hh !== -1 || a.i === T.tdog) continue;
      if (a.col >= 0 && (!back || back.i !== a.col)) { a.col = -1; a.hx.push([-1, C.day]); if (a.hx.length > 6) a.hx.splice(1, 1); } const from = a.hx.length ? a.hx[a.hx.length - 1][1] : a.g;
      X.anSettle(a, C.day); weigh(a, null); if (!a.fx.fl && failing(a, C.day)) a.fx.fl = C.day;
      if (C.day >= a.fx.life) { a.d = C.day; a.gd = 0; thin(a); continue; }
      if (ch(a.k === 'dog' ? 0.1 : a.col < 0 ? 0.06 : C.day - a.b < 200 ? 0.03 : 0.003)) { // (a grown cat born wild hardly ever)
        const h = T.H[ri(T.H.length)]; let by = null; if (h && !h.gone && h.pl >= 0 && !h.tmp && h.an.length < 2 && !ST.hasPet(h, a.k)) for (let j = 0; j < h.m.length && !by; j++) { const p = P(h.m[j]); if (here(p) && age(p) >= 18 && p.t[TR.kind] > 45 && likes(p, a.k)) by = p; }
        if (by) { if (!a.n) a.n = nameFor(a.k, a.sx); a.w = 'porch'; a.by = by.id; a.g = C.day; settleIn(a, h, by); cameEv(a, by, okE(T, a.ev) ? [a.ev] : null); continue; }
      }
      if (a.col >= 0) { cats.push(a); continue; }
      if (C.day - from > 540) { goAway(a, -2); continue; }
      n++;
    }
    colony(T, back, cats, n);
    if (n < STRAYMAX && ch(0.24)) { const a = make(ch(0.6) ? 'dog' : 'cat', 'loose', null, null); a.hx.push([-1, C.day]); if (near()) sighted(T, a); }
  });
  // ======================= S21-B: deer, coyotes and raccoons (D58) =======================
  // T.deer: how many deer live in the woods and fields around the town, about 400. More after a wet year, fewer after a hard
  // winter and when there are too many for the ground, less whatever the hunters take. T.coy: the coyotes, hardly any in the
  // 1950s, more since, and more where there are deer. T.buck: the big one, [his name (a place in D.BUCKN), the year he was
  // born, how often he was seen, the day he died or 0, the 'bigbuck' event that made him the talk of the town or -1, who got
  // him or -1], or null. They change once a year and on opening day; the streets the raccoons have found come from the hash.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const HERD = 400;
  ST.deerX = () => (ST.T.deer || HERD) / HERD;
  ST.coonSt = (T, st, y) => !!st && ST.hashK(T.seed, st, y >> 1, 'coons') < 0.22;
  // The creek's fish, 0 to 100: fewer the more the mill lets into it, and in a dry year (R56). Pure.
  ST.fishN = (T) => { const ml = T.L[T.millId], d = ml && ml.biz && !ml.biz.closed ? ml.biz.dirt || 0 : 0; return clamp(Math.round(92 - d * 0.85 + (T.wy ? Math.min(0, T.wy.wet) * 14 : 0)), 3, 100); };
  ST.hook('year', (y) => {
    const T = ST.T, w = ST.wyOf(T, y - 1); if (T.deer === undefined) return; let g = 0.25 + (ST.hashK(T.seed, y, 'fawns') - 0.5) * 0.12;
    if (w) g += (w.w === 'w' ? 0.09 : w.w === 'd' ? -0.08 : 0) - (w.s >= 3 ? 0.2 : w.s === 2 ? 0.07 : 0) - (w.t === 'c' ? 0.05 : 0);
    ST.kset(T, 'deer').deer = clamp(Math.round(T.deer * (1 + g - 0.13 * T.deer / HERD) - T.coy / 2), 120, 900);
    const to = clamp(1 + (y - 1950) * 0.12, 1, 9) * Math.sqrt(T.deer / HERD); ST.kset(T, 'coy').coy = clamp(Math.round(T.coy + (to - T.coy) * 0.4 + (ST.hashK(T.seed, y, 'pups') - 0.5) * 3), 0, 16);
    const b = T.buck; if (b && !b[3]) { const a = y - b[1]; if (a >= 11 || (a >= 7 && w && w.s >= 3 && ch(0.25))) { if (b[4] > 0) ST.todo(ST.C.day + 60 + ri(40), 'buckdied', { b: b[4] }); else ST.kset(T, 'buck').buck = null; } }
  });
  // Opening day (sim8.js): what everybody took, and whether anybody saw the big one. Back comes his number when the best
  // hunter of the day got him, else -1.
  ST.buckDay = (T, C, hunters, best, e) => {
    if (T.deer === undefined) return -1; const x = T.deer / HERD; ST.kset(T, 'deer').deer = Math.max(100, T.deer - Math.round(hunters.length * 0.8 * x + 9 * x));
    let b = T.buck; if (!b || b[3]) { if ((b && C.day - b[3] < 1400) || !ch(0.12 * x)) return -1; let n = ri(D.BUCKN.length); if (b && n === b[0]) n = (n + 1) % D.BUCKN.length; b = [n, C.y - 4 - ri(2), 0, 0, -1, -1]; ST.kset(T, 'buck').buck = b; }
    const u = rnd(); b[2] += Math.min(6, Math.floor(hunters.length * (0.1 + u * 0.35) + 0.4));
    if (b[4] < 0) { if (b[2] >= 5) { b[4] = X.hold(ev('bigbuck', [], { m: 2, h: 18, c: [e], x: { n: b[0], sn: b[2] } })); T.ei[e].x.u = 1; } return -1; }
    if (!okE(T, b[4])) b[4] = -1;
    if (!ch(clamp(0.04 + hunters.length * 0.006 + (C.y - b[1] - 5) * 0.012, 0.03, 0.2) * (ST.TEST.bigbuck || 1))) return -1;
    b[3] = C.day; b[5] = best.id; return b[0];
  };
  // He got him: on record, and in the memory of everybody who was up there (sim4.js lore(): a legend one day).
  ST.buckShot = (T, C, hunters, best, e) => {
    const b = T.buck, k = X.hold(ev('bigbuck', [best.id], { m: ST.coarse ? 2 : 3, h: 8, c: [b[4], e], x: { n: b[0], sn: b[2], e: 'shot', y: C.y - b[1] - 4 }, f: 3 })); T.ei[e].x.u = 1;
    best.rep = clamp(best.rep + 4, -100, 100); ST.mem(best, k, 3); for (let i = 0; i < hunters.length; i++) if (hunters[i] !== best) ST.mem(hunters[i], k, 1); return k;
  };
  ST.TODO.buckdied = (t) => {
    const T = ST.T, C = ST.C, b = T.buck; if (!b || b[3] || b[4] !== t.b || !okE(T, t.b)) return; let q = null, v = 15;
    for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]); if (!p.hb || !(p.hb.hunt > v) || age(p) < 18 || p.jail || p.ill || p.out) continue; v = p.hb.hunt; q = p; }
    b[3] = C.day; const e = X.hold(ev('bigbuck', q ? [q.id] : [], { m: 2, h: 10, c: [t.b], x: { n: b[0], sn: b[2], e: 'died', y: C.y - b[1] - 4 }, f: 0 })); if (q) ST.mem(q, e, 1);
  };
  // Coyotes: a cat that is out at night, or somebody's hens. (A cat's own household day, or the hens'.)
  const snatched = (a, h) => {
    if (a.in || !ch(0.0011 * ST.T.coy / 6 * (ST.TEST.coy || 1))) return false; const T = ST.T, w = ST.feeder(h) || P(h.m[0]);
    const e = ev('coyote', [w.id], { m: 1, p: h.pl, h: 6, c: [root(a, h)], x: { n: a.n, a: a.k, an: a.i, sx: a.sx }, f: -1 }); if (!ST.C.far) ST.keepTo(e, ST.C.day + 1100); end(a, h, e, w.id); return true;
  };
  const henhouse = (h) => {
    if (!ch(0.004 * ST.T.coy / 6 * (ST.hasPet(h, 'dog') ? 0.4 : 1) * (ST.TEST.coy || 1))) return; const w = ST.feeder(h) || P(h.m[0]); if (!okE(ST.T, h.hens[1])) return;
    const n = 2 + ri(5); ev('coyote', [w.id], { m: 1, p: h.pl, h: 6, c: [h.hens[1]], x: { hens: n }, f: -1 }); ST.mv('h', h, 'out', null, n * 5, 'hens');
  };
  // Raccoons in the cans on a street that puts them out the night before: each side blames the other's.
  const cans = (h) => {
    const T = ST.T, C = ST.C; if (C.m < 3 || C.m > 9 || h.pl < 0 || !ch(0.012 * (ST.TEST.coons || 1)) || !ST.coonSt(T, T.L[h.pl].st, C.y)) return; const nb = ST.nbHH(h), me = ST.adults(h)[0]; if (!nb.length || !me || !atHome(me, h)) return;
    const o = T.H[nb[ri(nb.length)]], q = o && !o.gone ? ST.adults(o)[0] : null; if (q && atHome(q, o)) ST.argue(me, q, 'the trash cans');
  };
  // Once a year the ones gone longest are let go: the dead after 15 years, those who left town after 5, unless a son or
  // daughter of theirs is still here; and never more than 150.
  ST.hook('year', () => {
    const T = ST.T, day = T.day, kin = {}; let n = 0; const lost = (a) => (a.d ? a.d : a.hh < -1 && !a.sh ? a.gd : 0);
    for (let i = 0; i < T.A.length; i++) { const a = T.A[i]; if (!lost(a)) { if (a.ma >= 0) kin[a.ma] = 1; if (a.pa >= 0) kin[a.pa] = 1; } }
    T.A = T.A.filter((a) => { const d = lost(a); if (!d) return true; if (day - d > (a.col >= 0 ? 60 : a.d ? 5479 : 1826) && !kin[a.i]) return false; n++; return true; });
    if (n > GONEMAX) { const L = T.A.filter(lost).sort((a, b) => lost(a) - lost(b) || a.i - b.i), cut = {}; for (let i = 0; i < n - GONEMAX; i++) cut[L[i].i] = 1; T.A = T.A.filter((a) => !cut[a.i]); }
  });

  // ---------- missing it ----------
  // p.pgl fades over about half a year, and drags on the mood while it lasts. No dice.
  ST.hook('weekAll', (p) => { const g = p.pgl; if (!g) return; g[1] -= Math.max(1, Math.round(g[1] * 0.06)); if (g[1] < 8) { p.pgl = null; return; } p.md = clamp(p.md - ((g[1] / 14) | 0), -100, 100) | 0; });
  ST.hook('die', (p) => { p.pgl = null; });

  // ---------- a little wooden cross under the lilac ----------
  // Moving in where another family buried a dog or a cat: a third of them come across it (the way sim7.js finds the pencil marks).
  const welcome15 = ST.welcome;
  ST.welcome = (h, cause, rate) => {
    const r = welcome15(h, cause, rate); if (rate != null || !(cause > 0)) return r;
    const T = ST.T, l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || !l.ag || !okE(T, cause)) return r;
    const g = l.ag.find((x) => x[3] !== h.i && !x[5]), ad = ST.adults(h)[0]; if (!g || !ad || !ch(0.35)) return r;
    g[5] = 1; const kid = h.m.map(P).filter((p) => age(p) >= 5 && age(p) < 14)[0];
    ev('foundgrave', [(kid || ad).id], { m: 1, p: l.i, h: 16, c: [cause], x: { n: g[0], y0: g[1], y1: g[2], a: g[4], v: Math.floor(ST.hashK(T.seed, l.i, h.i, 'lilac') * 3) } });
    return r;
  };

  // ---------- old saves (T.v 19) ----------
  // Every pet of a household becomes one of T.A: its breed, temper and days from the hash, never the dice.
  const init19 = X.init; X.init = (T) => { init19(T); T.A = []; T.ai = 0; T.fa = []; T.lan = []; T.tdog = -1; ST.kset(T, 'deer').deer = HERD; ST.kset(T, 'coy').coy = 2; ST.kset(T, 'buck').buck = null; }; // (T.fa: the animals the player follows, S13-B; display only, never read here)
  const fromPet = (T, h, x, j) => {
    const H = (k) => ST.hashK(T.seed, h.i, 'pet', j, x.n, k), k = x.k === 'cat' ? 'cat' : 'dog', B = D.BREEDS, dj = dec(ST.year(x.b)); let s = 0, br = -1; for (let i = 0; i < B.length; i++) if (B[i][1] === k) s += B[i][7][dj]; let r = H('breed') * s; for (let i = 0; i < B.length && br < 0; i++) if (B[i][1] === k && (r -= B[i][7][dj]) < 0) br = i; if (br < 0) br = B.findIndex((b) => b[1] === k);
    const mx = k === 'dog' && H('mix') < 0.6 ? 1 : 0, sx = B[br][0] === 'calico' ? 'f' : D.PETN[k].f.indexOf(x.n) >= 0 && D.PETN[k].m.indexOf(x.n) < 0 ? 'f' : D.PETN[k].m.indexOf(x.n) >= 0 && D.PETN[k].f.indexOf(x.n) < 0 ? 'm' : H('sex') < 0.5 ? 'm' : 'f';
    let life = x.b + Math.round((B[br][3] + (mx ? 0.5 : 0)) * 365.25 * (0.82 + (H('l1') + H('l2')) * 0.19)); if (life < T.day + 240) life = T.day + 240 + Math.floor(H('more') * 900);
    const a = mk(T, { n: x.n, k: k, br: br, mx: mx, sx: sx, b: x.b, ma: -1, fx: { life: life, il: 0, fl: 0, lit: 0 }, ev: okE(T, x.ev) ? X.hold(x.ev) : -1, w: x.w || 'porch', by: x.by != null ? x.by : -1, g: x.g || x.b, f: x.f || '' }); a.fixd = undefined; // (fixed or not, and her litters: X.VSTEP[24] below, in the same opening)
    a.tm = temperOf(T, a.uid, br); a.in = k === 'cat' && H('indoors') < ST.WY(ST.year(x.b)).catin && !(h.pl >= 0 && T.L[h.pl].k === 'farm') ? 1 : 0; a.hh = h.i; a.hx.push([h.i, a.g]);
    h.m.map(P).filter((p) => T.day - p.b >= 6574).slice(0, BOMAX).forEach((p) => a.bo.push([p.id, 45])); if (!a.bo.length && h.m.length) a.bo.push([h.m[0], 45]);
    a.sd = Math.floor(T.day / PERIOD) * PERIOD; { const q = { b: a.b, fx: a.fx, bd: a.bd, uid: a.uid }; X.anSettle(q, T.day); a.bd = q.bd; }
    T.A.push(a); h.an.push(a.i);
  };
  X.VSTEP[19] = (T) => {
    if (!T.A) { T.A = []; T.ai = 0; } if (!T.fa) T.fa = [];
    T.A.forEach((a) => { if (!a.tt) a.tt = []; if (a.col === undefined) { a.in = 0; a.h2 = -1; a.n2 = ''; a.col = -1; } });
    T.H.forEach((h) => { if (!h.an) h.an = []; const old = h.pets; if (old === undefined) return; h.pets = undefined; if (!h.gone && h.m.length) old.forEach((x, j) => fromPet(T, h, x, j)); });
    // A family staying with kin while its house is fixed: its animals by their numbers.
    (T.todo || []).forEach((t) => { if (t.k !== 'rebuild' || !t.pets) return; const kh = T.H[t.kh]; t.pets = kh && !kh.gone ? ST.petsOf(kh).filter((a) => t.pets.indexOf(a.n) >= 0).map((a) => a.i) : []; });
  };
  // S18-A (T.v 24): fixed or not by the year each one came, and the days her litters come, from the hash. S18-C: nobody waits at
  // the shelter yet, no town dog, and the town hall has room for one more, the animal control officer (hired like anybody). Safe
  // to run twice.
  X.VSTEP[24] = (T) => {
    if (!T.lan) T.lan = []; // (S18-B)
    if (T.tdog === undefined) { T.tdog = -1; const l = T.L.find((x) => x.k === 'hall'); if (l && l.biz) l.biz.cap++; } // (S18-C)
    (T.A || []).forEach((a) => {
      if (a.lost === undefined) { a.lost = null; a.vv = null; }
      if (a.sh === undefined) { a.sh = null; a.nn = null; a.cp = null; }
      if (a.fixd !== undefined) return; const H = (k) => ST.hashK(T.seed, a.uid, k), on = !a.d && a.hh >= 0; a.fixd = a.k !== 'horse' && a.hh !== -1 && H('fixd') < ST.WY(ST.year(a.g || a.b)).fix ? 1 : 0; a.lt = null; a.ob = null; a.fx.lit = 0;
      if (on && a.k !== 'horse' && a.sx === 'f' && !a.fixd && !a.in && H('lit') < LITP) { const d = Math.max(T.day + 40, a.b + 380) + Math.floor(H('litd') * 1300); if (d < a.b + 3000) a.fx.lit = d; }
    });
  };
  // Deer, coyotes and no big buck yet in an older town (T.v 27, S21-B). No dice; safe to run twice.
  X.VSTEP[27] = (T) => { if (T.deer === undefined) { ST.kset(T, 'deer').deer = HERD; ST.kset(T, 'coy').coy = 6; ST.kset(T, 'buck').buck = null; } (T.A || []).forEach((a) => { if (a.job === undefined) { a.job = ''; a.rp = null; } }); }; // (S21-C: no dog has a job on record yet; the next month sets it)
  // How often the big buck was seen was once kept in x.s, which marks a secret (S20-S21 review): it is x.sn, and he is in the paper.
  { const t0 = X.tidy; X.tidy = (T) => { t0(T); if (T.buck !== undefined) T.E.forEach((e) => { if (e.k === 'bigbuck' && e.x && e.x.s !== undefined) { e.x.sn = e.x.s; delete e.x.s; } }); }; }
  X.VMAX = 19;

  (ST.simLoaded = ST.simLoaded || {}).sim15 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
