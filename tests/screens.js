// Draws every screen of a founded town in node, with every tab, range and filter, so a typo in the screen code
// can't ship (the town checks alone never run it). Runs in the cloud build. Run: node tests/screens.js
global.window = global;
['palettes', 'data', 'sim1', 'sim2', 'sim3', 'sim4', 'view', 'view2', 'screens', 'screens2', 'screens3', 'time'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, UI = ST.UI;
let fails = 0, drawn = 0;
const T = ST.newTown(11, ST.realDay(2026, 11, 13)); ST.coarse = true; ST.runTo(T.start - 1); ST.coarse = false;
for (let i = 0; i < 400; i++) ST.stepDay();
T.min = 600; T.follow = T.live.slice(3, 8);
// What app.js gives the screens, kept minimal.
const S = { theme: { auto: true, month: 0 }, speed: 1, away: 1, alerts: true, tour: 1, read: {} };
const V = { stack: [] };
const now = () => ({ day: T.day, hour: Math.floor(T.min / 60), min: Math.floor(T.min % 60) });
const A = { S: S, V: V, now: now, BUILD: 'test', SPEEDS: [[1, 'Real time', '1×', ''], [60, 'An hour a minute', '1 hr / min', ''], [1440, 'A day a minute', '1 day / min', ''], [10080, 'A week a minute', '1 wk / min', ''], [43200, 'A month a minute', '1 mo / min', '']],
  fast: () => false, textZoom: () => 1, blocked: () => false, synced: () => true, clockGap: () => 75, lapse: { on: false, past: [], q: [] },
  clockLine: (n) => ST.dateStr(n.day) + ' · ' + ST.clock(n.hour, n.min), mapLine: (n) => 'Map · ' + ST.clock(n.hour, n.min) };
const BAD = /undefined|NaN|\[object|null(?![-\w])/;
function draw(name, fn, setup) {
  if (setup) setup();
  let html;
  try { html = fn(); } catch (e) { fails++; console.log('FAIL', name, 'threw:', e.message, (e.stack || '').split('\n')[1]); return; }
  drawn++;
  const text = String(html).replace(/<[^>]*>/g, ' ');
  if (typeof html !== 'string' || !html.length) { fails++; console.log('FAIL', name, 'drew nothing'); }
  else if (BAD.test(text)) { fails++; console.log('FAIL', name, 'shows:', text.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0].trim()); }
}
const P = ST.P, live = T.live.map(P);
const adult = live.find((p) => ST.age(p, T.day) > 30 && p.sp >= 0 && p.kids.length) || live[0];
const kid = live.find((p) => p.st === 'student' && ST.age(p, T.day) > 10) || live[1];
const dead = T.P.find((p) => p.d && p.bur), gone = T.P.find((p) => p.aw && !p.d);
draw('welcome', () => UI.welcome(A)); draw('founding', () => UI.founding(A));
[null, { from: { day: T.day - 3, hour: 9 }, to: now(), hrs: 72 }].forEach((away, i) => {
  V.away = away;
  draw('town ' + i, () => UI.town(A));
  ['visit', 'day', 'week', 'month', 'year'].forEach((r) => draw('catch ' + r + ' ' + i, () => UI.catch(A), () => { V.range = r; }));
});
V.away = null;
['all', 'follow', 'kids', 'work', 'idle', 'old', 'away', 'dead'].forEach((f) => ['name', 'age', 'mood', 'rep'].forEach((s) => draw('people ' + f + ' ' + s, () => UI.people(A), () => { V.pf = f; V.ps = s; })));
[adult, kid, dead, gone].filter(Boolean).forEach((p) => ['now', 'life', 'ties', 'mind', 'fam'].forEach((t) => draw('person ' + ST.full(p) + ' ' + t, () => UI.person(A), () => { V.arg = p.id; V.tab = t; })));
[adult, kid].forEach((p) => draw('diary ' + ST.full(p), () => UI.diary(A), () => { V.arg = p.id; }));
Object.keys(adult.r).slice(0, 6).forEach((k) => draw('tie ' + k, () => UI.tieSheet(A, adult, P(+k))));
T.H.filter((h) => !h.gone).slice(0, 25).forEach((h) => draw('household ' + h.i, () => UI.hh(A), () => { V.arg = h.i; }));
T.L.filter((l) => l.k !== 'lot').forEach((l) => { draw('place ' + l.i + ' ' + l.k, () => UI.place(A), () => { V.arg = l.i; }); draw('preview ' + l.i, () => UI.placeSheet(A, l)); });
['all', 'follow', 'trouble'].forEach((f) => [1, 0.5].forEach((z) => draw('map ' + f + ' ' + z, () => UI.map(A), () => { V.mf = f; V.mz = z; })));
V.mz = 1; V.mf = 'all';
['day', 'week', 'year', 'all'].forEach((r) => draw('paper ' + r, () => UI.paper(A), () => { V.pr = r; }));
T.stats.slice(-12).forEach((s) => draw('year ' + s.y, () => UI.year(A), () => { V.arg = s.y; }));
T.E.filter((e) => e.m >= 2).slice(-60).forEach((e) => draw('event ' + e.k + ' ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
['recap', 'more', 'records', 'biz', 'families', 'settings', 'groups', 'legends', 'milford'].forEach((k) => draw(k, () => UI[k](A)));
draw('family', () => UI.family(A), () => { V.arg = adult.bn; });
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
const before = ST.pack();
ST.TIME.turns(T).slice(0, 2).forEach((ch) => { const res = ST.TIME.whatIf(before, ch, 120); draw('whatif ' + ch.k, () => UI.whatif(A), () => { V.wi = { ch: ch, busy: false, res: res }; }); });
let alm = null; A.almanac = () => alm;
[0, 1, 2].forEach((k) => { T.follow = T.live.slice(3 + k * 20, 9 + k * 20); alm = ST.TIME.almanac(now()); draw('almanac ' + k, () => UI.town(A)); });
if (alm && alm.e) { const d = alm.e; draw('almanac passed', () => UI.almanac(A), () => { alm = { day: T.day, e: Object.assign({}, d, { d: T.day - 1 }) }; }); }
draw('almanac quiet', () => UI.town(A), () => { alm = { day: T.day, e: null }; });
T.follow = T.live.slice(3, 8);
if (ST.pack() !== before) { fails++; console.log('FAIL the almanac or What if? changed the town'); }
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
draw('guide list', () => UI.guide(A), () => { V.arg = null; });
ST.GUIDE.forEach((c, i) => draw('guide ' + c[0], () => UI.guide(A), () => { V.arg = i; }));
console.log(drawn + ' screens drawn.');
if (fails) { console.log(fails + ' problems'); process.exit(1); }
console.log('Every screen draws.');
