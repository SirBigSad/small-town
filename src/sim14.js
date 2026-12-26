// Small Town: talk (S12). The simulation reads this. Any change here changes towns: raise ST.SIM.
// Every talk the town runs in play (ST.interact, a circle's meeting, a secret told in confidence) leaves a record of what
// was really talked about, so a talk opened on the screen is one that happened (D25); and friends come back to what they
// left open: what the doctor said, whether the job came through (D31). Records are play only: the town's past makes none,
// and none of this rolls the dice.
(function (ST) {
  'use strict';
  const X = ST.X, D = ST.D, P = ST.P, here = ST.here, HH = ST.HH;
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const okE = (T, i) => i != null && i > 0 && !!T.ei[i];

  // ---------- the talk records (D25) ----------
  // T.tk, the last 400 talks: [day, hour, place, who spoke first, the other (-1: the whole circle), topic, rumour or -1,
  // bits, ref, circle]. ref (0: none) is what the topic is about, by topic:
  //   news    a circle's: who learned it. Else 0
  //   ask     [code, event or -1, answer, whose question it was, more] (D31, below)
  //   worry   [what kind (ST.worryNow), event or -1, about whom or -1]
  //   event   the event
  //   place   what is talked about there any week (D.EVER)
  //   weather the day's letter (ST.wxOn)
  // bits: 1 learned (the other learned the rumour in this talk), 2 doubted it, 4 it turned into an argument, 8 followed up
  // on an open question, 16 private (a secret, a worry or a confidence), 32 would not believe it.
  const TKMAX = ST.TKMAX = 400;
  ST.TKB = { learned: 1, doubted: 2, annoyed: 4, followed: 8, priv: 16, refused: 32 };
  // What passed in the talk going on now, written by sim2.js's gossip(): the rumour or -1, who told whom, and how it was
  // taken (0 heard before, 1 believed, 2 doubted, 3 not believed); priv: told against a confidence, or to the wife or husband.
  const pass = ST.pass; // (made in sim2.js, before this file loads)
  const put = (day, h, pl, a, b, k, ri, bits, x, g) => {
    const T = ST.T, tk = T.tk, r = [day, h, pl, a, b, k, ri, bits]; if (!tk) return null;
    if (g != null) r.push(x || 0, g); else if (x) r.push(x);
    tk.push(r); while (tk.length > TKMAX) tk.shift();
    return r;
  };
  // The day's pool of news anyone could bring up: the last two weeks' big public events, worked out once a day. A kind
  // whose weight depends on who the player follows (sim4.js, sim12.js: nm) is left out, so following someone never
  // changes a talk; a secret, or a girl under 18 expecting, is nobody's small talk.
  const NOPOOL = { moment: 1, editorial: 1, expecting: 1, confided: 1 };
  // In a quiet fortnight the smaller things that anyone can see will do.
  const SMALLNEWS = { opened: 1, closed: 1, promoted: 1, retired: 1, boughthome: 1, arrived: 1, left: 1, returned: 1, fender: 1, rivalry: 1, wedding: 1, election: 1 };
  const pool = (T, day) => {
    const K = ST.K(T).day; if (K.tkp) return K.tkp;
    const out = [], sm = []; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < day - 14) break; if ((e.m >= 3 || SMALLNEWS[e.k]) && !e.fo && !NOPOOL[e.k] && !(D.TEENPREG && D.TEENPREG[e.k]) && !(e.x && e.x.s) && e.d < day) (e.m >= 3 ? out : sm).push(e); }
    return (K.tkp = out.length > 1 ? out : out.concat(sm));
  };

  // ---------- each place has its own talk (D32) ----------
  // How freely people talk at a place at that hour and weekday (D.PTALK): what the chance of passing a story on is
  // multiplied by (sim2.js ST.interact). Home, and nowhere in particular, 0.8.
  const ptalk = (l) => D.PTALK[l.k] || D.PTALK[''];
  const mood = (d, dow, h) => { if (d.at) for (let i = 0; i < d.at.length; i++) { const a = d.at[i]; if (a.d != null ? a.d === dow : a.h === h) return a; } return d; };
  ST.openAt = (pl, h, dow) => (ST.isPublic(pl) ? mood(ptalk(ST.T.L[pl]), dow, h).open : 0.8);
  // The people a place is part of the week for (their usuals and circles there), or tied by blood or marriage to one.
  const NOREG = {}, regsAll = (T) => { const m = ST.slots(T), out = {}; for (const k in m) { const pl = Math.floor(k / 10000), o = out[pl] || (out[pl] = {}), ids = m[k]; for (let i = 0; i < ids.length; i++) o[ids[i]] = 1; } return out; };
  const nearReg = (p, R) => { if (!p) return false; if (R[p.id] || (p.sp >= 0 && R[p.sp])) return true; for (let i = 0; i < p.pa.length; i++) if (R[p.pa[i]]) return true; for (let i = 0; i < p.kids.length; i++) if (R[p.kids[i]]) return true; return false; };
  // A thing anyone could bring up: seen or printed, with a subject of its own (D.TALKSUB), nobody's secret and nothing
  // written down only because the player follows someone. Never who a boy or girl under 18 is seeing or has split from.
  const LOVESUB = { split: 1, date: 1, wed: 1 };
  const talkable = (T, e) => { const s = D.TALKSUB[e.k]; if (!s || e.fo || NOPOOL[e.k] || (e.x && e.x.s)) return null; if (LOVESUB[s[0]]) for (let i = 0; i < e.w.length; i++) { const p = T.P[e.w[i]]; if (!p || e.d - p.b < 6574) return null; } return s; };
  const week = (T, day) => { const out = []; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < day - 14) break; if (e.d < day && talkable(T, e)) out.push(e); } return out; };
  // ST.placeTopics(pl, day): what people talk about at this place this week, up to 5, the most talked about first:
  // [{ ev, s }] the town's own news of the last two weeks, the freshest first, weighed by what the place likes to
  // talk about, how big it is, how fresh, and whether it touches somebody who is always there; then, in a quiet week, what
  // it talks about any week: { ev: -1, x: a D.EVER code }. Pure: hashes only, no cache, so a screen may ask too.
  ST.placeTopics = (pl, day, evs, regs) => {
    const T = ST.T, l = T.L[pl], out = []; if (!l || !ST.isPublic(pl) || (l.biz && l.biz.closed)) return out;
    const d = ptalk(l), R = (regs || regsAll(T))[pl] || NOREG, W = evs || week(T, day), had = {};
    for (let i = 0; i < W.length; i++) {
      const e = W[i], s = D.TALKSUB[e.k]; let v = 0, sb = s[0];
      for (let j = 0; j < s.length; j++) { let w = d.like[s[j]] || 0; if (d.at) for (let k = 0; k < d.at.length; k++) w = Math.max(w, d.at[k].like[s[j]] || 0); if (w > v) { v = w; sb = s[j]; } }
      if (!v) continue;
      let n = 1; for (let j = 0; j < e.w.length && j < 4; j++) if (nearReg(T.P[e.w[j]], R)) { n = 1.5; break; }
      v *= e.m * n * (1.1 - (day - e.d) * 0.06) * (0.75 + 0.5 * ST.hashK(T.seed, pl, e.d, e.w.length ? e.w[0] : -1, e.k));
      let at = out.length; while (at > 0 && out[at - 1].v < v) at--;
      if (at < 8) { out.splice(at, 0, { ev: e.i, s: sb, v: v, who: e.w.length ? e.w[0] : -1 }); if (out.length > 8) out.pop(); }
    }
    // One thing about one person (a death and the funeral after it are one story), five in all.
    const top = []; for (let i = 0; i < out.length && top.length < 5; i++) { const o = out[i]; if (o.who >= 0) { if (had[o.who]) continue; had[o.who] = 1; } top.push(o); }
    const c = ST.ymd(day), ev = d.ever, wk = Math.floor(day / 7);
    for (let i = 0; i < ev.length && top.length < 3; i++) { const x = ev[(i + wk) % ev.length], E = D.EVER[x]; if ((E.mo && E.mo.indexOf(c.m) < 0) || (E.school && T.flags.schoolClosed)) continue; top.push({ ev: -1, s: x, x: x, v: 0 }); }
    return top;
  };
  // The simulation's own copy, worked out once a day for a place (K.day is emptied every morning). Who is a regular where
  // is kept with the slot index (sl.rg), and dropped with it.
  const topicsAt = (T, pl, day) => {
    const K = ST.K(T).day, m = K.ptk || (K.ptk = {}); if (m[pl]) return m[pl];
    ST.slots(T); const sl = ST.K(T).slot, g = sl.rg || (sl.rg = regsAll(T)), w = K.ptw || (K.ptw = week(T, day));
    return (m[pl] = ST.placeTopics(pl, day, w, g));
  };
  // One of them, for the two who are talking: weighed by what is on people's minds at this hour (the bar at night, the
  // salon on a Thursday). Nobody brings up as news what happened to the one they are talking to, or at either's home.
  const placeTopic = (p, q, pl, hr, day, r) => {
    const T = ST.T, L = topicsAt(T, pl, day); if (!L.length) return null;
    const d = ptalk(T.L[pl]), md = mood(d, ST.ymd(day).dow, hr), wt = (o, i) => (o.ev < 0 ? 0.5 : (0.25 + (md.like[o.s] || 0)) * (1 - i * 0.12));
    let tot = 0; for (let i = 0; i < L.length; i++) tot += wt(L[i], i);
    r *= tot; let o = null; for (let i = 0; i < L.length; i++) { r -= wt(L[i], i); if (r < 0) { o = L[i]; break; } } if (!o) o = L[0];
    if (o.ev >= 0) { const e = T.ei[o.ev]; if (!e) return null; for (let i = 0; i < e.w.length; i++) { const w = T.P[e.w[i]]; if (w === p || w === q || (w && w.hh >= 0 && (w.hh === p.hh || w.hh === q.hh)) || (w && (w.sp === p.id || w.sp === q.id || p.pa.indexOf(w.id) >= 0 || q.pa.indexOf(w.id) >= 0 || w.pa.indexOf(p.id) >= 0 || w.pa.indexOf(q.id) >= 0))) return null; } }
    return o;
  };

  const tw = { k: '', x: 0, bits: 0 };
  const topic = (k, x, bits) => { tw.k = k; tw.x = x || 0; tw.bits = bits || 0; return tw; };
  // What two people talk about when no news passed between them: an open question between them, a worry told to someone
  // trusted, what the place is talking about this week (D32), something that happened in the last two weeks, the weather,
  // small talk. Pure: hashes only. The answer object is reused by the next call.
  ST.topic = (p, q, pl, day, grp, hr) => {
    const T = ST.T, ap = (day - p.b) / 365.25, aq = (day - q.b) / 365.25, S = T.seed, h = (k) => ST.hashK(S, p.id, q.id, day, k);
    if (ap < 13 || aq < 13) return topic('small');
    if (!grp) {
      const o = openQ(p, q, day); if (o) return topic('ask', [o.e[1], okE(T, o.e[2]) ? o.e[2] : -1, o.a, o.s.id].concat(o.m != null ? [o.m] : []), 8 | (PRIVQ[o.e[1]] ? 16 : 0));
      // (Never a secret: telling one is sim9.js's confiding, with a record of its own; and a teenager's crush stays theirs.)
      const r = p.r[q.id];
      if (r && r[1] > 60 && ap >= 18 && aq >= 16 && h('worry') < 0.3) { const w = ST.worryNow(p, T); if (w && w.k !== 'secret' && w.k !== 'crush' && w.o !== q.id) return topic('worry', [w.k, okE(T, w.ev) ? w.ev : -1, w.o], 16); }
    }
    if (pl >= 0 && ST.isPublic(pl) && h('place') < 0.45) { const o = placeTopic(p, q, pl, hr, day, h('which here')); if (o) return o.ev >= 0 ? topic('event', o.ev) : topic('place', o.x); }
    const L = pool(T, day);
    if (L.length && h('event') < 0.5) { const e = L[Math.floor(h('which') * L.length)]; return topic('event', e.i); }
    const w = ST.wxOn(day);
    if (w && h('sky') < (ST.WXBAD[w] ? 0.5 : w !== '0' ? 0.3 : 0.15) + (L.length ? 0 : 0.2)) return topic('weather', w);
    return topic('small');
  };
  // The end of a talk between two people (sim2.js ST.interact), after everything it did: one record. fought: it ended in
  // an argument.
  X.talkRec = (p, q, fought) => {
    const T = ST.T, day = ST.C.day; if (!T.tk) return;
    const at = ST.talkPlace(p, q), pl = at[0], h = at[1], ft = fought ? 4 : 0;
    if (pass.r >= 0) { put(day, h, pl, pass.p, pass.q, 'news', pass.r, ft | (pass.how ? 1 : 0) | (pass.how === 2 ? 2 : pass.how === 3 ? 34 : 0) | (pass.priv ? 16 : 0)); return; }
    const t = ST.topic(p, q, pl, day, 0, h), k = t.k, x = t.x, bits = t.bits;
    put(day, h, pl, p.id, q.id, k, -1, bits | ft, x);
    if (k === 'ask') askDone(P(x[3]), P(x[3]) === p ? q : p, x[2]);
  };
  // A secret told in confidence (sim9.js, R20): where and when they were together that day.
  X.talkTold = (p, q, r, how) => { const at = ST.talkPlace(p, q); put(ST.C.day, at[1], at[0], p.id, q.id, 'secret', r.i, 1 | 16 | (how === 1 ? 2 : how === 2 ? 34 : 0)); return at; };
  // A circle's meeting (sim4.js meetings()): one record for the whole table. The one who spoke most is a hash, or the one
  // who brought the news. What is said at a circle that keeps to itself (D.GROUPS priv) stays there.
  X.talkMeet = (g, ms) => {
    const T = ST.T, day = ST.C.day, d = D.GROUPS[g.k]; if (!T.tk || d.priv || ms.length < 2) return;
    const pl = X.gplace(g);
    if (pass.r >= 0) { put(day, d.hr, pl, pass.p, -1, 'news', pass.r, (pass.how ? 1 : 0) | (pass.how === 2 ? 2 : pass.how === 3 ? 34 : 0), pass.q, g.i); return; }
    const i = Math.floor(ST.hashK(T.seed, g.i, day, 'most') * ms.length), p = ms[i], q = ms[(i + 1) % ms.length], t = ST.topic(p, q, pl, day, 1, d.hr <= 10 ? 8 : d.hr < 17 ? 12 : 19);
    put(day, d.hr, pl, p.id, -1, t.k, -1, t.bits, t.x, g.i);
  };

  // ---------- picking up where they left off (D31) ----------
  // p.oq: up to 3 open questions about p that a friend will ask next time they talk: [the friend, code, event or -1, day,
  // 1 once asked and still waiting]. Set in play only, let go after 120 days. The events are all of weight 2 or more,
  // which the town never forgets, so nothing needs to be held for them.
  //   ill   what the doctor said ('diagnosed')          court  the trial ('charged')
  //   job   a job they were in line for (hiring)        bank   a loan asked for (sim7.js)
  //   baby  she looked pale: a baby not yet told of     vote   the union vote at the mill
  const PRIVQ = { ill: 1, baby: 1 }, OQDAYS = 120, OQTRUST = 30;
  const an = { s: null, e: null, a: '', m: null };
  // What has happened since: '' while there is nothing to tell yet. an.m: one more thing the answer needs.
  const answer = (T, s, e) => {
    an.m = null; const v = okE(T, e[2]) ? T.ei[e[2]] : null;
    switch (e[1]) {
      case 'ill': return !s.ill ? 'well' : s.ill.ev !== e[2] ? 'new' : s.ill.lw ? 'bad' : '';
      case 'job': return s.job ? 'yes' : s.st === 'commute' ? 'away' : s.st === 'retired' ? 'done' : 'no';
      case 'bank': return v && v.k === 'loandenied' ? 'no' : 'yes';
      case 'court': { const c = v && v.x ? T.cases[v.x.cs] : null; if (!c || c.st === 'closed') return c && c.verdict ? 'guilty' : c && c.vev ? 'clear' : 'dropped'; const t = T.todo.find((x) => x.k === 'trial' && x.cs === c.i); if (t) an.m = t.d; return ''; }
      case 'baby': { const pr = s.preg; if (pr) return pr.told || pr.ex ? 'yes' : ''; for (let i = 0; i < s.kids.length; i++) if (P(s.kids[i]).b >= e[3]) return 'born'; return 'lost'; }
      case 'vote': { const l = T.L[T.millId], b = l && l.biz; return b && b.vd >= e[3] ? (okE(T, b.uv) && T.ei[b.uv].x.won ? 'won' : 'down') : T.todo.some((t) => t.k === 'unionvote') ? '' : 'off'; }
    }
    return 'well';
  };
  // The open question the two of them have: one with an answer by now, else one nobody has asked yet (it is asked, and
  // stays open). p's own first.
  function openQ(p, q, day) {
    if (!p.oq && !q.oq) return null; const T = ST.T; let ws = null, we = null, wm = null;
    for (let w = 0; w < 2; w++) {
      const s = w ? q : p, o = w ? p : q; if (!s.oq) continue;
      for (let i = 0; i < s.oq.length; i++) {
        const e = s.oq[i]; if (e[0] !== o.id || day <= e[3] || day - e[3] > OQDAYS) continue;
        const a = answer(T, s, e); if (a) { an.s = s; an.e = e; an.a = a; return an; }
        if (!e[4] && !ws) { ws = s; we = e; wm = an.m; }
      }
    }
    if (!ws) return null; an.s = ws; an.e = we; an.a = 'wait'; an.m = wm; return an;
  }
  // Asked after: it does something for the two of them, and an answered question is closed.
  const askDone = (s, o, a) => {
    if (!s.oq) return; const e = an.e, i = s.oq.indexOf(e); if (i < 0) return;
    if (a === 'wait') { e[4] = 1; return; }
    s.oq.splice(i, 1); if (!s.oq.length) s.oq = null;
    ST.bump1(s, o, 2, 1);
  };
  // Something about p is waiting for an answer: up to n friends outside the house, the closest first, will ask. Trust over
  // 30 both ways; never a child, and never about anyone under 18. No dice.
  X.askAfter = (p, code, ev, n) => {
    const T = ST.T; if (ST.coarse || !T.tk || !p || !here(p) || p.jail || age(p) < 18) return;
    const w = okE(T, ev) ? T.ei[ev].w : null;
    for (let k = 0; k < n; k++) {
      if (p.oq && p.oq.length >= 3) return;
      const ks = ST.rkeys(p); let best = null, bv = 0;
      for (let i = 0; i < ks.length; i++) {
        const r = p.r[ks[i]]; if (r[1] <= OQTRUST || r[0] < 10) continue; const v = r[0] + r[1]; if (v <= bv) continue;
        const o = P(+ks[i]), b = o.r[p.id]; if (!here(o) || o.hh === p.hh || !b || b[1] <= OQTRUST || age(o) < 18 || (w && w.indexOf(o.id) >= 0) || (p.oq && p.oq.some((e) => e[0] === o.id && e[1] === code))) continue;
        best = o; bv = v;
      }
      if (!best) return;
      (p.oq || (p.oq = [])).push([best.id, code, okE(T, ev) ? ev : -1, ST.C.day]);
    }
  };
  ST.hook('ev', (e) => {
    if (ST.coarse) return;
    if (e.k === 'diagnosed') X.askAfter(P(e.w[0]), 'ill', e.i, 2);
    else if (e.k === 'charged') X.askAfter(P(e.w[0]), 'court', e.i, 2);
    else if (e.k === 'loandenied') X.askAfter(P(e.w[0]), 'bank', e.i, 1);
  });
  // A question nobody got round to is let go after 120 days, or when the friend is gone.
  ST.hook('week', (p) => { if (!p.oq) return; const day = ST.C.day, k = p.oq.filter((e) => day - e[3] <= OQDAYS && here(P(e[0]))); if (k.length !== p.oq.length) p.oq = k.length ? k : null; });
  ST.hook('die', (p) => { p.oq = null; });

  // ---------- old saves (T.v 18) ----------
  // Records begin with the first day played on this version.
  const init18 = X.init; X.init = (T) => { init18(T); T.tk = []; };
  X.VSTEP[18] = (T) => { if (!T.tk) T.tk = []; };
  X.VMAX = 18;

  (ST.simLoaded = ST.simLoaded || {}).sim14 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
