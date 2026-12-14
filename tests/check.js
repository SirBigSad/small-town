// Checks that a town stays consistent: founds one, runs its history, runs 15 more years day by day,
// saves and reloads it, and looks for anything that doesn't add up. Run: node tests/check.js
['data', 'sim1', 'sim2', 'sim3', 'sim4', 'view', 'view2'].forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST; let fails = 0;
const fail = (m) => { fails++; if (fails < 25) console.log('FAIL', m); };
function audit(T, tag) {
  const P = ST.P;
  T.live.forEach((id) => { const p = P(id); if (p.d || p.aw) fail(tag + ' live list has someone gone: ' + ST.full(p)); if (p.hh < 0 || !T.H[p.hh] || T.H[p.hh].gone) fail(tag + ' no household: ' + ST.full(p) + ' ' + p.hh); else if (T.H[p.hh].m.indexOf(p.id) < 0) fail(tag + ' not in own household list: ' + ST.full(p)); });
  T.P.forEach((p) => {
    if (!p.d && !p.aw && T.live.indexOf(p.id) < 0) fail(tag + ' missing from live list: ' + ST.full(p));
    if (p.sp >= 0) { const s = P(p.sp); if (s.sp !== p.id) fail(tag + ' one-sided marriage: ' + ST.full(p)); if (s.d) fail(tag + ' married to the dead: ' + ST.full(p)); }
    if (p.dt >= 0 && P(p.dt).dt !== p.id) fail(tag + ' one-sided dating: ' + ST.full(p));
    if (p.job) { const l = T.L[p.job.pl]; if (!l || !l.biz) fail(tag + ' job at a non-employer: ' + ST.full(p)); else if (p.job.role === 'owner' ? l.own !== p.id : l.biz.staff.indexOf(p.id) < 0) fail(tag + ' job not on the books: ' + ST.full(p) + ' ' + p.job.role + ' ' + ST.plName(l)); if (p.d || p.aw) fail(tag + ' gone but employed: ' + ST.full(p)); }
    if (ST.here(p) && ST.age(p, T.day) >= 19 && p.st === 'student') fail(tag + ' grown student: ' + ST.full(p));
    if (ST.here(p) && ST.age(p, T.day) < 16 && (p.job || p.sp >= 0)) fail(tag + ' child with a job or spouse: ' + ST.full(p));
  });
  T.H.forEach((h) => { if (h.gone) return; if (!h.m.length) fail(tag + ' empty household not dissolved ' + h.i); if (h.pl < 0 || T.L[h.pl].hh.indexOf(h.i) < 0) fail(tag + ' household without a home ' + h.i); h.m.forEach((id) => { if (P(id).hh !== h.i) fail(tag + ' household lists a non-member ' + ST.full(P(id))); }); if (!h.m.some((id) => ST.age(P(id), T.day) >= 16)) fail(tag + ' children alone in household ' + h.i + ' ' + h.m.map((id) => ST.full(P(id)) + ' ' + ST.age(P(id), T.day)).join(', ')); });
  T.L.forEach((l) => { l.hh.forEach((i) => { if (T.H[i].gone || T.H[i].pl !== l.i) fail(tag + ' place lists a household that left: ' + ST.plName(l)); }); if (l.biz) { l.biz.staff.forEach((id) => { const p = P(id); if (!p.job || p.job.pl !== l.i) fail(tag + ' staff list out of date at ' + ST.plName(l)); }); if (l.own >= 0 && l.biz.pub == null && (!ST.here(P(l.own)) || !P(l.own).job || P(l.own).job.pl !== l.i)) fail(tag + ' owner gone at ' + ST.plName(l)); } if (l.biz && !l.biz.pub && !l.biz.closed && l.own < 0 && l.k !== 'mill' && l.k !== 'dollar') fail(tag + ' open business with no owner: ' + ST.plName(l)); if ((l.k === 'apts' || l.k === 'trailer') && l.hh.length > l.cap) fail(tag + ' overfull ' + ST.plName(l)); if (l.k === 'home' && l.hh.length > 1) fail(tag + ' two households in one house'); });
  T.council.seats.forEach((id) => { if (!ST.here(P(id))) fail(tag + ' council member gone'); });
  T.G.forEach((g) => { if (g.gone) return; g.m.forEach((id) => { const p = P(id); if (!p.g || p.g.indexOf(g.i) < 0) fail(tag + ' group member without the group on record: ' + ST.groupName(g)); }); });
  T.P.forEach((p) => { (p.g || []).forEach((gi) => { if (!T.G[gi] || T.G[gi].m.indexOf(p.id) < 0) fail(tag + ' person lists a group that does not list them: ' + ST.full(p)); }); if (p.d && p.d < 1000) fail(tag + ' bad death day'); });
  T.cases.forEach((c) => { if (c.st === 'closed' && c.jury && c.jury.length !== c.votes.length) fail(tag + ' jury and votes differ'); if (!T.ei[c.ev]) fail(tag + ' case without its crime'); });
  T.D.forEach((d) => { if (!P(d.a) || !P(d.b)) fail(tag + ' loan between nobody'); });
  T.H.forEach((h) => { if (!h.gone && h.truck === undefined && T.day > h.since + 40 && T.day > T.start + 40) fail(tag + ' household never set up ' + h.i); });
  if (Math.abs(T.bud.cash) > 400001) fail(tag + ' budget out of range');
  T.E.forEach((e) => { const t = ST.text(e); if (!t || t === e.k || /undefined|NaN|null|\[object/.test(t)) fail(tag + ' bad text for ' + e.k + ': ' + t); (e.c || []).forEach((c) => { if (!T.ei[c]) fail(tag + ' cause was forgotten: ' + e.k + ' <- ' + c); else if (T.ei[c].d > e.d) fail(tag + ' cause after effect: ' + e.k + ' <- ' + T.ei[c].k); }); });
  if (T.live.length < 90 || T.live.length > 420) fail(tag + ' population out of range: ' + T.live.length);
}
[3, 7, 19].forEach((seed) => {
  const T = ST.newTown(seed, ST.realDay(2026, 11, 13)), start = T.start;
  ST.coarse = true; ST.runTo(start - 1); ST.coarse = false;
  audit(T, 'seed ' + seed + ' after history:');
  const str = ST.pack(), T2 = ST.unpack(str);
  if (ST.pack() !== str) fail('save, load, save changed the town');
  const now = { day: T2.day, hour: 12 };
  for (let i = 0; i < 365 * 15; i++) { ST.stepDay(); if (i % 200 === 0) { now.day = T2.day; const s = ST.snapshot(now); Object.keys(s.at).slice(0, 30).forEach((k, n) => { const ids = s.at[k]; if (ids.length > 1 && +k >= 0) { const t = ST.talk(ST.P(ids[0]), ST.P(ids[1]), now, n); t.lines.forEach((l) => { if (/undefined|NaN|null/.test(l.t)) fail('bad line: ' + l.t); }); } }); T2.live.slice(0, 40).forEach((id) => { const p = ST.P(id); const q = ST.quote(p) + ST.jobLine(p) + ST.nowLine(p, s.where[id] || { act: 'at home', pl: -1 }) + ST.moodOf(p).word; if (/undefined|NaN|null/.test(q)) fail('bad words for ' + ST.full(p) + ': ' + q); Object.keys(p.r).slice(0, 5).forEach((k) => ST.relLabel(p, ST.P(+k))); ST.knows(p).forEach((k) => { if (/undefined/.test(ST.rumorText(k.r, k.ver))) fail('bad rumor text'); }); }); ST.townMood(now); ST.records(); T2.live.slice(0, 25).forEach((id) => { const p = ST.P(id); const dz = ST.diary(p, T2.day, now).map((x) => x.t).join(' ') + ST.nameOf(p); if (/undefined|NaN|null/.test(dz)) fail('bad diary for ' + ST.full(p) + ': ' + dz); Object.keys(p.r).slice(0, 4).forEach((k) => { const st = ST.tieStory(p, ST.P(+k), now); if (/undefined|NaN/.test(JSON.stringify(st.lines))) fail('bad relationship story: ' + JSON.stringify(st.lines)); }); }); (T2.lore || []).forEach((l) => { if (!ST.loreLine(l)) fail('legend without words'); }); } }
  audit(T2, 'seed ' + seed + ' after 15 more years:');
  console.log('seed', seed, 'ok so far. people here', T2.live.length, 'events', T2.E.length, 'save KB', Math.round(ST.pack().length / 1024));
});
if (fails) { console.log(fails + ' problems'); process.exit(1); }
console.log('All checks passed.');
// The look-ahead used for phone alerts must match what really happens next: run a copy 10 days, then the real town.
(() => {
  const T = ST.newTown(5, ST.realDay(2026, 11, 13)), start = T.start;
  ST.coarse = true; ST.runTo(start - 1); ST.coarse = false; ST.stepDay();
  const str = ST.pack(), real = ST.T, realC = ST.C;
  ST.unpack(str); for (let i = 0; i < 10; i++) ST.stepDay();
  const ahead = ST.T.E.slice(-80).map((e) => e.k + ST.text(e)).join('|');
  ST.T = real; ST.C = realC; for (let i = 0; i < 10; i++) ST.stepDay();
  const actual = ST.T.E.slice(-80).map((e) => e.k + ST.text(e)).join('|');
  if (ahead !== actual) { console.log('FAIL the look-ahead for alerts does not match what happened'); process.exit(1); }
  const now = { day: ST.T.day, hour: 20 }, p = ST.P(ST.T.live[10]);
  Object.keys(p.r).slice(0, 8).forEach((k) => { const s = ST.tieStory(p, ST.P(+k), now); if (!s.lines.length || /undefined|NaN/.test(JSON.stringify(s.lines))) { console.log('FAIL relationship story'); process.exit(1); } });
  if (/undefined|NaN/.test(ST.digest(now).text)) { console.log('FAIL digest'); process.exit(1); }
  console.log('Look-ahead, relationship stories and digest: ok.');
})();
// One-person jobs have one person. (Every screen and guide chapter is drawn by tests/screens.js.)
{
  const T = ST.T; let twice = 0;
  T.L.forEach((l) => { if (!l.biz || !l.biz.pub || l.biz.closed) return; const top = ST.D.PUB[l.k].roles[0]; if (ST.D.PUB[l.k].roles.indexOf(top, 1) < 0 && l.biz.staff.filter((id) => T.P[id].job.role === top).length > 1) twice++; });
  if (twice) { console.log('FAIL two people in a one-person job:', twice); process.exitCode = 1; } else console.log('One-person jobs: ok.');
}
