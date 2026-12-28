// Small Town: talk (S12). The simulation reads this. Any change here changes towns: raise ST.SIM.
// Every talk the town runs in play (ST.interact, a circle's meeting, a secret told in confidence) leaves a record of what
// was really talked about, so a talk opened on the screen is one that happened (D25); and friends come back to what they
// left open: what the doctor said, whether the job came through (D31). Records are play only: the town's past makes none,
// and what people talk about never rolls the dice. A private talk may be half heard, and a wrong story born (D33), and
// talk about what is before the council changes minds (D36); those two do roll.
(function (ST) {
  'use strict';
  const X = ST.X, D = ST.D, TR = D.TR, P = ST.P, here = ST.here, HH = ST.HH, ch = ST.ch;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ev = (k, w, o) => ST.ev(k, w, o);
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const okE = (T, i) => i != null && i > 0 && !!T.ei[i];

  // ---------- the talk records (D25) ----------
  // T.tk, the last 400 talks: [day, hour, place, who spoke first, the other (-1: the whole circle), topic, rumour or -1,
  // bits, ref, circle]. ref (0: none) is what the topic is about, by topic:
  //   news    a circle's: who learned it. Else 0
  //   ask     [code, event or -1, answer, whose question it was, more] (D31, below)
  //   worry   [what kind (ST.worryNow), event or -1, about whom or -1]
  //   event   the event
  //   issue   [the council question, what each of the two thought, who came away thinking otherwise or -1, what now;
  //           at a circle's table, who the other one was] (D36)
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
  const NOPOOL = { dream: 1, moment: 1, editorial: 1, expecting: 1, confided: 1 };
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
  const talkable = (T, e) => { const s = D.TALKSUB[e.k]; if (e.k === 'birth') { const m = T.P[e.w[1]]; if (!m || e.d - m.b < 6574) return null; } if (!s || e.fo || NOPOOL[e.k] || (e.x && e.x.s)) return null; if (LOVESUB[s[0]]) for (let i = 0; i < e.w.length; i++) { const p = T.P[e.w[i]]; if (!p || e.d - p.b < 6574) return null; } return s; };
  const week = (T, day) => { const out = []; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < day - 14) break; if (e.d < day && talkable(T, e)) out.push(e); } return out; };
  // The question the council votes on at its next meeting (the first Monday), or, in the month before an election, what the
  // first one running for mayor promises: { k, ev, race, d: the day, -1 for an election }, null when there is no vote within 30 days. Pure (D36).
  const VOTETALK = { salon: 1, diner: 1, bar: 1 };
  const voteSoon = ST.voteSoon = (T, day) => {
    const c = T.council, C = ST.ymd(day); let md = -1;
    if (c.issues.length) { for (let i = 0, d = C.d, w = C.dow; i <= 30; i++) { if (w === 1 && d <= 7) { md = day + i; break; } w = (w + 1) % 7; d++; if (d > 28) { const n = ST.ymd(day + i + 1); d = n.d; } } }
    if (md >= 0) { const is = c.issues.find((x) => x.next <= md); if (is) return { k: is.k, ev: okE(T, is.ev) ? is.ev : okE(T, is.last) ? is.last : -1, race: 0, d: md }; }
    if (c.race && c.race.prom && (C.m === 9 || (C.m === 10 && C.d <= 8))) for (let i = 0; i < c.race.m.length; i++) { const pr = c.race.prom[c.race.m[i]]; if (pr && here(P(c.race.m[i]))) return { k: pr[0], ev: -1, race: 1, d: -1 }; }
    return null;
  };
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
      // A big day is talked over everywhere; a smaller one where it is their kind of thing, or about one of their own.
      const h = ST.hashK(T.seed, pl, e.d, e.w.length ? e.w[0] : -1, e.k); if (e.m < 5 && v * n * (0.5 + h) < (e.m > 2 ? 0.6 : e.m > 1 ? 0.8 : 1)) continue;
      v *= v * e.m * n * (1.1 - (day - e.d) * 0.06) * (0.5 + h);
      let at = out.length; while (at > 0 && out[at - 1].v < v) at--;
      if (at < 8) { out.splice(at, 0, { ev: e.i, s: sb, v: v, who: e.w.length ? e.w[0] : -1 }); if (out.length > 8) out.pop(); }
    }
    // A place nothing of the week was for: the one big thing people talk about anyhow.
    if (!out.length) { let bv = 0; for (let i = 0; i < W.length; i++) { const e = W[i], v = e.m < 3 ? 0 : e.m * (1.1 - (day - e.d) * 0.06) * (0.6 + 0.8 * ST.hashK(T.seed, pl, e.d, e.k, 'anyhow')); if (v > bv) { bv = v; out[0] = { ev: e.i, s: D.TALKSUB[e.k][0], v: v, who: e.w.length ? e.w[0] : -1 }; } } }
    // One thing about one person (a death and the funeral after it are one story), four in all, and one they talk about any week.
    // In the month before a vote, the question comes first at the salon, the diner and the bar (D36).
    const top = [], vc = VOTETALK[l.k] ? voteSoon(T, day) : null; if (vc) top.push({ ev: vc.ev, s: 'issue', k: vc.k, race: vc.race, d: vc.d, v: 0, who: -1 });
    for (let i = 0; i < out.length && top.length < 4; i++) { const o = out[i]; if (vc && o.ev === vc.ev) continue; if (o.who >= 0) { if (had[o.who]) continue; had[o.who] = 1; } top.push(o); }
    const c = ST.ymd(day), ev = d.ever, wk = Math.floor(day / 7);
    let any = 0; for (let i = 0; i < ev.length && (top.length < 3 || !any); i++) { const x = ev[(i + wk) % ev.length], E = D.EVER[x]; if ((E.mo && E.mo.indexOf(c.m) < 0) || (E.school && T.flags.schoolClosed)) continue; top.push({ ev: -1, s: x, x: x, v: 0 }); any = 1; }
    return top;
  };
  // The simulation's own copy, worked out once a day for a place (K.day is emptied every morning). Who is a regular where
  // is kept with the slot index (sl.rg), and dropped with it.
  const topicsAt = (T, pl, day) => {
    const K = ST.K(T).day, m = K.ptk || (K.ptk = {}); if (m[pl]) return m[pl];
    ST.slots(T); const sl = ST.K(T).slot, g = sl.rg || (sl.rg = regsAll(T)), w = K.ptw || (K.ptw = week(T, day));
    return (m[pl] = ST.placeTopics(pl, day, w, g));
  };
  // Is somebody at a circle's table (its members, by number) in this event, or married to somebody who is?
  const atTable = (e, tbl) => { for (let i = 0; i < e.w.length; i++) { const w = ST.T.P[e.w[i]]; if (tbl.indexOf(e.w[i]) >= 0 || (w && w.sp >= 0 && tbl.indexOf(w.sp) >= 0)) return true; } return false; };
  // One of them, for the two who are talking: weighed by what is on people's minds at this hour (the bar at night, the
  // salon on a Thursday). Nobody brings up as news what happened to the one they are talking to, or at either's home.
  const placeTopic = (p, q, pl, hr, day, r, tbl) => {
    const T = ST.T, L = topicsAt(T, pl, day); if (!L.length) return null;
    if (L[0].s === 'issue' && (day - p.b) / 365.25 >= 18 && (day - q.b) / 365.25 >= 18) return L[0];
    const d = ptalk(T.L[pl]), md = mood(d, ST.ymd(day).dow, hr), wt = (o, i) => (o.ev < 0 ? 0.5 : (0.25 + (md.like[o.s] || 0)) * (1 - i * 0.12));
    let tot = 0; for (let i = 0; i < L.length; i++) if (L[i].s !== 'issue') tot += wt(L[i], i);
    r *= tot; let o = null; for (let i = 0; i < L.length; i++) { if (L[i].s === 'issue') continue; r -= wt(L[i], i); if (r < 0) { o = L[i]; break; } } if (!o) o = L[L.length - 1]; if (o.s === 'issue') return null;
    if (o.ev >= 0) { const e = T.ei[o.ev]; if (!e || (tbl && atTable(e, tbl))) return null; for (let i = 0; i < e.w.length; i++) { const w = T.P[e.w[i]]; if (w === p || w === q || (w && w.hh >= 0 && (w.hh === p.hh || w.hh === q.hh)) || (w && (w.sp === p.id || w.sp === q.id || p.pa.indexOf(w.id) >= 0 || q.pa.indexOf(w.id) >= 0 || w.pa.indexOf(p.id) >= 0 || w.pa.indexOf(q.id) >= 0))) return null; } }
    return o;
  };

  // The same worry is told once in WTDAYS, not to one friend after another (p.wt: what it was, and the day).
  const WTDAYS = 40;
  const tw = { k: '', x: 0, bits: 0 };
  const topic = (k, x, bits) => { tw.k = k; tw.x = x || 0; tw.bits = bits || 0; return tw; };
  // A thing gets talked out (PREP before S14): one big day used to be half of every talk in town for two weeks. The day
  // after, eight in ten who would bring it up do; a week on, four in ten. A killing or a flood is talked about longer.
  const fresh = (id, r) => { const e = ST.T.ei[id]; return !!e && r < (e.m >= 5 ? 1.2 : 0.95) / (1 + (ST.C.day - e.d) * 0.17); };
  // What two people talk about when no news passed between them: an open question between them, a worry told to someone
  // trusted, what the place is talking about this week (D32), something that happened in the last two weeks, the weather,
  // small talk. grp: 0, or a circle's members, who are never news at their own table. Pure: hashes only. The answer object is reused by the next call.
  ST.topic = (p, q, pl, day, grp, hr) => {
    const T = ST.T, ap = (day - p.b) / 365.25, aq = (day - q.b) / 365.25, S = T.seed, h = (k) => ST.hashK(S, p.id, q.id, day, k);
    if (ap < 13 || aq < 13) return topic('small');
    if (!grp) {
      const o = openQ(p, q, day); if (o) return topic('ask', [o.e[1], okE(T, o.e[2]) ? o.e[2] : -1, o.a, o.s.id].concat(o.m != null ? [o.m] : []), 8 | (PRIVQ[o.e[1]] ? 16 : 0));
      // (Never a secret: telling one is sim9.js's confiding, with a record of its own; and a teenager's crush stays theirs.)
      const r = p.r[q.id];
      if (r && r[1] > 60 && ap >= 18 && aq >= 16 && h('worry') < 0.3) { const w = ST.worryNow(p, T); if (w && w.k !== 'secret' && w.k !== 'crush' && w.o !== q.id && !(p.wt && p.wt[0] === w.k && day - p.wt[1] < WTDAYS)) return topic('worry', [w.k, okE(T, w.ev) ? w.ev : -1, w.o], 16); }
    }
    if (pl >= 0 && ST.isPublic(pl) && h('place') < 0.45) { const o = placeTopic(p, q, pl, hr, day, h('which here'), grp); if (o) return o.s === 'issue' ? topic('issue', o.k) : o.ev < 0 ? topic('place', o.x) : fresh(o.ev, h('worn')) ? topic('event', o.ev) : topic('small'); }
    const L = pool(T, day);
    if (L.length && h('event') < 0.5) { const e = L[Math.floor(h('which') * L.length)]; if ((!grp || !atTable(e, grp)) && fresh(e.i, h('worn too'))) return topic('event', e.i); }
    const w = ST.wxOn(day);
    if (w && h('sky') < (ST.WXBAD[w] ? 0.5 : w !== '0' ? 0.3 : 0.15) + (L.length ? 0 : 0.2)) return topic('weather', w);
    return topic('small');
  };
  // The end of a talk between two people (sim2.js ST.interact), after everything it did: one record. fought: it ended in
  // an argument.
  X.talkRec = (p, q, fought) => {
    const T = ST.T, day = ST.C.day; if (!T.tk) return;
    const at = ST.talkPlace(p, q), pl = at[0], h = at[1], ft = fought ? 4 : 0;
    if (pass.r >= 0) { put(day, h, pl, pass.p, pass.q, 'news', pass.r, ft | (pass.how ? 1 : 0) | (pass.how === 2 ? 2 : pass.how === 3 ? 34 : 0) | (pass.priv ? 16 : 0)); if (pass.priv) overhear(); return; }
    const t = ST.topic(p, q, pl, day, 0, h), k = t.k, bits = t.bits, x = k === 'issue' ? weighIn(p, q, t.x, pl, h) : t.x;
    put(day, h, pl, p.id, q.id, k, -1, bits | ft, x);
    if (k === 'worry') p.wt = [x[0], day];
    if (k === 'ask') askDone(P(x[3]), P(x[3]) === p ? q : p, x[2]);
    if (bits & 16) overhear();
  };
  // A secret told in confidence (sim9.js, R20): where and when they were together that day.
  X.talkTold = (p, q, r, how) => { const at = ST.talkPlace(p, q); put(ST.C.day, at[1], at[0], p.id, q.id, 'secret', r.i, 1 | 16 | (how === 1 ? 2 : how === 2 ? 34 : 0)); return at; };
  // (Whoever told it calls this once the telling itself is on record, sim9.js: a nosy one near them may have caught half.)
  X.talkNear = () => overhear();
  // A circle's meeting (sim4.js meetings()): one record for the whole table. The one who spoke most is a hash, or the one
  // who brought the news. What is said at a circle that keeps to itself (D.GROUPS priv) stays there.
  X.talkMeet = (g, ms) => {
    const T = ST.T, day = ST.C.day, d = D.GROUPS[g.k]; if (!T.tk || d.priv || ms.length < 2) return;
    const pl = X.gplace(g);
    if (pass.r >= 0) { put(day, d.hr, pl, pass.p, -1, 'news', pass.r, (pass.how ? 1 : 0) | (pass.how === 2 ? 2 : pass.how === 3 ? 34 : 0), pass.q, g.i); return; }
    const i = Math.floor(ST.hashK(T.seed, g.i, day, 'most') * ms.length), p = ms[i], q = ms[(i + 1) % ms.length], t = ST.topic(p, q, pl, day, g.m, d.hr <= 10 ? 8 : d.hr < 17 ? 12 : 19);
    put(day, d.hr, pl, p.id, -1, t.k, -1, t.bits, t.k === 'issue' ? weighIn(p, q, t.x, pl, d.hr).concat([q.id]) : t.x, g.i);
  };

  // ---------- half a sentence and the wrong story (D33) ----------
  // A private talk (bit 16) in public, with a nosy grown-up (over 65) at the same place and hour who lives with neither:
  // each rolls (nosy - 50) / 400 to catch half of it (a tenth of that for a worry: people sigh over their knees and their
  // bills every day, and at the full rate a town of 280 made up sixty stories a year), and fills in the rest from what the town already said about that one
  // (old talk they remember, p.ko) or from the kind of thing it sounded like (D.MISHEAR). What they make of it is never
  // so, and there is never more than one such story about somebody at a time. They are the first to know it, and it goes round like any story (S2-A's belief applies from there); whoever it is
  // about hears it in the end, and finds out who started it (sim2.js, 'slander').
  // The event keeps a copy of the talk (x.tk), so what was really said can be read long after T.tk has let it go.
  const BABYAGE = [18, 44];
  // Whether a story of this kind about s could be told (18 and over) and is not true: the others it names, or null.
  // (An affair needs somebody to have it with: whoever they were talking to, else the one they get on with best, never
  // anyone under 18, family, or already theirs, and one of the two is married.)
  const pairs = (s, a, o) => !!o && s.sex !== o.sex && age(o) >= 18 && a <= 75 && age(o) <= 75 && Math.abs(a - age(o)) <= 20 && (s.sp >= 0 || o.sp >= 0) && s.sp !== o.id && s.dt !== o.id && !(s.afr != null && s.afr >= 0) && !(o.afr != null && o.afr >= 0) && s.hh !== o.hh && s.ex.indexOf(o.id) < 0 && !ST.kin(s, o) && !ST.step(s, o) && !ST.bloodBar(s, o);
  const wrongly = (T, k, s, o, l) => {
    const h = HH(s), a = age(s);
    switch (k) {
      case 'affair': { if (!pairs(s, a, o)) { o = null; let bv = 0; const ks = ST.rkeys(s); for (let i = 0; i < ks.length; i++) { const v = s.r[ks[i]][0]; if (v <= bv) continue; const q = P(+ks[i]); if (here(q) && !q.jail && q !== l && pairs(s, a, q)) { o = q; bv = v; } } } return o ? [o.id] : null; }
      case 'pregnant': return s.sex === 'f' && a >= BABYAGE[0] && a < BABYAGE[1] && !s.preg ? [] : null;
      case 'debt': return h && h.sav > 0 && h.why.broke == null ? [] : null;
      case 'health': return !s.ill ? [] : null;
      case 'drinking': return s.drink < 1 && s.why.drinking == null ? [] : null;
      case 'theft': return s.why.theft == null ? [] : null;
    }
    return null;
  };
  // What a private talk on record is about: [whose business it is, the event behind it or -1, what sort of thing it was].
  const privOf = (T, r) => {
    const x = r[8], u = r[6] >= 0 ? T.R[r[6]] : null;
    if (r[5] === 'ask') return [x[3], x[1], x[0]];
    if (r[5] === 'worry') return [r[3], x[1], x[0]];
    if (u) return [u.v[0].w[0], u.ev, u.k];
    return [r[3], -1, ''];
  };
  function overhear() {
    const T = ST.T, tk = T.tk, r = tk && tk[tk.length - 1]; if (!r || r[4] < 0 || !(r[7] & 16) || !ST.isPublic(r[2])) return;
    const a = P(r[3]), b = P(r[4]); if (age(a) < 18 || age(b) < 18) return;
    const v = privOf(T, r), s = P(v[0]); if (!s || s.d || !here(s) || s.aw || age(s) < 18 || !okE(T, v[1])) return;
    const N = nosyOnes(T);
    for (let i = 0; i < N.length; i++) {
      const l = P(N[i]); if (l === a || l === b || l === s || l.d || l.aw || l.out || l.hh === a.hh || l.hh === b.hh || l.hh === s.hh || ST.placeAt(l, r[1]) !== r[2]) continue;
      if (!ch((l.t[TR.nosy] - 50) / (r[5] === 'worry' ? 4000 : 400))) continue;
      for (let j = T.R.length - 1; j >= 0 && T.R[j].born > ST.C.day - 520; j--) { const u = T.R[j]; if (!u.dead && !u.ab.length && u.v[0].tw === 2 && u.v[0].w.indexOf(s.id) >= 0) return; }
      const f = fillIn(T, l, s, s === a ? b : a, v[2]); if (!f) return;
      const e = ev('misheard', [l.id, a.id, b.id], { m: 2, nm: 1, h: r[1], p: r[2], c: [v[1]], x: { s: 1, k: f[0], ab: s.id, tk: [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], Array.isArray(r[8]) ? r[8].slice() : r[8] || 0] } }); ST.mem(l, e, 0); // (the two who were overheard never know it)
      const n = ST.rumor(f[0], [], e, [l.id]); n.v[0].w = [s.id].concat(f[1]); n.v[0].tw = 2; n.v[0].by = l.id; T.ei[e].x.r = n.i;
      const sev = ST.norm(f[0], l, ST.C.day); for (let j = 0; j < n.v[0].w.length; j++) ST.bump1(l, P(n.v[0].w[j]), -sev, -sev);
      return;
    }
  }
  const nosyOnes = (T) => { const K = ST.K(T).day; if (K.nos) return K.nos; const o = []; for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]); if (p.t[TR.nosy] > 65 && age(p) >= 18) o.push(p.id); } return (K.nos = o); };
  // The rest of the sentence: [kind, the others it names], or null when nothing they could think of is untrue.
  const fillIn = (T, l, s, o, sort) => {
    const ko = l.ko; if (ko) for (let i = ko.length - 1; i >= 0; i--) { const r = T.R[ko[i]]; if (!r || r.dead) continue; const w = r.v[r.kn[l.id]] ? r.v[r.kn[l.id]].w : r.ab; if (w.indexOf(s.id) < 0) continue; const f = wrongly(T, r.k, s, o, l); if (f) return [r.k, f]; }
    const L = D.MISHEAR[sort] || D.MISHEAR[''], can = []; for (let i = 0; i < L.length; i++) { const f = wrongly(T, L[i], s, o, l); if (f) can.push([L[i], f]); }
    const h = ST.hashK(T.seed, l.id, s.id, ST.C.day, 'fill'); return can.length ? can[Math.floor(h * h * can.length)] : null;
  };

  // ---------- talk that changes minds (D36) ----------
  // p.vw: what a grown-up thinks of a question that is open, { question: -2 (dead against) to 2 (all for it) }: set from
  // where they stand (ST.stance) and a leaning nobody could explain (a hash, 16 either way) the first time they come across
  // it, and from then on moved only by talk. The questions:
  // what is before the council, and what those running for a seat have promised, until the vote.
  // T.mc, the last 60 changes of mind: [question, who, what they thought, who talked to them, day, place or -1, what they
  // think now].
  const MCMAX = ST.MCMAX = 60;
  const firstView = (p, k) => { const s = ST.stance(p, k) + (ST.hashK(ST.T.seed, p.id, k, 'view') - 0.5) * 32, v = Math.min(2, Math.round(Math.abs(s) / 14)); return s < 0 ? -v || 0 : v; };
  const viewOf = ST.viewOf = (p, k) => (p.vw && p.vw[k] != null ? p.vw[k] : firstView(p, k));
  const setView = (p, k, v) => { (p.vw || (p.vw = {}))[k] = v; };
  // What people have views on just now.
  const openQs = ST.openQs = (T) => { const o = [], c = T.council, pr = c.race && c.race.prom; for (let i = 0; i < c.issues.length; i++) o.push(c.issues[i].k); if (pr) for (const id in pr) if (o.indexOf(pr[id][0]) < 0) o.push(pr[id][0]); return o; };
  // One of the two may come away thinking otherwise. The one who trusts the other more is the one who listens: a step
  // toward them, at that trust / 300 (nobody on the council, who has made up their own mind); or, from somebody they can't stand (under -30), a step away. One roll, and none when
  // there is nothing to move. Returns [who, what they think now], or null.
  const sway = (p, q, k) => {
    const rp = p.r[q.id], rq = q.r[p.id], m = (rp ? rp[1] : 0) >= (rq ? rq[1] : 0) ? p : q, o = m === p ? q : p, r = m === p ? rp : rq; if (!r || ST.T.council.seats.indexOf(m.id) >= 0) return null;
    const v = viewOf(m, k), w = viewOf(o, k); let to = v;
    if (r[0] < -30) to = v + (v !== w ? (v > w ? 1 : -1) : w > 0 ? -1 : w < 0 ? 1 : 0); else if (r[1] > 0) to = v + (w > v ? 1 : w < v ? -1 : 0);
    if (to > 2) to = 2; if (to < -2) to = -2; if (to === v) return null;
    if (!ch((r[0] < -30 ? Math.max(30, Math.abs(r[1])) : r[1]) / 300)) return null;
    setView(m, k, to); return [m, to, v, o];
  };
  const minded = (T, k, s, pl) => { const L = T.mc; L.push([k, s[0].id, s[2], s[3].id, ST.C.day, pl, s[1]]); while (L.length > MCMAX) L.shift(); };
  // The event behind a question: what brought it up, the vote that sank it, the race it is part of, or the last election.
  const askedBy = (T, k) => {
    const is = T.council.issues.find((x) => x.k === k); if (is && okE(T, is.ev)) return is.ev; if (is && okE(T, is.last)) return is.last;
    for (let i = T.E.length - 1; i >= 0; i--) { const n = T.E[i].k; if (n === 'election' || (n === 'announce' && !is)) return T.E[i].i; }
    return T.foundEv;
  };
  // Two people talk a question over: what the talk's record keeps, [question, p's view, q's view, who changed or -1, to].
  function weighIn(p, q, k, pl, h) {
    const T = ST.T, a = viewOf(p, k), b = viewOf(q, k); if (!p.vw || p.vw[k] == null) setView(p, k, a); if (!q.vw || q.vw[k] == null) setView(q, k, b);
    const s = sway(p, q, k); if (!s) return [k, a, b, -1, 0];
    minded(T, k, s, pl);
    const is = T.council.issues.find((x) => x.k === k), x = { k: k, a: s[2], b: s[1] }; if (is && is.at) x.at = is.at; if (is && is.who != null) { x.who = is.who; x.hk = is.hk; }
    ev('changedmind', [s[0].id, s[3].id], { m: 1, p: pl, h: h, c: [askedBy(T, k)], x: x });
    return [k, a, b, s[0].id, s[1]];
  }
  // Once a month: questions nobody is asking any more are forgotten, and whoever has not met an open one yet has now. In
  // the town's past, which keeps no talks, everybody talks one question over a month in the three months before its vote.
  ST.hook('month', (C) => {
    const T = ST.T, Q = openQs(T), L = T.live, n = Q.length, c = T.council, near = [];
    if (ST.coarse && n) for (let i = 0; i < n; i++) { const is = c.issues.find((x) => x.k === Q[i]); if (is ? is.next <= C.day + 92 : c.race) near.push(Q[i]); }
    for (let i = 0; i < L.length; i++) {
      const p = P(L[i]);
      if (p.vw) { let keep = null, gone = 0; for (const k in p.vw) if (Q.indexOf(k) >= 0) (keep || (keep = {}))[k] = p.vw[k]; else gone = 1; if (gone) p.vw = keep; }
      if (!n || C.day - p.b < 6574) continue;
      for (let j = 0; j < n; j++) if (!p.vw || p.vw[Q[j]] == null) setView(p, Q[j], firstView(p, Q[j]));
    }
    if (near.length) for (let i = 0; i < L.length; i++) {
      const p = P(L[i]); if (C.day - p.b < 6574) continue; const ks = ST.rkeys(p); if (!ks.length) continue;
      const q = P(+ks[Math.floor(ST.hashK(T.seed, p.id, C.day, 'talked with') * ks.length)]); if (!q || !here(q) || C.day - q.b < 6574) continue;
      const k = near[near.length > 1 ? Math.floor(ST.hashK(T.seed, p.id, C.day, 'about') * near.length) : 0], s = sway(p, q, k); if (s) minded(T, k, s, -1);
    }
  });
  // A question about one spot or one person (a guardrail, a name) starts afresh each time it is raised.
  const raise0 = ST.raise, ANEW = { guardrail: 1, honor: 1, keepit: 1 };
  ST.raise = (k, cause, o) => { const ok = raise0(k, cause, o); if (ok && ANEW[k]) { const L = ST.T.live; for (let i = 0; i < L.length; i++) { const p = P(L[i]); if (p.vw && p.vw[k] != null) { const v = {}; let n = 0; for (const j in p.vw) if (j !== k) { v[j] = p.vw[j]; n++; } p.vw = n ? v : null; } } } return ok; };
  // At the polls (X.voteScore): 6 points for each step of what a voter thinks of the thing a candidate promised.
  const vote0 = X.voteScore; X.voteScore = (v, c, race) => vote0(v, c, race) + ST.viewPts(v, race && race.prom ? race.prom[c.id] : null);
  ST.viewPts = (v, pr) => (pr && v.vw && v.vw[pr[0]] ? 6 * v.vw[pr[0]] * pr[1] : 0);
  // A council member votes their own mind (ST.stance), but one whose house leans the other way feels it, by 5 at most.
  ST.homeLean = (p, k, s) => {
    const h = HH(p); if (!h || h.m.length < 2) return 0; let n = 0, v = 0;
    for (let i = 0; i < h.m.length; i++) { const q = P(h.m[i]); if (q === p || !here(q) || age(q) < 18) continue; n++; v += viewOf(q, k); }
    return !n || !v || (v > 0) === (s > 0) ? 0 : clamp(v / n * 5, -5, 5);
  };

  // ---------- picking up where they left off (D31) ----------
  // p.oq: up to 3 open questions about p that a friend will ask next time they talk: [the friend, code, event or -1, day,
  // 1 once asked and still waiting]. Set in play only, let go after 120 days. The events are all of weight 2 or more,
  // which the town never forgets, so nothing needs to be held for them.
  //   ill   what the doctor said ('diagnosed')          court  the trial ('charged')
  //   job   a job they were in line for (hiring)        bank   a loan asked for (sim7.js)
  //   baby  she looked pale: a baby not yet told of     vote   the union vote at the mill
  // A question about a job keeps the shop and whether they were the one hired: [..., day, asked, lot, 1 got it].
  const PRIVQ = { ill: 1, baby: 1 }, OQDAYS = 120, OQTRUST = 30;
  const an = { s: null, e: null, a: '', m: null };
  // What has happened since: '' while there is nothing to tell yet. an.m: one more thing the answer needs.
  const answer = (T, s, e) => {
    an.m = null; const v = okE(T, e[2]) ? T.ei[e[2]] : null;
    switch (e[1]) {
      case 'ill': return !s.ill ? 'well' : s.ill.ev !== e[2] ? 'new' : s.ill.lw ? 'bad' : '';
      case 'job': return s.job && s.job.pl === e[5] ? 'yes' : e[6] ? 'lost' : s.job ? 'else' : s.st === 'commute' ? 'away' : s.st === 'retired' ? 'done' : 'no';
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
  X.askAfter = (p, code, ev, n, pl, got) => {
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
      const q = [best.id, code, okE(T, ev) ? ev : -1, ST.C.day]; if (pl != null) q.push(0, pl, got ? 1 : 0); (p.oq || (p.oq = [])).push(q);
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
  ST.hook('die', (p) => { p.oq = null; p.wt = null; });

  // ======================= S17-A: reasons, arguments that climb, sayings =======================
  // ---------- reasons that last (D19) ----------
  // p.rk: { other: [what, event] }, three at most, held: what never fades. betrayed (a secret told), killing (one of the
  // family, or a drunk behind the wheel), evicted, stole (a husband or wife), wrong (convicted of what the other one did). It
  // keeps the feeling at -30 or under (ST.bump, and the forgetting in ST.weekly) until the two make peace. One's own husband
  // or wife, child or parent is another matter.
  // p.rf: [other, what, day], the ones that fade (D.FADE, years), four at most toward one person, and only where the feeling
  // is strong (over 40 either way): 'words' and 'insult', the two sides of an argument that got personal. Everything else
  // behind a feeling is read off the record when somebody looks (close.js Z.reasons).
  const RKMAX = 3, RFMAX = 4;
  ST.never = (p, o, k, e) => {
    if (!p || !o || p === o || p.d || !okE(ST.T, e) || p.sp === o.id || p.pa.indexOf(o.id) >= 0 || o.pa.indexOf(p.id) >= 0) return;
    if (p.rk && p.rk[o.id]) return;
    const n = {}, ks = p.rk ? Object.keys(p.rk).sort((a, b) => p.rk[a][1] - p.rk[b][1]) : [];
    for (let i = Math.max(0, ks.length - RKMAX + 1); i < ks.length; i++) n[ks[i]] = p.rk[ks[i]];
    n[o.id] = [k, X.hold(e)]; p.rk = n; ST.bump1(p, o, 0, 0);
  };
  ST.neverEv = (p, q) => { const a = p.rk && p.rk[q.id], b = q.rk && q.rk[p.id], x = a && b ? (a[1] < b[1] ? a : b) : a || b; return x && okE(ST.T, x[1]) ? x[1] : -1; };
  ST.forgiven = (a, b) => { [[a, b], [b, a]].forEach((x) => { const r = x[0].rk; if (r && r[x[1].id]) { const n = {}; let m = 0; for (const k in r) if (+k !== x[1].id) { n[k] = r[k]; m++; } x[0].rk = m ? n : null; } if (x[0].rf) { const f = x[0].rf.filter((y) => y[0] !== x[1].id); x[0].rf = f.length ? f : null; } }); ST.speakAgain(a, b); };
  const rfLive = (x, day) => day - x[2] <= D.FADE[x[1]][0] * 365.25;
  const rfAdd = ST.fadeAdd = (p, o, k) => {
    if (Math.abs(ST.aff(p, o)) <= 40) return;
    const L = p.rf || (p.rf = []); let n = 0; L.push([o.id, k, ST.C.day]); for (let i = L.length - 1; i >= 0; i--) if (L[i][0] === o.id && ++n > RFMAX) L.splice(i, 1);
  };
  ST.hook('die', (p, de) => {
    const T = ST.T, e = T.ei[de]; if (p.ns !== null) ST.speakAgain(p, P(p.ns[0])); p.rf = null; p.rk = null; if (!e || !e.c) return;
    for (let i = 0; i < e.c.length; i++) {
      const c = T.ei[e.c[i]]; if (!c || c.w.length < 2 || c.w[1] !== p.id || c.w[0] === p.id || (c.k !== 'killing' && !(c.k === 'crash' && c.x && c.x.drunk))) continue;
      const q = P(c.w[0]); if (!q || q.d) continue; const ks = p.pa.concat(p.kids, ST.sibs(p), p.sp >= 0 ? [p.sp] : p.wid != null ? [p.wid] : []);
      for (let j = 0; j < ks.length; j++) { const o = ks[j] >= 0 ? P(ks[j]) : null; if (o && here(o) && age(o) >= 14) ST.never(o, q, 'killing', c.i); }
    }
  });

  // ---------- arguments that climb (D29) ----------
  // Six steps: 1 they disagree, 2 voices up, 3 it gets personal, 4 old business dragged in, 5 a threat, 6 a shove. They take
  // turns, whoever started it on the odd steps; each turn is one roll: take it a step up (temper, drink, a low mood, too little
  // sleep, a loud bar, family looking on), or not (the pastor in the room, church): hold, let it go, say sorry or walk out.
  // On the event: x.st the top step, x.who took it there, x.end back, hold, sorry, walk or shove, x.by who ended it, x.ob what
  // was dragged in (its event), x.sd what was said when it got personal (D.SAID, on every one that got that far), x.ns how many
  // days they don't speak. Under one roof, or with one of them under 18 and the other grown, it stops short of a threat, and
  // between a man and a woman short of a shove.
  const LD = { st: 1, who: -1, end: 'hold', by: -1, ob: -1, sd: -1 };
  const grown = (p) => age(p) >= 18;
  const heat = (s, bar) => (s.t[TR.temper] - 60) / 170 + (bar ? (s.drink >= 2 ? 0.2 : s.drink ? 0.1 : 0.04) : s.drink >= 2 ? 0.05 : 0) + (s.md < -30 ? 0.08 : 0) + (ST.tired(s) ? 0.05 : 0);
  // Who is looking on: 0.06 for family of either, -0.2 for the pastor. (In the past, where nobody is counted, a church has one.)
  const eyes = (T, p, q, pl, h) => {
    if (pl < 0) return 0; const l = T.L[pl], ch0 = l.k === 'church' ? -0.2 : 0; if (ST.coarse || !ST.isPublic(pl) || ST.ATHOURS.indexOf(h) < 0) return ch0;
    const ids = ST.atHour(h).by[pl]; let k = 0, pa = ch0; if (ids) for (let i = 0; i < ids.length; i++) { const o = T.P[ids[i]]; if (o === p || o === q) continue; if (o.job && o.job.role === 'pastor') pa = -0.2; else if (!k && (ST.kin(o, p) || ST.kin(o, q))) k = 0.06; }
    return k + pa;
  };
  // What s could throw at o: what never fades, the grudge, the families' feud, an old story about them that s remembers. Never a secret.
  const DRAGGED = { confront: 1, divorce: 1, breakup: 1, unpaid: 1, brokeword: 1, dui: 1, jailed: 1, arrest: 1, fired: 1, crossed: 1, slander: 1, fight: 1, tablefight: 1, embezzle: 1, stayedaway: 1, landsold: 1, crash: 1 };
  const oldBusiness = (T, s, o, grudge) => {
    const open = (i) => okE(T, i) && !(T.ei[i].x && T.ei[i].x.s) && T.ei[i].k !== 'argue';
    const r = s.rk && s.rk[o.id]; if (r && open(r[1])) return r[1];
    const g = s.why['grudge' + o.id]; if (open(g)) return g; if (open(grudge)) return grudge;
    const f = ST.ffAcross(s, o) ? ST.ffOf(s.bn, o.bn) : null; if (f && open(f.ev)) return f.ev;
    // Something s was there for, and hasn't forgotten; then what the whole town holds against o, or against o's mother or father.
    const m = s.mem; if (m) for (let i = m.length - 1; i >= 0; i--) if (m[i][1] < 0 && open(m[i][0]) && DRAGGED[T.ei[m[i][0]].k] && T.ei[m[i][0]].w.indexOf(o.id) >= 0) return m[i][0];
    for (let i = -1; i < 2; i++) { const x = i < 0 ? o : o.pa[i] >= 0 ? T.P[o.pa[i]] : null; if (!x || x === s || !x.tag || x.tag[2] >= 0 || !x.tag[3] || s.hh === o.hh) continue; const t = ST.tagRef(x.tag); if (t && t.e && open(t.e.i)) return t.e.i; }
    const ko = s.ko; if (ko && s.hh !== o.hh) for (let i = ko.length - 1; i >= 0; i--) { const u = T.R[ko[i]]; if (u && u.pub && u.ab.indexOf(o.id) >= 0 && open(u.ev) && !D.TEENPREG[T.ei[u.ev].k]) return u.ev; }
    return -1;
  };
  // What was said when it got personal, one that fits the two of them (D.SAID).
  const barb = (T, q, p) => {
    const a = age(q), k = ST.ri(D.SAID.length), kin = q.hh === p.hh || ST.kin(p, q);
    if ((k === 0 && !(q.pa[1] >= 0)) || (k === 1 && kin)) return a < 18 ? 9 : 7; if (k === 2 && T.P[q.id].sp >= 0) return 3; if (k === 8 && kin) return a < 18 ? 6 : 7; if (k === 5 && !q.kids.length) return 9;
    if (a < 18 && (k === 0 || k === 4 || k === 7)) return 9; if (k === 6 && a < 30) return 9; return k;
  };
  ST.ladder = (p, q, pl, h, grudge, feud) => {
    const T = ST.T, L = LD, bar = pl >= 0 && T.L[pl].k === 'bar', w = eyes(T, p, q, pl, h), gp = grown(p), gq = grown(q);
    const cap = p.hh === q.hh || gp !== gq ? 4 : p.sex !== q.sex ? 5 : 6;
    L.st = 1; L.who = p.id; L.end = 'shove'; L.ob = -1; L.sd = -1; L.by = -1;
    while (L.st < 6) {
      const s = L.st % 2 ? q : p, o = s === p ? q : p, c = clamp(0.6 + heat(s, bar) + w, 0.1, 0.93), r = ST.rnd();
      if (r < c && L.st < cap) { L.st++; L.who = s.id; if (L.st === 4) L.ob = oldBusiness(T, s, o, grudge); continue; }
      const u = r < c ? 0.99 : (r - c) / (1 - c), like = ST.aff(s, o) > 0, so = s.t[TR.kind] / (like ? 220 : 900), ba = so + 0.18 + s.t[TR.nerve] / 400, wa = ba + 0.12 + L.st * 0.05;
      L.end = u < so ? 'sorry' : u < ba ? 'back' : u > 1 - wa + ba ? 'walk' : 'hold'; L.by = s.id; break;
    }
    if (L.end === 'shove') L.by = L.who;
    // (Two who stop speaking for good got as far as the old business, and one of them walked out.)
    if (feud && L.st < 4) { L.st = 4; L.who = q.id; L.ob = oldBusiness(T, q, p, grudge); }
    if (feud && L.end !== 'shove') { L.end = 'walk'; L.by = L.st % 2 ? q.id : p.id; }
    if (L.st >= 3) L.sd = barb(T, q, p);
    return L;
  };
  // What it leaves behind: hard words are worse the higher it went, and a sorry mends a little; the ones that got personal
  // are remembered (p.rf); after the worst ones, or when somebody walked out, they don't speak for a while: a month to half a
  // year, a few days under one roof (p.ns). A shove between two men in town can come to blows (the 'fight' of the bar, sim2.js).
  const LEFT = [0, 3, 1, 0, -2, -4, -6];
  ST.climbed = (p, q, e, L, feud) => {
    const T = ST.T, x = T.ei[e].x, st = L.st, end = L.end; let d = LEFT[st] + (end === 'sorry' ? 5 : end === 'back' ? 2 : 0); if (d) ST.bump(p, q, d, end === 'sorry' ? 3 : st > 3 ? -2 : 0);
    if (st >= 3 && end !== 'sorry') { rfAdd(q, p, 'insult'); rfAdd(p, q, 'words'); }
    if (feud) return;
    if ((st >= 4 && end !== 'back' && end !== 'sorry') || (st === 3 && end === 'walk')) hush(p, q, e, x);
    if (end !== 'shove' || p.sex !== 'm' || q.sex !== 'm' || age(p) < 19 || age(q) < 19 || x.t === 'playing time' || !ch(0.25)) return;
    const pl = T.ei[e].p, f = ev('fight', [L.who, L.who === p.id ? q.id : p.id], { m: 2, p: pl, h: T.ei[e].h, c: [e], f: -1 }), a = P(L.who), b = a === p ? q : p;
    ST.brawlHurt(a, b, f); ST.bump(a, b, -14, -8); ST.kset(T, 'crime').crime = (T.crime || 0) + 1; a.rep = clamp(a.rep - 5, -100, 100); a.why['grudge' + b.id] = f; b.why['grudge' + a.id] = f;
  };
  // Not speaking: p.ns = [the other one, since, until, the argument], the same on both sides, one at a time.
  const hush = (p, q, e, x) => {
    if (p.ns !== null || q.ns !== null) return;
    const h = ST.hashK(ST.T.seed, p.id, q.id, ST.C.day, 'hush'), n = p.hh === q.hh ? 2 + Math.floor(h * 8) : 30 + Math.floor(h * 151), day = ST.C.day;
    p.ns = [q.id, day, day + n, e]; q.ns = [p.id, day, day + n, e]; x.ns = n; ST.keepTo(e, day + n + 30);
  };
  ST.speakAgain = (p, q) => { if (p && p.ns !== null && (!q || p.ns[0] === q.id)) p.ns = null; if (q && q.ns !== null && p && q.ns[0] === p.id) q.ns = null; };
  ST.hook('weekAll', (p) => {
    if (p.ns === null && p.rf === null) return;
    const day = ST.C.day;
    if (p.ns !== null && (day >= p.ns[2] || !here(P(p.ns[0])))) {
      const q = P(p.ns[0]), e = p.ns[3], n = day - p.ns[1]; ST.speakAgain(p, q);
      // (Over quietly. Under one roof nobody would notice.)
      if (!ST.coarse && here(q) && q.hh !== p.hh && okE(ST.T, e)) ev('moment', [p.id, q.id], { m: 1, c: [e], x: { t: n > 60 ? '{0} said good morning to {1f}, and {1f} said it back. It was the first word between them in ' + Math.round(n / 30.4) + ' months.' : '{0} and {1} are talking again. Nobody said anything about why they weren’t.', c: 'family' }, f: 1 });
    }
    if (p.rf !== null) for (let i = p.rf.length - 1; i >= 0; i--) if (!rfLive(p.rf[i], day)) { p.rf.splice(i, 1); if (!p.rf.length) { p.rf = null; break; } }
  });

  // ---------- running jokes and sayings (D40) ----------
  // Somebody makes a harmless fool of themselves on a day with a crowd (D.SLIPS): 'slip'. One in ten becomes a saying a few
  // weeks later ("pulling a Gary"). T.say, twenty at most: [the slip (D.SLIPW), its event, whose name it is, the day it began, how
  // many say it, the day it wore out or 0]. It goes round by the owner's friends and the coffee tables, wears out after ten to
  // thirty years, and does not die with its owner. How many say it is a count worked out once a year; no dice.
  const SAYMAX = 20, sayLife = (T, s) => 3652 + Math.floor(ST.hashK(T.seed, s[2], s[3], 'wears') * 7305);
  // Never somebody ill, grieving, in jail or whose memory is going: nobody is made fun of for that.
  const fair = (T, id) => { const p = id >= 0 ? T.P[id] : null; return !!p && here(p) && !p.ill && !p.jail && !p.out && !p.low && !p.fell && p.grief < 40 && age(p) >= 18 && age(p) < 80 && !X.hasCond(p, 'mem') && !(ST.abed && ST.abed(p, ST.C.day)); };
  const slipWho = (T, e) => {
    const g = e.k === 'cantata' ? X.group('choir') : e.k === 'opener' ? X.group('hunt') : e.k === 'pancake' && e.x ? T.G[e.x.g] : null, L = g && g.m.length > 1 ? g.m : e.k === 'wedding' ? ST.rkeys(P(e.w[0])) : T.live;
    for (let i = 0; i < 4; i++) { const id = +L[ST.ri(L.length)]; if (!fair(T, id) || (e.w.indexOf(id) >= 0 && e.k !== 'pancake')) continue; const p = T.P[id]; if (e.k === 'wedding' && (ST.aff(P(e.w[0]), p) < 15 || p.dt === e.w[0] || p.dt === e.w[1])) continue; if (e.k === 'snowday' && (age(p) < 20 || p.nodrive || p.hh < 0)) continue; return p; }
    return null;
  };
  ST.hook('ev', (e) => {
    const S = D.SLIPS[e.k]; if (!S || (e.k === 'pancake' && !e.x) || !ch(S[0])) return;
    const T = ST.T, p = slipWho(T, e); if (!p) return;
    const s = ev('slip', [p.id], { m: ST.coarse ? 1 : 2, p: e.k === 'opener' ? undefined : e.p, h: Math.min(22, (e.k === 'snowday' ? 8 : e.h || 12) + 1), c: [e.i], x: { k: S[1] }, f: -1 }); if (e.k === 'opener') e.x.u = 1; // (kept: sim8.js letGo)
    if (!T.say || !ch(ST.TEST && ST.TEST.say || 0.1) || T.say.some((x) => !x[5] && (x[2] === p.id || (x[0] === S[1] && T.P[x[2]].fn === p.fn)))) return;
    ST.keepTo(s, ST.C.day + 90); ST.todo(ST.C.day + 14 + Math.floor(ST.hashK(T.seed, p.id, ST.C.day, 'said') * 40), 'saying', { p: p.id, ev: s });
  });
  ST.TODO.saying = (t) => {
    const T = ST.T, p = P(t.p), o = T.ei[t.ev]; if (!p || p.d || !o || !T.say) return;
    X.hold(o.i); ev('saying', [p.id], { m: 2, h: 9, c: [o.i], x: { k: o.x.k }, f: 0 }); p.rep = clamp(p.rep - 2, -100, 100);
    let n = 4; const ks = ST.rkeys(p); for (let i = 0; i < ks.length && n < 14; i++) if (p.r[ks[i]][0] > 40 && here(P(+ks[i]))) n++;
    T.say.push([o.x.k, o.i, p.id, ST.C.day, n, 0]);
    while (T.say.length > SAYMAX) { let i = T.say.findIndex((x) => x[5]); T.say.splice(i < 0 ? 0 : i, 1); }
  };
  ST.hook('year', () => {
    const T = ST.T, day = ST.C.day; if (!T.say) return; let A = -1, cof = 0;
    for (let i = 0; i < T.say.length; i++) {
      const s = T.say[i]; if (s[5]) continue;
      if (A < 0) { A = 0; for (let j = 0; j < T.live.length; j++) if (age(P(T.live[j])) >= 14) A++; const g = X.group('coffee'); cof = g ? g.m.length : 0; }
      const n = day - s[3], life = sayLife(T, s);
      if (n < life * 0.6) s[4] = Math.min(Math.floor(A * 0.7), s[4] + Math.ceil(s[4] * 0.35) + Math.floor(cof / 2)); else s[4] = Math.floor(Math.min(s[4], A) * 0.8);
      if (n >= life || s[4] < 3) s[5] = day;
    }
  });

  // ---------- old saves (T.v 18) ----------
  // Records begin with the first day played on this version.
  // (What people think of the open questions, p.vw, is filled in at the next first of the month, as in a new town.)
  const init18 = X.init; X.init = (T) => { init18(T); T.tk = []; T.mc = []; ST.kset(T, 'say').say = []; };
  X.VSTEP[18] = (T) => { if (!T.tk) T.tk = []; if (!T.mc) T.mc = []; };
  // (T.v 23, S17-A: no saying yet, and what people hold against each other is on record from here on.)
  X.VSTEP[23] = (T) => { if (!T.say) ST.kset(T, 'say').say = []; };
  X.VMAX = 18;

  (ST.simLoaded = ST.simLoaded || {}).sim14 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
