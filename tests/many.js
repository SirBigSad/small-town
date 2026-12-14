// Founds many towns, so a rare crash shows up before a release does (the old check tried only 3 towns).
// Also checks that a fixed seed still gives exactly the same town, and that a town saved and reopened
// goes on exactly like one left running.
//   node tests/many.js            40 towns, as in the cloud build
//   node tests/many.js 200        more towns
//   node tests/many.js --update   after a change that is meant to alter towns: write the new fingerprints
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'view', 'view2', 'audit'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, fs = require('fs'), path = require('path'), crypto = require('crypto');
const update = process.argv.includes('--update'), n = +(process.argv.find((a) => /^\d+$/.test(a)) || 40);
const START = ST.realDay(2026, 11, 13), md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 12);
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };
function found(seed) { const T = ST.newTown(seed, START); ST.coarse = true; try { ST.runTo(T.start - 1); } finally { ST.coarse = false; } return T; }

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
for (let seed = 1000; seed < 1000 + n; seed++) {
  try { found(seed); for (let i = 0; i < 730; i++) ST.stepDay(); sense(ST.T).slice(0, 3).forEach((m) => fail('town ' + seed + ': ' + m)); }
  catch (e) { fail('town ' + seed + ' broke on ' + ST.dateStr(ST.T.day) + ': ' + e.message); }
}
console.log(n + ' towns founded, played for two years, and checked.');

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
