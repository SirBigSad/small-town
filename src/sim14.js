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
  // bits, ref, circle]. place -1: they were on the phone (S23-B, D37). ref (0: none) is what the topic is about, by topic:
  //   news    a circle's: who learned it. Else 0
  //   ask     [code, event or -1, answer, whose question it was, more] (D31, below)
  //   worry   [what kind (ST.worryNow), event or -1, about whom or -1]
  //   event   the event
  //   issue   [the council question, what each of the two thought, who came away thinking otherwise or -1, what now;
  //           at a circle's table, who the other one was] (D36)
  //   place   what is talked about there any week (D.EVER)
  //   weather the day's letter (ST.wxOn)
  //   call    a call to or from a son or daughter away: [minutes, 'call', 'mach' (left on the machine) or 'text', the town news they were told or -1]
  //   want    something the one who spoke has always wanted: [its D.WANT code] (S23-B, D22)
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
      if (r && r[1] > 60 && ap >= 18 && aq >= 16 && h('worry') < 0.3) { const w = ST.worryNow(p, T); if (w && w.k !== 'secret' && w.k !== 'untold' && w.k !== 'crush' && w.o !== q.id && !(p.wt && p.wt[0] === w.k && day - p.wt[1] < WTDAYS)) return topic('worry', [w.k, okE(T, w.ev) ? w.ev : -1, w.o], 16); }
    }
    // (Something they have wanted for years, said once, to somebody trusted: whoever hears it knows what to give them. S23-B, D22.)
    if (!grp && p.wn !== null && p.wn.length && h('want') < 0.012) { const r = p.r[q.id]; if (r && r[1] > 35 && r[0] > 20) return topic('want', [p.wn[Math.floor(h('which want') * p.wn.length)][0]]); }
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
    if (k === 'want') for (let i = 0; i < p.wn.length; i++) if (p.wn[i][0] === x[0]) p.wn[i][2] = q.id;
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
    const T = ST.T, tk = T.tk, r = tk && tk[tk.length - 1]; if (!r || r[4] < 0 || !(r[7] & 16) || (r[2] >= 0 ? !ST.isPublic(r[2]) : !partyLine(T, r))) return;
    const a = P(r[3]), b = P(r[4]); if (age(a) < 18 || age(b) < 18) return;
    const v = privOf(T, r), s = P(v[0]); if (!s || s.d || !here(s) || s.aw || age(s) < 18 || !okE(T, v[1])) return;
    const N = nosyOnes(T);
    for (let i = 0; i < N.length; i++) {
      const l = P(N[i]); if (l === a || l === b || l === s || l.d || l.aw || l.out || l.hh === a.hh || l.hh === b.hh || l.hh === s.hh || (r[2] >= 0 ? ST.placeAt(l, r[1]) !== r[2] : !onLine(T, l, a, b) || ST.placeAt(l, 19) !== HH(l).pl)) continue;
      if (!ch((l.t[TR.nosy] - 50) / (r[5] === 'worry' ? 4000 : 400))) continue;
      half(T, l, a, b, s, r, v); return;
    }
  }
  // One who caught half of it (l), and what they make of it: the event, the wrong story, and what they think of the one it is about.
  // There is never more than one such story about somebody at a time. Returns the event, or -1.
  const half = (T, l, a, b, s, r, v) => {
    for (let j = T.R.length - 1; j >= 0 && T.R[j].born > ST.C.day - 520; j--) { const u = T.R[j]; if (!u.dead && !u.ab.length && u.v[0].tw === 2 && u.v[0].w.indexOf(s.id) >= 0) return -1; }
    const f = fillIn(T, l, s, s === a ? b : a, v[2]); if (!f) return -1;
    const x = { s: 1, k: f[0], ab: s.id, tk: [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], Array.isArray(r[8]) ? r[8].slice() : r[8] || 0] }; if (r[2] < 0) x.ph = 1; // (listening in on the party line)
    const e = ev('misheard', [l.id, a.id, b.id], { m: 2, nm: 1, h: r[1], p: r[2], c: [v[1]], x: x }); ST.mem(l, e, 0); // (the two who were overheard never know it)
    const n = ST.rumor(f[0], [], e, [l.id]); n.v[0].w = [s.id].concat(f[1]); n.v[0].tw = 2; n.v[0].by = l.id; T.ei[e].x.r = n.i;
    const sev = ST.norm(f[0], l, ST.C.day); for (let j = 0; j < n.v[0].w.length; j++) ST.bump1(l, P(n.v[0].w[j]), -sev, -sev);
    return e;
  };
  const nosyOnes = (T) => { const K = ST.K(T).day; if (K.nos) return K.nos; const o = []; for (let i = 0; i < T.live.length; i++) { const p = P(T.live[i]); if (p.t[TR.nosy] > 65 && age(p) >= 18) o.push(p.id); } return (K.nos = o); };
  // The rest of the sentence: [kind, the others it names], or null when nothing they could think of is untrue.
  const fillIn = (T, l, s, o, sort) => {
    const ko = l.ko; if (ko) for (let i = ko.length - 1; i >= 0; i--) { const r = T.R[ko[i]]; if (!r || r.dead) continue; const w = r.v[r.kn[l.id]] ? r.v[r.kn[l.id]].w : r.ab; if (w.indexOf(s.id) < 0) continue; const f = wrongly(T, r.k, s, o, l); if (f) return [r.k, f]; }
    const L = D.MISHEAR[sort] || D.MISHEAR[''], can = []; for (let i = 0; i < L.length; i++) { const f = wrongly(T, L[i], s, o, l); if (f) can.push([L[i], f]); }
    const h = ST.hashK(T.seed, l.id, s.id, ST.C.day, 'fill'); return can.length ? can[Math.floor(h * h * can.length)] : null;
  };

  // ======================= S23-B: the phone through the decades (D37) =======================
  // The party line, before 1980: several houses on a street share one wire, and whoever lifts the receiver hears the others.
  // onLine: l's house shares one with a's or b's. partyLine: this talk was on the phone, on one of them.
  const onParty = (T, p) => p.hh >= 0 && T.H[p.hh].pl >= 0 && (T.H[p.hh].tech & 128) !== 0, streetOf = (T, p) => T.L[T.H[p.hh].pl].st;
  const partyLine = (T, r) => ST.C.y < 1980 && (onParty(T, P(r[3])) || onParty(T, P(r[4])));
  const onLine = (T, l, a, b) => onParty(T, l) && ((onParty(T, a) && streetOf(T, a) === streetOf(T, l)) || (onParty(T, b) && streetOf(T, b) === streetOf(T, l)));
  // In the town's past, which keeps no talks (the nosy house on a party line, sim12.js): l lifts the receiver while somebody else on the
  // line (one of ids) is telling a friend what is on their mind, and hears half of it. The call itself is kept with the event, as in play. True when it happened.
  ST.halfCall = (l, ids) => {
    const T = ST.T, day = ST.C.day; if (ST.C.y >= 1980 || age(l) < 18) return false;
    for (let n = 0; n < 4; n++) {
      const a = P(ids[ST.ri(ids.length)]); if (!here(a) || age(a) < 18 || a.out || a.jail || a.hh === l.hh) continue;
      const w = ST.worryNow(a, T); if (!w || w.k === 'secret' || w.k === 'untold' || w.k === 'crush' || !okE(T, w.ev)) continue;
      let b = null, bv = 20; const ks = ST.rkeys(a); for (let i = 0; i < ks.length; i++) { const v = a.r[ks[i]][0]; if (v <= bv) continue; const q = P(+ks[i]); if (here(q) && !q.jail && q !== l && q.hh !== a.hh && q.hh !== l.hh && age(q) >= 18 && w.o !== q.id) { b = q; bv = v; } } if (!b) continue;
      const r = [day, 18 + Math.floor(ST.hashK(T.seed, a.id, day, 'rang') * 4), -1, a.id, b.id, 'worry', -1, 16, [w.k, w.ev, w.o]]; if (half(T, l, a, b, a, r, [a.id, w.ev, w.k]) > 0) return true;
    }
    return false;
  };
  // A call by the year: [how likely this Sunday, the fewest minutes, the most, 1990 dollars a minute]. Long distance cost money once:
  // people kept it short, stood up for it, and called after five. Pure.
  ST.callEra = (y) => (y < 1984 ? [0.45, 3, 7, 0.5] : y < 2000 ? [0.7, 5, 20, 0.15] : [1, 6, 45, 0]);
  // Sundays, in play: a son or daughter away and the one of the parents here they are closer to. Some call every week like clockwork, some when they
  // think of it (a hash of who, never dice). It is on record as a talk with nobody at the same place, it keeps the two warm up to a point, and
  // nobody who calls has been out of touch (p.ltr, sim10.js).
  ST.hook('day', (C) => {
    if (ST.coarse || C.dow !== 0) return; const T = ST.T, L = T.live, E = ST.callEra(C.y), S = T.seed;
    for (let i = 0; i < L.length; i++) {
      const p = P(L[i]); if (!p.kids.length || p.hh < 0 || p.out || p.jail) continue;
      for (let j = 0; j < p.kids.length; j++) {
        const q = P(p.kids[j]); if (!q || !q.aw || q.d || q.jail || q.awWhy === ST.MISSW || C.day - q.b < 6209) continue;
        const o = p.sp >= 0 ? P(p.sp) : null, v = ST.aff(q, p); if (o && here(o) && o.hh === p.hh && !o.out && o.kids.indexOf(q.id) >= 0) { const u = ST.aff(q, o); if (u > v || (u === v && o.id < p.id)) continue; }
        const like = (v + ST.aff(p, q)) / 2; if (like < 5) continue;
        const h = (k) => ST.hashK(S, p.id, q.id, C.day, k); if (h('sunday') >= (ST.hashK(S, q.id, 'every sunday') < 0.4 ? 0.85 : 0.22) * clamp(like / 60, 0.25, 1) * E[0]) continue;
        const y = h('how'), how = C.y >= 2012 && y < 0.25 && age(p) < 72 ? 'text' : C.y >= 1985 && y > 0.9 ? 'mach' : 'call', n = how === 'call' ? Math.round(E[1] + (E[2] - E[1]) * h('long') * h('long')) : how === 'mach' ? 1 : 0;
        const by = h('who') < 0.5 ? p : q, N = how === 'call' && h('news') < 0.6 ? pool(T, C.day).filter((e) => e.m >= 3 && e.w.indexOf(q.id) < 0 && e.w.indexOf(p.id) < 0) : [];
        put(C.day, 15 + Math.floor(h('hour') * 6), -1, by.id, by === p ? q.id : p.id, 'call', -1, 0, [n, how, N.length ? N[Math.floor(h('which') * N.length)].i : -1]);
        if (q.ltr) q.ltr = C.day;
        if (how === 'call') { p.n[2] = Math.min(100, p.n[2] + 5); if (like < 60 && h('warm') < 0.2) { ST.bump1(p, q, 1, 0); ST.bump1(q, p, 1, 0); } if (E[3] && by === p) ST.mv('h', HH(p), 'out', null, Math.max(1, Math.round(n * E[3])), 'phone'); }
      }
    }
  });
  // A death: whoever is left at home picks up the phone, and calls the family and the closest friends, whoever they are closest to first
  // (x.cl on the death: who called, then everyone called, in order). Whoever hears last remembers being last ('heardlast', play only).
  // ST.callTimes(e): [[who, minutes after midnight on the day of the death], ...]. A call after ten at night means bad news: the first three go
  // out at once, whatever the hour, the rest from seven in the morning. Pure.
  const CLMAX = 9;
  ST.callTimes = (e) => {
    const L = e.x.cl, out = [], S = ST.T.seed; if (!L) return out; const nt = (m) => { const h = Math.floor(m / 60) % 24; return h >= 22 || h < 7; };
    let m = e.h * 60 + 15 + Math.floor(ST.hashK(S, e.w[0], e.d, 'rang') * 30);
    for (let i = 1; i < L.length; i++) { if (i === 4 || i > 4) { if (nt(m)) m = (Math.floor(m / 1440) + (Math.floor(m / 60) % 24 >= 22 ? 1 : 0)) * 1440 + 420; } out.push([L[i], m]); m += 6 + Math.floor(ST.hashK(S, L[i], e.d, 'talked') * 14); }
    return out;
  };
  const lastCall = (T, t) => {
    const q = P(t.p), o = P(t.by), p = P(t.of); if (!q || !o || q.d || o.d || !okE(T, t.ev)) return;
    const e = ev('heardlast', [q.id, p.id, o.id], { m: 1, nm: 1, h: t.h, c: [t.ev], x: { kin: t.kin } }); ST.keepTo(e, ST.C.day + 760); ST.mem(q, e, -1); ST.bump1(q, o, -5, 0);
  };
  ST.TODO.heardlast = (t) => lastCall(ST.T, t);
  ST.hook('die', (p, de) => {
    const T = ST.T, e = T.ei[de]; if (ST.coarse || !e || p.aw || p.off || p.jail || e.x.late || ST.C.day - p.b < 365) return;
    const h = p.hh0 >= 0 ? T.H[p.hh0] : null, ok = (q) => !!q && !q.d && !q.jail && !q.off && ST.C.day - q.b > 5844 && q.awWhy !== ST.MISSW, kin = p.kids.concat(p.pa.filter((i) => i >= 0), ST.sibs(p)), at = p.wid0 >= 0 && p.wid0 !== null ? p.wid0 : -1;
    let o = null, ov = -1e9; const home = h ? h.m : [], look = (q) => { if (!ok(q) || !here(q) || q.out) return; const v = ST.aff(q, p) + (q.id === at ? 400 : 0) + (home.indexOf(q.id) >= 0 ? 200 : 0); if (v > ov) { ov = v; o = q; } };
    for (let i = 0; i < home.length; i++) look(P(home[i])); if (!o) for (let i = 0; i < kin.length; i++) look(P(kin[i])); if (!o) return;
    const C = [], had = {}; had[o.id] = 1; had[p.id] = 1; const add = (q, k) => { if (!ok(q) || had[q.id] || q.hh >= 0 && q.hh === o.hh || home.indexOf(q.id) >= 0) return; had[q.id] = 1; C.push([q.id, ST.aff(o, q) + (ST.aff(p, q) + ST.aff(q, p)) * 0.2 + (k ? 25 : 0), k]); };
    for (let i = 0; i < kin.length; i++) add(P(kin[i]), 1);
    const fr = []; for (let i = 0; i < T.live.length; i++) { const q = P(T.live[i]), r = q.r[p.id]; if (r && r[0] > 55 && !had[q.id]) fr.push(q); } fr.sort((a, b) => ST.aff(b, p) - ST.aff(a, p) || a.id - b.id); for (let i = 0; i < 3 && i < fr.length; i++) add(fr[i], 0);
    if (!C.length) return; C.sort((a, b) => b[1] - a[1] || a[0] - b[0]); const last = C[C.length - 1]; if (C.length > CLMAX) C.length = CLMAX - 1, C.push(last);
    e.x.cl = [o.id].concat(C.map((c) => c[0])); if (C.length < 3 || !ch((last[2] ? 0.6 : 0.2) * (ST.TEST.heardlast || 1))) return;
    const m = ST.callTimes(e).pop()[1], t = { p: last[0], by: o.id, of: p.id, ev: de, kin: last[2], h: Math.floor(m / 60) % 24 }, d = Math.floor(m / 1440); if (d) ST.todo(ST.C.day + d, 'heardlast', t); else lastCall(T, t);
  });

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
  // p.rf: [other, what, day, more, event], the ones that fade (D.FADE, years), four at most toward one person: 'words' and
  // 'insult', the two sides of an argument that got personal, only where there is some feeling to hurt (over 12 either way, 40 for the
  // one who said it; more: what was said, x.sd), and 'clash', the last thing the two of them argued about (more: the topic), told of or not. The argument
  // itself is kept as long as the insult stings; a reason whose event is gone is worded from this row. Everything else
  // behind a feeling is read off the record when somebody looks (close.js Z.reasons).
  const RKMAX = 3, RFMAX = 4, RFALL = 40;
  ST.never = (p, o, k, e) => {
    if (!p || !o || p === o || p.d || !okE(ST.T, e) || p.sp === o.id || p.pa.indexOf(o.id) >= 0 || o.pa.indexOf(p.id) >= 0) return;
    if (p.rk && p.rk[o.id]) return;
    const n = {}, ks = p.rk ? Object.keys(p.rk).sort((a, b) => p.rk[a][1] - p.rk[b][1]) : [];
    for (let i = Math.max(0, ks.length - RKMAX + 1); i < ks.length; i++) n[ks[i]] = p.rk[ks[i]];
    n[o.id] = [k, X.hold(e)]; p.rk = n; ST.bump1(p, o, 0, 0);
  };
  ST.neverEv = (p, q) => { const a = p.rk && p.rk[q.id], b = q.rk && q.rk[p.id], x = a && b ? (a[1] < b[1] ? a : b) : a || b; return x && okE(ST.T, x[1]) ? x[1] : -1; };
  ST.forgiven = (a, b) => { [[a, b], [b, a]].forEach((x) => { const r = x[0].rk; if (r && r[x[1].id]) { const n = {}; let m = 0; for (const k in r) if (+k !== x[1].id) { n[k] = r[k]; m++; } x[0].rk = m ? n : null; } if (x[0].rf) { const f = x[0].rf.filter((y) => y[0] !== x[1].id); x[0].rf = f.length ? f : null; } }); ST.speakAgain(a, b); };
  const FADED = {}; for (const k in D.FADE) FADED[k] = D.FADE[k][0] * 365.25;
  const rfLive = (x, day) => day - x[2] <= FADED[x[1]];
  const rfAdd = ST.fadeAdd = (p, o, k, a, e) => {
    if (!here(p)) return false; // (gone from town: nothing more is kept for them)
    if (k !== 'clash' && Math.abs(ST.aff(p, o)) <= (k === 'insult' ? 12 : 40)) return false;
    const L = p.rf || (p.rf = []); let n = 0; if (k === 'clash') for (let i = L.length - 1; i >= 0; i--) if (L[i][0] === o.id && L[i][1] === k) L.splice(i, 1);
    L.push([o.id, k, ST.C.day, a == null ? -1 : a, e > 0 ? e : -1]); for (let i = L.length - 1; i >= 0; i--) if (L[i][0] === o.id && ++n > RFMAX) L.splice(i, 1);
    if (L.length > RFALL) { const i = L.findIndex((x) => x[1] === 'clash'); L.splice(i < 0 ? 0 : i, 1); }
    return true;
  };
  // Every argument between two leaves what it was about with both of them, told of or not (D19): the last one, eight years.
  ST.clash = (p, q, t, e) => { if (age(p) < 14 || age(q) < 14) return; rfAdd(p, q, 'clash', t, e); rfAdd(q, p, 'clash', t, e); };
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
  // was dragged in (its event; x.obw [what, about, the day] when it was the last time they had it out), x.oq when that was a line somebody said once, word for word [who said it, D.QUOTE's code, the day, what it is about]
  // (S17-B, D28), x.sd what was said when it got personal (D.SAID, on every one that got that far), x.ns how many
  // days they don't speak. Under one roof, or with one of them under 18 and the other grown, it stops short of a threat, and
  // between a man and a woman short of a shove.
  const LD = { st: 1, who: -1, end: 'hold', by: -1, ob: -1, sd: -1, oq: null, obw: null };
  const grown = (p) => age(p) >= 18;
  const heat = (s, bar) => (s.t[TR.temper] - 60) / 170 + (bar ? (s.drink >= 2 ? 0.2 : s.drink ? 0.1 : 0.04) : s.drink >= 2 ? 0.05 : 0) + (s.md < -30 ? 0.08 : 0) + (ST.tired(s) ? 0.05 : 0);
  // Who is looking on: 0.06 for family of either, -0.2 for the pastor. (In the past, where nobody is counted, a church has one.)
  const eyes = (T, p, q, pl, h) => {
    if (pl < 0) return 0; const l = T.L[pl], ch0 = l.k === 'church' ? -0.2 : 0; if (ST.coarse || !ST.isPublic(pl) || ST.ATHOURS.indexOf(h) < 0) return ch0;
    const ids = ST.atHour(h).by[pl]; let k = 0, pa = ch0; if (ids) for (let i = 0; i < ids.length; i++) { const o = T.P[ids[i]]; if (o === p || o === q) continue; if (o.job && o.job.role === 'pastor') pa = -0.2; else if (!k && (ST.kin(o, p) || ST.kin(o, q))) k = 0.06; }
    return k + pa;
  };
  // What s could throw at o: what never fades, the grudge, the families' feud, an old story about them that s remembers. Never a secret.
  const DRAGGED = { confront: 1, divorce: 1, breakup: 1, unpaid: 1, brokeword: 1, dui: 1, jailed: 1, arrest: 1, fired: 1, crossed: 1, slander: 1, fight: 1, tablefight: 1, embezzle: 1, stayedaway: 1, landsold: 1, crash: 1, betrayed: 1, separated: 1, stayed: 1, relapse: 1, brokeagain: 1, passedover: 1, dogbite: 1, accused: 1, boughtout: 1, crossed: 1, keys: 1, masksfight: 1, vandal: 1, binge: 1, drinking: 1, ultimatum: 1, toldat: 1, broke: 1, foreclosed: 1 };
  const HIDK = { laid: 1, debt: 1, shop: 1, smoke: 1 }; // (what was kept back about money or cigarettes; never an illness or a baby)
  const oldBusiness = (T, s, o, grudge) => {
    const open = (i) => okE(T, i) && !(T.ei[i].x && T.ei[i].x.s) && T.ei[i].k !== 'argue' && (T.ei[i].k !== 'toldat' || HIDK[T.ei[i].x.k] === 1);
    const r = s.rk && s.rk[o.id]; if (r && open(r[1])) return r[1];
    const g = s.why['grudge' + o.id]; if (open(g)) return g; if (open(grudge)) return grudge;
    const f = ST.ffAcross(s, o) ? ST.ffOf(s.bn, o.bn) : null; if (f && open(f.ev)) return f.ev;
    // Something s was there for, and hasn't forgotten; then what the whole town holds against o, or against o's mother or father.
    const m = s.mem; if (m) for (let i = m.length - 1; i >= 0; i--) if (m[i][1] < 0 && open(m[i][0]) && DRAGGED[T.ei[m[i][0]].k] && T.ei[m[i][0]].w.indexOf(o.id) >= 0) return m[i][0];
    for (let i = -1; i < 2; i++) { const x = i < 0 ? o : o.pa[i] >= 0 ? T.P[o.pa[i]] : null; if (!x || x === s || !x.tag || x.tag[2] >= 0 || !x.tag[3] || s.hh === o.hh) continue; const t = ST.tagRef(x.tag); if (t && t.e && open(t.e.i)) return t.e.i; }
    // Money lent and never paid back, either way round.
    for (let i = T.D.length - 1; i >= 0; i--) { const d = T.D[i]; if (d.bad && ((d.a === s.id && d.b === o.id) || (d.b === s.id && d.a === o.id)) && open(d.ev)) return d.ev; }
    // What somebody of s's own house holds against o.
    const h = s.hh >= 0 && s.hh !== o.hh ? T.H[s.hh].m : null; if (h) for (let i = 0; i < h.length; i++) { const g2 = h[i] !== s.id ? T.P[h[i]].why['grudge' + o.id] : null; if (g2 != null && open(g2)) return g2; }
    const ko = s.ko; if (ko && s.hh !== o.hh) for (let i = ko.length - 1; i >= 0; i--) { const u = T.R[ko[i]]; if (u && u.pub && u.ab.indexOf(o.id) >= 0 && open(u.ev) && !D.TEENPREG[T.ei[u.ev].k]) return u.ev; }
    return -1;
  };
  // The worst years o ever had, that everybody here knows about: the arrest, the drink, the divorce, the job; else their
  // mother's or father's, their husband's or wife's. One of the last few by a hash. (Never to a child, and nothing said about one.)
  const publicBusiness = (T, s, o) => {
    if (!grown(o) || !grown(s)) return -1; const fam = [o.pa[0], o.pa[1], o.sp], own = [], kin = [], day = ST.C.day;
    for (let i = T.E.length - 1; i >= 0 && day - T.E[i].d < 10957 && own.length < 4; i--) {
      const e = T.E[i]; if (e.m < 2 || !DRAGGED[e.k] || e.k === 'toldat' || e.d >= day || e.k === 'argue' || !e.w.length || (e.x && e.x.s) || e.w[0] === s.id || e.w[1] === s.id && e.k !== 'fight') continue; const w = e.w[0], q = T.P[w];
      if (!q || e.d - q.b < 6574 || (w !== o.id && s.hh === o.hh)) continue; if (w === o.id) own.push(e.i); else if (fam.indexOf(w) >= 0 && kin.length < 4) kin.push(e.i);
    }
    const L = own.length ? own : kin; return L.length ? L[Math.floor(ST.hashK(T.seed, s.id, o.id, day, 'years') * L.length)] : -1;
  };
  // With nothing on record: the last time they had it out, or the schoolyard. [what, about, the day], or null (x.obw).
  const oldWords = (T, s, o) => {
    const L = s.rf, day = ST.C.day; if (L) for (let i = L.length - 1; i >= 0; i--) if (L[i][0] === o.id && L[i][1] === 'clash' && day - L[i][2] > 10) return ['clash', L[i][3], L[i][2]];
    if (s.ch && s.ch.bully === o.id) return ['bully', '', -1]; if (o.ch && o.ch.bully === s.id) return ['bullied', '', -1]; return null;
  };
  // First a line that o, or one of o's family, once said to s or one of theirs, thrown back word for word (S17-B, D28); or
  // what o said to s that still stings, or a word o went back on, or a prediction that came to nothing.
  const dragIn = (T, L, s, o, grudge) => {
    const day = ST.C.day, h = ST.hashK(T.seed, s.id, o.id, day, 'back'), Q = T.qt ? sharpOf(T, s, o, h) : null;
    if (Q) { L.ob = X.hold(Q[4]); L.oq = [Q[0], Q[1], Q[3]]; return; }
    const r = s.rf; if (r) for (let i = r.length - 1; i >= 0; i--) { const x = r[i]; if (x[0] === o.id && x[1] === 'insult' && x[2] < day && x[3] >= 0 && x[3] < 9 && okE(T, x[4]) && T.ei[x[4]].k === 'argue') { L.ob = X.hold(x[4]); L.oq = [o.id, 's' + x[3], x[2]]; return; } }
    if (T.qt && h < 0.6 && grown(s)) for (let i = T.qt.length - 1; i >= 0; i--) { const q = T.qt[i]; if (q[7] === -2 && (q[0] === o.id || (s.hh !== o.hh && !ofFam(s, T.P[q[0]]) && T.P[q[0]].bn === o.bn)) && okE(T, q[4]) && q[3] < day) { L.ob = X.hold(q[4]); L.oq = [q[0], q[1], q[3], q[2].length ? q[2][0] : null]; return; } }
    L.ob = oldBusiness(T, s, o, grudge); if (L.ob >= 0) return; L.obw = oldWords(T, s, o); if (!L.obw) L.ob = publicBusiness(T, s, o);
  };
  const ofFam = (a, b) => a === b || a.bn === b.bn || a.pa.indexOf(b.id) >= 0;
  // (One of them by a hash, what o said to s themselves before what their families said; under one roof only that.)
  const sharpOf = (T, s, o, h) => {
    const own = [], fam = []; for (let i = T.qt.length - 1; i >= 0; i--) { const q = T.qt[i]; if (q[6] !== 'sharp' || q[3] >= ST.C.day) continue; const e = T.ei[q[4]]; if (!e) continue; if (q[0] === o.id && e.w[1] === s.id) own.push(q); else if (s.hh !== o.hh && e.w[1] !== o.id && ofFam(o, T.P[q[0]]) && ofFam(s, T.P[e.w[1]])) fam.push(q); }
    const L = own.length ? own : fam; return L.length ? L[Math.floor(h * L.length)] : null;
  };
  // What was said when it got personal, one that fits the two of them (D.SAID).
  const barb = (T, q, p) => {
    const a = age(q), k = ST.ri(D.SAID.length), kin = q.hh === p.hh || ST.kin(p, q);
    if ((k === 0 && !(q.pa[1] >= 0)) || (k === 1 && kin)) return a < 18 ? 9 : 7; if (k === 2 && T.P[q.id].sp >= 0) return 3; if (k === 8 && kin) return a < 18 ? 6 : 7; if (k === 5 && !q.kids.length) return 9;
    if (a < 18 && (k === 0 || k === 4 || k === 7)) return 9; if (k === 6 && a < 30) return 9; return k;
  };
  ST.ladder = (p, q, pl, h, grudge, feud) => {
    const T = ST.T, L = LD, bar = pl >= 0 && T.L[pl].k === 'bar', w = eyes(T, p, q, pl, h), gp = grown(p), gq = grown(q);
    const cap = p.hh === q.hh || gp !== gq ? 4 : p.sex !== q.sex || (pl < 0 && !ST.coarse) ? 5 : 6; // (nobody shoves anybody over the phone: S23-B)
    L.st = 1; L.who = p.id; L.end = 'shove'; L.ob = -1; L.sd = -1; L.by = -1; L.oq = null; L.obw = null;
    while (L.st < 6) {
      const s = L.st % 2 ? q : p, o = s === p ? q : p, c = clamp(0.6 + heat(s, bar) + w, 0.1, 0.93), r = ST.rnd();
      if (r < c && L.st < cap) { L.st++; L.who = s.id; if (L.st === 4) dragIn(T, L, s, o, grudge); continue; }
      const u = r < c ? 0.99 : (r - c) / (1 - c), like = ST.aff(s, o) > 0, so = s.t[TR.kind] / (like ? 220 : 900), ba = so + 0.18 + s.t[TR.nerve] / 400, wa = ba + 0.12 + L.st * 0.05;
      L.end = u < so ? 'sorry' : u < ba ? 'back' : u > 1 - wa + ba ? 'walk' : 'hold'; L.by = s.id; break;
    }
    if (L.end === 'shove') L.by = L.who;
    // (Two who stop speaking for good got as far as the old business, and one of them walked out.)
    if (feud && L.st < 4) { L.st = 4; L.who = q.id; dragIn(T, L, q, p, grudge); }
    if (feud && L.end !== 'shove') { L.end = 'walk'; L.by = L.st % 2 ? q.id : p.id; }
    if (L.st >= 3) { L.sd = barb(T, q, p); if (L.oq && L.oq[1] === 's' + L.sd) L.sd = 9; } // (nobody says a line and gets the same one thrown back)
    return L;
  };
  // What it leaves behind: hard words are worse the higher it went, and a sorry mends a little; the ones that got personal
  // are remembered (p.rf); after the worst ones, or when somebody walked out, they don't speak for a while: a month to half a
  // year, a few days under one roof (p.ns). A shove between two men in town can come to blows (the 'fight' of the bar, sim2.js).
  const LEFT = [0, 3, 1, 0, -2, -4, -6];
  ST.climbed = (p, q, e, L, feud) => {
    const T = ST.T, x = T.ei[e].x, st = L.st, end = L.end; let d = LEFT[st] + (end === 'sorry' ? 5 : end === 'back' ? 2 : 0); if (d) ST.bump(p, q, d, end === 'sorry' ? 3 : st > 3 ? -2 : 0);
    if (st >= 3 && end !== 'sorry') { const a = rfAdd(q, p, 'insult', x.sd, e), b = rfAdd(p, q, 'words', x.sd, e); if (a || b) ST.keepTo(e, ST.C.day + (a ? 770 : 220)); stick(T, p, q, T.ei[e]); }
    if (feud) return;
    if ((st >= 4 && end !== 'back' && end !== 'sorry') || (st === 3 && end === 'walk')) hush(p, q, e, x);
    if (end !== 'shove' || p.sex !== 'm' || q.sex !== 'm' || age(p) < 19 || age(q) < 19 || x.t === 'playing time' || !ch(ST.THIN.blows[ST.coarse ? 0 : 1] * ST.barX(T.ei[e].p, x.t))) return;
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

  // ---------- everyone remembers it differently (S17-B, D20) ----------
  // A fight, a wreck, a breakup or a divorce (m 2 or more) gets its versions when it happens: x.v, up to four, [who is to
  // blame (an id, or -1: nobody), how big it was made, 0 to 2], and x.tv, which of them is true. The first is how w[0]
  // tells it, the second how the other one does. A bar full of people saw a fight (x.wv, six at most). Nobody's version is
  // stored: ST.versionOf works it out. All of it from hashes, never the dice.
  const VK = { fight: 1, crash: 1, breakup: 1, divorce: 1 };
  // What a divorce really came of, from what it cites (or the separation before it): ['hard', the one who hit], ['drink', the
  // one who drank], ['grief', -1], or null (x.vr).
  const partedBy = (T, e) => {
    let dr = null; const look = (L, n) => { for (let i = 0; L && i < L.length; i++) { const c = T.ei[L[i]]; if (!c) continue; if (c.k === 'hardhouse' && e.w.indexOf(c.w[0]) >= 0) return ['hard', c.w[0]]; if (c.k === 'leftwith' && c.x && e.w.indexOf(c.x.by) >= 0) return ['hard', c.x.by]; if (!dr && (c.k === 'drinking' || c.k === 'relapse' || c.k === 'binge') && e.w.indexOf(c.w[0]) >= 0) dr = ['drink', c.w[0]]; if (n && (c.k === 'separated' || c.k === 'ultimatum')) { const r = look(c.c, 0); if (r) return r; } } return null; };
    return look(e.c, 1) || (e.x.k === 'affair' || e.x.k === 'jail' ? null : dr || (e.x.why === 'grief' ? ['grief', -1] : null));
  };
  ST.hook('ev', (e) => {
    if (!VK[e.k] || e.m < 2 || !e.x || e.x.s || !e.w.length) return;
    const T = ST.T, x = e.x, a = P(e.w[0]), b = e.w.length > 1 ? P(e.w[1]) : null, H = (k) => ST.hashK(T.seed, a.id, e.d, k), big = (p) => (p.t[TR.temper] > 60 || p.drink >= 2 ? 1 : 0), ad = (p) => age(p) >= 18;
    let t, v0, v1, hd = null;
    if (e.k === 'crash') {
      const foot = b && !x.pass && age(b) >= 14;
      // (Nobody was told, but the cab smelled of beer: x.sm, Only you know. Whoever mends it knows, S22-C, D80.)
      if (!x.drunk && ad(a) && a.drink >= 1 && (e.h >= 17 || e.h < 5) && H('sm') < (a.drink >= 2 ? 0.8 : 0.45)) x.sm = 1;
      t = x.drunk || x.sm ? [a.id, 2] : x.tired || x.aw ? [a.id, 0] : foot && H('vt') < 0.15 ? [b.id, 0] : H('vt') < 0.6 ? [-1, 0] : [a.id, 0];
      v0 = foot && H('v0') < 0.4 ? [b.id, 0] : [-1, 0]; v1 = [a.id, a.drink && ad(a) ? 2 : 1];
    } else if (!b) return;
    else if (e.k === 'fight') { t = [H('vt') < 0.7 ? a.id : b.id, 0]; v0 = [b.id, big(a)]; v1 = [a.id, 1 + big(b)]; }
    else if (e.k === 'divorce' && (hd = partedBy(T, e))) {
      // Out of a hard house, or worn out by the drink: that is what is true, whatever else is said. The one who hit never owns
      // up to it, and the one who got out says it as it was. A child they lost: nobody's doing.
      x.vr = hd[0]; const w = hd[1] === a.id ? 0 : 1, o = hd[1] === a.id ? b.id : a.id; if (hd[1] < 0) { t = [-1, 0]; v0 = [b.id, 0]; v1 = [a.id, 0]; }
      else { t = [hd[1], 2]; const own = w ? b : a, mine = hd[0] === 'drink' && own.t[TR.honest] > 60 ? t : [o, 1]; v0 = w ? t : mine; v1 = w ? mine : t; }
    } else if (e.k === 'divorce') { t = x.k === 'affair' ? [b.id, 2] : x.k === 'jail' ? [-1, 0] : H('vt') < 0.25 ? [a.id, 0] : H('vt') < 0.5 ? [b.id, 0] : [-1, 0]; v0 = [b.id, 1]; v1 = [a.id, 1]; }
    else { t = H('vt') < 0.4 ? [a.id, 0] : H('vt') < 0.8 ? [b.id, 0] : [-1, 0]; v0 = [b.id, H('v0') < 0.5 ? 1 : 0]; v1 = [a.id, ad(a) && ad(b) && H('v1') < 0.4 ? 2 : 1]; }
    // The one who did it owns up, if they are the honest kind.
    if (hd) hd = null; else if (t[0] === a.id && a.t[TR.honest] > 82) v0 = t; else if (b && t[0] === b.id && b.t[TR.honest] > 82) v1 = t;
    const v = [v0.slice(), v1.slice()]; let tv = v.findIndex((y) => y[0] === t[0] && y[1] === t[1]);
    if (tv < 0) { v.push(t); tv = 2; }
    if (e.k !== 'crash' && !v.some((y) => y[0] < 0)) v.push([-1, 0]);
    x.v = v; x.tv = tv;
    if (e.k === 'fight' && !ST.coarse && e.p >= 0 && ST.isPublic(e.p)) { const ids = ST.atHour(19).by[e.p], w = []; if (ids) for (let i = 0; i < ids.length && w.length < 6; i++) if (e.w.indexOf(ids[i]) < 0) w.push(ids[i]); if (w.length) x.wv = w; }
  });
  // A deer ran out in front of them (x.deer, sim8.js, known only after the wreck is on record): it was nobody's fault.
  ST.verDeer = (e) => { if (e.x.sm) delete e.x.sm; const v = ST.vers(e); if (!v) return; let i = v.findIndex((y) => y[0] < 0); if (i < 0) i = v.push([-1, 0]) - 1; e.x.tv = i; };
  // How somebody tells it: { i: which version, b: whom they blame, s: how big they make it }, or null when they have
  // nothing to say about it. The ones in it hold their own, and whoever saw it the true one. Anyone else holds the version of the side
  // they like; when that says nothing, one of them by a hash, the true one a little more often. Told second-hand it grows by a step (never past 2). Read by the
  // simulation (the names that stick, sim9.js) and the screens. Pure, no dice.
  ST.vers = (e) => (VK[e.k] && e.x && Array.isArray(e.x.v) ? e.x.v : null);
  ST.versionOf = (p, e) => {
    const x = e.x, v = ST.vers(e); if (!v) return null; const out = (i, up) => ({ i: i, b: v[i][0], s: Math.min(2, v[i][1] + up) });
    if (p.id === e.w[0]) return out(0, 0); if (p.id === e.w[1]) return out(1, 0); if ((x.wv && x.wv.indexOf(p.id) >= 0) || x.mch === p.id) return out(x.tv, 0);
    const T = ST.T, a = T.P[e.w[0]], b = e.w.length > 1 ? T.P[e.w[1]] : null, da = ST.aff(p, a), db = b ? ST.aff(p, b) : 0, was = p.b < e.d - 3652 && (p.nat || !(p.arr > e.d)), h = ST.hashK(T.seed, p.id, e.w[0], e.d);
    if (!was && Math.abs(da) < 15 && Math.abs(db) < 15) return null; if (h > 0.6 && Math.abs(da) < 8 && Math.abs(db) < 8) return null;
    const up = !was || h * 7 % 1 < 0.3 ? 1 : 0;
    // (Somebody who believes the story that went round about the two of them holds the one it names to blame.)
    if (e.k === 'divorce' && x.k === 'affair') for (let i = 0, L = p.kn; L && i < L.length; i++) { const r = T.R[L[i]]; if (r && r.k === 'affair' && r.ab.indexOf(e.w[1]) >= 0 && !(r.no && r.no[p.id]) && r.born <= e.d) return out(x.tv, 0); }
    if (e.k === 'crash') return x.drunk ? out(da > 45 ? 0 : 1, 0) : out(da > 25 ? 0 : da < -8 || h < 0.18 ? 1 : h < 0.45 ? x.tv : v.length - 1, up);
    return out(da - db > 12 ? 0 : db - da > 12 ? 1 : h < 0.13 ? 0 : h < 0.26 ? 1 : h < 0.48 ? x.tv : v.length - 1, up);
  };
  // How many hold each version today: [n of the first, n of the second, ...], among everyone here of fourteen or more.
  ST.heldBy = (e) => {
    const T = ST.T, v = ST.vers(e), n = v ? v.map(() => 0) : null; if (!n) return null;
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.aw || T.day - p.b < 5113) continue; const o = ST.versionOf(p, e); if (o) n[o.i]++; } return n;
  };
  // Whom most of the town blames for it: an id, -1 for nobody, or null when there are no versions.
  ST.blamed = (e) => { const n = ST.heldBy(e); if (!n) return null; const by = {}; let best = -1, top = 0; for (let i = 0; i < n.length; i++) { const b = e.x.v[i][0]; by[b] = (by[b] || 0) + n[i]; if (by[b] > top) { top = by[b]; best = b; } } return best; };

  // ---------- words that stick (S17-B, D28) ----------
  // T.qt, QTMAX at most: [who said it, the line (D.QUOTE's code), what it is about ([an id, a place or a council question], or
  // []), the day, the event it was said at (held), how many heard it, kind, the day it is checked]. kind: sharp (an argument
  // that got personal), promise (a candidate's), praise (on somebody's last day) or pred. The last field: 0 nothing to check,
  // -1 it came true, -2 it didn't.
  // They come back word for word: in an argument between the same families (dragIn, above), at candidates' night (sim9.js), at a
  // funeral (close.js Z.speech), and when the day comes: 'predcheck'.
  const QTMAX = 160, SHARPY = 25 * 365.25;
  const quote = ST.qtAdd = (p, code, args, e, heard, kind, check) => {
    const T = ST.T; if (!T.qt || !p || !okE(T, e)) return null; const q = [p.id, code, args, ST.C.day, e, heard, kind, check || 0]; T.qt.push(q);
    if (kind === 'sharp') ST.keepTo(e, ST.C.day + Math.round(SHARPY) + 400); else X.hold(e);
    // (Over the top: a settled one goes first, then sharp words, then praise, the oldest of them.)
    while (T.qt.length > QTMAX) { let i = T.qt.findIndex((x) => x[7] < 0); if (i < 0) i = T.qt.findIndex((x) => x[6] === 'sharp'); if (i < 0) i = T.qt.findIndex((x) => x[6] === 'praise'); T.qt.splice(i < 0 ? 0 : i, 1); }
    return q;
  };
  // A sharp line sticks when somebody else heard it: nine in ten of them do.
  const stick = (T, p, q, e) => {
    if (!T.qt || !(e.x.sd >= 0 && e.x.sd < 9) || e.x.sd === 6 || age(p) < 18 || age(q) < 18 || ST.hashK(T.seed, p.id, q.id, ST.C.day, 'stick') > 0.9) return;
    let n = 2 + Math.floor(ST.hashK(T.seed, p.id, ST.C.day, 'heard') * 8);
    if (!ST.coarse) { if (!(e.p >= 0)) return; if (!ST.isPublic(e.p)) { const h = p.hh === q.hh && HH(p) && HH(p).pl === e.p ? HH(p).m.filter((id) => id !== p.id && id !== q.id && age(P(id)) >= 5).length : 0; if (h) quote(p, 's' + e.x.sd, [], e.i, h, 'sharp', 0); return; } /* (at home: whoever else lives there) */ if (ST.ATHOURS.indexOf(e.h) >= 0) { const ids = ST.atHour(e.h).by[e.p]; n = ids ? ids.filter((id) => id !== p.id && id !== q.id).length : 0; } }
    if (n > 0) quote(p, 's' + e.x.sd, [], e.i, n, 'sharp', 0);
  };
  const millOpen = (T) => { const l = T.L[T.millId]; return !!l && !!l.biz && !l.biz.closed && !T.flags.millClosed; };
  // On the way out of the door for the last time: a coworker says something worth keeping, and about one in three of the
  // old hands says what will become of the place.
  const last0 = ST.lastShift; ST.lastShift = (p, re) => {
    const T = ST.T, l = p.job ? T.L[p.job.pl] : null, yrs = p.job ? (ST.C.day - p.job.since) / 365.25 : 0, s = last0(p, re), h = (k) => ST.hashK(T.seed, p.id, ST.C.day, k); if (!T.qt || !l || !l.biz) return s;
    const e = s > 0 ? T.ei[s] : null, n = e ? e.w.length - 1 : 2 + Math.floor(h('n') * 5);
    if (e && h('praise') < 0.75) quote(P(e.w[1]), 'r' + Math.floor(h('pw') * 5), [p.id], s, n, 'praise', 0);
    if (l.own === p.id || yrs < 15 || l.biz.closed || !okE(T, re) || h('pred') > 0.35) return s;
    if (l.k === 'mill') { if (T.qt.filter((q) => q[7] >= 0 && q[6] === 'pred' && (q[1] === 'grand' || q[1] === 'outlast' || q[1] === 'gone')).length < 8) { const c = T.flags.millShaky || T.econ.x < 0.85 ? 'gone' : h('pk') < 0.6 ? 'outlast' : 'grand'; quote(p, c, [], re, n, 'pred', c === 'outlast' ? 0 : ST.C.day + Math.round(D.PREDK[c][0] * 365.25)); } }
    else if (!l.biz.pub) quote(p, 'ten', [l.i], re, n, 'pred', ST.C.day + 3652);
    return s;
  };
  // Settled, one way or the other: a day or two later it is remembered. pr: the Ledger looked it up and printed it. The Ledger
  // is read by the whole town, and somebody who was wrong in print hears about it.
  const settle = (T, q, ok, how, oe, days, pr) => {
    q[7] = ok ? -1 : -2; X.hold(oe); if (!okE(T, q[4])) return;
    const ed = ST.editor && ST.editor(T) && ST.paperLot && ST.paperLot(T);
    ST.todo(ST.C.day + days, 'predcheck', { p: q[0], q: q[1], a: q[2].length ? q[2][0] : null, y: ST.year(q[3]), qe: X.hold(q[4]), oe: oe, ok: ok ? 1 : 0, how: how, pr: pr && ed ? 1 : 0 });
  };
  ST.TODO.predcheck = (t) => {
    const T = ST.T, p = P(t.p); if (!p || !okE(T, t.qe)) return; const l = ST.paperLot ? ST.paperLot(T) : null, x = { q: [t.q, t.a], y: t.y, ok: t.ok, how: t.how }; if (t.pr) x.pr = 1;
    ev('predcheck', [p.id], { m: t.pr ? 3 : 1, p: t.pr && l ? l.i : -1, h: 7, c: t.oe > 0 && t.oe !== t.qe ? [t.qe, t.oe] : [t.qe], x: x, f: t.ok ? 1 : -1 });
    if (!p.d && t.pr && t.how !== 'broke') p.rep = clamp(p.rep + (t.ok ? 2 : -1), -100, 100);
  };
  // The mill or the shop closes for good: everyone who said it would, or never would. The Ledger prints three at most.
  ST.hook('ev', (e) => {
    const T = ST.T; if (!T.qt || (e.k !== 'millclosed' && e.k !== 'closed') || !(e.p >= 0)) { if (T.qt && e.k === 'season' && e.x && ST.hashK(T.seed, e.d, 'bigtalk') < 0.4) { ST.keepTo(e.i, ST.C.day + 30); ST.todo(ST.C.day + 3, 'bigtalk', { ev: e.i }); } return; }
    let n = 0;
    for (let i = T.qt.length - 1; i >= 0; i--) {
      const q = T.qt[i]; if (q[6] !== 'pred' || q[7] < 0 || q[1] === 'team' || (q[1] === 'ten' ? q[2][0] !== e.p : e.k !== 'millclosed')) continue;
      if (q[1] === 'outlast' && P(q[0]).d) { q[7] = -1; continue; }
      n++; if (n <= 3) settle(T, q, q[1] === 'gone', 'closed', e.i, n, 1); else { q[7] = q[1] === 'gone' ? -1 : -2; }
    }
  });
  // "That mill will outlast me." It did.
  ST.hook('die', (p, de) => {
    const T = ST.T; if (!T.qt || !(de > 0)) return;
    for (let i = 0; i < T.qt.length; i++) { const q = T.qt[i]; if (q[0] === p.id && q[1] === 'outlast' && q[7] >= 0 && millOpen(T)) { settle(T, q, true, 'died', de, 6, ST.hashK(T.seed, p.id, 'outlast') < 0.5); return; } }
  });
  // The first of the month: whatever was to be checked by now, and is still open. The coach's big words wait for the season.
  ST.hook('month', () => {
    const T = ST.T, day = ST.C.day; if (!T.qt) return;
    for (let i = 0; i < T.qt.length; i++) {
      const q = T.qt[i]; if (!(q[7] > 0) || q[7] > day || q[6] !== 'pred') continue;
      if (q[1] === 'team') { const y = ST.year(q[3]) + 1, m = T.team && T.team[y]; if (!m) { q[7] = 0; continue; } let o = -1; for (let j = T.E.length - 1; j >= 0 && T.E[j].d > q[3] + 200; j--) { const e = T.E[j]; if ((e.k === 'title' || (e.k === 'season' && !m.title)) && ST.year(e.d) === y) { o = e.i; break; } } settle(T, q, !!m.title, m.title ? 'title' : 'notitle', o, 2, !!m.title || ST.hashK(T.seed, q[0], y) < 0.2); continue; }
      const l = q[1] === 'ten' ? T.L[q[2][0]] : T.L[T.millId]; if (!l || !l.biz || l.biz.closed) { q[7] = 0; continue; }
      settle(T, q, D.PREDK[q[1]][1] === 1, 'open', -1, 2, ST.hashK(T.seed, q[0], q[3], 'print') < 0.4);
    }
  });
  // The coach, or a loud player's father, after the season: "We're going to win it all next year."
  ST.TODO.bigtalk = (t) => {
    const T = ST.T, y = ST.C.y, m = T.team && T.team[y], sch = ST.firstLot('school'); if (!T.qt || !okE(T, t.ev) || !m || m.title || !sch || !sch.biz) return;
    const c = sch.biz.staff.map(P).find((p) => p.job && p.job.role === 'coach'); if (c && here(c) && !c.out) quote(c, 'team', [Math.floor(ST.hashK(T.seed, c.id, y, 'team') * 5)], t.ev, 20 + Math.floor(ST.hashK(T.seed, t.ev ? T.ei[t.ev].d : 0, 'crowd') * 40), 'pred', ST.C.day + 370);
  };
  // What a candidate promised is remembered from the night they were elected.
  const aft0 = X.afterElection; X.afterElection = (e) => {
    aft0(e); const T = ST.T; if (!T.qt) return;
    T.W.forEach((w) => { if (w.k === 'vote' && !w.st && w.ev === e && !T.qt.some((q) => q[0] === w.a && q[6] === 'promise' && q[2][0] === w.x.k && q[7] >= 0)) quote(P(w.a), w.x.dir > 0 ? 'yes' : 'no', [w.x.k], e, 30 + Math.floor(ST.hashK(T.seed, w.a, ST.C.day, 'crowd') * 60), 'promise', w.due > ST.C.day ? w.due : ST.C.day + 800); });
  };
  // And looked up on the night of the vote. Going back on it costs five more, on top of what a broken word costs (sim4.js).
  const vote1 = X.afterVote; X.afterVote = (is, e, ay, pass) => {
    vote1(is, e, ay, pass); const T = ST.T; if (!T.qt) return; let n = 0;
    for (let i = 0; i < T.qt.length; i++) {
      const q = T.qt[i], p = P(q[0]); if (q[6] !== 'promise' || q[7] < 0 || q[2][0] !== is.k || p.d || T.ei[e].w.indexOf(p.id) < 0) continue;
      const ok = (ay.indexOf(p.id) >= 0) === (q[1] === 'yes'); if (!ok) p.rep = clamp(p.rep - 5, -100, 100);
      settle(T, q, ok, ok ? 'kept' : 'broke', e, 2, n === 0 && (!ok || ST.hashK(T.seed, p.id, ST.C.day, 'print') < 0.3)); if (!ok) n++;
    }
  };
  // A word a candidate went back on, the latest: for candidates' night (ST.dredgeRace, sim9.js).
  // Each is asked about once.
  ST.brokeQ = (id) => {
    const Q = ST.T.qt, E = ST.T.E; if (!Q) return null;
    for (let i = Q.length - 1; i >= 0; i--) { const q = Q[i]; if (q[0] !== id || q[6] !== 'promise' || q[7] !== -2 || !okE(ST.T, q[4])) continue; let was = false; for (let j = E.length - 1; j >= 0 && E[j].d > q[3] && !was; j--) was = E[j].k === 'dredged' && !!E[j].x.q && E[j].w[1] === id && E[j].x.q[1] === q[2][0] && E[j].c[0] === q[4]; if (!was) return q; }
    return null;
  };
  // Once a year: what nobody would remember any more.
  ST.hook('year', () => {
    const T = ST.T, day = ST.C.day; if (!T.qt || !T.qt.length) return;
    T.qt = T.qt.filter((q) => { const p = P(q[0]), n = day - q[3], a = q[6] === 'praise' ? P(q[2][0]) : null; return okE(T, q[4]) && !(p.d && day - p.d > 10957) && !(q[6] === 'sharp' && n > SHARPY) && !(a && a.d && day - a.d > 400) && !(q[6] === 'promise' && q[7] >= 0 && n > 2922) && !(q[7] < 0 && n > 9131); });
  });

  // ---------- the best man (S17-B, D41) ----------
  // The groom's best man (x.bm): the brother or friend he likes best, without a roll. He gives the toast, which close.js Z.speech
  // writes. One who has been drinking may say the wrong thing (x.tt: something that is really so: the girl from before or the first wife, x.to; her father who can't stand him, x.to;
  // the arrest, the money, the job he lost, the fight, the truck in the ditch, the time he made a fool of himself, his grades, that he lives with his parents, what he always said he'd have done by now, the cigarettes he quit, or that the best man told him to wait; or, with none of that, he
  // just won't sit down), decided here by the town's dice: 'toast'.
  const wedT = X.onWedding; X.onWedding = (p, q, e) => {
    wedT(p, q, e); const T = ST.T, g = p.sex === 'm' || q.sex !== 'm' ? p : q, br = g === p ? q : p, we = T.ei[e]; if (!we || !we.x) return;
    let bm = null, top = 25; const ks = ST.rkeys(g), sb = ST.sibs(g);
    for (let i = 0; i < ks.length; i++) { const o = P(+ks[i]); if (!o || o === br || o.sex !== 'm' || !here(o) || o.out || o.jail || o.ill || age(o) < 18 || age(o) > 80 || g.pa.indexOf(o.id) >= 0 || g.kids.indexOf(o.id) >= 0) continue; const s = g.r[ks[i]][0] + (sb.indexOf(o.id) >= 0 ? 20 : 0) - Math.abs(o.b - g.b) / 365.25; if (s > top) { top = s; bm = o; } }
    if (!bm) return; we.x.bm = bm.id;
    if (!ch(ST.TEST && ST.TEST.toast || (bm.drink >= 2 ? 0.4 : bm.drink ? 0.12 : 0.03))) return;
    const L = []; let to = -1, hh = HH(g);
    if (age(g) >= 18 && age(br) >= 18) for (let i = T.E.length - 1; i >= 0 && we.d - T.E[i].d < 5478; i--) { const y = T.E[i]; if (y.k === 'dui' && y.w[0] === g.id && L.indexOf('dui') < 0) L.push('dui'); if (to < 0 && y.k === 'breakup' && !y.x.s && y.w.indexOf(g.id) >= 0 && y.w.indexOf(br.id) < 0) { const o = P(y.w[0] === g.id ? y.w[1] : y.w[0]); if (o && y.d - o.b >= 6575 && y.d - g.b >= 6575) { to = o.id; L.push('girl'); } } }
    const ex = P(g.ex.length ? g.ex[g.ex.length - 1] : -1), kin = br.pa.map(P).find((o) => o && !o.d && ST.aff(o, g) < -8), F = (k, y) => { for (let i = T.E.length - 1; i >= 0 && we.d - T.E[i].d < y * 365; i--) { const v = T.E[i]; if (v.k === k && v.w[0] === g.id && !(v.x && v.x.s)) return v; } return null; }, ow = (T.BL || []).some((l) => l.p === g.id && l.why !== 'house') || T.D.some((d) => d.b === g.id && !d.paid);
    if (ex && ex !== br && g.wid !== ex.id) L.push('ex'); if (kin) { L.push('dad'); } if (F('slip', 15)) L.push('slip'); if ((g.st === 'jobless' && age(g) > 19) || F('fired', 8)) L.push('work'); if (F('fight', 12)) L.push('fight'); { const c = F('crash', 12); if (c && !c.x.dead && c.w.length < 2) L.push('truck'); }
    if ((hh && hh.sav < -500) || ow) L.push('debt');
    if (age(g) > 21 && hh && g.pa.some((i) => i >= 0 && !P(i).d && P(i).hh === g.hh && ST.adults(hh)[0] !== g)) L.push('home'); if (br.ex.length && !L.length && P(br.ex[br.ex.length - 1]) !== bm) { L.push('first'); } if (g.dr && !g.dr.ok && age(g) > 23 && g.dr.k !== 'family') L.push('dream'); if (g.quit !== null && g.quit[1] > 1) L.push('smoke'); if (ST.aff(bm, br) < 6 && !L.length) L.push('wait'); if (g.gp != null && g.gp < 2.1 && L.length < 2) L.push('school'); if (g.drink >= 2) L.push('drink'); const tt = L.length ? L[Math.floor(ST.hashK(T.seed, g.id, bm.id, 'toast') * L.length)] : 'long', x = { k: tt }; { const o = tt === 'girl' ? to : tt === 'ex' ? ex.id : tt === 'dad' ? kin.id : tt === 'first' ? br.ex[br.ex.length - 1] : -1; if (o >= 0) x.to = we.x.to = o; } we.x.tt = tt; if (tt === 'dad') ST.bump(kin, bm, -10, -6);
    ev('toast', [bm.id, g.id, br.id], { m: 1, p: we.p, h: Math.min(23, (we.h || 13) + 3), c: [e], x: x, f: -1 });
    const d = tt === 'long' ? -4 : -10; ST.bump1(g, bm, d, -2); ST.bump1(br, bm, d, -3);
  };

  // ======================= S17-C (D30): what a person keeps not saying =======================
  // p.un (null, or two at most): [what, who they haven't told, since, near misses, the event behind it]. What: 'ill' (what the
  // doctor really said), 'baby' (one on the way), 'lost' (a baby he never knew about), 'laid' (out of work), 'debt' (a loan, or
  // the bank's no), 'sorry' (an apology under one roof), 'ring' (bought, and not asked), 'shop' (the shop is losing money),
  // 'smoke' (smoking again, after they said they had quit),
  // 'leave' (the dream of getting out of this town, R14, and a husband or wife who likes it here). Set when somebody learns a thing the
  // one closest to them needs to know, and by their nerve and how far they trust them does not say it. Each week one roll to
  // finally say it: 'toldat' (x: k, n near misses, d days hidden, t the trust it cost, how: 'late' heard it somewhere else
  // first, 'show' it was starting to show, 'job' at work again by then, 'last' in the last weeks; m money spent meanwhile as if
  // nothing had happened). A week it is not said though they had supper together or a talk that day is a near miss. A death
  // ends it: 'nevertold' (x.s 1). Parting ends it without a word.
  const UN = ST.UNK = { ill: [0.85, 0.012], baby: [0.28, 0.07], lost: [1, 0.012], laid: [0.55, 0.035], debt: [1, 0.008], sorry: [0.92, 0.02], ring: [0.3, 0.08], shop: [0.8, 0.02], smoke: [0.85, 0.012], leave: [1, 0.0022] }, UNMAX = 2;
  const unHas = (p, k) => { const a = p.un; if (a !== null) for (let i = 0; i < a.length; i++) if (a[i][0] === k) return a[i]; return null; };
  ST.hides = (p, k) => unHas(p, k) !== null;
  const trustIn = (p, o) => { const r = p.r[o.id]; return r ? r[1] : 0; };
  const holdBack = (p, o, k, f) => ST.ch(clamp(UN[k][0] * f * (0.45 + p.t[TR.nerve] / 100 + (50 - trustIn(p, o)) / 200 + (p.t[TR.trad] - 50) / 400), 0, 0.92));
  const unAdd = (p, k, o, e) => {
    if (!okE(ST.T, e) || p.d || o.d || age(p) < 18 || age(o) < 18 || (p.un !== null && (p.un.length >= UNMAX || unHas(p, k)))) return false;
    X.hold(e); (p.un || (p.un = [])).push([k, o.id, ST.C.day, 0, e]); if (k === 'laid') ST.K(ST.T).at = null; return true;
  };
  const unOff = (p, u) => { p.un = p.un.length > 1 ? p.un.filter((x) => x !== u) : null; if (u[0] === 'laid') ST.K(ST.T).at = null; };
  const mate = (p) => { const s = p.sp >= 0 && !p.sep ? P(p.sp) : null; return s && here(s) && !s.jail && s.hh === p.hh ? s : null; };
  // Out of work, and it isn't said at home. When half the mill goes at once it is harder to hide.
  ST.unLaid = (p, e) => { const s = mate(p); if (!s || p.aw || age(p) > 64) return; const many = ST.T.ei[e] && (ST.T.ei[e].c || []).some((c) => okE(ST.T, c) && ST.T.ei[c].k === 'layoffs'); if (holdBack(p, s, 'laid', many ? 0.55 : 1)) unAdd(p, 'laid', s, e); };
  // It isn't going to get better, and they come home and say the doctor is keeping an eye on it: to a wife or husband, else a grown child.
  ST.unIll = (p, e) => {
    if (age(p) < 18) return; let o = mate(p); if (!o) for (let i = 0; i < p.kids.length && !o; i++) { const k = P(p.kids[i]); if (k && here(k) && !k.jail && age(k) >= 18 && ST.aff(p, k) > 10) o = k; }
    if (o && holdBack(p, o, 'ill', 1)) unAdd(p, 'ill', o, e);
  };
  const BABYT = ['{0} counted the days on the kitchen calendar twice. Then {0e} hung it back up and started supper.', '{0} is going to have a baby. {0E} has told the bathroom mirror, and nobody else.', '{0} bought a pair of yellow booties in Milford and hid them behind the good towels.'];
  ST.unBaby = (mo, fa, pr) => {
    if (age(mo) < 18 || age(fa) < 18 || mate(mo) !== fa || (mo.un !== null && mo.un.length >= UNMAX) || !holdBack(mo, fa, 'baby', pr.tf != null ? 1.5 : 1)) return;
    const T = ST.T, last = mo.kids.length ? P(mo.kids[mo.kids.length - 1]) : null, c = last && okE(T, last.bEv) ? last.bEv : ST.pairWhy(mo, fa); if (!okE(T, c)) return;
    unAdd(mo, 'baby', fa, ev('moment', [mo.id], { m: 1, h: 9 + ST.ri(3), c: [c], x: { t: BABYT[Math.floor(ST.hashK(T.seed, mo.id, ST.C.day, 'baby') * BABYT.length)], c: 'family', s: 1 }, f: 1 }));
  };
  ST.unLost = (p, e) => { const u = unHas(p, 'baby'); if (!u) return; const o = P(u[1]); unOff(p, u); if (o && !o.d) unAdd(p, 'lost', o, e); };
  // An argument under one roof that went too far, and nobody said sorry. (Between two homes it is on the fridge list: sim18.js.)
  ST.unSorry = (p, q, e, L) => {
    if (L.st < 3 || p.hh !== q.hh || L.end === 'back' || age(p) < 18 || age(q) < 18 || !(p.sp === q.id || p.pa.indexOf(q.id) >= 0 || q.pa.indexOf(p.id) >= 0) || ST.aff(p, q) < 10 || ST.aff(q, p) < 10) return;
    const a = L.who === q.id ? q : p, o = a === p ? q : p; if (holdBack(a, o, 'sorry', 1)) unAdd(a, 'sorry', o, e);
  };
  // A ring bought, and carried around. True while there is one, so nobody else asks first.
  const RINGT = ['{0} drove to Milford and came home with a ring in {0h} coat pocket.', '{0} bought a ring. It’s in a coffee can in the garage, under the wood screws.', '{0} has a ring, and a speech, and has practiced the speech on the dog.'];
  ST.unRing = (p, q) => {
    const T = ST.T, C = ST.C; if (ST.hides(p, 'ring') || ST.hides(q, 'ring')) return true;
    const a = p.sex === 'm' || q.sex !== 'm' ? p : q, o = a === p ? q : p, c = ST.pairWhy(a, o); if (!okE(T, c) || age(p) < 18 || age(q) < 18 || (a.un !== null && a.un.length >= UNMAX) || !holdBack(a, o, 'ring', 1)) return false;
    const L = RINGT.slice(0, HH(a) && ST.petsOf && ST.petsOf(HH(a)).some((x) => x.k === 'dog') ? 3 : 2);
    return unAdd(a, 'ring', o, ev('moment', [a.id], { m: 1, h: 17, c: [c], x: { t: L[Math.floor(ST.hashK(T.seed, a.id, C.day, 'ring') * L.length)], c: 'love', s: 1 }, f: 1 }));
  };
  // A loan somebody asked for on the quiet, or the bank's no.
  ST.hook('ev', (e) => {
    if (e.k === 'askedmoney') { const p = P(e.w[1]), s = e.x.amt && p && here(p) ? mate(p) : null; if (s && e.w[0] !== s.id && holdBack(p, s, 'debt', 1)) unAdd(p, 'debt', s, e.i); return; } // (asked somebody in the family for it)
    if (e.k !== 'loan' && e.k !== 'loandenied') return; if (e.k === 'loan' ? !(e.x && e.x.s) : e.x.for === 'house') return;
    const p = P(e.w[e.k === 'loan' ? 1 : 0]), s = p && here(p) ? mate(p) : null; if (s && e.w.indexOf(s.id) < 0 && holdBack(p, s, 'debt', 1)) unAdd(p, 'debt', s, e.i);
  });
  // A shop that left its owner nothing for a month, and cigarettes again.
  ST.hook('ev', (e) => {
    if (e.k !== 'tooknothing' && e.k !== 'smokedagain') return; const p = P(e.w[0]), s = p && here(p) ? mate(p) : null, k = e.k === 'smokedagain' ? 'smoke' : 'shop';
    if (s && (k === 'shop' ? !(s.job && s.job.pl === e.p) : !ST.smokes(s)) && holdBack(p, s, k, 1)) unAdd(p, k, s, e.i);
  });
  // Somebody who has wanted out of here since they were eighteen, and has never said so at home. Once in a life.
  const LEAVET = ['{0} keeps a road map under the seat, and has never said why.', '{0} read the want ads from a city paper on lunch break, and put the paper in the trash before supper.', '{0} sat in the car at the county line for ten minutes, and turned around.'];
  const unLeave = (T, C, p) => {
    const s = mate(p); if (!s || age(p) > 60 || (s.dr && s.dr.k === 'leave' && !s.dr.ok)) return; const h = HH(p), c = okE(T, p.dr.ev) ? p.dr.ev : ST.cameBy(T, h, T.L[h.pl]); if (!okE(T, c)) return;
    for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === 'toldat' && T.E[i].w[0] === p.id && T.E[i].x.k === 'leave') return;
    if (holdBack(p, s, 'leave', 1)) unAdd(p, 'leave', s, ev('moment', [p.id], { m: 1, h: 12, c: [c], x: { t: LEAVET[Math.floor(ST.hashK(T.seed, p.id, C.day, 'leave') * LEAVET.length)], c: 'family', s: 1 }, f: 0 }));
  };
  // It comes out. Trust falls by one for every two weeks it was hidden, thirty at most; an apology or a ring costs none.
  const tell = (p, u, how) => {
    const T = ST.T, C = ST.C, o = P(u[1]), k = u[0], d = C.day - u[2], free = k === 'sorry' || k === 'ring' || k === 'leave', t = free ? 0 : Math.min(30, Math.floor(d / 14)), x = { k: k, n: u[3], d: d, t: t }; if (how) x.how = how; if (k === 'lost') x.s = 1;
    const m = k === 'laid' && d > 30 ? Math.round(d / 30.44) * 120 : 0; X.hold(u[4]); if (m) x.m = m;
    const e = ev('toldat', [p.id, o.id], { m: 2, h: 18 + Math.floor(ST.hashK(T.seed, p.id, C.day, 'toldh') * 5), p: p.hh === o.hh && HH(p) ? HH(p).pl : -1, c: [X.hold(u[4])], x: x, f: free ? 2 : k === 'baby' ? 2 : -1 }); unOff(p, u);
    if (t) ST.bump1(o, p, how === 'late' ? -4 : 0, -t); if (k === 'sorry') { ST.speakAgain(p, o); ST.bump(p, o, 8, 6); } if (m) { ST.bump1(o, p, -6, 0); const h = HH(p); if (h) h.ten = Math.min(100, h.ten + 6); }
    p.sx = Math.max(0, p.sx - 12); if (k !== 'sorry') ST.mem(o, e, free || k === 'baby' ? 2 : -2);
    if (k === 'ring') ST.engage(p, o, { c: e });
    return e;
  };
  // She is starting to show, and he can count; and somebody in the last weeks.
  ST.unShow = (p) => { const u = unHas(p, 'baby'); if (u && here(P(u[1]))) tell(p, u, 'show'); else if (u) unOff(p, u); };
  ST.unLast = (p) => { const u = unHas(p, 'ill'); if (u && here(P(u[1])) && ST.ch(clamp(0.6 - p.t[TR.nerve] / 200 + trustIn(p, P(u[1])) / 400, 0.1, 0.8))) tell(p, u, 'last'); };
  // Were the two of them home for supper that weekday, or did they talk that day?
  const supHome = (T, p, dow) => !(p.job && ST.jobBusy(T, p, dow, 18)) && !p.out;
  const chance2 = (T, p, o) => {
    if (p.hh === o.hh && supHome(T, p, ST.C.dow) && supHome(T, o, ST.C.dow)) return true; const tk = T.tk;
    if (!ST.coarse && tk) for (let i = tk.length - 1; i >= 0 && tk[i][0] >= T.day - 1; i--) if (tk[i][0] === T.day && ((tk[i][3] === p.id && tk[i][4] === o.id) || (tk[i][3] === o.id && tk[i][4] === p.id))) return true;
    return false;
  };
  // The shop has been paying again for a while, or it is shut or somebody else's: there is nothing left to say.
  const shopFine = (T, p, u, d) => { const l = T.L[T.ei[u[4]].p]; return !l || !l.biz || l.biz.closed || l.own !== p.id || d > 1500 || (d > 150 && l.biz.dw > 0 && l.biz.cash > 4000); };
  const unWeek = (T, C, p) => {
    for (let i = p.un.length - 1; i >= 0; i--) {
      const u = p.un[i], k = u[0], o = P(u[1]), d = C.day - u[2]; if (d < 5) continue;
      const over = !o || o.d || !okE(T, u[4]) || (k === 'ring' ? p.dt !== o.id || p.eng > 0 : k === 'ill' ? !p.ill : k === 'sorry' ? p.hh !== o.hh || d > 400 || p.ns === null && d > 200 && ST.hashK(T.seed, p.id, C.day, 'let') < 0.05 : p.sp !== o.id || !!p.sep) || (k === 'baby' && !p.preg) || (k === 'debt' && d > 1500) || (k === 'leave' && (d > 3650 || !p.dr || p.dr.ok !== 0)) || (k === 'smoke' && (d > 1500 || !ST.smokes(p))) || (k === 'shop' && shopFine(T, p, u, d)) || (k === 'lost' && d > 3700);
      if (over) { unOff(p, u); if (p.un === null) return; continue; }
      if (!here(o) || o.jail || p.jail || p.out || o.out) continue;
      if (k === 'laid' && p.st !== 'jobless') { if (!p.job && p.st !== 'commute') { unOff(p, u); if (p.un === null) return; continue; } if (ST.ch(0.4)) { tell(p, u, 'job'); if (p.un === null) return; continue; } }
      else if (k === 'laid' && d > 14 && ST.ch(0.025 + o.t[TR.nosy] / 2500)) { tell(p, u, 'late'); if (p.un === null) return; continue; }
      if (ST.ch(clamp(UN[k][1] * (1.5 - p.t[TR.nerve] / 80 + trustIn(p, o) / 150), UN[k][1] * 0.25, 0.5))) { tell(p, u, ''); if (p.un === null) return; continue; }
      if (k === 'smoke' && ST.ch(0.003 + o.t[TR.nosy] / 12000)) { tell(p, u, 'show'); if (p.un === null) return; continue; } // (it is in the curtains)
      if (chance2(T, p, o)) u[3]++;
    }
  };
  // Somebody dies, and it was never said: they never told, or the other one never got to hear it.
  ST.hook('die', (p, de) => {
    const T = ST.T, never = (q, o, u) => {
      const e = ev('nevertold', [q.id, o.id], { m: 2, c: [X.hold(u[4]), de], x: { k: u[0], n: u[3], d: ST.C.day - u[2], s: 1 }, f: -2 }); X.hold(e);
      if (!q.d) { ST.regretOf(q, 'untold', e, o.id); ST.mem(q, e, -3); q.sx = Math.min(100, (q.sx || 0) + 10); }
    };
    if (p.un !== null) { const L = p.un; p.un = null; if (de > 0 && okE(T, de)) L.forEach((u) => { const o = P(u[1]); if (o && here(o) && okE(T, u[4]) && u[0] !== 'debt') never(p, o, u); }); }
    for (let i = 0; i < T.live.length; i++) { const q = T.P[T.live[i]]; if (q.un === null || q === p || q.d) continue; const u = q.un.find((x) => x[1] === p.id); if (!u) continue; unOff(q, u); if (de > 0 && okE(T, de) && here(q) && okE(T, u[4])) never(q, p, u); }
  });

  // ---------- who is home for supper (S17-C, D27) ----------
  // Under one roof but hardly ever at one table: two shifts, a teenager out every night. ST.supNights is how many nights of
  // the week the two of them are both home at six (their hours at work, and what they do at that hour every week). Fewer than
  // two, and a husband and wife, or a parent and a teenager, cool a little: h.sup [since, the two of them]; from a year on,
  // one point of warmth every five weeks, down to where people simply get along. No dice.
  const usualAt6 = (p, dow) => { const rt = p.rt; if (rt) for (let i = 0; i < rt.length; i++) if ((rt[i][2] === 17 || rt[i][2] === 18) && (rt[i][1] >> dow) & 1) return true; return false; };
  ST.supNights = (p, o) => { const T = ST.T; let n = 0; for (let d = 0; d < 7; d++) if (supHome(T, p, d) && supHome(T, o, d) && !usualAt6(p, d) && !usualAt6(o, d)) n++; return n; };
  // The same question with only the answer that matters: under two nights a week?
  const supFew = (T, p, o) => { let n = 0; for (let d = 0; d < 7; d++) if (supHome(T, p, d) && supHome(T, o, d) && !usualAt6(p, d) && !usualAt6(o, d) && ++n === 2) return false; return true; };
  ST.supPairs = (h) => {
    const T = ST.T, out = [], m = h.m; for (let i = 0; i < m.length; i++) { const p = T.P[m[i]]; if (p.sp > p.id && T.P[p.sp].hh === p.hh && !p.sep) out.push([p, T.P[p.sp]]); const a = age(p); if (a >= 13 && a < 18) for (let j = 0; j < 2; j++) { const q = p.pa[j] >= 0 ? T.P[p.pa[j]] : null; if (q && q.hh === p.hh) out.push([q, p]); } }
    return out;
  };
  const supWeek = (T, C, h) => {
    const L = ST.supPairs(h); let b = null; for (let i = 0; i < L.length && !b; i++) if (supFew(T, L[i][0], L[i][1])) b = L[i];
    if (!b) { if (h.sup !== undefined) ST.kdel(h, 'sup'); return; }
    if (h.sup === undefined || h.sup[1] !== b[0].id || h.sup[2] !== b[1].id) { ST.kset(h, 'sup').sup = [C.day, b[0].id, b[1].id]; return; }
    if (C.day - h.sup[0] < 365 || (((C.day / 7) | 0) + h.i) % 5) return;
    const dn = C.far ? -2 : -1; if (ST.aff(b[0], b[1]) > 20) ST.bump1(b[0], b[1], dn, 0); if (ST.aff(b[1], b[0]) > 20) ST.bump1(b[1], b[0], dn, 0);
  };
  ST.hook('week', (p) => {
    if (p.un !== null) unWeek(ST.T, ST.C, p); else if (p.dr !== null && p.dr.k === 'leave' && !p.dr.ok && p.sp >= 0 && ch(0.008)) unLeave(ST.T, ST.C, p);
    if (p.hh < 0 || age(p) < 18) return; const T = ST.T, h = T.H[p.hh]; if (h.m.length < 2) return;
    if (ST.coarse && (((ST.C.day / 7) | 0) + h.i) % (ST.C.far ? 10 : 5)) return; // (long ago only every fifth week: the hours of two jobs don't change that often)
    for (let i = 0; i < h.m.length; i++) { const q = T.P[h.m[i]]; if (q === p) break; if (age(q) >= 18) return; } // (asked once a home, by its first grown-up)
    supWeek(T, ST.C, h);
  });

  // ---------- old saves (T.v 18) ----------
  // Records begin with the first day played on this version.
  // (What people think of the open questions, p.vw, is filled in at the next first of the month, as in a new town.)
  const init18 = X.init; X.init = (T) => { init18(T); T.tk = []; T.mc = []; ST.kset(T, 'say').say = []; ST.kset(T, 'qt').qt = []; };
  X.VSTEP[18] = (T) => { if (!T.tk) T.tk = []; if (!T.mc) T.mc = []; };
  // (T.v 23, S17-A: no saying yet, and what people hold against each other is on record from here on. S17-B: nobody is quoted
  // yet, and what happened before has the one version it always had.)
  X.VSTEP[23] = (T) => { if (!T.say) ST.kset(T, 'say').say = []; if (!T.qt) ST.kset(T, 'qt').qt = []; };
  X.VMAX = 18;

  (ST.simLoaded = ST.simLoaded || {}).sim14 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
