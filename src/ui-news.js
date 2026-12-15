// Small Town: the News tab (screen id 'paper'): The Ledger, Your people and Past years, and one story's page
// (screen id 'event'), in the Emerald night look. Display only and safe in node: no document, no dice, no clock.
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, W = ST.W, P = (id) => ST.P(id);
  const esc = LOOK.esc, icon = LOOK.icon, face = LOOK.face, label = LOOK.label;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const cat = (e) => ST.CATS[ST.cat(e)][0], col = (e) => 'var(--' + ST.cat(e) + ')';
  // A div that acts as a button, so the names inside it can be tapped on their own (E24).
  const tap = (act, arg, cls, inner) => '<div class="' + cls + '" role="button" tabindex="0"' + attr(act, arg) + '>' + inner + '</div>';
  const textL = (e) => UI.linked(ST.text(e, UI.LINK));
  const note = (t) => '<div class="note">' + t + '</div>';
  const when = (e, now) => (UI.whenShort ? UI.whenShort(e, now) : ST.dateStr(e.d));

  // Which part of the paper: Past years while the old Archive range is on, else The Ledger or Your people.
  UI.newsSeg = (A) => (A.V.pr === 'all' ? 'past' : A.V.nseg === 'yours' ? 'yours' : 'ledger');
  const mast = (A, now) => {
    const T = ST.T, c = ST.ymd(now.day), issue = Math.floor((now.day - ST.dnum(T.founded, 3, 1)) / 7) + 1;
    return '<div class="mast"><div class="eye">' + ST.DOW[c.dow].slice(0, 3) + ' · ' + ST.MON[c.m] + ' ' + c.d + ', ' + c.y + ' · No. ' + ST.num(issue) + '</div><h1>The ' + esc(T.name.split(' ')[0]) + ' Ledger</h1></div>';
  };

  // The lead story: kicker, a big headline, why it came about, and the faces of who it is about.
  const lead = (A, e, now) => {
    const cz = ST.causes(e).filter((x) => ST.printable(x)), ef = ST.effects(e).filter((x) => ST.printable(x) && ST.visible(x, now));
    const ppl = e.w.map(P).filter((p) => p).slice(0, 3);
    return tap('event', e.i, 'paper-lead', '<span class="kicker">' + LOOK.catTag(e) + '<span class="t-small faint">' + ST.dateStr(e.d, true) + '</span></span>'
      + '<h2>' + esc(ST.headline(e)) + '</h2><span class="lead-body dropcap">' + (ST.text(e).replace(/\.$/, '') === ST.headline(e).replace(/\.$/, '') ? '' : textL(e)) + (cz.length ? ' It follows this: ' + textL(cz[0]) : '') + (ef.length ? ' Since then: ' + textL(ef[0]) : '') + '</span>'
      + (ppl.length ? '<span class="lead-who">' + ppl.map((p) => '<span class="lw">' + face(p, 32) + '<span>' + esc(ST.full(p)) + '<small>' + esc(ST.jobLine(p)) + '</small></span></span>').join('') + '</span>' : '')
      + '<span class="readon">Read the story' + icon('chev', 'xs') + '</span>');
  };
  const brief = (e, now) => tap('event', e.i, 'brief', '<span class="bk"><i class="dot" style="background:' + col(e) + '"></i>' + esc(cat(e)) + '</span><span class="bh">' + textL(e) + '</span><span class="t-small faint">' + when(e, now) + '</span>');

  const ledger = (A, now) => {
    const T = ST.T, r = A.V.pr && A.V.pr !== 'all' ? A.V.pr : 'week';
    let h = LOOK.chips([['day', 'Today'], ['week', 'This week'], ['year', 'This year']], r, 'pr');
    const from = now.day - (r === 'day' ? 0 : r === 'week' ? 6 : 364), evs = ST.news(from, now.day, now, r === 'year' ? 3 : 1);
    const word = r === 'day' ? 'day' : r === 'week' ? 'week' : 'year';
    if (!evs.length) {
      // A quiet stretch still has its small doings: the paper runs them as an "Around town" column.
      const small = T.E.filter((e) => e.d >= from && e.d <= now.day && e.k === 'moment' && ST.visible(e, now) && !ST.hushed(e) && !/money|family|love/.test((e.x && e.x.c) || '')).slice(-8).reverse();
      h += small.length ? note('A quiet ' + word + '. No big news, but here is what went on around town.') + label('Around town') + '<div class="list">' + small.map((e) => UI.erow(e, now, true)).join('') + '</div>'
        : note('No news is good news. Nothing to print ' + (r === 'day' ? 'today' : 'this ' + word) + '.');
    } else {
      h += lead(A, evs[0], now);
      const rest = evs.slice(1, r === 'year' ? 60 : 24);
      if (rest.length) h += '<div class="brief-head">In brief</div><div class="briefs">' + rest.map((e) => brief(e, now)).join('') + '</div>';
    }
    if (r !== 'day') { const st = ST.stories(from, now.day, now, r === 'year' ? 4 : 2); if (st.length) h += label(r === 'year' ? 'Stories this year' : 'Stories this week') + UI.storyCards(A, st); }
    h += UI.obits(A, from, now.day, r === 'year' ? 8 : 6);
    if (r !== 'year') h += UI.wantedCard(A);
    const otd = ST.onThisDay(now);
    if (otd) h += btn('event', otd.i, 'card', '<span class="lbl">' + (ST.ymd(otd.d).d === ST.ymd(now.day).d ? 'On this day' : 'This week') + ' · ' + ST.year(otd.d) + '</span><span class="ctitle">' + esc(ST.text(otd)) + '</span>');
    return h;
  };

  // Your people: their threads, then what happened to each of them lately.
  const yours = (A, now) => {
    const T = ST.T, fol = (T.follow || []).map(P).filter((p) => p);
    let h = '<div class="list boxed">' + LOOK.row({ act: 'go', arg: 'threads', icon: 'scroll', title: 'Threads to watch', sub: 'Stories still going, and where they might go' }) + '</div>';
    if (!fol.length) return h + '<div class="empty">' + (A.S.roger === false ? '' : '<div class="fr">' + LOOK.still('peek', 96, null, A) + '</div>') + '<p>Follow someone and their news shows up here.</p>' + btn('wheel', 'people', 'btn primary', 'Find someone') + '</div>';
    const from = now.day - 30;
    fol.slice(0, UI.lim(A, 12)).forEach((p) => {
      const evs = ST.lifeOf(p, now).filter((e) => e.d >= from && !W.hushed(e)).slice(0, 3);
      h += '<div class="lbl"><span>' + esc(ST.full(p)) + '</span>' + btn('person', p.id, 'link', 'Open') + '</div>';
      h += evs.length ? '<div class="list">' + evs.map((e) => UI.erow(e, now, true)).join('') + '</div>' : '<p class="hint">' + esc(p.fn) + ': ' + (p.d ? 'died ' + ST.year(p.d) + '.' : p.aw ? 'moved away.' : 'a quiet month.') + '</p>';
    });
    return h + UI.moreBtn(A, fol.length, 12, 'people');
  };

  // Past years: every year with its biggest story, and the year-by-year chart.
  const past = (A, now) => {
    const T = ST.T, best = {};
    T.E.forEach((e) => { if (e.m < 3) return; const y = ST.year(e.d); if ((!best[y] || e.m > best[y].m) && ST.printable(e)) best[y] = e; });
    const ys = T.stats.slice().reverse();
    return (UI.yearChart ? UI.yearChart(A) : '') + label('Every year', ys.length) + '<div class="list boxed">' + ys.slice(0, UI.lim(A, 80)).map((s) => { const top = best[s.y]; return LOOK.row({ act: 'year', arg: s.y, title: '<span class="num gold">' + s.y + '</span> · ' + esc(top ? ST.headline(top) : 'A quiet year'), sub: s.pop + ' people' }); }).join('') + '</div>' + UI.moreBtn(A, ys.length, 80, 'years');
  };

  UI.paper = (A) => {
    W.use(A);
    const now = A.now(), seg = UI.newsSeg(A);
    let h = mast(A, now);
    h += UI.tip(A, 'news', 'This is the town paper. Tap Your people for news about the people you follow. Tap Past years to go back to the start.', 'left', UI.chapter('The paper and the archive'));
    h += LOOK.seg('nseg', [['ledger', 'The Ledger'], ['yours', 'Your people'], ['past', 'Past years']], seg);
    return h + (seg === 'past' ? past(A, now) : seg === 'yours' ? yours(A, now) : ledger(A, now));
  };

  // ---------- one story ----------
  UI.event = (A) => {
    const T = ST.T, now = A.now(), e = T.ei[+A.V.arg];
    if (!e) return LOOK.topbar({ back: true, eye: 'News', title: 'Forgotten' }) + note('This was small enough that the town has already forgotten it.');
    let h = LOOK.topbar({ back: true, eye: esc(cat(e)) + ' · ' + ST.dateStr(e.d, true) + ' · ' + ST.clock(e.h), title: 'What happened', right: UI.pinnable(e) ? UI.pinBtn(A, e, true) : '' });
    h += '<div class="bigtext">' + UI.linked(ST.text(e, UI.LINK)) + '</div>';
    if (ST.hushed(e)) h += '<div class="note">' + icon('lock', 'xs') + ' <span class="tag sec">Only you know</span> Only you and the people involved know this. It isn’t in the paper.</div>';
    const ppl = e.w.map(P).filter((p) => p);
    if (ppl.length || (e.p != null && e.p >= 0)) h += '<div class="chips">' + ppl.slice(0, 8).map((p) => btn('person', p.id, 'pchip', face(p, 28, { ring: false }) + '<span>' + esc(ST.full(p)) + '</span>')).join('') + (e.p != null && e.p >= 0 && T.L[e.p] ? btn('place', e.p, 'chip', icon('pin', 'xs') + esc(ST.plName(T.L[e.p]))) : '') + '</div>';
    if (e.k === 'vote') h += UI.voteCard(A, e);
    if (e.k === 'election' && e.x) h += UI.electionCard(A, e);
    if (e.k === 'death' && P(e.w[0]) && P(e.w[0]).dEv === e.i) h += UI.obitCard(A, P(e.w[0]));
    h += UI.footNote(A, e);
    const ru = ST.rumorFor(e.i); if (ru) h += btn('rumor', ru.i, 'wide', icon('ear', 'sm') + (ru.pub ? 'How the talk spread' : 'Who knows about this'));
    const ch = ST.chain(e);
    h += '<div class="shead">Why it happened</div>';
    h += ch.length ? '<div class="chain">' + ch.map((c) => btn('event', c.e.i, 'cn', '<span style="width:' + (c.depth - 1) * 14 + 'px;flex-shrink:0"></span><span class="rail"></span><span class="dot" style="background:' + col(c.e) + '"></span><span class="ebody"><span class="etext">' + esc(ST.text(c.e)) + '</span><span class="emeta">' + ST.dateStr(c.e.d) + (ST.hushed(c.e) ? ' <span class="tag sec">Only you know</span>' : '') + '</span></span>')).join('') + '</div>'
      : note('No single cause on record. Some things just happen.');
    const ef = ST.effects(e).filter((x) => ST.visible(x, now));
    h += '<div class="shead">What it led to</div>';
    h += ef.length ? '<div class="list">' + ef.slice(0, UI.lim(A, 30)).map((x) => UI.erow(x, now, true)).join('') + '</div>' + UI.moreBtn(A, ef.length, 30) : note('Nothing yet.');
    const rem = T.live.map(P).map((p) => [(p.mem || []).find((m) => m[0] === e.i), p]).filter((x) => x[0]);
    if (rem.length) {
      const n = UI.lim(A, 12);
      h += label('Still carried by', rem.length) + '<div class="fchips scrollx">' + rem.sort((a, b) => Math.abs(b[0][1]) - Math.abs(a[0][1]) || a[1].id - b[1].id).slice(0, n).map((x) => btn('person', x[1].id, 'pchip', face(x[1], 28, { ring: false }) + '<span>' + esc(ST.full(x[1])) + '<small>' + (x[0][1] >= 2 ? 'A good memory' : x[0][1] <= -3 ? 'Never got over it' : x[0][1] < 0 ? 'Still stings' : 'Remembers') + '</small></span>')).join('') + (rem.length > n ? btn('more', null, 'chip', (rem.length - n) + ' more') : '') + '</div>';
    }
    return h;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
