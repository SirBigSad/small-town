// Small Town: inner life (PLAN-REAL S2). S2-A: who believes what they hear (R9), moods with momentum (R10), strain and
// breaking points (R15). S2-B: grief with a shape (R11), the low stretch as an illness (R12), people who change (R13),
// memories that fade and come back, and the fears they leave (D14). S2-C: pills after the injury (R43), and what is on
// someone's mind (D9).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, clamp = ST.clamp, P = ST.P, here = ST.here;

  // ---------- Who believes it (R9) ----------
  // Each rumour keeps, lazily, who doubts it (r.dq = { id: 1 }) and who will not believe it (r.no = { id: 1 }); null or
  // missing when nobody does (never deleted: a deleted key makes every rumour slow); everyone
  // else who heard it believes it. r.kn stays the version each one heard. A doubter takes half the hurt and passes
  // nothing on; a refuser takes none, holds it against whoever told them, and may stand up for the one it is about.
  // The story's own people (or someone who saw it, told by nobody) know it; a mother or father about their own child,
  // and a husband or wife about the other, never believe it ("Not my Danny"), and keep refusing until they die.
  // How likely one person is to believe a story from another: trust in the teller, love for the one it is about (or
  // dislike), family, how sharp they are, hearing it a second time, and how often they have been taken in before (q.fool:
  // stories they believed that turned out false). The roll is a hash of the town, the listener and the story, never the
  // dice: listening in on a talk (view.js) can pass a story on, and looking must not change the town.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  ST.credence = (q, r, ver, from, again) => {
    const w = r.v[ver] ? r.v[ver].w : [];
    let aff = null, kin = false;
    for (let i = 0; i < w.length; i++) {
      const id = w[i]; if (id === q.id) continue; const s = P(id); if (!s) continue;
      const a = q.r[id] ? q.r[id][0] : 0; if (aff === null || a > aff) aff = a;
      if (!kin && ST.kin(q, s)) kin = true;
    }
    const tr = from && q.r[from.id] ? q.r[from.id][1] : 0;
    return 0.55 + tr / 200 - (aff || 0) / 220 - (kin ? 0.25 : 0) + (100 - q.t[TR.wit]) / 400 + (again ? 0.1 : 0) - 0.08 * Math.min(3, q.fool || 0);
  };
  // Mother or father of, or husband or wife of, someone the story names.
  const close = (q, w) => { for (let i = 0; i < w.length; i++) { const id = w[i]; if (id !== q.id && (q.sp === id || q.kids.indexOf(id) >= 0)) return true; } return false; };
  ST.closeKin = close;
  // 0 believes, 1 doubts, 2 refuses. Told by nobody (they saw it), told by one of the story's own people, or about
  // themselves: they know. The simulation reads this. Any change here changes towns: raise ST.SIM.
  ST.stance0 = (q, r, ver, from, again) => {
    const v = r.v[ver]; if (!v || !from || from === q || r.ab.indexOf(from.id) >= 0 || v.w.indexOf(q.id) >= 0 || r.ab.indexOf(q.id) >= 0) return 0;
    if (close(q, v.w)) return 2;
    const c = ST.credence(q, r, ver, from, again), x = ST.hashK(ST.T.seed, q.id, r.i, 'cred');
    const st = x < c - 0.15 ? 0 : x < c ? 1 : 2;
    // Once it is out, nobody doubts it any more; only family can go on refusing it.
    return r.pub ? (st === 2 && kinOf(q, r, ver) ? 2 : 0) : st;
  };
  // What someone who heard it makes of it now.
  ST.stanceOf = (p, r) => (r.no && r.no[p.id] ? 'refuses' : r.dq && r.dq[p.id] ? 'doubts' : 'believes');
  const SEVOF = (r) => (ST.SEV[r.k] || 5);
  const halfHurt = (q, r, ver, rep) => {
    const v = r.v[ver]; if (!v) return; const sev = ST.norm(r.k, q, ST.C.day);
    v.w.forEach((id) => { const s = P(id); if (!s || s === q) return; ST.bump1(q, s, -sev / 2, -sev / 2); if (rep) s.rep = clamp(s.rep - (sev > 0 ? 1 : -1), -100, 100); });
  };
  // Someone who doubted it hears the same story again from someone else.
  ST.rehear = (q, r, ver, from) => {
    if (ST.stance0(q, r, ver, from, 1) !== 0) return;
    delete r.dq[q.id]; if (!Object.keys(r.dq).length) r.dq = null;
    halfHurt(q, r, ver, 1);
  };
  // A refusal: the teller pays for it, and someone not family to the teller may stand up for the one it is about.
  // look: told while the player listens in (view.js): the marks and the feelings, but no event.
  ST.refused = (q, r, ver, from, look) => {
    const T = ST.T; (r.no || (r.no = {}))[q.id] = 1;
    if (!from || from === q || from.d) return;
    ST.bump1(q, from, -8, -10);
    const w = r.v[ver].w, s = P(w.find((id) => id !== q.id && P(id)));
    // One stands up for them in the open, once for each story (r.df): after that, the town knows where they stand.
    if (!look && !r.df && s && !s.d && SEVOF(r) >= 6 && !ST.kin(q, from) && ST.hashK(T.seed, q.id, r.i, 'defend') < 0.3) {
      r.df = 1;
      ST.ev('defend', [q.id, s.id, from.id], { m: ST.coarse ? 1 : 2, c: [r.ev], h: 9 + Math.floor(ST.hashK(T.seed, q.id, r.i, 'dh') * 12), x: { r: r.i }, f: -1 });
    }
  };
  // Anyone family to the people a story names, as ST.kin counts family.
  const kinOf = (q, r, ver) => { const w = r.ab.concat(r.v[ver] ? r.v[ver].w : []); for (let i = 0; i < w.length; i++) { const s = P(w[i]); if (s && s !== q && ST.kin(q, s)) return true; } return false; };
  ST.kinOfStory = kinOf;
  // A story goes public (half the town heard, a confrontation, an arrest, a confession): the doubters believe it now,
  // and so does anyone who refused it, except family, who keep refusing until they die. Whoever believed a wrong version
  // has been taken in (fool). Never rolls.
  ST.goPub = (r) => {
    if (!r || r.pub) return;
    r.pub = 1; ST.X.out(r.ev);
    if (r.dq) { for (const k in r.dq) { const q = P(+k); if (q && !q.d) halfHurt(q, r, r.kn[k], 0); } r.dq = null; }
    if (r.no) {
      for (const k in r.no) { const q = P(+k); if (q && !q.d && kinOf(q, r, r.kn[k])) continue; delete r.no[k]; if (q && !q.d) halfHurt(q, r, r.kn[k], 0); }
      if (!Object.keys(r.no).length) r.no = null;
    }
    if (r.v.length > 1) for (const k in r.kn) { const v = r.v[r.kn[k]]; if (!v || v.tw !== 2 || (r.no && r.no[k])) continue; const q = P(+k); if (q && !q.d) q.fool = Math.min(3, (q.fool || 0) + 1); }
    // An affair the whole town knows about: a husband or wife who would not believe it cannot go on not knowing, and it
    // is dealt with face to face (sim2.js confront).
    if (r.k === 'affair') for (let i = 0; i < r.ab.length; i++) { const a = P(r.ab[i]), q = a && a.sp >= 0 ? P(a.sp) : null; if (q && !q.d && r.kn[q.id] != null) ST.faceIt(q, r, r.kn[q.id], -1); }
  };
  // A husband or wife who would not believe the affair has to face it now (told again by someone else, or it is out):
  // the refusal ends and a confrontation is coming. Never rolls.
  ST.faceIt = (q, r, ver, from) => {
    if (q.cf || !r.no || !r.no[q.id] || r.ab.indexOf(q.id) >= 0) return;
    const v = r.v[ver]; if (!v || v.w.indexOf(q.sp) < 0) return;
    delete r.no[q.id]; if (!Object.keys(r.no).length) r.no = null;
    q.cf = [r.i, from, ver];
  };
  // A false story shown false (slander): whoever believed that version was taken in. Never rolls.
  ST.fooled = (r, ver) => { for (const k in r.kn) { if (r.kn[k] !== ver || (r.no && r.no[k]) || (r.dq && r.dq[k])) continue; const q = P(+k); if (q && !q.d && r.ab.indexOf(q.id) < 0 && r.v[ver].w.indexOf(q.id) < 0) q.fool = Math.min(3, (q.fool || 0) + 1); } };

  // ---------- Grief with a shape (R11) ----------
  // p.gl: up to 4 losses still carried, [dead id, depth, day of the death, 'love' or 'torn']; p.grief stays their sum
  // (other code reads it) and p.why.grief the death behind the deepest. How deep it goes is set where the death happens
  // (ST.die, sim2.js): a husband or wife 200 + 3 a year married, a child 220 + kind + nerve (320 in the middle), a parent 90 + love, a brother or sister
  // 60 + love / 2, a friend 30 + love / 3. Someone on bad terms with the dead (love under -20) grieves torn: half as deep,
  // with guilt. Each loss fades on its own, 1.5% a week (a point at least; faster for the steady, slower for the anxious),
  // a husband, wife, child or parent under 40 only a point a month, and is let go under 10. Never rolls.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const GLMAX = 4;
  // The day of the year a death is remembered on: 29 February on the 28th.
  const doyKey = (day) => { const c = ST.ymd(day); return c.m * 32 + (c.m === 1 && c.d === 29 ? 28 : c.d); };
  // The days looked up: a 29 February looks up nothing (those dates are kept on the 28th).
  const doyLook = (day) => { const c = ST.ymd(day); return c.m === 1 && c.d === 29 ? -1 : c.m * 32 + c.d; };
  ST.doyKey = doyKey;
  // Who has a death to remember on each day of the year, beside the town (never saved), rebuilt when a loss is added or
  // let go.
  const doyMap = (T) => {
    const K = ST.K(T); if (K.doy) return K.doy;
    const m = K.doy = {};
    for (let i = 0; i < T.P.length; i++) {
      const g = T.P[i].gl; if (g) for (let j = 0; j < g.length; j++) { const k = doyKey(g[j][2]), a = m[k] || (m[k] = []); if (a[a.length - 1] !== i) a.push(i); }
      // The day someone got sober is on the same index (S7-A, R16: sober anniversaries, sim10.js).
      const w = T.P[i].why, se = w && w.sober != null && !T.P[i].d ? T.ei[w.sober] : null; if (se) { const k = doyKey(se.d), a = m[k] || (m[k] = []); if (a[a.length - 1] !== i) a.push(i); }
    }
    return m;
  };
  ST.doyMap = doyMap;
  // A loss let go leaves its id on the day (every reader checks the loss itself), so the cache only has to hold every
  // day a rebuild would.
  ST.KCHK.push((T) => { const o = ST.K(T).doy; if (!o) return null; ST.K(T).doy = null; const n = doyMap(T); ST.K(T).doy = o; for (const k in o) for (let i = 1; i < o[k].length; i++) if (o[k][i - 1] >= o[k][i]) return 'the days of the year that bring back a death are out of order'; for (const k in n) if (n[k].some((id) => !o[k] || o[k].indexOf(id) < 0)) return 'the days of the year that bring back a death differ from a rebuild'; return null; });
  // Kept in id order, as a rebuild has them (the day hook makes its moments in that order).
  const glAdd = (T, id, day) => { const m = ST.K(T).doy; if (!m) return; const k = doyKey(day), a = m[k] || (m[k] = []); let i = a.length; while (i > 0 && a[i - 1] > id) i--; if (a[i - 1] !== id) a.splice(i, 0, id); };
  ST.doyAdd = glAdd;
  // The sum, and the death behind the deepest loss.
  const glUpd = (p) => {
    const g = p.gl; if (!g) return;
    let s = 0, top = null; for (let i = 0; i < g.length; i++) { s += g[i][1]; if (!top || g[i][1] > top[1]) top = g[i]; }
    p.grief = s; const d = top ? ST.T.P[top[0]] : null; if (d && d.dEv && ST.T.ei[d.dEv]) p.why.grief = d.dEv;
  };
  ST.griefMax = (p) => { let m = 0; const g = p.gl; if (g) for (let i = 0; i < g.length; i++) if (g[i][1] > m) m = g[i][1]; return m; };
  // How deep one loss still goes (a town from before S2 has only the sum).
  ST.griefFor = (p, id) => { const g = p.gl; if (!g) return p.grief || 0; for (let i = 0; i < g.length; i++) if (g[i][0] === id) return g[i][1]; return 0; };
  ST.grieve = (o, dead, depth, e) => {
    if (!o || o.d || o === dead) return;
    const T = ST.T, a = o.r[dead.id] ? o.r[dead.id][0] : 0;
    let k = 'love';
    if (a < -20) { k = 'torn'; depth /= 2; if (o.why.guilt == null) o.why.guilt = e; }
    depth = Math.round(depth); if (depth < 10) return;
    const g = o.gl || (o.gl = []);
    for (let i = 0; i < g.length; i++) if (g[i][0] === dead.id) { if (depth > g[i][1]) g[i][1] = depth; glUpd(o); return; }
    g.push([dead.id, depth, ST.C.day, k]);
    if (g.length > GLMAX) { let lo = 0; for (let i = 1; i < g.length; i++) if (g[i][1] < g[lo][1]) lo = i; g.splice(lo, 1); }
    X.hold(e); glUpd(o); glAdd(T, o.id, ST.C.day);
  };
  // A town saved before S2 kept one number: it becomes one loss, the death in p.why.grief, at its depth.
  const lazyGl = (p) => {
    const T = ST.T, e = p.why.grief != null ? T.ei[p.why.grief] : null; if (!e || e.k !== 'death') return false;
    const d = T.P[e.w[0]]; if (!d || d === p) return false;
    p.gl = [[d.id, Math.round(p.grief), e.d, 'love']]; X.hold(e.i); glAdd(T, p.id, e.d); return true;
  };
  // Husband and wife grieving the same child, one far deeper than the other (over 100, and more than half as deep again):
  // the death of that child, else -1. Pure.
  ST.griefGap = (p, s) => {
    if (!p || !s || !p.gl || !s.gl) return -1;
    const T = ST.T;
    for (let i = 0; i < p.gl.length; i++) {
      const id = p.gl[i][0]; if (p.kids.indexOf(id) < 0 || s.kids.indexOf(id) < 0) continue;
      for (let j = 0; j < s.gl.length; j++) { const a = p.gl[i][1], b = s.gl[j][1], hi = a > b ? a : b, lo = a > b ? b : a; if (s.gl[j][0] !== id || hi <= 100 || hi < lo * 1.5) continue; const d = T.P[id]; return d && d.dEv && T.ei[d.dEv] ? d.dEv : -1; }
    }
    return -1;
  };
  // Every week, every age (children's grief fades too). Before the mood's own weekly pull, which reads the sum.
  ST.hook('weekAll', (p) => {
    if (!p.grief) return;
    const T = ST.T;
    if (!p.gl && !lazyGl(p)) { const v = p.grief - Math.max(1, Math.round(p.grief * 0.015)); p.grief = v < 10 ? 0 : v; return; }
    const g = p.gl; let drop = false;
    // A husband or wife, a child or a parent is never quite let go: under 40 it fades a point a month, so the day still
    // comes round for years.
    const slow = (((ST.C.day / 7) | 0) + p.id) % 4 !== 0;
    // A steady person gets back on their feet sooner (2% a week), an anxious one later (1%); 1.5% in the middle.
    const rate = 0.02 - p.t[TR.nerve] / 10000;
    for (let i = g.length - 1; i >= 0; i--) {
      const x = g[i], id = x[0];
      if (x[1] < 40 && slow && (id === p.wid || id === p.sp || p.kids.indexOf(id) >= 0 || p.pa.indexOf(id) >= 0)) continue;
      const v = x[1] - Math.max(1, Math.round(x[1] * rate)); if (v < 10) { g.splice(i, 1); drop = true; } else x[1] = v;
    }
    if (drop && !g.length) { p.gl = null; p.grief = 0; return; }
    // The grief gap: every week their love for each other slips a point.
    if (p.sp >= 0 && p.id < p.sp) {
      const s = T.P[p.sp];
      if (s && !s.d && ST.griefGap(p, s) > 0) { const a = p.r[s.id], b = s.r[p.id]; if (a && a[0] > -100) a[0]--; if (b && b[0] > -100) b[0]--; }
    }
    glUpd(p);
  });
  // Is today, for them, the day someone they still grieve died (a year or more ago, buried here)? Pure (whereIs reads it).
  ST.annivOn = (p, day, T0) => {
    const T = T0 || ST.T, g = p.gl; if (!g) return null;
    const k = doyLook(day); if (k < 0) return null;
    const ids = doyMap(T)[k]; if (!ids || ids.indexOf(p.id) < 0) return null;
    for (let i = 0; i < g.length; i++) { if (day - g[i][2] < 300 || doyKey(g[i][2]) !== k) continue; const d = T.P[g[i][0]]; if (d && d.bur) return g[i]; }
    return null;
  };
  // The day hook: on the date, the grief comes back (30 deeper for a week); in play, up to the grave in the afternoon.
  ST.hook('day', (C) => {
    const T = ST.T, m = doyMap(T), k = C.m === 1 && C.d === 29 ? -1 : C.m * 32 + C.d, k7 = doyLook(C.day - 7);
    const ids = k >= 0 ? m[k] : null, ids7 = k7 >= 0 ? m[k7] : null;
    if (ids) for (let n = 0; n < ids.length; n++) {
      const p = T.P[ids[n]], g = p.gl; if (!g || p.d) continue;
      for (let i = 0; i < g.length; i++) {
        if (C.day - g[i][2] < 300 || doyKey(g[i][2]) !== k) continue;
        g[i][1] += 30; glUpd(p);
        if (ST.coarse || p.aw || p.out || C.day - p.b < 3652) continue;
        const d = T.P[g[i][0]], cem = d && d.bur && d.dEv && T.ei[d.dEv] ? ST.firstLot('cemetery') : null;
        if (cem) ST.ev('anniv', [p.id, d.id], { m: 1, p: cem.i, h: 16, c: [d.dEv], x: { n: Math.round((C.day - g[i][2]) / 365.25) } });
      }
    }
    if (ids7) for (let n = 0; n < ids7.length; n++) {
      const p = T.P[ids7[n]], g = p.gl; if (!g || p.d) continue;
      for (let i = 0; i < g.length; i++) if (C.day - 7 - g[i][2] >= 300 && doyKey(g[i][2]) === k7) { g[i][1] = Math.max(10, g[i][1] - 30); glUpd(p); }
    }
    // The creek coming up in spring (four wet days in a row) brings the flood back to whoever lived through one.
    const w = T.wx; if (w && w.wet === 4 && C.m >= 2 && C.m <= 5) X.recall('flood', -1);
  });

  // ---------- Memories that come back (R11) ----------
  // A memory's strength (ST.memStr, sim1.js) fades week by week; a new flood or a new accident at the mill brings back
  // the old ones of the same kind, full strength again (m[2], the day), and with them the feeling: afraid again when the
  // creek rises. Never rolls.
  X.recall = (kind, skip) => {
    const T = ST.T, day = T.day, K = ST.K(T);
    // Nobody can remember a kind the record no longer holds (a quick look, kept until the next event).
    // (One event of the kind still on record is remembered beside the town; the record is searched again only once it
    // is gone, or when nothing of the kind was found and events have been made since.)
    const rk = K.rk || (K.rk = {}), seen = rk[kind];
    if (!seen || (seen[2] ? !(T.ei[seen[2]] && T.ei[seen[2]].k === kind) : seen[0] !== T.eid || seen[1] !== T.E.length)) { let n = 0; for (let i = 0; i < T.E.length; i++) if (T.E[i].k === kind) { n = T.E[i].i; break; } rk[kind] = [T.eid, T.E.length, n]; }
    if (!rk[kind][2]) return;
    for (let n = 0; n < T.live.length; n++) {
      const p = T.P[T.live[n]], m = p.mem; if (!m) continue;
      for (let i = 0; i < m.length; i++) {
        const x = m[i]; if (x[0] === skip) continue; const e = T.ei[x[0]]; if (!e || e.k !== kind) continue;
        if (x.length < 3) x.push(day); else x[2] = day;
        if (x[1]) { const v = Math.round(p.md + x[1] * 6) | 0; p.md = v < -100 ? -100 : v > 100 ? 100 : v; }
        if (K.fear) delete K.fear[p.id];
      }
    }
  };
  ST.hook('ev', (e) => { if (e.k === 'millaccident' || e.k === 'flood') X.recall(e.k, e.i); });

  // ---------- Why she's like this: fears (D14) ----------
  // A memory of a flood, a fire, a wreck or an accident at the mill that was among the worst of their life (feel -3) and
  // still strong (over 40) leaves a fear: of the water, of fire, of the road, of the mill. So does the death of someone
  // close in one ("afraid of the road since Dad died on the county road"). It fades with the memory.
  // Pure; kept per person beside the town until it would change (and dropped when a memory comes back).
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const FEARK = { flood: 'water', drowning: 'water', fire: 'fire', crash: 'road', millaccident: 'mill', dogbite: 'dog' };
  ST.FEARK = FEARK;
  const NOF = [], DEATHF = (c) => (!c ? null : c === 'the flood' ? 'water' : c === 'the fire' ? 'fire' : c === 'an accident at the mill' ? 'mill' : /wreck/.test(c) ? 'road' : null);
  // The cache keeps the day the answer would next change (the first day a counted memory falls to 40), so it always
  // gives what a fresh look would, whichever day filled it (a reopened save, the run-ahead copy, a screen).
  ST.fears = (p) => {
    const T = ST.T, m = p.mem; if (!m || !m.length) return NOF;
    const K = ST.K(T), c = K.fear || (K.fear = {}), last = m[m.length - 1][0], o = c[p.id];
    if (o && T.day < o[0] && o[1] === m.length && o[2] === last) { const f = o[3]; let ok = true; for (let i = 0; i < f.length; i++) if (!T.ei[f[i][1]]) { ok = false; break; } if (ok) return f; }
    let out = NOF, until = Infinity;
    for (let i = m.length - 1; i >= 0; i--) {
      const x = m[i]; if (x[1] > -3) continue; const e = T.ei[x[0]]; if (!e) continue; const f = FEARK[e.k] || (e.k === 'death' && e.x ? DEATHF(e.x.c) : null);
      if (!f || ST.memStr(x, T.day) <= 40) continue;
      const end = (x[2] || e.d) + 14 * (-x[1] * 30 + e.m * 10 - 40); if (end < until) until = end; // ST.memStr: a point every two weeks for these
      if (out !== NOF && out.some((y) => y[0] === f)) continue;
      if (out === NOF) out = []; out.push([f, e.i]);
    }
    c[p.id] = [until, m.length, last, out];
    return out;
  };
  ST.fearOf = (p, k) => { const f = ST.fears(p); for (let i = 0; i < f.length; i++) if (f[i][0] === k) return f[i][1]; return 0; };

  // ---------- People change (R13) ----------
  // X.shift moves one trait (kept from 2 to 98) after something that would change a person, and writes it down:
  // p.chg, up to 6 [trait, how much, the event]. Called from prison, a first grandchild, a deadly wreck, getting sober,
  // being widowed, losing a child, getting well, a wrong conviction and finding out the truth about an affair.
  X.shift = (p, ti, d, e) => {
    if (!p || p.d) return;
    const v = p.t[ti], n = clamp(Math.round(v + d), 2, 98); if (n === v) return;
    p.t[ti] = n; const c = p.chg || (p.chg = []);
    c.push([ti, n - v, e != null && e > 0 && ST.T.ei[e] ? e : -1]); if (c.length > 6) c.shift();
    if (e > 0) X.hold(e);
  };
  // A first grandchild softens a grandparent: calmer (temper -4) and a little kinder (+2; at +5 it warmed the old
  // marriages enough to take a tenth of the town's divorces away, and with them the homes that fall behind).
  ST.hook('born', (kid) => {
    const T = ST.T;
    for (let i = 0; i < 2; i++) {
      const par = kid.pa[i] >= 0 ? T.P[kid.pa[i]] : null; if (!par) continue;
      for (let j = 0; j < 2; j++) {
        const g = par.pa[j] >= 0 ? T.P[par.pa[j]] : null; if (!g || g.d || g.aw) continue;
        let n = 0; for (let k = 0; k < g.kids.length && n < 2; k++) { const c = T.P[g.kids[k]]; if (c) n += c.kids.length; }
        if (n === 1 && kid.bEv > 0) { X.shift(g, TR.kind, 2, kid.bEv); X.shift(g, TR.temper, -4, kid.bEv); }
      }
    }
  });
  // Getting older, without anything happening: a temper cools after 45 (0.4 a year), a person sets in their ways after 50
  // (0.3 a year), in whole points on the years the tenths add up. Never rolls.
  ST.hook('year', () => {
    const T = ST.T, day = T.day;
    for (let n = 0; n < T.live.length; n++) {
      const p = T.P[T.live[n]], a = (day - p.b) / 365.25; if (a < 46) continue;
      if (Math.floor((a - 45) * 0.4) > Math.floor((a - 46) * 0.4) && p.t[TR.temper] > 2) p.t[TR.temper]--;
      if (a >= 51 && Math.floor((a - 50) * 0.3) > Math.floor((a - 51) * 0.3) && p.t[TR.trad] < 98) p.t[TR.trad]++;
    }
  });

  // ---------- The low stretch as an illness (R12) ----------
  // p.low is the day a low stretch began (0 when there is none) and p.lw how bad it is, 1 to 3. Each month it gets worse
  // while its causes last (out of work, a grief over 150, a divorce under a year old, a mood under -50) and eases with
  // support (two people who love them seen in the last month, a job, a mood above 0; time, after nine months and two
  // years): a month at a time, worse half the time and better a quarter of the time. Three years at most. Someone close may notice (a husband or wife, the best friend, a brother or sister, warm and outgoing enough):
  // the doctor, the pastor or an afternoon out, or, for a drinker, more drink. At its worst with nobody noticing for three
  // months: some weeks in the hospital in Milford. When it reaches 0 it lifts.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const okE = (T, x) => x != null && x > 0 && !!T.ei[x];
  const warmSeen = (p, day) => { let n = 0; const T = ST.T; for (const k in p.r) { const r = p.r[k]; if (r[0] > 50 && day - r[3] <= 30) { const o = T.P[+k]; if (o && !o.d && !o.aw && ++n >= 2) return n; } } return n; };
  const warm = (o) => o && !o.d && !o.aw && !o.jail && o.t[TR.soc] + o.t[TR.kind] > 110;
  const noticer = (p, T) => {
    if (p.sp >= 0 && !p.sep) { const s = T.P[p.sp]; if (warm(s)) return s; }
    let best = null, bv = 50;
    for (const k in p.r) { const v = p.r[k][0]; if (v > bv) { const o = T.P[+k]; if (o && !o.d && !o.aw && o.hh !== p.hh && !ST.kin(p, o) && (o.b < p.b ? p.b - o.b : o.b - p.b) < 7305) { best = o; bv = v; } } }
    if (best && warm(best)) return best;
    const sb = ST.sibs(p); for (let i = 0; i < sb.length; i++) { const o = sb[i] >= 0 ? T.P[sb[i]] : null; if (o && warm(o) && T.day - o.b > 6574) return o; }
    return null;
  };
  const roleIn = (k, role) => { const l = ST.firstLot(k); if (!l || !l.biz || l.biz.closed) return false; const s = l.biz.staff; for (let i = 0; i < s.length; i++) { const q = ST.T.P[s[i]]; if (q && q.job && q.job.role === role) return true; } return false; };
  // What the one who noticed does about it, one roll among what fits: the doctor (when the clinic has one), the pastor
  // (for someone with faith, when the church has one), or a day out with them (fishing, a drive, the game: what they
  // like); for a drinker, as often as not, a drink together instead.
  function helpFor(p, o, drinkOk) {
    if (drinkOk && p.drink >= 1 && ST.ch(0.5)) return 'drink';
    const ks = [];
    // The Tuesday meeting in the church basement (S7-A, R16), for a drinker or someone deep in the pills, once it meets.
    if ((p.drink >= 2 || p.pill >= 2) && X.group('aa')) ks.push('aa');
    if (roleIn('clinic', 'doctor')) ks.push('doctor');
    if (p.t[TR.faith] > 45 && roleIn('church', 'pastor')) ks.push('pastor');
    if (o.t[TR.soc] > 45) ks.push('outing');
    return ks.length ? ks[ks.length > 1 ? ST.ri(ks.length) : 0] : 'outing';
  }
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C;
    for (let n = 0; n < h.m.length; n++) { const p = T.P[h.m[n]]; if (p.low && !p.d && !p.aw) lowMonth(p, T, C); }
  });
  function lowMonth(p, T, C) {
    const w = p.why;
    if (!p.lw) p.lw = 1;
    if (p.out && p.out[1] === 'hospital' && C.day <= p.out[0]) return;
    let noted = okE(T, w.lownote) && T.ei[w.lownote].d >= p.low, ease = 0;
    // What it began with (a town from before S2 may not have it on record: then what weighs on them most).
    const root = okE(T, w.low) ? w.low : ST.strainCause(p);
    if (!noted && root > 0 && C.day - p.b >= 6574) {
      const o = noticer(p, T);
      if (o && ST.ch(0.25 + (p.hh >= 0 && T.H[p.hh].an.length && ST.petBond(p, 'dog') > 60 ? 0.1 : 0))) { // (S13-C, D47: the dog knows, and somebody sees that it does)
        const k = helpFor(p, o, true);
        const e = ST.ev('noticed', [o.id, p.id], { m: 2, c: [root], x: { s: 1, help: k }, f: 1 });
        w.lownote = e; w.lowhelp = e; noted = true; p.lwm = 0; ST.bump(o, p, 4, 4);
        if (k === 'drink') { p.drink = Math.min(3, p.drink + 1); if (p.drink >= 2 && p.why.drinking == null) p.why.drinking = e; } else ease = k === 'doctor' ? 2 : 1;
        if (k === 'aa') { if (ST.bottom) ST.bottom(p, e); if (X.aaHelp) X.aaHelp(p); }
      }
    }
    const yrs = C.day - p.low;
    const cause = (p.st === 'jobless' ? 1 : 0) + (ST.griefMax(p) > 150 ? 1 : 0) + (okE(T, w.divorce) && C.day - T.ei[w.divorce].d < 365 ? 1 : 0) + (p.md < -50 ? 1 : 0);
    const sup = (warmSeen(p, C.day) >= 2 ? 1 : 0) + (p.job ? 1 : 0) + (p.md > 0 ? 1 : 0) + (p.hh >= 0 && T.H[p.hh].an.length && ST.petBond(p) > 60 ? 1 : 0) /* (an animal that needs them up in the morning, S13-C, D47) */ + (yrs > 270 ? 1 : 0) + (yrs > 730 ? 1 : 0);
    let d = -ease;
    if (sup > cause) { if (ST.ch(0.25)) d -= 1; } else if (cause > sup && ST.ch(0.5)) d += 1;
    const lw = clamp(p.lw + d, 0, 3);
    // Three years is as long as one lasts.
    if (lw === 0 || yrs > 1095) { lifted(p, T); return; }
    p.lw = lw;
    if (lw < 3 || noted) { p.lwm = 0; return; }
    if (++p.lwm < 3 || root < 0) return;
    const e = ST.ev('hospital', [p.id], { m: 2, c: [root], x: { s: 1 }, f: -1 });
    ST.setOut(p, C.day + 14 + ST.ri(17), 'hospital'); p.lw = 2; p.lwm = 0; w.lowhelp = e;
    ST.T.ei[e].x.u = p.out[0]; // (the day home again, for who brings the soup, S7-B)
  }
  // Home again after years away with a low stretch from before they left still on them (S20 PREP): it passed out there, long since.
  ST.lowOver = (p) => { if (p.low && ST.C.day - p.low > 1095) { p.low = 0; p.lw = 0; p.lwm = 0; delete p.why.lownote; delete p.why.lowhelp; } };
  function lifted(p, T) {
    const w = p.why, cz = okE(T, w.lowhelp) && T.ei[w.lowhelp].d >= p.low ? w.lowhelp : p.job && okE(T, w.job) && T.ei[w.job].d >= p.low ? w.job : w.low;
    if (okE(T, cz)) { const e = ST.ev('lifted', [p.id], { m: ST.coarse ? 1 : 2, c: [cz], f: 2 }); if (p.hh >= 0 && T.H[p.hh].an.length && ST.petBond(p) > 60) w.lifted = X.hold(e); } // (S13-C: kept for a year when an animal helped them through, 'tippedback', sim15.js)
    // in the town's past, kept only when something cites it (the save stays small)
    p.low = 0; p.lw = 0; p.lwm = 0; p.n[3] = Math.min(100, p.n[3] + 15); delete w.lownote; delete w.lowhelp;
  }

  // ---------- Moods with momentum (R10) ----------
  // p.md runs from -100 to 100. The set point is worked out, never stored: kind and outgoing people bounce back high,
  // anxious and hot-headed ones low. The simulation reads this. Any change here changes towns: raise ST.SIM.
  ST.setPoint = (p) => { const t = p.t; return clamp((t[TR.kind] + t[TR.soc] - t[TR.nerve] - t[TR.temper]) / 2, -40, 40); };
  // Needs that stand at MDMID on average leave the mood at the set point (the plan's 50, moved to where the town's
  // needs really stand, so the average mood of the living sits near +20 and not +30).
  ST.MDMID = 65;
  // Every week, every age: the mood drifts back toward the set point plus how the person's needs stand; a steady person
  // comes back faster. (ST.mem adds each new memory's feeling, sim1.js.)
  ST.hook('weekAll', (p) => {
    const far = ST.C.far; if (far && ((ST.C.day / 7) | 0) + p.id & 1) return; // (the far past: two weeks at once)
    const n = p.n, t = p.t, T = ST.T;
    // Grief, illness and a low stretch hold the mood down while they last (the needs alone don't carry them).
    // So do the things that go on and on: out of work, drinking hard or deep in the pills, strain, a marriage gone cold.
    // (Written out without helpers: this runs for everyone every week.)
    let sp = (t[0] + t[1] - t[6] - t[2]) / 2; if (sp < -40) sp = -40; else if (sp > 40) sp = 40;
    let tg = sp + (n[0] + n[1] + n[2] + n[3] + n[4]) / 5 - ST.MDMID;
    const g = p.grief; if (g > 40) tg -= g > 200 ? 40 : (g - 40) / 4;
    if (p.ill) tg -= 15;
    if (p.low) tg -= 10 + 10 * p.lw;
    if (p.st === 'jobless') tg -= 15;
    if (p.drink >= 2 || p.pill >= 2) tg -= 10;
    if (p.sx > 40) tg -= (p.sx - 40) / 2.4; // at most 25
    if (p.bd !== null && p.bd[0] < 55) tg -= 3; // short of sleep (S16-A, D3)
    if (p.sp >= 0 && !p.sep) { const r = p.r[p.sp]; if (r && r[0] < 0) tg -= 10; }
    if (p.hh >= 0 && T.H[p.hh].an.length && T.day - p.b >= 6574 && ST.petBond(p) > 60) tg += 4; // an animal that loves them (S13-C, D47)
    // (| 0: a whole number, never -0, so the field stays a small integer for the engine: people stay fast.)
    const md = p.md, w = 0.25 - t[6] / 600, v = Math.round(md + (tg - md) * (far ? w * (2 - w) : w)) | 0;
    if (v !== md) p.md = v < -100 ? -100 : v > 100 ? 100 : v;
  });
  // Two years of moods, one letter a month (A is -100, Z is 100), for the mood line on a person's page, from 13 on.
  // Written in play and in the last year of the town's past (the save stays small). Never read by the simulation.
  ST.MDH = 24;
  ST.mdChar = (md) => String.fromCharCode(65 + Math.round((md + 100) / 8));
  ST.mdVal = (c) => (c.charCodeAt(0) - 65) * 8 - 100;
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C; if (ST.coarse && C.day < T.start - 380) return;
    for (let i = 0; i < h.m.length; i++) { const p = T.P[h.m[i]]; if (C.day - p.b < 4748) continue; const c = ST.mdChar(p.md), s = p.mdh; p.mdh = s.length >= ST.MDH ? s.slice(s.length - ST.MDH + 1) + c : s + c; }
  });

  // Someone away from town keeps no mood line: it would show old months as the latest when they come back (and the save
  // stays small). A cheap pass over everyone once a month.
  ST.hook('month', () => { const P0 = ST.T.P; for (let i = 0; i < P0.length; i++) { const p = P0[i]; if (p.aw && p.mdh) p.mdh = ''; } });

  // ---------- Strain and breaking points (R15) ----------
  // p.sx, 0 to 100, for grown-ups. It builds on an honest person carrying a secret, an owner whose shop has lost money
  // three months running, the jobless, a shy council member, a household behind on the bills, and a kind foreman made
  // to hand out the slips (sim3.js);
  // a circle meeting that week, faith, a warm marriage and a hobby ease it (by at most half while the cause lasts). At 60, 80 and 95 (each once until it falls
  // under 20, p.sxm) something gives, in a way that fits the person and not the same way twice; after it, 40 less.
  const TH = [60, 80, 95];
  // The secret is still a secret, and theirs.
  const secret = (p) => { const r = p.sec >= 0 ? ST.T.R[p.sec] : null; return r && !r.pub && !r.dead && !r.old && r.ab.indexOf(p.id) >= 0 ? r : null; }; // (S6-A: old talk weighs no more than talk that died down did)
  ST.strainSecret = secret;
  // A shy council member's seat: the election (or the appointment) that put them there, newest first. Only looked up
  // when a break or a worry needs it (rare), so a walk back through the record is cheap enough.
  const seatEv = (p) => {
    const T = ST.T; if (T.council.seats.indexOf(p.id) < 0) return -1;
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((e.k === 'election' || e.k === 'seat') && e.w.indexOf(p.id) >= 0) return e.i; }
    return -1;
  };
  // What weighs on them most: the kept event a break cites. Else the newest bad memory of something that happened to
  // them or to their own family (never somebody else's trouble); else nothing, and a break passes quietly.
  // The simulation reads this. Any change here changes towns.
  ST.strainCause = (p) => {
    const T = ST.T, w = p.why, ok = (x) => (x != null && x > 0 && T.ei[x] ? x : -1);
    const r = secret(p), own = p.job && p.job.role === 'owner' ? T.L[p.job.pl].biz : null;
    const h = p.hh >= 0 ? T.H[p.hh] : null;
    const list = [w.strain, w.guilt, r && p.t[TR.honest] > 60 ? r.ev : -1, own && own.red >= 3 ? w.biz : -1, p.st === 'jobless' ? w.jobless : -1, h && h.sav < 0 ? h.why.broke : -1, ST.caringNow && ST.caringNow(p) ? w.caring : -1];
    for (let i = 0; i < list.length; i++) if (ok(list[i]) > 0) return list[i];
    if (p.t[TR.soc] < 35) { const se = seatEv(p); if (se > 0) return se; }
    const m = p.mem;
    if (m) for (let i = m.length - 1; i >= 0; i--) {
      if (m[i][1] > -2) continue; const e = T.ei[m[i][0]]; if (!e) continue;
      for (let j = 0; j < e.w.length; j++) { const id = e.w[j]; if (id === p.id || id === p.sp || p.kids.indexOf(id) >= 0 || p.pa.indexOf(id) >= 0) return e.i; }
    }
    return -1;
  };
  // A circle that meets this week: weekly ones every week, a first-of-the-month one in the month's first week, and only
  // in its months (D.GROUPS). Never rolls.
  const meetsWeek = (g) => { const d = ST.D.GROUPS[g.k]; if (!d) return false; const c = ST.ymd(ST.C.day); if (d.mo && d.mo.indexOf(c.m) < 0) return false; return !d.first || c.d <= 7; };
  ST.hook('week', (p) => {
    let wk = 1; if (ST.C.far) { if (((ST.C.day / 7) | 0) + p.id & 1) return; wk = 2; } // (the far past: two weeks at once)
    const T = ST.T, t = p.t; let d = 0;
    if (t[TR.honest] > 60 && ((p.afr != null && p.afr >= 0) || secret(p) || p.why.guilt != null)) d += 2;
    if (p.job) { if (p.job.role === 'owner') { const b = T.L[p.job.pl].biz; if (b && b.red >= 3) d += 2; } } else if (p.st === 'jobless') d += 1;
    if (t[TR.soc] < 35 && T.council.seats.indexOf(p.id) >= 0) d += 1;
    // Behind on the bills, with the town knowing it (the household broke, still in the red).
    { const h = p.hh >= 0 ? T.H[p.hh] : null; if (h && h.sav < 0 && okE(T, h.why.broke) && ST.C.day - p.b > 9131) d += 1; }
    // Afraid of the mill since the accident, and working there (D14).
    if (p.job && p.job.pl === T.millId && p.mem && ST.fearOf(p, 'mill')) d += 1;
    // Looking after a mother or father, or a husband or wife (S7-B, R32: the caregiver, sim10.js).
    if (p.why.caring != null && ST.careLoad) d += ST.careLoad(p);
    if (p.hh >= 0 && T.H[p.hh].m.length > 4 && ST.crowded(T.H[p.hh])) d += 1; // too many under one roof (S15-A, D81)
    if (!d && !p.sx) return;
    let f = 0;
    if (p.g) for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && !(g.sk && g.sk[p.id]) && meetsWeek(g)) { f += 2; break; } }
    if (t[TR.faith] > 60) f += 1;
    if (p.sp >= 0 && p.r[p.sp] && p.r[p.sp][0] > 50) f += 1;
    if (p.hb && ST.anyHb(p)) f += 1;
    // While the cause lasts, what eases it takes off at most half the week's rise (whole points); once the cause is
    // gone it all comes off, and time alone takes off one a week.
    d = d ? d - Math.floor(Math.min(f, d) / 2) : -(f || 1);
    const sx = clamp(p.sx + d * wk, 0, 100); p.sx = sx;
    // A stretch of strain ends only when it has nearly gone (under 20): until then each mark breaks once, and each way
    // of breaking comes at most once (p.sxm: bits 0-2 the marks, bits 3-7 the ways used). A cause that never lets up
    // breaks them at most three times, then they carry it, under a lot of strain.
    if (sx < 20) { if (p.sxm) p.sxm = 0; return; }
    for (let i = 0; i < 3; i++) if (sx >= TH[i] && !(p.sxm & (1 << i))) { p.sxm |= 1 << i; snap(p); return; }
  });
  const WAYS = ['outburst', 'brokedown', 'binge', 'walkedoff', 'confessed'];
  // Something gives. One roll among the ways that fit the person (and that they have not broken in yet this stretch),
  // in a fixed order.
  function snap(p) {
    const T = ST.T, C = ST.C, t = p.t, cz = ST.strainCause(p);
    p.sx = Math.max(0, p.sx - 40);
    if (cz < 0) return; // nothing on record to name: it passes quietly
    const r = secret(p), wc = (T.cases || []).find((c) => c.wrong && !c.fixed && c.cu === p.id);
    const ways = [], used = (k) => p.sxm & (8 << WAYS.indexOf(k));
    if (t[TR.temper] > 65 && !used('outburst')) ways.push('outburst');
    if (t[TR.nerve] < 35 && !p.low && !used('brokedown')) ways.push('brokedown');
    if (p.drink >= 1 && p.drink < 3 && !p.dry && !used('binge')) ways.push('binge');
    if (t[TR.amb] > 65 && p.job && p.job.role !== 'owner' && C.day - p.job.since > 365 && !used('walkedoff')) ways.push('walkedoff'); // not from a job just started
    if (t[TR.honest] > 70 && (r || wc) && !used('confessed')) ways.push('confessed');
    // None of those fits well: a short temper a little over the middle still flares, a nerve a little under it gives.
    if (!ways.length) { if (t[TR.temper] > 50 && !used('outburst')) ways.push('outburst'); else if (t[TR.nerve] < 50 && !p.low && !used('brokedown')) ways.push('brokedown'); }
    if (!ways.length) return; // nothing in them breaks: it passes quietly
    const k = ways.length > 1 ? ways[ST.ri(ways.length)] : ways[0];
    p.sxm |= 8 << WAYS.indexOf(k);
    delete p.why.strain;
    if (k === 'outburst') {
      const seat = T.council.seats.indexOf(p.id) >= 0, hall = seat ? T.L.find((l) => l.k === 'hall') : null, pl = hall ? hall.i : p.rt && p.rt[0] ? p.rt[0][0] : -1;
      ST.ev('outburst', [p.id], { m: ST.coarse ? 1 : 2, p: pl, c: [cz], x: { seat: seat ? 1 : 0 }, f: -1 }); p.rep = clamp(p.rep - 3, -100, 100);
    } else if (k === 'brokedown') {
      p.low = C.day; p.lw = 2; p.why.low = ST.ev('brokedown', [p.id], { m: 2, c: [cz], x: { s: 1 }, f: -2 });
    } else if (k === 'binge') {
      p.drink = Math.min(3, p.drink + 1); const e = ST.ev('binge', [p.id], { m: 2, c: [cz], f: -2 }); if (p.drink >= 2 && p.why.drinking == null) p.why.drinking = e;
    } else if (k === 'walkedoff') {
      const pl = p.job.pl, e = ST.ev('walkedoff', [p.id], { m: 2, p: pl, c: [cz], x: { role: p.job.role, yrs: Math.round((C.day - p.job.since) / 365) }, f: -2 });
      ST.unhire(p); p.st = 'jobless'; p.jl = C.day; p.why.jobless = e; p.n[3] = Math.max(5, p.n[3] - 20);
    } else if (wc && !r) X.confessCase(wc, cz);
    else {
      const other = r.ab.find((id) => id !== p.id && P(id) && !P(id).d), e = ST.ev('confessed', other != null ? [p.id, other] : [p.id], { m: 3, c: [cz, r.ev], x: { k: r.k, r: r.i }, f: -1 });
      ST.goPub(r);
      // A husband or wife hears it from them, and it is dealt with face to face.
      if (r.k === 'affair' && p.sp >= 0 && here(P(p.sp)) && P(p.sp).id !== other) ST.learn(P(p.sp), r, 0, p);
      p.rep = clamp(p.rep + (r.k === 'affair' ? -4 : 2), -100, 100); ST.X.hold(e);
    }
  }
  // A kind foreman made to hand out the slips (sim3.js, each round of layoffs).
  ST.strainLayoff = (b, e) => { for (let i = 0; i < b.staff.length; i++) { const f = P(b.staff[i]); if (f && f.job && (f.job.role === 'foreman' || f.job.role === 'supervisor') && f.t[TR.kind] > 60) { f.sx = Math.min(100, f.sx + 15); f.why.strain = e; } } };

  // ---------- Pills after the injury (R43) ----------
  // A bad back or a hand hurt at the mill, in the years the doctors handed out pain pills freely (WY.pills, from 1996),
  // can start someone on them: p.pill, 1 to 3, how deep they are in. Week by week (grown-ups) it gets worse with a low
  // mood, pain that doesn't go away and drink, and better with a husband or wife who loves them and children at home;
  // someone close may notice (the same people who notice a low stretch) and get them help, and they may come off them
  // ('clean'). At 3 the job goes, and the money; once in a long while it kills them. Before 2014 the town is told it was
  // the heart (the true cause is kept on the death, x.od 1, for Only you know); from 2014 half are called what they were
  // (x.od 2, in the paper). The simulation reads this. Any change here changes towns: raise ST.SIM.
  const pillsOf = (day) => ST.WY(ST.year(day)).pills || 0;
  ST.pillsOf = pillsOf;
  // Called by body() (sim4.js) when a bad back or a mill hand starts, with the event that names it.
  X.pillStart = (p, e) => {
    const C = ST.C, w = pillsOf(C.day);
    if (p.pill || p.d || !(w > 0) || !okE(ST.T, e) || ST.age(p, C.day) < 18 || !ST.ch(0.25 * w * (ST.painAim(ST.T, p, C.day, 1) > 50 ? 1.4 : 1))) return; // (it hurts that much: S16-A, D3)
    p.pill = 1; X.hold(e);
    p.why.pills = ST.ev('painpills', [p.id], { m: 2, c: [e], x: { s: 1 }, f: -2 });
  };
  // Pain that doesn't go away.
  const PAIN = ['back', 'hand', 'arth', 'knees'];
  const inPain = (p) => { for (let i = 0; i < PAIN.length; i++) if (X.hasCond(p, PAIN[i])) return true; return false; };
  const kidsHome = (p) => { const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : null; if (!h) return false; for (let i = 0; i < h.m.length; i++) { const k = T.P[h.m[i]]; if (k.pa.indexOf(p.id) >= 0 && ST.C.day - k.b < 6574) return true; } return false; };
  ST.hook('week', (p) => { if (p.pill && !p.d && !p.aw) pillWeek(p); });
  function pillWeek(p) {
    const T = ST.T, C = ST.C, w = p.why, sp = p.sp >= 0 && !p.sep ? T.P[p.sp] : null;
    const push = (p.md < -30 ? 1 : 0) + (inPain(p) ? 1 : 0) + (p.drink >= 1 ? 1 : 0) + (ST.sore(p) ? 1 : 0); // (S16-A: pain over 50)
    const pull = (sp && !sp.d && p.r[sp.id] && p.r[sp.id][0] > 50 ? 1 : 0) + (kidsHome(p) ? 1 : 0);
    const root = okE(T, w.pills) ? w.pills : -1;
    // Someone close notices, once a month at most: the doctor, the pastor, or an afternoon away from it.
    let helped = okE(T, w.pillhelp) && C.day - T.ei[w.pillhelp].d < 365;
    if (!helped && p.pill >= 2 && root > 0 && (((C.day / 7) | 0) + p.id) % 4 === 0) {
      const o = noticer(p, T);
      if (o && ST.ch(0.2)) {
        const k = helpFor(p, o, false);
        w.pillhelp = ST.ev('noticed', [o.id, p.id], { m: 2, c: [root], x: { s: 1, help: k, pill: 1 }, f: 1 }); helped = true; ST.bump(o, p, 3, 4);
        if (k === 'aa' && X.aaHelp) X.aaHelp(p);
      }
    }
    // Coming off them.
    if (ST.ch(0.0008 + pull * 0.0015 + (helped ? 0.015 : 0) + (ST.aaOf && ST.aaOf(T, p) ? 0.004 : 0))) { // (the Tuesday meeting, S7-A)
      const cz = helped ? w.pillhelp : root;
      if (okE(T, cz)) { const e = ST.ev('clean', [p.id], { m: 2, c: [cz], x: { s: 1 }, f: 2 }); w.clean = e; }
      p.pill = 0; delete w.pills; delete w.pillhelp; p.n[4] = Math.min(100, p.n[4] + 10); return;
    }
    if (p.pill < 3 && ST.ch(Math.max(0.001, 0.004 + push * 0.007 - pull * 0.003))) p.pill++;
    else if (p.pill > 1 && pull && ST.ch(0.004 * pull)) p.pill--;
    // The worst of it.
    if (p.pill >= 3 && ST.ch(0.003 * pillsOf(C.day) * (ST.TEST.od || 1)) && root > 0) {
      const pub = ST.year(C.day) >= 2014 && ST.ch(0.5);
      const d = ST.die(p, pub ? 'an overdose' : 'a heart attack', [root], pub ? (22 + ST.ri(6)) % 24 : 1 + ST.ri(5));
      const e = d != null ? T.ei[d] : null;
      if (e) { e.x.od = pub ? 2 : 1; if (pub) { e.m = Math.max(e.m, 4); if (!T.flags.od1) { T.flags.od1 = 1; e.x.first = 1; } } }
    }
  }
  // Meth, in the years it came through towns like this one (WY.meth, 1997 to 2015): a household at the trailer park with
  // someone out of work and dishonest (or not very honest and drinking or on the pills) may start cooking it ('cook', secret), money from outside each month, and about
  // once a year the trailer burns ('trailerfire', sim3.js's fire, only that trailer) and the police open a case. h.ck is the
  // cook's event while it goes on.
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C, l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || l.k !== 'trailer') { if (h.ck) ST.kset(h, 'ck').ck = 0; return; }
    const w = ST.TEST.meth || ST.WY(ST.year(C.day)).meth || 0; // ST.TEST.meth: tests/real.js's forced run only
    if (h.ck) {
      const e = T.ei[h.ck], cook = e ? T.P[e.w[0]] : null;
      if (!e || !(w > 0) || !cook || cook.d || cook.aw || cook.hh !== h.i) { ST.kset(h, 'ck').ck = 0; return; }
      ST.mv('in', null, 'h', h, 250, 'cook');
      if (ST.ch(ST.TEST.cookFire ? Math.min(1, ST.TEST.cookFire / 12) : 1 / 12)) { ST.kset(h, 'ck').ck = 0; ST.fireAt(l, 'a meth lab', h, e.i, cook); } // ST.TEST.cookFire: tests/real.js's forced run only
      return;
    }
    if (!(w > 0)) return;
    for (let i = 0; i < h.m.length; i++) {
      const p = T.P[h.m[i]];
      const hn = p.t[TR.honest]; if (p.st !== 'jobless' || !(hn < 30 || (hn < 45 && (p.drink >= 1 || p.pill))) || C.day - p.b < 6574 || !okE(T, p.why.jobless)) continue;
      if (ST.ch(0.03 * w * (ST.TEST.cook || 1))) { ST.kset(h, 'ck').ck = ST.ev('cook', [p.id], { m: 2, p: l.i, c: [p.why.jobless], x: { s: 1 }, f: -2 }); X.hold(h.ck); }
      return;
    }
  });

  // ---------- On their mind (D9) ----------
  // ST.worry(p): the one thing weighing on a grown-up (or a teenager) most this week, with the event behind it, or null:
  // { k, ev, o } (o: the person it is about, when there is one). Kinds: layoff (works at the mill while it is on short
  // weeks or has just laid people off), sick (a husband or wife, a child or a parent who is ill), grief (a loss still
  // deeper than 100), secret (their own: talk about them that has not come out, an affair, guilt, the pills), money (the
  // household is in the red; bills: under $2,500 put by with children at home), staff (the shop they work at is losing
  // money), alone (widowed, living alone), strain (over 50), work (out of work), shop (their shop is losing money), marriage (their
  // husband or wife has gone cold on them), child (a grown child out of work or drinking), health (a condition of their
  // own), crush (a teenager seeing someone), parent (a parent past 75), and the bills for anyone over 40 who owns a house
  // with a mortgage. Pure (banner, PLAN 1.13 rule 8): kept per person for the week beside the town, never saved.
  // Until S6 (R20) and S12 the simulation does not read it; from then on it does, and any change here changes towns.
  const WORRYK = ['layoff', 'sick', 'grief', 'secret', 'money', 'strain', 'work', 'shop', 'marriage', 'child', 'health', 'crush', 'parent', 'mortgage', 'bills', 'staff', 'alone', 'payroll'];
  ST.WORRYK = WORRYK;
  const millWorry = (T, fresh) => {
    const K = ST.K(T), wk = (T.day / 7) | 0; if (!fresh && K.worM && K.worM[0] === wk) return K.worM[1];
    const ml = T.millId >= 0 ? T.L[T.millId] : null, b = ml && ml.biz; let ev = 0;
    if (b && !b.closed) { if (b.sw && T.ei[b.sw]) ev = b.sw; else { const f = T.flags.millShaky; if (f && T.ei[f] && T.day - T.ei[f].d < 365) ev = f; } }
    if (!fresh) K.worM = [wk, ev]; return ev;
  };
  ST.worry = (p) => {
    const T = ST.T; if (!p || p.d || p.aw || p.jail) return null;
    const a = (T.day - p.b) / 365.25; if (a < 13) return null;
    const K = ST.K(T), c = K.wor || (K.wor = {}), wk = (T.day / 7) | 0, o = c[p.id];
    if (o && o[0] === wk) return o[1];
    const w = worryOf(p, T, a); c[p.id] = [wk, w]; return w;
  };
  // The same answer worked out fresh, never kept: for the simulation (ST.awake, sim8.js), so a screen that asked first
  // can never change the town.
  ST.worryNow = (p, T0) => {
    const T = T0 || ST.T; if (!p || p.d || p.aw || p.jail) return null;
    const a = (T.day - p.b) / 365.25; if (a < 13) return null;
    return worryOf(p, T, a, 1);
  };
  // Only whether what weighs on them most is one of the kinds that keep someone up (ST.WAKEW, sim8.js): the same question,
  // left off as soon as nothing further down could change the answer. The weekly look asks it of everybody (sim18.js).
  ST.worryWakes = (p, T) => {
    if (p.d || p.aw || p.jail) return false;
    const a = (T.day - p.b) / 365.25; if (a < 13) return false;
    const w = worryOf(p, T, a, 2); return w !== null && ST.WAKEW[w.k] === 1;
  };
  const ok = (T, x) => (x != null && x > 0 && T.ei[x] ? x : -1);
  // (The heaviest so far, kept outside the function: it is asked for everybody every week, so it makes nothing until the end.)
  let wK = '', wE = -1, wO = -1, wS = 0;
  const put = (k, sc, ev, o) => { if (sc > wS) { wS = sc; wK = k; wE = ev > 0 ? ev : -1; wO = o != null ? o : -1; } };
  const WO = { k: '' }, WOUT = (k) => { WO.k = k; return WO; }; // (for ST.worryWakes, read at once)
  function worryOf(p, T, a, fresh) {
    wK = ''; wS = 0;
    const w = p.why, h = p.hh >= 0 ? T.H[p.hh] : null;
    if (p.job && p.job.pl === T.millId && p.job.role !== 'owner') { const e = millWorry(T, fresh); if (e) put('layoff', 75, e); }
    const nk = p.kids.length, kn = 1 + nk + p.pa.length; // (their husband or wife, the children, the parents)
    for (let i = 0; i < kn; i++) { const id = i === 0 ? (p.sep ? -1 : p.sp) : i <= nk ? p.kids[i - 1] : p.pa[i - 1 - nk], q = id >= 0 ? T.P[id] : null; if (q && !q.d && !q.aw && q.ill && ok(T, q.ill.ev) > 0) { put('sick', 80, q.ill.ev, q.id); break; } if (i === 0 && q && q.sy !== null && !q.d && !q.aw && T.day - q.sy[1] > 13 && ok(T, q.sy[2]) > 0) put('sick', 60, q.sy[2], q.id); } // (a husband who won’t see the doctor about it: S16-B)
    const gm = ST.griefMax(p); if (gm > 100 && ok(T, w.grief) > 0) put('grief', 50 + gm / 6, w.grief);
    const r = secret(p);
    if (p.pill && ok(T, w.pills) > 0) put('secret', 72, w.pills);
    else if (p.afr != null && p.afr >= 0 && T.P[p.afr]) { const rr = (T.R || []).find((x) => x && x.k === 'affair' && !x.dead && x.ab.indexOf(p.id) >= 0); put('secret', 70, rr ? rr.ev : -1, p.afr); }
    else if (r) put('secret', 66, r.ev);
    else if (ok(T, w.guilt) > 0) put('secret', 62, w.guilt);
    if (p.un !== null) { const u = p.un[p.un.length - 1]; if (ok(T, u[4]) > 0) put('untold', 65, u[4], u[1]); } // (what they keep not saying: S17-C, D30)
    if (p.sx > 50) put('strain', 50 + (p.sx - 50) / 2, ST.strainCause(p));
    if (p.st === 'jobless' && ok(T, w.jobless) > 0 && a >= 18) put('work', 64, w.jobless);
    const head = !!h && a >= 18 && (ST.adults(h)[0] === p || (p.sp >= 0 && !p.sep && ST.adults(h)[0] === T.P[p.sp]));
    if (head && h.sav < 0) { const e = ok(T, h.why.broke) > 0 ? h.why.broke : ok(T, h.why.tight); if (e > 0) put('money', 58 + Math.min(10, -h.sav / 1000), e); }
    if (p.job && p.job.role === 'owner') { const l = T.L[p.job.pl], b = l && l.biz; if (b && !b.closed) { if (b.red >= 2) put('shop', 54 + b.red, ok(T, w.biz)); if (ST.payShort(l)) put('payroll', 63, ok(T, w.biz)); } } // (payroll: this Friday's is more than the till holds, S19-B, D75, sim16.js)
    if (p.sp >= 0 && !p.sep) { const s = T.P[p.sp]; if (s && !s.d && s.r[p.id] && s.r[p.id][0] < 15 && p.r[s.id] && p.r[s.id][0] > 25) put('marriage', 48, ok(T, w.strain) > 0 ? w.strain : -1, s.id); }
    for (let i = 0; i < p.kids.length; i++) {
      const k = T.P[p.kids[i]]; if (!k || k.d || k.aw || T.day - k.b < 6574) continue;
      if (k.drink >= 2 && ok(T, k.why.drinking) > 0) { put('child', 52, k.why.drinking, k.id); break; }
      if (k.st === 'jobless' && ok(T, k.why.jobless) > 0) { put('child', 46, k.why.jobless, k.id); break; }
    }
    // (ST.worryWakes: nothing below keeps anybody up, and nothing below weighs over 50.)
    if (fresh === 2 && (wS >= 50 || ST.WAKEW[wK] !== 1)) return wS >= 50 && wK ? WOUT(wK) : null;
    // Their own health: a weak heart or bad lungs, or something new in the last two years, weighs on them; an old ache
    // they have long lived with hardly does (and a memory far gone cannot worry about itself).
    if (p.hc && p.hc.length && a >= 35) { for (let i = p.hc.length - 1; i >= 0; i--) { const x = p.hc[i]; if (x[0] === 'arm' || x[0] === 'low' || (x[0] === 'mem' && x[2] >= 2)) continue; const big = x[0] === 'heart' || x[0] === 'lungs' || T.day - x[1] < 730; put('health', big ? 34 + Math.min(16, (a - 35) / 3) : 20, ok(T, x[3]), -1); break; } }
    if (a < 20 && p.dt >= 0 && T.P[p.dt] && !T.P[p.dt].d) put('crush', 40, -1, p.dt);
    for (let i = 0; i < p.pa.length; i++) { const q = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (q && !q.d && !q.aw && T.day - q.b > 27393 && a >= 30) { put('parent', 30, q.bEv > 0 && T.ei[q.bEv] ? q.bEv : -1, q.id); break; } }
    if (head && h.own && h.mort > 0 && a >= 25) put('mortgage', 24, -1);
    else if (head && h.sav < 2500 && kidsHome(p)) put('bills', 26, -1);
    if (p.job && p.job.role !== 'owner') { const l = T.L[p.job.pl], b = l && l.biz; if (b && !b.closed && !b.pub && b.red >= 3 && l.k !== 'mill') put('staff', 44, -1, l.own >= 0 ? l.own : -1); }
    if (h && h.m.length === 1 && p.wid != null && T.P[p.wid] && T.P[p.wid].d) { const d = T.P[p.wid]; put('alone', 32, d.dEv > 0 && T.ei[d.dEv] ? d.dEv : -1, d.id); }
    return wK ? { k: wK, ev: wE, o: wO } : null;
  }
  // Have they told the one closest to them (a husband or wife they trust)? Never for a secret. Pure.
  ST.worryShared = (p, wo) => {
    if (!wo || wo.k === 'secret' || wo.k === 'untold' || p.sp < 0 || p.sep) return false;
    const s = ST.T.P[p.sp], r = p.r[p.sp]; return !!(s && !s.d && r && r[1] > 60 && r[0] > 40);
  };

  // The dead carry no mood line and no strain (the save stays small).
  ST.hook('die', (p) => { p.mdh = ''; p.sx = 0; p.sxm = 0; p.md = 0; p.gl = null; p.grief = 0; p.low = 0; p.lw = 0; p.lwm = 0; p.pill = 0; });

  (ST.simLoaded = ST.simLoaded || {}).sim6 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
