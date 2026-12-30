// Every dollar accounted for (PLAN-REAL S0.7-A, Y76): the ledger's yearly check, shared by tests/check.js, long.js,
// real.js, run.js --ledger and lawtest.js. Tests only: it sets ST.TEST.ledger (never set in the app), and ST.mv /
// ST.mvSet / ST.mvEnd / ST.mvNew (src/sim5.js) record every money move into it. Recording never rolls the dice and never
// changes a number in the town.
//   const led = require('./ledger.js').start(ST)   the ledger on for ST.T, from today
//   led.step()      after each ST.stepDay(): at the end of each year (Dec 31) checks it and starts the next; answers the
//                   year's result or null
//   led.close()     checks the year so far now (and starts again from here)
//   led.keep() / led.back(k)  before and after a reopen test that plays the same days twice (long.js)
//   led.off()
// A year's result: { year, gaps: [lines], town (town total minus what came in and went out), totals: { in, out, mv },
// gini, top10, first (the replay's first bad day, when a gap was found) }.
// A gap is a holder whose money at the year's end differs by more than 50 cents from its money at the start plus every
// move recorded for it ("$100 appeared from nowhere: the Webb household"). Then the year is played again from its start
// copy, day by day with the caller's line of every move kept, to the first day the gap appears, and that day's moves and
// events are printed. Run on its own: node tests/ledger.js (the self-test: a $100 added outside ST.mv is caught).
'use strict';

function fresh(ST, T) { return { T: T, since: T.day, s0: ST.mvHeld(T), in: {}, out: {}, mv: {}, net: {}, ends: {}, where: false, lines: [] }; }
// A holder's name in plain words.
function holder(ST, T, key) {
  if (key === 't') return 'the town budget';
  if (key[0] === 'p' || key[0] === 'c') { const p = T.P[+key.slice(1)]; return (p ? p.fn + ' ' + p.ln : 'person ' + key.slice(1)) + (key[0] === 'p' ? '’s pocket' : '’s coffee can'); } // (S20-A)
  if (key[0] === 'h') { const h = T.H[+key.slice(1)], p = h && h.m.length ? T.P[h.m[0]] : null; return p ? 'the ' + p.ln + ' household' : 'household ' + key.slice(1); }
  const l = T.L[+key.slice(1).split('.')[0]]; return l ? (ST.plName ? ST.plName(l) : l.n || l.k) : key;
}
const dollars = (ST, n, day) => (n < 0 ? '-' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
const dayWords = (ST, day) => { const d = ST.ymd(day); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.m] + ' ' + d.d + ', ' + d.y; };
// The share of all savings held by the richest tenth of households, and the Gini figure (debts counted as nothing).
function spread(T) {
  const v = T.H.filter((h) => !h.gone && h.m.length).map((h) => Math.max(0, h.sav)).sort((a, b) => a - b), n = v.length, tot = v.reduce((a, x) => a + x, 0);
  if (!n || !tot) return { gini: 0, top10: 0, median: 0 };
  let g = 0; v.forEach((x, i) => { g += (2 * (i + 1) - n - 1) * x; });
  const top = v.slice(n - Math.max(1, Math.round(n / 10))).reduce((a, x) => a + x, 0);
  const all = T.H.filter((h) => !h.gone && h.m.length).map((h) => h.sav).sort((a, b) => a - b);
  return { gini: g / (n * tot), top10: top / tot, median: all[all.length >> 1] };
}
// Play the year again from its start copy to the first day a holder's money and its record part; then put everything back.
function replay(ST, pack, until, quiet) {
  const keepT = ST.T, keepC = ST.C, keepL = ST.TEST.ledger;
  try {
    const T = ST.unpack(pack), L = fresh(ST, T); L.where = true; ST.TEST.ledger = L;
    while (T.day < until) {
      L.lines = L.lines.filter((x) => x[0] >= T.day);
      ST.stepDay();
      const g = ST.mvGaps(T, L);
      if (g.length) {
        const keys = {}; g.forEach((x) => { keys[x.key] = 1; });
        const who = {}; g.forEach((x) => { if (x.key[0] === 'h' && T.H[+x.key.slice(1)]) T.H[+x.key.slice(1)].m.forEach((id) => { who[id] = 1; }); else if (x.key[0] === 'p' || x.key[0] === 'c') who[+x.key.slice(1)] = 1; });
        const evs = T.E.filter((e) => e.d === T.day && (e.w.some((id) => who[id]) || g.some((x) => x.key[0] === 'b' && +x.key.slice(1).split('.')[0] === e.p)));
        return { day: T.day, when: dayWords(ST, T.day), gaps: g.map((x) => ({ key: x.key, name: holder(ST, T, x.key), gap: x.gap })),
          moves: L.lines.filter((x) => x[0] === T.day && keys[x[1]]).map((x) => (x[2] < 0 ? '-' : '+') + dollars(ST, Math.abs(x[2])) + ' ' + x[3] + ' ' + x[4].replace(/^at /, '').replace(/\(?\/[^ ]*\/(src\/[^:]+:\d+):\d+\)?/, '$1')),
          events: evs.map((e) => (ST.text ? ST.text(e) : e.k)) };
      }
    }
    return null;
  } finally { ST.T = keepT; ST.C = keepC; ST.TEST.ledger = keepL; }
}
// Plain lines for one result's gaps and its first bad day.
function lines(ST, r) {
  const out = [];
  r.gapList.slice(0, 6).forEach((x) => out.push(r.year + ': ' + dollars(ST, Math.abs(x.gap)) + (x.gap > 0 ? ' appeared from nowhere: ' : ' vanished: ') + x.name + ' (held ' + dollars(ST, x.start) + ' at the start, moves on record ' + dollars(ST, x.net) + ', holds ' + dollars(ST, x.now) + ')'));
  if (r.townGap != null && Math.abs(r.townGap) > r.tol) out.push(r.year + ': the town as a whole holds ' + dollars(ST, Math.abs(r.townGap)) + (r.townGap > 0 ? ' more' : ' less') + ' than it started with plus what came in less what went out');
  if (r.first) { out.push('  first seen ' + r.first.when + ': ' + r.first.gaps.map((x) => x.name + ' ' + (x.gap > 0 ? '+' : '') + dollars(ST, x.gap)).join(', ')); r.first.moves.slice(0, 8).forEach((m) => out.push('    moved that day: ' + m)); r.first.events.slice(0, 6).forEach((e) => out.push('    that day: ' + e)); if (!r.first.moves.length) out.push('    no move on record for it that day: money written outside ST.mv'); }
  return out;
}
// The year's totals per why, biggest first: "in: income $9.1M, trade $2.3M ...".
function totals(ST, L, n) {
  const one = (o) => Object.keys(o).filter((k) => Math.abs(o[k]) >= 1).sort((a, b) => Math.abs(o[b]) - Math.abs(o[a])).slice(0, n || 99).map((k) => k + ' ' + dollars(ST, o[k])).join(', ');
  return 'in: ' + (one(L.in) || 'nothing') + '; out: ' + (one(L.out) || 'nothing') + '; inside the town: ' + (one(L.mv) || 'nothing');
}

function start(ST, opts) {
  opts = opts || {};
  let T = ST.T, L, pack0 = null, year = 0;
  const begin = () => { L = fresh(ST, T); ST.TEST.ledger = L; year = ST.year(T.day + 1); pack0 = opts.replay === false ? null : ST.pack(); };
  begin();
  const led = {
    get L() { return L; },
    close() {
      const g = ST.mvGaps(T, L), now = ST.mvHeld(T), s0 = L.s0, sum = (o) => Object.keys(o).reduce((a, k) => a + o[k], 0);
      const sumIn = Object.keys(L.in).reduce((a, k) => a + L.in[k], 0), sumOut = Object.keys(L.out).reduce((a, k) => a + L.out[k], 0);
      const tol = 0.5 * Math.max(1, Object.keys(now).length + Object.keys(L.ends).length);
      const r = { year: year, gapList: g.map((x) => Object.assign({ name: holder(ST, T, x.key) }, x)), townGap: sum(now) - sum(s0) - (sumIn - sumOut), tol: tol,
        totals: { in: L.in, out: L.out, mv: L.mv }, sumIn: sumIn, sumOut: sumOut, held: sum(now), spread: spread(T), shops: T.L.reduce((a, l) => a + (l.biz && !l.biz.pub && !l.biz.closed && l.biz.cash != null && l.k !== 'mill' ? l.biz.cash : 0), 0), budget: T.bud.cash, people: T.live.length };
      if ((g.length || Math.abs(r.townGap) > tol) && pack0) r.first = replay(ST, pack0, T.day, opts.quiet);
      r.ok = !g.length && Math.abs(r.townGap) <= tol;
      r.lines = lines(ST, r); r.words = totals(ST, L, opts.top);
      // Advice only, never a failure: shops are not paid by the households in the sim (their trade comes from no household).
      r.loop = 'households spent ' + dollars(ST, L.out.spending || 0) + ' and shops took in ' + dollars(ST, L.in.trade || 0) + ' net of their costs';
      begin();
      return r;
    },
    step() { if (ST.year(T.day + 1) !== ST.year(T.day)) return led.close(); return null; },
    keep() { return { L: JSON.stringify(Object.assign({}, L, { T: null })), pack0: pack0, year: year }; },
    back(k) { T = ST.T; L = Object.assign(JSON.parse(k.L), { T: T }); ST.TEST.ledger = L; pack0 = k.pack0; year = k.year; },
    off() { if (ST.TEST.ledger === L) delete ST.TEST.ledger; }
  };
  return led;
}
module.exports = { start, fresh, spread, holder, totals, dollars };

// ---------- the self-test: node tests/ledger.js ----------
// Seed 7 with its past, two years with the ledger on: every year balances. Then on a copy a test hook adds $100 to a
// household outside ST.mv on a set day: the year's check names that household, and its replay names that very day.
if (require.main === module) {
  ['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2'].forEach((f) => require('../src/' + f + '.js'));
  const ST = global.ST, { found } = require('./found.js');
  let bad = 0; const fail = (m) => { bad++; console.log('FAIL ledger: ' + m); };
  found(7); const pack = ST.pack();
  let led = start(ST), r;
  for (let i = 0; i < 2 * 366; i++) { ST.stepDay(); const x = led.step(); if (x) { if (!x.ok) x.lines.forEach(fail); else console.log('  ' + x.year + ' balances: ' + x.words.slice(0, 160) + '…'); r = x; } }
  led.off();
  ST.unpack(pack); const T = ST.T, day = T.day + 40; let h = null; // (the first family still here that day)
  const fault = () => { if (ST.T.day !== day) return; if (!h) h = T.H.find((x) => !x.gone && x.m.length > 1); ST.T.H[h.i].sav += 100; };
  ST.HK.day.push(fault);
  try {
    led = start(ST); let got = null;
    // (closed that evening: by the end of the year the family may have moved away, and its account with it)
    for (let i = 0; i < 60 && !got; i++) { ST.stepDay(); if (ST.T.day === day) got = led.close(); else led.step(); }
    const name = holder(ST, T, 'h' + h.i);
    if (got.ok) fail('$100 added outside ST.mv was not caught');
    else if (!got.lines.some((m) => m.indexOf('$100 appeared from nowhere: ' + name) >= 0)) fail('the gap did not name ' + name + ': ' + got.lines.join(' | '));
    else if (!got.first || got.first.day !== day) fail('the replay did not find the day of the fault (' + (got.first ? got.first.when : 'none') + ')');
    else console.log('Ledger: every year balances to the dollar; $100 added outside ST.mv is caught: ' + got.lines.map((m) => m.trim()).join(' / '));
  } finally { ST.HK.day.splice(ST.HK.day.indexOf(fault), 1); led.off(); }
  if (bad) process.exit(1);
}
