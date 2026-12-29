// The draw list of tests/screens.js as a module (PLAN-REAL S0.6-B), so tests/long.js (the 200-year run) and
// tests/bottle.js can draw a town's screens too. tests/screens.js calls it and goes on with its own checks.
//   const DA = require('./drawall.js'), ST = DA.load(); ... const H = DA.harness(ST, T); DA.drawList(H);
//   DA.quick(ST, T) draws the main screens of a town once and returns { drawn, bad: [lines] } (long.js, every 25 years).
// Display only: drawing may not change the town or roll its dice (screens.js checks both).
const FILES = ['palettes', 'data', 'yard', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'close', 'words', 'audit', 'laws', 'faces', 'frog', 'screens', 'screens2', 'screens3', 'screens4', 'look', 'ui-today', 'ui-people', 'ui-map', 'ui-news', 'ui-town', 'arrive', 'time', 'news'];
// A place's page in full: an open shop's page (S14-C) has tabs, so all of them one after the other; any other place as it is.
function wholePlace(ST, A) {
  const V = A.V, l = ST.T.L[+V.arg]; if (!l || !ST.hasHours(l)) return ST.UI.place(A);
  const t0 = V.tab, h = Object.keys(ST.UI.STABS).map((t) => { V.tab = t; return ST.UI.place(A); }).join('\n'); V.tab = t0; return h;
}
function load() { global.window = global; FILES.forEach((f) => require('../src/' + f + '.js')); return global.ST; }
const BAD = /undefined|NaN|\[object|null(?![-\w])/;
// What app.js gives the screens, kept minimal, and draw(name, fn, setup): draws one screen and counts what is wrong with
// it (threw, drew nothing, calls Roger "the frog", or shows undefined, NaN, [object or null).
function harness(ST, T, opts) {
  opts = opts || {};
  const S = { theme: { auto: true, month: 0 }, speed: 1, away: 1, alerts: true, tour: 1, read: {}, tips: { all: 1 }, roger: true, buzz: true, calm: false, decks: {}, said: [] }; // said: Roger's recent lines (Y78), empty so every run draws the same
  const V = { stack: [] };
  const mins = () => (T.min == null ? 600 : T.min); // a town played in node has no clock of its own: ten in the morning
  const now = () => ({ day: T.day, hour: Math.floor(mins() / 60), min: Math.floor(mins() % 60) });
  const A = { S: S, V: V, now: now, BUILD: 'test', SPEEDS: [[1, 'Real time', '1×', ''], [60, 'An hour a minute', '1 hr / min', ''], [1440, 'A day a minute', '1 day / min', ''], [10080, 'A week a minute', '1 wk / min', ''], [43200, 'A month a minute', '1 mo / min', '']],
    fast: () => false, textZoom: () => 1, blocked: () => false, synced: () => true, clockGap: () => 75, lapse: { on: false, past: [], q: [] },
    clockLine: (n) => ST.dateStr(n.day) + ' · ' + ST.clock(n.hour, n.min), mapLine: (n) => 'Map · ' + ST.clock(n.hour, n.min),
    buzz: () => {}, firstKey: () => 'test' };
  ST.Faces.seed(T.seed);
  const H = { ST: ST, T: T, UI: ST.UI, S: S, V: V, A: A, now: now, SEEN: [], BAD: BAD, fails: 0, drawn: 0, bad: [] };
  const say = opts.quiet ? (m) => { H.bad.push(m); } : (m) => { H.bad.push(m); console.log(m); };
  H.draw = (name, fn, setup) => {
    if (setup) setup();
    let html;
    try { html = fn(); } catch (e) { H.fails++; say('FAIL ' + name + ' threw: ' + e.message + ' ' + ((e.stack || '').split('\n')[1] || '').trim()); return; }
    H.drawn++;
    if (H.HTML) H.HTML.push([name, html]);
    const text = String(html).replace(/<[^>]*>/g, ' ');
    H.SEEN.push([name, text, html]);
    if (typeof html !== 'string' || !html.length) { H.fails++; say('FAIL ' + name + ' drew nothing'); }
    else if (/the frog/i.test(text)) { H.fails++; say('FAIL ' + name + ' calls Roger "the frog"'); }
    else if (BAD.test(text)) { H.fails++; say('FAIL ' + name + ' shows: ' + text.match(new RegExp('.{0,50}' + BAD.source + '.{0,30}'))[0].trim()); }
    return html;
  };
  return H;
}
// The full list tests/screens.js draws: every tab, range and filter, person pages, homes, places, events, the deeper
// pages. Returns the people it drew with, for the checks that follow in screens.js.
function drawList(H) {
  const ST = H.ST, T = H.T, UI = H.UI, S = H.S, V = H.V, A = H.A, now = H.now, draw = H.draw;
  const P = ST.P, HH = ST.HH, live = T.live.map(P);
  const adult = live.find((p) => ST.age(p, T.day) > 30 && p.sp >= 0 && p.kids.length) || live[0];
  const kid = live.find((p) => p.st === 'student' && ST.age(p, T.day) > 10) || live[1];
  const dead = T.P.find((p) => p.d && p.bur), gone = T.P.find((p) => p.aw && !p.d);
  // Animals (S13-A): of each kind one here, one failing, one that pines, one gone and one dead.
  { const seen = {}; (T.A || []).forEach((a) => { const k = a.k + (a.d ? ' dead' : a.hh < 0 ? a.hh : a.fx.fl ? ' failing' : a.pn ? ' pining' : a.bd[1] > 40 ? ' old' : ''); if (seen[k]) return; seen[k] = 1; ['now', 'life', 'fam'].forEach((t) => draw('animal ' + k + ' ' + t, () => UI.animal(A), () => { V.arg = a.i; V.tab = t; })); V.tab = 'now'; }); }
  // A cat with two homes, a wild one and an indoor one (S13-C, D49), and the Map with the dogs out at every walk hour (D46).
  [(a) => a.h2 >= 0, (a) => a.col >= 0, (a) => a.in === 1 && a.hh >= 0].forEach((f, i) => { const a = (T.A || []).find((x) => !x.d && f(x)); if (a) ['now', 'life'].forEach((t) => draw('cat ' + i + ' ' + t, () => UI.animal(A), () => { V.arg = a.i; V.tab = t; })); }); V.tab = 'now';
  // Inside a dozen houses, an empty one and a lot with no house (S15-C, D83).
  T.L.filter((l) => l.k === 'home' && l.hh.length).slice(0, 12).concat(T.L.filter((l) => l.k === 'home' && !l.hh.length).slice(0, 1), T.L.filter((l) => l.k === 'lot').slice(0, 1)).forEach((l) => draw('inside ' + l.i, () => UI.inside(A), () => { V.arg = l.i; }));
  // Two shops followed (S14-C, D61): Today, People, News, their cards in Catch up; and the diner's tape for each of seven days.
  if (ST.Z && ST.Z.shops) { const L = ST.Z.shops(T).slice(0, 2), f0 = T.fp; T.fp = L.map((l) => l.i); draw('town, shops followed', () => UI.town(A)); draw('people, shops followed', () => UI.people(A), () => { V.pf = 'follow'; }); draw('news, shops followed', () => UI.paper(A), () => { V.nseg = 'yours'; }); UI.catchItems && ['week', 'month', 'year'].forEach((r) => { V.range = r; UI.catchItems(A).items.forEach((x, i) => { if (x.kind === 'shop') draw('catch ' + r + ', a shop', () => UI.catch(A), () => { V.ccard = i; }); }); }); V.ccard = 0; V.range = 'week'; T.fp = f0; const d = L[0]; if (d) for (let i = 0; i < 7; i++) draw('till ' + d.k + ' ' + i, () => UI.place(A), () => { V.arg = d.i; V.tab = 'day'; V.sday = [d.i, i]; }); V.sday = null; V.tab = 'now'; }
  // An animal of each kind followed (S13-B): on Today, in Catch up, under Following and in News; one from a litter, for its tree.
  { const L = ['dog', 'cat', 'horse'].map((k) => (T.A || []).find((a) => a.k === k && !a.d && a.hh >= 0)).concat((T.A || []).filter((a) => a.d).slice(-1)).filter(Boolean), f0 = T.fa; T.fa = L.map((a) => a.i); draw('town, animals followed', () => UI.town(A)); draw('catch, animals followed', () => UI.catch(A), () => { V.range = 'week'; }); draw('people, animals followed', () => UI.people(A), () => { V.pf = 'follow'; }); draw('news, animals followed', () => UI.paper(A), () => { V.nseg = 'yours'; }); draw('people, an animal by name', () => UI.people(A), () => { V.pf = 'all'; V.pq = L[0] ? L[0].n : ''; }); draw('search, an animal', () => UI.search(A), () => { V.pq = ''; V.q = L[0] ? L[0].n : ''; }); V.q = ''; V.nseg = null; V.range = null; V.pf = null; T.fa = f0;
    const kid = (T.A || []).find((a) => a.ma >= 0 && ST.animal(a.ma)); if (kid) [kid.i, kid.ma].forEach((i) => draw('animal tree ' + i, () => UI.animal(A), () => { V.arg = i; V.tab = 'fam'; })); V.tab = 'now'; }
  // One recorded talk of each kind (S12-A, D25), the newest of it; a town with none on record yet draws none.
  { const Z = ST.Z, seen = {}; if (Z && Z.talk && T.tk) for (let i = T.tk.length - 1; i >= 0; i--) { const r = T.tk[i], k = (r[4] < 0 ? 'circle ' : '') + r[5] + (r[6] >= 0 && T.R[r[6]] ? ' ' + T.R[r[6]].k + (r[7] & 35) : Array.isArray(r[8]) ? ' ' + r[8][0] + ' ' + (r[5] === 'ask' ? r[8][2] : '') : ''); if (seen[k]) continue; seen[k] = 1; draw('talked ' + k, () => UI.talk(A), () => { V.talk = { a: r[3], b: r[4], pl: r[2], n: 0, skip: 0, rec: Z.tkKey(r) }; }); } }
  // A wrong story made of half a talk (S12-C, D33), and the talk itself.
  { const e = T.E.filter((x) => x.k === 'misheard').pop(); if (e) { draw('wrong story', () => UI.rumor(A), () => { V.arg = e.x.r; }); draw('half heard', () => UI.talk(A), () => { V.talk = { a: e.w[1], b: e.w[2], pl: e.p, n: 0, skip: 0, rec: ST.Z.tkKey(e.x.tk) }; }); } }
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
  // The day strip (S1.5-C): each of the last seven days picked on the Now tab, and the whole day page for each.
  [adult, kid].forEach((p) => { for (let n = 0; n < 7; n++) { draw('day strip ' + ST.full(p) + ' ' + n, () => UI.person(A), () => { V.arg = p.id; V.tab = 'now'; V.dday = [p.id, n]; }); draw('whole day ' + ST.full(p) + ' ' + n, () => UI.dayof(A), () => { V.arg = p.id + ':' + (T.day - n); }); } V.dday = null; });
  Object.keys(adult.r).slice(0, 6).forEach((k) => draw('tie ' + k, () => UI.tieSheet(A, adult, P(+k))));
  T.H.filter((h) => !h.gone).slice(0, 25).forEach((h) => draw('household ' + h.i, () => UI.hh(A), () => { V.arg = h.i; }));
  T.L.filter((l) => l.k !== 'lot').forEach((l) => { (ST.hasHours(l) ? Object.keys(UI.STABS) : ['']).forEach((t) => draw('place ' + l.i + ' ' + l.k + (t ? ' ' + t : ''), () => UI.place(A), () => { V.arg = l.i; V.tab = t || null; })); draw('preview ' + l.i, () => UI.placeSheet(A, l)); });
  ['all', 'follow', 'trouble'].forEach((f) => [1, 0.5].forEach((z) => draw('map ' + f + ' ' + z, () => UI.map(A), () => { V.mf = f; V.mz = z; })));
  V.mz = 1; V.mf = 'all';
  ['day', 'week', 'year', 'all'].forEach((r) => draw('paper ' + r, () => UI.paper(A), () => { V.pr = r; }));
  T.stats.slice(-12).forEach((s) => draw('year ' + s.y, () => UI.year(A), () => { V.arg = s.y; }));
  // S1.2-A: Past years with its census cards, and every count as a page.
  draw('past years', () => UI.paper(A), () => { V.pr = 'all'; });
  (T.cen || []).forEach((r) => draw('census ' + r.y, () => UI.census(A), () => { V.arg = r.y; }));
  // S11-D: Towns like ours for every count, the rest folded and open.
  (T.cen || []).forEach((r) => { draw('likeus ' + r.y, () => UI.likeUs(A), () => { V.arg = r.y; }); draw('likeus open ' + r.y, () => UI.likeUs(A), () => { V.arg = r.y; V.open = {}; V.open['like' + r.y] = 1; }); });
  V.open = {};
  ST.W.moves10().forEach((m) => draw('moves ' + m.y, () => UI.moves(A), () => { V.arg = m.y; })); // (S10-D)
  (T.ph || []).filter((o, i) => i % 5 === 0).forEach((o) => draw('photo ' + o.ev, () => UI.photo(A), () => { V.arg = o.ev; })); // (S11-C)
  T.E.filter((e) => e.m >= 2).slice(-60).forEach((e) => draw('event ' + e.k + ' ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
  ['recap', 'more', 'records', 'biz', 'families', 'settings', 'groups', 'legends', 'sayings', 'animals', 'milford'].forEach((k) => draw(k, () => UI[k](A)));
  draw('family', () => UI.family(A), () => { V.arg = adult.bn; });
  const before = ST.pack();
  ['coming', 'secrets'].forEach((k) => draw(k, () => UI[k](A)));
  draw('town coming up', () => UI.comingCard(A) || '(nothing in the next two weeks)');
  UI.CHARTS.forEach((c) => draw('chart ' + c[0], () => UI.more(A), () => { V.chart = c[0]; }));
  V.chart = null;
  T.R.slice(-25).forEach((r) => draw('rumor ' + r.i + ' ' + r.k, () => UI.rumor(A), () => { V.arg = r.i; }));
  ['Dunn', 'Weems', adult.bn, dead ? dead.bn : adult.ln].forEach((ln) => draw('family ' + ln, () => UI.family(A), () => { V.arg = ln; }));
  T.E.filter((e) => e.k === 'vote' || e.k === 'election' || e.k === 'death').slice(-30).forEach((e) => draw('event ' + e.k + ' ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
  T.P.filter((p) => p.d && p.bur).slice(-12).forEach((p) => draw('grave ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'now'; }));
  live.filter((p) => Object.keys(p.why).length).slice(0, 30).forEach((p) => draw('why ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'now'; }));
  T.stats.slice(0, 6).forEach((s) => draw('old year ' + s.y, () => UI.year(A), () => { V.arg = s.y; }));
  V.away = { from: { day: T.day - 40, hour: 9 }, to: now(), hrs: 960 }; draw('town back after 40 days', () => UI.town(A)); draw('catch visit 40 days', () => UI.catch(A), () => { V.range = 'visit'; }); V.away = null;
  { const T2 = ST.T, race = T2.council.race; if (!race) { const ms = T2.live.slice(10, 12), cs = T2.live.slice(10, 15); T2.council.race = { c: cs, m: ms, prom: {} }; T2.council.race.prom[ms[0]] = ['levy', 1]; }
    const hall = T2.L.find((l) => l.k === 'hall'); draw('hall with a race', () => UI.place(A), () => { V.arg = hall.i; }); draw('coming with a race', () => UI.coming(A)); if (!race) T2.council.race = race; }
  // Stage 4, second half: threads, the first days, help wanted, where people stand, a place's whole story, the weather,
  // school records, names through life, your footprint, shared memories, heirlooms, diaries that lead to each other.
  draw('threads', () => UI.threads(A));
  { const ts = ST.threads(now()); T.watch = ts.slice(0, 6).map((t) => t.key).concat(['case:0', 'eng:1:2', 'baby:3:5', 'biz:0', 'feud:4:5', 'rumor:0', 'will:6']);
    draw('threads, following', () => UI.threads(A)); draw('town, following stories', () => UI.town(A)); delete T.watch; }
  draw('past card', () => UI.pastCard(Object.assign({}, A, { now: () => ({ day: T.start + 1, hour: 9, min: 0 }) })) || (() => { throw new Error('no doors on day one'); })());
  ['weather'].forEach((k) => draw(k, () => UI[k](A)));
  T.L.filter((l) => l.k !== 'lot').forEach((l) => draw('history ' + l.i + ' ' + l.k, () => UI.history(A), () => { V.arg = l.i; }));
  T.P.filter((p) => ST.nameTrail(p).length > 2).slice(0, 8).forEach((p) => draw('names ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'life'; }));
  T.P.filter((p) => p.sh && p.sh.length).slice(0, 20).forEach((p) => draw('mind ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'mind'; }));
  // (A shop sold on a handshake and not yet paid for: the page of both sides broke on it in build 35, night issue #76. Made up on
  // a copy of the list, taken off again.)
  if (adult && gone !== adult) { const D0 = T.D, b = T.P[T.live.find((i) => i !== adult.id)], l = T.L.find((x) => x.biz); T.D = (D0 || []).concat([{ a: adult.id, b: b.id, amt: 9000, left: 4000, d: T.day - 400, paid: 0, bad: 0, hs: l.i, ev: -1 }]); [adult, b].forEach((p) => draw('handshake ' + ST.full(p), () => UI.person(A), () => { V.arg = p.id; V.tab = 'mind'; })); T.D = D0; }
  T.follow.forEach((id) => draw('footprint ' + id, () => UI.person(A), () => { V.arg = id; V.tab = 'now'; }));
  [adult, kid].forEach((p) => draw('diary back ' + ST.full(p), () => UI.diary(A), () => { V.arg = p.id + ':' + (T.day - 20); }));
  (T.thg || []).slice(0, 60).concat((T.thg || []).filter((t) => t.k === 'bible' || t.at || t.hist.length > 1).slice(0, 40)).forEach((t) => draw('thing ' + t.i, () => UI.thing(A), () => { V.arg = t.i; })); // (S20-B, D89)
  (T.V || []).slice(-60).concat((T.V || []).filter((v) => v.at || v.wr.length).slice(0, 60)).forEach((v) => draw('vehicle ' + v.i, () => UI.vehicle(A), () => { V.arg = v.i; })); // (S20-C, D88)
  { const pk = {}; T.E.forEach((e) => { if ((pk[e.k] || 0) >= 4 || (ST.Z.papers(T, e) || {}).none) return; pk[e.k] = (pk[e.k] || 0) + 1; draw('paper ' + e.i, () => UI.paperSheet(A, e.i)); }); } // (S20-C, D91)
  T.H.filter((h) => !h.gone && ST.thingsOf(h).length).slice(0, 10).forEach((h) => { const f0 = T.follow; T.follow = [h.m[0]]; try { draw('heirlooms ' + h.i, () => UI.hh(A), () => { V.arg = h.i; }); } finally { T.follow = f0; } });
  T.live.slice(0, 40).forEach((id) => { const p = P(id); Object.keys(p.r).slice(0, 2).forEach((k) => draw('tie ' + id + ':' + k, () => UI.tieSheet(A, p, P(+k)))); });
  if (ST.pack() !== before) { H.fails++; console.log('FAIL drawing the new screens changed the town'); }
  return { P: P, HH: HH, live: live, adult: adult, kid: kid, dead: dead, gone: gone };
}
// Quick mode (long.js, every 25 years): the main screens of the town's year, once each. Fails on what draw() fails on,
// an empty screen, and a date with the wrong year: Today must show the town's own date, and no screen may name a year
// after next year. Nothing drawn may change the town.
function quick(ST, T) {
  const H = harness(ST, T, { quiet: true }), UI = H.UI, V = H.V, A = H.A, draw = H.draw, P = ST.P, before = ST.pack();
  const y = ST.year(T.day), live = T.live.map(P);
  const adult = live.find((p) => ST.age(p, T.day) > 30 && p.sp >= 0 && p.kids.length) || live[0];
  const kid = live.find((p) => p.st === 'student' && ST.age(p, T.day) > 10) || live[1];
  const dead = T.P.filter((p) => p.d && p.bur).pop();
  const today = draw('Today', () => UI.town(A));
  if (today && today.indexOf(ST.dateStr(T.day)) < 0 && today.indexOf(String(y)) < 0) { H.fails++; H.bad.push('FAIL Today does not show the town\'s date (' + ST.dateStr(T.day) + ')'); }
  ['day', 'week'].forEach((r) => draw('Catch up ' + r, () => UI.catch(A), () => { V.range = r; }));
  ['all', 'dead'].forEach((f) => draw('People ' + f, () => UI.people(A), () => { V.pf = f; V.ps = 'name'; }));
  [adult, kid, dead].filter(Boolean).forEach((p) => ['now', 'life', 'ties', 'fam'].forEach((t) => draw('person ' + ST.full(p) + ' ' + t, () => UI.person(A), () => { V.arg = p.id; V.tab = t; })));
  draw('diary ' + ST.full(adult), () => UI.diary(A), () => { V.arg = adult.id; });
  T.H.filter((h) => !h.gone).slice(0, 5).forEach((h) => draw('household ' + h.i, () => UI.hh(A), () => { V.arg = h.i; }));
  T.L.filter((l) => l.k !== 'lot' && (l.biz || l.k === 'church' || l.k === 'school')).slice(0, 12).forEach((l) => (ST.hasHours(l) ? Object.keys(UI.STABS) : ['']).forEach((t) => draw('place ' + l.i + ' ' + l.k + (t ? ' ' + t : ''), () => UI.place(A), () => { V.arg = l.i; V.tab = t || null; })));
  draw('Map', () => UI.map(A), () => { V.mf = 'all'; V.mz = 1; });
  ['week', 'year'].forEach((r) => draw('News ' + r, () => UI.paper(A), () => { V.pr = r; }));
  T.stats.slice(-2).forEach((s) => draw('year ' + s.y, () => UI.year(A), () => { V.arg = s.y; }));
  (T.cen || []).slice(-2).forEach((r) => draw('census ' + r.y, () => UI.census(A), () => { V.arg = r.y; }));
  ST.W.use(A); ST.W.cache.clear(); ST.W.moves10().slice(-2).forEach((m) => draw('moves ' + m.y, () => UI.moves(A), () => { V.arg = m.y; })); // (S10-D)
  T.E.filter((e) => e.m >= 2).slice(-12).forEach((e) => draw('event ' + e.k + ' ' + e.i, () => UI.event(A), () => { V.arg = e.i; }));
  ['more', 'records', 'biz', 'families', 'groups', 'legends', 'sayings', 'animals', 'milford', 'coming', 'secrets', 'badblood'].forEach((k) => { if (UI[k]) draw(k, () => UI[k](A)); });
  const TX = require('./text.js');
  H.SEEN.forEach(([name, text, html]) => { if (!text.replace(/\s+/g, '').length) { H.fails++; H.bad.push('FAIL ' + name + ' is an empty screen'); return; }
    // (What is still to come sits in data-future: Coming up, the capsule under the flagpole.)
    const now = /data-future/.test(html) ? TX.cut(html, TX.ranges(html, (a) => /\bdata-future\b/.test(a))).replace(/<[^>]*>/g, ' ') : text, late = (now.match(/\b(19|2\d)\d\d\b/g) || []).map(Number).filter((x) => x > y + 1 && x < 3000 && !(T.cap || []).some((c) => !c.done && ST.year(c.open) === x) /* (the year a buried capsule is opened is told in its story) */);
    if (late.length) { H.fails++; H.bad.push('FAIL ' + name + ' names the year ' + late[0] + ' in ' + y); } });
  if (ST.pack() !== before) { H.fails++; H.bad.push('FAIL drawing the screens changed the town'); }
  return { drawn: H.drawn, bad: H.bad };
}
// One screen of a saved town, as the app had it (tests/bottle.js --draw: a flag's screen from the moment it was kept).
// path: a flag's path from tools.js ({ screen: [id, arg], tab, range, pf, ccard, nseg }). Returns { text, bad }.
function one(ST, townStr, fpath, min) {
  const T = ST.unpack(townStr); if (min != null) T.min = min;
  const H = harness(ST, T, { quiet: true }), sc = (fpath && fpath.screen) || ['town', null], V = H.V;
  ['tab', 'range', 'pf', 'ccard', 'nseg'].forEach((k) => { if (fpath && fpath[k] != null) V[k] = fpath[k]; });
  V.screen = sc[0]; V.arg = sc[1]; V.stack = ((fpath && fpath.stack) || []).map((s) => ({ screen: s[0], arg: s[1], scroll: 0 }));
  if (!H.UI[sc[0]]) return { text: '', bad: ['no screen called ' + sc[0] + ' in this code'] };
  const html = H.draw(sc[0], () => H.UI[sc[0]](H.A));
  return { text: String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), bad: H.bad };
}
module.exports = { FILES, load, BAD, harness, drawList, quick, one, wholePlace };
// node tests/drawall.js <town.json> '<path json>' [min]: prints that screen's words (used by tests/bottle.js --draw).
if (require.main === module) {
  const fs = require('fs'), a = process.argv.slice(2), ST = load();
  const r = one(ST, fs.readFileSync(a[0], 'utf8'), a[1] ? JSON.parse(a[1]) : null, a[2] != null ? +a[2] : null);
  r.bad.forEach((m) => console.log(m)); console.log(r.text); process.exit(r.bad.length ? 1 : 0);
}
