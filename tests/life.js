// The real-life check (S1.2-B, Y3) and the seam check (Y12). Towns are held up to real small-town numbers from the 1960s
// to today (src/yard.js, ST.D.REAL): births, deaths, weddings, divorces, homes, marriages, work, church, moves, money.
//   node tests/life.js              the full run: 40 towns (seeds 1-40), each founded with its past and played 10 years
//   node tests/life.js --quick      seeds 3, 7 and 11 (about a minute; a warning in CI)
//   node tests/life.js --seam       only the seam check (the last 10 years of the past against the first 10 played)
//   node tests/life.js --prev [f]   also print every number that moved more than 10% since tests/life-last.json (or f)
//   node tests/life.js --write      rewrite tests/life-last.json (each SIM stage, on purpose, with many.js --update)
//   node tests/life.js --self       its own self-test (made-up numbers; under a second; run by check.js)
//   --sim n       judge as if ST.SIM were n (rows wait for their stage's SIM: a row from 6 is SKIP while ST.SIM is 5)
//   --seeds 1,2   --years n   --jobs n (towns are played in that many node processes; default: the machine's cores, at most 8)
//   --all         print every row, not only the ones outside their band
// Verdicts (PLAN 1.8, Y round): OK inside the band; SOFT outside it but within chance (p = 0.01: Poisson for counts,
// binomial for shares, a sign test for medians), or by less than a quarter of the band's width, or the figure is unchecked
// (chk: 0 in yard.js) and outside by less than the band's whole width, or the group is small; FAIL otherwise (a wrong
// direction always fails); SKIP while the row's stage (from) is above ST.SIM; KNOWN when
// a later stage is meant to fix it (known: 'S7'), until that stage's What's new id is in src/news.js. Exit 1 on any FAIL.
// A full run with three or fewer rows out, and nothing else wrong, asks those again over 80 towns (seeds 41 to 80 as
// well) before it fails, and says so (SECOND ROUND). A jump at the seam, a first-week burst or a wrong direction is never
// asked again; one that shows over the 80 fails the run too.
//   --plant id=x  a fault on purpose: that row's band x times as high (birth-1990=1.5), to see the run fail over 80 towns
// Everything is pooled over the towns. Births, deaths, weddings and divorces come from the town's own yearly numbers
// (T.stats, kept for every year); moves from everyone's dates (arr, aw); homes and marriages from the census (T.cen); the
// rest is counted as each event is made, by this file's own hooks, which only count and never write (the past keeps fewer
// small events on purpose, ST.coarse, so kept events would read the past too low). Nothing here rolls the town's dice.
// A run writes tests/life-runs/<date>.json (gitignored).
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '../src');
const ARGS = process.argv.slice(2), has = (a) => ARGS.indexOf(a) >= 0, arg = (a, d) => { const i = ARGS.indexOf(a); return i >= 0 && ARGS[i + 1] != null && ARGS[i + 1][0] !== '-' ? ARGS[i + 1] : d; };
const MAIN = require.main === module;
if (MAIN || !global.ST || !global.ST.newTown) {
  const SIMS = ['sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'].filter((f) => fs.existsSync(path.join(SRC, f + '.js')));
  ['data', 'yard', 'sim1', 'sim2', 'sim3', 'sim4'].concat(SIMS, ['view', 'view2']).forEach((f) => require('../src/' + f + '.js'));
}
const ST = global.ST;
if (!ST.D.REAL) require('../src/yard.js');
const D = ST.D;

// ---------- the measures ----------
// how: rate (per 1,000 people a year), pool (a rate for rare things), tfr (children per woman), median, share, ratio
// (people per home), dir (direction only). minN: the least people-years (rates), homes or grown-ups (shares) or values
// (medians) before a row is judged at all. soft: never worse than SOFT (no source maps cleanly). Measures judged only
// from a later stage (e0, smoke) are named in LATER: their rows carry a from above this stage and are SKIP.
const MEAS = {
  birth: { how: 'rate', name: 'births', minN: 2000 },
  tfr: { how: 'tfr', name: 'children per woman', minN: 2000 },
  death: { how: 'rate', name: 'deaths', minN: 2000 },
  wed: { how: 'rate', name: 'weddings', minN: 2000 },
  div: { how: 'rate', name: 'divorces', minN: 2000 },
  'afm-m': { how: 'median', name: 'men\'s age at their first wedding', minN: 30 },
  'afm-f': { how: 'median', name: 'women\'s age at their first wedding', minN: 30 },
  pph: { how: 'ratio', name: 'people per home', minN: 200 },
  alone: { how: 'share', name: 'homes with one person', minN: 200 },
  single: { how: 'share', name: 'homes with one parent and children', minN: 200 },
  three: { how: 'share', name: 'homes with three generations', minN: 200 },
  'ms-married': { how: 'share', name: 'grown-ups married', minN: 200 },
  'ms-widowed': { how: 'share', name: 'grown-ups widowed', minN: 200 },
  'ms-divorced': { how: 'share', name: 'grown-ups divorced', minN: 200 },
  'ms-never': { how: 'share', name: 'grown-ups never married', minN: 200 },
  wwork: { how: 'share', name: 'women 25 to 54 working or looking', minN: 100 },
  church: { how: 'share', name: 'grown-ups at church on Sundays', minN: 200 },
  // Who lives here (S11-D, Y16), from the counts, as Towns like ours shows it (native: the nearest match only).
  young: { how: 'share', name: 'people under 18', minN: 200 },
  old: { how: 'share', name: 'people 65 and over', minN: 200 },
  native: { how: 'share', name: 'people born here', minN: 200, soft: 1 },
  drink: { how: 'share', name: 'grown-ups who drink hard', minN: 200, soft: 1 },
  smoke: { how: 'share', name: 'grown-ups who smoke', minN: 200 },
  farms: { how: 'dir', name: 'farms' },
  burg: { how: 'pool', name: 'burglaries', minN: 0 },
  in: { how: 'rate', name: 'people moving in', minN: 2000 },
  out: { how: 'rate', name: 'people moving away', minN: 2000 },
  // Who dies, at what age (S7-D, Y4): deaths per 1,000 people a year by sex and age band (people-years counted on the
  // first of each month by this file's day hook), babies who die before their first birthday per 1,000 born, life
  // expectancy at birth from an abridged period life table of the pooled rates (both sexes, and women less men), the
  // widowed among those 65 and over (each April 1), and the middle years a widow lives on (SOFT only). minE: fewer
  // expected deaths than this is a small group (SOFT, never FAIL).
  e0: { how: 'lt', name: 'life expectancy' },
  'e0-gap': { how: 'lt', name: 'years women outlive men', tail: (r) => (r.v < r.lo ? ' Women here don\u2019t outlive men by enough.' : ' Women here outlive men by too much.') },
  imr: { how: 'rate', name: 'babies dying before their first birthday (per 1,000 born)', minN: 0, minE: 30 },
  'wid-f': { how: 'share', name: 'women 65 and over widowed', minN: 100 },
  'wid-m': { how: 'share', name: 'men 65 and over widowed', minN: 100 },
  'wid-yrs': { how: 'median', name: 'years a widow lives on after her husband', minN: 30, soft: 1 },
  sav: { how: 'median', name: 'the middle home\'s savings', minN: 30, soft: 1 },
  red: { how: 'share', name: 'homes in the red', minN: 200 },
  // Names (S3-D, Y8). By the decade of birth, babies born here: the share given one of that decade's 10 commonest names
  // in the pooled towns, and boys named for their living father (Juniors). Among the living each April: people sharing a
  // first and last name with someone (Juniors aside), distinct surnames per 300 people, and the biggest surname's share.
  // hard: a rule, not a figure: outside the band is FAIL whatever the chance or the source (name-fy: nobody born before
  // their name was given at all, less ten years; name-same: at most one pair in 300).
  'name-top10': { how: 'share', name: 'babies given one of the ten commonest names', minN: 200 },
  'name-same': { how: 'share', name: 'people sharing a full name with someone', minN: 200, hard: 1 },
  'name-fy': { how: 'share', name: 'babies with a name not given yet', minN: 0, hard: 1 },
  junior: { how: 'share', name: 'boys named for their father', minN: 100, soft: 1 },
  'surname-n': { how: 'ratio', name: 'surnames per 300 people', minN: 200 },
  'surname-top': { how: 'share', name: 'the biggest surname\'s share of the town', minN: 200 },
  // The calendar (S5-D, Y11): when things fall in the year and the week, by the decade, every day counted (a day of the
  // coarse past is still a real day on the calendar), except dow-flat, which counts played days only. rule: outside the
  // band beyond chance fails whatever the figure's source (a pile on one day, or every wedding on a Saturday, is a
  // fault of the code, not of a number written from memory). bmo-peak: the peak month of the decade's births pooled
  // over the towns is July, August or September, unless no month beats the best of those three beyond chance.
  'bmo-q3': { how: 'share', name: 'births in July to September', minN: 400 },
  'bmo-peak': { how: 'peak', name: 'the month most babies are born', minN: 400 },
  wmo: { how: 'share', name: 'weddings in June to October', minN: 200 },
  wsat: { how: 'share', name: 'weddings on a Saturday', minN: 200, rule: 1 },
  dmo: { how: 'share', name: 'deaths at 60 and over in December to February', minN: 300 },
  jan1: { how: 'share', name: 'people\'s news on January 1 (against a day\'s share)', minN: 1000, rule: 1 },
  'dow-flat': { how: 'share', name: 'the busiest weekday\'s share of people\'s news (played years)', minN: 1000, rule: 1 },
  // Rows that wait for their systems (SKIP until then): drownings in summer (S10's floods), house fires in winter (S15),
  // births on a weekend once births are scheduled (S37).
  'drown-summer': { how: 'share', name: 'drownings in June to August', minN: 30 },
  'fire-winter': { how: 'share', name: 'house fires in December to February', minN: 30 },
  // When people marry, have children, retire and leave home (S8-D, Y5): medians by the decade it happened in (afm above
  // too), each with its middle range (the 25th to the 75th percentile): a median inside whose middle half is far wider
  // than real life's is SOFT. cfr: children ever born to women 45 to 49 at each census (years ending in 0). nm45: 45 to
  // 49 and never married, each April 1. remar5: married again within five years of a divorce, of those followed for five
  // years. space: years between a mother's births (twins apart). lh: age at leaving home for good (p.lh). ret: men's
  // age on the day they retired (p.ret). Rows for lh wait for S10's leavers and newcomers (Y9).
  afb: { how: 'median', name: 'mothers\u2019 age at their first baby', minN: 30 },
  cfr: { how: 'ratio', name: 'children a woman has had by her late forties', minN: 100 },
  'nm45-m': { how: 'share', name: 'men of 45 to 49 never married', minN: 100 },
  'nm45-f': { how: 'share', name: 'women of 45 to 49 never married', minN: 100 },
  remar5: { how: 'share', name: 'married again within five years of a divorce', minN: 50, soft: 1 },
  space: { how: 'median', name: 'years between brothers and sisters', minN: 30 },
  'lh-m': { how: 'median', name: 'men\u2019s age at leaving home', minN: 30 },
  'lh-f': { how: 'median', name: 'women\u2019s age at leaving home', minN: 30 },
  ret: { how: 'median', name: 'men\u2019s age at retirement', minN: 30 },
  // Strange lives, kept rare (S8-D, Y6): each a share of its own group over the towns' whole lives, every decade pooled,
  // against a ceiling of three times the real figure (yard.js hi). FAIL only over the ceiling beyond chance; being
  // rarer than real life is never wrong. soft: no clean source, SOFT at worst.
  'rare-mom45': { how: 'ceil', name: 'babies born to mothers of 45 and over', of: 'births' },
  'rare-dad70': { how: 'ceil', name: 'babies born to fathers of 70 and over', of: 'births' },
  'rare-10kids': { how: 'ceil', name: 'women with more than ten children', of: 'women past 45' },
  'rare-wed4': { how: 'ceil', name: 'people married four times or more', of: 'people ever married' },
  'rare-rewed90': { how: 'ceil', name: 'widowed and remarried within 90 days', of: 'remarriages of the widowed' },
  'rare-work85': { how: 'ceil', name: 'people working past 85', of: 'people past 85, a year each' },
  'rare-mayor30': { how: 'ceil', name: 'years under a mayor of 30 years or more', of: 'mayor-years', soft: 1 },
  bwkend: { how: 'share', name: 'births on a Saturday or Sunday', minN: 400 }
};
// Net migration by age (S10-D, Y9): [the measure, the 5-year bands at the end of the decade it takes in]. Band 1 is 5 to 9
// (followed from their births here), 17 is 85 and over. tail: what a FAIL says.
const COHORTS = [['5-9', 1, 1], ['10-14', 2, 2], ['15-19', 3, 3], ['20-24', 4, 4], ['25-29', 5, 5], ['30-34', 6, 6], ['35-39', 7, 7], ['60-64', 12, 12], ['65-69', 13, 13], ['75+', 15, 17]];
COHORTS.forEach(([b]) => { MEAS['cohort-' + b] = { how: 'net', name: 'ages ' + (b === '75+' ? '75 and over' : b) + ', coming less leaving', minN: 200, tail: (r) => (b === '20-24' || b === '25-29' ? (r.v > r.hi ? ' Young people don\u2019t leave.' : ' Too many of the young leave.') : r.v > r.hi ? ' Too many come, or too few leave.' : ' Too many leave, or too few come.') }; });
MEAS['move-why-out'] = { how: 'share', name: 'leavers of 18 to 34 going for work or school', minN: 100, soft: 1 };
MEAS['move-ot'] = { how: 'share', name: 'moves with no reason but other', minN: 100, rule: 1 };
const MXB = D.MXB || [0, 1, 5, 15, 25, 35, 45, 55, 65, 75, 85];
const bandW = (j) => (j === 0 ? 'under 1' : j === 1 ? '1 to 4' : j === MXB.length - 1 ? '85 and over' : MXB[j] + ' to ' + (MXB[j + 1] - 1));
const bandOf = (a) => { let j = 0; for (let i = 0; i < MXB.length; i++) if (a >= MXB[i]) j = i; return j; };
['m', 'f'].forEach((sx) => MXB.forEach((b, j) => {
  const who = sx === 'm' ? (j < 3 ? 'boys' : 'men') : (j < 3 ? 'girls' : 'women'), W = sx === 'm' ? 'Men' : 'Women';
  MEAS['mx-' + sx + '-' + b] = { how: 'rate', name: 'deaths of ' + who + ' ' + bandW(j), minN: 0, minE: 30, tail: (r) => (j < 3 ? '' : r.v < r.lo ? ' ' + W + ' here live too long.' : ' ' + W + ' here die too young.') };
}));
// Kinds that belong to a fixed day of the year (the budget, the holidays, the hunt, the shutdown, games, the vote and
// elections, graduation, birthdays and anniversaries, which fall on someone's own date): left out of jan1 and dow-flat.
// Kinds that belong to a weekday (weddings, funerals, games, meetings, church, the shutdown's Monday): left out of
// dow-flat only.
const CAL_FIXED = { newyear: 1, budget: 1, cuts: 1, repaved: 1, gasprices: 1, stats: 1, announce: 1, election: 1, mayor: 1, seat: 1, vote: 1,
  game: 1, ggame: 1, gseason: 1, gteam: 1, gtitle: 1, season: 1, llseason: 1, title: 1, titlerun: 1, homecoming: 1, graduated: 1, honor: 1,
  parade: 1, fair: 1, pageant: 1, cantata: 1, thanks: 1, tablefight: 1, twodinners: 1, firsttable: 1, emptychair: 1, firstholiday: 1, visit: 1,
  opener: 1, buck: 1, firstdeer: 1, huntaccident: 1, shutdown: 1, trip: 1, bday: 1, wedanniv: 1, anniv: 1, license: 1, reunion: 1, tradition: 1 };
const DOW_FIXED = { wedding: 1, funeral: 1, church: 1, groupnew: 1, grouplead: 1, groupend: 1, emptyseat: 1, movedseats: 1, cantata: 1 };
const CALK = { fire: 'fire-winter', drowned: 'drown-summer' };
// Direction rows (beside the yardstick's level rows): the sign of the slope over at least 3 decades of data.
const DIRS = [
  { id: 'div-rise', m: 'div', decs: [1960, 1980], sign: 1, words: 'divorce rises from the 1960s to the 1980s' },
  // Retirement came earlier until about 2000 and later since (S8-D): a town where everyone stops at one age fails both.
  { id: 'ret-fall', m: 'ret', decs: [1960, 1990], sign: -1, from: 14, words: 'men retire earlier from the 1960s to the 1990s' },
  { id: 'ret-rise', m: 'ret', decs: [2000, 2020], sign: 1, from: 14, words: 'men retire later from the 2000s on' },
  { id: 'afm-rise', m: 'afm-f', decs: [1960, 2020], sign: 1, from: 14, words: 'women marry later as the decades go' },
  { id: 'div-fall', m: 'div', decs: [1980, 2020], sign: -1, words: 'divorce falls after the 1980s' }
];
// A later stage's What's new id, so a KNOWN row turns into FAIL once its stage has shipped.
const STAGEID = (s) => { const m = /^S(\d+)(?:\.(\d+))?$/.exec(s || ''); if (!m) return null; if (m[2]) return { '1.2': 'y4', '1.3': 'y5', '1.5': 'deep0' }[m[1] + '.' + m[2]] || null; if (m[1] === '8' || m[1] === '9') return 'real9'; if (m[1] === '10') return 'real11'; if (m[1] === '12' || m[1] === '13') return 'deep2'; if (m[1] === '14' || m[1] === '15') return 'deep4'; if (m[1] === '16' || m[1] === '17') return 'deep6'; if (m[1] === '18' || m[1] === '19') return 'deep8'; if (m[1] === '20' || m[1] === '21') return 'deep10'; if (m[1] === '22' || m[1] === '23') return 'deep12'; return +m[1] <= 11 ? 'real' + m[1] : null; }; // (S8 and S9 ship together as real9, S10 and S11 as real11, S12 and S13 as deep2, S14 and S15 as deep4, S16 and S17 as deep6, S18 and S19 as deep8)
const shipped = (stage) => { const id = STAGEID(stage); if (!id) return false; try { return new RegExp("id: '" + id + "'").test(fs.readFileSync(path.join(SRC, 'news.js'), 'utf8')); } catch (e) { return false; } };

// The table of rows to judge: one per yardstick row, the played 2030s judged against the 2020s band (after: 'hold'),
// and the direction rows. A yardstick row naming an unknown measure stops the run at once.
function rowsFrom(REAL) {
  const out = [], byM = {};
  REAL.forEach((r) => {
    if (!MEAS[r.m] || (D.REALM && D.REALM.indexOf(r.m) < 0)) throw new Error('life.js: the yardstick (src/yard.js) has a row for "' + r.m + '", a measure life.js does not know. Fix the name or teach life.js to measure it.');
    (byM[r.m] = byM[r.m] || []).push(r);
    const M = MEAS[r.m]; if (M.how === 'ceil') return; // (one row for all the decades, below)
    if (M.how === 'dir' || M.how === 'later' && !r.from) return;
    const row = { id: r.m + '-' + r.dec, m: r.m, dec: r.dec, lo: r.lo, hi: r.hi, chk: r.chk, from: Math.max(6, r.from || 0), how: M.how, minN: M.minN, known: r.known || null, src: r.src, ref: r.ref };
    if (r.iqr) row.iqr = r.iqr;
    out.push(row);
    if (r.after === 'hold') out.push(Object.assign({}, row, { id: r.m + '-' + (r.dec + 10), dec: r.dec + 10, held: r.dec }));
  });
  Object.keys(byM).forEach((m) => {
    const rs = byM[m], d = rs.find((r) => r.dir); if (!d) return;
    out.push({ id: m + '-dir', m: m, how: 'direction', decs: [rs[0].dec, rs[rs.length - 1].dec], sign: d.dir, chk: Math.min.apply(null, rs.map((r) => r.chk)), from: Math.max(6, d.from || 0), src: d.src, ref: d.ref, words: MEAS[m].name + (d.dir < 0 ? ' fall' : ' rise') + ' over the decades' });
  });
  // The rare lives (S8-D, Y6): one row a measure, its ceilings by decade (three times hi).
  Object.keys(byM).forEach((m) => {
    if (MEAS[m].how !== 'ceil') return; const rs = byM[m], top = {}; rs.forEach((r) => { top[r.dec] = 3 * r.hi; });
    out.push({ id: m, m: m, how: 'ceil', top: top, lo: 0, hi: Math.max.apply(null, rs.map((r) => 3 * r.hi)), chk: Math.min.apply(null, rs.map((r) => r.chk)), from: Math.max(6, rs[0].from || 0), known: rs[0].known || null, src: rs[0].src, ref: rs[0].ref });
  });
  DIRS.forEach((x) => { const rs = byM[x.m] || []; out.push(Object.assign({ how: 'direction', chk: rs.length ? Math.min.apply(null, rs.map((r) => r.chk)) : 0, from: 6, src: rs[0] && rs[0].src, ref: rs[0] && rs[0].ref }, x)); });
  return out;
}

// ---------- chance (p = 0.01) ----------
const lgamma = (x) => { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (let j = 0; j < 6; j++) s += g[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
// The regularized lower incomplete gamma P(a, x).
function gammp(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) { let ap = a, sum = 1 / a, del = sum; for (let n = 0; n < 10000; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; } return sum * Math.exp(-x + a * Math.log(x) - lgamma(a)); }
  let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
  for (let i = 1; i < 10000; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; }
  return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}
// Poisson tails: at most k, and at least k, when lam are expected.
const poisLE = (k, lam) => (lam <= 0 ? 1 : 1 - gammp(Math.floor(k) + 1, lam));
const poisGE = (k, lam) => (k <= 0 ? 1 : lam <= 0 ? 0 : gammp(Math.ceil(k), lam));
// The regularized incomplete beta I_x(a, b), for binomial tails.
function betacf(a, b, x) {
  let c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; let h = d;
  for (let m = 1; m < 10000; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return h;
}
function betai(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
// Binomial tails: at least k of n, and at most k of n, at chance p.
const binGE = (k, n, p) => (k <= 0 ? 1 : k > n ? 0 : betai(k, n - k + 1, p));
const binLE = (k, n, p) => (k >= n ? 1 : k < 0 ? 0 : 1 - betai(k + 1, n - k, p));
const P01 = 0.01;

// ---------- counting a town (the test process's own hooks; they read and never write) ----------
let cur = null, watching = false;
const BANDS = 7; // mothers' ages 15-19 ... 45-49
// Kinds counted as they are made, for the seam check and the first week. Each maps to a seam measure.
const KCOUNT = { fight: 'fights', burglary: 'burglaries', feud: 'feuds', diagnosed: 'illnesses', laidoff: 'jobslost', fired: 'jobslost', argue: 'arguments' };
// Weather that belongs to the season (S5-D): its first week is held up to the same weeks a year on (three weeks around
// the first played week's date), not to a usual week of the whole year: every test town starts in December.
const SEASONAL = { icestorm: 1, snowday: 1, outage: 1, shelter: 1, heater: 1, plowedlast: 1, blizzard: 1, cold: 1, coldsnap: 1, soldout: 1 }; // (soldout: a snow day empties the shelves of five shops at once, S14 review)
function newCount(seed) { return { seed: seed, day0: null, start: null, Y: {}, afm: {}, ever: {}, first: {}, firstWho: {}, mid: {}, nxt: {}, nxn: 1, rumors: {}, tim: {}, wn: {}, dv: {}, wdd: {}, my: {} }; }
const yr = (c, y) => c.Y[y] || (c.Y[y] = { py: 0, k: {}, wy: new Array(BANDS).fill(0), bb: new Array(BANDS).fill(0), ww: [0, 0], sv: null, farms: -1, px: { m: new Array(MXB.length).fill(0), f: new Array(MXB.length).fill(0) }, dx: { m: new Array(MXB.length).fill(0), f: new Array(MXB.length).fill(0) }, inf: 0, wd: [0, 0, 0, 0] });
// The timing of a life (S8-D, Y5) and the rare lives (Y6), by the year: afb and space (values), cw and ck (women 45 to 49
// at a census and their children), nm (men and women 45 to 49, never married), rm5 (divorced, remarried in five years),
// rare (k and n of each).
const tim = (c, y) => c.tim[y] || (c.tim[y] = { afb: [], sp: [], c: [0, 0], nm: [0, 0, 0, 0], r5: [0, 0], lh: { m: [], f: [] }, ret: [], rare: {} });
const rare = (c, y, m, k, n) => { const R = tim(c, y).rare, a = R[m] || (R[m] = [0, 0]); a[0] += k; a[1] += n; };
const bornOf = (T, p) => p.kids.filter((k) => T.P[k] && !T.P[k].adp).length; // (a woman's own children, not one taken in)
function markEver(T, c) { const L = T.live; for (let i = 0; i < L.length; i++) { const p = T.P[L[i]]; if (p.sp >= 0 || p.wid != null || (p.ex && p.ex.length)) c.ever[p.id] = 1; } }
function snapshot(T, c, y) {
  // April 1 every year: homes' savings (in 1990 dollars, the town's own), homes in the red, women 25-54 at work or looking,
  // and farms still farming. Pure reads.
  const Y = yr(c, y), seen = {}, sav = [];
  let wn = 0, wl = 0;
  for (let i = 0; i < T.live.length; i++) {
    const p = T.P[T.live[i]], a = (T.day - p.b) / 365.25;
    if (p.hh >= 0 && !seen[p.hh]) { seen[p.hh] = 1; sav.push(T.H[p.hh].sav || 0); }
    if (p.sex === 'f' && a >= 25 && a < 55) { wn++; if (p.job || p.st === 'work' || p.st === 'commute' || p.st === 'jobless') wl++; }
    if (a >= 45 && a < 50) { const N = tim(c, y).nm, j = p.sex === 'f' ? 2 : 0; N[j + 1]++; if (!c.ever[p.id]) N[j]++; if (p.sex === 'f' && y % 10 === 0) { const K = tim(c, y).c; K[1]++; K[0] += bornOf(T, p); } }
    if (a >= 85) rare(c, y, 'rare-work85', p.job || p.st === 'commute' ? 1 : 0, 1);
    if (a >= 65) { const j = p.sex === 'f' ? 0 : 2; Y.wd[j]++; if (p.sp < 0 && p.wid != null) Y.wd[j + 1]++; } // (S7-D: the widowed at 65 and over)
  }
  if (T.council.mayor >= 0) (c.my[T.council.mayor] = c.my[T.council.mayor] || []).push(y);
  sav.sort((a, b) => a - b);
  const mid = sav.length ? (sav.length % 2 ? sav[(sav.length - 1) / 2] : (sav[sav.length / 2 - 1] + sav[sav.length / 2]) / 2) : 0;
  Y.sv = [Math.round(mid), sav.filter((v) => v < 0).length, sav.length];
  Y.ww = [wn, wl];
  Y.farms = T.L.filter((l) => l.k === 'farm' && l.biz && !l.biz.closed).length;
  // Names among the living (S3-D): [living, distinct surnames, the biggest surname's count, pairs sharing a full name
  // with Juniors and their fathers apart (ST.full carries the Jr.)].
  const sn = {}, full = {}; let top = 0, pairs = 0;
  for (let i = 0; i < T.live.length; i++) {
    const p = T.P[T.live[i]], f = ST.full(p);
    sn[p.ln] = (sn[p.ln] || 0) + 1; if (sn[p.ln] > top) top = sn[p.ln];
    pairs += full[f] || 0; full[f] = (full[f] || 0) + 1;
  }
  Y.nm = [T.live.length, Object.keys(sn).length, top, pairs];
}
function watch() {
  if (watching) return; watching = true;
  ST.hook('day', (C) => {
    const c = cur; if (!c) return;
    const T = ST.T;
    if (c.day0 == null) { c.day0 = C.day; markEver(T, c); }
    yr(c, C.y).py += T.live.length / 365.25;
    if (C.d === 1) {
      markEver(T, c);
      const Y = yr(c, C.y);
      for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]], a = (C.day - p.b) / 365.25; Y.px[p.sex === 'f' ? 'f' : 'm'][bandOf(a)] += 1 / 12; if (p.sex !== 'f') continue; if (a >= 15 && a < 50) Y.wy[Math.floor((a - 15) / 5)] += 1 / 12; }
      if (C.m === 3) snapshot(T, c, C.y);
    }
  });
  ST.hook('ev', (e) => {
    const c = cur; if (!c) return;
    const T = ST.T, C = ST.C, Y = yr(c, C.y), k = e.k;
    let key = KCOUNT[k] || null;
    if (k === 'argue' && e.x && e.x.of) key = null; // (words between old friends kept beyond the past's share: they are no part of the count)
    if (k === 'drinking' && e.x && e.x.s === 0) key = 'drinkstart';
    if (key) Y.k[key] = (Y.k[key] || 0) + 1;
    // (S10-D) Leavers of 18 to 34, and those of them going for work or school.
    if (ST.MOVEOUT && ST.MOVEOUT[k] && e.x && e.x.why) { const w = ST.moveWhy(e.x.why), L = c.lv || (c.lv = {}), l = L[C.y] || (L[C.y] = [0, 0]); e.w.forEach((id) => { const p = T.P[id], a = p ? (e.d - p.b) / 365.25 : 0; if (a < 18 || a >= 35) return; l[1]++; if (w === 'wk' || w === 'sc') l[0]++; }); }
    // The calendar (S5-D): the month and weekday of the event's own day.
    if (e.w && e.w.length) {
      const q = ST.ymd(e.d), Yq = yr(c, q.y), Yc = Yq.cal || (Yq.cal = { bm: new Array(12).fill(0), bw: new Array(7).fill(0), wm: new Array(12).fill(0), wd: new Array(7).fill(0), dm: new Array(12).fill(0), fm: new Array(12).fill(0), xm: new Array(12).fill(0), pe: 0, j1: 0, dw: new Array(7).fill(0) });
      if (k === 'birth') { Yc.bm[q.m]++; Yc.bw[q.dow]++; }
      else if (k === 'wedding') { Yc.wm[q.m]++; Yc.wd[q.dow]++; }
      else if (k === 'death') { const p = T.P[e.w[0]]; if (p && (e.d - p.b) / 365.25 >= 60) Yc.dm[q.m]++; }
      // (S7-D) deaths here by sex and age band, and babies under 1; the dead away are not the town's.
      if (k === 'death') { const p = T.P[e.w[0]]; if (p && !p.aw) { const a = (e.d - p.b) / 365.25; Yq.dx[p.sex === 'f' ? 'f' : 'm'][bandOf(a)]++; if (a < 1) Yq.inf++; } }
      else if (CALK[k] === 'fire-winter') Yc.fm[q.m]++;
      else if (CALK[k] === 'drown-summer') Yc.xm[q.m]++;
      if (!CAL_FIXED[k]) { Yc.pe++; if (q.m === 0 && q.d === 1) Yc.j1++; if (!ST.coarse && !DOW_FIXED[k]) Yc.dw[q.dow]++; }
    }
    // (S8-D) A first baby, the years since the last one, and mothers and fathers past the usual age; the widowed and the
    // divorced who marry again, and how often anyone has married.
    if (k === 'birth') {
      const kid = T.P[e.w[0]], mo = T.P[e.w[1]], fa = e.w[2] != null ? T.P[e.w[2]] : null;
      if (kid && mo && !mo.kids.some((i) => i !== kid.id && T.P[i] && Math.abs(T.P[i].b - kid.b) < 30)) { // (a twin counts once)
        const prev = mo.kids.map((i) => T.P[i]).filter((o) => o && o !== kid && !o.adp && o.b < kid.b - 30), ma = (kid.b - mo.b) / 365.25;
        if (!prev.length) tim(c, C.y).afb.push(Math.round(ma * 10) / 10); else tim(c, C.y).sp.push(Math.round((kid.b - Math.max.apply(null, prev.map((o) => o.b))) / 36.525) / 10);
        rare(c, C.y, 'rare-mom45', ma >= 45 ? 1 : 0, 1); rare(c, C.y, 'rare-dad70', fa && (kid.b - fa.b) / 365.25 >= 70 ? 1 : 0, 1);
      }
    } else if (k === 'death') { const p = T.P[e.w[0]], s = p && T.P.find((o) => !o.d && (o.sp === p.id || o.wid === p.id) && !o.aw); if (s) c.wdd[s.id] = e.d; }
    else if (k === 'divorce') e.w.slice(0, 2).forEach((id) => { c.dv[id] = (c.dv[id] || []).concat([[e.d, 0]]); });
    else if (k === 'wedding') e.w.slice(0, 2).forEach((id) => {
      const p = T.P[id]; if (!p) return;
      if (c.wn[id] == null) c.wn[id] = c.ever[id] ? Math.max(1, (p.ex || []).length) : 0; c.wn[id]++; // (someone who came married, or was once)
      if (c.wdd[id] != null) { rare(c, C.y, 'rare-rewed90', e.d - c.wdd[id] <= 90 ? 1 : 0, 1); delete c.wdd[id]; }
      if (c.dv[id]) c.dv[id].forEach((x) => { if (!x[1]) x[1] = e.d; });
    });
    if (k === 'birth') { const mo = T.P[e.w[1]]; if (mo) { const a = (C.day - mo.b) / 365.25; if (a >= 15 && a < 50) Y.bb[Math.floor((a - 15) / 5)]++; } }
    else if (k === 'wedding') {
      for (let i = 0; i < 2; i++) {
        const p = T.P[e.w[i]]; if (!p) continue;
        if (!c.ever[p.id] && !(p.ex && p.ex.length)) { const A = c.afm[C.y] || (c.afm[C.y] = { m: [], f: [] }); A[p.sex === 'f' ? 'f' : 'm'].push(Math.round((C.day - p.b) / 365.25 * 10) / 10); }
        c.ever[p.id] = 1;
      }
    }
    // The first year of play: kinds by day, for the first-week burst (day 0 is the first played day).
    if (!ST.coarse && c.start != null) {
      const dd = e.d - c.start;
      if (dd >= 0 && dd < 7) { c.first[k] = (c.first[k] || 0) + 1; const w = c.firstWho[k] || (c.firstWho[k] = []); if (w.length < 5 && e.w && e.w.length && T.P[e.w[0]]) w.push(ST.full(T.P[e.w[0]]) + ' (town ' + c.seed + ')'); }
      else if (dd >= 30 && dd < 365) c.mid[k] = (c.mid[k] || 0) + 1;
      // The same weeks a year on, and every year after that (S5-D; one year's three weeks were too few to say how often it
      // snows: S13-C).
      if (SEASONAL[k] && dd >= 358) { const y = Math.round((dd - 3) / 365.25), o = dd - Math.round(y * 365.25); if (y >= 1 && y <= c.nxn && o >= -7 && o < 14) c.nxt[k] = (c.nxt[k] || 0) + 1; }
    }
  });
  // New stories going round: counted as ST.rumor makes them (the wrapper only counts and hands everything through).
  const rumor = ST.rumor;
  ST.rumor = function () { const r = rumor.apply(this, arguments); if (cur) { const Y = yr(cur, ST.C.y); Y.k.rumors = (Y.k.rumors || 0) + 1; } return r; };
}
// After the town has played: the yearly numbers the town kept, moves from everyone's dates, the census.
// The cohorts between each two counts ten years apart (S10-D): { decade: [[N0, N1, D] for each end band 0 to 17] }. N0 is
// two bands down in the first count (for 5 to 9, the babies born here in between; 75 and over from 65 and over), N1 the
// second count, D those of them who died living here. Counted exactly from the days on record.
function cohorts(T) {
  const out = {}, C = {}; (T.cen || []).forEach((r) => { if (!r.none && !r.part && !r.f && r.age) C[r.y] = r; });
  Object.keys(C).forEach((ys) => {
    const y = +ys, a = C[y], b = C[y + 10]; if (!b) return;
    const d0 = ST.dnum(y, 3, 1), d1 = ST.dnum(y + 10, 3, 1), at = (r, j) => (j < 18 ? r.age[j] + r.age[18 + j] : 0), G = [];
    for (let e = 0; e < 18; e++) G.push([e >= 2 ? at(a, e - 2) + (e === 17 ? at(a, 16) + at(a, 17) : 0) : 0, at(b, e), 0]);
    for (let i = 0; i < T.P.length; i++) {
      const p = T.P[i]; if (p.off) continue; const e = Math.min(17, Math.floor((d1 - p.b) / 365.25 / 5)); if (e < 1) continue;
      if (e === 1 && p.arr === p.b && p.b > d0) G[1][0]++;
      if (p.d && !p.aw && p.d >= d0 && p.d < d1) G[e][2]++;
    }
    out[y] = G;
  });
  return out;
}
function finish(T, c) {
  (T.stats || []).forEach((s) => { const Y = yr(c, s.y); Y.b = s.b; Y.d = s.d; Y.mar = s.mar; Y.div = s.div; });
  (T.stats || []).forEach((s) => { if (!s.mi || s.part) return; const Y = yr(c, s.y); Y.mi = s.mi; Y.mo = s.mo; }); // (S10-D: why, by the town's own counters)
  if (T.yr) { const Y = yr(c, ST.C.y); Y.b = T.yr.b; Y.d = T.yr.d; Y.mar = T.yr.mar; Y.div = T.yr.div; }
  for (let i = 0; i < T.P.length; i++) {
    const p = T.P[i];
    if (p.off) continue; // born or married away, never here (S8-B)
    if (p.arr && p.arr > c.day0 && p.arr !== p.b) { const Y = yr(c, ST.year(p.arr)); Y.in = (Y.in || 0) + 1; }
    if (p.aw && p.aw > c.day0) { const Y = yr(c, ST.year(p.aw)); Y.out = (Y.out || 0) + 1; }
  }
  // Babies born here, by the decade of birth (S3-D): their first names by sex, boys named for their living father, and
  // names given before the name's first decade less ten years (D.FYM / D.FYF).
  const nb = {};
  for (let i = 0; i < T.P.length; i++) {
    const p = T.P[i]; if (p.off || p.arr !== p.b || p.b <= c.day0) continue;
    const y = ST.year(p.b), dec = decOf(y), o = nb[dec] || (nb[dec] = { m: {}, f: {}, n: 0, boys: 0, jr: 0, early: 0 });
    const sx = p.sex === 'm' ? 'm' : 'f'; o[sx][p.fn] = (o[sx][p.fn] || 0) + 1; o.n++;
    const fy = (sx === 'm' ? D.FYM : D.FYF) || {};
    if (fy[p.fn] && y < fy[p.fn] - 10) o.early++;
    if (sx === 'm') { o.boys++; const fa = p.pa[1] >= 0 ? T.P[p.pa[1]] : null; if (fa && p.after === fa.id && fa.fn === p.fn) o.jr++; }
  }
  // (S8-D) Leaving home and retiring from the days on record; the divorced followed for five years; the women past 45,
  // the ever-married and the mayors of the town's whole life.
  for (let i = 0; i < T.P.length; i++) {
    const p = T.P[i]; if (p.off) continue;
    if (p.lh > c.day0 && p.arr === p.b) tim(c, ST.year(p.lh)).lh[p.sex === 'f' ? 'f' : 'm'].push(Math.round((p.lh - p.b) / 36.525) / 10);
    if (p.ret > c.day0 && p.ret >= p.arr && p.sex === 'm') tim(c, ST.year(p.ret)).ret.push(Math.round((p.ret - p.b) / 36.525) / 10);
    const end = p.d || p.aw || T.day;
    if (p.sex === 'f' && (end - p.b) / 365.25 >= 45) rare(c, ST.year(p.b + 16436), 'rare-10kids', bornOf(T, p) > 10 ? 1 : 0, 1);
    if (c.ever[p.id] || c.wn[p.id]) rare(c, ST.year(p.b + 9131), 'rare-wed4', (c.wn[p.id] || 1) >= 4 ? 1 : 0, 1);
    (c.dv[p.id] || []).forEach((x) => { const by = x[0] + 1826, re = x[1] && x[1] <= by; if (!re && end < by) return; const R = tim(c, ST.year(x[0])).r5; R[1]++; if (re) R[0]++; });
  }
  Object.keys(c.my).forEach((id) => { const L = c.my[id]; L.forEach((y) => rare(c, y, 'rare-mayor30', L.length >= 30 ? 1 : 0, 1)); });
  // (S7-D) Widows who have died: the years from her husband's death to her own, by the decade he died in.
  const wyrs = {};
  // (S7 review: the widows still living, or gone away, count too, as lives not yet ended, a Kaplan-Meier median: counting
  // only those already dead made the recent decades short by construction, the 2030s at most ten years.)
  const wcens = {};
  for (let i = 0; i < T.P.length; i++) {
    const p = T.P[i]; if (p.off || p.sex !== 'f' || p.wid == null || p.wid < 0) continue; const h = T.P[p.wid]; if (!h || !h.d || h.d < c.day0 || (p.d && h.d > p.d) || (p.aw && p.aw < h.d)) continue;
    const d = decOf(ST.year(h.d)), dead = p.d && !p.aw, end = dead ? p.d : p.aw ? p.aw : T.day, t = Math.round((end - h.d) / 365.25 * 10) / 10;
    if (dead) (wyrs[d] = wyrs[d] || []).push(t); else (wcens[d] = wcens[d] || []).push(t);
  }
  return { wyrs: wyrs, wcens: wcens, coh: cohorts(T), lv: c.lv || {}, seed: c.seed, founded: ST.year(c.day0), arrive: ST.year(c.start), Y: c.Y, afm: c.afm, cen: T.cen || [], first: c.first, firstWho: c.firstWho, mid: c.mid, nxt: c.nxt, nxn: c.nxn, nb: nb, tim: c.tim };
}
// One town: founded with its past (tests/found.js, judged as this version), then played `years` years live.
function playTown(seed, years) {
  const F = require('./found.js');
  watch();
  cur = newCount(seed); cur.nxn = Math.max(1, Math.min(9, Math.floor(years - 0.1)));
  try {
    const T = F.found(seed, F.START);
    cur.start = T.day; // the first played day
    ST.runTo(T.day + Math.round(years * 365.25));
    return finish(T, cur);
  } finally { cur = null; }
}

// ---------- pooling the towns ----------
const decOf = (y) => Math.floor(y / 10) * 10;
// The Kaplan-Meier median of lives ended (dead) and not yet ended (cens): the first time the share still living falls to a half.
const kmMedian = (dead, cens) => {
  const ev = dead.map((t) => [t, 1]).concat(cens.map((t) => [t, 0])).sort((x, y) => x[0] - y[0] || y[1] - x[1]);
  let atRisk = ev.length, S = 1;
  for (let i = 0; i < ev.length;) { const t = ev[i][0]; let d = 0, n = 0; while (i < ev.length && ev[i][0] === t) { d += ev[i][1]; n++; i++; } if (d) { S *= 1 - d / atRisk; if (S <= 0.5) return t; } atRisk -= n; }
  return ev.length ? ev[ev.length - 1][0] : NaN; // (not yet half: the median is past the last time seen, which stands in as a floor)
};
const median = (a) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
// AGG[m][dec] = { v, k, n, py, vals, towns } : the town's number for the decade and what it rests on.
function aggregate(tabs) {
  const A = {}, put = (m, dec) => ((A[m] = A[m] || {})[dec] = A[m][dec] || { k: 0, n: 0, py: 0, vals: [], towns: 0, wy: new Array(BANDS).fill(0), bb: new Array(BANDS).fill(0), years: 0 });
  const RATE = { birth: 'b', death: 'd', wed: 'mar', div: 'div', in: 'in', out: 'out' };
  tabs.forEach((t, ti) => {
    Object.keys(t.Y).forEach((ys) => {
      const y = +ys, Y = t.Y[y], dec = decOf(y);
      if (y === t.founded) return; // the founding year is a few days long, and its numbers are the town being set up
      Object.keys(RATE).forEach((m) => { const a = put(m, dec); a.k += Y[RATE[m]] || 0; a.py += Y.py; });
      { const a = put('burg', dec); a.k += Y.k.burglaries || 0; a.py += Y.py; }
      // (S7-D) deaths by sex and age band, babies against births, the widowed at 65 and over.
      if (Y.px) { ['m', 'f'].forEach((sx) => MXB.forEach((b, j) => { const a = put('mx-' + sx + '-' + b, dec); a.k += Y.dx[sx][j]; a.py += Y.px[sx][j]; })); const im = put('imr', dec); im.k += Y.inf; im.py += Y.b || 0; }
      if (Y.sv && Y.wd) { const f = put('wid-f', dec); f.k += Y.wd[1]; f.n += Y.wd[0]; f.years++; const m = put('wid-m', dec); m.k += Y.wd[3]; m.n += Y.wd[2]; m.years++; }
      { const a = put('tfr', dec); for (let i = 0; i < BANDS; i++) { a.wy[i] += Y.wy[i]; a.bb[i] += Y.bb[i]; } a.k += Y.bb.reduce((x, v) => x + v, 0); a.py += Y.py; }
      if (Y.sv) {
        const s = put('sav', dec); s.vals.push(Y.sv[0]); s.n++;
        const r = put('red', dec); r.k += Y.sv[1]; r.n += Y.sv[2]; r.years++;
        const w = put('wwork', dec); w.k += Y.ww[1]; w.n += Y.ww[0]; w.years++;
        const f = put('farms', dec); f.k += Y.farms; f.n++;
      }
      if (Y.nm) {
        const pa = put('name-same', dec); pa.k += Y.nm[3]; pa.n += Y.nm[0]; pa.years++;
        const sn = put('surname-n', dec); sn.k += Y.nm[1] * 300; sn.n += Y.nm[0];
        const st = put('surname-top', dec); st.k += Y.nm[2]; st.n += Y.nm[0]; st.years++;
      }
      // The calendar (S5-D): the decade's months and weekdays pooled over the towns.
      if (Y.cal) {
        const K = Y.cal, sum = (a, i, j) => { let n = 0; for (let x = i; x <= j; x++) n += a[x]; return n; }, all = (a) => sum(a, 0, a.length - 1);
        const sh = (m, k, n) => { const a = put(m, dec); a.k += k; a.n += n; };
        sh('bmo-q3', sum(K.bm, 6, 8), all(K.bm)); sh('wmo', sum(K.wm, 5, 9), all(K.wm)); sh('wsat', K.wd[6], all(K.wd));
        sh('dmo', K.dm[11] + K.dm[0] + K.dm[1], all(K.dm)); sh('jan1', K.j1, K.pe); sh('bwkend', K.bw[0] + K.bw[6], all(K.bw));
        sh('fire-winter', K.fm[11] + K.fm[0] + K.fm[1], all(K.fm)); sh('drown-summer', sum(K.xm, 5, 7), all(K.xm));
        { const a = put('bmo-peak', dec); a.mo = a.mo || new Array(12).fill(0); for (let i = 0; i < 12; i++) a.mo[i] += K.bm[i]; a.n += all(K.bm); }
        { const a = put('dow-flat', dec); a.dw = a.dw || new Array(7).fill(0); for (let i = 0; i < 7; i++) a.dw[i] += K.dw[i]; }
      }
      const af = t.afm[y]; if (af) { put('afm-m', dec).vals.push.apply(put('afm-m', dec).vals, af.m); put('afm-f', dec).vals.push.apply(put('afm-f', dec).vals, af.f); }
    });
    // Babies' names (S3-D): counts pooled over the towns, the top ten taken after (below). From S5-D the towns are pooled
    // in two halves (odd and even), and the share counts the babies of one half given the other half's ten commonest
    // names: the ten taken from the same babies they are counted in read high in a small decade (the played 2030s, about
    // a thousand babies over 40 towns, read 17% to 20% where its weights give 13%).
    Object.keys(t.nb || {}).forEach((ds) => {
      const o = t.nb[ds], dec = +ds;
      const a = put('name-top10', dec); a.pool = a.pool || [{ m: {}, f: {} }, { m: {}, f: {} }]; const pl = a.pool[ti % 2]; ['m', 'f'].forEach((sx) => Object.keys(o[sx]).forEach((fn) => { pl[sx][fn] = (pl[sx][fn] || 0) + o[sx][fn]; })); a.n += o.n;
      const j = put('junior', dec); j.k += o.jr; j.n += o.boys;
      const e = put('name-fy', dec); e.k += o.early; e.n += o.n;
    });
    Object.keys(t.wyrs || {}).forEach((ds) => { const a = put('wid-yrs', +ds); a.vals.push.apply(a.vals, t.wyrs[ds]); });
    Object.keys(t.wcens || {}).forEach((ds) => { const a = put('wid-yrs', +ds); (a.cens = a.cens || []).push.apply(a.cens, t.wcens[ds]); });
    // (S8-D) When things happen in a life, and the rare lives.
    Object.keys(t.tim || {}).forEach((ys) => {
      const y = +ys, dec = decOf(y), M = t.tim[ys]; if (y === t.founded) return;
      const vs = (m, L) => { const a = put(m, dec); for (let i = 0; i < L.length; i++) a.vals.push(L[i]); }, sh = (m, k, n, yy) => { const a = put(m, dec); a.k += k; a.n += n; if (yy) a.years++; };
      vs('afb', M.afb); vs('space', M.sp); vs('lh-m', M.lh.m); vs('lh-f', M.lh.f); vs('ret', M.ret);
      if (M.c[1]) sh('cfr', M.c[0], M.c[1]);
      sh('nm45-m', M.nm[0], M.nm[1], 1); sh('nm45-f', M.nm[2], M.nm[3], 1); sh('remar5', M.r5[0], M.r5[1]);
      Object.keys(M.rare).forEach((m) => sh(m, M.rare[m][0], M.rare[m][1]));
    });
    // Who came and who went, by age and by reason (S10-D).
    Object.keys(t.coh || {}).forEach((ds) => COHORTS.forEach(([b, e0, e1]) => { const a = put('cohort-' + b, +ds); for (let e = e0; e <= e1; e++) { const g = t.coh[ds][e]; a.k += g[1] - (g[0] - g[2]); a.n += g[0] - g[2] / 2; } }));
    Object.keys(t.lv || {}).forEach((ys) => { if (+ys === t.founded) return; const a = put('move-why-out', decOf(+ys)); a.k += t.lv[ys][0]; a.n += t.lv[ys][1]; });
    Object.keys(t.Y).forEach((ys) => { const Y = t.Y[ys]; if (!Y.mi || +ys === t.founded) return; const a = put('move-ot', decOf(+ys)); [Y.mi, Y.mo].forEach((m) => Object.keys(m).forEach((r) => { a.n += m[r]; if (r === 'ot') a.k += m[r]; })); });
    // The census rows (T.cen): homes, marriages, church and drink. The founding count stands for the 1960s.
    t.cen.forEach((r) => {
      if (r.none || r.part || r.hh == null) return;
      const dec = decOf(r.y), adults = r.ms.married + r.ms.widowed + r.ms.divorced + r.ms.never;
      const sh = (m, k, n) => { const a = put(m, dec); a.k += k; a.n += n; a.years++; };
      { const a = put('pph', dec); a.k += r.n; a.n += r.hh; a.years++; }
      sh('alone', r.kinds.alone, r.hh); sh('single', r.kinds.single, r.hh); sh('three', r.kinds.three, r.hh);
      ['married', 'widowed', 'divorced', 'never'].forEach((x) => sh('ms-' + x, r.ms[x], adults));
      sh('church', r.church, adults); sh('drink', r.drink, adults);
      sh('young', r.n - adults, r.n); { let o = 0; for (let j = 13; j < 18; j++) o += r.age[j] + r.age[18 + j]; sh('old', o, r.n); } if (!r.f) sh('native', r.born, r.n);
      if (r.smoke >= 0) sh('smoke', r.smoke, adults);
    });
  });
  // The numbers. Rates per 1,000 people a year; shares of people counted once per year sampled (n and k averaged over the
  // years, so a person seen ten times is not ten people to the chance test).
  Object.keys(A).forEach((m) => Object.keys(A[m]).forEach((d) => {
    const a = A[m][d], how = (MEAS[m] || {}).how;
    a.towns = tabs.length;
    if (how === 'rate' || how === 'pool') a.v = a.py ? a.k / a.py * 1000 : NaN;
    else if (how === 'tfr') { let s = 0, any = 0; for (let i = 0; i < BANDS; i++) if (a.wy[i] > 0) { s += a.bb[i] / a.wy[i]; any = 1; } a.v = any ? 5 * s : NaN; a.n = a.wy.reduce((x, v) => x + v, 0); }
    else if (how === 'median') { if (a.cens) { a.v = kmMedian(a.vals, a.cens); a.n = a.vals.length + a.cens.length; } else { a.v = median(a.vals); a.n = a.vals.length; if (a.n >= 4) { const s = a.vals.slice().sort((x, y) => x - y); a.q = [s[Math.floor(a.n * 0.25)], s[Math.min(a.n - 1, Math.floor(a.n * 0.75))]]; } } }
    else if (how === 'ratio' || how === 'net') a.v = a.n > 0 ? a.k / a.n : NaN;
    else if (how === 'dir') a.v = a.n ? a.k / a.n : NaN;
    else if (how === 'peak') { a.k = a.mo ? a.mo.indexOf(Math.max.apply(null, a.mo)) : -1; a.v = a.n ? a.k : NaN; }
    else if (how === 'share') { if (m === 'dow-flat' && a.dw) { a.n = a.dw.reduce((x, v) => x + v, 0); a.k = Math.max.apply(null, a.dw); } if (m === 'name-top10' && a.pool) { a.k = 0; const one = !Object.keys(a.pool[1].m).length && !Object.keys(a.pool[1].f).length; if (one) a.pool[1] = a.pool[0]; /* (one town: its own ten, as before) */ [0, 1].forEach((h) => ['m', 'f'].forEach((sx) => { const A = a.pool[h][sx], B = a.pool[1 - h][sx]; Object.keys(A).sort((x, y) => A[y] - A[x] || (x < y ? -1 : 1)).slice(0, 10).forEach((fn) => { a.k += B[fn] || 0; }); })); if (one) a.k /= 2; } if ((m === 'wwork' || m === 'red' || m === 'name-same' || m === 'surname-top' || m === 'wid-f' || m === 'wid-m' || m === 'nm45-m' || m === 'nm45-f') && a.years) { const per = a.years / tabs.length; a.k = Math.round(a.k / per); a.n = Math.round(a.n / per); } a.v = a.n ? a.k / a.n : NaN; }
  }));
  // Life expectancy at birth (S7-D): an abridged period life table from each decade's pooled rates, both sexes and by
  // sex; a decade with fewer than 200 people-years in any band (the early years have nobody old) has no number.
  const decs = {}; Object.keys(A).forEach((m) => { if (/^mx-/.test(m)) Object.keys(A[m]).forEach((d) => { decs[d] = 1; }); });
  Object.keys(decs).forEach((d) => {
    const e = {}; ['m', 'f', 'b'].forEach((sx) => { const mx = MXB.map((b) => { const ks = sx === 'b' ? ['m', 'f'] : [sx]; let k = 0, py = 0; ks.forEach((s2) => { const a = A['mx-' + s2 + '-' + b] && A['mx-' + s2 + '-' + b][d]; if (a) { k += a.k; py += a.py; } }); return py >= 200 * ks.length ? k / py : NaN; }); e[sx] = lifeTable(mx); });
    (A.e0 = A.e0 || {})[d] = { v: e.b, n: 1, k: 0, towns: tabs.length };
    (A['e0-gap'] = A['e0-gap'] || {})[d] = { v: e.f - e.m, n: 1, k: 0, towns: tabs.length };
  });
  return A;
}
// mx per band (MXB) to life expectancy at birth: qx = n m / (1 + (n - ax) m), ax half the band (0.1 for babies), the
// last band open (Lx = lx / m).
function lifeTable(mx) {
  if (mx.some((v) => isNaN(v))) return NaN;
  let l = 1, T0 = 0;
  for (let j = 0; j < MXB.length; j++) {
    const m = mx[j];
    if (j === MXB.length - 1) { T0 += m > 0 ? l / m : l * 10; break; }
    const n = MXB[j + 1] - MXB[j], ax = j === 0 ? 0.1 : n / 2, q = Math.min(1, n * m / (1 + (n - ax) * m)), d = l * q;
    T0 += n * (l - d) + ax * d; l -= d;
  }
  return T0;
}

// ---------- the verdicts ----------
const pct = (x) => Math.round(x * 1000) / 10 + '%';
const fmt = (m, v) => {
  if (v == null || isNaN(v)) return 'no number';
  const how = (MEAS[m] || {}).how;
  if (how === 'rate' || how === 'pool') return (Math.round(v * 10) / 10) + ' per 1,000';
  if (m === 'jan1') return (Math.round(v * 365.25 * 100) / 100) + ' times a day\'s share';
  if (m === 'dow-flat') return (Math.round(v * 7 * 100) / 100) + ' times a seventh';
  if (how === 'peak') return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][v] || 'no month';
  if (how === 'share') return pct(v);
  if (how === 'net') return (v > 0 ? '+' : '') + pct(v);
  if (how === 'lt') return (Math.round(v * 10) / 10) + ' years';
  if (m === 'sav') return '$' + String(Math.round(v / 10) * 10).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' (1990 dollars)';
  if (how === 'median') return (Math.round(v * 10) / 10) + ' years';
  return String(Math.round(v * 100) / 100);
};
const DECW = (d) => d + 's';
function judgeRow(row, A, opts) {
  const sim = opts.sim, M = MEAS[row.m] || {}, out = { id: row.id, m: row.m, dec: row.dec, how: row.how, words: row.words, held: row.held, lo: row.lo, hi: row.hi, chk: row.chk, src: row.src, ref: row.ref };
  if (row.from > sim) return Object.assign(out, { verdict: 'SKIP', why: 'from SIM ' + row.from });
  if (row.how === 'direction') {
    const pts = []; for (let d = row.decs[0]; d <= row.decs[1]; d += 10) { const a = A[row.m] && A[row.m][d]; if (a && !isNaN(a.v) && (a.py > 0 || a.n > 0)) pts.push([d, a.v]); }
    out.pts = pts;
    if (pts.length < 3) return Object.assign(out, { verdict: 'SOFT', why: 'only ' + pts.length + ' decades of numbers' });
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) * (p[0] - mx), 0);
    out.v = slope;
    if (Math.sign(slope) === row.sign) return Object.assign(out, { verdict: 'OK' });
    // Which way a number went over the decades is not in doubt even where a decade's figure is unchecked: a wrong direction
    // fails (S1.2 review: with every row unchecked the check could never fail).
    return Object.assign(out, { verdict: row.known && !shipped(row.known) ? 'KNOWN' : 'FAIL' });
  }
  if (row.how === 'ceil') {
    let k = 0, n = 0, E = 0, real = 0; const by = A[row.m] || {};
    Object.keys(by).forEach((d) => { const t = row.top[d] != null ? row.top[d] : row.top[Math.max(1960, Math.min(2020, +d))]; k += by[d].k; n += by[d].n; E += t * by[d].n; real += t / 3 * by[d].n; out.towns = by[d].towns; });
    if (!n) return Object.assign(out, { verdict: 'SKIP', why: 'nobody to count' });
    out.k = k; out.n = n; out.v = k / n; out.E = E; out.hi = E / n; out.real = real / n;
    if (out.v <= out.hi) return Object.assign(out, { verdict: 'OK' });
    out.p = poisGE(k, E);
    if (out.p > P01) return Object.assign(out, { verdict: 'SOFT', why: 'could be chance (p ' + (Math.round(out.p * 1000) / 1000) + ')' });
    return Object.assign(out, M.soft ? { verdict: 'SOFT', why: 'no clean source', far: 1 } : { verdict: row.known && !shipped(row.known) ? 'KNOWN' : 'FAIL' });
  }
  const a = A[row.m] && A[row.m][row.dec];
  if (!a || isNaN(a.v)) return Object.assign(out, { verdict: 'SKIP', why: 'no numbers for the ' + DECW(row.dec) });
  out.v = a.v; out.k = a.k; out.n = a.n; out.py = a.py; out.towns = a.towns;
  if (a.q) out.q = a.q;
  // (S8-D) A median inside whose middle half spreads far wider or narrower than real life's.
  if (a.v >= row.lo && a.v <= row.hi && row.iqr && a.q && a.vals.length >= (row.minN || 0)) { const w = a.q[1] - a.q[0]; if (w < row.iqr[0] || w > row.iqr[1]) return Object.assign(out, { verdict: 'SOFT', why: 'the middle half spans ' + Math.round(w * 10) / 10 + ' years, real ' + row.iqr[0] + ' to ' + row.iqr[1] }); }
  if (a.v >= row.lo && a.v <= row.hi) return Object.assign(out, { verdict: 'OK' });
  // The peak month (S5-D): a month outside the band fails only when it beats the band's best month beyond chance.
  if (row.how === 'peak') {
    let best = 0; for (let i = row.lo; i <= row.hi; i++) best = Math.max(best, a.mo[i]);
    const top = a.mo[a.k], p = binGE(top, top + best, 0.5); out.p = p;
    return Object.assign(out, p <= P01 && a.n >= (row.minN || 0) ? { verdict: 'FAIL' } : { verdict: 'SOFT', why: 'could be chance (p ' + (Math.round(p * 1000) / 1000) + ')' });
  }
  // A rule (MEAS rule, S5-D): outside beyond chance fails whatever the figure's source.
  if (M.rule && row.how === 'share') {
    const low = a.v < row.lo, edge = low ? row.lo : row.hi, p = low ? binLE(a.k, a.n, edge) : binGE(a.k, a.n, edge);
    out.E = edge * a.n; out.p = p;
    return Object.assign(out, p <= P01 && a.n >= (row.minN || 0) ? { verdict: row.known && !shipped(row.known) ? 'KNOWN' : 'FAIL' } : { verdict: 'SOFT', why: p > P01 ? 'could be chance (p ' + (Math.round(p * 1000) / 1000) + ')' : 'a small group' });
  }
  // A rule (MEAS hard): outside is wrong whatever the chance or the figure's source.
  if (M.hard) return Object.assign(out, { verdict: row.known && !shipped(row.known) ? 'KNOWN' : 'FAIL', why: 'a rule' });
  const low = a.v < row.lo, edge = low ? row.lo : row.hi, width = row.hi - row.lo, dist = Math.abs(a.v - edge);
  let p = 1, size = 0;
  if (row.how === 'rate' || row.how === 'pool') { out.E = edge * a.py / 1000; p = low ? poisLE(a.k, out.E) : poisGE(a.k, out.E); size = a.py; }
  else if (row.how === 'tfr') { out.E = a.k * edge / a.v; p = low ? poisLE(a.k, out.E) : poisGE(a.k, out.E); size = a.py; }
  else if (row.how === 'share') { out.E = edge * a.n; p = low ? binLE(a.k, a.n, edge) : binGE(a.k, a.n, edge); size = a.n; }
  else if (row.how === 'median') { const cs = a.cens || [], above = a.vals.filter((v) => v >= edge).length + cs.filter((v) => v >= edge).length, below = a.vals.filter((v) => v < edge).length, nn = above + below; p = low ? binLE(above, nn, 0.5) : binLE(below, nn, 0.5); size = nn; }
  else if (row.how === 'ratio' || row.how === 'lt') { p = 0; size = a.n; }
  // A net rate: a normal tail, as if half the cohort came or went one by one (families move together, so no less than that).
  else if (row.how === 'net') { const z = dist * Math.sqrt(a.n) / 0.7; p = 0.5 * Math.exp(-0.717 * z - 0.416 * z * z); size = a.n; }
  out.p = p;
  const why = [];
  if (p > P01) why.push('could be chance (p ' + (Math.round(p * 1000) / 1000) + ')');
  if (dist < width / 4) why.push('close to the band');
  if (size < (row.minN || 0) || (M.minE && (out.E || 0) < M.minE)) why.push('a small group');
  // A figure written from memory may be a little off, not a whole band: an unchecked row fails once the town is outside it
  // by more than the band's own width (beyond chance, with enough people). Checked rows fail from a quarter of the width.
  if (!row.chk && !(p <= P01 && dist >= width && size >= (row.minN || 0))) why.push('unchecked figure');
  if (M.soft) why.push('no clean source');
  if (why.length) return Object.assign(out, { verdict: 'SOFT', why: why.join(', '), far: p <= P01 && dist >= width / 4 && size >= (row.minN || 0) ? 1 : 0 });
  return Object.assign(out, { verdict: row.known && !shipped(row.known) ? 'KNOWN' : 'FAIL' });
}
function judge(rows, A, opts) { return rows.map((r) => judgeRow(r, A, opts)); }
// One verdict in words: "FAIL 1970s divorces: town 1.1 per 1,000, real 2.8-5.6. About 560 expected across 40 towns, saw 131 (NCHS, ...)".
function words(r) {
  const nm = (MEAS[r.m] || {}).name || r.m;
  if (r.how === 'direction') return r.verdict + ' ' + r.words + ': ' + (r.pts || []).map((p) => DECW(p[0]) + ' ' + fmt(r.m, p[1])).join(', ') + (r.why ? ' (' + r.why + ')' : '') + (r.src ? ' (' + r.src + ')' : '');
  if (r.how === 'ceil') { const p1 = (x) => Math.round(x * 10000) / 100 + '%'; return r.verdict + ' ' + nm + ': ' + (r.v == null ? 'nobody counted' : p1(r.v) + ' of ' + (MEAS[r.m] || {}).of + ' (' + r.k + ' of ' + Math.round(r.n) + '), real about ' + p1(r.real) + ', ceiling ' + p1(r.hi)) + (r.why ? ' (' + r.why + ')' : '') + ' (' + r.src + ', ' + r.ref + ')'; }
  let s = r.verdict + ' ' + DECW(r.dec) + ' ' + nm + ': town ' + fmt(r.m, r.v) + ', real ' + fmt(r.m, r.lo) + ' to ' + fmt(r.m, r.hi);
  if (r.q) s += ', the middle half ' + Math.round(r.q[0] * 10) / 10 + ' to ' + Math.round(r.q[1] * 10) / 10;
  if (r.held) s += ' (the ' + DECW(r.held) + ' band, held)';
  if (r.verdict !== 'OK' && r.verdict !== 'SKIP') {
    if (r.E != null && (r.how === 'rate' || r.how === 'pool' || r.how === 'tfr')) s += '. About ' + Math.round(r.E) + ' expected across ' + r.towns + ' town' + (r.towns === 1 ? '' : 's') + ', saw ' + r.k;
    else if (r.E != null && r.how === 'share') s += '. About ' + Math.round(r.E) + ' of ' + r.n + ' expected, saw ' + r.k;
    else if (r.how === 'median') s += ' (' + r.n + ' counted)';
    if (r.why) s += ' (SOFT: ' + r.why + (r.far ? '; would fail once checked' : '') + ')';
    s += ' (' + r.src + ', ' + r.ref + ')';
    if (r.verdict === 'FAIL' && (MEAS[r.m] || {}).tail && r.v != null) s += (MEAS[r.m]).tail(r);
  }
  return s;
}

// ---------- the seam check (Y12) ----------
// The past records fewer of some small things on purpose (ST.coarse): [chance in the past, chance in play]. The
// simulation reads ST.THIN (sim5.js) itself since S1.2-C; this copy only stands in for code from before it.
const THIN0 = { arguments: [0.12, 0.5] };
const THIN = () => { const t = ST.THIN || {}, o = Object.assign({}, THIN0); Object.keys(t).forEach((k) => { o[{ argue: 'arguments' }[k] || k] = t[k]; }); return o; };
// A jump has a real-year reason when ST.WY names one in either stretch: a recession (econ below 0), the lockdown year, a
// day the whole country stopped. Only the measures listed here may lean on it.
const SEAM_OK = [{ m: 'out', wy: 'rec' }, { m: 'out-wk', wy: 'rec' }, { m: 'out-hs', wy: 'rec' }, { m: 'out-tr', wy: 'rec' }, { m: 'in', wy: 'rec' }, { m: 'jobslost', wy: 'rec' }, { m: 'deaths', wy: 'lockdown' }, { m: 'illnesses', wy: 'lockdown' }, { m: 'weddings', wy: 'lockdown' }];
const SEAMS = [['births', (Y) => Y.b], ['deaths', (Y) => Y.d], ['weddings', (Y) => Y.mar], ['divorces', (Y) => Y.div], ['fights', (Y) => Y.k.fights], ['burglaries', (Y) => Y.k.burglaries],
  ['drinkstart', (Y) => Y.k.drinkstart], ['in', (Y) => Y.in], ['out', (Y) => Y.out], ['jobslost', (Y) => Y.k.jobslost], ['illnesses', (Y) => Y.k.illnesses], ['rumors', (Y) => Y.k.rumors],
  ['feuds', (Y) => Y.k.feuds], ['arguments', (Y) => Y.k.arguments]].concat(
  // (S10-D) People moving away by reason: one that only fires in play, or only in the past, shows.
  ['wk', 'fm', 'hs', 'sp', 'ol', 'tr', 'sc', 'sv'].map((r) => ['out-' + r, (Y) => (Y.mo && Y.mo[r]) || 0]));
const SEAMW = { births: 'births', deaths: 'deaths', weddings: 'weddings', divorces: 'divorces', fights: 'fights', burglaries: 'burglaries', drinkstart: 'people starting to drink hard', in: 'people moving in', out: 'people moving away', jobslost: 'jobs lost', illnesses: 'illnesses', rumors: 'new stories going round', feuds: 'feuds started', arguments: 'arguments', 'out-wk': 'people leaving for work', 'out-fm': 'people leaving for family', 'out-hs': 'people leaving with nowhere to live', 'out-sp': 'people leaving after a split', 'out-ol': 'people leaving to be looked after', 'out-tr': 'people leaving after trouble', 'out-sc': 'people leaving for school', 'out-sv': 'people leaving for the service' };
const wyWhy = (y, key) => { const w = ST.WY(y); if (key === 'rec') return w.econ < 0 ? 'a recession in ' + y : null; if (key === 'lockdown') return w.plague || w.days.some((d) => d[4] === 'lockdown') ? 'the lockdown in ' + y : null; if (key === 'day') return w.days.length ? 'a day the country stopped in ' + y : null; return null; };
// The stretches: each town's last 10 years of the past, and its first 10 played years (the arrival year, half and half, is left out).
function seamCounts(tabs) {
  const S = {};
  SEAMS.forEach(([m]) => { S[m] = { kA: 0, pyA: 0, kB: 0, pyB: 0, yA: [], yB: [], towns: tabs.length }; });
  tabs.forEach((t) => {
    const a0 = t.arrive - 10, a1 = t.arrive - 1, b0 = t.arrive + 1, b1 = t.arrive + 10;
    Object.keys(t.Y).forEach((ys) => {
      const y = +ys, Y = t.Y[y], side = y >= a0 && y <= a1 ? 'A' : y >= b0 && y <= b1 ? 'B' : null; if (!side) return;
      SEAMS.forEach(([m, f]) => { const s = S[m]; s['k' + side] += f(Y) || 0; s['py' + side] += Y.py; if (s['y' + side].indexOf(y) < 0) s['y' + side].push(y); });
    });
  });
  return S;
}
function seamJudge(S, opts) {
  const thin = (opts && opts.thin) || THIN(), out = [];
  Object.keys(S).forEach((m) => {
    const s = S[m], th = thin[m] || [1, 1], r = { m: m, kA: s.kA, kB: s.kB, pyA: s.pyA, pyB: s.pyB, towns: s.towns };
    if (!th[0]) { out.push(Object.assign(r, { verdict: 'SKIP', why: 'not kept in the past' })); return; }
    const scale = th[1] / th[0], rA = s.pyA ? s.kA * scale / s.pyA : 0, rB = s.pyB ? s.kB / s.pyB : 0;
    r.rA = rA * 1000; r.rB = rB * 1000; r.scale = scale;
    if (s.kA + s.kB < 5) { out.push(Object.assign(r, { verdict: 'OK', why: 'too few to tell' })); return; }
    const jump = rA > 0 ? rB / rA - 1 : (rB > 0 ? Infinity : 0); r.jump = jump;
    // Given all of them, how many fell in play: binomial with the play stretch's share of the (scaled) people-years.
    const q = s.pyB / (s.pyB + s.pyA / scale), n = s.kA + s.kB, p = Math.min(1, 2 * Math.min(binGE(s.kB, n, q), binLE(s.kB, n, q)));
    r.p = p;
    // (S13-C: half for people leaving after a split. The past and play run the same code there (split, sim2.js): whoever moves out
    // leaves town only when no house, flat or parent has room, so it follows the empty homes of a few towns; the same towns
    // read 13% to 41% down in five runs, 1.3 a year against 0.8, with the divorces 5% to 19% down.)
    if (Math.abs(jump) <= (m === 'out-sp' ? 0.5 : 0.4) || p > P01) { out.push(Object.assign(r, { verdict: 'OK' })); return; }
    const ok = SEAM_OK.filter((x) => x.m === m).map((x) => s.yA.concat(s.yB).sort().map((y) => wyWhy(y, x.wy)).find((w) => w)).find((w) => w);
    if (ok) { out.push(Object.assign(r, { verdict: 'OK', why: 'explained by ' + ok })); return; }
    out.push(Object.assign(r, { verdict: 'FAIL' }));
  });
  return out;
}
function seamWords(r) {
  const per = (k, py, sc) => (py ? Math.round(k * (sc || 1) / (r.towns * 10) * 10) / 10 : 0);
  const a = per(r.kA, r.pyA, r.scale), b = per(r.kB, r.pyB);
  return r.verdict + ' seam ' + SEAMW[r.m] + ': ' + a + ' a year in a town in the last 10 years of the past' + (r.scale && r.scale !== 1 ? ' (the past keeps ' + Math.round(1 / r.scale * 100) + '% of them, counted up)' : '') + ', ' + b + ' a year in the first 10 played' +
    (r.jump != null && isFinite(r.jump) ? ' (' + (r.jump >= 0 ? 'up ' : 'down ') + Math.round(Math.abs(r.jump) * 100) + '%)' : '') + (r.why ? ' (' + r.why + ')' : '');
}
// The first-week burst: a kind with at least 5 in the first 7 played days over all towns and more than 4 times its
// usual week (days 30 to 364) fired on everyone at once. From S21-C chance is asked too, as in every other row: some 300 kinds
// are looked at, so 5 of something that comes once a week turns up in a kind or two by luck (askedmoney, leftstore and misheard
// did; the first weeks of 64 other towns had 0, 1 and 2 of them). One person's two count once, and it has to be rarer than one in a thousand.
function burstJudge(tabs) {
  const first = {}, mid = {}, who = {}, nxt = {};
  tabs.forEach((t) => { Object.keys(t.first).forEach((k) => { first[k] = (first[k] || 0) + t.first[k]; (who[k] = who[k] || []).push.apply(who[k], t.firstWho[k] || []); }); Object.keys(t.mid).forEach((k) => { mid[k] = (mid[k] || 0) + t.mid[k]; }); Object.keys(t.nxt || {}).forEach((k) => { nxt[k] = (nxt[k] || 0) + t.nxt[k] / (t.nxn || 1); }); });
  const out = [];
  Object.keys(first).forEach((k) => {
    if (k === 'anniv') return; // (the date of one death: a family at the grave together, the week it comes round)
    const week = SEASONAL[k] ? (nxt[k] || 0) / 3 : (mid[k] || 0) / (335 / 7);
    const w = who[k] || [], n = first[k] - (w.length - new Set(w).size);
    if (n >= 5 && n > 4 * week && poisGE(n, week) < 0.001) out.push({ k: k, verdict: 'FAIL', first: first[k], week: week, who: (who[k] || []).slice(0, 5) });
  });
  return out;
}
const burstWords = (b) => 'FAIL first week ' + b.k + ': ' + b.first + ' in the first 7 played days across the towns, about ' + (Math.round(b.week * 10) / 10) + (SEASONAL[b.k] ? ' in the same weeks of the years after.' : ' in a usual week later on.') + ' Fired on ' + b.who.join(', ') + '.';

// ---------- comparing with the last run ----------
function values(J) { const o = {}; J.forEach((r) => { if (r.v != null && !isNaN(r.v)) o[r.id] = r.v; }); return o; }
function moved(prev, now) {
  const lines = [];
  Object.keys(now).forEach((id) => { const a = prev[id], b = now[id]; if (a == null || !isFinite(a) || !isFinite(b)) return; const d = a ? (b - a) / Math.abs(a) : (b ? 1 : 0); if (Math.abs(d) > 0.1) lines.push(id + ': ' + (Math.round(a * 1000) / 1000) + ' -> ' + (Math.round(b * 1000) / 1000) + ' (' + (d > 0 ? 'up ' : 'down ') + Math.round(Math.abs(d) * 100) + '%)'); });
  return lines;
}

// ---------- the self-test (--self) ----------
function self() {
  const bad = [], want = (what, got, exp) => { if (got !== exp) bad.push(what + ': got ' + got + ', wanted ' + exp); };
  // The cohorts (S10-D): a made-up count of 1,000 at 10 to 14, of whom 250 leave and 20 die in the ten years, comes out at a
  // quarter gone at 20 to 24; one where nobody leaves is a whole band outside, and fails.
  {
    const mkT = (left) => { const a0 = new Array(36).fill(0), a1 = new Array(36).fill(0); a0[2] = 500; a0[20] = 500; a1[4] = 490 - left / 2; a1[22] = 490 - left / 2; const P = []; for (let i = 0; i < 20; i++) P.push({ b: ST.dnum(1997, 5, 1), d: ST.dnum(2015, 5, 1), arr: ST.dnum(1997, 5, 1) }); return { cen: [{ y: 2010, age: a0 }, { y: 2020, age: a1 }], P: P }; };
    const g = cohorts(mkT(250))[2010][4], rate = (g[1] - (g[0] - g[2])) / g[0]; want('a quarter gone at 20 to 24', Math.abs(rate + 0.25) < 0.005, true);
    const r24 = rowsFrom(D.REAL).find((r) => r.m === 'cohort-20-24' && r.dec === 2010), t0 = (left) => ({ seed: 1, founded: 1966, Y: {}, afm: {}, cen: [], first: {}, firstW: [], coh: cohorts(mkT(left)) });
    want('nobody leaving at 20 to 24', judgeRow(r24, aggregate([t0(0)]), { sim: 17 }).verdict, 'FAIL'); want('a quarter leaving at 20 to 24', judgeRow(r24, aggregate([t0(250)]), { sim: 17 }).verdict, 'OK');
  }
  const row = (o) => Object.assign({ m: 'div', dec: 1980, lo: 3.8, hi: 6.5, chk: 1, from: 6, how: 'rate', minN: 2000, src: 'NCHS', ref: 'test', id: 'div-1980' }, o);
  const A = (py, k) => ({ div: { 1980: { v: k / py * 1000, k: k, py: py, n: 0, towns: 40 } } });
  // Half the band's bottom over 40 towns: FAIL. Inside: OK. 10% under with a tiny group: SOFT. A later stage: SKIP.
  want('divorce 50% under the band', judgeRow(row(), A(130000, Math.round(130 * 1.9)), { sim: 6 }).verdict, 'FAIL');
  want('divorce inside the band', judgeRow(row(), A(130000, 130 * 5), { sim: 6 }).verdict, 'OK');
  want('divorce 10% under, tiny group', judgeRow(row(), A(800, 3), { sim: 6 }).verdict, 'SOFT');
  want('a row from SIM 99', judgeRow(row({ from: 99 }), A(130000, 10), { sim: 6 }).verdict, 'SKIP');
  want('an unchecked figure a little outside is soft', judgeRow(row({ chk: 0 }), A(130000, Math.round(130 * 1.9)), { sim: 6 }).verdict, 'SOFT');
  want('an unchecked figure a whole band outside fails', judgeRow(row({ chk: 0 }), A(130000, Math.round(130 * 0.6)), { sim: 6 }).verdict, 'FAIL');
  want('a known fault waits for its stage', judgeRow(row({ known: 'S7' }), A(130000, Math.round(130 * 1.9)), { sim: 6 }).verdict, shipped('S7') ? 'FAIL' : 'KNOWN');
  // Direction: divorce falling through the 1970s fails the rise row.
  const dir = { id: 'div-rise', m: 'div', how: 'direction', decs: [1960, 1980], sign: 1, chk: 1, from: 6 };
  const AD = { div: { 1960: { v: 4, py: 1e5, n: 0 }, 1970: { v: 3, py: 1e5, n: 0 }, 1980: { v: 2.5, py: 1e5, n: 0 } } };
  want('divorce falling in the 1970s', judgeRow(dir, AD, { sim: 6 }).verdict, 'FAIL');
  AD.div[1980].v = 5; AD.div[1970].v = 4.5; AD.div[1960].v = 2;
  want('divorce rising to the 1980s', judgeRow(dir, AD, { sim: 6 }).verdict, 'OK');
  // A share and a median.
  want('a share far over its band', judgeRow({ id: 'alone-1990', m: 'alone', dec: 1990, lo: 0.2, hi: 0.3, chk: 1, from: 6, how: 'share', minN: 200 }, { alone: { 1990: { v: 0.5, k: 2000, n: 4000 } } }, { sim: 6 }).verdict, 'FAIL');
  const ages = []; for (let i = 0; i < 400; i++) ages.push(30 + (i % 5));
  want('a median far over its band', judgeRow({ id: 'afm-m-1970', m: 'afm-m', dec: 1970, lo: 21.8, hi: 24.6, chk: 1, from: 6, how: 'median', minN: 30 }, { 'afm-m': { 1970: { v: median(ages), vals: ages, n: 400 } } }, { sim: 6 }).verdict, 'FAIL');
  // A yardstick row with a measure nobody knows stops the run.
  let threw = false; try { rowsFrom([{ m: 'divorse', dec: 1980, lo: 1, hi: 2, chk: 0 }]); } catch (e) { threw = /divorse/.test(e.message); }
  want('an unknown measure name', threw, true);
  // Every yardstick row has a measure life.js knows.
  try { rowsFrom(D.REAL); } catch (e) { bad.push(e.message); }
  // The seam: a 60% jump with no reason fails; the same in jobs lost with a recession year in a stretch is explained.
  const fake = (m, yA) => ({ [m]: { kA: 500, pyA: 100000, kB: 800, pyB: 100000, yA: yA, yB: [2027, 2028], towns: 40 } });
  want('a 60% jump with no reason', seamJudge(fake('fights', [2017, 2018]), { thin: {} })[0].verdict, 'FAIL');
  want('a 60% jump in a recession', seamJudge(fake('jobslost', [2008, 2009]), { thin: {} })[0].verdict, 'OK');
  want('a 10% move', seamJudge({ fights: { kA: 500, pyA: 100000, kB: 550, pyB: 100000, yA: [2017], yB: [2027], towns: 40 } }, { thin: {} })[0].verdict, 'OK');
  // A kind the past keeps a quarter of reads the same once counted up.
  want('a thinned kind counted up', seamJudge({ arguments: { kA: 120, pyA: 100000, kB: 500, pyB: 100000, yA: [2017], yB: [2027], towns: 40 } }, { thin: { arguments: [0.12, 0.5] } })[0].verdict, 'OK');
  // The first week: 30 fights in the first 7 days against 2 a week later fails, and names who.
  const bt = burstJudge([{ first: { fight: 30, birth: 2 }, firstWho: { fight: ['A B (town 1)'] }, mid: { fight: 96, birth: 100 } }]);
  want('a first-week burst', bt.length === 1 && bt[0].k === 'fight' && bt[0].who.length === 1, true);
  want('a burst of a rare kind, and one that is only chance', burstJudge([{ first: { a: 5, b: 8 }, firstWho: {}, mid: { a: 48, b: 48 } }]).map((b) => b.k).join(), 'b');
  // The calendar (S5-D): a town with every birth in March fails the peak month; 40% of people's news on January 1 fails
  // jan1; every wedding on a Saturday fails wsat; a flat-enough week passes dow-flat.
  {
    const R = rowsFrom(D.REAL), get = (id) => R.find((r) => r.id === id), tab = (y, cal) => ({ seed: 1, founded: 1900, Y: { [y]: Object.assign({ py: 300, k: {}, wy: new Array(BANDS).fill(0), bb: new Array(BANDS).fill(0) }, { cal: cal }) }, afm: {}, cen: [], nb: {} });
    const z = (n) => new Array(n).fill(0), cal = (o) => Object.assign({ bm: z(12), bw: z(7), wm: z(12), wd: z(7), dm: z(12), fm: z(12), xm: z(12), pe: 0, j1: 0, dw: z(7) }, o);
    const mar = z(12); mar[2] = 2000;
    want('every birth in March', judgeRow(get('bmo-peak-1990'), aggregate([tab(1995, cal({ bm: mar }))]), { sim: 11 }).verdict, 'FAIL');
    const sum = z(12); sum[7] = 300; sum.forEach((v, i) => { if (i !== 7) sum[i] = 160; });
    want('births peaking in August', judgeRow(get('bmo-peak-1990'), aggregate([tab(1995, cal({ bm: sum }))]), { sim: 11 }).verdict, 'OK');
    want('40% of the news on January 1', judgeRow(get('jan1-1990'), aggregate([tab(1995, cal({ pe: 10000, j1: 4000 }))]), { sim: 11 }).verdict, 'FAIL');
    want('January 1 a day like the others', judgeRow(get('jan1-1990'), aggregate([tab(1995, cal({ pe: 36525, j1: 100 }))]), { sim: 11 }).verdict, 'OK');
    const sat = z(7); sat[6] = 900;
    want('every wedding on a Saturday', judgeRow(get('wsat-1990'), aggregate([tab(1995, cal({ wd: sat }))]), { sim: 11 }).verdict, 'FAIL');
    want('a busy Monday', judgeRow(get('dow-flat-2020'), aggregate([tab(2027, cal({ dw: [1000, 2000, 1000, 1000, 1000, 1000, 1000] }))]), { sim: 11 }).verdict, 'FAIL');
    want('a flat week', judgeRow(get('dow-flat-2020'), aggregate([tab(2027, cal({ dw: [1000, 1010, 990, 1000, 1005, 995, 1000] }))]), { sim: 11 }).verdict, 'OK');
  }
  // Who dies (S7-D, Y4): a town whose men live as long as its women fails the gap; a band with only 3 expected deaths
  // (a tiny group) is soft however far out it is.
  {
    const R = rowsFrom(D.REAL), get = (id) => R.find((r) => r.id === id);
    want('men living as long as women', judgeRow(get('e0-gap-2010'), { 'e0-gap': { 2010: { v: 0.2, n: 1, k: 0, towns: 40 } } }, { sim: 13 }).verdict, 'FAIL');
    want('women outliving men by five years', judgeRow(get('e0-gap-2010'), { 'e0-gap': { 2010: { v: 5, n: 1, k: 0, towns: 40 } } }, { sim: 13 }).verdict, 'OK');
    const r55 = get('mx-m-55-2010'), py = 3 / r55.lo * 1000;
    want('a band with 3 expected deaths', judgeRow(r55, { 'mx-m-55': { 2010: { v: 0, k: 0, py: py, n: 0, towns: 40 } } }, { sim: 13 }).verdict, 'SOFT');
    want('a band with 300 expected deaths and none', judgeRow(r55, { 'mx-m-55': { 2010: { v: 0, k: 0, py: py * 100, n: 0, towns: 40 } } }, { sim: 13 }).verdict, 'FAIL');
  }
  // When people marry and retire, and the rare lives (S8-D, Y5 and Y6): a town whose women always marry at 21 fails the
  // decades that should differ; one whose median is right but whose middle half is three times too wide is soft; men
  // stopping at 63 in every decade fail the direction; 2% of babies with a father over 70 fails, none never does.
  {
    const R = rowsFrom(D.REAL), get = (id) => R.find((r) => r.id === id), flat = (v, w) => { const o = []; for (let i = 0; i < 400; i++) o.push(v + ((i % 9) - 4) / 4 * w); return o; };
    const med = (m, dec, vals) => { const s = vals.slice().sort((a, b) => a - b); return { [m]: { [dec]: { v: median(vals), vals: vals, n: vals.length, q: [s[100], s[300]] } } }; };
    want('women marrying at 21 in the 1960s', judgeRow(get('afm-f-1960'), med('afm-f', 1960, flat(21, 2.5)), { sim: 14 }).verdict, 'OK');
    want('women still marrying at 21 in the 2020s', judgeRow(get('afm-f-2020'), med('afm-f', 2020, flat(21, 2.5)), { sim: 14 }).verdict, 'FAIL');
    want('a median inside with a middle half three times too wide', judgeRow(get('afm-f-1960'), med('afm-f', 1960, flat(21, 14)), { sim: 14 }).verdict, 'SOFT');
    const ret = {}; [1960, 1970, 1980, 1990, 2000, 2010, 2020].forEach((d) => { ret[d] = { v: 63, n: 100 }; });
    want('men stopping at 63 in every decade', judgeRow(R.find((r) => r.id === 'ret-fall'), { ret: ret }, { sim: 14 }).verdict, 'FAIL');
    want('fathers over 70 at one birth in fifty', judgeRow(get('rare-dad70'), { 'rare-dad70': { 1990: { k: 60, n: 3000 } } }, { sim: 14 }).verdict, 'FAIL');
    want('no fathers over 70 at all', judgeRow(get('rare-dad70'), { 'rare-dad70': { 1990: { k: 0, n: 3000 } } }, { sim: 14 }).verdict, 'OK');
  }
  // The second round: a row truly out (births a quarter over the band) is out over 80 towns as over 40; a row that was chance goes;
  // a seam FAIL, a burst, a wrong direction or a fourth row means no second round; a seam that fails over the 80 counts.
  {
    const mk = (id, a) => judgeRow(row({ id: id }), a, { sim: 6 }), hi = row().hi, bad40 = Math.round(130 * 1.9), near = A(260000, Math.round(260000 * hi / 1000 * 1.03));
    const res = () => { const J = [mk('true', A(130000, bad40)), mk('luck', A(130000, bad40))]; return { J: J, fails: 2, counts: { FAIL: 2, SOFT: 0 } }; };
    let r = res(), out = mayAsk(r); want('two rows out may be asked again', out.length, 2);
    let ls = settle(r, out, [mk('true', A(260000, bad40 * 2)), mk('luck', near)], [], [], 80);
    want('a planted fault still fails over 80 towns', r.J[0].verdict + ' ' + r.fails, 'FAIL 1'); want('a row out by chance goes', r.J[1].verdict, 'SOFT');
    want('the second round is said', !!r.second && r.second.kept === 1 && r.second.let === 1 && ls.length === 2, true);
    r = res(); r.fails = 3; want('a seam FAIL is never asked again', mayAsk(r).length, 0);
    r = res(); r.J.push(Object.assign(mk('x', A(130000, bad40)), { how: 'direction' })); r.fails = 3; want('nor is a wrong direction', mayAsk(r).length, 0);
    r = res(); r.J.push(mk('c', A(130000, bad40)), mk('d', A(130000, bad40))); r.fails = 4; want('four rows out is not chance', mayAsk(r).length, 0);
    r = res(); r.J.shift(); r.fails = 1; settle(r, mayAsk(r), [mk('luck', near)], seamJudge(fake('fights', [2017, 2018]), { thin: {} }), [], 80); want('a seam that fails over the 80 counts', r.fails, 1);
  }
  // Chance: the tails add up.
  want('Poisson tails', Math.abs(poisLE(4, 4) + poisGE(5, 4) - 1) < 1e-9, true);
  want('binomial tails', Math.abs(binLE(3, 10, 0.3) + binGE(4, 10, 0.3) - 1) < 1e-9, true);
  bad.forEach((b) => console.log('FAIL life.js --self: ' + b));
  console.log(bad.length ? 'life.js --self: ' + bad.length + ' problem(s)' : 'life.js --self: ok (verdicts, the second round, directions, the seam, the first week, the calendar, who dies, when people marry and retire, rare lives, chance)');
  return bad.length === 0;
}

// ---------- the second round ----------
// Which rows of a full run may be asked again over 80 towns: three or fewer, and nothing else wrong. A wrong direction, a
// jump at the seam or a first-week burst counts in res.fails and is never in this list, so with one of those there is no
// second round at all.
const mayAsk = (res) => { const out = res.J.filter((r) => r.verdict === 'FAIL' && r.how !== 'direction'); return !out.length || out.length > 3 || out.length !== res.fails ? [] : out; };
// The verdicts over all the towns together: a row is let go only when it is inside, or within chance, over all of them; the
// same rule and the same odds as before, with twice the evidence. The seam and the first week are judged over all of them
// too, and one that fails there counts. Changes res, returns the lines to print.
function settle(res, out, J, SJ, B, towns) {
  const ls = [], ids = {}, w = 'Over ' + towns + ' towns: '; let kept = 0; out.forEach((r) => { ids[r.id] = 1; });
  out.forEach((r) => {
    const n = J.find((x) => x.id === r.id); ls.push(w + words(n)); if (n.verdict !== 'OK' && n.verdict !== 'SOFT') { kept++; return; }
    r.verdict = 'SOFT'; r.why = 'chance: not so over ' + towns + ' towns'; r.far = 0; res.fails--; res.counts.FAIL--; res.counts.SOFT++;
  });
  const sm = SJ.filter((r) => r.verdict === 'FAIL'); sm.forEach((r) => ls.push(w + seamWords(r))); B.forEach((b) => ls.push(w + burstWords(b))); res.fails += sm.length + B.length;
  const nw = J.filter((r) => r.verdict === 'FAIL' && !ids[r.id]); if (nw.length) ls.push('Not counted, for they were not out over the first towns, but out over ' + towns + ': ' + nw.map((r) => r.id).join(', ') + '.');
  res.second = { asked: out.length, let: out.length - kept, kept: kept, seam: sm.length + B.length, towns: towns }; return ls;
}
// --plant id=x: a fault put in on purpose, to see that it is caught: that row's band is moved x times as high, so the
// towns are truly outside it.
const planted = (rows) => { const s = arg('--plant'); if (!s) return rows; const [id, x] = s.split('='), r = rows.find((q) => q.id === id); if (!r || r.lo == null || !(+x > 0)) throw new Error('--plant: no such row ' + s); r.lo *= +x; r.hi *= +x; return rows; };

// ---------- running ----------
function runSeeds(seeds, years) { return seeds.map((s) => playTown(s, years)); }
let TUNEARG = null; // set by runParallel's caller (tests/tune.js) or --tune: passed on to every town process
function runParallel(seeds, years, jobs, tune) {
  if (tune !== undefined) TUNEARG = tune;
  const { spawn } = require('child_process');
  return new Promise((resolve, reject) => {
    const parts = []; for (let i = 0; i < jobs; i++) parts.push([]);
    seeds.forEach((s, i) => parts[i % jobs].push(s));
    const tabs = []; let left = 0, failed = null;
    parts.filter((p) => p.length).forEach((p) => {
      left++;
      const ch = spawn(process.execPath, [__filename, '--child', p.join(','), '--years', String(years)].concat(TUNEARG ? ['--tune', TUNEARG] : []), { stdio: ['ignore', 'pipe', 'inherit'] });
      let buf = '';
      ch.stdout.on('data', (d) => { buf += d; });
      ch.on('close', (code) => {
        if (code !== 0) failed = failed || new Error('a town process stopped (seeds ' + p.join(',') + ')');
        else buf.split('\n').forEach((l) => { if (l[0] === '{') tabs.push(JSON.parse(l)); });
        if (--left === 0) { if (failed) reject(failed); else resolve(tabs.sort((a, b) => a.seed - b.seed)); }
      });
    });
  });
}
function report(tabs, opts) {
  const rows = planted(rowsFrom(D.REAL)), A = aggregate(tabs), J = judge(rows, A, opts);
  const count = (v) => J.filter((r) => r.verdict === v).length;
  let fails = 0;
  if (!opts.seamOnly) {
    console.log('The real-life check: ' + tabs.length + ' towns (seeds ' + tabs.map((t) => t.seed).join(', ') + '), each with its past and ' + opts.years + ' played years, judged as SIM ' + opts.sim + (opts.sim !== ST.SIM ? ' (ST.SIM is ' + ST.SIM + ')' : '') + '.');
    // The table: one line a measure, its decades in a row.
    const ms = []; J.forEach((r) => { if (ms.indexOf(r.m) < 0) ms.push(r.m); });
    ms.forEach((m) => {
      const lv = J.filter((r) => r.m === m && r.how !== 'direction'), dr = J.filter((r) => r.m === m && r.how === 'direction');
      const cell = (r) => r.how === 'ceil' ? r.verdict + (r.v == null ? '' : ' ' + r.k + ' of ' + Math.round(r.n) + ', at most ' + Math.round(r.E * 10) / 10) : DECW(r.dec).slice(2) + ' ' + r.verdict + (r.v != null && !isNaN(r.v) ? ' ' + fmt(m, r.v).replace(' per 1,000', '').replace(' years', '').replace(' (1990 dollars)', '') : '');
      console.log(('  ' + ((MEAS[m] || {}).name || m)).padEnd(40).slice(0, 40) + ' ' + lv.map(cell).join(' | ') + (dr.length ? ' | dir ' + dr.map((r) => r.verdict).join('/') : ''));
    });
    J.filter((r) => opts.all ? r.verdict !== 'SKIP' : r.verdict === 'FAIL' || r.verdict === 'KNOWN' || (r.verdict === 'SOFT' && r.far)).forEach((r) => console.log(words(r)));
    fails += count('FAIL');
    console.log('Rows: ' + count('OK') + ' OK, ' + count('SOFT') + ' SOFT (' + J.filter((r) => r.verdict === 'SOFT' && r.far).length + ' of them would fail once their figure is checked), ' + count('FAIL') + ' FAIL, ' + count('KNOWN') + ' KNOWN, ' + count('SKIP') + ' SKIP. ' + D.REAL.filter((r) => !r.chk).length + ' of ' + D.REAL.length + ' yardstick rows are still unchecked.');
    if (opts.sim < 6 && count('SKIP') === J.length) console.log('(Every row waits for SIM 6, the stage that tunes the town: run with --sim 6 to see them now.)');
  }
  const SJ = seamJudge(seamCounts(tabs)), B = burstJudge(tabs);
  console.log('The seam check: the last 10 years of the past against the first 10 played, ' + tabs.length + ' towns.');
  SJ.forEach((r) => { if (opts.all || r.verdict !== 'OK' || Math.abs(r.jump || 0) > 0.25) console.log(seamWords(r)); });
  B.forEach((b) => console.log(burstWords(b)));
  const sf = SJ.filter((r) => r.verdict === 'FAIL').length + B.length;
  console.log('Seam: ' + SJ.filter((r) => r.verdict === 'OK').length + ' OK, ' + sf + ' FAIL (' + B.length + ' in the first week).');
  fails += sf;
  return { J, SJ, B, fails, counts: { OK: count('OK'), SOFT: count('SOFT'), FAIL: count('FAIL'), KNOWN: count('KNOWN'), SKIP: count('SKIP') } };
}
function save(res, tabs, opts) {
  const now = new Date(), stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const o = { date: now.toISOString(), sim: ST.SIM, judgedAs: opts.sim, seeds: tabs.map((t) => t.seed), years: opts.years, counts: res.counts, values: values(res.J), seam: res.SJ.map((r) => ({ m: r.m, rA: r.rA, rB: r.rB, verdict: r.verdict })), burst: res.B, verdicts: res.J.map((r) => ({ id: r.id, verdict: r.verdict, v: r.v })) };
  const dir = path.join(__dirname, 'life-runs'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, stamp + '.json'), JSON.stringify(o, null, 1));
  return o;
}

module.exports = { MEAS, DIRS, rowsFrom, aggregate, judge, judgeRow, words, seamCounts, seamJudge, burstJudge, watch, playTown, finish, newCount, self, runParallel,
  begin: (seed) => { watch(); cur = newCount(seed); }, end: (T) => { const c = cur; cur = null; c.start = c.start == null ? T.day : c.start; return finish(T, c); } };

// --tune key=value (S1.2-C, tests/tune.js): set one tuning value in this process before any town is founded. A key of
// ST.TUNE takes a number (or a JSON list); a year curve of D.ERA (divx, wedx, birthx, leavex) takes a factor its whole
// curve is multiplied by ("divx=1.2"), or "divx@1980=1.5" for one anchor row. Never in the app.
function applyTune(spec) {
  if (!spec) return;
  const m = /^([\w.]+)(?:@(\d+))?=(.+)$/.exec(spec); if (!m) throw new Error('--tune wants key=value, not ' + spec);
  const k = m[1], v = JSON.parse(m[3]);
  // A table key (S7-D: illM, rows [x, factor]) given one number scales every row's factor by it; given a list, replaces it.
  if (ST.TUNE[k] && Array.isArray(ST.TUNE[k].v) && typeof v === 'number') { ST.TUNE[k].v = ST.TUNE[k].v.map((r) => [r[0], r[1] * v].concat(r.slice(2))); return; }
  if (ST.TUNE[k]) { ST.TUNE[k].v = v; return; }
  const rows = D.ERA.filter(([, r]) => typeof r[k] === 'number'); if (!rows.length) throw new Error('--tune: ' + k + ' is neither an ST.TUNE key nor a year curve');
  rows.forEach(([y, r]) => { if (!m[2] || +m[2] === y) r[k] = m[2] ? v : r[k] * v; });
  if (ST.WYreset) ST.WYreset();
}
module.exports.applyTune = applyTune;

if (MAIN) {
  if (has('--self')) process.exit(self() ? 0 : 1);
  applyTune(arg('--tune')); TUNEARG = arg('--tune') || null;
  // --same: the counting changes nothing. Seed 7 founded and given 8 years of past and 1 played year, first with no
  // hooks of this file, then counted: the two saves must be the same to the byte (tests/real.js runs it).
  if (has('--same')) {
    const once = (count) => { if (count) { watch(); cur = newCount(7); } try { const T = ST.newTown(7, ST.realDay(2026, 11, 13)); ST.coarse = true; try { ST.runTo(T.day + 8 * 365); } finally { ST.coarse = false; } cur && (cur.start = T.day); ST.runTo(T.day + 365); return ST.fp(ST.pack()); } finally { cur = null; } };
    const a = once(false), b = once(true);
    console.log(a === b ? 'life.js --same: counting the town changes nothing (' + a + ')' : 'FAIL life.js --same: the town counted by life.js differs from the same town left alone (' + a + ' / ' + b + ')');
    process.exit(a === b ? 0 : 1);
  }
  const years = +arg('--years', 10);
  if (has('--child')) {
    const seeds = arg('--child').split(',').map(Number);
    seeds.forEach((s) => { process.stdout.write(JSON.stringify(playTown(s, years)) + '\n'); });
    process.exit(0);
  }
  const quick = has('--quick'), seeds = arg('--seeds') ? arg('--seeds').split(',').map(Number) : quick ? [3, 7, 11] : Array.from({ length: 40 }, (_, i) => i + 1);
  const jobs = Math.max(1, Math.min(+arg('--jobs', Math.min(8, require('os').cpus().length)), seeds.length));
  const opts = { sim: +arg('--sim', ST.SIM), years: years, all: has('--all'), seamOnly: has('--seam') };
  const t0 = Date.now();
  (jobs > 1 ? runParallel(seeds, years, jobs) : Promise.resolve(runSeeds(seeds, years))).then((tabs) => {
    const res = report(tabs, opts);
    // Some 470 rows are each asked at one in a hundred, so a draw of towns now and then has one row out by chance. A full run
    // with three or fewer rows out and nothing else wrong asks those rows of 40 more towns (seeds 41 to 80), all 80 together:
    // what is really wrong shows more plainly over 80, what was chance goes (S20-S21 review). A wrong direction stays wrong.
    const out = mayAsk(res); if (arg('--seeds') || quick || opts.seamOnly || !out.length) return [res, tabs];
    console.log('SECOND ROUND: ' + out.length + (out.length === 1 ? ' row is' : ' rows are') + ' out over the first ' + tabs.length + ' towns. Asking ' + tabs.length + ' more towns.');
    const more = seeds.map((s) => s + 40);
    return (jobs > 1 ? runParallel(more, years, jobs) : Promise.resolve(runSeeds(more, years))).then((t2) => {
      const all = tabs.concat(t2);
      settle(res, out, judge(planted(rowsFrom(D.REAL)), aggregate(all), opts), seamJudge(seamCounts(all)), burstJudge(all), all.length).forEach((l) => console.log(l));
      return [res, tabs];
    });
  }).then(([res, tabs]) => {
    const o = save(res, tabs, opts);
    if (has('--prev')) {
      const f = arg('--prev') || path.join(__dirname, 'life-last.json');
      if (!fs.existsSync(f)) console.log('No earlier run to compare with (' + path.relative(process.cwd(), f) + ').');
      else { const p = JSON.parse(fs.readFileSync(f, 'utf8')), ls = moved(p.values || {}, o.values); console.log('Moved more than 10% since ' + (p.date || '').slice(0, 10) + ' (SIM ' + p.sim + '): ' + (ls.length ? '\n  ' + ls.join('\n  ') : 'nothing.')); }
    }
    if (has('--write')) { fs.writeFileSync(path.join(__dirname, 'life-last.json'), JSON.stringify(o, null, 1) + '\n'); console.log('Wrote tests/life-last.json.'); }
    if (res.second) console.log('A SECOND ROUND WAS USED: ' + res.second.asked + (res.second.asked === 1 ? ' row was' : ' rows were') + ' out over the first ' + tabs.length + ' towns, ' + res.second.let + ' of them not so over ' + res.second.towns + ' (chance), ' + res.second.kept + ' still out.');
    console.log('life.js: ' + (res.fails ? res.fails + ' FAIL' : 'no FAIL') + (res.second ? ' after a second round' : '') + ' (' + Math.round((Date.now() - t0) / 1000) + ' s, ' + jobs + ' process' + (jobs === 1 ? '' : 'es') + ').');
    process.exit(res.fails ? 1 : 0);
  }).catch((e) => { console.log('FAIL life.js: ' + (e && e.stack || e)); process.exit(1); });
}
