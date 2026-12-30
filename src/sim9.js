// Small Town: talk and secrets (PLAN-REAL S6). S6-A: the town never forgets (R19; I4): serious talk that has died down
// becomes old talk and can be dredged up again; secrets told to a friend (R20) and betrayed when the friendship breaks;
// lies (R21): an affair denied and found out, blame planted on a rival, a friend who covers for a teenager. S6-B:
// everybody knows your truck (R24; I14) and who can see whose porch (D85), witnesses and alibis (R25), leverage (R22),
// the officer (R29). S6-C: a name that sticks (R27), town characters (R28).
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, P = ST.P, here = ST.here, HH = ST.HH;
  const ch = ST.ch, clamp = ST.clamp;
  const ev = (k, w, o) => ST.ev(k, w, o);
  const okE = (T, x) => x != null && x > 0 && !!T.ei[x];
  const ageAt = (p, day) => (day - p.b) / 365.25;

  // The kinds of talk a confided secret can become (R20), and how hard each lands on the one it is about (ST.SEV,
  // sim2.js): guilt and a low stretch draw sympathy more than blame.
  Object.assign(ST.SEV, { guilt: 3, low: -3, pills: 6 });

  // ---------- Talk by its event (never saved) ----------
  // The rumours started by each event, beside the town (rumours are never removed, so the map only grows; rebuilt
  // after a save is opened). The simulation reads it.
  const revMap = (T) => {
    const K = ST.K(T); let o = K.rev;
    if (!o || o.R !== T.R) o = K.rev = { R: T.R, n: 0, m: {} };
    for (; o.n < T.R.length; o.n++) { const r = T.R[o.n]; if (r && r.ev != null) (o.m[r.ev] || (o.m[r.ev] = [])).push(r.i); }
    return o.m;
  };
  // The rumour about p that a secret's event started, or null.
  const rumourOf = (T, evId, p) => { const a = revMap(T)[evId]; if (!a) return null; for (let i = 0; i < a.length; i++) { const r = T.R[a[i]]; if (r && (!p || r.ab.indexOf(p.id) >= 0)) return r; } return null; };
  ST.rumourOf = rumourOf;
  ST.KCHK.push((T) => { const o = ST.K(T).rev; if (!o || o.R !== T.R) return null; for (const k in o.m) for (let i = 0; i < o.m[k].length; i++) { const r = T.R[o.m[k][i]]; if (!r || String(r.ev) !== k) return 'the talk-by-event list names a rumour another event started'; } return null; });

  // ---------- The town never forgets (R19; I4) ----------
  // Talk dies down 520 days after it started or was last dredged up (r.re). Serious talk (ST.SEV 7 or more) that came
  // out or reached five people, about someone still here, becomes old talk instead (r.old = 1): each who heard it
  // moves it from what they talk about (p.kn) to what they remember (p.ko, the last 8; oldest first out). Nobody passes
  // old talk on (gossip reads p.kn only); it comes back when someone raises it (dredged). Old talk is never also dead.
  const KOMAX = 8;
  ST.KOMAX = KOMAX;
  const aboutHere = (T, r) => { for (let i = 0; i < r.ab.length; i++) { const s = T.P[r.ab[i]]; if (s && here(s)) return true; } return false; };
  const koAdd = (q, i) => { const a = q.ko || (q.ko = []); if (a.indexOf(i) >= 0) return; a.push(i); if (a.length > KOMAX) a.shift(); };
  const koDel = (q, i) => { const a = q.ko; if (!a) return; const n = a.indexOf(i); if (n >= 0) a.splice(n, 1); if (!a.length) q.ko = null; };
  const knDel = (q, i) => { const a = q.kn; if (!a) return; const n = a.indexOf(i); if (n >= 0) a.splice(n, 1); };
  const toOld = (T, r) => {
    r.old = 1;
    for (const k in r.kn) { const q = T.P[+k]; if (!q || q.d) continue; knDel(q, r.i); koAdd(q, r.i); }
  };
  // Called once a day from sim3.js's world(), in place of the old 520-day rule.
  ST.talkAges = (T, day) => {
    const R = T.R;
    for (let i = 0; i < R.length; i++) {
      const r = R[i]; if (r.dead || r.old || day - (r.re || r.born) <= 520) continue;
      if (r.k === 'blood' && !r.pub && aboutHere(T, r)) { const k = r.x ? T.P[r.x.kid] : null; if (k && !k.d && !k.tfe) continue; } // whose child it is: a mother does not forget (S8-A, R23)
      // (SEV 7 and up: the plan's fallback once the stage's save passed its budget, S6 review: old talk keeps everyone who
      // heard it for good, and the drinking, a firing and fights were most of it.)
      if ((ST.SEV[r.k] || 5) >= 7 && (r.pub || r.n >= 5) && aboutHere(T, r)) toOld(T, r);
      else { r.dead = 1; if (r.dq) r.dq = null; if (r.no) r.no = null; for (const k in r.kn) { const q = T.P[+k]; if (q && q.ko) koDel(q, r.i); } } // talk that died down keeps no doubters (S2-A), and nobody remembers it as old talk (law k-old: old talk made live again and then let die)
    }
  };
  // Old talk heard again: it is live talk again, and whoever was there (it is in what they talk about again, and those
  // who never heard it hear it now, from the one who raised it).
  const remind = (q, r, from) => {
    if (!q || q.d || q.aw) return;
    if (r.kn[q.id] != null) { koDel(q, r.i); const a = q.kn || (q.kn = []); if (a.indexOf(r.i) < 0) a.push(r.i); return; }
    if (from && ageAt(q, ST.C.day) >= 12) ST.learn(q, r, r.kn[from.id] != null ? r.kn[from.id] : 0, from);
  };
  // Someone raises old talk about someone (R19): at candidates' night ('race') or at a wedding ('wed').
  const dredge = (T, q, s, r, cz, at, pl, hr) => {
    const e = ev('dredged', [q.id, s.id], { m: at === 'race' ? 3 : 2, p: pl, h: hr, c: cz, x: { r: r.i, y: ST.year(r.born), at: at }, f: -1 });
    r.old = 0; r.re = ST.C.day;
    remind(q, r, null); remind(s, r, null);
    // In play, everyone whereIs puts at the same place that hour heard it too.
    if (!ST.coarse && pl != null && pl >= 0) for (let i = 0; i < T.live.length; i++) { const o = T.P[T.live[i]]; if (o === q || o === s || o.aw || o.jail) continue; if (ST.whereIs(o, ST.C.day, hr).pl === pl) remind(o, r, q); }
    return e;
  };
  // The old talk each holder could raise about anyone in ids: { id: [holder, rumour, how they feel] }, the one who
  // likes them least for each, among those who believe it. One pass over the living, on that day only.
  const oldTalkAbout = (T, ids, minAff) => {
    const best = {};
    for (let i = 0; i < T.live.length; i++) {
      const q = T.P[T.live[i]], ko = q.ko; if (!ko || q.aw || q.jail || ageAt(q, ST.C.day) < 18) continue;
      for (let j = 0; j < ko.length; j++) {
        const r = T.R[ko[j]]; if (!r || !r.old) continue; const ver = r.kn[q.id]; if (ver == null || !r.v[ver]) continue;
        if ((r.no && r.no[q.id]) || (r.dq && r.dq[q.id])) continue; // only what they believe
        const w = r.v[ver].w;
        for (let n = 0; n < w.length; n++) { const id = w[n]; if (!ids[id] || id === q.id) continue; const a = ST.aff(q, T.P[id]); if (a > minAff) continue; const b = best[id]; if (!b || a < b[2]) best[id] = [q, r, a]; }
      }
    }
    return best;
  };
  // A race for the council (sim3.js announce, after X.campaign): someone who never liked a candidate asks them, in front
  // of everyone, if they remember. The candidate loses standing and votes (X.voteScore, race.dr).
  ST.dredgeRace = (race, cz) => {
    const T = ST.T; if (!race) return;
    // (Only a real candidates' night: a race announced or following an election. The first race of a new town has
    // only the founding to follow, S6 review.)
    const ce = cz != null && cz >= 0 ? T.ei[cz] : null; if (!ce || (ce.k !== 'announce' && ce.k !== 'election')) return;
    const ids = {}, cands = [];
    race.c.concat(race.m).forEach((id) => { const p = T.P[id]; if (p && here(p) && !ids[id]) { ids[id] = 1; cands.push(p); } });
    if (!cands.length) return;
    const best = oldTalkAbout(T, ids, -10), hall = ST.firstLot('hall');
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i], b = best[c.id];
      // Word for word (S17-B, D28): a promise they went back on, asked by whoever there likes them least. x.q, no rumour.
      const Q = ST.brokeQ ? ST.brokeQ(c.id) : null;
      if (Q && ST.C.day - Q[3] < 4383 && ch(0.5)) {
        let a = null, lo = 10; for (let j = 0; j < T.live.length; j++) { const o = T.P[T.live[j]]; if (o === c || !here(o) || o.jail || ageAt(o, ST.C.day) < 18 || ids[o.id] || o.hh === c.hh) continue; const v = ST.aff(o, c); if (v < lo) { lo = v; a = o; } }
        if (a) { ev('dredged', [a.id, c.id], { m: 3, p: hall ? hall.i : -1, h: 19, c: [X.hold(Q[4]), X.hold(cz)], x: { q: [Q[1], Q[2][0]], y: ST.year(Q[3]), at: 'race' }, f: -1 }); c.rep = clamp(c.rep - 8, -100, 100); (race.dr || (race.dr = {}))[c.id] = 1; continue; }
      }
      if (!b || !ch(0.5)) continue;
      dredge(T, b[0], c, b[1], [X.hold(b[1].ev), X.hold(cz)], 'race', hall ? hall.i : -1, 19); // (kept, so the question still names its race)
      c.rep = clamp(c.rep - 8, -100, 100); (race.dr || (race.dr = {}))[c.id] = 1;
    }
  };
  // A wedding (X.onWedding, sim4.js): a parent who holds old talk about the other side's mother or father brings it up.
  ST.dredgeWed = (p, q, e) => {
    const T = ST.T, we = T.ei[e]; if (!we) return;
    const sides = [[p, q], [q, p]];
    for (let s = 0; s < 2; s++) {
      const kid = sides[s][0], inl = sides[s][1], ids = {};
      inl.pa.forEach((id) => { if (id >= 0 && T.P[id] && here(T.P[id])) ids[id] = 1; });
      let any = false; for (const k in ids) { any = true; break; } if (!any) continue;
      for (let j = 0; j < kid.pa.length; j++) {
        const par = kid.pa[j] >= 0 ? T.P[kid.pa[j]] : null; if (!par || !here(par) || !par.ko) continue;
        let hit = null;
        for (let n = 0; n < par.ko.length && !hit; n++) { const r = T.R[par.ko[n]]; if (!r || !r.old) continue; const ver = r.kn[par.id]; if (ver == null || !r.v[ver] || (r.no && r.no[par.id]) || (r.dq && r.dq[par.id])) continue; const w = r.v[ver].w; for (let m = 0; m < w.length; m++) if (ids[w[m]]) { hit = [r, T.P[w[m]]]; break; } }
        if (!hit || !ch(0.6)) continue;
        ST.bump1(par, inl, -10, -5);
        dredge(T, par, hit[1], hit[0], [hit[0].ev, e], 'wed', we.p, we.h != null ? we.h : 15);
        return;
      }
    }
  };
  // The police look harder at someone with old talk of stealing, jail or a fire about them (casework, sim4.js).
  // Worked out once a day, only when a case asks.
  ST.oldTalkPts = (x) => {
    const T = ST.T, K = ST.K(T); let o = K.otk;
    if (!o || o.d !== T.day || o.R !== T.R) {
      o = K.otk = { d: T.day, R: T.R, m: {} };
      for (let i = 0; i < T.R.length; i++) { const r = T.R[i]; if (r.old && (r.k === 'theft' || r.k === 'jail' || r.k === 'arson')) for (let n = 0; n < r.ab.length; n++) o.m[r.ab[n]] = 1; }
    }
    return o.m[x.id] ? 8 : 0;
  };
  // The yearly trim: old talk about people who are all dead or gone is over (dead, and nobody remembers it any more).
  ST.hook('year', () => {
    const T = ST.T;
    for (let i = 0; i < T.R.length; i++) { const r = T.R[i]; if (r.old && !aboutHere(T, r)) { r.old = 0; r.dead = 1; if (r.dq) r.dq = null; if (r.no) r.no = null; for (const k in r.kn) { const q = T.P[+k]; if (q && q.ko) koDel(q, r.i); } } } // (those away too: law k-old once they come back)
    for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]], ko = q.ko; if (!ko) continue; const k2 = ko.filter((n) => T.R[n] && !T.R[n].dead); q.ko = k2.length ? k2 : null; }
  });
  ST.hook('die', (p) => { p.ko = null; });
  // How many living people still remember a piece of old talk. Display.
  ST.remembered = (r) => { const T = ST.T; let n = 0; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (q.ko && q.ko.indexOf(r.i) >= 0) n++; } return n; };

  // The event an affair began with (the newest between the two), or -1.
  ST.affairEv = (p, o) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (e.k === 'affair' && e.w.indexOf(p.id) >= 0 && e.w.indexOf(o.id) >= 0) return e.i; } return -1; };

  // ---------- Confided secrets (R20) ----------
  // Someone carrying a secret of their own (talk about them nobody has heard yet, a theft, the pills, a low stretch, a
  // baby not yet told of, guilt) may tell the one closest to them, once a month at most, by (sociable + nerve) / 1000;
  // half as often when the secret is what keeps them up (D9, ST.worryNow), unless that one is their husband or wife.
  // The friend hears it as true and keeps it (r.cf = { friend: owner }), unless they fall out with the one who told
  // them (sim2.js gossip, ST.keepsIt) or let it slip; a pastor never tells.
  const ownSecret = (T, p) => {
    if (p.sec >= 0) { const r = T.R[p.sec]; if (r && !r.pub && !r.dead && !r.old && r.ab.indexOf(p.id) >= 0) return [r.k, r.ev, r]; }
    const w = p.why;
    if (okE(T, w.theft)) return ['theft', w.theft, null];
    if (p.pill >= 1 && okE(T, w.pills)) return ['pills', w.pills, null];
    if (p.lw >= 1 && okE(T, w.low)) return ['low', w.low, null];
    if (okE(T, w.guilt)) return ['guilt', w.guilt, null];
    return null;
  };
  ST.ownSecret = (p) => ownSecret(ST.T, p);
  const isPastor = (o) => !!(o.job && o.job.role === 'pastor');
  // The one they would tell: the tie with the most love and trust, someone here and grown, and fond enough of them.
  const closest = (T, p, r) => {
    let best = null, bv = 60;
    for (const k in p.r) {
      const x = p.r[k], v = x[0] + x[1]; if (v <= bv || x[0] < 30) continue;
      const o = T.P[+k]; if (!o || !here(o) || o.jail || ageAt(o, ST.C.day) < 16) continue;
      if (r && r.ab.indexOf(o.id) >= 0) continue;
      best = o; bv = v;
    }
    return best;
  };
  // (On each household's own day of the month, S5-D's calendar: on the 1st every month's confidings piled on January 1.)
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C, m = h.m.slice();
    for (let i = 0; i < m.length; i++) {
      const p = T.P[m[i]]; if (!p || p.d || p.aw || p.jail || C.day - p.b < 5844) continue; // 16 and up
      const s = ownSecret(T, p); if (!s) continue;
      let r = s[2] || rumourOf(T, s[1], p);
      if (r && (r.pub || r.dead || r.old)) continue; // out already, or old news
      const o = closest(T, p, r); if (!o) continue;
      const wo = ST.worryNow(p, T), worry = wo && wo.k === 'secret';
      const pr = (p.t[TR.soc] + p.t[TR.nerve]) / 1000 * (worry && o.id !== p.sp ? 0.5 : 1);
      if (!ch(pr)) continue;
      if (r && (r.kn[o.id] != null || (r.cf && Object.keys(r.cf).length >= 4))) continue;
      if (r && r.k === 'affair' && o.id === p.sp) continue; // telling a husband or wife about the affair is not confiding
      if (!r) r = ST.rumor(s[0], [p.id], s[1], [p.id]);
      if (!r.v[0] || r.v[0].w.indexOf(p.id) < 0) continue;
      ST.learn(o, r, 0, p);
      (r.cf || (r.cf = {}))[o.id] = p.id;
      const at = ST.coarse ? null : X.talkTold(p, o, r, r.no && r.no[o.id] ? 2 : r.dq && r.dq[o.id] ? 1 : 0); // (the talk itself, S12-A)
      ev('confided', [p.id, o.id], { m: 2, h: at && at[1] >= 0 ? at[1] : 20, c: [s[1]], x: { s: 1, r: r.i, k: r.k, wo: worry ? 1 : 0 } });
      if (at) X.talkNear(); // (somebody at the next table, S12-C, D33)
    }
  });
  // Whether a friend who was told a secret keeps it this time (sim2.js gossip, p telling q): true keeps it, else the
  // owner, who is betrayed. Rolls once, only for someone who was confided in.
  ST.keepsIt = (p, q, r) => {
    const own = r.cf[p.id], ow = own >= 0 ? ST.T.P[own] : null;
    if (!ow || ow.d || ow === q) return true;
    if (isPastor(p)) return true;
    if (ST.aff(p, ow) < -15) return ow; // a falling-out
    return ch((100 - p.t[TR.honest]) / 2000) ? ow : true;
  };
  // The secret is out, from the friend it was told to.
  ST.betrayed = (p, ow, r) => {
    const T = ST.T; r.cf[p.id] = -1;
    let ce = -1; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'confided' && e.w[0] === ow.id && e.w[1] === p.id && e.x && e.x.r === r.i) { ce = e.i; break; } }
    const rl = ow.r[p.id], fall = (ow.why['grudge' + p.id] != null ? ow.why['grudge' + p.id] : p.why['grudge' + ow.id] != null ? p.why['grudge' + ow.id] : rl && rl[4] ? rl[4] : -1);
    const e = ev('betrayed', [ow.id, p.id], { m: 3, h: 9 + Math.floor(ST.hashK(T.seed, p.id, r.i, 'bt') * 10), c: [ce, fall, r.ev], x: { r: r.i, k: r.k }, f: -3 });
    ST.bump(ow, p, -40, -60);
    ow.why['grudge' + p.id] = e; ST.never(ow, p, 'betrayed', e); // (S17-A, D19)
    return e;
  };

  // ---------- Lies (R21) ----------
  // An affair denied to a husband's or wife's face (sim2.js confront): the cheater lies at (100 - honest) / 120, and is
  // believed by one who trusts them over 30, half the time. The one who told takes the blame from them and their kin;
  // the story stays quiet (r.lie = 1), and the husband or wife will not believe it (r.no) until they have to face it.
  ST.denyIt = (p, s, r, e, teller) => {
    if (!ch((100 - s.t[TR.honest]) / 120)) return -1;
    const tr = p.r[s.id] ? p.r[s.id][1] : 0; if (!(tr > 30 && ch(0.5))) return -1;
    const d = ev('denied', [s.id, p.id], { m: 2, h: 22, c: [e], x: { s: 1, r: r.i }, f: -1 });
    r.lie = 1; p.why.denied = d; { const ce = ST.T.ei[e]; if (ce && ce.x) ce.x.dn = 1; } if (r.kn[p.id] != null) (r.no || (r.no = {}))[p.id] = 1; // (asked about it by the other one's husband or wife, sim2.js, someone may face it without having heard it: law k-doubt)
    if (teller && !teller.d) {
      ST.bump1(p, teller, -25, -20); p.why['grudge' + teller.id] = d;
      const kin = p.pa.concat(p.kids).concat(ST.sibs ? ST.sibs(p) : []);
      for (let i = 0; i < kin.length; i++) { const k = kin[i] >= 0 ? ST.T.P[kin[i]] : null; if (k && here(k) && k !== teller) ST.bump1(k, teller, -25, -10); }
    }
    return d;
  };
  // The lie comes out (the affair confronted again, or the other one's husband or wife finding out): trust falls twice
  // as far and the odds of staying are halved (sim2.js confront reads the answer). Returns the event, or -1.
  ST.lieOut = (p, s, r, e) => {
    const T = ST.T, d = p.why.denied, de = d != null ? T.ei[d] : null; if (!de || !de.x || de.x.r !== r.i || de.w[0] !== s.id) return -1;
    p.why.denied = undefined;
    const lo = ev('lieout', [s.id, p.id], { m: 3, h: 21, c: [d, e], x: { r: r.i }, f: -3 });
    ST.bump1(p, s, -20, -70);
    return lo;
  };
  // Planted blame (theft and burglary): a dishonest culprit (honest under 30) with someone they hate (under -30) tells a
  // few people it was that one. A false version of the story naming the rival, believed by those it reaches.
  const rival = (T, p) => { let best = null, bv = -30; for (const k in p.r) { const a = p.r[k][0]; if (a >= bv) continue; const o = T.P[+k]; if (!o || !here(o) || o.jail || ageAt(o, ST.C.day) < 16 || ST.kin(p, o)) continue; best = o; bv = a; } return best; };
  ST.plant = (p, e, r0) => {
    const T = ST.T; if (p.t[TR.honest] >= 30) return null;
    const o = rival(T, p); if (!o) return null;
    const r = r0 || ST.rumor('theft', [p.id], e, [p.id]);
    r.v.push({ w: [o.id], tw: 2, by: p.id }); const ver = r.v.length - 1;
    const pe = ev('planted', [p.id, o.id], { m: 2, h: 21, c: [e], x: { s: 1, r: r.i }, f: -1 });
    // Told to the ones who like p best (up to three).
    const fr = []; for (const k in p.r) { const q = T.P[+k]; if (q && q !== o && here(q) && ageAt(q, ST.C.day) >= 14 && p.r[k][0] > 20 && r.kn[q.id] == null) fr.push([p.r[k][0], q]); }
    fr.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
    for (let i = 0; i < fr.length && i < 3; i++) ST.learn(fr[i][1], r, ver, p);
    return pe;
  };
  // Who a case's talk points at (casework, sim4.js): someone a false version names, held by three or more who believe
  // it: [[id, points (2 at most)]].
  ST.caseLeads = (c) => {
    const T = ST.T, r = rumourOf(T, c.ev, null); if (!r || r.v.length < 2) return null;
    let out = null;
    for (let vi = 1; vi < r.v.length; vi++) {
      const v = r.v[vi]; if (v.tw !== 2) continue; let n = 0;
      for (const k in r.kn) if (r.kn[k] === vi && !(r.dq && r.dq[k]) && !(r.no && r.no[k]) && T.P[+k] && !T.P[+k].d) n++;
      if (n >= 3) for (let i = 0; i < v.w.length; i++) (out || (out = [])).push([v.w[i], Math.min(2, Math.floor(n / 3))]);
    }
    return out;
  };
  // A teenager's best friend swears they were together all night (vandalism, sim2.js trouble): nobody is named for it.
  ST.coverUp = (p, e) => {
    const T = ST.T, b = p.ch && p.ch.bf >= 0 ? T.P[p.ch.bf] : null;
    if (!b || !here(b) || b.jail || Math.abs(b.b - p.b) > 1500 || ST.aff(b, p) < 30 || !ch(0.5)) return -1;
    const c = ev('covered', [b.id, p.id], { m: 2, h: 23, c: [e], x: { s: 1 } });
    ST.bump(p, b, 4, 8);
    return c;
  };

  // ======================= S6-B =======================
  const TRN = TR.nosy;
  const LIVES = { home: 1, apts: 1, trailer: 1, farm: 1 };
  const cx = (l) => l.x + l.w / 2, cy = (l) => l.y + l.h / 2;
  const grown = (q, day) => !!q && !q.d && !q.aw && !q.jail && ageAt(q, day) >= 18;

  // ---------- Who can see whose porch (D85) ----------
  // From a lot, the lots people live on whose door can be seen: within 90 map units, with no other such lot's centre
  // within 12 of the line between them. Pure geometry, kept in ST.K(T).sl by lot index and stamped with the place
  // counter (lv); a hedge (l.hedge the day it went up, l.hgl the lot it shuts out) removes the line between two lots
  // when it is read. The simulation reads it.
  const SLR = 90, SLB = 12;
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + t * dx - px, qy = ay + t * dy - py; return Math.sqrt(qx * qx + qy * qy); };
  const slOf = (T, i) => {
    const l = T.L[i], ax = cx(l), ay = cy(l), near = [];
    for (let j = 0; j < T.L.length; j++) { const o = T.L[j]; if (j === i || !LIVES[o.k]) continue; const dx = cx(o) - ax, dy = cy(o) - ay, d = Math.sqrt(dx * dx + dy * dy); if (d <= SLR) near.push([d, j]); }
    near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [];
    for (let n = 0; n < near.length; n++) {
      const o = T.L[near[n][1]], bx = cx(o), by = cy(o); let blocked = false;
      for (let m = 0; m < near.length && !blocked; m++) { if (m === n) continue; const b = T.L[near[m][1]]; if (segD(cx(b), cy(b), ax, ay, bx, by) < SLB) blocked = true; }
      if (!blocked) out.push(near[n][1]);
    }
    return out;
  };
  const slRaw = (T, i) => { const K = ST.K(T); let o = K.sl; if (!o || o.lv !== K.lv || o.n !== T.L.length) o = K.sl = { lv: K.lv, n: T.L.length, m: {} }; return o.m[i] || (o.m[i] = slOf(T, i)); };
  const hedged = (T, i, j) => T.L[i].hgl === j || T.L[j].hgl === i;
  // The lots people live on that can see lot i, a hedge taken into account.
  ST.sightlines = (i) => { const T = ST.T; if (i == null || i < 0 || !T.L[i]) return []; const a = slRaw(T, i), out = []; for (let n = 0; n < a.length; n++) if (!hedged(T, i, a[n])) out.push(a[n]); return out; };
  ST.sees = (i, j) => i >= 0 && j >= 0 && i !== j && ST.sightlines(i).indexOf(j) >= 0;
  ST.KCHK.push((T) => { const K = ST.K(T), o = K.sl; if (!o || o.lv !== K.lv || o.n !== T.L.length) return null; for (const k in o.m) if (o.m[k].join() !== slOf(T, +k).join()) return 'the sightlines from lot ' + k + ' differ from a rebuild'; return null; });
  // After a feud between two next-door households who can see each other, the one with more put by plants a hedge, one
  // roll in five ('hedge'; the event is kept in l.hge).
  // (Feuds between two who can see each other's door are few, about one a town in sixty years, so an argument over the
  // fence line between them may bring one too, one roll in six.)
  ST.hook('ev', (e) => {
    if ((e.k !== 'feud' && !(e.k === 'argue' && e.x && e.x.t === 'the fence line')) || e.w.length < 2) return;
    const T = ST.T, a = T.P[e.w[0]], b = T.P[e.w[1]], ha = a && HH(a), hb = b && HH(b);
    if (!ha || !hb || ha === hb || ha.pl < 0 || hb.pl < 0 || !ST.isNb(a, b) || !ST.sees(ha.pl, hb.pl)) return;
    if (!ch(e.k === 'feud' ? 0.2 : 1 / 6)) return;
    const rich = ha.sav >= hb.sav ? ha : hb, poor = rich === ha ? hb : ha, l = T.L[rich.pl]; if (l.k !== 'home' || l.hedge) return;
    const who = ST.adults(rich)[0]; if (!who) return;
    ST.kset(l, 'hedge').hedge = ST.C.day; ST.kset(l, 'hgl').hgl = poor.pl;
    ST.kset(l, 'hge').hge = X.hold(ev('hedge', [who.id], { m: 1, p: l.i, h: 10, c: [e.i], x: { ln: (ST.adults(poor)[0] || T.P[poor.m[0]] || {}).ln || '', o: poor.pl } }));
  });

  // ---------- Everybody knows your truck (R24; I14) ----------
  // A truck's colour (its col in T.V, D.COLORS, S20-C): one roll when it is bought.
  ST.truckCol = (h) => { const v = ST.veh(h); return v ? v.col : -1; };
  // Who notices, at hour hr on the day, something at lot tl: a nosy grown-up (over 60) at home with a line to it (D85),
  // else one living on the same street. Never anyone in skip (ids). One roll among those found, sightlines first.
  // Returns [witness, 1 for a sightline] or null.
  const watcher = (T, tl, hr, skip) => {
    const l = T.L[tl]; if (!l) return null;
    const day = ST.C.day, found = [], ls = ST.sightlines(tl), okq = (q) => grown(q, day) && q.t[TRN] > 60 && !skip[q.id];
    for (let n = 0; n < ls.length; n++) { const hs = T.L[ls[n]].hh; for (let m = 0; m < hs.length; m++) { const h = T.H[hs[m]]; if (!h || h.gone) continue; for (let k = 0; k < h.m.length; k++) { const q = T.P[h.m[k]]; if (okq(q) && ST.whereIs(q, day, hr).pl === ls[n]) found.push(q); } } }
    if (found.length) return [found[ST.ri(found.length)], 1];
    if (!l.st) return null;
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone || h.pl == null || h.pl < 0 || h.pl === tl || T.L[h.pl].st !== l.st) continue; for (let k = 0; k < h.m.length; k++) { const q = T.P[h.m[k]]; if (okq(q)) found.push(q); } }
    // A shop, the bar or the bank: also whoever is on that street at that hour (at work, at the diner across the way).
    if (!found.length && !LIVES[l.k]) for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (!okq(q)) continue; const at = ST.whereIs(q, day, hr).pl; if (at >= 0 && at !== tl && T.L[at].st === l.st) found.push(q); }
    return found.length ? [found[ST.ri(found.length)], 0] : null;
  };
  const skipOf = (T, ids) => { const o = {}; for (let i = 0; i < ids.length; i++) { const p = T.P[ids[i]]; if (!p) continue; o[p.id] = 1; if (p.sp >= 0) o[p.sp] = 1; const h = HH(p); if (h) for (let k = 0; k < h.m.length; k++) o[h.m[k]] = 1; } return o; };
  // The talk an affair still going on makes (I4, S6-A): its story, or a new one when the old one died; old talk made live.
  const affairTalk = (T, p, o) => {
    let r = T.R[p.sec];
    if (!r || r.dead || r.k !== 'affair' || r.ab.indexOf(o.id) < 0) { r = ST.rumor('affair', [p.id, o.id], r && r.k === 'affair' && T.ei[r.ev] && r.ab.indexOf(o.id) >= 0 ? r.ev : ST.affairEv(p, o), [p.id, o.id]); p.sec = o.sec = r.i; }
    if (r.old) { r.old = 0; r.re = ST.C.day; }
    return r;
  };
  ST.affairTalk = (p, o) => affairTalk(ST.T, p, o);
  // Talk about p that an event started: alive again if it is old, a new story if it died (who already knew it: kn0).
  const liveTalk = (T, k, ab, evId, kn0) => {
    let r = rumourOf(T, evId, T.P[ab[0]]);
    if (r && r.dead) r = null;
    if (r && r.old) { r.old = 0; r.re = ST.C.day; }
    return r || ST.rumor(k, ab, evId, kn0);
  };
  // A secret seen: the witness hears it as the first to know it outside, and 'seen' (Only you know). at: 'lover' (the
  // truck behind the lover's place), 'bar', 'bank', 'clinic'.
  const AT = { lover: 21, motel: 21, bar: 15, bank: 11, clinic: 10 };
  const sawIt = (T, p, r, tl, at, cz, x0) => {
    if (!r || r.pub || tl == null || tl < 0) return -1;
    const w = watcher(T, tl, AT[at], skipOf(T, r.ab.concat([p.id])));
    if (!w || r.kn[w[0].id] != null) return -1;
    const q = w[0], h = HH(p), drv = h && h.truck && ST.drives(p) && !ST.inBay(ST.veh(h));
    const x = Object.assign({ s: 1, r: r.i, k: r.k, at: at, pl: tl, sl: w[1] }, x0 || {});
    if (drv) Object.assign(x, ST.vehX(ST.veh(h))); else x.walk = 1;
    const e = ev('seen', [q.id, p.id], { m: r.k === 'affair' || !ST.coarse ? 2 : 1, p: tl, h: AT[at], c: cz, x: x, f: 0 });
    ST.learn(q, r, 0, null);
    return e;
  };
  // (On each household's own day of the month, as the confidings above.)
  ST.hook('hh', (h0) => {
    const T = ST.T, C = ST.C, m = h0.m.slice();
    for (let i = 0; i < m.length; i++) {
      const p = T.P[m[i]]; if (!p || p.aw || p.jail || p.d) continue;
      if (p.afr != null && p.afr >= 0) {
        const o = T.P[p.afr]; if (!o || !here(o) || o.aw || o.jail || !ch(0.15)) continue;
        const oh = HH(o); if (!oh || oh.pl < 0) continue;
        const r = affairTalk(T, p, o), ae = T.ei[r.ev] ? r.ev : ST.affairEv(p, o);
        const mo = ST.motelLot(T), at = mo && ch(0.3); // (three times in ten the truck is behind the motel: S22-C, D78)
        const e = sawIt(T, p, r, at ? mo.i : oh.pl, at ? 'motel' : 'lover', [ae], { ln: o.ln, o: o.id });
        // A husband or wife who was lied to: the one who saw it tells them, half the time (R21's later proof).
        if (e >= 0 && p.sp >= 0) { const s = T.P[p.sp]; if (s && here(s) && r.no && r.no[s.id] && ch(0.5)) ST.faceIt(s, r, r.kn[s.id] != null ? r.kn[s.id] : 0, T.ei[e].w[0]); }
        continue;
      }
      if (p.drink >= 2 && p.job && okE(T, p.why.drinking)) {
        if (!ch(0.08)) continue;
        const bar = ST.firstLot('bar'); if (!bar || (bar.biz && bar.biz.closed)) continue;
        const hm = HH(p) ? HH(p).m.filter((id) => ageAt(T.P[id], C.day) > 12) : [p.id];
        sawIt(T, p, liveTalk(T, 'drinking', [p.id], p.why.drinking, hm), bar.i, 'bar', [p.why.drinking]);
        continue;
      }
      if (p.ill && !p.ill.inj && okE(T, p.ill.ev) && ageAt(p, C.day) >= 18) {
        if (!ch(0.08)) continue;
        const cl = ST.firstLot('clinic'); if (!cl) continue;
        sawIt(T, p, liveTalk(T, 'health', [p.id], p.ill.ev, HH(p) ? HH(p).m.slice() : [p.id]), cl.i, 'clinic', [p.ill.ev]);
      }
    }
    // A loan from the bank in the last three months (not a mortgage): seen going into the bank.
    const bk = ST.firstLot('bank');
    if (bk && T.BL) for (let i = 0; i < T.BL.length; i++) {
      const b = T.BL[i]; if (b.h !== h0.i || b.why === 'house' || C.day - b.d > 90 || !okE(T, b.ev)) continue;
      const p = T.P[b.p], h = T.H[b.h]; if (!p || !here(p) || p.aw || !h || h.gone || !ch(0.08)) continue;
      const ad = ST.adults(h).map((q) => q.id); if (!ad.length) continue;
      sawIt(T, p, liveTalk(T, 'debt', ad, b.ev, ad), bk.i, 'bank', [b.ev], { why: b.why });
    }
  });

  // ---------- Witnesses and alibis (R25) ----------
  // A break-in, a fire someone set, a theft from a shop: everyone whereIs puts at home with a line to the place (and up,
  // at night), out on the same street, or at the bar at closing time may have seen something. Each rolls for a true clue
  // (nerve and wit); someone nosy who is not very honest, or who hates someone, may name that one instead. Money gone
  // from a shop (theft) is seen only by someone in the shop at that hour ('shop'). One witness a household, each with
  // their own event. c.wit holds [witness, named, 1 true or 0 false] (4 at most).
  const WITK = { burglary: 1, robbery: 1, arson: 1, theft: 1 };
  const witnesses = (T, c) => {
    const e = T.ei[c.ev], l = T.L[c.pl]; if (!e || !l) return;
    const day = e.d, hr = e.h, night = hr >= 23 || hr < 6, seesL = ST.sightlines(l.i), up = {};
    if (night && ST.awake) { const a = ST.awake(T, day, hr); for (let i = 0; i < a.length; i++) up[a[i][0]] = 1; }
    const v = c.v >= 0 ? T.P[c.v] : null, vh = v ? HH(v) : null, wit = [], hhs = {}, shop = c.k === 'theft';
    for (let i = 0; i < T.live.length && wit.length < 4; i++) {
      const q = T.P[T.live[i]]; if (q.aw || q.jail || q.d || ageAt(q, day) < 14 || q.id === c.cu || (vh && q.hh === vh.i) || hhs[q.hh]) continue;
      const h = HH(q), home = h ? h.pl : -1, at = ST.whereIs(q, day, hr).pl;
      let how = '';
      if (shop) { if (at === l.i) how = 'shop'; }
      else if (at >= 0 && at === home) { if (seesL.indexOf(home) >= 0 && (!night || up[q.id])) how = 'home'; }
      else if (at >= 0) { const o = T.L[at]; if (o && ((o.st === l.st && ST.isPublic(at)) || (o.k === 'bar' && (hr >= 23 || hr < 2)))) how = o.k === 'bar' ? 'bar' : 'out'; }
      if (!how) continue;
      const cu = c.cu >= 0 ? T.P[c.cu] : null;
      const n0 = wit.length;
      if (cu && !cu.d && ch((q.t[TR.nerve] + q.t[TR.wit]) / (c.k === 'robbery' ? 1300 : 400))) /* (a cap pulled down: S22-B) */ wit.push([q.id, cu.id, 1, how]);
      else if (q.t[TRN] > 60 && ch(0.25)) {
        let foe = null, fv = q.t[TR.honest] < 40 ? 0 : -30;
        for (const k in q.r) { const a = q.r[k][0]; if (a >= fv) continue; const o = T.P[+k]; if (!o || !here(o) || o.jail || ageAt(o, day) < 16 || o.id === c.cu || (v && o.id === v.id) || ST.kin(q, o)) continue; foe = o; fv = a; }
        if (foe && fv < -10) wit.push([q.id, foe.id, 0, how]);
      }
      if (wit.length > n0) hhs[q.hh] = 1;
    }
    if (!wit.length) return;
    c.wit = wit.map((x) => [x[0], x[1], x[2]]);
    for (let i = 0; i < wit.length; i++) ev('witness', [wit[i][0], wit[i][1]], { m: 2, p: c.pl, h: Math.min(23, hr + 10), c: [c.ev], x: { cs: c.i, k: c.k, t: wit[i][2], how: wit[i][3], st: l.st || '' } });
  };
  const caseOpen0 = X.caseOpen;
  X.caseOpen = (k, evId, cu, v, pl) => { const c = caseOpen0(k, evId, cu, v, pl); if (WITK[k]) witnesses(ST.T, c); return c; };
  // What the witnesses add up to against x: two for each true clue, one for each false one.
  ST.witPts = (c, x) => { const w = c.wit; if (!w) return 0; let n = 0; for (let i = 0; i < w.length; i++) if (w[i][1] === x.id) n += w[i][2] ? 2 : 1; return n; };
  // Someone the police look at who was somewhere with two or more others when it happened is cleared ('alibi'); home
  // alone gets nothing, and whoever did it has no alibi (they were not where they say). Returns true when cleared.
  ST.alibi = (c, s) => {
    const T = ST.T, e = T.ei[c.ev]; if (!e || s.id === c.cu || (c.al && c.al.length >= 6)) return false;
    const at = ST.whereIs(s, e.d, e.h).pl, h = HH(s); if (at < 0) return false;
    let n = 0;
    if (h && at === h.pl) {
      // At home: only with another grown-up of the house home too, and the police believe a family half the time.
      for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (q && q !== s && !q.aw && !q.jail && !q.d && ageAt(q, e.d) >= 16 && ST.whereIs(q, e.d, e.h).pl === at) n++; }
      if (n < 1 || ST.hashK(T.seed, s.id, c.i, 'fam') < 0.5) return false;
    } else {
      for (let i = 0; i < T.live.length && n < 8; i++) { const q = T.P[T.live[i]]; if (q === s || q.aw || q.jail || q.d || ageAt(q, e.d) < 6) continue; if (ST.whereIs(q, e.d, e.h).pl === at) n++; }
      if (n < 2) return false;
    }
    (c.al || (c.al = [])).push(s.id);
    ev('alibi', [s.id], { m: 2, p: at, h: 10 + Math.floor(ST.hashK(T.seed, s.id, c.i, 'al') * 8), c: [c.ev], x: { cs: c.i, k: c.k, n: n, at: h && at === h.pl ? 'home' : T.L[at].k } });
    return true;
  };

  // ---------- The officer (R29) ----------
  // Each officer leans one way or the other (p.lean, -30 to 30, one roll when hired). A driver pulled over drunk may be
  // driven home instead of booked: the officer's kindness, how he feels about them, kin, their standing and their
  // family's name, his lean and a roll, against 55 ('letoff', Only you know). The town's count of who gets let off
  // (pol.biz.fair: +1 for someone well thought of, kin or from a good name, -1 for someone who isn't) past 3 brings the
  // police before the council, and so does a driver let off who later kills someone (ST.letoffOut).
  const hire0 = ST.hire;
  ST.hire = (p, pl, role, cause) => { hire0(p, pl, role, cause); if (pl && pl.k === 'police' && role !== 'owner' && !p.lean) p.lean = ST.ri(61) - 30; };
  Object.assign(ST.SEV, { letoff: 6 });
  // (The plan's bar of 55 let nobody off in 54 stops over the pasts of seeds 3, 7 and 11: a driver who drinks hard has
  // a low standing, so the sum before the roll is about -15. At 40 about one stop in nine ended in a ride home, 0 to 4 in
  // a town's past; at 30 about one in five.)
  const LETOFF = 30;
  ST.stopped = (p) => {
    const T = ST.T, pol = ST.firstLot('police'); if (!pol || !pol.biz || !pol.biz.staff.length) return { e: -1, o: null };
    const st = pol.biz.staff.map((id) => T.P[id]).filter((q) => q && here(q) && q.job && q !== p); if (!st.length) return { e: -1, o: null };
    const o = st[ST.ri(st.length)], kin = ST.kin(o, p);
    const sc = (o.t[TR.kind] - 50) / 2 + ST.aff(o, p) / 2 + (kin ? 30 : 0) + p.rep / 3 + (ST.famS ? ST.famS(p) / 3 : 0) + (o.lean || 0) + ST.rnd() * 30;
    if (sc <= LETOFF || !okE(T, p.why.drinking)) return { e: -1, o: o }; // (with no drinking on record there is nothing to cite)
    const e = ev('letoff', [p.id, o.id], { m: 2, h: 23, c: [X.hold(p.why.drinking)], x: { s: 1 }, f: 1 });
    X.owe(o, p, e); p.why.letoff = e;
    const r = ST.rumor('letoff', [p.id, o.id], e, [p.id, o.id]); T.ei[e].x.r = r.i;
    ST.kset(pol.biz, 'fair').fair = (pol.biz.fair || 0) + (p.rep > 10 || kin || (ST.famS && ST.famS(p) > 10) ? 1 : p.rep < -20 ? -1 : 0);
    if (pol.biz.fair > 3) ST.raise('police', e, { inc: 1, by: -1 });
    return { e: e, o: o };
  };
  // Booked by an officer who never liked the family: they remember it as being picked on.
  ST.pickedOn = (p, o, e) => {
    if (!o || ST.aff(o, p) > -20) return;
    const T = ST.T, fam = p.pa.concat(p.sp >= 0 ? [p.sp] : []).concat(p.kids);
    for (let i = 0; i < fam.length; i++) { const q = fam[i] >= 0 ? T.P[fam[i]] : null; if (q && here(q) && ageAt(q, ST.C.day) >= 14) { ST.mem(q, e, -2); q.why.pickedon = e; ST.bump1(q, o, -10, -10); } }
    p.why.pickedon = e;
  };
  // A driver let off once who later kills someone drunk: the letting off comes out, and the officer pays for it.
  ST.letoffOut = (p, d) => {
    const T = ST.T, le = p.why.letoff != null ? T.ei[p.why.letoff] : null; if (!le || !le.x) return;
    X.out(le.i);
    const r = le.x.r != null ? T.R[le.x.r] : null; if (r && !r.pub) ST.goPub(r);
    const o = T.P[le.w[1]]; if (o && !o.d) o.rep = clamp(o.rep - 30, -100, 100);
    ST.raise('police', le.i, { inc: 1, by: -1 }); // a stop that went wrong comes before the council
  };
  // Where they stand on looking into the police: anyone picked on, or who knows of a driver let off, is for it; the
  // police and their families, and anyone who was let off, against.
  ST.stancePol = (p) => {
    const T = ST.T, pol = ST.firstLot('police');
    let s = -12 + (50 - p.t[TR.trad]) / 3 + (p.why.pickedon != null ? 40 : 0) - (p.why.letoff != null ? 35 : 0);
    if (pol) for (let i = 0; i < pol.biz.staff.length; i++) { const o = T.P[pol.biz.staff[i]]; if (o === p) s -= 80; else if (o && (ST.kin(o, p) || o.sp === p.id)) s -= 35; }
    return s;
  };
  const enact0 = X.enact;
  X.enact = (is, e) => { enact0(is, e); if (is.k === 'police') { const pol = ST.firstLot('police'); if (pol) { ST.kset(pol.biz, 'fair').fair = 0; for (let i = 0; i < pol.biz.staff.length; i++) { const o = ST.T.P[pol.biz.staff[i]]; if (o) o.lean = Math.round((o.lean || 0) / 2); } } } };
  if (ST.INCK) ST.INCK.police = 'letoff';

  // ---------- Leverage (R22) ----------
  // Someone not very honest (under 35), or who hates them (under -30), who learns the true story of an affair, a theft, a
  // fire or a death on someone's conscience about a council member, the mayor, a shop owner or the bank manager holds it
  // over them: T.hk [holder, subject, rumour, times used, waiting for the vote] (40 at most, the oldest out).
  const LEVK = { affair: 1, theft: 1, arson: 1, guilt: 1 };
  const HKMAX = 40;
  const placed = (T, s) => T.council.seats.indexOf(s.id) >= 0 || T.council.mayor === s.id || (s.job && s.job.role === 'owner') || (X.bankMgr && X.bankMgr() === s.id);
  const isTrue = (T, r, ver) => { const v = r.v[ver]; if (!v || v.tw === 2 || v.dead) return false; if (r.k === 'arson' && r.x && r.x.unproven) { const c = T.cases.find((x) => x.ev === r.ev); return !!(c && c.cu >= 0 && v.w.indexOf(c.cu) >= 0); } return true; };
  const learn0 = ST.learn;
  ST.learn = (q, r, ver, from, look) => {
    const had = r.kn[q.id] != null; learn0(q, r, ver, from, look);
    if (had || !LEVK[r.k] || r.kn[q.id] !== ver || r.pub) return;
    const T = ST.T; if (!T.hk || !isTrue(T, r, ver) || ageAt(q, ST.C.day) < 21) return;
    if ((r.dq && r.dq[q.id]) || (r.no && r.no[q.id])) return; // only a story they believe
    const w = r.v[ver].w;
    for (let i = 0; i < w.length; i++) {
      const s = T.P[w[i]]; if (!s || s === q || !here(s) || s.sp === q.id || s.hh === q.hh || !placed(T, s)) continue;
      if (!(q.t[TR.honest] < 40 || ST.aff(q, s) < -30)) continue; // (35 held almost nothing over anyone)
      let dup = false; for (let n = 0; n < T.hk.length; n++) if (T.hk[n][0] === q.id && T.hk[n][1] === s.id) { dup = true; break; }
      if (dup) continue;
      T.hk.push([q.id, s.id, r.i, 0, 0]); if (T.hk.length > HKMAX) T.hk.shift();
      X.hold(r.ev);
    }
  };
  // The holder's leaning on the next vote: +40 to their side for the one they have over a barrel (sim3.js meeting).
  ST.pressLean = (p, k) => {
    const T = ST.T, hk = T.hk; if (!hk || !hk.length) return 0;
    for (let i = 0; i < hk.length; i++) { const h = hk[i]; if (h[1] !== p.id || !h[4]) continue; const q = T.P[h[0]]; if (!q || !here(q)) continue; const s = ST.stance(q, k); if (Math.abs(s) >= 10) return s > 0 ? 40 : -40; }
    return 0;
  };
  const used = (T, h, u, cz, x0) => {
    const q = T.P[h[0]], s = T.P[h[1]], r = T.R[h[2]];
    h[3]++; h[4] = 0;
    const e = ev('pressed', [q.id, s.id], { m: 3, h: u === 'vote' ? 21 : 18, c: [r.ev].concat(cz || []), x: Object.assign({ s: 1, u: u, k: r.k, r: r.i, n: h[3] }, x0 || {}), f: -2 });
    ST.bump1(s, q, 0, -30); s.sx = Math.min(100, (s.sx || 0) + 15); s.why.strain = e;
    // Pushed three times, someone with the nerve for it tells it themselves first: the story is out, and so is the holder.
    if (h[3] >= 3 && s.t[TR.nerve] > 60) {
      const o = r.ab.find((id) => id !== s.id && T.P[id] && !T.P[id].d);
      const ce = ev('confessed', o != null ? [s.id, o] : [s.id], { m: 3, c: [e, r.ev], x: { k: r.k, r: r.i, hk: q.id }, f: -1 });
      ST.goPub(r); X.hold(ce); q.rep = clamp(q.rep - 20, -100, 100); h[3] = 9;
      if (r.k === 'affair' && s.sp >= 0 && here(T.P[s.sp]) && s.sp !== o) ST.learn(T.P[s.sp], r, 0, s);
    }
    return e;
  };
  // After the vote (sim3.js meeting): those leaned on who went the holder's way.
  ST.pressDone = (is, e, ay) => {
    const T = ST.T, hk = T.hk; if (!hk) return;
    for (let i = 0; i < hk.length; i++) {
      const h = hk[i]; if (!h[4]) continue; const q = T.P[h[0]], s = T.P[h[1]]; h[4] = 0;
      if (!q || !s || !here(q) || T.council.seats.indexOf(s.id) < 0) continue;
      const st = ST.stance(q, is.k), yes = ay.indexOf(s.id) >= 0; if (Math.abs(st) < 10 || (st > 0) !== yes) continue;
      used(T, h, 'vote', [e], { is: is.k, ay: yes ? 1 : 0 });
    }
  };
  ST.hook('month', (C) => {
    const T = ST.T; if (!T.hk || !T.hk.length) return;
    T.hk = T.hk.filter((h) => { const q = T.P[h[0]], s = T.P[h[1]], r = T.R[h[2]]; return q && s && r && here(q) && here(s) && !r.pub && !r.dead && h[3] < 5 && placed(T, s); });
    for (let i = 0; i < T.hk.length; i++) {
      const h = T.hk[i]; if (h[4] || !ch(0.1 * (ST.TEST.press || 1))) continue; // (ST.TEST.press: tests/real.js's forced run)
      const q = T.P[h[0]], s = T.P[h[1]]; if (q.jail || s.jail || q.aw || s.aw) continue;
      // A seat on the council: the next vote. A shop: a job for the holder's grown child (or the holder). A debt the
      // holder owes them: let go.
      if (T.council.seats.indexOf(s.id) >= 0 && T.council.issues.length) { h[4] = 1; continue; }
      if (s.job && s.job.role === 'owner') {
        const pl = T.L[s.job.pl], open = pl && pl.biz && !pl.biz.closed ? ST.rolesOpen(pl) : [];
        if (open.length && !D.COLLEGE[open[0]]) {
          const kids = q.kids.map((id) => T.P[id]).filter((k) => k && here(k) && !k.job && !k.jail && k.st !== 'school' && ageAt(k, C.day) >= 17 && ageAt(k, C.day) < 40);
          const who = kids[0] || (!q.job && q.st === 'jobless' && ageAt(q, C.day) < 64 ? q : null);
          if (who) { const e = used(T, h, 'hire', [], { pl: pl.i, kid: who.id, role: open[0] }); ST.hire(who, pl, open[0]); ev('hired', [who.id], { m: 2, p: pl.i, c: [e], x: { role: open[0] }, f: 2 }); continue; }
        }
      }
      const d = T.D ? T.D.find((x) => !x.paid && !x.bad && x.hs == null && x.a === s.id && x.b === q.id) : null;
      if (d) { d.bad = 1; d.fg = 1; const w = T.W.find((x) => x.k === 'pay' && x.ev === d.ev); if (w) X.resolve(w, false, -1, true); used(T, h, 'debt', [d.ev], { amt: d.amt }); }
    }
  });

  // ======================= S6-C =======================
  // ---------- A name that sticks (R27) ----------
  // Once a year, the story most of the town believes about each grown-up becomes what people call them (p.tag: [key,
  // since, sign, true]): a big event of the last 25 years about them (key 'e' and its id) or public talk (key 'r', the
  // rumour, ':' and the version believed). Its weight is m times how far it reached (100 for news everyone who was here
  // heard; for talk, 100 once a quarter of the grown-ups believe it), times the kind's weight, less half its years, and
  // it has to pass a line (120): it lasts 15 years, up to 25 for the heaviest. (The plan's m times the believers put every
  // event at 750 or more, so every one lasted 25 years and the line never mattered.) Someone jailed for what they did not
  // do carries the name all the same, and only you know it was never true. A big act of
  // goodness ends a shameful one ('tagdropped'). Owners hiring, parents at a wedding, voters, jurors and strangers
  // meeting them read it (ST.tagPts), kin at a third.
  const TAGE = { rescue: [1, 0, 1], checked: [1, 0, 1], crash: [-1, 0, 1], jailed: [-1, 0, 1], killing: [-1, 0, 1.5], embezzle: [-1, 0, 1], huntaccident: [-1, 1, 1], dogbite: [-1, 0, 0.45] };
  const TAGR = { affair: 1, theft: 1, arson: 1 };
  const HERO = { rescue: 1, checked: 1, cleared: 1, spotted: 1 };
  const TAGLINE = 120;
  ST.TAGE = TAGE;
  const tagOk = (e) => { if (e.k !== 'crash') return true; const x = e.x || {}; return !!x.drunk || (x.dead != null && x.dead !== e.w[0]); };
  // The thing a tag names: { e } an event, or { r, v } a rumour and its version. Null when it no longer resolves.
  ST.tagRef = (t) => {
    const T = ST.T; if (!t || typeof t[0] !== 'string') return null;
    if (t[0][0] === 'e') { const e = T.ei[+t[0].slice(1)]; return e ? { e: e } : null; }
    const a = t[0].slice(1).split(':'), r = T.R[+a[0]]; return r && r.v[+a[1]] ? { r: r, v: +a[1] } : null;
  };
  const believesR = (r, ver, o) => r.kn[o.id] === ver && !(r.dq && r.dq[o.id]) && !(r.no && r.no[o.id]);
  // Whether o goes by p's tag: news everybody heard; talk only those who believe it.
  const tagBel = (o, t) => { const f = ST.tagRef(t); if (!f) return false; return f.e ? true : !f.r.dead && believesR(f.r, f.v, o); }; // (talk that died down names nobody: the light save keeps no listeners for it)
  // How much p's name counts with o, up to cap either way (a third for a parent's, child's, brother's or sister's).
  ST.tagPts = (o, p, cap) => {
    if (!o || !p || o === p) return 0;
    const T = ST.T;
    if (p.tag) { if (ST.kin(o, p) || o.sp === p.id) return 0; return tagBel(o, p.tag) ? p.tag[2] * cap : 0; }
    const ks = p.pa.concat(p.kids);
    for (let i = 0; i < ks.length; i++) { const k = ks[i] >= 0 ? T.P[ks[i]] : null; if (k && k.tag && !k.d && !k.aw && k !== o && tagBel(o, k.tag)) return k.tag[2] * cap / 3; }
    return 0;
  };
  // (Once a year on a day of its own from a hash, not January 1: S5-D's calendar.)
  const yearDay = (T, k, y) => Math.floor(ST.hashK(T.seed, k, y) * 365);
  ST.hook('day', (C) => {
    const T = ST.T; if (C.doy !== yearDay(T, 'tags', C.y)) return;
    const day = ST.C.day, from = day - 9131, best = {};
    const offer = (id, w, key, sign, tr) => { const b = best[id]; if (!b || w > b[0]) best[id] = [w, key, sign, tr]; };
    const blocked = (p, d, sign) => { if (sign > 0) return false; const x = p.why.tagdrop; const de = x != null ? T.ei[x] : null; return !!de && d <= de.d; };
    let ad = 0; for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (!q.aw && ageAt(q, day) >= 18) ad++; }
    const quarter = Math.max(8, ad / 4);
    // A jailing for a case the wrong one was found guilty of (its verdict cited): true that they were jailed, never what for.
    const wrongJail = (e) => { const v = e.c && e.c.length ? T.ei[e.c[0]] : null; if (!v || v.k !== 'verdict' || !v.x) return false; const c = T.cases[v.x.cs]; return !!(c && c.wrong); };
    for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i]; if (e.d < from) break; const tk = TAGE[e.k]; if (!tk || e.m < 3 || !tagOk(e)) continue;
      const p = T.P[e.w[tk[1]]]; if (!p || !here(p) || p.aw || ageAt(p, day) < 18 || ageAt(p, e.d) < 16 || blocked(p, e.d, tk[0])) continue;
      const yrs = (day - e.d) / 365.25, w = e.m * 100 * tk[2] - yrs / 2;
      if (w <= TAGLINE || yrs >= 15 + Math.min(10, (w - TAGLINE) / 40) || (best[p.id] && best[p.id][0] >= w)) continue;
      // (A wreck names the driver only when most of the town blames the driver, whatever really happened: S17-B, D20.)
      let tr = e.k === 'jailed' && wrongJail(e) ? 0 : 1; if (e.k === 'crash' && e.x.v && ST.blamed) { if (ST.blamed(e) !== p.id) continue; tr = e.x.v[e.x.tv][0] === p.id ? 1 : 0; }
      offer(p.id, w, 'e' + e.i, tk[0], tr);
    }
    for (let i = 0; i < T.R.length; i++) {
      const r = T.R[i]; if (!r.pub || r.dead || !TAGR[r.k] || r.born < from) continue;
      const yrs = (day - (r.re || r.born)) / 365.25, nb = [];
      for (const k in r.kn) { const q = T.P[+k]; if (q && !q.d && !q.aw && believesR(r, r.kn[k], q)) nb[r.kn[k]] = (nb[r.kn[k]] || 0) + 1; }
      for (let v = 0; v < r.v.length; v++) {
        if (!nb[v] || r.v[v].dead) continue; const w = 3 * 100 * Math.min(1, nb[v] / quarter) - yrs / 2; if (w <= TAGLINE || yrs >= 15 + Math.min(10, (w - TAGLINE) / 40)) continue;
        const tr = isTrue(T, r, v) ? 1 : 0;
        for (let n = 0; n < r.v[v].w.length; n++) { const p = T.P[r.v[v].w[n]]; if (p && here(p) && !p.aw && ageAt(p, day) >= 18 && !blocked(p, r.born, -1)) offer(p.id, w, 'r' + r.i + ':' + v, -1, tr); }
      }
    }
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]], b = best[p.id];
      if (!b) { p.tag = null; continue; }
      if (p.tag && p.tag[0] === b[1]) { p.tag[3] = b[3]; continue; }
      p.tag = [b[1], day, b[2], b[3]];
      const f = ST.tagRef(p.tag); X.hold(f.e ? f.e.i : f.r.ev);
    }
  });
  ST.hook('ev', (e) => {
    if (!HERO[e.k] || (e.k === 'cleared' && !e.w.length)) return;
    const p = ST.T.P[e.w[0]]; if (!p || p.d || !p.tag || p.tag[2] > 0) return;
    const d = ev('tagdropped', [p.id], { m: 2, h: Math.min(23, (e.h != null ? e.h : 12) + 2), c: [e.i], x: { tg: p.tag.slice() } });
    p.why.tagdrop = d; p.tag = null;
  });
  ST.hook('die', (p) => { p.tag = null; });

  // ---------- Town characters (R28) ----------
  // The town's drunk, crank, busybody, teller of old stories and saint (T.chars: ids, -1 for none; T.chars.w the event
  // that left a title empty and its day), read from the record once a year: years of hard drinking and a DUI, times
  // they spoke up at council (p.spk), times they were among the first three to hear a story (p.bz), an old-timer at the
  // coffee table with a head full of memories, favors done for others. A title changes hands only when its holder dies
  // ('lastofkind') or leaves; two years on, the next one ('newchar'). The bartender drives the drunk home (half the
  // wrecks), the crank's words make the paper ('spoke'), the busybody passes talk on half again as often.
  const CHK = ['drunk', 'crank', 'busybody', 'teller', 'saint'];
  ST.CHK = CHK;
  // (The coffee circle alone left the storyteller empty in two towns of three: a usual at the diner or the cafe counts too.)
  const inCoffee = (T, p) => { if (p.g) for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && g.k === 'coffee' && !g.gone) return true; } if (p.rt) for (let i = 0; i < p.rt.length; i++) { const l = T.L[p.rt[i][0]]; if (l && (l.k === 'diner' || l.k === 'cafe')) return true; } return false; };
  const favs = (p) => { let n = 0; if (p.fv) for (const k in p.fv) n += p.fv[k]; return n; };
  const CHS = {
    drunk: (T, p, day) => (p.drink >= 2 ? (okE(T, p.why.drinking) ? (day - T.ei[p.why.drinking].d) / 365.25 : 2) + (p.why.dui != null ? 2 : 0) - 1 : -1), // (a drinking start no longer on record counts as two years)
    crank: (T, p) => p.spk - 1,
    busybody: (T, p) => p.bz - 3 + p.t[TRN] / 100,
    teller: (T, p, day) => (ageAt(p, day) > 65 && inCoffee(T, p) && p.mem.length >= 5 ? p.mem.length - 4 + (ageAt(p, day) - 65) / 4 : -1),
    saint: (T, p) => favs(p) - 15
  };
  ST.charOf = (p) => { const c = ST.T.chars; if (!c || !p) return ''; for (let i = 0; i < CHK.length; i++) if (c[CHK[i]] === p.id) return CHK[i]; return ''; };
  ST.isChar = (p, k) => { const c = ST.T.chars; return !!c && !!p && c[k] === p.id; };
  ST.hook('day', (C) => {
    const T = ST.T, c = T.chars, day = ST.C.day; if (!c || C.doy !== yearDay(T, 'chars', C.y)) return; const w = c.w || (c.w = {});
    const taken = {}; for (let i = 0; i < CHK.length; i++) if (c[CHK[i]] >= 0) taken[c[CHK[i]]] = 1;
    for (let n = 0; n < CHK.length; n++) {
      const k = CHK[n];
      if (c[k] >= 0) { const p = T.P[c[k]]; if (p && here(p) && !p.aw) continue; c[k] = -1; if (p && !p.d && okE(T, p.awEv)) w[k] = [X.hold(p.awEv), day, p.id]; continue; } // (the holder's id: a household's 'left' names every grown-up in it)
      if (w[k] && day - w[k][1] < 730) continue;
      let best = null, bv = 0; // (a new name for a title goes to someone with years in front of them: under 79, the storyteller under 85)
      for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.aw || p.jail || taken[p.id] || ageAt(p, day) < 21 || ageAt(p, day) > (k === 'teller' ? 84 : 78)) continue; const v = CHS[k](T, p, day); if (v > bv) { bv = v; best = p; } }
      if (!best) continue;
      c[k] = best.id; taken[best.id] = 1;
      if (w[k] && okE(T, w[k][0])) ev('newchar', [best.id], { m: 2, h: 8, c: [w[k][0]], x: { k: k, was: w[k][2] != null ? w[k][2] : T.ei[w[k][0]].w[0] } });
      delete w[k];
    }
  });
  ST.hook('die', (p, e) => {
    const T = ST.T, c = T.chars; if (!c) return; const k = ST.charOf(p); if (!k) return;
    c[k] = -1; const w = c.w || (c.w = {});
    if (p.aw || !okE(T, e)) return;
    w[k] = [X.hold(ev('lastofkind', [p.id], { m: 3, h: Math.min(23, (T.ei[e].h != null ? T.ei[e].h : 12) + 1), c: [e], x: { k: k } })), ST.C.day, p.id];
  });
  // Among the first three to hear a story (the busybody's record).
  const learn1 = ST.learn;
  ST.learn = (q, r, ver, from, look) => { const had = r.kn[q.id] != null; learn1(q, r, ver, from, look); if (!had && r.kn[q.id] != null && r.n <= 3 && !look) q.bz = (q.bz || 0) + 1; };
  // Spoke up at a council meeting (sim3.js meeting, for anyone who cares a great deal and has the nerve).
  ST.spokeUp = (p, s, e, is) => { p.spk = (p.spk || 0) + 1; };
  // In play the crank has something to say about anything the council votes on (sim3.js meeting, after the vote), and
  // the paper prints it. (Only once their own feeling about the question passed 45 it came about none in 30 played years.)
  ST.crankAt = (e, is) => {
    const T = ST.T, c = T.chars; if (ST.coarse || !c || c.crank < 0) return;
    const p = T.P[c.crank]; if (!p || !here(p) || p.aw || p.jail || p.d) return;
    const s = ST.stance(p, is.k); if (Math.abs(s) < 10) return;
    p.spk = (p.spk || 0) + 1;
    const ve = T.ei[e]; ev('spoke', [p.id], { m: 1, p: ve ? ve.p : -1, h: 19, c: [e], x: { k: is.k, for: s > 0 ? 1 : 0 } });
  };

  // Data version 12 (PLAN S6): the leverage list and the town characters (filled in S6-B and S6-C). Never rolls.
  X.VSTEP[12] = (T) => {
    if (!T.hk) T.hk = []; if (!T.chars) T.chars = { drunk: -1, crank: -1, busybody: -1, teller: -1, saint: -1, w: {} };
    // (S6-B) A truck from before has a colour from a hash and the day of this step as the day it was bought.
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i], t = h.truck; if (!t || t.v != null) continue; if (t.col == null) t.col = Math.floor(ST.hashK(T.seed, h.i, 'col') * D.COLORS.length) % D.COLORS.length; if (t.d == null) t.d = T.day; }
  };
  X.VMAX = 12;
  const init0 = X.init;
  X.init = (T) => { init0(T); T.hk = []; T.chars = { drunk: -1, crank: -1, busybody: -1, teller: -1, saint: -1, w: {} }; };

  (ST.simLoaded = ST.simLoaded || {}).sim9 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
