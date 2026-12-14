// Founds a town and runs its 60 years of history, then prints what came of it. Run: node tests/run.js [seed]
['data', 'sim1', 'sim2', 'sim3'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, seed = +(process.argv[2] || 7);
const start = ST.dnum(2026, 11, 13);
const t0 = Date.now();
const T = ST.newTown(seed, start);
ST.coarse = true; ST.runTo(start - 1); ST.coarse = false;
const ms = Date.now() - t0;
const live = T.live.map(ST.P);
const kinds = {}; T.E.forEach((e) => { kinds[e.k] = (kinds[e.k] || 0) + 1; });
console.log('seed', seed, 'ms', ms, 'people ever', T.P.length, 'living here', live.length, 'households', T.H.filter((h) => !h.gone).length, 'events', T.E.length, 'rumors', T.R.length);
console.log('pop by decade', T.stats.filter((s) => s.y % 5 === 0).map((s) => s.y + ':' + s.pop + '/' + s.mill + '/' + s.biz + '/' + s.kids).join(' '));
console.log(Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a]).map((k) => k + ' ' + kinds[k]).join(', '));
console.log('save size KB', Math.round(ST.pack().length / 1024), 'flags', JSON.stringify(T.flags));
const ages = live.map((p) => ST.age(p, T.day)); console.log('kids', ages.filter((a) => a < 18).length, 'adults', ages.filter((a) => a >= 18 && a < 65).length, 'old', ages.filter((a) => a >= 65).length, 'jobless', live.filter((p) => p.st === 'jobless').length, 'married', live.filter((p) => p.sp >= 0).length);
const sz = (o) => Math.round(JSON.stringify(o).length / 1024);
console.log('sizes P', sz(T.P), 'E', sz(T.E), 'R', sz(T.R), 'rel avg', Math.round(live.reduce((a, p) => a + Object.keys(p.r).length, 0) / live.length), 'commute', live.filter((p) => p.st === 'commute').length, 'feuds live', live.reduce((a, p) => a + Object.keys(p.r).filter((k) => p.r[k][4]).length, 0) / 2);
module.exports = { ST, T, start };
