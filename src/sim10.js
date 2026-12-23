// Small Town: lives (PLAN-REAL S7, grows in S8). S7-A: dreams kept and lost (R14; I10), and drinking with a real
// course (R16; I11): the bottom, the wife who says it's the flu, the bottle-or-me, the Tuesday meeting in the church
// basement, sponsors, sober anniversaries and what starts it again.
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, P = ST.P, here = ST.here, HH = ST.HH;
  const ch = ST.ch, clamp = ST.clamp;
  const ev = (k, w, o) => ST.ev(k, w, o);
  const okE = (T, x) => x != null && x > 0 && !!T.ei[x];
  const age = (p) => (ST.C.day - p.b) / 365.25;

  // ======================= S7-A: dreams (R14) =======================
  // One dream for life, picked once when someone comes of age (ST.comeOfAge, sim2.js): p.dr { k, since, tries, ev, ok }
  // (ok 1 made it, -1 gave up; ev the last try, or the event that settled it, held). Real outcomes count as tries: passed
  // over for foreman, a lost election, the bank saying no to a shop. Three tries, or 45 for getting out (55 for the
  // rest), and they give up: a secret 'gaveup', a regret in p.rg (up to 4 [kind, event]), purpose and strain.
  D.DREAMS = { foreman: 'Make foreman at the mill', shop: 'A place of their own on Main St', seat: 'A seat on the council', leave: 'Get out of this town', farm: 'A farm of their own', family: 'A big family' };
  const DREAMK = ['foreman', 'shop', 'seat', 'leave', 'farm', 'family'];
  const RGMAX = 4;
  const millFam = (T, p) => p.pa.some((id) => { const q = id >= 0 ? T.P[id] : null; return q && ((q.job && q.job.pl === T.millId) || (q.last && q.last.pl === T.millId)); });
  const farmFam = (T, p) => p.pa.some((id) => { const q = id >= 0 ? T.P[id] : null; return q && q.job && T.L[q.job.pl] && T.L[q.job.pl].k === 'farm'; });
  // What each dream weighs for someone, from who they are and where they come from (0: not for them).
  const dreamW = (T, p, a, wy) => {
    const t = p.t;
    return [
      Math.max(0, t[TR.amb] + (millFam(T, p) ? 30 : -25) - (p.sex === 'f' ? 40 * (1 - wy.women) : 0) - 30),
      Math.max(0, (t[TR.amb] + t[TR.soc]) / 2 - 25),
      Math.max(0, (t[TR.soc] + 100 - t[TR.nerve]) / 2 - 35),
      a < 30 ? Math.max(0, t[TR.amb] - t[TR.trad] / 2 - 5) : 0,
      farmFam(T, p) ? 40 + t[TR.trad] / 4 : 0,
      Math.max(0, (t[TR.kind] + t[TR.trad]) / 2 - 25)
    ];
  };
  // One roll over the weights (squared, so who they are counts). Called once, from comeOfAge.
  ST.dreamPick = (p) => {
    const T = ST.T, C = ST.C, a = age(p); if (a >= 55 || p.dr) return;
    const w = dreamW(T, p, a, ST.WY(C.y)); let s = 0; for (let i = 0; i < w.length; i++) { w[i] *= w[i]; s += w[i]; }
    if (!(s > 0)) return;
    let r = ST.rnd() * s, k = DREAMK[DREAMK.length - 1];
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { k = DREAMK[i]; break; } }
    p.dr = { k: k, since: C.day, tries: 0, ev: -1, ok: 0 };
  };
  const live = (p) => p && p.dr && !p.dr.ok && !p.d;
  // The day it came true: 'dream' (news), citing what did it.
  const madeIt = (p, e) => {
    if (!live(p)) return;
    const T = ST.T; p.dr.ok = 1;
    p.dr.ev = X.hold(ev('dream', [p.id], { m: 3, c: [e.i], x: { k: p.dr.k, yrs: Math.round((ST.C.day - p.dr.since) / 365.25) }, f: 3 }));
    p.n[3] = Math.min(100, p.n[3] + 20); p.md = clamp(p.md + 15, -100, 100) | 0;
  };
  const tried = (p, e) => {
    if (!live(p)) return;
    p.dr.tries++; p.dr.ev = X.hold(e.i);
    if (p.dr.tries >= 3) gaveUp(p, e.i);
  };
  // What tied them down, when no try is on record: the eldest child's birth, else the wedding (their marriage's day).
  const tieDown = (T, p) => {
    for (let i = 0; i < p.kids.length; i++) { const k = T.P[p.kids[i]]; if (k && okE(T, k.bEv)) return k.bEv; }
    return -1;
  };
  const gaveUp = (p, cz) => {
    const T = ST.T; if (!live(p)) return;
    if (!okE(T, cz)) cz = okE(T, p.dr.ev) ? p.dr.ev : tieDown(T, p);
    const e = okE(T, cz) ? ev('gaveup', [p.id], { m: 2, c: [cz], x: { s: 1, k: p.dr.k, tries: p.dr.tries }, f: -2 }) : -1;
    p.dr.ok = -1; if (e > 0) p.dr.ev = X.hold(e);
    const rg = p.rg || (p.rg = []); rg.push([p.dr.k, e]); if (rg.length > RGMAX) rg.shift();
    p.n[3] = Math.max(0, p.n[3] - 15); p.sx = Math.min(100, (p.sx || 0) + 20);
  };
  ST.dreamGaveUp = gaveUp;
  // The parent's regret behind a child's leaving: a mother or father who gave up on getting out, or on a shop of their
  // own (the 'gaveup' event, or 0 when it is not on record; -1 for none).
  ST.parentRegret = (p) => {
    const T = ST.T;
    for (let i = 0; i < p.pa.length; i++) {
      const q = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (!q || !q.rg) continue;
      for (let j = q.rg.length - 1; j >= 0; j--) { const r = q.rg[j]; if (r[0] === 'leave' || r[0] === 'shop') return okE(T, r[1]) ? r[1] : 0; }
    }
    return -1;
  };
  // Too old, or no longer possible (a big family past 45): the yearly look, once a year for everyone.
  ST.hook('year', () => {
    const T = ST.T, L = T.live;
    for (let i = 0; i < L.length; i++) {
      const p = T.P[L[i]]; if (!live(p)) continue;
      const a = age(p), k = p.dr.k, sp = p.sp >= 0 ? T.P[p.sp] : null;
      const late = a >= (k === 'leave' ? 45 : 55) || (k === 'family' && p.kids.length < 3 && ((p.sex === 'f' && a >= 45) || (sp && sp.sex === 'f' && age(sp) >= 45)));
      if (late) gaveUp(p, -1);
    }
  });

  // ======================= S7-A: drinking with a real course (R16) =======================
  // The bottom (p.bot the day, p.why.bottom the event): a DUI, a drunk wreck (a let-off that turned into one too), fired
  // for the drink, a divorce or the money running out that names it, a three-day binge (sim6.js's breaking point), the
  // bottle-or-me, the last child leaving the house, someone who noticed taking them to the meeting. Within 90 days of one
  // the weekly chance of getting sober is twelve times as high (the plan's six left three in four getting sober with no bottom), and the 'sober' cites it.
  const bottom = (p, e) => { if (!p || p.d || p.drink < 2) return; p.bot = ST.C.day; p.why.bottom = e; };
  ST.bottom = bottom;
  const kidsLeftHome = (T, q, gone) => { for (let i = 0; i < q.kids.length; i++) { const k = T.P[q.kids[i]]; if (k.id !== gone && !k.d && !k.aw && k.hh === q.hh) return true; } return false; };
  // One event hook for both: a dream coming true or another try, and a bottom.
  const DK = { promoted: 1, passedover: 1, opened: 1, tookover: 1, farmback: 1, loandenied: 1, election: 1, left: 1, college: 1, enlisted: 1, movedout: 1, dui: 1, crash: 1, fired: 1, divorce: 1, binge: 1, broke: 1 };
  ST.hook('ev', (e) => {
    if (DK[e.k] !== 1) return;
    const T = ST.T, w = e.w, p = w.length ? T.P[w[0]] : null, k = e.k;
    if (k === 'promoted') { if (live(p) && p.dr.k === 'foreman' && e.x && e.x.role === 'foreman' && e.p === T.millId) madeIt(p, e); }
    else if (k === 'passedover') { if (live(p) && p.dr.k === 'foreman') tried(p, e); }
    else if (k === 'opened' || k === 'tookover' || k === 'farmback') {
      const farm = k === 'farmback' || (e.x && e.x.type === 'farm') || (k === 'tookover' && T.L[e.p] && T.L[e.p].k === 'farm');
      if (live(p) && p.dr.k === (farm ? 'farm' : 'shop') && !(k === 'tookover' && e.p === T.millId)) madeIt(p, e);
    } else if (k === 'loandenied') { if (live(p) && (p.dr.k === 'shop' || p.dr.k === 'farm') && e.x && e.x.for === 'shop') tried(p, e); }
    else if (k === 'election') {
      for (let i = 0; i < w.length; i++) { const q = T.P[w[i]]; if (live(q) && q.dr.k === 'seat') madeIt(q, e); }
      const race = T.council.race; if (race) for (let i = 0; i < race.c.length; i++) { const q = T.P[race.c[i]]; if (w.indexOf(q.id) < 0 && live(q) && q.dr.k === 'seat') tried(q, e); }
    } else if (k === 'left' || k === 'college' || k === 'enlisted' || k === 'movedout') {
      if (k === 'left' && live(p) && p.dr.k === 'leave') madeIt(p, e);
      // The last child out of the house: a bottom for a father or mother drinking hard.
      if (p) for (let i = 0; i < p.pa.length; i++) { const q = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (q && q.drink >= 2 && here(q) && (k === 'movedout' || q.hh === p.hh) && !kidsLeftHome(T, q, p.id)) bottom(q, e.i); }
    } else if (k === 'dui') bottom(p, e.i);
    else if (k === 'crash') { if (e.x && e.x.drunk) bottom(p, e.i); }
    else if (k === 'fired') { if (p && p.drink >= 2 && e.c && e.c.indexOf(p.why.drinking) >= 0) bottom(p, e.i); }
    else if (k === 'divorce' || k === 'broke') for (let i = 0; i < w.length; i++) { const q = T.P[w[i]]; if (q && q.drink >= 2 && e.c && e.c.indexOf(q.why.drinking) >= 0) bottom(q, e.i); }
    else if (k === 'binge') bottom(p, e.i);
  });
  // A big family: the third child.
  ST.hook('born', (kid) => {
    const T = ST.T;
    for (let i = 0; i < kid.pa.length; i++) { const q = kid.pa[i] >= 0 ? T.P[kid.pa[i]] : null; if (live(q) && q.dr.k === 'family' && q.kids.length >= 3 && okE(T, kid.bEv)) madeIt(q, T.ei[kid.bEv]); }
  });

  // The Tuesday meeting in the church basement ('aa'): for someone sober within ten years, or drinking with a bottom
  // behind them, or deep in the pills with someone who noticed. Run by sim4.js's circles (groups(), meetings()); it is
  // private (priv): no public moment when someone joins, nobody quietly dropped, and its members are shown only under
  // Only you know.
  D.GROUPS.aa = { n: 'the Tuesday meeting', pl: ['church'], dow: [2], hr: 19, max: 14, min: 3, priv: 1, act: 'at the Tuesday meeting',
    ok: (p, a) => { const T = ST.T, w = p.why; return a >= 18 && ((okE(T, w.sober) && ST.C.day - T.ei[w.sober].d < 3652) || (p.drink >= 1 && p.bot > 0 && okE(T, w.bottom)) || (p.pill >= 2 && okE(T, w.pillhelp))); } };
  const aaOf = (T, p) => { if (!p.g) return null; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && g.k === 'aa') return g; } return null; };
  ST.aaOf = aaOf;
  // Sober the longest: the member whose 'sober' is oldest (and a year old at least).
  const longestSober = (T, g, not) => {
    let best = null, bd = ST.C.day - 365;
    for (let i = 0; i < g.m.length; i++) { const q = T.P[g.m[i]]; if (q === not || q.drink || !here(q) || !okE(T, q.why.sober)) continue; const d = T.ei[q.why.sober].d; if (d < bd) { bd = d; best = q; } }
    return best;
  };
  // (cz: the joining, which is small and may be forgotten, and cz2 what brought them, which is kept.)
  const sponsorFor = (T, g, p, cz, cz2) => {
    const s = longestSober(T, g, p); if (!s) { p.spn = -1; return; }
    p.spn = s.id; ST.bump(p, s, 8, 6); ST.bump(s, p, 6, 4);
    ev('sponsor', [p.id, s.id], { m: 2, c: [cz, cz2], x: { s: 1 }, f: 1 });
  };
  // Someone new at the meeting (from groups(), sim4.js): 'joinedaa' (secret), then the longest sober takes them on.
  X.aaJoin = (g, p) => {
    const T = ST.T, w = p.why;
    const cz = okE(T, w.bottom) && p.drink ? w.bottom : okE(T, w.sober) ? w.sober : okE(T, w.pillhelp) ? w.pillhelp : okE(T, w.bottom) ? w.bottom : -1;
    if (cz < 0) return;
    const je = ev('joinedaa', [p.id], { m: 1, p: X.gplace(g), h: 19, c: [cz], x: { s: 1 } });
    sponsorFor(T, g, p, je, cz);
  };
  // R12's helps (sim6.js): someone who notices a drinker's low stretch may take them to the Tuesday meeting.
  X.aaHelp = (p) => { const g = X.group('aa'); if (g && g.m.indexOf(p.id) < 0 && g.m.length < D.GROUPS.aa.max) { X.joinG(g, p); return 1; } return 0; };

  // How much likelier this week to get sober: twelve times within 90 days of a bottom, three within 60 days of the
  // bottle-or-me, half as likely again at the meeting.
  ST.soberX = (p) => {
    const T = ST.T, C = ST.C, u = p.why.ultimatum;
    return (p.bot && C.day - p.bot < 90 ? 12 : 1) * (okE(T, u) && C.day - T.ei[u].d < 60 ? 3 : 1) * (aaOf(T, p) ? 1.5 : 1);
  };
  // What the 'sober' cites first: the bottom within the year, else the bottle-or-me.
  ST.soberWhy = (p) => {
    const T = ST.T, C = ST.C, w = p.why;
    if (p.bot && C.day - p.bot < 365 && okE(T, w.bottom)) return w.bottom;
    if (okE(T, w.ultimatum) && C.day - T.ei[w.ultimatum].d < 180) return w.ultimatum;
    return -1;
  };
  // Sober now: start the day of the year it is remembered on (sim6.js's day index) and clear the spell's marks.
  ST.soberAt = (p) => { const T = ST.T; if (ST.doyAdd) ST.doyAdd(T, p.id, ST.C.day); p.bot = 0; delete p.why.bottom; delete p.why.ultimatum; };
  // What starts it again (worked out once a week for the sober, so the relapse cites it): the sponsor's death within
  // 60 days, a job lost within 60, a divorce within 120, the week a death they still grieve comes round.
  const trig = [0, -1];
  const relapseTrig = (p) => {
    const T = ST.T, C = ST.C, w = p.why; trig[0] = 1; trig[1] = -1;
    const s = p.spn >= 0 ? T.P[p.spn] : null;
    if (s && s.d && C.day - s.d < 60 && okE(T, s.dEv)) { trig[0] = 5; trig[1] = s.dEv; return trig; }
    if (okE(T, w.jobless) && p.st === 'jobless' && C.day - T.ei[w.jobless].d < 60) { trig[0] = 3; trig[1] = w.jobless; return trig; }
    if (okE(T, w.divorce) && C.day - T.ei[w.divorce].d < 120) { trig[0] = 3; trig[1] = w.divorce; return trig; }
    const g = p.gl;
    if (g) for (let i = 0; i < g.length; i++) { const dd = C.day - g[i][2]; if (dd >= 300 && g[i][1] > 60 && dd % 365.2425 < 7) { const d = T.P[g[i][0]]; if (d && okE(T, d.dEv)) { trig[0] = 4; trig[1] = d.dEv; return trig; } } }
    // At the meeting with the sponsor: half as likely.
    if (s && !s.d && here(s) && aaOf(T, p) && aaOf(T, s) === aaOf(T, p)) trig[0] = 0.5;
    return trig;
  };
  ST.relapseX = (p) => relapseTrig(p)[0];
  ST.relapseWhy = () => trig[1];

  // When the drinking is found out at home, a soft husband or wife tells the neighbours it's the flu ('saidflu',
  // secret): the talk spreads a third as fast (r.cv, read by gossip() in sim2.js) until the town knows. The code reads
  // nerve as worry: the plan's "nerve < 40" is someone with little nerve, here nerve and kindness both over 55 (60 gave none in eight towns).
  ST.coverDrink = (p, e, r) => {
    const T = ST.T, s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null;
    if (!s || !here(s) || s.t[TR.kind] <= 55 || s.t[TR.nerve] <= 55 || !r) return;
    // (m 2: a cover kept on record, so the drinking's page can say who covered for it.)
    r.cv = 1; ev('saidflu', [p.id, s.id], { m: 2, c: [e], x: { s: 1 } });
  };
  // The bottle or me: a husband or wife with nerve to spare (nerve under 35 here) says it once a spell ('ultimatum', a
  // bottom). Sixty days on and still drinking, four in ten leave (the divorce cites it).
  ST.hook('week', (p) => {
    if (p.drink < 2) { if (p.spn >= 0) sponsorWeek(p); return; }
    const T = ST.T, C = ST.C, w = p.why, s = p.sp >= 0 && !p.sep ? T.P[p.sp] : null;
    if (!s || s.d || !here(s) || !here(p)) return;
    const u = okE(T, w.ultimatum) ? T.ei[w.ultimatum] : null;
    if (u) { const dd = C.day - u.d; if (dd >= 60 && dd < 67 && ch(0.4) && ST.divorceX) ST.divorceX(s, p, [u.i, w.drinking], 'apart'); return; }
    if (s.t[TR.nerve] >= 35 || !okE(T, w.drinking) || !ch(0.01)) return;
    const e = ev('ultimatum', [p.id, s.id], { m: 2, c: [w.drinking], h: 22, f: -2 }); w.ultimatum = e; bottom(p, e);
  });
  // A sponsor who died, or moved away, two months back: someone else at the meeting takes them on.
  function sponsorWeek(p) {
    const T = ST.T, C = ST.C, s = T.P[p.spn];
    if (!s || (here(s) && !s.d)) return;
    if (s.d && C.day - s.d < 60) return;
    const g = aaOf(T, p); if (!g || !here(p)) { if (!here(p) || p.d) p.spn = -1; return; }
    const cz = s.d && okE(T, s.dEv) ? s.dEv : okE(T, s.awEv) ? s.awEv : -1;
    if (cz < 0) { p.spn = -1; return; }
    sponsorFor(T, g, p, cz);
  }
  // Sober anniversaries (play only): one, five, ten and twenty years, on the day ('soberyears').
  const SOBERN = { 1: 1, 5: 1, 10: 1, 20: 1 };
  ST.hook('day', (C) => {
    if (ST.coarse || !ST.doyMap) return;
    const T = ST.T, k = C.m === 1 && C.d === 29 ? -1 : C.m * 32 + C.d; if (k < 0) return;
    const ids = ST.doyMap(T)[k]; if (!ids) return;
    for (let n = 0; n < ids.length; n++) {
      const p = T.P[ids[n]]; if (p.d || p.aw || p.drink || !okE(T, p.why.sober)) continue;
      const se = T.ei[p.why.sober]; if (ST.doyKey(se.d) !== k) continue;
      const yrs = Math.round((C.day - se.d) / 365.25); if (SOBERN[yrs] !== 1) continue;
      ev('soberyears', [p.id], { m: 2, c: [se.i], x: { n: yrs } });
    }
  });

  // ======================= Data version 13 (PLAN S7) =======================
  // Grown-ups in an older town get the dream they would have had, from who they are (a hash, never the dice), dated to
  // the day they turned 18 or came here; one who is already past the age gave it up quietly (no event, no regret
  // without a cause). Never rolls.
  const already = (T, p, k) => { const j = p.job, l = j ? T.L[j.pl] : null; return k === 'foreman' ? !!(j && j.role === 'foreman') : k === 'shop' ? !!(j && j.role === 'owner' && l && l.k !== 'farm') : k === 'farm' ? !!(j && j.role === 'owner' && l && l.k === 'farm') : k === 'seat' ? T.council.seats.indexOf(p.id) >= 0 : k === 'family' ? p.kids.length >= 3 : false; };
  X.VSTEP[13] = (T) => {
    const day = T.day, wy = ST.WY(ST.year(day));
    for (let i = 0; i < T.P.length; i++) {
      const p = T.P[i]; if (p.d || p.aw || p.dr || !p.sh) continue;
      const a = (day - p.b) / 365.25; if (a < 18 || a >= 55) continue;
      const w = dreamW(T, p, a, wy); let s = 0; for (let j = 0; j < w.length; j++) { w[j] *= w[j]; s += w[j]; }
      if (!(s > 0)) continue;
      let r = ST.hashK(T.seed, p.id, 'dream') * s, k = DREAMK[DREAMK.length - 1];
      for (let j = 0; j < w.length; j++) { r -= w[j]; if (r < 0) { k = DREAMK[j]; break; } }
      p.dr = { k: k, since: Math.max(p.arr, p.b + 6575), tries: 0, ev: -1, ok: already(T, p, k) ? 1 : 0 };
    }
  };
  X.VMAX = 13;

  (ST.simLoaded = ST.simLoaded || {}).sim10 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
