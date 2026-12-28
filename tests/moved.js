// What moved, in the release notes (S1.2-C, Y89). Founds seeds 1-10, plays each 5 live years and writes one fixed set
// of numbers per seed and their mean to moved.json (a release file, never in the repo). build.yml's job `moved` compares
// it with the previous release's and writes every number that moved more than a fifth into the release description,
// under "Towns in this build". A number is "on purpose" when a commit since the last release carries a line
// "Moved-on-purpose: births, divorces, ..." naming it (by its key or its words).
//   node tests/moved.js [--out moved.json] [--seeds 1,2] [--years 5] [--jobs n]
//   node tests/moved.js --compare old.json new.json [--purpose "births, divorces"]   the release-note lines (markdown)
//   node tests/moved.js --self      its own self-test: two made-up files (run by check.js)
// Nothing here rolls the town's dice beyond playing the towns; it never writes the town.
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ARGS = process.argv.slice(2), has = (a) => ARGS.indexOf(a) >= 0, arg = (a, d) => { const i = ARGS.indexOf(a); return i >= 0 && ARGS[i + 1] != null ? ARGS[i + 1] : d; };

// The numbers, in a fixed order. how: 'n' a count or amount; 'one' a "1 in n" figure (lower n is more often).
// words: how the line names it (and how a Moved-on-purpose line may name it).
const KEYS = [
  { k: 'people', words: 'People living here' },
  { k: 'births', words: 'Births' },
  { k: 'deaths', words: 'Deaths' },
  { k: 'weddings', words: 'Weddings' },
  { k: 'divorces', words: 'Divorces' },
  { k: 'savings', words: 'Median savings', money: true },
  { k: 'shops', words: 'Shops open' },
  { k: 'budget', words: 'Town budget cash', money: true },
  { k: 'cases', words: 'Police cases' },
  { k: 'wrong', words: 'Wrong convictions', how: 'one' },
  { k: 'drinkers', words: 'Heavy drinkers' },
  { k: 'red', words: 'Homes in debt' },
  { k: 'feuds', words: 'Feuds' },
  { k: 'in', words: 'Moves in' },
  { k: 'out', words: 'Moves out' },
  { k: 'lifeOK', words: 'Real-life rows inside their band' },
  { k: 'lifeSOFT', words: 'Real-life rows a little off' },
  { k: 'lifeFAIL', words: 'Real-life rows failing' },
  // The story report card (S1.3-B, Y77; tests/story.js): the share of each subject's items that pass, in percent.
  { k: 'gLives', words: 'Story grade, lives (% passing)' },
  { k: 'gCauses', words: 'Story grade, causes (% passing)' },
  { k: 'gPayoffs', words: 'Story grade, payoffs (% passing)' },
  { k: 'gRepeats', words: 'Story grade, repeats (% passing)' }
];

// ---------- one town ----------
function oneTown(seed, years) {
  const LIFE = require('./life.js'), ST = global.ST;
  const tab = LIFE.playTown(seed, years), T = ST.T, day0 = T.start;
  // The story report card's grades of the played town (lives, causes, payoffs, the paper's repeats since the start).
  ['view', 'view2', 'words'].forEach((f) => require('../src/' + f + '.js'));
  const G = require('./story.js').gradeTown(ST, T, day0);
  const live = T.live.map(ST.P), cnt = (k) => T.E.filter((e) => e.k === k && e.d >= day0).length;
  const sav = T.H.filter((h) => !h.gone && h.m.length).map((h) => h.sav).sort((a, b) => a - b);
  const cases = T.cases.filter((c) => c.d >= day0 && c.k !== 'claim'), guilty = cases.filter((c) => c.verdict === 1), wrong = guilty.filter((c) => c.wrong);
  const Ys = Object.keys(tab.Y).map(Number).filter((y) => y >= ST.year(day0));
  const sumY = (f) => Ys.reduce((a, y) => a + (tab.Y[y][f] || 0), 0);
  return {
    seed: seed,
    n: {
      people: live.length, births: cnt('birth'), deaths: cnt('death'), weddings: cnt('wedding'), divorces: cnt('divorce'),
      savings: sav.length ? Math.round(sav[sav.length >> 1]) : 0,
      shops: T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill').length,
      budget: Math.round(T.bud.cash), cases: cases.length, guilty: guilty.length, wrongN: wrong.length,
      drinkers: live.filter((p) => p.drink >= 2).length, red: sav.filter((v) => v < 0).length,
      feuds: live.reduce((a, p) => a + Object.keys(p.r).filter((k) => p.r[k][4]).length, 0) / 2,
      in: sumY('in'), out: sumY('out'),
      gLives: G.lives, gCauses: G.causes, gPayoffs: G.payoffs, gRepeats: G.repeats
    },
    tab: tab
  };
}

// ---------- every town, then the mean ----------
function runAll(seeds, years, jobs) {
  const per = new Array(seeds.length); let next = 0, running = 0;
  return new Promise((res, rej) => {
    const go = () => {
      if (next >= seeds.length && !running) return res(per);
      while (running < jobs && next < seeds.length) {
        const i = next++, s = seeds[i]; running++;
        cp.execFile(process.execPath, [__filename, '--one', String(s), '--years', String(years)], { maxBuffer: 64 << 20 }, (err, out, errOut) => {
          running--;
          if (err) return rej(new Error('town ' + s + ': ' + (errOut || err.message).slice(-2000)));
          per[i] = JSON.parse(out); go();
        });
      }
    };
    go();
  });
}
function summary(per, years) {
  const LIFE = require('./life.js'), ST = global.ST;
  const sim = Math.max(ST.SIM, 6), J = LIFE.judge(LIFE.rowsFrom(ST.D.REAL), LIFE.aggregate(per.map((t) => t.tab)), { sim: sim });
  const nv = (v) => J.filter((r) => r.verdict === v).length;
  const mean = {};
  KEYS.forEach((K) => {
    if (K.k === 'wrong') { const g = per.reduce((a, t) => a + t.n.guilty, 0), w = per.reduce((a, t) => a + t.n.wrongN, 0); mean.wrong = w ? Math.round(g / w * 10) / 10 : null; return; }
    if (/^life/.test(K.k)) return;
    mean[K.k] = Math.round(per.reduce((a, t) => a + t.n[K.k], 0) / per.length * 10) / 10;
  });
  mean.lifeOK = nv('OK'); mean.lifeSOFT = nv('SOFT'); mean.lifeFAIL = nv('FAIL');
  return { sim: ST.SIM, date: new Date().toISOString(), years: years, seeds: per.map((t) => t.seed), towns: per.map((t) => Object.assign({ seed: t.seed }, t.n)), mean: mean };
}

// ---------- words ----------
const FRAC = [[0.2, 'a fifth'], [0.25, 'a quarter'], [1 / 3, 'a third'], [0.5, 'a half'], [2 / 3, 'two thirds'], [0.75, 'three quarters']];
function howMuch(r) { // r = new / old, > 0
  if (r >= 1.95) { const x = Math.round(r * 10) / 10; return x >= 2.95 && x < 3.05 ? 'tripled' : x < 2.05 ? 'doubled' : 'up ' + x + ' times'; }
  const up = r >= 1, f = up ? r - 1 : 1 - r, near = FRAC.filter(([v]) => Math.abs(v - f) <= 0.03)[0];
  return (up ? 'up ' : 'down ') + (near ? near[1] : Math.round(f * 100) + '%');
}
const showN = (K, v) => (v == null ? 'none' : K.how === 'one' ? '1 in ' + v : K.money ? '$' + Math.round(v).toLocaleString('en-US') : String(v));
function purposeKeys(text) { // "Moved-on-purpose: births, moves in" names keys by their key or their words, comma-separated
  const parts = String(text || '').toLowerCase().split(/\n/).map((l) => l.replace(/^\s*moved-on-purpose:\s*/, '')).join(',').split(/[,;]/).map((t) => t.trim().replace(/[.]$/, '')).filter(Boolean);
  const names = (K) => { const w = K.words.toLowerCase(); return [K.k.toLowerCase(), w, w.replace(/^(heavy |police |town |median |real-life )/, '')]; };
  return KEYS.filter((K) => parts.some((t) => names(K).indexOf(t) >= 0)).map((K) => K.k);
}
// The release-note lines: every number that moved more than a fifth, in KEYS order.
function compare(oldF, newF, purpose) {
  if (!oldF || !oldF.mean) return ['No earlier numbers to compare with.'];
  const mine = purposeKeys(purpose), lines = [];
  KEYS.forEach((K) => {
    const a = oldF.mean[K.k], b = newF.mean[K.k]; if (a == null && b == null) return;
    const tag = mine.indexOf(K.k) >= 0 ? ' (on purpose)' : '';
    if (a == null || b == null) { lines.push(K.words + ' from ' + showN(K, a) + ' to ' + showN(K, b) + tag + '.'); return; }
    if (a === 0 && b === 0) return;
    if (a === 0 || b === 0) { if (Math.abs(a - b) >= 1) lines.push(K.words + ' from ' + showN(K, a) + ' to ' + showN(K, b) + tag + '.'); return; }
    const r = b / a; if (r <= 1.2 + 1e-9 && r >= 0.8 - 1e-9) return;
    if (K.how === 'one' || /^life/.test(K.k) || Math.abs(a) < 10) lines.push(K.words + ' from ' + showN(K, a) + ' to ' + showN(K, b) + tag + '.');
    else if (a < 0 || b < 0) lines.push(K.words + ' from ' + showN(K, a) + ' to ' + showN(K, b) + tag + '.');
    else lines.push(K.words + ' ' + howMuch(r) + ' (' + showN(K, a) + ' to ' + showN(K, b) + ')' + tag + '.');
  });
  if (!lines.length) lines.push('Nothing moved more than a fifth.');
  else lines.push('Everything else within a fifth of the last build.');
  return lines;
}

// ---------- self-test ----------
function self() {
  const mk = (m) => ({ mean: Object.assign({ people: 300, births: 40, deaths: 30, weddings: 20, divorces: 12, savings: 9000, shops: 20, budget: 50000, cases: 10, wrong: 9, drinkers: 15, red: 8, feuds: 6, in: 30, out: 30, lifeOK: 60, lifeSOFT: 120, lifeFAIL: 0 }, m) });
  const a = mk({}), b = mk({ divorces: 15, births: 42, wrong: 14, in: 40 }), L = compare(a, b, 'Moved-on-purpose: moves in, weddings'), fails = [];
  const want = (cond, w) => { if (!cond) fails.push(w); };
  want(L.some((l) => /^Divorces up a quarter \(12 to 15\)\.$/.test(l)), 'a 25% rise reads "up a quarter": ' + L.join(' | '));
  want(!L.some((l) => /^Births/.test(l)), 'a 5% move is not printed');
  want(L.some((l) => l === 'Wrong convictions from 1 in 9 to 1 in 14.'), 'wrong convictions as 1 in n');
  want(L.some((l) => /^Moves in up a third \(30 to 40\) \(on purpose\)\.$/.test(l)), 'a marked key reads "(on purpose)"');
  want(!L.some((l) => /^Divorces.*on purpose/.test(l)), 'an unmarked key is not "on purpose"');
  want(compare(null, b)[0] === 'No earlier numbers to compare with.', 'no earlier numbers');
  want(compare(a, mk({}))[0] === 'Nothing moved more than a fifth.', 'nothing moved');
  want(howMuch(2) === 'doubled' && howMuch(0.5) === 'down a half' && howMuch(1.42) === 'up 42%', 'the words for a move');
  if (fails.length) { console.log('moved.js self-test FAILED: ' + fails.join('; ')); return false; }
  console.log('moved.js self-test: 8 checks pass');
  return true;
}
module.exports = { KEYS, compare, howMuch, purposeKeys, self };

if (require.main === module) {
  if (has('--self')) process.exit(self() ? 0 : 1);
  if (has('--compare')) {
    const i = ARGS.indexOf('--compare'), rd = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
    console.log(compare(rd(ARGS[i + 1]), rd(ARGS[i + 2]), arg('--purpose', '')).join('\n'));
    process.exit(0);
  }
  const years = +arg('--years', 5);
  if (has('--one')) {
    const r = oneTown(+arg('--one'), years); process.stdout.write(JSON.stringify(r)); process.exit(0);
  }
  require('./life.js');
  const seeds = arg('--seeds') ? arg('--seeds').split(',').map(Number) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const jobs = +arg('--jobs', Math.max(1, Math.min(8, os.cpus().length))), t0 = Date.now(), out = arg('--out', 'moved.json');
  runAll(seeds, years, jobs).then((per) => {
    const s = summary(per, years); fs.writeFileSync(out, JSON.stringify(s, null, 1));
    console.log('moved.js: ' + seeds.length + ' towns, ' + years + ' years each, ' + Math.round((Date.now() - t0) / 1000) + ' s; wrote ' + out);
    KEYS.forEach((K) => console.log('  ' + K.words + ': ' + showN(K, s.mean[K.k])));
  }).catch((e) => { console.log('moved.js: ' + e.message); process.exit(1); });
}
