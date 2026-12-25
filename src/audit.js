// Small Town: the town's self-check. Looks for anything in a town that doesn't add up: people missing from the
// lists, one-sided marriages, jobs not on the books, households without a home, events whose causes were forgotten.
// The computer tests (tests/check.js) and the Town health check on the phone run the very same check.
// It only reads the town. Answers a list of problems, empty when all is well.
// Where the laws of the town are loaded (src/laws.js: the phone and the tests), each broken law is added after these
// lines, judged by the town's own version (opts.sim to judge by another, opts.laws === false to leave them out), so the
// old checks and the laws never disagree.
(function (ST) {
  'use strict';
  ST.audit = (T, opts) => {
    const out = [], bad = (m) => { if (out.length < 60) out.push(m); };
    const P = ST.P;
    T.live.forEach((id) => { const p = P(id); if (p.d || p.aw) bad('live list has someone gone: ' + ST.full(p)); if (p.hh < 0 || !T.H[p.hh] || T.H[p.hh].gone) bad('no household: ' + ST.full(p) + ' ' + p.hh); else if (T.H[p.hh].m.indexOf(p.id) < 0) bad('not in own household list: ' + ST.full(p)); });
    T.P.forEach((p) => {
      if (!p.d && !p.aw && T.live.indexOf(p.id) < 0) bad('missing from live list: ' + ST.full(p));
      if (p.sp >= 0) { const s = P(p.sp); if (s.sp !== p.id) bad('one-sided marriage: ' + ST.full(p)); if (s.d) bad('married to the dead: ' + ST.full(p)); }
      if (p.dt >= 0 && P(p.dt).dt !== p.id) bad('one-sided dating: ' + ST.full(p));
      if (p.job) { const l = T.L[p.job.pl]; if (!l || !l.biz) bad('job at a non-employer: ' + ST.full(p)); else if (p.job.role === 'owner' ? l.own !== p.id : l.biz.staff.indexOf(p.id) < 0) bad('job not on the books: ' + ST.full(p) + ' ' + p.job.role + ' ' + ST.plName(l)); if (p.d || p.aw) bad('gone but employed: ' + ST.full(p)); }
      if (ST.here(p) && ST.age(p, T.day) >= 19 && p.st === 'student') bad('grown student: ' + ST.full(p));
      if (ST.here(p) && ST.age(p, T.day) < 16 && (p.job || p.sp >= 0)) bad('child with a job or spouse: ' + ST.full(p));
    });
    T.H.forEach((h) => { if (h.gone) return; if (!h.m.length) bad('empty household not dissolved ' + h.i); if (h.pl < 0 || T.L[h.pl].hh.indexOf(h.i) < 0) bad('household without a home ' + h.i); h.m.forEach((id) => { if (P(id).hh !== h.i) bad('household lists a non-member ' + ST.full(P(id))); }); if (!h.m.some((id) => ST.age(P(id), T.day) >= 16)) bad('children alone in household ' + h.i + ' ' + h.m.map((id) => ST.full(P(id)) + ' ' + ST.age(P(id), T.day)).join(', ')); });
    T.L.forEach((l) => { l.hh.forEach((i) => { if (T.H[i].gone || T.H[i].pl !== l.i) bad('place lists a household that left: ' + ST.plName(l)); }); if (l.biz) { l.biz.staff.forEach((id) => { const p = P(id); if (!p.job || p.job.pl !== l.i) bad('staff list out of date at ' + ST.plName(l)); }); if (l.own >= 0 && l.biz.pub == null && (!ST.here(P(l.own)) || !P(l.own).job || P(l.own).job.pl !== l.i)) bad('owner gone at ' + ST.plName(l)); } if (l.biz && !l.biz.pub && !l.biz.closed && l.own < 0 && l.k !== 'mill' && l.k !== 'dollar' && !l.corp && !l.chain) bad('open business with no owner: ' + ST.plName(l)); if ((l.k === 'apts' || l.k === 'trailer') && l.hh.length > l.cap) bad('overfull ' + ST.plName(l)); if (l.k === 'home' && l.hh.length > 1) bad('two households in one house'); });
    T.council.seats.forEach((id) => { if (!ST.here(P(id))) bad('council member gone'); });
    T.G.forEach((g) => { if (g.gone) return; g.m.forEach((id) => { const p = P(id); if (!p.g || p.g.indexOf(g.i) < 0) bad('group member without the group on record: ' + ST.groupName(g)); }); });
    T.P.forEach((p) => { (p.g || []).forEach((gi) => { if (!T.G[gi] || T.G[gi].m.indexOf(p.id) < 0) bad('person lists a group that does not list them: ' + ST.full(p)); }); if (p.d && p.d < 1000) bad('bad death day'); });
    T.cases.forEach((c) => { if (c.st === 'closed' && c.jury && c.jury.length !== c.votes.length) bad('jury and votes differ'); if (!T.ei[c.ev]) bad('case without its crime'); });
    T.D.forEach((d) => { if (!P(d.a) || !P(d.b)) bad('loan between nobody'); });
    T.H.forEach((h) => { if (!h.gone && h.truck === undefined && T.day > h.since + 40 && T.day > T.start + 40) bad('household never set up ' + h.i); });
    if (Math.abs(T.bud.cash) > 400001) bad('budget out of range');
    T.E.forEach((e) => { const t = ST.text(e); if (!t || t === e.k || /undefined|NaN|null|\[object/.test(t)) bad('bad text for ' + e.k + ': ' + t); (e.c || []).forEach((c) => { if (!T.ei[c]) bad('cause was forgotten: ' + e.k + ' <- ' + c); else if (T.ei[c].d > e.d) bad('cause after effect: ' + e.k + ' <- ' + T.ei[c].k); }); });
    // The same band as the law n-range and the 200-year run (ST.LAWS.bounds, laws.js): 90-420 for the first 50 years after
    // arrival, then 120-900, so the self-check and the laws never disagree (S0.6-B; the 200-year run found them apart).
    const pb = ST.LAWS && ST.LAWS.bounds ? ST.LAWS.bounds(T) : T.day - T.start < 50 * 365.25 ? [90, 420] : [120, 900];
    if (T.live.length < pb[0] || T.live.length > pb[1]) bad('population out of range: ' + T.live.length);
    if (ST.lawCheck && !(opts && opts.laws === false)) ST.lawLines(ST.lawCheck(T, opts)).forEach((m) => out.push(m));
    return out;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
