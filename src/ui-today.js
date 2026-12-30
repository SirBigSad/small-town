// Small Town: the Today tab (screen id 'town'), Catch up, Coming up and the Time sheet, in the Emerald night look.
// Display only and safe in node: no document, no dice, no clock. Roger's lines come from ST.W (words.js); faces, rows and
// the clock pill from ST.LOOK (look.js). Today is a flat list of top-level blocks, so a calm redraw can add or drop one.
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, W = ST.W, P = (id) => ST.P(id);
  const esc = LOOK.esc, icon = LOOK.icon, face = LOOK.face, label = LOOK.label;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());
  const NUMW = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const numw = (n) => (n < NUMW.length ? NUMW[n] : String(n));
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // The guide chapter with one of these titles (the first that exists), for "More in the guide" links.
  UI.chapter = function () { const G = ST.GUIDE || []; for (let i = 0; i < arguments.length; i++) { const n = G.findIndex((c) => c[0] === arguments[i]); if (n >= 0) return n; } return null; };
  const textL = (e) => UI.linked(ST.text(e, UI.LINK));
  const catTag = (e) => LOOK.catTag(e);
  const rogerOn = (A) => !(A && A.S && A.S.roger === false);
  const when = (e, now) => { const c = ST.ymd(e.d), n = ST.ymd(now.day); if (e.d === now.day) return 'Today, ' + ST.clock(e.h); if (now.day - e.d === 1) return 'Yesterday'; if (now.day - e.d < 6) return ST.DOW[c.dow]; return ST.MON[c.m] + ' ' + c.d + (c.y !== n.y ? ', ' + c.y : ''); };
  UI.whenShort = when;

  // ---------- tips (E11): a small card under the title, once per screen, never over it ----------
  // A tip counts as seen when it was put away ("Got it"), or for an older player who had seen the app before (tips.all),
  // unless that tip is one of the new ones they still need (set to 0 by the move-over in app.js).
  UI.tipSeen = (A, key) => { const t = (A && A.S && A.S.tips) || {}; return t[key] === 1 || (!!t.all && t[key] !== 0); };
  // A tip put away shows again when Roger's head on the top bar is tapped (V.tipShown).
  UI.tip = (A, key, text, dir, help, noFrog) => (!A || !A.S || (UI.tipSeen(A, key) && A.V.tipShown !== key) || (A.V && (A.V.busy || A.V.screen === 'deck')) ? '' : LOOK.tipCard(key, text, dir, A, help, noFrog));
  // The tip that belongs to the screen on show, if it has one (Today's is the clock's once Today's own was put away).
  const TIPS = { town: 'today', people: 'people', person: 'person', map: 'map', paper: 'news', more: 'town' };
  UI.tipKey = (A) => { const k = TIPS[A.V.screen]; if (k === 'today' && UI.tipSeen(A, 'today') && !UI.tipSeen(A, 'clock')) return 'clock'; return k || null; };

  // ---------- the town at night: a still skyline (stage 2 makes it grow) ----------
  // Windows lit or dark come from ST.hash, so the same town always looks the same.
  UI.skyline = UI.skyline || ((T, o) => {
    o = o || {}; const id = esc(o.id || 's'), seed = T ? T.seed : 1;
    const word = T && T.name ? esc(T.name.split(' ')[0].toUpperCase().slice(0, 10)) : '';
    const WINS = [[262, 134, 6, 7], [276, 134, 6, 7], [290, 134, 6, 7], [304, 134, 6, 7], [262, 150, 6, 7], [290, 150, 6, 7], [304, 150, 6, 7], [276, 150, 6, 7],
      [24, 170, 5, 6], [36, 170, 5, 6], [104, 168, 5, 6], [145, 172, 5, 6], [196, 160, 4, 8], [352, 168, 5, 6], [366, 168, 5, 6], [118, 168, 5, 6], [222, 172, 5, 6], [383, 176, 4, 5]];
    const lit = o.lit == null ? 0.7 : o.lit;
    const wins = WINS.map((w, i) => '<rect class="win' + (ST.hash(seed, i, 21) < lit ? '' : ' off') + '" x="' + w[0] + '" y="' + w[1] + '" width="' + w[2] + '" height="' + w[3] + '" rx="1"/>').join('');
    return '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'
      + '<defs><radialGradient id="glow' + id + '" cx=".66" cy=".86" r=".6"><stop offset="0" stop-color="#3aa56d" stop-opacity=".5"/><stop offset=".5" stop-color="#1d6a44" stop-opacity=".18"/><stop offset="1" stop-color="#0b2a1c" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="fade' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#050b08" stop-opacity="0"/><stop offset="1" stop-color="#050b08" stop-opacity="' + (o.fade === false ? 0 : 1) + '"/></linearGradient></defs>'
      + '<rect width="400" height="200" fill="url(#glow' + id + ')"/>'
      + '<path d="M0 150 Q60 128 120 140 T240 132 T340 128 T400 136 V200 H0Z" fill="#0a1c14"/>'
      + '<g fill="#0e261b"><path d="M52 150 L58 108 H62 L56 150Z M84 150 L78 108 H74 L80 150Z"/><rect x="54" y="92" width="28" height="18" rx="3"/><path d="M52 93 Q68 80 84 93Z"/></g>'
      + (word ? '<text x="68" y="104" text-anchor="middle" font-family="Manrope, sans-serif" font-weight="800" font-size="5.5" fill="#2c5a40" letter-spacing=".6">' + word + '</text>' : '')
      + '<g fill="#0f281d"><path d="M186 182 V138 L198 124 L210 138 V182Z"/><path d="M196 124 L198 96 L200 124Z"/></g>'
      + '<g fill="#10291e"><path d="M248 182 V126 L262 118 V126 L276 118 V126 L290 118 V126 L304 118 V126 L318 118 V182Z"/><rect x="322" y="70" width="9" height="112"/></g>'
      + (T && T.flags && T.flags.millClosed ? '' : '<g class="smoke" fill="#24493a" opacity=".5"><circle cx="327" cy="62" r="5"/><circle cx="334" cy="54" r="6.5"/><circle cx="343" cy="45" r="8"/></g>')
      + wins
      + '<g fill="#0b2118"><path d="M14 200 V166 L30 154 L46 166 V200Z"/><path d="M96 200 V162 L112 150 L128 162 V200Z"/><path d="M136 200 V168 L150 158 L164 168 V200Z"/>'
      + '<path d="M214 200 V168 L228 158 L242 168 V200Z"/><path d="M344 200 V164 L360 152 L376 164 V200Z"/><path d="M378 200 V172 L389 164 L400 172 V200Z"/>'
      + '<path d="M66 200 L76 170 L86 200Z"/><path d="M72 186 L80 160 L88 186Z"/><path d="M166 200 L176 172 L186 200Z"/><path d="M330 200 L338 176 L346 200Z"/></g>'
      + '<rect x="0" y="190" width="400" height="10" fill="#07120d"/><rect width="400" height="200" fill="url(#fade' + id + ')"/></svg>';
  });

  // ---------- Roger's corner on Today (E2, E4, E5, E8, E18) ----------
  // His line changes on a new town day or a tap, never every hour. With Roger switched off, the same line is plain text.
  UI.rogerStrip = (A) => {
    const T = ST.T, V = A.V, n = V.rn || 0, rl = W.rogerLine(A, n);
    const go = rl.act && rl.label ? btn(rl.act, rl.arg, 'btn primary main', esc(rl.label) + icon('arrowR', 'sm')) : '';
    if (!rogerOn(A)) return '<div class="card nofrog"><p class="ctext">' + esc(rl.text) + '</p>' + (go ? '<div class="sugg">' + go + '</div>' : '') + '</div>';
    const pose = A.S.paused ? 'sleep' : rl.pose || 'talk';
    return '<div class="townstrip' + (A.S.paused ? ' asleep' : '') + '"><div class="skyline">' + UI.skyline(T, { id: 't' }) + '</div>'
      + '<div class="frogline"><button type="button" class="fr" data-act="roger" aria-label="Roger. Tap him for more">' + LOOK.rogerSlot('today', 112, pose, rl.text, A) + '</button>'
      + '<div class="bub" data-keep="bub:today"><span class="rname">Roger</span><span class="typed" data-line="' + esc(rl.text) + '">' + esc(rl.text) + '</span>'
      + (go ? '<div class="sugg">' + go + '</div>' : '') + '</div></div></div>';
  };

  // ---------- Look at this next (E46): up to three stories, swiped sideways ----------
  UI.heroCards = (A, skip) => {
    const now = A.now(), picks = W.heroPicks(A, 4).filter((e) => e.i !== skip).slice(0, 3); if (!picks.length) return '';
    const card = (e) => {
      const who = e.w.map(P).filter((p) => p && ST.here(p)).slice(0, 3), led = ST.causes(e).filter((x) => ST.visible(x, now) && !W.hushed(x)).length;
      return '<article class="card hero"><div class="eyebrow">Look at this next</div><div class="meta-line">' + catTag(e) + '<span class="t-small faint">' + esc(when(e, now)) + '</span></div>'
        + '<h2 class="t-h2">' + textL(e) + '</h2>'
        + (who.length ? '<div class="who">' + who.map((p) => btn('person', p.id, 'fchip facechip', face(p, 28, { ring: false }) + esc(who.some((o) => o !== p && o.fn === p.fn) ? ST.full(p) : p.fn))).join('') + '</div>' : '')
        + '<div class="go">' + btn('event', e.i, 'btn ghost small', 'Read what happened' + icon('arrowR', 'sm')) + (led ? '<span class="t-small faint">' + (led === 1 ? 'One thing' : numw(led) + ' things') + ' led here</span>' : '') + '</div></article>';
    };
    return '<section class="next" aria-label="Look at this next"><div class="viewport scrollx"><div class="track">' + picks.map(card).join('') + '</div></div>'
      + (picks.length > 1 ? '<div class="dots" aria-hidden="true">' + picks.map((e, i) => '<i' + (i ? '' : ' class="on"') + '></i>').join('') + '</div><p class="hint center">Swipe for ' + (picks.length === 2 ? 'one more' : 'two more') + ' worth a look</p>' : '') + '</section>';
  };

  // ---------- While you were away: the short story, the biggest four, See all and Done ----------
  UI.awayCard = (A) => {
    const V = A.V, away = V.away; if (!away) return '';
    const now = A.now(), evs = UI.awayEvents(A);
    let h = '<section class="card away">' + label('Since you left · ' + UI.span(away.hrs), null, '<span class="acts">' + btn('go', 'catch', 'link', evs.length > 4 ? 'See all ' + evs.length : 'See all') + btn('awaydone', null, 'link', 'Done') + '</span>');
    if (!evs.length) return h + '<p class="ctext">Nothing worth telling. The town kept to itself.</p></section>';
    h += '<div class="digest">' + UI.linked(ST.awayStory(evs, away, UI.LINK)) + '</div>';
    return h + '<div class="list">' + evs.slice(0, 4).map((e) => UI.erow(e, now)).join('') + '</div></section>';
  };

  // ---------- Your stories: the threads you follow (E17) ----------
  UI.storiesCard = (A) => {
    const now = A.now(), w = (ST.T.watch || []).map((k) => ST.thread(k, now)).filter((t) => t); if (!w.length) return '';
    return label('Your stories', w.length, btn('go', 'threads', 'link', 'All')) + '<div class="card tight">' + w.slice(0, 5).map((t) => UI.threadRow(A, t, false)).join('') + '</div>';
  };

  // ---------- the almanac: one thing that will happen to someone you follow this week ----------
  UI.almanac = (A) => {
    const f = A.almanac ? A.almanac() : null; if (!f) return '';
    const now = A.now(), e = f.e, secret = '<span class="tag sec">Only you know</span>';
    let body;
    if (!e) body = '<div class="ctitle">A quiet week ahead</div><p class="ctext">Nothing much is coming for your people.</p>';
    else if (e.d < now.day || (e.d === now.day && e.h <= now.hour)) {
      const real = ST.TIME.cameTrue(f);
      body = '<div class="ctitle">' + (real ? 'It came true' : 'It didn’t happen after all') + '</div><p class="ctext">' + (real ? btn('event', real.i, 'nm', esc(ST.text(real))) : esc(e.text)) + '</p>';
    } else {
      const c = ST.ymd(e.d), w = e.d === now.day ? 'Later today' : e.d === now.day + 1 ? 'Tomorrow' : 'On ' + ST.DOW[c.dow] + ', ' + ST.MON[c.m] + ' ' + c.d;
      body = '<div class="ctitle">' + w + '</div><p class="ctext">' + esc(e.text) + '</p><p class="hint">The almanac reads the week ahead as it stands today.</p>';
    }
    // The back pages: one of the town's own records, a different one each week (S10-A, R71).
    const rc = W.records(), r1 = rc.length ? rc[Math.floor(now.day / 7) % rc.length] : null;
    if (r1) body += '<p class="hint">' + esc('On the back page: ' + r1[0].toLowerCase() + ', ' + r1[1] + ', ' + r1[3] + '.') + '</p>';
    return '<div class="card almanac">' + label('From the almanac ' + secret) + body + '</div>';
  };

  // ---------- who is up to something right now (the old Happening now) ----------
  const happening = (A, n) => {
    const T = ST.T, now = A.now(), snap = ST.snapshot(now), picks = [];
    T.live.forEach((id) => {
      const p = T.P[id], w = snap.where[id]; if (!w || ST.age(p, now.day) < 14) return;
      const line = ST.nowLine(p, w); let s = 0;
      if (w.ev) s += 6; if ((T.follow || []).indexOf(id) >= 0) s += 3; if (line !== cap(w.act)) s += 4;
      if (w.act === 'drinking' || w.act === 'at the council meeting' || w.act === 'at the game') s += 2; if (w.act === 'asleep') s -= 5;
      s += ST.hash(id, now.day, now.hour) * 2; picks.push([s, p, w, line]);
    });
    picks.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
    const usedPl = {}, usedLine = {};
    return picks.filter((x) => { const k = x[2].pl, l = x[3]; if (usedPl[k] || usedLine[l]) return false; usedPl[k] = 1; usedLine[l] = 1; return true; }).slice(0, n)
      .map((x) => LOOK.row({ act: 'showmap', arg: 'p:' + x[1].id, face: face(x[1], 40), title: esc(ST.full(x[1])), sub: esc(x[3]) + (x[2].pl >= 0 ? ' · ' + esc(ST.plName(T.L[x[2].pl])) : ''), end: icon('pin', 'sm'), chev: false }));
  };

  // ---------- Coming up: a calendar tile, what, and whether only you know ----------
  const comingAct = (x) => { const T = ST.T; return x.cs != null ? ['case', x.cs] : x.ev > 0 && T.ei[x.ev] ? ['event', x.ev] : x.p != null ? ['person', x.p] : x.pl >= 0 ? ['place', x.pl] : null; };
  UI.comingRow2 = (x, now) => {
    const a = comingAct(x), sec = x.sec ? ' <span class="tag sec">Only you know</span>' : '';
    const inner = LOOK.when(x.d, now) + '<span class="body"><span class="name wrap2">' + esc(x.t) + '</span><span class="meta">' + (x.about ? 'Or near it' : ST.clock(x.h)) + ' · ' + esc(ST.CATS[x.cat] ? ST.CATS[x.cat][0] : 'Town') + sec + '</span></span>';
    return a ? btn(a[0], a[1], 'row cal', inner + '<span class="end">' + icon('chev', 'sm') + '</span>') : '<div class="row cal">' + inner + '</div>';
  };

  // ---------- Meet the town, the quiet way (E4): "315 still to meet", on Today and at the top of People ----------
  // On Today only while Roger is not asking already; on People while anyone is left to meet.
  UI.meetRow = (A, people) => {
    const m = W.meetState(A); if (!(people ? m.list : m.row)) return '';
    return '<div class="list boxed meetrow">' + LOOK.row({ act: 'meet', arg: 'all', icon: 'people', iconCls: 'gold', title: 'Meet the town',
      sub: '<span class="num">' + m.left + '</span> ' + (m.met ? 'still to meet' : m.left === 1 ? 'person to meet' : 'people to meet') }) + '</div>';
  };

  // ---------- Today ----------
  const greeting = (h) => (h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Late evening');
  UI.slowCard = (A) => {
    const t = A && A.slowTip ? A.slowTip() : null; if (!t) return '';
    return '<div class="card hot slowcard"><p class="ctext">' + esc('Your phone can’t keep up at ' + t.from + '. ' + t.to + ' will run smoothly.') + '</p>'
      + '<div class="acts">' + btn('slowgo', t.speed, 'btn small primary', esc('Switch to ' + t.to.toLowerCase())) + btn('slowok', null, 'btn small', 'Keep this speed') + '</div></div>';
  };
  // Thanksgiving and Christmas dinner (S5-A, R30): the biggest family tables; a tap shows the host's house on the Map
  // at four in the afternoon (or now, before then), with everyone at the table there.
  UI.tableCard = (A, now) => {
    const h = ST.hol ? ST.hol(now.day) : null; if (h !== 'thanks' && h !== 'xmas') return '';
    const all = W.tables(ST.ymd(now.day).y), top = all.slice(0, 4); if (!top.length) return '';
    // (Before four the Map can only show now: the row says so, and before noon nobody has sat down yet. One number style
    // in the card, digits. S5 review.)
    const hr = now.hour >= 16 ? 16 : now.hour, end = now.hour >= 16 ? '4 pm' : now.hour >= 12 ? 'Now' : 'From noon';
    const rows = top.map((t) => { const g = t.guests.filter((q) => q !== t.host), nm = g.slice(0, 3).map((q) => q.fn);
      return LOOK.row({ act: 'daymap', arg: t.host.id + ':' + hr, face: face(t.host, 40), title: esc(t.n + ' at ' + ST.full(t.host) + '’s table'), sub: esc(nm.length ? 'With ' + ST.list(nm.concat(g.length > 3 ? [(g.length - 3) + ' more'] : [])) : 'Just the family'), end: '<span class="t-small faint">' + end + '</span>' }); });
    return label((h === 'xmas' ? 'Christmas' : 'Thanksgiving') + ' tables', all.length) + '<div class="list boxed tablecard">' + rows.join('') + '</div>';
  };
  // The working year on Today (S5-C, R61): opening day of deer season (Saturday to Monday, while the hunters are at
  // camp), and the mill's shutdown week.
  // What comes first today, right under Roger (S8-C, S9-C): a search going on, a strike, or how one ended today.
  UI.urgentCard = (A, now) => {
    const T = ST.T; let h = '';
    const sr = W.searching(now);
    if (sr) h += label('Someone is missing') + '<div class="list boxed">' + LOOK.row({ act: 'showmap', arg: sr.pl, icon: 'pin', title: esc(sr.who.length + ' people are out looking for ' + ST.full(P(sr.p))), sub: 'See the flashlights on the Map' }) + '</div>';
    const sk = W.strike(now); if (sk) h += label('The strike at the mill') + '<div class="list boxed">' + LOOK.row(Object.assign({ act: 'event', arg: sk.ev, title: esc(sk.t), sub: esc(sk.sub) }, sk.cr.length ? { face: LOOK.face(sk.cr[sk.cr.length - 1], 32, { ring: false }) } : { icon: 'mill' })) + '</div>';
    // The board at the mill gate went back to zero after a year or more (S22-A, D71).
    const bz = W.boardZero(now); if (bz) h += label('The mill gate') + '<div class="list boxed">' + LOOK.row({ act: 'event', arg: bz.i, icon: 'mill', title: esc('Zero days without an accident'), sub: esc('It said ' + ST.commaN(bz.x.n) + ' ' + (now.day === bz.d ? 'this morning' : now.day === bz.d + 1 ? 'yesterday' : 'the day before yesterday') + '.') }) + '</div>';
    const se = sk ? null : W.strikeEnded(now); if (se) h += label('The strike at the mill') + '<div class="list boxed">' + LOOK.row({ act: 'event', arg: se.i, icon: 'mill', title: esc('It’s over, after ' + se.x.n + ' days'), sub: esc(se.x.sh ? 'The mill is closing.' : se.x.won ? 'The hands got their raise.' : 'The hands went back with nothing.') }) + '</div>';
    return h;
  };
  UI.seasonCard = (A, now) => {
    const T = ST.T, c = ST.ymd(now.day), rows = []; let pre = '';
    // Decoration Day (S9-A, R63): the last Monday of May, up at Hillside.
    const cem = ST.hol && ST.hol(now.day, c) === 'memorial' ? T.L.find((l) => l.k === 'cemetery') : null;
    if (cem) { const de = T.E.slice().reverse().find((e) => e.d === now.day && e.k === 'decoration' && ST.visible(e, now)); pre = label('Memorial Day') + '<div class="list boxed">' + (LOOK.row({ act: 'place', arg: cem.i, icon: 'pin', title: esc(de ? 'Decoration Day: flowers on ' + ST.num(de.x.n) + (de.x.n === 1 ? ' grave' : ' graves') : 'Decoration Day: flowers at Hillside at ten'), sub: esc(de ? (de.x.of > de.x.n ? 'Nobody came to ' + ST.num(de.x.of - de.x.n) + '.' : 'Every grave has flowers.') + (de.x.fl ? ' Flags for ' + ST.num(de.x.fl) + ' who served.' : '') : 'Families go up with flowers and little flags.') })) + '</div>'; }
    // Friday night (S9-B, R59), and fair week (R60).
    const tg = W.tonight(now), sl = tg ? T.L.find((l) => l.k === 'school') : null;
    if (tg && sl) pre += label('Friday night lights') + '<div class="list boxed">' + LOOK.row({ act: tg.ev > 0 ? 'event' : 'place', arg: tg.ev > 0 ? tg.ev : sl.i, icon: 'trophy', title: esc(tg.t), sub: esc(tg.sub) }) + '</div>';
    const fw = W.fairWeek(now), fpk = fw.length ? ST.firstLot('park') : null;
    if (fw.length) pre += label('Fair week') + '<div class="list boxed">' + fw.map((r) => LOOK.row(Object.assign({ act: r.ev > 0 ? 'event' : fpk ? 'place' : 'go', arg: r.ev > 0 ? r.ev : fpk ? fpk.i : 'coming', title: esc(r.t), sub: esc(r.sub) }, r.id >= 0 && P(r.id) ? { face: LOOK.face(P(r.id), 32, { ring: false }) } : { icon: 'star' }))).join('') + '</div>';
    if (c.m === 10 && c.d <= 9) {
      const camp = T.live.map(P).filter((p) => p.out && p.out[1] === 'camp' && now.day <= p.out[0]);
      if (camp.length) {
        const ml = T.L[T.millId], b = ml && ml.biz, hands = b && !b.closed ? b.staff.filter((id) => camp.some((p) => p.id === id)).length : 0;
        const op = T.flags.opener > 0 && T.ei[T.flags.opener] ? T.flags.opener : -1;
        const sub = c.dow === 1 && hands ? (hands * 2 >= b.staff.length ? 'The mill is half empty today.' : 'The mill is short ' + numw(hands).toLowerCase() + (hands === 1 ? ' hand' : ' hands') + ' today.') : 'Back Monday night.';
        rows.push(LOOK.row({ act: op > 0 ? 'event' : 'go', arg: op > 0 ? op : 'paper', icon: 'pin', title: esc((c.dow === 6 ? 'Opening day: ' : 'Deer season: ') + numw(camp.length).toLowerCase() + (c.dow === 6 ? ' at deer camp' : ' still at camp')), sub: esc(sub) }));
      }
    }
    if (ST.shutWk && ST.shutWk(now.day, c) && T.L[T.millId] && T.L[T.millId].biz && !T.L[T.millId].biz.closed) {
      const away = {}; T.live.forEach((id) => { const p = P(id); if (p.out && p.out[1] === 'trip' && now.day <= p.out[0] && p.hh >= 0) away[p.hh] = 1; });
      const n = Object.keys(away).length;
      rows.push(LOOK.row({ act: 'place', arg: T.millId, icon: 'pin', title: 'Shutdown week: the mill is closed', sub: esc(n ? numw(n) + (n === 1 ? ' family is' : ' families are') + ' away on a trip.' : 'The hands are home this week.') }));
    }
    return pre + (rows.length ? label('The working year') + '<div class="list boxed">' + rows.join('') + '</div>' : '');
  };
  UI.town = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), V = A.V, c = ST.ymd(now.day), mood = ST.townMood(now), wx = ST.wxNow(now), yr = T.yr || {};
    let h = LOOK.topbar({ eye: greeting(now.hour), title: T.name, search: true });
    h += '<div class="clockrow">' + LOOK.clockPill(A) + '</div>';
    // The town's own line under the clock (E46): the first sentence of today's digest, or the mood.
    h += '<p class="townline">' + esc(W.townLine(now)) + '</p>';
    // Something went wrong the last time the app was open (the crash diary, tools.js): a quiet card, never Roger.
    if (UI.crashCard) h += UI.crashCard(A);
    // One tip at a time: Today's own first, then the clock's (E16). Roger is right below, so the tip comes without him.
    h += UI.tip(A, 'today', 'This is Today. Roger tells you what is going on. Tap him for more.', 'right', UI.chapter('Today'), true)
      || UI.tip(A, 'clock', 'Tap the clock to speed up time, pause it, or skip ahead.', 'left', UI.chapter('Time'), true);
    h += UI.rogerStrip(A);
    h += UI.urgentCard(A, now);
    h += UI.awayCard(A);
    // The phone couldn't keep up at the speed picked (S1.3-C, Y84): a quiet card under Roger, once ever, never in the way.
    h += UI.slowCard(A);
    // The main story right under Roger, leaving out the one he is already talking about.
    const rl = W.rogerLine(A, V.rn || 0);
    h += UI.heroCards(A, rl && rl.act === 'event' ? +rl.arg : null);
    h += UI.newsCard(A) + UI.pastDoors(A) + UI.whoCard(A);
    // three tiles: people, the mood and its cause, the weather (with tomorrow under it, S4-A)
    const wxa = W.wxNotes(now), tmw = wxa.find((x) => x.k === 'tomorrow'), wxn = wxa.filter((x) => x.k !== 'tomorrow');
    h += '<div class="stats tiles3">'
      + btn('wheel', 'people', 'stat', '<span class="lbl">People</span><span class="big num">' + T.live.length + '</span><span class="sub">' + (yr.b || yr.d ? (yr.b || 0) + ' born, ' + (yr.d || 0) + ' died this year' : 'A quiet year so far') + '</span>')
      + btn(mood.why ? 'event' : 'go', mood.why ? mood.why.i : 'catch', 'stat', '<span class="lbl">Town mood</span><span class="big">' + mood.word + '</span><span class="sub">' + esc(mood.why ? (mood.tone && W.moodWhy(mood) ? cap(W.moodWhy(mood)) : ST.CATS[ST.cat(mood.why)][0] + ', ' + when(mood.why, now)) : 'Nothing much going on') + '</span>')
      + btn('go', 'weather', 'stat', '<span class="lbl">Weather</span><span class="big num">' + wx.t + '°</span><span class="sub">' + esc(cap(wx.text)) + '</span>' + (W.wxPast(now) ? '<span class="sub">' + esc(W.wxPast(now)) + '</span>' : tmw ? '<span class="sub">' + esc(tmw.t) + '</span>' : '')) + '</div>';
    // What the weather is doing to the town today (S4-A): no school, the power out, the plow, a heat wave.
    if (wxn.length) h += '<div class="list boxed">' + wxn.map((x) => LOOK.row({ act: x.e != null ? 'event' : x.l != null ? 'place' : 'go', arg: x.e != null ? x.e : x.l != null ? x.l : 'weather', icon: x.k === 'flu' ? 'heart' : x.k === 'out' ? 'shop' : x.k === 'heat' ? 'sun' : x.k === 'power' || x.k === 'hail' ? 'storm' : 'snow', title: esc(x.t) })).join('') + '</div>';
    // The family tables on Thanksgiving and Christmas (S5-A).
    h += UI.tableCard(A, now);
    h += UI.seasonCard(A, now); // (S5-C)
    // your people (E17)
    const fol = (T.follow || []).map(P).filter((p) => p), snap = ST.snapshot(now);
    h += label('Your people', fol.length || null, fol.length ? btn('wheel', 'people', 'link', 'See all') : '');
    h += fol.length ? '<div class="peoplerow scrollx">' + fol.map((p) => {
      const m = p.d || p.aw ? null : ST.moodOf(p), w = snap.where[p.id];
      const line = p.d ? 'Died in ' + ST.year(p.d) : p.aw ? 'Moved away' : w ? ST.nowLine(p, w) : 'Out of town';
      return btn('person', p.id, 'pc-mini card', face(p, 48) + '<span class="nm">' + esc(ST.full(p)) + '</span>' + (m ? '<span class="md"><i style="--mood:' + LOOK.moodColor(m) + '"></i>' + esc(m.word) + '</span>' : '') + '<span class="mt">' + esc(line) + '</span>');
    }).join('') + btn('wheel', 'people', 'pc-mini add', '<span class="ico">' + icon('people') + '</span><span class="t-small">Find more people to follow</span>') + '</div>'
      : '<p class="hint">Follow anyone from their page and they live here, with what they are up to.</p>';
    // A dog that is out: yours, or from the street of somebody you follow (S18-B, D53).
    h += UI.lostDogs(A);
    // Your animals (S13-B, D44): what each is doing this hour.
    { const an = W.folAnimals(); if (an.length) h += label('Your animals', an.length) + '<div class="list boxed">' + an.map((a) => UI.animalRow(a, null, W.animalAt(a, now, true))).join('') + '</div>'; }
    // Your shops (S14-C, D61): open or shut, and how many are in there.
    { const sh = W.folShops(); if (sh.length) h += label('Your shops', sh.length) + '<div class="list boxed">' + sh.map((l) => UI.shopRow(l, now)).join('') + '</div>'; }
    h += UI.storeYears(A); // (S19-B, D75: the first weeks of January)
    h += UI.storiesCard(A) + UI.pinCard(A) + UI.meetRow(A);
    if (c.dow === 0 && (T.follow || []).length) h += '<div class="list boxed">' + LOOK.row({ act: 'go', arg: 'recap', icon: 'star', iconCls: 'gold', title: 'Your Sunday recap is ready', sub: 'The week for your ' + T.follow.length + (T.follow.length === 1 ? ' person' : ' people') + '.' }) + '</div>';
    // right now around town: the almanac, then who is up to something, then today in numbers
    const today = T.E.filter((e) => e.d === now.day && ST.visible(e, now) && !W.hushed(e)).length;
    h += label('Right now around town', null, btn('wheel', 'map', 'link', 'Map'));
    h += UI.almanac(A);
    h += '<div class="list boxed">' + happening(A, 4).join('')
      + LOOK.row({ act: 'today', icon: 'chart', title: 'Today in numbers', sub: today ? (today === 1 ? 'One thing so far today' : today + ' things so far today') : 'Nothing yet today', end: today ? '<span class="link-ish">All ' + today + ' today</span>' : '' }) + '</div>';
    // coming up
    const up = ST.comingUp(now, 14);
    if (up.length) h += label('Coming up', null, btn('go', 'coming', 'link', 'See all')) + '<div class="list boxed" data-future>' + up.slice(0, 3).map((x) => UI.comingRow2(x, now)).join('') + '</div>';
    { const wh = W.whoHas().slice(0, 3); if (wh.length) h += '<div class="card whohas"><div class="lbl">Who has what</div>' + wh.map((x) => '<div class="kv"><span>' + esc(x.words) + '</span><b>' + x.n + ' of ' + x.of + ' homes</b></div>').join('') + '</div>'; } // (S10-B, R69)
    h += '<p class="t-small faint center foot"><span class="num">' + T.live.length + '</span> people · <span class="num">' + T.H.filter((x) => !x.gone && x.m.length).length + '</span> homes · founded <span class="num">' + T.founded + '</span></p>';
    return h;
  };

  // ---------- Catch up (pushed from Today): a stack of cards with a finish line, or the list (E12, E43) ----------
  const after = (e, t) => e.d > t.day || (e.d === t.day && e.h > t.hour);
  // The range in use, its stories (biggest first) and the cards they make. "Since you left" only while you were away.
  UI.catchItems = (A) => {
    const T = ST.T, now = A.now(), V = A.V; let r = V.range || (V.away ? 'visit' : 'week');
    if (r === 'visit' && !V.away) r = 'day';
    const from = r === 'day' ? { day: now.day, hour: -1 } : { day: now.day - (r === 'year' ? 365 : r === 'month' ? 30 : 7), hour: 0 };
    const evs = r === 'visit' ? UI.awayEvents(A) : T.E.filter((e) => after(e, from) && ST.visible(e, now) && (e.m >= (r === 'day' ? 1 : 2) || W.anEv(e) || W.shopEv(e)) && !ST.dupe(e) && !W.hushed(e)).sort((a, b) => b.m - a.m || b.d - a.d || b.h - a.h);
    // How each shop you follow did (S14-C, D61): one card a shop, with the small things that happened there; the big ones keep their own.
    const n = r === 'month' || r === 'year' ? 30 : 7, fol = T.follow || [], own = (e) => e.w.some((id) => fol.indexOf(id) >= 0) || W.anEv(e);
    const sc = r === 'day' ? [] : W.folShops().filter((l) => !l.biz.closed || now.day - l.biz.closed < n).map((l) => { const x = W.shopWeek(l, now, n, evs.filter((e) => !own(e))); return { key: 'shop' + l.i, kind: 'shop', yours: true, shop: l.i, e: x.evs[0] || null, evs: x.evs, head: x.head, rows: x.rows, names: '', pose: x.pose, up: x.up }; });
    const taken = {}; sc.forEach((x) => x.evs.forEach((e) => { taken[e.i] = 1; })); const g = W.groupNews(sc.length ? evs.filter((e) => !taken[e.i]) : evs, fol), k = g.filter((x) => x.yours).length;
    const all = g.slice(0, k).concat(sc, g.slice(k));
    return { r: r, evs: evs, all: all, items: all.slice(0, UI.CARDS) };
  };
  // At most this many cards: the rest of a long stretch is in the list.
  UI.CARDS = 20;
  const catchHead = (A, c) => {
    const V = A.V, n = c.r === 'visit' ? c.evs.length : (V.away ? UI.awayEvents(A).length : 0);
    let h = LOOK.topbar({ back: true, eye: c.r === 'visit' && V.away ? 'Away ' + UI.span(V.away.hrs) : 'Catch up', title: 'What you missed' });
    const seg = LOOK.seg('range', (V.away ? [['visit', 'Since you left (' + n + ')']] : []).concat([['day', V.away ? 'Day' : 'Today'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']]), c.r);
    h += V.away ? seg.replace('<div class="seg"', '<div class="seg five"') : seg;
    return h;
  };
  // One card. A story about one of your people says so; a group lists who, then each story in one line. The middle of a
  // card sits in its free space; a card too full for it is shortened by fx.js (FX.deckFit): a group shows fewer rows and
  // says how many more ("And 3 more."), a single story shortens What led here, then drops it.
  UI.catchCard = (A, it, k, d, N) => {
    const now = A.now(), e = it.e, one = it.kind === 'one', who = one ? e.w.map(P).filter((p) => p && (ST.here(p) || p.d)).slice(0, 3) : [];
    let s = '<article class="pcard ccard ' + (one ? 'cone' : 'cgroup') + '" data-d="' + d + '" data-k="' + k + '" data-ev="' + it.evs.slice(0, 8).map((x) => x.i).join(',') + '"' + (d ? ' aria-hidden="true"' : '') + '><div class="pc-body">'
      + '<div class="meta-line">' + (it.yours ? '<span class="tag yours">Your ' + (it.an ? 'animals' : it.sh || it.kind === 'shop' ? 'shops' : 'people') + '</span>' : '') + (it.kind !== 'shop' && it.evs.every((x) => ST.cat(x) === ST.cat(e)) ? catTag(e) : '') + (it.kind === 'small' || it.kind === 'shop' ? '' : '<span class="t-small faint">' + esc(when(it.evs.reduce((a, x) => (x.d > a.d || (x.d === a.d && x.h > a.h) ? x : a), e), now)) + '</span>') + '<span class="cnum t-small faint"><b class="num">' + (k + 1) + '</b> of ' + N + '</span></div><div class="cmain">';
    if (one) {
      const hd = W.headline(e), tx = ST.text(e);
      s += '<h2>' + esc(hd) + '</h2>' + (W.plainNames(hd).replace(/\.$/, '') !== tx.replace(/\.$/, '') ? '<p class="ctext">' + textL(e) + '</p>' : '');
      if (who.length) s += '<div class="who">' + who.map((p) => btn('person', p.id, 'fchip facechip', face(p, 28, { ring: false }) + esc(who.some((o) => o !== p && o.fn === p.fn) ? ST.full(p) : p.fn))).join('') + '</div>';
      // What led here: the step just before, when it can be told.
      const led = ST.causes(e).filter((x) => ST.visible(x, now) && !W.hushed(x)).pop();
      if (led) s += '<div class="led"><span class="t-label">What led here</span><p>' + textL(led) + '</p></div>';
    } else if (it.kind === 'shop') {
      s += '<h2>' + esc(it.head) + '</h2>' + it.rows.map((x) => '<div class="kv"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>').join('') + (it.evs.length ? '<div class="list">' + it.evs.slice(0, 3).map((x) => UI.erow(x, now)).join('') + '</div>' : '') + '<p class="cmore t-small" data-n="' + it.evs.length + '"' + (it.evs.length > 3 ? '' : ' hidden') + '>And ' + (it.evs.length - 3) + ' more.</p>';
    } else {
      const rows = it.evs.slice(0, 5), more = it.evs.length - rows.length;
      s += '<h2>' + esc(it.head) + '</h2>' + (it.names ? '<p class="names">' + UI.linked(it.names) + '</p>' : '');
      s += '<div class="list">' + rows.map((x) => UI.erow(x, now)).join('') + '</div><p class="cmore t-small" data-n="' + it.evs.length + '"' + (more > 0 ? '' : ' hidden') + '>And ' + more + ' more.</p>';
    }
    s += '</div></div><div class="foot">' + (one ? btn('event', e.i, 'btn ghost small', 'Read what happened' + icon('arrowR', 'sm')) : it.kind === 'shop' ? btn('place', it.shop, 'btn ghost small', 'Open the shop' + icon('arrowR', 'sm')) : btn('ccard', 'list', 'btn ghost small', (it.evs.length > 2 ? 'See all ' + it.evs.length + ' in a list' : 'See them in a list') + icon('arrowR', 'sm'))) + '</div></article>';
    return s;
  };
  // The finish line: a tick, how much that was, and where to go next. The list has everything the cards had no room for.
  UI.catchEnd = (A, c, d) => {
    const T = ST.T, shown = c.items.reduce((t, x) => t + x.evs.length, 0), rest = c.evs.length - shown, cards = c.items.length;
    const line = !c.evs.length ? (cards ? 'Only your shops. The rest of the town kept to itself.' : 'Nothing worth telling. The town kept to itself.')
      : 'That was ' + (shown === 1 ? 'one story' : shown + ' stories') + (cards !== shown && !c.items.some((x) => x.kind === 'shop') ? ' on ' + (cards === 1 ? 'one card' : cards + ' cards') : '') + '.' + (rest > 0 ? ' ' + cap(numw(rest).toLowerCase()) + ' smaller ' + (rest === 1 ? 'one is' : 'ones are') + ' in the list.' : '');
    const more = rest > 0 || c.items.some((x) => x.kind !== 'one');
    return '<article class="pcard ccard cfin" data-d="' + d + '"' + (d ? ' aria-hidden="true"' : '') + '><div class="pc-body"><div class="bigtick">' + icon('check') + '</div><h2>All caught up</h2><p class="ctext">' + esc(line) + '</p>'
      + '<div class="cfacts">' + (more ? btn('ccard', 'list', 'btn ghost small', icon('list', 'sm') + 'See the rest in a list') : '')
      + btn('pr2', 'week', 'btn ghost small', icon('news', 'sm') + 'Read all the news')
      + ((T.follow || []).length ? btn('go', 'recap', 'btn ghost small', icon('star', 'sm') + 'Weekly recap') : '') + '</div></div></article>';
  };
  UI.catch = (A) => {
    const S = A.S, V = A.V, c = UI.catchItems(A);
    let h = catchHead(A, c);
    if (S.clist) return h + UI.catchList(A, c);
    const N = c.items.length, idx = Math.max(0, Math.min(N, V.ccard || 0)), end = idx >= N;
    // On the finish line of Since you left (straight away when there was nothing): leaving now does what Done does.
    if (end && c.r === 'visit') V.caught = true;
    let stack = '';
    for (let d = 2; d >= 0; d--) { const k = idx + d; if (k < N) stack += UI.catchCard(A, c.items[k], k, d, N); else if (k === N) stack += UI.catchEnd(A, c, d); }
    const say = W.catchSay(end ? null : c.items[idx], idx);
    const strip = rogerOn(A)
      ? '<div class="dsay"><div class="dfrog"><div class="roger" data-frog="catch" data-size="72" data-pose="' + esc(say.pose) + '" data-keep="frog:catch">' + (ST.Frog ? ST.Frog.still(say.pose, 72) : '') + '</div></div>'
        + '<p class="dline" aria-live="polite"><span class="said">' + esc(say.text) + '</span></p></div>'
      : '<div class="dsay plain"><p class="dline" aria-live="polite"><span class="said plain">' + esc(say.text) + '</span></p></div>';
    h += '<section class="cdeck' + (end ? ' atend' : '') + '" data-mode="catch" data-idx="' + idx + '" data-n="' + N + '">'
      + '<div class="stack">' + stack + '</div>' + strip
      + '<div class="dctrl">' + btn('ccard', 'prev', 'round', icon('arrowL'), 'Back one card').replace('<button', idx === 0 ? '<button aria-disabled="true"' : '<button')
      + (end ? btn('ccard', 'done', 'btn primary', icon('check', 'sm') + '<span>Back to Today</span>') : btn('ccard', 'next', 'btn primary', '<span>Next</span>' + icon('arrowR', 'sm')))
      + '<span class="round spacer" aria-hidden="true"></span></div>'
      + '<p class="center">' + btn('ccard', 'list', 'link', 'See as a list') + '</p></section>';
    return h;
  };
  // The same stories as a list: your people first, then the biggest, then everything else.
  UI.catchList = (A, c) => {
    const V = A.V, now = A.now(), evs = c.evs, fol = ST.T.follow || [];
    const n = (k) => evs.filter((e) => e.k === k).length;
    let h = '<p class="center">' + btn('ccard', 'cards', 'link', 'See as cards') + '</p>';
    const digest = c.r === 'visit' && V.away && evs.length;
    if (digest) h += '<div class="card"><div class="digest">' + UI.linked(ST.awayStory(evs, V.away, UI.LINK)) + '</div></div>';
    // Born, died and married: only when one of them happened.
    const st = [['Born', n('birth')], ['Died', n('death')], ['Married', n('wedding')]];
    if (st.some((x) => x[1])) h += '<div class="stats">' + st.map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big num">' + x[1] + '</span></div>').join('') + '</div>';
    h += '<div class="list boxed">' + LOOK.row({ act: 'go', arg: 'recap', icon: 'star', iconCls: 'gold', title: 'Weekly recap for your people', sub: 'What each of them did this week' }) + '</div>';
    const mine = evs.filter((e) => W.anEv(e)), yours = evs.filter((e) => mine.indexOf(e) < 0 && e.w.some((id) => fol.indexOf(id) >= 0)), shs = evs.filter((e) => mine.indexOf(e) < 0 && yours.indexOf(e) < 0 && W.shopEv(e)), others = evs.filter((e) => yours.indexOf(e) < 0 && mine.indexOf(e) < 0 && shs.indexOf(e) < 0), scs = c.all.filter((x) => x.kind === 'shop');
    if (yours.length) h += label('Your people', yours.length) + '<div class="card tight"><div class="list">' + yours.slice(0, UI.lim(A, 30)).map((e) => UI.erow(e, now)).join('') + '</div></div>' + UI.moreBtn(A, yours.length, 30);
    if (mine.length) h += label('Your animals', mine.length) + '<div class="card tight"><div class="list">' + mine.slice(0, UI.lim(A, 30)).map((e) => UI.erow(e, now)).join('') + '</div></div>' + UI.moreBtn(A, mine.length, 30); // (S13-B)
    if (scs.length || shs.length) h += label('Your shops', scs.length || null) + (scs.length ? '<div class="list boxed">' + scs.map((x) => LOOK.row({ act: 'place', arg: x.shop, icon: 'work', title: esc(x.head), sub: esc(x.rows[0].join(' ')) })).join('') + '</div>' : '') + (shs.length ? '<div class="card tight"><div class="list">' + shs.slice(0, UI.lim(A, 30)).map((e) => UI.erow(e, now)).join('') + '</div></div>' + UI.moreBtn(A, shs.length, 30) : ''); // (S14-C)
    const big = others.filter((e) => e.m >= 3), rest = others.filter((e) => e.m < 3);
    // No big news: said once. The story above already says so when there is one.
    if (big.length) h += label('Biggest stories', big.length) + '<div class="card tight"><div class="list">' + big.slice(0, UI.lim(A, 30)).map((e) => UI.erow(e, now)).join('') + '</div></div>' + UI.moreBtn(A, big.length, 30);
    else if (!digest) h += label('Biggest stories') + '<div class="note">No big news this time.</div>';
    if (rest.length) h += label('Everything else', rest.length) + '<div class="list">' + rest.slice(0, UI.lim(A, 60)).map((e) => UI.erow(e, now)).join('') + '</div>' + UI.moreBtn(A, rest.length, 60);
    h += btn('pr2', 'week', 'wide', icon('news', 'sm') + 'Read all the news');
    return h;
  };

  // ---------- Coming up (pushed) ----------
  UI.coming = (A) => {
    const now = A.now(), all = ST.comingUp(now, 92);
    let h = LOOK.topbar({ back: true, eye: 'The next three months', title: 'Coming up' }) + '<p class="hint">What is already set: weddings, trials, funerals, people due home, the town’s calendar. Plans can still fall through.</p>';
    if (!all.length) return h + '<div class="note">Nothing on the calendar yet.</div>';
    let m = -1; const y0 = ST.ymd(now.day).y;
    all.forEach((x) => { const c = ST.ymd(x.d); if (c.m !== m) { if (m >= 0) h += '</div>'; m = c.m; h += label(MONTHS[c.m] + (c.y !== y0 ? ' ' + c.y : '')) + '<div class="list boxed" data-future>'; } h += UI.comingRow2(x, now); });
    return h + '</div>';
  };

  // A boxed list of choices, one per line with a small line under each, and a tick on the one in use (speeds, time away).
  UI.choiceList = (act, items, on) => '<div class="speeds">' + items.map((x) => { const y = x[0] === on; return '<button type="button" class="' + (y ? 'on' : '') + '" data-act="' + esc(act) + '" data-arg="' + esc(x[0]) + '" aria-pressed="' + y + '"><span class="sp"><b>' + esc(x[1]) + '</b>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</span><span class="tick">' + (y ? icon('check', 'sm') : '') + '</span></button>'; }).join('') + '</div>';

  // ---------- the Time sheet (from the clock pill) ----------
  // Pause or run, the speeds in plain words, skip a day or a week (no restore point), skip years (asks first),
  // the next big thing, the time-lapse, What if?, the weather, and the Time page.
  UI.timeSheet = (A) => {
    const S = A.S, now = A.now(), wx = ST.wxNow(now), st = W.speedWord(A);
    // At the fast speeds the big line is the date, so the line under it gives the weekday instead of the date again.
    const fastD = S.speed >= 1440 && !S.paused;
    const big = '<div class="bigclock"><div class="t num">' + (fastD ? ST.dateStr(now.day) : ST.clock(now.hour, now.min)) + '</div><div class="d">' + esc(fastD ? ST.DOW[ST.ymd(now.day).dow] : ST.dateStr(now.day)) + ' · ' + wx.t + '°, ' + esc(wx.text) + '</div></div>';
    let h = '<h2>Time</h2><p class="ctext">The town is ' + (st === 'Paused' ? 'on pause.' : st === 'Fast' ? 'running fast.' : 'running at real time.') + '</p>' + big;
    h += btn('pause', null, S.paused ? 'wide solid' : 'wide', icon(S.paused ? 'play' : 'pause', 'sm') + (S.paused ? 'Let the town run' : 'Pause the town'));
    h += label('Speed') + UI.choiceList('setspeed', A.SPEEDS.map((s) => [s[0], s[1], s[3] || s[2]]), S.paused ? null : S.speed);
    h += label('Skip ahead') + '<div class="list boxed">'
      + LOOK.row({ act: 'skipd', arg: 1, icon: 'skip', title: 'A day', sub: 'To this time tomorrow' })
      + LOOK.row({ act: 'skipd', arg: 7, icon: 'skip', title: 'A week', sub: 'To this time next week' })
      + LOOK.row({ act: 'skip', arg: 1, icon: 'skip', title: 'A year', sub: 'Asks first, and keeps a restore point' })
      + LOOK.row({ act: 'skip', arg: 5, icon: 'skip', title: 'Five years', sub: 'Asks first, and keeps a restore point' })
      + LOOK.row({ act: 'skip', arg: 10, icon: 'skip', title: 'Ten years', sub: 'Asks first, and keeps a restore point' })
      + LOOK.row({ act: 'nextbig', icon: 'star', iconCls: 'gold', title: 'Until something big', sub: 'Stops at the next big thing for your people' }) + '</div>';
    h += '<div class="list boxed">'
      + LOOK.row({ act: 'go', arg: 'lapse', icon: 'eye', title: 'Time-lapse', sub: 'Watch the years roll by' })
      + LOOK.row({ act: 'go', arg: 'whatif', icon: 'chart', title: 'What if?', sub: 'Two versions of the next year. Your town doesn’t change.' })
      + LOOK.row({ act: 'go', arg: 'weather', icon: 'cloud', title: 'Weather this week', sub: 'The forecast and what it brings' })
      + LOOK.row({ act: 'go', arg: 'time', icon: 'clock', title: 'More about time', sub: 'Earlier today on the map, the phone’s clock' }) + '</div>';
    return h;
  };

  // ---------- skipping ahead a day or a week (E40) ----------
  // While it runs (V.skip = { days, d0, h0 }): the date flips, a sun and a moon cross the sky, Roger sleeps, and "Stop here"
  // works. app.js moves the date, the dial and the bar (FX.skipAt). At the end (V.skipEnd = { i, days, stopped, hrs }) Roger
  // wakes and reacts to the biggest thing that happened, with "See what happened" (skipsee) and "Back to Today".
  // The dial turns once a town day: the sun on top at noon, the moon on top at midnight.
  UI.skipAngle = (hour) => Math.round(((hour - 12) / 24 * 360) * 10) / 10;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  UI.skipDate = (day) => { const c = ST.ymd(day); return '<span class="dow">' + esc(DAYS[c.dow]) + '</span><span class="ftile"><span class="mo">' + esc(ST.MON[c.m]) + '</span><span class="dd num">' + c.d + '</span></span><span class="yr num">' + c.y + '</span>'; };
  UI.skipping = (A) => {
    const T = ST.T, V = A.V, now = A.now(), sk = V.skip || { days: 1, d0: now.day, h0: now.hour }, end = !V.busy && V.skipEnd ? V.skipEnd : null;
    const e = end && end.i != null ? T.ei[end.i] || null : null, say = W.skipSay(end ? { e: e, days: end.days, stopped: end.stopped, hrs: end.hrs, n: end.n } : null, sk.days);
    const span = sk.days === 1 ? 'a day' : sk.days === 7 ? 'a week' : sk.days + ' days';
    const eye = !end ? 'Skipping ahead ' + span : end.stopped ? 'Stopped early' : (sk.days === 1 ? 'A day' : sk.days === 7 ? 'A week' : cap(numw(sk.days).toLowerCase()) + ' days') + ' later';
    const hr = end ? now.hour + now.min / 60 : sk.h0, pct = end ? 100 : Math.min(100, Math.round((now.day - sk.d0) / sk.days * 100));
    let h = UI.sky({ cls: 'nomoon' }) + '<section class="arrive askip' + (end ? ' woke' : '') + '">'
      + '<div class="head"><div class="htext"><div class="eye">' + esc(eye) + '</div></div></div>'
      + '<div class="sunmoon" aria-hidden="true"><div class="dial" id="sdial" style="transform:rotate(' + UI.skipAngle(hr) + 'deg)"><i class="sun"></i><i class="moon"></i></div><div class="hz"></div></div>'
      + '<div class="fdate" id="sdate">' + UI.skipDate(end ? now.day : V.skipDay != null ? V.skipDay : sk.d0) + '</div>'
      + (end ? '' : '<div class="prog"><i id="sbar" style="width:' + pct + '%"></i></div>')
      // Asleep he is big, in the middle; awake he sits small beside his line, so the story and the buttons fit below.
      + (end ? UI.rogerSay(A, 'skipend', 76, say.pose, say.text, 'skiproger side') : UI.rogerSay(A, 'skip', 140, say.pose, say.text, 'skiproger'));
    if (!end) return h + btn('stopskip', null, 'btn ghost block', 'Stop here') + '</section>';
    if (e) {
      const all = e.w.map(P).filter((p) => p && ST.here(p)), who = all.slice(0, 3), hd = W.headline(e);
      h += '<article class="card hero skipcard"><div class="meta-line">' + catTag(e) + '<span class="t-small faint">' + esc(when(e, now)) + '</span></div>'
        + '<h2 class="t-h2">' + esc(hd) + '</h2>' + (W.plainNames(hd).replace(/\.$/, '') !== ST.text(e).replace(/\.$/, '') ? '<p class="ctext">' + textL(e) + '</p>' : '')
        // The names wrap (two rows at most on a small phone), and anyone past three reads "and 3 more".
        + (who.length ? '<div class="who">' + who.map((p) => btn('person', p.id, 'fchip facechip', face(p, 28, { ring: false }) + '<span class="fcn">' + esc(who.some((o) => o !== p && o.fn === p.fn) ? ST.full(p) : p.fn) + '</span>')).join('')
          + (all.length > 3 ? '<span class="more">and ' + (all.length - 3) + ' more</span>' : '') + '</div>' : '') + '</article>';
    }
    // With a story: See what happened, then Catch up on the rest and Back to Today side by side, so all three fit.
    h += '<div class="actions">' + (e ? btn('skipsee', null, 'btn primary block', 'See what happened' + icon('arrowR', 'sm'))
      + (V.away ? '<div class="skrow">' + btn('wheel', 'catch', 'btn ghost', 'Catch up on the rest') + btn('wheel', 'town', 'btn ghost', 'Back to Today') + '</div>' : btn('wheel', 'town', 'btn text', 'Back to Today'))
      : btn('wheel', 'town', 'btn primary block', 'Back to Today') + (V.away ? btn('wheel', 'catch', 'btn ghost block', 'Open Catch up') : '')) + '</div>';
    return h + '</section>';
  };

  // ---------- People sort sheet (People tab) ----------
  UI.sortSheet = (A) => {
    const s = A.V.ps || 'name';
    return '<h2>Sort people</h2><div class="list">' + UI.SORTS.map((x) => btn('ps', x[0], 'row', '<span class="body"><span class="name">' + esc(x[1]) + '</span></span><span class="end">' + (s === x[0] ? '<span class="tick">' + icon('check', 'sm') + '</span>' : '') + '</span>')).join('') + '</div>';
  };
  UI.SORTS = [['name', 'A to Z by surname'], ['age', 'Oldest first'], ['mood', 'Worst off first'], ['rep', 'Most talked about']];
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
