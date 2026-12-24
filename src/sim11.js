// Small Town: churches, graves and the town's mood (PLAN S9). Part of the simulation: a change here raises ST.SIM.
// S9-A: two churches where whole families sit together (R58), Decoration Day and who tends the graves (R63), and a
// town that feels things together (R64, T.tone). S9-B: a football season with a schedule and names (R59), fair week
// (R60), summer jobs (R62), the town's birthdays and its time capsule (R65). Loaded after sim10.js, before sim13.js.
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
      s.co = T.coop = T.coop || ST.pick(D.RIVALS.slice(1)); let lg = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 500; i--) if (T.E[i].k === 'graduated') { lg = T.E[i].i; break; }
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
  ST.qbPts = (s) => { const x = (s.rost || []).find((r) => r[0] === 'QB' && !r[2]); if (!x) return 0; const p = P(x[1]); return ((p.t[TR.wit] + p.t[TR.nerve]) / 2 - 50) / 10; };
  // How good a year it is, 0 to 26: good years and bad ones come in runs (three quarters of last year’s luck stays).
  ST.teamLuck = (x) => { const o = ST.T.team[ST.C.y - 1], v = o && o.luck != null ? o.luck : 13; return clamp(13 + (v - 13) * 0.75 + (x - 0.5) * 20, 0, 26); };
  ST.gameStar = (s, C) => { const a = (s.rost || []).filter((r) => r[0] !== 'L' && !r[2] && here(P(r[1]))); return a.length ? a[Math.floor(ST.hashK(ST.T.seed, C.day, 'star') * a.length)] : null; };
  // After each game (sim3.js game()): the score in the schedule, the record against them, and one roll for a hurt knee.
  ST.played = (s, line, ge, us, them) => {
    const T = ST.T, C = ST.C, opp = line[0], win = us > them; line[3] = us; line[4] = them; line[5] = ge;
    if (!T.N || opp !== T.N.name) { const r = T.recs[opp] || (T.recs[opp] = [0, 0]); r[win ? 0 : 1]++; }
    if (win && (!s.best || us - them > s.best[1])) { s.best = [ge, us - them]; const e = T.ei[ge]; if (e.m === 1) e.keep = ST.dnum(C.y, 10, 20); }
    if (!s.rost || !ch(0.022)) return;
    const on = s.rost.filter((r) => !r[2] && r[0] !== 'K' && here(P(r[1])) && !hurtOut(P(r[1]))); if (!on.length) return;
    const r = on[ri(on.length)], p = P(r[1]), e = ev('injured', [p.id], { m: 3, h: Math.min(22, T.ei[ge].h), p: T.ei[ge].p, c: [ge], x: { opp: opp, home: line[1] }, f: -2 });
    r[2] = 1; p.hc = p.hc || []; p.hc.push(['knees', C.day, 0, e]); ST.mem(p, e, -2); p.md = clamp((p.md || 0) - 12, -100, 100);
    const next = boysOf(C).filter((q) => q !== p && !hurtOut(q) && !s.rost.some((x) => x[1] === q.id))[0]; if (next) s.rost.push([r[0], next.id, 0]);
  };
  // The season is over (sim3.js seasonEnd()): a college writes to a senior who played on a good team and kept his grades
  // up; three losing falls in a row can cost the coach his job.
  ST.seasonOver = (s, e) => {
    const T = ST.T, C = ST.C, sch = ST.firstLot('school'), se = T.ei[e]; if (se.m === 1) se.keep = C.day + 900;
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
  const begin = (p, k) => { const T = ST.T, C = ST.C, e = ev('project', [p.id], { m: 1, h: 16, p: HH(p).pl >= 0 ? HH(p).pl : undefined, c: [p.bEv], x: { k: k } }); T.ei[e].keep = ST.dnum(C.y, 7, 20); p.fp = { k: k, d: C.day, ev: e }; };
  // The past keeps only its last ten fairs in full (as with college turn-downs, S3-B); the winners stay in T.fy.
  const oldFair = () => ST.coarse && ST.C.day < ST.T.start - 3653;
  const animal = (p) => ST.pick(ageAt(p, ST.C.day) < 12 ? ['sheep', 'hog', 'sheep'] : ['steer', 'steer', 'hog', 'sheep']);
  const project = (C) => {
    const T = ST.T;
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (C.day - p.b < 3287 || C.day - p.b > 6430 || Math.floor(ST.hashK(T.seed, p.id, C.y, 'fp') * 26) + 3 !== C.d || !kidOk(p, C.day)) continue;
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
    const T = ST.T, b = ST.fairBook(T, C.y), kids = T.live.map(P).filter((p) => p.fp && kidOk(p, C.day));
    const sc = (p) => (LIVE[p.fp.k] ? p.t[TR.kind] * 0.4 + p.t[TR.amb] * 0.5 + (farmHome(T, p) ? 12 : 0) + (p.fp.k === 'steer' ? 6 : 0) : (p.hb && p.hb[p.fp.k]) || 0) + ageAt(p, C.day);
    const an = kids.filter((p) => LIVE[p.fp.k]), rk = X.ranked(an.length ? an : kids, sc, 50), w = rk[0];
    X.ranked(kids.filter((p) => p !== w), sc, 40).slice(0, 2).forEach((p) => b.ribbons.push([p.id, p.fp.k]));
    ['quilt', 'garden', 'wood', 'bake'].forEach((k) => {
      let best = null, bv = 25; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (!p.hb || !(p.hb[k] > 15) || ageAt(p, C.day) < 18 || p.jail || p.ill) continue; const v = p.hb[k] + ST.rnd() * 30; if (v > bv) { bv = v; best = p; } }
      if (best) { b.ribbons.push([best.id, k]); best.rep = clamp(best.rep + 1, -100, 100); }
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
  // Friday night: the queen, a girl going into her last year or just out of school, whoever the town likes best.
  const queen = (C) => {
    const T = ST.T, g = T.live.map(P).filter((p) => p.sex === 'f' && ageAt(p, C.day) >= 16.5 && ageAt(p, C.day) < 19 && !p.preg && !p.ill && !p.jail && p.sp < 0); if (!g.length) return;
    const p = X.ranked(g, (q) => q.t[TR.soc] + q.rep / 3, 25)[0]; ev('fairqueen', [p.id], { m: oldFair() ? 1 : 2, h: 20, p: fairPl(), c: [p.bEv], x: {}, f: 2 }); ST.fairBook(T, C.y).queen = p.id; p.rep = clamp(p.rep + 2, -100, 100);
  };
  // Saturday night: the derby. A family whose truck is about done may send it out in style; the truck never drives again.
  const derby = (C) => {
    const T = ST.T, c = T.H.filter((h) => !h.gone && h.truck && h.truck.c < 25 && h.sav > 2500 && !h.m.some((id) => P(id).st === 'commute')).map((h) => [h, h.m.map(P).filter((p) => here(p) && !p.out && !p.ill && !p.jail && !p.preg && ageAt(p, C.day) >= 18 && ageAt(p, C.day) < 62 && p.t[TR.nerve] + p.t[TR.temper] > 85)[0]]).filter((x) => x[1] && ch(0.6)).slice(0, 5);
    if (!c.length) return;
    const w = X.ranked(c, (x) => x[1].t[TR.nerve] / 2 + ((x[1].hb && x[1].hb.engine) || 0) / 2, 60)[0], win = c.length > 1 || ch(0.35), t = w[0].truck;
    ev('derby', [w[1].id].concat(c.filter((x) => x !== w).map((x) => x[1].id)), { m: 1, h: 20, p: fairPl(), x: { n: c.length, mk: ST.truckMk(t.mk, t.y), y: t.y, win: win ? 1 : 0 }, f: 1 });
    c.forEach((x) => { x[0].truck = null; }); if (win) { ST.mv('in', null, 'h', w[0], 150, 'derby'); w[1].rep = clamp(w[1].rep + 1, -100, 100); }
  };
  ST.hook('day', (C) => {
    if (C.m === 0) { if (C.d > 2) project(C); return; }
    if (C.m !== 7 || C.d < 6 || C.d > 16) return;
    const s = ST.fairSat(C.y);
    if (C.day === s - 2) judging(C); else if (C.day === s - 1) { auction(C); queen(C); } else if (C.day === s) derby(C);
    else if (C.day === s + 2) { const T = ST.T; for (let i = 0; i < T.live.length; i++) if (T.P[T.live[i]].fp) T.P[T.live[i]].fp = null; }
  });
  ST.hook('ev', (e) => { if (e.k === 'fair' && ST.T.fy) ST.fairBook(ST.T, ST.C.y).pie = e.w[0]; });

  // ======================= Summer jobs (R62) =======================
  // hiring() (sim3.js) on June 8: students of 15 to 17 help out at a shop or a farm until August 20, through the seasonal
  // helper (X.sj, sim8.js): p.sj { pl, until, k: 'summer', ev }. Paid on June 22, July 22 and the last day.
  const SUMK = { grocery: 1, diner: 1, hardware: 1, feed: 1, farm: 2, bakery: 1, pizza: 1, cafe: 1, alley: 1, thrift: 1, florist: 1, pharmacy: 1, dollar: 1, garage: 1, motel: 1, salon: 1 };
  ST.SUMK = SUMK;
  const bday16 = (T, p, day) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 700; i--) { const e = T.E[i]; if (e.k === 'bday' && e.w[0] === p.id && e.x && e.x.n === 16) return e.i; } return -1; };
  ST.summer = (T, C) => {
    if (T.flags.schoolClosed && C.students.length < 3) return;
    const kids = C.students.map(P).filter((p) => { const a = ageAt(p, C.day); return a >= 15 && a < 18 && !p.sj && !p.job && !p.jail && !p.ill && !p.preg && !p.out && HH(p) && ch(0.35 + p.t[TR.amb] / 200); }); if (!kids.length) return;
    const until = ST.dnum(C.y, 7, 20), at = [];
    T.L.forEach((l) => { const b = l.biz; if (!SUMK[l.k] || !b || b.pub || b.closed || !(b.cash > 1500) || l.own < 0) return; const need = b.cap - b.staff.length; if (need > 0 || l.k === 'farm' || ch(0.35)) for (let n = 0; n < SUMK[l.k]; n++) at.push(l); });
    if (T.flags.pool && T.bud && T.bud.cash > 20000) { const pk = ST.firstLot('park'); if (pk) at.push(pk); } // a lifeguard, on the town
    X.ranked(at, () => 0, 100).forEach((l) => {
      if (!kids.length) return;
      const own = l.own >= 0 ? P(l.own) : null, p = X.ranked(kids, (q) => (own ? ST.aff(own, q) / 3 + (own.hh === q.hh ? 45 : 0) + (ST.kin(own, q) ? 15 : 0) : 0) + q.t[TR.amb] / 3 + q.rep / 4, 30)[0];
      kids.splice(kids.indexOf(p), 1); X.sj(p, l, until, 'summer'); p.sj.ev = -1;
      if (ST.coarse) return;
      const e = ev('summerjob', [p.id], { m: 1, h: 9, p: l.i, c: [bday16(T, p, C.day)], x: { k: l.k === 'park' ? 'pool' : l.k }, f: 1 }); T.ei[e].keep = until + 30; p.sj.ev = e;
    });
  };
  const summerOf = (T) => T.live.map(P).filter((p) => p.sj && p.sj.k === 'summer');
  // How many are helping at a shop: it sells a little more with them there (businesses(), sim3.js).
  ST.summerAt = (pl) => { const C = ST.C; if (C.m < 5 || C.m > 7) return 0; let n = 0; for (let i = 0; i < C.students.length; i++) { const p = P(C.students[i]); if (p.sj && p.sj.k === 'summer' && p.sj.pl === pl) n++; } return n; };
  const payday = (T, C, part) => {
    const last = C.m === 7; let told = 0;
    summerOf(T).forEach((p) => {
      const l = T.L[p.sj.pl], h = HH(p), pool = l.k === 'park'; if (!h || (!pool && (!l.biz || l.biz.closed))) { X.sjEnd(p); return; }
      const amt = Math.round(D.WAGE['summer help'] * part); if (pool) ST.mv('t', null, 'h', h, amt, 'summerpay'); else { ST.mv('b', l, 'h', h, amt, 'summerpay'); X.dbAdd(l, 'o', amt); }
      const own = l.own >= 0 ? P(l.own) : null, sev = p.sj.ev;
      if (!last && !ST.coarse && C.m === 5 && told < 2 && T.ei[sev] && !p.why.firstcheck) { told++; p.why.firstcheck = X.hold(ev('firstcheck', [p.id], { m: 1, h: 17, p: l.i, c: [sev], x: { amt: amt, w: Math.floor(ST.hashK(T.seed, p.id, 'fc') * 5) }, f: 2 })); }
      if (!last) return;
      if (own && here(own)) {
        ST.bump(own, p, 5, 6);
        // The one who never missed a day: the owner says the place could be theirs someday, and they are slower to leave.
        if (own.hh !== p.hh && ageAt(own, C.day) > 45 && p.t[TR.amb] + p.t[TR.honest] > 115 && ST.aff(own, p) > 8 && !own.kids.some((id) => here(P(id)) && ageAt(P(id), C.day) > 15) && !T.W.some((w) => w.k === 'job' && !w.st && (w.b === p.id || w.x.pl === l.i)) && ch(0.35)) X.promise('job', own, p, T.ei[sev] ? X.hold(sev) : -1, C.day + 99999, { pl: l.i, name: l.n });
      }
      if (!ST.coarse && told < 2 && T.ei[sev]) { told++; ev('summerend', [p.id], { m: 1, h: 17, p: l.i, c: [sev], x: { k: pool ? 'pool' : l.k, w: Math.floor(ST.hashK(T.seed, p.id, C.y) * 4) }, f: 1 }); }
      X.sjEnd(p);
    });
  };
  // One roll each, in the middle of July, for someone who does not much care to be there.
  const slack = (T, C) => summerOf(T).forEach((p) => {
    if (p.t[TR.amb] >= 42 || !ch(0.12)) return; const own = T.L[p.sj.pl].own, sev = p.sj.ev; p.rep = clamp(p.rep - 3, -100, 100); if (T.ei[sev]) { const e = ev('firedsummer', [p.id].concat(own >= 0 && own !== p.id ? [own] : []), { m: 2, h: 10, p: p.sj.pl, c: [sev], x: {}, f: -1 }); if (own >= 0 && p.pa.indexOf(own) < 0) { p.why['grudge' + own] = e; ST.bump1(p, P(own), -12, -6); } } X.sjEnd(p); // (own family too: a father can fire a son)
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
  const capItems = (T, C) => {
    const out = [], L = T.live.map(P).filter((p) => !p.jail && !p.out && !p.fell), used = {}, y = C.y + 25;
    const put = (p, k, t) => { if (p && !used[p.id]) { used[p.id] = 1; out.push([p.id, k, t]); } };
    const mayor = T.council.mayor >= 0 && here(P(T.council.mayor)) ? P(T.council.mayor) : null;
    if (mayor) { const t = mayor.t; put(mayor, 'letter', cpick(T, mayor, 'l', (t[TR.amb] > 60 ? ['To whoever is mayor in ' + y + ': I hope the town is twice this size and you still know everybody’s name.', 'We wanted the new road, the pool and the second stoplight. Tell me we got one of them.'] : t[TR.trad] > 60 ? ['To the people of ' + y + ': keep the church bells, keep the fair, and do not let anyone pave the park.', 'I hope Main Street still looks like it does this morning. If it doesn’t, I hope you fought for it.'] : ['To whoever opens this: we argued about the potholes this week. I expect you did too.', 'We did the best we could with what we had. Go easy on us.']).concat(T.flags.millClosed ? ['The mill is gone and we are still here. Remember that when your own bad year comes.'] : ['The mill whistle blew at seven this morning. I hope you can still hear it.']))); }
    const ml = T.L[T.millId]; if (ml && ml.biz && !ml.biz.closed) { const h = ml.biz.staff.map(P).filter((p) => p.job.role !== 'owner' && !used[p.id]).sort((a, b) => a.job.since - b.job.since || a.id - b.id)[0]; if (h) put(h, 'stub', 'A pay stub from the mill: ' + ST.cash(Math.round(ST.wage(h) / 2), C.day) + ' for two weeks. On the back: “' + cpick(T, h, 's', h.t[TR.amb] > 55 ? ['Hope somebody after me got a raise.', 'I plan on running this place by the time you read this.'] : h.t[TR.kind] > 55 ? ['It fed five of us. That was enough.', 'Best bunch of people I ever worked with.'] : ['My back hurts. That’s all I have to say.', 'If they still make you punch a clock, I’m sorry.']) + '”'); }
    const s = T.team[C.y - 1], cap = s && s.rost ? s.rost.map((r) => P(r[1])).find((p) => here(p) && !used[p.id]) : null, tb = cap || L.filter((p) => p.st === 'student' && ageAt(p, C.day) >= 15 && !used[p.id]).sort((a, b) => a.b - b.b || a.id - b.id)[0];
    if (tb) put(tb, 'photo', cap ? 'A photo of the football team, ' + s.w + ' and ' + s.l + '. On the back: “' + cpick(T, tb, 'p', s.w > s.l ? ['We beat everybody we were supposed to.', 'Best team this town ever had. Look it up.'] : ['We were better than the record.', 'We never quit. Coach said to write that.']) + '”' : 'A class picture, everyone squinting into the sun.');
    const kid = L.filter((p) => { const a = ageAt(p, C.day); return a >= 8.5 && a < 11; }).sort((a, b) => Math.abs(ageAt(a, C.day) - 9.5) - Math.abs(ageAt(b, C.day) - 9.5) || a.id - b.id)[0];
    if (kid) put(kid, 'drawing', 'A crayon drawing of ' + cpick(T, kid, 'd', kid.t[TR.wit] > 60 ? ['the town in ' + y + ', with flying cars and the same water tower', 'a rocket landing on the ball field'] : kid.t[TR.kind] > 55 ? ['the whole family holding hands, and the dog', 'the teacher, with a very large heart'] : ['a horse, or maybe a cow', 'the creek, with a fish bigger than the bridge']) + '.');
    const old = L.filter((p) => p.sex === 'f' && ageAt(p, C.day) > 55 && !used[p.id] && ST.memStage(p) < 2).sort((a, b) => a.b - b.b || a.id - b.id)[0];
    if (old) put(old, 'oldletter', cpick(T, old, 'o', [].concat(old.wid != null ? ['I buried my husband, and I stayed. I would not live anywhere else.'] : old.sp >= 0 ? ['I married a man who hums. Marry one who hums.'] : ['I have lived a long time and I still like the mornings best.'], old.t[TR.faith] > 60 ? ['I prayed for you this morning, whoever you are.'] : ['Nobody ever tells you how fast it goes. So I am telling you.'], old.t[TR.kind] > 55 ? ['Take a pie to the new people. It costs you nothing.'] : ['Do not trust a man who is rude to a waitress.'], ST.fears && ST.fears(old).length ? ['I have been afraid of a good many things. Most of them never came.'] : ['Learn everybody’s name. Then use it.'])));
    return out;
  };
  // Bury one today, to open on a day; cause: the jubilee, or the founding.
  ST.bury = (cause, open) => {
    const T = ST.T, C = ST.C, items = capItems(T, C); if (!items.length) return null;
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
  };
  const init15 = X.init; X.init = (T) => { init15(T); T.tone = { g: 0, f: 0, p: 0, a: 0 }; T.recs = {}; T.cap = []; T.fy = {}; T.gr = T.P.filter((p) => p.d && p.bur).map((p) => [p.id, ST.year(p.d), 0, -1]); };
  const tidy15 = X.tidy; X.tidy = (T) => { tidy15(T); if ((T.v || 1) >= 15) state15(T); };
  X.VSTEP[15] = state15;
  X.VMAX = 15;

  (ST.simLoaded = ST.simLoaded || {}).sim11 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
