// Small Town: screens and cards for the deeper layers. Skills, health, school, circles, diaries, childhood,
// promises, debts, belongings, town money, cases, legends, and the town next door.
(function (ST) {
  'use strict';
  const D = ST.D, P = ST.P, here = ST.here, HH = ST.HH, X = ST.X, UI = ST.UI, esc = UI.esc, svg = UI.svg, linked = UI.linked, LINK = UI.LINK, erow = UI.erow, prow = UI.prow;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  const head = (eye, title, right, small) => '<div class="head">' + btn('back', null, 'rb', svg('back', 20), 'Back') + '<div class="htext"><div class="eye">' + eye + '</div><h1' + (small ? ' class="sm"' : '') + '>' + esc(title) + '</h1></div>' + (right || '') + '</div>';
  const shead = (label, right) => '<div class="shead"><span class="lbl">' + label + '</span>' + (right || '') + '</div>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const bar = (pct, col) => '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%;background:' + col + '"></i></div>';
  const nm = (id) => linked(LINK.p(id));
  const money = (v) => (v < 0 ? '−$' : '$') + ST.num(Math.abs(v));
  const secret = '<span class="tag sec">Only you know</span>';
  const pchip = (p, sub) => btn('person', p.id, 'pchip', '<span class="av s">' + esc(p.fn.charAt(0) + p.ln.charAt(0)) + '</span><span>' + esc(p.fn + ' ' + p.ln) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>');
  const PW = { pay: 'to pay back the money', sober: 'to stop drinking', home: 'to come home for Christmas', keep: 'to keep the place going', job: 'the place would be theirs someday', vote: '' };
  const stTag = (w) => (w.st === 1 ? '<span class="tag ok">Kept</span>' : w.st === 2 ? '<span class="tag bad">Broken</span>' : w.st === 3 ? '<span class="tag">Dropped</span>' : '<span class="tag">Standing</span>');
  const promLine = (w) => (w.k === 'vote' ? 'To ' + (w.x.dir > 0 ? 'push through ' : 'stop ') + D.ISSUES[w.x.k] : (w.k === 'keep' || w.k === 'job' ? PW[w.k].replace('the place', w.x.name) : PW[w.k]).replace(/^./, (c) => c.toUpperCase()));

  // ---------- extra cards on a person's Now tab ----------
  UI.personNow = (A, p) => {
    const T = ST.T, now = A.now(), a = ST.age(p, now.day), gone = p.d || p.aw; let h = '';
    if (p.hb && Object.keys(p.hb).length || (p.job && p.js)) {
      h += shead('Good at');
      h += '<div class="card">' + Object.keys(p.hb || {}).sort((x, y) => p.hb[y] - p.hb[x]).map((k) => '<div class="kv"><span>' + D.HOBBY[k] + (p.hbBy && p.hbBy[k] != null && P(p.hbBy[k]) ? ' <span class="mut">· from ' + esc(P(p.hbBy[k]).fn) + '</span>' : '') + '</span><b>' + (gone ? '' : X.skillWord(p, k)) + '</b></div>' + bar(p.hb[k], 'var(--town)')).join('') + (p.job && !gone ? '<div class="kv"><span>The job</span><b>' + (p.js > 80 ? 'A master at it' : p.js > 60 ? 'Knows it cold' : p.js > 40 ? 'Solid' : 'Still learning') + '</b></div>' + bar(p.js, 'var(--work)') : '') + '</div>';
    }
    if (gone) return h;
    const hc = (p.hc || []).slice();
    if (hc.length || p.preg || p.low) {
      h += shead('Health');
      h += '<div class="card">' + (p.preg ? '<div class="kv"><span>Expecting' + (p.preg.told ? '' : ' ' + secret) + '</span><b>Due in ' + ST.MON[ST.ymd(p.preg.due).m] + '</b></div>' : '') + hc.map((c) => kv(D.COND[c[0]] + (c[0] === 'mem' ? (c[2] >= 3 ? ', badly' : c[2] === 2 ? ', and getting worse' : '') : ''), 'since ' + ST.year(c[1]))).join('') + (p.low ? '<div class="kv"><span>A low stretch ' + secret + '</span><b>keeping away from people</b></div>' : '') + '</div>';
    }
    if (p.st === 'student' && a >= 5) {
      const t = X.teacherOf(p);
      h += shead('School');
      h += '<div class="card">' + kv('Grade', X.grade(p, now.day)) + (p.gp != null ? kv('Marks', (p.gp >= 3.5 ? 'A' : p.gp >= 2.7 ? 'B' : p.gp >= 1.8 ? 'C' : p.gp >= 1.2 ? 'D' : 'Failing') + ' student') : '') + kv('Best at', X.subject(p)) + (t ? kv('Teacher', nm(t.id)) : T.flags.schoolClosed ? kv('School', 'Rides the bus to Milford') : '') + '</div>';
    }
    const gs = (p.g || []).map((i) => T.G[i]).filter((g) => g && !g.gone);
    if (gs.length) { h += shead('Circles'); h += '<div class="chips">' + gs.map((g) => btn('group', g.i, 'chip', esc(ST.groupName(g)) + (g.lead === p.id ? ' · runs it' : ''))).join('') + '</div>'; }
    if (a >= 10) h += btn('diary', p.id, 'wide', svg('paper', 20) + esc(p.fn) + '’s diary');
    return h;
  };
  // ---------- extra cards on a person's Mind tab ----------
  UI.personMind = (A, p) => {
    const T = ST.T, c = p.ch || {}; let h = '';
    const kids = [];
    if (c.bf >= 0 && P(c.bf)) kids.push(kv('Best friend growing up', nm(c.bf)));
    if (c.bully >= 0 && P(c.bully)) kids.push(kv('Bullied by', nm(c.bully)));
    if (c.teach >= 0 && P(c.teach)) kids.push(kv('The teacher who mattered', nm(c.teach)));
    const bullied = T.P.filter((o) => o.ch && o.ch.bully === p.id); if (bullied.length) kids.push(kv('Picked on', bullied.slice(0, 3).map((o) => nm(o.id)).join(', ')));
    if (kids.length) h += shead('Childhood') + '<div class="card">' + kids.join('') + '</div>';
    if ((p.fav != null && p.fav >= 0 && P(p.fav)) || p.will) {
      h += shead('Family, privately');
      h += '<div class="card hot"><div>' + secret + '</div>' + (p.fav != null && p.fav >= 0 && P(p.fav) ? kv('Favorite child', nm(p.fav)) : '') + (p.will ? kv('The will leaves most to', nm(p.will.m)) + (p.will.c.length ? kv('Cut out', p.will.c.map(nm).join(', ')) : '') : '') + '</div>';
    }
    const made = (T.W || []).filter((w) => w.a === p.id).slice(-6).reverse(), got = (T.W || []).filter((w) => w.b === p.id).slice(-6).reverse();
    if (made.length || got.length) {
      h += shead('Promises');
      h += '<div class="card">' + made.map((w) => '<div class="kv"><span>' + (w.k === 'job' && w.b >= 0 && P(w.b) ? 'Told ' + nm(w.b) + ' that ' + esc(w.x.name) + ' would be ' + (P(w.b).sex === 'm' ? 'his' : 'hers') + ' someday' : esc(promLine(w)) + (w.b >= 0 ? ', to ' + nm(w.b) : ', to the voters')) + '</span><b>' + stTag(w) + '</b></div>').join('') + got.map((w) => '<div class="kv"><span>' + nm(w.a) + ' promised ' + (w.k === 'job' ? esc(w.x.name) + ' would be ' + (p.sex === 'm' ? 'his' : 'hers') : PW[w.k].replace('the place', w.x && w.x.name ? esc(w.x.name) : 'the place')) + '</span><b>' + stTag(w) + '</b></div>').join('') + '</div>';
    }
    const loans = (T.D || []).filter((d) => (d.a === p.id || d.b === p.id)), owed = p.fv ? Object.keys(p.fv).filter((k) => p.fv[k] > 0 && P(+k) && !P(+k).d) : [], owes = T.live.map(P).filter((o) => o.fv && o.fv[p.id] > 0);
    if (loans.length || owed.length || owes.length) {
      h += shead('Debts and favors');
      h += '<div class="card">' + loans.slice(-5).map((d) => '<div class="kv"><span>' + (d.a === p.id ? 'Lent ' + nm(d.b) : 'Borrowed from ' + nm(d.a)) + ' ' + money(d.amt) + ', ' + ST.year(d.d) + '</span><b>' + (d.paid ? '<span class="tag ok">Paid back</span>' : d.bad ? '<span class="tag bad">Never paid</span>' : '<span class="tag">Owed</span>') + '</b></div>').join('') + (owed.length ? kv('Is owed a favor by', owed.slice(0, 5).map((k) => nm(+k)).join(', ')) : '') + (owes.length ? kv('Owes a favor to', owes.slice(0, 5).map((o) => nm(o.id)).join(', ')) : '') + '</div>';
    }
    return h;
  };
  // ---------- a household's belongings ----------
  UI.hhMore = (A, h0, pl) => {
    const now = A.now(); let h = '<div class="shead"><span class="lbl">Belongings</span></div><div class="card">';
    h += kv('In the driveway', h0.truck ? 'A ’' + String(h0.truck.y).slice(2) + ' ' + h0.truck.mk + (h0.truck.c < 25 ? ', on its last legs' : h0.truck.c < 55 ? ', rough but running' : ', runs fine') : 'Nothing. They walk or catch rides.');
    if (pl && (pl.k === 'home' || pl.k === 'farm') && pl.cd != null) h += kv('The house', pl.cd > 75 ? 'Well kept' : pl.cd > 50 ? 'Lived in' : pl.cd > 25 ? 'Needs work' : 'Falling apart') + bar(pl.cd, pl.cd < 30 ? 'var(--trouble)' : 'var(--family)') + (pl.k === 'home' ? kv('Worth about', money(X.value(pl))) + (h0.own ? kv('Property tax', money(Math.round(X.value(pl) * 0.0165 * ST.T.bud.rate)) + ' a year') : '') : '');
    (h0.hl || []).forEach((t) => { h += kv(t.n.replace(/^./, (c) => c.toUpperCase()), t.from != null && P(t.from) ? 'from ' + nm(t.from) : 'in the family for years'); });
    return h + '</div>';
  };
  // ---------- extra cards on a place ----------
  UI.placeMore = (A, l) => {
    const T = ST.T, now = A.now(), b = l.biz; let h = '';
    if (b && !b.pub && !b.closed && l.k !== 'mill' && l.k !== 'farm') h += '<div class="card">' + kv('Prices', (b.pr || 100) > 106 ? 'High, and people grumble' : (b.pr || 100) < 95 ? 'Cheap' : 'Fair') + kv('Trade this month', Math.round(X.trade(l) * 100) + '% of normal') + (T.leak > 4000 && l.k === 'grocery' ? kv('Going to Milford instead', money(T.leak) + ' a month, town-wide') : '') + '</div>';
    if (l.k === 'hall') {
      const B = T.bud, seats = T.council.seats.map(P), cnt = { old: 0, grow: 0, swing: 0 }; seats.forEach((p) => { cnt[X.lean(p)]++; });
      h += shead('The town’s money');
      h += '<div class="card"><div class="ctitle">' + (B.cash < -25000 ? 'In the red' : B.cash < 15000 ? 'Scraping by' : B.cash > 90000 ? 'Flush' : 'Balanced') + '</div>' + kv('In the bank', money(Math.round(B.cash))) + kv('Last year', (B.net < 0 ? 'Lost ' : 'Gained ') + money(Math.abs(B.net))) + kv('Property tax rate', B.rate > 1.15 ? 'High' : B.rate < 0.9 ? 'Low' : 'Ordinary') + (B.cut ? kv('Jobs cut to save money', B.cut) : '') + kv('Houses are worth', (T.hv > 1.15 ? 'More than they used to be' : T.hv < 0.85 ? 'Less every year' : 'About what they were')) + '</div>';
      h += shead('Where the council stands');
      h += '<div class="card">' + kv('Old Town', cnt.old) + kv('Growth', cnt.grow) + kv('Could go either way', cnt.swing) + seats.map((p) => { const w = (T.W || []).filter((x) => x.k === 'vote' && x.a === p.id && x.st !== 3).pop(); return w ? '<div class="kv"><span>' + nm(p.id) + ' ran on: ' + esc(promLine(w).replace(/^To /, '')) + '</span><b>' + stTag(w) + '</b></div>' : ''; }).join('') + '</div>';
    } else if (l.k === 'police') {
      const cs = (T.cases || []).slice(-12).reverse();
      h += shead('Cases');
      h += cs.length ? '<div class="list">' + cs.map((c) => btn('case', c.i, 'erow', '<span class="dot" style="background:var(--trouble)"></span><span class="ebody"><span class="etext">' + esc(ST.CASEWORD[c.k].replace(/^./, (x) => x.toUpperCase()) + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : '')) + '</span><span class="emeta">' + ST.year(c.d) + ' · ' + (c.st === 'open' ? 'Open, ' + c.sus.length + (c.sus.length === 1 ? ' suspect' : ' suspects') : c.st === 'trial' ? 'Going to trial' : c.st === 'cold' ? 'Cold' : c.verdict ? 'Convicted' : 'Acquitted') + (c.wrong && !c.fixed ? ' <span class="tag sec">Wrong person</span>' : '') + '</span></span>')).join('') + '</div>' : '<div class="note">Nothing on the books. A quiet town, for now.</div>';
    } else if (l.k === 'school' && !T.flags.schoolClosed) {
      const ts = X.teachers().filter((t) => t.job.role === 'teacher'), kids = T.live.map(P).filter((p) => p.st === 'student');
      if (ts.length) { h += shead('Classes'); h += '<div class="list">' + ts.map((t) => { const mine = kids.filter((k) => X.teacherOf(k) === t); return prow(t, mine.length + (mine.length === 1 ? ' student' : ' students') + (mine.length ? ', ' + X.grade(mine.sort((x, y) => y.b - x.b)[0], now.day).replace(' grade', '') + ' to ' + X.grade(mine[mine.length - 1], now.day).replace(' grade', '') : ''), (t.js > 70 ? 'Beloved' : t.js > 45 ? 'Good' : 'New at it')); }).join('') + '</div>'; }
      const hon = kids.filter((k) => k.gp >= 3.5).sort((x, y) => y.gp - x.gp).slice(0, 8);
      if (hon.length) h += shead('Honor roll') + '<div class="fchips scrollx">' + hon.map((k) => pchip(k, X.grade(k, now.day))).join('') + '</div>';
    }
    const gs = (T.G || []).filter((g) => !g.gone && X.gplace(g) === l.i);
    if (gs.length) h += shead('Meets here') + '<div class="chips">' + gs.map((g) => btn('group', g.i, 'chip', esc(ST.groupName(g)))).join('') + '</div>';
    return h;
  };

  // ---------- a circle ----------
  UI.group = (A) => {
    const T = ST.T, now = A.now(), g = T.G[+A.V.arg]; if (!g) return head('Circles', 'Gone');
    const lead = P(g.lead), pl = X.gplace(g), k = g.k;
    let h = head('Circle · since ' + ST.year(g.since), ST.groupName(g), null, true);
    h += '<div class="card">' + kv('Meets', ST.groupWhen(g)) + kv('Where', pl >= 0 ? btn('place', pl, 'nm', esc(ST.plName(T.L[pl]))) : 'Nowhere right now') + (lead ? kv(k === 'vfd' ? 'Chief' : k === 'choir' ? 'Director' : k === 'league' ? 'Coach' : 'Runs it', nm(lead.id)) : '') + (k === 'league' && T.ll && T.ll.y === ST.ymd(now.day).y ? kv('This summer', T.ll.w + ' and ' + T.ll.l) : '') + (g.gone ? kv('Stopped meeting', ST.year(g.gone)) : '') + '</div>';
    h += shead('Members · ' + g.m.length);
    h += '<div class="list">' + g.m.map(P).map((p) => prow(p, (p === lead ? 'Runs it · ' : '') + ST.jobLine(p))).join('') + '</div>';
    const evs = T.E.filter((e) => e.x && e.x.g === g.i && e.m >= 1 && ST.visible(e, now)).slice(-10).reverse();
    if (evs.length) h += shead('Comings and goings') + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };
  UI.groups = (A) => {
    const T = ST.T, live = (T.G || []).filter((g) => !g.gone), gone = (T.G || []).filter((g) => g.gone);
    const row = (g) => btn('group', g.i, 'prow', '<span class="av">' + svg('people', 18) + '</span><span class="pb"><span class="pn">' + esc(ST.groupName(g)) + '</span><span class="sub1">' + (g.gone ? ST.year(g.since) + ' to ' + ST.year(g.gone) : esc(ST.groupWhen(g))) + '</span></span><span class="pr">' + (g.gone ? '' : g.m.length + ' in it') + '</span>');
    return head('More · circles', 'Who sits with whom') + (live.length ? '<div class="list">' + live.map(row).join('') + '</div>' : '<div class="note">Nobody has started anything yet. Give it a few months.</div>') + (gone.length ? shead('Stopped meeting') + '<div class="list">' + gone.map(row).join('') + '</div>' : '');
  };
  // ---------- a case ----------
  UI.case = (A) => {
    const T = ST.T, now = A.now(), c = T.cases[+A.V.arg]; if (!c) return head('Police', 'No such case');
    const e = T.ei[c.ev], cu = c.cu >= 0 ? P(c.cu) : null;
    let h = head('Case · ' + ST.year(c.d), ST.CASEWORD[c.k].replace(/^./, (x) => x.toUpperCase()) + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : ''), null, true);
    if (e) h += '<div class="card tight">' + erow(e, now, true) + '</div>';
    h += '<div class="card hot"><div>' + (c.fixed || (c.verdict && c.def === c.cu) ? '<span class="tag">The truth</span>' : secret) + '</div><div class="ctitle">' + (cu ? linked(LINK.p(cu.id)) + ' did it.' : 'Nobody did it. It was an accident.') + '</div>' + (c.wrong && c.fixed ? '<div class="ctext">' + linked(LINK.p(c.def)) + ' was convicted of it first. The truth came out later.</div>' : c.wrong ? '<div class="ctext">The wrong person was convicted.</div>' : c.st === 'cold' && cu ? '<div class="ctext">The police never worked it out.</div>' : c.verdict === 0 && c.def === c.cu ? '<div class="ctext">The jury let ' + (cu.sex === 'm' ? 'him' : 'her') + ' go.</div>' : '') + '</div>';
    h += shead('What the police think');
    h += '<div class="card">' + kv('Status', c.st === 'open' ? 'Open' : c.st === 'trial' ? 'Charged, waiting for trial' : c.st === 'cold' ? 'Gone cold' : c.wrong && c.fixed ? 'Closed. The first conviction was wrong.' : c.verdict ? 'Closed with a conviction' : 'Closed, nobody convicted') + kv('Questioned', c.sus.length ? c.sus.map(nm).join(', ') : 'Nobody yet') + (c.def != null ? kv('Charged', nm(c.def)) : '') + (c.evd != null ? kv('The evidence', c.evd > 0.65 ? 'Strong' : c.evd > 0.4 ? 'Fair' : 'Thin') : '') + '</div>';
    if (c.jury) { h += shead('The jury · ' + c.g + ' of ' + c.jury.length + ' said guilty'); h += '<div class="list">' + c.jury.map(P).map((j, i) => prow(j, null, c.votes[i] ? '<span style="color:var(--trouble)">Guilty</span>' : 'Not guilty')).join('') + '</div>'; }
    const evs = T.E.filter((x) => x.x && x.x.cs === c.i && ST.visible(x, now));
    if (evs.length) h += shead('How it went') + '<div class="list">' + evs.map((x) => erow(x, now, true)).join('') + '</div>';
    return h;
  };
  // ---------- legends ----------
  UI.legends = (A) => {
    const T = ST.T, now = A.now(); let h = head('More · legends', 'What people say');
    const lore = (T.lore || []).filter((l, i, a) => a.findIndex((y) => y.ev === l.ev) === i).map((l) => [l, T.ei[l.ev]]).filter((x) => x[1]).sort((a, b) => a[1].d - b[1].d);
    if (!lore.length) h += '<div class="note">Nothing has been retold often enough yet. Legends take about fifteen years.</div>';
    lore.forEach((x) => { h += btn('event', x[1].i, 'card', '<span class="lbl">' + ST.year(x[1].d) + ' · ' + ['', 'told straight', 'growing in the telling', 'a tall tale now'][x[0].lv] + '</span><span class="ctitle">“' + esc(ST.loreLine(x[0])) + '”</span><span class="ctext"><b>What happened:</b> ' + esc(ST.text(x[1])) + '</span>'); });
    if ((T.trad || []).length) { h += shead('Traditions'); h += '<div class="card">' + T.trad.map((t) => { const inner = '<span>' + esc(t.n) + '</span><b>' + ST.MON[t.m] + ' ' + t.d + ', since ' + t.since + '</b>'; return T.ei[t.ev] ? btn('event', t.ev, 'kv', inner, t.n + ': how it started') : '<div class="kv">' + inner + '</div>'; }).join('') + '</div>'; }
    const nicks = T.live.map(P).filter((p) => p.nk);
    if (nicks.length) { h += shead('Nicknames'); h += '<div class="fchips scrollx">' + nicks.slice(0, 20).map((p) => pchip(p, '“' + p.nk + '”')).join('') + '</div>'; }
    return h;
  };
  // ---------- the town next door ----------
  UI.milford = (A) => {
    const T = ST.T, now = A.now(), N = T.N, R = N.rec;
    const work = T.live.map(P).filter((p) => p.st === 'commute' && p.com.town === N.name), moved = T.P.filter((p) => !p.d && p.aw && ST.jobLine(p).indexOf(N.name) >= 0);
    let h = head('More · next door', N.name);
    h += '<div class="stats">' + [['People', ST.num(N.pop)], ['The plant', N.plant ? 'Open' : 'Closed'], ['Us vs. them', R.w + '–' + R.l]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big" style="font-size:17px">' + x[1] + '</span></div>').join('') + '</div>';
    h += '<div class="card">' + kv('The rivalry', R.st === 0 ? 'Not played yet' : R.st > 0 ? 'We’ve won ' + R.st + ' in a row' : 'They’ve won ' + (-R.st) + ' in a row') + kv('Money spent there instead of here', money(T.leak || 0) + ' a month') + kv('Drive there for work', work.length + (work.length === 1 ? ' person' : ' people')) + kv('Moved there from here', moved.length + (moved.length === 1 ? ' person' : ' people')) + '</div>';
    if (N.news.length) { h += shead('From Milford'); h += '<div class="list">' + N.news.slice().reverse().map((x) => '<div class="erow"><span class="dot"></span><span class="ebody"><span class="etext">' + esc(x[1]) + '</span><span class="emeta">' + x[0] + '</span></span></div>').join('') + '</div>'; }
    if (work.length) h += shead('Work there') + '<div class="list">' + work.slice(0, 12).map((p) => prow(p)).join('') + '</div>';
    const evs = T.E.filter((e) => (e.k === 'nplant' || e.k === 'nplantopen' || e.k === 'rivalry') && e.m >= 2 && ST.visible(e, now)).slice(-8).reverse();
    if (evs.length) h += shead('Between the towns') + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };
  // ---------- a diary ----------
  UI.diary = (A) => {
    const now = A.now(), p = P(+A.V.arg); if (!p) return head('Diary', 'Nobody');
    let h = head('Diary · in ' + (p.sex === 'm' ? 'his' : 'her') + ' own words', ST.full(p), null, ST.full(p).length > 15);
    h += '<p class="hint">What ' + esc(p.fn) + ' would write down each night, including what ' + (p.sex === 'm' ? 'he' : 'she') + ' has wrong.</p>';
    for (let d = now.day; d > now.day - 7 && d >= p.b + 3650; d--) {
      const c = ST.ymd(d), es = ST.diary(p, d, now);
      h += '<div class="card"><div class="lbl">' + (d === now.day ? 'Today · ' : '') + ST.DOW[c.dow] + ' · ' + ST.MON[c.m] + ' ' + c.d + '</div>' + es.map((x) => '<div class="digest">' + esc(x.t) + (x.wrong ? ' <span class="tag bad">Not true</span>' : '') + '</div>').join('') + '</div>';
    }
    return h;
  };

  // ---------- time: skipping ahead, the time-lapse, What if?, the almanac, the map's slider ----------
  const ins = (h, marker, add, last) => { const i = last ? h.lastIndexOf(marker) : h.indexOf(marker); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); };
  const sw = (act, on, label) => btn(act, null, 'sw' + (on ? ' on' : ''), '<span><i></i></span>', label);
  const arow = (act, arg, ic, t, sub) => btn(act, arg, 'arow', '<span class="av" style="border-color:var(--acc);color:var(--acctext)">' + svg(ic, 18) + '</span><span class="pb"><span class="pn">' + t + '</span><span class="sub1">' + sub + '</span></span>' + svg('chev', 18));
  const span = (m) => { m = Math.abs(m); const h = Math.floor(m / 60), mm = m % 60; return (h ? h + (h === 1 ? ' hour' : ' hours') : '') + (h && mm ? ' ' : '') + (mm || !h ? mm + (mm === 1 ? ' minute' : ' minutes') : ''); };

  UI.time = (A) => {
    const T = ST.T, fol = (T.follow || []).filter((id) => here(P(id)));
    let h = head('More · time', 'Moving through time', null, true);
    h += shead('Skip ahead') + '<div class="seg">' + [1, 5, 10].map((n) => btn('skip', n, '', n === 1 ? '1 year' : n + ' years')).join('') + '</div>';
    h += '<p class="hint">The town runs on as fast as the phone can go, then the archive opens. Everything that happens is real and stays. There is no undo.</p>';
    h += arow('nextbig', null, 'star', 'Skip to the next big thing', fol.length ? 'Runs on until something big happens to someone you follow, then opens it. Three years at most.' : 'Runs on until something big happens in town. Follow someone and it waits for them instead.');
    h += shead('Watch') + arow('go', 'lapse', 'clock', 'Time-lapse', 'Watch the years roll by, one headline at a time.');
    h += arow('go', 'map', 'map', 'Earlier today', 'On the map, drag the slider to see where everyone was this morning.');
    h += shead('Look ahead') + arow('go', 'whatif', 'chart', 'What if?', 'Pick a turning point and see two versions of the next year side by side. Your town doesn’t change.');
    h += '<p class="hint">Follow someone and the Town screen also shows the almanac: one thing that will happen to them in the week ahead.</p>';
    h += shead('Clock') + arow('go', 'settings', 'gear', 'Speed and the phone’s clock', 'In Settings.');
    return h;
  };

  // Time-lapse. app.js runs it and updates the year, the people and the headline in place.
  UI.lapsePast = (A) => { const L = A.lapse || {}; return (L.past || []).map((e) => btn('event', e.i, 'erow', '<span class="dot" style="background:var(--acc)"></span><span class="ebody"><span class="etext">' + esc(e.text) + '</span><span class="emeta">' + ST.MON[ST.ymd(e.d).m] + ' ' + ST.year(e.d) + '</span></span>')).join(''); };
  UI.lapse = (A) => {
    const T = ST.T, L = A.lapse || {}, c = ST.ymd(T.day), pace = A.S.lpace || 30, cur = L.cur;
    let h = head('Time · time-lapse', 'Years go by', null, true);
    h += '<div class="welcome" style="padding-top:6px"><div class="eye" id="lmon">' + ST.MON[c.m] + ' ' + c.d + '</div><div class="bigyear" id="lyear">' + c.y + '</div></div>';
    h += '<div class="stats"><div class="stat"><span class="lbl">People</span><span class="big" id="lpop">' + T.live.length + '</span><span class="sub">in town</span></div><div class="stat"><span class="lbl">Since</span><span class="big">' + T.founded + '</span><span class="sub">founded</span></div><div class="stat"><span class="lbl">Following</span><span class="big">' + (T.follow || []).length + '</span><span class="sub">people</span></div></div>';
    h += btn('event', cur ? cur.i : 0, 'card hot lhead', '<div class="lbl" id="lhdate">' + (cur ? ST.MON[ST.ymd(cur.d).m] + ' ' + ST.year(cur.d) : '') + '</div><div class="ctitle" id="lhtext">' + (cur ? esc(cur.text) : '') + '</div>').replace('<button ', '<button id="lhead"' + (cur ? '' : ' hidden') + ' ');
    h += btn('lapsego', null, 'wide solid', L.on ? 'Pause' : 'Start');
    h += '<div class="seg">' + [[7, 'A week a second'], [30, 'A month a second'], [91, 'A season a second']].map((x) => btn('lapsepace', x[0], pace === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    h += '<p class="hint">Everything that happens is real and stays in your town. Big news shows here for a couple of seconds; tap it to read more. It stops when you leave this screen.</p>';
    h += shead('Before that') + '<div class="list" id="lpast">' + UI.lapsePast(A) + '</div>';
    return h;
  };

  // What if? Two versions of the next year, worked out in the background.
  UI.whatif = (A) => {
    const T = ST.T, wi = A.V.wi;
    let h = head('Time · what if', 'What if?', null, true);
    if (!wi) {
      h += '<p class="hint">Pick a turning point. You will see the next year twice: as it will really go, and as it would go instead. Nothing here changes your town.</p>';
      h += ST.TIME.turns(T).map((c) => c.k === 'luck' ? arow('whatif2', 'luck', 'star', 'If luck went the other way', 'Every roll of the dice from today comes out differently.')
        : arow('whatif2', 'leave:' + c.p, 'people', 'If ' + esc(ST.full(P(c.p))) + ' left town today', 'Packed up for the city this morning.')).join('');
      if (ST.TIME.turns(T).length < 2) h += '<p class="hint">Follow a grown-up and you can also ask what if they left town.</p>';
      return h;
    }
    const what = wi.ch.k === 'luck' ? 'If luck went the other way' : 'If ' + esc(ST.full(P(wi.ch.p))) + ' left town today';
    if (wi.busy) return h + '<div class="card"><div class="lbl">' + what + '</div><div class="ctitle">Playing the next year twice…</div><div class="ctext">This takes a few seconds. You can go back and come here again later.</div></div>';
    if (!wi.res) return h + '<div class="note">That didn’t work. ' + esc(wi.err || '') + '</div>' + btn('whatifnew', null, 'wide', 'Try another');
    const r = wi.res, a = r.a, b = r.b, link = (id, fn) => (id < T.P.length ? btn('person', id, 'nm', esc(fn)) : esc(fn));
    h += '<div class="card hot"><div class="lbl">The turning point ' + secret + '</div><div class="ctitle">' + what + '</div><div class="ctext">From ' + ST.dateStr(r.from) + ' to ' + ST.dateStr(a.to) + '. The left side is what will really happen.</div></div>';
    const row = (k, x, y) => '<div class="vs"><span>' + k + '</span><b>' + x + '</b><b' + (x !== y ? ' class="diff"' : '') + '>' + y + '</b></div>';
    h += '<div class="card"><div class="vs vsh"><span></span><b>As it will be</b><b>What if</b></div>' + row('People in town', a.pop, b.pop) + row('Born', a.born, b.born) + row('Died', a.died, b.died) + row('Weddings', a.wed, b.wed) + row('Divorces', a.div, b.div) + row('Shops open', a.shops, b.shops) + row('Working at the mill', a.mill, b.mill) + '</div>';
    if (a.people.length) {
      h += shead('A year from now');
      h += a.people.map((x, i) => { const y = b.people[i] || x; return '<div class="card"><div class="lbl">' + link(x.id, x.fn) + '</div><div class="two"><div class="ctext">' + esc(x.line) + '</div><div class="ctext' + (x.line !== y.line ? ' diff' : '') + '">' + esc(y.line) + '</div></div></div>'; }).join('');
    }
    const col = (v) => '<div class="vcol">' + (v.events.length ? v.events.map((e) => '<div class="vev"><span class="emeta">' + ST.MON[ST.ymd(e.d).m] + ' ' + ST.year(e.d) + (e.sec ? ' · secret' : '') + '</span>' + esc(e.text) + '</div>').join('') : '<div class="ctext">A quiet year.</div>') + '</div>';
    h += shead('The big moments') + '<div class="two vcols"><div class="lbl">As it will be</div><div class="lbl">What if</div>' + col(a) + col(b) + '</div>';
    h += btn('whatifnew', null, 'wide', 'Try another turning point');
    return h;
  };

  // The almanac, on the Town screen: one thing that will happen to someone you follow in the coming week.
  UI.almanac = (A) => {
    const f = A.almanac ? A.almanac() : null; if (!f) return '';
    const now = A.now(), e = f.e;
    let body;
    if (!e) body = '<div class="ctitle">A quiet week ahead</div><div class="ctext">Nothing much is coming for the people you follow.</div>';
    else if (e.d < now.day || (e.d === now.day && e.h <= now.hour)) {
      const real = ST.TIME.cameTrue(f);
      body = '<div class="ctitle">' + (real ? 'It came true' : 'It didn’t happen after all') + '</div><div class="ctext">' + (real ? btn('event', real.i, 'nm', esc(ST.text(real))) : esc(e.text)) + '</div>';
    } else {
      const c = ST.ymd(e.d), when = e.d === now.day ? 'Later today' : e.d === now.day + 1 ? 'Tomorrow' : 'On ' + ST.DOW[c.dow] + ', ' + ST.MON[c.m] + ' ' + c.d;
      body = '<div class="ctitle">' + when + '</div><div class="ctext">' + esc(e.text) + '</div><div class="hint" style="padding:6px 0 0">The almanac reads the week ahead as it stands today.</div>';
    }
    return '<div class="card hot"><div class="lbl">The almanac ' + secret + '</div>' + body + '</div>';
  };
  const town1 = UI.town;
  UI.town = (A) => ins(town1(A), '<div class="shead"><span class="lbl">Happening now', UI.almanac(A));

  // The map's slider: earlier today. It only reaches back to midnight, and only while time moves at a readable pace.
  UI.scrubAt = (A) => { const s = A.V.scrub, n = A.now(); return s && s.day === n.day && s.hour < n.hour && !(A.fast && A.fast()) ? { day: s.day, hour: s.hour, min: 0 } : null; };
  UI.mapA = (A) => { const at = UI.scrubAt(A); return at ? Object.assign({}, A, { scrub: at, now: () => at, mapLine: (n) => 'Map · ' + ST.clock(n.hour, 0) + ' today' }) : A; };
  const map0 = UI.map;
  UI.map = (A) => {
    const at = UI.scrubAt(A), n = A.now(), html = map0(UI.mapA(A));
    if ((A.fast && A.fast()) || n.hour < 1) return html;
    const bar = '<div class="scrub"><span id="scrubl">' + (at ? ST.clock(at.hour, 0) : 'Now') + '</span><input id="scrub" type="range" min="0" max="' + n.hour + '" step="1" value="' + (at ? at.hour : n.hour) + '" aria-label="Earlier today">' + (at ? btn('scrubnow', null, 'pill', 'Now') : '') + '</div>';
    const i = html.indexOf('<div class="maplegend">'), j = i < 0 ? -1 : html.lastIndexOf('</div>', i - 1);
    return j < 0 ? html + bar : html.slice(0, j) + bar + html.slice(j);
  };

  // Settings: the phone's clock and keeping the screen on, under Time.
  const settings0 = UI.settings;
  UI.settings = (A) => {
    const S = A.S, on = S.sync !== false, gap = A.clockGap ? A.clockGap() : 0;
    let x = '<div class="arow"><span class="pb"><span class="pn">Follow the phone’s clock</span><span class="sub1">At real time the town’s clock keeps step with your phone’s, even when the clocks change.</span></span>' + sw('syncset', on, 'Follow the phone’s clock') + '</div>';
    if (on && A.synced && A.synced() && Math.abs(gap) >= 2) x += '<p class="hint">The town is ' + span(gap) + (gap > 0 ? ' behind' : ' ahead of') + ' your phone.</p>' + btn('clockmatch', null, 'wide', gap > 0 ? 'Catch the town up to your phone’s time' : 'Run the town on to your phone’s time tomorrow');
    x += '<div class="arow"><span class="pb"><span class="pn">Keep the screen on</span><span class="sub1">While the app is open, so you can watch without the phone going to sleep. It always stays on while the town is founded, catching up or skipping ahead.</span></span>' + sw('awakeset', S.awake, 'Keep the screen on') + '</div>';
    x += btn('go', 'time', 'wide', svg('clock', 20) + 'Skip ahead, time-lapse, what if');
    return ins(settings0(A), '<div class="shead"><span class="lbl">While the app is closed', x);
  };
  // ---------- alerts: what they are about, the morning paper, quiet hours, and what is planned ----------
  const GDESC = { life: 'Births, deaths, illness, a new home in the family.', love: 'Dating, engagements, weddings, affairs, divorces.', work: 'Jobs, layoffs, money trouble, school.', crime: 'Fights, arrests, trials, drinking.', council: 'Votes, elections, the town budget.', town: 'Something big in town that doesn’t involve your people.', mile: 'A first job, a place of their own, a grandchild, a round birthday.' };
  const realWhen = (at) => { const d = new Date(at), t = new Date(), dd = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000); return (dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : ST.DOW[d.getDay()]) + ' at ' + ST.clock(d.getHours(), d.getMinutes()); };
  const qLabel = (q) => (q[0] < 0 ? 'None' : ST.clock(q[0]).replace(' ', '') + '–' + ST.clock(q[1]).replace(' ', ''));
  UI.notify = (A) => {
    const S = A.S, off = S.aoff || {}, nat = typeof window !== 'undefined' && window.Native && window.Native.schedule, blocked = A.blocked && A.blocked();
    const swa = (act, arg, on, label) => btn(act, arg, 'sw' + (on ? ' on' : ''), '<span><i></i></span>', label);
    let h = head('Settings · alerts', 'Alerts', null, true);
    h += '<div class="card">' + kv('This phone', !nat ? 'Only in the installed app' : blocked ? '<span style="color:var(--trouble)">Blocked in its settings</span>' : 'Allows alerts')
      + kv('Alerts for people you follow', S.alerts ? 'On' : 'Off') + kv('Morning paper', S.paper != null ? 'At ' + ST.clock(S.paper) : 'Off') + '</div>';
    if (nat && blocked) h += btn('alertset', null, 'wide solid', 'Allow alerts in the phone’s settings');
    h += '<div class="arow"><span class="pb"><span class="pn">Alerts for people you follow</span><span class="sub1">A notification when something big happens to one of them, or to the whole town.</span></span>' + swa('alerts', null, S.alerts, 'Alerts for people you follow') + '</div>';
    if (nat && !blocked && window.Native.testAlert) h += btn('alerttest', null, 'wide', 'Send a test alert');
    // What is planned: the same plan the app makes when you leave, worked out now.
    h += shead('What’s planned');
    const n = A.now(), pl = A.V.plan && A.V.plan.k === n.day * 24 + n.hour ? A.V.plan : null;
    if (!pl) h += btn('planpeek', null, 'wide', 'If I left now, what would come?');
    else {
      const a = pl.alerts, pp = pl.papers;
      h += '<div class="card"><div class="lbl">If you left now ' + secret + '</div><div class="ctext">' + (a.length ? a.length + (a.length === 1 ? ' alert' : ' alerts') + ' in the next three days. The first comes ' + realWhen(a[0].at) + ':' : S.alerts ? 'No alerts in the next three days. Nothing big is coming for your people.' : 'No alerts: they are off.') + '</div>'
        + (a.length ? '<div class="ctitle" style="margin-top:8px">' + esc(a[0].title) + '</div><div class="ctext">' + esc(a[0].text).replace(/\n/g, '<br>') + '</div>' : '')
        + (pp.length ? '<div class="hint" style="padding:8px 0 0">The next morning paper comes ' + realWhen(pp[0].at) + '.</div>' : '')
        + '<div class="hint" style="padding:6px 0 0">The phone may deliver an alert up to an hour late. Anything you change before leaving can change what comes.</div></div>';
      h += btn('planpeek', null, 'wide', 'Work it out again');
    }
    h += shead('The morning paper');
    h += '<div class="seg five">' + [['off', 'Off'], [6, '6 am'], [7, '7 am'], [8, '8 am'], [9, '9 am']].map((x) => btn('paperat', x[0], (x[0] === 'off' ? S.paper == null : S.paper === x[0]) ? 'on' : '', x[1])).join('') + '</div>';
    h += '<p class="hint">One notification a day at that time, with the town’s biggest news since the day before and the weather. Tap it to open the Paper.</p>';
    h += shead('What alerts are about');
    h += ST.TIME.GROUPS.map((g) => '<div class="arow"><span class="pb"><span class="pn">' + g[1] + '</span><span class="sub1">' + GDESC[g[0]] + '</span></span>' + swa('aoff', g[0], !off[g[0]], g[1]) + '</div>').join('');
    h += shead('Quiet hours');
    const q = S.quiet || ST.TIME.QUIET[0];
    h += '<div class="seg five">' + ST.TIME.QUIET.map((x, i) => btn('quiet', i, x[0] === q[0] && x[1] === q[1] ? 'on' : '', qLabel(x))).join('') + '</div>';
    h += '<p class="hint">' + (q[0] < 0 ? 'Alerts come whenever things happen, day or night.' : 'Anything due between ' + ST.clock(q[0]) + ' and ' + ST.clock(q[1]) + ' waits, and comes together in one alert at ' + ST.clock(q[1], 30) + '.') + '</p>';
    h += shead('On the home screen') + '<p class="hint">Small Town has a home-screen widget with the town’s date, weather and latest headline. Touch and hold an empty spot on the home screen, choose Widgets, then find Small Town. It keeps up with the town while the app is closed. If it asks you to open the app, open Small Town and leave it again.</p>';
    return h;
  };
  const settings1 = UI.settings;
  UI.settings = (A) => ins(settings1(A), '<div class="shead"><span class="lbl">Text size', btn('go', 'notify', 'wide', 'What alerts are about, morning paper, quiet hours'));
  // A tile on More.
  const more0 = UI.more;
  UI.more = (A) => ins(more0(A), '</div>', btn('go', 'time', 'tile', '<span class="ti">' + svg('clock', 22) + '</span><span><span class="tv">Time</span><br><span class="sub">Skip ahead, what if</span></span>'), true);
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
