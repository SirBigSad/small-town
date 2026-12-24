// Small Town: churches, graves and the town's mood (PLAN S9). Part of the simulation: a change here raises ST.SIM.
// S9-A: two churches where whole families sit together (R58), Decoration Day and who tends the graves (R63), and a
// town that feels things together (R64, T.tone). Loaded after sim10.js, before sim13.js.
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
  const openGrace = (T, l) => { ST.mkPlace(l, 'church', ST.GRACE); l.gr = 1; l.biz = { pub: 1, cap: 1, staff: [], open: ST.C ? ST.C.day : T.day }; return l; };
  // The lot: an empty one off Main St that comes after First Church (a hash, never the dice), else new ground on the
  // county road between the farms, where nothing else stands.
  ST.graceLot = (T) => {
    if (graceIdx(T) >= 0) return null;
    const f = T.L.findIndex((l) => l.k === 'church'), c = T.L.filter((l) => l.i > f && l.k === 'lot' && l.z === 'res' && !l.ruin && !(l.hh && l.hh.length));
    let l = c.length ? c[Math.floor(ST.hashK(T.seed, 58) * c.length)] : null;
    if (!l) { l = { i: T.L.length, k: 'lot', n: '', x: 218, y: 18, w: 58, h: 48, st: 'the county road', z: 'church', own: -1, hh: [], was: [], b: 0, ab: 0, v: 0 }; T.L.push(l); }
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
  const off = (T, p, day) => (p.low && p.lw >= 2) || p.drink >= 2 || p.ill || p.fell || p.jail || p.rep < -60 || (p.out && day <= p.out[0]) || (p.gl && p.gl.some((g) => day - g[2] < 30 && day >= g[2])) ? 1 : 0;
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
    if (p.ill || p.fell || (p.out && day <= p.out[0])) return -1;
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
    for (let k = 0; k < 2; k++) {
      const s = in2[k]; if (s.length < 2) continue;
      for (let n = 0; n < 2; n++) { const a = s[ri(s.length)], b = s[ri(s.length)]; if (a === b || a.hh === b.hh) continue; ST.bump(a, b, 1.5, 1); if (ch(a.t[TR.nosy] / 260)) ST.gossip(a, b); }
    }
    for (let i = 0; i < miss.length; i++) visit(T, miss[i]);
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
  ST.eveGoes = (T, p, day) => { const h = p.hh >= 0 ? T.H[p.hh] : null; if (!h || !(h.cg >= 0) || p.d || p.aw) return -1; if (ageAt(p, day) >= 18) return off(T, p, day) || p.t[TR.faith] < 25 ? -1 : h.cg; return p.ill || p.fell || (p.out && day <= p.out[0]) || !h.m.some((id) => { const q = T.P[id]; return ageAt(q, day) >= 18 && !q.aw && !q.d && !off(T, q, day) && q.t[TR.faith] >= 25; }) ? -1 : h.cg; };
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
  ST.served = (p) => !!((p.sh && p.sh.indexOf('Served, then came home') >= 0) || p.awWhy === 'enlisted' || p.awWhy === 'stayed away after the service');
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
  const RAISE = { millaccident: { g: 10, f: 10 }, layoffs: { f: 15 }, millclosed: { f: 30 }, recession: { f: 10 }, title: { p: 25 }, gtitle: { p: 25 }, millreopen: { p: 15 }, tornado: { f: 15, g: 5 }, flood: { f: 15, g: 5 }, confess: { a: 15 }, churchsplit: { a: 10 } };
  const YOUNG = { g: 15 }, SCHOOL = { g: 60 }; // (one of the school's own, 5 to 19, stops the whole town for a month: at 15 a town this size never got past 40)
  const raiseOf = (e) => (e.k === 'death' ? (e.x && e.x.a != null && e.x.a < 30 && here0(e) ? (e.x.a >= 5 && e.x.a < 20 ? SCHOOL : YOUNG) : null) : RAISE[e.k] || null);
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
  // Nine and ten months after a title: more babies than the same weeks a year before (a fifth more, at least two, grown-up
  // mothers only): a line in the paper, in play only.
  ST.hook('ev', (e) => { if ((e.k === 'title' || e.k === 'gtitle') && !ST.coarse) ST.todo(e.d + 318, 'titlebabies', { ev: X.hold(e.i), d0: e.d }); });
  ST.TODO.titlebabies = (t) => {
    const T = ST.T, a = t.d0 + 255, b = t.d0 + 318; let n = 0, o = 0; if (!T.ei[t.ev]) return;
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; const mo = T.P[p.tm >= 0 ? p.tm : p.pa[0]]; if (!p.nat || p.off || !mo || (p.b - mo.b) / 365.25 < 19) continue; if (p.b >= a && p.b < b) n++; else if (p.b >= a - 365 && p.b < b - 365) o++; }
    if (n >= 2 && n >= o * 1.2) ev('titlebabies', [], { m: 2, h: 8, c: [t.ev], x: { n: n, o: o }, f: 1 });
  };

  // ======================= Data version 15 (PLAN S9) =======================
  // Grace Baptist gets its lot (a hash) and hires its pastor the ordinary way; every household its church, by its faith;
  // the graves from everyone buried here (the last visit the year they died or this year, so nothing is forgotten on the
  // first day); a calm town. Never rolls; safe to run twice.
  const state15 = (T) => {
    if (!T.tone) T.tone = { g: 0, f: 0, p: 0, a: 0 };
    if (graceIdx(T) < 0) ST.graceLot(T);
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.cg == null) h.cg = byFaith(T, faithOf(h.m.map((id) => T.P[id]), T.day), i); }
    if (!T.gr) { const y = ST.year(T.day); T.gr = T.P.filter((p) => p.d && p.bur).map((p) => [p.id, Math.max(ST.year(p.d), y - 9 + Math.floor(ST.hashK(T.seed, p.id, 'gr') * 9)), 0, -1]); }
  };
  const init15 = X.init; X.init = (T) => { init15(T); T.tone = { g: 0, f: 0, p: 0, a: 0 }; T.gr = T.P.filter((p) => p.d && p.bur).map((p) => [p.id, ST.year(p.d), 0, -1]); };
  const tidy15 = X.tidy; X.tidy = (T) => { tidy15(T); if ((T.v || 1) >= 15) state15(T); };
  X.VSTEP[15] = state15;
  X.VMAX = 15;

  (ST.simLoaded = ST.simLoaded || {}).sim11 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
