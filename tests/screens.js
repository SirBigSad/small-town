// Draws every screen of a founded town in node, with every tab, range and filter, so a typo in the screen code
// can't ship (the town checks alone never run it). Runs in the cloud build. Run: node tests/screens.js
const DA = require('./drawall.js'), ST = DA.load(), UI = ST.UI;
const WP = (A) => DA.wholePlace(ST, A); // a place's page in full, every tab of a shop (S14-C)
let fails = 0, drawn = 0;
const T = require('./found.js').found(11, ST.realDay(2026, 11, 13));
const KIDS = { 11: ST.pack() }; // (S7-D: the three towns' saves after their past, for the youngest dead child)
for (let i = 0; i < 400; i++) ST.stepDay();
// Few stories may be going round on this day, and the checks below play on for a year or two (talk dies down after
// 520 days): they need a few fresh ones with listeners, so when there are under three born in the last two months, the test plants talk about money trouble: a grown son or daughter with a parent in town,
// heard by six neighbours. Test setup only, before any check takes its copy of the town.
{ const hereN = (r) => Object.keys(r.kn).filter((k) => ST.here(ST.P(+k))).length;
  for (let n = T.R.filter((r) => !r.dead && hereN(r) >= 4 && T.day - r.born < 60).length, j = 0; n < 3 && j < T.live.length; j++) {
    const kid = ST.P(T.live[j]); if (ST.age(kid, T.day) < 22 || kid.aw || !kid.pa.some((id) => id >= 0 && ST.here(ST.P(id)) && ST.P(id).hh !== kid.hh) || T.R.some((r) => !r.dead && r.ab.indexOf(kid.id) >= 0)) continue;
    const ears = T.live.map(ST.P).filter((q) => q !== kid && !ST.kin(q, kid) && ST.age(q, T.day) >= 20 && !q.aw).slice(j % 40, j % 40 + 6).map((q) => q.id);
    if (ears.length < 6) continue;
    const e = ST.ev('broke', [kid.id], { m: 2, f: -2 }); ST.rumor('debt', [kid.id], e, ears); n++;
  } }
T.min = 600; T.follow = T.live.slice(3, 8);
// What app.js gives the screens, draw() and the draw list itself are in tests/drawall.js (S0.6-B), so the 200-year run
// (tests/long.js) can draw a town's screens too.
const H = DA.harness(ST, T), S = H.S, V = H.V, now = H.now, A = H.A, SEEN = H.SEEN, BAD = H.BAD, draw = H.draw;
const LOOK_esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const { P, HH, live, adult, kid, dead, gone } = DA.drawList(H);
// Words for every resident and every day in the next three months.
live.forEach((p) => { ST.whyOf(p); }); const cu = ST.comingUp(now(), 92); if (!cu.length) { fails++; console.log('FAIL nothing coming up in three months'); }
T.P.filter((p) => p.d && p.dEv).forEach((p) => { const o = ST.obit(p); if (BAD.test(o)) { fails++; console.log('FAIL obituary shows:', o); } });
const st = ST.stories(T.day - 365, T.day, now(), 4); if (!st.length) { fails++; console.log('FAIL no stories this year'); } else st.forEach((s) => { if (BAD.test(s.title)) { fails++; console.log('FAIL story title', s.title); } });
// Review fixes: obituaries name people as they were then; hall stories are about the hall; the rumor trail only has people here.
{ let n = 0;
  T.P.filter((p) => p.d && p.dEv && p.ms && p.wid0 != null && P(p.wid0)).forEach((p) => { const sp = P(p.wid0), then = sp.fn + ' ' + ST.lnAt(sp, p.dEv); if (then !== ST.full(sp) && ST.obit(p).indexOf('Married to ' + then) < 0) { n++; if (n < 3) console.log('FAIL obituary names', ST.full(sp), 'not', then, 'for', ST.full(p)); } }); fails += n; }
for (let y = ST.ymd(T.day).y - 20; y <= ST.ymd(T.day).y; y++) ST.stories(ST.dnum(y, 0, 1), ST.dnum(y, 11, 31), now(), 3).forEach((s) => {
  if (/fight at the hall/.test(s.title) && !s.steps.some((e) => /^(vote|seat|mayor|announce|election|budget|cuts)$/.test(e.k))) { fails++; console.log('FAIL hall story with no hall in it:', s.title); } });
T.R.filter((r) => !r.dead).forEach((r) => { const tr = ST.trail(r), all = tr.vers.reduce((a, x) => a.concat(x.who), []);
  if (all.some((w) => !ST.here(P(w.id)))) { fails++; console.log('FAIL rumor trail lists someone who left, rumor', r.i); }
  if (all.length !== tr.n) { fails++; console.log('FAIL rumor trail counts', all.length, 'but Know it says', tr.n); }
  tr.waiting.forEach((id) => { if (!/^(Husband|Wife)(, separated)?$|^(Father|Mother|Son|Daughter)$/.test(ST.relLabel(P(tr.of[id]), P(id)))) { fails++; console.log('FAIL waiting chip', ST.relLabel(P(tr.of[id]), P(id))); } }); });
T.G.filter((g) => !g.gone).forEach((g) => draw('group ' + g.k, () => UI.group(A), () => { V.arg = g.i; }));
T.cases.slice(-10).forEach((c) => draw('case ' + c.i, () => UI.case(A), () => { V.arg = c.i; }));
['Dunn', 'flood', 'mill 19', 'teacher', 'xq'].forEach((q) => { draw('search ' + q, () => UI.search(A), () => { V.q = q; }); draw('search results ' + q, () => UI.searchResults(A)); });
const snap = ST.snapshot(now()), pair = Object.keys(snap.at).map((k) => snap.at[k]).find((ids) => ids.length >= 2);
if (pair) [0, 1, 2, 5].forEach((n) => draw('talk ' + n, () => UI.talk(A), () => { V.talk = { a: pair[0], b: pair[1], pl: snap.where[pair[0]].pl, n: n, skip: 0 }; }));
// Time: the hub, the time-lapse, What if?, the almanac, the map's slider.
draw('time', () => UI.time(A));
draw('lapse empty', () => UI.lapse(A));
const big = T.E.filter((e) => e.m >= 3).slice(-6).map((e) => ({ i: e.i, d: e.d, m: e.m, text: ST.text(e) }));
draw('lapse running', () => UI.lapse(A), () => { A.lapse = { on: true, cur: big[0], past: big.slice(1), q: [] }; });
draw('whatif pick', () => UI.whatif(A), () => { V.wi = null; });
draw('whatif busy', () => UI.whatif(A), () => { V.wi = { ch: { k: 'luck' }, busy: true }; });
draw('whatif failed', () => UI.whatif(A), () => { V.wi = { ch: { k: 'luck' }, busy: false, res: null, err: 'test' }; });
const beforeT = ST.pack();
ST.TIME.turns(T).slice(0, 2).forEach((ch) => { const res = ST.TIME.whatIf(beforeT, ch, 120); draw('whatif ' + ch.k, () => UI.whatif(A), () => { V.wi = { ch: ch, busy: false, res: res }; }); });
let alm = null; A.almanac = () => alm;
[0, 1, 2].forEach((k) => { T.follow = T.live.slice(3 + k * 20, 9 + k * 20); alm = ST.TIME.almanac(now()); draw('almanac ' + k, () => UI.town(A)); });
if (alm && alm.e) { const d = alm.e; draw('almanac passed', () => UI.almanac(A), () => { alm = { day: T.day, e: Object.assign({}, d, { d: T.day - 1 }) }; }); }
draw('almanac quiet', () => UI.town(A), () => { alm = { day: T.day, e: null }; });
T.follow = T.live.slice(3, 8);
if (ST.pack() !== beforeT) { fails++; console.log('FAIL the almanac or What if? changed the town'); }
[3, 9].forEach((hr) => draw('map earlier ' + hr, () => UI.map(A), () => { V.scrub = { day: T.day, hour: hr }; }));
V.scrub = null;
// Alerts: the settings screen, what would come, and the plan made on leaving (on a copy: the town is untouched).
const before2 = ST.pack(), t0 = Date.UTC(2026, 11, 14, 15);
[1, 7, 30].forEach((away) => {
  const r = ST.TIME.plan({ t0: t0, away: away, alerts: true, off: {}, quiet: [22, 7], paper: 7, frames: true });
  if (r.papers.length !== 3 || !r.frames.length || r.frames[0].at !== t0) { fails++; console.log('FAIL plan at away ' + away + ': ' + r.papers.length + ' papers, ' + r.frames.length + ' widget moments'); }
  [].concat(r.alerts, r.papers).forEach((a) => { if (!a.title || !a.text || !a.open || BAD.test(a.title + a.text) || a.at <= t0) { fails++; console.log('FAIL plan item', JSON.stringify(a)); } });
  r.frames.forEach((f) => { if (BAD.test(f.date + f.wx + f.head)) { fails++; console.log('FAIL widget moment', JSON.stringify(f)); } });
  draw('notify planned ' + away, () => UI.notify(A), () => { V.plan = Object.assign(r, { k: T.day * 24 + Math.floor(T.min / 60) }); S.paper = 7; S.aoff = { crime: 1 }; S.quiet = [0, 6]; });
});
const all = ST.TIME.plan({ t0: t0, away: 30, alerts: true, off: {}, quiet: null, frames: false }), none = ST.TIME.plan({ t0: t0, away: 30, alerts: true, off: ST.TIME.GROUPS.reduce((o, g) => { o[g[0]] = 1; return o; }, {}), frames: false });
if (none.alerts.length || all.alerts.some((a) => new Date(a.at).getMinutes() === 30 && /Overnight/.test(a.title))) { fails++; console.log('FAIL alert switches or quiet hours off'); }
draw('notify empty', () => UI.notify(A), () => { V.plan = { alerts: [], papers: [], k: T.day * 24 + Math.floor(T.min / 60) }; S.paper = null; S.aoff = null; S.quiet = null; });
draw('notify none', () => UI.notify(A), () => { V.plan = null; S.alerts = false; });
S.alerts = true;
if (ST.pack() !== before2 || ST.T !== T) { fails++; console.log('FAIL planning alerts changed the town'); }
// Words that must not run ahead of the clock or the record (these step the town on, so they come last).
{
  const sr = (p) => ST.schoolRecord(p).find((x) => /^Graduated/.test(x.t));
  let wrong = 0; T.E.forEach((e) => { if (e.k === 'graduated') e.w.forEach((id) => { const r = P(id) && sr(P(id)); if (!r || r.ev !== e.i) wrong++; }); });
  if (wrong) { fails++; console.log('FAIL the school record gives ' + wrong + ' graduates the wrong class'); }
  let early = 0, over = 0, heirs = 0, runs = 0;
  for (let k = 0; k < 400; k++) {
    ST.stepDay();
    const today = []; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= T.day - 1; i--) if (T.E[i].d === T.day && /^(death|wedding|birth|killing)$/.test(T.E[i].k)) today.push(T.E[i]);
    for (let hr = 0; today.length && hr < 24; hr++) {
      T.min = hr * 60 + 30; const n = now();
      ST.comingUp(n, 30).forEach((r) => { if (r.ev > 0 && T.ei[r.ev] && T.ei[r.ev].d === T.day && !ST.visible(T.ei[r.ev], n)) early++; });
      ['will', 'feud'].forEach((kd) => ST.threads(n).filter((t) => t.kind === kd && /funeral|died/.test(t.line)).forEach(() => early++));
      today.forEach((e) => { if (ST.visible(e, n) || (e.k === 'birth' && e.x && e.x.tw2 && today.some((o) => o !== e && o.k === 'birth' && o.w[1] === e.w[1] && ST.visible(o, n)))) return; /* (the second of twins: the first is here already) */ const t = e.k === 'wedding' ? ST.thread('eng:' + e.w[0] + ':' + e.w[1], n) : e.k === 'birth' ? ST.thread('baby:' + e.w[1] + ':' + T.day, n) : null; if (t && t.done) over++; });
    }
    ST.secrets(now()).wills.forEach((p) => { if (P(p.will.m).d) heirs++; });
    T.L.forEach((l) => { if (!l.biz || l.biz.closed) return; const t = ST.thread('biz:' + l.i, now()), m = t && /(\d+) months running/.exec(t.line), hs = l.biz.hist; if (m && !(hs[hs.length - 1] < hs[hs.length - 1 - +m[1]] && hs.slice(-1 - +m[1]).every((v, j, a) => !j || v < a[j - 1]))) runs++; });
  }
  T.min = 600;
  if (early) { fails++; console.log('FAIL Coming up or a thread gave away ' + early + ' things before their hour'); }
  if (over) { fails++; console.log('FAIL ' + over + ' weddings or births were called off before their hour'); }
  if (heirs) { fails++; console.log('FAIL What the wills say lists ' + heirs + ' wills with a dead heir'); }
  if (runs) { fails++; console.log('FAIL ' + runs + ' businesses claim a run of losing months they did not have'); }
}
// Stage 5: keeping towns safe. Your towns (restore points, kept towns, files, the town code), founding from a code, the welcome screen.
{ const k = { pts: [], towns: [], f: {} }, e = (id, why) => ({ id: id, k: T.seed + ':' + T.start, name: T.name, day: T.day - 30, min: 600, pop: T.live.length, at: Date.now() - 3 * 3600000, why: why });
  Object.assign(A, { MAXP: 6, kept: () => k, canKeep: () => true, townCode: (t) => ST.CODE.make(t.seed, t.start - t.off, ST.SIM) });
  draw('towns empty', () => UI.towns(A)); draw('code', () => UI.code(A));
  k.pts.push(e('p1', 'Before Rewind'), e('p2', 'Before a long catch-up')); k.towns.push(Object.assign(e('t1'), { name: 'Elm Hollow', why: null }));
  draw('towns with points', () => UI.towns(A)); draw('welcome with kept towns', () => UI.welcome(A), () => { const t = ST.T; ST.T = null; A.__t = t; });
  // Dates of kept towns and restore points come from their own town, not the one open now (or none).
  { const t = A.__t; ST.T = t; const want = ST.dateStr(t.day - 30); ST.T = null; k.towns.push({ id: 't2', k: 'x', name: 'Old Mill', day: 9000, off: 0, pop: 3, at: Date.now() });
    const chk = (n) => { const h = UI.towns(A) + UI.welcome(A); if (h.indexOf(want) < 0 || h.indexOf(ST.dateAt(9000, 0)) < 0 || (!ST.T || ST.T.off) && /, 2[1-9]\d\d/.test(h.replace(/<[^>]*>/g, ' '))) { fails++; console.log('FAIL kept dates are wrong ' + n); } };
    chk('with no town open'); ST.T = t; chk('with a town open'); ST.T = Object.assign({}, t, { off: 0 }); chk('with an older town open'); ST.T = null; k.towns.pop();
    if (ST.dateAt(120000, 100000) !== ST.dateAt(120000)) { fails++; console.log('FAIL dates of entries kept without an offset'); } }
  ST.T = A.__t; draw('towns, older town', () => UI.towns(A), () => { A.townCode = () => null; }); A.canKeep = () => false; draw('towns, old app', () => UI.towns(A)); A.canKeep = () => true;
  ['settings', 'more'].forEach((n) => { const h = UI[n](A); if (h.indexOf('data-act="go" data-arg="towns"') < 0) { fails++; console.log('FAIL ' + n + ' has no way to Your towns'); } });
  // Codes: every seed, start day and version comes back exactly, and a typo is caught.
  let bad = 0; for (let i = 0; i < 2000; i++) { const sd = Math.floor(ST.hash(i, 1) * 2147483647), st = 20000 + (i % 3000), sim = i % 64, c = ST.CODE.make(sd, st, sim), r = ST.CODE.read(c.toLowerCase());
    if (!/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(c) || !r || r.seed !== sd || r.start !== st || r.sim !== sim) bad++;
    const j = 1 + (i % 13), ch = c.charAt(j), alt = ch === '7' ? '8' : '7'; if (ch !== '-' && ST.CODE.read(c.slice(0, j) + alt + c.slice(j + 1))) bad++; }
  if (bad || ST.CODE.make(-1, 20000, 2) || ST.CODE.read('hello')) { fails++; console.log('FAIL town codes: ' + bad + ' wrong'); }
}
// Stage 5, second half: the health check, a bug report, what's new, and the lighter save of the long dead.
{ const key = T.seed + ':' + T.start + ':' + T.day;
  draw('health, not run', () => UI.health(A), () => { V.hc = null; S.err = null; });
  draw('health, running', () => UI.health(A), () => { V.hc = { key: key, busy: true, step: 'Saving and opening a copy…', rows: [[true, 'Everyone and everything adds up', 'All good.']] }; });
  draw('health, done', () => UI.health(A), () => { V.hc = { key: key, busy: false, rows: [[true, 'Everyone and everything adds up', 'x'], [false, 'This build would found a different town', 'y'], [null, 'No copy of the day you arrived yet', 'z']] }; S.err = { at: Date.now(), where: 'a day of the town', when: ST.dateStr(T.day), msg: 'test fault', stack: 'Error: test fault', build: 'test' }; });
  draw('health, another town', () => UI.health(A), () => { V.hc.key = 'x:y:1'; });
  draw('health, older town', () => UI.health(A), () => { V.hc = { key: key, busy: false, rows: [[true, 'Everyone and everything adds up', 'x'], [true, 'The save opens as the very same town', 'y'], ['na', 'Rewind isn’t possible for this town', 'z']] }; });
  if (/isn’t right|Problem/.test(UI.health(A)) || !/Not for this town/.test(UI.health(A))) { fails++; console.log('FAIL an older town is a problem in the health check'); }
  V.hc = null;
  // S0.6-A: the laws of the town on the health check. All holding; each group opened; one law broken (a fake answer) with
  // its person a tap away; and an older town, whose laws from later versions fold into "Not for this town".
  { const L = ST.lawCheck(T, { sim: ST.SIM }), every = ST.LAWS.filter((x) => x.from <= ST.SIM).length, npc = ST.LAWS.filter((x) => x.from <= ST.SIM && x.pc).length, all = every - npc, hcL = (laws) => ({ key: key, busy: false, rows: [[!laws.broken.length, 'The laws of the town', 'x']], laws: laws });
    if (L.broken.length) { fails++; console.log('FAIL a broken law in the screens town: ' + ST.lawLines(L).join('; ')); }
    draw('health, laws hold', () => UI.health(A), () => { V.hc = hcL(L); V.lawg = null; });
    const h0 = UI.health(A); if (h0.indexOf('data-act="lawg"') < 0 || h0.indexOf('All ' + all + ' laws of the town hold') < 0) { fails++; console.log('FAIL the health check does not show the laws holding'); }
    // S0.7-A: the ledger's laws are not judged on the phone: counted neither way, said once, and tagged in their group.
    if (L.pc.length !== npc || L.ok.some((id) => ST.LAWS.byId(id).pc) || h0.indexOf(npc + ' more are checked on the computer') < 0) { fails++; console.log('FAIL the laws checked on the computer are counted as holding, or not said'); }
    ST.LAWS.groups.forEach(([g]) => draw('health, laws group ' + g, () => UI.health(A), () => { V.lawg = g; }));
    V.lawg = 'm'; { const hm = UI.health(A), nm = ST.LAWS.filter((x) => x.group === 'm' && x.from <= ST.SIM).length; if (hm.indexOf('Checked on the computer') < 0 || hm.indexOf((nm - npc) + ' hold · ' + npc + ' checked on the computer') < 0) { fails++; console.log('FAIL the Money group does not say which laws are checked on the computer'); } }
    const who = T.live[5], fake = JSON.parse(JSON.stringify(L)); fake.ok = fake.ok.filter((id) => id !== 'b-grown-student'); fake.broken.push({ id: 'b-grown-student', group: 'b', words: ST.LAWS.byId('b-grown-student').words, who: [[who]], what: [ST.full(P(who)) + ' is ' + ST.age(P(who), T.day) + ' and still in school'], n: 1 });
    draw('health, a law broken', () => UI.health(A), () => { V.hc = hcL(fake); V.lawg = 'b'; });
    const h1 = UI.health(A);
    if (h1.indexOf((all - 1) + ' of ' + all) < 0 || h1.indexOf('data-act="person" data-arg="' + who + '"') < 0 || h1.indexOf('still in school') < 0 || h1.indexOf('Broken') < 0) { fails++; console.log('FAIL a broken law on the health check: no count, no person to tap or no words'); }
    // (No law waits for a later build since S9-C, so a made-up one stands in while these are drawn.)
    ST.LAWS.push({ id: 'b-later', group: 'b', words: 'A law of a later build', from: 99, on: 'state', check: () => [] });
    const s0 = T.sim; T.sim = 1; const old = ST.lawCheck(T); T.sim = s0;
    draw('health, an older town\'s laws', () => UI.health(A), () => { V.hc = hcL(old); V.lawg = 'skip'; });
    if (!old.skipped.length || UI.health(A).indexOf('Not yet') < 0 || UI.health(A).indexOf('newer version') >= 0) { fails++; console.log('FAIL laws that start in a later build are not folded into Not yet'); }
    // A law of this build newer than the town's own version (none today: a fake answer) folds into "Not for this town".
    const older = JSON.parse(JSON.stringify(old)); older.ok = older.ok.filter((id) => id !== 'b-mother-age'); older.skipped.push('b-mother-age');
    draw('health, laws newer than the town', () => UI.health(A), () => { V.hc = hcL(older); V.lawg = 'skip'; });
    if (UI.health(A).indexOf('Not for this town') < 0 || UI.health(A).indexOf('was founded in') < 0) { fails++; console.log('FAIL laws newer than the town are not folded into Not for this town'); }
    draw('health, laws for a later build', () => UI.health(A), () => { V.lawg = 'later'; });
    ST.LAWS.pop();
    // The guide gives the number of laws a town is judged by in this build, and What's new too whenever it counts them.
    const nw = JSON.stringify(ST.NEWS.items);
    if (JSON.stringify(ST.GUIDE).indexOf(ST.LAWS.length + ' laws') < 0 || JSON.stringify(ST.GUIDE).indexOf('All ' + (ST.LAWS.length - npc) + ' laws') < 0 || (/\d+ laws/.test(nw) && nw.indexOf((ST.LAWS.length - npc) + ' laws') < 0)) { fails++; console.log('FAIL the guide or What\'s new does not say ' + every + ' laws, ' + all + ' judged on the phone'); }
    // The bug report and the guide name the laws.
    if (!/The laws of the town/.test(JSON.stringify(ST.GUIDE.find((c) => c[0] === 'Settings and resetting')))) { fails++; console.log('FAIL the guide does not explain the laws'); }
    V.hc = null; V.lawg = null; }
  draw('news', () => UI.news(A));
  if (!ST.audit || ST.audit(T).length) { fails++; console.log('FAIL the self-check finds problems in a good town: ' + (ST.audit ? ST.audit(T).slice(0, 3).join('; ') : 'missing')); }
  const nc = (n) => { S.news = n; return UI.town(A).indexOf('data-act="newsok"') >= 0; };
  if (!nc(null) || nc(ST.NEWS.id)) { fails++; console.log('FAIL the What’s new card shows until it is read, and only then'); }
  draw('town with what’s new', () => UI.town(A), () => { S.news = null; }); S.news = ST.NEWS.id;
  ['settings', 'towns'].forEach((n) => { if (UI[n](A).indexOf('data-act="go" data-arg="health"') < 0) { fails++; console.log('FAIL ' + n + ' has no way to the health check'); } });
  if (UI.settings(A).indexOf('data-arg="news"') < 0) { fails++; console.log('FAIL Settings has no What’s new'); }
  if (!/^## .+\n\n- /.test(ST.NEWS.text())) { fails++; console.log('FAIL the release notes'); }
  // S0.5-C (Y85): an item can be { t, try }. The card, What's new and the Releases page show t alone, never the try line.
  { const objs = ST.NEWS.items.filter((x) => x && typeof x === 'object'), card = (S.news = null, UI.town(A)), page = UI.news(A), rel = ST.NEWS.text(); S.news = ST.NEWS.id;
    if (!objs.length || objs.some((x) => !x.t || !x.try)) { fails++; console.log('FAIL this build’s What’s new items carry no try lines'); }
    if (/\[object/.test(card + page + rel) || objs.some((x) => card.indexOf(UI.esc(x.t)) < 0 || page.indexOf(UI.esc(x.t)) < 0 || rel.indexOf(x.t) < 0)) { fails++; console.log('FAIL a What’s new item given as { t, try } does not draw as its words'); }
    if (objs.some((x) => (card + page + rel).indexOf(x.try) >= 0 || (card + page).indexOf(UI.esc(x.try)) >= 0)) { fails++; console.log('FAIL a try line leaks into What’s new or the Releases page'); }
    // The build number at the foot of Settings is the tester's button.
    if (!/data-act="buildtap"[^>]*>build /.test(UI.settings(A))) { fails++; console.log('FAIL the build number in Settings is not a button'); } }
  // A light save: the long dead drop only what the living use, and their pages draw.
  // The comparison below needs someone long dead whose feud was never settled. Whether this seed has one is luck, so if
  // it does not, one is given a feud dated to an old event they lived through.
  { const ld = T.P.filter((p) => p.d && T.day - p.d > ST.LONG && Object.keys(p.r).some((k) => T.P[+k]));
    if (ld.length && !ld.some((p) => /feud with/.test(ST.obit(p)))) { const p = ld[0], k = Object.keys(p.r).find((x) => T.P[+x]), e = T.E.find((x) => x.m >= 2 && x.d < p.d); if (e) p.r[k][4] = e.i; } }
  const light = ST.packLight(), full = ST.pack(), T0 = ST.T, C0 = ST.C;
  if (light.length >= full.length) { fails++; console.log('FAIL the lighter save is not lighter'); }
  const T2 = ST.unpack(light), old = T2.P.find((p) => p.d && !p.aw && T2.day - p.d > ST.LONG && p.sex && Object.keys(p.r).length);
  if (!old || Object.keys(old.why).length || old.goal) { fails++; console.log('FAIL no one long dead with a lighter record'); }
  else ['now', 'life', 'ties', 'mind', 'fam'].forEach((t) => draw('long dead ' + t, () => UI.person(A), () => { V.arg = old.id; V.tab = t; }));
  // The same screens whether or not the app was reopened: rumours and ties of the long dead, before and after a light save.
  const look = () => { const out = {}; ST.T.R.forEach((r) => { V.arg = r.i; out['rumor ' + r.i] = UI.rumor(A); });
    ST.T.live.forEach((id) => { const p = ST.P(id); Object.keys(p.r).forEach((k) => { const q = ST.P(+k); if (q && q.d && ST.T.day - q.d > ST.LONG) out['tie ' + id + ':' + k] = UI.tieSheet(A, p, q); }); });
    // Every tab and the obituary of everyone long dead, and the death pages and year pages that print obituaries.
    ST.T.P.filter((p) => p.d && ST.T.day - p.d > ST.LONG).forEach((p) => { out['obit ' + p.id] = ST.obit(p); V.arg = p.id; ['now', 'life', 'ties', 'mind', 'fam'].forEach((t) => { V.tab = t; out['person ' + p.id + ' ' + t] = UI.person(A); }); });
    ST.T.E.filter((e) => e.k === 'death').forEach((e) => { V.arg = e.i; out['event ' + e.i] = UI.event(A); });
    ST.T.stats.forEach((s) => { V.arg = s.y; out['year ' + s.y] = UI.year(A); });
    return out; };
  ST.T = T0; ST.C = C0; const lk0 = look(); ST.unpack(light); const lk1 = look();
  const diff = Object.keys(lk0).filter((k) => lk0[k] !== lk1[k]);
  if (diff.length) { fails++; console.log('FAIL ' + diff.length + ' of ' + Object.keys(lk0).length + ' screens differ after a light save, e.g. ' + diff.slice(0, 3).join(', ')); }
  if (!Object.keys(lk0).some((k) => /^tie/.test(k)) || !Object.keys(lk0).some((k) => /^rumor/.test(k)) || (ST.T.P.some((p) => p.d && ST.T.day - p.d > ST.LONG && Object.keys(p.r).some((k) => p.r[k][4] && ST.T.ei[p.r[k][4]])) && !Object.keys(lk0).some((k) => /^obit/.test(k) && /feud with/.test(lk0[k])))) { fails++; console.log('FAIL no ties to the long dead, rumours or a long-dead feud to compare'); }
  const oldR = T0.R.find((r) => r.dead && T0.day - r.born > 3650);
  if (oldR) { V.arg = oldR.i; if (!/died down long ago/.test(UI.rumor(A))) { fails++; console.log('FAIL old talk doesn’t say who heard it is no longer kept'); } }
  ST.T = T0; ST.C = C0;
  if (ST.pack() !== full) { fails++; console.log('FAIL the lighter save changed the town'); }
}
// Stage 5: Show more on long lists, a place ringed on the map, the "?" on every screen, the guide keeping your place.
{ const before5 = ST.pack(), diner = T.L.find((l) => l.k === 'diner') || T.L.find((l) => l.biz && !l.biz.pub && l.k !== 'mill'), cem = T.L.find((l) => l.k === 'cemetery');
  draw('map ringed', () => UI.map(A), () => { V.mz = 1; V.mhi = { i: diner.i, who: adult.fn }; });
  draw('map whole town, ringed', () => UI.map(A), () => { V.mz = 0.5; V.mhi = { i: cem.i, who: null }; });
  if (UI.map(A).indexOf('Tap a block to zoom in') < 0) { fails++; console.log('FAIL the whole-town map does not say a tap zooms in'); }
  // A person shown on the map is followed as they move: the ring and their name are where they are now.
  { const sn = ST.snapshot(now()), pid = T.live.find((id) => sn.where[id] && sn.where[id].pl >= 0 && sn.where[id].pl !== diner.i), at = T.L[sn.where[pid].pl];
    V.mz = 1; V.mhi = { i: diner.i, who: 'Zebedee', id: pid }; const h = UI.map(A);
    if (h.indexOf('class="mhi" x="' + (at.x - 5) + '" y="' + (at.y - 5) + '"') < 0 || h.indexOf('>Zebedee<') < 0) { fails++; console.log('FAIL the map ring does not follow the person'); }
    V.mhi = { i: diner.i, who: 'Zebedee', id: (gone || dead || {}).id }; if (V.mhi.id != null && UI.map(A).indexOf('>Zebedee<') >= 0) { fails++; console.log('FAIL the map names someone who is not on it'); } }
  V.mz = 1; V.mhi = null;
  [0, 80, 400].forEach((m) => {
    V.more = m || null;
    draw('cemetery more ' + m, () => WP(A), () => { V.arg = cem.i; });
    draw('mill more ' + m, () => WP(A), () => { V.arg = T.millId; });
    draw('ties more ' + m, () => UI.person(A), () => { V.arg = adult.id; V.tab = 'ties'; });
    ['all', 'year'].forEach((r) => draw('catch ' + r + ' more ' + m, () => UI.catch(A), () => { V.range = r; }));
    draw('secrets more ' + m, () => UI.secrets(A)); draw('year more ' + m, () => UI.year(A), () => { V.arg = T.stats[T.stats.length - 2].y; });
    ['died', 'Dunn', 'mill'].forEach((q) => draw('search ' + q + ' more ' + m, () => UI.searchResults(A), () => { V.q = q; }));
  });
  // S1.5-B (D111): a shop's, the mill's and the school's page show their books for this year, from the daybook.
  ['diner', 'mill', 'school', 'hall'].forEach((k) => {
    const l = T.L.find((x) => x.k === k && x.biz && !x.biz.closed); if (!l) return;
    V.arg = l.i; const html = WP(A), r = ST.dbYear(l, ST.ymd(A.now().day).y) || ST.dbYear(l, ST.ymd(A.now().day).y - 1);
    if (!l.db) { fails++; console.log('FAIL S1.5-B: the ' + k + ' keeps no book'); return; }
    if (!r && l.biz.open > T.day - 62) return; // (just opened: nothing in the books yet)
    if (!r || html.indexOf('>This year<') < 0 || (r.v > 0 && html.indexOf('Regular visits') < 0)) { fails++; console.log('FAIL S1.5-B: the ' + k + '\'s page does not show its books'); }
  });
  const nDead = T.P.filter((p) => p.d && p.bur).length, rows = (h) => (h.match(/class="prow"/g) || []).length;
  V.arg = cem.i; V.more = null; const r0 = rows(WP(A)); V.more = 80; const r1 = rows(WP(A)); V.more = 100000; const r2 = rows(WP(A));
  if (!(r1 > r0 || nDead <= r0) || r2 < nDead || /Show \d+ more graves/.test(WP(A))) { fails++; console.log('FAIL Show more on the cemetery: ' + r0 + ', ' + r1 + ', ' + r2 + ' of ' + nDead + ' graves'); }
  V.more = null;
  const help = { town: null, people: null, person: adult.id, event: T.E[T.E.length - 1].i, map: null, place: diner.i, hh: adult.hh, paper: null, catch: null, more: null, settings: null, notify: null, time: null,
    search: null, notes: null, diary: adult.id, groups: null, legends: null, sayings: null, animals: null, milford: null, weather: null, coming: null, secrets: null, threads: null, biz: null, families: null, records: null, recap: null, history: diner.i };
  Object.keys(help).forEach((k) => {
    V.screen = k; V.arg = help[k]; V.tab = 'now'; let h = ''; try { h = UI.withHelp(A, UI[k](A)); } catch (e) { h = String(e); }
    const m = /data-act="ghelp" data-arg="(\d+)"/.exec(h);
    if (!m || !ST.GUIDE[+m[1]] || h.indexOf('<div class="eyer">') < 0) { fails++; console.log('FAIL no "?" on the ' + k + ' screen'); }
    // S0.5 (Y80): beside every "?" sits the small flag, "That felt wrong" (its action lives in tools.js, browser only).
    if (m && !/<div class="eyer">(?:(?!<\/div><\/div>)[\s\S])*data-act="flag"/.test(h)) { fails++; console.log('FAIL no flag beside the "?" on the ' + k + ' screen'); }
  });
  // The guide has a chapter for the tester's tools, and Settings and resetting points to it.
  { const g = ST.GUIDE.find((c) => c[0] === 'Testing on your phone'), sr = JSON.stringify(ST.GUIDE.find((c) => c[0] === 'Settings and resetting'));
    if (!g || !/Hold a line/.test(JSON.stringify(g)) || !/Testing group/.test(sr)) { fails++; console.log('FAIL the guide has no Testing on your phone, or Settings and resetting does not mention Testing'); }
    // S0.5-B: the chapter says what the bottle holds and what the twin check is, and Settings and resetting names the health check's new row.
    if (!/Send this town to be checked/.test(JSON.stringify(g)) || !/Does this phone make the same town/.test(JSON.stringify(g)) || !/Does this phone make the same town as the computer/.test(sr)) { fails++; console.log('FAIL the guide does not explain sending the town or the twin check'); }
    // The health check draws without the tools (node), and with a twin row when tools.js gives one.
    const hc0 = UI.health(A); UI.twinCard = () => '<div class="card twincard">TWIN</div>'; const hc1 = UI.health(A); delete UI.twinCard;
    if (hc0.indexOf('twincard') >= 0 || hc1.indexOf('TWIN') < 0) { fails++; console.log('FAIL the health check’s twin row'); } }
  V.screen = 'person'; V.arg = adult.id; V.tab = 'ties'; if (ST.GUIDE[UI.helpFor(A)][0] !== 'Between two people') { fails++; console.log('FAIL the "?" on a person’s People tab'); }
  V.screen = 'guide'; V.arg = null; V.tab = 'now';
  if (UI.withHelp(A, UI.guide(A)).indexOf('class="q"') >= 0) { fails++; console.log('FAIL the guide has a "?" of its own'); }
  S.gat = [6, 300]; draw('guide list, carry on', () => UI.guide(A));
  if (UI.guide(A).indexOf('Carry on reading') < 0) { fails++; console.log('FAIL the guide does not offer to carry on'); }
  S.gat = [99, 0]; draw('guide list, lost place', () => UI.guide(A)); delete S.gat; V.screen = null;
  if (ST.pack() !== before5) { fails++; console.log('FAIL the stage 5 screens changed the town'); }
}
// Stage 5, second half: search by nickname, job, trait or circle; who to watch; notes and pins.
{ const before6 = ST.pack(), fol0 = T.follow;
  const g = T.G.find((x) => !x.gone && x.m.some((id) => ST.here(P(id)))), gw = g && ST.D.GROUPS[g.k].n.split(' ').pop();
  const nosy = live.find((p) => ST.traitWords(p).indexOf('Nosy') >= 0), nick = live.find((p) => p.nk);
  [['nosy', nosy], [gw, g && P(g.m.find((id) => ST.here(P(id))))], [nick && nick.nk, nick], ['gossip', nosy]].forEach((x) => {
    if (!x[0] || !x[1]) return; const r = ST.search(x[0], now(), 200);
    if (r.people.indexOf(x[1]) < 0) { fails++; console.log('FAIL searching "' + x[0] + '" does not find ' + ST.full(x[1])); }
    draw('search ' + x[0], () => UI.searchResults(A), () => { V.q = x[0]; });
  });
  T.follow = [];
  const ws = ST.whoToWatch(now(), 4);
  if (!ws.length) { fails++; console.log('FAIL nobody to watch for a new player'); }
  ws.forEach((w) => { if (!w.why || BAD.test(w.why) || !ST.here(P(w.id))) { fails++; console.log('FAIL who to watch', JSON.stringify(w)); } });
  if (new Set(ws.map((w) => w.id)).size !== ws.length) { fails++; console.log('FAIL who to watch names someone twice'); }
  if (UI.town(A).indexOf('Who to watch') >= 0) { fails++; console.log('FAIL an older save is shown Who to watch'); }
  S.w2wNew = T.seed + ':' + T.start;
  draw('town, who to watch', () => UI.town(A)); if (UI.town(A).indexOf('Who to watch') < 0) { fails++; console.log('FAIL the Town screen has no Who to watch for a new player'); }
  S.w2w = T.seed + ':' + T.start; if (UI.town(A).indexOf('Who to watch') >= 0) { fails++; console.log('FAIL Done does not put Who to watch away'); } delete S.w2w;
  // Who to watch stays put while you are on the screen: the row you followed says Following, and can be tapped again.
  { V.screen = 'town'; V.w2w = null; T.follow = []; const ids = (h) => (h.match(/data-act="follow" data-arg="(\d+)"/g) || []).map((x) => +x.replace(/\D/g, ''));
    const i0 = ids(UI.whoCard(A)); T.follow = [i0[0]]; const h1 = UI.whoCard(A); T.follow = [i0[1] != null ? i0[1] : T.live.find((id) => id !== i0[0]), i0[0]]; const h2 = UI.whoCard(A); // (some days only one person is worth watching)
    if (JSON.stringify(ids(h1)) !== JSON.stringify(i0) || JSON.stringify(ids(h2)) !== JSON.stringify(i0) || (h2.match(/>Following</g) || []).length !== Math.min(2, i0.length)) { fails++; console.log('FAIL Who to watch moves under your finger after a follow'); }
    V.w2w = null; if (UI.whoCard(A)) { fails++; console.log('FAIL Who to watch still shows on the next visit after two follows'); }
    V.screen = null; V.w2w = null; }
  T.follow = fol0; delete S.w2wNew;
  // A trait or circle word matches only at the start of a word: a short name is not swamped, and 'religious' is not 'Not religious'.
  ['ed', 'al', 'dee'].forEach((q) => { const r = ST.search(q, now(), 200), w = r.people.filter((p) => r.why[p.id] && !/^Known as /.test(r.why[p.id])); if (w.length) { fails++; console.log('FAIL "' + q + '" finds ' + w.length + ' people by ' + r.why[w[0].id]); } });
  { const r = ST.search('religious', now(), 200); if (r.people.some((p) => r.why[p.id] === 'Not religious')) { fails++; console.log('FAIL "religious" finds people who are not religious'); } }
  if (!ST.search('not religious', now(), 200).people.some((p) => ST.traitWords(p).indexOf('Not religious') >= 0) && live.some((p) => ST.traitWords(p).indexOf('Not religious') >= 0)) { fails++; console.log('FAIL "not religious" finds nobody'); }
  draw('notes, empty', () => UI.notes(A));
  const ev1 = T.E.filter((e) => e.m >= 2 && ST.visible(e, now())).slice(-3);
  T.notes = {}; T.notes[adult.id] = { t: 'Owes <Ruth> $40 & "never" pays', d: T.day }; if (dead) T.notes[dead.id] = { t: 'x'.repeat(400), d: T.day - 3 }; T.pins = ev1.map((e) => e.i).concat([999999999]);
  draw('notes', () => UI.notes(A)); draw('note sheet', () => UI.noteSheet(A, adult)); draw('note sheet, new', () => UI.noteSheet(A, kid));
  draw('person with a note', () => UI.person(A), () => { V.arg = adult.id; V.tab = 'now'; }); draw('town with pins', () => UI.town(A));
  ev1.forEach((e) => draw('event pinned ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
  V.arg = adult.id; V.tab = 'now'; if (UI.person(A).indexOf('&lt;Ruth&gt;') < 0 || UI.town(A).indexOf('Pinned') < 0) { fails++; console.log('FAIL the note or the pins do not show'); }
  if (ST.search('owes <ruth>', now()).people.indexOf(adult) < 0) { fails++; console.log('FAIL search does not find your note'); }
  draw('more with notes', () => UI.more(A));
  if (UI.notesLine() !== '2 notes, ' + ev1.length + ' pinned') { fails++; console.log('FAIL the More tile counts pins of events the town forgot: ' + UI.notesLine()); }
  // Small everyday moments are forgotten after three weeks, so they have no Pin star; bigger ones do.
  { const small = T.E.filter((e) => e.m === 1 && !e.keep && ST.visible(e, now())).pop(), big = ev1[0], star = (e) => { V.arg = e.i; return /data-act="pin"/.test(UI.event(A)); };
    if (!small || star(small) || !star(big)) { fails++; console.log('FAIL the Pin star on small and big moments'); } }
  delete T.notes; delete T.pins;
  if (ST.pack() !== before6) { fails++; console.log('FAIL the stage 5 second-half screens changed the town'); }
}
// Stage 6, deeper lives: every new kind of event has words and draws, step-family shows on the Family tab, a house
// its owners left says it is for sale, and two people can talk about a day of their own.
{
  ['sold', 'custody', 'separated', 'reunited', 'license', 'fender', 'orphans', 'released', 'divorce', 'left'].forEach((k) => { const e = T.E.filter((x) => x.k === k).pop(); if (!e) return;
    if (ST.text(e) === k) { fails++; console.log('FAIL no words for ' + k); } draw('event ' + k, () => UI.event(A), () => { V.arg = e.i; }); });
  if (!T.E.some((e) => e.k === 'custody') || !T.E.some((e) => e.k === 'fender') || !T.E.some((e) => e.k === 'sold')) { fails++; console.log('FAIL custody, a first wreck or a house sale never happened'); }
  const st = live.find((p) => ST.stepFam(p).some((id) => !P(id).d));
  if (!st) { fails++; console.log('FAIL nobody has step-family'); }
  else { V.arg = st.id; V.tab = 'fam'; const h = UI.person(A); draw('person with step-family', () => h); if (h.indexOf('Step-family') < 0 || !/^Step/.test(ST.relLabel(st, P(ST.stepFam(st)[0])))) { fails++; console.log('FAIL the Family tab or the label leaves out step-family'); } }
  const sale = T.L.find((l) => l.k === 'home' && !l.hh.length && l.sale && !l.ab);
  if (sale) { draw('house for sale', () => WP(A), () => { V.arg = sale.i; }); if (WP(A).indexOf('For sale since') < 0) { fails++; console.log('FAIL a house for sale does not say so'); } }
  const jr = T.P.find((p) => ST.jr(p)); if (jr && !/ (Jr\.|III|IV)$/.test(ST.nameOf(jr))) { fails++; console.log('FAIL a junior is not called Jr.'); }
  // Two people who share a day of their own get round to it, sooner or later.
  const OWN = ['wedding', 'birth', 'funeral', 'peace', 'graduated', 'dating', 'fender', 'orphans', 'returned', 'loan', 'custody'];
  let told = 0, tried = 0;
  for (let i = 0; i < live.length && tried < 40; i++) { const a = live[i]; if (ST.age(a, T.day) < 18) continue; const m = (a.mem || []).map((x) => T.ei[x[0]]).find((e) => e && OWN.indexOf(e.k) >= 0 && T.day - e.d > 365 && e.w.some((id) => id !== a.id && P(id) && !P(id).d && !P(id).aw && ST.age(P(id), T.day) >= 18 && (P(id).mem || []).some((y) => y[0] === e.i)));
    if (!m) continue; const b = P(m.w.find((id) => id !== a.id && P(id) && !P(id).d && !P(id).aw && ST.age(P(id), T.day) >= 18 && (P(id).mem || []).some((y) => y[0] === m.i))); tried++;
    for (let n = 0; n < 60; n++) { const t = ST.talk(a, b, now(), n); if (t.topic === 'Old times' && OWN.indexOf((T.ei[t.ev] || {}).k) >= 0) { told++; break; } } }
  if (tried && !told) { fails++; console.log('FAIL nobody ever talks about a day of their own (' + tried + ' pairs)'); }
}
// Stage 6, deeper lives, second half: favors called in by name, the paper clearing a name, the home place, pets with
// a history, regulars at the counter, the town's week in talk and diaries, a deaf ear, a cast. Done on a copy of the town.
{
  const T0 = ST.T, C0 = ST.C, keep = ST.pack(); ST.unpack(keep); const T2 = ST.T, X = ST.X, live2 = T2.live.map(P), day = T2.day;
  const grown = live2.filter((p) => ST.age(p, day) >= 25 && HH(p));
  const a = grown[0], b = grown.find((p) => p.hh !== a.hh), c = grown.find((p) => p.hh !== a.hh && p !== b);
  // a favor, called in by name
  const fe = ST.ev('favor', [a.id, b.id], { m: 1 }); X.owe(a, b, fe); const ci = X.callIn(a, b, 'came over with a ladder and fixed the roof', []);
  if (!/called in the favor from the (winter|spring|summer|fall) of \d{4}\. /.test(ST.text(T2.ei[ci])) || (T2.ei[ci].c || []).indexOf(fe) < 0) { fails++; console.log('FAIL a favor called in does not name the good turn it goes back to: ' + ST.text(T2.ei[ci])); }
  // cleared in the paper
  const cl = ST.ev('cleared', [a.id, b.id], { m: 3, h: 6, x: { k: 'theft', cs: 0, yrs: 4 } });
  if (!/front page/.test(ST.text(T2.ei[cl]))) { fails++; console.log('FAIL no words for a name cleared in the paper'); }
  if (!ST.diary(a, day, now()).some((x) => /in the paper/.test(x.t)) || !ST.diary(b, day, now()).some((x) => /jury/.test(x.t))) { fails++; console.log('FAIL the cleared and the juror do not write it down in their own words'); }
  // the home place, argued over
  const home = T2.L.find((l) => l.k === 'home' && !l.hh.length) || T2.L.find((l) => l.k === 'home');
  const hp = ST.ev('homeplace', [a.id, b.id, c.id], { m: 2, p: home.i, x: { k: 'argue' } }), hp2 = ST.ev('homeplace', [a.id, b.id, c.id], { m: 2, p: home.i, x: { k: 'bought', yrs: 2 } }), hp3 = ST.ev('homeplace', [a.id, b.id], { m: 2, p: home.i, x: { k: 'took', will: 1 } }), hp4 = ST.ev('homeplace', [a.id, b.id, c.id], { m: 2, p: home.i, x: { k: 'sold', amt: 40000 } });
  if (!home.hh.length) { home.hold = { o: a.id, k: [b.id, c.id], d: day, ev: hp }; draw('house argued over', () => WP(A), () => { V.arg = home.i; }); if (WP(A).indexOf('children argue over it') < 0) { fails++; console.log('FAIL a house the family argues over does not say so'); } }
  // pets: one comes, one dies, and the family keeps the graves
  const h = HH(a); h.an.slice().forEach((i) => { ST.animal(i).d = day; h.an.splice(0, 1); }); const pet = X.adopt(h, a, 'shelter', 'dog'); ST.T.ei[pet.ev].keep = 1; pet.fx.fl = day - 80; X.anLast(pet, h); X.adopt(h, a, 'came', 'cat');
  const pe = T2.E.filter((e) => e.x && e.x.an != null && (e.k === 'pet' || e.k === 'diedold' || e.k === 'putdown')).slice(-3);
  if (!h.pg || !h.pg.length || !pe.some((e) => e.k !== 'pet' && (e.c || []).indexOf(pet.ev) >= 0)) { fails++; console.log('FAIL a pet that died does not go back to how it came, or has no grave'); }
  draw('household with pets and graves', () => UI.hh(A), () => { V.arg = h.i; }); if (UI.hh(A).indexOf('Animals they buried') < 0 || UI.hh(A).indexOf('data-act="animal"') < 0) { fails++; console.log('FAIL the household does not show its animals or the ones it buried'); }
  [ci, cl, hp, hp2, hp3, hp4].concat(pe.map((e) => e.i)).forEach((i) => { const e = T2.ei[i]; if (ST.text(e) === e.k || !ST.CATMAP[e.k]) { fails++; console.log('FAIL no words or category for ' + e.k); } draw('event ' + e.k, () => UI.event(A), () => { V.arg = i; }); });
  // a regular at the counter
  const diner = T2.L.find((l) => (l.k === 'diner' || l.k === 'cafe') && l.biz && !l.biz.closed), idle = live2.find((p) => !p.job && p.st !== 'commute' && ST.age(p, day) >= 30);
  if (diner && idle) { idle.rt = [[diner.i, 127, 7, day, -1, 'reg']]; idle.low = 0; idle.ill = null; let seen = 0; for (let d = day; d < day + 10; d++) if (ST.whereIs(idle, d, 8).act === 'on the usual stool at the counter') seen++; if (!seen) { fails++; console.log('FAIL a regular never turns up at the counter'); } }
  // the town's week: the fair is coming
  let fair = day; while (!(ST.ymd(fair).m === 7 && ST.ymd(fair).dow === 6 && ST.ymd(fair).d >= 8 && ST.ymd(fair).d <= 14)) fair++;
  if (!ST.townSoon(fair - 3).some((x) => x.k === 'fair')) { fails++; console.log('FAIL the week before the fair does not know the fair is coming'); }
  let cal = 0; for (let i = 0; i < 30 && !cal; i++) for (let n = 0; n < 40 && !cal; n++) { const p = grown[i], q = grown[i + 1]; if (ST.talk(p, q, { day: fair - 2, hour: 12, min: 0 }, n).topic === 'The town this week') cal++; }
  if (!cal) { fails++; console.log('FAIL nobody talks about the fair the week before it'); }
  // a deaf ear: the first thing said has to be said again
  b.hc = (b.hc || []).concat([['ears', day - 900]]); let deaf = 0; for (let n = 0; n < 30 && !deaf; n++) { const t = ST.talk(a, b, { day: day + n, hour: 12, min: 0 }, n); if (t.lines.some((l) => l.t === 'What’s that?')) deaf++; }
  if (!deaf) { fails++; console.log('FAIL someone going deaf never asks what was said'); }
  // a cast from the oak
  const kid2 = live2.find((p) => ST.age(p, day) >= 6 && ST.age(p, day) < 11); if (kid2) { X.cast(kid2); if (!X.hasCond(kid2, 'arm')) { fails++; console.log('FAIL the oak gave no cast'); } draw('person in a cast', () => UI.person(A), () => { V.arg = kid2.id; V.tab = 'now'; }); }
  [a, b].forEach((p) => draw('diary ' + ST.full(p) + ' stage 6', () => UI.diary(A), () => { V.arg = p.id; }));
  ST.T = T0; ST.C = C0;
  if (ST.pack() !== keep) { fails++; console.log('FAIL the stage 6 second-half screens changed the town'); }
}
// Stage 6 review fixes, on a copy of the town: a man divorced while in jail does not go home to his ex-wife, nor a
// separated one to the wife he left; a house sold with the money paid out says so; a stepparent is only someone who was
// married to the parent while the child was alive; a junior's name differs from his father's everywhere.
{
  const T0 = ST.T, C0 = ST.C, keep = ST.pack(); ST.unpack(keep); const T2 = ST.T, live2 = T2.live.map(P);
  const pairs = live2.filter((p) => p.sex === 'm' && p.sp >= 0 && !p.sep && P(p.sp).hh === p.hh && !P(p.sp).aw);
  const m1 = pairs[0], w1 = m1 && P(m1.sp), hh1 = m1 && m1.hh;
  if (m1) {
    ST.jail({ p: m1.id, ev: -1, mo: 300 }); ST.bump(w1, m1, -200, -200);
    for (let i = 0; i < 400 && m1.sp >= 0; i++) ST.jailMonth();
    if (m1.sp >= 0) { fails++; console.log('FAIL a wife who has given up never files for divorce'); }
    ST.release({ p: m1.id, ev: -1 });
    if (m1.hh >= 0 && T2.H[m1.hh].m.indexOf(w1.id) >= 0) { fails++; console.log('FAIL a man divorced in jail went home to his ex-wife'); }
  }
  const m2 = pairs.find((p) => p !== m1 && p.sp !== (m1 && m1.id) && !p.jail && p.sp >= 0 && P(p.sp).hh === p.hh);
  if (m2) { const w2 = P(m2.sp); m2.sep = w2.sep = T2.day; ST.jail({ p: m2.id, ev: -1, mo: 300 }); ST.release({ p: m2.id, ev: -1 });
    if (m2.hh >= 0 && m2.hh === w2.hh) { fails++; console.log('FAIL a separated man went home from jail to his wife'); } }
  let hs = T2.L.find((l) => l.k === 'home' && !l.hh.length && !l.ab && !l.hold);
  if (hs || (hs = T2.L.find((l) => l.k === 'home' && l.hh.length))) { hs.hh = []; hs.sold = T2.day; delete hs.sale; delete hs.hold; V.arg = hs.i; const h = WP(A); draw('house sold, nobody in it yet', () => WP(A), () => { V.arg = hs.i; }); if (h.indexOf('Sold in') < 0 || h.indexOf('For sale since') >= 0) { fails++; console.log('FAIL a house already sold still reads for sale'); } }
  let early = 0; T2.P.forEach((c) => ST.stepFam(c).forEach((id) => { const s = P(id); if (ST.relLabel(c, s) !== (s.sex === 'm' ? 'Stepfather' : 'Stepmother')) return;
    c.pa.forEach((q) => { const pa = q >= 0 ? P(q) : null; if (pa && pa.ex.indexOf(s.id) >= 0 && pa.sp !== s.id) { const dvs = T2.E.filter((e) => e.k === 'divorce' && e.w.indexOf(pa.id) >= 0 && e.w.indexOf(s.id) >= 0), dv = dvs[dvs.length - 1]; if (dv && dv.d < c.b && !(c.pa.some((z) => z >= 0 && P(z) && P(z).sp === s.id))) early++; } }); }));
  if (early) { fails++; console.log('FAIL ' + early + ' stepparents divorced the parent before the child was born'); }
  const jr = T2.P.find((p) => ST.jr(p)); if (jr && ST.full(jr) === ST.full(P(jr.after))) { fails++; console.log('FAIL a junior reads the same as his father'); }
  ST.T = T0; ST.C = C0;
}
// Stage 6, the town: the mill in trouble, the Dollar Barn, the bypass, relief that lands, new streets, family budgets.
{
  const before7 = ST.pack(), shop = T.L.find((l) => l.biz && !l.biz.pub && l.n) || T.L[0], hh0 = T.H.find((h) => !h.gone && h.m.length);
  const SAMPLE = { shortweeks: { n: 21 }, fullweeks: {}, millrumor: { v: 2 }, millfight: { n: 20, notice: 1 }, millnotice: { n: 1 }, millreprieve: { tax: 1 }, leanyear: { yrs: 2, fams: 3, idle: 1 }, shoplocal: { n: 40 }, shophit: { pct: 14, why: 'dollar' }, petition: { n: 88, of: 190 },
    bypasscancel: { won: 1 }, staked: { n: 'Hillcrest Dr' }, newstreet: { n: 'Hillcrest Dr', lots: 12, rib: 1 }, newhouse: { st: 'Creek Rd' }, tight: { k: 'baby' }, secondjob: { w: 'a paper route before dawn' }, fundraiser: { amt: 4200, hh: [hh0.i], top: adult.id, g: 2 }, dollaropen: { was: 'Ace Hardware' } };
  Object.keys(SAMPLE).forEach((k) => {
    const t = ST.text({ i: -5, k: k, d: T.day, h: 12, m: 3, w: [adult.id, kid.id], p: shop.i, x: SAMPLE[k] });
    if (!ST.TXT[k] || !ST.CATMAP[k] || t === k || BAD.test(t)) { fails++; console.log('FAIL words or category for ' + k + ': ' + t); }
    const e = T.E.filter((x) => x.k === k).pop(); if (e) draw('event ' + k, () => UI.event(A), () => { V.arg = e.i; });
  });
  T.R.filter((r) => r.k === 'mill').slice(-3).forEach((r) => draw('mill rumor ' + r.i, () => UI.rumor(A), () => { V.arg = r.i; }));
  T.H.filter((h) => !h.gone && h.m.length && (h.j2 || (T.local && T.local.hh.indexOf(h.i) >= 0))).slice(0, 5).forEach((h) => draw('household money ' + h.i, () => UI.hh(A), () => { V.arg = h.i; }));
  // A street the road crew is still grading is a dashed road marked "coming".
  const road = { x: (T.mapW || 760) + 90, n: 'Test Ln', d: T.day - 10, o: T.day + 30 }; T.roads.push(road);
  V.mz = 1; V.mf = 'all'; if (UI.map(A).indexOf('Test Ln (coming)') < 0) { fails++; console.log('FAIL a street being graded is not on the map'); }
  road.o = T.day - 1; if (UI.map(A).indexOf('Test Ln (coming)') >= 0) { fails++; console.log('FAIL an open street still shows as coming'); }
  T.roads.pop();
  if (ST.pack() !== before7) { fails++; console.log('FAIL the stage 6 town screens changed the town'); }
}
// Stage 5 fixes from the merged review: diaries for a mill recall and a reunion, step family seen from both sides.
{
  const before8 = ST.pack(), a0 = adult, b0 = P(adult.sp), mill = T.L.find((l) => l.k === 'mill') || T.L[0];
  const diaryFor = (p, e) => { e.i = 1e9 + T.E.length; T.E.push(e); T.ei[e.i] = e; try { return ST.diary(p, T.day, { day: T.day, hour: 23 }).map((x) => x.t).join(' | '); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const hired = diaryFor(a0, { k: 'hired', d: T.day, h: 9, m: 2, w: [a0.id], p: mill.i, x: { role: 'line worker', mo: 0, back: 1 } });
  if (hired.indexOf('The mill called me back.') < 0) { fails++; console.log('FAIL a mill hand called back does not say so: ' + hired); }
  if (b0) {
    const re = { k: 'reunited', d: T.day, h: 9, m: 2, w: [a0.id, b0.id], x: { back: a0.id } };
    const mine = diaryFor(a0, Object.assign({}, re)), theirs = diaryFor(b0, Object.assign({}, re));
    if (mine.indexOf('Came home today.') < 0 || theirs.indexOf(a0.fn + ' came home.') < 0) { fails++; console.log('FAIL reunion diaries: ' + mine + ' / ' + theirs); }
  }
  const FLIP = { stepparent: 'stepchild', stepchild: 'stepparent', stepsibling: 'stepsibling', '': '' };
  let odd = 0; T.P.forEach((x) => { if (!x.pa.some((q) => q >= 0)) return; T.P.forEach((y) => { if (x !== y && ST.step(x, y) !== FLIP[ST.step(y, x)]) odd++; }); });
  if (odd) { fails++; console.log('FAIL ' + odd + ' step ties read one way but not the other'); }
  const both = live.filter((p) => p.sep && p.sp >= 0 && p.hh >= 0 && P(p.sp).hh === p.hh);
  if (both.length) { fails++; console.log('FAIL separated but under one roof: ' + ST.full(both[0])); }
  if (ST.pack() !== before8) { fails++; console.log('FAIL the stage 5 fix checks changed the town'); }
}
// Stage 1A (the Emerald redesign's ground work): words, faces, Roger, hushing. None of it may change the town.
{
  const before1 = ST.pack(), W = ST.W, n0 = now(), fs = require('fs');
  W.use(A); W.cache.clear();
  // (b) names match at the start of a word: "ward" is Wendy Ward, never Howard; a married woman is found by her birth name.
  const base = live.find((p) => ST.age(p, T.day) > 20) || live[0];
  const how = Object.assign({}, base, { fn: 'Howard', nk: '', ln: 'Smith', bn: 'Smith' }), wrd = Object.assign({}, base, { fn: 'Wendy', nk: '', ln: 'Ward', bn: 'Ward' });
  if (W.match(how, 'ward')) { fails++; console.log('FAIL "ward" matches a Howard'); }
  if (!W.match(wrd, 'ward')) { fails++; console.log('FAIL "ward" does not match a Ward'); }
  // (A birth name few people share, so she is among the first rows shown.)
  const wed = live.find((p) => p.sex === 'f' && p.bn && p.bn !== p.ln && ST.age(p, T.day) > 25 && T.P.filter((o) => (o.fn + ' ' + o.ln + ' ' + o.bn).indexOf(p.bn) >= 0).length <= 8);
  if (wed) { const m = W.match(wed, wed.bn); if (!m || m.via.indexOf('born') !== 0) { fails++; console.log('FAIL a married woman is not found by her birth name ' + wed.bn); } }
  else console.log('note: no married woman with a different birth name to test');
  // (c) something only you know stays off every public line, and shows on the person's own life with "Only you know".
  const who = live.find((p) => !p.d && !p.aw && ST.age(p, T.day) > 25 && !ST.drinkPublic(p.id) && !T.E.some((e) => (e.k === 'drinking' || e.k === 'relapse') && e.w[0] === p.id)) || adult;
  const ix = T.E[T.E.length - 1].i + 1, hid = { i: ix, k: 'drinking', d: n0.day, h: Math.max(0, n0.hour - 1), w: [who.id], m: 3, x: { s: 0 } };
  const oldDrink = who.drink, oldWhy = who.why.drinking;
  T.E.push(hid); T.ei[ix] = hid; who.drink = 2; who.why.drinking = ix; W.cache.clear();
  const line = ST.text(hid), link = new RegExp('data-act="event" data-arg="' + ix + '"');
  if (!ST.hushed(hid)) { fails++; console.log('FAIL a private drinking event is not hushed'); }
  const shows = (where, out) => { const t = typeof out === 'string' ? out : JSON.stringify(out); if (t.indexOf(line) >= 0 || link.test(t)) { fails++; console.log('FAIL something only you know shows in ' + where); if (process.env.DBG) { const j = t.indexOf(line) >= 0 ? t.indexOf(line) : t.search(link); console.log('   ...' + t.slice(Math.max(0, j - 400), j + 200)); } } };
  const away = { from: { day: n0.day - 3, hour: 9 }, to: n0, hrs: 72 };
  [null, away].forEach((aw) => {
    V.away = aw; V.awayRead = false;
    shows('Today', UI.town(A));
    ['visit', 'day', 'week', 'month', 'year'].forEach((r) => { V.range = r; shows('Catch up ' + r, UI.catch(A)); });
    for (let n = 0; n < 20; n++) shows('Roger line ' + n, W.rogerLine(A, n).text);
  });
  V.away = away; shows('the away story', ST.awayStory(UI.awayEvents(A), away)); V.away = null;
  // The row from that event up to the next one (rows can hold name buttons of their own).
  const rowAt = (html, at) => { const nx = html.indexOf('data-act="event"', at + 10); return html.slice(at, nx < 0 ? at + 2000 : nx); };
  // On the person's own page the Why list keeps every reason (it is the player's view), but a private one carries "Only you know".
  V.arg = who.id; V.tab = 'now'; { const nowT = UI.person(A); let k = nowT.search(link), bad = false; while (k >= 0) { if (rowAt(nowT, k).indexOf('Only you know') < 0) bad = true; const r = nowT.slice(k + 10).search(link); k = r < 0 ? -1 : k + 10 + r; }
    if (bad) { fails++; console.log('FAIL something only you know shows on the person Now tab without "Only you know"'); }
    if (nowT.search(link) < 0) { fails++; console.log('FAIL the Why list on a person\'s page dropped a private reason'); } }
  const rn = W.rightNow(who, n0, ST.snapshot(n0)); shows('Right now', rn.line + ' ' + rn.why);
  if (ST.news(n0.day - 365, n0.day, n0).indexOf(hid) >= 0) { fails++; console.log('FAIL a private event made the news'); }
  shows('the digest', ST.digest(n0).text);
  [ST.full(who), who.fn, 'drinking'].forEach((q) => { V.q = q; shows('search ' + q, UI.searchResults(A)); });
  V.q = '';
  const before1b = ST.pack();
  shows('the alerts and the morning paper', ST.TIME.plan({ t0: 0, away: 60, alerts: true, paper: 7, frames: true, off: {}, quiet: ST.TIME.QUIET[0] }));
  if (ST.pack() !== before1b) { fails++; console.log('FAIL planning changed the town'); }
  V.tab = 'life'; const life = UI.person(A), at = life.search(link);
  if (at < 0 || rowAt(life, at).indexOf('Only you know') < 0) { fails++; console.log('FAIL the person\'s own life does not show the private event as "Only you know"'); }
  T.E.pop(); delete T.ei[ix]; who.drink = oldDrink; if (oldWhy === undefined) delete who.why.drinking; else who.why.drinking = oldWhy; W.cache.clear();
  // (e) Look at this next: recent (120 days at most), best first.
  const picks = W.heroPicks(A, 50);
  if (picks.some((e) => e.d < n0.day - 120)) { fails++; console.log('FAIL a hero pick is older than 120 days'); }
  const sc = picks.map((e) => W.heroScore(e, n0, T.follow));
  if (sc.some((v, i) => i && v > sc[i - 1])) { fails++; console.log('FAIL hero picks are not best first'); }
  // (i) Roger loads in node and draws a still.
  const F = ST.Frog;
  if (!F || ['blush', 'shh', 'tiphat', 'sleep', 'think'].some((k) => F.poses.indexOf(k) < 0)) { fails++; console.log('FAIL Roger is missing a pose'); }
  else if (String(F.still('peek', 28)).indexOf('<svg') < 0) { fails++; console.log('FAIL Roger\'s still drawing is not an svg'); }
  // (j) the new display files never roll the town's dice or read the real clock.
  fs.readdirSync(__dirname + '/../src').filter((f) => /^(words|look|faces|frog|ui-.*|arrive|fx)\.js$/.test(f)).forEach((f) => {
    const src = fs.readFileSync(__dirname + '/../src/' + f, 'utf8');
    if (/\b(ST\.)?(rnd|ri|pick|ch)\(/.test(src)) { fails++; console.log('FAIL ' + f + ' rolls the town dice'); }
    if (/Math\.random|Date\.now/.test(src)) { fails++; console.log('FAIL ' + f + ' uses Math.random or Date.now'); }
  });
  // (l) faces: the same person always gets the same face; another town gives them another face.
  const f1 = ST.Faces.svg(adult, 48), f2 = ST.Faces.svg(adult, 48);
  if (f1 !== f2 || f1.indexOf('<svg') < 0) { fails++; console.log('FAIL a face is not the same twice'); }
  ST.Faces.seed(T.seed + 1); const f3 = ST.Faces.svg(adult, 48); ST.Faces.seed(T.seed);
  if (f3 === f1) { fails++; console.log('FAIL two towns give the same face'); }
  if (ST.Faces.svg(adult, 48) !== f1) { fails++; console.log('FAIL a face changed after switching towns and back'); }
  // (m) secrets: every item has words; a person's public interest does not move when their secrets are hidden.
  const sl = W.secretList(n0);
  if (sl.some((x) => !x.text || BAD.test(x.text))) { fails++; console.log('FAIL a secret has no words'); }
  const byW = {}; sl.forEach((x) => { byW[x.id] = (byW[x.id] || 0) + x.w; });
  const top = Object.keys(byW).sort((a, b) => byW[b] - byW[a])[0], sp = top != null ? P(+top) : adult;
  const i1 = W.interest(sp), kept = [], keptP = { will: sp.will, fav: sp.fav };
  (T.R || []).forEach((r) => { if (!r.pub && r.ab.indexOf(sp.id) >= 0) { kept.push([r, r.kn]); r.kn = {}; } });
  sp.will = null; sp.fav = -1; W.cache.clear();
  const i2 = W.interest(sp);
  kept.forEach((k) => { k[0].kn = k[1]; }); Object.assign(sp, keptP); W.cache.clear();
  if (i1 !== i2) { fails++; console.log('FAIL hiding ' + ST.full(sp) + '\'s secrets changed how interesting they look: ' + i1 + ' / ' + i2); }
  // (p) the next election lands on a day the sim would hold one (sim3.js calendar()).
  const voteDay = (d) => { const c = ST.ymd(d); return c.y % 2 === 0 && c.m === 10 && c.dow === 2 && c.d >= 2 && c.d <= 8; };
  [0, 200, 400, 700, 1100].forEach((k) => {
    const d0 = n0.day + k, nx = W.nextElection({ day: d0, hour: 12 });
    if (!nx || !voteDay(nx.day) || nx.day < d0) { fails++; console.log('FAIL the next election is on the wrong day from ' + ST.dateStr(d0)); return; }
    for (let d = d0; d < nx.day; d++) if (voteDay(d)) { fails++; console.log('FAIL the next election skips one'); break; }
  });
  if (ST.pack() !== before1) { fails++; console.log('FAIL the stage 1A checks changed the town'); }
}
// Stage 1B (the Emerald screens): Today, People, the person page, Map, News, Town, Settings, arrival. None of it may change the town.
{
  const before1 = ST.pack(), fol1 = T.follow.slice(), W = ST.W, n0 = now(), has = (name, html, s) => { if (String(html).indexOf(s) < 0) { fails++; console.log('FAIL ' + name + ' is missing ' + s); } };
  W.use(A); W.cache.clear();
  // People, both parts, and the Families part with your people's homes first.
  ['people', 'families'].forEach((sg) => draw('people part ' + sg, () => UI.people(A), () => { V.pseg = sg; V.pf = 'all'; V.ps = 'name'; }));
  V.pseg = null;
  draw('people, nobody followed', () => UI.people(A), () => { V.pf = 'follow'; T.follow = []; }); T.follow = fol1.slice(); V.pf = null;
  draw('people search', () => UI.peopleList(A), () => { V.pq = adult.ln.slice(0, 3); }); V.pq = null;
  draw('every family', () => UI.families(A));
  // The person page: three tabs, Details, and the family under People.
  V.arg = adult.id; V.tab = 'ties'; const pt = UI.person(A); has('the People tab', pt, 'id="fam"'); has('the People tab', pt, 'data-act="family"');
  V.tab = 'now'; has('the Now tab', UI.person(A), 'data-act="tab" data-arg="mind"');
  // News: each part and each range.
  ['ledger', 'yours', 'past'].forEach((sg) => ['day', 'week', 'year', 'all'].forEach((r) => draw('news ' + sg + ' ' + r, () => UI.paper(A), () => { V.nseg = sg; V.pr = r; })));
  draw('news yours, nobody followed', () => UI.paper(A), () => { V.nseg = 'yours'; V.pr = 'week'; T.follow = []; }); T.follow = fol1.slice(); V.nseg = null; V.pr = null;
  V.pr = 'all'; has('Past years', UI.paper(A), 'data-act="year"'); V.pr = null;
  // Sheets.
  draw('time sheet', () => UI.timeSheet(A)); draw('sort sheet', () => UI.sortSheet(A));
  // Today: the clock pill carries the clock line (app.js keeps #clock up to date).
  const td = UI.town(A); has('Today', td, '<span id="clock">' + A.clockLine(n0) + '</span>'); has('Today', td, 'class="peoplerow');
  // Town: the open cases number is the real one; Settings has every door it had before.
  const mo = UI.more(A), cr = mo.indexOf('Crime and courts');
  if (cr < 0 || mo.slice(cr, mo.indexOf('</button>', cr)).indexOf('>' + W.caseCount() + '</b>') < 0) { fails++; console.log('FAIL the Town tab does not show the open cases'); }
  has('the Town tab', mo, 'data-act="go" data-arg="towns"'); has('the Town tab', mo, 'data-act="go" data-arg="secrets"'); has('the Town tab', mo, 'Coming up');
  const se = UI.settings(A);
  ['data-act="go" data-arg="towns"', 'data-act="go" data-arg="health"', 'data-act="go" data-arg="news"', 'data-act="go" data-arg="notify"', 'data-act="reset"', 'id="tname"', 'data-act="syncset"', 'data-act="awakeset"', 'data-act="setaway"', 'data-act="textsize"', 'data-act="rogerset"', 'data-act="calmset"'].forEach((s) => has('Settings', se, s));
  // Map: your people in town show as faces.
  const snapM = ST.snapshot(n0), inTown = T.follow.filter((id) => snapM.where[id] && snapM.where[id].pl >= 0);
  V.mf = 'all'; V.mz = 1; const mp = UI.map(A);
  if (inTown.length && mp.indexOf('class="fpin" data-act="person" data-arg="' + inTown[0] + '"') < 0) { fails++; console.log('FAIL a followed person in town has no face on the map'); }
  // Search: a married woman is found by her birth name, and a name matches only at the start of a word.
  // (A birth name few people share, so she is among the first rows shown.)
  const wed = live.find((p) => p.sex === 'f' && p.bn && p.bn !== p.ln && ST.age(p, T.day) > 25 && T.P.filter((o) => (o.fn + ' ' + o.ln + ' ' + o.bn).indexOf(p.bn) >= 0).length <= 8);
  if (wed) { V.q = wed.bn; draw('search birth name', () => UI.searchResults(A)); if (UI.searchResults(A).indexOf('data-act="person" data-arg="' + wed.id + '"') < 0) { fails++; console.log('FAIL search for ' + wed.bn + ' does not find ' + ST.full(wed)); } }
  V.q = 'ward'; draw('search ward', () => UI.searchResults(A)); V.q = '';
  // Tips: shown to someone new, never for someone who has seen the app before.
  const tipsWas = S.tips; S.tips = {};
  [['town', 'today'], ['people', 'people'], ['paper', 'news'], ['more', 'town']].forEach((x) => { V.screen = x[0]; draw('tip ' + x[1], () => UI[x[0]](A)); has('the ' + x[1] + ' tip', UI[x[0]](A), 'data-tip="' + x[1] + '"'); });
  V.screen = null; S.tips = tipsWas;
  // Roger off: no frog anywhere on Today.
  S.roger = false; if (/data-frog=/.test(UI.town(A))) { fails++; console.log('FAIL Roger shows on Today with Roger off'); } draw('today, Roger off', () => UI.town(A)); S.roger = true;
  if (ST.pack() !== before1) { fails++; console.log('FAIL the stage 1B checks changed the town'); }
}
draw('guide list', () => UI.guide(A), () => { V.arg = null; });
ST.GUIDE.forEach((c, i) => draw('guide ' + c[0], () => UI.guide(A), () => { V.arg = i; }));
// Stage 1C: the whole app on the new names, Roger, and nothing on screen touching the town.
{
  const before1 = ST.pack(), W = ST.W, fs = require('fs');
  W.use(A); W.cache.clear(); V.screen = null;
  // (g, h) every screen again, with the town's dice made to throw: drawing must never roll them, and the town must not move.
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('drawing rolled ST.' + k); }; });
  const place = T.L.find((l) => l.biz && !l.biz.closed) || T.L[0], ev = T.E.filter((e) => e.m >= 2).slice(-1)[0] || T.E[T.E.length - 1];
  const SCREENS = [['town'], ['catch'], ['coming'], ['people'], ['person', adult.id, 'now'], ['person', adult.id, 'ties'], ['person', adult.id, 'mind'], ['person', kid.id, 'now'],
    ['map'], ['place', place.i], ['paper'], ['more'], ['settings'], ['event', ev.i], ['families'], ['records'], ['threads'], ['secrets'], ['time'], ['notify'], ['news'], ['guide']];
  SCREENS.forEach((x) => { if (!UI[x[0]]) return; draw('1C ' + x.join(' '), () => UI[x[0]](A), () => { V.screen = x[0]; V.arg = x[1] == null ? null : x[1]; V.tab = x[2] || null; }); });
  draw('1C time sheet', () => UI.timeSheet(A)); draw('1C sort sheet', () => UI.sortSheet(A));
  // S0.6: the laws never roll the dice either, and the health check draws them.
  try { const L = ST.lawCheck(T, { sim: 99 }); V.hc = { key: T.seed + ':' + T.start + ':' + T.day, busy: false, rows: [[true, 'The laws of the town', 'x']], laws: L }; V.lawg = 'b'; draw('1C health with the laws', () => UI.health(A)); } catch (e) { fails++; console.log('FAIL the laws with the dice made to throw: ' + e.message); }
  V.hc = null; V.lawg = null;
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) { fails++; console.log('FAIL drawing rolled the town dice: ' + rolled.slice(0, 5).join(', ')); }
  if (ST.pack() !== before1) { fails++; console.log('FAIL drawing the screens changed the town'); }
  V.screen = null; V.arg = null; V.tab = null;
  // (k) no old place names: not on any screen drawn above, not in the guide, not in a toast.
  const OLD = /[Tt]own screen|\bMore,|(?<!Wagon )\b[Ww]heel\b|[Tt]he frog|Catch up button/;
  SEEN.forEach((x) => { if (OLD.test(x[1])) { fails++; console.log('FAIL ' + x[0] + ' still says: ' + x[1].match(new RegExp('.{0,40}(' + OLD.source + ').{0,30}', 'i'))[0].trim()); } });
  ST.GUIDE.forEach((c) => { const t = JSON.stringify([c[0]].concat(c.slice(1).map((it) => it[0] === 'g' ? it[1] : it))); if (OLD.test(t)) { fails++; console.log('FAIL the guide chapter ' + c[0] + ' still says ' + t.match(OLD)[0]); } });
  const appSrc = fs.readFileSync(__dirname + '/../src/app.js', 'utf8');
  (appSrc.match(/toast\((['`])(?:(?!\1).)*\1/g) || []).forEach((m) => { if (OLD.test(m)) { fails++; console.log('FAIL a toast still says: ' + m); } });
  // (n) the What's new card shows at most once on Today.
  const newsWas = S.news; S.news = null; const nc = (UI.town(A).match(/New in this build/g) || []).length; S.news = newsWas;
  if (ST.NEWS && nc !== 1) { fails++; console.log('FAIL the What\'s new card shows ' + nc + ' times on Today'); }
  // (o) every "?" opens a real chapter, and the new pages have one.
  ['town', 'weather', 'coming', 'catch', 'people', 'person', 'event', 'talk', 'rumor', 'diary', 'map', 'place', 'hh', 'history', 'biz', 'case', 'group', 'groups', 'legends', 'sayings', 'animals', 'milford', 'paper', 'year', 'search',
    'families', 'family', 'records', 'recap', 'secrets', 'threads', 'more', 'time', 'lapse', 'whatif', 'notify', 'settings', 'notes', 'deck', 'hello', 'badblood', 'skipping'].forEach((k) => {
    V.screen = k; V.arg = null; if (UI.helpFor(A) == null) { fails++; console.log('FAIL the ? on ' + k + ' has no chapter'); } });
  V.screen = 'person'; V.tab = 'ties'; if (UI.helpFor(A) == null) { fails++; console.log('FAIL the ? on Between two people has no chapter'); }
  T.L.forEach((l) => { V.screen = 'place'; V.arg = l.i; if (UI.helpFor(A) == null) { fails++; console.log('FAIL the ? on ' + l.n + ' has no chapter'); } });
  V.screen = null; V.arg = null; V.tab = null;
  if (ST.pack() !== before1) { fails++; console.log('FAIL the stage 1C checks changed the town'); }
}
// Stage 2A: arriving (start, name, the past being written, the hello) and Meet the town. None of it may change the town.
{
  const before2 = ST.pack(), W = ST.W, n0 = now(), has = (name, html, x) => { if (String(html).indexOf(x) < 0) { fails++; console.log('FAIL ' + name + ' is missing ' + x); } };
  W.use(A); W.cache.clear(); V.screen = null;
  ['start', 'name'].forEach((st) => draw('welcome ' + st, () => UI.welcome(A), () => { V.wstep = st; }));
  V.wstep = 'name'; has('the name step', UI.welcome(A), 'id="tname"'); has('the name step', UI.welcome(A), 'data-act="found"'); V.wstep = null;
  has('the start step', UI.welcome(A), 'data-act="startnew"'); has('the start step', UI.welcome(A), 'data-act="fileopen"');
  V.brokenSave = true; has('the start step with a broken save', UI.welcome(A), 'couldn’t be opened'); V.brokenSave = false;
  [{ feye: 'Founding Test', fyear: 1966, fpct: 0 }, { feye: 'Catching up with ' + T.name, fyear: 2027, fpct: 40 }, { feye: 'Skipping ahead a week', fyear: 2027, fpct: 70 }].forEach((f) => draw('writing ' + f.feye, () => UI.founding(Object.assign({}, A, { V: Object.assign({}, V, f) }))));
  has('the writing screen', UI.founding(A), 'id="fyear"'); has('the writing screen', UI.founding(A), 'id="fbar"'); has('the writing screen', UI.founding(A), 'id="fline"');
  draw('hello', () => UI.hello(A)); has('the hello', UI.hello(A), 'people live here'); has('the hello', UI.hello(A), 'data-act="meet" data-arg="top"');
  // The skyline grows with the town: more homes, more roofs; every window lit at the end.
  { const wins = (h) => (h.match(/class="win"/g) || []).length, houses = (h) => (h.match(/class="house"/g) || []).length;
    const a = UI.skyline(T, { id: 'a', empty: true }), b = UI.skyline(T, { id: 'b' }), c = UI.skyline(T, { id: 'c', all: true });
    if (!(houses(a) < houses(b)) || !(wins(b) <= wins(c)) || /<g class="house"[^>]*>(?:(?!<\/g>).)*class="win off"/.test(c) || (!T.flags.millClosed && /class="win off"/.test(c))) { fails++; console.log('FAIL the skyline does not grow: ' + houses(a) + ' / ' + houses(b) + ' houses, ' + wins(b) + ' / ' + wins(c) + ' windows'); }
    if (UI.skyline(T, { id: 'b' }) !== b) { fails++; console.log('FAIL the skyline is not the same twice'); }
    [1, 2, 3, 4, 5].forEach((y) => draw('skyline ' + y, () => UI.skyline(T, { id: 'y' + y, houses: y * 6, lit: y / 5 }))); }
  draw('night sky', () => UI.sky() + '<p>sky</p>');
  // The deck covers every living person exactly once; the twelve who matter are twelve different living people, the mayor first.
  const ord = W.deckOrder(n0), ids = ord.cards.map((c) => c.id);
  if (ids.length !== T.live.length || ids.some((id, i) => ids.indexOf(id) !== i) || T.live.some((id) => ids.indexOf(id) < 0)) { fails++; console.log('FAIL the deck has ' + ids.length + ' cards for ' + T.live.length + ' people, or someone twice'); }
  if (ord.starts.some((s, i) => ord.cards[s.at].home !== i || s.ids.some((id, j) => ord.cards[s.at + j].id !== id))) { fails++; console.log('FAIL the deck\'s homes and cards do not line up'); }
  const wm = W.whoMatters(n0, 12);
  if (wm.length !== 12 || wm.some((id, i) => wm.indexOf(id) !== i || !ST.here(P(id)) || T.live.indexOf(id) < 0)) { fails++; console.log('FAIL the twelve who matter: ' + wm.length + ' people'); }
  if (T.council.mayor >= 0 && wm[0] !== T.council.mayor) { fails++; console.log('FAIL the mayor is not first of the twelve'); }
  wm.forEach((id) => { const t = W.whyMatters(P(id), n0); if (!t || BAD.test(t)) { fails++; console.log('FAIL why ' + ST.full(P(id)) + ' matters: ' + t); } });
  // Every card, for every living person: no broken words, a face, and no secret words until it is unlocked.
  const sl = W.secretList(n0), quotes = W.deckQuotes(ord.cards);
  let opened = 0;
  ord.cards.forEach((c, k) => {
    const html = UI.deckCard(A, c.id, { k: k, quote: quotes[c.id] || '' }), text = html.replace(/<[^>]*>/g, ' ');
    drawn++; SEEN.push(['card ' + c.id, text]);
    if (BAD.test(text)) { fails++; console.log('FAIL the card for ' + ST.full(P(c.id)) + ' shows: ' + text.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0].trim()); }
    if (html.indexOf('data-face="' + c.id + '"') < 0 || html.indexOf('<svg') < 0) { fails++; console.log('FAIL the card for ' + ST.full(P(c.id)) + ' has no face'); }
    const mine = sl.filter((x) => x.id === c.id);
    mine.forEach((x) => { if (html.indexOf(LOOK_esc(x.text)) >= 0) { fails++; console.log('FAIL the card for ' + ST.full(P(c.id)) + ' shows a secret before it is unlocked'); } });
    const fp = W.famParts(P(c.id)); if (!fp.text || BAD.test(fp.text)) { fails++; console.log('FAIL family line ' + fp.text); }
    const say = W.deckSay(P(c.id), k, k + 1, { cards: ord.cards, mode: 'all', cheered: 0 }); if (say && (!say.text || BAD.test(say.text) || !say.pose)) { fails++; console.log('FAIL Roger in the deck says: ' + JSON.stringify(say)); }
    if (mine.length && opened < 8) {
      opened++; const top = mine.sort((a, b) => b.w - a.w)[0]; V.open = {}; V.open[top.key] = 1;
      const open = UI.deckCard(A, c.id, { k: k }); if (open.indexOf(LOOK_esc(top.text)) < 0) { fails++; console.log('FAIL an unlocked secret does not show on ' + ST.full(P(c.id)) + '\'s card'); }
      V.open = {};
    }
  });
  if (!opened && sl.length) { fails++; console.log('FAIL no card had a secret to unlock'); }
  // The deck screen in both modes, at the start, the middle, a goal and the end; the Jump sheet; the end card.
  const keep = S.decks; S.decks = { test: { met: 60, at: 49, cheered: 25 } };
  [['all', 0], ['all', 24], ['all', 49], ['all', ord.cards.length - 1], ['top', 0], ['top', 11]].forEach((x) => draw('deck ' + x.join(' '), () => UI.deck(A), () => { V.screen = 'deck'; V.deck = { mode: x[0], idx: x[1] }; }));
  V.deck = { mode: 'all', idx: 3 }; const dk = UI.deck(A);
  ['data-act="deck" data-arg="next"', 'data-act="deck" data-arg="prev"', 'data-act="deck" data-arg="follow"', 'data-act="deck" data-arg="done"', 'data-act="jumpsheet"', 'Home <b class="num">', 'Person <b class="num">4</b> of ' + ord.cards.length, 'data-m="25"', 'data-frog="deck"'].forEach((x) => has('the deck', dk, x));
  if ((dk.match(/<article class="pcard/g) || []).length !== 3) { fails++; console.log('FAIL the deck keeps more or fewer than three cards'); }
  V.deck = { mode: 'all' }; if (UI.deckState(A).idx !== 49) { fails++; console.log('FAIL the deck does not open where it was left'); }
  V.deck = { mode: 'top', idx: 4 }; has('the short tour', UI.deck(A), 'Person <b class="num">5</b> of 12');
  ['all', 'top'].forEach((m) => { draw('deck end ' + m, () => UI.deck(A), () => { V.deck = { mode: m, end: true }; }); draw('jump sheet ' + m, () => UI.jumpSheet(A), () => { V.deck = { mode: m, idx: 7 }; }); });
  V.deck = { mode: 'all', idx: 7 }; const js = UI.jumpSheet(A);
  if ((js.match(/data-act="deckjump"/g) || []).length !== ord.starts.length) { fails++; console.log('FAIL the Jump sheet does not list every home'); }
  if (js.indexOf('Card <b class="num">') < 0 || js.indexOf('aria-label="Everyone met"') < 0) { fails++; console.log('FAIL the Jump sheet has no "Card n" or no tick'); }
  S.roger = false; draw('deck, Roger off', () => UI.deck(A)); if (/data-frog=/.test(UI.deck(A) + UI.welcome(A) + UI.hello(A))) { fails++; console.log('FAIL Roger shows in the deck with Roger off'); } S.roger = true;
  S.decks = keep; V.deck = null; V.open = null; V.screen = null;
  // Words for every resident: Roger's links and the lines of history are plain and whole.
  live.forEach((p) => { const l = W.linkLine(p, ids.slice(0, 12), n0); if (BAD.test(l)) { fails++; console.log('FAIL link line ' + l); } });
  T.E.filter((e) => e.d > T.day - 365 && e.m >= 2).forEach((e) => { const h = W.historyLine(e); if (BAD.test(h) || h.length > 78) { fails++; console.log('FAIL history line ' + h); } });
  // The dice may not be rolled by any of it.
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  W.cache.clear(); V.deck = { mode: 'all', idx: 5 };
  try { UI.deck(A); UI.hello(A); UI.welcome(A); UI.jumpSheet(A); V.deck = { mode: 'top', idx: 2 }; UI.deck(A); } catch (e) { fails++; console.log('FAIL the deck rolled the dice: ' + e.message); }
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); V.deck = null;
  if (rolled.length) { fails++; console.log('FAIL the deck rolled the town dice'); }
  if (ST.pack() !== before2) { fails++; console.log('FAIL the stage 2A screens changed the town'); }
  // Stage 2B: Meet the town on Today and People (E4). A town from before the deck: the quiet row, never Roger asking,
  // even after the row has been used once. A town founded here (ask), barely started: Roger asks; no row on Today, but
  // People keeps its row. Past 25 met, or put aside: the row on Today, "still to meet". Jumps don't count as meeting.
  { const keepD = S.decks, meetCase = (d, nag, row, name) => {
      S.decks = d; W.cache.clear(); const tw = UI.town(A), pe = UI.people(A), rl = W.rogerLine(A, 0), m = W.meetState(A);
      if ((rl.act === 'meet') !== nag) { fails++; console.log('FAIL Roger ' + (nag ? 'does not ask' : 'asks') + ' to meet the town: ' + name); }
      if (/class="list boxed meetrow"/.test(tw) !== row) { fails++; console.log('FAIL the Meet the town row on Today ' + (row ? 'is missing' : 'shows') + ': ' + name); }
      if (/class="list boxed meetrow"/.test(pe) !== m.left > 0) { fails++; console.log('FAIL the Meet the town row on People ' + (m.left > 0 ? 'is missing' : 'shows') + ': ' + name); }
      if (row && d.test && d.test.met && !/still to meet/.test(tw)) { fails++; console.log('FAIL the Meet the town row does not say "still to meet": ' + name); }
      if (BAD.test(rl.text)) { fails++; console.log('FAIL Roger\'s Meet the town line: ' + rl.text); }
    };
    meetCase({}, false, true, 'an older town');
    meetCase({ test: { met: 2, at: 1 } }, false, true, 'an older town, after a look at the deck');
    meetCase({ test: { met: 0, at: 0, ask: 1 } }, true, false, 'a new town');
    meetCase({ test: { met: 3, at: 2, ask: 1 } }, true, false, 'a new town, three met');
    meetCase({ test: { met: 3, at: 2, ask: 1, done: 1 } }, false, true, 'put aside');
    meetCase({ test: { met: 30, at: 29, ask: 1 } }, false, true, 'thirty met');
    meetCase({ test: { met: 100000, at: 5 } }, false, false, 'everyone met');
    // A jump to a late home: only the card landed on is met, and the home jumped over gets no tick.
    { const sn = W.deckSee(W.deckSee([[0, 7]], 200), 201), pr = { seen: sn };
      if (W.deckMet(pr) !== 10 || !W.deckSeenAll(sn, 0, 7) || W.deckSeenAll(sn, 7, 9)) { fails++; console.log('FAIL cards seen after a jump: ' + JSON.stringify(sn)); }
      meetCase({ test: { met: 10, seen: sn, at: 201, ask: 1 } }, true, false, 'a new town, after a jump to the end'); }
    S.decks = keepD; W.cache.clear(); }
}
// Stage 3A: people with depth. Family lines, roles, moods, grudges, a whole life, homes with hooks, the day groups.
// None of it may change the town or roll its dice, and a mood may never come from a secret.
{
  const before3 = ST.pack(), W = ST.W, n0 = now(), bad = (what, t) => { fails++; console.log('FAIL ' + what + ': ' + String(t).slice(0, 160)); };
  W.use(A); W.cache.clear(); V.screen = null; V.more = null;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  // (A low stretch shows as the mood word Low, PLAN S2-B I7; what brought it on stays under Only you know.)
  const SECRETF = { afr: -1, preg: null, fav: -1 };
  let lives = 0, grudges = 0;
  T.P.forEach((p) => {
    try {
      const fl = W.famLine(p); if (!fl.text || BAD.test(fl.plain) || /\u0001|\u0002/.test(fl.plain) || fl.ids.length > 3 || fl.ids.some((id) => !P(id))) bad('family line of ' + ST.full(p), fl.plain);
      W.roles(p).forEach((r) => { if (!r || BAD.test(r)) bad('role of ' + ST.full(p), r); });
      if (ST.here(p)) {
        const m = W.mood(p); if (W.MOODS.indexOf(m.word) < 0 && !/^(New baby|Little one)$/.test(m.word)) bad('mood word of ' + ST.full(p), m.word);
        // The same word with every secret about them taken away: the mood does not read secrets.
        const keep = {}; Object.keys(SECRETF).forEach((k) => { keep[k] = p[k]; p[k] = SECRETF[k]; });
        const m2 = W.mood(p); Object.keys(SECRETF).forEach((k) => { p[k] = keep[k]; });
        if (m2.word !== m.word) bad('the mood of ' + ST.full(p) + ' comes from a secret', m.word + ' / ' + m2.word);
        W.grudges(p).forEach((g) => { grudges++; if (BAD.test(g.plain) || BAD.test(g.sober) || !/\(\d{4}\)\.$/.test(g.plain) || !P(g.id) || !T.ei[g.ev]) bad('grudge of ' + ST.full(p), g.plain); });
      }
      const L = W.life(p, n0);
      if (ST.lifeOf(p, n0).length && !L.items.length) bad('no life story for', ST.full(p));
      if (L.items.length > 12 && !L.items.every((it) => n0.day - it.e.d < 30)) bad('the short life of ' + ST.full(p) + ' has', L.items.length);
      L.items.slice(0, 6).forEach((it) => {
        const t = W.selfText(p, it.e), plain = W.plainNames(t); lives++;
        if (/\u0003/.test(t) || BAD.test(plain)) bad('life line of ' + ST.full(p), plain);
        // Only the person becomes She/He or a first name: everyone else keeps the name they had that day.
        const others = []; ST.text(it.e, { p: (id, label) => { const s = label || (P(id) ? ST.full(P(id)) : 'someone'); if (id !== p.id) others.push(s); return s; }, f: (id) => { const s = P(id) ? P(id).fn : 'someone'; if (id !== p.id) others.push(s); return s; } });
        others.forEach((o) => { if (plain.indexOf(o) < 0) bad('the life of ' + ST.full(p) + ' lost the name ' + o, plain); });
        if (it.e.w.indexOf(p.id) >= 0 && others.reduce((t, o) => t.split(o).join('#'), plain).indexOf(ST.full(p)) >= 0) bad('the life of ' + ST.full(p) + ' still says the full name', plain);
      });
    } catch (e) { bad('3A words threw for ' + ST.full(p), e.message + ' ' + (e.stack || '').split('\n')[1]); }
  });
  if (!grudges) bad('no grudges to word in the test town', 0);
  if (!lives) bad('no life lines in the test town', 0);
  T.H.filter((h) => !h.gone).forEach((h) => { const k = W.hhHook(h); if (BAD.test(k.hook) || isNaN(k.score)) bad('home hook', k.hook); });
  // The day groups cover everyone once; each one can be the People filter.
  const groups = {}; T.live.forEach((id) => { const g = W.dayGroup(P(id)); groups[g] = (groups[g] || 0) + 1; if (!W.DAYGROUPS.some((x) => x[0] === g)) bad('day group', g); });
  if (Object.keys(groups).reduce((s, k) => s + groups[k], 0) !== T.live.length) bad('day groups do not add up', JSON.stringify(groups));
  W.DAYGROUPS.forEach((g) => draw('people g:' + g[0], () => UI.people(A), () => { V.pseg = 'people'; V.pf = 'g:' + g[0]; V.ps = 'name'; }));
  { V.pf = 'g:mill'; const ph = UI.people(A), n = (ph.match(/data-act="person"/g) || []).length; if (n !== Math.min(60, groups.mill || 0)) bad('the mill filter shows ' + n + ' people for', groups.mill); }
  V.pf = 'all';
  ['hot', 'az'].forEach((s) => draw('families ' + s, () => UI.people(A), () => { V.pseg = 'families'; V.hsort = s; }));
  V.hsort = 'hot'; if (UI.people(A).indexOf('data-act="hsort"') < 0) bad('the Families sort chips are missing', '');
  V.pseg = 'people'; V.hsort = null;
  // Person pages: the family line in the header, the whole life, the late husband or wife, bad blood with names you can tap.
  const widow = live.find((p) => !p.d && W.spouses(p).late.length && p.sp < 0);
  if (widow) { V.arg = widow.id; V.tab = 'ties'; const ht = UI.person(A); if (!/Late (husband|wife)/.test(ht)) bad('a late husband or wife is missing from the People tab of', ST.full(widow) + (process.env.DBG ? ' ' + JSON.stringify(W.spouses(widow)) + ' ' + ht.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 3000) : '')); if (ht.indexOf('Widow') < 0) bad('the header does not say widow or widower for', ST.full(widow)); }
  else console.log('note: nobody widowed to test');
  const holder = live.find((p) => !p.d && W.grudges(p).length);
  if (holder) { const g = W.grudges(holder)[0]; V.arg = holder.id; V.tab = 'ties'; const ht = UI.person(A); if (ht.indexOf('Bad blood') < 0 || ht.indexOf('class="nm" data-act="person" data-arg="' + g.id + '"') < 0) bad('the Bad blood part does not link the person in the grudge for', ST.full(holder)); }
  live.filter((p) => ST.lifeOf(p, n0).length > 12).slice(0, 4).forEach((p) => {
    draw('story ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'life'; V.more = null; });
    if (UI.person(A).indexOf('Show all') < 0) bad('no Show all on a long life', ST.full(p));
    draw('story all ' + ST.full(p), () => UI.person(A), () => { V.more = 80; });
    V.more = null;
  });
  live.filter((p) => p.sp >= 0 || p.kids.length).slice(0, 10).forEach((p) => { V.arg = p.id; V.tab = 'now'; const ht = UI.person(A); if (ht.indexOf('class="famline') < 0) bad('no family line under the name of', ST.full(p)); });
  [adult, kid, dead, gone].filter(Boolean).forEach((p) => ['now', 'life', 'ties'].forEach((t) => draw('3A person ' + ST.full(p) + ' ' + t, () => UI.person(A), () => { V.arg = p.id; V.tab = t; })));
  // The deck card says the same family line.
  { const p = live.find((x) => x.sp >= 0 && x.kids.length) || adult; const c = UI.deckCard(A, p.id, { k: 0 }); if (c.indexOf(LOOK_esc(W.famLine(p).plain)) < 0) bad('the deck card does not show the family line of', ST.full(p)); }
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the stage 3A words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before3) bad('the stage 3A words changed the town', '');
  V.arg = null; V.tab = null; V.pf = 'all'; V.more = null;
}
// Stage 3B: stories and news. Short headlines, an obituary lead, the lead never says its headline twice, births merged,
// what came of a story, the people it touches, and decade chapters. None of it may change the town or roll its dice.
{
  const before3 = ST.pack(), W = ST.W, n0 = now(), bad = (what, t) => { fails++; console.log('FAIL ' + what + ': ' + String(t).slice(0, 160)); };
  W.use(A); W.cache.clear(); V.screen = null; V.more = null;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const MARK = /\u0001|\u0002/;
  const recent = T.E.filter((e) => e.d > T.day - 365 && ST.visible(e, n0));
  const kinds = T.E.filter((e) => /^(death|birth|wedding|election|charged|verdict|cold)$/.test(e.k));
  let leads = 0;
  recent.concat(kinds).forEach((e) => {
    try {
      const h = W.headline(e); if (!h || BAD.test(h) || MARK.test(h) || /(?<![JS]r)\.$/.test(h)) bad('headline of ' + e.k + ' ' + e.i, h);
      const ld = W.plainNames(W.leadText(e, UI.LINK)); if (BAD.test(ld)) bad('lead of ' + e.k + ' ' + e.i, ld);
      // E53: the lead starts after the headline, never with it.
      if (ld && ld.indexOf(h) === 0 && e.k !== 'death') bad('the lead says its headline again for ' + e.k, ld);
      if (ld) leads++;
    } catch (x) { bad('3B headline threw for ' + e.k + ' ' + e.i, x.message + ' ' + (x.stack || '').split('\n')[1]); }
  });
  if (!leads) bad('no leads in the test town', 0);
  { const d = kinds.find((e) => e.k === 'death' && P(e.w[0]) && P(e.w[0]).dEv === e.i); if (d && !new RegExp('^' + ST.full(P(d.w[0])).split(' ')[0] + ' .*, ' + (d.x.a || '\\d+ (day|week|month)s? old') + '$').test(W.headline(d))) bad('a death headline is not "Name, age"', W.headline(d)); }
  { const w = kinds.find((e) => e.k === 'wedding' && P(e.w[0]) && P(e.w[1])); if (w && W.headline(w).indexOf(' weds ') < 0) bad('a wedding headline', W.headline(w)); }
  T.P.filter((p) => p.d && p.dEv).forEach((p) => { const o = W.obitLead(p); if (!o || BAD.test(o) || W.sentences(o).length > 2 || o.indexOf(p.fn) !== 0) bad('obituary lead of ' + ST.full(p), o); });
  if (W.sentences('Frank Ritter Jr. died at 80. He was born here.').length !== 2) bad('a Jr. ends a sentence', W.sentences('Frank Ritter Jr. died at 80. He was born here.'));
  // Births merged into one item.
  { const bs = T.E.filter((e) => e.k === 'birth' && P(e.w[0])).slice(-3), m = W.mergeBirths(bs.concat(recent.filter((e) => bs.indexOf(e) < 0 && e.k !== 'birth').slice(-5)));
    if (bs.length === 3 && (m.filter((x) => x.births).length !== 1 || m.length !== 6 || !/^Three babies in /.test(W.birthsHead(bs)))) bad('births are not merged', W.birthsHead(bs) + ' ' + m.length);
    if (bs.length === 3 && W.plainNames(W.birthsNames(bs)).split(/, | and /).length !== 3) bad('the merged births do not name each baby', W.plainNames(W.birthsNames(bs))); }
  // A week of news with two or more births shows them once, merged.
  { let found = false;
    const bd = T.E.filter((e) => e.k === 'birth').map((e) => e.d);
    for (let back = 0; back < 365 * 40 && !found; back++) { if (!bd.some((d) => d <= T.day - back && d >= T.day - back - 6)) continue; const evs = ST.news(T.day - back - 6, T.day - back, { day: T.day - back, hour: n0.hour, min: n0.min }, 1); const li = ST.W.pickLead(evs), b = evs.filter((e, i) => i !== li && e.k === 'birth'); if (b.length < 2) continue; found = true;
      const T0 = T.day; T.day = T0 - back; const n1 = now(); const keepNow = A.now; A.now = () => n1; V.pr = 'week'; V.nseg = 'ledger'; W.cache.clear(); const ph = UI.paper(A); A.now = keepNow; T.day = T0; W.cache.clear();
      if ((ph.match(/ babies in /g) || []).length !== 1) bad('a week with ' + b.length + ' births does not merge them in In brief', evs.map((e) => e.k + e.m + ':' + e.w.length).join(' ') + ' lead ' + li + ' ' + (ph.match(/<h2>[^<]*/) || [''])[0]); }
    if (!found) console.log('note: no week with two births to test'); }
  // The Ledger's lead: a short headline, and its body does not begin with it.
  ['day', 'week', 'year'].forEach((r) => { V.nseg = 'ledger'; V.pr = r; const ph = UI.paper(A), m = ph.match(/<h2>([^<]*)<\/h2><p class="lead-body dropcap">([^<]*)/); if (m && m[2].trim().indexOf(m[1]) === 0) bad('the lead repeats its headline', m[1]); });
  // What came of it, and who it touches.
  let touched = 0;
  T.E.filter((e) => e.m >= 2 && ST.visible(e, n0)).slice(-300).forEach((e) => {
    try {
      W.touched(e, n0).forEach((x) => { touched++; if (BAD.test(x.label) || /Affair|Crush/.test(x.label)) bad('who it touches, ' + e.k, x.label); });
      const af = W.after(e, n0); af.lines.forEach((l) => { if (BAD.test(W.plainNames(l))) bad('what came of ' + e.k, l); });
      if (af.fx.some((x) => x.c.indexOf(e.i) < 0)) bad('what came of it lists an event it did not lead to', e.k);
    } catch (x) { bad('3B story words threw for ' + e.k + ' ' + e.i, x.message + ' ' + (x.stack || '').split('\n')[1]); }
  });
  if (!touched) bad('nobody touched by any story', 0);
  { const e = T.E.filter((x) => x.m >= 3 && ST.chain(x).length >= 2 && ST.chain(x).some((c) => c.d < x.d) && ST.visible(x, n0)).pop(); if (e) { V.arg = e.i; const eh = UI.event(A); if (eh.indexOf('How it came to this') < 0 || eh.indexOf('What came of it') < 0 || !/ (later|The same day)/.test(eh)) bad('the story page has no steps with gaps', e.k); } }
  { const e = T.E.filter((x) => x.k === 'death' && P(x.w[0]) && P(x.w[0]).dEv === x.i && P(x.w[0]).wid0 != null && P(P(x.w[0]).wid0) && ST.here(P(P(x.w[0]).wid0)) && !P(P(x.w[0]).wid0).d).pop();
    if (e) { V.arg = e.i; const eh = UI.event(A); if (eh.indexOf('Who it touches') < 0 || !/(Husband|Wife)/.test(eh)) bad('a death page does not show the husband or wife', ST.full(P(e.w[0]))); } else console.log('note: no death with a living husband or wife to test'); }
  T.E.filter((e) => e.m >= 2).slice(-40).forEach((e) => draw('3B event ' + e.k + ' ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
  // Decade chapters: one per decade since the founding, each with its years; born counts add up.
  const ds = W.decades(), d0 = Math.floor(T.founded / 10) * 10, d1 = Math.floor(ST.year(T.day) / 10) * 10;
  if (ds.length !== (d1 - d0) / 10 + 1) bad('decades from ' + d0 + ' to ' + d1, ds.map((d) => d.d).join(','));
  if (ds.reduce((s, d) => s + d.bornN, 0) !== T.P.filter((p) => p.nat && p.b < T.day).length) bad('born-here counts do not add up', '');
  ds.forEach((d) => { if (d.born.length > 8 || d.born.some((id) => !P(id)) || d.mayors.some((id) => !P(id))) bad('decade ' + d.title, JSON.stringify(d.born)); });
  V.pr = 'all'; V.nseg = 'past'; draw('past years decades', () => UI.paper(A));
  { const ph = UI.paper(A); ds.forEach((d) => { if (ph.indexOf(d.title) < 0) bad('Past years is missing', d.title); }); if (ds[0].years.some((y) => ph.indexOf('data-act="year" data-arg="' + y + '"') < 0)) bad('a decade does not open its years', ds[0].title); }
  V.pr = null; V.nseg = null;
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the stage 3B words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before3) bad('the stage 3B words changed the town', '');
  V.arg = null; V.more = null;
}
// Stage 3C: town lists. Secrets in chips, folded and sealed (their words are not in the page until unsealed), Bad blood
// grouped by what started it, and the Town at a glance ring. None of it may change the town or roll its dice.
{
  const before3 = ST.pack(), W = ST.W, n0 = now(), bad = (what, t) => { fails++; console.log('FAIL ' + what + ': ' + String(t).slice(0, 160)); };
  W.use(A); W.cache.clear(); V.screen = null; V.more = null; V.open = {}; V.schip = null;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  // E21: every secret is in exactly one chip, the chips add up, and the favourite children fold into one row.
  const list = W.secretList(n0), g = W.secretGroups(n0);
  if (!list.length) bad('no secrets in the test town', 0);
  if (g.items.length !== list.length) bad('the grouped secrets lost some', g.items.length + ' of ' + list.length);
  const sum = W.SECRETCATS.filter((c) => c[0] !== 'all').reduce((t, c) => t + g.counts[c[0]], 0); if (sum !== g.counts.all) bad('secret chips do not add up', JSON.stringify(g.counts));
  for (let i = 1; i < g.items.length; i++) if (g.items[i].yours > g.items[i - 1].yours) { bad('your people\'s secrets are not first', g.items[i].key); break; }
  const keyOf = {}; list.forEach((s) => { if (keyOf[s.key]) bad('two secrets share the key', s.key); keyOf[s.key] = 1; if (!s.text || BAD.test(s.text)) bad('secret text', s.text); });
  const texts = list.map((s) => LOOK_esc(s.text));
  const chips = W.SECRETCATS.map((c) => c[0]).concat(['favs']);
  V.more = 2000;
  chips.forEach((c) => {
    draw('secrets ' + c, () => UI.secrets(A), () => { V.schip = c; V.open = {}; });
    const ht = UI.secrets(A), leak = texts.find((t) => ht.indexOf(t) >= 0);
    if (leak) bad('a sealed secret shows its words on the ' + c + ' chip', leak);
  });
  { V.schip = 'all'; const ht = UI.secrets(A); if (g.folded.length && (ht.indexOf(LOOK_esc(W.favLine(g.folded.length))) < 0 || ht.indexOf('data-act="schip" data-arg="favs"') < 0)) bad('the favourite children are not folded into one row', g.folded.length);
    g.folded.forEach((s) => { if (ht.indexOf('data-key="' + s.key + '"') >= 0) bad('a folded favourite child has its own card', s.key); });
    V.schip = 'favs'; const hf = UI.secrets(A); g.folded.forEach((s) => { if (hf.indexOf('data-key="' + s.key + '"') < 0) bad('the folded row does not open', s.key); }); }
  // E36: unsealing one shows that one, and only that one.
  list.slice(0, 40).forEach((s) => {
    V.schip = s.key[0] === 'f' && g.folded.some((x) => x.key === s.key) ? 'favs' : 'all'; V.open = {}; V.open[s.key] = 1;
    const ht = UI.secrets(A), t = LOOK_esc(s.text); if (ht.indexOf(t) < 0) bad('an unsealed secret does not show', s.key);
    const other = list.find((x) => x.key !== s.key && LOOK_esc(x.text) !== t && ht.indexOf(LOOK_esc(x.text)) >= 0); if (other) bad('unsealing ' + s.key + ' also showed', other.key);
  });
  V.open = {}; V.schip = null; V.more = null;
  // The Town tab's hero does not leak them either.
  { const ht = UI.more(A); const leak = texts.find((t) => ht.indexOf(t) >= 0); if (leak) bad('the Town tab shows a secret', leak); }
  // E29: Bad blood. Every live grudge is on one card; one cause and one target make one card; each has a year and a story.
  const fs = W.feuds(n0); let grudgeN = 0;
  T.live.forEach((id) => { const p = P(id); if (ST.here(p)) grudgeN += W.grudges(p).filter((x) => ST.here(P(x.id))).length; });
  const onCards = fs.filter((f) => f.target >= 0).reduce((t, f) => t + f.holders.length + (f.both ? 1 : 0), 0);
  if (onCards !== grudgeN) bad('Bad blood holds ' + onCards + ' grudges of', grudgeN);
  if (!fs.length) bad('no bad blood in the test town', 0);
  const fk = {}; fs.forEach((f) => { if (fk[f.key]) bad('two Bad blood cards for', f.key); fk[f.key] = 1;
    if (!f.plain || BAD.test(f.plain) || BAD.test(W.plainNames(f.why)) || !/^\d{4}$/.test(String(f.year)) || !T.ei[f.ev] || f.ids.some((id) => !P(id))) bad('Bad blood card', f.plain + ' / ' + f.year); });
  for (let i = 1; i < fs.length; i++) if (fs[i].yours > fs[i - 1].yours) { bad('your people\'s bad blood is not first', fs[i].key); break; }
  const many = fs.find((f) => f.target >= 0 && f.holders.length > 1); if (many && !/ people haven’t forgiven /.test(many.plain)) bad('a shared grudge is not one card', many.plain); else if (!many) console.log('note: no grudge shared by two people to test');
  V.more = 2000; draw('badblood', () => UI.badblood(A)); { const ht = UI.badblood(A); fs.forEach((f) => { if (ht.indexOf('data-act="event" data-arg="' + f.ev + '"') < 0) bad('a Bad blood card has no story', f.key); }); } V.more = null;
  draw('badblood first', () => UI.badblood(A));
  { V.screen = 'badblood'; const ht = UI.withHelp(A, UI.badblood(A)); if (ht.indexOf('data-act="ghelp"') < 0) bad('Bad blood has no "?"', ''); if (ST.GUIDE[UI.helpFor(A)][0] !== 'Secrets and bad blood') bad('the "?" on Bad blood opens', ST.GUIDE[UI.helpFor(A)][0]); V.screen = null; }
  { const ht = UI.more(A); if (ht.indexOf('data-act="go" data-arg="badblood"') < 0) bad('the Town tab has no Bad blood row', ''); }
  { const holder = live.find((p) => !p.d && W.grudges(p).length); if (holder) { V.arg = holder.id; V.tab = 'ties'; if (UI.person(A).indexOf('data-arg="badblood"') < 0) bad('the person Bad blood part does not lead to all the bad blood', ST.full(holder)); V.arg = null; V.tab = null; } }
  // E35: the ring adds up to everyone living here, and each group opens People with that group.
  const gl = W.glance(); if (gl.reduce((t, x) => t + x.n, 0) !== T.live.length) bad('Town at a glance does not add up', JSON.stringify(gl));
  { const ht = UI.more(A); if (ht.indexOf('Town at a glance') < 0 || ht.indexOf('<b class="num">' + T.live.length + '</b>') < 0) bad('the Town tab has no Town at a glance card', '');
    gl.forEach((x) => { if (x.n && (ht.match(new RegExp('data-act="glance" data-arg="' + x.k + '"', 'g')) || []).length !== 2) bad('the glance ring and legend do not both open', x.k); }); }
  draw('glance', () => UI.glance(A));
  // Stage 3 review: two people show on one Bad blood card at most; the mill's two numbers on the Town tab agree.
  { const seen = {}; fs.forEach((f) => { if (f.ids.length !== 2) return; const k = f.ids.slice().sort((a, b) => a - b).join(':'); if (seen[k]) bad('the same two are on two Bad blood cards', f.plain + ' / ' + seen[k]); seen[k] = f.plain; }); }
  { const mill = T.L[T.millId], g = gl.find((x) => x.k === 'mill'); if (mill && !T.flags.millClosed && g.n !== mill.biz.staff.length) bad('the mill in Town at a glance and the mill row disagree', g.n + ' / ' + mill.biz.staff.length); }
  // Babies are never "Lonely" in a story's Who it touches.
  T.E.filter((e) => e.k === 'birth' && T.day - e.d < 400).forEach((e) => { const x = W.touched(e, n0)[0]; if (x && /Lonely/.test(x.label)) bad('a baby is called', x.label); });
  // A chip whose secrets are gone falls back to All, never a blank page.
  { V.schip = 'nosuch'; const ht = UI.secrets(A); if (W.secretList(n0).length && ht.indexOf('data-act="unseal"') < 0 && ht.indexOf('data-key=') < 0) bad('an empty secret chip draws a blank page', ''); V.schip = null; }
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the stage 3C words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before3) bad('the stage 3C words changed the town', '');
  V.arg = null; V.more = null; V.open = {}; V.schip = null;
}
// Stage 4A: Catch up as cards (E43) with the news grouped and your people first (E12).
{
  const W = ST.W, n0 = now(), bad = (what, x) => { fails++; console.log('FAIL ' + what + ': ' + x); };
  const dice = {}, rolled = []; ['rnd', 'ri', 'pick', 'ch'].forEach((k) => { dice[k] = ST[k]; ST[k] = function () { rolled.push(k); return dice[k].apply(null, arguments); }; });
  const before4 = ST.pack();
  // Births merge into one item, with the babies' names; every story is in exactly one item.
  const yr = T.E.filter((e) => e.d > n0.day - 365 && ST.visible(e, n0) && e.m >= 1 && !ST.hushed(e));
  const fol = (T.follow || []).slice();
  const items = W.groupNews(yr, fol);
  const births = yr.filter((e) => e.k === 'birth' && !e.w.some((id) => fol.indexOf(id) >= 0));
  const bi = items.filter((x) => x.kind === 'births');
  if (births.length >= 2 && (bi.length !== 1 || bi[0].evs.length !== births.length || !/ babies$/.test(bi[0].head))) bad('the births are not one card', births.length + ' births, ' + bi.length + ' cards');
  if (births.length >= 2) { const names = W.plainNames(bi[0].names); births.forEach((e) => { if (names.indexOf(P(e.w[0]).fn) < 0) bad('a baby is missing from the births card', P(e.w[0]).fn); }); }
  else console.log('note: fewer than two births in the year to merge');
  const count = items.reduce((t, x) => t + x.evs.length, 0); if (count !== yr.length) bad('grouping lost or doubled stories', count + ' of ' + yr.length);
  const seenE = {}; items.forEach((x) => x.evs.forEach((e) => { if (seenE[e.i]) bad('a story is on two cards', e.i); seenE[e.i] = 1; }));
  for (let i = 1; i < items.length; i++) if (items[i].yours && !items[i - 1].yours) { bad('your people are not first in Catch up', items[i].key); break; }
  items.forEach((x) => { if (x.yours && !x.e.w.some((id) => fol.indexOf(id) >= 0)) bad('a card is marked yours but is not', x.key); if (x.kind !== 'one' && (!x.head || BAD.test(x.head) || BAD.test(W.plainNames(x.names || '')))) bad('a group card head', x.head); });
  const keys = {}; items.forEach((x) => { if (keys[x.key]) bad('two Catch up cards share a key', x.key); keys[x.key] = 1; });
  // The little things come four to a card at most, each card naming its days; sad love news never gets a blush.
  items.forEach((x) => { if (x.kind === 'small' && (x.evs.length > 4 || !x.days || x.head.indexOf(x.days) < 0)) bad('a card of little things', x.head + ' (' + x.evs.length + ')'); });
  T.E.filter((e) => ['divorce', 'breakup', 'separated'].indexOf(e.k) >= 0).slice(-5).forEach((e) => { const s = W.catchSay({ kind: 'one', e: e, evs: [e], pose: W.poseFor(e) }, 0); if (W.poseFor(e) === 'blush' || /love/i.test(s.text)) bad('Roger cheers at a ' + e.k, s.text); });
  items.slice(0, 40).forEach((x, k) => { const s = W.catchSay(x, k); if (!s.text || BAD.test(s.text) || !s.pose) bad('Roger has nothing to say over a card', x.key); });
  if (!/caught up/.test(W.catchSay(null).text)) bad('Roger does not say all caught up at the end', W.catchSay(null).text);
  // Cards and list, in every range, away or not, at the start, in the middle and on the finish line.
  [null, { from: { day: n0.day - 40, hour: 9 }, to: n0, hrs: 960 }].forEach((aw, i) => {
    V.away = aw;
    ['visit', 'day', 'week', 'month', 'year'].forEach((r) => {
      V.range = r; S.clist = false;
      const c = UI.catchItems(A), N = c.items.length;
      [0, 1, Math.floor(N / 2), N - 1, N].filter((k) => k >= 0 && k <= N).forEach((k) => draw('catch cards ' + r + ' ' + i + ' at ' + k, () => UI.catch(A), () => { V.ccard = k; }));
      V.ccard = 0; const h0 = UI.catch(A);
      if (h0.indexOf('class="cdeck') < 0) bad('Catch up does not open on cards', r);
      if ((h0.match(/class="pcard ccard/g) || []).length > 3) bad('Catch up keeps more than three cards in the page', r);
      if (h0.indexOf('data-act="ccard" data-arg="list"') < 0) bad('Catch up cards have no See as a list', r);
      if (N && h0.indexOf('data-k="0"') < 0) bad('the first card is not on top', r);
      V.ccard = N; const he = UI.catch(A); if (he.indexOf('All caught up') < 0 || he.indexOf('data-act="pr2" data-arg="week"') < 0) bad('the last card is not All caught up with all the news', r);
      if (c.all.length > c.items.length && he.indexOf('See the rest') < 0) bad('the finish line does not offer the rest', r);
      if (r === 'visit' && aw && h0.indexOf('Since you left (' + c.evs.length + ')') < 0) bad('Catch up does not say Since you left (n)', c.evs.length);
      S.clist = true; draw('catch list ' + r + ' ' + i, () => UI.catch(A));
      const hl = UI.catch(A); if (hl.indexOf('data-act="ccard" data-arg="cards"') < 0 || hl.indexOf('class="cdeck') >= 0) bad('the Catch up list has no way back to cards', r);
      S.clist = false; V.ccard = 0;
    });
  });
  V.away = null; V.range = null; V.ccard = null; S.clist = false;
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('Catch up rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before4) bad('Catch up changed the town', '');
}
// Stage 4B: skipping ahead a day or a week (E40). The running screen, and the end card for the biggest thing, for none
// and for a stop. The biggest thing can be seen by now and said out loud. None of it may change the town or roll the dice.
{
  const W = ST.W, n0 = now(), bad = (what, x) => { fails++; console.log('FAIL ' + what + ': ' + x); };
  const dice = {}, rolled = []; ['rnd', 'ri', 'pick', 'ch'].forEach((k) => { dice[k] = ST[k]; ST[k] = function () { rolled.push(k); return dice[k].apply(null, arguments); }; });
  const before5 = ST.pack(), from = T.E.find((e) => e.d >= n0.day - 7).i - 1, fol = (T.follow || []).slice();
  const big = W.skipBig(T, from, fol, n0);
  if (big && !(ST.visible(big, n0) && ST.printable(big) && !ST.hushed(big))) bad('the biggest thing of a skip is not one that can be told', big.k);
  const tb = ST.TIME.biggest(T, from, fol); if (tb && ST.visible(tb, n0) && !ST.hushed(tb) && big !== tb) bad('the end card does not name what ST.TIME.biggest picks', tb.k);
  if (!big) console.log('note: nothing to name for a week skipped');
  V.busy = true; V.skip = { days: 7, d0: n0.day - 3, h0: 9.5 }; V.skipDay = n0.day - 1; V.skipEnd = null; V.screen = 'skipping';
  draw('skipping a week', () => UI.skipping(A));
  let h = UI.withHelp(A, UI.skipping(A));
  ['id="sdial"', 'id="sdate"', 'id="sbar"', 'data-act="stopskip"', 'data-frog="skip"', 'data-pose="sleep"', 'Wake me when the week is over', 'data-act="ghelp"'].forEach((x) => { if (h.indexOf(x) < 0) bad('the skipping screen is missing', x); });
  V.skip.days = 1; if (UI.skipping(A).indexOf('Wake me tomorrow') < 0) bad('Roger does not sleep through a day', '');
  V.busy = false; V.skip.days = 7;
  // Nothing big but plenty small: Roger counts the little things rather than calling it quiet.
  const lit = W.skipSay({ e: null, days: 7, hrs: 168, n: 14 }).text; if (!/14 little things/.test(lit) || /quiet|Small towns/.test(lit)) bad('Roger calls a week of little things quiet', lit);
  [{ i: big ? big.i : null, days: 7, stopped: false, hrs: 168 }, { i: null, days: 7, stopped: false, hrs: 168, n: 9 }, { i: null, days: 1, stopped: false, hrs: 24 }, { i: big ? big.i : null, days: 7, stopped: true, hrs: 70 }].forEach((x, k) => {
    V.skipEnd = x; V.skip.days = x.days; V.away = k === 0 ? { from: { day: n0.day - 7, hour: 9 }, to: n0, hrs: 168 } : null;
    draw('skipped ' + k, () => UI.skipping(A)); h = UI.skipping(A);
    const say = W.skipSay({ e: x.i != null ? T.ei[x.i] : null, days: x.days, stopped: x.stopped, hrs: x.hrs, n: x.n });
    if (h.indexOf(LOOK_esc(say.text)) < 0) bad('the end card does not show Roger\'s line', say.text);
    if (!/^(A week gone\.|A day gone\.|Stopped after )/.test(say.text)) bad('Roger does not say how long it was', say.text);
    if (x.i != null && (h.indexOf('data-act="skipsee"') < 0 || say.pose === 'sleep')) bad('the end card cannot open what happened', k);
    if (x.i == null && (h.indexOf('data-act="skipsee"') >= 0 || h.indexOf('Back to Today') < 0)) bad('an empty end card', k);
    if (h.indexOf('data-act="stopskip"') >= 0 || h.indexOf('id="sbar"') >= 0) bad('the end card still runs', k);
    if (k === 0 && h.indexOf('data-act="wheel" data-arg="catch"') < 0) bad('the end card does not offer Catch up after time away', k);
  });
  V.skipEnd = null; V.skip = null; V.skipDay = null; V.screen = null; V.away = null; V.busy = false;
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the skipping screen rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before5) bad('the skipping screen changed the town', '');
}
// Realism S0-B: the real years, money in its year's dollars, headlines for every big kind, the Ledger's lead by weight,
// and honest talk, quotes and diaries. Display only: the dice may not roll. Talk can mark who has talked (as listening in
// does in the app), so this block runs last.
{
  const W = ST.W, n0 = now(), bad = (what, t) => { fails++; console.log('FAIL ' + what + ': ' + String(t).slice(0, 200)); };
  W.use(A); W.cache.clear(); V.screen = null; V.more = null;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const day = (y, m, d) => ST.dnum(y, m || 5, d || 1);
  // R46: 10,000 sim dollars in 1970 read $2,970; today they read ST.cash(10000, today); a dime in 1966 is never "$0".
  if (ST.cash(10000, day(1970)) !== '$2,970') bad('10,000 in 1970 is not $2,970', ST.cash(10000, day(1970)));
  if (ST.cash(0.4, day(1966)) !== '$0.10') bad('coffee in 1966 is not $0.10', ST.cash(0.4, day(1966)));
  if (ST.cents(0.4, day(1966)) !== 'a dime') bad('coffee in 1966 is not a dime', ST.cents(0.4, day(1966)));
  { const thief = live.find((p) => ST.age(p, T.day) > 20), shop = T.L.find((l) => l.biz && !l.biz.pub);
    const old = { i: -5, k: 'theft', w: [thief.id], d: day(1970), h: 12, m: 2, p: shop.i, x: { amt: 10000 }, c: [] }, nw = Object.assign({}, old, { d: T.day });
    if (ST.text(old).indexOf('$2,970') < 0) bad('a 1970 theft of 10,000 does not show $2,970', ST.text(old));
    if (ST.text(nw).indexOf(ST.cash(10000, T.day)) < 0) bad('a theft today does not show today’s dollars', ST.text(nw)); }
  // No money on any screen is left as a raw "$" + number outside ST.cash: grep the display files.
  ['view', 'view2', 'words', 'screens', 'screens2', 'ui-today', 'ui-people', 'ui-map', 'ui-news', 'ui-town', 'arrive'].forEach((f) => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../src/' + f + '.js'), 'utf8');
    if (/\$' \+ (ST\.)?num\(|'−\$'/.test(src)) bad('money not shown through ST.cash in', f);
  });
  // "in today's dollars": the town's money over the years, and the town hall's last year.
  { V.chart = 'bank'; const yc = UI.yearChart(A); V.chart = null;
    if ((T.bud.hist || []).length >= 2 && yc.indexOf('in today’s dollars') < 0) bad('the town bank chart does not say what it is in today’s dollars', yc.replace(/<[^>]*>/g, ' ').slice(-200));
    const hall = T.L.find((l) => l.k === 'hall'); V.arg = hall.i; const hp = WP(A);
    // Only when prices have moved more than a tenth since last year; otherwise the line would only add noise.
    const gap = ST.WY(ST.year(T.day)).px / ST.WY(ST.year(T.day) - 1).px > 1.1;
    if (Math.abs(T.bud.net) >= 100 && gap !== (hp.indexOf('in today’s dollars') >= 0)) bad('the town hall says last year in today’s dollars ' + (gap ? 'not ' : '') + 'when it should', '');
    // Where last year's money went adds up to what the bank gained or lost (PREP before S14: 271,100 in and 95,000 out beside "Gained 6,670").
    const m = hp.match(/Taxes brought in \$([\d,]+)\. \$([\d,]+) of it went on[^$]*\$([\d,]+) on the staff[^.]*\.(?: The other \$([\d,]+)| Another \$([\d,]+))?/), n = (x) => (x ? +x.replace(/,/g, '') : 0), ld = ST.dnum(ST.year(T.day) - 1, 11, 31);
    const net = m ? n(m[1]) - n(m[2]) - n(m[3]) - n(m[4]) + n(m[5]) : 0, said = n(ST.cash(Math.abs(T.bud.net), ld)) * (T.bud.net < 0 ? -1 : 1);
    if (!m) { if (ST.dbYear(hall, ST.year(T.day) - 1)) bad('the town hall does not say where last year’s money went', hp.replace(/<[^>]*>/g, ' ').slice(0, 300)); } else if (Math.abs(net - said) > 700) bad('last year’s money at the town hall does not add up', m[0] + ' = ' + net + ', not ' + said);
    V.arg = null; }
  // R67: the table is pure and reads like the real years.
  { const w = ST.WY(1981); if (w.econ !== -1 || w.draft !== 0 || ST.WY(1969).lot !== 1 || ST.WY(1970).px !== 0.297 || ST.WY(1966).shame.divorce !== 2 || ST.WY(2020).plague == null || ST.WY(1969).days.length !== 1 || ST.WY(2040).px <= ST.WY(2026).px) bad('the table of real years is wrong', JSON.stringify(w).slice(0, 120));
    if (ST.WY(1981) !== w) bad('the table of real years is not kept per year', ''); }
  // I41: every big kind (m 3 and up) in the test town has a headline that is not its first sentence.
  { const seen = {}; let n = 0;
    T.E.forEach((e) => { if (e.m < 3 || seen[e.k] || !ST.printable(e)) return; seen[e.k] = 1; n++;
      const h = W.headline(e), first = (W.sentences(ST.text(e))[0] || '').trim().replace(/\.$/, '');
      if (!h || h === first) bad('the headline of ' + e.k + ' is just its first sentence', h);
      if (BAD.test(h) || /(?<![JS]r)\.$/.test(h)) bad('headline of ' + e.k, h); });
    if (n < 20) bad('too few big kinds in the test town to judge headlines', n); }
  // I41: the lead is the bigger story, not simply the first in the list.
  { const small = T.E.find((e) => e.m === 2 && e.w.length === 1), big = T.E.find((e) => e.m >= 4);
    if (small && big && W.pickLead([small, big]) !== 1) bad('the lead is not the bigger story', small.k + ' over ' + big.k);
    if (!small || !big) bad('no stories to choose a lead from', ''); }
  // I38: price talk only in a year prices went up by more than 4%.
  { if (!ST.pricesUp(1979) || ST.pricesUp(1998) || ST.pricesUp(2027)) bad('prices go up in the wrong years', [ST.pricesUp(1979), ST.pricesUp(1998), ST.pricesUp(2027)].join());
    // (A test town whose grocer has closed for good: then talk at the diner is heard as if it were the store, put back after.)
    const shop = T.L.some((l) => l.k === 'grocery' && l.biz && !l.biz.closed) ? 'grocery' : 'diner';
    const talks = (up) => { const keep = ST.pricesUp; if (up) ST.pricesUp = () => true; let hits = 0, n = 0;
      for (let k = 0; k < (up ? 360 : 90) && !(up && hits); k++) { /* (looked for until it is heard once: it is one line of many) */ const d = T.day - k, nw = { day: d, hour: 10, min: 0 }, sn = ST.snapshot(nw), at = {};
        T.live.forEach((id) => { const w = sn.where[id]; if (w && w.pl >= 0 && T.L[w.pl].k === shop && ST.age(P(id), d) >= 16) (at[w.pl] = at[w.pl] || []).push(id); });
        Object.keys(at).forEach((pl) => { const ids = at[pl]; for (let i = 0; i + 1 < ids.length && i < 8; i++) { n++; const l0 = T.L[pl]; l0.k = 'grocery'; let c; try { c = ST.talk(P(ids[i]), P(ids[i + 1]), nw, 0); } finally { l0.k = shop; } if (c.lines.some((l) => /^Prices are up again/.test(l.t))) hits++; } }); }
      ST.pricesUp = keep; return [hits, n]; };
    const off = talks(false), on = talks(true);
    if (off[0]) bad('people grumble about prices in a year they barely rose', off.join(' of '));
    if (!on[0]) bad('nobody grumbles about prices even in a year they rose (' + on[1] + ' talks at the grocery)', on.join(' of ')); }
  // I24: over sampled pairs given news to talk about (S12-A: a talk on record about an event), nobody tells their own
  // news as gossip in the third person.
  { let news = 0; const big = T.E.filter((e) => e.m >= 3 && e.w.length && !ST.isSecret(e) && e.d > T.day - 1500 && e.d < T.day && !ST.teenPreg(e)).slice(-80);
    big.forEach((e, k) => { const own = P(e.w[0]), pairs = [[own, P(T.live[(k * 7) % T.live.length])], [P(T.live[(k * 11) % T.live.length]), P(T.live[(k * 13 + 1) % T.live.length])]];
      pairs.forEach(([a, b]) => { if (!a || !b || a === b || a.d || ST.age(a, T.day) < 14 || ST.age(b, T.day) < 14) return; const c = ST.Z.talk(T, [T.day - 1, 12, -1, a.id, b.id, 'event', -1, 0, e.i]), said = ST.text(e);
        if (c.topic === 'The news') { news++; c.lines.forEach((l) => { if (l.w >= 0 && e.w.indexOf(l.w) >= 0 && l.t.indexOf(said) >= 0) bad('someone tells their own news as gossip', ST.full(P(l.w)) + ': ' + l.t); }); } }); });
    if (news < 20) bad('no news told in 160 talks about the news', news); }
  // I25: the mill truck only while there is a mill; "Forty years" only after 35 or more at work; a place set only for
  // someone who lived under the same roof.
  { const T0 = T.day, kids = live.filter((p) => ST.age(p, T0) >= 5 && ST.age(p, T0) < 13), olds = live.filter((p) => p.st === 'retired' && !p.ill);
    const mc = T.flags.millClosed; let truck = 0, years = 0;
    for (let k = 0; k < 12; k++) { T.day = T0 + k * 8;
      T.flags.millClosed = 1; kids.forEach((p) => { if (/mill truck/.test(ST.quote(p))) bad('a child dreams of the mill truck with the mill closed', ST.full(p)); });
      T.flags.millClosed = mc; kids.forEach((p) => { if (/mill truck/.test(ST.quote(p))) truck++; });
      T.flags.millClosed = 0; // with the mill shut, every grown-up talks about the mill instead
      olds.forEach((p) => { const q = ST.quote(p), y = ST.workYears(p); if (/Forty years/.test(q)) { years++; if (y < 35) bad('"Forty years" from someone who worked ' + y, ST.full(p)); } const m = q.match(/^(\d+) years of getting up/); if (m) { years++; if (+m[1] !== y) bad('the years at work are wrong for ' + ST.full(p), q + ' / ' + y); } });
      live.forEach((p) => { if (p.grief > 60) { const q = ST.quote(p), m = q.match(/set a place for (\w+)/); if (m) { const e = T.ei[p.why.grief], d = e ? P(e.w[0]) : null; if (!d || !(d.hh0 === p.hh || d.hh === p.hh || d.id === p.wid || d.id === p.sp)) bad('a place set for someone who never lived there', ST.full(p) + ': ' + q); } } }); }
    T.day = T0; T.flags.millClosed = mc;
    if (!mc && !truck) console.log('note: no child said the mill-truck line in 12 tries');
    if (!years) bad('no retired person talks about the years at work', olds.length); }
  // Elders remember what things cost: the year they turned twenty, and the right two prices (D34).
  { let n = 0; const oldies = live.filter((p) => ST.age(p, T.day) > 70);
    // (120 tries: an old memory shared with the listener comes first, and the coffee line is one roll in five after it)
    for (let k = 0; k < 120 && !n; k++) for (let i = 0; i < oldies.length && !n; i++) { const c = ST.talk(oldies[i], live[(i * 7 + k * 3) % live.length], { day: T.day - (k % 30), hour: 15, min: 0 }, 0); c.lines.forEach((l) => { const who = l.w === undefined ? null : l.w, m = String(l.t).match(/^(\S+|\S+ \S+) for (a [a-z ]+)\. I paid (\S+|\S+ cents?)(?: for .*)? in (\d{4})/); if (!m) return; void who; n++; const it = ST.D.PRICES.find((x) => x[0] === m[2]), y = +m[4]; if (![oldies[i], live[(i * 7 + k * 3) % live.length]].some((p) => ST.year(p.b) + 20 === y)) bad('a price from the wrong year', l.t); if (!it || m[1].toLowerCase() !== ST.priceSay(it[1], T.day - (k % 30)).toLowerCase() || m[3] !== ST.priceSay(it[1], ST.dnum(y, 5, 1))) bad('a price is wrong', l.t); }); }
    if (oldies.length && !n) bad('no old-timer remembers what things cost', oldies.length); }
  // I26: a parent's diary on the day a rumor about their own child is on their mind does not believe it.
  { let r = (T.R || []).find((x) => !x.dead && !x.old && x.v && x.v[0] && x.v[0].w.length && P(x.v[0].w[0]) && P(x.v[0].w[0]).pa.some((id) => id >= 0 && P(id) && ST.here(P(id))));
    // (No such story going round in this town today: for this check only, a story's subject is given a parent in town,
    // put back below.)
    let lent = null;
    if (!r) {
      const r2 = (T.R || []).find((x) => !x.dead && !x.old && x.v && x.v[0] && x.v[0].w.length && P(x.v[0].w[0]) && ST.here(P(x.v[0].w[0])));
      const kid = r2 && P(r2.v[0].w[0]), par = kid && (live.find((q) => q !== kid && ST.age(q, T.day) >= ST.age(kid, T.day) + 20 && q.sp !== kid.id) || live.find((q) => q !== kid && ST.here(q) && ST.age(q, T.day) >= 18 && q.sp !== kid.id && kid.kids.indexOf(q.id) < 0));
      if (par) { lent = { kid: kid, pa: kid.pa.slice(), par: par, kids: par.kids.slice() }; kid.pa = [par.id, kid.pa[1]]; par.kids = par.kids.concat([kid.id]); r = r2; }
    }
    if (!r && !(T.R || []).some((x) => !x.dead)) console.log('note: no story going round today to test a parent’s diary with');
    else if (!r) bad('no rumor about anyone with a parent in town', (T.R || []).length);
    else {
      const kid0 = P(r.v[0].w[0]), par = P(kid0.pa.find((id) => id >= 0 && P(id) && ST.here(P(id)))), had = r.kn[par.id], hadKn = (par.kn || []).slice();
      if (r.kn[par.id] == null) { r.kn[par.id] = 0; par.kn = (par.kn || []).concat([r.i]); }
      const txt = ST.rumorText(r, r.kn[par.id]).replace(/^The /, 'the ');
      let found = 0;
      for (let d = T.day; d > T.day - 400 && !found; d--) { const ds = ST.diary(par, d, { day: d, hour: 23, min: 0 }); const l = ds.find((x) => x.t.indexOf(txt) >= 0); /* (S10-A: the same words about another household of the same name are another story) */ if (l && ST.knows(par).some((x) => x.r !== r && ST.rumorText(x.r, x.ver).replace(/^The /, 'the ') === txt)) { found++; continue; } if (l) { found++; if (!/It isn’t true\.|I don’t believe a word of it\./.test(l.t)) bad('a parent believes the rumor about their own child', l.t); } }
      if (!found) bad('the parent never wrote about the rumor in 400 days', ST.full(par));
      if (had == null) { delete r.kn[par.id]; par.kn = hadKn; }
    }
    if (lent) { lent.kid.pa = lent.pa; lent.par.kids = lent.kids; } }
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the S0-B words rolled the town dice', rolled.slice(0, 3).join(', '));
}
// Realism S0-C: wrecks at real places, families burned out, the lunch counter, the town hall, the parade. Display only.
{
  const W = ST.W, bad = (what, t) => { fails++; console.log('FAIL ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], before = ST.pack();
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const day = (y, m, d) => ST.dnum(y, m || 5, d || 1);
  // A made-up event, drawn on its own page and then taken away again.
  const fake = (o, fn) => { const e = Object.assign({ i: T.eid + 50000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); try { return fn(e); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const pageOf = (e) => { V.arg = e.i; const h = UI.event(A); drawn++; if (BAD.test(txt(h))) bad('event page of ' + e.k, txt(h).match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); return txt(h); };
  const a = live.find((p) => !p.d && !p.aw && ST.age(p, T.day) > 25 && HH(p)), b = live.find((p) => !p.d && !p.aw && p !== a && ST.age(p, T.day) > 25 && p.hh !== a.hh);
  // I3: the crash page names its spot; an old wreck with no spot (or the old words) reads Main and Church.
  fake({ k: 'crash', w: [a.id, b.id], m: 3, x: { drunk: 0, at: 'creek', pass: 0 } }, (e) => { const t = pageOf(e); if (t.indexOf('the creek bridge') < 0) bad('the crash page does not show where it happened', t.slice(0, 160)); });
  fake({ k: 'crash', w: [a.id], m: 3, x: { drunk: 1, at: 'Main and Church' } }, (e) => { if (ST.text(e).indexOf('at Main and Church') < 0) bad('an old wreck does not read Main and Church', ST.text(e)); });
  fake({ k: 'crash', w: [a.id], m: 3, x: { drunk: 0 } }, (e) => { if (ST.text(e).indexOf('at Main and Church') < 0) bad('a wreck with no spot does not read Main and Church', ST.text(e)); });
  fake({ k: 'crash', w: [a.id, b.id], m: 4, x: { drunk: 0, at: 'pit', pass: 1 } }, (e) => { const t = ST.text(e); if (!/gravel pit road/.test(t) || !/riding along/.test(t)) bad('a passenger wreck reads wrong', t); if (!/gravel pit road/.test(W.headline(e))) bad('the wreck headline has no spot', W.headline(e)); });
  // The Story tab reads a real crash in the town, with its spot.
  { const cr = T.E.filter((e) => e.k === 'crash' && e.x && ST.D.SPOTS.some((s) => s[1] === e.x.at)).pop();
    if (!cr) bad('no wreck with a spot in the test town', T.E.filter((e) => e.k === 'crash').length);
    else { V.arg = cr.w[0]; V.tab = 'life'; const h = txt(UI.person(A)); drawn++; if (h.indexOf(ST.spotName(cr.x.at)) < 0) bad('the Story tab does not say where the wreck was', ST.full(P(cr.w[0]))); } }
  // I35: a burned-out family staying with kin, at the motel, and moving back in; the Map draws the shell.
  ['kin', 'motel', 'house', 'joined', 'moved'].forEach((k) => fake({ k: 'displaced', w: k === 'kin' || k === 'joined' ? [a.id, b.id] : [a.id], m: 2, p: a.hh >= 0 ? HH(a).pl : -1, x: { k: k, w: 'fire', re: 1 } }, (e) => { const t = pageOf(e); if (!/and family/.test(t)) bad('the displaced page reads wrong (' + k + ')', t.slice(0, 160)); }));
  fake({ k: 'rebuilt', w: [a.id], m: 2, p: HH(a).pl, x: {} }, (e) => { const t = pageOf(e); if (!/moved back into the house/.test(t)) bad('the rebuilt page reads wrong', t.slice(0, 160)); const c = W.catchSay(W.groupNews([e], [])[0], 0); if (c.pose !== 'cheer' || !/Home again/.test(c.text)) bad('Roger has no word for a family back home', c.text); });
  fake({ k: 'displaced', w: [a.id], m: 2, x: { k: 'motel', w: 'tornado', re: 1 } }, (e) => { const c = W.catchSay(W.groupNews([e], [])[0], 0); if (c.pose !== 'sad') bad('Roger is not sad for a family burned out', c.text); });
  { const lot = T.L.find((l) => l.k === 'lot') || T.L.find((l) => l.k === 'home'), k0 = lot.k, hh0 = lot.hh; lot.k = 'lot'; lot.hh = [];
    { const was = lot.ruin; lot.ruin = { d: T.day - 10, ev: -1 }; V.mf = 'all'; V.mz = 1; V.scrub = null; const m = UI.map(A); drawn++; if (!/class="ruin"/.test(m) || m.indexOf('burned out') < 0) bad('the Map does not draw a burned-out lot', ''); lot.ruin = { d: T.day - 10, ev: -1, h: [0] }; if (UI.map(A).indexOf('being fixed') < 0) bad('the Map does not say a house is being fixed', '');
      // The lot's own page and sheet name whose house it was and agree with the Map (review fix).
      { const w0 = lot.was; lot.was = ['Ward']; lot.ruin = { d: T.day - 10, ev: -1 }; const sh = txt(UI.placeSheet(A, lot)); drawn++;
        if (!/Burned-out house/.test(sh) || !/The old Ward place, burned out/.test(sh) || !/Burned in \d{4}/.test(sh)) bad('a burned-out lot’s sheet reads wrong', sh.slice(0, 200));
        lot.ruin.h = [0]; V.arg = lot.i; const pg = txt(WP(A)); drawn++; if (!/The Ward house, being fixed/.test(pg) || !/coming back/.test(pg)) bad('a lot being fixed reads wrong', pg.slice(0, 200)); V.arg = null; lot.was = w0; }
      if (was) lot.ruin = was; else delete lot.ruin; } lot.k = k0; lot.hh = hh0; }
  // Review fixes: wreck headlines and remembered wrecks use the spot's own little word; graduation and weddings in
  // Coming up and town talk fall on the day and hour they really happen; the voice openers never stack up.
  fake({ k: 'crash', w: [a.id], m: 3, x: { drunk: 0, at: 'creek' } }, (e) => { if (!/Wreck on the creek bridge/.test(W.headline(e))) bad('a wreck headline does not say "on"', W.headline(e)); });
  // (With the school open: the test town may have closed it, as the next check does.)
  { const sch0 = T.flags.schoolClosed; T.flags.schoolClosed = 0;
  for (let y = 2027; y <= 2034; y++) { const d0 = ST.dnum(y, 4, 25), g = ST.townSoon(d0).concat(ST.townSoon(d0 + 7), ST.townSoon(d0 + 14)).filter((x) => x.k === 'grad'); if (!g.length) bad('no graduation in town talk', y); g.forEach((x) => { const c = ST.ymd(x.d); if (c.dow !== 6 || c.m !== 5 || c.d > 7) bad('town talk puts graduation on the wrong day', y + '-' + (c.m + 1) + '-' + c.d); }); }
    T.flags.schoolClosed = sch0; }
  { const T0 = T.day, sch = T.flags.schoolClosed; T.flags.schoolClosed = 0; for (let y = 2027; y <= 2030; y++) { const d0 = ST.dnum(y, 4, 28); const g = ST.comingUp({ day: d0, hour: 0, min: 0 }, 14).filter((x) => /Graduation/.test(x.t)); if (g.length !== 1) bad('Coming up does not list graduation once', y + ' ' + g.length); g.forEach((x) => { const c = ST.ymd(x.d); if (c.dow !== 6 || x.h !== 14) bad('Coming up puts graduation on the wrong day or hour', y + '-' + (c.m + 1) + '-' + c.d + ' ' + x.h); }); } T.flags.schoolClosed = sch; T.day = T0; }
  // A planned wedding is listed at the hour and place planned at the engagement.
  { T.todo.push({ d: T.day + 5, k: 'wedding', a: a.id, b: b.id, ev: -1, hall: 1, hr: 11 }); const da = a.dt, db = b.dt; a.dt = b.id; b.dt = a.id;
    const w = ST.comingUp({ day: T.day, hour: 0, min: 0 }, 10).filter((x) => /get married/.test(x.t) && x.t.indexOf(a.fn) >= 0 && x.t.indexOf(b.fn) >= 0).pop(); if (!w || w.h !== 11 || !/town hall/.test(w.t)) bad('Coming up lists a planned wedding at the wrong hour or place', w ? w.h + ' ' + w.t : 'none');
    T.todo.pop(); a.dt = da; b.dt = db; }
  // Voice openers: never "..., and And" and never "Now, ... now".
  { const fakeP = (v) => ({ id: 12345, v: v, fn: 'X' }); for (let sd = 0; sd < 300; sd++) [1, 3].forEach((v) => ['And you still left a nickel tip at the diner.', 'It’s $1.02 at the diner now, can you believe it.'].forEach((t) => { const o = ST.say ? ST.say(fakeP(v), t, sd) : null; if (o && (/, and And|, and It’s|Now, .*\bnow\b/i.test(o))) bad('a voice opener stacks up', o); })); }
  // I36: before 1990 the coffee shop is the lunch counter.
  if (ST.eraName('The Daily Grind', day(1980)) !== 'the lunch counter' || ST.eraName('The Daily Grind', day(1995)) !== 'The Daily Grind') bad('the coffee shop is not the lunch counter before 1990', ST.eraName('The Daily Grind', day(1980)));
  // I16 and I20: a town hall wedding says so; the parade led by the mayor says so.
  { const hall = T.L.find((l) => l.k === 'hall');
    fake({ k: 'wedding', w: [a.id, b.id], m: 3, p: hall.i, x: { ln0: 0 } }, (e) => { if (!/at the town hall/.test(ST.text(e))) bad('a town hall wedding does not say so', ST.text(e)); });
    fake({ k: 'parade', w: [a.id], m: 1, x: { a: 50, mayor: 1 } }, (e) => { if (!/as mayor/.test(ST.text(e))) bad('the parade led by the mayor reads wrong', ST.text(e)); }); }
  // I3: a wreck away from Main and Church is told as a legend by its own spot, never the stoplight.
  fake({ k: 'crash', w: [a.id, b.id], m: 4, d: T.day - 9000, x: { at: 'county', dead: b.id } }, (e) => { T.lore.push({ ev: e.i, lv: 2 }); try { const l = ST.loreLine(T.lore[T.lore.length - 1]); if (/stoplight|Main and Church|the light/.test(l) || !l) bad('a county-road wreck told as the Main and Church one', l); } finally { T.lore.pop(); } });
  Object.keys(dice).forEach((k) => { ST[k] = dice[k]; });
  if (rolled.length) bad('the S0-C words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('the S0-C screens changed the town', '');
}
// Stage S0.5-0 (owner's wish 12): "moved into the apartments", a fundraiser names each family once, a shop never opens
// "in the old" building of its own name, and the names on the skip end card wrap. Display only.
{
  const W = ST.W, bad = (what, t) => { fails++; console.log('FAIL S0.5-0 ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], before = ST.pack();
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const fake = (o, fn) => { const e = Object.assign({ i: T.eid + 50000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); try { return fn(e); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const pageOf = (e) => { V.arg = e.i; const h = UI.event(A); drawn++; if (BAD.test(txt(h))) bad('event page of ' + e.k, txt(h).match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); return txt(h); };
  const a = live.find((p) => ST.age(p, T.day) > 25), b = live.find((p) => p !== a && ST.age(p, T.day) > 25 && p.hh !== a.hh);
  try {
    // The movedin family of words: "into" for a building, "in with" for people.
    fake({ k: 'displaced', w: [a.id], m: 3, x: { k: 'other', ap: 'apts', w: 'fire' } }, (e) => { const t = ST.text(e); if (!/moved into the apartments/.test(t) || /moved in the/.test(t)) bad('a family moving to the apartments reads wrong', t); pageOf(e); });
    fake({ k: 'displaced', w: [a.id], m: 3, x: { k: 'other', ap: 'trailer', w: 'tornado' } }, (e) => { const t = ST.text(e); if (!/moved to the trailer park/.test(t)) bad('a family moving to the trailer park reads wrong', t); });
    fake({ k: 'movedin', w: [a.id, b.id], m: 2, x: {} }, (e) => { if (!/ moved in with /.test(ST.text(e))) bad('moving in with someone reads wrong', ST.text(e)); });
    T.E.forEach((e) => { if (e.w.every((id) => P(id))) { const t = ST.text(e); if (/moved in the |moves in the /.test(t)) bad('an event says "moved in the"', t); } });
    // A fundraiser over two Hale households names Hale once.
    { const hs = []; for (let i = 0; i < T.H.length && hs.length < 3; i++) { const h = T.H[i]; if (h && h.m.length && hs.every((x) => ST.hhName(x) !== ST.hhName(h))) hs.push(h); }
      const n0 = hs[0].m.map((id) => P(id).ln), n1 = hs[1].m.map((id) => P(id).ln), ln = ST.hhName(hs[0]);
      hs[1].m.forEach((id) => { P(id).ln = ln; });
      try {
        fake({ k: 'fundraiser', w: [], m: 3, x: { hh: [hs[0].i, hs[1].i], amt: 2000, top: -1 } }, (e) => { const t = ST.text(e); if (t.split(ln).length !== 2 || !/two .* families/.test(t)) bad('a fundraiser over two ' + ln + ' households', t); pageOf(e); });
        fake({ k: 'fundraiser', w: [], m: 3, x: { hh: [hs[0].i, hs[2].i, hs[1].i], amt: 2000, top: -1 } }, (e) => { const t = ST.text(e); if (t.split(ln).length !== 2 || t.indexOf(ST.hhName(hs[2])) < 0) bad('a fundraiser over two ' + ln + ' households and another family', t); });
      } finally { hs[0].m.forEach((id, j) => { P(id).ln = n0[j]; }); hs[1].m.forEach((id, j) => { P(id).ln = n1[j]; }); }
      fake({ k: 'fundraiser', w: [], m: 3, x: { hh: [hs[0].i, hs[2].i], amt: 2000, top: -1 } }, (e) => { if (!/ families\./.test(ST.text(e))) bad('a fundraiser over two families reads wrong', ST.text(e)); }); }
    // An opened shop whose old name is its own: no "in the old"; the same family reopens it.
    { const lot = T.L.find((l) => l.k === 'biz' || (l.n && /Diner|Hardware|Grocery/.test(l.n))) || T.L.find((l) => l.n);
      const nm = ST.plName(lot, T.day), ty = ST.D.BIZ.diner ? 'diner' : Object.keys(ST.D.BIZ).find((k) => k !== 'mill');
      fake({ k: 'opened', w: [a.id], m: 3, p: lot.i, x: { type: ty, was: nm, pn: nm } }, (e) => { const t = ST.text(e); if (/in the old/.test(t)) bad('a shop opens in its own old building', t); pageOf(e); });
      fake({ k: 'opened', w: [a.id], m: 3, p: lot.i, x: { type: ty, was: 'The ' + nm.replace(/^The /, ''), pn: nm.replace(/^The /, '') } }, (e) => { if (/in the old/.test(ST.text(e))) bad('a shop opens in its own old building ("The")', ST.text(e)); });
      const own = ST.LN(a.id) + '’s Diner';
      fake({ k: 'opened', w: [a.id], m: 3, p: lot.i, x: { type: ty, was: own, pn: own } }, (e) => { const t = ST.text(e); if (!/ reopened /.test(t) || /in the old/.test(t)) bad('the same family does not reopen its shop', t); });
      fake({ k: 'opened', w: [a.id], m: 3, p: lot.i, x: { type: ty, was: 'Tap Room', pn: own } }, (e) => { if (!/in the old Tap Room building/.test(ST.text(e))) bad('a shop in another’s old building lost its words', ST.text(e)); });
      fake({ k: 'rivalopen', w: [a.id, b.id], m: 3, p: lot.i, x: { k: ty, old: 'The Daily Grind', was: 'The Daily Grind' } }, (e) => { if (/in the old/.test(ST.text(e))) bad('a rival opens in the old building of the shop it fights', ST.text(e)); });
      fake({ k: 'dollaropen', w: [], m: 3, p: lot.i, x: { was: 'Dollar Barn' } }, (e) => { if (/in the old/.test(ST.text(e))) bad('a Dollar Barn opens in the old Dollar Barn', ST.text(e)); }); }
    // The skip end card: more than three people read "and N more", and every chip's name is wrapped.
    { const many = live.filter((p) => ST.here(p)).slice(0, 5).map((p) => p.id), V0 = Object.assign({}, V);
      fake({ k: 'pancake', w: many, m: 3, x: { n: 2, amt: 500 } }, (e) => {
        V.skip = { days: 1, d0: T.day - 1, h0: 8 }; V.skipEnd = { i: e.i, days: 1, stopped: false, hrs: 24 }; V.busy = false;
        const h = UI.skipping(A); drawn++; const t = txt(h);
        if (!/and 2 more/.test(t)) bad('the skip end card does not say "and 2 more"', t.slice(-300));
        if ((h.match(/class="fcn"/g) || []).length !== 3) bad('the skip end card does not wrap each name', '');
        if (BAD.test(t)) bad('the skip end card shows', t.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); });
      Object.keys(V).forEach((k) => { delete V[k]; }); Object.assign(V, V0); }
  } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
  if (rolled.length) bad('the words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('the S0.5-0 screens changed the town', '');
}
// Stage S1-A (R2, the owner's wishes 5, 7 and 11): next door on the person page, a house's page and the Map's preview;
// the new family nobody has welcomed; the pages of welcomed, peaceoffer and drifted and Roger's lines on them; and
// Grown-up content: with it off no screen shows a strong word, with it on a heavy drinker at the bar may say one.
// Display only, with the dice made to throw.
{
  const W = ST.W, bad = (what, t) => { fails++; console.log('FAIL S1-A ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], before = ST.pack();
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const fake = (o, fn) => { const e = Object.assign({ i: T.eid + 50000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); try { return fn(e); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const pageOf = (e) => { V.arg = e.i; const h = UI.event(A); drawn++; if (BAD.test(txt(h))) bad('event page of ' + e.k, txt(h).match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); return txt(h); };
  try {
    // Someone with grown-ups next door: their People tab starts with Next door; their house says who.
    const nbP = live.find((p) => ST.age(p, T.day) >= 18 && ST.nbAdults(p).length >= 2);
    if (!nbP) bad('nobody in the test town has two grown-ups next door', '');
    else {
      const o = ST.nbAdults(nbP)[0];
      V.arg = nbP.id; V.tab = 'ties'; const pg = UI.person(A); drawn++;
      if (!/Next door/.test(txt(pg)) || pg.indexOf('data-arg="' + o.id + '"') < 0) bad('the People tab has no Next door with a face to tap', ST.full(nbP));
      const l = T.L[HH(nbP).pl]; V.arg = l.i; const ph = WP(A); drawn++;
      if (!/Next door:\s+the /.test(txt(ph))) bad('a house\'s page does not say who lives next door', txt(ph).slice(0, 200));
      const sh = UI.placeSheet(A, l); drawn++; if (!/Next door:\s+the /.test(txt(sh))) bad('the Map\'s preview of a house does not say who lives next door', txt(sh).slice(0, 200));
      if (!ST.isNb(nbP, o)) bad('ST.isNb disagrees with ST.nbAdults', ST.full(nbP) + ' and ' + ST.full(o));
      // A new family nobody has come by: Only you know, on a grown-up's Now tab.
      const h0 = HH(nbP), u0 = h0.unw; h0.unw = T.day - 20;
      try { V.arg = nbP.id; V.tab = 'now'; const t = txt(UI.person(A)); drawn++; if (!/Nobody on the street has come by yet/.test(t)) bad('the unwelcomed family\'s page does not say so', ''); } finally { if (u0 == null) delete h0.unw; else h0.unw = u0; }
      // The three new kinds, their pages and Roger.
      const arr = T.E.find((e) => e.k === 'arrived') || T.E[0], death = T.E.filter((e) => e.k === 'death').pop(), bliz = T.E.find((e) => e.k === 'blizzard');
      fake({ k: 'welcomed', w: [o.id, nbP.id], m: 1, c: [arr.i] }, (e) => { const t = pageOf(e); if (!/over to the new family next door/.test(t) || t.indexOf(ST.plural(nbP.ln)) < 0) bad('the welcomed page reads wrong', t.slice(0, 200)); const c = W.catchSay(W.groupNews([e], [])[0], 0); if (c.text.indexOf(ST.welcomeDish(e)) < 0) bad('Roger has no word for a welcome, or names another dish than the story', c.text); });
      if (death) fake({ k: 'peaceoffer', w: [o.id, nbP.id], m: 2, c: [death.i] }, (e) => { const t = pageOf(e); if (!/brought supper over/.test(t)) bad('a peace offering after a death reads wrong', t.slice(0, 200)); });
      fake({ k: 'peaceoffer', w: [o.id, nbP.id], m: 2, c: bliz ? [bliz.i] : [] }, (e) => { const t = pageOf(e); if (!/shoveled .*walk without being asked/.test(t)) bad('a peace offering in the snow reads wrong', t.slice(0, 200)); const c = W.catchSay(W.groupNews([e], [])[0], 0); if (!/kindness/.test(c.text)) bad('Roger has no word for a peace offering', c.text); });
      fake({ k: 'drifted', w: [o.id, nbP.id], m: 1, c: [] }, (e) => { const t = pageOf(e); if (!/drifted apart/.test(t)) bad('the drifted page reads wrong', t.slice(0, 200)); });
      ['welcomed', 'peaceoffer', 'drifted'].forEach((k) => { if (!ST.CATMAP[k]) bad('no group for ' + k, k); });
    }
    // Settings has the switch.
    { const se = UI.settings(A); drawn++; if (se.indexOf('data-act="adultset"') < 0 || !/Grown-up content/.test(txt(se))) bad('Settings has no Grown-up content switch', ''); }
    // A heavy drinker at the bar, talking: with Grown-up content on, a strong word now and then; off, never.
    const strongRe = new RegExp('\\b(' + ST.D.STRONG.map((x) => x[0]).join('|') + ')\\b', 'i'), bar0 = T.L.find((l) => l.k === 'bar'), bar = bar0 || T.L.find((l) => l.k === 'diner'), barK = bar && bar.k;
    // (The test town's last bar can close for good, as seed 11's did in 2009, sold to the Dollar Barn: then the diner is
    // made a bar for this check only, and put back after.)
    // (Not someone counting sober days: their talk is about that, whatever the town. Someone whose talk today is all about
    // a bigger thing in their life never gets to the bar's small talk, so the first few grown-ups are tried in turn.)
    const cands = live.filter((p) => ST.age(p, T.day) >= 25 && HH(p) && !p.why.sober && !(p.goal && p.goal.k === 'sober')).slice(0, 40);
    let onAll = [], offHit = null, tried = 0;
    for (const d of cands) {
      // (Someone they already know: talk makes a tie between two who have none, which would change the town.)
      const e2 = live.find((p) => p !== d && ST.age(p, T.day) >= 25 && p.hh !== d.hh && d.r[p.id] && p.r[d.id]); if (!bar) break; if (!e2) continue; tried++;
      const dr0 = d.drink, snap0 = ST.snapshot, had = Object.prototype.hasOwnProperty.call(T, 'heard'), heard0 = JSON.stringify(T.heard || {}); d.drink = 2;
      // (A dry, mild day: in a wet week every word of small talk is about the creek.)
      const wx0 = T.wx; T.wx = Object.assign({}, wx0, { wet: 0, k: 'clear', hi: 60 });
      // Listened to already on each of these days, so the talk changes nobody (only the first listen of a day is real).
      T.heard = T.heard || {}; for (let k = 0; k < 20; k++) T.heard[Math.min(d.id, e2.id) + ':' + Math.max(d.id, e2.id) + ':' + (T.day + k)] = T.day;
      ST.snapshot = (n) => { const s = snap0(n), w = Object.assign({}, s.where); w[d.id] = { pl: bar.i, act: 'drinking' }; w[e2.id] = { pl: bar.i, act: 'drinking' }; return Object.assign({}, s, { where: w }); };
      const lines = (soft) => { W.softOn = soft; const out = []; for (let n = 0; n < 40; n++) for (let k = 0; k < 20; k++) ST.talk(d, e2, { day: T.day + k, hour: 20 }, n).lines.forEach((x) => out.push(x.t)); return out; };
      try {
        if (!bar0) bar.k = 'bar';
        const on = lines(false), off = lines(true); onAll = onAll.concat(on.slice(0, 3));
        offHit = offHit || off.find((t) => strongRe.test(t));
        if (on.some((t) => strongRe.test(t))) { onAll = null; break; }
      } finally { if (bar) bar.k = barK; W.softOn = false; ST.snapshot = snap0; d.drink = dr0; T.wx = wx0; if (had) T.heard = JSON.parse(heard0); else delete T.heard; }
    }
    if (!tried) bad('no bar or no two grown-ups in the test town', '');
    else if (onAll) bad('a heavy drinker at the bar never says a strong word with Grown-up content on', onAll.slice(0, 3).join(' / '));
    if (offHit) bad('a strong word with Grown-up content off', offHit);
    // Every screen again with Grown-up content off: no strong word anywhere (the soft affair line too).
    { W.softOn = true; S.adult = false; if (W.cache && W.cache.clear) W.cache.clear(); const n0 = H.SEEN.length;
      try { DA.drawList(H); } finally { W.softOn = false; S.adult = true; if (W.cache && W.cache.clear) W.cache.clear(); }
      const hit = H.SEEN.slice(n0).find((x) => strongRe.test(x[1])); if (hit) bad('the ' + hit[0] + ' screen shows a strong word with Grown-up content off', hit[1].match(new RegExp('.{0,40}' + strongRe.source + '.{0,30}', 'i'))[0]);
      // No screen calls it an affair with it off (only the switch's own line in Settings says what it covers).
      const ah = H.SEEN.slice(n0).find((x) => x[0] !== 'settings' && /\baffairs?\b/i.test(x[1])); if (ah) bad('the ' + ah[0] + ' screen says affair with Grown-up content off', ah[1].match(/.{0,40}\baffairs?\b.{0,30}/i)[0]);
      const af = T.E.find((e) => e.k === 'affair'); if (af) { W.softOn = true; const t = ST.text(af); W.softOn = false; if (/\baffair/i.test(t) || !/seeing each other/.test(t)) bad('an affair with Grown-up content off still reads as an affair', t); } }
  } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
  if (rolled.length) bad('the S1-A words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('the S1-A screens changed the town', '');
}
// Stage S1-B (R3): everyone has a usual. A person with one shows Usually on the Now tab (tap: the place), the place lists
// its Regulars, the four new kinds have words, a group and a page, Roger has a line for a place's crowd scattering and
// an empty seat, and none of it rolls the dice or changes the town.
{
  const W = ST.W, bad = (what, t) => { fails++; console.log('FAIL S1-B ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], before = ST.pack();
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const fake = (o, fn) => { const e = Object.assign({ i: T.eid + 50000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); try { return fn(e); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const pageOf = (e) => { V.arg = e.i; const h = UI.event(A); drawn++; if (BAD.test(txt(h))) bad('event page of ' + e.k, txt(h).match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); return txt(h); };
  try {
    const u0 = live.find((p) => p.rt && p.rt.length && ST.age(p, T.day) >= 18), u = u0 && W.regulars(T.L[u0.rt[0][0]]).map((x) => x.p).find((p) => p.rt[0][0] === u0.rt[0][0] && ST.age(p, T.day) >= 18);
    if (!u) bad('nobody in the test town has a usual', '');
    else {
      V.arg = u.id; V.tab = 'now'; const pg = UI.person(A); drawn++;
      if (!/Usually/.test(txt(pg)) || !/[Ss]ince \d{4}/.test(txt(pg)) || pg.indexOf('data-act="place" data-arg="' + u.rt[0][0] + '"') < 0) bad('the Now tab of someone with a usual has no Usually row to tap', ST.full(u));
      V.arg = u.rt[0][0]; const ph = WP(A); drawn++;
      if (!/Regulars/.test(txt(ph)) || ph.indexOf('data-arg="' + u.id + '"') < 0) bad('the place of a usual does not list its regulars', txt(ph).slice(0, 200));
      const pl = u.rt[0][0], o = live.find((p) => p !== u && ST.age(p, T.day) >= 18), death = T.E.filter((e) => e.k === 'death').pop(), cl = T.E.filter((e) => e.k === 'closed').pop();
      fake({ k: 'usual', w: [u.id], m: 1, p: pl, x: { w: 'retired', dm: 62 } }, (e) => { const t = pageOf(e); if (!/has started going to .* every morning/.test(t)) bad('the usual page reads wrong', t.slice(0, 200)); });
      if (death) fake({ k: 'usual', w: [u.id], m: 1, p: pl, x: { w: 'grave', dm: 1, of: death.w[0] }, c: [death.i] }, (e) => { const t = pageOf(e); if (!/every Sunday after church, to sit by .*grave/.test(t)) bad('the grave usual reads wrong', t.slice(0, 200)); });
      fake({ k: 'scattered', w: [u.id, o.id], m: 2, p: pl, x: { n: 5 }, c: cl ? [cl.i] : [] }, (e) => { const t = pageOf(e); if (!/closed, its regulars scattered: .* and 3 others/.test(t)) bad('the scattered page reads wrong', t.slice(0, 200)); const g = W.groupNews([e], [])[0], c = W.catchSay(g, 0); if (!/crowd has nowhere to go/.test(c.text)) bad('Roger has no word for regulars scattering', c.text); });
      fake({ k: 'emptyseat', w: [u.id, o.id], m: 1, p: pl, c: death ? [death.i] : [] }, (e) => { const t = pageOf(e); if (!/Nobody sat in .*seat at /.test(t)) bad('the empty seat page reads wrong', t.slice(0, 200)); });
      fake({ k: 'movedseats', w: [u.id, o.id], m: 1, p: pl }, (e) => { const t = pageOf(e); if (!/found somewhere else to sit, away from /.test(t)) bad('the moved seats page reads wrong', t.slice(0, 200)); });
      ['usual', 'scattered', 'emptyseat', 'movedseats'].forEach((k) => { if (!ST.CATMAP[k]) bad('no group for ' + k, k); });
    }
  } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
  if (rolled.length) bad('the S1-B words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('the S1-B screens changed the town', '');
}
// Stage S1-C (R1): a shared clock. Right now names the company someone really keeps; a tie's story starts with where
// they met; talk carries where it happened; a story's page says where the first to hear it heard it; and the screens
// never touch the town's clock: drawn before the day's step or not, the next day comes out the same.
{
  const W = ST.W, bad = (what, t) => { fails++; console.log('FAIL S1-C ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], before = ST.pack();
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  const fake = (o, fn) => { const e = Object.assign({ i: T.eid + 50000, d: T.day - 2, h: 12, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); try { return fn(e); } finally { T.E.pop(); delete T.ei[e.i]; } };
  const diner = T.L.find((l) => l.k === 'diner' && l.n && !(l.biz && l.biz.closed)) || T.L.find((l) => l.n && ST.isPublic(l.i));
  try {
    if (!ST.HOURED || ['argue', 'favor', 'told'].some((k) => ST.HOURED.indexOf(k) < 0)) bad('ST.HOURED does not list talk', '');
    // Right now, with a friend at the diner: the line names the friend.
    const stran = (q) => ST.rkeys(q).map((k) => P(+k)).find((p) => p && p !== q && ST.here(p) && ST.age(p, T.day) >= 18 && !ST.kin(q, p) && !T.E.some((e) => e.w.indexOf(q.id) >= 0 && e.w.indexOf(p.id) >= 0));
    const fr = (p) => ST.age(p, T.day) >= 18 && ST.rkeys(p).some((k) => p.r[k][0] > 30 && ST.here(P(+k)) && ST.age(P(+k), T.day) >= 18), a = live.find((p) => fr(p) && stran(p)) || live.find(fr); // someone with a stranger too (S9-A's town)
    if (!a || !diner) bad('no grown-up with a friend, or no public place with a name', '');
    else {
      const b = P(+ST.rkeys(a).find((k) => a.r[k][0] > 30 && ST.here(P(+k)) && ST.age(P(+k), T.day) >= 18));
      const snap = { where: {}, at: {} }; snap.where[a.id] = { pl: diner.i, act: 'having coffee' }; snap.where[b.id] = { pl: diner.i, act: 'having coffee' }; snap.at[diner.i] = [a.id, b.id];
      const rn = W.rightNow(a, now(), snap); if (rn.line.indexOf('with ' + ST.full(b)) < 0) bad('Right now does not name the friend there', rn.line);
      // Talk carries where it happened.
      fake({ k: 'favor', w: [a.id, b.id], m: 1, p: diner.i }, (e) => { const t = ST.text(e); if (t.indexOf(' at ') < 0) bad('a favor at a public place does not say where', t); V.arg = e.i; const h = txt(UI.event(A)); drawn++; if (BAD.test(h)) bad('the favor page shows', h.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]); });
      fake({ k: 'told', w: [a.id, b.id], m: 1, p: diner.i, x: { r: 0 } }, (e) => { const t = ST.text(e); if (t.indexOf(' at ') < 0) bad('told at a public place does not say where', t); });
      // Where they met: a stranger pair's first shared event, at the diner, starts the tie's story.
      const c = stran(a);
      if (!c) bad('nobody in the test town knows someone they share no event with', ST.full(a));
      else {
        const r0 = a.r[c.id], s0 = r0[2];
        try { r0[2] = T.day - 30; fake({ k: 'favor', w: [a.id, c.id], m: 2, p: diner.i, d: T.day - 20 }, () => { const st = ST.tieStory(a, c, now()); if (!st.lines.length || !/^Met at .* in \d{4}\.$/.test(st.lines[0].t)) bad('the tie story does not start with where they met', st.lines.map((l) => l.t).join(' / ')); const sh = txt(UI.tieSheet(A, a, c)); drawn++; if (!/Met at /.test(sh)) bad('the tie sheet does not say where they met', sh.slice(0, 200)); }); }
        finally { r0[2] = s0; }
      }
    }
    // The rumour trail: Heard it at, and the line over it.
    // (S3-C: a story whose trail shows at least three living people who heard it from someone, so three can be at the diner.)
    const trIds = (x) => { const t = ST.trail(x), v = t.vers.find((y) => y.who.length) || { who: [] }; return v.who.filter((w) => !w.own && ST.here(P(w.id))).length; };
    const r = T.R.find((x) => !x.dead && Object.keys(x.kn).filter((k) => ST.here(P(+k))).length >= 4 && trIds(x) >= 3);
    if (!r || !diner) bad('no living rumour with four who heard it', '');
    else {
      // Five who are shown at the top of the page's first list (the trail's own order), not the first five keys.
      const tr0 = ST.trail(r), v0 = tr0.vers.find((x) => x.who.length) || { who: [] };
      const at0 = r.at, ids = v0.who.filter((w) => !w.own && ST.here(P(w.id))).map((w) => w.id).slice(0, 5);
      r.at = {}; ids.forEach((id, n) => { r.at[id] = [n < 3 ? diner.i : HH(P(id)) ? HH(P(id)).pl : -1, n % 2 ? 12 : 19]; });
      try {
        V.arg = r.i; const h = txt(UI.rumor(A)); drawn++;
        if (!/Heard it at /.test(h)) bad('the story page has no Heard it at', h.slice(0, 300));
        if (!new RegExp('3 of the first ' + ids.length + ' heard it at ' + ST.plName(diner).replace(/&/g, '&amp;')).test(h)) bad('the story page does not say where most heard it', W.heardAt(r));
        if (BAD.test(h)) bad('the story page shows', h.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]);
      } finally { if (at0) r.at = at0; else delete r.at; }
    }
  } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
  if (rolled.length) bad('the S1-C words rolled the town dice', rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('the S1-C screens changed the town', '');
  // PLAN 1.4: draw every screen on a copy before the day's step, then step; step a second copy without drawing: the same.
  {
    const str = ST.pack(), T0 = ST.T, C0 = ST.C;
    try {
      const T1 = ST.unpack(str), H1 = DA.harness(ST, T1); DA.drawList(H1); drawn += H1.drawn; ST.stepDay(); const a1 = ST.pack();
      ST.unpack(str); ST.stepDay(); const a2 = ST.pack();
      if (a1 !== a2) bad('drawing every screen before the day\'s step changed the next day', '');
    } finally { ST.T = T0; ST.C = C0; }
  }
}
// Stage S1.2-A (Y2): the census. Past years shows a census card in each decade with a count, and every count opens as a
// page, for seeds 3, 7 and 11 and the build-4 save after its T.v 6 step (rebuilt rows: people and ages only); a row
// with no count reads "No count was kept". Drawn with the dice made to throw; nothing drawn changes the town.
{
  const bad = (what, t) => { fails++; console.log('FAIL S1.2-A ' + what + ': ' + String(t).slice(0, 200)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const T0 = ST.T, C0 = ST.C, W = ST.W, zlib = require('zlib'), fs = require('fs');
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  const check = (name, T1, part) => {
    const H1 = DA.harness(ST, T1, { quiet: true }), before = ST.pack(); W.use(H1.A); W.cache.clear();
    Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
    try {
      if (!T1.cen || !T1.cen.length) { bad(name + ' has no census rows', ''); return; }
      const past = txt(H1.draw(name + ' past years', () => H1.UI.paper(H1.A), () => { H1.V.pr = 'all'; }));
      T1.cen.forEach((r) => {
        const head = 'The ' + r.y + ' count' + (r.f ? ' · When the story starts' : '');
        if (past.indexOf(head) < 0) bad(name + ': Past years has no card for ' + r.y, head);
        const pg = H1.draw(name + ' census ' + r.y, () => H1.UI.census(H1.A), () => { H1.V.arg = r.y; }), t = txt(pg);
        if (r.none) { if (t.indexOf('No count was kept') < 0) bad(name + ' ' + r.y + ' with no count does not say so', t); return; }
        if (String(pg).indexOf('class="pyr"') < 0) bad(name + ' ' + r.y + ' has no age chart', '');
        if (t.indexOf(ST.num(r.n)) < 0) bad(name + ' ' + r.y + ' does not show its people', t.slice(0, 200));
        if (part && r.part && t.indexOf('Only people and their ages') < 0) bad(name + ' ' + r.y + ' rebuilt count does not say so', t.slice(0, 200));
        // S11-D: the card's line, the way in, and the Towns like ours page for every count.
        const lk = txt(H1.draw(name + ' likeus ' + r.y, () => H1.UI.likeUs(H1.A), () => { H1.V.arg = r.y; H1.V.open = {}; }));
        if (/undefined|NaN|\[object/.test(lk) || lk.length < 120) bad(name + ': Towns like ours for ' + r.y + ' is broken or empty', lk);
        if (lk.replace(/ /g, '').indexOf(r.y + ':' + ST.num(r.n) + 'ofus.') < 0) bad(name + ': Towns like ours for ' + r.y + ' has no headline', lk);
        if (r.part ? lk.indexOf('Only the ages were kept') < 0 || /Births|Divorces/.test(lk) : past.indexOf(W.likeCard(r.y).trim()) < 0) bad(name + ': ' + r.y + ' does not say how it compares', lk);
        if (r.f && lk.indexOf('When the story starts, ' + r.y) < 0) bad(name + ': the founding count does not say so', lk);
        if (t.indexOf('Compare with other towns') < 0) bad(name + ': the ' + r.y + ' count has no way to Towns like ours', '');
        { const o = txt(H1.draw(name + ' likeus open ' + r.y, () => H1.UI.likeUs(H1.A), () => { H1.V.arg = r.y; H1.V.open = {}; H1.V.open['like' + r.y] = 1; })); if (o.length <= lk.length && !r.part) bad(name + ': the rest of ' + r.y + ' does not open', o); H1.V.open = {}; }
        W.likeUs(r.y).forEach((x) => { if (!x.chk && W.likeSay(r.y).text.indexOf(W.LIKE[x.m].noun) >= 0) bad(name + ': Roger leans on a rough number', W.likeSay(r.y).text); });
        if (!r.part && t.indexOf('Kinds of home') < 0) bad(name + ' ' + r.y + ' has no kinds of home', t.slice(0, 200));
      });
      // S3-D (Y8): People sorted A to Z on seed 7 reads with no undefined, and every Junior shows his Jr. (or III).
      if (name === 'seed 7') {
        const pg = txt(H1.draw(name + ' people by name', () => H1.UI.peopleList(H1.A), () => { H1.V.ps = 'name'; H1.V.pf = 'all'; H1.V.pq = ''; H1.V.pcap = 2000; }));
        if (/undefined|NaN|\[object/.test(pg)) bad(name + ': People by name shows undefined', pg.slice(0, 200));
        const jr = T1.live.map((id) => T1.P[id]).filter((p) => ST.sfx(p));
        jr.forEach((p) => { if (pg.indexOf(p.ln + ST.sfx(p)) < 0) bad(name + ': People by name leaves out ' + ST.full(p) + '’s ' + ST.sfx(p).trim(), ''); });
        if (!jr.length) console.log('  (seed 7 has no Junior living: nothing to check for Jr.)');
      }
      if (part && !T1.cen.some((r) => r.part)) bad(name + ' has no rebuilt rows', JSON.stringify(T1.cen.map((r) => r.y)));
      if (!part && past.indexOf('someone living alone') < 0) bad(name + ': no census card says who lives alone', '');
      // A row with no count, as an old save with someone missing would have.
      const keep = T1.cen; T1.cen = keep.concat([{ y: 2090, none: 1 }]); W.cache.clear();
      const t2 = txt(H1.draw(name + ' census none', () => H1.UI.census(H1.A), () => { H1.V.arg = 2090; })); if (t2.indexOf('No count was kept') < 0) bad(name + ': a row with no count does not say so', t2);
      const t3 = txt(H1.draw(name + ' likeus none', () => H1.UI.likeUs(H1.A), () => { H1.V.arg = 2090; })); if (t3.indexOf('nothing to compare') < 0) bad(name + ': Towns like ours with no count does not say so', t3);
      T1.cen = keep; W.cache.clear();
    } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
    if (ST.pack() !== before) bad(name + ': drawing the census changed the town', '');
    fails += H1.fails; drawn += H1.drawn;
  };
  try {
    [3, 7].forEach((seed) => { const Tx = require('./found.js').found(seed, ST.realDay(2026, 11, 13)); KIDS[seed] = ST.pack(); check('seed ' + seed, Tx, false); });
    ST.T = T0; ST.C = C0; check('seed 11', T0, false);
    const old = ST.unpack(zlib.gunzipSync(fs.readFileSync(__dirname + '/old-save-build4.json.gz')).toString());
    if (old.v !== ST.X.VMAX) bad('the build-4 save did not reach the newest data version', old.v);
    check('build-4 save', old, true);
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (rolled.length) bad('the census screens rolled the town dice', rolled.slice(0, 3).join(', '));
}
// S1.3-A, the text police's helper: ST.pro gives the right word for each form, "they" words with nobody, and the marks
// are off in the app (tests/text.js switches them on and off around its drawing).
{
  const m = T.live.map(P).find((p) => p.sex === 'm'), f = T.live.map(P).find((p) => p.sex === 'f'), bad = (w) => { fails++; console.log('FAIL ST.pro: ' + w); };
  const want = [[m, 'his', 'his'], [f, 'his', 'her'], [f, 'him', 'her'], [f, 'hers', 'hers'], [m, 'He', 'He'], [f, 'He', 'She'], [f, 'himself', 'herself'], [null, 'he', 'they'], [null, 'His', 'Their']];
  want.forEach(([p, form, w]) => { if (ST.pro(p, form) !== w) bad(form + ' for ' + (p ? p.sex : 'nobody') + ' gives ' + ST.pro(p, form)); });
  if (ST.MARK) bad('the marks are on outside the tests');
  ST.markOn(true); const marked = ST.full(m) + ' ' + ST.pro(m, 'his') + ' ' + ST.cash(10) + ' ' + ST.dateStr(T.day); ST.markOn(false);
  if (!/⟦p:\d+⟧/.test(marked) || !/⟦his:\d+⟧his/.test(marked) || ST.full(m).indexOf('⟦') >= 0 || ST.cash(10).indexOf('⟦') >= 0 || ST.dateStr(T.day).indexOf('⟦') >= 0) bad('markOn does not mark, or leaves marks behind: ' + marked);
  H.SEEN.forEach(([name, text]) => { if (text.indexOf('⟦') >= 0) bad('a mark on the screen ' + name); });
}
// S1.3-B (Y78): Roger doesn't say the same thing twice. The same day drawn twice gives the same line; fourteen days in a
// row with only one story in town give at least three different lines (the story has its plain telling and four
// leads); a three-version line gives all three over two weeks; S.said never passes W.SAIDMAX; none of it rolls the dice
// or touches the town.
{
  const bad = (w) => { fails++; console.log('FAIL Roger’s lines (Y78): ' + w); }, W = ST.W;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [], T0 = ST.T, C0 = ST.C, before = ST.pack(), keep = A.S.said;
  Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('rolled ' + k); }; });
  try {
    W.use(A); A.S.said = []; W.cache.clear();
    const a = JSON.stringify(W.rogerLine(A, 0)); W.cache.clear(); const b = JSON.stringify(W.rogerLine(A, 0));
    if (a !== b) bad('the same day drawn twice gives two lines: ' + a + ' / ' + b);
    const d0 = T.day, three = [];
    for (let i = 0; i < 14; i++) three.push(W.vary('test:three', ['One.', 'Two.', 'Three.'], 'x', 14, { day: d0 + i }));
    if (new Set(three).size < 3 || three.some((x, i) => i && x === three[i - 1])) bad('a three-version line over 14 days: ' + three.join(' '));
    // A copy of the town where only one story exists, its days moved on with nothing else happening.
    A.S.said = []; W.cache.clear();
    const C = ST.unpack(before), one = C.E.filter((e) => e.m >= 2 && ST.printable(e) && !W.hushed(e) && e.d < C.day).pop(), lines = [];
    C.E = one ? [one] : [];
    for (let i = 1; i <= 14; i++) { C.day = (one ? one.d : C.day) + i; lines.push(W.rogerLine(A, 0).text); }
    if (!one || new Set(lines).size < 3) bad('14 days with one story gave ' + new Set(lines).size + ' different lines: ' + lines.slice(0, 4).join(' | '));
    ST.T = T0; ST.C = C0; W.cache.clear();
    for (let i = 0; i < W.SAIDMAX + 100; i++) W.vary('test:many' + i, ['A ' + i, 'B ' + i], i, 14, { day: d0 + (i >> 4) });
    if (A.S.said.length > W.SAIDMAX) bad('S.said grew to ' + A.S.said.length);
    if (!A.S.said.every((x) => /^[0-9a-z]{4}:[0-9a-z]+$/.test(x))) bad('S.said holds something else: ' + A.S.said.find((x) => !/^[0-9a-z]{4}:[0-9a-z]+$/.test(x)));
  } catch (e) { bad('threw: ' + e.message); } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); ST.T = T0; ST.C = C0; A.S.said = keep; W.cache.clear(); }
  if (rolled.length) bad('rolled the town dice: ' + rolled.slice(0, 3).join(', '));
  if (ST.pack() !== before) bad('changed the town');
}
// S1.5-A (D109): looking never changes the town. Every screen of the draw list and every close-up (ST.Z.LIST) drawn twice
// with the town's dice made to throw: the town is the same before and after, the second drawing equals the first, every
// close-up passes its own check (Z.CHECK) and the slowest is under 15 ms. Then the same on a town with a seed like the
// app's own (1765432109, PLAN 1.8 step 11).
{
  const bad = (w) => { fails++; console.log('FAIL S1.5-A (D109): ' + w); }, W = ST.W, Z = ST.Z, T0 = ST.T, C0 = ST.C;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, rolled = [];
  if (!Z || !Z.LIST || !Z.LIST.length) bad('close.js is not loaded, or has no close-ups');
  let slow = 0, slowName = '', nZ = 0;
  const twice = (name, T1) => {
    ST.T = T1; const before = ST.pack();
    const pass = () => { const H1 = DA.harness(ST, T1, { quiet: true }); H1.HTML = []; W.use(H1.A); W.cache.clear(); if (Z) Z.clear(); DA.drawList(H1); return H1; };
    Object.keys(dice).forEach((k) => { ST[k] = () => { rolled.push(k); throw new Error('drawing rolled ST.' + k); }; });
    try {
      const a = pass(), b = pass();
      drawn += a.drawn + b.drawn;
      a.bad.slice(0, 5).forEach((m) => bad(name + ': ' + m)); if (a.bad.length > 5) bad(name + ': and ' + (a.bad.length - 5) + ' more');
      if (a.HTML.length !== b.HTML.length) bad(name + ': the second drawing drew ' + b.HTML.length + ' screens, the first ' + a.HTML.length);
      else { const diff = a.HTML.filter((x, i) => x[1] !== b.HTML[i][1]); if (diff.length) bad(name + ': ' + diff.length + ' screens read differently the second time, first ' + diff[0][0]); }
      // The close-ups: 40 people over the last 7 days and every place with a business or a public role, each twice.
      const people = T1.live.filter((id, i) => i % Math.max(1, Math.floor(T1.live.length / 40)) === 0).slice(0, 40).map((id) => ({ kind: 'p', id: id }));
      const places = T1.L.filter((l) => l.k !== 'lot' && (l.biz || l.k === 'church' || l.k === 'school' || l.k === 'park')).map((l) => ({ kind: 'l', id: l.i }));
      (Z ? Z.LIST : []).forEach(([kind, fn]) => people.concat(places).forEach((sub) => { for (let d = T1.day - 6; d <= T1.day; d++) {
        Z.clear(); const t = process.hrtime.bigint(), o1 = fn(T1, sub, d); let ms = Number(process.hrtime.bigint() - t) / 1e6; nZ++;
        // (Slow once is the machine's pause, not the close-up: the best of four.)
        for (let k = 0; k < 3 && ms > 15; k++) { Z.clear(); const t2 = process.hrtime.bigint(); fn(T1, sub, d); ms = Math.min(ms, Number(process.hrtime.bigint() - t2) / 1e6); }
        if (ms > slow) { slow = ms; slowName = kind + ' ' + sub.kind + sub.id + ' day ' + d; }
        Z.clear(); const o2 = fn(T1, sub, d);
        if (JSON.stringify(o1) !== JSON.stringify(o2)) bad(name + ': ' + kind + ' for ' + sub.kind + sub.id + ' reads differently the second time');
        const m = Z.CHECK[kind] ? Z.CHECK[kind](T1, o1) : 'no check for ' + kind; if (m) bad(name + ': ' + kind + ' for ' + sub.kind + sub.id + ' on day ' + d + ': ' + m);
      } }));
      // PLAN 1.8 step 11: the day strip of 50 people over 30 days reads the same on no more than 3 days for anyone.
      if (Z && Z.day && /1765432109/.test(name)) {
        const ppl = T1.live.filter((id) => T1.day - T1.P[id].b > 30 * 365.25).slice(0, 50); let worst = 0;
        // (S7-C: leaving out the days someone is kept home all day, ST.homeBound: a low stretch at depth 2 keeps to the house
        // every day, as the town's clock says, and seed 1765432109's past now holds one in the first fifty)
        ppl.forEach((id) => { const seen = {}; for (let d = T1.day - 29; d <= T1.day; d++) { if (ST.homeBound && ST.homeBound(T1.P[id], d, T1)) continue; const x = Z.day(T1, T1.P[id], d), t = x.blocks.map((b) => b.from + b.act + b.mood).join('|'); seen[t] = (seen[t] || 0) + 1; } worst = Math.max(worst, Math.max(...Object.values(seen)) - (T1.P[id].st === 'commute' ? 3 : 0)); }); // (S12-C, S17-B: three more for somebody who works out of town from six to six, whose day has three blocks on it)
        if (worst > 3) bad(name + ': someone\'s day strip reads the same on ' + worst + ' of 30 days (at most 3)');
        // S1.5-D (D12): little things vary on a seed like the app's: coffee orders are not all the same.
        const cof = {}; T1.live.forEach((id) => { const q = T1.P[id]; if (ST.age(q, T1.day) >= 16) cof[ST.lt(q, 'coffee')] = 1; });
        if (Object.keys(cof).length < 4) bad(name + ': only ' + Object.keys(cof).length + ' different coffee orders in town');
      }
    } catch (e) { bad(name + ' threw: ' + e.message + ' ' + ((e.stack || '').split('\n')[1] || '').trim()); }
    finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
    if (ST.pack() !== before) bad(name + ': drawing changed the town');
  };
  try {
    twice('seed 11', T0);
    twice('seed 1765432109', require('./found.js').found(1765432109, ST.realDay(2026, 11, 13)));
  } finally { ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); if (Z) Z.clear(); }
  if (rolled.length) bad('drawing rolled the town dice: ' + rolled.slice(0, 5).join(', '));
  if (slow > 15) bad('the slowest close-up took ' + slow.toFixed(1) + ' ms (' + slowName + '), more than 15');
  console.log('S1.5-A: every screen and ' + nZ + ' close-ups drawn twice, the same each time; the slowest close-up ' + slow.toFixed(1) + ' ms.');
  // The night shift (seeds 7 and 11 at 2176): Town records named "the year 2206", a count of everyone who ever lived
  // there. Counts are written with commas, so none reads as a year.
  { const r = ST.records(), all = r.find((x) => /^Everyone who ever/.test(x[0])), bur = r.find((x) => /^Buried/.test(x[0]));
    if (!all || all[1] !== ST.num(T.P.filter((p) => !p.off).length) + ' people' || !bur || !/^[\d,]+ people$/.test(bur[1]) || ST.num(2206) !== '2,206') bad('Town records counts are not written with commas: ' + JSON.stringify([all, bur])); }
  // Kept close-ups (D112) live outside the town: Z.keep never writes T, and the town has no zk key.
  // (Emptied first: the day strips drawn above may have filled this town's 200.)
  { const before = ST.pack(), ZK = ST.ZK; ZK.d = {}; ZK.key = null; ZK.open(T); const n0 = ZK.count(), a = Z.keep('test:a', T.day - 3, () => [7, 'x']), b = Z.keep('test:a', T.day - 3, () => [9, 'y']);
    if (JSON.stringify(a) !== '[7,"x"]' || JSON.stringify(b) !== '[7,"x"]') bad('a kept close-up does not read back the same: ' + JSON.stringify([a, b]));
    if (ZK.count() !== n0 + 1) bad('the store did not keep the item');
    Z.keep('test:future', T.day + 5, () => [1]); if (ZK.count() !== n0 + 1) bad('a day after the town\'s day was kept');
    if (ST.pack() !== before || 'zk' in T || 'ZK' in T) bad('keeping a close-up changed the town');
    ZK.d = {}; ZK.key = null; }
}
// S1.5-C (D1): the day hour by hour. Today, for everyone in town, the strip and the Map have them at the same place at
// every hour from 6 to 22; the strip is never empty; a day gone by drops the job a later 'hired' says they did not have
// yet (and says why), and keeps that day's places when the event is gone; errands only at open places, in gaps.
{
  const bad = (w) => { fails++; console.log('FAIL S1.5-C (D1): ' + w); }, Z = ST.Z, ZK = ST.ZK;
  ZK.d = {}; ZK.key = null; Z.clear();
  let n = 0, er = 0;
  const people = T.live.map(P).filter((p) => ST.age(p, T.day) >= 5);
  for (let h = 6; h <= 22; h++) {
    const snap = ST.snapshot({ day: T.day, hour: h, min: 0 });
    people.forEach((p) => { const d = Z.day(T, p, T.day), w = snap.where[p.id]; n++; if (w && w.pl !== d.hours[h] && n < 1e9) { if (er++ < 3) bad(ST.full(p) + ' at ' + h + ': the Map has ' + w.pl + ' (' + w.act + '), the strip ' + d.hours[h]); } });
  }
  people.forEach((p) => { const d = Z.day(T, p, T.day); if (!d.blocks.length) bad(ST.full(p) + ' has an empty day'); const m = Z.CHECK.day(T, d); if (m) bad(ST.full(p) + ': ' + m); });
  const kinds = {};
  let errN = 0; for (let d = T.day - 27; d <= T.day; d++) { const e = Z.errands(T, d); errN += e.n; Object.keys(e.by).forEach((id) => { e.by[id].forEach((x) => { kinds[x[2]] = 1; }); const m = Z.CHECK.errands(T, { id: +id, day: d, list: e.by[id] }); if (m) bad(m); }); }
  if (errN < 60) bad('only ' + errN + ' errands in four weeks (at least 60)');
  // A later 'hired' at their place of work: on the day before it, the strip has them at home in those hours.
  // (someone whose work is not at home: a farm hand at home is home either way)
  const wk = people.find((p) => p.job && ST.HH(p) && p.job.pl !== ST.HH(p).pl && ST.age(p, T.day) >= 18 && [1, 2, 3, 4, 5].indexOf(ST.ymd(T.day - 3).dow) >= 0 && Z.day(T, p, T.day - 3).hours.some((pl, h) => h >= 9 && h <= 11 && pl === p.job.pl));
  if (!wk) console.log('note: nobody at work three days ago to test a later hire');
  else {
    Z.clear(); ZK.d = {}; ZK.key = null;
    const e = { i: T.eid + 50000, k: 'hired', w: [wk.id], p: wk.job.pl, d: T.day - 1, h: 9, m: 1, c: [] }; T.ei[e.i] = e; T.E.push(e);
    let d1; try { d1 = Z.day(T, wk, T.day - 3); } finally { T.E.pop(); delete T.ei[e.i]; }
    const hrs = d1.hours.map((pl, h) => (h >= 9 && h <= 11 ? pl : null)).filter((x) => x != null);
    if (hrs.some((pl) => pl === wk.job.pl) || !Object.keys(d1.fix).some((h) => d1.fix[h] === e.i)) bad(ST.full(wk) + ' is at work three days ago though hired only yesterday: ' + JSON.stringify(d1.fix));
    Z.clear(); const d2 = Z.day(T, wk, T.day - 3);
    if (JSON.stringify(d2.hours) !== JSON.stringify(d1.hours) || !Object.keys(d2.fix).length) bad('the day gone by does not read the same once the hire is off the record');
    ZK.d = {}; ZK.key = null; Z.clear();
  }
  console.log('S1.5-C: ' + n + ' hours of ' + people.length + ' people: the strip and the Map agree; ' + errN + ' errands in four weeks (' + Object.keys(kinds).join(', ') + ').');
}
// S1.5-D: little things (D12) and a life in numbers (D17). Everyone over 12 has at least 4 little things; a heart
// condition turns the coffee to decaf and the eggs to egg whites and changes nothing else; a retired mill worker with 30
// years or more shows over 50,000 hours at the mill; every count passes its check; the Story tab shows both cards.
{
  const bad = (w) => { fails++; console.log('FAIL S1.5-D: ' + w); }, W = ST.W, Z = ST.Z;
  let few = 0;
  T.live.map(P).forEach((p) => { if (ST.age(p, T.day) > 12 && W.little(p).length < 4) { if (few++ < 3) bad(ST.full(p) + ' has only ' + W.little(p).length + ' little things'); } });
  T.live.map(P).filter((p) => ST.age(p, T.day) <= 12).forEach((p) => { if (!W.little(p).length) bad(ST.full(p) + ', a child, has no little things'); });
  const q = T.live.map(P).find((p) => ST.age(p, T.day) >= 40 && !ST.X.hasCond(p, 'heart') && !/decaf/.test(ST.lt(p, 'coffee')));
  if (!q) bad('nobody to give a heart condition');
  else {
    const before = ST.pack(), lt0 = ST.LTKEYS.map((k) => ST.lt(q, k));
    q.hc.push(['heart', T.day - 30]);
    let lt1; try { lt1 = ST.LTKEYS.map((k) => ST.lt(q, k)); } finally { q.hc.pop(); }
    if (!/decaf/.test(lt1[ST.LTKEYS.indexOf('coffee')])) bad(ST.full(q) + ' has a heart condition but takes the coffee ' + lt1[0]);
    if (lt1[ST.LTKEYS.indexOf('eggs')] !== 'egg whites') bad(ST.full(q) + ' has a heart condition but eats eggs ' + lt1[1]);
    const other = ST.LTKEYS.filter((k, i) => k !== 'coffee' && k !== 'eggs' && lt0[i] !== lt1[i]);
    if (other.length) bad('a heart condition changed ' + other.join(', '));
    if (ST.pack() !== before) bad('asking little things changed the town');
  }
  // (Thirty years, or the longest there is in this town, twenty at least: S19-B.)
  const mill = [30, 25, 20].map((n) => T.E.filter((e) => e.k === 'retired' && e.p === T.millId && e.x && e.x.yrs >= n && P(e.w[0]))).find((L) => L.length) || [];
  if (!mill.length) bad('no retired mill worker with 20 years to test');
  mill.forEach((e) => { const p = P(e.w[0]), w = Z.counts(T, p).lines.find((x) => x.k === 'work' && x.pl === T.millId); if (!w || w.n <= Math.min(50000, e.x.yrs * 1650)) bad(ST.full(p) + ', ' + e.x.yrs + ' years at the mill, shows ' + (w ? w.n : 'no') + ' hours there'); else if (!W.lifeNums(p).some((x) => /hours at the mill/.test(x.t))) bad(ST.full(p) + '\'s life in numbers does not say hours at the mill'); });
  let n = 0; T.P.forEach((p) => { if (p.b > T.day) return; const o = Z.counts(T, p), m = Z.CHECK.counts(T, o); n++; if (m) bad(ST.full(p) + ': ' + m); const k = W.lifeNums(p); if (!p.aw && (k.length < 1 || k.length > 5)) bad(ST.full(p) + ' has ' + k.length + ' numbers'); });
  const adult = T.live.map(P).find((p) => ST.age(p, T.day) >= 40 && p.st === 'retired');
  if (adult) { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); const html = H2.draw('story', () => UI.person(H2.A), () => { H2.V.arg = adult.id; H2.V.tab = 'life'; }); W.use(A); if (!/Little things/.test(html) || !/A life in numbers/.test(html)) bad('the Story tab of ' + ST.full(adult) + ' has no Little things or no A life in numbers'); }
  const dead = T.P.filter((p) => p.d && p.dEv && T.ei[p.dEv] && W.obitNums(p)).length;
  if (!dead) bad('no obituary has its numbers');
  console.log('S1.5-D: little things for ' + T.live.length + ' people, a heart condition turns the coffee to decaf, ' + mill.length + ' retired mill workers over 50,000 hours, ' + n + ' lives in numbers checked, ' + dead + ' obituaries with numbers.');
}
// S2-A (R9, R10, R15): who believes it on the Details tab and a rumor's page; a long low mood is never Content and its
// day strip has no cheerful hour; the last two years on the Now tab; strain under Only you know; the new kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S2-A: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const page = (p, tab) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw('s2a ' + tab, () => UI.person(H2.A), () => { H2.V.arg = p.id; H2.V.tab = tab; }); } finally { W.use(A); W.cache.clear(); } };
  const r = T.R.find((x) => !x.dead && !x.old && !x.pub && Object.keys(x.kn).some((k) => x.ab.indexOf(+k) < 0 && P(+k) && !P(+k).d && !P(+k).aw)); // a story still told in whispers (a windfall is out from the start, S3-A)
  if (!r) bad('no rumor with a listener to test');
  else {
    const q = P(+Object.keys(r.kn).find((k) => r.ab.indexOf(+k) < 0 && P(+k) && !P(+k).d && !P(+k).aw)), no0 = r.no, dq0 = r.dq, hadNo = 'no' in r, hadDq = 'dq' in r;
    try {
      r.no = Object.assign({}, no0 || {}); r.no[q.id] = 1; if (r.dq) { r.dq = Object.assign({}, dq0); delete r.dq[q.id]; }
      const d = txt2(page(q, 'mind')); if (!/[Ww]on’t believe it/.test(d)) bad(ST.full(q) + '’s Details do not say Won’t believe it');
      V.arg = r.i; const rh = txt2(UI.rumor(A)); drawn++; if (!/believe it/.test(rh)) bad('the rumor page lists nobody who won’t believe it'); if (BAD.test(rh)) bad('the rumor page reads wrong');
      r.no = Object.assign({}, no0 || {}); delete r.no[q.id]; r.dq = Object.assign({}, dq0 || {}); r.dq[q.id] = 1; // (q may be one who already won't believe it)
      if (!/Doubts it/.test(txt2(page(q, 'mind')))) bad(ST.full(q) + '’s Details do not say Doubts it');
    } finally { r.no = no0; r.dq = dq0; if (!hadNo) delete r.no; if (!hadDq) delete r.dq; }
  }
  const p = T.live.map(P).find((x) => ST.age(x, T.day) >= 30 && !x.ill && !(x.grief > 60) && x.mdh && x.mdh.length >= 6 && HH(x));
  if (!p) bad('nobody with a mood line to test');
  else {
    const md0 = p.md, mdh0 = p.mdh, sx0 = p.sx, n0 = p.n.slice();
    try {
      p.md = -70; p.mdh = mdh0.slice(0, -3) + 'GGG'; p.n = [90, 90, 90, 90, 90];
      if (/^(Content|Doing fine)$/.test(ST.moodOf(p).word)) bad(ST.full(p) + ' with a mood of -70 is ' + ST.moodOf(p).word);
      if (/^(Content|Doing fine|Newlywed|Engaged|Tired, happy)$/.test(W.mood(p).word)) bad(ST.full(p) + ' with a mood of -70 reads ' + W.mood(p).word);
      if (ST.Z) { ST.Z.clear(); const dy = ST.Z.day(T, p, T.day), m = ST.Z.CHECK.day(T, dy); if (m) bad(ST.full(p) + ': ' + m); const yd = ST.Z.day(T, p, T.day - 1); if ((yd.blocks || []).some((b) => /cheerful/.test(b.mood || ''))) bad(ST.full(p) + ' was cheerful yesterday in a month of mood -76'); ST.Z.clear(); }
      p.sx = 75;
      const now = txt2(page(p, 'now'));
      if (!/The last (two years|year|few months)/.test(now) || !/Lower than usual since/.test(now)) bad(ST.full(p) + '’s Now tab has no mood line saying lower than usual');
      if (!/Under a lot of strain/.test(now)) bad(ST.full(p) + '’s Now tab does not show the strain');
      if (BAD.test(now)) bad('the Now tab reads wrong: ' + now.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]);
    } finally { p.md = md0; p.mdh = mdh0; p.sx = sx0; p.n = n0; if (ST.Z) ST.Z.clear(); W.cache.clear(); }
  }
  // The new kinds read whole, with Grown-up content on and off.
  const L = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25), shop = T.L.find((l) => l.biz && !l.biz.closed && l.k !== 'mill');
  const evs = [{ k: 'defend', w: [L[0].id, L[1].id, L[2].id], x: { r: 0 } }, { k: 'outburst', w: [L[0].id], x: { seat: 1 } }, { k: 'outburst', w: [L[1].id], x: { seat: 0 } }, { k: 'brokedown', w: [L[0].id], x: { s: 1 } },
    { k: 'binge', w: [L[0].id] }, { k: 'walkedoff', w: [L[0].id], p: shop ? shop.i : -1, x: { role: 'clerk', yrs: 6 } }, { k: 'confessed', w: [L[0].id, L[1].id], m: 3, x: { k: 'affair', r: 0 } }, { k: 'confessed', w: [L[0].id], m: 3, x: { k: 'theft', r: 0 } }];
  const soft0 = W.softOn;
  [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: T.eid + 60000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e);
    try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); if (e.m >= 3 && !W.headline(e)) bad(e.k + ' has no headline'); if (!ST.CATMAP[e.k]) bad(e.k + ' has no group'); } finally { T.E.pop(); delete T.ei[e.i]; } }); });
  W.softOn = soft0;
  if (ST.pack() !== before) bad('the S2-A checks changed the town');
  console.log('S2-A: who believes it, the mood line, a low mood never Content, strain under Only you know, ' + evs.length + ' new lines checked.');
}
// S2-B (R11, R12, R13, D14): Still grieving on the Now tab, a low stretch under Only you know with the mood word Low,
// Why she's like this under Details, the diary on the date of a death, and the new kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S2-B: ' + w); }, W = ST.W, before = ST.pack(), X = ST.X;
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const page = (p, tab) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw('s2b ' + tab, () => UI.person(H2.A), () => { H2.V.arg = p.id; H2.V.tab = tab; }); } finally { W.use(A); W.cache.clear(); } };
  const L = T.live.map(P).filter((x) => ST.age(x, T.day) >= 30 && HH(x) && !x.ill), dead = T.P.find((x) => x.d && x.bur && x.dEv && T.ei[x.dEv] && x.d < T.day - 800);
  const p = L[0], q = L[1];
  if (!p || !dead) bad('nobody to test');
  else {
    const keep = JSON.stringify({ gl: p.gl, grief: p.grief, low: p.low, lw: p.lw, why: p.why, chg: p.chg, mem: p.mem, t: p.t, md: p.md });
    try {
      // A loss of two years ago, carried deep, on the date it happened.
      p.gl = [[dead.id, 180, dead.d, 'love']]; p.grief = 180; ST.K(T).doy = null;
      const now = txt2(page(p, 'now'));
      if (!/Still grieving/.test(now) || now.indexOf(dead.fn) < 0) bad(ST.full(p) + '’s Now tab does not say Still grieving ' + dead.fn);
      if (BAD.test(now)) bad('the Now tab reads wrong: ' + now.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]);
      let day = T.day; while (ST.doyKey(day) !== ST.doyKey(dead.d) || day - dead.d < 300) day--;
      const dy = ST.diary(p, day, { day: day, hour: 23 }).map((x) => x.t).join(' ');
      if (!/today since/.test(dy)) bad(ST.full(p) + '’s diary on the day ' + dead.fn + ' died says nothing of it: ' + dy.slice(0, 120));
      if (!ST.annivOn(p, day) || ST.whereIs(p, day, 17).act !== 'at the grave') bad(ST.full(p) + ' is not at the grave on the date: ' + ST.whereIs(p, day, 17).act);
      // A low stretch: Only you know, how bad and since when; the mood word is Low.
      p.gl = null; p.grief = 0; ST.K(T).doy = null; p.low = T.day - 200; p.lw = 2;
      const now2 = txt2(page(p, 'now'));
      if (!/In a bad low stretch since/.test(now2) || !/Low since/.test(now2) || /more up than down/.test(now2)) bad(ST.full(p) + '’s Now tab does not show the low stretch');
      if (ST.moodOf(p).word !== 'Low') bad(ST.full(p) + ' in a low stretch reads ' + ST.moodOf(p).word);
      // Changed by, and a fear: under Details, with the event to tap.
      p.low = 0; p.lw = 0;
      const ce = T.E.find((e) => e.k === 'death' && e.w[0] !== p.id && T.ei[e.i]);
      p.chg = null; p.t[ST.D.TR.temper] = Math.max(p.t[ST.D.TR.temper], 50); X.shift(p, ST.D.TR.temper, -6, ce.i); // (alone: someone already changed three ways shows those first)
      const fl = T.E.find((e) => e.k === 'crash' || e.k === 'fire' || e.k === 'flood' || e.k === 'millaccident');
      if (fl) { p.mem = (p.mem || []).concat([[fl.i, -3, T.day - 7]]); if (ST.K(T).fear) delete ST.K(T).fear[p.id]; }
      const det = txt2(page(p, 'mind'));
      if (!/like this/.test(det) || !/[Cc]almer after/.test(det)) bad(ST.full(p) + '’s Details do not say why ' + ST.pro(p, 'he') + '’s like this: ' + (det.match(/like this.{0,80}/) || [''])[0]);
      if (fl && !/Afraid o[fn]/.test(det)) bad(ST.full(p) + '’s Details name no fear after ' + fl.k);
      if (BAD.test(det)) bad('the Details tab reads wrong');
    } finally { Object.assign(p, JSON.parse(keep)); if (p.gl == null) p.gl = null; ST.K(T).doy = null; ST.K(T).fear = null; W.cache.clear(); }
  }
  // The new kinds read whole, with Grown-up content on and off.
  const evs = [{ k: 'anniv', w: [p.id, dead ? dead.id : q.id], m: 1, x: { n: 3 } }, { k: 'anniv', w: [p.id, q.id], m: 1, x: { n: 1 } }, { k: 'lifted', w: [p.id] },
    { k: 'hospital', w: [p.id], x: { s: 1 } }].concat(['doctor', 'pastor', 'outing', 'drink'].map((h) => ({ k: 'noticed', w: [q.id, p.id], x: { s: 1, help: h } })));
  const soft0 = W.softOn;
  [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: T.eid + 61000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e);
    try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); } finally { T.E.pop(); delete T.ei[e.i]; } }); });
  W.softOn = soft0;
  if (ST.pack() !== before) bad('the S2-B checks changed the town');
  console.log('S2-B: still grieving, the date in the diary and at the grave, a low stretch read Low, why they are like this, ' + evs.length + ' new lines checked.');
}
// S2-C (R43, D9, D24): the pills under Only you know, the true cause of a death the town was told was the heart, On his
// mind, how two people talk (a couple whose love fell below 30 loses the pet name, strangers 30 years apart are formal),
// and the new kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S2-C: ' + w); }, W = ST.W, before = ST.pack(), Z = ST.Z;
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const page = (p, tab) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw('s2c ' + tab, () => UI.person(H2.A), () => { H2.V.arg = p.id; H2.V.tab = tab; }); } finally { W.use(A); W.cache.clear(); } };
  const evPage = (e) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw('s2c event', () => UI.event(H2.A), () => { H2.V.arg = e.i; }); } finally { W.use(A); W.cache.clear(); } };
  const wNow = (x) => { if (ST.K(T).wor) delete ST.K(T).wor[x.id]; return ST.worry(x); }; // (this week's, not one kept from before the tests above)
  const L = T.live.map(P).filter((x) => ST.age(x, T.day) >= 30 && ST.age(x, T.day) < 60 && HH(x) && !x.ill && !x.pill && !/^(layoff|sick|grief|strain)$/.test((wNow(x) || {}).k)), p = L[0], q = L[1]; // (a layoff, someone ill at home or a deep grief weighs more than the pills)
  const inj = T.E.find((e) => e.k === 'hurt' && T.ei[e.i]) || T.E.find((e) => e.k === 'moment' && T.ei[e.i]);
  if (!p || !inj) bad('nobody to test');
  else {
    const keep = JSON.stringify({ pill: p.pill, why: p.why });
    const fake = { i: T.eid + 62000, k: 'painpills', w: [p.id], d: T.day - 400, h: 12, m: 2, c: [inj.i], x: { s: 1 } };
    T.ei[fake.i] = fake; T.E.push(fake);
    try {
      p.pill = 2; p.why.pills = fake.i; if (ST.K(T).wor) delete ST.K(T).wor[p.id];
      const now = txt2(page(p, 'now'));
      if (!/more of the pills/.test(now)) bad(ST.full(p) + '’s Now tab does not show the pills: ' + now.slice(0, 200));
      const wo = W.worry(p); if (!wo || !/The pills, and whether anyone has noticed/.test(wo.text) || (/On (his|her) mind/.test(now) && !/The pills, and whether anyone has noticed/.test(now))) bad(ST.full(p) + '’s Now tab does not say the pills are on ' + ST.pro(p, 'his') + ' mind' + (process.env.DBG ? JSON.stringify(wo) + ST.worry(p).k : ''));
      if (BAD.test(now)) bad('the Now tab reads wrong: ' + now.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0]);
      // A death told as the heart: the true cause under Only you know on its page.
      const dd = { i: T.eid + 62001, k: 'death', w: [q.id], d: T.day - 3, h: 2, m: 3, c: [fake.i], x: { c: 'a heart attack', a: 44, od: 1 } };
      T.ei[dd.i] = dd; T.E.push(dd);
      try { const ep = txt2(evPage(dd)); if (!/It wasn’t the heart/.test(ep) || !/Only you know/.test(ep)) bad('a hidden overdose’s page does not show the true cause'); dd.x.od = 2; dd.x.c = 'an overdose'; dd.x.first = 1; if (!/first overdose death/.test(W.headline(dd))) bad('the first public overdose has no headline of its own: ' + W.headline(dd)); W.softOn = true; if (/overdose/.test(ST.text(dd) + W.headline(dd))) bad('Grown-up content off still says overdose: ' + ST.text(dd)); W.softOn = false; }
      finally { T.E.pop(); delete T.ei[dd.i]; W.softOn = false; }
    } finally { T.E.pop(); delete T.ei[fake.i]; Object.assign(p, JSON.parse(keep)); if (ST.K(T).wor) delete ST.K(T).wor[p.id]; W.cache.clear(); }
  }
  // Most grown-ups have something on their mind, in words that read whole.
  { const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 18 && !x.aw), ws = ad.map((x) => W.worry(x)).filter(Boolean);
    if (ws.length < ad.length * 0.5) bad('only ' + ws.length + ' of ' + ad.length + ' grown-ups have something on their mind');
    ws.forEach((w) => { if (!w.text || BAD.test(w.text) || /undefined|NaN|null/.test(w.text)) bad('a worry reads “' + w.text + '”'); }); }
  // How they talk: a couple in love has a pet name, which goes when love falls under 30; strangers 30 years apart are formal.
  if (Z && Z.register) {
    const cp = T.live.map(P).find((x) => x.sp >= 0 && !x.sep && P(x.sp) && !P(x.sp).d && x.r[x.sp] && ST.age(x, T.day) > 25);
    if (!cp) bad('no couple to test');
    else { const r = cp.r[cp.sp], a0 = r[0]; try { r[0] = 80; const g = Z.register(cp, P(cp.sp), T.day); if (g.k !== 'tender' || !g.pet) bad('a couple in love has no pet name: ' + JSON.stringify(g)); if (!/How they talk/.test(ST.tieStory(cp, P(cp.sp), A.now()).lines.map((l) => l.t).join(' '))) bad('the tie story has no How they talk');
      r[0] = 20; const g2 = Z.register(cp, P(cp.sp), T.day); if (g2.pet || g2.k === 'tender') bad('a couple whose love fell under 30 keeps the pet name: ' + JSON.stringify(g2)); if (/Hon|Babe|Sweetheart|Sugar/.test(Z.regLine(cp, P(cp.sp), g2))) bad('the cold couple still says ' + Z.regLine(cp, P(cp.sp), g2)); } finally { r[0] = a0; } }
    const L2 = T.live.map(P), yo = L2.find((x) => ST.age(x, T.day) >= 18 && ST.age(x, T.day) < 30), old = yo && L2.find((x) => x.b < yo.b - 30 * 365.25 && !ST.kin(yo, x) && !(yo.r[x.id] && yo.r[x.id][1] >= 40));
    if (!old) bad('no strangers 30 years apart');
    else { const g = Z.register(yo, old, T.day); if (g.k !== 'formal' || !/^(Mr\.|Mrs\.|Miss) /.test(g.call)) bad(ST.full(yo) + ' talks to ' + ST.full(old) + ' as ' + JSON.stringify(g)); if (!/^Morning, (Mr\.|Mrs\.|Miss) /.test(Z.regLine(yo, old, g))) bad('the formal line reads ' + Z.regLine(yo, old, g)); }
  }
  // A pet name or Mr. Eads in front of a line keeps the capital of a name after it ("Hon. Jack called Sunday.").
  if (Z && Z.register) {
    const L3 = T.live.map(P).filter((x) => ST.age(x, T.day) >= 18), fns = {}; T.P.forEach((x) => { fns[x.fn] = 1; }); let low = 0, seen = 0;
    // Listening in marks a talk heard and warms the tie the first time: only pairs who know each other, each talk marked
    // heard already, and the heard list put back after.
    const had = 'heard' in T, hd0 = T.heard, nw = A.now(); T.heard = Object.assign({}, hd0 || {});
    try {
    for (let i = 0; i + 1 < L3.length && i < 240; i++) { const a = L3[i], b = a.sp >= 0 && P(a.sp) && !P(a.sp).d ? P(a.sp) : L3[i + 1]; if (!a.r[b.id] || !b.r[a.id]) continue; T.heard[Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id) + ':' + nw.day] = T.day; for (let n = 0; n < 3; n++) { const t = ST.talk(a, b, nw, n); (t.lines || []).forEach((l) => { const m = /^(?:Hon|Babe|Sweetheart|Darlin’|Sugar|Love|M(?:r|rs|iss)\. \S+|Mom|Dad|[A-Z][a-z]+), ([a-z][a-z’]*)/.exec(l.t || ''); seen++; if (m && !/^(will|may|rose|faith|hope|grace|june|art|bill|joy|mark|dawn|sue|frank|patience|sunny|ray|guy|max|chuck|pat|dean|gene|earl|lee|don|carol|amber|ruby|pearl|holly|ivy|summer|autumn|april|august|mercy|wade|chase|hunter|cash|clay|dale|glen|grant|lance|miles|rich|rod|rusty|skip|buck|bud)$/.test(m[1]) && fns[m[1].charAt(0).toUpperCase() + m[1].slice(1)]) { low++; if (low < 3) bad('a name lost its capital: “' + l.t + '”'); } }); } }
    } finally { if (had) T.heard = hd0; else delete T.heard; }
    if (!seen) bad('no talk to check');
  }
  // The new kinds read whole, with Grown-up content on and off.
  const tl = T.L.find((l) => l.k === 'trailer');
  const evs = [{ k: 'painpills', w: [p.id], x: { s: 1 } }, { k: 'clean', w: [p.id], x: { s: 1 } }, { k: 'cook', w: [p.id], p: tl ? tl.i : -1, x: { s: 1 } }, { k: 'trailerfire', w: [p.id], p: tl ? tl.i : -1, m: 3, x: { cause: 'a meth lab' } },
    { k: 'trailerfire', w: [p.id], p: tl ? tl.i : -1, m: 3, x: { cause: 'a meth lab', saved: 1 } }, { k: 'noticed', w: [q.id, p.id], x: { s: 1, help: 'doctor', pill: 1 } }];
  const soft0 = W.softOn;
  [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: T.eid + 61000, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e);
    try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); if (!ST.CATMAP[e.k]) bad(e.k + ' has no group'); if (!adult && /meth/.test(t)) bad(e.k + ' says meth with Grown-up content off');
      const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); } finally { T.E.pop(); delete T.ei[e.i]; } }); });
  W.softOn = soft0;
  if (ST.pack() !== before) bad('the S2-C checks changed the town');
  console.log('S2-C: the pills and the true cause under Only you know, on their mind, how two people talk, ' + evs.length + ' new lines checked.');
}
// S3-A (R26, R36, R57): the family name under a name and on the Town tab, People by the name born with, money sent
// home on a house's page and the household's, the parents' help on the Story tab, the money card in Catch up, the new
// kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S3-A: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const page = (p, tab) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw('s3a ' + tab, () => UI.person(H2.A), () => { H2.V.arg = p.id; H2.V.tab = tab; }); } finally { W.use(A); W.cache.clear(); } };
  const drawIt = (name, fn, set) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25 && HH(x) && T.fam && T.fam[x.bn]);
  const p = ad[0], q = ad.find((x) => x.hh !== (p && p.hh) && HH(x) && HH(x).pl >= 0);
  if (!T.fam || !p || !q) bad('no family names to test');
  else {
    const f = T.fam[p.bn], s0 = f.s;
    try {
      f.s = 30; let now = txt2(page(p, 'now'));
      if (!new RegExp('The ' + p.bn + ' name: well thought of').test(now)) bad(ST.full(p) + '’s page does not say the ' + p.bn + ' name is well thought of');
      f.s = -30; now = txt2(page(p, 'now'));
      if (!new RegExp('The ' + p.bn + ' name: a hard name').test(now)) bad(ST.full(p) + '’s page does not say the ' + p.bn + ' name is a hard name');
      f.s = -60; // (the hardest name in town: S4-C's towns may hold another name under -30)
      const town = txt2(drawIt('s3a town', (A2) => UI.more(A2)));
      if (!/Family names/.test(town) || town.indexOf('The ' + p.bn + ' name') < 0) bad('the Town tab’s Family names does not list the ' + p.bn + ' name');
      if (BAD.test(town)) bad('the Town tab reads wrong');
      const ppl = drawIt('s3a people', (A2) => UI.people(A2), (V2) => { V2.pf = 'g:fam:' + p.bn; V2.pseg = 'people'; });
      const others = T.live.map(P).filter((x) => x.bn !== p.bn && ST.age(x, T.day) >= 18).slice(0, 40);
      if (ppl.indexOf(ST.full(p)) < 0 && ppl.indexOf(p.fn) < 0) bad('People filtered to the ' + p.bn + ' name does not list ' + ST.full(p));
      if (others.some((x) => ppl.indexOf('data-arg="' + x.id + '"') >= 0 && x.bn !== p.bn)) bad('People filtered to the ' + p.bn + ' name lists someone born with another name');
      if (!/Born a /.test(txt2(ppl))) bad('People filtered to a family name has no chip saying so');
    } finally { f.s = s0; W.cache.clear(); }
    // Money sent home: the sender's house and household page say how much; the parents' household page says from whom.
    const hq = HH(q), hp = HH(p), keep = JSON.stringify({ rem: hq.rem, remTo: hq.remTo });
    try {
      hq.rem = 150; hq.remTo = hp.i;
      const pl = txt2(drawIt('s3a place', (A2) => WP(A2), (V2) => { V2.arg = hq.pl; }));
      if (!/Sends home \$[\d,]+ a month/.test(pl)) bad('the house of a household sending money home does not say so: ' + pl.slice(0, 160));
      const hh = txt2(drawIt('s3a hh', (A2) => UI.hh(A2), (V2) => { V2.arg = hq.i; }));
      if (!/Sends home \$[\d,]+ a month/.test(hh)) bad('the household page does not say it sends money home');
      const hh2 = txt2(drawIt('s3a hh2', (A2) => UI.hh(A2), (V2) => { V2.arg = hp.i; }));
      if (!/Gets \$[\d,]+ a month from/.test(hh2)) bad('the parents’ household page does not say who sends money');
    } finally { const k = JSON.parse(keep); if (k.rem == null) { delete hq.rem; delete hq.remTo; } else Object.assign(hq, k); }
    // The parents' help on the Story tab.
    // (The first of them whose Story shows it, else the first: a long life shows its later chapters first.)
    const kids3 = T.live.map(P).filter((x) => x.why && x.why.gift != null && T.ei[x.why.gift]), kid = kids3.find((x) => /helped with the first place/.test(txt2(page(x, 'life')))) || kids3[0];
    if (!kid) bad('nobody in the test town was helped with a first place');
    else if (!/helped with the first place/.test(txt2(page(kid, 'life')))) bad(ST.full(kid) + '’s Story tab does not show the help with the first place');
  }
  // The new kinds read whole, a windfall's headline, and the money card in Catch up with Roger's line.
  const farm = T.L.find((l) => l.k === 'farm'), ml = T.L[T.millId];
  const evs = [{ k: 'gift', w: [p.id], x: { amt: 2400 } }, { k: 'sendhome', w: [p.id], x: { amt: 150 } }, { k: 'windfall', w: [p.id], m: 3, x: { k: 'ticket', amt: 40000 } },
    { k: 'windfall', w: [p.id], m: 3, x: { k: 'inherit', amt: 60000, from: 'Aunt Opal in Ohio' } }, { k: 'windfall', w: [p.id], m: 3, p: farm ? farm.i : -1, x: { k: 'gravel', amt: 90000 } },
    { k: 'askedmoney', w: [p.id, q.id], x: { amt: 0 } }, { k: 'askedmoney', w: [p.id, q.id], x: { amt: 1600 } }, { k: 'brokeagain', w: [p.id] }, { k: 'keptit', w: [p.id], p: HH(p).pl, x: { k: 'house', amt: 30000 } },
    { k: 'keptit', w: [p.id], x: { k: 'bank' } }, { k: 'spared', w: [q.id], p: ml ? ml.i : -1, x: { dead: p.id } }, { k: 'livedown', w: [p.id], m: 3, x: { ln: p.bn } }];
  const made = [];
  evs.forEach((o) => { const e = Object.assign({ i: T.eid + 63000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.m >= 3 && (!W.headline(e) || /undefined|NaN/.test(W.headline(e)) || W.headline(e) === t)) bad(e.k + ' has no headline of its own: ' + W.headline(e));
      const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
    });
    const wf = made.filter((e) => e.k === 'windfall' || e.k === 'brokeagain'), items = W.groupNews(wf, []), card = items.find((x) => x.kind === 'money');
    if (!card) bad('two windfalls do not share a money card in Catch up');
    else if (!/next round|lucky|Money|Good news and bad|Money troubles|Not everybody/.test(W.catchSay(card, 0).text)) bad('Roger’s line over the money card reads “' + W.catchSay(card, 0).text + '”');
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S3-A checks changed the town');
  console.log('S3-A: the family name on a page, the Town tab and People, money sent home, the help with a first place, the money card, ' + evs.length + ' new lines checked.');
}
// S3-B (R47, R48, R49, I35): a house's price and worth, whose it is, the bank's page, a landlord's line, the household's
// rent and what is owed, the new kinds' words, and the money card in Catch up.
{
  const bad = (w) => { fails++; console.log('FAIL S3-B: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const drawIt = (name, fn, set) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const place = (l) => txt2(drawIt('s3b place', (A2) => WP(A2), (V2) => { V2.arg = l.i; }));
  // (A purchase the family living there made: a house shows only its holder's own purchase, S3 review.)
  const own = T.H.find((h) => !h.gone && h.m.length && h.own && h.pl >= 0 && T.L[h.pl].k === 'home' && (() => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.p === h.pl && ['boughthome', 'builthome', 'boughtrent', 'keptit'].indexOf(e.k) >= 0 && e.x && (e.x.price || e.x.amt)) return e.w.some((id) => h.m.indexOf(id) >= 0) && (e.k === 'boughthome' || e.k === 'builthome'); } return false; })());
  if (!T.bank || !T.BL) bad('the test town has no bank');
  if (!own) bad('no household in the test town bought its house with a price on record');
  else {
    const pg = place(T.L[own.pl]);
    if (!/(Bought|Built) in \d{4} for \$[\d,]+ · worth about \$[\d,]+ now/.test(pg)) bad('a bought house does not say when, for how much and its worth: ' + pg.slice(0, 200));
    if (!/Owned by/.test(pg)) bad('an owned house does not say who owns it');
    if (BAD.test(pg)) bad('a house page reads wrong');
  }
  // A rented house with a landlord here: the house, the landlord's page and the household's page name them.
  const ren = T.H.find((h) => !h.gone && h.m.length && !h.own && h.pl >= 0 && T.L[h.pl].k === 'home');
  const lordH = T.H.find((h) => !h.gone && h.m.length && h.own && ST.adults(h).length && (!ren || h.i !== ren.i));
  if (!ren || !lordH) bad('no renter and landlord to test');
  else {
    const l = T.L[ren.pl], keep = JSON.stringify({ lord: l.lord, lp: l.lp, ow: l.ow }), boss = ST.adults(lordH)[0];
    try {
      l.lord = lordH.i; l.lp = boss.id; l.ow = lordH.i; W.cache.clear();
      const pg = place(l);
      if (pg.indexOf('Rented from') < 0 || pg.indexOf(ST.full(boss)) < 0) bad('a rented house does not name its landlord: ' + pg.slice(0, 200));
      const hh = txt2(drawIt('s3b hh', (A2) => UI.hh(A2), (V2) => { V2.arg = ren.i; }));
      if (hh.indexOf('Rent goes to') < 0 || hh.indexOf(ST.full(boss)) < 0) bad('the renters’ household page does not say where the rent goes');
      const ll = W.landlord(boss); if (!ll || !/^Owns ((two|three|four|five|six|seven|eight|nine|ten|\d+) houses (on |around town)|a house on .* and rents it out$)/.test(ll)) bad('the landlord line reads “' + ll + '”');
      const pp = txt2(drawIt('s3b person', (A2) => UI.person(A2), (V2) => { V2.arg = boss.id; V2.tab = 'now'; }));
      if (pp.indexOf(ll) < 0) bad(ST.full(boss) + '’s page does not say “' + ll + '”');
      l.lord = -2; W.cache.clear();
      if (place(l).indexOf('Rented from') < 0 || !/Rented from\s+the bank/.test(place(l))) bad('a house rented from the bank does not say so');
    } finally { const k0 = JSON.parse(keep); ['lord', 'lp', 'ow'].forEach((k) => { if (k in k0) l[k] = k0[k]; else delete l[k]; }); W.cache.clear(); }
  }
  const bk = T.L.find((l) => l.k === 'bank' && l.biz && !l.biz.closed);
  if (bk) { const pg = place(bk); if (!/(decides who gets a loan|Loans are decided in Milford|the loans are decided by a form now)\. The bank holds/.test(pg)) bad('the bank’s page does not say who decides or how many loans it holds: ' + pg.slice(0, 200)); }
  // The new kinds read whole, with a group and a diary line; evicted has a headline of its own; the money card.
  const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25 && HH(x) && HH(x).pl >= 0), p = ad[0], q = ad[1], mgr = ST.X.bankMgr();
  const home = HH(p).pl, evs = [
    { k: 'loandenied', w: mgr >= 0 ? [p.id, mgr] : [p.id], x: { for: 'house', amt: 20000 } }, { k: 'loandenied', w: mgr >= 0 ? [p.id, mgr] : [p.id], x: { for: 'college', amt: 9000 } },
    { k: 'loandenied', w: [p.id], x: { for: 'shop', amt: 6000 } }, { k: 'boughtrent', w: [p.id], p: home, x: { price: 30000 } },
    { k: 'evicted', w: [q.id, p.id], m: 3, p: home }, { k: 'underwater', w: [p.id], p: home },
    { k: 'boughthome', w: [p.id], p: home, x: { price: 42000 } }, { k: 'boughthome', w: [p.id], p: home, x: { price: 42000, rent: 1 } }, { k: 'movedout', w: [p.id], p: home, x: { nr: q.id } }];
  const made = [];
  evs.forEach((o) => { const e = Object.assign({ i: T.eid + 64000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.m >= 3 && (!W.headline(e) || /undefined|NaN/.test(W.headline(e)) || W.headline(e) === t)) bad(e.k + ' has no headline of its own: ' + W.headline(e));
      const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
    });
    if (!/\$[\d,]+/.test(ST.text(made[6]))) bad('a purchase does not say its price: ' + ST.text(made[6]));
    if (!/had been renting/.test(ST.text(made[7]))) bad('buying the house they rent reads “' + ST.text(made[7]) + '”');
    const mm = made.filter((e) => ['loandenied', 'boughtrent', 'evicted', 'underwater'].indexOf(e.k) >= 0), items = W.groupNews(mm, []), card = items.find((x) => x.kind === 'money');
    if (!card) bad('the bank’s and the houses’ news has no money card in Catch up');
    else { const say = W.catchSay(card, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger’s line over the money card reads “' + say + '”'); }
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S3-B checks changed the town');
  console.log('S3-B: a house’s price and worth, its owner or landlord, the bank’s page, a landlord’s houses, where the rent goes, ' + evs.length + ' new lines checked.');
}
// S3-C (R50, R51, R53, R56): a house's condition, its marks and the families who lived there with years, "the X place",
// Streets on the Town tab, worn streets dashed on the Map, and the new kinds' words, headlines and Roger's lines.
{
  const bad = (w) => { fails++; console.log('FAIL S3-C: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const drawIt = (name, fn, set) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const place = (l) => txt2(drawIt('s3c place', (A2) => WP(A2), (V2) => { V2.arg = l.i; }));
  if (!T.sts || !Object.keys(T.sts).length) bad('the test town has no streets');
  const homes = T.L.filter((l) => l.k === 'home' && l.hh.length && l.wy && l.wy.length >= 2);
  if (!homes.length) bad('no lived-in house with two families on record');
  const l = homes[0], keep = JSON.stringify({ mk: l.mk, cd: l.cd, wy: l.wy });
  try {
    const kid = T.P.find((p) => p && p.d && p.ln && (p.d - p.b) / 365.25 < 17);
    const ad = T.live.map(P).find((x) => ST.age(x, T.day) > 30);
    const de = T.E.find((e) => e.k === 'death' && kid && e.w[0] === kid.id) || T.E.find((e) => e.k === 'death');
    l.cd = 30; l.mk = [['fire', -1, T.day - 4000, -1], ['death', de ? de.i : -1, T.day - 2000, de ? de.w[0] : -1], ['heights', -1, T.day - 3000, [ad.id]]];
    const fam = l.wy[0][0];
    l.wy[0][1] = T.day - 30 * 365; l.wy[0][2] = T.day - 5 * 365; l.wy[l.wy.length - 1][1] = T.day - 5 * 365 + 3;
    const pg = place(l);
    if (pg.indexOf('This house') < 0) bad('a house’s page has no This house section');
    if (pg.indexOf('Needs work') < 0) bad('a house at 30 does not say Needs work');
    if (pg.indexOf('Pencil marks on the kitchen doorframe') < 0) bad('the pencil marks are not on the house’s page: ' + pg.slice(0, 300));
    if (de && !(pg.indexOf(ST.full(P(de.w[0])) + ' died here, ') >= 0)) bad('a death in the house does not read “Eleanor Hinkle died here, 1986”');
    if (!new RegExp(fam + ', \\d{4} to \\d{4}').test(pg)) bad('the families who lived there do not show their years: ' + pg.slice(pg.indexOf('Families'), pg.indexOf('Families') + 200));
    if (ST.plName(l) !== 'the ' + fam + ' place' && ST.longStay(l) === fam) bad('a house where the ' + fam + ' family lived 25 years is “' + ST.plName(l) + '”');
    if (!ST.darkMark(l)) bad('a death in the house is not a dark mark');
    const v0 = ST.X.value(Object.assign({}, l, { mk: null })), v1 = ST.X.value(l); if (!(v1 < v0)) bad('a dark mark does not take anything off the house: ' + v0 + ' / ' + v1);
    if (/undefined|NaN|\[object/.test(pg)) bad('the house’s page reads “undefined”');
  } finally { const k0 = JSON.parse(keep); ['mk', 'cd', 'wy'].forEach((k) => { if (k0[k] === undefined) delete l[k]; else l[k] = k0[k]; }); W.cache.clear(); }
  // Streets on the Town tab; a worn street dashed on the Map.
  const st0 = Object.keys(T.sts).filter((s) => s !== 'the county road')[0], cd0 = T.sts[st0].cd;
  try {
    T.sts[st0].cd = 12;
    const tw = txt2(drawIt('s3c town', (A2) => UI.more(A2)));
    if (tw.indexOf('Streets') < 0 || tw.indexOf(st0) < 0 || tw.indexOf('Full of potholes') < 0) bad('Streets on the Town tab does not list the worst street');
    const mp = drawIt('s3c map', (A2) => UI.map(A2));
    if (mp.indexOf('class="worn"') < 0) bad('a street full of potholes is not dashed on the Map');
  } finally { T.sts[st0].cd = cd0; W.cache.clear(); }
  // The new kinds read whole, in a group, with a headline for the news ones and a line from Roger.
  const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25 && HH(x) && HH(x).pl >= 0), p = ad[0], q = ad[1], home = HH(p).pl;
  const evs = [
    { k: 'rundown', w: [p.id], p: home, x: { st: T.L[home].st } }, { k: 'heightmarks', w: [p.id], p: home, x: { ln: q.ln, y0: 1971, y1: 1983, kept: 1 } }, { k: 'heightmarks', w: [p.id], p: home, x: { ln: q.ln, y0: 1990, y1: 1990, kept: 0 } },
    { k: 'repaved', w: [p.id], x: { st: 'Elm St', amt: 7000 } }, { k: 'repaved', w: [], x: { st: 'Elm St', amt: 7000 } }, { k: 'fishkill', w: [], m: 3, p: T.millId, x: { d: 70 } },
    { k: 'fined', w: [], m: 3, p: T.millId, x: { amt: 80000 } }, { k: 'settled', w: [q.id], x: { s: 1, amt: 30000 } }, { k: 'help', w: [p.id, q.id], m: 1, x: { k: 'house' } }];
  const made = [];
  evs.forEach((o) => { const e = Object.assign({ i: T.eid + 65000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.m >= 3 && (!W.headline(e) || /undefined|NaN/.test(W.headline(e)) || W.headline(e) === t)) bad(e.k + ' has no headline of its own: ' + W.headline(e));
      const fp = ST.diary(P(e.w[0] != null ? e.w[0] : p.id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      if (e.k !== 'help' && e.k !== 'settled') { const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”'); }
    });
    if (!/kids, 1971 to 1983\. They left them there\./.test(ST.text(made[1]))) bad('heightmarks reads “' + ST.text(made[1]) + '”');
    if (!/where .* lives\.$/.test(ST.text(made[3]))) bad('a street repaved where a council member lives reads “' + ST.text(made[3]) + '”');
    if (!/\$[\d,]+/.test(ST.text(made[6]))) bad('the fine does not say how much: ' + ST.text(made[6]));
    { const qh = HH(q), w0 = qh.why.settled; qh.why.settled = made[7].i; W.cache.clear();
      try { const pg = txt2(drawIt('s3c settled', (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = 'now'; })); if (!/settled with the mill over the creek in \d{4}/.test(pg)) bad('a family that settled with the mill has no Only you know card');
        if (!W.secretList({ day: T.day, hour: 12 }).some((x) => x.key === 'se' + q.id)) bad('the settlement is not in Only you know'); }
      finally { if (w0 == null) delete qh.why.settled; else qh.why.settled = w0; W.cache.clear(); } }
    if (!ST.TXTS || true) { const r = { k: 'house', ab: [p.id], v: [{ w: [p.id] }], x: { mk: 'death' } }; const rt = ST.rumorText(r, 0); if (!/moved into the house where somebody died/.test(rt)) bad('the house story reads “' + rt + '”'); }
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S3-C checks changed the town');
  console.log('S3-C: a house’s condition, marks and families with years, Streets on the Town tab, worn streets on the Map, ' + evs.length + ' new lines checked.');
}
// S4-A (R5, I22, I23, D97): tomorrow under the weather tile, the weather's lines on Today and the weather page, the plow's
// order and the Map's white streets, who stays home, and the new kinds' words, headlines and Roger's lines.
{
  const bad = (w) => { fails++; console.log('FAIL S4-A: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const drawIt = (name, fn, set, now) => { const H2 = DA.harness(ST, T, { quiet: true }); if (now) H2.A.now = () => now; W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const K = ST.K(T), fresh = () => { K.day = {}; K.wd = null; W.cache.clear(); };
  if (!T.wxn || T.wxn.d !== T.day + 1) bad('the town has no weather for tomorrow');
  if (!T.wxl || T.wxl.length < 30) bad('the town has no weather log');
  // Tomorrow on Today and first in the forecast, as it will be.
  { const now = { day: T.day, hour: 12, min: 0 }, tw = txt2(drawIt('s4a today', (A2) => UI.town(A2), null, now)), n = T.wxn;
    if (tw.indexOf('Tomorrow: ') < 0 || tw.indexOf(n.hi + '°') < 0) bad('the weather tile does not say tomorrow: ' + JSON.stringify(n));
    const f = ST.forecast(now, 3)[0]; if (!f || f.hi !== n.hi || f.lo !== n.lo || !f.sure) bad('the forecast’s tomorrow is not tomorrow’s weather: ' + JSON.stringify(f) + ' / ' + JSON.stringify(n));
    const wp = txt2(drawIt('s4a weather', (A2) => UI.weather(A2), null, now)); if (wp.indexOf('Tomorrow is sure') < 0 || wp.indexOf('The last two weeks') < 0) bad('the weather page has no sure tomorrow or last two weeks'); }
  // A snow day: the plow's order (his mother's street first when she lives here, Creek Rd last), the lines under the tile,
  // the Map's white streets before the plow comes.
  const keep = { wxl: T.wxl, wx: Object.assign({}, T.wx), flags: JSON.stringify({ out: T.flags.out, heat: T.flags.heat, shuts: T.flags.shuts }) };
  try {
    T.wxl = T.wxl.slice(0, -1) + 'S'; T.wx.k = 'snow'; T.wx.sf = 9; fresh();
    const o = ST.plowOrder(T, T.day);
    if (!o || o.ord.length < 4) bad('no plow order on a day of deep snow');
    else {
      const sts = o.ord.map((x) => x[0]); if (sts.indexOf('Creek Rd') >= 0 && sts[sts.length - 1] !== 'Creek Rd') bad('Creek Rd is not plowed last: ' + sts.join(', '));
      for (let i = 1; i < o.ord.length; i++) if (o.ord[i][1] < o.ord[i - 1][1]) bad('the plow goes back in time: ' + JSON.stringify(o.ord));
      const drv = o.drv >= 0 ? P(o.drv) : null, mo = drv ? drv.pa.map((id) => (id >= 0 ? P(id) : null)).find((q) => q && q.sex === 'f' && ST.here(q) && !q.d) : null;
      if (mo && HH(mo) && HH(mo).pl >= 0 && T.L[HH(mo).pl].st !== 'Creek Rd' && sts[0] !== T.L[HH(mo).pl].st) bad('the driver’s mother’s street is not first: ' + sts[0]);
      const early = W.wxNotes({ day: T.day, hour: 4, min: 0 }).find((x) => x.k === 'plow'), mid = W.wxNotes({ day: T.day, hour: o.ord[0][1], min: 0 }).find((x) => x.k === 'plow');
      if (!early || !/The plow is out/.test(early.t)) bad('no plow line before the plow reaches anyone: ' + JSON.stringify(early));
      if (o.ord.length > 1 && o.ord[o.ord.length - 1][1] > o.ord[0][1] && (!mid || !/plowed at .* still waiting\.$/.test(mid.t))) bad('the plow line midway reads “' + (mid && mid.t) + '”');
      const last = o.ord[o.ord.length - 1], mp = drawIt('s4a map', (A2) => UI.map(A2), null, { day: T.day, hour: 4, min: 0 });
      if (mp.indexOf('snowed') < 0) bad('no street is white on the Map before the plow comes');
      // Nobody on a street the plow has not reached is out at work.
      let n = 0; T.live.map(P).forEach((q) => { const h = HH(q); if (!h || h.pl < 0 || !q.job) return; const st = T.L[h.pl].st, at = ST.plowAt(st, T.day); if (!(at > 9)) return; const w = ST.whereIs(q, T.day, 8); if (w.pl !== h.pl && !(q.job.role === 'road crew')) bad(ST.full(q) + ' on ' + st + ' (plowed at ' + at + ') is out at 8: ' + w.act); n++; });
      if (!last) bad('no last street');
    }
    // The power out and a heat wave read under the tile.
    const st0 = T.L[HH(T.live.map(P).find((q) => HH(q) && HH(q).pl >= 0)).pl].st;
    T.flags.out = { sts: [st0], from: T.day, until: T.day + 1, ev: -1 }; T.flags.heat = { from: T.day - 2, ev: -1 }; fresh();
    const nt = W.wxNotes({ day: T.day, hour: 12, min: 0 }).map((x) => x.t).join(' | ');
    if (nt.indexOf('Power out on ' + st0) < 0) bad('the outage line reads “' + nt + '”');
    if (!/Three days over 95/.test(nt)) bad('the heat line reads “' + nt + '”');
  } finally { T.wxl = keep.wxl; Object.assign(T.wx, keep.wx); if (keep.wx.sf == null) delete T.wx.sf; const f = JSON.parse(keep.flags); ['out', 'heat', 'shuts'].forEach((k) => { if (f[k] === undefined) delete T.flags[k]; else T.flags[k] = f[k]; }); fresh(); }
  // Who stays home (I23): a new widow at ten, someone sick in bed.
  { const sick = T.live.map(P).find((q) => q.job && ST.age(q, T.day) > 25 && !q.ill && q.wid < 0 && !(q.kids.length && T.day - P(q.kids[q.kids.length - 1]).b < 30));
    if (sick) { const i0 = sick.ill; sick.ill = 'cancer'; fresh(); try { const w = ST.whereIs(sick, T.day, 10); if (w.act === 'working' || (sick.job && w.pl === sick.job.pl && w.pl !== HH(sick).pl)) bad('someone seriously ill is at work at ten'); } finally { sick.ill = i0; fresh(); } } }
  // The new kinds read whole, in a group, with a headline for the news ones and a line from Roger.
  const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25 && HH(x) && HH(x).pl >= 0), p = ad[0], q = ad[1], home = HH(p).pl;
  const evs = [
    { k: 'snowday', w: [], x: { n: 9 } }, { k: 'snowday', w: [], x: { n: 0, i: 1 } }, { k: 'icestorm', w: [] }, { k: 'outage', w: [], m: 3, x: { sts: ['Elm St', 'Maple St'], n: 2 } },
    { k: 'heatwave', w: [], x: { n: 4 } }, { k: 'shelter', w: [], x: { n: 7 } }, { k: 'heater', w: [p.id, q.id] }, { k: 'pothole', w: [], p: home, x: { st: T.L[home].st, b: 0, ln: p.ln } },
    { k: 'axle', w: [p.id], x: { st: T.L[home].st, amt: 500 } }, { k: 'plowedlast', w: [p.id, q.id], x: { st: 'Creek Rd', hr: 11 } }, { k: 'help', w: [p.id, q.id], m: 1, x: { k: 'heat' } },
    { k: 'game', w: [], x: { opp: 'Milford', us: 21, them: 14, home: 1, mv: 1, sn: 'S' } }];
  const made = [];
  evs.forEach((o) => { const e = Object.assign({ i: T.eid + 66000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, o); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.m >= 3 && (!W.headline(e) || /undefined|NaN/.test(W.headline(e)) || W.headline(e) === t)) bad(e.k + ' has no headline of its own: ' + W.headline(e));
      const fp = ST.diary(P(e.w[0] != null ? e.w[0] : p.id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(drawIt('s4a event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
    });
    if (!/moved to Saturday, played in the snow\.$/.test(ST.text(made[11]))) bad('a moved game reads “' + ST.text(made[11]) + '”');
    if (!/9 inches/.test(ST.text(made[0])) || !/ice/.test(ST.text(made[1]))) bad('the snow day reads “' + ST.text(made[0]) + '” / “' + ST.text(made[1]) + '”');
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S4-A checks changed the town');
  console.log('S4-A: tomorrow on Today and in the forecast, the plow’s order and the Map, the power out and the heat, who stays home, ' + evs.length + ' new lines checked.');
}
// S4-B (R6, R7, D2): the mill's shifts on the job line, the schedule, the day strip and a life in numbers; the carpool on
// the People tab; lit windows at three in the morning and why; the legend's second shift; the new kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S4-B: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const drawIt = (name, fn, set, now) => { const H2 = DA.harness(ST, T, { quiet: true }); if (now) H2.A.now = () => now; W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const K = ST.K(T), fresh = () => { K.day = {}; K.wd = null; W.cache.clear(); if (ST.Z && ST.Z.clear) ST.Z.clear(T); };
  const mill = T.L[T.millId], hands = mill && mill.biz && !mill.biz.closed ? mill.biz.staff.map(P).filter((q) => ST.SHIFTROLE[q.job.role]) : [];
  hands.forEach((q) => { if ([0, 1, 2].indexOf(q.job.sh || 0) < 0) bad(ST.full(q) + ' has shift ' + q.job.sh); });
  // A hand put on nights for the check: the job line, whereIs through a weekday, the strip, the schedule and a life in numbers.
  let nh = 0;
  const q = hands.find((x) => !x.ill && !x.d && !x.aw && !(ST.homeBound && ST.homeBound(x, T.day)) && !x.out && HH(x) && HH(x).pl >= 0);
  if (q) {
    const keep = { sh: q.job.sh, ss: q.job.ss };
    try {
      q.job.sh = 2; q.job.ss = T.day - 800; fresh();
      if (!/, nights$/.test(ST.jobLine(q))) bad('a night hand’s job line reads “' + ST.jobLine(q) + '”');
      let wd = T.day; while (ST.ymd(wd).dow !== 2) wd--; // a Tuesday gone by
      const at = (h) => ST.whereIs(q, wd, h);
      if (at(3).pl !== mill.i || at(23).pl !== mill.i) bad('a night hand is not at the mill at 3 and 11: ' + at(3).act + ' / ' + at(23).act);
      if (at(11).pl !== HH(q).pl || !/asleep/.test(at(11).act)) bad('a night hand is not asleep at home at 11: ' + at(11).act);
      if (ST.wage(q) <= 0 || Math.abs(ST.wage(q) / (q.job.sh = 0, ST.wage(q)) - 1.12) > 1e-9) bad('nights do not pay 12% more'); q.job.sh = 2;
      const d = ST.Z.day(T, q, wd); nh = d.blocks.length;
      if (!d.night) bad('the strip of a night hand on a Tuesday does not end at the night shift');
      if (!d.blocks.some((b) => b.pl === mill.i && b.from <= 4)) bad('the strip of a night hand does not start at the mill: ' + JSON.stringify(d.blocks.map((b) => [b.from, b.to, b.act])));
      if (!d.blocks.some((b) => b.act === 'asleep after the night shift')) bad('the strip of a night hand has no sleep after the shift');
      const sp = txt2(drawIt('s4b dayof', (A2) => UI.dayof(A2), (V2) => { V2.arg = q.id + ':' + wd; }));
      if (sp.indexOf('Home from the night shift') < 0) bad('the whole day of a night hand does not end with the night shift');
      const ln = ST.W.lifeNums(q, T.day).map((x) => x.t).join(' | '); if (!/of them on nights/.test(ln)) bad('a life in numbers does not count the nights: ' + ln);
      // The second shift: on at two, off at ten.
      q.job.sh = 1; fresh(); if (ST.whereIs(q, wd, 15).pl !== mill.i || ST.whereIs(q, wd, 10).pl === mill.i || ST.whereIs(q, wd, 21).pl !== mill.i) bad('a second-shift hand is not at the mill 2 to 10');
    } finally { q.job.sh = keep.sh; q.job.ss = keep.ss; if (keep.sh === undefined) delete q.job.sh; if (keep.ss === undefined) delete q.job.ss; fresh(); }
  } else console.log('note: no mill hand to test');
  // The carpool on the People tab and in the tie story.
  const cm = T.live.map(P).filter((x) => x.st === 'commute' && x.com && HH(x));
  if (cm.length >= 2) {
    const a = cm[0], b = cm[1], k = [a.cp, b.cp, a.com.town, b.com.town];
    try { a.cp = b.id; b.cp = a.id; b.com.town = a.com.town;
      const pg = txt2(drawIt('s4b people', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'ties'; }));
      if (pg.indexOf('Rides to work with') < 0) bad('the People tab has no “Rides to work with”');
      const t = []; ST.tieMore(a, b, { day: T.day, hour: 12 }, null, (x) => t.push(x)); if (!t.some((x) => /drive to .* together every weekday/.test(x))) bad('the tie story has no carpool: ' + t.join(' | '));
      if (ST.fuelBill(HH(a), T.day) <= 0) bad('a commuter’s house pays no gas');
    } finally { a.cp = k[0]; b.cp = k[1]; a.com.town = k[2]; b.com.town = k[3]; }
  } else console.log('note: fewer than two commuters to test the carpool');
  // Three in the morning: a baby in a house lights its window, and the place sheet says why.
  // (Neither parent at work in the night: the one whose turn it is would be at the mill, the bar or on patrol.)
  const nightJob = (x) => !!x && !!x.job && (x.job.sh === 2 || /^(bar|police|farm)$/.test(T.L[x.job.pl].k));
  { const fam = T.live.map(P).find((x) => ST.age(x, T.day) > 20 && ST.age(x, T.day) < 40 && x.kids.length && HH(x) && HH(x).pl >= 0 && x.hh === P(x.kids[x.kids.length - 1]).hh && !nightJob(x) && !(x.sp >= 0 && nightJob(P(x.sp))));
    if (fam) {
      const kid = P(fam.kids[fam.kids.length - 1]), b0 = kid.b;
      try { kid.b = T.day - 100; fresh();
        const lit = UI.litHomes({ day: T.day, hour: 3, min: 0 }); if (!lit[HH(fam).pl]) bad('no light on at three in a house with a new baby');
        const mp = drawIt('s4b map', (A2) => UI.map(A2), null, { day: T.day, hour: 3, min: 0 }); if (mp.indexOf('class="lit"') < 0 || mp.indexOf('someone is up') < 0) bad('the Map at three shows no lit window and no key for it');
        const sh = txt2(UI.placeSheet(Object.assign({}, A, { now: () => ({ day: T.day, hour: 3, min: 0 }) }), T.L[HH(fam).pl])); if (!/with the baby|baby is up/.test(sh)) bad('the place sheet at three does not say who is up: ' + sh.slice(0, 200));
        if (!ST.awake(T, T.day, 3).length) bad('nobody is awake at three');
        // The one up is not listed as asleep (S4 review): the snapshot and the line under their name agree with the light.
        const up = ST.awake(T, T.day, 3).find((x) => x[1] === 'baby' && HH(P(x[0])) && HH(P(x[0])).pl === HH(fam).pl);
        if (up) { const w = ST.snapshot({ day: T.day, hour: 3, min: 0 }).where[up[0]]; if (!w || w.act !== 'awake' || ST.nowLine(P(up[0]), w) === 'Asleep') bad('the parent up with the baby reads ' + (w ? ST.nowLine(P(up[0]), w) : 'nowhere')); }
        if (!/rect class="lit"[^>]*fill=/.test(mp)) bad('a lit window has no fill of its own');
      } finally { kid.b = b0; fresh(); }
    } }
  // The legend: "Second shift says..." only where the mill has run a second shift.
  { const lore = (T.lore || []).find((l) => T.ei[l.ev] && T.ei[l.ev].k === 'millaccident');
    if (lore && mill && mill.biz) { const k0 = mill.biz.sh2, lv = lore.lv; try { lore.lv = 1; mill.biz.sh2 = 0; const a = ST.loreLine(lore); mill.biz.sh2 = 1; const b = ST.loreLine(lore); if (/^Second shift/.test(a) || (/^The night watchman/.test(b))) bad('the legend reads “' + a + '” / “' + b + '”'); } finally { mill.biz.sh2 = k0; lore.lv = lv; } } }
  // The new kinds read whole, in a group, with a line from Roger.
  const ad = T.live.map(P).filter((x) => ST.age(x, T.day) >= 25 && HH(x) && HH(x).pl >= 0), p = ad[0], o = ad[1], home = HH(p).pl;
  const evs = [
    { k: 'shifts', w: [p.id, o.id], x: { sh: 2 } }, { k: 'shifts', w: [p.id, o.id], x: { sh: 1 } }, { k: 'backtodays', w: [p.id], m: 1, p: T.millId, x: { sh: 2 } },
    { k: 'gasprices', w: [], x: { n: 2.04 } }, { k: 'carpool', w: [p.id, o.id], m: 1, x: { town: 'Milford' } }, { k: 'quitcommute', w: [p.id], x: { town: 'Milford', what: 'the plant' } },
    { k: 'drovealone', w: [p.id, o.id], m: 1 }, { k: 'spotted', w: [p.id, o.id], p: home, x: { why: 'baby', ln: '' } }, { k: 'spotted', w: [p.id], p: home, x: { why: 'shift', ln: 'the Dollar Barn' } },
    { k: 'hired', w: [p.id], m: 1, p: T.millId, x: { role: 'line worker', sh: 2, mv: 1 } }, { k: 'hired', w: [p.id], m: 1, p: T.millId, x: { role: 'line worker', sh: 1, mo: 0 } }];
  const made = [];
  evs.forEach((x) => { const e = Object.assign({ i: T.eid + 67000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, x); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      const fp = ST.diary(P(e.w[0] != null ? e.w[0] : p.id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(drawIt('s4b event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
    });
    if (!/went on nights at/.test(ST.text(made[9])) || !/, on second shift\.$/.test(ST.text(made[10]))) bad('the shift hires read “' + ST.text(made[9]) + '” / “' + ST.text(made[10]) + '”');
    if (!/^Gas is up again: \$[0-9.]+ a gallon\.$/.test(ST.text(made[3]))) bad('gas prices read “' + ST.text(made[3]) + '”');
    ['baby', 'grief', 'strain', 'worry', 'shift', 'bar', 'police', 'calving'].forEach((w) => { const t = W.awakeLine(p, w, 3); if (!t || /undefined|NaN/.test(t)) bad('the awake line for ' + w + ' reads “' + t + '”'); });
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S4-B checks changed the town');
  console.log('S4-B: ' + hands.length + ' mill hands on their shifts, a night hand’s day (' + nh + ' blocks) and numbers, the carpool, lit windows at three, the legend, ' + evs.length + ' new lines checked.');
}
// S4-C (R8, R17, D14): Trained by on the Now tab, trained N in a staff list, Gifts on the Story tab, a sign in the yard on
// the house's page and the Map, the weeks after in the mood, and the new kinds' words.
{
  const bad = (w) => { fails++; console.log('FAIL S4-C: ' + w); }, W = ST.W, before = ST.pack();
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const drawIt = (name, fn, set) => { const H2 = DA.harness(ST, T, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
  const ppl = T.live.map(P), nGift = { kid: 0, grown: 0 };
  // Trained by: someone at work with a mentor at the same place.
  const ap = ppl.find((q) => q.job && q.job.role !== 'owner' && q.ment >= 0 && P(q.ment) && !P(q.ment).d && P(q.ment).job && P(q.ment).job.role !== 'owner' && P(q.ment).job.pl === q.job.pl && ST.trained(P(q.ment)) > 0); // (a trainer still on the staff there)
  const keep = [];
  const tmp = (o, k, v) => { keep.push([o, k, o[k]]); o[k] = v; };
  try {
    let a = ap;
    if (!a) { const w = ppl.filter((q) => q.job && q.job.role !== 'owner'); const m = w.find((q) => w.some((r) => r !== q && r.job.pl === q.job.pl)); a = w.find((r) => r !== m && r.job.pl === m.job.pl); tmp(a, 'ment', m.id); }
    const m = P(a.ment);
    const now = txt2(drawIt('s4c now', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'now'; }));
    if (now.indexOf('Trained by') < 0 || now.indexOf(ST.full(m)) < 0) bad('the Now tab has no “Trained by ' + ST.full(m) + '”');
    const pl = txt2(drawIt('s4c place', (A2) => WP(A2), (V2) => { V2.arg = a.job.pl; }));
    if (!/trained \d/.test(pl)) bad('the staff list at ' + ST.plName(T.L[a.job.pl]) + ' does not say who trained how many');
    // Gifts: a child shown by a parent, and a grown-up who could have been.
    const kid = ppl.find((q) => ST.age(q, T.day) >= 8 && ST.age(q, T.day) < 17 && ST.tal(q).length);
    if (kid) { tmp(kid, 'tl', 30); const g = W.gifts(kid); if (!g.length || !/^A gift for /.test(g[0].t)) bad('a child’s gift reads ' + JSON.stringify(g)); else nGift.kid++;
      const st = txt2(drawIt('s4c story', (A2) => UI.person(A2), (V2) => { V2.arg = kid.id; V2.tab = 'life'; })); if (st.indexOf('Gifts') < 0) bad('the Story tab has no Gifts card'); }
    const gr = ppl.find((q) => ST.age(q, T.day) > 30 && ST.tal(q).some((x) => x[1] > 70) && !(q.job && ST.tal(q).some((x) => ST.TALJOB[x[0]].indexOf(q.job.role) >= 0)));
    if (gr) { tmp(gr, 'tl', 5); const g = W.gifts(gr); if (!g.some((x) => x.sec && /^Could have been a fine .*\. Nobody showed (him|her)\.$/.test(x.t))) bad('a wasted gift reads ' + JSON.stringify(g)); else nGift.grown++;
      if (gr.sex === 'f' && g.some((x) => / him\./.test(x.t))) bad('a woman’s wasted gift says “him”'); }
    // A sign in the yard.
    const h = T.H.find((x) => !x.gone && x.m.length && x.pl >= 0 && T.L[x.pl].k === 'home' && !T.L[x.pl].side), l = T.L[h.pl], by = P(h.m[0]);
    tmp(l, 'side', { k: 'Small engines', since: T.day - 400, ev: -1, by: by.id });
    const hp = txt2(drawIt('s4c house', (A2) => WP(A2), (V2) => { V2.arg = l.i; }));
    if (hp.indexOf('A sign in the yard') < 0 || hp.indexOf('Small engines') < 0) bad('the house’s page does not show its sign');
    const mp = drawIt('s4c map', (A2) => UI.map(A2), null); if (mp.indexOf('sidesign') < 0) bad('the Map draws no sign in the yard');
    // The weeks after: a newlywed's mood.
    const nw = ppl.find((q) => ST.age(q, T.day) > 25 && ST.age(q, T.day) < 60 && !q.low && !q.lw && !q.ill && !q.gl && !(q.grief > 0) && (q.md || 0) > -10);
    if (nw) { tmp(nw, 'aft', ['wed', -1, T.day + 100]); const md = W.mood(nw); if (md.word !== 'Newlywed') bad('a newlywed’s mood reads ' + md.word); }
  } finally { keep.reverse().forEach(([o, k, v]) => { if (v === undefined) delete o[k]; else o[k] = v; }); W.cache.clear(); }
  // The new kinds' words, diary lines, Roger's lines and pages.
  const p = ppl.find((q) => q.job && ST.age(q, T.day) > 40), o = ppl.find((q) => q !== p && q.job && ST.age(q, T.day) > 30);
  const home = ST.HH(p).pl;
  const evs = [
    { k: 'lastshift', w: [p.id, o.id], m: 3, p: T.millId, x: { yrs: 34, role: 'machinist', n: 1 } }, { k: 'lastshift', w: [p.id, o.id], m: 3, p: p.job.pl, x: { yrs: 22, role: p.job.role, n: 1 } },
    { k: 'passedover', w: [p.id, o.id], p: p.job.pl, x: { role: 'foreman' } }, { k: 'sideshop', w: [p.id], p: home, x: { k: 'Furniture repair' } }];
  const made = [];
  evs.forEach((x) => { const e = Object.assign({ i: T.eid + 68000 + made.length, d: T.day - 2, h: 15, m: 2, c: [] }, x); T.ei[e.i] = e; T.E.push(e); made.push(e); });
  try {
    made.forEach((e) => {
      const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN|\[object/.test(t)) bad(e.k + ' reads “' + t + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(drawIt('s4c event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
    });
    if (!/last shift/.test(ST.text(made[0]))) bad('a last shift at the mill reads “' + ST.text(made[0]) + '”');
    if (W.headline && !W.headline(made[0])) bad('a last shift has no headline');
  } finally { made.forEach(() => { const e = T.E.pop(); delete T.ei[e.i]; }); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S4-C checks changed the town');
  console.log('S4-C: Trained by and trained N, gifts (' + nGift.kid + ' child, ' + nGift.grown + ' wasted), a sign in the yard on the page and the Map, a newlywed’s mood, ' + evs.length + ' new lines checked.');
}
// S5-A (I21, R30): on Thanksgiving (tests/dated.js plays a copy there) Today lists the biggest tables and a row opens the
// host's house on the Map at four; someone at a table reads "Thanksgiving at ...'s" on the People tab; the strip at four
// puts them at the host's house; the new kinds' words, diary lines, Roger's lines and pages.
{
  const bad = (w) => { fails++; console.log('FAIL S5-A: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C;
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const DT = require('./dated.js'), want = DT.nextHoliday(T, 'thanks');
  let nT = 0, nSeat = 0; const made = [];
  try {
    const TC = DT.atDate(T, want[0], want[1], want[2]);
    // Run Thanksgiving itself: the copy stands at its first hour, the tables are set while the day is played.
    ST.stepDay(); const day = TC.day - 1;
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const tabs = W.tables(want[0]); nT = tabs.length;
    if (tabs.length < 5) bad('only ' + tabs.length + ' family tables on Thanksgiving ' + want[0]);
    // Today on the day itself: put the copy back a day for the card (ST.hol reads the clock's day).
    const cardDay = { day: day, hour: 17, min: 0 };
    const card = UI.tableCard({ now: () => cardDay }, cardDay);
    if (!/Thanksgiving/.test(card) || !/ at .*’s table/.test(txt2(card))) bad('no Thanksgiving card on Today: “' + txt2(card).slice(0, 200) + '”');
    if (!/data-act="daymap" data-arg="\d+:16"/.test(card)) bad('a Thanksgiving row does not open the Map at four');
    { const c2 = UI.tableCard({ now: () => ({ day: day, hour: 14, min: 0 }) }, { day: day, hour: 14, min: 0 }); if (!/data-arg="\d+:14"/.test(c2) || txt2(c2).indexOf('Now') < 0) bad('before four a Thanksgiving row does not open the Map as it is now'); }
    if (/undefined|NaN|\[object/.test(card)) bad('the Thanksgiving card reads undefined');
    if (UI.tableCard({}, { day: day + 3, hour: 14 })) bad('a Thanksgiving card on an ordinary day');
    // Someone at a table (not the host): the People tab, and the strip at four.
    const hosts = {}; for (const k in TC.tg) if (TC.tg[k].y === want[0]) hosts[TC.tg[k].h] = 1; // (a guest who hosts a table of their own reads Hosts Thanksgiving)
    const t = tabs[0], g = t.guests.find((q) => q !== t.host && !q.job && !hosts[q.id]), hp = ST.HH(t.host).pl;
    if (g) {
      const pg = txt2(dr('s5a ties', (A2) => UI.person(A2), (V2) => { V2.arg = g.id; V2.tab = 'ties'; }));
      if (pg.indexOf('Thanksgiving at ' + t.host.fn + '’s') < 0) bad(ST.full(g) + '’s People tab does not say Thanksgiving at ' + t.host.fn + '’s');
      const hpg = txt2(dr('s5a host', (A2) => UI.person(A2), (V2) => { V2.arg = t.host.id; V2.tab = 'ties'; }));
      if (hpg.indexOf('Hosts Thanksgiving') < 0) bad(ST.full(t.host) + '’s People tab does not say Hosts Thanksgiving');
    }
    tabs.forEach((x) => x.guests.forEach((q) => { if (q.aw || (q.job && ST.whereIs(q, day, 16).pl === q.job.pl) || (q.ill && !q.d) || (ST.age(q, day) >= 16 && ST.homeBound(q, day, TC))) return; nSeat++; const z = ST.Z.where(TC, q, day, 16); if (!z || z.pl !== ST.HH(x.host).pl) bad(ST.full(q) + ' at ' + ST.full(x.host) + '’s table is ' + (z && z.act) + ' at four'); }));
    // (a host just widowed or kept home is at home that day by ST.homeBound, as a guest is: the first host who is not)
    const th = (tabs.find((x) => !ST.homeBound(x.host, day, TC) && !x.host.ill) || t).host, st = ST.Z.day(TC, th, day); if (!st || !JSON.stringify(st).match(/Thanksgiving dinner/)) bad('the host’s day strip on Thanksgiving has no dinner: ' + ST.full(th) + ' ' + JSON.stringify(st && st.blocks).slice(0, 400));
    // The new kinds.
    const ppl = TC.live.map(P), a = t.host, b = t.guests.find((q) => q !== a) || ppl.find((q) => q !== a), c = ppl.find((q) => q !== a && q !== b && ST.age(q, day) > 30);
    const evs = [
      { k: 'thanks', w: [], m: 1, x: { tables: 3, n: 31, top: [[a.id, 14], [c.id, 9]] } }, { k: 'thanks', w: [], m: 1, x: { tables: 0, n: 0, top: [] } },
      { k: 'tablefight', w: [b.id, c.id, a.id], m: 2, p: hp }, { k: 'tablefight', w: [a.id, c.id, a.id], m: 2, p: hp },
      { k: 'twodinners', w: [a.id, c.id], m: 3, p: hp, x: { a: 9, b: 4 } }, { k: 'emptychair', w: [a.id, c.id], m: 1, p: hp },
      { k: 'firsttable', w: [b.id, a.id], m: 1, p: hp, x: { ok: 1 } }, { k: 'firsttable', w: [b.id, a.id], m: 1, p: hp, x: { ok: 0 } },
      { k: 'firstholiday', w: [b.id, c.id], m: 1, p: hp, x: { host: 0 } }];
    evs.forEach((x) => { const e = Object.assign({ i: TC.eid + 69000 + made.length, d: day, h: 15, c: [] }, x); TC.ei[e.i] = e; TC.E.push(e); made.push(e); });
    made.forEach((e) => {
      const tx = ST.text(e); if (!tx || tx === e.k || BAD.test(tx) || /undefined|NaN|\[object/.test(tx)) bad(e.k + ' reads “' + tx + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.w.length) { const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); }
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(dr('s5a event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
    });
    if (!/own table/.test(ST.text(made[3]))) bad('a fight at the host’s own table reads “' + ST.text(made[3]) + '”');
    if (W.headline && !W.headline(made[4])) bad('two dinners have no headline');
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S5-A checks changed the town');
  console.log('S5-A: Thanksgiving, ' + ST.dateStr(ST.dnum(want[0], want[1], want[2])) + ': ' + nT + ' tables on Today, ' + nSeat + ' at the host’s house at four by the strip, Thanksgiving at on the People tab, ' + made.length + ' new lines checked.');
}
// S5-B (R31, R4): round birthdays and anniversaries (Coming up for your people, "Turns 80 on Saturday" on the Now tab),
// a fall at home and who found them, a death found days later, a will that gave less to a child who forgot; the new
// kinds' words, diary lines, Roger's lines and pages. On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S5-B: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C;
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const made = []; let nRow = 0;
  try {
    const TC = ST.unpack(ST.pack()), day = TC.day;
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const ppl = TC.live.map(P), old = ppl.find((q) => ST.age(q, day) > 70 && q.sp >= 0 && P(q.sp) && ST.here(P(q.sp))) || ppl.find((q) => ST.age(q, day) > 60);
    const b = ppl.find((q) => q !== old && ST.age(q, day) > 30), c = ppl.find((q) => q !== old && q !== b && ST.age(q, day) > 30), hp = ST.HH(old).pl;
    // A round birthday in four days: move the birthday there (the copy only).
    const want = day + 4, cw = ST.ymd(want), age80 = 80, b0 = old.b; old.b = ST.dnum(cw.y - age80, cw.m, Math.min(cw.d, 28));
    if (cw.d <= 28) {
      const rl = W.roundLine(old, day); if (!/^Turns 80 on [A-Z][a-z]+day$/.test(rl)) bad('the round birthday in four days reads “' + rl + '”');
      TC.follow = [old.id]; const rows = ST.comingUp({ day: day, hour: 8, min: 0 }, 14).filter((x) => x.p === old.id && /turns 80/.test(x.t)); nRow = rows.length; if (rows.length !== 1) bad(rows.length + ' Coming up rows for a followed person turning 80');
      const pg = txt2(dr('s5b now', (A2) => UI.person(A2), (V2) => { V2.arg = old.id; V2.tab = 'now'; })); if (pg.indexOf('Turns 80 on ') < 0) bad(ST.full(old) + '’s Now tab does not say Turns 80');
      TC.follow = [];
    }
    old.b = b0;
    if (W.roundLine(c, day) && !/^(Turns \d+|\d+ years married) (today|tomorrow|on [A-Z][a-z]+day)$/.test(W.roundLine(c, day))) bad('a round line reads “' + W.roundLine(c, day) + '”');
    const sp = old.sp >= 0 ? P(old.sp) : b;
    const evs = [
      { k: 'bday', w: [old.id, b.id, c.id], m: 2, p: hp, x: { n: 80, k: 2, called: [c.id] } }, { k: 'bday', w: [b.id], m: 1, p: hp, x: { n: 16, k: 0, forgot: [c.id] } },
      { k: 'bday', w: [old.id, b.id], m: 4, p: hp, x: { n: 100, k: 1 } },
      { k: 'wedanniv', w: [old.id, sp.id, c.id], m: 3, p: hp, x: { n: 50, k: 1 } }, { k: 'wedanniv', w: [old.id, sp.id], m: 2, p: hp, x: { n: 10, k: 0 } },
      { k: 'fell', w: [old.id], m: 2, p: hp, x: { s: 1 } },
      { k: 'checked', w: [b.id, old.id], m: 3, p: hp, x: { by: 'coffee', pl: -1, n: 2, k: 2 } }, { k: 'checked', w: [b.id, old.id], m: 3, p: hp, x: { by: 'nb', pl: -1, n: 3, k: 4 } },
      { k: 'checked', w: [b.id, old.id], m: 3, p: hp, x: { by: 'rt', pl: hp, n: 1, k: 1 } }, { k: 'checked', w: [b.id, old.id], m: 3, p: hp, x: { by: 'lodge', pl: -1, n: 1, k: 3 } },
      { k: 'death', w: [c.id], m: 3, p: hp, x: { c: 'a stroke', a: 81, late: 6, fb: b.id } }, { k: 'death', w: [c.id], m: 3, p: hp, x: { c: 'a fall at home', a: 84, late: 1 } },
      { k: 'will', w: [c.id, b.id], m: 2, p: hp, x: { cut: 0, house: 1, moved: 0, sold: 0, thing: '', fg: [old.id] } }];
    evs.forEach((x) => { const e = Object.assign({ i: TC.eid + 69500 + made.length, d: day, h: 15, c: [] }, x); TC.ei[e.i] = e; TC.E.push(e); made.push(e); });
    made.forEach((e) => {
      const tx = ST.text(e); if (!tx || tx === e.k || BAD.test(tx) || /undefined|NaN|\[object/.test(tx)) bad(e.k + ' reads “' + tx + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      if (e.k === 'death' || e.k === 'will') return;
      const fp = e.w.map((id) => ST.diary(P(id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' ')).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(dr('s5b event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
      if (e.m >= 3 && !W.headline(e)) bad(e.k + ' has no headline');
    });
    if (!/turned 80\. (Two (people came|came by|people stopped in|turned up to celebrate|squeezed into the kitchen)|There were two around the cake)\. .* called\./.test(ST.text(made[0]))) bad('a birthday reads “' + ST.text(made[0]) + '”');
    if (!/didn’t come to coffee two days running/.test(ST.text(made[6]))) bad('found by the coffee crowd reads “' + ST.text(made[6]) + '”');
    if (!/paper still on/.test(ST.text(made[7]))) bad('found by a neighbour reads “' + ST.text(made[7]) + '”');
    if (!/was found several days later, by /.test(ST.text(made[10]))) bad('a death found late reads “' + ST.text(made[10]) + '”');
    if (!/found the next day\./.test(ST.text(made[11]))) bad('a fall found the next day reads “' + ST.text(made[11]) + '”');
    if (!/got a little less than the others/.test(ST.text(made[12]))) bad('a will that remembers who forgot reads “' + ST.text(made[12]) + '”');
    if (W.headline(made[2]) !== ST.full(old).replace(/ Jr\.$| III$/, '') + ' turns 100' && !/turns 100$/.test(W.headline(made[2]))) bad('a 100th birthday’s headline reads “' + W.headline(made[2]) + '”');
    const ds = txt2(dr('s5b death', (A2) => UI.event(A2), (V2) => { V2.arg = made[10].i; })); if (ds.indexOf('found several days later') < 0) bad('the death page does not say when they were found');
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S5-B checks changed the town');
  console.log('S5-B: a round birthday on the Now tab and ' + nRow + ' Coming up row, ' + made.length + ' new lines checked (birthdays, anniversaries, a fall, who found them, found late, the will).');
}
// S5-C (R61, R66): the working year (the opener, the buck on the diner wall, a first deer, shutdown week) and incidents
// that bring an issue to the council ("Raised after" on the town hall, the two families). On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S5-C: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C;
  const txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  const made = [];
  try {
    const TC = ST.unpack(ST.pack()), day = TC.day;
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const ppl = TC.live.map(P), a = ppl.find((q) => ST.age(q, day) > 30 && q.hh >= 0), b = ppl.find((q) => q !== a && q.hh !== a.hh && ST.age(q, day) > 30 && q.hh >= 0), kid = ppl.find((q) => ST.age(q, day) > 8 && ST.age(q, day) < 14) || b;
    const diner = TC.L.find((l) => l.k === 'diner' && l.biz && !l.biz.closed) || TC.L.find((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill'), hall = TC.L.find((l) => l.k === 'hall');
    const evs = [
      { k: 'opener', w: [], m: 1, x: { n: 41 } }, { k: 'buck', w: [a.id], m: 2, p: diner.i, x: { pts: 10, wall: 1 } }, { k: 'firstdeer', w: [kid.id], m: 2, x: { rf: a.id } }, { k: 'firstdeer', w: [kid.id, a.id], m: 2, x: {} },
      { k: 'huntaccident', w: [b.id, a.id], m: 3, x: {} }, { k: 'shutdown', w: [], m: 1, p: TC.millId, x: { n: 60 } }, { k: 'trip', w: [a.id, b.id], m: 1, x: { to: 'the lake', n: 3, amt: 400 } },
      { k: 'hens', w: [a.id], m: 1 }, { k: 'rooster', w: [a.id, b.id], m: 2 }, { k: 'dogbite', w: [a.id, kid.id], m: 3, x: { n: 'Tucker' } }, { k: 'truckclip', w: [kid.id], m: 3, x: { hurt: 1 } },
      { k: 'sidewalkfall', w: [b.id], m: 2, x: { st: 'Elm St' } }, { k: 'petition', w: [b.id, a.id], m: 3, x: { rc: a.id, n: 120, of: 220, sg: [b.id, kid.id] } },
      { k: 'recall', w: [a.id], m: 4, p: hall && hall.i, x: { yes: 130, no: 90, out: 1, mayor: 1 } }, { k: 'recall', w: [a.id], m: 3, x: { yes: 90, no: 130, out: 0, mayor: 0 } },
      { k: 'crash', w: [b.id], m: 3, x: { at: 'county', deer: 1 } }];
    evs.forEach((x) => { const e = Object.assign({ i: TC.eid + 69700 + made.length, d: day, h: 15, c: [] }, x); TC.ei[e.i] = e; TC.E.push(e); made.push(e); });
    made.forEach((e) => {
      const tx = ST.text(e); if (!tx || tx === e.k || BAD.test(tx) || /undefined|NaN|\[object/.test(tx)) bad(e.k + ' reads “' + tx + '”');
      if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
      const fp = e.w.map((id) => ST.diary(P(id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' ')).join(' '); if (BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], pose: 'talk' }, 0).text; if (!say || /undefined|NaN/.test(say)) bad('Roger over ' + e.k + ' reads “' + say + '”');
      const pg = txt2(dr('s5c event', (A2) => UI.event(A2), (V2) => { V2.arg = e.i; })); if (/undefined|NaN|\[object/.test(pg)) bad(e.k + '’s page reads “undefined”');
      if (e.m >= 3 && !W.headline(e)) bad(e.k + ' has no headline');
    });
    if (!/10-point buck\. It’s going up on the wall at /.test(ST.text(made[1]))) bad('the buck reads “' + ST.text(made[1]) + '”');
    if (!/old rifle\.$/.test(ST.text(made[2]))) bad('a first deer with the rifle reads “' + ST.text(made[2]) + '”');
    if (!/120 people signed to recall /.test(ST.text(made[12]))) bad('the recall petition reads “' + ST.text(made[12]) + '”');
    if (!/A deer ran out/.test(ST.text(made[15]))) bad('a deer wreck reads “' + ST.text(made[15]) + '”');
    // The wall on the diner's page.
    diner.wall = [[a.id, 10, 1998, made[1].i]];
    const dp = txt2(dr('s5c diner', (A2) => WP(A2), (V2) => { V2.arg = diner.i; })); if (dp.indexOf('On the wall') < 0 || dp.indexOf(a.fn + '’s 10-point, 1998') < 0) bad('the diner page does not show the buck on the wall');
    delete diner.wall;
    // An issue raised after a dog bite on the town hall: Raised after, and the two families.
    if (hall) {
      const is0 = TC.council.issues.slice(); TC.council.issues.push({ k: 'leash', ev: made[9].i, tries: 0, last: -1, inc: 1, fam: [kid.hh, a.hh] });
      const hp = txt2(dr('s5c hall', (A2) => WP(A2), (V2) => { V2.arg = hall.i; })); if (hp.indexOf('Raised after') < 0) bad('the town hall does not say what raised the leash law'); if (hp.indexOf('For it') < 0 || hp.indexOf('Against it') < 0) bad('the town hall does not name the two families and their sides');
      TC.council.issues = is0;
    }
    // Opening day on Today, the Monday.
    let dd = day; while (ST.ymd(dd).m !== 10 || ST.ymd(dd).dow !== 1 || ST.ymd(dd).d > 9 || ST.ymd(dd).d < 3) dd++;
    const keepD = TC.day; TC.day = dd; const hunters = ppl.filter((q) => ST.age(q, day) > 20).slice(0, 12); const out0 = hunters.map((q) => q.out); hunters.forEach((q) => { q.out = [dd, 'camp']; });
    const tp = txt2(dr('s5c today', (A2) => UI.town(A2))); if (tp.indexOf('Deer season: twelve still at camp') < 0) bad('Today on the opener’s Monday does not say who is at deer camp');
    hunters.forEach((q, i) => { q.out = out0[i]; }); TC.day = keepD;
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S5-C checks changed the town');
  console.log('S5-C: ' + made.length + ' new lines checked (the opener, the buck and its wall, a first deer, a hunting accident, shutdown week, the porch incidents, the recall), Raised after and opening day on Today.');
}
// S5-D (Y11): a wedding shows its weekday, the one ST.ymd gives: in Coming up (a planned wedding) and on Catch up's
// weddings card (three weddings in the last two weeks). On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S5-D: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C;
  let n = 0;
  try {
    const TC = ST.unpack(ST.pack()), day = TC.day;
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const single = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) > 22 && ST.age(q, day) < 60 && q.sp < 0 && q.dt < 0 && !q.ill && !q.jail);
    const a = single.find((q) => q.sex === 'm'), b = single.find((q) => q.sex === 'f' && q.hh !== (a && a.hh));
    if (a && b) {
      let d = day + 20; while (ST.ymd(d).dow !== 6) d++;
      const dpA = a.dt, dpB = b.dt; a.dt = b.id; b.dt = a.id; TC.todo.push({ d: d, k: 'wedding', a: a.id, b: b.id, hall: 0, h: 14 });
      const h = dr('s5d coming', (A2) => UI.coming(A2)), want = '<b>' + ST.DOW[ST.ymd(d).dow].slice(0, 3) + '</b><span class="num">' + ST.MON[ST.ymd(d).m].slice(0, 3) + ' ' + ST.ymd(d).d + '</span>';
      if (h.indexOf(want) < 0) bad('Coming up does not show the wedding on ' + ST.DOW[ST.ymd(d).dow] + ' ' + ST.dateStr(d)); else n++;
      TC.todo.pop(); a.dt = dpA; b.dt = dpB;
      // Three weddings in the last two weeks, on Catch up's weddings card.
      const others = single.filter((q) => q !== a && q !== b).slice(0, 4), evs = [];
      [[a, b, 9], [others[0], others[1], 12], [others[2], others[3], 13]].forEach(([x, y, back], i) => { if (!x || !y) return; const e = { i: TC.eid + 69900 + i, k: 'wedding', d: day - back, h: 14, w: [x.id, y.id], m: 2, c: [], x: {} }; TC.ei[e.i] = e; TC.E.push(e); evs.push(e); });
      const html = dr('s5d catch', (A2) => { A2.V.away = { from: day - 15 }; return UI.catchCard(A2, { kind: 'weddings', evs: evs, e: evs[0], key: 'w', pose: 'blush' }, 0, 0, 1); });
      evs.forEach((e) => { const c = ST.ymd(e.d), w = ST.DOW[c.dow] + ', ' + ST.MON[c.m] + ' ' + c.d; if (html.indexOf(w) < 0) bad('Catch up’s weddings card does not say “' + w + '”'); else n++; });
    } else bad('no two single grown-ups to marry in the test town');
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S5-D checks changed the town');
  console.log('S5-D: ' + n + ' wedding weekdays read as ST.ymd gives them (Coming up and Catch up).');
}
// S6-A (R19, R20, R21): old talk on Details, an old story's page, the Town tab and People; who a secret was told to under
// Only you know; a betrayal on Bad blood; the new kinds read whole. On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S6-A: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 18);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    // Old talk: a story about someone here, remembered by a grown-up who is not in it.
    let r = TC.R.find((x) => x.old && x.ab.some((id) => P(id) && ST.here(P(id))) && live.some((q) => (q.ko || []).indexOf(x.i) >= 0));
    if (!r) { r = TC.R.find((x) => !x.pub && x.v[0] && x.ab.length && x.ab.every((id) => P(id) && ST.here(P(id)))); if (r) { const q0 = live.find((q) => r.ab.indexOf(q.id) < 0); r.dead = 0; r.old = 1; r.kn[q0.id] = 0; q0.kn = (q0.kn || []).filter((i) => i !== r.i); q0.ko = (q0.ko || []).concat([r.i]); } }
    if (!r) bad('no story to make old talk of');
    else {
      const q = live.find((x) => (x.ko || []).indexOf(r.i) >= 0 && r.ab.indexOf(x.id) < 0) || live.find((x) => (x.ko || []).indexOf(r.i) >= 0);
      const det = txt2(dr('s6a mind', (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = 'mind'; }));
      if (!/Old talk/.test(det) || !/Still on (his|her|their) mind/.test(det) || !/Back in \d{4}: /.test(det)) bad(ST.full(q) + '’s Details do not list the old talk'); else n++;
      { const s0 = P(r.ab.find((id) => P(id) && ST.here(P(id)))); const ds = s0 ? txt2(dr('s6a about', (A2) => UI.person(A2), (V2) => { V2.arg = s0.id; V2.tab = 'mind'; })) : ''; if (s0 && !/What the town still remembers about/.test(ds)) bad(ST.full(s0) + '’s Details do not say what the town remembers about ' + ST.pro(s0, 'him')); else n++; }
      const rp = txt2(dr('s6a rumor', (A2) => UI.rumor(A2), (V2) => { V2.arg = r.i; }));
      if (!/Old talk now/.test(rp) || !/Nobody brings it up any more/.test(rp) || /Common knowledge now/.test(rp) || /remembered by 0/.test(rp)) bad('an old story’s page does not say it is old talk, or says it is common knowledge too'); else n++;
      const tw = txt2(dr('s6a town', (A2) => UI.more(A2)));
      if (!/Old talk/.test(tw)) bad('the Town tab has no Old talk row'); else n++;
      const pl = dr('s6a people', (A2) => UI.people(A2), (V2) => { V2.pf = 'g:oldtalk'; });
      if (r.ab.filter((id) => P(id) && ST.here(P(id))).some((id) => pl.indexOf(ST.full(P(id))) < 0)) bad('People’s Old talk group leaves out someone the old talk is about'); else n++;
      if (!/Back in \d{4}: /.test(pl)) bad('People’s Old talk rows do not say what the story was'); else n++;
      [det, rp, tw, pl].forEach((h) => { if (BAD.test(h)) bad('an S6-A screen reads wrong'); });
    }
    // Told in confidence, then betrayed: the chip under the secret and the line on Bad blood.
    const ow = live.find((x) => x.sp < 0 && ST.age(x, day) < 70), fr = ow && live.find((x) => x !== ow && x.hh !== ow.hh && !ST.kin(ow, x) && x.sex !== ow.sex);
    if (!ow || !fr) bad('no two people for a confiding');
    else {
      const se = ST.ev('drinking', [ow.id], { m: 2, x: { s: 1 } }), sr = ST.rumor('drinking', [ow.id], se, [ow.id]); ow.sec = sr.i;
      ST.learn(fr, sr, 0, ow); sr.cf = {}; sr.cf[fr.id] = ow.id;
      const ce = ST.ev('confided', [ow.id, fr.id], { m: 2, h: 20, c: [se], x: { s: 1, r: sr.i, k: 'drinking', wo: 0 } });
      const now1 = txt2(dr('s6a now', (A2) => UI.person(A2), (V2) => { V2.arg = ow.id; V2.tab = 'now'; }));
      if (now1.indexOf('Told ' + fr.fn + ' in ' + ST.year(day)) < 0) bad(ST.full(ow) + '’s secret does not say who was told'); else n++;
      ST.betrayed(fr, ow, sr);
      const bb = txt2(dr('s6a badblood', (A2) => UI.badblood(A2)));
      if (!/told a secret/.test(bb)) bad('Bad blood does not say a friend told a secret'); else n++;
      const now2 = txt2(dr('s6a now2', (A2) => UI.person(A2), (V2) => { V2.arg = ow.id; V2.tab = 'now'; }));
      if (now2.indexOf(fr.fn + ' told everyone') < 0 && !sr.pub) bad('a betrayed secret does not say the friend told everyone'); else n++;
      [now1, bb, now2].forEach((h) => { if (BAD.test(h)) bad('an S6-A screen reads wrong'); });
      if (!TC.ei[ce]) bad('the confiding is not on record');
    }
    // The new kinds read whole, with Grown-up content on and off, and each has a diary line.
    const a = live[0], b = live[1], rr = TC.R.find((x) => x.v[0]) || { i: 0 };
    const evs = [{ k: 'dredged', w: [a.id, b.id], x: { r: rr.i, y: 1987, at: 'race' } }, { k: 'dredged', w: [a.id, b.id], x: { r: rr.i, y: 1987, at: 'wed' } }, { k: 'confided', w: [a.id, b.id], x: { s: 1, r: rr.i, k: 'affair' } },
      { k: 'betrayed', w: [a.id, b.id], x: { r: rr.i, k: 'affair' } }, { k: 'denied', w: [a.id, b.id], x: { s: 1, r: rr.i } }, { k: 'lieout', w: [a.id, b.id] }, { k: 'planted', w: [a.id, b.id], x: { s: 1, r: rr.i } }, { k: 'covered', w: [a.id, b.id], x: { s: 1 } }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 62000, d: day - 1, h: 21, m: 2, c: [] }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (!fp || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S6-A checks changed the town');
  console.log('S6-A: old talk on Details, its page, the Town tab and People, who a secret was told to, a betrayal on Bad blood, ' + n + ' checks.');
}
// S6-B (R24, R25, R22, R29, D85): the truck on the household page and in Little things, the kitchen window and a hedge
// on a house's page, witnesses on a case, the officer's record and a hold over someone under Only you know, and the
// new kinds read whole. On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S6-B: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 18);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    // The truck: the household page and Little things give the same colour.
    const hh = TC.H.find((h) => !h.gone && h.truck && ST.adults(h).length);
    if (!hh) bad('no household with a truck');
    else {
      const col = ST.D.COLORS[ST.truckCol(hh)], hp = txt2(dr('s6b hh', (A2) => UI.hh(A2), (V2) => { V2.arg = hh.i; }));
      if (hp.indexOf('In the driveway') < 0 || hp.toLowerCase().indexOf(col + ' ’') < 0) bad('the household page does not say what they drive'); else n++;
      const ad = ST.adults(hh)[0], st = txt2(dr('s6b story', (A2) => UI.person(A2), (V2) => { V2.arg = ad.id; V2.tab = 'life'; }));
      if (st.toLowerCase().indexOf(col + ' ’') < 0) bad(ST.full(ad) + '’s Little things do not name the ' + col + ' truck: ' + JSON.stringify(W.little(ad)) + ' ' + ST.lt(ad, 'truck') + ' ' + (ad.hh === hh.i) + ' ' + ad.aw + ' ' + (st.indexOf('Little things') >= 0)); else n++;
    }
    // The kitchen window, and a hedge planted after a fight.
    const hl = TC.L.findIndex((l) => l.k === 'home' && l.hh.length && ST.sightlines(l.i).some((j) => TC.L[j].k === 'home' && TC.L[j].hh.length));
    if (hl < 0) bad('no house that sees another');
    else {
      const j = ST.sightlines(hl).find((x) => TC.L[x].k === 'home' && TC.L[x].hh.length);
      let pg = txt2(dr('s6b place', (A2) => WP(A2), (V2) => { V2.arg = hl; }));
      if (pg.indexOf('From the kitchen window: the ') < 0) bad('a house’s page does not say what its kitchen window sees'); else n++;
      const l = TC.L[hl]; l.hedge = day - 400; l.hgl = j; l.hge = ST.ev('hedge', [ST.adults(TC.H[l.hh[0]])[0].id], { m: 1, p: hl, x: { ln: 'Test', o: j } });
      if (ST.sees(hl, j)) bad('a hedge does not shut out the house it was planted against'); else n++;
      pg = txt2(dr('s6b place2', (A2) => WP(A2), (V2) => { V2.arg = hl; }));
      if (!/A hedge along the .* side since/.test(pg)) bad('a house’s page does not show its hedge'); else n++;
      const pj = txt2(dr('s6b place3', (A2) => WP(A2), (V2) => { V2.arg = j; }));
      if (!/hedge since/.test(pj)) bad('the house shut out does not show the neighbors’ hedge'); else n++;
    }
    // Witnesses on a case: a true one and a false one, and an alibi.
    const c = TC.cases.find((x) => x.k !== 'claim' && x.cu >= 0 && P(x.cu));
    if (!c) bad('no case with a culprit');
    else {
      const w1 = live.find((q) => q.id !== c.cu), w2 = live.find((q) => q.id !== c.cu && q !== w1), al = live.find((q) => q.id !== c.cu && q !== w1 && q !== w2);
      c.wit = [[w1.id, c.cu, 1], [w2.id, al.id, 0]]; c.al = [al.id];
      const cp = txt2(dr('s6b case', (A2) => UI.case(A2), (V2) => { V2.arg = c.i; }));
      if (cp.indexOf('Witnesses · 2') < 0) bad('a case page does not list its witnesses'); else n++;
      if (!/couldn’t have seen that/.test(cp)) bad('a false witness is not marked Only you know'); else n++;
      if (cp.indexOf('Cleared, with an alibi') < 0) bad('a case page does not list who had an alibi'); else n++;
    }
    // The officer's record and a hold over someone: Only you know on the Now tab.
    const pol = ST.firstLot('police'), off = pol && pol.biz.staff.map(P).find((q) => q && !q.d), drv = live.find((q) => !off || q.id !== off.id);
    if (!off) bad('no officer');
    else {
      const lo0 = ST.T.E.filter((e) => e.k === 'letoff' && e.w[1] === off.id).length, low = W.numw(lo0 + 2).toLowerCase(); // (the officer may have let some off already)
      ST.ev('letoff', [drv.id, off.id], { m: 2, h: 23, x: { s: 1 } }); ST.ev('letoff', [live[3].id, off.id], { m: 2, h: 23, x: { s: 1 } }); ST.ev('dui', [live[4].id], { m: 2, x: { of: off.id } });
      const op = txt2(dr('s6b officer', (A2) => UI.person(A2), (V2) => { V2.arg = off.id; V2.tab = 'now'; }));
      if (!new RegExp('Let off ' + low + ' drivers, booked (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[0-9,]+)\\.').test(op)) bad('the officer’s Now tab does not count the drivers let off'); else n++;
    }
    const s = live.find((q) => q.job && q.job.role === 'owner'), q = live.find((x) => s && x !== s && x.hh !== s.hh);
    if (!s) bad('no shop owner');
    else {
      const e = ST.ev('affair', [s.id, live.find((x) => x !== s && x !== q).id], { m: 2, x: { s: 1 } }), r = ST.rumor('affair', [s.id], e, [s.id, q.id]);
      TC.hk.push([q.id, s.id, r.i, 1, 0]); ST.ev('pressed', [q.id, s.id], { m: 3, c: [e], x: { s: 1, u: 'hire', k: 'affair', r: r.i, n: 1, kid: q.id } });
      const sp = txt2(dr('s6b held', (A2) => UI.person(A2), (V2) => { V2.arg = s.id; V2.tab = 'now'; })), qp = txt2(dr('s6b holder', (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = 'now'; }));
      if (sp.indexOf(ST.full(q) + ' has something on') < 0) bad('the one leaned on does not show who has something on them'); else n++;
      if (qp.indexOf('Has something on ' + ST.full(s)) < 0) bad('the holder does not show what they hold'); else n++;
      [sp, qp].forEach((h) => { if (BAD.test(h)) bad('an S6-B screen reads wrong'); });
    }
    // The new kinds read whole, with Grown-up content on and off, and each has a diary line.
    const a = live[0], b = live[1];
    const evs = [{ k: 'seen', w: [a.id, b.id], x: { s: 1, at: 'lover', ln: 'Test', col: 0, mk: 'Ford', y: 2009 } }, { k: 'seen', w: [a.id, b.id], x: { s: 1, at: 'bar', walk: 1 } }, { k: 'seen', w: [a.id, b.id], x: { s: 1, at: 'bank', col: 2, mk: 'Dodge', y: 1999 } }, { k: 'seen', w: [a.id, b.id], x: { s: 1, at: 'clinic', col: 1, mk: 'Buick', y: 2001 } },
      { k: 'witness', w: [a.id, b.id], x: { cs: 0, t: 1, how: 'home', st: 'Elm St' } }, { k: 'witness', w: [a.id, b.id], x: { cs: 0, t: 0, how: 'bar' } }, { k: 'alibi', w: [a.id], x: { cs: 0, n: 5, at: 'bar' } }, { k: 'alibi', w: [a.id], x: { cs: 0, n: 2, at: 'home' } },
      { k: 'pressed', w: [a.id, b.id], x: { s: 1, u: 'vote', is: 'police', k: 'affair', n: 1 } }, { k: 'pressed', w: [a.id, b.id], x: { s: 1, u: 'debt', k: 'theft', n: 2 } }, { k: 'letoff', w: [a.id, b.id], x: { s: 1 } }, { k: 'hedge', w: [a.id], x: { ln: 'Test' } }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 63000, d: day - 1, h: 21, m: 2, c: [] }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (!fp || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S6-B checks changed the town');
  console.log('S6-B: the truck on the household page and in Little things, the kitchen window and a hedge, witnesses and an alibi on a case, the officer and a hold under Only you know, ' + n + ' checks.');
}
// S6-C (R27, R28, R18, D21): a name that sticks under the name (and Only you know when it was never true), the town's
// characters on the Town tab, the page and People, a diary's Not how it was, What people say, and the new kinds read
// whole. On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S6-C: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 25);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const tagged = TC.live.map(P).filter((q) => q.tag);
    if (tagged.length < 3) bad('only ' + tagged.length + ' people in the test town go by a name that stuck');
    tagged.forEach((q) => { if (!ST.tagRef(q.tag) || !ST.tagWords(q.tag, q)) bad(ST.full(q) + '’s tag does not resolve'); });
    // A name that sticks: a rescue, true; then a story that was never true.
    const a = live[0], b = live[1], c = live[2];
    const re = ST.ev('rescue', [a.id, b.id], { m: 3, h: 5, c: [] });
    a.tag = ['e' + re, day - 30, 1, 1];
    let pg = txt2(dr('s6c tag', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'now'; }));
    if (pg.indexOf('The one who pulled ' + ST.full(b) + ' out of the flood water') < 0) bad('the person page does not show the name that stuck'); else n++;
    if (/never true/.test(pg)) bad('a true name says it was never true'); else n++;
    const fe = ST.ev('moment', [c.id], { m: 2, h: 2, x: { name: 'Test Barn', t: '{0} was near the barn.', c: 'trouble' }, c: [] }), r = ST.rumor('arson', [c.id], fe, [a.id]);
    r.v.push({ w: [b.id], tw: 2, by: c.id }); r.kn[a.id] = 1; r.pub = 1;
    b.tag = ['r' + r.i + ':1', day - 30, -1, 0];
    pg = txt2(dr('s6c tag2', (A2) => UI.person(A2), (V2) => { V2.arg = b.id; V2.tab = 'now'; }));
    if (pg.indexOf('The one who set the Test Barn fire') < 0) bad('a name from talk does not show: ' + pg.slice(0, 300)); else n++;
    if (pg.indexOf('It was never true') < 0) bad('a name that was never true does not say so under Only you know'); else n++;
    { const out = live.filter((x) => x !== b && !ST.kin(x, b) && x.sp !== b.id && x.id !== b.sp), o1 = out.find((x) => r.kn[x.id] == null), o2 = out.find((x) => x !== o1 && r.kn[x.id] == null);
      if (o1 && o2) { r.kn[o1.id] = 1; const v1 = ST.tagPts(o1, b, 5), v2 = ST.tagPts(o2, b, 5); delete r.kn[o1.id]; if (v1 !== -5 || v2 !== 0) bad('only those who believe the talk go by its name: ' + v1 + ' ' + v2); else n++; } }
    // A town character: the Town tab, the page and People.
    ST.CHK.forEach((k) => { if (TC.chars[k] === c.id) TC.chars[k] = -1; }); TC.chars.busybody = c.id;
    const tt = txt2(dr('s6c town', (A2) => UI.more(A2)));
    if (tt.indexOf('Characters') < 0 || !/The busybody/.test(tt)) bad('the Town tab does not list the characters'); else n++;
    pg = txt2(dr('s6c char', (A2) => UI.person(A2), (V2) => { V2.arg = c.id; V2.tab = 'now'; }));
    if (pg.indexOf('Town character: the busybody') < 0) bad('a character’s page does not say so: ' + JSON.stringify(W.roles(c)) + ST.charOf(c) + pg.slice(0, 400)); else n++;
    const pp = txt2(dr('s6c people', (A2) => UI.people(A2), (V2) => { V2.pf = 'g:chars'; V2.pseg = 'people'; }));
    if (pp.indexOf(ST.full(c)) < 0 || pp.indexOf('Characters') < 0) bad('People with Characters does not list them'); else n++;
    // A diary that lies: a drinker stopped that night writes he had a couple with supper; Not how it was opens the stop.
    const dk = live[3]; dk.drink = 2; dk.t[ST.D.TR.honest] = 40;
    const du = ST.ev('dui', [dk.id], { m: 2, h: 23, c: [] });
    const dl = ST.diary(dk, day, { day: day, hour: 23 }), sv = dl.find((x) => x.self);
    if (!sv || sv.ev !== du) bad('a drinker’s diary on the night of a stop does not tell it his way: ' + JSON.stringify(dl)); else n++;
    const dp = dr('s6c diary', (A2) => UI.diary(A2), (V2) => { V2.arg = dk.id + ':' + day; });
    if (!/Not how it was/.test(dp) || dp.indexOf('data-arg="' + du + '"') < 0) bad('the diary page has no Not how it was tag to the record'); else n++;
    // What people say: a friend and an enemy say different things, each line from what that one holds.
    const p = live.find((x) => { const ks = Object.keys(x.r).map((k) => TC.P[+k]).filter((q) => q && ST.here(q) && !q.aw && q.r[x.id] && ST.age(q, day) >= 14); return ks.some((q) => q.r[x.id][0] > 35 && !ST.kin(q, x) && q.id !== x.sp) && ks.some((q) => q.r[x.id][0] < -25); });
    if (!p) bad('nobody with a friend and an enemy');
    else {
      const say = ST.Z.sayAbout(TC, p, day), f = say.lines.find((x) => x.role === 'friend'), e = say.lines.find((x) => x.role === 'enemy');
      if (!f || !e) bad('What people say about ' + ST.full(p) + ' has no friend or no enemy: ' + JSON.stringify(say.lines));
      else if (f.t === e.t) bad('a friend and an enemy say the same thing'); else n++;
      const ck = ST.Z.CHECK.sayAbout(TC, say); if (ck) bad('What people say: ' + ck); else n++;
      const tp = txt2(dr('s6c say', (A2) => UI.person(A2), (V2) => { V2.arg = p.id; V2.tab = 'ties'; }));
      if (tp.indexOf('What people say') < 0) bad('the People tab has no What people say'); else n++;
      say.lines.forEach((x) => { if (x.r >= 0 && TC.R[x.r].kn[x.id] == null) bad('a line tells a story its speaker never heard'); });
      if (BAD.test(tp)) bad('What people say reads wrong');
    }
    // A story line in the speaker's own stance: one who won't believe it says so.
    { const s2 = live[5], q2 = live.find((x, i) => i !== 5 && i !== 7 && ST.age(x, day) >= 18 && x.id !== s2.sp && !ST.kin(x, s2)), ev2 = ST.ev('affair', [s2.id, live[7].id], { m: 2, x: { s: 1 }, c: [] }), r2 = ST.rumor('affair', [s2.id, live[7].id], ev2, []);
      r2.kn[q2.id] = 0; (q2.kn = q2.kn || []).push(r2.i); (r2.no = {})[q2.id] = 1; q2.r[s2.id] = q2.r[s2.id] || [0, 0, day, day, 0]; q2.r[s2.id][0] = -100; s2.r[q2.id] = s2.r[q2.id] || [0, 0, day, day, 0];
      const say2 = ST.Z.sayAbout(TC, s2, day), l2 = say2.lines.find((x) => x.id === q2.id);
      if (!l2 || l2.stance !== 'refuses' || !/isn’t true/.test(l2.t)) bad('one who won’t believe a story does not say so: ' + JSON.stringify(l2)); else n++; }
    // The new kinds read whole, with Grown-up content on and off, and each has a diary line.
    const evs = [{ k: 'tagdropped', w: [a.id], x: { tg: a.tag.slice() } }, { k: 'lastofkind', w: [c.id], x: { k: 'drunk' } }, { k: 'lastofkind', w: [c.id], x: { k: 'saint' } }, { k: 'newchar', w: [a.id], x: { k: 'crank', was: c.id } }, { k: 'spoke', w: [c.id], x: { k: 'levy', for: 1 } }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 64000, d: day - 1, h: 21, m: 2, c: [] }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (!fp || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S6-C checks changed the town');
  console.log('S6-C: a name that sticks (and one never true), the characters on the Town tab, a page and People, a diary’s Not how it was, What people say, ' + n + ' checks.');
}
// S7-A (R14, I10, R16): the Wants card's dream with its year and tries, a dream given up under Only you know, Regrets
// over 60, "Sober since" under the name, the Tuesday meeting's page (members private, then under Only you know), and the
// new kinds read whole with a diary line. On a copy of the town.
{
  const bad = (w) => { fails++; console.log('FAIL S7-A: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 25 && ST.age(q, day) < 55);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const withDr = TC.live.map(P).filter((q) => q.dr && !q.aw);
    if (withDr.length < 20) bad('only ' + withDr.length + ' people in the test town have a dream'); else n++;
    const a = live[0], b = live[1], c = TC.live.map(P).find((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 65);
    a.dr = { k: 'shop', since: day - 365 * 14, tries: 2, ev: -1, ok: 0 };
    let pg = txt2(dr('s7a wants', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'mind'; }));
    if (pg.indexOf('A place of ' + ST.pro(a, 'his') + ' own on Main St') < 0 || pg.indexOf('Since ' + ST.year(day - 365 * 14)) < 0 || pg.indexOf('tried two times') < 0) bad('the Wants card does not show the dream, its year and tries: ' + pg.slice(0, 400)); else n++;
    const ge = ST.ev('gaveup', [b.id], { m: 2, x: { s: 1, k: 'leave', tries: 0 }, c: [] });
    b.dr = { k: 'leave', since: day - 365 * 20, tries: 0, ev: ge, ok: -1 };
    pg = txt2(dr('s7a gave', (A2) => UI.person(A2), (V2) => { V2.arg = b.id; V2.tab = 'mind'; }));
    if (!/Only you know\s+Gave up on getting out of this town in \d{4}\./.test(pg)) bad('a dream given up is not under Only you know'); else n++;
    if (c) { c.rg = [['leave', ge]]; pg = txt2(dr('s7a regret', (A2) => UI.person(A2), (V2) => { V2.arg = c.id; V2.tab = 'mind'; }));
      if (pg.indexOf('Regrets') < 0 || pg.indexOf('Always meant to get out of this town') < 0) bad('someone over 60 has no Regrets card'); else n++; }
    // Sober since, under the name.
    const so = ST.ev('sober', [a.id], { m: 2, c: [] }); a.drink = 0; a.why.sober = so;
    pg = txt2(dr('s7a sober', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'now'; }));
    if (pg.indexOf('Sober since ' + ST.year(day)) < 0) bad('no Sober since under the name'); else n++;
    // The Tuesday meeting: members private, then under Only you know.
    let g = (TC.G || []).find((x) => x.k === 'aa' && !x.gone);
    if (!g) { g = { i: TC.G.length, k: 'aa', since: day - 400, m: [], lead: -1 }; TC.G.push(g); }
    if (g.m.indexOf(a.id) < 0) { g.m.push(a.id); (a.g = a.g || []).push(g.i); }
    pg = txt2(dr('s7a aa', (A2) => UI.group(A2), (V2) => { V2.arg = g.i; }));
    if (pg.indexOf('Members are private') < 0 || pg.indexOf('Only you know') < 0 || pg.indexOf(ST.full(a)) < 0) bad('the Tuesday meeting page: ' + pg.slice(0, 300)); else n++;
    if (/Runs it/.test(pg)) bad('the Tuesday meeting names who runs it'); else n++;
    const gl = dr('s7a groups', (A2) => UI.groups(A2));
    if (/The Tuesday meeting<\/span><span class="sub1">[^<]*<\/span><\/span><span class="pr">\d/.test(gl)) bad('the circles list counts the Tuesday meeting'); else n++;
    // The new kinds read whole, with Grown-up content on and off, and each has a diary line.
    const sp = live[2], d0 = live[3];
    const evs = [{ k: 'dream', w: [a.id], x: { k: 'foreman', yrs: 12 } }, { k: 'dream', w: [a.id], x: { k: 'family', yrs: 3 } }, { k: 'gaveup', w: [a.id], x: { s: 1, k: 'seat', tries: 2 } },
      { k: 'saidflu', w: [d0.id, sp.id], x: { s: 1 } }, { k: 'ultimatum', w: [d0.id, sp.id] }, { k: 'sponsor', w: [d0.id, sp.id], x: { s: 1 } }, { k: 'joinedaa', w: [d0.id], x: { s: 1 } }, { k: 'soberyears', w: [a.id], x: { n: 5 } }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 65000, d: day - 1, h: 21, m: 2, c: [] }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        const fp = ST.diary(P(e.w[0]), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' '); if (!fp || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
        if (e.k === 'dream') { const hl = W.headline(e); if (!hl || /undefined/.test(hl)) bad('a dream has no headline'); } } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S7-A checks changed the town');
  console.log('S7-A: the Wants card’s dream, one given up, Regrets, Sober since, the Tuesday meeting, the new kinds, ' + n + ' checks.');
}
// S7-B (R41, R33, R32, D6): looked after by and caring for on the Now tab, the last weeks under Only you know, Who came
// by, a benefit supper's page, last words on a death's page, a regret over a bedside never gone to, the last time two on
// the outs saw each other, the dishes in A life in numbers, and the new kinds read whole with a diary line. On a copy.
{
  const bad = (w) => { fails++; console.log('FAIL S7-B: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && !q.ill && ST.age(q, day) >= 25 && ST.age(q, day) < 55);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const page = (p, tab) => txt2(dr('s7b ' + tab, (A2) => UI.person(A2), (V2) => { V2.arg = p.id; V2.tab = tab; }));
    const a = live[0], b = live[1], c = live[2];
    // a is seriously ill, b looks after a (the carer), c brought soup two days ago.
    const de = ST.ev('diagnosed', [a.id], { m: 2, x: { k: 'cancer', early: 1 }, c: [] });
    a.ill = { k: 'cancer', until: day + 20, ev: de, fate: -1, cost: 900, lw: 1 };
    const ce = ST.ev('caring', [a.id, b.id], { m: 3, x: { k: 'ill' }, c: [de] }); a.care = b.id; b.why.caring = ce;
    const se = ST.ev('soup', [c.id, a.id], { m: 1, x: { k: 'diagnosed', d: 0, pb: 0 }, c: [de] }); TC.ei[se].d = day - 2;
    let pg = page(a, 'now');
    if (pg.indexOf('Looked after by ' + b.fn) < 0) bad('no Looked after by on the Now tab: ' + pg.slice(0, 300)); else n++;
    if (pg.indexOf('The last weeks') < 0 || pg.indexOf('won’t be long') < 0) bad('no The last weeks under Only you know'); else n++;
    if (pg.indexOf('Who came by') < 0 || pg.indexOf(c.fn) < 0 || pg.indexOf('Chicken and noodles') < 0) bad('no Who came by with the dish'); else n++;
    pg = page(b, 'now');
    if (!/Caring for \S+ since \d{4}|Caring for (his|her) (mother|father|wife|husband) since \d{4}/.test(pg)) bad('the carer’s page has no Caring for'); else n++;
    // A benefit supper's page lists who came, with who gave the most.
    const be = ST.ev('benefit', [a.id, c.id], { m: 3, x: { n: 140, raised: 2300, by: 'lodge', cm: [c.id, b.id], top: c.id, tg: 0 }, c: [de] });
    pg = txt2(dr('s7b benefit', (A2) => UI.event(A2), (V2) => { V2.arg = be; }));
    if (pg.indexOf('spaghetti supper') < 0 || pg.indexOf('Who came') < 0 || pg.indexOf('Gave the most') < 0 || pg.indexOf(ST.full(b)) < 0) bad('the benefit page: ' + pg.slice(0, 300)); else n++;
    if (!/^Supper for .* raises \$/.test(W.headline(TC.ei[be]))) bad('the benefit headline: ' + W.headline(TC.ei[be])); else n++;
    // Last words on a death's page.
    const dd = ST.ev('death', [a.id], { m: 4, x: { a: ST.age(a, day), cause: 'cancer', lw: 4, lwt: b.id }, c: [de] });
    pg = txt2(dr('s7b death', (A2) => UI.event(A2), (V2) => { V2.arg = dd; }));
    if (pg.indexOf('Last words') < 0 || pg.indexOf(ST.D.LASTW[4]) < 0 || pg.indexOf('Said to ' + ST.full(b)) < 0) bad('no last words on the death’s page'); else n++;
    // A regret over a bedside never gone to shows under 60.
    const sa = ST.ev('stayedaway', [a.id, c.id], { m: 2, x: { s: 1, k: 'home' }, c: [de] }); c.rg = [['never', sa]];
    pg = page(c, 'mind');
    if (pg.indexOf('Should have gone to see ' + a.fn + ' at the end') < 0) bad('no regret for the bedside never gone to'); else n++;
    // Two on the outs: when they last saw each other.
    const r = ST.rel(b, c); r[0] = -50; r[3] = day - 400;
    const ts = ST.tieStory(b, c, { day: day, hour: 12, min: 0 }).lines.map((l) => l.t).join(' ');
    if (!/last saw each other in [A-Z][a-z]+ \d{4}\./.test(ts)) bad('the tie story has no Last saw each other: ' + ts.slice(0, 300)); else n++;
    // The dishes in A life in numbers.
    c.pie = 7; ST.Z.clear && ST.Z.clear();
    const pl = ST.Z.counts(TC, c, day).lines.find((x) => x.k === 'pies');
    if (!pl || W.numLine(pl) !== 'At least 7 dishes taken to a family after a death') bad('A life in numbers has no dishes: ' + (pl ? W.numLine(pl) : 'none')); else n++;
    // The new kinds read whole, Grown-up content on and off, and someone in each has a diary line.
    const evs = [{ k: 'benefit', w: [a.id], x: { n: 60, raised: 900, by: 'church' } }, { k: 'medbills', w: [b.id], x: { of: a.id } }, { k: 'medbills', w: [a.id], x: { of: a.id } }, { k: 'sentfor', w: [a.id, c.id] },
      { k: 'cameback', w: [a.id, c.id], x: { k: 'home' } }, { k: 'cameback', w: [a.id, c.id] }, { k: 'stayedaway', w: [a.id, c.id], x: { s: 1, k: 'home' } }, { k: 'stayedaway', w: [a.id, c.id], x: { s: 1 } },
      { k: 'regret', w: [c.id, a.id], x: { s: 1 } }, { k: 'caring', w: [a.id, b.id], x: { k: 'ill', quit: 'the diner' } }, { k: 'caring', w: [a.id, b.id], x: { k: 'old', sp: 1 } }, { k: 'caring', w: [a.id, b.id], x: { k: 'mem' } },
      { k: 'soup', w: [c.id, a.id], x: { k: 'death', d: 5, pb: 1 } }, { k: 'nobodycame', w: [a.id, c.id], x: { s: 1 } }, { k: 'backatdiner', w: [a.id] }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 65000, d: day - 1, h: 17, m: 2, c: [de] }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        const fp = e.w.map((id) => ST.diary(P(id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' ')).join(' '); if (!fp.trim() || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
        if (/^(benefit|cameback|caring)$/.test(e.k)) { const hl = W.headline(e); if (!hl || /undefined/.test(hl)) bad(e.k + ' has no headline'); } } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S7-B checks changed the town');
  console.log('S7-B: looked after by, caring for, the last weeks, who came by, a benefit supper, last words, a bedside regret, last saw each other, the dishes, the new kinds, ' + n + ' checks.');
}
// S7-C (R34, R35): a funeral's page (about how many came, the pallbearers with faces, who wasn't there), the funeral
// headline, the Family feuds on the Bad blood page, "Raised to hate the ..." and "Like her mother" in Shaped by, and the
// new kinds read whole with a diary line. On a copy.
{
  const bad = (w) => { fails++; console.log('FAIL S7-C: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, live = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && ST.age(q, day) >= 25 && ST.age(q, day) < 70);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { return H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); } finally { W.use(A); W.cache.clear(); } };
    const a = live[0], men = live.filter((q) => q.sex === 'm' && q !== a).slice(0, 3), c = live.find((q) => q !== a && men.indexOf(q) < 0), b = live.find((q) => q.bn !== a.bn && q !== c && men.indexOf(q) < 0 && q !== a);
    const de = ST.ev('death', [a.id], { m: 4, x: { a: ST.age(a, day), cause: 'cancer' }, c: [] });
    const fe = ST.ev('funeral', [a.id], { m: 3, x: { n: 340, pb: men.map((q) => q.id), skip: c.id, vfd: 1, big: 1, prev: b.id }, c: [de] });
    let pg = txt2(dr('s7c funeral', (A2) => UI.event(A2), (V2) => { V2.arg = fe; }));
    if (pg.indexOf('About 340 people came') < 0 || pg.indexOf('Not there ' + ST.full(c) + ' stayed away.') < 0 || pg.split('About 340').length > 3 || pg.indexOf('Pallbearers') < 0 || pg.indexOf(ST.full(men[0])) < 0) bad('the funeral page: ' + pg.slice(0, 400)); else n++;
    if (pg.indexOf('More came than for ' + b.fn) < 0 || pg.indexOf('fire truck') < 0) bad('the funeral text has no record or fire truck: ' + ST.text(TC.ei[fe])); else n++;
    if (!/^Hundreds say goodbye to /.test(W.headline(TC.ei[fe]))) bad('the big funeral headline: ' + W.headline(TC.ei[fe])); else n++;
    // A family feud on the Bad blood page.
    const f = ST.ev('feud', [a.id, b.id], { m: 3, c: [] }); TC.ff = [{ a: a.bn, b: b.bn, ev: f, since: day, heat: 60, q: day }];
    pg = txt2(dr('s7c badblood', (A2) => UI.badblood(A2)));
    if (pg.indexOf('Family feuds') < 0 || pg.indexOf('The ' + ST.plural(a.bn) + ' and the ' + ST.plural(b.bn)) < 0 || pg.indexOf('still bitter') < 0) bad('no family feud on Bad blood: ' + pg.slice(0, 400)); else n++;
    // Shaped by: raised to hate the other name, and like a parent, each opening what did it.
    const k = live.find((q) => q.sh && q.sh.length && q !== a && q !== b); k.sh = k.sh.concat(['Raised to hate the ' + ST.plural(b.bn), k.sex === 'f' ? 'Like her mother' : 'Like his father']); k.why.ffr = f;
    pg = txt2(dr('s7c shaped', (A2) => UI.person(A2), (V2) => { V2.arg = k.id; V2.tab = 'mind'; }));
    if (pg.indexOf('Raised to hate the ' + ST.plural(b.bn)) < 0) bad('Shaped by has no Raised to hate'); else n++;
    { const t = ST.shapedBy(k, 'Raised to hate the ' + ST.plural(b.bn)); if (!t || t[1] !== f) bad('Raised to hate does not open the feud'); else n++; }
    // The new kinds read whole, Grown-up content on and off, and someone in each has a diary line.
    const eng = ST.ev('engaged', [a.id, b.id], { m: 2 }), birth = ST.ev('birth', [c.id], { m: 2 });
    const shop = TC.L.find((l) => l.biz && !l.biz.pub && !l.biz.closed);
    const evs = [{ k: 'skipped', w: [c.id, a.id], c: [fe] }, { k: 'casserole', w: [c.id, a.id], x: { d: 2, u: 1 }, c: [de] }, { k: 'casserole', w: [c.id, a.id], x: { d: 4, u: 0 }, c: [de] },
      { k: 'forbidden', w: [a.id, b.id], x: { a: a.bn, b: b.bn }, c: [eng, f] }, { k: 'feudended', w: [c.id, men[0].id], x: { a: a.bn, b: b.bn, yrs: 30 }, c: [birth, f] }, { k: 'boycott', w: [b.id, a.id], p: shop ? shop.i : -1, x: { a: b.bn, l: shop ? shop.i : -1 }, c: [f] },
      { k: 'wedding', w: [a.id, b.id], x: { ln0: 0, nf: [men[0].id, men[1].id] }, c: [eng] }, { k: 'hired', w: [men[0].id], p: TC.millId, x: { role: 'line worker', mo: 0, gen: 3 }, c: [] }];
    const soft0 = W.softOn;
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = Object.assign({ i: TC.eid + 65000, d: day - 1, h: 17, m: 2, p: -1, x: {} }, o); TC.ei[e.i] = e; TC.E.push(e);
      try { const t = ST.text(e); if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group');
        if (e.k === 'wedding' && t.indexOf('Neither father came.') < 0) bad('a wedding across a feud does not say the fathers stayed home: ' + t);
        if (e.k === 'hired' && t.indexOf('The third ' + men[0].ln + ' in that job.') < 0) bad('a third-generation hire does not say so: ' + t);
        if (e.k !== 'wedding' && e.k !== 'hired') { const fp = e.w.map((id) => ST.diary(P(id), e.d, { day: e.d, hour: 23 }).map((x) => x.t).join(' ')).join(' '); if (!fp.trim() || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); }
        if (e.k === 'feudended' && !/^New baby ends the /.test(W.headline(e))) bad('feudended has no headline: ' + W.headline(e));
        const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || /undefined/.test(say.text)) bad(e.k + ' has no Roger line'); } finally { TC.E.pop(); delete TC.ei[e.i]; } }); });
    W.softOn = soft0;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S7-C checks changed the town');
  console.log('S7-C: the funeral page, the headline, family feuds on Bad blood, raised to hate, the new kinds, ' + n + ' checks.');
}
// S7-D (Y4): the youngest child who died in each of seeds 3, 7 and 11: the person page, the family's page and the
// obituary never say "aged 0", "0 years old" or undefined, a baby's age reads in days, weeks or months, and the drawing
// rolls nothing; Catch up's deaths card on a day with a baby's death has Roger's quiet line and no other.
{
  const bad = (w) => { fails++; console.log('FAIL S7-D: ' + w); }, W = ST.W, T0 = ST.T, C0 = ST.C, txt2 = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const AGE0 = /aged 0\b|\b0 years old|\bat 0\b|undefined|NaN/;
  let n = 0;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch };
  try {
    [3, 7, 11].forEach((seed) => {
      if (!KIDS[seed]) { bad('no save of seed ' + seed); return; }
      const TC = ST.unpack(KIDS[seed]), before = ST.pack();
      const kids = TC.E.filter((e) => e.k === 'death' && e.x && e.x.a < 5 && TC.P[e.w[0]] && TC.P[e.w[0]].d).sort((a, b) => a.x.a - b.x.a);
      if (!kids.length) { console.log('  (seed ' + seed + ' has no child death on record)'); return; }
      const e = kids[0], k = TC.P[e.w[0]];
      const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear();
      Object.keys(dice).forEach((x) => { ST[x] = () => { throw new Error('drawing rolled ST.' + x); }; });
      try {
        const pages = [['person', () => H2.UI.person(H2.A), () => { H2.V.arg = k.id; H2.V.tab = 'now'; }], ['story', () => H2.UI.person(H2.A), () => { H2.V.arg = k.id; H2.V.tab = 'life'; }],
          ['family', () => H2.UI.family(H2.A), () => { H2.V.arg = k.bn; }], ['obituary', () => H2.UI.event(H2.A), () => { H2.V.arg = e.i; }]];
        pages.forEach(([nm, fn, set]) => { const t = txt2(H2.draw('s7d ' + nm, fn, set)); if (!t || AGE0.test(t)) bad('seed ' + seed + ' ' + nm + ' of ' + ST.full(k) + ': ' + (t.match(new RegExp('.{0,60}(' + AGE0.source + ').{0,40}')) || [t.slice(0, 200)])[0]); else n++; });
        const ob = ST.obit(k), fl = W.famLine(k).plain;
        if (AGE0.test(ob) || AGE0.test(ST.text(e))) bad('seed ' + seed + ': ' + ob); else n++;
        if (e.x.a < 1 && !/\b(a day|\d+ days|\d+ weeks|\d+ months) old\b/.test(ob)) bad('a baby’s obituary gives no age in days, weeks or months: ' + ob); else n++;
        if (!/Lived /.test(fl)) bad('the family line of a child who died does not say how long: ' + fl); else n++;
        if (H2.fails) bad('seed ' + seed + ': ' + H2.bad.join('; '));
      } finally { Object.keys(dice).forEach((x) => { ST[x] = dice[x]; }); W.use(A); W.cache.clear(); }
      if (ST.pack() !== before) bad('drawing the child’s pages changed seed ' + seed);
    });
    // Catch up on a day with a baby's death: the deaths card's Roger line is the quiet one.
    const TC = ST.unpack(KIDS[11]), day = TC.day, mo = TC.live.map(P).find((q) => q.sex === 'f' && ST.here(q) && ST.age(q, day) > 22 && ST.age(q, day) < 40);
    const kb = ST.mkPerson({ sex: 'm', ln: mo.ln, b: day - 30 }); kb.pa = [mo.id, mo.sp]; kb.arr = kb.b; kb.d = day; mo.kids.push(kb.id);
    const be = ST.ev('birth', [kb.id], { m: 2, c: [] }); TC.ei[be].d = kb.b; kb.bEv = be; const kd = ST.ev('death', [kb.id], { m: 3, x: { a: 0, c: 'a fever' }, c: [be] }); TC.ei[kd].h = 0; kb.cz = 'a fever'; // (hour 0: shown whatever the hour now)
    const old = TC.live.map(P).find((q) => ST.age(q, day) > 70 && q !== mo); if (old) TC.ei[ST.ev('death', [old.id], { m: 3, x: { a: Math.floor(ST.age(old, day)), c: 'a stroke' }, c: [] })].h = 0;
    const H3 = DA.harness(ST, TC, { quiet: true }); W.use(H3.A); W.cache.clear();
    Object.keys(dice).forEach((x) => { ST[x] = () => { throw new Error('drawing rolled ST.' + x); }; });
    try {
      const t = txt2(H3.draw('s7d catch', () => H3.UI.catch(H3.A), () => { H3.V.range = 'day'; H3.S.clist = 0; }));
      const loud = ['We lost a few people.', 'Some goodbyes in this one.', 'A few people are gone.', 'A few empty chairs now.', 'Some sad goodbyes.'].filter((x) => t.indexOf(x) >= 0);
      if (t.indexOf('I’m here.') < 0 || loud.length) bad('Catch up on a day with a baby’s death: ' + (loud.length ? 'says ' + loud[0] : 'no quiet line') + ' (' + t.slice(0, 300) + ')'); else n++;
      const items = (W.groupNews ? W.groupNews(TC.E.filter((x) => x.d === day), []) : []).filter((x) => x.kind === 'deaths' || (x.e && x.e.k === 'death'));
      items.forEach((it) => { const sy = W.catchSay(it, 0); if (!sy || sy.text !== 'I’m here.') bad('a deaths card’s Roger line: ' + (sy && sy.text)); else n++; });
      const sk = W.skipSay({ days: 1, e: TC.E.filter((x) => x.k === 'death' && x.x && x.x.a === 0).slice(-1)[0], n: 2 }, 1);
      if (!/I’m here\.$/.test(sk.text)) bad('the skip end after a baby’s death: ' + sk.text); else n++;
    } finally { Object.keys(dice).forEach((x) => { ST[x] = dice[x]; }); W.use(A); W.cache.clear(); }
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n')[1]); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  console.log('S7-D: the youngest child who died in three towns, the quiet line on Catch up and the skip end, ' + n + ' checks.');
}
// S8-A (R40, R23): every kind of D.TEENPREG drawn on its own page, in the story, on the person page, in Catch up, as a
// headline, in a diary and in talk, with Grown-up content on and off: no word of D.SEXW in any of it, and Roger only
// quiet. Then the other new kinds, and the family card: trying since, lost one, a twin, a father by blood. On a copy.
{
  const bad = (w) => { fails++; console.log('FAIL S8-A: ' + w); }, W = ST.W, D = ST.D, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const SEXRE = new RegExp('\\b(' + D.SEXW.join('|') + ')\\b', 'i'), soft0 = W.softOn; let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, L = TC.live.map(P).filter((q) => ST.here(q) && !q.aw);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { const h = H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); if (H2.fails) bad(H2.bad.join('; ')); return h; } finally { W.use(A); W.cache.clear(); } };
    const g = L.find((q) => q.sex === 'f' && ST.age(q, day) >= 10 && ST.age(q, day) < 18 && q.pa[0] >= 0 && ST.here(P(q.pa[0]))) || L.find((q) => q.sex === 'f' && q.pa[0] >= 0 && ST.here(P(q.pa[0])));
    const b = L.find((q) => q.sex === 'm' && ST.age(q, day) >= 10 && ST.age(q, day) < 20 && q !== g && !ST.kin(q, g)); g.b = day - 6240; b.b = day - 6400; g.sp = b.sp = -1; g.dt = b.id; b.dt = g.id; g.dts = b.dts = day - 200;
    const mom = P(g.pa[0]), cpl = L.filter((q) => q.sex === 'f' && q.sp >= 0 && ST.here(P(q.sp)) && P(q.sp).sex === 'm' && q !== mom), w1 = cpl[0], w2 = cpl[1], dt = ST.ev('dating', [g.id, b.id], { m: 2, c: [], x: {} });
    const kid = ST.mkPerson({ sex: 'f', ln: g.ln, b: day, pa: [g.id, b.id] }); kid.arr = day; kid.hh = g.hh;
    const mk = (o) => { const i = ST.ev(o.k, o.w, { m: o.m || 2, c: o.c || [], x: o.x || {}, h: 0, p: o.p }); return i; };
    const ex = mk({ k: 'expecting', w: [g.id, b.id], m: 3, c: [dt], x: { mo: 4, um: 1, tn: 1 } }), bi = mk({ k: 'birth', w: [kid.id, g.id, b.id], c: [ex] });
    const teen = [ex, bi, mk({ k: 'toldparents', w: [g.id, mom.id], m: 3, c: [ex] }), mk({ k: 'leftschool', w: [g.id], c: [ex], x: { mo: 10 } }), mk({ k: 'engaged', w: [g.id, b.id], c: [ex], x: { shotgun: 1 } }),
      mk({ k: 'boyleft', w: [g.id, b.id], c: [ex] }), mk({ k: 'adoptedout', w: [g.id, w1.id, w1.sp, kid.id], m: 3, c: [bi], x: { kl: [[kid.id], g.ln] } }), mk({ k: 'grandmaraised', w: [g.id, mom.id, kid.id], m: 1, c: [bi] })];
    Object.keys(D.TEENPREG).forEach((k) => { if (!teen.some((i) => TC.ei[i].k === k)) bad('the kind ' + k + ' of D.TEENPREG is not drawn here'); });
    ST.rumor('pregnant', [g.id], ex, [g.id, b.id, mom.id]);
    [false, true].forEach((soft) => {
      W.softOn = soft; W.cache.clear();
      const look = (what, t) => { const m = SEXRE.exec(t); if (m) bad(what + (soft ? ' (soft)' : '') + ' says “' + m[0] + '”: ' + t.slice(Math.max(0, m.index - 60), m.index + 60)); else n++; };
      teen.forEach((i) => {
        const e = TC.ei[i], t = ST.text(e); if (!ST.teenPreg(e)) bad(e.k + ' is not known as one about someone under 18'); if (BAD.test(t) || t === e.k) bad(e.k + ' reads “' + t + '”');
        look(e.k + '’s words', t); look(e.k + '’s headline', W.headline(e)); look(e.k + '’s page', txt2(dr('s8a event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; })));
        e.w.forEach((id) => look(e.k + '’s diary', ST.diary(P(id), day, { day: day, hour: 23 }).map((x) => x.t).join(' ')));
        [0, 1, 2].forEach((k) => { ['', 'y'].forEach((y) => { const s = W.catchSay({ kind: 'one', key: y + 'e' + i, yours: !!y, e: e, evs: [e], pose: 'talk' }, k); if (s.text !== 'I’m here.') bad('Roger speaks about ' + e.k + ': ' + s.text); }); });
        if (!/I’m here\.$/.test(W.skipSay({ days: 1, e: e, n: 1 }, 1).text)) bad('Roger speaks about ' + e.k + ' after a skip'); if (ST.printable(e)) bad(e.k + ' about someone under 18 would be printed');
      });
      ['now', 'ties', 'mind', 'life'].forEach((tab) => [g, b, mom].forEach((q) => look('the ' + tab + ' tab of ' + ST.full(q), txt2(dr('s8a person ' + tab, (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = tab; })))));
      look('Catch up', txt2(dr('s8a catch', (A2) => UI.catch(A2), (V2) => { V2.range = 'day'; })));
      look('the talk', JSON.stringify([ST.talk(g, mom, { day: day, hour: 18 }), ST.talk(g, b, { day: day, hour: 18 })]));
      { const H4 = DA.harness(ST, TC, { quiet: true }); W.use(H4.A); W.cache.clear(); for (let k = 0; k < 12; k++) { const r = W.rogerLine(H4.A, k); if (r && r.act === 'event' && ST.teenPreg(TC.ei[r.arg])) bad('Roger’s line on Today: ' + r.text); } W.use(A); W.cache.clear(); }
    });
    // The other new kinds, whole, with a diary line and a line from Roger where he has one.
    const we = mk({ k: 'wedding', w: [w1.id, w1.sp], m: 3 }), k2 = P(w2.sp), oth = L.find((q) => q.sex === 'm' && q !== k2 && ST.age(q, day) > 40);
    const evs = [{ k: 'expecting', w: [w2.id, k2.id], m: 3, x: { mo: 3, um: 1 }, c: [dt] }, { k: 'engaged', w: [w2.id, k2.id], x: { shotgun: 1 }, c: [dt] }, { k: 'boyleft', w: [w2.id, k2.id], c: [dt] }, { k: 'miscarried', w: [w1.id, w1.sp], x: { s: 1 }, c: [we] }, { k: 'stillborn', w: [w1.id, w1.sp], m: 3, c: [we] },
      { k: 'fostered', w: [w1.id, w1.sp, oth.id, g.id], m: 3, c: [dt], x: { n: 1 } }, { k: 'fostered', w: [w1.id, w1.sp, oth.id, g.id, b.id], m: 3, c: [dt], x: { n: 2 } }, { k: 'adoption', w: [w1.id, w1.sp, kid.id], m: 3, c: [we], x: { ct: 'Milford', g: 'f' } },
      { k: 'calledoff', w: [w2.id, k2.id], m: 3, c: [dt], x: { b: 1 } }, { k: 'calledoff', w: [w2.id, k2.id], m: 3, c: [dt], x: { r: 1 } }]
      .concat(['bed', 'eng', 'talk'].map((h) => ({ k: 'revealed', w: [w1.id, k2.id, oth.id], m: 4, c: [dt], x: { how: h, by: w1.id, g: -1 } })), [{ k: 'revealed', w: [oth.id, k2.id], m: 4, c: [dt], x: { how: 'bed', by: oth.id, g: -1 } }, { k: 'revealed', w: [oth.id, k2.id], m: 4, c: [dt], x: { how: 'will', by: oth.id, g: -1 } }, { k: 'revealed', w: [w1.id, k2.id, oth.id], m: 4, c: [dt], x: { how: 'clinic', by: -1, g: w1.sp } }, { k: 'revealed', w: [w1.id, k2.id, oth.id], m: 4, c: [dt], x: { how: 'talk', by: -1, g: -1 } }]);
    [true, false].forEach((adult) => { W.softOn = !adult; evs.forEach((o) => { const e = TC.ei[mk(o)], t = ST.text(e);
      if (!t || t === e.k || BAD.test(t) || /undefined|NaN/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (!ST.CATMAP[e.k]) bad(e.k + ' has no group'); if (process.env.SHOW && adult) console.log('  ' + t + ' | ' + W.headline(e));
      if (e.m >= 3 && (!W.headline(e) || /undefined/.test(W.headline(e)))) bad(e.k + ' has no headline');
      const fp = e.w.map((id) => ST.diary(P(id), day, { day: day, hour: 23 }).map((x) => x.t).join(' ')).join(' '); if (!fp.trim() || BAD.test(fp) || /undefined|NaN/.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || /undefined/.test(say.text) || ((e.k === 'miscarried' || e.k === 'stillborn') && say.text !== 'I’m here.')) bad(e.k + ': Roger says ' + (say && say.text)); TC.E.pop(); delete TC.ei[e.i]; }); });
    W.softOn = soft0;
    // The family card.
    const fam = (q) => txt2(dr('s8a family card', (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = 'ties'; }));
    mk({ k: 'miscarried', w: [w1.id, w1.sp], x: { s: 1 }, c: [we] }); if (fam(w1).indexOf('Lost one in ' + ST.year(day)) < 0 || fam(P(w1.sp)).indexOf('Lost one in ') < 0) bad('no Lost one on the family card'); else n++;
    const h2 = TC.H[w2.hh]; w2.kids = []; k2.kids = []; w2.preg = null; w2.sep = k2.sep = 0; w2.ms = k2.ms = day - 1500; w2.b = k2.b = day - 11000; const wk = ST.wantsKid; ST.wantsKid = () => true; try { [w2, k2].forEach((q) => { if (h2 && q.hh === h2.i && fam(q).indexOf('Trying for a baby since ' + ST.year(day - 1500)) < 0) bad('no Trying for a baby since on ' + ST.full(q)); else n++; }); } finally { ST.wantsKid = wk; }
    const c1 = L.find((q) => q.pa[0] >= 0 && q.pa[1] >= 0 && [g, b, oth, w1, w2, k2, P(w1.sp)].indexOf(q) < 0 && !ST.kin(q, oth) && ST.age(q, day) < 40); c1.tf = oth.id; c1.tfe = 0; let pg = fam(c1);
    if (!/Father \(by blood\)\s+Only you know/.test(pg)) bad('no Father (by blood), Only you know: ' + pg.slice(0, 600)); else n++; if (!/(Son|Daughter) \(by blood\)/.test(fam(oth))) bad('the father’s card does not show the child by blood'); else n++;
    ST.rumor('blood', [c1.pa[0], oth.id], dt, [c1.pa[0]], { kid: c1.id }); W.cache.clear(); W.use(A);
    if (!ST.here(P(c1.pa[0])) || W.secretList({ day: day, hour: 23 }).some((s) => s.cat === 'blood' && s.text.indexOf('’s real father') > 0)) n++; else bad('Family secrets does not hold it');
    TC.ei[bi].x.tw = c1.id; kid.bEv = bi; if (fam(kid).indexOf('Twin of ' + c1.fn) < 0) bad('no Twin of on the family card'); else n++;
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S8-A checks changed the town');
  console.log('S8-A: someone under 18 expecting drawn everywhere with nothing said that should not be, the new kinds, the family card, ' + n + ' checks.');
}
// S8-B (R37, R38, R39, D42): the ones who left (the letters, in order, on their page; none of their families in a list),
// a class with its couple, its dead and its reunions, the crowds, a first car, the cars on Main and the craze. On a copy.
{
  const bad = (w) => { fails++; console.log('FAIL S8-B: ' + w); }, W = ST.W, D = ST.D, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); let n = 0;
  const SEXRE = new RegExp('\\b(' + D.SEXW.join('|') + ')\\b', 'i'), soft0 = W.softOn;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, L = TC.live.map(P).filter((q) => ST.here(q) && !q.aw);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { const h = H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); if (H2.fails) bad(H2.bad.join('; ')); return h; } finally { W.use(A); W.cache.clear(); } };
    const mk = (o) => ST.ev(o.k, o.w, { m: o.m || 2, c: o.c || [], x: o.x || {}, h: 0, p: o.p }), ok8 = (w, c) => { if (c) n++; else bad(w); };
    // Someone away with a father or mother here.
    const gone = TC.P.find((q) => q.aw && !q.d && !q.off && !q.jail && q.awWhy !== 'college' && q.awWhy !== 'enlisted' && q.pa.some((id) => id >= 0 && ST.here(P(id)) && !P(id).d));
    const par = P(gone.pa.find((id) => id >= 0 && ST.here(P(id)) && !P(id).d)), sp = ST.mkPerson({ sex: gone.sex === 'm' ? 'f' : 'm', ln: gone.ln, b: gone.b, pa: [-1, -1] }), kid = ST.mkPerson({ sex: 'm', ln: gone.ln, b: day - 2000, pa: gone.sex === 'f' ? [gone.id, sp.id] : [sp.id, gone.id] });
    [sp, kid].forEach((q) => { q.off = 1; q.aw = day; q.hh = -1; q.arr = day; });
    const w0 = mk({ k: 'awaywed', w: [gone.id, sp.id], x: { t: 0 } }), AW = [w0, mk({ k: 'awaybaby', w: [gone.id, kid.id], x: { s: 'm' }, c: [w0] }), mk({ k: 'awaydiv', w: [gone.id, sp.id], x: { yrs: 3 }, c: [w0] }), mk({ k: 'awayjob', w: [gone.id], m: 1, x: { lost: 1 } }), mk({ k: 'awayjob', w: [gone.id], m: 1, x: { j: 2 } }), mk({ k: 'awayill', w: [gone.id], x: { k: 'cancer' } }), mk({ k: 'awaywid', w: [gone.id, sp.id], x: { c: 'a stroke' }, c: [w0] })];
    const LT = AW.map((i) => mk({ k: 'letter', w: [gone.id, par.id], m: 1, c: [i] })).concat([mk({ k: 'letter', w: [gone.id, par.id], m: 1, c: [w0], x: { call: 1 } }), mk({ k: 'letter', w: [gone.id, par.id], m: 1, x: { w: 0 } })]);
    const pg = txt2(dr('s8b away', (A2) => UI.person(A2), (V2) => { V2.arg = gone.id; V2.tab = 'now'; V2.more = 3; }));
    ok8('no A life away on ' + ST.full(gone), pg.indexOf('A life away') >= 0 && pg.indexOf('got a letter from') > 0); LT.concat(AW).forEach((i) => { const e = TC.ei[i], t = ST.text(e); if (!t || t === e.k || BAD.test(t) || / away\.$|someone/.test(t)) bad(e.k + ' reads “' + t + '”'); else n++; if (process.env.SHOW) console.log('  ' + t + ' | ' + W.headline(e)); });
    [['away', 0], ['all', 0]].forEach((f) => { const t = txt2(dr('s8b people', (A2) => UI.people(A2), (V2) => { V2.pf = f[0]; V2.plaz = 9999; })); ok8('someone who never lived here is in People, ' + f[0], t.indexOf(ST.full(kid)) < 0 && t.indexOf(ST.full(sp)) < 0); });
    ok8('no job line for someone who never lived here', ST.jobLine(kid) === 'Never lived here');
    // A class: the couple, the one who died young, the list, the reunion.
    const sch = TC.L.find((l) => l.k === 'school'), y = +Object.keys(TC.cls).find((v) => TC.cls[v].ids.length >= 3), cl = TC.cls[y], a1 = P(cl.ids[0]), b1 = P(cl.ids[1]);
    const we = mk({ k: 'wedding', w: [a1.id, b1.id], m: 3 }), re = mk({ k: 'reunion', w: cl.ids.slice(), x: { y: y, n: cl.ids.length, yr: 10, aw: 1, gone: [] }, p: sch.i });
    const dead = TC.P.find((q) => q.d && q.bur && cl.ids.indexOf(q.id) < 0), g0 = TC.ei[cl.ev].d; dead.b = g0 - 6580; dead.d = g0 - 1500; dead.arr = dead.b;
    const cz = [0, day - 100, L[0].id, 5]; TC.cz = (TC.cz || []).concat([cz]);
    const st = L.filter((q) => q.st === 'student' && ST.age(q, day) >= 13); st.forEach((q, i) => { q.ch = q.ch || {}; q.ch.crowd = Object.keys(D.CROWDS)[i % 5]; });
    const sp8 = txt2(dr('s8b school', (A2) => WP(A2), (V2) => { V2.arg = sch.i; V2.cls = y; }));
    ok8('the school page has no class of ' + y, sp8.indexOf('Class of ' + y) >= 0 && cl.ids.every((id) => sp8.indexOf(P(id).fn) >= 0)); ok8('no class couple', sp8.indexOf('The class couple: ') >= 0); ok8('no line for ' + ST.full(dead), sp8.indexOf('would have been in this class') >= 0); ok8('no reunions on the school page', sp8.indexOf('met in the gym') >= 0);
    if (!TC.flags.schoolClosed) { ok8('no craze on the school page', new RegExp('This year ' + ST.UI.esc(D.CRAZES[0][3]), 'i').test(sp8) && sp8.indexOf('started by') >= 0); ok8('no crowds on the school page', sp8.indexOf('The crowds') >= 0 && /The farm kids · \d/.test(sp8)); }
    const liver = TC.P.find((q) => q.cls === y && !q.d) || a1; ok8('no Class of on the Story tab', txt2(dr('s8b story', (A2) => UI.person(A2), (V2) => { V2.arg = liver.id; V2.tab = 'life'; })).indexOf('Class of ' + y) >= 0);
    ok8('no class reunions in Past years', txt2(dr('s8b past', (A2) => UI.paper(A2), (V2) => { V2.pr = 'all'; })).indexOf('Class reunions') >= 0);
    // A teen: the crowd, a first car, a Friday night on Main; the new kinds with Grown-up content on and off.
    const t1 = st.find((q) => HH(q)) || st[0], t2 = st.find((q) => q !== t1), h1 = HH(t1); t1.b = t2.b = day - 6100; t1.drv = day - 50; ST.T.V.push({ i: ++ST.T.vn, mk: 0, y: 1998, col: 0, c: 40, mi: 90000, own: [[h1.i, day, 2, t1.id, -1]], wr: [], mark: null, at: null }); h1.truck2 = { v: ST.T.vn, who: t1.id };
    ok8('no Runs with', txt2(dr('s8b teen', (A2) => UI.person(A2), (V2) => { V2.arg = t1.id; V2.tab = 'now'; })).indexOf('Runs with ' + D.CROWDS[t1.ch.crowd].replace(/^t/, 'T')) >= 0); ok8('no first car on the household page', txt2(dr('s8b hh', (A2) => UI.hh(A2), (V2) => { V2.arg = h1.i; })).indexOf('’s first car') >= 0);
    ok8('Main St does not cruise', ST.cruises(TC, t1)); { let on = 0; const keep = ST.snapshot, sn = ST.snapshot({ day: day, hour: 12 }); ST.snapshot = () => ({ where: Object.assign({}, sn.where, { [t1.id]: { pl: TC.L.find((l) => l.k === 'diner') ? TC.L.find((l) => l.k === 'diner').i : 0, act: 'cruising Main' } }), at: sn.at }); try { on = String(dr('s8b map', (A2) => UI.map(A2))).indexOf('class="cruise"') >= 0; } finally { ST.snapshot = keep; } ok8('no cars on Main on the Map', on); }
    const pit = mk({ k: 'pit', w: [], m: 1, x: { cr: 'jocks', n: 9 } }), gr = mk({ k: 'grounded', w: [par.id, t1.id], m: 1, x: { d: t2.id } });
    const EV = [pit, gr, mk({ k: 'ranoff', w: [t1.id], m: 3, c: [gr] }), mk({ k: 'firstkiss', w: [t1.id, t2.id], m: 1, c: [pit] }), mk({ k: 'firstcar', w: [t1.id], m: 1, x: { mk: 'Ford', y: 1998, col: 0 } }), mk({ k: 'craze', w: [t1.id], m: 1, x: { i: 0 } }), re, w0, LT[0], mk({ k: 'returned', w: [gone.id], m: 3, x: { why: 'after the divorce', yrs: 5, nw: [kid.id] }, c: [AW[2]] })];
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); EV.forEach((i) => {
      const e = TC.ei[i], t = ST.text(e), hl = W.headline(e); if (process.env.SHOW && !soft) console.log('  ' + t + ' | ' + hl);
      if (!t || t === e.k || BAD.test(t) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + t + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      const fp = e.w.map((id) => ST.diary(P(id), day, { day: day, hour: 23 }).map((x) => x.t).join(' ')).join(' '), page = txt2(dr('s8b event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; }));
      if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”'); if (e.w.some((id) => ST.age(P(id), day) < 18)) [t, hl, fp, page].forEach((s) => { const m = SEXRE.exec(s); if (m) bad(e.k + ' says “' + m[0] + '” about someone under 18'); });
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text)); else n++; }); });
    W.softOn = soft0; ok8('coming home does not say who came along', /with a boy nobody had met/.test(ST.text(TC.ei[EV[9]])) && /nobody’s met|back seat/.test(W.catchSay({ kind: 'one', e: TC.ei[EV[9]], evs: [TC.ei[EV[9]]], key: 'kr' }, 0).text));
    // Old slang slips out when two people talk.
    let sl = 0; for (let k = 0; k < 40 && sl < 3; k++) for (let i = 0; i < L.length && sl < 3; i++) { const a2 = L[i], b2 = L[(i * 7 + k) % L.length]; if (a2 === b2 || ST.age(a2, day) < 30 || ST.age(b2, day) < 20) continue; const tk = ST.talk(a2, b2, { day: day, hour: 18 }, k); if (tk.topic === 'Old words') { sl++; if (!ST.slang(a2).some((s) => tk.lines[0].t.toLowerCase().indexOf(s) >= 0) || BAD.test(JSON.stringify(tk))) bad('slang reads ' + JSON.stringify(tk.lines)); } } ok8('nobody slips into old slang', sl >= 1);
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S8-B checks changed the town');
  console.log('S8-B: letters home, a class and its reunion, the crowds, a first car, the craze and old slang, ' + n + ' checks.');
}
// S8-C (R42, R44, R45): the hard house said once and plainly, for the player only; a search with its line of lights;
// the car keys, supper and Pleasant View. On a copy, with Grown-up content on and off.
{
  const bad = (w) => { fails++; console.log('FAIL S8-C: ' + w); }, W = ST.W, D = ST.D, before = ST.pack(), T0 = ST.T, C0 = ST.C, txt2 = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), soft0 = W.softOn; let n = 0;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, L = TC.live.map(P).filter((q) => ST.here(q) && !q.aw);
    const dr = (name, fn, set) => { const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear(); try { const h = H2.draw(name, () => fn(H2.A), () => set && set(H2.V)); if (H2.fails) bad(H2.bad.join('; ')); return h; } finally { W.use(A); W.cache.clear(); } };
    const mk = (o) => ST.ev(o.k, o.w, { m: o.m || 2, c: o.c || [], x: o.x || {}, h: 0, p: o.p }), ok8 = (w, c) => { if (c) n++; else bad(w); };
    const h0 = TC.H.find((h) => { if (h.gone || h.hard != null) return false; const q = h.m.map(P).find((x) => x.sp >= 0 && P(x.sp).hh === h.i && x.sex === 'm' && !x.sep); return !!q; }), p = h0.m.map(P).find((x) => x.sp >= 0 && x.sex === 'm' && P(x.sp).hh === h0.i), s = P(p.sp);
    const o = L.find((q) => q.hh !== h0.i && ST.age(q, day) > 30 && !ST.kin(q, s)), old = L.filter((q) => q !== o && q !== s && q !== p).sort((a, b) => a.b - b.b)[0], kid = L.find((q) => ST.age(q, day) >= 4 && ST.age(q, day) < 10) || L[0], farm = TC.L.find((l) => l.k === 'farm') || TC.L.find((l) => l.k === 'park');
    const he = mk({ k: 'hardhouse', w: [p.id, s.id], x: { s: 1, nt: o.id }, p: h0.pl }), sib = TC.ei[he];
    const si = mk({ k: 'steppedin', w: [o.id, s.id], c: [he] }), pc = mk({ k: 'policecall', w: [o.id, p.id], c: [he], x: { of: o.id, r: 'word', ln: p.ln }, p: h0.pl }), p2 = mk({ k: 'policecall', w: [o.id, p.id], c: [he], x: { of: o.id, r: 'in', ln: p.ln }, p: h0.pl }), gh = mk({ k: 'gothelp', w: [s.id, o.id], c: [he], x: { s: 1 } });
    const lv = ['g', 'b', 'k', ''].map((g, i) => mk({ k: 'leftwith', w: i % 2 ? [s.id, o.id] : [s.id], m: 3, c: [he], x: { k: i % 2 ? 'friend' : 'sis', g: g, n: g ? 2 : 0, by: p.id } }));
    const wb = mk({ k: 'wentback', w: [s.id, p.id], c: [lv[0]] }), pl = mk({ k: 'planted', w: [p.id, s.id], c: [lv[0]], x: { s: 1, ro: 1 } }), ch = mk({ k: 'charged', w: [p.id], c: [p2], x: { k: 'assault', cs: 0 } }), vd = mk({ k: 'verdict', w: [p.id], c: [ch], x: { k: 'assault', cs: 0, guilty: 1, g: 10, n: 12 } });
    const HARD = [he, si, pc, p2, gh, wb, pl, ch, vd, mk({ k: 'jailed', w: [p.id], c: [vd], x: { mo: 6 } }), mk({ k: 'divorce', w: [s.id, p.id], m: 3, c: [lv[0]], x: { yrs: 9 } })].concat(lv);
    // The search and growing old.
    const EV = []; ['wander', 'child', 'hunt'].forEach((k) => { const w = mk({ k: 'wander', w: [k === 'child' ? kid.id : old.id], x: { k: k } }), se = mk({ k: 'search', w: [k === 'child' ? kid.id : old.id], m: 4, c: [w], p: farm.i, x: { n: 47, k: k, cm: L.slice(0, 20).map((q) => q.id), h1: 22 } }); EV.push(w, se); D.FOUNDAT[k].forEach((x, i) => EV.push(mk({ k: 'found', w: [k === 'child' ? kid.id : old.id, o.id], m: 3, c: [se], p: farm.i, x: { k: k, at: i, n: 47 } }))); });
    const ky = mk({ k: 'keys', w: [old.id, o.id] }), ml = mk({ k: 'meals', w: [old.id, o.id], c: [ky] }), pv = mk({ k: 'pleasantview', w: [old.id], m: 3, c: [ky], x: { kd: 1 } });
    EV.push(ky, ml, pv, mk({ k: 'fender', w: [old.id], x: { w: D.OLDFENDER[0], old: 1 } }));
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); HARD.concat(EV).forEach((i) => {
      const e = TC.ei[i], t = ST.text(e), hl = W.headline(e); if (process.env.SHOW) console.log('  ' + (soft ? '(mild) ' : '') + t + ' | ' + hl);
      if (!t || t === e.k || BAD.test(t) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + t + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      const page = txt2(dr('s8c event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; })), fp = e.w.map((id) => ST.diary(P(id), day, { day: day, hour: 23 }).map((x) => x.t).join(' ')).join(' ');
      if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      if (soft && /\b(hits|assault)\b/i.test(t + ' ' + hl + ' ' + page)) bad(e.k + ' keeps its hard words with Grown-up content off: ' + t);
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text));
      const quiet = HARD.indexOf(i) >= 0; if (quiet && (say.text !== W.QUIET.text || !W.hushRoger(e))) bad(e.k + ': Roger speaks about the hard house: ' + say.text); if (!quiet && say.text === W.QUIET.text) bad(e.k + ': Roger says nothing'); n++; }); });
    W.softOn = false; W.cache.clear();
    ok8('the hard house is not plain: ' + ST.text(sib), ST.text(sib) === ST.full(p) + ' hits his wife.'); ok8('the hard house is not kept for the player alone', ST.hushed(sib) && !ST.printable(sib));
    ok8('the search page has no one looking', /Who went looking/.test(txt2(dr('s8c search', (A2) => UI.event(A2), (V2) => { V2.arg = EV[1]; }))));
    // The household, the two of them, and Only you know.
    h0.hard = he; const hp = txt2(dr('s8c household', (A2) => UI.hh(A2), (V2) => { V2.arg = h0.i; }));
    ok8('the household page does not say it: ' + hp.slice(hp.indexOf('Under this roof'), hp.indexOf('Under this roof') + 700), hp.indexOf('Only you know ' + ST.full(p) + ' hits his wife.') >= 0 && hp.indexOf(o.fn + ' has noticed') >= 0 && hp.indexOf('called the police to the ' + p.ln + ' place') >= 0);
    [p, s].forEach((q) => ok8('nothing on the Now tab of ' + ST.full(q), txt2(dr('s8c now', (A2) => UI.person(A2), (V2) => { V2.arg = q.id; V2.tab = 'now'; })).indexOf('hits his wife') >= 0));
    W.use(A); W.cache.clear(); ok8('Only you know has no Behind closed doors', W.secretList({ day: day, hour: 23 }).some((x) => x.cat === 'home' && x.id === p.id && x.other === s.id)); W.cache.clear();
    const sp = String(dr('s8c secrets', (A2) => UI.secrets(A2), (V2) => { V2.schip = 'home'; })); ok8('no chip for it, or its words are out before the tap', sp.indexOf('Behind closed doors') >= 0 && sp.indexOf('hits his wife') < 0);
    // The lines of light, the ones out there, the one nobody can find.
    TC.search = { d: day, pl: farm.i, p: old.id, who: L.filter((q) => q !== old).slice(0, 40).map((q) => q.id), h0: 0, h1: 23 }; const mp = String(dr('s8c map', (A2) => UI.map(A2))); ok8('no line of lights on the Map', (mp.match(/class="searchline"/g) || []).length === 1 && mp.indexOf('Out searching for ' + old.fn) > 0);
    ok8('nobody is out there', ST.searchAt(TC, P(TC.search.who[0]), 20)[0] === farm.i && ST.nowLine(P(TC.search.who[0]), { pl: farm.i, act: 'out searching' }) === 'Out searching for ' + old.fn && /Missing/.test(ST.nowLine(old, { pl: -2, act: 'missing' })));
    ok8('no search on Today', txt2(dr('s8c today', (A2) => UI.town(A2))).indexOf('are out looking for ' + old.fn) >= 0); TC.search = null;
    // The keys, supper, Pleasant View, a late wedding.
    old.nodrive = 1; old.carer = o.id; old.why.meals = ml; const np = txt2(dr('s8c old', (A2) => UI.person(A2), (V2) => { V2.arg = old.id; V2.tab = 'now'; })); ok8('no Doesn’t drive any more, or no supper', np.indexOf('Doesn’t drive any more') >= 0 && np.indexOf(o.fn + ' brings supper') >= 0);
    ok8('the one who brings it doesn’t say so', txt2(dr('s8c carer', (A2) => UI.person(A2), (V2) => { V2.arg = o.id; V2.tab = 'now'; })).indexOf('Brings ' + old.fn + ' supper') >= 0);
    { const b0 = old.b, sb = s.b; old.b = day - 28200; o.b = day - 25000; const lw = mk({ k: 'wedding', w: [old.id, o.id], m: 3, x: { lk: [p.id] } }), e = TC.ei[lw], say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'klw' }, 0).text; ok8('nothing for a late wedding: ' + say, /blushing|corsage|Good for them/.test(say) && /wasn’t happy about it/.test(ST.text(e))); old.b = b0; s.b = sb; }
    old.aw = day - 1; old.awWhy = ST.PVW; old.awEv = pv; ok8('Pleasant View is not on their line: ' + ST.jobLine(old), ST.jobLine(old) === 'Lives at Pleasant View'); dr('s8c pv', (A2) => UI.person(A2), (V2) => { V2.arg = old.id; V2.tab = 'now'; });
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S8-C checks changed the town');
  console.log('S8-C: the hard house, a search with its lights, the keys, supper and Pleasant View, ' + n + ' checks.');
}
// S8-D (Y5): "Retired in 1994" only where the day is on record; without it the page says Retired and guesses nothing.
{
  const bad = (w) => { fails++; console.log('FAIL S8-D: ' + w); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), p = TC.live.map(P).find((q) => q.st === 'retired' && ST.here(q) && q.last); if (!p) bad('nobody retired here');
    else [0, TC.day - 9000].forEach((d) => {
      p.ret = d; const H2 = DA.harness(ST, TC, { quiet: true }); W.use(H2.A); W.cache.clear();
      const h = String(H2.draw('s8d person', () => UI.person(H2.A), () => { H2.V.arg = p.id; H2.V.tab = 'now'; })).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), y = 'Retired in ' + ST.year(d || TC.day);
      if (H2.fails) bad(H2.bad.join('; ')); if (/undefined|NaN/.test(h)) bad('the page of someone retired shows a hole');
      if (d ? h.indexOf(y) < 0 : /Retired in \d/.test(h)) bad((d ? 'no “' + y + '”' : 'a year nobody knows') + ' on the page of ' + ST.full(p) + ': ' + ST.jobLine(p));
    });
    ['wedMin', 'wedYoung', 'firstGap', 'retAge', 'lh'].forEach((k) => { if (!ST.TUNE[k]) bad('no ST.TUNE.' + k); });
  } catch (x) { bad('threw: ' + x.message); } finally { ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S8-D checks changed the town');
}
// S9-A (R58, R63, R64): the two churches' pages, a church split and the rest in words, Decoration Day, the town's mood.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S9-A: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/;
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], L = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 2, c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const q = ST.pastorAt(TC, 0) || L[0], gr = ST.churchLot(TC, 1), fi = ST.churchLot(TC, 0), a = L.find((p) => p !== q && ST.cgOf(p) === 0), b = L.find((p) => p !== q && p !== a), dead = TC.P.find((p) => p.d && p.bur && ST.full(p));
    // The two churches: who sits together, and one who stopped coming.
    [fi, gr].forEach((l) => { const t = dr('s9a church', (A2) => WP(A2), (V2) => { V2.arg = l.i; }); ok(l.n + ' has no pews or no Sits together', /In the pews most Sundays/.test(t) && /Sits together/.test(t) && !BAD.test(t)); });
    ok('Grace Baptist is paid by the town', dr('s9a grace', (A2) => WP(A2), (V2) => { V2.arg = gr.i; }).indexOf('aid by the town') < 0);
    const lowE = mk({ k: 'low', w: [a.id], x: { s: 1 } }); a.low = day - 90; a.lw = 2; a.why.low = lowE; a.pw = 900; a.drink = 0; a.gl = null;
    { const t = dr('s9a stopped', (A2) => WP(A2), (V2) => { V2.arg = fi.i; }); ok('nobody is listed as stopped coming', /Stopped coming/.test(t) && t.indexOf(ST.full(a)) >= 0 && t.indexOf('Only you know') >= 0); }
    ok('their page does not say it: ' + ST.churchWord(a), ST.churchWord(a) === 'Stopped going to First Church' && dr('s9a person', (A2) => UI.person(A2), (V2) => { V2.arg = a.id; V2.tab = 'mind'; }).indexOf('Stopped going to First Church') >= 0);
    // Every new kind, in words.
    const af = mk({ k: 'affair', w: [q.id, b.id], x: {} }), sp = mk({ k: 'churchsplit', w: [q.id, a.id], m: 4, c: [af], p: gr.i, x: { n: 6, fr: 0, to: 1, hs: [a.hh] } }), ti = TC.E.find((e) => e.k === 'title') || TC.ei[mk({ k: 'title', w: [], m: 4, x: { w: 9, l: 0 } })];
    const EV = [sp, mk({ k: 'churchsplit', w: [q.id, a.id], m: 3, c: [af], p: fi.i, x: { n: 1, fr: 1, to: 0, hs: [a.hh] } }), mk({ k: 'pastorvisit', w: [a.id, q.id], c: [lowE] }), mk({ k: 'switched', w: [a.id, b.id], m: 1, c: [sp], x: { fr: 0, to: 1 } }), mk({ k: 'decoration', w: [], m: 1, x: { n: 96, of: 140, fl: 3, flag: [] } }), mk({ k: 'decoration', w: [], m: 1, x: { n: 1, of: 2, fl: 1, flag: [] } }), mk({ k: 'adopted', w: [a.id, dead.id], c: [dead.dEv] }), mk({ k: 'titlebabies', w: [], c: [ti.i], x: { n: 5, o: 2 } }), mk({ k: 'funeral', w: [dead.id], x: { n: 140, fh: 1 } })];
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); EV.forEach((i) => {
      const e = TC.ei[i], t = ST.text(e), hl = W.headline(e); if (process.env.SHOW) console.log('  ' + t + ' | ' + hl);
      if (!t || t === e.k || BAD.test(t) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + t + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      if (BAD.test(dr('s9a event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; }))) bad(e.k + '’s page shows a hole');
      const fp = e.w.map((id) => (P(id).d ? '' : ST.diary(P(id), day, { day: day, hour: 23 }).map((x) => x.t).join(' '))).join(' '); if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text)); n++; }); });
    W.softOn = false; W.cache.clear();
    const zs = W.skipBig(TC, sp - 1, [], { day: day, hour: 23 }); // (a title won the same day may beat it)
    ok('a split is not the biggest thing of a quiet skip', (zs.k === 'churchsplit' || (zs.k === 'title' && zs.d === day)) && /Half the choir walked out/.test(W.skipSay({ e: TC.ei[sp], days: 7 }, 7).text));
    // The mood tile: the word and what it is about.
    const kid = L[0].sex ? Object.assign(L[0]) : null; TC.tone = { g: 0, f: 0, p: 0, a: 20 }; TC.E.forEach((e) => { if (e.i !== sp && (ST.toneRaise(e) || {}).a) e.k = 'moment'; }); /* (only the split makes them angry here) */ ok('an angry town does not say so', /Angry The church split/.test(dr('s9a today', (A2) => UI.town(A2))));
    const de = mk({ k: 'death', w: [kid.id], m: 4, x: { a: 16, c: 'a wreck' } }); TC.tone.g = 60; { const t = dr('s9a today2', (A2) => UI.town(A2)); ok('a town in mourning does not name the child', t.indexOf('Grieving The ' + kid.ln + (kid.sex === 'f' ? ' girl' : ' boy')) >= 0); } TC.E = TC.E.filter((e) => e.i !== de); delete TC.ei[de]; TC.tone = { g: 0, f: 0, p: 0, a: 0 };
    // The cemetery: flowers, nobody, a flag.
    const y = ST.year(day), g3 = TC.gr.slice(-3); g3[0][1] = y; g3[0][2] = 0; g3[1][1] = y - 12; g3[1][2] = 1; g3[1][3] = -1; P(g3[2][0]).awWhy = 'enlisted';
    { const t = dr('s9a cemetery', (A2) => WP(A2), (V2) => { V2.arg = TC.L.find((l) => l.k === 'cemetery').i; }); ok('the graves say nothing', /Flowers this year/.test(t) && /Nobody comes/.test(t) && /A flag: served/.test(t)); }
    // Decoration Day on Today: before ten, and after.
    let md = day; while (ST.hol(md) !== 'memorial') md++; TC.day = md; TC.min = 720; const H3 = DA.harness(ST, TC, { quiet: true }); mk({ k: 'decoration', d: md, h: 10, w: [], m: 1, x: { n: 96, of: 140, fl: 3, flag: [] } }); W.use(H3.A); W.cache.clear();
    { const t = String(H3.draw('s9a memorial', () => UI.town(H3.A))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); ok('no Decoration Day on Today', /Decoration Day: flowers on 96 graves Nobody came to 44\. Flags for 3 who served/.test(t)); }
    ok('Coming up has no Decoration Day', ST.comingUp({ day: md - 3, hour: 9 }, 7).some((x) => /Decoration Day/.test(x.t || x.text || JSON.stringify(x))));
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S9-A checks changed the town');
  console.log('S9-A: two churches, a split, Decoration Day and the town’s mood, ' + n + ' checks.');
}
// S9-B (R59, R60, R62, R65): the season, fair week, summer jobs, the town's birthday and the time capsule.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S9-B: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25), K = TC.live.map(P).filter((q) => q.st === 'student' && ST.age(q, day) >= 14);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 2, c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const t = K[0], o = G[0], park = TC.L.find((l) => l.k === 'park' && l.bo == null), hall = TC.L.find((l) => l.k === 'hall'), sch = TC.L.find((l) => l.k === 'school'), shop = TC.L.find((l) => l.biz && !l.biz.closed && l.k === 'grocery') || TC.L.find((l) => l.biz && !l.biz.closed && l.k === 'diner');
    // The season: a schedule with results, names with their place on the team, and tonight's game.
    const y = ST.year(day), RV = ST.D.RIVALS.filter((r) => !TC.N || r !== TC.N.name).slice(0, 7).concat([TC.N ? TC.N.name : 'Milford']);
    const g1 = mk({ k: 'game', w: [t.id], d: day - 7, h: 21, m: 1, p: -1, x: { opp: RV[0], us: 21, them: 18, home: 0, po: 'K' } });
    const T1 = Object.assign({ w: 1, l: 0, g: 1 }, { sched: RV.map((r, i) => (i ? [r, i % 2, day + i * 7] : [r, 0, day - 7, 21, 18, g1])), rost: K.slice(0, 5).map((q, i) => [['QB', 'RB', 'WR', 'K', 'L'][i], q.id, i === 1 ? 1 : 0]) });
    TC.team[y] = T1; TC.recs[RV[1]] = [3, 1];
    { const h = flat(H2.draw('s9b team', () => UI.teamCard(H2.A))); ok('This season has no schedule: ' + h.slice(0, 200), /This season/.test(h) && h.indexOf('At ' + RV[0]) >= 0 && /Won 21 to 18/.test(h) && /We’re 3 and 1 against them/.test(h) && /Quarterback/.test(h) && /Running back, hurt/.test(h) && !BAD.test(h)); }
    ok('the school’s page has no season', /This season/.test(dr('s9b school', (A2) => WP(A2), (V2) => { V2.arg = sch.i; })));
    ok('a win does not say who won it: ' + ST.text(TC.ei[g1]), /(winner|late kick)\.$/.test(ST.text(TC.ei[g1])));
    { let f = day; while (ST.ymd(f).dow !== 5) f++; T1.sched[1] = [RV[1], 0, f]; const day0 = TC.day, mv = ST.gameMoved; TC.day = f; ST.gameMoved = () => false; const H3 = DA.harness(ST, TC, { quiet: true, day: f, hour: 12 }); W.use(H3.A); W.cache.clear(); const h = flat(H3.draw('s9b friday', () => UI.town(H3.A))); ST.gameMoved = mv; TC.day = day0; W.use(H2.A); W.cache.clear(); ok('Today does not say who plays tonight', h.indexOf('Friday night lights') >= 0 && h.indexOf('Tonight: at ' + RV[1]) >= 0); }
    // Fair week on Today, the park's winners, a summer job and a fair project on a person.
    const pj = mk({ k: 'project', w: [t.id], m: 1, c: [t.bEv], x: { k: 'steer' } }), ch = mk({ k: 'champion', w: [t.id], m: 3, h: 11, p: park ? park.i : -1, c: [pj], x: { k: 'steer' } }), au = mk({ k: 'auction', w: [t.id, o.id], h: 14, p: park ? park.i : -1, c: [ch], x: { amt: 900, k: 'steer', by: 'owes', biz: shop.i, par: G[1].id } });
    { const y9 = y + 1, s9 = ST.fairSat(y9), d0 = TC.day, sv = [TC.ei[ch].d, TC.ei[au].d]; TC.day = s9 - 1; TC.ei[ch].d = s9 - 2; TC.ei[au].d = s9 - 1; const H3 = DA.harness(ST, TC, { quiet: true, day: s9 - 1, hour: 16 }); W.use(H3.A); W.cache.clear(); const h = flat(H3.draw('s9b fair', () => UI.town(H3.A))); TC.day = d0; TC.ei[ch].d = sv[0]; TC.ei[au].d = sv[1]; W.use(H2.A); W.cache.clear();
      ok('Today has no fair week: ' + (h.match(/Fair week.{0,300}/) || [h.length])[0], /Fair week/.test(h) && /took grand champion/.test(h) && /The demolition derby Saturday at 8/.test(h) && /The fair queen Today at 8/.test(h)); }
    TC.fy[y] = { pie: o.id, champ: t.id, ck: 'steer', queen: -1, ribbons: [[K[1].id, 'quilt']] };
    if (park) { const h = dr('s9b park', (A2) => WP(A2), (V2) => { V2.arg = park.i; }); ok('the park has no winners', /Won at the fair/.test(h) && /grand champion steer/.test(h) && /best pie/.test(h) && !BAD.test(h)); }
    t.fp = { k: 'steer', d: day - 30, ev: pj }; ok('a fair project does not show', /Raising a steer for the fair/.test(dr('s9b project', (A2) => UI.person(A2), (V2) => { V2.arg = t.id; V2.tab = 'now'; })));
    t.sj = { pl: shop.i, until: day + 30, k: 'summer', ev: -1 }; ok('the summer job is not under the name: ' + ST.jobLine(t), ST.jobLine(t) === 'Summer: ' + ST.plName(shop)); t.sj = null;
    // The capsule: sealed until it is opened, then every item with where they are now.
    const dead = TC.P.find((p) => p.d && ST.full(p)), it = [[o.id, 'letter', 'To whoever opens this: we did our best.'], [dead.id, 'oldletter', 'Take a pie to the new people.'], [t.id, 'drawing', 'A crayon drawing of a horse.']];
    const ju = mk({ k: 'jubilee', w: [], m: 3, p: hall.i, x: { n: 40 } }), ca = mk({ k: 'capsule', w: [o.id, t.id], m: 3, h: 14, p: hall.i, c: [ju], x: { y: y - 25, open: y } }), cp = { ev: ca, open: day + 9, y: y - 25, items: it }; TC.cap = [cp];
    { const h = dr('s9b sealed', (A2) => UI.event(A2), (V2) => { V2.arg = ca; }); ok('a sealed capsule shows its words, or no items', /What went in/.test(h) && /A letter from the mayor/.test(h) && h.indexOf('we did our best') < 0); }
    ok('the hall does not say when it is opened', /Under the flagpole/.test(dr('s9b hall', (A2) => WP(A2), (V2) => { V2.arg = hall.i; })));
    ok('Coming up has no capsule', ST.comingUp({ day: day, hour: 9 }, 14).some((x) => /time capsule is opened/.test(x.t)));
    const co = mk({ k: 'capsuleopen', w: [o.id, t.id, G[2].id], m: 4, h: 14, p: hall.i, c: [ca], x: { y: y - 25, n: 1, of: 3, rd: [o.id, G[2].id, t.id], ci: 0 } }); cp.done = co;
    { const h = dr('s9b opened', (A2) => UI.event(A2), (V2) => { V2.arg = co; }); ok('an opened capsule does not say who and where they are now: ' + h.slice(0, 400), /What was in it/.test(h) && h.indexOf('we did our best') >= 0 && h.indexOf('Read out by ' + ST.full(G[2])) >= 0 && h.indexOf(ST.jobLine(dead)) >= 0 && !BAD.test(h)); }
    ok('the capsule is not the biggest thing of a quiet skip', W.skipBig(TC, co - 1, [], { day: day, hour: 23 }).k === 'capsuleopen');
    // Every new kind, in words, on its page, in a diary and from Roger.
    const EV = [g1, pj, ch, au, ju, ca, co, mk({ k: 'project', w: [t.id], m: 1, x: { k: 'quilt' } }), mk({ k: 'champion', w: [t.id], m: 3, c: [pj], x: { k: 'garden' } }), mk({ k: 'injured', w: [t.id], m: 3, c: [g1], x: { opp: RV[0], home: 0 } }), mk({ k: 'offer', w: [t.id], m: 3, c: [g1], x: { po: 'QB' } }), mk({ k: 'coachfired', w: [o.id], m: 3, x: { yrs: 9 } }), mk({ k: 'fairqueen', w: [t.id], p: park ? park.i : -1, c: [t.bEv] }), mk({ k: 'derby', w: [o.id, G[1].id], m: 1, x: { n: 6, mk: 'Ford', y: 1990, win: 1 } }), mk({ k: 'derby', w: [o.id], m: 1, x: { n: 6, mk: 'Dodge', y: 1990, win: 0 } })];
    const sj = mk({ k: 'summerjob', w: [t.id], m: 1, p: shop.i, x: { k: shop.k } }); EV.push(sj, mk({ k: 'summerjob', w: [t.id], m: 1, p: park ? park.i : shop.i, x: { k: 'pool' } }), mk({ k: 'firstcheck', w: [t.id], m: 1, p: shop.i, c: [sj], x: { amt: 120, w: 1 } }), mk({ k: 'summerend', w: [t.id], m: 1, p: shop.i, c: [sj], x: { k: shop.k, w: 0 } }), mk({ k: 'firedsummer', w: [t.id, o.id], p: shop.i, c: [sj] }));
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); EV.forEach((i) => {
      const e = TC.ei[i], x = ST.text(e), hl = W.headline(e); if (process.env.SHOW) console.log('  ' + x + ' | ' + hl);
      if (!x || x === e.k || BAD.test(x) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + x + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      if (BAD.test(dr('s9b event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; }))) bad(e.k + '’s page shows a hole');
      const fp = e.w.map((id) => (P(id).d ? '' : ST.diary(P(id), day, { day: day, hour: 23 }).map((z) => z.t).join(' '))).join(' '); if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text)); n++; }); });
    ok('the auction does not say why', /owed .* a favor/.test(dr('s9b why', (A2) => UI.event(A2), (V2) => { V2.arg = au; })));
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S9-B checks changed the town');
  console.log('S9-B: football, the fair, summer jobs and the time capsule, ' + n + ' checks.');
}
// S9-C (R52, R54): whose land a farm is, what is owed on it, the union vote, the strike on Today and the Map, who crossed.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S9-C: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25 && ST.age(q, day) < 60 && !q.ill && !q.out && !q.jail);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 2, c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const farm = TC.L.find((l) => l.k === 'farm'), mill = TC.L[TC.millId], b = mill.biz, hall = TC.L.find((l) => l.k === 'hall'), y = ST.year(day), f0 = TC.L.filter((l) => l.k === 'farm' && l !== farm)[0];
    // The land: acres, whose, since when; what is owed on it, for the player only.
    const o = G.find((q) => !q.job) || G[0], h0 = TC.H[o.hh]; Object.assign(farm, { fam: 'Brandt', ac: 300, fs: ST.dnum(1931, 3, 4), corp: 0, own: o.id, fh: h0.i, sold: undefined }); farm.biz.closed = 0; delete farm.sold; o.job = { role: 'owner', pl: farm.i, since: day - 900 }; o.st = 'work';
    { const h = dr('s9c farm', (A2) => WP(A2), (V2) => { V2.arg = farm.i; }); ok('the farm’s page does not say whose land it is: ' + (h.match(/The land.{0,120}/) || [''])[0], /The Brandt place/.test(h) && /Acres 300/.test(h) && /Family land since 1931/.test(h) && !BAD.test(h)); }
    const ll = mk({ k: 'landloan', w: [o.id], m: 1, p: farm.i, d: day - 400, c: [TC.foundEv], x: { ac: 40, amt: 9000 } }); h0.fd = Math.round(ST.landV(farm, day) * 0.9); h0.why.land = ll;
    { const d = W.landDebt(o), h = dr('s9c debt', (A2) => UI.person(A2), (V2) => { V2.arg = o.id; V2.tab = 'now'; }); ok('what is owed on the farm does not show', d && /too close/.test(d.sub) && h.indexOf(flat(d.text).trim()) >= 0 && /Only you know/.test(h)); W.use(H2.A); W.cache.clear(); ok('Only you know has no farm debt', W.secretList({ day: day, hour: 23 }).some((x) => x.key === 'fd' + o.id)); }
    if (f0) { const sv = [f0.corp, f0.own, f0.n, f0.biz.closed]; f0.corp = 1; f0.own = -1; f0.n = 'Tri-County Farms'; f0.biz.closed = 0; const h = dr('s9c company', (A2) => WP(A2), (V2) => { V2.arg = f0.i; }); ok('a company’s farm does not say so', /Company land/.test(h) && !BAD.test(h)); f0.corp = sv[0]; f0.own = sv[1]; f0.n = sv[2]; f0.biz.closed = sv[3]; }
    // The strike: the card on Today, the picket line on the Map, the mill's page, and who crossed.
    b.closed = 0; const L = G.filter((q) => q !== o).slice(0, 9); L.forEach((q) => { q.job = { role: 'line worker', pl: mill.i, since: day - 2000, sh: 0 }; q.st = 'work'; if (b.staff.indexOf(q.id) < 0) b.staff.push(q.id); });
    const uv = mk({ k: 'unionvote', w: [L[0].id], m: 4, h: 19, p: hall.i, d: day - 1100, c: [TC.foundEv], x: { won: 1, n: 5, no: 3, yes: L.slice(0, 5).map((q) => q.id) } }); b.union = 1; b.uv = uv;
    let d1 = day; while (ST.ymd(d1).dow !== 3 || ST.hol(d1)) d1--; const back = day - d1; TC.day = d1; const K = ST.K(TC); K.wd = null; K.at = null;
    const st = mk({ k: 'strike', w: [L[0].id], m: 5, h: 7, d: d1 - 40, p: mill.i, c: [uv], x: { n: 9 } }), cx = mk({ k: 'crossed', w: [L[8].id], m: 3, h: 6, d: d1, p: mill.i, c: [st], x: { n: 41 } }); void back;
    b.stk = { ev: st, d: d1 - 40, until: d1 + 40, lead: L[0].id, n: 9, cr: [L[8].id], sb: 0 }; TC.live.map(P).forEach((q) => { q.stk = 0; }); L.slice(0, 8).forEach((q) => { q.stk = d1 - 40; }); L[8].why.scab = cx;
    const H3 = DA.harness(ST, TC, { quiet: true, day: d1, hour: 10 }); W.use(H3.A); W.cache.clear();
    { const h = flat(H3.draw('s9c today', () => UI.town(H3.A))); ok('Today has no strike: ' + (h.match(/The strike at the mill.{0,120}/) || [''])[0], /The strike at the mill/.test(h) && /Day 41: eight hands still out/.test(h) && h.indexOf(ST.full(L[8]) + ' has crossed the line') >= 0); }
    { W.cache.clear(); const m = H3.draw('s9c map', () => UI.map(H3.A)); ok('the Map has no picket line', m.indexOf('class="picket"') >= 0 && /The picket line at the mill/.test(m)); }
    ok('a striker is not at the gate at ten: ' + ST.whereIs(L[1], d1, 10).act, L.slice(0, 8).filter((q) => ST.whereIs(q, d1, 10).act === 'on the picket line').length >= 6);
    ok('a striker is still at work under the name: ' + ST.jobLine(L[1]), /^On strike from /.test(ST.jobLine(L[1])));
    { const h = flat(H3.draw('s9c mill', () => WP(H3.A), () => { H3.V.arg = mill.i; })); ok('the mill’s page has no union', /The union/.test(h) && /The last vote/.test(h) && /5 to 3, yes/.test(h) && !BAD.test(h)); ok('the mill hires and runs steady in a strike, or its union is under the staff', /On strike/.test(h) && !/hiring|Steady/.test(h.split('The union')[0]) && h.indexOf('The union') < h.indexOf('Staff')); }
    { const h = flat(H3.draw('s9c crossed', () => UI.person(H3.A), () => { H3.V.arg = L[8].id; H3.V.tab = 'now'; })); ok('who crossed does not show on the person', /Crossed the picket line/.test(h) && h.indexOf(ST.year(d1) + ', day 41 of the strike') >= 0); }
    // (S9 review) A strike over today leads Today; the penny auction lists nobody twice; what a secret calls the other one.
    { const se = mk({ k: 'strikeend', w: [L[0].id], m: 4, h: 9, d: d1, p: mill.i, c: [st], x: { n: 41, won: 1, cr: 1 } }), sk = b.stk; b.stk = null; W.cache.clear(); const h = flat(H3.draw('s9c over', () => UI.town(H3.A))); ok('Today does not say the strike is over', /It’s over, after 41 days/.test(h)); b.stk = sk; TC.E.pop(); delete TC.ei[se]; }
    { const w = TC.live.map(P).find((q) => q.sex === 'f' && q.sp >= 0), s = (key, cat) => ({ key: key, id: w.id, other: w.sp, cat: cat }), g = (k, c) => W.secretOther(s(k + w.id, c)); ok('a secret names the other one wrong: ' + [g('lo'), g('hh'), g('l'), g('tr')].join(', '), g('lo') === 'Her husband' && g('tr') === 'Her husband' && g('hh') === 'Her husband' && g('l') === 'Lent the money'); }
    { const j = G.find((q) => ST.full(q) !== '' && q.sex === 'm'), sf = ST.sfx; ST.sfx = () => ' Jr.'; const e = { i: TC.eid + 5, k: 'offer', d: day, w: [j.id], m: 2, x: {}, c: [] }; ok('a Jr. gets two full stops: ' + ST.text(e), !/\.\./.test(ST.text(e)) && /Jr\. They/.test(ST.text(e))); ST.sfx = sf; }
    { const c = TC.live.map(P).find((q) => ST.age(q, day) < 1) || null; if (c) { const ch0 = c.d; c.d = c.b + 100; ok('a baby’s row shows the age 0', !/<span>0<\/span>/.test(UI.prow(c))); c.d = ch0; } }
    TC.day = day; W.use(H2.A); W.cache.clear();
    { const h = dr('s9c vote', (A2) => UI.event(A2), (V2) => { V2.arg = uv; }); ok('the vote does not say who voted yes', /Voted yes · 5/.test(h) && h.indexOf(ST.full(L[2])) >= 0); }
    // Every new kind, in words, on its page, in a diary and from Roger.
    const fa = mk({ k: 'farmauction', w: [o.id, G[3].id], m: 3, h: 10, p: farm.i, c: [ll], x: { ac: 300, fam: 'Brandt', fd: 60000, v: 70000, y: 1931 } }), fh = mk({ k: 'farmhurt', w: [o.id], p: farm.i, c: [TC.foundEv] });
    const hb = mk({ k: 'harvestbee', w: [o.id].concat(L.map((q) => q.id)), m: 4, h: 5, p: farm.i, c: [fh], x: { n: 9, d: 0, of: o.id } });
    const EV = [uv, st, cx, ll, fa, fh, hb, mk({ k: 'pennyauction', w: [o.id].concat(L.map((q) => q.id)), m: 4, h: 11, p: farm.i, c: [fa], x: { n: 9, fam: 'Brandt' } }), mk({ k: 'farmsplit', w: [o.id, L[0].id], m: 3, p: farm.i, c: [ll], x: { fam: 'Brandt', buy: 1, ac0: 300, ac: 300, amt: 9000, n: 1 } }), mk({ k: 'farmsplit', w: [o.id, L[0].id], m: 3, p: farm.i, c: [ll], x: { fam: 'Brandt', buy: 0, ac0: 300, ac: 180, amt: 0, n: 1 } }),
      mk({ k: 'landsold', w: [o.id], m: 3, p: farm.i, c: [ll], x: { fam: 'Brandt', ac: 300, y: 1931, co: 1, by: -1 } }), mk({ k: 'landsold', w: [o.id, L[1].id], m: 3, p: farm.i, c: [ll], x: { fam: 'Brandt', ac: 300, y: 0, co: 0, by: L[1].id } }), mk({ k: 'unionvote', w: [L[0].id], m: 4, h: 19, p: hall.i, c: [TC.foundEv], x: { won: 0, n: 3, no: 9, yes: [] } }), mk({ k: 'strikefund', w: [G[4].id], h: 11, c: [st], x: { amt: 1200, n: 1 } }),
      mk({ k: 'strikeend', w: [L[0].id], m: 4, h: 15, p: mill.i, c: [st], x: { n: 62, won: 1, cr: 1 } }), mk({ k: 'strikeend', w: [L[0].id], m: 4, h: 15, p: mill.i, c: [st], x: { n: 62, won: 0, cr: 1 } }), mk({ k: 'strikeend', w: [L[0].id], m: 4, h: 15, p: mill.i, c: [st], x: { n: 62, won: 0, cr: 0, sh: 1 } }), mk({ k: 'arrived', w: [L[3].id], m: 3, p: TC.H[L[3].hh].pl, c: [st], x: { role: 'line worker', sb: 1, n: 1 } })];
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); EV.forEach((i) => {
      const e = TC.ei[i], x = ST.text(e), hl = W.headline(e); if (process.env.SHOW) console.log('  ' + x + ' | ' + hl);
      if (!x || x === e.k || BAD.test(x) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + x + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      if (BAD.test(dr('s9c event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; }))) bad(e.k + '’s page shows a hole');
      const fp = e.w.slice(0, 3).map((id) => (P(id).d ? '' : ST.diary(P(id), e.d, { day: day, hour: 23 }).map((z) => z.t).join(' '))).join(' '); if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text)); n++; }); });
    { const h = dr('s9c bee', (A2) => UI.event(A2), (V2) => { V2.arg = hb; }); ok('the harvest does not say who came', /Who came · 9/.test(h)); ok('the harvest lists people twice', h.split(ST.full(L[3])).length <= 3); }
    TC.flags.millClosed = 0; ok('the strike is not a legend’s kind', !!ST.D.LORE.strike);
    { const r = { i: 1e6, k: 'scab', v: [{ w: [L[8].id] }], ev: cx, kn: {}, born: d1 }; ok('the talk about crossing reads “' + ST.rumorText(r, 0) + '”', /crossed the picket line in \d{4}/.test(ST.rumorText(r, 0))); }
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S9-C checks changed the town');
  console.log('S9-C: farms, the union and the strike, ' + n + ' checks.');
}
// S10-A (R68, R70, R71, R72): the weather book, floods and the buyout, world days, the draft and the stone.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S10-A: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, y = ST.year(day), H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 2, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const pk = TC.L.find((l) => l.k === 'park' && l.bo == null), home = TC.L.find((l) => l.k === 'home' && l.hh.length), old = G.slice().sort((a, b) => a.b - b.b).find((q) => !q.back && !q.off && (q.arr || q.b) < ST.dnum(1969, 0, 1) && ST.year(q.b) < 1950) || null, men = G.filter((q) => q.sex === 'm'), g = G[0], g2 = G[1], fa = men[0];
    // The weather page: the records and the last years.
    TC.rec = { from: 1966, hi: [104, ST.dnum(1983, 6, 4)], lo: [-14, ST.dnum(1977, 0, 9)], snow: [21, ST.dnum(1996, 0, 7)], wetrun: [14, ST.dnum(1993, 6, 2)] }; for (let k = 1967; k < y; k++) TC.wyH[k] = k === 1983 ? 'hd0104/3' : (k < 1983 && TC.wyH[k]) || 'mm170/20'; // (no hotter Fourth since)
    { const h = dr('s10a weather', (A2) => UI.weather(A2)); ok('the weather page has no records: ' + h.slice(-300), /Records since 1966/.test(h) && /104/.test(h) && /1983/.test(h) && /1996/.test(h) && !BAD.test(h)); ok('the weather page has no last years', h.indexOf(String(y - 1)) >= 0); }
    // The Fourth and its history on the tile.
    { let d4 = day; while (ST.ymd(d4).m !== 6 || ST.ymd(d4).d !== 4) d4++; const w0 = TC.wx, D0 = TC.day; TC.day = d4; TC.wx = Object.assign({}, w0, { hi: 103, lo: 74, k: 'sun', sf: 0 }); const H3 = DA.harness(ST, TC, { quiet: true, day: d4, hour: 15 }); W.use(H3.A); W.cache.clear(); const h = flat(H3.draw('s10a fourth', () => UI.town(H3.A))); ok('Today does not say it is the hottest July 4th since 1983: ' + W.wxPast(H3.A.now()), /ottest July 4th since 1983/.test(h)); TC.wx = w0; TC.day = D0; W.use(H2.A); W.cache.clear(); }
    // Flooded, bought out, a green with a bench and a stone with names.
    { const l = TC.L.find((x) => x.k === 'home' && x.z === 'creek' && x.b < ST.dnum(1996, 0, 1)) || home, f1 = mk({ k: 'flood', d: ST.dnum(1996, 3, 4), m: 4, x: { levee: 0 } }), f2 = mk({ k: 'flood', d: ST.dnum(2003, 4, 9), m: 4, x: { levee: 0 } }); TC.E.sort((a, b) => a.d - b.d || a.i - b.i); void f1; ST.kset(l, 'fl').fl = [2, TC.ei[f2].d]; const h = dr('s10a flooded', (A2) => WP(A2), (V2) => { V2.arg = l.i; }); ok('a house says nothing of the floods', /Flooded [\d, and]*1996[\d, and]*2003/.test(h)); }
    const d1 = mk({ k: 'draftnight', w: men.slice(0, 3).map((q) => q.id), d: ST.dnum(1969, 11, 1), h: 20, m: 4, x: { n: 9, y: 0, low: 3, no: 12 } }), lost = TC.P.find((q) => q.d && q.sex === 'm');
    const ka = mk({ k: 'killedaway', w: [lost.id], d: lost.d, h: 10, m: 5, c: [d1], x: { war: 'Vietnam' } }); TC.stone = [[lost.id, 1970, 'Vietnam', 0], [men[2].id, 1971, 'Vietnam', 1]];
    const vote = mk({ k: 'vote', w: [g.id], m: 3, x: { k: 'buyout', pass: 1, y: [g.id], n: [] } }), bench = mk({ k: 'bench', w: [lost.id], p: pk.i, m: 3, h: 15, c: [vote], x: {} }); ST.kset(pk, 'bench').bench = [lost.id, bench];
    { const h = dr('s10a park', (A2) => WP(A2), (V2) => { V2.arg = pk.i; }); ok('the park has no stone', /The names on the stone/i.test(h) && h.indexOf(ST.full(lost)) >= 0 && /issing/.test(h)); ok('the park has no bench', /bench/i.test(h)); ok('the park has a hole', !BAD.test(h)); }
    // Where they were, on the Story tab, and where the town was, on the day's own page.
    const wd = mk({ k: 'worldday', w: [], d: day - 3000, h: 9, m: 4, x: { k: 'towers', at: { [pk.i]: [g.id, g2.id] }, h: 40 } }), g0 = [g.arr, g.back, g.off]; g.arr = Math.min(g.arr || g.b, day - 4000);
    { const h = dr('s10a story', (A2) => UI.person(A2), (V2) => { V2.arg = g.id; V2.tab = 'life'; }); ok('the Story tab does not say where they were: ' + h.slice(0, 400), /Where they were/.test(h) && !BAD.test(h)); }
    { const h = dr('s10a worldday', (A2) => UI.event(A2), (V2) => { V2.arg = wd; }); ok('the day does not say where the town was: ' + h.slice(0, 500), /Where the town was/.test(h) && /At home 40/.test(h) && / 2 /.test(h) && !BAD.test(h)); }
    { const h = dr('s10a lottery', (A2) => UI.event(A2), (V2) => { V2.arg = d1; }); ok('the lottery lists no numbers', !BAD.test(h) && /number/i.test(h)); }
    [g.arr, g.back, g.off] = g0;
    { const o0 = TC.flags.wxlet, rec = mk({ k: 'recordwx', w: [], d: day - 2, h: 15, m: 3, x: { k: 'hi', v: 104, was: 103, wasY: 1983 } }); TC.flags.wxlet = [g.id, rec, 1983]; let hit = 0; for (let s = 0; s < 60 && !hit; s++) { const o = ST.realTalk(g, G[2 + s % 20], { day: day, hour: 10, min: 0 }, s, (a) => a[0]); if (o && /I was here in 1983/.test(o.x[0])) hit = 1; } ok('nobody brings up the worse year', hit); TC.flags.wxlet = o0; }
    // Every new kind, in words, on its page, in a diary and from Roger (who is quiet on the hard news).
    const sv = mk({ k: 'drafted', w: [men[3].id], m: 3, d: day, c: [d1], x: { why: 'drafted', dn: 12 } }), dry = mk({ k: 'drought', w: [], m: 3 });
    const EV = [d1, ka, vote && bench, wd, sv, ...['hi', 'lo', 'snow', 'wetrun'].map((k) => mk({ k: 'recordwx', m: 3, h: 15, x: { k: k, v: 21, was: 18, wasY: 1983 } })), ...ST.D.WORLDDAYS.map((w) => mk({ k: 'worldday', h: w[3], m: 4, x: { k: w[4], at: { [pk.i]: [g.id] }, h: 3 } })), mk({ k: 'wellsdry', w: [g.id], p: TC.L.find((l) => l.k === 'farm').i, m: 3, c: [dry], x: { n: 2 } }), mk({ k: 'wellsdry', w: [], m: 3, c: [dry], x: { n: 3 } }), ...ST.D.CREEKLOW.map((x, i) => mk({ k: 'creeklow', c: [dry], x: { f: i } })), mk({ k: 'dryend', c: [dry], x: { n: 3 } }),
      mk({ k: 'boughtout', w: [g.id], p: home.i, c: [vote], x: { amt: 42000, to: home.i } }), mk({ k: 'boughtout', w: [g.id, g2.id], p: home.i, c: [vote], x: { no: 1, yrs: 31 } }), mk({ k: 'worldpeace', w: [g.id, g2.id], p: pk.i, h: 9, c: [wd] }), mk({ k: 'pulledstrings', w: [fa.id, men[1].id], c: [d1], x: { s: 1, k: 'draft' } }), mk({ k: 'ran', w: [men[1].id], m: 3, c: [d1], x: { pa: fa.id } }), mk({ k: 'missing', w: [men[2].id], m: 4, c: [sv], x: { war: 'Vietnam' } }), mk({ k: 'warhome', w: [men[3].id], m: 3, c: [sv], x: { war: 'Vietnam' } }), mk({ k: 'memorial', w: [lost.id], p: pk.i, m: 3, h: 10, c: [ka], x: { war: 'Vietnam', n: 1, first: 1, mia: 0 } }), mk({ k: 'memorial', w: [men[2].id], p: pk.i, m: 3, h: 10, c: [ka], x: { war: 'Vietnam', n: 2, first: 0, mia: 1 } })];
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); EV.forEach((i) => {
      const e = TC.ei[i], x = ST.text(e), hl = W.headline(e); if (process.env.SHOW) console.log('  ' + x + ' | ' + hl);
      if (!x || x === e.k || BAD.test(x) || !ST.CATMAP[e.k]) bad(e.k + ' reads “' + x + '”'); if (e.m >= 3 && (!hl || BAD.test(hl))) bad(e.k + ' has no headline');
      if (BAD.test(dr('s10a event ' + e.k, (A2) => UI.event(A2), (V2) => { V2.arg = i; }))) bad(e.k + '’s page shows a hole');
      const fp = e.w.slice(0, 3).map((id) => (P(id).d ? '' : ST.diary(P(id), e.d, { day: day, hour: 23 }).map((z) => z.t).join(' '))).join(' '); if (BAD.test(fp)) bad(e.k + '’s diary reads “' + fp + '”');
      const say = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'k' + e.k }, 0); if (!say || !say.text || BAD.test(say.text)) bad(e.k + ': Roger says ' + (say && say.text)); if (/^(killedaway|missing|drafted)$/.test(e.k) && say.text.length > 40) bad(e.k + ': Roger is not quiet: ' + say.text); n++; }); });
  } catch (x) { bad('threw: ' + x.message + ' ' + (x.stack || '').split('\n').slice(1, 3).join(' ')); } finally { W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(A); W.cache.clear(); }
  if (ST.pack() !== before) bad('the S10-A checks changed the town');
  console.log('S10-A: the weather book, floods, world days, the draft and the stone, ' + n + ' checks.');
}
// S10-B (R69, R55, R74, R75): what a house has, Main St from outside, what the town has lost, manners by the year.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S10-B: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 3, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const g = G[0], g2 = G[1], gro = TC.L.find((l) => l.k === 'grocery') || TC.L.find((l) => l.biz && !l.biz.pub), bank = TC.L.find((l) => l.k === 'bank'), clinic = TC.L.find((l) => l.k === 'clinic'), hall = TC.L.find((l) => l.k === 'hall'), home = TC.L.find((l) => l.k === 'home' && l.hh.length), h0 = TC.H[home.hh[0]];
    TC.H.forEach((h, i) => { h.tech = i % 3 ? 97 : 1; }); h0.tech = 1 | 2 | 128;
    { const h = dr('s10b hh', (A2) => UI.hh(A2), (V) => { V.arg = h0.i; }); ok('the household does not say what it has: ' + h.slice(0, 300), /Has color TV, a party line/.test(h) && !BAD.test(h)); }
    { const h = dr('s10b today', (A2) => UI.town(A2)); ok('Today has no Who has what', /Who has what/.test(h) && /\d+ of \d+ homes/.test(h) && !BAD.test(h)); }
    const box = mk({ k: 'bigbox', d: day - 9000, m: 4 }), ch = mk({ k: 'chainbuy', d: day - 8000, w: [g.id, g2.id], p: gro.i, c: [box], x: { amt: 30000, was: 'Weir Grocery', nn: 'Pantry Fair', yrs: 12, let: g2.id } }), bb = mk({ k: 'bankbought', m: 4, d: day - 7000, w: [g2.id], p: bank.i, x: { was: 'Farmers Bank', nn: 'Tri-County Savings' } });
    ST.kset(gro, 'chain').chain = ch; TC.bank.rule = 1; TC.bank.sold = bb;
    { const h = dr('s10b chain', (A2) => WP(A2), (V) => { V.arg = gro.i; }); ok('the shop does not say a chain bought it', new RegExp('Bought by a chain in ' + ST.year(day - 8000) + '. It was Weir Grocery').test(h) && !BAD.test(h)); }
    { const h = dr('s10b bank', (A2) => WP(A2), (V) => { V.arg = bank.i; }); ok('the bank does not say who bought it', /Bought by a bigger bank in/.test(h) && !BAD.test(h)); }
    { const h = dr('s10b biz', (A2) => UI.biz(A2)); ok('Work and money has no outside list', /What came from outside/.test(h) && /supercenter/.test(h) && !BAD.test(h)); }
    const cu = ['post', 'doctor', 'bank'].map((v) => mk({ k: 'cutback', d: day - 4000, x: { v: v, ag: v === 'post' ? 1 : 0 } })), lo = [mk({ k: 'serviceloss', m: 4, d: day - 3600, w: [g.id], p: gro.i, c: [cu[0]], x: { v: 'post', yrs: 31 } }), mk({ k: 'serviceloss', m: 4, d: day - 3500, w: [], p: clinic.i, c: [cu[1]], x: { v: 'doctor' } }), mk({ k: 'serviceloss', m: 4, d: day - 3400, w: [g.id, g2.id], p: bank.i, c: [cu[2]], x: { v: 'bank' } })], y = ST.year(day - 3600);
    TC.lost = [['post', lo[0], y], ['doctor', lo[1], y], ['bank', lo[2], y]]; TC.flags.post = gro.i; TC.flags.docTue = lo[1]; const race = mk({ k: 'countyrace', d: day - 900, w: [g.id], c: [lo[2]], x: { won: 1, pct: 54, opp: 'Don Weir', again: 0, road: 1 } }), lost2 = mk({ k: 'countyrace', d: day - 800, w: [g2.id], c: [lo[2]], x: { won: 0, pct: 44, opp: 'Don Weir' } }); TC.seat.com = g.id; TC.seat.since = day - 900; TC.seat.ev = race;
    { const h = dr('s10b town', (A2) => UI.more(A2)); ok('the Town tab does not say what was lost', /What the town has lost/.test(h) && /now a counter at/.test(h) && /except on Tuesdays/.test(h) && /County commissioner since/.test(h) && !BAD.test(h)); }
    { const h = dr('s10b clinic', (A2) => WP(A2), (V) => { V.arg = clinic.i; }); ok('the clinic does not say Tuesdays', /A doctor only on Tuesdays since/.test(h)); }
    { const h = dr('s10b hall', (A2) => WP(A2), (V) => { V.arg = hall.i; }); ok('the hall names no commissioner', /county commissioner since/.test(h) && /Cedar Ridge/.test(h)); }
    // Two men or two women going together before it could be told; the scandal and the shrug.
    { const a = G.find((q) => q.sp < 0 && q.dt < 0) || G[2], b = G.find((q) => q !== a && q.sex === a.sex && q.sp < 0 && q.dt < 0) || G[3]; if (a && b && a.sex === b.sex) { a.dt = b.id; b.dt = a.id; const e = mk({ k: 'dating', d: day - 100, w: [a.id, b.id], x: { s: 1 } }); TC.R.push({ i: TC.R.length, k: 'gay', ab: [a.id, b.id], ev: e, v: [{ w: [a.id, b.id], tw: 0, by: -1 }], kn: { [a.id]: 0, [b.id]: 0 }, born: day - 100 }); W.use(H2.A); W.cache.clear(); ok('a couple nobody can know about is told as if everyone did', W.secretPair(a) && W.hushed(TC.ei[e])); ok('the secrets list leaves them out', W.secretList({ day: day, hour: 23 }).some((s) => s.id === a.id && /are a couple/.test(s.text))); a.dt = -1; b.dt = -1; } }
    { const q = G.slice().sort((a, b) => a.b - b.b)[0], yg = G.slice().sort((a, b) => b.b - a.b)[0], t0 = q.t[ST.D.TR.trad], t1 = yg.t[ST.D.TR.trad]; q.t[ST.D.TR.trad] = 90; yg.t[ST.D.TR.trad] = 15; ok('the old and set in their ways do not think a divorce is worse than the young', ST.norm('divorce', q, day) > ST.norm('divorce', yg, day) * 1.4); ok('a young easygoing one minds a divorce', W.careOfIt(yg, { k: 'divorce' }) === -1); q.t[ST.D.TR.trad] = t0; yg.t[ST.D.TR.trad] = t1; }
    // Every new kind as text, headline and Roger's line, with Grown-up content on and off, and a page and a diary line.
    const ks = [box, ch, bb, race, lost2, mk({ k: 'firsttv', m: 2, w: [g.id], p: home.i, x: { st: home.st, moon: 0 } }), mk({ k: 'firsttv', m: 2, w: [g.id], p: home.i, x: { st: home.st, moon: 1 } }), mk({ k: 'argue', m: 1, w: [g.id, g2.id], p: home.i, x: { t: 'the way people live now', gap: 1 } }), mk({ k: 'verdict', w: [g.id], x: { k: 'burglary', cs: 0, guilty: 1, g: 6, n: 6, ct: 1 } })].concat(cu, lo);
    [true, false].forEach((soft) => { W.softOn = soft; ks.forEach((i) => { const e = TC.ei[i], t = ST.text(e); ok('text of ' + e.k + ': ' + t, t && t !== e.k && !BAD.test(t)); if (e.k !== 'argue') { const hl = W.headline(e); ok('headline of ' + e.k + ': ' + hl, hl && !BAD.test(hl) && hl.length < 70); } const c = W.catchSay({ kind: 'one', e: e, evs: [e] }, H2.A); ok('Roger on ' + e.k, c && c.text && !BAD.test(c.text)); }); });
    ks.forEach((i) => { const h = dr('s10b event', (A2) => UI.event(A2), (V) => { V.arg = i; }); ok('page of ' + TC.ei[i].k, !BAD.test(h)); });
    ok('the trial is not at the courthouse', /^At the courthouse in Cedar Ridge, a jury/.test(ST.text(TC.ei[ks[8]])));
    // An old save gets its houses, its county seat and its streets with no dice, and twice is the same as once.
    { const raw = JSON.parse(before); if (raw.H || (raw.T && raw.T.H)) { const o = raw.H ? raw : raw.T; delete o.seat; delete o.lost; o.v = 15; o.H.forEach((h) => { delete h.tech; }); const s0 = o.s; const O = ST.unpack(JSON.stringify(raw)); ok('an old save has no county seat', O.seat && O.seat.name === 'Cedar Ridge' && Array.isArray(O.lost)); ok('an old save’s houses have nothing', O.H.filter((h) => !h.gone && h.m.length).every((h) => h.tech > 0)); ok('the step rolled the dice', JSON.stringify(O.s) === JSON.stringify(s0)); } }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.softOn = soft0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S10-B checks changed the town');
  console.log('S10-B: what the years bring, Main St and the county, manners, ' + n + ' checks.');
}
// S11-A (R79, R78): named bends, places named for people, tellers.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S11-A: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25);
    const dr = (nm, f, set, raw) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return raw ? h : flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 3, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const a = G[0], b = G[1], kid = TC.live.map(P).find((q) => ST.age(q, day) >= 9 && ST.age(q, day) < 16), dead = TC.P.filter((q) => q.d && !q.aw && q.d < day - 400).pop(), hall = TC.L.find((l) => l.k === 'hall'), park = TC.L.find((l) => l.k === 'park'), mill = TC.L[TC.millId], sch = TC.L.find((l) => l.k === 'school');
    const cr = [900, 700, 500].map((x) => mk({ k: 'crash', w: [a.id, b.id], d: day - x, h: 22, x: { drunk: 0, at: 'mill', pass: 1 } })), nmE = mk({ k: 'named', w: [dead.id], d: day - 450, h: 10, c: cr, x: { at: 'mill', n: dead.ln + ' Turn', dead: 1 } });
    TC.L.forEach((l) => { if (l.hon) ST.kdel(l, 'hon'); });
    TC.spots = { mill: { n: 4, bad: 3, dead: 1, evs: cr, name: dead.ln + ' Turn', ev: nmE, rail: 0 } };
    const vx = (o) => Object.assign({ k: 'guardrail', at: 'mill', by: b.id, ay: [a.id], nay: [b.id], pass: 0, n: 3 }, o), v1 = mk({ k: 'vote', w: [a.id, b.id], d: day - 300, h: 19, p: hall.i, m: 2, c: [nmE], x: vx({}) }), v2 = mk({ k: 'vote', w: [a.id, b.id], d: day - 100, h: 19, p: hall.i, c: [nmE, v1], x: { k: 'honor', who: dead.id, hk: 'field', ay: [a.id, b.id], nay: [], pass: 1, n: 1 } });
    const h1 = mk({ k: 'honored', w: [dead.id], d: day - 100, h: 12, p: sch.i, c: [v2], x: { hk: 'field' } }); ST.kset(sch, 'hon').hon = [['field', dead.id, h1]];
    TC.council.issues = [{ k: 'guardrail', born: day, ev: nmE, tries: 1, next: day + 50, at: 'mill', by: b.id }, { k: 'honor', born: day, ev: v2, tries: 0, next: day + 50, who: dead.id, hk: 'hole' }];
    ok('the vote does not say who brought it: ' + ST.text(TC.ei[v1]), /a guardrail at .* Turn/.test(ST.text(TC.ei[v1])) && /brought it for the 3rd time/.test(ST.text(TC.ei[v1])));
    { const h = dr('s11a map', (A2) => UI.map(A2), null, true); ok('the Map has no slanted names', (h.match(/class="nick"/g) || []).length === 2 && h.indexOf(dead.ln + ' Turn') >= 0 && h.indexOf(dead.ln + ' Field') >= 0 && !BAD.test(h)); }
    { const h = dr('s11a mill', (A2) => WP(A2), (V) => { V.arg = mill.i; }); ok('the mill lists no wrecks', /Wrecks at .* Turn/.test(h) && /four wrecks on record, one of them deadly/.test(h) && !BAD.test(h)); }
    { const h = dr('s11a school', (A2) => WP(A2), (V) => { V.arg = sch.i; }); ok('the school does not say what is named', /Named for someone/.test(h) && !BAD.test(h)); }
    { const h = dr('s11a hall', (A2) => WP(A2), (V) => { V.arg = hall.i; }); ok('the hall does not say which spot or whom: ' + h.slice(0, 600), /A guardrail at /.test(h) && /Naming the swimming hole for/.test(h) && !BAD.test(h)); }
    { const h = dr('s11a vote', (A2) => UI.event(A2), (V) => { V.arg = v2; }); ok('the vote’s page has a hole', !BAD.test(h)); }
    // Tellers: an old one and a grandchild's; nobody left; a legend with no teller written down (an old save).
    TC.lore = [{ ev: TC.foundEv, lv: 2, t: [a.id, kid.id], wit: 3, q: 2026, g: 1 }, { ev: cr[0], lv: 0, t: [dead.id], wit: 0, q: 2000, g: 1 }, { ev: nmE, lv: 1 }]; TC.lore[2].ev = mk({ k: 'flood', d: day - 9000, m: 5, x: { levee: 0 } });
    { const h = dr('s11a legends', (A2) => UI.legends(A2)); ok('the legends do not say who tells them: ' + h.slice(0, 700), / tells it now/.test(h) && / knows? it too/.test(h) && /nobody tells it now/.test(h) && /isn’t here any more/.test(h) && /Names on the map/.test(h) && !BAD.test(h)); }
    { let hit = 0, un = 0; for (let s = 0; s < 40; s++) { const t = ST.honTalk(kid, a, s); if (t && !BAD.test(t.x.join(' '))) hit++; const u = ST.heirTalk(kid, a, s); if (u && !BAD.test(u.x.join(' '))) un++; } const k0 = ST.honKnown; ST.honKnown = () => false; const t = ST.honTalk(kid, kid, 1); ST.honKnown = k0; ok('no child asks who the sign is for', t && /Who was /.test(t.x.join(' '))); ok('nobody passes on a story they were told', un > 0); void hit; }
    { const l = TC.L.find((x) => x.k === 'lot') || Object.assign({}, TC.L.find((x) => x.k === 'home'), { k: 'lot', hh: [], ruin: null, n: '' }); const o = l.nick; ST.kset(l, 'nick').nick = 'burned'; const r0 = l.ruin; ST.kdel(l, 'ruin'); ok('a burned lot has no name: ' + ST.plName(l), ST.plName(l) === 'the burned lot'); if (o == null) ST.kdel(l, 'nick'); void r0; }
    const sc = mk({ k: 'scholarship', m: 2, w: [kid.id], c: [h1], h: 15, p: sch.i, x: { who: dead.id, amt: 500 } }), ta = [1, 2, 3].map((g) => mk({ k: 'toldagain', m: 1, w: [kid.id, a.id], h: 19, c: [TC.lore[2].ev], x: { g: g, saw: 0 } })), de = mk({ k: 'death', w: [dead.id], d: dead.d, x: { c: 'a stroke', a: 80 } }), lw = ['flood', 'founded', 'tornado', 'title'].map((k) => mk({ k: 'lastwitness', w: [dead.id], c: [TC.lore[2].ev, de], x: { k: k } }));
    const more = Object.keys(ST.D.HONK).map((hk) => mk({ k: 'honored', w: [dead.id], c: [v2], x: { hk: hk } })).concat(Object.keys(ST.D.SPOTNICK).map((k) => mk({ k: 'named', w: [], c: cr, x: { at: k, n: ST.D.SPOTNICK[k][1], dead: 0 } })));
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); [nmE, v1, v2, h1, sc].concat(ta, lw, more).forEach((i) => { const e = TC.ei[i], t = ST.text(e); if (process.env.SHOW && soft) console.log('  ' + t + ' | ' + W.headline(e)); ok('text of ' + e.k + ': ' + t, t && t !== e.k && !BAD.test(t) && ST.CATMAP[e.k]); if (e.m >= 2) { const hl = W.headline(e); ok('headline of ' + e.k + ': ' + hl, hl && !BAD.test(hl)); } const c = W.catchSay({ kind: 'one', e: e, evs: [e] }, H2.A); ok('Roger on ' + e.k, c && c.text && !BAD.test(c.text)); }); });
    [nmE, h1, sc, ta[0], lw[0]].forEach((i) => { const h = dr('s11a event', (A2) => UI.event(A2), (V) => { V.arg = i; }); ok('page of ' + TC.ei[i].k, !BAD.test(h)); });
    ok('the diary has nothing on the scholarship', /read out/.test(ST.diary(kid, day, { day: day, hour: 23 }).map((z) => z.t).join(' ')));
    // An old save: its wrecks go on their spots, its legends get an empty list, and twice is the same as once.
    { const raw = JSON.parse(before), o = raw.T && raw.T.P ? raw.T : raw; delete o.spots; o.v = 16; (o.lore || []).forEach((l) => { delete l.t; delete l.wit; delete l.q; delete l.g; }); const O = ST.unpack(JSON.stringify(raw)), a1 = JSON.stringify(O.spots); ST.X.VSTEP[17](O); ok('the step for old saves is not the same twice', JSON.stringify(O.spots) === a1); const nC = O.E.filter((e) => e.k === 'crash').length, nS = Object.keys(O.spots).reduce((x, k) => x + O.spots[k].n, 0); ok('an old save’s wrecks are not on their spots: ' + nS + ' of ' + nC, nS === nC && O.lore.every((l) => Array.isArray(l.t))); }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.softOn = soft0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S11-A checks changed the town');
  console.log('S11-A: named bends, places named for people, tellers, ' + n + ' checks.');
}
// S11-C (R81, R82, D16): photographs on walls, and faces that show the life behind them.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S11-C: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, F = ST.Faces, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && !q.aw), YR = 365.25;
    const dr = (nm, f, set, raw) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return raw ? h : flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 7, m: 2, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    // Thirty years apart, and the same day twice.
    G.filter((q) => ST.age(q, day) >= 50).slice(0, 40).forEach((q) => { const a = F.svg(q, 64, { day: Math.round(day - 30 * YR) }), b = F.svg(q, 64, { day: day }); ok('a face did not change in thirty years', a !== b); ok('a face is not the same twice', b === F.svg(q, 64)); ok('hole in a face', !BAD.test(a + b)); });
    // The haircut the week the papers came: for those a hash gives one, and never for the rest.
    { let cut = 0, not = 0, said = 0; G.filter((q) => ST.age(q, day) >= 25 && ST.age(q, day) < 60).slice(0, 40).forEach((q, i, all) => { const o = all[(i + 1) % all.length]; mk({ k: 'divorce', w: [q.id, o.id], d: day - 7 }); const s0 = F.looks(q, { day: day - 37 }), s1 = F.looks(q, { day: day }), svg0 = F.svg(q, 64, { day: day - 37 }), svg1 = F.svg(q, 64, { day: day }); if (s1.s.cut === 1) { cut++; if (s0.style !== 'bald') ok('the haircut does not show', svg0 !== svg1 && s0.style !== s1.style); if (F.change(q, day) === 'hair') said++; } else not++; }); ok('nobody cut their hair after a divorce, or everybody did (' + cut + ', ' + not + ')', cut > 5 && not > 2); ok('a haircut nobody would notice', said > 0); }
    // What a day makes of a face, each on somebody it fits, and gone when it should be.
    const q = G.find((x) => ST.age(x, day) >= 62 && x.sex === 'm'), st = (d) => F.looks(q, { day: d == null ? day : d }).s;
    q.hc = [['arm', day - 20]]; ok('no cast', st().cast && !st(day - 30).cast); q.hc = [['arm', day - 60]]; ok('a cast after eight weeks', !st().cast);
    q.hc = [['ears', day - 900], ['knees', day - 400]]; ok('no hearing aid or cane', st().aid && st().cane && !st(day - 1000).aid); q.drink = 2; q.grief = 90; ok('no red nose or tired eyes', st().red && st().tired); q.drink = 0; q.grief = 0; q.gl = null; ok('red nose with no drink', !st().red && !st().tired);
    { const once = (x) => !TC.E.some((e) => e.k === 'wedding' && e.d < x.ms && e.w.indexOf(x.id) >= 0), m = G.find((x) => x.sp >= 0 && x.ms > TC.start && x.ms < day - 400 && once(x)) || G.find((x) => x.sp >= 0 && x.ms > 0 && once(x)); /* (S14-B: not a widow who married again: her first ring was there before) */ if (m) ok('no ring on a husband or wife', F.looks(m, { day: day }).s.ring && (m.wid != null || (m.ex && m.ex.length) || !F.looks(m, { day: m.ms - 30 }).s.ring)); }
    { const j = G.find((x) => x.job && /deputy|police chief/.test(x.job.role)); if (j) ok('no star on the police', F.looks(j).s.wear === 'badge'); }
    ok('a plain face still draws', !BAD.test(F.svg({ id: 3, sex: 'f', age: 40 }, 40)));
    // The walls, the picture's own page, and where everybody in it is now.
    const h0 = TC.H.find((h) => !h.gone && ST.photosAt(TC, 'h' + h.i).length), l0 = TC.L.find((l) => l.biz && ST.photosAt(TC, 'l' + l.i).length); ok('no pictures on any wall', h0 && l0);
    ok('nothing on the wall at home', /On the wall/.test(dr('s11c hh', (A2) => UI.hh(A2), (V) => { V.arg = h0.i; }))); { const h = dr('s11c place', (A2) => WP(A2), (V) => { V.arg = l0.i; }, true); ok('nothing on the wall at a place', /On the wall/.test(h) && /data-act="photo"/.test(h)); }
    const o = ST.photosAt(TC, 'l' + l0.i).slice().sort((a, b) => b.who.length - a.who.length)[0], dead = P(o.who[0]), pg = () => dr('s11c photo', (A2) => UI.photo(A2), (V) => { V.arg = o.ev; });
    { const h = pg(); ok('the picture’s page: ' + h.slice(0, 300), o.who.every((id) => h.indexOf(ST.full(P(id)).split(' ')[0]) >= 0) && / then/.test(h) && /On the wall at/.test(h) && !BAD.test(h)); if (process.env.SHOW) console.log(h); }
    { const d0 = dead.d, dn = TC.live.slice(); dead.d = Math.max(o.d + 1, day - 400); W.cache.clear(); ok('a picture does not say who has died', new RegExp('Died in ' + ST.year(dead.d)).test(pg())); dead.d = d0; TC.live = dn; }
    { const a0 = o.at; o.at = ''; ok('a picture in no place', /Not on a wall now/.test(pg())); const f = mk({ k: 'fire', w: [G[0].id], p: h0.pl, m: 3, x: { cause: 'old wiring', what: 'the house' } }); o.lost = f; ok('a burned picture', /Lost in the fire of/.test(pg())); delete o.lost; o.at = a0; }
    ok('an old picture nobody kept', /Nobody kept it/.test(dr('s11c none', (A2) => UI.photo(A2), (V) => { V.arg = 1e8; })));
    ok('no picture on the day’s page', /The picture/.test(dr('s11c event', (A2) => UI.event(A2), (V) => { V.arg = o.ev; })));
    { const p = P(o.who.find((id) => !P(id).d && ST.age(P(id), day) > 14) || G[0].id), h = dr('s11c story', (A2) => UI.person(A2), (V) => { V.arg = p.id; V.tab = 'life'; }); ok('no years on the Story tab: ' + ST.full(p) + ' ' + h.slice(0, 900), /Through the years/.test(h) && /In the picture/.test(h)); }
    // Every new kind reads whole, with every way a picture is taken and comes down.
    const cap = TC.ph.map((x) => TC.ei[x.ev]).reduce((m, e) => { m[e.k] = m[e.k] || e.i; return m; }, {}), a = G.find((x) => ST.age(x, day) > 30), b = G.find((x) => x !== a && ST.age(x, day) > 30), es = [];
    Object.keys(cap).forEach((k) => ['h', 'l', ''].forEach((at, i) => es.push(mk({ k: 'photo', m: 1, w: [a.id], p: at === 'l' ? l0.i : -1, c: [cap[k]], x: { ph: cap[k], by: i ? b.id : -1, at: at } }))));
    const px = cap[Object.keys(cap)[0]], tk = mk({ k: 'tookover', w: [b.id, a.id], p: l0.i, x: { how: 'bought' } }), cl = mk({ k: 'closed', w: [b.id], p: l0.i, m: 3, x: { name: 'Earl’s Diner' } });
    [[tk, {}, [b.id]], [tk, { to: a.id, mad: 5, n: 3 }, [a.id, b.id]], [cl, { cl: 1 }, []], [cl, { cl: 1, to: a.id, n: 4 }, [a.id]], [tk, { co: 1, to: a.id }, [a.id]]].forEach((z) => es.push(mk({ k: 'photodown', m: 1, w: z[2], p: l0.i, c: [z[0], px], x: Object.assign({ ph: px, n: 1, mad: 0 }, z[1]) })));
    es.push(mk({ k: 'heirloom', w: [a.id, b.id], x: { thing: '', ph: px } }));
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); es.forEach((i) => { const e = TC.ei[i], t = ST.text(e); if (process.env.SHOW && soft) console.log('  ' + t + ' | ' + W.headline(e)); ok('text of ' + e.k + ': ' + t, t.length > 15 && !BAD.test(t) && !/ {2}|\.\./.test(t) && !BAD.test(W.headline(e))); }); });
    { const d = ST.diary(a, day, { day: day, hour: 23 }).map((z) => z.t).join(' '); ok('hole in a diary: ' + d.slice(0, 200), !BAD.test(d)); }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.softOn = soft0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S11-C checks changed the town');
  console.log('S11-C: photographs, and faces that show a life, ' + n + ' checks.');
}
// S11-B (R80, D76): the Ledger's editor, editorials, letters, classifieds, the board by the door.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S11-B: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && !q.aw && !q.ill && ST.age(q, day) >= 25);
    const dr = (nm, f, set, raw) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab, H2.V.pr, H2.V.nseg]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; H2.V.pr = o[2]; H2.V.nseg = o[3]; } return raw ? h : flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 7, m: 2, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const l = ST.paperLot(TC); ok('the town has no newspaper office', l && TC.ed);
    let ed = ST.editor(TC); if (!ed) { ed = G.find((q) => !q.job); ed.job = { pl: l.i, role: 'editor', since: day }; l.biz.staff.push(ed.id); TC.ed.id = ed.id; TC.ed.since = day; }
    const F = G.filter((q) => q !== ed && !ST.kin(q, ed)), a = F[0], b = F[1], c = F[2], kin = TC.P.find((q) => ST.kin(ed, q) && q !== ed) || c;
    const paper = (r) => dr('s11b paper', (A2) => UI.paper(A2), (V) => { V.pr = r || 'week'; V.nseg = 'ledger'; }), ev = (i, raw) => dr('s11b event', (A2) => UI.event(A2), (V) => { V.arg = i; }, raw);
    TC.E = TC.E.filter((e) => e.k !== 'editorial' && e.k !== 'lettered');
    ok('no byline on the News tab', new RegExp('Edited by ' + ST.full(ed)).test(paper()));
    ok('a job line does not say who edits the paper', ST.jobLine(ed) === 'Edits the Ledger' && W.roles(ed).indexOf('Edits the Ledger') >= 0);
    const v0 = mk({ k: 'vote', w: [a.id, b.id], d: day - 60, h: 19, m: 3, x: { k: 'stoplight', ay: [a.id], nay: [b.id], pass: 0, n: 2 } });
    const e1 = [1, 2, 3].map((k) => mk({ k: 'editorial', w: [ed.id], d: day - 40 + k * 12, p: l.i, c: [v0], x: Object.assign({ k: 'stoplight', sd: 1, n: k }, k === 3 ? { foe: a.id } : {}) }));
    ok('the third editorial does not say it again: ' + ST.text(TC.ei[e1[2]]), /The stoplight we keep not building/.test(ST.text(TC.ei[e1[2]])) && /three times now/.test(ST.text(TC.ei[e1[2]])));
    const lt = (t, x, w, cz) => mk({ k: 'lettered', m: 1, w: [a.id].concat(w || []), p: l.i, d: day - 2, c: [cz == null ? v0 : cz], x: Object.assign({ t: t, pr: 1 }, x) }), rw = mk({ k: 'recordwx', d: day - 8, x: { k: 'lo', v: -14, was: -12, wasY: 1983 } });
    const ls = [lt('issue', { k: 'stoplight', sd: 1 }), lt('reply', { k: 'stoplight', sd: -1 }), lt('vote', { k: 'stoplight', sd: 1 }), lt('wx', { y: 1983 }, [], rw), lt('plow', { st: 'Elm St' }, [b.id])].concat(['promoted', 'vote', 'millfight', 'evicted', 'dogbite', 'rooster', 'truckclip', 'crossed', 'plowedlast', 'farmsold'].map((k) => lt('grudge', { k: k }, [b.id])));
    ok('a letter on an old winter does not name it', /the winter of 1983 was worse/.test(ST.text(TC.ei[ls[3]])));
    const no = mk({ k: 'lettered', m: 1, w: [c.id], p: l.i, d: day - 1, c: [e1[2]], x: { t: 'reply', k: 'stoplight', sd: -1, pr: 0, s: 1 } });
    { const h = paper(); ok('the News tab has no editorial, letters or classifieds', /Editorial/.test(h) && /The stoplight we keep not building/.test(h) && /Letters/.test(h) && !BAD.test(h)); ok('a letter that never ran is in the paper', h.indexOf(ST.full(c) + ', on') < 0); ok('the letter that never ran is not marked', /Only you know/.test(ev(no)) && /It never ran/.test(ev(no))); }
    // Easy on family, hard on a foe: the same arrest weighs less and more.
    { const s0 = mk({ k: 'arrest', w: [b.id], m: 3, x: { for: 'fighting' } }), s1 = TC.ei[s0], w0 = W.paperM(s1); s1.x.soft = 1; ok('the editor does not go easy on family', W.paperM(s1) === w0 - 1 && /less room/.test(ev(s0))); s1.x.soft = -1; ok('the editor does not go hard on a foe', W.paperM(s1) === w0 + 1 && /can’t stand/.test(ev(s0))); }
    const pr = ['theft', 'arson', 'windfall'].map((k) => mk({ k: 'printed', w: [b.id, ed.id], p: l.i, c: [v0], x: { r: 999999, k: k } })), co = ['theft', 'arson', 'windfall'].map((k, i) => mk({ k: 'correction', w: [ed.id, b.id], p: l.i, c: [pr[i]], x: { r: 999999, k: k } }));
    ok('a false story is not marked as false', /None of it is true/.test(ev(pr[0])));
    const hi = mk({ k: 'hired', w: [ed.id], p: l.i, c: [v0], x: { role: 'editor', mo: 0, kin: kin.id } }), el = mk({ k: 'election', w: [a.id, b.id], h: 21, m: 4, c: [e1[2]], x: { mv: 90, lv: 79, lose: b.id, changed: 1, inn: [], out: [], old: b.id, prom: null, ed: 1 } });
    ok('taking over from family does not say so: ' + ST.text(TC.ei[hi]), /took over as editor of the Ledger from/.test(ST.text(TC.ei[hi]))); ok('the election says nothing of the Ledger', /The Ledger had picked the same side/.test(ST.text(TC.ei[el])));
    const iss = Object.keys(ST.D.ISSUES).map((k) => { ok('no titles for ' + k, (ST.D.EDTITLE[k] || []).length === 4); return mk({ k: 'editorial', w: [ed.id], p: l.i, x: { k: k, sd: -1, n: 1 } }); });
    [false, true].forEach((soft) => { W.softOn = soft; W.cache.clear(); e1.concat(ls, pr, co, [no, hi, el], iss).forEach((i) => { const e = TC.ei[i], t = ST.text(e); if (process.env.SHOW && soft) console.log('  ' + t + ' | ' + W.headline(e) + (e.k === 'lettered' ? ' | ' + W.letterLine(e) : '')); ok('text of ' + e.k + ': ' + t, t && !BAD.test(t) && ST.CATMAP[e.k]); const hl = W.headline(e); ok('headline of ' + e.k + ': ' + hl, hl && !BAD.test(hl)); if (e.k === 'lettered') ok('a letter with nothing in it: ' + W.letterLine(e), W.letterLine(e) && !/[{}]|undefined/.test(W.letterLine(e))); const r = W.catchSay({ kind: 'one', e: e, evs: [e] }, H2.A); ok('Roger on ' + e.k, r && r.text && !BAD.test(r.text)); }); });
    [e1[2], ls[3], pr[1], co[0], hi, el].forEach((i) => { const h = ev(i), m = h.match(/.{0,60}(undefined|NaN|\[object|null).{0,30}/); ok('page of ' + TC.ei[i].k + (m ? ': ' + m[0] : ''), !m); });
    ok('the diary has nothing on the letter', /Wrote to the paper/.test(ST.diary(a, day - 2, { day: day, hour: 23 }).map((z) => z.t).join(' ')));
    // The Ledger's own page, and the library that shares its back room.
    { TC.ed.bias = { stoplight: 1, tower: -1 }; TC.ed.fued = [a.id]; const h = dr('s11b office', (A2) => WP(A2), (V) => { V.arg = l.i; }); ok('the Ledger’s page: ' + h.slice(0, 500), /Edited by/.test(h) && /Has written for/.test(h) && /can’t stand/.test(h) && !BAD.test(h) && !/by the town/.test(h)); }
    // The board by the door: a truck for sale after a layoff, each card opening its story.
    { const g = TC.L.find((x) => x.k === 'grocery') || TC.L.find((x) => x.k === 'feed') || (() => { const y = TC.L.find((x) => x.biz && x.k !== 'mill'); y.k = 'grocery'; return y; })() /* (this town has neither: the copy gets one) */, was = g.biz.closed, fd = TC.L.find((x) => x.k === 'feed' && x !== g && x.biz && !x.biz.closed); g.biz.closed = 0; if (fd) fd.biz.closed = 1; /* (with both open a card hangs on one of the two boards) */ const w = F.find((q) => q !== a && ST.HH(q) && ST.HH(q).truck) || F.find((q) => ST.HH(q)), hh = ST.HH(w); if (!hh.truck) { TC.V.push({ i: ++TC.vn, mk: 0, y: 2016, col: 0, c: 50, mi: 9000, own: [[hh.i, TC.day, 2, w.id, -1]], wr: [], mark: null, at: null }); hh.truck = { v: TC.vn }; } const j = w.job, st = w.st; w.job = null; w.st = 'jobless'; TC.E = TC.E.filter((e) => e.k !== 'laidoff');
      const lo = mk({ k: 'laidoff', w: [w.id], d: day - 5, p: TC.millId, x: { yrs: 9 } }), h = dr('s11b board', (A2) => WP(A2), (V) => { V.arg = g.i; }, true); ok('no truck for sale on the board', /The board by the door/.test(h) && /For sale: ’\d\d /.test(h) && h.indexOf('data-act="event" data-arg="' + lo + '"') >= 0); const bd = W.board({ day: day, hour: 23, min: 0 }); ok('the board holds more than eight', bd.length >= 1 && bd.length <= 8 && bd.every((x, i) => !i || bd[i - 1].d >= x.d)); ok('no truck in the classifieds', /Classifieds/.test(paper()) && /For sale: ’/.test(paper())); w.job = j; w.st = st; g.biz.closed = was; if (fd) fd.biz.closed = 0; }
    { const id = TC.ed.id; TC.ed.id = -1; ok('the byline has a hole with no editor', /Looking for an editor|No editor yet/.test(paper())); TC.ed.id = id; }
    // An old save with no Ledger: an office on Main St or the library's back room, no dice, and twice is the same as once.
    { const raw = JSON.parse(before), o = raw.T && raw.T.P ? raw.T : raw; delete o.ed; o.v = 16; const pl = o.L.find((x) => x.k === 'paper'); pl.biz.staff.forEach((i) => { o.P[i].job = null; o.P[i].st = 'jobless'; }); pl.k = 'home'; pl.n = ''; delete pl.biz; pl.b = 0; delete pl.db; pl.own = -1; const O = ST.unpack(JSON.stringify(raw)), p2 = ST.paperLot(O), a1 = JSON.stringify([O.ed, p2 && p2.i]); ok('an old save has nowhere for the Ledger', p2 && O.ed && O.ed.id === -1); ST.X.VSTEP[17](O); ok('the step for old saves is not the same twice', JSON.stringify([O.ed, ST.paperLot(O).i]) === a1 && O.L.filter((x) => x.k === 'paper' || x.ppr).length === 1); }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.softOn = soft0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S11-B checks changed the town');
  console.log('S11-B: the Ledger’s editor, letters, classifieds and the board, ' + n + ' checks.');
}
// S10-C (R76, R77, R73): newcomers, strangers on Route 9, 2020.
{
  let n = 0; const bad = (w) => { fails++; console.log('FAIL S10-C: ' + w); }, ok = (m, x) => { n++; if (!x) bad(m); }, W = ST.W, before = ST.pack(), T0 = ST.T, C0 = ST.C, soft0 = W.softOn, BAD = /undefined|NaN|\[object|null/, flat = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  try {
    const TC = ST.T = ST.unpack(ST.pack()), day = TC.day, H2 = DA.harness(ST, TC, { quiet: true, day: day, hour: 23 }), P = (id) => TC.P[id], G = TC.live.map(P).filter((q) => ST.here(q) && ST.age(q, day) >= 25);
    const dr = (nm, f, set) => { W.use(H2.A); W.cache.clear(); const k = JSON.stringify([H2.V.arg, H2.V.tab]); let h; try { h = H2.draw(nm, () => f(H2.A), () => { if (set) set(H2.V); }); } finally { const o = JSON.parse(k); H2.V.arg = o[0]; H2.V.tab = o[1]; } return flat(h); };
    const mk = (o) => { const i = TC.eid++, e = Object.assign({ i: i, d: day, h: 9, m: 3, w: [], c: [], x: {}, p: -1 }, o); TC.E.push(e); TC.ei[i] = e; return i; };
    const a = G[0], b = G[1], c = G[2], home = TC.L.find((l) => l.k === 'home' && l.hh.length), diner = TC.L.find((l) => l.k === 'diner') || TC.L.find((l) => l.biz && !l.biz.pub), motel = TC.L.find((l) => l.k === 'motel') || diner, park = TC.L.find((l) => l.k === 'park') || diner, church = TC.L.find((l) => l.k === 'church');
    diner.k = 'diner'; // (a copy: a town whose diner has closed uses another shop as one)
    TC.E = TC.E.filter((e) => ['lockdown', 'openagain', 'lotchurch', 'rodeitout', 'masksfight', 'notback'].indexOf(e.k) < 0);
    // A newcomer for each reason, then the same one years on.
    a.nat = 0; a.arr = day; a.from = 'Tulsa'; const why = {}; ['kin', 'wife', 'hire', 'plant', 'cheap', 'remote', 'follow'].forEach((k) => {
      a.came = k; a.ox = 70; why[k] = mk({ k: 'arrived', w: [a.id], p: home.i, c: [TC.E[0].i], x: Object.assign({ n: 1, why: k, from: 'Tulsa' }, k === 'kin' || k === 'wife' || k === 'follow' ? { kin: b.id } : k === 'hire' ? { at: diner.i } : k === 'plant' ? { town: 'Milford' } : {}) }); const t = ST.text(TC.ei[why[k]]); ok('why they came (' + k + '): ' + t, !BAD.test(t) && /to be near|for work at|for the plant|cost so little|internet/.test(t));
      TC.E.forEach((e) => { if (e.k === 'arrived' && e.i !== why[k] && e.d === day) e.w = e.w.filter((x) => x !== a.id); });
      const h = dr('s10c person', (A2) => UI.person(A2), (V) => { V.arg = a.id; V.tab = 'now'; }); ok('the page does not say how they came (' + k + '): ' + h.slice(0, 250), new RegExp('Came in ' + ST.year(day) + ' from Tulsa').test(h) && /Not from here/.test(h) && !BAD.test(h));
    });
    TC.ei[why.kin].w = [a.id]; TC.E.forEach((e) => { if (e.k === 'arrived' && !e.w.length) e.w = [b.id]; });
    a.ox = 10; { const h = dr('s10c one of us', (A2) => UI.person(A2), (V) => { V.arg = a.id; V.tab = 'now'; }); ok('nobody is one of us', /One of us now/.test(h) && !/Not from here/.test(h)); }
    a.ox = 0; ok('ten years on the tag is still there', W.cameHow(a).tag === '');
    ok('someone born here came from somewhere', !W.cameHow(TC.live.map(P).find((q) => q.nat && !q.ox && !q.came)));
    { const v = G.find((q) => q.hh !== a.hh && !q.ox); a.ox = 80; v.t[ST.D.TR.trad] = 90; const hi = ST.oxPts(v, a); v.t[ST.D.TR.trad] = 20; ok('the old ways do not count against a newcomer', hi > ST.oxPts(v, a) * 3); a.ox = 0; ok('someone from here loses votes for it', ST.oxPts(v, a) === 0); }
    // Route 9.
    const s1 = mk({ k: 'stranger', m: 1, p: diner.i, h: 12, d: day - 900, x: { n: 'Carl', from: 'Amarillo', k: 'regular', j: 'trucker' } }), s2 = mk({ k: 'stranger', m: 1, p: motel.i, x: { n: 'the Hales', from: 'Joplin', k: 'family', j: '' } }), s3 = mk({ k: 'stranger', m: 1, p: park.i, x: { n: 'Wade', from: 'Gary', k: 'drifter', j: '' } });
    TC.pass = [{ n: 'Carl', from: 'Amarillo', k: 'regular', j: 'trucker', since: day - 900, at: diner.i, seen: 40, ev: s1, until: day + 900 }, { n: 'the Hales', from: 'Joplin', k: 'family', since: day, at: motel.i, seen: 1, ev: s2, until: day + 3 }, { n: 'Wade', from: 'Gary', k: 'drifter', since: day, at: park.i, seen: 1, ev: s3, until: day + 20 }];
    { const h = dr('s10c diner', (A2) => WP(A2), (V) => { V.arg = diner.i; }); ok('the diner has no regulars from the road', /Regulars from the road/.test(h) && /Carl, every second Thursday/.test(h) && !BAD.test(h)); }
    { const h = dr('s10c park', (A2) => WP(A2), (V) => { V.arg = park.i; }); ok('nobody sleeps in the park', /Wade, from Gary/.test(h) && !BAD.test(h)); }
    ok('nobody asks after Carl', /Carl/.test(ST.roadTalk({}, 12)[0]));
    const c0 = TC.cases.find((c) => c.k !== 'claim'); if (c0) { c0.dr = ['Wade', 'Gary']; const h = dr('s10c case', (A2) => UI.caseFile ? UI.caseFile(A2) : UI.case(A2), (V) => { V.arg = c0.i; }); ok('the case does not name the drifter', /Wade, a drifter from Gary/.test(h) && !BAD.test(h)); }
    // 2020: the chapter, each kind's words with Grown-up content on and off, headlines, Roger, pages and a diary line.
    const L = ST.dnum(2020, 2, 13), lk = mk({ k: 'lockdown', m: 5, h: 20, d: L }), ks = [lk, mk({ k: 'lotchurch', d: L + 9, m: 2, w: [b.id], p: church ? church.i : -1, c: [lk] }), mk({ k: 'rodeitout', m: 2, d: L + 12, w: [b.id], c: [lk], x: { city: 'Tulsa' } }), mk({ k: 'masksfight', m: 2, d: L + 100, w: [a.id, b.id], c: [lk] }), mk({ k: 'openagain', d: L + 420, c: [lk], x: { n: 2 } }), mk({ k: 'openagain', d: L + 420, c: [lk], x: { n: 0 } }), mk({ k: 'notback', m: 2, d: L + 420, w: [a.id, b.id, c.id], p: diner.i, c: [lk], x: { n: 5 } }), mk({ k: 'notback', m: 2, d: L + 420, w: [a.id], p: diner.i, c: [lk], x: { n: 1 } }), mk({ k: 'kinfollowed', m: 2, w: [a.id, b.id], c: [why.kin], p: home.i }), mk({ k: 'firstoutsider', m: 4, w: [a.id], x: { from: 'Tulsa' } }), mk({ k: 'roadstay', w: [a.id, b.id], c: [s1], p: diner.i, x: { j: 'trucker', from: 'Amarillo', seen: 44 } }), s1, s2, s3];
    TC.E.sort((x, y) => x.d - y.d || x.i - y.i);
    { const h = dr('s10c years', (A2) => UI.decades ? '<div>' + UI.decades(A2) + '</div>' : ''); ok('Past years has no 2020', /2020/.test(h) && /The town shut down/.test(h) && /parking lot/.test(h) && /came home to ride it out/.test(h) && /opened up again/.test(h) && !BAD.test(h)); }
    { const h = dr('s10c home', (A2) => UI.person(A2), (V) => { V.arg = b.id; V.tab = 'now'; }); ok('the page does not say they came home in 2020', /Came home in 2020/.test(h)); }
    [true, false].forEach((soft) => { W.softOn = soft; ks.forEach((i) => { const e = TC.ei[i], t = ST.text(e); ok('text of ' + e.k + ': ' + t, t && t !== e.k && !BAD.test(t)); if (e.m >= 3) { const hl = W.headline(e); ok('headline of ' + e.k + ': ' + hl, hl && !BAD.test(hl) && hl.length < 70); } const s = W.catchSay({ kind: 'one', e: e, evs: [e] }, H2.A); ok('Roger on ' + e.k, s && s.text && !BAD.test(s.text)); }); });
    ok('Roger jokes about the lockdown', W.hushRoger(TC.ei[lk]) || W.warNews(TC.ei[lk]));
    ks.concat([why.kin]).forEach((i) => { const h = dr('s10c event', (A2) => UI.event(A2), (V) => { V.arg = i; }); ok('page of ' + TC.ei[i].k + ': ' + (/.{0,120}(undefined|NaN|\[object|null).{0,60}/.exec(h) || [''])[0], !BAD.test(h)); });
    ok('a funeral in 2020 has a crowd', /Ten people/.test(ST.text(TC.ei[mk({ k: 'funeral', w: [TC.P.find((p) => p.d).id], x: { lot: 1, n: 10 } })])));
    // An old save gets its strangers' list and its newcomers with no dice, and twice is the same as once.
    { const raw = JSON.parse(before), o = raw.H ? raw : raw.T; if (o) { delete o.pass; o.v = 15; const s0 = o.s, O = ST.unpack(JSON.stringify(raw)); ok('an old save has no strangers list', Array.isArray(O.pass)); ok('opening it rolled the dice', O.s === undefined || String(O.s) === String(s0)); const k = O.live.map((i) => O.P[i].ox).join(); ST.X.repair ? 0 : 0; ok('someone born here is from away', O.live.every((i) => !O.P[i].nat || !O.P[i].ox || O.P[i].ox > 0)); ok('ox is not a number', !/NaN|undefined/.test(k)); } }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.softOn = soft0; W.cache.clear(); }
  if (ST.pack() !== before) bad('the S10-C checks changed the town');
  console.log('S10-C: newcomers, Route 9 and 2020, ' + n + ' checks.');
}
// Stage S10-D (Y9): who came and went. The strip under Town at a glance and the page of every year of it, for seeds 3, 7
// and 11 and the build-4 save (its old years faded, and said so), with the dice made to throw and the town unchanged.
{
  const bad = (what, t) => { fails++; console.log('FAIL S10-D ' + what + ': ' + String(t == null ? '' : t).slice(0, 260)); }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const T0 = ST.T, C0 = ST.C, W = ST.W, before0 = ST.pack(), dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }; let n = 0;
  const check = (name, TC, old) => {
    ST.T = TC; const HB = DA.harness(ST, TC, { quiet: true }), UI = HB.UI, before = ST.pack(); W.use(HB.A); W.cache.clear();
    Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('rolled ' + k); }; });
    try {
      const strip = String(HB.draw(name + ' glance', () => UI.glance(HB.A))), L = W.moves10(); n++;
      if (strip.indexOf('Came and went') < 0 || !/(Most who|More) (left|came)|Nobody has come/.test(txt(strip))) bad(name + ': no strip under the ring', txt(strip));
      if (!L.length || L[L.length - 1].y !== ST.year(TC.day) || !L[L.length - 1].now || strip.indexOf('So far') < 0) bad(name + ': this year is not on the strip');
      if (old && !L.some((m) => m.part || m.none)) bad(name + ' has no year from before the counting');
      if (!old && L.some((m) => m.part || m.none)) bad(name + ' has a year with no counts', JSON.stringify(L.map((m) => m.y + (m.part ? 'p' : m.none ? 'n' : ''))));
      let rows = 0;
      L.forEach((m) => {
        if (strip.indexOf('data-act="moves" data-arg="' + m.y + '"') < 0) bad(name + ': ' + m.y + ' cannot be tapped');
        const pg = String(HB.draw(name + ' moves ' + m.y, () => UI.moves(HB.A), () => { HB.V.arg = m.y; })), t = txt(pg); n++;
        if (t.indexOf('Came and went, ' + m.y) < 0) bad(name + ' ' + m.y + ' has no title', t);
        if ((m.part || m.none) && t.indexOf('Not counted by reason before this build') < 0) bad(name + ' ' + m.y + ' does not say it was not counted', t);
        ['mi', 'mo'].forEach((f) => W.movesList(m.y, f).forEach((g) => { if (t.indexOf(g.head + ' (' + g.n + ')') < 0) bad(name + ' ' + m.y + ' leaves out ' + g.head, t); if (g.evs.reduce((s, e) => s + ST.moveNum(e), 0) + g.more !== g.n) bad(name + ' ' + m.y + ' ' + g.head + ' does not add up'); if (!W.MOVEWORD[f][g.rs]) bad('no words for ' + g.rs); rows += g.evs.length; }));
      });
      if (!rows && !old) bad(name + ': ten years and nobody on the pages');
      { const t = txt(HB.draw(name + ' moves none', () => UI.moves(HB.A), () => { HB.V.arg = 1890; })); if (t.indexOf('Nothing is on record') < 0) bad(name + ': a year before the town does not say so', t); }
    } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); }
    if (ST.pack() !== before) bad(name + ': drawing changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.forEach((b) => console.log(b));
  };
  try {
    check('seed 11', T0, false); [3, 7].forEach((s) => check('seed ' + s, ST.unpack(KIDS[s]), false));
    const zlib = require('zlib'), fs = require('fs'), old = ST.unpack(zlib.gunzipSync(fs.readFileSync(__dirname + '/old-save-build4.json.gz')).toString()); check('build-4 save', old, true);
    // Opened again: the same counts, and the step run twice changes nothing.
    { const a = JSON.stringify([old.stats, old.yr]); ST.X.VSTEP[16](old); if (JSON.stringify([old.stats, old.yr]) !== a) bad('the counting of old years is not the same twice'); }
    ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear();
    const evs = T0.E.filter((e) => e.k === 'left' && e.x.rs === 'wk').slice(-6); if (evs.length > 3) { const t = JSON.stringify(W.groupNews(evs.concat())); if (t.indexOf('mostly for work') < 0) bad('Catch up does not say why they went', t); }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
  console.log('S10-D: who came and went, ' + n + ' screens.');
}
// S13-A (D43, D45, D51): every animal has a page and a face, the same twice, without the dice; every kind of event about
// one reads whole; the house shows its little crosses; a talk names a failing dog only when one is failing; an old save's
// pets keep their names; and a year settled a month at a time or all at once gives the same body.
{
  const bad = (w, t) => { fails++; console.log('FAIL S13-A: ' + w + (t ? ': ' + String(t).slice(0, 160) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 40; i++) ST.stepDay(); T1.min = 20 * 60; const HB = DA.harness(ST, T1, { quiet: true }); W.use(HB.A); W.cache.clear();
    const live = T1.A.filter((a) => !a.d && a.hh >= 0); if (live.length < 60) bad('too few animals', live.length);
    if (T1.H.some((h) => h.pets !== undefined)) bad('a household still has the old list of pets');
    // Every kind of event about an animal, for one of each kind, in each of its ways.
    const ad = T1.live.map(P).filter((p) => ST.age(p, T1.day) > 30), q = ad[0], r = ad[1], evs = [];
    ['dog', 'cat', 'horse'].forEach((k) => { const a = live.find((x) => x.k === k); if (!a) return; const X0 = { n: a.n, a: k, an: a.i, sx: a.sx, br: a.br, mx: a.mx };
      ['blizzard', 'litter', 'shelter', 'porch', 'gift', 'bought', 'came'].forEach((w) => evs.push({ k: 'pet', w: [q.id], x: Object.assign({ k: 'got', w: w, f: 'Hale' }, X0) })); evs.push({ k: 'pet', w: [q.id], x: { k: 'got', w: 'litter', f: '', n: 'Old Blue', a: 'dog' } }, { k: 'pet', w: [q.id, r.id], x: { k: 'died', n: 'Old Blue', a: 'dog', yrs: 12, hard: r.id } });
      // (S18-A: litters, who gets the dog, and the way back.)
      if (k !== 'horse') { [[5, 'Rex', 3, r.id, 0], [1, '', 4, -1, 0], [3, 'Rex', 3, -1, 1], [4, '', -1, -1, 0]].forEach((v) => evs.push({ k: 'litter', w: [q.id], x: Object.assign({ c: v[0], f: v[1], fa: v[2], fw: v[3], fh: v[4] }, X0) })); evs.push({ k: 'pupto', w: [q.id, r.id], x: Object.assign({ m: 'Daisy', mi: 3, keep: 0 }, X0) }, { k: 'pupto', w: [q.id], x: Object.assign({ m: 'Daisy', mi: 3, keep: 1 }, X0) }, { k: 'walkedback', w: [q.id, r.id], x: Object.assign({ st: 'Elm St', e: 0, t: 1 }, X0) }, { k: 'walkedback', w: [q.id], x: Object.assign({ st: 'Elm St', e: 1, t: 2 }, X0) }); }
      ['divorce', 'apart'].forEach((y) => ['home', 'gone'].forEach((t) => evs.push({ k: 'rehomed', w: [q.id, r.id], x: Object.assign({ why: y, to: t }, X0) }))); ['death', 'jail', 'home', 'college', 'service', 'left'].forEach((y) => ['home', 'shelter', 'loose'].forEach((t) => evs.push({ k: 'rehomed', w: t === 'home' ? [q.id, r.id] : [r.id], x: Object.assign({ why: y, to: t }, X0) })));
      ['took', 'shelter', 'loose', 'sold', 'found'].forEach((w) => evs.push({ k: 'pet', w: [q.id, r.id], x: Object.assign({}, X0, { k: w }) }));
      [0, 1, 2].forEach((v) => { evs.push({ k: 'failing', w: [q.id], x: Object.assign({ v: v }, X0) }); evs.push({ k: 'foundgrave', w: [q.id], x: { n: a.n, a: k, y0: 1984 + v * 12, y1: 1996 + v, v: v } }); }); evs.push({ k: 'failing', w: [q.id], x: Object.assign({ il: 1 }, X0) });
      [0, 1].forEach((g) => evs.push({ k: 'putdown', w: [q.id, r.id], x: Object.assign({ g: g, yrs: 12, fl: T1.day - 90 }, X0) })); evs.push({ k: 'putdown', w: [q.id], x: Object.assign({ yrs: 1 }, X0) }, { k: 'diedold', w: [q.id], x: Object.assign({ yrs: 0 }, X0) }, { k: 'diedold', w: [q.id, r.id], x: Object.assign({ yrs: 14, fl: T1.day - 90 }, X0) });
      if (k === 'dog') { evs.push({ k: 'hitbycar', w: [q.id], x: Object.assign({ yrs: 4, st: 'Mill Rd' }, X0) }); [1, 2, 4, 8, 16, 32].forEach((b) => evs.push({ k: 'moment', w: [q.id], x: Object.assign({ t: X.taughtW(a, b), c: 'family', tr: b }, { an: a.i, n: a.n }) })); }
      // (S18-B: the vet and the choice, the lost dog.)
      ['pay', 'kin', 'bank', 'no', 'home'].forEach((y, i) => evs.push({ k: 'vetbill', w: [q.id], x: Object.assign({ amt: 640, sv: [9000, 300, 0, 4000, 0][i], do: y }, i < 3 ? { ok: i ? 1 : 0 } : {}, X0) })); evs.push({ k: 'vetbill', w: [q.id], x: Object.assign({ amt: 900, sv: 90, do: 'no', leg: 1, st: 'Mill Rd' }, X0) }, { k: 'putdown', w: [q.id], x: Object.assign({ yrs: 9, vb: 1 }, X0) });
      // (S18-C: bites, barking and hens; the shelter, the officer and the town dog.)
      if (k === 'dog') { const nn = [['Lucky', q.id], ['Rufus', r.id], ['Mister', q.id]]; ['yard', 'bike', 'walk'].forEach((y, i) => evs.push({ k: 'dogbite', w: [q.id, r.id], x: Object.assign({ how: y, st: 'Elm St' }, y === 'walk' ? {} : { nf: 1 }, i ? { sorry: 1, of: q.id } : {}, X0) })); evs.push({ k: 'dogbite', w: [q.id, r.id] }); [1, 2, 3].forEach((t) => evs.push({ k: 'barking', w: t === 3 ? [q.id, r.id, q.id] : [q.id, r.id], x: Object.assign({ t: t, ln: r.ln }, X0) })); evs.push({ k: 'henskilled', w: [q.id, r.id], x: Object.assign({ c: 3, sorry: 1 }, X0) }, { k: 'henskilled', w: [q.id, r.id], x: Object.assign({ c: 2 }, X0) }, { k: 'fenced', w: [q.id], x: Object.assign({ st: 'Elm St' }, X0) }, { k: 'pickedup', w: [q.id, r.id], x: X0 }, { k: 'pickedup', w: [q.id], x: X0 }, { k: 'towndog', w: [q.id, r.id], x: Object.assign({ nn: nn }, X0) }, { k: 'towndog', w: [q.id], x: Object.assign({ nn: nn.slice(0, 1) }, X0) }, { k: 'towndogdied', w: [q.id, r.id], x: Object.assign({ nn: nn, on: 'Rufus', yrs: 11 }, X0) }, { k: 'towndogdied', w: [], x: Object.assign({ nn: nn.slice(0, 1), on: 'Lucky', yrs: 11 }, X0) }); ['bite', 'hens'].forEach((y) => { evs.push({ k: 'claim', w: [q.id, r.id], x: Object.assign({ why: y, amt: 120 }, X0) }); [[1, 120], [1, 40], [1, 0], [0, 0]].forEach((v) => evs.push({ k: 'claimdone', w: [q.id, r.id], x: Object.assign({ why: y, amt: 120, won: v[0], pd: v[1] }, X0) })); }); }
      if (k !== 'horse') evs.push({ k: 'pethome', w: [q.id], x: Object.assign({ days: 41 }, X0) }, { k: 'pethome', w: [q.id], x: Object.assign({ days: 3 }, X0) }, { k: 'shelterend', w: [q.id], x: Object.assign({ s: 1, days: 63 }, X0) }, { k: 'tookhome', w: [q.id], x: Object.assign({ s: 1, days: 63 }, X0) });
      if (k === 'dog') { evs.push({ k: 'hitbycar', w: [q.id], x: Object.assign({ yrs: 4, st: 'Route 9', lost: 3 }, X0) }); ['july4', 'storm', 'gate'].forEach((y) => evs.push({ k: 'lostdog', w: [q.id], x: Object.assign({ why: y }, y === 'gate' ? { kd: r.id } : {}, X0) })); evs.push({ k: 'lostdog', w: [q.id], x: Object.assign({ why: 'gate', kd: q.id }, X0) }, { k: 'founddog', w: [q.id], x: Object.assign({ days: 11, k: 1, self: 1 }, X0) }, { k: 'founddog', w: [q.id], x: Object.assign({ days: 1, k: 1 }, X0) }, { k: 'founddog', w: [q.id, r.id], x: Object.assign({ days: 4, k: 0, ln: 'Hayes', ft: 1 }, X0) }, { k: 'founddog', w: [q.id, r.id], x: Object.assign({ days: 4, k: 0, ln: r.ln, ft: 1 }, X0) }); T1.L.forEach((l) => { if (['park', 'cemetery', 'church', 'school', 'mill', 'trailer', 'diner'].indexOf(l.k) >= 0) evs.push({ k: 'founddog', w: [q.id, r.id], p: l.i, x: Object.assign({ days: 2, k: 2 }, X0) }); }); }
      evs.push({ k: 'pining', w: [q.id, r.id], x: Object.assign({ d: 21, hr: 17 }, X0) }, { k: 'pining', w: [q.id, r.id], x: Object.assign({ d: 0, hr: -1 }, X0) }, { k: 'pining', w: [q.id, r.id], x: Object.assign({ d: 3, hr: 14, dead: 1 }, X0) }); });
    const made = evs.map((e) => T1.ei[ST.ev(e.k, e.w, Object.assign({ m: 2, c: [T1.foundEv], x: e.x }, e.p != null ? { p: e.p } : {}))]), pk = ST.pack();
    Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => { const t = ST.text(e), l = txt(HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { HB.V.arg = e.i; })); if (t === e.k || (e.k !== 'moment' && !ST.CATMAP[e.k]) || /undefined|NaN|null| ,|\.\.|  /.test(t)) bad(e.k + ' reads', t); if (e.x && ['barking', 'claim', 'claimdone', 'henskilled', 'pickedup'].indexOf(e.k) < 0 && !e.x.nn && l.indexOf(e.x.n) < 0) bad(e.k + ' does not name the animal', l); ST.diary(q, T1.day, HB.now()); ST.diary(r, T1.day, HB.now());
      const say = e.k !== 'pet' && e.k !== 'moment' ? W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) : null; if (e.k !== 'pet' && e.k !== 'moment' && !(say && say.text)) bad('Roger has nothing for ' + e.k); });
    T1.A.forEach((a) => { const f = () => HB.UI.animal(HB.A), s1 = HB.draw('animal ' + a.i, f, () => { HB.V.arg = a.i; HB.V.tab = 'now'; }); W.cache.clear(); if (s1 !== f()) bad('an animal page reads differently the second time', a.i); const s = ST.Faces.animal(a, 40); if (!/^<svg/.test(s) || /undefined|NaN/.test(s)) bad('no face for ' + a.n); if (!a.d && a.hh >= 0 && a.fx.fl && txt(s1).indexOf('failing') < 0) bad('a failing animal\u2019s page does not say so', txt(s1)); });
    HB.draw('animal gone', () => HB.UI.animal(HB.A), () => { HB.V.arg = 999999; });
    // S18-A: a mother with a litter to place, on her page and on the board; what was done to a litter is only for you; a chain or a bed;
    // the divorce says who got the dog, and the dog's page why it moved.
    { const m = live.find((a) => a.k === 'dog' && a.sx === 'f' && !a.fx.fl && P(ST.favOf(a)) && P(ST.favOf(a)).hh === a.hh && ST.age(P(ST.favOf(a)), T1.day) > 20 && T1.day - a.b > 1000), keep = JSON.stringify([m.lt, m.hx, m.fixd]), f = live.find((a) => a.k === 'dog' && a.sx === 'm'), pg = (t) => { W.cache.clear(); return txt(HB.draw('mother ' + t, () => HB.UI.animal(HB.A), () => { HB.V.arg = m.i; HB.V.tab = t; })); };
      m.lt = [[T1.day - 900, 5, -1, 0, -1, 1, 0, 2], [T1.day - 60, 4, f.i, 3, -1, 0, 1, 0]]; const t = pg('fam'); if (t.indexOf('Father: ' + f.n) < 0 || t.indexOf('Three still looking for a home') < 0 || t.indexOf('One went to the shelter') < 0 || t.indexOf('Two of them were never seen again') < 0 || t.indexOf('Only you know') < 0) bad('the Family tab does not show the litters', t);
      if (!W.notices(HB.now(), 60).some((n) => n.k === 'pups' && /three pups/.test(n.t))) bad('no note about the pups on the board'); m.lt[1][0] = T1.day - 20; if (W.notices(HB.now(), 60).some((n) => n.k === 'pups' && n.who === ST.favOf(m)) || W.animalNow(m).indexOf('Nursing') !== 0) bad('pups of three weeks are given away', W.animalNow(m));
      m.hx = [[m.hh, T1.day - 900], [m.hh, T1.day - 300, -1, 'divorce']]; if (pg('life').toLowerCase().indexOf('people divorced') < 0) bad('Homes does not say why', pg('life')); if (pg('now').indexOf('Sleeps') < 0) bad('the page does not say where it sleeps');
      [m.lt, m.hx, m.fixd] = JSON.parse(keep); live.forEach((a) => { const s = W.sleeps(a), b = ST.chained(a) && ST.inBed(a); if (!s || b) bad('where ' + a.n + ' sleeps', s); });
      const dv = T1.ei[made[0].i], xs = { k: 'divorce', w: [q.id, r.id], x: { yrs: 4, pt: [m.i, q.id] }, i: dv.i, d: dv.d, c: [] }; if (ST.text(xs).indexOf(q.fn + ' got ' + m.n + ', the dog.') < 0) bad('the divorce does not say who got the dog', ST.text(xs)); W.cache.clear(); }
    { const a = live.find((x) => ST.favOf(x) >= 0 && P(ST.favOf(x)).hh === x.hh && ST.bondOf(x, ST.favOf(x)) > 30), p = P(ST.favOf(a)), t = txt(HB.draw('favorite', () => HB.UI.person(HB.A), () => { HB.V.arg = p.id; HB.V.tab = 'now'; })); if (t.indexOf(a.n + '’s favorite person is ' + p.fn) < 0) bad('the Now tab does not say whose favorite they are', t); }
    { const l = T1.L.find((x) => x.k === 'home' && x.ag && x.ag.length); if (!l) bad('no home has an animal buried behind it'); else if (txt(HB.draw('graves', () => WP(HB.A), () => { HB.V.arg = l.i; })).indexOf('A little wood cross out back: ') < 0) bad('the house does not show the little cross'); }
    // Small talk about a sick dog, only while there is one (D34).
    { const h = T1.H.find((x) => !x.gone && x.m.filter((i) => ST.age(P(i), T1.day) >= 20).length && ST.petOf(x, 'dog')), a = ST.petOf(h, 'dog'), p = h.m.map(P).find((x) => ST.age(x, T1.day) >= 20), keep = a.fx.fl, others = ad.filter((x) => x.hh !== h.i && !ST.petsOf(ST.HH(x)).some((y) => y.fx.fl)).slice(0, 40);
      const other = ST.petsOf(h).filter((y) => y !== a).map((y) => [y, y.fx.fl]); other.forEach((y) => { y[0].fx.fl = 0; });
      const n = () => others.filter((o) => { const z = Z.talk(T1, [T1.day - 1, 12, -1, o.id, p.id, 'small', -1, 0]); return /^An old /.test(z.topic) && z.lines.some((l) => l.t.indexOf(a.n) >= 0); }).length; a.fx.fl = 0; const no = n(); a.fx.fl = T1.day - 30; const yes = n(); a.fx.fl = keep; other.forEach((y) => { y[0].fx.fl = y[1]; });
      if (no) bad('small talk about a sick dog that is well'); if (!yes) bad('nobody asks after a dog that is failing'); }
    // S13-B (D44, D48): every animal's last seven days pass their check, and its whole life; a dog's page says what it knows,
    // who taught it and what it never stopped; the People tab finds it by name.
    { let n = 0; T1.A.forEach((a) => { for (let d = T1.day - 6; d <= T1.day; d++) { const m = Z.CHECK.aday(T1, Z.aday(T1, a, d)); n++; if (m) bad('a day', m); } const m = Z.CHECK.animalLife(T1, Z.animalLife(T1, a)); if (m) bad('a life', m); if (ST.habitOf(a) ? a.k !== 'dog' : a.k === 'dog') bad('a habit for a ' + a.k); });
      const a = live.find((x) => x.tt.length && P(x.tt[0][1])), p = P(a.tt[0][1]), t = txt(HB.draw('dog life', () => HB.UI.animal(HB.A), () => { HB.V.arg = a.i; HB.V.tab = 'life'; })); if (t.indexOf(p.fn + ' taught ') < 0 || t.indexOf('Never stopped') < 0) bad('the page does not say who taught ' + a.n, t); HB.V.tab = 'now';
      if (txt(HB.draw('dog by name', () => HB.UI.people(HB.A), () => { HB.V.pf = 'all'; HB.V.pq = a.n; })).indexOf(ST.breedW(a)) < 0) bad('the People tab does not find ' + a.n); HB.V.pq = '';
      // Followed: on Today with what it is doing, first in Catch up under Your animals, and alerts for the end, never for one not followed.
      const e = made.find((x) => x.k === 'hitbycar'), f = made.find((x) => x.k === 'failing' && x.x.an === e.x.an), pt = made.find((x) => x.k === 'pet' && x.x.k === 'found' && x.x.an === e.x.an); f.m = 1;
      if (ST.TIME.alertFor(e, T1, [], null) || ST.TIME.alertFor(f, T1, [], null)) bad('an alert for an animal nobody follows'); T1.fa = [e.x.an]; const l1 = ST.TIME.alertFor(e, T1, [], null), l2 = ST.TIME.alertFor(f, T1, [], null);
      if (!l1 || !l2 || l1.an !== ST.animal(e.x.an) || ST.TIME.alertFor(pt, T1, [], null) || ST.TIME.alertFor(f, T1, [], { life: 1 })) bad('alerts for an animal you follow');
      W.cache.clear(); const td = txt(HB.draw('today, animal', () => HB.UI.today ? HB.UI.today(HB.A) : HB.UI.town(HB.A))), at = W.animalAt(ST.animal(e.x.an), HB.now(), true); if (td.indexOf('Your animals') < 0 || td.indexOf(at) < 0) bad('Today does not show what it is doing', at);
      T1.min = 1439; W.cache.clear(); HB.V.range = 'week'; const it = HB.UI.catchItems(HB.A).all, i1 = it.find((x) => x.yours && x.e === f); if (!i1 || !i1.an) bad('Catch up leaves out a small thing about an animal you follow'); T1.min = 20 * 60; HB.V.range = null; f.m = 2; T1.fa = []; W.cache.clear(); console.log('S13-B: ' + n + ' days with an animal checked.'); }
    // D110: a month at a time and all at once.
    { const c = (a) => JSON.parse(JSON.stringify(a)); T1.A.filter((a) => !a.d).slice(0, 40).forEach((a) => { const u = c(a), v = c(a); for (let d = 1; d <= 400; d++) X.anSettle(u, T1.day + d); X.anSettle(v, T1.day + 400); if (JSON.stringify(u) !== JSON.stringify(v)) bad('a year settled in steps and at once differ for ' + a.n); }); }
    if (ST.pack() !== pk) bad('drawing changed the town');
    if (HB.fails) bad(HB.fails + ' screens', HB.bad.join(' / '));
    // Following an animal never changes the town (T.fa is only the player's), and somebody teaches a dog only when they can.
    Object.assign(ST, dice); const s0 = ST.pack(), run = (fa) => { const C = ST.unpack(s0); C.fa = fa; for (let d = 0; d < 60; d++) ST.stepDay(); return ST.fpTown(C); }, L20 = live.slice(0, 20).map((a) => a.i); if (run([]) !== run(L20)) bad('following an animal changed the town');
    { const C = ST.unpack(s0), h = C.H.find((x) => !x.gone && ST.petOf(x, 'dog') && x.m.some((i) => ST.age(P(i), C.day) >= 25 && ST.here(P(i)))), a = ST.petOf(h, 'dog'), p = h.m.map(P).find((x) => ST.age(x, C.day) >= 25 && ST.here(x)); a.tr = 0; a.tt = []; a.fx.fl = 0; a.b = Math.min(a.b, C.day - 400); p.t[ST.D.TR.kind] = 80; p.ill = null; p.out = null; a.bo = [[p.id, 40]]; if (X.teach(h, p, 2)) bad('taught by somebody it is not close to'); a.bo = [[p.id, 80]]; if (X.teach(h, p, 2) !== a || a.bo[0][1] !== 85 || !(a.tr & 2) || a.tt[0][1] !== p.id) bad('teaching a trick'); if (X.teach(h, p, 2)) bad('taught the same trick twice'); p.t[ST.D.TR.kind] = 20; if (X.teach(h, p, 1)) bad('taught by somebody unkind'); }
    ST.T = T1;
    console.log('S13-A: ' + T1.A.length + ' animals, ' + made.length + ' events, ' + HB.drawn + ' screens.');
  } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S18-B (D50, D53): a dog gets out. Its page, the board, a card on Today for the player who follows somebody on the street,
// the kids out looking, nobody walking a dog that isn't there; a family loan for the vet on the household's page; an old
// save gets the new fields.
{
  const bad = (w, t) => { fails++; console.log('FAIL S18-B: ' + w + (t ? ': ' + String(t).slice(0, 220) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 12; i++) ST.stepDay(); const kids = T1.live.map(P).filter((p) => ST.age(p, T1.day) >= 8 && ST.age(p, T1.day) < 14 && ST.HH(p) && ST.HH(p).pl >= 0 && ST.here(p)); T1.lan = []; T1.A.forEach((a) => { a.lost = null; });
    const on = (h) => kids.filter((p) => p.hh !== h.i && T1.L[ST.HH(p).pl].st === T1.L[h.pl].st).length, a = T1.A.filter((x) => x.k === 'dog' && !x.d && x.hh >= 0 && !x.fx.fl && T1.H[x.hh].pl >= 0 && T1.L[T1.H[x.hh].pl].k === 'home' && T1.day - x.b > 400).sort((x, y) => on(T1.H[y.hh]) - on(T1.H[x.hh]))[0], h = T1.H[a.hh];
    const e = X.anLoses(a, 'storm', T1.foundEv, 21); if (!(e > 0) || !a.lost || T1.lan.length !== 1) bad('it did not get out'); a.lost[2] = T1.H[ST.nbHH(h)[0]].pl; a.lost[3] = 0;
    const HB = DA.harness(ST, T1, { quiet: true }); W.use(HB.A); T1.follow = [h.m[0]]; T1.fa = []; const at = (d, hr) => { T1.day = d; T1.min = hr * 60; ST.C = Object.assign({ day: d }, ST.ymd(d)); ST.K(T1).at = null; Z.clear(); W.cache.clear(); }, day0 = T1.day; at(day0, 12); const pk = ST.pack();
    Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    const today = () => txt(HB.draw('today, a lost dog', () => HB.UI.town(HB.A))), page = () => txt(HB.draw('a lost dog', () => HB.UI.animal(HB.A), () => { HB.V.arg = a.i; HB.V.tab = 'now'; }));
    at(day0, 12); if (today().indexOf(a.n + ': ') >= 0 || W.animalNow(a).indexOf('Lost') === 0) bad('lost before it got out', W.animalNow(a)); at(day0, 22); if (today().indexOf(a.n + ': gone tonight') < 0) bad('Today says nothing the night it goes', today());
    let d = day0 + 1; while ([0, 6].indexOf(ST.ymd(d).dow) >= 0 || ST.hol(d)) d++; if (d - day0 > 5) bad('no school day to look on');
    at(d, 16); { const t = today(), n = T1.live.filter((i) => ST.whereIs(P(i), d, 16).act === 'looking for ' + a.n).length; if (t.indexOf(a.n + ': day ' + (d - day0)) < 0 || t.indexOf('Only you know') < 0 || t.indexOf('porch') < 0) bad('Today does not count the days', t); if (!n && !(ST.wxOn && ST.WXBAD && ST.WXBAD[ST.wxOn(d, T1)])) bad('no child on the street is looking', on(h)); if (n && t.indexOf(' looking right now') < 0) bad('the card does not say who is looking', t);
      const p = page(); if (p.indexOf('Lost. ') < 0 || p.indexOf('out there somewhere') < 0 || p.indexOf('porch') < 0) bad('the page does not say it is lost', p); if (T1.live.some((i) => P(i).hh === h.i && [6, 9, 16, 17, 18, 19].some((x) => ST.whereIs(P(i), d, x).act === 'walking the dog'))) bad('somebody walks a dog that is not there');
      const m = Z.CHECK.aday(T1, Z.aday(T1, a, d)) || Z.CHECK.aday(T1, Z.aday(T1, a, day0)); if (m) bad('its day', m); if (!W.notices(HB.now(), 60).some((x) => x.k === 'lost' && x.t.indexOf(a.n) >= 0)) bad('no poster on the board'); }
    T1.follow = []; W.cache.clear(); if (today().indexOf(a.n + ': day') >= 0) bad('a card about a dog on nobody’s street'); T1.fa = [a.i]; W.cache.clear(); if (today().indexOf(a.n + ': day') < 0) bad('no card for a dog you follow'); if (!ST.TIME.alertFor(T1.ei[e], T1, [], null)) bad('no alert for a dog you follow');
    at(day0, 12); T1.follow = [h.m[0]]; T1.fa = []; if (ST.pack() !== pk) bad('drawing changed the town'); if (HB.fails) bad(HB.fails + ' screens', HB.bad.join(' / ')); Object.assign(ST, dice);
    // Found, or not, within the fortnight; and following nobody changes nothing.
    { const s0 = ST.pack(), run = (f, fa) => { const C = ST.unpack(s0); C.follow = f; C.fa = fa; for (let i = 0; i < 25; i++) ST.stepDay(); return [ST.fpTown(C), C]; }, r1 = run([], []), r2 = run([h.m[0]], [a.i]); if (r1[0] !== r2[0]) bad('following it changed what happened to it'); const b = r1[1].A.find((x) => x.i === a.i); if (b.lost || r1[1].lan.some((r) => r[0] === a.i) || !r1[1].E.some((x) => (x.k === 'founddog' || x.k === 'hitbycar') && x.x.an === a.i)) bad('still out after 25 days'); if (b.d === 0) for (let i = 1; i < 25; i++) { ST.T = r1[1]; Z.clear(); const m = Z.CHECK.aday(r1[1], Z.aday(r1[1], b, day0 + i)); if (m) bad('a day after it was found', m); } ST.T = T1; }
    // A loan from the family, on the household's page and the person's; the vet on his way.
    { const q = ST.adults(h)[0], r = T1.live.map(P).find((x) => x.hh !== h.i && ST.age(x, T1.day) > 30), vb = ST.ev('vetbill', [q.id], { m: 1, c: [T1.foundEv], x: { n: a.n, a: 'dog', an: a.i, sx: a.sx, br: a.br, amt: 1800, sv: 200, do: 'kin', leg: 1, ok: 1 } }), le = ST.ev('loan', [r.id, q.id], { m: 2, c: [vb], x: { amt: 1800, s: 1, n: a.n, a: 'dog', an: a.i, sx: a.sx, br: a.br, leg: 1, yr: 11 } }); T1.D.push({ i: T1.D.length, a: r.id, b: q.id, bh: h.i, amt: 1800, d: T1.day, ev: le, paid: 0, bad: 0 }); Z.clear(); W.cache.clear();
      const t = txt(HB.draw('owes', () => HB.UI.hh(HB.A), () => { HB.V.arg = h.i; })); if (t.indexOf('Owes ' + r.fn) < 0 || t.indexOf('for ' + a.n + '’s leg') < 0) bad('the household does not say what it owes, and for what', t); if (ST.text(T1.ei[le]).indexOf('for the first time in 11 years') < 0) bad('the loan', ST.text(T1.ei[le]));
      a.lost = null; T1.lan = []; a.fx.fl = T1.day; a.fx.il = T1.day; ST.todo(T1.day + 2, 'vet', { a: a.i, ev: -1 }); W.cache.clear(); if (!/ is sick\. (Doc \w+ comes over from Milford|The vet sees h)/.test(W.animalNow(a))) bad('nobody knows the vet is coming', W.animalNow(a)); }
    { const c = T1.A.find((x) => x.k === 'cat' && !x.d && x.hh >= 0); c.h2 = T1.H.find((x) => !x.gone && x.i !== c.hh && x.m.length).i; c.n2 = 'Muffin'; c.vv = [T1.day - 40, T1.day - 200]; if (!W.animalSecrets(c).some((t) => /twice a year: once as/.test(t))) bad('nothing about the two vets', W.animalSecrets(c).join(' ')); }
    { const o = JSON.parse(ST.pack()); delete o.lan; o.A.forEach((x) => { delete x.lost; delete x.vv; }); o.v = 23; const U = ST.unpack(JSON.stringify(o)); if (!Array.isArray(U.lan) || U.A.some((x) => x.lost !== null || x.vv !== null)) bad('an older save misses the new fields'); for (let i = 0; i < 20; i++) ST.stepDay(); }
    console.log('S18-B: ' + a.n + ' got out and came back; ' + HB.drawn + ' screens.');
  } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S18-C (D55, D56): the town dog with its names, on the Town tab and its own page; one waiting at the shelter and the one who
// comes for it; the officer, and what only you know about him; a bite, a claim and a fence; bad blood over a dog; an old save.
{
  const bad = (w, t) => { fails++; console.log('FAIL S18-C: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); ST.TEST.tdog = 1e6; for (let i = 0; i < 120; i++) ST.stepDay(); ST.TEST.tdog = 0;
    const td = ST.animal(T1.tdog), live = T1.live.map(P), hs = T1.H.filter((h) => !h.gone && h.pl >= 0 && ST.adults(h).length && T1.L[h.pl].k === 'home');
    // A bite over a yard with no fence, a claim, hens, barking, and the fence.
    const o = hs.find((h) => ST.petOf(h, 'dog')), dog = ST.petOf(o, 'dog'), ow = ST.adults(o)[0], kid = live.find((p) => p.hh !== o.i && ST.age(p, T1.day) > 7 && ST.age(p, T1.day) < 12 && ST.HH(p)), par = ST.adults(ST.HH(kid))[0], X0 = { n: dog.n, an: dog.i, sx: dog.sx };
    const bite = ST.ev('dogbite', [ow.id, kid.id], { m: 3, h: 7, p: o.pl, c: [T1.foundEv], x: Object.assign({ how: 'bike', st: T1.L[o.pl].st, nf: 1 }, X0) }); par.why['grudge' + ow.id] = bite; ST.bump(par, ow, -90, -40); ST.raise('leash', bite, { fam: [ST.HH(kid).i, o.i], by: par.id, inc: 1 }); if (!T1.council.issues.some((i) => i.k === 'leash')) T1.flags.leash = T1.flags.leash || T1.day;
    const cl = ST.ev('claim', [par.id, ow.id], { m: 1, c: [bite], x: Object.assign({ why: 'bite', amt: 240 }, X0) }), cs = X.caseOpen('claim', cl, ow.id, par.id, o.pl); cs.st = 'filed'; cs.def = ow.id; cs.amt = 240; T1.ei[cl].x.cs = cs.i;
    const nb = hs.find((h) => h !== o && h.i !== kid.hh), q = ST.adults(nb)[0]; const hk = ST.ev('henskilled', [ow.id, q.id], { m: 2, p: nb.pl, c: [T1.foundEv], x: Object.assign({ c: 3, br: dog.br, mx: dog.mx }, X0) }); q.why['grudge' + ow.id] = hk; ST.bump(q, ow, -90, -40); ST.never(q, ow, 'hens', hk);
    // One in a pen; the officer's own.
    const c = T1.A.find((a) => !a.d && a.hh >= 0 && a.k === 'cat' && a.i !== dog.i), had = T1.H[c.hh], pu = ST.ev('pet', [ST.adults(had)[0] ? ST.adults(had)[0].id : ow.id], { m: 1, c: [T1.foundEv], x: { k: 'shelter', n: c.n, a: 'cat', an: c.i, sx: c.sx } }); X.anPen(c, pu); c.sh[0] -= 45;
    let of = ST.dogOfficer(); const hall = T1.L.find((l) => l.k === 'hall'); if (!of) { of = live.find((p) => !p.job && ST.age(p, T1.day) > 30 && ST.age(p, T1.day) < 60 && p.hh !== o.i && ST.HH(p) && ST.HH(p).pl >= 0); hall.biz.staff.push(of.id); of.job = Object.assign({}, live.find((p) => p.job && T1.L[p.job.pl].k === 'hall' && p !== of).job, { role: 'animal control officer' }); }
    const kb = T1.A.find((a) => !a.d && a.hh >= 0 && a.k === 'dog' && a.i !== dog.i && a.i !== T1.tdog && T1.H[a.hh] !== ST.HH(of)); X.anPen(kb, -1); X.anFetch(kb, ST.HH(of), of); kb.ev = ST.ev('tookhome', [of.id], { m: 2, c: [T1.foundEv], x: { s: 1, n: kb.n, a: 'dog', an: kb.i, sx: kb.sx, days: 62 } });
    const HB = DA.harness(ST, T1, { quiet: true }), UI = HB.UI, A = HB.A, V = HB.V; W.use(A); W.cache.clear(); Z.clear(); const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    if (!td || !td.nn || td.nn.length < 2) bad('no town dog with two names'); else {
      const town = txt(HB.draw('townd', () => UI.more(A))); if (town.indexOf('The town dog: ' + td.nn.map((x) => x[0]).join(' / ')) < 0) bad('the Town tab does not name the town dog', (town.match(/The town dog.{0,160}/) || [town])[0]); td.nn.forEach((x) => { if (town.indexOf('says ' + ST.full(P(x[1]))) < 0) bad('nobody is said to call him ' + x[0]); });
      if (!/Animals: \d+ dogs?/.test(town)) bad('no line about the animals under the people');
      const pg = txt(HB.draw('townd2', () => UI.animal(A), () => { V.arg = td.i; })); if (!/The town dog/.test(pg)) bad('his own page does not say who he is', pg);
      const life = Z.animalLife(T1, td).lines.map((x) => x.t).join(' '); if (life.indexOf(td.nn[1][0] + ' to ') < 0) bad('his life does not list the names', life); }
    const an = txt(HB.draw('animals', () => UI.animals(A))); if (!/At the shelter in Milford/.test(an) || an.indexOf(c.n) < 0 || !/45 days now/.test(an)) bad('the shelter page', an); if (an.indexOf(kb.n) < 0 || !/never tells the hall/.test(an)) bad('nothing about the ones the officer kept', an.slice(-400));
    if (W.animalNow(c) !== 'At the shelter in Milford, 45 days now') bad('the one in the pen', W.animalNow(c)); const cp = txt(HB.draw('penned', () => UI.animal(A), () => { V.arg = c.i; })); if (/animal gone|undefined|NaN/.test(cp)) bad('its page', cp);
    if (!W.animalSecrets(kb).some((t) => /sixty days were up/.test(t)) || !W.keptBack(of).length) bad('the officer’s secret');
    const hp = txt(HB.draw('hall', () => UI.place(A), () => { V.arg = hall.i; })); if (!/Bites on record/.test(hp) || !/no fence/.test(hp) || hp.indexOf(ST.full(of)) < 0) bad('the hall lists no bites, or no officer', [/Bites on record/.test(hp), hp.indexOf(ST.full(of)), hp.length, hp.slice(-150)].join(' ~ '));
    const cp2 = txt(HB.draw('claim', () => UI.case(A), () => { V.arg = cs.i; })); if (!/Small claims/.test(cp2) || !/Asked for \$\d/.test(cp2) || /jury|did it|police think/i.test(cp2)) bad('the claim’s page', cp2);
    const g = [par, q].map((p) => (W.grudges(p).find((x) => x.id === ow.id) || { plain: 'none' }).plain); if (!/over a dog that bit/.test(g[0]) || !/over a dog and three dead hens/.test(g[1])) bad('bad blood over a dog', g.join(' | '));
    const bb = txt(HB.draw('bb', () => UI.badblood(A))); if (!/over a dog/.test(bb)) bad('the Bad blood page', bb.slice(0, 300));
    if (ST.pack() !== pk) bad('drawing changed the town');
    Object.assign(ST, dice);
    // The day he dies: the names, the minutes, and Roger.
    if (td && td.nn) { td.fx.life = T1.day; let n = 0; while (T1.tdog >= 0 && n++ < 40) ST.stepDay(); const e = T1.E.filter((x) => x.k === 'towndogdied').pop(); W.use(A); W.cache.clear(); if (!e || e.m !== 3 || e.x.nn.length !== td.nn.length || !/Nobody agrees what h(is|er) name was/.test(ST.text(e))) bad('the town dog’s last day', e ? ST.text(e) : 'none'); else { const r = W.catchSay({ kind: 'one', e: e }); if (!r || !/was everybody’s dog/.test(r.text)) bad('Roger on the town dog', r && r.text); if (!/The last town dog/.test(txt(UI.townDog(A)))) bad('the Town tab forgets him'); if (e.w.length > 1 && !T1.E.some((x) => x.k === 'argue' && x.c && x.c.indexOf(e.i) >= 0)) bad('nobody argued about the name'); /* it takes two of them still in town */ } }
    { const se = T1.ei[ST.ev('shelterend', [of.id], { m: 1, c: [T1.foundEv], x: { s: 1, n: 'Rex', a: 'dog', an: c.i, sx: 'm', days: 61 } })]; const hard = ST.text(se), ad = ST.adult; if (!/put him down/.test(hard)) bad('the plain line', hard); const soft = ST.TXTSOFT.shelterend(se); if (/put|down|kill/.test(soft) || !W.hushRoger(se)) bad('the soft line', soft); }
    // Within months the claim is heard, or dropped.
    ST.todo(T1.day + 1, 'claim', { cs: cs.i, ev: bite }); ST.stepDay(); ST.stepDay(); if (cs.st !== 'closed') bad('the claim is still open');
    // An older save: every field is there, and one more place at the hall.
    { const s = JSON.parse(ST.pack()); delete s.tdog; s.A.forEach((x) => { delete x.sh; delete x.nn; delete x.cp; }); s.v = 23; const U = ST.unpack(JSON.stringify(s)); if (U.tdog !== -1 || U.A.some((x) => x.sh !== null || x.nn !== null || x.cp !== null)) bad('an older save misses the new fields'); for (let i = 0; i < 40; i++) ST.stepDay(); }
    console.log('S18-C: ' + (td && td.nn ? td.nn.map((x) => x[0]).join(' / ') : 'no town dog') + '; ' + HB.drawn + ' screens.');
  } finally { ST.TEST.tdog = 0; Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S13-C (D46, D47, D49): the walk, on the dog's page, the person's and the Map; an animal that helps; the dog that keeps
// away; a cat with two homes; the cats behind the diner; every new kind of event reads whole, and Roger says nothing about
// the two hard ones. The walkers meet at their own hour, and the dogs decide how it goes.
{
  const bad = (w, t) => { fails++; console.log('FAIL S13-C: ' + w + (t ? ': ' + String(t).slice(0, 200) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 70; i++) ST.stepDay(); const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day; W.use(HB.A); W.cache.clear();
    const live = T1.live.map(P), wk = live.filter((p) => X.rtHas(p, 'dog')); if (wk.length < 15) bad('too few people walk a dog', wk.length);
    wk.forEach((p) => { const h = ST.HH(p), a = h && ST.walkDog(h), w = a && ST.walkOf(a); if (!a || (w && !(w.h >= 6 && w.h <= 20)) || (w && ST.age(P(w.w), day) < 10)) bad('a walk that does not fit', p.fn); });
    { const a = wk[0], b = wk.find((p) => p.hh !== a.hh); X.rtHas(b, 'dog')[2] = X.rtHas(a, 'dog')[2]; const da = ST.walkDog(ST.HH(a)), db = ST.walkDog(ST.HH(b)), ka = da.tm, kb = db.tm, rt = X.rtHas(a, 'dog'); da.tm = db.tm = 4; if (!ST.walkSlot(a, b, rt[0], rt[2]) || ST.walkMeet(a, b) !== 5) bad('two friendly dogs do not help'); da.tm = 8; db.tm = 1; if (ST.walkMeet(a, b) !== 3) bad('two dogs that do not get on'); da.tm = ka; db.tm = kb; ST.slots(T1); ST.K(T1).slot = null; }
    // The new kinds of event.
    const ad = live.filter((p) => ST.age(p, day) > 30), kid = live.find((p) => ST.age(p, day) > 7 && ST.age(p, day) < 15), q = ad[0], r = ad[1], dogs = T1.A.filter((a) => !a.d && a.hh >= 0 && a.k === 'dog'), dog = dogs.find((a) => { const p = P(ST.favOf(a)); return p && p.hh === a.hh && ST.here(p) && ST.age(p, day) > 20 && !p.ill && !p.low && !p.out && !p.jail && !a.fx.fl; }) || dogs[0], cat = T1.A.find((a) => !a.d && a.hh >= 0 && a.k === 'cat'), xd = { n: dog.n, an: dog.i, a: 'dog', sx: dog.sx };
    const made = [['walkfriends', [q.id, r.id], { hr: 6, n: dog.n, n2: 'Duke', an: dog.i }], ['walkfriends', [q.id, r.id], { hr: 18, n: 'Duke', n2: 'Duke', an: dog.i }], ['tippedback', [q.id], Object.assign({ s: 1 }, xd)], ['noticed2', [kid.id, q.id, r.id], Object.assign({ s: 1, k: 'dog', kid: 1 }, xd)], ['noticed2', [q.id, r.id], Object.assign({ s: 1, k: 'dog', kid: 0 }, xd)],
      ['twohomes', [q.id, r.id], { s: 1, n: cat.n, n2: 'Muffin', a: 'cat', an: cat.i, sx: cat.sx, ln: 'Hayes' }]].map((e) => T1.ei[ST.ev(e[0], e[1], { m: 2, c: [T1.foundEv], x: e[2] })]);
    // Somebody low whose dog helps, and one sick in bed; a hard house with a dog; a cat with two homes.
    const h1 = ST.HH(P(ST.favOf(dog))), p1 = P(ST.favOf(dog)); p1.low = day - 60; p1.lw = 2; p1.why.low = made[2].i; ST.petsOf(h1).forEach((x) => { x.bo = x === dog ? [[p1.id, 90]] : [[p1.id, 30]]; }); // (the only one that close)
    const p2 = live.find((p) => p !== p1 && ST.here(p) && !p.ill && ST.age(p, day) > 20 && p.hh !== p1.hh && ST.HH(p) && ST.petOf(ST.HH(p), 'dog') && !ST.petOf(ST.HH(p), 'dog').fx.fl), d2 = ST.petOf(ST.HH(p2), 'dog'); p2.ill = { k: 'pneumonia', until: day + 30, ev: made[2].i }; made[2].d = day; d2.bo = [[p2.id, 90]];
    const h3 = T1.H.find((h) => !h.gone && h.pl >= 0 && h.m.some((i) => P(i).sp >= 0 && P(P(i).sp).hh === h.i) && h.i !== p1.hh && h.i !== p2.hh && ST.petOf(h, 'dog')), p3 = h3.m.map(P).find((x) => x.sp >= 0), d3 = ST.petOf(h3, 'dog'); ST.kset(h3, 'hard').hard = X.hold(ST.ev('hardhouse', [p3.id, p3.sp], { m: 2, h: 22, p: h3.pl, c: [T1.foundEv], x: { s: 1 } })); d3.bo = [[p3.sp, 80], [p3.id, 5]];
    const o = T1.H.find((h) => !h.gone && h.i !== cat.hh && h.m.length); cat.in = 0; cat.h2 = o.i; cat.n2 = 'Muffin'; ST.K(T1).at = null; Z.clear(); T1.min = 20 * 60;
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => { const t = ST.text(e), l = txt(HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { HB.V.arg = e.i; })); if (t === e.k || !ST.CATMAP[e.k] || /undefined|NaN|null| ,|\.\.|  /.test(t)) bad(e.k + ' reads', t); if (l.indexOf(e.x.n) < 0) bad(e.k + ' does not name the animal', l); e.w.forEach((i) => ST.diary(P(i), day, HB.now())); if (e.k === 'tippedback' || e.k === 'noticed2') { if (!W.hushRoger(e)) bad('Roger talks about ' + e.k); } else if (e.k === 'walkfriends' && !(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) || {}).text) bad('Roger has nothing for ' + e.k); });
    const page = (a, t) => txt(HB.draw('animal ' + a.i, () => HB.UI.animal(HB.A), () => { HB.V.arg = a.i; HB.V.tab = t || 'now'; })), person = (p) => txt(HB.draw('person', () => HB.UI.person(HB.A), () => { HB.V.arg = p.id; HB.V.tab = 'now'; }));
    if (person(p1).indexOf(dog.n + ' is helping.') < 0) bad('the Now tab does not say the dog helps');
    if (page(d3).indexOf('goes under the porch when ' + p3.fn + ' comes home') < 0) bad('the page does not say who the dog keeps away from', page(d3));
    if (page(cat).indexOf('Muffin') < 0 || page(cat).indexOf('Only you know') < 0 || page(cat).indexOf('Comes and goes') < 0 || page(cat, 'life').indexOf('This year') < 0) bad('the page of a cat with two homes', page(cat));
    { const ds = Z.aday(T1, d2, day), v = ds.blocks.filter((b) => b.k === 'vigil'); if (!v.length || v[0].w !== p2.id) bad('a dog leaves somebody sick', JSON.stringify(ds.k)); [dog, d2, d3, cat].forEach((a) => { for (let d = day - 6; d <= day; d++) { const m = Z.CHECK.aday(T1, Z.aday(T1, a, d)); if (m) bad('a day', m); } }); if (!T1.A.some((a) => a.k === 'cat' && !a.in && !a.d && a.hh >= 0 && [0, 1, 2, 3, 4, 5, 6].some((n) => (Z.aday(T1, a, day - n).k || []).indexOf('out') >= 0))) bad('no cat ever goes out'); }
    { const w = T1.live.map(P).find((p) => X.rtHas(p, 'dog') && p !== p1 && ST.walkDog(ST.HH(p))), a = ST.walkDog(ST.HH(w)), l = W.walkLine(a), t = page(a); if (!l || t.indexOf(l.t) < 0 || t.indexOf('The walk') < 0) bad('the dog’s page does not say when it is walked', t); if (person(w).indexOf('Walks ' + a.n) < 0) bad('the Now tab does not say who walks the dog', person(w));
      const hrs = {}; T1.live.map(P).forEach((p) => { const e = X.rtHas(p, 'dog'); if (e) hrs[e[2]] = 1; }); let n = 0; Object.keys(hrs).forEach((k) => { T1.min = +k * 60; W.cache.clear(); const m = HB.draw('map at ' + k, () => HB.UI.map(HB.A), () => { HB.V.mf = 'all'; }), c = (String(m).match(/class="dogdot"/g) || []).length; n += c; if (c && m.indexOf('Out with the dog') < 0) bad('the Map’s key leaves out the dogs'); }); T1.min = 20 * 60; if (!n && !(T1.wx && T1.wx.k !== 'clear' && T1.wx.k !== 'cloud')) bad('no dog on the Map at any walk hour', T1.wx && T1.wx.k); }
    { const din = ST.firstLot('diner'); if (din && !din.biz.closed && ST.colony(din.i).length && txt(HB.draw('diner cats', () => WP(HB.A), () => { HB.V.arg = din.i; })).indexOf('Cats out back') < 0) bad('the diner’s page leaves out the cats'); }
    if (ST.pack() !== pk) bad('drawing changed the town'); if (HB.fails) bad(HB.fails + ' screens', HB.bad.join(' / '));
    Object.assign(ST, dice);
    console.log('S13-C: ' + wk.length + ' walks, ' + HB.drawn + ' screens.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S12-A (D25, D31): a talk on the screen is one that happened. Seed 7 played 25 days: every talk of the last days draws
// from its own record and passes its check, Listen in for 200 pairs who sit together never makes up news, a person's Now
// tab says who they last talked to, a place lists what was said there, two people can be picked by hand, and none of it
// rolls the dice or changes the town.
{
  const bad = (w, t) => { fails++; console.log('FAIL S12-A: ' + w + (t ? ': ' + String(t).slice(0, 160) : '')); }, W = ST.W, Z = ST.Z, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 25 || (i < 90 && !T1.tk.some((r) => r[5] === 'news')); i++) ST.stepDay(); T1.min = 20 * 60;
    const HB = DA.harness(ST, T1, { quiet: true }), nw = HB.now(), before = ST.pack(); W.use(HB.A); W.cache.clear(); Z.clear();
    Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    if (!T1.tk || T1.tk.length < 300) bad('too few talks on record', T1.tk && T1.tk.length);
    const kinds = {}; T1.tk.forEach((r) => {
      const key = Z.tkKey(r), pg = String(HB.draw('talk ' + key, () => HB.UI.talk(HB.A), () => { HB.V.talk = { a: r[3], b: r[4], pl: r[2], n: 0, skip: 0, rec: key }; })), t = txt(pg); kinds[r[5]] = 1;
      if (r[0] < T1.day && t.indexOf('What changed') < 0) bad('a talk does not say what changed', t);
      const m = Z.CHECK.talk(T1, Z.talk(T1, r, nw)); if (m) bad(m, key);
      const u = r[5] === 'news' && T1.R[r[6]]; if (u && r[7] & 1 && t.indexOf('learned that') < 0 && t.indexOf('kept their voices down') < 0) bad('news passed and the talk does not say so', t);
    });
    ['news', 'event', 'place', 'weather', 'small', 'worry'].forEach((k) => { if (!kinds[k]) bad('no talk about ' + k + ' in the last days'); });
    // Listen in: 200 pairs together at a place, hour by hour.
    let n = 0, on = 0; for (let h = 7; h < 21 && n < 200; h++) { const sn = ST.snapshot({ day: T1.day, hour: h, min: 0 }); T1.min = h * 60; const nh = HB.now();
      Object.keys(sn.at).forEach((k) => { const ids = sn.at[k].filter((id) => ST.age(P(id), T1.day) >= 5 && sn.where[id].act !== 'asleep'); for (let i = 0; i + 1 < ids.length && i < 4 && +k >= 0 && n < 200; i += 2) {
        n++; const recs = Z.talksBy(T1, ids[i], ids[i + 1], nh); on += recs.length ? 1 : 0;
        const t = txt(HB.draw('listen ' + ids[i], () => HB.UI.talk(HB.A), () => { HB.V.talk = { a: ids[i], b: ids[i + 1], pl: +k, n: recs.length, skip: 0 }; }));
        if (/ (Gossip|The news) /.test(t) || /What changed|didn’t hear this from me/.test(t)) bad('Listen in made up news', t); } }); }
    if (n < 150) bad('too few pairs together to listen to', n);
    T1.min = 20 * 60; const r1 = T1.tk.filter((r) => r[0] === T1.day && r[4] >= 0 && r[5] !== 'small' && r[2] >= 0)[0];
    if (!r1) bad('nobody talked today');
    else {
      const t = txt(HB.draw('now tab', () => HB.UI.person(HB.A), () => { HB.V.arg = r1[3]; HB.V.tab = 'now'; })); if (t.indexOf('Last talked') < 0) bad('the Now tab does not say who they last talked to', t);
      const pg = String(HB.draw('place', () => WP(HB.A), () => { HB.V.arg = r1[2]; })); if (pg.indexOf('Said here today') < 0 || pg.indexOf('data-act="talkrec"') < 0) bad('the place does not list what was said there', txt(pg));
      const ids = T1.live.slice(0, 5).map(P), l = T1.L[r1[2]]; if (HB.UI.pickTwo(HB.A, l, ids).indexOf('pickon') < 0) bad('no way to pick two people'); HB.V.pick = { pl: l.i, a: ids[0].id }; if (HB.UI.pickTwo(HB.A, l, ids).indexOf('data-act="pick2"') < 0) bad('picking two shows nobody'); HB.V.pick = null;
    }
    const q = T1.live.map(P).find((p) => ST.age(p, T1.day) > 25), f = T1.live.map(P).find((p) => p !== q && p.hh !== q.hh && ST.age(p, T1.day) > 25), keep = q.oq; q.oq = [[f.id, 'bank', -1, T1.day]];
    { const t = txt(HB.draw('waiting', () => HB.UI.person(HB.A), () => { HB.V.arg = q.id; HB.V.tab = 'now'; })); if (t.indexOf(ST.full(f) + ' wants to know what the bank said') < 0) bad('the Now tab does not say who is waiting to hear', t); } q.oq = keep;
    // Every answer to every open question has its words, for him and for her.
    [T1.live.map(P).find((p) => p.sex === 'm' && ST.age(p, T1.day) > 25), T1.live.map(P).find((p) => p.sex === 'f' && ST.age(p, T1.day) > 25)].forEach((s) => Object.entries({ ill: ['wait', 'bad', 'new', 'well'], job: ['yes', 'away', 'no', 'done', 'else', 'lost'], bank: ['yes', 'no'], court: ['wait', 'clear', 'guilty', 'dropped'], baby: ['wait', 'yes', 'born', 'lost'], vote: ['wait', 'won', 'down', 'off'] }).forEach(([c, as]) => as.forEach((a) => { if (c === 'baby' && s.sex === 'm') return; const o = f === s ? q : f, x = Z.talk(T1, [T1.day, 12, -1, o.id, s.id, 'ask', -1, 8, [c, -1, a, s.id]], nw), m = Z.CHECK.talk(T1, x); if (m || x.lines.length < 2) bad('asked about ' + c + ' (' + a + ')', m); })));
    // Every kind of news the way people say it (Z.evTalk): told by two outsiders, asked of each one it happened to, and of
    // somebody close to them. Never the Ledger's words with a price in them, never news to somebody who knew.
    { const seen = {}, G = T1.live.map(P).filter((p) => ST.age(p, T1.day) >= 20); let said = 0;
      for (let i = T1.E.length - 1; i >= 0; i--) { const e = T1.E[i]; if ((!ST.D.TALKSUB[e.k] && !(Z.SPOKE[e.k] && e.m >= 3)) || (seen[e.k] || 0) > 5 || ST.hushed(e) || ST.teenPreg(e)) continue; seen[e.k] = (seen[e.k] || 0) + 1;
        const out = G.filter((p) => e.w.indexOf(p.id) < 0), kin = G.find((p) => e.w.indexOf(p.id) < 0 && e.w.slice(0, 2).some((id) => P(id) && ['spouse', 'child', 'parent'].indexOf(ST.kin(p, P(id))) >= 0));
        const prs = [[out[i % out.length], out[(i + 7) % out.length]]].concat(kin && kin !== out[1] ? [[out[1], kin], [kin, out[1]]] : [], e.w.slice(0, 3).map(P).filter((p) => p && !p.d && ST.age(p, T1.day) >= 13 && p !== out[2]).map((p) => [out[2], p]));
        prs.forEach((x) => { for (let d = 0; d < 6; d++) { const o = Z.talk(T1, [T1.day - d, 8, -1, x[0].id, x[1].id, 'event', -1, 0, e.i], nw), m = Z.CHECK.talk(T1, o), t = o.lines.map((l) => l.t).join(' / ') + ' => ' + o.after.map((l) => l.t).join(' '); said++; if (m || (e.k !== 'gasprices' && /\$/.test(t)) || /News to me|both knew|\{0\}|  | ,|\?\.| for the \d/.test(t)) bad('the news of ' + e.k, m || t); if (/^(death|divorce|funeral|checked|caring|separated|foreclosed)$/.test(e.k) && /Guess what|happy for you|Good for you\./.test(t)) bad('sad news told gladly', t); } });
      }
      if (said < 500) bad('too little news to say', said); }
    // The names under the title: every tie reads right, and two of one name are told apart.
    { const x = q, y = f, r0 = x.r[y.id]; [[-60, /can’t stand (him|her)$/], [-30, /doesn’t like (him|her)$/], [5, /^Knows /]].forEach((v) => { x.r[y.id] = [v[0], 0, T1.day, 0, 0]; const l = HB.UI.tieTo(x, y); if (!v[1].test(l) && !/(to|with) /.test(l)) bad('a tie reads', l); if (/(Dislikes|stand|Knows) to /.test(l)) bad('a tie reads', l); }); if (r0) x.r[y.id] = r0; else delete x.r[y.id];
      const fn0 = y.fn; y.fn = x.fn; const o = Z.talk(T1, [T1.day, 8, -1, x.id, y.id, 'worry', -1, 16, ['strain', -1, -1]], nw); if (o.about.indexOf(ST.full(x)) < 0 || o.after.map((l) => l.t).join(' ').indexOf(ST.full(y)) < 0) bad('two of one name are not told apart', o.about); y.fn = fn0; }
    // The one picked first has gone home: the choice is dropped.
    { const ids = T1.live.slice(0, 5).map(P), l = T1.L[0]; HB.V.pick = { pl: l.i, a: ids[0].id }; if (/Now tap who/.test(HB.UI.pickTwo(HB.A, l, ids.slice(1))) || HB.V.pick.a !== -1) bad('somebody who left is still picked'); HB.V.pick = null; }
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((b) => console.log(b));
    if (ST.pack() !== before) bad('listening changed the town');
    console.log('S12-A: ' + T1.tk.length + ' talks drawn from their records; ' + n + ' pairs listened to, ' + on + ' with a talk on record that day.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S12-B (D26, D32): everyone talks like themselves, and each place has its own talk. In a year-old copy of seed 7: parents
// and children share a saying or a word for people in at least 30% of pairs; two people born 40 years apart have
// different words from sixteen; a saying is the same every time; nobody swears where a child can hear, and with Grown-up
// content off nobody at all; every subject a place can talk about has its words; a place's page lists what is talked
// about there and each row opens its story; nothing of it rolls the dice or changes the town.
{
  const bad = (w, t) => { fails++; console.log('FAIL S12-B: ' + w + (t ? ': ' + String(t).slice(0, 200) : '')); }, W = ST.W, Z = ST.Z, T0 = ST.T, C0 = ST.C, soft0 = W.softOn;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 200; i++) ST.stepDay(); T1.min = 20 * 60;
    const HB = DA.harness(ST, T1, { quiet: true }), before = ST.pack(); W.use(HB.A); W.cache.clear(); Z.clear();
    Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    const G = T1.live.map(P).filter((p) => ST.age(p, T1.day) >= 13); let n = 0, same = 0;
    G.forEach((p) => p.pa.forEach((id) => { const q = id >= 0 ? T1.P[id] : null; if (!q) return; n++; const a = Z.voice(p), b = Z.voice(q); if (a.say[0] === b.say[0] || (a.call && a.call === b.call)) same++; }));
    if (n < 50 || same < n * 0.3) bad('families do not sound alike', same + ' of ' + n + ' pairs');
    { let far = 0; G.forEach((p) => { const q = G.find((o) => o.b - p.b > 14610); if (!q) return; far++; if (Z.voice(p).slang === Z.voice(q).slang) bad('two people forty years apart have the same word from sixteen', Z.voice(p).slang); }); if (!far) bad('nobody forty years apart'); }
    const strong = new RegExp('\\b(' + ST.D.STRONG.map((x) => x[0]).join('|') + ')\\b', 'i'), kid = T1.live.map(P).find((p) => ST.age(p, T1.day) < 12), LN = ['There wasn’t a soul on the road that night.', 'I found something out of town. It’s a drive.', 'Good for them. I mean that.', 'That creek never did us any favors.'];
    let sworn = 0, said = 0, called = 0; G.filter((p) => ST.age(p, T1.day) >= 18).forEach((p, i, L) => { const to = L[(i + 7) % L.length]; for (let k = 0; k < 12; k++) { const ln = LN[k % 4], o = { to: to, seed: k * 13 }; W.softOn = false; const a = Z.say(p, ln, o); if (a !== Z.say(p, ln, o)) bad('the same line said two ways', a); if (strong.test(a)) sworn++; if (a.indexOf(Z.voice(p).say[0].replace(/\.$/, '')) >= 0) said++; if (Z.voice(p).call && a.indexOf(', ' + Z.voice(p).call) >= 0) called++; const c = Z.say(p, ln, { to: kid, seed: k * 13 }); if (strong.test(c)) bad('somebody swears in front of a child', c); W.softOn = true; const s = Z.say(p, ln, o); if (strong.test(s)) bad('a strong word with Grown-up content off', s); W.softOn = false; } });
    if (!sworn || !said || !called) bad('nobody swears, has a saying or calls anybody anything', [sworn, said, called].join(' '));
    // Someone of the old ways minds their mouth in front of the pastor; a pastor never swears.
    { const ps = G.find((p) => p.job && p.job.role === 'pastor'), hot = G.find((p) => Z.voice(p).sw >= 2); if (ps && Z.voice(ps).sw) bad('the pastor swears'); if (ps && hot) { const t0 = hot.t[ST.D.TR.trad]; hot.t[ST.D.TR.trad] = 80; for (let k = 0; k < 60; k++) if (strong.test(Z.say(hot, LN[k % 4], { to: ps, seed: k }))) bad('someone of the old ways swears at the pastor'); hot.t[ST.D.TR.trad] = t0; } }
    // Every subject has its words, by itself and in a talk.
    const a = G.find((p) => p.sex === 'm' && ST.age(p, T1.day) > 30), b = G.find((p) => p.sex === 'f' && ST.age(p, T1.day) > 30), nw = HB.now(), din = T1.L.find((l) => l.k === 'diner') || T1.L.find((l) => ST.isPublic(l.i));
    Object.keys(ST.D.EVER).forEach((x) => { for (let d = 0; d < 8; d++) { const o = Z.talk(T1, [T1.day - d, 12, din.i, a.id, b.id, 'place', -1, 0, x], nw), m = Z.CHECK.talk(T1, o); if (m || o.lines.length < 2 || o.about !== ST.D.EVER[x].n) bad('no words for talk about ' + x, m || o.about); } });
    T1.E.forEach((e) => { if (ST.D.TALKSUB[e.k] && !(e.x && e.x.s)) { const t = Z.evAbout(T1, e.i); if (/what happened to|undefined|the town news|^’|^ /.test(t)) bad('no short name for ' + e.k, t); } });
    // A place's page: what is talked about there this week, each row its story.
    const esc1 = (t) => t.replace(/&/g, '&amp;');
    let rows = 0; T1.L.filter((l) => ST.isPublic(l.i) && !(l.biz && l.biz.closed)).forEach((l) => { const h = String(HB.draw('talked about at ' + l.k, () => WP(HB.A), () => { HB.V.arg = l.i; })), x = W.placeTalk(l, T1.day); if ((x.news.length || x.ever) && h.indexOf('Talked about here this week') < 0) bad('the page does not say what is talked about', l.k); x.news.forEach((o) => { rows++; if (o.is) { if (h.indexOf(esc1(o.t)) < 0) bad('the page does not say what is up for a vote', o.t); return; } const e = T1.ei[o.ev]; if (ST.hushed(e)) bad('a secret is the talk of the place', e.k); if (h.indexOf('data-arg="' + o.ev + '"') < 0) bad('a topic does not open its story', o.t); }); });
    // (a quiet week happens: then one of the eight before it must have had something)
    W.cache.clear();
    for (let w = 1; w < 9 && !rows; w++, W.cache.clear()) T1.L.filter((l) => ST.isPublic(l.i) && !(l.biz && l.biz.closed)).forEach((l) => { rows += W.placeTalk(l, T1.day - 7 * w).news.length; });
    if (!rows) bad('no place talks about anything that happened');
    { const p = G.find((q) => Z.voice(q).from >= 0 && ST.age(q, T1.day) >= 30), l = W.little(p).find((x) => x.l === 'Says'); if (!l || !/^“.*”, like (his|her) (mother|father)$/.test(l.t)) bad('Little things does not say who they got their saying from', l && l.t); }
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
    if (ST.pack() !== before) bad('the voices changed the town');
    console.log('S12-B: ' + same + ' of ' + n + ' parents and children share a saying or a word for people; ' + rows + ' topics on the places’ pages.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); W.softOn = soft0; ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
}
// S12-C (D33, D36): a private talk half heard, and the wrong story; talk that changes minds. In a copy of seed 7: a wrong
// story's page says it isn't true, what was really said is one tap away and stays readable after the ring has let the talk
// go; every question has its words for and against, both ways and undecided; the hall, a vote and a person's Details say
// whose mind changed; a wrong story gone public never opens the talk; Roger never says a word of it; nothing rolls.
{
  const bad = (w, t) => { fails++; console.log('FAIL S12-C: ' + w + (t ? ': ' + String(t).slice(0, 220) : '')); }, W = ST.W, Z = ST.Z, T0 = ST.T, C0 = ST.C;
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 40; i++) ST.stepDay();
    { const c = T1.council; T1.flags.stoplight = 0; if (c.block) c.block.stoplight = 0; if (!ST.raise('stoplight', T1.foundEv) && !c.issues.some((i) => i.k === 'stoplight')) bad('the stoplight cannot be raised'); c.issues = c.issues.filter((i) => i.k === 'stoplight'); }
    const G = T1.live.map(P).filter((p) => ST.age(p, T1.day) >= 25 && !p.aw && !p.jail && T1.council.seats.indexOf(p.id) < 0), a = G[0], b = G.find((p) => p.hh !== a.hh), l = G.find((p) => p !== a && p !== b && p.hh !== a.hh && p.hh !== b.hh), din = ['diner', 'salon', 'bar'].map((k) => T1.L.find((x) => x.k === k && x.biz && !x.biz.closed)).find((x) => x) || T1.L.find((x) => ST.isPublic(x.i)); // (a town may have lost its diner)
    const real = ST.ev('theft', [a.id], { m: 2, p: din.i, c: [T1.foundEv], x: { s: 1 } }), sec = ST.rumor('theft', [a.id], real, [a.id, b.id]), tk = [T1.day, 8, din.i, a.id, b.id, 'secret', sec.i, 17, 0];
    const e = ST.ev('misheard', [l.id, a.id, b.id], { m: 2, h: 8, p: din.i, c: [real], x: { s: 1, k: 'debt', ab: a.id, tk: tk } }), r = ST.rumor('debt', [], e, [l.id]); r.v[0] = { w: [a.id], tw: 2, by: l.id }; T1.ei[e].x.r = r.i;
    T1.mc.push(['stoplight', b.id, -1, a.id, T1.day - 2, din.i, 0]); b.vw = { stoplight: 0 }; const cm = ST.ev('changedmind', [b.id, a.id], { m: 1, p: din.i, h: 8, c: [T1.foundEv], x: { k: 'stoplight', a: -1, b: 0 } });
    const vt = ST.ev('vote', T1.council.seats.slice(), { m: 3, p: -1, h: 19, c: [T1.foundEv], x: { k: 'stoplight', ay: T1.council.seats.slice(0, 3), nay: T1.council.seats.slice(3), pass: 1, n: 1 } });
    T1.min = 22 * 60; const HB = DA.harness(ST, T1, { quiet: true }), nw = HB.now(); W.use(HB.A); W.cache.clear(); Z.clear(); ST.X.out(e); if (!T1.ei[e].x.s) bad('what was really said came out');
    const before = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    const pg = String(HB.draw('wrong story', () => HB.UI.rumor(HB.A), () => { HB.V.arg = r.i; })), t = txt(pg);
    if (!/It isn’t true/.test(t) || /The true story|What really happened/.test(t) || t.indexOf('What was really said') < 0 || pg.indexOf('data-act="talkrec"') < 0) bad('a wrong story’s page', t);
    const ep = String(HB.draw('misheard', () => HB.UI.event(HB.A), () => { HB.V.arg = e; })); if (txt(ep).indexOf('The wrong story it started') < 0 || ep.indexOf('data-act="talkrec"') < 0) bad('the event page of a half-heard talk', txt(ep));
    const tp = txt(HB.draw('the talk itself', () => HB.UI.talk(HB.A), () => { HB.V.talk = { a: a.id, b: b.id, pl: din.i, n: 0, skip: 0, rec: Z.tkKey(tk) }; })); if (/forgotten/.test(tp) || tp.indexOf('What changed') < 0) bad('what was really said cannot be read', tp); if (/Nobody else heard/.test(tp) || tp.indexOf(ST.full(l) + ' caught half of it') < 0) bad('the talk does not say who caught half of it', tp);
    { const s = W.secretList(nw).find((x) => x.key === 'r' + r.i); if (!s || s.cat !== 'wrong' || !/It isn’t true/.test(s.text)) bad('Only you know does not list the wrong story', s && s.text); }
    for (let n = 0; n < 40; n++) { W.cache.clear(); const g = W.rogerLine(HB.A, n); if (g && /heard half|behind on everything|has been stealing/.test(g.text)) bad('Roger tells what was overheard', g.text); }
    const all = [['details', () => HB.UI.person(HB.A), () => { HB.V.arg = b.id; HB.V.tab = 'mind'; }, /until \S+ talked to/], ['the hall', () => WP(HB.A), () => { HB.V.arg = T1.L.find((x) => x.k === 'hall').i; }, /Changed minds/], ['a vote', () => HB.UI.event(HB.A), () => { HB.V.arg = vt; }, /Changed minds/], ['a mind changed', () => HB.UI.event(HB.A), () => { HB.V.arg = cm; }, /isn’t so sure about a stoplight at Main and Church since talking to/]];
    all.forEach((x) => { const h = txt(HB.draw(x[0], x[1], x[2])); if (!x[3].test(h)) bad(x[0] + ' does not say whose mind changed', h.slice(-600)); });
    { const h = W.placeTalk(din, T1.day).news[0]; if (/^(diner|salon|bar)$/.test(din.k) && ST.voteSoon(T1, T1.day) && (!h || !h.is || h.t.indexOf('stoplight') < 0)) bad('the diner is not talking about the vote', h && h.t); }
    // Every question, every pair of views, and a mind changed each way.
    let said = 0; Object.keys(ST.D.ISSUES).forEach((k) => { for (let va = -2; va <= 2; va++) for (let vb = -2; vb <= 2; vb++) [[-1, 0], [a.id, va + (vb > va ? 1 : -1)], [b.id, vb + (va > vb ? 1 : -1)]].forEach((m) => { if (Math.abs(m[1]) > 2) return; const o = Z.talk(T1, [T1.day - (said % 9), 12, din.i, a.id, b.id, 'issue', -1, 0, [k, va, vb, m[0], m[1]]], nw), c = Z.CHECK.talk(T1, o); said++; if (c || o.lines.length < 2 || (m[0] >= 0) !== /Now (he|she)’s/.test(o.after.map((y) => y.t).join(' '))) bad('the words about ' + k + ' (' + [va, vb, m].join() + ')', c || o.lines.concat(o.after).map((y) => y.t).join(' / ')); }); const x = { k: k, a: -1, b: 0 }; if (/undefined/.test(ST.issueW(x))) bad('no words for ' + k); });
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
    if (ST.pack() !== before) bad('reading it changed the town');
    console.log('S12-C: ' + said + ' talks about what is before the council have their words; a wrong story, its talk and a changed mind draw.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.keys(dice).forEach((k) => { ST[k] = dice[k]; }); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
}
// S14-A (D60, D67): a shop's books, its hours, the note on the door and the dark shops on the Map; the new kinds read
// whole on their pages, and who has a hand in the drawer is nowhere to be read before they are caught.
{
  const bad = (w, t) => { fails++; console.log('FAIL S14-A: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 70; i++) ST.stepDay(); const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day; W.use(HB.A); W.cache.clear();
    const shops = T1.L.filter((l) => ST.hasHours(l) && l.own >= 0 && l.biz.staff.length), l = shops.find((x) => x.k === 'diner') || shops[0], o = P(l.own), a = P(l.biz.staff[0]), dead = T1.P.find((p) => p.d), mk = (k, w, x, c, h) => T1.ei[X.hold(ST.ev(k, w, { m: k === 'caughtdrawer' ? 3 : 1, p: l.i, h: h || 14, c: c, x: x || null }))];
    const ds = mk('drawershort', [o.id], { n: 40, by: a.id }, [T1.foundEv]), made = [mk('tooknothing', [o.id], null, [T1.foundEv]), ds, mk('accused', [a.id, o.id], null, [ds.i]), mk('caughtdrawer', [a.id, o.id], { n: 4, ct: 1 }, [ds.i, T1.foundEv]), mk('caughtdrawer', [a.id, o.id], { n: 3, ct: 0 }, [ds.i, T1.foundEv]), mk('closedfor', [dead.id, o.id], { a: 10, z: 13 }, [T1.foundEv], 10)];
    const shut = made[5]; ST.kset(l.biz, 'shut').shut = [day, shut.i, 10, 13]; ST.K(T1).wd = null; ST.K(T1).at = null; T1.min = 11 * 60; Z.clear();
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => {
      const t = ST.text(e), pg = txt(HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { HB.V.arg = e.i; })); if (t === e.k || !ST.CATMAP[e.k] || /undefined|NaN|null| ,|\.\.|  /.test(t)) bad(e.k + ' reads', t);
      e.w.forEach((i) => ST.diary(P(i), day, HB.now())); if (!(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) || {}).text) bad('Roger has nothing for ' + e.k);
      if (e.k === 'drawershort' && (t.indexOf(a.fn) >= 0 || (pg.indexOf(ST.full(a)) >= 0 && !ST.drawerKnown(e) && pg.indexOf(ST.full(a)) < pg.indexOf('Only you know')))) bad('the short drawer says whose hand it was', pg); if ((e.k === 'tooknothing' || e.k === 'drawershort' || e.k === 'accused') === !!ST.printable(e)) bad(e.k + ' in the paper'); });
    if (!/^CLOSED 10–1 FOR [A-Z]/.test(ST.closedNote(shut))) bad('the note', ST.closedNote(shut));
    const page = (x) => txt(HB.draw('place ' + x.k, () => WP(HB.A), () => { HB.V.arg = x.i; HB.V.tab = null; })), lp = page(l);
    if (lp.indexOf('Note on the door') < 0 || lp.indexOf('CLOSED 10–1') < 0) bad('no note on the shop’s page', lp); if (!/Hours (Shut now|Closed today)/.test(lp)) bad('the shop reads open behind its note', lp);
    let bk = 0; shops.forEach((x) => { const t = page(x), m = Z.booksMonth(x, 0); if (!/Hours (Open now|Shut now|Closed today)/.test(t)) bad(ST.plName(x) + ' has no hours', t); if (m && m.full) { bk++; if (!/The books/.test(t) || !/Goods /.test(t) || !/took home/.test(t) || (W.booksTrend(x, ST.year(day)).length > 1) !== /Over the years/.test(t)) bad(ST.plName(x) + ' has no books', t); } const ck = Z.CHECK.booksWhy(T1, Z.books(T1, x)); if (ck) bad('the reasons', ck); }); if (bk < 5) bad('only ' + bk + ' shops with a full month');
    T1.min = 3 * 60; Z.clear(); W.cache.clear(); const m3 = txt(HB.draw('map', () => HB.UI.map(HB.A), () => { HB.V.arg = null; })); if (m3.indexOf('A dark shop is shut at this hour') < 0) bad('no shop is dark at three in the morning', m3.slice(-200));
    T1.min = 11 * 60; if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; console.log('S14-A: ' + shops.length + ' shops with hours, ' + bk + ' with a full month of books, ' + made.length + ' events, ' + HB.drawn + ' screens.');
  } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.cache.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S14-B (D62, D68, D64): the shelves, where it comes from, the menu and the special; bare shelves on Today; the new kinds.
{
  const bad = (w, t) => { fails++; console.log('FAIL S14-B: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 70; i++) ST.stepDay(); const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day; W.use(HB.A); W.cache.clear();
    const on = T1.L.filter((l) => l.biz && !l.biz.closed), by = (k) => on.find((l) => l.k === k), any = by('hardware') || by('grocery'), eats = on.filter((l) => D.MENU[l.k]), cook = P(T1.live.find((i) => ST.age(P(i), day) > 40)), dead = T1.P.find((p) => p.d);
    const mk = (k, w, x, p, c) => T1.ei[X.hold(ST.ev(k, w, { m: 1, p: p, h: 11, c: c, x: x }))], made = [];
    Object.keys(D.GOODS).forEach((k) => { const l = by(k); if (l) D.GOODS[k].forEach((g, i) => made.push(mk('soldout', i % 2 && l.own >= 0 ? [l.own] : [], { g: g[0], n: i % 3 }, l.i, [T1.foundEv]))); });
    Object.keys(D.SUPPLY).forEach((k) => { const l = by(k); if (l) D.SUPPLY[k].forEach((r) => { if (r[2]) made.push(mk('lostsupplier', l.own >= 0 ? [l.own] : [], { g: r[0], sn: 'the Brandt farm', k: k }, l.i, [T1.foundEv])); }); });
    eats.forEach((l) => D.MENU[l.k].forEach((d, i) => { if (d[4]) made.push(mk('notthesame', [cook.id, T1.live[3]], { d: i, n: 1 + i % 2, k: l.k }, l.i, [T1.foundEv])); }));
    if (any) ST.kset(any.biz, 'st').st = [day].concat(D.GOODS[any.k].map((g, i) => i < 2 ? 0 : 3));
    if (eats[0]) { ST.kset(eats[0].biz, 'sig').sig = [D.MENU[eats[0].k].findIndex((d) => d[4]), cook.id, day - 900]; ST.kset(eats[0].biz, 'box').box = null; }
    if (eats[1]) { ST.kset(eats[1].biz, 'sig').sig = null; ST.kset(eats[1].biz, 'box').box = [day - 20, made[made.length - 1].i, D.MENU[eats[1].k].findIndex((d) => d[4])]; }
    T1.min = 11 * 60; Z.clear(); W.cache.clear();
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => {
      const t = ST.text(e), hd = W.headline(e); if (t === e.k || !ST.CATMAP[e.k] || /undefined|NaN|null| ,|\.\.|  /.test(t + hd)) bad(e.k + ' reads', t + ' / ' + hd);
      HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { HB.V.arg = e.i; }); e.w.forEach((i) => { if (/undefined|NaN/.test(JSON.stringify(ST.diary(P(i), day, HB.now())))) bad('the diary on ' + e.k); }); if (!(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) || {}).text) bad('Roger has nothing for ' + e.k);
      if ((e.k === 'notthesame') === !!ST.printable(e)) bad(e.k + ' in the paper'); });
    const page = (x) => txt(HB.draw('place ' + x.k, () => WP(HB.A), () => { HB.V.arg = x.i; HB.V.tab = null; })); let sh = 0, fr = 0, sp = 0;
    on.forEach((l) => { const t = page(l); if (/undefined|NaN/.test(t)) bad(ST.plName(l) + ' reads undefined', t); if (D.GOODS[l.k]) { sh++; if (!/Shelves /.test(t) || !/The truck comes|Baked fresh/.test(t)) bad(ST.plName(l) + ' has no shelves', t); } if (D.SUPPLY[l.k] && D.SUPPLY[l.k].length > 1) { fr++; if (!/Comes from /.test(t) || !/ with [A-Z]/.test(t)) bad(ST.plName(l) + ' does not say where it comes from', t); } if (D.MENU[l.k]) { if (!/The menu /.test(t) || !/\$?\d/.test(t)) bad(ST.plName(l) + ' has no menu', t); if (/Today’s special/.test(t)) sp++; } });
    T1.min = 17 * 60 + 45; // (what sells out in the afternoon is still there at eleven)
    if (any && !/2 things sold out|Two things sold out/i.test(page(any))) bad('the bare shelves do not show', page(any)); T1.min = 11 * 60; if (eats[0] && page(eats[0]).indexOf(cook.fn + '’s') < 0) bad('whose dish it is'); if (eats[1] && !/from a box/.test(page(eats[1]))) bad('the dish from a box');
    const out = W.outOf(HB.now()), td = txt(HB.draw('town', () => HB.UI.town(HB.A), () => { HB.V.arg = null; })); if (any && (!out.length || td.replace(/&amp;/g, '&').indexOf(out[0].t) < 0)) bad('Today does not say who is out of what', JSON.stringify(out));
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S14-B: ' + sh + ' shops with shelves, ' + fr + ' say where it comes from, ' + sp + ' with a special today, ' + made.length + ' events.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S14-C (D61, D63): a shop you can follow, its till tape, the usual and who knows it, and the order said out loud.
{
  const bad = (w, t) => { fails++; console.log('FAIL S14-C: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 40; i++) ST.stepDay(); const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day, V = HB.V; W.use(HB.A); W.cache.clear(); Z.clear();
    const L = Z.shops(T1), din = L.find((l) => l.k === 'diner') || L.find((l) => ST.SERVES[l.k]), here = T1.live.map(P).filter((p) => ST.here(p) && ST.age(p, day) > 30 && !p.job && HH(p).sav > 0 && !ST.lt(p, 'eggs').match(/whites/)), a = here[0], b = here[1], mkRt = (p, h) => { p.rt = [[din.i, 127, h, day - 4200, T1.foundEv, 'reg']]; }; mkRt(a, 6); mkRt(b, 7); ST.K(T1).slot = null; ST.K(T1).rth = null; ST.K(T1).ros = null;
    // (the one who has waited on them for years: whoever's shift has six in the morning in it)
    const sv = din.biz.staff.map(P).find((q) => { const j = [q.job.role, q.job.since]; q.job.role = 'server'; q.job.since = day - 9000; ST.K(T1).ros = null; if (ST.knowsOrder(a, din) === q) return true; q.job.role = j[0]; q.job.since = j[1]; ST.K(T1).ros = null; return false; }) || P(din.biz.staff[0]);
    // The usual: the same twice; a bad heart changes it; a month in the red leaves the coffee.
    const u0 = ST.usual(a, din, 6); if (JSON.stringify(u0) !== JSON.stringify(ST.usual(a, din, 6)) || u0.why || !(u0.px > 0)) bad('the usual', JSON.stringify(u0));
    { const sav = HH(a).sav; HH(a).sav = -10; const t = ST.usual(a, din, 6); if (t.why !== 'tight' || !/coffee$|coffee with/.test(t.w) || t.px >= u0.px && u0.px > 1) bad('the coffee and nothing else', JSON.stringify(t)); if (ST.usual(a, din, 6, true).px !== u0.px) bad('the order as if money were no trouble'); HH(a).sav = sav; }
    { let n = 0; T1.live.map(P).forEach((p) => L.forEach((l) => { const u = ST.usual(p, l); if (!u) return; n++; if (/undefined|null|NaN|decaf now/.test(u.w) || !(u.px > 0) || W.adult(u.w) !== u.w) bad('a usual reads', u.w); if (/egg whites/.test(u.w) && !(p.hc || []).some((x) => x[0] === 'heart')) bad(ST.full(p) + ' has egg whites with a good heart'); if (/(^|[^t] )beer|whiskey/.test(u.w) && ST.age(p, day) < 21) bad(ST.full(p) + ' drinks at ' + ST.age(p, day)); })); if (n < 500) bad('only ' + n + ' usuals'); }
    const mk = (n) => T1.ei[X.hold(ST.ev('saidorder', [a.id, b.id, here[2].id].slice(0, n), { m: 1, p: din.i, h: 6, c: [T1.foundEv], x: { n: n === 3 ? 5 : n, sv: sv.id, k: din.k } }))], made = [mk(1), mk(2), mk(3)];
    T1.fp = [din.i, T1.millId]; T1.min = 13 * 60; const big = T1.ei[X.hold(ST.ev('burglary', [din.own >= 0 ? din.own : a.id], { m: 3, p: din.i, h: 3, c: [T1.foundEv], x: {} }))]; Z.clear(); W.cache.clear();
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    const want = [/ had to say (his|her) order out loud at .* for the first time in years\.$/, / and .* had to say their orders out loud/, / and four other regulars had to say their orders/];
    made.forEach((e, i) => { const t = ST.text(e), hd = W.headline(e); if (!want[i].test(t) || /undefined|NaN|null/.test(t + hd)) bad('saidorder reads', t + ' / ' + hd); HB.draw('event saidorder', () => HB.UI.event(HB.A), () => { V.arg = e.i; }); e.w.forEach((id) => { if (/undefined|NaN/.test(JSON.stringify(ST.diary(P(id), day, HB.now())))) bad('the diary'); }); if (ST.printable(e)) bad('an order in the paper'); if (W.hushed(e) || !ST.visible(e, HB.now())) bad('an order treated as a secret'); if (!(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i }, 0) || {}).text) bad('Roger has nothing for it'); });
    // The tape: every shop, seven days, each adding up; and on the page.
    let n = 0, reg = 0, er = 0; L.forEach((l) => { for (let d = day - 6; d <= day; d++) { Z.clear(); const o = Z.till(l, d), m = Z.CHECK.till(T1, o); n++; if (m) bad('the tape', m); o.lines.forEach((x) => { if (x.k === 'reg') reg++; if (x.k === 'er') er++; }); } }); if (n < 60 || reg < 10 || er < 3) bad('the tapes hold ' + reg + ' regulars and ' + er + ' errands over ' + n + ' days');
    const tab = (l, t, day0) => txt(HB.draw('shop ' + l.k + ' ' + t, () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = t; V.sday = day0 != null ? [l.i, day0] : null; }));
    L.forEach((l) => { const t = tab(l, 'day', 1); if (!/The till /.test(t) || !/(Behind the counter|Nothing on the tape)/.test(t)) bad(ST.plName(l) + ' has no tape', t); ['books', 'shelves', 'regs', 'staff', 'story'].forEach((x) => { const h = tab(l, x); if (/undefined|NaN/.test(h)) bad(ST.plName(l) + ' ' + x + ' reads', h); if (x === 'staff' && !/The week’s shifts Today /.test(h)) bad(ST.plName(l) + ' has no shifts', h); }); });
    const rg = tab(din, 'regs'); if (rg.indexOf(u0.w.replace(/^./, (c) => c.toUpperCase())) < 0 || !/ and starts it when (he|she|they) comes? through the door/.test(rg)) bad('the regulars do not have their usual, or nobody knows it', rg);
    const us = W.usual(a)[0]; if ((us.what.indexOf(' at ' + ST.plName(din)) < 0 || !/^6:/.test(us.at))) bad('Usually does not say what', us.what);
    // Following: Today, People, News, Catch up (a card, its events not told twice, the list), alerts.
    const td = txt(HB.draw('town', () => HB.UI.town(HB.A), () => { V.arg = null; V.tab = null; })); if (!/Your shops/.test(td)) bad('Today does not show your shops', td.slice(0, 200)); if (!/Your shops/.test(txt(HB.draw('people', () => HB.UI.people(HB.A), () => { V.pf = 'follow'; })))) bad('People does not'); if (txt(HB.draw('news', () => HB.UI.paper(HB.A), () => { V.pr = 'week'; V.nseg = 'yours'; })).indexOf('orders out loud') < 0) bad('News, Your people does not tell what happened at your shop');
    ['week', 'month', 'year'].forEach((r) => { V.range = r; V.ccard = 0; W.cache.clear(); const c = HB.UI.catchItems(HB.A), sc = c.all.filter((x) => x.kind === 'shop'), seen = {}; if (sc.length !== 2 || sc[0].head.indexOf(r === 'week' ? ' this week: ' : ' this month: ') < 0) bad('the cards of the shops', JSON.stringify(sc.map((x) => x.head))); c.all.forEach((x) => x.evs.forEach((e) => { if (seen[e.i]) bad('told twice'); seen[e.i] = 1; })); if (r === 'week' && !c.all.some((x) => x.kind === 'one' && x.e === big && x.sh)) bad('the break-in has no card of its own'); if (!sc[0].evs.some((e) => e === made[0])) bad('the order is not on the shop’s card'); c.items.forEach((x, i) => { if (x.kind !== 'shop') return; const h = txt(HB.draw('catch shop', () => HB.UI.catch(HB.A), () => { V.ccard = i; HB.S.clist = false; })); if (h.indexOf('Your shops') < 0 || h.indexOf('Open the shop') < 0) bad('the shop’s card', h); if (!W.catchSay(x, i).text) bad('Roger has nothing for a shop'); }); if (!/Your shops/.test(txt(HB.draw('catch list', () => HB.UI.catch(HB.A), () => { HB.S.clist = true; })))) bad('the list has no shops'); HB.S.clist = false; });
    const al = ST.TIME.alertFor(big, T1, [], null); if (!al || !al.sh) bad('no alert for a break-in at a followed shop'); if (ST.TIME.alertFor(made[0], T1, [], null)) bad('an alert for an order'); T1.fp = []; if ((ST.TIME.alertFor(big, T1, [], null) || {}).sh || W.shopEv(big)) bad('an alert for a shop nobody follows'); T1.fp = [din.i, T1.millId];
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
    // Following shops never changes the town: 60 days with every shop followed and with none.
    Object.assign(ST, dice); const run = (fp) => { const C = ST.unpack(pk); C.fp = fp; for (let d = 0; d < 60; d++) ST.stepDay(); return ST.fpTown(C); }; if (run([]) !== run(L.slice(0, 10).map((l) => l.i))) bad('following shops changed the town');
    console.log('S14-C: ' + n + ' days of tape, ' + reg + ' regulars and ' + er + ' errands on them, ' + HB.drawn + ' screens.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S15-A (D81, D95): the house and its parts, the cold snap, a repair on the money card, the siren, a trip for a part.
{
  const bad = (w, t) => { fails++; console.log('FAIL S15-A: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]); for (let i = 0; i < 20; i++) ST.stepDay(); const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day, V = HB.V; W.use(HB.A); W.cache.clear(); Z.clear();
    const homes = T1.L.filter((l) => l.k === 'home' && l.hh.length), ad = (l) => ST.adults(T1.H[l.hh[0]])[0], mk = (k, w, x, p, c, m) => T1.ei[X.hold(ST.ev(k, w, { m: m || 1, p: p, h: 19, c: c, x: x }))], made = [], F = [T1.foundEv];
    const cs = mk('coldsnap', [], { t: 4, n: 3, p: 1 }, -1, []), cs2 = mk('coldsnap', [], { t: -7 }, -1, []); cs2.d = day - 30; made.push(cs, cs2);
    homes.slice(0, 21).forEach((l, i) => { const p = ad(l), pt = i % 7, a = mk('partfail', [p.id], i < 7 ? { pt: pt, y: l.pt[pt], sn: pt === 1 || pt === 3 ? 2 : undefined } : i < 14 ? { pt: pt, y: l.yb, o: 1 } : { pt: pt, y: l.pt[pt], mt: 1 }, l.i, pt === 1 ? [cs.i] : F); made.push(a); made.push(mk('leftbroken', i >= 14 && i % 2 ? [p.id, ad(homes[30]).id] : [p.id], i < 7 ? { pt: pt } : i < 14 ? { pt: pt, sl: 1 } : { pt: pt, ld: 1 }, l.i, [a.i])); if (i < 4) ST.kset(l, 'br').br = [[pt, day - 3, a.i, 1]]; });
    made.push(mk('vfdjoin', [ad(homes[5]).id], { f: 1 }, homes[5].i, F), mk('loan', [ad(homes[30]).id, ad(homes[6]).id], { amt: 2400, bank: 1, pt: 0 }, homes[6].i, F, 2));
    const f1 = mk('fire', [ad(homes[7]).id], { cause: 'old wiring', wy: 52, name: '', saved: 1, t: [14, 9, 14, 65], dm: 1500 }, homes[7].i, F, 3), f2 = mk('fire', [ad(homes[1]).id], { cause: 'a space heater', name: '', t: [58, 0, 13, 133], dm: 9200 }, homes[1].i, [made[4].i], 3); f1.h = 2; made.push(f1, f2);
    const hh = homes.slice(8).map((l) => T1.H[l.hh[0]]).find((h) => { const m = X.hhMoney(h, day); return m.inc - m.out > 800 && m.spend > 300; }); ST.kset(hh, 'fix').fix = 900; const pe = mk('partfail', [ad(homes[9]).id], { pt: 3, y: 1960 }, homes[9].i, F); pe.d = day - 3; T1.E.sort((a, b) => a.d - b.d || a.i - b.i);
    T1.wx = Object.assign({}, T1.wx, { lo: 3 }); T1.min = 13 * 60; Z.clear(); W.cache.clear();
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => {
      const t = ST.text(e), hd = W.headline(e); if (t === e.k || !ST.CATMAP[e.k] || /undefined|NaN|null| ,|\.\.|  |\{/.test(t + hd) || W.adult(t) !== t) bad(e.k + ' reads', t + ' / ' + hd); if (process.env.S15) console.log(t + ' / ' + hd);
      const pg = txt(HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { V.arg = e.i; })); e.w.forEach((i) => { if (/undefined|NaN/.test(JSON.stringify(ST.diary(P(i), day, HB.now())))) bad('the diary on ' + e.k); });
      if (!(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) || {}).text) bad('Roger has nothing for ' + e.k); if (e.k !== 'loan' && (e.k === 'partfail' || e.k === 'leftbroken') === !!ST.printable(e)) bad(e.k + ' in the paper');
      if (e === f1 && !/The siren went at 2:14 am\. Nine of fourteen made it\. Out at 3:05 am\./.test(pg)) bad('the siren', pg); if (e === f2 && !/None of thirteen made it\. Out at 9:13 pm/.test(pg)) bad('nobody came', pg); });
    if (!/wiring 52 years old/.test(ST.text(f1)) || !/space heater\. The furnace had been out since /.test(ST.text(f2))) bad('why it burned', ST.text(f1) + ST.text(f2));
    const page = (l) => txt(HB.draw('place ' + l.k, () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })); let n = 0;
    homes.concat(T1.L.filter((l) => l.k === 'home' && !l.hh.length)).forEach((l) => { const t = page(l), h = ST.house(l); n++; if (/undefined|NaN/.test(t) || t.indexOf('Built in ' + h.yb) < 0 || !D.PARTS.every((p) => t.indexOf(p[0].replace(/^./, (c) => c.toUpperCase())) >= 0)) bad('the house at ' + l.st, t); if (JSON.stringify(h) !== JSON.stringify(ST.house(l)) || h.beds < 2 || h.beds > 6) bad('its bedrooms', h.beds); });
    if (!/Leaking/.test(page(homes[0]))) bad('a leaking roof does not show', page(homes[0])); if (!/Making up for a repair/.test(txt(HB.draw('hh', () => HB.UI.hh(HB.A), () => { V.arg = hh.i; })))) bad('the repair is not on the money card');
    if (!/Cold snap: three furnaces and one pipe gone so far/.test(txt(HB.draw('town', () => HB.UI.town(HB.A), () => { V.arg = null; })))) bad('Today does not say the cold snap');
    let er = 0; for (let d = day - 6; d <= day; d++) { const o = Z.errands(T1, d); for (const id in o.by) o.by[id].forEach((x) => { if (x[2] === 'part') { er++; if (!/^at the hardware store about the (roof|furnace|wiring|plumbing|paint|porch|windows)$/.test(Z.erAct(x))) bad('the errand reads', Z.erAct(x)); } }); }
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S15-A: ' + n + ' houses and their parts, ' + made.length + ' events, ' + er + ' trips for a part.');
    // An empty house is as worn looked at every year as looked at once.
    Object.assign(ST, dice); { const l = homes[2], a = ST.emptyHouse(l, day), b = ST.emptyHouse(l, day); for (let y = 1; y <= 9; y++) X.catchUp(a, day + y * 365, ST.emptyYear, 365, null); X.catchUp(b, day + 9 * 365, ST.emptyYear, 365, null); if (JSON.stringify([a.br, a.cd]) !== JSON.stringify([b.br, b.cd])) bad('an empty house depends on who looks', JSON.stringify([a, b])); }
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S15-B (D82, D96): who fixed it on the house card, the list at the trades shop, the hail card, Today's line, every wording.
{
  const bad = (w, t) => { fails++; console.log('FAIL S15-B: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]), F = [T1.foundEv]; const HB = DA.harness(ST, T1, { quiet: true }), day = T1.day, V = HB.V;
    let s = ST.tradesShop(T1); if (!s) { s = T1.L.find((l) => l.z === 'main' && l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'diner' && l.k !== 'grocery'); const p = T1.live.map((i) => T1.P[i]).find((q) => ST.here(q) && !q.job && ST.age(q) > 25 && ST.age(q) < 60); ST.closeBiz(s, F); ST.openBiz(s, 'trades', p, 12000); }
    W.use(HB.A); W.cache.clear(); Z.clear();
    const homes = T1.L.filter((l) => l.k === 'home' && l.hh.length), ad = (l) => ST.adults(T1.H[l.hh[0]])[0], mk = (k, w, x, p, c, m) => T1.ei[X.hold(ST.ev(k, w, { m: m || 1, p: p, h: 17, c: c, x: x }))], made = [], f = ad(homes[40]);
    for (let pt = 0; pt < 7; pt++) {
      const l = homes[pt], p = ad(l), a = mk('partfail', [p.id], { pt: pt, y: l.pt[pt] }, l.i, F);
      ['own', 'kin', 'shop', 'mil', 'crew'].forEach((by) => { const g = mk('gotfixed', by === 'own' || by === 'mil' || by === 'crew' ? [p.id] : [p.id, f.id], { pt: pt, by: by, cw: a.i, st: by === 'crew' ? 'Texas' : undefined }, l.i, F); made.push(g); if (ST.causes(g)[0] !== a || ST.effects(a).indexOf(g) < 0) bad('what broke is not behind the repair'); });
      [0, -1, -2, -3].forEach((by) => made.push(mk('fixedagain', by ? [p.id] : [p.id, f.id], { pt: pt, y: l.pt[pt], by: by }, l.i, F)));
    }
    const h1 = mk('hailstorm', [], { n: 7, tr: 4, sts: ['Elm St', 'Maple Ave'], sz: 2, ins: 5, paid: 11200 }, -1, [], 3), h2 = mk('hailstorm', [], { n: 2, tr: 0, sts: ['Elm St'], w: 1 }, -1, [], 3); h2.d = day - 30; h1.h = 1;
    made.push(h1, h2, mk('partfail', [ad(homes[8]).id], { pt: 0, y: 1999, hl: 1 }, homes[8].i, [h1.i]), mk('partfail', [ad(homes[9]).id], { pt: 0, y: 1999, hl: 2 }, homes[9].i, [h2.i]), mk('scammed', [ad(homes[8]).id], { n: 1200, st: 'Georgia' }, homes[8].i, [h1.i], 2));
    ST.kset(homes[0], 'pf').pf = [[0, f.id, day - 40, 80], [1, -1, day - 900, 70], [2, -2, day - 60, 30]]; ST.kset(homes[8], 'br').br = [[0, day, 0, 0], [1, day - 9, 0, 0]];
    ST.kset(s.biz, 'wl').wl = [[homes[8].hh[0], 1, day - 9], [homes[9].hh[0], 0, day - 4]]; T1.E.sort((a, b) => a.d - b.d || a.i - b.i); T1.min = 20 * 60; Z.clear(); W.cache.clear();
    const pk = ST.pack(); Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    made.forEach((e) => {
      const t = ST.text(e), hd = W.headline(e); if (t === e.k || !ST.CATMAP[e.k] || /undefined|NaN|null| ,|\.\.|  |\{/.test(t + hd) || W.adult(t) !== t) bad(e.k + ' reads', t + ' / ' + hd); if (process.env.S15) console.log(t + ' / ' + hd);
      const pg = txt(HB.draw('event ' + e.k, () => HB.UI.event(HB.A), () => { V.arg = e.i; })); e.w.forEach((i) => { if (/undefined|NaN/.test(JSON.stringify(ST.diary(P(i), day, HB.now())))) bad('the diary on ' + e.k); });
      if (!(W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A) || {}).text) bad('Roger has nothing for ' + e.k); if ((e.k === 'gotfixed' || e.k === 'fixedagain') && ST.printable(e)) bad(e.k + ' in the paper');
      if (e === h1 && !/After the storm.*Roofs leaking 7 Trucks dented 4 Insurance .* on 5 houses.*insurance adjuster/.test(pg)) bad('the hail card', pg); });
    const page = (l) => txt(HB.draw('place ' + l.k, () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })), a = page(homes[0]), b = page(homes[8]), c = page(s);
    if (a.indexOf('By ' + ST.full(f)) < 0 || a.indexOf('By a man from Milford') < 0 || a.indexOf('A rough job by a crew from out of state') < 0) bad('who fixed it is not on the house', a); if (b.indexOf('On the list at ' + ST.plName(s).replace('&', '&amp;')) < 0) bad('the house does not say it waits', b);
    if (!/Waiting on them.*Two families are waiting.*(Somebody who calls today gets \S+ (on Tuesday|a week from Tuesday|in about)|Nobody there is up to a job)/.test(c)) bad('the list at the shop', c); if (process.env.S15) console.log(c.slice(0, 900));
    const td = txt(HB.draw('town', () => HB.UI.town(HB.A), () => { V.arg = null; })); if (!/Hail on Elm St and Maple Ave/.test(td)) bad('Today does not say the hail');
    if (!W.skipSay({ e: h1, days: 7 }, 7).text) bad('Roger on the hail after a week'); if (ST.storms(HB.now()).indexOf(h1) < 0) bad('hail is not among the storms');
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S15-B: ' + made.length + ' events, a shop with ' + s.biz.wl.length + ' waiting.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S15-C (D83, D84): inside every house, the kept room of a child who died, what the street sees, the Map's props, a mowing.
{
  const bad = (w, t) => { fails++; console.log('FAIL S15-C: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), day = T1.day, V = HB.V, F = [T1.foundEv]; W.use(HB.A); W.cache.clear(); Z.clear();
    const homes = T1.L.filter((l) => l.k === 'home' && l.hh.length), P1 = (i) => T1.P[i], age = (p) => (day - p.b) / 365.25;
    // A child of the house dies, and a parent grieves; another house loses a husband and lets the yard go; a third has it all.
    const kh = homes.find((l) => { const h = T1.H[l.hh[0]]; return l.wy && l.wy.length && l.wy[l.wy.length - 1][1] < day - 900 && h.m.length <= ST.house(l).beds + 1 && h.m.some((i) => age(P1(i)) > 9 && age(P1(i)) < 17 && !P1(i).kids.length && P1(i).pa.every((q) => h.m.indexOf(q) >= 0)); });
    const kid = kh ? T1.H[kh.hh[0]].m.map(P1).find((p) => age(p) > 9 && age(p) < 17 && p.pa.every((q) => T1.H[kh.hh[0]].m.indexOf(q) >= 0)) : null; if (!kid) bad('no house with a child to lose in seed 7');
    else { ST.die(kid, 'a fever', F, 9); Z.clear(); W.cache.clear(); }
    const e1 = T1.ei[X.hold(ST.ev('mowed', [homes[3].hh.length ? T1.H[homes[3].hh[0]].m[0] : 0, T1.H[homes[4].hh[0]].m[0]], { m: 1, p: homes[4].i, h: 10, c: F, x: { w: 5 } }))];
    const wl = homes.find((l) => T1.H[l.hh[0]].m.length === 1 && l !== kh), w = P1(T1.H[wl.hh[0]].m[0]), late = T1.P.find((p) => p.d && p.dEv > 0 && T1.ei[p.dEv]); w.b = day - 76 * 365; w.wid = late.id; w.sp = -1; w.gl = [[late.id, 180, day - 60, 'love']]; w.grief = 180; ST.kset(wl, 'br').br = [[0, day, 0, 1], [1, day - 5, 0, 1]];
    // A baby with a room of its own: a year may have none (S18-B), so the only child of a roomy house is one.
    { const bl = homes.find((l) => { const m = T1.H[l.hh[0]].m.map(P1); return l !== kh && l !== wl && l.hh.length === 1 && m.length === 3 && ST.house(l).beds >= 2 && m.filter((p) => age(p) < 12).length === 1 && m.some((p) => p.sp >= 0 && m.indexOf(P1(p.sp)) >= 0 && !p.sep); }); if (bl) T1.H[bl.hh[0]].m.map(P1).find((p) => age(p) < 12).b = day - 200; }
    T1.E.sort((a, b) => a.d - b.d || a.i - b.i); T1.min = 20 * 60; W.cache.clear(); Z.clear(); ST.K(T1);
    const pk = ST.pack(), y = ST.ymd(day).y; Object.keys(dice).forEach((k) => { ST[k] = () => { throw new Error('drawing rolled ST.' + k); }; });
    let rooms = 0; const seen = {}; const inn = (l) => txt(HB.draw('inside ' + l.i, () => HB.UI.inside(HB.A), () => { V.arg = l.i; }));
    homes.forEach((l) => { const o = Z.inside(T1, l, day), m = Z.CHECK.inside(T1, o), t = inn(l); if (m) bad('the check', m); if (/undefined|NaN|null| ,|\.\.|  \w/.test(t)) bad('inside reads', t); if (W.adult(t) !== t) bad('inside is not for the paper', t); if (inn(l) !== t) bad('inside reads differently the second time', t); rooms += o.rooms.length; o.rooms.forEach((r) => { seen[r.k] = 1; if (!r.it.length) bad('an empty ' + r.k); r.it.forEach((x) => { seen['.' + x.k] = 1; }); }); if (process.env.S15) console.log(t); });
    ['front', 'kitchen', 'couple', 'own', 'kids', 'nursery', 'spare', 'kept', '.chair', '.photos', '.marks', '.draw', '.heir', '.bucket', '.heater', '.oneside', '.seat'].forEach((k) => { if (!seen[k]) bad('no house has a ' + k); });
    if (kid) { const t = inn(kh); if (!new RegExp(kid.fn + '’s room.*Kept the way it was').test(t)) bad('the room of ' + ST.full(kid) + ' is not kept', t); }
    const page = (l) => txt(HB.draw('place', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })), pg = page(wl); if (!/From the street.*blue tarp/.test(pg) || pg.indexOf('Step inside') < 0) bad('the house page', pg);
    const g = ST.street(wl, ST.dnum(y, 6, 1)), c = ST.street(wl, ST.dnum(y, 0, 10)); if (!g.some((s) => s.k === 'grass') || !c.some((s) => s.k === 'smoke') || c.some((s) => s.k === 'grass')) bad('the street sees', JSON.stringify([g, c]));
    wl.mw = [day, homes[5] && T1.H[homes[5].hh[0]].m[0]]; if (ST.street(wl, ST.dnum(y, 6, 1)).some((s) => s.k === 'grass') || !W.mower(wl) || !/has been mowing it since/.test(page(wl))) bad('a mown yard'); wl.mw = undefined;
    const kinds = ['grass', 'lights', 'smoke', 'ramp', 'tarp', 'sale', 'paint', 'porch', 'hoop'], s0 = ST.street; kinds.forEach((k) => [0, 1].forEach((x) => { ST.street = () => [{ k: k, ev: -1, who: x ? w.id : -1, x: k === 'smoke' ? (x ? 'out' : undefined) : x }]; const t = W.street(wl, day)[0].t; if (!t || /undefined|\.\.|null/.test(t)) bad('the sign ' + k, t); if (process.env.S15) console.log(k, t); HB.UI.yardProps(wl, HB.now()); })); ST.street = s0;
    const map = HB.draw('map', () => HB.UI.map(HB.A), () => { V.arg = null; }); if (!/class="yard"/.test(map) || !/#3E7BD6/.test(map) || (ST.ymd(day).m >= 10 && !/class="smoke"/.test(map))) bad('the Map draws no yards');
    const t = ST.text(e1), hd = W.headline(e1); if (t === 'mowed' || /undefined|\{/.test(t + hd) || ST.printable(e1) || !(W.catchSay({ kind: 'one', e: e1, evs: [e1], key: 'm', head: '' }, HB.A) || {}).text) bad('the mowing reads', t + ' / ' + hd); HB.draw('event mowed', () => HB.UI.event(HB.A), () => { V.arg = e1.i; });
    ['grass', 'smoke', 'lights'].forEach((k) => { const q = ST.text({ i: 5, k: 'checked', w: [w.id, T1.H[homes[5].hh[0]].m[0]], m: 3, d: day, h: 9, p: wl.i, c: [], x: { by: 'nb', pl: -1, n: 2, k: 3, sg: k } }); if (!/knocked, and found/.test(q) || /undefined/.test(q)) bad('checked for ' + k, q); if (process.env.S15) console.log(q); });
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S15-C: ' + homes.length + ' houses, ' + rooms + ' rooms.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S16-A (D3): the Body card of every grown-up, never on a child's page; what kept somebody up, never a secret; an accident
// of somebody short of sleep says so; the face keeps up; Roger never talks about weight.
{
  const bad = (w, t) => { fails++; console.log('FAIL S16-A: ' + w + (t ? ': ' + String(t).slice(0, 260) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), day = T1.day, V = HB.V; W.use(HB.A); W.cache.clear(); Z.clear();
    const L = T1.live.map((i) => T1.P[i]), A1 = L.filter((p) => p.bd && !p.gl && !p.ill && !p.low), kids = L.filter((p) => ST.age(p, day) < 18);
    const page = (p) => { W.cache.clear(); Z.clear(); return txt(HB.draw('person ' + ST.full(p), () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; })); };
    // One of each: a new parent, up 14 lb since the layoff, one kept up by a secret, a very sore back.
    const a = A1[0], b = A1[1], c = A1[2], lay = X.hold(ST.ev('laidoff', [a.id], { m: 2, p: -1, c: [T1.foundEv] })), sec = X.hold(ST.ev('crash', [b.id], { m: 2, p: -1, c: [T1.foundEv], x: { s: 1 } }));
    a.bd = [48, 214, 40, 0, day - 200, 200, lay]; b.bd = [50, 190, 15, 60, day - 100, 200, sec]; b.hc = [['back', day - 3000, 1, -1]]; c.bd = [72, 170, 75, 0];
    const wr = X.hold(ST.ev('crash', [a.id], { m: 3, p: -1, h: 23, c: [T1.foundEv], x: { tired: 1, tw: 'baby' } }));
    const pk = ST.pack(); ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    const pa = page(a), pb = page(b), pc = page(c);
    if (!/Body Sleeping about five hours a night/.test(pa) || !/Up 14 lb since the layoff\./.test(pa) || !/What started it/.test(pa)) bad('the layoff', pa.slice(Math.max(0, pa.indexOf('Body')), pa.indexOf('Body') + 250));
    if (!/The back hurts every day\. Since /.test(pb) || !/Has to sit down and rest often/.test(pb)) bad('the sore back', pb.slice(Math.max(0, pb.indexOf('Body')), pb.indexOf('Body') + 250));
    if (W.body(b).weight.ev > 0 || /since the wreck/.test(pb)) bad('a sealed event is named on the Body card');
    if (/ lb /.test(pc) || !/Strong, and hard to tire out/.test(pc)) bad('nothing changed', pc.slice(pc.indexOf('Body'), pc.indexOf('Body') + 200));
    kids.forEach((p) => { if (W.body(p)) bad('a body on record for a child', ST.full(p)); }); kids.slice(0, 12).forEach((p) => { if (/Sleeping about| lb |bodycard/.test(page(p))) bad('a child’s page has a Body card', ST.full(p)); });
    let n = 0; A1.forEach((p) => { const o = W.body(p); if (!o) return bad('no body', ST.full(p)); n++; [o.sleep, o.weight, o.fit, o.pain].forEach((x) => { if (x && (/undefined|NaN|null|\{|  /.test(x.t + x.sub) || (x.ev > 0 && T1.ei[x.ev].x && T1.ei[x.ev].x.s))) bad('the body of ' + ST.full(p), JSON.stringify(x)); if (x && /secret|affair|\bfat\b|obese|overweight/i.test(x.t + x.sub)) bad('a word it must not say', x.t + x.sub); }); });
    ['baby', 'night', 'grief', 'strain', 'worry', 'drink', 'pain', undefined].forEach((k) => { const t = W.tiredNote({ w: [a.id], x: { tired: 1, tw: k } }); if (!/hadn’t had a full night’s sleep in weeks/.test(t) || /undefined|drink/.test(t)) bad('the note for ' + k, t); });
    const ev = txt(HB.draw('event tired', () => HB.UI.event(HB.A), () => { V.arg = wr; })); if (!/hadn’t had a full night’s sleep in weeks, with a baby in the house/.test(ev)) bad('the wreck’s page doesn’t say so');
    const w0 = c.bd[1], f1 = ST.Faces.svg ? ST.Faces.svg(c, day, 80) : null; if (f1) { c.bd[1] = 330; const f2 = ST.Faces.svg(c, day, 80); if (f1 === f2) bad('the face doesn’t change with the weight'); c.bd[1] = w0; }
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'words.js'), 'utf8').split('\n').filter((l) => /pose: '/.test(l) && /\blb\b|pounds|heavier|put on weight|lost weight/.test(l)); if (src.length) bad('Roger talks about weight', src[0]);
    if (ST.pack() !== pk) bad('drawing changed the town'); fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S16-A: ' + n + ' bodies.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 3).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S16-B (D4, D5): the Old injuries list, who gave it to whom, the doctor put off, Today in flu season, and a knee that says
// rain only the day before it rains (200 days of quotes and talks).
{
  const bad = (w, t) => { fails++; console.log('FAIL S16-B: ' + w + (t ? ': ' + String(t).slice(0, 300) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; W.use(HB.A); W.cache.clear(); Z.clear();
    const page = (p, tab) => { W.cache.clear(); Z.clear(); return txt(HB.draw(tab + ' ' + ST.full(p), () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = tab; })); };
    const A1 = T1.live.map((i) => T1.P[i]).filter((p) => p.bd && !p.ill && !p.low && !p.out && !p.jail), a = A1[0], b = A1[1], c = A1[2], d = A1[3], kid = T1.live.map((i) => T1.P[i]).find((p) => ST.age(p, day) > 6 && ST.age(p, day) < 11);
    const mk = (k, w, x, o) => X.hold(ST.ev(k, w, Object.assign({ m: 1, c: [T1.foundEv], x: x || {} }, o || {})));
    const ij = mk('injured', [a.id], { opp: 'Harlan', home: 1 }), wr = mk('crash', [a.id], { s: 1 }), old = ST.dnum(1979, 9, 12);
    a.inj = [['knee', old, ij, 4, day - 300], ['back', old + 900, wr, 2, day - 100]]; b.inj = [['hip', old, ij, 3, day - 50]]; a.hc = null; T1.ei[ij].d = old;
    const rp = mk('replaced', [a.id], { part: 'knee', side: 'left', yrs: 40, amt: 900 }, { c: [ij] });
    const fl = mk('flu', [], { k: 'flu', n: 12 }), cb = mk('caught', [b.id], { k: 'flu', at: '' }, { c: [fl] }), cc = mk('caught', [c.id, b.id], { k: 'flu', at: 'church', cw: cb }, { c: [fl] }), ck = mk('caught', [kid.id, b.id], { k: 'flu', at: 'home', cw: cb }, { c: [fl] }), pn = mk('caught', [d.id], { k: 'pneu' }, { c: [fl] });
    ST.kset(T1, 'cgs').cgs = [{ k: 'flu', ev: fl, d: day - 10, n: 12, s: 1 }]; T1.P.forEach((p) => { p.cg = null; p.sy = null; });
    b.cg = ['flu', day - 6, -1, 1, cb, day - 3, day + 5, '']; c.cg = ['flu', day - 3, b.id, 1, cc, day - 1, day + 7, 'church']; kid.cg = ['flu', day - 3, b.id, 1, ck, day - 1, day + 7, 'home'];
    const sg = mk('moment', [d.id], { t: '{0} isn’t finishing supper lately.', c: 'loss' }), pu = mk('putoff', [d.id], { s: 1, k: 'cancer' }, { m: 2, c: [sg] }); d.sy = ['cancer', day - 35, sg, day + 40, 0, pu]; ST.K(T1).cg = null;
    const pk = ST.pack(); ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    const la = page(a, 'life'); if (!/Old injuries 2? ?/.test(la) || !/(Left|Right) knee 1979, the Harlan game\. Replaced \d{4}\./.test(la) || !/No ladders since/.test(la)) bad('the Old injuries list', la.slice(la.indexOf('Old injuries'), la.indexOf('Old injuries') + 200)); if (/a wreck\./.test(la.slice(la.indexOf('Old injuries'), la.indexOf('Old injuries') + 160))) bad('a sealed wreck is named in Old injuries');
    if (!/has used a cane since/.test(page(b, 'life'))) bad('the cane'); if (ST.Faces.svg(b, 80) === (b.inj = null, ST.Faces.svg(b, 80)) && !b.hc) bad('no cane in the drawing'); b.inj = [['hip', old, ij, 3, day - 50]];
    const nc = page(c, 'now'), nb = page(b, 'now'), nk = page(kid, 'now'), nd = page(d, 'now');
    if (nc.indexOf('Down with the flu.') < 0 || nc.indexOf('Caught it from ' + ST.full(b)) < 0 || nc.indexOf('At church') < 0) bad('who gave it to them', nc.slice(nc.indexOf('Not well'), nc.indexOf('Not well') + 200));
    if (nb.indexOf('Gave it to ' + ST.full(c)) < 0) bad('who got it from them'); if (!/cool washcloth/.test(nk)) bad('a child with the flu', nk.slice(nk.indexOf('Not well'), nk.indexOf('Not well') + 200));
    if (!/won’t see the doctor/.test(nd) || /cancer/.test(nd.slice(nd.indexOf('won’t see the doctor') - 60, nd.indexOf('won’t see the doctor') + 90))) bad('putting off the doctor', nd.slice(nd.indexOf('won’t see') - 100, nd.indexOf('won’t see') + 200));
    [rp, fl, cb, cc, ck, pn, pu].forEach((i) => { const t = ST.text(T1.ei[i]); if (/undefined|NaN|null|\{|  /.test(t)) bad('a line that reads wrong', t); drawn++; txt(HB.draw('event ' + i, () => HB.UI.event(HB.A), () => { V.arg = i; })); });
    if (!ST.hushed(T1.ei[pu]) || ST.printable(T1.ei[pu]) || ST.printable(T1.ei[cc])) bad('a sickness in the paper, or a doctor put off that everybody can read'); if (ST.causes(T1.ei[cc])[0] !== T1.ei[cb] || ST.effects(T1.ei[cb]).indexOf(T1.ei[cc]) < 0) bad('the giver and the taker aren’t linked');
    const ga = W.goingAround(HB.A.now()); if (!ga || !/^Flu is going around: (3 people are down with it|\d+ out of school)$/.test(ga.t)) bad('Today in flu season', ga && ga.t); if (txt(HB.draw('today flu', () => HB.UI.today ? HB.UI.today(HB.A) : HB.UI.town(HB.A), () => {})).indexOf('Flu is going around') < 0) bad('Today says nothing of the flu');
    if (ST.pack() !== pk) bad('drawing changed the town'); Object.assign(ST, dice);
    // 200 days: whatever a knee says today, tomorrow does.
    const T2 = ST.unpack(KIDS[3]); let said = 0, wrong = 0, rain = 0; W.use(HB.A);
    for (let i = 0, was = 0; i < 200; i++) { let n = 0; for (const id of T2.live) if (/says (rain|so)/.test(ST.quote(T2.P[id]) || '')) n++; for (const r of T2.tk || []) if (r[0] === T2.day && r[5] === 'place' && r[8] === 'knees') { const o = Z.talk(T2, r); if (o.lines.some((l) => /knee says so/i.test(l.t))) n++; } was = n; ST.stepDay(); if (was) { said += was; if (T2.wx.k !== 'rain' && T2.wx.k !== 'storm') wrong++; } if (T2.wx.k === 'rain' || T2.wx.k === 'storm') rain++; }
    if (!said || wrong) bad('a knee said rain ' + said + ' times over 200 days (' + rain + ' of them wet) and was wrong on ' + wrong + ' days');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S16-B: a knee said rain ' + said + ' times in 200 days, always right.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S16-C (D7, D8, D10): habits and the list on the Now tab, the lights shut off, a wrong story from something somebody noticed,
// Roger and somebody off cigarettes, the gutter in a talk; and every habit and list of three towns reads right.
{
  const bad = (w, t) => { fails++; console.log('FAIL S16-C: ' + w + (t ? ': ' + String(t).slice(0, 300) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,/;
  try {
    let nh = 0, nl = 0;
    [3, 7, 11].forEach((s) => { const T = ST.unpack(KIDS[s]); W.cache.clear(); T.live.forEach((i) => { const p = T.P[i], a = W.habits(p), b = W.list(p); nh += a.length; nl += b.length; if (ST.age(p, T.day) < 18 && (a.length || b.length)) bad('a child with habits or a list', ST.full(p)); a.concat(b).forEach((x) => { if (JG.test(x.t + ' ' + x.sub)) bad('a line that reads wrong', x.t + ' | ' + x.sub); }); }); });
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; W.use(HB.A); W.cache.clear(); Z.clear();
    const page = (p) => { W.cache.clear(); Z.clear(); return txt(HB.draw('now ' + ST.full(p), () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; })); };
    const L = T1.live.map((i) => T1.P[i]).filter((p) => p.bd && !p.ill && !p.low && !p.out && !p.jail && p.hh >= 0 && T1.H[p.hh].pl >= 0), a = L[0], b = L.find((p) => p.hh !== a.hh), c = L.find((p) => p !== a && p !== b && p.hh !== a.hh && p.hh !== b.hh);
    const mk = (k, w, x, o) => X.hold(ST.ev(k, w, Object.assign({ m: 1, c: [T1.foundEv], x: x || {} }, o || {})));
    const ar = mk('argue', [a.id, b.id], { t: 'money' }), sb = mk('sober', [b.id], {}, { m: 2 }), qs = mk('quitsmoking', [a.id], { w: 'ill', n: 3 }), sa = mk('smokedagain', [a.id], { w: 'fun', n: 3, days: 40, cw: qs }), so = mk('shutoff', [a.id], { ln: a.ln }, { m: 2, p: T1.H[a.hh].pl }), tl = mk('toolate', [a.id, b.id], {}, { m: 2, c: [ar] });
    a.hab = [['smoke', 80, -1, day - 9000], ['word', 60, T1.H[a.hh].pl, day - 900]]; a.quit = ['smoke', 3, day - 8, day - 8, qs]; a.td = [['sorry', day - 70, ar, day - 40, b.id], ['gutter', day - 40, T1.foundEv, day + 5, -1]]; a.rg = [['sorry', tl, b.id]]; ST.kset(T1.H[a.hh], 'lo').lo = [day + 3, so];
    const n2 = mk('noticed2', [c.id, b.id], { k: 'thin', w: 'talk' }, { c: [sb] }), r = ST.rumor('health', [], n2, [c.id]); r.v[0].w = [b.id]; r.v[0].tw = 2; r.v[0].by = c.id; T1.ei[n2].x.r = r.i;
    const all = ['limp', 'cough', 'drink', 'eye', 'flinch'].map((k) => mk('noticed2', [c.id, b.id], k === 'eye' || k === 'flinch' ? { k: k, s: 1, ln: 'Payne' } : { k: k, w: 'kind' }, { c: [sb] })).concat([qs, sa, so, tl, n2]);
    const pk = ST.pack(); ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    const na = page(a); if (!/Habits Off cigarettes: day 9\. Try number 3\./.test(na) || !/The crossword at six/.test(na)) bad('the Habits card', na.slice(na.indexOf('Habits'), na.indexOf('Habits') + 200));
    if (na.indexOf('Only you know Tell ' + b.fn) < 0 || !/Clean out the gutters/.test(na) || !/The lights are off/.test(na)) bad('the list on the fridge', na.slice(na.indexOf('On the list'), na.indexOf('On the list') + 300)); if (!W.regrets(a).some((x) => /never told|Never told/.test(x.text))) bad('an apology too late is no regret');
    all.forEach((i) => { const t = ST.text(T1.ei[i]); if (JG.test(t)) bad('a line that reads wrong', t); drawn++; txt(HB.draw('event ' + i, () => HB.UI.event(HB.A), () => { V.arg = i; })); if (T1.ei[i].k !== 'noticed2' && ST.printable(T1.ei[i])) bad('private news in the paper', t); });
    if (ST.cat(T1.ei[n2]) !== 'gossip' || !W.hardNews(T1.ei[all[3]]) || W.hardNews(T1.ei[n2]) || !ST.hushed(T1.ei[all[3]])) bad('a black eye taken for gossip, or a thin face for hard news');
    const ru = txt(HB.draw('rumor', () => HB.UI.rumor(HB.A), () => { V.arg = r.i; })); if (ru.indexOf('Only you know: ' + ST.pro(b, 'he') + ' was off the drink.') < 0 || !/It isn’t true/.test(ru)) bad('the story’s page doesn’t say what it really was', ru.slice(0, 300));
    if (!/lights are off/.test(txt(HB.draw('place', () => HB.UI.place(HB.A), () => { V.arg = T1.H[a.hh].pl; })))) bad('the house with the lights off');
    T1.follow = [a.id]; let rg = false; for (let i = 0; i < 80 && !rg; i++) { const o = W.rogerLine(HB.A, i); rg = !!o && /Day 9 without a cigarette/.test(o.text); } if (!rg) bad('Roger never says day 9'); T1.follow = T0 === T1 ? [] : ST.unpack(pk).follow; ST.T = T1;
    let g = 0; for (let d = day; d < day + 40; d++) { const l = Z.listTalk([d], a); if (l) { g++; if (l[0] !== 'You ever fix that gutter?') bad('the gutter in a talk', l[0]); } } if (!g) bad('nobody asks about the gutter');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S16-C: ' + nh + ' habits and ' + nl + ' things on lists read.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S17-A (D19, D29, D40): why two people feel as they do, an argument step by step, who isn't speaking to whom, and sayings.
{
  const bad = (w, t) => { fails++; console.log('FAIL S17-A: ' + w + (t ? ': ' + String(t).slice(0, 300) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,/;
  try {
    let nl = 0, nr = 0, ns = 0;
    [3, 7, 11].forEach((s) => { const T = ST.unpack(KIDS[s]); W.cache.clear(); Z.clear();
      T.E.forEach((e) => { if (e.k === 'argue') { const o = Z.ladder(T, e); if (!o) return; nl++; const m = Z.CHECK.ladder(T, o); if (m) bad(m); if (JG.test(ST.text(e))) bad('an argument that reads wrong', ST.text(e)); } if ((e.k === 'slip' || e.k === 'saying') && (JG.test(ST.text(e)) || ST.printable(e) || ST.age(T.P[e.w[0]], e.d) < 18)) bad('a slip that reads wrong, in the paper, or of a child', ST.text(e)); });
      T.live.forEach((i) => { const p = T.P[i]; Object.keys(p.r).slice(0, 12).concat(p.rk ? Object.keys(p.rk) : []).forEach((k) => { const q = T.P[+k]; if (!q) return; const L = Z.reasons(T, p, q); nr += L.length; const m = Z.CHECK.reasons(T, { a: p, b: q, L: L }); if (m) bad(m); L.forEach((r) => { if (JG.test(r.t)) bad('a reason that reads wrong', r.t); }); }); });
      W.sayings().forEach((x) => { ns++; if (JG.test([x.ph, x.t, x.now, x.late].join(' '))) bad('a saying that reads wrong', x.now); }); });
    if (nl < 40 || nr < 100 || !ns) bad('too little to read', nl + ' arguments, ' + nr + ' reasons, ' + ns + ' sayings');
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; W.use(HB.A); W.cache.clear(); Z.clear();
    const L = T1.live.map((i) => T1.P[i]).filter((p) => p.sex === 'm' && ST.age(p, day) > 30 && !p.ill && !p.low && !p.out && !p.jail && p.hh >= 0 && !p.rk && !p.ns && p.sp < 0 || (p.sex === 'm' && ST.age(p, day) > 40 && !p.rk && !p.ns && !p.ill && !p.low)), a = L[0], b = L.find((p) => p.hh !== a.hh && !ST.kin(p, a) && p.fn !== a.fn);
    const mk = (k, w, x, o) => X.hold(ST.ev(k, w, Object.assign({ m: 1, c: [T1.foundEv], x: x || {} }, o || {}))), bt = mk('betrayed', [a.id, b.id], {}, { m: 2 });
    ST.never(a, b, 'betrayed', bt); if (ST.aff(a, b) > -30) bad('what never fades left them friends'); ST.bump(a, b, 60, 0); if (ST.aff(a, b) > -30) bad('a good day made them forget');
    const ar = mk('argue', [a.id, b.id], { t: 'money', st: 6, who: b.id, end: 'shove', by: b.id, sd: 0, ob: bt, ns: 90 }); a.ns = [b.id, day, day + 90, ar]; b.ns = [a.id, day, day + 90, ar];
    a.grief = 0; a.sx = 0; ST.rel(a, b)[0] = -70; ST.rel(b, a)[0] = -60; b.rf = [[a.id, 'insult', T1.ei[ar].d]]; const sl = mk('slip', [a.id], { k: 'pie' }), sy = mk('saying', [a.id], { k: 'pie' }, { m: 2, c: [sl] }); ST.kset(T1, 'say').say = [['pie', sl, a.id, day - 9000, 12, 0]];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    const sh = txt(HB.draw('tie', () => HB.UI.tieSheet(HB.A, a, b))); if (sh.indexOf('Why ' + a.fn + ' can’t stand ' + b.fn) < 0 || !/Told a secret .* never fades/.test(sh) || !/Called .* a drunk like/.test(sh)) bad('the reasons on the tie', sh.slice(0, 600));
    const ev = txt(HB.draw('argue', () => HB.UI.event(HB.A), () => { V.arg = ar; })); if (!/How it went/.test(ev) || !/same as your father/.test(ev) || ev.indexOf(b.fn + ' shoved ' + a.fn) < 0 || !/They aren’t speaking/.test(ev) || !/It came to a shove/.test(ev)) bad('the argument, step by step', ev.slice(0, 900));
    const nw = txt(HB.draw('now', () => HB.UI.person(HB.A), () => { V.arg = a.id; V.tab = 'now'; })); if (nw.indexOf('Not speaking to ' + b.fn + ' since today') < 0) bad('not speaking, on the Now tab', nw.slice(0, 500)); if (!/The saying/.test(txt(HB.draw('life', () => HB.UI.person(HB.A), () => { V.arg = a.id; V.tab = 'life'; })))) bad('the saying in the little things');
    const sa = txt(HB.draw('sayings', () => HB.UI.sayings(HB.A))); if (sa.indexOf('Pulling a ' + a.fn) < 0 || !/in front of the judges/.test(sa) || !/never|don’t know it was ever a person/.test(sa)) bad('the Sayings page', sa.slice(0, 500));
    const bb = txt(HB.draw('badblood', () => HB.UI.badblood(HB.A))); if (!/[Nn]ever fades|[Ss]till stings|[Ff]ading/.test(bb)) bad('Bad blood never says how long it lasts');
    [bt, ar, sl, sy].forEach((i) => { const t = ST.text(T1.ei[i]); if (JG.test(t)) bad('a line that reads wrong', t); });
    let ro = false, sm = null; for (let i = 0; i < 500 && !ro; i++) { const o = W.rogerLine(HB.A, i); ro = !!o && /laughs about it now/.test(o.text); } if (!ro) bad('Roger never tells the saying');
    T1.live.slice(0, 80).forEach((i) => { const p = T1.P[i], q = T1.P[T1.live[(i * 3) % T1.live.length]]; if (p !== q && ST.age(p, day) >= 14 && ST.age(q, day) >= 14) { const o = ST.sayTalk(T1, p, q, day); if (o) { sm = o; if (JG.test(o.x.join(' ')) || p === a || q === a) bad('a saying in a talk', o.x.join(' / ')); } } }); if (!sm) bad('nobody uses the saying');
    Object.assign(ST, dice); ST.forgiven(a, b); if (a.rk || a.ns || b.ns || b.rf) bad('peace leaves something behind');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S17-A: ' + nl + ' arguments, ' + nr + ' reasons and ' + ns + ' sayings read.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S17-B (D20, D28, D41): how people tell it, words that stick, and speeches.
{
  const bad = (w, t) => { fails++; console.log('FAIL S17-B: ' + w + (t ? ': ' + String(t).slice(0, 300) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\./;
  try {
    let nv = 0, ns = 0, nq = 0, np = 0;
    [3, 7, 11].forEach((s) => { const T = ST.unpack(KIDS[s]); W.cache.clear(); Z.clear(); W.use(H.A);
      T.E.forEach((e) => {
        if (ST.vers(e)) { const V = W.versions(e), n = ST.heldBy(e); if (!V) return; nv++; if (V.n !== n.reduce((a, x) => a + x, 0) || V.vs.reduce((a, x) => a + x.n, 0) !== V.n) bad('the counts of who holds what don’t add up', ST.text(e)); if (JG.test(V.truth + V.vs.map((x) => x.t).join(' '))) bad('a version that reads wrong', V.vs.map((x) => x.t).join(' / ')); }
        if (e.k === 'funeral' || e.k === 'wedding' || e.k === 'spoke') { const o = Z.speech(T, e); if (!o) return; ns++; const m = Z.CHECK.speech(T, o); if (m) bad(m); if (o.lines.some((l) => JG.test(l))) bad('a speech that reads wrong', o.lines.join(' / ')); }
        if (e.k === 'predcheck' || e.k === 'toast') { np++; if (JG.test(ST.text(e)) || JG.test(W.headline(e))) bad('a line that reads wrong', ST.text(e) + ' / ' + W.headline(e)); }
      });
      T.live.concat(T.qt.map((q) => q[0])).forEach((i) => ST.saidBy(T.P[i]).forEach((x) => { nq++; if (JG.test(x.t) || !(x.heard > 0)) bad('a line somebody said that reads wrong', x.t); })); });
    if (nv < 60 || ns < 100 || nq < 30 || !np) bad('too little to read', nv + ' versions, ' + ns + ' speeches, ' + nq + ' lines, ' + np + ' looked up');
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; W.use(HB.A); W.cache.clear(); Z.clear();
    const L = T1.live.map((i) => T1.P[i]).filter((p) => p.sex === 'm' && ST.age(p, day) > 30 && ST.age(p, day) < 75 && !p.ill && !p.low && !p.out && !p.jail && p.hh >= 0), a = L[0], b = L.find((p) => p.hh !== a.hh && !ST.kin(p, a) && p.bn !== a.bn), kid = T1.live.map((i) => T1.P[i]).find((p) => ST.age(p, day) > 20 && p.pa[0] >= 0 && T1.P[p.pa[0]].d && T1.ei[T1.P[p.pa[0]].dEv]);
    const mk = (k, w, x, o) => X.hold(ST.ev(k, w, Object.assign({ m: 1, c: [T1.foundEv], x: x || {} }, o || {}))), page = (i) => { W.cache.clear(); Z.clear(); return txt(HB.draw('event', () => HB.UI.event(HB.A), () => { V.arg = i; })); };
    const f = mk('fight', [a.id, b.id], {}, { m: 2 }), cr = mk('crash', [a.id], { drunk: 1, at: 'main', pass: 0 }, { m: 3 }), old = mk('argue', [a.id, b.id], { t: 'money', st: 3, who: a.id, end: 'hold', by: b.id, sd: 1 });
    if (!ST.vers(T1.ei[f]) || !ST.vers(T1.ei[cr])) bad('a fight and a wreck with one version');
    a.drink = 0; T1.qt = T1.qt.filter((q) => q[0] !== a.id && q[0] !== b.id); /* (nothing either said before) */ const q = ST.qtAdd(a, 's1', [], old, 9, 'sharp', 0), ar = mk('argue', [a.id, b.id], { t: 'money', st: 4, who: b.id, end: 'walk', by: a.id, sd: 3, ob: old, oq: [a.id, 's1', q[3]] }, { c: [old] });
    ST.qtAdd(a, 'yes', ['levy'], T1.foundEv, 40, 'promise', day + 9); T1.qt[T1.qt.length - 1][7] = -2; const mill = T1.L[T1.millId], re = mk('retired', [b.id], { yrs: 30, role: 'machinist' }, { m: 3, p: mill.i }); ST.qtAdd(b, 'outlast', [], re, 5, 'pred', 0); T1.qt[T1.qt.length - 1][7] = -2;
    const pc = mk('predcheck', [b.id], { q: ['outlast', null], y: ST.year(day) - 9, ok: 0, how: 'closed', pr: 1 }, { m: 3, h: 0, c: [re] }), dq = mk('dredged', [b.id, a.id], { q: ['yes', 'levy'], y: 1999, at: 'race' }, { m: 3 });
    const w = a.sp >= 0 ? T1.P[a.sp] : T1.live.map((i) => T1.P[i]).find((p) => p.sex === 'f' && ST.age(p, day) > 25 && p.hh !== a.hh), we = mk('wedding', [a.id, w.id], { bm: b.id, tt: 'debt' }, { m: 3 }), to = mk('toast', [b.id, a.id, w.id], { k: 'debt' }, { c: [we] });
    const dad = kid && T1.P[kid.pa[0]], fu = kid && mk('funeral', [dad.id, kid.id], { n: 40, sp: kid.id }, { m: 2, c: [dad.dEv] });
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    const pf = page(f); if (!/How people tell it/.test(pf) || !/Held by (\d+ people|one person): “/.test(pf) || pf.indexOf('Only you know ' + ST.verTruth(T1.ei[f])) < 0) bad('how people tell it', pf.slice(0, 700));
    if (page(cr).indexOf('Only you know ' + a.fn + ' was drunk.') < 0) bad('the truth of a drunk wreck');
    const pa = page(ar); if (!/‘You were never really one of us\.’ You said that to me (in \d+|today)\. Word for word\./.test(pa) || !/The old business/.test(pa)) bad('words thrown back', pa.slice(0, 700));
    const pp = txt(HB.draw('said', () => HB.UI.person(HB.A), () => { V.arg = a.id; V.tab = 'ties'; })); if (!/Said/.test(pp) || !/You were never really one of us\.” \d+ · heard by 9/.test(pp) || !/You have my word\.” \d+ · heard by 40 · broken/.test(pp)) bad('Said, on the People tab', pp.slice(0, 600));
    if (!/looked it up\. In \d+, .* said, “That mill will outlast me\.” It closed this week\./.test(ST.text(T1.ei[pc])) || !ST.printable(T1.ei[pc]) || ST.printable(T1.ei[to])) bad('the Ledger looks it up', ST.text(T1.ei[pc]));
    if (!/own words from 1999: “I’ll vote for the school levy\. You have my word\.”/.test(ST.text(T1.ei[dq]))) bad('a promise read back', ST.text(T1.ei[dq])); page(dq); page(pc); page(to);
    [pc, dq, to].forEach((i) => [ST.text(T1.ei[i]), W.headline(T1.ei[i])].forEach((t) => { if (JG.test(t)) bad('a line that reads wrong', t); }));
    if (!/Read the speech/.test(page(we))) bad('no speech at the wedding'); const st = txt(HB.UI.speechSheet(HB.A, T1.ei[we])); if (!/money he hasn’t got/.test(st) || !/It went wrong/.test(st)) bad('the toast', st);
    if (!kid || !/Read the speech/.test(page(fu))) bad('no eulogy'); else { const s = Z.speech(T1, T1.ei[fu]), m = Z.CHECK.speech(T1, s), t = txt(HB.UI.speechSheet(HB.A, T1.ei[fu])); if (m) bad(m); if (!(s.cite.length || s.knew.length) || !/was my (father|mother)\./.test(t) || (s.cite.length > 0) !== /What it was about/.test(t)) bad('a eulogy about nothing they shared', t); }
    let ro = false; for (let i = 0; i < 700 && !ro; i++) { const o = W.rogerLine(HB.A, i); ro = !!o && /“That mill will outlast me\.”/.test(o.text); } if (!ro) bad('Roger never tells what the Ledger looked up');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S17-B: ' + nv + ' things told more than one way, ' + ns + ' speeches, ' + nq + ' lines and ' + np + ' looked up read.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S17-C (D27, D30): the supper table, and what a person keeps not saying.
{
  const bad = (w, t) => { fails++; console.log('FAIL S17-C: ' + w + (t ? ': ' + String(t).slice(0, 300) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  /;
  try {
    let ns = 0, nt = 0, nl = 0, full = 0, ovens = 0, chairs = 0;
    [3, 7, 11].forEach((s) => {
      const T = ST.unpack(KIDS[s]); W.cache.clear(); Z.clear(); W.use(H.A);
      T.E.forEach((e) => { if (e.k !== 'toldat' && e.k !== 'nevertold') return; nt++; const n = W.nearMiss(e), t = [ST.text(e), W.headline(e), n.t, n.sub.trim(), e.w.map((i) => ST.diary(T.P[i], e.d, { day: T.day, hour: 12, min: 0 })).join(' ')]; t.slice(0, 4).forEach((x) => { if (JG.test(x)) bad('a line that reads wrong', x); }); if (e.k === 'nevertold' && !ST.hushed(e)) bad('what was never said is not Only you know', t[0]); if (ST.printable(e)) bad('the paper prints it', t[0]); });
      // A supper never seats someone whom the town puts somewhere else at six.
      const pk = ST.pack(), R = {}; Object.keys(dice).forEach((k) => { R[k] = ST[k]; ST[k] = () => { throw new Error('supper rolled the dice'); }; });
      T.H.forEach((h) => { if (h.gone || h.m.length < 2) return; for (let d = T.day; d > T.day - 3; d--) { const o = Z.supper(T, h, d); if (o.none) continue; ns++; nl += o.lines.length; if (o.seats.length === h.m.length) full++; if (o.away.some((x) => x.warm)) ovens++; if (o.chair) chairs++; const m = Z.CHECK.supper(T, o); if (m) bad(m); if (d === T.day) o.seats.forEach((id) => { const w = ST.whereIs(T.P[id], d, 18), er = Z.errands(T, d).by[id] || []; if ((w.pl !== h.pl && w.pl !== -1) || w.act === 'asleep' || er.some((x) => x[1] === 18)) bad('a supper seats ' + ST.full(T.P[id]) + ', who is ' + w.act); }); } });
      Object.assign(ST, R); if (ST.pack() !== pk) bad('looking at suppers changed the town');
    });
    if (ns < 400 || nt < 100 || nl < ns || full < ns * 0.2 || !ovens || !chairs) bad('too little to read', [ns, nt, nl, full, ovens, chairs].join(' '));
    // Out of work, and it hasn't been said: the Now tab, the table, the money, Roger, and the day it comes out.
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 19 * 60; W.use(HB.A); W.cache.clear(); Z.clear();
    const a = T1.live.map((i) => T1.P[i]).find((p) => { const s = p.sp >= 0 ? T1.P[p.sp] : null; if (!s || p.sep || s.hh !== p.hh || !p.job || p.job.role === 'owner' || p.ill || p.un || s.un || p.pill || ST.age(p, day) < 25 || p.out || s.out || p.fn === s.fn) return false; const o = Z.supper(T1, T1.H[p.hh], day); return !o.none && o.seats.indexOf(p.id) >= 0 && o.seats.indexOf(s.id) >= 0; }), b = T1.P[a.sp], h = T1.H[a.hh];
    const m0 = X.hhMoney(h, day).spend, le = ST.lose(a, 'fired', [T1.foundEv]); a.un = [['laid', b.id, day - 70, 3, X.hold(le)]]; const m1 = X.hhMoney(h, day); W.cache.clear(); Z.clear(); if (ST.K(T1).wor) ST.K(T1).wor = {};
    if (!(m1.spend >= 120)) bad('nobody has been told, and they spend as if they had been', m0 + ' ' + m1.spend);
    const rl = []; ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    const nw = txt(HB.draw('now', () => HB.UI.person(HB.A), () => { V.arg = a.id; V.tab = 'now'; })); if (nw.indexOf('Only you know Hasn’t told ' + b.fn + ' that ' + ST.pro(a, 'he') + ' has no job to go to yet.') < 0 || !/It’s been two months\. There have been three near misses/.test(nw)) bad('what is unsaid, on the Now tab', nw.slice(0, 900));
    if (!/Supper at the /.test(txt(HB.draw('strip', () => HB.UI.person(HB.A), () => { V.arg = b.id; V.tab = 'now'; })))) bad('no supper under the day'); if (!/Supper at the [^·]*Tonight/.test(txt(HB.draw('hh', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })))) bad('no supper on the household’s page');
    const su = txt(HB.draw('supper', () => HB.UI.supperSheet(HB.A, h, day))); if (!/At the table/.test(su) || su.indexOf('Only you know ' + a.fn) < 0 || !/no job to go to/.test(su)) bad('the supper sheet', su);
    for (let i = 0; i < 400; i++) { const o = W.rogerLine(HB.A, i); if (o && /no job to go to|near miss|hasn’t told/i.test(o.text)) bad('Roger gives it away', o.text); }
    Object.assign(ST, dice); const mk = (k, w, x, c, m) => X.hold(ST.ev(k, w, { m: m || 2, h: 19, c: c, x: x })), te = mk('toldat', [a.id, b.id], { k: 'laid', n: 9, d: 92, t: 6, m: 360 }, [le]), il = mk('toldat', [a.id, b.id], { k: 'ill', n: 2, d: 60, t: 4, how: 'last' }, [le]), nv = mk('nevertold', [a.id, b.id], { k: 'laid', n: 4, d: 92, s: 1 }, [le]), rg = mk('toldat', [a.id, b.id], { k: 'ring', n: 0, d: 60, t: 0 }, [le]);
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    const pt = txt(HB.draw('toldat', () => HB.UI.event(HB.A), () => { V.arg = te; })); if (!/told .*, after three months\. “.*” “.*”/.test(pt) || !/It went unsaid for three months\. .* had the chance nine times and let it go by/.test(pt) || !/spent money as if the pay were still coming/.test(pt)) bad('the day it came out', pt.slice(0, 700));
    if (!/never told .* about being out of work\./.test(ST.text(T1.ei[nv])) || !/Only you know/.test(txt(HB.draw('nevertold', () => HB.UI.event(HB.A), () => { V.arg = nv; })))) bad('never told', ST.text(T1.ei[nv]));
    if (!W.hushRoger(T1.ei[nv]) || !W.hushRoger(T1.ei[il]) || W.hushRoger(T1.ei[rg]) || !W.catchSay({ kind: 'one', e: T1.ei[rg], evs: [T1.ei[rg]], key: 'x', head: '' }, HB.A).text) bad('when Roger keeps quiet');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S17-C: ' + ns + ' suppers with ' + nl + ' lines, ' + nt + ' things said at last or never.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S20-A (D11, D90): money in the pocket, the coffee can, a late payday and the kitchen table.
{
  const bad = (w, t) => { fails++; console.log('FAIL S20-A: ' + w + (t ? ': ' + String(t).slice(0, 500) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  /;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 14 * 60; W.use(HB.A); if (T1.pds === undefined) ST.kset(T1, 'pds').pds = day - 40;
    const p = T1.live.map((i) => T1.P[i]).find((q) => { const s = q.sp >= 0 && !q.sep ? T1.P[q.sp] : null; return q.job && q.job.role !== 'owner' && !q.jail && s && ST.here(s) && s.hh === q.hh && ST.age(q, day) > 25; }), s = T1.P[p.sp], h = T1.H[p.hh], l = T1.L[p.job.pl];
    p.pk = 34; p.can = 400; const tg = X.hold(ST.ev('tight', [p.id], { m: 2, h: 9, c: [T1.foundEv], x: { k: 'new' } })); p.why.can = tg; W.cache.clear(); Z.clear();
    const mk = (k, w, x, c, pl) => X.hold(ST.ev(k, w, { m: 2, h: 16, p: pl == null ? h.pl : pl, c: c, x: x })), evs = [];
    ST.SHORTWAYS.forEach((w) => { (w.k === 'less' ? ['beans', 'walk', 'heat', 'phone', 'cable', 'milk'] : [null]).forEach((v) => { const x = { k: w.k, y: 'new', sv: 212, bl: 1480, o: ['kin', 'less'].filter((k) => k !== w.k) }; if (v) x.v = v; if (w.k === 'can') { x.s = 1; x.n = 400; } if (w.k === 'tab') x.pl = l.i; if (w.k === 'pawn' || w.k === 'sell') { x.tk = 'watch'; x.s = w.k === 'pawn' ? 1 : 0; x.by = s.id; x.n = 60; } evs.push(mk('shortmonth', w.k === 'kin' ? [p.id, s.id] : [p.id], x, [tg])); }); });
    const lp = mk('latepay', [p.id], { n: 4 }, [T1.foundEv], l.i), fs0 = [0, 1].map((dr) => mk('foundstash', [p.id, s.id], Object.assign({ s: 1, n: 400, g: dr }, dr ? { dr: 1 } : {}), [tg])); ST.kset(l.biz, 'lp').lp = [lp, day, day + 7];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    const now = txt(HB.draw('pocket', () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; }));
    if (!/In pocket \$\d/.test(now) || !/Paid (every|at the end)/.test(now)) bad('the pocket', now.slice(0, 1200)); if (!/Only you know (He|She) keeps \$[\d,]+ in a coffee can (in the garage|behind the flour)\. .* doesn\u2019t know\./.test(now)) bad('the coffee can', now.slice(0, 1200));
    evs.forEach((i) => { const e = T1.ei[i], t = ST.text(e), g = txt(HB.draw('short', () => HB.UI.event(HB.A), () => { V.arg = i; })); if (JG.test(t) || !/ to get through [A-Z][a-z]+\.$/.test(t)) bad('the words', t); if (!/At the kitchen table In the bank \$[\d,]+ The month\u2019s bills \$[\d,]+/.test(g) || !W.SHORTCOST[e.x.k]) bad('the kitchen table', g.slice(0, 700)); if (ST.printable(e)) bad('a family\u2019s money in the paper', t); if (e.x.k === 'can' && !/Only you/.test(g)) bad('the can is no secret', g.slice(0, 300)); });
    const lt = ST.text(T1.ei[lp]), lg = txt(HB.draw('late', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })); if (!/^Paychecks at .+ are a week late\.$/.test(lt) || JG.test(lt)) bad('the late payday', lt); if (!l.biz.pub && !/Paychecks here are late\. The money is promised for /.test(lg)) bad('the place says nothing', lg.slice(0, 900));
    fs0.forEach((i) => { const e = T1.ei[i], t = ST.text(e); if (JG.test(t) || !/ found .+\u2019s coffee can /.test(t) || !!e.x.dr !== /gone by the weekend/.test(t) || ST.printable(e)) bad('the can found', t); const c = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x', head: '' }, HB.A); if (c && /can\b.*\$|coffee|hid/.test(c.text)) bad('Roger tells on them', c.text); });
    for (let i = 0; i < 300; i++) { const o = W.rogerLine(HB.A, i); if (o && /coffee can|kitchen table|in a can\b/i.test(o.text)) bad('Roger tells on them', o.text); }
    { let f = day; while (ST.ymd(f).dow !== 5) f--; for (let n = 0; n < 3; n++) { const er = Z.errands(T1, f - 7 * n), m = Z.CHECK.errands(T1, { day: er.day, list: [].concat.apply([], Object.keys(er.by).map((id) => er.by[id].map((x) => [x[0], x[1], x[2], x[3], +id]))) }); if (m) bad('errands', m); for (const id in er.by) er.by[id].forEach((x) => { if (x[2] === 'pay') { if (!(x[1] < 15)) bad('the bank after three'); } }); } }
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S20-A: ' + evs.length + ' short months, a late payday and a coffee can read.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S20-B (D89, D90, D93): things with a past, the kitchen-table month, moving day and the estate sale.
{
  const bad = (w, t) => { fails++; console.log('FAIL S20-B: ' + w + (t ? ': ' + String(t).slice(0, 500) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  |\u2019s\u2019s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 14 * 60; W.use(HB.A);
    const p = T1.live.map((i) => T1.P[i]).find((q) => q.pa[0] >= 0 && q.hh >= 0 && ST.here(q) && ST.age(q, day) > 35 && ST.thingsBy(q.id).length < 2 && T1.P[q.pa[0]].d), f = T1.P[p.pa[0]], h = T1.H[p.hh], A = T1.live.map((i) => T1.P[i]).filter((q) => q !== p && ST.age(q, day) > 25), a = A[0], b = A[1], c = A[2], c0 = [T1.foundEv];
    const mk = (k, w, x, pl) => X.hold(ST.ev(k, w, { m: 1, h: 10, p: pl == null ? h.pl : pl, c: c0, x: x })), evs = [];
    const t = ST.makeThing('watch', f.id, -1, 0, 0), bi = ST.makeThing('bible', f.id, -1, 0, 0); [t, bi].forEach((o) => { o.hist[0][1] = f.b + 30 * 365; ST.giveThing(o, p.id, 2); });
    Object.keys(D.THING).forEach((k) => { [undefined, f.id, a.id].forEach((fr) => evs.push(mk('pawned', [p.id], Object.assign({ s: 1, n: 80, due: day + 90, th: t.i, tk: k, ok: 0 }, fr != null ? { fr: fr } : {})))); });
    const x1 = { th: t.i, tk: 'watch', fr: f.id }, x2 = (o) => Object.assign({}, x1, o);
    evs.push(mk('gotback', [p.id], x2({ s: 1, n: 100 })), mk('gotback', [p.id], x2({ st: 1 })), mk('lostthing', [p.id], x2({ s: 1 })), mk('soldthing', [p.id], x2({ n: 90 })), mk('toolatesale', [p.id, a.id], x2({ by: b.id })), mk('foundpiano', [p.id], { th: t.i, tk: 'piano', fr: a.id }));
    [0, 1, 2, 3].forEach((tr) => evs.push(mk('movehelp', [a.id, b.id, c.id, p.id], { ln: p.ln, tr: tr })));
    evs.push(mk('shortmonth', [p.id], x2({ k: 'pawn', s: 1, y: 'new', sv: 212, bl: 1480, o: ['kin'] })), mk('shortmonth', [p.id], x2({ k: 'sell', by: a.id, n: 60, y: 'new', sv: 212, bl: 1480, o: ['kin'] })), mk('burglary', [p.id], Object.assign({ amt: 200 }, x1, { own: p.id })));
    const dead = T1.P.find((q) => q.d && !q.aw && q.d > 0), es = mk('estatesale', [dead.id, a.id], { it: [['th', b.id, 40, t.i, 'watch'], ['rods', c.id, 25], ['truck', b.id, 800, 1984, 0]], n: 865 }); evs.push(es);
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    evs.forEach((i) => { const e = T1.ei[i], s = ST.text(e), g = txt(HB.draw('s20b', () => HB.UI.event(HB.A), () => { V.arg = i; })); if (process.env.SHOW) console.log(s + ' | ' + W.headline(e)); if (JG.test(s) || !/[.]$/.test(s) || JG.test(W.headline(e))) bad('the words of ' + e.k, s + ' | ' + W.headline(e)); if (ST.printable(e) !== (e.k === 'estatesale' || e.k === 'burglary')) bad(e.k + ' and the paper', s); if (e.x.s && !/Only you/.test(g)) bad(e.k + ' is no secret', g.slice(0, 300)); const r = W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x', head: '' }, HB.A); if (e.x.s && r && /pawn|watch|Milford/i.test(r.text)) bad('Roger tells on them', r.text); });
    { const g = txt(HB.draw('sale', () => HB.UI.event(HB.A), () => { V.arg = es; })); if (!/What sold .*pocket watch to .*The \u201984 Ford .*In all \$[\d,]+/.test(g)) bad('what sold', g.slice(0, 900)); }
    { const g = txt(HB.draw('things', () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; })); if (!/Things .*[fm]o?a?ther\u2019s pocket watch Left by /.test(g)) bad('no things on the Now tab', (g.match(/Things.{0,300}/) || [g.slice(-900)])[0]); }
    { const g = txt(HB.draw('thing', () => HB.UI.thing(HB.A), () => { V.arg = bi.i; })); if (!/Who has had it .*In the family since \d{4}.*Left by .*Births written inside the cover/.test(g) || g.indexOf(ST.full(p)) < 0) bad('the thing\u2019s page', g.slice(0, 900)); }
    t.at = ['p', day + 60, evs[0], 80]; const pw = txt(HB.draw('pawned', () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; })); if (!/Only you know Pawned (his|her) (father|mother)\u2019s pocket watch for \$[\d,]+\. (He|She) has until .+ to get it back\./.test(pw)) bad('the pawned watch', (pw.match(/.{0,80}Pawned.{0,300}/) || [pw.slice(-900)])[0]); if (txt(HB.draw('house', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })).indexOf('pocket watch') >= 0) bad('the pawned watch is still at the house');
    // The kitchen-table month adds up, for every household and every month of a year, and shows only for people you follow.
    let nm = 0; T1.H.forEach((o) => { if (o.gone || !o.m.length) return; const ds = o.i % 5 ? [day] : Array.from({ length: 12 }, (_, m) => day - m * 30); ds.forEach((d) => { const z = Z.month(T1, o, d), w = Z.CHECK.month(T1, z); nm++; if (w) bad('the month', w); if (z.lines.length < 3 || z.lines.some((r) => JG.test(r[1]))) bad('the lines', JSON.stringify(z.lines)); }); });
    T1.follow = []; if (/kitchen-table month/.test(HB.draw('nomonth', () => HB.UI.hh(HB.A), () => { V.arg = h.i; }))) bad('the month of people nobody follows'); T1.follow = [p.id]; { const g = txt(HB.draw('month', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })); if (!/The kitchen-table month Coming in, [A-Z][a-z]+ \$[\d,]+ .*Groceries(?:, with [a-z0-9 ]+)? \$\d/.test(g)) bad('the kitchen-table month', g.slice(0, 1500)); }
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S20-B: ' + evs.length + ' events about things, moves and sales read, ' + nm + ' months added up.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S21-A (D86, D87): what's for supper, and who does what.
{
  const bad = (w, t) => { fails++; console.log('FAIL S21-A: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 14 * 60; W.use(HB.A);
    const h = T1.H.find((q) => { if (q.gone || !q.ch || q.pl < 0 || T1.L[q.pl].k !== 'home') return false; const a = T1.P[q.m[0]], b = a.sp >= 0 && !a.sep ? T1.P[a.sp] : null; return b && b.hh === q.i && a.sex !== b.sex && ST.here(a) && ST.here(b) && q.sav >= 0 && !a.ill && !b.ill; });
    const a0 = T1.P[h.m[0]], b0 = T1.P[a0.sp], m = a0.sex === 'm' ? a0 : b0, f = m === a0 ? b0 : a0, dead = T1.P.find((q) => q.d && q.dEv > 0 && T1.ei[q.dEv] && q.d - q.b > 20000 && q.sex === 'f');
    const mk = (k, w, x, c, d) => { const i = X.hold(ST.ev(k, w, { m: 1, h: 18, p: h.pl, c: [c], x: x })); if (d) T1.ei[i].d = d; return i; };
    const hip = mk('fell', [f.id], {}, T1.foundEv, day - 900), cf = mk('chorefight', [f.id, m.id], { n: 5, y: 3 }, T1.foundEv, day - 100), ld = mk('learneddish', [f.id, dead.id], { d: 0, y: 14 }, dead.dEv, day - 30), evs = [cf, ld];
    h.ch = [[f.id, day - 6000, -1], [m.id, day - 900, hip], [f.id, day - 6000, -1], [f.id, day - 6000, -1], [f.id, day - 6000, -1], null, null]; ST.kset(h, 'unf').unf = [f.id, m.id, day - 1500, cf]; h.dish = [[0, dead.id, ST.year(day) - 1, ld], [1, f.id, 2001, 0]]; ST.kset(T1, 'dsh').dsh = [[2, dead.id, dead.dEv, ST.year(dead.d), f.pa[0] >= 0 ? f.pa[0] : dead.id]]; if (f.pa[0] < 0) f.wid = dead.id;
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear(); const pk = ST.pack();
    evs.forEach((i) => { const e = T1.ei[i], s = [ST.text(e), W.headline(e), W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text]; s.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); if (ST.printable(e)) bad('it would be in the paper', s[0]); HB.draw('s21a', () => HB.UI.event(HB.A), () => { V.arg = i; }); e.w.forEach((w) => { const d = T1.P[w].d ? null : ST.diary(T1.P[w], day, HB.now()); if (d && JG.test(txt(typeof d === 'string' ? d : JSON.stringify(d)).replace(/[{}]/g, ''))) bad('a diary reads wrong', JSON.stringify(d)); }); });
    if (!/ finally got .+’s chili right\.$/.test(ST.text(T1.ei[ld])) || !/ and .+ had it out about the dishes\.$/.test(ST.text(T1.ei[cf]))) bad('the two lines', ST.text(T1.ei[ld]) + ' ' + ST.text(T1.ei[cf]));
    { const g = txt(HB.draw('house', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })); if (!/Who does what The cooking .* does four of these\. .* It has been that way for four years\. They had it out about the dishes/.test(g) || g.indexOf(f.fn + '’s fall') < 0) bad('who does what', (g.match(/Who does what.{0,600}/) || [g.slice(-900)])[0]); if (!/Family dishes .+ does the cooking\. .*chili\. .+ got it right in \d{4}.*’s meatloaf\. On this table since 2001.*pot roast\. Nobody has made it right since \d{4}/.test(g)) bad('family dishes', (g.match(/Family dishes.{0,600}/) || [g.slice(-900)])[0]); }
    { const g = txt(HB.draw('him', () => HB.UI.person(HB.A), () => { V.arg = m.id; V.tab = 'now'; })); if (!/Around the house Has done the dishes since .+’s fall/.test(g)) bad('nothing around the house on his page', (g.match(/Around the house.{0,300}/) || [g.slice(-600)])[0]); }
    // Every home, every person and every table reads; one table in three or so is a family dish.
    let nh = 0, fd = 0, ns = 0, sec = 0; T1.H.forEach((q) => { if (q.gone || !q.m.length) return; nh++; const o = W.whoDoes(q), d = W.dishes(q); (o ? o.rows.map((r) => r.n + ' ' + r.w) : []).concat(d.rows.concat(d.lost).map((r) => r.n + '. ' + r.sub)).forEach((t) => { if (JG.test(t) || !/^[A-Z]/.test(t)) bad('a line of a home', t); });
      for (let i = 0; i < 4; i++) { const s = Z.supper(T1, q, day - i); if (s.none) continue; ns++; if (s.dish != null) fd++; if (JG.test(s.meal + (s.who || '')) || !/^[A-Z]/.test(s.meal)) bad('a supper', s.meal + ' ' + s.who); const c = Z.CHECK.supper(T1, s); if (c) bad('a supper', c); } });
    T1.live.forEach((i) => { const p = T1.P[i], c = W.chores(p); if (!c) return; if (c.sec) { sec++; if (T1.P[p.sp].hh !== p.hh) bad('told on by somebody who isn’t there', c.sec); } c.rows.forEach((r) => { if (JG.test(r.t)) bad('a line of ' + ST.full(p), r.t); }); }); if (fd < ns * 0.08 || !sec) bad('only ' + fd + ' family dishes on ' + ns + ' tables, ' + sec + ' unsaid things');
    // The week's shopping: once a week, on the household's own day, by the cook where the cook can.
    { let n = 0, ck = 0; for (let d = day - 6; d <= day; d++) { const by = Z.errands(T1, d).by; Object.keys(by).forEach((i) => by[i].forEach((x) => { if (x[2] !== 'food') return; const p = T1.P[i], q = T1.H[p.hh]; n++; if (ST.cookOf(q) === p) ck++; if (ST.groceryDay(q) !== ST.ymd(d).dow) bad('shopping on the wrong day', ST.full(p)); if (ST.storeOf(T1, q, 'grocery') !== x[0]) bad('shopping at the wrong store', ST.full(p)); })); } if (T1.L.some((l) => l.k === 'grocery' && l.biz && !l.biz.closed) && (n < nh * 0.25 || ck < n * 0.4)) bad('the week’s shopping', n + ' trips, ' + ck + ' by the cook, ' + nh + ' homes'); }
    // What people brought to a funeral lately.
    { const e = T1.E.filter((x) => x.k === 'funeral' && day - x.d < 1000 && x.x && x.x.n > 24).pop(); if (e) { const L = W.funeralFood(e), g = txt(HB.draw('funeral', () => HB.UI.event(HB.A), () => { V.arg = e.i; })); if (!L.length || !/What people brought/.test(g)) bad('nobody brought anything', L.length + ' ' + g.slice(0, 400)); if (L.some((x) => JG.test(x.n) || x.p.d)) bad('what they brought', JSON.stringify(L.map((x) => x.n))); } }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S21-A: ' + nh + ' homes, ' + ns + ' suppers (' + fd + ' family dishes) and ' + sec + ' things unsaid.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S21-B (D94, D58): gardens, jars, and out in the woods.
{
  const bad = (w, t) => { fails++; console.log('FAIL S21-B: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 14 * 60; W.use(HB.A); const day = T1.day, y = ST.year(day);
    const l = T1.L.find((q) => q.k === 'home' && q.pt && q.hh.length && T1.H[q.hh[0]].m.length > 1 && T1.P[T1.H[q.hh[0]].m[0]].hb), h = T1.H[l.hh[0]], p = T1.P[h.m[0]], q = T1.P[h.m[1]], dead = T1.P.find((r) => r.d && r.dEv > 0), hun = T1.live.map(ST.P).filter((r) => ST.age(r, day) > 25 && ST.here(r)); hun.slice(0, 4).forEach((r) => { r.hb.hunt = 60; });
    const mk = (k, w, x, c, m) => X.hold(ST.ev(k, w, { m: m || 1, h: 7, c: c, x: x })), fr = mk('frost', [], { lo: 28 }), fk = mk('frostkill', [p.id], { lo: 28 }, [fr]), op = mk('opener', [], { n: 9 }), cat = mk('coyote', [p.id], { n: 'Smokey', a: 'cat', an: -9, sx: 'm' }, [T1.foundEv]), hens = mk('coyote', [p.id], { hens: 3 }, [T1.foundEv]), bb = mk('bigbuck', [], { n: 0, s: 6 }, [op], 2), sh = mk('bigbuck', [hun[0].id], { n: 0, s: 6, e: 'shot', y: 3 }, [bb], 3), od = mk('bigbuck', [hun[1].id], { n: 2, s: 9, e: 'died', y: 6 }, [bb], 2), sm = mk('shortmonth', [p.id], { k: 'jars', sv: 90, bl: 1500, o: ['less', 'jars'], n: 14 }, [T1.foundEv]);
    ST.kset(l, 'gdn').gdn = [p.id, 2, 1998, y, 3, fk]; ST.kset(l, 'asp').asp = [dead.id, 1962]; ST.kset(h, 'jar').jar = 40; ST.kset(T1, 'buck').buck = [0, y - 7, 6, 0, bb, -1];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear(); const pk = ST.pack();
    [fr, fk, cat, hens, bb, sh, od, sm].forEach((i) => { const e = T1.ei[i], s = [ST.text(e), W.headline(e), W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text]; s.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); HB.draw('s21b', () => HB.UI.event(HB.A), () => { V.arg = i; }); e.w.forEach((w) => { const d = ST.diary(T1.P[w], day, HB.now()); if (d && JG.test(txt(typeof d === 'string' ? d : JSON.stringify(d)).replace(/[{}]/g, ''))) bad('a diary reads wrong', JSON.stringify(d)); }); });
    [[fr, 'A late frost.'], [fk, 'A late frost got ' + ST.full(p) + '’s tomatoes.'], [cat, 'Coyotes got ' + ST.full(p) + '’s cat, Smokey.'], [hens, 'Coyotes got three of ' + ST.full(p) + '’s hens.']].forEach((r) => { if (ST.text(T1.ei[r[0]]) !== r[1]) bad('the words', ST.text(T1.ei[r[0]])); }); if (!/^Everybody’s seen the big buck on the ridge\. Nobody’s got him\./.test(ST.text(T1.ei[bb]))) bad('the buck', ST.text(T1.ei[bb]));
    { const g = txt(HB.draw('garden', () => HB.UI.place(HB.A), () => { V.arg = l.i; })); if (g.indexOf('The garden A good-sized garden, kept by ' + p.fn + ' since 1998.') < 0 || !/A late frost got the tomatoes this spring\. Deer have been in it this summer\./.test(g) || !/sparagus .+\. .+ put it in/.test(g)) bad('the garden', (g.match(/The garden.{0,500}/) || [g.slice(-900)])[0]); }
    { const g = txt(HB.draw('jars', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })); if (!/On the shelf Canned 40 jars, /.test(g)) bad('no jars', g.slice(-700)); const m = Z.month(T1, h, ST.dnum(y, 0, 14)), c = Z.CHECK.month(T1, m); if (c) bad('the month', c); if (!m.lines.some((r) => r[0] === 'food' && /^Groceries, with \d+ jars off the shelf$/.test(r[1]))) bad('no jars in January', JSON.stringify(m.lines)); const s = Z.month(T1, h, ST.dnum(y, 7, 14)), c2 = Z.CHECK.month(T1, s); if (c2 || !s.lines.some((r) => /garden coming in/.test(r[1]))) bad('no garden in August', c2 || JSON.stringify(s.lines)); }
    { const g = txt(HB.draw('woods', () => HB.UI.more(HB.A), () => { V.arg = null; })), k = D.BUCKN[0]; if (!/Out in the woods Deer .+ about [\d,]+ Coyotes .+ Fish in the creek/.test(g) || g.indexOf(k + ' About seven years old, and seen six times from deer camp. Nobody’s got him.') < 0 || !/Nobody’s got him\. “.+” .+ “/.test(g)) bad('the woods', (g.match(/Out in the woods.{0,700}/) || [g.slice(0, 700)])[0]); }
    { let n = 0; T1.L.forEach((r) => { const g = W.garden(r); if (!g) return; n++; [g.t].concat(g.rows, g.asp ? [g.asp.t] : []).forEach((t) => { if (t && (JG.test(t) || !/^[A-Z].*\.$/.test(t))) bad('a garden reads wrong', t); }); }); const u = ST.dnum(y, 6, 10); if (!/class="plot"/.test(HB.UI.yardProps(l, { day: u, min: 600 }))) bad('no garden on the Map'); if (/class="plot"/.test(HB.UI.yardProps(l, { day: ST.dnum(y, 0, 10), min: 600 }))) bad('a garden on the Map in January'); console.log('S21-B: ' + n + ' gardens, ' + T1.deer + ' deer.'); }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S21-C (D57): the herd, the light in the barn, the dogs that work and the animal for the fair.
{
  const bad = (w, t) => { fails++; console.log('FAIL S21-C: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 14 * 60; W.use(HB.A); const day = T1.day, y = ST.year(day);
    const l = T1.L.find((q) => q.k === 'farm' && q.biz && !q.biz.closed && q.own >= 0 && !q.corp), o = T1.P[l.own], h = T1.H[o.hh], g = T1.live.map(ST.P).find((r) => r.hh !== o.hh && ST.age(r, day) > 30), fam = l.fam || o.ln;
    if (T1.L.some((q) => q.k === 'farm' && q.biz && !q.biz.closed && q.biz.cats === undefined)) bad('a farm with no word on its cats');
    const mk = (k, w, x, c, m, d) => { const i = X.hold(ST.ev(k, w, { m: m || 1, h: 7, p: l.i, c: c, x: x })); if (d) T1.ei[i].d = d; return i; };
    const cv = mk('calving', [o.id], { fam: fam, hk: 'dairy', n: 30 }, [T1.foundEv]), si = mk('herdsick', [o.id], { fam: fam, hk: 'dairy', n: 24, left: 20, dry: 1 }, [T1.foundEv], 3), sa = mk('herdsale', [o.id], { fam: fam, hk: 'dairy', n: 20, mx: 48 }, [si], 3), sb = mk('herdsale', [o.id], { fam: fam, hk: 'beef', n: 20, mx: 48, end: 1 }, [si], 3), cp = mk('calledpete', [o.id, g.id], {}, [sa]);
    ST.kset(l.biz, 'hd').hd = { k: 'dairy', n: 20, sick: day, ev: si, mx: 48, ck: 3100, cd: 3000 }; ST.kset(l.biz, 'cats').cats = 11;
    const dogs = T1.A.filter((a) => !a.d && a.k === 'dog' && a.hh >= 0 && !a.fx.fl), hd = dogs[0], hu = dogs[1]; hd.job = 'herd'; hd.hh = h.i; hd.tr |= 8; hu.job = 'hunt'; hu.tr |= 16; hu.rp = [64, 11, ST.dnum(y - 1, 9, 3)];
    const kid = T1.live.map(ST.P).find((r) => r.st === 'student' && ST.here(r) && ST.age(r, day) > 10 && ST.age(r, day) < 16);
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear(); const pk = ST.pack();
    [cv, si, sa, sb, cp].forEach((i) => { const e = T1.ei[i], s = [ST.text(e), W.headline(e), W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text, ST.diaryLine ? ST.diaryLine(e, o) || 'x' : 'x']; if (process.env.SHOW) console.log(s.join(' | ')); s.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); HB.draw('s21c', () => HB.UI.event(HB.A), () => { V.arg = i; }); });
    [[cv, 'Calving season at the ' + fam + ' farm: a light on at three.'], [sa, 'The ' + ST.plural(fam) + ' sold the last of the herd. The barn is empty.'], [cp, ST.full(o) + ' called ' + ST.full(g) + ' at the grocery ' + ST.pro(o, 'himself') + ' so ' + ST.pro(g, 'he') + ' didn’t hear it from somebody else.']].forEach((r) => { if (ST.text(T1.ei[r[0]]) !== r[1]) bad('the words', ST.text(T1.ei[r[0]])); }); if (ST.text(T1.ei[si]).indexOf('Half the ' + fam + ' herd is gone.') !== 0) bad('the words', ST.text(T1.ei[si]));
    { const t = W.skipSay({ days: 7, e: T1.ei[sa], n: 3 }, 7); if (!/sold the last of the herd\.$/.test(t.text) || t.pose !== 'sad') bad('Roger after a skip', JSON.stringify(t)); const b = W.skipBig(T1, sa - 1, [], { day: day, hour: 14 }); if (!b || b.k !== 'herdsale') bad('a herd sold loses the skip', b && b.k); }
    { const t = txt(HB.draw('herd', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })); if (!/The herd .*Milking 20 cows The last milk check \$[\d,]+ A hundred pounds of milk \$[\d.]+ The most it ever had 48 Barn cats About 11/.test(t)) bad('the herd card', t.slice(t.indexOf('The herd'), t.indexOf('The herd') + 500)); }
    { const m = ST.dnum(y, 2, 9); let n = 0; for (let d = 0; d < 12 && !n; d++) { const z = HB.UI.litHomes({ day: m + d, hour: 3, min: 180 }); if ((z[l.i] || []).some((x) => x[1] === 'calving')) n++; } if (!n) bad('no light at the farm in March'); const z = HB.UI.litHomes({ day: ST.dnum(y, 6, 9), hour: 3, min: 180 }); if ((z[l.i] || []).some((x) => x[1] === 'calving')) bad('calving in July'); }
    { const t = txt(HB.draw('herder', () => HB.UI.animal(HB.A), () => { V.arg = hd.i; V.tab = 'now'; })); if (!/Work Job Brings the cows in Looks after 20 head/.test(t)) bad('the herding dog', t.slice(0, 600)); const u = txt(HB.draw('hound', () => HB.UI.animal(HB.A), () => { V.arg = hu.i; V.tab = 'now'; })); if (!/Coons treed 64 Best night Eleven, .*What another hunter would give \$[\d,]+/.test(u)) bad('the hound', u.slice(0, 700)); }
    if (kid) { const f0 = kid.fp; kid.fp = { k: 'steer', d: day, ev: T1.foundEv, pl: l.i }; let n = 0; for (let d = 0; d < 30; d++) { const w = ST.whereIs(kid, ST.dnum(y, 6, 1) + d, 19); if (w.act === 'walking the steer' && w.pl === l.i) n++; } if (n < 8) bad('nobody walks the steer', n + ' evenings of 30'); kid.fp = f0; }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S20-C (D88, D91): cars and trucks with a whole life, and the paper trail.
{
  const bad = (w, t) => { fails++; console.log('FAIL S20-C: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; let day = T1.day; T1.min = 14 * 60; W.use(HB.A);
    const h = T1.H.find((q) => !q.gone && q.truck && q.pl >= 0 && T1.L[q.pl].k === 'home' && T1.L[q.pl].pt && !T1.L[q.pl].blk && ST.adults(q).length > 1), p = ST.adults(h)[0], a = T1.live.map((i) => T1.P[i]).find((q) => q.hh !== p.hh && ST.age(q, day) > 30), v = ST.veh(h), dead = T1.P.find((q) => q.d && q.d > 0);
    const mk = (k, w, x, d) => { const i = X.hold(ST.ev(k, w, { m: 1, h: 10, p: h.pl, c: [T1.foundEv], x: x })); if (d) T1.ei[i].d = d; return i; }, x0 = ST.vehX(v), evs = [];
    evs.push(mk('handmedown', [p.id, a.id], x0), mk('handmedown', [p.id, dead.id], x0), mk('onblocks', [p.id], Object.assign({ ln: p.ln }, x0)), mk('soldtruck', [p.id], Object.assign({ to: a.id }, x0)), mk('soldtruck', [p.id], x0), mk('moment', [p.id], Object.assign({ t: '{0}’s {v} broke down on the county road.', c: 'money' }, x0)), mk('moment', [p.id], { t: '{0} pulled up in a new {m}. People noticed.', c: 'town', mk: v.mk, y: v.y, vh: v.i }));
    const cr = mk('crash', [p.id], { at: 'creek', vh: v.i }); v.own = [[a.hh, day - 9000, 1, a.id, -1], [h.i, day - 3000, 3, p.id, a.id]]; v.wr = [[cr, day, 0, 'creek'], [evs[0], day - 2000, 1, 'the light pole by the school'], [evs[0], day - 900, 2, ''], [evs[0], day - 100, 3, T1.L[h.pl].st]]; v.mark = [0, 3];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    evs.concat(cr).forEach((i) => { const e = T1.ei[i], s = ST.text(e), g = txt(HB.draw('s20c', () => HB.UI.event(HB.A), () => { V.arg = i; })); if (process.env.SHOW) console.log(s + ' | ' + W.headline(e)); if (JG.test(s) || !/[.]$/.test(s) || JG.test(W.headline(e))) bad('the words of ' + e.k, s + ' | ' + W.headline(e)); if (!/and everybody who has had it/.test(g)) bad(e.k + ' has no way to the truck', g.slice(0, 300)); if (e.k !== 'crash' && ST.printable(e)) bad(e.k + ' is in the paper', s); if (e.k === 'moment' && JG.test(ST.firstPerson(e, p))) bad('a moment in the diary', ST.firstPerson(e, p)); });
    // Every make of every year and every mark reads; the page says it all in one line.
    let nv = 0; T1.V.forEach((q) => { nv++; const s = W.vehSum(q); if (JG.test(s) || !/^The ’\d\d [A-Z]\w+( with .+)?: .*owners?.*\.$/.test(s)) bad('one line for it', s); });
    if (new Set(D.VMARK).size !== D.VMARK.length || D.VMARK.length < 12) bad('the marks repeat');
    { const g = txt(HB.draw('vehicle', () => HB.UI.vehicle(HB.A), () => { V.arg = v.i; })); if (!/The ’\d\d \w+ with the green door: two owners, .*On the clock now About [\d,]+ miles How it runs .*What it has been through 4 (Rolled|Wrecked) (at|on) the creek bridge .*Ran into the light pole.*Caught out in the hail.*Broke an axle.*Who has had it .*Bought it n.*Bought it from /.test(g)) bad('the truck’s page', g); }
    { const g = HB.draw('house', () => HB.UI.hh(HB.A), () => { V.arg = h.i; }); if (g.indexOf('data-act="vehicle" data-arg="' + v.i + '"') < 0) bad('no way from the driveway to the truck'); }
    { const l = T1.L[h.pl]; v.at = ['b', day - 800, l.i, day + 900]; l.blk = v.i; const t = h.truck; h.truck = null; const g = txt(HB.draw('place', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })), s = W.vehSum(v); if (!/with the green door, up on blocks out back\./.test(g)) bad('nothing on blocks from the street', g.slice(0, 900)); if (!/, on blocks behind the .+ place since \d{4}\.$/.test(s)) bad('on blocks, in one line', s); if (HB.UI.yardProps(l, { day: day, hour: 12 }).indexOf('class="blk"') < 0) bad('nothing drawn on the Map'); if (!/On blocks|on blocks/.test(txt(HB.draw('blocks', () => HB.UI.vehicle(HB.A), () => { V.arg = v.i; })))) bad('the page of one on blocks'); ['s', 't', 'a', 'd', 'k'].forEach((k) => { v.at = [k, day - 500]; const z = W.vehSum(v); if (JG.test(z)) bad('where it went', z); }); v.at = null; delete l.blk; h.truck = t; }
    // (S22 PREP) One a year old is worth most of what it was new, an old one little, a worn one less, and the notice board asks what
    // the town pays; and a house names a family's pencil marks once, a married daughter's among them.
    { const w = (o, c) => ST.vehWorth({ y: 2020 - o, c: c }, 2020); if (!(w(0, 98) > 8500 && w(1, 95) > 7000 && w(5, 70) < w(2, 70) && w(5, 30) < w(5, 70) && w(25, 50) < 600 && w(40, 0) >= 200)) bad('what one is worth', [w(0, 98), w(1, 95), w(5, 70), w(25, 50), w(40, 0)].join(' ')); if (Math.abs(W.truckAsk({ y: 2015, c: 60 }, 2020) - w(5, 60)) > 25) bad('the notice board asks another price'); }
    ST.T.L.forEach((l) => { const m = l.mk ? W.houseMarks(l).filter((x) => /^Pencil/.test(x.t)) : [], L = m.length ? m[0].t.match(/the \S+ kids/g) : []; if (L.some((x, i) => L.indexOf(x) !== i)) bad('a family twice on the doorframe', m[0].t); });
    // (S20-S21 review) No two things alike share a name; a used one never says one owner; who it came from fits the name above.
    T1.live.forEach((i) => { const N = W.thingNames(ST.thingsBy(i)); if (new Set(N).size !== N.length && ST.thingsBy(i).length < 3) bad('two things with one name', N.join(' / ')); N.forEach((t) => { if (JG.test(t)) bad('a thing’s name', t); }); });
    T1.V.forEach((q) => { const s = W.vehSum(q); if (W.vehUsed(q) && /: one owner/.test(s)) bad('used, and one owner', s); q.own.forEach((r, j) => { const t = W.vehOwner(q, j); if (JG.test(t) || /somebody in town/.test(t) || (j && r[2] === 3 && !(j === 1 && q.own.length > 5) && r[4] >= 0 && q.own[j - 1][3] !== r[4] && !/, .+(’s|the same house as)/.test(t))) bad('who had it', t + ' ' + JSON.stringify(q.own)); }); });
    { const a = Object.assign({}, v, { mk: 5 }), b = Object.assign({}, v, { mk: 0 }); if (HB.UI.vehPic(a) === HB.UI.vehPic(b).replace(/x/, 'x') || !ST.isCar(a) || ST.isCar(b)) bad('a Buick drawn as a truck'); }
    T1.H.filter((q) => !q.gone && q.m.length).forEach((q) => { const m = Z.month(T1, q, day), c = Z.CHECK.month(T1, m); if (c) bad('the month', c); if (m.lines && m.lines.some((r) => /[Ee]verything else/.test(r[1]))) bad('everything else twice', JSON.stringify(m.lines)); });
    { const t = T1.thg.find((x) => x.hist.length === 1), u = Object.assign({}, t, { hist: [[T1.live[3] === t.hist[0][0] ? T1.live[4] : T1.live[3], day - 9000, 0]] }), z = Object.assign({}, t, { hist: [[t.hist[0][0], day - 9000, 0]] }), a = W.thingNames([t, u]), b = W.thingNames([t, z]); if (a[0] === a[1] || !/ \(first .+’s\)$/.test(a[1]) || !/ \(\d{4}\)$/.test(b[1])) bad('two alike', a.concat(b).join(' / ')); }
    T1.live.forEach((i) => { const c = W.chores(T1.P[i]); if (c && JG.test(JSON.stringify(c.rows.map((r) => r.t).concat(c.sec || '')).replace(/^\[|\]$/g, ''))) bad('around the house', JSON.stringify(c)); });
    // Whoever rents gets no letter from the bank, and a place that closed says so and signs its name.
    { const ap = T1.L.find((r) => r.k === 'apts'), r = Z.papers(T1, { i: -5, k: 'foreclosed', w: [p.id], d: day, h: 9, c: [], p: ap ? ap.i : h.pl, x: { own: 0 } }), s = r.lines.join(' '), c = Z.papers(T1, { i: -6, k: 'laidoff', w: [p.id], d: day, h: 9, c: [], p: T1.millId, x: { k: 'closed', yrs: 4 } }).lines; if (/bank|business/.test(r.eye + s) || !/^Signed/.test(r.lines[r.lines.length - 1])) bad('a tenant’s notice', r.eye + s); if (!/closed the doors for good/.test(c[1]) || c[c.length - 1].indexOf(T1.L[T1.millId].n.replace(/^The /, '')) < 0) bad('the last check from a closed place', c.join(' / ')); }
    // Papers: every kind that leaves one, read and checked; the page has the button; a kid leaves none.
    const n = {}; T1.E.forEach((e) => { const o = Z.papers(T1, e); if (o.none) return; if ((n[e.k] = (n[e.k] || 0) + 1) > 25) return; const w = Z.CHECK.papers(T1, o); if (w) bad('papers', w); if (process.env.SHOW && n[e.k] < 3) console.log(o.title + ' / ' + o.lines.join(' / ') + ' / ' + o.mark); if (e.w.some((i, q) => e.d - T1.P[i].b < 6574 && !(e.k === 'birth' && !q) && !(e.k === 'will' && q))) bad('a paper about somebody under 18', ST.text(e)); });
    ['wedding', 'birth', 'funeral', 'will', 'laidoff', 'jailed', 'charged'].forEach((k) => { if (!n[k]) bad('no paper for a ' + k, JSON.stringify(n)); });
    { const e = T1.E.filter((x) => x.k === 'wedding' && !Z.papers(T1, x).none).pop(); if (e && !/Papers: the invitation/.test(txt(HB.draw('wpaper', () => HB.UI.event(HB.A), () => { V.arg = e.i; })))) bad('no Papers button on a wedding'); const s = txt(HB.UI.paperSheet(HB.A, e.i)); if (!/would like you/.test(s)) bad('the invitation', s); }
    // Christmas: a household with a DUI in the year says nothing of it, and the player is told.
    { const y = ST.year(day) - 1, d = ST.dnum(y, 5, 9); T1.E = T1.E.filter((e) => ST.year(e.d) !== y || e.w.every((i) => h.m.indexOf(i) < 0)); T1.day = ST.dnum(y, 11, 20); const du = { i: ++T1.eid, k: 'dui', w: [p.id], d: d, h: 23, m: 2, p: -1, c: [], x: {} }; T1.E.push(du); T1.E.sort((q, r) => q.d - r.d || q.i - r.i); T1.ei[du.i] = du; ST.C.day = T1.day; W.cache.clear(); Z.clear(); const o = Z.xmas(T1, h, y), w = Z.CHECK.papers(T1, o); if (w) bad('the letter', w);
      if (o.none || !o.mark || o.omit.indexOf(du.i) < 0 || /drunk|picked up|dui|arrest/i.test(o.lines.join(' '))) bad('the letter and the DUI', JSON.stringify(o)); const g = txt(HB.draw('xmas', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })); if (!/Papers: the Christmas letter/.test(g)) bad('no letter on the household page in December', g.slice(-500)); const s = txt(HB.UI.paperSheet(HB.A, 'x:' + h.i + ':' + y)); if (!/Dear friends, .*Merry Christmas from .*Only you know: not how it was .*drunk driving/.test(s)) bad('the letter’s card', s);
      let nl = 0; T1.H.forEach((q) => { const z = Z.xmas(T1, q, y); if (z.none) return; nl++; const c = Z.CHECK.papers(T1, z); if (c) bad('a letter', c); if (q.m.length === 1 && /\b(we|us|our)\b/i.test(z.lines.slice(1, -1).join(' ').replace(/“[^”]*”/g, ''))) bad('one person says we', z.lines.join(' / ')); if (process.env.SHOW && nl < 12) console.log(z.lines.join(' / ') + ' / ' + z.omit.map((i) => T1.ei[i].k)); }); if (nl < 40) bad('only ' + nl + ' letters'); T1.day = day; ST.C.day = day; if (/Christmas letter/.test(HB.draw('nox', () => HB.UI.hh(HB.A), () => { V.arg = h.i; })) && ST.ymd(day).m !== 11 && ST.ymd(day).m !== 0) bad('a Christmas letter in ' + ST.dateStr(day)); 
      const bent = Object.assign({}, o, { mark: false }); if (!Z.CHECK.papers(T1, bent)) bad('a letter with no mark goes unnoticed'); }
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S20-C: ' + nv + ' cars and trucks read, papers ' + JSON.stringify(n) + '.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S19-A (D65, D73): on the book, and where a family shops.
{
  const bad = (w, t) => { fails++; console.log('FAIL S19-A: ' + w + (t ? ': ' + String(t).slice(0, 400) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  /;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 14 * 60; W.use(HB.A); W.cache.clear(); Z.clear();
    const S = T1.L.filter((l) => l.biz && !l.biz.closed && !l.biz.pub && ST.D.TABK[l.k] && l.own >= 0), l = S.find((x) => x.k === 'grocery') || S.find((x) => ST.SHOPK[x.k]) || S[0], o = T1.P[l.own], hs = T1.H.filter((h) => !h.gone && h.m.length && h.i !== o.hh && ST.adults(h).length).slice(0, 4);
    S.forEach((x) => ST.kdel(x.biz, 'tab')); const evs = [], mk = (k, w, x, c, m) => { const i = X.hold(ST.ev(k, w, { m: m, p: l.i, c: c, x: x })); evs.push(T1.ei[i]); return i; }, hd = hs.map((h) => ST.adults(h)[0]), ln = (i) => ST.hhName(hs[i]);
    const ob = mk('onbook', [hd[0].id, o.id], { ln: ln(0), k: l.k }, [T1.foundEv], 1), tc = mk('tabcalled', [hd[1].id, o.id], { ln: ln(1), n: 310, k: l.k }, [ob], 2), to = mk('tornout', [hd[2].id, o.id], { ln: ln(2), n: 240, k: l.k }, [T1.foundEv, ob], 3);
    ['bar', 'pharmacy', 'feed', 'hardware'].forEach((k) => mk('onbook', [hd[0].id, o.id], { ln: ln(0), k: k }, [T1.foundEv], 1)); [[-1, 'g'], [T1.millId, 'p'], [undefined, 'p']].forEach((r) => mk('leftstore', [hd[3].id], { ln: ln(3), to: r[0], y: r[1], k: l.k }, [tc], 1));
    const tab = {}; tab[hs[0].i] = [240, day - 70, day - 30, ob, 0, 0]; tab[hs[1].i] = [310, day - 300, day - 200, tc, 2, day - 20]; ST.kset(l.biz, 'tab').tab = tab;
    ST.kset(hs[0], 'shop').shop = { [l.k]: [l.i, 'b', ob] }; ST.kset(hs[3], 'shop').shop = { [l.k]: [-1, 'g', tc] };
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; const pk = ST.pack(); W.cache.clear(); Z.clear();
    evs.forEach((e) => { const t = [ST.text(e), W.headline(e), W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text]; t.forEach((x) => { if (!x || JG.test(x)) bad(e.k + ' reads wrong', x); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); e.w.forEach((i) => { const d = ST.diary(T1.P[i], day, HB.now()); if (d && JG.test(txt(typeof d === 'string' ? d : JSON.stringify(d)).replace(/[{}]/g, ''))) bad('a diary reads wrong', JSON.stringify(d)); }); const pg = txt(HB.draw(e.k, () => HB.UI.event(HB.A), () => { V.arg = e.i; })); if (pg.length < 60) bad('no page for ' + e.k); if (ST.printable(e) !== (e.k === 'tornout')) bad('what the paper prints', e.k); });
    if (!/tore out the pages and burned them in the stove\./.test(ST.text(T1.ei[to])) || !/owes nothing/.test(W.skipSay({ e: T1.ei[to], days: 7 }).text)) bad('the pages', ST.text(T1.ei[to]));
    const bk = txt(HB.draw('books', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'books'; })), at = bk.indexOf('On the book: 2 families'), who = bk.indexOf('The ' + ST.plural(ln(0))); if (at < 0 || bk.indexOf('Only you know') < at || who < bk.indexOf('Only you know') || !/called in/.test(bk)) bad('the book on the shop\u2019s page', bk.slice(0, 900));
    const rg = txt(HB.draw('regs', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'regs'; })); if (!/Who shops here \d+ of \d+ homes/.test(rg) || !/Drive to Milford instead/.test(rg)) bad('who shops here', rg.slice(0, 500));
    const h0 = txt(HB.draw('hh', () => HB.UI.hh(HB.A), () => { V.arg = hs[0].i; })), h3 = txt(HB.draw('hh', () => HB.UI.hh(HB.A), () => { V.arg = hs[3].i; })); if (!/Owes .*on the book since .*\$\d+/.test(h0) || !/Shops at .*Let them pay later in a hard year/.test(h0) || !/Shops at the stores in Milford Over a grudge/.test(h3)) bad('the household', h0.slice(0, 900) + ' / ' + h3.slice(0, 700));
    // Two of a kind: the button, and the Map in their colours.
    if (ST.pack() !== pk) bad('looking changed the town'); Object.assign(ST, dice); const u = T1.L.find((x) => x !== l && x.biz && !x.biz.closed && !x.biz.pub && x.k !== 'mill' && x.k !== 'farm' && x.own >= 0), k0 = u.k; u.k = l.k; ST.placesChanged(); hs[2].shop = undefined; ST.kset(hs[2], 'shop').shop = { [l.k]: [u.i, 'p', -1] }; W.cache.clear(); Z.clear(); ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); };
    if (!/data-act="mstore"/.test(HB.draw('regs2', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'regs'; }))) bad('no button for the Map'); const m0 = HB.draw('map', () => HB.UI.map(HB.A), () => { V.mst = null; }), m1 = HB.draw('map in colour', () => HB.UI.map(HB.A), () => { V.mst = l.k; }); if (/Shops at/.test(m0) || !/Shops at/.test(m1) || !/Shops in Milford/.test(m1) || !HB.UI.STOREC.slice(0, 2).every((c) => m1.indexOf('stroke="' + c + '"') > 0)) bad('the Map in the stores\u2019 colors'); V.mst = null; u.k = k0;
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S19-A: ' + evs.length + ' lines about the book, the shop\u2019s page, the household and the Map.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S19-B (D69, D70, D72, D75): the machines, the inspector, the owner's worries, weddings and funerals at the till.
{
  const bad = (w, t) => { fails++; console.log('FAIL S19-B: ' + w + (t ? ': ' + String(t).slice(0, 400) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  /;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day, y = ST.year(day); T1.min = 20 * 60; W.use(HB.A); W.cache.clear(); Z.clear();
    const S = T1.L.filter((l) => l.biz && !l.biz.closed && !l.biz.pub && D.EQUIP[l.k] && l.own >= 0 && l.k !== 'trades'), l = S.find((x) => D.INSPECT[x.k] && x.db && ST.shopHours(T1, x, day)) || S.find((x) => D.INSPECT[x.k]) || S[0], o = T1.P[l.own], b = l.biz, evs = [], q = T1.live.map((i) => T1.P[i]).find((p) => p.id !== o.id && ST.age(p, day) > 30);
    const mk = (k, w, x, c, m, p) => { const i = X.hold(ST.ev(k, w, { m: m, p: p == null ? l.i : p, h: 16, c: c, x: x })); evs.push(T1.ei[i]); return i; }, hw = X.hold(ST.ev('heatwave', [], { m: 1, c: [T1.foundEv], x: { n: 97 } }));
    const last = mk('eqfail', [o.id, q.id], { it: 'walkin', y: y - 16, n: 16, do: 'no', ch: 1 }, [hw], 1); Object.keys(D.EQ).forEach((k) => ['new', 'fix', 'no'].forEach((d) => mk('eqfail', [o.id], k === 'sign' ? { it: k, y: y - 20, n: 20, lt: 'S', do: d === 'new' ? d : 'no' } : { it: k, y: y - 9, n: 9, do: d }, [k === 'cooler' ? hw : T1.foundEv], 1)));
    const lo = mk('inspected', [o.id], { n: 71, y: 'icer' }, [T1.foundEv], 2); [[98, ''], [88, ''], [84, 'dates'], [80, 'cats'], [79, 'kitchen'], [60, 'taps']].forEach((r) => mk('inspected', [o.id], { n: r[0], y: r[1] }, [T1.foundEv], 1));
    ST.kset(b, 'eq').eq = [['walkin', y - 16, 0, last], ['fryer', y - 3, 0, 0], ['roof', y - 40, 0, 0], ['sign', y - 20, 0, 0]]; ST.kset(b, 'sgn').sgn = [1, day - 4000, last]; ST.kset(b, 'hs').hs = [71, day - 10, 'icer', lo]; if (ST.K(T1).ros) ST.K(T1).ros = null;
    const need = ST.payDue(l); if (need > 0) ST.mvSet('b', l, Math.round(need * 0.6), 'test');
    // A wedding and a funeral today, ordered here and at another shop.
    const u = S.find((x) => x !== l && ST.shopHours(T1, x, day)) || l, a1 = T1.live.map((i) => T1.P[i]).find((p) => p.sex === 'f' && p.sp >= 0), dd = T1.P.find((p) => p.d && p.sex === 'f' && p.d - p.b > 25000);
    const we = mk('wedding', [a1.id, a1.sp], { ln0: a1.ln, ord: [[u.i, 'cake', 60, -1, 0, 0], [u.i, 'flowers', 70, -1, 0, 0], [u.i, 'hair', 24, o.id, 0, 0], [u.i, 'rooms', 112, -1, 0, 0]] }, [T1.foundEv], 3, -1), fu = mk('funeral', [dd.id], { n: 60, fh: 0, pb: [], sp: null, ord: [[u.i, 'flowers', 150, -1, 0, 0], [u.i, 'viewing', 24, u.own, 4, 1962], [u.i, 'food', 80, -1, 0, 0]] }, [T1.foundEv], 2, -1);
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; const pk = ST.pack(); W.cache.clear(); Z.clear();
    evs.forEach((e) => { const own = e.k === 'eqfail' || e.k === 'inspected', t = [ST.text(e), W.headline(e)].concat(own ? [W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text] : []); t.forEach((x) => { if (!x || JG.test(x)) bad(e.k + ' reads wrong', x); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); const pg = txt(HB.draw(e.k + e.i, () => HB.UI.event(HB.A), () => { V.arg = e.i; })); if (pg.length < 60) bad('no page for ' + e.k); if (own && !ST.printable(e)) bad('the paper leaves out', e.k); });
    [o, q].forEach((p) => { const d = ST.diary(p, day, HB.now()); if (d && JG.test(txt(typeof d === 'string' ? d : JSON.stringify(d)).replace(/[{}]/g, ''))) bad('a diary reads wrong', JSON.stringify(d)); });
    if (!/walk-in at .* quit at 4 PM in the heat\. They had the .* in the church freezer by 6 PM\./i.test(ST.text(T1.ei[last]))) bad('the walk-in', ST.text(T1.ei[last])); if (!/gave .* a 71\. The ice machine is past its time\./.test(ST.text(T1.ei[lo]))) bad('the score', ST.text(T1.ei[lo]));
    const dy = txt(HB.draw('day', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'day'; })), sy = txt(HB.draw('story', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'story'; }));
    if (!/In the window: 71 \(old ice machine\)/.test(dy)) bad('the score in the window', dy.slice(0, 900)); if (need > 0 && !/Only you know On .*\u2019s mind: payroll Friday is \$[\d,]+ and there\u2019s (nothing|\$[\d,]+)( once the suppliers are paid)?\./.test(dy)) bad('what is on the owner\u2019s mind', dy.slice(0, 900)); if (!/The building .*The sign has read \u201c.*Walk-in cooler Broken since \d+/.test(sy) || !/Roof 40 years old, past its time/.test(sy)) bad('the building', sy.slice(0, 900));
    HB.draw('till', () => HB.UI.place(HB.A), () => { V.arg = u.i; V.tab = 'day'; }); const tp = Z.till(u, day).lines.map((x) => x.t).join(' / '); if (ST.shopHours(T1, u, day)) { const m = Z.CHECK.till(T1, Z.till(u, day)); if (m) bad('the tape', m); if (!/for the viewing\. Thursday wash and set, same as every week since 1962/.test(tp) || !/The cake for /.test(tp)) bad('the orders on the tape', tp.slice(0, 1200)); }
    if (!/Ordered in town/.test(txt(HB.draw('wed', () => HB.UI.event(HB.A), () => { V.arg = we; }))) || !/Food for after /.test(txt(HB.draw('fun', () => HB.UI.event(HB.A), () => { V.arg = fu; })))) bad('the orders on the event\u2019s page');
    let n = 0; S.forEach((x) => { for (let i = 1; i < 4; i++) { const r = Z.storeYear(x, y - i), m = Z.CHECK.storeYear(T1, r); if (m) bad('the year at a shop', m); if (r) { n++; r.t.forEach((t) => { if (JG.test(t)) bad('the year at a shop reads', t); }); } } }); if (!n) bad('no shop has a year to tell of');
    const wo = [['payroll', -1, -1]].map(() => W.payLine({ need: 1840, cash: 1210 })); if (!/^Payroll Friday is \$[\d,]+ and there\u2019s \$[\d,]+\.$/.test(wo[0])) bad('the payroll', wo[0]); const f0 = ST.inspector(y); if (!f0.fn || !f0.ln) bad('no inspector'); ['licence'].forEach((k) => { if (!D.ISSUES[k] || (D.EDTITLE[k] || []).length !== 4) bad('no words for the license'); });
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S19-B: ' + evs.length + ' lines about machines, scores and orders, ' + n + ' years at a shop.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S19-C (D35, D66, D74): the counter, the rules of the bar, and a shop's whole life.
{
  const bad = (w, t) => { fails++; console.log('FAIL S19-C: ' + w + (t ? ': ' + String(t).slice(0, 400) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|  /;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V, day = T1.day; T1.min = 21 * 60; W.use(HB.A); W.cache.clear(); Z.clear();
    const S = Z.shops(T1).filter((l) => l.own >= 0), l = S.find((x) => D.TABK[x.k] && x.k !== 'bar') || S[0], bar = S.find((x) => x.k === 'bar'), ad = T1.live.map((i) => T1.P[i]).filter((p) => ST.age(p, day) > 30 && p.id !== l.own), a = ad[0], q = ad[1], evs = [], mk = (k, w, x, c, m, p) => { const i = X.hold(ST.ev(k, w, { m: m, p: p == null ? l.i : p, h: 16, c: c, x: x })); evs.push(T1.ei[i]); return i; };
    const rt = X.hold(ST.ev('retired', [q.id], { m: 2, p: l.i, c: [T1.foundEv], x: { role: 'owner', yrs: 30 } })), ho = mk('handover', [a.id, q.id], { amt: 24000, mo: 200, yrs: 12, how: 'hand', on: 'Zeller\u2019s Store' }, [rt], 3), lp = mk('lastpayment', [a.id, q.id], { on: 'Zeller\u2019s Store', yrs: 10, to: -1 }, [ho], 2); mk('lastpayment', [a.id, q.id], { on: '', yrs: 11, to: -1 }, [ho], 2);
    const bp = bar ? bar.i : l.i, nt = X.hold(ST.ev('fight', [a.id, q.id], { m: 2, p: bp, h: 22, c: [T1.foundEv], x: { t: 'the election' } })), rl = {}; Object.keys(D.BARRULES).forEach((k) => { rl[k] = mk('barrule', [a.id], k === 'ends' ? { r: k, a: a.id, b: q.id } : { r: k }, [nt], 1, bp); }); const jr = mk('help', [a.id, q.id], { k: 'jar', n: 340, g: 14 }, [T1.foundEv], 1, bp);
    const dn = T1.D.length; T1.D.push({ i: dn, a: q.id, b: l.own, bh: -1, amt: 24000, d: day - 900, ev: ho, paid: 0, bad: 0, hs: l.i, left: 18000, mo: 200 }); ST.kset(l.biz, 'shk').shk = dn; ST.kset(l, 'on').on = ['Zeller\u2019s Store', day - 900, q.id];
    if (bar) { ST.kset(bar.biz, 'rules').rules = ['pol', 'keys', 'cut', 'out', 'ends'].map((k) => [k, nt, day - 20, rl[k]]); ST.kset(bar.biz, 'jar').jar = [q.id, day - 5, 340, T1.foundEv, jr]; }
    // Everybody at the store today is on its book.
    ST.kdel(l.biz, 'tab'); let sd = day; for (let i = 0; i < 7 && !Z.till(l, sd).lines.some((x) => x.id >= 0 && x.k !== 'del'); i++) sd--; const tp = Z.till(l, sd).lines.filter((x) => x.id >= 0 && x.k !== 'del'), tab = {}; tp.forEach((x) => { tab[T1.P[x.id].hh] = [120, sd - 40, sd - 30, T1.foundEv, 0, 0]; }); if (!tp.length) bad('nobody on the tape'); ST.kset(l.biz, 'tab').tab = tab;
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; const pk = ST.pack(); W.cache.clear(); Z.clear();
    evs.forEach((e) => { const t = [ST.text(e), W.headline(e), W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text]; t.forEach((x) => { if (!x || JG.test(x)) bad(e.k + ' reads wrong', x); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); const pg = txt(HB.draw(e.k + e.i, () => HB.UI.event(HB.A), () => { V.arg = e.i; })); if (pg.length < 60) bad('no page for ' + e.k); if (e.k !== 'help' && e.k !== 'barrule' && !ST.printable(e)) bad('the paper leaves out', e.k); });
    [a, q].forEach((p) => { const d = ST.diary(p, day, HB.now()); if (d && JG.test(txt(typeof d === 'string' ? d : JSON.stringify(d)).replace(/[{}]/g, ''))) bad('a diary reads wrong', JSON.stringify(d)); });
    if (!/made the last payment on Zeller\u2019s Store\. The sign still says /.test(ST.text(T1.ei[lp])) || !/on a handshake: ten years of payments\.$/.test(ST.text(T1.ei[ho]))) bad('the hand-over', ST.text(T1.ei[ho]) + ' ' + ST.text(T1.ei[lp]));
    // The counter: a household on the book hears about its tab, and nobody else does.
    let n = 0, tb = 0; tp.forEach((x) => { const o = Z.counter(T1, l, sd, x.id, x.h), m = Z.CHECK.counter(T1, o); if (m) bad('the counter', m); if (o.none) return; n++; if (o.k === 'tab') tb++; else if (o.k !== 'one' && o.k !== 'cut') bad('no word of the tab', o.lines.map((y) => y.t).join(' ')); if (o.k === 'tab') { const sh = txt(HB.UI.counterSheet(HB.A, l, sd, x.id, x.h)); if (!/At the counter .*behind the counter/.test(sh) || !/Only you know The .* owe \$/.test(sh) || !/tab|book|write it down/i.test(sh) || JG.test(sh)) bad('the sheet', sh); } }); if (tp.length && !tb) bad('no counter talk mentions the tab (' + n + ' of ' + tp.length + ')');
    // A family that was told no more on the book, or whose tab was called in, never says to put it on the tab (S18-S19 review).
    { const T9 = l.biz.tab, was = {}; let cu = 0; for (const i in T9) was[i] = T9[i].slice(); [1, 2].forEach((s) => { for (const i in T9) { T9[i][4] = s; T9[i][5] = T9[i][1]; } Z.clear(); W.cache.clear(); Z.till(l, sd).lines.filter((x) => x.id >= 0 && x.k !== 'del').forEach((x) => { const h = T1.P[x.id].hh; if (!(h in T9)) return; const o = Z.counter(T1, l, sd, x.id, x.h), m = Z.CHECK.counter(T1, o); if (m) bad('the counter', m); if (o.none || o.k === 'one') return; cu++; if (o.k !== 'cut' || /on the (tab|book)|write it down/i.test(o.lines.map((y) => y.t).join(' '))) bad('cut off, and still on the tab', o.lines.map((y) => y.t).join(' ')); }); }); for (const i in was) { T9[i][4] = was[i][4]; T9[i][5] = was[i][5]; } if (tp.length && !cu) bad('nobody was told to pay cash'); Z.clear(); W.cache.clear(); }
    let k = {}, c = 0; S.forEach((x) => { for (let i = 0; i < 3; i++) Z.till(x, day - i).lines.forEach((r) => { if (!(r.id >= 0) || r.k === 'del') return; const o = Z.counter(T1, x, day - i, r.id, r.h), m = Z.CHECK.counter(T1, o); if (m) bad('the counter', m); if (!o.none) { c++; k[o.k] = 1; } }); const m = Z.CHECK.shopLife(T1, Z.shopLife(x)); if (m) bad('a shop\u2019s life', m); });
    if (c < 20) bad('only ' + c + ' talks at a counter');
    HB.draw('day', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'day'; V.sday = [l.i, day - sd]; }); if (tp.length && !/data-act="counter"/.test(HB.UI.tillCard(HB.A, l))) bad('the tape does not open the counter'); V.sday = null;
    const sy = txt(HB.draw('story', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = 'story'; })); if (!/Its whole life .*90 payments to go, to .*The papers say Zeller\u2019s Store\. Everybody still says /.test(sy)) bad('its whole life', sy.slice(0, 1500));
    if (bar) { const by = txt(HB.draw('bar', () => HB.UI.place(HB.A), () => { V.arg = bar.i; V.tab = 'day'; })); if (!/House rules No politics at the bar since .*The night .*sit at opposite ends/.test(by) || !/A jar on the bar For /.test(by)) bad('the house rules', by.slice(0, 1200)); }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x)); console.log('S19-C: ' + evs.length + ' lines, ' + c + ' talks at a counter (' + Object.keys(k).join(', ') + '), ' + tb + ' about a tab.');
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S22-A (D71): the mill's page, its customers coming and going, and the board at the gate.
{
  const bad = (w, t) => { fails++; console.log('FAIL S22-A: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, D = ST.D, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 14 * 60; W.use(HB.A); const day = T1.day, l = T1.L[T1.millId], b = l.biz, o = l.own >= 0 ? [l.own] : [], p = b.staff.map(ST.P).find((q) => ST.lineOf(T1, q) >= 0), evs = [];
    if (b.closed || !p) throw new Error('seed 7 has no mill to look at');
    const mk = (k, w, x, c, m) => { const i = X.hold(ST.ev(k, w, { m: m || 2, h: 7, p: l.i, c: c, x: x })); evs.push(i); return i; };
    ['gone', 'strike', 'hard', 'old', 'price'].forEach((w, i) => mk('lostcustomer', o, { ci: i, pc: 31 - i * 5, why: w, to: w === 'gone' ? '' : 'Ohio' }, [T1.foundEv], 4)); mk('newcustomer', o, { ci: 0, pc: 30, yrs: 5 }, [evs[0]], 3);
    const hu = ['back', 'arm', 'wrist', 'leg', 'knee', undefined].map((k) => mk('hurt', [p.id], k ? { pt: k, ln: 1 } : { ln: 0 }, [T1.foundEv]))[1];
    const bz = mk('board', [p.id], { n: 1470, ln: 1, pt: 'arm', rec: 1, near: 1 }, [hu], 3), cake = mk('board', [p.id], { n: 460, ln: 1, pt: 'arm' }, [hu], 3), died = mk('board', [p.id], { n: 460, ln: 1, pt: '' }, [hu], 3); [365, 1000, 2000].forEach((n) => mk('board', [], { up: n, n: n }, [hu])); mk('layoffs', o, { n: 6, ci: 0 }, [evs[0]], 3); mk('shortweeks', o, { n: 20, ci: 0 }, [evs[0]], 3); mk('expand', o, { ln: 1 }, [T1.foundEv], 3); mk('expand', o, undefined, [T1.foundEv], 3);
    b.cu = [[0, 0.4, day + 900, evs[5]], [1, 0.3, day + 400, T1.foundEv]]; b.ln = [[0, 2010, 0], [1, 1950, 0], [2, 2001, 0]]; ST.kset(b, 'sb').sb = day - 412; ST.kset(b, 'sbr').sbr = 1470; ST.kset(b, 'sbe').sbe = hu; ST.kset(b, 'lc').lc = evs[0];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear(); const pk = ST.pack(), say = (e) => W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text;
    evs.forEach((i) => { const e = T1.ei[i], s = [ST.text(e), W.headline(e), say(e), ST.diaryLine && e.w.length ? ST.diaryLine(e, ST.P(e.w[0])) || 'x' : 'x']; if (process.env.SHOW) console.log(s.join(' | ')); s.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); HB.draw('s22a', () => HB.UI.event(HB.A), () => { V.arg = i; }); });
    if (say(T1.ei[cake]) !== 'Back to zero. They’d ordered a cake for 500.') bad('Roger and the cake', say(T1.ei[cake])); if (/cake/.test(say(T1.ei[died]))) bad('a cake for a death');
    if (ST.text(T1.ei[bz]) !== 'The safety board at the mill gate went from 1,470 days to zero. It had never gone that long before.') bad('the board', ST.text(T1.ei[bz]));
    if (ST.text(T1.ei[evs[0]]).indexOf('Tillbrook Shoes went out of business, and the mill lost its shoe boxes. It was 31% of the mill’s work.') !== 0) bad('a customer gone', ST.text(T1.ei[evs[0]]));
    { const t = txt(HB.draw('the mill', () => HB.UI.place(HB.A), () => { V.arg = l.i; V.tab = null; })); if (!/The safety board 412 days without a lost-time accident The longest ever 1,470 days The last one: .* Who it sells to Tillbrook Shoes Shoe boxes, the big one\. Until \d{4}\. 57% .* 43% Lost in \d{4}: Tillbrook Shoes The three lines Line one: the cutter .*Line two: the press .*The one that hurts people\. \d+ hands? Line three: the folder /.test(t)) bad('the mill’s page', t.slice(Math.max(0, t.indexOf('The safety')), t.indexOf('The safety') + 700)); if (process.env.SHOW) console.log(t.slice(t.indexOf('The safety'), t.indexOf('The safety') + 700)); }
    { const t = txt(HB.UI.urgentCard(HB.A, HB.A.now())); if (!/The mill gate Zero days without an accident It said 460 this morning\./.test(t)) bad('the board on Today', t); }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S22-B (D77, D79): what somebody knows through the job, the list by the register, and a shop robbed at closing.
{
  const bad = (w, t) => { fails++; console.log('FAIL S22-B: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 14 * 60; W.use(HB.A); const day = T1.day, G = T1.L.find((x) => x.k === 'grocery' && x.biz && !x.biz.closed), b = G.biz, q = b.staff.map(ST.P)[0], evs = [];
    const S = T1.live.map(ST.P).filter((x) => ST.age(x, day) > 30 && x.hh !== q.hh && x.sp >= 0 && !ST.P(x.sp).d && ST.P(x.sp).hh === x.hh).slice(0, 12), s = S[0], k2 = T1.live.map(ST.P).find((x) => ST.age(x, day) < 16);
    const mk = (k, w, x, c, m, p) => { const i = X.hold(ST.ev(k, w, { m: m || 2, h: 7, p: p == null ? G.i : p, c: c, x: x })); evs.push(i); return i; };
    const pp = X.hold(ST.ev('painpills', [s.id], { m: 2, c: [T1.foundEv], x: { s: 1 } })), rm = ST.rumor('pills', [s.id], pp, [s.id, q.id]), lk = mk('leak', [q.id, s.id], { k: 'pain', r: rm.i, to: S[2].id }, [pp]); mk('leak', [q.id, s.id], { k: 'stash', to: s.sp }, [pp]);
    const br = X.hold(ST.ev('broke', [S[3].id], { m: 2, c: [T1.foundEv] })), bc = [mk('badcheque', [S[1].id], { n: 45 }, [T1.foundEv]), mk('badcheque', [S[4].id], { n: 20 }, [T1.foundEv])], rb = [mk('robbery', [q.id], { amt: 340, cu: S[3].id }, [br], 4), mk('robbery', [q.id], { amt: 340, cu: S[3].id, pills: 1 }, [br], 4)];
    mk('leftstore', [s.id], { ln: s.ln, to: -1, y: 't', k: 'grocery' }, [lk], 1); mk('foundstash', [s.id, s.sp], { s: 1, n: 300, lk: 1 }, [lk]);
    ST.kset(b, 'bc').bc = [[S[1].id, 45, day - 90, day - 9, bc[0]], [S[4].id, 20, day - 30, 0, bc[1]]]; ST.kset(b, 'rules').rules = [['buzz', rb[0], day, rb[0]], ['alone', rb[0], day, rb[0]]];
    s.pill = 2; s.why.pills = pp; S[5].low = day - 100; S[5].lw = 2; S[6].afr = S[7].id; S[7].afr = S[6].id; S[8].can = 90; S[9].drink = 2; S[10].drink = 2; T1.H[S[11].hh].sav = -300; const kw = [[s.id, 'pain', pp], [S[5].id, 'nerve', br], [S[6].id, 'affair', br], [S[8].id, 'stash', br], [S[9].id, 'drink', br], [S[10].id, 'empt', br], [S[4].id, 'loot', br], [S[11].id, 'red', br], [k2.id, 'drink', br]].map((r) => r.concat([day - 400, G.i]));
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear(); q.kw = kw; q.aft = ['rob', rb[0], day + 60];
    const pk = ST.pack(), say = (e) => W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text, secret = new RegExp(q.fn + ' ' + q.ln + '|' + S[3].fn + ' ' + S[3].ln);
    evs.forEach((i) => { const e = T1.ei[i], L = [ST.text(e), W.headline(e), say(e)].concat(ST.diaryLine ? e.w.map((id) => ST.diaryLine(e, ST.P(id)) || 'x') : []); if (process.env.SHOW) console.log(L.join(' | ')); L.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); const pg = txt(HB.draw('s22b', () => HB.UI.event(HB.A), () => { V.arg = i; })); if (e.k === 'leak' && !/Only you know It was .* let it slip to /.test(pg)) bad('whose word it was', pg.slice(0, 600)); if (e.k === 'leak' && (secret.test(L[0]) || secret.test(L[1]))) bad('the leak names who said it', L[0]); if (e.k === 'robbery') { if (!/Only you know It was /.test(pg) || !/No single cause on record/.test(pg)) bad('who robbed it is not kept', pg.slice(0, 900)); if (L.some((t) => t.indexOf(S[3].fn + ' ' + S[3].ln) >= 0)) bad('the robber is named', L.join(' ')); } });
    { const t = W.skipSay({ e: T1.ei[rb[0]], days: 1 }, 0).text; if (!/robbed .* at closing\. .* is all right\./.test(t) || JG.test(t)) bad('Roger after a skip', t); if (process.env.SHOW) console.log(t); }
    { const t = txt(HB.draw('the grocery', () => HB.UI.place(HB.A), () => { V.arg = G.i; V.tab = 'day'; })); if (!/By the register We do not accept checks from: /.test(t) || !/Paid, thank you /.test(t) || !/Since the robbery A buzzer on the door since .*Nobody closes alone since /.test(t)) bad('the grocery’s page', t.slice(0, 1500)); if (process.env.SHOW) console.log(t.slice(t.indexOf('By the register'), t.indexOf('By the register') + 500)); }
    { const t = txt(HB.draw('the worker', () => HB.UI.person(HB.A), () => { V.arg = q.id; V.tab = 'now'; })), J = W.jobKnows(q); if (J.length !== 8 || J.some((x) => JG.test(x.t + x.sub))) bad('what the job knows', JSON.stringify(J)); if (J.some((x) => x.id === k2.id)) bad('something about a child'); if (!/Only you know Known through the job /.test(t)) bad('the card', t.slice(0, 1200)); if (process.env.SHOW) J.forEach((x) => console.log(x.t, x.sub)); }
    { const t = txt(HB.draw('the story', () => HB.UI.rumor(HB.A), () => { V.arg = rm.i; })); if (!/Where it got out Word got out about /.test(t)) bad('the trail', t.slice(0, 900)); }
    HB.draw('the case house', () => HB.UI.hh(HB.A), () => { V.arg = S[4].hh; });
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S22-C (D78, D80): the register of the motel, room 6, the bays of the garage, and a wreck that ends at small claims.
{
  const bad = (w, t) => { fails++; console.log('FAIL S22-C: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 23 * 60 + 30; W.use(HB.A); const day = T1.day, evs = [], G = T1.L.find((x) => x.k === 'garage' && x.biz && !x.biz.closed), M = T1.L.find((x) => x.k === 'motel' && x.biz && !x.biz.closed) || T1.L.find((x) => x.z === 'main' && x.biz && !x.biz.pub && !x.biz.closed && x !== G);
    if (M.k !== 'motel') { M.k = 'motel'; M.n = 'The Starlite Motel'; ST.placesChanged(); } const q = M.biz.staff.map(ST.P)[0], S = T1.live.map(ST.P).filter((x) => ST.age(x, day) > 30 && !x.jail && x.hh !== q.hh && x.sp >= 0 && !ST.P(x.sp).d && ST.P(x.sp).hh === x.hh && x.sex === 'm' && ST.veh(T1.H[x.hh])).slice(0, 8), g = G.biz.staff.map(ST.P)[0];
    const mk = (k, w, x, c, m, p) => { const i = X.hold(ST.ev(k, w, { m: m || 1, h: 7, p: p, c: c, x: x })); evs.push(i); return i; }, sp = mk('separated', [S[0].id, S[0].sp], {}, [T1.foundEv], 2, -1), v = ST.veh(T1.H[S[1].hh]);
    const cr = mk('crash', [S[1].id, S[2].id], { drunk: 0, sm: 1, at: 'county', pass: 0 }, [T1.foundEv], 4, -1), rows = v.wr || (v.wr = []); rows.push([cr, day, 0, 'county']);
    mk('stayedat', [S[0].id], { rm: 6, d: day - 14, y: 'apart' }, [sp], 1, M.i); mk('stayedat', [S[3].id], { rm: 7, d: day - 14, y: 'fire' }, [sp], 1, M.i); mk('inthebay', [S[1].id], Object.assign({ pt: 3 }, ST.vehX(v)), [cr], 1, G.i); mk('seen', [S[2].id, S[4].id], Object.assign({ at: 'motel', ln: S[5].ln, o: S[5].id }, { mk: v.mk, y: v.y, col: v.col }), [sp], 1, M.i);
    const cl = mk('claim', [S[2].id, S[1].id], { why: 'wreck', amt: 400 }, [cr], 1, -1), cs = X.caseOpen('claim', cl, S[1].id, S[2].id, -1); cs.st = 'closed'; cs.def = S[1].id; cs.amt = 400; cs.verdict = 1; T1.ei[cl].x.cs = cs.i; cs.wit = [[g.id, S[1].id, 1]]; mk('witness', [g.id, S[1].id], { cs: cs.i, k: 'claim', t: 1, how: 'bay' }, [cl, cr], 2, G.i); cs.vev = mk('claimdone', [S[2].id, S[1].id], { cs: cs.i, won: 1, amt: 400, pd: 400, why: 'wreck' }, [cl, cr], 2, -1);
    const h6 = T1.H[S[0].hh]; h6.pl = M.i; ST.kset(h6, 'tmp').tmp = 1; const o6 = ST.bag(); o6[S[0].id] = [6, day - 14, 'apart', sp]; ST.kset(M.biz, 'hid').hid = o6;
    ST.kset(M.biz, 'reg').reg = Object.keys(ST.D.GUESTS).map((k, i) => [day - 40 + i, i + 1, k, i + 1, -1]).concat([[day - 1, 4, 'fair', 2, -1], [day - 1, 4, 'fair', 3, -1]]); ST.kset(G.biz, 'bay').bay = [[v.i, day - 15, 3, day + 12, cr, 500, 5, 0], [0, day - 1, 5, day + 2, -1, 140, 0, 0]];
    T1.council.seats[0] = S[4].id; S[4].afr = S[5].id; S[5].afr = S[4].id; q.kw = [[S[4].id, 'back', sp, day, M.i]]; g.kw = [[S[1].id, 'beer', cr, day, G.i], [S[6].id, 'deer', cr, day, G.i]];
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    const pk = ST.pack(), say = (e) => W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text;
    evs.forEach((i) => { const e = T1.ei[i], L = [ST.text(e), W.headline(e), say(e)].concat(ST.diaryLine ? e.w.map((id) => ST.diaryLine(e, ST.P(id)) || 'x') : []); if (process.env.SHOW) console.log(L.join(' | ')); L.forEach((t) => { if (!t || JG.test(t)) bad('the words of ' + e.k, t); }); if (/dog/.test(L.join(' ')) && /claim|witness/.test(e.k)) bad('there was no dog', L.join(' ')); if (!ST.CATMAP[e.k]) bad('no category', e.k); HB.draw('s22c', () => HB.UI.event(HB.A), () => { V.arg = i; }); });
    { const t = txt(HB.draw('the motel', () => HB.UI.place(HB.A), () => { V.arg = M.i; V.tab = 'day'; })); if (process.env.SHOW) console.log(t.slice(t.indexOf('Staying by'), t.indexOf('Staying by') + 1300)); if (!/Staying by the week Room 6: /.test(t) || !/Only you know Councilman’s (car|truck) in the back lot again\. Room 9\./.test(t) || !/The register In for the fair .*Rooms 2 and 3/.test(t) || JG.test(t)) bad('the motel’s page', t.slice(0, 1800)); }
    { const t = txt(HB.draw('the garage', () => HB.UI.place(HB.A), () => { V.arg = G.i; V.tab = 'day'; })); if (process.env.SHOW) console.log(t.slice(t.indexOf('In the bays'), t.indexOf('In the bays') + 500)); if (!/In the bays 2 .*Waiting on a water pump from Milford\. In since .* two weeks now No word .*A car from off the highway/.test(t)) bad('the garage’s page', t.slice(0, 1500)); }
    { const t = txt(HB.draw('the vehicle', () => HB.UI.vehicle(HB.A), () => { V.arg = v.i; })); if (!/in a bay at the garage, waiting on a water pump/i.test(t) || !/In a bay at .* since /.test(t)) bad('the vehicle’s page', t.slice(0, 700)); }
    { const t = txt(HB.draw('the claim', () => HB.UI.case(HB.A), () => { V.arg = cs.i; })); if (!/Over a wreck/.test(t) || !/Witness .*what the cab smelled of/.test(t) || /dog/.test(t)) bad('the claim’s page', t.slice(0, 900)); }
    [q, g].forEach((p) => { const J = W.jobKnows(p); if (process.env.SHOW) J.forEach((x) => console.log(x.t, x.sub)); if (J.length !== p.kw.length || J.some((x) => JG.test(x.t + x.sub))) bad('what the job knows', JSON.stringify(J)); HB.draw('the worker', () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; }); });
    HB.draw('room 6', () => HB.UI.hh(HB.A), () => { V.arg = S[0].hh; }); HB.draw('the one in room 6', () => HB.UI.person(HB.A), () => { V.arg = S[0].id; V.tab = 'now'; });
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; ST.placesChanged(); W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
// S23-A (D13, D23): every step of every plan, the Plan card, and what is borrowed and lent.
{
  const bad = (w, t) => { fails++; console.log('FAIL S23-A: ' + w + (t ? ': ' + String(t).slice(0, 700) : '')); }, W = ST.W, Z = ST.Z, X = ST.X, T0 = ST.T, C0 = ST.C, before0 = ST.pack();
  const dice = { rnd: ST.rnd, ri: ST.ri, pick: ST.pick, ch: ST.ch }, txt = (h) => String(h).replace(/<svg.*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), JG = /undefined|NaN|null|\{| \.|,,|\.\.|’s’s/;
  try {
    const T1 = ST.unpack(KIDS[7]), HB = DA.harness(ST, T1, { quiet: true }), V = HB.V; T1.min = 14 * 60; W.use(HB.A); const day = T1.day, evs = [], L0 = T1.live.map(ST.P).filter((x) => ST.age(x, day) > 24 && !x.jail), p = L0[0], q = L0.find((x) => x.hh !== p.hh && x.sex !== p.sex), r = L0.find((x) => x.hh !== p.hh && x.hh !== q.hh), G = T1.L.find((x) => x.k === 'grocery' && x.biz && !x.biz.closed);
    const mk = (k, w, x, c, m, pl) => { const i = X.hold(ST.ev(k, w, { m: m || 1, h: 10, p: pl == null ? -1 : pl, c: c, x: x })); evs.push(i); return i; }, base = X.hold(ST.ev('favor', [p.id, q.id], { m: 1, c: [T1.foundEv] })), P0 = ST.D.PLAN, a0 = [T1.foundEv];
    const BK = { save: ['money'], home: ['no'], find: ['none', 'hold'], loan: ['bank'], open: ['taken'], move: ['taken', 'money'], pay: ['money'], class: ['baby', 'tired'], talk: ['no'], knock: ['feud'], file: ['full'], vote: ['lost'], lead: ['none', 'love'], tell: ['kin'], go: [] };
    for (const k in P0) P0[k].forEach((sc, i) => (k === 'shop' ? ['bakery', 'farm', 'alley'] : ['']).forEach((ty) => {
      const X0 = (o) => Object.assign({ k: k, sc: sc, n: i + 1, tot: P0[k].length }, ty ? { ty: ty } : {}, k === 'leave' && i < 2 ? { s: 1 } : {}, o), two = [p.id, q.id];
      mk('planstep', sc === 'save' || sc === 'open' ? [p.id] : two, X0(sc === 'save' && k !== 'leave' || sc === 'loan' || sc === 'pay' ? { a: 9000 } : sc === 'find' ? { was: 'The Gentry Diner', st: 'Maple St' } : sc === 'quit' ? { at: G.i } : sc === 'class' ? { kd: 1 } : {}), a0); if (sc === 'loan') mk('planstep', [p.id], X0({ own: 1 }), a0); if (sc === 'quit') mk('planstep', [p.id], X0({ away: 'Milford' }), a0);
      (BK[sc] || []).forEach((b) => { const w = /no|hold|feud|love|kin|bank/.test(b) && b !== 'none' ? two : [p.id]; mk('planstep', w, X0({ b: b }), a0); mk('planstep', w, X0({ b: b, up: 1, hw: [[sc, -2, -1, day]] }), a0, 2); });
    }));
    ['ladder', 'jumper', 'cash', 'dish', 'chairs'].forEach((w) => { if (ST.D.LEND[w]) mk('stillgot', [p.id, q.id], { mo: 14, w: w }, [base]); }); const t = ST.makeThing('skillet', p.id, -1, T1.foundEv, 0) || ST.thingsBy(p.id)[0]; mk('stillgot', [p.id, q.id], { mo: 2, w: 'thing', tk: t.k, th: t.i }, [base]);
    const sale = mk('estatesale', [r.id, p.id], { it: [['mower', q.id, 40]], n: 40, lb: [['ladder', p.id, day - 500], ['skillet', q.id, day - 200]] }, a0, 2);
    t.at = ['b', day - 700, base, q.id]; ST.kset(T1, 'lent').lent = [[p.id, q.id, 'ladder', day - 430, 21, base, 0], [p.id, q.id, t.i, day - 700, 21, base, 0], [r.id, p.id, 'cash', day - 10, 30, base, 0], [r.id, p.id, 'roaster', day - 60, 14, base, 0]]; q.td = [['lent', day - 9, base, day + 20, p.id]];
    p.plan = { k: 'shop', ty: 'bakery', steps: [['save', 1, -1, evs[0], day - 90], ['find', 1, r.id, -1, day - 60], ['loan', -1, q.id, evs[1], day - 30], ['quit', 0, -1, -1, 0], ['open', 0, -1, -1, 0]], since: day - 100, ev: base, at: day - 30, nx: day + 9, lot: -1, ln: 0 };
    r.plan = { k: 'leave', ty: '', steps: [['save', 1, -1, -1, day - 90], ['lead', 0, -1, -1, 0], ['tell', 0, -1, -1, 0], ['go', 0, -1, -1, 0]], since: day - 100, ev: base, at: day - 90, nx: day + 9, lot: -1, ln: 0 };
    // The grocery, opened through a plan.
    const ps = X.hold(ST.ev('planstep', [q.id], { m: 2, p: G.i, c: a0, x: { k: 'shop', sc: 'open', n: 5, tot: 5, ty: 'grocery', hw: [['save', 1, -1, day - 900], ['home', 1, p.id, day - 860], ['find', 1, -1, day - 800], ['loan', 1, -1, day - 760], ['open', 1, -1, day - 700]] } })), op = X.hold(ST.ev('opened', [q.id], { m: 3, p: G.i, c: [ps], x: { type: 'grocery', was: '' } })); T1.E.forEach((e) => { if (e.k === 'opened' && e.p === G.i && e.i !== op) e.k = 'moment'; }); T1.ei[op].d = day - 700; G.biz.open = day - 700; T1.E.sort((a, b) => a.d - b.d || a.i - b.i);
    ST.rnd = ST.ri = ST.pick = ST.ch = () => { throw new Error('the dice were rolled'); }; W.cache.clear(); Z.clear();
    const pk = ST.pack(), say = (e) => W.catchSay({ kind: 'one', e: e, evs: [e], key: 'x' + e.i, head: '' }, HB.A).text;
    evs.forEach((i) => { const e = T1.ei[i], sy = say(e), L = [ST.text(e), W.headline(e), sy].concat(ST.diaryLine ? e.w.map((id) => ST.diaryLine(e, ST.P(id)) || 'x') : []); if (process.env.SHOW) console.log(L.join(' | ')); L.forEach((t2) => { if (!t2 || JG.test(t2)) bad('the words of ' + e.k, t2); }); if (!ST.CATMAP[e.k]) bad('no category', e.k); if (e.x.s && /step|plan|list/.test(sy)) bad('Roger tells a secret', sy); });
    { const e = T1.ei[evs[0]]; if (ST.text(e) !== ST.full(p) + ': saved ' + ST.cash(9000, e.d) + ' to open a bakery (1 of 6).') bad('the first step reads', ST.text(e)); }
    { const t2 = txt(HB.draw('the plan', () => HB.UI.person(HB.A), () => { V.arg = p.id; V.tab = 'now'; })); if (process.env.SHOW) console.log(t2.slice(t2.indexOf(' Plan '), t2.indexOf(' Plan ') + 900)); if (!/Plan Open a bakery 3 of 5: the loan 1\. The savings Done/.test(t2) || !/Held up by /.test(t2) || !/Borrowed 2 /.test(t2) || !/Lent 2 /.test(t2) || !/Only you know It is .*\. 14 months\./.test(t2) || JG.test(t2)) bad('the Now tab', t2.slice(0, 2500)); }
    { const t2 = txt(HB.draw('a plan to leave', () => HB.UI.person(HB.A), () => { V.arg = r.id; V.tab = 'now'; })); if (!/Only you know Plan Get out of town 2 of 4: somewhere to go/.test(t2)) bad('a plan nobody knows', t2.slice(0, 1500)); }
    { const L = W.list(q); if (!L.some((x) => /^Take .*’s (ladder|cast-iron skillet) back$/.test(x.t))) bad('the list', JSON.stringify(L)); }
    { const t2 = txt(HB.draw('the sale', () => HB.UI.event(HB.A), () => { V.arg = sale; })); if (!/Whose is this\? A ladder that was never /.test(t2) || /undefined|NaN|null/.test(t2)) bad('the estate sale', t2.slice(0, 900)); }
    { const t2 = txt(HB.draw('the thing', () => HB.UI.thing(HB.A), () => { V.arg = t.i; })); if (!/Lent to /.test(t2)) bad('the thing', t2.slice(0, 500)); }
    { const o = Z.shopLife(G), b = Z.CHECK.shopLife(T1, o), t2 = (o.rows || []).map((x) => x.t).join(' | '); if (process.env.SHOW) console.log(t2); if (b || !/had enough put by to start .*said yes .*found the place .*The bank said yes.* opened it/.test(t2)) bad('its whole life', b || t2); }
    if (ST.pack() !== pk) bad('looking changed the town');
    fails += HB.fails; drawn += HB.drawn; HB.bad.slice(0, 6).forEach((x) => console.log(x));
  } catch (e) { bad('broke: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(ST, dice); ST.T = T0; ST.C = C0; ST.placesChanged(); W.use(H.A); W.cache.clear(); Z.clear(); }
  if (ST.pack() !== before0) bad('the checks changed the town');
}
fails += H.fails; drawn += H.drawn;
console.log(drawn + ' screens drawn.');
if (fails) { console.log(fails + ' problems'); process.exit(1); }
console.log('Every screen draws.');
