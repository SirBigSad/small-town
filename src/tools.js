// Small Town: the tester's tools. Browser and phone only, like fx.js, and loaded last, after app.js. Never in node,
// never read by the simulation, and it never changes the town: everything it keeps lives in its own storage
// (files/tools/ on the phone through Native.toolPut and the rest, or localStorage 'smalltown.tools.<name>' in a desktop
// browser), never in the town or its save.
//   The crash diary (Y83): every problem the app runs into, with the last taps before it, grouped when it repeats;
//     the Java side (a crash, the page closed for memory, a freeze) is merged in when the app opens. The crash card on
//     Today offers to send it.
//   "That felt wrong" (Y80): hold any line, row or card for a moment (or tap the small flag by the "?") to flag it, with
//     a note; the flag keeps where it was and, on the phone, a copy of the town at that moment.
//   Settings, Testing: the problems and flags, to read, open again and send.
(function () {
  'use strict';
  const ST = window.ST, A = ST && ST.APP; if (!A) return;
  const UI = ST.UI, LOOK = ST.LOOK, S = A.S, V = A.V, esc = UI.esc;
  const TOOLS = A.TOOLS = {};
  const btn = (act, arg, cls, inner, extra) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(String(arg)) + '"' : '') + (extra || '') + '>' + inner + '</button>';
  let seq = 0;
  const newId = (p) => p + Date.now().toString(36) + (seq++ % 1296).toString(36);

  // ---------- storage, outside the town (1.17) ----------
  // On the phone: files in files/tools/ (gzip for "1"). In a desktop browser: localStorage, 1 MB in all, no town copies,
  // and a full store only means the tool keeps less: the town's own save never fails because of a tool.
  const LSK = 'smalltown.tools.', LSMAX = 1024 * 1024;
  const onPhone = () => !!(window.Native && typeof Native.toolPut === 'function');
  function lsUsed(except) { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(LSK) === 0 && k !== except) n += (localStorage.getItem(k) || '').length; } } catch (e) { /* none */ } return n; }
  function put(name, val, gz) {
    const s = typeof val === 'string' ? val : JSON.stringify(val);
    if (onPhone()) return A.nat('toolPut', name, s, gz ? '1' : '') !== 'fail';
    if (gz) return false;
    try { if (lsUsed(LSK + name) + s.length > LSMAX) return false; localStorage.setItem(LSK + name, s); return true; } catch (e) { return false; }
  }
  function get(name) {
    if (onPhone()) return A.nat('toolGet', name) || '';
    try { return localStorage.getItem(LSK + name) || ''; } catch (e) { return ''; }
  }
  function del(name) { if (onPhone()) A.nat('toolDel', name); else try { localStorage.removeItem(LSK + name); } catch (e) { /* none */ } }
  const getJSON = (name, def) => { try { const o = JSON.parse(get(name) || 'null'); return o == null ? def : o; } catch (e) { return def; } };
  TOOLS.store = { put: put, get: get, del: del, json: getJSON };

  // ---------- words ----------
  // Screen ids in the player's words (CLAUDE.md, the tab words), never the id itself.
  const SCR = { town: 'Today', people: 'People', map: 'Map', paper: 'News', more: 'Town', catch: 'Catch up', person: 'a person’s page', event: 'a story', place: 'a place',
    hh: 'a home', settings: 'Settings', guide: 'the guide', deck: 'Meet the town', hello: 'the hello card', skipping: 'skipping ahead', founding: 'the years going by',
    welcome: 'the start', time: 'Time', lapse: 'Time-lapse', search: 'Search', towns: 'Your towns', health: 'the Town health check', news: 'What’s new', testing: 'Testing',
    tproblem: 'a problem', tflag: 'a flag', coming: 'Coming up', secrets: 'Only you know', badblood: 'Bad blood', notes: 'Notes', diary: 'a diary', talk: 'a talk', weather: 'the weather',
    recap: 'the Sunday recap', notify: 'Alerts', threads: 'Threads', families: 'Families', records: 'Records', history: 'a place’s past', year: 'a year', legends: 'Legends', milford: 'the town next door' };
  const scrWord = (id) => SCR[id] || 'a page';
  // What a tap was, in words: "Catch up, card 3", "Skip a week".
  function tapWords(t) {
    const s = t[0], a = t[1], g = t[2];
    if (a === 'wheel' || (a === 'go' && SCR[g])) return a === 'wheel' && g === 'catch' ? 'Catch up' : scrWord(g).replace(/^a /, 'A ').replace(/^the /, 'The ');
    if (a === 'back') return 'Back';
    if (a === 'skipd') return +g === 1 ? 'Skip a day' : +g === 7 ? 'Skip a week' : 'Skip ' + g + ' days';
    if (a === 'skip2' || a === 'skip') return 'Skip ' + (+g === 1 ? 'a year' : g + ' years');
    if (a === 'nextbig') return 'Until something big';
    if (a === 'ccard') return g === 'next' ? 'Catch up, next card' : g === 'prev' ? 'Catch up, card back' : g === 'list' ? 'Catch up, see as a list' : g === 'cards' ? 'Catch up, see as cards' : 'Catch up, done';
    if (a === 'deck') return 'Meet the town, ' + (g || 'card');
    if (a === 'person') return 'A person';
    if (a === 'event') return 'A story';
    if (a === 'place' || a === 'place2') return 'A place';
    if (a === 'follow') return 'Follow';
    if (a === 'speed' || a === 'setspeed') return 'The clock’s speed';
    if (a === 'pause') return 'Pause';
    if (a === 'closesheet') return 'Close';
    if (a === 'range') return 'Catch up, ' + (g === 'visit' ? 'since you left' : g);
    if (a === 'flag' || a === 'flagsave') return 'Flag';
    return 'A button on ' + scrWord(s);
  }
  // Real time in words: "today at 3:12 pm", "yesterday at 9:05 am", "on Tuesday", "on Dec 3".
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayWord(ms) {
    const d = new Date(ms), n = new Date(Date.now()), a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(n.getFullYear(), n.getMonth(), n.getDate()), k = Math.round((b - a) / 86400000);
    return k <= 0 ? 'today' : k === 1 ? 'yesterday' : k < 7 ? DOW[d.getDay()] : MON[d.getMonth()] + ' ' + d.getDate();
  }
  const hm = (ms) => { const d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm'); };
  function whenWord(ms) { const w = dayWord(ms); return w === 'today' || w === 'yesterday' ? w + ' at ' + hm(ms) : 'on ' + w; }
  // Where a problem happened, in plain words.
  function whereWord(x) {
    const w = String(x.where || '');
    if (w === 'renderer') return 'The app was closed for memory';
    if (w === 'java') return 'The app stopped';
    if (w === 'freeze') return 'The app froze';
    if (/^slow: /.test(w)) return 'The app was slow (' + w.slice(6).toLowerCase() + ')';
    if (w === 'start') return 'While the app opened';
    if (/^founding /.test(w)) return 'While founding ' + w.slice(9);
    if (/^the button /.test(w)) return 'On ' + scrWord(x.screen) + ' (' + tapWords([x.screen, w.slice(11), x.arg]).replace(/^A button on .*/, 'a button').replace(/^(.)/, (c) => c.toLowerCase()) + ')';
    if (w === 'a day of the town') return 'On ' + scrWord(x.screen) + ' (a day of the town)';
    return 'On ' + scrWord(x.screen);
  }
  const timesWord = (x) => (x.n > 1 ? (x.n === 2 ? 'twice' : x.n + ' times') + ' since ' + dayWord(x.first).replace(/^(today|yesterday)$/, (m) => m) : '');

  // ---------- the crash diary (Y83) ----------
  // At most 30 entries, newest first: { id, at, build, sim, day, where, msg, stack, taps, n, first, last, crash, src }
  // (and when, screen, arg). The same where and message again is one entry with n counting up.
  const MAXD = 30, MAXTAPS = 15, taps = [];
  const diary = () => { const d = getJSON('diary', []); return Array.isArray(d) ? d : []; };
  const keepDiary = (d) => { d.sort((a, b) => (b.last || b.at || 0) - (a.last || a.at || 0)); if (d.length > MAXD) d.length = MAXD; put('diary', d); };
  TOOLS.diary = diary;
  TOOLS.taps = () => taps.slice();
  // Every tap is kept, the last 15, in memory only (the tap hook in app.js's click handler).
  A.onAct = (act, arg, screen) => { taps.push([screen, act, arg == null ? null : String(arg).slice(0, 40)]); if (taps.length > MAXTAPS) taps.shift(); };
  function add(d, o) {
    const key = o.where + '|' + o.msg, x = d.find((y) => y.where + '|' + y.msg === key);
    if (x) {
      x.n = (x.n || 1) + (o.n || 1); x.last = Math.max(x.last || x.at || 0, o.last || o.at); x.first = Math.min(x.first || x.at || o.at, o.first || o.at);
      if (o.crash) x.crash = 1; if (o.taps && o.taps.length) x.taps = o.taps; if (o.stack && !x.stack) x.stack = o.stack;
      return x.id;
    }
    const e = Object.assign({ id: newId('d'), at: Date.now(), build: A.BUILD, sim: ST.SIM, day: -1, where: '', msg: '', stack: '', taps: [], n: 1, crash: 0, src: 'js' }, o);
    e.first = e.first || e.at; e.last = e.last || e.at; d.unshift(e); return e.id;
  }
  // A problem, from anywhere in the app (A.note calls this). Answers the entry's id.
  TOOLS.log = (err, where, when, crash) => {
    const T = ST.T, d = diary(), msg = String(err && err.message || err || 'unknown').slice(0, 300);
    const stack = String(err && err.stack || '').split('\n').slice(0, 6).join('\n').slice(0, 1500), last = taps[taps.length - 1];
    const w = String(where || 'page'), btnAct = /^the button /.test(w) ? w.slice(11) : null;
    const id = add(d, { at: Date.now(), day: T ? T.day : -1, where: w, when: when || '', msg: msg, stack: stack, taps: taps.slice(), crash: crash ? 1 : 0, screen: V.screen, arg: btnAct && last && last[1] === btnAct ? last[2] : null });
    keepDiary(d); return id;
  };
  TOOLS.entry = (id) => { const x = diary().find((y) => y.id === id); return x ? Object.assign({ when: x.day >= 0 && ST.T && ST.dateStr ? ST.dateStr(x.day) : '' }, x) : null; };
  // The page's own errors, outside any button or day of the town (index.html's first script kept the early ones).
  // The same error over and over (every frame, say) is written once every 2 s at most, so it can't slow the app down.
  let lastPage = '', lastPageAt = 0;
  function pageErr(m, s) {
    const k = String(m), t = Date.now(); if (k === lastPage && t - lastPageAt < 2000) return; lastPage = k; lastPageAt = t;
    try { const id = TOOLS.log({ message: m, stack: s }, 'page', '', 0); S.err = id; A.saveSettings(); } catch (e) { /* never loop */ }
  }
  // The Java side's diary (files/tools/diary-java.json), merged in and then cleared. A freeze that never got its answer
  // means the app was closed while frozen: that counts as a crash.
  function mergeJava(d) {
    const s = A.nat('diaryJava'); if (!s) return 0;
    let l = []; try { l = JSON.parse(s); } catch (e) { l = []; }
    if (!Array.isArray(l)) l = [];
    l.slice().reverse().forEach((j) => {
      if (!j || typeof j !== 'object') return;
      const where = j.where || 'java', open = (where === 'freeze' || /^slow: /.test(where)) && /^no answer/.test(j.msg || '');
      add(d, { at: +j.at || Date.now(), where: where, msg: String(j.msg || '').slice(0, 300), stack: String(j.stack || '').split('\n').slice(0, 6).join('\n'), crash: j.crash || open ? 1 : 0, src: 'java', taps: [], screen: null });
    });
    A.nat('diaryClear'); return l.length;
  }
  // Run once, right after the app's first draw: the old S.err of an older build, errors from before the app started,
  // and the Java diary all go into the diary; from then on page errors are logged directly.
  TOOLS.open = () => {
    if (TOOLS.opened) return; TOOLS.opened = true;
    const d = diary(); let n = 0;
    if (S.err && typeof S.err === 'object') { const e = S.err; S.err = add(d, { at: +e.at || Date.now(), where: e.where || 'page', when: e.when || '', msg: String(e.msg || '').slice(0, 300), stack: String(e.stack || '').split('\n').slice(0, 6).join('\n'), build: e.build || A.BUILD, crash: e.crash ? 1 : 0, screen: null }); n++; }
    (window.__errs || []).forEach((e) => { add(d, { at: e.at, where: 'start', msg: String(e.msg || '').slice(0, 300), stack: String(e.stack || '').split('\n').slice(0, 6).join('\n'), screen: null }); n++; });
    if (window.__errs) window.__errs.length = 0;
    window.__errLog = pageErr;
    n += mergeJava(d);
    if (n) { keepDiary(d); A.saveSettings(); }
    if (V.screen === 'town' && !V.busy && UI.crashCard(A)) A.draw(false);
  };
  // The phone's freeze watchdog asks every 2 s; an answer means the page is alive.
  TOOLS.ping = (n) => { TOOLS.pinged = Date.now(); return n; };
  // The watchdog's late answer: the page was stuck for secs seconds (label: the long job it was in, if any).
  TOOLS.froze = (secs, label) => {
    const d = diary(); mergeJava(d);
    const last = taps[taps.length - 1], msg = 'froze for ' + secs + ' s on ' + scrWord(V.screen) + (last ? ' after ' + last[1] : '') + (label ? ' (' + label + ')' : '');
    const x = d.find((y) => (y.where === 'freeze' || /^slow: /.test(y.where)) && /^no answer/.test(y.msg) && Date.now() - y.last < 10 * 60000);
    if (x) { x.msg = msg; x.taps = taps.slice(); x.crash = 0; } else add(d, { where: label ? 'slow: ' + label : 'freeze', msg: msg, taps: taps.slice(), screen: V.screen });
    keepDiary(d);
  };
  // The crash card: the newest entry where the app died or the town stopped, from before this start, not yet dismissed.
  const lastCrash = () => diary().filter((x) => x.crash && (x.last || x.at) < (A.t0 || 0) && (x.last || x.at) > (S.crashSeen || 0)).sort((a, b) => b.last - a.last)[0] || null;
  UI.crashCard = (A) => {
    const x = lastCrash(); if (!x) return '';
    return '<div class="card hot crashcard"><div class="ctitle">Something went wrong last time.</div><p class="ctext">' + esc(whereWord(x) + ', ' + whenWord(x.last) + (x.n > 1 ? ' (' + timesWord(x) + ')' : '') + '. Sending it helps get it fixed.') + '</p>'
      + '<div class="acts">' + btn('crashsend', x.id, 'btn small primary', 'Send') + btn('crashok', null, 'btn small', 'Dismiss') + '</div></div>';
  };
  // One entry as plain text, for sending.
  function entryText(x) {
    return ['Problem: ' + whereWord(x) + ' (' + x.where + '), ' + new Date(x.last || x.at).toISOString() + (x.n > 1 ? ', ' + x.n + ' times since ' + new Date(x.first).toISOString() : ''),
      'Build ' + x.build + ' · town rules version ' + x.sim + (x.day >= 0 ? ' · town day ' + x.day : '') + ' · from ' + (x.src || 'js') + (x.crash ? ' · the app or the town stopped' : ''),
      x.msg, x.stack || '', x.taps && x.taps.length ? 'Taps before it: ' + x.taps.map((t) => t[0] + ' ' + t[1] + (t[2] != null ? ' ' + t[2] : '')).join(' > ') : ''].filter((l) => l !== '').join('\n');
  }
  TOOLS.entryText = entryText;

  // ---------- "That felt wrong" (Y80) ----------
  // At most 100 flags, newest first: { id, at, build, sim, why, note, text, screen, path, who, evs, day, min, moment, err, town }.
  // The newest 5 keep a copy of the town at that moment (flagm-<id>, gzipped on the phone; none in a desktop browser).
  const MAXF = 100, MAXM = 5;
  const WHY = [['sense', 'Didn’t make sense'], ['person', 'Wrong person'], ['often', 'Too often'], ['dark', 'Too dark'], ['boring', 'Boring'], ['broken', 'Looks broken'], ['other', 'Other']];
  const whyWord = (k) => (WHY.find((w) => w[0] === k) || WHY[6])[1];
  const flags = () => { const f = getJSON('flags', []); return Array.isArray(f) ? f : []; };
  TOOLS.flags = flags;
  function keepFlags(f) {
    if (f.length > MAXF) f.splice(MAXF).forEach((x) => { if (x.moment) del(x.moment); });
    let m = 0; f.forEach((x) => { if (x.moment && ++m > MAXM) { del(x.moment); x.moment = null; } });
    return put('flags', f);
  }
  const HOLD = '.row, .erow, .prow, .card, p, li, .hero, .bub, h1, h2';
  const NOHOLD = '[data-drag], .deck, .cdeck, input, textarea, select, .bigtext, .stop, #tabbar, .flagsheet, [contenteditable]';
  const ids = (el, sel, attr) => { const out = []; if (!el) return out; const all = (el.matches && el.matches(sel) ? [el] : []).concat(Array.prototype.slice.call(el.querySelectorAll(sel))); all.forEach((x) => { const v = x.getAttribute(attr); if (v != null) String(v).split(',').forEach((s) => { const n = +s; if (s !== '' && !isNaN(n) && out.indexOf(n) < 0) out.push(n); }); }); return out; };
  // Where the player is, enough to open the same place again.
  const pathNow = () => ({ stack: V.stack.map((s) => [s.screen, s.arg == null ? null : s.arg]), screen: [V.screen, V.arg == null ? null : V.arg], ccard: V.ccard || 0, range: V.range || null, pf: V.pf || null, tab: V.tab || null, nseg: V.nseg || null });
  let pending = null;
  // Open the flag sheet for an element (a held row, or the page itself from the corner flag).
  TOOLS.flagFor = (el) => {
    if (!ST.T || V.busy) return;
    const T = ST.T, text = String(el ? el.innerText || el.textContent || '' : '').replace(/\s+/g, ' ').trim().slice(0, 300);
    const who = ids(el, '[data-act="person"], [data-act="tie"]', 'data-arg'); if (V.screen === 'person' && V.arg != null && who.indexOf(+V.arg) < 0) who.unshift(+V.arg);
    const evs = ids(el, '[data-act="event"]', 'data-arg'); ids(el, '[data-ev]', 'data-ev').forEach((i) => { if (evs.indexOf(i) < 0) evs.push(i); }); if (V.screen === 'event' && V.arg != null && evs.indexOf(+V.arg) < 0) evs.unshift(+V.arg);
    const d = diary()[0];
    // The copy of the town is taken now, so it is the moment that felt wrong; it is only written if the flag is kept.
    let copy = null; if (onPhone()) { try { copy = (ST.packLight || ST.pack)(); } catch (e) { copy = null; } }
    pending = { id: newId('f'), at: Date.now(), build: A.BUILD, sim: ST.SIM, why: null, note: '', text: text, screen: V.screen, path: pathNow(), who: who.slice(0, 8), evs: evs.slice(0, 8), day: T.day, min: Math.round(T.min || 0), moment: null, err: d && Date.now() - (d.last || d.at) < 120000 ? d.id : null, town: A.firstKey(), step: null, copy: copy };
    A.openSheet('<h2>What felt off?</h2>' + (text ? '<p class="flagq">' + esc(text) + '</p>' : '') + LOOK.chips(WHY.map((w) => [w[0], w[1]]), null, 'flagpick', 'flagchips')
      + '<textarea id="flagnote" class="inp area" maxlength="300" placeholder="Anything to add? (optional)" aria-label="Anything to add?"></textarea>'
      + btn('flagsave', null, 'wide solid', 'Keep it') + '<p class="hint">Kept on this phone, in Settings, Testing, until you send it. Your town isn’t changed.</p>', 'flagsheet');
    A.buzz('lift');
  };
  TOOLS.pending = () => pending;
  function saveFlag() {
    const p = pending; if (!p) return null; pending = null;
    const nt = document.querySelector('#flagnote'), f = Object.assign({}, p); delete f.copy;
    f.why = f.why || 'other'; f.note = String(nt ? nt.value : '').trim().slice(0, 300);
    if (p.copy && onPhone() && put('flagm-' + f.id, p.copy, true)) f.moment = 'flagm-' + f.id;
    const l = flags(); l.unshift(f);
    if (!keepFlags(l)) { if (f.moment) del(f.moment); return null; }
    return f;
  }
  TOOLS.saveFlag = saveFlag;

  // Holding: 500 ms without moving more than 8 px opens the flag sheet for what is under the finger, and the click
  // that follows is swallowed, so a held row doesn't also open. Never on anything dragged (the deck, Catch up's cards,
  // the map, sliders), on text that can be selected, or on the tab bar.
  let hold = null, swallow = false, swallowUntil = 0;
  const holdOff = () => { if (hold) { clearTimeout(hold.timer); if (hold.el) hold.el.classList.remove('held'); hold = null; } };
  document.addEventListener('pointerdown', (e) => {
    holdOff(); swallow = false;
    if (e.button > 0 || e.isPrimary === false || !ST.T || V.busy) return;
    const t = e.target; if (!t || !t.closest || t.closest(NOHOLD) || !t.closest('#screen, #sheet .sbody')) return;
    const el = t.closest(HOLD); if (!el) return;
    hold = { x: e.clientX, y: e.clientY, el: el, id: e.pointerId };
    hold.timer = setTimeout(() => {
      if (!hold || !el.isConnected) { holdOff(); return; }
      hold = null; swallow = true;
      try { const s = window.getSelection && window.getSelection(); if (s && s.removeAllRanges) s.removeAllRanges(); } catch (x) { /* none */ }
      TOOLS.flagFor(el);
    }, 500);
  }, true);
  document.addEventListener('pointermove', (e) => { if (hold && e.pointerId === hold.id && Math.abs(e.clientX - hold.x) + Math.abs(e.clientY - hold.y) > 8) holdOff(); }, true);
  document.addEventListener('pointerup', () => { holdOff(); if (swallow) { swallow = false; swallowUntil = Date.now() + 400; } }, true);
  document.addEventListener('pointercancel', () => { holdOff(); }, true);
  document.addEventListener('scroll', () => { holdOff(); }, { capture: true, passive: true });
  // A long press in an Android WebView also opens the phone's own menu: not while holding to flag.
  document.addEventListener('contextmenu', (e) => { if (hold || swallow || Date.now() < swallowUntil) e.preventDefault(); }, true);
  window.addEventListener('click', (e) => { if (swallow || Date.now() < swallowUntil) { swallow = false; swallowUntil = 0; e.preventDefault(); e.stopPropagation(); } }, true);

  // ---------- Settings, Testing ----------
  const head = (eye, title, small) => LOOK.topbar({ back: true, eye: eye, title: title, small: !!small });
  const label = (t, n, right) => LOOK.label(esc(t), n, right);
  const flagWhere = (f) => { const p = f.path || {}, s = p.screen ? p.screen[0] : f.screen; return s === 'catch' && !S.clist ? 'Catch up, card ' + ((p.ccard || 0) + 1) : scrWord(s).replace(/^(.)/, (c) => c.toUpperCase()); };
  const flagRow = (f) => LOOK.row({ act: 'tflag', arg: f.id, icon: 'flag', title: esc(flagWhere(f) + ' · ' + whyWord(f.why)), sub: esc((f.note ? '‘' + f.note + '’' : f.text ? '‘' + f.text.slice(0, 80) + (f.text.length > 80 ? '…' : '') + '’' : '') + (f.note || f.text ? ' · ' : '') + dayWord(f.at)) });
  const probRow = (x) => LOOK.row({ act: 'tprob', arg: x.id, icon: 'bolt', title: esc(whereWord(x)), sub: esc(whenWord(x.last || x.at).replace(/^on /, '') + (x.n > 1 ? ' · ' + (x.n === 2 ? 'twice' : x.n + ' times') : '')) });
  UI.testing = (A) => {
    const d = diary(), f = flags();
    let h = head('Town · settings', 'Testing');
    h += '<p class="ctext">What went wrong on this phone, and anything you flagged. Send them so they can be fixed. Nothing here changes your town.</p>';
    h += label('Problems', d.length || null) + (d.length ? '<div class="list boxed">' + d.map(probRow).join('') + '</div>' : '<p class="hint">No problems on record.</p>');
    h += label('Flags', f.length || null);
    h += '<p class="hint">Hold any line, row or card that feels wrong for a moment, or tap the small flag beside the “?” at the top of a page.</p>';
    if (f.length) h += '<div class="list boxed">' + f.map(flagRow).join('') + '</div>' + btn('flagsend', null, 'wide', LOOK.icon('share', 'sm') + 'Send all') + btn('flagclear', null, 'wide danger', 'Clear all');
    return h;
  };
  UI.tproblem = (A) => {
    const x = diary().find((y) => y.id === A.V.arg);
    if (!x) return head('Testing', 'Problem') + '<p class="hint">That problem is no longer kept.</p>';
    let h = head('Testing · problem', whereWord(x), true);
    h += '<p class="ctext">' + esc(whenWord(x.last || x.at).replace(/^(.)/, (c) => c.toUpperCase()) + (x.n > 1 ? ', ' + timesWord(x) : '') + '. Build ' + x.build + (x.day >= 0 && ST.dateStr ? ', in town ' + ST.dateStr(x.day) : '') + '.') + '</p>';
    h += '<div class="card"><div class="lbl">What the app said</div><div class="ctext">' + esc(x.msg || '(nothing)') + '</div>' + (x.stack ? '<div class="tcode">' + esc(x.stack) + '</div>' : '') + '</div>';
    if (x.taps && x.taps.length) h += label('What you tapped before') + '<ol class="gl taps">' + x.taps.map((t) => '<li>' + esc(tapWords(t)) + '</li>').join('') + '</ol>';
    return h + btn('probsend', x.id, 'wide solid', LOOK.icon('share', 'sm') + 'Send');
  };
  UI.tflag = (A) => {
    const f = flags().find((y) => y.id === A.V.arg), T = ST.T;
    if (!f) return head('Testing', 'Flag') + '<p class="hint">That flag is no longer kept.</p>';
    const same = !!T && f.town === A.firstKey();
    let h = head('Testing · flag', whyWord(f.why));
    h += '<p class="ctext">' + esc(flagWhere(f) + ', ' + whenWord(f.at) + (same && ST.dateStr ? '. In town: ' + ST.dateStr(f.day) : '') + '.') + '</p>';
    if (f.text) h += '<p class="flagq">' + esc(f.text) + '</p>';
    if (f.note) h += '<div class="card"><div class="lbl">Your note</div><div class="ctext">' + esc(f.note) + '</div></div>';
    const ppl = same ? (f.who || []).map((id) => T.P[id]).filter((p) => p) : [];
    if (ppl.length) h += label('Who it was about') + '<div class="who">' + ppl.map((p) => btn('person', p.id, 'fchip facechip', LOOK.face(p, 28, { ring: false }) + esc(ST.full(p)))).join('') + '</div>';
    h += btn('flagopen', f.id, 'wide solid', 'Open where it was') + btn('flagsend', f.id, 'wide', LOOK.icon('share', 'sm') + 'Send') + btn('flagdel', f.id, 'wide danger', 'Delete');
    if (!same) h += '<p class="hint">That was a different town.</p>';
    return h;
  };
  // Settings: a Testing group after The town.
  const settings0 = UI.settings;
  UI.settings = (A) => {
    const h = settings0(A), n = diary().length, m = flags().length, i = h.lastIndexOf('<p class="hint">Town seed');
    const g = LOOK.label('Testing') + '<div class="card sgroup">' + LOOK.row({ act: 'go', arg: 'testing', icon: 'flag', title: 'Problems and flags', sub: esc((n ? n + (n === 1 ? ' problem' : ' problems') : 'No problems') + ' · ' + (m ? m + (m === 1 ? ' flag' : ' flags') : 'no flags')) }) + '<p class="hint">Hold anything that feels wrong for a moment to flag it.</p></div>';
    return i < 0 ? h + g : h.slice(0, i) + g + h.slice(i);
  };
  // The health check's page: how many problems are kept, and the way to them.
  UI.testingLink = () => { const n = diary().length; return '<p class="hint">Problems kept: ' + n + '</p>' + btn('go', 'testing', 'wide', LOOK.icon('flag', 'sm') + 'Testing: problems and flags'); };
  // The "?" on these pages opens "Testing on your phone".
  const help0 = UI.helpFor;
  UI.helpFor = (A) => { if (A && A.V && /^(testing|tproblem|tflag)$/.test(A.V.screen)) { const i = ST.GUIDE.findIndex((c) => c[0] === 'Testing on your phone'); if (i >= 0) return i; } return help0 ? help0(A) : null; };

  // ---------- sending ----------
  const header = () => A.report().split('\n\n')[0];
  function flagText(f) {
    const T = ST.T, same = T && f.town === A.firstKey();
    return ['Flag: ' + whyWord(f.why) + ' · ' + flagWhere(f) + ' · ' + new Date(f.at).toISOString(), 'Build ' + f.build + ' · town rules version ' + f.sim + ' · town day ' + f.day + (same && ST.dateStr ? ' (' + ST.dateStr(f.day) + ')' : '') + ' · ' + f.town + (f.moment ? ' · copy kept' : ''),
      f.text ? 'Text: ' + f.text : '', f.note ? 'Note: ' + f.note : '', f.who && f.who.length ? 'People: ' + f.who.map((id) => (same && T.P[id] ? ST.full(T.P[id]) + ' ' : '') + '#' + id).join(', ') : '',
      f.evs && f.evs.length ? 'Events: ' + f.evs.join(', ') : '', 'Path: ' + JSON.stringify(f.path), f.err ? 'Problem just before: ' + f.err : '', f.step ? 'Tester step: ' + f.step : ''].filter((l) => l !== '').join('\n');
  }
  TOOLS.flagText = flagText;

  // ---------- the buttons ----------
  const add2 = (n, fn) => A.addAct(n, fn);
  add2('flag', () => {
    // The corner flag: the card on top in the deck or Catch up, else the whole page.
    const top = document.querySelector('#screen .pcard[data-d="0"]') || document.querySelector('#screen');
    TOOLS.flagFor(top);
  });
  add2('flagpick', (a) => { if (!pending) return; pending.why = a; document.querySelectorAll('#sheet .flagchips .chip').forEach((c) => { const on = c.dataset.arg === a; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); });
  add2('flagsave', () => { const f = saveFlag(); A.closeSheet(); if (f) { A.toast('Kept. Send it from Settings, Testing.'); A.buzz('confirm'); if (V.screen === 'testing') A.draw(false); } else A.toast('That couldn’t be kept. The phone may be out of storage space.'); });
  add2('flagsend', (a) => { const l = flags().filter((f) => !a || f.id === a); if (!l.length) return; A.share(l.map(flagText).join('\n\n') + '\n\n' + header()); });
  add2('flagclear', (a) => {
    if (a !== 'yes') { A.openSheet('<h2>Clear all flags?</h2><p class="ctext">All ' + flags().length + ' flags and their copies of the town go. Your town isn’t changed.</p>' + btn('flagclear', 'yes', 'wide danger', 'Clear all') + btn('closesheet', null, 'wide', 'Keep them')); return; }
    flags().forEach((f) => { if (f.moment) del(f.moment); }); put('flags', []); A.closeSheet(); A.draw(false); A.toast('Cleared.');
  });
  add2('flagdel', (a) => { const l = flags(), i = l.findIndex((f) => f.id === a); if (i < 0) return; if (l[i].moment) del(l[i].moment); l.splice(i, 1); put('flags', l); A.ACT.back(); });
  add2('flagopen', (a) => {
    const f = flags().find((y) => y.id === a); if (!f) return;
    if (!ST.T || f.town !== A.firstKey()) { A.toast('That was a different town.'); return; }
    const p = f.path || {}, sc = p.screen || [f.screen, null];
    if (!A.screens[sc[0]]) { A.toast('That page can’t be opened again.'); return; }
    A.closeSheet(); A.tab('town');
    V.stack = (p.stack || []).filter((s) => A.screens[s[0]]).map((s) => ({ screen: s[0], arg: s[1], scroll: 0 }));
    V.screen = sc[0]; V.arg = sc[1]; V.ccard = p.ccard || 0; V.caught = false; if (p.range) V.range = p.range; if (p.pf) V.pf = p.pf; if (p.tab) V.tab = p.tab; if (p.nseg) V.nseg = p.nseg;
    A.draw(true);
  });
  add2('tprob', (a) => A.go('tproblem', a));
  add2('tflag', (a) => A.go('tflag', a));
  add2('probsend', (a) => { const x = diary().find((y) => y.id === a); if (x) A.share(A.report() + '\n\n' + entryText(x)); });
  add2('crashsend', (a) => { const x = diary().find((y) => y.id === a) || lastCrash(); S.crashSeen = Date.now(); A.saveSettings(); if (x) A.share(A.report() + '\n\n' + entryText(x)); A.draw(false); });
  add2('crashok', () => { S.crashSeen = Date.now(); A.saveSettings(); A.draw(false); });

  TOOLS.open();
})();
