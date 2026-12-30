// Small Town: churches, graves and the town's mood (PLAN S9). Part of the simulation: a change here raises ST.SIM.
// S9-A: two churches where whole families sit together (R58), Decoration Day and who tends the graves (R63), and a
// town that feels things together (R64, T.tone). S9-B: a football season with a schedule and names (R59), fair week
// (R60), summer jobs (R62), the town's birthdays and its time capsule (R65). S9-C: farms are family land, through the
// good years and the 1980s (R52), and the mill hands' union and its strike (R54). Loaded after sim10.js, before sim13.js.
(function (ST) {
  'use strict';
  const D = ST.D, X = ST.X, TR = D.TR, ch = ST.ch, ri = ST.ri;
  const P = (id) => ST.T.P[id], here = (p) => ST.here(p), HH = (p) => ST.HH(p);
  const ageAt = (p, day) => (day - p.b) / 365.25, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ev = (k, w, o) => ST.ev(k, w, o);

  // ======================= Two churches (R58) =======================
  // First Church on Main St and Grace Baptist (its lot carries gr: 1 and always comes after First Church in T.L, so every
  // older "the first church lot" is still First Church). h.cg: the household's church, 0 First Church, 1 Grace Baptist,
  // -1 none; written when a household starts (ST.newCg) and looked at again each month (someone found faith, or lost it).
  ST.GRACE = 'Grace Baptist';
  const graceIdx = (T) => { for (let i = 0; i < T.L.length; i++) if (T.L[i].gr === 1) return i; return -1; };
  ST.churchLot = (T, k) => { if (k === 1) { const g = graceIdx(T); if (g >= 0) return T.L[g]; } return T.L.find((l) => l.k === 'church' && !l.gr) || null; };
  // Grace's own pastor is paid by its members, not by the town (sim4.js's budget leaves it out).
  const openGrace = (T, l) => { ST.mkPlace(l, 'church', ST.GRACE); ST.kset(l, 'gr').gr = 1; ST.kset(l, 'biz').biz = ST.shape('B', { pub: 1, cap: 1, staff: [], open: ST.C ? ST.C.day : T.day }); return l; };
  // The lot: an empty one off Main St that comes after First Church (a hash, never the dice), else new ground on the
  // county road between the farms, where nothing else stands.
  ST.graceLot = (T) => {
    if (graceIdx(T) >= 0) return null;
    const f = T.L.findIndex((l) => l.k === 'church'), c = T.L.filter((l) => l.i > f && l.k === 'lot' && l.z === 'res' && !l.ruin && !(l.hh && l.hh.length));
    let l = c.length ? c[Math.floor(ST.hashK(T.seed, 58) * c.length)] : null;
    if (!l) { l = ST.shape('L', { i: T.L.length, k: 'lot', n: '', x: 218, y: 18, w: 58, h: 48, st: 'the county road', z: 'church', own: -1, hh: [], was: [], b: 0, ab: 0, v: 0 }); T.L.push(l); }
    return openGrace(T, l);
  };
  const faithOf = (ps, day) => { let s = 0, n = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i]; if (p && !p.d && ageAt(p, day) >= 18) { s += p.t[TR.faith]; n++; } } return n ? s / n : -1; };
  const byFaith = (T, f, i) => (f > 45 ? (Math.floor(ST.hashK(T.seed, i, 'cg') * 3) === 0 ? 1 : 0) : -1);
  // The church of a household just starting (sim1.js mkHH): the bride's, else the one the first of them grew up in; a
  // family from away goes by its faith.
  ST.newCg = (ms, i) => {
    const T = ST.T, day = ST.C ? ST.C.day : T.day, w = ms.find((p) => p.sex === 'f' && p.sp >= 0 && ms.some((q) => q.id === p.sp)) || ms[0];
    const o = w && w.hh >= 0 ? T.H[w.hh] : null;
    return o && o.cg >= 0 ? o.cg : byFaith(T, faithOf(ms, day), i);
  };
  // What keeps someone away on a Sunday: a deep low stretch, hard drinking, a death in the last month, illness, a name so
  // bad they stay out of sight.
  const off = (T, p, day) => (p.low && p.lw >= 2) || p.drink >= 2 || p.ill || (p.cg !== null && ST.abed(p, day)) || p.fell || p.jail || p.rep < -60 || (p.out && day <= p.out[0]) || (p.gl && p.gl.some((g) => day - g[2] < 30 && day >= g[2])) ? 1 : 0;
  // Which church someone sits in on a Sunday (0, 1), or -1. Families go together: when the grown-ups who can go have
  // faith enough between them (over 52; 38 at Easter; ten less while the town grieves), all of them go but the ones with
  // no faith at all; someone very faithful goes alone if need be. A child goes only with a grown-up from home (I17).
  // Pure. T.tone is read, never written.
  const goer = (T, h, p, day, th) => {
    if (off(T, p, day)) return -1;
    if (p.job && p.job.role === 'pastor') return T.L[p.job.pl].gr === 1 ? 1 : 0;
    const f = p.t[TR.faith];
    if (f > 66) return h.cg >= 0 ? h.cg : (ST.hashK(T.seed, p.id, 'cg') < 1 / 3 ? 1 : 0);
    if (!(h.cg >= 0) || f < 25) return -1;
    let s = 0, n = 0;
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (q.d || q.aw || ageAt(q, day) < 18 || off(T, q, day)) continue; s += q.t[TR.faith]; n++; }
    return n && s / n > th ? h.cg : -1;
  };
  ST.sunTh = (T, hol) => (hol === 'easter' ? 38 : 52) - (T.tone && T.tone.g > 40 ? 10 : 0);
  ST.goes = (T, p, day, th) => {
    const h = p.hh >= 0 ? T.H[p.hh] : null; if (!h || p.d || p.aw) return -1;
    if (th == null) th = ST.sunTh(T, ST.hol ? ST.hol(day) : null);
    if (ageAt(p, day) >= 18) return goer(T, h, p, day, th);
    if (p.ill || (p.cg !== null && ST.abed(p, day)) || p.fell || (p.out && day <= p.out[0])) return -1;
    if (ageAt(p, day) >= 16 && p.t[TR.faith] < 30) return -1;
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (q === p || q.d || q.aw || ageAt(q, day) < 18) continue; const c = goer(T, h, q, day, th); if (c >= 0) return c; }
    return -1;
  };
  // Someone's church whether or not they go: their household's (the one they died in, for the dead), -1 for none.
  ST.cgOf = (p) => { const T = ST.T, i = p.hh >= 0 ? p.hh : p.hh0 != null ? p.hh0 : -1, h = i >= 0 ? T.H[i] : null; return h && h.cg >= 0 ? h.cg : -1; };
  // The one rule for words about church (the person page, the church's own page).
  ST.churchWord = (p) => {
    const T = ST.T, k = ST.cgOf(p), g = p.d || p.aw ? -1 : ST.goes(T, p, T.day, 52), n = (i) => { const l = ST.churchLot(T, i); return l ? l.n : 'church'; };
    if (g >= 0) return 'At ' + n(g) + ' every Sunday';
    if (p.pw >= 8 && k >= 0) return 'Stopped going to ' + n(k);
    return k >= 0 ? 'Goes to ' + n(k) + ' at Christmas' : 'Doesn’t go to church';
  };
  // Does the other church's pastor live under the same roof? The two churches never share a parsonage (hiring, sim3.js).
  ST.otherPastorHome = (p, pl) => ST.T.L.some((l) => l.k === 'church' && l !== pl && l.biz && l.biz.staff.some((id) => { const q = P(id); return q !== p && q.job && q.job.role === 'pastor' && (q.hh === p.hh || q.sp === p.id); }));
  ST.pastorAt = (T, k) => { const l = ST.churchLot(T, k); if (!l || !l.biz) return null; const id = l.biz.staff.find((i) => T.P[i].job && T.P[i].job.role === 'pastor'); return id != null ? T.P[id] : null; };
  // Where a wedding (the bride's church) and a funeral (their own, else the graveside) are held.
  ST.wedChurch = (p, q) => { const T = ST.T, w = p.sex === 'f' ? p : q.sex === 'f' ? q : p, o = w === p ? q : p; let k = ST.cgOf(w); if (k < 0) k = ST.cgOf(o); return ST.churchLot(T, k < 0 ? 0 : k); };
  ST.funeralLot = (p) => { const T = ST.T, k = ST.cgOf(p); return k >= 0 ? ST.churchLot(T, k) : null; };

  // Sunday morning: every Sunday in play, every other one in the past. Each household once; the pews warm people to each
  // other a little and carry some talk, and someone missing for eight Sundays gets a visit.
  ST.hook('day', (C) => {
    if (C.dow !== 0) return; const T = ST.T, wk = Math.floor(C.day / 7);
    if (ST.coarse && wk % 2) return;
    if (ST.shutOn && ST.shutOn(C.day, T)) return;
    const step = ST.coarse ? 2 : 1, th = ST.sunTh(T, ST.hol ? ST.hol(C.day, C) : null), in2 = [[], []], miss = [];
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (ageAt(p, C.day) < 18 || p.hh < 0) continue;
      const g = goer(T, T.H[p.hh], p, C.day, th);
      if (g >= 0) { in2[g].push(p); if (p.pw) p.pw = 0; continue; }
      if (T.H[p.hh].cg >= 0 && p.t[TR.faith] > 45 && off(T, p, C.day)) { const was = p.pw; p.pw = Math.min(520, was + step); if (was < 8 && p.pw >= 8) miss.push(p); }
      else if (p.pw) p.pw = 0;
    }
    // (2020, S10-C, R73: the service is in the parking lot, everyone in their own car with the windows down.)
    const lot = ST.lockOn();
    for (let k = 0; k < 2; k++) {
      const s = in2[k]; if (s.length < 2 || lot) continue;
      for (let n = 0; n < 2; n++) { const a = s[ri(s.length)], b = s[ri(s.length)]; if (a === b || a.hh === b.hh) continue; ST.bump(a, b, 1.5, 1); if (ch(a.t[TR.nosy] / 260)) ST.gossip(a, b); }
    }
    if (!lot) for (let i = 0; i < miss.length; i++) visit(T, miss[i]);
  });
  // Why they stopped: the low stretch, the drinking, the loss, the illness (the newest on record), else -1.
  const whyOff = (T, p) => { const c = [p.low && p.lw >= 2 ? p.why.low : null, p.drink >= 2 ? p.why.drinking : null, p.gl && p.gl.length ? p.why.grief : null, p.ill ? p.ill.ev : null]; for (let i = 0; i < c.length; i++) if (c[i] != null && c[i] > 0 && T.ei[c[i]]) return c[i]; return -1; };
  ST.whyOff = whyOff;
  function visit(T, p) {
    const q = ST.pastorAt(T, ST.cgOf(p)), cz = whyOff(T, p); if (!q || q === p || q.hh === p.hh || cz < 0) return;
    const ov = p.why.pastor != null ? T.ei[p.why.pastor] : null; if (ov && ST.C.day - ov.d < 1826) return; // (once in five years)
    // (The past before its last ten years keeps only one visit in five; the rest are just a kind man at the door.)
    if (ST.coarse && ST.T.day < ST.T.start - 3653 && !ch(0.2)) { ST.bump(p, q, 6, 6); return; }
    const e = X.hold(ev('pastorvisit', [p.id, q.id], { m: 2, h: 15, p: HH(p) ? HH(p).pl : -1, c: [X.hold(cz)], f: 1 }));
    X.shift(p, TR.faith, q.t[TR.kind] + (q.js || 0) > 90 ? 4 : 2, e); ST.bump(p, q, 6, 6); p.n[2] = Math.min(100, p.n[2] + 8); p.why.pastor = e;
  }
  // Someone found faith, or lost it: a household with no church starts going, one that hardly believes stops.
  ST.hook('month', () => { const T = ST.T, day = ST.C.day; for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone || !h.m.length) continue; const pa = h.m.map((id) => T.P[id]).find((p) => p.job && p.job.role === 'pastor'); if (pa) { h.cg = T.L[pa.job.pl].gr === 1 ? 1 : 0; continue; } const f = faithOf(h.m.map((id) => T.P[id]), day); if (f < 0) continue; if (!(h.cg >= 0)) { if (f > 50) h.cg = byFaith(T, f, i); } else if (f < 38) h.cg = -1; } });

  // The pastor's affair is out (ST.goPub, sim6.js): every family thinks less of him, and those who now think least of him
  // walk over to the other church, half of them at most. Kin left in different pews take it badly.
  const pub0 = ST.goPub;
  ST.goPub = (r) => { const was = r ? r.pub : 1; pub0(r); if (r && !was && r.pub && r.k === 'affair') for (let k = 0; k < 2; k++) { const q = ST.pastorAt(ST.T, k); if (q && r.ab.indexOf(q.id) >= 0) split(ST.T, q, k, r); } };
  function split(T, q, k, r) {
    const to = 1 - k, l = ST.churchLot(T, to); if (!l || (l.gr ? 1 : 0) !== to || !T.ei[r.ev]) return;
    const fam = [];
    T.H.forEach((h) => {
      if (h.gone || h.cg !== k || h.i === q.hh || !h.m.length) return;
      let s = 0, n = 0, f = 0;
      h.m.forEach((id) => { const p = T.P[id]; if (!here(p) || ageAt(p, ST.C.day) < 18) return; ST.bump1(p, q, -6 - p.t[TR.faith] / 6 - p.t[TR.trad] / 10, -20); s += ST.aff(p, q); f += p.t[TR.faith]; n++; });
      if (n) fam.push([s / n, h, f / n]);
    });
    fam.sort((a, b) => a[0] - b[0] || a[1].i - b[1].i);
    const go = fam.filter((x) => x[0] < 0 && x[2] > 48).slice(0, Math.floor(fam.length / 2)); if (!go.length) return;
    const e = X.hold(ev('churchsplit', [q.id].concat(go.slice(0, 5).map((x) => x[1].m.map(P).find((p) => here(p) && ageAt(p, ST.C.day) >= 18).id)), { m: go.length >= 4 ? 4 : 3, h: 11, p: l.i, c: [X.hold(r.ev)], x: { n: go.length, fr: k, to: to, hs: go.slice(0, 20).map((x) => x[1].i) }, f: -1 }));
    go.forEach((x) => { x[1].cg = to; });
    let sw = 0; const done = {};
    go.forEach((x) => x[1].m.map(P).forEach((p) => {
      if (!here(p) || ageAt(p, ST.C.day) < 18) return;
      p.pa.concat(p.kids, ST.sibs(p)).forEach((id) => {
        const o = id >= 0 ? P(id) : null; if (!o || !here(o) || ageAt(o, ST.C.day) < 18 || ST.cgOf(o) !== k) return;
        const key = Math.min(p.id, o.id) + ':' + Math.max(p.id, o.id); if (done[key]) return; done[key] = 1;
        ST.bump(p, o, -10, -5);
        if (sw < 3 && p.sex === 'f' && o.sex === 'f' && (p.pa.indexOf(o.id) >= 0 || o.pa.indexOf(p.id) >= 0)) { sw++; ev('switched', [p.id, o.id], { m: 1, h: 12, p: l.i, c: [e], x: { fr: k, to: to }, f: -1 }); }
      });
    }));
  }
  // Christmas Eve at First Church: its own families (Grace has its own service that night). w: the first forty of them.
  ST.eveGoes = (T, p, day) => { const h = p.hh >= 0 ? T.H[p.hh] : null; if (!h || !(h.cg >= 0) || p.d || p.aw) return -1; if (ageAt(p, day) >= 18) return off(T, p, day) || p.t[TR.faith] < 25 ? -1 : h.cg; return p.ill || (p.cg !== null && ST.abed(p, day)) || p.fell || (p.out && day <= p.out[0]) || !h.m.some((id) => { const q = T.P[id]; return ageAt(q, day) >= 18 && !q.aw && !q.d && !off(T, q, day) && q.t[TR.faith] >= 25; }) ? -1 : h.cg; };
  ST.pageant = (C) => {
    const T = ST.T, c = ST.churchLot(T, 0); if (!c) return;
    const w = [];
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (ST.eveGoes(T, p, C.day) !== 0) continue; if (!ST.coarse) { const at = ST.whereIs(p, C.day, 19); if (at.pl !== c.i) continue; } w.push(p.id); }
    ev('pageant', w.slice(0, 40), { m: 1, p: c.i, h: 19, x: { n: w.length } });
  };

  // ======================= Decoration Day (R63) =======================
  // T.gr: the graves at Hillside, [dead id, the last year someone came, forgotten (1), the one who took it on (or -1)].
  // On Memorial Day whoever is kin and still cares (affection over 20, or grief over 30) comes with flowers; a grave
  // nobody has come to for ten years is forgotten, until somebody kind from a circle, the fire department or the Lodge
  // takes it on. Those who served get a flag.
  const kinIds = (p) => p.kids.concat(p.pa, ST.sibs(p), p.wid0 != null ? [p.wid0] : [], p.sp >= 0 ? [p.sp] : []);
  const cares = (T, q, p) => { if (!q || q.d || q.aw || ageAt(q, T.day) < 12) return false; const r = q.r[p.id]; if (r && r[0] > 20) return true; const g = q.gl; if (g) for (let i = 0; i < g.length; i++) if (g[i][0] === p.id && g[i][1] > 30) return true; return false; };
  ST.served = (p) => !!((p.sh && p.sh.indexOf('Served, then came home') >= 0) || p.awWhy === 'enlisted' || p.awWhy === 'stayed away after the service' || p.awWhy === ST.MISSW);
  // Who comes to a grave: the first of the family who still cares, else whoever took it on. Pure.
  const tender = (T, g) => {
    const p = T.P[g[0]]; if (!p) return -1;
    const k = kinIds(p); for (let i = 0; i < k.length; i++) if (k[i] >= 0 && cares(T, T.P[k[i]], p)) return k[i];
    for (let i = 0; i < p.kids.length; i++) { const c = T.P[p.kids[i]]; if (c) for (let j = 0; j < c.kids.length; j++) if (cares(T, T.P[c.kids[j]], p)) return c.kids[j]; }
    const a = g[3] >= 0 ? T.P[g[3]] : null; return a && !a.d && !a.aw && ageAt(a, T.day) >= 12 ? a.id : -1;
  };
  ST.tenderOf = tender;
  // Is this one at the cemetery that morning? (sim5.js whereIs, on Memorial Day only.)
  ST.decorates = (T, p) => { const ds = p.pa.concat(p.kids, ST.sibs(p), p.wid != null ? [p.wid] : []); for (let i = 0; i < ds.length; i++) { const q = ds[i] >= 0 ? T.P[ds[i]] : null; if (q && q.d && q.bur && cares(T, p, q)) return true; } if (T.gr) for (let i = 0; i < T.gr.length; i++) if (T.gr[i][3] === p.id) return true; return false; };
  ST.hook('die', (p) => { const T = ST.T; if (T.gr && p.bur) T.gr.push([p.id, ST.C.y, 0, -1]); });
  const HELPG = ['circle', 'vfd', 'lodge', 'choir', 'quilt'];
  ST.hook('day', (C) => {
    if (C.m !== 4 || C.dow !== 1 || C.d < 25) return;
    const T = ST.T, cem = ST.firstLot('cemetery'); if (!cem || !T.gr || !T.gr.length) return;
    let n = 0; const flag = [], lost = [];
    for (let i = 0; i < T.gr.length; i++) {
      const g = T.gr[i], p = T.P[g[0]]; if (!p) continue;
      if (tender(T, g) >= 0) { g[1] = C.y; g[2] = 0; n++; } else { if (g[3] >= 0) g[3] = -1; if (C.y - g[1] >= 10) g[2] = 1; if (g[2] && !(p.pa.some((id) => id >= 0 && here(P(id))) )) lost.push(g); }
      if (ST.served(p)) flag.push(p.id);
    }
    ev('decoration', [], { m: 1, h: 10, p: cem.i, x: { n: n, of: T.gr.length, fl: flag.length, flag: flag.slice(-12) } });
    if (!lost.length) return;
    const helpers = {}; T.G.forEach((g) => { if (!g.gone && HELPG.indexOf(g.k) >= 0) g.m.forEach((id) => { const q = P(id); if (q && here(q) && !q.ill && ageAt(q, C.day) >= 25 && q.t[TR.kind] > 55 && !T.gr.some((x) => x[3] === id)) helpers[id] = 1; }); });
    const hs = Object.keys(helpers).map((id) => P(+id)); if (!hs.length) return;
    for (let i = 0; i < lost.length; i++) {
      if (!ch(1 / 50 * (ST.TEST.adoptgrave || 1))) continue;
      const g = lost[i], p = P(g[0]); if (!(p.dEv > 0 && T.ei[p.dEv])) continue;
      const q = hs[ri(hs.length)]; g[3] = q.id; g[2] = 0; g[1] = C.y;
      ev('adopted', [q.id, p.id], { m: 2, h: 11, p: cem.i, c: [X.hold(p.dEv)], f: 2 }); hs.splice(hs.indexOf(q), 1); if (!hs.length) break;
    }
  });

  // ======================= The town feels it together (R64) =======================
  // T.tone { g grief, f fear, p pride, a anger }, 0 to 100, raised by what happens and a tenth less every week.
  const RAISE = { millaccident: { g: 10, f: 10 }, layoffs: { f: 12, a: 12 }, millclosed: { f: 30, a: 10 }, recession: { f: 10 }, title: { p: 25 }, gtitle: { p: 25 }, millreopen: { p: 15 }, tornado: { f: 15, g: 5 }, flood: { f: 15, g: 5 }, confess: { a: 15 }, churchsplit: { a: 10 }, strike: { a: 25 }, pennyauction: { a: 5, p: 10 },
    recall: { a: 20 }, cleared: { a: 20 }, embezzle: { a: 20 }, coachfired: { a: 10 }, schoolclosed: { a: 25, g: 5 }, fishkill: { a: 12 }, farmauction: { a: 8 } }, TAXUP = { a: 18 }, BOARD = { g: 5 }; // (a safety board near its record going back to zero, S22-A)
  const YOUNG = { g: 15 }, SCHOOL = { g: 60 }; // (one of the school's own, 5 to 19, stops the whole town for a month: at 15 a town this size never got past 40)
  const raiseOf = (e) => (e.k === 'death' ? (e.x && e.x.a != null && e.x.a < 30 && here0(e) ? (e.x.a >= 5 && e.x.a < 20 ? SCHOOL : YOUNG) : null) : e.k === 'vote' ? (e.x && e.x.k === 'taxup' && e.x.pass ? TAXUP : null) : e.k === 'board' ? (e.x && e.x.near ? BOARD : null) : RAISE[e.k] || null);
  // (a death here in town: someone gone away for years does not stop the town)
  const here0 = (e) => { const p = ST.T.P[e.w[0]]; return !!p && !p.aw; };
  ST.toneRaise = raiseOf;
  ST.hook('ev', (e) => { const t = ST.T.tone; if (!t) return; const r = raiseOf(e); if (r) for (const k in r) t[k] = Math.min(100, Math.round((t[k] + r[k]) * 10) / 10); });
  ST.hook('day', (C) => { if (C.day % 7) return; const t = ST.T.tone; if (!t) return; t.g = fade(t.g); t.f = fade(t.f); t.p = fade(t.p); t.a = fade(t.a); });
  // A grieving town needs its people more: everyone's need for company runs down a little faster.
  ST.hook('week', (p) => { const t = ST.T.tone; if (t && t.g > 40) p.n[2] = Math.max(0, p.n[2] - 1.5); });
  const fade = (v) => { const n = Math.round(v * 9) / 10; return n < 0.5 ? 0 : n; };
  // What the mood does: fewer babies and new shops in fear, more engagements and babies in pride. 1 when the town is calm.
  ST.toneX = (k) => { const t = ST.T.tone; if (!t) return 1; return k === 'birth' ? (1 - t.f / 250) * (1 + t.p / 300) : k === 'open' ? 1 - t.f / 200 : k === 'engage' ? 1 + t.p / 300 : 1; };
  // An angry town takes it out on whoever sits on the council (X.voteScore) and shouts at the meeting (sim3.js).
  const vote0 = X.voteScore;
  X.voteScore = (v, c, race) => { const T = ST.T, a = T.tone ? T.tone.a : 0; return vote0(v, c, race) - (a > 0 && T.council.seats.indexOf(c.id) >= 0 ? a / 10 : 0); };
  ST.angryHall = (e, is) => {
    const T = ST.T, a = T.tone ? T.tone.a : 0; if (!(a > 5) || !ch(a / 60)) return;
    const forIt = [], against = []; T.live.forEach((id) => { const p = P(id); if (ageAt(p, ST.C.day) < 21 || p.out) return; const s = ST.stance(p, is.k); if (s > 25) forIt.push(p); else if (s < -25) against.push(p); });
    const p = X.ranked(forIt, (q) => q.t[TR.temper], 20)[0], q = X.ranked(against, (o) => o.t[TR.temper], 20)[0]; if (!p || !q || p === q) return;
    ev('argue', [p.id, q.id], { m: 1, h: 20, p: T.ei[e].p, c: [e], x: { t: D.ISSUES[is.k] || 'the vote' } }); ST.bump(p, q, -8, -4);
  };
  // Eight to twelve months after a title: more babies than the same weeks a year before (a fifth more, at least two,
  // grown-up mothers only): a line in the paper. (The plan's nine weeks, in a town with five births a year, never saw one.)
  const TB = [240, 380];
  ST.hook('ev', (e) => { if (e.k === 'title' || e.k === 'gtitle') ST.todo(e.d + TB[1], 'titlebabies', { ev: X.hold(e.i), d0: e.d }); });
  ST.TODO.titlebabies = (t) => {
    const T = ST.T, a = t.d0 + TB[0], b = t.d0 + TB[1]; let n = 0, o = 0; if (!T.ei[t.ev]) return;
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; const mo = T.P[p.tm >= 0 ? p.tm : p.pa[0]]; if (!p.nat || p.off || !mo || (p.b - mo.b) / 365.25 < 19) continue; if (p.b >= a && p.b < b) n++; else if (p.b >= a - 365 && p.b < b - 365) o++; }
    if (n >= 2 && n >= o * 1.2) ev('titlebabies', [], { m: 2, h: 8, c: [t.ev], x: { n: n, o: o, wk: 1 }, f: 1 });
  };

  // ======================= Friday night lights (R59) =======================
  // T.team[y] gets a real season on August 15: sched, eight lines [opponent, home 1 or 0, the Friday, us, them, event]
  // (the last three once played), Milford always last, home and away in turn; rost, [position, id, 1 when hurt]. Only this
  // season's and last season's are kept. T.recs { opponent: [won, lost] } for good (Milford's own record is T.N.rec).
  const HIGH = 14.4, hurtOut = (p) => !!(p.jail || p.ill || p.out || p.preg || X.hasCond(p, 'knees') || X.hasCond(p, 'arm'));
  const boysOf = (C) => C.students.map(P).filter((p) => p.sex === 'm' && ageAt(p, C.day) >= HIGH);
  // The Fridays of a fall from a day on: from September 4 to the end of October. A fall of nine has one with no game.
  ST.gameDays = (y, from) => { const a = [], e = ST.dnum(y, 9, 31); for (let d = ST.dnum(y, 8, 4); d <= e; d++) if (ST.ymd(d).dow === 5) a.push(d); if (a.length > 8) a.splice(3, a.length - 8); return a.filter((d) => d >= from); };
  // The season is made (August 15, or the first Friday for a save from before it). Rolls: the order of the opponents, who
  // makes the team.
  ST.season = (T, C) => {
    const y = C.y, sch = ST.firstLot('school'), boys = boysOf(C); if (T.flags.schoolClosed || !sch || !boys.length || (T.team[y] && T.team[y].sched)) return;
    const s = T.team[y] = T.team[y] || { w: 0, l: 0, g: 0 }, mil = T.N ? T.N.name : D.RIVALS[0];
    if (boys.length < 11 && !s.co) {
      s.co = ST.kset(T, 'coop').coop = T.coop || ST.pick(D.RIVALS.slice(1)); let lg = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 500; i--) if (T.E[i].k === 'graduated') { lg = T.E[i].i; break; }
      ev('moment', [], { m: 1, p: sch.i, h: 16, x: { t: 'Only ' + boys.length + (boys.length === 1 ? ' boy' : ' boys') + ' came out for football, so the school is playing as one team with ' + s.co + ' this fall.', c: 'school' }, c: [lg] });
    }
    const days = ST.gameDays(y, C.day), opp = X.ranked(D.RIVALS.slice(1).filter((n) => n !== T.coop), () => 0, 100).slice(0, Math.max(0, days.length - 1)).concat([mil]);
    s.sched = days.map((d, i) => [opp[i], (i + y) % 2, d]);
    // Who makes it: nerve, a hot head and years for the line, wits for the quarterback; from 2000 a girl may win the kicking.
    const fit = boys.filter((p) => !hurtOut(p)), yrs = (p) => (ageAt(p, C.day) - 14) * 9, left = fit.slice(), r = s.rost = [];
    const take = (pos, arr, sc) => { const p = X.ranked(arr, sc, 15)[0]; if (!p) return; r.push([pos, p.id, 0]); const i = left.indexOf(p); if (i >= 0) left.splice(i, 1); };
    take('QB', left, (p) => p.t[TR.wit] * 0.6 + p.t[TR.nerve] * 0.4 + yrs(p));
    take('RB', left, (p) => p.t[TR.nerve] * 0.6 + p.t[TR.amb] * 0.4 + yrs(p));
    take('WR', left, (p) => p.t[TR.amb] * 0.5 + p.t[TR.soc] * 0.4 + yrs(p));
    take('K', left.concat(y >= 2000 ? C.students.map(P).filter((p) => p.sex === 'f' && ageAt(p, C.day) >= HIGH && p.t[TR.nerve] > 60 && !hurtOut(p)) : []), (p) => p.t[TR.nerve]);
    for (let n = 0; n < 6; n++) take('L', left, (p) => p.t[TR.nerve] * 0.5 + p.t[TR.temper] * 0.4 + yrs(p));
    // A senior who did not make it: his people hold it against the coach.
    const co = sch.biz.staff.map(P).find((p) => p.job.role === 'coach');
    if (co) left.forEach((p) => { if (ageAt(p, C.day) >= 17) p.pa.forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q !== co) ST.bump1(q, co, -5, 0); }); });
    for (const k in T.team) if (+k < y - 1) { const o = T.team[k]; if (o.sched) { delete o.sched; delete o.rost; } }
    ST.K(T).wd = null;
  };
  ST.gameLine = (T, day) => { const s = T.team[ST.year(day)]; if (!s || !s.sched) return null; for (let i = 0; i < s.sched.length; i++) if (s.sched[i][2] === day) return s.sched[i]; return null; };
  // The game people go to on a day (whereIs reads it through the day's lookups): the Friday's line, or on the Saturday
  // the one the weather put off; null when there is none.
  ST.gameOn = (T, day, dow, wx) => {
    if ((dow !== 5 && dow !== 6) || T.flags.schoolClosed) return null;
    if (dow === 6 ? !wx.sat : wx.gbad) return null;
    return ST.gameLine(T, dow === 6 ? day - 1 : day);
  };
  // The best of the ones who can play: a good quarterback is worth a few points (up to four either way).
  ST.qbPts = (s) => { const x = (s.rost || []).find((r) => r[0] === 'QB' && !r[2] && !ST.laidUp(P(r[1]))); if (!x) return 0; const p = P(x[1]); return ((p.t[TR.wit] + p.t[TR.nerve]) / 2 - 50) / 10; };
  // How good a year it is, 0 to 26: good years and bad ones come in runs (three quarters of last year’s luck stays).
  ST.teamLuck = (x) => { const o = ST.T.team[ST.C.y - 1], v = o && o.luck != null ? o.luck : 13; return clamp(13 + (v - 13) * 0.75 + (x - 0.5) * 20, 0, 26); };
  ST.gameStar = (s, C) => { const a = (s.rost || []).filter((r) => r[0] !== 'L' && !r[2] && here(P(r[1])) && !ST.laidUp(P(r[1]))); return a.length ? a[Math.floor(ST.hashK(ST.T.seed, C.day, 'star') * a.length)] : null; };
  // After each game (sim3.js game()): the score in the schedule, the record against them, and one roll for a hurt knee.
  ST.played = (s, line, ge, us, them) => {
    const T = ST.T, C = ST.C, opp = line[0], win = us > them; line[3] = us; line[4] = them; line[5] = ge;
    if (!T.N || opp !== T.N.name) { const r = T.recs[opp] || (T.recs[opp] = [0, 0]); r[win ? 0 : 1]++; }
    if (win && (!s.best || us - them > s.best[1])) { s.best = [ge, us - them]; const e = T.ei[ge]; if (e.m === 1 && !e.keep) e.keep = ST.dnum(C.y, 10, 20); }
    if (!s.rost || !ch(0.022)) return;
    const on = s.rost.filter((r) => !r[2] && r[0] !== 'K' && here(P(r[1])) && !hurtOut(P(r[1])) && !ST.laidUp(P(r[1]))); if (!on.length) return;
    const r = on[ri(on.length)], p = P(r[1]), e = ev('injured', [p.id], { m: 3, h: Math.min(22, T.ei[ge].h), p: T.ei[ge].p, c: [ge], x: { opp: opp, home: line[1] }, f: -2 });
    r[2] = 1; p.hc = p.hc || []; p.hc.push(['knees', C.day, 0, e]); ST.injure(p, 'knee', e); ST.mem(p, e, -2); p.md = clamp((p.md || 0) - 12, -100, 100);
    const next = boysOf(C).filter((q) => q !== p && !hurtOut(q) && !s.rost.some((x) => x[1] === q.id))[0]; if (next) s.rost.push([r[0], next.id, 0]);
  };
  // The season is over (sim3.js seasonEnd()): a college writes to a senior who played on a good team and kept his grades
  // up; three losing falls in a row can cost the coach his job.
  ST.seasonOver = (s, e) => {
    const T = ST.T, C = ST.C, sch = ST.firstLot('school'), se = T.ei[e]; if (se.m === 1 && !se.keep) se.keep = C.day + 900;
    if (s.w >= 5 && s.rost && s.best && T.ei[s.best[0]]) {
      let n = 0; const seen = {};
      s.rost.forEach((r) => { const p = P(r[1]); if (n > 1 || r[2] || seen[p.id] || !here(p) || p.st !== 'student' || p.preg || ageAt(p, C.day) < 16.95 || !(p.gp > 2.4)) return; seen[p.id] = 1; if (!ch(r[0] === 'QB' ? 0.32 : 0.16)) return; n++; const o = ev('offer', [p.id], { m: 3, h: 16, p: sch.i, c: [s.best[0]], x: { po: r[0] }, f: 3 }); p.why.offer = o; ST.mem(p, o, 2); });
    }
    const co = sch && sch.biz.staff.map(P).find((p) => p.job.role === 'coach'), ls = [0, 1, 2].map((n) => T.team[C.y - n]);
    s.sev = e; delete s.best;
    if (co && ls.every((x) => x && x.g && x.l > x.w) && co.job.since < ST.dnum(C.y - 2, 8, 1) && !(ls[1].cf || ls[2].cf) && ch(0.5)) {
      s.cf = 1; const x = ev('coachfired', [co.id], { m: 3, h: 15, p: sch.i, c: ls.map((o) => o.sev), x: { yrs: Math.round((C.day - co.job.since) / 365) }, f: -2 });
      ST.lose(co, 'fired', [x], 1); T.need[sch.i] = 'coach'; ST.placesChanged();
    }
  };
  ST.hook('day', (C) => { if ((C.m === 7 && C.d === 15) || ((C.m === 8 || (C.m === 9 && C.d < 24)) && C.dow === 1)) { const s = ST.T.team[C.y]; if (!s || (!s.sched && !s.done)) ST.season(ST.T, C); } });

  // ======================= Fair week (R60) =======================
  // p.fp { k, d, ev }: what a child is bringing to the fair, begun on a day of their own in January. T.fy[y], for good:
  // { pie, champ, ck, queen, ribbons: [[id, k]] } (-1 for nobody). The pie contest stays in calendar() (sim3.js).
  const LIVE = { steer: [900, 10], hog: [320, 5], sheep: [260, 4] }, RIB = { quilt: 'quilt', garden: 'garden', wood: 'wood', bake: 'bake' };
  ST.fairSat = (y) => { let d = ST.dnum(y, 7, 8); while (ST.ymd(d).dow !== 6) d++; return d; };
  ST.fairBook = (T, y) => T.fy[y] || (T.fy[y] = { pie: -1, champ: -1, ck: '', queen: -1, ribbons: [] });
  const farmHome = (T, p) => { const h = HH(p); return !!h && ((h.pl >= 0 && T.L[h.pl].k === 'farm') || h.m.some((id) => { const q = P(id); return q.job && (T.L[q.job.pl].k === 'farm' || T.L[q.job.pl].k === 'feed'); })); };
  const kidOk = (p, day) => { const a = ageAt(p, day); return a >= 9 && a < 17.6 && here(p) && p.hh >= 0 && !p.jail && !p.ill && !p.preg; };
  const begin = (p, k) => { const T = ST.T, C = ST.C, e = ev('project', [p.id], { m: 1, h: 16, p: HH(p).pl >= 0 ? HH(p).pl : undefined, c: [p.bEv], x: { k: k } }); T.ei[e].keep = ST.dnum(C.y, 7, 20); p.fp = { k: k, d: C.day, ev: e, pl: LIVE[k] ? barnFor(T, p) : -1 }; };
  // Whose barn a child's animal is kept in (S21-C, D57): the family's own farm, the one a parent works at, the first farm there is, or home.
  const barnFor = (T, p) => { const h = HH(p); if (h.pl >= 0 && T.L[h.pl].k === 'farm') return h.pl; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q.job && T.L[q.job.pl].k === 'farm') return q.job.pl; } let b = -1; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'farm' && l.biz && !l.biz.closed && !l.corp && (b < 0 || (l.biz.hd && !T.L[b].biz.hd))) b = l.i; } return b >= 0 ? b : h.pl; };
  // The past keeps only its last ten fairs in full (as with college turn-downs, S3-B); the winners stay in T.fy.
  const oldFair = () => ST.coarse && ST.C.day < ST.T.start - 3653;
  const animal = (p) => ST.pick(ageAt(p, ST.C.day) < 12 ? ['sheep', 'hog', 'sheep'] : ['steer', 'steer', 'hog', 'sheep']);
  const project = (C) => {
    const T = ST.T;
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (p.fp && C.day - p.fp.d > 300) p.fp = null; /* (S10-A: someone back in town with last year's animal) */ if (C.day - p.b < 3287 || C.day - p.b > 6430 || Math.floor(ST.hashK(T.seed, p.id, C.y, 'fp') * 26) + 3 !== C.d || !kidOk(p, C.day)) continue;
      if (farmHome(T, p)) { if (ch(0.55)) begin(p, animal(p)); continue; }
      const hb = p.hb || {}, k = hb.quilt > 15 ? 'quilt' : hb.garden > 15 ? 'garden' : ''; if (k && ch(0.4)) begin(p, k);
    }
    // Somebody always has one: with no animal by the end of January, the 4-H club puts one at a farm for a child in town.
    if (C.d === 30 && !T.live.some((id) => P(id).fp && LIVE[P(id).fp.k])) {
      const c = T.live.map(P).filter((p) => kidOk(p, C.day) && !p.fp); if (c.length) begin(X.ranked(c, (p) => (farmHome(T, p) ? 40 : 0) + p.t[TR.kind] / 2 + p.t[TR.amb] / 2, 30)[0], ST.pick(['sheep', 'hog', 'steer']));
    }
  };
  const parentOf = (p) => { const a = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((q) => q && here(q)); return a.find((q) => q.hh === p.hh) || a[0] || (HH(p) ? HH(p).m.map(P).find((q) => ageAt(q, ST.C.day) >= 18) : null) || null; };
  const fairPl = () => { const l = ST.firstLot('park'); return l ? l.i : undefined; };
  // Thursday: the judging. The best of the animals is grand champion (skill and luck); a quilt or a garden when there is none.
  const judging = (C) => {
    const T = ST.T, b = ST.fairBook(T, C.y), kids = T.live.map(P).filter((p) => p.fp && T.ei[p.fp.ev] && kidOk(p, C.day));
    const past = (p, y) => { let v = 0; for (let n = 1; n <= y; n++) { const o = T.fy[C.y - n]; if (o && o.champ === p.id) v += n === 1 ? 45 : 25; } return v; }; // (last year's champion seldom wins again)
    const sc = (p) => -past(p, 6) + (LIVE[p.fp.k] ? p.t[TR.kind] * 0.4 + p.t[TR.amb] * 0.5 + (farmHome(T, p) ? 12 : 0) + (p.fp.k === 'steer' ? 6 : 0) : (p.hb && p.hb[p.fp.k]) || 0) + ageAt(p, C.day);
    const an = kids.filter((p) => LIVE[p.fp.k]), rk = X.ranked(an.length ? an : kids, sc, 50), w = rk[0];
    X.ranked(kids.filter((p) => p !== w), sc, 40).slice(0, 2).forEach((p) => b.ribbons.push([p.id, p.fp.k]));
    ['quilt', 'garden', 'wood', 'bake'].forEach((k) => {
      let best = null, bv = 25; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (!p.hb || !(p.hb[k] > 15) || ageAt(p, C.day) < 18 || p.jail || p.ill) continue; let v = p.hb[k] + ST.rnd() * 30; if (k === 'garden') { const g = ST.tomatoes(T, p, C.y); if (g === null) continue; v += g; } if (v > bv) { bv = v; best = p; } } // (vegetables: only from a garden that was planted this year, S21-B, D94)
      if (best) { b.ribbons.push([best.id, k]); best.rep = clamp(best.rep + 1, -100, 100); if (k === 'garden') ST.tomatoRival(T, C, best); }
    });
    if (!w) return;
    const e = ev('champion', [w.id], { m: oldFair() ? 1 : 3, h: 11, p: fairPl(), c: [w.fp.ev], x: { k: w.fp.k }, f: 3 });
    b.champ = w.id; b.ck = w.fp.k; w.why.champion = e; w.rep = clamp(w.rep + 3, -100, 100); ST.mem(w, e, 2);
    const q = parentOf(w); if (q) ST.mem(q, e, 1);
  };
  // Friday: the auction. A shop owner bids for the family: out of friendship, a favor owed, or a good name; the price comes
  // out of the shop's till, and the child's family will not forget it.
  const auction = (C) => {
    const T = ST.T, b = T.fy[C.y], w = b && b.champ >= 0 ? P(b.champ) : null, ce = w && w.why.champion; if (!w || !LIVE[b.ck] || !here(w) || !HH(w) || !T.ei[ce] || T.ei[ce].d < C.day - 5) return;
    const par = parentOf(w), own = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.own >= 0 && l.k !== 'mill' && l.biz.cash > 2500 && here(P(l.own)) && P(l.own) !== par && P(l.own).hh !== w.hh);
    if (!own.length || !par) return;
    const why = (l) => { const o = P(l.own); return [X.owes(o, par) * 25, Math.max(0, ST.aff(o, par)), Math.max(0, w.rep + par.rep) / 4]; };
    const l = X.ranked(own, (x) => why(x)[0] + why(x)[1] + why(x)[2] + x.biz.cash / 2000, 25)[0], o = P(l.own), y = why(l), base = LIVE[b.ck], amt = base[0] + ri(8) * base[1] * 10;
    ST.mv('b', l, 'h', HH(w), amt, 'auction'); X.dbAdd(l, 'o', amt);
    const e = ev('auction', [w.id, o.id], { m: oldFair() ? 1 : 2, h: 14, p: fairPl(), c: [ce], x: { amt: amt, k: b.ck, by: y[0] > y[1] ? 'owes' : y[1] > 20 ? 'friend' : 'name', biz: l.i, par: par.id }, f: 2 });
    o.rep = clamp(o.rep + 5, -100, 100); X.owe(o, par, e); ST.bump1(par, o, 8, 5);
  };
  // The other animals go to the sale barn man the same afternoon, by the pound: into the child's own savings at the bank (kept with the
  // family's), and nobody who walked one every evening since June forgets the walk back with only the halter (S21-C, D57).
  const SELLS = { steer: 700, hog: 130, sheep: 90 }, SOLD = { steer: ['{0} led the steer into the ring on Friday and came back with the halter.', '{0} sold the steer at the fair and cried in the truck, and nobody in the truck mentioned it.'], hog: ['{0} sold the hog at the fair and would not eat bacon for a month.', '{0} sold the hog and asked the man where it was going. He told the truth.'], sheep: ['{0} sold the lamb at the fair and kept its ribbon and its bell.', '{0} handed over the lamb and walked around behind the barn for a while.'] };
  const sellRest = (C) => {
    const T = ST.T, b = T.fy[C.y], ch0 = b ? b.champ : -1; for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (p.fp && ST.year(p.fp.d) !== C.y) p.fp = null; /* (one never finished, by somebody who was away that August) */ if (!p.fp || !LIVE[p.fp.k] || p.id === ch0 || !HH(p) || !here(p)) continue; ST.mv('in', null, 'h', HH(p), SELLS[p.fp.k], 'fairsale'); if (C.far) continue;
      const e = ev('moment', [p.id], { m: 1, h: 15, p: fairPl(), c: [T.ei[p.fp.ev] ? p.fp.ev : p.bEv], x: { t: SOLD[p.fp.k][ri(2)], c: 'family', fs: p.fp.k }, f: -1 }); ST.mem(p, e, -1); ST.keepTo(e, C.day + 3650); /* (ten years, while they are young) */
    }
  };
  // Friday night: the queen, a girl going into her last year or just out of school, whoever the town likes best.
  const queen = (C) => {
    const T = ST.T, was = {}; for (const y in T.fy) if (T.fy[y].queen >= 0) was[T.fy[y].queen] = 1; // (nobody is queen twice)
    const g = T.live.map(P).filter((p) => p.sex === 'f' && !was[p.id] && ageAt(p, C.day) >= 16.5 && ageAt(p, C.day) < 19 && !p.preg && !p.ill && !p.jail && p.sp < 0); if (!g.length) return;
    const p = X.ranked(g, (q) => q.t[TR.soc] + q.rep / 3, 25)[0]; ev('fairqueen', [p.id], { m: oldFair() ? 1 : 2, h: 20, p: fairPl(), c: [p.bEv], x: {}, f: 2 }); ST.fairBook(T, C.y).queen = p.id; p.rep = clamp(p.rep + 2, -100, 100);
  };
  // Saturday night: the derby. A family whose truck is about done may send it out in style; the truck never drives again.
  const derby = (C) => {
    const T = ST.T, c = T.H.filter((h) => !h.gone && h.truck && ST.veh(h).c < 25 && h.sav > 2500 && !h.m.some((id) => P(id).st === 'commute')).map((h) => [h, h.m.map(P).filter((p) => here(p) && !p.out && !p.ill && !p.jail && !p.preg && ageAt(p, C.day) >= 18 && ageAt(p, C.day) < 62 && p.t[TR.nerve] + p.t[TR.temper] > 85)[0]]).filter((x) => x[1] && ch(0.6)).slice(0, 5);
    if (!c.length) return;
    const w = X.ranked(c, (x) => x[1].t[TR.nerve] / 2 + ((x[1].hb && x[1].hb.engine) || 0) / 2, 60)[0], win = c.length > 1 || ch(0.35), t = ST.veh(w[0]);
    ev('derby', [w[1].id].concat(c.filter((x) => x !== w).map((x) => x[1].id)), { m: 1, h: 20, p: fairPl(), x: Object.assign({ n: c.length, win: win ? 1 : 0 }, ST.vehX(t)), f: 1 });
    c.forEach((x) => { ST.veh(x[0]).at = ['d', C.day]; ST.kset(x[0], 'truck').truck = null; }); if (win) { ST.mv('in', null, 'h', w[0], 150, 'derby'); w[1].rep = clamp(w[1].rep + 1, -100, 100); }
  };
  ST.hook('day', (C) => {
    if (C.m === 0) { if (C.d > 2) project(C); return; }
    if (C.m !== 7 || C.d < 6 || C.d > 16) return;
    const s = ST.fairSat(C.y);
    if (C.day === s - 2) judging(C); else if (C.day === s - 1) { auction(C); sellRest(C); queen(C); } else if (C.day === s) derby(C);
    else if (C.day === s + 2) { const T = ST.T; for (let i = 0; i < T.live.length; i++) if (T.P[T.live[i]].fp) T.P[T.live[i]].fp = null; }
  });
  ST.hook('ev', (e) => { if (e.k === 'fair' && ST.T.fy) ST.fairBook(ST.T, ST.C.y).pie = e.w[0]; });

  // ======================= Summer jobs (R62) =======================
  // hiring() (sim3.js) on June 8: students of 15 to 17 help out at a shop or a farm until August 20, through the seasonal
  // helper (X.sj, sim8.js): p.sj { pl, until, k: 'summer', ev }. Paid on June 22, July 22 and the last day.
  const SUMK = { grocery: 1, diner: 1, hardware: 1, feed: 1, farm: 2, bakery: 1, pizza: 1, cafe: 1, alley: 1, thrift: 1, florist: 1, pharmacy: 1, dollar: 1, garage: 1, motel: 1, salon: 1, groomer: 1, vet: 1 };
  ST.SUMK = SUMK;
  const bday16 = (T, p, day) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 700; i--) { const e = T.E[i]; if (e.k === 'bday' && e.w[0] === p.id && e.x && e.x.n === 16) return e.i; } return -1; };
  ST.summer = (T, C) => {
    if (T.flags.schoolClosed && C.students.length < 3) return;
    T.live.forEach((id) => { const p = P(id); if (p.sj && p.sj.until < C.day - 30) X.sjEnd(p); }); // (an older town: one who left with the job and came back with it)
    const kids = C.students.map(P).filter((p) => { const a = ageAt(p, C.day); return a >= 15 && a < 18 && !p.sj && !p.job && !p.jail && !p.ill && !p.preg && !p.out && HH(p) && ch(0.35 + p.t[TR.amb] / 200); }); if (!kids.length) return;
    const until = ST.dnum(C.y, 7, 20), at = [];
    T.L.forEach((l) => { const b = l.biz; if (!SUMK[l.k] || !b || b.pub || b.closed || !(b.cash > 1500) || l.own < 0) return; const need = b.cap - b.staff.length; if (need > 0 || l.k === 'farm' || ch(0.35)) for (let n = 0; n < SUMK[l.k]; n++) at.push(l); });
    if (T.flags.pool && T.bud && T.bud.cash > 20000) { const pk = ST.firstLot('park'); if (pk) at.push(pk); } // a lifeguard, on the town
    X.ranked(at, () => 0, 100).forEach((l) => {
      if (!kids.length) return;
      const own = l.own >= 0 ? P(l.own) : null, p = X.ranked(kids, (q) => (own ? ST.aff(own, q) / 3 + (own.hh === q.hh ? 45 : 0) + (ST.kin(own, q) ? 15 : 0) : 0) + q.t[TR.amb] / 3 + q.rep / 4, 30)[0];
      kids.splice(kids.indexOf(p), 1); X.sj(p, l, until, 'summer'); p.sj.ev = -1;
      if (p.ch && !p.ch.sj) p.ch.sj = [l.k === 'park' ? 'the town pool' : l.n, C.y]; // the first one, for good (Shaped by, at 18: X.grown)
      if (ST.coarse && p.t[TR.amb] >= 45) return; // (in the past only the ones who may be let go are written down, and forgotten again when they aren't)
      const e = ev('summerjob', [p.id], { m: 1, h: 9, p: l.i, c: [bday16(T, p, C.day)], x: { k: l.k === 'park' ? 'pool' : l.k }, f: 1 }); T.ei[e].keep = until + 30; p.sj.ev = e;
    });
  };
  const summerOf = (T) => T.live.map(P).filter((p) => p.sj && p.sj.k === 'summer');
  // How many are helping at a shop: it sells a little more with them there (businesses(), sim3.js).
  ST.summerAt = (pl) => { const C = ST.C; if (C.m < 5 || C.m > 7) return 0; let n = 0; for (let i = 0; i < C.students.length; i++) { const p = P(C.students[i]); if (p.sj && p.sj.k === 'summer' && p.sj.pl === pl) n++; } return n; };
  const payday = (T, C, part) => {
    const last = C.m === 7, wk = Math.floor(ST.hashK(T.seed, C.y, 'sumw') * 10); let told = 0; // (wk + told: two told on one day never read the same)
    summerOf(T).forEach((p) => {
      const l = T.L[p.sj.pl], h = HH(p), pool = l.k === 'park'; if (!h || (!pool && (!l.biz || l.biz.closed))) { X.sjEnd(p); return; }
      const amt = Math.round(D.WAGE['summer help'] * part); if (pool) ST.mv('t', null, 'h', h, amt, 'summerpay'); else { ST.mv('b', l, 'h', h, amt, 'summerpay'); X.dbAdd(l, 'o', amt, 'w', amt); }
      const own = l.own >= 0 ? P(l.own) : null, sev = p.sj.ev;
      if (!last && !ST.coarse && C.m === 5 && told < 2 && T.ei[sev] && !p.why.firstcheck) { told++; p.why.firstcheck = X.hold(ev('firstcheck', [p.id], { m: 1, h: 17, p: l.i, c: [sev], x: { amt: amt, w: wk + told }, f: 2 })); }
      if (!last) return;
      if (own && here(own)) {
        ST.bump(own, p, 5, 6);
        // The one who never missed a day: the owner says the place could be theirs someday, and they are slower to leave.
        if (own.hh !== p.hh && ageAt(own, C.day) > 45 && p.t[TR.amb] + p.t[TR.honest] > 115 && ST.aff(own, p) > 8 && !own.kids.some((id) => here(P(id)) && ageAt(P(id), C.day) > 15) && !T.W.some((w) => w.k === 'job' && !w.st && (w.b === p.id || w.x.pl === l.i)) && ch(0.35)) X.promise('job', own, p, T.ei[sev] ? X.hold(sev) : -1, C.day + 99999, { pl: l.i, name: l.n });
      }
      if (!ST.coarse && told < 2 && T.ei[sev]) { told++; ev('summerend', [p.id], { m: 1, h: 17, p: l.i, c: [sev], x: { k: pool ? 'pool' : l.k, w: wk + told }, f: 1 }); }
      X.sjEnd(p);
    });
  };
  // One roll each, in the middle of July, for someone who does not much care to be there.
  const slack = (T, C) => summerOf(T).forEach((p) => {
    if (!ch(0.01 + Math.max(0, 50 - p.t[TR.amb]) / 450)) return; const own = T.L[p.sj.pl].own, sev = p.sj.ev; p.rep = clamp(p.rep - 3, -100, 100); if (T.ei[sev]) { const e = ev('firedsummer', [p.id].concat(own >= 0 && own !== p.id ? [own] : []), { m: 2, h: 10, p: p.sj.pl, c: [sev], x: {}, f: -1 }); if (own >= 0 && p.pa.indexOf(own) < 0) { p.why['grudge' + own] = e; ST.bump1(p, P(own), -12, -6); } } X.sjEnd(p); // (own family too: a father can fire a son)
  });
  ST.hook('day', (C) => { if (C.m < 5 || C.m > 7) return; const T = ST.T; if ((C.m === 5 || C.m === 6) && C.d === 22) payday(T, C, C.m === 5 ? 0.5 : 1); else if (C.m === 6 && C.d === 14) slack(T, C); else if (C.m === 7 && C.d === 20) payday(T, C, 0.95); });
  // Someone promised a shop is slower to leave town after graduation (sim3.js graduation()).
  ST.promisedShop = (p) => ST.T.W.some((w) => w.k === 'job' && !w.st && w.b === p.id && here(P(w.a)));

  // ======================= The town's birthdays and the time capsule (R65) =======================
  // On Founders Day (April 1) of the 25th, 40th, 50th, 65th and 75th year: a jubilee. At the 40th the town buries a time
  // capsule under the flagpole, opened 25 years on, and buries another that day. T.cap [{ ev, open, y, items: [[who, kind,
  // text]], done }], each text written on the day from who they are, by a hash.
  const JUB = { 25: 1, 40: 1, 50: 1, 65: 1, 75: 1, 100: 1 };
  const cpick = (T, p, k, arr) => arr[Math.floor(ST.hashK(T.seed, p.id, ST.C.y, 'cap' + k) * arr.length)];
  const capItems = (T, C, y) => {
    const out = [], L = T.live.map(P).filter((p) => !p.jail && !p.out && !p.fell), used = {};
    const put = (p, k, t) => { if (p && !used[p.id]) { used[p.id] = 1; out.push([p.id, k, t]); } };
    const mayor = T.council.mayor >= 0 && here(P(T.council.mayor)) ? P(T.council.mayor) : null;
    if (mayor) { const t = mayor.t; put(mayor, 'letter', cpick(T, mayor, 'l', (t[TR.amb] > 60 ? ['I promised this town a new school roof. If it still leaks, I am sorry, and it is your turn.', 'By ' + y + ' there should be a hospital here. If there is, somebody name a hallway after my mother.', 'To whoever is mayor in ' + y + ': I hope the town is twice this size and you still know everybody’s name.', 'We wanted the new road, the pool and the second stoplight. Tell me we got one of them.'] : t[TR.trad] > 60 ? ['We said the pledge, sang two hymns and buried this box. I hope you still do at least one of those.', 'My grandfather would not know this town, and I barely do. Be patient with yours.', 'To the people of ' + y + ': keep the church bells, keep the fair, and do not let anyone pave the park.', 'I hope Main Street still looks like it does this morning. If it doesn’t, I hope you fought for it.'] : ['If the clock on the hall is right when you read this, you are doing better than we did.', 'There are people in this town who are not speaking to each other. By ' + y + ' I hope they have forgotten why.', 'To whoever opens this: we argued about the potholes this week. I expect you did too.', 'We did the best we could with what we had. Go easy on us.']).concat(T.flags.millClosed ? ['The mill is gone and we are still here. Remember that when your own bad year comes.', 'People said this town would dry up when the mill closed. If you are reading this, they were wrong.'] : ['The mill whistle blew at seven this morning. I hope you can still hear it.', 'Everybody here smells a little like the mill. You stop noticing. I hope you still don’t notice.']))); }
    const ml = T.L[T.millId]; if (ml && ml.biz && !ml.biz.closed) { const h = ml.biz.staff.map(P).filter((p) => p.job.role !== 'owner' && !used[p.id]).sort((a, b) => a.job.since - b.job.since || a.id - b.id)[0]; if (h) put(h, 'stub', 'A pay stub from the mill: ' + ST.cash(Math.round(ST.wage(h) / 2), C.day) + ' for two weeks. On the back: “' + cpick(T, h, 's', h.t[TR.amb] > 55 ? ['Ask them who fixed the number two machine. It was me.', 'This was supposed to be for one summer.', 'Hope somebody after me got a raise.', 'I plan on running this place by the time you read this.'] : h.t[TR.kind] > 55 ? ['Spent most of this on shoes for the kids.', 'Be good to the new ones. Somebody was good to me.', 'It fed five of us. That was enough.', 'Best bunch of people I ever worked with.'] : ['I never once was late. Nobody ever said a word about it.', 'Don’t spend it all in one place. There’s only one place.', 'My back hurts. That’s all I have to say.', 'If they still make you punch a clock, I’m sorry.']) + '”'); }
    const s = T.team[C.y - 1], cap = s && s.rost ? s.rost.map((r) => P(r[1])).find((p) => here(p) && !used[p.id]) : null, tb = cap || L.filter((p) => p.st === 'student' && ageAt(p, C.day) >= 15 && !used[p.id]).sort((a, b) => a.b - b.b || a.id - b.id)[0];
    if (tb) put(tb, 'photo', cap ? 'A photo of the football team, ' + s.w + ' and ' + s.l + '. On the back: “' + cpick(T, tb, 'p', s.w > s.l ? ['Remember the Milford game. We always will.', 'Coach cried. He will tell you he didn’t.', 'We beat everybody we were supposed to.', 'Best team this town ever had. Look it up.'] : ['It rained every single Friday.', 'We lost most of them, and I would play every one again.', 'We were better than the record.', 'We never quit. Coach said to write that.']) + '”' : cpick(T, tb, 'p', ['A class picture, everyone squinting into the sun.', 'A class picture, with one face scratched out and drawn back in.', 'A class picture. On the back, everyone’s name, and one in a different ink with a heart.']));
    const kid = L.filter((p) => { const a = ageAt(p, C.day); return a >= 8.5 && a < 11; }).sort((a, b) => Math.abs(ageAt(a, C.day) - 9.5) - Math.abs(ageAt(b, C.day) - 9.5) || a.id - b.id)[0];
    if (kid) put(kid, 'drawing', 'A crayon drawing of ' + cpick(T, kid, 'd', kid.t[TR.wit] > 60 ? ['the town in ' + y + ', with flying cars and the same water tower', 'a rocket landing on the ball field', 'a robot teacher and a very happy class', 'a map of the town with treasure marked under the bank'] : kid.t[TR.kind] > 55 ? ['the whole family holding hands, and the dog', 'the teacher, with a very large heart', 'a grandmother as tall as the house', 'everyone on the street, in a row, waving'] : ['a horse, or maybe a cow', 'the creek, with a fish bigger than the bridge', 'the fire truck, mostly red', 'a dog wearing a hat, for no reason given']) + '.');
    const old = L.filter((p) => p.sex === 'f' && ageAt(p, C.day) > 55 && !used[p.id] && ST.memStage(p) < 2).sort((a, b) => a.b - b.b || a.id - b.id)[0];
    if (old) put(old, 'oldletter', cpick(T, old, 'o', [].concat(old.wid != null ? ['I buried my husband, and I stayed. I would not live anywhere else.', 'I still set out two cups some mornings. You will see. It is all right.'] : old.sp >= 0 ? ['I married a man who hums. Marry one who hums.', 'He proposed at the county fair with mustard on his shirt. I said yes to the shirt too.'] : ['I have lived a long time and I still like the mornings best.', 'I never married, and I was never lonely for long. This town talks too much for that.'], old.t[TR.faith] > 60 ? ['I prayed for you this morning, whoever you are.', 'Sit near the front. You hear better, and they can’t say you weren’t there.'] : ['Nobody ever tells you how fast it goes. So I am telling you.', 'Write things down. I didn’t, and now I am guessing at half of it.'], old.t[TR.kind] > 55 ? ['Take a pie to the new people. It costs you nothing.', 'If somebody’s porch light is off three nights, go and knock.'] : ['Do not trust a man who is rude to a waitress.', 'I was right about the bridge, and I want it written down somewhere.'], ST.fears && ST.fears(old).length ? ['I have been afraid of a good many things. Most of them never came.'] : ['Learn everybody’s name. Then use it.', 'My recipe for noodles is in here somewhere. The secret is more butter.'])));
    return out;
  };
  // Bury one today, to open on a day; cause: the jubilee, or the founding.
  ST.bury = (cause, open) => {
    const T = ST.T, C = ST.C, items = capItems(T, C, ST.year(open)); if (!items.length) return null;
    const hall = ST.firstLot('hall'), e = X.hold(ev('capsule', items.map((x) => x[0]), { m: 3, h: 14, p: hall ? hall.i : undefined, c: [cause], x: { y: C.y, open: ST.year(open) }, f: 1 }));
    T.cap.push({ ev: e, open: open, y: C.y, items: items, done: 0 }); return e;
  };
  const kinHere = (T, p) => { const out = [], add = (id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q !== p && out.indexOf(q) < 0) out.push(q); }; p.kids.forEach((k) => P(k).kids.forEach(add)); p.kids.forEach(add); add(p.sp); if (p.d) p.kids.forEach((k) => add(P(k).sp)); ST.sibs(p).forEach(add); return out; };
  ST.openCap = (c) => {
    const T = ST.T, C = ST.C, w = [], rd = []; let gone = 0;
    c.items.forEach((x) => { const p = P(x[0]); if (here(p)) { w.push(p.id); rd.push(p.id); return; } if (p.d) gone++; const k = kinHere(T, p).filter((q) => ageAt(q, C.day) >= 6 && !q.jail)[0]; rd.push(k ? k.id : -1); if (k && w.indexOf(k.id) < 0) w.push(k.id); });
    const hall = ST.firstLot('hall'), e = ev('capsuleopen', w, { m: 4, h: 14, p: hall ? hall.i : undefined, c: [c.ev], x: { y: c.y, n: gone, of: c.items.length, rd: rd, ci: T.cap.indexOf(c) }, f: 2 });
    c.done = X.hold(e);
    c.items.forEach((x) => { const p = P(x[0]); if (here(p)) ST.mem(p, e, 2); else kinHere(T, p).slice(0, 6).forEach((q) => { ST.mem(q, e, p.d ? 1 : 2); q.n[2] = Math.min(100, q.n[2] + 10); }); });
    return e;
  };
  ST.hook('day', (C) => {
    const T = ST.T; if (!T.cap) return; let last = -1;
    const n = C.y - T.founded, fd = C.m === 3 && C.d === 1;
    if (fd && JUB[n]) { last = ev('jubilee', [], { m: 3, h: 12, p: (ST.firstLot('hall') || { i: undefined }).i, x: { n: n }, f: 2 }); for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; p.n[2] = Math.min(100, p.n[2] + 8); } }
    for (let i = 0; i < T.cap.length; i++) { const c = T.cap[i]; if (!c.done && c.open <= C.day) { const e = ST.openCap(c); ST.bury(last > 0 ? last : e, ST.dnum(C.y + 25, 3, 1)); return; } }
    if (T.cap.length) return;
    if (fd && n === 40) ST.bury(last, ST.dnum(C.y + 25, 3, 1));
    // A town already past its 40th from before this: one is buried now, to open in five years.
    else if (n >= 40 && !ST.coarse && C.dow === 6) ST.bury(T.foundEv != null ? T.foundEv : -1, ST.dnum(C.y + 5, C.m, Math.min(28, C.d)));
  });

  // ======================= Farms are family land (R52) =======================
  // A farm lot keeps the family it is called after (l.fam), the day that family came to the land (l.fs) and its acres
  // (l.ac); the owner's household owes on the land (h.fd), with l.fh the household that owes it, so the debt follows the
  // owner to a new home. Land is worth its acres times ACRE times the years' land prices (WY.land, already in the
  // simulation's 1990 dollars, so the prices curve is not multiplied in again). ACRE is a twelfth of the plan's 1,200:
  // at 1,200 one farm would be worth ten houses of this town and no month's crop could ever pay for it.
  const ACRE = 100;
  const isFarm = (l) => l.k === 'farm', openFarm = (l) => isFarm(l) && !!l.biz && !l.biz.closed;
  ST.landV = (l, day) => { const T = ST.T, y = ST.year(day != null ? day : ST.C ? ST.C.day : T.day); return Math.round((l.ac || 0) * ACRE * ST.WY(y).land * (ST.dryY(T) === y ? 0.85 : 1)); };
  const acres = (T, l) => 80 + Math.floor(ST.hashK(T.seed, l.i, 'ac') * 400);
  // A new hand on the land (ST.openBiz, sim1.js, and a sale to someone who worked it, ST.succeed): its name goes on the mailbox.
  ST.farmName = (l, p) => { const T = ST.T; if (l.sold != null) ST.kdel(l, 'sold'); if (!l.ac) ST.kset(l, 'ac').ac = acres(T, l); if (l.corp) ST.kset(l, 'corp').corp = 0; const o = l.fh >= 0 ? T.H[l.fh] : null; if (o && (!p || o.i !== p.hh)) clear(o); /* (what the last ones owed is settled with the sale) */ if (p && l.fam !== p.ln) { ST.kset(l, 'fam').fam = p.ln; ST.kset(l, 'fs').fs = ST.C.day; } ST.kset(l, 'fh').fh = p ? p.hh : -1; };
  const clear = (h) => { ST.kset(h, 'fd').fd = 0; delete h.why.land; };
  // A farm that shuts: the bank takes what the till holds toward the land, and the rest of the debt with the crop ground.
  ST.farmShut = (l) => { const T = ST.T, h = l.fh >= 0 ? T.H[l.fh] : null; if (h && h.fd > 0) { const c = Math.min(Math.max(0, l.biz.cash), h.fd); if (c > 0) ST.mv('b', l, 'out', null, c, 'landpay'); clear(h); } ST.kset(l, 'fh').fh = -1; letGo(T, l); };
  // The fields it worked for another farm go back to that farm, to be planted by whoever will (S12-S13 prep: they stayed
  // "sold" to a farm that was gone, and nobody could ever plant them again).
  const letGo = (T, l) => { const up = l.sold != null && isFarm(T.L[l.sold] || {}) ? l.sold : -1; T.L.forEach((x) => {
    if (!isFarm(x) || x.sold !== l.i || !x.biz || !x.biz.closed) return;
    if (up >= 0 && up !== x.i) { x.sold = up; return; } // (its own fields went on to another farm: these went with them)
    ST.kdel(x, 'sold'); ST.kset(x, 'ac').ac = acres(T, x); if (l.ac) ST.kset(l, 'ac').ac = Math.max(80, l.ac - x.ac);
  }); };
  // Fields sold on take the ones they had bought along.
  const passOn = ST.farmPass = (l, b) => ST.T.L.forEach((x) => { if (isFarm(x) && x !== b && x.sold === l.i) x.sold = b.i; });
  ST.farmLetGo = (l) => letGo(ST.T, l);
  const debtOf = (T, l) => (l.fh >= 0 && T.H[l.fh] ? T.H[l.fh].fd || 0 : 0);
  ST.farmDebt = (l) => debtOf(ST.T, l);
  const moveDebt = (T, l, h) => { const o = l.fh >= 0 ? T.H[l.fh] : null; if (o && o !== h && o.fd) { ST.kset(h, 'fd').fd = Math.round((h.fd || 0) + o.fd); if (h.why.land == null && o.why.land != null) h.why.land = o.why.land; clear(o); } ST.kset(l, 'fh').fh = h.i; };
  const kc = (T, cs) => cs.filter((x, i) => x != null && x > 0 && T.ei[x] && cs.indexOf(x) === i);
  const recentE = (T, id, yrs) => (id > 0 && T.ei[id] && ST.C.day - T.ei[id].d < yrs * 365.25 ? id : -1);
  // A farm's month (businesses(), sim3.js): the payment on the land out of its cash; in years when land climbs its owner
  // borrows against it for more ground and machines (the bolder, the more); when the price falls the debt stays, and once
  // it is four fifths of what the land is worth the bank comes for it.
  ST.farmMonth = (l, o) => {
    const T = ST.T, C = ST.C, h = o ? HH(o) : null; if (!h) return;
    if (!l.ac) ST.farmName(l, o); if (l.fh !== h.i) moveDebt(T, l, h);
    const y = C.y, up = ST.WY(y).land / ST.WY(y - 1).land, b = l.biz; let V = ST.landV(l);
    if (h.fd > 0) {
      const int = h.fd * 0.006, pay = Math.min(Math.round(h.fd + int), Math.round(h.fd * (up < 0.97 ? 0.006 : 0.012)));
      if (b.cash > 5000 + pay) { ST.mv('b', l, 'out', null, pay, 'landpay'); X.dbAdd(l, 'o', pay, 'l', pay); ST.kset(h, 'fd').fd = Math.max(0, Math.round(h.fd + int - pay)); } else ST.kset(h, 'fd').fd = Math.round(h.fd + int);
      if (!h.fd) delete h.why.land;
    }
    const room = (0.08 + o.t[TR.amb] / 100 * 0.55) * V - (h.fd || 0);
    if (up > 1.035 && ST.dryY(T) !== y && !T.econ.rec && room > V * 0.05 && ch(0.14)) {
      const amt = Math.round(Math.min(room, V * 0.15) / 100) * 100; ST.mv('in', null, 'b', l, amt, 'landloan'); ST.mv('b', l, 'out', null, amt, 'machinery'); X.dbAdd(l, 'o', amt);
      const add = l.ac < 900 ? 10 + ri(4) * 10 : 0; l.ac += add; ST.kset(h, 'fd').fd = Math.round((h.fd || 0) + amt); b.q = clamp(b.q + 2, 10, 98); V = ST.landV(l);
      if (h.why.land == null || !T.ei[h.why.land]) h.why.land = X.hold(ev('landloan', [o.id], { m: 1, p: l.i, c: kc(T, [o.why.biz, b.ev, T.foundEv]).slice(0, 1), x: { ac: add, amt: amt }, f: 0 }));
    }
    // Home to the farm: nobody lives on it, and the owner's family moves out from town.
    if (!l.hh.length && h.pl >= 0 && h.pl !== l.i && !h.tmp && ch(0.2)) { ST.settle(h, l); h.own = 1; }
    // Somebody gets hurt bringing in the crop.
    if ((C.m === 8 || C.m === 9) && !o.ill && !o.jail && ch(0.0035 * (ST.TEST.farmhurt || 1))) farmHurt(T, l, o, C);
    if (h.fd > 2000 && h.fd > 0.8 * V && ch(0.12 * (ST.TEST.farmauction || 1))) farmLost(T, l, o, h, C, V);
  };
  // Where a farm's family goes when the land is gone: a house in town, kin, or away.
  const farmOut = (T, l, o, e) => {
    const h = l.hh.length ? T.H[l.hh[0]] : null; if (!h || h.gone || h.m.indexOf(o.id) < 0) return;
    h.own = 0; const home = ch(0.7) ? ST.vacantHome(o, h.sav) : null;
    if (home) ST.settle(h, home); else ST.leaveHH(h, 'after losing the farm', [e], 3);
  };
  // A company's name on the land (WY.consol: none before 1980): the hands stay, the family's name comes off the mailbox.
  const CORPN = ['Tri-County Farms', 'Midland Grain', 'Heartland Acres', 'Prairie States Farms', 'Golden Row Farms'];
  const corpTake = (T, l, o, e) => {
    const C = ST.C, was = l.fam, since = l.fs, own = l.own >= 0 ? P(l.own) : null, oh = own ? HH(own) : null;
    if (own) { ST.unhire(own); own.st = ageAt(own, C.day) >= 65 ? 'retired' : 'jobless'; if (own.st === 'jobless') { own.jl = C.day; own.why.jobless = e; } else ST.retire(own); }
    const c = l.biz.cash; if (c > 0 && oh) ST.mv('b', l, 'h', oh, c, 'closed'); else if (c) ST.mv('b', l, 'out', null, c, 'closed'); ST.mv('in', null, 'b', l, 9000, 'newshop');
    l.own = -1; ST.kset(l, 'corp').corp = 1; l.was.push(l.n); ST.kset(l, 'fam').fam = ''; ST.kset(l, 'fs').fs = C.day; ST.kset(l, 'fh').fh = -1; l.biz.red = 0; ST.kset(l.biz, 'loan').loan = 0; if (l.biz.cats) ST.kset(l.biz, 'cats').cats = 0;
    const used = T.L.filter((x) => x.corp).map((x) => x.n), free = CORPN.filter((n) => used.indexOf(n) < 0), ns = free.length ? free : CORPN; l.n = ns[Math.floor(ST.hashK(T.seed, l.i, C.y, 'corp') * ns.length)];
    ST.placesChanged();
    if (o && here(o)) ev('moment', [o.id], { m: 1, h: 17, p: l.i, c: [e], x: { t: '{0} unscrewed the family name from the mailbox on the county road.' + (since > 0 ? ' It had been there since ' + ST.year(since) + '.' : ''), c: 'family', mb: was } });
  };
  // A neighbour with money put by buys the fields, and borrows the rest; or null.
  const buyerFor = (T, l) => { let best = null; for (let i = 0; i < T.L.length; i++) { const x = T.L[i]; if (x === l || !openFarm(x) || x.corp || x.own < 0) continue; const h = HH(P(x.own)); if (h && h.sav > 14000 && (h.fd || 0) < 0.4 * ST.landV(x) && (!best || h.sav > HH(P(best.own)).sav)) best = x; } return best; };
  const addLand = (T, b, l, price) => { const h = HH(P(b.own)), put = Math.min(Math.round(h.sav * 0.5), price); moveDebt(T, b, h); ST.kset(h, 'fd').fd = Math.round((h.fd || 0) + price - put); ST.kset(b, 'ac').ac = Math.min(2000, (b.ac || 0) + (l.ac || 0)); ST.kset(l, 'ac').ac = 0; ST.kset(l, 'sold').sold = b.i; passOn(l, b); /* (the acres go with the fields: nothing is counted twice) */ b.biz.cap = Math.min(b.biz.cap + 1, 4); return put; };
  // The bank forecloses ('farmauction': the fair has its own 'auction'). Where the owner has friends enough, now and then
  // they stand in the yard, nobody bids more than a penny, and the farm goes back to its family ('pennyauction').
  const farmLost = (T, l, o, h, C, V) => {
    const m0 = X.bankMgr(), mgr = m0 >= 0 && h.m.indexOf(m0) < 0 ? P(m0) : null;
    const e = X.hold(ev('farmauction', mgr ? [o.id, mgr.id] : [o.id], { m: 3, h: 10, p: l.i, c: kc(T, [h.why.land, recentE(T, ST.dryEv(T), 3), T.econ.rec, h.why.broke, o.why.biz, l.biz.ev, T.foundEv]).slice(0, 3), x: { ac: l.ac, fam: l.fam, fd: h.fd, v: V, y: l.fs > 0 ? ST.year(l.fs) : 0 }, f: -3 }));
    ST.mem(o, e, -3);
    const pals = T.live.map(P).filter((q) => q !== mgr && q.hh !== o.hh && ageAt(q, C.day) >= 21 && ageAt(q, C.day) < 80 && !q.ill && !q.jail && q.t[TR.kind] > 45 && ST.aff(q, o) > 20);
    if (pals.length >= 6 && ch(0.35 * (ST.TEST.penny == null ? 1 : ST.TEST.penny))) {
      const top = X.ranked(pals, (q) => ST.aff(q, o) + q.t[TR.kind] / 2, 20).slice(0, 12);
      const pe = X.hold(ev('pennyauction', [o.id].concat(top.map((q) => q.id)), { m: 4, h: 11, p: l.i, c: [e], x: { n: pals.length, fam: l.fam }, f: 3 }));
      ST.kset(h, 'fd').fd = 0; delete h.why.land;
      top.forEach((q) => { ST.bump(o, q, 25, 20); X.owe(q, o, pe); q.rep = clamp(q.rep + 2, -100, 100); if (mgr) { ST.bump1(q, mgr, -20, -12); if (q.why['grudge' + mgr.id] == null) q.why['grudge' + mgr.id] = e; } });
      if (mgr) { ST.bump1(o, mgr, -40, -30); o.why['grudge' + mgr.id] = e; } ST.mem(o, pe, 3); return;
    }
    ST.adults(h).forEach((q) => { if (mgr) { ST.bump1(q, mgr, -35, -25); q.why['grudge' + mgr.id] = e; } });
    ST.herdSale(l, [e], 1); // (the herd goes first: S21-C, D57)
    const c = l.biz.cash; if (c > 0) ST.mv('b', l, 'out', null, Math.min(c, h.fd), 'landpay');
    ST.kset(h, 'fd').fd = 0; delete h.why.land;
    if (ch(ST.WY(C.y).consol)) corpTake(T, l, o, e);
    else { const b = buyerFor(T, l); ST.kset(l, 'fh').fh = -1; ST.closeBiz(l, [e], 'farmlost'); if (b && ch(0.6)) { const put = addLand(T, b, l, Math.round(V * 0.7)); ST.mv('h', HH(P(b.own)), 'out', null, put, 'landbought'); } }
    farmOut(T, l, o, e);
  };
  // The next hands (ST.succeed, sim2.js). Who would farm it: grown children here who care for the old ways or have the
  // drive; with none, the land is sold (ST.landSale) to a company or a neighbour.
  ST.farmWants = (k) => k.t[TR.trad] + k.t[TR.amb] / 2 > 44;
  ST.landSale = (l, old, cause) => {
    const T = ST.T, C = ST.C, co = ch(ST.WY(C.y).consol), b = co ? null : buyerFor(T, l); if (!co && !b) return false;
    const V = ST.landV(l), fd = debtOf(T, l), net = Math.max(0, V - fd), kin = here(old) && HH(old) ? [HH(old)] : [];
    if (!kin.length) { const s = old.wid0 != null ? P(old.wid0) : null; if (s && here(s) && HH(s)) kin.push(HH(s)); else old.kids.map(P).forEach((k) => { if (here(k) && HH(k) && kin.indexOf(HH(k)) < 0) kin.push(HH(k)); }); }
    const w = [], add = (q) => { if (q && here(q) && w.indexOf(q.id) < 0) w.push(q.id); }; if (!old.d) add(old); kin.forEach((h) => add(ST.adults(h)[0]));
    if (b) add(P(b.own));
    // (Someone who leaves town gives no cause of their own here: the last thing on record of them, the leaving itself when a
    // family goes, S12-A.)
    if (!(cause > 0 && T.ei[cause])) for (let i = T.E.length - 1; i >= 0; i--) { const x = T.E[i]; if ((x.m >= 2 || x.keep) && !x.fo && x.w.indexOf(old.id) >= 0) { cause = x.i; break; } }
    const hs = ST.herdSale(l, [cause, fd > 0 && T.H[l.fh] ? T.H[l.fh].why.land : -1], 1); // the last of the herd (S21-C, D57)
    const ac = l.ac, e = X.hold(ev('landsold', w, { m: 3, h: 11, p: l.i, c: hs > 0 ? [hs, cause] : [cause], x: { fam: l.fam, ac: ac, y: l.fs > 0 ? ST.year(l.fs) : 0, co: co ? 1 : 0, by: b ? P(b.own).id : -1 }, f: -1 }));
    if (l.fh >= 0 && T.H[l.fh]) { clear(T.H[l.fh]); } ST.kset(l, 'fh').fh = -1;
    let left = Math.round(net * 0.8); // (a fifth to the lawyers and the state)
    if (b) { const bh = HH(P(b.own)), put = addLand(T, b, l, V), own = Math.min(put, left); if (kin.length) { ST.mv('h', bh, 'h', kin[0], own, 'landsale'); left -= own; if (put > own) ST.mv('h', bh, 'out', null, put - own, 'landbought'); } else ST.mv('h', bh, 'out', null, put, 'landbought'); }
    if (kin.length && left > 0) { const each = Math.round(left / kin.length); kin.forEach((h) => ST.mv('in', null, 'h', h, each, 'landsale')); }
    if (co) { const nm = 'the ' + l.n; corpTake(T, l, here(old) ? old : kin.length ? ST.adults(kin[0])[0] : null, e); ST.lostSup(l, e, nm); /* (who bought its milk or grain, S14-B, sim16.js) */ } else ST.closeBiz(l, [e], 'landsold');
    old.kids.map(P).forEach((k) => { if (here(k) && k.t[TR.trad] > 62) ST.mem(k, e, -2); });
    return true;
  };
  // A son or daughter took it over (how 'family'): the debt goes along, and the others want their share. One who means to
  // keep it whole buys them out with what is put by; else the land is divided and their part sold ('farmsplit').
  ST.farmHeir = (l, heir, old, cause) => {
    const T = ST.T, C = ST.C, h = HH(heir); if (!h) return; if (!l.ac) ST.kset(l, 'ac').ac = acres(T, l);
    moveDebt(T, l, h); if (h.fd > 0 && h.why.land == null) h.why.land = cause;
    if (old.kids.indexOf(heir.id) < 0) return;
    const sibs = old.kids.map(P).filter((k) => k && k !== heir && !k.d && ageAt(k, C.day) >= 21); if (!sibs.length || l.ac < 120) return;
    const V = ST.landV(l), share = Math.max(0, V - (h.fd || 0)) / (sibs.length + 1), loc = sibs.filter((k) => here(k) && HH(k)), want = sibs.filter((k) => k.t[TR.amb] > 50 || k.t[TR.trad] < 40 || !here(k));
    if (!want.length || (l.fs > 0 && !ch(0.75))) return;
    const buy = h.sav > 5000 && heir.t[TR.trad] >= 45, ac0 = l.ac; let paid = 0;
    if (buy) { paid = Math.round(Math.min(h.sav * 0.6, share * sibs.length * 0.5)); const each = Math.floor(paid / sibs.length); paid = each * sibs.length; sibs.forEach((k) => { if (loc.indexOf(k) >= 0 && k.hh !== h.i) ST.mv('h', h, 'h', HH(k), each, 'buyout'); else if (!here(k)) ST.mv('h', h, 'out', null, each, 'buyout'); }); }
    else { const n = sibs.length, cut = Math.round(l.ac * Math.min(0.6, n / (n + 1) * 0.8) / 10) * 10; l.ac -= cut; const p1 = Math.round(cut * ACRE * ST.WY(C.y).land * 0.4 / n); loc.forEach((k) => ST.mv('in', null, 'h', HH(k), p1, 'landsale')); }
    const e = X.hold(ev('farmsplit', [heir.id].concat(loc.slice(0, 5).map((k) => k.id)), { m: 3, h: 15, p: l.i, c: [cause], x: { fam: l.fam, buy: buy ? 1 : 0, ac0: ac0, ac: l.ac, amt: paid, n: sibs.length }, f: -1 }));
    loc.forEach((k) => { if (k.t[TR.amb] > 50 || k.t[TR.trad] > 62) { ST.bump1(k, heir, buy ? -10 : -22, -12); if (k.why['grudge' + heir.id] == null) k.why['grudge' + heir.id] = e; ST.mem(k, e, -2); } });
  };
  // The harvest bee: the owner of a farm, or someone of the family, dies or is hurt with the crop still standing (August to
  // October), and about ten days on the pickups come up the county road.
  const farmHurt = (T, l, o, C) => {
    const e = X.hold(ev('farmhurt', [o.id], { m: 2, h: 9 + ri(8), p: l.i, c: kc(T, [o.why.biz, l.biz.ev, T.foundEv]).slice(0, 1), f: -2 }));
    o.ill = { k: 'a broken leg', until: C.day + 50 + ri(40), ev: e, inj: 1 }; ST.injure(o, 'leg', e); ST.mem(o, e, -2); bee(T, l, o, e);
  };
  const bee = (T, l, p, e) => { const C = ST.C; if (C.m < 7 || C.m > 9 || T.todo.some((t) => t.k === 'harvestbee' && t.pl === l.i)) return; ST.todo(C.day + 8 + ri(7), 'harvestbee', { pl: l.i, p: p.id, ev: X.hold(e) }); };
  const farmOfP = (T, p) => { for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (openFarm(l) && !l.corp && l.own >= 0 && (l.own === p.id || (p.last && p.last.pl === l.i && p.last.role === 'owner') || p.sp === l.own || p.wid0 === l.own)) return l; } return null; };
  ST.hook('die', (p, e) => { const C = ST.C; if (C.m < 7 || C.m > 9 || p.aw) return; const l = farmOfP(ST.T, p); if (l) bee(ST.T, l, p, e); });
  ST.hook('ev', (e) => { if (e.k !== 'diagnosed' && e.k !== 'hurt') return; const C = ST.C; if (C.m < 7 || C.m > 9) return; const T = ST.T, p = P(e.w[0]), l = p && farmOfP(T, p); if (l && l.own === p.id) bee(T, l, p, e.i); });
  ST.TODO.harvestbee = (t) => {
    const T = ST.T, C = ST.C, l = T.L[t.pl]; if (!openFarm(l) || l.corp || l.own < 0 || !T.ei[t.ev] || C.m > 10) return;
    const hurt = P(t.p), own = P(l.own), w0 = here(hurt) ? hurt : here(own) ? own : null; if (!w0) return;
    const vf = (q) => !!(q.g && q.g.some((g) => { const G = T.G[g]; return G && (G.k === 'vfd' || G.k === 'lodge'); }));
    const c = T.live.map(P).filter((q) => q.hh !== w0.hh && !q.ill && !q.jail && !q.out && !q.fell && ageAt(q, C.day) >= 16 && ageAt(q, C.day) < 76 && ST.aff(q, w0) > -10 && (ST.aff(q, w0) > 15 || ST.kin(q, w0) || vf(q) || (q.job && (T.L[q.job.pl].k === 'farm' || T.L[q.job.pl].k === 'feed'))));
    const n = Math.min(12, c.length); if (n < 4) return;
    const top = X.ranked(c, (q) => ST.aff(q, w0) + q.t[TR.kind] / 2 + (ST.kin(q, w0) ? 40 : 0) + (q.job && (T.L[q.job.pl].k === 'farm' || T.L[q.job.pl].k === 'feed') ? 30 : 0) + (vf(q) ? 18 : 0), 25).slice(0, Math.min(n, 7 + ri(6)));
    const e = X.hold(ev('harvestbee', [w0.id].concat(top.map((q) => q.id)), { m: 4, h: 5, p: l.i, c: [t.ev], x: { n: top.length, d: hurt.d ? 1 : 0, of: hurt.id }, f: 3 }));
    const amt = 1500 + 250 * top.length; ST.mv('in', null, 'b', l, amt, 'harvest'); X.shopIn(l, amt);
    top.forEach((q) => { X.owe(q, w0, e); q.rep = clamp(q.rep + 2, -100, 100); ST.bump(q, w0, 12, 12); }); ST.mem(w0, e, 3);
  };
  // October on the farm: a farm's children of 12 and over are out of school for a week of it (whereIs, sim5.js). Pure.
  ST.cropOut = (T, p, day, c, a) => {
    if (c.m !== 9 || c.dow < 1 || c.dow > 5 || a < 12 || a >= 19) return -1;
    const h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null; if (!l || !openFarm(l) || l.corp || l.own < 0 || h.m.indexOf(l.own) < 0) return -1;
    const d0 = 3 + Math.floor(ST.hashK(T.seed, l.i, c.y, 'crop') * 17); return c.d >= d0 && c.d < d0 + 7 ? l.i : -1;
  };

  // ======================= The mill hands' union (R54) =======================
  // On the mill (b): pay, what its wages are times the ordinary (read || 1; the prices eat a raise by a tenth a year),
  // rz the day of the last raise, union 0 or 1, uv the vote that brought it in, ct the day of the last contract, vd the
  // day of the last vote; b.stk while they are out: { ev, d, until, lead, n, cr: [who crossed], sb }. p.stk: the day a
  // striker walked out (0: at work). p.why.scab: the day they crossed, on record for good.
  const HANDS = { 'line worker': 1, machinist: 1 };
  const handsOf = (b) => b.staff.map(P).filter((p) => p && p.job && HANDS[p.job.role]);
  const mvAvg = (hs) => { let s = 0; for (let i = 0; i < hs.length; i++) s += hs[i].mv || 0; return hs.length ? s / hs.length : 0; };
  const ringleader = (hs) => { let best = null, bv = -1e9; hs.forEach((p) => { const v = p.t[TR.temper] + p.t[TR.soc] - (p.mv || 0); if (v > bv && ageAt(p, ST.C.day) < 63) { bv = v; best = p; } }); return best || hs[0]; };
  // The worst thing the mill did to them in the last five years.
  const worst = (T, C) => { let best = -1, bm = 0; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 1826; i--) { const e = T.E[i]; if ((e.k === 'layoffs' || e.k === 'millaccident' || e.k === 'shortweeks' || e.k === 'millnotice') && e.m > bm) { bm = e.m; best = e.i; } } return best; };
  const raise = (b, x) => { ST.kset(b, 'pay').pay = Math.round(clamp((b.pay || 1) * x, 0.8, 1.4) * 1000) / 1000; ST.kset(b, 'rz').rz = ST.C.day; };
  const wage1 = ST.wage; ST.wage = (p) => { const w = wage1(p); if (!p.job || p.job.pl !== ST.T.millId || p.job.role === 'owner') return w; const b = ST.T.L[p.job.pl].biz; return b && b.pay && b.pay !== 1 ? w * b.pay : w; };
  // Once a month at the mill (mill(), sim3.js): trust comes back a point in a good month (I34); a vote, a contract.
  ST.millUnion = (pl, b) => {
    const T = ST.T, C = ST.C, hs = handsOf(b), cutE = T.ei[T.flags.millShaky], early = C.y < 1985 ? 1 : C.y < 2000 ? 0.45 : 0.25;
    if (C.m === 0 && b.pay && b.pay !== 1) ST.kset(b, 'pay').pay = Math.round((1 + (b.pay - 1) * 0.9) * 1000) / 1000;
    if (b.ord > 100 && !(cutE && C.day - cutE.d < 365)) for (let i = 0; i < b.staff.length; i++) { const p = T.P[b.staff[i]]; if (p) p.mv = Math.min(60, (p.mv || 0) + 1); }
    const rz = b.rz || b.open || 0, stale = C.day - rz > 2191, avg = mvAvg(hs);
    if (!b.union) {
      const own = pl.own >= 0 ? P(pl.own) : null;
      if (b.ord > 104 && C.day - rz > 1461 && own && own.t[TR.kind] > 45 && ch(0.02)) { raise(b, 1.03); hs.forEach((p) => { p.mv = Math.min(60, (p.mv || 0) + 5); }); }
      if ((avg < -20 || stale) && b.ord > 100 && hs.length >= 15 && C.day - (b.vd || -1e9) > 2500 && !T.todo.some((t) => t.k === 'unionvote') && ch(0.05 * early * (ST.TEST.union || 1))) { ST.todo(C.day + 21 + ri(20), 'unionvote', { ld: ringleader(hs).id }); hs.forEach((p) => X.askAfter(p, 'vote', -1, 1)); }
      return;
    }
    if (C.day - (b.ct || 0) < 1095) return;
    ST.kset(b, 'ct').ct = C.day;
    if (hs.length >= 12 && ch(clamp((0.36 - avg / 130 + (b.ord > 105 ? 0.08 : 0)) * early * (ST.TEST.strike || 1), 0.02, 0.8 * (ST.TEST.strike || 1)))) walkOut(T, C, pl, b, hs);
    else { raise(b, 1.03); hs.forEach((p) => { p.mv = Math.min(60, (p.mv || 0) + 3); }); }
  };
  ST.TODO.unionvote = (t) => {
    const T = ST.T, C = ST.C, pl = T.L[T.millId], b = pl.biz; if (T.flags.millClosed || b.closed || b.union || b.stk) return;
    const hs = handsOf(b); if (hs.length < 12) return; const ld = hs.indexOf(P(t.ld)) >= 0 ? P(t.ld) : ringleader(hs), own = pl.own >= 0 ? P(pl.own) : null, stale = C.day - (b.rz || b.open || 0) > 2191;
    const yes = [], no = [];
    hs.forEach((p) => { const v = -(p.mv || 0) * 0.6 + (50 - p.t[TR.amb]) * 0.25 + (p === ld ? 60 : ST.aff(p, ld) * 0.25) - (own ? ST.aff(p, own) * 0.2 : 0) + (stale ? 8 : 0) + (p.t[TR.temper] - 50) * 0.15 + ST.rnd() * 40 - 9; (v > 0 ? yes : no).push(p); });
    const won = yes.length > no.length, hall = ST.firstLot('hall');
    const e = X.hold(ev('unionvote', [ld.id], { m: 4, h: 19, p: hall ? hall.i : pl.i, c: kc(T, [worst(T, C), b.sw, ld.why.jobless, b.vd ? b.uv : -1, T.foundEv]).slice(0, 1), x: { won: won ? 1 : 0, n: yes.length, no: no.length, yes: yes.map((p) => p.id) }, f: won ? 2 : -1 }));
    ST.kset(b, 'vd').vd = C.day; ST.kset(b, 'uv').uv = e;
    if (won) { ST.kset(b, 'union').union = 1; ST.kset(b, 'ct').ct = C.day; raise(b, 1.04); hs.forEach((p) => { p.mv = clamp((p.mv || 0) + 8, -100, 100); }); } else yes.forEach((p) => { p.mv = clamp((p.mv || 0) - 6, -100, 100); });
    // Kin on opposite sides of it.
    for (let i = 0; i < yes.length; i++) for (let j = 0; j < no.length; j++) if (yes[i].hh === no[j].hh || ST.kin(yes[i], no[j])) ST.bump(yes[i], no[j], -10, -6);
  };
  const clockOff = (T) => { const K = ST.K(T); K.wd = null; K.at = null; };
  const walkOut = (T, C, pl, b, hs) => {
    const ld = ringleader(hs), own = pl.own >= 0 ? P(pl.own) : null;
    const e = X.hold(ev('strike', own ? [ld.id, own.id] : [ld.id], { m: 5, h: 7, p: pl.i, c: kc(T, [b.uv, recentE(T, worst(T, C), 5)]).concat(b.uv > 0 && T.ei[b.uv] ? [] : kc(T, [T.foundEv])).slice(0, 2), x: { n: hs.length }, f: -2 }));
    hs.forEach((p) => { p.stk = C.day; ST.mem(p, e, -1); });
    ST.kset(b, 'stk').stk = { ev: e, d: C.day, until: C.day + 30 + ri(91), lead: ld.id, n: hs.length, cr: [], sb: 0 }; clockOff(T);
  };
  // Who is still out.
  ST.strikers = (T) => { const l = T.L[T.millId], b = l && l.biz; return b && b.stk ? b.staff.map((i) => T.P[i]).filter((p) => p && p.stk) : []; };
  ST.strikeDay = (T, day) => { const l = T.L[T.millId], b = l && l.biz; return b && b.stk ? (day != null ? day : T.day) - b.stk.d + 1 : 0; };
  // Someone goes in through the line. The ones still out never quite forgive it, their families least of all.
  const cross = (T, C, pl, b, p, cz) => {
    const S = b.stk, out = ST.strikers(T).filter((q) => q !== p), ld = P(S.lead);
    p.stk = 0; const e = X.hold(ev('crossed', [p.id], { m: 3, h: 6, p: pl.i, c: kc(T, [S.ev].concat(cz)).slice(0, 3), x: { n: C.day - S.d + 1 }, f: -2 }));
    p.why.scab = e; S.cr.push(p.id); clockOff(T);
    out.forEach((q) => { const kin = q.hh === p.hh || ST.kin(q, p), was = ST.aff(q, p); ST.bump1(q, p, kin ? -20 : -40, kin ? -15 : -30); ST.bump1(p, q, -8, -5); if (q === ld || kin || was > 25) q.why['grudge' + p.id] = e; });
    ST.rumor('scab', [p.id], e, out.map((q) => q.id));
    if (here(ld) && ld !== p) ST.ffAdd(p, ld, e);
    p.sx = clamp((p.sx || 0) + 12, 0, 100);
  };
  ST.SEV.scab = 7;
  ST.crossLine = (p, cz) => { const T = ST.T, pl = T.L[T.millId]; if (pl.biz.stk && p.stk) cross(T, ST.C, pl, pl.biz, p, cz || []); };
  // The collection: households with money put by, among those who go to church, give for the ones out longest on nothing.
  const strikeFund = (T, C, S) => {
    const out = ST.strikers(T), need = []; out.forEach((p) => { const h = HH(p); if (h && need.indexOf(h) < 0) need.push(h); }); if (!need.length) return;
    need.sort((a, b) => a.sav - b.sav || a.i - b.i); need.length = Math.min(need.length, 8);
    const g = T.H.filter((h) => !h.gone && h.m.length && h.cg >= 0 && h.sav > 8000 && need.indexOf(h) < 0 && !h.m.some((id) => P(id).job && P(id).job.pl === T.millId)), give = X.ranked(g, (h) => { const a = ST.adults(h)[0]; return a ? a.t[TR.kind] : 0; }, 20).slice(0, 20); if (give.length < 3) return;
    const ch1 = ST.churchLot(T, 0), pr = ST.pastorAt(T, 0), sum = give.length * 60; give.forEach((h, i) => ST.mv('h', h, 'h', need[i % need.length], 60, 'strikefund'));
    ev('strikefund', pr ? [pr.id] : [ST.adults(give[0])[0].id], { m: 2, h: 11, p: ch1 ? ch1.i : undefined, c: [S.ev], x: { amt: sum, n: need.length }, f: 1 });
  };
  // How it ends: a raise, or back to work with nothing and the loudest let go.
  const strikeOver = (T, C, pl, b, how) => {
    const S = b.stk, out = ST.strikers(T), own = pl.own >= 0 ? P(pl.own) : null, days = C.day - S.d, ld = P(S.lead);
    const won = how ? how === 'won' : ch(clamp(0.45 + (b.ord - 85) / 100 + (out.length / Math.max(1, S.n) - 0.85) * 1.2 - (own ? (50 - own.t[TR.kind]) / 200 : 0.08), 0.12, 0.88));
    const e = X.hold(ev('strikeend', (here(ld) ? [ld.id] : []).concat(own ? [own.id] : []), { m: 4, h: 15, p: pl.i, c: [S.ev], x: { n: days, won: won ? 1 : 0, cr: S.cr.length, sh: how === 'shut' ? 1 : 0 }, f: won ? 2 : -2 }));
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.stk) p.stk = 0; } clockOff(T);
    ST.kset(b, 'stk').stk = null; ST.kset(b, 'ct').ct = C.day; ST.kset(b, 'se').se = e;
    if (won) { raise(b, 1.08); out.forEach((p) => { p.mv = clamp((p.mv || 0) + 20, -100, 60); }); return; }
    if (how === 'shut') return;
    out.forEach((p) => { p.mv = clamp((p.mv || 0) - 10, -100, 100); });
    const loud = [ld].concat(X.ranked(out.filter((p) => p !== ld), (p) => p.t[TR.temper] + p.t[TR.soc], 20).slice(0, 2)).filter((p) => p && here(p) && p.job && p.job.pl === pl.i);
    loud.forEach((p) => { ST.lose(p, 'fired', [e]); if (own && own !== p) { ST.bump1(p, own, -35, -30); p.why['grudge' + own.id] = e; } });
    if (ch(0.45)) ST.kset(b, 'union').union = 0;
  };
  ST.strikeShut = () => { const T = ST.T, pl = T.L[T.millId]; if (pl.biz.stk) strikeOver(T, ST.C, pl, pl.biz, 'shut'); };
  ST.hook('day', (C) => {
    const T = ST.T, pl = T.L[T.millId], b = pl && pl.biz, S = b && b.stk; if (!S) return;
    const n = C.day - S.d; if (n === 0) return;
    const out = ST.strikers(T);
    if (C.day >= S.until || out.length < Math.max(3, S.n * 0.35)) { strikeOver(T, C, pl, b, C.day >= S.until ? '' : 'lost'); return; }
    if (n === 24) strikeFund(T, C, S);
    if (C.dow !== 1) return;
    b.ord = Math.max(40, b.ord - 1.2);
    if (n > 12) out.forEach((p) => {
      if (p.id === S.lead || !p.stk) return; const h = HH(p); if (!h) return;
      const med = X.hhMoney ? ST.medBill(h) > 0 : false, kids = h.m.filter((id) => ageAt(P(id), C.day) < 18).length;
      if (!ch((0.004 + (h.sav < 0 ? 0.05 : h.sav < 2000 ? 0.03 : h.sav < 6000 ? 0.012 : 0) + (med ? 0.03 : 0) + kids * 0.004 + Math.max(0, 50 - p.t[TR.nerve]) / 3000) * (ST.TEST.scab || 1))) return;
      const sick = h.m.map(P).find((q) => q.ill && T.ei[q.ill.ev]);
      cross(T, C, pl, b, p, [sick ? sick.ill.ev : -1, h.why.broke, h.why.tight, p.kids.length ? P(p.kids[p.kids.length - 1]).bEv : -1]);
    });
    // New hands brought in from away behind the line, by a company or a hard owner.
    const own = pl.own >= 0 ? P(pl.own) : null;
    if (n > 34 && S.sb < 2 && (!own || own.t[TR.kind] < 45) && ch(0.12)) {
      const h = ST.arrive('line worker', pl); if (!h) return; S.sb++;
      const lead = P(h.m[0]); let a = null; for (let i = T.E.length - 1; i >= 0 && i > T.E.length - 12; i--) if (T.E[i].k === 'arrived' && T.E[i].w[0] === lead.id) { a = T.E[i]; break; }
      if (a) { a.x.sb = 1; a.c = [S.ev]; if (a.m < 3) a.m = 3; X.hold(a.i); ST.strikers(T).forEach((q) => { if (lead.id !== q.id) ST.bump1(q, lead, -25, -15); }); if (here(P(S.lead))) P(S.lead).why['grudge' + lead.id] = a.i; }
    }
  });

  // ======================= Data version 15 (PLAN S9) =======================
  // Grace Baptist gets its lot (a hash) and hires its pastor the ordinary way; every household its church, by its faith;
  // the graves from everyone buried here (the last visit the year they died or this year, so nothing is forgotten on the
  // first day); a calm town. Never rolls; safe to run twice.
  const state15 = (T) => {
    if (!T.tone) T.tone = { g: 0, f: 0, p: 0, a: 0 };
    if (graceIdx(T) < 0) ST.graceLot(T);
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.cg == null) h.cg = byFaith(T, faithOf(h.m.map((id) => T.P[id]), T.day), i); }
    if (!T.gr) { const y = ST.year(T.day); T.gr = T.P.filter((p) => p.d && p.bur).map((p) => [p.id, Math.max(ST.year(p.d), y - 9 + Math.floor(ST.hashK(T.seed, p.id, 'gr') * 9)), 0, -1]); }
    // S9-B: the record against each town and the pie winners, from the games and fairs still on record; no capsule yet (the
    // first Saturday played buries one, to open in five years).
    if (!T.recs) { T.recs = {}; T.E.forEach((e) => { if (e.k !== 'game' || !e.x || !e.x.opp) return; const r = T.recs[e.x.opp] || (T.recs[e.x.opp] = [0, 0]); r[e.x.us > e.x.them ? 0 : 1]++; }); }
    if (!T.fy) { T.fy = {}; T.E.forEach((e) => { if (e.k === 'fair' && e.w.length) T.fy[ST.year(e.d)] = { pie: e.w[0], champ: -1, ck: '', queen: -1, ribbons: [] }; }); }
    if (!T.cap) T.cap = [];
    // S9-C: whose land each farm is (its owner's name, else the family there, else the last one on record), its acres (a
    // hash) and no debt on it; the mill's pay as it stands, no union, its last raise today (only on the way from
    // version 14: a mill since then that never gave a raise has none of it on record, and writing it down on opening once
    // sent seed 21 another way than leaving it running, found before S14).
    T.L.forEach((l) => {
      if (l.k !== 'farm') return;
      // Fields sold to a neighbour: the acres are the neighbour's, and only the house stands here (a save from before the
      // S9 review had them twice).
      if (l.sold != null && l.biz && l.biz.closed && T.L[l.sold] && T.L[l.sold].k === 'farm') { if (l.ac == null) { const b = T.L[l.sold]; ST.kset(b, 'ac').ac = Math.min(2000, (b.ac || acres(T, b)) + acres(T, l)); if (b.fam == null) land(T, b, 1); land(T, l, 1); } ST.kset(l, 'ac').ac = 0; return; }
      if (l.ac == null || (!l.ac && l.biz && !l.biz.closed)) land(T, l);
    });
    { const ml = T.L[T.millId], b = ml && ml.biz; if (b && b.pay == null && (T.v || 1) < 15) { ST.kset(b, 'pay').pay = 1; ST.kset(b, 'union').union = 0; ST.kset(b, 'rz').rz = T.day; ST.kset(b, 'stk').stk = null; } }
  };
  const land = (T, l, keep) => {
    const o = l.own >= 0 ? T.P[l.own] : null, h = l.hh.length ? T.H[l.hh[0]] : null, lw = l.was && l.was.length ? String(l.was[l.was.length - 1]).replace(/ farm$/, '') : '';
      if (!keep || l.ac == null) ST.kset(l, 'ac').ac = acres(T, l); ST.kset(l, 'fam').fam = o ? o.ln : h && h.m.length ? T.P[h.m[0]].ln : lw; ST.kset(l, 'fs').fs = 0; ST.kset(l, 'fh').fh = o && o.hh >= 0 ? o.hh : -1;
      if (!l.wy && l.fam) ST.kset(l, 'wy').wy = [[l.fam, -1, l.hh.length ? 0 : -1]];
  };
  const init15 = X.init; X.init = (T) => { init15(T); T.tone = { g: 0, f: 0, p: 0, a: 0 }; T.recs = {}; T.cap = []; T.fy = {}; T.gr = T.P.filter((p) => p.d && p.bur).map((p) => [p.id, ST.year(p.d), 0, -1]); };
  const tidy15 = X.tidy; X.tidy = (T) => { tidy15(T); if ((T.v || 1) >= 15) state15(T); };
  X.VSTEP[15] = state15;
  X.VMAX = 15;

  (ST.simLoaded = ST.simLoaded || {}).sim11 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
