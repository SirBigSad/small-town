// Founds many towns, so a rare crash shows up before a release does (the old check tried only 3 towns).
// Also checks that a fixed seed still gives exactly the same town, and that a town saved and reopened
// goes on exactly like one left running.
//   node tests/many.js            40 towns, as in the cloud build
//   node tests/many.js 200        more towns
//   node tests/many.js --update   after a change that is meant to alter towns: write the new fingerprints
//   node tests/many.js --kinds    also print how often each kind added by the realism stages happened in the 40 towns
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'view', 'view2', 'audit', 'laws'].forEach((f) => require('../src/' + f + '.js'));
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
// grown-up at home, argued-over houses settled and kept in the family, regulars at a business, every living person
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
for (let seed = 1000; seed < 1000 + n; seed++) {
  try { found(seed); laws(ST.T, seed, 'at the end of its past'); for (let i = 0; i < 730; i++) ST.stepDay(); ST.T.E.forEach((e) => { if (!oldK[e.k]) counts[e.k] = (counts[e.k] || 0) + 1; }); laws(ST.T, seed); sense(ST.T).slice(0, 3).forEach((m) => fail('town ' + seed + ': ' + m)); }
  catch (e) { fail('town ' + seed + ' broke on ' + ST.dateStr(ST.T.day) + ': ' + e.message); }
}
console.log(n + ' towns founded, played for two years, and checked.');
R.MANYKINDS.forEach((k) => { if (!counts[k]) fail('the kind ' + k + ' never happened in ' + n + ' towns'); });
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
