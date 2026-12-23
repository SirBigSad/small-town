// Small Town: talk and secrets (PLAN-REAL S6). S6-A: the town never forgets (R19; I4): serious talk that has died down
// becomes old talk and can be dredged up again; secrets told to a friend (R20) and betrayed when the friendship breaks;
// lies (R21): an affair denied and found out, blame planted on a rival, a friend who covers for a teenager.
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
  // Talk dies down 520 days after it started or was last dredged up (r.re). Serious talk (ST.SEV 6 or more) that came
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
      if ((ST.SEV[r.k] || 5) >= 6 && (r.pub || r.n >= 5) && aboutHere(T, r)) toOld(T, r);
      else { r.dead = 1; if (r.dq) r.dq = null; if (r.no) r.no = null; } // talk that died down keeps no doubters (S2-A)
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
    const ids = {}, cands = [];
    race.c.concat(race.m).forEach((id) => { const p = T.P[id]; if (p && here(p) && !ids[id]) { ids[id] = 1; cands.push(p); } });
    if (!cands.length) return;
    const best = oldTalkAbout(T, ids, -10), hall = ST.firstLot('hall');
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i], b = best[c.id]; if (!b || !ch(0.5)) continue;
      dredge(T, b[0], c, b[1], [b[1].ev, cz], 'race', hall ? hall.i : -1, 19);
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
    for (let i = 0; i < T.R.length; i++) { const r = T.R[i]; if (r.old && !aboutHere(T, r)) { r.old = 0; r.dead = 1; if (r.dq) r.dq = null; if (r.no) r.no = null; } }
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
  ST.hook('month', (C) => {
    const T = ST.T;
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (p.aw || p.jail || C.day - p.b < 5844) continue; // 16 and up
      const s = ownSecret(T, p); if (!s) continue;
      let r = s[2] || rumourOf(T, s[1], p);
      if (r && (r.pub || r.dead || r.old)) continue; // out already, or old news
      const wo = ST.worryNow(p, T), worry = wo && wo.k === 'secret';
      const o = closest(T, p, r); if (!o) continue;
      const pr = (p.t[TR.soc] + p.t[TR.nerve]) / 1000 * (worry && o.id !== p.sp ? 0.5 : 1);
      if (!ch(pr)) continue;
      if (r && (r.kn[o.id] != null || (r.cf && Object.keys(r.cf).length >= 4))) continue;
      if (r && r.k === 'affair' && o.id === p.sp) continue; // telling a husband or wife about the affair is not confiding
      if (!r) r = ST.rumor(s[0], [p.id], s[1], [p.id]);
      if (!r.v[0] || r.v[0].w.indexOf(p.id) < 0) continue;
      ST.learn(o, r, 0, p);
      (r.cf || (r.cf = {}))[o.id] = p.id;
      ev('confided', [p.id, o.id], { m: 2, h: 20, c: [s[1]], x: { s: 1, r: r.i, k: r.k, wo: worry ? 1 : 0 } });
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
    ow.why['grudge' + p.id] = e;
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
    const c = ev('covered', [b.id, p.id], { m: 1, h: 23, c: [e], x: { s: 1 } });
    ST.bump(p, b, 4, 8);
    return c;
  };

  // Data version 12 (PLAN S6): the leverage list and the town characters (filled in S6-B and S6-C). Never rolls.
  X.VSTEP[12] = (T) => { if (!T.hk) T.hk = []; if (!T.chars) T.chars = { drunk: -1, crank: -1, busybody: -1, teller: -1, saint: -1 }; };
  X.VMAX = 12;
  const init0 = X.init;
  X.init = (T) => { init0(T); T.hk = []; T.chars = { drunk: -1, crank: -1, busybody: -1, teller: -1, saint: -1 }; };

  (ST.simLoaded = ST.simLoaded || {}).sim9 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
