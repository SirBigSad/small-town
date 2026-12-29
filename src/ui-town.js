// Small Town: the Town tab (screen id 'more'), the "Only you know" hero, and one Settings page in the Emerald night look.
// Display only and safe in node: no document, no dice, no clock.
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, W = ST.W, P = (id) => ST.P(id);
  const esc = LOOK.esc, icon = LOOK.icon, label = LOOK.label;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const sw = (act, on, aria, arg) => btn(act, arg, 'sw' + (on ? ' on' : ''), '<span><i></i></span>', aria);
  // A settings row: a title, a plain line under it, and a switch (or anything) on the right.
  const srow = (title, sub, right) => '<div class="arow srow"><span class="pb"><span class="pn">' + title + '</span>' + (sub ? '<span class="sub1">' + sub + '</span>' : '') + '</span>' + (right || '') + '</div>';
  const group = (t, inner) => label(t) + '<div class="card sgroup">' + inner + '</div>';
  const numRow = LOOK.numRow;

  // The council's number (E34): days to the election when it is close, else how many seats it has.
  const councilNum = (T, now) => { const nx = W.nextElection(now); if (nx && nx.days != null && nx.days <= 120) return nx.days + 'd'; const n = ((T.council && T.council.seats) || []).length; return n || ''; };
  // Legends: the stories retold often enough, one per event, as the Legends page counts them.
  const legends = (T) => { const seen = {}; (T.lore || []).forEach((l) => { if (T.ei[l.ev]) seen[l.ev] = 1; }); return Object.keys(seen).length; };
  // ---------- the Town tab ----------
  UI.more = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), mill = T.L[T.millId], hall = T.L.find((l) => l.k === 'hall'), sch = T.L.find((l) => l.k === 'school'), pol = T.L.find((l) => l.k === 'police');
    const open = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed).length, years = now.day ? ST.ymd(now.day).y - T.founded : 0;
    let h = LOOK.topbar({ eye: T.live.length + ' people · since ' + T.founded, title: T.name, right: btn('go', 'settings', 'rb', icon('gear'), 'Settings') });
    h += UI.tip(A, 'town', 'Everything about the whole town lives here: money, the council, crime, school. Settings is the gear at the top.', 'right', UI.chapter('Getting around'));
    // Only you know (E10): the hero, with the faces of who the secrets are about.
    const sec = W.secretList(now), who = [];
    sec.forEach((s) => { if (who.indexOf(s.id) < 0) who.push(s.id); });
    h += btn('go', 'secrets', 'secret-hero', '<span class="eyebrow">' + icon('lock', 'xs') + ' Nobody in town can see this</span><span class="t-h2">Only you know</span><p>' + (sec.length ? sec.length + (sec.length === 1 ? ' secret' : ' secrets') + ': who is hiding what, who else knows, and who it would hurt.' : 'No secrets right now. That never lasts.') + '</p>'
      + (who.length ? '<span class="faces">' + who.slice(0, 5).map((id) => LOOK.face(P(id), 32, { ring: false })).join('') + '</span>' : ''));
    h += UI.glance(A);
    h += UI.townDog(A);
    h += UI.oldTalk(A);
    h += UI.chars(A);
    h += UI.famNames(A);
    h += UI.streets(A);
    h += UI.woods ? UI.woods(A) : ''; // (S21-B, D58)
    h += UI.lostCard(A);
    if ((ST.ymd(now.day).m >= 7 && ST.ymd(now.day).m <= 10)) h += UI.teamCard(A); // the football season, August to November (S9-B)
    // The town in numbers (E34).
    const mayor = T.council.mayor >= 0 ? P(T.council.mayor) : null, cases = W.caseCount(), kids = T.live.filter((id) => P(id).st === 'student').length;
    h += label('The town') + '<div class="list boxed">'
      + numRow('work', 'work', 'Work and money', open + ' businesses open', open, 'go', 'biz')
      + (mill ? numRow('mill', 'work', 'The mill', T.flags.millClosed ? 'Closed' : 'Working there now', T.flags.millClosed ? '' : mill.biz.staff.length, 'place', mill.i) : '')
      + (hall ? numRow('flag', 'town', 'Council and elections', (/d$/.test(String(councilNum(T, now))) ? 'Days to the election. ' : councilNum(T, now) ? 'Seats on the council. ' : '') + esc(W.electionLine(now) || (mayor ? 'Mayor ' + ST.full(mayor) : 'No mayor')), councilNum(T, now), 'place', hall.i) : '')
      + (sch ? numRow('cap', 'school', 'School', T.flags.schoolClosed ? 'Closed' : 'Students', T.flags.schoolClosed ? '' : kids, 'place', sch.i) : '')
      + (pol ? numRow('scales', 'trouble', 'Crime and courts', cases === 0 ? 'No open cases' : cases === 1 ? 'One case open' : cases + ' cases open', cases, 'place', pol.i) : '')
      + numRow('group', 'family', 'Circles', 'Clubs, crowds and teams', (T.G || []).filter((g) => !g.gone).length, 'go', 'groups')
      + numRow('scroll', 'gossip', 'Legends', 'What people say', legends(T) || '', 'go', 'legends')
      + numRow('talk', 'gossip', 'Sayings', 'And who they came from', W.sayings().filter((s) => !s.over).length || '', 'go', 'sayings')
      + numRow('road', 'town', T.N ? esc(T.N.name) : 'Next door', T.N && !T.N.plant ? 'The plant is closed' : 'The town next door', '', 'go', 'milford')
      + '</div>';
    h += label('History') + '<div class="list boxed">'
      + numRow('tree', 'family', 'Families', 'Every family tree', '', 'go', 'families')
      + numRow('trophy', 'town', 'Records', 'Oldest, longest, most', (ST.records() || []).length || '', 'go', 'records')
      + numRow('news', 'town', 'Year by year', years + ' years of history', '', 'pr2', 'all')
      + ((T.cen || []).length ? numRow('eye', 'town', 'Towns like ours', 'The ' + T.cen[T.cen.length - 1].y + ' count beside other towns', '', 'likeus', T.cen[T.cen.length - 1].y) : '')
      + numRow('star', 'love', 'Weekly recap', 'Your people this week', '', 'go', 'recap')
      + numRow('today', 'town', 'Coming up', 'In the next month', ST.comingUp(now, 30).length, 'go', 'coming')
      + numRow('eye', 'gossip', 'Threads to watch', 'Stories still going', ST.threads(now).length, 'go', 'threads')
      + numRow('bolt', 'trouble', 'Bad blood', 'Grudges and feuds, by what started them', W.feuds(now).length || '', 'go', 'badblood')
      + '</div>';
    h += label('Year by year since ' + T.founded) + '<div class="card">' + UI.yearChart(A) + '</div>';
    h += label('You') + '<div class="list boxed">'
      + LOOK.row({ act: 'go', arg: 'notes', icon: 'note', title: 'Notes and pins', sub: esc(UI.notesLine()) })
      + LOOK.row({ act: 'go', arg: 'towns', icon: 'home', title: 'Your towns and backups', sub: 'Restore points, files, codes' })
      + LOOK.row({ act: 'go', arg: 'time', icon: 'clock', title: 'Time', sub: 'Skip ahead, time-lapse, what if' })
      + LOOK.row({ act: 'go', arg: 'guide', icon: 'guide', title: 'Guide', sub: 'How to use all of it' })
      + LOOK.row({ act: 'go', arg: 'news', icon: 'box', title: 'What’s new', sub: ST.NEWS ? esc(ST.NEWS.title) : 'In this build' })
      + '</div>';
    return h;
  };

  // ---------- This season (S9-B, R59): the schedule with results, and who is on the team ----------
  UI.teamCard = (A) => {
    W.use(A);
    const s = W.season(A.now()); if (!s) return '';
    const T = ST.T, day = (d) => { const c = ST.ymd(d); return ST.MON[c.m] + ' ' + c.d; };
    let h = label(s.now ? 'This season' : 'Last season', s.w || s.l ? s.w + ' and ' + s.l : '') + '<div class="list boxed">' + s.games.map((g) => LOOK.row(Object.assign({ icon: g.done ? (g.us > g.them ? 'trophy' : 'close') : 'clock', iconCls: g.done && g.us > g.them ? 'gold' : '', title: esc((g.home ? '' : 'At ') + g.opp), sub: esc(g.done ? (g.us > g.them ? 'Won ' : 'Lost ') + g.us + ' to ' + g.them + ', ' + day(g.d) : (g.home ? 'Here, ' : '') + 'Friday, ' + day(g.d) + (W.versus(g.opp) ? '. ' + W.versus(g.opp) : '')) }, g.done && g.ev > 0 ? { act: 'event', arg: g.ev } : { act: 'place', arg: (T.L.find((l) => l.k === 'school') || { i: 0 }).i }))).join('') + '</div>';
    if (s.co) h += '<p class="hint">Too few boys this fall, so the school plays as one team with ' + esc(s.co) + '.' + (s.rost.length ? ' Everyone listed here is ours. The rest of the team is theirs.' : '') + '</p>';
    if (s.rost.length) h += label(s.co ? 'Our players' : 'On the team') + '<div class="chips">' + s.rost.map((r) => btn('person', r.p.id, 'pchip', LOOK.face(r.p, 28, { ring: false }) + '<span>' + esc(ST.full(r.p)) + '<small>' + esc(cap1(r.pos)) + (r.out ? ', hurt' : '') + '</small></span>')).join('') + '</div>';
    return h;
  };
  const cap1 = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());

  // ---------- Town at a glance (E35): how many live here, and where they spend the day ----------
  // Colours far enough apart that side by side in the ring they never look the same.
  const GCOL = { mill: 'var(--work)', shops: 'var(--trouble)', public: 'var(--town)', away: 'var(--frog-2)', retired: 'var(--loss)', school: 'var(--love)', little: 'var(--weather)', home: 'var(--ink-3)' };
  UI.glance = (A) => {
    W.use(A);
    const T = ST.T, gs = W.glance(), total = gs.reduce((s, g) => s + g.n, 0) || 1, R = 46, C = 2 * Math.PI * R;
    let at = 0, ring = '';
    gs.forEach((g) => {
      if (!g.n) return;
      const len = g.n / total * C, gap = Math.min(2, len / 3);
      ring += '<circle data-act="glance" data-arg="' + g.k + '" role="button" aria-label="' + esc(g.label) + ': ' + g.n + '" cx="60" cy="60" r="' + R + '" fill="none" stroke="' + GCOL[g.k] + '" stroke-width="16"'
        + ' stroke-dasharray="' + Math.max(0.5, len - gap).toFixed(2) + ' ' + (C - Math.max(0.5, len - gap)).toFixed(2) + '" stroke-dashoffset="' + (-at).toFixed(2) + '"/>';
      at += len;
    });
    const legend = gs.filter((g) => g.n).map((g) => btn('glance', g.k, 'gleg', '<i style="background:' + GCOL[g.k] + '"></i><span>' + esc(g.label) + '</span><b class="num">' + g.n + '</b>')).join('');
    return label('Town at a glance') + '<div class="card glance"><div class="gtop"><svg class="gring" viewBox="0 0 120 120" width="120" height="120" aria-hidden="false"><g transform="rotate(-90 60 60)">' + ring + '</g></svg>'
      + '<div class="gbig"><b class="num">' + T.live.length + '</b><span>people live here</span><small>Where they spend the day. Tap a group to see who.</small></div></div>'
      + '<div class="glegend">' + legend + '</div>' + animalsLine() + UI.moveStrip() + '</div>';
  };
  // The animals, under the people (S18-C): one line, and a page of their own.
  const animalsLine = () => { const c = W.animalCount(), L = [[c.dog, 'dog'], [c.cat, 'cat'], [c.horse, 'horse']].filter((x) => x[0]).map((x) => x[0] + ' ' + x[1] + (x[0] === 1 ? '' : 's')); return btn('go', 'animals', 'gleg ganimals', '<span>Animals: ' + esc(ST.list(L.length ? L : ['none'])) + '</span><b>' + icon('chev', 'xs') + '</b>', 'Animals in town'); };
  // Came and went (S10-D, Y9): the last ten years, those who came above the line and those who left below it.
  UI.moveStrip = () => {
    const L = W.moves10(); if (!L.length) return '';
    const w = 320, cw = w / 10, mid = 58, H = 118, top = Math.max(1, Math.max.apply(null, L.map((m) => Math.max(m.inn, m.out)))), sc = 38 / top;
    let s = '<line x1="0" x2="' + w + '" y1="' + mid + '" y2="' + mid + '" stroke="var(--ink-3)" stroke-opacity=".4"/>';
    L.forEach((m, i) => {
      const x = (10 - L.length + i) * cw + cw / 2, a = m.inn * sc, b = m.out * sc, fade = m.none || m.part ? ' opacity=".4"' : '';
      s += '<g data-act="moves" data-arg="' + m.y + '" role="button" aria-label="' + m.y + ': ' + (m.none ? 'not counted' : m.inn + ' came, ' + m.out + ' left') + '"><rect x="' + (x - cw / 2).toFixed(1) + '" y="0" width="' + cw + '" height="' + H + '" fill="transparent"/><g' + fade + '>'
        + (m.none ? '<rect x="' + (x - 5) + '" y="' + (mid - 10) + '" width="10" height="20" rx="2" fill="var(--ink-3)"/>'
          : '<rect x="' + (x - 5) + '" y="' + (mid - 1 - a).toFixed(1) + '" width="10" height="' + a.toFixed(1) + '" rx="2" fill="var(--town)"/><rect x="' + (x - 5) + '" y="' + (mid + 1) + '" width="10" height="' + b.toFixed(1) + '" rx="2" fill="var(--work)"/>'
          + '<text x="' + x + '" y="' + (mid - 5 - a).toFixed(1) + '">' + m.inn + '</text><text x="' + x + '" y="' + (mid + 13 + b).toFixed(1) + '">' + m.out + '</text>') + '</g>'
        + '</g>';
    });
    const yrs = L.map((m) => '<span>' + (m.now ? 'So far' : '’' + String(m.y).slice(2)) + '</span>'), pad = new Array(10 - L.length).fill('<span></span>');
    return '<div class="mstrip"><div class="lbl"><span>Came and went</span></div><div class="mkey t-small"><span><i style="background:var(--town)"></i>Came</span><span><i style="background:var(--work)"></i>Left</span></div>'
      + '<svg class="mvs" viewBox="0 0 ' + w + ' ' + H + '" width="100%" role="group" aria-label="Who came and who left, the last ten years">' + s + '</svg><div class="myrs t-small">' + pad.concat(yrs).join('') + '</div>'
      + '<p class="mline">' + esc(W.movesLine()) + '</p><p class="hint">Tap a year to see who, and why.' + (L.some((m) => m.none || m.part) ? ' Faded years were not counted by reason before this build.' : '') + '</p></div>';
  };

  // ---------- Old talk (S6-A, R19): stories the town has not forgotten ----------
  UI.oldTalk = (A) => {
    W.use(A);
    const o = W.oldTalk(); if (!o.n) return '';
    return '<div class="list boxed">' + LOOK.row({ act: 'glance', arg: 'oldtalk', icon: 'talk', title: 'Old talk', sub: 'The town still remembers old stories about ' + (o.n === 1 ? 'one person' : W.numLow(o.n) + ' people') + '. Somebody can bring one up again.' }) + '</div>';
  };

  // ---------- Town characters (S6-C, R28): the drunk, the crank, the busybody, the storyteller, the saint ----------
  UI.chars = (A) => {
    W.use(A);
    const cs = W.chars(); if (!cs.length) return '';
    return label('Characters', cs.length) + '<div class="list boxed">' + cs.map((c) => LOOK.row({ act: 'person', arg: c.id, face: LOOK.face(P(c.id), 32, { ring: false }), title: esc(ST.full(P(c.id))), sub: esc(c.word.replace(/^./, (x) => x.toUpperCase())) })).join('')
      + LOOK.row({ act: 'glance', arg: 'chars', icon: 'people', title: 'Everyone on the list', sub: 'Every town has its characters. When one dies, people say there will never be another.' }) + '</div>';
  };

  // ---------- Family names (S3-A, R26): the best thought of and the hardest, with what the town brings up ----------
  UI.famNames = (A) => {
    W.use(A);
    const fn = W.famNames ? W.famNames() : { best: [], worst: [] };
    if (!fn.best.length && !fn.worst.length) return '';
    // What the town brings up, and who: someone who married out of the name is "born a Hale" (S3 review).
    const born = (x) => { const p = x.e ? x.e.w.map(P).find((q) => q && q.bn === x.ln && q.ln !== x.ln) : null; return p ? ' (' + esc(p.fn) + ' was born ' + esc(ST.anW(x.ln)) + ')' : ''; };
    const row = (x, good) => LOOK.row({ act: 'glance', arg: 'fam:' + x.ln, icon: good ? 'star' : 'bolt', iconCls: good ? 'gold' : '', title: 'The ' + esc(x.ln) + ' name', sub: esc(x.word.replace(/^./, (c) => c.toUpperCase())) + ' · ' + W.numLow(x.n) + ' here' + (x.e ? ' · ' + esc(W.headline(x.e)) + ', ' + ST.year(x.e.d) + born(x) : x.why ? ' · ' + esc(x.why) : '') });
    return label('Family names') + '<p class="hint">A family name follows you: at work, at the polls, in front of a jury and when you marry. Tap one for everyone born with it.</p>'
      + (fn.best.length ? '<div class="list boxed">' + fn.best.map((x) => row(x, true)).join('') + '</div>' : '')
      + (fn.worst.length ? '<div class="list boxed">' + fn.worst.map((x) => row(x, false)).join('') + '</div>' : '');
  };

  // ---------- Streets (S3-C, R53): the worst three and the best three, and when each was last repaved ----------
  // (S3 review: one list, worst first; a tap shows the street on the Map.)
  // What the town has lost to the county, and its own voice there (S10-B, R74).
  UI.lostCard = (A) => {
    W.use(A); const L = W.lost(), c = W.commissioner(); if (!L.length && !c) return '';
    return (L.length ? label('What the town has lost') + '<div class="card lostcard">' + L.map((x) => btn('event', x.ev, 'kv', '<span>' + esc(x.t) + '</span><b>' + x.y + '</b>')).join('') + '</div>' : '')
      + (c ? '<div class="list boxed">' + LOOK.row({ act: 'person', arg: c.p.id, face: LOOK.face(c.p, 40), title: esc(ST.full(c.p)), sub: 'County commissioner since ' + c.since }) + '</div>' : '');
  };
  UI.streets = (A) => {
    W.use(A);
    const s = W.streets ? W.streets() : { all: [] };
    if (!s.all || !s.all.length) return '';
    const T = ST.T, at = (st) => { const l = T.L.find((x) => x.st === st && x.k === 'home') || T.L.find((x) => x.st === st && x.k !== 'lot'); return l ? l.i : -1; };
    const row = (x) => { const i = at(x.st); return LOOK.row({ act: i >= 0 ? 'showmap' : 'wheel', arg: i >= 0 ? i : 'map', icon: 'map', iconCls: x.cd < 30 ? '' : x.cd > 80 ? 'gold' : '', title: esc(x.st), sub: esc(W.streetWord(x.cd)) + ' · ' + (x.fix ? 'repaved ' + ST.year(x.fix) : 'not repaved in years') + (x.ph ? ' · ' + (x.ph === 1 ? 'a pothole open now' : x.ph + ' potholes open now') : '') }); };
    return label('Streets') + '<p class="hint">Worst first. The town repaves one street a year when it has the money. Streets full of potholes are dashed on the map. Every pothole counts when the council picks the street.</p>'
      + '<div class="list boxed">' + s.all.map(row).join('') + '</div>';
  };

  // ---------- Only you know (E21, E36): chips, the favourite children folded, every secret sealed until tapped ----------
  // The words of a secret are not in the page until it is unsealed (V.open), so nothing can leak by accident.
  const secCard = (A, s) => {
    const p = P(s.id), o = s.other >= 0 ? P(s.other) : null, open = A.V.open && A.V.open[s.key], fresh = open && A.V.justOpen === s.key;
    let h = '<div class="card scard' + (open ? ' isopen' : '') + '" data-key="' + esc(s.key) + '">';
    h += LOOK.row({ act: 'person', arg: p.id, face: LOOK.face(p, 40), title: esc(ST.full(p)) + (s.yours ? ' <span class="tiny-heart">' + icon('heart', 'xs heart-fill') + '</span>' : ''), sub: esc(W.adult(W.SECRETWORD[s.cat] || 'A secret')) + ' · ' + esc(ST.jobLine(p)), cls: 'srow0' });
    // Sealed, every card is the same height: a lock and "Tap to see", as in the mockup.
    if (!open) h += btn('unseal', s.key, 'secret sealed slim', icon('lock', 'sm') + '<span class="sbody"><span class="sh">Tap to see</span></span>', 'See this secret');
    else {
      h += '<div class="secret open' + (fresh ? ' unseal' : '') + '">' + icon('lock', 'sm') + '<p>' + esc(s.text) + (s.more ? '<span class="smore">' + esc(s.more) + '</span>' : '') + '</p></div>';
      const more = [];
      if (o) more.push(btn('person', o.id, 'pchip', LOOK.face(o, 28, { ring: false }) + '<span>' + esc(ST.full(o)) + '<small>' + esc(W.secretOther(s)) + '</small></span>'));
      if (W.secretKind(s) === 'r') more.push(btn('rumor', s.key.slice(1), 'chip', 'How it spread'));
      if (W.secretKind(s) === 'c') more.push(btn('case', s.key.slice(1), 'chip', 'The case'));
      if (more.length) h += '<div class="chips">' + more.join('') + '</div>';
    }
    return h + '</div>';
  };
  UI.secrets = (A) => {
    W.use(A);
    const now = A.now(), g = W.secretGroups(now);
    // A chip whose secrets have all come out since it was picked falls back to All.
    let chip = A.V.schip || 'all';
    if (chip === 'favs' ? !g.folded.length : chip !== 'all' && !g.counts[chip]) chip = 'all';
    const shown = W.secretShown(now, chip), cap = UI.lim(A, 30);
    let h = LOOK.topbar({ back: true, eye: '<span class="nw eyelock">' + icon('lock', 'xs') + ' Only you know</span>', title: g.items.length ? ST.num(g.items.length) + (g.items.length === 1 ? ' secret' : ' secrets') : 'No secrets' });
    h += '<p class="hint">Nobody in town can see this list. Who is hiding what, who else knows, and who it would hurt. Tap one to read it.</p>';
    if (!g.items.length) return h + '<div class="note">No secrets right now. That never lasts.</div>';
    // The chips stay put: Favorite child is always the last one while any are folded.
    const chips = W.SECRETCATS.filter((c) => c[0] === 'all' || g.counts[c[0]]).map((c) => [c[0], W.adult(c[1]), g.counts[c[0]]]);
    if (g.folded.length) chips.push(['favs', 'Favorite child', g.folded.length]);
    h += LOOK.chips(chips, chip, 'schip', 'slide scrollx fade-r');
    if (chip === 'favs') h += '<p class="hint">' + esc(W.favLine(shown.items.length)) + '. The children mostly can tell.</p>';
    // The favourite children fold into one row at the top, so it is easy to find; the bigger secrets follow.
    if (shown.fold) h += foldRow(shown.fold);
    shown.items.slice(0, cap).forEach((s) => { h += secCard(A, s); });
    h += UI.moreBtn(A, shown.items.length, 30, 'secrets');
    return h;
  };
  const foldRow = (n) => '<div class="list boxed">' + LOOK.row({ act: 'schip', arg: 'favs', icon: 'heart', title: esc(W.favLine(n)), sub: 'Tap to see who' }) + '</div>';

  // ---------- Bad blood (E29): grudges grouped by what started them, and feuds ----------
  // How long it will last (S17-A, D19): "Never fades", "Still stings", "Fading"; and the top reason, when it isn't the one above.
  const fades = (f) => { const a = P(f.holders[0]), b = f.target >= 0 ? P(f.target) : P(f.holders[1]), L = a && b ? ST.Z.reasons(ST.T, a, b).filter((r) => r.bad) : []; if (!L.length) return ''; const s = L.find((r) => r.ev > 0 && r.ev === f.ev && r.fw), r = s || L[0]; return '<p class="bbwhy">' + (s ? esc(r.fw.charAt(0).toUpperCase() + r.fw.slice(1)) + '.' : 'Why ' + esc(a.fn + ' can’t stand ' + b.fn + ': ' + r.t) + (r.d > 0 ? ' <span class="faint">(' + ST.year(r.d) + ', ' + esc(r.fw) + ')</span>' : '') + (r.sec ? ' <span class="tag sec">Only you know</span>' : '')) + '</p>'; };
  UI.badblood = (A) => {
    W.use(A);
    const now = A.now(), fs = W.feuds(now), cap = UI.lim(A, 30);
    let h = LOOK.topbar({ back: true, eye: 'Town', title: 'Bad blood' });
    h += '<p class="hint">Who can’t forgive whom, and why. People who blame the same person for the same thing share a card. Your people come first.</p>';
    // Family feuds handed down (S7-C, R35): two names, since when, how it began, a shop one side won't go into.
    const ff = W.familyFeuds ? W.familyFeuds() : [];
    if (ff.length) {
      h += LOOK.label('Family feuds', ff.length);
      ff.forEach((f) => {
        // (each face the eldest of the name, labelled and tappable: S7 review)
        h += '<div class="card bbcard"><span class="bbfaces">' + f.ids.map((id) => { const q = P(id); return btn('person', id, 'bbwho', LOOK.face(q, 36, { ring: false }) + '<small>' + esc(q.fn) + '</small>'); }).join('<span class="bbto">and</span>') + '</span>'
          + '<p class="bbtext">' + esc(f.title) + '</p><p class="bbwhy">' + esc(f.sub) + '</p>'
          + (f.why ? '<p class="bbwhy">' + UI.linked(f.why) + (f.born ? ' ' + esc(f.born) : '') + '</p>' : '') + (f.shop ? '<p class="bbwhy">' + esc(f.shop) + '</p>' : '')
          + '<div class="bbfoot">' + (f.sec ? '<span class="tag sec">Only you know</span>' : '') + btn('event', f.ev, 'link', 'How it began') + '</div></div>';
      });
    }
    if (!fs.length) return h + '<div class="note">No grudges or feuds right now. Give it time.</div>';
    h += LOOK.label('Grudges and feuds', fs.length);
    fs.slice(0, cap).forEach((f) => {
      const hs = f.holders.map(P), q = f.target >= 0 ? P(f.target) : null;
      // The same plain faces all through; a word, not an arrow, says who blames whom.
      const faces = '<span class="bbfaces">' + (hs.length > 2 ? LOOK.faceStack(f.holders, 36, 3) : hs.map((o) => LOOK.face(o, 36, { ring: false })).join('')) + (q ? (f.both ? '' : '<span class="bbto">' + (hs.length === 1 ? 'blames' : 'blame') + '</span>') + LOOK.face(q, 36, { ring: false }) : '') + '</span>';
      h += '<div class="card bbcard">' + faces
        + '<p class="bbtext">' + UI.linked(f.text) + '</p>'
        + (f.why ? '<p class="bbwhy">' + UI.linked(f.why) + '</p>' : '') + fades(f)
        + '<div class="bbfoot">' + (f.feud && q && !f.both ? '<span class="meta">A feud too</span>' : '') + (f.yours ? '<span class="tag">Your people</span>' : '') + (f.sec ? '<span class="tag sec">Only you know</span>' : '')
        + btn('event', f.ev, 'link', 'Read the story') + '</div></div>';
    });
    h += UI.moreBtn(A, fs.length, 30);
    return h;
  };

  // ---------- Settings: one page, in the order of plan 3.2 ----------
  UI.settings = (A) => {
    const S = A.S, T = ST.T, PAL = (typeof window !== 'undefined' && window.PALETTES) || null;
    let h = LOOK.topbar({ back: true, eye: 'Town', title: 'Settings' });
    // Time
    let x = UI.choiceList('setspeed', A.SPEEDS.map((s) => [s[0], s[1], s[3]]), S.paused ? null : S.speed);
    const on = S.sync !== false, gap = A.clockGap ? A.clockGap() : 0;
    x += srow('Follow the phone’s clock', 'At real time the town’s clock keeps step with your phone’s.', sw('syncset', on, 'Follow the phone’s clock'));
    if (on && A.synced && A.synced() && Math.abs(gap) >= 2) x += '<p class="hint">The town is ' + UI.span(gap) + (gap > 0 ? ' behind' : ' ahead of') + ' your phone.</p>' + btn('clockmatch', null, 'wide', gap > 0 ? 'Catch the town up to your phone’s time' : 'Run the town on to your phone’s time tomorrow');
    x += srow('Keep the screen on', 'While the app is open, so you can watch. It sleeps after ten minutes with no touch.', sw('awakeset', S.awake, 'Keep the screen on'));
    x += btn('go', 'time', 'wide', icon('clock', 'sm') + 'Skip ahead, time-lapse, what if');
    h += group('Time', x);
    // While the app is closed
    h += group('While the app is closed', '<p class="hint">How far the town gets for each real day you are away.</p>' + UI.choiceList('setaway', [[1, 'Real time', 'A day away is a day in town.'], [7, 'A week a day', 'Each day away, a week goes by.'], [30, 'A month a day', 'Each day away, a month goes by.']], S.away));
    // Alerts
    const blocked = S.alerts && A.blocked && A.blocked();
    x = srow('Alerts for people you follow', blocked ? 'On here, but blocked in the phone’s settings.' : 'When something big happens to one of them.', sw('alerts', S.alerts, 'Alerts for people you follow'));
    if (blocked) x += btn('alertset', null, 'wide solid', 'Allow alerts in the phone’s settings');
    if (S.alerts && !blocked && typeof window !== 'undefined' && window.Native && window.Native.testAlert) x += btn('alerttest', null, 'wide', 'Send a test alert');
    x += btn('go', 'notify', 'wide', 'Morning paper, quiet hours, what alerts are about');
    h += group('Alerts', x);
    // Roger and motion
    x = srow('Show Roger', 'Roger tells you what is going on in town.', sw('rogerset', S.roger !== false, 'Show Roger'))
      + srow('Buzz', 'A small buzz when you tap.', sw('buzzset', S.buzz !== false, 'Buzz'))
      + srow('Less motion', 'Calmer screens, no bouncing.', sw('calmset', !!S.calm, 'Less motion'))
      + btn('tipsreset', null, 'wide', 'Show tips again');
    h += group('Roger and motion', x);
    // Grown-up content (S1-A)
    h += group('Words', srow('Grown-up content', 'Shows adult life as it is: drinking, affairs, crime and strong language. Off: softer words.', sw('adultset', S.adult !== false, 'Grown-up content')));
    // Text size
    h += group('Text size', LOOK.seg('textsize', [[0, 'Phone'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']], S.tz || 0) + '<p class="hint">“Phone” follows the phone’s own text size.</p>');
    // Colours
    x = srow('Tint follows the month', 'A different colour each month.', sw('themeauto', S.theme.auto, 'Tint follows the month'));
    if (!S.theme.auto && PAL) x += '<div class="months">' + PAL.THEMES.map((t, i) => '<button type="button" data-act="month" data-arg="' + (i + 1) + '" style="background:' + t.bg + ';border-color:' + (S.theme.month === i + 1 ? t.acc : t.chipb) + ';color:' + t.acctext + '">' + t.key + '</button>').join('') + '</div>';
    x += srow('Left-handed', 'Buttons move to the left.', sw('lefty', S.left, 'Left-handed'));
    h += group('Colors', x);
    // The town
    x = '<div class="askrow"><input id="tname" class="inp" value="' + esc(T.name) + '" maxlength="22" aria-label="Town name">' + btn('rename', null, 'pill', 'Rename') + '</div>';
    x += btn('sharepaper', null, 'wide', icon('share', 'sm') + 'Share this week’s paper');
    x += btn('go', 'towns', 'wide', icon('home', 'sm') + 'Your towns, restore points, files');
    x += btn('go', 'health', 'wide', icon('heart', 'sm') + 'Town health check and bug report');
    x += btn('go', 'news', 'wide', 'What’s new in this build');
    x += btn('go', 'guide', 'wide', icon('guide', 'sm') + 'The guide');
    x += btn('reset', null, 'wide danger', 'Reset the town');
    h += group('The town', x);
    // The build number is a quiet button: tapped 7 times in 3 seconds it opens the tester's checklist (tools.js, Y85).
    h += '<p class="hint">Town seed ' + T.seed + ' · founded ' + T.founded + ' · ' + ST.num(T.P.filter((p) => !p.off).length) + ' people on record · <button type="button" class="buildtap" data-act="buildtap">build ' + esc(A.BUILD) + '</button></p>';
    return h;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
