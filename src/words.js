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
  W.numw = numw;
  // The first sentence or two of a text, cut at a sentence end, never mid-word.
  const firstSentences = (t, n, max) => {
    const raw = String(t || '').match(/[^.!?]+[.!?]+[\u0002”"’)]*(\s|$)/g) || [String(t || '')], parts = []; // (a name's end mark or a closing quote may follow the stop)
    // "Carl Tharp Jr. down for a loan" is one sentence: a part ending in a short title or Jr. joins the next.
    for (let i = 0; i < raw.length; i++) { if (parts.length && /\b(Jr|Sr|Mr|Mrs|Ms|Dr|St)\.\S*\s*$/.test(parts[parts.length - 1])) parts[parts.length - 1] += raw[i]; else parts.push(raw[i]); }
    let out = ''; for (let i = 0; i < parts.length && i < (n || 1); i++) { if (out && (out + parts[i]).length > (max || 200)) break; out += parts[i]; }
    out = out.trim(); if (out.length > (max || 200)) out = out.slice(0, out.lastIndexOf(' ', (max || 200) - 1)) + '…';
    return out;
  };
  W.firstSentences = firstSentences;

  // ---------- the cache ----------
  let cKey = null, cVals = {};
  const townKey = () => { const T = ST.T; if (!T) return ''; return (W.A && W.A.firstKey ? W.A.firstKey() : T.seed + ':' + T.start) + '|' + T.day; };
  // Grown-up content (S1-A, the owner's wishes 5 and 7). W.softOn is set by app.js from Settings (S.adult === false) and
  // by the tests. W.adult(text, kind) gives the softened wording when it is on: each strong word of D.STRONG becomes its
  // mild one, keeping a capital. Event kinds in D.SOFT get their soft line in ST.text (view.js). Display only.
  W.softOn = false;
  W.soft = () => W.softOn === true;
  const STRONGRE = (ST.D.STRONG || []).map(([w, m]) => [new RegExp('\\b' + w + '\\b', 'gi'), m]);
  const SOFTRE = STRONGRE.concat((ST.D.SOFTWORDS || []).map(([w, m]) => [new RegExp('\\b' + w + '\\b', 'gi'), m]));
  W.adult = (text, kind) => {
    if (!W.softOn || typeof text !== 'string' || !text) return text;
    let t = text;
    SOFTRE.forEach(([re, m]) => { t = t.replace(re, (x) => (x.charAt(0) === x.charAt(0).toUpperCase() ? m.charAt(0).toUpperCase() + m.slice(1) : m)); });
    return t;
  };
  W.strongIn = (text) => { for (let i = 0; i < STRONGRE.length; i++) { STRONGRE[i][0].lastIndex = 0; if (STRONGRE[i][0].test(text)) return (ST.D.STRONG[i] || [])[0]; } return ''; };
  // Next door (S1-A): the households living next to a lot, nearest first, one per family name: [{ h, lead, name }].
  // Display only; reads the same lots the simulation does (ST.nbLots, ST.nbHH), never rolls.
  W.nextDoor = (l, max) => {
    const T = ST.T, out = [], seen = {}, names = {}; if (!l || !l.hh) return out;
    l.hh.forEach((i) => { seen[i] = 1; });
    const hs = []; if (l.hh.length) l.hh.forEach((i) => { if (T.H[i]) ST.nbHH(T.H[i]).forEach((j) => hs.push(j)); }); else ST.nbLots(l.i).forEach((j) => T.L[j].hh.forEach((k) => hs.push(k)));
    hs.forEach((j) => {
      const h = T.H[j]; if (seen[j] || !h || h.gone || !h.m.length) return; seen[j] = 1;
      const ms = h.m.map(ST.P).filter((x) => x && !x.d), lead = ms.find((x) => ST.age(x, T.day) >= 18) || ms[0]; if (!lead) return;
      const name = 'the ' + (ST.plural ? ST.plural(lead.ln) : lead.ln + 's'); if (names[name]) return; names[name] = 1;
      out.push({ h: h, lead: lead, name: name });
    });
    return out.slice(0, max || 6);
  };
  // "Next door: the Pikes, the Hales and the Dunns." With link, each family name is a link to the head of that house.
  W.nextDoorLine = (l, link) => { const L = W.nextDoor(l); if (!L.length) return ''; return 'Next door: ' + ST.list(L.map((x) => (link ? W.mk(x.lead.id, x.name) : x.name))) + '.'; };
  // S2-A (R10): two years of moods from the mood line p.mdh (one letter a month, newest last; ST.mdVal turns one back
  // into -100 to 100). { vals, line, since } such as "Lower than usual since March 2031". Display only.
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthBack = (k) => { const c = ST.ymd(ST.T.day - Math.round(k * 30.44)); return MON[c.m] + ' ' + c.y; };
  W.moodLine = (p) => {
    const s = (p && !p.d && p.mdh) || ''; if (s.length < 4 || !ST.mdVal) return null;
    const vals = s.split('').map(ST.mdVal), n = vals.length, avg = vals.reduce((a, b) => a + b, 0) / n, md = p.md || 0;
    // In a low stretch: the line says so, from the month it began (its card below says what started it).
    if (p.low) { const c = ST.ymd(p.low); return { vals: vals, since: MON[c.m] + ' ' + c.y, ev: -1, why: '', line: 'Low since ' + MON[c.m] + ' ' + c.y + '.' }; }
    let k = 0; while (k < n && vals[n - 1 - k] < -20) k++;
    if (md < -25 && k >= 1) {
      // What weighs on them most, as the plan's "since the layoff": a loss still carried deep, being out of work, else the
      // worst memory of the last two years or so (the newest of the worst) that can be shown.
      const T = ST.T, w = p.why || {}, ok = (x) => x != null && x > 0 && T.ei[x] && !W.hushed(T.ei[x]);
      let ev = ST.griefMax && ST.griefMax(p) > 100 && ok(w.grief) ? w.grief : p.st === 'jobless' && ok(w.jobless) ? w.jobless : -1;
      if (ev < 0) { let f0 = 0; const m = p.mem || []; for (let i = m.length - 1; i >= 0; i--) { const e = T.ei[m[i][0]]; if (m[i][1] <= -2 && m[i][1] < f0 && e && !W.hushed(e) && T.day - e.d < 800) { ev = e.i; f0 = m[i][1]; } } }
      return { vals: vals, since: monthBack(k - 1), ev: ev, why: ev > 0 ? firstSentences(ST.text(T.ei[ev]), 1, 120) : '', line: 'Lower than usual since ' + monthBack(k - 1) + '.' };
    }
    let lo = 0; for (let i = 1; i < n; i++) if (vals[i] < vals[lo]) lo = i;
    if (vals[lo] < -40 && md > -10) return { vals: vals, line: 'A hard stretch around ' + monthBack(n - 1 - lo) + ', better since.' };
    const hi = Math.max.apply(null, vals), lo2 = Math.min.apply(null, vals);
    if (hi - lo2 < 20) return { vals: vals, line: avg > 15 ? 'Steady, and mostly in good spirits.' : avg > -15 ? 'Steady, month to month.' : 'Steady, and mostly low.' };
    return { vals: vals, line: avg > 30 ? 'Mostly good months.' : avg > 5 ? 'Ups and downs, more up than down.' : avg > -15 ? 'Ups and downs.' : 'More hard months than good ones.' };
  };
  // S2-A (R15): strain only the player can see. { text, why (marked words of what started it), ev } or null.
  W.strain = (p) => {
    if (!p || p.d || p.aw || !(p.sx > 50)) return null;
    const id = ST.strainCause ? ST.strainCause(p) : -1, e = id > 0 ? ST.T.ei[id] : null;
    return { text: p.sx > 85 ? 'At the end of ' + ST.pro(p, 'his') + ' rope.' : 'Under a lot of strain.', why: e ? firstSentences(ST.text(e), 1, 140) : '', ev: e ? e.i : -1 };
  };
  // S2-B (R11): the losses still carried deep (over 60), deepest first: [{ id, name, rel, years, ev }] such as
  // { name: 'Ruth', rel: 'wife', years: 2 }. Display only.
  W.grieving = (p) => {
    const T = ST.T; if (!p || p.d || !p.gl) return [];
    return p.gl.filter((g) => g[1] > 60 && ST.P(g[0])).sort((a, b) => b[1] - a[1]).map((g) => {
      const o = ST.P(g[0]); return { id: o.id, name: o.fn + ' ' + o.ln, rel: ST.relLabel(p, o).replace(/^Late /, '').replace(/, separated$/, '').toLowerCase(), years: Math.floor((T.day - g[2]) / 365.25), torn: g[3] === 'torn', ev: o.dEv && T.ei[o.dEv] ? o.dEv : -1 };
    });
  };
  // S2-B (R12): a low stretch, which only the player can see: { text, since, why, ev, noticed } or null.
  const MON2 = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  W.lowStretch = (p) => {
    const T = ST.T; if (!p || p.d || p.aw || !p.low) return null;
    const w = p.why || {}, st = T.ei[w.low], c0 = st && st.c ? st.c.map((i) => T.ei[i]).find((e) => e && !W.hushed(e)) : null, c = ST.ymd(p.low);
    const lw = p.lw || 1, text = (lw >= 3 ? 'As low as it gets' : lw === 2 ? 'In a bad low stretch' : 'In a low stretch') + ' since ' + MON2[c.m] + ' ' + c.y + '.';
    const nt = w.lownote != null && T.ei[w.lownote] && T.ei[w.lownote].d >= p.low ? ST.P(T.ei[w.lownote].w[0]) : null;
    return { text: text, sub: nt ? nt.fn + ' has noticed.' : 'Keeping it from people. Nobody has noticed yet.', why: c0 ? firstSentences(ST.text(c0), 1, 140) : '', ev: c0 ? c0.i : -1 };
  };
  // S2-C (R43): the pills, which only the player can see: { text, sub, why, ev } or null.
  // A dream for life (S7-A, R14, sim10.js): what it is, since when, how many times they tried; made, given up (Only
  // you know), or none. regrets: what someone over 60 gave up on, in their own words, with the event.
  W.dream = (p) => {
    const T = ST.T, D = ST.D, d = p && p.dr; if (!d || !D.DREAMS[d.k]) return null;
    const e = d.ev > 0 ? T.ei[d.ev] : null, tries = d.tries || 0;
    const title = D.DREAMS[d.k].replace(/\btheir\b/, ST.pro(p, 'his'));
    // (a leaver who came back says so: S7 review)
    if (d.ok === 1) return { k: d.k, title: title, sub: (e && e.k === 'dream' ? 'Made it in ' + ST.year(e.d) : 'Has it now') + (d.k === 'leave' && e && p.back > e.d && !p.aw ? ', came back in ' + ST.year(p.back) : ''), ev: e && e.k === 'dream' ? e.i : -1, ok: 1 };
    if (d.ok === -1) return { k: d.k, title: title, sub: 'Gave up on ' + GAVEW[d.k](p) + (e && e.k === 'gaveup' ? ' in ' + ST.year(e.d) : ''), ev: e && e.k === 'gaveup' ? e.i : -1, ok: -1 };
    return { k: d.k, title: title, sub: 'Since ' + ST.year(d.since) + (tries === 1 ? ' · tried once' : tries > 1 ? ' · tried ' + numw(tries).toLowerCase() + ' times' : ''), ev: e ? e.i : -1, ok: 0 };
  };
  const GAVEW = { leave: () => 'getting out of this town', shop: (p) => 'a place of ' + ST.pro(p, 'his') + ' own on Main St', seat: () => 'a seat on the council', foreman: () => 'making foreman at the mill', farm: (p) => 'a farm of ' + ST.pro(p, 'his') + ' own', family: () => 'a big family' };
  const REGRET = { leave: (p) => 'Always meant to get out of this town. Never did.', shop: (p) => 'Wanted a place of ' + ST.pro(p, 'his') + ' own on Main St.', seat: () => 'Wanted a seat on the council. Never got one.', foreman: () => 'Should have made foreman at the mill.', farm: (p) => 'Wanted a farm of ' + ST.pro(p, 'his') + ' own.', family: () => 'Wanted a big family.' };
  // (S7-B, R33: one never gone to at the bedside, or what was never said to someone now dead.)
  REGRET.never = (p, r) => { const e = r[1] > 0 ? ST.T.ei[r[1]] : null, o = e ? P(e.w[0]) : null; return o ? 'Should have gone to see ' + o.fn + ' at the end.' : 'Should have gone, at the end.'; };
  REGRET.unsaid = (p, r) => { const o = r[2] != null ? P(r[2]) : null; return o ? 'Never made it right with ' + o.fn + '. Now there’s no way to.' : 'Left something unsaid. Now there’s no way to.'; };
  REGRET.untold = (p, r) => { const o = r[2] != null ? P(r[2]) : null; return o ? 'Had something to tell ' + o.fn + '. Waited too long.' : 'Had something to say. Waited too long.'; };
  REGRET.sorry = (p, r) => { const o = r[2] != null ? P(r[2]) : null; return o ? 'Never told ' + o.fn + ' I was sorry. I meant to.' : 'Never said I was sorry. I meant to.'; };
  W.regrets = (p) => (p && p.rg ? p.rg : []).filter((r) => REGRET[r[0]]).map((r) => ({ text: W.adult(REGRET[r[0]](p, r)), ev: r[1] > 0 && ST.T.ei[r[1]] ? r[1] : -1, late: r[0] === 'never' || r[0] === 'untold' || r[0] === 'unsaid' || r[0] === 'sorry' }));
  // ---- Being sick, caring and the soup (S7-B, R41, R33, R32, D6) ----
  // Who looks after them, or whom they look after: { text, id, since, ev } or null.
  W.careOf = (p) => { const T = ST.T; if (!p || p.d || p.aw || !(p.care >= 0)) return null; const c = P(p.care); if (!c || c.d || c.aw || c.why.caring == null || !T.ei[c.why.caring]) return null; const e = T.ei[c.why.caring]; return { text: 'Looked after by ' + c.fn, id: c.id, since: ST.year(e.d), ev: e.i }; };
  const careRel = (p, q) => (q.id === p.sp ? ST.pro(p, 'his') + (q.sex === 'f' ? ' wife' : ' husband') : p.pa && p.pa.indexOf(q.id) >= 0 ? ST.pro(p, 'his') + (q.sex === 'f' ? ' mother' : ' father') : q.fn);
  W.caringFor = (p) => { const T = ST.T, e = p && !p.d && !p.aw && p.why && p.why.caring != null ? T.ei[p.why.caring] : null; if (!e || !ST.caringNow || !ST.caringNow(p)) return null; const q = P(e.w[0]); if (!q) return null; return { text: 'Caring for ' + careRel(p, q) + ' since ' + ST.year(e.d), id: q.id, ev: e.i, quit: !!(e.x && e.x.quit) }; };
  // Who came by while they were laid up: the soups for this person in the illness, hospital stay or death now going on.
  // (S7 review: shown while it lasts: the illness still going, or within four months of the death or the hospital stay;
  // play keeps the soups that long.)
  W.cameBy = (p, day) => { const T = ST.T; if (!p) return []; const out = [], from = day - 120; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from; i--) { const e = T.E[i]; if (e.k !== 'soup' || e.w[1] !== p.id || e.d > day || !P(e.w[0])) continue; const c = e.c && T.ei[e.c[0]]; if (!(c && ((p.ill && p.ill.ev === c.i) || day - c.d <= 120))) continue; out.push({ id: e.w[0], what: ST.D.SOUPS[e.x && e.x.d] || 'supper', ev: e.i, d: e.d }); } return out.reverse(); };
  // The last weeks, for the player only: who was sent for and how it went, what was told, the promise to come home.
  W.lastWeeks = (p) => {
    const T = ST.T; if (!p || !p.ill || !p.ill.lw || p.d) return null;
    const rows = [], from = p.ill.ev != null && T.ei[p.ill.ev] ? T.ei[p.ill.ev].d : ST.C.day - 400;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from; i--) { const e = T.E[i]; if (e.w[0] !== p.id) continue; if (e.k === 'sentfor' || e.k === 'cameback' || e.k === 'stayedaway' || (e.k === 'confessed' && e.x && e.x.end) || e.k === 'confess') rows.push(e.i); }
    return { text: p.ill.fate < 0 ? 'Knows it won’t be long now.' : 'Thinks it won’t be long now.', sub: p.ill.fate < 0 ? 'The doctor has said as much. ' + ST.pro(p, 'He') + ' is putting things in order.' : 'The doctor isn’t sure.', evs: rows.reverse() };
  };
  // A death's last words (x.lw), to whom: { text, to } or null.
  W.lastWords = (e) => { const x = e && e.x; if (!x || x.lw == null || !ST.D.LASTW || !ST.D.LASTW[x.lw]) return null; const to = x.lwt != null ? P(x.lwt) : null; return { text: W.adult(ST.D.LASTW[x.lw]), to: to ? to.id : -1 }; };
  // A funeral's page (S7-C, R34): about how many came, the pallbearers, the one who stayed away.
  W.funeral = (e) => { const x = e && e.x || {}; return { n: x.n || 0, pb: (x.pb || []).filter((id) => P(id)), skip: x.skip != null && P(x.skip) ? x.skip : -1, vfd: !!x.vfd, big: !!x.big }; };
  // The benefit supper's page: who came, who gave the most.
  W.benefit = (e) => { const x = e && e.x || {}; return { cm: (x.cm || []).filter((id) => P(id)), top: x.top != null && P(x.top) ? x.top : -1, n: x.n || 0, raised: x.raised || 0 }; };
  // Sober since (S7-A, R16): the year of the 'sober' still standing, or ''.
  // How someone came to be here (S10-C, R76): { t: "Came in 2031 from Tulsa, for the plant in Milford", ev, tag }, or null for
  // those born here and the first families. The tag is "Not from here" until p.ox is under 20, then "One of us now".
  const CAMEW = { kin: ', to be near family', wife: ', to be near family', follow: ', to be near family', hire: ', for work', cheap: ', because a house cost so little', retire: ', to retire', remote: ', and works over the internet', wed: ', by marriage', road: ', off Route 9' };
  W.cameHow = (p) => {
    const T = ST.T; if (p.off || p.nat || p.aw || p.d || (!p.came && !p.ox) || p.arr <= ST.dnum(T.founded, 3, 1) + 1) return null;
    const e = W.cache('came:' + p.id, () => { for (let i = 0; i < T.E.length; i++) { const x = T.E[i]; if (x.d > p.arr + 1) break; if (x.d >= p.arr && (x.k === 'arrived' || x.k === 'roadstay' || x.k === 'returned') && (x.w.indexOf(p.id) >= 0 || (x.x.nw && x.x.nw.indexOf(p.id) >= 0))) return x; } return null; });
    const kin = e && e.x && e.x.kin != null && P(e.x.kin) ? ', to be near ' + ST.full(P(e.x.kin)) : null, at = e && e.x && e.x.at != null && T.L[e.x.at] && p.came === 'hire' ? ', for work at ' + ST.plWord(T.L[e.x.at]) : null;
    return { t: 'Came in ' + ST.year(p.arr) + (p.from ? ' from ' + p.from : '') + (kin || at || (p.came === 'plant' ? ', for the plant in ' + (T.N ? T.N.name : 'Milford') : CAMEW[p.came] || '')), ev: e ? e.i : -1, tag: p.ox >= 20 ? 'Not from here' : p.ox > 0 ? 'One of us now' : '' };
  };
  // Home for 2020 and still here: the event, or null.
  W.rodeOut = (p) => W.cache('rode', () => { const o = {}; ST.T.E.forEach((e) => { if (e.k === 'rodeitout') o[e.w[0]] = e; }); return o; })[p.id] || null;
  // 2020, for Past years (S10-C, R73): { rows: [{ ev, t, sub }], line }, or null when the town was not there or nothing is on record.
  W.y2020 = () => W.cache('y2020', () => {
    const T = ST.T, by = (k, f) => T.E.filter((e) => e.k === k && (!f || f(e))), L = by('lockdown')[0]; if (!L) return null;
    const end = by('openagain')[0], d1 = end ? end.d : T.day, inT = (e) => e.d >= L.d && e.d <= d1, rows = [], add = (e, t, sub) => { if (e) rows.push({ ev: e.i, t: t, sub: sub || ST.dateStr(e.d) }); };
    const lot = by('lotchurch')[0], home = by('rodeitout'), mf = by('masksfight'), vote = by('vote', (e) => e.x.k === 'masks').pop(), dr = by('graduated', (e) => inT(e) && e.x.drive)[0], fun = by('funeral', (e) => inT(e) && e.x.lot), nb = by('notback'), shut = by('closed', (e) => inT(e) && (e.c || []).indexOf(L.i) >= 0), dead = T.P.filter((p) => p.cz === 'the virus').length;
    add(L, 'The town shut down');
    add(lot, 'Church in the parking lot');
    home.slice(0, 4).forEach((e) => { if (P(e.w[0])) add(e, ST.full(P(e.w[0])) + ' came home to ride it out', 'From ' + (e.x.city || 'the city')); });
    add(dr, 'Diplomas through a car window'); if (fun.length) add(fun[0], fun.length === 1 ? 'A funeral with ten at the grave' : numw(fun.length) + ' funerals with ten at the grave', P(fun[0].w[0]) ? 'The first was ' + ST.full(P(fun[0].w[0])) : '');
    add(vote, vote && vote.x.pass ? 'The council voted for masks' : 'The council voted down masks'); if (mf.length) add(mf[0], mf.length === 1 ? 'Two friends fell out over masks' : numw(mf.length) + ' friendships strained over masks', P(mf[0].w[0]) && P(mf[0].w[1]) ? 'First ' + P(mf[0].w[0]).fn + ' and ' + P(mf[0].w[1]).fn : '');
    shut.forEach((e) => add(e, W.headline(e))); add(end, 'The town opened up again'); nb.forEach((e) => add(e, 'Some regulars never came back', T.L[e.p] ? cap(ST.plName(T.L[e.p])) : ''));
    return { rows: rows, line: dead ? numw(dead) + (dead === 1 ? ' person' : ' people') + ' here died of the virus.' : 'Nobody here died of the virus.' };
  });
  W.soberSince = (p) => { const T = ST.T, e = p && p.drink < 2 && p.why && p.why.sober != null ? T.ei[p.why.sober] : null; return e && e.k === 'sober' ? 'Sober since ' + ST.year(e.d) : ''; };
  W.pills = (p) => {
    const T = ST.T; if (!p || p.d || p.aw || !p.pill) return null;
    const w = p.why || {}, e = w.pills != null ? T.ei[w.pills] : null, c0 = e && e.c ? e.c.map((i) => T.ei[i]).find((x) => x) : null;
    const back = c0 && c0.x && c0.x.cd === 'back', since = c0 ? (back ? 'since the back went, in ' : 'since the accident, in ') + ST.year(c0.d) : e ? 'since ' + ST.year(e.d) : '';
    const text = p.pill >= 3 ? 'Can’t get through a day without the pills now.' : p.pill === 2 ? 'Taking more of the pills than any doctor meant.' : 'Still taking the pain pills.';
    const nt = w.pillhelp != null && T.ei[w.pillhelp] ? ST.P(T.ei[w.pillhelp].w[0]) : null;
    return { text: W.adult(text), sub: (since ? 'Pills ' + since + '. ' : '') + (nt ? nt.fn + ' has noticed.' : 'Nobody knows how bad it is.'), why: c0 ? firstSentences(ST.text(c0), 1, 140) : '', ev: c0 ? c0.i : -1 };
  };
  // S3-C (R56): a family that settled with the mill over the creek, which only the player can see: { text, ev } or null.
  // ---------- S8-C: the hard house (R42), the car keys, supper and Pleasant View (R45) ----------
  // What goes on behind a door, for the player only: { text, sub, ev, evs (what the town could see of it) } or null.
  W.hardHouse = (h) => {
    const T = ST.T, e = h && !h.gone && h.hard != null ? T.ei[h.hard] : null; if (!e || e.k !== 'hardhouse') return null;
    const s = P(e.w[1]), x = e.x || {}, nt = x.nt != null ? P(x.nt) : null, gh = x.gh != null ? T.ei[x.gh] : null, to = gh ? P(gh.w[1]) : null;
    return { text: ST.text(e), id: s.id, by: e.w[0], sub: P(e.w[0]).sep ? s.fn + ' has left the house.' : to ? s.fn + ' has told ' + to.fn + '. Nobody else has been told.' : nt ? nt.fn + ' has noticed. ' + s.fn + ' hasn’t said a word.' : 'Nobody has noticed. ' + s.fn + ' hasn’t said a word.', ev: e.i };
  };
  // What the town could see of it, for the household's page: the police at the door, the night she went.
  W.hardSeen = (h) => { const T = ST.T; return h ? T.E.filter((e) => (e.k === 'policecall' || e.k === 'leftwith') && ((e.k === 'policecall' && h.m.indexOf(e.w[1]) >= 0) || (e.k === 'leftwith' && (h.m.indexOf(e.w[0]) >= 0 || h.m.indexOf(e.x && e.x.by) >= 0)))).slice(-6) : []; };
  const lastEv = (p, k, at) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) if (E[i].k === k && E[i].w[at] === p.id) return E[i]; return null; };
  // The keys, and who brings supper: rows for the Now tab, each { text, sub, act, arg, id }.
  W.oldAge = (p) => {
    if (!p || p.d || p.aw) return []; const out = [];
    if (p.nodrive) { const e = lastEv(p, 'keys', 0), k = e ? P(e.w[1]) : null; out.push({ text: 'Doesn’t drive any more', sub: e ? k.fn + ' took the keys in ' + ST.year(e.d) : '', act: e ? 'event' : 'person', arg: e ? e.i : p.id, id: k ? k.id : p.id }); }
    if (p.carer >= 0 && P(p.carer) && here(P(p.carer))) { const c = P(p.carer), e = p.why.meals != null ? ST.T.ei[p.why.meals] : null; out.push({ text: c.fn + ' brings supper', sub: e ? 'Every week since ' + ST.year(e.d) : 'Every week', act: 'person', arg: c.id, id: c.id }); }
    ST.T.live.forEach((id) => { const q = P(id); if (q.carer === p.id) { const e = q.why.meals != null ? ST.T.ei[q.why.meals] : null; out.push({ text: 'Brings ' + q.fn + ' supper', sub: e ? 'Every week since ' + ST.year(e.d) : 'Every week', act: 'person', arg: q.id, id: q.id }); } });
    return out;
  };
  // Who went out looking (R44): the first twenty, and how many there were in all.
  W.searchers = (e) => { const x = (e && e.x) || {}; return { cm: (x.cm || []).filter((id) => P(id)), n: x.n || 0 }; };
  W.settled = (p) => {
    const T = ST.T; if (!p || p.d || p.aw || p.hh < 0) return null;
    const h = T.H[p.hh], id = h && h.why ? h.why.settled : null, e = id != null ? T.ei[id] : null; if (!e || e.k !== 'settled') return null;
    const amt = e.x && e.x.amt ? ' for ' + ST.cash(e.x.amt, e.d) : '';
    return { text: 'The family settled with the mill over the creek in ' + ST.year(e.d) + amt + '.', sub: 'They signed a paper never to talk about it.', ev: e.i };
  };
  // ---------- S6-B: the truck, the kitchen window, the officer, leverage ----------
  // The household's truck as the town knows it: "A red ’09 Ford" (R24), or ''.
  W.truck = (h) => { const v = h && !h.gone ? ST.veh(h) : null; return v ? cap(ST.D.COLORS[v.col] + ' ' + ST.yrMk(v)) : ''; };
  // From the kitchen window (D85): the doors a house can see, nearest first, three at most: "the Lowry back door, the
  // Pike porch"; and a hedge on either side: "A hedge along the Pike side since 2031".
  const DOORW = ['back door', 'porch', 'front step', 'drive', 'kitchen window'];
  W.window = (l) => {
    const T = ST.T; if (!l || !ST.sightlines) return null;
    const ls = ST.sightlines(l.i), out = [];
    for (let n = 0; n < ls.length && out.length < 3; n++) {
      const o = T.L[ls[n]], h = o.hh.length ? T.H[o.hh[0]] : null;
      if (o.k === 'apts') out.push('the apartments'); else if (o.k === 'trailer') out.push('the trailer park'); else if (!h) out.push('the empty house on ' + o.st);
      else out.push('the ' + ST.hhName(h).replace(/^The /, '') + ' ' + (o.k === 'farm' ? 'farmyard' : DOORW[Math.floor(ST.hash(l.i, o.i, 7) * DOORW.length) % DOORW.length]));
    }
    const hg = [];
    const side = (j) => { const o = T.L[j]; const h = o && o.hh.length ? T.H[o.hh[0]] : null; return h ? ST.hhName(h).replace(/^The /, '') : 'empty house’s'; };
    if (l.hedge && l.hgl != null && T.L[l.hgl]) hg.push({ t: 'A hedge along the ' + side(l.hgl) + ' side since ' + ST.year(l.hedge), ev: l.hge });
    for (let j = 0; j < T.L.length; j++) { const o = T.L[j]; if (o.hedge && o.hgl === l.i) hg.push({ t: 'The ' + side(j) + ' hedge since ' + ST.year(o.hedge), ev: o.hge }); }
    return { see: out.length ? 'From the kitchen window: ' + out.join(', ') : 'From the kitchen window: nobody’s door', hedges: hg };
  };
  // An officer's record (R29, Only you know): how many drunk drivers they drove home and how many they booked.
  W.officer = (p) => {
    const T = ST.T; if (!p || p.d || !p.job || T.L[p.job.pl].k !== 'police') return null;
    let off = 0, bk = 0, last = -1;
    for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if (e.k === 'letoff' && e.w[1] === p.id) { off++; last = e.i; } else if (e.k === 'dui' && e.x && e.x.of === p.id) bk++; }
    if (!off) return null;
    const nw = (n) => (n < NUMW.length ? NUMW[n].toLowerCase() : ST.num(n));
    return { text: 'Let off ' + nw(off) + (off === 1 ? ' driver' : ' drivers') + ', booked ' + nw(bk) + '.', sub: off > bk ? 'Drives more drunks home than ' + ST.pro(p, 'he') + ' writes up.' : 'Most get written up. Not all.', ev: last };
  };
  // Leverage (R22, Only you know): what someone holds over someone, or what is held over them. [{ text, ev, id }]
  W.leverage = (p) => {
    const T = ST.T, out = []; if (!p || p.d) return out;
    const last = (a, b) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'pressed' && e.w[0] === a && e.w[1] === b) return e.i; } return -1; };
    (T.hk || []).forEach((h) => {
      const r = T.R[h[2]], q = P(h[0]), s = P(h[1]); if (!r || !q || !s || h[3] >= 9) return;
      const what = ST.secretWord ? ST.secretWord(r.k, s) : 'a secret', n = h[3] >= 9 ? 0 : h[3];
      const tw = (k) => (k === 1 ? 'once' : k === 2 ? 'twice' : k + ' times');
      if (h[0] === p.id) out.push({ text: 'Has something on ' + ST.full(s) + ': ' + what + '. ' + (n ? 'Has used it ' + tw(n) + '.' : 'Keeping it for when it counts.'), ev: last(q.id, s.id), id: s.id });
      else if (h[1] === p.id) out.push({ text: ST.full(q) + ' has something on ' + ST.pro(p, 'him') + ': ' + what + '.' + (n ? ' ' + cap(ST.pro(p, 'he')) + ' has given in ' + tw(n) + '.' : ''), ev: last(q.id, s.id), id: q.id });
    });
    return out.map((x) => Object.assign(x, { text: W.adult(x.text) }));
  };
  // S2-C (D9): what is on someone's mind (ST.worry, sim6.js), in plain words: { text, ev } or null, such as "Whether
  // the mill lasts until he is 62. He hasn’t said it to Pam." Only you know. Display only.
  const CONDW = { back: 'back', hand: 'hand', heart: 'heart', lungs: 'lungs', sugar: 'sugar', bp: 'blood pressure', arth: 'joints', knees: 'knees', ears: 'hearing', mem: 'memory' };
  W.worry = (p) => {
    const T = ST.T; if (!p || !ST.worry) return null;
    const wo = ST.worry(p); if (!wo) return null;
    const o = wo.o >= 0 ? ST.P(wo.o) : null, his = ST.pro(p, 'his'), he = ST.pro(p, 'he'), a = Math.floor(ST.age(p, T.day)), on = o ? o.fn : '';
    let t = '';
    switch (wo.k) {
      case 'layoff': t = a < 60 ? 'Whether the mill lasts until ' + he + ' is ' + Math.max(62, a + 5) + '.' : 'Whether the mill keeps going.'; break;
      case 'sick': t = o.sy ? on + ', and why ' + ST.pro(o, 'he') + ' won’t see the doctor.' : on + ', and how sick ' + ST.pro(o, 'he') + ' really is.'; break;
      case 'grief': { const d = ST.P(T.ei[wo.ev] && T.ei[wo.ev].w[0]); t = d && d !== p ? d.fn + '. Still.' : 'Who is gone.'; break; }
      case 'secret': { const e = T.ei[wo.ev]; t = e && e.k === 'painpills' ? 'The pills, and whether anyone has noticed.' : o ? on + ', and what happens if anyone finds out.' : e && p.why.guilt === wo.ev ? 'What happened, and the part ' + he + ' had in it.' : 'Whether people already know.'; break; }
      case 'untold': { const u = (p.un || []).find((x) => x[1] === wo.o && x[4] === wo.ev) || (p.un || [])[0]; if (!u || !o) return null; t = 'How to tell ' + on + ' ' + W.UNTOLD[u[0]](p) + '.'; break; }
      case 'strain': t = 'Everything, all at once.'; break;
      case 'work': t = 'Finding work. Any work.'; break;
      case 'money': t = 'The bills. The house is behind on everything.'; break;
      case 'shop': t = 'Whether the shop makes it through the year.'; break;
      case 'payroll': { const l = T.L[p.biz], y = l && l.biz ? ST.payroll(l) : null; t = y ? W.payLine(y) : 'Making payroll on Friday.'; break; }
      case 'marriage': t = on + ', and whether things will ever be right between them again.'; break;
      case 'child': t = o && o.drink >= 2 ? on + '’s drinking.' : on + ', out of work.'; break;
      case 'health': {
        const hc = (p.hc || []).slice().reverse(), c = hc.find((x) => x[3] === wo.ev && wo.ev > 0) || hc.find((x) => x[0] !== 'arm' && x[0] !== 'low');
        const k = c ? c[0] : '', what = CONDW[k] || 'health', new0 = c && ST.T.day - c[1] < 730;
        const tail = k === 'heart' ? ', and every flight of stairs.' : k === 'lungs' ? ', and how the next winter will go.' : k === 'mem' ? ', and the names that slip away.' : new0 ? ', and what it will mean from now on.' : ', and what the doctor will say next time.';
        t = his.charAt(0).toUpperCase() + his.slice(1) + ' ' + what + tail; break;
      }
      case 'crush': t = on + '. Mostly ' + on + '.'; break;
      case 'parent': t = (o && o.sex === 'f' ? 'Mom' : 'Dad') + ', getting older.'; break;
      case 'mortgage': t = 'The house payment, every month.'; break;
      case 'bills': t = 'Making the money last to the end of the month.'; break;
      case 'staff': { const l = p.job ? T.L[p.job.pl] : null; t = 'Whether ' + (l ? ST.plName(l) : 'the shop') + ' can keep paying ' + ST.pro(p, 'him') + '.'; break; }
      case 'alone': t = 'How quiet the house is since ' + on + ' died.'; break;
      default: return null;
    }
    const s = p.sp >= 0 && !p.sep ? ST.P(p.sp) : null;
    if (s && !s.d && !ST.worryShared(p, wo) && wo.o !== s.id) t += ' ' + cap1(he) + ' hasn’t said it to ' + s.fn + '.';
    return { text: W.adult(t), ev: wo.ev > 0 && T.ei[wo.ev] && !(T.ei[wo.ev].x && T.ei[wo.ev].x.s && wo.k !== 'secret') ? wo.ev : -1, k: wo.k };
  };
  const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  // S2-B (R13, D14): why someone is the way they are now. Each trait that moved after something on record, and each fear
  // a bad memory left: [{ text, ev }] such as "Calmer since the wreck in 1994" or "Afraid of the water since the flood
  // of 1993". Display only.
  const yr2 = (e) => ST.year(e.d);
  const chgWhat = (p, e) => {
    if (!e) return '';
    const o = e.w.length && ST.P(e.w[0]);
    switch (e.k) {
      case 'death': return o && o !== p ? o.fn + ' died in ' + yr2(e) : 'a death in ' + yr2(e);
      case 'released': return 'prison, in ' + yr2(e);
      case 'birth': return 'the first grandchild came, in ' + yr2(e);
      case 'crash': return 'the wreck in ' + yr2(e);
      case 'sober': return (!p.d && p.why && p.why.sober != null && p.why.sober !== e.i ? 'first getting sober in ' : 'getting sober in ') + yr2(e); // (a later spell is the one the chip names: S7 review)
      case 'recovered': return 'getting well in ' + yr2(e);
      case 'verdict': return 'the trial in ' + yr2(e);
      case 'confront': return 'finding out, in ' + yr2(e);
      case 'flood': return 'the flood of ' + yr2(e);
      case 'fire': return 'the fire in ' + yr2(e);
      case 'millaccident': return 'the accident at the mill in ' + yr2(e);
      default: return firstSentences(ST.text(e), 1, 80).replace(/\.$/, '').replace(/^./, (x) => x.toLowerCase()) + ' (' + yr2(e) + ')';
    }
  };
  const CHGW = { 0: ['Softer', 'Harder on people'], 2: ['Quicker to anger', 'Calmer'], 4: ['Straighter with people', 'Less honest'], 6: ['Steadier', 'Jumpier'], 7: ['Leans on faith more', 'Stopped going to church'], 8: ['Set in the old ways', 'Less set in the old ways'] };
  const FEARW = { water: 'Afraid of the water', fire: 'Afraid of fire', road: 'Afraid of the road at night', mill: 'Afraid on the mill floor', dog: 'Afraid of dogs' };
  W.whyLike = (p) => {
    const T = ST.T, out = []; if (!p) return out;
    (p.chg || []).forEach((c) => {
      const e = c[2] > 0 ? T.ei[c[2]] : null, w = CHGW[c[0]]; if (!w || !e || W.hushed(e)) return;
      let t = c[1] > 0 ? w[0] : w[1];
      if (c[0] === 7 && c[1] < 0 && p.t[ST.D.TR.faith] >= 45) t = 'Lost some faith';
      const what = chgWhat(p, e), after = e.k === 'death' || e.k === 'released' || e.k === 'birth' || e.k === 'confront';
      if (out.some((x) => x.ts.indexOf(t) >= 0)) return;
      // Two traits moved by one event make one line: "Softer and calmer after the first grandchild came, in 2008".
      const same = out.find((x) => x.ev === e.i);
      if (same) { same.ts.push(t); same.text = same.ts.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(' and ') + same.tail; return; }
      const tail = (after ? ' after ' : ' since ') + what;
      out.push({ text: t + tail, ev: e.i, ts: [t], tail: tail });
    });
    if (!p.d && ST.fears) ST.fears(p).forEach((f) => { const e = T.ei[f[1]]; if (e) out.push({ text: FEARW[f[0]] + ' since ' + chgWhat(p, e), ev: e.i, fear: 1 }); });
    return out;
  };
  // Usually (S1-B): a person's habits (p.rt) in plain words, for the Now tab and the place page:
  // [{ when, what, since, pl, who }] such as { when: 'Sundays after church', what: 'At Ruth’s grave', since: 2031 }.
  // Display only; reads p.rt, never rolls.
  // The minute somebody always walks in: "6:10 am". The same every time (S14-C).
  W.atMin = (p, h) => ST.clock(h, 5 * Math.floor(ST.hashK(ST.T.seed, p.id, 'usualmin') * 12));
  W.usual = (p) => {
    const T = ST.T; if (!p || !p.rt) return [];
    const seen = {}; // one row a place (an old town may hold two habits at the same diner)
    return p.rt.map((e) => {
      const l = T.L[e[0]], w = e[5], nm = l ? ST.plName(l) : 'somewhere', bar = l && l.k === 'bar';
      let when = 'Most days', what = 'At ' + nm, who = -1;
      if (w === 'grave') { const c = e[4] > 0 ? T.ei[e[4]] : null, o = c && c.k === 'death' ? ST.P(c.w[0]) : null; when = p.t[ST.D.TR.faith] > 52 ? 'Sundays after church' : 'Sunday afternoons'; what = o ? 'At ' + o.fn + '’s grave' : 'At ' + nm; if (o) who = o.id; }
      else if (w === 'dog') { const h = ST.HH(p), a = h ? ST.walkDog(h) : null, hm = h && h.pl >= 0 ? T.L[h.pl].st : ''; when = 'Every day at ' + ST.clock(e[2]); what = 'Walks ' + (a ? a.n : 'the dog') + (hm && l && hm !== l.st ? ', ' + hm + ' to the park' : ' at ' + nm); }
      else if (w === 'jobless') { when = 'Weekday afternoons'; what = (bar ? 'Drinking at ' : 'At ') + nm + ', before the evening crowd'; }
      else if (w === 'teen') { when = 'Friday nights'; what = 'At ' + nm + ' with friends'; }
      else if (w === 'retired') { when = 'Weekday mornings'; what = 'Coffee at ' + nm; }
      else if (w === 'putter') { when = 'Weekday mornings'; what = 'At ' + nm + ' till noon, since retiring'; }
      else if (w === 'reg' || w === 'grief') { when = bar ? 'Most evenings' : 'Every morning'; what = (bar ? 'The same stool at ' : 'The same seat at ') + nm; }
      // What they have there, and when to the minute (S14-C, D63): "Black coffee and rye toast at Mae’s Diner, 6:10 am".
      const u = l && ST.usual ? ST.usual(p, l, e[2]) : null;
      if (u) what = cap(u.w) + ' at ' + nm + (w === 'teen' ? ', with friends' : w === 'putter' ? ', and there till noon' : w === 'jobless' ? ', before the evening crowd' : w === 'reg' || w === 'grief' ? ', on the same ' + (bar ? 'stool' : 'seat') : '');
      if (seen[e[0]]) return null; seen[e[0]] = 1;
      return { when: when, what: what, since: ST.year(e[3]), pl: e[0], who: who, why: w, at: w === 'dog' ? '' : u ? W.atMin(p, e[2]) : '' }; // (at: the hour, said on its own so it is never what a narrow screen cuts off)
    }).filter((x) => x);
  };
  // The rumour trail (S1-C): where and when the first 30 to hear a story heard it (r.at, kept from build 19 on).
  // W.heardWhere(r, id): " · Heard it at the diner, at noon" for one of them; W.heardAt(r): the line over the list,
  // "9 of the first 14 heard it at Mae’s Diner." Display only; reads r.at, never rolls.
  const HOURWORD = { 8: 'in the morning', 12: 'at noon', 19: 'in the evening' };
  const heardPl = (pl, id) => { const T = ST.T, l = pl >= 0 ? T.L[pl] : null, p = ST.P(id); if (!l) return 'out of town'; if (p && ST.HH(p) && ST.HH(p).pl === pl) return 'home'; return ST.plWord ? ST.plWord(l) : ST.plName(l); };
  W.heardWhere = (r, id) => { const a = r && r.at && r.at[id]; if (!a) return ''; return ' · Heard it at ' + heardPl(a[0], id) + (HOURWORD[a[1]] ? ', ' + HOURWORD[a[1]] : ''); };
  W.heardAt = (r) => {
    const T = ST.T; if (!r || !r.at) return '';
    const n = {}; let tot = 0, best = -1;
    for (const k in r.at) { tot++; const pl = r.at[k][0]; if (pl >= 0 && ST.isPublic(pl)) { n[pl] = (n[pl] || 0) + 1; if (best < 0 || n[pl] > n[best]) best = pl; } }
    if (tot < 3) return '';
    if (best < 0 || n[best] < 2) return 'The first ' + tot + ' to hear it heard it all over town, mostly at home.';
    return n[best] + ' of the first ' + tot + ' heard it at ' + (ST.plWord ? ST.plWord(T.L[best]) : ST.plName(T.L[best])) + '.';
  };
  // The regulars of a place (S1-B), longest first: [{ p, since, when }].
  W.regulars = (l) => {
    const T = ST.T, out = [];
    T.live.forEach((id) => { const p = T.P[id]; if (!p.rt) return; const i = p.rt.findIndex((e) => e[0] === l.i); if (i < 0) return; const u = W.usual(p).find((x) => x.pl === l.i); out.push({ p: p, since: u.since, when: u.when, d: p.rt[i][3] }); });
    return out.sort((a, b) => a.d - b.d || a.p.id - b.p.id);
  };
  W.cache = (key, fn) => {
    const k = townKey(); if (k !== cKey || W.cache.T !== ST.T) { cKey = k; cVals = {}; W.cache.T = ST.T; }
    if (!(key in cVals)) cVals[key] = fn();
    return cVals[key];
  };
  W.cache.clear = () => { cKey = null; cVals = {}; };
  const use = W.use = (A) => { if (A) W.A = A; return A; };

  // ---------- Roger doesn't say the same thing twice (S1.3-B, Y78) ----------
  // W.vary(id, versions, fill, gap, o): one of a line's versions (strings, or objects with a text). It starts from the
  // version ST.hash(day, id, fill) points at; if that one was shown within gap town days (14; 3 for headlines) it takes
  // the next, and so on round the list (all shown lately: the one shown longest ago). What was shown is kept in the
  // settings, never on the town: S.said, the last W.SAIDMAX lines as "hhhh:dddd" (a 4-character hash of the template id
  // and the words, and the town day, both base 36). Only the days before today decide, so the same template, fill and
  // day always give the same words, and redrawing a screen never changes them. S.said starts again for another town
  // (S.saidK, the town's key) and forgets days after today (Rewind or a restore point went back in time).
  // o.day: the day to choose for (a headline's own day); o.start: the version to try first (else the hash's).
  // Display only: never rolls the dice, never touches T.
  // W.tally (tests only, story.js and text.js): when set, counts each template id's lines and versions shown.
  W.SAIDMAX = 300;
  const strN = (s) => Math.floor(ST.hashK(String(s)) * 2147483647);
  const strH = (s) => ('000' + Math.floor(ST.hashK(String(s)) * 1679616).toString(36)).slice(-4);
  const vText = (v) => (v && typeof v === 'object' ? String(v.text || '') : String(v == null ? '' : v));
  W.saidList = () => {
    const A = W.A, S = A && A.S; if (!S) return null;
    const k = A.firstKey ? A.firstKey() : '';
    if (!Array.isArray(S.said) || S.saidK !== k) { S.said = []; S.saidK = k; }
    return S.said;
  };
  W.saidHash = (id, text) => strH(id + '|' + text);
  W.tally = null;
  W.vary = (id, versions, fill, gap, o) => {
    const vs = versions || [], n = vs.length; if (!n) return '';
    const T = ST.T, day = o && o.day != null ? o.day : T ? T.day : 0, fk = fill == null ? '' : String(fill);
    const pick = () => {
      const start = n === 1 ? 0 : o && o.start != null ? o.start % n : Math.floor(ST.hash(day, strN(id), strN(fk)) * n) % n;
      const said = n > 1 ? W.saidList() : null; if (!said) return start;
      const hs = vs.map((v) => W.saidHash(id, vText(v))), last = {}; let ahead = false;
      for (let j = 0; j < said.length; j++) {
        const s = said[j], h = s.slice(0, 4), d = parseInt(s.slice(5), 36);
        if (d > day) { ahead = true; continue; }
        if (d < day && (last[h] == null || d > last[h])) last[h] = d;
      }
      if (ahead && !(o && o.day != null)) { const keep = said.filter((s) => parseInt(s.slice(5), 36) <= day); said.length = 0; keep.forEach((s) => said.push(s)); }
      let best = start, bestD = Infinity;
      for (let j = 0; j < n; j++) {
        const i = (start + j) % n, d = last[hs[i]];
        if (d == null || day - d > (gap == null ? 14 : gap)) { best = i; bestD = -1; break; }
        if (d < bestD) { bestD = d; best = i; }
      }
      const rec = hs[best] + ':' + day.toString(36);
      if (said.indexOf(rec) < 0) { said.push(rec); while (said.length > W.SAIDMAX) said.shift(); }
      return best;
    };
    const i = W.cache('vary:' + id + '|' + fk + '|' + day, pick);
    if (W.tally) { const t = W.tally[id] || (W.tally[id] = { n: 0, versions: n, days: {} }); if (!t.days[day + '|' + fk]) { t.days[day + '|' + fk] = 1; t.n++; } }
    return vs[i];
  };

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
      // A grudge over a private loan is only for the player (the Bad blood page tags it "Only you know").
      if (e.k === 'unpaid' && /^A grudge against /.test(w.t)) return false;
      return true;
    });
  };
  // Names written as plain words (strips the link marks the screens use).
  W.plainNames = (text) => String(text == null ? '' : text).replace(/\u0001\d+\|([^\u0002]*)\u0002(\.?)/g, (m, l, d) => l + (d && /\.$/.test(l) ? '' : d));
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
  const SOUPN = ['noodles', 'lasagna', 'ham', 'stew', 'tuna casserole', 'pie', 'chili', 'meatloaf', 'cornbread and beans'];
  // ---- S11-A (R78, R79) ----
  // Who tells a legend: ["Told by Earl Dunn, and now by a grandson, Ty.", "Three people who were there are still here."].
  W.loreTold = (l) => {
    const T = ST.T, e = T.ei[l.ev], out = []; if (!e) return out;
    const ts = (l.t || []).map(P).filter(Boolean), now = ts.filter((p) => ST.here(p) && !p.aw);
    // "Joseph Lambert tells it now, as Margaret Kemp did. His granddaughter Quinn Duvall knows it too."
    if (now.length) {
      const a = now[0], i0 = ts.indexOf(a), old = ts.slice(0, i0), nx = ts.slice(i0 + 1).filter((p) => now.indexOf(p) >= 0), kinW = (p) => { const k = ST.kin(p, a), f = p.sex === 'f'; return k === 'grandparent' ? (f ? 'granddaughter ' : 'grandson ') : k === 'parent' ? (f ? 'daughter ' : 'son ') : ''; };
      out.push(ST.full(a) + (l.lv ? ' tells it now' + (old.length ? ', as ' + ST.list(old.map(ST.full)) + ' did' : '') : ' used to tell it. It hasn’t been told in years') + '.');
      if (nx.length) out.push(cap(ST.list(nx.map((p) => { const k = kinW(p); return (k ? ST.pro(a, 'his') + ' ' + k : '') + ST.full(p); }))) + (nx.length === 1 ? ' knows it too.' : ' know it too.'));
    } else if (ts.length) out.push(ST.list(ts.map(ST.full)) + ' told it, and ' + (ts.length > 1 ? 'none of them is' : ST.pro(ts[0], 'he') + ' isn’t') + ' here any more.');
    else out.push(l.lv ? 'Nobody in particular tells it.' : 'The ones who told it are gone.');
    if (ST.LASTK[e.k]) { let n = 0; T.live.forEach((i) => { if (ST.sawIt(T, P(i), e)) n++; }); out.push(n ? numw(n) + (n === 1 ? ' person who was there is' : ' people who were there are') + ' still here.' : 'Nobody who was there is still here.'); }
    return out;
  };
  // The bad spot beside a place (the mill gate, the feed store, the church on Main and Church, the trailer park on the pit road).
  const SPOTLOT = { mill: 'mill', feed: 'route9', trailer: 'pit' };
  W.spotOf = (l) => SPOTLOT[l.k] || (l.k === 'church' && l === ST.firstLot('church') ? 'main' : l.k === 'farm' && l === ST.T.L.find((x) => x.k === 'farm') ? 'county' : l.z === 'creek' && l === ST.T.L.find((x) => x.z === 'creek') ? 'creek' : '');
  W.spotLine = (k) => {
    const s = ST.T.spots[k], w = ST.spotName(k).replace(/^./, (c) => c.toUpperCase());
    return w + ': ' + numw(s.n).toLowerCase() + (s.n === 1 ? ' wreck' : ' wrecks') + ' on record, ' + (s.dead ? numw(s.dead).toLowerCase() + ' of them deadly' : 'none of them deadly') + '.' + (s.rail && ST.T.ei[s.rail] ? ' The town put up a guardrail in ' + ST.year(ST.T.ei[s.rail].d) + '.' : '');
  };
  const SPOTXY = { county: [245, 92], creek: [380, 776], main: [380, 398], pit: [70, 742], mill: [70, 482] };
  W.mapNames = () => {
    const T = ST.T, out = [];
    Object.keys(T.spots || {}).forEach((k) => { const n = ST.spotNick(k), s = T.spots[k]; if (!n || !T.ei[s.ev]) return; let xy = SPOTXY[k]; if (!xy) { const l = T.L.find((x) => x.k === 'feed'); xy = l ? [l.x + l.w / 2 + 74, l.y - 5] : [700, 398]; } out.push({ t: n, x: xy[0], y: xy[1], ev: s.ev }); });
    const at = {}; ST.honors().forEach((h) => { if (!T.ei[h.ev]) return; const n = at[h.l.i] = (at[h.l.i] || 0) + 1; out.push({ t: ST.honName(h.hk, P(h.id)).replace(/^the /, ''), x: h.l.x + h.l.w / 2, y: h.l.k === 'park' ? h.l.y + 11 + 10 * n : h.l.y + h.l.h + 10 * n, ev: h.ev }); });
    // Two names on the same spot: the later one moves down a line, or is left off when there is no room (S11 review).
    const put = [], hit = (n) => put.some((o) => Math.abs(o.y - n.y) < 11 && Math.abs(o.x - n.x) < (o.t.length + n.t.length) * 2.4 + 4);
    out.forEach((n) => { const y0 = n.y; for (let i = 0; i < 4 && hit(n); i++) n.y = y0 + 11 * (i + 1); if (!hit(n)) put.push(n); });
    return put;
  };
  // Every name on the map and what it stands for, for the Legends page.
  W.placeNames = () => {
    const T = ST.T, out = [];
    Object.keys(T.spots || {}).forEach((k) => { const s = T.spots[k]; if (s.name && T.ei[s.ev]) out.push({ n: s.name, t: ST.spotName(k).replace(/^./, (c) => c.toUpperCase()) + ', ' + ST.year(T.ei[s.ev].d) + (s.rail ? ' · has a guardrail' : ''), ev: s.ev }); });
    ST.honors().forEach((h) => { if (T.ei[h.ev]) out.push({ n: ST.honName(h.hk, P(h.id)).replace(/^./, (c) => c.toUpperCase()), t: ST.D.HONK[h.hk][1].replace(/^./, (c) => c.toUpperCase()) + ', ' + ST.year(T.ei[h.ev].d), ev: h.ev }); });
    return out;
  };
  const POSE = { planstep: 'talk', stillgot: 'squint', stayedat: 'sad', inthebay: 'talk', leak: 'blush', badcheque: 'sad', robbery: 'sad', lostcustomer: 'sad', newcustomer: 'cheer', calving: 'cheer', herdsick: 'sad', herdsale: 'sad', calledpete: 'talk', frost: 'sad', frostkill: 'sad', coyote: 'sad', bigbuck: 'talk', learneddish: 'cheer', chorefight: 'squint', handmedown: 'cheer', onblocks: 'sad', gotback: 'cheer', lostthing: 'sad', soldthing: 'sad', movehelp: 'cheer', foundpiano: 'cheer', estatesale: 'sad', toolatesale: 'sad', latepay: 'sad', shortmonth: 'sad', handover: 'cheer', lastpayment: 'cheer', barrule: 'squint', eqfail: 'sad', inspected: 'squint', onbook: 'talk', tabcalled: 'sad', tornout: 'blush', leftstore: 'squint', barking: 'squint', henskilled: 'sad', claim: 'squint', claimdone: 'talk', fenced: 'talk', pickedup: 'sad', pethome: 'cheer', towndog: 'cheer', towndogdied: 'sad', vetbill: 'sad', lostdog: 'sad', founddog: 'cheer', litter: 'cheer', pupto: 'cheer', pupsgone: 'sad', rehomed: 'sad', walkedback: 'sad', toldat: 'cheer', nevertold: 'sad', predcheck: 'megaphone', toast: 'squint', slip: 'blush', saying: 'blush', quitsmoking: 'cheer', smokedagain: 'sad', shutoff: 'sad', toolate: 'sad', flu: 'squint', caught: 'sad', putoff: 'sad', replaced: 'cheer', mowed: 'cheer', hailstorm: 'megaphone', gotfixed: 'cheer', fixedagain: 'squint', scammed: 'sad', coldsnap: 'sad', partfail: 'sad', leftbroken: 'sad', vfdjoin: 'cheer', saidorder: 'sad', soldout: 'squint', lostsupplier: 'sad', notthesame: 'sad', tooknothing: 'sad', drawershort: 'squint', accused: 'sad', caughtdrawer: 'squint', closedfor: 'sad', walkfriends: 'cheer', twohomes: 'talk', tippedback: 'sad', noticed2: 'sad', photo: 'cheer', photodown: 'sad', editorial: 'megaphone', lettered: 'talk', printed: 'squint', correction: 'talk', named: 'sad', honored: 'talk', scholarship: 'cheer', toldagain: 'talk', lastwitness: 'sad', kinfollowed: 'cheer', firstoutsider: 'megaphone', stranger: 'talk', roadstay: 'blush', lockdown: 'sad', masksfight: 'sad', rodeitout: 'talk', lotchurch: 'talk', openagain: 'cheer', notback: 'sad', firsttv: 'cheer', bigbox: 'squint', chainbuy: 'sad', bankbought: 'squint', cutback: 'squint', serviceloss: 'sad', countyrace: 'megaphone', recordwx: 'megaphone', wellsdry: 'sad', creeklow: 'squint', dryend: 'cheer', boughtout: 'talk', bench: 'talk', worldday: 'talk', worldpeace: 'cheer', draftnight: 'sad', drafted: 'sad', ran: 'sad', killedaway: 'sad', missing: 'sad', memorial: 'sad', warhome: 'sad', landloan: 'squint', farmhurt: 'sad', harvestbee: 'cheer', farmsplit: 'sad', landsold: 'sad', farmauction: 'sad', pennyauction: 'cheer', unionvote: 'megaphone', strike: 'megaphone', crossed: 'squint', strikefund: 'cheer', strikeend: 'talk', injured: 'sad', offer: 'cheer', coachfired: 'sad', project: 'cheer', champion: 'cheer', auction: 'cheer', fairqueen: 'cheer', derby: 'giggle', summerjob: 'cheer', firstcheck: 'cheer', firedsummer: 'squint', summerend: 'talk', jubilee: 'cheer', capsule: 'talk', capsuleopen: 'megaphone', pastorvisit: 'talk', churchsplit: 'squint', switched: 'talk', decoration: 'talk', adopted: 'cheer', titlebabies: 'giggle', search: 'megaphone', found: 'cheer', keys: 'sad', meals: 'cheer', pleasantview: 'sad', hardhouse: 'sad', leftwith: 'sad', steppedin: 'sad', policecall: 'sad', gothelp: 'sad', wentback: 'sad', awaywed: 'blush', awaybaby: 'cheer', awaydiv: 'sad', awayjob: 'talk', awayill: 'sad', awaywid: 'sad', letter: 'talk', reunion: 'cheer', grounded: 'squint', ranoff: 'sad', pit: 'squint', firstkiss: 'blush', firstcar: 'cheer', craze: 'giggle', miscarried: 'sad', stillborn: 'sad', toldparents: 'sad', leftschool: 'sad', adoptedout: 'sad', grandmaraised: 'talk', boyleft: 'sad', fostered: 'cheer', adoption: 'cheer', revealed: 'talk', calledoff: 'sad', feudended: 'cheer', forbidden: 'blush', skipped: 'squint', casserole: 'cheer', boycott: 'squint', dream: 'cheer', soberyears: 'cheer', ultimatum: 'sad', benefit: 'cheer', cameback: 'blush', caring: 'talk', soup: 'cheer', backatdiner: 'cheer', medbills: 'sad', death: 'sad', funeral: 'sad', killing: 'sad', crash: 'sad', millaccident: 'sad', fire: 'sad', diagnosed: 'sad', breakup: 'sad', divorce: 'sad', separated: 'sad', birth: 'cheer', expecting: 'cheer', title: 'cheer', homecoming: 'cheer',
    displaced: 'sad', rebuilt: 'cheer', wedding: 'blush', engaged: 'blush', dating: 'blush', stayed: 'blush', reunited: 'blush', vote: 'megaphone', seat: 'megaphone', mayor: 'megaphone', announce: 'megaphone', election: 'megaphone', budget: 'megaphone', cuts: 'megaphone' };
  W.poseFor = (e) => {
    if (!e) return 'talk';
    if (POSE[e.k]) return POSE[e.k];
    if (e.k === 'board') return e.x.up ? 'cheer' : 'sad';
    const c = ST.cat(e);
    // Love news Roger does not know the mood of (a little moment can be a cold shoulder) gets his plain face, not a blush.
    return c === 'loss' ? 'sad' : c === 'trouble' ? 'squint' : c === 'love' && e.k !== 'moment' ? 'blush' : c === 'town' && e.m >= 3 ? 'megaphone' : 'talk';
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

  // ---------- public roles (E15): W.roles is in the stage 3A part below ----------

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

  // ---------- a day hour by hour (S1.5-C, D1) ----------
  // W.dayBlock(p, b, day): one block of ST.Z.day in words, { t, pl, name } with pl the place to tap (never their own
  // home) and its name. "Working", "At the doctor for a check-up", "Lunch at home"; the screen puts the place beside it.
  W.dayBlock = (p, b, day) => {
    const T = ST.T, l = b.pl >= 0 ? T.L[b.pl] : null, h = ST.HH(p), own = !!l && !!h && h.pl === l.i;
    let t = b.act.replace(/^./, (c) => c.toUpperCase());
    if (b.act === 'asleep') t = 'Asleep';
    const pl = l && !own && b.act !== 'asleep' ? l.i : -1;
    return { t: t, pl: pl, name: pl >= 0 ? ST.plName(l, day) : '' };
  };
  // The days the strip can show: today and the six before, from the day they were born or came to town.
  W.dayPick = (p, today) => {
    const out = [], NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    for (let n = 0; n < 7; n++) { const d = today - n; if (d < p.b || (p.arr != null && d < p.arr)) break; out.push([n, n === 0 ? 'Today' : n === 1 ? 'Yesterday' : NAMES[ST.ymd(d).dow], d]); }
    return out;
  };
  // The time span of a block: "6 am–3 pm", or one hour: "12 pm".
  W.daySpan = (b) => (b.to - b.from === 1 ? ST.clock(b.from) : ST.clock(b.from) + '–' + ST.clock(b.to % 24));

  // ---------- little things (S1.5-D, D12) and a life in numbers (D17) ----------
  // W.little(p): the Little things card's rows [{ l, t }], from ST.lt (the same every time, changing only when life gives
  // a reason). Never empty: everyone has a middle name; a child has a favourite colour and what they want to be.
  const PETW = { dog: 'A dog person', cat: 'A cat person', both: 'Likes cats and dogs both', neither: 'Not really an animal person' };
  W.little = (p) => {
    if (!p || !ST.lt) return [];
    const a = Math.floor(((p.d || ST.T.day) - p.b) / 365.25), lt = (k) => ST.lt(p, k), out = [], add = (l, t) => { if (t) out.push({ l: l, t: cap(t) }); };
    if (a < 4) { add('Middle name', lt('middle')); if (a >= 1) add('Favorite thing', lt('toy')); if (a >= 2) add('Favorite color', lt('color')); return out; } // (a baby has no favourite colour, S7 review)
    if (a < 13) { add('Favorite color', lt('color')); add('Cereal', lt('cereal')); add('Wants to be', lt('dream')); add('Middle name', lt('middle')); add('Cats or dogs', PETW[lt('pet')]); add('To drink', lt('coffee')); return out; }
    add(a < 16 ? 'To drink' : 'Coffee', lt('coffee'));
    add('Eggs', lt('eggs'));
    add('Middle name', lt('middle'));
    add('Handwriting', lt('hand'));
    const s = lt('song'); if (s) add(ST.pro(p, 'His') + ' song at 16', '“' + s + '”');
    add('Cats or dogs', PETW[lt('pet')]);
    add('Mornings', lt('early') === 'early' ? 'Up with the sun' : 'Not a morning person');
    // How they talk (S12-B, D26): the saying they come back to, what they call people, and what stayed from where they
    // grew up; "like her mother" when they have it from a parent.
    if (ST.Z && ST.Z.voice && p.t) {
      const v = ST.Z.voice(p), like = (id) => (id >= 0 && P(id) ? ', like ' + ST.pro(p, 'his') + ' ' + (P(id).sex === 'f' ? 'mother' : 'father') : '');
      add('Says', '“' + v.say[0].replace(/\.$/, '') + '”' + like(v.from)); if (v.call && a >= 18) add('Calls people', '“' + v.call + '”' + like(v.cfrom));
      if (v.reg) add('Still says', '“' + v.reg[0] + '”, from ' + v.reg[2]);
      if (v.slang && a >= 28) add('Word from high school', '“' + v.slang + '”');
    }
    const t2 = p.hh >= 0 && ST.T.H[p.hh] && ST.T.H[p.hh].truck2; // (S8-B: a teen's own first car)
    if (t2 && t2.who === p.id) add('Drives', ST.truckW(t2)); else add('Drives', lt('truck')); // (S6-B: the household's truck, the colour the town knows it by)
    return out;
  };
  // For someone who has died the card tells them as they were: no "now", the past tense where a line needs it.
  const PASTL = { 'Says': 'Used to say', 'Calls people': 'Called people', 'Still says': 'Still said', 'Wants to be': 'Wanted to be' };
  const PASTT = { 'Up with the sun': 'Always up with the sun', 'Not a morning person': 'Never a morning person', 'Likes cats and dogs both': 'Liked cats and dogs both', 'Harder to read than it used to be': 'Harder to read in later years' };
  const little0 = W.little;
  W.little = (p) => {
    const out = little0(p); if (!p || !p.d) return out;
    return out.map((x) => ({ l: PASTL[x.l] || x.l, t: PASTT[x.t] || x.t.replace(/ now(,|$)/, '$1') }));
  };
  // (S17-A, D40: the saying they are behind.)
  { const o = W.little; W.little = (p) => { const L = o(p), s = p && (ST.T.say || []).find((x) => x[2] === p.id && !x[5]); return s ? L.concat({ l: 'The saying', t: '“' + cap(ST.phrase(ST.T, p.id)) + '”: that’s ' + ST.pro(p, 'him') }) : L; }; }
  // What a place is talking about this week (S12-B, D32): { news: [{ ev, t (s: in a sentence) }], ever: 'pie and knees and backs' or '' }, from
  // the same list the town's own talk is picked from (ST.placeTopics, sim14.js). Never a secret. Display only.
  W.placeTalk = (l, day) => W.cache('ptalk:' + l.i, () => {
    const T = ST.T, L = ST.placeTopics && ST.Z && ST.Z.evAbout ? ST.placeTopics(l.i, day) : [], out = { news: [], ever: '' }, seen = {};
    // (S12-C, D36: in the month before a vote the question itself comes first. ev -1 when nothing on record brought it up.)
    L.forEach((o) => { if (o.s !== 'issue') return; const t = (o.race ? 'the election, and ' : 'the vote on ') + ST.askW(o.k); out.news.push({ ev: o.ev, is: 1, race: o.race, d: o.d, t: cap(t), s: t }); });
    L.forEach((o) => { if (o.s === 'issue') return; const e = o.ev >= 0 ? T.ei[o.ev] : null; if (!e || ST.hushed(e)) return; const t = ST.Z.evAbout(T, e.i); if (seen[t]) return; seen[t] = 1; out.news.push({ ev: e.i, t: cap(t), s: t }); });
    out.ever = ST.list(L.filter((o) => o.ev < 0 && o.s !== 'issue').map((o) => ST.D.EVER[o.x].n)); return out;
  });
  // A big number in words: exact under 100, then to the nearest ten, then two figures ("something like 64,000"); a count
  // that can only say "at least" is rounded down, so it stays true.
  const round2 = (n, down) => { if (n < 100) return n; const f = n < 1000 ? 10 : Math.pow(10, Math.floor(Math.log10(n)) - 1); return (down ? Math.floor(n / f) : Math.round(n / f)) * f; };
  const NUMSAY = {
    work: (x, n) => n + ' hours at ' + x.what + (x.nt >= 100 ? ', ' + ST.num(round2(x.nt, false)) + ' of them on nights' : ''), coffee: (x, n) => n + ' cups of coffee at ' + x.what, church: (x, n) => n + ' Sundays in church',
    commute: (x, n) => n + ' miles driving to work in ' + x.what, bar: (x, n) => n + ' nights at ' + x.what, grave: (x, n) => n + ' Sunday visits to the cemetery',
    dog: (x, n) => n + ' walks with the dog', funerals: (x, n) => n + (x.n === 1 ? ' family funeral' : ' family funerals'), pies: (x, n) => n + ' dishes taken to a family after a death', school: (x, n) => n + ' days at school',
    days: (x, n) => n + ' days in ' + x.what + (x.found ? ', since the first families came' : ''), diapers: (x, n) => n + ' diapers', birthdays: (x, n) => n + (x.n === 1 ? ' birthday' : ' birthdays') + ' in town', sleep: (x, n) => n + ' hours asleep'
  };
  W.numLine = (x) => {
    const exact = x.k === 'funerals' || x.k === 'birthdays' || x.k === 'days', n = ST.num(exact ? x.n : round2(x.n, x.al));
    return cap((x.al && !(x.k === 'funerals') ? 'at least ' : exact ? '' : 'something like ') + NUMSAY[x.k](x, n));
  };
  // W.lifeNums(p): 3 to 5 lines for the Story tab's "A life in numbers" [{ t, pl }]: the ones that tell this life first,
  // then the ones every life has, to make at least three.
  W.lifeNums = (p, day) => {
    if (!p || !ST.Z || !ST.Z.counts) return [];
    const ls = ST.Z.counts(ST.T, p, day).lines, own = ls.filter((x) => !x.base).slice(0, 4), base = ls.filter((x) => x.base);
    const out = own.slice(); base.forEach((x) => { if (out.length < 3 || (x.k === 'days' && out.length < 5)) out.push(x); });
    return out.map((x) => ({ t: W.numLine(x), pl: x.pl, k: x.k }));
  };
  // The two biggest for an obituary: "In numbers: something like 64,000 hours at the mill and 9,000 cups of coffee at the diner."
  // A child's obituary leaves out the school days; "something like" is said once.
  W.obitNums = (p) => {
    const kid = p && p.d && p.d - p.b < 18 * 365.25;
    const ls = ST.Z && ST.Z.counts && p && p.d ? ST.Z.counts(ST.T, p, p.d).lines.filter((x) => !x.base && x.k !== 'funerals' && !(kid && x.k === 'school')).slice(0, 2) : [];
    if (!ls.length) return '';
    const parts = ls.map((x) => W.numLine(x).replace(/^./, (c) => c.toLowerCase()));
    if (parts.length === 2 && /^something like /.test(parts[0]) && /^something like /.test(parts[1])) parts[1] = parts[1].slice(15);
    return 'In numbers: ' + parts.join(' and ') + '.';
  };

  // ---------- right now (E51) ----------
  W.rightNow = (p, now, snap) => {
    const T = ST.T, w = snap && snap.where[p.id];
    if (!w) return { line: p.d ? 'Died in ' + ST.year(p.d) + '.' : p.aw ? 'No longer lives in town.' : '', why: '', ev: 0 };
    const l = w.pl >= 0 ? T.L[w.pl] : null;
    let line = ST.nowLine(p, w);
    if (l && /^on the usual stool at the counter$/.test(w.act)) line = 'A regular at the counter of ' + ST.plName(l);
    else if (l && w.act !== 'asleep' && w.act !== 'awake' && !/^At |\bat( |$)|\bin( |$)/i.test(line) && l.k !== 'home') line += ' at ' + ST.plName(l);
    else if (l && l.k === 'home' && HHof(p) && HHof(p).pl !== l.i && w.act !== 'asleep') line += ' at the ' + ST.hhName(T.H.find((h) => h.pl === l.i) || HHof(p)) + ' house';
    // The real company (S1-C): who else is there, by name when it is someone they know well enough. Only at a public
    // place: in the apartments, the trailer park or on a farm the others "there" are the neighbors, at their own homes.
    const ids = l && ST.isPublic(w.pl) ? (snap.at[w.pl] || []).filter((id) => id !== p.id) : [], others = ids.length;
    let pal = null; for (let i = 0; i < ids.length && others < 20; i++) { const q = T.P[ids[i]], r = p.r[ids[i]]; if (q && r && r[0] > 15 && (!pal || r[0] > p.r[pal.id][0])) pal = q; }
    if (pal) line += ', with ' + ST.full(pal) + (others === 2 ? ' and one other' : others > 2 ? ' and ' + (others - 1) + ' others' : '');
    else if (others === 1) line += ', with one other'; else if (others > 1 && others < 20) line += ', with ' + others + ' others'; else if (others >= 20) line += '. It’s busy';
    line += '.';
    // (getting sober years back is not news now: S7 review)
    const pw = W.publicWhy(p).filter((w) => !(w.t === 'Sober' && T.ei[w.ev] && T.day - T.ei[w.ev].d > 365))[0];
    let why = '', ev = 0;
    if (pw) {
      ev = pw.ev; const e = T.ei[ev], v = ST.hash(p.id, T.day, now.hour);
      // On their own page the person is called by first name, and the lead word is left out when the story already says it.
      const own = { p: (id, label) => (id === p.id ? p.fn : PLAIN.p(id, label)), f: PLAIN.f }, said = W.plainNames(ST.text(e, own));
      const lead = pw.t === 'Grieving' ? (v < 0.5 ? 'Still grieving. ' : 'Grieving. ') : pw.t === 'Sober' ? (/drink|sober|dry/i.test(said) ? '' : 'Sober now. ') : pw.t === 'Separated' ? (/separat/i.test(said) ? '' : 'Separated. ') : pw.t === 'Divorced' ? (/divorc/i.test(said) ? '' : 'Divorced. ') : '';
      why = lead + said;
      // A grudge says who and why in plain words, and if the drinking behind it is over, says that too (E23, E51).
      if (/^A grudge against /.test(pw.t)) { const g = W.grudges(p).find((x) => x.ev === pw.ev); if (g) why = g.plain + (g.sober ? ' ' + g.sober : ''); }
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
  // Roger's ways of saying the same thing (Y78): W.vary picks one he has not said lately.
  const LEAD1 = ['One thing made the paper today.', 'Just one story in the paper today.', 'Today’s paper has one story.'];
  const LEADBIG = ['Another one for the books!', 'Well, I didn’t see that coming.', 'Somebody write that down.'];
  // Big news that is bad news gets no cheer (a death, a wreck, a fire): its own plain leads.
  const BADK = { robbery: 1, badcheque: 1, lostcustomer: 1, board: 1, herdsick: 1, herdsale: 1, strike: 1, farmauction: 1, landsold: 1, closed: 1, recession: 1, laidoff: 1, layoffs: 1, millclosed: 1, cuts: 1, foreclosed: 1, evicted: 1 };
  const LEADBAD = ['Big news today, and not the good kind.', 'Hard news in the paper today.', 'Today’s paper has hard news.'];
  const STILL = ['Still the talk of the town.', 'In case you missed it.', 'People are still talking about this one.', 'You heard about this, right?', 'Folks keep bringing this one up.', 'This one’s still going round.', 'Did you catch this one?', 'Everybody’s still on about this.'];
  const QUIETDAY = [{ text: 'Quiet day. Small towns have them.', pose: 'talk', act: null, arg: null, label: '' }, { text: 'Nothing much going on. I like it that way.', pose: 'talk', act: null, arg: null, label: '' }, { text: 'A slow day in town. Even the dogs are napping.', pose: 'idle', act: null, arg: null, label: '' }];
  // The same for a death or a loss: never as gossip.
  const STILLSAD = ['It’s still on everybody’s mind.', 'Nobody’s forgotten this one.', 'I keep thinking about this one.', 'The town’s a little quieter since.', 'Folks are still sorry about this one.', 'Some news takes a while.', 'I’m still sorry about this one.', 'People are being kind this week.'];
  W.ROGERVARY = { LEAD1: LEAD1, LEADBIG: LEADBIG, LEADBAD: LEADBAD, STILL: STILL, STILLSAD: STILLSAD, QUIETDAY: QUIETDAY };
  // A child under five who died (S7-D, Y4): Roger says nothing about it beyond staying close (the R42 rule), never a
  // joke and never the cause; the toast shows no frog.
  W.childLoss = (e) => { if (!e) return false; if (e.k === 'death') return !!(e.x && e.x.a != null && e.x.a < 5); if (e.k !== 'funeral') return false; const q = ST.P(e.w[0]); return !!(q && q.d && q.d - q.b < 5 * 365.25); };
  // Nor about a baby lost, or anyone under 18 expecting and what comes of it (S8-A, R40): D.TEENPREG, ST.teenPreg.
  // Nor about a house where someone gets hurt, and what comes of it (S8-C, R42): the leaving, the police, the case, the
  // jail and the divorce that follow.
  const NICEK = { thin: 1, cough: 1, limp: 1, drink: 1 }; // (what people notice that isn’t that: S16-C)
  const HARDK = { noticed2: 1, hardhouse: 1, leftwith: 1, steppedin: 1, policecall: 1, gothelp: 1, wentback: 1 };
  const AFTERK = { jailed: 1, released: 1, divorce: 1, reunited: 1, verdict: 1, charged: 1 };
  W.hardNews = (e, n) => { if (!e) return false; const x = e.x || {}; if (e.k === 'divorce' && e.w.length > 1 && hardPair(e.w[0], e.w[1])) return true; if ((HARDK[e.k] && !(e.k === 'noticed2' && NICEK[x.k])) || (e.k === 'planted' && x.ro) || (x.k === 'assault' && x.cs != null)) return true; return !!AFTERK[e.k] && (n || 0) < 3 && (e.c || []).some((i) => { const c = ST.T.ei[i]; return !!c && (HARDK[c.k] || AFTERK[c.k]) && W.hardNews(c, (n || 0) + 1); }); };
  // Two whose house was a hard one, whatever a story about them gives as its cause (S9 review: a divorce out of one had
  // "Next up." from Roger).
  const hardPair = (a, b) => (W.cache('hardpairs', () => { const o = {}; ST.T.E.forEach((e) => { if (e.k === 'hardhouse') o[Math.min(e.w[0], e.w[1]) + '.' + Math.max(e.w[0], e.w[1])] = 1; }); return o; }))[Math.min(a, b) + '.' + Math.max(a, b)] === 1;
  // Nor about the war and what it did, or the days of a great loss (S10-A, R68, R70): he is there, and that is all.
  const WARK = { killedaway: 1, missing: 1, memorial: 1, warhome: 1, drafted: 1, ran: 1 };
  W.warNews = (e) => !!e && (!!WARK[e.k] || e.k === 'lockdown' || ((e.k === 'death' || e.k === 'funeral') && !!(e.x && (e.x.c === 'the virus' || e.x.lot))) || (e.k === 'worldday' && e.x.k !== 'moon' && e.x.k !== 'nixon') || ((e.k === 'death' || e.k === 'funeral') && !!(e.x && (e.x.war || e.x.c === 'the war' || (P(e.w[0]) && P(e.w[0]).cz === 'the war')))));
  // (Nor about somebody going under again when the dog that got them through has died: S13-C.)
  // (What was never said, and what was said too late to help, S17-C: he leaves those alone.)
  W.hushRoger = (e) => !!e && (e.k === 'pupsgone' || e.k === 'shelterend' || e.k === 'tippedback' || e.k === 'nevertold' || (e.k === 'toldat' && (e.x.k === 'ill' || e.x.k === 'lost'))) || W.childLoss(e) || W.warNews(e) || W.hardNews(e) || !!(e && (e.k === 'stillborn' || e.k === 'miscarried' || ST.teenPreg(e)));
  // (S7 review: in his own bubble, "Roger stays close." read as Roger talking about himself)
  const QUIETK = { text: 'I’m here.', pose: 'sad' };
  W.QUIET = QUIETK;
  // An animal's death: Roger says it the day it happens, softly, and leaves it at that. The last words, or ''.
  W.petGone = (e) => (e.k !== 'diedold' && e.k !== 'putdown' && e.k !== 'hitbycar' && (e.k !== 'coyote' || e.x.hens) ? '' : e.x.a === 'dog' ? 'Good dog. The best.' : e.x.a === 'cat' ? 'That was a good cat.' : 'That was a good horse.');
  W.rogerLine = (A, n) => {
    use(A); n = n || 0; const now = A.now(), T = ST.T, V = A.V || {};
    // Someone is missing right now: nothing else, and no cheer (S9 review).
    const sr0 = W.searching(now); if (sr0) return { text: sr0.who.length + ' people are out looking for ' + P(sr0.p).fn + ' right now. I’m staying by the phone.', pose: 'sad', act: 'showmap', arg: sr0.pl, label: 'See the Map' };
    // The two things that come first on the day they happen: whoever was missing is found, the strike is over.
    { const E = ST.T.E; for (let i = E.length - 1; i >= 0 && E[i].d >= now.day; i--) { const e = E[i]; if (!ST.visible(e, now)) continue; if (e.k === 'found' && P(e.w[0])) return { text: P(e.w[0]).fn + ' is found, and safe. Everybody can go home now.', pose: 'talk', act: 'event', arg: e.i, label: 'Read what happened' }; if (e.k === 'strikeend') return { text: 'The strike at the mill is over, after ' + e.x.n + ' days. ' + (e.x.sh ? 'And the mill is closing.' : e.x.won ? 'They got their raise.' : 'They went back with nothing.'), pose: e.x.won ? 'cheer' : 'sad', act: 'event', arg: e.i, label: 'Read what happened' }; } }
    if (A.S.paused) return { text: 'Town’s on pause. Tap me to wake it up.', pose: 'sleep', act: 'roger', arg: 'wake', label: 'Wake it up' };
    if (n === 0) {
      const nt = W.nextThing(A);
      if (nt.k === 'meet') {
        const m = W.meetState(A);
        return m.met ? { text: 'You’ve met ' + m.met + ' of them. ' + m.left + ' still to go. Shall we carry on?', pose: 'wave', act: 'meet', arg: 'all', label: 'Carry on' }
          : { text: m.N + ' people live here, and you haven’t met them yet. I can introduce you.', pose: 'wave', act: 'meet', arg: 'top', label: 'Meet the town' };
      }
      if (nt.k === 'catch' && ST.UI && ST.UI.awayEvents) {
        const evs = ST.UI.awayEvents(A).filter((e) => !W.hushed(e) && !ST.teenPreg(e)), top = evs.find((e) => e.m >= 2);
        // The same words every morning would wear thin (Y78): the opening, the lead and the quiet ending each vary.
        const fk = V.away ? V.away.from && V.away.from.day != null ? V.away.from.day + '.' + V.away.from.hour : String(V.away.from) : '';
        const so = { went: (span, name) => W.vary('roger:went', [span + ' went by in ' + name + '.', span + ' passed in ' + name + '.', span + ' came and went in ' + name + '.'], fk),
          quiet: W.vary('roger:awayq', ['Nothing much happened.', 'Not a lot to report.', 'All quiet, mostly.', 'Nobody did anything too exciting.', 'Small towns have their quiet spells.'], fk),
          big: W.vary('roger:awayb', ['The big news: ', 'The biggest thing: ', 'Here’s the big one: '], fk), most: W.vary('roger:awaym', ['Mostly this: ', 'The main thing: ', 'Here’s what happened: '], fk) };
        if (evs.some(W.hushRoger)) return { text: QUIETK.text, pose: QUIETK.pose, act: 'wheel', arg: 'catch', label: 'See what happened' };
        const t = firstSentences(W.plainNames(ST.awayStory(evs, V.away, PLAIN, so)), 2, 170);
        return { text: t, pose: top ? W.poseFor(top) : 'wave', act: 'wheel', arg: 'catch', label: 'See what happened' };
      }
      return W.cache('roger0', () => {
        const today = T.E.filter((e) => e.d === now.day && e.m >= 2 && ST.visible(e, now) && ST.printable(e)).sort((a, b) => b.m - a.m || b.h - a.h);
        if (today.length && today.some(W.hushRoger)) { const c0 = today.find(W.hushRoger); return { text: QUIETK.text, pose: QUIETK.pose, act: 'event', arg: c0.i, label: 'Read it' }; }
        if (today.length && W.petGone(today[0])) return { text: firstSentences(say(today[0]) + ' ' + W.petGone(today[0]), 3, 200), pose: 'sad', act: 'event', arg: today[0].i, label: 'Read it' };
        if (today.length) {
          const N = numw(today.length), nl = N.toLowerCase(), t0 = today[0], pz = W.poseFor(t0), ct = ST.cat(t0), bad = pz === 'sad' || pz === 'squint' || ct === 'loss' || ct === 'trouble' || ct === 'weather' || BADK[t0.k];
          const lead = W.vary(today.length === 1 ? (t0.m >= 4 ? (bad ? 'roger:bad' : 'roger:big') : 'roger:one') : 'roger:many', today.length === 1 ? (t0.m >= 4 ? (bad ? LEADBAD : LEADBIG) : LEAD1) : [N + ' things made the paper today.', nl === 'two' ? 'Two stories in the paper today.' : N + ' stories in today’s paper.', 'The paper has ' + nl + ' stories today.'], t0.i);
          return { text: firstSentences(lead + ' ' + say(t0), 2, 170), pose: W.poseFor(t0), act: 'event', arg: t0.i, label: 'Read it' };
        }
        const e = nt.e && !W.hushRoger(nt.e) ? nt.e : null;
        if (e) {
          // The same stories on top for days (Y78): he goes round the top three, the biggest first, then tells them
          // again a new way ("Still the talk of the town."), so no line comes back within two weeks while he can help it.
          const picks = W.heroPicks(A, 6).filter((x) => !W.hushRoger(x) && !(W.petGone(x) && x.d < now.day)).slice(0, 3), vs = [];
          // The leads start at a different one each day, so no one opener crowds out the rest.
          const off = ((now.day % STILL.length) + STILL.length) % STILL.length, still = STILL.slice(off).concat(STILL.slice(0, off));
          [''].concat(still).forEach((l0) => picks.forEach((x) => { if (l0 && x.d >= now.day) return; const lead = l0 && ST.cat(x) === 'loss' ? STILLSAD[STILL.indexOf(l0)] : l0; vs.push({ text: firstSentences((lead ? lead + ' ' : '') + say(x), lead ? 3 : 2, 170), pose: W.poseFor(x), act: 'event', arg: x.i, label: 'Read what happened' }); }));
          if (vs.length) return W.vary('roger:hero', vs, picks.map((x) => x.i).join(','), 14, { start: 0 });
        }
        const m = ST.townMood(now), mw = m.word.toLowerCase(), feels = (mw === 'grieving' ? 'The town is ' : 'The town feels ') + mw;
        if (!m.why || W.hushed(m.why) || W.hushRoger(m.why)) { const q = W.vary('roger:quiet', [feels + ' today.', (mw === 'grieving' ? 'Folks are ' : 'Folks seem ') + mw + ' today.', 'The mood in town today: ' + mw + '.'], mw); return { text: q, pose: 'talk', act: m.why ? 'event' : null, arg: m.why ? m.why.i : null, label: m.why ? 'Why' : '' }; }
        return { text: feels + ' today. ' + firstSentences(say(m.why), 1, 120), pose: 'talk', act: 'event', arg: m.why.i, label: 'Why' };
      });
    }
    return W.cache('roger:' + n, () => {
      const lines = [];
      const otd = ST.onThisDay(now);
      if (otd && !W.hushed(otd) && !W.hushRoger(otd)) lines.push({ text: 'On this day in ' + ST.year(otd.d) + ': ' + firstSentences(say(otd), 1, 140), pose: W.poseFor(otd), act: 'event', arg: otd.i, label: 'Read it' });
      ST.doors(now).filter((d) => !d.sec).forEach((d) => lines.push({ text: d.lbl + ': ' + W.plainNames(d.t), pose: 'talk', act: d.act[0], arg: d.act[1], label: 'Show me' }));
      (ST.records() || []).forEach((r) => lines.push({ text: r[0] + ': ' + r[1] + '.', pose: 'cheer', act: r[2] >= 0 ? 'person' : 'go', arg: r[2] >= 0 ? r[2] : 'records', label: r[2] >= 0 ? 'Who?' : 'Records' }));
      (T.lore || []).forEach((l) => { const e = T.ei[l.ev], t = e && !W.hushed(e) ? ST.loreLine(l) : ''; if (t) lines.push({ text: 'People still say: “' + t + '”', pose: 'talk', act: 'event', arg: e.i, label: 'The real story' }); });
      ST.comingUp(now, 7).filter((x) => !x.sec && !x.tn).forEach((x) => lines.push({ text: 'Coming up ' + (ST.whenWord ? ST.whenWord(x.d - now.day, x.d) : ST.dateStr(x.d)).toLowerCase() + ': ' + W.plainNames(x.t), pose: 'point', act: 'go', arg: 'coming', label: 'Coming up' }));
      // What they are talking about at the diner, the salon or the bar this week (S12-B, D32): only what the whole town may
      // know (W.placeTalk leaves out every secret), and never hard news.
      T.L.filter((l) => (l.k === 'diner' || l.k === 'salon' || l.k === 'bar') && l.biz && !l.biz.closed).forEach((l) => { const x = W.placeTalk(l, now.day).news.find((o) => { if (o.is) return true; const e = T.ei[o.ev]; return e && ST.printable(e) && !W.hushRoger(e) && ST.cat(e) !== 'loss' && !e.w.some((id) => P(id) && e.d - P(id).b < 6574); }); if (x) lines.push({ text: 'At ' + ST.plName(l) + ' they’re talking about ' + x.s + '.', pose: 'talk', act: 'place', arg: l.i, label: 'Listen in there' }); });
      // A mind changed over the counter this week (S12-C, D36): what people say out loud about a vote is no secret.
      { const m = (T.mc || []).filter((x) => x[4] >= now.day - 7 && x[4] < now.day && x[5] >= 0 && T.L[x[5]] && P(x[1]) && P(x[3]) && here(P(x[1]))).pop(); if (m) lines.push({ text: W.plainNames(ST.full(P(m[3]))) + ' got ' + W.plainNames(ST.full(P(m[1]))) + ' thinking again about ' + ST.askW(m[0]) + '.', pose: 'talk', act: 'place', arg: m[5], label: 'Where they talked' }); }
      // A follower's own people short of sleep over a baby (S16-A, D3). Never a word from him about anybody's weight.
      (T.follow || []).map(P).filter((p) => p && here(p) && ST.tired(p) && ST.age(p, now.day) >= 18 && !p.ill && p.grief < 60).forEach((p) => { const w = ST.tiredWhy(p); if (w && w.k === 'baby' && w.ev > 0 && ST.printable(T.ei[w.ev]) && !W.hushRoger(T.ei[w.ev])) lines.push({ text: first(p) + ' hasn’t slept a whole night in weeks. That baby has opinions.', pose: 'talk', act: 'person', arg: p.id, label: 'See ' + first(p) }); });
      // Somebody they follow who is off cigarettes (S16-C, D7).
      (T.follow || []).map(P).filter((p) => p && here(p) && ST.age(p, now.day) >= 18 && p.quit && p.quit[3] > 0 && now.day - p.quit[3] < 365).forEach((p) => { const n = now.day - p.quit[3] + 1; if (n > 2) lines.push({ text: 'Day ' + n + ' without a cigarette for ' + first(p) + '. I’m proud of ' + ST.pro(p, 'him') + '.', pose: 'cheer', act: 'person', arg: p.id, label: 'See ' + first(p) }); });
      // The flu (S16-B, D5): only while nobody has it on the lungs.
      { const f = W.goingAround(now); if (f && !T.live.some((i) => { const g = P(i).cg; return g && g[0] === 'pneu' && g[3] < 2; })) lines.push({ text: f.t + '. I’m washing my hands. All four of them.', pose: 'squint', act: 'event', arg: f.e, label: 'See it' }); }
      // A saying (S17-A, D40), while the one it is named for is here and well enough to laugh about it.
      W.sayings().filter((s) => !s.over).forEach((s) => { const p = P(s.id); if (!p || !here(p) || p.ill || p.low || p.grief > 40) return; lines.push({ text: '“' + s.ph + '.” ' + first(p) + ' laughs about it now. Mostly.', pose: 'blush', act: 'event', arg: s.ev, label: 'Where it came from' }); });
      // Something somebody said once, looked up by the Ledger this week (S17-B, D28).
      { for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= now.day - 6; i--) { const e = T.E[i], p = e.k === 'predcheck' && e.x.pr && ST.visible(e, now) ? P(e.w[0]) : null; if (p && here(p) && e.x.how !== 'broke') { lines.push({ text: (ST.year(e.d) === e.x.y ? 'Earlier this year ' : 'In ' + e.x.y + ' ') + first(p) + ' said, “' + ST.quoteText(e.x.q[0], e.x.q[1]) + '” ' + (e.x.ok ? 'And here we are.' : 'Well. It was worth saying.'), pose: e.x.ok ? 'cheer' : 'talk', act: 'event', arg: e.i, label: 'See it' }); break; } } }
      // Two they follow, or one of them, not speaking (S17-A, D29).
      (T.follow || []).map(P).filter((p) => p && here(p)).forEach((p) => { const x = W.notSpeaking(p, now.day), e = x && T.ei[x.ev]; if (x && !W.hushRoger(e)) lines.push({ text: first(p) + ' and ' + first(P(x.id)) + ' aren’t speaking. One of them will have to go first.', pose: 'sad', act: 'event', arg: x.ev, label: 'See it' }); });
      if (!lines.length) return W.vary('roger:hush', QUIETDAY, n);
      // Each tap tells another true thing; one told in the last two weeks waits its turn (Y78).
      return W.vary('roger:tap', lines, n);
    });
  };

  // S8-A (R40): "Lost one in 1979" for the family card (Only you know), each with its event; and "Trying for a baby since
  // 1981" on both pages: two years married, no child, and they want one (the same wish that makes a couple adopt).
  W.lostOne = (p) => ST.T.E.filter((e) => e.k === 'miscarried' && e.w.indexOf(p.id) >= 0).map((e) => ({ ev: e.i, y: ST.year(e.d), text: 'Lost one in ' + ST.year(e.d), other: e.w[0] === p.id ? (e.w[1] != null ? e.w[1] : -1) : e.w[0] }));
  W.trying = (p) => {
    const T = ST.T, s = p.sp >= 0 ? P(p.sp) : null, h = p.hh >= 0 ? T.H[p.hh] : null; if (!s || p.d || s.d || p.sep || s.sex === p.sex || s.hh !== p.hh || !h || !ST.wantsKid(h)) return '';
    const w = p.sex === 'f' ? p : s; if (p.kids.length || s.kids.length || (w.preg && w.preg.told) || T.day - (p.ms || T.day) < 730 || ST.age(w, T.day) >= 45) return '';
    return 'Trying for a baby since ' + ST.year(p.ms);
  };
  // Twins: the other one, or null (their births, a few minutes apart).
  W.twinOf = (p) => { const e = p.bEv > 0 ? ST.T.ei[p.bEv] : null, o = e && e.x && e.x.tw != null ? P(e.x.tw) : null; return o || null; };

  // ---------- everything only you know, as one flat list (stage 1 helper, grouped in stage 3) ----------
  W.secretList = (now) => W.cache('secrets:' + now.hour, () => {
    const T = ST.T, S = ST.secrets(now), out = [];
    const add = (key, id, other, cat, text, w, more) => { if (id == null || !P(id) || !here(P(id))) return; out.push({ key: key, id: id, other: other != null && other >= 0 && P(other) ? other : -1, cat: cat, text: text, w: w, more: more || '' }); };
    S.rumors.forEach((r) => {
      // A wrong story made out of half a talk (S12-C, D33): it says so, and who made it up.
      if (!r.ab.length && r.v[0].tw === 2) { const w = r.v[0].w, e = T.ei[r.ev], n = Object.keys(r.kn).map(Number).filter((id) => P(id) && here(P(id))).length; add('r' + r.i, w[0], w[1], 'wrong', W.plainNames(ST.rumorText(r, 0, PLAIN)) + '. It isn’t true.' + (e && e.k === 'misheard' ? ' ' + P(e.w[0]).fn + ' heard half a talk and made up the rest.' : '') + (n > 1 ? ' ' + (n >= 20 ? 'Plenty of people' : W.numw(n) + ' people') + ' have heard it.' : ''), 3, 'Since ' + ST.year(r.born)); return; }
      if (r.k === 'drinking' && r.ab.every((id) => P(id).drink < 2)) return;
      if (r.k === 'hard') return; // (one card a house, below)
      const kn = Object.keys(r.kn).map(Number).filter((id) => P(id) && here(P(id)) && r.ab.indexOf(id) < 0).length;
      const t = W.plainNames(ST.rumorText(r, 0, PLAIN)) + '. ' + (kn === 0 ? 'Nobody else knows.' : kn === 1 ? 'One other person knows.' : kn >= 20 ? 'Plenty of people have heard.' : kn + ' others know.');
      const cat = r.k === 'affair' ? 'affair' : r.k === 'debt' ? 'money' : r.k === 'drinking' ? 'health' : r.k === 'theft' || r.k === 'jail' || r.k === 'arson' ? 'crime' : r.k === 'blood' || r.k === 'past' ? 'blood' : 'family';
      // Who it would hurt if it came out (not the one it is about), and since when.
      const hurt = (ST.hurts ? ST.hurts(r) : []).filter((id) => r.ab.indexOf(id) < 0 && r.kn[id] == null && P(id));
      const more = (hurt.length ? 'Would hurt ' + ST.list(hurt.slice(0, 3).map((id) => P(id).fn)) + ' · ' : '') + 'Since ' + ST.year(r.born);
      add('r' + r.i, r.ab[0], r.ab[1], cat, t, r.k === 'affair' || r.k === 'blood' ? 5 : 3, more);
    });
    S.cases.forEach((c) => add('c' + c.i, c.cu, c.wrong ? c.def : -1, 'crime', 'Did the ' + ST.CASEWORD[c.k] + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : '') + ' in ' + ST.year(c.d) + (c.wrong && P(c.def) ? '. ' + ST.full(P(c.def)) + ' was convicted instead.' : c.st === 'cold' ? '. The case went cold.' : '. Nobody knows.'), 5));
    S.babies.forEach((p) => add('b' + p.id, p.id, p.preg.um ? p.preg.fa : p.sp, 'family', 'Expecting a baby, due in ' + ST.MON[ST.ymd(p.preg.due).m] + '. Has not told anyone.', 4));
    S.wills.forEach((p) => add('w' + p.id, p.id, p.will.m, 'money', 'Has a will that leaves most to ' + ST.full(P(p.will.m)) + (p.will.c.length ? ', and cuts out ' + ST.list(p.will.c.filter((id) => P(id)).map((id) => ST.full(P(id)))) : '') + '.', p.will.c.length ? 3 : 2));
    S.loans.forEach((d) => add('l' + (T.D || []).indexOf(d), d.b, d.a, 'money', 'Owes ' + ST.full(P(d.a)) + ' ' + ST.cash(d.amt, d.d) + ' since ' + ST.year(d.d) + '. Nobody else knows.', 2));
    S.favs.forEach((p) => add('f' + p.id, p.id, p.fav, 'family', 'Has a favorite child: ' + P(p.fav).fn + '.', 1));
    S.low.forEach((p) => add('o' + p.id, p.id, -1, 'health', 'Having a bad time of it, quietly, and keeping away from people.', 2));
    // A house where someone gets hurt (S8-C, R42).
    T.H.forEach((h) => { const hh = h.hard != null && !h.gone ? W.hardHouse(h) : null; if (hh) add('hh' + h.i, hh.by, hh.id, 'home', hh.text + ' ' + hh.sub, 5); });
    // On the pills, and under a lot of strain (S2), from everyone living here.
    T.live.forEach((id) => {
      const p = P(id); if (!p || p.d || p.aw) return;
      const fm = W.landDebt(p); if (fm) add('fd' + p.id, p.id, -1, 'money', fm.text + ' ' + fm.sub, 2);
      const pl = p.pill ? W.pills(p) : null; if (pl) add('pp' + p.id, p.id, -1, 'health', pl.text + ' ' + pl.sub, p.pill >= 2 ? 3 : 2);
      const sx = W.strain(p); if (sx) add('sx' + p.id, p.id, -1, 'health', sx.text + (sx.why ? ' It started with this: ' + sx.why : ''), 2);
      const se = W.settled(p); if (se && T.ei[se.ev].w[0] === p.id) add('se' + p.id, p.id, -1, 'money', se.text + ' ' + se.sub, 2);
      // A baby lost that nobody was told of, and a couple waiting for one (S8-A, R40).
      if (p.sex === 'f') { const lb = W.lostOne(p); lb.forEach((x) => add('lo' + x.ev, p.id, x.other, 'health', x.text + ' and told almost no one.', 2)); const tb = W.trying(p); if (tb) add('tr' + p.id, p.id, p.sp, 'blood', tb + '.', 1); }
      // A dream given up (S7-A, R14), and who goes to the Tuesday meeting.
      const dm = p.dr && p.dr.ok === -1 ? W.dream(p) : null; if (dm && dm.ev > 0) add('dg' + p.id, p.id, -1, 'family', ST.text(T.ei[dm.ev]), 1);
      if (ST.aaOf && ST.aaOf(T, p)) add('aa' + p.id, p.id, p.spn, 'health', ST.full(p) + ' goes to the Tuesday meeting at the church' + (p.spn >= 0 && P(p.spn) ? ', sponsored by ' + ST.full(P(p.spn)) : '') + '.', 1);
    });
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
  const she = (p) => ST.pro(p, 'he'), her = (p) => ST.pro(p, 'his'), him = (p) => ST.pro(p, 'him');
  const listAnd = (a) => (a.length <= 1 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const lcw = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const lw = W.lcNum = (n) => (n < lcw.length ? lcw[n] : String(n));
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
    now = now || nowOf(); const T = ST.T, c = T.council || {}, f = first(p), He = ST.pro(p, 'He');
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
        const nm = pa.map((q, i) => (here(q) ? (same && i === 1 ? first(q) + ' ' + q.ln : first(q)) : (q.d ? ST.lateW(q) : '') + ST.full(q)));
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
    if (d < 14) return { n: String(Math.max(0, d)), u: d === 1 ? 'day old' : 'days old' };
    if (d < 60) return { n: String(Math.floor(d / 7)), u: 'weeks old' };
    const m = Math.max(2, Math.floor(d / 30.44)); return { n: String(m), u: 'months old' };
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
    if ((T.council || {}).mayor === p.id) return { text: W.vary('deck:mayor', [f + ' is the mayor. Keep an eye on ' + him(p) + '.', 'Meet the mayor. ' + f + ' runs this town, more or less.', f + ' is the mayor. Every vote goes through ' + him(p) + '.'], p.id), pose: 'point' };
    const link = W.linkLine(p, o.recent || cards.slice(Math.max(0, k - 12), k).map((c) => c.id).reverse(), now);
    if (link && / ago\?|^That was /.test(link)) return { text: link, pose: 'point' };
    const c = cards[k];
    if (c && c.i === 2 && c.n >= 4 && cards[k - 1] && cards[k - 2] && [cards[k - 1], cards[k - 2]].every((x) => x.h === c.h && P(x.id).ln === p.ln)) return { text: W.vary('deck:third', ['Third ' + p.ln + ' in a row. Big family.', 'Another ' + p.ln + '. That’s three in a row.', 'Three ' + ST.plural(p.ln) + ' and counting.'], p.id), pose: 'talk' };
    const sec = W.secretList(now).filter((s) => s.id === p.id && s.w >= 5)[0];
    if (sec) return { text: W.vary('deck:secret', ['Ooh. Tap ' + f + '’s secret.', f + ' is hiding something. Tap the secret.', 'Psst. ' + f + ' has a secret. Tap it.'], p.id), pose: 'point' };
    if (link) return { text: link, pose: 'cheer' };
    if (ST.hash(T.seed, k, 41) > 0.45) return null;
    if (p.grief > 60 && age >= 5) return { text: W.vary('deck:grief', ['Go gently with ' + f + '. ' + ST.pro(p, 'He') + ' just lost someone.', f + ' is grieving. Be kind.', 'A hard time for ' + f + '. ' + ST.pro(p, 'He') + ' just lost someone.'], p.id), pose: 'sad' };
    if (age < 1) return { text: W.vary('deck:baby', ['One of the newest people in town.', 'Brand new. Hasn’t met anyone yet either.', 'The newest kind of neighbor.'], p.id), pose: 'cheer' };
    if (ST.year(p.b) < T.founded && age >= 80) return { text: W.vary('deck:old', ['Older than the town itself.', 'Here before the town was.', 'Born before the town had a name.'], p.id), pose: 'surprised' };
    if (p.job && p.job.role === 'owner') { const nm = ST.plName(T.L[p.job.pl]); return { text: W.vary('deck:owner', [f + ' owns ' + nm + '.', nm + ' is ' + f + '’s place.', f + ' runs ' + nm + '.'], p.id), pose: 'talk' }; }
    if (k % 11 === 0 && N && met > 1 && met < N) return { text: W.vary('deck:count', [cap(lw(met)) + ' met. ' + (N - met) + ' to go. No rush.', cap(lw(met)) + ' down, ' + (N - met) + ' to go.', 'That’s ' + lw(met) + ' so far. Take your time.'], met), pose: 'talk' };
    return null;
  };

  // One line of history for the screen where the past is written: the first sentence, 78 characters at most, else none.
  W.historyLine = (e) => {
    let t = (say(e).match(/^[^.!?]+[.!?]/) || [say(e)])[0].trim();
    if (t.length > 78) t = t.replace(/,[^,]*$/, '.');
    return t.length <= 78 ? t : '';
  };

  // ======== Stage 3A: people with depth (family lines, roles, moods, grudges, a whole life, homes) ========
  // Names in these lines carry link marks (the same marks UI.LINK makes); UI.linked turns them into buttons and
  // W.plainNames into plain words.
  const mk = W.mk = (id, label) => '\u0001' + id + '|' + label + '\u0002';
  const Cap = cap;
  const yearOf = (e) => (e ? ST.year(e.d) : '');
  const parentWord = (p, q) => (p.pa.indexOf(q.id) >= 0 ? (q.sex === 'f' ? 'Mom' : 'Dad') : null);

  // E14: "Married to Kathy · Dad to Travis and Jessica", "Widow of Herbert (2026)". { text (marked), plain, short, ids }
  // ids: up to three people to show as faces (they can be tapped). short: the first part, for a People row.
  W.famLine = (p) => {
    const T = ST.T, parts = [], ids = [], f = p.sex === 'f', day = T.day, age = ST.age(p, day);
    const nm = (q) => mk(q.id, q.ln === p.ln || q.ln === p.bn ? first(q) : first(q) + ' ' + q.ln + (ST.sfx ? ST.sfx(q) : ''));
    const sps = W.spouses(p), now = sps.now.map(P).filter(Boolean)[0];
    if (now) {
      parts.push((p.sep && !p.d ? 'Separated from ' : 'Married to ') + nm(now) + (now.d || p.d ? '' : now.jail ? ', in jail' : !here(now) && here(p) ? ', who lives away' : ''));
      ids.push(now.id);
    } else {
      const late = sps.late.length ? P(sps.late[sps.late.length - 1]) : null;
      if (late) { parts.push((f ? 'Widow of ' : 'Widower of ') + nm(late) + ' (' + ST.year(late.d) + ')'); ids.push(late.id); }
      else if (sps.ex.length) { const x = P(sps.ex[sps.ex.length - 1]); parts.push('Divorced from ' + nm(x)); }
      const dt = p.dt >= 0 && !p.d ? P(p.dt) : null;
      if (dt && !dt.d) { const sc = W.secretPair(p); parts.push((p.eng ? 'Engaged to ' : sc ? 'Seeing ' : 'Going out with ') + nm(dt) + (sc ? ' (only you know)' : '')); ids.push(dt.id); }
    }
    const kids = p.kids.map(P).filter((k) => k && !k.d).sort((a, b) => a.b - b.b);
    if (kids.length) {
      const names = kids.map((k) => mk(k.id, first(k)));
      parts.push((f ? 'Mom' : 'Dad') + ' to ' + listAnd(names.length > 3 ? names.slice(0, 2).concat([lw(names.length - 2) + ' more']) : names));
      kids.filter((k) => here(k)).slice(0, 3).forEach((k) => ids.push(k.id));
    }
    if (!kids.length && (!parts.length || age < 18)) {
      const pa = p.pa.filter((id) => id >= 0 && P(id)).map(P);
      if (pa.length) {
        const same = pa.length === 2 && pa[0].ln === pa[1].ln && !pa[0].d && !pa[1].d;
        const one = (q) => (q.d && !p.d ? ST.lateW(q) + mk(q.id, ST.full(q)) : nm(q));
        parts.push((f ? 'Daughter' : 'Son') + ' of ' + (same ? mk(pa[0].id, first(pa[0])) + ' and ' + mk(pa[1].id, first(pa[1]) + (pa[1].ln !== p.ln ? ' ' + pa[1].ln : '')) : listAnd(pa.map(one))));
        pa.forEach((q) => { if (!q.d) ids.push(q.id); });
      }
    }
    // A child who died young: how long they lived (S7-D, Y4).
    if (p.d && p.d - p.b < 5 * 365.25) parts.push('Lived ' + (p.d - p.b < 365.25 ? ST.babyLived(p, p.d) : (age === 1 ? 'a year' : lw(age) + ' years')));
    if (!parts.length) parts.push(p.d ? 'No family on record' : age >= 18 ? 'No family left in town' : 'Living with family');
    const text = parts.join(' · '), plain = W.plainNames(text);
    return { text: text, plain: plain, short: W.plainNames(parts[0]), ids: ids.filter((id, i, a) => a.indexOf(id) === i).slice(0, 3) };
  };

  // S3-A (R26): what the town thinks of the family name someone was born with. { ln, s, word, line } or null.
  W.famWord = (s) => (s >= 8 ? 'well thought of' : s <= -8 ? 'a hard name' : 'mixed');
  W.famName = (p) => {
    const T = ST.T, f = p && T.fam ? T.fam[p.bn] : null; if (!f) return null;
    return { ln: p.bn, s: f.s, word: W.famWord(f.s), line: 'The ' + p.bn + ' name: ' + W.famWord(f.s) };
  };
  // S6-C (R27): what the town calls someone: { text, short, ev (the event, or the rumour's), r (a rumour index), wrong
  // (it was never true: Only you know), sign }. Null with no tag.
  // (wt: what the player is told when the name isn’t fair. A wreck did happen; whose fault it was is another matter: S17-B, D20.)
  W.tagLine = (p) => {
    if (!p || !p.tag || !ST.tagWords) return null;
    const w = ST.tagWords(p.tag, p), f = ST.tagRef(p.tag); if (!w || !f) return null;
    return { text: w[0], short: w[1], ev: f.e ? f.e.i : f.r.ev, r: f.r ? f.r.i : -1, wrong: !p.tag[3], wt: f.e && f.e.k === 'crash' ? 'It wasn’t ' + ST.pro(p, 'his') + ' fault.' : 'It was never true.', sign: p.tag[2], since: p.tag[1] };
  };
  // S6-C (R28): the town's characters, [{ k, id, word }] in their order.
  W.chars = () => { const c = ST.T.chars, out = []; if (!c || !ST.CHK) return out; ST.CHK.forEach((k) => { const p = c[k] >= 0 ? P(c[k]) : null; if (p && here(p)) out.push({ k: k, id: p.id, word: ST.CHARW[k] }); }); return out; };
  // Money sent home every month (S3-A, R36): 'Sends home $150 a month', or for the parents' home 'Gets $150 a month
  // from Tammy'. Null when neither.
  W.sendsHome = (h) => {
    const T = ST.T; if (!h) return null;
    if (h.rem && h.remTo != null && T.H[h.remTo] && !T.H[h.remTo].gone) return 'Sends home ' + ST.cash(h.rem) + ' a month';
    const from = T.H.filter((x) => !x.gone && x.rem && x.remTo === h.i && x.m.length);
    if (!from.length) return null;
    const kid = (x) => { const a = ST.adults(x).find((p) => p.pa.some((id) => h.m.indexOf(id) >= 0)) || P(x.m[0]); return a ? a.fn : 'family'; };
    return 'Gets ' + ST.cash(from.reduce((s, x) => s + x.rem, 0)) + ' a month from ' + ST.list(from.map(kid));
  };
  // S3-B (R47, R48, R49): a house's price then and its worth now, who owns it, landlords, the bank.
  // The latest purchase of a house that says what was paid: 'Bought in 1971 for $14,000', with its worth today.
  // (S3 review: only a purchase by whoever holds it now, the family living there or the landlord, so a rented house never
  // shows the sale to a family long gone, and a house that came down in the family shows its worth alone.)
  const DEALK = { boughthome: 'Bought', builthome: 'Built', boughtrent: 'Bought to rent out', keptit: 'Paid for in cash' };
  W.houseDeal = (l) => W.cache('deal:' + l.i, () => {
    const T = ST.T, o = l.own >= 0 ? l.own : ST.X.lordOf ? ST.X.lordOf(l) : -2, oh = o >= 0 && T.H[o] && !T.H[o].gone ? T.H[o] : null;
    let e = null;
    if (oh) for (let i = T.E.length - 1; i >= 0; i--) {
      const x = T.E[i]; if (x.p !== l.i || !DEALK[x.k] || !x.x || !(x.x.price || x.x.amt) || (x.k === 'keptit' && x.x.k !== 'house')) continue;
      if (x.w.some((id) => oh.m.indexOf(id) >= 0)) e = x;
      break;
    }
    const worth = ST.X.value(l), now = 'worth about ' + ST.cash(worth, T.day) + ' now';
    return { e: e, line: e ? DEALK[e.k] + ' in ' + ST.year(e.d) + ' for ' + ST.cash(e.x.price || e.x.amt, e.d) + ' · ' + now : cap(now) };
  });
  // Who a house belongs to: { k: 'Owned by' | 'Rented from' | 'Held by', who: person id or -1, text }.
  W.houseOwner = (l) => {
    const T = ST.T; if (l.k !== 'home') return null;
    if (l.own >= 0 && T.H[l.own] && !T.H[l.own].gone) { const a = ST.adults(T.H[l.own])[0] || P(T.H[l.own].m[0]); return { k: 'Owned by', who: a ? a.id : -1, text: 'The ' + ST.hhName(T.H[l.own]) + ' family' }; }
    const o = ST.X.lordOf ? ST.X.lordOf(l) : -2, oh = o >= 0 ? T.H[o] : null, a = oh ? ST.adults(oh)[0] || P(oh.m[0]) : null;
    const k = l.hh.length ? 'Rented from' : 'Held by';
    return a ? { k: k, who: a.id, text: ST.full(a) } : { k: k, who: -1, text: 'the bank' };
  };
  // A landlord's houses, for the person page: 'Owns 3 houses on Creek Rd' (their own home counted), or null.
  W.landlord = (p) => {
    const h = p && !p.d && !p.aw ? ST.HH(p) : null; if (!h || !ST.rentals || ST.adults(h)[0] !== p) return null;
    const r = ST.rentals(h); if (!r.length) return null;
    const T = ST.T, all = r.concat(h.own && h.pl >= 0 && T.L[h.pl].k === 'home' ? [T.L[h.pl]] : []), sts = all.map((l) => l.st).filter((x, i, a) => a.indexOf(x) === i);
    if (all.length === 1) return 'Owns a house on ' + r[0].st + ' and rents it out';
    return 'Owns ' + numw(all.length).toLowerCase() + ' houses ' + (sts.length === 1 ? 'on ' + sts[0] : 'around town');
  };
  // The bank's page: who runs it, how many loans it holds, and whether it is stretched.
  // ---------- what the years bring, Main St against the world, the county (S10-B) ----------
  // Two men or two women going together in the years nobody could be told (R75).
  W.secretPair = (p) => { const T = ST.T; if (!(p.dt >= 0) || p.d || !P(p.dt) || P(p.dt).sex !== p.sex) return false; return W.cache('gayr', () => T.R.filter((r) => r.k === 'gay' && !r.dead && !r.pub)).some((r) => r.ab.indexOf(p.id) >= 0 && r.ab.indexOf(p.dt) >= 0); };
  // What a house has: "color TV, cable, a party line".
  W.hasTech = (h) => { if (!h || h.tech == null) return ''; const L = ST.D.TECH.filter((t) => h.tech & t[1] && !(t[0] === 'tv' && h.tech & 2) && !(t[0] === 'cell' && h.tech & 64)).map((t) => t[2]); return L.length ? L.join(', ') : 'none of the new things'; };
  // Who has what: the things still on their way in (or out), the most even first. [{ k, words, n, of }]
  W.whoHas = () => W.cache('whohas', () => {
    const T = ST.T, hs = T.H.filter((h) => !h.gone && h.m.length && h.tech != null); if (!hs.length) return [];
    return ST.D.TECH.map((t) => ({ k: t[0], words: cap(t[2]), n: hs.filter((h) => h.tech & t[1]).length, of: hs.length })).filter((x) => x.k !== 'tv' && x.n >= x.of * 0.1 && x.n <= x.of * 0.85).sort((a, b) => Math.abs(a.n / a.of - 0.5) - Math.abs(b.n / b.of - 0.5));
  });
  // What came at Main St from outside: [{ t, y, ev }], the oldest first.
  W.fromOutside = () => W.cache('outside', () => { const T = ST.T, K = { bigbox: 'A supercenter opened in ' + (T.N ? T.N.name : 'Milford'), chainbuy: 0, bankbought: 0, dollar: 0 }; const L = T.E.filter((e) => K[e.k] != null && (e.k !== 'dollar' || e.m >= 2)).map((e) => ({ t: K[e.k] || (W.headline(e) || ST.text(e)), y: ST.year(e.d), ev: e.i })); if (T.flags.bbq === 2 && !T.flags.bigbox) L.unshift({ t: 'The supercenter in ' + (T.N ? T.N.name : 'Milford') + ' was there before', y: 0, ev: -1 }); return L; });
  // What the town has lost to the county: [{ t, y, ev }].
  const LOSTW = { post: 'The post office, now a counter at ', doctor: 'The doctor, except on Tuesdays', bank: 'The bank’s branch' };
  W.lost = () => { const T = ST.T; return (T.lost || []).map((x) => ({ t: LOSTW[x[0]] + (x[0] === 'post' ? (ST.postAt(T) ? ST.plName(ST.postAt(T)) : 'the hall') : ''), y: x[2], ev: x[1] })); };
  W.commissioner = () => { const S = ST.T.seat, p = S && S.com >= 0 ? P(S.com) : null; return p ? { p: p, since: ST.year(S.since), ev: S.ev } : null; };
  // How a story sits with someone, by the year and the years they were young in (ST.norm): 1 a scandal, -1 they do not care.
  const SHAMEK = { drinking: 1, jail: 1, divorce: 1, pregnant: 1, gay: 1 };
  // Held up to what the grown-ups of the town make of it today, so somebody raised in stricter years still minds (S10 review).
  const careMid = (k) => W.cache('care:' + k, () => { let s = 0, n = 0; ST.T.live.forEach((i) => { const q = P(i); if (ST.age(q) >= 18) { s += ST.norm(k, q, ST.T.day); n++; } }); return n ? s / n : 1; });
  W.careOfIt = (p, r) => { if (!SHAMEK[r.k] || !ST.norm) return 0; const v = ST.norm(r.k, p, ST.T.day) / careMid(r.k); return v >= 1.25 ? 1 : v < 0.8 ? -1 : 0; };
  W.bankLine = (LK) => {
    const T = ST.T; if (!T.bank) return null;
    const m = ST.X.bankMgr(), L = T.BL || [], hs = L.filter((b) => b.why === 'house').length;
    return (m >= 0 && P(m) ? (LK ? LK.p(m) : ST.full(P(m))) + (T.bank.rule ? ' runs the branch, but the loans are decided by a form now. ' : ' decides who gets a loan. ') : 'Loans are decided in Milford. ') + 'The bank holds ' + numw(L.length).toLowerCase() + ' loan' + (L.length === 1 ? '' : 's') + (hs ? ', ' + numw(hs).toLowerCase() + ' of them on houses' : '') + '.' + (T.bank.cash < 0 ? ' The bank is stretched.' : '');
  };
  // Town at a glance (S3-A): the five best and five worst names of families with someone living here, each with the
  // event the town brings up first. { best: [{ ln, s, word, n, e }], worst: [...] }
  W.famNames = () => W.cache('famnames', () => {
    const T = ST.T, n = {}, out = { best: [], worst: [] }; if (!T.fam) return out;
    T.live.forEach((id) => { const p = P(id); if (p) n[p.bn] = (n[p.bn] || 0) + 1; });
    const all = Object.keys(T.fam).filter((ln) => n[ln]).map((ln) => ({ ln: ln, s: T.fam[ln].s, word: W.famWord(T.fam[ln].s), n: n[ln] }));
    const ev = (x, best) => { const id = ST.famWorst ? ST.famWorst(T, x.ln, best) : -1; return id > 0 && T.ei[id] && ST.printable(T.ei[id]) ? T.ei[id] : null; };
    // (S3 review: a name with no event the town brings up stands where it does for how its people stand: say so.)
    const why = (x, best) => { const e = ev(x, best); return Object.assign(x, { e: e, why: e ? null : best ? 'its people are well liked' : 'its people are not well liked' }); };
    out.best = all.filter((x) => x.s >= 8).sort((a, b) => b.s - a.s || (a.ln < b.ln ? -1 : 1)).slice(0, 5).map((x) => why(x, true));
    out.worst = all.filter((x) => x.s <= -8).sort((a, b) => a.s - b.s || (a.ln < b.ln ? -1 : 1)).slice(0, 5).map((x) => why(x, false));
    return out;
  });
  W.numLow = (n) => numw(n).toLowerCase();

  // E15: public roles, as gold tags. Mayor, Council, the town's top jobs, owners, and who leads the circles.
  const POSTS = { principal: 'Principal', doctor: 'Doctor', 'police chief': 'Police chief', pastor: 'Pastor', 'bank manager': 'Bank manager', 'town clerk': 'Town clerk', 'animal control officer': 'Animal control officer', 'dog warden': 'Dog warden', librarian: 'Librarian', editor: 'Edits the Ledger' };
  const LEADW = { vfd: 'Fire chief', choir: 'Leads the choir', league: 'Little League coach', lodge: 'Heads the Lodge' };
  W.roles = (p) => {
    const T = ST.T, c = T.council || {}, out = []; if (!p || p.d || !here(p)) return out;
    if (c.mayor === p.id) out.push('Mayor'); else if ((c.seats || []).indexOf(p.id) >= 0) out.push('Council');
    const l = p.job && T.L[p.job.pl];
    if (l && POSTS[p.job.role] && l.biz && l.biz.pub) out.push(POSTS[p.job.role]);
    if (l && p.job.role === 'owner') out.push('Owns ' + ST.plName(l));
    (T.G || []).forEach((g) => { if (g && !g.gone && g.lead === p.id && ST.D.GROUPS[g.k] && !ST.D.GROUPS[g.k].priv) out.push(LEADW[g.k] || 'Runs ' + ST.D.GROUPS[g.k].n); });
    const ck = ST.charOf ? ST.charOf(p) : ''; if (ck) out.push('Town character: ' + ST.CHARW[ck].replace(/^the town /, 'the ')); // (S6-C, R28)
    return out;
  };

  // E27: a mood word that fits the life, from things the town can see. Never from a secret: no affair, no low stretch
  // nobody sees, no baby not yet told, no theft or guilt, no favourite child, no drinking that is not public talk.
  W.MOODS = ['Content', 'Doing fine', 'Getting by', 'Worn out', 'Low', 'Lonely', 'Adrift', 'Grieving', 'Sick and scared', 'Worried about money',
    'Drinking', 'Staying dry', 'Bitter', 'Sleepless', 'Separated', 'Restless', 'Newlywed', 'Tired, happy', 'Engaged', 'Settling in'];
  // The weeks after a big change (S4-C, R17): the mood word has its real cause (p.aft). Happy words never for someone down.
  const AFTMOOD = { rob: 'Jumpy', wed: 'Newlywed', baby: 'Tired, happy', job: 'Settling in', laid: 'Restless', ret: 'Adrift', div: 'Getting by', rel: 'Getting by', back: 'Settling in', kid: 'Settling in' }, AFTHAPPY = { Newlywed: 1, 'Tired, happy': 1, 'Settling in': 1 };
  const drankOpenly = (id) => (ST.T.R || []).some((r) => r.k === 'drinking' && r.pub && r.ab.indexOf(id) >= 0);
  const okEv = (id) => id > 0 && ST.T.ei[id] && !W.hushed(ST.T.ei[id]);
  W.bitter = (p) => {
    const w = p.why || {};
    // A grudge from the last six years, or a feud that is still going.
    if (Object.keys(w).some((k) => /^grudge\d+$/.test(k) && okEv(w[k]) && ST.T.ei[w[k]].k !== 'unpaid' && ST.T.ei[w[k]].d > ST.T.day - 2190 && P(+k.slice(6)) && !P(+k.slice(6)).d)) return true;
    return Object.keys(p.r).some((k) => p.r[k][4] && P(+k) && here(P(+k)));
  };
  W.mood = (p) => {
    const base = ST.moodOf(p); if (!p || p.d || p.aw) return base;
    const T = ST.T, day = T.day, age = ST.age(p, day), w = p.why || {}, say = (word) => ({ score: base.score, word: word, base: base.word });
    if (age < 5 || base.word === 'Grieving' || base.word === 'Sick and scared' || (p.low && base.word === 'Low')) return base;
    if (p.drink >= 2 && ST.drinkPublic(p.id)) return say('Drinking');
    // S2-A: someone in a low spell or a long bad mood gets no happy word (the plain one says Low).
    const down = !!p.low || (p.md || 0) < -40;
    const af = ST.aftOf ? ST.aftOf(p, day) : '';
    if (af && AFTMOOD[af]) { let wd = AFTMOOD[af]; if (wd === 'Adrift' && (p.rt || (p.g && p.g.length) || (ST.T.L[(ST.HH(p) || {}).pl] || {}).side)) wd = 'Settling in'; if (!(down && AFTHAPPY[wd])) return say(wd); }
    if (!down && p.sp >= 0 && p.ms && day - p.ms >= 0 && day - p.ms <= 120) return say('Newlywed');
    const h = ST.HH(p);
    if (!down && age >= 16 && h && h.m.some((id) => p.kids.indexOf(id) >= 0 && P(id) && !P(id).d && ST.age(P(id), day) < 1)) return say('Tired, happy');
    if (!down && p.eng && p.dt >= 0) return say('Engaged');
    if (p.sp >= 0 && p.sep && (!w.sep || okEv(w.sep))) return say('Separated');
    if (W.bitter(p)) return say('Bitter');
    if (p.drink === 0 && okEv(w.sober) && drankOpenly(p.id)) return say('Staying dry');
    if (p.st === 'jobless' && p.jl && day - p.jl > 120) return say('Restless');
    if (p.n[0] < 35 && /^(Content|Doing fine|Getting by|Worn out)$/.test(base.word)) return say('Sleepless');
    return base;
  };

  // The trade passed on (S4-C, R8): who trained them at the job they have now. { id, text }
  // sub: who the trainer is (a husband or wife says so) and the trainer's own work, so it never reads as the trainee's.
  W.trainedBy = (p) => {
    if (!p || !p.job || p.job.role === 'owner' || !(p.ment >= 0)) return null; const m = P(p.ment); if (!m) return null;
    const rel = p.sp === m.id ? ST.pro(p, 'His') + ' ' + (m.sex === 'f' ? 'wife' : 'husband') : '', job = m.d ? 'Died in ' + ST.year(m.d) : m.aw ? 'Moved away' : m.job ? ST.jobLine(m) : m.st === 'retired' ? (m.ret > 0 ? 'Retired in ' + ST.year(m.ret) : 'Retired') : '';
    return { id: m.id, text: 'Trained by ' + mk(m.id, ST.full(m)), plain: 'Trained by ' + ST.full(m), sub: [rel, job].filter((x) => x).join(' · ') };
  };
  // Gifts (S4-C, D14): what each was born with and how far it grew, in plain words. A child's gift says who shows them;
  // a grown-up's gift that was never shown is for Only you know. [{ t, sub, sec, id }]
  W.gifts = (p) => {
    if (!p || !ST.tal) return [];
    const day = ST.T.day, a = ST.age(p, day), out = [];
    ST.tal(p).forEach((x) => {
      const k = x[0], g = Math.min(p.tl || 0, x[1]), word = ST.TALWORD[k];
      if (a >= 6 && a < 18 && !p.d) { if (g < 10) return; const q = ST.talShow(p, k), w = q ? ST.showWord(p, q) : ''; out.push({ t: 'A gift for ' + word, sub: q ? cap(w) + ' is showing ' + ST.pro(p, 'him') + ' how' : 'Coming along', id: q ? q.id : -1 }); return; }
      if (a < 18) return;
      if (g >= 40) out.push({ t: (g >= 75 ? 'A real gift for ' : 'A gift for ') + word, sub: g >= 75 ? 'As good as anyone in town' : 'Grew up with it', id: -1 });
      else if (a > 25 && x[1] > 70 && (p.tl || 0) < 30 && !(p.job && ST.TALJOB[k].indexOf(p.job.role) >= 0)) out.push({ t: 'Could have been a fine ' + ST.TALFINE[k] + '. Nobody showed ' + ST.pro(p, 'him') + '.', sub: '', sec: 1, id: -1 });
    });
    return out;
  };
  // A sign in the yard (S4-C, R17): "Small engines, since 2031".
  // The family table (S5-A, R30): the table someone sat at last Thanksgiving, as { host, n (how many came), y, home }.
  W.tableOf = (p) => {
    const T = ST.T, tg = T.tg; if (!p || !tg) return null; let best = null;
    for (const k in tg) { const t = tg[k]; if (t.g && (t.g.indexOf(p.id) >= 0 || t.h === p.id) && (!best || t.y > best.y || (t.y === best.y && t.h === p.id && best.h !== p.id))) best = t; } // (their own table first, S6-C)
    const y = ST.year(T.day); if (!best || best.y < y - 1) return null;
    const host = P(best.h); return host && ST.here(host) ? { host: host, n: best.n || best.g.length, y: best.y, own: host.id === p.id } : null; // (not a late host's table, S5 review)
  };
  // A round birthday or wedding anniversary in the next week (S5-B, R31): "Turns 80 on Saturday", "25 years married
  // tomorrow". '' when none.
  W.roundLine = (p, day) => {
    const r = ST.roundNext ? ST.roundNext(p, day, 7) : null; if (!r) return '';
    const dd = r.day - day, when = dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : 'on ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][ST.ymd(r.day).dow];
    return r.k === 'bday' ? 'Turns ' + r.n + ' ' + when : r.n + ' years married ' + when;
  };
  // This year's tables, biggest first: [{ host, n, guests }] (for the holiday card on Today).
  W.tables = (y, max) => {
    const T = ST.T, out = [];
    // (Christmas reuses November's table: those who have died or moved away since are left out and the count with them;
    // t.n - t.g.length are the ones home from away, S5 review.)
    for (const k in T.tg || {}) { const t = T.tg[k], host = P(t.h); if (t.y !== y || !host || !ST.here(host) || !t.g || !t.g.length) continue; const g = t.g.map(P).filter((q) => q && ST.here(q)); if (g.length) out.push({ host: host, n: g.length + Math.max(0, (t.n || 0) - t.g.length), guests: g }); }
    out.sort((a, b) => b.n - a.n || a.host.id - b.host.id);
    return max ? out.slice(0, max) : out;
  };
  W.sideShop = (l) => { if (!l || !l.side) return null; const by = P(l.side.by); return { t: l.side.k, sub: (by ? by.fn + '’s, since ' : 'Since ') + ST.year(l.side.since), ev: l.side.ev, by: by ? by.id : -1 }; };
  // E23: a grudge in plain words. "Hasn’t forgiven her sister Kim Cline since Mom handed Kim the garage (2025)."
  // { id, ev, year, text (marked), plain, named (with the holder's name first), sober, sec }
  const FAMREL = /^(Husband|Wife|Ex-husband|Ex-wife|Late husband|Late wife|Father|Mother|Son|Daughter|Brother|Sister|Half-brother|Half-sister|Grandfather|Grandmother|Grandson|Granddaughter|Uncle|Aunt|Nephew|Niece|Cousin|Stepfather|Stepmother|Stepson|Stepdaughter|Stepbrother|Stepsister|Boss|Coworker|Fiancé|Fiancée)/;
  const since = (p, q, e) => {
    const T = ST.T, qf = mk(q.id, q.fn), x = e.x || {}, pl = e.p != null && e.p >= 0 && T.L[e.p] ? T.L[e.p] : null;
    const who = (o) => { if (!o) return 'someone'; const pw = parentWord(p, o); if (pw) return pw; const lab = ST.relLabel(p, o); return FAMREL.test(lab) && !/^(Boss|Coworker)$/.test(lab) ? her(p) + ' ' + lab.toLowerCase().replace(/, separated$/, '') + ' ' + mk(o.id, first(o)) : mk(o.id, ST.full(o)); };
    const whoS = (o) => who(o) + '’s';
    const tk = W.effects(e).find((y) => (y.k === 'tookover' || y.k === 'handover') && y.w[0] === q.id);
    if (tk && P(tk.w[1])) { const l = T.L[tk.p], b = l && ST.D.BIZ[l.k]; return 'since ' + who(P(tk.w[1])) + ' handed ' + (l && l.k === 'mill' ? 'the mill' : b && b.label ? 'the ' + b.label : 'the business') + ' to ' + qf; }
    switch (e.k) {
      case 'slander': return 'since ' + qf + ' spread a story about ' + him(p) + ' that wasn’t true';
      case 'betrayed': return 'since ' + qf + ' told a secret ' + she(p) + ' had trusted ' + ST.pro(q, 'him') + ' with';
      case 'denied': return 'since ' + qf + ' told ' + him(p) + ' a story ' + she(p) + ' wouldn’t believe';
      case 'confront': { const s = P(e.w[1]); return e.w[0] === p.id && s ? 'since finding out about ' + qf + ' and ' + her(p) + (s.sex === 'm' ? ' husband' : ' wife') : 'since ' + qf + ' carried tales about ' + him(p) + ' that weren’t true'; }
      case 'fired': return 'since ' + qf + ' fired ' + him(p);
      case 'crash': { const v = x.dead != null ? P(x.dead) : null; return 'since ' + qf + (x.drunk ? ' drove drunk and' : '') + (v ? ' killed ' + who(v) + ' in a wreck' : ' wrecked a car'); }
      case 'millaccident': { const v = P(e.w[0]); return 'since ' + who(v) + ' died in an accident at the mill ' + qf + ' owned'; }
      case 'flood': return 'since ' + qf + ' voted against the levee and the flood came';
      case 'promoted': return 'since ' + qf + ' got the ' + (x.role || 'better') + ' job ' + she(p) + ' wanted';
      case 'millfight': return 'since ' + qf + ' stood against ' + him(p) + ' at town hall over the mill';
      case 'brokeword': return 'since ' + qf + ' broke a promise to ' + him(p);
      case 'will': { const d = P(e.w[0]); return 'since ' + (d ? whoS(d) : 'a') + ' will left most of it to ' + qf; }
      case 'heirloom': return 'since ' + qf + ' kept ' + (x.ph ? ST.photoW(ST.T.ei[x.ph]) : x.thing || 'the keepsake') + ' ' + she(p) + ' wanted';
      case 'wedding': { const k = e.w.map(P).find((o) => o && p.kids.indexOf(o.id) >= 0); return k ? 'since ' + qf + ' married ' + her(p) + (k.sex === 'm' ? ' son ' : ' daughter ') + mk(k.id, first(k)) : 'since ' + qf + '’s wedding'; }
      case 'homeplace': { const d = P(e.w[0]); return 'since ' + qf + ' took over ' + (d && d.id !== q.id ? whoS(d) : 'the family') + ' house'; }
      case 'unpaid': return 'since ' + qf + ' never paid back the ' + ST.cash(x.amt || 0, e.d);
      case 'verdict': return 'since ' + qf + ' walked free after the ' + (ST.CASEWORD[x.k] || 'case');
      case 'confess': return 'since ' + qf + ' owned up to the ' + (ST.CASEWORD[x.k] || 'crime');
      // Over a dog (S18-C, D55).
      case 'tabcalled': return 'since ' + qf + ' called in what ' + she(p) + ' owed at ' + (ST.T.L[e.p] ? ST.plWord(ST.T.L[e.p], e.d) : 'the store');
      case 'onbook': return 'over a bill at ' + (ST.T.L[e.p] ? ST.plWord(ST.T.L[e.p], e.d) : 'the store') + ' that was never paid';
      case 'dogbite': return 'over a dog that bit ' + (P(e.w[1]) === p ? him(p) : P(e.w[1]) ? mk(e.w[1], P(e.w[1]).fn) : 'a child');
      case 'barking': return 'over a dog that barks half the night';
      case 'henskilled': return 'over a dog and ' + ST.numS(x.c) + ' dead hens';
      case 'fight': return 'since their fight' + (pl ? ' at ' + lc(ST.plName(pl)) : '');
      case 'dropped': return 'since ' + qf + ' pushed ' + him(p) + ' out of ' + (x.n || 'the group');
      default: {
        const t = firstSentences(ST.text(e, { p: (id, label) => mk(id, label || (P(id) ? ST.full(P(id)) : 'someone')), f: (id) => mk(id, P(id) ? P(id).fn : 'someone') }), 1, 140).replace(/[.!?]+$/, '');
        return 'since ' + (/^(The|A|An|Someone|Somebody)\b/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
      }
    }
  };
  const DRINKK = { drinking: 1, relapse: 1, dui: 1 };
  const grudgeOf = (p, q, e) => {
    const T = ST.T, lab = ST.relLabel(p, q), rel = FAMREL.test(lab) ? her(p) + ' ' + lab.toLowerCase().replace(/, separated$/, '') + ' ' : '';
    const tail = ' ' + since(p, q, e) + ' (' + yearOf(e) + ').';
    const text = 'Hasn’t forgiven ' + rel + mk(q.id, ST.full(q)) + tail;
    const named = mk(p.id, ST.full(p)) + ' hasn’t forgiven ' + rel + mk(q.id, ST.full(q)) + tail;
    // E51: no "still blames him for the drinking" without saying he has been sober since.
    let sober = '';
    const chain = [e].concat(ST.chain(e, 6).map((c) => c.e));
    if (q.drink === 0 && okEv((q.why || {}).sober) && chain.some((c) => (DRINKK[c.k] || (c.k === 'crash' && c.x && c.x.drunk)) && c.w[0] === q.id && !W.hushed(c))) sober = Cap(first(q)) + ' has been sober since ' + ST.year(T.ei[q.why.sober].d) + '.';
    return { id: q.id, ev: e.i, year: yearOf(e), text: text, plain: W.plainNames(text), named: named, sober: sober, sec: W.hushed(e) || e.k === 'unpaid' };
  };
  W.grudges = (p) => {
    const T = ST.T, w = p.why || {}, out = [];
    Object.keys(w).forEach((k) => {
      if (!/^grudge\d+$/.test(k) || !(w[k] > 0)) return;
      const q = P(+k.slice(6)), e = T.ei[w[k]]; if (!q || !e || q.d || q.id === p.id) return;
      out.push(grudgeOf(p, q, e));
    });
    return out.sort((a, b) => b.ev - a.ev || a.id - b.id);
  };
  // Who holds a grudge against p (the other side of the same lines).
  W.grudgesAgainst = (p) => {
    const out = []; ST.T.live.forEach((id) => { const o = P(id); if (o && o !== p && o.why && o.why['grudge' + p.id] > 0) { const g = W.grudges(o).find((x) => x.id === p.id); if (g) out.push(Object.assign({ by: o.id }, g)); } });
    return out.sort((a, b) => b.ev - a.ev || a.by - b.by);
  };

  // E49: on a person's own page they are called by first name, and "She"/"He" when a later sentence starts with them.
  // Everyone else keeps the name they had that day (ST.text gives it), as a link.
  W.selfF = (p) => {
    let n = 0;
    const F = {
      p: (id, label) => { if (id === p.id) { n++; return n === 1 ? first(p) : '\u0003'; } return mk(id, label || (P(id) ? ST.full(P(id)) : 'someone')); },
      f: (id) => { if (id === p.id) { n++; return n === 1 ? first(p) : '\u0003'; } return mk(id, P(id) ? P(id).fn : 'someone'); },
      reset: () => { n = 0; }
    };
    return F;
  };
  // A text about p's life, in p's own page's words (marked names; the self is plain).
  W.selfText = (p, e) => {
    const F = W.selfF(p), He = ST.pro(p, 'He'), His = ST.pro(p, 'His');
    return ST.text(e, F)
      .replace(/(^|[.!?]\s+)\u0003(’s|'s)/g, (m, a) => a + His)
      .replace(/(^|[.!?]\s+)\u0003/g, (m, a) => a + He)
      .replace(/\u0003/g, first(p));
  };

  // E25: a whole life for the Story tab. { items: [{ e, k ('own', 'grandchild', 'loss', 'came'), because (event or null) }],
  // all (how many there are), hidden (how many "Show all" adds), came (year, when they came from somewhere else) }.
  // The person's own events (even ones only you know: the Story tab is your view), grandchildren born, parents, a
  // husband or wife and children dying. About twelve, keeping marriage, children and deaths; newest first.
  const KEEPK = { wedding: 1, divorce: 1, birth: 1, death: 1, engaged: 1, arrived: 1, widowed: 1, crash: 1, displaced: 1, gift: 1, windfall: 1 };
  W.life = (p, now, all) => {
    const T = ST.T, seen = {}, items = [];
    const add = (e, k) => { if (!e || seen[e.i] || !ST.visible(e, now) || ST.dupe(e)) return; seen[e.i] = 1; items.push({ e: e, k: k }); };
    ST.lifeOf(p, now).forEach((e) => add(e, 'own'));
    p.kids.map(P).filter(Boolean).forEach((k) => k.kids.map(P).filter(Boolean).forEach((g) => { if (g.bEv) add(T.ei[g.bEv], 'grandchild'); }));
    p.pa.concat(W.spouses(p).late, W.spouses(p).now, p.kids).forEach((id) => { const o = id >= 0 ? P(id) : null; if (o && o.d && o.dEv && (!p.d || o.d <= p.d)) add(T.ei[o.dEv], 'loss'); });
    // The last month always shows; then marriage, children and deaths; then the biggest things.
    const keep = (it) => (now.day - it.e.d < 30 ? 1000 : 0) + (KEEPK[it.e.k] || it.k !== 'own' ? 100 : 0) + it.e.m * 10 + (W.hushed(it.e) ? 15 : 0);
    const total = items.length, cap = all ? total : 12;
    let shown = items;
    if (total > cap) { const pick = items.map((it, i) => [keep(it) - i * 0.001, it]).sort((a, b) => b[0] - a[0]).slice(0, cap).map((x) => x[1]); shown = items.filter((it) => pick.indexOf(it) >= 0); }
    shown = shown.slice().sort((a, b) => b.e.d - a.e.d || b.e.h - a.e.h || b.e.i - a.e.i);
    const told = {}; // (S9-A: the same reason is given once in a life, under the first thing it led to)
    // (Nor what only came before it: a baby because of a wedding, their own birth.)
    const plainB = (e, x) => (e.k === 'birth' && x.k === 'wedding') || (x.k === 'birth' && x.w[0] === p.id);
    shown.forEach((it) => { const c = ST.causes(it.e).filter((x) => !ST.dupe(x) && !plainB(it.e, x) && (!W.hushed(x) || W.hushed(it.e)) && x.k !== 'founded')[0]; it.because = c && !told[c.i] ? c : null; if (c) told[c.i] = 1; });
    const came = !p.nat && p.arr && !(T.founded && p.arr <= ST.dnum(T.founded, 3, 1)) ? ST.year(p.arr) : 0;
    return { items: shown, all: total, hidden: total - shown.length, came: came };
  };
  // "Seven quieter years" between two years of a life (none for a gap under two years).
  // Always in words, so one life does not switch between "Five" and "20".
  const TEENW = ['Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TENSW = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const wordsN = W.wordsN = (n) => (n < NUMW.length ? NUMW[n] : n < 20 ? TEENW[n - 13] : n < 100 ? TENSW[Math.floor(n / 10)] + (n % 10 ? '-' + NUMW[n % 10].toLowerCase() : '') : String(n));
  W.quiet = (n) => (n >= 2 ? wordsN(n) + ' quieter years' : '');

  // E20: what is going on in a home, and how much. { hook, score }
  W.hhHook = (h) => {
    const T = ST.T, day = T.day, fol = T.follow || [], c = T.council || {}, ms = h.m.map(P).filter((p) => p && here(p) && !p.d);
    const hooks = [];
    const yours = ms.filter((p) => fol.indexOf(p.id) >= 0);
    if (yours.length) hooks.push([100, yours.length === 1 ? first(yours[0]) + ' lives here' : 'Your people live here']);
    if (ms.some((p) => p.id === c.mayor)) hooks.push([60, 'The mayor’s home']);
    else if (ms.some((p) => (c.seats || []).indexOf(p.id) >= 0)) hooks.push([20, 'A council seat']);
    const baby = ms.filter((p) => ST.age(p, day) < 1)[0]; if (baby) hooks.push([30, 'New baby, ' + first(baby)]);
    const sad = ms.filter((p) => p.grief > 60)[0]; if (sad) hooks.push([25, 'Grieving']);
    // A feud between two who share this roof, or else one of them feuding with someone elsewhere in town.
    const feudWith = (p, inside) => Object.keys(p.r).some((k) => p.r[k][4] && P(+k) && here(P(+k)) && (h.m.indexOf(+k) >= 0) === inside);
    if (ms.some((p) => feudWith(p, true))) hooks.push([18, 'A feud in the house']);
    else if (ms.some((p) => feudWith(p, false))) hooks.push([7, 'Someone here has a feud']);
    if (ms.some((p) => p.ill)) hooks.push([16, 'Someone is ill']);
    const own = ms.find((p) => p.job && p.job.role === 'owner' && T.L[p.job.pl]); if (own) hooks.push([12, 'Owns ' + ST.plName(T.L[own.job.pl])]);
    if (h.pl >= 0 && T.L[h.pl] && T.L[h.pl].sale) hooks.push([10, 'House for sale']);
    if (h.why && h.why.broke > 0 && okEv(h.why.broke)) hooks.push([10, 'Behind on the bills']);
    if (h.since && day - h.since < 365 && ms.some((p) => !p.nat)) hooks.push([9, 'New in town']);
    if (ms.some((p) => p.sp >= 0 && p.ms && day - p.ms <= 365 && ms.some((q) => q.id === p.sp))) hooks.push([8, 'Newlyweds']);
    if (h.an.length) { const a = ST.petsOf(h)[0]; hooks.push([a.fx.fl ? 6 : 2, a.n + ' the ' + a.k + (a.fx.fl ? ' is failing' : '')]); }
    hooks.sort((a, b) => b[0] - a[0]);
    return { hook: hooks.length ? hooks[0][1] : '', score: hooks.reduce((s, x) => s + x[0], 0) + ms.length };
  };
  W.hhScore = (h) => W.hhHook(h).score;

  // E35: where a person spends the day. One of W.DAYGROUPS.
  W.DAYGROUPS = [['mill', 'The mill'], ['shops', 'Shops'], ['public', 'Town jobs'], ['away', 'Out of town'], ['retired', 'Retired'], ['school', 'At school'], ['little', 'Little ones'], ['home', 'At home']];
  W.dayGroup = (p) => {
    const T = ST.T, a = ST.age(p, T.day);
    if (p.job && p.job.pl === T.millId && p.job.role !== 'owner') return 'mill';
    if (p.job) { const l = T.L[p.job.pl]; return l && l.biz && l.biz.pub ? 'public' : 'shops'; }
    if (p.st === 'commute') return 'away';
    if (p.st === 'retired') return 'retired';
    if (p.st === 'student') return 'school';
    if (a < 5 || p.st === 'child') return 'little';
    return 'home';
  };

  // ======== Stage 3B: stories and news (headlines, obituary leads, what came of it, decades) ========
  // Sentences of a text. Never splits after "Jr." or "Sr.", or inside a name mark.
  const sentences = W.sentences = (t) => String(t || '').split(/(?<=[.!?]["”’)]?)(?<![JS]r\.)\s+(?=[A-Z0-9\u0001“"])/).filter((x) => x.trim());
  const firstOf = (t) => (sentences(t)[0] || '').trim().replace(/\.$/, '');
  // A person's name as it was on the day of event e (a bride keeps her own name on her wedding day).
  const nameAt = (id, e) => { const p = P(id); return p ? p.fn + ' ' + ST.lnAt(p, e.i) + (ST.sfx ? ST.sfx(p) : '') : 'Someone'; };
  // I41: every big story (m 3 and up) gets a headline of its own, set like a small paper's front page: present tense,
  // short, never just the first sentence again. Each returns '' when it lacks what it needs, and the first sentence stands.
  const famAt = (e) => ST.plural(ST.lnAt(P(e.w[0]), e.i)) + '’'; // "Kemps’", by the name they had then
  const plOf = (e) => { const T = ST.T, l = e.p != null && e.p >= 0 ? T.L[e.p] : null, n = (e.x && (e.x.pn || e.x.name)) || (l ? ST.plName(l, e.d) : ''); return String(ST.eraName(n || '', e.d)); };
  const yrsW = (n) => (n === 1 ? 'a year' : n + ' years');
  const twn = () => ST.T.name.split(' ')[0];
  const score = (x) => x.us + '-' + x.them;
  const crashAt = (x) => ST.spotAt(x && x.at);
  const kidsOf = (e) => e.w.slice(0, -1).map((id) => (P(id) ? P(id).fn : 'the children'));
  // What was kept back, for a headline (S17-C). a: the name of who kept it.
  const KEPTW = (k, a, never) => ({ ill: never ? 'how bad it was' : 'how bad it is', baby: 'about the baby', lost: 'about the baby', debt: 'about the money', shop: 'about the shop', smoke: 'about the cigarettes', leave: 'about leaving town' }[k] || 'about the job');
  const HEADS = {
    // S8-C (R42, R44, R45)
    search: (e, x, a) => a && 'Town turns out to search for ' + a,
    found: (e, x, a) => a && a + ' found safe',
    leftwith: (e, x, a) => a && a + ' leaves home in the night',
    policecall: (e, x) => 'Police called to the ' + (x.ln || ST.LN(e.w[1])) + ' home',
    pleasantview: (e, x, a) => a && a + ' moves to Pleasant View',
    arrest: (e, x, a) => a && a + ' arrested for theft',
    blizzard: (e, x) => (x.inches ? x.inches + ' inches of snow shut the town' : 'Blizzard shuts the town'),
    outage: (e, x) => 'Ice knocks out the power on ' + ST.list(x.sts || []),
    bypassbuilt: () => 'Bypass opens; Main St goes quiet',
    bypasscancel: (e, x) => (x.won ? 'Town wins: state drops the bypass' : 'State drops the bypass'),
    bypassprop: () => 'State plans a highway around town',
    cleared: (e, x, a) => a && a + ' cleared, ' + (x.yrs >= 1 ? yrsW(x.yrs) + ' late' : 'at last'),
    closed: (e, x) => x.name && x.name + ' closes its doors' + (x.yrs >= 2 ? ' after ' + x.yrs + ' years' : ''),
    confess: (e, x, a) => a && a + ' owns up to the ' + ((ST.CASEWORD || {})[x.k] || 'crime'),
    crash: (e, x, a, b) => (x.dead != null && P(x.dead) ? nameAt(x.dead, e) + ' killed in a wreck ' + crashAt(x) : x.died && a ? a + ' killed in a wreck ' + crashAt(x) : a && 'Wreck ' + crashAt(x) + (x.drunk ? ': ' + a + ' was drunk' : b ? (x.pass ? ': ' + b + ' hurt riding with ' + a : ': ' + a + ' hits ' + b) : '')),
    cuts: (e, x) => x.role && 'Town lets its ' + x.role + ' go to balance the books',
    divorce: (e, x, a, b) => a && b && a + ' and ' + b + ' split' + (x.yrs > 0 ? ' after ' + yrsW(x.yrs) : ''),
    dollaropen: () => 'Dollar Barn comes to Main St',
    drought: () => 'Dry summer ruins the crops',
    embezzle: (e, x, a) => a && plOf(e) && 'Money missing at ' + plOf(e) + '; ' + a + ' caught',
    expand: (e, x) => (x.ln >= 0 ? 'Mill puts in a new machine and is hiring' : 'Mill is hiring'),
    lostcustomer: (e, x) => 'Mill loses ' + ST.custName(x.ci) + ', ' + x.pc + '% of its work',
    newcustomer: (e, x) => 'Mill signs ' + ST.custName(x.ci) + ' for ' + numw(x.yrs).toLowerCase() + ' years',
    board: (e, x) => (x.up ? (x.n === 365 ? 'A year' : x.n === 1000 ? 'A thousand days' : 'Two thousand days') + ' without an accident at the mill' : 'Mill’s safety board back to zero after ' + ST.commaN(x.n) + ' days'),
    farmback: (e, x) => (x.was && / farm$/.test(x.was) ? x.was.charAt(0).toUpperCase() + x.was.slice(1) + ' planted again' : 'An idle farm is planted again') + (x.yrs ? ' after ' + yrsW(x.yrs) : ''),
    fire: (e, x) => { const where = x.name || (e.w.length && P(e.w[0]) ? 'the ' + ST.lnAt(P(e.w[0]), e.i) + ' home' : 'a house'); return x.saved ? 'Fire at ' + where + '; the volunteers save it' : 'Fire destroys ' + where; },
    flood: (e, x) => (x.levee ? 'Levee holds as the creek rises' : x.over ? 'Creek goes over the levee' : 'Creek floods Creek Rd and the trailer park'),
    foreclosed: (e, x) => P(e.w[0]) && (x.own ? 'Bank takes the ' + ST.lnAt(P(e.w[0]), e.i) + ' house' : 'The ' + ST.lnAt(P(e.w[0]), e.i) + ' family put out'),
    fishkill: () => 'Dead fish in the creek below the mill',
    fined: (e, x) => 'State fines the mill ' + ST.cash(x.amt, e.d) + ' over the creek',
    trailerfire: (e, x) => 'Trailer burns at ' + ST.pnEv(e, ST.T) + (x.saved ? '; the volunteers get there in time' : ''),
    evicted: (e, x) => P(e.w[0]) && P(e.w[1]) && ST.full(P(e.w[1])) + ' puts the ' + ST.lnAt(P(e.w[0]), e.i) + ' family out' + (x.st ? ' on ' + x.st : ''),
    founded: (e, x) => ST.T.name + ' is founded' + (x.n ? ': ' + x.n + ' come to work the new mill' : ''),
    game: (e, x) => x.opp && twn() + (x.us > x.them ? ' beats ' : ' falls to ') + x.opp + ', ' + score(x),
    ggame: (e, x) => x.opp && 'Girls ' + (x.us > x.them ? 'beat ' : 'fall to ') + x.opp + ', ' + score(x),
    gtitle: (e, x) => 'Girls are state champions' + (x.w != null ? ', ' + x.w + '-' + x.l : ''),
    title: (e, x) => 'Conference champions' + (x.w != null ? ', ' + x.w + '-' + x.l : ''),
    confessed: (e, x, a) => a && a + ' comes clean about the talk',
    predcheck: (e, x, a) => a && (x.how === 'broke' || x.how === 'kept' ? a + (x.how === 'broke' ? ' went back on ' : ' kept ') + ST.pro(P(e.w[0]), 'his') + ' word on ' + (ST.D.ISSUES[x.q[1]] || 'a vote') : a + (x.ok ? ' was right about ' : ' was wrong about ') + (x.q[0] === 'team' ? 'the team' : x.q[0] === 'ten' ? (ST.T.L[x.q[1]] ? ST.shopW(ST.T.L[x.q[1]], e.d) : 'a shop') : 'the mill')),
    toast: (e, x, a) => a && a + '’s toast goes wrong',
    toldat: (e, x, a, b) => a && b && (x.how === 'late' ? b + ' hears ' + KEPTW(x.k, a) + ' from somebody else' : x.how === 'show' ? 'No hiding it from ' + b : x.k === 'ring' ? a + ' asks ' + b + ' at last' : x.k === 'sorry' ? a + ' says sorry to ' + b : a + ' tells ' + b + ' ' + KEPTW(x.k, a)),
    nevertold: (e, x, a, b) => a && b && (x.k === 'sorry' ? a + ' never said sorry to ' : x.k === 'ring' ? 'The ring ' + a + ' never gave ' : a + ' never told ') + b + (x.k === 'sorry' || x.k === 'ring' ? '' : ' ' + KEPTW(x.k, a, 1)),
    dredged: (e, x, a, b) => b && (x.q ? b + '’s own words follow ' + ST.pro(P(e.w[1]), 'him') + ' to candidates’ night' : x.at === 'wed' ? 'An old story comes up at ' + b + '’s child’s wedding' : 'An old story follows ' + b + ' to candidates’ night'),
    betrayed: (e, x, a, b) => a && b && b + ' tells what ' + a + ' said in confidence',
    pressed: (e, x, a, b) => a && b && b + ' gives in to ' + a,
    lastofkind: (e, x, a) => a && 'There will never be another ' + a,
    tagdropped: (e, x, a) => a && 'The town gives ' + a + ' a second look',
    witness: (e, x, a, b) => a && b && a + ' tells the police about ' + b,
    alibi: (e, x, a) => a && a + ' is in the clear',
    lieout: (e, x, a, b) => a && b && b + ' finds out ' + a + ' lied',
    jailed: (e, x, a) => a && (x.mo >= 200 ? a + ' goes to prison' : a + ' gets ' + x.mo + ' months in the county jail'),
    killing: (e, x, a, b) => a && b && a + ' kills ' + b + ' outside the bar',
    layoffs: (e, x) => x.n && 'Mill lays off ' + x.n + (x.n === 1 ? ' worker' : ' workers'),
    leanyear: (e, x) => x.yrs && (x.yrs === 1 ? 'A year' : x.yrs + ' years') + ' since the mill shut',
    left: (e, x, a) => P(e.w[0]) && (x.fam && x.n > 1 ? 'The ' + ST.lnAt(P(e.w[0]), e.i) + ' family leaves town' : a + ' leaves town'),
    mayor: (e, x, a) => a && a + ' takes over as mayor',
    mergeoff: () => 'School merger is off as enrollment comes back',
    mergeplan: (e, x) => 'State wants to merge the school with Milford' + (x.n ? ': ' + x.n + ' students left' : ''),
    millaccident: (e, x, a) => a && a + ' killed at the mill',
    ranoff: (e, x, a) => a && a + ' runs off to Milford',
    reunion: (e, x) => 'Class of ' + x.y + ' meets again in the gym',
    letter: (e, x, a) => a && a + (x.call ? ' calls home' : ' writes home'),
    pit: () => 'Deputy breaks up a party at the gravel pit',
    firstcar: (e, x, a) => a && a + '’s first car',
    awaywed: (e, x, a) => a && a + ' marries far from home',
    millclosed: (e, x) => 'The mill closes' + (x.n ? ': ' + x.n + ' jobs gone in a day' : ''),
    millfight: () => 'Tax break for the mill packs the town hall',
    millnotice: () => 'Notice on the mill gate: sixty days',
    millreopen: (e, x, a) => 'The mill is back' + (a ? ' under ' + a : ''),
    millreprieve: (e, x) => 'The mill stays open: ' + (x.tax ? 'the tax break comes through' : 'a late order saves it'),
    millsold: () => 'Mill goes to an outside company',
    newstreet: (e, x) => x.n && 'A new street: ' + x.n + (x.lots ? ', ' + x.lots + ' lots for sale' : ''),
    nplant: (e, x) => 'Milford plant closes' + (x.n ? ': ' + x.n + ' from here out of work' : ''),
    nplantopen: () => 'Milford plant opens again',
    caughtdrawer: (e, x, a) => a && a + ' caught taking from the drawer',
    saidorder: (e) => plOf(e) && 'Nobody at ' + plOf(e) + ' knows the order',
    coldsnap: (e, x) => (x.t < 0 ? Math.abs(x.t) + ' below' : x.t + ' degrees') + ' as a cold snap settles in' + (x.n > 1 ? '; ' + numw(x.n).toLowerCase() + ' furnaces quit' : ''),
    lostdog: (e, x) => 'Lost: ' + x.n + ', ' + ST.breedW({ k: 'dog', br: x.br, mx: x.mx, sx: x.sx, uid: 'a' + x.an, i: x.an }),
    founddog: (e, x) => x.n + ' is home' + (x.days > 1 ? ' after ' + numw(x.days).toLowerCase() + ' days' : ''),
    hailstorm: (e, x) => (x.w ? 'Hard wind' : 'Hail') + ' on ' + ST.stsW(x.sts) + '; ' + numw(x.n).toLowerCase() + (x.n === 1 ? ' roof' : ' roofs') + ' leaking',
    scammed: (e, x, a) => a && 'Roofers from ' + x.st + ' take ' + a + '’s money and leave',
    gotfixed: (e, x) => (x.pt === 5 ? 'New porch' : ['New roof', 'New furnace', 'New wiring', 'Pipes fixed', 'Fresh paint', '', 'New windows'][x.pt]) + ' at the ' + famAt(e) + ' house',
    fixedagain: (e, x) => ['The roof leaks', 'The furnace quits', 'The wiring goes', 'The pipes go', 'The paint peels', 'The porch goes', 'The windows stick'][x.pt] + ' again at the ' + famAt(e) + ' house',
    partfail: (e, x) => ['Roof', 'Furnace', 'Wiring', 'Pipe', 'Paint', 'Porch', 'Window'][x.pt] + ' trouble at the ' + famAt(e) + ' house',
    leftbroken: (e, x) => 'The ' + famAt(e) + ' house still needs ' + ST.PARTW[x.pt].fix,
    frost: () => 'Frost comes late; gardens covered with bedsheets', frostkill: (e, x, a) => a && 'Frost gets ' + a + '’s ' + (x.lo < 27 ? 'garden' : 'tomatoes'), coyote: (e, x, a) => a && 'Coyotes get ' + a + '’s ' + (x.hens ? 'hens' : 'cat, ' + x.n),
    bigbuck: (e, x, a) => (x.e === 'shot' ? a && a + ' gets ' + ST.buckName(x.n) + ' at last' : x.e === 'died' ? 'Big buck found dead; nobody ever got him' : 'Big buck on the ridge, and nobody can get him'),
    learneddish: (e, x, a, b) => a && b && a + ' gets ' + b + '’s ' + ST.D.DISHES[x.d][0] + ' right at last', chorefight: (e, x, a, b) => a && b && a + ' and ' + b + ' have it out about the dishes',
    mowed: (e, x, a) => a && a + ' mows the ' + ST.lnAt(P(e.w[1]), e.i) + ' yard, unasked',
    vfdjoin: (e, x, a) => a && a + ' joins the volunteer fire department',
    soldout: (e) => plOf(e) && plOf(e) + ' sells out of ' + ST.goodOf(e.x.g)[1],
    lostsupplier: (e, x) => plOf(e) && cap(ST.supplyW(x.k, x.g)) + ' for ' + plOf(e) + ' from Milford now',
    closedfor: (e) => plOf(e) && plOf(e) + ' shut for a funeral',
    opened: (e, x, a) => (x.type === 'farm' ? a && a + ' takes over a farm' : plOf(e) && 'New in town: ' + plOf(e)),
    orphans: (e, x) => { const last = P(e.w[e.w.length - 1]); if (!last || e.w.length < 2) return ''; const kids = ST.list(kidsOf(e)); const one = e.w.length === 2, k0 = P(e.w[0]); return x.par ? kids + (one ? ' goes' : ' go') + ' to live with ' + (one ? ST.pro(k0, 'his') : 'their') + ' ' + (last.sex === 'm' ? 'father' : 'mother') : nameAt(last.id, e) + ' takes in ' + kids; },
    peace: (e, x, a, b) => a && b && a + ' and ' + b + ' end their feud',
    petition: (e, x, a, b) => x.n && (x.rc != null ? (b ? ST.num(x.n) + ' sign to recall ' + b : '') : x.n + ' sign against the bypass'),
    recession: () => 'Hard times: orders dry up across the county',
    // S8-A (R40, R23).
    expecting: (e, x, a, b) => a && (x.um ? 'A baby on the way for ' + a : b ? a + ' and ' + b + ' expect a baby' : a + ' expects a baby'),
    toldparents: (e, x, a) => a && a + ' tells the family',
    stillborn: (e, x, a) => a && a + ' loses a baby at birth',
    adoptedout: (e, x, a) => a && P(e.w[1]) && 'A baby goes home with ' + nameAt(e.w[1], e) + ' and ' + (P(e.w[2]) ? nameAt(e.w[2], e) : ''),
    fostered: (e, x, a, b) => a && b && a + ' and ' + b + ' take in ' + (e.w.length > 4 ? 'the children' : 'a child'),
    adoption: (e, x, a, b) => a && b && a + ' and ' + b + ' adopt a baby',
    revealed: (e, x) => P(e.w[1]) && nameAt(e.w[1], e) + ' learns who ' + ST.pro(P(e.w[1]), 'his') + ' father is',
    calledoff: (e, x, a, b) => a && b && 'Wedding off for ' + a + ' and ' + b,
    recovery: () => 'Business picks up again',
    rescue: (e, x, a, b) => a && b && a + ' saves ' + b + ' from the flood',
    rivalopen: (e, x) => 'A second ' + ((ST.D.BIZ[x.k] && ST.D.BIZ[x.k].label) || 'shop') + ' on Main St: a price war',
    rivalry: (e, x) => x.n && twn() + (x.win ? ' beats ' : ' falls to ') + x.n + ', ' + score(x),
    schoolclosed: () => 'The school closes; buses to Milford',
    shoplocal: (e, x, a) => a && 'Shop Local drive: ' + x.n + (x.n === 1 ? ' family signs' : ' families sign'),
    shortweeks: () => 'Mill goes to four-day weeks',
    handover: (e, x, a) => a && plOf(e) && a + ' buys ' + plOf(e) + ' on a handshake',
    lastpayment: (e, x, a) => a && plOf(e) && a + ' makes the last payment on ' + (x.on || plOf(e)),
    barrule: (e, x) => 'A new rule at ' + (plOf(e) || 'the bar') + ': ' + (x.r === 'ends' ? 'two people sit at opposite ends' : ST.ruleW(x.r, x)),
    tookover: (e, x, a) => a && plOf(e) && (x.how === 'bought' ? a + ' buys ' + (x.was || plOf(e)) : a + ' takes over ' + plOf(e)),
    tornado: (e, x) => 'Tornado ' + (x.n ? 'flattens ' + (x.n === 1 ? 'a building' : x.n + ' buildings') : 'hits town') + (x.siren ? '' : ', with no warning'),
    vandal: (e, x, a) => a && x.what && 'Vandals hit ' + x.what + '; ' + a + ' blamed',
    warover: (e, x) => (x.truce ? 'Price war ends in a truce' : x.lost ? 'Price war over: ' + x.lost + ' closes' : ''),
    // S7-A (R14): a dream made, in the paper's words.
    // S7-B (R41, R33, R32): the benefit supper, a bedside, someone looking after a parent.
    benefit: (e, x, a) => a && 'Supper for ' + a + ' raises ' + ST.cash(x.raised || 0, e.d),
    // S7-C (R34, R35): the town's biggest funeral; a feud ended by a baby.
    funeral: (e, x, a) => a && x.big && x.n >= 60 && (x.n >= 200 ? 'Hundreds say goodbye to ' : cap(numw(Math.round(x.n / 10) * 10).toLowerCase()) + ' say goodbye to ') + a,
    // S9-A (R58, R64): families walking out, and the babies nine months after a title.
    churchsplit: (e, x) => numw(x.n) + (x.n === 1 ? ' family leaves ' : ' families leave ') + ST.CHN(x.fr) + ' for ' + ST.CHN(x.to),
    titlebabies: (e, x) => numw(x.n) + ' babies, ' + (x.wk ? 'and it all goes back to the title' : 'nine months after the title'),
    // S9-B (R59, R60, R65): football, the fair, the town's birthday and its time capsule.
    // S9-C (R52, R54): farms and the mill hands' union.
    // S10-A (R68, R70, R71, R72).
    firsttv: (e, x, a) => 'First color TV on ' + x.st,
    bigbox: () => 'A supercenter opens in Milford',
    chainbuy: (e, x, a) => 'A chain buys ' + x.was,
    bankbought: (e, x) => x.was + ' is sold to a bigger bank',
    cutback: (e, x) => ({ post: 'County to close the post office', doctor: 'Clinic to lose its doctor', bank: 'Bank to close its branch here' })[x.v],
    serviceloss: (e, x) => ({ post: x.to === 'dollar' ? 'The post office moves to the dollar store' : x.to === 'hall' ? 'The post office moves to town hall' : 'The post office moves in with the groceries', doctor: 'A doctor only on Tuesdays', bank: 'The bank leaves town' })[x.v],
    countyrace: (e, x, a) => a && (x.won ? a + ' wins the county seat' : a + ' loses the county race'),
    recordwx: (e, x) => ({ hi: x.v + '°: hottest day on record', lo: x.v + '°: coldest day on record', snow: x.v + ' inches: biggest snow on record', wetrun: x.v + ' wet days running, a record' })[x.k],
    wellsdry: () => 'Wells go dry on the county road',
    dryend: (e, x) => 'Rain ends the ' + numw(x.n).toLowerCase() + '-year drought',
    boughtout: (e, x, a) => a && (x.no ? a + ' won’t sell to the town' : 'Town buys out ' + a + '’s house by the creek'),
    named: (e, x) => 'They call it ' + x.n + ' now', // (S11-A, R79, R78)
    honored: (e, x, a) => a && 'A place is named for ' + a,
    photodown: (e, x, a) => (x.to != null && a ? a + ' takes a picture home' : 'The old pictures come down'), // (S11-C, R81)
    editorial: (e) => 'Editorial: ' + ST.edTitle(e), // (S11-B, R80)
    lettered: (e, x, a) => a && 'A letter from ' + a,
    printed: (e, x, a) => a && ({ theft: 'Money gone, and ' + a + ' named', arson: a + ' named over the fire', windfall: 'The money ' + a + ' came into' })[x.k],
    correction: (e, x, a, b) => b && 'Correction: the Ledger had ' + b + ' wrong',
    scholarship: (e, x, a) => a && a + ' gets the town’s scholarship',
    lastwitness: (e, x, a) => a && a + ', the last who saw it',
    bench: (e, x, a) => a && 'A bench for ' + a,
    kinfollowed: (e, x, a) => a && a + '’s family follows',
    firstoutsider: (e, x, a) => a && a + ' wins a seat, the first from away',
    roadstay: (e, x, a) => a && a + ' gives up the road',
    arrived: (e, x, a) => (x.sb && a ? a + ' crosses the picket line' : ''),
    notback: (e, x, a) => a && (x.n === 1 ? a + ' doesn’t come back' : 'Empty stools at ' + (plOf(e) || 'the counter')),
    masksfight: (e, x, a, b) => a && b && a + ' and ' + b + ' fall out over masks',
    lockdown: () => 'The town shuts down',
    openagain: () => 'The town opens up again',
    rodeitout: (e, x, a) => a && a + ' comes home to ride it out',
    worldday: (e, x) => ({ moon: 'A man walks on the moon', nixon: 'The president resigns', shuttle: 'The shuttle is lost', towers: 'The towers fall in New York', lockdown: 'A national emergency' })[x.k],
    draftnight: (e, x) => (x.n === 1 ? 'One young man draws a draft number' : numw(x.n) + ' young men draw draft numbers'),
    drafted: (e, x, a) => a && a + ' is drafted',
    ran: (e, x, a) => a && a + ' goes to Canada',
    killedaway: (e, x, a) => a && a + ' killed in ' + (x.war === 'the Gulf' ? 'the Gulf war' : x.war || 'the war'),
    missing: (e, x, a) => a && a + ' missing in ' + (x.war === 'the Gulf' ? 'the Gulf war' : x.war || 'the war'),
    memorial: (e, x, a) => a && a + '’s name goes on the stone',
    farmhurt: (e, x, a) => a && a + ' hurt with the crop still in the field',
    harvestbee: (e, x, a) => a && 'Neighbors bring in ' + a + '’s crop',
    farmsplit: (e, x) => x.fam && (x.buy ? 'One keeps the ' + x.fam + ' farm whole' : 'The ' + x.fam + ' farm is divided'),
    landsold: (e, x) => x.fam && x.fam + ' land sold' + (x.co ? ' to a company' : ''),
    herdsick: (e, x) => x.fam && 'Sickness in the ' + x.fam + ' barn',
    herdsale: (e, x) => x.fam && 'The last of the ' + x.fam + ' herd is sold',
    farmauction: (e, x) => x.fam && 'Bank auctions the ' + x.fam + ' farm',
    pennyauction: (e, x) => x.fam && 'Neighbors save the ' + x.fam + ' farm with a penny',
    unionvote: (e, x) => 'Mill hands vote ' + (x.won ? 'for' : 'against') + ' a union, ' + (x.won ? x.n + ' to ' + x.no : x.no + ' to ' + x.n),
    strike: () => 'Mill hands walk out',
    crossed: (e, x, a) => a && a + ' crosses the picket line',
    strikefund: (e, x) => 'Church raises ' + ST.cash(x.amt, e.d) + ' for the strikers',
    strikeend: (e, x) => (x.sh ? 'Strike ends as the mill closes' : 'Strike ends after ' + x.n + ' days' + (x.won ? ' with a raise' : ' with nothing')),
    injured: (e, x, a) => a && a + ' hurt against ' + x.opp,
    offer: (e, x, a) => a && 'A college writes to ' + a,
    coachfired: (e, x, a) => a && 'School lets Coach ' + a + ' go',
    champion: (e, x, a) => a && a + '’s ' + (ST.FAIRW[x.k] || 'entry') + (x.k === 'quilt' || x.k === 'garden' ? ' take' + (x.k === 'quilt' ? 's' : '') + ' best in show' : ' takes grand champion'),
    jubilee: (e, x) => twn() + ' turns ' + x.n,
    capsule: (e, x) => 'Time capsule buried until ' + x.open,
    capsuleopen: (e, x) => 'Town opens its ' + x.y + ' time capsule',
    feudended: (e, x) => x.a && x.b && 'New baby ends the ' + x.a + '-' + x.b + ' feud',
    cameback: (e, x, a) => { const b = P(e.w[1]) ? nameAt(e.w[1], e) : ''; return a && b && (x.k === 'home' ? b + ' comes home to ' + a + '’s bedside' : a + ' and ' + b + ' make peace at the bedside'); },
    stayedaway: (e, x, a) => { const b = P(e.w[1]) ? nameAt(e.w[1], e) : ''; return a && b && b + ' stays away from ' + a + '’s bedside'; },
    caring: (e, x, a) => { const b = P(e.w[1]) ? nameAt(e.w[1], e) : ''; return a && b && (x.quit ? b + ' leaves work to look after ' + a : b + ' takes over looking after ' + a); },
    dream: (e, x, a) => a && ({ foreman: a + ' makes foreman at the mill', shop: a + ' opens a place of ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'his') : 'their') + ' own', seat: a + ' wins a seat on the council', leave: a + ' leaves town at last', farm: a + ' buys a farm of ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'his') : 'their') + ' own', family: 'A full house at last for ' + a })[x.k],
    lastshift: (e, x, a) => a && (ST.T.L[e.p] && ST.T.L[e.p].k === 'mill' ? 'The line stops for ' + a + ' after ' + x.yrs + ' years' : a + '’s last day after ' + x.yrs + ' years' + (plOf(e) ? ' at ' + plOf(e) : '')),
    retired: (e, x, a) => a && (x.yrs >= 30 ? a + ' retires after ' + x.yrs + ' years' + (plOf(e) ? ' at ' + plOf(e) : '') : a + ' retires' + (plOf(e) ? ' from ' + plOf(e) : '')),
    returned: (e) => { const ns = e.w.filter((id) => P(id)).map((id) => nameAt(id, e)); return ns.length ? ST.list(ns) + (ns.length === 1 ? ' comes home' : ' come home') : ''; },
    will: (e, x, a, b) => a && b && a + '’s will: ' + (x.house ? 'the house' : 'most of it') + ' goes to ' + b,
    announce: (e) => { const ns = e.w.filter((id) => P(id)).map((id) => nameAt(id, e)); return ns.length ? ST.list(ns) + (ns.length === 1 ? ' runs' : ' run') + ' for council' : ''; },
    inherit: (e, x, a) => a && a + ' moves into the family home',
    movedin: (e, x, a, b) => a && b && a + ' moves in with ' + b,
    theft: (e, x, a) => a && plOf(e) && 'Theft at ' + plOf(e) + '; ' + a + ' to blame',
    fundraiser: () => 'First Church raises money for the families',
    burglary: (e) => P(e.w[0]) && 'Break-in at the ' + ST.lnAt(P(e.w[0]), e.i) + ' home',
    budget: (e, x) => 'Town ends the year ' + (x.net < 0 ? 'in the red' : 'ahead'),
    spent: (e, x) => x.on && 'Town pays for ' + x.on,
    vote: (e, x) => ST.D.ISSUES[x.k] && 'Council ' + (x.pass ? 'says yes to ' : 'says no to ') + ST.issueW(x) + (x.ay ? ', ' + (x.pass ? x.ay.length + '-' + x.nay.length : x.nay.length + '-' + x.ay.length) : ''),
    seat: (e, x, a) => a && a + ' gets a council seat',
    // S3-A (R57, R26): luck, and a family name turned around.
    windfall: (e, x, a) => a && x.amt && (x.k === 'ticket' ? a + ' wins ' + ST.cash(x.amt, e.d) + ' on a scratch ticket' : x.k === 'gravel' ? a + ' sells gravel rights for ' + ST.cash(x.amt, e.d) : a + ' inherits ' + ST.cash(x.amt, e.d)),
    livedown: (e, x, a) => a && x.ln && a + ' turns the ' + x.ln + ' name around',
    // S5-A (R30): a family that could not sit at one table.
    twodinners: (e, x, a, b) => a && b && 'Two Thanksgiving tables for the family: ' + a + '’s and ' + b + '’s',
    // S5-B (R31, R4): round birthdays, anniversaries, and somebody who went looking.
    bday: (e, x, a) => a && x.n && (x.n >= 100 ? a + ' turns 100' : a + ' turns ' + x.n),
    wedanniv: (e, x, a, b) => a && b && x.n && a + ' and ' + b + ' mark ' + x.n + ' years',
    checked: (e, x, a, b) => a && b && a + ' finds ' + b + ' after a fall',
    // S5-C (R61, R66): the working year and the porch.
    buck: (e, x, a) => a && x.pts && a + (x.pts === 8 || x.pts === 11 || x.pts === 18 ? ' bags an ' : ' bags a ') + x.pts + '-point buck',
    huntaccident: (e, x, a) => a && a + ' shot in a hunting accident',
    dogbite: (e, x, a, b) => b && 'Dog bites ' + b,
    barking: (e, x, a) => 'Another call about the ' + ST.plural(x.ln) + '’ dog',
    henskilled: (e, x, a, b) => b && 'Dog kills ' + numw(x.c).toLowerCase() + ' of ' + b + '’s hens',
    claim: (e, x, a, b) => a && b && a + ' takes ' + b + ' to court over a ' + (x.why === 'wreck' ? 'wreck' : 'dog'),
    claimdone: (e, x, a, b) => a && b && (x.won ? 'Judge sides with ' + a + ' over a ' + (x.why === 'wreck' ? 'wreck' : 'dog') : 'Judge throws out ' + a + '’s claim'),
    pickedup: () => 'Stray dog caught, taken to Milford',
    pethome: (e, x, a) => a && a + ' takes ' + x.n + ' home from the shelter',
    towndog: () => 'Main St has a dog now',
    towndogdied: () => 'The town dog dies',
    eqfail: (e, x) => (x.it === 'sign' ? 'A letter goes dark at ' + (plOf(e) || 'the shop') : x.it === 'roof' ? 'The roof leaks at ' + (plOf(e) || 'the shop') : 'The ' + ST.eqName(x.it) + (/^(taps|dryers|tubs)$/.test(x.it) ? ' quit at ' : ' quits at ') + (plOf(e) || 'the shop')),
    inspected: (e, x) => 'The county gives ' + (plOf(e) || 'a shop') + ' ' + (/^8/.test(x.n) ? 'an ' : 'a ') + x.n,
    leak: (e, x, a, b) => b && plOf(e) && 'Word gets out about ' + b + ', from ' + plOf(e),
    badcheque: (e, x, a) => a && plOf(e) && a + '’s name goes up by the register at ' + plOf(e),
    robbery: (e, x, a) => a && plOf(e) && plOf(e).replace(/^the /, 'The ') + ' robbed at closing; ' + a + ' was alone',
    tornout: (e, x, a, b) => a && b && b + ' burns the pages: ' + a + ' owes nothing',
    latepay: (e) => 'Paychecks a week late' + (plOf(e) ? ' at ' + plOf(e) : ''),
    tabcalled: (e, x) => 'The ' + ST.plural(x.ln) + '’ tab is called in' + (plOf(e) ? ' at ' + plOf(e) : ''),
    leftstore: (e, x) => 'The ' + ST.plural(x.ln) + ' stop going to ' + (plOf(e) || 'the store'),
    truckclip: (e, x, a) => a && 'Mill truck clips ' + a + '’s bike',
    sidewalkfall: (e, x, a) => a && a + ' hurt on a broken sidewalk',
    recall: (e, x, a) => a && (x.out ? a + ' recalled, ' + x.yes + ' to ' + x.no : a + ' survives the recall')
  };
  // E28: a short headline, the way a small paper would set it. Falls back to the first sentence of the story.
  W.headline = (e) => {
    if (!e) return '';
    const x = e.x || {}, cw = ST.CASEWORD || {}, w0 = P(e.w[0]);
    // S2-C (R43): from 2014 the paper says what it was (x.od 2); the town's first is news of its own.
    if (e.k === 'death' && w0 && x.od === 2) return (x.first && !W.soft() ? 'The town’s first overdose death: ' : 'Pills claim ') + nameAt(w0.id, e) + ', ' + x.a;
    if (e.k === 'death' && w0 && x.a != null) return nameAt(w0.id, e) + ', ' + (x.a < 1 ? ST.babyLived(w0, e.d) + ' old' : x.a);
    if (e.k === 'birth' && w0) return 'Welcome, ' + nameAt(w0.id, e);
    if (e.k === 'wedding' && w0 && P(e.w[1])) return nameAt(w0.id, e) + ' weds ' + nameAt(e.w[1], e);
    if (e.k === 'election' && w0) { const n = ST.lnAt(w0, e.i); return x.changed ? n + (x.lose >= 0 ? ' wins the mayor’s chair' : ' is the new mayor') : n + ' keeps the mayor’s chair' + (x.lose >= 0 ? '' : ', unopposed'); }
    if (x.k === 'assault' && w0 && W.soft()) return e.k === 'charged' ? nameAt(w0.id, e) + ' charged after trouble at home' : e.k === 'verdict' ? (x.guilty ? nameAt(w0.id, e) + ' found guilty' : 'Jury clears ' + nameAt(w0.id, e)) : firstOf(ST.text(e)); // (S8-C, R42: the mild words)
    if (e.k === 'charged' && w0 && cw[x.k]) return nameAt(w0.id, e) + ' charged in the ' + cw[x.k] + ' case';
    if (e.k === 'verdict' && w0 && cw[x.k]) return x.guilty ? nameAt(w0.id, e) + ' found guilty in the ' + cw[x.k] + ' case' : 'Jury clears ' + nameAt(w0.id, e) + ' in the ' + cw[x.k] + ' case';
    if (e.k === 'cold' && cw[x.k]) return 'The ' + cw[x.k] + ' case goes cold';
    if (e.k === 'feud' && w0 && P(e.w[1])) return nameAt(w0.id, e) + ' and ' + nameAt(e.w[1], e) + ' fall out';
    const hl = HEADS[e.k] ? HEADS[e.k](e, x, w0 ? nameAt(w0.id, e) : '', P(e.w[1]) ? nameAt(e.w[1], e) : '') : '';
    return hl || firstOf(ST.text(e)) || ST.headline(e);
  };
  // I41: the paper's lead is the biggest story, not simply the first: weight = size x 10, one more for each person in it,
  // five more when it touches someone you follow. Only stories of size 2 and up can lead; a list of small ones keeps its order.
  W.pickLead = (evs) => {
    const fol = {}; (ST.T.follow || []).forEach((id) => { fol[id] = 1; });
    let best = -1, bs = -1;
    evs.forEach((e, i) => { const m = W.paperM(e); if (m < 2) return; const sc = m * 10 + e.w.length + (e.w.some((id) => fol[id]) ? 5 : 0); if (sc > bs) { bs = sc; best = i; } });
    return best < 0 ? 0 : best;
  };
  // The first two sentences of an obituary: who died, and where they came from. F: the name marks to use.
  W.obitLead = (p, F) => (p && p.d ? sentences(ST.obit(p, F)).slice(0, 2).join(' ') : '');
  // E53: the lead paragraph under a headline never says the headline again. With a short headline it is the whole story;
  // when the headline is the first sentence, it starts at the next one. A death is told by its obituary.
  W.leadText = (e, F) => {
    const p = P(e.w[0]);
    if (e.k === 'death' && p && p.dEv === e.i) return W.obitLead(p, F);
    const all = sentences(ST.text(e, F)), top = firstOf(ST.text(e));
    // A wedding's first sentence ("Sierra and Kinsley were married") is its headline said again.
    const same = W.headline(e) === top || (e.k === 'wedding' && /were married$/.test(top));
    return (same ? all.slice(1) : all).join(' ');
  };
  // Two events that tell the same thing: a death and the accident or illness of the same person that caused it, or
  // two of the same kind about the same person. Used to leave out a "Because:" or a cause that only says it again.
  const SELFK = { millaccident: 1, crash: 1, diagnosed: 1, killing: 1, fire: 1, flood: 1, blizzard: 1, tornado: 1 };
  W.sameStory = (a, b) => {
    if (!a || !b) return false;
    if (a.k === b.k && a.w[0] === b.w[0]) return true;
    const d = a.k === 'death' ? a : b.k === 'death' ? b : null, o = d === a ? b : a;
    return !!d && o.w[0] === d.w[0] && (!!SELFK[o.k] || (o.x && o.x.dead === d.w[0]));
  };
  // Births in a list become one item: "Three babies in three weeks" with the babies' first names.
  const spanWord = (days) => {
    if (days < 1) return 'in one day';
    if (days < 8) return 'in one week';
    if (days < 63) { const n = Math.ceil(days / 7); return 'in ' + lw(n) + ' weeks'; }
    const n = Math.max(2, Math.round(days / 30.4)); return n >= 12 ? 'in a year' : 'in ' + lw(n) + ' months';
  };
  W.birthsHead = (evs) => numw(evs.length) + ' babies ' + spanWord(Math.max.apply(null, evs.map((e) => e.d)) - Math.min.apply(null, evs.map((e) => e.d)));
  // Marked names (UI.linked makes them buttons): "Nora, Sadie and Stella".
  W.birthsNames = (evs) => ST.list(evs.slice().sort((a, b) => a.d - b.d || a.i - b.i).map((e) => { const p = P(e.w[0]); return p ? mk(p.id, p.fn) : 'a baby'; }));
  // A list of events with two or more births merged into one item where the first birth was. Items: an event, or { births: [..] }.
  W.mergeBirths = (evs) => {
    const bs = evs.filter((e) => e.k === 'birth' && P(e.w[0]));
    if (bs.length < 2) return evs.slice();
    const out = []; let put = false;
    evs.forEach((e) => { if (bs.indexOf(e) < 0) out.push(e); else if (!put) { put = true; out.push({ births: bs }); } });
    return out;
  };

  // E26: gaps between steps of a story, in plain words. "The same day", "Two weeks later", "55 years later".
  W.gap = (days, word) => {
    word = word || 'later'; days = Math.abs(days);
    if (days < 1) return 'The same day';
    const n = days < 14 ? days : days < 61 ? Math.round(days / 7) : days < 730 ? Math.round(days / 30.4) : Math.round(days / 365.25);
    const u = days < 14 ? 'day' : days < 61 ? 'week' : days < 730 ? 'month' : 'year';
    return (n === 1 ? (u === 'day' ? 'A day' : 'A ' + u) : (n < NUMW.length ? NUMW[n] : String(n)) + ' ' + u + 's') + ' ' + word;
  };
  // The people a story is about, each with how they stand to the first of them and how they are now: "Wife, grieving".
  // For a death, the close family in town is added. Never says Affair or Crush (only the player may know those).
  const HIDEREL = /^(Affair|Secret romance|Crush)$/;
  const DEADK = { death: 1, millaccident: 1, killing: 1 };
  W.touched = (e, now) => {
    const main = P(e.w[0]); if (!main) return [];
    const out = [], seen = {}, dead = DEADK[e.k] ? main : e.k === 'crash' && e.x && e.x.dead != null ? P(e.x.dead) : e.k === 'crash' && e.x && e.x.died ? P(e.w[0]) : null;
    const add = (p, isMain) => {
      if (!p || seen[p.id]) return; seen[p.id] = 1;
      let rel = isMain ? '' : ST.relLabel(main, p); if (HIDEREL.test(rel) || rel === 'Knows' || rel === 'Friendly') rel = '';
      // Little ones get no mood word (a newborn is not lonely), and grief reads the same as What came of it says.
      const ag = !p.d && !p.aw ? ST.age(p, now.day) : 99, mourns = dead && p.grief > 40 && now.day - e.d < 3 * 365;
      const m = p.d || p.aw ? '' : ag < 1 ? 'New baby' : ag < 5 ? 'Little one' : mourns ? 'Grieving' : W.mood(p).word;
      const st = p.d ? 'died ' + ST.year(p.d) : p.aw ? 'moved away' : m && m !== 'Content' ? m.toLowerCase() : '';
      const label = rel ? rel + (st ? ', ' + st : '') : st ? Cap(st) : '';
      out.push({ p: p, rel: rel, label: label });
    };
    add(main, true);
    e.w.slice(1).forEach((id) => add(P(id)));
    if (dead && dead.dEv === e.i && e.m >= 2) {
      const fam = [dead.wid0, dead.sp].concat(dead.kids, dead.pa, ST.sibs ? ST.sibs(dead) : []).filter((id) => id != null && id >= 0).map(P).filter((q) => q && here(q) && !q.d);
      fam.forEach((q) => { if (out.length < 9) add(q); });
    }
    return out;
  };
  // E26: what came of a story. fx: the events it led to (through the effects index), oldest first. lines: how things
  // stand now, in plain words with names marked: "Norma lives alone now.", "The town is uneasy over it."
  const LONEK = { death: 1, millaccident: 1, killing: 1, crash: 1, divorce: 1, left: 1, jailed: 1, movedout: 1 };
  W.after = (e, now) => {
    const T = ST.T, fx = W.effects(e).filter((x) => ST.visible(x, now) && !ST.dupe(x)).sort((a, b) => a.d - b.d || a.i - b.i);
    const lines = [], said = {}, say1 = (t) => { if (!said[t]) { said[t] = 1; lines.push(t); } };
    const nm = (p) => mk(p.id, first(p));
    const ppl = W.touched(e, now).map((x) => x.p), dead = DEADK[e.k] || (e.k === 'crash' && e.x && (e.x.dead != null || e.x.died));
    // Said once per person, and not when the event that says it is already in the list below.
    const inFx = (id) => id != null && fx.some((x) => x.i === id);
    ppl.forEach((p, n) => {
      if (p.d && p.dEv === e.i) return;
      if (p.d && p.d > e.d) { if (n < 4 && !inFx(p.dEv)) say1(nm(p) + ' died in ' + ST.year(p.d) + '.'); return; }
      if (p.aw && !p.d) { if (n < 4 && (!p.awEv || p.awEv > e.i) && !inFx(p.awEv)) say1(nm(p) + ' has left town since.'); return; }
      if (p.d) return;
      const h = ST.HH(p), home = h ? h.m.map(P).filter((q) => q && here(q) && !q.d) : [];
      const alone = LONEK[e.k] && home.length === 1 && ST.age(p, T.day) >= 18, sad = dead && p.grief > 40 && now.day - e.d < 3 * 365;
      if (alone || sad) say1(nm(p) + (alone ? ' lives alone now' : '') + (alone && sad ? ' and' : '') + (sad ? ' is still grieving' : '') + '.');
    });
    const tm = ST.townMood(now);
    if (tm.why && !/^(Quiet|Content)$/.test(tm.word) && (tm.why === e || (tm.why.c || []).indexOf(e.i) >= 0)) say1('The town is ' + tm.word.toLowerCase() + (tm.word === 'Proud' ? ' of it.' : tm.word === 'Afraid' ? ' because of it.' : ' over it.'));
    // The dishes on the porch are one line, not one row each (S7 review: eight casseroles hid the funeral): the first stays.
    const FOOD = { soup: 1, casserole: 1 }, food = fx.filter((x) => FOOD[x.k] === 1);
    if (food.length > 2) {
      const r = P(food[0].w[1]), un = food.filter((x) => x.k === 'casserole' && x.x && x.x.u).length, n = food.length;
      say1(cap(numw(n)) + ' people brought food to the house that week' + (un && r ? ', some ' + nm(r) + ' hardly knew' : '') + '.');
      return { fx: fx.filter((x) => FOOD[x.k] !== 1 || x === food[0]), lines: lines };
    }
    // So are the friendships strained over masks (S10 review): the first stays.
    const MF = fx.filter((x) => x.k === 'masksfight');
    if (MF.length > 1) { say1(cap(numw(MF.length)) + ' friendships were strained over masks.'); return { fx: fx.filter((x) => x.k !== 'masksfight' || x === MF[0]), lines: lines }; }
    return { fx: fx, lines: lines };
  };

  // E30: Past years as decade chapters, newest first. Each: the mayors, the biggest story, a feud that started, the
  // wedding of the decade, faces of people born here then, and the numbers.
  W.decades = () => W.cache('decades', () => {
    const T = ST.T, nowY = ST.year(T.day), by = {}, dec = (y) => Math.floor(y / 10) * 10;
    const get = (d) => (by[d] = by[d] || { d: d, mayors: [], big: null, feud: null, wed: null, born: [], bornN: 0, b: 0, died: 0, mar: 0, pop: 0, years: [], reun: [] });
    let mayor = -1;
    const lore = {}; (T.lore || []).forEach((l) => { lore[l.ev] = 1; });
    T.E.forEach((e) => {
      if (e.d >= T.day) return;
      const D0 = get(dec(ST.year(e.d)));
      if ((e.k === 'election' || e.k === 'mayor') && P(e.w[0])) { mayor = e.w[0]; if (D0.mayors.indexOf(mayor) < 0) D0.mayors.push(mayor); }
      else if (mayor >= 0 && !D0.mayors.length) D0.mayors.push(mayor);
      if (W.hushed(e) || ST.dupe(e)) return;
      if (e.k === 'reunion' && e.x) D0.reun.push(e);
      if (ST.printable(e) && e.m >= 3 && (!D0.big || e.m > D0.big.m)) D0.big = e;
      if (e.k === 'feud' && P(e.w[0]) && P(e.w[1]) && (!D0.feud || e.m > D0.feud.m)) D0.feud = e;
      if (e.k === 'wedding' && P(e.w[0]) && P(e.w[1])) { const sc = e.m + (lore[e.i] ? 10 : 0); if (!D0.wed || sc > D0.wedS) { D0.wed = e; D0.wedS = sc; } }
    });
    const fol = T.follow || [];
    T.P.forEach((p) => { if (!p.nat || p.b >= T.day) return; const D0 = get(dec(ST.year(p.b))); D0.bornN++; D0.born.push(p); });
    T.stats.forEach((s) => { const D0 = get(dec(s.y)); D0.b += s.b || 0; D0.died += s.d || 0; D0.mar += s.mar || 0; D0.pop = s.pop; D0.years.push(s.y); });
    // The year still going has no numbers yet: its births count from the people born, so "born" and "Born here then" agree.
    const done = {}; T.stats.forEach((s) => { done[s.y] = 1; });
    T.P.forEach((p) => { if (p.nat && p.b < T.day && !done[ST.year(p.b)]) get(dec(ST.year(p.b))).b++; });
    const out = Object.keys(by).map(Number).filter((d) => d <= nowY && d >= dec(T.founded)).sort((a, b) => b - a).map((d) => {
      const D0 = by[d];
      D0.born = D0.born.map((p) => [(fol.indexOf(p.id) >= 0 ? 0 : 2) + (p.d || p.aw ? 1 : 0), p.b, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8).map((x) => x[2].id);
      D0.title = 'The ' + d + 's'; D0.years.sort((a, b) => a - b); delete D0.wedS;
      return D0;
    });
    return out;
  });
  // S8-B: classes, crowds and the ones who left (R37, R38, R39). Display only, worked out from T.cls, p.cls and events.
  W.crowd = (p) => { const k = p.ch && p.ch.crowd; return !p.d && !p.aw && k && p.st === 'student' && ST.age(p) >= 13 ? ST.D.CROWDS[k] : ''; };
  // One class: { y, val, re: its reunions, lines: the two who married, and who died before the caps were thrown }.
  W.classOf = (y) => {
    const T = ST.T, c = T.cls && T.cls[y]; if (!c) return null;
    return W.cache('class' + y, () => {
      const o = { y: +y, val: c.val >= 0 ? P(c.val) : null, re: [], lines: [] }, inC = {}; c.ids.forEach((id) => { inC[id] = 1; });
      let wed = null;
      T.E.forEach((e) => { if (e.k === 'reunion' && e.x && e.x.y === +y) o.re.push(e); else if (!wed && e.k === 'wedding' && inC[e.w[0]] && inC[e.w[1]] && P(e.w[0]) && P(e.w[1])) wed = e; });
      if (wed) o.lines.push('The class couple: ' + mk(wed.w[0], nameAt(wed.w[0], wed)) + ' and ' + mk(wed.w[1], nameAt(wed.w[1], wed)) + ', married in ' + ST.year(wed.d) + '.');
      const g = T.ei[c.ev] ? T.ei[c.ev].d : ST.dnum(+y, 5, 5);
      T.P.forEach((p) => { if (!p.d || p.off || inC[p.id] || p.d >= g || !p.bur || p.arr > p.d) return; const a = (g - p.b) / 365.25; if (a >= 17.55 && a < 18.55 && p.d - p.b > 5 * 365) o.lines.push(mk(p.id, ST.full(p)) + ' would have been in this class. ' + ST.pro(p, 'He') + ' died in ' + ST.year(p.d) + ', at ' + ST.age(p) + '.'); });
      return o;
    });
  };
  // S11-C: photographs (R81). What one is called, who took it, where it hangs now, and who wears what in it.
  W.photoTitle = (o) => {
    const e = ST.T.ei[o.ev], y = ST.year(o.d), n = (i) => (P(o.who[i]) ? P(o.who[i]).fn : ''); if (!e) return 'A picture from ' + y;
    return e.k === 'wedding' ? n(0) + ' and ' + n(1) + ', ' + y : e.k === 'graduated' ? 'The class of ' + y : e.k === 'title' ? 'The ' + y + ' team' : e.k === 'gtitle' ? 'The ' + y + ' girls’ team' : e.k === 'homecoming' ? 'Homecoming, ' + y : e.k === 'bday' ? n(0) + ' at ' + ST.ageW(P(o.who[0]), e.x.n, o.d + 1) + ', ' + y : e.k === 'wedanniv' ? n(0) + ' and ' + n(1) + ', ' + numw(e.x.n).toLowerCase() + ' years married' : e.k === 'visit' ? 'Christmas, ' + y : 'A picture from ' + y;
  };
  W.photoWhat = (o) => { const e = ST.T.ei[o.ev]; return { wedding: 'A wedding', graduated: 'Graduation', title: 'A championship', gtitle: 'A championship', homecoming: 'Homecoming', bday: 'A birthday', wedanniv: 'An anniversary', visit: 'Christmas' }[e ? e.k : ''] || 'A picture'; };
  // { t: the words, act, arg: what a tap opens, if anything }
  W.photoAt = (o) => {
    const T = ST.T, i = +String(o.at || '').slice(1);
    if (!o.at) return { t: o.lost && T.ei[o.lost] ? 'Lost in the ' + (T.ei[o.lost].k === 'tornado' ? 'storm' : 'fire') + ' of ' + ST.year(T.ei[o.lost].d) : 'Not on a wall now' };
    if (o.at[0] === 'l') return { t: 'On the wall at ' + ST.plName(T.L[i]), act: 'place', arg: i };
    return { t: 'On the wall at the ' + ST.hhName(T.H[i]) + ' home', act: 'hh', arg: i };
  };
  W.photoWear = (o, id) => { const e = ST.T.ei[o.ev], p = P(id); if (!e || !p) return ''; return e.k === 'title' || e.k === 'gtitle' ? 'jersey' : e.k === 'graduated' ? 'gown' : e.k === 'wedding' && (id === o.who[0] || id === o.who[1]) ? (p.sex === 'f' ? 'bride' : 'suit') : 'none'; };
  // Where someone in it is now: "Died in 1999, at 23", "Moved to Milford in 2004", their work.
  W.whereNow = (p) => (p.d ? 'Died in ' + ST.year(p.d) + (ST.age(p) >= 5 ? ', at ' + ST.age(p) : '') : ST.jobLine(p));
  // The faces of one life, about every ten years (R82): [[day, year, age]], the last one now, or as they were at the end.
  W.faceYears = (p) => { const end = p.d || ST.T.day, out = [], a1 = Math.floor((end - p.b) / 365.25); for (let a = 5; a < a1 - 3; a += 10) { const d = Math.round(p.b + (a + 0.5) * 365.25); out.push([d, ST.year(d), a]); } out.push([end, ST.year(end), a1]); return out; };
  W.classList = (y) => { const T = ST.T, c = T.cls && T.cls[y]; return c ? c.ids.map(P).filter(Boolean).sort((a, b) => a.bn.localeCompare(b.bn) || a.id - b.id).map((p) => ({ p: p, sub: (c.val === p.id ? 'Valedictorian · ' : '') + ST.jobLine(p) })) : []; };
  // A fire, minute by minute (S15-A, D95): { line, out, came, of, dmg, saved: what was carried out or still hung there after }.
  const clk = (h, m) => { const t = h * 60 + m, H = Math.floor(t / 60) % 24; return (H % 12 || 12) + ':' + String(t % 60).padStart(2, '0') + (H < 12 ? ' am' : ' pm'); };
  W.fireCard = (e) => {
    const T = ST.T, x = e.x || {}, t = x.t, numw = (n) => (n === 13 ? 'Thirteen' : n === 14 ? 'Fourteen' : W.numw(n)); if (e.k !== 'fire' || !t) return null;
    const o = { line: 'The siren went at ' + clk(e.h, t[0]) + '. ' + (t[1] >= t[2] ? 'All ' + numw(t[2]).toLowerCase() + ' made it.' : (t[1] ? numw(t[1]).replace(/^./, (c) => c.toUpperCase()) : 'None') + ' of ' + numw(t[2]).toLowerCase() + ' made it.') + ' Out at ' + clk(e.h, t[3]) + '.', dmg: x.dm || 0, saved: [] };
    const p = e.w.length ? P(e.w[0]) : null, h = p && p.hh >= 0 && T.L[e.p] && !T.L[e.p].biz ? T.H[p.hh] : null; if (!h) return o;
    // Only what is truly there still: animals that lived through it, a picture on their wall, a thing handed down.
    (T.A || []).filter((a) => a.n && a.hh === h.i && a.b < e.d && (!a.d || a.d > e.d) && a.g < e.d).slice(0, 2).forEach((a) => o.saved.push(a.n + ' the ' + ST.animalKind(a)));
    const ph = ST.photosAt ? ST.photosAt(T, 'h' + h.i).filter((q) => q.d < e.d)[0] : null; if (ph) o.saved.push('a picture off the wall (' + W.photoTitle(ph) + '), ' + ['wet but whole', 'black at one corner', 'without a mark on it'][Math.floor(ST.hash(e.d, e.p, 'pic') * 3)]);
    const hl = ST.thingsOf(h).filter((q) => q.hist[0][1] < e.d)[0]; if (hl) o.saved.push(ST.thingW({ tk: hl.k, fr: W.thingFrom(hl) }, hl.own));
    return o;
  };
  // The body (S16-A, D3), grown-ups only: { sleep, weight, fit, pain }, each { t, sub, ev } or null. What changed is said and
  // what started it, never a number to be judged by. A secret that keeps somebody up is never named here.
  const SINCEW = { laidoff: 'the layoff', layoffs: 'the layoffs', closed: 'the shop closed', unfit: 'leaving the mill', fired: 'losing the job', walkedoff: 'walking off the job', dropout: 'leaving school', retired: 'retiring', birth: 'the baby came', sober: 'the drinking stopped', relapse: 'the drinking started again', drinking: 'the drinking started', foreclosed: 'losing the farm', crash: 'the wreck', crossed: 'the strike' };
  W.bodySince = (p, e, day) => { if (!e) return ''; const q = P(e.w[0]); if (e.k === 'death' && q && q !== p) return 'since ' + q.fn + ' died'; if (e.k === 'diagnosed') return 'since ' + ST.pro(p, 'he') + ' got sick'; return SINCEW[e.k] ? 'since ' + SINCEW[e.k] : day ? 'since ' + ST.year(day) : ''; };
  const hoursW = (n) => { const h = Math.floor(n / 10), r = n - h * 10; return r >= 7.5 ? lw(h + 1) + ' hours' : r >= 2.5 ? lw(h) + ' and a half hours' : lw(h) + ' hours'; };
  const HURTW = { back: ['The back', 's'], hand: ['The bad hand', 's'], knees: ['The knees', ''], arth: ['The joints', ''], arm: ['The arm', 's'] };
  const upWhy = (p, w) => {
    if (!w) return ''; const e = w.ev > 0 ? ST.T.ei[w.ev] : null, d = e && e.k === 'death' && P(e.w[0]) ? P(e.w[0]) : null, his = ST.pro(p, 'his');
    return w.k === 'baby' ? 'There’s a baby in the house.' : w.k === 'night' ? 'Nights at the mill, and the days are too light to sleep in.' : w.k === 'grief' ? 'Lies awake' + (d ? ' thinking of ' + d.fn : '') + '.' : w.k === 'pain' ? 'It hurts to lie still.' : w.k === 'strain' || w.k === 'worry' ? 'Too much on ' + his + ' mind.' : w.k === 'drink' ? 'Drink puts ' + ST.pro(p, 'him') + ' to sleep, and it doesn’t last the night.' : 'Something keeps ' + ST.pro(p, 'him') + ' up.';
  };
  W.body = (p) => {
    const T = ST.T, b = p && p.bd; if (!b || p.d || p.aw || T.day - p.b < 6575) return null; const o = { sleep: null, weight: null, fit: null, pain: null };
    const w = b[0] < 62 ? ST.tiredWhy(p) : null, sec = w && w.ev > 0 && T.ei[w.ev].x && T.ei[w.ev].x.s;
    o.sleep = { t: 'Sleeping about ' + hoursW(b[0]) + ' a night', sub: w ? upWhy(p, w) : b[0] >= 78 ? 'Sleeps like a log.' : '', ev: w && w.ev > 0 && w.k !== 'secret' && w.k !== 'drink' && !sec ? w.ev : -1, tired: b[0] < ST.TIREDAT };
    const n = b.length > 4 ? Math.round(b[1] - b[5]) : 0, e = b.length > 4 ? T.ei[b[6]] : null, s = n ? W.bodySince(p, e && !(e.x && e.x.s) ? e : null, b[4]) || 'since ' + ST.year(b[4]) : '';
    o.weight = Math.abs(n) >= 5 ? { t: (n > 0 ? 'Up ' : 'Down ') + Math.abs(n) + ' lb ' + s, sub: '', ev: e && !(e.x && e.x.s) ? e.i : -1 } : null; // (nothing to say when it hasn’t changed)
    const dog = p.rt && ST.X.rtHas(p, 'dog') ? 'Walks the dog every day.' : '', f = b[2];
    o.fit = { t: f >= 70 ? 'Strong, and hard to tire out' : f >= 52 ? 'In good shape' : f >= 34 ? 'Gets around fine' : f >= 20 ? 'Winded at the top of the stairs' : 'Has to sit down and rest often', sub: dog, ev: -1 };
    const v = b[3], hc = p.hc || []; let c = null, m = 0; hc.forEach((x) => { const a = ST.ACHE[x[0]] || 0; if (a > m) { m = a; c = x; } }); const hw = c && !(p.ill && v > 45 && m < 45) ? HURTW[c[0]] : null;
    { const L = (p.inj || []).filter((x) => x[3] > 0 && x[3] < 4), x = L[L.length - 1]; if (x && !hw && v >= 12) { const e = T.ei[x[2]]; o.pain = { t: (x[0] === 'knee' ? 'The bad knee' : x[0] === 'hip' ? 'The bad hip' : 'The ' + x[0]) + ' hurts' + (v > 28 ? ' most days' : ' now and then'), sub: 'Hurt in ' + ST.year(x[1]) + '.', ev: e && !(e.x && e.x.s) ? e.i : -1 }; return o; } } // (an old injury come back, S16-B)
    if (v >= 12) o.pain = { t: hw ? hw[0] + ' hurt' + hw[1] + (v > 50 ? ' every day' : v > 28 ? ' most days' : ' now and then') : v > 45 ? 'In pain a good part of the day' : v > 28 ? 'Sore most days' : 'A few aches', sub: hw && c[1] ? 'Since ' + ST.year(c[1]) + '.' : '', ev: hw && c[3] > 0 && T.ei[c[3]] ? c[3] : -1 };
    return o;
  };
  // Old injuries (S16-B, D4), the oldest first: [{ t: 'Left knee', sub: '1979, the Harlan game. ...', ev }].
  const FROMW = { injured: (e) => 'the ' + e.x.opp + ' game', crash: () => 'a wreck', millaccident: () => 'an accident at the mill', hurt: () => 'an accident at the mill', fight: () => 'a fight', fell: () => 'a fall at home', checked: () => 'a fall at home', sidewalkfall: () => 'a fall on the sidewalk', farmhurt: () => 'an accident on the farm', huntaccident: () => 'a hunting accident', truckclip: () => 'hit by a truck' };
  const INJNOW = (p, x) => { const he = ST.pro(p, 'He'), y = ST.year(x[4]); return x[3] === 1 ? he + ' has limped on it since ' + y + '.' : x[3] === 2 ? 'No ladders since ' + y + '.' : x[3] === 3 ? he + ' has used a cane since ' + y + '.' : x[3] === 4 ? 'Replaced ' + y + '.' : ''; };
  W.injuries = (p) => (p.inj || []).map((x) => { const T = ST.T, e = T.ei[x[2]], s = e && e.x && e.x.s, f = e && !s ? FROMW[e.k] : null, sd = ST.injSide(T, p, x); return { t: cap((sd ? sd + ' ' : '') + x[0]), sub: ST.year(x[1]) + (f ? ', ' + f(e) : '') + '.' + (INJNOW(p, x) ? ' ' + INJNOW(p, x) : ''), ev: e && !s ? e.i : -1, st: x[3] }; });
  // What they are down with, or just over (S16-B, D5): { t, sub, ev, from: { id, t } or null, gave: [ids] }, or null.
  const ATW = { home: 'at home', class: 'at school', work: 'at work', church: 'at church', usual: 'at the usual place' };
  W.sick = (p) => {
    const T = ST.T, g = p && p.cg; if (!g || p.d || p.aw || g[3] === 0 || (g[3] === 2 && T.day - g[6] > 14)) return null;
    const w = ST.CGW(g[0]), kid = T.day - p.b < 4748, dw = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][ST.ymd(g[6]).dow], n = g[6] - T.day, gave = T.live.map(P).filter((q) => q.cg && q.cg[2] === p.id && q.cg[0] === g[0] && q.cg[3] > 0 && q.cg[1] >= g[1]).map((q) => q.id), o = g[2] >= 0 ? P(g[2]) : null;
    return { t: g[3] === 2 ? 'Over ' + w + ' since ' + dw : g[0] === 'pneu' ? 'In bed with pneumonia' : 'Down with ' + w, sub: g[3] === 2 ? '' : g[0] === 'pneu' ? 'It started as the flu.' : (kid ? 'In bed with a cool washcloth and the good blanket. ' : '') + (n < 2 ? 'Nearly over it.' : n > 6 ? 'Better in about a week, most likely.' : 'Better by ' + dw + ', most likely.'), ev: T.ei[g[4]] ? g[4] : -1, from: o ? { id: o.id, t: 'Caught it from ' + ST.full(o), at: ATW[g[7]] || '' } : null, gave: gave };
  };
  // Putting off the doctor (Only you know): { text, sub, ev } or null.
  W.putsOff = (p) => { const T = ST.T, y = p && p.sy; if (!y || p.d || p.aw) return null; const n = Math.round((T.day - y[1]) / 7), s = p.sp >= 0 && !p.sep ? P(p.sp) : null, e = T.ei[y[2]]; return n < 1 ? null : { text: 'Something isn’t right, and ' + ST.pro(p, 'he') + ' won’t see the doctor.', sub: (n === 1 ? 'A week now.' : numw(n) + ' weeks now.') + (s && here(s) && ST.aff(s, p) > 50 && T.day - y[1] >= 14 ? ' ' + s.fn + ' keeps asking ' + ST.pro(p, 'him') + ' to go.' : ''), ev: e ? e.i : -1 }; };
  // What a person keeps not saying (S17-C, D30), the newest first: [{ t, sub, id, ev, ref }]. Only you know; Roger never says a word of it.
  W.UNTOLD = { ill: () => 'what the doctor really said', baby: () => 'about the baby', lost: () => 'about the baby that didn’t come', laid: (p) => 'that ' + ST.pro(p, 'he') + ' has no job to go to', debt: () => 'about the money', sorry: (p) => 'that ' + ST.pro(p, 'he') + '’s sorry', ring: () => 'about the ring',
    shop: () => 'that the shop is losing money', smoke: (p) => 'that ' + ST.pro(p, 'he') + '’s smoking again', leave: (p) => 'that ' + ST.pro(p, 'he') + ' wants to get out of this town' };
  const UNREF = { ill: 'The day at the doctor’s', baby: 'The day it was sure', lost: 'What happened', laid: 'The day it happened', debt: 'Where it started', sorry: 'The argument', ring: 'The ring', shop: 'The month there was nothing to take home', smoke: 'The day it started again', leave: 'Where it started' };
  W.unsaid = (p) => {
    const T = ST.T, L = p && p.un; if (!L || p.d || p.aw) return [];
    return L.slice().reverse().filter((u) => P(u[1]) && T.ei[u[4]]).map((u) => { const d = T.day - u[2], o = P(u[1]); return { id: o.id, ev: u[4], ref: UNREF[u[0]], k: u[0], n: u[3], t: 'Hasn’t told ' + o.fn + ' ' + W.UNTOLD[u[0]](p) + ' yet.', sub: (d < 7 ? 'It’s been a few days.' : 'It’s been ' + ST.longW(d) + '.') + (u[3] ? ' ' + (u[3] === 1 ? 'One near miss: a day they had the chance, and it didn’t get said.' : u[3] > 20 ? 'They’ve had the chance more times than anybody could count.' : 'There have been ' + lw(u[3]) + ' near misses: days they had the chance, and it didn’t get said.') : '') }; });
  };
  // On the page of the day it came out, or never did: { t, sub }.
  W.nearMiss = (e) => { if (!e || (e.k !== 'toldat' && e.k !== 'nevertold')) return null; const x = e.x, a = P(e.w[0]), o = P(e.w[1]); return { t: 'It went unsaid for ' + ST.longW(x.d) + '.', sub: (x.n ? a.fn + ' had the chance ' + (x.n === 1 ? 'once' : x.n === 2 ? 'twice' : x.n > 20 ? 'more times than anybody could count' : lw(x.n) + ' times') + (x.n > 20 ? '. ' : ' and let it go by. ') : '') + (e.k === 'nevertold' ? 'Now there won’t be another.' : x.t ? o.fn + ' trusts ' + ST.pro(a, 'him') + (x.t > 12 ? ' a good deal less for it.' : ' a little less for it.') : x.k === 'sorry' ? 'It’s better between them now.' : '') + (x.m ? ' All that time they spent money as if the pay were still coming: about ' + ST.cash(x.m, e.d) + '.' : '') }; };
  // Habits (S16-C, D7): [{ t, sub, ev }], the oldest first, with a try at quitting where there is one.
  const HABW = { smoke: ['Smokes', ''], word: ['The crossword at six', ''], walk: ['A walk at six every morning', ''], beer: ['A beer on the porch after work', ''], mom: ['Calls Mom on Sundays', ''] };
  W.habits = (p) => {
    const T = ST.T, L = p && p.hab; if (!L || p.d || p.aw) return []; const q = p.quit, out = [];
    L.forEach((x) => {
      const y = 'Since ' + ST.year(Math.min(T.day, x[3])); let t = HABW[x[0]][0], sub = y + (x[1] < 40 && x[0] !== 'smoke' ? '. Not as often as it was' : '') + '.', ev = -1;
      if (x[0] === 'mom') { const m = P(x[2]); if (m && !m.aw && here(m)) t = 'Calls ' + m.fn + ', ' + ST.pro(p, 'his') + ' mother, on Sundays'; }
      if (x[0] === 'smoke' && q) {
        ev = q[4] > 0 && T.ei[q[4]] && !(T.ei[q[4]].x && T.ei[q[4]].x.s) ? q[4] : -1; const n = T.day - q[3] + 1;
        if (q[3] > 0) { t = 'Off cigarettes: day ' + ST.num(n); sub = q[1] > 1 ? 'Try number ' + q[1] + '. Most people need a few.' : 'The first try.'; } else sub = y + '. Tried to quit ' + (q[1] === 1 ? 'once' : q[1] === 2 ? 'twice' : lw(q[1]) + ' times') + ', last in ' + ST.year(q[2]) + '.';
      }
      out.push({ k: x[0], t: t, sub: sub, ev: ev });
    });
    return out;
  };
  // The list on the fridge (S16-C, D8): what they mean to get to, the one due first at the top: [{ t, sub, ev, sec, late }].
  // An apology is known only to them (sec). The parts of the house that are broken are on it too, for the head of the house.
  const PARTW = { paint: 'Paint the house', porch: 'Fix the porch', windows: 'Replace the bad windows' };
  W.list = (p) => {
    const T = ST.T; if (!p || p.d || p.aw) return []; const out = [], h = p.hh >= 0 ? T.H[p.hh] : null, l = h && h.pl >= 0 ? T.L[h.pl] : null;
    const TW = { gutter: () => 'Clean out the gutters', cough: () => 'See the doctor about that cough', knee: () => 'See the doctor about the bad ' + (((p.inj || []).find((x) => x[3] === 1 || x[3] === 3) || ['knee'])[0]), bill: () => 'Pay the light bill', dish: (o) => 'Take ' + (o ? o.fn + '’s' : 'that') + ' dish back', sorry: (o) => 'Tell ' + (o ? o.fn : 'somebody') + ' ' + ST.pro(p, 'he') + '’s sorry',
      taxes: () => 'Mail the taxes', furnace: () => 'Have somebody look at the furnace before the cold', thanks: () => 'Write the thank-you notes for the wedding', lent: (o) => { const r = o ? ST.lentRow(T, o.id, p.id) : null; return 'Take ' + (o ? o.fn + '’s ' : 'that ') + (r ? ST.lentW(typeof r[2] === 'number' ? 'thing' : r[2], r[2]) : 'things') + ' back'; } };
    const td = (p.td || []).slice().sort((a, b) => a[3] - b[3] || a[1] - b[1]), DD = td.filter((x) => x[0] === 'dish' && x[4] >= 0 && P(x[4])).map((x) => P(x[4]).fn), names = DD.filter((x, i) => DD.indexOf(x) === i);
    td.forEach((x) => {
      if (x[0] === 'dish' && DD.length > 1 && out.some((y) => y.k === 'dish')) return; // (several dishes are one line)
      const o = x[4] >= 0 ? P(x[4]) : null, e = T.ei[x[2]], n = T.day - x[3], wk = Math.round((T.day - x[1]) / 7);
      out.push({ k: x[0], t: x[0] === 'dish' && DD.length > 1 ? 'Take the dishes back to ' + ST.list(names) : TW[x[0]](o), sub: (wk < 1 ? 'New this week' : wk === 1 ? 'On the list a week' : wk < 9 ? 'On the list ' + lw(wk) + ' weeks' : 'On the list since ' + ST.MONTHS[ST.ymd(x[1]).m] + (ST.year(x[1]) !== ST.year(T.day) ? ' ' + ST.year(x[1]) : '')) + (n > 6 ? '. It should have been done by now.' : '.'), ev: e && !(e.x && e.x.s) && x[0] !== 'gutter' ? e.i : -1, sec: x[0] === 'sorry', late: n > 0 });
    });
    if (l && l.br && h.own && ST.adults(h)[0] === p) l.br.forEach((b) => out.push({ k: 'part', t: PARTW[ST.D.PARTS[b[0]][0]] || 'Get the ' + ST.D.PARTS[b[0]][0] + ' fixed', sub: (PARTW[ST.D.PARTS[b[0]][0]] ? 'It has needed it since ' : 'Broken since ') + ST.MONTHS[ST.ymd(b[1]).m] + (ST.year(b[1]) !== ST.year(T.day) ? ' ' + ST.year(b[1]) : '') + '.', ev: T.ei[b[2]] && !(T.ei[b[2]].x && T.ei[b[2]].x.s) ? b[2] : -1, sec: false, late: T.day - b[1] > 30 }));
    return out;
  };
  // How they are about a list, in a line.
  W.listLine = (p) => { const s = ST.steady(p); return s > 62 ? 'Gets things done the week they come up.' : s < 34 ? 'Puts things off.' : ''; };
  // The lights are off (S16-C): a line for the house and the people in it, or ''.
  W.lightsOut = (h) => { const T = ST.T; return ST.lightsOut && ST.lightsOut(h, T.day) ? 'The lights are off. The bill wasn’t paid.' : ''; };
  // Where a wrong story about somebody's health began: what was seen, and what it really was (S16-C, D10).
  W.sawWrong = (e) => {
    if (!e || e.k !== 'noticed2' || e.x.w !== 'talk') return ''; const T = ST.T, a = P(e.w[0]), b = P(e.w[1]), c = e.c ? T.ei[e.c[0]] : null; if (!a || !b) return '';
    const he = ST.pro(b, 'he'), CW = { sober: 'was off the drink', laidoff: 'was out of work', unemployed: 'was out of work', death: 'was grieving', funeral: 'was grieving', baby: 'had a new baby in the house', birth: 'had a new baby in the house', divorce: 'was going through a divorce', separated: 'was going through a separation' }, sec = c && c.x && c.x.s;
    return 'Started when ' + a.fn + ' noticed ' + (e.x.k === 'cough' ? ST.pro(b, 'his') + ' cough' : he + '’d lost weight') + '.' + (e.x.k !== 'thin' ? '' : c && !sec && CW[c.k] ? ' Only you know: ' + he + ' ' + CW[c.k] + '.' : ' Only you know: ' + he + ' isn’t sick.');
  };
  // What is going around now, for Today: { t, e } or null.
  const GOW = { flu: 'Flu is going around', pox: 'Chickenpox is going around', measles: 'Measles is going around' };
  W.goingAround = (now) => { const T = ST.T, L = (T.cgs || []).filter((s) => GOW[s.k]); for (let i = 0; i < L.length; i++) { const sick = T.live.map(P).filter((p) => p.cg && p.cg[0] === L[i].k && p.cg[3] === 1), out = ST.schoolOff(now.day) ? 0 : sick.filter((p) => p.st === 'student' && ST.abed(p, now.day)).length; if (sick.length >= 3) return { e: L[i].ev, n: sick.length, t: GOW[L[i].k] + ': ' + (out >= 2 ? out + ' out of school' : sick.length + ' people are down with it') }; } return null; };
  // Something that went wrong while they were short of sleep (x.tired): one line for its page.
  W.tiredNote = (e) => {
    if (!e || !e.x || !e.x.tired) return ''; const p = P(e.w[0]); if (!p) return '';
    const w = { baby: ', with a baby in the house', night: ', on nights at the mill', grief: ', grieving', strain: ', with too much on ' + ST.pro(p, 'his') + ' mind', worry: ', lying awake with worry', pain: ', with the pain' }[e.x.tw] || '';
    return p.fn + ' hadn’t had a full night’s sleep in weeks' + w + '.';
  };

  // Someone who left: what happened out there and the letters home, in order.
  const AWAYK = { awaywed: 1, awaybaby: 1, awaydiv: 1, awayjob: 1, awayill: 1, awaywid: 1, letter: 1 };
  W.awayLife = (p) => {
    const T = ST.T, evs = T.E.filter((e) => AWAYK[e.k] && (e.w[0] === p.id || (p.off && e.w[1] === p.id && e.k !== 'letter')) && e.d >= (p.aw || 0));
    const plain = p.d || p.off || p.jail || p.awWhy === 'college' || p.awWhy === 'enlisted';
    return { evs: evs, line: evs.length && !plain ? 'The last anyone here heard, ' + ST.pro(p, 'he') + ' was in ' + ST.awayTown(p) + '.' : '' };
  };
  // The census (S1.2-A, Y2): every count the town has made, in plain words, keyed by year. Display only, from T.cen,
  // kept in W.cache for the town day (never on T). Each: { row, prev (the town's previous count with the same numbers),
  // title, head (the year's count), sub ("When the story starts" on the founding count), alone (one home in four is someone
  // living alone ...), work (the biggest kind of work), note (on a rebuilt count) }.
  const CWORK = { mill: 'at the mill', shops: 'in the shops on Main', farm: 'on the farms', town: 'for the school and the town', commute: 'out of town' };
  const oneIn = (part, all) => { if (!part) return 'no home'; const k = Math.max(1, Math.round(all / part)); return k === 1 ? 'nearly every home' : 'one home in ' + wordsN(k).toLowerCase(); };
  W.censusRows = () => W.cache('census', () => {
    const T = ST.T, rows = T.cen || [], out = {};
    let prev = null;
    rows.forEach((r) => {
      const c = { row: r, prev: prev, y: r.y };
      // The year leads, so the counts tell apart even on a small phone; the founding count says so beside it.
      c.head = 'The ' + r.y + ' count'; c.sub = r.f ? 'When the story starts' : '';
      if (r.none) c.title = 'No count was kept that year';
      else c.title = ST.num(r.n) + ' people' + (r.hh != null ? ' in ' + ST.num(r.hh) + ' homes' : '');
      if (r.kinds && r.hh) {
        const a = oneIn(r.kinds.alone, r.hh);
        c.alone = a.charAt(0).toUpperCase() + a.slice(1) + (r.kinds.alone ? ' is someone living alone.' : ' has someone living alone.');
        if (prev && prev.kinds && prev.hh) { const b = oneIn(prev.kinds.alone, prev.hh); c.alone = b === a ? c.alone.slice(0, -1) + ', the same as in ' + prev.y + '.' : c.alone + ' In ' + prev.y + ' it was ' + b + '.'; }
      }
      if (r.work) { let k = null; Object.keys(CWORK).forEach((x) => { if (r.work[x] > 0 && (!k || r.work[x] > r.work[k])) k = x; }); if (k) c.work = 'More work ' + CWORK[k] + ' than anywhere else (' + ST.num(r.work[k]) + ').'; }
      if (r.part) c.note = 'Only people and their ages are known for this count.';
      out[r.y] = c;
      if (r.kinds) prev = r;
    });
    return out;
  });
  W.census = (y) => W.censusRows()[y] || null;

  // ---------- Towns like ours (S11-D, Y16) ----------
  // A count of the town held up to real small towns of the same years (ST.D.REAL, yard.js). Display only: from T.cen,
  // T.stats, the days on record and public events; no dice, nothing on T, never a sealed thing. A difference counts only
  // when it is bigger than chance (p under 0.01, tests/life.js's rule for one town), and is only ever named when the real
  // figure was checked against its source (chk: 1); the others show in the list with a "rough" tag.
  const LG = [0, 0], lfact = (n) => { for (let i = LG.length; i <= n; i++) LG.push(LG[i - 1] + Math.log(i)); return LG[n]; };
  const sumTo = (k, f) => { let s = 0; for (let i = 0; i <= k; i++) s += Math.exp(f(i)); return Math.min(1, s); };
  const poisAt = (lam) => (i) => i * Math.log(lam) - lam - lfact(i), binAt = (n, p) => (i) => lfact(n) - lfact(i) - lfact(n - i) + i * Math.log(p) + (n - i) * Math.log(1 - p);
  const tail = (k, f, low) => (low ? sumTo(k, f) : k <= 0 ? 1 : 1 - sumTo(k - 1, f));
  const ztail = (z) => 0.5 * Math.exp(-0.717 * z - 0.416 * z * z);
  // Each measure: how it is counted, its name in the list, its noun in "More ... than most small towns", and (how the
  // number is written) f.
  const pct = (v) => Math.round(v * 100) + '%', d1 = (v) => (v >= 20 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
  const LIKE = W.LIKE = {
    pph: { how: 'ratio', name: 'People to a home', noun: 'people to a home', f: d1 },
    alone: { how: 'share', name: 'Homes with one person', noun: 'homes with just one person', f: pct },
    single: { how: 'share', name: 'One parent with children', noun: 'homes with one parent and children', f: pct },
    three: { how: 'share', name: 'Three generations in one home', noun: 'homes with three generations', f: pct },
    'ms-married': { how: 'share', name: 'Grown-ups who are married', noun: 'married people', f: pct },
    'ms-widowed': { how: 'share', name: 'Grown-ups who are widowed', noun: 'widows and widowers', f: pct },
    'ms-divorced': { how: 'share', name: 'Grown-ups who are divorced', noun: 'divorced people', f: pct },
    'ms-never': { how: 'share', name: 'Grown-ups who never married', noun: 'people who never married', f: pct },
    young: { how: 'share', name: 'Children under 18', noun: 'children', f: pct },
    old: { how: 'share', name: 'People 65 and over', noun: 'people 65 and over', f: pct },
    native: { how: 'share', name: 'People born here', noun: 'people born here', f: pct },
    church: { how: 'share', name: 'Grown-ups in church on Sundays', noun: 'people in church on Sundays', f: pct },
    birth: { how: 'rate', name: 'Births', noun: 'births', f: d1 },
    death: { how: 'rate', name: 'Deaths', noun: 'deaths', f: d1 },
    wed: { how: 'rate', name: 'Weddings', noun: 'weddings', f: d1 },
    div: { how: 'rate', name: 'Divorces', noun: 'divorces', f: d1 },
    in: { how: 'rate', name: 'People moving in', noun: 'people moving in', f: d1 },
    out: { how: 'rate', name: 'People moving away', noun: 'people moving away', f: d1 },
    // The young who left: town and band are turned round (a share gone), so "more" means more of them left.
    'cohort-20-24': { how: 'net', name: 'The young who left by their early twenties', noun: 'young people leaving', f: pct }
  };
  // What pushes a measure up ('+') or down ('-'): the kinds of event that could, each with a test when only some of the
  // kind count. An event is shown as a cause only when it is really there in those ten years.
  const rsOf = (e) => (e.x && e.x.rs) || '', ageAt = (e) => { const p = P(e.w[0]); return p ? (e.d - p.b) / 365.25 : 0; };
  const forWork = (e) => rsOf(e) === 'wk', youngGo = (e) => (rsOf(e) === 'wk' || rsOf(e) === 'sc') && ageAt(e) >= 17 && ageAt(e) < 26, familyGo = (e) => ((e.x && e.x.n) || 1) >= 3;
  const leftOne = (e) => { const p = P(e.w[0]); return !!p && p.wid0 != null && p.wid0 >= 0; };
  // Hard times only count when they were big, and when there was at least a year of the ten left for them to matter in.
  const early = (e, to) => e.d < to - 365, HARD = { millclosed: early, layoffs: (e, to) => e.x && e.x.n >= 8 && early(e, to), recession: early };
  const LIKEWHY = W.LIKEWHY = {
    'birth+': { expand: 1, fullweeks: 1, newstreet: 1, titlebabies: 1, arrived: (e) => forWork(e) && familyGo(e) }, 'birth-': Object.assign({ lockdown: early }, HARD), 'young+': { expand: 1, newstreet: 1, titlebabies: 1, arrived: (e) => forWork(e) && familyGo(e) }, 'young-': Object.assign({ left: familyGo }, HARD),
    'pph+': { arrived: familyGo, movedin: 1 }, 'pph-': { left: youngGo, divorce: 1 }, 'alone+': { death: leftOne, divorce: 1 }, 'three+': { movedin: 1 }, 'single+': { divorce: 1 }, 'ms-widowed+': { death: leftOne }, 'ms-divorced+': { divorce: 1 }, 'ms-married-': { divorce: 1 },
    'old+': { left: youngGo, arrived: (e) => rsOf(e) === 'ol' }, 'div+': { divorce: 1 }, 'wed-': Object.assign({ left: youngGo, lockdown: early }, HARD), 'death+': 'cited',
    'in+': { expand: 1, newstreet: 1, fullweeks: 1 }, 'in-': HARD, 'out+': Object.assign({ boughtout: 1, serviceloss: 1, bigbox: 1, left: 1 }, HARD), 'cohort-20-24+': Object.assign({ left: youngGo }, HARD)
  };
  // The first story in T.E on or after a day (T.E is in order of days).
  const firstOn = (E, day) => { let a = 0, b = E.length; while (a < b) { const m = (a + b) >> 1; if (E[m].d < day) a = m + 1; else b = m; } return a; };
  const likeWhy = (T, m, side, from, to) => {
    const K = LIKEWHY[m + (side > 0 ? '+' : '-')], out = []; if (!K) return out;
    const E = T.E, a = firstOn(E, from), cite = {};
    // Deaths: only something two or more of them were laid to.
    if (K === 'cited') { for (let i = a; i < E.length && E[i].d < to; i++) if (E[i].k === 'death') (E[i].c || []).forEach((c) => { cite[c] = (cite[c] || 0) + 1; }); }
    for (let i = a; i < E.length && E[i].d < to; i++) {
      const e = E[i], ok = K === 'cited' ? cite[e.i] >= 2 && !e.w.length : K[e.k];
      if (!ok || (typeof ok === 'function' && !ok(e, to)) || (e.m < 2 && !e.keep) || W.hushed(e) || ST.dupe(e) || (ST.teenPreg && ST.teenPreg(e))) continue;
      out.push(e);
    }
    return out.sort((x, y) => y.m - x.m || ((y.x && y.x.n) || y.w.length) - ((x.x && x.x.n) || x.w.length) || x.d - y.d || x.i - y.i).slice(0, 2);
  };
  // The reason in a few words: a town-wide story by its year, or the year most people came for work or the young left.
  const WHYW = { expand: 'the mill was hiring', fullweeks: 'the mill was back to full weeks', newstreet: 'a new street went up', titlebabies: 'the title brought a few babies', layoffs: 'the mill let people go', millclosed: 'the mill closed', recession: 'hard times came', lockdown: 'the town shut down', boughtout: 'the town bought the houses by the creek', serviceloss: 'the county took a service away', bigbox: 'the supercenter opened', flood: 'the creek flooded', millaccident: 'there was an accident at the mill' };
  const likeBecause = (r) => {
    if (!r.why.length) return '';
    const T = ST.T, e = T.ei[r.why[0]], y0 = r.y - 10, peak = (f, ks) => { let b = null; T.stats.forEach((s) => { if (s.y < y0 || s.y >= r.y || s.y <= T.founded || !s[f] || s.part) return; let n = 0; ks.forEach((k) => { n += s[f][k] || 0; }); if (n >= 3 && (!b || n > b[0])) b = [n, s.y]; }); return b; };
    if (!e) return '';
    if (WHYW[e.k]) return WHYW[e.k] + ' in ' + ST.year(e.d);
    if (e.k === 'arrived' && forWork(e)) { const b = peak('mi', ['wk']); if (b) return ST.num(b[0]) + ' came for work in ' + b[1]; }
    if (e.k === 'left' && youngGo(e)) { const b = peak('mo', ['wk', 'sc']); if (b) return ST.num(b[0]) + ' left for work or school in ' + b[1]; }
    if (e.k === 'divorce' && r.m !== 'div') { let n = 0; T.stats.forEach((s) => { if (s.y >= y0 && s.y < r.y) n += s.div || 0; }); if (n > 1) return ST.num(n) + ' couples divorced in those ten years'; }
    return '';
  };
  // One measure judged: k of n (a share), k in py people-years (a rate), n over homes (a ratio), or z (a net share).
  const likeOne = (m, y, real, o) => {
    const dec = Math.max(1960, Math.min(2020, Math.floor((o.of || y) / 10) * 10)), b = real.find((r) => r.m === m && r.dec === dec), L = LIKE[m]; if (!b || !(o.n > 0)) return null;
    let lo = b.lo, hi = b.hi; if (L.how === 'net') { lo = -b.hi; hi = -b.lo; }
    const v = L.how === 'rate' ? o.k / o.n * 1000 : o.k / o.n, side = v < lo ? -1 : v > hi ? 1 : 0, edge = side < 0 ? lo : hi;
    let p = 1;
    if (side) p = L.how === 'rate' ? tail(o.k, poisAt(Math.max(1e-9, edge * o.n / 1000)), side < 0) : L.how === 'share' ? (edge <= 0 || edge >= 1 ? 1 : tail(o.k, binAt(o.n, edge), side < 0)) : ztail(Math.abs(v - edge) * Math.sqrt(o.n) / (L.how === 'ratio' ? 0.55 * edge : 0.7));
    return { m: m, y: y, town: v, k: o.k, n: o.n, lo: lo, hi: hi, side: side, sig: !!side && p < 0.01, chk: b.chk ? 1 : 0, far: side ? Math.abs(v - edge) / Math.max(1e-9, hi - lo) : 0, since: o.since || 0, why: [] };
  };
  // Every measure of one count, biggest difference first. Pure: the town, the count's row and the yardstick go in.
  W.likeRows = (T, r, real) => {
    const out = [], add = (m, o) => { const x = likeOne(m, r.y, real, o); if (x) out.push(x); };
    if (!r || r.none || !real) return out;
    const at = (j) => (r.age[j] || 0) + (r.age[18 + j] || 0), sum = (a, b) => { let n = 0; for (let j = a; j <= b; j++) n += at(j); return n; };
    if (r.age) {
      // A rebuilt count keeps only five-year ages: three fifths of the 15 to 19s stand for the 15 to 17s.
      const adults = r.ms ? r.ms.married + r.ms.widowed + r.ms.divorced + r.ms.never : 0;
      add('young', { k: r.ms ? r.n - adults : sum(0, 2) + Math.round(at(3) * 0.6), n: r.n }); add('old', { k: sum(13, 17), n: r.n });
    }
    if (r.part) return out.sort((a, b) => b.far - a.far);
    if (r.kinds && r.hh) { add('pph', { k: r.n, n: r.hh }); ['alone', 'single', 'three'].forEach((m) => add(m, { k: r.kinds[m], n: r.hh })); }
    if (r.ms) { const g = r.ms.married + r.ms.widowed + r.ms.divorced + r.ms.never; ['married', 'widowed', 'divorced', 'never'].forEach((x) => add('ms-' + x, { k: r.ms[x], n: g })); if (r.church != null) add('church', { k: r.church, n: g }); }
    if (r.born != null && !r.f) add('native', { k: r.born, n: r.n });
    // The ten years before the count, when the town has them all (the founding year is a few days long).
    const y0 = r.y - 10, st = (T.stats || []).filter((s) => s.y >= y0 && s.y < r.y && s.y > T.founded), mv = st.filter((s) => s.mi && !s.part);
    if (!r.f && st.length >= 3) {
      const tot = (L, f) => L.reduce((a, s) => a + (f(s) || 0), 0), py = tot(st, (s) => s.pop);
      add('birth', { k: tot(st, (s) => s.b), n: py, of: y0 }); add('death', { k: tot(st, (s) => s.d), n: py, of: y0 }); add('wed', { k: tot(st, (s) => s.mar), n: py, of: y0 }); add('div', { k: tot(st, (s) => s.div), n: py, of: y0 });
      if (mv.length >= 3) { const pm = tot(mv, (s) => s.pop), since = mv.length < st.length ? mv[0].y : 0; add('in', { k: tot(mv, (s) => sumO(s.mi)), n: pm, of: y0, since: since }); add('out', { k: tot(mv, (s) => sumO(s.mo)), n: pm, of: y0, since: since }); }
    }
    // The young: the 10 to 14s of the count ten years before, less those who died here, against the 20 to 24s now.
    const pr = !r.f && r.age && (T.cen || []).find((x) => x.y === y0 && !x.f && !x.part && !x.none && x.age);
    if (pr) {
      const d0 = ST.dnum(y0, 3, 1), dn = ST.dnum(r.y, 3, 1); let dead = 0;
      for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; if (p.d && !p.off && !p.aw && p.d >= d0 && p.d < dn && Math.floor((dn - p.b) / 365.25 / 5) === 4) dead++; }
      const n0 = pr.age[2] + pr.age[20] - dead; if (n0 >= 8) add('cohort-20-24', { k: n0 - at(4), n: n0, of: y0 });
    }
    const from = ST.dnum(y0, 3, 1), to = ST.dnum(r.y, 3, 1);
    out.forEach((x) => { if (x.sig) x.why = likeWhy(T, x.m, x.side, from, to).map((e) => e.i); });
    return out.sort((a, b) => b.far - a.far);
  };
  W.likeUs = (y) => W.cache('like:' + y, () => { const T = ST.T, rows = W.likeRows(T, (T.cen || []).find((x) => x.y === y), ST.D.REAL); rows.forEach((x) => { x.words = W.likeLine(x); }); return rows; });
  // The differences that may be named: bigger than chance and held up to a checked figure. At most three.
  W.likeNamed = (y) => W.likeUs(y).filter((x) => x.sig && x.chk).slice(0, 3);
  const likeHead = (x, end) => (x.side > 0 ? 'More ' : 'Fewer ') + LIKE[x.m].noun + ' than ' + end;
  // "More births than most small towns (12 came for work in 1977)."
  W.likeLine = (x) => {
    if (x.sig) { const b = likeBecause(x); return likeHead(x, 'most small towns') + (b ? ' (' + b + ')' : '') + '.'; }
    if (x.m === 'alone' && x.k) return 'Like other towns, ' + oneIn(x.k, x.n) + ' is someone living alone.';
    return LIKE[x.m].name + ': about the same as other small towns.';
  };
  // The sentence on the census card: the biggest named difference, or much like the rest.
  W.likeCard = (y) => {
    const r = (W.census(y) || {}).row; if (!r || r.none) return ''; if (r.part) return '';
    const n = W.likeNamed(y); if (n.length) return n[0].words;
    const g = W.likeUs(y).find((x) => x.sig); // (the outside figure is somebody's best guess, so only "probably")
    return g ? 'Probably ' + g.words.replace(/^./, (c) => c.toLowerCase()) : 'Much like other small towns then.';
  };
  // Roger's one line. Only from the counts and public stories; a hard subject gets no joke.
  W.likeSay = (y) => {
    const r = (W.census(y) || {}).row, n = W.likeNamed(y)[0], v = (id, vs, fill) => W.vary('like-' + id, vs, y + '|' + (fill || ''));
    if (!r || r.none) return { text: 'Nobody wrote the numbers down that year.', pose: 'idle' };
    if (r.part) return { text: 'All I have from ' + y + ' is how old everybody was.', pose: 'idle' };
    if (!n && W.likeUs(y).some((x) => x.sig)) return { text: v('rough', ['Nothing I’d swear to in ' + y + '. Somebody guessed at the other towns.', 'I have a hunch about ' + y + '. A hunch isn’t a count.', 'A few things look odd in ' + y + '. I’m only a frog with a pencil.']), pose: 'talk' };
    if (!n) return { text: v('same', ['Much like anywhere else in ' + y + '. That’s no bad thing to be.', 'I looked for something odd about ' + y + '. Nothing stands out for sure.', 'About the same as other small towns in ' + y + '.']), pose: 'talk' };
    const b = likeBecause(n), mid = (n.lo + n.hi) / 2, twice = n.side > 0 && n.town >= mid * 1.8 && n.town < mid * 2.6, L = twice ? 'About twice as many ' + LIKE[n.m].noun + ' here as in most small towns in ' + y : likeHead(n, 'most small towns had in ' + y), t = L + '.' + (b ? ' ' + Cap(b) + '.' : '');
    if (n.m === 'death' || n.m === 'ms-widowed') return { text: t, pose: 'sad' };
    return { text: v('diff', ['{0}', 'I counted twice. {0}', '{0} It’s right there in the count.'], n.m).replace('{0}', t), pose: 'squint' };
  };

  // ======== Stage 3C: town lists (secrets grouped and sealed, bad blood, the town at a glance) ========
  // A number from a key like 'r12' or 'c3', for ST.hash (which wants numbers).
  W.keyNum = (k) => { let h = 7; String(k).split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) % 100003; }); return h; };

  // E21: the secrets in chips. Your people first, then the biggest kinds: affairs, wrong convictions, other crimes, money,
  // health, family. The favourite children (most of the list) fold into one row of their own ('favs').
  W.SECRETCATS = [['all', 'All'], ['affair', 'Affairs'], ['money', 'Money'], ['health', 'Health'], ['crime', 'Crimes'], ['home', 'Behind closed doors'], ['blood', 'Whose child'], ['family', 'Family'], ['wrong', 'Wrong stories']];
  W.SECRETWORD = { wrong: 'A wrong story', affair: 'An affair', money: 'A money secret', health: 'A health secret', crime: 'A crime', blood: 'A family secret', family: 'A family secret', home: 'Behind closed doors' };
  // Who the other person on an opened secret is to it, in a word or two.
  // (The key is letters and a number: the letters are the kind of secret. S9 review: 'lo', a baby lost, once read as a loan.)
  W.secretKind = (s) => (/^[a-z]+/.exec(s.key) || [''])[0];
  const mateW = (s, el) => { const p = P(s.id), o = P(s.other); return p && o && (p.sp === o.id || (o.ex || []).indexOf(p.id) >= 0 || (p.ex || []).indexOf(o.id) >= 0) ? ST.pro(p, 'His') + (o.sex === 'm' ? ' husband' : ' wife') : el; };
  const SECOTHER = { hh: (s) => mateW(s, 'The one who gets hurt'), lo: (s) => mateW(s, 'The father'), tr: (s) => mateW(s, 'Hoping too'), b: (s) => mateW(s, 'The father'), aa: () => 'The sponsor', l: () => 'Lent the money', w: () => 'Gets most of it', f: () => 'The favorite', c: () => 'Convicted instead' };
  W.secretOther = (s) => { const k = W.secretKind(s); return SECOTHER[k] ? SECOTHER[k](s) : s.cat === 'affair' ? 'The other one' : s.cat === 'blood' ? 'The father' : s.cat === 'wrong' ? 'Named in it too' : 'Also in it'; };
  const secRank = (s) => (s.cat === 'affair' ? 0 : W.secretKind(s) === 'c' && s.other >= 0 ? 1 : s.cat === 'home' || s.cat === 'crime' ? 2 : s.cat === 'money' ? 3 : s.cat === 'health' ? 4 : W.secretKind(s) === 'f' ? 6 : 5);
  W.secretGroups = (now) => W.cache('sgroups:' + now.hour, () => {
    const fol = ST.T.follow || [], yours = (s) => (fol.indexOf(s.id) >= 0 || (s.other >= 0 && fol.indexOf(s.other) >= 0) ? 1 : 0);
    const items = W.secretList(now).map((s) => Object.assign({ yours: yours(s), rank: secRank(s) }, s))
      .sort((a, b) => b.yours - a.yours || a.rank - b.rank || b.w - a.w || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const counts = { all: items.length, favs: 0 };
    W.SECRETCATS.forEach((c) => { if (c[0] !== 'all') counts[c[0]] = 0; });
    items.forEach((s) => { counts[s.cat]++; if (W.secretKind(s) === 'f') counts.favs++; });
    // Your people's favourite child stays a card of its own; everyone else's folds.
    const folded = items.filter((s) => W.secretKind(s) === 'f' && !s.yours);
    return { items: items, counts: counts, folded: folded };
  });
  // The cards a chip shows. 'favs' is the folded row opened up.
  W.secretShown = (now, chip) => {
    const g = W.secretGroups(now);
    if (chip === 'favs') return { items: g.folded, fold: 0 };
    const fold = !chip || chip === 'all' || chip === 'family';
    const items = g.items.filter((s) => (!chip || chip === 'all' || s.cat === chip) && !(fold && g.folded.indexOf(s) >= 0));
    return { items: items, fold: fold ? g.folded.length : 0 };
  };
  W.favLine = (n) => (n === 1 ? 'One parent has a favorite child' : Cap(lw(n)) + ' parents have a favorite child');

  // E29: every live grudge, grouped by what caused it and who it is against (five people and one mill accident make one
  // story), and every feud between two people still in town. Your people first, then the most people, then the newest.
  // [{ key, ev, year, holders, target (-1 for a feud), ids (faces), text (marked), plain, why (marked), sec, yours }]
  const MARKF = { p: (id, label) => mk(id, label || (P(id) ? ST.full(P(id)) : 'someone')), f: (id) => mk(id, P(id) ? P(id).fn : 'someone') };
  // "It started when Wendy found out about Sharon and her husband."
  const startWhen = (e) => { const t = (sentences(ST.text(e, MARKF))[0] || '').trim(); return t ? 'It started when ' + lc(t) : ''; };
  W.feuds = (now) => W.cache('feuds', () => {
    const T = ST.T, fol = T.follow || [], by = {}, list = [];
    const grp = (key, ev) => { if (!by[key]) { by[key] = { key: key, ev: ev, holders: [], lines: [], target: -1, feud: false }; list.push(by[key]); } return by[key]; };
    T.live.forEach((id) => {
      const p = P(id); if (!here(p)) return;
      W.grudges(p).forEach((g) => { if (!here(P(g.id))) return; const G = grp('g' + g.ev + ':' + g.id, g.ev); G.target = g.id; G.holders.push(p.id); G.lines.push(g); });
    });
    // Two who each hold the same thing against the other share one card.
    list.slice().forEach((G) => {
      if (G.gone || G.holders.length !== 1) return;
      const M = by['g' + G.ev + ':' + G.holders[0]];
      if (!M || M === G || M.gone || M.holders.length !== 1 || M.holders[0] !== G.target) return;
      G.both = true; G.feud = true; M.gone = true;
    });
    // Two who each hold something different against the other also share one card, told from the older grudge.
    { const one = {};
      list.forEach((G) => {
        if (G.gone || G.both || G.holders.length !== 1 || G.target < 0) return;
        const h = G.holders[0], pk = Math.min(h, G.target) + ':' + Math.max(h, G.target), M = one[pk];
        if (!M) { one[pk] = G; return; }
        if (M.holders[0] !== G.target) return;
        const keep = (T.ei[M.ev] ? T.ei[M.ev].d : 0) <= (T.ei[G.ev] ? T.ei[G.ev].d : 0) ? M : G;
        keep.both = true; keep.feud = true; (keep === M ? G : M).gone = true;
      }); }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) list.splice(i, 1);
    const pairs = {}, held = {};
    // Any grudge card already about the same two people tells their story, whatever event it hangs on.
    list.forEach((G) => { if (G.target < 0) return; G.holders.forEach((h) => { const pk = Math.min(h, G.target) + ':' + Math.max(h, G.target); if (!held[pk] || G.ev === held[pk].ev) held[pk] = G; }); });
    T.live.forEach((id) => {
      const p = P(id); if (!here(p)) return;
      Object.keys(p.r).forEach((k) => {
        const o = P(+k), f = p.r[k][4]; if (!o || !here(o) || !f || !T.ei[f]) return;
        const pk = Math.min(p.id, o.id) + ':' + Math.max(p.id, o.id); if (pairs[pk]) return; pairs[pk] = 1;
        // A grudge between the same two already tells it.
        if (held[pk]) { held[pk].feud = true; return; }
        const G = grp('f' + pk, f); G.holders = [p.id, o.id]; G.feud = true;
      });
    });
    const out = list.map((G) => {
      const e = T.ei[G.ev], n = G.holders.length, q = G.target >= 0 ? P(G.target) : null;
      let text, why = '';
      if (q && G.both) {
        const a = P(G.holders[0]), lab = ST.relLabel(a, q), rel = FAMREL.test(lab) && !/^(Boss|Coworker)$/.test(lab) ? her(a) + ' ' + lab.toLowerCase().replace(/, separated$/, '') + ' ' : '';
        text = mk(a.id, ST.full(a)) + ' and ' + rel + mk(q.id, ST.full(q)) + ' haven’t forgiven each other since ' + yearOf(e) + '.';
        why = startWhen(e);
      } else if (!q) {
        const a = P(G.holders[0]), b = P(G.holders[1]); text = mk(a.id, ST.full(a)) + ' and ' + mk(b.id, ST.full(b)) + ' have been feuding since ' + yearOf(e) + '.';
        // What started it, when the record knows (the feud itself only says they stopped speaking).
        const c = e.k === 'feud' ? ST.causes(e).filter((x) => !ST.dupe(x) && x.k !== 'founded' && (!W.hushed(x) || W.hushed(e)))[0] : e;
        why = c ? startWhen(c) : '';
      }
      else if (n === 1) { const g = G.lines[0]; text = g.named + (g.sober ? ' ' + g.sober : ''); }
      else {
        const hs = G.holders.map(P).sort((a, b) => (fol.indexOf(b.id) >= 0) - (fol.indexOf(a.id) >= 0) || a.b - b.b);
        const names = hs.slice(0, n > 3 ? 2 : 3).map((o) => mk(o.id, ST.full(o)));
        text = Cap(lw(n)) + ' people haven’t forgiven ' + mk(q.id, ST.full(q)) + ' since ' + yearOf(e) + ': ' + listAnd(names.concat(n > 3 ? [lw(n - 2) + ' more'] : [])) + '.';
        // What started it, for all of them at once (one holder's own reason would leave the others out).
        const g = G.lines.find((x) => x.sober); why = startWhen(e) + (g ? ' ' + g.sober : '');
        G.holders = hs.map((o) => o.id);
      }
      const ids = G.holders.concat(q ? [q.id] : []);
      return { key: G.key, ev: G.ev, year: yearOf(e), holders: G.holders, target: q ? q.id : -1, feud: G.feud, both: !!G.both, ids: ids, text: text, plain: W.plainNames(text), why: why,
        sec: W.hushed(e) || G.lines.some((g) => g.sec), yours: ids.some((id) => fol.indexOf(id) >= 0) ? 1 : 0, d: e.d };
    });
    return out.sort((a, b) => b.yours - a.yours || b.holders.length - a.holders.length || b.d - a.d || (a.key < b.key ? -1 : 1));
  });

  // Family feuds handed down (S7-C, R35): T.ff, hottest first. Each { a, b, title ("The Weemses and the Pikes"), sub
  // (since when, and how hot), why (how it began), shop (a shop they won't go into), ev, ids (the eldest of each name) }.
  W.funeralOf = (p) => { const T = ST.T, d = p && p.d; if (!d) return null; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= d; i--) { const e = T.E[i]; if (e.k === 'funeral' && e.w[0] === p.id) return e; } return null; };
  // Why somebody feels as they do (S17-A, D19): the top reason in a line, for a card: { t, ev, sec }, or null.
  W.whyLine = (a, b) => { const L = ST.Z && ST.Z.reasons ? ST.Z.reasons(ST.T, a, b) : [], r = L[0]; return r && (ST.aff(a, b) < 0) === !!r.bad ? { t: r.t + (r.d > 0 ? ' (' + ST.year(r.d) + ', ' + r.fw + ')' : ''), ev: r.ev, sec: r.sec } : null; };
  // Not speaking (S17-A, D29): { id, ev, t: 'Not speaking to Tom since Saturday' }, or null.
  W.notSpeaking = (p, day) => {
    const T = ST.T, n = p && !p.d && !p.aw ? p.ns : null, q = n ? P(n[0]) : null; if (!q || q.d || !T.ei[n[3]]) return null; const ago = day - n[1];
    return { id: q.id, ev: n[3], t: 'Not speaking to ' + q.fn + ' since ' + (ago < 1 ? 'today' : ago < 2 ? 'yesterday' : ago < 7 ? DAYW[ST.ymd(n[1]).dow] : ST.dateStr(n[1]).replace(/^\w+, /, '')) };
  };
  const DAYW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // How people tell it (S17-B, D20): { vs: [{ t, n how many hold it, ids: four of them }], the most held first, truth, off: 0, 1 or 2 }, or null for something with one version.
  W.versions = (e) => (!ST.vers || !ST.vers(e) || ST.hushed(e) ? null : W.cache('ver:' + e.i, () => {
    const T = ST.T, by = {}, L = []; let all = 0;
    T.live.forEach((i) => { const p = P(i); if (p.aw || T.day - p.b < 5113) return; const o = ST.versionOf(p, e); if (!o) return; const t = ST.verText(e, o.b, o.s); all++; if (!by[t]) L.push(by[t] = { t: t, n: 0, ids: [], b: o.b }); by[t].n++; if (e.w.indexOf(i) >= 0) by[t].ids.unshift(i); else if (by[t].ids.length < 4) by[t].ids.push(i); });
    if (!L.length) return null; L.sort((a, b) => b.n - a.n || (a.t < b.t ? -1 : 1)); L.forEach((x) => { x.ids = x.ids.slice(0, 4); });
    // off: 0 most of the town has whose fault it was right, 1 most has it wrong, 2 people don't agree (the first card may be the true one).
    const tb = e.x.v[e.x.tv][0], right = L.reduce((n, x) => n + (x.b === tb ? x.n : 0), 0); return { vs: L, n: all, truth: ST.verTruth(e), off: right * 2 > all ? 0 : L[0].b === tb || right * 2 === all ? 2 : 1 };
  }));
  // The town's sayings (S17-A, D40), the ones still said first: [{ ph, id, ev, t what it means, from, now }].
  W.sayings = () => W.cache('sayings', () => {
    const T = ST.T, A = T.live.filter((i) => ST.age(P(i), T.day) >= 14).length;
    return (T.say || []).filter((s) => P(s[2]) && T.ei[s[1]]).map((s) => {
      const p = P(s[2]), n = s[4], late = p.d ? cap(ST.pro(p, 'he')) + ' died in ' + ST.year(p.d) + (s[5] ? '.' : '. People still say it.') : p.aw ? cap(ST.pro(p, 'he')) + ' moved away.' : '';
      return { ph: cap(ST.phrase(T, p.id)), id: p.id, ev: s[1], over: s[5] ? 1 : 0, d: s[3], t: 'It means ' + ST.D.SLIPW[s[0]][1] + '.', late: late, now: s[5] ? 'Since ' + ST.year(s[3]) + '. Nobody has said it since about ' + ST.year(s[5]) + '.' : 'Since ' + ST.year(s[3]) + '. ' + (n >= A * 0.5 ? 'Half the town says it.' : 'About ' + n + ' people say it.') + (T.day - s[3] > 20 * 365 ? ' The young ones don’t know it was ever a person.' : '') };
    }).sort((x, y) => x.over - y.over || y.d - x.d);
  });
  // The best known of what the older people always say: their own words (Z.voice).
  W.catchphrases = () => W.cache('catchph', () => { const T = ST.T, seen = {}; return ST.Z && ST.Z.voice ? T.live.map(P).filter((p) => ST.age(p, T.day) >= 62 && !p.low).sort((a, b) => b.rep - a.rep || a.id - b.id).map((p) => ({ id: p.id, t: ST.Z.voice(p).say[0] })).filter((x) => x.t && !seen[x.t] && (seen[x.t] = 1)).slice(0, 5) : []; });
  W.familyFeuds = () => W.cache('ffeuds', () => {
    const T = ST.T, out = [], eld = {};
    T.live.forEach((id) => { const q = P(id); if (q && (!eld[q.bn] || q.b < eld[q.bn].b)) eld[q.bn] = q; });
    (T.ff || []).forEach((f) => {
      const e = T.ei[f.ev], qa = eld[f.a], qb = eld[f.b]; if (!e || !qa || !qb) return;
      const shops = (f.bo || []).map((i) => T.L[i]).filter((l) => l && l.biz && !l.biz.closed && l.own >= 0 && P(l.own) && (P(l.own).bn === f.a || P(l.own).bn === f.b));
      // (Only a store where it is so: ST.storeOf has where each home really goes. Some still go to one they can't stand.)
      const goes = (l, bn) => !!ST.SHOPK[l.k] && T.H.some((h) => !h.gone && h.m.some((i) => T.P[i].bn === bn && ST.age(T.P[i], T.day) >= 18) && ST.storeOf(T, h, l.k) === l.i), oth = (l) => (P(l.own).bn === f.a ? f.b : f.a);
      const sh = shops.find((l) => !goes(l, oth(l))), who = sh ? oth(sh) : '';
      // (S7 review: the story names people by their married names; say which family each was born to)
      const born = e.w.slice(0, 2).map(P).filter((q) => q && (q.bn === f.a || q.bn === f.b) && q.ln !== q.bn).map((q) => ST.full(q) + ' was born ' + ST.anW(q.bn) + '.').join(' ');
      out.push({ a: f.a, b: f.b, ev: f.ev, ids: [qa.id, qb.id], born: born, title: 'The ' + ST.plural(f.a) + ' and the ' + ST.plural(f.b),
        sub: 'Since ' + ST.year(e.d) + ' · ' + (f.heat >= 55 ? 'still bitter' : f.heat >= 30 ? 'cooling' : 'nearly forgotten'), why: startWhen(e), shop: sh ? 'No ' + who + ' will shop at ' + ST.plName(sh) + '.' : '', sec: W.hushed(e), heat: f.heat });
    });
    return out.sort((x, y) => y.heat - x.heat || (x.a < y.a ? -1 : 1));
  });
  // Old talk (S6-A, R19): everyone the town still remembers a story about, { by: { id: [rumour indexes] }, n }.
  W.oldTalk = () => W.cache('oldtalk', () => {
    const T = ST.T, by = {}; let n = 0;
    (T.R || []).forEach((r) => { if (!r.old) return; r.ab.forEach((id) => { const p = P(id); if (!p || !here(p)) return; if (!by[id]) { by[id] = []; n++; } by[id].push(r.i); }); });
    return { by: by, n: n };
  });
  // Who someone told a secret to, and when (S6-A, R20): "Told Kim in 2026", and "Kim told everyone" once betrayed.
  W.toldChips = (p, r) => {
    const T = ST.T, out = [];
    if (!r || !r.cf) return out;
    for (let i = T.E.length - 1; i >= 0 && out.length < 4; i--) {
      const e = T.E[i]; if (e.k !== 'confided' || e.w[0] !== p.id || !e.x || e.x.r !== r.i) continue;
      const q = P(e.w[1]); if (!q) continue;
      out.push(r.cf[q.id] === -1 ? q.fn + ' told everyone' : 'Told ' + q.fn + ' in ' + ST.year(e.d));
    }
    return out;
  };
  // E35: where the town spends its days, for the ring on the Town tab. [{ k, label, n, ids }] in W.DAYGROUPS order.
  W.glance = () => W.cache('glance', () => {
    const by = {}; W.DAYGROUPS.forEach((g) => { by[g[0]] = { k: g[0], label: g[1], n: 0 }; });
    ST.T.live.forEach((id) => { const p = P(id); if (p) by[W.dayGroup(p)].n++; });
    return W.DAYGROUPS.map((g) => by[g[0]]);
  });

  // ---------- Catch up (E12, E43): the news grouped, your people first ----------
  // evs: the stories to tell, biggest first. follow: the ids of your people. Items, in order:
  // { key, kind ('one', 'births', 'deaths', 'weddings', 'moves', 'cases', 'small'), yours, e (the lead story), evs, head, names, pose }.
  // A story about one of your people is its own item, first. Two or more births, deaths, weddings, moves or police and
  // court stories make one item each, a step above the biggest of them. Small moments (two or more) come last, oldest
  // first, up to four to a card, each card saying which days it covers. Everything else stays one item per story.
  const GROUPK = { planstep: 'small', stillgot: 'small', stayedat: 'small', inthebay: 'small', frostkill: 'small', learneddish: 'small', chorefight: 'small', handmedown: 'small', onblocks: 'small', pawned: 'small', gotback: 'small', lostthing: 'small', soldthing: 'small', movehelp: 'small', foundpiano: 'small', estatesale: 'small', toolatesale: 'small', latepay: 'small', shortmonth: 'small', foundstash: 'small', barrule: 'small', eqfail: 'small', inspected: 'small', onbook: 'small', tabcalled: 'small', badcheque: 'small', leak: 'small', leftstore: 'small', barking: 'small', claim: 'small', fenced: 'small', pickedup: 'small', pethome: 'small', vetbill: 'small', lostdog: 'small', founddog: 'small', litter: 'small', pupto: 'small', pupsgone: 'small', rehomed: 'small', walkedback: 'small', toldat: 'small', predcheck: 'small', toast: 'small', slip: 'small', quitsmoking: 'small', smokedagain: 'small', mowed: 'small', gotfixed: 'small', fixedagain: 'small', scammed: 'money', partfail: 'small', leftbroken: 'small', vfdjoin: 'small', saidorder: 'small', soldout: 'small', notthesame: 'small', tooknothing: 'small', drawershort: 'small', accused: 'small', closedfor: 'small', walkfriends: 'small', failing: 'small', pining: 'small', foundgrave: 'small', misheard: 'small', changedmind: 'small', lettered: 'small', toldagain: 'small', scholarship: 'small', kinfollowed: 'moves', rodeitout: 'moves', stranger: 'small', masksfight: 'small', notback: 'small', lotchurch: 'small', creeklow: 'small', worldpeace: 'small', landloan: 'money', project: 'small', fairqueen: 'small', derby: 'small', summerjob: 'small', firstcheck: 'small', summerend: 'small', firedsummer: 'small', pastorvisit: 'small', switched: 'small', decoration: 'small', adopted: 'small', meals: 'small', birth: 'births', death: 'deaths', wedding: 'weddings', arrived: 'moves', left: 'moves', scattered: 'moves', arrest: 'cases', charged: 'cases', verdict: 'cases', jailed: 'cases', questioned: 'cases', confess: 'cases', cold: 'cases', anniv: 'small', lifted: 'small', letter: 'small', awayjob: 'small', outburst: 'cases', buck: 'small', firstdeer: 'small', trip: 'small', hens: 'small', rooster: 'small', dogbite: 'cases', witness: 'cases', alibi: 'cases', hedge: 'small', windfall: 'money', keptit: 'money', brokeagain: 'money', loandenied: 'money', boughtrent: 'money', evicted: 'money', underwater: 'money', askedmoney: 'money' };
  const GROUPPOSE = { births: 'cheer', deaths: 'sad', weddings: 'blush', moves: 'talk', cases: 'squint', small: 'talk', money: 'cheer' };
  const MONEYBAD = { scammed: 1, loandenied: 1, evicted: 1, underwater: 1, brokeagain: 1 };
  // The kind of card a story goes on when there are two or more like it: small moments all go together, last.
  const groupOf = (e) => GROUPK[e.k] || (e.m <= 1 ? 'small' : null);
  // (S10-D, Y9) Why people came and went: the words behind each reason code (D.MOVERS), for those who came and those who left.
  W.MOVEWORD = {
    mi: { wk: 'for work', fm: 'for family', hs: 'for a house', sp: 'after a split', ol: 'to retire', mn: 'when money got tight', tr: 'after trouble', sc: 'after college', sv: 'after the service', ot: 'for other reasons' },
    mo: { wk: 'for work', fm: 'for family', hs: 'with nowhere to live', sp: 'after a split', ol: 'to be looked after', mn: 'when money got tight', tr: 'after trouble', sc: 'for school', sv: 'for the service', ot: 'for other reasons' }
  };
  const sumO = (o) => { let n = 0; for (const k in o) n += o[k]; return n; };
  // One year of coming and going: { y, mi, mo, inn, out, now, part, none }. From T.stats, and T.yr for the year going on.
  W.movesOf = (y) => {
    const T = ST.T, yr = ST.year(T.day), now = y === yr, s = now ? T.yr : T.stats.find((x) => x.y === y); if (!s) return null;
    const none = !s.mi; return { y: y, mi: s.mi || {}, mo: s.mo || {}, inn: sumO(s.mi || {}), out: sumO(s.mo || {}), now: now, part: !!s.part, none: none };
  };
  W.moves10 = () => W.cache('moves10', () => { const y1 = ST.year(ST.T.day), out = []; for (let y = y1 - 9; y <= y1; y++) { const m = W.movesOf(y); if (m) out.push(m); } return out; });
  // "Most who left went for work. Most who came, came for family."
  W.movesLine = () => W.cache('movesline', () => {
    const L = W.moves10(), tot = (f) => { const o = {}; L.forEach((m) => { for (const k in m[f]) o[k] = (o[k] || 0) + m[f][k]; }); const n = sumO(o), t = Object.keys(o).sort((a, b) => o[b] - o[a] || (a < b ? -1 : 1))[0]; return { n: n, t: t, most: n && o[t] * 2 > n }; }, a = tot('mo'), b = tot('mi'), out = [];
    if (a.n) out.push(a.most ? 'Most who left went ' + W.MOVEWORD.mo[a.t] + '.' : 'More left ' + W.MOVEWORD.mo[a.t] + ' than for anything else.');
    if (b.n) out.push(b.most ? 'Most who came, came ' + W.MOVEWORD.mi[b.t] + '.' : 'More came ' + W.MOVEWORD.mi[b.t] + ' than for anything else.');
    return out.join(' ') || 'Nobody has come or gone in these years.';
  });
  // The events behind a year's coming ('mi') or going ('mo'), by reason: [{ rs, head, n, evs }], the biggest reason first.
  W.movesList = (y, f) => {
    const T = ST.T, m = W.movesOf(y), now = W.A ? W.A.now() : { day: T.day, hour: 24 }, K = f === 'mi' ? ST.MOVEIN : ST.MOVEOUT, by = {};
    if (!m || m.none) return [];
    T.E.forEach((e) => { if (!K[e.k] || ST.year(e.d) !== y || !ST.moveNum(e)) return; const r = (e.x && e.x.rs) || ST.moveOf(T, e, e.k === 'roadstay' ? 'road' : e.x && e.x.why); (by[r] = by[r] || []).push(e); });
    return Object.keys(m[f]).sort((a, b) => m[f][b] - m[f][a] || (a < b ? -1 : 1)).map((r) => {
      const evs = (by[r] || []).filter((e) => !W.hushed(e) && P(e.w[0]) && ST.visible(e, now)), seen = evs.reduce((n, e) => n + ST.moveNum(e), 0);
      return { rs: r, n: m[f][r], head: (f === 'mi' ? 'Came ' : 'Left ') + (W.MOVEWORD[f][r] || W.MOVEWORD[f].ot), evs: evs, more: Math.max(0, m[f][r] - seen) };
    });
  };
  // "mostly for work": over half of a Catch up card's comings and goings.
  const mostWhy = (evs) => { const n = {}; let all = 0; evs.forEach((e) => { const k = ST.moveNum(e); if (!k) return; const f = ST.MOVEIN[e.k] ? 'mi' : 'mo', w = W.MOVEWORD[f][(e.x && e.x.rs) || ST.moveOf(ST.T, e, e.x && e.x.why)]; n[w] = (n[w] || 0) + k; all += k; }); const t = Object.keys(n).find((w) => n[w] * 2 > all); return all > 2 && t && t !== W.MOVEWORD.mi.ot ? ', mostly ' + t : ''; };
  const groupHead = (kind, n, evs) => {
    const N = numw(n);
    if (kind === 'births') return N + ' babies';
    if (kind === 'deaths') return N + ' people died';
    if (kind === 'weddings') return N + ' weddings';
    if (kind === 'moves') return N + ' people coming and going' + (evs ? mostWhy(evs) : '');
    if (kind === 'money') return N + ' money stories';
    return N + ' police and court stories';
  };
  const groupNames = (kind, evs) => {
    const byDay = evs.slice().sort((a, b) => a.d - b.d || a.i - b.i);
    if (kind === 'births') return W.birthsNames(evs);
    if (kind === 'deaths') return ST.list(byDay.map((e) => { const p = P(e.w[0]), f = p ? W.funeralOf(p) : null; return p ? mk(p.id, nameAt(p.id, e)) + (f && f.x && f.x.n >= 3 ? ' (about ' + ST.num(f.x.n) + ' at the funeral)' : '') : 'someone'; }));
    if (kind === 'weddings') return ST.list(byDay.map((e) => { const a = P(e.w[0]), b = P(e.w[1]); return a && b ? mk(a.id, a.fn) + ' and ' + mk(b.id, b.fn) : a ? mk(a.id, a.fn) : 'a couple'; }).slice(0, 3)) + (byDay.length > 3 ? ', and more' : '');
    return '';
  };
  // The little things, oldest first, four to a card: "Four little things, Saturday and Sunday". Within a week the days
  // are named; over a longer stretch, the dates.
  const SMALL = 4;
  const smallCards = (list) => {
    const evs = list.slice().sort((a, b) => a.d - b.d || a.h - b.h || a.i - b.i), wk = evs[evs.length - 1].d - evs[0].d < 7;
    const dn = (d) => { const c = ST.ymd(d); return wk ? DAYN[c.dow] : ST.MON[c.m] + ' ' + c.d; };
    const out = [];
    for (let i = 0; i < evs.length; i += SMALL) {
      const part = evs.slice(i, i + SMALL), d0 = part[0].d, d1 = part[part.length - 1].d;
      const days = d0 === d1 ? dn(d0) : d1 - d0 === 1 ? dn(d0) + ' and ' + dn(d1) : dn(d0) + ' to ' + dn(d1);
      out.push({ key: 'gsmall' + part[0].i, kind: 'small', yours: false, e: part[0], evs: part, days: days,
        head: (part.length === 1 ? 'One little thing' : numw(part.length) + ' little things') + ', ' + days, names: '', pose: 'talk' });
    }
    return out;
  };
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  W.groupNews = (evs, follow) => {
    const fol = follow || [], list = (evs || []).filter((e) => e && !W.hushed(e));
    // (S13-B: and the ones about an animal you follow; an: the card says so.)
    const yours = list.filter((e) => W.anEv(e) || W.shopEv(e) || e.w.some((id) => fol.indexOf(id) >= 0));
    const rest = list.filter((e) => yours.indexOf(e) < 0);
    const by = {}; rest.forEach((e) => { const g = groupOf(e); if (g) (by[g] = by[g] || []).push(e); });
    const out = yours.map((e) => ({ key: 'y' + e.i, kind: 'one', yours: true, an: W.anEv(e) && !e.w.some((id) => fol.indexOf(id) >= 0), sh: W.shopEv(e) && !e.w.some((id) => fol.indexOf(id) >= 0), e: e, evs: [e], pose: W.poseFor(e) }));
    const put = {};
    rest.forEach((e) => {
      const g = groupOf(e);
      if (!g || by[g].length < 2) { out.push({ key: 'e' + e.i, kind: 'one', yours: false, e: e, evs: [e], pose: W.poseFor(e) }); return; }
      if (put[g]) return; put[g] = 1;
      if (g === 'small') { smallCards(by.small).forEach((x) => out.push(x)); return; }
      out.push({ key: 'g' + g, kind: g, yours: false, e: by[g][0], evs: by[g], head: groupHead(g, by[g].length, by[g]), names: groupNames(g, by[g]), pose: g === 'money' && by[g].some((e) => MONEYBAD[e.k]) ? 'talk' : GROUPPOSE[g] });
    });
    // Several stories in one card weigh a step more than their biggest one alone (the sort keeps the order otherwise).
    const rank = (x) => (x.kind === 'one' ? x.e.m : x.kind === 'small' ? 0 : Math.max.apply(null, x.evs.map((e) => e.m)) + 1);
    return out.slice(0, yours.length).concat(out.slice(yours.length).sort((a, b) => rank(b) - rank(a)));
  };
  // What Roger says over a Catch up card: a few words that fit the news. k: where the card is in the stack.
  const CSAY = {
    sad: ['Sad news, this one.', 'This one is hard.', 'A sad one, I’m afraid.', 'Take a breath for this one.', 'Not an easy one to read.'],
    cheer: ['Good news!', 'Now this is nice.', 'A happy one.', 'This one made me smile.', 'Some sunshine for you.'],
    blush: ['Oh, love!', 'Love is in the air.', 'Look at these two.', 'Hearts all round.', 'Somebody’s smitten.'],
    squint: ['Trouble.', 'Hmm. Not good.', 'This one smells funny.', 'Somebody’s in hot water.', 'Uh-oh.'],
    megaphone: ['Town business.', 'Big news for the whole town.', 'Everyone’s talking about this.', 'This one’s for the whole town.', 'Hear ye, hear ye.'],
    talk: ['Here’s one.', 'Next up.', 'This happened too.', 'And then there’s this.', 'One more for you.'],
    giggle: ['Ha!', 'You’ll like this.', 'Small towns, eh?', 'You can’t make this up.', 'Oh, this one.']
  };
  // 77: "seventy-seven".
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const ageW = (n) => (n >= 20 && n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + numw(n % 10).toLowerCase() : '') : String(n));
  const SMALLSAY = ['Just the little things now.', 'Everyday stuff, but it adds up.', 'Nothing big here. Still worth a look.', 'The small stuff. I like the small stuff.'];
  const scatterSay = (e, v) => { const l = ST.T.L[e.p]; return { text: v('scattered', ['The ' + (l ? ({ diner: 'diner', cafe: 'cafe', bar: 'bar', alley: 'bowling alley', pizza: 'pizza place' }[l.k] || 'old place') : 'old place') + '’s crowd has nowhere to go.']), pose: 'sad' }; };
  W.catchSay = (item, k) => {
    if (!item) return { text: 'That’s everything. You’re all caught up.', pose: 'cheer' };
    // How a shop you follow did (S14-C, D61): about the shop, never about anybody's trouble there.
    if (item.kind === 'shop') return item.evs.some(W.hushRoger) ? QUIETK : { text: W.vary('catch:shop', item.up > 0 ? ['Business is good.', 'They earned that one.'] : item.up < 0 ? ['Slow. It happens.', 'Buy something in there, somebody.'] : ['Same faces, same stools.', 'A shop is mostly showing up.'], item.key), pose: item.pose };
    const fol = (ST.T.follow || []), who = item.yours ? item.e.w.map(P).find((p) => p && fol.indexOf(p.id) >= 0) : null;
    const fk = (item.key || (item.e ? item.e.i : '')) + ':' + (k || 0), v = (id, l) => W.vary('catch:' + id, l, fk);
    if ((item.evs || [item.e]).some(W.hushRoger)) return QUIETK;
    if (who) return { text: v('yours', ['This one’s about ' + who.fn + ', one of your people.', 'One for you: it’s about ' + who.fn + '.', who.fn + '! You follow ' + ST.pro(who, 'him') + '.']), pose: item.pose };
    if (item.kind === 'births') return { text: item.evs.length > 3 ? v('births4', ['So many babies!', 'A baby boom!', 'Babies everywhere!']) : v('births', ['More babies!', 'New babies in town.', 'Some new little ones.', 'Tiny new neighbors!', 'The town got a little bigger.']), pose: 'cheer' };
    if (item.kind === 'deaths') return { text: v('deaths', ['We lost a few people.', 'Some goodbyes in this one.', 'A few people are gone.', 'A few empty chairs now.', 'Some sad goodbyes.']), pose: 'sad' };
    if (item.kind === 'weddings') return { text: v('weddings', ['Wedding bells, more than once.', 'More than one wedding!', 'A lot of “I do” going around.', 'Rice all over the church steps.', 'Weddings, plural!']), pose: 'blush' };
    // A closing folded in with the comings and goings: Roger still says the crowd has nowhere to go.
    if (item.kind === 'moves') { const sc = item.evs.find((e) => e.k === 'scattered'); return sc ? scatterSay(sc, v) : { text: v('moves', ['People coming and going.', 'Some new faces, some gone.', 'Folks moving in and out.', 'Boxes in, boxes out.', 'The moving trucks were busy.']), pose: 'talk' }; }
    if (item.kind === 'cases') return { text: v('cases', ['Busy times for the police.', 'The police had their hands full.', 'A lot of trouble, all at once.', 'The police earned their pay.', 'Somebody call a lawyer.']), pose: 'squint' };
    // Babies and whose they are (S8-A).
    const k8 = item.kind === 'one' ? item.e.k : '';
    if (k8 === 'expecting' && item.e.x && item.e.x.um) return { text: v('um', ['A baby on the way. People will talk; babies don’t mind.', 'News at the diner counter: a baby’s coming.', 'Well. There’s going to be a baby.']), pose: 'talk' };
    if (k8 === 'engaged' && item.e.x && item.e.x.shotgun) return { text: v('shotgun', ['A quick wedding. Somebody find the good tablecloth.', 'They’re not waiting around.']), pose: 'blush' };
    if (k8 === 'fostered') return { text: v('fostered', ['A full house, and a kind one.', 'Somebody made room at the table.']), pose: 'cheer' };
    if (k8 === 'adoption') return { text: v('adoption', ['They waited a long time for this one.', 'Welcome home, little one.', 'A crib, at last.']), pose: 'cheer' };
    if (k8 === 'boyleft') return { text: v('boyleft', ['He didn’t stay for it.', 'Gone before the baby came.']), pose: 'sad' };
    if (k8 === 'revealed') return { text: v('revealed', ['That one was kept a long time.', 'Some things take years to say.']), pose: 'talk' };
    if (k8 === 'calledoff') return { text: v('calledoff', ['No wedding after all.', 'Somebody will have to call the church.']), pose: 'sad' };
    // The town searches, and growing old in public (S8-C, R44, R45).
    if (k8 === 'search') return { text: v('search', ['The siren went, and everybody grabbed a flashlight.', 'You could see the flashlights from Main St.', 'Nobody asked who was going. They just went.']), pose: 'megaphone' };
    if (k8 === 'found') { const q = P(item.e.w[0]); return { text: v('found', ['They found ' + (q ? ST.pro(q, 'him') : 'them') + '. Everybody’s crying.', 'Found, and safe. I can breathe again.', 'Home, wrapped in somebody’s coat.']), pose: 'cheer' }; }
    if (k8 === 'keys') return { text: v('keys', ['That’s a hard talk to have in a driveway.', 'Sixty years of driving, and then one afternoon.', 'Somebody had to do it.']), pose: 'sad' };
    if (k8 === 'meals') return { text: v('meals', ['Supper, with a dish towel over it.', 'A plate and some company. Mostly the company.']), pose: 'cheer' };
    if (k8 === 'pleasantview') return { text: v('pleasantview', ['It’s a long drive to Milford.', 'One suitcase and the good lamp.']), pose: 'sad' };
    if (k8 === 'wedding') { const a = P(item.e.w[0]), b = P(item.e.w[1]), n = a && b ? Math.min(ST.age(a, item.e.d), ST.age(b, item.e.d)) : 0, t = a && b ? Math.max(ST.age(a, item.e.d), ST.age(b, item.e.d)) : 0; if (n >= 65) return { text: v('latewed', [cap(ageW(t)) + ' and blushing.', 'It’s never too late to buy a corsage.', 'Good for them.']), pose: 'blush' }; }
    // The ones who left, classes and crowds (S8-B).
    if (k8 === 'returned') { const nw = ((item.e.x && item.e.x.nw) || []).map(P).filter((q) => q && ST.age(q, item.e.d) < 18), q = P(item.e.w[0]); if (nw.length && q) return { text: v('retkid', [q.fn + '’s home, and ' + ST.pro(q, 'he') + ' brought ' + (nw.length > 1 ? 'children' : nw[0].sex === 'm' ? 'a boy' : 'a girl') + ' nobody’s met.', 'New ' + (nw.length > 1 ? 'faces' : 'face') + ' in ' + q.fn + '’s back seat.']), pose: 'cheer' }; }
    if (k8 === 'letter') return { text: v('letter', item.e.x && item.e.x.call ? ['The phone rang, long distance.', 'Word from away.'] : ['Something in the mailbox that isn’t a bill.', 'Word from away.', 'A letter with a stamp from somewhere else.']), pose: 'talk' };
    if (k8 === 'awaywed') return { text: v('awaywed', ['Married, and nobody here got to throw rice.', 'A wedding, a long way off.']), pose: 'blush' };
    if (k8 === 'reunion') return { text: v('reunion', ['Name tags. Everybody pretends not to need them.', 'Same gym, same songs, more gray hair.', 'They put the old yearbook out on a table.']), pose: 'cheer' };
    if (k8 === 'ranoff') return { text: v('ranoff', ['Somebody’s porch light is staying on tonight.', 'Sixteen is a long year.']), pose: 'sad' };
    if (k8 === 'grounded') return { text: v('grounded', ['A slammed door on that street.', 'Somebody’s not going anywhere Friday.']), pose: 'squint' };
    if (k8 === 'pit') return { text: v('pit', ['The gravel pit again.', 'Everybody ran, and everybody got recognized.']), pose: 'squint' };
    if (k8 === 'firstcar') return { text: v('firstcar', ['Mind the road, everybody.', 'You can hear that one coming.']), pose: 'cheer' };
    if (k8 === 'craze') { const c = ST.D.CRAZES[item.e.x && item.e.x.i]; return { text: v('craze', [c ? cap(c[3].replace(/^“/, '')).replace(/”$/, '') + '. I give it a year.' : 'I give it a year.', 'I tried it. I don’t have the hands for it.']), pose: 'giggle' }; }
    // A family burned out, or back home again (S0): Roger knows which.
    if (item.kind === 'one' && item.e.k === 'displaced') return { text: v('displaced', [item.e.x && item.e.x.re ? 'No house to go home to, for now.' : 'They lost the house for good.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'rebuilt') return { text: v('rebuilt', ['Home again, and it smells like new paint.']), pose: 'cheer' };
    // Next door (S1-A): a hand held out across an old feud, a pie for the new family, a teen couple drifting apart.
    if (item.kind === 'one' && item.e.k === 'peaceoffer') return { text: v('peaceoffer', ['Years of not speaking, and then a kindness.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'welcomed') return { text: v('welcomed', ['Somebody brought the new folks ' + (ST.welcomeDish ? ST.welcomeDish(item.e) : 'a pie') + '.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'drifted') return { text: v('drifted', ['Young love doesn’t always last.']), pose: 'sad' };
    // Regulars (S1-B): a place closes and its crowd has nowhere to go; a seat stays empty after a death.
    if (item.kind === 'one' && item.e.k === 'scattered') return scatterSay(item.e, v);
    if (item.kind === 'one' && item.e.k === 'emptyseat') return { text: v('emptyseat', ['Somebody’s missing from the usual spot.']), pose: 'sad' };
    // Inner life (S2-A): the truth told at last, a temper lost in public, a job walked away from.
    if (item.kind === 'one' && item.e.k === 'confessed') return { text: v('confessed', ['They came out and said it. That took nerve.', 'No more whispering: the truth is out.', 'Somebody finally told the truth.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'outburst') return { text: v('outburst', ['Somebody had been holding that in a long time.', 'That had been building for a while.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'walkedoff') return { text: v('walkedoff', ['Just walked out. Didn’t look back.', 'Some days you’ve had enough.']), pose: 'sad' };
    // Grief and the low stretch (S2-B): the day comes round again; someone comes back to themselves.
    if (item.kind === 'one' && item.e.k === 'anniv') return { text: v('anniv', ['Some dates never get easier.', 'A hard day for somebody.', 'Flowers on a grave today.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'lifted') return { text: v('lifted', ['Good to see them smiling again.', 'Coming out the other side.', 'The clouds are lifting.']), pose: 'cheer' };
    // Pills (S2-C): the paper says what it was; Roger says it plainly, no joke. A trailer fire.
    if (item.kind === 'one' && item.e.k === 'death' && item.e.x && item.e.x.od === 2) return { text: v('od', item.e.x.first ? ['That one shouldn’t have happened.', 'The first time the paper has said it out loud.', 'A hard one. Go easy today.'] : ['That one shouldn’t have happened.', 'The pills took another one.', 'A hard one. Go easy today.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'trailerfire') return { text: v('trailerfire', ['A trailer goes up fast.', 'Fire out at the trailer park.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'defend') { const d0 = P(item.e.w[0]), s0 = P(item.e.w[1]), fam = d0 && s0 && ST.kin(d0, s0); return { text: v('defend', fam ? ['Family sticks up for family.', 'Not everybody believes everything they hear.'] : ['Now that’s a friend.', 'Not everybody believes everything they hear.']), pose: 'cheer' }; }
    // Luck (S3-A, R57): money from nowhere, kept or run through; a near miss at the mill; a name turned around.
    // (S3 review: no cheer over a card that also holds an eviction, a turn-down, a house underwater or money gone.)
    if (item.kind === 'money') { const bad = item.evs.some((e) => MONEYBAD[e.k]), luck = item.evs.some((e) => e.k === 'windfall'); return { text: bad ? v('money3', ['Good news and bad, money-wise.', 'Money troubles for some.', 'Not everybody’s month went well.']) : luck ? v('money', ['Somebody’s buying the next round.', 'Money, money, money.', 'Somebody got lucky.']) : v('money2', ['Money comes, money goes.', 'Easy come, easy go.']), pose: bad ? 'talk' : luck ? 'cheer' : 'talk' }; }
    if (item.kind === 'one' && item.e.k === 'windfall') return { text: v('windfall', ['Somebody’s buying the next round.', 'Well, would you look at that.', 'Somebody got lucky.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'brokeagain') return { text: v('brokeagain', ['Easy come, easy go.', 'All gone, just like that.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'spared') return { text: v('spared', ['That was close. Too close.', 'It could have been anyone on that line.']), pose: 'sad' };
    // The bank and the houses (S3-B, R47-R49).
    if (item.kind === 'one' && item.e.k === 'evicted') return { text: v('evicted', ['Out of the house, just like that.', 'A landlord with a long memory, now.', 'That’ll be remembered at election time.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'loandenied') return { text: v('loandenied', ['The bank said no.', 'Turned down at the bank. That stings.', 'It’s who you know, down at the bank.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'underwater') return { text: v('underwater', ['Owing more than it’s worth. Ouch.', 'Bad time to have bought.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'boughtrent') return { text: v('boughtrent', ['Somebody’s turning landlord.', 'One more house with a landlord.']), pose: 'talk' };
    // Old houses, the streets and the creek (S3-C, R50-R56).
    if (item.kind === 'one' && item.e.k === 'fishkill') return { text: v('fishkill', ['That creek smells wrong.', 'Dead fish below the mill. Not good.', 'Somebody should ask the mill about that.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'fined') return { text: v('fined', ['The state finally stepped in.', 'The mill has to pay for the creek.']), pose: 'squint' };
    // (A hint at favours only when a council member lives on the street and it was not the worst: S3 review.)
    if (item.kind === 'one' && item.e.k === 'repaved') return { text: item.e.w.length && item.e.x && item.e.x.nw ? v('repaved2', ['Funny which street got done first.', 'It helps to have a council member on your street.']) : v('repaved', ['Smooth road at last.', 'No more potholes on that one.']), pose: item.e.w.length && item.e.x && item.e.x.nw ? 'squint' : 'cheer' };
    if (item.kind === 'one' && item.e.k === 'heightmarks') return { text: v('heightmarks', ['Houses remember.', 'Somebody grew up in that kitchen.']), pose: 'talk' };
    // The animals (S13-A, D51, D45).
    if (item.kind === 'one' && (item.e.k === 'diedold' || item.e.k === 'putdown' || item.e.k === 'hitbycar')) return { text: W.petGone(item.e), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'foundgrave') return { text: v('foundgrave', ['Somebody loved that one.', 'Leave the cross where it is. That’s what I’d do.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'pining') return { text: v('pining', ['They know. They always know.', 'Somebody sit with that one a while.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'litter') return { text: v('litter', item.e.x.a === 'cat' ? ['More cats. This town can take it.', 'Somebody’s going to need a bigger box by the stove.'] : ['Puppies. Say it out loud. Puppies.', 'Somebody’s about to be talked into a dog.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'pupto') return { text: v('pupto', ['They said they were only going to look.', 'Same ears as the mother. I checked.', 'It’ll grow up two streets from its mother. That’s a small town.'].slice(0, item.e.x.keep ? 2 : 3)), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'rehomed') return { text: v('rehomed', item.e.x.to === 'shelter' || item.e.x.to === 'loose' ? ['I hope somebody good comes along.', 'That one deserved better.'] : ['It won’t know why. Be patient with it.', 'New floor, new smells. Give it a while.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'vetbill') return { text: v('vetbill', item.e.x.do === 'no' || item.e.x.do === 'home' ? ['There’s no good way to do that sum.', 'Nobody drives home from that with the radio on.'] : item.e.x.ok === 0 ? ['They tried. That counts.'] : ['Money well spent, if you ask a frog.', 'Somebody is getting the good blanket tonight.']), pose: item.e.x.ok ? 'cheer' : 'sad' };
    if (item.kind === 'one' && item.e.k === 'lostdog') return { text: v('lostdog', ['Check under your porch. I mean it.', 'Leave a light on, and a bowl out.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'founddog') return { text: v('founddog', ['Home again. That’s the best kind of news.', 'All of that, and supper’s on.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'walkedback') return { text: v('walkedback', ['Dogs don’t move house as fast as people do.', 'Home is where it was. Ask any dog.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'walkfriends') return { text: v('walkfriends', ['The dogs picked each other. The people followed.', 'That’s how you make a friend in this town. Get a dog.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'failing') return { text: v('failing', ['Be gentle with that one.', 'Old friends go slow.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'rundown') return { text: v('rundown', ['That house needs more than one pair of hands.', 'Old houses and old knees.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'livedown') return { text: v('livedown', ['A name can change, if you work at it.', 'Proved them all wrong.']), pose: 'cheer' };
    // The weather the town lived through (S4-A, R5, D97).
    if (item.kind === 'one' && item.e.k === 'snowday') return { text: v('snowday', ['Snow day! Every kid in town is on the hill.', 'No school! Sleds out.', 'Snow day. The hill behind the school is packed.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'icestorm') return { text: v('icestorm', ['Ice on everything. Mind the steps.', 'The whole town is glazed like a donut.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'outage') return { text: v('outage', ['Lights out. Somebody find the candles.', 'No power, and it’s cold out.', 'A long cold night on those streets.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'shelter') return { text: v('shelter', ['The church kept the doors open all night.', 'Cots in the church basement.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'heater') return { text: v('heater', ['Now that’s a neighbor.', 'A warm house, thanks to next door.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'heatwave') return { text: v('heatwave', ['Too hot to hop.', 'Hot enough to fry an egg on Main St.', 'Somebody check on the old folks.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'plowedlast') return { text: v('plowedlast', ['Last on the list again.', 'Somebody’s writing a letter to the council.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'axle') return { text: v('axle', ['That pothole won.', 'Somebody should fix that street.']), pose: 'squint' };
    // Shifts, gas and the small hours (S4-B, R6, R7, D2).
    if (item.kind === 'one' && item.e.k === 'shifts') return { text: v('shifts', ['Ships passing in the night.', 'One coming in the door as the other goes out.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'gasprices') return { text: v('gasprices', ['Gas went up again. Ouch.', 'Glad I hop everywhere.', 'Fill-ups just got pricey.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'quitcommute') return { text: v('quitcommute', ['When the drive costs more than the job pays.', 'The gas won that one.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'carpool') return { text: v('carpool', ['Two in the truck, half the gas.', 'Somebody to talk to on the drive.']), pose: 'cheer' };
    // Wants and the drink (S7-A, R14, R16): a dream made at last, the bottle or me, years sober. (Roger says nothing of
    // a dream given up, a sponsor or the meeting: those are secrets.)
    if (item.kind === 'one' && item.e.k === 'dream') { const q = P(item.e.w[0]), y = item.e.x && item.e.x.yrs; return { text: v('dream', [y >= 5 ? cap(numw(y).toLowerCase()) + ' years ' + (q ? ST.pro(q, 'he') : 'they') + ' wanted that.' : 'Wanted it, worked for it, got it.', 'Some dreams come true. This one did.', 'Good for ' + (q ? ST.pro(q, 'him') : 'them') + '. Really.']), pose: 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'soberyears') { const q = P(item.e.w[0]), n = (item.e.x && item.e.x.n) || 1; return { text: v('soberyears', [(n === 1 ? 'One year' : cap(numw(n).toLowerCase()) + ' years') + '. Good for ' + (q ? ST.pro(q, 'him') : 'them') + '.', 'One day at a time, and they add up.', 'That took doing.']), pose: 'cheer' }; }
    // Being sick (S7-B, R41, R33, R32, D6): the benefit supper, a bedside, the soup, someone back at the diner.
    if (item.kind === 'one' && item.e.k === 'benefit') return { text: v('benefit', ['That’s a lot of spaghetti.', 'The whole town showed up for that one.', 'This is what a town is for.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'cameback') return { text: item.e.x && item.e.x.k === 'home' ? v('camehome', ['Home in time. That matters.', 'Somebody made the drive.']) : v('cameback', ['They made it right in time.', 'Years of quiet, and then an hour of talk.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'soup') { const q = P(item.e.w[0]); return { text: v('soup', [(q ? q.fn + '’s ' : '') + (SOUPN[item.e.x && item.e.x.d] || 'supper') + ' on the porch. Good.', 'Nobody in this town is sick alone.', 'A covered dish on the porch. That’s how it’s done.']), pose: 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'backatdiner') return { text: v('backatdiner', ['They clapped. I’d clap too.', 'Back on the usual stool.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'caring') return { text: v('caring', ['Somebody always ends up doing the looking after.', 'That’s a lot to carry.']), pose: 'talk' };
    // Two churches, the graves and the title babies (S9-A).
    if (item.kind === 'one' && item.e.k === 'churchsplit') return { text: v('churchsplit', ['Half the choir walked out.', 'A lot of empty pews this Sunday.', 'Two churches, and nobody speaking in between.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'pastorvisit') return { text: v('pastorvisit', ['Somebody noticed the empty seat.', 'A visit can be worth a whole sermon.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'switched') return { text: v('switched', ['Two pews, one family.', 'Sunday dinner will be quiet.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'decoration') return { text: v('decoration', ['I like the little flags.', 'Lots of flowers on the hill today.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'adopted') return { text: v('adopted', ['Nobody should be forgotten up there.', 'That’s a kind thing to do.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'titlebabies') return { text: v('titlebabies', ['Well. That was quite a night.', 'The nurses are calling them the championship babies.']), pose: 'giggle' };
    // Football, the fair, summer jobs and the capsule (S9-B).
    // Farms and the strike (S9-C, R52, R54).
    // Weather with a memory, floods, the days everybody remembers (S10-A). The war gets nothing but his company (W.hushRoger).
    if (item.kind === 'one' && item.e.k === 'recordwx') return { text: { hi: v('rechi', ['I sat in the creek all day. I recommend it.', 'Write that number down.']), lo: v('reclo', ['I am under four blankets. This is my nose.', 'Even the creek went quiet.']), snow: v('recsnow', ['I went out. I came straight back in.', 'I couldn’t find my own front door.']), wetrun: v('recwet', ['I’m a frog and I’ve had enough rain.', 'My hat has moss on it.']) }[item.e.x.k], pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'wellsdry') return { text: v('wellsdry', ['Two summers of this. The ground is like a plate.', 'You can hear the pumps out there sucking air.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'creeklow') return { text: v('creeklow', ['I know that creek. It never shows you that.', 'I can walk across it. I don’t like it.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'dryend') return { text: v('dryend', ['Rain! I stood in it with my mouth open.', 'Everybody just stood out in the yard and got wet.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'boughtout') return { text: item.e.x.no ? v('boughtno', ['The creek will be back. So will they, apparently.', 'Some people you can’t move with a flood.']) : v('boughtout', ['Good for the creek. Sad for the porch.', 'It’ll be grass by summer.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'firsttv') return { text: item.e.x.moon ? v('moontv', ['I watched through the window. Everybody was very quiet.', 'Thirty people, one television, one moon.']) : v('firsttv', ['I watched through the window. The grass on it was greener than the grass.', 'Nobody on that street cooked supper that night.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'bigbox') return { text: v('bigbox', ['They say it has forty aisles. Who needs forty aisles?', 'Main St was quiet on Saturday. I noticed.', 'Everything under one roof. None of it knows your name.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'chainbuy') return { text: v('chainbuy', ['Same shelves. New sign. It smells different.', 'They took down the old sign with a truck. It took ten minutes.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'bankbought') return { text: v('bankbought', ['The clock out front still runs slow. They kept that.', 'New sign. Same marble. Nobody at the big desk I know.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'cutback') return { text: v('cutback', ['It came in a letter. It didn’t even say sorry.', 'A year’s notice. People are already talking about the council.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'serviceloss') return { text: item.e.x.v === 'post' ? v('lostpost', ['You can mail a letter and buy an onion now.', 'They carried the little brass boxes out one at a time.']) : item.e.x.v === 'doctor' ? v('lostdoc', ['Try to get sick on a Tuesday.', 'That’s a long road with a fever.']) : v('lostbank', ['The door’s locked and the clock’s still going.', 'It’s a very solid building to have nothing in it.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'countyrace') return { text: item.e.x.won ? v('racewon', ['Somebody from here, in the big building.', 'We have a friend at the courthouse now.']) : v('racelost', ['The rest of the county has a lot of people in it.', 'Every yard on Main had the sign. It wasn’t enough yards.']), pose: item.e.x.won ? 'megaphone' : 'sad' };
    // Newcomers, strangers and 2020 (S10-C). The lockdown itself gets only his company (W.hushRoger).
    if (item.kind === 'one' && item.e.k === 'arrived') { const w = item.e.x && item.e.x.why; return { text: w === 'hire' || w === 'plant' ? v('newhire', ['New people. I counted the boxes.', 'Somebody new to learn the coffee.']) : w === 'remote' ? v('newnet', ['They work from the kitchen table. I looked in.', 'All day on a computer. The lamp never goes off.']) : w === 'cheap' ? v('newcheap', ['They paid that for the whole house. Twice, probably.', 'New curtains already. Good sign.']) : v('newkin', ['They already know somebody. That helps.', 'New people. Somebody ran out to the truck to hug them.']), pose: 'talk' }; }
    if (item.kind === 'one' && item.e.k === 'kinfollowed') return { text: v('kinfollowed', ['First one comes. Then the rest of them.', 'That’s two houses of them now.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'firstoutsider') return { text: v('firstoutsider', ['Not from here. On the council. Somebody at the diner dropped a fork.', 'Took them a while, but they counted the votes twice.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'stranger') return { text: v('stranger', ['I don’t know that face. I know all the faces.', 'Out-of-state plates. I read them twice.', 'Route 9 brings all kinds.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'roadstay') return { text: v('roadstay', ['He said he came for the pie.', 'Every second Thursday. I had a feeling.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'masksfight') return { text: v('masksfight', ['I wish they’d both sit down.', 'That was a good friendship.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'rodeitout') return { text: v('rodeitout', ['The porch light was on.', 'Somebody’s old room has somebody in it.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'lotchurch') return { text: v('lotchurch', ['I sat on a hood. It was warm.', 'You could hear the singing through the windows.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'openagain') return { text: v('openagain', ['The lights are on at the diner. I went and looked.', 'People stood around on Main just to stand around.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'notback') return { text: v('notback', ['There’s a stool nobody sits on now.', 'They still set the cup out some mornings.']), pose: 'sad' };
    // (S11-A) A bad bend, a name on a sign, the last who saw it.
    if (item.kind === 'one' && item.e.k === 'named') return { text: v('named', ['People slow down there now. I’ve watched.', 'Nobody voted on that name. It just stuck.']), pose: 'sad' };
    // (S11-C) A picture goes up, a picture comes down.
    if (item.kind === 'one' && item.e.k === 'photo') return { text: v('photo', ['Everybody squinted. It’s a good one.', 'I’m in the corner of that one. Green blur.', 'Somebody always blinks.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'photodown') return { text: item.e.x.to != null ? v('photodown', ['At least somebody asked for it.', 'It has a wall again. That’s what counts.']) : v('photodown0', ['There’s a clean square on the wall where it was.', 'Nobody asked. I would have.']), pose: 'sad' };
    // (S11-B) What the Ledger said, and what it took back.
    if (item.kind === 'one' && item.e.k === 'editorial') return { text: item.e.x.n >= 3 ? v('editor3', ['That editor does not let go of a thing.', 'Again. I could say this one by heart.']) : v('editorial', ['Somebody has opinions, and a printing press.', 'I read it twice. Then I sat on it.', 'There’ll be letters about that.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'printed') return { text: v('printed', ['It was in the paper, so everybody’s sure of it.', 'Big type for that one.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'correction') return { text: v('correction', ['Page four. I only read page four.', 'Small print for a big mistake.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'honored') return { text: v('honored', ['They put the sign up this morning. It’s a little crooked. It’s good.', 'A name on a sign. That lasts a while.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'scholarship') return { text: v('scholar', ['Somebody’s name, helping somebody. I like that.', 'Books are heavy. That’ll help.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'lastwitness') return { text: v('lastwit', ['I heard it told so many times. Now it’s only a story.', 'Somebody should have written it down.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'bench') return { text: v('bench', ['It’s a good spot to sit.', 'I sat on it. I think that’s allowed.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'worldday') return { text: item.e.x.k === 'moon' ? v('moon', ['I looked up too. I waved.', 'Everybody was out in the yard after, looking up.']) : v('nixon', ['Nobody in town talked about anything else.', 'You could hear the same voice out of every window.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'worldpeace') return { text: v('worldpeace', item.e.x && item.e.x.v === 'st' ? ['Sometimes it takes something bigger.', 'It isn’t a wide street. It only looked that way.'] : ['Sometimes it takes something bigger.', 'They walked out of there together.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'draftnight') return { text: v('draftnight', ['It was very quiet on every street.', 'Every radio in town was on the same station.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'landloan') return { text: v('landloan', ['The bank says land only goes up. The bank says a lot of things.', 'More dirt. More payments.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'farmhurt') return { text: v('farmhurt', ['Tractors don’t say sorry.', 'Bad time of year for a bad leg.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'harvestbee') return { text: v('harvestbee', ['They had it all in by dark. I counted the headlights.', 'Nobody called a meeting. They just came.', 'That’s what the county road is for.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'farmsplit') return { text: v('farmsplit', ['You can cut up land. It doesn’t grow back.', 'Same table, same family, two sides of a fence now.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'landsold') return { text: v('landsold', ['Somebody took the name off the mailbox.', 'A lot of mornings in that dirt.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'herdsick') return { text: v('herdsick', ['I went by. Nobody was talking.', 'I’m sorry about that one.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'herdsale') return { text: v('herdsale', ['It’s quiet out there at five in the morning now.', 'The barn still smells of them.']), pose: 'sad' };
    // The mill's customers and the board at its gate (S22-A, D71). A death behind it gets no cake.
    if (item.kind === 'one' && item.e.k === 'lostcustomer') return { text: v('lostcustomer', item.e.x.pc >= 24 ? ['That’s a lot of boxes. I’d watch the mill now.', 'One letter, and the whole mill read it.'] : ['One less truck at the loading dock.', 'The mill can live without them. For now.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'newcustomer') return { text: v('newcustomer', ['Somebody out there needs ' + ST.custMakes(item.e.x.ci) + '. A lot of them.', 'The loading dock was busy this morning.', 'New name on the boxes.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'board') { const x = item.e.x; return x.up ? { text: v('boardup', ['Nobody hurt in all that time. Somebody should bring a cake.', 'I look at that board every morning.']), pose: 'cheer' } : { text: v('board', x.pt === '' ? ['Somebody had to climb up and change the numbers.', 'Nobody looked at the board on the way in.'] : x.n > 430 && x.n < 500 ? ['Back to zero. They’d ordered a cake for 500.'] : ['Back to zero. Everybody looks at it on the way in.', 'Tomorrow it says one.']), pose: 'sad' }; }
    if (item.kind === 'one' && item.e.k === 'calving') return { text: v('calving', ['I saw the light on. I stayed out of the way.', 'Somebody new out there, on very long legs.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'calledpete') return { text: v('calledpete', ['That’s how you do it. You pick up the telephone.', 'Some calls you make yourself.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'farmauction') return { text: v('farmauction', ['Nobody looked at the house. Everybody looked at the house.', 'I didn’t bid. I couldn’t stand to.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'pennyauction') return { text: v('pennyauction', ['One penny. I’ve never heard a yard so quiet.', 'Every hand in every pocket. That’s how you do it.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'unionvote') return { text: v('unionvote', ['They counted it twice.', 'Half the mill isn’t talking to the other half.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'strike') return { text: v('strike', ['The whistle blew and nobody went in.', 'It’s a long walk home at seven in the morning.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'crossed') { const q = P(item.e.w[0]); return { text: v('crossed', ['Day ' + item.e.x.n + '. Nobody’s talking to ' + (q ? q.fn : 'anybody') + '.', 'It’s forty steps from the gate to the door. Today they were long ones.', 'Everybody at that gate saw who it was.']), pose: 'squint' }; }
    if (item.kind === 'one' && item.e.k === 'strikefund') return { text: v('strikefund', ['The plate went around twice.', 'Beans and a little cash. It helps.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'strikeend') return { text: item.e.x.won ? v('strikewon', ['The whistle blew, and this time they went in.', 'They got it. It took long enough.']) : v('strikelost', ['The gate is open again. Nobody’s cheering.', 'Back to work. Some of them.']), pose: item.e.x.won ? 'cheer' : 'sad' };
    if (item.kind === 'one' && item.e.k === 'injured') return { text: v('injured', ['I heard it from up in the stands.', 'That’s a long quiet on a Friday night.', 'Everybody stood up. Nobody cheered.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'offer') return { text: v('offer', ['A letter with a seal on it. Imagine.', 'Somebody out there has been watching our Fridays.', 'That one is going on the refrigerator.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'coachfired') return { text: v('coachfired', ['Three bad falls. That’s all it takes.', 'Everybody in the stands thinks they could do better.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'champion') return { text: v('champion', ['Best in the barn. I was there. I got licked.', 'That’s a lot of early mornings in one ribbon.', 'A purple ribbon looks good on anybody.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'auction') return { text: v('auction', ['Nobody pays that for the meat.', 'That’s how this town says thank you.', 'I kept my hands in my pockets.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'fairqueen') return { text: v('fairqueen', ['Good wave. That’s most of the job.', 'A crown and a ride on a hay wagon.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'derby') return { text: v('derby', ['Loudest night of the year.', 'That truck went out in style.']), pose: 'giggle' };
    // Shops (S14-A): never a word about whose hand it was before they are caught.
    if (item.kind === 'one' && item.e.k === 'tooknothing') return { text: v('tooknothing', ['Everybody got paid but the boss.', 'Some months the shop eats first.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'drawershort') return { text: v('drawershort', ['Somebody counted it three times.', 'Twenty here, forty there. It adds up.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'accused') return { text: v('accused', ['You can’t take a question like that back.', 'That’s a hard thing to be asked at work.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'caughtdrawer') return { text: v('caughtdrawer', ['The drawer never did add up.', 'It starts with twenty dollars. It always does.']), pose: 'squint' };
    // The house and the cold (S15-A).
    if (item.kind === 'one' && item.e.k === 'coldsnap') return { text: v('coldsnap', ['My pond is a sidewalk.', 'Cold enough to hear it.', 'Two hats today.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'partfail') return { text: item.e.x.pt === 1 ? v('pfurn', ['It always waits for the coldest night.', 'I heard it stop. Then I heard nothing.']) : v('partfail', ['Houses don’t ask first.', 'It had been thinking about it for years.', 'Everything lasts until it doesn’t.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'leftbroken') return { text: v('leftbroken', ['A thing like that doesn’t fix itself.', 'You get used to walking around it.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'gotfixed') return { text: v('gotfixed', ['One less thing dripping.', 'That’s how a house lasts.', 'I like a thing that works.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'fixedagain') return { text: v('fixedagain', ['Fixed is a strong word.', 'Cheap once, twice the price.', 'It held for a while. That’s something.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'hailstorm') return { text: item.e.x.w ? v('hailw', ['I held on to my hat. And a fence.', 'Half the shingles in town went for a walk.']) : v('hail', ['Ice, out of the sky, in the summer. I went under the porch.', 'I counted the dents in my hat.', 'It sounded like a truck full of marbles.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'scammed') return { text: v('scammed', ['Never pay a man who won’t give you a card.', 'That’s a mean thing to do to somebody with a hole in the roof.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'mowed') return { text: v('mowed', ['The best kind of noise on a Saturday.', 'Nobody asked. That’s the good part.', 'I had a nice spot in that grass. I’ll allow it.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'vfdjoin') return { text: v('vfdjoin', ['One more coat on the hook.', 'When the siren goes, that’s one more running toward it.']), pose: 'cheer' };
    // Shelves, suppliers and the stove (S14-B).
    if (item.kind === 'one' && item.e.k === 'soldout') { const g = ST.goodOf(item.e.x.g); return { text: v('soldout', ['No more ' + g[1] + ' until the truck comes.', 'I counted. One ' + g[2] + ', then none.', 'Everybody had the same idea this morning.']), pose: 'squint' }; }
    if (item.kind === 'one' && item.e.k === 'lostsupplier') return { text: v('lostsupplier', ['One door shuts and the next one down feels it.', 'It used to come from down the street.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'saidorder') return { text: v('saidorder', ['It’s a long time since anybody had to ask.', 'Somebody will learn it. It takes a while.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'notthesame') return { text: v('notthesame', ['A box doesn’t know the recipe.', 'Everybody took one bite and looked at the kitchen door.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'closedfor') return { text: v('closedfor', ['A note on the door. Everybody understood.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'summerjob') return { text: v('summerjob', ['First job. Sore feet.', 'Somebody has to do it, and it’s summer.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'firstcheck') return { text: v('firstcheck', ['You never forget the first one.', 'Money you earned spends better.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'firedsummer') return { text: v('firedsummer', ['The alarm clock won that one.', 'You do have to show up.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'project') return { text: v('project', ['Up before school every day till August.', 'It’ll have a name by Friday.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'jubilee') return { text: v('jubilee', ['The town doesn’t look a day over it.', 'I had two pieces of cake.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'capsule') return { text: v('capsule', ['I put in a button. Don’t tell.', 'See you in a few years, box.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'capsuleopen') return { text: v('capsuleopen', ['Old paper has a smell. I like it.', 'It got very quiet when they read the letters.', 'They wrote to us. All that time ago.']), pose: 'talk' };
    // Who came to the funeral, and feuds handed down (S7-C, R34, R35).
    if (item.kind === 'one' && item.e.k === 'funeral') { const n = (item.e.x && item.e.x.n) || 0; return n >= 100 ? { text: v('funbig', ['The cars lined Church St.', 'They parked all the way down Church St.', 'Standing room only.']), pose: 'sad' } : n < 12 ? { text: v('funsmall', ['Hardly anybody came. That’s hard.', 'A small funeral. A quiet one.']), pose: 'sad' } : { text: v('funeral', ['A good send-off.', 'The town turned out.', 'They said goodbye properly.']), pose: 'sad' }; }
    if (item.kind === 'one' && item.e.k === 'feudended') return { text: v('feudended', ['A stuffed bear did what years of grudges couldn’t.', 'Babies fix things. Sometimes.', 'That feud ended in the maternity ward.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'forbidden') return { text: v('forbidden', ['Neither family is happy about this one.', 'Love across a family feud. Brave.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'skipped') return { text: v('skipped', ['Everybody noticed who wasn’t there.', 'An empty spot in the pew.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'ultimatum') return { text: v('ultimatum', ['Hard words in that kitchen.', 'Somebody’s had enough.']), pose: 'sad' };
    // The trade passed on (S4-C, R8): a last shift, a promotion that went to someone else, a sign in the yard.
    if (item.kind === 'one' && item.e.k === 'lastshift') { const q = P(item.e.w[0]), y = cap(numw((item.e.x && item.e.x.yrs) || 20).toLowerCase()), mill = ST.T.L[item.e.p] && ST.T.L[item.e.p].k === 'mill'; return { text: v('lastshift', [mill ? y + ' years. They stopped the line for ' + (q ? ST.pro(q, 'him') : 'them') + '.' : y + ' years. They’ll keep ' + (q ? ST.pro(q, 'his') : 'their') + ' mug on the hook.', y + ' years in one place. That’s a life’s work.', 'Somebody brought a cake' + (mill ? ' to the break room.' : '.')]), pose: 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'passedover') return { text: v('passedover', ['Years of showing up, and it went to someone else.', 'That one is going to sting a while.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'sideshop') return { text: v('sideshop', ['A sign in the yard. Retired, but not done.', (item.e.x && /engine/i.test(item.e.x.k) ? 'Bring your mower by. ' : 'Got a wobbly chair? ') + (P(item.e.w[0]) ? P(item.e.w[0]).fn : 'Somebody') + ' will fix it.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'spotted') return { text: v('spotted', ['Good thing somebody was up.', 'Up at three, and in the right place.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'drovealone') return { text: v('drovealone', ['A long drive alone.', 'The truck’s quiet now.']), pose: 'sad' };
    // Holidays and the family table (S5-A, R30).
    if (item.kind === 'one' && item.e.k === 'thanks') { const t = item.e.x && item.e.x.top && item.e.x.top[0], h = t && P(t[0]); return { text: h ? v('thanks', [cap(numw(t[1]).toLowerCase()) + ' people at ' + h.fn + '’s table.', 'The biggest table in town was ' + h.fn + '’s: ' + numw(t[1]).toLowerCase() + ' chairs.']) : v('thanks0', ['Turkey all over town.']), pose: 'cheer' }; }
    // Birthdays, anniversaries, and somebody who noticed (S5-B, R31, R4).
    if (item.kind === 'one' && item.e.k === 'bday') { const q = P(item.e.w[0]), n = (item.e.x && item.e.x.n) || 0; return { text: n >= 100 ? v('bday100', ['A hundred years! Somebody get a bigger cake.', 'One hundred candles. The fire department was on standby.']) : v('bday', [q ? q.fn + ' is ' + n + ' today.' : 'Somebody’s birthday.', 'Cake and candles.', n >= 80 ? n + ' and still going.' : 'Happy birthday, ' + (q ? q.fn : 'friend') + '.']), pose: 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'wedanniv') { const n = (item.e.x && item.e.x.n) || 0; return { text: v('wedanniv', n >= 50 ? [cap(numw(n).toLowerCase()) + ' years. Imagine that.', 'Half a century, side by side.'] : [cap(numw(n).toLowerCase()) + ' years married.', 'Still together after ' + numw(n).toLowerCase() + ' years.']), pose: 'blush' }; }
    if (item.kind === 'one' && item.e.k === 'checked') { const q = P(item.e.w[0]); return { text: v('checked', [(q ? q.fn : 'Somebody') + ' went looking. Good thing ' + ST.pro(q, 'he') + ' did.', 'Somebody noticed. That’s a small town for you.', 'Found in time, because somebody noticed.']), pose: 'talk' }; }
    // The working year and the porch (S5-C, R61, R66).
    if (item.kind === 'one' && item.e.k === 'buck') { const q = P(item.e.w[0]), n = (item.e.x && item.e.x.pts) || 8; return { text: v('buck', [(q ? q.fn + '’s' : 'A') + ' ' + numw(n).toLowerCase() + '-pointer. They’ll be talking about it at the diner all winter.', 'Opening day, and somebody’s buck is going up on the wall.', 'Orange hats all over town this week.']), pose: 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'opener') { const n = (item.e.x && item.e.x.n) || 0; return { text: v('opener', [cap(numw(n).toLowerCase()) + ' hunters up at deer camp. The woods are full of orange hats.', 'Deer season! ' + cap(numw(n).toLowerCase()) + ' hunters went up to camp.']), pose: 'talk' }; }
    if (item.kind === 'one' && item.e.k === 'firstdeer') return { text: v('firstdeer', ['A first deer. That’s a day you remember.', 'Somebody’s first deer. Proud family tonight.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'huntaccident') return { text: v('huntaccident', ['A hunting accident. The worst kind of news from camp.', 'Somebody got shot in the woods. Wear your orange, everybody.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'trip') return { text: v('trip', ['Shutdown week. Somebody went somewhere nice.', 'A week off from the mill, and out of town.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'shutdown') return { text: v('shutdown', ['The mill is quiet this week.', 'Shutdown week. You can hear the creek from Main St.']), pose: 'talk' };
    // S6-B: a witness and an alibi are public (the police talk); a truck seen, a let-off and leaning on someone are
    // secrets and never reach Catch up, so Roger has no line for them.
    if (item.kind === 'one' && item.e.k === 'witness') return { text: v('witness', ['Somebody saw something. Or says so.', 'A witness! The police perk up.', 'Somebody was looking out the window that night.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'alibi') return { text: v('alibi', ['Cleared. A room full of people says so.', 'Good thing they weren’t home alone.']), pose: 'talk' };
    // S6-C: a character's goodbye, the next one, a name that stopped sticking. Never from a secret.
    if (item.kind === 'one' && item.e.k === 'lastofkind') { const q = P(item.e.w[0]), fn = q ? q.fn : 'them'; return { text: v('lastofkind', ['Everybody knew ' + fn + '.', 'There was only one ' + fn + '.', 'The town won’t be the same without ' + fn + '.']), pose: 'sad' }; }
    if (item.kind === 'one' && item.e.k === 'newchar') return { text: v('newchar', ['Every town needs one.', 'Somebody always steps into those shoes.', 'Funny how that happens.']), pose: 'giggle' };
    // S17-B: words somebody said once, looked up. Never about a thing that came out badly for somebody who has died.
    if (item.kind === 'one' && item.e.k === 'predcheck') { const e = item.e, x = e.x; return { text: x.how === 'broke' ? v('predbroke', ['Words last a long time around here.', 'Somebody wrote that one down.']) : x.ok ? v('predok', ['Called it. Years ago.', 'I wish I’d written down something that good.', 'Said it, and meant it.']) : v('predno', ['Well. Nobody gets them all.', 'The Ledger keeps everything. Everything.']), pose: x.ok ? 'cheer' : 'talk' }; }
    if (item.kind === 'one' && item.e.k === 'toldat' && !W.hushRoger(item.e)) { const k = item.e.x.k; return { text: k === 'ring' ? v('toldring', ['The hard part is taking it out of the pocket.', 'Asked and answered.']) : k === 'sorry' ? v('toldsorry', ['A small word. It weighs a lot.', 'That one was stuck for a while.']) : k === 'baby' ? v('toldbaby', ['Well, now there are two who know.', 'Good news is hard to sit on.']) : v('told', ['It’s out. That’s better than in.', 'Things get heavier the longer you carry them.']), pose: k === 'laid' || k === 'debt' ? 'talk' : 'cheer' }; }
    if (item.kind === 'one' && item.e.k === 'toast') return { text: v('toast', ['You could hear the forks.', 'Somebody take the microphone. Gently.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'tagdropped') return { text: v('tagdropped', ['It took a long time, but people stopped saying it.', 'A good deed can change what a whole town calls you.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'hedge') return { text: v('hedge', ['A hedge. That’s one way to end an argument.', 'Good fences, they say. This is a hedge.']), pose: 'talk' };
    // A shop held up, a name by the register, and a word that slipped (S22-B). Never whose word, or about what.
    // Room 6 and the bays (S22-C).
    if (item.kind === 'one' && item.e.k === 'stayedat') return { text: item.e.x.y === 'fire' ? v('stayedf', ['Two weeks out of one suitcase. The town should bring a pie.', 'A motel is a small place for a whole family.']) : v('stayedat', ['Room 6 has a good lamp. It’s still a motel.', 'The ice machine hums all night. I’ve heard it from the creek.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'inthebay') return { text: v('inthebay', ['Milford says Tuesday. Milford always says Tuesday.', 'It’s up on the lift. I waved at it.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'robbery') return { text: v('robbery', ['Nobody got hurt. That’s the only good thing about it.', 'I walked by an hour before. I keep thinking about that.', 'They’ll want a second pair of hands at closing now.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'badcheque') return { text: v('badcheque', ['Everybody buying milk can read it. That’s the point of it.', 'I read the ceiling tiles when I stand in that line.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'leak') return { text: v('leak', ['Somebody said something. I’m not going to say it again.', 'A counter hears everything. Mostly it keeps it.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'tornout') return { text: v('tornout', ['I smelled the smoke. Best fire in town.', 'Nobody said a word about it at the counter. Everybody knows.', 'That book is one page lighter.']), pose: 'blush' };
    if (item.kind === 'one' && item.e.k === 'eqfail') return item.e.x.it === 'sign' ? { text: v('eqfail', ['You can still read it. Mostly.', 'I like it better this way.']), pose: 'squint' } : { text: v('eqfail', ['It picked today. They always pick today.', 'It lasted ' + ST.numS(item.e.x.n) + (item.e.x.n === 1 ? ' year' : ' years') + '. I’ve known worse.', 'Somebody kicked it. That didn’t help.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'inspected') return { text: item.e.x.n < 75 ? v('inspected', ['I read it in the window. So did everybody.', 'Folks will eat at home for a while.']) : v('inspected', ['Somebody with a clipboard and a cold hand.', 'He looked behind everything.']), pose: item.e.x.n < 75 ? 'squint' : 'talk' };
    if (item.kind === 'one' && item.e.k === 'handover') return { text: v('handover', ['A hundred and twenty payments. No paper. Just a hand.', 'Somebody who swept that floor owns it now.', 'The best clerk got the keys.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'lastpayment' && !W.hushRoger(item.e)) return { text: v('lastpayment', ['The last envelope. I counted them all.', item.e.x.on ? 'It’s paid for, and the sign hasn’t heard.' : 'Paid for, every stool and shelf.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'barrule') { const c = ST.T.ei[(item.e.c || [])[0]]; return c && W.hushRoger(c) ? { text: 'That rule has a reason.', pose: 'talk' } : { text: v('barrule', ['It’s on the board in chalk. Chalk is serious there.', 'Every rule there started as a night.']), pose: 'squint' }; }
    if (item.kind === 'one' && item.e.k === 'onbook') return { text: v('onbook', ['A pencil, a book, and no questions.', 'It gets written down. Nobody says it out loud.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'latepay') return { text: v('latepay', ['A lot of people did sums tonight.', 'Friday came. The money didn’t.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'onblocks') return { text: v('onblocks', ['On blocks. That’s where trucks go to think.', 'They all say they’ll fix it. The weeds know better.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'handmedown') return P(item.e.w[1]) && P(item.e.w[1]).d ? { text: v('handdead', ['It went to somebody who knew it.', 'I know that truck. I’m glad it’s staying.']), pose: 'talk' } : { text: v('handmedown', ['It comes with a full tank and a long list of rules.', 'That truck knows the way to school already.']), pose: 'cheer' };
    // Gardens and the woods (S21-B): a cat or some hens get one quiet line.
    if (item.kind === 'one' && (item.e.k === 'frost' || item.e.k === 'frostkill')) return { text: v('frost', ['I had a sheet over the lettuce by nine. I know this town.', 'It always gets one more night in.', 'Never trust a warm April.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'coyote') return { text: v('coyote', ['I heard them last night. I’m sorry.', 'I stayed in last night.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'bigbuck') return item.e.x.e ? { text: v('bigbuckend', ['It’s quieter up there without him.', 'He had a good long run.']), pose: 'sad' } : { text: v('bigbuck', ['I’ve seen him too. He didn’t see me.', 'I know where he sleeps. I’m not saying.', 'I’m rooting for the deer.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'learneddish') return { text: v('learneddish', ['A pinch, she always said. A pinch of what, she never said.', 'I could smell it from the porch. That’s the one.', 'It took years. It takes what it takes.'].slice(P(item.e.w[1]) && P(item.e.w[1]).sex === 'f' ? 0 : 1)), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'chorefight') return { text: v('chorefight', ['It’s never about the dishes.', 'Somebody was washing a plate very loudly.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'estatesale') return { text: v('estatesale', ['A whole house on card tables in the yard.', 'I walked past. I didn’t buy anything.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'stillgot') return { text: item.e.x.w === 'cash' ? 'Money remembers who it belongs to.' : v('stillgot', ['Everybody in this town is missing something, and everybody has something.', 'It will turn up. It always turns up at an estate sale.', 'I lent somebody a hat once.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'planstep' && !item.e.x.s) return item.e.x.up ? { text: v('planup', ['It was a good plan.', 'Not everything gets to happen.']), pose: 'sad' } : item.e.x.b ? { text: v('planno', ['One step back. I’ve done that.', 'A no isn’t always a no.']), pose: 'sad' } : { text: v('plan', ['One step, then the next one.', 'That’s how you get anywhere. I hop, but it’s the same idea.', 'I like somebody with a list.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'movehelp') return { text: v('movehelp', ['You find out who your friends are when there’s a couch to carry.', 'I held the door. Somebody has to.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'shortmonth') return { text: 'Some months are longer than others.', pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'tabcalled') return { text: v('tabcalled', ['Everybody in line looked at the gum.', 'A store has bills too. It still stings.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'leftstore') return { text: v('leftstore', ['Same bread, other counter.', 'You can tell a lot about folks by their grocery bags.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'towndogdied') return { text: ST.apro(item.e.x, 'He') + ' was everybody’s dog.', pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'towndog') return { text: v('towndog', ['I have a name for this one too. I’m keeping it to myself.', 'Nobody’s dog. Everybody’s dog.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'henskilled') return { text: v('henskilled', ['That’s a hard thing to find before breakfast.', 'You can replace a hen. You can’t replace a neighbor.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'barking') return { text: v('barking', ['I heard it too. All of it.', 'Somebody let that dog in.']), pose: 'squint' };
    if (item.kind === 'one' && (item.e.k === 'claim' || item.e.k === 'claimdone')) return item.e.x.why === 'wreck' ? { text: v('claimw', ['That one goes to a judge now.', 'Somebody wants it said out loud, in front of a judge.']), pose: 'squint' } : { text: v('claim', ['All the way to a judge, over a dog.', 'A knock on the door would have been cheaper.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'fenced') return { text: v('fenced', ['Good. That’s a good fence.', 'It took a while. It’s up.']), pose: 'talk' };
    if (item.kind === 'one' && item.e.k === 'pickedup') return { text: v('pickedup', ['Nobody waves at that truck.', 'I hope somebody drives over on Saturday.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'pethome') return { text: v('pethome', ['Somebody picked the right one.', 'That’s one less cage in Milford.']), pose: 'cheer' };
    if (item.kind === 'one' && item.e.k === 'dogbite') return { text: v('dogbite', ['A dog bite. That will be a long winter on that street.', 'Somebody’s dog bit somebody’s kid. Now it’s a council thing.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'rooster') return { text: v('rooster', ['That rooster again.', 'Cock-a-doodle-don’t.']), pose: 'giggle' };
    if (item.kind === 'one' && item.e.k === 'hens') return { text: v('hens', ['Fresh eggs on that street now.', 'Hens! And a rooster. The neighbors will hear about it.']), pose: 'giggle' };
    if (item.kind === 'one' && item.e.k === 'truckclip') return { text: v('truckclip', ['A mill truck and a kid’s bike. Somebody will be at the next council meeting.', 'Those trucks go too fast down Mill Rd.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'sidewalkfall') return { text: v('sidewalkfall', ['That sidewalk has needed fixing for years.', 'A fall on a broken sidewalk. The council will hear about it.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'petition' && item.e.x && item.e.x.rc != null) return { text: v('petition', ['A recall petition. Things are getting serious at the town hall.', 'People are signing to throw somebody off the council.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'recall') return { text: item.e.x && item.e.x.out ? v('recall1', ['The town voted them out.', 'Recalled. That doesn’t happen often.']) : v('recall0', ['The recall failed. They keep the seat.', 'Survived the recall, just.']), pose: 'megaphone' };
    if (item.kind === 'one' && item.e.k === 'dredged') return { text: v('dredged', ['This town never forgets anything.', 'Somebody brought up something from years ago. Out loud.', 'Old talk never really dies here.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'betrayed') return { text: v('betrayed', ['Tell one friend, and the whole town knows.', 'A secret didn’t stay a secret. Somebody’s hurt.', 'Some friends can’t keep their mouths shut.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'lieout') return { text: v('lieout', ['The lie came out. The lie is always worse.', 'Somebody got caught in a lie at home.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'tablefight') return { text: v('tablefight', ['Every family has one Thanksgiving like this.', 'Pass the pie, and duck.']), pose: 'squint' };
    if (item.kind === 'one' && item.e.k === 'twodinners') return { text: v('twodinners', ['One family, two turkeys.', 'Some families can’t sit at one table any more.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'emptychair') return { text: v('emptychair', ['Somebody’s missing at the table this year.', 'The first holiday with an empty chair is the hardest.']), pose: 'sad' };
    if (item.kind === 'one' && item.e.k === 'firsttable') return { text: v('firsttable', item.e.x && item.e.x.ok ? ['A new face at the family table.', 'Welcome to the family. Pass the gravy.'] : ['A new face at the table, and a few cool looks.', 'Meeting the whole family at once. Brave.']), pose: item.e.x && item.e.x.ok ? 'blush' : 'talk' };
    if (item.kind === 'one' && item.e.k === 'firstholiday') return { text: v('firstholiday', ['The first holiday alone is a hard one.', 'Thanksgiving without them.']), pose: 'sad' };
    if (item.kind === 'small') return { text: v('small', SMALLSAY), pose: 'talk' };
    return { text: v(CSAY[item.pose] ? item.pose : 'talk', CSAY[item.pose] || CSAY.talk), pose: item.pose };
  };

  // ======== Stage 4B: skipping ahead a day or a week (E40) ========
  // The biggest thing that happened while skipping, as ST.TIME.biggest picks it (bigger first, your people first), but
  // only something that can be seen by now and said out loud. A quiet stretch: the biggest public story it had.
  // A house's past (S3-C, R51): its marks, newest first, as { t, ev, s (Only you know) }, and the families who lived there.
  // (S3 review: every family's pencil marks in one line, newest first.)
  W.houseMarks = (l) => {
    const T = ST.T, out = [], hts = [];
    (l.mk || []).slice().reverse().forEach((m) => {
      const e = m[1] > 0 ? T.ei[m[1]] : null, y = ST.year(m[2]), who = typeof m[3] === 'number' && m[3] >= 0 ? P(m[3]) : null;
      const one = (p) => ST.full(p); // (S3 review: the person, by name; once "The Potts woman")
      let t = '';
      if (m[0] === 'heights') { const hy = ST.heightYears(l, m); if (hy) hts.push(hy); return; }
      else if (m[0] === 'death' && who) t = one(who) + ' died here, ' + y;
      else if (m[0] === 'killing' && who) t = one(who) + ' was killed here, ' + y;
      else if (m[0] === 'fire') t = 'A fire, ' + y + (e && e.x && e.x.saved ? '. The volunteers saved the house' : '');
      else if (m[0] === 'flood') return; // (one line for all of them: W.floodLine, S10-A)
      else if (m[0] === 'foreclosed') t = 'The bank took it' + (who ? ' from the ' + ST.lnAt(who, e ? e.i : null) + ' family' : '') + ', ' + y;
      if (t) out.push({ t: t, ev: e ? e.i : -1, s: !!(e && e.x && e.x.s) });
    });
    const yr = (hy) => (hy.y0 === hy.y1 ? hy.y0 : hy.y0 + ' to ' + hy.y1);
    // (One family once, though a daughter who married started a second row for the same children's name.)
    for (let i = hts.length - 1; i > 0; i--) { const j = hts.findIndex((o) => o.ln === hts[i].ln); if (j < i) { const a = hts[j], b = hts[i]; if (b.y0 > a.y1 + 1 || a.y0 > b.y1 + 1) { const f = a.y0 < b.y0; a.t = (f ? yr(a) + ' and ' + (b.t || yr(b)) : (b.t || yr(b)) + ' and ' + (a.t || yr(a))); } a.y0 = Math.min(a.y0, b.y0); a.y1 = Math.max(a.y1, b.y1); hts.splice(i, 1); } }
    if (hts.length) out.push({ t: 'Pencil marks on the kitchen doorframe: ' + (hts.length === 1 ? 'the ' + hts[0].ln + ' kids, ' + (hts[0].t || yr(hts[0])) : ST.list(hts.map((hy) => 'the ' + hy.ln + ' kids (' + (hy.t || yr(hy)) + ')'))), ev: -1, s: false });
    return out;
  };
  W.houseFamilies = (l) => {
    const w = l.wy; if (!w || !w.length) return (l.was || []).filter((x, i, a) => a.indexOf(x) === i).map((n) => ({ ln: n, t: n }));
    return w.slice().reverse().map((x) => ({ ln: x[0], t: x[0] + (x[1] > 0 ? (x[2] === 0 ? ', since ' + ST.year(x[1]) : x[2] > 0 ? ', ' + (ST.year(x[1]) === ST.year(x[2]) ? ST.year(x[1]) : ST.year(x[1]) + ' to ' + ST.year(x[2])) : '') : x[2] === 0 ? ', living here now' : '') }));
  };
  // ---------- animals (S13-A) ----------
  // Little wood crosses out back (l.ag): "Duke, a dog, 1984 to 1996. The Pikes’".
  W.yardGraves = (l) => (l.ag || []).map((g) => { const h = ST.T.H[g[3]], ms = h ? h.m.concat() : [], w = (l.wy || []).filter((x) => { const y = ST.year(x[1] > 0 ? x[1] : 0); return y <= g[2] && (x[2] === 0 || ST.year(x[2]) >= g[2]); }).pop(), ln = w ? w[0] : ms.length ? ST.hhName(h) : ''; return 'A little wood cross out back: ' + g[0] + (ln ? ', the ' + ln + ' family’s ' : ', a ') + g[4] + ', ' + (g[1] === g[2] ? g[1] : g[1] + ' to ' + g[2]); }).reverse();
  // The temper in words, "bold, friendly to everybody and lazy".
  // (A stray has nobody yet to be loyal to.)
  W.temper = (a) => { const D = ST.D, out = []; for (const k in D.TEMPW) if (a.tm & k && !(+k === 8 && a.hh === -1)) out.push(D.TEMPW[k]); return out.length ? ST.list(out) : 'even-tempered'; };
  // How close it is to somebody, in a word.
  W.bondWord = (v) => (v > 80 ? 'Can’t be parted' : v > 60 ? 'Very close' : v > 40 ? 'Close' : v > 20 ? 'Gets along' : 'Keeps its distance');
  // The body as you would see it: { t, sub } in plain words.
  W.animalBody = (a) => {
    const b = a.bd, He = ST.apro(a, 'He'), out = []; if (!b) return out;
    out.push(['Weighs', ST.num(ST.animalLb(a)) + ' pounds' + (b[0] >= 110 ? ', more than ' + ST.apro(a, 'he') + ' should' : b[0] <= 82 ? ', far too thin' : b[0] <= 92 ? ', a little thin' : '')]);
    if (b[1] > 12) out.push(['Coat', b[1] > 70 ? 'Gray all over the face' : b[1] > 35 ? 'Gray around the muzzle' : 'A few gray hairs']);
    if (b[2] > 0 && !a.fx.fl) out.push(['Gets around', b[2] > 1 ? 'Stiff in the back legs' : 'A little stiff in the mornings']);
    if (a.fx.fl) out.push([He + ' is failing', 'Since ' + ST.MONTHS[ST.ymd(a.fx.fl).m] + (a.fx.il ? ', with ' + ST.D.BREEDS[a.br][6] : '')]);
    return out;
  };
  // Where it is in life, one line for a page or a row: "Waiting for Ann, who left in May", "Lost now, on the road", "Slowing down".
  // A dog that is out there somewhere (S18-B, D53), at this very hour: { d days gone, since the day, at the lot, k (a.lost), ev the
  // day it got out }, or null. The night it goes and the day it is found count by the hour.
  W.lostNow = (a, now) => {
    const T = ST.T; if (!a || a.k !== 'dog' || a.d || !(T.lan && T.lan.length)) return null; now = now || (W.A && W.A.now ? W.A.now() : { day: T.day, hour: 23 });
    const r = T.lan.find((x) => x[0] === a.i && (!x[3] || x[3] === now.day)); if (!r) return null; const hr = (i) => (T.ei[i] ? T.ei[i].h : 17);
    if (r[3]) { const e = T.ei[r[4]]; return e && now.hour < hr(r[4]) ? { d: Math.max(1, now.day - r[2]), since: r[2], at: e.p, k: e.x.self ? 2 : e.x.k, ev: (e.c || [])[0], ln: e.x.ln, ft: e.x.ft } : null; }
    return !a.lost || (now.day === r[2] && now.hour < hr(r[4])) ? null : { d: now.day - r[2], since: r[2], at: a.lost[2], k: a.lost[3], ev: a.lost[1] };
  };
  // Where it really is: only the player knows.
  W.lostAt = (a, L) => { const l = ST.T.L[L.at], h = l && l.hh && l.hh.length ? ST.T.H[l.hh[0]] : null; return ST.hideW(l, L.k, L.ln || (h ? ST.hhName(h) : ''), L.ft != null ? L.ft : Math.floor(ST.hashK(ST.T.seed, a.uid, 'feet') * 4)); };
  const OUTW = { july4: 'since the fireworks', storm: 'since the storm', gate: 'since somebody left the gate open' };
  // The dogs that are out now, for Today: an animal the player follows, or one from the street of somebody they follow.
  W.lostDogs = (now) => {
    const T = ST.T; if (!(T.lan && T.lan.length)) return []; const st = {}; (T.follow || []).forEach((i) => { const p = P(i), h = p && !p.d && !p.aw ? ST.HH(p) : null; if (h && h.pl >= 0) st[T.L[h.pl].st] = 1; });
    return T.lan.map((r) => { const a = ST.animal(r[0]), h = T.H[r[1]], L = W.lostNow(a, now); return L && h && h.pl >= 0 && ((T.fa || []).indexOf(a.i) >= 0 || st[T.L[h.pl].st]) ? Object.assign(L, { a: a, h: h }) : null; }).filter(Boolean);
  };
  // { t: "Pepper: day 3", sub: what the town is doing about it, at: where it is }.
  W.lostLine = (L, now) => {
    const T = ST.T, x = T.ei[L.ev] ? T.ei[L.ev].x : {}, snap = ST.snapshot(now), n = T.live.filter((i) => snap.where[i] && snap.where[i].act === 'looking for ' + L.a.n).length, board = T.L.some((l) => (l.k === 'grocery' || l.k === 'feed') && l.biz && !l.biz.closed);
    return { t: L.a.n + ': ' + (L.d ? 'day ' + L.d : 'gone tonight'), sub: 'The ' + ST.hhName(L.h) + ' dog has been out ' + (OUTW[x.why] || 'a while') + '. ' + (n ? numw(n) + (n === 1 ? ' kid is' : ' kids are') + ' out looking right now.' : !L.d ? 'They are out on ' + T.L[L.h.pl].st + ' with flashlights.' : board ? 'There’s a poster on the board at the store.' : 'There’s a poster on every pole on ' + T.L[L.h.pl].st + '.'), at: W.lostAt(L.a, L) };
  };
  // The vet is on the way: "Doc Larsen comes on Tuesday", or ''.
  W.vetDue = (a) => { const T = ST.T, t = (T.todo || []).find((x) => x.k === 'vet' && x.a === a.i && x.d >= T.day); if (!t || a.d || a.hh < 0) return ''; const s = ST.vetShop(), dw = t.d === T.day ? 'today' : ['on Sunday', 'on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday', 'on Saturday'][ST.ymd(t.d).dow]; return s ? 'The vet sees ' + ST.apro(a, 'him') + ' ' + dw : t.leg ? 'They drive ' + ST.apro(a, 'him') + ' to the vet in Milford ' + dw : 'Doc ' + ST.vetDoc(t.d) + ' comes over from Milford ' + dw; };
  W.animalNow = (a) => {
    const T = ST.T, f = P(ST.favOf(a)), He = ST.apro(a, 'He'), L = W.lostNow(a), vd = L ? '' : W.vetDue(a);
    if (L) return L.d ? 'Lost. ' + He + ' has been gone ' + (L.d === 1 ? 'a day' : ST.numS(L.d) + ' days') : 'Lost. ' + He + ' got out tonight';
    if (a.d) return 'Died in ' + ST.MONTHS[ST.ymd(a.d).m] + ' ' + ST.year(a.d) + ', ' + (ST.animalAge(a) < 1 ? 'not a year old' : 'at ' + ST.animalAge(a));
    if (a.sh) { const n = Math.max(0, T.day - a.sh[0]); return 'At the shelter in Milford, ' + (n < 1 ? 'since today' : n === 1 ? 'a day now' : n + ' days now'); }
    if (a.hh === -3) return 'Went to the shelter in Milford in ' + ST.year(a.gd);
    if (a.hh === -2 && a.hx.length && a.hx[a.hx.length - 1][0] === -2) return 'Went home from the shelter with a family in Milford in ' + ST.year(a.gd);
    if (a.i === T.tdog) return 'The town dog. Nobody owns ' + ST.apro(a, 'him') + ', and everybody feeds ' + ST.apro(a, 'him');
    if (a.hh === -2) return a.k === 'horse' ? 'Sold in ' + ST.year(a.gd) : a.w === 'loose' ? 'Moved on in ' + ST.year(a.gd) : 'Left town in ' + ST.year(a.gd);
    if (a.col >= 0) return 'One of the cats out behind ' + ST.plName(T.L[a.col]) + '. ' + He + ' belongs to nobody';
    if (a.hh === -1) return a.k === 'dog' ? 'A stray. ' + He + ' sleeps ' + ['behind the diner', 'under the loading dock at the mill', 'down by the creek bridge', 'in the shed behind the church'][Math.floor(ST.hashK(T.seed, a.uid, 'den') * 4)] : 'A stray cat, seen around the back of Main St';
    if (a.fx.fl) return (a.fx.il ? a.n + ' is sick' : a.n + ' is slowing down') + '. ' + (vd || He + ' may not have long'); if (vd) return a.n + ' has a bad leg. ' + vd;
    if (a.pn && f) return He + '’s waiting for ' + f.fn + (f.d ? ', who died' : f.jail ? ', who is in jail' : ', who isn’t home anymore');
    { const r = a.lt && a.hh >= 0 ? a.lt[a.lt.length - 1] : null, d = r ? T.day - r[0] : 0; if (r && r[3] > 0 && d < 200) return d < 50 ? 'Nursing ' + ST.numS(r[3]) + ' ' + ST.PUPS(a.k, r[3]) : cap(ST.numS(r[3])) + ' of ' + ST.apro(a, 'his') + ' ' + ST.PUPS(a.k, 2) + (r[3] === 1 ? ' needs' : ' need') + ' a home'; }
    if (T.day - a.b < 300) return 'Still a ' + ST.animalKind(a) + ', and into everything';
    return f ? f.fn + (a.k === 'horse' ? '’s horse, really' : '’s shadow around the house') : '';
  };
  // ---- a dog's page you can follow, tricks and the habit it never lost (S13-B, D44, D48) ----
  // The animals the player follows (T.fa), and whether an event is about one of them.
  W.folAnimals = () => (ST.T.fa || []).map((i) => ST.animal(i)).filter(Boolean);
  W.anEv = (e) => !!(e && e.x && e.x.an != null && (ST.T.fa || []).indexOf(e.x.an) >= 0);
  // ---- a shop you can follow (S14-C, D61) ----
  // The shops the player follows (T.fp). W.shopEv: something at one of them that is about the shop, or its owner's death.
  const SHOPK = { robbery: 1, latepay: 1, barrule: 1, handover: 1, lastpayment: 1, eqfail: 1, inspected: 1, tornout: 1, tabcalled: 1, soldout: 1, saidorder: 1, notthesame: 1, lostsupplier: 1, closedfor: 1, caughtdrawer: 1, drawershort: 1, accused: 1, tooknothing: 1, burglary: 1, theft: 1, fire: 1, embezzle: 1, closed: 1, tookover: 1, expand: 1, laidoff: 1, fined: 1, emptyseat: 1, photo: 1, usual: 1 };
  // ---- money in the pocket (S20-A, D11, D90) ----
  // Pocket cash today, and the coffee can: { pk, can: { t, sub, ev } }, or null for a child, somebody away, or a town not played yet.
  W.pocket = (p) => {
    const T = ST.T; if (T.pds === undefined || p.d || p.aw || p.jail || T.day - p.b < 6574) return null; const h = p.hh >= 0 ? T.H[p.hh] : null; if (!h) return null;
    const s = p.sp >= 0 && !p.sep ? P(p.sp) : null, e = p.can > 0 && p.why.can > 0 ? T.ei[p.why.can] : null, he = ST.pro(p, 'He');
    const OTH = { retired: 'Lives on savings and a retirement check once a month', commute: 'Paid in Milford, every Friday', home: 'Takes it out of the household money', jobless: 'Out of work, so it comes out of the household money' };
    const HOW = { w: 'Paid every Friday', b: 'Paid every other Friday', m: 'Paid at the end of the month' };
    return { pk: p.pk > 0 ? ST.cash(p.pk, T.day) : 'Nothing', short: p.ps > 0 && T.day >= p.ps && T.day < p.ps + 7, how: p.job && p.job.role !== 'owner' && T.L[p.job.pl] ? HOW[ST.payHow(T.L[p.job.pl].k)] : p.job ? 'Takes home what the shop leaves at the end of the month' : OTH[p.st] || '',
      can: p.can > 0 ? { t: he + ' keeps ' + ST.cash(p.can, T.day) + ' in a coffee can ' + ST.canAt(h.truck && h.own) + '.', sub: s ? first(s) + ' doesn’t know.' : '', ev: e ? e.i : -1 } : null };
  };
  // ---- who does what, and what's for supper (S21-A, D86, D87) ----
  // Why somebody has a chore, from the event that gave it to them: "Carol’s hip", "the divorce"; or '' (then the year is said).
  const choreSince = (p, r) => {
    const e = r[2] > 0 ? ST.T.ei[r[2]] : null; if (!e) return ''; const o = P(e.w[0]), n = o ? o.fn : '';
    if (e.k === 'birth') return o === p ? ST.pro(p, 'he') + ' was old enough' : n + ' was born';
    if (e.k === 'death' || e.k === 'diedaway') return n + ' died'; if (e.k === 'divorce') return 'the divorce'; if (e.k === 'separated') return 'the two of them split up';
    if (e.k === 'chorefight') return o === p ? P(e.w[1]).fn + ' was asked and didn’t' : n + ' had it out with ' + ST.pro(p, 'him'); { const j = o && (o.inj || []).find((x) => x.indexOf(e.i, 1) > 0); if (j) return n + ' hurt ' + ST.pro(o, 'his') + ' ' + j[0]; } if (/^(fell|checked)$/.test(e.k)) return n + '’s fall'; if (/^(injured|hurt|crash|farmhurt|huntaccident)$/.test(e.k)) return n + ' got hurt';
    if (e.k === 'fading') return n + '’s memory started to go'; if (e.k === 'diagnosed' || (o && o.ill && o.ill.ev === e.i)) return n + ' got sick'; if (/^(left|college|enlisted|movedout|ranoff)$/.test(e.k)) return n + ' left'; return '';
  };
  const HOWDONE = [
    ['{He} puts too much salt in it. {s} hasn’t told {him}.', 'Everything {He} makes tastes of onion. {s} eats it.', '{s} eats a sandwich at noon so {his} suppers go down easier.', '{He} has never once followed a recipe. {s} noticed years ago.', '{s} feeds some of it to the dog.'],
    ['{He} still puts the bowls in wrong. {s} moves them after {he} goes to bed.', '{He} leaves the big pan to soak. {s} washes it.', '{He} has broken three of the good glasses. {s} has counted.', '{s} washes the forks again when nobody is looking.', '{He} thinks nobody saw what happened to the blue plate. {s} did.'],
    ['{He} has turned two of {s}’s shirts pink. {s} hasn’t told {him}.', '{He} shrank {s}’s good sweater. {s} says it was always small.', '{s} folds the towels over again.', '{He} has lost eleven socks since spring. {s} keeps the single ones in a drawer.']
  ];
  // Why it had come to a fight about the dishes, when what tipped it was somebody hurt, sick or gone.
  W.choreWhy = (e) => { const c = (e.c || []).map((i) => ST.T.ei[i]).filter(Boolean)[0], p = P(e.w[0]), w = c && p && c.k !== 'chorefight' ? choreSince(p, [0, 0, c.i]) : ''; return w ? p.fn + ' has done most of it since ' + w + '.' : ''; };
  const careOf1 = (p) => { const e = p.why.caring != null ? ST.T.ei[p.why.caring] : null; return e && P(e.w[0]) ? P(e.w[0]).fn : 'family'; };
  // Everything one person does in the house: [{ t, sub, ev }], what changed hands for a reason first; and what the other one
  // hasn't said about how it is done (sec), Only you know. Null in a home where one grown-up does it all.
  W.chores = (p) => {
    const T = ST.T, h = p.hh >= 0 && !p.d && !p.aw ? T.H[p.hh] : null, C = h && h.ch; if (!C) return null; const out = [], plain = [], by = {}, cd = ST.D.CHORES;
    for (let k = 0; k < C.length; k++) {
      const r = C[k]; if (!r || r[0] !== p.id || ST.choreOf(h, k) !== p) continue; const w = choreSince(p, r), n = cd[k][1].replace('{n}', k === 6 ? careOf1(p) : '');
      if (k === 6) out.push({ t: 'Looks after ' + careOf1(p), sub: 'Since ' + ST.year(r[1]), ev: r[2] }); else if (w) { if (by[r[2]]) by[r[2]].n.push(n); else out.push(by[r[2]] = { n: [n], w: w, sub: '', ev: r[2] }); } else if (k === 5) out.push({ t: 'Feeds the animals', sub: '', ev: -1 }); else plain.push(cd[k][0]);
    }
    // (Everything that changed hands for the same reason, in one line.)
    out.forEach((o) => { if (!o.n) return; const d = o.n.filter((x) => /^done /.test(x)).map((x) => x.slice(5)), L = (d.length ? ['done ' + ST.list(d)] : []).concat(o.n.filter((x) => !/^done /.test(x))); o.t = 'Has ' + ST.list(L) + ' since ' + o.w; });
    if (plain.length) out.push({ t: 'Does ' + ST.list(plain), sub: '', ev: -1 }); if (!out.length && (T.day - p.b < 6575 || p.ill || p.jail)) return null; if (!out.length) return { rows: [{ t: 'Doesn’t do much around the house', sub: '', ev: -1 }], sec: null };
    // How the one who took it on late still does it, and nobody has said.
    let sec = null; const s = p.sp >= 0 && !p.sep ? P(p.sp) : null; if (s && s.hh === p.hh && p.sex === 'm') for (let k = 0; k < 3 && !sec; k++) if (C[k] && C[k][0] === p.id && ST.hash(p.id, s.id, k, 21) < 0.16) { const L = HOWDONE[k]; sec = L[Math.floor(ST.hash(s.id, p.id, k, 22) * L.length)].replace(/\{He\}/g, ST.pro(p, 'He')).replace(/\{he\}/g, ST.pro(p, 'he')).replace(/\{his\}/g, ST.pro(p, 'his')).replace(/\{s\}/g, s.fn).replace(/\{him\}/g, ST.pro(p, 'him')); }
    return { rows: out, sec: sec };
  };
  // The whole house: [{ k, n: the job, p, y, ev }], and the split when it is not a fair one: { t, ev }.
  W.whoDoes = (h) => {
    const T = ST.T; if (!h.ch) return null; const L = []; h.ch.forEach((r, k) => { const p = r ? ST.choreOf(h, k) : null; if (p) L.push({ k: k, n: cap(ST.D.CHORES[k][0].replace('{n}', careOf1(p))), p: p, y: r[0] === p.id ? ST.year(r[1]) : 0, w: r[0] === p.id ? choreSince(p, r) : '', ev: r[0] === p.id && T.ei[r[2]] ? r[2] : -1 }); });
    const u = h.unf, a = u ? P(u[0]) : null, b = u ? P(u[1]) : null, n = u ? h.ch.filter((r) => r && r[0] === u[0]).length : 0, y = u ? Math.floor((T.day - u[2]) / 365.25) : 0;
    return { rows: L, un: a && b && y >= 1 ? { t: a.fn + ' does ' + numw(n).toLowerCase() + ' of these. ' + b.fn + (a.job || a.st === 'commute' ? ' works the same hours.' : ' is home all day too.') + ' It has been that way for ' + (y === 1 ? 'a year' : numw(y).toLowerCase() + ' years') + '.', ev: T.ei[u[3]] ? u[3] : -1 } : null };
  };
  // The dishes a home is known for: [{ n, sub, ev }], and up to two that stopped with somebody in the family.
  W.dishes = (h) => {
    const T = ST.T, ck = ST.cookOf(h), L = (h.dish || []).map((r) => ({ n: cap(ST.dishName(r[0], r[1], h)), sub: r[3] && T.ei[r[3]] ? P(T.ei[r[3]].w[0]).fn + ' got it right in ' + ST.year(T.ei[r[3]].d) : 'On this table since ' + r[2], ev: r[3] && T.ei[r[3]] ? r[3] : -1 }));
    const up = {}; h.m.forEach((i) => P(i).pa.forEach((a) => { if (a >= 0 && P(a)) { up[a] = 1; P(a).pa.forEach((g) => { if (g >= 0) up[g] = 1; }); } }));
    const lost = (T.dsh || []).filter((r) => (up[r[1]] || up[r[4]] || h.m.some((i) => P(i).wid === r[4])) && T.ei[r[2]]).slice(-2).map((r) => ({ n: cap(ST.dishName(r[0], r[1], h)), sub: 'Nobody has made it right since ' + r[3], ev: r[2] }));
    return { cook: ck, rows: L, lost: lost };
  };
  // What people brought to a funeral, for the few years the tables are still the same: [{ p, n }], six at most, whoever knew them best first.
  W.funeralFood = (e) => {
    const T = ST.T, d = P(e.w[0]); if (T.day - e.d > 1100 || !T.H.some((h) => h.dish)) return []; const pb = (e.x && e.x.pb) || [], y = ST.year(e.d), n = Math.min(6, Math.round(((e.x && e.x.n) || 0) / 12)), L = [];
    T.H.forEach((h) => { if (h.gone || !h.m.length || !h.dish || h.i === d.hh0) return; const p = ST.cookOf(h), r = h.dish.filter((q) => q[2] <= y); if (!p || !r.length || (p.arr != null && p.arr > e.d) || e.d - p.b < 6575) return; let v = ST.hash(h.i, e.i, 86); h.m.forEach((i) => { if (pb.indexOf(i) >= 0) v += 2; if (ST.kin(P(i), d)) v += 1; }); L.push([v, p, r[Math.floor(ST.hash(e.i, h.i, 21) * r.length)], h]); });
    return L.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id).slice(0, n).map((x) => ({ p: x[1], n: cap(ST.dishName(x[2][0], x[2][1], x[3])) }));
  };
  // ---- things with a past (S20-B, D89) ----
  W.thingFrom = (t) => { const n = t.hist.length; return n > 1 ? t.hist[n - 2][0] : undefined; };
  W.thingName = (t) => cap(ST.thingW({ tk: t.k, fr: W.thingFrom(t) }, t.own));
  // The names of a list of things, no two the same: whose it was first, else the year, tells two alike apart.
  W.thingNames = (L, f) => {
    const N = L.map(f || W.thingName), n = {}; N.forEach((x) => { n[x] = (n[x] || 0) + 1; }); const first = (t) => ST.full(P(t.hist[0][0]));
    return N.map((x, i) => { if (n[x] < 2) return x; const same = L.filter((t, j) => N[j] === x), a = first(L[i]), one = same.filter((t) => first(t) === a).length < 2; return x + (one ? ' (first ' + a + '’s)' : ' (' + ST.year(L[i].hist[0][1]) + ')'); });
  };
  // How somebody came by it, for one row of t.hist (n), in a few words with the year.
  W.thingHow = (t, n) => {
    const r = t.hist[n], y = r[1] > 0 ? ST.year(r[1]) : '', q = n > 0 ? P(t.hist[n - 1][0]) : null, f = q ? ST.full(q) : '', b = t.by >= 0 && P(t.by) ? ST.full(P(t.by)) : '';
    switch (r[2]) {
      case 1: return (t.k === 'quilt' ? (b ? 'Made by ' + b + ' for the wedding' : 'Made for the wedding') : t.k === 'gwatch' ? 'For the years at work' : b ? 'From ' + b + ', for a first deer' : 'For a first deer') + ', ' + y;
      case 2: return 'Left by ' + f + ', ' + y; case 3: return 'Bought at ' + f + '’s estate sale, ' + y; case 4: return f + '’s, until ' + y; case 5: return 'Given by ' + f + ', ' + y; case 6: return 'Bought from ' + f + ', ' + y;
      case 7: return 'Found in the basement, ' + y; case 8: return 'Borrowed from ' + f + ' and never given back, ' + y; default: return 'In the family since ' + y;
    }
  };
  // What a person has: [{ t, name, how }], and what is in the pawn shop for the moment, which nobody else knows.
  W.things = (p) => (ST.T.thg || []).filter((t) => t.own === p.id && !t.at).map((t) => ({ t: t, name: W.thingName(t), how: W.thingHow(t, t.hist.length - 1) }));
  W.pawnW = (t) => { const c = ST.ymd(t.at[1]); return 'Pawned ' + ST.thingW({ tk: t.k, fr: W.thingFrom(t) }, t.own) + ' for ' + ST.cash(t.at[3], ST.T.day) + '. ' + ST.pro(P(t.own), 'He') + ' has until ' + (c.m === 11 && c.d > 10 && c.d < 26 ? 'Christmas' : ST.dateStr(t.at[1]).split(',')[0]) + ' to get it back.'; };
  // Where a thing is now.
  const GONEW = { pawn: 'Never bought back from the pawn shop', dealer: 'Sold to a dealer from Milford', fire: 'Lost in a fire', storm: 'Lost in a storm', sale: 'Went to a dealer after the estate sale', nobody: 'Nobody left to keep it' };
  W.thingNow = (t) => { const o = P(t.own), a = t.at; return !a ? (o.d ? 'Waiting for the estate sale' : 'With ' + ST.full(o) + (o.aw ? ', who moved away' : '')) : a[0] === 'p' ? 'In the pawn shop in Milford' : a[0] === 's' ? 'Stolen in ' + ST.year(a[1]) : a[0] === 'l' ? 'In the basement of an empty house' : a[0] === 'b' ? 'Lent to ' + ST.full(P(a[3])) + ' in ' + ST.year(a[1]) : (GONEW[a[3]] || 'Gone') + ', ' + ST.year(a[1]); };
  // ---- plans and things lent (S23-A, D13, D23) ----
  // W.plan(p): { title, line ("3 of 5: the loan"), sec, since, ev, rows: [{ t, st: 'done', 'now' or 'later', sub, ev }] } or null. A plan to leave
  // town is known only to them until they tell somebody.
  W.plan = (p) => {
    const pl = p && p.plan, T = ST.T; if (!pl || p.d || p.aw) return null; const i = ST.planAt(pl), g = ST.planGoal(pl, p); if (i < 0) return null;
    const rows = pl.steps.map((s, j) => { const e = T.ei[s[3]], o = s[2] >= 0 ? P(s[2]) : null, n = -Math.min(0, s[1]); return { t: cap(ST.planStepW(s[0])), st: s[1] === 1 ? 'done' : j === i ? 'now' : 'later', sub: s[1] === 1 ? (s[4] ? 'Done, ' + ST.MONTHS[ST.ymd(s[4]).m] + ' ' + ST.year(s[4]) : 'Done') + (o ? ', with ' + ST.full(o) : '') : j === i ? (n ? 'Held up' + (o ? ' by ' + ST.full(o) : '') + ' in ' + ST.MONTHS[ST.ymd(s[4]).m] + '. Will try once more' : 'This is where it stands') : '', ev: e ? e.i : -1 }; });
    return { title: cap(g), line: (i + 1) + ' of ' + pl.steps.length + ': ' + ST.planStepW(pl.steps[i][0]), sec: pl.k === 'leave' && pl.steps[2][1] !== 1, since: pl.since, ev: T.ei[pl.ev] && !(T.ei[pl.ev].x && T.ei[pl.ev].x.s) ? pl.ev : -1, rows: rows };
  };
  // W.lent(p): { got: what they have that isn't theirs, out: what of theirs is out }, each [{ t, sub, id, hid, late, th }]. hid: where it really is.
  const HIDE = ['behind {his} mower', 'in the basement, under a tarp', 'at the back of the hall closet', 'leaning on the far side of the house', 'under the back steps', 'in the shed, behind the paint cans'], HIDEK = ['in the cupboard over the stove', 'on top of the refrigerator', 'in the bottom cupboard, with something in it', 'in the box for the church sale'];
  const mosW = (n) => (n < 2 ? 'a month' : n < 24 ? W.lcNum(n) + ' months' : W.lcNum(Math.round(n / 12)) + ' years');
  W.lent = (p) => {
    const T = ST.T, out = { got: [], out: [] }; (T.lent || []).forEach((r) => {
      if (r[0] !== p.id && r[1] !== p.id) return; const me = r[1] === p.id, o = P(me ? r[0] : r[1]), b = P(r[1]), n = T.day - r[3], late = n > r[4], c = typeof r[2] === 'number' ? 'thing' : r[2], w = c === 'cash' ? ST.cash(20, T.day) : ST.lentW(c, r[2]), mo = Math.max(1, Math.round(n / 30.4)), K = c === 'dish' || c === 'roaster' || c === 'punch' ? HIDEK : HIDE;
      out[me ? 'got' : 'out'].push({ id: o.id, ev: T.ei[r[5]] && !(T.ei[r[5]].x && T.ei[r[5]].x.s) ? r[5] : -1, th: c === 'thing' ? r[2] : -1, late: late, t: me ? (c === 'cash' ? w + ' from ' + ST.full(o) : ST.full(o) + '’s ' + w) : c === 'cash' ? w + ' to ' + ST.full(o) : 'A ' + w + ', to ' + ST.full(o), sub: 'Since ' + ST.MONTHS[ST.ymd(r[3]).m] + ' ' + ST.year(r[3]) + (late ? '. It should have been back by now' : ''), hid: late && c !== 'cash' ? 'It is ' + K[Math.floor(ST.hash(r[0], r[1], r[3]) * K.length)].replace('{his}', ST.pro(b, 'his')) + '. ' + cap(mosW(mo)) + '.' : '' });
    }); return out;
  };
  // ---- cars and trucks (S20-C, D88) ----
  const markW = (m) => ' with ' + ST.D.VMARK[m[0]].replace('{c}', ST.D.COLORS[m[1]]);
  W.vehName = (v) => { const m = ST.vehMark(v, ST.year(ST.T.day)); return 'The ' + ST.yrMk(v) + (m ? markW(m) : ''); };
  const behind = (l) => (l && l.hh.length ? 'behind the ' + ST.hhName(ST.T.H[l.hh[0]]) + ' place' : 'behind an empty house' + (l ? ' on ' + l.st : ''));
  // Where it is now, and since when.
  W.vehNow = (v) => {
    const a = v.at, y = a ? ST.year(a[1]) : 0, o = v.own[v.own.length - 1], h = ST.T.H[o[0]];
    if (!a) { const r = ST.inBay(v); if (r) return 'In a bay at the garage, waiting on ' + ST.partW(r[2]); }
    if (!a) return h.truck2 && h.truck2.v === v.i && P(h.truck2.who) ? ST.full(P(h.truck2.who)) + ' drives it' : 'In the driveway at the ' + ST.hhName(h) + ' place';
    return a[0] === 'b' ? 'On blocks ' + behind(ST.T.L[a[2]]) + ' since ' + y : a[0] === 'd' ? 'Finished in the demolition derby in ' + y : a[0] === 'a' ? 'Left town with its owners in ' + y : a[0] === 't' ? 'Sold out of town in ' + y : a[0] === 'k' ? 'In a relative’s yard until the house is fixed' : 'Hauled off to the scrapyard in ' + y;
  };
  W.vehRun = (v) => (v.at ? '' : v.c < 25 ? 'On its last legs' : v.c < 55 ? 'Rough but running' : 'Runs fine');
  // What happened to it: one row of v.wr. (Rolled: a bad one at a bend or a bridge, by its number.)
  const WRW = [(r, v) => (ST.hash(v.i, r[1], 3) < 0.4 ? 'Rolled ' : 'Wrecked ') + ST.spotAt(r[3]), (r) => 'Ran into ' + r[3], () => 'Caught out in the hail', (r) => 'Broke an axle in the pothole on ' + r[3]];
  W.vehHits = (v) => v.wr.map((r) => ({ t: WRW[r[2]](r, v), y: ST.year(r[1]), ev: ST.T.ei[r[0]] ? r[0] : -1 }));
  const OWNW = [(r) => 'Had it already in ' + ST.year(r[1]), (r, v) => (v.y >= ST.year(r[1]) ? 'Bought it new, ' : 'Bought it nearly new, ') + ST.year(r[1]), (r) => 'Bought it used in Milford, ' + ST.year(r[1]), (r, v, n) => 'Bought it from ' + from5(r, v, n) + ', ' + ST.year(r[1]), (r, v, n) => 'Handed down by ' + from5(r, v, n) + ', ' + ST.year(r[1]), (r) => 'Bought it at ' + from5(r) + '’s estate sale, ' + ST.year(r[1]), (r) => (r[3] === r[4] || !P(r[4]) ? 'Brought it along when they moved in together, ' : 'Shared it once ' + P(r[4]).fn + ' moved in, ') + ST.year(r[1]), (r) => 'Took it along, ' + ST.year(r[1])];
  // Who it came from. When that is not the name above it in the list, who they were to that one: "Carol Gorman, William’s widow".
  const from5 = (r, v, n) => {
    const a = P(r[4]), b = v && n > 0 && !(n === 1 && v.own.length > 5) ? P(v.own[n - 1][3]) : null; if (!a) return 'somebody in town'; if (!b || b === a) return ST.full(a);
    const k = ST.kin(b, a), g = a.sex === 'f', w = a.wid === b.id || b.wid0 === a.id ? (g ? 'widow' : 'widower') : k === 'spouse' ? (g ? 'wife' : 'husband') : k === 'parent' ? (g ? 'mother' : 'father') : k === 'child' ? (g ? 'daughter' : 'son') : k === 'sibling' ? (g ? 'sister' : 'brother') : k === 'grandchild' ? (g ? 'granddaughter' : 'grandson') : k === 'grandparent' ? (g ? 'grandmother' : 'grandfather') : '';
    return ST.full(a) + (w ? ', ' + b.fn + '’s ' + w : ', of the same house as ' + b.fn);
  };
  W.vehOwner = (v, n) => OWNW[v.own[n][2]](v.own[n], v, n);
  // The first name in the list is not the first owner of one that came used, nearly new, or already old.
  W.vehUsed = (v) => { const r = v.own[0], y = ST.year(r[1]); return r[2] === 2 || (r[2] === 1 && v.y < y) || (r[2] === 0 && y - v.y > 3); };
  // How many people it has gone through: everybody named in the list, and one more when it was used before it came here.
  W.vehOwners = (v) => { const s = {}; let n = 0; v.own.forEach((r) => { if (!s[r[3]]) { s[r[3]] = 1; n++; } }); return n + (W.vehUsed(v) ? 1 : 0); };
  // The whole of it in one line: "The ’79 Ford with the green door: four owners, rolled at the bridge in 1994, on blocks behind the Tibbs place since 2006."
  W.vehSum = (v) => { const n = W.vehOwners(v), L = W.vehHits(v), w = L.filter((x, i) => v.wr[i][2] === 0).pop() || L.filter((x, i) => v.wr[i][2] === 1).pop() || L[L.length - 1], lo = (t) => t.replace(/^./, (c) => c.toLowerCase()), now = W.vehNow(v), t2 = v.at ? null : ST.T.H[v.own[v.own.length - 1][0]].truck2, o2 = t2 && t2.v === v.i ? P(t2.who) : null; return W.vehName(v) + ': ' + (v.own.length > 5 || W.vehUsed(v) ? 'at least ' : '') + numw(n).toLowerCase() + (n === 1 ? ' owner' : ' owners') + (w ? ', ' + lo(w.t) + ' in ' + w.y : '') + ', ' + (o2 ? ST.full(o2) + '’s now' : lo(now)) + '.'; };
  // The births written in a family Bible: the children of everybody who has had it, oldest first.
  W.bibleBirths = (t) => { const s = {}, o = []; ST.heirHands(t).map((q) => q.id).concat(t.hist.map((r) => r[0])).forEach((i) => P(i).kids.forEach((k) => { if (!s[k] && P(k)) { s[k] = 1; o.push(P(k)); } })); return o.sort((a, b) => a.b - b.b || a.id - b.id); };
  // The short month's page: what was in the bank, what the bills came to, what else they could have done, and what it cost them.
  // ---------- the garden and the woods (S21-B, D94, D58; sim17.js and sim15.js) ----------
  // W.garden(l): the garden behind a house as it is now, from l.gdn: { t: a sentence or two, p: who keeps it, rows, ev: the frost
  // that got it }, or { asp } for the asparagus bed of somebody long gone. Null when there is neither.
  const ASPW = ['An asparagus bed comes up by itself every spring.', 'Asparagus still comes up along the back fence in April.', 'There is an asparagus bed out back that nobody here planted.', 'Every spring there is asparagus by the shed, and nobody does a thing for it.'];
  const GNOW = {
    bare: ['Nothing in the ground till spring.', 'It’s frozen hard out there.', 'The seed catalogs are on the kitchen table.', 'Last year’s bean poles are still standing.', 'Snow or mud, depending on the week.'],
    in: ['It’s planted.', 'The rows are in, and so are the weeds.', 'The peas are up.', 'There’s string on stakes and not much else yet.', 'The tomatoes are in, with a coffee can around each one.'],
    full: ['The beans are coming in faster than anybody can eat them.', 'The tomatoes are just turning.', 'It’s mostly zucchini.', 'The corn is over everybody’s head.', 'It needs weeding.', 'There are cucumbers under every leaf.'],
    picked: ['It’s picked, all but the squash.', 'The last tomatoes are on the windowsill.', 'What’s left is pumpkins.', 'The potatoes still have to come up.'],
    bed: ['It’s put to bed for the winter.', 'There’s straw over the beds.', 'The dead vines are pulled and burned.', 'The kale is still standing. Nobody wants it.']
  };
  const GSIZE = ['', 'A few rows', 'A good-sized garden', 'Half the yard'];
  W.garden = (l) => {
    const T = ST.T, c = ST.ymd(T.day), g = ST.gardenOf(l), a = l.asp && P(l.asp[0]) && !(g && g[0] === l.asp[0]) ? l.asp : null, out = { t: '', p: null, rows: [], ev: 0, asp: null };
    if (a) { const p = P(a[0]); out.asp = { p: p, t: ASPW[Math.floor(ST.hash(l.i, a[0], 95) * ASPW.length)] + ' ' + (p.d ? ST.full(p) + ' put it in, back when ' + ST.pro(p, 'he') + ' lived here.' : ST.full(p) + ' put it in and moved away.') }; }
    if (!g) return a ? out : null;
    const p = P(g[0]), on = g[3] === c.y, m = c.m, one = (k) => GNOW[k][Math.floor(ST.hash(l.i, g[0], c.y, 97) * GNOW[k].length)]; out.p = p;
    out.t = (l.k === 'farm' ? 'A big kitchen garden' : GSIZE[g[1]]) + ', kept by ' + p.fn + ' since ' + g[2] + '. ' + (!on || m < 3 ? (m < 3 ? one('bare') : m < 5 ? 'Not planted yet this year.' : 'Nothing went in this year.') : one(m > 9 ? 'bed' : m > 7 ? 'picked' : m > 5 ? 'full' : 'in'));
    if (on && g[4]) { if (g[4] & 1) out.rows.push('A late frost got the tomatoes this spring.'); if (g[4] & 2) out.rows.push('Deer have been in it this summer.'); if (g[4] & 4) out.rows.push('Raccoons got the sweet corn.'); }
    out.ev = on && g[4] & 1 && g[5] > 0 && T.ei[g[5]] ? g[5] : 0;
    const w = []; Object.keys(T.fy || {}).forEach((y) => { if (((T.fy[y] || {}).ribbons || []).some((r) => r[0] === p.id && r[1] === 'garden')) w.push(+y); }); if (w.length) out.rows.push('Won the vegetable ribbon at the fair ' + (w.length > 3 ? numw(w.length).toLowerCase() + ' times, the last in ' + w[w.length - 1] : 'in ' + ST.list(w.map(String))) + '.');
    return out;
  };
  // The jars a household has on the shelf, in words, or ''.
  W.jars = (h) => { const n = h.jar || 0, m = ST.ymd(ST.T.day).m; return !n ? '' : (n === 1 ? 'One jar' : n + ' jars') + (m > 9 || m < 4 ? (n >= ST.JARFULL ? ', enough to get through the winter' : ', going fast') : ', put up for winter'); };
  // W.woods(): how the deer, the coyotes, the raccoons and the fish are doing, and what is told about the big buck.
  W.woods = () => {
    const T = ST.T; if (T.deer === undefined) return null; const x = T.deer / 400, b = T.buck, f = ST.fishN(T), y = ST.year(T.day), sts = [];
    T.L.forEach((l) => { if (l.k === 'home' && l.st && l.hh.length && sts.indexOf(l.st) < 0 && ST.coonSt(T, l.st, y)) sts.push(l.st); });
    const o = { deer: T.deer, dw: x > 1.25 ? 'more than there have been in years' : x > 1.08 ? 'a few more than usual' : x < 0.6 ? 'hardly any left' : x < 0.88 ? 'fewer than usual' : 'about the usual', coy: T.coy, fish: f > 80 ? 'Plenty' : f > 55 ? 'Some' : f > 25 ? 'Not many' : 'Hardly any', fsub: f > 55 ? '' : f > 25 ? 'The mill’s water does them no good' : 'Nobody eats what they catch', sts: sts.sort(), buck: null };
    if (b) {
      const n = ST.buckName(b[0], true), age = (b[3] ? ST.year(b[3]) : y) - b[1], ev = b[4] > 0 && T.ei[b[4]] ? b[4] : 0, end = b[3] ? T.E.filter((e) => e.k === 'bigbuck' && e.d === b[3] && e.x.e).pop() : null, q = b[5] >= 0 ? P(b[5]) : null;
      o.buck = { n: n, ev: end ? end.i : ev, by: q, t: b[3] ? (q ? 'Shot in ' + ST.year(b[3]) + ' by ' + ST.fullS(q) + ' About ' + numw(age).toLowerCase() + ' years old, by the teeth.' : 'He died of old age in ' + ST.year(b[3]) + '. Nobody ever got him.') : ev ? 'About ' + numw(age).toLowerCase() + ' years old, and seen ' + (b[2] > 20 ? 'more times than anybody can count' : numw(b[2]).toLowerCase() + ' times') + ' from deer camp. Nobody’s got him.' : 'Somebody says there’s a big one up on the ridge this year.', said: [] };
      if (!ev && !b[3]) o.buck.n = 'A big buck';
      else if (!b[3]) T.live.map(P).filter((p) => p.hb && p.hb.hunt > 14 && ST.age(p, T.day) > 17 && ST.here(p)).map((p) => [ST.hash(p.id, b[0], b[1]), p]).sort((r, s) => r[0] - s[0] || r[1].id - s[1].id).slice(0, 3).forEach((r, i) => { const L = BUCKSAY, k = Math.floor(ST.hash(b[0], b[1], 90) * L.length); /* (one place to start for the whole card, so no two say the same) */ o.buck.said.push({ p: r[1], t: L[(k + i) % L.length] }); });
    }
    return o;
  };
  const BUCKSAY = ['I had him in the scope, and I sneezed.', 'He stood in my yard and ate my beans, and I had nothing but a rake.', 'Fourteen points. Maybe sixteen. I wasn’t counting, I was shaking.', 'He knows what day the season opens. I swear he does.', 'I followed his tracks three hours, right back to my own truck.', 'He looked at me like I owed him money.'];
  W.SHORTW = { pawn: 'pawn something', sell: 'sell something', doctor: 'skip the doctor', kin: 'borrow from family', tab: 'put it on the book', overtime: 'take extra shifts at the mill', job2: 'take a second job', less: 'live on less', jars: 'eat out of the jars on the shelf' };
  W.SHORTCOST = { pawn: 'There is a day to have it back by.', sell: 'They will see it at somebody else’s house.', doctor: 'What the doctor doesn’t see gets worse.', kin: 'Now there is a debt in the family.', tab: 'The groceries still have to be paid for.', overtime: 'The money is real. So is the lost sleep.', job2: 'Two jobs, and hardly home.', can: 'Nobody at home asked where the money came from.', less: 'Nobody outside the house would know.', jars: 'By spring the shelf is empty.' };
  W.shortRows = (e) => { const x = e.x, L = (x.o || []).filter((k) => W.SHORTW[k]).map((k) => W.SHORTW[k]); const lf = x.sv - x.bl; return { bank: x.sv > 0 ? ST.cash(x.sv, e.d) : 'Nothing', bills: ST.cash(x.bl, e.d), left: lf > 0 ? 'Paying them all would have left ' + ST.cash(lf, e.d) + (lf > x.bl * 0.5 ? ', and nobody wanted to go below that.' : ' for everything else.') : '', other: L.length ? 'They could also ' + L.join(' or ') + '.' : '', cost: W.SHORTCOST[x.k] || '' }; };
  // What this Friday's pay comes to against what is in the till (S19-B, D75). y: ST.payroll.
  W.payLine = (y) => 'Payroll Friday is ' + ST.cash(y.need, ST.T.day) + ' and there’s ' + (y.cash > 0 ? ST.cash(y.cash, ST.T.day) : 'nothing') + (y.sup ? ' once the suppliers are paid' : '') + '.';
  // The building (S19-B, D69): each machine, how old it is and how it is doing: [{ n, y, t, bad, ev }]. Display only.
  W.building = (l) => {
    const T = ST.T, y = ST.year(T.day), b = l.biz; return (b && b.eq ? b.eq : []).map((r) => { const a = y - r[1], over = y - ST.eqDue(T, l, r), e = r[3] ? T.ei[r[3]] : null; return { k: r[0], n: cap(ST.D.EQ[r[0]][0]), y: r[1], bad: r[3] ? 2 : over >= 0 ? 1 : 0, ev: e ? e.i : -1, t: (r[3] ? (r[0] === 'sign' ? 'A letter is out' : 'Broken') + (e ? ' since ' + ST.year(e.d) : '') : a < 1 ? 'New this year' : a + (a === 1 ? ' year old' : ' years old')) + (!r[3] && r[2] ? ', patched in ' + r[2] : '') + (!r[3] && over >= 0 ? ', past its time' : '') }; });
  };
  // What the neon sign says with its dead letter, or null: { t, a, x, b: the parts round the dark letter, since }.
  W.signOf = (l) => { const s = l.biz && l.biz.sgn; if (!s || !/[A-Za-z]/.test(l.n[s[0]] || '')) return null; const N = l.n.toUpperCase(); return { t: (N.slice(0, s[0]) + ' ' + N.slice(s[0] + 1)).replace(/\s+/g, ' ').trim(), a: N.slice(0, s[0]), x: N[s[0]], b: N.slice(s[0] + 1), since: ST.year(s[1]) }; };
  // A line of what a wedding or a funeral ordered (S19-B, D72). e: the event, r: its row of x.ord.
  const DOWW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  W.ordLine = (e, r) => {
    const a = P(e.w[0]), b = P(e.w[1]), wd = e.k === 'wedding', br = wd && b && b.sex === 'f' && a.sex !== 'f' ? b : a, two = wd && b ? a.fn + ' and ' + b.fn + '’s wedding' : 'the wedding';
    if (r[1] === 'cake') return 'The cake for ' + two; if (r[1] === 'flowers') return 'Flowers for ' + (wd ? two : ST.full(a) + '’s funeral'); if (r[1] === 'rooms') return 'Rooms for family in from out of town'; if (r[1] === 'food') return 'Food for after ' + a.fn + '’s funeral';
    if (r[1] === 'hair') return 'Did ' + br.fn + '’s hair for the wedding';
    return 'Did ' + (a.ex.length || a.wid0 != null || a.sp >= 0 ? 'Mrs. ' + a.ln : ST.full(a)) + ' for the viewing' + (r[5] ? '. ' + DOWW[r[4]] + ' wash and set, same as every week since ' + r[5] : '');
  };
  W.canFollowShop = (l) => !!(l && l.biz && !l.biz.pub && !l.biz.closed);
  W.folShops = () => (ST.T.fp || []).map((i) => ST.T.L[i]).filter((l) => l && l.biz && !l.biz.pub);
  W.shopOf = (e) => { const T = ST.T, fp = T.fp; if (!fp || !fp.length || !e) return -1; if (SHOPK[e.k] && fp.indexOf(e.p) >= 0) return e.p; if (e.k === 'death') { const p = P(e.w[0]), l = p && p.st === 'work' && p.last && p.last.role === 'owner' ? p.last.pl : -1; /* (still the owner that day: one who retired or closed it is not) */ return l >= 0 && fp.indexOf(l) >= 0 ? l : -1; } return -1; };
  W.shopEv = (e) => W.shopOf(e) >= 0;
  // A stretch of days at a followed shop: { l, head, rows: [[words, amount]], evs, pose, up }. Sales by the day's shares of its
  // books (ST.Z.tillShare), against as many days before; what sold out, and on which day. n: how many days (7 or 30).
  const DAYW7 = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  W.shopWeek = (l, now, n, evs) => {
    const T = ST.T, nm = cap(ST.plName(l)), span = n > 7 ? 'this month' : 'this week', mine = (evs || []).filter((e) => W.shopOf(e) === l.i && e.m <= 2 && e.k !== 'death'); let a = 0, b = 0, op = 0;
    if (l.biz.closed) return { l: l, head: nm + ' ' + span + ': closed for good', rows: [['Closed', String(ST.year(l.biz.closed))]], evs: mine, pose: 'sad', up: 0 };
    if (ST.Z && ST.Z.tillShare) for (let i = 1; i <= n; i++) { const x = ST.Z.tillShare(T, l, now.day - i), y = ST.Z.tillShare(T, l, now.day - n - i); if (x > 0) { a += x; op++; } if (y > 0) b += y; }
    const r = a > 0 && b > 0 ? a / b : 1, up = r >= 1.12 ? 1 : r <= 0.88 ? -1 : 0, how = !op ? 'shut the whole ' + (n > 7 ? 'month' : 'week') : r >= 1.8 ? 'twice as busy' : r >= 1.4 ? 'up by half' : r >= 1.26 ? 'up a third' : r >= 1.12 ? 'up a little' : r > 0.88 ? 'about the same as ever' : r > 0.74 ? 'down a little' : r > 0.58 ? 'down a third' : 'down by half';
    const so = mine.filter((e) => e.k === 'soldout')[0], out = so ? 'out of ' + ST.goodOf(so.x.g)[1] + ' ' + (now.day - so.d < 7 ? DAYW7[ST.ymd(so.d).dow] : 'on ' + ST.MON[ST.ymd(so.d).m] + ' ' + ST.ymd(so.d).d) : '';
    const rows = op ? [['Took in', ST.cash(Math.round(a), now.day)], [n > 7 ? 'The month before' : 'The week before', b > 0 ? ST.cash(Math.round(b), now.day) : 'Nothing']] : []; rows.push(['Open', op === n ? 'Every day' : op + (op === 1 ? ' day' : ' days') + ' of ' + n]);
    const rg = W.regulars(l).length; if (rg) rows.push(['Regulars', String(rg)]);
    return { l: l, head: nm + ' ' + span + ': ' + how + (out ? ', ' + out : ''), rows: rows, evs: mine, pose: up < 0 || !op ? 'talk' : up > 0 ? 'cheer' : 'talk', up: up };
  };
  // Now, in a few words, for Today: "Open till 8 pm. 14 people in there."
  W.shopNow = (l, now) => {
    const T = ST.T; if (l.biz.closed) return 'Closed since ' + ST.year(l.biz.closed); const h = ST.hasHours(l) ? ST.shopHours(T, l, now.day) : null, n = (ST.snapshot(now).at[l.i] || []).length, inn = n ? (n === 1 ? 'One person' : cap(String(numw(n)).toLowerCase()) + ' people') + ' in there' : 'Nobody in there';
    if (!ST.hasHours(l)) return inn; if (h && h.shut && now.hour >= h.shut[0] && now.hour < h.shut[1]) return 'A note on the door'; if (!h) return 'Closed today';
    const till = h.c === 24 ? 'midnight' : ST.clock(h.c % 24); return ST.shopOpen(T, l, now.day, now.hour) ? 'Open till ' + till + ' · ' + inn : now.hour < h.o ? 'Opens at ' + ST.clock(h.o) : 'Shut for the night';
  };
  // What it knows and who taught it: "shake (Owen taught him) and sit (Ann taught him)".
  const TRICKW = { 1: 'sit', 2: 'shake', 4: 'bring in the paper', 8: 'bring the animals in', 16: 'tree a coon', 32: 'ride in the truck' };
  W.trickW = (bit) => TRICKW[bit];
  W.tricks = (a) => (a.tt || []).map((t) => TRICKW[t[0]] + (P(t[1]) ? ' (' + P(t[1]).fn + ' taught ' + ST.apro(a, 'him') + ')' : ''));
  // The one habit no dog ever loses. The noon whistle is the mill's, while there is one.
  W.habit = (a) => { const T = ST.T, k = ST.habitOf(a); return k === 'cars' ? 'chasing the mail truck' : k === 'howl' ? 'howling at the ' + (T.flags.millClosed ? 'church bell' : 'noon whistle') : k === 'dig' ? 'digging up the flower bed' : k === 'shoes' ? 'stealing shoes, always the left one' : ''; };
  // A dog kept on a chain (S18-A, D59): the same day, out in the yard.
  const CHAINW = { bed: ['asleep in the doghouse by the shed'], supper: ['at the end of the chain, waiting on supper'], rest: ['on the chain, lying in the shade of the shed'], idle: ['on the chain by the shed', 'on the chain by the shed, watching the street', 'asleep at the end of the chain'], window: ['at the end of the chain, watching the road for {n}'], with: ['out in the yard with {n}'] };
  // Why it changed homes, after "when" (S18-A, D54; the 4th word of a home in a.hx), or ''.
  const ANWHY = { divorce: 'its people divorced', apart: 'its people split up', death: 'its person died', jail: 'its person went to jail', home: 'its person moved into the nursing home', college: 'its person went off to college', service: 'its person joined the service', left: 'its people left town' };
  W.anWhy = (a, x) => (x[3] && ANWHY[x[3]] ? ANWHY[x[3]].replace('its', ST.apro(a, 'his')) : '');
  // Where it sleeps, by how people kept them that year: "On Owen’s bed", "On a chain by the shed", "By the back door".
  W.sleeps = (a) => {
    if (a.d || a.hh < 0) return ''; if (a.k === 'horse') return 'In the barn'; if (ST.chained(a)) return 'In a doghouse, on a chain by the shed';
    const f = P(ST.favOf(a)); return ST.inBed(a) && f && f.hh === a.hh && !f.aw && !f.d && ST.bondOf(a, f.id) > 30 ? 'On ' + f.fn + '’s bed' : ['By the back door', 'On the good chair', 'On the rug in the hall'][ST.Z ? Math.floor(ST.Z.h('bed', a.uid) * 3) : 0];
  };
  // A mother's litters, the last one first (S18-A, D52): { t: "March 1994: five pups", rows: [words], kids: [her young we have pages for], gone }.
  W.litters = (a) => (a.lt || []).slice().reverse().map((r) => {
    const T = ST.T, kids = T.A.filter((x) => x.ma === a.i && x.b === r[0]), here1 = kids.filter((x) => x.w === 'born').length, pen = kids.filter((x) => x.hx.length && x.hx[0][0] === -3), pad = pen.filter((x) => x.hx.length > 1 && x.hx[1][0] !== -3).length, out = kids.length - here1 - pen.length, pa = r[2] >= 0 ? ST.animal(r[2]) : null, rows = [], N = (n) => cap(ST.numS(n)), un = r[1] - r[3] - r[5] - r[6] - r[7] - (kids.length - pen.length); // (the ones at the shelter are in r[5] already)
    rows.push('Father: ' + (pa ? pa.n || 'a stray' : 'nobody knows')); if (here1) rows.push(N(here1) + ' stayed home'); if (out) rows.push(N(out) + ' went to ' + (out === 1 ? 'a home' : 'homes') + ' here in town'); if (un > 0) rows.push(N(un) + ' found ' + (un === 1 ? 'a home' : 'homes') + ' a while back'); if (r[5]) rows.push(N(r[5]) + ' went to the shelter in Milford' + (pad ? ', and ' + (pad === r[5] ? (pad === 1 ? 'found a home from there' : 'found homes from there') : ST.numS(pad) + ' found ' + (pad === 1 ? 'a home' : 'homes') + ' from there') : '')); if (r[6]) rows.push(N(r[6]) + ' went out of town, through an ad'); if (r[3]) rows.push(N(r[3]) + (T.day - r[0] < 50 ? ' too young to leave ' + ST.apro(a, 'him') : ' still looking for a home'));
    return { t: ST.MONTHS[ST.ymd(r[0]).m] + ' ' + ST.year(r[0]) + ': ' + ST.numS(r[1]) + ' ' + ST.PUPS(a.k, r[1]), rows: rows, kids: kids, gone: r[7] };
  });
  // One stretch of its day (ST.Z.aday) in words that fit after "is": "at the window, waiting for Ann".
  const DEN = ['behind the diner', 'under the loading dock at the mill', 'down by the creek bridge', 'in the shed behind the church'];
  W.anWords = (a, b) => {
    const p = b.w >= 0 ? P(b.w) : null, n = p ? p.fn : '', his = ST.apro(a, 'his'), v = b.v || 0;
    if (a.k === 'dog' && CHAINW[b.k] && ST.chained(a)) return CHAINW[b.k][v % CHAINW[b.k].length].replace('{n}', n);
    switch (b.k) {
      case 'lost': return 'out there somewhere, lost'; // (S18-B, D53)
      case 'walk': return 'out on the walk with ' + n;
      case 'ride': return 'riding along with ' + n + ', and waiting in the truck';
      case 'window': return a.k === 'horse' ? 'at the gate, waiting for ' + n : a.k === 'cat' ? 'in the window, waiting for ' + n : 'waiting at the window for ' + n;
      case 'bed': return a.k === 'horse' ? 'standing asleep in the barn' : p ? 'asleep on the foot of ' + n + '’s bed' : ['asleep by the back door', 'asleep on the good chair', 'asleep on the rug in the hall'][v % 3];
      case 'eat': return a.k === 'horse' ? 'at the feed bucket' : p ? 'getting breakfast from ' + n : 'having breakfast';
      case 'supper': return a.k === 'horse' ? 'waiting by the barn door for supper' : a.k === 'cat' ? 'under the supper table, pretending not to beg' : 'under the supper table, hoping';
      case 'rest': return a.k === 'horse' ? 'standing in the barn, resting' : ['lying by the stove', 'asleep in the warm spot by the wall', 'lying where ' + ST.apro(a, 'he') + ' can see the door'][v % 3];
      case 'with': return a.k === 'horse' ? 'at the fence with ' + n : (a.k === 'cat' ? ['on ' + n + '’s lap', 'asleep next to ' + n, 'sitting on whatever ' + n + ' is trying to read'] : ['following ' + n + ' from room to room', 'asleep on ' + n + '’s feet', 'out in the yard with ' + n])[v % 3];
      case 'vigil': return 'lying by ' + n + '’s bed, and won’t leave';
      case 'out': return ['out hunting', 'out, and nobody knows where', 'out along the fences'][v % 3];
      case 'den': return a.col >= 0 ? ['asleep under the back steps of the diner', 'asleep on the warm vent behind the diner', 'asleep in a crate behind the diner'][v % 3] : a.k === 'cat' ? ['asleep under somebody’s porch', 'around the back of Main St', 'watching the street from a wall'][v % 3] : 'asleep ' + DEN[Math.floor(ST.hashK(ST.T.seed, a.uid, 'den') * 4)];
      case 'roam': return a.col >= 0 ? ['waiting by the kitchen door of the diner', 'out hunting behind Main St', 'washing in the sun behind the diner'][v % 3] : a.k === 'cat' ? 'out hunting' : ['going from back door to back door', 'nosing around behind the diner', 'trotting along the county road'][v % 3];
      default: return (a.k === 'horse' ? ['grazing', 'standing at the fence', 'rolling in the dust'] : a.k === 'cat' ? ['asleep on the windowsill', 'out back, hunting', 'asleep on the clean laundry'] : ['asleep in the sun', 'chewing on something ' + ST.apro(a, 'he') + ' shouldn’t', 'watching the street', 'keeping an eye on ' + his + ' yard'])[v % (a.k === 'dog' ? 4 : 3)];
    }
  };
  // What it is doing right now, as a sentence without the stop: "Biscuit is waiting at the window for Ann".
  // doing: only the last part ("Waiting at the window for Ann"), for a row that has its name.
  W.animalAt = (a, now, doing) => { if (a.d || a.hh < -1 || !ST.Z || !ST.Z.aday) return W.animalNow(a); const d = ST.Z.aday(ST.T, a, now.day), b = d.blocks.find((x) => now.hour >= x.from && now.hour < x.to); return !b ? W.animalNow(a) : doing ? cap(W.anWords(a, b)) : (a.n || 'The stray') + ' is ' + W.anWords(a, b); };
  // Animals by name, for the search on the People tab: the ones here first, then the gone, the latest first. all: by breed and kind too.
  W.matchAnimals = (q, all) => {
    const qs = words(q); if (!qs.length) return []; const rank = (a) => (a.d ? 3 : a.hh < -1 ? 2 : a.hh < 0 ? 1 : 0);
    return (ST.T.A || []).filter((a) => { const w = words(a.n), x = all ? w.concat(words(ST.breedW(a)), [a.k]) : w; return (all || a.n) && qs.every((s) => x.some((t) => t.indexOf(s) === 0)); }).sort((a, b) => rank(a) - rank(b) || b.d - a.d || b.gd - a.gd || (a.n < b.n ? -1 : a.n > b.n ? 1 : a.i - b.i));
  };

  // ---- the walk, the dog that knows and cats with lives of their own (S13-C, D46, D47, D49) ----
  // Who is out with a dog at this hour, and where: [{ p, a, pl }], for the Map.
  W.walkers = (now, snap) => { const T = ST.T, out = []; snap = snap || ST.snapshot(now); T.live.forEach((id) => { const w = snap.where[id]; if (!w || w.act !== 'walking the dog' || !(w.pl >= 0)) return; const h = ST.HH(P(id)), a = h ? ST.walkDog(h) : null; if (a) out.push({ p: P(id), a: a, pl: w.pl }); }); return out; };
  // Its walk, from the same day the page shows (ST.Z.aday): { t: "At 6 pm with Ann, Elm St to the park", p: the walker or
  // null, no: why it isn't going today, or '', met: who else is out then, more: other walks that day [{ h, p }] }.
  W.walkLine = (a, now) => {
    const T = ST.T, day = now ? now.day : T.day, h = a.k === 'dog' && !a.d && a.hh >= 0 ? T.H[a.hh] : null; if (!h) return null;
    const mine = ST.walkDog(h) === a, p = mine ? h.m.map(P).find((q) => ST.X.rtHas(q, 'dog')) || null : null, w = p ? ST.X.rtHas(p, 'dog') : null, d = ST.Z && ST.Z.aday ? ST.Z.aday(T, a, day) : null, out = [];
    if (d && !d.none) for (let n = 0; n < 24; n++) if (d.k[n] === 'walk' && !(n && d.k[n - 1] === 'walk' && d.w[n - 1] === d.w[n])) out.push({ h: n, p: P(d.w[n]) });
    if (!w && !out.length) return null;
    const go = w && (!d || (d.k[w[2]] === 'walk' && d.w[w[2]] === p.id)), hm = h.pl >= 0 ? T.L[h.pl].st : '', pk = w ? T.L[w[0]] : null, wx = ST.wxOn ? ST.wxOn(day, T) : null;
    const no = !w || go ? '' : ST.lostOn && ST.lostOn(a, day) ? 'Not today. ' + ST.apro(a, 'He') + '’s out there somewhere' : a.fx.fl && a.fx.fl <= day ? 'Not today. ' + ST.apro(a, 'He') + '’s too tired' : ST.WXBAD && ST.WXBAD[wx] ? 'Not today. Nobody goes out in this weather' : p.ill ? 'Not today. ' + p.fn + ' is sick' : p.out ? 'Not today. ' + p.fn + ' is away' : 'Not today. ' + p.fn + ' has something else on';
    const met = !w || no ? [] : T.live.map(P).filter((q) => q !== p && q.rt && ST.walkSlot(p, q, w[0], w[2]) && ST.whereIs(q, day, w[2]).act === 'walking the dog').map((q) => [ST.walkDog(ST.HH(q)), q]).filter((x) => x[0]);
    return { t: w ? 'At ' + ST.clock(w[2]) + ' with ' + p.fn + (hm && hm !== pk.st ? ', ' + hm + ' to the park' : ', to the park') : 'No walk of ' + ST.apro(a, 'his') + ' own', p: p, no: no, met: met.map((x) => ({ a: x[0], p: x[1], k: ST.walkMeet(p, x[1]) })), more: out.filter((x) => !(go && x.h === w[2] && x.p === p)) };
  };
  // An animal that helps somebody through a low stretch (D47), or null: { a, text, sub }.
  W.petHelps = (p) => {
    const h = p.low && !p.d && !p.aw ? ST.HH(p) : null; if (!h) return null; let a = null; ST.petsOf(h).forEach((x) => { if (ST.bondOf(x, p.id) > 60 && (!a || ST.bondOf(x, p.id) > ST.bondOf(a, p.id))) a = x; }); if (!a) return null;
    return { a: a, text: a.n + ' is helping.', sub: a.k === 'dog' ? ST.apro(a, 'He') + ' has to go out, so ' + ST.pro(p, 'he') + (ST.X.rtHas(p, 'dog') ? ' will be back on the walk before long.' : ' gets up.') : a.k === 'cat' ? ST.apro(a, 'He') + ' sits on ' + ST.pro(p, 'him') + ' until somebody gets fed.' : 'There’s a horse to feed at six, whatever else there is.' };
  };
  // What only the player can see about an animal: a second home, a man it keeps away from. [text].
  W.animalSecrets = (a) => {
    const T = ST.T, out = [], h = a.hh >= 0 ? T.H[a.hh] : null, He = ST.apro(a, 'He'), L = W.lostNow(a);
    if (L) out.push(He + '’s ' + W.lostAt(a, L) + '.'); // (S18-B, D53)
    if (a.w === 'shelter' && T.ei[a.ev] && T.ei[a.ev].k === 'tookhome' && P(a.by)) out.push(P(a.by).fn + ' took ' + ST.apro(a, 'him') + ' home when the sixty days were up. The form at the town hall says something else.'); // (S18-C, D56)
    if (a.sh && T.day - a.sh[0] > 40) out.push('The shelter keeps them sixty days or so. Somebody would have to come soon.');
    if (a.d && a.hh === -3) out.push('Nobody came for ' + ST.apro(a, 'him') + ' at the shelter in Milford.');
    if (a.vv && a.vv[0] && a.vv[1] && a.h2 >= 0 && !a.d && T.day - Math.min(a.vv[0], a.vv[1]) < 800) out.push(He + ' goes to the vet twice a year: once as ' + a.n + ' and once as ' + a.n2 + '. Two shots, two bills.'); // (D50)
    if (a.h2 >= 0 && T.H[a.h2]) { const ln = ST.plural(ST.hhName(T.H[a.h2])); out.push(a.d || a.hh < -1 ? 'The ' + ln + ' fed ' + ST.apro(a, 'him') + ' too, and called ' + ST.apro(a, 'him') + ' ' + a.n2 + '.' : 'The ' + ln + ' feed ' + ST.apro(a, 'him') + ' too. Over there ' + ST.apro(a, 'he') + '’s ' + a.n2 + ', and they think ' + ST.apro(a, 'he') + '’s theirs.'); }
    const e = h && !a.d && h.hard != null ? T.ei[h.hard] : null, m = e ? P(e.w[0]) : null; if (m && m.hh === h.i && a.k !== 'horse' && ST.bondOf(a, m.id) <= 40) out.push(He + (a.k === 'dog' ? ' goes under the porch when ' : ' is out the door when ') + m.fn + ' comes home.');
    return out;
  };
  // ---- the town dog, the shelter in Milford and the officer (S18-C, D56) ----
  // { a, title: "The town dog: Lucky / Rufus / Mister", names: [{ n, p, t }], past: years for one who is gone }, or null: the one that is there, else the last there was.
  W.townDog = (now) => {
    const T = ST.T, day = now ? now.day : T.day, a = T.tdog >= 0 ? ST.animal(T.tdog) : null; if (a && a.nn && T.ei[a.ev] && T.ei[a.ev].k === 'towndog' && T.ei[a.ev].d <= day) return { a: a, title: 'The town dog: ' + a.nn.map((r) => r[0]).join(' / '), names: a.nn.map((r) => ({ n: r[0], p: P(r[1]) })), past: '' };
    let e = null; for (let i = T.E.length - 1; i >= 0 && !e; i--) if (T.E[i].k === 'towndogdied' && ST.visible(T.E[i], now || { day: day, hour: 23 })) e = T.E[i]; if (!e) return null;
    return { a: ST.animal(e.x.an), e: e, title: 'The last town dog: ' + e.x.nn.map((r) => r[0]).join(' / '), names: e.x.nn.map((r) => ({ n: r[0], p: P(r[1]) })), past: 'Died in ' + ST.year(e.d) };
  };
  // How many of each there are: { dog, cat, horse, stray, shelter, homes (how many homes have one), of }.
  W.animalCount = () => W.cache('ancount', () => { const T = ST.T, o = { dog: 0, cat: 0, horse: 0, stray: 0, shelter: 0, homes: 0, of: 0 }; T.A.forEach((a) => { if (a.d) return; if (a.sh) o.shelter++; else if (a.hh === -1) o.stray++; else if (a.hh >= 0) o[a.k]++; }); T.H.forEach((h) => { if (!h.gone && h.m.length) { o.of++; if (h.an.length) o.homes++; } }); return o; });
  // Those the officer never reported: the dogs and cats he took home when their time was up. Only the player knows.
  W.keptBack = (p) => { const h = ST.HH(p); return h ? ST.petsOf(h).filter((a) => a.w === 'shelter' && a.by === p.id && ST.T.ei[a.ev] && ST.T.ei[a.ev].k === 'tookhome') : []; };
  // The bites on record, the newest first: [{ e, t, sub }].
  W.bites = (now, n) => { const T = ST.T, out = []; for (let i = T.E.length - 1; i >= 0 && out.length < (n || 5); i--) { const e = T.E[i]; if (e.k === 'dogbite' && ST.visible(e, now)) out.push({ e: e, t: W.headline(e), sub: ST.dateStr(e.d) + (e.x && e.x.nf ? ' · no fence' : e.x && e.x.how === 'walk' ? ' · on the walk' : '') }); } return out; };
  // Birds and mice this year, for a cat that goes out (a tally from the days gone by, never the dice).
  W.hunted = (a, now) => { if (a.k !== 'cat' || a.in || a.d || a.hh < -1 || now.day - a.b < 150) return null; const T = ST.T, y0 = Math.max(ST.dnum(ST.year(now.day), 0, 1), a.b + 90); let n = 0; for (let w = Math.floor(y0 / 7); w * 7 < now.day; w++) n += Math.floor(ST.hashK(T.seed, a.uid, 'hunt', w) * (a.tm & 16 ? 2 : a.tm & 32 ? 5 : 3) * (a.bd && a.bd[2] > 0 ? 0.5 : 1) + 0.2); return n; };
  // The cats out behind a place (D49).
  // One of them in a row of its own, so they can be told apart: "Orange tabby cat", "She’s about 3, timid and wild".
  W.catRow = (a) => { const y = ST.animalAge(a), D = ST.D, t = []; for (const k in D.TEMPW) if (a.tm & k && +k !== 8) t.push(D.TEMPW[k]); return { t: cap(ST.breedW(a)), sub: (y < 1 ? 'A kitten' : ST.apro(a, 'He') + '’s about ' + y) + (t.length ? ', ' + ST.list(t) : '') + (a.bd && a.bd[1] > 35 ? ', gray in the face' : '') }; };
  W.catsOut = (l) => (ST.T.A || []).filter((a) => !a.d && a.hh === -1 && a.col === l.i);

  // The animals whose favorite someone is (the person page), here and in their own home.
  W.favOfPets = (p) => { const h = ST.HH(p); return p.d || p.aw || !h ? [] : ST.petsOf(h).filter((a) => ST.favOf(a) === p.id && ST.bondOf(a, p.id) > 25); };
  // An animal someone is still missing (p.pgl): its name, the year and whether the town still has a page for it.
  W.missesPet = (p) => { const g = p.pgl; if (!g || g[1] < 14 || p.d) return null; const a = ST.animal(g[0]); return { n: g[3], i: a ? a.i : -1, t: 'Still misses ' + g[3], sub: (a ? 'The ' + a.k + '. ' : '') + 'Died in ' + ST.MONTHS[ST.ymd(g[2]).m] + (g[1] > 40 ? '. ' + ST.pro(p, 'He') + ' still looks for ' + ST.apro(a, 'him') + ' at the door' : '') }; };

  // Up in the small hours (S4-B, D2): why a light is on. Never from a secret: grief, a baby, strain and worry are what a
  // neighbour could see through the window, said plainly.
  W.awakeLine = (p, why, hour) => {
    const T = ST.T, fn = p.fn, at = hour === 23 ? 'this late' : 'at ' + (hour === 0 ? 'midnight' : ST.clock(hour).replace(' am', '') + ' in the morning');
    const hv = (n) => Math.floor(ST.hash(p.id, T.day, 31) * n);
    if (why === 'baby') return [fn + ' is up with the baby again.', fn + ' is walking the floor with the baby.', 'The baby is up, so ' + fn + ' is up.'][hv(3)];
    if (why === 'grief') { const g = ST.griefMax && p.gl ? p.gl.reduce((m, x) => (x[1] > m[1] ? x : m), p.gl[0]) : null, d = g ? T.P[g[0]] : null; return [fn + ' is up again. ' + ST.pro(p, 'He') + ' has been up ' + at + ' most nights since ' + (d ? d.fn + '’s funeral' : 'the funeral') + '.', fn + ' is sitting in the kitchen with the light on. ' + (d ? d.fn + '’s chair is across the table.' : 'The house is too quiet.'), fn + ' can’t sleep. ' + (d ? 'Not since ' + d.fn + ' died.' : 'Not since the funeral.')][hv(3)]; }
    if (why === 'strain') return [fn + ' can’t sleep. Too much on ' + ST.pro(p, 'his') + ' mind.', fn + ' is up, pacing.', fn + ' gave up on sleep an hour ago.'][hv(3)];
    if (why === 'worry') {
      const w = ST.worry ? ST.worry(p) : null, k = w && w.k, o = w && w.o >= 0 ? T.P[w.o] : null;
      const by = { layoff: 'the talk of layoffs at the mill', sick: o ? o.fn + ' being sick' : 'someone sick in the family', money: 'the money', work: 'finding work', shop: 'the shop’s books', payroll: 'Friday’s payroll', marriage: o ? o.fn : 'the marriage', child: o ? o.fn : 'one of the kids' }[k];
      return by ? [fn + ' is lying awake, thinking about ' + by + '.', fn + ' is up at the kitchen table, thinking about ' + by + '.'][hv(2)] : fn + ' is lying awake, turning something over.';
    }
    if (why === 'shift') return fn + ' is at the mill on nights.';
    if (why === 'bar') return fn + ' is closing up the bar.';
    if (why === 'police') return fn + ' is out on the night patrol.';
    if (why === 'calving') return fn + ' is out in the barn with a cow calving.';
    return fn + ' is up ' + at + '.';
  };
  // The streets (S3-C, R53): how one is, in a word, and the town's worst and best with when each was last repaved.
  W.streetWord = (cd) => (cd > 80 ? 'Smooth' : cd > 55 ? 'Fair' : cd >= 30 ? 'Patched' : 'Full of potholes');
  W.streets = () => {
    const T = ST.T, S = T.sts || {}, all = Object.keys(S).filter((st) => st !== 'the county road' && T.L.some((l) => l.st === st && l.k !== 'lot')).map((st) => ({ st: st, cd: S[st].cd, fix: S[st].fix, ph: S[st].ph ? S[st].ph.length : 0 })).sort((a, b) => a.cd - b.cd || (a.st < b.st ? -1 : 1));
    if (all.length < 2) return { worst: all, best: [], all: all };
    const n = Math.min(3, Math.floor(all.length / 2));
    return { worst: all.slice(0, n), best: all.slice(-n).reverse(), all: all };
  };
  // The weather card's lines (S4-A, R5, D97): tomorrow (decided a day early, so it is never wrong), no school, the
  // power out, the town snowed shut, the plow's progress at this hour, a heat wave. [{ t, k }], k one of tomorrow,
  // school, power, shut, plow, heat.
  const WXK = { clear: 'clear', cloud: 'cloudy', rain: 'rain', snow: 'snow', storm: 'storms', fog: 'fog', ice: 'freezing rain' };
  W.wxNotes = (now) => {
    const T = ST.T, out = [], day = now.day, n = T.wxn;
    if (ST.snowDayOn && ST.snowDayOn(day)) { const w = T.wx; out.push({ k: 'school', t: 'No school today: ' + (w.k === 'ice' ? 'ice on every road.' : (w.sf || 6) + ' inches of snow.') }); }
    if (ST.shutOn && ST.shutOn(day)) out.push({ k: 'shut', t: 'The town is snowed shut today.' });
    const o = T.flags.out;
    if (o && day >= o.from && day <= o.until) out.push({ k: 'power', t: 'Power out on ' + ST.list(o.sts) + (o.until > day ? ', till ' + ST.DOW[ST.ymd(o.until).dow] : '') + '.' });
    const pl = ST.plowOrder ? ST.plowOrder(T, day) : null;
    if (pl && pl.ord.length) {
      const done = pl.ord.filter((x) => x[1] <= now.hour), wait = pl.ord.filter((x) => x[1] > now.hour);
      if (!done.length) out.push({ k: 'plow', t: 'The plow is out. ' + pl.ord[0][0] + ' is first.' });
      else if (!wait.length) out.push({ k: 'plow', t: 'Every street plowed by ' + ST.clock(pl.ord[pl.ord.length - 1][1]) + '.' });
      else out.push({ k: 'plow', t: done[0][0] + ' plowed at ' + ST.clock(done[0][1]) + '. ' + wait[wait.length - 1][0] + ' still waiting.' });
    }
    { const f = W.goingAround(now); if (f) out.push({ k: 'flu', e: f.e, t: f.t }); } // (S16-B, D5)
    const h = T.flags.heat; if (h) { const d = day - h.from + 1; out.push({ k: 'heat', t: cap(numw(d).toLowerCase()) + ' days over 95. Check on the old folks.' }); }
    if (T.wx && T.wx.lo < ST.bitter(T) && now.day === T.day) { let e = null; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 10; i--) if (T.E[i].k === 'coldsnap') { e = T.E[i]; break; } if (e && (e.x.n || e.x.p)) out.push({ k: 'cold', e: e.i, t: 'Cold snap: ' + [[e.x.n, 'furnace'], [e.x.p, 'pipe']].filter((q) => q[0]).map((q) => numw(q[0]).toLowerCase() + ' ' + q[1] + (q[0] === 1 ? '' : 's')).join(' and ') + ' gone so far.' }); }
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 2; i--) if (T.E[i].k === 'hailstorm' && ST.visible(T.E[i], now)) { out.push({ k: 'hail', e: T.E[i].i, t: (T.E[i].x.w ? 'Hard wind' : 'Hail') + ' on ' + ST.stsW(T.E[i].x.sts) + (T.E[i].d === day ? '' : ' yesterday') }); break; } // (S15-B, D96)
    W.outOf(now).slice(0, 2).forEach((x) => out.push({ k: x.heat ? 'heat' : 'out', t: x.t, l: x.l.i }));
    if (n && n.d === day + 1) out.push({ k: 'tomorrow', t: 'Tomorrow: ' + (WXK[n.k] || n.k) + ', ' + n.hi + '°' });
    return out;
  };
  // ---------- inside a house, and what the street sees (S15-C, D83, D84) ----------
  // The signs a house shows the street (ST.street), in words: [{ t, ev, id }].
  W.street = (l, day) => ST.street(l, day).map((s) => {
    const p = s.who >= 0 ? P(s.who) : null, h = l.hh.length ? ST.T.H[l.hh[0]] : null, since = s.ev > 0 ? ST.T.ei[s.ev] : null;
    const t = { grass: p && s.x === 'ill' ? 'The grass is long. ' + p.fn + ' is laid up, and nobody else there can push a mower.' : p ? 'The grass is long. Nobody has mowed since the funeral.' : 'The grass is up to your knees. Nobody lives here.', lights: 'The Christmas lights are still up.', smoke: s.x === 'out' ? 'No smoke from the chimney. They’re all away.' : 'No smoke from the chimney. The furnace is out.',
      ramp: 'A ramp up to the porch, for ' + (p ? p.fn : 'the steps') + '.', tarp: 'A blue tarp on the roof.', sale: 'A for-sale sign in the yard.', paint: 'The paint is coming off in strips.', porch: 'The porch sags on one side.', hoop: s.x ? 'A basketball hoop gone to rust' + (p ? '. It was ' + p.fn + '’s.' : '.') : 'A basketball hoop on the garage' + (p ? ', and ' + p.fn + ' out under it most evenings.' : '.'), blocks: s.k === 'blocks' && ST.vehAt(s.x) ? W.vehName(ST.vehAt(s.x)) + ', up on blocks out back.' : '' }[s.k];
    return { k: s.k, t: t, ev: since ? s.ev : -1, id: p ? p.id : -1, v: s.k === 'blocks' ? s.x : 0 };
  });
  // Who has been cutting the grass for them, or null.
  W.mower = (l) => { const q = l.mw && l.hh.length ? ST.mowing(l) : null; return q ? { p: q, t: q.fn + ' has been mowing it since ' + ST.MONTHS[ST.ymd(l.mw[0]).m] + '.' } : null; };
  const RNAME = { front: () => 'The front room', kitchen: () => 'The kitchen', hall: () => 'The hall', sewing: (r) => fnOf(r.w[0]) + '’s sewing room', desk: () => 'The room with the desk', spare: () => 'The spare room', nursery: () => 'The nursery' };
  const fnOf = (i) => (P(i) ? P(i).fn : 'somebody'), both = (r) => ST.list(r.w.map(fnOf)), his = (i, f) => ST.pro(P(i), f || 'his');
  const HOBR = { piano: ['music room', 'The piano, a little flat in the damp'], guitar: ['music room', 'Two guitars on the wall and one on the bed'], paint: ['painting room', 'A canvas under a sheet. Nobody is to look yet'], read: ['reading room', 'Books up to the window, and one good lamp'] };
  const KHOB = { fish: 'A tackle box that isn’t supposed to be in the house', quilt: 'A square of a quilt, half done', guitar: 'A guitar with a string gone', engine: 'Half a lawn mower on newspaper', wood: 'A birdhouse, sanded and not painted', bake: 'A cookbook with a floury thumbprint', garden: 'Bean plants in paper cups on the sill', hunt: 'A pair of antlers over the bed', bowl: 'A bowling pin, signed', cards: 'A deck of cards, worn soft', piano: 'A stack of piano books', paint: 'Paint on the desk, the chair and the floor', sing: 'The words to a song taped to the mirror', read: 'Library books, two of them late' };
  const KDRAW = ['a horse, probably', 'the house, with smoke', 'the whole family, in order of size', 'a truck', 'a frog in a hat', 'the dog, in purple', 'a big sun', 'a fish with teeth'];
  const upTo = (e) => (e.d > 0 ? ST.year(e.d) : '');
  // One thing in a room, in words: { t, ev, id } (id: the person a tap opens).
  const THING = {
    couch: (x) => 'A pillow and a folded blanket on the couch. ' + fnOf(x.w) + ' sleeps here. There are more people than bedrooms.',
    bed: (x) => 'A hospital bed ' + (x.x ? 'beside the couch' : 'where the couch was') + ', for ' + fnOf(x.w) + ', by the window' + (x.by >= 0 && P(x.by).hh === P(x.w).hh ? '. ' + fnOf(x.by) + ' sleeps in the chair.' : '.'),
    chair: (x) => fnOf(x.w) + '’s recliner' + (x.y >= 20 ? ['. Tape on both arms, and nobody else sits in it.', '. It leans the way he leans.', ', older than the carpet.'] : x.y >= 7 ? ['. Worn to his shape.', ', with a good view of the road.', '. Nobody else sits in it.'] : ['. It still sits stiff.', ', nearly new.', ', with the tag still on the back.'])[x.x],
    heater: () => 'A space heater, and everybody’s chair pulled up to it. The furnace is out.', bucket: () => 'A bucket under the leak, half full.', pipe: () => 'A pan under the sink. The water is turned off at the wall at night.', switch: () => 'Tape over one light switch. Nobody is to touch it.', pane: () => 'Cardboard in one window.',
    tv: (x) => ['A black-and-white television with foil on the antenna.', 'A color television. Nobody turns it off.', 'The television, and a drawer of remotes that don’t go to anything.'][x.x],
    tree: (x) => 'The Christmas tree' + (x.n ? ', with everything breakable moved up high.' : ', a small one this year.'),
    photos: (x) => 'On the wall: ' + (x.ph.map((i) => ST.photoOf(ST.T, i)).filter(Boolean).map((o) => W.photoTitle(o).replace(/^A picture/, 'a picture').replace(/^The /, 'the ')).join('; ')) + (x.n > 3 ? '; and ' + numw(x.n - 3).toLowerCase() + ' more.' : '.'),
    heir: (x) => cap(x.x) + (x.w >= 0 ? ', from ' + ST.fullS(P(x.w)) : ', in the family longer than anybody remembers.'),
    pet: (x) => { const a = ST.animal(x.a), n = a ? a.n : 'the dog'; return a && a.k === 'cat' ? [n + '’s chair. It was somebody’s once.', 'A warm spot on the sill that belongs to ' + n + '.', 'A saucer for ' + n + ', licked clean.'][x.x] : ['A blanket by the door with ' + n + '’s hair on it.', 'Nose prints on the glass, as high as ' + n + ' can reach.', n + '’s dish, pushed into the corner.'][x.x]; },
    marks: (x) => 'Pencil marks on the door frame: ' + ST.list(x.ids.map(fnOf)) + '.',
    draw: (x) => 'On the fridge: ' + ST.list(x.ids.map((i, n) => KDRAW[x.x[n]] + ', by ' + fnOf(i) + ' (' + ST.age(P(i), ST.T.day) + ')')) + '.',
    magnet: (x) => (x.evs.length === 1 ? 'A magnet from ' : 'Magnets from ') + ST.list(x.evs.map((i) => ST.T.ei[i].x.to).map((t) => (/^family/.test(t) ? 'Ohio' : t.replace(/^a cabin/, 'the cabin')))) + '.',
    ribbon: (x) => (ST.T.ei[x.ev].k === 'fairqueen' ? fnOf(x.w) + '’s fair queen sash, ' : fnOf(x.w) + '’s ribbon from the fair, ') + ST.year(ST.T.ei[x.ev].d) + '.',
    dish: (x) => (x.ids.length === 1 ? 'A dish that has to go back to ' + fnOf(x.ids[0]) : 'Dishes that have to go back to ' + ST.list(x.ids.map(fnOf))) + '.',
    seat: (x) => 'A chair at the table nobody uses. ' + fnOf(x.w) + ' still sits across from it.', bills: () => 'Envelopes with little windows, in a stack. Nobody has opened the last few.',
    cal: (x) => fnOf(x.w) + '’s birthday is circled on the calendar. It’s coming up soon.',
    plain: (x) => ['A couch, a lamp, and the good blanket on the back of the chair.', 'Boxes along one wall. They mean to get to them.', 'Shoes by the door, all of them.', 'A couch somebody gave them, and a rug to hide the spot.'][x.x], kplain: (x) => ['A clean counter and the radio on low.', 'Coffee in the pot from this morning.', 'A table with one short leg and a folded card under it.', 'Three mugs in the sink.'][x.x],
    sides: (x) => ['Two lamps. ' + fnOf(x.w) + '’s goes off first.', 'A clock on ' + fnOf(x.w) + '’s side, turned to the wall.', fnOf(x.w2) + ' has the side by the window.', 'A quilt with a corner chewed, years ago.'][x.x],
    cribin: (x) => 'A crib at the foot of the bed for ' + fnOf(x.w) + '. There’s nowhere else to put it.', oneside: () => 'One side of the bed is made.', ownbed: (x) => ['A narrow bed, made tight.', 'Clothes on the chair, and one good jacket on the door.', 'A radio by the bed.', 'A shelf of things from other houses.'][x.x],
    song: (x) => 'A song that still gets played in here: ' + x.x + '.', crib2: (x) => ['Paper stars over the crib.', 'A lamp shaped like a duck.', 'A rocking chair with a towel on the arm.', 'The room is half painted. The baby came first.'][x.x],
    toy: (x) => (/rabbit|spoon|blanket/.test(x.x) ? cap(String(x.x)) + ', in the middle of the floor.' : 'Blocks on the floor, and a cup with a lid.'), khob: (x) => (KHOB[x.x] || 'A shelf of small things') + '.', color: (x) => 'The walls are ' + x.x + '. ' + cap(his(x.w, 'he')) + ' picked it out.',
    share: (x) => (x.n > 2 ? 'Bunk beds, and a mattress on the floor.' : ['A line of tape down the middle of the floor.', 'Bunk beds. There was a fight about the top.', 'Two beds and one closet.'][x.x]),
    asleft: (x) => 'Kept the way it was. ' + cap(his(x.w, 'his')) + ' shoes are still under the bed.', crib: () => 'The crib is still up. The door stays closed.', waits: (x) => 'Kept ready for ' + fnOf(x.w) + ', bed made. ' + cap(his(x.w, 'his')) + ' coat is still on the hook.',
    frame: () => 'A quilting frame, and pins in the carpet.', hob: (x) => HOBR[x.x][1] + '.', desk: () => 'The computer, and a chair from the kitchen.', made: () => 'A bed made up for company. Company hasn’t come lately.', boxes: () => 'Boxes. One says “cords.”'
  };
  // Things a hundred houses have in them are said in more than one way, by the house, the year, the money and who lives there.
  const oldest = (o) => o.h.m.reduce((a, i) => Math.max(a, ST.age(P(i), ST.T.day)), 0), tvY = () => ST.year(ST.T.day);
  const inSay = (o, k, a, p) => { a = a.filter(Boolean); return a[(Math.floor(ST.hash(o.l.i, o.h.i, k, p || 0) * a.length) + (inN || 0)) % a.length]; };
  let inN = 0; // (how many times this line has been said in the house already: the next wording)
  // A room's lines: never the same sentence twice in one house. What has no other wording is left out, unless the room is bare.
  const LAST = { khob: 1, song: 1 };
  const inRow = (x, o, used) => { let t = ''; for (inN = 0; inN < 6; inN++) { t = W.adult(THING[x.k](typeof x.x === 'number' && inN ? Object.assign({}, x, { x: (x.x + inN) % (WAYS[x.k] || 1) }) : x, o)); if (!used[t]) break; } inN = 0; if (used[t] && LAST[x.k]) t = W.adult(THING.color({ k: 'color', w: x.w, x: ST.lt(P(x.w), 'color') })); if (used[t]) return null; used[t] = 1; return { t: t, ev: x.ev > 0 ? x.ev : x.evs ? x.evs[0] : -1, ph: x.ph ? x.ph[0] : -1, an: x.a != null ? x.a : -1 }; };
  const WAYS = { chair: 3, pet: 2, plain: 4, kplain: 4, crib2: 4, share: 3 };
  const HOBW = {
    piano: ['The piano, a little flat in the damp.', 'A piano with one key that sticks, and a metronome nobody winds.', 'An upright piano with the hymnal open on it.', 'The piano, and a shelf of music with other people’s names in it.'], guitar: ['Two guitars on the wall and one on the bed.', 'A guitar on a stand and a coffee can of picks.', 'A guitar with new strings, the old ones still on the floor.', 'An amplifier the neighbors know about.'],
    paint: ['A canvas under a sheet. Nobody is to look yet.', 'An easel by the window, and a jar of gray water.', 'Eleven pictures of the same creek, leaning on the wall.', 'Paint on the doorknob, the light switch and the cat’s chair.'], read: ['Books up to the window, and one good lamp.', 'Books two deep on the shelves, and a chair with a blanket.', 'Westerns on one side, mysteries on the other.', 'A chair, a lamp, and a stack of books on the floor that only gets taller.', 'Books in boxes that used to hold apples.'] };
  Object.assign(THING, {
    hob: (x, o) => inSay(o, 6, HOBW[x.x], x.w),
    sides: (x, o) => { const a = fnOf(x.w), b = fnOf(x.w2), yr = ST.age(P(x.w), ST.T.day); return inSay(o, 7, ['Two lamps. ' + a + '’s goes off first.', 'A clock on ' + a + '’s side, turned to the wall.', b + ' has the side by the window.', yr > 45 && 'A quilt with a corner chewed, years ago.', b + '’s side has the books. ' + a + '’s side has the change jar.', 'A fan that runs all year for the noise.', 'Two alarm clocks, set ten minutes apart.', yr > 60 && 'A wedding picture, and a row of pill bottles under it.', yr > 60 && 'Extra pillows on ' + a + '’s side, for the back.', yr < 40 && 'A mattress on the floor. The frame is on order.', yr < 40 && 'Clean laundry in a basket. It never makes it to the drawer.', o.h.sav < 1500 && 'One dresser, and a stack of cardboard drawers beside it.', o.h.sav > 40000 && 'A new bed. It took them a year to agree on it.', a + ' sleeps nearest the door, in case.'], x.w); },
    ownbed: (x, o) => { const yr = ST.age(P(x.w), ST.T.day), a = fnOf(x.w); return inSay(o, 8, ['A narrow bed, made tight.', 'Clothes on the chair, and one good jacket on the door.', 'A radio by the bed.', 'A shelf of things from other houses.', 'A big bed with one side slept in.', 'A window left open an inch, whatever the weather.', yr > 60 && 'Slippers by the bed, side by side.', yr > 60 && 'A lamp, a glass of water, and a phone where ' + a + ' can reach it.', yr < 35 && 'A bed that is never made, and a mirror with ticket stubs in the frame.', yr < 35 && 'A mattress, a lamp on a box, and good shoes in a row.', 'Work boots under the bed, and a calendar two months behind.', o.h.sav < 1500 && 'One dresser with a drawer missing.'], x.w); },
    cots: (x) => (x.ids.length === 1 ? 'A cot folded behind the door. ' + fnOf(x.ids[0]) + ' sleeps on it.' : 'Cots folded behind the door, for ' + ST.list(x.ids.map(fnOf)) + '.') + ' Every other bed is taken.',
    twobeds: (x) => 'Two beds. ' + fnOf(x.w) + ' and ' + fnOf(x.w2) + ' made a deal about the closet.',
    tv: (x, o) => { const a = oldest(o), kid = o.h.m.some((i) => ST.age(P(i), ST.T.day) < 13), y = tvY(), poor = o.h.sav < 1500, rich = o.h.sav > 40000; return inSay(o, 1, x.x === 0 ? ['A black-and-white television with foil on the antenna.', 'A black-and-white television in a wooden cabinet, with a doily on it.', 'A small television on a rolling cart. It takes a minute to warm up.', a > 60 && 'A black-and-white television that only gets turned on for the news.']
      : x.x === 1 ? ['A color television. Nobody turns it off.', 'A color television, and one chair everybody fights over.', 'A color television with pliers where the knob was.', kid && 'A color television with small fingerprints on the glass.', a > 65 && 'A color television, turned up loud.', poor && 'A color television somebody else was throwing out.']
      : ['The television, and a drawer of remotes that don’t go to anything.', y >= 2008 && 'A television too big for the wall it’s on.', y < 2008 && 'A big television set, and a shelf of tapes with handwriting on them.', a > 68 && 'The television, turned up loud, on the weather.', a > 60 && 'The television, with tape over the buttons nobody should push.', kid && 'The television, and a pile of games in front of it.', kid && 'The television, with a cartoon going and nobody in the room.', poor && 'A television with a line down the middle of the picture. It still works.', poor && 'A secondhand television on two milk crates.', rich && 'A new television, and the old one beside it that nobody has carried out.', 'The television, on, with the sound off.', 'The television, and a blanket that lives in front of it.', y >= 2015 && a < 60 && 'A television nobody watches. They all look at their phones.', 'The television. The good chair is right in front of it.']); },
    desk: (x, o) => { const y = tvY(), kid = o.h.m.some((i) => { const a = ST.age(P(i), ST.T.day); return a >= 6 && a < 19; }); return inSay(o, 2, ['The computer, and a chair from the kitchen.', 'A desk with bills in one pile and more bills in another.', 'A computer with sticky notes all around the screen.', y < 2008 && 'The computer, with a cover somebody sewed to keep the dust off.', y >= 2010 && 'An old computer nobody has turned on since the phones got good.', kid && 'The computer, and a chart of who gets it when.', y >= 2010 && 'A desk, a laptop and a cold cup of coffee.', 'A desk by the window. It mostly holds laundry.', 'A computer, a printer, and a box of paper that doesn’t fit the printer.', o.h.sav > 30000 && 'A good desk, bought new, and a lamp to go with it.']); },
    frame: (x, o) => inSay(o, 3, ['A quilting frame, and pins in the carpet.', 'A sewing machine under its cover, and a quilt top pinned to the wall.', 'Fabric folded by color, floor to ceiling.', 'A quilt in the frame, half finished. ' + fnOf(x.w) + ' won’t say who it’s for.', 'Coffee cans full of buttons, sorted.', 'A quilting frame that takes up the whole room. You walk around it sideways.']),
    made: (x, o) => { const a = oldest(o); return inSay(o, 4, ['A bed made up for company. Company hasn’t come lately.', 'A bed with everybody’s coats on it.', 'A made bed and an ironing board that never gets put away.', a > 60 && 'A bed made up for when the grandchildren stay.', a > 60 && 'Twin beds with the spreads pulled tight. Nobody has slept in them in years.', a < 45 && 'Nothing in it but a lamp and a mattress still in the plastic.', a < 45 && 'Paint cans and a ladder. They’ll get to it.', 'An exercise bike with shirts hanging off it.', 'Jars of tomatoes and beans on a shelf, with the years on the lids.', o.h.sav < 1500 && 'The door stays shut in the winter to save on heat.', o.h.sav > 40000 && 'A good bed nobody is allowed to sit on.']); },
    boxes: (x, o) => inSay(o, 5, ['Boxes. One says “cords.”', 'Boxes nobody has opened since the last move.', 'Christmas things, stacked to the window.', 'A crib in pieces, a broken fan, and a box of school papers.']),
    heir: (x, o) => cap(x.x) + (x.w >= 0 ? ', from ' + ST.fullS(P(x.w)) : ['. It has always been there.', ', in the family longer than anybody remembers.', '. Nobody is sure which side it came from.', '. It came with somebody’s grandmother.', '. Nobody is allowed to move it.'][(Math.floor(ST.hash(o.h.i, 11, 0) * 5) + (x.n || 0)) % 5])
  });
  // Every room: { k, name, when, hush (a child who died), rows: [{ t, ev, id }] }. "Marcy’s room until 2019. The sewing room since."
  W.inside = (l) => {
    const T = ST.T, o = ST.Z.inside(T, l, T.day), used = {}; if (o.none) return null;
    return { h: o.h, rooms: o.rooms.map((r) => {
      const k0 = r.was >= 0 ? P(r.was) : null, same = k0 && o.h.m.some((i) => P(i).fn === k0.fn), was = k0 ? (same ? 'Young ' : '') + k0.fn + '’s room until ' + upTo(r.s) + '.' : '', big = r.w.length > 2 && r.k === 'kids';
      const name = RNAME[r.k] ? RNAME[r.k](r) : r.k === 'hobby' ? fnOf(r.w[0]) + '’s ' + HOBR[r.it[0].x][0] : big ? 'The kids’ room' : both({ w: r.k === 'couple' ? r.w.slice(0, 2) : r.k === 'own' && !r.it.some((x) => x.k === 'twobeds') ? r.w.slice(0, 1) : r.w }) + '’s room';
      const when = r.k === 'kept' ? (upTo(r.s) ? upTo(r.s) + ' to ' + upTo(r.e) : '') : r.k === 'away' ? 'Gone since ' + upTo(r.e) : was || (r.k === 'nursery' && r.s ? 'Since ' + ST.MONTHS[ST.ymd(r.s.d).m] : r.s && (r.k === 'front' || r.k === 'couple' || r.k === 'own' || (r.k === 'kids' && r.w.length === 1)) ? (r.k === 'front' ? 'Theirs since ' : 'Since ') + upTo(r.s) : '');
      return { k: r.k, name: name, when: when, hush: r.k === 'kept', ids: r.k === 'front' ? [] : r.w, s: r.s, e: r.e, rows: r.it.map((x) => inRow(x, o, used)).filter(Boolean) };
    }) };
  };
  // The parts of a house, for its page (S15-A, D81): { t: "Built in 1958, a ranch with 3 bedrooms", rows: [[part, words, bad]] }.
  W.houseParts = (l) => {
    const h = ST.house(l); if (!h) return null; const T = ST.T, y = ST.year(T.day), PW = ST.PARTW;
    return { t: 'Built in ' + h.yb + ', ' + (h.beds === 8 ? 'an ' : 'a ') + numw(h.beds).toLowerCase() + '-bedroom ' + h.style.replace(/^an? /, '') + (h.add ? ', ' + (h.add === 1 ? 'one of the bedrooms' : numw(h.add).toLowerCase() + ' of the bedrooms') + ' added later' : '') + '.',
      rows: h.parts.map((p) => { const a = p.age, was = a === 0 ? 'new this year' : a === 1 ? '1 year' : a + ' years';
        return [cap(p.k), p.br ? (p.br[1] && ST.year(p.br[1]) !== y ? cap(PW[p.i].gone || PW[p.i].broke) + ' since ' + ST.year(p.br[1]) : cap(PW[p.i].broke)) : cap(was) + (p.orig && a > 5 && p.i !== 4 ? ', the original' : '') + (a > p.life ? ', past its time' : p.due ? ', due' : ''), !!p.br, p.br && p.br[2] > 0 && T.ei[p.br[2]] ? p.br[2] : -1, p.br && W.onList(l, p.i) ? { on: W.onList(l, p.i) } : p.fx ? { id: p.fx[1] >= 0 && P(p.fx[1]) ? p.fx[1] : -1, t: p.fx[1] >= 0 ? '' : p.fx[1] === -2 ? 'a crew from out of state' : 'a man from Milford', bad: p.fx[3] < 45 } : null]; }) };
  };
  // Who fixes the town's houses (S15-B, D82). W.onList: the shop a house is waiting for about a part, or null.
  W.onList = (l, i) => { const T = ST.T, s = ST.tradesShop(T); return s && s.biz.wl && s.biz.wl.some((w) => w[1] === i && T.H[w[0]].pl === l.i) ? s : null; };
  // Who is waiting on a plumbing and heating shop, longest first, and the day somebody calling today would be seen:
  // (A roof keeps one of them a week or two, ST.roofDays, and there is one roof crew: rday is the day for somebody who needs a
  // roof, on the day they are done with the one they are on, or 0; paint and porches wait for April.)
  // { rows: [{ h, l, i, d }], day, rday, on, rf: the roofs waiting, by: who would come, jobs: how many repairs in town they did in the last year }.
  W.waiting = (s, day) => {
    const T = ST.T, wl = (s.biz.wl || []).filter((w) => T.H[w[0]] && T.H[w[0]].pl >= 0 && T.H[w[0]].m.length), crew = {}; s.biz.staff.forEach((i) => { crew[i] = 1; }); if (s.own >= 0) crew[s.own] = 1;
    const n = Math.max(1, Object.keys(crew).length), dow = ST.ymd(day).dow, tue = day + ((2 - dow + 7) % 7 || 7); let jobs = 0;
    T.L.forEach((l) => (l.pf || []).forEach((f) => { if (crew[f[1]] && day - f[2] < 365) jobs++; }));
    const rf = wl.filter((w) => w[1] === 0).length, on = (s.biz.wr || 0) > day ? s.biz.wr : 0, nt = (d) => d + ((2 - ST.ymd(d).dow + 7) % 7), hands = Math.max(1, n - (on || rf ? 1 : 0)), m = ST.ymd(day).m, rest = wl.filter((w) => w[1] !== 0 && ((m >= 3 && m <= 9) || (w[1] !== 4 && w[1] !== 5))).length;
    return { rows: wl.map((w) => ({ h: T.H[w[0]], l: T.L[T.H[w[0]].pl], i: w[1], d: w[2] })).sort((a, b) => a.d - b.d || a.h.i - b.h.i), day: tue + 7 * Math.floor(rest / hands), rday: Math.max(tue, on ? nt(on) : 0) + rf * ST.roofDays(s), on: on, rf: rf, by: ST.tradesWorker(s, wl.length % 2 ? 0 : 3), jobs: jobs };
  };
  // After the storm (D96): { roofs, tr, left: still leaking, ins, paid, who: the insurance adjuster, soon: not come yet }.
  W.hailCard = (e) => {
    const T = ST.T, x = e.x || {}; if (e.k !== 'hailstorm') return null; const D = ST.D, N = ST.NAMEL.m.own[ST.era(e.d - 45 * 365)].n;
    return { roofs: x.n, tr: x.tr || 0, left: T.L.filter((l) => l.br && l.br.some((b) => b[0] === 0 && b[1] === e.d)).length, ins: x.ins || 0, paid: x.paid || 0, soon: !x.ins && T.day - e.d < 9, who: N[Math.floor(ST.hash(e.d, 7, 3) * Math.min(30, N.length))] + ' ' + D.L[Math.floor(ST.hash(e.d, 11, 5) * D.L.length)] };
  };
  // What the weather has emptied off the shelves (S14-B, D62): [{ t: "Mott Grocery is out of bread and milk.", l, heat }], what
  // nobody can do without first. Only in the days after a run on the shelves, until the truck comes.
  W.outOf = (now) => {
    const T = ST.T, out = []; if (!ST.shelf || now.day !== T.day) return out;
    T.L.forEach((l) => {
      const st = l.biz && !l.biz.closed && l.biz.st, G = ST.D.GOODS[l.k]; if (!st || !G || now.day - st[0] > 7) return;
      const g = G.filter((x, i) => ['storm', 'snow', 'cold', 'heat'].some((t) => ST.goodTag(x, t)) && ST.Z.goneAt(T, l, i, now.day) <= now.hour); if (!g.length) return;
      out.push({ l: l, es: g.filter((x) => ST.goodTag(x, 'es')).length, heat: g.every((x) => ST.goodTag(x, 'heat')), t: cap(ST.plName(l)) + ' is out of ' + ST.list(g.slice(0, 3).map((x) => x[1])) + '.' });
    });
    return out.sort((a, b) => b.es - a.es || a.l.i - b.l.i);
  };
  // Two weeks of the weather log in a line: "Mostly dry, with rain on three days and one day of storms."
  W.wxLately = (cs) => {
    const n = {}; cs.forEach((c) => { n[c] = (n[c] || 0) + 1; });
    const part = [['r', 'rain'], ['t', 'storms'], ['s', 'snow'], ['S', 'deep snow'], ['i', 'freezing rain'], ['h', 'heat over 95'], ['c', 'bitter cold']].filter((x) => n[x[0]]).map((x) => x[1] + ' on ' + (n[x[0]] === 1 ? 'one day' : numw(n[x[0]]).toLowerCase() + ' days'));
    const dry = (n['0'] || 0) / cs.length;
    return (dry >= 0.6 ? 'Mostly dry' : dry >= 0.35 ? 'A mixed two weeks' : 'A wet two weeks') + (part.length ? ', with ' + ST.list(part) : '') + '.';
  };
  // S10-A (R72): "Flooded 1996 and 2003" for a home or the trailer park by the creek: { t, ev } or null.
  W.floodLine = (l) => {
    if (!l || !((l.k === 'home' && l.z === 'creek') || l.k === 'trailer' || l.bo)) return null;
    const fs = W.cache('floods', () => ST.T.E.filter((e) => e.k === 'flood' && !(e.x && e.x.levee))).filter((e) => l.bo || !l.b || e.d >= l.b), ys = [];
    fs.forEach((e) => { const y = String(ST.year(e.d)); if (ys.indexOf(y) < 0) ys.push(y); }); return ys.length ? { t: 'Flooded ' + ST.list(ys), ev: fs[fs.length - 1].i } : null;
  };
  // What today is next to the years before it (S10-A, R71), for the weather tile: "The hottest day on record", "Hottest
  // July 4th since 1983", "Coldest Christmas since 1989", or ''.
  W.wxPast = (now) => {
    const T = ST.T, w = T.wx, c = ST.ymd(now.day), R = T.rec; if (!w || !R || !T.wyH || now.day !== T.day) return '';
    if (c.y >= R.from + 5) { const N = { hi: 'The hottest day on record', lo: 'The coldest day on record', snow: 'The biggest snow on record', wetrun: 'The longest wet spell on record' }; for (const k of ['hi', 'lo', 'snow', 'wetrun']) if (R[k] && R[k][1] === now.day) return N[k]; }
    const j = c.m === 6 && c.d === 4, x = c.m === 11 && c.d === 25; if (!j && !x) return '';
    // How far back the last one at least this hot (cold) or this cool (mild) was; the longer look back is the one told.
    const back = (f) => { for (let y = c.y - 1; y >= R.from; y--) { const o = ST.wyOf(T, y); if (!o) return { y: 0, n: c.y - 1 - y }; const v = j ? o.j4 : o.xm; if (v != null && f(v)) return { y: y, n: c.y - y }; } return { y: 0, n: c.y - R.from }; };
    const v = j ? w.hi : w.lo, a = back((q) => q >= v), b = back((q) => q <= v), hot = a.n >= b.n, o = hot ? a : b; if (o.n < 3) return '';
    return (j ? (hot ? 'Hottest' : 'Coolest') + ' July 4th' : (hot ? 'Mildest' : 'Coldest') + ' Christmas') + (o.y ? ' since ' + o.y : ' in ' + numw(o.n).toLowerCase() + ' years or more');
  };
  // The town's records (S10-A, R71): [[label, words, day]].
  W.records = () => {
    const R = ST.T.rec; if (!R) return []; const dt = (d) => ST.dateStr(d);
    return [['hi', 'Hottest day', (v) => v + '°'], ['lo', 'Coldest night', (v) => v + '°'], ['snow', 'Most snow in one storm', (v) => v + (v === 1 ? ' inch' : ' inches')], ['wetrun', 'Longest run of rain or snow', (v) => v + ' days']].filter((x) => R[x[0]]).map((x) => [x[1], x[2](R[x[0]][0]), R[x[0]][1], dt(R[x[0]][1])]);
  };
  // The last years in words: [[1978, 'A cold year, wet, with deep snow']], newest first.
  const WYT = { h: 'hot', m: '', c: 'cold' }, WYW = { w: 'wet', m: '', d: 'dry' };
  W.years = (n) => {
    const T = ST.T, out = []; for (let y = ST.year(T.day) - 1; y > ST.year(T.day) - 1 - n; y--) { const o = ST.wyOf(T, y); if (!o) break; const a = [WYT[o.t], WYW[o.w]].filter((x) => x); out.push([y, a.length ? cap(a.join(' and ')) + (o.s >= 3 ? ', with deep snow' : o.s === 0 ? ', with hardly any snow' : '') : o.s >= 3 ? 'Deep snow' : o.s === 0 ? 'Hardly any snow' : 'An ordinary year']); } return out;
  };
  // Where someone was on each day the whole country stopped (S10-A, R70), newest last: [{ ev, t, sub }].
  W.whereWere = (p) => {
    const T = ST.T; return W.cache('worlddays', () => T.E.filter((e) => e.k === 'worldday')).map((e) => { const w = ST.whereOn(T, p, e); if (w == null) return null; const nm = ST.WDNAME[e.x.k]; return { ev: e.i, t: cap(nm), sub: (w === 'home' ? 'At home' : 'At ' + ST.plName(T.L[w])) + ', ' + ST.year(e.d) }; }).filter((x) => x);
  };
  // The stone in Founders Park (S10-A, R68): [{ id, y, war, mia }], in the order the names were cut.
  W.stone = () => (ST.T.stone || []).map((s) => ({ id: s[0], y: s[1], war: s[2], mia: !!s[3] }));
  // What the town's mood is about, in a few words for the tile on Today (S9-A, R64): "the Hollis boy".
  W.moodWhy = (m) => {
    const e = m && m.why; if (!e) return ''; const p = e.k === 'death' ? P(e.w[0]) : null;
    if (p) { const a = e.x && e.x.a != null ? e.x.a : 99; return a < 1 ? 'the ' + p.ln + ' baby' : a < 18 ? 'the ' + p.ln + (p.sex === 'f' ? ' girl' : ' boy') : ST.full(p); }
    return { robbery: 'the robbery', board: 'the safety board at the mill', millaccident: 'the accident at the mill', layoffs: 'the layoffs', taxup: 'the taxes', vote: 'the taxes', recall: 'the recall', cleared: 'the wrong one in jail', embezzle: 'the missing money', coachfired: 'the coach', schoolclosed: 'the school closing', fishkill: 'the dead fish in the creek', farmauction: 'the farm auction', millclosed: 'the mill closing', recession: 'hard times', title: 'the title', gtitle: 'the title', millreopen: 'the mill opening again', tornado: 'the tornado', flood: 'the flood', killedaway: 'the war', worldday: m.why.x && m.why.x.k === 'moon' ? 'the moon landing' : 'the news', confess: 'the wrong one in jail', strike: 'the strike', pennyauction: 'the penny auction', churchsplit: 'the church split' }[e.k] || '';
  };
  // Who sits in a church (S9-A, R58): the families in its pews on a Sunday, biggest first, and those who stopped coming,
  // with why. A reason the town doesn't know (drink, a low stretch) is Only you know.
  W.pews = (l) => {
    const T = ST.T, k = l.gr === 1 ? 1 : 0, by = {}, stop = []; let n = 0, mem = 0;
    T.H.forEach((h) => { if (!h.gone && h.cg === k && h.m.length) mem++; });
    T.live.forEach((id) => { const p = P(id); if (ST.goes(T, p, T.day, 52) === k) { n++; (by[p.hh] = by[p.hh] || []).push(p); } else if (p.pw >= 8 && ST.cgOf(p) === k) { const e = T.ei[ST.whyOff(T, p)] || null; stop.push({ p: p, wk: p.pw, why: !e ? '' : e.k === 'death' ? 'since losing ' + (P(e.w[0]) ? P(e.w[0]).fn : 'someone') : p.drink >= 2 ? 'the drinking' : p.ill && p.ill.ev === e.i ? 'too sick to come' : 'low', ev: e ? e.i : -1, s: !!e && e.k !== 'death' && !(p.ill && p.ill.ev === e.i) }); } });
    const fam = Object.keys(by).map((i) => ({ h: T.H[i], m: by[i] })).sort((a, b) => b.m.length - a.m.length || a.h.i - b.h.i);
    return { n: n, mem: mem, fam: fam, stop: stop.sort((a, b) => b.wk - a.wk) };
  };
  // A grave's line in the cemetery's list (S9-A, R63).
  // What the town paid the staff of its other offices in a year (the school, the police and so on; the town hall's own
  // book has its own staff's pay in it): their books, but not the churches' own pastor's or the Ledger's (budget(), sim4.js).
  W.townPay = (y) => ST.T.L.reduce((n, l) => { if (!l.biz || !l.biz.pub || l.k === 'hall' || l.gr === 1 || l.k === 'paper') return n; const r = ST.dbYear(l, y); return n + (r ? r.o : 0); }, 0);
  W.graveLine = (p) => { const T = ST.T, g = T.gr && W.cache('graves', () => { const o = {}; T.gr.forEach((x) => { o[x[0]] = x; }); return o; })[p.id]; const y = ST.year(T.day), a = g && g[3] >= 0 ? P(g[3]) : null; return (g ? (g[2] ? 'Nobody comes' : g[1] === y ? 'Flowers this year' + (a ? ', from ' + a.fn : '') : g[1] === y - 1 ? 'Flowers last year' : '') : '') + (ST.served(p) ? (g && (g[2] || g[1] >= y - 1) ? ' · ' : '') + 'A flag: served' : ''); };
  // ---------- farms are family land, and the mill hands' strike (S9-C, R52, R54) ----------
  // A farm's own card: { title, rows: [[label, words]] }.
  W.farmCard = (l) => {
    if (l.k !== 'farm' || l.ac == null || (!l.ac && l.sold == null)) return null; const rows = [], old = l.wy && l.wy.length ? l.wy[l.wy.length - 1] : null;
    if (l.corp) return { title: 'Company land', rows: [['Acres', ST.num(l.ac)], ['A company has had it since', l.fs > 0 ? String(ST.year(l.fs)) : 'some years back']].concat(old ? [['It was', 'the ' + old[0] + ' place']] : []) };
    const s = l.sold != null && l.biz && l.biz.closed && ST.T.L[l.sold] && ST.T.L[l.sold].k === 'farm' ? ST.T.L[l.sold] : null;
    if (l.ac) rows.push(['Acres', ST.num(l.ac)]); if (s) rows.push(['The house', 'The fields went to ' + ST.plName(s)]); else if (!l.ac) rows.push(['The house', 'The fields were sold off']); else if (l.fs > 0) rows.push(['Family land since', String(ST.year(l.fs))]);
    return { title: l.fam ? 'The ' + l.fam + ' place' : 'Farm land', rows: rows };
  };
  // The herd on a farm, for its page (S21-C, D57): { t: one line, rows: [[label, words]], ev: what happened to it }, or null.
  W.herdCard = (l) => {
    const T = ST.T, b = l.biz, y = ST.year(T.day); if (l.k !== 'farm' || !b || b.closed || (!b.hd && !b.cats)) return null; const h = b.hd, rows = [], m = ST.ymd(T.day).m;
    if (!h) { const e = T.E.filter((x) => x.k === 'herdsale' && x.p === l.i).pop(); if (!e && !b.cats) return null; return { t: e ? 'No herd now. The last of it was sold in ' + ST.year(e.d) + '.' : 'No herd. Only crops.', rows: b.cats ? [['Barn cats', catsW(b.cats)]] : [], ev: e ? e.i : 0 }; }
    const milk = h.k === 'dairy'; rows.push([milk ? 'Milking' : 'Cattle', h.n + (h.n === 1 ? ' cow' : ' cows')]);
    if (milk && h.ck) rows.push(['The last milk check', ST.cash(h.ck, T.day)], ['A hundred pounds of milk', ST.cents(13.68 * ST.WY(y).milk, T.day)]); else if (!milk && h.ck) rows.push(['Cattle money last month', ST.cash(h.ck, T.day)]);
    if (h.mx > h.n * 1.25) rows.push(['The most it ever had', String(h.mx)]); if (b.cats) rows.push(['Barn cats', catsW(b.cats)]);
    const dg = T.A.filter((a) => !a.d && a.job === 'herd' && a.hh >= 0 && l.own >= 0 && P(l.own).hh === a.hh)[0]; if (dg) rows.push(['The dog that works them', dg.n]);
    const e = h.sick && h.ev > 0 && T.ei[h.ev] ? T.ei[h.ev] : null;
    return { t: (m === 1 || m === 2 ? 'Calving season. A light in the barn at three in the morning is only that.' : milk ? 'They are milked at five in the morning and five at night, every day there is.' : m > 3 && m < 10 ? 'Out on the grass till the calves are sold in October.' : 'In close to the barn for the winter.') + (e && T.day - e.d < 1500 ? ' It lost half in ' + ST.year(e.d) + ' and is coming back slowly.' : ''), rows: rows, ev: e && T.day - e.d < 1500 ? e.i : 0 };
  };
  const catsW = (n) => (n > 9 ? 'About ' + n + ', at last count' : numw(n)) + '. ' + (n > 6 ? 'Nobody feeds them on purpose' : 'They earn it');
  // A dog's work (S21-C): { job, rows, t }, or null.
  W.dogJob = (a) => {
    if (!a.job || a.d) return null; const T = ST.T, l = T.L.find((q) => q.k === 'farm' && q.biz && !q.biz.closed && q.biz.hd && q.own >= 0 && P(q.own).hh === a.hh), rows = [], done = !!a.fx.fl;
    if (a.job === 'herd') return { rows: [['Job', done ? 'Too old for the cows now' : a.tr & 8 ? 'Brings the cows in' : 'Learning the cows']].concat(l ? [['Looks after', l.biz.hd.n + ' head']] : []), t: a.tr & 8 ? '' : 'Nobody has shown ' + ST.apro(a, 'him') + ' how yet. ' + ST.apro(a, 'He') + ' has ideas of ' + ST.apro(a, 'his') + ' own.' };
    rows.push(['Job', done ? 'Too old to hunt now' : a.tr & 16 ? 'Coonhound, Saturday nights from October' : 'A hound that hasn’t learned to tree yet']);
    if (a.rp) { rows.push(['Coons treed', String(a.rp[0])], ['Best night', cap(ST.NUMC(a.rp[1])) + ', ' + ST.MON[ST.ymd(a.rp[2]).m] + ' ' + ST.year(a.rp[2])]); const p = ST.houndPrice(a); if (p > 250 && !done) rows.push(['What another hunter would give', ST.cash(p, T.day)]); }
    return { rows: rows, t: a.rp && a.rp[1] > 8 && !done ? 'People have asked. ' + ST.apro(a, 'He') + '’s not for sale.' : '' };
  };
  // What a farm's owner owes on the land: only the player knows.
  W.landDebt = (p) => {
    const T = ST.T; if (!p || p.d || p.aw || !p.job || p.job.role !== 'owner') return null; const l = T.L[p.job.pl]; if (!l || l.k !== 'farm' || !ST.farmDebt) return null;
    const fd = ST.farmDebt(l), v = ST.landV(l, T.day); if (!(fd > 500)) return null; const f = fd / Math.max(1, v), h = l.fh >= 0 ? T.H[l.fh] : null, ev = h && h.why.land != null && T.ei[h.why.land] ? h.why.land : -1;
    return { text: 'Owes the bank ' + ST.cash(Math.round(fd / 100) * 100) + ' on the farm.', sub: 'The land is worth about ' + ST.cash(Math.round(v / 1000) * 1000) + '. ' + (f > 0.8 ? 'That is too close. The bank could call it in.' : f > 0.55 ? 'One bad price for land and it gets tight.' : 'It is under control.'), ev: ev };
  };
  // The strike going on now, for Today: { ev, t, sub, cr }.
  W.strike = (now) => {
    const T = ST.T, l = T.L[T.millId], S = l && l.biz && l.biz.stk; if (!S || !T.ei[S.ev] || !ST.visible(T.ei[S.ev], now)) return null;
    const n = ST.strikers(T).length, cr = S.cr.map(P).filter((p) => p && p.why.scab != null && T.ei[p.why.scab] && ST.visible(T.ei[p.why.scab], now)), nm = cr.map((p) => ST.full(p));
    return { ev: S.ev, t: 'Day ' + (now.day - S.d + 1) + ': ' + (n === 1 ? 'one hand' : numw(n).toLowerCase() + ' hands') + ' still out', sub: !cr.length ? 'Nobody has crossed the line.' : (cr.length > 3 ? nm.slice(0, 2).join(', ') + ' and ' + (cr.length - 2) + ' more' : ST.list(nm)) + (cr.length === 1 ? ' has' : ' have') + ' crossed the line.', cr: cr };
  };
  // How a strike ended, on the day it did and the day after: the event, or null.
  W.strikeEnded = (now) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0 && E[i].d >= now.day - 1; i--) if (E[i].k === 'strikeend' && ST.visible(E[i], now)) return E[i]; return null; };
  // The bad check list by the register (S22-B, D79): [{ t: "D. Keller", n: "$45", paid: "Paid, thank you Doug", ev }], newest first.
  W.checkList = (l, now) => {
    const T = ST.T, b = l && l.biz; if (!b || b.closed || !b.bc) return [];
    return b.bc.filter((r) => P(r[0]) && T.ei[r[4]] && ST.visible(T.ei[r[4]], now)).map((r) => ({ t: P(r[0]).fn[0] + '. ' + ST.lnAt(P(r[0]), r[4]), n: ST.cash(r[1], r[2]), paid: r[3] ? 'Paid, thank you ' + P(r[0]).fn : '', ev: r[4], id: r[0] })).reverse();
  };
  // What somebody knows through the job (S22-B, D77, p.kw), for Only you know: [{ t, sub, ev }]. Never about anyone under 18.
  const KWT = {
    pain: (q, s, y) => q.fn + ' has filled ' + s.fn + '’s pain pills every month since ' + y + '.', nerve: (q, s, y) => q.fn + ' has filled ' + s.fn + '’s nerve pills since ' + y + '.',
    affair: (q, s) => s.fn + ' talks in the chair. ' + q.fn + ' knows about ' + (P(s.afr) ? P(s.afr).fn : 'the other one') + '.', preg: (q, s) => q.fn + ' knows ' + s.fn + ' is expecting. ' + s.fn + ' hasn’t told people yet.',
    red: (q, s) => q.fn + ' has seen the ' + s.ln + ' account. It’s below zero.', stash: (q, s, y) => s.fn + ' has taken a little back in small bills every week since ' + y + '. ' + q.fn + ' counts it out.',
    drink: (q, s) => q.fn + ' pours, so ' + q.fn + ' knows how many ' + s.fn + ' really has.', empt: (q, s, y) => q.fn + ' saw the empties behind the furnace at ' + s.fn + '’s in ' + y + '.', loot: (q, s, y) => q.fn + ' saw a box in ' + s.fn + '’s basement in ' + y + ' that never belonged to ' + s.fn + '.',
    back: (q, s) => q.fn + ' has seen ' + s.fn + '’s ' + (s.hh >= 0 && ST.veh(ST.T.H[s.hh]) && ST.isCar(ST.veh(ST.T.H[s.hh])) ? 'car' : 'truck') + ' in the back lot of the motel, by room 9. It isn’t in the book.', deer: (q, s) => q.fn + ' picked deer hair out of the grille. ' + s.fn + ' hit a deer in ' + ST.year(ST.T.day) + '.',
    beer: (q, s, y) => q.fn + ' fixed what ' + s.fn + ' wrecked in ' + y + '. The cab smelled of beer.'
  };
  // The motel (S22-C, D78): who is staying, the register, and whose truck is in the back lot tonight, which only the clerk and you know.
  // { room: [{ id, rm, t }], book: [{ t, sub, ev }], back: [{ t, id, q }] } or null.
  const upD = (d) => ST.dateStr(d).split(',')[0];
  W.register = (l, now) => {
    const T = ST.T, b = l && l.biz; if (!b || b.closed || l.k !== 'motel') return null; const o = { room: [], book: [], back: [] };
    ST.roomers(T, l).forEach((x) => o.room.push({ id: x[0].id, rm: x[1], t: 'Since ' + upD(x[2]) + (x[3] === 'fire' ? ', until there is a house again' : x[3] === 'apart' ? ', after the separation' : ', after the divorce') }));
    (b.reg || []).forEach((r) => { const e = r[4] > 0 ? T.ei[r[4]] : null, p = o.book[o.book.length - 1]; if (r[0] > now.day || (e && !ST.visible(e, now))) return; if (p && p.d === r[0] && p.c === r[2]) { p.rm.push(r[3]); return; } o.book.push({ d: r[0], c: r[2], n: r[1], rm: [r[3]], ev: e ? e.i : -1, in: r[0] + r[1] > now.day }); });
    o.book = o.book.reverse().map((r) => ({ t: cap(ST.D.GUESTS[r.c]), sub: upD(r.d) + ', ' + (r.n === 1 ? 'one night' : numw(r.n).toLowerCase() + ' nights') + (r.in ? '. Still here' : ''), rm: (r.rm.length > 1 ? 'Rooms ' : 'Room ') + ST.list(r.rm.sort((a, c) => a - c).map(String)), ev: r.ev }));
    const seen = {}; b.staff.forEach((i) => { const q = P(i); (q && q.kw || []).forEach((r) => { const s = P(r[0]); if (r[1] !== 'back' || r[4] !== l.i || seen[r[0]] || !s || !ST.kwNow(T, r)) return; seen[r[0]] = 1; const v = s.hh >= 0 ? ST.veh(T.H[s.hh]) : null, w = v && ST.isCar(v) ? 'car' : 'truck'; o.back.push({ id: s.id, q: q.id, t: (T.council.mayor === s.id ? 'The mayor’s ' : T.council.seats.indexOf(s.id) >= 0 ? (s.sex === 'f' ? 'Councilwoman’s ' : 'Councilman’s ') : 'Somebody’s ') + w + ' in the back lot again. Room 9.' }); }); });
    return o;
  };
  // What is in the bays of the garage (S22-C, D80): [{ v (the vehicle, or null: a stranger's), who, t, sub, ev }].
  const bayE = (r, now) => { const e = r[4] > 0 ? ST.T.ei[r[4]] : null; return !e || ST.visible(e, now); };
  W.bays = (l, now) => (!l || l.k !== 'garage' || !l.biz || l.biz.closed ? [] : (l.biz.bay || []).filter((r) => r[1] <= now.day && bayE(r, now)).map((r) => {
    const v = r[0] ? ST.vehAt(r[0]) : null, h = v ? ST.T.H[v.own[v.own.length - 1][0]] : null, d = now.day - r[1];
    return { v: v, who: h ? h.i : -1, t: v ? cap(ST.yrMk(v)) + ', the ' + ST.plural(ST.hhName(h)) + '’' : 'A car from off the highway', sub: 'Waiting on ' + ST.partW(r[2]) + ' from Milford. In since ' + upD(r[1]) + (d > 13 ? ', ' + numw(Math.floor(d / 7)).toLowerCase() + ' weeks now' : ''), due: r[3] <= now.day ? 'Today' : r[3] - now.day > 6 ? 'No word' : 'Due ' + ST.DOW[ST.ymd(r[3]).dow], ev: r[4] > 0 && ST.T.ei[r[4]] ? r[4] : -1 };
  }));
  W.inBay = (v, now) => { const r = ST.inBay(v); return r && (!now || bayE(r, now)) ? r : null; };
  W.jobKnows = (p) => {
    const T = ST.T, out = []; if (!p || p.d || !p.kw) return out;
    p.kw.forEach((r) => {
      const s = P(r[0]), f = KWT[r[1]], e = r[2] > 0 ? T.ei[r[2]] : null; if (!s || !f || ST.age(s, T.day) < 18 || !ST.kwNow(T, r)) return;
      const m = s.sp >= 0 && !s.sep && P(s.sp) && !P(s.sp).d ? P(s.sp) : null, u = e && ST.KWR[r[1]] ? ST.rumourOf(T, e.i, s) : null, dark = m && m.id !== p.id && r[1] !== 'red' && r[1] !== 'preg' && !(u && u.kn[m.id] != null);
      out.push({ t: W.adult(f(p, s, ST.year((r[1] === 'pain' || r[1] === 'stash') && e ? e.d : r[3]))), sub: dark ? 'His wife doesn’t know.'.replace('His', cap(ST.pro(s, 'his'))).replace('wife', m.sex === 'f' ? 'wife' : 'husband') : '', ev: e ? e.i : -1, id: s.id });
    });
    return out;
  };
  // How a slip at work went (a 'leak'), for Only you know: who said it, and to whom.
  W.leakLine = (e) => { const q = e && P(e.w[0]), s = e && P(e.w[1]), o = e && P(e.x.to); return !q || !s ? '' : W.adult('It was ' + ST.full(q) + '. ' + cap(ST.pro(q, 'he')) + ' knew it through the job, and let it slip' + (o ? ' to ' + ST.full(o) : '') + '.'); };
  // The mill in full (S22-A, D71), for its page: who it sells to, its three lines, and the board at the gate.
  // { cu: [{ n, t, r, big, ev }], lines: [{ t, r }], days (null when somebody was hurt later today), rec, ev }, or null when it is shut.
  W.mill = (now) => {
    const T = ST.T, l = T.L[T.millId], b = l && l.biz; if (!b || b.closed || !b.cu || !b.ln) return null;
    const seen = (i) => i > 0 && T.ei[i] && ST.visible(T.ei[i], now), sum = b.cu.reduce((n, r) => n + r[1], 0), y = ST.year(now.day), n = [0, 0, 0];
    b.staff.forEach((id) => { const k = ST.lineOf(T, P(id)); if (k >= 0) n[k]++; });
    const cu = b.cu.slice().sort((a, c) => c[1] - a[1]).map((r, i) => ({ n: ST.custName(r[0]), t: cap(ST.custMakes(r[0])) + (i === 0 && r[1] / sum > 0.35 ? ', the big one' : ''), r: Math.round(100 * r[1] / sum) + '%', u: 'Until ' + ST.year(r[2]), ev: seen(r[3]) && T.ei[r[3]].k === 'newcustomer' ? r[3] : -1 }));
    const lines = b.ln.map((r, k) => { const a = y - r[1]; return { t: 'Line ' + ST.D.MILLLINE[r[0]][0] + ': ' + ST.D.MILLLINE[r[0]][1], sub: (a < 2 ? 'New' : r[1] < T.founded ? 'From ' + r[1] + ', older than the mill' : a > 24 ? 'From ' + r[1] + ', and it shows' : 'From ' + r[1]) + (k === ST.oldLine(b) && b.ln.every((q, j) => j === k || q[1] - r[1] >= 8) ? '. The one that hurts people.' : ''), r: n[k] === 1 ? '1 hand' : n[k] + ' hands' }; });
    const e = seen(b.sbe) ? T.ei[b.sbe] : null, days = b.sbe > 0 && !e && T.ei[b.sbe] ? null : Math.max(0, now.day - b.sb), lc = seen(b.lc) && now.day - T.ei[b.lc].d < 1461 ? T.ei[b.lc] : null;
    return { cu: cu, lines: lines, days: days, rec: Math.max(b.sbr || 0, days || 0), ev: e, lost: lc };
  };
  // The board went back to zero in the last three days after a year or more (Today), or null.
  W.boardZero = (now) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0 && E[i].d >= now.day - 2; i--) if (E[i].k === 'board' && !E[i].x.up && E[i].x.n >= 365 && ST.visible(E[i], now)) return E[i]; return null; };
  // The search going on at this hour (S8-C, R44), or null.
  W.searching = (now) => { const s = ST.T.search; return s && s.d === now.day && now.hour >= s.h0 && now.hour < s.h1 && ST.T.L[s.pl] && P(s.p) ? s : null; };
  // Crossed the picket line: a plain fact, for good. { t, sub, ev }
  W.crossedLine = (p) => { let i = p.why ? p.why.scab : null; if (i == null && p.d) { const E = ST.T.E; for (let n = E.length - 1; n >= 0; n--) if (E[n].k === 'crossed' && E[n].w[0] === p.id) { i = E[n].i; break; } } /* (the lighter save drops the reasons of the long dead) */ const e = i != null ? ST.T.ei[i] : null; return e && e.k === 'crossed' ? { t: 'Crossed the picket line', sub: ST.year(e.d) + ', day ' + e.x.n + ' of the strike', ev: i } : null; };

  // ---------- football, the fair and the time capsule (S9-B, R59, R60, R65) ----------
  // The season to show: this fall's from August 15, else the last one kept.
  W.season = (now) => {
    const T = ST.T, y = ST.ymd(now.day).y, s = T.team[y] && T.team[y].sched ? [y, T.team[y]] : T.team[y - 1] && T.team[y - 1].sched ? [y - 1, T.team[y - 1]] : null; if (!s) return null;
    const played = (g) => g[5] != null && (g[2] < now.day || (T.ei[g[5]] ? ST.visible(T.ei[g[5]], now) : true)), t = s[1];
    let w = 0, l = 0; t.sched.forEach((g) => { if (played(g)) { if (g[3] > g[4]) w++; else l++; } });
    return { y: s[0], now: s[0] === y, w: w, l: l, title: t.title, co: t.co || '', games: t.sched.map((g) => ({ opp: g[0], home: g[1], d: g[2], us: g[3], them: g[4], ev: g[5] != null && T.ei[g[5]] ? g[5] : -1, done: played(g) })),
      rost: (t.rost || []).filter((r) => P(r[1])).map((r) => ({ p: P(r[1]), pos: ST.POSW[r[0]], out: r[2] })) };
  };
  // Us against another town: "We’re 12 and 9 against them."
  W.versus = (opp) => { const T = ST.T, r = T.N && opp === T.N.name ? [T.N.rec.w, T.N.rec.l] : (T.recs || {})[opp]; return !r || !(r[0] + r[1]) ? '' : 'We’re ' + r[0] + ' and ' + r[1] + ' against them.'; };
  // Tonight's game for Today, before and after it: { t, sub, ev } or null.
  W.tonight = (now) => {
    const T = ST.T, c = ST.ymd(now.day); if ((c.dow !== 5 && c.dow !== 6) || !ST.gameLine || T.flags.schoolClosed) return null;
    const g = ST.gameLine(T, c.dow === 6 ? now.day - 1 : now.day); if (!g) return null;
    const mv = ST.gameMoved(T, c.dow === 6 ? now.day : now.day + 1), s = W.season(now); if (c.dow === 6 && !mv) return null;
    const x = g[5] != null && T.ei[g[5]] ? T.ei[g[5]] : null;
    if (x && x.d <= now.day && ST.visible(x, now)) return { t: (g[3] > g[4] ? 'We beat ' : 'We lost to ') + g[0] + ', ' + g[3] + ' to ' + g[4], sub: s ? cap(numw(s.w).toLowerCase()) + (s.w === 1 ? ' win' : ' wins') + ' and ' + numw(s.l).toLowerCase() + (s.l === 1 ? ' loss' : ' losses') + ' so far.' : '', ev: x.i };
    if (g[5] != null) return null;
    const rec = W.versus(g[0]), sub = (g[1] ? '' : c.dow === 6 ? 'Half the cars in town are gone. ' : 'The buses leave at five. ') + rec;
    return c.dow === 5 && mv ? { t: 'No game tonight: moved to Saturday at one', sub: (g[1] ? g[0] + ' comes here. ' : 'At ' + g[0] + '. ') + rec, ev: -1 }
      : { t: (c.dow === 6 ? 'At one: ' : 'Tonight: ') + (g[1] ? g[0] + ', here' + (c.dow === 5 ? ' at seven' : '') : 'at ' + g[0]), sub: sub.trim(), ev: -1 };
  };
  // Fair week on Today: what has happened, then what is still to come (Thursday to Sunday). Rows { t, sub, ev, id }.
  W.fairWeek = (now) => {
    const T = ST.T, y = ST.ymd(now.day).y; if (!ST.fairSat) return []; const s = ST.fairSat(y); if (now.day < s - 3 || now.day > s + 1) return [];
    const out = [], f = (k) => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= s - 3; i--) if (T.E[i].k === k && ST.visible(T.E[i], now)) return T.E[i]; return null; }, W1 = { champion: ['The 4-H judging', s - 2, 11], auction: ['The auction', s - 1, 14], fairqueen: ['The fair queen', s - 1, 20], fair: ['The pie contest', s, 14], derby: ['The demolition derby', s, 20] };
    Object.keys(W1).forEach((k) => { const e = f(k), x = W1[k]; if (e) out.push({ t: ST.text(e).replace(/\.$/, ''), sub: x[0], ev: e.i, id: e.w[0] }); else if (now.day < x[1] || (now.day === x[1] && now.hour < x[2])) out.push({ t: x[0], sub: (x[1] === now.day ? 'Today' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][ST.ymd(x[1]).dow]) + ' at ' + ST.clock(x[2]), ev: -1, id: -1 }); });
    return out;
  };
  // Past fairs for the park's page, the newest first: { y, parts: [[id, what]] }.
  W.fairs = (n) => {
    const T = ST.T, fy = T.fy || {}; return Object.keys(fy).map(Number).sort((a, b) => b - a).slice(0, n).map((y) => { const f = fy[y], parts = [], add = (id, w) => { if (id >= 0 && P(id)) parts.push([id, w]); };
      add(f.champ, f.ck === 'quilt' || f.ck === 'garden' ? 'best in show, ' + ST.FAIRW[f.ck] : 'grand champion ' + (ST.FAIRW[f.ck] || '')); add(f.pie, 'best pie'); add(f.queen, 'fair queen'); (f.ribbons || []).forEach((r) => add(r[0], 'ribbon, ' + (ST.FAIRW[r[1]] || r[1]))); return { y: y, parts: parts }; }).filter((x) => x.parts.length);
  };
  // What a child is bringing to the fair: "Raising a steer for the fair".
  W.fairOf = (p) => (p.fp && !p.d && !p.aw ? (p.fp.k === 'quilt' ? 'Sewing a quilt for the fair' : p.fp.k === 'garden' ? 'Growing vegetables for the fair' : 'Raising a ' + ST.FAIRW[p.fp.k] + ' for the fair') : '');
  // Why a shop owner bid so much at the fair.
  W.bidWhy = (e) => { const o = P(e.w[1]), q = P(e.x.par); if (!o || !q) return ''; return e.x.by === 'owes' ? o.fn + ' owed ' + ST.full(q) + ' a favor.' : e.x.by === 'friend' ? o.fn + ' and ' + ST.full(q) + ' are friends.' : 'The ' + P(e.w[0]).ln + ' family is well thought of.'; };
  // The capsule an event buried or opened, item by item: who, what kind, the words (only once it is opened), who read it.
  const CAPK = { letter: 'A letter from the mayor', stub: 'A pay stub from the mill', photo: 'A photo', drawing: 'A child’s drawing', oldletter: 'A letter from the oldest woman in town' };
  W.capsule = (e) => {
    const T = ST.T, c = (T.cap || []).find((x) => x.ev === e.i || x.done === e.i); if (!c) return null; const op = c.done === e.i, oe = op ? e : null;
    return { y: c.y, open: c.open, opened: op, items: c.items.map((x, i) => { const p = P(x[0]), rd = oe && oe.x.rd ? P(oe.x.rd[i]) : null; return { p: p, k: CAPK[x[1]] || 'Something', t: op ? x[2].replace(/\$\d[\d,.]*/g, (m) => (ST.MARK ? '⟦$⟧' : '') + m) : '', now: op ? (p.d ? ST.jobLine(p) : p.aw ? ST.jobLine(p) : 'Still here. ' + ST.jobLine(p)) : '', by: rd && rd !== p ? 'Read out by ' + ST.full(rd) : '' }; }) };
  };
  W.capNext = () => { const T = ST.T, c = (T.cap || []).filter((x) => !x.done)[0]; return c && T.ei[c.ev] ? { y: c.y, open: c.open, ev: c.ev } : null; };
  W.skipBig = (T, from, follow, now) => {
    const ok = (e) => e && ST.visible(e, now) && ST.printable(e) && !W.hushed(e) && !ST.dupe(e);
    const e = ST.TIME && ST.TIME.biggest ? ST.TIME.biggest(T, from, follow) : null;
    if (ok(e)) return e;
    let best = null, bv = -1;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].i > from; i--) {
      const x = T.E[i]; if (x.m < 2 || !ok(x)) continue;
      const v = x.m * 10 + (x.k === 'worldday' ? 6 : 0) + (x.k === 'tornout' ? 1 : 0) + (x.k === 'herdsale' ? 5 : 0) + (x.k === 'robbery' ? 4 : 0) + ((follow || []).length && x.w.some((id) => follow.indexOf(id) >= 0) || W.anEv(x) || W.shopEv(x) ? 15 : 0);
      if (v > bv) { bv = v; best = x; }
    }
    return best;
  };
  // How many stories a skip had that can be told by now (all sizes): Roger counts them when nothing big happened.
  // (app.js counts what Catch up will show instead, when the skip made a Since you left.)
  W.skipCount = (T, from, now) => {
    let n = 0;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].i > from; i--) { const x = T.E[i]; if (x.m >= 1 && ST.visible(x, now) && ST.printable(x) && !W.hushed(x) && !ST.dupe(x)) n++; }
    return n;
  };
  const gone = (days) => (days === 1 ? 'A day gone.' : days === 7 ? 'A week gone.' : cap(numw(days).toLowerCase()) + ' days gone.');
  // Roger while the days go by (asleep), and when he wakes: what the time was, then the biggest thing in it.
  // end: { e (the event or null), days, stopped, hrs, n (how many stories there were to tell) }.
  W.skipSay = (end, k) => {
    if (!end) return { text: k === 7 ? 'Wake me when the week is over.' : 'Wake me tomorrow.', pose: 'sleep' };
    const lead = end.stopped ? 'Stopped after ' + (ST.UI && ST.UI.span ? ST.UI.span(Math.max(1, end.hrs || 1)) : 'a while') + '.' : gone(end.days);
    if (!end.e) {
      const n = end.n || 0;
      if (!n) return { text: lead + ' ' + W.vary('skip:none', ['Not a thing happened. Not one.', 'Nothing happened at all.', 'Not a single thing happened.'], end.days + ':' + (end.hrs || 0)), pose: 'idle' };
      const lt = n === 1 ? 'one little thing' : numw(n).toLowerCase() + ' little things';
      return { text: lead + ' ' + W.vary('skip:small', ['Nothing big, but ' + lt + ' happened.', 'Nothing big. Just ' + lt + '.', 'Only ' + lt + ', nothing big.'], end.days + ':' + n), pose: 'talk' };
    }
    if (W.hushRoger(end.e)) return { text: lead + ' ' + QUIETK.text, pose: QUIETK.pose };
    if (end.e.k === 'robbery') return { text: lead + ' Somebody robbed ' + (end.e.p >= 0 ? ST.plWord(ST.T.L[end.e.p], end.e.d) : 'a shop') + ' at closing. ' + (P(end.e.w[0]) ? P(end.e.w[0]).fn + ' is all right.' : 'Nobody was hurt.'), pose: 'sad' };
    if (end.e.k === 'tornout') return { text: lead + ' ' + (P(end.e.w[1]) ? ST.full(P(end.e.w[1])) : 'Somebody') + ' burned a page out of the book, and a family owes nothing.', pose: 'blush' };
    if (end.e.k === 'herdsale') return { text: lead + ' The ' + ST.plural(end.e.x.fam) + ' sold the last of the herd.', pose: 'sad' };
    if (end.e.k === 'towndogdied') return { text: lead + ' The town dog died. ' + ST.apro(end.e.x, 'He') + ' was everybody’s dog.', pose: 'sad' };
    const t = end.e.k === 'churchsplit' ? W.headline(end.e) + '. Half the choir walked out.' : W.historyLine(end.e) || W.headline(end.e);
    return { text: lead + ' ' + t, pose: W.poseFor(end.e) };
  };
  // ---------- The Ledger's editor (S11-B, R80) ----------
  // How the paper reads under this editor, from who they are: "Kind, mostly. Bad news runs short."
  W.edTone = (p) => {
    const t = p.t, TR = ST.D.TR;
    if (t[TR.temper] > 64) return 'Sharp. The editorials run long.';
    if (t[TR.kind] > 64) return 'Kind, mostly. Bad news runs short.';
    if (t[TR.trad] > 64) return 'Set in its ways. A good deal about how things used to be.';
    if (t[TR.nosy] > 64) return 'Knows everybody’s business, and prints most of it.';
    return t[TR.wit] > 60 ? 'Dry, and careful with a comma.' : 'Plain. Who, what, where and when.';
  };
  // What a story weighs in the paper: a size less when the editor went easy on family, one more for a person they can't stand.
  W.paperM = (e) => e.m - (e.x && e.x.soft ? e.x.soft : 0);
  W.paperNews = (from, to, now, min) => { const evs = ST.news(from, to, now, Math.max(1, min - 1)).filter((e) => W.paperM(e) >= min || (min === 1 && e.m === 1)); return evs.some((e) => e.x && e.x.soft) ? evs.map((e, i) => [W.paperM(e), i, e]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((r) => r[2]) : evs; };
  // The first lines of a letter in the paper, a few ways each, always the same for the same letter.
  const LETTER = {
    yes: ['We have talked about {i} long enough. Vote yes and be done.', 'If this council can’t say yes to {i}, I’d like to know what it is for.', 'I’m for {i}, and I don’t care who knows it.'],
    no: ['Nobody asked me about {i}.', '{I}? With whose money?', 'I have lived here long enough to know we don’t need {i}.'],
    reply: ['I read your editorial twice. It was wrong both times.', 'You’ve had your say about {i}. Now I’ll have mine.', 'Whoever wrote that editorial has never had to live with it.'],
    vote: ['The council got it wrong on {i}, and they know it.', 'I sat through the whole meeting. I want my evening back.', 'Remember that vote on {i} when they come asking for yours.'],
    grudge: ['I won’t say the name. Everybody knows the name.', 'Some people in this town ought to be ashamed.', 'I’ve kept quiet about this as long as I mean to.'],
    wx: ['You call that a record? You should have been here in {y}.', 'It was worse in {y}. I was there and I have the pictures.'],
    plow: ['We pay taxes on {s} too.', 'If the plow driver has lost {s}, I can draw him a map.']
  };
  W.letterLine = (e) => {
    const x = e.x, k = x.t === 'issue' ? (x.sd > 0 ? 'yes' : 'no') : x.t, r = LETTER[k] || LETTER.grudge, i = x.k && ST.D.ISSUES[x.k] ? ST.issueW(x) : '';
    return W.adult(r[Math.floor(ST.hash(e.w[0], e.d, 61) * r.length)].replace('{i}', i).replace('{I}', cap(i)).replace('{y}', x.y).replace('{s}', x.st));
  };
  // ---------- Notices: the board by the door, and the paper's classifieds (D76) ----------
  // What somebody would pin up, from the last `days` days: { d the day, t the words, s who to ask, ev the story behind it,
  // pl or who when it has none, c 1 only in the paper }. Newest first. Nothing is saved, nothing is made up.
  const LESSON = { quilt: 1, guitar: 1, piano: 1, paint: 1, sing: 1, wood: 1, bake: 1, fish: 1 };
  const LESW = {
    quilt: ['Quilting lessons. Bring your own scissors.', 'Quilters wanted, Thursdays. We talk more than we sew.', 'Learn to quilt before winter.'], guitar: ['Guitar lessons. Beginners fine. Quitters not.', 'Three chords by Christmas or your money back.', 'Guitar lessons on my porch.'],
    piano: ['Piano lessons, after school. You will practice.', 'Piano lessons. The piano is old and so am I.', 'Piano. Children and patient adults.'], paint: ['Painting lessons. Wear something old.', 'Paint a barn. We start with the sky.', 'Watercolor on Saturdays. Bring a jar.'],
    sing: ['Singing lessons. Everybody can. Some shouldn’t yet.', 'Voice lessons. We start with breathing.', 'Learn to sing the high part.'], wood: ['Learn to build a chair that doesn’t wobble.', 'Woodworking, one evening a week. Bring ten fingers.', 'Build your own table. I have the saw.'],
    bake: ['I’ll teach you to make a pie crust. Two afternoons.', 'Bread from scratch. Come hungry.', 'Learn my grandmother’s rolls.'], fish: ['Teach your kid to fish. I supply the worms.', 'Fly tying at my kitchen table.', 'Fishing lessons. Mostly you learn to wait.']
  };
  const RENTW = ['No loud dogs.', 'First and last month down.', 'Roof is new.', 'No smokers.', 'Pets fine, within reason.', 'Come look any evening.'];
  W.truckAsk = (t, y) => Math.round(ST.vehWorth(t, y) / 50) * 50; // (what they sell for in town: sim17.js)
  W.notices = (now, days) => {
    const T = ST.T, y = ST.ymd(now.day).y, out = [], from = now.day - days, seen = {}, alive = (p) => p && !p.d && here(p) && !p.aw && ST.age(p, now.day) >= 18;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from; i--) {
      const e = T.E[i], x = e.x || {}, p = P(e.w[0]); if (!p || !ST.visible(e, now)) continue;
      if (e.k === 'laidoff' && alive(p) && !p.job && p.st !== 'commute') {
        const h = ST.HH(p), t = h && ST.veh(h); if (!t || seen[h.i]) continue; seen[h.i] = 1; const mk = ST.truckMk(t.mk, t.y);
        out.push({ d: e.d, ev: e.i, k: 'truck', t: 'For sale: ’' + String(t.y).slice(2) + ' ' + mk + ', ' + (t.c > 65 ? 'runs good' : t.c > 30 ? 'runs' : 'runs most days') + '. ' + ST.cash(W.truckAsk(t, y), now.day) + '.', s: 'Ask for ' + p.fn + '.' });
      } else if (e.k === 'soldtruck') out.push({ d: e.d, ev: e.i, k: 'sold', t: 'The ' + ST.truckMk(x.mk, x.y) + ' is sold. Please stop calling.', s: p.fn + ' ' + p.ln, c: 1 });
      else if (e.k === 'benefit') out.push({ d: e.d, ev: e.i, k: 'thanks', t: 'To everybody who came to the supper: thank you. We won’t forget it.', s: 'The ' + p.ln + ' family' });
      else if (e.k === 'pet' && x.k === 'found' && P(e.w[1])) out.push({ d: e.d, ev: e.i, k: 'pet', t: cap(x.n) + ' is home. You can stop looking. Thank you, ' + P(e.w[1]).fn + '.', s: 'The ' + p.ln + ' family' });
      else if (e.k === 'founddog' && P(e.w[1])) out.push({ d: e.d, ev: e.i, k: 'pet', t: x.n + ' is home. You can stop looking. Thank you, ' + P(e.w[1]).fn + '.', s: 'The ' + p.ln + ' family' });
      else if (e.k === 'will') out.push({ d: e.d, ev: e.i, k: 'will', t: 'Notice: anyone with a claim on the estate of ' + ST.full(p) + ', call at town hall by the first.', s: 'Town clerk', c: 1 });
      else if (e.k === 'sideshop' && alive(p)) out.push({ d: e.d, ev: e.i, k: 'side', t: 'Fixing done at my place. If I can’t fix it I won’t charge you.', s: 'Ask for ' + p.fn + '.' });
    }
    // An estate sale coming up on a Saturday (S20-B, D93).
    (T.todo || []).forEach((t) => { if (t.k !== 'estatesale' || t.d <= now.day || t.d - now.day > 14) return; const p = P(t.p), l = T.L[t.pl]; out.push({ d: Math.max(from, t.d - 14), ev: T.ei[t.ev] ? t.ev : 0, k: 'estate', t: 'Estate sale: the late ' + ST.fullS(p) + ' Everything goes. ' + ST.dateStr(t.d).split(',')[0] + ' at nine' + (l ? ', on ' + l.st : '') + '.', s: 'Cash only' }); });
    // A dog that is out (S18-B, D53): a poster while it is.
    (T.lan || []).forEach((r) => { const a = ST.animal(r[0]), L = W.lostNow(a, now), e = L && T.ei[L.ev], h = T.H[r[1]], o = h && ST.adults(h).filter(alive)[0]; if (L && e && o) out.push({ d: Math.max(L.since, from), ev: ST.visible(e, now) ? e.i : 0, who: o.id, k: 'lost', t: 'Lost dog: ' + a.n + ', ' + ST.breedW(a) + '. ' + (a.tm & 2 ? 'Shy. Don’t chase ' + ST.apro(a, 'him') + ', just sit down.' : a.tm & 4 ? 'Friendly. ' + ST.apro(a, 'He') + '’ll come to anybody with food.' : 'Answers to ' + ST.apro(a, 'his') + ' name when ' + ST.apro(a, 'he') + ' feels like it.') + (h.sav > 2000 ? ' Reward.' : ''), s: 'Ask for ' + o.fn + (h.pl >= 0 ? ' on ' + T.L[h.pl].st : '') + '.' }); });
    // A litter ready to go (S18-A, D52): free, or a little money when both sides are the same breed.
    (T.A || []).forEach((a) => {
      const r = a.lt && !a.d && a.hh >= 0 ? a.lt[a.lt.length - 1] : null, d = r ? r[0] + 42 : 0; if (!r || !(r[3] > 0) || now.day < d) return; const h = T.H[a.hh], f = P(ST.favOf(a)), o = alive(f) && f.hh === h.i ? f : ST.adults(h).filter(alive)[0], e = T.ei[r[4]]; if (!o) return;
      out.push({ d: Math.max(d, from), ev: e && ST.visible(e, now) ? e.i : 0, who: o.id, k: 'pups', t: 'Free to a good home: ' + ST.numS(r[3]) + ' ' + ST.PUPS(a.k, r[3]) + '. The mother is ' + (/^[aeiou]/.test(ST.breedW(a)) ? 'an ' : 'a ') + ST.breedW(a) + (a.tm & 4 ? ', and sweet.' : '.'), s: 'Ask for ' + o.fn + '.' });
    });
    // A supper coming up: the family's name is on it, and the story is why.
    (T.todo || []).forEach((t) => { if (t.k !== 'benefit' || t.d < now.day) return; const p = P(t.p), e = T.ei[t.ev]; if (p && !p.d && e && ST.visible(e, now) && !ST.hushed(e)) out.push({ d: Math.max(e.d, now.day - 1), ev: e.i, k: 'supper', t: 'Benefit supper for ' + ST.full(p) + ', ' + ST.dateStr(t.d, true) + '. Come hungry.', s: 'Bring a dish if you can.' }); });
    ST.helpWanted(now).forEach((w) => { const l = T.L[w.pl]; out.push({ d: w.since != null ? Math.max(w.since, from) : from, ev: w.ev || 0, pl: w.pl, k: 'help', t: 'Help wanted: ' + w.role + '. Ask inside.', s: cap(ST.plName(l)) }); });
    // Houses: for rent by somebody here, or for sale by whoever left it.
    T.L.forEach((l) => {
      if (l.k !== 'home' || l.hh.length || l.ruin || l.hold || l.ab) return; const lh = l.lord >= 0 ? T.H[l.lord] : null, o = lh && !lh.gone && lh.m.length ? P(lh.m[0]) : null;
      const rent = !l.sale && alive(o) && ST.rentals(lh).indexOf(l) >= 0; if (!l.sale && !rent) return;
      let ev = 0, d = l.sale || l.v || from; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= d - 3 && T.E[i].d >= now.day - 400; i--) { const e = T.E[i]; if (e.p === l.i && (e.k === 'boughtrent' || e.k === 'evicted') && !ST.hushed(e)) { ev = e.i; break; } }
      if (d > now.day - 200) out.push({ d: Math.max(d, from), ev: ev, pl: l.i, k: rent ? 'rent' : 'house', t: (rent ? 'House for rent on ' : 'House for sale on ') + l.st + '.', s: rent ? 'Ask for ' + o.fn + '. ' + RENTW[Math.floor(ST.hash(l.i, o.id, 78) * RENTW.length)] : T.bank && T.bank.away ? 'Call the bank in ' + (T.N ? T.N.name : 'Milford') + '.' : 'See the bank.' });
    });
    // Lessons: a few of those who are really good at something, others each month (four on the boards, two in the paper).
    const mo = ST.ymd(now.day).y * 12 + ST.ymd(now.day).m, tch = [];
    T.live.forEach((id) => { const p = P(id); if (!alive(p) || p.ill || p.jail || !p.hb) return; for (const k in LESSON) if (p.hb[k] > 80) { tch.push([ST.hash(id, mo, 77), p, k]); break; } });
    tch.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).filter((r, i, a) => a.findIndex((q) => q[2] === r[2]) === i).slice(0, days > 14 ? 4 : 2).forEach((r) => out.push({ d: from + Math.floor(r[0] * 6), ev: 0, who: r[1].id, k: 'lesson', t: LESW[r[2]][Math.floor(ST.hash(r[1].id, mo, 79) * LESW[r[2]].length)], s: 'Ask for ' + r[1].fn + '.' }));
    return out.map((r, i) => [r, i]).sort((a, b) => b[0].d - a[0].d || a[1] - b[1]).map((r) => r[0]);
  };
  // The board at the grocery and the feed store: eight at most from the last two months; never what only the paper carries.
  // With both shops open each card hangs on one of them (a benefit supper on both), so the two boards differ (S11 review).
  W.board = (now, lot) => {
    const T = ST.T, open = (k) => T.L.find((l) => l.k === k && l.biz && !l.biz.closed), g = open('grocery'), f = open('feed'), feed = !!(lot && f && lot.i === f.i), two = g && f && lot;
    return W.notices(now, 60).filter((n) => !n.c && (!two || n.k === 'supper' || (ST.hash(n.ev || 0, n.pl != null ? n.pl : -1, n.who != null ? n.who : n.t.length) < 0.4) === feed)).slice(0, 8);
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
