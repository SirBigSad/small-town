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
  // The place button of an event: when somebody else has the building or the house by now, it says so.
  const OWNH = { estatesale: 1, shortmonth: 1, chorefight: 1, pawned: 1, foundstash: 1, evicted: 1, foreclosed: 1, burglary: 1, fire: 1 };
  const placeNow = (e) => {
    const T = ST.T, l = T.L[e.p], n = ST.plName(l).replace(/^./, (c) => c.toUpperCase()), low = (s) => String(s).toLowerCase().replace(/^the /, '');
    if (l.biz && !l.biz.pub && low(ST.pnEv(e, T)) !== low(n)) return n + ' is there now';
    const h = l.k === 'home' && l.hh.length && OWNH[e.k] ? T.H[l.hh[0]] : null; return h && !e.w.some((i) => h.m.indexOf(i) >= 0 || (T.P[i] && T.P[i].hh0 === h.i)) ? 'The ' + ST.plural(ST.hhName(h)) + ' are there now' : n;
  };
  const note = (t) => '<div class="note">' + t + '</div>';
  const when = (e, now) => (UI.whenShort ? UI.whenShort(e, now) : ST.dateStr(e.d));

  // Which part of the paper: Past years while the old Archive range is on, else The Ledger or Your people.
  UI.newsSeg = (A) => (A.V.pr === 'all' ? 'past' : A.V.nseg === 'yours' ? 'yours' : 'ledger');
  // Under the name of the paper: whose it is right now (S11-B, R80).
  const byline = () => {
    const T = ST.T, p = ST.editor ? ST.editor(T) : null; if (!T.ed) return '';
    return p ? btn('person', p.id, 'byline', 'Edited by ' + esc(ST.full(p)), 'Edited by ' + ST.full(p)) : '<div class="byline none">' + (T.ed.last >= 0 ? 'Looking for an editor' : 'No editor yet') + '</div>';
  };
  const mast = (A, now) => {
    const T = ST.T, c = ST.ymd(now.day), issue = Math.floor((now.day - ST.dnum(T.founded, 3, 1)) / 7) + 1;
    return '<div class="mast"><div class="eye">' + ST.DOW[c.dow].slice(0, 3) + ' · ' + ST.MON[c.m] + ' ' + c.d + ', ' + c.y + ' · No. ' + ST.num(issue) + '</div><h1>The ' + esc(T.name.split(' ')[0]) + ' Ledger</h1>' + byline() + '</div>';
  };

  // The lead story: kicker, a short headline (E28), the story without saying the headline again (E53; a death is told
  // by its obituary), why it came about, and the faces of who it is about.
  const lead = (A, e, now) => {
    // A cause or an outcome that only says the lead again (a death and the accident behind it) is left out.
    const cz = ST.causes(e).filter((x) => ST.printable(x) && !W.sameStory(e, x)), ef = W.effects(e).filter((x) => ST.printable(x) && ST.visible(x, now) && !W.sameStory(e, x));
    const lc = (t) => t.replace(/^(The|A|An|His|Her|Their|Nobody|No|Someone|Somebody|Everyone|It|There|This|That)\b/, (c) => c.toLowerCase());
    const ppl = e.w.map(P).filter((p) => p).slice(0, 3);
    // The big first letter needs plain text: a name at the very start is not a button.
    const body = (W.leadText(e, UI.LINK).replace(/^\u0001\d+\|([^\u0002]*)\u0002/, '$1') + (cz.length ? ' It came after ' + lc(W.sentences(ST.text(cz[0], UI.LINK))[0] || '') : '') + (ef.length ? ' Since then, ' + lc(W.sentences(ST.text(ef[0], UI.LINK))[0] || '') : '')).trim();
    return tap('event', e.i, 'paper-lead', '<span class="kicker">' + LOOK.catTag(e) + '<span class="t-small faint">' + ST.dateStr(e.d, true) + '</span></span>'
      + '<h2>' + esc(W.headline(e)) + '</h2>' + (body ? '<p class="lead-body dropcap">' + UI.linked(body) + '</p>' : '')
      + (ppl.length ? '<span class="lead-who">' + ppl.map((p) => '<span class="lw">' + face(p, 32) + '<span>' + esc(ST.full(p)) + '<small>' + esc(ST.jobLine(p)) + '</small></span></span>').join('') + '</span>' : '')
      + '<span class="readon">Read the story' + icon('chev', 'xs') + '</span>');
  };
  const brief = (e, now) => tap('event', e.i, 'brief', '<span class="bk"><i class="dot" style="background:' + col(e) + '"></i>' + esc(cat(e)) + '</span><span class="bh">' + esc(W.headline(e)) + '</span><span class="t-small faint">' + when(e, now) + '</span>');
  // Births in the same stretch are one item: "Three babies in three weeks", with each baby's name to tap.
  const briefBirths = (bs, now) => {
    const last = bs.reduce((a, b) => (b.d > a.d || (b.d === a.d && b.i > a.i) ? b : a));
    return tap('event', last.i, 'brief births', '<span class="bk"><i class="dot" style="background:var(--family)"></i>' + esc(cat(last)) + '</span><span class="bh">' + esc(W.birthsHead(bs)) + '</span><span class="bs">' + UI.linked(W.birthsNames(bs)) + '</span><span class="t-small faint">' + when(last, now) + '</span>');
  };

  // The editorial, the letters and the classifieds (S11-B, R80, D76). The latest editorial stays a month.
  const opinion = (A, now, from, r) => {
    const T = ST.T, ok = (e) => ST.visible(e, now) && ST.printable(e), back = Math.min(from, now.day - 30), ed = [], le = []; let h = '';
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= back; i--) { const e = T.E[i]; if (e.k === 'editorial' && ok(e)) ed.push(e); else if (e.k === 'lettered' && ok(e)) le.push(e); }
    if (ed.length) { const e = ed[0], p = P(e.w[0]); h += label('Editorial') + tap('event', e.i, 'card opin', '<h3 class="h3">' + esc(ST.edTitle(e)) + '</h3><p class="ctext">' + (e.x.sd > 0 ? 'The Ledger is for ' : 'The Ledger is against ') + esc(ST.issueW(e.x)) + '.' + (e.x.n > 1 ? ' ' + (e.x.n === 2 ? 'The second time' : 'The third time') + ' it has said so.' : '') + '</p><span class="t-small faint">' + esc(ST.full(p)) + ', editor · ' + when(e, now) + '</span>'); }
    if (le.length) h += label('Letters', le.length > 1 ? le.length : null) + '<div class="list boxed">' + le.slice(0, r === 'year' ? 10 : 4).map((e) => tap('event', e.i, 'letter', '<p class="lq">“' + esc(W.letterLine(e)) + '”</p><span class="t-small faint">' + esc(ST.full(P(e.w[0]))) + (e.x.k && ST.D.ISSUES[e.x.k] ? ', on ' + esc(ST.issueW(e.x)) : '') + ' · ' + when(e, now) + '</span>')).join('') + '</div>';
    if (r !== 'year') { const cl = W.notices(now, 14).slice(0, 6), g = T.L.find((l) => l.k === 'grocery' && l.biz && !l.biz.closed); if (cl.length) h += label('Classifieds') + UI.pinCards(cl) + (g ? '<div class="chips">' + btn('place', g.i, 'chip', icon('pin', 'xs') + 'The board by the door') + '</div>' : ''); }
    return h;
  };
  // Cards on a board: each opens the story behind it, or the place, or the person to ask.
  UI.pinCards = (ns) => '<div class="noteboard">' + ns.map((n) => { const a = n.ev > 0 && ST.T.ei[n.ev] ? ['event', n.ev] : n.who != null ? ['person', n.who] : ['place', n.pl]; return tap(a[0], a[1], 'pin-card', '<span class="pt">' + esc(W.adult(n.t)) + '</span><span class="ps">' + esc(n.s) + '</span>'); }).join('') + '</div>';
  UI.board = (A, lot) => { const b = W.board(A.now(), lot); return label('The board by the door', b.length || null) + (b.length ? UI.pinCards(b) : note('Nothing on it but thumbtacks.')); };

  // The Ledger's office (S11-B, R80): who edits it, how it reads, and the sides it has taken.
  UI.paperCard = (A, l) => {
    const T = ST.T, o = T.ed, p = ST.editor(T); if (!o) return '';
    const sides = Object.keys(o.bias).filter((k) => ST.D.ISSUES[k]), foe = o.fued.map(P).filter((q) => q && !q.d && !q.aw), kv = (a, b) => '<div class="kv"><span>' + a + '</span><b>' + esc(b) + '</b></div>';
    let h = label('The Ledger') + '<div class="card"><div class="ctitle">' + (p ? 'Edited by ' + UI.linked(UI.LINK.p(p.id)) + ' since ' + ST.year(o.since) : o.last >= 0 ? 'Looking for an editor' : 'No editor yet') + '</div>' + (p ? '<div class="ctext">' + esc(W.edTone(p)) + '</div>' : '');
    if (l.ppr) h += '<div class="ctext">The paper has the back room, behind the mail slots.</div>';
    // (the latest three each way: a long time in the chair is a long list)
    const took = (d) => { const a = sides.filter((k) => o.bias[k] * d > 0); return a.length ? a.slice(-3).reverse().map((k) => ST.issueW({ k: k })).join('; ') + (a.length > 3 ? '; and ' + W.numw(a.length - 3).toLowerCase() + ' more' : '') : 'nothing yet'; };
    if (p && sides.length) h += kv('Has written for', took(1)) + kv('And against', took(-1));
    h += '</div>' + '<div class="chips">' + btn('gotab', 'paper', 'chip', icon('scroll', 'xs') + 'Read the Ledger') + '</div>';
    if (p && foe.length) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + UI.linked(UI.LINK.p(p.id) + ' can’t stand ' + ST.list(foe.map((q) => UI.LINK.p(q.id))) + '. It shows in the paper.') + '</p></div>';
    return h;
  };

  const ledger = (A, now) => {
    const T = ST.T, r = A.V.pr && A.V.pr !== 'all' ? A.V.pr : 'week';
    let h = LOOK.chips([['day', 'Today'], ['week', 'This week'], ['year', 'This year']], r, 'pr');
    const from = now.day - (r === 'day' ? 0 : r === 'week' ? 6 : 364), evs = W.paperNews(from, now.day, now, r === 'year' ? 3 : 1).filter((e) => e.k !== 'editorial' && e.k !== 'lettered'); // (those have sections of their own)
    const word = r === 'day' ? 'day' : r === 'week' ? 'week' : 'year';
    if (!evs.length) {
      // A quiet stretch still has its small doings: the paper runs them as an "Around town" column.
      const small = T.E.filter((e) => e.d >= from && e.d <= now.day && e.k === 'moment' && ST.visible(e, now) && !ST.hushed(e) && !/money|family|love/.test((e.x && e.x.c) || '')).slice(-8).reverse();
      h += small.length ? note('A quiet ' + word + '. No big news, but here is what went on around town.') + label('Around town') + '<div class="list">' + small.map((e) => UI.erow(e, now, true)).join('') + '</div>'
        : note('No news is good news. Nothing to print ' + (r === 'day' ? 'today' : 'this ' + word) + '.');
    } else {
      // I41: the lead is the week's biggest story by weight (W.pickLead), not just the first in the list.
      const li = W.pickLead(evs), top = evs[li];
      h += lead(A, top, now);
      // In brief never tells the lead story again.
      const rest = W.mergeBirths(evs.filter((x, i) => i !== li && !W.sameStory(top, x))).slice(0, r === 'year' ? 59 : 23);
      if (rest.length) h += '<div class="brief-head">In brief</div><div class="briefs">' + rest.map((e) => (e.births ? briefBirths(e.births, now) : brief(e, now))).join('') + '</div>';
    }
    h += opinion(A, now, from, r);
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
    // Your animals (S13-B): what happened to each lately.
    const from = now.day - 30, an = W.folAnimals(), anH = an.map((a) => { const evs = T.E.filter((e) => e.d >= from && e.x && e.x.an === a.i && ST.visible(e, now)).slice(-3).reverse(); return '<div class="lbl"><span>' + esc(a.n || 'A stray') + ', the ' + a.k + '</span>' + btn('animal', a.i, 'link', 'Open') + '</div>' + (evs.length ? '<div class="list">' + evs.map((e) => UI.erow(e, now, true)).join('') + '</div>' : '<p class="hint">' + esc(W.animalNow(a) || 'A quiet month') + '.</p>'); }).join('');
    // Your shops (S14-C): what happened at each lately.
    const shH = W.folShops().map((l) => { const evs = T.E.filter((e) => e.d >= from && W.shopOf(e) === l.i && ST.visible(e, now) && !W.hushed(e)).slice(-3).reverse(); return '<div class="lbl"><span>' + esc(ST.plName(l).replace(/^./, (c) => c.toUpperCase())) + '</span>' + btn('place', l.i, 'link', 'Open') + '</div>' + (evs.length ? '<div class="list">' + evs.map((e) => UI.erow(e, now, true)).join('') + '</div>' : '<p class="hint">' + esc(W.shopNow(l, now)) + '.</p>'); }).join('');
    if (!fol.length && (anH || shH)) return h + anH + shH;
    if (!fol.length) return h + '<div class="empty">' + (A.S.roger === false ? '' : '<div class="fr">' + LOOK.still('peek', 96, null, A) + '</div>') + '<p>Follow someone and their news shows up here.</p>' + btn('wheel', 'people', 'btn primary', 'Find someone') + '</div>';
    fol.slice(0, UI.lim(A, 12)).forEach((p) => {
      const evs = ST.lifeOf(p, now).filter((e) => e.d >= from && !W.hushed(e)).slice(0, 3);
      h += '<div class="lbl"><span>' + esc(ST.full(p)) + '</span>' + btn('person', p.id, 'link', 'Open') + '</div>';
      h += evs.length ? '<div class="list">' + evs.map((e) => UI.erow(e, now, true)).join('') + '</div>' : '<p class="hint">' + esc(p.fn) + ': ' + (p.d ? 'died ' + ST.year(p.d) + '.' : p.aw ? 'moved away.' : 'a quiet month.') + '</p>';
    });
    return h + UI.moreBtn(A, fol.length, 12, 'people') + anH + shH;
  };

  // E30: Past years as decade chapters. Each: the mayors, the biggest story, a feud that started, the wedding of the
  // decade, faces of people born here then, the numbers, and its years to open.
  UI.decades = (A) => {
    const ds = W.decades(); if (!ds.length) return '';
    // A death's headline is only a name and an age, so the big story says what happened in a sentence.
    const evRow = (e, ic, what, full) => LOOK.row({ act: 'event', arg: e.i, icon: ic, iconCls: 'gold', title: esc(full ? W.firstSentences(W.plainNames(ST.text(e, UI.LINK)), 1, 110) : W.headline(e)), sub: what + ' · ' + ST.year(e.d) });
    const WEDW = ['Wedding of the decade', 'The big wedding', 'The wedding they still talk about', 'Most talked-about wedding'];
    return label('Decade by decade', ds.length) + ds.map((d) => {
      const may = d.mayors.map(P).filter(Boolean), last = d.years[d.years.length - 1];
      let h = '<div class="card decade"><div class="dec-top"><h3 class="h3">' + esc(d.title) + '</h3>' + (last ? '<span class="t-small faint">' + ST.num(d.pop) + ' people by ' + last + '</span>' : '') + '</div>';
      h += '<p class="dec-nums"><b class="num gold">' + ST.num(d.b) + '</b> born · <b class="num gold">' + ST.num(d.died) + '</b> died · <b class="num gold">' + ST.num(d.mar) + '</b> ' + (d.mar === 1 ? 'wedding' : 'weddings') + '</p>';
      if (may.length) h += '<div class="dec-may"><span class="t-small faint">' + (may.length > 1 ? 'Mayors' : 'Mayor') + '</span><div class="fchips fwrap">' + may.map((p) => btn('person', p.id, 'pchip', face(p, 28, { ring: false }) + '<span>' + esc(ST.full(p)) + '</span>')).join('') + '</div></div>';
      h += '<div class="list">' + (d.big ? evRow(d.big, 'star', 'The big story', true) : '') + (d.feud ? evRow(d.feud, 'flag', 'Bad blood started') : '') + (d.wed ? evRow(d.wed, 'heart', WEDW[Math.floor(ST.hash(d.d, ST.T.seed, 5) * WEDW.length)]) : '') + '</div>';
      if (d.born.length) h += '<div class="dec-born"><span class="t-small faint">Born here then · ' + ST.num(d.bornN) + '</span><div class="dec-faces">' + d.born.map((id) => btn('person', id, 'dface', face(P(id), 34, { ring: false }), ST.full(P(id)))).join('') + (d.bornN > d.born.length ? '<span class="face more" style="--sz:34px">+' + (d.bornN - d.born.length) + '</span>' : '') + '</div></div>';
      // The census of the decade (S1.2-A): the founding count in the first decade, then each April 1 of a year ending in 0.
      (ST.T.cen || []).forEach((r) => { if (Math.floor(r.y / 10) * 10 === d.d) h += UI.census(A, r.y); });
      // 2020 has a chapter of its own (S10-C, R73).
      if (d.d === 2020) { const c = W.y2020(); if (c) h += '<div class="y2020"><div class="lbl">2020</div><p class="ctext">' + esc(c.line) + '</p><div class="list">' + c.rows.map((r) => LOOK.row({ act: 'event', arg: r.ev, icon: 'clock', title: esc(r.t), sub: esc(r.sub) })).join('') + '</div></div>'; }
      // The class reunions of the decade (S8-B, R38).
      if (d.reun.length) h += '<div class="dec-may"><span class="t-small faint">Class reunions</span><div class="fchips fwrap">' + d.reun.map((e) => btn('event', e.i, 'chip', esc('’' + String(e.x.y).slice(2) + ', ' + e.x.yr + ' years on'), 'Class of ' + e.x.y + ', ' + e.x.yr + ' years on')).join('') + '</div></div>';
      if (d.years.length) h += LOOK.chips(d.years.map((y) => [y, String(y)]), null, 'year', 'dec-years');
      return h + '</div>';
    }).join('');
  };

  // Past years: the year-by-year chart, the decades, then every year with its biggest story.
  const past = (A, now) => {
    const T = ST.T, best = {};
    T.E.forEach((e) => { if (e.m < 3) return; const y = ST.year(e.d); if ((!best[y] || e.m > best[y].m) && ST.printable(e)) best[y] = e; });
    const ys = T.stats.slice().reverse();
    return (UI.yearChart ? UI.yearChart(A) : '') + UI.decades(A) + label('Every year', ys.length) + '<div class="list boxed">' + ys.slice(0, UI.lim(A, 80)).map((s) => { const top = best[s.y]; return LOOK.row({ act: 'year', arg: s.y, title: '<span class="num gold">' + s.y + '</span> · ' + esc(top ? W.headline(top) : 'A quiet year'), sub: s.pop + ' people' }); }).join('') + '</div>' + UI.moreBtn(A, ys.length, 80, 'years');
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
  // The story's own line at the end of how it came to this: its first sentence, or two when the first says little ("The siren went.").
  const thisLine = (e) => { const s = W.sentences(ST.text(e, UI.LINK)), p = W.sentences(ST.text(e)); return p[0] && p[0].length < 40 && s[1] ? s[0] + ' ' + s[1] : s[0] || ''; };
  // How an argument went, step by step (S17-A, D29): what each said, what was dragged in, how it ended.
  UI.ladderCard = (e) => {
    const L = ST.Z.ladder(ST.T, e); if (!L) return '';
    return label('How it went') + '<div class="card ladder">' + L.lines.map((l) => '<p class="ctext ink">' + (l.w >= 0 ? '<b>' + esc(P(l.w).fn) + ':</b> “' + esc(l.t) + '”' : '<span class="faint">' + esc(l.t) + '</span>') + '</p>').join('') + (L.after ? '<p class="ctext">' + esc(L.after) + '</p>' : '')
      + (L.ob > 0 ? btn('event', L.ob, 'strainwhy', 'The old business') : '') + (L.fight > 0 ? btn('event', L.fight, 'strainwhy', 'The fight') : '') + '</div>';
  };
  // How people tell it (S17-B, D20): each version with how many hold it, and what really happened under Only you know.
  UI.versions = (A, e) => {
    const V = W.versions(e); if (!V) return '';
    return label('How people tell it') + '<div class="card">' + V.vs.slice(0, UI.lim(A, 4)).map((x) => '<div class="ver"><p class="ctext ink">' + (x.n === 1 ? 'Held by one person' : 'Held by ' + x.n + ' people') + ': “' + esc(W.adult(x.t)) + '”</p><div class="fchips fwrap">' + x.ids.map((i) => btn('person', i, 'pchip', face(P(i), 24, { ring: false }) + '<span>' + esc(P(i).fn) + '</span>')).join('') + '</div></div>').join('') + '</div>'
      + '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(W.adult(V.truth)) + '</p><p class="ctext">' + (V.off === 1 ? 'Most of the town has it wrong.' : V.off ? 'People don’t agree about it.' : 'Most of the town has it about right.') + '</p></div>';
  };
  // "Read the speech" (S17-B, D41), on a funeral, a wedding, a council meeting the crank spoke at, and the crank's own story.
  UI.speechBtn = (e, now) => {
    const T = ST.T, s = e.k === 'vote' ? T.E.find((x) => x.k === 'spoke' && x.d === e.d && x.c.indexOf(e.i) >= 0 && ST.visible(x, now)) : e; if (!s || (s.k !== 'funeral' && s.k !== 'wedding' && s.k !== 'spoke') || !ST.Z.speech(T, s)) return '';
    return (e.k === 'wedding' && e.x.tt ? '<p class="ctext">' + esc(P(e.x.bm).fn + '’s toast went wrong. ' + ST.toastW(e)) + '</p>' : '') + btn('speech', s.i, 'wide', icon('scroll', 'sm') + 'Read the speech');
  };
  UI.speechSheet = (A, e) => {
    const T = ST.T, s = e && ST.Z.speech(T, e); if (!s) return note('Nobody wrote it down.'); const p = P(s.p);
    return '<div class="eye">' + esc(ST.dateStr(e.d)) + '</div><h2>' + esc(e.k === 'funeral' ? 'For ' + P(e.w[0]).fn : e.k === 'wedding' ? 'The toast' : 'At the council') + '</h2><div class="chips">' + btn('person', p.id, 'pchip', face(p, 28, { ring: false }) + '<span>' + esc(ST.full(p)) + '</span>') + '</div>'
      + '<div class="story2 speech">' + s.lines.map((l) => '<div class="sline">' + esc(l) + '</div>').join('') + '</div>' + (e.k === 'wedding' && s.w ? note('It went wrong. ' + (s.w === 'long' ? 'It went on for a very long time.' : P(e.w[0]).fn + ' and ' + P(e.w[1]).fn + ' didn’t think it was funny.')) : '')
      + (s.k === 'funeral' && s.cite.length ? '<div class="lbl" style="padding-top:6px">What it was about</div><div class="list" style="padding:0">' + s.cite.map((i) => UI.erow(T.ei[i], A.now(), true)).join('') + '</div>' : '') + (s.q && T.ei[s.q[4]] ? btn('event', s.q[4], 'wide', 'Where that was said') : '');
  };
  UI.event = (A) => {
    const T = ST.T, now = A.now(), e = T.ei[+A.V.arg];
    if (!e) return LOOK.topbar({ back: true, eye: 'News', title: 'Forgotten' }) + note('This was small enough that the town has already forgotten it.');
    let h = LOOK.topbar({ back: true, eye: [cat(e), ST.dateStr(e.d), ST.clock(e.h)].map((x) => '<span class="nw">' + esc(x) + '</span>').join(' · '), title: 'What happened', right: UI.pinnable(e) ? UI.pinBtn(A, e, true) : '' });
    h += '<div class="bigtext">' + UI.linked(ST.text(e, UI.LINK)) + '</div>';
    if (ST.hushed(e)) h += '<div class="note">' + icon('lock', 'xs') + ' <span class="tag sec">Only you know</span> Only you and the people involved know this. It isn’t in the paper.</div>';
    if (e.p != null && e.p >= 0 && T.L[e.p]) h += '<div class="chips">' + btn('place', e.p, 'chip', icon('pin', 'xs') + esc(placeNow(e))) + '</div>';
    if (e.k === 'vote') h += UI.voteCard(A, e);
    if (e.k === 'election' && e.x) h += UI.electionCard(A, e);
    if (e.k === 'death' && P(e.w[0]) && P(e.w[0]).dEv === e.i) h += UI.obitCard(A, P(e.w[0]));
    // A wreck or a mill accident of somebody short of sleep (S16-A, D3).
    { const tn = W.tiredNote(e); if (tn) h += note(tn); }
    // An overdose the town was told was the heart (S2-C, R43): the true cause, for the player only.
    if (e.k === 'death' && e.x && e.x.od === 1) { const pe = (e.c || []).map((i) => T.ei[i]).find((x) => x && x.k === 'painpills'), inj = pe && pe.c ? T.ei[pe.c[0]] : null; h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(W.adult('It wasn’t the heart. It was the pills' + (inj ? ', the ones from the injury in ' + ST.year(inj.d) : '') + '.')) + '</p><p class="ctext">The town was told it was a heart attack.</p>' + (pe ? btn('event', pe.i, 'strainwhy', 'How it started') : '') + '</div>'; }
    // The animal it is about (S13-A), while the town still has a page for it.
    { const an = e.x && e.x.an != null ? ST.animal(e.x.an) : null; if (an) h += '<div class="list boxed">' + UI.animalRow(an, W.animalNow(an)) + '</div>'; }
    // Last words (S7-B, R33): for someone who knew it was coming, what they said, and to whom.
    if (e.k === 'death' && W.lastWords) { const lw = W.lastWords(e); if (lw) h += '<div class="card"><div class="lbl">Last words</div><p class="quote-big">' + esc(lw.text) + '</p>' + (lw.to >= 0 ? '<p class="ctext">' + esc('Said to ' + ST.full(P(lw.to))) + '</p>' : '') + '</div>'; }
    // Who came to the funeral (S7-C, R34): how many, the pallbearers with faces, who wasn't there.
    if (e.k === 'funeral' && W.funeral) { const f = W.funeral(e); if (f.skip >= 0) h += '<div class="card"><div class="lbl">Not there</div><p class="ctext ink">' + btn('person', f.skip, 'link', esc(ST.full(P(f.skip)))) + ' stayed away.</p></div>'; /* (the turnout is in the headline above: S7 review) */ if (f.pb.length) h += LOOK.label('Pallbearers', f.pb.length) + '<div class="fchips scrollx">' + f.pb.map((id) => btn('person', id, 'pchip', face(P(id), 28, { ring: false }) + '<span>' + esc(ST.full(P(id))) + '</span>')).join('') + '</div>'; }
    // The benefit supper (S7-B, R41): who came and who gave the most.
    if (e.k === 'benefit' && W.benefit) { const b = W.benefit(e); if (b.cm.length) h += LOOK.label('Who came', b.n) + '<div class="fchips scrollx">' + b.cm.slice(0, UI.lim(A, 20)).map((id) => btn('person', id, 'pchip', face(P(id), 28, { ring: false }) + '<span>' + esc(ST.full(P(id))) + (id === b.top ? '<small>Gave the most</small>' : '') + '</span>')).join('') + (b.n > b.cm.length ? '<span class="chip">' + esc(ST.num(b.n - b.cm.length) + ' more') + '</span>' : '') + '</div>'; }
    // (S11-B, R80) What the editor did with it, which only the player is told.
    { const ed = T.ed ? P(e.k === 'printed' ? e.w[1] : e.k === 'lettered' && !e.x.pr ? T.ed.id : -1) : null, r = e.x && e.x.r != null ? T.R[e.x.r] : null;
      const say = e.k === 'printed' ? 'None of it is true. ' + (ed ? ST.full(ed) + ' heard it from somebody and believed it.' : '') : e.x && e.x.soft ? (e.x.soft > 0 ? 'The Ledger gave this less room than it would anybody else. It is the editor’s own family.' : 'The Ledger gave this more room than it needed. The editor can’t stand ' + ST.fullS(P(e.w[0]))) : '';
      if (say) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(say) + '</p></div>'; }
    if (e.k === 'argue') h += UI.ladderCard(e); // (S17-A, D29)
    h += UI.versions(A, e) + UI.speechBtn(e, now) + (W.nearMiss(e) ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(W.nearMiss(e).t) + '</p><p class="ctext">' + esc(W.nearMiss(e).sub) + '</p></div>' : ''); // (S17-B, D20, D41)
    if (e.k === 'slip' && (T.say || []).some((s) => s[1] === e.i)) h += btn('go', 'sayings', 'wide', 'It became a saying');
    if (e.k === 'editorial') { const p = P(e.w[0]); h += '<div class="card"><div class="ctext">' + esc(W.edTone(p)) + '</div></div>'; }
    if (e.k === 'lettered' && e.x.pr) h += '<div class="card"><p class="quote-big">' + esc(W.letterLine(e)) + '</p></div>';
    // How the mill hands voted, who came to bring in the crop, and who crossed (S9-C, R52, R54).
    if (e.k === 'unionvote' && e.x.yes && e.x.yes.length) h += UI.faceCard(A, 'Voted yes', e.x.yes);
    if (e.k === 'harvestbee' || e.k === 'pennyauction') h += UI.faceCard(A, e.k === 'harvestbee' ? 'Who came' : 'Stood in the yard', e.w.slice(1));
    if (e.k === 'strike' || e.k === 'strikeend') { const s0 = e.k === 'strike' ? e.i : (e.c || [])[0], cr = ST.T.E.filter((x) => x.k === 'crossed' && x.c.indexOf(s0) >= 0 && ST.visible(x, now)).map((x) => x.w[0]); h += cr.length ? UI.faceCard(A, 'Crossed the line', cr) : ''; }
    // A day the whole country stopped (S10-A, R70): where everybody was, the fullest places first.
    if (e.k === 'worldday' && e.x.at) { const pls = Object.keys(e.x.at).map(Number).filter((i) => ST.T.L[i]).sort((x, y) => e.x.at[y].length - e.x.at[x].length || x - y); h += LOOK.label('Where the town was') + '<div class="card">' + '<div class="kv"><span>At home</span><b>' + ST.num(e.x.h || 0) + '</b></div>' + pls.slice(0, UI.lim(A, 8)).map((i) => btn('place', i, 'kv', '<span>' + esc(ST.plName(ST.T.L[i]).replace(/^./, (c) => c.toUpperCase())) + '</span><b>' + e.x.at[i].length + '</b>')).join('') + '</div>'; }
    if (e.k === 'draftnight') { const ns = e.w.map(P).filter((q) => q && q.dn); if (ns.length) h += LOOK.label('The lowest numbers') + '<div class="card">' + ns.map((q) => btn('person', q.id, 'kv', '<span>' + esc(ST.full(q)) + '</span><b>' + q.dn + '</b>')).join('') + '</div>'; }
    // Why the bid was so high, and what is in the time capsule (S9-B, R60, R65).
    if (e.k === 'auction') { const y = ST.W.bidWhy(e); if (y) h += '<div class="card"><div class="ctext">' + esc(y) + '</div></div>'; }
    if (e.k === 'capsule' || e.k === 'capsuleopen') h += UI.capCard(A, e);
    // The search (S8-C, R44): who went out looking.
    if (e.k === 'search' && W.searchers) { const b = W.searchers(e); if (b.cm.length) h += LOOK.label('Who went looking', b.n) + '<div class="fchips scrollx">' + b.cm.map((id) => btn('person', id, 'pchip', face(P(id), 28, { ring: false }) + '<span>' + esc(ST.full(P(id))) + '</span>')).join('') + (b.n > b.cm.length ? '<span class="chip">' + esc(ST.num(b.n - b.cm.length) + ' more') + '</span>' : '') + '</div>'; }
    if (e.k === 'wedding' || e.k === 'funeral') h += UI.ordCard(A, e); // (S19-B, D72)
    if (e.k === 'funeral' && W.funeralFood) { const fd = W.funeralFood(e); if (fd.length) h += LOOK.label('What people brought', fd.length) + '<div class="list boxed">' + fd.map((x) => LOOK.row({ act: 'person', arg: x.p.id, face: face(x.p, 32), title: esc(x.n), sub: esc(ST.full(x.p)) })).join('') + '</div>'; } // (S21-A, D86)
    if (e.k === 'chorefight') { const y = W.choreWhy(e); if (y) h += note(esc(y)); } // (S21-A)
    if (e.k === 'shortmonth') h += UI.shortCard(A, e); // (S20-A, D90)
    if (e.k === 'estatesale') h += UI.estateCard(A, e); // (S20-B, D93)
    if (e.x && e.x.th && ST.thingOf(e.x.th)) h += btn('thing', e.x.th, 'wide', 'Whose it was, and where it is now'); // (S20-B, D89)
    if (e.x && e.x.vh && ST.vehAt(e.x.vh)) h += btn('vehicle', e.x.vh, 'wide', esc(ST.W.vehName(ST.vehAt(e.x.vh)).replace(/ with .*/, '')) + ', and everybody who has had it'); // (S20-C, D88)
    if (UI.paperBtn) h += UI.paperBtn(A, e); // (S20-C, D91)
    h += UI.photoOf(A, e); // (S11-C, R81)
    if (e.k === 'hailstorm') h += UI.hailCard(A, e); // (S15-B, D96)
    if (e.k === 'fire') h += UI.fireCard(A, e); // (S15-A, D95)
    h += UI.footNote(A, e);
    if (e.k === 'misheard') h += UI.misheardCard(A, e);
    const ru = ST.rumorFor(e.i); if (ru) h += btn('rumor', ru.i, 'wide', icon('ear', 'sm') + (e.k === 'misheard' ? 'The wrong story it started' : ru.pub ? 'How the talk spread' : 'Who knows about this'));
    // Who it touches (E26): each person with how they stand to the first one, and how they are now ("Wife, grieving").
    // (Those already listed above, who came or crossed, are not listed twice.)
    const shown = e.k === 'harvestbee' || e.k === 'pennyauction' ? e.w.slice(1) : e.k === 'unionvote' ? (e.x.yes || []) : [], tw = W.touched(e, now).filter((x) => shown.indexOf(x.p.id) < 0);
    if (tw.length) h += label('Who it touches', tw.length > 1 ? tw.length : null) + '<div class="list boxed">' + tw.map((x) => LOOK.personRow(x.p, { sub: x.label || ST.jobLine(x.p), noMood: !!x.label })).join('') + '</div>';
    // How it came to this: every cause, oldest first, with the time between the steps (E26), ending at this story.
    const sec = (x) => (ST.hushed(x) ? ' <span class="tag sec">Only you know</span>' : '');
    const step = (x, gap) => (gap ? '<div class="gap">' + esc(gap) + '</div>' : '') + tap('event', x.i, 'it', '<span class="t-small gold num">' + ST.dateStr(x.d) + '</span><span class="etext">' + textL(x) + sec(x) + '</span>');
    const ch = ST.chain(e).map((c) => c.e).sort((a, b) => a.d - b.d || a.i - b.i).slice(-UI.lim(A, 20));
    // Whose hand it was, before anybody in town knows (S14 review).
    // (S22-B: who held up the shop, until a jury says so; and whose word it was.)
    if (e.k === 'robbery') { const q = P(e.x.cu), cz = (e.c || []).map((i) => T.ei[i]).find((x) => x && ST.visible(x, now)), cs = T.cases.find((c) => c.ev === e.i); if (q && !ST.robKnown(e)) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">It was ' + UI.linked(UI.LINK.p(q.id)) + '.</p>' + (cz ? btn('event', cz.i, 'strainwhy', 'What was behind it') : '') + '</div>'; if (cs) h += btn('case', cs.i, 'wide', 'The case'); }
    if (e.k === 'leak') { const t = W.leakLine(e); if (t) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(t) + '</p></div>'; }
    if ((e.k === 'drawershort' && !ST.drawerKnown(e)) || (e.k === 'accused' && e.x == null)) { const d = e.k === 'drawershort' ? e : (e.c || []).map((i) => T.ei[i]).find((x) => x && x.k === 'drawershort' && !ST.drawerKnown(x)), q = d && P(d.x.by), cz = d && (d.c || []).map((i) => T.ei[i]).find((x) => x && ST.visible(x, now)); if (q) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">It was ' + btn('person', q.id, 'nm', esc(ST.full(q))) + ST.fullS(q).slice(ST.full(q).length) + ' Nobody at the shop has worked it out.</p>' + (cz ? btn('event', cz.i, 'link', 'What pushed ' + ST.pro(q, 'him') + ' to it', 'What pushed ' + ST.pro(q, 'him') + ' to it') : '') + '</div>'; }
    h += label('How it came to this');
    h += ch.length ? '<div class="chain story">' + ch.map((x, n) => step(x, n && x.d > ch[n - 1].d ? W.gap(x.d - ch[n - 1].d) : '')).join('')
      + (e.d > ch[ch.length - 1].d ? '<div class="gap">' + esc(W.gap(e.d - ch[ch.length - 1].d)) + '</div>' : '') + '<div class="it now"><span class="t-small num frog">' + ST.dateStr(e.d) + ' · This story</span><span class="etext">' + UI.linked(thisLine(e)) + '</span></div></div>'
      : note(e.k === 'windfall' ? 'Out of the blue. Luck has no cause.' : e.k === 'drawershort' ? 'Nobody at the shop knows yet.' : e.k === 'partfail' || e.k === 'leftbroken' ? 'Nothing did it. It got old, and things wear out.' : e.k === 'gotfixed' ? 'It broke a while back. Nobody wrote down the day.' : e.k === 'coldsnap' || e.k === 'hailstorm' || e.k === 'frost' ? 'Weather. It has no cause.' : 'No single cause on record. Some things just happen.');
    // What came of it (E26): how things stand now, then what it led to, each with how long after.
    const af = W.after(e, now);
    const none = !af.lines.length && !af.fx.length, wx = e.k === 'coldsnap' || e.k === 'hailstorm' || e.k === 'frost'; // (weather whose page has counted what it did already, or did nothing)
    if (!none || !wx) h += label('What came of it');
    if (af.lines.length) h += '<div class="card flat after"><p>' + UI.linked(af.lines.join(' ')) + '</p></div>';
    if (af.fx.length) h += '<div class="chain story">' + af.fx.slice(0, UI.lim(A, 30)).map((x) => tap('event', x.i, 'it', '<span class="t-small gold num">' + esc(W.gap(x.d - e.d)) + (x.d - e.d >= 365 ? ', in ' + ST.year(x.d) : '') + '</span><span class="etext">' + textL(x) + sec(x) + '</span>')).join('') + '</div>' + UI.moreBtn(A, af.fx.length, 30);
    if (none && !wx) h += note(now.day - e.d > 60 ? 'Nothing has come of it.' : 'Nothing yet.');
    const rem = T.live.map(P).map((p) => [(p.mem || []).find((m) => m[0] === e.i), p]).filter((x) => x[0]);
    if (rem.length) {
      const n = UI.lim(A, 12);
      h += label('Still carried by', rem.length) + '<div class="fchips scrollx">' + rem.sort((a, b) => Math.abs(b[0][1]) - Math.abs(a[0][1]) || a[1].id - b[1].id).slice(0, n).map((x) => btn('person', x[1].id, 'pchip', face(x[1], 28, { ring: false }) + '<span>' + esc(ST.full(x[1])) + '<small>' + (x[0][1] >= 2 ? 'A good memory' : x[0][1] <= -3 ? (now.day - e.d < 730 ? 'Hit hard' : 'Never got over it') : x[0][1] < 0 ? 'Still stings' : 'Remembers') + '</small></span>')).join('') + (rem.length > n ? btn('more', null, 'chip', (rem.length - n) + ' more') : '') + '</div>';
    }
    return h;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
