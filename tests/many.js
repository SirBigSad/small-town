// Founds many towns, so a rare crash shows up before a release does (the old check tried only 3 towns).
// Also checks that a fixed seed still gives exactly the same town, and that a town saved and reopened
// goes on exactly like one left running.
//   node tests/many.js            40 towns, as in the cloud build
//   node tests/many.js 200        more towns
//   node tests/many.js --update   after a change that is meant to alter towns: write the new fingerprints
//   node tests/many.js --kinds    also print how often each kind added by the realism stages happened in the 40 towns
//   node tests/many.js --towns 500 --years 5 [--shard i/8] [--catch], --replay <file>, --merge <files>, --self-test:
//     500 towns and the catch jar (S0.7-B, Y74; see below). The night shift runs them; the default run is unchanged.
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'audit', 'laws'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, fs = require('fs'), path = require('path'), crypto = require('crypto'), F = require('./found.js');
const update = process.argv.includes('--update'), showKinds = process.argv.includes('--kinds'), n = +(process.argv.find((a) => /^\d+$/.test(a)) || 40);
const START = ST.realDay(2026, 11, 13), md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 12);
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };
// Founded through tests/found.js, marked with this version so every law of it applies. The fingerprints (step 2 and the
// twin) hash the town exactly as ST.newTown leaves it: sim false.
function found(seed, sim) { return F.found(seed, START, { sim: sim }); }

// The rules every town must keep are the laws of the town (src/laws.js), one place for every rule. many.js used to hold
// three lists of its own, now laws: lives (no two living brothers or sisters with one name, no step-relatives starting to
// go together, nobody behind a wheel without a license, separated couples both on record, no child here without a
// grown-up at home, argued-over houses settled and kept in the family, usuals at an open place for a reason that holds (S1-B), every living person
// reads differently, fender benders, called-in favors and home places with a cause, wrecks whose people could have been
// there, the stoplight only after a wreck at Main and Church, nobody in a ruin), sense (the self-check of src/audit.js,
// one shop of each kind on Main St, two only in a price war) and floors (at the end of its past at least 150 people, 60
// households and 3 shops on Main St, and a town budget never ten years running in the red).
const LIVES = ['f-sib-names', 'f-step-dating', 's-wreck-witness', 'f-sep', 'f-child-alone', 's-house-argue', 'p-regular', 'f-names', 's-cause-kinds', 's-stoplight', 'p-ruin'];
const SENSE = ['p-one-kind', 'f-names'], FLOORS = ['n-floors'];
// Every broken law: the law, the town, the first 3 things it found. lives/sense/floors are among them.
const laws = (T, seed, when) => ST.lawLines(ST.lawCheck(T, { sim: ST.SIM })).forEach((m) => fail('town ' + seed + (when ? ' ' + when : '') + ': ' + m));
const sense = (T) => ST.audit(T, { laws: false });
[].concat(LIVES, SENSE, FLOORS).forEach((id) => { if (!ST.LAWS.byId(id)) fail('many.js names the law ' + id + ', which src/laws.js no longer has'); });
// How often each kind not in OLDKINDS (tests/real.js) happened: the kinds added by the realism stages, and the older kinds that always have a cause. A kind listed in
// MANYKINDS there must happen in at least one of the towns.
const R = require('./real.js'), oldK = {}, counts = {};
R.OLDKINDS.forEach((k) => { oldK[k] = 1; });

// ---------- 500 towns and the catch jar (S0.7-B, Y74) ----------
// node tests/many.js --towns 500 --years 5 [--shard i/8] [--catch]: founds seeds 1000, 1001, ... (a shard i of k takes
// 1000+i, 1000+i+k, ..., so k machines split the towns with no overlap), plays each for the years given, and judges it by
// the laws at the end of its past and after every played year (and the self-check at the end). --catch keeps the last
// good packed copy of the town, one per played month, in memory; when a town throws or breaks a law, that copy goes to
// tests/caught/<seed>-<day>.json.gz (gitignored) with the error and the law. A shard also writes night/many-<i>.json
// (every town's kinds and numbers, and the failures) for the night shift; --merge <files> reads them back as one run.
// node tests/many.js --replay <file>: opens a caught copy and plays day by day to the failure, with the stack.
// node tests/many.js --self-test: a town made to throw on a fixed day (ST.TEST.throwAt) is caught with a copy from the
// month before and --replay reaches the throw; the 8 shards of 500 towns take every seed once.
const ARGV = process.argv.slice(2), opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const BIG = ['--towns', '--replay', '--self-test', '--merge'].some((k) => ARGV.includes(k));
const zlib = require('zlib'), ROOT = path.join(__dirname, '..'), CAUGHT = path.join(__dirname, 'caught');
const shardSeeds = (towns, i, k) => { const s = []; for (let x = i; x < towns; x += k) s.push(1000 + x); return s; };
// run.js's measures, the worst town for each: [key, words, number of a town, 'low' or 'high' is worst, unit].
const MEASURES = [
  ['pop', 'lowest population', (T) => T.live.length, 'low', 'people'],
  ['popHi', 'highest population', (T) => T.live.length, 'high', 'people'],
  ['budget', 'lowest town budget', (T) => Math.round(T.bud.cash), 'low', 'dollars (1990)'],
  ['shops', 'fewest shops open', (T) => T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill').length, 'low', 'shops'],
  ['cases', 'most police cases', (T) => (T.cases || []).filter((c) => c.k !== 'claim').length, 'high', 'cases'],
  ['wrong', 'most wrong convictions', (T) => (T.cases || []).filter((c) => c.wrong).length, 'high', 'wrong convictions']
];
const lawBad = (T) => ST.lawLines(ST.lawCheck(T, { sim: ST.SIM }));
// The first function of ours in a stack ("in casework"), for the one-line message.
const where = (err) => { const m = /at (?:Object\.)?([\w$.]+) \([^)]*src[\\/](\w+\.js):(\d+)/.exec((err && err.stack) || ''); return m ? ' in ' + m[1].replace(/^ST\./, '') + ' (' + m[2] + ':' + m[3] + ')' : ''; };
const rel = (f) => path.relative(ROOT, f);

// One town: founded, judged, played. Returns { seed, kinds, m, fail }.
function playTown(seed, years, catchDir, onFound) {
  const row = { seed: seed, kinds: {}, m: {}, fail: null };
  let good = null, goodDay = null, d0 = null;
  const caught = (day, err, law) => {
    const f = { day: day, date: day != null ? ST.dateStr(day) : 'its founding', error: err ? err.message : null, at: err ? where(err) : '', stack: err ? String(err.stack || '').split('\n').slice(0, 8).join('\n') : null, law: law || null, file: null };
    if (catchDir) {
      fs.mkdirSync(catchDir, { recursive: true });
      const file = path.join(catchDir, seed + '-' + (day != null ? day : 'found') + '.json.gz');
      fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ seed: seed, start: F.START, day: day, copyDay: goodDay, error: f.error, stack: f.stack, law: f.law, town: good })));
      f.file = rel(file);
    }
    row.fail = f;
  };
  try {
    found(seed); const T = ST.T; d0 = T.day; if (onFound) onFound(T);
    if (catchDir) { good = ST.pack(); goodDay = T.day; }
    let bad = lawBad(T); if (bad.length) { caught(T.day, null, bad.slice(0, 3)); return row; }
    for (let i = 1; i <= years * 365; i++) {
      ST.stepDay();
      if (i % 365 === 0) { bad = lawBad(T); if (bad.length) { caught(T.day, null, bad.slice(0, 3)); return row; } }
      // The last day of a month: the town so far is good, and this copy is kept until the next month's.
      if (catchDir && ST.ymd(T.day + 1).d === 1) { good = ST.pack(); goodDay = T.day; }
    }
    bad = ST.audit(T, { laws: false }); if (bad.length) { caught(T.day, null, bad.slice(0, 3).map((m) => 'the self-check: ' + m)); return row; }
    T.E.forEach((e) => { if (e.d > d0) row.kinds[e.k] = (row.kinds[e.k] || 0) + 1; });
    MEASURES.forEach((x) => { row.m[x[0]] = x[2](T); });
  } catch (e) { caught(ST.T && d0 != null ? ST.T.day : null, e, null); }
  return row;
}
const failLine = (r) => 'Town ' + r.seed + ' broke on ' + r.fail.date + ': ' + (r.fail.error ? r.fail.error + r.fail.at : r.fail.law.join('; ')) + '.' + (r.fail.file ? ' Replay with ' + r.fail.file : '');

// The numbers over all towns: kinds, rare kinds, kinds that swing, the worst town for each measure. Advice only, except
// that a failure fails the run and (over a whole run of 40 towns or more) a kind of MANYKINDS that never happened.
function summarize(rows, whole) {
  let bad = 0; const out = (m) => console.log(m);
  rows.filter((r) => r.fail).forEach((r) => { bad++; out('FAIL ' + failLine(r)); });
  const ok = rows.filter((r) => !r.fail), n = ok.length, tot = {}, towns = {};
  ok.forEach((r) => Object.keys(r.kinds).forEach((k) => { tot[k] = (tot[k] || 0) + r.kinds[k]; towns[k] = (towns[k] || 0) + 1; }));
  out(rows.length + ' towns founded and played; ' + (rows.length - n ? (rows.length - n) + ' broke.' : 'none broke.'));
  if (!n) return bad;
  out('Every kind over ' + n + ' towns: ' + Object.keys(tot).sort((a, b) => tot[b] - tot[a]).map((k) => k + ' ' + tot[k]).join(', '));
  const few = Math.max(2, Math.round(n / 100)), rare = Object.keys(tot).filter((k) => towns[k] < few).sort();
  if (rare.length) out('Kinds in fewer than ' + few + ' towns (advice): ' + rare.map((k) => k + ' (' + towns[k] + ')').join(', '));
  const pc = (a, q) => a[Math.min(a.length - 1, Math.floor(q * (a.length - 1) + 0.5))];
  const swing = Object.keys(tot).filter((k) => towns[k] >= few).map((k) => { const a = ok.map((r) => r.kinds[k] || 0).sort((x, y) => x - y), lo = pc(a, 0.1), hi = pc(a, 0.9); return [k, lo, hi]; }).filter((x) => x[2] >= 4 && x[2] > 4 * Math.max(x[1], 0.5));
  if (swing.length) out('Kinds whose count per town swings more than 4 times between the 10th and 90th percentile (advice): ' + swing.map((x) => x[0] + ' ' + x[1] + '-' + x[2]).join(', '));
  MEASURES.forEach((x) => { const w = ok.reduce((b, r) => (b == null || (x[3] === 'low' ? r.m[x[0]] < b.m[x[0]] : r.m[x[0]] > b.m[x[0]]) ? r : b), null); out('The ' + x[1] + ': seed ' + w.seed + ', ' + w.m[x[0]].toLocaleString('en-US') + ' ' + x[4]); });
  if (whole && rows.length >= 40) R.MANYKINDS.forEach((k) => { if (!towns[k]) { bad++; out('FAIL the kind ' + k + ' never happened in ' + n + ' towns'); } });
  return bad;
}

// A caught copy played day by day to its failure. Returns { threw, err, day, laws }.
function replay(file, quiet) {
  const c = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString()), say = (m) => { if (!quiet) console.log(m); };
  say('Town ' + c.seed + (c.day != null ? ', caught on ' + ST.dateStr(c.day) : '') + ': ' + (c.error || (c.law || []).join('; ')));
  try {
    if (c.town) { ST.unpack(c.town); say('Opened the copy from ' + ST.dateStr(c.copyDay) + '; playing day by day.'); }
    else { say('No copy (it broke while its past was written): founding it again.'); found(c.seed); }
    while (c.day != null && ST.T.day < c.day) ST.stepDay();
  } catch (e) { say('Replay: it broke on ' + ST.dateStr(ST.T.day) + ': ' + e.message + '\n' + String(e.stack || '').split('\n').slice(0, 10).join('\n')); return { threw: true, err: e, day: ST.T.day }; }
  const laws = lawBad(ST.T).concat(ST.audit(ST.T, { laws: false }).map((m) => 'the self-check: ' + m));
  say(laws.length ? 'Replay: on ' + ST.dateStr(ST.T.day) + ':\n  ' + laws.join('\n  ') : 'Replay reached ' + ST.dateStr(ST.T.day) + ' and nothing broke this time.');
  return { threw: false, day: ST.T.day, laws: laws };
}

function selfTest() {
  let bad = 0; const no = (m) => { bad++; console.log('FAIL many.js --self-test: ' + m); };
  const all = []; for (let i = 0; i < 8; i++) all.push(...shardSeeds(500, i, 8));
  const s = all.slice().sort((a, b) => a - b);
  if (s.length !== 500 || s.some((x, i) => x !== 1000 + i)) no('the 8 shards of 500 towns do not take every seed once');
  const dir = path.join(CAUGHT, 'self-test'); fs.rmSync(dir, { recursive: true, force: true });
  let throwAt = null;
  try {
    const r = playTown(1000, 1, dir, (T) => { throwAt = ST.TEST.throwAt = T.day + 75; });
    if (!r.fail || !/planted fault/.test(r.fail.error || '')) no('a town made to throw on ' + ST.dateStr(throwAt) + ' was not caught' + (r.fail ? ' (it broke first: ' + failLine(r) + ')' : ''));
    else if (r.fail.day !== throwAt || !r.fail.file) no('the throw was caught on the wrong day or without a copy');
    else {
      const file = path.join(ROOT, r.fail.file), c = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString());
      if (!c.town || !(c.copyDay < throwAt && throwAt - c.copyDay <= 31 && ST.ymd(c.copyDay + 1).d === 1)) no('the kept copy is not from the end of the month before the throw');
      const p = replay(file, true);
      if (!p.threw || p.day !== throwAt || !/planted fault/.test(p.err.message)) no('--replay did not reach the throw');
      if (!bad) console.log('many.js --self-test: ' + failLine(r).replace(/ Replay with .*/, '') + ' Caught with the copy from ' + ST.dateStr(c.copyDay) + '; the replay reached the throw. The 8 shards take each of 500 seeds once.');
    }
  } finally { delete ST.TEST.throwAt; fs.rmSync(dir, { recursive: true, force: true }); }
  return bad;
}

if (BIG) {
  let bad = 0;
  if (ARGV.includes('--self-test')) bad = selfTest();
  else if (ARGV.includes('--replay')) { const p = replay(path.resolve(opt('--replay'))); bad = p.threw || p.laws.length ? 0 : 1; }
  else if (ARGV.includes('--merge')) {
    const files = ARGV.slice(ARGV.indexOf('--merge') + 1).filter((a) => a[0] !== '-'), rows = [];
    files.forEach((f) => { rows.push(...JSON.parse(fs.readFileSync(f, 'utf8')).rows); });
    bad = summarize(rows, true);
  } else {
    const towns = +opt('--towns', 500), years = +opt('--years', 5), sh = /^(\d+)\/(\d+)$/.exec(opt('--shard', '') || '');
    const seeds = sh ? shardSeeds(towns, +sh[1], +sh[2]) : shardSeeds(towns, 0, 1), dir = ARGV.includes('--catch') ? CAUGHT : null, rows = [], t0 = Date.now();
    console.log((sh ? 'Shard ' + sh[1] + ' of ' + sh[2] + ': ' : '') + seeds.length + ' towns, ' + years + ' years each' + (dir ? ', broken ones kept in tests/caught/' : '') + '.');
    seeds.forEach((seed, i) => { const r = playTown(seed, years, dir); rows.push(r); if (r.fail) console.log(failLine(r)); if ((i + 1) % 10 === 0) console.log('  ' + (i + 1) + ' towns, ' + Math.round((Date.now() - t0) / 1000) + ' s'); });
    bad = summarize(rows, !sh);
    if (sh) { const nd = path.join(ROOT, 'night'); fs.mkdirSync(nd, { recursive: true }); fs.writeFileSync(path.join(nd, 'many-' + sh[1] + '.json'), JSON.stringify({ shard: +sh[1], of: +sh[2], towns: towns, years: years, sim: ST.SIM, rows: rows })); console.log('Wrote night/many-' + sh[1] + '.json'); }
  }
  if (bad) { console.log(bad + ' problems'); process.exitCode = 1; }
  return;
}

// ---------- the default run (build.yml) ----------
// S1-A (R2), checked as each event is made (a small one is forgotten in three weeks): every 'welcomed' comes from a
// grown-up living next door to the newcomer, and an argument about the fence line, the dog or a parking spot is between
// neighbours. The age bands (the owner's wish 11): no 'dating' made between someone 18 or over and someone under 18.
const own15 = [[0, 0], [0, 0]];
const nbBad = [], nbSeen = { welcomed: 0, nbtopic: 0, drifted: 0 };
ST.HK.ev.push((e) => {
  if (!ST.T || ST.T.seed < 1000 || ST.T.seed >= 1000 + n) return;
  // S15-B (D82): who opens a plumbing and heating shop, against who opens anything else: a gift for building shows.
  if (e.k === 'opened' && e.x && e.x.type !== 'farm' && ST.tal && ST.P(e.w[0])) { const g = e.x.type === 'trades' ? 0 : 1; own15[g][0]++; if (ST.tal(ST.P(e.w[0])).some((t) => t[0] === 'building')) own15[g][1]++; }
  // S8-C (R45): nobody is behind the wheel after the keys were taken.
  if ((e.k === 'crash' || e.k === 'fender' || e.k === 'dui') && ST.P(e.w[0]) && ST.P(e.w[0]).nodrive) nbBad.push('town ' + ST.T.seed + ': ' + ST.text(e) + ' (no longer drives)');
  const a = ST.P(e.w[0]), b = e.w.length > 1 ? ST.P(e.w[1]) : null; if (!a || !b) return;
  const age = (p) => (e.d - p.b) / 365.25;
  if (e.k === 'welcomed') { nbSeen.welcomed++; if (!ST.isNb(a, b)) nbBad.push('town ' + ST.T.seed + ': ' + ST.full(a) + ' welcomed ' + ST.full(b) + ' without living next door'); }
  if (e.k === 'argue' && e.x && ST.NBTOPICS[e.x.t]) { nbSeen.nbtopic++; if (!ST.isNb(a, b)) nbBad.push('town ' + ST.T.seed + ': ' + ST.full(a) + ' and ' + ST.full(b) + ' argued about ' + e.x.t + ' without being neighbours'); }
  if (e.k === 'dating' && (age(a) >= 18) !== (age(b) >= 18)) nbBad.push('town ' + ST.T.seed + ': ' + ST.full(a) + ' (' + Math.floor(age(a)) + ') and ' + ST.full(b) + ' (' + Math.floor(age(b)) + ') started going together across 18');
  if (e.k === 'drifted') nbSeen.drifted++;
  // S8-A (R40, R23): a baby before a wedding under 18 only between a girl of 16 or 17 and a boy of 16 to 19; nobody
  // under 18 marries but such a pair with a baby coming; no half brother and sister by blood marry.
  if (e.k === 'expecting' && (age(a) < 18.3 || age(b) < 18.3) && !(age(a) >= 16 && age(a) < 18.3 && age(b) >= 16 && age(b) < 20.3 && Math.abs(a.b - b.b) <= 805) && e.x && e.x.tn) nbBad.push('town ' + ST.T.seed + ': ' + ST.text(e) + ' (' + age(a).toFixed(1) + ' and ' + age(b).toFixed(1) + ')');
  // S8-B (R39): a first kiss only between two teens; nothing about anyone under 18 says more than that.
  if (e.k === 'firstkiss' && !(age(a) >= 13 && age(b) >= 13 && age(a) < 18 && age(b) < 18)) nbBad.push('town ' + ST.T.seed + ': ' + ST.text(e) + ' (' + age(a).toFixed(1) + ' and ' + age(b).toFixed(1) + ')');
  if (e.w.some((id) => ST.P(id) && age(ST.P(id)) < 18) && (e.k === 'firstkiss' || e.k === 'grounded' || e.k === 'ranoff' || e.k === 'pit') && new RegExp('\\b(' + ST.D.SEXW.join('|') + ')\\b', 'i').test(ST.text(e))) nbBad.push('town ' + ST.T.seed + ': ' + ST.text(e));
  if (e.k === 'wedding') {
    if ((age(a) < 18 || age(b) < 18) && !(Math.min(age(a), age(b)) >= 16 && Math.max(age(a), age(b)) < 20 && ST.X.babyBetween(a, b))) nbBad.push('town ' + ST.T.seed + ': ' + ST.full(a) + ' (' + age(a).toFixed(1) + ') married ' + ST.full(b) + ' (' + age(b).toFixed(1) + ')');
    if (ST.halfBlood(a, b)) nbBad.push('town ' + ST.T.seed + ': half brother and sister by blood ' + ST.full(a) + ' and ' + ST.full(b) + ' married');
  }
});
// The laws of S1 hold from S1-A on, before the stage's last part raises ST.SIM to 5.
const LAWSIM = Math.max(ST.SIM, 5);
const laws5 = (T, seed, when) => ST.lawLines(ST.lawCheck(T, { sim: LAWSIM })).forEach((m) => fail('town ' + seed + (when ? ' ' + when : '') + ': ' + m));
// (Every kind as it happens, the town's past too: a small event is let go within weeks, so the ones of the past are not on
// record at the arrival. Old pictures taken down, once in some towns' lifetimes, were counted only in the two played years.)
let groom = 0, vets = 0; const ever = {}; ST.hook('ev', (e) => { ever[e.k] = (ever[e.k] || 0) + 1; if (e.k === 'opened' && e.x && e.x.type === 'vet') { vets++; if (ST.year(e.d) < 1985) fail('a vet opened in ' + ST.year(e.d) + ' (S18-B)'); } if (e.k === 'opened' && e.x && e.x.type === 'groomer') { groom++; if (ST.year(e.d) < 2008) fail('a groomer opened in ' + ST.year(e.d) + ' (S18-A)'); } });
for (let seed = 1000; seed < 1000 + n; seed++) {
  try { found(seed); laws5(ST.T, seed, 'at the end of its past'); ST.T.E.forEach((e) => { if (!oldK[e.k]) counts[e.k] = (counts[e.k] || 0) + 1; }); for (let i = 0, n = ST.T.eid; i < 730; i++) { ST.stepDay(); for (; n < ST.T.eid; n++) { const e = ST.T.ei[n]; if (e && !oldK[e.k]) counts[e.k] = (counts[e.k] || 0) + 1; } } /* (as they happen: small ones are let go within weeks) */ laws5(ST.T, seed); sense(ST.T).slice(0, 3).forEach((m) => fail('town ' + seed + ': ' + m)); }
  catch (e) { fail('town ' + seed + ' broke on ' + ST.dateStr(ST.T.day) + ': ' + e.message); }
}
console.log(n + ' towns founded, played for two years, and checked.');
console.log('Dog groomers opened: ' + groom + ', vets ' + vets + '.'); if (n >= 40 && !vets) fail('nobody opened a vet’s in ' + n + ' towns (S18-B, D50)'); if (n >= 40 && !groom) fail('nobody opened a dog groomer’s in ' + n + ' towns (S18-A, D59)');
if (own15[0][0]) console.log('Trades shops opened: ' + own15[0][0] + ', ' + own15[0][1] + ' by somebody with a gift for building; other shops ' + own15[1][0] + ', ' + own15[1][1] + '.');
if (own15[0][0] >= 20 && !(own15[0][1] / own15[0][0] > own15[1][1] / own15[1][0])) fail('a gift for building does not show in who opens a trades shop (S15-B, D82)');
nbBad.slice(0, 5).forEach((m) => fail(m)); if (nbBad.length > 5) fail((nbBad.length - 5) + ' more like that');
if (n >= 40 && (nbSeen.welcomed < 20 || nbSeen.nbtopic < 5)) fail('next door hardly happened in ' + n + ' towns: ' + nbSeen.welcomed + ' welcomes, ' + nbSeen.nbtopic + ' fence, dog and parking arguments');
console.log('Next door (S1-A): ' + nbSeen.welcomed + ' welcomes and ' + nbSeen.nbtopic + ' fence, dog and parking arguments, all between neighbours; ' + nbSeen.drifted + ' teen couples drifted apart at 18.');
R.MANYKINDS.forEach((k) => { if (!counts[k] && !ever[k]) fail('the kind ' + k + ' never happened in ' + n + ' towns'); });
if (showKinds) console.log('Kinds with causes or added since build 14, over ' + n + ' towns: ' + Object.keys(counts).sort().map((k) => k + ' ' + counts[k]).join(', '));

// 2. Fixed seeds give the same towns as last time. A change here means every player's Rewind would bring
// different people, unless the release keeps the first-day copy (it does since build 5). Update on purpose only.
const FP = path.join(__dirname, 'fingerprints.json'), got = {};
[3, 7, 11].forEach((seed) => { found(seed, false); const a = md5(ST.pack()); for (let i = 0; i < 365; i++) ST.stepDay(); got[seed] = a + ' ' + md5(ST.pack()); });
if (update || !fs.existsSync(FP)) { fs.writeFileSync(FP, JSON.stringify(got, null, 1) + '\n'); console.log('Fingerprints written.'); }
else {
  const want = JSON.parse(fs.readFileSync(FP, 'utf8'));
  Object.keys(got).forEach((k) => { if (want[k] !== got[k]) fail('seed ' + k + ' no longer gives the same town (run with --update if that was meant)'); });
  if (!fails) console.log('Fixed seeds still give the same towns.');
}

// 2b. The twin (Y82): seed 7's fingerprints at history years 10, 20, 40 and 60 (60 is the day before arrival), written to
// src/twin.js, so a phone can found the same town in its worker and compare (Town health check). History run in four
// pieces with ST.runTo gives the very same town as one run (checked here). twin.js is generated, never edited by hand.
{
  const TW = path.join(__dirname, '../src/twin.js'), T = ST.newTown(7, START), first = T.day, at = {}, days = {};
  [10, 20, 40, 60].forEach((y) => { days[y] = y >= 60 ? T.start - 1 : first + Math.round((T.start - 1 - first) * y / 60); });
  ST.coarse = true;
  try { [10, 20, 40, 60].forEach((y) => { ST.runTo(days[y]); at[y] = ST.fp(ST.pack()); }); } finally { ST.coarse = false; }
  if (md5(ST.pack()) !== got[7].split(' ')[0]) fail('history run in four pieces is not the same town as one run'); // got[7]: one run (step 2)
  const text = '// Small Town: the twin (Y82). GENERATED by `node tests/many.js --update`; never edit by hand.\n'
    + '// Seed 7 founded on many.js\'s start day: ST.fp(ST.pack()) at history years 10, 20, 40 and 60 (60 is the day before\n'
    + '// arrival). first.js\'s job \'twin\' founds the same town on the phone and the Town health check compares (tools.js).\n'
    + '(function (ST) {\n  ST.TWIN = ' + JSON.stringify({ sim: ST.SIM, seed: 7, start: START, days: days, at: at }) + ';\n'
    + '})(typeof window !== \'undefined\' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));\n';
  if (update || !fs.existsSync(TW)) { fs.writeFileSync(TW, text); console.log('twin.js written.'); }
  else if (fs.readFileSync(TW, 'utf8') !== text) fail('twin.js is out of date (run with --update if the town changed on purpose)');
  else console.log('twin.js still matches: the phone\'s twin check compares against this very town.');
}

// 3. Saved and reopened every month goes exactly like left running.
[5, 21].forEach((seed) => {
  found(seed); const str = ST.pack();
  for (let i = 0; i < 365 * 3; i++) ST.stepDay(); const kept = ST.pack();
  ST.unpack(str);
  for (let i = 0; i < 365 * 3; i++) { ST.stepDay(); if (i % 30 === 29) ST.unpack(ST.pack()); }
  if (ST.pack() !== kept) fail('seed ' + seed + ': a town reopened every month went differently from one left running');
});
if (!fails) console.log('Reopened towns go the same way as towns left running.');
// 3a. Across a January 1 (S5-D, Y11): the away people's yearly turns, the moving and money home run on days of their own
// kept in ST.K(T).awd for the year, never saved. A town reopened on December 31, on January 1 and on January 2 goes the
// same way as one left running through them.
{
  found(9); while (ST.ymd(ST.T.day).m !== 11 || ST.ymd(ST.T.day).d !== 29) ST.stepDay();
  const str = ST.pack(); for (let i = 0; i < 40; i++) ST.stepDay(); const kept = ST.pack();
  ST.unpack(str);
  for (let i = 0; i < 40; i++) { ST.stepDay(); const c = ST.ymd(ST.T.day); if ((c.m === 11 && c.d === 31) || (c.m === 0 && c.d <= 2)) ST.unpack(ST.pack()); }
  if (ST.pack() !== kept) fail('seed 9: a town reopened over New Year went differently from one left running');
  else console.log('Reopened on December 31, January 1 and January 2, a town goes the same way as one left running.');
}

// 3b. The lighter save the app writes (ST.packLight: the long dead keep a short record, old rumours forget who heard
// them) goes exactly like the town left running, opened every month for three years and from a town 25 years on.
[[5, 0], [21, 25]].forEach(([seed, yrs]) => {
  found(seed); for (let i = 0; i < 365 * yrs; i++) ST.stepDay();
  const str = ST.pack(), light = ST.packLight();
  if (light.length >= str.length) fail('seed ' + seed + ': the lighter save is not lighter');
  for (let i = 0; i < 365 * 3; i++) ST.stepDay(); const kept = ST.packLight();
  ST.unpack(light);
  for (let i = 0; i < 365 * 3; i++) { ST.stepDay(); if (i % 30 === 29) ST.unpack(ST.packLight()); }
  if (ST.packLight() !== kept) fail('seed ' + seed + ': a town reopened from the lighter save went differently from one left running');
});
if (!fails) console.log('Lighter saves go the same way as towns left running.');

// 3c. Following someone changes no one's life (PLAN S1-0). Six towns (S10+S11 review: seed 7 alone missed it, and seeds 301
// to 306 went apart after 42 to 1,488 days) played four years with 60 people followed and with nobody
// followed (S1.2-C: 20 people for a year were too few to be sure of one event the following keeps): the two towns differ only in which events naming them are kept (and the event ids after them), never in
// anyone's ties, money, home, work or life. They are the grown-ups with the most ties, so following writes things down:
// the test fails unless the followed year keeps more events naming them (else it would prove nothing).
[7, 301, 302, 303, 305, 306].forEach((seed) => {
  found(seed); const str = ST.pack(), T0 = ST.T, YR = 365.25;
  const A = T0.live.map((id) => T0.P[id]).filter((p) => (T0.day - p.b) / YR >= 16 && (T0.day - p.b) / YR < 70).sort((a, b) => Object.keys(b.r).length - Object.keys(a.r).length || a.id - b.id).slice(0, 60).map((p) => p.id);
  const life = (T) => JSON.stringify([T.P.map((p) => [p.d || 0, p.aw || 0, p.hh, p.sp, p.dt, p.st, p.job ? [p.job.pl, p.job.role] : 0, p.kids.length, p.drink, p.rep, (p.rt || []).map((r) => [r[0], r[1], r[2], r[3], r[5]]), Object.keys(p.r).map((k) => [k, p.r[k][0], p.r[k][1], p.r[k][4] ? 1 : 0])]), T.H.map((h) => [h.sav, h.pl, h.m.length]), T.L.map((l) => (l.biz ? [l.biz.cash, l.biz.closed, l.own] : 0)), T.s]);
  const run = (who, shops) => { const T = ST.unpack(str); T.follow = who; T.fp = shops || []; for (let i = 0; i < 1461; i++) ST.stepDay(); return { life: life(T), named: T.E.filter((e) => e.d >= T.start && e.w.some((id) => A.indexOf(id) >= 0)).length }; };
  const a = run([]), b = run(A);
  if (a.life !== b.life) fail('following 60 people changed somebody\'s life in seed ' + seed + ' (ties, money, home, work, habits or the dice)');
  else if (b.named <= a.named) fail('following 60 people in seed ' + seed + ' for four years kept no more events about them (' + a.named + ' unfollowed, ' + b.named + ' followed): the follow test proves nothing');
  else console.log('Seed ' + seed + ': following someone changes no one\'s life (60 people followed: ' + a.named + ' events about them kept unfollowed, ' + b.named + ' followed).');
  // Nor does following shops (S14-C, D61): ten of them, the ones with the most staff.
  const sh = T0.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed).sort((p, q) => q.biz.staff.length - p.biz.staff.length || p.i - q.i).slice(0, 10).map((l) => l.i), c = run([], sh);
  if (sh.length < 5 || a.life !== c.life || a.named !== c.named) fail('following ' + sh.length + ' shops changed the town in seed ' + seed);
});

// 4. A town saved by build 4 (the last build before saves changed) still opens and keeps going.
{
  const zlib = require('zlib'), str = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build4.json.gz'))).toString();
  try {
    const T = ST.unpack(str), n0 = T.live.length;
    for (let i = 0; i < 365; i++) ST.stepDay();
    if (T.live.length < 90 || !T.names || !Object.keys(T.names).length) fail('the build 4 save opened but the town went wrong');
    else console.log('A build 4 save opens and plays a year (' + n0 + ' then ' + T.live.length + ' people).');
  } catch (e) { fail('a build 4 save no longer opens: ' + e.message); }
}
if (fails) { console.log(fails + ' problems'); process.exit(1); }
