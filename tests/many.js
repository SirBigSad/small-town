// Founds many towns, so a rare crash shows up before a release does (the old check tried only 3 towns).
// Also checks that a fixed seed still gives exactly the same town, and that a town saved and reopened
// goes on exactly like one left running.
//   node tests/many.js            40 towns, as in the cloud build
//   node tests/many.js 200        more towns
//   node tests/many.js --update   after a change that is meant to alter towns: write the new fingerprints
//   node tests/many.js --kinds    also print how often each kind added by the realism stages happened in the 40 towns
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'view', 'view2', 'audit'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, fs = require('fs'), path = require('path'), crypto = require('crypto');
const update = process.argv.includes('--update'), showKinds = process.argv.includes('--kinds'), n = +(process.argv.find((a) => /^\d+$/.test(a)) || 40);
const START = ST.realDay(2026, 11, 13), md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 12);
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };
function found(seed) { const T = ST.newTown(seed, START); ST.coarse = true; try { ST.runTo(T.start - 1); } finally { ST.coarse = false; } return T; }

// Lives that must hold together in any town: no two living brothers or sisters with one name, no step-relatives
// starting to go together, nobody who never passed the driving test behind a wheel, separated couples still both on record as
// married, no child here without a grown-up at home, no family argument over a house that never ends.
function lives(T, seed) {
  const P = ST.P, live = T.live.map(P), bad = [];
  live.forEach((p) => {
    ST.sibs(p).forEach((id) => { const o = P(id); if (o.id > p.id && !o.d && o.fn === p.fn) bad.push('brothers or sisters both named ' + p.fn + ' ' + p.ln); });
    if (p.dt >= 0 && ST.step(p, P(p.dt)) && P(p.dt).dts >= T.start) bad.push(ST.full(p) + ' is going with a step-relative');
    if (p.sep && (p.sp < 0 || !P(p.sp).sep)) bad.push(ST.full(p) + ' is separated from nobody');
    if ((T.day - p.b) / 365.25 < 18 && !(p.hh >= 0 && ST.adults(T.H[p.hh]).length)) bad.push(ST.full(p) + ' is a child with no grown-up at home');
  });
  T.E.forEach((e) => { if ((e.k === 'crash' || e.k === 'dui' || e.k === 'fender') && P(e.w[0]).drv < 0) bad.push(ST.full(P(e.w[0])) + ' drove without a license'); });
  // A house the children argue over is settled within about three years; a regular goes somewhere still open.
  T.L.forEach((l) => { if (l.hold && T.day - l.hold.d > 1200) bad.push('the house on ' + l.st + ' has been argued over since ' + ST.year(l.hold.d)); });
  live.forEach((p) => { if (p.reg >= 0 && !T.L[p.reg].biz) bad.push(ST.full(p) + ' is a regular somewhere that is not a business'); });
  // Every living person reads differently ("Glenn Hale Jr."), and an argued-over house ends in a buy-out or a sale, never strangers.
  const nm = {}; live.forEach((p) => { const k = ST.full(p); if (nm[k]) bad.push('two living people called ' + k); nm[k] = 1; });
  T.E.forEach((e) => { if (e.k === 'homeplace' && e.x && e.x.k === 'argue') { const nx = T.E.find((b) => b.p === e.p && b.i > e.i && (b.k === 'homeplace' || b.k === 'boughthome' || b.k === 'arrived' || b.k === 'movedin')); if (nx && nx.k !== 'homeplace') bad.push('strangers took the house on ' + T.L[e.p].st + ' while the family argued over it'); } });
  T.E.forEach((e) => { if ((e.k === 'fender' || e.k === 'calledin' || e.k === 'homeplace') && !(e.c && e.c.length)) bad.push('a ' + e.k + ' event with no cause'); });
  // S0-C: whoever else is hurt in a wreck could have been there (no child under 6 unless riding with a parent; nobody
  // far gone in their memory); only a wreck at Main and Church brings up the stoplight; nobody lives in a ruin.
  T.E.forEach((e) => {
    if (e.k !== 'crash' || e.w.length < 2 || !e.x || !e.x.at) return;
    const v = P(e.w[1]), a = (e.d - v.b) / 365.25, m = (v.hc || []).find((c) => c[0] === 'mem');
    if (a < 6 && !(e.x.pass && v.pa.indexOf(e.w[0]) >= 0)) bad.push(ST.full(v) + ', ' + Math.floor(a) + ', was hit in a wreck without a parent driving');
    if (m && e.d - m[1] > 560) bad.push(ST.full(v) + ' was in a wreck long after losing their memory');
  });
  T.council.issues.forEach((i) => { if (i.k === 'stoplight' && i.ev > 0 && T.ei[i.ev] && !(T.ei[i.ev].k === 'crash' && T.ei[i.ev].x.at === 'main')) bad.push('the stoplight came up after a ' + T.ei[i.ev].k + ' at ' + (T.ei[i.ev].x && T.ei[i.ev].x.at)); });
  T.L.forEach((l) => { if (l.ruin && l.hh.length) bad.push('a household lives on the burned-out lot on ' + l.st); });
  bad.slice(0, 3).forEach((b) => fail('town ' + seed + ': ' + b));
}

// 1. Many towns: founding and two years of play must never throw, and each town must still add up: everyone has a home,
// marriages go both ways, jobs are on the books (the same self-check as the phone's Town health check), no two
// people living here share a name (unless a baby was named for a grandparent), and Main St has one shop of each kind (two only during a price war).
const sense = (T) => {
  const out = ST.audit(T), seen = {};
  T.live.forEach((id) => { const p = T.P[id], k = p.fn + ' ' + p.ln; if (p.after != null && p.after >= 0) return; if (seen[k]) out.push('two people named ' + k); seen[k] = 1; }); // a baby named for a grandparent shares the name on purpose
  const kinds = {}; T.L.forEach((l) => { if (l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'farm') kinds[l.k] = (kinds[l.k] || 0) + 1; });
  Object.keys(kinds).forEach((k) => { if (kinds[k] > (T.war && T.war.k === k ? 2 : 1)) out.push(kinds[k] + ' shops of one kind: ' + k); });
  return out;
};
// Floors every town must stand on at the end of its history (PLAN 1.8): at least 150 people, 60 households and 3 shops
// open on Main St, and a town budget that is not in the red ten years running.
const floors = (T) => {
  const out = [], shops = T.L.filter((l) => l.z === 'main' && l.biz && !l.biz.pub && !l.biz.closed).length;
  if (T.live.length < 150) out.push('only ' + T.live.length + ' people at the end of history');
  if (T.H.filter((h) => !h.gone && h.m.length).length < 60) out.push('fewer than 60 households at the end of history');
  if (shops < 3) out.push('only ' + shops + ' shops open on Main St at the end of history');
  let run = 0, worst = 0; ((T.bud && T.bud.hist) || []).forEach((v) => { run = v < 0 ? run + 1 : 0; worst = Math.max(worst, run); });
  if (worst >= 10) out.push('the town budget was in the red ' + worst + ' years running');
  return out;
};
// How often each kind not in OLDKINDS (tests/real.js) happened: the kinds added by the realism stages, and the older kinds that always have a cause. A kind listed in
// MANYKINDS there must happen in at least one of the towns.
const R = require('./real.js'), oldK = {}, counts = {};
R.OLDKINDS.forEach((k) => { oldK[k] = 1; });
for (let seed = 1000; seed < 1000 + n; seed++) {
  try { found(seed); floors(ST.T).forEach((m) => fail('town ' + seed + ': ' + m)); for (let i = 0; i < 730; i++) ST.stepDay(); ST.T.E.forEach((e) => { if (!oldK[e.k]) counts[e.k] = (counts[e.k] || 0) + 1; }); lives(ST.T, seed); sense(ST.T).slice(0, 3).forEach((m) => fail('town ' + seed + ': ' + m)); }
  catch (e) { fail('town ' + seed + ' broke on ' + ST.dateStr(ST.T.day) + ': ' + e.message); }
}
console.log(n + ' towns founded, played for two years, and checked.');
R.MANYKINDS.forEach((k) => { if (!counts[k]) fail('the kind ' + k + ' never happened in ' + n + ' towns'); });
if (showKinds) console.log('Kinds with causes or added since build 14, over ' + n + ' towns: ' + Object.keys(counts).sort().map((k) => k + ' ' + counts[k]).join(', '));

// 2. Fixed seeds give the same towns as last time. A change here means every player's Rewind would bring
// different people, unless the release keeps the first-day copy (it does since build 5). Update on purpose only.
const FP = path.join(__dirname, 'fingerprints.json'), got = {};
[3, 7, 11].forEach((seed) => { found(seed); const a = md5(ST.pack()); for (let i = 0; i < 365; i++) ST.stepDay(); got[seed] = a + ' ' + md5(ST.pack()); });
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
