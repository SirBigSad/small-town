// Prints a readable slice of a town: recent news, a few people, a conversation, a cause chain. Run: node tests/story.js [seed]
const { ST, T, start } = require('./run.js'); require('../src/view.js'); require('../src/view2.js');
const now = { day: T.day, hour: 14 };
const P = ST.P;
console.log('\n== every event text renders ==');
let bad = 0; T.E.forEach((e) => { const t = ST.text(e); if (!t || t === e.k || /undefined|NaN|null/.test(t)) { bad++; if (bad < 15) console.log('BAD', e.k, t, JSON.stringify(e)); } }); console.log('bad', bad, 'of', T.E.length);
console.log('\n== last 2 years, m>=3 ==');
T.E.filter((e) => e.d > T.day - 730 && e.m >= 3).forEach((e) => console.log(ST.dateStr(e.d), '[' + e.m + ']', ST.text(e), ST.isSecret(e) ? '(secret)' : ''));
console.log('\n== biggest events ever ==');
T.E.filter((e) => e.m >= 5).forEach((e) => console.log(ST.dateStr(e.d), ST.text(e)));
console.log('\n== a cause chain ==');
const withChain = T.E.filter((e) => e.m >= 3 && ST.chain(e).length >= 3).slice(-3);
withChain.forEach((e) => { console.log(ST.dateStr(e.d), ST.text(e)); ST.chain(e).forEach((c) => console.log('   '.repeat(c.depth), '<-', ST.dateStr(c.e.d), ST.text(c.e))); });
console.log('\n== people ==');
T.live.map(P).filter((p) => ST.age(p, T.day) > 16).sort((a, b) => ST.hash(a.id, 1, 1) - ST.hash(b.id, 1, 1)).slice(0, 7).forEach((p) => {
  const w = ST.whereIs(p, now.day, now.hour);
  console.log('\n' + ST.full(p), ST.age(p, T.day), '|', ST.jobLine(p), '|', ST.originLine(p), '|', ST.moodOf(p).word, '|', ST.repWord(p), '| voice', ST.D.VOICES[p.v]);
  console.log('  traits:', ST.traitWords(p).join(', '), '| goal:', p.goal ? ST.D.GOALS[p.goal.k] : '-', '| fear:', ST.D.FEARS[p.fear], '| shaped:', (p.sh || []).join('; '));
  console.log('  now:', ST.nowLine(p, w), '@', ST.plName(T.L[w.pl]), '| says: "' + ST.quote(p) + '"');
  console.log('  believes:', ST.beliefs(p).join('; '), '| knows:', ST.knows(p).map((k) => ST.rumorText(k.r, k.ver) + (k.wrong ? ' (WRONG)' : '')).join('; '));
  console.log('  people:', Object.keys(p.r).map((k) => [p.r[k][0], P(+k)]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 6).map((x) => ST.relLabel(p, x[1]) + ' ' + x[1].fn + ' ' + x[0]).join(', '));
  console.log('  life:', ST.lifeOf(p, now).filter((e) => e.m >= 2).slice(0, 6).map((e) => ST.year(e.d) + ' ' + ST.text(e)).join(' | '));
});
console.log('\n== conversations ==');
const snap = ST.snapshot(now);
Object.keys(snap.at).filter((k) => snap.at[k].length >= 2 && +k >= 0).slice(0, 12).forEach((k, n) => { const ids = snap.at[k], a = P(ids[0]), b = P(ids[1]); const t = ST.talk(a, b, now, n); console.log('\n@' + ST.plName(T.L[k]), '(' + ids.length + ' here) —', t.topic); t.lines.forEach((l) => console.log('   ', l.w < 0 ? '*' : P(l.w).fn + ':', l.t)); });
console.log('\nmood', ST.townMood(now).word, ST.townMood(now).why ? ST.text(ST.townMood(now).why) : '', '| wx', JSON.stringify(ST.wxNow(now)));
console.log(ST.records().map((r) => r[0] + ': ' + r[1]).join(' | '));
