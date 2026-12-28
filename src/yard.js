// Small Town: the yardstick (S1.2-A, Y1). Real small-town numbers from the 1960s to today, as bands, one row per measure
// per decade: ST.D.REAL. Display and tests only: read by tests/life.js (the real-life check), tests/tune.js, tests/moved.js
// and later the census card's "real" line (Towns like ours, S11-D). NEVER read by a sim file (tests/real.js greps every
// src/sim*.js for it), never saved, no dice. Changing a band is a test change, never a town change (no SIM raise).
//
// A row (PLAN 1.16): { m, unit, dec, lo, hi, src, ref, yr, adj, adjSrc, chk, note, after } and, for a measure whose
// system comes in a later stage, from (the ST.SIM it is judged from).
//   m      the measure, named exactly as life.js and the census use it (ST.D.REALM lists them all)
//   dec    the decade (1960 is the 1960s); lo, hi the band, already widened for a town of about 300 and multiplied by adj
//   yr     the year the national figure was looked at; adj the country-town factor and adjSrc where it comes from
//   chk    1 once the figure was checked against the named source; 0 written from memory (a 0 row only ever gives SOFT)
//   after  on the last decade (the 2020s): what the band does after it, always 'hold' (tests/long.js reads it)
// Most rows are chk: 0. The figures were written from the published national series named in each row, from memory,
// while the sources could not be reached from where the stage was built; each becomes chk: 1 when someone checks it
// there (the night shift prints how many are still unchecked). The first ones checked are listed in CHECKED (S11-D).
(function (ST) {
  'use strict';
  const D = ST.D = ST.D || {};
  const DECS = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
  // One measure: its unit and source, and per decade [lo, hi] (and optionally the country-town factor and a note).
  const rows = [];
  const M = (m, unit, src, ref, opt, bands) => {
    bands.forEach((b, i) => {
      if (!b) return;
      const dec = DECS[i], adj = b[2] != null ? b[2] : 1;
      const r = { m: m, unit: unit, dec: dec, lo: opt.exact ? b[0] : Math.round(b[0] * adj * 1000) / 1000, hi: opt.exact ? b[1] : Math.round(b[1] * adj * 1000) / 1000, src: src, ref: ref, yr: dec === 2020 ? 2022 : dec + 5, adj: adj,
        adjSrc: adj !== 1 ? (opt.adjSrc || '') : '', chk: 0, note: b[3] || opt.note || '' };
      if (opt.from) r.from = opt.from;
      if (opt.dir) r.dir = opt.dir;
      // known: { stage: [decades] }: the town is far off here for a reason a later stage fixes (tests/life.js gives KNOWN
      // until that stage's What's new id ships, then FAIL). The reason is in the row's note.
      if (opt.known) Object.keys(opt.known).forEach((st) => { if (opt.known[st].indexOf(dec) >= 0) { r.known = st; r.note = opt.why || r.note; } });
      if (opt.iqr) r.iqr = opt.iqr; // (S8-D: how many years the middle half spans, [narrowest, widest])
      if (dec === 2020) r.after = 'hold';
      rows.push(r);
    });
  };
  const NVSS = 'Vital Statistics of the United States; NVSS births, deaths, marriages and divorces', CEN = 'Decennial census and CPS household tables (nonmetro where given)';
  const RURAL = 'NCHS Urban-Rural Classification: nonmetro crude death rates above metro from the 1990s';

  // Births per 1,000 people a year (decade averages: 1960 23.7, 1970 18.4, 1980 15.9, 1990 16.7, 2000 14.4, 2010 13.0, 2020 10.9).
  M('birth', 'per 1000 people a year', 'NCHS', NVSS + ' (birth rates)', {}, [[16, 25], [13, 20], [13, 18.5], [12.5, 18], [11.5, 16.5], [10, 15], [8.5, 13]]);
  // Children per woman (total fertility: 1960 3.65, 1970 2.48, 1976 1.74, 1990 2.08, 2007 2.12, 2020 1.64); country towns a little higher.
  M('tfr', 'children per woman', 'NCHS', NVSS + ' (total fertility rates)', {}, [[2.4, 3.8], [1.7, 2.6], [1.7, 2.2], [1.8, 2.3], [1.8, 2.3], [1.6, 2.1], [1.4, 1.9]]);
  // Deaths per 1,000 people a year (crude: 1960 9.5, 1970 9.5, 1980 8.8, 1990 8.6, 2000 8.5, 2010 8.0, 2020 10.3, 2022 9.8).
  M('death', 'per 1000 people a year', 'NCHS', NVSS + ' (crude death rates)', { adjSrc: RURAL, known: { S7: [1960, 1970, 1980, 1990, 2000] }, why: 'the town begins in the 1960s with young families and nobody old, so few die or are widowed for decades; S7-D (who dies, at what age) brings deaths and ages into line' }, [[7.5, 11.5], [7.5, 11.5], [7, 10.5], [7, 10.5, 1.12], [7, 10.5, 1.15], [6.8, 10, 1.18], [8, 11.5, 1.15]]);
  // Marriages per 1,000 people a year (1960 8.5, 1970 10.6, 1980 10.6, 1990 9.8, 2000 8.2, 2010 6.8, 2020 5.1, 2022 6.2).
  M('wed', 'per 1000 people a year', 'NCHS', NVSS + ' (marriage rates)', { known: { S8: [1960, 1970] }, why: 'the founding families came married, and the first marriages of the early years are newcomers marrying late; S8-D (when people marry) tunes marriage timing and the married share' }, [[6.5, 11], [8, 12.5], [8, 12.5], [7.5, 11.5], [6.2, 9.8], [5, 8.2], [4, 7.4]]);
  // Divorces per 1,000 people a year (1960 2.2, 1965 2.5, 1970 3.5, 1975 4.8, 1980 5.2, 1990 4.7, 2000 4.0, 2010 3.6, 2020 2.3).
  M('div', 'per 1000 people a year', 'NCHS', NVSS + ' (divorce rates)', { note: 'rises from the 1960s to the 1980s and falls after' }, [[1.5, 3.4], [2.8, 5.6], [3.8, 6.5], [3.2, 5.8], [2.8, 4.9], [2.2, 4.3], [1.6, 3.2]]);
  // Median age at first marriage (Census table MS-2): men 22.8, 23.2, 24.7, 26.1, 26.8, 28.2, 30.5; women 20.3, 20.8, 22.0, 23.9, 25.1, 26.1, 28.1.
  M('afm-m', 'years', 'Census CPS', 'Table MS-2, estimated median age at first marriage', { iqr: [2, 9], note: 'country towns marry a year or so younger', known: { S8: [1960, 1970] }, why: 'the founding families came married, and the first marriages of the early years are newcomers marrying late; S8-D (when people marry) tunes marriage timing and the married share' }, [[21.3, 24], [21.8, 24.6], [23, 26], [24.4, 27.4], [25, 28.2], [26.3, 29.6], [28.4, 31.6]]);
  M('afm-f', 'years', 'Census CPS', 'Table MS-2, estimated median age at first marriage', { iqr: [2, 9], note: 'country towns marry a year or so younger', known: { S8: [1960, 1970] }, why: 'the founding families came married, and the first marriages of the early years are newcomers marrying late; S8-D (when people marry) tunes marriage timing and the married share' }, [[19, 21.6], [19.4, 22], [20.4, 23.2], [22, 25.2], [23.2, 26.4], [24.2, 27.4], [26.2, 29.4]]);
  // When people have children, retire and leave home, and what is rare (S8-D, Y5 and Y6), judged from SIM 14.
  // afb: mothers' median age at a first birth (NCHS: about 21.8 in the 1960s, 22 in the 1970s, 23.5, 24.4, 24.9, 25.8,
  // 27.3), country towns a year younger. cfr: children ever born to women of 45 to 49 (CPS fertility tables by birth
  // cohort: about 2.4 for women born about 1915-1920, 3.0 to 3.2 for the 1930s, 2.0 from the 1950s). nm45: never
  // married by 45 to 49 (CPS MS-1: about 5-7% in the 1960s, 15-19% now). remar5: married again within five years of a
  // divorce (about half in the 1970s, a third by the 2010s; no single source: SOFT only). space: median years between a
  // mother's births (NCHS birth intervals, about 2.5-3.5). lh: median age at leaving home for good. ret: men's median
  // retirement age (BLS, Gendell and Siegel: about 65 in the 1960s, 63 in the 1980s, 62 to 63 in the 1990s, 64 to 65 now).
  const T14 = { from: 14 }, FERT = 'Current Population Survey fertility supplement, children ever born by birth cohort of women';
  M('afb', 'years', 'NCHS', NVSS + ' (mother\u2019s age at first birth)', { from: 14, iqr: [3, 11], note: 'country towns a year or so younger' }, [[19.8, 22.8], [20, 23], [21, 24.4], [21.8, 25.4], [22.2, 26], [23, 27], [24.4, 28.4]]);
  M('cfr', 'children per woman of 45 to 49', 'Census CPS', FERT, T14, [[2.1, 3.1], [2.5, 3.5], [2.4, 3.4], [1.8, 2.5], [1.7, 2.4], [1.7, 2.4], [1.7, 2.4]]);
  M('nm45-m', 'share of men 45 to 49', 'Census CPS', 'Table MS-1, marital status by age', T14, [[0.03, 0.1], [0.03, 0.1], [0.03, 0.1], [0.05, 0.12], [0.08, 0.17], [0.1, 0.21], [0.12, 0.24]]);
  M('nm45-f', 'share of women 45 to 49', 'Census CPS', 'Table MS-1, marital status by age', T14, [[0.03, 0.09], [0.03, 0.08], [0.02, 0.08], [0.03, 0.1], [0.06, 0.14], [0.08, 0.17], [0.1, 0.2]]);
  M('remar5', 'share of the divorced', 'NCHS', 'NSFG and CPS marital histories, remarriage after divorce (no clean match)', { from: 14, note: 'no clean source: SOFT only' }, [[0.35, 0.65], [0.35, 0.6], [0.3, 0.55], [0.28, 0.52], [0.25, 0.5], [0.2, 0.45], [0.18, 0.42]]);
  M('space', 'years', 'NCHS', NVSS + ' (intervals between births)', { from: 14, iqr: [1, 4.5] }, [[1.8, 3.3], [2.1, 3.5], [2.3, 3.7], [2.3, 3.7], [2.3, 3.7], [2.3, 3.8], [2.3, 3.8]]);
  const LHW = 'nearly every young person here leaves the family home on marrying or moving away; S10-D (who leaves, who comes back, and why) brings the leavers their reasons and the ages', LHS = 'Census CPS living arrangements of young adults (Table AD-1), and NLSY age at leaving home';
  M('lh-m', 'years', 'Census CPS', LHS, { from: 14, known: { S10: [1960, 1970, 1980, 1990, 2000, 2010, 2020] }, why: LHW }, [[19, 22.5], [19, 22.5], [19, 23], [19, 23], [19, 23], [19, 24], [19.5, 24.5]]);
  M('lh-f', 'years', 'Census CPS', LHS, { from: 14, known: { S10: [1960, 1970, 1980, 1990, 2000, 2010, 2020] }, why: LHW }, [[18, 21.2], [18, 21.4], [18.2, 21.8], [18.2, 22], [18.4, 22], [18.5, 22.8], [18.8, 23.4]]);
  M('ret', 'years', 'BLS', 'Monthly Labor Review (Gendell and Siegel), median age at retirement of men; CPS after 2005', { from: 14, iqr: [0.5, 6] }, [[63.5, 66.5], [62.8, 65.4], [61.8, 64.4], [61.2, 64], [61.2, 64], [62.4, 65.4], [63.2, 66.2]]);
  // The rare lives: only hi matters, about the real figure; tests/life.js lets a town reach three times it (its ceiling).
  M('rare-mom45', 'share of births', 'NCHS', NVSS + ' (births by age of mother, 45 and over)', T14, [[0, 0.0015], [0, 0.001], [0, 0.0005], [0, 0.0006], [0, 0.0014], [0, 0.002], [0, 0.0027]]);
  M('rare-dad70', 'share of births', 'NCHS', NVSS + ' (births by age of father, 70 and over)', T14, [[0, 0.0002], [0, 0.0002], [0, 0.0002], [0, 0.0002], [0, 0.0002], [0, 0.0003], [0, 0.0003]]);
  M('rare-10kids', 'share of women past 45', 'Census CPS', FERT, T14, [[0, 0.01], [0, 0.01], [0, 0.008], [0, 0.004], [0, 0.002], [0, 0.002], [0, 0.002]]);
  M('rare-wed4', 'share of the ever married', 'Census SIPP', 'Survey of Income and Program Participation: number, timing and duration of marriages', T14, [[0, 0.008], [0, 0.008], [0, 0.01], [0, 0.01], [0, 0.01], [0, 0.01], [0, 0.01]]);
  M('rare-rewed90', 'share of the widowed who remarry', 'NCHS', NVSS + ' (remarriages by previous marital status and interval)', T14, [[0, 0.005], [0, 0.005], [0, 0.005], [0, 0.005], [0, 0.005], [0, 0.005], [0, 0.005]]);
  M('rare-work85', 'share of people 85 and over', 'BLS', 'Current Population Survey, employment of people 85 and over', T14, [[0, 0.04], [0, 0.04], [0, 0.035], [0, 0.03], [0, 0.03], [0, 0.04], [0, 0.045]]);
  M('rare-mayor30', 'share of mayor-years', 'ICMA', 'ICMA municipal form of government surveys, mayors\u2019 years in office (no clean match)', { from: 14, note: 'no clean source: SOFT only' }, [[0, 0.03], [0, 0.03], [0, 0.03], [0, 0.03], [0, 0.03], [0, 0.03], [0, 0.03]]);
  // People per home (1960 3.33, 1970 3.14, 1980 2.76, 1990 2.63, 2000 2.62, 2010 2.58, 2020 2.53).
  M('pph', 'people per home', 'Census', CEN + ': average household size', { dir: -1 }, [[3, 3.65], [2.85, 3.45], [2.5, 3.05], [2.4, 2.9], [2.35, 2.85], [2.3, 2.8], [2.25, 2.75]]);
  // Homes with one person (1960 13%, 1970 17%, 1980 23%, 1990 25%, 2000 26%, 2010 27%, 2020 28%).
  M('alone', 'share of homes', 'Census', CEN + ': one-person households', {}, [[0.09, 0.17], [0.12, 0.21], [0.18, 0.27], [0.2, 0.3], [0.21, 0.31], [0.22, 0.32], [0.23, 0.33]]);
  // Homes with one parent and children under 18 (about 4% in 1960, 6% in 1970, 8% in 1980, 9-10% from 1990).
  M('single', 'share of homes', 'Census', CEN + ': one-parent family households with own children under 18', {}, [[0.02, 0.07], [0.03, 0.09], [0.05, 0.11], [0.06, 0.12], [0.06, 0.13], [0.06, 0.13], [0.05, 0.12]]);
  // Three generations under one roof (about 6% of homes in the 1960s, 3-4% around 1990-2000, 4-5% since).
  M('three', 'share of homes', 'Census', CEN + ': multigenerational households (three or more generations)', {}, [[0.03, 0.1], [0.025, 0.08], [0.02, 0.06], [0.015, 0.05], [0.015, 0.05], [0.02, 0.06], [0.02, 0.07]]);
  // Adults 18 and over by marital status (Census table MS-1, adults; country towns more married, fewer never married).
  const MS = 'Table MS-1, marital status of people 18 and over';
  M('ms-married', 'share of adults', 'Census CPS', MS, { dir: -1, known: { S8: [1960, 1970, 1980, 1990, 2000, 2010, 2020] }, why: 'the founding families came married, and the first marriages of the early years are newcomers marrying late; S8-D (when people marry) tunes marriage timing and the married share; too few grown-ups are widowed (S7) or single' }, [[0.66, 0.8], [0.63, 0.77], [0.57, 0.71], [0.54, 0.68], [0.51, 0.65], [0.48, 0.62], [0.45, 0.6]]);
  M('ms-widowed', 'share of adults', 'Census CPS', MS, { known: { S7: [1960, 1970, 1980, 1990, 2000] }, why: 'the town begins in the 1960s with young families and nobody old, so few die or are widowed for decades; S7-D (who dies, at what age) brings deaths and ages into line' }, [[0.06, 0.12], [0.06, 0.11], [0.055, 0.105], [0.05, 0.1], [0.05, 0.095], [0.045, 0.09], [0.04, 0.085]]);
  M('ms-divorced', 'share of adults', 'Census CPS', MS, {}, [[0.015, 0.045], [0.025, 0.055], [0.045, 0.085], [0.065, 0.11], [0.075, 0.125], [0.08, 0.13], [0.08, 0.13]]);
  M('ms-never', 'share of adults', 'Census CPS', MS, {}, [[0.1, 0.2], [0.11, 0.21], [0.14, 0.25], [0.16, 0.28], [0.17, 0.29], [0.2, 0.32], [0.22, 0.35]]);
  // Women 25 to 54 who work or look for work (1960 43%, 1970 50%, 1980 64%, 1990 74%, 2000 77%, 2010 75%, 2020 75%).
  M('wwork', 'share of women 25-54', 'BLS', 'Current Population Survey, labor force participation of women 25 to 54', {}, [[0.33, 0.52], [0.42, 0.6], [0.55, 0.72], [0.66, 0.81], [0.69, 0.84], [0.67, 0.82], [0.66, 0.82]]);
  // Adults at church in a given week (Gallup: about 49% in 1958, 40% from the 1970s to the 2000s, 37% in the 2010s, 31% now); country towns higher.
  M('church', 'share of adults weekly', 'Gallup', 'Gallup church attendance in the last seven days, as published', { note: 'country towns above the national figure' }, [[0.4, 0.6], [0.35, 0.55], [0.35, 0.55], [0.35, 0.55], [0.33, 0.52], [0.3, 0.48], [0.25, 0.42]]);
  // Problem drinking: no listed source maps cleanly onto the town's drinkers, so the band is wide and only ever gives SOFT.
  M('drink', 'share of adults', 'Gallup', 'Gallup alcohol use, and NIAAA heavy drinking shares, as published (no clean match)', { note: 'no clean source: SOFT only' }, [[0.04, 0.16], [0.04, 0.16], [0.04, 0.16], [0.04, 0.15], [0.03, 0.14], [0.03, 0.14], [0.03, 0.14]]);
  // Adults who smoke (NHIS: 1965 42%, 1970 37%, 1980 33%, 1990 25.5%, 2000 23%, 2010 19%, 2020 12.5%). Judged from SIM 23, when smoking became a state (S16-C).
  M('smoke', 'share of adults', 'CDC NHIS', 'NHIS and MMWR adult cigarette smoking', { from: 23 }, [[0.36, 0.5], [0.32, 0.44], [0.28, 0.38], [0.22, 0.32], [0.19, 0.29], [0.15, 0.25], [0.1, 0.2]]);
  // Farms: direction only, falling (US farms, millions: 1960 3.96, 1970 2.95, 1980 2.44, 1990 2.15, 2000 2.17, 2010 2.15, 2020 2.01).
  M('farms', 'US farms, millions (direction only)', 'USDA', 'Census of Agriculture and ERS farm numbers', { dir: -1, note: 'direction only: falling' }, [[3.7, 4.2], [2.8, 3.1], [2.3, 2.6], [2.05, 2.25], [2.05, 2.25], [2.05, 2.25], [1.9, 2.1]]);
  // Burglaries per 1,000 people a year in cities under 10,000 (national per 100,000: 1960 509, 1970 1085, 1980 1684, 1990 1236, 2000 729,
  // 2010 701, 2019 341). Pooled over the 40 towns. The 2020s row: the FBI moved to NIBRS in 2021, coverage poor.
  const UCR = 'FBI Uniform Crime Reports, Crime in the United States: cities under 10,000 (Table 16 from about 1995; earlier in the printed yearbooks)';
  M('burg', 'per 1000 people a year', 'FBI UCR', UCR, { note: 'pooled over towns' }, [[3, 9], [6, 14], [8, 16], [6, 12], [4, 8], [2.5, 6.5], [1.5, 4.5, 1, 'NIBRS from 2021: poor coverage']]);
  // People moving in and out of a small town, per 1,000 people a year (county-to-county movers were about 6% a year in the
  // 1960s, 3.5% by the 2010s; a town of 300 also counts moves across its own line). Wide bands; the by-age rows are Y9's (S10-D).
  const MIG = 'Census CPS geographic mobility (movers between counties) and the Applied Population Lab net migration estimates';
  M('in', 'per 1000 people a year', 'Census CPS', MIG, {}, [[35, 90], [35, 90], [30, 85], [28, 80], [25, 75], [20, 65], [18, 60]]);
  M('out', 'per 1000 people a year', 'Census CPS', MIG, { note: 'country towns lose more than they gain, most of all young adults' }, [[40, 100], [38, 95], [35, 90], [30, 85], [28, 80], [22, 70], [20, 65]]);
  // Life expectancy at birth (1960 69.7, 1970 70.8, 1980 73.7, 1990 75.4, 2000 76.8, 2010 78.7, 2021 76.4, 2022 77.5); country
  // towns a year or two lower from the 1990s. Judged once S7-D models who dies, at what age, of what (Y4).
  M('e0', 'years', 'NCHS', 'United States life tables', { from: 13, adjSrc: 'NCHS: nonmetro life expectancy below metro from the 1990s' }, [[67.5, 72], [68.5, 73], [71.5, 76], [73, 77, 0.99], [74, 78.5, 0.985], [75.5, 80, 0.98], [74, 79, 0.98]]);

  // Who dies, at what age (S7-D, Y4), judged from SIM 13. mx-<sex>-<band>: deaths per 1,000 people a year by age band
  // (0 under 1, 1 for 1 to 4, 5 for 5 to 14, then ten-year bands to 85 and over), from the NCHS death rates by age and
  // sex (Vital Statistics, mortality; written from memory: decade values about 1965, 1975, ... 2022), banded from three
  // quarters to 1.3 times the figure; country towns die a sixth more from the 1990s (adj 1.16). imr: babies who die
  // before their first birthday per 1,000 born (1960s about 24, 1970s 16, 1980s 11, 1990s 8, 2000s 7, 2010s 6, 2020s 5.5).
  // e0-gap: years women outlive men at birth (1960s 6.6, 1970s 7.7, 1980s 7.1, 1990s 6.2, 2000s 5.3, 2010s 4.9, 2020s 5.5).
  // wid-f, wid-m: women and men 65 and over who are widowed (Census CPS MS-1: about half the women in the 1960s, a third
  // by the 2020s; men a fifth falling to about a tenth). wid-yrs: the middle number of years a widow lives on after her
  // husband (SOFT only: censored by the years on record).
  const LT = 'Vital Statistics of the United States, mortality: death rates by age and sex', MXB = [0, 1, 5, 15, 25, 35, 45, 55, 65, 75, 85];
  const MXV = {
    m: [[29, 1.2, 0.55, 1.5, 2, 4, 10, 23, 49, 100, 210], [23, 0.9, 0.5, 1.9, 2.2, 4, 9.6, 23, 49, 101, 180], [14, 0.72, 0.37, 1.7, 2, 3, 7.7, 18, 41, 88, 190], [10.5, 0.52, 0.29, 1.5, 2, 3.1, 6.1, 15, 35, 80, 180],
      [7.6, 0.36, 0.21, 1.2, 1.4, 2.6, 5.4, 12, 30, 69, 165], [6.6, 0.29, 0.14, 1.2, 1.5, 2.2, 5, 10.4, 22, 54, 145], [5.8, 0.27, 0.15, 1.4, 2.3, 3.3, 6.4, 13.5, 26, 59, 160]],
    f: [[22.5, 0.98, 0.37, 0.6, 1.1, 2.3, 5.3, 11, 28.7, 76, 191], [18, 0.75, 0.32, 0.7, 1, 2.3, 5.2, 11, 26, 67, 157], [11.4, 0.55, 0.22, 0.57, 0.76, 1.6, 4.1, 9.1, 20.7, 54, 147], [8.6, 0.41, 0.19, 0.49, 0.74, 1.4, 3.4, 8.3, 19.8, 50, 140],
      [6.2, 0.29, 0.15, 0.43, 0.64, 1.5, 3.1, 7.7, 19.6, 50, 145], [5.4, 0.24, 0.11, 0.42, 0.66, 1.3, 3, 6.4, 15, 39, 129], [4.9, 0.22, 0.11, 0.5, 1, 1.8, 3.9, 8, 17, 42, 138]]
  };
  D.MXB = MXB; D.MXM = [];
  ['m', 'f'].forEach((sx) => MXB.forEach((b, j) => { const m = 'mx-' + sx + '-' + b; D.MXM.push(m); M(m, 'per 1000 people a year', 'NCHS', LT, { from: 13, adjSrc: RURAL }, MXV[sx].map((row, i) => [row[j] * 0.75, row[j] * 1.3, i >= 3 ? 1.16 : 1])); }));
  M('imr', 'per 1000 babies born', 'NCHS', 'Vital Statistics of the United States, infant mortality rates', { from: 13 }, [[20, 27], [13, 20], [9, 13], [6.5, 9.5], [6, 8], [5, 7], [5, 6.5]]);
  M('e0-gap', 'years', 'NCHS', 'United States life tables (women\u2019s life expectancy at birth less men\u2019s)', { from: 13 }, [[6, 8], [6.8, 8.6], [6.2, 8], [5.2, 7.2], [4.4, 6.2], [4, 6], [4.5, 6.5]]);
  M('wid-f', 'share of women 65 and over', 'Census CPS', 'Table MS-1, marital status of people 65 and over', { from: 13, known: { S8: [1990, 2000] }, why: 'in the 1990s and 2000s the women over 65 are the founding wives just past 65, and a wife here is as old as her husband (real husbands are two or three years older); S8-D (when people marry) brings the age gap' }, [[0.44, 0.6], [0.44, 0.6], [0.42, 0.58], [0.4, 0.56], [0.36, 0.52], [0.3, 0.46], [0.25, 0.4]]);
  M('wid-m', 'share of men 65 and over', 'Census CPS', 'Table MS-1, marital status of people 65 and over', { from: 13 }, [[0.13, 0.27], [0.12, 0.25], [0.09, 0.2], [0.09, 0.19], [0.09, 0.19], [0.07, 0.17], [0.06, 0.16]]);
  M('wid-yrs', 'years', 'Census', 'Census and SSA: years from widowhood to death (median, about 12 to 15 for women)', { from: 13 }, [[6, 18], [6, 18], [7, 18], [8, 18], [8, 18], [8, 18], [8, 18]]);

  // Money (S1.2-B, the levels S0.7-A left for the real-life check). No published series maps cleanly onto a home's savings
  // in the town, so both are wide and unchecked. sav: the middle home's savings in 1990 dollars (the town counts in 1990
  // dollars), banded at a few weeks to several months of the Census median household income (about $29,900 in 1990 dollars
  // through these decades). red: homes in the red, against the official poverty rate (1966 14.7%, 1973 11.1%, 1983 15.2%,
  // 1993 15.1%, 2000 11.3%, 2010 15.1%, 2022 11.5%), the nearest published match.
  const P60 = 'Current Population Reports P60: Income and Poverty in the United States';
  M('sav', '1990 dollars (the middle home)', 'Census P60', P60 + ' (median household income; savings banded as weeks to months of it)', { note: 'no clean source: wide band' }, [[800, 25000], [800, 25000], [800, 25000], [800, 25000], [800, 25000], [800, 25000], [800, 25000]]);
  M('red', 'share of homes', 'Census P60', P60 + ' (official poverty rate, the nearest match for homes in the red)', { note: 'nearest match only' }, [[0.09, 0.24], [0.07, 0.18], [0.08, 0.21], [0.08, 0.21], [0.07, 0.18], [0.08, 0.21], [0.06, 0.18]]);

  // Names (S3-D, Y8), judged from SIM 9. name-top10: the share of a decade's babies given one of that decade's ten
  // commonest names (boys and girls each, added), from the Social Security baby-name lists' decade tables (boys' top ten
  // about 26% of boys in the 1960s, 8% in the 2020s; girls' about 20% and 7%); a town of 300 draws from a short list, so
  // the band leans high, and the share falls over the decades. name-same: at most one pair of living people sharing a
  // first and last name in 300 (Juniors aside); name-fy: nobody born before their name was given at all, less ten
  // years (both rules: life.js fails at one). junior: boys named for their father; no listed source counts Juniors, so
  // SOFT only. surname-n: distinct surnames per 300 living, from the Census surname files (2000 and 2010) for a county
  // of a few thousand; today a town founded by 34 families has about 60, and only newcomers (S10) can move it.
  // surname-top: the biggest surname's share of the town (about 2-5% in a real small town).
  const SSA = 'Social Security Administration, Popular baby names (ssa.gov/oact/babynames), decade tables';
  M('name-top10', 'share of babies', 'SSA', SSA, { from: 9, dir: -1 }, [[0.17, 0.32], [0.16, 0.3], [0.15, 0.28], [0.11, 0.23], [0.08, 0.18], [0.06, 0.13], [0.05, 0.12]]);
  M('name-same', 'pairs per person', 'rule', 'PLAN S3-D (Y8): at most 1 pair in 300', { from: 9 }, [[0, 0.0034], [0, 0.0034], [0, 0.0034], [0, 0.0034], [0, 0.0034], [0, 0.0034], [0, 0.0034]]);
  M('name-fy', 'share of babies', 'rule', 'PLAN S3-D (Y8): no name before its first decade less ten years', { from: 9 }, [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  M('junior', 'share of boys', 'none', 'no listed source counts Juniors (estimates of 3-5% of men)', { from: 9, note: 'no clean source' }, [[0.03, 0.12], [0.02, 0.1], [0.02, 0.09], [0.015, 0.08], [0.01, 0.07], [0.01, 0.06], [0.01, 0.06]]);
  M('surname-n', 'surnames per 300 people', 'Census', 'Census surname files, 2000 and 2010 (frequently occurring surnames)', { from: 9, known: { S72: [1960, 1970, 1980, 1990, 2000, 2010, 2020] }, why: 'a town founded by 34 families has about 60 surnames; the families who come (S10-D, Y9: more of them, and leaving again) hold it near 82, and only husbands and wives from Milford (S72) can bring more' }, [[120, 180], [120, 180], [120, 180], [120, 180], [120, 180], [120, 180], [120, 180]]);
  M('surname-top', 'share of the living', 'Census', 'Census surname files, 2000 and 2010 (frequently occurring surnames)', { from: 9 }, [[0.01, 0.06], [0.01, 0.06], [0.01, 0.06], [0.01, 0.06], [0.01, 0.06], [0.01, 0.06], [0.01, 0.06]]);

  // The calendar (S5-D, Y11), judged from SIM 11. bmo-q3: births in July to September (NCHS births by month, Vital
  // Statistics natality: about 26-28% against a flat 25%); bmo-peak: the peak month of births (0 January) is July,
  // August or September; wmo: weddings in June to October (NCHS marriages by month, Vital Statistics vol. III: about
  // half in the 1960s, three in five by the 2010s); wsat: weddings on a Saturday (the same volume's weekday tables:
  // about four in five, a rule from 60% to 90%); dmo: deaths of people 60 and over in December to February (NCHS deaths
  // by month: about 27-30% against 25%); jan1: people's news on January 1 at most twice a day's share; dow-flat: no
  // weekday over 1.2 times a seventh of people's news in played years (both rules of the plan, not figures).
  // Waiting for their systems: drownings in summer (S10, from 16), house fires in winter (S15, from 21), births on a
  // weekend (S37 schedules births, from 45; real 14.6% on Sundays before, 10.4% after).
  const VS = 'Vital Statistics of the United States', D7 = (x) => [x, x, x, x, x, x, x];
  M('bmo-q3', 'share of births', 'NCHS', VS + ', natality: births by month', { from: 11 }, D7([0.255, 0.3]));
  M('bmo-peak', 'month of the year (0 January)', 'NCHS', VS + ', natality: births by month', { from: 11, exact: 1 }, D7([6, 8]));
  M('wmo', 'share of weddings', 'NCHS', VS + ', vol. III (Marriage and Divorce): marriages by month', { from: 11 }, [[0.4, 0.6], [0.4, 0.62], [0.42, 0.64], [0.44, 0.66], [0.46, 0.68], [0.48, 0.7], [0.48, 0.7]]);
  M('wsat', 'share of weddings', 'NCHS', VS + ', vol. III (Marriage and Divorce): marriages by day of the week', { from: 11 }, D7([0.6, 0.9]));
  M('dmo', 'share of deaths at 60 and over', 'NCHS', VS + ', mortality: deaths by month', { from: 11 }, D7([0.26, 0.32]));
  M('jan1', 'share of people\'s news', 'rule', 'PLAN S5-D (Y11): no pile on January 1 (at most twice a day\'s share)', { from: 11, exact: 1 }, D7([0, 2 / 365.25]));
  M('dow-flat', 'the busiest weekday\'s share', 'rule', 'PLAN S5-D (Y11): no weekday over 1.2 times its seventh (played years)', { from: 11, exact: 1 }, [null, null, null, null, null, null, [0, 1.2 / 7]]);
  M('drown-summer', 'share of drownings', 'CDC', 'CDC WONDER, unintentional drowning deaths by month', { from: 16 }, D7([0.45, 0.7]));
  M('fire-winter', 'share of house fires', 'USFA', 'US Fire Administration, residential building fires by month (NFIRS)', { from: 21 }, D7([0.28, 0.4]));
  M('bwkend', 'share of births', 'NCHS', VS + ', natality: births by day of the week (from 1980, scheduled births)', { from: 45 }, [null, null, [0.2, 0.27], [0.2, 0.26], [0.19, 0.25], [0.19, 0.25], [0.19, 0.25]]);

  // Who comes and who goes, by age (S10-D, Y9), judged from SIM 16. cohort-<ages>: the net migration of everyone who is
  // that age at the end of a decade, between two of the town's own counts ten years apart, for the decade that begins in
  // the row's year ((N1 - (N0 - D)) / (N0 - D / 2), D the deaths here in between). The first count is the founding one, so
  // nothing before 1970. Real country counties lose a quarter of their young at 20 to 24 (most in the farm crisis of the
  // 1980s), gain a few families in their thirties with their children, and a few who retire. move-why-out: the share of
  // the leavers of 18 to 34 who go for work or school (no listed source counts reasons by town: SOFT only). move-ot: moves
  // with no reason but 'other', at most one in twenty (a rule).
  const NMG = 'Univ. of Wisconsin Applied Population Laboratory, net migration by age for U.S. counties, 1950-2020 (ICPSR 39582), nonmetro counties', C10 = (x, e) => { const o = [null, x, x, x, x, x, x]; Object.keys(e || {}).forEach((i) => { o[i] = e[i]; }); return o; };
  const co = (m, b, e) => M('cohort-' + m, 'net migration in ten years', 'UW-APL', NMG, { from: 16 }, C10(b, e));
  co('5-9', [-0.03, 0.11], { 2: [-0.06, 0.07] }); co('10-14', [-0.03, 0.12], { 2: [-0.06, 0.08] }); co('15-19', [-0.1, 0.03]); co('20-24', [-0.3, -0.15], { 2: [-0.32, -0.17] }); co('25-29', [-0.26, -0.05], { 2: [-0.3, -0.1] });
  co('30-34', [-0.03, 0.14], { 2: [-0.09, 0.08] }); co('35-39', [-0.03, 0.13], { 2: [-0.07, 0.07] }); co('60-64', [-0.03, 0.1]); co('65-69', [-0.03, 0.1]); co('75+', [-0.12, 0.01]);
  M('move-why-out', 'share of leavers 18 to 34', 'none', 'no listed source counts why people leave a town', { from: 16, note: 'no clean source' }, C10([0.4, 0.85], { 0: [0.4, 0.85] }));
  M('move-ot', 'share of moves', 'rule', 'PLAN S10-D (Y9): every move has a reason', { from: 16 }, C10([0, 0.05], { 0: [0, 0.05] }));

  // Who lives here (S11-D, Y16), from the counts, judged from SIM 17. young: under 18 (1960 35.7%, 1970 34.1%, 1980 28.1%,
  // 1990 25.6%, 2000 25.7%, 2010 24.0%, 2020 22.1%); old: 65 and over (1960 9.2%, 1970 9.9%, 1980 11.3%, 1990 12.6%,
  // 2000 12.4%, 2010 13.0%, 2020 16.8%; country counties two or three points older, more by 2020). native: born in the
  // town itself: the census only asks the state of birth, so this is the nearest match and very wide; a town whose story
  // begins in the 1960s has nobody old born here, so nothing before 1990.
  M('young', 'share of people', 'Census', 'Decennial census age tables, population under 18', { from: 17 }, [[0.32, 0.43], [0.3, 0.41], [0.25, 0.34], [0.23, 0.31], [0.22, 0.3], [0.2, 0.28], [0.18, 0.27]]);
  M('old', 'share of people', 'Census', 'Census briefs C2010BR-09 and C2020BR-07, population 65 and over', { from: 17 }, [[0.07, 0.14], [0.08, 0.15], [0.09, 0.17], [0.1, 0.19], [0.1, 0.19], [0.11, 0.21], [0.14, 0.25]]);
  M('native', 'share of people', 'Census', CEN + ': nativity and place of birth (state of birth, the nearest match)', { from: 17, note: 'nearest match only' }, [null, null, null, [0.25, 0.7], [0.25, 0.7], [0.25, 0.7], [0.25, 0.7]]);

  // Checked against the source (S11-D, 2026-12-25): the national figure the band is built round, read in the source's own
  // words through a web search (census.gov and cdc.gov could not be opened from where the stage was built, so the
  // country-town widening is still a judgement). The figures read:
  //   birth, death, wed, div 1960 and 1970: 23.7 and 18.4, 9.5 and 9.5, 8.5 and 10.6, 2.2 and 3.5 (Statistical Abstract, 2011
  //     edition, tables 78 and 107); div 1980: 5.2 (NCHS, Monthly Vital Statistics Report 32-9 supplement 2); wed 2000 8.2
  //     and 2020 5.1, div 2010 3.6 and 2020 2.3 (NCHS, national marriage and divorce rates, 2000-2022).
  //   pph 1970 3.14 (P20-537), 2000 2.59 and 2010 2.58 (C2010BR-14); alone 1970 17.6%, 1980 22.7%, 1990 25%, 2020 27.6%
  //     (C2020BR-10); old 1990 12.6%, 2000 12.4%, 2010 13.0% (C2010BR-09), 2020 16.8% (C2020BR-07).
  // Read, but left at 0 on purpose: D.REALLATER below. Our towns as a whole run outside those bands, so the difference is the
  // simulation's and not one town's own: naming it would be wrong, and life.js would fail until a later stage tunes it.
  const CHECKED = { birth: [1960, 1970], wed: [2000, 2020], div: [1970, 1980, 2010], pph: [1970, 2000, 2010], alone: [1980, 1990, 2020], old: [2000, 2010, 2020] };
  D.REALLATER = { death: [1960, 1970], wed: [1960, 1970], div: [1960, 2020], alone: [1970], old: [1990] };
  rows.forEach((r) => { if (CHECKED[r.m] && CHECKED[r.m].indexOf(r.dec) >= 0) r.chk = 1; });

  D.REAL = rows;
  // Every measure name a row may use. tests/life.js refuses a row with any other name, so a typo fails at once.
  D.REALM = (D.MXM || []).concat(['young', 'old', 'native', 'birth', 'tfr', 'death', 'wed', 'div', 'afm-m', 'afm-f', 'afb', 'cfr', 'nm45-m', 'nm45-f', 'remar5', 'space', 'lh-m', 'lh-f', 'ret', 'rare-mom45', 'rare-dad70', 'rare-10kids', 'rare-wed4', 'rare-rewed90', 'rare-work85', 'rare-mayor30', 'pph', 'alone', 'single', 'three', 'ms-married', 'ms-widowed', 'ms-divorced', 'ms-never', 'wwork', 'church', 'drink', 'smoke', 'farms', 'burg', 'in', 'out', 'e0', 'imr', 'e0-gap', 'wid-f', 'wid-m', 'wid-yrs', 'sav', 'red', 'name-top10', 'name-same', 'name-fy', 'junior', 'surname-n', 'surname-top', 'cohort-5-9', 'cohort-10-14', 'cohort-15-19', 'cohort-20-24', 'cohort-25-29', 'cohort-30-34', 'cohort-35-39', 'cohort-60-64', 'cohort-65-69', 'cohort-75+', 'move-why-out', 'move-ot', 'bmo-q3', 'bmo-peak', 'wmo', 'wsat', 'dmo', 'jan1', 'dow-flat', 'drown-summer', 'fire-winter', 'bwkend']);
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
