// Checks that a town stays consistent: founds one, runs its history, runs 15 more years day by day,
// saves and reloads it, and looks for anything that doesn't add up. Run: node tests/check.js
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'audit', 'laws'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, { found } = require('./found.js'), LED = require('./ledger.js'); let fails = 0, seven = null;
const fail = (m) => { fails++; if (fails < 25) console.log('FAIL', m); };
// The check itself is in src/audit.js, so the Town health check on the phone runs the very same one. It ends with the
// laws of the town (src/laws.js), judged by the version the town was founded in: tests/found.js marks it ST.SIM.
function audit(T, tag) { ST.audit(T).forEach((m) => fail(tag + ' ' + m)); }
// S7-D (Y4): over the three towns' 75 years (the past and 15 played), at least one baby dies before the first birthday.
let timed = { ret: 0, lh: 0 }, infDead = 0; ST.hook('die', (p) => { if (ST.C.day - p.b < 365.25) infDead++; });
[3, 7, 19].forEach((seed) => {
  const T = found(seed);
  audit(T, 'seed ' + seed + ' after history:');
  const str = ST.pack(), T2 = ST.unpack(str); if (seed === 7) seven = str;
  if (ST.pack() !== str) fail('save, load, save changed the town');
  const now = { day: T2.day, hour: 12 };
  // S0.7-A (Y76): the ledger is on for these 15 years: every year balances to the dollar, per holder and for the town.
  const led = LED.start(ST); let years = 0, lastYr = null;
  for (let i = 0; i < 365 * 15; i++) { ST.stepDay(); { const yr = led.step(); if (yr) { years++; lastYr = yr; if (!yr.ok) yr.lines.forEach((m) => fail('seed ' + seed + ' money: ' + m)); } } if (i % 200 === 0) { now.day = T2.day; const s = ST.snapshot(now); Object.keys(s.at).slice(0, 30).forEach((k, n) => { const ids = s.at[k]; if (ids.length > 1 && +k >= 0) { const t = ST.talk(ST.P(ids[0]), ST.P(ids[1]), now, n); t.lines.forEach((l) => { if (/undefined|NaN|null/.test(l.t)) fail('bad line: ' + l.t); }); } }); T2.live.slice(0, 40).forEach((id) => { const p = ST.P(id); const q = ST.quote(p) + ST.jobLine(p) + ST.nowLine(p, s.where[id] || { act: 'at home', pl: -1 }) + ST.moodOf(p).word; if (/undefined|NaN|null/.test(q)) fail('bad words for ' + ST.full(p) + ': ' + q); Object.keys(p.r).slice(0, 5).forEach((k) => ST.relLabel(p, ST.P(+k))); ST.knows(p).forEach((k) => { if (/undefined/.test(ST.rumorText(k.r, k.ver))) fail('bad rumor text'); }); }); ST.townMood(now); ST.records(); T2.live.slice(0, 25).forEach((id) => { const p = ST.P(id); const dz = ST.diary(p, T2.day, now).map((x) => x.t).join(' ') + ST.nameOf(p); if (/undefined|NaN|null/.test(dz)) fail('bad diary for ' + ST.full(p) + ': ' + dz); Object.keys(p.r).slice(0, 4).forEach((k) => { const st = ST.tieStory(p, ST.P(+k), now); if (/undefined|NaN/.test(JSON.stringify(st.lines))) fail('bad relationship story: ' + JSON.stringify(st.lines)); }); }); (T2.lore || []).forEach((l) => { if (!ST.loreLine(l)) fail('legend without words'); }); } }
  { const yr = led.close(); years++; if (!yr.ok) yr.lines.forEach((m) => fail('seed ' + seed + ' money: ' + m)); led.off();
    if (lastYr) console.log('seed', seed, 'money: ' + years + ' years each balance to the dollar. ' + lastYr.year + ': ' + LED.totals(ST, { in: lastYr.totals.in, out: lastYr.totals.out, mv: lastYr.totals.mv }, 5) + '. Richest tenth hold ' + Math.round(lastYr.spread.top10 * 100) + '%, Gini ' + lastYr.spread.gini.toFixed(2) + '; ' + lastYr.loop + ' (advice only).'); }
  T2.P.forEach((p) => { if (p.ret) { timed.ret++; if (p.ret < p.b + 18262 || p.ret > T2.day) fail('seed ' + seed + ': ' + ST.full(p) + ' retired at ' + ((p.ret - p.b) / 365.25).toFixed(1)); } if (p.lh) { timed.lh++; if (p.lh < p.b + 5844 || p.lh > T2.day) fail('seed ' + seed + ': ' + ST.full(p) + ' left home at ' + ((p.lh - p.b) / 365.25).toFixed(1)); } });
  audit(T2, 'seed ' + seed + ' after 15 more years:');
  console.log('seed', seed, 'ok so far. people here', T2.live.length, 'events', T2.E.length, 'save KB', Math.round(ST.pack().length / 1024));
});
// S8-D (Y5): nobody retires before 50 or leaves home before 16, on every town above (after its 75 years).
console.log('When people retired and left home in three towns: ' + timed.ret + ' and ' + timed.lh + ' on record.'); if (timed.ret < 30 || timed.lh < 100) fail('too few days of retiring or leaving home on record (S8-D)');
if (!infDead) fail('no baby died before the first birthday in three towns\' 75 years (S7-D)'); else console.log('Babies lost before the first birthday in three towns\' 75 years: ' + infDead + '.');
if (fails) { console.log(fails + ' problems'); process.exit(1); }
console.log('All checks passed.');
// S1-0: every town knows the version it was founded in, wherever it is founded (ST.newTown sets T.sim), and a new town
// has run no data-version step (T.vd is empty).
{
  const T = ST.newTown(4, ST.realDay(2026, 11, 13));
  if (T.sim !== ST.SIM) { console.log('FAIL a town founded by ST.newTown is marked version ' + T.sim + ', not ' + ST.SIM); process.exitCode = 1; }
  else if (!T.vd || Object.keys(T.vd).length) { console.log('FAIL a new town has version steps on record: ' + JSON.stringify(T.vd)); process.exitCode = 1; }
  else console.log('A new town knows its version (' + T.sim + ') and has no version steps on record: ok.');
}
// S18 PREP: ST is read a million times a second. An object with more than about a thousand names of its own turns into the
// engine's slow dictionary, and then everything runs a third slower (S16 and S17 went over it unseen: 1,044 names). ST.fold
// (sim1.js, run where a town is made or opened) keeps the functions in layers behind it. No layer may come near the line.
{
  const rows = []; for (let o = ST; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) rows.push(Object.getOwnPropertyNames(o).length);
  if (rows[0] > 400 || rows.some((n) => n > 800)) { console.log('FAIL ST holds too many names in one layer: ' + rows.join(', ') + ' (see ST.fold, sim1.js)'); process.exitCode = 1; }
  else console.log('ST’s names, layer by layer: ' + rows.join(', ') + ': ok.');
}
// The look-ahead used for phone alerts must match what really happens next: run a copy 10 days, then the real town.
(() => {
  const T = ST.newTown(5, ST.realDay(2026, 11, 13)), start = T.start;
  ST.coarse = true; ST.runTo(start - 1); ST.coarse = false; ST.stepDay();
  const str = ST.pack(), real = ST.T, realC = ST.C;
  ST.unpack(str); for (let i = 0; i < 10; i++) ST.stepDay();
  const ahead = ST.T.E.slice(-80).map((e) => e.k + ST.text(e)).join('|');
  ST.T = real; ST.C = realC; for (let i = 0; i < 10; i++) ST.stepDay();
  const actual = ST.T.E.slice(-80).map((e) => e.k + ST.text(e)).join('|');
  if (ahead !== actual) { console.log('FAIL the look-ahead for alerts does not match what happened'); process.exit(1); }
  const now = { day: ST.T.day, hour: 20 }, p = ST.P(ST.T.live[10]);
  Object.keys(p.r).slice(0, 8).forEach((k) => { const s = ST.tieStory(p, ST.P(+k), now); if (!s.lines.length || /undefined|NaN/.test(JSON.stringify(s.lines))) { console.log('FAIL relationship story'); process.exit(1); } });
  if (/undefined|NaN/.test(ST.digest(now).text)) { console.log('FAIL digest'); process.exit(1); }
  console.log('Look-ahead, relationship stories and digest: ok.');
})();
// One-person jobs have one person. (Every screen and guide chapter is drawn by tests/screens.js.)
{
  const T = ST.T; let twice = 0;
  T.L.forEach((l) => { if (!l.biz || !l.biz.pub || l.biz.closed) return; const top = ST.D.PUB[l.k].roles[0]; if (ST.D.PUB[l.k].roles.indexOf(top, 1) < 0 && l.biz.staff.filter((id) => T.P[id].job.role === top).length > 1) twice++; });
  if (twice) { console.log('FAIL two people in a one-person job:', twice); process.exitCode = 1; } else console.log('One-person jobs: ok.');
}
// Old saves keep opening (rule 4): the build 4 save and the build 14 save (the last before the realism stages; from S1 on
// also tests/old-save-prev.json.gz, the build before the current one). Each opens, is upgraded, and opening its own
// save again gives the very same save (the data-version steps are safe to run twice); then it plays a year and is still sound.
{
  const fs = require('fs'), path = require('path'), zlib = require('zlib');
  ['old-save-build4.json.gz', 'old-save-build14.json.gz', 'old-save-prev.json.gz'].forEach((f) => {
    const file = path.join(__dirname, f); if (!fs.existsSync(file)) return;
    try {
      ST.unpack(zlib.gunzipSync(fs.readFileSync(file)).toString()); const a = ST.pack();
      // S1-0: the upgrade records the day each data-version step ran (T.vd), so later laws judge it from that day on.
      const U = ST.T, v0 = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString()).v || 1;
      // The animals of a town from before S18 are fixed or not like any others, and some will have litters (S18-S19 review).
      if (v0 < 24) { const L = U.A.filter((x) => !x.d && x.hh >= 0 && (x.k === 'dog' || x.k === 'cat')), nf = L.filter((x) => x.fixd).length; if (L.length > 12 && (!nf || nf === L.length || L.some((x) => x.fixd === undefined))) { console.log('FAIL ' + f + ': ' + nf + ' of its ' + L.length + ' pets are fixed'); process.exitCode = 1; } }
      for (let v = Math.max(3, v0 + 1); v <= ST.X.VMAX; v++) if (!U.vd || U.vd[v] !== U.day) { console.log('FAIL ' + f + ': the step to data version ' + v + ' left no day in T.vd'); process.exitCode = 1; }
      // Every family thing a home had (h.hl) is somebody's own now (S20-B, step 26).
      { const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString()), hl = o.H.reduce((n, h) => n + (h.gone || !h.m.length ? 0 : (h.hl || []).length), 0); if (!o.thg && ((U.thg || []).length !== hl || U.H.some((h) => h.hl) || U.thg.some((t) => !U.P[t.own]))) { console.log('FAIL ' + f + ': ' + hl + ' heirlooms became ' + (U.thg || []).length + ' things'); process.exitCode = 1; } }
      // Every truck a home had is on record, the same one, theirs (S20-C, step 26).
      { const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString()); if (!o.V) { let n = 0; o.H.forEach((h, i) => { if (h.gone || !h.m.length) return; [[h.truck, U.H[i].truck], [h.truck2, U.H[i].truck2]].forEach((r) => { if (!r[0]) return; n++; const v = r[1] && ST.vehAt(r[1].v); if (!v || v.at || v.mk !== ST.truckCode(ST.D.TRUCKS.indexOf(r[0].mk), v.y) || v.y !== r[0].y || (r[0].col != null && v.col !== r[0].col) || v.own[0][0] !== i) { console.log('FAIL ' + f + ': the truck at household ' + i + ' did not come over: ' + JSON.stringify(r)); process.exitCode = 1; } }); }); if (n !== U.V.length) { console.log('FAIL ' + f + ': ' + n + ' trucks became ' + U.V.length); process.exitCode = 1; } } }
      ST.unpack(a); const b = ST.pack();
      if (a !== b) { console.log('FAIL ' + f + ': opening the upgraded town again changed it'); process.exitCode = 1; }
      const T = ST.T; for (let i = 0; i < 365; i++) ST.stepDay();
      const bad = ST.audit(T); bad.slice(0, 5).forEach((m) => console.log('FAIL ' + f + ' after a year: ' + m)); if (bad.length) process.exitCode = 1;
      ST.unpack(ST.pack());
      if (!bad.length && a === b) console.log('Old save ' + f + ' opens (data version ' + T.v + '), plays a year and saves again: ok.');
    } catch (e) { console.log('FAIL ' + f + ' no longer opens: ' + e.message); process.exitCode = 1; }
  });
}
// S0.5-B: towns in a bottle (tests/bottle.js). Every bottle kept in tests/bottles/ opens, passes its checks and plays 30
// days; the seed 7 bottle's phone and computer agree, and the check names the right stretch when its journal or a start
// copy is spoiled. In its own node, as it loads its own code.
{
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'bottle.js'), '--selftest', '--quiet'], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL the bottles (node tests/bottle.js --selftest)'); process.exitCode = 1; }
}
// S0.7-B: the catch jar (a town made to throw is caught with a copy from the month before, and the replay reaches the
// throw) and the old-saves museum (a name or family changed on opening is caught unless a counted repair says so).
// S0.7-C: the night shift's report (one new problem opened, one gone closed, one kept, the Night shift issue updated).
// The monkey (tests/monkey.js --self-test) needs a browser and runs by hand and in the night shift, like tests/app.js.
['many.js', 'museum.js', 'night.js'].forEach((f) => {
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, f), '--self-test'], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL node tests/' + f + ' --self-test'); process.exitCode = 1; }
});
// S1.3-A: the text police (tests/text.js --self): a planted template with "her" for a man, "1 years", "a apple", a
// future date, a wrong age, a living man called late, money by hand and a sealed sentence outside its chip, each caught
// by its own check number.
{
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'text.js'), '--self'], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL the text police\'s self-test (node tests/text.js --self)'); process.exitCode = 1; }
}
// S1.3-B: the story report card (tests/story.js --grade --self): a planted engagement with no ending is a loose end, a
// headline shape printed six times in a month lowers repeats, Roger saying one line on four days fails two of them. And
// story.js without --grade still prints its slice of seed 7 (for crashes only).
{
  const cp = require('child_process'), f = require('path').join(__dirname, 'story.js');
  const g = cp.spawnSync(process.execPath, [f, '--grade', '--self'], { encoding: 'utf8' });
  process.stdout.write((g.stdout || '') + (g.stderr || ''));
  if (g.status !== 0) { console.log('FAIL the story report card\'s self-test (node tests/story.js --grade --self)'); process.exitCode = 1; }
  const r = cp.spawnSync(process.execPath, [f, '7'], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0 || !/== every event text renders ==/.test(r.stdout || '') || !/== conversations ==/.test(r.stdout || '')) { console.log('FAIL node tests/story.js 7 did not print its slice: ' + String(r.stderr || '').slice(-400)); process.exitCode = 1; }
  else console.log('node tests/story.js 7 prints its slice of the town as before (' + (r.stdout.match(/\n/g) || []).length + ' lines).');
}
// S0.6-A, the laws of the town (src/laws.js). Each law catches its own fault on a copy of seed 7 (tests/lawtest.js); a
// town founded through tests/found.js is judged by every law of this version (none skipped but those from a later
// version), and the same town marked version 1 skips exactly the laws from a later version than 1.
{
  const bad = require('./lawtest.js').run(ST, seven);
  bad.slice(0, 12).forEach((m) => console.log('FAIL ' + m)); if (bad.length) process.exitCode = 1;
  const T = ST.unpack(seven), later = (v) => ST.LAWS.filter((x) => x.from > v).map((x) => x.id).sort().join();
  const r = ST.lawCheck(T, { sim: ST.SIM }), r1 = (T.sim = 1, ST.lawCheck(T));
  if (r.skipped.slice().sort().join() !== later(ST.SIM)) { console.log('FAIL laws skipped on a town of this version: ' + r.skipped.join(', ')); process.exitCode = 1; }
  if (r1.skipped.slice().sort().join() !== later(1)) { console.log('FAIL a town of version 1 skips the wrong laws: ' + r1.skipped.join(', ')); process.exitCode = 1; }
  if (r.broken.length) { ST.lawLines(r).forEach((m) => console.log('FAIL seed 7: ' + m)); process.exitCode = 1; }
  const ids = {}; ST.LAWS.forEach((x) => { if (ids[x.id] || !/^(state|events)$/.test(x.on) || !(x.from >= 1) || !x.words) { console.log('FAIL law ' + x.id + ' is written wrong (a repeated id, no on, from or words)'); process.exitCode = 1; } ids[x.id] = 1; });
  // S1-0: a town upgraded through a law's version (T.vd) is judged by it from that day on: an events law only on what
  // happened since. Played out on a copy marked one version older, with the code taken to the law's version for a moment.
  {
    const U = ST.unpack(seven), x = ST.LAWS.find((l) => l.on === 'events' && l.from > 1 && l.from <= ST.SIM + 1), sim0 = ST.SIM;
    if (x) {
      ST.SIM = Math.max(sim0, x.from); U.sim = x.from - 1;
      try {
        const skip = ST.lawCheck(U).skipped.indexOf(x.id) >= 0;
        U.vd = { [x.from]: U.day }; const now = ST.lawCheck(U, { only: x.id });
        const E0 = U.E; U.E = E0.concat([]); const fake = U.E.find((e) => e.k === 'dating' && e.w.length >= 2); // a dating event moved to today must count
        let caught = true; if (x.id === 'b-adult-under18' && fake) { const a = U.P[fake.w[0]], b = U.P[fake.w[1]], keep = [fake.d, a.b, b.b]; fake.d = U.day; a.b = U.day - 30 * 365.25; b.b = U.day - 16 * 365.25; caught = ST.lawCheck(U, { only: x.id }).broken.length > 0; fake.d = keep[0]; a.b = keep[1]; b.b = keep[2]; }
        U.E = E0;
        // A pair's start day (p.dts) is judged like an event: an 18 and a 17 who got together before the upgrade (under the
        // old rules) and are both grown-ups now are not a broken law; the same start after the upgrade day is.
        let old = true;
        if (x.id === 'b-adult-under18') {
          const two = U.live.map((i) => U.P[i]).filter((p) => p.dt < 0 && p.sp < 0).slice(0, 2);
          if (two.length === 2) {
            const [a, b] = two, keep = [a.dt, b.dt, a.dts, b.dts, a.b, b.b], at = (d) => { a.dts = b.dts = d; a.b = d - 18.2 * 365.25; b.b = d - 17.5 * 365.25; return ST.lawCheck(U, { only: x.id }).broken.length > 0; };
            a.dt = b.id; b.dt = a.id;
            old = !at(U.day - 400) && at(U.day);
            [a.dt, b.dt, a.dts, b.dts, a.b, b.b] = keep;
          }
        }
        if (!old) { console.log('FAIL law ' + x.id + ' judges a pair started before the upgrade by the new rules, or misses one started after'); process.exitCode = 1; }
        if (!skip || now.skipped.length || !caught) { console.log('FAIL a town upgraded through version ' + x.from + ' (T.vd) is not judged by ' + x.id + ' from that day on'); process.exitCode = 1; }
        else console.log('Laws on upgraded towns: ' + x.id + ' applies from the day of the upgrade (T.vd): ok.');
      } finally { ST.SIM = sim0; }
    }
  }
  if (!bad.length) console.log('The laws: ' + ST.LAWS.length + ' laws, each catches its own fault; ' + r.ok.length + ' hold on seed 7, ' + r.skipped.length + ' are for a later version (' + later(ST.SIM).replace(/,/g, ', ') + ').');
}
// S0.7-A (Y76): the ledger catches money written outside ST.mv: $100 added to a household on a set day is named with its
// household and that very day (tests/ledger.js). In its own node, as it loads its own code.
{
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'ledger.js')], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '').split('\n').filter((l) => !/^ {2}\d{4} balances/.test(l)).join('\n') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL the ledger\'s self-test (node tests/ledger.js)'); process.exitCode = 1; }
}
// S0.6-B: the 200-year run's own checks (tests/long.js --self-test): a list growing one item a year and a 5-year timer are
// caught on a made-up town, history and a constant are not; every year table says what happens after its last year;
// ST.WY is unchanged; the old saves' lists all have a rule in tests/lists.json. In its own node, as it loads the screens.
{
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'long.js'), '--self-test'], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL the 200-year run\'s checks (node tests/long.js --self-test)'); process.exitCode = 1; }
}
// S1.2-B (Y3, Y12): the real-life check's own verdicts on made-up numbers (tests/life.js --self): a divorce rate half the
// band fails, one inside is fine, a tiny group is only SOFT, a later stage's row waits, divorce falling in the 1970s fails
// the direction row, a 60% seam jump fails unless a recession explains it, a first-week burst is caught. In its own node.
{
  const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'life.js'), '--self'], { encoding: 'utf8' });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) { console.log('FAIL the real-life check\'s own test (node tests/life.js --self)'); process.exitCode = 1; }
}
// S10-D (Y9, Y7): every reason a move is made for in src is in D.MOVEWHY under a real code, so no year's count is filled with
// "other reasons" ('orphaned' is the one that is); leave18 and back30 say they move the young leaving and the return.
{
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../src'), bad = [], seen = {};
  fs.readdirSync(dir).filter((f) => /^sim\d+\.js$|^time\.js$/.test(f)).forEach((f) => { const s = fs.readFileSync(path.join(dir, f), 'utf8'); let m;
    const re = /(?:leave1|leaveHH|comeBack|ST\.moved)\((?:[^,'()]|\([^()]*\))+,([^;\n]*)/g; while ((m = re.exec(s))) { const a = m[1].split('[')[0]; (a.match(/'[^']+'/g) || []).forEach((q) => { const t = q.slice(1, -1); if (/^(awayjob|awaydiv|awaywid|home)$/.test(t) && t !== 'home') return; if (/^[a-z]+$/i.test(t) && !ST.D.MOVEWHY[t]) { if (t.length < 3) return; } seen[t] = f; }); }
    const rk = /\bk: '(hire|plant|remote|kin|wife|follow|road|cheap|retire)'/g; while ((m = rk.exec(s))) seen[m[1]] = f; });
  const T0L = ST.T.live, LEAVES = {}; ['to find work', 'the city', 'nowhere to live', 'after the divorce', 'after losing the house', 'after losing the farm', 'to be near family', 'a fresh start', 'a job elsewhere'].forEach((t) => { LEAVES[t] = 1; });
  // (Texts handed over in a variable: moveAway, split, the farm, Pleasant View.)
  ['a job elsewhere', 'to be near family', 'a fresh start', 'after the divorce', 'separated', 'to her sister’s', 'to his sister’s', 'Pleasant View in Milford', 'drafted', 'to look after family', 'after the funeral', 'hire', 'plant', 'remote', 'kin', 'wife', 'follow', 'road', 'cheap', 'retire', 'after college', 'after the service'].forEach((t) => { seen[t] = seen[t] || 'by hand'; });
  Object.keys(seen).forEach((t) => { const c = ST.D.MOVEWHY[t]; if (!c || ST.D.MOVERS.indexOf(c) < 0) bad.push('“' + t + '” (' + seen[t] + ') has no reason'); else if (c === 'ot' && t !== 'orphaned') bad.push('“' + t + '” is counted as other'); if (ST.moveWhy(t) !== c) bad.push('ST.moveWhy(“' + t + '”) is ' + ST.moveWhy(t)); });
  // (S10+S11 review: "left town after losing the farm" read "The Dunn family left town ." where the reason had no words.)
  Object.keys(seen).concat('after losing the farm').forEach((t) => { if (!/ /.test(t) || !ST.whyLeft) return; const e = { k: 'left', w: T0L.slice(0, 1), x: { why: t, fam: 1, n: 3 }, d: ST.T.day, i: ST.T.eid + 1, m: 2 }; if (seen[t] && LEAVES[t] && /left town\s*\./.test(ST.text(e))) bad.push('a family that left “' + t + '” has no words for it'); });
  if (Object.keys(seen).length < 25) bad.push('only ' + Object.keys(seen).length + ' texts found');
  if (ST.TUNE.leave18.moves.indexOf('cohort-20-24') < 0 || ST.TUNE.back30.moves.indexOf('cohort-30-34') < 0) bad.push('leave18 or back30 does not move its age group');
  if (bad.length) { console.log('FAIL why people move: ' + bad.join('; ')); process.exitCode = 1; } else console.log('Why people move: ' + Object.keys(seen).length + ' reasons, each under a code.');
  const kw = require('./kinweb.js').selfTest(); kw.forEach((m) => { console.log('FAIL the family web: ' + m); process.exitCode = 1; }); if (!kw.length) console.log('The family web: sisters, cousins and double cousins measured right.');
}
// S1.2-C (Y15, Y89): the tuning desk. Every ST.TUNE key has a value, a note and the real-life measures it moves (each one
// a measure the real-life check knows); tune.js --self (a made-up measure: the suggestion follows the value) and moved.js
// --self (two made-up files: "up a quarter", a 5% move left out, "(on purpose)") in their own nodes.
{
  const MEAS = require('./life.js').MEAS, bad = [];
  Object.keys(ST.TUNE).forEach((k) => {
    const t = ST.TUNE[k];
    if (!t || t.v == null || !t.note || !Array.isArray(t.moves) || !t.moves.length) bad.push(k + ' lacks v, note or moves');
    else t.moves.forEach((m) => { if (!MEAS[m]) bad.push(k + ' moves ' + m + ', which is not a real-life measure'); });
  });
  if (Object.keys(ST.TUNE).length < 25) bad.push('only ' + Object.keys(ST.TUNE).length + ' keys');
  if (bad.length) { console.log('FAIL the tuning desk: ' + bad.join('; ')); process.exitCode = 1; } else console.log('The tuning desk: ' + Object.keys(ST.TUNE).length + ' keys, each with a value, a note and the measures it moves');
  ['tune.js', 'moved.js'].forEach((f) => {
    const r = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, f), '--self'], { encoding: 'utf8' });
    process.stdout.write((r.stdout || '') + (r.stderr || ''));
    if (r.status !== 0) { console.log('FAIL node tests/' + f + ' --self'); process.exitCode = 1; }
  });
}
// S3-D (Y8): names by birth decade. Every list entry has a weight above 0 and no list repeats a name; every first
// decade (D.FYM / D.FYF) names a name in a list of that decade or later and none before; ST.wpick with a fixed roll
// returns the name whose share the roll falls in; a baby of the 1980s is never given a name first given in the 1990s.
{
  const D = ST.D, bad = [];
  [['boys', D.M, D.MW, D.FYM], ['girls', D.F, D.FW, D.FYF]].forEach(([w, L, W, FY]) => {
    if (L.length !== 14) bad.push(w + ': ' + L.length + ' decade lists, not 14');
    L.forEach((n, e) => {
      const dec = D.NDEC + e * 10;
      if (n.length < 80 || n.length > 150) bad.push(w + ' ' + dec + 's: ' + n.length + ' names');
      n.forEach((x, i) => { if (!(W[e][i] > 0)) bad.push(w + ' ' + dec + 's ' + x + ' has no weight'); if (n.indexOf(x) !== i) bad.push(w + ' ' + dec + 's lists ' + x + ' twice'); if (FY[x] > dec) bad.push(w + ' ' + dec + 's lists ' + x + ', first given in the ' + FY[x] + 's'); });
    });
    Object.keys(FY).forEach((x) => { if (!L.some((n) => n.indexOf(x) >= 0)) bad.push(w + ': ' + x + ' has a first decade and is in no list'); });
  });
  const U = new Set(D.L); if (U.size !== D.L.length) bad.push('a surname is listed twice'); if (D.L.length < 450) bad.push('only ' + D.L.length + ' surnames');
  // A fixed roll (wpick's second argument; the town's dice are not touched).
  const L = { n: ['Ann', 'Bea', 'Cy'], c: [2, 3, 6] };
  const got = [0, 0.3, 0.34, 0.49, 0.5, 0.99].map((r) => { try { return ST.wpick(L, r); } catch (e) { return 'threw'; } });
  if (got.join(',') !== 'Ann,Ann,Bea,Bea,Cy,Cy') bad.push('ST.wpick with fixed rolls gave ' + got.join(','));
  const N = ST.NAMEL, e80 = ST.era(ST.dnum(1985, 5, 1));
  ['m', 'f'].forEach((sx) => { const FY = sx === 'm' ? D.FYM : D.FYF; N[sx].next[e80 + 1].n.forEach((x) => { if (FY[x] > D.NDEC + e80 * 10) bad.push('a ' + (sx === 'm' ? 'boy' : 'girl') + ' of the 1980s could be named ' + x); }); });
  // Nobody famous (S20 PREP, D.FAMOUS): every name on the list could come up, and 300 rolls for each surname on it never give one.
  const F = Object.keys(D.FAMOUS), M = new Set([].concat(...D.M)), G = new Set([].concat(...D.F)); if (F.length < 200) bad.push('only ' + F.length + ' famous names');
  F.forEach((x) => { const w = x.split(' '); if (w.length !== 2 || !U.has(w[1]) || !(M.has(w[0]) || G.has(w[0]))) bad.push(x + ' could never come up anyway'); });
  { ST.T = ST.unpack(seven); [...new Set(F.map((x) => x.split(' ')[1]))].forEach((ln) => { for (let i = 0; i < 300; i++) { const n = ST.firstName(i & 1 ? 'm' : 'f', ST.dnum(1895 + i % 13 * 10, 5, 1), ln) + ' ' + ln; if (D.FAMOUS[n]) { bad.push('the town named somebody ' + n); break; } } }); }
  if (bad.length) { console.log('FAIL names: ' + bad.slice(0, 8).join('; ')); process.exitCode = 1; } else console.log('Names: 14 decades of boys\' and girls\' names with weights, ' + D.L.length + ' surnames, the weighted pick and first decades hold; ' + F.length + ' famous names never given');
}
// S5-D (Y11): the calendar. D.CONMO and D.DMO each average 1 within 0.001 (so the tables never change a year's totals);
// ST.wedDay for the same pair and day gives the same day twice and never lands on Christmas Day, Thanksgiving, Easter or
// New Year's Day (500 hashed pairs), never more than 314 days past the engagement, and mostly on a Saturday.
{
  const D = ST.D, bad = [], avg = (a) => a.reduce((x, v) => x + v, 0) / a.length;
  ['CONMO', 'DMO'].forEach((k) => { if (!Array.isArray(D[k]) || D[k].length !== 12 || Math.abs(avg(D[k]) - 1) > 0.001) bad.push('D.' + k + ' does not average 1 over 12 months'); });
  if (Math.abs(D.WEDDOW.reduce((x, v) => x + v, 0) - 1) > 0.001) bad.push('D.WEDDOW does not add up to 1');
  const T = ST.unpack(seven), e0 = T.day; ST.C = Object.assign({ day: e0 }, ST.ymd(e0));
  let sat = 0;
  for (let i = 0; i < 500; i++) {
    const p = { id: 1000 + i * 7 }, q = { id: 3 + i * 13 }, d0 = e0 + 60 + Math.floor(ST.hash(i, 5, 9) * 200);
    const a = ST.wedDay(d0, p, q, e0), b = ST.wedDay(d0, p, q, e0), h = ST.hol(a);
    if (a !== b) bad.push('ST.wedDay gave ' + a + ' then ' + b);
    if (h === 'xmas' || h === 'thanks' || h === 'easter' || h === 'newyear') bad.push('a wedding planned on ' + h + ' (' + ST.dateStr(a) + ')');
    if (a < d0 || a > e0 + 314) bad.push('a wedding ' + (a - e0) + ' days after the engagement');
    if (ST.ymd(a).dow === 6) sat++;
  }
  if (sat < 330 || sat > 450) bad.push(sat + ' of 500 weddings on a Saturday');
  if (bad.length) { console.log('FAIL the calendar: ' + bad.slice(0, 6).join('; ')); process.exitCode = 1; } else console.log('The calendar: the month tables average 1, 500 wedding days the same twice, none on a holiday, ' + sat + ' of 500 on a Saturday: ok.');
}
// S11-D (Y16): Towns like ours. Made-up counts against made-up real rows: a difference is named only when it is bigger than
// chance and the real figure was checked; every cause is a real story from the ten years before the count, and no secret.
{
  if (!ST.D.REAL) require('../src/yard.js'); if (!ST.Z) require('../src/close.js'); if (!ST.W) require('../src/words.js');
  const T = ST.unpack(seven), W = ST.W, bad = [], cen0 = T.cen, real0 = ST.D.REAL;
  const row = (over) => Object.assign({ y: 1980, n: 330, hh: 110, age: new Array(36).fill(9), kinds: { couple: 70, alone: 25, single: 9, three: 4, other: 2 }, ms: { married: 140, widowed: 18, divorced: 14, never: 40 }, born: 90, church: 90, drink: 8, smoke: -1 }, over);
  const real = (chk) => real0.map((r) => (r.dec === 1980 || r.dec === 1970 ? Object.assign({}, r, r.m === 'pph' && r.dec === 1980 ? { lo: 2.7, hi: 3, chk: chk } : {}) : r));
  const run = (r, chk) => { T.cen = [r]; ST.D.REAL = real(chk); W.cache.clear(); return { all: W.likeUs(1980), named: W.likeNamed(1980), card: W.likeCard(1980), say: W.likeSay(1980).text }; };
  try {
    const big = run(row({ n: 429 }), 1), pp = big.all.find((x) => x.m === 'pph');
    if (!pp || !pp.sig || pp.side !== 1 || !big.named.some((x) => x.m === 'pph')) bad.push('3.9 people a home over 110 homes is not named: ' + JSON.stringify(pp));
    const small = run(row({ n: 341 }), 1).all.find((x) => x.m === 'pph'); if (!small || small.sig) bad.push('3.1 people a home over 110 homes is called different');
    const rough = run(row({ n: 429 }), 0); if (rough.named.some((x) => x.m === 'pph') || (/people to a home/.test(rough.card) && !/^Probably /.test(rough.card)) || /people to a home/.test(rough.say)) bad.push('an unchecked figure is named: ' + rough.card + ' / ' + rough.say);
    if (run({ y: 1980, none: 1 }, 1).all.length) bad.push('a year with no count compares something');
    const part = run({ y: 1980, n: 324, age: new Array(36).fill(9), part: 1 }, 1).all; if (part.length !== 2 || part.some((x) => x.m !== 'young' && x.m !== 'old')) bad.push('a rebuilt count compares more than ages: ' + part.map((x) => x.m).join(' '));
    // Every measure pushed far out both ways on every real count: the causes must hold up. An empty band makes all differ.
    let whys = 0;
    [1, -1].forEach((s) => {
      T.cen = cen0; ST.D.REAL = real0.map((r) => Object.assign({}, r, s > 0 ? { lo: 1e-6, hi: 2e-6 } : { lo: r.hi * 1.5 + 0.2, hi: r.hi * 2 + 0.3 })); W.cache.clear();
      cen0.forEach((r) => W.likeUs(r.y).forEach((x) => {
        const a = ST.dnum(r.y - 10, 3, 1), b = ST.dnum(r.y, 3, 1);
        if (x.why.length > 2) bad.push(x.m + ' has ' + x.why.length + ' causes');
        x.why.forEach((i) => { const e = T.ei[i]; whys++; if (!e || e.d < a || e.d >= b) bad.push(x.m + ' ' + r.y + ' names a cause outside its ten years'); else if (ST.hushed(e)) bad.push(x.m + ' ' + r.y + ' names a secret (' + e.k + ')'); });
        if (/undefined|NaN/.test(x.words)) bad.push(x.words);
      }));
    });
    if (whys < 10) bad.push('only ' + whys + ' causes found with every number pushed out');
  } catch (e) { bad.push(e.stack); } finally { T.cen = cen0; ST.D.REAL = real0; W.cache.clear(); }
  if (bad.length) { console.log('FAIL Towns like ours: ' + bad.slice(0, 5).join('; ')); process.exitCode = 1; } else console.log('Towns like ours: named only past chance and against a checked figure, causes real, in their years and public: ok.');
}
// S1.2-A (Y2): the census only counts. Made twice on the same day it is the same row, and the counting changes nothing in
// the town; a town reopened from its save (the light one the app writes, and the full one) keeps T.cen to the byte; each
// old save opens with its counts rebuilt from the dates (part rows), and making the step again changes nothing.
{
  const T = ST.unpack(seven), y = ST.year(T.day), before = ST.pack();
  const a = JSON.stringify(ST.X.census(T, y)), b = JSON.stringify(ST.X.census(T, y));
  if (a !== b) { console.log('FAIL the census made twice on one day gives two different rows'); process.exitCode = 1; }
  if (ST.pack() !== before) { console.log('FAIL making a census changed the town'); process.exitCode = 1; }
  const c0 = JSON.stringify(T.cen), c1 = JSON.stringify(ST.unpack(ST.packLight()).cen), c2 = JSON.stringify(ST.unpack(before).cen);
  if (c0 !== c1 || c0 !== c2) { console.log('FAIL a town reopened from its save has a different census'); process.exitCode = 1; }
  if (!T.cen.length || !T.cen[0].f) { console.log('FAIL seed 7 has no founding count'); process.exitCode = 1; }
  const fs = require('fs'), path = require('path'), zlib = require('zlib');
  ['old-save-build4.json.gz', 'old-save-build14.json.gz', 'old-save-prev.json.gz'].forEach((f) => {
    const raw = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, f))).toString(), v0 = JSON.parse(raw).v || 0, U = ST.unpack(raw), k = JSON.stringify(U.cen);
    // A save written at data version 6 or later kept its own counts (from S1.5 on, old-save-prev.json.gz is one).
    if (v0 >= 6) { if (!U.cen || !U.cen.length || !U.cen[0].f || U.cen.some((r) => r.part)) { console.log('FAIL ' + f + ': its own counts did not come through (' + k.slice(0, 200) + ')'); process.exitCode = 1; } return; }
    if (!U.cen || !U.cen.length || !U.cen.every((r) => r.part || r.none)) { console.log('FAIL ' + f + ': its counts were not rebuilt (' + k + ')'); process.exitCode = 1; return; }
    ST.X.VSTEP[6](U); if (JSON.stringify(U.cen) !== k) { console.log('FAIL ' + f + ': the census step run twice changed the town'); process.exitCode = 1; }
  });
  if (!process.exitCode) console.log('The census: the same row made twice, kept to the byte through a save, old saves rebuilt (' + T.cen.length + ' counts on seed 7): ok.');
}
