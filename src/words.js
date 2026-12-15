// Small Town: words for the Emerald screens (ST.W). Display only: every function reads the town and returns plain data or
// strings. Nothing here rolls the dice, reads the real clock or writes to the town. Variety comes from ST.hash.
// Results are kept in W.cache until the town day changes or another town opens (W.cache.clear() empties it at once).
(function (ST) {
  'use strict';
  const W = ST.W = {};
  const P = (id) => ST.P(id), here = (p) => ST.here(p);
  const PLAIN = { p: (id, label) => { const p = ST.T.P[id]; return label || (p ? ST.full(p) : 'someone'); }, f: (id) => { const p = ST.T.P[id]; return p ? p.fn : 'someone'; } };
  const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());
  const lc = (s) => String(s || '').replace(/^(The|A|An|His|Her|Their)\b/, (c) => c.toLowerCase());
  const NUMW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const numw = (n) => (n < NUMW.length ? NUMW[n] : String(n));
  // The first sentence or two of a text, cut at a sentence end, never mid-word.
  const firstSentences = (t, n, max) => {
    const parts = String(t || '').match(/[^.!?]+[.!?]+(\s|$)/g) || [String(t || '')];
    let out = ''; for (let i = 0; i < parts.length && i < (n || 1); i++) { if (out && (out + parts[i]).length > (max || 200)) break; out += parts[i]; }
    out = out.trim(); if (out.length > (max || 200)) out = out.slice(0, out.lastIndexOf(' ', (max || 200) - 1)) + '…';
    return out;
  };
  W.firstSentences = firstSentences;

  // ---------- the cache ----------
  let cKey = null, cVals = {};
  const townKey = () => { const T = ST.T; if (!T) return ''; return (W.A && W.A.firstKey ? W.A.firstKey() : T.seed + ':' + T.start) + '|' + T.day; };
  W.cache = (key, fn) => {
    const k = townKey(); if (k !== cKey || W.cache.T !== ST.T) { cKey = k; cVals = {}; W.cache.T = ST.T; }
    if (!(key in cVals)) cVals[key] = fn();
    return cVals[key];
  };
  W.cache.clear = () => { cKey = null; cVals = {}; };
  const use = W.use = (A) => { if (A) W.A = A; return A; };

  // ---------- what can be said out loud ----------
  W.hushed = (e) => (ST.hushed ? ST.hushed(e) : !!(e && e.x && e.x.s));
  // Reasons that are not secret, in a form anyone in town could tell you. Hidden: secret events, private drinking,
  // a theft or a wrong conviction someone carries (guilt), a low stretch nobody sees.
  const QUIET = /^(Carries guilt|Has stolen|A low stretch)$/;
  W.publicWhy = (p) => {
    if (!p) return [];
    return ST.whyOf(p).filter((w) => {
      const e = ST.T.ei[w.ev]; if (!e || w.sec || W.hushed(e) || QUIET.test(w.t)) return false;
      if (w.t === 'Drinking hard' && !(ST.drinkPublic && ST.drinkPublic(p.id))) return false;
      return true;
    });
  };
  // Names written as plain words (strips the link marks the screens use).
  W.plainNames = (text) => String(text == null ? '' : text).replace(/\u0001\d+\|([^\u0002]*)\u0002/g, '$1');
  const say = (e) => W.plainNames(ST.text(e, PLAIN));

  // ---------- indexes (built once per town and length, never stored on the town) ----------
  let fxT = null, fxN = -1, fxI = null;
  W.effectsIndex = () => {
    const T = ST.T; if (fxT === T && fxN === T.E.length) return fxI;
    fxT = T; fxN = T.E.length; fxI = {};
    T.E.forEach((e) => { (e.c || []).forEach((c) => { if (c > 0) (fxI[c] = fxI[c] || []).push(e); }); });
    return fxI;
  };
  W.effects = (e) => (e ? W.effectsIndex()[e.i] || [] : []);
  let spT = null, spN = -1, spI = null;
  W.spousesIndex = () => {
    const T = ST.T; if (spT === T && spN === T.P.length + T.live.length * 1e6) return spI;
    spT = T; spN = T.P.length + T.live.length * 1e6; spI = {};
    T.P.forEach((q) => { if (q.wid0 != null && q.d) (spI[q.wid0] = spI[q.wid0] || []).push(q.id); });
    return spI;
  };
  // The same answer as ST.spouses, without a pass over everyone who ever lived.
  W.spouses = (p) => {
    const now = p.sp >= 0 ? [p.sp] : p.d && p.wid0 != null && P(p.wid0) ? [p.wid0] : [], late = [];
    if (p.wid != null && P(p.wid) && now.indexOf(p.wid) < 0) late.push(p.wid);
    (W.spousesIndex()[p.id] || []).forEach((id) => { if (late.indexOf(id) < 0 && now.indexOf(id) < 0) late.push(id); });
    const ex = p.ex.filter((id, i, a) => a.indexOf(id) === i && now.indexOf(id) < 0 && late.indexOf(id) < 0 && P(id));
    return { now: now, late: late.sort((x, y) => P(x).d - P(y).d), ex: ex };
  };

  // ---------- finding people by name (E47) ----------
  // Matches the start of a word: first name, nickname, every surname the person has had, and the birth name.
  // "ward" finds Wendy Ward and Wendy Ward born Vickers, but not Howard.
  const words = (s) => String(s || '').toLowerCase().split(/[^a-z'’]+/).filter(Boolean);
  W.match = (p, q) => {
    const qs = words(q); if (!p || !qs.length) return null;
    const trail = ST.nameTrail ? ST.nameTrail(p).map((x) => x.ln) : [p.ln];
    const now = words(p.fn + ' ' + (p.nk || '') + ' ' + p.ln + ' ' + (ST.sfx ? ST.sfx(p) : ''));
    const old = []; trail.concat([p.bn]).forEach((ln) => { words(ln).forEach((w) => { if (now.indexOf(w) < 0 && old.indexOf(w) < 0) old.push(w); }); });
    let via = '';
    for (let i = 0; i < qs.length; i++) {
      const w = qs[i];
      if (now.some((t) => t.indexOf(w) === 0)) continue;
      const o = old.find((t) => t.indexOf(w) === 0); if (!o) return null;
      via = (o === String(p.bn || '').toLowerCase() ? 'born ' : 'once ') + cap(o);
    }
    return { via: via };
  };

  // ---------- Roger's face for a piece of news (E3) ----------
  const POSE = { death: 'sad', funeral: 'sad', killing: 'sad', crash: 'sad', millaccident: 'sad', fire: 'sad', diagnosed: 'sad', birth: 'cheer', expecting: 'cheer', title: 'cheer', homecoming: 'cheer',
    wedding: 'blush', engaged: 'blush', dating: 'blush', stayed: 'blush', vote: 'megaphone', seat: 'megaphone', mayor: 'megaphone', announce: 'megaphone', election: 'megaphone', budget: 'megaphone', cuts: 'megaphone' };
  W.poseFor = (e) => {
    if (!e) return 'talk';
    if (POSE[e.k]) return POSE[e.k];
    const c = ST.cat(e);
    return c === 'loss' ? 'sad' : c === 'trouble' ? 'squint' : c === 'love' ? 'blush' : c === 'town' && e.m >= 3 ? 'megaphone' : 'talk';
  };

  // ---------- Look at this next (E46) ----------
  W.heroScore = (e, now, fol) => e.m * 3 + (14 - (now.day - e.d)) / 2 + Math.min(4, ST.chain(e, 4).length) + (fol && e.w.some((id) => fol.indexOf(id) >= 0) ? 4 : 0);
  W.heroPicks = (A, n) => {
    use(A); const now = A.now(), T = ST.T, fol = T.follow || [];
    const list = W.cache('hero:' + fol.join(','), () => {
      const scan = (days) => { const out = []; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day - days) break; if (e.m >= 2 && ST.visible(e, now) && ST.printable(e) && !ST.dupe(e)) out.push(e); } return out; };
      let c = scan(30); if (!c.length) c = scan(120);
      return c.map((e) => [W.heroScore(e, now, fol), e]).sort((a, b) => b[0] - a[0] || b[1].i - a[1].i).map((x) => x[1]);
    });
    return list.slice(0, n || 3);
  };

  // ---------- the town's own line under the clock ----------
  W.townLine = (now) => W.cache('townline', () => { const d = ST.digest(now, PLAIN).text; return firstSentences(W.plainNames(d), 1, 120) || ST.townMood(now).word; });

  // ---------- how time is running (E16) ----------
  W.speedWord = (A) => (A.S.paused ? 'Paused' : (A.S.speed || 1) > 1 ? 'Fast' : 'Live');

  // ---------- public roles (E15, stage 1 has the council) ----------
  W.roles = (p) => {
    const c = ST.T.council || {}, out = []; if (!p || !here(p)) return out;
    if (c.mayor === p.id) out.push('Mayor'); else if ((c.seats || []).indexOf(p.id) >= 0) out.push('Council');
    return out;
  };

  // ---------- open cases and elections (E52 b, c) ----------
  W.caseCount = () => (ST.T.cases || []).filter((c) => c.st === 'open' || c.st === 'trial').length;
  // The sim holds an election in even years, in November, on the Tuesday from the 2nd to the 8th (sim3.js calendar()).
  W.isElectionDay = (day) => { const c = ST.ymd(day); return c.y % 2 === 0 && c.m === 10 && c.dow === 2 && c.d >= 2 && c.d <= 8; };
  W.nextElection = (now) => {
    const y0 = ST.ymd(now.day).y;
    for (let y = y0; y <= y0 + 3; y++) {
      if (y % 2) continue;
      for (let d = 2; d <= 8; d++) { const day = ST.dnum(y, 10, d); if (ST.ymd(day).dow === 2 && day >= now.day) return { day: day, days: day - now.day }; }
    }
    return null;
  };
  W.electionLine = (now) => {
    const T = ST.T, nx = W.nextElection(now), race = T.council && T.council.race;
    if (race && nx && nx.days <= 120) return 'Election ' + (nx.days === 0 ? 'today' : nx.days === 1 ? 'tomorrow' : 'in ' + nx.days + ' days') + ', ' + race.m.filter((id) => P(id)).length + ' running for mayor.';
    for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i]; if (e.k !== 'election' || !ST.visible(e, now)) continue;
      const m = P(e.w[0]); if (!m) break;
      return ST.full(m) + (e.x.changed ? ' won the mayor’s chair in ' : ' kept the mayor’s chair in ') + ST.year(e.d) + (e.x.lose >= 0 ? ', ' + e.x.mv + ' votes to ' + e.x.lv + '.' : ', unopposed.');
    }
    return nx ? 'Next election in ' + ST.year(nx.day) + '.' : '';
  };

  // ---------- right now (E51) ----------
  W.rightNow = (p, now, snap) => {
    const T = ST.T, w = snap && snap.where[p.id];
    if (!w) return { line: p.d ? 'Died in ' + ST.year(p.d) + '.' : p.aw ? 'No longer lives in town.' : '', why: '', ev: 0 };
    const l = w.pl >= 0 ? T.L[w.pl] : null;
    let line = ST.nowLine(p, w);
    if (l && /^at the counter, a regular$/.test(w.act)) line = 'A regular at the counter of ' + ST.plName(l);
    else if (l && w.act !== 'asleep' && !/^At |\bat |\bin /i.test(line) && l.k !== 'home') line += ' at ' + ST.plName(l);
    else if (l && l.k === 'home' && HHof(p) && HHof(p).pl !== l.i && w.act !== 'asleep') line += ' at the ' + ST.hhName(T.H.find((h) => h.pl === l.i) || HHof(p)) + ' house';
    const others = l && l.k !== 'home' ? (snap.at[w.pl] || []).filter((id) => id !== p.id).length : 0;
    if (others === 1) line += ', with one other'; else if (others > 1 && others < 20) line += ', with ' + others + ' others'; else if (others >= 20) line += '. It’s busy';
    line += '.';
    const pw = W.publicWhy(p)[0];
    let why = '', ev = 0;
    if (pw) {
      ev = pw.ev; const e = T.ei[ev], v = ST.hash(p.id, T.day, now.hour);
      // On their own page the person is called by first name, and the lead word is left out when the story already says it.
      const own = { p: (id, label) => (id === p.id ? p.fn : PLAIN.p(id, label)), f: PLAIN.f }, said = W.plainNames(ST.text(e, own));
      const lead = pw.t === 'Grieving' ? (v < 0.5 ? 'Still grieving. ' : 'Grieving. ') : pw.t === 'Sober' ? (/drink|sober|dry/i.test(said) ? '' : 'Sober now. ') : pw.t === 'Separated' ? (/separat/i.test(said) ? '' : 'Separated. ') : pw.t === 'Divorced' ? (/divorc/i.test(said) ? '' : 'Divorced. ') : '';
      why = lead + said;
    }
    return { line: line, why: why, ev: ev };
  };
  const HHof = (p) => (ST.HH ? ST.HH(p) : null);

  // ---------- what Roger says on Today (E2, E4, E8) ----------
  // n = 0 is his main line; each tap moves n on to another true thing about the town. The line changes only on a new
  // town day or a tap, so at fast speeds the bubble does not keep rewriting itself.
  W.nextThing = (A) => {
    use(A); const V = A.V || {};
    if (A.S.paused) return { k: 'pause' };
    if (V.away && !V.awayRead) return { k: 'catch' };
    if (W.meetState(A).nag) return { k: 'meet' };
    const e = W.heroPicks(A, 1)[0]; return e ? { k: 'hero', e: e } : { k: 'quiet' };
  };
  // Meet the town on Today and People (E4). Progress lives in the settings, one entry per town (S.decks).
  // nag: a town founded here whose deck was barely started (under 25 met, not put aside): Roger asks on Today.
  // row: everyone else with people still to meet, including towns from before the deck existed, gets a quiet row.
  // Roger asks only in a town founded here (ask, set on the hello), until 25 are met or the deck is put aside.
  // row: the quiet row on Today (never with Roger asking); list: the row at the top of People (while anyone is left).
  W.meetState = (A) => {
    const pr = ((A.S && A.S.decks) || {})[A.firstKey ? A.firstKey() : ''] || null;
    const N = W.deckOrder(A.now()).cards.length, met = pr ? Math.min(N, W.deckMet(pr)) : 0, left = Math.max(0, N - met);
    const nag = !!pr && !!pr.ask && !pr.done && met < 25 && left > 0;
    return { has: !!pr, met: met, N: N, left: left, nag: nag, row: left > 0 && !nag, list: left > 0 };
  };
  // Which cards of the deck have really been seen: [[from, to], ...] (card numbers, both ends in). A jump skips the
  // cards in between, so nobody is called met who was not. Progress from before this was kept as "the furthest card".
  W.deckSeen = (pr) => (pr && Array.isArray(pr.seen) ? pr.seen : pr && pr.met > 0 ? [[0, pr.met - 1]] : []);
  W.deckMet = (pr) => W.deckSeen(pr).reduce((n, r) => n + r[1] - r[0] + 1, 0);
  W.deckSeenAll = (seen, a, b) => seen.some((r) => r[0] <= a && r[1] >= b);
  W.deckSee = (seen, i) => {
    const out = seen.map((r) => r.slice()).concat([[i, i]]).sort((x, y) => x[0] - y[0]), m = [];
    out.forEach((r) => { const l = m[m.length - 1]; if (l && r[0] <= l[1] + 1) l[1] = Math.max(l[1], r[1]); else m.push(r); });
    return m;
  };
  W.rogerLine = (A, n) => {
    use(A); n = n || 0; const now = A.now(), T = ST.T, V = A.V || {};
    if (A.S.paused) return { text: 'Town’s on pause. Tap me to wake it up.', pose: 'sleep', act: 'roger', arg: 'wake', label: 'Wake it up' };
    if (n === 0) {
      const nt = W.nextThing(A);
      if (nt.k === 'meet') {
        const m = W.meetState(A);
        return m.met ? { text: 'You’ve met ' + m.met + ' of them. ' + m.left + ' still to go. Shall we carry on?', pose: 'wave', act: 'meet', arg: 'all', label: 'Carry on' }
          : { text: m.N + ' people live here, and you haven’t met them yet. I can introduce you.', pose: 'wave', act: 'meet', arg: 'top', label: 'Meet the town' };
      }
      if (nt.k === 'catch' && ST.UI && ST.UI.awayEvents) {
        const evs = ST.UI.awayEvents(A).filter((e) => !W.hushed(e)), top = evs.find((e) => e.m >= 2);
        const t = firstSentences(W.plainNames(ST.awayStory(evs, V.away, PLAIN)), 2, 170);
        return { text: t, pose: top ? W.poseFor(top) : 'wave', act: 'wheel', arg: 'catch', label: 'See what happened' };
      }
      return W.cache('roger0', () => {
        const today = T.E.filter((e) => e.d === now.day && e.m >= 2 && ST.visible(e, now) && ST.printable(e)).sort((a, b) => b.m - a.m || b.h - a.h);
        if (today.length) {
          const lead = today.length === 1 ? 'One thing made the paper today.' : numw(today.length) + ' things made the paper today.';
          return { text: firstSentences(lead + ' ' + say(today[0]), 2, 170), pose: W.poseFor(today[0]), act: 'event', arg: today[0].i, label: 'Read it' };
        }
        const e = nt.e;
        if (e) return { text: firstSentences(say(e), 2, 160), pose: W.poseFor(e), act: 'event', arg: e.i, label: 'Read what happened' };
        const m = ST.townMood(now);
        return { text: 'The town feels ' + m.word.toLowerCase() + ' today.' + (m.why && !W.hushed(m.why) ? ' ' + firstSentences(say(m.why), 1, 120) : ''), pose: 'talk', act: m.why ? 'event' : null, arg: m.why ? m.why.i : null, label: m.why ? 'Why' : '' };
      });
    }
    return W.cache('roger:' + n, () => {
      const lines = [];
      const otd = ST.onThisDay(now);
      if (otd && !W.hushed(otd)) lines.push({ text: 'On this day in ' + ST.year(otd.d) + ': ' + firstSentences(say(otd), 1, 140), pose: W.poseFor(otd), act: 'event', arg: otd.i, label: 'Read it' });
      ST.doors(now).filter((d) => !d.sec).forEach((d) => lines.push({ text: d.lbl + ': ' + W.plainNames(d.t), pose: 'talk', act: d.act[0], arg: d.act[1], label: 'Show me' }));
      (ST.records() || []).forEach((r) => lines.push({ text: r[0] + ': ' + r[1] + '.', pose: 'cheer', act: r[2] >= 0 ? 'person' : 'go', arg: r[2] >= 0 ? r[2] : 'records', label: r[2] >= 0 ? 'Who?' : 'Records' }));
      (T.lore || []).forEach((l) => { const e = T.ei[l.ev], t = e && !W.hushed(e) ? ST.loreLine(l) : ''; if (t) lines.push({ text: 'People still say: “' + t + '”', pose: 'talk', act: 'event', arg: e.i, label: 'The real story' }); });
      ST.comingUp(now, 7).filter((x) => !x.sec).forEach((x) => lines.push({ text: 'Coming up ' + (ST.whenWord ? ST.whenWord(x.d - now.day, x.d) : ST.dateStr(x.d)).toLowerCase() + ': ' + W.plainNames(x.t), pose: 'point', act: 'go', arg: 'coming', label: 'Coming up' }));
      if (!lines.length) return { text: 'Quiet day. Small towns have them.', pose: 'talk', act: null, arg: null, label: '' };
      return lines[Math.floor(ST.hash(T.day, n, T.seed) * lines.length)];
    });
  };

  // ---------- everything only you know, as one flat list (stage 1 helper, grouped in stage 3) ----------
  W.secretList = (now) => W.cache('secrets:' + now.hour, () => {
    const T = ST.T, S = ST.secrets(now), out = [];
    const add = (key, id, other, cat, text, w) => { if (id == null || !P(id) || !here(P(id))) return; out.push({ key: key, id: id, other: other != null && other >= 0 && P(other) ? other : -1, cat: cat, text: text, w: w }); };
    S.rumors.forEach((r) => {
      if (r.k === 'drinking' && r.ab.every((id) => P(id).drink < 2)) return;
      const kn = Object.keys(r.kn).map(Number).filter((id) => P(id) && here(P(id)) && r.ab.indexOf(id) < 0).length;
      const t = W.plainNames(ST.rumorText(r, 0, PLAIN)) + '. ' + (kn === 0 ? 'Nobody else knows.' : kn === 1 ? 'One other person knows.' : kn >= 20 ? 'Plenty of people have heard.' : kn + ' others know.');
      const cat = r.k === 'affair' ? 'affair' : r.k === 'debt' ? 'money' : r.k === 'drinking' ? 'health' : r.k === 'theft' || r.k === 'jail' || r.k === 'arson' ? 'crime' : 'family';
      add('r' + r.i, r.ab[0], r.ab[1], cat, t, r.k === 'affair' ? 5 : 3);
    });
    S.cases.forEach((c) => add('c' + c.i, c.cu, c.wrong ? c.def : -1, 'crime', 'Did the ' + ST.CASEWORD[c.k] + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : '') + ' in ' + ST.year(c.d) + (c.wrong && P(c.def) ? '. ' + ST.full(P(c.def)) + ' was convicted instead.' : c.st === 'cold' ? '. The case went cold.' : '. Nobody knows.'), 5));
    S.babies.forEach((p) => add('b' + p.id, p.id, p.sp, 'family', 'Expecting a baby, due in ' + ST.MON[ST.ymd(p.preg.due).m] + '. Has not told anyone.', 4));
    S.wills.forEach((p) => add('w' + p.id, p.id, p.will.m, 'money', 'Has a will that leaves most to ' + ST.full(P(p.will.m)) + (p.will.c.length ? ', and cuts out ' + ST.list(p.will.c.filter((id) => P(id)).map((id) => ST.full(P(id)))) : '') + '.', p.will.c.length ? 3 : 2));
    S.loans.forEach((d) => add('l' + (T.D || []).indexOf(d), d.b, d.a, 'money', 'Owes ' + ST.full(P(d.a)) + ' $' + ST.num(d.amt) + ' since ' + ST.year(d.d) + '. Nobody else knows.', 2));
    S.favs.forEach((p) => add('f' + p.id, p.id, p.fav, 'family', 'Has a favorite child: ' + P(p.fav).fn + '.', 1));
    S.low.forEach((p) => add('o' + p.id, p.id, -1, 'health', 'Having a bad time of it, quietly, and keeping away from people.', 2));
    return out;
  });

  // ---------- how much is going on in a life, from public facts only (unless full) ----------
  const watchMap = () => W.cache('watch', () => { const m = {}; ST.whoToWatch(W.A ? W.A.now() : { day: ST.T.day, hour: 12 }, 12).forEach((w) => { if (!w.sec) m[w.id] = 1; }); return m; });
  const threadMap = () => W.cache('threadScore', () => { const m = {}; ST.threads(W.A ? W.A.now() : { day: ST.T.day, hour: 12 }).forEach((t) => { if (t.sec || /^(rumor|will|baby)$/.test(t.kind)) return; String(t.key).split(':').slice(1).map(Number).forEach((id) => { m[id] = (m[id] || 0) + 2; }); }); return m; });
  W.interest = (p, full) => {
    const T = ST.T, now = W.A ? W.A.now() : { day: T.day, hour: 12 }, age = ST.age(p, now.day), c = T.council || {};
    const why = full ? ST.whyOf(p).length : W.publicWhy(p).length;
    const feuds = Object.keys(p.r).filter((k) => p.r[k][4] && P(+k) && here(P(+k))).length;
    let rec = 0, n = 0; for (let i = T.E.length - 1; i >= 0 && n < 3; i--) { const e = T.E[i]; if (e.d < now.day - 730) break; if (e.w.indexOf(p.id) >= 0 && e.m >= 2 && ST.visible(e, now) && !W.hushed(e) && !ST.dupe(e)) { rec += e.m; n++; } }
    let sec = 0; if (full) W.secretList(now).forEach((s) => { if (s.id === p.id) sec += s.w; });
    return Math.round(sec * 3 + (threadMap()[p.id] || 0) * 2 + (watchMap()[p.id] ? 6 : 0) + why * 3 + feuds * 3 + rec
      + (p.ill ? 4 : 0) + (p.grief > 0 ? 3 : 0) + (p.drink >= 2 && (full || (ST.drinkPublic && ST.drinkPublic(p.id))) ? 3 : 0) + (p.jail ? 4 : 0) + (c.mayor === p.id ? 8 : 0) + ((c.seats || []).indexOf(p.id) >= 0 ? 3 : 0)
      + (p.job && p.job.role === 'owner' ? 3 : 0) + Math.min(4, p.kids.length) + (p.nk ? 2 : 0) + (age < 5 ? -6 : age < 14 ? -3 : 0) + Math.abs(p.rep) / 15);
  };

  // ======== Stage 2: Meet the town (the deck, the twelve who matter, Roger's lines in the deck) ========
  const nowOf = () => (W.A ? W.A.now() : { day: ST.T.day, hour: 12 });
  const first = (p) => (p.nk && p.nk !== 'Little ' + p.fn ? p.nk : p.fn);
  const she = (p) => (p.sex === 'f' ? 'she' : 'he'), her = (p) => (p.sex === 'f' ? 'her' : 'his'), him = (p) => (p.sex === 'f' ? 'her' : 'him');
  const listAnd = (a) => (a.length <= 1 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const lcw = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const lw = (n) => (n < lcw.length ? lcw[n] : String(n));
  W.first = first;

  // The head of a home: the oldest grown-up living with their spouse, else the oldest grown-up, else the oldest.
  W.hhHead = (h) => {
    const ms = h.m.map(P).filter((p) => p && here(p)), day = ST.T.day;
    const adults = ms.filter((p) => ST.age(p, day) >= 18).sort((a, b) => a.b - b.b || a.id - b.id);
    return adults.filter((p) => p.sp >= 0 && ms.some((q) => q.id === p.sp))[0] || adults[0] || ms.slice().sort((a, b) => a.b - b.b || a.id - b.id)[0] || null;
  };
  // "The Keck home", or "The Roth and Bauer home" when two grown-up surnames live there.
  W.hhName = (h) => {
    const head = h ? W.hhHead(h) : null; if (!head) return 'The ' + (h ? ST.hhName(h) : '') + ' home';
    const names = [head.ln], day = ST.T.day;
    h.m.forEach((id) => { const p = P(id); if (p && here(p) && ST.age(p, day) >= 18 && names.indexOf(p.ln) < 0) names.push(p.ln); });
    return 'The ' + names.slice(0, 2).join(' and ') + ' home';
  };
  W.hhStreet = (h) => { const l = h && h.pl >= 0 ? ST.T.L[h.pl] : null; return l && l.st ? l.st : ''; };

  // Every living person once, home by home: the most interesting homes first (the mayor's home leads), and inside a
  // home the head, their spouse, their children oldest first, then anyone else oldest first.
  // cards: [{ id, h (household index or -1), i (place in the home), n (people in the home), home (index into starts) }]
  // starts: [{ at (first card), h, ids }]. The deck freezes this in V.deck.order when it opens.
  W.deckOrder = (now) => W.cache('deckOrder', () => {
    const T = ST.T, mayor = (T.council || {}).mayor, seen = {};
    const homes = [];
    T.H.forEach((h) => {
      if (h.gone) return;
      const ms = h.m.map(P).filter((p) => p && here(p) && T.live.indexOf(p.id) >= 0 && !seen[p.id]); if (!ms.length) return;
      ms.forEach((p) => { seen[p.id] = 1; });
      let mx = -1e9; ms.forEach((p) => { mx = Math.max(mx, W.interest(p, true)); });
      homes.push({ h: h, ms: ms, score: mx + (ms.some((p) => p.id === mayor) ? 100 : 0) });
    });
    // Anyone the town has no home for (it should not happen) still gets a card, one to a "home".
    T.live.forEach((id) => { const p = P(id); if (p && !seen[id]) { seen[id] = 1; homes.push({ h: null, ms: [p], score: W.interest(p, true) }); } });
    homes.sort((a, b) => b.score - a.score || (a.h ? a.h.i : 1e9) - (b.h ? b.h.i : 1e9) || a.ms[0].id - b.ms[0].id);
    const cards = [], starts = [];
    homes.forEach((x) => {
      const head = x.h ? W.hhHead(x.h) : x.ms[0], order = [head], older = (a, b) => a.b - b.b || a.id - b.id;
      const sp = head && head.sp >= 0 ? x.ms.find((p) => p.id === head.sp) : null; if (sp) order.push(sp);
      const kidIds = head.kids.concat(sp ? sp.kids : []);
      x.ms.filter((p) => order.indexOf(p) < 0 && kidIds.indexOf(p.id) >= 0).sort(older).forEach((p) => order.push(p));
      x.ms.filter((p) => order.indexOf(p) < 0).sort(older).forEach((p) => order.push(p));
      const home = starts.length;
      starts.push({ at: cards.length, h: x.h ? x.h.i : -1, ids: order.map((p) => p.id) });
      order.forEach((p, i) => cards.push({ id: p.id, h: x.h ? x.h.i : -1, i: i, n: order.length, home: home }));
    });
    return { cards: cards, starts: starts };
  });

  // The twelve who matter most (E13), from public facts only: the mayor, the council, people in the paper in the last
  // three weeks, who to watch, feuds, the seriously ill, anyone in jail, business owners. Best known first in each group.
  W.whoMatters = (now, n) => W.cache('whoMatters:' + (n || 12), () => {
    n = n || 12; now = now || nowOf();
    const T = ST.T, c = T.council || {}, out = [], ok = (id) => id != null && id >= 0 && P(id) && here(P(id)) && T.live.indexOf(id) >= 0 && out.indexOf(id) < 0;
    const score = {}, sc = (id) => (score[id] != null ? score[id] : (score[id] = W.interest(P(id))));
    const add = (ids) => { ids.filter(ok).filter((id, i, a) => a.indexOf(id) === i).sort((a, b) => sc(b) - sc(a) || a - b).forEach((id) => { if (out.length < n && ok(id)) out.push(id); }); };
    add([c.mayor]);
    add(c.seats || []);
    const news = []; ST.news(now.day - 21, now.day, now, 2).forEach((e) => { if (!W.hushed(e)) e.w.forEach((id) => news.push(id)); }); add(news);
    add(ST.whoToWatch(now, 12).filter((w) => !w.sec).map((w) => w.id));
    add(T.live.filter((id) => { const p = P(id); return Object.keys(p.r).some((k) => p.r[k][4] && P(+k) && here(P(+k))); }));
    add(T.live.filter((id) => P(id).ill)); add(T.live.filter((id) => P(id).jail));
    add(T.live.filter((id) => { const p = P(id); return p.job && p.job.role === 'owner'; }));
    add(T.live.slice());
    return out;
  });
  // Why one of the twelve matters, in Roger's words. Public facts only.
  W.whyMatters = (p, now) => {
    now = now || nowOf(); const T = ST.T, c = T.council || {}, f = first(p), He = cap(she(p));
    if (c.mayor === p.id) return f + ' is the mayor. Keep an eye on ' + him(p) + '.';
    const seat = (c.seats || []).indexOf(p.id);
    if (seat >= 0) return [f + ' sits on the town council. Votes there change everyone’s week.', f + ' is on the council too, and gets a say in what the town spends.', 'Another council seat. When ' + f + ' votes, the whole town feels it.'][seat % 3];
    const news = ST.news(now.day - 21, now.day, now, 2).filter((e) => e.w.indexOf(p.id) >= 0 && !W.hushed(e))[0];
    if (news) return 'In the paper lately: ' + firstSentences(say(news), 1, 120);
    const w = ST.whoToWatch(now, 12).find((x) => x.id === p.id && !x.sec); if (w) return f + '. ' + w.why;
    const fk = Object.keys(p.r).find((k) => p.r[k][4] && P(+k) && here(P(+k)));
    if (fk) { const o = P(+fk), e = T.ei[p.r[fk][4]]; return f + ' and ' + ST.full(o) + ' are at odds' + (e ? ', since ' + ST.year(e.d) : '') + '.'; }
    if (p.ill) return f + ' is seriously ill. People are rallying round.';
    if (p.jail) return f + ' is in jail.';
    if (p.job && p.job.role === 'owner') return f + ' owns ' + ST.plName(T.L[p.job.pl]) + '. Half the town shops there.';
    const pw = W.publicWhy(p)[0]; if (pw) return He + '’s ' + pw.t.toLowerCase() + '. Everyone knows it.';
    return f + ' is known all over town.';
  };

  // The family line on a deck card: "Married to Betty · Mom to Jeff and Sue", with up to three faces (E14 lite).
  W.famParts = (p) => {
    const out = [], ids = [], day = ST.T.day;
    const sp = p.sp >= 0 ? P(p.sp) : null;
    if (sp) { out.push('Married to ' + (here(sp) ? first(sp) : ST.full(sp)) + (sp.jail ? ', in jail' : !here(sp) ? ', who lives away' : '') + (p.sep ? ', separated' : '')); if (here(sp)) ids.push(sp.id); }
    const kids = p.kids.map(P).filter((k) => k && here(k));
    if (kids.length) {
      const names = kids.sort((a, b) => a.b - b.b).map(first);
      const shown = names.length > 3 ? names.slice(0, 2).concat([lw(names.length - 2) + ' more']) : names;
      out.push((p.sex === 'f' ? 'Mom' : 'Dad') + ' to ' + listAnd(shown));
      kids.slice(0, 3).forEach((k) => ids.push(k.id));
    }
    if (!sp && !kids.length) {
      const pa = p.pa.filter((id) => id >= 0 && P(id)).map(P);
      if (pa.length) {
        const same = pa.length === 2 && pa[0].ln === pa[1].ln && here(pa[0]) && here(pa[1]);
        const nm = pa.map((q, i) => (here(q) ? (same && i === 1 ? first(q) + ' ' + q.ln : first(q)) : 'the late ' + ST.full(q)));
        out.push((p.sex === 'f' ? 'Daughter' : 'Son') + ' of ' + (same ? first(pa[0]) + ' and ' + nm[1] : listAnd(nm)));
        pa.forEach((q) => { if (here(q)) ids.push(q.id); });
      }
    }
    if (!out.length) out.push(ST.age(p, day) >= 18 ? 'No family left in town' : 'Living with family');
    return { text: out.join(' · '), ids: ids.slice(0, 3) };
  };

  // For the very young, a line instead of traits.
  W.littleLine = (p) => { const a = ST.age(p, ST.T.day); return a < 1 ? 'Eats, sleeps and keeps the house up at night.' : a < 3 ? 'Into everything, and walking into most of it.' : 'Asks why about everything.'; };
  // How a baby's age reads: days, then months, then years.
  W.ageParts = (p, day) => {
    day = day == null ? ST.T.day : day; const d = day - p.b, a = ST.age(p, day);
    if (a >= 1) return { n: String(a), u: a === 1 ? 'year old' : 'years old' };
    if (d < 60) return { n: String(Math.max(0, d)), u: d === 1 ? 'day old' : 'days old' };
    const m = Math.floor(d / 30.44); return { n: String(m), u: 'months old' };
  };

  // A quote, unless it was heard lately (seen: quote → true). ST.quote's lines repeat across the town.
  W.quoteFor = (p, seen) => { const q = ST.quote(p); if (!q) return ''; const k = q.replace(/^Hm\. /, ''); return seen && seen[k] ? '' : q; };
  // Quotes for a whole deck: never twice in one home, nor twice within 30 cards.
  W.deckQuotes = (cards) => W.cache('deckQuotes:' + cards.length + ':' + (cards[0] ? cards[0].id : ''), () => {
    const out = {}, last = {}, inHome = {};
    cards.forEach((c, k) => {
      const p = P(c.id), q = p ? ST.quote(p) : ''; if (!q) return;
      const key = q.replace(/^Hm\. /, ''), hk = c.h + '|' + key;
      if (inHome[hk] || (last[key] != null && k - last[key] < 30)) return;
      inHome[hk] = 1; last[key] = k; out[c.id] = q;
    });
    return out;
  });

  // Roger points out how people are linked (E6): someone met a few cards ago is family of this one.
  // recent: ids met just before this card, nearest first. People from the same home are left out (the family line says it).
  W.linkLine = (p, recent, now) => {
    now = now || nowOf(); recent = recent || [];
    const d = now.day - p.b, baby = d >= 0 && d < 60 ? (d === 0 ? ' Born today.' : ' Just ' + lw(d) + (d === 1 ? ' day old.' : ' days old.')) : '';
    for (let i = 0; i < Math.min(12, recent.length); i++) {
      const q = P(recent[i]); if (!q || q.id === p.id || (q.hh === p.hh && p.hh >= 0)) continue;
      const lab = ST.relLabel(q, p); if (!/^(Husband|Wife|Ex-husband|Ex-wife|Father|Mother|Son|Daughter|Brother|Sister|Half-brother|Half-sister|Grandfather|Grandmother|Grandson|Granddaughter)/.test(lab)) continue;
      const rel = her(q) + ' ' + lab.toLowerCase().replace(/, separated$/, '');
      // A nickname on its own ("Babe, eight cards ago?") reads as Roger calling you by it: then the full name.
      const qn = first(q) !== q.fn ? first(q) + ' ' + q.ln : first(q);
      return (i === 0 ? 'That was ' + qn + '. This is ' : qn + ', ' + lw(i + 1) + ' cards ago? This is ') + rel + ', ' + first(p) + '.' + baby;
    }
    return baby ? first(p) + '.' + baby : '';
  };

  // What Roger says on a card of the deck: { text, pose, milestone } or null for no line.
  // o: { cards, mode, cheered, recent (ids met before, nearest first) }. Strong lines always come; the small ones
  // only now and then (chosen by ST.hash), so he does not talk over every card.
  const MILE = { 25: 'Twenty-five people. You are getting the hang of this.', 50: 'Fifty. Nobody on this street is a stranger now.', 100: 'A hundred. You know more of them than the mailman does.' };
  W.MILESTONES = [25, 50, 100]; W.MILE = MILE;
  W.deckSay = (p, k, met, o) => {
    o = o || {}; const T = ST.T, now = nowOf(), cards = o.cards || [], N = cards.length, f = first(p), age = ST.age(p, now.day);
    if (o.mode === 'top') return { text: k === 0 ? 'I’m Roger. ' + W.whyMatters(p, now) : W.whyMatters(p, now), pose: k === 0 ? 'wave' : (T.council || {}).mayor === p.id ? 'point' : 'talk' };
    if (MILE[met] && met > (o.cheered || 0)) return { text: MILE[met], pose: 'cheer', milestone: met };
    if (k === 0) return { text: 'I’m Roger. I’ll introduce everyone, one home at a time.', pose: 'wave' };
    if ((T.council || {}).mayor === p.id) return { text: f + ' is the mayor. Keep an eye on ' + him(p) + '.', pose: 'point' };
    const link = W.linkLine(p, o.recent || cards.slice(Math.max(0, k - 12), k).map((c) => c.id).reverse(), now);
    if (link && / ago\?|^That was /.test(link)) return { text: link, pose: 'point' };
    const c = cards[k];
    if (c && c.i === 2 && c.n >= 4 && cards[k - 1] && cards[k - 2] && [cards[k - 1], cards[k - 2]].every((x) => x.h === c.h && P(x.id).ln === p.ln)) return { text: 'Third ' + p.ln + ' in a row. Big family.', pose: 'talk' };
    const sec = W.secretList(now).filter((s) => s.id === p.id && s.w >= 5)[0];
    if (sec) return { text: 'Ooh. Tap ' + f + '’s secret.', pose: 'point' };
    if (link) return { text: link, pose: 'cheer' };
    if (ST.hash(T.seed, k, 41) > 0.45) return null;
    if (p.grief > 60 && age >= 5) return { text: 'Go gently with ' + f + '. ' + cap(she(p)) + ' just lost someone.', pose: 'sad' };
    if (age < 1) return { text: 'One of the newest people in town.', pose: 'cheer' };
    if (ST.year(p.b) < T.founded && age >= 80) return { text: 'Older than the town itself.', pose: 'surprised' };
    if (p.job && p.job.role === 'owner') return { text: f + ' owns ' + ST.plName(T.L[p.job.pl]) + '.', pose: 'talk' };
    if (k % 11 === 0 && N && met > 1 && met < N) return { text: cap(lw(met)) + ' met. ' + (N - met) + ' to go. No rush.', pose: 'talk' };
    return null;
  };

  // One line of history for the screen where the past is written: the first sentence, 78 characters at most, else none.
  W.historyLine = (e) => {
    let t = (say(e).match(/^[^.!?]+[.!?]/) || [say(e)])[0].trim();
    if (t.length > 78) t = t.replace(/,[^,]*$/, '.');
    return t.length <= 78 ? t : '';
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
