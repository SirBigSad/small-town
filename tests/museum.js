// The old-saves museum (S0.7-B, Y86): every release opens the towns saved by earlier releases before it is posted.
//   node tests/museum.js                  the last 12 releases' town-2y.json.gz (downloaded with gh, into tests/.museum/,
//                                         gitignored; skipped quietly offline or for releases that have none), the kept
//                                         saves tests/old-save-build4.json.gz, old-save-build14.json.gz, old-save-prev.json.gz
//                                         and every bottle in tests/bottles/. For each save: the people are read from the
//                                         raw save (name, birth, death, parents, husband or wife, children) and compared
//                                         with the town opened by this code; a change fails unless a repair that says it
//                                         may change that field (ST.noteRepair(name, fields), sim4.js) was made while that
//                                         save opened. Then the laws of its own version, a year played, the self-check,
//                                         and 30 days saved-and-reopened against 30 days left running. Exit 1 on any
//                                         failure: build.yml runs it before the APK, so a failure stops the release.
//   node tests/museum.js --offline        the kept saves only
//   node tests/museum.js --also <file>    one more save (build.yml: this build's own town-2y.json.gz, just made)
//   node tests/museum.js --make <file>    founds seed = GITHUB_RUN_NUMBER (or --seed n), plays 2 years and writes the
//                                         lighter save gzipped: the release file town-2y.json.gz (build.yml)
//   node tests/museum.js --self-test      a save with one person's first name changed by a fake upgrade is caught; a
//                                         change to a husband or wife made by a fake repair that says so passes, and the
//                                         same change with no repair counted fails (check.js runs it)
// Releases are listed through GitHub's REST API (gh api .../releases), as gh release list needs GraphQL.
'use strict';
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'audit', 'laws'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process'), F = require('./found.js');
const ARGV = process.argv.slice(2), opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const QUIET = ARGV.includes('--quiet'), say = (m) => { if (!QUIET) console.log(m); };
// The fields of a person that opening a town must never change (not nk, which X.tidy may change on purpose).
const FIELDS = ['fn', 'ln', 'b', 'd', 'pa', 'sp', 'kids'];
const WORD = { fn: 'first name', ln: 'last name', b: 'birth', d: 'death', pa: 'parents', sp: 'husband or wife', kids: 'children' };
const gz = (file) => zlib.gunzipSync(fs.readFileSync(file)).toString();

// A save opened with this code, with the repairs made while it opened ({ name: [fields] }).
function open(str) {
  const repairs = {}, keep = ST.noteRepair;
  ST.noteRepair = (name, fields) => { const r = repairs[name] || (repairs[name] = []); (fields || []).forEach((f) => { if (r.indexOf(f) < 0) r.push(f); }); };
  try { return { T: ST.unpack(str), repairs: repairs }; } finally { ST.noteRepair = keep; }
}
// Everyone in the raw save against the opened town. Each change is a line, unless a counted repair declared the field.
function compare(str, T, repairs) {
  const before = JSON.parse(str).P.map(ST.fat), lines = [], by = {};
  Object.keys(repairs).forEach((n) => repairs[n].forEach((f) => { (by[f] = by[f] || []).push(n); }));
  let more = 0;
  before.forEach((p, i) => {
    const q = T.P[i];
    FIELDS.forEach((f) => {
      const a = JSON.stringify(p[f]), b = JSON.stringify(q ? q[f] : undefined);
      if (a === b || by[f]) return;
      if (lines.length < 5) lines.push((p.fn + ' ' + p.ln) + ' (#' + i + '): ' + WORD[f] + ' changed from ' + a + ' to ' + b + ' on opening, and no repair made while it opened says it may change ' + f + (Object.keys(repairs).length ? ' (repairs made: ' + Object.keys(repairs).map((n) => n + ' [' + repairs[n].join(', ') + ']').join(', ') + ')' : ' (no repair was made)'));
      else more++;
    });
  });
  if (more) lines.push('and ' + more + ' more changes');
  return lines;
}
// One save through the whole museum: open and compare, its laws, a year, the self-check, 30 days reopened.
function visit(label, str) {
  const bad = [], no = (m) => bad.push(label + ': ' + m);
  try {
    const o = open(str), T = o.T;
    compare(str, T, o.repairs).forEach(no);
    ST.lawLines(ST.lawCheck(T)).slice(0, 3).forEach((m) => no('on opening, ' + m));
    for (let i = 0; i < 365; i++) ST.stepDay();
    ST.audit(T).slice(0, 3).forEach((m) => no('after a year, ' + m));
    const s = ST.pack(); for (let i = 0; i < 30; i++) ST.stepDay(); const kept = ST.pack();
    open(s); for (let i = 0; i < 30; i++) { ST.stepDay(); if (i % 10 === 9) open(ST.pack()); }
    if (ST.pack() !== kept) no('30 days after saving and reopening went differently from 30 days left running');
    return { bad: bad, people: T.live.length, year: ST.year(T.day) };
  } catch (e) { no('broke: ' + e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).map((x) => x.trim()).join(' ')); return { bad: bad }; }
}

// The saves: [label, build number or null, save text].
function releaseSaves() {
  if (ARGV.includes('--offline')) return [];
  const dir = path.join(__dirname, '.museum'), got = [];
  let list;
  try { list = JSON.parse(cp.execFileSync('gh', ['api', 'repos/{owner}/{repo}/releases?per_page=12'], { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 })); }
  catch (e) { say('Releases: GitHub could not be asked, so only the saves kept here.'); return []; }
  fs.mkdirSync(dir, { recursive: true });
  list.slice(0, 12).forEach((r) => {
    const a = (r.assets || []).find((x) => x.name === 'town-2y.json.gz'), n = +((/(\d+)$/.exec(r.tag_name) || [])[1]) || null;
    if (!a) return; // a release from before S0.7 has no saved town
    const file = path.join(dir, r.tag_name + '.json.gz');
    try {
      if (!fs.existsSync(file)) fs.writeFileSync(file, cp.execFileSync('gh', ['api', '-H', 'Accept: application/octet-stream', 'repos/{owner}/{repo}/releases/assets/' + a.id], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000, maxBuffer: 64 << 20 }));
      got.push(['release ' + r.tag_name, n, gz(file)]);
    } catch (e) { say('Releases: the town of ' + r.tag_name + ' could not be downloaded; skipped.'); }
  });
  return got;
}
function keptSaves() {
  const got = [];
  [['old-save-build4.json.gz', 4], ['old-save-build14.json.gz', 14], ['old-save-prev.json.gz', null]].forEach((x) => { const f = path.join(__dirname, x[0]); if (fs.existsSync(f)) got.push([x[0], x[1], gz(f)]); });
  const bd = path.join(__dirname, 'bottles');
  if (fs.existsSync(bd)) fs.readdirSync(bd).sort().forEach((f) => {
    try { const b = require('./bottle.js').readBottle(path.join(bd, f)), t = b.town || b.first; if (t) got.push(['bottle ' + f, +(b.header && b.header.build) || null, t]); }
    catch (e) { got.push(['bottle ' + f, null, '{"broken":"' + e.message.replace(/"/g, "'") + '"}']); }
  });
  return got;
}

function selfTest() {
  const str = gz(path.join(__dirname, 'old-save-build14.json.gz')), X = ST.X, up = X.upgrade, bad = [];
  const no = (m) => bad.push(m);
  const raw = JSON.parse(str).P, k = raw.findIndex((p) => p.sp >= 0 && !p.d), j = raw.findIndex((p, i) => i !== k && p.sp >= 0 && !p.d && p.id !== raw[k].sp);
  const run = (fake) => { X.upgrade = (T) => { up(T); fake(T); }; try { const o = open(str); return compare(str, o.T, o.repairs); } finally { X.upgrade = up; } };
  try {
    if (compare(str, open(str).T, {}).length) no('the build 14 save changes on opening with no fault planted');
    const a = run((T) => { T.P[k].fn = 'Zebediah'; });
    if (!a.length || !/first name/.test(a[0])) no('a first name changed by a fake upgrade was not caught');
    const b = run((T) => { T.P[k].sp = j; ST.noteRepair('fakewed', ['sp']); });
    if (b.length) no('a change to a husband or wife made by a counted repair that says so was caught: ' + b[0]);
    const c = run((T) => { T.P[k].sp = j; });
    if (!c.length || !/husband or wife/.test(c[0])) no('a change to a husband or wife with no repair counted was not caught');
    if (!bad.length) say('museum.js --self-test: a first name changed on opening is caught; a husband changed by a counted repair passes, and without the repair is caught (' + c[0].replace(/ \(no repair.*/, '') + ').');
  } catch (e) { no('broke: ' + e.message); } finally { X.upgrade = up; }
  return bad;
}

let bad = [];
if (ARGV.includes('--self-test')) bad = selfTest();
else if (ARGV.includes('--make')) {
  const out = path.resolve(opt('--make', 'town-2y.json.gz')), seed = +opt('--seed', process.env.GITHUB_RUN_NUMBER || 1);
  F.found(seed); for (let i = 0; i < 730; i++) ST.stepDay();
  fs.writeFileSync(out, zlib.gzipSync(ST.packLight()));
  say('Museum: seed ' + seed + ' founded and played 2 years; its save (' + Math.round(fs.statSync(out).size / 1024) + ' KB) is in ' + path.relative(process.cwd(), out) + '.');
} else {
  const also = opt('--also', null), saves = releaseSaves().concat(keptSaves(), also ? [['this build\'s own save', null, gz(also)]] : []), t0 = Date.now();
  saves.forEach((s) => {
    const r = visit(s[0], s[2]);
    if (r.bad.length) r.bad.forEach((m) => { bad.push(m); console.log('FAIL ' + m); });
    else say('  ' + s[0] + ': opens, ' + r.people + ' people, played to ' + r.year + ', saves and reopens: ok.');
  });
  const bs = saves.map((s) => s[1]).filter((n) => n != null), from = Math.min.apply(null, bs), to = Math.max.apply(null, bs);
  if (!bad.length) console.log('Museum: ' + saves.length + ' saves' + (bs.length ? ' from build ' + from + ' to build ' + to : '') + ' open and play a year cleanly (' + Math.round((Date.now() - t0) / 1000) + ' s).');
}
if (bad.length) { bad.forEach((m) => { if (ARGV.includes('--self-test')) console.log('FAIL museum.js --self-test: ' + m); }); console.log(bad.length + ' problems'); process.exitCode = 1; }
