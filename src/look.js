// Small Town: the Emerald night kit (ST.LOOK). Small HTML pieces the screens are built from: icons, faces, rows, segments,
// chips, tags, the one section label, top bars, the clock pill, Roger's slots, tip cards and number rows.
// Display only and safe in node: no document, no dice, no clock. Faces and still Rogers come from ST.Faces and ST.Frog.
(function (ST) {
  'use strict';
  const UI = ST.UI = ST.UI || {}, LOOK = ST.LOOK = {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  LOOK.esc = esc;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');

  // ---------- icons: one stroke set on a 24 grid (the redesign's set, plus the old screens' names) ----------
  const IC = {
    today: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4"/>',
    people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5"/><path d="M15.5 5.3a3.3 3.3 0 0 1 0 6.4M17.5 14.8c2 .6 3.4 2.2 4 4.7"/>',
    map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
    news: '<path d="M16.5 19.5H6.5A2.5 2.5 0 0 1 4 17V4.5h12.5v15Z"/><path d="M16.5 9H20v8.5a2 2 0 0 1-2 2h-1.5"/><path d="M7.5 8.5h5.5M7.5 12h5.5M7.5 15.5h3.5"/>',
    town: '<path d="M3 20.5h18M4.5 20.5V10M19.5 20.5V10M8.5 20.5v-6M12 20.5v-6M15.5 20.5v-6M3 10h18L12 4 3 10Z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chev: '<path d="M9.5 6l6 6-6 6"/>',
    down: '<path d="M6 9.5l6 6 6-6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2"/>',
    play: '<path d="M8 5.5v13l10.5-6.5L8 5.5Z"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    rain: '<path d="M7 15.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5a3.5 3.5 0 0 1 .5 7"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.7-9A6 6 0 0 1 17.6 9.5 4.2 4.2 0 0 1 17 18H7Z"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    storm: '<path d="M7 15.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5a3.5 3.5 0 0 1 .5 7"/><path d="M12.5 13l-2.5 4h4l-2.5 4"/>',
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    talk: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h8A2.5 2.5 0 0 1 17 6.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-4 3v-3.2A2.5 2.5 0 0 1 4 11.5v-5Z"/><path d="M20 9.5v5a2.5 2.5 0 0 1-1 2V20l-3-2.5h-4"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z"/><path d="M9.5 20.5v-6h5v6"/>',
    work: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 13h17"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5Z"/><path d="M6.5 11.5v4c1.5 1.5 3.5 2.2 5.5 2.2s4-.7 5.5-2.2v-4M21.5 9.5v5"/>',
    group: '<circle cx="12" cy="7" r="2.5"/><circle cx="6" cy="15.5" r="2.5"/><circle cx="18" cy="15.5" r="2.5"/><path d="M10.6 9.2 7.4 13.3M13.4 9.2l3.2 4.1M8.5 15.5h7"/>',
    scales: '<path d="M12 4v16M7.5 20h9M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0L5 7ZM19 7l-2.5 6a2.5 2.5 0 0 0 5 0L19 7Z"/>',
    scroll: '<path d="M8 4h10a2 2 0 0 1 2 2v1.5h-3.5M8 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7.5a2 2 0 0 0 2-2V6.5M8 4h0"/><path d="M9.5 11h5M9.5 15h4"/>',
    road: '<path d="M8 3 5 21M16 3l3 18M12 4v3M12 10.5v3M12 17v3"/>',
    box: '<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',
    note: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5 4 20Z"/><path d="M13.5 7l3 3"/>',
    guide: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5ZM12 6.5V20"/>',
    skip: '<path d="M4 6v12l7.5-6L4 6ZM12.5 6v12L20 12l-7.5-6Z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
    person: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5"/>',
    shop: '<path d="M4 9.5 5.5 4.5h13L20 9.5M4 9.5v10h16v-10M4 9.5c0 1.4 1.2 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.2 2.5 2.6 2.5S20 10.9 20 9.5M9.5 19.5V15h5v4.5"/>',
    mill: '<path d="M3.5 20.5V11l5 3v-3l5 3v-3l5 3V4h2v16.5h-17Z"/>',
    church: '<path d="M12 2.5v4M10.5 4h3M7 20.5v-9l5-4.5 5 4.5v9M4 20.5h16M10.5 20.5v-4a1.5 1.5 0 0 1 3 0v4"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    family: '<circle cx="8" cy="7" r="2.6"/><circle cx="16" cy="7" r="2.6"/><circle cx="12" cy="14" r="2"/><path d="M3.5 20c.4-3.5 2.3-5.5 4.5-5.5M20.5 20c-.4-3.5-2.3-5.5-4.5-5.5M9 20.5c.3-1.8 1.4-2.8 3-2.8s2.7 1 3 2.8"/>',
    paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="15" cy="7" r="1.8"/><circle cx="17.5" cy="11" r="1.8"/><path d="M8.5 17.5c0-2.5 1.8-4.5 3.8-4.5s3.7 2 3.7 4.5c0 1.6-1.5 2.5-3.7 2.5s-3.8-.9-3.8-2.5Z"/>',
    // from the old screens
    catch: '<path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4v4h4"/>',
    ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-2.5 4-3 6-.4 1.8-1.5 3-3.2 3A2.8 2.8 0 0 1 8 15.2M10 9.5a2 2 0 0 1 4 0"/>',
    star: '<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    chart: '<path d="M4 19V11M10 19V5M16 19v-6M21 19H3"/>',
    tree: '<path d="M12 3v6M6 15v-3h12v3M12 9v3M4 15h4v5H4zM16 15h4v5h-4zM10 15h4v5h-4z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
    share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
    bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
    zoom: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  IC.paper = IC.news; IC.more = IC.town; IC.school = IC.cap; IC.x = IC.close; IC.clear = IC.sun;
  LOOK.ICONS = IC;
  const icon = LOOK.icon = (n, cls) => '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>';

  // ---------- moods as a ring colour ----------
  const MOODC = { 'Content': '#7fd36a', 'Doing fine': '#a8df7e', 'Getting by': '#e7c47f', 'Worn out': '#e9a96a', 'Low': '#8fb3d9', 'Lonely': '#8fb3d9', 'Adrift': '#9fb0bf',
    'Grieving': '#b9b2d6', 'Sick and scared': '#ff8f7f', 'Worried about money': '#e7c47f',
    'Drinking': '#e9a96a', 'Staying dry': '#a8df7e', 'Bitter': '#ff8f7f', 'Sleepless': '#e9a96a', 'Separated': '#8fb3d9', 'Restless': '#e7c47f',
    'Newlywed': '#ff9fbf', 'Tired, happy': '#a8df7e', 'Engaged': '#ff9fbf' };
  LOOK.moodColor = (m) => { if (!m) return '#9fb0bf'; if (MOODC[m.word]) return MOODC[m.word]; const s = m.score; return s > 70 ? '#7fd36a' : s > 56 ? '#a8df7e' : s > 42 ? '#e7c47f' : '#e9a96a'; };
  // The mood that fits the life (E27, ST.W.mood), from public facts only; the plain one before words.js loads.
  const moodOf = LOOK.moodOf = (p) => (p && !p.d && !p.aw ? (ST.W && ST.W.mood ? ST.W.mood(p) : ST.moodOf(p)) : null);

  // ---------- faces ----------
  // opts: { ring: false } for no mood ring, { cls } for an extra class, { bg } for the backdrop colour.
  const face = LOOK.face = (p, size, opts) => {
    opts = opts || {}; size = size || 44;
    if (!p) return '<span class="face late" style="--sz:' + size + 'px">' + icon('person') + '</span>';
    const gone = !!(p.d || p.aw), m = moodOf(p);
    const svg = ST.Faces ? ST.Faces.svg(p, size, opts.bg ? { bg: opts.bg } : null) : '';
    return '<span class="face' + (gone ? ' gone' : '') + (opts.cls ? ' ' + opts.cls : '') + (opts.ring === false ? ' noring' : '') + '" style="--sz:' + size + 'px;--mood:' + (opts.ring === false || !m ? 'transparent' : LOOK.moodColor(m)) + '" data-face="' + p.id + '">' + svg + '</span>';
  };
  // A fixed-width stack, faces right-aligned, so names beside stacks of 1, 2 or 3 line up (E56). "+n" takes the last slot.
  LOOK.faceStack = (ids, size, slot) => {
    size = size || 36; slot = slot || 3; const P = ST.P;
    const ps = (ids || []).map((id) => (typeof id === 'object' ? id : P(id))).filter(Boolean);
    const over = ps.length > slot ? ps.length - (slot - 1) : 0, shown = over ? ps.slice(0, slot - 1) : ps;
    const w = size + (slot - 1) * (size - 8);
    return '<span class="face-stack" style="width:' + w + 'px;--sz:' + size + 'px">' + shown.map((p) => face(p, size, { ring: false })).join('')
      + (over ? '<span class="face more" style="--sz:' + size + 'px">+' + over + '</span>' : '') + '</span>';
  };

  // ---------- labels, tags, chips, segments ----------
  // The one section label (E33): sentence case, faint, with an optional gold count.
  LOOK.label = (text, count, right) => '<div class="lbl">' + '<span>' + text + (count != null ? ' <b class="num">' + count + '</b>' : '') + '</span>' + (right || '') + '</div>';
  LOOK.h3 = (text) => '<h3 class="h3">' + text + '</h3>';
  LOOK.tag = (text, cls, color) => '<span class="tag' + (cls ? ' ' + cls : '') + '"' + (color ? ' style="--c:' + color + '"' : '') + '>' + (color ? '<i class="dot"></i>' : '') + esc(text) + '</span>';
  // Public roles as gold tags (E15). skip: a line already on screen (the job line), so "Owns Cline Grocery" is not said twice.
  LOOK.roleTags = (p, skip, max) => { const s = String(skip || '').toLowerCase(); return (ST.W ? ST.W.roles(p) : []).filter((r) => !s || s.indexOf(r.toLowerCase()) < 0).slice(0, max || 3).map((r) => LOOK.tag(r, 'role')).join(''); };
  LOOK.catTag = (e) => { const c = ST.cat(e); return LOOK.tag(ST.CATS[c][0], 'cat', 'var(--' + c + ')'); };
  // items: [[value, label, count]]; act gets the value as its argument.
  LOOK.chips = (items, on, act, cls) => '<div class="chips' + (cls ? ' ' + cls : '') + '">' + items.map((x) => '<button type="button" class="chip' + (x[0] === on ? ' on' : '') + '"' + attr(act, x[0]) + ' aria-pressed="' + (x[0] === on) + '">' + esc(x[1]) + (x[2] != null ? ' <span class="n num">' + x[2] + '</span>' : '') + '</button>').join('') + '</div>';
  // A segmented control. name is the action each button sends (with its value); fx slides the indicator.
  LOOK.seg = (name, items, on) => '<div class="seg" role="tablist" data-seg="' + esc(name) + '"><span class="ind" aria-hidden="true"></span>' + items.map((x) => '<button type="button" role="tab" class="' + (x[0] === on ? 'on' : '') + '"' + attr(name, x[0]) + ' aria-selected="' + (x[0] === on) + '">' + esc(x[1]) + '</button>').join('') + '</div>';

  // ---------- rows ----------
  // o: { act, arg, icon, iconCls, face (html), title, sub, end (html), cls, chev }
  LOOK.row = (o) => '<button type="button" class="row' + (o.face ? ' has-face' : '') + (o.cls ? ' ' + o.cls : '') + '"' + attr(o.act, o.arg) + '>'
    + (o.face || '') + (o.icon ? '<span class="ico' + (o.iconCls ? ' ' + o.iconCls : '') + '">' + icon(o.icon, 'sm') + '</span>' : '')
    + '<span class="body"><span class="name">' + o.title + '</span>' + (o.sub ? '<span class="meta">' + o.sub + '</span>' : '') + '</span>'
    + '<span class="end">' + (o.end || '') + (o.chev === false ? '' : icon('chev', 'sm')) + '</span></button>';
  // Highlights where the typed name starts (E47 search).
  const mark = (name, q) => {
    const s = esc(name); if (!q) return s; const w = String(q).trim().toLowerCase().split(/\s+/)[0]; if (!w) return s;
    const re = new RegExp('(^|[^a-z])(' + w.replace(/[^a-z'’]/g, '') + ')', 'i'); return w.replace(/[^a-z'’]/g, '') ? s.replace(re, '$1<mark>$2</mark>') : s;
  };
  LOOK.mark = mark;
  // A person row (E19): face with a mood ring | name, role tags, a one-line job | age in gold over a mood word.
  LOOK.personRow = (p, o) => {
    o = o || {}; const now = ST.T.day, m = moodOf(p), age = ST.age(p, now);
    const fol = (ST.T.follow || []).indexOf(p.id) >= 0;
    const moodW = p.d ? 'Died ' + ST.year(p.d) : p.aw ? 'Moved away' : m ? m.word : '';
    // The job, then who they belong to (E14, short form): "Teacher at the school · Married to Kathy".
    const job = o.sub != null ? o.sub : ST.jobLine(p), fam = o.sub == null && ST.W && ST.W.famLine && !p.d ? ST.W.famLine(p).short : '';
    return '<button type="button" class="row has-face prow2" data-act="person" data-arg="' + p.id + '">' + face(p, o.size || 44)
      + '<span class="body"><span class="name">' + mark(ST.full(p), o.q) + (fol ? ' <span class="tiny-heart">' + icon('heart', 'xs heart-fill') + '</span>' : '') + LOOK.roleTags(p, job, 2) + '</span>'
      + '<span class="meta">' + esc(job) + (fam && !/^(No family|Living with family)/.test(fam) ? ' · ' + esc(fam) : '') + '</span></span>'
      + '<span class="end col"><b class="num gold">' + (p.d && p.d - p.b < 365.25 ? '' : age) + '</b><small>' + esc(o.noMood || (moodW === 'Content' && !o.allMoods) ? '' : moodW) + '</small></span></button>';
  };
  // A household row: a fixed face stack, "The Keck home · Maple St", and how many live there.
  LOOK.hhRow = (h, o) => {
    o = o || {}; const T = ST.T, ms = h.m.map(ST.P).filter((p) => p && !p.d), l = h.pl >= 0 ? T.L[h.pl] : null;
    return '<button type="button" class="row hh-row" data-act="hh" data-arg="' + h.i + '">' + LOOK.faceStack(ms, 36, 3)
      + '<span class="body"><span class="name">The ' + esc(ST.hhName(h)) + ' home</span><span class="meta">' + esc(l && l.st ? l.st : 'Out of town') + (o.sub ? ' · ' + esc(o.sub) : '') + '</span></span>'
      + '<span class="end"><span class="num">' + ms.length + '</span>' + icon('chev', 'sm') + '</span></button>';
  };
  // A row with a tinted topic icon and a big gold number on the right (E34). cat: work, town, school, trouble, family, ...
  LOOK.numRow = (ic, cat, title, sub, num, act, arg) => '<button type="button" class="row numrow"' + attr(act, arg) + '>'
    + '<span class="ico" style="--c:var(--' + esc(cat) + ')">' + icon(ic, 'sm') + '</span>'
    + '<span class="body"><span class="name">' + title + '</span>' + (sub ? '<span class="meta">' + sub + '</span>' : '') + '</span>'
    + '<span class="end">' + (num != null && num !== '' ? '<b class="big num">' + num + '</b>' : '') + icon('chev', 'sm') + '</span></button>';
  // A small calendar tile: "Tue" over "Dec 15" (no capitals outside the Ledger).
  LOOK.when = (day, now) => {
    const c = ST.ymd(day), n = now ? now.day : ST.T.day, top = day === n ? 'Today' : day === n + 1 ? 'Tmrw' : ST.DOW[c.dow].slice(0, 3);
    return '<span class="when"><b>' + top + '</b><span class="num">' + ST.MON[c.m].slice(0, 3) + ' ' + c.d + '</span></span>';
  };

  // ---------- top bars and the clock ----------
  // The clock pill (E16): run state, the clock line (exactly A.clockLine, tests read #clock) and the weather.
  const WXI = { clear: 'sun', cloud: 'cloud', rain: 'rain', snow: 'snow', storm: 'storm', fog: 'fog', ice: 'rain' };
  LOOK.clockPill = (A) => {
    const now = A.now(), st = ST.W ? ST.W.speedWord(A) : (A.S.paused ? 'Paused' : 'Live'), wx = ST.wxNow(now);
    const ic = wx.k === 'clear' && (now.hour < 6 || now.hour > 20) ? 'moon' : WXI[wx.k] || 'sun';
    return '<button type="button" class="pill clock' + (st === 'Paused' ? ' paused' : st === 'Fast' ? ' fast' : '') + '" data-act="speed" aria-label="Town clock: ' + st + '. Tap for time.">'
      + '<i class="state"><b></b>' + st + '</i><span id="clock">' + A.clockLine(now) + '</span>'
      + '<span class="wx">' + icon(ic, 'xs') + '<span class="num">' + wx.t + '°</span></span></button>';
  };
  // o: { eye, title, back, right (html), search (true for the magnifier), clock (A), small }
  // Writes <div class="head"> with a .eye line and an h1, so UI.withHelp can add Roger's help head.
  LOOK.topbar = (o) => '<div class="head">' + (o.back ? '<button type="button" class="rb" data-act="back" aria-label="Back">' + icon('back') + '</button>' : '')
    + '<div class="htext"><div class="eye">' + (o.eye || '') + '</div><h1' + (o.small ? ' class="sm"' : '') + '>' + esc(o.title) + '</h1></div>'
    + (o.right || '') + (o.search ? '<button type="button" class="rb" data-act="go" data-arg="search" aria-label="Search">' + icon('search') + '</button>' : '') + '</div>';

  // ---------- Roger ----------
  const rogerOn = (A) => !(A && A.S && A.S.roger === false);
  // A place where fx mounts a live Roger. A still drawing of the same pose stands in until then (and in node).
  LOOK.rogerSlot = (key, size, pose, line, A) => {
    if (!rogerOn(A)) return '';
    return '<div class="roger" data-frog="' + esc(key) + '" data-size="' + size + '" data-pose="' + esc(pose || 'idle') + '" data-keep="frog:' + esc(key) + '"' + (line ? ' data-line="' + esc(line) + '"' : '') + '>'
      + (ST.Frog ? ST.Frog.still(pose || 'idle', size) : '') + '</div>';
  };
  LOOK.still = (pose, size, o, A) => (rogerOn(A) && ST.Frog ? ST.Frog.still(pose, size, o) : '');
  // A tip (E11): a small card under the title. Never an overlay, so a tap anywhere else still works.
  // dir: which way Roger points ('left' or 'right'). help: the guide chapter for "More in the guide".
  const TIPPOSE = { people: 'wave', person: 'talk', news: 'talk', town: 'tiphat', search: 'think' };
  LOOK.tipCard = (key, text, dir, A, help, noFrog) => '<div class="card tip' + (noFrog ? ' nofrog' : '') + '" data-tip="' + esc(key) + '">'
    + (!noFrog && rogerOn(A) && ST.Frog ? '<span class="tipfrog">' + ST.Frog.still(TIPPOSE[key] || 'point', 48, { dir: dir === 'left' ? 'left' : 'right' }) + '</span>' : '')
    + '<div class="tipbody"><p>' + esc(text) + '</p><div class="tipacts"><button type="button" class="btn small primary" data-act="tipok" data-arg="' + esc(key) + '" data-buzz="click">Got it</button>'
    + (help != null ? '<button type="button" class="link" data-act="ghelp" data-arg="' + help + '">More in the guide</button>' : '') + '</div></div></div>';

  // ---------- the help head on every top bar ----------
  // Same markup as before (a .eyer line holding the .eye and a button.q that opens the guide's chapter), but the "?" is
  // now a small round button with Roger's face and a ?. On Today, where Roger already stands, and with Roger switched off it is a plain "?".
  UI.withHelp = (A, html) => {
    const n = UI.helpFor ? UI.helpFor(A) : null, h0 = n == null ? -1 : html.indexOf('<div class="head">'), i = h0 >= 0 || n == null ? h0 : html.indexOf('<div class="mast">'), j = i < 0 ? -1 : html.indexOf('<div class="eye"', i), k = j < 0 ? -1 : html.indexOf('</div>', j); if (k < 0) return html;
    // On Today Roger is already on screen, so the help button there is a plain "?".
    const inner = rogerOn(A) && ST.Frog && !(A && A.V && A.V.screen === 'town') ? '<span class="qhead">' + ST.Frog.still('idle', 40, { bust: true }) + '</span><span class="qmark" aria-hidden="true">?</span>' : '?';
    // Beside it, a small flag: "That felt wrong" (tools.js, Settings, Testing). The same as holding the page for a moment.
    const flag = '<button type="button" class="qflag" data-act="flag" aria-label="Flag something that felt wrong">' + LOOK.icon('flag', 'sm') + '</button>';
    return html.slice(0, j) + '<div class="eyer">' + html.slice(j, k + 6) + '<button type="button" class="q' + (inner === '?' ? '' : ' qfrog') + '" data-act="ghelp" data-arg="' + n + '" aria-label="How this screen works">' + inner + '</button>' + flag + '</div>' + html.slice(k + 6);
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
