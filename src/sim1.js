// Small Town: the core of the simulation. People, households, places, events, memory, relationships.
// No screen code here, so it can be run and checked with `node tests/check.js`.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR;
  const DAYMS = 86400000;
  // Days are counted from long before the town was founded, so that no day in its history is ever numbered zero
  // (zero means "never" for things like the day someone died). Towns saved before this have no offset.
  const off = () => (ST.T && ST.T.off) || 0;
  ST.realDay = (y, m, d) => Math.floor(Date.UTC(y, m, d) / DAYMS);
  ST.dnum = (y, m, d) => Math.floor(Date.UTC(y, m, d) / DAYMS) + off();
  // (The date of a day is asked for thousands of times a town day, mostly of the same few days: the last 64 are kept, and
  // each answer is a fresh object, since some callers add to it.)
  const YK = new Float64Array(64).fill(NaN), YV = new Int32Array(64 * 5);
  ST.ymd = (day) => {
    const k = day - off(), s = k & 63, o = s * 5;
    if (YK[s] !== k) { const v = ymd0(day); if (k !== Math.floor(k)) return v; YK[s] = k; YV[o] = v.y; YV[o + 1] = v.m; YV[o + 2] = v.d; YV[o + 3] = v.dow; YV[o + 4] = v.doy; return v; }
    return { y: YV[o], m: YV[o + 1], d: YV[o + 2], dow: YV[o + 3], doy: YV[o + 4] };
  };
  const ymd0 = (day) => { const t = new Date((day - off()) * DAYMS), y = t.getUTCFullYear(); return { y: y, m: t.getUTCMonth(), d: t.getUTCDate(), dow: t.getUTCDay(), doy: day - ST.dnum(y, 0, 1) }; };
  ST.year = (day) => { const k = day - off(), i = k & 63; return YK[i] === k ? YV[i * 5] : new Date(k * DAYMS).getUTCFullYear(); };

  // ---- chance. The town carries its own dice so the same seed gives the same town.
  const rnd = ST.rnd = () => { const T = ST.T; let t = (T.s = (T.s + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = ST.ri = (n) => Math.floor(rnd() * n);
  const pick = ST.pick = (a) => a[ri(a.length)];
  const ch = ST.ch = (p) => rnd() < p;
  const clamp = ST.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // ---- the tuning desk (S1.2-C, Y15). Every chance the town is tuned by against real small-town numbers (src/yard.js,
  // tests/life.js) lives here as { v, note, moves }: v the value the code reads (ST.TUNE.<key>.v in place of the literal
  // it replaced), note what it is, moves the real-life measures it moves (the names tests/life.js judges). Only tests/tune.js changes a value,
  // in its own process; no sim file writes here (tests/real.js greps). A value is a threshold only: moving it never
  // changes which dice are rolled or in what order. Year curves (divx, wedx, birthx, leavex) are D.ERA columns, read
  // through ST.WY(year), and multiply into the chance in the same way.
  ST.TUNE = {
    wed: { v: 0.035, note: 'a long-courting pair gets engaged (a week), base', moves: ['wed', 'afm-m', 'afm-f', 'ms-married', 'ms-never'] },
    wedyr: { v: 0.01, note: 'engagement chance added per year of courting', moves: ['wed', 'afm-m', 'afm-f'] },
    wedMin: { v: 18, note: 'the youngest an ordinary engagement comes (S8-D; at 16 or 17 only with a baby coming, S8-A)', moves: ['afm-m', 'afm-f', 'afb'] },
    wedYoung: { v: [[0, 3.6, 23], [1970, 3.2, 23], [1980, 2, 23], [1990, 1.2, 23], [2000, 0.8, 23], [2010, 0.6, 23]], note: 'how much readier a pair under 23 is to get engaged than an older one, by the years: [from year, times, under this age] (S8-D, Y5)', moves: ['afm-m', 'afm-f', 'afb', 'ms-never', 'wed'] },
    firstGap: { v: [[0, 4.2], [1974, 2.2], [1979, 1.6], [1985, 1.2], [1995, 1], [2010, 0.8]], note: 'the first child in the first 18 months of a marriage comes this much sooner, by the years: [from year, times] (S8-D, Y5)', moves: ['afb', 'tfr', 'birth'] },
    space: { v: [[0, 1.8], [3.5, 0.8], [6, 0.35]], note: 'the next child comes sooner in the first years after the last one, and seldom late: [years since the last, times] (S8-D, Y5)', moves: ['space', 'tfr', 'birth'] },
    single: { v: [[0, 0.03], [1955, 0.05], [1970, 0.08], [1985, 0.13], [2000, 0.16]], note: 'the share who are never the marrying kind, by the year they were born: [from year, share] (S8-D, Y5)', moves: ['nm45-m', 'nm45-f', 'ms-never', 'ms-married', 'wed'] },
    mourn: { v: 270, note: 'days before someone widowed starts seeing anyone (S8-D, Y6)', moves: ['rare-rewed90', 'ms-widowed'] },
    widowWed: { v: [[0, 0.5], [45, 0.25], [60, 0.08], [70, 0.04]], note: 'how ready the widowed are to start again, by age: [from age, times]; a widow half as much as a widower (S8-D)', moves: ['ms-widowed', 'wid-f', 'wid-m', 'ms-married', 'wed'] },
    lateWed: { v: [[0, 1], [50, 0.7], [62, 0.3]], note: 'how ready the divorced and the never married are to start again, by age: [from age, times] (S8-D)', moves: ['ms-divorced', 'ms-married', 'wed'] },
    againWed: { v: [[0, 3.4], [1985, 2.6], [1996, 2]], note: 'how ready the divorced are to start again, by the years: [from year, times] (S8-D)', moves: ['remar5', 'ms-divorced', 'ms-married', 'wed'] },
    retAge: { v: [[0, 65], [1970, 64.5], [1975, 63.7], [1980, 63], [1990, 62.5], [2003, 63], [2010, 64], [2018, 64.7]], note: 'the age people stop working, by the years: [from year, age] (S8-D, Y5)', moves: ['ret', 'wwork'] },
    lh: { v: 0.03, note: 'a grown child with a job or a husband or wife moves out of the family home (a week)', moves: ['lh-m', 'lh-f', 'three', 'pph'] },
    wedyoung: { v: 0.12, note: 'a pair younger than the years\' usual marrying age (D.ERA wedage) gets engaged this much as often', moves: ['afm-m', 'afm-f', 'ms-married', 'ms-never', 'wed'] },
    splityoung: { v: 0.008, note: 'a grown-up pair well under the years\' marrying age breaks up (a week)', moves: ['afm-m', 'afm-f', 'ms-never', 'wed'] },
    coldfeet: { v: 0.0018, note: 'someone promised can\'t go through with it and the wedding is called off (a week; about one engagement in fifteen)', moves: ['wed'] },
    split: { v: 0.03, note: 'a teenage pair breaks up (a week)', moves: ['wed', 'afm-m', 'afm-f'] },
    div: { v: 0.03, note: 'a cold marriage comes apart (a week)', moves: ['div', 'ms-divorced', 'single', 'alone'] },
    divcool: { v: 0.008, note: 'a marriage gone cool, not yet bitter, comes apart (a week, times divx)', moves: ['div', 'ms-divorced', 'single', 'alone'] },
    coldat: { v: 70, note: 'how low a married pair\'s feelings (both added) fall before the marriage has gone cool', moves: ['div', 'ms-divorced', 'single', 'alone'] },
    divsep: { v: 0.012, note: 'a separation becomes a divorce (a week, after six months)', moves: ['div', 'ms-divorced'] },
    affstay: { v: 0.5, note: 'how much faith and kindness keep a marriage together after an affair comes out', moves: ['div', 'ms-divorced'] },
    affair: { v: 0.0035, note: 'a cold marriage strays (a week)', moves: ['div'] },
    fight: { v: 0.004, note: 'a fight at the bar (a week)', moves: ['drink'] },
    kill: { v: 0.012, note: 'a feud fight ends in a killing', moves: ['death'] },
    drink: { v: 0.00013, note: 'someone starts drinking more (a week, base)', moves: ['drink'] },
    sober: { v: 0.002, note: 'a hard drinker sobers up (a week, base; S7-A: twelve times as likely in the 90 days after a bottom)', moves: ['drink'] },
    relapse: { v: 0.0006, note: 'someone sober goes back to the bottle (a week, base)', moves: ['drink'] },
    dui: { v: 0.0007, note: 'driving home drunk (a week, per level of drinking)', moves: ['drink', 'death'] },
    ill: { v: 0.0004, note: 'a serious illness under 30 (a year)', moves: ['death', 'e0'] },
    illo: { v: 0.000725, note: 'a serious illness at 30 (a year), rising with age', moves: ['death', 'e0'] },
    illk: { v: 0.078, note: 'how fast illness rises with age (per year of age)', moves: ['death', 'e0'] },
    illM: { v: [[20, 2.4], [35, 2], [65, 1.75], [80, 1.4]], note: 'a man falls seriously ill more often than a woman: [from age, times] (S7-D, Y4; under 20 the road carries it)', moves: ['e0-gap', 'e0', 'death'] },
    infant: { v: 0.0004, note: 'a baby dies (a week in 1966, times the years\' medicine; eight times in the first four weeks, 0.6 after)', moves: ['imr', 'mx-m-0', 'mx-f-0', 'death'] },
    child: { v: 0.00002, note: 'a child of 1 to 4 dies (a week in 1966, times the years\' medicine)', moves: ['mx-m-1', 'mx-f-1'] },
    illera: { v: 1.5, note: 'how much more often people under 85 fell seriously ill before medicine got better: (1.08 / the years\' medicine) to this power (S7-D, Y4)', moves: ['death', 'e0', 'ms-widowed'] },
    recover: { v: 0.16, note: 'a serious illness is beaten (times the years\' medicine)', moves: ['death', 'e0', 'ms-widowed'] },
    burg: { v: 0.004, note: 'someone broke and dishonest breaks into a house (a week)', moves: ['burg'] },
    theft: { v: 0.006, note: 'stealing when the money runs out (a week)', moves: ['burg'] },
    fired: { v: 0.012, note: 'a boss who hates you, or the drink, gets you fired (a week)', moves: ['wwork', 'out'] },
    retire: { v: 0.004, note: 'retiring, per year over 60 (a week)', moves: ['wwork'] },
    leave: { v: 0.012, note: 'a family long out of work leaves to find work (a week, grows with the months)', moves: ['out', 'in', 'pph'] },
    away: { v: 0.08, note: 'a family moves away for a job, family or a fresh start (a year, times leavex)', moves: ['out', 'in', 'pph', 'alone'] },
    goleave: { v: 0.25, note: 'someone young set on getting out of town goes (a year, times leavex)', moves: ['out', 'pph', 'alone'] },
    arrivevac: { v: 0.35, note: 'a newcomer family takes one of the empty houses (a month, times the economy and leavex; 0.31 before S14: towns had settled a little small after S13)', moves: ['in', 'pph'] },
    comex: { v: [[0, 1], [1970, 0.72], [1980, 1], [2009, 0.78], [2020, 0.9]], note: 'how many come beside how many go, by the years: country towns took in fewer after 2008: [from year, times arrivevac\'s chance] (S12-S13 prep)', moves: ['cohort-30-34', 'cohort-35-39', 'in', 'pph'] },
    arrive: { v: 0.022, note: 'a newcomer family takes an empty house on a quiet day', moves: ['in', 'pph'] },
    conmo: { v: 1, note: 'how strongly conceptions follow the months (D.CONMO: 1 the real table, 0 flat; births peak July to September)', moves: ['bmo-q3'] },
    dmo: { v: 1, note: 'how strongly the deaths of people 60 and over follow the months (D.DMO: 1 the real table, 0 flat; January the worst)', moves: ['dmo'] },
    conceive: { v: 1.12, note: 'S9-A raised it a little: a frightened town (T.tone) has fewer; a married couple has a baby (times the week\'s chance and birthx)', moves: ['birth', 'tfr', 'pph'] },
    lostbaby: { v: 0.0106, note: 'a baby lost, a week in the first three months (about one in nine in all)', moves: ['birth'] },
    junior: { v: [0.12, 0.07, 0.04], note: 'a boy is named for his living father: before 1975, before 2000, after', moves: ['junior'] },
    keep: { v: 0.28, note: 'the share of what is left after the bills a family puts by (a month, before the head\'s nature)', moves: ['sav', 'red'] },
    wage: { v: 1, note: 'one multiplier on every wage', moves: ['sav', 'red'] },
    college: { v: 0.46, note: 'a good student goes off to college at graduation', moves: ['out', 'pph'] },
    city: { v: 0.08, note: 'a graduate with no reason to stay leaves for the city', moves: ['out', 'pph'] },
    leave18: { v: 0.3, note: 'how likely the young are to go: a graduate leaving for the city, someone under 25 set on getting out (times city\'s and goleave\'s chances), and staying away after college (S10-D, Y9)', moves: ['cohort-20-24', 'cohort-25-29', 'out', 'pph'] },
    back30: { v: 1.1, note: 'how much likelier someone of 28 to 42 with children is to come home (times 0.009 a year; S10-D, Y9)', moves: ['cohort-30-34', 'cohort-35-39', 'cohort-5-9', 'in'] },
    awayage: { v: [[18, 1.2], [25, 2.2], [45, 1.3], [52, 0.28], [60, 0.12]], note: 'a family is likelier to move away while its head is young, and seldom past 52 (a third as likely with a child in high school): [from age, times away\'s chance] (S10-D, Y9)', moves: ['cohort-35-39', 'cohort-30-34', 'cohort-60-64', 'out', 'in', 'surname-n'] },
    retin: { v: 0.065, note: 'the share of the families who come that are an older couple come to retire (S10-D, Y9)', moves: ['cohort-60-64', 'cohort-65-69', 'in'] },
    kinage: { v: [[0, 1], [32, 0.5], [42, 0.35], [50, 0.15], [57, 0.05]], note: 'who a brother or sister from elsewhere follows here, by the age of the one who came first: people move while they are young: [from age, weight] (S12-S13 prep)', moves: ['cohort-25-29', 'cohort-60-64', 'young', 'old', 'in'] },
    awaywed: { v: 0.075, note: 'someone who moved away marries out there (half a year, times wedx; S8-B)', moves: ['in'] },
    awaybaby: { v: 0.11, note: 'a couple who live away have a child (half a year, times birthx)', moves: ['in'] },
    awaydiv: { v: 0.012, note: 'a marriage made away comes apart (half a year, times divx)', moves: ['in'] },
    awayjob: { v: 0.015, note: 'someone away changes or loses a job (half a year)', moves: ['in'] },
    awayhome: { v: 0.12, note: 'someone divorced, out of work or widowed away comes home (half a year, for three years)', moves: ['in'] }
  };
  // A fixed "random" number from 0 to 1 for a set of numbers: used for things that must not change when looked at twice.
  ST.hash = (a, b, c) => { let h = (a * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  const P = ST.P = (id) => ST.T.P[id];
  const here = ST.here = (p) => !!p && !p.d && !p.aw;
  ST.age = (p, day) => Math.floor(((p.d || day || ST.T.day) - p.b) / 365.25);
  const age = (p) => (ST.C.day - p.b) / 365.25;
  // "Glenn Hale Jr.": a boy named for his father carries the Jr. wherever his name is written, so no two living people read the same.
  ST.jr = (p) => p.sex === 'm' && p.after != null && p.after === p.pa[1] && !!P(p.after) && P(p.after).fn === p.fn;
  // A junior's own son named for him is the third ("Glenn Hale III").
  ST.sfx = (p) => { let n = 0, x = p; while (n < 4 && ST.jr(x)) { n++; x = P(x.after); } return n === 0 ? '' : n === 1 ? ' Jr.' : n === 2 ? ' III' : ' IV'; };
  ST.full = (p) => p.fn + ' ' + p.ln + ST.sfx(p);
  // How many living people hold each full name (old saves stored 1 for each).
  ST.nameAdd = (p) => { const T = ST.T, k = p.fn + ' ' + p.ln; T.names[k] = (T.names[k] || 0) + 1; };
  ST.nameDrop = (p) => { const T = ST.T, k = p.fn + ' ' + p.ln; if (T.names[k] > 1) T.names[k]--; else delete T.names[k]; };
  const HH = ST.HH = (p) => (p.hh >= 0 ? ST.T.H[p.hh] : null);
  ST.relive = () => { const T = ST.T; T.live = T.P.filter(here).map((p) => p.id); };
  const PL = ST.PL = (id) => ST.T.L[id];

  // ---- events. k is the kind, w the people in it, c the events that caused it, m how much it matters (1 to 5).
  ST.ev = (k, w, o) => {
    const T = ST.T; o = o || {};
    const e = { i: T.eid++, d: ST.C.day, h: o.h != null ? o.h : 7 + ri(14), k: k, w: w || [], m: o.m || 2 };
    if (o.p != null) e.p = o.p;
    if (o.x) e.x = o.x;
    if (o.fo) e.fo = 1; // (written only because someone is followed: the simulation never looks for it, pairEv in sim10.js)
    // Businesses change names and hands, so the name it had that day is kept with the event.
    if (o.p != null && o.p >= 0) { const l = T.L[o.p]; if (l && l.biz && !l.biz.pub && l.n) (e.x = e.x || {}).pn = l.n; }
    // A followed-only event (ST.fo) cites only what the town keeps anyway: it never saves a small event from being forgotten.
    if (o.c) { const c = o.c.filter((x, n, a) => x != null && x > 0 && a.indexOf(x) === n && T.ei[x] && !(o.fo && T.ei[x].m === 1 && !T.ei[x].keep)); if (c.length) { e.c = c; c.forEach((x) => { if (T.ei[x].m === 1) T.ei[x].keep = 1; }); } }
    T.E.push(e); T.ei[e.i] = e;
    if (e.m >= 2 && !o.nm) for (let n = 0; n < e.w.length; n++) { const p = T.P[e.w[n]]; if (p && !p.d) ST.mem(p, e.i, o.f != null ? o.f : 0); }
    // (No hook acts on a followed-only event: a fence-line argument only the player sees could plant a hedge and roll a
    // die the unfollowed town never rolled. Found on seed 301, S12-A.)
    const hk = ST.HK.ev; if (hk.length && !o.fo) for (let n = 0; n < hk.length; n++) hk[n](e);
    return e.i;
  };
  // An event written down only because the player follows someone (PLAN S1-0). It must not roll the dice, or following
  // would change the town: its hour comes from a hash of who and when instead. Returns the options it was given.
  // o.nm: heavier only because someone is followed, so it makes no memory it would not have made (S10-A).
  // o.fo: written down only because the player follows someone, so it never keeps a small cause from being forgotten
  // (ST.ev): what the town remembers, and so what it does next, is the same whoever is followed (PLAN S1-0).
  ST.fo = (o, a, b) => { if (o.h == null) o.h = 7 + Math.floor(ST.hash(a, b == null ? -1 : b, ST.C.day) * 14); o.fo = 1; return o; };
  // What a person carries with them. feel runs from -3 (worst) to 3 (best). The strongest memories are kept longest.
  ST.mem = (p, ei, feel) => {
    if (!p.mem) p.mem = [];
    // Nobody remembers seeing what happened before they were 3 (S1.2-C, the law k-unborn); being told stays (rumours).
    { const e = ST.T.ei[ei]; if (e && e.d < p.b + 1095.75 && !(e.k === 'birth' && e.w[0] === p.id)) return; }
    for (let i = 0; i < p.mem.length; i++) if (p.mem[i][0] === ei) return;
    p.mem.push([ei, feel]); { const s = ST.K(ST.T).ms; if (s) s.add(ei); }
    // The feeling of it moves the mood (S2-A, R10): it fades back toward the set point week by week (sim6.js).
    if (feel && !p.d) { const v = Math.round(p.md + feel * 9) | 0; p.md = v < -100 ? -100 : v > 100 ? 100 : v; }
    if (p.mem.length > 26) {
      let worst = 0, wv = 99;
      for (let i = 0; i < p.mem.length - 4; i++) { const e = ST.T.ei[p.mem[i][0]], v = Math.abs(p.mem[i][1]) * 2 + (e ? e.m : 0); if (v < wv) { wv = v; worst = i; } }
      p.mem.splice(worst, 1);
    }
  };
  // Someone long gone keeps only their n biggest memories (S1.2-C), by the same measure as above. No dice.
  ST.trimMem = (p, n) => {
    const m = p.mem; if (!m || m.length <= n) return;
    const v = (x) => { const e = ST.T.ei[x[0]]; return Math.abs(x[1]) * 2 + (e ? e.m : 0); };
    const keep = m.map((x, i) => [v(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map((x) => x[1]).sort((a, b) => a - b);
    p.mem = keep.map((i) => m[i]);
  };
  // Memories of what the town has let go go with it (S1.2-C, the law k-memory-event). Called after events are pruned. No dice.
  // gone (from sim3.js's prune): a byte for each event id from lo on, 1 where it was just let go, so the town's 30,000
  // memories are held up against that small list and not each looked up among all the events.
  // Which events anybody ever made a memory of is kept beside the town (K.ms, filled by ST.mem): when none of those let
  // go is among them, nobody's memories are read at all, which is nearly every month.
  const memIds = (T) => { const s = new Set(); for (let i = 0; i < T.P.length; i++) { const m = T.P[i].mem; if (m) for (let j = 0; j < m.length; j++) s.add(m[j][0]); } return s; };
  ST.memIds = memIds;
  ST.memPrune = (T, gone, lo) => {
    if (gone) {
      const K = ST.K(T); if (!K.ms || K.ms.size > 20000) K.ms = memIds(T);
      const s = K.ms; let any = false; for (let i = 0; i < gone.length; i++) if (gone[i] && s.delete(lo + i)) any = true; if (!any) return;
      for (let i = 0; i < T.P.length; i++) { const m = T.P[i].mem; if (!m) continue; for (let j = 0; j < m.length; j++) { const k = m[j][0] - lo; if (k >= 0 && k < gone.length && gone[k]) { T.P[i].mem = m.filter((x) => !(x[0] >= lo && gone[x[0] - lo])); break; } } }
      return;
    }
    const ei = T.ei; for (let i = 0; i < T.P.length; i++) { const m = T.P[i].mem; if (!m || !m.length) continue; let bad = false; for (let j = 0; j < m.length; j++) if (!ei[m[j][0]]) { bad = true; break; } if (bad) T.P[i].mem = m.filter((x) => ei[x[0]]); }
  };
  // How strong a memory still is (S2-B, R11): |feel| x 30 + the event's weight x 10 when it happened, a point less every
  // week since (two for a small happy one), from the day it happened or the day something brought it back (m[2], written
  // only then). The worst (feel 3 either way) never fall under 30: a person still remembers them, but a fear they gave
  // (under 40) fades. Pure, so nothing is stored week by week.
  ST.memStr = (m, day) => {
    const e = ST.T.ei[m[0]]; if (!e) return 0;
    // The worst things fade slowest: a point every two weeks (S2 fix, so the fears they leave last a few years).
    const f = m[1] < 0 ? -m[1] : m[1], wk = Math.floor((day - (m[2] || e.d)) / 7), s = f * 30 + e.m * 10 - (m[1] <= -3 ? wk >> 1 : wk * (m[1] > 0 && e.m <= 2 ? 2 : 1));
    return f >= 3 && s < 30 ? 30 : s;
  };
  // The newest memory of that kind that is still there (strength over 20). The simulation reads this.
  ST.remembers = (p, kind) => { if (!p.mem) return -1; const day = ST.T.day; for (let i = p.mem.length - 1; i >= 0; i--) { const e = ST.T.ei[p.mem[i][0]]; if (e && e.k === kind && ST.memStr(p.mem[i], day) > 20) return e.i; } return -1; };

  // ---- how two people feel about each other: [affection, trust, since, last, feud event]
  ST.rel = (a, b) => { let r = a.r[b.id]; if (!r) { r = a.r[b.id] = [0, 0, ST.C.day, ST.C.day, 0]; rkAdd(a.r, b.id); } return r; };
  // The ids of everyone a person has a tie with, as Object.keys(p.r) gives them (smallest id first), kept until a tie is
  // added or dropped. Listing the keys of a big sparse object is slow, and the weekly look and every talk need them.
  // Every place that adds or drops a key of p.r calls ST.rkDirty(p) (ST.rel does it itself); a new p.r object starts fresh.
  // Never change the list this returns.
  // The list is kept on p.r itself under a symbol: JSON, Object.keys and for...in never see a symbol key, and reading it
  // is quicker than a WeakMap. Nothing copies a p.r object with Object.assign (that would carry the list along).
  const RKS = Symbol('rkeys'), FDS = Symbol('feuds'), NOFD = [];
  const RK = { get: (r) => r[RKS] || undefined, set: (r, k) => { r[RKS] = k; }, delete: (r) => { if (r[RKS]) r[RKS] = null; if (r[FDS]) r[FDS] = null; } };
  // The ties that are feuds (r[4] set), out of that list in the same order, kept the same way: most people have none, and
  // the weekly look asks everyone. Whoever starts or ends a feud calls ST.fdDirty(p); a tie dropped or put anew does too.
  ST.feuds = (p) => { const r = p.r; let f = r[FDS]; if (!f) { f = NOFD; const k = ST.rkeys(p); for (let i = 0; i < k.length; i++) if (r[k[i]][4]) { if (f === NOFD) f = []; f.push(k[i]); } r[FDS] = f; } return f; };
  ST.fdDirty = (p) => { if (p.r[FDS]) p.r[FDS] = null; };
  ST.fdPeek = (p) => p.r[FDS] || null; // for the cache check
  ST.rkeys = (p) => { const r = p.r; let k = r[RKS]; if (!k) r[RKS] = k = Object.keys(r); return k; };
  ST.rkDirty = (p) => { RK.delete(p.r); };
  ST.rkKept = (p, k) => { RK.set(p.r, k); }; // (a new list, smallest id first, without those just dropped)
  // The weekly look marks the ties somebody has let go of (r[2] = ST.TIEGONE), and here they are left out. In a young town the
  // rest go into a fresh object, which the engine reads as a list and not as a dictionary; once there have been fifteen
  // hundred people such a list would be mostly empty room, so there the marked ones are deleted.
  const GONE = ST.TIEGONE = -1e9;
  ST.relDrop = (p, ks) => {
    const old = p.r, k = [], young = ST.T.P.length < 1500, r = young ? {} : old; if (young) { r[RKS] = null; r[FDS] = null; }
    for (let i = 0; i < ks.length; i++) { const id = +ks[i], x = old[id]; if (x[2] === GONE) { if (!young) delete old[id]; continue; } if (young) r[id] = x; k.push(ks[i]); }
    r[RKS] = k; p.r = r;
  };
  // An object that will hold a few far-apart numbers as keys for good (the ties of the dead): told so, the engine keeps a
  // small dictionary and not a list with room for everybody who ever lived.
  ST.sparse = (o) => { o[1073741824] = 0; delete o[1073741824]; return o; };
  ST.rkPeek = (p) => RK.get(p.r) || null; // for the cache check in tests/real.js
  // A new tie goes into a fresh copy of the kept list at its place in id order (a list already handed out never changes).
  const rkAdd = (r, id) => {
    const k = RK.get(r); if (!k) return;
    let lo = 0, hi = k.length; while (lo < hi) { const m = (lo + hi) >> 1; if (+k[m] < id) lo = m + 1; else hi = m; }
    const n = new Array(k.length + 1); for (let i = 0; i < lo; i++) n[i] = k[i]; n[lo] = String(id); for (let i = lo; i < k.length; i++) n[i + 1] = k[i];
    RK.set(r, n);
  };
  ST.aff = (a, b) => { const r = a.r[b.id]; return r ? r[0] : 0; };
  // (| 0: a -0 would turn the row into a list of doubles, and every row made after it; the same numbers, a fifth of the time)
  ST.bump = (a, b, da, dt) => {
    if (a === b) return;
    const x = ST.rel(a, b), y = ST.rel(b, a), day = ST.C.day;
    x[0] = clamp(Math.round(x[0] + da), -100, 100) | 0; y[0] = clamp(Math.round(y[0] + da), -100, 100) | 0;
    if (dt) { x[1] = clamp(Math.round(x[1] + dt), -100, 100) | 0; y[1] = clamp(Math.round(y[1] + dt), -100, 100) | 0; }
    if (a.rk && x[0] > -30 && a.rk[b.id]) x[0] = -30; if (b.rk && y[0] > -30 && b.rk[a.id]) y[0] = -30; // (a reason that never fades, S17-A: ST.never)
    x[3] = day; y[3] = day;
  };
  ST.bump1 = (a, b, da, dt) => { const x = ST.rel(a, b); x[0] = clamp(Math.round(x[0] + da), -100, 100) | 0; if (a.rk && x[0] > -30 && a.rk[b.id]) x[0] = -30; if (dt) x[1] = clamp(Math.round(x[1] + dt), -100, 100) | 0; x[3] = ST.C.day; };
  ST.kin = (a, b) => {
    if (a.sp === b.id) return 'spouse';
    if (a.pa.indexOf(b.id) >= 0) return 'parent';
    if (b.pa.indexOf(a.id) >= 0) return 'child';
    if ((a.pa[0] >= 0 && a.pa[0] === b.pa[0]) || (a.pa[1] >= 0 && a.pa[1] === b.pa[1])) return 'sibling';
    const ga = ST.grands(a), gb = ST.grands(b);
    if (ga.indexOf(b.id) >= 0) return 'grandparent';
    if (gb.indexOf(a.id) >= 0) return 'grandchild';
    for (let i = 0; i < 2; i++) { const pa = a.pa[i] >= 0 ? ST.T.P[a.pa[i]] : null; if (pa && ((pa.pa[0] >= 0 && pa.pa[0] === b.pa[0]) || (pa.pa[1] >= 0 && pa.pa[1] === b.pa[1]))) return 'uncle'; }
    for (let i = 0; i < 2; i++) { const pb = b.pa[i] >= 0 ? ST.T.P[b.pa[i]] : null; if (pb && ((pb.pa[0] >= 0 && pb.pa[0] === a.pa[0]) || (pb.pa[1] >= 0 && pb.pa[1] === a.pa[1]))) return 'niece'; }
    for (let i = 0; i < ga.length; i++) if (gb.indexOf(ga[i]) >= 0) return 'cousin';
    return '';
  };
  ST.grands = (a) => { const out = []; for (let i = 0; i < 2; i++) { const p = a.pa[i] >= 0 ? ST.T.P[a.pa[i]] : null; if (p) { if (p.pa[0] >= 0) out.push(p.pa[0]); if (p.pa[1] >= 0) out.push(p.pa[1]); } } return out; };
  ST.sibs = (a) => { const T = ST.T, out = []; for (let i = 0; i < 2; i++) { const p = a.pa[i] >= 0 ? T.P[a.pa[i]] : null; if (p) p.kids.forEach((k) => { if (k !== a.id && out.indexOf(k) < 0) out.push(k); }); } return out; };

  // ---- people
  // Names go in and out of fashion (S3-D, Y8): one list a birth decade, the 1890s to the 2020s (data.js D.M / D.F, with
  // their weights D.MW / D.FW from the Social Security lists). Most babies get a name of their own decade, some an
  // old-fashioned one from the decade before, a few one just catching on from the decade after, but never a name that
  // had not been given yet (D.FYM / D.FYF). ST.era is the birth decade's index (0 the 1890s or before, 13 the 2020s on).
  ST.era = (day) => { const y = ST.year(day), e = Math.floor((y - D.NDEC) / 10); return e < 0 ? 0 : e > D.M.length - 1 ? D.M.length - 1 : e; };
  // A weighted pick with one roll (roll: a fixed one, for tests/check.js), against cumulative weights built once at load (the data never changes).
  ST.wpick = (L, roll) => { const c = L.c, r = (roll == null ? rnd() : roll) * c[c.length - 1]; let lo = 0, hi = c.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (c[mid] > r) hi = mid; else lo = mid + 1; } return L.n[lo]; };
  // NAMEL.m.own[e]: decade e's list; NAMEL.m.next[e]: decade e's list for a baby born the decade before (no name whose
  // first decade is e).
  const nameList = (n, w, keep) => { const N = [], c = []; let t = 0; n.forEach((x, i) => { if (!keep(x)) return; t += w[i]; N.push(x); c.push(t); }); return { n: N, c: c }; };
  const NAMEL = {};
  [['m', D.M, D.MW, D.FYM], ['f', D.F, D.FW, D.FYF]].forEach((a) => {
    NAMEL[a[0]] = { own: a[1].map((n, e) => nameList(n, a[2][e], () => true)), next: a[1].map((n, e) => nameList(n, a[2][e], (x) => !(a[3][x] > D.NDEC + (e - 1) * 10))) };
  });
  ST.NAMEL = NAMEL;
  // Free to give: nobody living has it, not the surname twice, and nobody famous (D.FAMOUS).
  const free = ST.freeName = (fn, ln) => { const n = fn + ' ' + ln; return !ST.T.names[n] && fn !== ln && !D.FAMOUS[n]; };
  ST.firstName = (sex, bday, ln) => {
    const L = NAMEL[sex === 'm' ? 'm' : 'f'], e = ST.era(bday), r = rnd(), top = L.own.length - 1;
    const list = r < 0.14 && e > 0 ? L.own[e - 1] : r > 0.94 && e < top ? L.next[e + 1] : L.own[e];
    // (Never the surname twice: no Nolan Nolan.)
    for (let n = 0; n < 12; n++) { const fn = ST.wpick(list); if (free(fn, ln)) return fn; }
    // A common surname can use up most of the list: take the first name still free before giving up.
    const k = ri(list.n.length); for (let n = 0; n < list.n.length; n++) { const fn = list.n[(k + n) % list.n.length]; if (free(fn, ln)) return fn; }
    return ST.wpick(list);
  };
  const cohort = (b) => Math.max(0, ST.year(b) - 1950) * 0.15;
  ST.mkPerson = (o) => {
    const T = ST.T, id = T.P.length;
    const mo = o.pa && o.pa[0] >= 0 ? T.P[o.pa[0]] : null, fa = o.pa && o.pa[1] >= 0 ? T.P[o.pa[1]] : null;
    // Who they take after (S8-A, R23, R40): the father by blood (o.tf); a baby adopted from outside (o.adp) after nobody here.
    const tm = o.adp ? null : mo, tf = o.adp ? null : o.tf >= 0 ? T.P[o.tf] : fa;
    const t = [];
    for (let i = 0; i < 10; i++) {
      let v = (rnd() + rnd()) * 50;
      if (tm && tf) v = (tm.t[i] + tf.t[i]) / 2 * 0.55 + v * 0.45; else if (tm || tf) v = (tm || tf).t[i] * 0.4 + v * 0.6;
      // Each generation is born a little less set in the old ways and a little less in church (S10-B, R75): a point and a
      // half a decade from 1950. What comes down from the parents already carries their part. No new dice.
      if (i === D.TR.trad || i === D.TR.faith) v -= cohort(o.b) - (tm && tf ? (cohort(tm.b) + cohort(tf.b)) / 2 * 0.55 : tm || tf ? cohort((tm || tf).b) * 0.4 : 0);
      t.push(Math.round(clamp(v, 2, 98)));
    }
    // Never the name of a living brother or sister (S1.2-C, the law f-sib-names: a baby born away was named like one).
    let fn = o.fn;
    if (!fn) { const sib = []; [mo, fa].forEach((x) => { if (x) x.kids.forEach((k) => { const c = T.P[k]; if (c && !c.d) sib.push(c.fn); }); }); fn = ST.firstName(o.sex, o.b, o.ln); for (let n = 0; n < 12 && sib.indexOf(fn) >= 0; n++) fn = ST.firstName(o.sex, o.b, o.ln); }
    const p = ST.fat({ id: id, fn: fn, ln: o.ln, bn: o.ln, sex: o.sex, b: o.b, d: 0, aw: 0, pa: o.pa || [-1, -1], sp: -1, ex: [], kids: [],
      hh: -1, t: t, v: (mo || fa) && ch(0.4) ? (ch(0.5) && mo ? mo : (fa || mo)).v : ri(8), n: [70, 60, 60, 60, 85], job: null, st: 'child', edu: 0, drink: 0, rep: ST.famRep0 ? ST.famRep0(o.ln) : 10,
      r: {}, mem: [], why: ST.bag(), goal: null, fear: 'none', dt: -1, or: ch(0.94) ? 'o' : ch(0.6) ? 's' : 'b', nat: o.nat ? 1 : 0, arr: o.arr || o.b, tf: o.tf >= 0 ? o.tf : -1, adp: o.adp ? 1 : 0 }); // (the rest as in PDEF)
    p.r[RKS] = null; p.r[FDS] = null; // (one shape for everyone's ties)
    T.P.push(p); ST.nameAdd(p);
    return p;
  };
  // A small bag of named things that differs from person to person (their reasons, their hobbies, their childhood). Left to
  // itself the engine makes a new kind of object for every order the names came in, and each read has to find out which. A bag
  // that once had a name taken away is one plain dictionary, the same kind for everybody. Order and contents are untouched.
  ST.bag = (o) => { const b = {}; b.a = 0; b.b = 0; delete b.a; delete b.b; for (const k in o) b[k] = o[k]; return b; };
  // A person out of a save, with their bags and their ties as a person born here has them.
  ST.thaw = (p) => { if (p.why) p.why = ST.bag(p.why); if (p.hb) p.hb = ST.bag(p.hb); if (p.ch) p.ch = ST.bag(p.ch); if (p.r) { p.r[RKS] = null; p.r[FDS] = null; } return p; };
  // Every person carries the same set of fields from birth, which keeps the simulation fast.
  // These are the ones that start out empty; a save leaves them out while they still are.
  const PDEF = ST.PDEF = { dts: 0, cr: -1, eng: 0, ms: 0, afr: -1, afs: 0, sec: -1, cf: null, grief: 0, ill: null, jl: 0, com: null, last: null, sh: null, kn: null, wid: null, wid0: null, jail: 0, bur: 0, dh: 0, cz: '', dEv: 0, awEv: 0, awWhy: '', bEv: 0, mv: 0, dry: 0, drv: 0, back: 0, nodrive: 0, carer: -1,
    hb: null, hc: null, ch: null, js: 0, nk: '', low: 0, preg: null, fav: null, will: null, g: null, fv: null, gp: null, hbBy: null, after: null, hh0: null, hh1: null, sep: 0, reg: -1, fe: null, out: null, rt: null, md: 0, mdh: '', sx: 0, sxm: 0, fool: 0, gl: null, lw: 0, lwm: 0, chg: null, pill: 0, cl: 0, evb: -1, cp: -1, cpe: 0, ment: -1, aft: null, tl: 0, fell: 0, fld: 0, sj: null, ko: null, lean: 0, tag: null, spk: 0, bz: 0, dr: null, rg: null, bot: 0, spn: -1, care: -1, pie: 0, gen: 0, tf: -1, tm: -1, tfe: 0, adp: 0, off: 0, cls: 0, ltr: 0, ret: 0, lh: 0, pw: 0, fp: null, stk: 0, dn: 0, bp: 0, from: '', came: '', ox: 0, oq: null, wt: null, vw: null, pgl: null, bd: null, inj: null, cg: null, cgh: 0, sy: null, td: null, hab: null, quit: null, nt: null, rk: null, rf: null, ns: null, un: null, pk: 0, can: 0, ps: 0, kw: null, plan: null, wn: null };
  ST.slim = (p) => { const o = {}; for (const k in p) { if (k in PDEF && p[k] === PDEF[k]) continue; o[k] = p[k]; } return o; };
  // A person made new or rebuilt from a save through one made constructor per order of fields (same fields, same order as
  // before): an object filled field by field with computed names, or written as a literal of 128 fields or more, ends up in
  // V8's slow dictionary mode, and every later read of it is a hash lookup. So a new field goes into PDEF and nowhere else.
  const FATG = {}, fatGen = (ks) => { const f = new Function('p', 'D', ks.map((k) => { const q = JSON.stringify(k); return 'this[' + q + '] = ' + (k in PDEF ? '(' + q + ' in p) ? p[' + q + '] : D[' + q + ']' : 'p[' + q + ']') + ';'; }).join(' ')); f.prototype = Object.prototype; return f; };
  ST.fat = (p) => { let sig = ''; const ks = []; for (const k in p) if (!(k in PDEF)) { ks.push(k); sig += k + ','; } let f = FATG[sig]; if (!f) f = FATG[sig] = fatGen(ks.concat(Object.keys(PDEF))); return new f(p, PDEF); };
  ST.traitWords = (p) => {
    const out = [];
    p.t.map((v, i) => [Math.abs(v - 50), i, v]).sort((a, b) => b[0] - a[0]).slice(0, 4).forEach((x) => { if (x[0] > 14) out.push(D.TRAITWORDS[x[1]][x[2] > 50 ? 1 : 0]); });
    return out;
  };

  // ---- one shape each for the town, its households, its lots and their businesses
  // V8 reads a field fast only while the objects it meets there were all made with the same fields in the same order, so
  // a field that comes later in a life (a truck, a mortgage, a flood year) is in the object from the start as undefined.
  // JSON leaves undefined out, so the save is as it would be without; the order the late fields came in is kept beside
  // them (under a symbol, never saved) and ST.pack writes them in that order, as a plain object would have.
  // Write a late field with ST.kset(h, 'truck').truck = ..., and take it away with ST.kdel(h, 'truck'), never delete.
  // A new late field goes at the end of its list here (one not listed still works, only slower).
  const LATE = ST.LATE = {
    T: 'wxn wxd mused mwho hhs coop seatGap vand crime emp ll noTeam lastTor gt gtSince gtEv droughtY droughtEv mapY gtNo war warY lastBliz local mergeEv dr bo cgs say qt pds thg thn V vn dsh deer coy buck lent'.split(' '),
    H: 'truck hl unw truck2 fd pr pay hens mort hard j2 pg rem remTo blow under tmp ck tech fix lo sup shop pf sm ch dish unf jar'.split(' '),
    L: 'cd wy cap biz db gr ac fam fs fh wall mk dbx ow lord sale ruin lp sold side hold hedge hgl hge corp fl bo bench chain nick hon ppr ag yb kh pt br add sd pe pf mw fence on left blk gdn asp'.split(' '),
    B: 'pr rin ev mkt size low sh2 shifts so dirt dev pay rz fair vd uv union ct sw rum fought notice laid cev open2 loan stk se dw tn shut short sus st sx sup sig box wl wr tab lv eq sgn hs cut lic dry rules jar shk tcl nol orl lp hd cats cu ln lc sb sbr sbe bc reg hid bay'.split(' ')
  };
  const ORD = Symbol('order'), LATEIN = {}, SHAPE = {};
  for (const n in LATE) { LATEIN[n] = {}; LATE[n].forEach((k) => { LATEIN[n][k] = 1; }); }
  ST.kset = (o, k) => { if (o[k] === undefined) { const a = o[ORD]; if (a && a.indexOf(k) < 0) a.push(k); } return o; };
  ST.kdel = (o, k) => { if (o[k] === undefined) return; o[k] = undefined; const a = o[ORD], i = a ? a.indexOf(k) : -1; if (i >= 0) a.splice(i, 1); };
  // An object given its full shape: its own fields in their order, then every late one. One made constructor per list of
  // fields. (A constructor and not a literal: a literal of 128 fields or more comes out in V8's slow dictionary mode.)
  ST.shape = (n, o) => {
    if (!o || o[ORD]) return o;
    const late = LATEIN[n], base = [], ord = []; let sig = n; for (const k in o) if (late[k]) { if (o[k] !== undefined) ord.push(k); } else { base.push(k); sig += ' ' + k; if (ord.length) ord.push(k); } // (an old save may hold a plain field after a late one: its place is kept)
    let f = SHAPE[sig];
    if (!f) { f = SHAPE[sig] = new Function('o', 'S', base.concat(LATE[n]).map((k) => { const q = '[' + JSON.stringify(k) + ']'; return 'this' + q + ' = o' + q + ';'; }).join(' ') + ' this[S] = null;'); f.prototype = Object.prototype; }
    const r = new f(o, ORD); r[ORD] = ord; return r;
  };
  // Plain fields an old save lacked and its upgrade added come after every late one the object had (sim3.js opened()).
  ST.keptOrder = (n, o) => { const a = o[ORD]; if (!a) return; const late = LATEIN[n]; let past = false; for (const k in o) { if (late[k]) past = true; else if (past && o[k] !== undefined && a.indexOf(k) < 0) a.push(k); } };
  // The same object as a plain one, its fields in the order they came (for the save).
  ST.plain = (n, o) => {
    const a = o && o[ORD]; if (!a) return o;
    const late = LATEIN[n], q = {}, more = []; let past = false;
    for (const k in o) { if (late[k]) { past = true; continue; } if (o[k] === undefined || a.indexOf(k) >= 0) continue; if (past) more.push(k); else q[k] = o[k]; }
    for (let i = 0; i < a.length; i++) if (o[a[i]] !== undefined) q[a[i]] = o[a[i]];
    for (const k in late) if (o[k] !== undefined && a.indexOf(k) < 0) q[k] = o[k];
    for (let i = 0; i < more.length; i++) q[more[i]] = o[more[i]];
    return q;
  };
  const plainL = (l) => { const q = ST.plain('L', l); if (q.biz) { if (q === l) return Object.assign({}, l, { biz: ST.plain('B', l.biz) }); q.biz = ST.plain('B', q.biz); } return q; };
  // The town ready to be written: every shaped object plain again. fix(k, v) may write a part of its own way first.
  ST.plainTown = (T, fix) => {
    const t = ST.plain('T', T), o = {};
    for (const k in t) { if (k === 'ei' || t[k] === undefined) continue; const v = fix ? fix(k, t[k]) : undefined; if (v === null) continue; o[k] = v !== undefined ? v : k === 'P' ? t.P.map(ST.slim) : k === 'H' ? t.H.map((h) => ST.plain('H', h)) : k === 'L' ? t.L.map(plainL) : t[k]; }
    return o;
  };
  ST.plainL = plainL;

  // ---- households
  ST.mkHH = (members, place) => {
    const T = ST.T, h = ST.shape('H', { i: T.H.length, m: [], pl: -1, sav: 0, own: 0, an: [], ten: 10, since: ST.C.day, gone: 0, why: {}, cg: ST.newCg(members, T.H.length) }); // (cg: their church, S9-A, sim11.js)
    T.H.push(h);
    members.forEach((p) => ST.joinHH(p, h));
    if (place) ST.settle(h, place);
    return h;
  };
  // Households someone moved out of today (S1.2-C, the law f-child-alone): at the end of the day, children left with no
  // grown-up at home go to family (ST.aloneEnd, sim2.js). Never saved; emptied at the start and end of every day.
  ST.HQ = [];
  ST.joinHH = (p, h) => {
    const T = ST.T, old = p.hh >= 0 ? T.H[p.hh] : null;
    if (old === h) return;
    // The last one out brings what the household had: its savings and its pictures. (Family things belong to a person and go where that person goes: T.thg, S20-B.)
    if (old) { old.m = old.m.filter((x) => x !== p.id); ST.hhSince(old); if (old.m.length) ST.HQ.push([old.i, p.id]); if (!old.m.length) { if (old.sav > 0) ST.mv('h', old, 'h', h, old.sav, 'joined'); if (ST.photosMove) ST.photosMove('h' + old.i, 'h' + h.i); if (old.an && old.an.length) ST.anAll(old, h, p.id); if (old.truck || old.truck2) ST.carsJoin(old, h, p); ST.dissolve(old, 'joined'); } }
    p.hh = h.i; h.m.push(p.id);
    // Leaving home (S8-D, Y5): p.lh the first day, from 16 on, in a household with no parent of theirs. A parent moving
    // in the same day (a whole family put in a house one by one) takes it back.
    if (!p.lh) ST.leftHome(p, h);
    for (let i = 0; i < p.kids.length; i++) { const k = T.P[p.kids[i]]; if (k && k.hh === h.i && k.lh === ST.C.day) k.lh = 0; }
  };
  ST.leftHome = (p, h) => { if (p.lh || !(p.pa[0] >= 0 || p.pa[1] >= 0) || ST.C.day - p.b < 5844 || (h && (h.m.indexOf(p.pa[0]) >= 0 || h.m.indexOf(p.pa[1]) >= 0))) return; p.lh = ST.C.day; };
  // why: what the ledger (S0.7-A) writes for the money the household still holds as it ends ('movedaway', 'estate', ...).
  // What a household still holds as it ends goes with it (S1.2-C, the law m-gone-cash): out of town with whoever left, or,
  // for an estate, what the heirs were not paid (they are paid from the household first). A debt goes with it too.
  ST.dissolve = (h, why) => {
    const T = ST.T; if (h.sav) ST.mv('h', h, 'out', null, h.sav, why || 'gone'); ST.mvEnd('h', h, why || 'gone'); h.gone = ST.C.day; if (h.truck || h.truck2) ST.carsLeft(h, why); if (h.an && h.an.length) ST.anLeft(h, why); if (ST.photosMove) ST.photosMove('h' + h.i, ''); // (S11-C: what nobody took is off the wall)
    const pl = h.pl >= 0 ? T.L[h.pl] : null;
    // An owned house left empty keeps its last owner on record (S3-B, R47: l.ow); with the family gone it is the bank's
    // to sell (l.lord -2). A landlord's rentals go to the heirs or the bank (ST.lordGone, sim7.js).
    if (pl && pl.k === 'farm' && ST.wyClose && pl.hh.length === 1 && pl.hh[0] === h.i) ST.wyClose(pl);
    if (pl) { pl.hh = pl.hh.filter((x) => x !== h.i); if (!pl.hh.length && pl.k === 'home') { pl.v = ST.C.day; if (ST.wyClose) ST.wyClose(pl); if (h.own) { ST.kset(pl, 'ow').ow = h.i; ST.kset(pl, 'lord').lord = -2; } pl.own = -1; ST.kdel(pl, 'sold'); if (h.own) ST.kset(pl, 'sale').sale = ST.C.day; } }
    h.pl = -1; if (ST.lordGone) ST.lordGone(h);
  };
  // A household dates from its oldest member still in it (S1.2-C, the law t-home-since): once the last of the ones it began
  // with is gone, it dates from when whoever has been with it longest came (born here, or arrived). No dice.
  ST.hhSince = (h, day) => {
    if (!h || h.since == null || !h.m.length) return;
    let b = Infinity, a = Infinity; for (let i = 0; i < h.m.length; i++) { const p = ST.T.P[h.m[i]]; if (p.b < b) b = p.b; const t = p.arr != null && p.arr > p.b ? p.arr : p.b; if (t < a) a = t; }
    if (h.since < b) h.since = Math.min(a, day != null ? day : ST.C ? ST.C.day : ST.T.day);
  };
  ST.settle = (h, pl) => {
    const T = ST.T, old = h.pl >= 0 ? T.L[h.pl] : null;
    if (old === pl) return;
    // A house its owners move out of goes up for sale; whoever moves in next takes the sign down.
    // (S3-B, R47/R48: a family still in town that moves out of the house it owns keeps it, to sell or to rent: l.ow and l.lord.)
    if (old && old.k === 'farm' && ST.wyClose && old.hh.length === 1 && old.hh[0] === h.i) ST.wyClose(old);
    if (old) { old.hh = old.hh.filter((x) => x !== h.i); if (!old.hh.length && old.k === 'home') { old.v = ST.C.day; if (ST.wyClose) ST.wyClose(old); if (h.own && old.own === h.i) { ST.kset(old, 'ow').ow = h.i; ST.kset(old, 'lord').lord = h.i; } old.own = -1; ST.kdel(old, 'sold'); if (h.own) ST.kset(old, 'sale').sale = ST.C.day; } }
    if (ST.pianoMove) ST.pianoMove(h, old, pl); // (what doesn't fit through the door, S20-B)
    h.pl = pl.i; pl.hh.push(h.i); pl.v = 0; ST.kdel(pl, 'pe'); /* (what brought the last family here is not what brought this one: S15, sim17.js) */ if (pl.sale) ST.kdel(pl, 'sale'); if (pl.sold && pl.k !== 'farm') ST.kdel(pl, 'sold'); /* (a farm's l.sold is who works its fields now: whoever rents the house gets no land with it, S9 review) */
    if (pl.k === 'home' || pl.k === 'farm') {
      const head = T.P[h.m[0]]; if (head && pl.k === 'home' && pl.was[pl.was.length - 1] !== head.ln) pl.was.push(head.ln);
      // Who lived here and when (S3-C, R51): l.wy, up to 8 [surname, from, to (0 while they are here)].
      if (head) { const wy = pl.wy || (ST.kset(pl, 'wy').wy = []), last = wy[wy.length - 1]; if (!last || last[0] !== head.ln || last[2] !== 0) { const d = ST.C.day != null ? ST.C.day : T.day; if (last && last[2] === 0) last[2] = d; wy.push([head.ln, d, 0]); if (wy.length > 8) wy.shift(); } }
    }
  };
  ST.adults = (h) => h.m.map(P).filter((p) => ST.age(p, ST.C.day) >= 18);
  ST.hhName = (h) => { const a = h.m.map(P); const head = a.filter((p) => ST.age(p, ST.C.day) >= 18)[0] || a[0]; return head ? head.ln : '?'; };
  // Where someone moving finds a place (S3-B, I35): an empty house near their family and their work, at about what they
  // can manage (ST.homeScore, sim7.js; one roll per house, then the best); a newcomer with no family here and no job
  // yet takes the cheapest. who: the person moving (or null); sav: what they have, when it is not their household's.
  // ST.vacantNear is the family member the house is near (within 100), for the move's words, or -1.
  ST.vacantNear = -1;
  ST.vacantHome = (who, sav, work) => {
    const T = ST.T, c = []; ST.vacantNear = -1;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && !l.hh.length && !l.ab && !l.hold) c.push(l); }
    if (c.length) return ST.homeScore ? ST.homeScore(c, who, sav, work) : pick(c);
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if ((l.k === 'apts' || l.k === 'trailer') && l.hh.length < l.cap || (l.k === 'farm' && !l.hh.length && (l.sold != null || l.corp))) c.push(l); } // (a farmhouse whose fields a neighbor or a company works is let, S9-C)
    return c.length ? pick(c) : null;
  };
  // A lot kept for a family rebuilding after a fire or a storm (l.ruin.h) is not for sale.
  ST.emptyLot = (zone) => { const T = ST.T, c = T.L.filter((l) => l.k === 'lot' && l.z === zone && !(l.ruin && l.ruin.h)); return c.length ? pick(c) : null; };
  ST.buildHome = (h, lot) => { ST.placesChanged(); ST.kdel(lot, 'ruin'); ST.kdel(lot, 'nick'); ST.lotIs(lot, 'home'); lot.b = ST.C.day; ST.newHouse(lot); lot.hh = []; lot.was = []; ST.kdel(lot, 'wy'); ST.kdel(lot, 'mk'); ST.kdel(lot, 'left'); lot.ab = 0; ST.settle(h, lot); h.own = 1; lot.own = h.i; }; // (a new house: no past, S3-C; new, so worth what it cost to build)

  // ---- places and the map
  function lots() {
    const out = [], S = D.STREETS, big = [[14, 410, 112, 96, 'mill'], [634, 84, 112, 56, 'school'], [396, 584, 108, 56, 'park'], [640, 212, 106, 132, 'cemetery'], [14, 660, 112, 60, 'trailer'], [14, 10, 186, 66, 'farm'], [290, 10, 186, 66, 'farm'], [560, 10, 186, 66, 'farm']];
    const hits = (x, y, w, h) => big.some((b) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]);
    S.h.forEach((s) => {
      for (let x = 14; x <= 686; x += 56) {
        if (S.v.some((v) => x < v[0] + 10 && x + 50 > v[0] - 10)) continue;
        [[s[0] - 50, 'n'], [s[0] + 10, 's']].forEach((yy) => { if (!hits(x, yy[0], 50, 40)) out.push({ x: x, y: yy[0], w: 50, h: 40, st: s[1], z: s[1] === 'Main St' ? 'main' : s[1] === 'Creek Rd' && yy[1] === 's' ? 'creek' : 'res' }); });
      }
    });
    S.v.forEach((v) => {
      [212, 258, 304, 462, 508, 554].forEach((y) => { [v[0] - 58, v[0] + 8].forEach((x) => { if (!hits(x, y, 50, 40)) out.push({ x: x, y: y, w: 50, h: 40, st: v[1], z: 'res' }); }); });
    });
    big.forEach((b) => out.push({ x: b[0], y: b[1], w: b[2], h: b[3], st: b[4] === 'mill' ? 'Main St' : b[4] === 'school' ? 'Maple St' : b[4] === 'farm' ? 'the county road' : b[4] === 'cemetery' ? 'Elm St' : 'Creek Rd', z: b[4] }));
    return out;
  }
  // What a lot is now (S15-A, D81): every change of l.k goes through here, so l.kh, up to 4 [kind, day], says what stood
  // there in any year (null while a lot has only ever been one thing: l.b says since when). A house that is no longer
  // there takes its parts with it (sim17.js).
  ST.lotIs = (l, k) => {
    if (l.k === k) return;
    const d = ST.C && ST.C.day != null ? ST.C.day : ST.T.day;
    if (l.kh) l.kh.push([k, d]); else if (l.k !== 'lot') ST.kset(l, 'kh').kh = [[l.k, l.b || 0], [k, d]];
    if (l.kh && l.kh.length > 4) l.kh.splice(0, l.kh.length - 4);
    if (l.k === 'home') ST.noHouse(l);
    l.k = k;
  };
  ST.mkPlace = (lot, k, name) => { ST.placesChanged(); ST.lotIs(lot, k); lot.n = name || ''; lot.b = ST.C.day; lot.hh = lot.hh || []; lot.was = lot.was || []; return lot; };
  ST.bizName = (type, owner, T) => {
    const b = D.BIZ[type];
    if (b.own && owner) return b.own(owner.ln);
    const used = T.L.map((l) => l.n), f = (b.fixed || []).filter((n) => used.indexOf(n) < 0);
    return f.length ? pick(f) : (owner ? owner.ln + '’s' : 'The ' + b.label);
  };
  ST.openBiz = (lot, type, owner, cash) => {
    const T = ST.T, b = D.BIZ[type];
    ST.placesChanged();
    if (lot.n && lot.biz && lot.n !== '') lot.was.push(lot.n);
    if (lot.chain) ST.kdel(lot, 'chain'); // (a new shop is nobody's chain, S10-B)
    if (lot.biz && lot.biz.cash != null) ST.mvEnd('b', lot, 'oldshop'); // the ledger (S0.7-A): what the old shop still held leaves the books
    ST.lotIs(lot, type); lot.n = type === 'mill' ? T.name.split(' ')[0] + ' Mill' : ST.bizName(type, owner, T); lot.own = owner ? owner.id : -1; lot.b = lot.b || ST.C.day; lot.ab = 0; lot.v = 0;
    ST.kset(lot, 'biz').biz = ST.shape('B', { type: type, cash: cash, cap: Math.max(1, Math.round(b.cap * (type === 'mill' ? 1 : 0.6 + rnd() * 0.5))), staff: [], q: 40 + ri(50), red: 0, hist: [], open: ST.C.day, closed: 0, ord: 100 });
    ST.mvNew('b', lot, 'newshop');
    if (type === 'farm' && ST.farmName) ST.farmName(lot, owner); // whose land it is now (S9-C, R52, sim11.js)
    if (owner) { if (owner.job) ST.unhire(owner); owner.job = { pl: lot.i, role: 'owner', since: ST.C.day }; owner.st = 'work'; delete owner.why.jobless; }
    return lot;
  };
  ST.hire = (p, pl, role, cause) => {
    if (p.job) ST.unhire(p);
    p.job = { pl: pl.i, role: role, since: ST.C.day }; p.st = 'work';
    pl.biz.staff.push(p.id); delete p.why.jobless; p.jl = 0; if (p.ret) p.ret = 0; // (back at work)
    if (p.js) p.js = Math.round(p.js * 0.8);
    if (cause != null) p.why.job = cause;
  };
  ST.unhire = (p) => {
    if (!p.job) return;
    const pl = ST.T.L[p.job.pl];
    if (pl && pl.biz && ST.serverGone) ST.serverGone(p, pl); // (the regulars whose order they knew, S14-C, sim16.js)
    if (pl && pl.biz) pl.biz.staff = pl.biz.staff.filter((x) => x !== p.id);
    if (pl && pl.own === p.id && p.job.role === 'owner') pl.own = -1;
    p.last = { role: p.job.role, pl: p.job.pl, yrs: Math.round((ST.C.day - p.job.since) / 365) };
    p.job = null; if (p.stk) p.stk = 0;
  };
  // Done with work (S8-D, Y5): p.ret the day. Someone who came home from away past the age stopped there, at the age of
  // the day (ra, ST.TUNE.retAge). The old who came with the first families have none (0: not known).
  ST.retire = (p, ra) => { const C = ST.C; p.st = 'retired'; if (!p.ret) p.ret = ra ? Math.max(p.b + 18263, Math.min(C.day, Math.round(p.b + ra * 365.25))) : C.day; };
  ST.wage = (p) => (p.job ? (D.WAGE[p.job.role] || 1800) * ST.TUNE.wage.v : 0);
  ST.rolesOpen = (pl) => {
    // Which roles this employer still needs filled.
    const def = pl.biz.pub ? (pl.ppr ? D.PUB[pl.k].roles.concat(D.PUB.paper.roles) : D.PUB[pl.k].roles) : D.BIZ[pl.k].roles, T = ST.T, have = {};
    // A job title the years have not invented yet goes by the older word (I36): a barista was counter help before 1995.
    // Both words count as the same job, so the shop never hires past its size when the word changes.
    const y = ST.C ? ST.C.y : 2000, as = (r) => { for (const k in D.ROLEFROM) if (D.ROLEFROM[k][1] === r && def.indexOf(k) >= 0) return k; return r; };
    pl.biz.staff.forEach((id) => { const r = as(T.P[id].job.role); have[r] = (have[r] || 0) + 1; });
    const out = [];
    // Past the end of the list, extra jobs repeat the ordinary ones, never the one at the top: a station has one chief.
    for (let i = 0; i < pl.biz.cap; i++) { const r = i < def.length || def.length < 2 ? def[i % def.length] : def[1 + (i - 1) % (def.length - 1)]; if (have[r] > 0) have[r]--; else out.push(D.ROLEFROM[r] && y < D.ROLEFROM[r][0] ? D.ROLEFROM[r][1] : r); }
    return out;
  };

  // ---- founding the town
  // The simulation's version. Raise it whenever a change makes the same seed give a different town:
  // Rewind can then rebuild a town from its seed only if it was founded with the same version.
  ST.SIM = 27;
  // The simulation files after sim4.js. Each one marks itself loaded on its last line; a town is never founded or opened
  // without all of them, because a missing file would quietly give a different town. Each stage adds its own file here.
  ST.SIMFILES = ['sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'];
  // The browser engine keeps an object quick only up to about a thousand names. ST passed that with S17, and every ST.something
  // in the simulation turned into a slow look-up (founding took a fifth longer). So once the files are loaded the functions move
  // onto layers behind ST, five hundred to a layer: ST.anything reads and writes as before, and ST itself holds the rest.
  ST.fold = () => {
    const own = Object.keys(ST), L = []; let n = 0; for (let i = 0; i < own.length; i++) if (typeof ST[own[i]] === 'function') n++;
    if (n < 200) return;
    for (let i = 0, k = 0; i < own.length; i++) { const f = own[i], v = ST[f]; if (typeof v !== 'function') continue; if (k % 500 === 0) L.push({}); k++; L[L.length - 1][f] = v; delete ST[f]; }
    let top = Object.getPrototypeOf(ST); for (let i = 0; i < L.length; i++) { Object.setPrototypeOf(L[i], top); top = L[i]; }
    Object.setPrototypeOf(ST, top); Object.create(ST); // (being somebody's prototype makes the engine tidy ST up again)
  };
  ST.simCheck = () => { ST.fold(); for (let i = 0; i < ST.SIMFILES.length; i++) { const f = ST.SIMFILES[i]; if (!(ST.simLoaded && ST.simLoaded[f])) throw new Error('Town rules file missing: ' + f); } };
  // Every town knows the version it was founded in (T.sim), wherever it is founded (PLAN S1-0).
  ST.T = undefined; ST.C = undefined; ST.slotHit = undefined; // (ST too keeps one shape)
  ST.newTown = (seed, startDay, name) => {
    ST.simCheck();
    // startDay is the real calendar day (days since 1970) the town is first opened on.
    const OFF = 100000, y0 = new Date(startDay * DAYMS).getUTCFullYear() - 60;
    ST.T = { off: OFF };
    const T = ST.T = ST.shape('T', { v: 1, sim: ST.SIM, off: OFF, seed: seed, s: seed | 0, name: name || 'Harlow Creek', founded: y0, day: ST.dnum(y0, 3, 1), start: startDay + OFF, P: [], H: [], L: [], E: [], ei: {}, eid: 1, R: [], names: {},
      econ: { x: 1, rec: 0, until: 0 }, council: { mayor: -1, seats: [], issues: [], last: {} }, flags: {}, team: {}, stats: [], wx: { t: 50, k: 'clear', wet: 0 }, paper: 0, fair: {}, lastFlood: ST.dnum(y0, 3, 1) - 700, todo: [], hang: [], follow: [], need: {}, yr: ST.newYr(),
      // (what is filled in below and in X.init, in its order)
      surn: undefined, sn: undefined, millId: undefined, foundEv: undefined, live: undefined, vd: undefined, G: undefined, D: undefined, W: undefined, cases: undefined, lore: undefined, trad: undefined, roads: undefined, mapW: undefined, mapN: undefined, spent: undefined, leak: undefined, hv: undefined, cen: undefined, bud: undefined, N: undefined, fam: undefined, bank: undefined, BL: undefined, creekIll: undefined, sts: undefined, wxl: undefined, tg: undefined, hk: undefined, chars: undefined, ff: undefined, funRec: undefined, cls: undefined, cz: undefined, pv: undefined, search: undefined, tone: undefined, recs: undefined, cap: undefined, fy: undefined, gr: undefined, wy: undefined, wyH: undefined, seat: undefined, lost: undefined, rec: undefined, stone: undefined, pass: undefined, ed: undefined, spots: undefined, ph: undefined, tk: undefined, mc: undefined, A: undefined, ai: undefined, fa: undefined, fp: undefined, lan: undefined, tdog: undefined });
    ST.C = { day: T.day }; Object.assign(ST.C, ST.ymd(T.day));
    lots().forEach((l, i) => { T.L.push(ST.shape('L', { i: i, k: 'lot', n: '', x: l.x, y: l.y, w: l.w, h: l.h, st: l.st, z: l.z, own: -1, hh: [], was: [], b: 0, ab: 0, v: 0 })); });
    const byZ = (z) => T.L.filter((l) => l.z === z);
    const main = byZ('main').sort((a, b) => Math.abs(a.x - 380) - Math.abs(b.x - 380));
    const surn = D.L.slice(); for (let i = surn.length - 1; i > 0; i--) { const j = ri(i + 1), t = surn[i]; surn[i] = surn[j]; surn[j] = t; }
    T.surn = surn; T.sn = 0;
    // The first families: mostly young couples who came for the mill, one in four older, with children nearly grown, and
    // a few young men and women on their own (S8-D, Y5: with only couples under 40 and bachelors, nobody was left to
    // marry young in the early years, and thirty years on no wife was old enough to be a widow).
    const fams = [];
    for (let n = 0; n < 34; n++) {
      const ln = surn[T.sn++], solo = !ch(0.84), mid = !solo && n % 4 === 3, ha = solo ? 18 + ri(8) : mid ? 40 + ri(15) : 22 + ri(18), man = ST.mkPerson({ sex: solo && ch(0.4) ? 'f' : 'm', ln: ln, b: T.day - Math.round((ha + rnd()) * 365.25) });
      const mem = [man]; man.arr = T.day;
      if (!solo) {
        const wife = ST.mkPerson({ sex: 'f', ln: ln, b: T.day - Math.round((Math.max(19, ha - 5 + ri(7)) + rnd()) * 365.25) }); wife.bn = pick(D.L); wife.arr = T.day;
        man.sp = wife.id; wife.sp = man.id; man.ms = wife.ms = Math.min(T.day, Math.max(T.day - ri(Math.max(1, (ha - 20)) * 365), Math.max(man.b, wife.b) + 6580)); // (nobody came married at 17, S8-A)
        man.r[wife.id] = [55 + ri(30), 60, T.day, T.day, 0]; wife.r[man.id] = [55 + ri(30), 60, T.day, T.day, 0]; ST.rkDirty(man); ST.rkDirty(wife);
        mem.push(wife);
        const wa = (T.day - wife.b) / 365.25, nk = wa < 23 ? ri(2) : mid ? 1 + ri(4) : ri(4);
        // Each child at least ten months from the next (S1.2-C, the law b-twins: no two born a few months apart).
        const kas = [];
        for (let k = 0; k < nk; k++) {
          const ka = mid ? 3 + ri(Math.max(1, Math.min(18, Math.floor(wa - 22)))) + rnd() : ri(Math.max(1, Math.min(14, Math.floor(wa - 19)))) + rnd(); if (wa - ka < 18.1 || wa - ka > 50.9 || kas.some((x) => Math.abs(x - ka) < 0.85)) continue; kas.push(ka);
          const kid = ST.mkPerson({ sex: ch(0.5) ? 'm' : 'f', ln: ln, b: T.day - Math.round(ka * 365.25), pa: [wife.id, man.id] }); kid.arr = T.day;
          wife.kids.push(kid.id); man.kids.push(kid.id); mem.push(kid);
          if (kid.b - 300 < man.ms) man.ms = wife.ms = Math.max(kid.b - 300, Math.max(man.b, wife.b) + 6580); // (married before the oldest came)
        }
      }
      fams.push(mem);
    }
    // The town's old as well as its young (S7-D, Y4): about one family in four brought a mother or father, or both, and
    // a few older couples and widows were already living here when the mill came. A husband or wife who died before the
    // town's story is on record as dead away from here, on no event, so the widowed are widowed from the first day.
    const yrs = (n) => Math.round(n * 365.25);
    const lateSp = (q, kidB) => {
      const sx = q.sex === 'm' ? 'f' : 'm', a = (T.day - q.b) / 365.25 + (sx === 'm' ? 2 : -2) + ri(4);
      const x = ST.mkPerson({ sex: sx, ln: q.ln, b: Math.min(T.day - yrs(a + rnd()), kidB ? kidB - 6650 : T.day) }); // (18 or more when the child was born, S8-A)
      const lo = Math.max(kidB || 0, x.b + yrs(sx === 'm' ? 42 : 45)), d = Math.min(T.day - 60, lo + ri(Math.max(1, T.day - 60 - lo)));
      x.d = x.aw = Math.max(x.b + yrs(30), d); x.cz = 'away from here'; x.arr = x.b; ST.nameDrop(x);
      q.wid = x.id; x.wid0 = q.id; q.ms = x.ms = Math.max(q.b, x.b) + yrs(21 + ri(5));
      return x;
    };
    const elder = (kid, ln, mem) => {
      const a = Math.min(86, (T.day - kid.b) / 365.25 + 22 + ri(13)), sex = ch(0.6) ? 'f' : 'm';
      const q = ST.mkPerson({ sex: sex, ln: ln, b: T.day - yrs(a + rnd()) }); q.arr = T.day; mem.push(q);
      let o;
      if (ch(sex === 'm' ? 0.65 : 0.25)) { // (more widows than widowers, as in real life)
         o = ST.mkPerson({ sex: sex === 'm' ? 'f' : 'm', ln: ln, b: Math.min(q.b + yrs(sex === 'm' ? 1 + ri(5) : -1 - ri(5)), kid.b - 6650) }); o.arr = T.day; q.sp = o.id; o.sp = q.id; q.ms = o.ms = Math.max(q.b, o.b) + yrs(21 + ri(4)); q.r[o.id] = [50 + ri(30), 60, T.day, T.day, 0]; o.r[q.id] = [50 + ri(30), 60, T.day, T.day, 0]; ST.rkDirty(q); ST.rkDirty(o); mem.push(o); }
      else o = lateSp(q, kid.b);
      if (sex === 'f') q.bn = pick(D.L); else o.bn = pick(D.L);
      const mo = sex === 'f' ? q : o, fa = sex === 'f' ? o : q;
      kid.pa = [mo.id, fa.id]; mo.kids.push(kid.id); fa.kids.push(kid.id);
      kid.r[q.id] = [60 + ri(25), 60, T.day, T.day, 0]; q.r[kid.id] = [65 + ri(25), 60, T.day, T.day, 0]; ST.rkDirty(kid); ST.rkDirty(q);
    };
    fams.forEach((mem) => { if (!ch(0.26)) return; const man = mem[0], wife = mem[1] && mem[1].sex === 'f' && mem[1].sp === man.id ? mem[1] : null; if (wife && ch(0.45)) elder(wife, wife.bn, mem); else elder(man, man.ln, mem); });
    const olds = [];
    for (let n = 0; n < 5; n++) {
      const ln = surn[T.sn++], a = 58 + ri(23), sex = ch(0.4) ? 'm' : 'f', q = ST.mkPerson({ sex: sex, ln: ln, b: T.day - yrs(a + rnd()) }); q.arr = T.day;
      const mem = [q];
      if (ch(sex === 'm' ? 0.75 : 0.3)) { const o = ST.mkPerson({ sex: sex === 'm' ? 'f' : 'm', ln: ln, b: q.b + yrs(sex === 'm' ? 1 + ri(5) : -1 - ri(5)) }); o.arr = T.day; q.sp = o.id; o.sp = q.id; q.ms = o.ms = Math.max(q.b, o.b) + yrs(21 + ri(4)); q.r[o.id] = [50 + ri(30), 60, T.day, T.day, 0]; o.r[q.id] = [50 + ri(30), 60, T.day, T.day, 0]; ST.rkDirty(q); ST.rkDirty(o); mem.push(o); (sex === 'f' ? q : o).bn = pick(D.L); }
      else { const o = lateSp(q, 0); (sex === 'f' ? q : o).bn = pick(D.L); }
      olds.push(mem);
    }
    // A son one of the old families lost before there was a town (S10+S11 review): in most towns his is the first name on
    // the stone in Founders Park. On record like the late husbands and wives: gone away from here, on no event.
    const lostSon = !(y0 >= 1955 && y0 <= 1975) || !ch(0.6) ? null : (() => {
      const wars = ch(0.5) ? [[1951, 'Korea'], [1944, 'the Second World War']] : [[1944, 'the Second World War'], [1951, 'Korea']], da = 19 + ri(5), dd = ri(300);
      for (let i = 0; i < olds.length; i++) for (let j = 0; j < 2; j++) {
        const q = olds[i][0], o = P(q.sp >= 0 ? q.sp : q.wid); if (!o) continue; const mo = q.sex === 'f' ? q : o, fa = q.sex === 'f' ? o : q, d = ST.dnum(wars[j][0], 2, 1) + dd, b = d - yrs(da);
        if (b < Math.max(mo.b, fa.b) + yrs(19) || b > mo.b + yrs(42) || (fa.d && fa.d < d) || (mo.d && mo.d < d)) continue;
        const s = ST.mkPerson({ sex: 'm', ln: q.ln, b: b, pa: [mo.id, fa.id] }); s.d = s.aw = d; s.cz = 'the war'; s.arr = s.b; ST.nameDrop(s); mo.kids.push(s.id); fa.kids.push(s.id);
        if (q.ms > b - 300) { const m = Math.max(Math.max(mo.b, fa.b) + yrs(18.1), b - 300 - ri(400)); q.ms = o.ms = m; }
        return [s.id, wars[j][0], wars[j][1], 0];
      }
      return null;
    })();
    // Places everyone needs from day one.
    const civ = [['hall', 'Town Hall'], ['church', 'First Church'], ['clinic', 'The Clinic'], ['police', 'Police Station'], ['bank', 'Farmers Bank'], ['library', 'Library & Post Office']];
    civ.forEach((c, i) => { const l = ST.mkPlace(main[i], c[0], c[1]); ST.kset(l, 'biz').biz = ST.shape('B', { pub: 1, cap: D.PUB[c[0]].roles.length, staff: [], open: T.day }); });
    const sch = ST.mkPlace(byZ('school')[0], 'school', T.name + ' School'); ST.kset(sch, 'biz').biz = ST.shape('B', { pub: 1, cap: 4, staff: [], open: T.day, q: 55 });
    ST.mkPlace(byZ('park')[0], 'park', 'Founders Park'); ST.mkPlace(byZ('cemetery')[0], 'cemetery', 'Hillside Cemetery');
    const tr = ST.mkPlace(byZ('trailer')[0], 'trailer', 'Creekside Trailer Park'); ST.kset(tr, 'cap').cap = 14;
    const apt = ST.mkPlace(byZ('res').filter((l) => l.st === 'Maple St')[3], 'apts', 'Maple Court Apartments'); ST.kset(apt, 'cap').cap = 12;
    ST.graceLot(T); // Grace Baptist, on an empty lot (S9-A, R58)
    ST.paperOpen(main[6], T.day); // the Ledger office on Main St (S11-B, R80, sim12.js)
    // Homes for the first families, then jobs.
    const res = byZ('res').filter((l) => l.k === 'lot').concat(byZ('creek'));
    const hs = fams.map((mem, i) => { const h = ST.mkHH(mem); ST.mvSet('h', h, 3000 + ri(9000), 'start'); ST.buildHome(h, res.splice(ri(Math.min(res.length, 30)), 1)[0]); h.since = T.day; return h; });
    // The three farms were here long before the mill (S9-C, R52, I39): a family made for each, on its land for 20 to 40
    // years, its name on the mailbox (l.fam, l.fs, l.wy sim11.js).
    const farmers = byZ('farm').map(() => {
      const ln = surn[T.sn++], a = 32 + ri(20), man = ST.mkPerson({ sex: 'm', ln: ln, b: T.day - yrs(a + rnd()) }), wife = ST.mkPerson({ sex: 'f', ln: ln, b: T.day - yrs(Math.max(24, a - 5 + ri(6)) + rnd()) }), mem = [man, wife], fs = T.day - yrs(20 + ri(20) + rnd());
      wife.bn = pick(D.L); man.sp = wife.id; wife.sp = man.id; man.ms = wife.ms = Math.max(man.b, wife.b) + yrs(20 + ri(3));
      man.r[wife.id] = [55 + ri(30), 60, T.day, T.day, 0]; wife.r[man.id] = [55 + ri(30), 60, T.day, T.day, 0]; ST.rkDirty(man); ST.rkDirty(wife);
      const nk = 1 + ri(4); let d = man.ms + 330 + ri(500); for (let k = 0; k < nk && d < T.day - 30; k++, d += 480 + ri(900)) { if (T.day - d > yrs(17.9) || d > wife.b + yrs(50.9)) continue; // (never a mother past 50, here and above: found in S11-D, one town in twenty)
        const kid = ST.mkPerson({ sex: ch(0.5) ? 'm' : 'f', ln: ln, b: d, pa: [wife.id, man.id] }); wife.kids.push(kid.id); man.kids.push(kid.id); mem.push(kid); }
      mem.forEach((p) => { p.arr = Math.max(p.b, p === wife ? Math.max(fs, man.ms) : fs); });
      return { mem: mem, ln: ln, fs: fs };
    });
    olds.forEach((mem) => { const h = ST.mkHH(mem); ST.mvSet('h', h, 4000 + ri(12000), 'start'); ST.buildHome(h, res.splice(ri(Math.min(res.length, 30)), 1)[0]); h.since = T.day; hs.push(h); });
    const men = fams.map((m) => m[0]).filter((p) => p.sex === 'm').sort((a, b) => b.t[TR.amb] - a.t[TR.amb]);
    const mill = ST.openBiz(byZ('mill')[0], 'mill', men[0], 60000); T.millId = mill.i;
    ['diner', 'grocery', 'bar', 'hardware', 'garage'].forEach((type, i) => { ST.openBiz(main[7 + i], type, men[1 + i], 6000 + ri(6000)); });
    byZ('farm').forEach((l, i) => {
      const f = farmers[i], o = f.mem[0]; ST.openBiz(l, 'farm', o, 8000);
      const h = ST.mkHH(f.mem); ST.mvSet('h', h, 4000 + ri(9000), 'start'); ST.settle(h, l); h.own = 1; h.since = Math.max(f.fs, o.ms); hs.push(h);
      l.was = [o.ln]; l.b = f.fs; ST.kset(l, 'fam').fam = o.ln; ST.kset(l, 'fs').fs = f.fs; ST.kset(l, 'fh').fh = h.i; ST.kset(l, 'wy').wy = [[o.ln, f.fs, 0]];
    });
    // Public jobs go to the sharpest; the rest work the mill or keep house.
    T.P.forEach((p) => { if (!p.d && (T.day - p.b) / 365.25 >= 62) p.st = 'retired'; }); // (the old who came with the first families have worked their years)
    const grown = T.P.filter((p) => !p.d && (T.day - p.b) / 365.25 >= 18 && !p.job && p.st !== 'retired');
    grown.sort((a, b) => b.t[TR.wit] - a.t[TR.wit]);
    T.L.filter((l) => l.biz && l.biz.pub).forEach((l) => { ST.rolesOpen(l).forEach((role) => { const p = grown.find((x) => !x.job && (x.sex === 'm' || ch(0.5))); if (p) { ST.hire(p, l, role); if (D.COLLEGE[role]) p.edu = 2; } }); });
    grown.forEach((p) => {
      if (p.job) return;
      if (p.sex === 'f' && p.sp >= 0 && !ST.wantsWork(p, ST.year(T.day))) { p.st = 'home'; return; }
      const open = T.L.filter((l) => l.biz && !l.biz.pub && l.biz.staff.length < l.biz.cap);
      if (open.length) { const l = open[0].k === 'mill' && ch(0.3) && open.length > 1 ? pick(open) : open[0]; ST.hire(p, l, ST.rolesOpen(l)[0]); } else p.st = 'jobless';
    });
    T.P.forEach((p) => { if (p.d) return; const a = (T.day - p.b) / 365.25; if (a >= 18) { if (!p.edu) p.edu = 1; if (p.st === 'child') p.st = 'jobless'; } else p.st = a >= 5 ? 'student' : 'child'; p.nat = 0; });
    // Neighbors already know each other a little.
    // The nearest household next door with grown-ups in it (S1-A); with nobody next door, any family, as before.
    hs.forEach((h) => { const nb = ST.nbHH(h).map((i) => T.H[i]).filter((o) => ST.adults(o).length), o = nb.length ? nb[0] : pick(hs); if (o !== h) ST.adults(h).forEach((a) => ST.adults(o).forEach((b) => ST.bump(a, b, 10 + ri(20), 10))); });
    T.council.mayor = men[0].id; T.council.seats = men.slice(0, 5).map((p) => p.id);
    T.foundEv = ST.ev('founded', men.slice(0, 5).map((p) => p.id), { m: 5, p: mill.i, h: 9, x: { n: T.P.length } });
    T.live = T.P.filter(here).map((p) => p.id);
    if (ST.X) { ST.X.init(T); if (lostSon && T.stone) T.stone.push(lostSon); if (ST.X.census) T.cen.push(ST.X.census(T, y0, 1)); } // the founding count (S1.2-A, Y2)
    return T;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
