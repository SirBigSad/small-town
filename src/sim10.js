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
    // (a sponsor who went back to the bottle hands them on too, S7-B: it had left a sponsor who was no longer sober)
    const fell = s && !s.d && here(s) && s.why.sober == null;
    if (!s || (here(s) && !s.d && !fell)) return;
    if (s.d && C.day - s.d < 60) return;
    const g = aaOf(T, p); if (!g || !here(p)) { if (!here(p) || p.d) p.spn = -1; return; }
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
  ST.medBill = (h) => { let n = 0; medList(h, (q) => { n += q.ill.cost; }); return n; };
  // What the bills still to come add up to (the months left of every illness this household pays for).
  ST.medAhead = (h) => { let n = 0; const d = ST.C.day; medList(h, (q) => { n += q.ill.cost * Math.max(1, (q.ill.until - d) / 30); }); return n; };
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
    // Each household gives what it can spare (2% of savings, $200 at most), once.
    const seen = {}; let raised = 0, plates = 0, top = null, topG = 0;
    for (let i = 0; i < came.length; i++) {
      const o = P(came[i]), gh = HH(o); if (!gh || seen[gh.i]) continue; seen[gh.i] = 1; plates += gh.m.length;
      const g = gh.sav > 0 ? Math.round(Math.min(gh.sav * 0.02, 200)) : 0;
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
    // The children away: a promise to come home (kept or broken by how they feel about them).
    for (let i = 0; i < p.kids.length; i++) {
      const k = P(p.kids[i]); if (!k || k.d || !k.aw || k.jail || age(k) < 18) continue;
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
      if ((!f && !out) || !ch((p.t[TR.kind] + p.t[TR.faith]) / 250)) continue;
      const se = ev('sentfor', [p.id, o.id], { m: 2, c: [ill.ev].concat(f ? [f] : okE(T, g) ? [g] : []), h: 10 + ST.ri(8), f: 1 }); n++;
      ST.todo(C.day + 2 + ST.ri(5), 'bedside', { p: p.id, o: o.id, ev: se });
    }
    // The truth, at the end.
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
  const regret = (q, k, e, dead) => { const rg = q.rg || (q.rg = []); rg.push(dead != null ? [k, e, dead] : [k, e]); if (rg.length > RGMAX) rg.shift(); X.hold(e); };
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
        const r = p.rg[j]; if (r[0] !== 'unsaid' || r[3] || !okE(T, r[1]) || C.day - T.ei[r[1]].d > 1826) continue;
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
    for (const k in r.r) { if (out.length >= 25) break; if (r.r[k][0] > 40) { const o = P(+k); if (o && ST.aff(o, r) > 25) add(o, 0.04); } }
    return out.slice(0, 25);
  };
  const owes = (r, o) => !!(r.fv && r.fv[o.id] > 0);
  const kinOf = (r, o) => r.pa.indexOf(o.id) >= 0 || r.kids.indexOf(o.id) >= 0 || ST.sibs(r).indexOf(o.id) >= 0;
  function soupGo(T, r, o, cause, k) {
    const pb = owes(r, o), h = HH(r);
    const e = ev('soup', [o.id, r.id], { m: 1, c: [cause], p: h ? h.pl : -1, h: 17, x: { k: k, d: Math.floor(ST.hash(o.id, cause, 23) * D.SOUPS.length), pb: pb ? 1 : 0 }, f: 1 });
    if (pb) { r.fv[o.id]--; if (!r.fv[o.id]) { delete r.fv[o.id]; if (r.fe) delete r.fe[o.id]; } }
    if (!pb) X.owe(o, r, e); // (a kindness paid back is square; a new one is owed)
    ST.bump1(r, o, 6, 4); ST.bump1(o, r, 2, 1);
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
    else if (e.k === 'recovered' && !ST.coarse) { const r = P(e.w[0]), dn = ST.firstLot('diner'), rt = dn && r ? X.rtAt(r, dn.i) : null; if (rt && e.c && e.c.length) ST.todo(ST.C.day + 10 + ST.ri(12), 'backdiner', { p: r.id, ev: e.c[0] }); }
  });
  // In play: the windows of the last seven days (a diagnosis, the day home from the hospital, a death), read from the
  // record each day; who already came is in the record too.
  ST.hook('day', (C) => {
    if (ST.coarse) return;
    const T = ST.T, E = T.E, win = [], came = {};
    for (let i = E.length - 1; i >= 0 && E[i].d >= C.day - 40; i--) {
      const e = E[i];
      if (e.k === 'soup' && e.c && e.c.length) (came[e.c[0]] = came[e.c[0]] || {})[e.w[0]] = 1;
      else if (e.k === 'diagnosed' && C.day - e.d < 7 && C.day > e.d) { const r = P(e.w[0]); if (sick(r) && r.ill.ev === e.i) win.push([r, e.i, 'ill', C.day - e.d]); }
      else if (e.k === 'death' && C.day - e.d < 7 && C.day > e.d) { const r = bereaved(T, P(e.w[0])); if (r) win.push([r, e.i, 'death', C.day - e.d]); }
      else if (e.k === 'hospital' && e.x && e.x.u != null && C.day > e.x.u && C.day - e.x.u <= 7) { const r = P(e.w[0]); if (r && !r.d && here(r) && !r.out) win.push([r, e.i, 'hosp', C.day - e.x.u]); }
    }
    for (let n = 0; n < win.length; n++) {
      const r = win[n][0], cz = win[n][1], k = win[n][2], d = win[n][3], cm = came[cz] || {}, cs = soupCands(T, r);
      let got = Object.keys(cm).length;
      for (let i = 0; i < cs.length; i++) {
        const o = cs[i][0]; if (cm[o.id]) continue;
        if (got < 8 && ch(soupChance(r, o, cs[i][1]))) { soupGo(T, r, o, cz, k); got++; cm[o.id] = 1; continue; }
        if (d >= 6 && k !== 'death' && kinOf(r, o) && r.pa.indexOf(o.id) < 0 && ST.aff(r, o) >= 0) nobody(T, r, o, cz);
      }
    }
  });
  // The first morning back at the diner after a long illness: the regulars clap.
  ST.TODO.backdiner = (t) => {
    const T = ST.T, p = P(t.p), dn = ST.firstLot('diner'); if (!p || p.d || !here(p) || p.ill || p.out || !dn || !okE(T, t.ev)) return;
    const rt = X.rtAt(p, dn.i); if (!rt) return;
    ev('backatdiner', [p.id], { m: 1, c: [t.ev], p: dn.i, h: rt[2], f: 2 });
    const mates = ST.slotMates(p); for (let i = 0; i < mates.length && i < 12; i++) ST.bump1(mates[i], p, 3, 1);
  };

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
