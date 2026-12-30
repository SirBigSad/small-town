// Founds a town and runs its 60 years of history, then prints what came of it. Run: node tests/run.js [seed] [--ledger]
// --ledger (S0.7-A): also plays a copy one more year with the ledger on (tests/ledger.js) and prints the money in and out.
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2', 'laws'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, ARGS = process.argv.slice(2), seed = +(ARGS.filter((a) => a[0] !== '-')[0] || 7);
const start0 = ST.realDay(2026, 11, 13);
// The real-life check (S1.2-B, tests/life.js) counts this town's past as it is written; its hooks only count.
const LIFE = require('./life.js');
LIFE.begin(seed);
// S16-A: sleep, weight and fitness of the grown-ups, the first month of each decade (this hook only looks).
const SEAS = []; ST.hook('ev', (e) => { if (e.k === 'flu') SEAS.push(e); });
const BODY = []; ST.hook('month', (C) => { if (C.m !== 0 || C.y % 10) return; const L = ST.T.live.map(ST.P).filter((p) => p.bd); if (L.length) BODY.push(C.y + ': ' + [0, 1, 2].map((k) => (L.reduce((a, p) => a + p.bd[k], 0) / L.length / (k ? 1 : 10)).toFixed(k ? 0 : 1)).join('/')); });
const t0 = Date.now();
const T = ST.newTown(seed, start0), start = T.start;
ST.coarse = true; ST.runTo(start - 1); ST.coarse = false;
const ms = Date.now() - t0;
const lifeTab = LIFE.end(T);
const live = T.live.map(ST.P);
const kinds = {}; T.E.forEach((e) => { kinds[e.k] = (kinds[e.k] || 0) + 1; });
console.log('seed', seed, 'ms', ms, 'people ever', T.P.length, 'living here', live.length, 'households', T.H.filter((h) => !h.gone).length, 'events', T.E.length, 'rumors', T.R.length);
console.log('pop by decade', T.stats.filter((s) => s.y % 5 === 0).map((s) => s.y + ':' + s.pop + '/' + s.mill + '/' + s.biz + '/' + s.kids).join(' '));
console.log(Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a]).map((k) => k + ' ' + kinds[k]).join(', '));
console.log('save size KB', Math.round(ST.pack().length / 1024), 'flags', JSON.stringify(T.flags));
const ages = live.map((p) => ST.age(p, T.day)); console.log('kids', ages.filter((a) => a < 18).length, 'adults', ages.filter((a) => a >= 18 && a < 65).length, 'old', ages.filter((a) => a >= 65).length, 'jobless', live.filter((p) => p.st === 'jobless').length, 'married', live.filter((p) => p.sp >= 0).length);
const sz = (o) => Math.round(JSON.stringify(o).length / 1024);
console.log('sizes P', sz(T.P), 'E', sz(T.E), 'R', sz(T.R), 'rel avg', Math.round(live.reduce((a, p) => a + Object.keys(p.r).length, 0) / live.length), 'commute', live.filter((p) => p.st === 'commute').length, 'feuds live', live.reduce((a, p) => a + Object.keys(p.r).filter((k) => p.r[k][4]).length, 0) / 2);
console.log('groups', T.G.filter((g) => !g.gone).map((g) => g.k + ':' + g.m.length).join(' '), '| cases', T.cases.length, JSON.stringify(T.cases.reduce((a, c) => { a[c.st + (c.wrong ? '-wrong' : '')] = (a[c.st + (c.wrong ? '-wrong' : '')] || 0) + 1; return a; }, {})), '| loans', T.D.length, 'promises', JSON.stringify(T.W.reduce((a, w) => { a[w.k + w.st] = (a[w.k + w.st] || 0) + 1; return a; }, {})));
// S2-A: moods, strain and who believes it.
{ const avg = (L) => (L.length ? Math.round(L.reduce((a, p) => a + (p.md || 0), 0) / L.length * 10) / 10 : 0), kid = live.filter((p) => ST.age(p, T.day) < 18), ad = live.filter((p) => ST.age(p, T.day) >= 18);
  const cnt = (k) => T.E.filter((e) => e.k === k).length, nr = T.R.reduce((a, r) => a + (r.no ? Object.keys(r.no).length : 0), 0), nd = T.R.reduce((a, r) => a + (r.dq ? Object.keys(r.dq).length : 0), 0);
  console.log('mood avg', avg(live), 'adults', avg(ad), 'children', avg(kid), '| under -40', live.filter((p) => p.md < -40).length, 'under -60', live.filter((p) => p.md < -60).length, '| strain over 60', live.filter((p) => p.sx > 60).length, '| refusing', nr, 'doubting', nd, '| kept: defend', cnt('defend'), 'outburst', cnt('outburst'), 'brokedown', cnt('brokedown'), 'binge', cnt('binge'), 'walkedoff', cnt('walkedoff'), 'confessed', cnt('confessed')); }
// S16-B: what went around in play, old injuries, doctors put off.
{ const fl = SEAS.filter((e) => ST.year(e.d) >= ST.year(T.day) - 10), k = (x) => T.E.filter((e) => e.k === x).length; console.log('going around, the last ten years:', fl.map((e) => e.x.k + ' ' + ST.year(e.d) + ': ' + e.x.n).join(', ') || 'nothing', '| old injuries', live.filter((p) => p.inj).length, 'limps', live.filter((p) => ST.gait(p) === 1).length, 'canes', live.filter((p) => ST.gait(p) === 3).length, 'replaced', k('replaced'), '| put off the doctor', k('putoff')); }
// S16-C: smokers by decade (the census), habits, the lists on the fridge and what was left too long.
{ const k = (x) => T.E.filter((e) => e.k === x).length, g = live.filter((p) => ST.age(p, T.day) >= 18), hb = (x) => g.filter((p) => ST.habOf(p, x)).length, td = {}; g.forEach((p) => (p.td || []).forEach((x) => { td[x[0]] = (td[x[0]] || 0) + 1; }));
  console.log('smokers, in 100 grown-ups:', (T.cen || []).filter((r) => r.smoke >= 0).map((r) => r.y + ': ' + Math.round(100 * r.smoke / (r.ms.married + r.ms.widowed + r.ms.divorced + r.ms.never))).join(' '), '| now', g.filter(ST.smokes).length, 'off them', g.filter((p) => ST.habOf(p, 'smoke') && !ST.smokes(p)).length, '| crossword', hb('word'), 'walk', hb('walk'), 'beer', hb('beer'), 'calls Mom', hb('mom'), '| quit', k('quitsmoking'), 'again', k('smokedagain'), '| on lists now', JSON.stringify(td), 'overdue', g.reduce((a, p) => a + (p.td || []).filter((x) => x[3] < T.day).length, 0), '| lights off', k('shutoff'), 'too late', k('toolate'), '| noticed', k('noticed2')); }
// S16-A: the body.
{ const L = live.filter((p) => p.bd), av = (k) => L.reduce((a, p) => a + p.bd[k], 0) / L.length, c = (f) => L.filter(f).length, ac = T.E.filter((e) => e.k === 'crash' || e.k === 'millaccident' || e.k === 'hurt');
  console.log('body: sleep', (av(0) / 10).toFixed(1) + ' h, tired', c(ST.tired), '| weight', av(1).toFixed(0), 'over 250 lb', c((p) => p.bd[1] > 250), '| fitness', av(2).toFixed(0), 'under 20', c((p) => p.bd[2] < 20), '| in bad pain', c(ST.sore), '| accidents', ac.length, 'to somebody tired', ac.filter((e) => e.x && e.x.tired).length, '| by decade, sleep/weight/fitness', BODY.join(' ')); }
// S2-B: grief, the low stretch, people who change, fears.
{ const cnt = (k) => T.E.filter((e) => e.k === k).length, o40 = live.filter((p) => ST.age(p, T.day) >= 40), low = live.filter((p) => p.low);
  console.log('grieving', live.filter((p) => p.gl).length, 'deep (over 60)', live.filter((p) => p.grief > 60).length, '| low now', low.length, 'depths', low.map((p) => p.lw).join('') || '-', '| low', cnt('low') + cnt('brokedown'), 'noticed', cnt('noticed'), 'lifted', cnt('lifted'), 'hospital', cnt('hospital'), '| changed over 40', Math.round(o40.filter((p) => p.chg).length / Math.max(1, o40.length) * 100) + '%', '| afraid', live.filter((p) => ST.fears(p).length).length); }
// S2-C: pills, meth, what is on people's minds; divorces and drinkers per decade (PLAN S2 run.js adds).
{ const cnt = (k) => T.E.filter((e) => e.k === k).length, od = T.E.filter((e) => e.k === 'death' && e.x && e.x.od), ad = live.filter((p) => ST.age(p, T.day) >= 18 && !p.aw), wk = {};
  ad.forEach((p) => { const w = ST.worry(p); const k = w ? w.k : 'none'; wk[k] = (wk[k] || 0) + 1; });
  const dec = {}; T.E.forEach((e) => { if (e.k !== 'divorce' && e.k !== 'drinking') return; const d = Math.floor(ST.year(e.d) / 10) * 10; (dec[d] = dec[d] || [0, 0])[e.k === 'divorce' ? 0 : 1]++; });
  console.log('pills now', live.filter((p) => p.pill).map((p) => p.pill).join('') || '-', '| painpills', cnt('painpills'), 'clean', cnt('clean'), 'overdoses', od.length + ' (' + od.filter((e) => e.x.od === 2).length + ' public)', '| cook', cnt('cook'), 'trailerfire', cnt('trailerfire'), '| on their mind', Math.round((ad.length - (wk.none || 0)) / Math.max(1, ad.length) * 100) + '%', JSON.stringify(wk));
  console.log('per decade (divorces/new drinkers)', Object.keys(dec).sort().map((d) => d + 's:' + dec[d][0] + '/' + dec[d][1]).join(' ')); }
// S3-B: the bank, mortgages and landlords.
if (T.BL) { const hh = T.H.filter((h) => !h.gone && h.m.length), mo = hh.filter((h) => h.own && h.mort > 0 && h.pay > 0), cnt = (k) => T.E.filter((e) => e.k === k).length, lords = hh.filter((h) => ST.rentals(h).length);
  console.log('bank loans', T.BL.length, JSON.stringify(T.BL.reduce((a, b) => { a[b.why] = (a[b.why] || 0) + 1; return a; }, {})), '| owners', hh.filter((h) => h.own).length, 'mortgaged', mo.length, 'avg housing', mo.length ? Math.round(mo.reduce((s, h) => s + h.pay + ST.ESC, 0) / mo.length) : '-', 'underwater now', hh.filter((h) => h.under).length, '| landlords', lords.length, 'rentals', lords.reduce((s, h) => s + ST.rentals(h).length, 0), '| manager', ST.X.bankMgr() >= 0 ? ST.full(ST.P(ST.X.bankMgr())) : 'none', '| denied', cnt('loandenied'), 'boughtrent', cnt('boughtrent'), 'evicted', cnt('evicted'), 'underwater', cnt('underwater'), 'foreclosed', cnt('foreclosed')); }
// S3-C: the streets, the houses' marks, the creek; and the plan's S3 lines (median home price by decade, best and worst names).
if (T.sts) { const cnt = (k) => T.E.filter((e) => e.k === k).length, homes = T.L.filter((l) => l.k === 'home'), dec = {};
  T.E.forEach((e) => { if ((e.k === 'boughthome' || e.k === 'builthome') && e.x && e.x.price) { const d = Math.floor(ST.year(e.d) / 10) * 10; (dec[d] = dec[d] || []).push(e.x.price); } });
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], fn = Object.keys(T.fam || {}).sort((a, b) => T.fam[b].s - T.fam[a].s);
  console.log('streets', Object.keys(T.sts).map((st) => st.replace(/ (St|Rd|Dr|Ln)$/, '') + ':' + Math.round(T.sts[st].cd)).join(' '), '| repaved', cnt('repaved'), '| marked homes', homes.filter((l) => l.mk && l.mk.length).length, 'dark', homes.filter((l) => ST.darkMark(l)).length, '| "the X place"', homes.filter((l) => / place$/.test(ST.plName(l)) && l.hh.length).length, '| needs work', homes.filter((l) => l.cd < 35).length, '| dirt', T.L[T.millId].biz.dirt || 0, 'fishkill', cnt('fishkill'), 'fined', cnt('fined'), 'settled', cnt('settled'), 'creek cancers', (T.creekIll || []).length);
  console.log('median home price by decade', Object.keys(dec).sort().map((d) => d + 's:' + med(dec[d])).join(' '), '| bank cash', Math.round(T.bank.cash), 'loans denied', cnt('loandenied'), '| best names', fn.slice(0, 3).map((k) => k + ' ' + T.fam[k].s).join(', '), '| worst', fn.slice(-3).map((k) => k + ' ' + T.fam[k].s).join(', ')); }
// S4-B: the mill's shifts now and its hands by shift, carpools, the night's kinds.
if (ST.MILLSH) { const ml = T.L[T.millId], b = ml && ml.biz, cnt = (k) => T.E.filter((e) => e.k === k).length, by = [0, 0, 0];
  if (b && !b.closed) b.staff.forEach((id) => { const q = ST.P(id); if (q.job && ST.SHIFTROLE[q.job.role]) by[q.job.sh || 0]++; });
  console.log('mill shifts', b ? (b.closed ? 'closed' : (b.shifts || 1) + ' (days/second/nights ' + by.join('/') + ')' + (b.sh2 ? ', has run two' : ', never two')) : 'none', '| carpools', live.filter((p) => p.cp >= 0).length / 2, '| kept: gas', cnt('gasprices'), 'shifts', cnt('shifts'), 'quitcommute', cnt('quitcommute'), 'spotted', cnt('spotted'), 'carpool', cnt('carpool'));
}
// S4-C: the trade passed on (who was trained, last shifts and the passed over by decade, promotions that went to skill over
// years), the weeks after, side shops, gifts grown and wasted.
if (ST.lastShift) { const cnt = (k) => T.E.filter((e) => e.k === k).length, dec = {}, wk = live.filter((p) => p.job && p.job.role !== 'owner');
  T.E.forEach((e) => { if (e.k !== 'lastshift' && e.k !== 'passedover') return; const d = Math.floor(ST.year(e.d) / 10) * 10; (dec[d] = dec[d] || [0, 0])[e.k === 'lastshift' ? 0 : 1]++; });
  const pr = T.E.filter((e) => e.k === 'promoted' && e.x && e.x.sk != null), aft = {}; live.forEach((p) => { if (p.aft && p.aft[2] >= T.day) aft[p.aft[0]] = (aft[p.aft[0]] || 0) + 1; });
  const gw = live.filter((p) => ST.age(p, T.day) >= 18 && (p.tl || 0) > 40).length, ws = live.filter((p) => ST.age(p, T.day) > 25 && (p.tl || 0) < 30 && ST.tal(p).some((x) => x[1] > 70)).length;
  console.log('trained', wk.filter((p) => p.ment >= 0).length + '/' + wk.length, '| last shifts/passed over by decade', Object.keys(dec).sort().map((d) => d + 's:' + dec[d].join('/')).join(' '), '| promotions to skill over years', pr.filter((e) => e.x.sk).length + '/' + pr.length, '| weeks after', JSON.stringify(aft), '| side shops', T.L.filter((l) => l.side).map((l) => l.side.k).join(', ') || 'none', '(kept ' + cnt('sideshop') + ')', '| gifts grown', gw, 'wasted', ws);
}
// S6: old talk kept, secrets told and betrayed, hooks held, drivers let off, wrong convictions, names that stuck and the
// town's characters.
if (ST.tagRef) { const cnt = (k) => T.E.filter((e) => e.k === k).length, c = T.chars || {};
  console.log('old talk', T.R.filter((r) => r.old && !r.dead).length, '| confided/betrayed', cnt('confided') + '/' + cnt('betrayed'), '| hooks', (T.hk || []).length, 'pressed', cnt('pressed'), '| let off', cnt('letoff'), 'booked', cnt('dui'), '| wrong convictions', T.cases.filter((x) => x.wrong).length, 'of', T.cases.length,
    '| tags', live.filter((p) => p.tag).length + ' (' + live.filter((p) => p.tag && p.tag[2] > 0).length + ' good, ' + live.filter((p) => p.tag && !p.tag[3]).length + ' never true)', 'dropped', cnt('tagdropped'),
    '| characters', ST.CHK.map((k) => k + ':' + (c[k] >= 0 && T.P[c[k]] ? T.P[c[k]].fn : '-')).join(' '), 'lastofkind', cnt('lastofkind'), 'newchar', cnt('newchar'), 'spoke', cnt('spoke')); }
// S7: funeral turnout, carers, the Tuesday meeting, regrets and family feuds.
if (ST.ffOf) { const cnt = (k) => T.E.filter((e) => e.k === k).length, fs = T.E.filter((e) => e.k === 'funeral' && e.x && e.x.n > 0).map((e) => e.x.n), aa = (T.G || []).find((g) => g.k === 'aa' && !g.gone);
  console.log('funerals kept', fs.length, 'turnout avg', fs.length ? Math.round(fs.reduce((a, b) => a + b, 0) / fs.length) : 0, 'max', fs.length ? Math.max.apply(null, fs) : 0, 'record', T.funRec ? T.funRec.n : '-', '| carers', live.filter((p) => ST.caringNow && ST.caringNow(p)).length, '| aa members', aa ? aa.m.length : 0, '| regrets', live.filter((p) => p.rg && p.rg.length).length,
    '| family feuds', (T.ff || []).map((f) => f.a + '/' + f.b + ':' + f.heat).join(' ') || 'none', 'raised to hate', live.filter((p) => p.sh && p.sh.some((x) => /^Raised to hate/.test(x))).length, 'like a parent', live.filter((p) => p.sh && p.sh.some((x) => /^(Like|Nothing like) /.test(x))).length, 'second generation', live.filter((p) => p.gen >= 2).length, '| kept: feudended', cnt('feudended'), 'forbidden', cnt('forbidden'), 'skipped', cnt('skipped')); }
// S7-D (Y4): babies lost and life expectancy by sex, by decade (an abridged life table of the deaths here against the
// people here each year, as tests/life.js pools it), and the town at 75 years (the end of its past, then one played year
// would be later: population now).
{ const dec = {}, add = (d, k, v) => { const o = dec[d] = dec[d] || { b: 0, inf: 0, px: { m: {}, f: {} }, dx: { m: {}, f: {} } }; if (k === 'b') o.b += v; else if (k === 'inf') o.inf += v; };
  const B = [0, 1, 5, 15, 25, 35, 45, 55, 65, 75, 85], band = (a) => { let j = 0; for (let i = 0; i < B.length; i++) if (a >= B[i]) j = i; return j; };
  // (from everyone's dates, not the kept events, which the past thins: births here, and deaths here)
  T.P.forEach((p) => { if (p.off) return; if (p.nat || (p.arr && p.arr === p.b)) add(Math.floor(ST.year(p.b) / 10) * 10, 'b', 1); if (p.d && !(p.aw && p.aw <= p.d)) { const d = Math.floor(ST.year(p.d) / 10) * 10, a = (p.d - p.b) / 365.25; if (a < 1) add(d, 'inf', 1); add(d); const o = dec[d].dx[p.sex === 'f' ? 'f' : 'm']; o[band(a)] = (o[band(a)] || 0) + 1; } });
  // People-years from everyone's dates (here from arrival or birth to death, leaving or today), by band, per decade.
  T.P.forEach((p) => { const s0 = Math.max(p.arr || p.b, p.b), s1 = Math.min(p.d || T.day, p.aw || T.day, T.day); if (s1 <= s0) return; for (let y = ST.year(s0); y <= ST.year(s1); y++) { const a0 = Math.max(s0, ST.dnum(y, 0, 1)), a1 = Math.min(s1, ST.dnum(y + 1, 0, 1)); if (a1 <= a0) continue; const d = Math.floor(y / 10) * 10; add(d); const o = dec[d].px[p.sex === 'f' ? 'f' : 'm'], j = band((a0 - p.b) / 365.25); o[j] = (o[j] || 0) + (a1 - a0) / 365.25; } });
  const e0 = (o, sx) => { let l = 1, t = 0; for (let j = 0; j < B.length; j++) { const py = o.px[sx][j] || 0; if (py < 5) return '-'; const m = (o.dx[sx][j] || 0) / py; if (j === B.length - 1) { t += m > 0 ? l / m : l * 10; break; } const n = B[j + 1] - B[j], ax = j ? n / 2 : 0.1, q = Math.min(1, n * m / (1 + (n - ax) * m)); t += n * (l - l * q) + ax * l * q; l -= l * q; } return Math.round(t); };
  console.log('babies lost / born by decade', Object.keys(dec).filter((d) => +d >= 1960).sort().map((d) => d + 's:' + dec[d].inf + '/' + dec[d].b).join(' '), '| life expectancy men/women by decade', Object.keys(dec).filter((d) => +d >= 1960).sort().map((d) => d + 's:' + e0(dec[d], 'm') + '/' + e0(dec[d], 'f')).join(' '), '| people after the past', T.live.length, '| widowed living', live.filter((p) => p.sp < 0 && p.wid != null).length); }
console.log('budget hist', (T.bud.hist || []).join(' '));
console.log('budget', Math.round(T.bud.cash), 'rate', T.bud.rate, 'cuts', T.bud.cut, '| hv', T.hv, 'leak', T.leak, 'mapN', T.mapN, '| lore', T.lore.length, 'trad', T.trad.map((t) => t.n).join(','), '| milford', JSON.stringify(T.N.rec), T.N.plant);
// S8-B: the ones who left and what they did out there, classes met again, the crowds now.
console.log('away with a family out there', T.P.filter((p) => p.aw && !p.d && !p.off && ((p.sp >= 0 && T.P[p.sp].off) || p.kids.some((k) => T.P[k].off))).length, 'letters', T.E.filter((e) => e.k === 'letter').length, 'reunions', T.E.filter((e) => e.k === 'reunion').length, 'crazes', (T.cz || []).length, 'crowds', Object.keys(ST.D.CROWDS).map((k) => k + ':' + ST.crowdIds(T, k).length).join(' '));
// S8-C: the searches, the hard houses and what came of them, growing old in public.
{ const c = (k) => T.E.filter((e) => e.k === k).length; console.log('searches', c('search'), 'found', c('found'), 'too late', T.E.filter((e) => e.k === 'search' && e.x.late).length, '| hard houses', c('hardhouse'), 'police called', c('policecall'), 'left', c('leftwith'), 'went back', c('wentback'), 'stepped in', c('steppedin'), 'told', c('gothelp'), '| keys', c('keys'), 'suppers', c('meals'), 'Pleasant View', c('pleasantview'), 'there now', (T.pv || []).length); }
const bz = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill'); console.log('biz', bz.map((l) => l.k + ':' + Math.round(l.biz.cash / 1000) + 'k/r' + l.biz.red + '/p' + Math.round(l.biz.pr || 0)).join(' '));
// S14-A: a shop's month by type (sales, goods, wages, what the owner took, a month on average last year), and the drawers.
if (ST.shopBook) { const Y = ST.year(T.day), o = {}; bz.forEach((l) => { const r = ST.dbYear(l, Y - 1); if (r && r.i) o[l.k] = [r.i, r.o, r.g, r.w, r.t].map((n) => (n / 12000).toFixed(1)).join('/'); }); const c = (k) => T.E.filter((e) => e.k === k).length;
  console.log('shop months, in/out/goods/wages/owner in thousands:', Object.keys(o).map((k) => k + ' ' + o[k]).join(', '), '| drawers short', c('drawershort'), 'wrongly asked', c('accused'), 'caught', c('caughtdrawer'), '| took home nothing', c('tooknothing'), '| shops opened/closed', c('opened') + '/' + c('closed')); }
// S14-B: runs on the shelves, who in town sells to whom, and the kitchens.
if (ST.shelf) { const c = (k) => T.E.filter((e) => e.k === k).length; console.log('sold out (kept)', c('soldout'), 'shops out of something now', bz.filter((l) => l.biz.st).length, '| links in town', bz.map((l) => (l.biz.sup || []).filter((r) => r[1] >= 0).map((r) => l.k + '<' + T.L[r[1]].k).join(' ')).filter(Boolean).join(' '), '| lost a supplier', c('lostsupplier'), '| dishes', bz.filter((l) => l.biz.sig).map((l) => ST.D.MENU[l.k][l.biz.sig[0]][0]).join(', '), '| not the same', c('notthesame')); }
// S14-C: the regulars and their usual.
if (ST.usual) { const rg = []; live.forEach((p) => (p.rt || []).forEach((r) => { const l = T.L[r[0]]; if (ST.SERVES[l.k]) rg.push([p, l, r]); })); const e = T.E.filter((x) => x.k === 'saidorder');
  console.log('regulars with a usual', rg.length, 'ten years', rg.filter((x) => T.day - x[2][3] >= 3650).length, 'coffee only', rg.filter((x) => ST.usual(x[0], x[1], x[2][2]).why === 'tight').length, 'for the heart', rg.filter((x) => ST.usual(x[0], x[1], x[2][2]).why === 'heart').length, 'known by a server', rg.filter((x) => ST.knowsOrder(x[0], x[1])).length, '| orders said out loud', e.length, e.map((x) => ST.year(x.d)).join(' '), '| worth a month', Math.round(rg.reduce((a, x) => a + ST.usualMonth(x[0], x[1]), 0))); }
// S15-A: what gives out a year (kept ones, the last ten years), what is broken now, the houses, and the fire company.
if (ST.house) { const hs = T.L.filter((l) => l.k === 'home' && l.hh.length), pf = T.E.filter((e) => e.k === 'partfail'), fs = T.E.filter((e) => e.k === 'fire' && e.x.t);
  console.log('parts that gave out (kept)', ST.D.PARTS.map((p, i) => p[0] + ' ' + pf.filter((e) => e.x.pt === i).length).join(', '), '| broken now', ST.D.PARTS.map((p, i) => p[0] + ' ' + hs.filter((l) => (l.br || []).some((b) => b[0] === i)).length).join(', '), '| left', T.E.filter((e) => e.k === 'leftbroken').length, '| cold snaps', T.E.filter((e) => e.k === 'coldsnap').length, '| houses average', Math.round(hs.reduce((a, l) => a + l.cd, 0) / hs.length), '| paying off a repair', T.H.filter((h) => h.fix > 0).length, '| fires', fs.map((e) => e.x.cause + ' ' + e.x.t[1] + '/' + e.x.t[2] + (e.x.saved ? '' : ' lost')).join(', ')); }
// S15-B: who fixed what is fixed now, how well, who waits, and the hail.
if (ST.partFix) { const by = {}; let q = 0, n = 0; T.L.forEach((l) => (l.pf || []).forEach((f) => { const p = f[1] >= 0 ? T.P[f[1]] : null, k = p ? (p.job && T.L[p.job.pl] && T.L[p.job.pl].k === 'trades' ? 'the shop' : 'people') : f[1] === -2 ? 'crews' : 'Milford'; by[k] = (by[k] || 0) + 1; q += f[3]; n++; })); const s = ST.tradesShop(T), hl = T.E.filter((e) => e.k === 'hailstorm');
  console.log('repairs by', JSON.stringify(by), 'how well', Math.round(q / Math.max(1, n)), '| trades shop', s ? ST.plName(s) + ', ' + (s.biz.wl || []).length + ' waiting' : 'none', '| left broken', T.L.filter((l) => l.k === 'home' && l.hh.length && l.br).length, '| hail storms', hl.map((e) => ST.year(e.d) + ':' + e.x.n).join(' '), '| scammed', T.E.filter((e) => e.k === 'scammed').length); }
// S20-C: what the town drives, by age, and where the rest went.
if (T.V) { const cy = ST.year(T.day), on = T.V.filter((v) => !v.at), by = {}, at = {}; on.forEach((v) => { const a = Math.floor(Math.max(0, cy - v.y) / 5) * 5; by[a + '-' + (a + 4)] = (by[a + '-' + (a + 4)] || 0) + 1; }); T.V.forEach((v) => { if (v.at) at[v.at[0]] = (at[v.at[0]] || 0) + 1; }); console.log('vehicles by age', JSON.stringify(by), 'gone', JSON.stringify(at), '| two owners or more', T.V.filter((v) => v.own.length > 1).length + ' of ' + T.V.length, '| handed down', T.E.filter((e) => e.k === 'handmedown').length, 'on blocks', T.E.filter((e) => e.k === 'onblocks').length, '(kept)'); }
// S21-A: who does what in the homes of a couple (men's share of each), the unfair ones, what came of it, and the family dishes.
if (T.H.some((h) => h.ch)) { const m = [0, 0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0, 0], hh = T.H.filter((h) => !h.gone && h.m.length); hh.forEach((h) => { const p = T.P[h.m[0]]; if (!h.ch || p.sp < 0 || T.P[p.sp].hh !== h.i) return; for (let k = 0; k < 6; k++) if (h.ch[k]) { n[k]++; if (T.P[h.ch[k][0]].sex === 'm') m[k]++; } }); console.log('men do', ST.D.CHORES.slice(0, 6).map((c, k) => c[0] + ' ' + Math.round(m[k] / Math.max(1, n[k]) * 100) + '%').join(', '), '| one does it all for a year', hh.filter((h) => h.unf && T.day - h.unf[2] > 365).length, '| had it out (kept)', T.E.filter((e) => e.k === 'chorefight').length, '| divorces over it', T.E.filter((e) => e.k === 'divorce' && e.x.why === 'chores').length, '| family dishes a home', (hh.reduce((a, h) => a + (h.dish || []).length, 0) / hh.length).toFixed(1), 'lost', (T.dsh || []).length, 'learned', T.E.filter((e) => e.k === 'learneddish').length); }
// S21-C: herds and milk checks, and the dogs that work.
if (T.L.some((l) => l.biz && l.biz.cats !== undefined)) { const k = (x) => T.E.filter((e) => e.k === x).length; console.log('herds', T.L.filter((l) => l.k === 'farm' && l.biz && !l.biz.closed).map((l) => (l.biz.hd ? l.biz.hd.k + ' ' + l.biz.hd.n + ' (last check $' + l.biz.hd.ck + ' in 1990 money)' : l.corp ? 'a company' : 'crops') + ', ' + l.biz.cats + ' cats').join('; ') || 'no farm', '| half died', k('herdsick'), 'sold', k('herdsale'), 'called the grocer', k('calledpete'), '| working dogs', T.A.filter((a) => !a.d && a.job).map((a) => a.n + ' ' + a.job + (a.rp ? ' ' + a.rp[0] + ' coons, best ' + a.rp[1] : '')).join(', ') || 'none'); }
// S21-B: gardens, jars and the woods.
if (T.deer !== undefined) { const g = T.L.filter((l) => ST.gardenOf(l)), j = T.H.filter((h) => !h.gone && h.jar), n = (k, f) => T.E.filter((e) => e.k === k && (!f || f(e))).length; console.log('gardens', g.length, 'asparagus beds', T.L.filter((l) => l.asp).length, '| jars', j.reduce((a, h) => a + h.jar, 0), 'in', j.length, 'homes, full shelves', j.filter((h) => h.jar >= ST.JARFULL).length, '| late frosts (kept)', n('frost'), 'gardens lost to them', n('frostkill'), '| deer', T.deer, 'wrecks with one', n('crash', (e) => e.x.deer), 'coyotes', T.coy, 'took', n('coyote'), '| big bucks', n('bigbuck', (e) => !e.x.e), 'shot', n('bigbuck', (e) => e.x.e === 'shot'), 'died old', n('bigbuck', (e) => e.x.e === 'died'), '| fights over trash cans', n('argue', (e) => e.x.t === 'the trash cans')); }
// S15-C: what the street sees today, the mowing, and who came because of it.
if (ST.street) { const c = {}; T.L.forEach((l) => ST.street(l, T.day).forEach((s) => { c[s.k] = (c[s.k] || 0) + 1; })); console.log('the street sees', JSON.stringify(c), '| mowed (kept)', T.E.filter((e) => e.k === 'mowed').length, '| found because of a sign', T.E.filter((e) => e.k === 'checked' && e.x.sg).length); }
console.log('hobby people', live.filter((p) => p.hb && Object.keys(p.hb).length).length, 'conds', live.reduce((a, p) => a + (p.hc ? p.hc.length : 0), 0), 'nick', live.filter((p) => p.nk).length, 'wills', live.filter((p) => p.will).length, 'gp', live.filter((p) => p.gp != null).length, 'preg', live.filter((p) => p.preg).length, 'trucks', T.H.filter((h) => !h.gone && h.truck).length);
// For the realism stages' balance ranges (PLAN 1.9): births, deaths, weddings and divorces per decade, drinkers, recessions
// (with how the wider world was doing that year, once ST.WY exists), households in the red and median savings.
{
  const dec = {}; T.E.forEach((e) => { if (['birth', 'death', 'wedding', 'divorce'].indexOf(e.k) < 0) return; const d = Math.floor(ST.year(e.d) / 10) * 10; (dec[d] = dec[d] || { birth: 0, death: 0, wedding: 0, divorce: 0 })[e.k]++; });
  console.log('per decade (births/deaths/weddings/divorces)', Object.keys(dec).sort().map((d) => d + 's:' + dec[d].birth + '/' + dec[d].death + '/' + dec[d].wedding + '/' + dec[d].divorce).join(' '));
  const recE = T.E.filter((e) => e.k === 'recession'), rec = recE.map((e) => { const y = ST.year(e.d); return y + (ST.WY ? ' (world ' + ST.WY(y).econ + ')' : ''); });
  if (ST.WY && recE.length) console.log('recessions in or next to a bad year for the country', recE.filter((e) => { const y = ST.year(e.d); return [y - 1, y, y + 1].some((x) => ST.WY(x).econ < 0); }).length + ' of ' + recE.length);
  const hh = T.H.filter((h) => !h.gone && h.m.length), sav = hh.map((h) => h.sav).sort((a, b) => a - b);
  console.log('drinkers living', live.filter((p) => p.drink >= 2).length, '| recessions', rec.length ? rec.join(', ') : 'none', '| households in the red', hh.filter((h) => h.sav < 0).length + ' of ' + hh.length + ' (' + Math.round(hh.filter((h) => h.sav < 0).length / hh.length * 100) + '%)', '| median savings', Math.round(sav[sav.length >> 1]));
}
// The laws of the town (src/laws.js, S0.6), judged as for a town of this version, and the 3 biggest lists by KB (the
// town's own lists and, summed over everyone, each person's).
{
  const r = ST.lawCheck(T, { sim: ST.SIM }), all = r.ok.length + r.broken.length;
  console.log('Laws: ' + (r.broken.length ? (all - r.broken.length) + ' of ' + all + ' hold; broken ' + r.broken.map((b) => b.id + ' ' + b.n).join(', ') : all + ' hold') + (r.skipped.length ? ' (' + r.skipped.length + ' for a later version)' : ''));
  const kbs = {}, add = (k, v) => { if (v && typeof v === 'object') kbs[k] = (kbs[k] || 0) + JSON.stringify(v).length; };
  Object.keys(T).forEach((k) => { if (k !== 'P' && k !== 'ei' && Array.isArray(T[k])) add('T.' + k, T[k]); });
  T.P.forEach((p) => Object.keys(p).forEach((k) => { if (p[k] && typeof p[k] === 'object') add('T.P[].' + k, p[k]); }));
  console.log('Biggest lists: ' + Object.keys(kbs).sort((a, b) => kbs[b] - kbs[a]).slice(0, 3).map((k) => k + ' ' + Math.round(kbs[k] / 1024) + ' KB').join(', '));
}
// The census (S1.2-A, Y2): each count of the town, its people, homes, the share of homes with one person and the share of
// grown-ups married.
{
  const pc = (a, b) => (b ? Math.round(a / b * 100) + '%' : '-');
  console.log('Census: ' + (T.cen || []).map((r) => r.none ? r.y + ' none' : r.y + (r.f ? ' (founding)' : '') + (r.part ? ' (rebuilt)' : '') + ' ' + r.n + ' people' + (r.hh != null ? ', ' + r.hh + ' homes, ' + pc(r.kinds.alone, r.hh) + ' alone, ' + pc(r.ms.married, r.ms.married + r.ms.widowed + r.ms.divorced + r.ms.never) + ' married' : '')).join('; '));
}
// Towns like ours (S11-D): what the latest count names as different, and the misses against figures nobody checked yet.
{
  if (!ST.W) { if (!ST.Z) require('../src/close.js'); require('../src/words.js'); }
  const r = (T.cen || [])[T.cen.length - 1];
  if (r) { const L = ST.W.likeUs(r.y).filter((x) => x.sig); console.log('Towns like ours, ' + r.y + ': ' + (L.filter((x) => x.chk).map((x) => x.words).join(' ') || 'nothing named') + (L.some((x) => !x.chk) ? ' (rough: ' + L.filter((x) => !x.chk).map((x) => (x.side > 0 ? 'more ' : 'fewer ') + ST.W.LIKE[x.m].noun).join(', ') + ')' : '')); }
}
// The real-life check on this one town's past (S1.2-B): how its decades sit against the real numbers (tests/life.js;
// one town is a small group, so most misses read SOFT). Judged as SIM 6 at least, the stage its rows start in.
{
  const sim = Math.max(ST.SIM, 6), J = LIFE.judge(LIFE.rowsFrom(ST.D.REAL), LIFE.aggregate([lifeTab]), { sim: sim }), n = (v) => J.filter((r) => r.verdict === v).length;
  console.log('Real life (this past, judged as SIM ' + sim + '): ' + n('OK') + ' OK, ' + n('SOFT') + ' SOFT (' + J.filter((r) => r.verdict === 'SOFT' && r.far).length + ' would fail once checked), ' + n('FAIL') + ' FAIL, ' + n('SKIP') + ' SKIP' + (n('FAIL') ? ' (' + J.filter((r) => r.verdict === 'FAIL').map((r) => r.id).join(', ') + ')' : ''));
}
// The timing of a life (S8-D, Y5): medians by decade, from this town alone.
{
  const med = (v) => { v = v.slice().sort((a, b) => a - b); return v.length ? (v[v.length >> 1]).toFixed(1) : '-'; }, by = {};
  const add = (y, k, v) => { const d = Math.floor(y / 10) * 10, o = by[d] || (by[d] = { m: [], f: [], afb: [], ret: [] }); v.forEach((x) => o[k].push(x)); };
  Object.keys(lifeTab.afm || {}).forEach((y) => { add(+y, 'm', lifeTab.afm[y].m); add(+y, 'f', lifeTab.afm[y].f); });
  Object.keys(lifeTab.tim || {}).forEach((y) => { add(+y, 'afb', lifeTab.tim[y].afb); add(+y, 'ret', lifeTab.tim[y].ret); });
  console.log('Ages by decade (men first married / women / first baby / retired): ' + Object.keys(by).sort().filter((d) => ['m', 'f', 'afb', 'ret'].some((k) => by[d][k].length)).map((d) => d + 's ' + ['m', 'f', 'afb', 'ret'].map((k) => med(by[d][k])).join('/')).join(', '));
}
// The churches, the graves and the town's mood (S9-A).
if (T.gr) {
  const hh = T.H.filter((h) => !h.gone && h.m.length), who = [0, 1].map((k) => { const q = ST.pastorAt(T, k); return ST.churchLot(T, k).n + ' ' + T.live.filter((id) => ST.goes(T, T.P[id], T.day, 52) === k).length + ' in the pews, ' + hh.filter((h) => h.cg === k).length + ' families, ' + (q ? 'Pastor ' + ST.full(q) : 'no pastor'); });
  console.log('Churches: ' + who.join('; ') + '; no church ' + hh.filter((h) => h.cg < 0).length + ' families. Splits ' + T.E.filter((e) => e.k === 'churchsplit').length + ', visits on record ' + T.E.filter((e) => e.k === 'pastorvisit').length + '. Graves ' + T.gr.length + ', forgotten ' + T.gr.filter((g) => g[2]).length + ', taken on ' + T.gr.filter((g) => g[3] >= 0).length + '. Mood ' + JSON.stringify(T.tone));
}
// The team year by year, the fairs and the capsule (S9-B).
if (T.fy) {
  const ys = Object.keys(T.team).map(Number).sort(), nm = (id) => (id >= 0 && T.P[id] ? ST.full(T.P[id]) : '-');
  console.log('Football by year: ' + ys.map((y) => y + ' ' + T.team[y].w + '-' + T.team[y].l + (T.team[y].title ? '*' : '')).join(', ') + ' (* a title). Knees ' + T.E.filter((e) => e.k === 'injured').length + ', letters from a college ' + T.E.filter((e) => e.k === 'offer').length + ', coaches let go ' + T.E.filter((e) => e.k === 'coachfired').length);
  console.log('Fair champions: ' + Object.keys(T.fy).slice(-10).map((y) => y + ' ' + nm(T.fy[y].champ) + ' (' + T.fy[y].ck + ')').join(', ') + '. Time capsules: ' + (T.cap || []).map((c) => c.y + ' to ' + ST.year(c.open) + (c.done ? ', opened' : '')).join('; '));
}
// Farms and the mill hands' union (S9-C).
if (ST.landV) {
  const b = T.L[T.millId].biz, y = (k) => T.E.filter((e) => e.k === k).map((e) => ST.year(e.d)).join(', ') || 'none', hs = b.staff.map((i) => T.P[i]).filter((p) => p.job.role !== 'owner');
  console.log('Farms: ' + T.L.filter((l) => l.k === 'farm').map((l) => ST.plName(l) + (l.biz.closed ? ' (closed)' : l.corp ? ' (a company)' : '') + ' ' + l.ac + ' acres, worth ' + ST.landV(l, T.day) + ', owes ' + ST.farmDebt(l) + ', cash ' + Math.round(l.biz.cash)).join('; ') + '. Auctions ' + y('farmauction') + '; saved by a penny ' + y('pennyauction') + '; harvest bees ' + y('harvestbee') + '; divided or bought out ' + y('farmsplit') + '; land sold ' + y('landsold'));
  console.log('Union: ' + (b.union ? 'yes' : 'no') + ', votes ' + y('unionvote') + '; strikes ' + y('strike') + '; crossed ' + y('crossed') + '; pay ' + (b.pay || 1) + '; trust in the mill ' + (hs.length ? Math.round(hs.reduce((a, p) => a + p.mv, 0) / hs.length) : '-') + ' on average, over 0 for ' + hs.filter((p) => p.mv > 0).length + ' of ' + hs.length);
}
// The weather's memory, world days and the draft (S10-A).
if (T.wyH) {
  const by = {}; T.E.filter((e) => e.k === 'recordwx').forEach((e) => { by[e.x.k] = (by[e.x.k] || 0) + 1; });
  const dr = {}; let n1 = 0; T.E.forEach((e) => { if (e.k === 'dryend') dr[e.x.n] = (dr[e.x.n] || 0) + 1; if (e.k === 'drought') n1++; }); const lng = Object.keys(dr).reduce((s, k) => s + dr[k], 0);
  console.log('Weather records broken since ' + T.rec.from + ': ' + (Object.keys(by).map((k) => k + ' ' + by[k]).join(', ') || 'none') + '. Droughts: ' + n1 + (n1 ? ' (' + (n1 - lng) + ' of one summer' + Object.keys(dr).map((k) => ', ' + dr[k] + ' of ' + k + ' years').join('') + ')' : '') + '. Floods ' + T.E.filter((e) => e.k === 'flood').length + ', houses bought out ' + (T.bo ? T.bo.n : 0));
  // Litters (S18-A): who isn't fixed, and what became of the young.
  { const L = T.A.filter((a) => !a.d && a.hh >= 0 && a.k !== 'horse'), R = T.A.reduce((s, a) => s.concat(a.lt || []), []), c = (i) => R.reduce((s, r) => s + r[i], 0), d = L.filter((a) => a.k === 'dog'); console.log('Litters by ' + T.A.filter((a) => a.lt).length + ' mothers we have pages for: ' + R.length + ', ' + c(1) + ' young, ' + c(5) + ' to the shelter, ' + c(6) + ' out of town, ' + c(3) + ' still to place. Fixed ' + L.filter((a) => a.fixd).length + ' of ' + L.length + ', both parents known ' + L.filter((a) => a.ma >= 0 && a.pa >= 0).length + ', on a chain ' + d.filter(ST.chained).length + ' of ' + d.length + ' dogs, on a bed ' + L.filter(ST.inBed).length + '. A groomer: ' + (T.L.some((l) => l.k === 'groomer' && l.biz && !l.biz.closed) ? 'yes' : 'no')); }
  // The vet's bills by what they did, and the dogs that got out (S18-B).
  { const v = T.E.filter((e) => e.k === 'vetbill'), by = {}; v.forEach((e) => { by[e.x.do] = (by[e.x.do] || 0) + 1; }); const l = T.E.filter((e) => e.k === 'lostdog'), f = T.E.filter((e) => e.k === 'founddog'), w = {}; l.forEach((e) => { w[e.x.why] = (w[e.x.why] || 0) + 1; }); console.log('Vet bills on record ' + v.length + ': ' + (Object.keys(by).map((k) => k + ' ' + by[k]).join(', ') || 'none') + '; family loans for one ' + T.E.filter((e) => e.k === 'loan' && e.x.an != null && !e.x.bank).length + '; a vet in town: ' + (ST.vetShop() ? 'yes' : 'no') + '. Lost dogs ' + l.length + ' (' + (Object.keys(w).map((k) => k + ' ' + w[k]).join(', ') || 'none') + '), found ' + f.length + ', after ' + (f.length ? (f.reduce((s, e) => s + e.x.days, 0) / f.length).toFixed(1) : '0') + ' days, killed on Route 9 ' + T.E.filter((e) => e.k === 'hitbycar' && e.x.lost).length + '.'); }
  // Bites, barking, hens, small claims, and the shelter in Milford (S18-C).
  { const c = (k) => T.E.filter((e) => e.k === k).length, b = {}, cl = T.cases.filter((x) => x.k === 'claim'); T.E.forEach((e) => { if (e.k === 'dogbite') b[e.x.how] = (b[e.x.how] || 0) + 1; }); const of = ST.dogOfficer(), dog = T.tdog >= 0 ? ST.animal(T.tdog) : null; console.log('Bites on record ' + c('dogbite') + ' (' + (Object.keys(b).map((k) => k + ' ' + b[k]).join(', ') || 'none') + '), third calls about barking ' + T.E.filter((e) => e.k === 'barking' && e.x.t === 3).length + ', hens killed ' + c('henskilled') + ', small claims ' + cl.length + ' (won ' + cl.filter((x) => x.verdict).length + '), fences put up ' + T.L.filter((l) => l.fence > 0).length + ', leash law ' + (T.flags.leash ? 'yes' : 'no') + '. At the shelter ' + ST.penned(T).length + ', taken home from it ' + c('pethome') + ', kept back by the officer ' + c('tookhome') + ' (officer: ' + (of ? ST.full(of) : 'none') + '). Town dogs so far ' + c('towndog') + (dog ? ', now ' + (dog.nn || []).map((x) => x[0]).join(' / ') : '') + '.'); }
  // The machines, the inspector, the owner's worries (S19-B).
  { const k = (x) => T.E.filter((e) => e.k === x), S = T.L.filter((l) => l.biz && !l.biz.closed && l.biz.hs), I = k('inspected'); console.log('Inspections on record: ' + I.length + ', lowest ' + Math.min(100, ...I.map((e) => e.x.n)) + '; in the windows now ' + (S.map((l) => l.k + ' ' + l.biz.hs[0]).join(', ') || 'nothing') + '. Machines that quit, on record: ' + k('eqfail').length + ', broken now ' + T.L.reduce((n, l) => n + (l.biz && !l.biz.closed && l.biz.eq ? l.biz.eq.filter((r) => r[3]).length : 0), 0) + ', signs with a letter out ' + T.L.filter((l) => l.biz && !l.biz.closed && l.biz.sgn).length + '. Votes on the bar’s license: ' + k('vote').filter((e) => e.x.k === 'licence').length + '. Payroll short now: ' + T.L.filter((l) => l.biz && ST.payShort(l)).length + ', hours cut ' + T.L.filter((l) => l.biz && l.biz.cut).length + '.'); }
  // Things with a past, moving day and estate sales (S20-B).
  if (T.thg) { const n = (k) => T.E.filter((e) => e.k === k).length; console.log('Things: ' + T.thg.filter((t) => !t.at).length + ' in town, ' + T.thg.length + ' known of; pawned ' + n('pawned') + ', got back ' + T.E.filter((e) => e.k === 'pawned' && e.x.ok > 0).length + ', lost ' + n('lostthing') + ', sold ' + n('soldthing') + '; fought over ' + T.E.filter((e) => e.k === 'heirloom' && e.x.th).length + '; estate sales ' + n('estatesale') + ', too late ' + n('toolatesale') + '; pianos left in basements ' + T.L.filter((l) => l.left).length); }
  // Paydays, coffee cans and short months (S20-A).
  { const L = T.E.filter((e) => e.k === 'shortmonth'), by = {}; L.forEach((e) => { by[e.x.k] = (by[e.x.k] || 0) + 1; }); const c = live.filter((p) => p.can > 0); console.log('Paydays late: ' + T.E.filter((e) => e.k === 'latepay').length + '; coffee cans found: ' + T.E.filter((e) => e.k === 'foundstash').length + ', hidden now ' + c.length + (c.length ? ' ($' + c.map((p) => p.can).join(', $') + ')' : '') + '; short months ' + L.length + ': ' + (Object.keys(by).map((k) => k + ' ' + by[k]).join(', ') || 'none') + '. In pockets now: $' + live.reduce((a, p) => a + (p.pk || 0), 0) + '.'); }
  // Hand-overs and house rules (S19-C).
  { const k = (x) => T.E.filter((e) => e.k === x).length, S = T.D.filter((d) => d.hs != null), b = T.L.find((l) => l.k === 'bar' && l.biz && !l.biz.closed); console.log('Hand-overs: ' + S.length + ' shops sold on a handshake, ' + S.filter((d) => d.paid).length + ' paid off, ' + S.filter((d) => d.bad).length + ' let go, ' + S.filter((d) => !d.paid && !d.bad).length + ' still paying; passed on in the family ' + T.E.filter((e) => e.k === 'tookover' && e.x.how !== 'bought').length + ', bought outright ' + T.E.filter((e) => e.k === 'tookover' && e.x.how === 'bought').length + '. Old names on signs: ' + (T.L.filter((l) => l.on).map((l) => l.n + ' (' + l.on[0] + ')').join(', ') || 'none') + '. Rules at the bar now: ' + (b && b.biz.rules ? b.biz.rules.map((r) => r[0]).join(', ') : 'none') + ', on record ' + k('barrule') + ', jars ' + T.E.filter((e) => e.k === 'help' && e.x.k === 'jar').length + '.'); }
  // On the book, and where the homes shop (S19-A).
  { const c = (k) => T.E.filter((e) => e.k === k).length, L = T.L.filter((l) => l.biz && l.biz.tab), r = {}; T.H.forEach((h) => { if (!h.gone && h.shop) for (const k in h.shop) { const y = h.shop[k][1] || '-'; r[y] = (r[y] || 0) + 1; } }); console.log('On the book now: ' + (L.map((l) => ST.plName(l) + ' ' + Object.keys(l.biz.tab).length + ' families, $' + ST.tabOwed(l.biz) + ' of $' + Math.round(l.biz.cash)).join('; ') || 'nobody') + '. On record: ' + c('onbook') + ' went on it, ' + c('tabcalled') + ' called in, ' + c('tornout') + ' torn out, ' + c('leftstore') + ' changed stores. Why homes shop where they do: ' + (Object.keys(r).map((k) => k + ' ' + r[k]).join(', ') || 'no reason') + '.'); }
  // Animals (S13-A): here by kind, strays, how old the dead of the last 15 years got.
  { const L = T.A.filter((a) => !a.d && a.hh >= 0), k = (x) => L.filter((a) => a.k === x).length, ag = (x) => { const d = T.A.filter((a) => a.d && a.k === x); return d.length ? (d.reduce((s, a) => s + (a.d - a.b) / 365.25, 0) / d.length).toFixed(1) : 'none'; }; console.log('Animals: ' + k('dog') + ' dogs, ' + k('cat') + ' cats, ' + k('horse') + ' horses, ' + T.A.filter((a) => !a.d && a.hh === -1).length + ' on their own (' + T.A.filter((a) => !a.d && a.col >= 0).length + ' behind the diner); dog walkers ' + live.filter((p) => ST.X.rtHas(p, 'dog')).length + ', cats indoors ' + L.filter((a) => a.in).length + ', with two homes ' + L.filter((a) => a.h2 >= 0).length + '; age at death: dogs ' + ag('dog') + ', cats ' + ag('cat') + '.'); }
  console.log('The draft: ' + ['drafted', 'enlisted', 'ran', 'pulledstrings', 'killedaway', 'missing', 'warhome'].map((k) => k + ' ' + T.E.filter((e) => e.k === k).length).join(', ') + '. Names on the stone: ' + T.stone.length + '. World days: ' + T.E.filter((e) => e.k === 'worldday').map((e) => e.x.k).join(', ') + '; feuds ended then: ' + T.E.filter((e) => e.k === 'worldpeace').length);
}
// What the years brought into the houses, and the outside world (S10-B).
if (T.seat) {
  const hs = T.H.filter((h) => !h.gone && h.m.length), c = (b) => hs.filter((h) => h.tech & b).length, yr = (k) => T.E.filter((e) => e.k === k).map((e) => ST.year(e.d) + (e.x && e.x.v ? ' ' + e.x.v : '')).join(', ') || 'none';
  console.log('In ' + hs.length + ' homes now: ' + ST.D.TECH.map((t) => t[0] + ' ' + c(t[1])).join(', ') + '. By decade the country had: ' + [1970, 1980, 1990, 2000, 2010, 2020].map((y) => { const w = ST.WY(y); return y + ' color ' + w.tv + ' cable ' + w.cable + ' pc ' + w.pc + ' net ' + w.net + ' cell ' + w.cell + ' smart ' + w.smart; }).join('; '));
  console.log('First color sets: ' + yr('firsttv') + '. Supercenter ' + yr('bigbox') + ', chain ' + yr('chainbuy') + ', bank bought ' + yr('bankbought') + ', notices ' + yr('cutback') + ', lost ' + yr('serviceloss') + '. County races ' + T.E.filter((e) => e.k === 'countyrace').map((e) => ST.year(e.d) + (e.x.won ? ' won' : ' lost')).join(', ') + '.');
}
// Newcomers, Route 9 and 2020 (S10-C).
if (T.pass) {
  const why = {}; T.E.forEach((e) => { if (e.k === 'arrived') why[e.x.why || 'none'] = (why[e.x.why || 'none'] || 0) + 1; }); const ox = T.live.map((i) => T.P[i].ox).filter((v) => v > 0), n = (k) => T.E.filter((e) => e.k === k).length;
  console.log('Newcomers by reason: ' + Object.keys(why).map((k) => k + ' ' + why[k]).join(', ') + '; followed ' + n('kinfollowed') + '. Still from away: ' + ox.length + ' (' + ox.filter((v) => v >= 20).length + ' not from here). First outsider with a seat: ' + (T.E.filter((e) => e.k === 'firstoutsider').map((e) => ST.year(e.d)).join() || 'none'));
  console.log('Route 9 now: ' + (T.pass.map((o) => o.n + ' (' + o.k + ', ' + o.from + ', ' + o.seen + ')').join(', ') || 'nobody') + '; stayed ' + n('roadstay') + '. 2020: home ' + n('rodeitout') + ', masks ' + n('masksfight') + ', died of the virus ' + T.P.filter((p) => p.cz === 'the virus').length);
}
// The photographs (S11-C).
if (T.ph) {
  const n = {}, on = { h: 0, l: 0 }; T.ph.forEach((o) => { const k = T.ei[o.ev] ? T.ei[o.ev].k : '?'; n[k] = (n[k] || 0) + 1; if (o.at) on[o.at[0]]++; });
  console.log('photographs: ' + T.ph.length + ' kept (' + Object.keys(n).map((k) => k + ' ' + n[k]).join(', ') + '); on walls at home ' + on.h + ', in places ' + on.l + ', lost to fire ' + T.ph.filter((o) => o.lost).length + '; taken down ' + T.E.filter((e) => e.k === 'photodown').length + ' times, fought over ' + T.E.filter((e) => e.k === 'heirloom' && e.x.ph).length);
}
// The mill in full (S22-A, D71): who it sells to and until when, its machines, the board, and why it let people go.
{
  const b = T.L[T.millId].biz, n = (k) => T.E.filter((e) => e.k === k).length, lay = T.E.filter((e) => e.k === 'layoffs'), hu = [0, 0, 0]; T.E.forEach((e) => { if ((e.k === 'hurt' || e.k === 'millaccident') && e.x && e.x.ln >= 0) hu[e.x.ln]++; });
  console.log('the mill sells to: ' + ((b.cu || []).map((r) => ST.D.MILLCUST[r[0]][0] + ' ' + Math.round(r[1] * 100) + '% to ' + ST.year(r[2])).join(', ') || 'nobody') + ' | lost ' + n('lostcustomer') + ', new ' + n('newcustomer') + ' | machines from ' + (b.ln || []).map((r) => r[1]).join(', ') + ', hurt on each ' + hu.join(', ') + ' | the board says ' + (b.closed ? 'nothing' : T.day - b.sb) + ', record ' + (b.sbr || 0) + ', back to zero ' + T.E.filter((e) => e.k === 'board' && !e.x.up).length + ' times | layoffs ' + lay.length + ', after a customer lost ' + lay.filter((e) => (e.c || []).some((c) => T.ei[c] && T.ei[c].k === 'lostcustomer')).length);
}
// Jobs that know things, bad checks and robberies (S22-B, D77, D79).
{
  const E = (k) => T.E.filter((e) => e.k === k), by = {}, kw = {}; E('leak').forEach((e) => { by[e.x.k] = (by[e.x.k] || 0) + 1; }); live.forEach((p) => (p.kw || []).forEach((r) => { kw[r[1]] = (kw[r[1]] || 0) + 1; })); const g = T.L.filter((l) => l.biz && l.biz.bc);
  console.log('leaks ' + E('leak').length + ' ' + JSON.stringify(by) + ', families that changed stores over one ' + E('leftstore').filter((e) => e.x.y === 't').length + ' | known through a job now ' + JSON.stringify(kw) + ' | bad checks ' + E('badcheque').length + ', names up now ' + g.reduce((a, l) => a + l.biz.bc.length, 0) + ' | robberies ' + (E('robbery').map((e) => ST.year(e.d) + ' ' + ST.plName(T.L[e.p])).join(', ') || 'none'));
}
// Room 6 at the motel, and the garage's bays (S22-C, D78, D80).
{
  const E = (k) => T.E.filter((e) => e.k === k), m = ST.motelLot(T), g = T.L.find((l) => l.k === 'garage' && l.biz && !l.biz.closed), r = {}; ((m && m.biz.reg) || []).forEach((x) => { r[x[2]] = (r[x[2]] || 0) + 1; });
  console.log('motel ' + (m ? ST.plName(m) + ', ' + JSON.stringify(r) + ', by the week ' + ST.roomers(T, m).length : 'none') + ', stays on record ' + E('stayedat').length + ' | in the bays ' + ((g && g.biz.bay) || []).length + ', two weeks for a part ' + E('inthebay').length + ', wrecks through a bay ' + E('crash').filter((e) => e.x.bay).length + ', smelled of beer ' + E('crash').filter((e) => e.x.sm).length + ', a mechanic as witness ' + E('witness').filter((e) => e.x.how === 'bay').length);
}
// Plans begun and finished, and things lent (S23-A, D13, D23).
{
  const P2 = {}, now = {}, L = T.lent || []; T.E.forEach((e) => { if (e.k !== 'planstep' || !(e.x.up || e.x.n === e.x.tot && !e.x.b)) return; const o = P2[e.x.k] = P2[e.x.k] || [0, 0]; o[e.x.up ? 1 : 0]++; }); live.forEach((p) => { if (p.plan) now[p.plan.k] = (now[p.plan.k] || 0) + 1; });
  const op = T.E.filter((e) => e.k === 'opened'), sale = T.E.filter((e) => e.k === 'estatesale' && e.x.lb).length;
  console.log('plans now ' + JSON.stringify(now) + ', on record done and given up ' + JSON.stringify(P2) + ', shops opened through one ' + op.filter((e) => (e.c || []).some((i) => T.ei[i] && T.ei[i].k === 'planstep')).length + ' of ' + op.length + ' | lent out now ' + L.length + ' (' + L.filter((r) => T.day - r[3] > r[4]).length + ' late), asked for ' + T.E.filter((e) => e.k === 'stillgot').length + ', kept for good ' + (T.thg || []).filter((t) => t.hist.some((r) => r[2] === 8)).length + ' things with a past, turned up at an estate sale ' + sale);
}
// Who has edited the Ledger, and what it said (S11-B).
if (T.ed) {
  const n = (k) => T.E.filter((e) => e.k === k).length, p = ST.editor(T);
  console.log('The Ledger: ' + (p ? 'edited by ' + ST.full(p) + ' since ' + ST.year(T.ed.since) : 'no editor') + '; editors hired ' + (T.E.filter((e) => e.k === 'hired' && e.x.role === 'editor').map((e) => ST.year(e.d) + (e.x.kin != null ? ' (family)' : '')).join(', ') || 'none on record') + '; editorials ' + n('editorial') + ', votes it turned ' + T.E.filter((e) => e.k === 'vote' && (e.c || []).some((i) => T.ei[i] && T.ei[i].k === 'editorial')).length + ', elections ' + T.E.filter((e) => e.k === 'election' && e.x.ed).length + ', letters ' + n('lettered') + ', printed wrong ' + n('printed') + ', corrections ' + n('correction'));
}
// Bad bends with a name, places named for people, and who still tells the old stories (S11-A).
if (T.spots) {
  const sp = Object.keys(T.spots), nm = sp.filter((k) => T.spots[k].name), hs = ST.honors ? ST.honors() : [], L = T.lore || [];
  console.log('named places: ' + (nm.map((k) => T.spots[k].name + ' (' + T.spots[k].n + ' wrecks, ' + T.spots[k].dead + ' dead' + (T.spots[k].rail ? ', guardrail' : '') + ')').join('; ') || 'none') + ' | honored: ' + (hs.map((h) => ST.honName(h.hk, T.P[h.id])).join('; ') || 'none') + ' | legends told by someone: ' + L.filter((l) => (l.t || []).some((id) => ST.here(T.P[id]))).length + ' of ' + L.length + ', gone quiet ' + L.filter((l) => !l.lv).length);
}
// Why people came and went in the last ten years (S10-D), and with --web how related the town is (tests/kinweb.js).
{
  const y1 = ST.year(T.day), rows = T.stats.concat([Object.assign({ y: y1 }, T.yr)]).filter((s) => s.y > y1 - 10 && s.mi), say = (f) => { const o = {}; rows.forEach((s) => { for (const k in s[f]) o[k] = (o[k] || 0) + s[f][k]; }); return Object.keys(o).reduce((n, k) => n + o[k], 0) + ' (' + Object.keys(o).sort((a, b) => o[b] - o[a]).map((k) => k + ' ' + o[k]).join(', ') + ')'; };
  console.log('In ten years came ' + say('mi') + ', left ' + say('mo') + '.');
  if (ARGS.indexOf('--web') >= 0) { const KW = require('./kinweb.js'); console.log(KW.webLine([KW.web(T, T.day - 3652)], T.seed)); }
}
// Money in and out of town last year (S0.7-A): a copy plays one year with the ledger on; the real town is left as it was.
if (ARGS.indexOf('--ledger') >= 0) {
  const LED = require('./ledger.js'), keepT = ST.T, keepC = ST.C;
  try {
    const C = ST.unpack(ST.pack()); while (ST.year(C.day + 1) === ST.year(C.day)) ST.stepDay();
    const led = LED.start(ST, { replay: false }), first = C.day; while (C.day < first + 365 && !(ST.year(C.day + 1) !== ST.year(C.day) && C.day > first)) ST.stepDay();
    const r = led.close(); led.off();
    console.log('Money in and out of town last year (' + r.year + '): in ' + LED.dollars(ST, r.sumIn) + ', out ' + LED.dollars(ST, r.sumOut) + '; ' + LED.totals(ST, { in: r.totals.in, out: r.totals.out, mv: r.totals.mv }, 5) + '. ' + (r.ok ? 'Every dollar accounted for.' : r.lines.join(' | ')) + ' Richest tenth hold ' + Math.round(r.spread.top10 * 100) + '%, Gini ' + r.spread.gini.toFixed(2) + '.');
  } finally { ST.T = keepT; ST.C = keepC; }
}
module.exports = { ST, T, start };
