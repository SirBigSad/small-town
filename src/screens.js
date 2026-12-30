// Small Town: what each screen shows. Every function here returns HTML for the screen; app.js puts it on the page.
(function (ST) {
  'use strict';
  const D = ST.D, P = ST.P, here = ST.here, HH = ST.HH;
  const UI = ST.UI = {};
  const esc = UI.esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON = {
    town: 'M3 21h18 M5 21V9l5-4v16 M10 21V11h9v10 M13 15h3 M13 18h3', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.5a3.5 3.5 0 0 1 0 6.5 M18 14.5a6 6 0 0 1 3.5 5.5',
    map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14', paper: 'M5 4h12v16H5z M17 8h3v10a2 2 0 0 1-2 2 M8 8h6 M8 12h6 M8 16h4', more: 'M5 5h5v5H5z M14 5h5v5h-5z M5 14h5v5H5z M14 14h5v5h-5z',
    back: 'M15 5l-7 7 7 7', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4', catch: 'M12 7v5l3 2 M3.5 12a8.5 8.5 0 1 0 2.6-6.1 M3 4v4h4', lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    ear: 'M7 9a5 5 0 0 1 10 0c0 3-2.5 4-3 6-.4 1.8-1.5 3-3.2 3A2.8 2.8 0 0 1 8 15.2 M10 9.5a2 2 0 0 1 4 0', star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z', chev: 'M9 5l7 7-7 7', x: 'M6 6l12 12 M18 6L6 18',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
    home: 'M4 11l8-7 8 7 M6 10v10h12V10', work: 'M4 8h16v11H4z M9 8V5h6v3', chart: 'M4 19V11 M10 19V5 M16 19v-6 M21 19H3', tree: 'M12 3v6 M6 15v-3h12v3 M12 9v3 M4 15h4v5H4z M16 15h4v5h-4z M10 15h4v5h-4z', flag: 'M5 21V4 M5 5h12l-2 4 2 4H5',
    school: 'M3 9l9-5 9 5-9 5-9-5z M7 11.5V16c1.5 1.5 3 2 5 2s3.5-.5 5-2v-4.5', trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8 20h8', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2', share: 'M12 15V4 M8 8l4-4 4 4 M5 13v6h14v-6',
    heart: 'M12 20s-7-4.4-9-8.6A5 5 0 0 1 12 6.5a5 5 0 0 1 9 4.9C19 15.6 12 20 12 20z', zoom: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5'
  };
  const svg = UI.svg = (n, s) => '<svg aria-hidden="true" width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICON[n] + '"/></svg>';
  // Names inside a sentence become links to the person.
  const LINK = { p: (id, label) => '\u0001' + id + '|' + (label || (P(id) ? ST.full(P(id)) : 'someone')) + '\u0002', f: (id) => '\u0001' + id + '|' + (P(id) ? P(id).fn : 'someone') + '\u0002' };
  // A full stop or comma right after a name stays on the name's line, and "Jr." never gets a second full stop.
  const linked = (s) => esc(s).replace(/\u0001(\d+)\|([^\u0002]*)\u0002([.,;:!?)\u2019\u201d]*)/g, (m, id, label, tail) => {
    if (/\.$/.test(label) && tail.charAt(0) === '.') tail = tail.slice(1);
    const b = '<button type="button" class="nm" data-act="person" data-arg="' + id + '">' + label + '</button>';
    return tail ? '<span class="nw">' + b + tail + '</span>' : b;
  });
  const textL = (e) => linked(ST.text(e, LINK));
  const ini = (p) => p.fn.charAt(0) + p.ln.charAt(0);
  const moodCol = (s) => (s > 70 ? 'var(--family)' : s > 56 ? 'var(--soft)' : s > 42 ? 'var(--work)' : 'var(--trouble)');
  const av = (p, cls) => { const gone = p.d || p.aw; return '<span class="av ' + (cls || '') + (gone ? ' gone' : '') + '" style="' + (gone ? '' : 'border-color:' + moodCol(ST.moodOf(p).score) + ';color:' + moodCol(ST.moodOf(p).score)) + '">' + (ST.Faces ? ST.Faces.svg(p, cls === 's' ? 26 : 36) : esc(ini(p))) + '</span>'; };
  // Switches, filters and tabs tell a screen reader whether they are on.
  const TOGGLE = /^(sw|fchip)\b|^on$|^$/;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + ((TOGGLE.test(cls) && act !== 'back') || act === 'mz' || act === 'setspeed' ? ' aria-pressed="' + /\bon\b/.test(cls) + '"' : '') + '>' + inner + '</button>';
  const head = (eye, title, right, back, small) => '<div class="head">' + (back ? btn('back', null, 'rb', svg('back', 20), 'Back') : '') + '<div class="htext"><div class="eye">' + eye + '</div><h1' + (small ? ' class="sm"' : '') + '>' + esc(title) + '</h1></div>' + (right || '') + '</div>';
  const shead = (label, right) => '<div class="shead"><span class="lbl">' + label + '</span>' + (right || '') + '</div>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const bar = (pct, col) => '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%;background:' + col + '"></i></div>';
  const catCol = (e) => 'var(--' + ST.cat(e) + ')';
  const when = (e, now) => { if (e.d === now.day) return ST.clock(e.h); const c = ST.ymd(e.d), n = ST.ymd(now.day); if (now.day - e.d < 6) return ST.DOW[c.dow]; return (e.k === 'wedding' ? ST.DOW[c.dow] + ', ' : '') + ST.MON[c.m] + ' ' + c.d + (c.y !== n.y ? ', ' + c.y : ''); }; // (a wedding keeps its weekday: most are on a Saturday, S5-D)
  // An event row. A div that acts as a button, so the names in it can be buttons of their own (tap a name: that person).
  const tapDiv = (act, arg, cls, inner) => '<div class="' + cls + '" role="button" tabindex="0" data-act="' + act + '" data-arg="' + esc(arg) + '">' + inner + '</div>';
  const erow = UI.erow = (e, now, full) => tapDiv('event', e.i, 'erow', '<span class="dot" style="background:' + catCol(e) + '"></span><span class="ebody"><span class="etext">' + linked(ST.text(e, LINK)) + '</span><span class="emeta"><b style="color:' + catCol(e) + '">' + ST.CATS[ST.cat(e)][0] + '</b> · ' + (full ? ST.dateStr(e.d) : when(e, now)) + (ST.hushed(e) ? ' <span class="tag sec">Only you know</span>' : '') + '</span></span>');
  // A number for the age, but nothing beside the name of a baby who died (the row says how long they lived).
  const ageN = (p) => { const a = ST.age(p, ST.T.day); return a || !p.d ? (a || !ST.W ? a : ((x) => x.n + ' ' + x.u.replace(' old', ''))(ST.W.ageParts(p))) : ''; };
  const prow = UI.prow = (p, sub, right) => btn('person', p.id, 'prow', av(p) + '<span class="pb"><span class="pn">' + esc(ST.full(p)) + ' <span>' + ageN(p) + '</span></span><span class="sub1">' + esc(sub != null ? sub : ST.jobLine(p)) + '</span></span>' + (right ? '<span class="pr">' + right + '</span>' : ''));
  const pchip = (p, sub) => btn('person', p.id, 'pchip', av(p, 's') + '<span>' + esc(ST.full(p)) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>');
  const plBtn = (l, text) => (l ? btn('place', l.i, 'nm', esc(text || ST.plName(l))) : esc(text || 'out of town'));
  const empty = (t) => '<p class="hint">' + t + '</p>';
  // Money in the dollars of its day (R46): the day it moved, or today when left out.
  const money = (v, day) => ST.cash(v, day);
  const savWord = (v) => (v > 20000 ? 'Comfortable' : v > 5000 ? 'Doing all right' : v > 0 ? 'Getting by' : v > -2500 ? 'Behind' : 'Deep in debt');
  UI.linked = linked; UI.LINK = LINK;
  // Long lists show their first rows. Each "Show more" adds 80 rows to every list on the screen (A.V.more).
  const lim = UI.lim = (A, base) => base + (A.V.more || 0);
  const moreBtn = UI.moreBtn = (A, total, base, noun) => { const left = total - lim(A, base); return left > 0 ? btn('more', null, 'wide', 'Show ' + Math.min(80, left) + ' more' + (noun ? ' ' + (left === 1 ? (noun === 'people' ? 'person' : noun.replace(/s$/, '')) : noun) : '')) : ''; };
  // The "?" in a screen's header opens the guide's chapter about that screen. Chapters are found by title.
  const HELP = { town: 'Today', weather: 'Today', coming: 'Today', catch: 'Catching up', people: 'People', person: 'One person, in full', event: 'Why things happen',
    talk: 'Listening in', rumor: 'Listening in', diary: 'Diaries', map: 'The map and places', place: 'The map and places', hh: 'The map and places', history: 'The map and places', biz: 'Money',
    case: 'Crime and justice', group: 'Circles and clubs', groups: 'Circles and clubs', legends: 'Legends and traditions', animals: 'Pets', sayings: 'Legends and traditions', milford: 'The town next door', paper: 'The paper and the archive',
    year: 'The paper and the archive', search: 'The paper and the archive', families: 'The paper and the archive', family: 'The paper and the archive', records: 'The paper and the archive',
    recap: 'The paper and the archive', secrets: 'Secrets and bad blood', badblood: 'Secrets and bad blood', threads: 'The paper and the archive', more: 'Getting around', time: 'Time', lapse: 'Time', whatif: 'Time',
    skipping: 'Time', deck: 'Meet the town', hello: 'Meet the town', notify: 'Alerts', settings: 'Settings and resetting', notes: 'Today' };
  const PLHELP = { hall: 'Politics', police: 'Crime and justice', school: 'School and growing up', cemetery: 'Legends and traditions', church: 'Circles and clubs' };
  UI.helpFor = (A) => {
    const V = A.V, l = V.screen === 'place' && ST.T ? ST.T.L[+V.arg] : null;
    const t = V.screen === 'person' && V.tab === 'ties' ? 'Between two people' : l && PLHELP[l.k] ? PLHELP[l.k] : HELP[V.screen];
    const i = t && ST.GUIDE ? ST.GUIDE.findIndex((c) => c[0] === t) : -1; return i >= 0 ? i : null;
  };
  // Puts a small "?" at the end of the line above the screen's title, so the title keeps its room.
  UI.withHelp = (A, html) => {
    const n = UI.helpFor(A), h0 = n == null ? -1 : html.indexOf('<div class="head">'), i = h0 >= 0 || n == null ? h0 : html.indexOf('<div class="mast">'), j = i < 0 ? -1 : html.indexOf('<div class="eye"', i), k = j < 0 ? -1 : html.indexOf('</div>', j); if (k < 0) return html;
    return html.slice(0, j) + '<div class="eyer">' + html.slice(j, k + 6) + btn('ghelp', n, 'q', '?', 'How this screen works') + '</div>' + html.slice(k + 6);
  };

  UI.span = (hrs) => (hrs < 48 ? hrs + (hrs === 1 ? ' hour' : ' hours') : hrs < 24 * 60 ? Math.round(hrs / 24) + ' days' : hrs < 24 * 700 ? Math.round(hrs / 24 / 30) + ' months' : Math.round(hrs / 24 / 365 * 10) / 10 + ' years');
  const after = (e, t) => e.d > t.day || (e.d === t.day && e.h > t.hour), upto = (e, t) => e.d < t.day || (e.d === t.day && e.h <= t.hour);
  // Everything worth telling since you left. Small moments are left out only when there is plenty of bigger news.
  UI.awayEvents = (A) => {
    const w = A.V.away; if (!w) return [];
    const all = ST.T.E.filter((e) => after(e, w.from) && upto(e, w.to) && e.m >= 1 && !ST.hushed(e)), big = all.filter((e) => e.m >= 2);
    return (big.length >= 12 ? all.filter((e) => e.m >= 2 || (ST.W && (ST.W.anEv(e) || ST.W.shopEv(e)))) : all).sort((a, b) => b.m - a.m || b.d - a.d || b.h - a.h);
  };
  // ---------- Town (home) ----------
  UI.town = (A) => {
    const T = ST.T, now = A.now(), c = ST.ymd(now.day), snap = ST.snapshot(now), mood = ST.townMood(now), wx = ST.wxNow(now);
    const speed = A.SPEEDS.find((s) => s[0] === A.S.speed) || A.SPEEDS[0];
    let h = head('<span id="clock">' + A.clockLine(now) + '</span>', T.name, btn('speed', null, 'pill', esc(A.S.paused ? 'Paused' : speed[2]), 'Speed') + btn('go', 'search', 'rb', svg('search', 20), 'Search'));
    const yr = T.yr || {};
    h += '<div class="stats">' + btn('go', 'people', 'stat', '<span class="lbl">People</span><span class="big">' + T.live.length + '</span><span class="sub">' + (yr.b || yr.d ? (yr.b || 0) + ' born, ' + (yr.d || 0) + ' died' : 'this year: quiet') + '</span>')
      + btn(mood.why ? 'event' : 'go', mood.why ? mood.why.i : 'catch', 'stat', '<span class="lbl">Mood</span><span class="big">' + mood.word + '</span><span class="sub">' + esc(mood.why ? ST.CATS[ST.cat(mood.why)][0].toLowerCase() + ', ' + when(mood.why, now) : 'nothing much') + '</span>')
      + btn('go', 'weather', 'stat', '<span class="lbl">Weather</span><span class="big">' + wx.t + '°</span><span class="sub">' + wx.text + '</span>') + '</div>';
    h += UI.pastCard(A) + UI.whoCard(A);
    // since you left, or today so far
    const away = A.V.away;
    let evs, label;
    if (away) {
      evs = UI.awayEvents(A); label = 'Since you left · ' + UI.span(away.hrs);
      h += shead(label, '<span style="display:flex;gap:14px">' + (evs.length > 4 ? btn('go', 'catch', 'link', 'See all ' + evs.length) : '') + btn('awaydone', null, 'link', 'Done') + '</span>');
      h += evs.length ? '<div class="card"><div class="digest">' + linked(ST.awayStory(evs, away, LINK)) + '</div></div><div class="card tight">' + evs.slice(0, 4).map((e) => erow(e, now)).join('') + '</div>' : '<div class="note">Nothing worth telling. The town kept to itself.</div>';
    }
    const dg = ST.digest(now, LINK), today = T.E.filter((e) => e.d === now.day && ST.visible(e, now)).length;
    h += shead('Today in ' + esc(T.name.split(' ')[0]), today ? btn('today', null, 'link', 'All ' + today + ' today') : '');
    h += '<div class="card"><div class="digest">' + linked(dg.text) + '</div>' + (dg.more > 0 ? '<div class="ctext">And ' + dg.more + ' smaller ' + (dg.more === 1 ? 'thing' : 'things') + '.</div>' : '') + '</div>';
    h += UI.comingCard(A);
    h += UI.watchCard(A) + UI.pinCard(A);
    if (c.dow === 0 && T.follow.length) h += btn('go', 'recap', 'arow', '<span class="av" style="border-color:var(--acc);color:var(--acctext)">' + svg('star', 18) + '</span><span class="pb"><span class="pn">Your Sunday recap is ready</span><span class="sub1">The week for the ' + T.follow.length + (T.follow.length === 1 ? ' person' : ' people') + ' you follow.</span></span>' + svg('chev', 18));
    // happening now
    const picks = [];
    T.live.forEach((id) => { const p = T.P[id], w = snap.where[id]; if (!w || ST.age(p, now.day) < 14) return; const line = ST.nowLine(p, w); let s = 0; if (w.ev) s += 6; if (T.follow.indexOf(id) >= 0) s += 3; if (line !== w.act.replace(/^./, (x) => x.toUpperCase())) s += 4; if (w.act === 'drinking' || w.act === 'at the council meeting' || w.act === 'at the game') s += 2; if (w.act === 'asleep') s -= 5; s += ST.hash(id, now.day, now.hour) * 2; picks.push([s, p, w, line]); });
    picks.sort((a, b) => b[0] - a[0]);
    const usedPl = {}, usedLine = {}, top = picks.filter((x) => { const k = x[2].pl, l = x[3]; if (usedPl[k] || usedLine[l] >= 1) return false; usedPl[k] = 1; usedLine[l] = (usedLine[l] || 0) + 1; return true; });
    h += shead('Happening now', btn('go', 'map', 'link', 'Map'));
    h += '<div class="list">' + top.slice(0, 4).map((x) => prow(x[1], x[3], esc(x[2].pl >= 0 ? ST.plName(T.L[x[2].pl]) : 'out of town'))).join('') + '</div>';
    // following
    const fol = T.follow.map(P).filter((p) => p);
    h += shead('Following');
    h += fol.length ? '<div class="fchips scrollx">' + fol.map((p) => pchip(p, p.d ? 'Died ' + ST.year(p.d) : p.aw ? 'Away' : ST.nowLine(p, snap.where[p.id] || { act: 'at home', pl: -1 }))).join('') + '</div>' : '<p class="hint">Follow someone from their page and they stay here, with where they are and how they are doing.</p>';
    return h;
  };

  // ---------- Catch up ----------
  UI.catch = (A) => {
    const T = ST.T, now = A.now(), V = A.V; let r = V.range || (V.away ? 'visit' : 'week');
    if (r === 'visit' && !V.away) r = 'day';
    const from = r === 'day' ? { day: now.day, hour: -1 } : { day: now.day - (r === 'year' ? 365 : r === 'month' ? 30 : 7), hour: 0 };
    const evs = r === 'visit' ? UI.awayEvents(A) : T.E.filter((e) => after(e, from) && ST.visible(e, now) && e.m >= (r === 'day' ? 1 : 2) && !ST.dupe(e) && !ST.hushed(e)).sort((a, b) => b.m - a.m || b.d - a.d || b.h - a.h);
    const n = (k) => evs.filter((e) => e.k === k).length;
    let h = head('Catch up' + (r === 'visit' && V.away ? ' · away ' + UI.span(V.away.hrs) : ''), 'What you missed', null, false);
    h += '<div class="seg ' + (V.away ? 'five' : 'four') + '">' + (V.away ? [['visit', 'Last visit']] : []).concat([['day', 'Today'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']]).map((x) => btn('range', x[0], r === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    if (r === 'visit' && V.away && evs.length) h += '<div class="card"><div class="digest">' + linked(ST.awayStory(evs, V.away, LINK)) + '</div></div>';
    h += btn('go', 'recap', 'wide', svg('star', 20) + 'Weekly recap for your people');
    h += '<div class="stats">' + [['Born', n('birth')], ['Died', n('death')], ['Married', n('wedding')]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
    const big = evs.filter((e) => e.m >= 3), rest = evs.filter((e) => e.m < 3);
    h += shead('Biggest stories');
    h += big.length ? '<div class="card tight">' + big.slice(0, lim(A, 30)).map((e) => erow(e, now)).join('') + '</div>' + moreBtn(A, big.length, 30) : '<div class="note">' + 'Nothing big. Small towns have long quiet stretches.' + '</div>';
    if (rest.length) h += shead('Everything else · ' + rest.length) + '<div class="list">' + rest.slice(0, lim(A, 60)).map((e) => erow(e, now)).join('') + '</div>' + moreBtn(A, rest.length, 60);
    return h;
  };

  // ---------- People ----------
  const FILTERS = [['all', 'Everyone'], ['follow', 'Following'], ['kids', 'Kids'], ['work', 'Working'], ['idle', 'Out of work'], ['old', 'Elders'], ['away', 'Moved away'], ['dead', 'Buried here']];
  UI.peopleList = (A) => {
    const T = ST.T, now = A.now(), V = A.V, f = V.pf || 'all', q = (V.pq || '').toLowerCase(), snap = ST.snapshot(now);
    let list = f === 'away' ? T.P.filter((p) => p.aw && !p.d && !p.off) : f === 'dead' ? T.P.filter((p) => p.d && p.bur) : T.live.map(P);
    const a = (p) => ST.age(p, now.day);
    if (f === 'follow') list = T.follow.map(P); else if (f === 'kids') list = list.filter((p) => a(p) < 18); else if (f === 'work') list = list.filter((p) => p.job || p.st === 'commute'); else if (f === 'idle') list = list.filter((p) => p.st === 'jobless'); else if (f === 'old') list = list.filter((p) => a(p) >= 65);
    if (q) list = list.filter((p) => (p.fn + ' ' + p.ln + ' ' + p.bn + ' ' + (p.nk || '')).toLowerCase().indexOf(q) >= 0);
    const s = V.ps || 'name';
    list = list.slice().sort(s === 'age' ? (x, y) => x.b - y.b : s === 'mood' ? (x, y) => ST.moodOf(x).score - ST.moodOf(y).score : s === 'rep' ? (x, y) => x.rep - y.rep : f === 'dead' ? (x, y) => y.d - x.d : (x, y) => x.ln.localeCompare(y.ln) || x.fn.localeCompare(y.fn));
    const cap = V.pcap || 60;
    return '<p class="hint">' + list.length + (list.length === 1 ? ' person' : ' people') + '</p><div class="list">' + list.slice(0, cap).map((p) => prow(p, null, p.d || p.aw ? '' : esc(s === 'mood' ? ST.moodOf(p).word : s === 'rep' ? ST.repWord(p) : (snap.where[p.id] ? ST.nowLine(p, snap.where[p.id]) : '')))).join('') + '</div>' + (list.length > cap ? btn('pmore', null, 'wide', 'Show more') : '');
  };
  UI.people = (A) => {
    const V = A.V, f = V.pf || 'all', s = V.ps || 'name';
    let h = head('People', f === 'all' ? 'Everyone in town' : (FILTERS.find((x) => x[0] === f) || FILTERS[0])[1], btn('go', 'search', 'rb', svg('search', 20), 'Search'));
    h += '<div class="askrow"><input id="pq" class="inp" type="search" placeholder="Find someone by name" value="' + esc(V.pq || '') + '" autocomplete="off" aria-label="Find someone by name"></div>';
    h += '<div class="fchips scrollx">' + FILTERS.map((x) => btn('pf', x[0], 'fchip' + (f === x[0] ? ' on' : ''), x[1])).join('') + '</div>';
    h += '<div class="seg four">' + [['name', 'By name'], ['age', 'Oldest'], ['mood', 'Worst off'], ['rep', 'Talked about']].map((x) => btn('ps', x[0], s === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    return h + '<div id="plist" style="display:flex;flex-direction:column;gap:10px">' + UI.peopleList(A) + '</div>';
  };

  // ---------- One person ----------
  const NEEDS = [['Rest', 'var(--loss)'], ['Money', 'var(--work)'], ['Company', 'var(--family)'], ['Purpose', 'var(--town)'], ['Health', 'var(--love)']];
  function schedule(p, now) {
    const T = ST.T, seg = [];
    for (let h = 5; h < 24; h++) { const w = ST.whereIs(p, now.day, h), key = w.act + '|' + w.pl, last = seg[seg.length - 1]; if (last && last.key === key) last.to = h + 1; else seg.push({ key: key, from: h, to: h + 1, w: w }); }
    // The shift at the mill (S4-B, R6): "On nights at the mill, 10 at night to 6 in the morning."
    const sh = p.job && p.job.sh && T.L[p.job.pl].k === 'mill' && ST.MILLSH ? ST.MILLSH[p.job.sh] : null;
    const shl = sh ? '<p class="hint" style="padding:0 0 6px">On ' + (p.job.sh === 2 ? 'nights' : 'second shift') + ' at the mill, ' + ST.clock(sh[0] % 24) + ' to ' + ST.clock(sh[1] % 24) + '.</p>' : '';
    return shl + '<div class="sched">' + seg.filter((s) => s.w.act !== 'asleep' || s.from >= 20).map((s) => { const cur = now.hour >= s.from && now.hour < s.to; return '<div' + (cur ? ' class="cur"' : '') + '><span>' + ST.clock(s.from) + '</span>' + esc(s.w.act.replace(/^./, (c) => c.toUpperCase())) + (s.w.pl >= 0 && s.w.act !== 'at home' && s.w.act !== 'asleep' ? ', ' + esc(ST.plName(T.L[s.w.pl])) : '') + '</div>'; }).join('') + '</div>';
  }
  function ties(p) {
    const out = [], seen = {};
    const add = (o, v) => { if (!o || o === p || seen[o.id]) return; seen[o.id] = 1; const label = ST.relLabel(p, o); out.push({ o: o, v: v, label: label, kind: ST.relKind(label) }); };
    Object.keys(p.r).forEach((k) => add(P(+k), p.r[k][0]));
    p.kids.concat(p.pa, p.ex, ST.sibs(p), ST.stepFam(p), p.wid != null ? [p.wid] : [], p.wid0 != null ? [p.wid0] : []).forEach((id) => { if (id >= 0 && P(id)) add(P(id), p.r[id] ? p.r[id][0] : 40); });
    const rank = (t) => (t.kind === 'love' ? 300 : t.kind === 'family' ? 150 : t.kind === 'bad' ? 120 : 0) + Math.abs(t.v) - (t.o.d ? 60 : 0) - (t.o.aw ? 30 : 0);
    return out.sort((a, b) => rank(b) - rank(a));
  }
  const KCOL = { love: 'var(--love)', family: 'var(--family)', friend: 'var(--town)', bad: 'var(--trouble)', other: 'var(--muted)' };
  function web(p, ts) {
    const top = ts.filter((t) => !t.o.d).slice(0, 12), n = top.length, cx = 179, cy = 150; if (!n) return '';
    let lines = '', nodes = '';
    top.forEach((t, i) => {
      const a = -Math.PI / 2 + i / n * 2 * Math.PI, r = 112, x = cx + r * Math.cos(a) * 1.28, y = cy + r * Math.sin(a) * 0.98, col = KCOL[t.kind];
      lines += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(0) + '" y2="' + y.toFixed(0) + '" stroke="' + col + '" stroke-width="' + (1 + Math.abs(t.v) / 28).toFixed(1) + '" stroke-opacity="' + (t.o.aw ? 0.25 : 0.55) + '"' + (t.kind === 'bad' ? ' stroke-dasharray="4 4"' : '') + '/>';
      nodes += '<g data-act="tie" data-arg="' + p.id + ':' + t.o.id + '" role="button" aria-label="' + esc(ST.full(t.o)) + '"><circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="22" fill="transparent"/><circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="15" fill="var(--chip)" stroke="' + col + '" stroke-width="1.5"/><text x="' + x.toFixed(0) + '" y="' + (y + 3.5).toFixed(0) + '" text-anchor="middle" style="fill:' + col + '">' + esc(ini(t.o)) + '</text><text x="' + x.toFixed(0) + '" y="' + (y + 28).toFixed(0) + '" text-anchor="middle">' + esc(t.o.fn) + '</text></g>';
    });
    return '<svg class="web" viewBox="0 0 358 310" role="img" aria-label="Relationship web">' + lines + '<circle cx="' + cx + '" cy="' + cy + '" r="24" fill="var(--chip)" stroke="var(--acc)" stroke-width="2"/><text class="me" x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle">' + esc(ini(p)) + '</text>' + nodes + '</svg>';
  }
  UI.person = (A) => {
    const T = ST.T, now = A.now(), V = A.V, p = P(+V.arg); if (!p) return head('People', 'Nobody', null, true);
    const tab = V.tab || 'now', a = ST.age(p, now.day), gone = p.d || p.aw, h0 = HH(p), snap = ST.snapshot(now), w = snap.where[p.id];
    const fol = T.follow.indexOf(p.id) >= 0, mood = ST.moodOf(p);
    let h = head((p.d ? ST.year(p.b) + ' to ' + ST.year(p.d) : 'Age ' + a) + ' · ' + ST.originLine(p).replace(/^A founding/, 'Founding'), ST.nameOf(p), btn('follow', p.id, 'pill' + (fol ? ' solid' : ''), fol ? 'Following' : 'Follow'), true, ST.nameOf(p).length > 15);
    const q = gone ? '' : ST.quote(p);
    h += '<div class="who"><div class="ringav' + (gone ? ' gone' : '') + '" style="' + (gone ? '' : 'border-color:' + moodCol(mood.score) + ';color:' + moodCol(mood.score) + ';box-shadow:0 0 0 6px ' + (mood.score > 56 ? 'rgba(95,212,176,.12)' : 'rgba(255,110,114,.12)')) + '">' + esc(ini(p)) + '</div><div class="whob"><div class="ctext">' + esc(ST.jobLine(p)) + (p.ln !== p.bn ? ' · born ' + esc(p.bn) + (ST.nameTrail(p).length > 2 ? ', later ' + (p.sex === 'f' ? 'Mrs. ' : 'Mr. ') + esc(ST.nameTrail(p).slice(-2)[0].ln) : '') : '') + '</div>' + (q ? '<div class="quote">“' + esc(q) + '”</div>' : p.d ? '<div class="quote">' + linked(ST.text(T.ei[p.dEv] || { k: '' }, LINK)).replace(/^death$/, 'Died away from here.') + '</div>' : '<div class="quote">' + (p.awEv && T.ei[p.awEv] ? textL(T.ei[p.awEv]) : esc(ST.awayLine(p))) + '</div>') + '</div></div>';
    h += '<div class="seg five">' + [['now', gone ? 'About' : 'Now'], ['life', 'Life'], ['ties', 'People'], ['mind', 'Mind'], ['fam', 'Family']].map((x) => btn('tab', x[0], tab === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    if (tab === 'now') {
      if (!gone && w) {
        const pl = w.pl >= 0 ? T.L[w.pl] : null, others = (snap.at[w.pl] || []).filter((id) => id !== p.id && ST.age(P(id), now.day) >= 5);
        h += '<div class="card hot"><div class="lbl">Right now</div><div class="ctitle">' + esc(ST.nowLine(p, w)) + '</div><div class="ctext">' + (pl ? 'At ' + plBtn(pl) : 'Out of town') + (others.length && w.pl >= 0 ? ' with ' + (others.length === 1 ? linked(LINK.p(others[0])) : others.length + ' others') : w.pl >= 0 ? ', alone' : '') + '.</div>' + (others.length && w.pl >= 0 && w.act !== 'asleep' ? '<div class="two">' + btn('listen', p.id, 'wide', svg('ear', 20) + 'Listen in') + btn('showmap', 'p:' + p.id, 'wide', svg('map', 20) + 'On the map') + '</div>' : pl ? btn('showmap', 'p:' + p.id, 'wide', svg('map', 20) + 'Show on the map') : '') + '</div>';
        h += '<div class="two">' + [['Mood', mood.word], ['Standing', ST.repWord(p)]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big" style="font-size:15px">' + x[1] + '</span></div>').join('') + '</div>';
        h += '<div class="needs">' + NEEDS.map((n, i) => '<div class="need"><div><span>' + n[0] + '</span><b>' + p.n[i] + '</b></div>' + bar(p.n[i], p.n[i] < 30 ? 'var(--trouble)' : n[1]) + '</div>').join('') + '</div>';
      }
      if (!gone) h += UI.whyRows(A, p);
      const tw = ST.traitWords(p); if (tw.length) h += '<div class="chips">' + tw.map((t) => '<span class="chip">' + t + '</span>').join('') + '<span class="chip">' + D.VOICEWORDS[p.v] + '</span></div>';
      h += UI.noteCard(A, p);
      h += UI.personNow(A, p);
      h += UI.footprintCard(A, p);
      if (!gone) { h += shead('Today'); h += '<div class="card">' + schedule(p, now) + '</div>'; }
      if (h0 && !gone) { const pl = T.L[h0.pl]; h += shead('Home'); h += btn('hh', h0.i, 'arow', '<span class="pic av">' + svg('home', 20) + '</span><span class="pb"><span class="pn">The ' + esc(ST.hhName(h0)) + ' household</span><span class="sub1">' + h0.m.length + (h0.m.length === 1 ? ' person' : ' people') + ' on ' + esc(pl.st) + (h0.an.length ? ' · ' + esc(ST.petsOf(h0)[0].n) + ' the ' + ST.petsOf(h0)[0].k : ' · ' + savWord(h0.sav)) + '</span></span>' + svg('chev', 18)); }
      if (p.d) h += UI.obitCard(A, p);
      if (gone && p.d && p.bur) { const cem = T.L.find((l) => l.k === 'cemetery'); h += '<div class="note">Buried at Hillside Cemetery.</div>' + (cem ? btn('showmap', cem.i, 'wide', svg('map', 20) + 'Show on the map') : '') + UI.carriers(A, p); }
    } else if (tab === 'life') {
      const evs = ST.lifeOf(p, now); let y = 0;
      if (p.d && !(p.dEv && T.ei[p.dEv]) && ST.aliveAt && !ST.aliveAt(p, now)) h += '<div class="note">' + esc(p.fn) + ' died' + (p.cz === 'away from here' ? ' away from here' : '') + ' in ' + ST.year(p.d) + ', at ' + ST.age(p) + '.</div>';
      h += '<div class="list">' + (p.bEv == null ? '' : '') + evs.map((e) => { const yy = ST.year(e.d), s = (yy !== y ? '<div class="yr">' + yy + (p.b && (!p.d || e.d <= p.d || ST.year(p.d) === yy) && (p.d ? Math.min(e.d, p.d) : e.d) - p.b >= 365.25 ? ' · age ' + ST.ageW(p, Math.max(0, Math.floor(((p.d ? Math.min(e.d, p.d) : e.d) - p.b) / 365.25)), p.d ? Math.min(e.d, p.d) : e.d) : '') + '</div>' : '') + erow(e, now, true); y = yy; return s; }).join('') + '</div>';
      if (!evs.length) h += empty('Nothing on record yet.');
      h += ('<div class="note">' + esc(p.fn) + ' was born ' + ST.dateStr(p.b) + (p.pa[0] >= 0 ? ' to ' + linked(LINK.p(p.pa[0])) + (p.pa[1] >= 0 ? ' and ' + linked(LINK.p(p.pa[1])) : '') : ', somewhere else') + (p.after != null ? ', and named for ' + linked(LINK.p(p.after)) : '') + '.').replace(/\b(Jr|Sr)\.((?:<\/[^>]+>)*)\.$/, '$1.$2') + (ST.nameLine(p) ? ' ' + esc(ST.nameLine(p)) + '.' : '') + '</div>';
      h += UI.schoolCard(A, p);
    } else if (tab === 'ties') {
      const ts = ties(p);
      h += '<div class="card">' + web(p, ts) + '<div class="chips">' + [['love', 'Love'], ['family', 'Family'], ['friend', 'Friends'], ['bad', 'Bad blood']].map((k) => '<span class="chip"><i class="dot" style="background:' + KCOL[k[0]] + '"></i>' + k[1] + '</span>').join('') + '</div></div>';
      h += '<p class="hint">Tap anyone to see how it got this way.</p><div class="list">' + ts.slice(0, lim(A, 40)).map((t) => btn('tie', p.id + ':' + t.o.id, 'prow', av(t.o) + '<span class="pb"><span class="pn">' + esc(ST.full(t.o)) + '</span><span class="sub1" style="color:' + KCOL[t.kind] + '">' + t.label + (t.o.d ? ' · died ' + ST.year(t.o.d) : t.o.aw ? ' · away' : '') + '</span></span><span class="meter"><i style="width:' + Math.max(6, Math.abs(t.v)) + '%;background:' + (t.v < 0 ? 'var(--trouble)' : KCOL[t.kind]) + '"></i></span>')).join('') + '</div>';
      h += moreBtn(A, ts.length, 40, 'people');
      if (!ts.length) h += empty('Keeps to ' + ST.pro(p, 'himself') + '.');
    } else if (tab === 'mind') {
      if (!gone) h += UI.wantsCard ? UI.wantsCard(A, p) : '';
      if (!gone) h += '<div class="card"><div class="lbl">Fears</div><div class="ctitle">' + D.FEARS[p.fear] + '</div></div>';
      const own = ST.knows(p).filter((k) => k.own);
      own.forEach((k) => { const n = Object.keys(k.r.kn).length - k.r.ab.length; h += btn('rumor', k.r.i, 'card hot', '<span class="lbl">Secret</span><span class="ctitle">' + esc(ST.rumorText(k.r, 0)) + '</span><span class="ctext">' + (k.r.pub ? 'Everybody knows now.' : n <= 0 ? 'Nobody else knows.' : n + (n === 1 ? ' other person knows.' : ' other people know.')) + '</span>'); });
      h += shead('Believes'); h += '<div class="chips">' + ST.beliefs(p).map((b) => '<span class="chip">' + b + '</span>').join('') + '</div>';
      if (p.sh && p.sh.length) { h += shead('Shaped by'); h += '<div class="chips">' + p.sh.map((b) => { const t = ST.shapedBy(p, b); return t ? btn(t[0], t[1], 'chip', esc(b) + ' ›', b + ': what did it') : '<span class="chip">' + esc(b) + '</span>'; }).join('') + '</div>'; }
      h += UI.standCard(A, p);
      const heard = ST.knows(p).filter((k) => !k.own);
      h += shead('What ' + ST.pro(p, 'he') + '’s heard');
      h += heard.length ? '<div class="list">' + heard.map((k) => btn('rumor', k.r.i, 'erow', '<span class="dot" style="background:var(--gossip)"></span><span class="ebody"><span class="etext">' + esc(ST.rumorText(k.r, k.ver)) + '</span><span class="emeta">' + (k.wrong ? (k.r.x && k.r.x.unproven ? '<span class="tag sec">Unproven</span>' : '<span class="tag bad">Wrong story</span>') : '<span class="tag ok">True</span>') + ' ' + (k.r.pub ? 'common knowledge' : Object.keys(k.r.kn).length + ' people know') + '</span></span>')).join('') + '</div>' : empty('No gossip has reached ' + ST.pro(p, 'him') + '.');
      const mem = (p.mem || []).map((m) => [m[1], T.ei[m[0]]]).filter((m) => m[1] && Math.abs(m[0]) >= 2).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]) || y[1].d - x[1].d).slice(0, 8);
      h += shead('Carries with ' + ST.pro(p, 'him'));
      h += mem.length ? '<div class="list">' + mem.map((m) => btn('event', m[1].i, 'erow', '<span class="dot" style="background:' + (m[0] > 0 ? 'var(--family)' : 'var(--loss)') + '"></span><span class="ebody"><span class="etext">' + esc(ST.text(m[1])) + '</span><span class="emeta">' + ST.year(m[1].d) + ' · ' + (m[0] >= 3 ? 'one of the best days' : m[0] > 0 ? 'a good memory' : m[0] <= -3 ? 'never got over it' : 'still stings') + '</span></span>')).join('') + '</div>' : empty('Nothing heavy.');
      h += UI.personMind(A, p);
    } else {
      const g = (label, ids) => { const l = ids.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x); return l.length ? '<div class="gen"><span class="lbl">' + label + '</span><div class="chips">' + l.map((o) => pchip(o, o.d ? ST.year(o.b) + ' to ' + ST.year(o.d) : o.aw ? 'Away' : 'Age ' + ST.age(o, now.day))).join('') + '</div></div>' : ''; };
      const sps = ST.spouses(p), rows = [g('Grandparents', ST.grands(p)), g('Parents', p.pa), g('Brothers and sisters', ST.sibs(p)), g('Step-family', ST.stepFam(p)), g(p.sep ? 'Separated from' : 'Married to', sps.now), g(sps.late.every((id) => P(id).sex === 'f') ? (sps.late.length > 1 ? 'Late wives' : 'Late wife') : sps.late.every((id) => P(id).sex === 'm') ? (sps.late.length > 1 ? 'Late husbands' : 'Late husband') : 'Late husband and wife', sps.late), g('Divorced from', sps.ex), g('Children', p.kids), g('Grandchildren', p.kids.reduce((x, k) => x.concat(P(k).kids), []))].filter((x) => x);
      h += rows.length ? rows.join('<div class="genline"></div>') : empty('No family on record here.');
      h += btn('family', p.bn, 'wide', svg('tree', 20) + 'The whole ' + esc(p.bn) + ' family');
    }
    return h;
  };

  // ---------- A household ----------
  UI.hh = (A) => {
    const T = ST.T, now = A.now(), h0 = T.H[+A.V.arg]; if (!h0) return head('Home', 'Gone', null, true);
    const pl = h0.pl >= 0 ? T.L[h0.pl] : null, mem = h0.m.map(P);
    const mo = ST.X.hhMoney(h0, now.day), inc = mo.inc, out = mo.out;
    let h = head('Household · ' + (pl ? esc(pl.st) : ''), 'The ' + ST.hhName(h0) + ' household', pl ? btn('showmap', pl.i, 'rb', svg('map', 20), 'Show on the map') : null, true, true);
    h += '<div class="list">' + mem.map((p) => prow(p)).join('') + '</div>';
    h += shead('Money');
    h += '<div class="card"><div class="ctitle">' + savWord(h0.sav) + '</div>' + kv('Savings', money(h0.sav)) + kv('Coming in each month', money(inc)) + kv('Bills each month', money(out)) + kv('Spent on everything else', money(Math.round(mo.spend / 10) * 10)) + (ST.W && ST.W.sendsHome(h0) ? kv('Family money', esc(ST.W.sendsHome(h0))) : '') + (mo.pk >= 1 ? kv('Of that, pocket money', money(Math.round(mo.pk / 10) * 10)) : '') + (mo.fix ? kv('Making up for a repair', money(Math.round(mo.fix)) + ' a month') : '') + (mo.cut ? kv('Pay cut', mo.cut === 'mill' ? 'Short weeks at the mill' : 'Fewer hours in hard times') : '') + (mo.j2 && P(h0.j2.p) ? kv('Second job', esc(P(h0.j2.p).fn) + ', ' + esc(h0.j2.w)) : '') + (T.local && T.local.hh.indexOf(h0.i) >= 0 ? kv('Shop Local', 'Signed the pledge') : '') + kv('The house', pl ? (h0.own ? (h0.mort > 0 ? 'Owned, with a mortgage' : 'Owned outright') : 'Rented') : '')
      // The bank and the landlord (S3-B): what is still owed, and where the rent goes.
      + (h0.pr > 0 ? kv('Still owed on the house', money(h0.pr) + (h0.under ? ', more than it’s worth' : '')) : '') + UI.owesRows(h0) + UI.tabRows(h0) + UI.shopsRows(h0) + (mo.bank ? kv('Other bank loans', money(mo.bank) + ' a month') : '') + (mo.lord && ST.adults(mo.lord)[0] ? kv('Rent goes to', btn('person', ST.adults(mo.lord)[0].id, 'nm', esc(ST.full(ST.adults(mo.lord)[0])))) : mo.rb ? kv('Rent goes to', 'The bank') : '') + '</div>';
    h += UI.monthCard(A, h0) + UI.hhMore(A, h0, pl);
    h += shead('Under this roof');
    h += '<div class="card"><div class="kv"><span>Tension</span><b>' + (h0.ten > 60 ? 'Walking on eggshells' : h0.ten > 35 ? 'Strained' : h0.ten > 15 ? 'Ordinary' : 'Easy') + '</b></div>' + bar(h0.ten, h0.ten > 50 ? 'var(--trouble)' : 'var(--work)') + (h0.pg && h0.pg.length ? kv('Animals they buried', h0.pg.map((x) => esc(x.n) + ' the ' + x.k + ', ' + x.y0 + (x.y1 > x.y0 ? '–' + x.y1 : '')).join('; ')) : '') + kv('Together since', ST.year(h0.since)) + '</div>';
    h += UI.animalsCard(A, h0); // (S13-A, D43)
    // Behind closed doors (S8-C, R42): what only the player knows, and what the town could see of it.
    const hd = ST.W && ST.W.hardHouse ? ST.W.hardHouse(h0) : null, hs = ST.W && ST.W.hardSeen ? ST.W.hardSeen(h0).filter((e) => ST.visible(e, now)) : [];
    if (hd) h += '<div class="card hot"><div><span class="tag sec">Only you know</span></div><p class="ctext ink">' + esc(hd.text) + '</p><p class="ctext">' + esc(hd.sub) + '</p></div>';
    if (hs.length) h += '<div class="list">' + hs.map((e) => erow(e, now, true)).join('') + '</div>';
    if (pl) h += btn('place', pl.i, 'wide', svg('home', 20) + esc(ST.plName(pl).replace(/^./, (c) => c.toUpperCase())) + ' on ' + esc(pl.st));
    const ids = {}; mem.forEach((p) => { ids[p.id] = 1; });
    const evs = T.E.filter((e) => e.m >= 2 && hs.indexOf(e) < 0 && ST.visible(e, now) && e.w.some((id) => ids[id]) && ['money', 'family', 'loss', 'love'].indexOf(ST.cat(e)) >= 0).slice(-12).reverse();
    if (evs.length) h += shead('What this house has seen') + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };

  // ---------- The map ----------
  UI.map = (A) => {
    const T = ST.T, now = A.now(), V = A.V, snap = ST.snapshot(now), f = V.mf || 'all', z = V.mz || 1;
    const S = D.STREETS; let g = '';
    g += '<path d="M-20 792 C 120 760, 240 818, 380 786 S 640 760, 790 800" stroke="#12304A" stroke-width="26" fill="none" stroke-linecap="round"/>' + ((T.mapW || 760) > 760 ? '<path d="M780 798 C 900 780, 1000 812, ' + ((T.mapW || 760) + 40) + ' 790" stroke="#12304A" stroke-width="26" fill="none" stroke-linecap="round"/>' : '') + '<text class="st" x="250" y="826" style="fill:#7FB2FF">' + esc(T.name.split(' ')[0]) + ' Creek</text>';
    const MW = T.mapW || 760;
    // A street full of potholes (S3-C, R53: under 30) has a dashed edge.
    // On a snow or ice day a street the plow has not reached yet at this hour is white (S4-A, D97).
    const snowy = (st) => { const h = ST.plowAt ? ST.plowAt(st, now.day) : 0; return h > 0 && now.hour < h; };
    const worn = (st) => { const c = [T.sts && T.sts[st] && T.sts[st].cd < 30 ? 'worn' : '', snowy(st) ? 'snowed' : ''].filter((x) => x).join(' '); return c ? ' class="' + c + '"' : ''; };
    // A new street is a dashed line while the road crew grades it, and a real street from the day the ribbon is cut.
    (T.roads || []).forEach((r) => { if (r.d && now.day < r.d) return; const open = !(r.o > now.day); g += (open ? '<rect' + worn(r.n) + ' x="' + (r.x - 6) + '" y="196" width="12" height="414" fill="var(--ring)"/>' : '<path d="M' + r.x + ' 196 V610" stroke="var(--ring)" stroke-width="10" stroke-dasharray="14 10" fill="none"/>') + '<text class="st" transform="translate(' + (r.x + 3) + ' 300) rotate(-90)">' + r.n + (open ? '' : ' (coming)') + '</text>'; });
    S.h.forEach((s) => { g += '<rect' + worn(s[1]) + ' x="0" y="' + (s[0] - 6) + '" width="' + (s[1] === 'Main St' ? MW : 760) + '" height="12" fill="var(--ring)"/><text class="st" x="' + (s[1] === 'Main St' ? 150 : 196) + '" y="' + (s[0] + 3) + '">' + s[1] + '</text>'; });
    S.v.forEach((s) => { g += '<rect' + worn(s[1]) + ' x="' + (s[0] - 6) + '" y="88" width="12" height="' + (s[1] === 'Church St' ? 716 : 640) + '" fill="var(--ring)"/><text class="st" transform="translate(' + (s[0] + 3) + ' 300) rotate(-90)">' + s[1] + '</text>'; });
    const trouble = (p) => ST.moodOf(p).score < 45 || p.drink >= 2 || Object.keys(p.r).some((k) => p.r[k][4]);
    // Each home in the colour of the store it uses, while two share the trade (S19-A, D73).
    const RS = V.mst && UI.rivalStores ? UI.rivalStores(V.mst) : [], stc = RS.length > 1 ? (i) => { const j = RS.findIndex((x) => x.i === i); return j < 0 ? 'rgba(185,199,190,.6)' : UI.STOREC[Math.min(3, j)]; } : null;
    let darkN = 0;
    T.L.forEach((l) => {
      const ids = snap.at[l.i] || [], closed = l.biz && l.biz.closed, civic = l.biz && l.biz.pub;
      // A house lost to fire or a storm stands as a burned shell until it is fixed or cleared (I35).
      if (l.k === 'lot' && l.ruin && l.ruin.d <= now.day) { g += '<g class="ruin"><rect x="' + l.x + '" y="' + l.y + '" width="' + l.w + '" height="' + l.h + '" rx="8"/><text x="' + (l.x + 5) + '" y="' + (l.y + 11) + '">' + (l.ruin.h ? 'being fixed' : T.ei[l.ruin.ev] && T.ei[l.ruin.ev].k === 'tornado' ? 'storm wreck' : 'burned out') + '</text></g>'; return; }
      if (l.k === 'lot') { g += '<rect x="' + l.x + '" y="' + l.y + '" width="' + l.w + '" height="' + l.h + '" rx="8" fill="none" stroke="var(--ring)" stroke-dasharray="3 4"/>'; return; }
      let fill = 'var(--chip)', stroke = 'var(--chipb)', dash = '', op = 1, dark = false, wd = 1.3;
      if (l.k === 'home') { if (!l.hh.length) { fill = 'none'; dash = '4 3'; op = l.ab ? 0.5 : 0.9; } else if (stc) { stroke = stc(ST.storeOf(T, T.H[l.hh[0]], V.mst)); wd = 3; } }
      else if (l.k === 'park') { fill = 'rgba(95,212,176,.10)'; stroke = 'rgba(95,212,176,.4)'; }
      else if (l.k === 'cemetery') { fill = 'rgba(201,182,255,.08)'; stroke = 'rgba(201,182,255,.35)'; }
      else if (closed) { fill = 'none'; dash = '4 3'; stroke = 'var(--dash)'; }
      else if (civic) { fill = 'var(--dock)'; stroke = 'rgba(127,178,255,.55)'; }
      else if (l.biz) { fill = 'var(--dock)'; stroke = 'var(--acc)'; if (ST.hasHours(l) && !ST.Z.openAt(l, now.hour, ST.ymd(now.day).dow, now.day)) { fill = '#040A07'; stroke = 'rgba(185,199,190,.32)'; op = Math.min(op, 0.55); dark = true; darkN++; } if (stc && RS.indexOf(l) >= 0) { stroke = stc(l.i); wd = 3; } } // (shut at this hour: no lights on, S14-A, D67)
      g += '<g data-act="place" data-arg="' + l.i + '" role="button" aria-label="' + esc(ST.plName(l)) + '"><rect pointer-events="all" x="' + l.x + '" y="' + l.y + '" width="' + l.w + '" height="' + l.h + '" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + wd + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' opacity="' + op + '"/>';
      const nm = l.k === 'home' ? (l.hh.length ? ST.hhName(T.H[l.hh[0]]) : l.ab ? '' : 'empty') : ST.plName(l).replace(/^The /, '').replace(T.name + ' ', '');
      const words = nm.split(' '), l1 = words.length > 2 && l.w < 90 ? words.slice(0, Math.ceil(words.length / 2)).join(' ') : words.length === 2 && nm.length > 11 && l.w < 90 ? words[0] : nm, l2 = l1 === nm ? '' : nm.slice(l1.length + 1);
      g += '<text x="' + (l.x + 5) + '" y="' + (l.y + 11) + '"' + (closed || dark || (l.k === 'home' && !l.hh.length) ? ' style="fill:var(--muted)"' : l.biz && !civic ? ' style="fill:var(--acctext)"' : '') + '>' + esc(l1.slice(0, l.w > 60 ? 22 : 10)) + '</text>' + (l2 ? '<text x="' + (l.x + 5) + '" y="' + (l.y + 20) + '"' + (l.biz && !civic && !closed && !dark ? ' style="fill:var(--acctext)"' : '') + '>' + esc(l2.slice(0, l.w > 60 ? 22 : 10)) + '</text>' : '') + (closed ? '<text x="' + (l.x + 5) + '" y="' + (l.y + l.h - 6) + '" style="fill:var(--muted)">closed</text>' : '');
      let shown = ids.map(P).filter((p) => (f === 'follow' ? T.follow.indexOf(p.id) >= 0 : f === 'trouble' ? trouble(p) : true));
      if (shown.length && !closed) {
        g += '<text class="cnt" x="' + (l.x + 5) + '" y="' + (l.y + l.h - 5) + '">' + shown.length + '</text>';
        shown.slice(0, l.w > 60 ? 10 : 4).forEach((p, i) => { g += '<circle cx="' + (l.x + l.w - 7 - i * 8) + '" cy="' + (l.y + l.h - 8) + '" r="' + (f === 'follow' ? 3.6 : 2.8) + '" fill="' + (f === 'follow' ? 'var(--acc)' : trouble(p) ? 'var(--work)' : 'var(--soft)') + '"/>'; });
      }
      // A small sign on a post in the yard (S4-C, R17): a retiree's side shop.
      if (l.side) g += '<g class="sidesign" aria-hidden="true"><rect x="' + (l.x + l.w - 16) + '" y="' + (l.y + 13) + '" width="11" height="7" rx="1" fill="var(--gold)"/><rect x="' + (l.x + l.w - 11) + '" y="' + (l.y + 20) + '" width="1.4" height="6" fill="var(--gold)"/></g>';
      // What the house shows the street, and its smoke in the cold months (S15-C, D84).
      if (l.k === 'home' && UI.yardProps) g += UI.chimney(l, now) + UI.yardProps(l, now);
      g += '</g>';
    });
    // In the small hours a lit window on a house where someone is up (S4-B, D2: a baby, grief, a lot on their mind).
    const lit = UI.litHomes(now);
    Object.keys(lit).forEach((k) => { const l = T.L[+k]; if (l) g += '<rect class="lit" x="' + (l.x + l.w - 13) + '" y="' + Math.round(l.y + l.h / 2 - 5) + '" width="8" height="8" rx="1.5" fill="#E7C47F"/>'; });
    // The picket line at the mill gate (S9-C, R54), from seven to three: one mark for each, signs for some.
    const pkt = Object.keys(snap.where).filter((id) => snap.where[id].act === 'on the picket line'), ml = T.L[T.millId];
    if (pkt.length && ml) { const n = Math.min(16, pkt.length), x0 = ml.x + ml.w / 2 - n * 5; g += '<g class="picket" aria-hidden="true">'; for (let i = 0; i < n; i++) { const x = Math.round(x0 + i * 10), y = Math.round(ml.y + ml.h + 6 + ST.hash(now.day, i, 54) * 3); g += (i % 3 === 1 ? '<rect x="' + (x - 3.5) + '" y="' + (y - 13) + '" width="7" height="5" rx="1" fill="#F2EBD6"/><rect x="' + (x - 0.5) + '" y="' + (y - 8) + '" width="1" height="6" fill="#F2EBD6"/>' : '') + '<circle cx="' + x + '" cy="' + y + '" r="2.8" fill="#F2EBD6"/>'; } g += '</g>'; }
    // Friday nights (S8-B, R39): the older teens' cars going up and down Main.
    const cars = Object.keys(snap.where).filter((id) => snap.where[id].act === 'cruising Main'), mainY = S.h.find((s) => s[1] === 'Main St')[0];
    if (cars.length) { const nC = Math.min(8, Math.ceil(cars.length / 2)); g += '<g class="cruise" aria-hidden="true">'; for (let i = 0; i < nC; i++) { const r = i % 2, x = Math.round(230 + i * 58 + ST.hash(now.day, i, 8) * 30), y = mainY + (r ? 1 : -5), k = ['#C9546B', '#7FB2FF', '#E7C47F', '#B9C7BE'][i % 4]; g += '<rect x="' + x + '" y="' + y + '" width="11" height="5" rx="2" fill="' + k + '"/><rect x="' + (r ? x - 3 : x + 11) + '" y="' + (y + 1) + '" width="3" height="3" rx="1" fill="#FFF1B8"/>'; } g += '</g>'; }
    // The night of a search (S8-C, R44): a line of flashlights across the field, one for each who went, up to forty.
    const sr = T.search && T.search.d === now.day && now.hour >= T.search.h0 && now.hour < T.search.h1 ? T.L[T.search.pl] : null;
    if (sr) { const n = Math.min(40, T.search.who.length), per = Math.max(6, Math.floor((sr.w + 40) / 8)); g += '<g class="searchline" aria-hidden="true">'; for (let i = 0; i < n; i++) g += '<circle cx="' + (sr.x - 18 + (i % per) * 8) + '" cy="' + Math.round(sr.y + sr.h * 0.35 + Math.floor(i / per) * 9 + ST.hash(now.day, i, 44) * 3) + '" r="2.6" fill="#FFF1B8"/>'; g += '</g>'; }
    // (S11-A, R79) What people call a bad spot, and what a sign says, in small slanted letters.
    ST.W.mapNames().forEach((n) => { g += '<g data-act="event" data-arg="' + n.ev + '" role="button" aria-label="' + esc(n.t) + '"><rect pointer-events="all" x="' + (n.x - 48) + '" y="' + (n.y - 12) + '" width="96" height="18" fill="none"/><text class="nick" x="' + n.x + '" y="' + n.y + '" text-anchor="middle">' + esc(n.t) + '</text></g>'; });
    // "Show on the map" and a tap on the whole-town map ring the place, with the person's name over it.
    // A person is followed as they move about; once they can't be seen on the map, only the place they were is ringed.
    const mw = V.mhi && V.mhi.id != null ? snap.where[V.mhi.id] : null, mon = mw && mw.pl >= 0 && T.L[mw.pl];
    const hi = V.mhi && (mon || T.L[V.mhi.i]);
    if (hi) {
      g += '<rect class="mhi" x="' + (hi.x - 5) + '" y="' + (hi.y - 5) + '" width="' + (hi.w + 10) + '" height="' + (hi.h + 10) + '" rx="12" fill="none" stroke="var(--acc)" stroke-width="2.5"/>';
      if (V.mhi.who && (V.mhi.id == null || mon)) { const tw = V.mhi.who.length * 6.5 + 16, cx = hi.x + hi.w / 2; g += '<rect x="' + (cx - tw / 2) + '" y="' + (hi.y - 27) + '" width="' + tw + '" height="18" rx="9" fill="var(--acc)"/><text class="mhit" x="' + cx + '" y="' + (hi.y - 14.5) + '" text-anchor="middle">' + esc(V.mhi.who) + '</text>'; }
    }
    const away = Object.keys(snap.where).filter((id) => snap.where[id].pl === -2).length, c = ST.ymd(now.day);
    // Dogs on their walk, over the people at the park (S13-C, D46). They stand too close together for a finger, so a tap
    // on any of them opens the park's card, which lists them (UI.dogsOut).
    const dogs = ST.W && ST.W.walkers ? ST.W.walkers(now, snap).filter((x) => f !== 'trouble' && (f !== 'follow' || T.follow.indexOf(x.p.id) >= 0 || (T.fa || []).indexOf(x.a.i) >= 0)) : [], dn = {};
    dogs.forEach((x) => { const l = T.L[x.pl], i = dn[x.pl] = (dn[x.pl] || 0) + 1; if (i > 8) return; const cx = l.x + l.w - 9 - (i - 1) * 12, cy = l.y + l.h - 20; g += '<g class="dogdot" data-act="place" data-arg="' + l.i + '" role="button" aria-label="' + esc(x.a.n + ', on a walk with ' + x.p.fn) + '"><circle cx="' + cx + '" cy="' + cy + '" r="14" fill="transparent"/><path d="M' + (cx - 4) + ' ' + (cy + 3) + 'v-5l-1 -2 2 .6h5l1.6 -1.6 1.8 1.6v1.6l-2 .8v4h-1.4v-2.4h-3.4v2.4z" fill="#D9A05B"/></g>'; });
    let h = '<div class="mapwrap" id="mapwrap" data-drag><svg' + (z < 1 ? ' class="zoomed"' : '') + ' width="' + Math.round(MW * z) + '" height="' + Math.round(1080 * z) + '" viewBox="0 -150 ' + MW + ' 1080" role="img" aria-label="Map of ' + esc(T.name) + '">' + g + '</svg></div>';
    h += '<div class="maptop">' + head('<span id="clock">' + A.mapLine(now) + '</span>', 'Where everyone is', btn('mz', null, 'rb' + (z < 1 ? ' on' : ''), svg('zoom', 20), 'Whole town')) + '<div class="fchips scrollx">' + [['all', 'Everyone'], ['follow', 'Your people'], ['trouble', 'Having a hard time']].map((x) => btn('mf', x[0], 'fchip' + (f === x[0] ? ' on' : ''), x[1])).join('') + '</div></div>';
    h += '<div class="maplegend">' + (stc ? RS.slice(0, 4).map((x) => '<span><i style="background:' + stc(x.i) + '"></i>' + esc('Shops at ' + ST.plName(x)) + '</span>').join('') + (T.H.some((q) => !q.gone && q.m.length && ST.storeOf(T, q, V.mst) === -1) ? '<span><i style="background:' + stc(-1) + '"></i>Shops in Milford</span>' : '') + btn('mstore', '', 'legbtn', 'Turn the store colors off') : '') + (pkt.length ? btn('showmap', T.millId, 'legbtn', '<i class="sgn"></i>The picket line at the mill', 'Show the picket line on the map') : '') + (sr ? '<span><i style="background:#FFF1B8"></i>Out searching for ' + esc(P(T.search.p) ? P(T.search.p).fn : 'someone') + '</span>' : '') + (Object.keys(lit).length ? '<span><i style="background:var(--gold)"></i>A light on: someone is up</span>' : '') + (cars.length ? '<span><i style="background:#C9546B"></i>Teens cruising Main St</span>' : '') + (dogs.length ? '<span><i style="background:#D9A05B"></i>Out with the dog</span>' : '') + (darkN ? '<span><i class="dksh"></i>A dark shop is shut at this hour</span>' : '') + '<span><i style="background:var(--soft)"></i>Going about their day</span><span><i style="background:var(--work)"></i>Having a hard time</span>' + (away ? '<span>' + (away === 1 ? 'One person is' : away + ' people are') + ' at work out of town</span>' : '') + (z < 1 ? '<span>Tap a block to zoom in there.</span>' : '') + '</div>';
    return h;
  };

  // ---------- A place ----------
  function line(vals, col) {
    if (vals.length < 2) return '';
    const mn = Math.min.apply(null, vals.concat([0])), mx = Math.max.apply(null, vals.concat([1])), W = 326, H = 80;
    const pts = vals.map((v, i) => (i / (vals.length - 1) * W).toFixed(1) + ',' + (H - (v - mn) / (mx - mn || 1) * H).toFixed(1)).join(' ');
    const zero = H - (0 - mn) / (mx - mn || 1) * H;
    return '<svg class="chart" viewBox="0 -5 326 90" preserveAspectRatio="none" role="img" aria-label="Chart"><line x1="0" x2="326" y1="' + zero.toFixed(1) + '" y2="' + zero.toFixed(1) + '" stroke="var(--dash)" stroke-dasharray="3 4"/><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  }
  // The parts of a place's page a shop's own tabs use too (UI.shop, screens4.js, S14-C, D61).
  const PL = UI.PL = {
    now: (A, l) => {
      const now = A.now(), snap = ST.snapshot(now), ids = (snap.at[l.i] || []).map(P), b = l.biz, talkers = ids.filter((p) => ST.age(p, now.day) >= 5 && snap.where[p.id].act !== 'asleep');
      let h = shead('Here now · ' + ids.length);
      h += ids.length ? '<div class="list">' + ids.slice(0, lim(A, 10)).map((p) => prow(p, ST.nowLine(p, snap.where[p.id]))).join('') + '</div>' + moreBtn(A, ids.length, 10, 'people') : '<div class="note">' + (b && b.closed ? 'Closed. Nobody has been inside in a while.' : 'Nobody here right now.') + '</div>';
      if (talkers.length >= 2) h += btn('listenpl', l.i, 'wide solid', svg('ear', 20) + 'Listen in') + UI.pickTwo(A, l, talkers);
      h += UI.talkedHere(A, l);
      h += UI.talkedAbout(A, l);
      if (UI.catsOut) h += UI.dogsOut(now, snap, l, 12) + UI.catsOut(A, l);
      return h;
    },
    regulars: (A, l, road) => { // road: only the ones from the road
      const T = ST.T; let h = '';
      // Regulars (S1-B): who usually turns up here, and since when.
      { const rf = ST.roadFolk(l); if (rf.length) h += shead(l.k === 'diner' ? 'Regulars from the road' : 'From the road') + '<div class="list boxed">' + rf.map((x) => ST.LOOK.row({ act: T.ei[x.ev] ? 'event' : 'place', arg: T.ei[x.ev] ? x.ev : l.i, icon: 'people', title: esc(x.t), sub: esc(x.sub) })).join('') + '</div>'; } // (S10-C, R77)
      if (!road && ST.W && ST.W.regulars) { const rg = ST.W.regulars(l); if (rg.length) h += shead('Regulars · ' + rg.length) + '<div class="list">' + rg.slice(0, lim(A, 12)).map((x) => prow(x.p, x.when + ', since ' + x.since)).join('') + '</div>' + moreBtn(A, rg.length, 12, 'people'); }
      return h;
    },
    business: (A, l) => {
      const T = ST.T, b = l.biz, owner = l.own >= 0 ? P(l.own) : null;
      let h = shead(l.k === 'mill' ? 'The mill' : 'The business');
      let c = '<div class="card"><div class="ctitle">' + (b.closed ? 'Closed ' + ST.year(b.closed) : l.k === 'mill' ? (b.stk ? 'On strike' : b.ord > 105 ? 'Running flat out' : b.ord > 85 ? 'Steady' : b.ord > 68 ? 'Slow' : 'Barely running') : b.cash < 0 ? 'In the red' : b.red >= 3 ? 'Not much of a living in it lately' : b.cash > 12000 ? 'Doing well' : 'Getting by') + '</div>';
      if (!b.closed) { c += line(b.hist, 'var(--acc)') + '<div class="axis hint" style="display:flex;justify-content:space-between;padding:0"><span>' + (b.hist.length ? (b.hist.length < 24 ? b.hist.length + (b.hist.length === 1 ? ' month ago' : ' months ago') : Math.round(b.hist.length / 12) + ' years ago') : '') + '</span><span>' + (l.k === 'mill' ? 'orders' : 'cash on hand') + '</span><span>now</span></div>'; c += l.k === 'mill' ? kv('Orders', Math.round(b.ord) + '% of normal') : kv('Cash on hand', money(Math.round(b.cash))) + kv('Reputation for quality', Math.round(b.q) + ' out of 100'); }
      c += kv('Owner', owner ? linked(LINK.p(owner.id)) : b.closed ? 'Nobody' : 'An outside company') + kv('Working here', b.staff.length + (b.staff.length === 1 ? ' person' : ' people') + (b.stk ? ', ' + ST.strikers(T).length + ' of them out on strike' : !b.closed && b.cap > b.staff.length ? ', hiring ' + (b.cap - b.staff.length) + ' more' : '')) + kv('Open since', ST.year(b.open)) + (l.was.length ? kv('Used to be', esc(l.was.filter((x, i, a) => a.indexOf(x) === i && x !== l.n).slice(-3).join(', ')) || 'Always this') : '') + '</div>';
      return h + c;
    },
    wall: (l) => {
      const T = ST.T; let h = '';
      // The bucks on the wall (S5-C, R61): "Earl’s 10-point, 1998", the newest first.
      { const w = ST.photosAt(T, 'l' + l.i); if (w.length || (l.wall && l.wall.length)) h += shead('On the wall') + (w.length ? UI.photoRow(w) : ''); } // (S11-C, R81: the pictures first)
      if (l.wall && l.wall.length) h += '<div class="list">' + l.wall.slice().reverse().map((w) => { const q = P(w[0]), t = (q ? q.fn + '’s ' : 'A ') + w[1] + '-point, ' + w[2]; return w[3] > 0 && T.ei[w[3]] ? btn('event', w[3], 'kv', '<span>' + esc(t) + '</span><b></b>', t) : kv(esc(t), ''); }).join('') + '</div>';
      return h;
    },
    staff: (A, l) => {
      const b = l.biz; let h = '';
      if (b.staff.length) h += shead('Staff') + '<div class="list">' + b.staff.map(P).sort((x, y) => x.job.since - y.job.since).slice(0, lim(A, 30)).map((p) => { const tr = ST.trained ? ST.trained(p) : 0; return prow(p, p.job.role.replace(/^./, (c2) => c2.toUpperCase()) + ' since ' + ST.year(p.job.since) + (tr ? ' · has trained ' + tr : '')); }).join('') + '</div>' + moreBtn(A, b.staff.length, 30, 'people');
      return h;
    },
    happened: (A, l) => {
      const T = ST.T, now = A.now(); let h = '';
      const all = T.E.filter((e) => e.p === l.i && e.m >= 2 && ST.visible(e, now)), hcap = lim(A, 14), evs = all.slice(-hcap).reverse();
      if (evs.length) h += shead('What happened here · ' + all.length) + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>' + moreBtn(A, all.length, 14);
      return h;
    }
  };
  UI.place = (A) => {
    const T = ST.T, now = A.now(), l = T.L[+A.V.arg]; if (!l) return head('Map', 'Nowhere', null, true);
    if (UI.shop && ST.hasHours && l.biz && !l.biz.closed && !l.biz.pub && ST.D.HOURS[l.k]) return UI.shop(A, l); // an open shop has tabs of its own (S14-C, D61)
    const b = l.biz;
    const nm = ST.plName(l);
    let h = head(ST.plKind(l) + ' · ' + esc(l.st), nm.replace(/^./, (c) => c.toUpperCase()), btn('showmap', l.i, 'rb', svg('map', 20), 'Show on the map'), true, nm.length > 16) + (UI.folShop ? UI.folShop(l) : '');
    if (l.ruin) h += '<div class="card"><div class="ctext">' + esc(ST.ruinLine(l)) + '</div></div>';
    // Next door (S1-A): the families on either side and across the block.
    if (l.k === 'bank' && ST.W && ST.W.bankLine) { const bl = ST.W.bankLine(LINK); if (bl) h += '<div class="card"><div class="ctext">' + linked(bl) + '</div></div>'; }
    if (ST.W && (l.k === 'home' || l.k === 'apts' || l.k === 'trailer' || l.k === 'farm')) { const nd = ST.W.nextDoorLine(l, true); if (nd) h += '<div class="card"><div class="ctext">' + linked(nd) + '</div></div>'; }
    if (ST.W && ST.W.lightsOut) l.hh.forEach((i) => { const t = ST.W.lightsOut(T.H[i]); if (t) h += '<div class="card"><div class="ctext">' + esc((l.hh.length > 1 ? 'The ' + ST.plural(ST.hhName(T.H[i])) + ': ' : '') + t) + '</div></div>'; });
    h += PL.now(A, l) + PL.regulars(A, l);
    // Its books (S1.5-B, D111): this year so far, from the place's own daybook, and last year beside it. Shown above the
    // staff lists, so it is not lost under a long list (the mill). A shop writes up its month on one day of the month, so
    // early in January there may be nothing in yet: then it says so. The bank's own money is not in its books, only the
    // town's pay for its staff, which reads oddly: it shows only its visits.
    let books = '';
    if (b && !b.closed && D.BOOKS[l.k] && UI.booksCard) books = UI.booksCard(A, l); // (a shop's own books, S14-A, D60, screens4.js)
    else if (b && !b.closed && l.db && ST.dbYear) {
      const y = ST.ymd(now.day).y, r = ST.dbYear(l, y), r0 = ST.dbYear(l, y - 1);
      if (r || r0) {
        const x = r || { v: 0, i: 0, o: 0 }, pub = b.pub && l.k !== 'hall', bank = l.k === 'bank', vis = x.v > 0 || (r0 && r0.v > 0); // (a school's pupils are not regulars: no row of nothing)
        const has = x.i > 0 || x.o > 0, nst = b.staff.length + (b.staff.length === 1 ? ' person' : ' people'), own = l.gr === 1 || l.k === 'paper', by = l.k === 'paper' ? 'its readers' : 'its members', paid = (n) => money(n, now.day) + ' paid by ' + (own ? by : 'the town'); // (S11-B: the Ledger's two are paid by its readers)
        let rows = '';
        if (!bank) rows += !has ? '<p class="hint" style="padding:0">No money in its books yet this year.</p>' : pub ? kv(own ? 'Paid by ' + by : 'Paid by the town', money(x.o, now.day) + ' · ' + nst) : l.k === 'hall' ? kv('Taxes in', money(x.i, now.day)) + kv('The town hall and its staff', money(x.o, now.day)) + kv('Staff at the school, police and the rest', money(ST.W.townPay(y), now.day)) : kv('Money in', money(x.i, now.day)) + kv('Money out', money(x.o, now.day));
        if (vis) rows += kv('Regular visits', ST.num(x.v));
        const last = r0 && ((!bank && l.k !== 'hall') || r0.v > 0) ? '<p class="hint" style="padding:0">Last year: ' + [bank || l.k === 'hall' ? '' : pub ? paid(r0.o) : money(r0.i, now.day) + ' in, ' + money(r0.o, now.day) + ' out', vis ? ST.num(r0.v) + ' regular visits' : ''].filter((t) => t).join(', ') + '.</p>' : '';
        if (rows || last) books = shead('This year') + '<div class="card">' + rows + last
          + '<p class="hint" style="padding:0">From its books.' + (vis ? ' Regular visits count the people who usually come by, week by week.' : '') + (pub && !bank && !own ? ' The town pays the same for each person on its staff.' : '') + '</p></div>';
      }
    }
    if (UI.fromCard) h += UI.fromCard(A, l); // where it comes from, and who buys here (S14-B: a farm that sells in town)
    if (b && !b.pub) {
      h += PL.business(A, l) + books + PL.wall(l);
      if (UI.lateCard && (l.k === 'mill' || l.k === 'farm')) h += UI.lateCard(A, l); if (l.k === 'mill') h += (UI.millCard ? UI.millCard(A) : '') + UI.unionCard(A, l); // (paychecks a week late, S20-A)
      h += PL.staff(A, l);
    } else if (b && b.pub) {
      const staff = b.staff.map(P);
      if (l.k === 'hall') {
        const cn = T.council, mayor = cn.mayor >= 0 ? P(cn.mayor) : null;
        h += shead('Council');
        h += '<div class="list">' + cn.seats.map(P).map((p) => prow(p, (p === mayor ? 'Mayor · ' : 'Council · ') + ST.jobLine(p))).join('') + '</div>';
        h += shead('On the table');
        h += cn.issues.length ? '<div class="card">' + cn.issues.map((i) => { const k = ST.issueW(i).replace(/^./, (c) => c.toUpperCase()), v = i.tries ? 'Failed ' + i.tries + (i.tries === 1 ? ' time' : ' times') : 'Not voted on yet'; const inc = i.inc && i.ev > 0 && T.ei[i.ev] ? T.ei[i.ev] : null, fam = inc && i.fam ? i.fam.map((x) => (x >= 0 && T.H[x] && !T.H[x].gone ? 'The ' + ST.hhName(T.H[x]) + 's' : '')) : [];
          // (S5-C, R66: an issue an incident brought up says what happened, and the families it set against each other.)
          const why = inc ? btn('event', inc.i, 'kv', '<span>Raised after</span><b>' + esc(ST.W.headline(inc)) + '</b>', k + ': what brought it up') + (fam[0] ? kv('For it', esc(fam[0])) : '') + (fam[1] ? kv('Against it', esc(fam[1])) : '') : ''; // (which family is on which side, S5 review)
          return (i.last > 0 && T.ei[i.last] ? btn('event', i.last, 'kv', '<span>' + k + '</span><b>' + v + '</b>', k + ': the vote that sank it') : i.ev > 0 && T.ei[i.ev] && !inc ? btn('event', i.ev, 'kv', '<span>' + k + '</span><b>' + v + '</b>', k + ': how it came up') : kv(k, v)) + why; }).join('') + '<p class="hint" style="padding:0">The council meets the first Monday of the month at 7.</p></div>' : '<div class="note">Nothing waiting for a vote.</div>';
        if (T.flags.leash || cn.issues.some((i) => i.k === 'leash')) h += UI.bitesCard(A);
        h += UI.officerCard(A);
        h += UI.splitCard(A) + UI.mindsCard(A, ST.openQs ? ST.openQs(T) : [], now.day - 400, now.day) + UI.raceCard(A) + UI.wantedCard(A);
        const done = Object.keys(T.flags).filter((k) => D.ISSUES[k] && T.ei[T.flags[k]]);
        if (done.length) h += shead('In force') + '<div class="chips">' + done.map((k) => btn('event', T.flags[k], 'chip', esc(ST.issueW(Object.assign({}, T.ei[T.flags[k]].x, { k: k })).replace(/^(a|an|the) /, '').replace(/^./, (c) => c.toUpperCase())))).join('') + '</div>';
      } else if (l.k === 'school') {
        const kids = T.live.map(P).filter((p) => p.st === 'student'), y = ST.ymd(now.day).y, t = T.team[y] || T.team[y - 1];
        h += '<div class="card"><div class="ctitle">' + (T.flags.schoolClosed ? 'Closed. Kids ride the bus to Milford.' : kids.length + ' students') + '</div>' + (t ? kv('The team', (T.team[y] ? 'This fall: ' : 'Last fall: ') + t.w + ' and ' + t.l + (t.title ? ', conference champions' : '')) : '') + kv('Titles', Object.keys(T.team).filter((k) => T.team[k].title).join(', ') || 'None yet') + kv('Teaching', Math.round(b.q || 50) + ' out of 100') + '</div>' + (T.flags.schoolClosed ? '' : UI.teamCard(A));
      } else if (l.k === 'church') {
        // Whole families in the pews, and who stopped coming (S9-A, R58).
        const pw = ST.W.pews(l), nf = lim(A, 12);
        h += '<div class="card">' + kv('In the pews most Sundays', pw.n + (pw.n === 1 ? ' person' : ' people')) + kv('Families who belong', pw.mem) + '</div>';
        if (pw.fam.length) h += shead('Sits together') + '<div class="list">' + pw.fam.slice(0, nf).map((f) => btn('hh', f.h.i, 'kv', '<span>The ' + esc(ST.plural(ST.hhName(f.h))) + '</span><b>' + esc(f.m.slice(0, 4).map((p) => p.fn).join(', ')) + (f.m.length > 4 ? ' +' + (f.m.length - 4) : '') + '</b>')).join('') + '</div>' + moreBtn(A, pw.fam.length, 12, 'families');
        if (pw.stop.length) h += shead('Stopped coming') + '<div class="list wrapsub">' + pw.stop.slice(0, 8).map((s) => prow(s.p, (s.wk >= 104 ? 'Not in years' : s.wk >= 52 ? 'Not in over a year' : 'Not in ' + Math.round(s.wk / 4.3) + ' months') + (s.why ? ': ' + s.why : ''), s.s ? '<span class="tag sec">Only you know</span>' : '')).join('') + '</div>';
      }
      else if (l.k === 'clinic') { const ill = T.live.map(P).filter((p) => p.ill); h += '<div class="card"><div class="ctitle">' + (T.flags.docTue ? 'A doctor on Tuesdays' : staff.some((p) => p.job.role === 'doctor') ? 'A doctor in town' : 'No doctor right now') + '</div>' + kv('Seriously ill', ill.length ? ill.map((p) => linked(LINK.p(p.id))).join(', ') : 'Nobody') + '</div>'; }
      if (l.k === 'paper' || l.ppr) h += UI.paperCard(A, l);
      h += books;
      if (staff.length) h += shead('Works here') + '<div class="list">' + staff.map((p) => { const tr = ST.trained ? ST.trained(p) : 0; return prow(p, p.job.role.replace(/^./, (c2) => c2.toUpperCase()) + ' since ' + ST.year(p.job.since) + (tr ? ' · has trained ' + tr : '')); }).join('') + '</div>';
    }
    if (l.hh.length) { h += shead(l.k === 'home' || l.k === 'farm' ? 'Lives here' : 'Households · ' + l.hh.length + (l.cap ? ' of ' + l.cap : '')); h += '<div class="rows" style="display:flex;flex-direction:column;gap:8px">' + l.hh.map((i) => T.H[i]).map((x) => btn('hh', x.i, 'arow', '<span class="av">' + svg('home', 20) + '</span><span class="pb"><span class="pn">The ' + esc(ST.hhName(x)) + ' household</span><span class="sub1">' + x.m.map((id) => esc(P(id).fn)).join(', ') + (ST.W && ST.W.sendsHome(x) ? ' · ' + esc(ST.W.sendsHome(x)) : '') + '</span></span>' + svg('chev', 18))).join('') + '</div>'; }
    // A sign in the yard (S4-C, R17): a retiree's side shop.
    const ss = ST.W && ST.W.sideShop ? ST.W.sideShop(l) : null;
    if (ss) h += shead('A sign in the yard') + '<div class="list">' + (ss.ev > 0 && T.ei[ss.ev] ? btn('event', ss.ev, 'kv', '<span>' + esc(ss.t) + '</span><b>' + esc(ss.sub) + '</b>') : '<div class="kv"><span>' + esc(ss.t) + '</span><b>' + esc(ss.sub) + '</b></div>') + '</div>';
    // What it cost and is worth, and whose it is (S3-B, R47, R48).
    const ho = l.k === 'home' && ST.W && ST.W.houseOwner ? ST.W.houseOwner(l) : null, deal = ho ? ST.W.houseDeal(l) : null;
    if (l.k === 'home') h += '<div class="card">' + (deal ? '<div class="ctext">' + esc(deal.line) + '</div>' : '') + (ho ? kv(ho.k, ho.who >= 0 ? btn('person', ho.who, 'nm', esc(ho.text)) : esc(ho.text)) : '') + (l.pt ? '' : kv('Built', l.b ? ST.year(l.b) : 'Unknown')) + (ST.W && ST.W.houseFamilies ? '' : kv('Families who’ve lived here', esc(l.was.filter((x, i, a) => a.indexOf(x) === i).join(', ')) || 'None yet')) + (l.hh.length ? '' : l.hold ? kv('Standing empty', 'while the ' + esc(P(l.hold.o) ? P(l.hold.o).ln : '') + ' children argue over it') : l.sold && !l.ab ? kv('Sold in', ST.year(l.sold) + ', nobody living there yet') : l.sale && !l.ab ? kv('For sale since', ST.year(l.sale)) : kv('Standing empty since', l.v ? ST.year(l.v) : '')) + '</div>';
    h += UI.streetCard ? UI.streetCard(A, l) : ''; // (S15-C, D83, D84)
    h += UI.houseCard ? UI.houseCard(A, l) : '';
    h += UI.gardenCard ? UI.gardenCard(A, l) : ''; // (S21-B, D94)
    // This house (S3-C, R50, R51): how it is holding up, what it has been through, and who lived here, with the years.
    if (l.k === 'home' && ST.W && ST.W.houseFamilies) {
      const mk = ST.W.houseMarks(l), fam = ST.W.houseFamilies(l);
      let c = l.cd != null ? kv('Condition', (l.cd > 75 ? 'Well kept' : l.cd > 50 ? 'Lived in' : l.cd >= 35 ? 'Showing its age' : '<span class="tag role" style="margin-left:0">Needs work</span>')) : '';
      const fln = ST.W.floodLine(l); if (fln) c += '<div class="krow">' + btn('event', fln.ev, 'nm', esc(fln.t)) + '</div>'; // (S10-A, R72)
      c += mk.map((m) => '<div class="krow">' + (m.ev > 0 ? btn('event', m.ev, 'nm', esc(m.t)) : esc(m.t)) + (m.s ? ' <span class="tag sec">Only you know</span>' : '') + '</div>').join('');
      c += ST.W.yardGraves(l).map((t) => '<div class="krow">' + esc(t) + '</div>').join(''); // (S13-A, D51)
      // Who can see whose porch (S6-B, D85), and a hedge put up after a fight.
      const wn = ST.W.window ? ST.W.window(l) : null;
      if (wn) { c += '<div class="krow">' + esc(wn.see) + '</div>'; c += wn.hedges.map((x) => '<div class="krow">' + (x.ev > 0 && T.ei[x.ev] ? btn('event', x.ev, 'nm', esc(x.t)) : esc(x.t)) + '</div>').join(''); }
      c += '<div class="krow"><span class="lbl">Families who’ve lived here</span> ' + (fam.length ? fam.map((f) => esc(f.t)).join('; ') : 'None yet') + '</div>';
      h += shead('This house') + '<div class="card">' + c + '</div>';
    }
    if (l.k === 'cemetery') { const all0 = T.P.filter((p) => p.d && p.bur).sort((x, y) => y.d - x.d), lost = all0.filter((p) => /^Nobody comes/.test(ST.W.graveLine(p))), gf = A.V.gf === 'lost' && lost.length ? 'lost' : 'all', dead = gf === 'lost' ? lost : all0; h += shead('Buried here · ' + ST.num(all0.length)); if (lost.length) h += ST.LOOK.chips([['all', 'Everyone'], ['lost', 'Nobody comes', lost.length]], gf, 'gravef'); const cap = lim(A, 80); h += '<div class="list wrapsub">' + dead.slice(0, cap).map((p) => prow(p, (ST.age(p, T.day) < 1 ? 'Lived ' + ST.babyLived(p) + ', ' + ST.year(p.d) : ST.year(p.b) + ' to ' + ST.year(p.d)) + ' · ' + (p.cz || '').replace('their', ST.pro(p, 'his')) + (ST.W.graveLine(p) ? ' · ' + ST.W.graveLine(p) : ''))).join('') + '</div>' + moreBtn(A, dead.length, 80, 'graves'); }
    if (l.k !== 'hall') h += UI.wantedCard(A, l.i);
    if (!b || b.pub) h += UI.photoWall(A, ['l' + l.i].concat(l.hh.map((i) => 'h' + i))); // (S11-C, R81; a house shows its family's wall too)
    h += UI.placeMore(A, l);
    h += PL.happened(A, l);
    if (l.k !== 'cemetery' && l.k !== 'park') h += btn('history', l.i, 'wide', svg('clock', 20) + 'The whole story of this place');
    return h;
  };

  // ---------- Listening in ----------
  const secret = '<span class="tag sec">Only you know</span>';
  // "Stepmother to Grant", "Knows Daniel"
  // The label is y's to x; the ones about a feeling are x's own ("Ann can’t stand him").
  const TIEW = { Knows: 'Knows {0}', Friendly: 'Friendly with {0}', Feud: 'In a feud with {0}', 'Can’t stand': '{0} can’t stand {1}', Dislikes: '{0} doesn’t like {1}', Crush: '{0} has a crush on {1}', Affair: 'Affair with {0}', 'Secret romance': 'Secret romance with {0}' };
  const tieTo = UI.tieTo = (x, y) => { const l = ST.relLabel(x, y), n = x.fn === y.fn ? ST.full(x) : x.fn; if (TIEW[l]) return TIEW[l].replace('{0}', n).replace('{1}', ST.pro(y, 'him')); const m = /^(.*?)(, separated| \(by blood\))$/.exec(l); return m ? m[1] + ' to ' + n + (m[2] === ', separated' ? m[2] : ', by blood') : l + ' to ' + n; };
  // "Ann and Bob", or both whole names when the first is the same (a father and his son).
  const two = (a, b) => { const f = b && a.fn === b.fn ? ST.full : (p) => p.fn; return f(a) + (b ? ' and ' + f(b) : ''); };
  UI.talk = (A) => {
    const T = ST.T, now = A.now(), V = A.V, t = V.talk; if (!t) return head('Listening in', 'Nobody talking', null, true);
    // A talk that really happened (S12-A, D25): one opened from a page (t.rec), else what these two said to each other
    // today, latest first; past those (or when nothing was said that is on record) a talk where no news passes.
    const Z = ST.Z, recs = t.rec ? [Z.tkFind(T, t.rec)].filter(Boolean) : Z.talksBy(T, t.a, t.b, now), rec = recs[t.rec ? 0 : t.n], done = rec ? Z.talk(T, rec, now) : null;
    if (t.rec && !rec) return head('Listening in', 'A talk long over', null, true) + '<div class="note">The town remembers its last few days of talk. This one has been forgotten.</div>';
    const a = done ? done.a : P(t.a), b = done ? done.b : P(t.b), at = done ? done.pl : t.pl, pl = at >= 0 ? T.L[at] : null, conv = done || ST.talk(a, b, now, t.n - recs.length, { small: 1 });
    let h = head('Listening in · ' + esc(pl ? ST.plName(pl) : 'Around town'), done && done.group ? ST.groupName(done.group) : two(a, b), null, true, true);
    if (b) h += '<div class="chips">' + pchip(a, tieTo(b, a)) + pchip(b, tieTo(a, b)) + (done && done.group ? done.others.filter((p) => p !== b).slice(0, 4).map((p) => pchip(p)).join('') : '') + '</div>';
    h += '<div class="lbl" style="padding:6px 4px 0">' + esc(conv.topic) + (done ? ' · ' + esc(done.when) : '') + '</div>';
    h += '<div class="talk">' + conv.lines.map((l, i) => (l.w < 0 ? '<div class="nar" style="animation-delay:' + i * 0.12 + 's">' + esc(l.t) + '</div>' : '<div class="bub' + (l.w === b.id ? ' b' : '') + '" style="animation-delay:' + i * 0.12 + 's"><small>' + esc(conv.nm ? conv.nm(P(l.w)) : b && a.fn === b.fn ? ST.full(P(l.w)) : P(l.w).fn) + '</small>' + esc(l.t) + '</div>')).join('') + '</div>';
    // What the talk changed: who learned what, and whether they believe it.
    if (done) h += shead('What changed') + '<div class="card">' + done.after.map((x) => '<div class="krow">' + esc(x.t) + (x.sec ? ' ' + secret : '') + '</div>').join('') + '</div>' + (rec[5] === 'news' && T.R[rec[6]] && done.topic !== 'Kept quiet' ? btn('rumor', rec[6], 'wide', svg('ear', 20) + 'How this story spread') : '');
    if (conv.ev > 0 && T.ei[conv.ev]) h += shead('What this is about') + '<div class="card tight">' + erow(T.ei[conv.ev], now, true) + '</div>';
    if (!t.rec) h += '<div class="two">' + btn('talknext', 'same', 'wide', 'Keep listening') + btn('talknext', 'other', 'wide', 'Someone else') + '</div>';
    return h;
  };
  // A talk as a row: who with, when, what about. meId: left out of the names (on their own page).
  const talkRow = (T, r, now, meId) => {
    const Z = ST.Z, g = r[4] < 0 ? T.G[r[9]] : null, fl = (id) => (P(id) ? ST.full(P(id)) : 'someone');
    const who = g ? ST.groupName(g) : meId != null ? fl(r[3] === meId ? r[4] : r[3]) : two(P(r[3]), P(r[4]));
    return ST.LOOK.row({ act: 'talkrec', arg: Z.tkKey(r), icon: 'talk', title: esc(who), sub: esc(Z.tkWhen(r, now).replace(/^./, (c) => c.toUpperCase()) + (meId != null && r[2] >= 0 && T.L[r[2]] ? ', at ' + ST.plWord(T.L[r[2]]) : '') + ', about ' + Z.tkAbout(T, r)) + (r[7] & ST.TKB.priv ? ' ' + secret : '') });
  };
  // On a person's Now tab (S12-A, D25, D31): the last talk or two that was about something, and which friends are waiting
  // to hear how a thing turned out.
  // (Two who met twice in an hour and talked about the same thing are one row.)
  const once = (T, L) => { const had = {}; return L.filter((r) => { const k = [r[0], r[1], r[2], r[4] < 0 ? 'g' + r[9] : Math.min(r[3], r[4]) + ':' + Math.max(r[3], r[4]), ST.Z.tkAbout(T, r)].join('|'); return had[k] ? false : (had[k] = true); }); };
  UI.talkedCard = (A, p) => {
    const T = ST.T, now = A.now(); if (!ST.Z || !T.tk || p.d || p.aw) return ''; let h = '';
    const L = once(T, ST.Z.talksOf(T, p.id, now)); let rs = L.filter((r) => r[5] !== 'small').slice(0, 2); if (!rs.length) rs = L.slice(0, 1);
    if (rs.length) h += shead('Last talked') + '<div class="list boxed">' + rs.map((r) => talkRow(T, r, now, p.id)).join('') + '</div>';
    const W = { ill: 'what the doctor said', job: 'about a job', bank: 'what the bank said', court: 'about court', baby: 'why ' + ST.pro(p, 'he') + ' looks so pale', vote: 'how the union vote went' };
    const q = (p.oq || []).filter((e) => P(e[0]) && ST.here(P(e[0])) && now.day - e[3] <= 120);
    if (q.length) h += shead('Friends waiting to hear') + '<div class="card">' + q.map((e) => '<div class="krow">' + btn('person', e[0], 'nm', esc(ST.full(P(e[0])))) + ' wants to know ' + W[e[1]] + '.' + (e[1] === 'ill' || e[1] === 'baby' ? ' ' + secret : '') + '</div>').join('') + '</div>';
    return h;
  };
  // On a place's page: what was said there today, and two people picked by hand (the Map: tap two faces).
  UI.talkedHere = (A, l) => {
    const T = ST.T, now = A.now(); if (!ST.Z || !T.tk) return ''; const L = once(T, ST.Z.talksAt(T, l.i, now)); if (!L.length) return '';
    return shead('Said here today · ' + L.length) + '<div class="list boxed">' + L.slice(0, lim(A, 5)).map((r) => talkRow(T, r, now)).join('') + '</div>' + moreBtn(A, L.length, 5, 'talks');
  };
  // What the place is talking about this week (S12-B, D32), each with its event, and what it talks about any week.
  UI.talkedAbout = (A, l) => {
    if (!ST.W || !ST.W.placeTalk || !ST.isPublic(l.i) || (l.biz && l.biz.closed)) return ''; const now = A.now(), x = ST.W.placeTalk(l, now.day); if (!x.news.length && !x.ever) return '';
    return shead('Talked about here this week') + (x.news.length ? '<div class="list boxed">' + x.news.map((o) => { const hl = o.is ? ST.T.L.find((y) => y.k === 'hall') : null; return ST.LOOK.row(Object.assign(o.is && hl ? { act: 'place', arg: hl.i } : o.ev >= 0 ? { act: 'event', arg: o.ev } : { chev: false }, { icon: o.is ? 'flag' : 'talk', title: esc(o.t), sub: o.is ? '<span data-future>' + esc(o.race ? 'The town votes in November' : 'The council votes ' + ST.dateStr(o.d, true)) + '</span>' : esc(ST.dateStr(ST.T.ei[o.ev].d, true)) })); }).join('') + '</div>' : '') + (x.ever ? '<div class="note">' + (x.news.length ? 'And, like any week, ' : 'A quiet week. Mostly ') + esc(x.ever) + '.</div>' : '');
  };
  UI.pickTwo = (A, l, ps) => {
    const k = A.V.pick, on = !!k && k.pl === l.i; if (on && k.a >= 0 && !ps.some((p) => p.id === k.a)) k.a = -1; /* (the first one has gone home) */ if (ps.length < 3) return '';
    if (!on) return btn('pickon', l.i, 'wide', svg('people', 20) + 'Pick two to hear');
    return '<div class="lbl" style="padding-top:4px">' + (k.a >= 0 && P(k.a) ? 'Now tap who ' + P(k.a).fn + ' is talking to' : 'Tap two people to hear them') + '</div><div class="chips">' + ps.slice(0, 16).map((p) => btn('pick2', p.id, 'pchip' + (p.id === k.a ? ' on' : ''), av(p, 's') + '<span>' + esc(ST.full(p)) + '</span>')).join('') + '</div>';
  };

  // ---------- The paper ----------
  UI.paper = (A) => {
    const T = ST.T, now = A.now(), V = A.V, r = V.pr || 'week', c = ST.ymd(now.day);
    const issue = Math.floor((now.day - ST.dnum(T.founded, 3, 1)) / 7) + 1;
    let h = '<div class="mast"><div class="eye" style="text-align:center">' + ST.DOW[c.dow] + ' · ' + ST.MON[c.m] + ' ' + c.d + ', ' + c.y + ' · No. ' + ST.num(issue) + '</div><h1>The ' + esc(T.name.split(' ')[0]) + ' Ledger</h1></div>';
    h += '<div class="seg four">' + [['day', 'Today'], ['week', 'Week'], ['year', 'Year'], ['all', 'Archive']].map((x) => btn('pr', x[0], r === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    if (r === 'all') {
      // One pass over the history finds each year's biggest story (the first of the biggest, as before).
      const best = {}; T.E.forEach((e) => { if (e.m < 3) return; const y = ST.year(e.d); if ((!best[y] || e.m > best[y].m) && ST.printable(e)) best[y] = e; });
      h += '<div class="list">' + T.stats.slice().reverse().map((s) => { const top = best[s.y]; return btn('year', s.y, 'story', '<span class="k" style="color:var(--acctext)">' + s.y + ' · ' + s.pop + ' people</span><span class="h">' + esc(top ? ST.headline(top) : 'A quiet year') + '</span>'); }).join('') + '</div>';
      return h;
    }
    const from = now.day - (r === 'day' ? 0 : r === 'week' ? 6 : 364);
    const evs = ST.news(from, now.day, now, r === 'year' ? 3 : 1);
    // A quiet day still has its small doings: the paper runs them as an "Around town" column instead of printing nothing.
    const small = !evs.length ? T.E.filter((e) => e.d >= from && e.d <= now.day && e.k === 'moment' && ST.visible(e, now) && !ST.hushed(e) && !/money|family|love/.test((e.x && e.x.c) || '')).slice(-8).reverse() : [];
    if (!evs.length && small.length) h += '<div class="note">A quiet ' + (r === 'day' ? 'day' : r === 'week' ? 'week' : 'year') + '. No big news, but here is what went on around town.</div>' + shead('Around town') + '<div class="list">' + small.map((e) => erow(e, now, true)).join('') + '</div>';
    else if (!evs.length) h += '<div class="note">No news is good news. Nothing to print ' + (r === 'day' ? 'today' : 'this week') + '.</div>';
    else {
      const top = evs[0];
      h += btn('event', top.i, 'card', '<span class="lbl" style="color:' + catCol(top) + '">Front page · ' + ST.CATS[ST.cat(top)][0] + '</span><span class="ctitle xl">' + esc(ST.headline(top)) + '</span><span class="ctext">' + ST.dateStr(top.d, true) + '. ' + (ST.causes(top).filter((x) => ST.printable(x)).length ? 'It follows this: ' + esc(ST.text(ST.causes(top).filter((x) => ST.printable(x))[0])) + ' ' : '') + (ST.effects(top).filter((x) => ST.printable(x)).length ? 'Since then: ' + esc(ST.text(ST.effects(top).filter((x) => ST.printable(x))[0])) : '') + '</span>');
      h += '<div class="list">' + evs.slice(1, r === 'year' ? 60 : 24).map((e) => btn('event', e.i, 'story', '<span class="k" style="color:' + catCol(e) + '">' + ST.CATS[ST.cat(e)][0] + '</span><span class="h">' + esc(ST.text(e)) + '</span><span class="d">' + when(e, now) + '</span>')).join('') + '</div>';
    }
    if (r !== 'day') { const st = ST.stories(from, now.day, now, r === 'year' ? 4 : 2); if (st.length) h += shead(r === 'year' ? 'Stories this year' : 'Stories this week') + UI.storyCards(A, st); }
    h += UI.obits(A, from, now.day, r === 'year' ? 8 : 6);
    if (r !== 'year') h += UI.wantedCard(A);
    const otd = ST.onThisDay(now);
    if (otd) h += btn('event', otd.i, 'card', '<span class="lbl">' + (ST.ymd(otd.d).d === ST.ymd(now.day).d ? 'On this day' : 'This week') + ' · ' + ST.year(otd.d) + '</span><span class="ctitle">' + esc(ST.text(otd)) + '</span>');
    return h;
  };
  UI.year = (A) => {
    const T = ST.T, now = A.now(), y = +A.V.arg, s = T.stats.find((x) => x.y === y);
    const evs = T.E.filter((e) => ST.year(e.d) === y && e.m >= 2 && ST.visible(e, now) && ST.printable(e)).sort((a, b) => b.m - a.m || a.d - b.d);
    let h = head('The paper · archive', String(y), null, true);
    if (s) h += '<div class="stats">' + [['People', s.pop], ['Born', s.b], ['Died', s.d]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div><div class="card">' + kv('Weddings and divorces', s.mar + ' and ' + s.div) + kv('Working at the mill', s.mill) + kv('Businesses open', s.biz) + kv('Kids in school', s.kids) + kv('The team', s.w + ' and ' + s.l) + '</div>';
    const st = ST.stories(ST.dnum(y, 0, 1), ST.dnum(y, 11, 31), now, 3); if (st.length) h += shead('Stories of ' + y) + UI.storyCards(A, st);
    h += shead('Everything in the paper') + '<div class="list">' + evs.slice(0, lim(A, 80)).map((e) => erow(e, now, true)).join('') + '</div>' + moreBtn(A, evs.length, 80);
    h += UI.obits(A, ST.dnum(y, 0, 1), ST.dnum(y, 11, 31), 6);
    return h;
  };

  // ---------- One event, why it happened and what it led to ----------
  UI.event = (A) => {
    const T = ST.T, now = A.now(), e = T.ei[+A.V.arg]; if (!e) return head('Event', 'Forgotten', null, true) + '<div class="note">This was small enough that the town has already forgotten it.</div>';
    let h = head('<span style="color:' + catCol(e) + '">' + ST.CATS[ST.cat(e)][0] + '</span> · ' + ST.dateStr(e.d, true) + ' · ' + ST.clock(e.h), 'What happened', UI.pinnable(e) ? UI.pinBtn(A, e, true) : '', true);
    h += '<div class="bigtext">' + textL(e) + '</div>';
    if (ST.hushed(e)) h += '<div class="note">' + svg('lock', 16) + ' Only you and the people involved know this. It isn’t in the paper.</div>';
    const ppl = e.w.map(P).filter((p) => p);
    if (ppl.length || (e.p != null && e.p >= 0)) h += '<div class="chips">' + ppl.slice(0, 8).map((p) => pchip(p)).join('') + (e.p != null && e.p >= 0 ? btn('place', e.p, 'chip', svg('map', 16) + esc(ST.plName(T.L[e.p]).replace(/^./, (c) => c.toUpperCase()))) : '') + '</div>';
    if (e.k === 'vote') h += UI.voteCard(A, e);
    if (e.k === 'election' && e.x) h += UI.electionCard(A, e);
    if (e.k === 'death' && P(e.w[0]) && P(e.w[0]).dEv === e.i) h += UI.obitCard(A, P(e.w[0]));
    h += UI.footNote(A, e);
    if (e.k === 'misheard') h += UI.misheardCard(A, e);
    const ru = ST.rumorFor(e.i); if (ru) h += btn('rumor', ru.i, 'wide', svg('ear', 20) + (e.k === 'misheard' ? 'The wrong story it started' : ru.pub ? 'How the talk spread' : 'Who knows about this'));
    const ch = ST.chain(e);
    h += shead('Why it happened');
    if (ch.length) h += '<div class="chain">' + ch.map((c) => btn('event', c.e.i, 'cn', '<span style="width:' + (c.depth - 1) * 14 + 'px;flex-shrink:0"></span><span class="rail"></span><span class="dot" style="background:' + catCol(c.e) + '"></span><span class="ebody"><span class="etext">' + esc(ST.text(c.e)) + '</span><span class="emeta">' + ST.dateStr(c.e.d) + (ST.hushed(c.e) ? ' <span class="tag sec">Only you know</span>' : '') + '</span></span>')).join('') + '</div>';
    else h += '<div class="note">No single cause on record. Some things just happen.</div>';
    const ef = ST.effects(e).filter((x) => ST.visible(x, now));
    h += shead('What it led to');
    h += ef.length ? '<div class="list">' + ef.slice(0, lim(A, 30)).map((x) => erow(x, now, true)).join('') + '</div>' + moreBtn(A, ef.length, 30) : '<div class="note">Nothing yet.</div>';
    const rem = T.live.map(P).map((p) => [(p.mem || []).find((m) => m[0] === e.i), p]).filter((x) => x[0]);
    if (rem.length) h += shead('Still carried by ' + rem.length) + '<div class="fchips scrollx">' + rem.sort((a, b) => Math.abs(b[0][1]) - Math.abs(a[0][1])).slice(0, lim(A, 12)).map((x) => pchip(x[1], x[0][1] >= 2 ? 'A good memory' : x[0][1] <= -3 ? 'Never got over it' : x[0][1] < 0 ? 'Still stings' : 'Remembers')).join('') + (rem.length > lim(A, 12) ? btn('more', null, 'chip', (rem.length - lim(A, 12)) + ' more') : '') + '</div>';
    return h;
  };

  // ---------- a list of faces on an event's page (S9-C): who came, who voted yes, who crossed ----------
  UI.faceCard = (A, t, ids) => { const L = ids.map((id) => P(id)).filter((p) => p), n = lim(A, 12); return L.length ? shead(t + ' · ' + L.length) + '<div class="list">' + L.slice(0, n).map((p) => prow(p, ST.jobLine(p))).join('') + '</div>' + moreBtn(A, L.length, 12, 'people') : ''; };
  // ---------- the time capsule (S9-B, R65): what went in, and once it is open the words and where each of them is now ----------
  UI.capCard = (A, e) => {
    const c = ST.W.capsule(e); if (!c) return '';
    return shead(c.opened ? 'What was in it' : 'What went in') + (c.opened ? '' : '<p class="hint" data-future>Sealed until ' + ST.dateStr(c.open) + '.</p>') + '<div class="list">' + c.items.map((x) => btn('person', x.p.id, 'arow capitem', ST.LOOK.face(x.p, 40, { ring: false }) + '<span class="pb"><span class="pn">' + esc(ST.full(x.p)) + '</span><span class="sub1">' + esc(x.k) + '</span>' + (c.opened ? '<span class="capt">' + esc(x.t) + '</span><span class="sub1">' + esc(x.now) + (x.by ? ' · ' + esc(x.by) : '') + '</span>' : '') + '</span>')).join('') + '</div>';
  };
  // ---------- how two people got this way (a sheet) ----------
  // Why a feels as they do about b (S17-A, D19): the reasons, how long each lasts, and the day it happened.
  const SAIDUP = { bf: 1, teach: 1, hobby: 1, group: 1, ride: 1, kin: 1, ex: 1, bully: 1, inlaw: 1 };
  UI.reasonList = (a, b) => {
    let L = ST.Z.reasons(ST.T, a, b); const v = ST.aff(a, b), was = a.d || b.d;
    if (was) L = L.filter((r) => r.src !== 'gen'); else { const M = L.filter((r) => !SAIDUP[r.k] || r.src !== 'gen'); if (M.length) L = M; } if (!L.length) return ''; // (what the lines above say already)
    const t = v < -45 ? 'Why ' + a.fn + (was ? ' couldn’t stand ' : ' can’t stand ') + b.fn : v < -18 ? 'Why ' + a.fn + (was ? ' didn’t care for ' : ' doesn’t care for ') + b.fn : v < 0 ? 'Why ' + a.fn + (was ? ' was cool toward ' : ' is cool toward ') + b.fn : v >= 40 ? 'Why ' + a.fn + (was ? ' was close to ' : ' is close to ') + b.fn : 'What ' + a.fn + (was ? ' remembered about ' : ' remembers about ') + b.fn;
    return '<div class="lbl" style="padding-top:6px">' + esc(t) + '</div><div class="story2 reasons">' + L.map((r) => '<div class="sline">' + esc(r.t) + (r.d > 0 ? ' <span class="faint">(' + ST.year(r.d) + (was ? '' : ', ' + r.fw) + ')</span>' : '.') + (r.sec ? ' <span class="tag sec">Only you know</span>' : '') + (r.ev > 0 ? ' ' + btn('event', r.ev, 'link', 'See it') : '') + '</div>').join('') + '</div>';
  };
  UI.tieSheet = (A, a, b) => {
    const now = A.now(), st = ST.tieStory(a, b, now, LINK);
    let h = '<div class="eye">' + esc(st.label) + '</div><h2>' + esc(a.fn + ' and ' + b.fn) + '</h2>';
    h += '<div class="story2">' + st.lines.map((l) => '<div class="sline">' + linked(l.t) + (l.sec ? ' <span class="tag sec">Only you know</span>' : '') + (l.ev > 0 ? ' ' + btn('event', l.ev, 'link', 'See it') : '') + '</div>').join('') + '</div>';
    h += UI.reasonList(a, b) + UI.reasonList(b, a);
    if (st.shared.length) h += '<div class="lbl" style="padding-top:6px">Between them</div><div class="list" style="padding:0">' + st.shared.map((e) => erow(e, now, true)).join('') + '</div>';
    h += UI.sharedCard(A, a, b);
    return h + btn('person', b.id, 'wide solid', 'Open ' + esc(ST.full(b)));
  };
  // ---------- a building, at a glance (a sheet on the map) ----------
  // Who is up at this hour in each house (S4-B, D2): { lot: [[person, why]] }, from 11 at night to 5 in the morning.
  const ATHOMEW = { baby: 1, grief: 1, strain: 1, worry: 1 }; // (and the barn, for calving: S21-C)
  UI.litHomes = (now) => {
    const T = ST.T, out = {}; if (!ST.awake || !(now.hour >= 23 || now.hour < 6)) return out;
    ST.awake(T, now.day, now.hour).forEach((x) => { const p = P(x[0]), h = p && ST.HH(p); if (x[1] === 'calving') { if (p && p.job) (out[p.job.pl] = out[p.job.pl] || []).push(x); return; } if (!h || h.pl < 0 || !ATHOMEW[x[1]]) return; (out[h.pl] = out[h.pl] || []).push(x); });
    return out;
  };
  UI.placeSheet = (A, l) => {
    const T = ST.T, now = A.now(), snap = ST.snapshot(now), ids = (snap.at[l.i] || []).map(P), b = l.biz, nm = ST.plName(l).replace(/^./, (c) => c.toUpperCase());
    let line = '';
    if (b && !b.pub) line = b.closed ? 'Closed since ' + ST.year(b.closed) + '.' : (l.own >= 0 ? 'Run by ' + ST.fullS(P(l.own)) + ' ' : 'Run by an outside company. ') + (l.k === 'mill' ? Math.round(b.ord) + '% of normal orders, ' + (b.stk ? ST.strikers(T).length + ' out on strike.' : b.staff.length + ' working.') : b.cash < 0 ? 'In the red.' : b.red >= 3 ? 'Losing money ' + b.red + ' months running.' : 'Doing all right.');
    else if (l.hh.length) line = l.hh.length === 1 ? 'Home to ' + ST.list(T.H[l.hh[0]].m.map((id) => P(id).fn)) + '.' : l.hh.length + ' households live here.';
    else if (l.ruin) line = ST.ruinLine(l);
    else if (l.k === 'home') line = l.ab ? 'Abandoned.' : l.hold ? 'Standing empty while the family argues over it.' : l.sold ? 'Sold in ' + ST.year(l.sold) + '. Nobody living there yet.' : l.sale ? 'For sale since ' + ST.year(l.sale) + '.' : 'Standing empty' + (l.v ? ' since ' + ST.year(l.v) : '') + '.';
    else if (l.k === 'hall') line = T.council.mayor >= 0 ? 'Mayor ' + ST.fullS(P(T.council.mayor)) + ' ' + T.council.issues.length + ' waiting for a vote.' : 'No mayor right now.';
    else if (l.k === 'school') line = T.flags.schoolClosed ? 'Closed.' : T.live.filter((id) => P(id).st === 'student').length + ' students.';
    else if (l.k === 'cemetery') line = T.P.filter((p) => p.d && p.bur).length + ' people are buried here.';
    // What anybody walking by would see (S15-C, D84): two signs at most.
    if (l.k === 'home' && ST.W && ST.W.street) line = [line].concat(ST.W.street(l, now.day).filter((x) => x.k !== 'sale').slice(0, 2).map((x) => x.t)).filter(Boolean).join(' ');
    // Next door (S1-A), the same line as on the place page.
    if (ST.W && (l.k === 'home' || l.k === 'apts' || l.k === 'trailer' || l.k === 'farm')) { const nd = ST.W.nextDoorLine(l); if (nd) line = (line ? line + ' ' : '') + nd; }
    const awake = ids.filter((p) => ST.age(p, now.day) >= 5 && snap.where[p.id].act !== 'asleep');
    let h = '<div class="eye">' + ST.plKind(l) + ' · ' + esc(l.st) + '</div><h2>' + esc(nm) + '</h2>' + (line ? '<p class="ctext">' + esc(line) + '</p>' : '');
    // A light on in the small hours (S4-B, D2): who is up, and why.
    const up = (UI.litHomes(A.scrub ? { day: A.scrub.day, hour: A.scrub.hour } : now)[l.i] || []).filter((x) => ST.W && ST.W.awakeLine);
    if (up.length) h += '<p class="ctext">' + up.map((x) => esc(ST.W.adult(ST.W.awakeLine(P(x[0]), x[1], A.scrub ? A.scrub.hour : now.hour)))).join(' ') + '</p>';
    const still = ids.filter((p) => snap.where[p.id].act !== 'walking the dog'); // (whoever is out with a dog is in the list below)
    h += '<div class="lbl" style="padding-top:4px">' + (A.scrub ? 'Here at ' + ST.clock(A.scrub.hour, 0) : 'Here now') + ' · ' + ids.length + '</div>' + (ids.length ? '<div class="chips">' + still.slice(0, 6).map((p) => pchip(p, ST.nowLine(p, snap.where[p.id]))).join('') + (still.length > 6 ? btn('place2', l.i, 'chip', 'and ' + (still.length - 6) + ' more') : '') + '</div>' : '<p class="hint" style="padding:0">Nobody.</p>');
    h += UI.dogsOut ? UI.dogsOut(now, snap, l, 4, 1) : '';
    return h + '<div class="two">' + btn('place2', l.i, 'wide solid', 'Open') + (awake.length >= 2 && !A.scrub ? btn('listenpl', l.i, 'wide', svg('ear', 20) + 'Listen in') : '<span></span>') + '</div>' + (A.scrub ? '' : UI.pickTwo(A, l, awake));
  };
  // ---------- weekly recap ----------
  UI.recap = (A) => {
    const T = ST.T, now = A.now(), c = ST.ymd(now.day), from = now.day - 7, fol = T.follow.map(P).filter((p) => p);
    let h = head('Weekly recap · ' + ST.MON[ST.ymd(from).m] + ' ' + ST.ymd(from).d + ' to ' + ST.MON[c.m] + ' ' + c.d, 'Your people this week', null, true, true);
    const week = T.E.filter((e) => e.d > from && ST.visible(e, now));
    const n = (k) => week.filter((e) => e.k === k).length;
    h += '<div class="stats">' + [['Born', n('birth')], ['Died', n('death')], ['Moved', n('arrived') + n('left') + n('returned')]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
    if (!fol.length) h += '<div class="note">You aren’t following anyone yet. Open a person and tap Follow, and each Sunday their week shows up here.</div>';
    fol.forEach((p) => {
      const evs = week.filter((e) => e.w.indexOf(p.id) >= 0).sort((a, b) => b.m - a.m || b.d - a.d).slice(0, 6), fam = week.filter((e) => e.m >= 2 && e.w.indexOf(p.id) < 0 && e.w.some((id) => { const o = P(id); return o && (o.hh === p.hh && p.hh >= 0 || p.kids.indexOf(id) >= 0 || p.sp === id || p.wid === id || p.pa.indexOf(id) >= 0 || ST.sibs(p).indexOf(id) >= 0); })).sort((a, b) => b.m - a.m).slice(0, 3);
      const m = ST.moodOf(p);
      h += '<div class="card">' + btn('person', p.id, 'prow', av(p) + '<span class="pb"><span class="pn">' + esc(ST.full(p)) + ' <span>' + ST.age(p, now.day) + '</span></span><span class="sub1">' + esc(ST.jobLine(p)) + '</span></span><span class="pr">' + (p.d || p.aw ? '' : m.word) + '</span>');
      h += evs.length ? '<div class="list" style="padding:0">' + evs.map((e) => erow(e, now)).join('') + '</div>' : '<div class="ctext">' + (p.d ? 'Gone.' : p.aw ? 'Away from town. No word.' : (fam.length ? 'Nothing of ' + ST.pro(p, 'his') + ' own this week. ' : 'A quiet week. ') + (ST.quote(p) ? '“' + esc(ST.quote(p)) + '”' : '')) + '</div>';
      if (fam.length) h += '<div class="lbl">Close to home</div><div class="list" style="padding:0">' + fam.map((e) => erow(e, now)).join('') + '</div>';
      h += '</div>';
    });
    const top = week.filter((e) => e.m >= 3 && !ST.hushed(e)).sort((a, b) => b.m - a.m).slice(0, 4);
    if (top.length) h += shead('The town this week') + '<div class="card tight">' + top.map((e) => erow(e, now)).join('') + '</div>';
    return h;
  };

  // ---------- Search ----------
  UI.searchResults = (A) => {
    const now = A.now(), q = A.V.q || '', r = ST.search(q, now, lim(A, 40) + 41); let h = '';
    if (q.trim().length < 2) return '<p class="hint">Type a name, a place, a year, or something that happened: “flood”, “Dunn”, “divorce 1994”. People are found by nickname, job, the way they are or their circle too: “teacher”, “nosy”, “choir”.</p>';
    if (r.people.length) h += shead('People · ' + r.people.length) + '<div class="list">' + r.people.slice(0, lim(A, 12)).map((p) => prow(p, r.why[p.id] ? (r.why[p.id].length > 60 ? r.why[p.id].slice(0, 58) + '…' : r.why[p.id]) : null)).join('') + '</div>' + moreBtn(A, r.people.length, 12, 'people');
    if (r.places.length) h += shead('Places · ' + r.places.length) + '<div class="list">' + r.places.slice(0, lim(A, 8)).map((l) => btn('place', l.i, 'prow', '<span class="av">' + svg('map', 18) + '</span><span class="pb"><span class="pn">' + esc(ST.plName(l).replace(/^./, (c) => c.toUpperCase())) + '</span><span class="sub1">' + ST.plKind(l) + ' · ' + esc(l.st) + '</span></span>')).join('') + '</div>' + moreBtn(A, r.places.length, 8, 'places');
    if (r.events.length) h += shead('Things that happened · ' + r.events.length + (r.events.length >= r.cap ? '+' : '')) + '<div class="list">' + r.events.slice(0, lim(A, 40)).map((e) => erow(e, now, true)).join('') + '</div>' + moreBtn(A, r.events.length, 40);
    return h || '<div class="note">Nothing by that name in ' + esc(ST.T.name) + '.</div>';
  };
  UI.search = (A) => head('Search', 'Find anything', null, true) + '<div class="askrow"><input id="sq" class="inp" type="search" placeholder="A person, a place, a year, an event" value="' + esc(A.V.q || '') + '" autocomplete="off" aria-label="Search the town"></div><div id="sres" style="display:flex;flex-direction:column;gap:10px">' + UI.searchResults(A) + '</div>';

  // ---------- More: records, families, businesses, settings ----------
  UI.more = (A) => {
    const T = ST.T, now = A.now(), mill = T.L[T.millId], hall = T.L.find((l) => l.k === 'hall'), sch = T.L.find((l) => l.k === 'school'), mayor = T.council.mayor >= 0 ? P(T.council.mayor) : null;
    let h = head('More', 'The town on record', btn('go', 'settings', 'rb', svg('gear', 20), 'Settings'));
    h += shead('Year by year since ' + T.founded) + UI.yearChart(A);
    const tile = (act, arg, ic, t, s) => btn(act, arg, 'tile', '<span class="ti">' + svg(ic, 22) + '</span><span><span class="tv">' + t + '</span><br><span class="sub">' + esc(s) + '</span></span>');
    h += '<div class="tiles">' + tile('go', 'families', 'tree', 'Families', 'Every family tree') + tile('go', 'biz', 'work', 'Businesses', T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed).length + ' open')
      + tile('place', mill.i, 'chart', 'The mill', T.flags.millClosed ? 'Closed' : mill.biz.staff.length + ' working') + tile('place', hall.i, 'flag', 'Council', mayor ? 'Mayor ' + mayor.ln : 'No mayor')
      + tile('place', sch.i, 'school', 'School', T.flags.schoolClosed ? 'Closed' : T.live.filter((id) => P(id).st === 'student').length + ' students') + tile('go', 'records', 'trophy', 'Records', 'Oldest, longest, most')
      + tile('pr2', 'all', 'clock', 'Year by year', (now.day ? ST.ymd(now.day).y - T.founded : 0) + ' years of history') + tile('go', 'recap', 'star', 'Weekly recap', 'Your people this week')
      + tile('go', 'groups', 'people', 'Circles', (T.G || []).filter((g) => !g.gone).length + ' meeting') + tile('place', T.L.find((l) => l.k === 'police').i, 'lock', 'Cases', (T.cases || []).filter((c) => c.st === 'open' || c.st === 'trial').length + ' open')
      + tile('go', 'coming', 'clock', 'Coming up', ST.comingUp(now, 30).length + ' in the next month') + tile('go', 'secrets', 'lock', 'Only you know', 'Secrets, wills, who did it')
      + tile('go', 'threads', 'star', 'Threads to watch', ST.threads(now).length + ' open stories')
      + tile('go', 'legends', 'flag', 'Legends', 'What people say') + tile('go', 'guide', 'paper', 'Guide', 'How to use all of it') + tile('go', 'milford', 'map', T.N ? T.N.name : 'Next door', T.N && !T.N.plant ? 'The plant is closed' : 'The town next door') + '</div>';
    return h;
  };
  UI.records = (A) => head('Town · records', 'Town records', null, true) + '<div class="card">' + ST.records().map((r) => (r[2] >= 0 ? '<div class="kv"><span>' + r[0] + '</span><b>' + btn('person', r[2], 'nm', esc(r[1])) + '</b></div>' : kv(r[0], esc(r[1])))).join('') + '</div>';
  UI.biz = (A) => {
    const T = ST.T, all = T.L.filter((l) => l.biz && !l.biz.pub), open = all.filter((l) => !l.biz.closed), shut = all.filter((l) => l.biz.closed);
    const row = (l) => btn('place', l.i, 'prow', '<span class="av" style="' + (l.biz.closed ? 'opacity:.5' : 'border-color:var(--acc);color:var(--acctext)') + '">' + svg('work', 18) + '</span><span class="pb"><span class="pn">' + esc(ST.plName(l)) + '</span><span class="sub1">' + ST.plKind(l) + ' · ' + (l.own >= 0 ? esc(ST.full(P(l.own))) : l.biz.closed ? 'closed ' + ST.year(l.biz.closed) : 'outside owners') + '</span></span><span class="pr">' + (l.biz.closed ? '' : l.k === 'mill' ? Math.round(l.biz.ord) + '%' : l.biz.cash < 0 ? '<span style="color:var(--trouble)">in the red</span>' : l.biz.red >= 3 ? '<span style="color:var(--work)">losing money</span>' : l.biz.staff.length + ' staff') + '</span>');
    return head('Town · businesses', 'Who’s open', null, true) + '<div class="list">' + open.map(row).join('') + '</div>' + (ST.W && ST.W.fromOutside && ST.W.fromOutside().length ? shead('What came from outside') + '<div class="list outsidelist">' + ST.W.fromOutside().map((x) => (x.ev > 0 ? btn('event', x.ev, 'kv', '<span>' + esc(x.t) + '</span><b>' + x.y + '</b>') : '<div class="kv"><span>' + esc(x.t) + '</span><b></b></div>')).join('') + '</div>' : '') + (shut.length ? shead('Closed') + '<div class="list">' + shut.map(row).join('') + '</div>' : '');
  };
  UI.families = (A) => {
    const T = ST.T, fam = {};
    T.P.forEach((p) => { if (p.off) return; const f = fam[p.bn] = fam[p.bn] || { n: 0, all: 0, first: 99999 }; f.all++; if (here(p)) f.n++; f.first = Math.min(f.first, ST.year(p.arr)); });
    const names = Object.keys(fam).filter((k) => fam[k].all > 1).sort((a, b) => fam[b].n - fam[a].n || fam[b].all - fam[a].all);
    return head('Town · families', 'Every family', null, true) + '<div class="list">' + names.map((k) => btn('family', k, 'prow', '<span class="av">' + esc(k.charAt(0)) + '</span><span class="pb"><span class="pn">The ' + esc(k) + ' family</span><span class="sub1">Here since ' + fam[k].first + ' · ' + fam[k].all + ' on record</span></span><span class="pr">' + (fam[k].n ? fam[k].n + ' in town' : 'none left') + '</span>')).join('') + '</div>';
  };
  // A family across generations: everyone born with the name, their husbands and wives, where they lived, who left, who was named for whom.
  const ordW = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  const livedOn = (p) => { const T = ST.T, h = p.hh >= 0 ? T.H[p.hh] : p.hh0 != null ? T.H[p.hh0] : p.hh1 != null ? T.H[p.hh1] : null; const l = h && h.pl >= 0 ? T.L[h.pl] : null; return l ? (l.k === 'farm' ? 'on the farm' : 'on ' + l.st) : ''; };
  UI.family = (A) => {
    const T = ST.T, now = A.now(), ln = A.V.arg, born = T.P.filter((p) => p.bn === ln);
    const roots = born.filter((p) => !p.pa.some((id) => id >= 0 && P(id).bn === ln)).sort((a, b) => a.b - b.b);
    const seen = {}, gens = {};
    const node = (p, d) => {
      if (seen[p.id] || d > 9) return ''; seen[p.id] = 1; gens[d] = (gens[d] || 0) + 1;
      const sp = p.sp >= 0 ? P(p.sp) : p.wid != null ? P(p.wid) : p.wid0 != null ? P(p.wid0) : null;
      const life = p.d ? ST.year(p.b) + ' to ' + ST.year(p.d) : p.off ? 'Born ' + ST.year(p.b) + ' · never lived here' : p.aw ? 'Born ' + ST.year(p.b) + ' · ' + (p.jail ? 'in jail' : 'left ' + ST.year(p.aw)) : 'Age ' + ST.age(p, now.day) + ' · ' + ST.jobLine(p);
      const where = p.aw && !p.d ? '' : livedOn(p), named = p.after != null && P(p.after) ? 'named for ' + P(p.after).fn : '';
      const bits = [ordW[d] ? ordW[d] + ' generation' : 'Generation ' + (d + 1), life].concat(where ? [(p.d ? 'lived ' : 'lives ') + where] : []).concat(named ? [named] : []);
      return '<div style="margin-left:' + Math.min(d, 6) * 14 + 'px">' + btn('person', p.id, 'tn' + (p.d ? ' dead' : ''), av(p, 's') + '<span>' + esc(ST.full(p)) + (sp ? ' <small>and ' + esc(sp.fn + ' ' + sp.ln) + (sp.bn !== sp.ln ? ', born ' + esc(sp.bn) : '') + '</small>' : '') + '<br><small>' + esc(bits.join(' · ')) + '</small></span>') + '</div>' + p.kids.map(P).sort((a, b) => a.b - b.b).map((k) => node(k, d + 1)).join('');
    };
    const tree = roots.map((r) => node(r, 0)).join('');
    const inTown = born.filter(here).length, away = born.filter((p) => p.aw && !p.d && !p.off).length, dead = born.filter((p) => p.d && p.bur).length;
    const first = born.reduce((m, p) => Math.min(m, p.arr || p.b), 1e9);
    const homes = T.L.filter((l) => (l.k === 'home' || l.k === 'farm') && (l.was.indexOf(ln) >= 0 || l.hh.some((i) => T.H[i].m.some((id) => P(id).bn === ln))));
    const namedFor = born.filter((p) => p.after != null && P(p.after)).length;
    let h = head('Families', 'The ' + ln + ' family', null, true, true);
    h += '<div class="stats">' + [['In town', inTown], ['Moved away', away], ['Buried here', dead]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
    h += '<div class="card">' + kv('Here since', first < 1e9 ? ST.year(first) : '') + kv('Generations', Object.keys(gens).length) + kv('Born with the name', born.length) + (namedFor ? kv('Named for someone in the family', namedFor) : '') + '</div>';
    if (homes.length) h += shead('Houses they have lived in · ' + homes.length) + '<div class="chips">' + homes.slice(0, 16).map((l) => btn('place', l.i, 'chip', svg('home', 14) + esc(ST.plName(l).replace(/^./, (c) => c.toUpperCase())) + (l.k === 'home' ? ', ' + esc(l.st) : ''))).join('') + '</div>';
    return h + shead('The tree') + '<p class="hint">Each step in is a generation. Husbands and wives who married in are named beside them.</p><div class="tree">' + tree + '</div>';
  };
  UI.settings = (A) => {
    const S = A.S, T = ST.T, PAL = window.PALETTES;
    let h = head('Town · settings', 'Settings', null, true);
    h += shead('Time');
    h += '<div class="rows" style="display:flex;flex-direction:column;gap:8px">' + A.SPEEDS.map((s) => btn('setspeed', s[0], 'arow' + (S.speed === s[0] && !S.paused ? ' on' : ''), '<span class="pb"><span class="pn">' + s[1] + '</span><span class="sub1">' + s[3] + '</span></span>')).join('') + '</div>';
    h += shead('While the app is closed');
    h += '<div class="seg">' + [[1, 'Real time'], [7, 'A week a day'], [30, 'A month a day']].map((x) => btn('setaway', x[0], S.away === x[0] ? 'on' : '', x[1])).join('') + '</div><p class="hint">The town keeps going when you’re not looking. This is how far it gets for each real day away.</p>';
    h += shead('Alerts');
    const blocked = S.alerts && A.blocked();
    h += '<div class="arow"><span class="pb"><span class="pn">Alerts for people you follow</span><span class="sub1">' + (blocked ? 'On here, but blocked in the phone’s settings, so nothing can arrive.' : 'A notification when something big happens to one of them, or to the whole town.') + '</span></span>' + btn('alerts', null, 'sw' + (S.alerts ? ' on' : ''), '<span><i></i></span>', 'Alerts for people you follow') + '</div>';
    if (blocked) h += btn('alertset', null, 'wide solid', 'Allow alerts in the phone’s settings');
    if (S.alerts && !blocked && window.Native && window.Native.testAlert) h += btn('alerttest', null, 'wide', 'Send a test alert');
    h += shead('Text size');
    h += '<div class="seg four">' + [[0, 'Phone'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']].map((x) => btn('textsize', x[0], (S.tz || 0) === x[0] ? 'on' : '', x[1])).join('') + '</div><p class="hint">“Phone” follows the text size set in the phone’s own settings.</p>';
    h += shead('Colors');
    h += '<div class="arow"><span class="pb"><span class="pn">Change with the month</span><span class="sub1">The same monthly colors as the launcher.</span></span>' + btn('themeauto', null, 'sw' + (S.theme.auto ? ' on' : ''), '<span><i></i></span>', 'Change with the month') + '</div>';
    if (!S.theme.auto) h += '<div class="months">' + PAL.THEMES.map((t, i) => '<button type="button" data-act="month" data-arg="' + (i + 1) + '" style="background:' + t.bg + ';border-color:' + (S.theme.month === i + 1 ? t.acc : t.chipb) + ';color:' + t.acctext + '">' + t.key + '</button>').join('') + '</div>';
    h += '<div class="arow"><span class="pb"><span class="pn">Left-handed</span><span class="sub1">For the left thumb.</span></span>' + btn('lefty', null, 'sw' + (S.left ? ' on' : ''), '<span><i></i></span>', 'Left-handed') + '</div>';
    h += shead('The town');
    h += '<div class="askrow"><input id="tname" class="inp" value="' + esc(T.name) + '" maxlength="22" aria-label="Town name">' + btn('rename', null, 'pill', 'Rename') + '</div>';
    h += btn('sharepaper', null, 'wide', svg('share', 20) + 'Share this week’s paper');
    h += btn('reset', null, 'wide danger', 'Reset the town');
    h += '<p class="hint">Town seed ' + T.seed + ' · founded ' + T.founded + ' · ' + ST.num(T.P.filter((p) => !p.off).length) + ' people on record · build ' + esc(A.BUILD) + '</p>';
    return h;
  };
  UI.welcome = (A) => '<div class="welcome"><div class="eye">Small Town</div><h1>A whole town,<br>living on your phone.</h1><p>A few hundred people with jobs, grudges, secrets and families. They keep living whether you’re watching or not. Nothing is scripted, and no two towns turn out the same.</p><p>First the town needs its past. Sixty years of history get written before you arrive.</p>' + (A.V.brokenSave ? '<div class="note">Your saved town couldn’t be opened by this version of the app. It is kept safe on the phone, and founding a new town won’t delete it.</div>' : '') + '</div><div class="askrow"><input id="tname" class="inp" value="Harlow Creek" maxlength="22" aria-label="Town name"></div>' + btn('found', null, 'wide solid', 'Found the town') + (A.V.oldName ? btn('keepold', null, 'wide', 'Go back to ' + esc(A.V.oldName) + ' (the town you just left)') : '');
  UI.founding = (A) => '<div class="welcome"><div class="eye">' + esc(A.V.feye || '') + '</div><div class="bigyear" id="fyear">' + (A.V.fyear || '') + '</div><div class="prog"><i id="fbar" style="width:' + (A.V.fpct || 0) + '%"></i></div><p id="fline" style="min-height:64px">' + esc(A.V.fline || 'The first families are arriving.') + '</p></div>';
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
