// Small Town: inner life (PLAN-REAL S2). S2-A: who believes what they hear (R9), moods with momentum (R10), strain and
// breaking points (R15).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, clamp = ST.clamp, P = ST.P, here = ST.here;

  // ---------- Who believes it (R9) ----------
  // Each rumour keeps, lazily, who doubts it (r.dq = { id: 1 }) and who will not believe it (r.no = { id: 1 }); everyone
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
    const v = r.v[ver]; if (!v) return; const sev = SEVOF(r);
    v.w.forEach((id) => { const s = P(id); if (!s || s === q) return; ST.bump1(q, s, -sev / 2, -sev / 2); if (rep) s.rep = clamp(s.rep - (sev > 0 ? 1 : -1), -100, 100); });
  };
  // Someone who doubted it hears the same story again from someone else.
  ST.rehear = (q, r, ver, from) => {
    if (ST.stance0(q, r, ver, from, 1) !== 0) return;
    delete r.dq[q.id]; if (!Object.keys(r.dq).length) delete r.dq;
    halfHurt(q, r, ver, 1);
  };
  // A refusal: the teller pays for it, and someone not family to the teller may stand up for the one it is about.
  // look: told while the player listens in (view.js): the marks and the feelings, but no event.
  ST.refused = (q, r, ver, from, look) => {
    const T = ST.T; (r.no || (r.no = {}))[q.id] = 1;
    if (!from || from === q || from.d) return;
    ST.bump1(q, from, -8, -10);
    const w = r.v[ver].w, s = P(w.find((id) => id !== q.id && P(id)));
    if (!look && s && !s.d && SEVOF(r) >= 6 && !ST.kin(q, from) && ST.hashK(T.seed, q.id, r.i, 'defend') < 0.3) {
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
    if (r.dq) { for (const k in r.dq) { const q = P(+k); if (q && !q.d) halfHurt(q, r, r.kn[k], 0); } delete r.dq; }
    if (r.no) {
      for (const k in r.no) { const q = P(+k); if (q && !q.d && kinOf(q, r, r.kn[k])) continue; delete r.no[k]; if (q && !q.d) halfHurt(q, r, r.kn[k], 0); }
      if (!Object.keys(r.no).length) delete r.no;
    }
    if (r.v.length > 1) for (const k in r.kn) { const v = r.v[r.kn[k]]; if (!v || v.tw !== 2 || (r.no && r.no[k])) continue; const q = P(+k); if (q && !q.d) q.fool = Math.min(3, (q.fool || 0) + 1); }
  };
  // A false story shown false (slander): whoever believed that version was taken in. Never rolls.
  ST.fooled = (r, ver) => { for (const k in r.kn) { if (r.kn[k] !== ver || (r.no && r.no[k]) || (r.dq && r.dq[k])) continue; const q = P(+k); if (q && !q.d && r.ab.indexOf(q.id) < 0 && r.v[ver].w.indexOf(q.id) < 0) q.fool = Math.min(3, (q.fool || 0) + 1); } };

  // ---------- Moods with momentum (R10) ----------
  // p.md runs from -100 to 100. The set point is worked out, never stored: kind and outgoing people bounce back high,
  // anxious and hot-headed ones low. The simulation reads this. Any change here changes towns: raise ST.SIM.
  ST.setPoint = (p) => { const t = p.t; return clamp((t[TR.kind] + t[TR.soc] - t[TR.nerve] - t[TR.temper]) / 4, -40, 40); };
  // Needs that stand at MDMID on average leave the mood at the set point (the plan's 50, moved to where the town's
  // needs really stand, so the average mood of the living sits near +20 and not +30).
  ST.MDMID = 65;
  // Every week, every age: the mood drifts back toward the set point plus how the person's needs stand; a steady person
  // comes back faster. (ST.mem adds each new memory's feeling, sim1.js.)
  ST.hook('weekAll', (p) => {
    const n = p.n, t = p.t;
    // Grief, illness and a low stretch hold the mood down while they last (the needs alone don't carry them).
    const tg = clamp((t[0] + t[1] - t[6] - t[2]) / 4, -40, 40) + (n[0] + n[1] + n[2] + n[3] + n[4]) / 5 - ST.MDMID
      - (p.grief > 0 ? Math.min(35, p.grief / 3) : 0) - (p.ill ? 12 : 0) - (p.low ? 20 : 0);
    const md = p.md, v = Math.round(md + (tg - md) * (0.25 - t[6] / 600));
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
  // three months running, the jobless, a shy council member, and a kind foreman made to hand out the slips (sim3.js);
  // a circle meeting that week, faith, a warm marriage and a hobby ease it (by at most half while the cause lasts). At 60, 80 and 95 (each once until it falls
  // under 40, p.sxm) something gives, in a way that fits the person; after it, 40 less.
  const TH = [60, 80, 95];
  // The secret is still a secret, and theirs.
  const secret = (p) => { const r = p.sec >= 0 ? ST.T.R[p.sec] : null; return r && !r.pub && !r.dead && r.ab.indexOf(p.id) >= 0 ? r : null; };
  ST.strainSecret = secret;
  // What weighs on them most: the kept event a break cites. The simulation reads this. Any change here changes towns.
  ST.strainCause = (p) => {
    const T = ST.T, w = p.why, ok = (x) => (x != null && x > 0 && T.ei[x] ? x : -1);
    const r = secret(p), own = p.job && p.job.role === 'owner' ? T.L[p.job.pl].biz : null;
    const list = [w.strain, w.guilt, r && p.t[TR.honest] > 60 ? r.ev : -1, own && own.red >= 3 ? w.biz : -1, p.st === 'jobless' ? w.jobless : -1];
    for (let i = 0; i < list.length; i++) if (ok(list[i]) > 0) return list[i];
    const m = p.mem; if (m) for (let i = m.length - 1; i >= 0; i--) if (m[i][1] <= -2 && T.ei[m[i][0]]) return m[i][0];
    return -1;
  };
  // A circle that meets this week: weekly ones every week, a first-of-the-month one in the month's first week, and only
  // in its months (D.GROUPS). Never rolls.
  const meetsWeek = (g) => { const d = ST.D.GROUPS[g.k]; if (!d) return false; const c = ST.ymd(ST.C.day); if (d.mo && d.mo.indexOf(c.m) < 0) return false; return !d.first || c.d <= 7; };
  ST.hook('week', (p) => {
    const T = ST.T, t = p.t; let d = 0;
    if (t[TR.honest] > 60 && ((p.afr != null && p.afr >= 0) || secret(p) || p.why.guilt != null)) d += 2;
    if (p.job) { if (p.job.role === 'owner') { const b = T.L[p.job.pl].biz; if (b && b.red >= 3) d += 2; } } else if (p.st === 'jobless') d += 1;
    if (t[TR.soc] < 35 && T.council.seats.indexOf(p.id) >= 0) d += 1;
    if (!d && !p.sx) return;
    let f = 0;
    if (p.g) for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && !(g.sk && g.sk[p.id]) && meetsWeek(g)) { f += 2; break; } }
    if (t[TR.faith] > 60) f += 1;
    if (p.sp >= 0 && p.r[p.sp] && p.r[p.sp][0] > 50) f += 1;
    if (p.hb) for (const k in p.hb) if (k) { f += 1; break; }
    // While the cause lasts, what eases it takes off at most half the week's rise (whole points); once the cause is
    // gone it all comes off, and time alone takes off one a week.
    d = d ? d - Math.floor(Math.min(f, d) / 2) : -(f || 1);
    const sx = clamp(p.sx + d, 0, 100); p.sx = sx;
    if (sx < 40) { if (p.sxm) p.sxm = 0; return; }
    for (let i = 0; i < 3; i++) if (sx >= TH[i] && !(p.sxm & (1 << i))) { p.sxm |= 1 << i; snap(p); return; }
  });
  // Something gives. One roll among the ways that fit the person, in a fixed order.
  function snap(p) {
    const T = ST.T, C = ST.C, t = p.t, cz = ST.strainCause(p);
    p.sx = Math.max(0, p.sx - 40);
    if (cz < 0) return; // nothing on record to name: it passes quietly
    const r = secret(p), wc = (T.cases || []).find((c) => c.wrong && !c.fixed && c.cu === p.id);
    const ways = [];
    if (t[TR.temper] > 65) ways.push('outburst');
    if (t[TR.nerve] < 35 && !p.low) ways.push('brokedown');
    if (p.drink >= 1 && p.drink < 3 && !p.dry) ways.push('binge');
    if (t[TR.amb] > 65 && p.job && p.job.role !== 'owner' && C.day - p.job.since > 365) ways.push('walkedoff'); // not from a job just started
    if (t[TR.honest] > 70 && (r || wc)) ways.push('confessed');
    if (!ways.length) return; // nothing in them breaks: it passes quietly
    const k = ways.length > 1 ? ways[ST.ri(ways.length)] : ways[0];
    delete p.why.strain;
    if (k === 'outburst') {
      const seat = T.council.seats.indexOf(p.id) >= 0, hall = seat ? T.L.find((l) => l.k === 'hall') : null, pl = hall ? hall.i : p.rt && p.rt[0] ? p.rt[0][0] : -1;
      ST.ev('outburst', [p.id], { m: ST.coarse ? 1 : 2, p: pl, c: [cz], x: { seat: seat ? 1 : 0 }, f: -1 }); p.rep = clamp(p.rep - 3, -100, 100);
    } else if (k === 'brokedown') {
      p.low = C.day + 140 + ST.ri(350); p.why.low = ST.ev('brokedown', [p.id], { m: 2, c: [cz], x: { s: 1 }, f: -2 });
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

  // The dead carry no mood line and no strain (the save stays small).
  ST.hook('die', (p) => { p.mdh = ''; p.sx = 0; p.sxm = 0; p.md = 0; });

  (ST.simLoaded = ST.simLoaded || {}).sim6 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
