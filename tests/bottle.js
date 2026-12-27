// A town in a bottle (S0.5-B, Y81): opens a bottle the phone sent (Settings, Testing, "Send this town to be checked")
// and checks it on the computer.
//   node tests/bottle.js <file> [--days 90] [--deep] [--draw] [--here]
//     1. which build, phone, town, day and people; 2. the laws (S0.6) and the self-check (src/audit.js); 3. each flag in
//     plain words; 4. the crash diary, grouped; 5. phone and computer agree: each build's stretch is played again from
//     that build's start copy (or the first day, for the build that founded the town), with that build's own code
//     (a git worktree of the tag build-N in tests/.bt/, or the code here when the tag is missing or with --here), the
//     player's journal applied on its days, and the town's fingerprint compared at every day the phone logged;
//     --deep prints what happened in the first stretch that differs; 6. the town played 90 more days (--days).
//     Exit 1 on a throw, a broken law, a self-check problem or a mismatch.
//   node tests/bottle.js --make 7 [--out tests/bottles/seed7.zip]   a bottle made here from a seed (the test bottle)
//   node tests/bottle.js --remake <file> --out <file>   the same town remade from its seed and journal, with nothing
//     private in it (no phone, settings, notes or held words): the way a real bottle is kept in tests/bottles/
//   node tests/bottle.js --selftest   check.js: every bottle in tests/bottles/ opens, passes and plays 30 days, and the
//     seed 7 bottle agrees; with its journal (a follow and a rename) taken out, or with one family's savings changed in its middle
//     start copy, the check names the stretch that differs.
// A bottle is a zip (from the phone: header.json, town.json, first.json, tools/seg-*.gz and tools/flagm-*.gz) or a JSON
// (from a desktop browser: { header, town }, maybe gzipped). Read with zlib only: no package.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const flag = (n) => argv.includes(n), opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] != null ? argv[i + 1] : d; };
const HERE = flag('--here'), QUIET = flag('--quiet');
const say = (...a) => { if (!QUIET) console.log(...a); };

// ---------- zip, without a package ----------
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
// entries: [{ name, data: Buffer, store: true when it is gzipped already }]
function zipWrite(entries) {
  const parts = [], dir = []; let off = 0;
  entries.forEach((e) => {
    const name = Buffer.from(e.name), raw = e.data, body = e.store ? raw : zlib.deflateRawSync(raw, { level: 9 }), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(e.store ? 0 : 8, 8);
    h.writeUInt32LE(0, 10); h.writeUInt32LE(crc, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0, 8); c.writeUInt16LE(e.store ? 0 : 8, 10);
    c.writeUInt32LE(0, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, name, body); dir.push(c, name); off += 30 + name.length + body.length;
  });
  const cd = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat(parts.concat([cd, end]));
}
// The central directory, then each entry: { name: Buffer }.
function zipRead(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  const n = buf.readUInt16LE(e + 10), out = {}; let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('a broken zip');
    const meth = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString(), lnl = buf.readUInt16LE(lo + 26), lxl = buf.readUInt16LE(lo + 28), body = buf.slice(lo + 30 + lnl + lxl, lo + 30 + lnl + lxl + csize);
    out[name] = meth === 8 ? zlib.inflateRawSync(body) : body;
    p += 46 + nl + xl + cl;
  }
  return out;
}
// A bottle as { header, town, first, tools: { name: text } }, from a zip, a gzipped JSON or a JSON.
function readBottle(file) {
  let buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) === 0x04034b50) {
    const z = zipRead(buf), b = { header: JSON.parse(z['header.json'].toString()), town: z['town.json'] ? z['town.json'].toString() : null, first: z['first.json'] ? z['first.json'].toString() : null, tools: {} };
    Object.keys(z).forEach((k) => { const m = /^tools\/(.+)\.gz$/.exec(k); if (m) b.tools[m[1]] = zlib.gunzipSync(z[k]).toString(); });
    return b;
  }
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const o = JSON.parse(buf.toString());
  return { header: o.header || {}, town: o.town || null, first: o.first || null, tools: {} };
}

// ---------- the code of a build ----------
const SIMS = (dir) => fs.readdirSync(dir).filter((f) => /^sim\d+\.js$/.test(f)).sort((a, b) => +a.slice(3, -3) - +b.slice(3, -3));
function load(dir) {
  ['data.js'].concat(SIMS(dir), ['view.js', 'view2.js', 'audit.js', 'laws.js']).forEach((f) => { const p = path.join(dir, f); if (fs.existsSync(p)) require(p); });
  return global.ST;
}
// The fingerprint the phone took (sim5.js's ST.fpTown, kept here too for the code of builds before it existed).
const fpOf = (s) => { let a = 0x811c9dc5, b = 0x050c5d1f; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x01000193) ^ (b >>> 15); } const hx = (n) => ('0000000' + (n >>> 0).toString(16)).slice(-8); return hx(a) + hx(b); };
const KEYS = ['app', 'min', 'name', 'heard', 'follow', 'pins', 'notes', 'watch'];
function fpTown(ST) {
  if (ST.fpTown) return ST.fpTown(ST.T);
  const T = ST.T, kept = []; KEYS.forEach((k) => { if (Object.prototype.hasOwnProperty.call(T, k)) { kept.push([k, T[k]]); T[k] = undefined; } });
  try { return fpOf((ST.packLight || ST.pack)()); } finally { kept.forEach((x) => { T[x[0]] = x[1]; }); }
}
// One entry of the player's journal, as the phone did it (app.js's follow, watch and rename).
function applyJ(T, e) {
  if (e[1] === 'f' || e[1] === 'w') {
    const k = e[1] === 'f' ? 'follow' : 'watch'; if (!T[k]) { if (!e[3]) return; T[k] = []; }
    const l = T[k], i = l.indexOf(e[2]); if (e[3] && i < 0) l.unshift(e[2]); else if (!e[3] && i >= 0) l.splice(i, 1);
  } else if (e[1] === 'n' && e[2] && e[2] !== T.name) {
    const old = T.name, v = e[2], w0 = old.split(' ')[0], w1 = v.split(' ')[0]; // keep in step with app.js's rename
    T.L.forEach((l) => { if (l.n === old + ' School') l.n = v + ' School'; else if (l.n === w0 + ' Mill') l.n = w1 + ' Mill'; });
    T.name = v;
  }
}
// Play one stretch: from its start (k0 journal entries of its first day already in it) to each logged day.
function replay(ST, start, k0, jr, dls, deep) {
  ST.coarse = false; const T = ST.unpack(start), d0 = T.day, by = new Map(), done = new Map([[d0, k0]]);
  jr.forEach((e) => { if (!by.has(e[0])) by.set(e[0], []); by.get(e[0]).push(e); });
  const upTo = (day, n) => { const l = by.get(day) || []; let i = done.get(day) || 0; for (; i < Math.min(n, l.length); i++) applyJ(ST.T, l[i]); done.set(day, Math.max(i, done.get(day) || 0)); };
  const r = { from: d0, lastOk: d0, bad: null, checks: 0 };
  for (const d of dls) {
    if (d[0] < d0 || (d[0] === d0 && d[3] != null && d[3] < k0)) continue;
    while (ST.T.day < d[0]) { upTo(ST.T.day, Infinity); ST.stepDay(); }
    upTo(d[0], d[3] == null ? Infinity : d[3]);
    const fp = fpTown(ST);
    if (fp === d[2]) { r.lastOk = d[0]; r.checks++; } else { r.bad = d[0]; r.phone = d[2]; r.computer = fp; break; }
  }
  if (deep && r.bad != null) r.events = ST.T.E.filter((e) => e.d > r.lastOk && e.d <= r.bad).slice(-60).map((e) => ST.dateStr(e.d) + ' ' + e.k + (ST.text ? ': ' + String(ST.text(e)).slice(0, 140) : ''));
  r.day = ST.T.day; return r;
}
// The code a build ran: here, or a worktree of its tag.
let fetched = false;
function codeFor(b) {
  if (HERE || !/^\d+$/.test(String(b))) return { here: true };
  const sh = (c) => cp.execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  if (!fetched) { fetched = true; try { sh('git fetch --tags --quiet'); } catch (e) { /* offline: the tags already here */ } }
  try { sh('git rev-parse --verify --quiet build-' + b); } catch (e) { return { here: true, warn: 'no tag build-' + b + ' here, so its stretch is played with the code here' }; }
  const dir = path.join(ROOT, 'tests', '.bt', String(b));
  if (!fs.existsSync(dir)) { try { sh('git worktree add --detach ' + JSON.stringify(dir) + ' build-' + b); } catch (e) { return { here: true, warn: 'build-' + b + ' could not be checked out, so its stretch is played with the code here' }; } }
  return { dir: path.join(dir, 'src') };
}
// A stretch in a child node with another build's code (its own ST), answering one JSON line.
function replayElsewhere(dir, job) {
  const tmp = path.join(os.tmpdir(), 'bottle-' + process.pid + '-' + Date.now() + '.json');
  fs.writeFileSync(tmp, JSON.stringify(job));
  try { const out = cp.execFileSync(process.execPath, [__filename, '--stretch', tmp, '--src', dir], { maxBuffer: 1 << 26 }).toString().trim().split('\n'); return JSON.parse(out[out.length - 1]); } finally { fs.unlinkSync(tmp); }
}
if (flag('--stretch')) {
  const job = JSON.parse(fs.readFileSync(opt('--stretch'), 'utf8')), ST = load(opt('--src'));
  console.log(JSON.stringify(replay(ST, job.start, job.k0, job.jr, job.dl, job.deep)));
  process.exit(0);
}

// The stretches of a bottle: one per build in the day log, each with its start.
function stretches(b) {
  const h = b.header, dl = (h.dl || []).slice().sort((x, y) => x[0] - y[0] || (x[3] || 0) - (y[3] || 0)), builds = [];
  dl.forEach((d) => { if (builds.indexOf(String(d[1])) < 0) builds.push(String(d[1])); });
  return builds.map((bd, i) => {
    const seg = (h.segs || []).filter((s) => String(s.build) === bd && s.key === h.firstKey).sort((x, y) => y.at - x.at)[0];
    const start = seg && b.tools[seg.n] ? { str: b.tools[seg.n], k0: seg.k || 0, what: 'its start copy' } : i === 0 && b.first ? { str: b.first, k0: 0, what: 'the first day' } : null;
    return { build: bd, start: start, dl: dl.filter((d) => String(d[1]) === bd) };
  });
}
// Phone and computer, stretch by stretch: { days, bad (the first stretch that differs), lines }.
function agree(ST, b, deep) {
  const out = { days: 0, bad: null, lines: [], none: 0 }, ds = (d) => ST.dateStr(d);
  const st = stretches(b);
  if (!st.length) { out.lines.push('Phone and computer: nothing to compare (no day log in this bottle).'); out.none = 1; return out; }
  st.forEach((s) => {
    if (!s.start) { out.lines.push('Build ' + s.build + ': made by an older version or kept no start copy: laws judged by its own version (S0.6), no phone-computer check.'); return; }
    const code = codeFor(s.build); if (code.warn) out.lines.push('Warning: ' + code.warn + '.');
    const job = { start: s.start.str, k0: s.start.k0, jr: b.header.jr || [], dl: s.dl, deep: deep };
    let r; try { r = code.here ? replay(ST, job.start, job.k0, job.jr, job.dl, deep) : replayElsewhere(code.dir, job); } catch (e) { r = { err: e.message }; }
    if (r.err) { out.lines.push('Build ' + s.build + ': could not be played again: ' + r.err); out.bad = out.bad || { build: s.build, err: r.err }; return; }
    if (!r.checks && r.bad == null) { out.lines.push('Build ' + s.build + ': from ' + s.start.what + ' (' + ds(r.from) + '): no logged day to compare.'); return; }
    if (r.bad == null) { out.days += r.lastOk - r.from; out.lines.push('Build ' + s.build + ': phone and computer agree for ' + (r.lastOk - r.from) + ' days, from ' + s.start.what + ' (' + ds(r.from) + '), ' + r.checks + (r.checks === 1 ? ' check' : ' checks') + '.'); return; }
    out.days += r.lastOk - r.from;
    out.lines.push('Build ' + s.build + ': they differ between ' + ds(r.lastOk) + ' and ' + ds(r.bad) + ' (phone ' + r.phone + ', computer ' + r.computer + ').');
    (r.events || []).forEach((l) => out.lines.push('    ' + l));
    if (!out.bad) out.bad = { build: s.build, from: r.lastOk, to: r.bad };
  });
  if (out.bad && out.bad.to != null) out.lines.unshift('They differ between ' + ds(out.bad.from) + ' and ' + ds(out.bad.to) + '.');
  else if (!out.bad && out.days) out.lines.unshift('Phone and computer agree for ' + out.days + ' days.');
  return out;
}
// Play the bottle's town on: throws and the self-check.
function playOn(ST, town, days) {
  const T = ST.unpack(town), out = { throws: 0, audit: [], from: T.day, err: null };
  for (let i = 0; i < days; i++) { try { ST.stepDay(); } catch (e) { out.throws++; out.err = out.err || ST.dateStr(ST.T.day) + ': ' + e.message; break; } }
  out.audit = ST.audit ? ST.audit(ST.T) : []; out.to = ST.T.day; return out;
}
const WHY = { sense: 'Didn’t make sense', person: 'Wrong person', often: 'Too often', dark: 'Too dark', boring: 'Boring', broken: 'Looks broken', other: 'Other' };

// The whole check of one bottle. Answers the number of problems.
function check(file, o) {
  o = o || {}; const ST = load(path.join(ROOT, 'src')), b = o.bottle || readBottle(file), h = b.header || {}; let bad = 0;
  const t = h.town || {}, dev = h.device || {};
  say('Bottle: ' + (file ? path.basename(file) : '(in memory)') + ' · build ' + h.build + ' · town rules version ' + h.sim + (h.at ? ' · made ' + new Date(h.at).toISOString() : ''));
  say('Phone: ' + (dev.maker || dev.model ? [dev.maker, dev.model, dev.android ? 'Android ' + dev.android : '', dev.webview].filter((x) => x).join(' · ') : 'not said'));
  // 1. The town
  let town = b.town;
  if (!town) say('No town in this bottle: it is played again from its start copy.');
  // 5 first, so a bottle without a town gets one from its last stretch.
  const ag = agree(ST, b, o.deep || flag('--deep'));
  if (!town && ST.T) town = (ST.packLight || ST.pack)();
  if (town) { const T = ST.unpack(town); say('Town: ' + T.name + ' · ' + ST.dateStr(T.day) + ' · ' + T.live.length + ' people · seed ' + T.seed + ' · founded in version ' + (T.sim || 1)); }
  // 2. Laws and the self-check
  // The laws (src/laws.js, S0.6): judged by the town's own version, the one it was founded in.
  if (town && ST.lawCheck) {
    const T = ST.unpack(town), r = ST.lawCheck(T), all = r.ok.length + r.broken.length;
    say('Laws: ' + (r.broken.length ? (all - r.broken.length) + ' of ' + all + ' hold' : 'all ' + all + ' hold') + (r.skipped.length ? ' (' + r.skipped.length + ' not for this town: they come from a later version than ' + (T.sim || 1) + ', the one it was founded in)' : '') + '.');
    ST.lawLines(r).forEach((l) => say('  ' + l)); bad += r.broken.length;
  } else say('Laws: ' + (town ? 'this code has none.' : 'no town to judge.'));
  { const rp = h.repairs || {}, ks = Object.keys(rp); say('Repairs made on the phone as the town opened: ' + (ks.length ? ks.map((k) => k + ' ' + rp[k][0] + (rp[k][1] ? ' (last in build ' + rp[k][1] + ')' : '')).join(', ') : 'none') + '.'); }
  if (town) { ST.unpack(town); const a = ST.audit(ST.T); say(a.length ? 'Self-check: ' + a.length + ' problems: ' + a.slice(0, 5).join('; ') : 'Self-check: everyone and everything adds up.'); bad += a.length; }
  // 3. Flags
  const fl = h.flags || [];
  say('Flags: ' + (fl.length || 'none'));
  fl.forEach((f, i) => say('  ' + (i + 1) + '. ' + WHY[f.why] + ' · ' + ((f.path && f.path.screen && f.path.screen[0]) || f.screen) + ' · town day ' + f.day + (f.note ? ' · “' + f.note + '”' : '') + (f.text ? ' · held: “' + String(f.text).slice(0, 80) + '”' : '') + (f.moment ? (b.tools[f.moment] ? ' · copy kept' : ' · copy not in the bottle') : '')));
  // --draw: each flag's screen drawn in node with this code from the copy kept at that moment (tests/drawall.js), its words printed.
  if (fl.length && flag('--draw')) fl.forEach((f, i) => {
    const str = f.moment && b.tools[f.moment]; if (!str) { say('  ' + (i + 1) + '. no copy of the town from that moment to draw.'); return; }
    const tmp = path.join(os.tmpdir(), 'bottle-flag-' + process.pid + '-' + i + '.json'); fs.writeFileSync(tmp, str);
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'drawall.js'), tmp, JSON.stringify(f.path || { screen: [f.screen, null] }), String(f.min || 600)], { encoding: 'utf8', maxBuffer: 1 << 26 });
    fs.unlinkSync(tmp); say('  ' + (i + 1) + '. drawn: ' + String(r.stdout || r.stderr || '').trim().slice(0, 1200)); if (r.status !== 0) bad++;
  });
  // 4. The crash diary, grouped
  const di = h.diary || [];
  say('Problems: ' + (di.length || 'none'));
  di.forEach((x) => say('  ' + (x.n > 1 ? x.n + ' times · ' : '') + x.where + ' · build ' + x.build + (x.crash ? ' · stopped' : '') + ' · ' + String(x.msg || '').split('\n')[0].slice(0, 120)));
  // The phone's speed log and what ran while it was closed (S1.3-C, Y84): read, never judged.
  const sp = (h.speed || []).filter((x) => x && x.speed), by = {};
  sp.forEach((x) => { const b = by[x.speed] || (by[x.speed] = { n: 0, ms: 0, md: 0, late: 0 }); b.n++; if (x.msDay != null) { b.ms += x.msDay; b.md++; } if (x.lag > 0.2) b.late++; });
  say('Speed on the phone: ' + (sp.length ? Object.keys(by).map((k) => { const b = by[k]; return k + ' town minutes a minute, ' + (b.md ? Math.round(b.ms / b.md) + ' ms a town day' : 'no full day') + (b.late ? ', behind in ' + b.late + ' of ' + b.n + ' minutes' : ''); }).join('; ') : 'no rows'));
  if ((h.closed || []).length) say('While closed: ' + h.closed.length + ' rows, the newest ' + new Date(h.closed[0].at).toISOString());
  // 5. Phone and computer
  ag.lines.forEach((l) => say(l));
  if (ag.bad) bad++;
  // 6. Played on
  if (town) {
    const days = +(o.days || opt('--days', 90)), r = playOn(ST, town, days);
    say(r.throws ? 'Played on: it broke on ' + r.err : 'Played ' + days + ' more days: no throw' + (r.audit.length ? ', but ' + r.audit.length + ' things don’t add up: ' + r.audit.slice(0, 3).join('; ') : ', and everything still adds up') + '.');
    bad += r.throws + r.audit.length;
  }
  return { bad: bad, agree: ag };
}

// ---------- a bottle made here (the test bottle) ----------
const START = 20800; // many.js's start day: ST.realDay(2026, 11, 13)
function make(seed) {
  const ST = load(path.join(ROOT, 'src')), T0 = ST.newTown(seed, START); T0.sim = ST.SIM; // founded as the app does
  ST.coarse = true; try { ST.runTo(T0.start - 1); } finally { ST.coarse = false; }
  ST.stepDay();
  const first = ST.packLight(), key = ST.T.seed + ':' + ST.T.start, d0 = ST.T.day, jr = [], dl = []; // (the lighter save, S6-C: seed 7's full copy took the bottle past 1 MB; it goes the same way, many.js)
  const log = (build) => dl.push([ST.T.day, build, ST.fpTown(ST.T), jr.filter((e) => e[0] === ST.T.day).length]);
  const to = (d) => { while (ST.T.day < d) ST.stepDay(); };
  log('make1');
  // On day 20 the player follows someone and renames the town. Since S1-0 a follow never changes the dice and only
  // sometimes keeps an event, so the rename (its name is on the school and the mill) is what the test sees go.
  to(d0 + 20); const who = ST.T.live.find((id) => (ST.T.day - ST.T.P[id].b) / 365.25 >= 18), nm = 'Harlow Falls';
  ST.T.follow.unshift(who); jr.push([ST.T.day, 'f', who, 1]);
  applyJ(ST.T, [ST.T.day, 'n', nm]); jr.push([ST.T.day, 'n', nm]);
  to(d0 + 30); log('make1');
  // The phone takes a new build here: its start copy is the town on this day.
  const k = jr.filter((e) => e[0] === ST.T.day).length, segName = 'seg-' + String(key).replace(/[^0-9a-z]+/g, '-') + '-bmake2', seg = ST.packLight();
  to(d0 + 60); log('make2');
  const header = { v: 2, build: 'make2', sim: ST.SIM, at: 0, made: 'node tests/bottle.js --make ' + seed, device: { model: 'node' }, firstKey: key,
    town: { name: ST.T.name, day: ST.T.day, people: ST.T.live.length, seed: ST.T.seed, start: ST.T.start, off: ST.T.off || 0, sim: ST.T.sim },
    dl: dl, jr: jr, segs: [{ n: segName, key: key, build: 'make2', day: d0 + 30, k: k, at: 1 }], flags: [], diary: [], speed: [], tester: null, repairs: null, twin: [], settings: {} };
  // No town.json: under 1 MB this way, and the town is played again from the start copy (as for a remade bottle).
  return zipWrite([{ name: 'header.json', data: Buffer.from(JSON.stringify(header)) }, { name: 'first.json', data: Buffer.from(first) },
    { name: 'tools/' + segName + '.gz', data: zlib.gzipSync(Buffer.from(seg), { level: 9 }), store: true }]);
}
// The same town from its seed and journal, with nothing private: no phone, settings, held words, notes or typed messages.
function remake(file) {
  const b = readBottle(file), h = b.header, t = h.town || {}, ST = load(path.join(ROOT, 'src'));
  if (t.seed == null || t.start == null) throw new Error('this bottle does not say its seed and start day');
  const T = ST.newTown(t.seed, t.start - (t.off || 0), t.name); T.sim = ST.SIM; // the name it has now (its first name isn't kept)
  ST.coarse = true; try { ST.runTo(T.start - 1); } finally { ST.coarse = false; }
  ST.stepDay();
  const first = ST.pack(), jr = (h.jr || []).slice(), by = new Map(); jr.forEach((e) => { if (!by.has(e[0])) by.set(e[0], []); by.get(e[0]).push(e); });
  const end = Math.max(t.day || ST.T.day, ...(h.dl || []).map((d) => d[0]));
  while (ST.T.day < end) { (by.get(ST.T.day) || []).forEach((e) => applyJ(ST.T, e)); ST.stepDay(); }
  const hd = { v: 2, build: 'remade', sim: ST.SIM, at: 0, made: 'node tests/bottle.js --remake', device: null, firstKey: h.firstKey, town: Object.assign({}, t, { day: ST.T.day, people: ST.T.live.length }),
    dl: [], jr: jr, segs: [], flags: (h.flags || []).map((f) => Object.assign({}, f, { note: '', text: '', moment: null })), diary: (h.diary || []).map((x) => Object.assign({}, x, { msg: /[“”"‘’']/.test(x.msg || '') ? '(words left out)' : x.msg, taps: [] })),
    speed: [], tester: null, repairs: null, twin: h.twin || [], settings: {} };
  return zipWrite([{ name: 'header.json', data: Buffer.from(JSON.stringify(hd)) }, { name: 'town.json', data: Buffer.from(ST.packLight()) }, { name: 'first.json', data: Buffer.from(first) }]);
}

// ---------- the self-test (check.js) ----------
function selftest() {
  const dir = path.join(__dirname, 'bottles'); let fails = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(zip|json|gz)$/.test(f)) : [];
  // (1.4 MB from S15-C: the shops' books and the houses' parts make it 1,352 KB, build 32's was 1,292; the same wish.)
  // (1.3 MB from S9-C: the pair's churches, graves, seasons, farms and class lists make seed 7's bottle 1,169 KB; the owner's
  // "I'm not too worried about speed and size".)
  // (1.1 MB from S7-D: seed 7's town after its past holds more people and more of the dead, and its bottle read 1,028 KB;
  // the owner: "I'm not too worried about speed and size")
  ok(files.length <= 20 && files.every((f) => fs.statSync(path.join(dir, f)).size < 1.4 * 1024 * 1024), 'tests/bottles/ holds at most 20 bottles, each under 1.4 MB (' + files.length + ')');
  files.forEach((f) => { const r = check(path.join(dir, f), { days: 30 }); ok(!r.bad, f + ' opens, agrees with the phone where it can, and plays 30 days'); });
  const s7 = path.join(dir, 'seed7.zip');
  if (!fs.existsSync(s7)) { ok(false, 'tests/bottles/seed7.zip is missing (node tests/bottle.js --make 7)'); return fails; }
  const b = readBottle(s7), d0 = b.header.dl[0][0], ST = load(path.join(ROOT, 'src'));
  const a = agree(ST, b);
  ok(!a.bad && a.days === 60 && /^Phone and computer agree for 60 days/.test(a.lines[0]), 'the seed 7 bottle: phone and computer agree for 60 days, over two builds');
  // Its journal (the follow and the rename on day 20) taken out: the first build's stretch (the first day to day 30) differs.
  const b2 = Object.assign({}, b, { header: Object.assign({}, b.header, { jr: [] }) }), a2 = agree(ST, b2);
  ok(!!a2.bad && a2.bad.build === 'make1' && a2.bad.from === d0 && a2.bad.to === d0 + 30 && /^They differ between /.test(a2.lines[0]), 'without its journal of day 20 the check names the stretch after day 20 (' + (a2.lines[0] || '') + ')');
  // One family's savings changed in the middle start copy: the second build's stretch (day 30 to 60) differs.
  const seg = b.header.segs[0].n, o = JSON.parse(b.tools[seg]), hh = o.H.find((x) => x.m && x.m.length && !x.gone); hh.sav += 1234;
  const b3 = Object.assign({}, b, { tools: Object.assign({}, b.tools, { [seg]: JSON.stringify(o) }) }), a3 = agree(ST, b3);
  ok(!!a3.bad && a3.bad.build === 'make2' && a3.bad.from === d0 + 30 && a3.bad.to === d0 + 60, 'with one household’s savings changed in the middle copy the check names that stretch (' + (a3.lines[0] || '') + ')');
  // The zip reader reads what the zip writer wrote, stored and deflated.
  const z = zipRead(zipWrite([{ name: 'a.json', data: Buffer.from('{"a":1}') }, { name: 'b.gz', data: zlib.gzipSync(Buffer.from('hi')), store: true }]));
  ok(z['a.json'].toString() === '{"a":1}' && zlib.gunzipSync(z['b.gz']).toString() === 'hi', 'the zip reader reads stored and deflated entries');
  return fails;
}

if (require.main === module) {
  try {
    if (flag('--make')) {
      const out = opt('--out', path.join(__dirname, 'bottles', 'seed' + opt('--make') + '.zip')), buf = make(+opt('--make'));
      fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf); console.log('Wrote ' + out + ' (' + Math.round(buf.length / 1024) + ' KB).');
    } else if (flag('--remake')) {
      const out = opt('--out'); if (!out) throw new Error('say where to write it: --out <file>');
      const buf = remake(opt('--remake')); fs.writeFileSync(out, buf); console.log('Wrote ' + out + ' (' + Math.round(buf.length / 1024) + ' KB), with nothing private in it.');
    } else if (flag('--selftest')) {
      const n = selftest(); console.log(n ? n + ' problems with the bottles' : 'Bottles: all checks passed.'); process.exit(n ? 1 : 0);
    } else {
      const file = argv.find((a, i) => !/^--/.test(a) && !/^--(days|out|src)$/.test(argv[i - 1] || ''));
      if (!file) { console.log('Usage: node tests/bottle.js <bottle> [--days 90] [--deep] [--draw] [--here] | --make <seed> | --remake <bottle> --out <file> | --selftest'); process.exit(2); }
      const r = check(file); process.exit(r.bad ? 1 : 0);
    }
  } catch (e) { console.log('FAIL', e.stack || e.message); process.exit(1); }
}
module.exports = { readBottle, zipRead, zipWrite, replay, replayElsewhere, stretches, applyJ, fpOf };
