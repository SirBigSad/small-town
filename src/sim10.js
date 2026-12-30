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
  // What tied them down, when no try is on record: a child born or a wedding of their own within the last three years
  // (S7 review: the eldest child's birth, decades back, read as no reason at all), else nothing: the years alone, and they
  // give it up quietly (no event; the regret is kept without one).
  const tieDown = (T, p) => {
    const d0 = ST.C.day - 1096; let best = -1, bd = d0;
    for (let i = 0; i < p.kids.length; i++) { const k = T.P[p.kids[i]]; if (k && k.b > bd && okE(T, k.bEv)) { bd = k.b; best = k.bEv; } }
    if (best < 0 && p.ms > d0 && p.sp >= 0) best = wedOn(T, p.ms, p.id, p.sp);
    return best;
  };
  const gaveUp = (p, cz) => {
    const T = ST.T; if (!live(p)) return;
    if (!okE(T, cz)) cz = okE(T, p.dr.ev) ? p.dr.ev : tieDown(T, p);
    const e = okE(T, cz) ? ev('gaveup', [p.id], { m: 2, c: [cz], x: { s: 1, k: p.dr.k, tries: p.dr.tries }, f: -2 }) : -1;
    p.dr.ok = -1; p.dr.ev = e > 0 ? X.hold(e) : -1;
    const rg = p.rg || (p.rg = []); rg.push([p.dr.k, e]); if (rg.length > RGMAX) rg.shift();
    p.n[3] = Math.max(0, p.n[3] - 15); p.sx = Math.min(100, (p.sx || 0) + 20);
  };
  ST.dreamGaveUp = gaveUp;
  ST.dreamTried = (p, e) => tried(p, ST.T.ei[e]); // (a plan given up counts as one try: S23-A)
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
  // Too old, or no longer possible (a big family past 45): the yearly look, once a year for everyone, on each person's
  // own day of the year (sim8.js's calendar buckets; S7-D: on January 1 it piled 95 'gaveup' onto one day).
  ST.dreamYear = (p) => {
    const T = ST.T; if (!live(p) || p.aw) return;
    if (tooLate(T, p, age(p), p.dr.k, ST.C.day)) gaveUp(p, -1);
  };
  const tooLate = (T, p, a, k, day) => { const sp = p.sp >= 0 ? T.P[p.sp] : null; return a >= (k === 'leave' ? 45 : 55) || (k === 'family' && p.kids.length < 3 && ((p.sex === 'f' && a >= 45) || (!!sp && sp.sex === 'f' && (day - sp.b) / 365.25 >= 45))); };

  // ======================= S7-A: drinking with a real course (R16) =======================
  // The bottom (p.bot the day, p.why.bottom the event): a DUI, a drunk wreck (a let-off that turned into one too), fired
  // for the drink, a divorce or the money running out that names it, a three-day binge (sim6.js's breaking point), the
  // bottle-or-me, the last child leaving the house, someone who noticed taking them to the meeting. Within 90 days of one
  // the weekly chance of getting sober is twelve times as high (the plan's six left three in four getting sober with no bottom), and the 'sober' cites it.
  const bottom = (p, e) => { if (!p || p.d || p.drink < 2) return; p.bot = ST.C.day; p.why.bottom = e; };
  ST.bottom = bottom;
  const kidsLeftHome = (T, q, gone) => { for (let i = 0; i < q.kids.length; i++) { const k = T.P[q.kids[i]]; if (k.id !== gone && !k.d && !k.aw && k.hh === q.hh) return true; } return false; };
  // One event hook for both: a dream coming true or another try, and a bottom.
  const LEAVEOK = { 'the city': 1, 'to find work': 1, 'a job elsewhere': 1, 'a fresh start': 1 };
  const DK = { promoted: 1, passedover: 1, opened: 1, tookover: 1, handover: 1, farmback: 1, loandenied: 1, election: 1, left: 1, college: 1, enlisted: 1, movedout: 1, dui: 1, crash: 1, fired: 1, divorce: 1, binge: 1, broke: 1 };
  ST.hook('ev', (e) => {
    if (DK[e.k] !== 1) return;
    const T = ST.T, w = e.w, p = w.length ? T.P[w[0]] : null, k = e.k;
    if (k === 'promoted') {
      if (!(e.x && e.x.role === 'foreman' && e.p === T.millId)) return;
      if (live(p) && p.dr.k === 'foreman') madeIt(p, e);
      // (S7 review: someone else made foreman is a try for every hand of five years who wanted it; tries had come once a town)
      const st = T.L[T.millId].biz ? T.L[T.millId].biz.staff : [];
      for (let i = 0; i < st.length; i++) { const q = T.P[st[i]]; if (q !== p && live(q) && q.dr.k === 'foreman' && q.job && q.job.role !== 'foreman' && ST.C.day - q.job.since > 1826) tried(q, e); }
    }
    else if (k === 'passedover') { if (live(p) && p.dr.k === 'foreman') tried(p, e); }
    else if (k === 'opened' || k === 'tookover' || k === 'handover' || k === 'farmback') {
      const farm = k === 'farmback' || (e.x && e.x.type === 'farm') || (k === 'tookover' && T.L[e.p] && T.L[e.p].k === 'farm');
      if (live(p) && p.dr.k === (farm ? 'farm' : 'shop') && !(k === 'tookover' && e.p === T.millId)) madeIt(p, e);
    } else if (k === 'loandenied') { if (live(p) && (p.dr.k === 'shop' || p.dr.k === 'farm') && e.x && e.x.for === 'shop' && !(p.plan !== null && p.plan.k === 'shop')) tried(p, e); } // (inside a plan the bank's no is one step's trouble, S23-A)
    else if (k === 'election') {
      for (let i = 0; i < w.length; i++) { const q = T.P[w[i]]; if (live(q) && q.dr.k === 'seat') madeIt(q, e); }
      const race = T.council.race; if (race) for (let i = 0; i < race.c.length; i++) { const q = T.P[race.c[i]]; if (w.indexOf(q.id) < 0 && live(q) && q.dr.k === 'seat') tried(q, e); }
    } else if (k === 'left' || k === 'college' || k === 'enlisted' || k === 'movedout') {
      if (k === 'left' && live(p) && p.dr.k === 'leave' && e.x && LEAVEOK[e.x.why] === 1) madeIt(p, e); // (never pushed out: losing the house, jail, nowhere to live)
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
  // Sober the longest: the member whose 'sober' is oldest (and a year old at least), never the one who sponsors them,
  // and nobody already taking on four (S7 review: one woman had sponsored twelve of fourteen).
  const SPNMAX = 4;
  const spnCount = (T, g, s) => { let n = 0; for (let i = 0; i < g.m.length; i++) { const q = T.P[g.m[i]]; if (q && q.spn === s.id) n++; } return n; };
  const longestSober = (T, g, not) => {
    let best = null, bd = ST.C.day - 365;
    for (let i = 0; i < g.m.length; i++) { const q = T.P[g.m[i]]; if (q === not || q.drink || !here(q) || !okE(T, q.why.sober) || q.spn === not.id) continue; const d = T.ei[q.why.sober].d; if (d < bd && spnCount(T, g, q) < SPNMAX) { bd = d; best = q; } }
    return best;
  };
  // (cz: the joining, which is small and may be forgotten, and cz2 what brought them, which is kept.) The same sponsor
  // again writes nothing new.
  const sponsorFor = (T, g, p, cz, cz2) => {
    const s = longestSober(T, g, p); if (!s) { p.spn = -1; return; }
    if (p.spn === s.id) return;
    p.spn = s.id; ST.bump(p, s, 8, 6); ST.bump(s, p, 6, 4);
    ev('sponsor', [p.id, s.id], { m: 2, c: cz2 != null ? [cz, cz2] : [cz], h: 20, x: { s: 1 }, f: 1 });
  };
  // The next Tuesday from a day (the day itself when it is one).
  const nextTue = (d) => d + ((2 - ST.ymd(d).dow + 7) % 7);
  // Someone new at the meeting (from groups(), sim4.js, on the 1st of a month): on the next Tuesday at seven 'joinedaa'
  // (secret; x.bk for one who has been before), then the longest sober takes them on.
  X.aaJoin = (g, p) => {
    const T = ST.T, w = p.why;
    const cz = okE(T, w.bottom) && p.drink ? w.bottom : okE(T, w.sober) ? w.sober : okE(T, w.pillhelp) ? w.pillhelp : okE(T, w.bottom) ? w.bottom : -1;
    if (cz < 0) return;
    X.hold(cz); ST.todo(nextTue(ST.C.day), 'aajoin', { p: p.id, g: g.i, ev: cz });
  };
  ST.TODO.aajoin = (t) => {
    const T = ST.T, p = P(t.p), g = T.G[t.g]; if (!p || p.d || !here(p) || !g || g.gone || g.m.indexOf(p.id) < 0 || !okE(T, t.ev)) return;
    const bk = p.why.aaj != null ? 1 : 0;
    const je = ev('joinedaa', [p.id], { m: 1, p: X.gplace(g), h: 19, c: [t.ev], x: bk ? { s: 1, bk: 1 } : { s: 1 } });
    p.why.aaj = je;
    sponsorFor(T, g, p, je, t.ev);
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
    if (p.spn >= 0) sponsorWeek(p); // (S7-C: a sponsee back on the bottle too has a sponsor who fell handed on)
    if (p.drink < 2) return;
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
    // (a sponsor who went back to the bottle hands them on too, S7-B: it had left a sponsor who was no longer sober)
    const fell = s && !s.d && here(s) && s.why.sober == null;
    if (!s || (here(s) && !s.d && !fell)) return;
    if (s.d && C.day - s.d < 60) return;
    const g = aaOf(T, p); if (!g || !here(p)) { if (!here(p) || p.d || fell) p.spn = -1; return; } // (S7-C: one who left the meeting keeps no sponsor gone back to the bottle)
    const cz = fell ? (okE(T, s.why.drinking) ? s.why.drinking : -1) : s.d && okE(T, s.dEv) ? s.dEv : okE(T, s.awEv) ? s.awEv : -1;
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

  // ======================= S7-B: being sick (R41) =======================
  // Medicine by the decade: whether someone lives is decided once, at the diagnosis (p.ill.fate 1 lives, -1 dies), from
  // the years' medicine (ST.WY(y).med), their age, and a doctor at the clinic, who catches it early (x 1.15). Fewer of
  // the old get over it in the cold months (S5-D's winter factor, read for the month it would end). The bills come
  // every month it lasts (p.ill.cost, in 1990 dollars, out of the household's spending first: X.hhMoney), unless
  // someone in the house works where there is insurance (D.INSURED, by the kind of place).
  D.INSURED = ['mill', 'school', 'hall', 'bank', 'clinic', 'police'];
  const ILLCOST = { cancer: 900, 'kidney failure': 800, 'a bad heart': 600, 'lung trouble': 450 };
  ST.illCost = (k) => ILLCOST[k] || 500;
  ST.illFate = (p, a, doc, until) => {
    const C = ST.C, wy = ST.WY(C.y), m = ST.ymd(until).m;
    const af = a < 50 ? 1.4 : a < 70 ? 1.1 : 0.85; // the young come through more often, the old less
    return ch(ST.TUNE.recover.v * wy.med * af * (doc ? 1.15 : 1) / (a >= 60 ? ST.cal('die', m) : 1)) ? 1 : -1;
  };
  const sick = (q) => !!(q && q.ill && !q.ill.inj && !q.d && q.ill.cost > 0 && !/^a broken /.test(q.ill.k));
  // Someone in the house works where there is insurance.
  ST.insured = (h) => {
    const T = ST.T;
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (q.job && T.L[q.job.pl] && D.INSURED.indexOf(T.L[q.job.pl].k) >= 0) return true; }
    return false;
  };
  // Who pays whose bills: a household pays its own sick (unless insured), and a caregiver's household pays for the
  // mother or father they look after in another house (R32: the bills land on them). Pure; X.hhMoney reads it.
  const payer = (T, q) => { const c = q.care >= 0 ? T.P[q.care] : null; return c && !c.d && here(c) && c.hh >= 0 && c.hh !== q.hh && c.why.caring != null && T.ei[c.why.caring] && T.ei[c.why.caring].w[0] === q.id ? c.hh : q.hh; };
  const medList = (h, f) => {
    const T = ST.T;
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (sick(q) && payer(T, q) === h.i && !ST.insured(h)) f(q); }
    // (the one they look after, living in another house)
    for (let i = 0; i < h.m.length; i++) { const c = T.P[h.m[i]], ce = c.why && c.why.caring != null ? T.ei[c.why.caring] : null; if (!ce) continue; const q = T.P[ce.w[0]]; if (q && q.hh !== h.i && sick(q) && q.care === c.id && payer(T, q) === h.i && !(q.hh >= 0 && ST.insured(T.H[q.hh]))) f(q); }
  };
  // Medicare (from July 1966) pays most of it for those 65 and over: a quarter is left to the family (S7 review: the bills
  // had taken median savings down 15% on every seed, most of the town's sick being the old).
  const MEDOLD = 0.25;
  ST.medCost = (q) => (ST.C.day - q.b >= 23741 && ST.C.y >= 1967 ? q.ill.cost * MEDOLD : q.ill.cost);
  ST.medBill = (h) => { let n = 0; medList(h, (q) => { n += ST.medCost(q); }); return n; };
  // What the bills still to come add up to (the months left of every illness this household pays for).
  ST.medAhead = (h) => { let n = 0; const d = ST.C.day; medList(h, (q) => { n += ST.medCost(q) * Math.max(1, (q.ill.until - d) / 30); }); return n; };
  // The diagnosis behind the bills this household pays (for the truck sold to pay them), or -1.
  ST.medOf = (h) => { let e = -1; medList(h, (q) => { if (e < 0 && okE(ST.T, q.ill.ev)) e = q.ill.ev; }); return e; };
  // The benefit supper: when the money runs low while someone is sick (under 1,500 put by, or less than twice the bills
  // still to come: the plan's 1,500 alone never came, since the town's sick are mostly the old with money put by), the
  // Lodge (or the church) holds one, two to four weeks on. Once an illness.
  ST.hook('hh', (h) => {
    const T = ST.T, C = ST.C;
    for (let i = 0; i < h.m.length; i++) {
      const q = T.P[h.m[i]]; if (!sick(q) || q.ill.bn || !here(q)) continue;
      const ph = T.H[payer(T, q)]; if (!ph || ph.sav >= Math.max(1500, 2 * ST.medAhead(ph)) || !okE(T, q.ill.ev)) continue;
      q.ill.bn = 1; ST.todo(C.day + 14 + ST.ri(14), 'benefit', { p: q.id, ev: q.ill.ev });
    }
    careMonth(h);
  });
  ST.TODO.benefit = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p); if (!p || p.d || !here(p) || !okE(T, t.ev)) return;
    const h = T.H[payer(T, p)] || HH(p); if (!h) return;
    // Who comes: the sick person's ties, their household's, and their circles' members. One roll each.
    const sc = {}, kin = {};
    const add = (o, s) => { if (!o || o.d || !here(o) || o.hh === h.i || o.hh === p.hh || age(o) < 16) return; if (sc[o.id] == null || sc[o.id] < s) sc[o.id] = s; };
    const ties = (q) => { for (const k in q.r) { const a = q.r[k][0]; if (a > 15) add(P(+k), a); } };
    ties(p); for (let i = 0; i < h.m.length; i++) if (h.m[i] !== p.id) ties(P(h.m[i]));
    if (p.g) for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && !D.GROUPS[g.k].priv) for (let j = 0; j < g.m.length; j++) add(P(g.m[j]), 30); }
    ST.sibs(p).concat(p.kids, p.pa).forEach((id) => { const o = id >= 0 ? P(id) : null; if (o && here(o) && !o.d && o.hh !== h.i && age(o) >= 18) { kin[o.id] = 1; add(o, Math.max(20, ST.aff(o, p)) + 20); } });
    const ids = Object.keys(sc).map(Number).sort((a, b) => a - b), key = {};
    for (let i = 0; i < ids.length; i++) { const o = P(ids[i]); key[o.id] = sc[o.id] + o.t[TR.kind] / 3 + (ST.rnd() - 0.5) * 40; }
    const came = ids.filter((id) => key[id] > 35).sort((a, b) => key[b] - key[a] || a - b).slice(0, 80);
    if (!came.length) return;
    // Each household gives what it can spare (2% of savings, $100 at most), once, until the bills still to come are met
    // (at least 1,000, at most 6,000: S7 review, a supper had raised more than the whole illness cost).
    const seen = {}, cap = Math.round(Math.max(1000, Math.min(6000, ST.medAhead(h)))); let raised = 0, plates = 0, top = null, topG = 0;
    for (let i = 0; i < came.length; i++) {
      const o = P(came[i]), gh = HH(o); if (!gh || seen[gh.i]) continue; seen[gh.i] = 1; plates += gh.m.length;
      const g = gh.sav > 0 ? Math.min(cap - raised, Math.round(Math.min(gh.sav * 0.02, 100))) : 0;
      if (g > 0) { ST.mv('h', gh, 'h', h, g, 'benefit'); raised += g; if (g > topG) { topG = g; top = o; } }
    }
    const lodge = X.group('lodge'), vfd = X.group('vfd'), church = ST.firstLot('church');
    const by = lodge ? 'lodge' : vfd ? 'vfd' : 'church', pl = lodge ? X.gplace(lodge) : vfd ? X.gplace(vfd) : church ? church.i : -1;
    const e = ev('benefit', top ? [p.id, top.id] : [p.id], { m: 3, c: [t.ev], p: pl, h: 17, x: { n: plates, raised: raised, by: by, cm: came.slice(0, 20), top: top ? top.id : -1, tg: topG }, f: 2 });
    for (let i = 0; i < came.length; i++) ST.mem(P(came[i]), e, 2);
    for (let i = 0; i < h.m.length; i++) { const f = P(h.m[i]); if (age(f) < 16) continue; f.n[2] = Math.min(100, f.n[2] + 15); for (const gi in seen) { const gh = T.H[+gi], giver = came.map(P).find((o) => o.hh === gh.i); if (giver) ST.bump1(f, giver, 5, 3); } }
    // Kin who think well enough of them and did not come.
    for (const id in kin) { if (came.indexOf(+id) >= 0) continue; const k = P(+id); if (ST.aff(p, k) <= 0 && ST.aff(k, p) <= 0) continue; ST.bump1(p, k, -8, -4); if (p.why['grudge' + k.id] == null) p.why['grudge' + k.id] = e; }
  };

  // ======================= S7-B: the last weeks (R33) =======================
  // A month before an illness ends (health(), sim2.js), the fate decided at the diagnosis is known to the family. Only
  // when it is death: the children away say they will come home; someone in an open feud with them is sent for, by
  // a kind or faithful one; an honest one may tell the truth at last (a crime someone else went to jail for, an
  // affair, the favourite child); the will is written again by who came.
  D.LASTW = ['Go home and get some sleep. I mean it.', 'Don’t let them sell the house.', 'Tell your brother I wasn’t mad. Not really.', 'Feed the dog. Give it the good stuff.', 'I’m not scared. Don’t you be.', 'Be good to each other. That’s all.', 'Open the window. I want to hear the trucks.', 'You turned out all right. You know that?', 'Did it rain? It smells like rain.', 'I’d do it all again. Most of it.', 'Somebody has to fix that porch step.', 'Don’t make a fuss at the funeral.'];
  ST.lastWeeks = (p) => {
    const T = ST.T, C = ST.C, ill = p.ill; ill.lw = 1;
    if (ill.fate == null) ill.fate = ST.illFate(p, age(p), true, ill.until);
    if (ill.fate > 0 || !okE(T, ill.ev)) return;
    if (p.un !== null) ST.unLast(p); // (the last chance to say it: S17-C, D30)
    // The children away: a promise to come home (kept or broken by how they feel about them).
    for (let i = 0; i < p.kids.length; i++) {
      const k = P(p.kids[i]); if (!k || k.d || !k.aw || k.jail || age(k) < 18 || !ST.canCome(k)) continue;
      X.promise('home', k, p, ill.ev, C.day + 14, { bed: 1 });
      ST.todo(C.day + 3 + ST.ri(10), 'bedside', { p: p.id, o: k.id, ev: ill.ev, kid: 1 });
    }
    // An open feud, someone in the family or with a grudge on record they feel badly about (under -20), or anyone they
    // can't stand (under -40): sent for (two at most), by one roll on kindness and faith.
    let n = 0;
    for (const id in p.r) {
      if (n >= 2) break;
      const o = P(+id), f = p.r[id][4] || (o && o.r[p.id] ? o.r[p.id][4] : 0);
      if (!o || o.d || !here(o) || age(o) < 16) continue;
      const g = p.why['grudge' + o.id] != null ? p.why['grudge' + o.id] : o.why['grudge' + p.id];
      // (a grudge on record with bad feeling on their side counts as bad blood too: the town's open feuds are few)
      const out = !f && ((kinOf(p, o) && p.r[id][0] < -20) || (okE(T, g) && p.r[id][0] < -20) || p.r[id][0] < -40);
      if ((!f && !out) || !ch((p.t[TR.kind] + p.t[TR.faith]) / 170)) continue; // (S7 review: /250 sent for someone about once a town)
      const se = ev('sentfor', [p.id, o.id], { m: 2, c: [ill.ev].concat(f ? [f] : okE(T, g) ? [g] : []), h: 10 + ST.ri(8), f: 1 }); n++;
      ST.todo(C.day + 2 + ST.ri(5), 'bedside', { p: p.id, o: o.id, ev: se });
    }
    // The truth, at the end.
    if (ST.bedTruth(p) >= 0) { /* whose child (S8-A, R23) */ } else
    if (p.t[TR.honest] > 65 && ch(0.5)) {
      const wc = (T.cases || []).find((c) => c.wrong && !c.fixed && c.cu === p.id && T.P[c.def] && !T.P[c.def].d);
      const r = !wc && ST.strainSecret ? ST.strainSecret(p) : null, fav = p.fav >= 0 ? P(p.fav) : null;
      if (wc) X.confessCase(wc, ill.ev);
      else if (r && r.k === 'affair' && okE(T, r.ev)) {
        const other = r.ab.find((id) => id !== p.id && P(id) && !P(id).d), e = ev('confessed', other != null ? [p.id, other] : [p.id], { m: 3, c: [ill.ev, r.ev], x: { k: r.k, r: r.i, end: 1 }, f: -1 });
        ST.goPub(r); X.hold(e);
        if (p.sp >= 0 && here(P(p.sp)) && P(p.sp).id !== other) ST.learn(P(p.sp), r, 0, p);
      } else if (fav && !fav.d && here(fav)) ev('moment', [p.id, fav.id], { m: 1, c: [ill.ev], x: { t: '{0} told {1f}, near the end, what everybody already knew: {1f} was always the favorite.', c: 'family', s: 1 } });
    }
  };
  // At the bedside: a child home (or not), or the other side of a feud who came, or sat in the truck in the lot.
  ST.TODO.bedside = (t) => {
    // (the promise is found by who made it to whom: T.W is thinned each year, so its place in the list moves)
    const T = ST.T, C = ST.C, p = P(t.p), o = P(t.o), w = t.kid ? T.W.find((x) => x.k === 'home' && x.x && x.x.bed && !x.st && x.a === t.o && x.b === t.p) || null : null;
    // (a promise to come home that can no longer be kept is let go quietly, whatever stops it)
    if (!p || !o || o.d || p.d || (t.kid && !okE(T, t.ev))) { if (w && !w.st) X.resolve(w, false, -1, true); return; }
    const aff = ST.aff(o, p);
    if (t.kid) {
      if (ch(0.35 + aff / 150 + o.t[TR.kind] / 300)) { if (w) X.resolve(w, true); const e = ev('cameback', [p.id, o.id], { m: 2, c: [t.ev], x: { k: 'home' }, f: 2 }); ST.bump1(p, o, 15, 10); ST.bump1(o, p, 10, 5); ST.mem(o, e, 2); }
      else { if (w) X.resolve(w, false, -1, true); const e = ev('stayedaway', [p.id, o.id], { m: 2, c: [t.ev], x: { s: 1, k: 'home' }, f: -2 }); ST.bump1(p, o, -10, -10); regret(o, 'never', e); }
      if (p.kids.length && X.writeWill) X.writeWill(p);
      return;
    }
    if (!okE(T, t.ev) || !here(o)) return;
    if (ch(0.2 + o.t[TR.kind] / 200 + o.t[TR.faith] / 400 + aff / 300)) { const e = ev('cameback', [p.id, o.id], { m: 3, c: [t.ev], h: 15, f: 3 }); if ((p.r[o.id] && p.r[o.id][4]) || (o.r[p.id] && o.r[p.id][4])) ST.peace(p, o, e); else { ST.bump1(p, o, 40, 20); ST.bump1(o, p, 40, 20); delete p.why['grudge' + o.id]; delete o.why['grudge' + p.id]; } ST.mem(o, e, 2); }
    else { const e = ev('stayedaway', [p.id, o.id], { m: 3, c: [t.ev], h: 15, x: { s: 1 }, f: -2 }); regret(o, 'never', e); }
  };
  const regret = ST.regretOf = (q, k, e, dead) => { const rg = q.rg || (q.rg = []); rg.push(dead != null ? [k, e, dead] : [k, e]); if (rg.length > RGMAX) rg.shift(); X.hold(e); };
  // When someone dies: last words for someone who knew it was coming (x.lw, by a hash, and who heard them, x.lwt), and
  // what the living never said: an open feud, grief torn by bad blood, or a bitter year between them ('regret', secret).
  ST.hook('die', (p, de) => {
    const T = ST.T, C = ST.C, e = T.ei[de]; if (!e) return;
    if (p.ill && p.ill.lw && !p.ill.inj) {
      const sp = p.wid0 != null ? P(p.wid0) : null, heard = sp && !sp.d && here(sp) ? sp : p.kids.map(P).find((k) => k && !k.d && here(k) && age(k) >= 16) || (p.care >= 0 && P(p.care) && here(P(p.care)) ? P(p.care) : null);
      if (heard) { e.x.lw = Math.floor(ST.hash(p.id, de, 17) * D.LASTW.length); e.x.lwt = heard.id; }
    }
    let n = 0;
    for (const id in p.r) {
      if (n >= 3) break;
      const o = P(+id); if (!o || o.d || !here(o) || age(o) < 16 || !o.r[p.id]) continue;
      const r = o.r[p.id], feud = r[4] || p.r[id][4];
      let torn = false; if (o.gl) for (let i = 0; i < o.gl.length; i++) if (o.gl[i][0] === p.id && o.gl[i][3] === 'torn') torn = true;
      if (!feud && !torn && !(r[0] < -30 && C.day - r[3] < 365)) continue;
      const re = ev('regret', [o.id, p.id], { m: 2, c: [de], x: { s: 1 }, f: -2 }); regret(o, 'unsaid', re, p.id); n++;
    }
    soupDie(p, de);
  });
  // A regret, later (the yearly look): one in four make peace with the dead one's family they feud with, or take to
  // the grave on Sundays.
  ST.hook('year', () => {
    const T = ST.T, C = ST.C, L = T.live, cem = ST.firstLot('cemetery');
    for (let i = 0; i < L.length; i++) {
      const p = T.P[L[i]]; if (!p.rg || !here(p)) continue;
      for (let j = p.rg.length - 1; j >= 0; j--) {
        const r = p.rg[j]; if ((r[0] !== 'unsaid' && r[0] !== 'sorry') || r[3] || !okE(T, r[1]) || C.day - T.ei[r[1]].d > 1826) continue;
        if (!ch(0.25)) continue;
        r[3] = 1; // (done: once a regret)
        const d = P(r[2]), fam = d ? d.kids.concat(d.wid0 != null ? [d.wid0] : []).map(P).filter((q) => q && !q.d && here(q) && p.r[q.id] && p.r[q.id][4]) : [];
        if (fam.length) { ST.peace(p, fam[0], r[1]); break; }
        if (cem && d && okE(T, d.dEv) && !X.rtHas(p, 'grave')) { const rt = [cem.i, 1, 16, C.day, d.dEv, 'grave', d.id]; if (X.rtWhy(p, rt, C.day)) X.startRt(p, cem, 1, 16, d.dEv, 'grave', d.id); }
        break;
      }
    }
  });

  // ======================= S7-B: who looks after Mom (R32) =======================
  // Someone whose memory is going (stage 2 and on), with a long illness, or over 80 and alone or with a husband or wife
  // who is failing: the spouse or one of the children here looks after them (p.care), picked by one ranking: the
  // unmarried, the one on the same street, the one without a job, the one closest to them, a daughter more (more so in
  // the years when fewer women worked). 'caring' cites the fading or the diagnosis; some quit work to do it (the quit
  // is the reason they are out of work). The carer carries the strain (sim6.js), gives up some time with people and
  // purpose, pays the bills when it is another house, and the brothers and sisters who never come by fall in their eyes.
  const needCare = (T, p) => {
    if (!p || p.d || !here(p) || p.jail) return -1;
    const mh = p.hc ? p.hc.find((c) => c[0] === 'mem') : null;
    if (mh && (mh[2] || 1) >= 2 && okE(T, mh[3])) return mh[3];
    if (sick(p) && okE(T, p.ill.ev)) return p.ill.ev;
    if (age(p) < 80) return -1;
    const h = HH(p), sp = p.sp >= 0 ? P(p.sp) : null;
    if (h && h.m.length === 1) { const w = p.wid != null ? P(p.wid) : null; return w && okE(T, w.dEv) ? w.dEv : -1; }
    if (sp && sp.hh === p.hh && !sp.d) { const sh = sp.hc ? sp.hc.find((c) => c[0] === 'mem') : null; if (sh && (sh[2] || 1) >= 2 && okE(T, sh[3])) return sh[3]; if (sick(sp) && okE(T, sp.ill.ev)) return sp.ill.ev; }
    return -1;
  };
  ST.needCare = (p) => needCare(ST.T, p);
  // Looking after someone right now (the one in caring's event still needs it, and they are the one).
  ST.caringNow = (c) => { const T = ST.T, e = c.why && c.why.caring != null ? T.ei[c.why.caring] : null; if (!e) return false; const q = T.P[e.w[0]]; return !!q && q.care === c.id && !q.d && needCare(T, q) > 0; };
  // How heavy it is this week (the strain it adds, sim6.js): 2 for a memory going or a serious illness, else 1 (someone
  // old who can't be left alone long), 0 when not caring.
  ST.careLoad = (c) => { if (!ST.caringNow(c)) return 0; const q = ST.T.P[ST.T.ei[c.why.caring].w[0]]; return sick(q) || (q.hc || []).some((x) => x[0] === 'mem' && (x[2] || 1) >= 2) ? 2 : 1; };
  function careMonth(h) {
    const T = ST.T, C = ST.C;
    for (let i = 0; i < h.m.length; i++) {
      const p = T.P[h.m[i]]; if (age(p) < 60 && !sick(p)) continue;
      const cz = needCare(T, p);
      if (cz < 0) { if (p.care >= 0) p.care = -1; continue; }
      let c = p.care >= 0 ? P(p.care) : null;
      if (c && (c.d || !here(c) || c.jail || !ST.caringNow(c))) { c = null; p.care = -1; }
      if (!c) { c = pickCarer(T, p); if (c) startCare(T, p, c, cz); continue; }
      // The month, for the one doing it.
      c.n[0] = Math.max(0, c.n[0] - 2); c.n[2] = Math.max(0, c.n[2] - 2);
      if (c.id !== p.sp) for (let j = 0; j < p.kids.length; j++) { const s = P(p.kids[j]); if (!s || s === c || s.d || !here(s) || age(s) < 18 || s.hh === p.hh) continue; const r = s.r[p.id]; if (!r || C.day - r[3] > 30) ST.bump1(c, s, -2, -1); }
    }
  }
  function pickCarer(T, p) {
    const C = ST.C, women = ST.WY(C.y).women, home = p.hh >= 0 && T.H[p.hh].pl >= 0 ? T.L[T.H[p.hh].pl] : null, c = [];
    const ok = (q) => q && !q.d && here(q) && !q.jail && age(q) >= 18 && age(q) < 88 && needCare(T, q) < 0;
    const sp = p.sp >= 0 ? P(p.sp) : null; if (ok(sp) && sp.hh === p.hh) c.push(sp);
    for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (ok(k)) c.push(k); }
    if (!c.length) return null;
    const sc = (q) => {
      if (q === sp) return 200;
      const qh = HH(q), ql = qh && qh.pl >= 0 ? T.L[qh.pl] : null;
      const s = ST.aff(q, p) + 50 + (q.sp < 0 ? 20 : 0) + (q.hh === p.hh || (ql && home && ql.st === home.st) ? 15 : 0) + (q.job ? 0 : 15);
      return s * (q.sex === 'f' ? 1 + 0.8 * (1 - women) : 1);
    };
    return X.ranked(c, sc, 20)[0];
  }
  function startCare(T, p, c, cz) {
    const C = ST.C;
    p.care = c.id;
    const k = sick(p) ? 'ill' : (p.hc || []).some((x) => x[0] === 'mem' && (x[2] || 1) >= 2) ? 'mem' : 'old';
    // Some give up work to do it: a kind one, a job not their own, a house that can do without the pay.
    const ch2 = c.job && c.job.role !== 'owner' && c !== P(p.sp) && k !== 'old' && c.t[TR.kind] > 55 && HH(c) && (HH(c).sav > 4000 || ST.adults(HH(c)).some((q) => q !== c && q.job)) && ch(0.35);
    const x = { k: k }; if (c.id === p.sp) x.sp = 1; if (ch2) { const pl = T.L[c.job.pl]; x.quit = pl ? (pl.n || pl.k) : 'work'; x.qp = c.job.pl; }
    const e = ev('caring', [p.id, c.id], { m: c.id === p.sp ? 2 : 3, c: [cz], p: HH(p) ? HH(p).pl : -1, x: x, f: -1 });
    c.why.caring = e; X.hold(e);
    if (ch2) { ST.unhire(c); c.st = 'jobless'; c.jl = C.day; c.why.jobless = e; }
  }

  // ======================= S7-B: who brings the soup (D6) =======================
  // Around a serious illness, the day home from the hospital, or a death in the house: kin, the husband's or wife's
  // family, neighbours who like them, friends, and anyone who owes them a good turn (twice as likely: it pays the turn
  // back, and the debt is cleared) bring food over ('soup'; the one who came is owed one now: X.owe). In play every one
  // of them has a roll on each of the first seven days; in the past, one roll at the time. Brothers, sisters and grown
  // children here who never come while they are laid up: 'nobodycame', and they fall in their eyes.
  D.SOUPS = ['chicken and noodles', 'a pan of lasagna', 'a ham', 'beef stew', 'a tuna casserole', 'a pie', 'a pot of chili', 'a meatloaf', 'cornbread and beans'];
  const soupCands = (T, r) => {
    const out = [], seen = {}, h = HH(r);
    const add = (o, w) => { if (!o || o.d || !here(o) || o.out || seen[o.id] || age(o) < 16 || (h && o.hh === h.i) || sick(o)) return; seen[o.id] = 1; out.push([o, w]); };
    // (anyone who owes them first: helped by r)
    const fv = r.fv; if (fv) for (const k in fv) if (fv[k] > 0) add(P(+k), 0.05);
    const kin = ST.sibs(r).concat(r.kids, r.pa); for (let i = 0; i < kin.length; i++) add(kin[i] >= 0 ? P(kin[i]) : null, 0.12);
    const sp = r.sp >= 0 ? P(r.sp) : r.wid != null ? P(r.wid) : null;
    if (sp) { const sk = ST.sibs(sp).concat(sp.pa); for (let i = 0; i < sk.length; i++) add(sk[i] >= 0 ? P(sk[i]) : null, 0.08); }
    const nb = ST.nbAdults(r); for (let i = 0; i < nb.length; i++) if (ST.aff(nb[i], r) > 10) add(nb[i], 0.05);
    // (people of the same church, S9-A: a kind few)
    const cg = ST.cgOf(r); if (cg >= 0) { const L = T.live; let n = 0; for (let i = 0; i < L.length && n < 6; i++) { const o = P(L[i]); if (o.t[TR.kind] > 62 && o.t[TR.faith] > 55 && ST.cgOf(o) === cg && !seen[o.id] && age(o) >= 25) { add(o, 0.02); if (seen[o.id]) { seen[o.id] = 2; n++; } } } }
    for (const k in r.r) { if (out.length >= 25) break; if (r.r[k][0] > 40) { const o = P(+k); if (o && ST.aff(o, r) > 25) add(o, 0.04); } }
    return out.slice(0, 25);
  };
  const owes = (r, o) => !!(r.fv && r.fv[o.id] > 0);
  const kinOf = (r, o) => r.pa.indexOf(o.id) >= 0 || r.kids.indexOf(o.id) >= 0 || ST.sibs(r).indexOf(o.id) >= 0;
  function soupGo(T, r, o, cause, k) {
    const pb = owes(r, o), h = HH(r);
    const e = ev('soup', [o.id, r.id], { m: 1, c: [cause], p: h ? h.pl : -1, h: 17, x: { k: k, d: Math.floor(ST.hash(o.id, cause, 23) * D.SOUPS.length), pb: pb ? 1 : 0, ch: ST.cgOf(r) >= 0 && ST.cgOf(o) === ST.cgOf(r) && o.t[TR.faith] > 52 && !kinOf(r, o) ? 1 : 0 }, f: 1 });
    if (!ST.coarse && ST.T.ei[e] && !ST.T.ei[e].keep) ST.T.ei[e].keep = ST.C.day + 120; // (kept while the illness or the grief lasts, for Who came by: S7 review)
    if (pb) { r.fv[o.id]--; if (!r.fv[o.id]) { delete r.fv[o.id]; if (r.fe) delete r.fe[o.id]; } }
    if (!pb) X.owe(o, r, e); // (a kindness paid back is square; a new one is owed)
    ST.bump1(r, o, 6, 4); ST.bump1(o, r, 2, 1); ST.listAdd(r, 'dish', e, 60, o.id); // (and the dish has to go back: S16-C, D8)
    if (k === 'death') o.pie = (o.pie || 0) + 1;
  }
  const soupChance = (r, o, w) => w * (0.5 + o.t[TR.kind] / 100) * (owes(r, o) ? 2 : 1);
  // In the past (and for a death, whenever: the house it happened in), one roll each at the time.
  function soupOnce(T, r, cause, k) {
    if (!r || r.d || !here(r)) return;
    const cs = soupCands(T, r); let n = 0;
    for (let i = 0; i < cs.length && n < 8; i++) { const o = cs[i][0], q = soupChance(r, o, cs[i][1]); if (ch(1 - Math.pow(1 - q, 7))) { soupGo(T, r, o, cause, k); n++; } else if (k !== 'death' && kinOf(r, o) && r.pa.indexOf(o.id) < 0 && ST.aff(r, o) >= 0 && !ST.coarse) nobody(T, r, o, cause); }
  }
  function nobody(T, r, o, cause) { ST.bump1(r, o, -5, -2); ev('nobodycame', [r.id, o.id], { m: 1, c: [cause], x: { s: 1 }, f: -1 }); }
  // Whose house a death leaves: the husband or wife, else the eldest grown-up left at home.
  const bereaved = (T, p) => { const s = p.wid0 != null ? P(p.wid0) : p.sp >= 0 ? P(p.sp) : null; if (s && !s.d && here(s)) return s; const h = p.hh0 != null && p.hh0 >= 0 ? T.H[p.hh0] : HH(p); if (!h || h.gone) return null; let b = null; for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q !== p && !q.d && here(q) && age(q) >= 18 && (!b || q.b < b.b)) b = q; } return b; };
  function soupDie(p, de) { if (ST.coarse) soupOnce(ST.T, bereaved(ST.T, p), de, 'death'); }
  const SOUPEV = { diagnosed: 1, hospital: 1 };
  ST.hook('ev', (e) => {
    if (SOUPEV[e.k] === 1 && ST.coarse) { const r = P(e.w[0]); soupOnce(ST.T, r, e.i, e.k === 'hospital' ? 'hosp' : 'ill'); }
    else if (e.k === 'recovered') ST.backTo(P(e.w[0]), e.c && e.c.length ? e.c[0] : -1);
  });
  // In play: the windows of the last seven days (a diagnosis, the day home from the hospital, a death), read from the
  // record each day; who already came is in the record too.
  ST.hook('day', (C) => {
    if (ST.coarse) return;
    const T = ST.T, E = T.E, win = [], came = {};
    for (let i = E.length - 1; i >= 0 && E[i].d >= C.day - 40; i--) {
      const e = E[i]; if (e.d <= T.start) break; // (what happened before the story starts had its one roll in the past: S9-C)
      if (e.k === 'soup' && e.c && e.c.length) (came[e.c[0]] = came[e.c[0]] || {})[e.w[0]] = 1;
      else if (e.k === 'diagnosed' && C.day - e.d < 7 && C.day > e.d) { const r = P(e.w[0]); if (sick(r) && r.ill.ev === e.i) win.push([r, e.i, 'ill', C.day - e.d]); }
      else if (e.k === 'death' && C.day - e.d < 7 && C.day > e.d) { const r = bereaved(T, P(e.w[0])); if (r) win.push([r, e.i, 'death', C.day - e.d]); }
      else if (e.k === 'hospital' && e.x && e.x.u != null && C.day > e.x.u && C.day - e.x.u < 7) { const r = P(e.w[0]); if (r && !r.d && here(r) && !r.out) win.push([r, e.i, 'hosp', C.day - e.x.u]); }
    }
    for (let n = 0; n < win.length; n++) {
      const r = win[n][0], cz = win[n][1], k = win[n][2], d = win[n][3], cm = came[cz] || {}, cs = soupCands(T, r);
      let got = Object.keys(cm).length;
      for (let i = 0; i < cs.length; i++) {
        const o = cs[i][0]; if (cm[o.id]) continue;
        if (got < 8 && ch(soupChance(r, o, cs[i][1]))) { soupGo(T, r, o, cz, k); got++; cm[o.id] = 1; continue; }
        // (once, on the sixth day: the window is days 1 to 6 for all three, and one named never comes after)
        if (d === 6 && k !== 'death' && kinOf(r, o) && r.pa.indexOf(o.id) < 0 && ST.aff(r, o) >= 0) { nobody(T, r, o, cz); cm[o.id] = 1; }
      }
    }
  });
  // The first morning back at their usual place (the diner, the cafe or the bar) after a long illness or a broken hip
  // (sim2.js's health() calls ST.backTo when an injury mends): the regulars clap. In the past too (S7 review: only a
  // diner regular's recovery in play counted, and it never came).
  const BACKK = ['diner', 'cafe', 'bar'];
  const backRt = (T, p) => { const rt = p.rt; if (!rt) return null; for (let k = 0; k < BACKK.length; k++) for (let i = 0; i < rt.length; i++) { const l = T.L[rt[i][0]]; if (l && l.k === BACKK[k] && l.biz && !l.biz.closed) return rt[i]; } return null; };
  ST.backTo = (p, cz) => { const T = ST.T; if (!p || p.d || !here(p) || !okE(T, cz) || !backRt(T, p)) return; X.hold(cz); ST.todo(ST.C.day + 10 + ST.ri(12), 'backdiner', { p: p.id, ev: cz }); };
  ST.TODO.backdiner = (t) => {
    const T = ST.T, p = P(t.p); if (!p || p.d || !here(p) || p.ill || p.out || !okE(T, t.ev)) return;
    const rt = backRt(T, p); if (!rt) return;
    const mates = ST.slotMates(p, X.rtKey(rt)); if (mates.length < 2) return;
    ev('backatdiner', [p.id], { m: 1, c: [t.ev], p: rt[0], h: rt[2], f: 2 });
    for (let i = 0; i < mates.length && i < 12; i++) ST.bump1(mates[i], p, 3, 1);
  };

  // ======================= S7-C: who comes to the funeral (R34; I15) =======================
  // A funeral three to five days after the death (never on a Sunday: then the Monday), at ten or two by a hash. Who
  // comes: the family, friends (who liked them, over 25), and a share of the town that sums up a life: standing / 4,
  // years here / 5, 6 a circle, 4 a council term, coworkers who liked them, the church when they were faithful, 40 for
  // one of the town's characters (S6-C); one roll, plus or minus 15%. Six pallbearers (sons, grandsons, brothers, the
  // Lodge and the fire department), the truck for a fire department man, one living enemy who stayed away ('skipped'),
  // the town's biggest (T.funRec), and in play casseroles on the porch for a week, some from people they didn't expect.
  ST.funeralAt = (d0, p) => {
    const T = ST.T; let d = d0 + Math.floor(ST.hashK(T.seed, p.id, 'fd') * 3);
    if (ST.ymd(d).dow === 0) d++;
    const gs = []; for (let i = 0; i < T.G.length; i++) { const g = T.G[i]; if (!g.gone && !D.GROUPS[g.k].priv && g.m.indexOf(p.id) >= 0) gs.push(g.i); }
    return { d: d, hr: ST.hashK(T.seed, p.id, 'fh') < 0.5 ? 10 : 14, gs: gs };
  };
  // Council terms on record: the elections that seated them.
  const terms = (T, p) => { let n = 0; for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if ((e.k === 'election' || e.k === 'appointed') && e.w.indexOf(p.id) >= 0) n++; } return n; };
  ST.funeral = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p); if (!p) return;
    // Their own church (S9-A, R58); someone with none is buried by the funeral home, at the graveside (x.fh).
    const cgP = ST.cgOf(p), church = cgP >= 0 ? ST.churchLot(T, cgP) : ST.firstLot('cemetery');
    const fam = [], seen = {};
    p.kids.concat(p.pa, ST.sibs(p), p.wid0 != null ? [p.wid0] : []).forEach((id) => { const x = id >= 0 ? P(id) : null; if (x && here(x) && !seen[x.id]) { seen[x.id] = 1; fam.push(x); } });
    const place = p.last ? p.last.pl : -1, faithful = p.t[TR.faith] > 55, friends = [], enemies = [];
    let cow = 0, chu = 0;
    for (let i = 0; i < T.live.length; i++) {
      const o = T.P[T.live[i]]; if (o === p || seen[o.id] || age(o) < 12) continue;
      const r = o.r[p.id];
      if (r && (r[4] || (r[0] < -40 && o.why['grudge' + p.id] != null))) { enemies.push(o); continue; } // (a grudge on record counts: open feuds are few)
      if (r && r[0] > 25) friends.push(o);
      else if (r && r[0] > 0 && place >= 0 && o.job && o.job.pl === place) cow++;
      else if (cgP >= 0 && (faithful || o.t[TR.faith] > 60) && age(o) >= 18 && ST.cgOf(o) === cgP && o.t[TR.faith] > 52) chu++; // (the people of their own church)
    }
    const gs = (t.gs || []).map((i) => T.G[i]).filter((g) => g && !g.gone), yrs = Math.max(0, ((p.d || C.day) - Math.max(p.arr, p.b)) / 365.25);
    const share = Math.max(0, p.rep / 4 + yrs / 5 + 6 * gs.length + 4 * terms(T, p) + cow + chu / 3 + (ST.charOf && ST.charOf(p) ? 40 : 0));
    const all = fam.concat(friends), n0 = Math.max(all.length, Math.round((all.length + share) * (0.85 + ST.rnd() * 0.3))), lot = ST.lockOn(), n = lot ? Math.min(10, n0) : n0; // (S10-C, R73: ten at most in 2020, the rest in their cars)
    // Pallbearers: men of the family first, then the Lodge and the fire department, then friends.
    const mates = {}; gs.forEach((g) => { if (g.k === 'lodge' || g.k === 'vfd') g.m.forEach((id) => { mates[id] = 1; }); });
    const gk = {}; p.kids.forEach((id) => { const k = P(id); if (k) k.kids.forEach((g) => { gk[g] = 1; }); });
    const pbW = (o) => (p.kids.indexOf(o.id) >= 0 ? 60 : gk[o.id] ? 45 : ST.sibs(p).indexOf(o.id) >= 0 ? 40 : seen[o.id] ? 30 : mates[o.id] ? 25 : 0) + Math.max(0, ST.aff(o, p)) / 4;
    const pbC = []; for (let i = 0; i < T.live.length; i++) { const o = T.P[T.live[i]]; if (o.sex === 'm' && o !== p && !o.out && !sick(o) && age(o) >= 16 && age(o) <= 75 && enemies.indexOf(o) < 0 && (seen[o.id] || gk[o.id] || mates[o.id] || (o.r[p.id] && o.r[p.id][0] > 25))) pbC.push(o); }
    const pb = X.ranked(pbC, pbW, 15).slice(0, 6).map((o) => o.id);
    const x = { n: n }; if (cgP < 0) x.fh = 1; if (lot && n0 > n) x.lot = 1;
    if (pb.length) x.pb = pb;
    if (gs.some((g) => g.k === 'vfd')) x.vfd = 1;
    if (ST.served(p)) x.flag = 1; // (S10-A, R68)
    // One who should have come and didn't: the enemy with the worst feeling, unless they came after all.
    let skip = null;
    // Who says a few words (S17-B, D41): of the family and friends, the one closest to them, one who can stand up in front of
    // people sooner than one who can't. What they say is worked out when somebody reads it (close.js Z.speech).
    if ((p.d || C.day) - p.b > 6575) { let sp = null, top = -1e9; for (let i = 0; i < all.length; i++) { const o = all[i]; if (age(o) < 18 || o.out || o.ill || o.jail) continue; const s = (o.r[p.id] ? o.r[p.id][0] : 0) + (p.kids.indexOf(o.id) >= 0 ? 25 : 0) + o.t[TR.nerve] / 4; if (s > top) { top = s; sp = o; } } if (sp && top > 30) x.sp = sp.id; }
    if (enemies.length) { enemies.sort((a, b) => a.r[p.id][0] - b.r[p.id][0] || a.id - b.id); if (ST.ch(0.6)) { skip = enemies[0]; x.skip = skip.id; } }
    const rec = T.funRec;
    if (rec && n > rec.n && T.ei[rec.ev]) { x.big = 1; x.prev = T.ei[rec.ev].w[0]; }
    const fe = ev('funeral', [p.id].concat(fam.slice(0, 4).map((q) => q.id)), { m: x.big && n >= 60 ? 3 : 2, c: [t.ev], p: church ? church.i : -1, h: t.hr != null ? t.hr : 11, x: x });
    if (!rec || n > rec.n) T.funRec = { n: n, ev: X.hold(fe) };
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < Math.min(all.length, i + 6); j++) {
      const a = all[i], b = all[j], r = ST.rel(a, b);
      if (r[4] && ST.ch(0.12)) { ST.peace(a, b, t.ev); } else ST.bump(a, b, 3, 2);
    }
    if (skip) {
      skip.rep = clamp(skip.rep - 3, -100, 100);
      const se = ev('skipped', [skip.id, p.id], { m: 1, c: [fe], f: -1 });
      fam.forEach((q) => { if (age(q) >= 16) { ST.bump1(q, skip, -10, -5); if (q.why['grudge' + skip.id] == null) q.why['grudge' + skip.id] = se; } });
    }
    if (!ST.coarse) casseroles(T, p, fe, t.ev);
  };
  // For a week, households with a kind grown-up who likes the one left (over 20) may bring a dish (0.3), and the kind
  // (over 60) who hardly know them now and then (0.06): 'casserole', the one who came owed one (X.owe). Play only,
  // eight at most; the family, the neighbours and friends who bring the soup (S7-B) are not counted twice.
  function casseroles(T, p, fe, de) {
    const r = bereaved(T, p); if (!r) return;
    const skipIds = {}; soupCands(T, r).forEach((c) => { skipIds[c[0].id] = 1; });
    const rh = HH(r), hhs = {}; let n = 0;
    for (let i = 0; i < T.live.length && n < 8; i++) {
      const o = T.P[T.live[i]]; if (o === r || age(o) < 25 || o.t[TR.kind] <= 50 || skipIds[o.id] || kinOf(r, o) || (rh && o.hh === rh.i) || hhs[o.hh] || o.out || sick(o)) continue;
      const t = o.r[r.id], a = t ? t[0] : 0; if (t && t[4]) continue;
      const u = !(a > 20);
      if (u && !(o.t[TR.kind] > 60 && a >= 0)) continue;
      if (!ST.ch(u ? 0.06 : 0.3)) continue;
      hhs[o.hh] = 1; n++;
      ST.todo(fe > 0 && T.ei[fe] ? T.ei[fe].d + Math.floor(ST.hashK(T.seed, o.id, p.id, 'cs') * 7) : ST.C.day, 'casserole', { p: o.id, r: r.id, ev: de, u: u ? 1 : 0 });
    }
  }
  ST.TODO.casserole = (t) => {
    const T = ST.T, o = P(t.p), r = P(t.r); if (!o || !r || o.d || r.d || !here(o) || !here(r) || !okE(T, t.ev)) return;
    const h = HH(r), e = ev('casserole', [o.id, r.id], { m: 1, c: [t.ev], p: h ? h.pl : -1, h: 17, x: { d: Math.floor(ST.hash(o.id, t.ev, 29) * D.SOUPS.length), u: t.u }, f: 1 });
    X.owe(o, r, e); ST.bump1(r, o, 5, 3); ST.bump1(o, r, 2, 1); o.pie = (o.pie || 0) + 1;
  };

  // ======================= S7-C: feuds handed down (R35) =======================
  // T.ff, the family feuds (30 at most): { a, b (birth surnames), ev (the feud, killing, wreck or will that began it,
  // held), since, heat 0-100, q (the day it last flared), bo (the shops boycotted, 3 at most) }. It begins when two
  // people with family in town fall into a feud, after a killing or a deadly wreck, or a will that cuts someone out
  // across two names, and flares again with each new one. It cools with peace between the names, a marriage across
  // the line and the years (2 a year), and ends quietly after 30 quiet years or when one name has nobody here, or in
  // the maternity ward: a baby with grandparents on both sides ('feudended'). Children of both names come of age at
  // -15 toward each other ('Raised to hate the Pikes'), never best friends across the line; no Hollis shops at a Dorsey
  // shop (X.spend, sim4.js: their homes' trade there is 0.6); a wedding across the line is 'forbidden', at the town hall,
  // with neither father there.
  const FFMAX = 30, plural = (ln) => (/(s|x|z|ch|sh)$/.test(ln) ? ln + 'es' : ln + 's');
  ST.ffOf = (a, b) => { const f = ST.T.ff; if (!f || !a || !b || a === b) return null; for (let i = 0; i < f.length; i++) { const e = f[i]; if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return e; } return null; };
  ST.ffFor = (bn) => { const f = ST.T.ff, out = []; if (f && bn) for (let i = 0; i < f.length; i++) if (f[i].a === bn || f[i].b === bn) out.push(f[i]); return out; };
  ST.ffAcross = (p, q) => !!(p && q && ST.T.ff && ST.T.ff.length && ST.ffOf(p.bn, q.bn));
  ST.ffPlural = plural;
  const kinHere = (p) => { const ks = p.kids.concat(p.pa, ST.sibs(p)); for (let i = 0; i < ks.length; i++) { const q = ks[i] >= 0 ? P(ks[i]) : null; if (q && !q.d && here(q)) return true; } return false; };
  ST.ffAdd = (p, q, e) => {
    const T = ST.T, C = ST.C; if (!p || !q || !p.bn || !q.bn || p.bn === q.bn || !okE(T, e)) return null;
    const ff = T.ff || (T.ff = []); let f = ST.ffOf(p.bn, q.bn);
    if (f) { f.heat = Math.min(100, f.heat + 20); f.q = C.day; return f; }
    if (ff.length >= FFMAX) { let lo = 0; for (let i = 1; i < ff.length; i++) if (ff[i].heat < ff[lo].heat) lo = i; if (ff[lo].heat >= 50) return null; ff.splice(lo, 1); }
    { const n = ST.neverEv(p, q); if (n >= 0) e = n; } // (a reason that never fades is the one handed down: S17-A, D19)
    f = { a: p.bn, b: q.bn, ev: X.hold(e), since: C.day, heat: 60, q: C.day };
    ff.push(f); return f;
  };
  // Bad blood that could go beyond the two of them: only where both have family here to take it up, or the names are at it already.
  ST.ffNew = (p, q, e) => (p && q && p.bn !== q.bn && (ST.ffOf(p.bn, q.bn) || (kinHere(p) && kinHere(q))) ? ST.ffAdd(p, q, e) : null);
  const ffDrop = (T, f) => { const i = T.ff.indexOf(f); if (i >= 0) T.ff.splice(i, 1); };
  ST.hook('ev', (e) => {
    const T = ST.T; if (e.w.length < 2) return;
    // (S7 review: a fight at the bar, a fight at the Thanksgiving table and an eviction start one too; with feuds alone
    // the town held one family feud at a time)
    if (e.k === 'feud' || e.k === 'fight' || e.k === 'tablefight' || e.k === 'evicted') { const p = P(e.w[0]), q = P(e.w[1]); ST.ffNew(p, q, e.i); return; }
    // An affair found out (a true 'confront'): the wronged one's family and the lover's.
    if (e.k === 'confront') {
      const af = e.x && e.x.true && e.c && T.ei[e.c[0]]; if (!af || !af.w || af.w.length < 2) return;
      const p = P(e.w[0]), lid = af.w[0] === e.w[1] ? af.w[1] : af.w[1] === e.w[1] ? af.w[0] : -1, q = lid >= 0 ? P(lid) : null;
      if (p && q && !q.d && p.bn !== q.bn && kinHere(p) && kinHere(q)) ST.ffAdd(p, q, e.i);
      return;
    }
    if (e.k !== 'peace' && e.k !== 'wedding') return;
    if (!T.ff || !T.ff.length) return;
    const p = P(e.w[0]), q = P(e.w[1]), f = p && q ? ST.ffOf(p.bn, q.bn) : null; if (!f) return;
    f.heat -= e.k === 'peace' ? 30 : 25;
    if (f.heat <= 0) ffDrop(T, f);
  });
  // A killing, or a wreck someone else drove: the dead one's family and the other's.
  ST.hook('die', (p, de) => {
    const T = ST.T, e = T.ei[de]; if (!e || !e.c) return;
    for (let i = 0; i < e.c.length; i++) {
      const c = T.ei[e.c[i]]; if (!c || c.w.length < 2 || c.w[1] !== p.id || c.w[0] === p.id) continue;
      if (c.k === 'killing' || (c.k === 'crash' && !(c.x && c.x.pass))) { const q = P(c.w[0]); if (q && !q.d) ST.ffAdd(q, p, c.i); }
    }
  });
  // Coming of age (comeOfAge, sim2.js): -15 toward the other name's children within three years of their age (four
  // at most, the feud the reason), and the line in Shaped by.
  ST.ffGrow = (p, sh) => {
    const T = ST.T; if (!T.ff || !T.ff.length) return;
    const fs = ST.ffFor(p.bn).filter((f) => f.heat >= 25); if (!fs.length) return;
    const f = fs[0], other = f.a === p.bn ? f.b : f.a;
    sh.push('Raised to hate the ' + plural(other)); p.why.ffr = f.ev;
    let n = 0;
    for (let i = 0; i < T.live.length && n < 4; i++) { const o = T.P[T.live[i]]; if (o.bn === other && Math.abs(o.b - p.b) < 1096) { ST.bump1(p, o, -15, -5); if (p.why['grudge' + o.id] == null) p.why['grudge' + o.id] = f.ev; n++; } }
  };
  // The engagement across the line (sim2.js): 'forbidden'.
  ST.ffEngaged = (p, q, e) => { const f = ST.ffAcross(p, q) ? ST.ffOf(p.bn, q.bn) : null; if (f) ev('forbidden', [p.id, q.id], { m: 2, c: [e, f.ev], x: { a: f.a, b: f.b }, f: -1 }); };
  // The fathers who stay away from a wedding across the line (ST.wedding, sim2.js), or null.
  ST.ffFathers = (p, q) => { if (!ST.ffAcross(p, q)) return null; const out = []; [p, q].forEach((x) => { const f = x.pa[1] >= 0 ? P(x.pa[1]) : null; if (f && !f.d && here(f)) out.push(f.id); }); return out; };
  // A baby of both names (by its parents' or its grandmothers' birth names), with a grandparent here: the feud ends in the maternity ward (the plan asks for grandparents on
  // both sides; with one, the parent of the other name stands for that side, or it would come about once in many towns).
  ST.hook('born', (kid, be) => {
    const T = ST.T; if (!T.ff || !T.ff.length) return;
    const mo = kid.pa[0] >= 0 ? P(kid.pa[0]) : null, fa = kid.pa[1] >= 0 ? P(kid.pa[1]) : null; if (!mo || !fa) return;
    // (both names among the baby's grandparents: the mother's side and the father's, each by birth name or a grandmother's)
    const side = (x) => { const g = x.pa[0] >= 0 ? P(x.pa[0]) : null; return g && g.bn && g.bn !== x.bn ? [x.bn, g.bn] : [x.bn]; }, sm = side(mo), sf = side(fa);
    let f = null; for (let i = 0; i < sm.length && !f; i++) for (let j = 0; j < sf.length && !f; j++) if (sm[i] !== sf[j]) f = ST.ffOf(sm[i], sf[j]);
    if (!f) return;
    const gm = mo.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && !x.d && here(x)), gf = fa.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && !x.d && here(x));
    if (!gm.length && !gf.length) return;
    const gs = gm.concat(gf), old = gs.filter((x) => x.sex === 'm').sort((a, b) => a.b - b.b)[0] || gs.sort((a, b) => a.b - b.b)[0];
    const e = ev('feudended', [kid.id, old.id], { m: 3, c: [be, f.ev], x: { a: f.a, b: f.b, yrs: Math.round((ST.C.day - T.ei[f.ev].d) / 365.25) }, f: 3 });
    gm.forEach((a) => gf.forEach((b) => { const r = a.r[b.id]; if (r && r[4]) ST.peace(a, b, e); else ST.bump(a, b, 10, 5); }));
    ffDrop(T, f);
  });
  // Like her mother, or nothing like his father: at 30 and at 45, set against the parent of the same sex (the drink, a
  // divorce, a shop of their own, leaving and coming back), with the parent's event (p.why.like).
  // (A parent dead more than 30 years has no reasons in the lighter save, ST.packLight: read as none either way, so a
  // reopened town goes on like one left running. S7-D: the seed 7 bottle found it.)
  const whyOf = (x) => (x.d && !x.aw && x.d <= ST.C.day - ST.LONG ? NOWHY : x.why), NOWHY = {};
  const likeF = (x) => [x.drink >= 2 || whyOf(x).drinking != null ? 1 : 0, x.ex.length ? 1 : 0, (x.job && x.job.role === 'owner') || (x.last && x.last.role === 'owner') ? 1 : 0, x.back ? 1 : 0];
  const likeEv = (x, i) => [whyOf(x).drinking, whyOf(x).divorce, whyOf(x).biz, -1][i];
  ST.hook('year', () => {
    const T = ST.T, C = ST.C;
    // The feuds cool, and end quietly after 30 quiet years or with one name gone from town.
    if (T.ff && T.ff.length) {
      const names = {}; for (let i = 0; i < T.live.length; i++) names[T.P[T.live[i]].bn] = 1;
      for (let i = T.ff.length - 1; i >= 0; i--) { const f = T.ff[i]; f.heat -= 2; if (f.heat <= 0 || C.day - f.q > 10957 || !names[f.a] || !names[f.b] || !okE(T, f.ev)) T.ff.splice(i, 1); }
    }
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]]; if (!p.sh || !p.sh.length) continue;
      const a = C.y - ST.year(p.b); if (a !== 30 && a !== 45) continue;
      const par = p.pa[p.sex === 'f' ? 0 : 1] >= 0 ? P(p.pa[p.sex === 'f' ? 0 : 1]) : null; if (!par) continue;
      const fp = likeF(par), fc = likeF(p); let any = -1, both = -1;
      for (let j = 0; j < 4; j++) { if (fp[j] && any < 0) any = j; if (fp[j] && fc[j] && both < 0) both = j; }
      if (any < 0) continue;
      const who = par.sex === 'f' ? 'mother' : 'father', pr = p.sex === 'f' ? 'her ' : 'his ', line = both >= 0 ? 'Like ' + pr + who : fc.some((v) => v) ? '' : 'Nothing like ' + pr + who;
      if (!line) continue;
      const k = p.sh.findIndex((s) => /^(Like|Nothing like) (his|her) (mother|father)$/.test(s));
      if (k >= 0) p.sh[k] = line; else p.sh.push(line);
      const le = likeEv(par, both >= 0 ? both : any); p.why.like = okE(T, le) ? X.hold(le) : -1;
    }
  });
  // Three generations in the same job (hiring, sim3.js): a parent or grandparent who held the same role at the same
  // place gives 5 points, and p.gen is which generation they are (2 the second; 0 the first or not on record).
  const heldIt = (q, pl, role) => !!q && ((q.job && q.job.pl === pl.i && q.job.role === role) || (q.last && q.last.pl === pl.i && q.last.role === role));
  ST.genOf = (p, pl, role) => {
    let n = 0; const pa = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x);
    if (pa.some((q) => heldIt(q, pl, role))) n++;
    if (pa.some((q) => q.pa.some((id) => id >= 0 && heldIt(P(id), pl, role)))) n++;
    return n ? n + 1 : 0;
  };
  ST.genPts = (p, pl, role) => (pl && ST.genOf(p, pl, role) ? 5 : 0);
  // A shop owned by a name in a feud (X.spend, sim4.js): { lot: the share of homes with a grown-up of the other name }
  // for feuds with heat 40 or more; the first time, 'boycott' ("No Hollis will shop at Dorsey's").
  X.boycott = (T, nh) => {
    if (!T.ff || !T.ff.length) return null;
    const by = {}, eld = {};
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (h.gone || !h.m.length) continue; const seenN = {}; for (let j = 0; j < h.m.length; j++) { const q = P(h.m[j]); if (!q || age(q) < 18) continue; if (!seenN[q.bn]) { seenN[q.bn] = 1; by[q.bn] = (by[q.bn] || 0) + 1; } if (!eld[q.bn] || q.b < eld[q.bn].b) eld[q.bn] = q; } }
    let out = null;
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (!l.biz || l.biz.pub || l.biz.closed || l.own < 0 || l.k === 'mill' || l.k === 'farm') continue;
      const o = P(l.own); if (!o) continue;
      const fs = ST.ffFor(o.bn); let s = 0;
      for (let j = 0; j < fs.length; j++) {
        const f = fs[j]; if (f.heat < 40) continue;
        const other = f.a === o.bn ? f.b : f.a; if (!by[other]) continue;
        s += by[other] / Math.max(1, nh);
        if (!(f.bo && f.bo.indexOf(l.i) >= 0) && eld[other] && (!f.bo || f.bo.length < 3)) { (f.bo = f.bo || []).push(l.i); ev('boycott', [eld[other].id, o.id], { m: 1, c: [f.ev], p: l.i, x: { a: other, l: l.i }, f: -1 }); }
      }
      if (s) (out = out || {})[l.i] = Math.min(1, s);
    }
    return out;
  };

  // ======================= S7-D: who dies, at what age, of what (Y4) =======================
  // Babies and small children: one small roll a week for everyone under 5 (the weekAll hook runs before ST.weekly stops
  // for the under-5s, past and play alike). A baby's hazard is ST.TUNE.infant (a week, in 1966) times the years' medicine
  // ((0.74 / WY.med) cubed: about a fifth by the 2020s), eight times as high in the first four weeks and 0.6 after; a
  // child of 1 to 4 has ST.TUNE.child. Every such death cites the child's birth, else the parents' wedding (the law
  // b-baby-death); a child with neither on record (born before the town's story, or came with a family) is not rolled.
  // [cause, from year, the weeks it can come: 0 the first four, 1 after]. Born too early only in the first four weeks, a
  // crib death only after (and only by that name from 1970).
  D.DEATHS_BABY = [['born too early', 0, 0], ['a fever', 0, 1], ['a weak heart from birth', 0, 0], ['a weak heart from birth', 0, 1], ['crib death', 1970, 1], ['a fever', 0, 0]];
  D.DEATHS_CHILD = ['a fever', 'the pond behind the house', 'a sickness that went through the school'];
  ST.kidEra = (y) => { const m = ST.WY(y).med; return Math.pow(0.74 / m, 3); };
  // The parents' wedding (T.E is in day order: a binary search to the wedding day).
  const wedOn = (T, day, a, b) => {
    const E = T.E; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d < day) lo = m + 1; else hi = m; }
    for (let i = lo; i < E.length && E[i].d === day; i++) if (E[i].k === 'wedding' && E[i].w.indexOf(a) >= 0 && E[i].w.indexOf(b) >= 0) return E[i].i;
    return -1;
  };
  const parWed = (T, kid) => {
    const mo = kid.pa[0] >= 0 ? T.P[kid.pa[0]] : null, fa = kid.pa[1] >= 0 ? T.P[kid.pa[1]] : null;
    if (!mo || !fa || !(mo.ms > 0)) return -1;
    return wedOn(T, mo.ms, mo.id, fa.id);
  };
  ST.kidCause = (T, kid) => (okE(T, kid.bEv) ? kid.bEv : parWed(T, kid));
  ST.hook('weekAll', (p, a) => {
    if (a >= 5 || p.d || p.aw) return;
    const T = ST.T, C = ST.C;
    const q = a < 1 ? ST.TUNE.infant.v * ((C.day - p.b) < 28 ? 8 : 0.6) : ST.TUNE.child.v;
    if (!ch(q * ST.kidEra(C.y))) return;
    const cz = ST.kidCause(T, p); if (!(cz > 0)) return;
    let c;
    if (a < 1) { const w = C.day - p.b < 28 ? 0 : 1, ok = D.DEATHS_BABY.filter((x) => C.y >= x[1] && x[2] === w); c = ST.pick(ok)[0]; }
    else { c = ST.pick(D.DEATHS_CHILD); if (c === 'the pond behind the house' && !(C.m >= 5 && C.m <= 7)) c = 'a fever'; }
    ST.die(p, c, [cz], c === 'crib death' ? ST.ri(6) : c === 'the pond behind the house' ? 11 + ST.ri(7) : ST.ri(24));
  });
  // A table key of ST.TUNE (rows [from, value]): the value of the last row at or below x, else 1 (S7-D: illM by age).
  // A row may end with an age it holds up to (S8-D: wedYoung by year, under 23): past it, 1.
  ST.tuneAt = (key, x, a) => { const v = ST.TUNE[key].v; if (a == null) { for (let i = v.length - 1; i >= 0; i--) if (x >= v[i][0]) return v[i][1]; return 1; } let out = 1; for (let i = 0; i < v.length; i++) if (x >= v[i][0]) out = a != null && v[i][2] != null && a >= v[i][2] ? 1 : v[i][1]; return out; };

  // ======================= S8-A: babies don't always come easy (R40; I12), family secrets (R23) =======================
  // What each woman's body allows (40 to 99, from a hash, never saved): it scales the chance of a baby (sim2.js marriage).
  ST.fz = (p) => 40 + Math.floor(ST.hashK(ST.T.seed, p.id, 'fz') * 60);
  // A household that would take in a child who isn't theirs (six in ten).
  ST.wantsKid = (h) => !!h && ST.hashK(ST.T.seed, h.i, 'adopt') > 0.4;
  // The newest event of one of these kinds naming both, or -1. Never one that is on record only because the player
  // follows someone (e.fo): what is decided from it would go another way with nobody followed.
  const pairEv = (T, p, q, ks) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (ks[e.k] && !e.fo && e.w.indexOf(p.id) >= 0 && e.w.indexOf(q.id) >= 0) return e.i; } return -1; };
  // The event that brought someone here (their family's arrival, or coming back), or -1: a cause for what has no nearer one.
  const cameEv = (T, p) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < p.arr - 1) break; if ((e.k === 'returned' && e.w.indexOf(p.id) >= 0) || (e.k === 'arrived' && Math.abs(e.d - p.arr) < 2 && e.w.some((id) => id === p.id || p.pa.indexOf(id) >= 0))) return e.i; } return -1; };
  const WEDK = { wedding: 1 }, PAIRK = { dating: 1, engaged: 1, wedding: 1 };
  // Whether these two can have a baby on the way at all (the owner's wish 11): two grown-ups, or a girl of 16 or 17 with
  // the boy she is going with, 16 to 19, in a pair the age rule allows (both under 18, or the couple together since
  // before he turned 18). X.conceive asks it for every path.
  ST.mayCarry = (mo, fa) => {
    if (!mo || !fa || mo.sex !== 'f' || fa.sex !== 'm') return false;
    if (ST.halfBlood(mo, fa) || mo.tf === fa.id || fa.tm === mo.id) return false; // (two who share a parent by blood and don't know it, R23: they may court, but no child ever comes of it)
    const a = age(mo), b = age(fa);
    if (a >= 18) return b >= 18;
    if (a < 16 || b < 16 || b >= 20 || mo.dt !== fa.id) return false;
    return b < 18 ? Math.abs(a - b) <= 2.2 : ST.carry(mo, fa);
  };
  X.conceive = (mo, fa) => {
    if (!ST.mayCarry(mo, fa) || mo.preg) return;
    const C = ST.C, pr = mo.preg = { due: C.day + 258 + ST.ri(16), fa: fa.id, told: 0, c: C.day };
    if (mo.sp === fa.id) {
      // A married woman with someone else: most of the babies are his (R23; the plan's one in four gave two such children
      // in twelve towns' pasts, one in two still under one a town). Only she knows.
      const lv = mo.afr >= 0 ? P(mo.afr) : null;
      if (lv && lv.sex === 'm' && here(lv) && age(lv) >= 18 && age(mo) >= 18 && !ST.halfBlood(mo, lv) && ch(0.9)) pr.tf = lv.id;
    } else pr.um = 1;
    if (mo.sp === fa.id) ST.unBaby(mo, fa, pr); // (she may not have said it yet: S17-C, D30)
    if (mo.sp === fa.id) X.askAfter(mo, 'baby', -1, 1); // (a friend notices she looks pale, S12-A, D31)
  };
  // A couple going together (the weekly look, sim2.js romance): most often at 18 and 19, less where it was a disgrace.
  ST.umWeek = (p, q) => {
    const mo = p.sex === 'f' ? p : q, fa = mo === p ? q : p; if (mo.preg || !ST.mayCarry(mo, fa)) return;
    const a = age(mo), C = ST.C; if (a >= 43) return;
    const last = mo.kids.length ? P(mo.kids[mo.kids.length - 1]) : null; if (last && C.day - last.b <= 400) return;
    if (ch(0.0015 * (1.4 - 0.2 * ST.WY(C.y).shame.pregnant) * (a < 18 ? 0.5 : a < 20 ? 2 : a < 24 ? 1.4 : 1) * ST.fz(mo) / 70)) X.conceive(mo, fa);
  };
  // A baby lost in the first three months, one in nine or so (sim4.js body, each week before anyone is told): only the
  // two of them know. Cites the baby they had, the wedding, or how they got together.
  ST.lostBaby = (p) => {
    const T = ST.T, pr = p.preg, fa = P(pr.fa); p.preg = null;
    const last = p.kids.length ? P(p.kids[p.kids.length - 1]) : null, cz = [fa ? pairEv(T, p, fa, PAIRK) : -1, last && last.bEv ? last.bEv : -1].filter((c) => okE(T, c)).slice(0, 1);
    if (!cz.length) return; // (nothing on record to hang it on: the founding couples' first years)
    const who = fa && !fa.d && !ST.hides(p, 'baby') ? fa : null, e = ev('miscarried', who ? [p.id, who.id] : [p.id], { m: 2, c: cz, x: { s: 1 }, f: -2 });
    X.hold(e); ST.mem(p, e, -3); if (who && here(who)) ST.mem(who, e, -2);
    if (!who && p.un !== null) ST.unLost(p, e); // (he never knew there was one: S17-C, D30)
  };
  // The day a baby comes (sim4.js body): one in 330 is stillborn, one in 65 comes with a twin.
  ST.deliver = (p, pr) => {
    const T = ST.T, fa = P(pr.fa), grown = age(p) >= 18;
    const rs = pr.r != null ? T.R[pr.r] : null; if (rs && !rs.dead) { rs.dead = 1; rs.dq = null; rs.no = null; } // everyone can see the baby now
    if (grown && ch(0.003)) {
      const cz = [pr.ev || -1, fa ? pairEv(T, p, fa, PAIRK) : -1, p.kids.length ? P(p.kids[p.kids.length - 1]).bEv || -1 : -1].filter((c) => okE(T, c)).slice(0, 1);
      if (cz.length) { const w = fa && !fa.d ? [p.id, fa.id] : [p.id], e = ev('stillborn', w, { m: 3, c: cz, f: -3 }); X.hold(e); w.forEach((id) => { const q = P(id); if (here(q)) { ST.mem(q, e, -3); q.md = Math.max(-100, (q.md || 0) - 25); } }); return; }
    }
    const o = { tf: pr.tf != null ? pr.tf : -1, um: pr.um && p.sp !== pr.fa ? 1 : 0, plain: pr.ado ? 1 : 0 };
    const k1 = ST.birth(p, fa, o), kids = [k1];
    if (ch(0.015)) { const k2 = ST.birth(p, fa, o); kids.push(k2); T.ei[k1.bEv].x = Object.assign(T.ei[k1.bEv].x || {}, { tw: k2.id }); T.ei[k2.bEv].x = Object.assign(T.ei[k2.bEv].x || {}, { tw: k1.id, tw2: 1 }); T.ei[k2.bEv].h = T.ei[k1.bEv].h; } // (the same hour: a few minutes later)
    if (o.tf >= 0) { const ae = ST.affairEv(p, P(o.tf)); kids.forEach((k) => { ST.rumor('blood', [p.id, o.tf], X.hold(okE(T, ae) ? ae : k.bEv), [p.id], { kid: k.id }); }); }
    if (pr.ado) ST.todo(ST.C.day + 2 + ST.ri(5), 'adoout', { p: p.id, a: pr.ado[0], b: pr.ado[1], ks: kids.map((k) => k.id), ev: pr.ev });
    else if (pr.tn && p.sp < 0) ST.todo(ST.C.day + 20 + ST.ri(20), 'gma', { p: p.id, kid: k1.id });
  };
  // Not married, and expecting (sim4.js body, about the third month): it is news (R40). At 16 or 17 the family is told
  // first, and the town finds out when it shows.
  ST.expectUm = (p) => {
    const T = ST.T, C = ST.C, pr = p.preg, fa = P(pr.fa), teen = age(p) < 18, okF = fa && !fa.d;
    const cz = [okF ? pairEv(T, p, fa, PAIRK) : -1, p.bEv, okF ? fa.bEv : -1, cameEv(T, p), okF ? cameEv(T, fa) : -1, T.foundEv].find((c) => okE(T, c));
    const e = ev('expecting', okF ? [p.id, fa.id] : [p.id], { m: 3, h: 9 + ST.ri(10), c: [cz], x: teen ? { mo: ST.ymd(pr.due).m, um: 1, tn: 1, s: 1 } : { mo: ST.ymd(pr.due).m, um: 1 }, f: teen ? -1 : 1 });
    X.hold(e); pr.ex = 1; pr.ev = e; ST.mem(p, e, -1);
    const kn = [p.id]; if (okF && here(fa)) kn.push(fa.id); if (!teen && HH(p)) HH(p).m.forEach((id) => { if (kn.indexOf(id) < 0 && age(P(id)) >= 14) kn.push(id); });
    pr.r = ST.rumor('pregnant', [p.id], e, kn).i;
    if (teen) { pr.tn = 1; ST.todo(C.day + 2 + ST.ri(7), 'tpar', { p: p.id, ev: e }); ST.todo(C.day + 40 + ST.ri(20), 'tshow', { p: p.id, ev: e }); return; }
    pr.told = 1; plan(p, pr);
    if (!(p.eng > C.day) && okF && here(fa) && fa.sp < 0 && ch(p.dt === fa.id ? 0.06 : 0.3)) ST.todo(C.day + 20 + ST.ri(90), 'gone', { p: p.id, ev: e });
  };
  // What they do about it: married within two months (often, in the years when it was a disgrace), the baby adopted by a
  // couple in town who want one (only for the youngest), or she raises it at home.
  const plan = (p, pr) => {
    const T = ST.T, C = ST.C, fa = P(pr.fa), sh = ST.WY(C.y).shame.pregnant, teen = age(p) < 18;
    if (fa && !fa.d && here(fa) && !fa.jail && p.dt === fa.id && !(p.eng > C.day)) {
      let pr1 = Math.min(0.9, 0.2 + 0.28 * sh);
      if (teen) { const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).find((q) => q && here(q)); pr1 = age(fa) < 20 && par ? Math.min(0.85, (par.t[TR.trad] + par.t[TR.faith]) / 200 * (0.25 + 0.35 * sh)) : 0; }
      if (ch(pr1)) { ST.engage(p, fa, { shot: 1, c: pr.ev }); return; }
    }
    if (teen && ch(0.12 + 0.16 * sh)) { const c = couple(p, p.pa); if (c) pr.ado = c; }
  };
  // What two people have been to each other, newest first: the cause a breakup, an engagement or a wedding called off goes back to.
  ST.pairWhy = (p, q, ks) => pairEv(ST.T, p, q, ks || PAIRK);
  // The wedding is off (S12-S13 prep: before, only two who shared a parent ever called one off, and nobody met it in 16
  // towns; about one engagement in fifteen ends so now). What they say: the money when there is trouble with it, too soon
  // when they are young or have not been going together long, else that they wanted different things. No dice.
  ST.callOff = (p, q, yrs) => {
    const T = ST.T, hp = HH(p), hq = HH(q), r = p.st === 'jobless' || q.st === 'jobless' || (hp && hp.sav < 500) || (hq && hq.sav < 500) ? 0 : yrs < 1.3 || Math.min(age(p), age(q)) < 21 ? 1 : 2;
    const e = ev('calledoff', [p.id, q.id], { m: 3, c: [ST.pairWhy(p, q, { engaged: 1, dating: 1 })], x: { r: r }, f: -3 });
    p.dt = q.dt = -1; p.eng = q.eng = 0; ST.bump(p, q, -20, -10); ST.mem(p, e, -2); ST.mem(q, e, -2);
  };
  // Promised to each other (sim2.js romance, and in a hurry with a baby coming: o.shot, o.c the event behind it). Half
  // brother and sister by blood who don't know it: the wedding is never set (TODO.heldeng below).
  ST.engage = (p, q, o) => {
    const C = ST.C, shot = o && o.shot, e = ev('engaged', [p.id, q.id], shot ? { m: 2, c: [o.c], x: { shotgun: 1 }, f: 1 } : { m: 2, c: [pairEv(ST.T, p, q, { dating: 1 }), o && o.c ? o.c : -1], f: 3 });
    ST.ffEngaged(p, q, e);
    let d = shot ? C.day + 30 + ST.ri(31) : ST.wedDay(C.day + 60 + ST.ri(200), p, q);
    if (shot) while (ST.hol(d)) d++;
    p.eng = q.eng = d;
    if (ST.halfBlood(p, q)) { ST.todo(C.day + 8 + ST.ri(14), 'heldeng', { a: p.id, b: q.id, ev: e }); return e; }
    const w = ST.wedPlan(p, q, d); ST.todo(d, 'wedding', { a: p.id, b: q.id, ev: e, hall: w[0], hr: w[1], shot: shot ? 1 : 0 });
    return e;
  };
  // A couple married at 16 or 17 lives with her family, or his (a house of their own would leave two children alone in it).
  ST.wedYoungHome = (p, q, e) => {
    const g = p.sex === 'f' ? p : q, b = g === p ? q : p, adult = (x) => { const h = HH(x); return h && ST.adults(h).some((o) => o !== p && o !== q); };
    if (adult(g)) { ST.moveIn(b, HH(g), e); return true; }
    if (adult(b)) { ST.moveIn(g, HH(b), e); return true; }
    return false;
  };
  // Telling the parents, a few days on.
  ST.TODO.tpar = (t) => {
    const T = ST.T, p = P(t.p), pr = p && p.preg; if (!pr || p.d || !here(p) || !okE(T, t.ev)) return;
    const pas = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((q) => q && here(q)), h = HH(p);
    const par = pas.find((q) => q.hh === p.hh) || pas[0] || (h ? ST.adults(h).filter((q) => q !== p).sort((a, b) => a.b - b.b)[0] : null);
    if (par) {
      const e = ev('toldparents', [p.id, par.id], { m: 3, c: [t.ev], h: 18 + ST.ri(4), x: { s: 1 }, f: -2 }), boy = P(pr.fa), r = T.R[pr.r];
      X.hold(e); pr.tp = e; ST.mem(par, e, -1);
      if (r) ST.adults(HH(par) || h).forEach((q) => { if (q !== p) ST.learn(q, r, 0, p); });
      if (boy) pas.forEach((q) => { if (q.t[TR.trad] > 60) ST.bump1(q, boy, -15, -10); });
      if (h) h.ten += 10;
    }
    plan(p, pr);
  };
  // It shows: the town knows, school may be over for her, and the boy may be gone.
  ST.TODO.tshow = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p), pr = p && p.preg; if (!pr || p.d) return;
    // (On a day there is school, or in the summer: not over Christmas or on a Sunday.)
    if ((ST.schoolOff(C.day, C) || 'summer') !== 'summer' || ((C.dow === 0 || C.dow === 6) && ST.schoolOff(C.day, C) !== 'summer')) { ST.todo(C.day + 1, 'tshow', t.n ? { p: t.p, ev: t.ev, n: t.n } : { p: t.p, ev: t.ev }); return; }
    pr.told = 1; X.out(t.ev); if (pr.tp) X.out(pr.tp);
    if (!here(p) || !okE(T, t.ev)) return;
    if (p.st === 'student' && ch(Math.max(0.05, Math.min(0.9, (ST.WY(C.y).shame.pregnant - 0.35) * 0.45)))) {
      const off = ST.schoolOff(C.day, C) === 'summer', e = ev('leftschool', [p.id], { m: 2, p: ST.firstLot('school') ? ST.firstLot('school').i : -1, h: 15, c: [t.ev], x: { mo: C.m, su: off ? 1 : 0 }, f: -2 });
      p.st = 'home'; p.edu = 0; ST.mem(p, e, -2);
    }
    const pas = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((q) => q && here(q)), fa = P(pr.fa);
    if (fa && !(p.eng > C.day) && p.sp !== fa.id && ch(0.1 + (pas.some((q) => ST.aff(q, fa) < -10) ? 0.25 : 0))) ST.TODO.gone({ p: p.id, ev: t.ev });
  };
  // The father leaves before the baby comes.
  ST.TODO.gone = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p), pr = p && p.preg, fa = pr ? P(pr.fa) : null;
    if (!pr || p.d || !here(p) || !fa || fa.d || !here(fa) || fa.jail || fa.sp >= 0 || p.eng > C.day || !okE(T, t.ev)) return;
    const h = HH(fa); if (!h || (age(fa) >= 18 && h.m.some((id) => age(P(id)) < 18) && ST.adults(h).length < 2)) return;
    const e = ev('boyleft', [p.id, fa.id], { m: 2, c: [t.ev], h: 7, f: -2 }); X.hold(e); ST.mem(p, e, -2);
    p.pa.concat([p.id]).forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q)) { ST.bump1(q, fa, -25, -30); q.why['grudge' + fa.id] = e; } });
    ST.leave1(fa, 'left town', [e], 1);
  };
  // A few weeks after the birth: her mother raises it with her.
  ST.TODO.gma = (t) => {
    const p = P(t.p), k = P(t.kid), gm = p && p.pa[0] >= 0 ? P(p.pa[0]) : null;
    if (!k || k.d || !here(p) || !gm || !here(gm) || gm.hh !== p.hh || k.hh !== p.hh || !okE(ST.T, k.bEv)) return;
    const e = ev('grandmaraised', [p.id, gm.id, k.id], { m: 1, c: [k.bEv], f: 1 }); ST.T.ei[e].keep = 1; ST.bump(p, gm, 6, 6); ST.bump1(gm, k, 20, 10);
  };

  // ---------- Taken in: fostering and adoption ----------
  // A married couple here, five years or more, no children, who want one: the best by how they feel about the family
  // (ids: the parents), or null. min: the years married.
  const childless = (p) => !p.kids.some((k) => P(k) && !P(k).d);
  const couple = (kin, ids, no) => {
    const T = ST.T, C = ST.C, out = [];
    for (let i = 0; i < T.live.length; i++) {
      const w = T.P[T.live[i]]; if (w.sex !== 'f' || w.sp < 0 || w.sep || w.jail || !here(w)) continue;
      const s = P(w.sp), h = HH(w); if (!s || !here(s) || s.jail || !h || s.hh !== w.hh || h.i === no || w === kin) continue;
      if (s.sex !== 'm' || C.day - (w.ms || C.day) < 1826 || age(w) < 24 || age(w) > 55 || w.preg || !ST.wantsKid(h) || !childless(w) || !childless(s) || h.sav < -1000) continue;
      out.push(w);
    }
    if (!out.length) return null;
    const w = X.ranked(out, (o) => { let v = o.t[TR.kind] / 2; (ids || []).forEach((id) => { if (id >= 0) v += ST.aff(o, P(id)); }); return v; }, 25)[0];
    return [w.id, w.sp];
  };
  // Children with nobody left here (sim2.js orphans): such a couple takes them in before they are sent away to relatives.
  ST.fosterFor = (kids, h, e) => {
    const T = ST.T, ids = []; kids.forEach((c) => c.pa.forEach((id) => { if (id >= 0 && ids.indexOf(id) < 0) ids.push(id); }));
    const c = ids.length ? couple(null, ids, h.i) : null; if (!c) return null;
    const ce = T.ei[e], par = (ce && ce.w.find((id) => ids.indexOf(id) >= 0)) != null ? ce.w.find((id) => ids.indexOf(id) >= 0) : ids[0];
    return { w: c[0], s: c[1], par: par };
  };
  ST.fostered = (f, kids, e) => {
    const w = P(f.w), s = P(f.s), h = HH(w); kids.forEach((c) => { c.hh = -1; ST.joinHH(c, h); ST.bump(w, c, 25, 15); ST.bump(s, c, 20, 12); });
    const fe = ev('fostered', [f.w, f.s, f.par].concat(kids.map((c) => c.id)), { m: 3, c: [e], p: h.pl, x: { n: kids.length }, f: 2 }); X.hold(fe);
    w.n[3] = Math.min(100, w.n[3] + 15); s.n[3] = Math.min(100, s.n[3] + 15);
  };
  // A baby goes home with another couple: theirs from now on, with who bore it on record (kid.tm, kid.tf, known to all).
  ST.TODO.adoout = (t) => {
    const T = ST.T, mo = P(t.p), w = P(t.a), s = P(t.b), ks = t.ks.map(P).filter((k) => k && !k.d && here(k) && mo && k.hh === mo.hh);
    if (!mo || !ks.length || mo.d || !here(mo) || mo.sp >= 0 || !here(w) || !here(s) || w.sp !== s.id || !HH(w)) return;
    const e = ev('adoptedout', [mo.id, w.id, s.id].concat(ks.map((k) => k.id)), { m: 3, h: 10 + ST.ri(6), c: [ks[0].bEv, t.ev].filter((c) => okE(T, c)), x: { kl: [ks.map((k) => k.id), ks[0].ln] }, f: -1 }); X.hold(e);
    ks.forEach((k) => {
      k.pa.forEach((id) => { const q = id >= 0 ? P(id) : null; if (q) q.kids = q.kids.filter((x) => x !== k.id); });
      k.tm = k.pa[0]; k.tf = k.pa[1]; k.tfe = e; k.adp = 1; k.after = null; k.nk = ''; k.pa = [w.id, s.id]; w.kids.push(k.id); s.kids.push(k.id);
      ST.nameDrop(k); if (T.names[k.fn + ' ' + s.ln] || k.fn === s.ln) k.fn = ST.firstName(k.sex, k.b, s.ln); k.ln = k.bn = s.ln; ST.nameAdd(k); ST.joinHH(k, HH(w)); ST.bump(w, k, 60, 40); ST.bump(s, k, 55, 40);
    });
    ST.mem(mo, e, -3); ST.mem(w, e, 3); ST.mem(s, e, 3); ST.relive();
  };
  // Adopted from outside: six years married, no child, money put by (each household's own day of the month, one in 40 a
  // year; ST.TEST.adopt multiplies it).
  const ADFEE = 1200;
  ST.hook('hh', (h) => {
    if (!(h.sav > 4000) || !ST.wantsKid(h)) return;
    const T = ST.T, C = ST.C; let w = null; for (let i = 0; i < h.m.length; i++) { const p = P(h.m[i]); if (p.sex === 'f' && p.sp >= 0 && !p.sep) w = p; }
    const s = w ? P(w.sp) : null; if (!s || s.sex !== 'm' || s.hh !== w.hh || !here(w) || !here(s) || s.jail || w.jail || C.day - (w.ms || C.day) < 2192 || age(w) > 47 || age(w) < 24 || w.preg || !childless(w) || !childless(s)) return;
    if (!ch((ST.TEST && ST.TEST.adopt || 1) / 480)) return;
    const we = pairEv(T, w, s, WEDK); if (!okE(T, we)) return;
    const sex = ch(0.5) ? 'm' : 'f', k = ST.mkPerson({ sex: sex, ln: s.ln, b: C.day - 12 - ST.ri(80), pa: [w.id, s.id], arr: C.day, adp: 1 });
    w.kids.push(k.id); s.kids.push(k.id); ST.joinHH(k, h); ST.mv('h', h, 'out', null, ADFEE, 'adoption'); T.yr.inn++;
    const e = ev('adoption', [w.id, s.id, k.id], { m: 3, c: [we], h: 14 + ST.ri(5), x: { ct: ST.pick(D.RIVALS), g: sex }, f: 3 }); X.hold(e);
    ST.mem(w, e, 3); ST.mem(s, e, 3); ST.bump(w, k, 60, 40); ST.bump(s, k, 55, 40); w.n[3] = Math.min(100, w.n[3] + 25); s.n[3] = Math.min(100, s.n[3] + 20); ST.relive();
  });

  // ---------- Whose child (R23) ----------
  // p.tf: the father by blood when he is not the one in p.pa (-1 when he is); p.tm: the mother by blood of a baby given
  // up in town; p.tfe: the event it came out with ('revealed', or 'adoptedout', where everyone knew from the start).
  const bloodF = (x) => (x.tf >= 0 ? x.tf : x.adp ? -1 : x.pa[1]), bloodM = (x) => (x.tm >= 0 ? x.tm : x.adp ? -1 : x.pa[0]);
  const odd = (x) => x.tf >= 0 || x.tm >= 0;
  // Half brother and sister by blood though the family tree does not say so (or not to them). Pure.
  ST.halfBlood = (p, q) => { if (!odd(p) && !odd(q)) return false; const a = bloodF(p), b = bloodF(q), c = bloodM(p), d = bloodM(q); return (a >= 0 && a === b) || (c >= 0 && c === d); };
  const bloodR = (T, k) => { for (let i = T.R.length - 1; i >= 0; i--) { const r = T.R[i]; if (r.k === 'blood' && r.x && r.x.kid === k.id) return r; } return null; };
  ST.bloodRumor = (k) => bloodR(ST.T, k);
  const knowsB = (T, p, k) => { const a = p.kn; if (a) for (let i = 0; i < a.length; i++) { const r = T.R[a[i]]; if (r && r.k === 'blood' && r.x && r.x.kid === k.id && r.v[r.kn[p.id]] && r.v[r.kn[p.id]].tw !== 2) return true; } return false; };
  // What keeps two people from ever starting anything (sim2.js okPair and affairs): a parent by blood always; a half
  // brother or sister once it is known, or one of the two knows.
  ST.bloodBar = (p, q) => {
    if (!odd(p) && !odd(q)) return false;
    if (p.tf === q.id || q.tf === p.id || p.tm === q.id || q.tm === p.id) return true;
    if (!ST.halfBlood(p, q)) return false;
    const T = ST.T, open = (x) => !odd(x) || x.tfe > 0;
    return (open(p) && open(q)) || [p, q].some((x) => odd(x) && !x.tfe && (knowsB(T, p, x) || knowsB(T, q, x)));
  };
  // It comes out who the father is. how: 'bed' (from a deathbed), 'will', 'clinic' (a blood test), 'eng' (an engagement
  // that could not go on), 'talk'. by: who told them, or null. Cites where it began (the affair) and what brought it out.
  ST.revealTf = (k, how, by, trig) => {
    const T = ST.T; if (!k || k.d || k.tfe || !(k.tf >= 0)) return -1;
    const r = bloodR(T, k), tf = P(k.tf), mo = P(k.pa[0]), hb = k.pa[1] >= 0 ? P(k.pa[1]) : null;
    const cz = [r ? r.ev : -1, trig != null ? trig : -1].filter((c, i, a) => okE(T, c) && a.indexOf(c) === i); if (!cz.length) return -1;
    const e = ev('revealed', by && by !== tf ? [by.id, k.id, tf.id] : by ? [tf.id, k.id] : [mo ? mo.id : tf.id, k.id, tf.id], { m: 4, c: cz, h: 10 + ST.ri(10), x: { how: how, by: by ? by.id : -1, g: hb ? hb.id : -1 }, f: -3 });
    X.hold(e); k.tfe = e;
    if (r) { if (r.old) r.old = 0; ST.goPub(r); r.re = ST.C.day; }
    if (here(k) && age(k) >= 10) { ST.mem(k, e, -3); if (mo && !mo.d) ST.bump1(k, mo, -20, -35); if (!tf.d) ST.bump1(k, tf, 8, 0); k.sx = Math.min(100, (k.sx || 0) + 15); }
    if (!tf.d) ST.bump1(tf, k, 15, 5);
    if (hb && !hb.d && here(hb)) {
      ST.mem(hb, e, -3);
      if (!tf.d) { ST.bump1(hb, tf, -50, -50); hb.why['grudge' + tf.id] = e; }
      if (mo && !mo.d && hb.sp === mo.id) {
        ST.bump1(hb, mo, -30, -50);
        // The lie she told him once is proved now (R21, sim9.js ST.lieOut).
        const de = hb.why.denied != null ? T.ei[hb.why.denied] : null, ar = de && de.x ? T.R[de.x.r] : null; if (ar) ST.lieOut(hb, mo, ar, e);
        if (here(mo) && !hb.cf && !mo.cf && ch(0.3 / Math.max(0.5, ST.WY(ST.C.y).shame.divorce))) ST.divorceX(hb, mo, [e], 'affair');
      }
    }
    if (!tf.d && tf.sp >= 0 && here(P(tf.sp)) && P(tf.sp) !== mo) ST.bump1(P(tf.sp), tf, -30, -40);
    return e;
  };
  // The child of p's that nobody has told (theirs by blood, told of as someone else's), here and 16 or over, or null.
  const untold = (T, p) => {
    if (p.sex === 'f') { for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (k && !k.d && here(k) && k.tf >= 0 && !k.tfe && age(k) >= 16) return k; } return null; }
    for (let i = 0; i < T.live.length; i++) { const k = T.P[T.live[i]]; if (k.tf === p.id && !k.tfe && here(k) && age(k) >= 16) return k; }
    return null;
  };
  ST.bedTruth = (p) => { const T = ST.T, k = untold(T, p); if (!k || !okE(T, p.ill && p.ill.ev) || !ch((p.t[TR.honest] + p.t[TR.faith]) / 130)) return -1; return ST.revealTf(k, 'bed', p, p.ill.ev); };
  // A line in a will nobody expected (sim4.js X.settle, before the rest is shared out): a tenth to a child of his the
  // town did not know was his.
  ST.bequest = (p, h, e) => {
    if (p.sex !== 'm' || !(h.sav > 1500)) return; const T = ST.T, k = untold(T, p); if (!k || !HH(k) || !ch(0.5)) return;
    ST.mv('h', h, 'h', HH(k), Math.round(Math.min(h.sav * 0.1, 8000)), 'estate'); ST.revealTf(k, 'will', p, e);
  };
  // The clinic's blood test when a child is ill (one in seven), the blood types in biology class (a child of 15 to 17 goes
  // home and asks), the affair coming out (ST.goPub below: people count the months), and someone nosy who sees whose eyes
  // those are (one in 25 a year once the child is over 16 and the father is here): they hear it as talk, and talk travels.
  // (The plan's one in a hundred for each let none of it out in 17 towns' pasts.)
  ST.hook('ev', (e) => { if (e.k !== 'diagnosed' || !e.w.length) return; const k = P(e.w[0]); if (k && k.tf >= 0 && !k.tfe && !k.d && ST.firstLot('clinic') && ch(0.15)) ST.revealTf(k, 'clinic', null, e.i); });
  ST.hook('hh', (h) => {
    for (let i = 0; i < h.m.length; i++) {
      const k = P(h.m[i]); if (!(k.tf >= 0) || k.tfe || k.d || age(k) < 15) continue; const tf = P(k.tf), T = ST.T, mo = P(k.pa[0]);
      if (k.st === 'student' && age(k) < 17.5 && mo && here(mo) && mo.hh === k.hh && ch(0.035)) { ST.revealTf(k, 'school', mo); continue; }
      if (age(k) < 16 || !here(tf) || !ch(1 / 150)) continue;
      const r = bloodR(T, k), c = r ? T.live.map(P).filter((q) => here(q) && age(q) >= 25 && q.t[TR.nosy] > 60 && q.r[tf.id] && q.r[k.id] && q !== tf && q.sp !== tf.id && q !== k && k.pa.indexOf(q.id) < 0 && r.kn[q.id] == null) : [];
      if (c.length) ST.learn(X.ranked(c, (q) => q.t[TR.nosy] + Math.abs(q.r[tf.id][0]), 20)[0], r, 0, null);
    }
  });
  // Told to the child or to the man who raised them, or known all over town: it is out.
  const learn8 = ST.learn;
  ST.learn = (q, r, ver, from, look) => {
    const had = r.kn[q.id] != null; learn8(q, r, ver, from, look);
    if (r.k !== 'blood' || had || look || r.kn[q.id] == null || (r.no && r.no[q.id]) || (r.dq && r.dq[q.id]) || !r.v[ver] || r.v[ver].tw === 2) return;
    const k = r.x ? P(r.x.kid) : null; if (k && !k.tfe && ((q === k && age(k) >= 14) || k.pa[1] === q.id)) ST.revealTf(k, 'talk', from && !from.d && from !== k ? from : null, r.ev);
  };
  const pub8 = ST.goPub;
  ST.goPub = (r) => { const was = !r || r.pub; pub8(r); if (!was && r.pub && r.k === 'affair') { const w = r.ab.map(P).find((q) => q && q.sex === 'f'); if (w) w.kids.slice().map(P).forEach((k) => { if (k && !k.d && k.tf >= 0 && !k.tfe && r.ab.indexOf(k.tf) >= 0 && ch(0.6)) ST.revealTf(k, 'affair', null, r.ev); }); } if (!was && r.k === 'blood' && r.x) { const k = P(r.x.kid); if (k && !k.d && !k.tfe) ST.revealTf(k, 'talk', null, r.ev); } };
  // An engagement that cannot go on: the mother says why, or finds some other reason and carries it; if she can't, the
  // father does; if neither is here, the clinic's blood test before the wedding does.
  ST.TODO.heldeng = (t) => {
    const T = ST.T, p = P(t.a), q = P(t.b); if (!p || !q || p.dt !== q.id || !(p.eng > 0)) return;
    const x = [p, q].find((o) => odd(o) && !o.tfe) || (odd(p) ? p : q), can = (o) => (o && !o.d && here(o) && !o.jail ? o : null), by = can(P(bloodM(x))) || can(P(bloodF(x)));
    let rev = -1; const told = by ? ch(clamp((by.t[TR.honest] + by.t[TR.nerve]) / 160, 0.15, 0.95)) : true;
    if (told) rev = ST.revealTf(x, by ? 'eng' : 'clinic', by, t.ev);
    if (told && rev < 0 && x.tfe > 0) rev = x.tfe;
    p.dt = q.dt = -1; p.eng = q.eng = 0; ST.bump(p, q, -20, 0);
    const e = ev('calledoff', [p.id, q.id], { m: 3, c: [okE(T, rev) ? rev : t.ev], x: okE(T, rev) ? { b: 1 } : { r: Math.floor(ST.hashK(T.seed, p.id, q.id, 'off') * 3) }, f: -3 });
    ST.mem(p, e, -2); ST.mem(q, e, -2);
    if (!okE(T, rev) && by) { by.why.guilt = X.hold(e); ST.mem(by, e, -3); }
  };
  // Newcomers with something behind them (R23): one family in ten. They know it, and so does the husband or wife.
  ST.SEV.blood = 12;
  ST.pastOf = (lead, sp, e) => { if (!ch(0.1)) return; const k = ch(0.5) ? 'time' : 'child'; ST.rumor('past', [lead.id], X.hold(e), sp ? [lead.id, sp.id] : [lead.id], { w: k, y: 3 + ST.ri(6) }); };

  // ======================= S8-B: the ones who left (R37) =======================
  // People who moved away and still have family here keep living: they marry, have children, change jobs, divorce, fall
  // ill and die away, and write home about it. The husband or wife met away and the children born there are real people
  // (made by ST.mkPerson) with p.off = 1: never in the town, never counted, at most two to one who left, until someone
  // brings them home (ST.comeBack turns p.off back to 0). p.ltr is the day of the last letter (or of the first look at
  // their life away). Only in play and in the past's last ten years (what is older is as it was: ST.comeBack makes up a
  // husband or wife for those whose life away was never lived). Twice a year for each, on their own days (ST.calDays).
  const pick = ST.pick;
  const mom8 = (w, t, c, cz) => ev('moment', w, { m: 1, c: cz, x: { t: t, c: c } });
  const kinHome = (T, p) => {
    let b = null, bv = -1e9;
    const look = (ids, plus) => { for (let i = 0; i < ids.length; i++) { const q = ids[i] >= 0 ? T.P[ids[i]] : null; if (!q || !here(q) || q === p || age(q) < 12) continue; const v = ST.aff(q, p) + ST.aff(p, q) + plus; if (v > bv) { bv = v; b = q; } } };
    look(p.pa, 200); if (!b) look(p.kids, 100); if (!b) look(ST.sibs(p), 0); return b;
  };
  ST.kinHome = (p) => kinHome(ST.T, p);
  const pickBy = (a, h) => a[Math.floor(h * a.length)];
  // A letter or a call to the one at home they are closest to. news: the event it tells of, or 0 for a letter with
  // nothing much in it (never kept; in the past only the day counts).
  const writeHome = (T, p, kin, news) => {
    const C = ST.C; p.ltr = C.day; ST.bump(kin, p, 2, 1); kin.n[2] = Math.min(100, kin.n[2] + 6);
    if (!news && ST.coarse) return -1;
    const x = ST.hashK(T.seed, p.id, C.day, 'call') < (C.y < 1975 ? 0.1 : 0.35 + 0.55 * (ST.WY(C.y).cell || 0)) ? { call: 1 } : {};
    // (Each one writes home about something new until they run out: a start of their own, then every 7th line, by the half year.)
    if (!news) x.w = (Math.floor(ST.hashK(T.seed, p.id, 'ltr') * D.LETTER.length) + 7 * Math.floor((C.day - (p.aw || C.day)) / 182)) % D.LETTER.length;
    const e = ev('letter', [p.id, kin.id], { m: 1, h: 16, c: [news || (okE(T, p.awEv) ? p.awEv : -1)], x: x, f: 1 });
    if (news) { X.hold(e); T.ei[news].x = Object.assign(T.ei[news].x || {}, { to: kin.id }); }
    return e;
  };
  // Something that happened to them out there. Cites the last such thing that led to it, else how they left.
  const awayEv = (T, p, k, w, m, x, cz) => { const e = ev(k, w, { m: m, c: cz && cz.length ? cz : [okE(T, p.awEv) ? p.awEv : -1], x: x || {} }); return X.hold(e); };
  const isAway = (p) => p && !p.d && p.aw > 0 && !p.off && !p.jail && p.awWhy !== 'college' && p.awWhy !== 'enlisted';
  const offOf = (T, p) => { let n = 0; const seen = p.kids.concat(p.ex, p.sp >= 0 ? [p.sp] : []); for (let i = 0; i < seen.length; i++) { const q = T.P[seen[i]]; if (q && q.off && !q.d) n++; } return n; };
  const NOFAR = { 'missing in the war': 1, 'ran off to Milford': 1, 'county jail': 1, 'Pleasant View in Milford': 1 };
  ST.awayLife = (p) => {
    const T = ST.T, C = ST.C; if (!isAway(p) || NOFAR[p.awWhy]) return;
    const a = age(p); if (a < 19) return;
    const kin = kinHome(T, p); if (!kin) return;
    // The first look at their life away. Someone who left long before it did not stand still: if nobody is on record, the
    // years since are weighed together, once, and the wedding out there is the first news home (S9 review).
    const gone = p.ltr ? 0 : (C.day - p.aw) / 182; if (!p.ltr) p.ltr = C.day;
    const Y = ST.WY(C.y), sp = p.sp >= 0 ? P(p.sp) : null, mo = p.sex === 'f' ? p : sp;
    let news = 0; const r = ST.rnd();
    const last = p.why.awaylast != null && okE(T, p.why.awaylast) ? p.why.awaylast : 0;
    if (!sp && p.dt < 0 && p.or !== 's' && a >= 20 && a < (gone > 4 ? 60 : 46) && !p.preg && offOf(T, p) < 2 && r < Math.min(0.6, ST.TUNE.awaywed.v * Y.wedx * Math.max(1, Math.min(24, gone)) * (gone > 4 && p.ex.length ? 0.5 : 1))) {
      // Married out there: someone from nowhere the town knows.
      const wife = p.sex === 'f', q = ST.mkPerson({ sex: wife ? 'm' : 'f', ln: pick(D.L), b: Math.min(p.b + (wife ? -1800 : 0) + ST.ri(1800), C.day - 7000), arr: C.day }), ln0 = p.ln;
      q.off = 1; q.aw = C.day; q.awWhy = 'away'; q.edu = 1; q.st = 'home';
      let nm = 0; const taken = (x, ln) => !!T.names[x.fn + ' ' + ln];
      if (wife) { if (!taken(p, q.ln) && q.ln !== p.fn) { ST.nameDrop(p); p.ln = q.ln; ST.nameAdd(p); nm = [p.id, ln0]; } }
      else if (!taken(q, p.ln) && q.fn !== p.ln) { nm = [q.id, q.ln]; ST.nameDrop(q); q.ln = p.ln; ST.nameAdd(q); }
      p.sp = q.id; q.sp = p.id; p.ms = q.ms = C.day; p.r[q.id] = [60, 55, C.day, C.day, 0]; q.r[p.id] = [60, 55, C.day, C.day, 0]; ST.rkDirty(p); ST.rkDirty(q);
      news = awayEv(T, p, 'awaywed', [p.id, q.id], 2, { t: ST.ri(D.FARTOWN.length), ln0: nm }); q.awEv = news;
    } else if (mo && sp && sp.aw && !sp.d && !sp.jail && (sp.off || p.id < sp.id) && r > 1 - ST.TUNE.awaybaby.v * Y.birthx && age(mo) >= 19 && age(mo) < 41 && age(sp) >= 19 && !mo.preg && offOf(T, p) < 2 && p.kids.concat(sp.kids).every((k) => C.day - P(k).b > 640)) {
      const fa = mo === p ? sp : p, k = ST.mkPerson({ sex: ch(0.51) ? 'm' : 'f', ln: fa.ln, b: C.day, pa: [mo.id, fa.id], arr: C.day });
      k.off = 1; k.aw = C.day; k.awWhy = 'away'; mo.kids.push(k.id); fa.kids.push(k.id);
      const we = pairEv(T, p, sp, { awaywed: 1, wedding: 1 });
      news = awayEv(T, p, 'awaybaby', [p.id, k.id], 2, { s: k.sex }, we > 0 ? [we] : null); k.awEv = news; k.bEv = news;
    } else if (sp && sp.off && !sp.d && r > 0.4 && r < 0.4 + ST.TUNE.awaydiv.v * Y.divx && C.day - p.ms > 500) {
      const we = pairEv(T, p, sp, { awaywed: 1 });
      p.sp = -1; sp.sp = -1; p.ex.push(sp.id); sp.ex.push(p.id); ST.bump(p, sp, -40, -30);
      let nm = 0; if (p.sex === 'f' && p.ln !== p.bn && !T.names[p.fn + ' ' + p.bn] && ch(0.4)) { nm = [p.id, p.ln]; ST.nameDrop(p); p.ln = p.bn; ST.nameAdd(p); }
      news = awayEv(T, p, 'awaydiv', [p.id, sp.id], 2, { yrs: Math.round((C.day - p.ms) / 365), ln0: nm }, [we, last].filter((x, i, l) => x > 0 && l.indexOf(x) === i)); p.why.awaydown = news; p.why.divorce = news;
    } else if (r > 0.6 && r < 0.6 + ST.TUNE.awayjob.v && a < 64) {
      const lost = ch(0.35 + 0.3 * (T.econ.x < 0.9 ? 1 : 0));
      news = awayEv(T, p, 'awayjob', [p.id], 1, lost ? { lost: 1 } : { j: ST.ri(D.FARJOB.length) }); if (lost) p.why.awaydown = news;
    } else if (r > 0.7 && a > 45 && r < 0.7 + 0.0022 * Math.exp((a - 45) / 13)) {
      // Seriously ill out there: some get better, some do not (the to-do 'awaydie', within the year).
      const k = pick(D.ILLS), bad = ch(0.2 + (a - 45) / 90 + (1.08 - Y.med));
      if (!T.todo.some((t) => (t.k === 'awaydie' || t.k === 'diedaway') && t.p === p.id)) { news = awayEv(T, p, 'awayill', [p.id], 2, { k: k }); if (bad) ST.todo(C.day + 40 + ST.ri(260), 'awaydie', { p: p.id, ev: news, c: k }); }
    } else if (sp && sp.off && !sp.d && r > 0.9 && r < 0.9 + 0.0008 * Math.exp((age(sp) - 40) / 11)) {
      news = awayEv(T, p, 'awaywid', [p.id, sp.id], 2, { c: pick(D.DEATHS_OLD) }); ST.quietEnd(sp); p.why.awaydown = news;
    }
    if (news > 0) p.why.awaylast = news;
    // Word of it, by how close they are; the big things reach home nearly always.
    const love = (ST.aff(p, kin) + ST.aff(kin, p)) / 2, big = news > 0 && T.ei[news].m > 1;
    if (ch(clamp((big ? 0.7 : news > 0 ? 0.4 : 0.12) + love / (news > 0 ? 160 : 220), 0.03, 0.98))) writeHome(T, p, kin, news > 0 ? news : 0);
    else if (C.day - p.ltr > 730) {
      // Two years with no letter: it cools both ways.
      p.ltr = C.day; ST.bump(kin, p, -6, -4); ST.bump1(p, kin, -3, -3);
      if (okE(T, p.awEv)) mom8([kin.id, p.id], pickBy(['{0} hasn’t had a letter from {1f} in two years.', '{0} has stopped checking the mailbox for something from {1f}.', 'Somebody asked {0} how {1f} was doing. {0E} said fine. {0E} had no idea.'], ST.hashK(T.seed, p.id, C.day, 'nol')), 'family', [p.awEv]);
    }
    // Things went wrong out there: divorced, out of work or widowed, more of them come home.
    const dn = p.why.awaydown; if (dn == null || !okE(T, dn)) return;
    if (C.day - T.ei[dn].d > 1100) { delete p.why.awaydown; return; }
    if (a <= 62 && ch(ST.TUNE.awayhome.v) && !T.todo.some((t) => t.k === 'awaydie' && t.p === p.id)) {
      const k = T.ei[dn].k; delete p.why.awaydown;
      if (k === 'awayjob' || p.sp < 0) ST.comeBack(p, k === 'awaydiv' ? 'after the divorce' : k === 'awaywid' ? 'after a death' : 'after losing a job', [dn]);
    }
  };
  ST.TODO.awaydie = (t) => { const p = P(t.p); if (!p || p.d || !p.aw || p.jail) return; if (p.off || !kinHome(ST.T, p)) { ST.quietEnd(p); return; } ST.die(p, t.c, okE(ST.T, t.ev) ? [t.ev] : [], null, true); };
  ST.hook('day', (C) => {
    const T = ST.T; if (ST.coarse && C.day < T.start - 3653) return;
    const A = ST.calDays(T, C.y), h2 = (C.doy + 182) % 365;
    [A.p[C.doy], A.p[h2]].forEach((l) => { if (l) for (let i = 0; i < l.length; i++) { const p = T.P[l[i]]; if (p.aw && !p.off && !p.d) ST.awayLife(p); } });
  });
  // They come home on their own terms too (S8-B): the ones who write are part of the family again.
  ST.awayTown = (p) => (ST.jobLine && /Milford/.test(ST.jobLine(p)) ? 'Milford' : D.FARTOWN[Math.floor(ST.hashK(ST.T.seed, p.id, 'far') * D.FARTOWN.length)]);

  // ======================= S8-B: classes and reunions (R38) =======================
  // T.cls { year: { ids, val, ev } }: everyone who graduated, not only the ten the event names; p.cls the year.
  ST.classOf = (y, grads, val, e) => { const T = ST.T; if (!T.cls) T.cls = {}; T.cls[y] = { ids: grads.map((p) => p.id), val: val ? val.id : -1, ev: X.hold(e) }; grads.forEach((p) => { p.cls = y; }); };
  const REYRS = [10, 20, 25, 40, 50], OLDK = { dating: 1, breakup: 1 };
  const openH = (T, p) => { const s = p.sp >= 0 ? P(p.sp) : null; return !s || s.d || ST.aff(p, s) < 26; };
  // The third Saturday of July, at the gym: whoever still lives here and feels like it, and those away with a mother or
  // father here, by how fond of them they are. An old flame in two cold hearts, a bully who says sorry, someone who
  // stays on, and someone who measures themselves against the rest.
  ST.reunions = () => {
    const T = ST.T, C = ST.C, sch = ST.firstLot('school'); if (!sch || !T.cls || T.flags.schoolClosed) return;
    REYRS.forEach((n) => {
      const c = T.cls[C.y - n]; if (!c) return;
      const all = c.ids.map(P), up = all.filter((p) => !p.d), gone = all.filter((p) => p.d);
      const came = up.filter((p) => {
        if (p.jail || p.ill || p.out || (p.low > 0 && p.lw >= 2) || (p.aw && !ST.canCome(p))) return false;
        if (here(p)) return ch(clamp(0.55 + p.t[TR.soc] / 250, 0, 0.95));
        const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).find((x) => x && here(x));
        return ch(par ? clamp(0.2 + ST.aff(p, par) / 250, 0.05, 0.6) : 0.08);
      });
      if (came.length < 3) return;
      const away = came.filter((p) => p.aw), big = !ST.coarse || n === 10 || n === 25 || n === 50 || C.day > T.start - 7305;
      const e = ev('reunion', came.slice(0, 20).map((p) => p.id), { m: big ? 2 : 1, p: sch.i, h: 19, c: [okE(T, c.ev) ? c.ev : -1], x: { y: C.y - n, n: came.length, yr: n, aw: away.length, gone: gone.map((p) => p.id).slice(0, 12) }, f: 1 });
      came.forEach((p) => { if (here(p)) p.n[2] = Math.min(100, p.n[2] + 10); });
      // Some who stayed and never got on look around the room and count.
      came.forEach((p) => { if (here(p) && p.t[TR.amb] > 60 && p.job && p.job.role !== 'owner' && p.job.role !== 'foreman' && C.day - p.job.since > 3000) p.n[3] = Math.max(0, p.n[3] - 10); });
      // Two who once went together, both free or in a marriage gone cold.
      let flame = 0;
      for (let i = 0; i < came.length && !flame; i++) for (let j = i + 1; j < came.length && !flame; j++) {
        const p = came[i], q = came[j]; if (!here(p) || !here(q) || (p.sp < 0 && q.sp < 0) || p.sp === q.id || p.afr >= 0 || q.afr >= 0 || p.dt >= 0 || q.dt >= 0 || p.hh === q.hh) continue;
        if (!openH(T, p) || !openH(T, q) || ST.kin(p, q) || ST.step(p, q) || ST.bloodBar(p, q) || pairEv(T, p, q, OLDK) < 0) continue;
        ST.bump(p, q, 15, 5); flame = 1;
        if (ch(0.3 * (200 - p.t[TR.honest] - q.t[TR.honest]) / 100)) ST.startAffair(p, q, [e]);
      }
      // The one who made school a misery: sorry, or the same as ever. (He may be from the class ahead: half the town
      // comes by the gym after nine.)
      for (let i = 0; i < came.length; i++) {
        const p = came[i], b = p.ch && p.ch.bully >= 0 ? P(p.ch.bully) : null; if (!b || !here(p) || !here(b) || b.d || !ch(0.6)) continue;
        if (ch(0.4)) { ST.bump(p, b, 25, 12); delete p.why['grudge' + b.id]; p.ch.bully = -2 - b.id; if (!ST.coarse) mom8([b.id, p.id], '{0} found {1f} by the punch bowl at the reunion and said sorry for all of it.', 'family', [e]); }
        else if (ST.aff(p, b) < 0) ST.argue(p, b, 'high school');
        break;
      }
      // And now and then one who came for the weekend stays.
      away.forEach((p) => { if (age(p) < 60 && !p.off && ch(0.05)) ST.comeBack(p, 'after the reunion', [e]); });
    });
  };

  // ======================= S8-B: being sixteen (R39) =======================
  // The crowd they run with, p.ch.crowd, one scored pick with one roll at 13 (kept for life).
  const CROWDK = ['farm', 'jocks', 'band', 'smokers', 'church'];
  const crowdW = (T, p) => {
    const t = p.t, h = p.hh >= 0 ? T.H[p.hh] : null, farm = farmFam(T, p) || (h && h.pl >= 0 && T.L[h.pl].k === 'farm'), gp = p.gp != null ? p.gp : 2.4;
    return [farm ? 95 : 4, Math.max(6, t[TR.nerve] < 50 ? 52 - t[TR.nerve] / 2 + t[TR.temper] / 3 : t[TR.temper] / 2), Math.max(6, (t[TR.soc] + t[TR.wit]) / 2 - 15), Math.max(5, (100 - t[TR.trad]) * 0.6 + (3 - gp) * 14 + 4), Math.max(3, t[TR.faith] - 25)];
  };
  const crowdOf = (T, p, u) => { const w = crowdW(T, p); let s = 0; for (let i = 0; i < 5; i++) { w[i] *= w[i]; s += w[i]; } let r = u * s; for (let i = 0; i < 5; i++) { r -= w[i]; if (r < 0) return CROWDK[i]; } return 'band'; };
  ST.crowdIds = (T, k) => { const out = []; for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.ch && p.ch.crowd === k && p.st === 'student') out.push(p.id); } return out; };
  const carOf = (T, p) => { const h = p.hh >= 0 ? T.H[p.hh] : null; return !!(h && h.truck2 && h.truck2.who === p.id); };
  // On Main on a Friday night: a car of their own, or a best friend or one of the crowd they like who has one. Pure.
  ST.cruises = (T, p) => {
    if (!(p.drv > 0)) { return false; } if (carOf(T, p)) return true;
    const c = p.ch; if (!c) return false; if (c.bf >= 0 && T.P[c.bf] && here(T.P[c.bf]) && carOf(T, T.P[c.bf])) return true;
    if (c.crowd) for (const k in p.r) if (p.r[k][0] > 12) { const o = T.P[+k]; if (o && here(o) && o.st === 'student' && o.ch && o.ch.crowd === c.crowd && carOf(T, o)) return true; }
    return false;
  };
  ST.hook('weekAll', (p, a) => {
    if (a < 13 || a >= 18 || !p.ch) return;
    const T = ST.T, C = ST.C, c = p.ch; if (!c.crowd) c.crowd = crowdOf(T, p, ST.rnd());
    if (p.st !== 'student') return;
    // An hour with one of the crowd.
    const s = C.students, w = !C.far ? 1 : ((C.day / 7) | 0) + p.id & 1 ? 0 : 2; if (w && s.length > 4) for (let n = 0, k = ST.ri(s.length); n < 12; n++) { const q = P(s[(k + n) % s.length]); if (q !== p && q.ch && q.ch.crowd === c.crowd && Math.abs(q.b - p.b) < 1100) { ST.bump(p, q, 2 * w, w); break; } }
    // A mother or father who can't stand who they are going with (sim4.js family() asked for the clash here).
    if (p.dt >= 0 && a >= 14 && c.grd !== p.dt && p.hh >= 0) {
      const d = P(p.dt); for (let i = 0; i < 2; i++) {
        const q = p.pa[i] >= 0 ? P(p.pa[i]) : null; if (!q || !here(q) || q.hh !== p.hh) continue;
        // Two who see the world differently, or what the parent has against them: a feud between the families, a hard name,
        // a parent of theirs who drinks, the smokers, or grades that went down since. (The gap alone left play without one
        // for ten years at a time.)
        const bad = ST.ffAcross(p, d) || ST.famS(d) < -8 || d.pa.some((x) => x >= 0 && P(x).drink >= 2) || (d.ch && d.ch.crowd === 'smokers') || d.rep < -8 || (p.gp != null && p.gp < 2);
        if (Math.abs(p.t[TR.trad] - q.t[TR.trad]) < (bad ? 8 : 24)) continue;
        // Never met the family, or met them and didn't care for it.
        if (ST.aff(q, d) > (bad ? 14 : 6) || !ch(bad ? 0.03 : 0.025)) continue;
        const de = pairEv(T, p, d, { dating: 1 }); if (de < 0) continue;
        c.grd = d.id; const e = ev('grounded', [q.id, p.id], { m: 1, h: 18, c: [de], x: { d: d.id }, f: -1 }); ST.bump(p, q, -12, -8); q.why['grudge' + d.id] = X.hold(e);
        if (a >= 15 && ch(0.18 + p.t[TR.temper] / 400)) {
          // Gone out the window: a few days or a couple of months in Milford, then home.
          c.ran = Math.floor(a); const le = ST.leave1(p, 'ran off to Milford', [e], 3); X.hold(le); p.why.ranoff = le;
          ST.todo(C.day + 3 + ST.ri(60), 'ranback', { p: p.id, ev: le });
        }
        break;
      }
    }
  });
  ST.TODO.ranback = (t) => { const p = P(t.p); if (!p || p.d || !p.aw || p.jail || p.awWhy !== 'ran off to Milford') return; if (!ST.comeBack(p, 'from Milford', [t.ev])) { if (age(p) < 18 && (t.n || 0) < 6) ST.todo(ST.C.day + 30, 'ranback', { p: p.id, ev: t.ev, n: (t.n || 0) + 1 }); else p.awWhy = 'the city'; } };
  // The first car (after the test, at 16): an old one, bought with the family's money when there is some.
  const test8 = ST.drivingTest;
  ST.drivingTest = (p, a, cause) => {
    const was = p.drv; test8(p, a, cause);
    if (was > 0 || !(p.drv > 0) || a >= 18.5) return;
    const h = HH(p), T = ST.T, C = ST.C; if (!h || h.truck2 || !(h.sav > 2500 || p.job) || !ch(0.4)) return;
    if (ST.handCar(p, p.drv)) return; // (one the family had, S20-C, D88)
    const c = ST.buyTruck(h, C.y - 9 - ST.ri(8), 20 + ST.ri(30), 2, p.id), cost = Math.min(Math.max(0, Math.round(h.sav)), 400 + ST.ri(7) * 100); if (cost > 0) ST.mv('h', h, 'out', null, cost, 'truck');
    if (okE(T, p.drv)) { const e = ev('firstcar', [p.id], { m: 1, h: 16, c: [p.drv], x: ST.vehX(c), f: 2 }); ST.mem(p, e, 2); }
  };
  // The gravel pit: a party on a weekend night in the summer, one crowd's. A first kiss for two of 15 to 17 in one band,
  // rarely a wreck on the way home, and the deputy.
  ST.hook('month', (C) => {
    if (C.m < 5 || C.m > 7 || !ch(0.45)) return;
    const d0 = C.day + 1 + ST.ri(24), dow = ST.ymd(d0).dow; ST.todo(d0 + ((dow >= 5 ? 0 : 5 - dow) || 0) + (dow === 5 && ch(0.5) ? 1 : 0), 'pit', {});
  });
  ST.TODO.pit = () => {
    const T = ST.T, C = ST.C; if (T.flags.curfew && ch(0.5)) return;
    const by = {}; T.live.forEach((id) => { const p = T.P[id], a = age(p); if (a >= 15 && a < 18 && p.ch && p.ch.crowd && !p.ill && !p.preg && !p.out && p.st === 'student') (by[p.ch.crowd] = by[p.ch.crowd] || []).push(p); });
    const ks = CROWDK.filter((k) => by[k] && by[k].length >= 3); if (!ks.length) return;
    const k = X.ranked(ks, (x) => by[x].length * 6 + (x === 'smokers' ? 25 : x === 'church' ? -30 : 0), 40)[0], who = X.ranked(by[k], (p) => p.t[TR.soc], 50).slice(0, 10), ids = {}; who.forEach((p) => { ids[p.id] = 1; });
    let de = -1; for (let i = T.E.length - 1; i >= 0 && de < 0 && T.E[i].d > C.day - 730; i--) if (T.E[i].k === 'dating' && !T.E[i].fo && T.E[i].w.some((id) => ids[id])) de = T.E[i].i;
    const e = ev('pit', who.slice(0, 8).map((p) => p.id), { m: 1, h: 23, c: [de], x: { cr: k, n: who.length } });
    if (ch(0.2)) ST.kset(T, 'vand').vand = (T.vand || 0) + 1; if (T.vand >= 4 && !T.flags.curfew && !T.council.issues.some((i) => i.k === 'curfew')) { ST.raise('curfew', e); ST.kset(T, 'vand').vand = 0; }
    for (let i = 0, done = 0; i < who.length && !done; i++) for (let j = i + 1; j < who.length && !done; j++) {
      const p = who[i], q = who[j]; if (p.sex === q.sex || p.or === 's' || q.or === 's' || p.ch.fk || q.ch.fk || p.dt >= 0 || q.dt >= 0 || p.sp >= 0 || !ST.okPair(p, q) || ST.aff(p, q) < -10) continue;
      done = 1; if (!ch(0.6)) continue;
      ST.bump1(p, q, 25, 8); ST.bump1(q, p, 25, 8); p.ch.fk = q.id; q.ch.fk = p.id;
      const f = ev('firstkiss', [p.id, q.id], { m: 1, h: 23, c: [e], f: 2 }); ST.mem(p, f, 2); ST.mem(q, f, 2);
    }
    if (ch(0.05)) { const dr = who.filter((p) => p.drv > 0 && age(p) >= 16); if (dr.length) ST.crash(pick(dr), false, { at: 'pit', h: 23, c: [e] }); }
  };

  // ======================= S8-B: crazes and slang (D42) =======================
  // T.cz [[which of D.CRAZES, the day it began, who started it, how many at its height]], at most 60. Something sweeps
  // the school in four or five years of ten, on a school day of its own; it grows for five months or so and is dead
  // within a year or two (ST.crazeNow and ST.crazeN, pure).
  const CZLIFE = (T, c) => 300 + Math.floor(ST.hashK(T.seed, c[1], 'cz') * 400);
  ST.crazeNow = (T, day) => { const l = T.cz || []; for (let i = l.length - 1; i >= 0; i--) if (l[i][1] <= day) return day - l[i][1] < CZLIFE(T, l[i]) ? l[i] : null; return null; };
  ST.crazeN = (T, c, day) => { const s = P(c[2]), n = ST.C && ST.C.students ? ST.C.students.length : 40, mo = (day - c[1]) / 30, pop = s ? s.t[TR.soc] : 50, life = CZLIFE(T, c) / 30; const up = Math.min(0.85, (0.06 + pop / 1200) * Math.pow(1.9, Math.min(mo, 5))); return Math.max(1, Math.round(n * up * (mo > life * 0.6 ? Math.max(0.05, (life - mo) / (life * 0.4)) : 1))); };
  ST.hook('month', (C) => { const T = ST.T, c = T.cz && T.cz.length ? ST.crazeNow(T, C.day) : null; if (c) c[3] = Math.max(c[3], ST.crazeN(T, c, C.day)); });
  ST.hook('year', (y) => {
    const T = ST.T; if (!T.cz || T.flags.schoolClosed || !ch(0.55) || ST.crazeNow(T, ST.C.day)) return;
    ST.todo(ST.C.day + 14 + ST.ri(120), 'craze', {});
  });
  ST.TODO.craze = () => {
    const T = ST.T, C = ST.C, s = C.students.map(P).filter((p) => age(p) >= 9 && age(p) < 17.4); if (s.length < 8) return;
    const used = {}; T.cz.forEach((c) => { if (C.day - c[1] < 7305) used[D.CRAZES[c[0]][3]] = 1; });
    const o = []; D.CRAZES.forEach((c, i) => { if (C.y >= c[0] && C.y <= c[1] && !used[c[3]]) o.push(i); }); if (!o.length) return;
    const k = pick(o), st = X.ranked(s, (p) => p.t[TR.soc] + (p.ch && p.ch.crowd === 'jocks' ? 10 : 0), 30)[0];
    T.cz.push([k, C.day, st.id, 1]); if (T.cz.length > 60) T.cz.shift();
    const e = ev('craze', [st.id], { m: 1, p: ST.firstLot('school') ? ST.firstLot('school').i : -1, h: 10, x: { i: k }, f: 2 }); X.hold(e);
    if (st.ch && st.ch.crowd) s.forEach((p) => { if (p !== st && p.ch && p.ch.crowd === st.ch.crowd) ST.bump1(p, st, 2, 0); });
  };
  // The words they said at sixteen, for life: [three]. Pure.
  ST.slang = (p) => { const y = ST.year(p.b) + 16, r = D.SLANG.find((x) => y >= x[0] && y <= x[1]) || D.SLANG[D.SLANG.length - 1]; return r[2]; };

  // ======================= S8-C: the hard house (R42) =======================
  // h.hard is the 'hardhouse' event (only you know) of a home where one of a married pair hurts the other; x.nt who has
  // noticed, x.wn warned by the police once, x.gh she has told someone. Told plainly and never described. Each month,
  // on the household's own day: what it does to her, one roll for someone noticing, one for what they do about it, and
  // one for whether she goes ('leftwith', then the ordinary separation, whose divorce cites it) and may come back.
  // Nerve is a worrier's trait here, so the brave ones are the low ones.
  Object.assign(ST.SEV, { hard: 20, ranoff: 4 });
  const PVW = 'Pleasant View in Milford'; ST.PVW = PVW;
  const kidsAt = (h, s) => h.m.map(P).filter((k) => k && age(k) < 18 && k.pa.indexOf(s.id) >= 0);
  const pastorOf = (T) => { const l = ST.firstLot('church'), id = l && l.biz ? l.biz.staff.find((i) => P(i).job && P(i).job.role === 'pastor') : null; return id != null ? P(id) : null; };
  const wellOne = (o) => o && !o.d && here(o) && !o.jail && !o.out && !o.fell && age(o) >= 18;
  const kinOut = (T, s, h) => T.live.map(P).filter((o) => o.hh !== h.i && HH(o) && wellOne(o) && ['parent', 'child', 'sibling'].indexOf(ST.kin(s, o)) >= 0);
  // Who might see it: next door, those with a line to the house, her family, the pastor, a child's teacher.
  const seer = (T, h, p, s) => {
    const c = [], add = (o, w) => { if (wellOne(o) && o.hh !== h.i && o !== p && !c.some((x) => x[0] === o)) c.push([o, w]); };
    ST.nbAdults(s).forEach((o) => add(o, 3)); kinOut(T, s, h).forEach((o) => add(o, 3)); add(pastorOf(T), s.t[TR.faith] > 45 ? 3 : 1);
    if (h.pl >= 0 && ST.sightlines) ST.sightlines(h.pl).forEach((i) => T.live.forEach((id) => { const o = P(id); if (o.hh >= 0 && HH(o).pl === i) add(o, 1); }));
    if (kidsAt(h, s).some((k) => k.st === 'student')) { const sc = ST.firstLot('school'); if (sc && sc.biz) sc.biz.staff.forEach((i) => { if (P(i).job && P(i).job.role === 'teacher') add(P(i), 1); }); }
    let sum = 0; c.forEach((x) => { sum += x[1]; }); if (!sum) return null;
    let r = ST.rnd() * sum; for (let i = 0; i < c.length; i++) { r -= c[i][1]; if (r < 0) return c[i][0]; } return c[c.length - 1][0];
  };
  const hardGo = (T, h, p, s, e, last) => {
    // Where she goes: her family's in town, the one who said she could, or her sister's, out of town.
    const C = ST.C, kids = kidsAt(h, s), room = (o) => HH(o) && !HH(o).gone && HH(o).pl >= 0 && HH(o).m.length + kids.length < 8 && HH(o).ten < 60 && !HH(o).hard;
    let to = kinOut(T, s, h).filter(room)[0] || null, k = to ? 'kin' : 'sis';
    if (!to && last && T.ei[last] && T.ei[last].k === 'steppedin') { const o = P(T.ei[last].w[0]); if (wellOne(o) && room(o) && o.hh !== h.i) { to = o; k = 'friend'; } }
    const g = kids.length ? (kids.every((x) => x.sex === 'f') ? 'g' : kids.every((x) => x.sex === 'm') ? 'b' : 'k') : '';
    const le = X.hold(ev('leftwith', to ? [s.id, to.id] : [s.id], { m: 3, h: 2, c: [e.i, last], p: h.pl, x: { k: k, g: g, n: kids.length, by: p.id }, f: 0 }));
    p.sep = s.sep = C.day; p.why.sep = s.why.sep = le; s.why.leftwith = le;
    if (to) { const kh = HH(to); ST.joinHH(s, kh); kids.forEach((x) => ST.joinHH(x, kh)); kh.ten = Math.min(100, kh.ten + 8); ST.bump(s, to, 12, 15); }
    else {
      const w = s.sex === 'm' ? 'to his sister’s' : 'to her sister’s';
      [s].concat(kids).forEach((x) => { ST.dropRoles(x); if (x.dt >= 0) { P(x.dt).dt = -1; x.dt = -1; } if (x.aw) ST.cenAway(x); x.aw = C.day; x.awWhy = w; x.awEv = le; h.m = h.m.filter((i) => i !== x.id); x.hh = -1; });
      ST.hhSince(h); ST.relive(); ST.moved(le, w, 1 + kids.length);
    }
    ST.mem(s, le, 1); kids.forEach((x) => { if (age(x) >= 4) ST.mem(x, le, -2); });
    // What he tells the bar: she ran off with somebody. It isn't so.
    const bar = ST.firstLot('bar'), pe = ev('planted', [p.id, s.id], { m: 2, h: 21, p: bar ? bar.i : undefined, c: [le], x: { s: 1, ro: 1 } });
    const r = ST.rumor('ranoff', [s.id], le, [p.id]); r.v[0].tw = 2; r.v[0].by = p.id; T.ei[pe].x.r = r.i;
    const pals = X.ranked(T.live.map(P).filter((o) => wellOne(o) && o !== p && p.r[o.id] && p.r[o.id][0] > 15 && age(o) >= 21), (o) => p.r[o.id][0], 20).slice(0, 3);
    pals.forEach((o) => ST.learn(o, r, 0, p));
    ST.todo(C.day + 14 + ST.ri(56), 'hardback', { p: p.id, s: s.id, ev: le, h: h.i });
    return le;
  };
  // A few weeks on: some go back. The house is as it was.
  ST.TODO.hardback = (t) => {
    const T = ST.T, C = ST.C, p = P(t.p), s = P(t.s), h = T.H[t.h];
    if (!p || !s || p.d || s.d || p.sp !== s.id || !p.sep || !okE(T, t.ev) || p.why.sep !== t.ev || !here(p) || p.jail || s.jail || p.hh !== t.h || !h || h.gone || h.pl < 0) return;
    const sh = ST.WY(C.y).shame.divorce, kin = here(s) && kinOut(T, s, h).length > 0;
    if (!ch(clamp(0.22 + 0.15 * (sh - 1) + (s.t[TR.nerve] - 50) / 250 + (s.job ? -0.08 : 0.08) - (kin ? 0.08 : 0), 0.05, 0.7))) return;
    const we = X.hold(ev('wentback', [s.id, p.id], { m: 2, c: [t.ev], p: h.pl }));
    ST.tryAgain(p, s, s, we); h.ten = Math.max(h.ten, 55);
    if (h.hard == null && s.hh === h.i) { const le = T.ei[t.ev], hh0 = le.c ? le.c.find((i) => T.ei[i] && T.ei[i].k === 'hardhouse') : null; if (hh0 != null) ST.kset(h, 'hard').hard = hh0; }
  };
  const policeCall = (T, h, p, s, o, e) => {
    const pol = ST.firstLot('police'), st = pol && pol.biz ? pol.biz.staff.map(P).filter((q) => wellOne(q) && q !== p && q !== s) : []; if (!st.length) return -1;
    const c = st[ST.ri(st.length)], sh = ST.WY(ST.C.y).shame.divorce;
    // The officer: a word at the door in the early years and for a friend, else he is taken in. Never let off twice.
    const soft = !e.x.wn && ST.aff(c, p) / 2 + (ST.kin(c, p) ? 25 : 0) + (c.lean || 0) + p.rep / 4 + (sh - 1) * 45 + ST.rnd() * 40 > 32;
    const pe = X.hold(ev('policecall', [o.id, p.id], { m: 2, h: 22, p: h.pl, c: e.x.dg != null ? [e.x.dg, e.i] : [e.i], x: { of: c.id, r: soft ? 'word' : 'in', ln: p.ln } }));
    ST.bump1(p, o, -30, -30); p.why['grudge' + o.id] = pe; p.rep = clamp(p.rep - (soft ? 4 : 12), -100, 100); s.why.polcall = pe;
    if (soft) e.x.wn = 1;
    else { const k = X.caseOpen('assault', e.i, p.id, s.id, h.pl); k.sus = [p.id]; k.pts = 1.15 + ST.rnd() * 0.6; e.x.wn = 2; }
    return pe;
  };
  // Somebody outside the house knows now.
  // In play what they saw is said (S16-C, D10): a black eye, or, a child's teacher, how a child in that house flinches. No child is named.
  const hardEye = (T, h, e, o) => {
    const s = P(e.w[1]), kid = o.job && o.job.role === 'teacher' && kidsAt(h, s).some((k) => k.st === 'student');
    ST.hardDog(e, o, ev('noticed2', [o.id, s.id], { m: 2, nm: 1, c: [e.i], x: { s: 1, k: kid ? 'flinch' : 'eye', ln: ST.hhName(h) } }));
  };
  const hardSeen = (e, o) => { const T = ST.T; e.x.nt = o.id; if (e.x.r == null) e.x.r = ST.rumor('hard', [e.w[0]], e.i, [e.w[0], e.w[1], o.id]).i; else if (T.R[e.x.r].kn[o.id] == null) ST.learn(o, T.R[e.x.r], 0, null); };
  // The dog that won't go near him (S13-C, D47, sim15.js): nobody has noticed yet (hardOpen), and who a child would tell
  // or, for a neighbor who sees it over the fence, themselves (kid null). ev: the event that says so.
  ST.hardOpen = (h) => { const T = ST.T, e = h.hard != null ? T.ei[h.hard] : null; if (!e) return null; const p = P(e.w[0]), s = P(e.w[1]), o = e.x.nt != null ? P(e.x.nt) : null; return p.d || s.d || p.sep || p.hh !== h.i || s.hh !== h.i || (o && wellOne(o)) || (e.x.dg != null && T.ei[e.x.dg]) ? null : { e: e, p: p, s: s }; };
  ST.hardTell = (h) => { const x = ST.hardOpen(h); return x ? seer(ST.T, h, x.p, x.s) : null; };
  ST.hardDog = (e, o, by) => { e.x.dg = X.hold(by); hardSeen(e, o); };
  ST.wellOne = wellOne;
  ST.hardMonth = (h) => {
    const T = ST.T, C = ST.C; if (h.gone || !h.m.length) return;
    if (h.hard == null) {
      if (!(h.ten > 10) || h.pl < 0) return;
      // (The plan's marks, a temper over 70, kindness under 30 and a house at 60 or more, met nobody in 12 towns' pasts, and a
      // temper over 55 with kindness under 45 only one town in three: a hard drinker with a short temper and little kindness,
      // or one who drinks some in a house already at breaking point, sooner the worse things are at home.)
      const p = h.m.map(P).find((q) => (q.drink >= 2 ? q.t[TR.temper] > 50 && q.t[TR.kind] < 50 : q.drink === 1 && h.ten > 40 && q.t[TR.temper] > 60 && q.t[TR.kind] < 45) && q.sp >= 0 && !q.sep && age(q) >= 18 && P(q.sp).hh === h.i && age(P(q.sp)) >= 18); if (!p) return;
      const cz = [p.why.drinking, h.why.broke].filter((x) => okE(T, x)); if (!cz.length) return;
      if (!ch(0.12 + (h.ten > 45 ? 0.1 : 0) + (h.ten > 60 ? 0.5 : 0) + (p.t[TR.temper] > 70 ? 0.06 : 0))) return;
      const s = P(p.sp); cz.forEach((x) => X.hold(x));
      ST.kset(h, 'hard').hard = X.hold(ev('hardhouse', [p.id, s.id], { m: 2, h: 22, p: h.pl, c: cz, x: { s: 1 } }));
      ST.mem(s, h.hard, -3); ST.bump1(s, p, -30, -40);
      h.m.map(P).forEach((k) => { const a = age(k); if (a >= 4 && a < 18) { ST.mem(k, h.hard, -3); ST.bump1(k, p, -15, -20); if (ch(0.5)) X.shift(k, TR.nerve, 6, h.hard); else X.shift(k, TR.temper, 5, h.hard); } });
      return;
    }
    const e = T.ei[h.hard]; if (!e) { ST.kset(h, 'hard').hard = null; return; }
    const p = P(e.w[0]), s = P(e.w[1]);
    if (p.d || s.d || p.sp !== s.id) { ST.kset(h, 'hard').hard = null; return; }
    if (p.sep) return;
    if (p.hh !== h.i || s.hh !== h.i) { ST.kset(h, 'hard').hard = null; return; }
    if (p.drink < 1 && h.ten < 60 && ch(0.35)) { ST.kset(h, 'hard').hard = null; return; } // he stopped drinking, and it stopped
    s.n[0] = Math.max(0, s.n[0] - 5); s.n[3] = Math.max(0, s.n[3] - 5); ST.bump1(s, p, -2, -3); h.ten = Math.max(h.ten, 45);
    let o = e.x.nt != null ? P(e.x.nt) : null;
    if (!o || !wellOne(o)) {
      if (ch(0.35)) { o = seer(T, h, p, s); if (o) { if (ST.coarse) hardSeen(e, o); else hardEye(T, h, e, o); } }
    } else {
      const kin = !!ST.kin(o, s), pas = o === pastorOf(T), brave = o.t[TR.nerve] < 45, open = T.cases.some((c) => c.cu === p.id && c.k === 'assault' && (c.st === 'open' || c.st === 'trial'));
      if (e.x.gh == null && (kin || pas || ST.aff(s, o) > 45) && ch(0.35)) e.x.gh = X.hold(ev('gothelp', [s.id, o.id], { m: 2, c: [e.x.hp || e.i], x: { s: 1 } })), ST.bump(s, o, 10, 15);
      else if (e.x.si == null && (brave || (kin && o.t[TR.nerve] < 75)) && o.t[TR.kind] > 40 && ch(0.45)) /* (S12-S13 prep: family steps in without being the bravest in town; it showed in 3 towns of 16) */ { e.x.si = X.hold(ev('steppedin', [o.id, s.id], { m: 2, c: e.x.dg != null ? [e.x.dg, e.i] : [e.i] })); e.x.hp = e.x.si; ST.bump(s, o, 15, 20); o.rep = clamp(o.rep + 3, -100, 100); ST.bump1(p, o, -30, -30); p.why['grudge' + o.id] = e.x.si; }
      else if (!open && ch((brave ? 0.12 : 0.06) + (o.t[TR.kind] > 50 ? 0.03 : 0))) { const pe = policeCall(T, h, p, s, o, e); if (pe > 0) e.x.hp = pe; }
    }
    // Whether she goes, by nerve, family here, money, the children, who has helped, and what the years said of leaving.
    const go = (0.02 + (o ? 0.03 : 0) + (e.x.gh != null ? 0.09 : 0) + (e.x.si != null ? 0.12 : 0) + (e.x.wn ? 0.07 : 0) + (kinOut(T, s, h).length ? 0.012 : 0) + (h.sav > 3000 || s.job ? 0.01 : 0) + (kidsAt(h, s).length ? 0.01 : 0)) * clamp(1.4 - s.t[TR.nerve] / 100, 0.4, 1.4) / Math.max(0.7, ST.WY(C.y).shame.divorce);
    if (ch(go)) hardGo(T, h, p, s, e, e.x.gh != null ? e.x.gh : e.x.si != null ? e.x.si : e.x.hp != null ? e.x.hp : -1);
  };
  ST.hook('hh', (h) => ST.hardMonth(h));

  // ======================= S8-C: the town searches (R44) =======================
  // Someone is missing: a memory going, a small child on a summer evening, a hunter who never came in ('wander', x.k).
  // The siren goes and up to 60 people look ('search'): the fire department, the police, family, the street, whoever is
  // fond of them. One of them finds them ('found'), hours later; rarely too late. T.search { d, pl, p, who, h0, h1 }:
  // the last search in play, read by ST.whereIs for that day.
  const oneOf = (a) => a[ST.ri(a.length)];
  const searchPl = (T, why) => { const f = T.L.filter((l) => l.k === 'farm'), pk = ST.firstLot('park'); if (why === 'child') return pk || oneOf(f) || null; return f.length ? oneOf(f) : pk; };
  ST.searchFor = (p, we, why, h0) => {
    const T = ST.T, C = ST.C, day = C.day, pol = ST.firstLot('police'), g = X.group('vfd'), sc = {};
    const ok = (o) => o && o !== p && !o.d && here(o) && !o.jail && !o.ill && !o.fell && !o.preg && (!o.out || day > o.out[0] || (why === 'hunt' && o.out[1] === 'camp')) && !(o.low && o.lw >= 2) && age(o) >= 16 && age(o) < 76 && !(ST.homeBound && ST.homeBound(o, day) && why !== 'child');
    const add = (o, w) => { if (ok(o)) sc[o.id] = Math.max(sc[o.id] || 0, w); };
    if (g) g.m.forEach((id) => add(P(id), 60)); if (pol && pol.biz) pol.biz.staff.forEach((id) => add(P(id), 60));
    const st = HH(p) && HH(p).pl >= 0 ? T.L[HH(p).pl].st : null;
    T.live.forEach((id) => { const o = P(id); if (o === p || !ok(o)) return; if (ST.kin(p, o)) add(o, 70); const l = HH(o) && HH(o).pl >= 0 ? T.L[HH(o).pl] : null; if (l && st && l.st === st) add(o, 25); if (o.r[p.id] && o.r[p.id][0] > 20) add(o, 10 + o.r[p.id][0] / 2); });
    const who = X.ranked(Object.keys(sc).map((k) => P(+k)), (o) => sc[o.id] + o.t[TR.kind] / 4, 25).slice(0, 60); if (who.length < 5) return -1;
    const l = searchPl(T, why), h1 = Math.min(22, h0 + 2 + ST.ri(4));
    // The one who finds them knows the woods and doesn't rattle.
    const fi = X.ranked(who, (o) => 50 - o.t[TR.nerve] / 2 + ((o.hb && o.hb.hunt) || 0) / 2 + ((o.hb && o.hb.fish) || 0) / 3 + (ST.kin(p, o) ? 10 : 0), 60)[0];
    const se = X.hold(ev('search', [p.id], { m: 4, h: h0, p: l ? l.i : undefined, c: [we], x: { n: who.length, k: why, cm: who.slice(0, 20).map((o) => o.id), h1: h1 }, f: 0 }));
    const cold = C.m >= 10 || C.m <= 2, late = age(p) >= 5 && ch(why === 'child' ? 0.03 : why === 'hunt' ? 0.08 : cold ? 0.16 : 0.05);
    who.forEach((o, i) => { if (!ST.coarse || i < 25) ST.mem(o, se, 2); if (o.rep < 60) o.rep = clamp(o.rep + 1, -100, 100); o.n[2] = Math.min(100, o.n[2] + 8); });
    if (!ST.coarse) T.search = { d: day, pl: l ? l.i : -1, p: p.id, who: who.map((o) => o.id), h0: h0, h1: h1 };
    if (late) {
      T.ei[se].x.late = 1; const de = ST.die(p, why === 'child' ? 'the pond behind the house' : cold ? 'the cold' : 'heart failure', [se], h1), d = T.ei[p.dEv != null ? p.dEv : de]; if (d && d.x) d.x.sf = fi.id; ST.mem(fi, d ? d.i : se, -3);
      return se;
    }
    // Where they turn up fits what was searched (nobody is in a hayloft in the park): D.FOUNDLOT says what kind of place each is.
    const fk = ST.D.FOUNDLOT[why], fits = fk.map((k, i) => i).filter((i) => !fk[i] || !l || fk[i] === l.k || (fk[i] !== 'farm' && fk[i] !== 'park' && ST.firstLot(fk[i]))), at = fits[ST.ri(fits.length)], fl = fk[at] ? (l && fk[at] === l.k ? l : ST.firstLot(fk[at])) : null;
    const fe = X.hold(ev('found', [p.id, fi.id], { m: 3, h: h1, p: fl ? fl.i : undefined, c: [se], x: { k: why, at: at, n: who.length }, f: 0 }));
    ST.mem(fi, fe, 3); if (age(p) >= 4) ST.mem(p, fe, 1); fi.rep = clamp(fi.rep + 10, -100, 100); ST.bump1(p, fi, 25, 25);
    p.kids.concat(p.pa, p.sp >= 0 ? [p.sp] : []).forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q !== fi && age(q) >= 5) { ST.bump1(q, fi, 30, 25); ST.mem(q, fe, 2); } });
    if (!fi.nk && ch(0.3)) fi.nk = oneOf(ST.D.FOUNDNK.filter((n) => !T.live.some((id) => P(id).nk === n)).concat(['Scout']));
    return se;
  };
  // A memory going, the small hours (body() in sim4.js, the second stage): out of the house in a nightgown.
  // One in four is gone long enough for the siren; the rest are met on the road by a neighbour who drives them home.
  ST.wandered = (p) => {
    const T = ST.T, mh = p.hc.find((c) => c[0] === 'mem'), cz = okE(T, mh && mh[3]) ? mh[3] : -1, far = ch(0.26);
    const f = far ? [] : T.live.map(P).filter((o) => o.hh !== p.hh && wellOne(o) && o.t[TR.kind] > 50), o = f.length ? oneOf(f) : null;
    const we = ev('wander', o ? [p.id, o.id] : [p.id], { m: 2, h: 3, c: [cz], x: { k: 'wander' }, f: -2 });
    if (o) ST.bump(p, o, 6, 6);
    p.kids.map(P).forEach((k) => { if (!k.d) ST.mem(k, we, -2); });
    if (far) { X.hold(we); ST.searchFor(p, we, 'wander', 4); }
  };
  // A small child who didn't come in for supper: once a summer the town's children share one roll, 1 in 2,000 each.
  ST.hook('month', (C) => {
    if (C.m !== 5) return;
    const T = ST.T, ks = T.live.map(P).filter((p) => age(p) >= 3 && age(p) < 9.7); if (!ks.length || !ch(Math.min(0.5, ks.length / 2000 * (ST.TEST.lost || 1)))) return;
    ST.todo(C.day + 1 + ST.ri(80), 'lostkid', { p: ks[ST.ri(ks.length)].id });
  });
  ST.TODO.lostkid = (t) => { const p = P(t.p); if (!p || p.d || !here(p) || p.ill || p.out || age(p) >= 10) return; const we = X.hold(ev('wander', [p.id], { m: 2, h: 17, x: { k: 'child' }, f: 0 })); ST.searchFor(p, we, 'child', 18); };
  // A hunter overdue from the opener, 1 in 300 hunters (sim8.js opener asks).
  ST.lostHunter = (T, C, hunters, oe) => {
    if (!hunters.length || !ch(Math.min(0.5, hunters.length / 300 * (ST.TEST.lost || 1)))) return; const p = hunters[ST.ri(hunters.length)];
    T.ei[oe].x.u = 1; X.hold(oe); ST.todo(C.day + 2, 'losthunt', { p: p.id, ev: oe });
  };
  ST.TODO.losthunt = (t) => { const p = P(t.p); if (!p || p.d || !here(p) || p.ill) return; const we = X.hold(ev('wander', [p.id], { m: 2, h: 16, c: [t.ev], x: { k: 'hunt' }, f: 0 })); ST.searchFor(p, we, 'hunt', 17); };
  // Where someone is on the night of a search (whereCore, sim5.js): [the lot, the words], or null. Pure.
  ST.searchAt = (T, p, hour) => { const s = T.search; if (p.id === s.p) return hour >= s.h0 - 1 && hour < s.h1 && p.d !== s.d ? [-2, 'missing'] : null; if (hour < s.h0 || hour >= s.h1 || s.pl < 0) return null; return s.who.indexOf(p.id) >= 0 ? [s.pl, 'out searching'] : null; };

  // ======================= S8-C: growing old in public (R45) =======================
  // From 75 on: a bump with the car, and the keys taken away by a grown child ('keys', p.nodrive 1, for good); supper
  // brought every week by someone from church or a circle ('meals', p.carer); and for the frail with nobody here who can
  // take them in, Pleasant View in Milford ('pleasantview', T.pv the ones living there): the family drives over once a
  // month, and the funeral is here.
  // What makes someone frail, as an event: the memory, an illness, a condition of their own, or living alone (needCare).
  const frailEv = (T, p) => {
    const n = needCare(T, p); if (n > 0) return n;
    const h = p.hc || []; for (let i = h.length - 1; i >= 0; i--) if (h[i][0] !== 'arm' && okE(T, h[i][3])) return h[i][3];
    return -1;
  };
  const kidIn = (p) => p.kids.map(P).filter((k) => wellOne(k) && HH(k) && age(k) >= 21);
  const takeKeys = (T, p, cz) => {
    const k = X.ranked(kidIn(p), (q) => ST.aff(q, p) - q.t[TR.nerve] / 2, 20)[0]; if (!k || !okE(T, cz)) return false;
    p.nodrive = 1; const e = X.hold(ev('keys', [p.id, k.id], { m: 2, h: 17, c: [cz], f: 0 })); ST.mem(p, e, -2);
    ST.bump1(p, k, -20, -8); p.why['grudge' + k.id] = e; p.n[3] = Math.max(0, p.n[3] - 12); return true;
  };
  const NOPV = (h) => h.m.some((id) => { const o = P(id); return age(o) >= 18 && age(o) < 72; });
  ST.hook('week', (p) => {
    const a = age(p); if (a < 75) return;
    const T = ST.T, C = ST.C, h = HH(p); if (!h || p.jail || p.fell) return;
    // The car first.
    if (!p.nodrive && ST.drives(p) && p.drv >= 0) {
      const ms = ST.memStage(p);
      if (!p.ill && ch(0.0011 * (1 + (a - 75) / 12) * (ms ? 2 : 1))) {
        const cz = frailEv(T, p) > 0 ? frailEv(T, p) : okE(T, p.why.retired) ? p.why.retired : okE(T, p.bEv) ? p.bEv : -1;
        if (cz > 0) { const fe = X.hold(ev('fender', [p.id], { m: 2, h: 9 + ST.ri(8), c: [cz], x: { w: oneOf(ST.D.OLDFENDER), old: 1 }, f: -1 })); const amt = 200 + ST.ri(5) * 100; ST.toBay(ST.vehHit(h, null, fe, 1, ST.T.ei[fe].x.w, 6, 5), h, fe, 1, amt, 3); p.why.oldfender = fe; }
      }
      if (okE(T, p.why.oldfender)) { if (ch(0.35)) { if (!takeKeys(T, p, p.why.oldfender) && ch(0.3)) delete p.why.oldfender; } }
      else if (ms >= 2 && ch(0.12)) { const c = p.hc.find((x) => x[0] === 'mem'); takeKeys(T, p, c && c[3]); }
    }
    // Supper on the porch.
    if (p.carer >= 0) { const c = P(p.carer); if (!wellOne(c) || h.m.length > 1) p.carer = -1; else { ST.bump(p, c, 0.6, 0.4); p.n[2] = Math.min(100, p.n[2] + 4); c.n[3] = Math.min(100, c.n[3] + 1); } }
    else if (h.m.length === 1 && p.care < 0 && ch(0.02)) {
      const cz = frailEv(T, p), ids = {}; if (cz < 0) return;
      (p.g || []).forEach((i) => { const g = T.G[i]; if (g && !g.gone && g.k !== 'aa') g.m.forEach((id) => { ids[id] = 1; }); });
      ['circle', 'choir'].forEach((k) => { const g = X.group(k); if (g) g.m.forEach((id) => { ids[id] = 1; }); });
      const c = X.ranked(Object.keys(ids).map((k) => P(+k)).filter((o) => o !== p && wellOne(o) && !o.ill && age(o) >= 25 && age(o) < 78 && o.hh !== p.hh && !(o.r[p.id] && o.r[p.id][4]) && ST.aff(o, p) > -10 && !ST.caringNow(o) && !T.live.some((i) => P(i).carer === o.id)), (o) => o.t[TR.kind] + ST.aff(o, p), 30)[0];
      if (c && c.t[TR.kind] > 45) { p.carer = c.id; const e = X.hold(ev('meals', [p.id, c.id], { m: 2, h: 17, c: [cz], f: 1 })); p.why.meals = e; ST.bump(p, c, 8, 6); }
    }
    // Pleasant View.
    if (a >= 76 && p.care < 0 && !(p.sp >= 0 && here(P(p.sp))) && !NOPV(h) || (a >= 76 && p.care < 0 && !(p.sp >= 0 && here(P(p.sp))) && h.ten > 60 && kidIn(p).some((k) => k.hh === p.hh))) {
      const cz = frailEv(T, p); if (cz < 0) return;
      if (kidIn(p).some((k) => k.hh !== p.hh && HH(k).ten <= 60 && HH(k).m.length < 6 && ST.aff(k, p) > -20)) return; // a child here takes them in instead
      if (!ch((needCare(T, p) > 0 ? 0.0078 : 0.0018) * (ST.C.y < 1990 ? 0.5 : 1) * (1 + (a - 76) / 12))) return; // (S10-D: fewer of the old leave the town; S11-C: fewer still before 1990, when a home for the old was the last thing a family tried)
      const kids = p.kids.map(P).filter((k) => !k.d && here(k)); p.carer = -1; p.care = -1; if (p.ill) p.ill = null;
      const e = ST.leave1(p, PVW, [cz], 3); T.ei[e].x.kd = kids.length; X.hold(e); (T.pv || (T.pv = [])).push(p.id);
    }
  });
  ST.hook('month', () => {
    const T = ST.T, C = ST.C; if (!T.pv || !T.pv.length) return;
    T.pv = T.pv.filter((id) => { const p = P(id); return p && !p.d && p.aw && p.awWhy === PVW; });
    T.pv.slice().forEach((id) => {
      const p = P(id), a = age(p), fam = p.kids.map(P).concat(ST.sibs(p).map(P)).filter((q) => wellOne(q) && age(q) < 82);
      // The family drives over.
      const v = fam.filter((q) => ST.aff(q, p) > -20 && ch(0.7)); v.forEach((q) => { ST.bump(q, p, 1.5, 1); q.n[3] = Math.min(100, q.n[3] + 1); });
      if (v.length && !ST.coarse && ch(0.35)) { const e = ev('moment', [v[0].id, p.id], { m: 1, h: 14, c: [p.awEv], x: { t: oneOf(['{0} drove to Pleasant View on Sunday with a pie. {1f} ate two pieces.', '{0} sat with {1f} at Pleasant View all afternoon and told {1m} the news from town.', '{1f} had the good chair by the window at Pleasant View, and {0} brought the paper.']), c: 'family' } }); ST.mem(v[0], e, 1); }
      if (a > 104.5 || ch(clamp(0.018 + (a - 76) * 0.0025, 0.018, 0.12))) { ST.todo(C.day + 1 + ST.ri(26), 'pvend', { p: p.id }); }
    });
  });
  // The end comes there; the funeral is here (ST.die plans it).
  ST.TODO.pvend = (t) => { const T = ST.T, p = P(t.p); if (!p || p.d || !p.aw || p.awWhy !== PVW) return; ST.die(p, oneOf(['pneumonia', 'a stroke', 'heart failure', 'in their sleep']), [okE(T, p.awEv) ? p.awEv : -1], null, true); const d = T.ei[p.dEv]; if (d && d.x) d.x.pv = 1; T.pv = (T.pv || []).filter((i) => i !== p.id); };
  // Late love: two past 65 marrying, and grown children who were counting on the house or the will.
  const wed14 = X.onWedding; X.onWedding = (p, q, e) => {
    wed14(p, q, e); if (!(age(p) >= 65 && age(q) >= 65)) return;
    const T = ST.T, we = T.ei[e], cz = we && we.c ? we.c.find((i) => T.ei[i] && T.ei[i].k === 'engaged') : null, why = cz != null ? X.hold(cz) : e;
    [[p, q], [q, p]].forEach((x) => { const h = HH(x[0]); if (!(x[0].will || (h && (h.own || h.sav > 15000)))) return; x[0].kids.map(P).forEach((k) => { if (!wellOne(k) || k.pa.indexOf(x[1].id) >= 0) return; ST.bump1(k, x[1], -20, -15); if (ST.aff(k, x[1]) < 10) { k.why['grudge' + x[1].id] = why; if (we) (we.x.lk = we.x.lk || []).push(k.id); } }); });
  };

  // ======================= Data version 13 (PLAN S7) =======================
  // Grown-ups in an older town get the dream they would have had, from who they are (a hash, never the dice), dated to
  // the day they turned 18 or came here; one who is already past the age gave it up quietly (no event, no regret
  // without a cause). Never rolls.
  const already = (T, p, k) => { const j = p.job, l = j ? T.L[j.pl] : null; return k === 'foreman' ? !!(j && j.role === 'foreman') : k === 'shop' ? !!(j && j.role === 'owner' && l && l.k !== 'farm') : k === 'farm' ? !!(j && j.role === 'owner' && l && l.k === 'farm') : k === 'seat' ? T.council.seats.indexOf(p.id) >= 0 : k === 'family' ? p.kids.length >= 3 : false; };
  // (S7-C) the family feuds start empty, and the town's biggest funeral is the biggest on record.
  const funRec0 = (T) => { let b = null; for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if (e.k === 'funeral' && e.x && e.x.n > 0 && (!b || e.x.n > b.x.n)) b = e; } T.funRec = b ? { n: b.x.n, ev: X.hold(b.i) } : null; };
  const init10 = X.init; X.init = (T) => { init10(T); T.ff = []; T.funRec = null; };
  const tidy10 = X.tidy; X.tidy = (T) => { tidy10(T); if ((T.v || 1) >= 13) { if (!T.ff) T.ff = []; if (T.funRec === undefined) funRec0(T); } };
  X.VSTEP[13] = (T) => {
    if (!T.ff) T.ff = [];
    if (T.funRec === undefined) funRec0(T);
    const day = T.day, wy = ST.WY(ST.year(day));
    for (let i = 0; i < T.P.length; i++) {
      const p = T.P[i]; if (p.d || p.aw || p.dr || !p.sh) continue;
      const a = (day - p.b) / 365.25; if (a < 18 || a >= 55) continue;
      const w = dreamW(T, p, a, wy); let s = 0; for (let j = 0; j < w.length; j++) { w[j] *= w[j]; s += w[j]; }
      if (!(s > 0)) continue;
      let r = ST.hashK(T.seed, p.id, 'dream') * s, k = DREAMK[DREAMK.length - 1];
      for (let j = 0; j < w.length; j++) { r -= w[j]; if (r < 0) { k = DREAMK[j]; break; } }
      p.dr = { k: k, since: Math.max(p.arr, p.b + 6575), tries: 0, ev: -1, ok: already(T, p, k) ? 1 : tooLate(T, p, a, k, day) ? -1 : 0 };
    }
  };
  X.VMAX = 13;

  // ======================= Data version 14 (PLAN S8) =======================
  // The classes an older town graduated, from everyone's birth dates (17.55 to 18.55 on the first Saturday of June, and
  // living here); its teenagers get the crowd they would have (a hash); no crazes on record. Never rolls.
  const init14 = X.init; X.init = (T) => { init14(T); T.cls = {}; T.cz = []; T.pv = []; T.search = null; };
  const state14 = (T) => { if (!T.cz) T.cz = []; if (!T.cls) T.cls = {}; if (!T.pv) T.pv = []; if (T.search === undefined) T.search = null; };
  const tidy14 = X.tidy; X.tidy = (T) => { tidy14(T); if ((T.v || 1) >= 14) { state14(T); for (const y in T.cls) if (+y < T.founded) { T.cls[y].ids.forEach((id) => { if (T.P[id] && T.P[id].cls === +y) T.P[id].cls = 0; }); delete T.cls[y]; } } }; // (an early build of S8 made up classes from before the town)
  // (S8-C: nobody at Pleasant View yet, no search on record; p.nodrive and p.carer read 0 and -1.)
  X.VSTEP[14] = (T) => {
    if (!T.cz) T.cz = []; if (!T.pv) T.pv = []; if (T.search === undefined) T.search = null;
    if (!T.cls || !Object.keys(T.cls).length) {
      T.cls = {}; const ge = {}, y0 = T.founded, fd = ST.dnum(T.founded, 3, 1), now = ST.ymd(T.day); // (T.founded is a year; the first class is the first June of the town)
      T.E.forEach((e) => { if (e.k === 'graduated') ge[ST.year(e.d)] = e; });
      const jun = {}; for (let y = y0; y <= now.y; y++) { let d = ST.dnum(y, 5, 1); d += (6 - ST.ymd(d).dow + 7) % 7; if (d < T.day && d > fd) jun[y] = d; }
      T.P.forEach((p) => {
        if (p.off) return; const by = ST.year(p.b);
        for (let y = by + 17; y <= by + 19; y++) { const d = jun[y]; if (!d) continue; const a = (d - p.b) / 365.25; if (a < 17.55 || a >= 18.55) continue; if (p.arr > d || (p.d && p.d <= d) || (p.aw && p.aw < d)) continue; const c = T.cls[y] || (T.cls[y] = { ids: [], val: ge[y] && ge[y].x && ge[y].x.val >= 0 ? ge[y].x.val : -1, ev: ge[y] ? X.hold(ge[y].i) : -1 }); c.ids.push(p.id); p.cls = y; break; }
      });
      for (const y in T.cls) { const c = T.cls[y]; if (c.val >= 0 && c.ids.indexOf(c.val) < 0) { if (T.P[c.val]) { c.ids.push(c.val); T.P[c.val].cls = +y; } else c.val = -1; } if (ge[y]) ge[y].w.forEach((id) => { if (c.ids.indexOf(id) < 0) { c.ids.push(id); T.P[id].cls = +y; } }); }
    }
    T.live.forEach((id) => { const p = T.P[id], a = (T.day - p.b) / 365.25; if (a >= 13 && a < 18 && p.ch && !p.ch.crowd) p.ch.crowd = crowdOf(T, p, ST.hashK(T.seed, p.id, 'crowd')); });
  };
  X.VMAX = 14;

  (ST.simLoaded = ST.simLoaded || {}).sim10 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
