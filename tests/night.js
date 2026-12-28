// The night shift's report (PLAN-REAL S0.7-C, Y90). .github/workflows/night.yml runs the slow checks every night; each
// job ends with --wrap, and the last job runs the report.
//   node tests/night.js --wrap <job> <log> <exit>   one job's result from its log: night/<job>.json
//                                                  { job, ok, problems: [{ key, title, words, replay }], numbers, line }
//   node tests/night.js                             the report: reads night/*.json (the jobs' files and many.js's shard files
//                                                  night/many-<i>.json), writes one plain-words summary (night/summary.md),
//                                                  keeps ONE issue titled "Night shift" (label night) with it, opens one issue
//                                                  per new kind of problem (its key: the test and the problem's first line,
//                                                  numbers left out) with the words and the replay command, and closes any
//                                                  open night issue whose problem the run no longer sees ("Not seen on Dec 23").
//                                                  From day 45 after the last commit it warns that GitHub will pause the
//                                                  night shift at day 60, and says how to switch it back on.
//   node tests/night.js --dry                       the same, printing the gh commands instead of running them
//   node tests/night.js --self-test                 three fake job results (one new problem, one gone, one still there),
//                                                  dry: exactly one issue opened, one closed, one kept (check.js runs it)
// The issues are public (the repo is): they quote test output only, never a bottle's contents, a flag's note or anything
// else from the owner's phone. Tests only: nothing here is in the app.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..');
const ARGV = process.argv.slice(2), opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayWords = (d) => MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
const num = (n) => Number(n).toLocaleString('en-US');
const and = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
// What the job is, in words, by the start of its name.
const FAMILY = { long: '200 years', shard: '500 towns', many: '500 towns', museum: 'Museum', monkey: 'Monkey', life: 'Real life', story: 'Story report card', text: 'Words', slow: 'Speed', leak: 'Leaks', hear: 'Hearing' };
const family = (job) => String(job).split('-')[0];

// ---------- one problem ----------
// The key leaves out every number, date and month (seed 1347 and seed 1213 breaking the same way is one kind of problem)
// and the replay part.
function keyOf(job, line) {
  const l = String(line).replace(/\.?\s*Replay with .*$/, '').replace(new RegExp('\\b(' + MON.join('|') + ')\\b', 'g'), 'Mon')
    .replace(/\$?-?\d[\d,.]*/g, '#').replace(/\s+/g, ' ').trim();
  return family(job) + ': ' + l.slice(0, 110);
}
function problem(job, first, more, replay) {
  const t = String(first).replace(/^(FAIL|STOP)\s+/, '');
  return { key: keyOf(job, t), title: 'Night shift: ' + (FAMILY[family(job)] || job) + ': ' + t.replace(/\.?\s*Replay with .*$/, '').slice(0, 90), words: [t].concat(more || []).slice(0, 20).join('\n'), replay: replay || '' };
}

// ---------- --wrap: one job's log into night/<job>.json ----------
function wrap(job, logFile, exit) {
  const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '', lines = log.split('\n').map((l) => l.replace(/\s+$/, '')).filter(Boolean);
  const fam = family(job), out = { job: job, ok: +exit === 0, problems: [], numbers: {}, line: '' };
  const fails = lines.filter((l) => /^(FAIL|STOP)\b/.test(l));
  const replayOf = (l) => { const m = /Replay with (\S+)/.exec(l); return m ? 'node tests/many.js --replay ' + m[1].replace(/[.,]$/, '') : ''; };
  if (fam === 'monkey') {
    const rp = lines.find((l) => /^Replay: /.test(l)), sh = lines.find((l) => /^Shortest way/.test(l));
    fails.forEach((l) => out.problems.push(problem(job, l, sh ? [sh] : [], rp ? rp.replace(/^Replay: /, '') : '')));
    const ok = lines.find((l) => /^Monkey seed \d+: .* nothing broke/.test(l)); if (ok) out.line = ok;
  } else if (fam === 'long') {
    const seed = (/^long-(\d+)/.exec(job) || [])[1];
    fails.forEach((l) => out.problems.push(problem(job, l, [], 'node tests/long.js --seeds ' + seed)));
    const tsv = path.join(__dirname, 'long-out', 'seed-' + seed + '.tsv'), mon = path.join(__dirname, 'long-out', 'money-' + seed + '.tsv');
    if (fs.existsSync(tsv)) {
      const rows = fs.readFileSync(tsv, 'utf8').trim().split('\n').slice(1).map((r) => r.split('\t'));
      if (rows.length) { const ppl = rows.map((r) => +r[1]); out.numbers = { seed: +seed, years: +rows[rows.length - 1][0] - (+rows[0][0]) + 5, low: Math.min.apply(null, ppl), high: Math.max.apply(null, ppl) }; }
    }
    if (fs.existsSync(mon)) { const rows = fs.readFileSync(mon, 'utf8').trim().split('\n').slice(1).map((r) => r.split('\t')); out.numbers.moneyYears = rows.length; out.numbers.moneyBad = rows.filter((r) => r[1] !== '1').length; }
  } else {
    fails.forEach((l) => out.problems.push(problem(job, l, [], replayOf(l))));
    const ok = lines.find((l) => /^Museum: \d+ saves/.test(l)) || ''; if (ok) out.line = ok;
  }
  // A check that crashed says so itself (night issue #68): the error's own words, and the first line of ours it came from.
  if (!out.ok && !out.problems.length) {
    const ei = lines.findIndex((l) => /^(\w*Error|Uncaught.*Error)\b.*: /.test(l)), at = ei >= 0 ? lines.slice(ei).map((l) => /((?:tests|src)\/[\w./-]+\.js:\d+)/.exec(l)).find(Boolean) : null;
    if (ei >= 0) out.problems.push(problem(job, 'the ' + job + ' check crashed' + (at ? ' at ' + at[1] : '') + ': ' + lines[ei], lines.slice(Math.max(0, ei - 6), ei + 6), ''));
  }
  if (!out.ok && !out.problems.length) out.problems.push(problem(job, 'the ' + job + ' check stopped without saying why', lines.slice(-8), ''));
  // A job that found its problems but exited 0 (or the reverse) is judged by its problems.
  out.ok = out.ok && !out.problems.length;
  const dir = path.join(ROOT, 'night'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, job + '.json'), JSON.stringify(out, null, 1));
  console.log('night/' + job + '.json: ' + (out.ok ? 'ok' : out.problems.length + ' problems'));
}

// ---------- the report ----------
// Reads a folder of results. Returns { jobs: [job results], shards: [many.js shard files] }.
function readDir(dir) {
  const jobs = [], shards = [];
  if (fs.existsSync(dir)) fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
    let o; try { o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { jobs.push({ job: f.replace(/\.json$/, ''), ok: false, problems: [problem(f.replace(/\.json$/, ''), 'its result file could not be read', [], '')], numbers: {} }); return; }
    if (o && Array.isArray(o.rows)) shards.push(o); else if (o && o.job) jobs.push(o);
  });
  return { jobs: jobs, shards: shards };
}
// The jobs every night has (from night.yml); a later stage's job counts only once its result is there.
const EXPECT = ['long-3', 'long-7', 'long-11', 'shard-0', 'shard-1', 'shard-2', 'shard-3', 'shard-4', 'shard-5', 'shard-6', 'shard-7', 'museum', 'monkey-1', 'monkey-2', 'monkey-3'];
function report(res, o) {
  const now = o.now, when = dayWords(now), problems = [], lines = [], expect = o.expect || EXPECT;
  const got = {}; res.jobs.forEach((j) => { got[j.job] = j; (j.problems || []).forEach((p) => problems.push(p)); });
  const missing = expect.filter((j) => !got[j]);
  missing.forEach((j) => problems.push(problem(j, 'the ' + j + ' check did not report (it may have been cut off or not started)', [], '')));
  // 500 towns.
  const rows = [].concat(...res.shards.map((s) => s.rows || []));
  if (rows.length) {
    const broke = rows.filter((r) => r.fail), ok = rows.filter((r) => !r.fail && r.m && r.m.pop != null);
    let l = num(rows.length) + ' towns, ' + (res.shards[0].years || 5) + ' years each: ' + (broke.length ? broke.length + ' broke (seed ' + and(broke.slice(0, 5).map((r) => String(r.seed))) + (broke.length > 5 ? ' and more' : '') + ').' : 'none broke.');
    if (ok.length) { const lo = ok.reduce((a, r) => (r.m.pop < a.m.pop ? r : a)), hi = ok.reduce((a, r) => (r.m.pop > a.m.pop ? r : a)); l += ' Fewest people: seed ' + lo.seed + ', ' + num(lo.m.pop) + '; most: seed ' + hi.seed + ', ' + num(hi.m.pop) + '.'; }
    lines.push(l);
  } else if (expect.some((j) => family(j) === 'shard')) lines.push('500 towns: no results.');
  // 200 years.
  const longs = res.jobs.filter((j) => family(j.job) === 'long').sort((a, b) => (a.numbers.seed || 0) - (b.numbers.seed || 0));
  longs.forEach((j) => { const n = j.numbers || {}; lines.push((n.years ? num(n.years) + ' years' : '200 years') + ': seed ' + (n.seed != null ? n.seed : j.job.split('-')[1]) + (n.low != null ? ' stays between ' + num(n.low) + ' and ' + num(n.high) + ' people' : '') + (j.ok ? '.' : ', and stopped: ' + j.problems[0].words.split('\n')[0] + '.')); });
  if (longs.length) {
    const moneyBad = longs.filter((j) => (j.numbers.moneyBad || 0) > 0 || (j.problems || []).some((p) => /ledger|dollar|money|\$/i.test(p.words)));
    lines.push(moneyBad.length ? 'Money: not every dollar is accounted for (seed ' + and(moneyBad.map((j) => String(j.numbers.seed))) + ').' : 'Money: every dollar accounted for.');
  }
  // The museum.
  const mu = got.museum; if (mu) lines.push(mu.ok ? (mu.line || 'Museum: every old save opens.').replace(/ open and play a year cleanly.*$/, ' open and play a year.') : 'Museum: ' + mu.problems.length + ' problem' + (mu.problems.length === 1 ? '' : 's') + ' opening old saves.');
  // The monkey.
  const mk = res.jobs.filter((j) => family(j.job) === 'monkey');
  if (mk.length) { const bad = mk.filter((j) => !j.ok); lines.push('Monkey: seed ' + and(mk.map((j) => j.job.split('-')[1])) + ', 2,000 random taps each: ' + (bad.length ? 'seed ' + and(bad.map((j) => j.job.split('-')[1])) + ' broke something.' : 'nothing broke.')); }
  // Later stages' jobs.
  res.jobs.filter((j) => ['long', 'shard', 'museum', 'monkey'].indexOf(family(j.job)) < 0).forEach((j) => lines.push((FAMILY[family(j.job)] || j.job) + ': ' + (j.ok ? (j.line || 'all well.') : j.problems.length + ' problem' + (j.problems.length === 1 ? '' : 's') + '.')));
  const head = 'Night shift, ' + when + ': ' + (problems.length ? 'all well except ' + problems.length + '.' : 'all well.');
  // GitHub pauses a scheduled workflow after 60 days with nothing pushed: from day 45, say so.
  const pause = [];
  if (o.lastCommit) {
    const days = Math.floor((now - o.lastCommit) / 86400000);
    if (days >= 45) pause.push('', 'The night shift will pause on ' + dayWords(new Date(o.lastCommit.getTime() + 60 * 86400000)) + ' unless something is pushed. If it has paused, switch it back on in the GitHub app: open the repo, then Actions, Night shift, and Enable workflow.');
  }
  return { head: head, lines: lines, problems: problems, pause: pause };
}
const MARK = (key) => '<!-- night-key: ' + key.replace(/--/g, '- -') + ' -->';
const keyIn = (body) => { const m = /<!-- night-key: ([\s\S]*?) -->/.exec(body || ''); return m ? m[1] : null; };
// What to do on GitHub for a report, given the open night issues [{ number, title, body }]: a list of
// { op: 'label' | 'create' | 'edit' | 'close', number, title, body, comment }.
function plan(r, open, when, runUrl) {
  const ops = [], have = {}, seen = {};
  let summary = null;
  open.forEach((i) => { const k = keyIn(i.body); if (k === 'summary' || i.title === 'Night shift') summary = summary || i; else if (k) have[k] = i; });
  const fresh = [];
  r.problems.forEach((p) => {
    if (seen[p.key]) return; seen[p.key] = 1;
    if (have[p.key]) return;
    fresh.push(p);
    ops.push({ op: 'create', title: p.title.slice(0, 200), body: '```\n' + p.words + '\n```\n' + (p.replay ? '\nTo see it again on a computer:\n\n```\n' + p.replay + '\n```\n' : '') + (runUrl ? '\nFound by ' + runUrl + '\n' : '') + '\n' + MARK(p.key) });
  });
  Object.keys(have).forEach((k) => { if (!seen[k]) ops.push({ op: 'close', number: have[k].number, comment: 'Not seen on ' + when + '.' }); });
  const kept = Object.keys(have).filter((k) => seen[k]).map((k) => have[k]);
  const body = [r.head, ''].concat(r.lines.map((l) => '- ' + l)).concat(r.pause)
    .concat(r.problems.length ? ['', 'Problems (each has its own issue, labelled night):'].concat(Object.keys(seen).map((k) => '- ' + (have[k] ? '#' + have[k].number + ' ' : '') + r.problems.find((p) => p.key === k).title.replace(/^Night shift: /, ''))) : [])
    .concat(runUrl ? ['', 'The run: ' + runUrl] : []).concat(['', MARK('summary')]).join('\n');
  ops.unshift(summary ? { op: 'edit', number: summary.number, body: body } : { op: 'create', title: 'Night shift', body: body, summary: 1 });
  ops.unshift({ op: 'label' });
  return { ops: ops, body: body, fresh: fresh, kept: kept };
}
// Through GitHub's REST API (gh api), with the repo from GITHUB_REPOSITORY. --dry prints the calls instead.
const REPO = () => process.env.GITHUB_REPOSITORY || 'SirBigSad/small-town';
function ghArgs(o) {
  const R = 'repos/' + REPO();
  if (o.op === 'label') return [['api', R + '/labels', '-f', 'name=night', '-f', 'color=1d6b4a', '-f', 'description=Found by the night shift']];
  if (o.op === 'create') return [['api', R + '/issues', '-f', 'title=' + o.title, '-f', 'body=' + o.body, '-f', 'labels[]=night']];
  if (o.op === 'edit') return [['api', '-X', 'PATCH', R + '/issues/' + o.number, '-f', 'body=' + o.body]];
  return [['api', R + '/issues/' + o.number + '/comments', '-f', 'body=' + o.comment], ['api', '-X', 'PATCH', R + '/issues/' + o.number, '-f', 'state=closed']];
}
const gh = (args, dry, quiet) => {
  if (dry) { console.log('gh ' + args.map((a) => (/^[\w./:#{}=-]+$/.test(a) ? a : JSON.stringify(a.length > 140 ? a.slice(0, 140) + '…' : a))).join(' ')); return ''; }
  const r = cp.spawnSync('gh', args, { encoding: 'utf8' });
  if (r.status !== 0 && !quiet) console.log('gh ' + args.slice(0, 3).join(' ') + ' failed: ' + (r.stderr || r.stdout || '').trim().split('\n')[0]);
  return r.status === 0 ? r.stdout || '' : '';
};
function lastCommit() { try { return new Date(+cp.execSync('git log -1 --format=%ct', { cwd: ROOT, encoding: 'utf8' }).trim() * 1000); } catch (e) { return null; } }
function run(o) {
  const res = readDir(o.dir), now = o.now || new Date(), r = report(res, { now: now, lastCommit: o.lastCommit === undefined ? lastCommit() : o.lastCommit, expect: o.expect });
  let open = o.open;
  if (!open && o.dry) open = [];
  if (!open) { try { open = JSON.parse(gh(['api', 'repos/' + REPO() + '/issues?labels=night&state=open&per_page=100'], false) || '[]').filter((i) => !i.pull_request); } catch (e) { open = []; } }
  const runUrl = process.env.GITHUB_RUN_ID && process.env.GITHUB_REPOSITORY ? (process.env.GITHUB_SERVER_URL || 'https://github.com') + '/' + process.env.GITHUB_REPOSITORY + '/actions/runs/' + process.env.GITHUB_RUN_ID : '';
  const p = plan(r, open, dayWords(now), runUrl);
  if (!o.quiet) { console.log(r.head); r.lines.forEach((l) => console.log('  ' + l)); r.pause.forEach((l) => { if (l) console.log('  ' + l); }); }
  try { fs.mkdirSync(o.dir, { recursive: true }); fs.writeFileSync(path.join(o.dir, 'summary.md'), p.body + '\n'); } catch (e) { /* the summary is also in the issue */ }
  p.ops.forEach((x) => ghArgs(x).forEach((c) => gh(c, o.dry, x.op === 'label')));
  return p;
}

// ---------- --self-test ----------
function selfTest() {
  const bad = [], no = (m) => bad.push(m), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'night-'));
  try {
    const w = (name, o) => fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(o));
    const still = problem('monkey-2', 'FAIL Monkey seed 2 broke at step 1,312 on seed 7: the screen shows "NaN" (on person)', [], 'node tests/monkey.js --replay "town wheel people"');
    const fresh = problem('shard-3', 'FAIL Town 1347 broke on Mar 3, 2029: cannot read \'staff\' of undefined in casework (sim3.js:120). Replay with tests/caught/1347-103208.json.gz', [], 'node tests/many.js --replay tests/caught/1347-103208.json.gz');
    w('long-7', { job: 'long-7', ok: true, problems: [], numbers: { seed: 7, years: 200, low: 240, high: 330, moneyYears: 200, moneyBad: 0 } });
    w('monkey-2', { job: 'monkey-2', ok: false, problems: [still], numbers: {} });
    w('shard-3', { job: 'shard-3', ok: false, problems: [fresh], numbers: {} });
    w('many-3', { shard: 3, of: 8, towns: 500, years: 5, rows: [{ seed: 1003, m: { pop: 301 } }, { seed: 1011, m: { pop: 280 } }, { seed: 1347, fail: { error: 'x' } }] });
    // The same kind of problem in another town is the same issue: seed 1213 instead of 1347.
    if (keyOf('shard-1', 'Town 1213 broke on Jun 9, 2030: cannot read \'staff\' of undefined in casework (sim3.js:120). Replay with tests/caught/1213-1.json.gz') !== fresh.key) no('the same problem in another town and on another day got a different key');
    const gone = { number: 12, title: 'Night shift: 200 years: seed 3 stops', body: 'old\n\n' + MARK('long: STOP seed #, year # (#): the town has # people') };
    const open = [{ number: 5, title: 'Night shift', body: 'yesterday\n\n' + MARK('summary') }, gone, { number: 14, title: still.title, body: 'x\n' + MARK(still.key) }];
    const log = []; const keep = console.log; console.log = (m) => log.push(String(m));
    let p; try { p = run({ dir: dir, dry: true, open: open, now: new Date(Date.UTC(2026, 11, 16)), lastCommit: new Date(Date.UTC(2026, 9, 25)), expect: ['long-7', 'monkey-2', 'shard-3'], quiet: false }); } finally { console.log = keep; }
    const creates = p.ops.filter((x) => x.op === 'create'), closes = p.ops.filter((x) => x.op === 'close'), edits = p.ops.filter((x) => x.op === 'edit');
    if (creates.length !== 1 || creates[0].title !== fresh.title) no('expected exactly one new issue (the new problem), got ' + creates.length);
    if (closes.length !== 1 || closes[0].number !== 12 || !/Not seen on Dec 16/.test(closes[0].comment)) no('expected the gone problem (#12) closed with "Not seen on Dec 16"');
    if (p.kept.length !== 1 || p.kept[0].number !== 14) no('expected the problem still there (#14) kept open');
    if (edits.length !== 1 || edits[0].number !== 5) no('expected the one Night shift issue (#5) edited, not a new one');
    const body = edits.length ? edits[0].body : '';
    if (!/^Night shift, Dec 16: all well except 2\./.test(body)) no('the summary does not start "Night shift, Dec 16: all well except 2.": ' + body.split('\n')[0]);
    if (!/200 years: seed 7 stays between 240 and 330 people/.test(body) || !/Money: every dollar accounted for/.test(body) || !/3 towns, 5 years each: 1 broke \(seed 1347\)/.test(body)) no('the summary is missing its lines:\n' + body);
    if (!/will pause on Dec 24/.test(body)) no('52 days after the last commit the summary should say the night shift pauses on Dec 24');
    if (!log.some((l) => /^gh api repos\/[^ ]+\/issues -f /.test(l))) no('--dry did not print the gh commands');
    if (!bad.length) console.log('night.js --self-test: one new problem opened, one gone closed ("Not seen on Dec 16"), one kept, the Night shift issue updated, the pause warned of.');
  } catch (e) { no('broke: ' + e.stack); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  bad.forEach((m) => console.log('FAIL night.js --self-test: ' + m));
  return bad.length;
}

if (require.main === module) {
  if (ARGV[0] === '--wrap') wrap(ARGV[1], ARGV[2], ARGV[3]);
  else if (ARGV.includes('--self-test')) { if (selfTest()) process.exitCode = 1; }
  else run({ dir: path.resolve(opt('--dir', path.join(ROOT, 'night'))), dry: ARGV.includes('--dry') });
}
module.exports = { keyOf, problem, report, plan };
