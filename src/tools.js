// Small Town: the tester's tools. Browser and phone only, like fx.js, and loaded last, after app.js. Never in node,
// never read by the simulation, and it never changes the town: everything it keeps lives in its own storage
// (files/tools/ on the phone through Native.toolPut and the rest, or localStorage 'smalltown.tools.<name>' in a desktop
// browser), never in the town or its save.
//   The crash diary (Y83): every problem the app runs into, with the last taps before it, grouped when it repeats;
//     the Java side (a crash, the page closed for memory, a freeze) is merged in when the app opens. The crash card on
//     Today offers to send it.
//   "That felt wrong" (Y80): hold any line, row or card for a moment (or tap the small flag by the "?") to flag it, with
//     a note; the flag keeps where it was and, on the phone, a copy of the town at that moment.
//   A town in a bottle (Y81): the day log, the player's journal and the start copies kept beside the town, and one file
//     with all of it to send (Settings, Testing), opened on a computer by tests/bottle.js.
//   The twin check (Y82): the Town health check's last row founds seed 7 in a worker and compares it with src/twin.js.
//   The tester's clipboard (Y85): 7 taps on the build number at the foot of Settings open Tester, a checklist of
//     what to try on the phone (this build's try lines from news.js, and the standing steps), each Works, Wrong or Skip.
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

  // ---------- repairs made as old towns open (S0.6, Y75) ----------
  // X.tidy (sim4.js) reports each repair it makes through ST.noteRepair; here each is counted, with the last build that
  // made it: { name: [count, lastBuild] } in the tools storage 'repairs'. The town itself is never touched.
  const REPW = { nickname: 'a nickname that didn’t fit', toptwice: 'two people in a one-person job', bypassflag: 'an old council record about the bypass',
    dollarflag: 'an old council record about the dollar store', dollarlot: 'a dollar store permit that never found a lot', secretout: 'a secret everyone knew, still marked Only you know' };
  TOOLS.repairWord = (k) => REPW[k] || 'an old record';
  TOOLS.repairs = () => getJSON('repairs', {});
  // Each town counts once per kind of repair: a copy that is opened again without being saved (the kept day you arrived,
  // opened by every health check; a kept town or restore point opened twice) needs the same repairs again, and those are
  // not counted twice. 'repairSeen' keeps the towns' seed:start:kind already counted (the last 200); every repair of a
  // kind made while that one town is open still counts.
  let openT = null, openK = {};
  ST.noteRepair = (name) => {
    try {
      const T = ST.T, key = T ? T.seed + ':' + T.start + ':' + name : name;
      if (T !== openT) { openT = T; openK = {}; }
      if (!openK[key]) { const seen = getJSON('repairSeen', []); if (seen.indexOf(key) >= 0) return; seen.push(key); put('repairSeen', seen.slice(-200)); openK[key] = 1; }
      const r = TOOLS.repairs(), o = r[name] || [0, '']; r[name] = [o[0] + 1, String(A.BUILD)]; put('repairs', r);
    } catch (e) { /* the tools never stop the town */ }
  };
  // Repairs made while the town opened, before this file was loaded.
  (ST.repairsWaiting || []).splice(0).forEach((x) => ST.noteRepair(x[0], x[1]));

  // ---------- words ----------
  // Screen ids in the player's words (CLAUDE.md, the tab words), never the id itself.
  const SCR = { town: 'Today', people: 'People', map: 'Map', paper: 'News', more: 'Town', catch: 'Catch up', person: 'a person’s page', event: 'a story', place: 'a place',
    hh: 'a home', settings: 'Settings', guide: 'the guide', deck: 'Meet the town', hello: 'the hello card', skipping: 'skipping ahead', founding: 'the years going by',
    welcome: 'the start', time: 'Time', lapse: 'Time-lapse', search: 'Search', towns: 'Your towns', health: 'the Town health check', news: 'What’s new', testing: 'Testing', tester: 'Tester',
    tproblem: 'a problem', tflag: 'a flag', coming: 'Coming up', secrets: 'Only you know', badblood: 'Bad blood', notes: 'Notes', diary: 'a diary', talk: 'a talk', weather: 'the weather',
    recap: 'the Sunday recap', notify: 'Alerts', threads: 'Threads', families: 'Families', records: 'Records', history: 'a place’s past', year: 'a year', legends: 'Legends', sayings: 'Sayings', milford: 'the town next door' };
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
    if (a === 'speed' || a === 'setspeed' || a === 'slowgo' || a === 'slowok') return 'The clock’s speed';
    if (a === 'pause') return 'Pause';
    if (a === 'closesheet') return 'Close';
    if (a === 'range') return 'Catch up, ' + (g === 'visit' ? 'since you left' : g);
    if (a === 'flag' || a === 'flagsave') return 'Flag';
    if (a === 'tstep') return 'Tester, ' + ({ ok: 'Works', wrong: 'Wrong', skip: 'Skip' }[String(g).split('|')[1]] || 'a step');
    if (a === 'buildtap') return 'The build number';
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
  // Only plain words lose their capital inside a sentence; names of things (Catch up, Meet the town, Skip a week) keep it.
  const LOWER = /^(A|The|Back|Follow|Pause|Close|Flag)\b/;
  // Where a problem happened, in plain words.
  function whereWord(x) {
    const w = String(x.where || '');
    if (w === 'renderer') return 'The app was closed for memory';
    if (w === 'java') return 'The app stopped';
    if (w === 'freeze') return 'The app froze';
    if (/^slow: /.test(w)) return 'The app was slow (' + w.slice(6).toLowerCase() + ')';
    if (w === 'start') return 'While the app opened';
    if (/^founding /.test(w)) return 'While founding ' + w.slice(9);
    if (/^the button /.test(w)) return 'On ' + scrWord(x.screen) + ' (' + tapWords([x.screen, w.slice(11), x.arg]).replace(/^A button on .*/, 'a button').replace(LOWER, (c) => c.toLowerCase()) + ')';
    if (w === 'a day of the town') return 'On ' + scrWord(x.screen) + ' (a day of the town)';
    return 'On ' + scrWord(x.screen);
  }
  // "3 times today", "twice since yesterday", "3 times since Tuesday".
  const timesWord = (x) => { if (!(x.n > 1)) return ''; const k = x.n === 2 ? 'twice' : x.n + ' times', w = dayWord(x.first || x.at); return w === 'today' ? k + ' today' : k + ' since ' + w; };
  TOOLS.whereWord = whereWord;

  // ---------- the crash diary (Y83) ----------
  // At most 30 entries, newest first: { id, at, build, sim, day, where, msg, stack, taps, n, first, last, crash, src }
  // (and when, screen, arg). The same where and message again is one entry with n counting up.
  const MAXD = 30, MAXTAPS = 15, taps = [];
  const diary = () => { const d = getJSON('diary', []); return Array.isArray(d) ? d : []; };
  const keepDiary = (d) => { d.sort((a, b) => (b.last || b.at || 0) - (a.last || a.at || 0)); if (d.length > MAXD) d.length = MAXD; put('diary', d); };
  TOOLS.diary = diary;
  TOOLS.taps = () => taps.slice();
  // Every tap is kept, the last 15, in memory only (the tap hook in app.js's click handler).
  // Right after the tap has done its work, what it changed for the player (a follow, a new name) is noted for the journal.
  A.onAct = (act, arg, screen) => { taps.push([screen, act, arg == null ? null : String(arg).slice(0, 40)]); if (taps.length > MAXTAPS) taps.shift(); Promise.resolve().then(() => { try { if (TOOLS.sync) TOOLS.sync(); } catch (e) { /* never in the way */ } }); };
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
  TOOLS.ping = (n) => { TOOLS.pinged = Date.now(); if (A.timersGo) A.timersGo(); return n; };
  // The watchdog's late answer: the page was stuck for secs seconds (label: the long job it was in, if any).
  TOOLS.froze = (secs, label) => {
    const d = diary(); mergeJava(d);
    const last = taps[taps.length - 1], msg = 'froze for ' + secs + ' s on ' + scrWord(V.screen) + (last ? ' after ' + last[1] : '') + (label ? ' (' + label + ')' : '');
    const x = d.find((y) => (y.where === 'freeze' || /^slow: /.test(y.where)) && /^(no answer|answered after)/.test(y.msg) && Date.now() - y.last < 10 * 60000);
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
  // The words of a held element, its parts kept apart: "Cecil Oakes · Retired stylist · 89 · Grieving". A sentence
  // (a paragraph, a story line) is kept whole; pictures, faces and the "?" are left out.
  const PROSE = 'p, li, h1, h2, h3, .ctext, .etext, .bub, .ctitle, .pn, .sub1, .chip, .tag';
  const INLINE = 'mark, b, i, em, strong, u, abbr';
  const SKIP = 'svg, .face, [aria-hidden="true"], .topbar, .qmark, .qflag, script, style';
  function textOf(el) {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); return; }
      if (n.nodeType !== 1 || (n.matches && n.matches(SKIP))) return;
      if (n.matches(PROSE) || !n.children.length) { const t = String(n.innerText || n.textContent || '').replace(/\s+/g, ' ').trim(); if (t) out.push(t); return; }
      // Words with a highlight or bold inside stay one part; anything else inside (a tag, a chip) is a part of its own.
      let run = '';
      const flush = () => { const t = run.replace(/\s+/g, ' ').trim(); if (t) out.push(t); run = ''; };
      Array.prototype.forEach.call(n.childNodes, (c) => {
        if (c.nodeType === 3) run += c.textContent;
        else if (c.nodeType === 1 && c.matches(INLINE)) run += c.textContent;
        else { flush(); walk(c); }
      });
      flush();
    };
    walk(el);
    return out.join(' · ');
  }
  TOOLS.textOf = textOf;
  // Where the player is, enough to open the same place again.
  const pathNow = () => ({ stack: V.stack.map((s) => [s.screen, s.arg == null ? null : s.arg]), screen: [V.screen, V.arg == null ? null : V.arg], ccard: V.ccard || 0, range: V.range || null, pf: V.pf || null, tab: V.tab || null, nseg: V.nseg || null });
  let pending = null;
  // Open the flag sheet for an element (a held row, or the page itself from the corner flag).
  // o (the tester's Wrong, Y85): { text, why, step } in place of what is under the finger.
  TOOLS.flagFor = (el, o) => {
    if (!ST.T || V.busy) return;
    o = o || {};
    const T = ST.T, text = String(o.text != null ? o.text : el ? textOf(el) : '').replace(/\s+/g, ' ').trim().slice(0, 300);
    const who = ids(el, '[data-act="person"], [data-act="tie"]', 'data-arg'); if (V.screen === 'person' && V.arg != null && who.indexOf(+V.arg) < 0) who.unshift(+V.arg);
    const evs = ids(el, '[data-act="event"]', 'data-arg'); ids(el, '[data-ev]', 'data-ev').forEach((i) => { if (evs.indexOf(i) < 0) evs.push(i); }); if (V.screen === 'event' && V.arg != null && evs.indexOf(+V.arg) < 0) evs.unshift(+V.arg);
    const d = diary()[0];
    // The copy of the town is taken now, so it is the moment that felt wrong; it is only written if the flag is kept.
    let copy = null; if (onPhone()) { try { copy = (ST.packLight || ST.pack)(); } catch (e) { copy = null; } }
    pending = { id: newId('f'), at: Date.now(), build: A.BUILD, sim: ST.SIM, why: null, note: '', text: text, screen: V.screen, path: pathNow(), who: who.slice(0, 8), evs: evs.slice(0, 8), day: T.day, min: Math.round(T.min || 0), moment: null, whole: o.whole ? 1 : 0, err: d && Date.now() - (d.last || d.at) < 120000 ? d.id : null, town: A.firstKey(), step: o.step || null, copy: copy };
    if (o.why) pending.why = o.why;
    A.openSheet('<h2>' + (o.step ? 'What went wrong?' : 'What felt off?') + '</h2>' + (text ? '<p class="flagq">' + esc(text) + '</p>' : o.whole ? '<p class="flagq">The whole page</p>' : '') + LOOK.chips(WHY.map((w) => [w[0], w[1]]), o.why || null, 'flagpick', 'flagchips')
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
  const flagRow = (f) => LOOK.row({ act: 'tflag', arg: f.id, icon: 'flag', title: esc(flagWhere(f) + ' · ' + whyWord(f.why)), sub: esc((f.note ? '‘' + f.note + '’' : f.text ? '‘' + f.text.slice(0, 80) + (f.text.length > 80 ? '…' : '') + '’' : f.whole ? 'The whole page' : '') + (f.note || f.text || f.whole ? ' · ' : '') + dayWord(f.at)) });
  const probRow = (x) => LOOK.row({ act: 'tprob', arg: x.id, icon: 'bolt', title: esc(whereWord(x)), sub: esc(whenWord(x.last || x.at).replace(/^on /, '') + (x.n > 1 ? ' · ' + (x.n === 2 ? 'twice' : x.n + ' times') : '')) });
  UI.testing = (A) => {
    const d = diary(), f = flags();
    let h = head('Town · settings', 'Testing');
    h += '<p class="ctext">What went wrong on this phone, and anything you flagged. Send them so they can be fixed. Nothing here changes your town.</p>';
    h += label('Problems', d.length || null) + (d.length ? '<div class="list boxed">' + d.map(probRow).join('') + '</div>' : '<p class="hint">No problems on record.</p>');
    h += label('Flags', f.length || null);
    h += '<p class="hint">Hold any line, row or card that feels wrong for a moment, or tap the small flag beside the “?” at the top of a page.</p>';
    if (f.length) h += '<div class="list boxed">' + f.map(flagRow).join('') + '</div>' + btn('flagsend', null, 'wide', LOOK.icon('share', 'sm') + 'Send all') + btn('flagclear', null, 'wide danger', 'Clear all');
    h += label('This phone') + '<div class="list boxed">' + LOOK.row({ act: 'go', arg: 'tclosed', icon: 'moon', title: 'While closed', sub: esc(TOOLS.closedLine()) }) + LOOK.row({ act: 'go', arg: 'tspeed', icon: 'chart', title: 'Speed on this phone', sub: esc(TOOLS.speedLine()) }) + '</div>';
    if (UI.testingMore) h += UI.testingMore();
    return h;
  };
  UI.tproblem = (A) => {
    const x = diary().find((y) => y.id === A.V.arg);
    if (!x) return head('Testing', 'Problem') + '<p class="hint">That problem is no longer kept.</p>';
    let h = head('Testing · problem', whereWord(x), true);
    h += '<p class="ctext">' + esc(whenWord(x.last || x.at).replace(/^(.)/, (c) => c.toUpperCase()) + (x.n > 1 ? ', ' + timesWord(x) : '') + '. Build ' + x.build + (x.day >= 0 && ST.dateStr ? ', in town ' + ST.dateStr(x.day) : '') + '.') + '</p>';
    h += '<div class="card"><div class="lbl">What the app said</div><div class="ctext">' + esc(x.msg || '(nothing)') + '</div>' + (x.stack ? '<details class="tmore"><summary>Details for the computer</summary><div class="tcode">' + esc(x.stack) + '</div></details>' : '') + '</div>';
    if (x.taps && x.taps.length) h += label('What you tapped before, the last one at the bottom') + '<ol class="gl taps">' + x.taps.map((t) => '<li>' + esc(tapWords(t)) + '</li>').join('') + '</ol>';
    return h + btn('probsend', x.id, 'wide solid', LOOK.icon('share', 'sm') + 'Send');
  };
  UI.tflag = (A) => {
    const f = flags().find((y) => y.id === A.V.arg), T = ST.T;
    if (!f) return head('Testing', 'Flag') + '<p class="hint">That flag is no longer kept.</p>';
    const same = !!T && f.town === A.firstKey();
    let h = head('Testing · flag', whyWord(f.why));
    h += '<p class="ctext">' + esc(flagWhere(f) + ', ' + whenWord(f.at) + (same && ST.dateStr ? '. In town: ' + ST.dateStr(f.day) : '') + '.') + '</p>';
    if (f.text) h += '<p class="flagq">' + esc(f.text) + '</p>';
    else if (f.whole) h += '<p class="flagq">The whole page</p>';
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
    const g = LOOK.label('Testing') + '<div class="card sgroup">' + LOOK.row({ act: 'go', arg: 'testing', icon: 'flag', title: 'Problems and flags', sub: esc((n ? n + (n === 1 ? ' problem' : ' problems') : 'No problems') + ' · ' + (m ? m + (m === 1 ? ' flag' : ' flags') : 'no flags') + ' · send your town') }) + (S.tester ? LOOK.row({ act: 'go', arg: 'tester', icon: 'check', title: 'Tester', sub: esc(TOOLS.testerLine()) }) : '') + '<p class="hint">Hold anything that feels wrong for a moment to flag it.</p></div>';
    return i < 0 ? h + g : h.slice(0, i) + g + h.slice(i);
  };
  // The health check's page: how many problems are kept, and the way to them.
  UI.testingLink = () => { const n = diary().length; return '<p class="hint">Problems kept: ' + n + '</p>' + btn('go', 'testing', 'wide', LOOK.icon('flag', 'sm') + 'Testing: problems and flags'); };
  // The "?" on these pages opens "Testing on your phone".
  const help0 = UI.helpFor;
  UI.helpFor = (A) => { if (A && A.V && /^(testing|tproblem|tflag|tester|tclosed|tspeed)$/.test(A.V.screen)) { const i = ST.GUIDE.findIndex((c) => c[0] === 'Testing on your phone'); if (i >= 0) return i; } return help0 ? help0(A) : null; };

  // ---------- sending ----------
  const header = () => A.report().split('\n\n')[0];
  function flagText(f) {
    const T = ST.T, same = T && f.town === A.firstKey();
    return ['Flag: ' + whyWord(f.why) + ' · ' + flagWhere(f) + ' · ' + new Date(f.at).toISOString(), 'Build ' + f.build + ' · town rules version ' + f.sim + ' · town day ' + f.day + (same && ST.dateStr ? ' (' + ST.dateStr(f.day) + ')' : '') + ' · ' + f.town + (f.moment ? ' · copy kept' : ''),
      f.text ? 'Text: ' + f.text : '', f.note ? 'Note: ' + f.note : '', f.who && f.who.length ? 'People: ' + f.who.map((id) => (same && T.P[id] ? ST.full(T.P[id]) + ' ' : '') + '#' + id).join(', ') : '',
      f.evs && f.evs.length ? 'Events: ' + f.evs.join(', ') : '', 'Path: ' + JSON.stringify(f.path), f.err ? 'Problem just before: ' + f.err : '', f.step ? 'Tester step: ' + f.step : ''].filter((l) => l !== '').join('\n');
  }
  TOOLS.flagText = flagText;

  // ---------- the bottle's logs (Y81): the day log, the player's journal and the start copies ----------
  // Kept per town (its seed and start day, as a file name): the day log 'dl-<town>' ([day, build, fingerprint, k] at a save,
  // at most once every 30 town days, the last 400) and the journal 'jr-<town>' ([day, 'f', id, 1 or 0] for a follow or
  // unfollow, [day, 'w', id, 1 or 0] for a story followed, [day, 'n', name] for a new name; the last 2,000). k is how many
  // journal entries of that day came before the fingerprint, so the computer can play them back in the same order.
  // On the phone, also a start copy 'seg-<town>-b<build>' the first time a build opens a town and after every load
  // (a rewind, a restore point, a kept town, a file), gzipped; the newest 4 ('segs' lists them with their day and k).
  // The journal is written at saves only, so it never holds a change the saved town doesn't have.
  const MAXDL = 400, MAXJ = 2000, MAXSEG = 4, DLGAP = 30;
  const tk = (k) => String(k || '').replace(/-/g, 'm').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'town';
  const btag = () => String(A.BUILD).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'dev';
  const listOf = (n) => { const l = getJSON(n, []); return Array.isArray(l) ? l : []; };
  const dlName = (key) => 'dl-' + tk(key), jrName = (key) => 'jr-' + tk(key);
  TOOLS.dayLog = (key) => listOf(dlName(key || A.firstKey()));
  TOOLS.journal = (key) => listOf(jrName(key || A.firstKey()));
  TOOLS.segs = () => listOf('segs');
  let snap = null, pend = [];
  const look = (T) => ({ T: T, key: A.firstKey(), f: (T.follow || []).slice(), w: (T.watch || []).slice(), n: T.name });
  // Who is gone from a list and who is new on it (newest first, as the app puts them), as journal entries.
  function diffList(day, kind, a, b, out) {
    a.forEach((id) => { if (b.indexOf(id) < 0) out.push([day, kind, id, 0]); });
    for (let i = b.length - 1; i >= 0; i--) if (a.indexOf(b[i]) < 0) out.push([day, kind, b[i], 1]);
  }
  // What the player changed on the town since the last look: kept until the next save writes it.
  function sync() {
    const T = ST.T; if (!T || !T.P || !Array.isArray(T.follow)) return;
    if (!snap || snap.T !== T) { loaded(T); return; }
    const f = T.follow, w = T.watch || [], same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
    if (same(snap.f, f) && same(snap.w, w) && snap.n === T.name) return;
    diffList(T.day, 'f', snap.f, f, pend); diffList(T.day, 'w', snap.w, w, pend);
    if (snap.n !== T.name) pend.push([T.day, 'n', T.name]);
    snap = look(T);
  }
  TOOLS.sync = sync;
  // A town has been opened (or the app has just started): what came after its day goes from the logs, and on the phone
  // its start copy is kept, unless this build opened it before and it carries on from there.
  function loaded(T) {
    const key = A.firstKey(), o = A.open0 && A.open0.T === T ? A.open0 : null, day = o ? o.day : T.day;
    A.open0 = null; pend = []; snap = look(T);
    const dl0 = listOf(dlName(key)), jr0 = listOf(jrName(key)), dl = dl0.filter((e) => e[0] <= day), jr = jr0.filter((e) => e[0] <= day);
    if (dl.length !== dl0.length) put(dlName(key), dl);
    if (jr.length !== jr0.length) put(jrName(key), jr);
    if (!onPhone() || (o && !o.str)) return;
    const l = listOf('segs'), b = String(A.BUILD), mine = l.find((s) => s.key === key && s.build === b);
    if (o && !o.bak && mine && mine.day <= day) return;
    const name = 'seg-' + tk(key) + '-b' + btag();
    let text = o ? o.str : null; if (!text) { try { text = (ST.packLight || ST.pack)(); } catch (e) { return; } }
    if (!put(name, text, true)) return;
    const keep = [], gone = [];
    l.forEach((s) => { if (s.n === name) return; if (s.key === key && (s.build === b || s.day > day)) gone.push(s); else keep.push(s); });
    keep.unshift({ n: name, key: key, build: b, day: day, k: jr.filter((e) => e[0] === day).length, at: Date.now() });
    keep.sort((x, y) => y.at - x.at); keep.splice(MAXSEG).forEach((s) => gone.push(s));
    gone.forEach((s) => { if (s.n !== name) del(s.n); });
    put('segs', keep);
  }
  // At every save of the town: the journal is written, and once every 30 town days the day log gets the town's fingerprint.
  A.onSave = () => {
    sync(); const T = ST.T, s = snap; if (!T || !s || s.T !== T) return;
    let jr = null;
    if (pend.length) { jr = listOf(jrName(s.key)).concat(pend); pend = []; if (jr.length > MAXJ) jr.splice(0, jr.length - MAXJ); put(jrName(s.key), jr); }
    const dl = listOf(dlName(s.key)), last = dl[dl.length - 1];
    if (last && T.day - last[0] < DLGAP) return;
    jr = jr || listOf(jrName(s.key));
    dl.push([T.day, String(A.BUILD), ST.fpTown(T), jr.filter((e) => e[0] === T.day).length]);
    if (dl.length > MAXDL) dl.splice(0, dl.length - MAXDL);
    put(dlName(s.key), dl);
  };
  // Before a day of the town goes by, and right after a tap.
  A.preStep = sync;

  // ---------- the twin check (Y82) ----------
  // The worker (first.js, job 'twin') founds seed 7 just as the computer does before every build and sends its
  // fingerprint at history years 10, 20, 40 and 60; they are compared with src/twin.js. The last 5 answers are kept.
  const MAXTW = 5;
  const twinRes = () => listOf('twin');
  TOOLS.twinResults = twinRes;
  let tw = null;
  TOOLS.twinBusy = () => tw;
  const twinDraw = () => { if (!V.busy && /^(health|testing)$/.test(V.screen)) A.draw(false); };
  TOOLS.twin = (auto, done) => {
    if (tw) return false;
    const W = ST.TWIN, keep = (r) => { const l = twinRes(); l.unshift(Object.assign({ build: String(A.BUILD), at: Date.now(), auto: auto ? 1 : 0 }, r)); if (l.length > MAXTW) l.length = MAXTW; put('twin', l); };
    if (!W || W.sim !== ST.SIM) { keep({ ok: null, none: 1, years: 0 }); twinDraw(); if (done) done(twinRes()[0]); return false; }
    let w = null; try { if (typeof Worker !== 'undefined') w = new Worker('first.js'); } catch (e) { w = null; }
    if (!w) return false;
    const run = tw = { got: [], upto: 0, auto: !!auto };
    const end = (r) => {
      if (tw !== run) return; tw = null; try { w.terminate(); } catch (e) { /* gone */ }
      keep(r); twinDraw(); if (done) done(twinRes()[0]);
      if (auto && r.ok === false) A.toast('This phone made a different town than the computer. See Town health check.');
    };
    w.onmessage = (m) => {
      const d = m.data || {}; if (d.job !== 'twin' || tw !== run) return;
      if (!d.ok) { end({ ok: null, err: String(d.err || 'stopped'), agree: run.upto, years: run.got.length }); return; }
      if (d.none) { end({ ok: null, none: 1, years: 0 }); return; }
      if (d.done) { end({ ok: true, agree: 60, years: run.got.length }); return; }
      run.got.push([d.year, d.fp]);
      if (W.at[d.year] !== d.fp) { end({ ok: false, agree: run.upto, differ: d.year, years: run.got.length, fp: d.fp }); return; }
      run.upto = d.year; twinDraw();
    };
    w.onerror = () => end({ ok: null, err: 'The background worker stopped.', agree: run.upto, years: run.got.length });
    w.postMessage({ job: 'twin' });
    twinDraw(); return true;
  };
  // The answer in words.
  function twinWords(r) {
    if (!r) return null;
    if (r.none) return ['na', 'This build has no twin to compare.'];
    if (r.ok === true) return [true, 'Yes: this phone builds the same town as the computer (checked ' + r.years + ' times through 60 years).'];
    if (r.ok === false) return [false, 'No: ' + (r.agree ? 'they agree to year ' + r.agree + ' and differ by year ' + r.differ : 'they already differ by year ' + r.differ) + '. Share the details.'];
    return [null, 'The check couldn’t finish' + (r.err ? ' (' + r.err + ')' : '') + '. Try again later.'];
  }
  TOOLS.twinWords = twinWords;
  const TAGS = { true: '<span class="tag ok">All good</span>', false: '<span class="tag bad">Problem</span>', na: '<span class="tag">Not for this build</span>', null: '<span class="tag">Not yet</span>' };
  UI.twinCard = (A) => {
    const r = twinRes().find((x) => x.build === String(A.BUILD)), w = r && !tw ? twinWords(r) : null;
    let h = '<div class="card twincard"><div class="ctitle">Does this phone make the same town as the computer? ' + (tw ? TAGS.null : w ? TAGS[w[0]] : '') + '</div>';
    if (tw) h += '<div class="ctext">' + (tw.upto ? 'Checked through year ' + tw.upto + ' of 60.' : 'Founding the twin town…') + '</div>';
    else if (w) h += '<div class="ctext">' + esc(w[1].replace(/ Share the details\.$/, '')) + '</div>';
    else h += '<div class="ctext">It founds a second town in the background, the same one the computer founds before every build, and compares the two. It takes a minute or two. Your town isn’t touched.</div>';
    // One green button: Check this phone the first time, Share the details when the towns differ.
    if (!tw) h += '<div class="acts">' + (w && w[0] === false ? btn('bugshare', null, 'btn small primary', 'Share the details') : '') + btn('twingo', null, 'btn small' + (w ? '' : ' primary'), w ? 'Check again' : 'Check this phone') + '</div>';
    return h + '</div>';
  };
  // The bug report carries the twin's answer for this build.
  const report0 = A.report;
  A.report = () => {
    const s = report0(), r = twinRes().find((x) => x.build === String(A.BUILD)), w = twinWords(r), i = s.indexOf('\n\n');
    if (!w) return s;
    const line = 'Twin check: ' + w[1] + (r.fp ? ' (phone ' + r.fp + ' in year ' + r.differ + ')' : '');
    return i < 0 ? s + '\n' + line : s.slice(0, i) + '\n' + line + s.slice(i);
  };
  // Once per build, by itself: open on Today, nothing touched for 20 s, and the phone charging. No toast unless it differs.
  let idleSince = Date.now();
  document.addEventListener('pointerdown', () => { idleSince = Date.now(); }, true);
  (A.every || setInterval)(() => {
    if (tw || !ST.T || V.busy || document.hidden || V.screen !== 'town' || !A.screens.health) { if (V.screen !== 'town') idleSince = Date.now(); return; }
    if (Date.now() - idleSince < 20000 || twinRes().some((x) => x.build === String(A.BUILD))) return;
    if (A.nat('charging') !== '1') return;
    TOOLS.twin(true);
  }, 5000);

  // ---------- speed on this phone, and what ran while closed (S1.3-C, Y84) ----------
  // The speed log (tools storage 'speed', the last 200): one row a minute while the clock runs fast, from app.js
  // { at, speed, msDay, lag }. The planning log ('plans', the last 100): each time the app is left, what was planned and
  // how long it took. The Java side keeps its own log of what ran while the app was closed (files/tools/closed.json,
  // Native.closedLog): alerts set, alerts and papers shown, the widget updated. Neither touches the town or S.
  const MAXSP = 200, MAXPL = 100;
  TOOLS.speedLog = () => listOf('speed');
  TOOLS.speedRow = (r) => { const l = TOOLS.speedLog(); l.push(r); put('speed', l.slice(-MAXSP)); };
  TOOLS.planRow = (r) => { const l = listOf('plans'); l.push(r); put('plans', l.slice(-MAXPL)); };
  const javaClosed = () => { try { const l = JSON.parse(A.nat('closedLog') || '[]'); return Array.isArray(l) ? l.filter((x) => x && typeof x === 'object' && x.at) : []; } catch (e) { return []; } };
  // Times in plain words (no "ms" or "s"): "under a second", "2 seconds"; a town day's work as how many go by in a second.
  const secs = (ms) => (ms < 1000 ? 'under a second' : Math.round(ms / 1000) === 1 ? 'a second' : Math.round(ms / 1000) + ' seconds');
  const dayW = (ms) => (ms >= 1000 ? 'a town day takes ' + secs(ms) : ms > 500 ? 'about one town day a second' : 'about ' + Math.round(1000 / Math.max(1, ms)) + ' town days a second');
  const NUMW = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const numW = (n) => NUMW[n] || String(n);
  const many = (n, one, more) => (n === 1 ? 'one ' + one : numW(n) + ' ' + more);
  function closedWords(x) {
    if (x.src === 'js') {
      const parts = [];
      if (x.n) parts.push(many(x.n, 'alert', 'alerts'));
      if (x.p) parts.push(many(x.p, 'morning paper', 'morning papers'));
      return ((parts.length ? parts.join(' and ') : 'Nothing') + ' planned').replace(/^(.)/, (c) => c.toUpperCase());
    }
    if (x.k === 'set') return (x.n ? many(x.n, 'alert', 'alerts').replace(/^(.)/, (c) => c.toUpperCase()) + ' set' + (x.late ? ': ' + (x.idle === 1 ? 'one can' : (x.idle ? numW(x.idle) : 'none') + ' can') + ' wake the phone, ' + (x.late === 1 ? 'one comes' : numW(x.late) + ' come') + ' when it wakes' : '') : 'No alerts set');
    if (x.k === 'alert') return x.ch === 'paper' ? 'Morning paper made' : 'An alert shown';
    if (x.k === 'widget') return x.ch === 'alert' ? 'Widget updated with an alert' : x.ch === 'app' ? 'Widget updated as you left' : x.ch === 'self' ? 'Widget updated on its own' : 'Widget updated';
    if (x.k === 'boot') return 'Alerts set again after the phone restarted';
    return 'Something ran';
  }
  // The smaller line under a row: when, and for planning how long it took (and how far it got when it was stopped).
  const closedMore = (x) => whenWord(x.at).replace(/^(.)/, (c) => c.toUpperCase()) + (x.src === 'js' ? ' · planning took ' + secs(x.ms || 0) + (x.cut ? ', stopped after ' + x.days + ' of ' + x.of + ' town days' : '') : '');
  TOOLS.closedRows = () => javaClosed().map((x) => Object.assign({ src: 'java' }, x)).concat(listOf('plans').map((x) => Object.assign({ src: 'js' }, x))).sort((a, b) => b.at - a.at).slice(0, 100);
  TOOLS.closedLine = () => { const l = TOOLS.closedRows(); return l.length ? closedWords(l[0]) + ', ' + whenWord(l[0].at) : 'Nothing yet'; };
  UI.tclosed = (A) => {
    const l = TOOLS.closedRows();
    let h = head('Settings · testing', 'While closed');
    h += '<p class="ctext">When the app is closed it stops working, apart from the alerts and the morning paper it planned as you left. This is what ran, newest first.</p>';
    if (!l.length) return h + '<p class="hint">Nothing yet. Lock the phone for an hour, then look again.</p>';
    return h + '<div class="list boxed">' + l.map((x) => LOOK.row({ icon: x.src === 'js' ? 'clock' : x.k === 'widget' ? 'home' : 'note', title: esc(closedWords(x)), sub: esc(closedMore(x)), chev: false })).join('') + '</div>';
  };
  const spName = (v) => { const x = (A.SPEEDS || []).find((y) => y[0] === v); return x ? x[1] : 'Another speed'; };
  TOOLS.speedLine = () => { const l = TOOLS.speedLog(); if (!l.length) return 'Nothing yet'; const x = l[l.length - 1]; return spName(x.speed) + ': ' + (x.msDay != null ? dayW(x.msDay) : 'no full day') + (x.lag > 0.2 ? ', falling behind' : ''); };
  UI.tspeed = (A) => {
    const l = TOOLS.speedLog();
    let h = head('Settings · testing', 'Speed on this phone');
    h += '<p class="ctext">While the clock runs fast, each minute is noted here: how long a town day took, and whether the clock kept up.</p>';
    if (!l.length) return h + '<p class="hint">Nothing yet. Set the clock to a day, a week or a month a minute and leave it running for a few minutes.</p>';
    const top = Math.max(1, ...l.map((x) => x.msDay || 0));
    h += label('The last ' + l.length + (l.length === 1 ? ' minute' : ' minutes')) + '<div class="card"><div class="spchart" aria-hidden="true">' + l.slice(-60).map((x) => '<i' + (x.lag > 0.2 ? ' class="late"' : '') + ' style="height:' + Math.max(4, Math.round((x.msDay || 0) / top * 100)) + '%"></i>').join('') + '</div><p class="hint">Taller is slower. Red: the clock fell behind.</p></div>';
    const by = {}; l.forEach((x) => { const b = by[x.speed] || (by[x.speed] = { n: 0, ms: 0, md: 0, lag: 0, late: 0 }); b.n++; b.lag += x.lag || 0; if (x.msDay != null) { b.ms += x.msDay; b.md++; } if (x.lag > 0.2) b.late++; });
    h += label('By speed') + '<div class="list boxed">' + Object.keys(by).map(Number).sort((a, b) => a - b).map((k) => { const b = by[k]; return LOOK.row({ icon: 'clock', chev: false, title: esc(spName(k)), sub: esc((b.md ? dayW(Math.round(b.ms / b.md)).replace(/^(.)/, (c) => c.toUpperCase()) : 'No full day') + ' · ' + Math.round(b.lag / b.n * 100) + '% behind on average' + (b.late ? ' · fell behind in ' + many(b.late, 'minute', 'minutes') : '')) }); }).join('') + '</div>';
    return h;
  };

  // ---------- the town in a bottle (Y81) ----------
  // One file with the town, its first day, the logs, flags (with their town copies), problems, the twin's answers and
  // the settings (nothing typed), so the computer can open it (tests/bottle.js). On the phone Java builds it as a zip
  // from the saved files (Native.shareBottle); in a desktop browser it is one JSON file of the header and the town.
  TOOLS.bottleHeader = () => {
    sync(); const T = ST.T, key = A.firstKey();
    let dev = null; try { dev = JSON.parse(A.nat('device') || 'null'); } catch (e) { dev = null; }
    const settings = JSON.parse(JSON.stringify(S)); delete settings.tname;
    return { v: 2, build: String(A.BUILD), sim: ST.SIM, at: Date.now(), device: dev, firstKey: key,
      town: T ? { name: T.name, day: T.day, people: T.live.length, seed: T.seed, start: T.start, off: T.off || 0, sim: T.sim || 1 } : null,
      dl: TOOLS.dayLog(key), jr: TOOLS.journal(key).concat(pend), segs: TOOLS.segs().filter((s) => s.key === key), flags: flags(), diary: diary(),
      speed: TOOLS.speedLog(), closed: TOOLS.closedRows(), tester: TOOLS.results(), repairs: TOOLS.repairs(), twin: twinRes(), settings: settings };
  };
  function bottleOut() {
    if (!ST.T || V.busy) { A.toast('Try again once the town has finished.'); return; }
    A.saveTown();
    const h = TOOLS.bottleHeader(), name = 'smalltown-' + tk(ST.T.name) + '-b' + btag();
    if (window.Native) {
      if (typeof Native.shareBottle !== 'function') { A.toast('This version of the app can’t send a town yet.'); return; }
      // Java zips the files while the page waits: a long job for the watchdog, not a freeze.
      const idle = A.busy('Sending the town', 120000); let r;
      try { r = A.nat('shareBottle', JSON.stringify(h)); } finally { idle(); }
      if (r === 'ok') A.toast('Ready to send.');
      else if (r === 'nofirst') A.toast('The town is too big to send with its first day; it will be checked from today on.');
      else if (r === 'nofirstcopy') A.toast('Ready to send. This town has no copy of its first day, so it will be checked from today on.');
      else A.toast('That couldn’t be made. The phone may be out of storage space.');
      return;
    }
    // A desktop browser: the header and the town in one file, gzipped where the browser can.
    const text = JSON.stringify({ header: h, town: (ST.packLight || ST.pack)() }), save = (blob, ext) => {
      const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name + ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); A.toast('Ready to send.');
    };
    try {
      if (typeof CompressionStream === 'function') new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob().then((b) => save(b, '.json.gz'), () => save(new Blob([text], { type: 'application/json' }), '.json'));
      else save(new Blob([text], { type: 'application/json' }), '.json');
    } catch (e) { A.toast('That couldn’t be made.'); }
  }
  // The Testing page's part: the bottle and the twin.
  const twinLine = () => { const r = twinRes()[0], w = twinWords(r); return tw ? 'Running now' + (tw.upto ? ': checked through year ' + tw.upto + ' of 60' : '') + '.' : w ? w[1].replace(/ Share the details\.$/, '') + (r.build !== String(A.BUILD) ? ' (an older build)' : '') : 'Not checked on this build yet.'; };
  UI.testingMore = () => label('Send this town to be checked')
    + '<p class="hint">One file with your town, your flags and any problems, so it can be checked on a computer. Nothing else from your phone.</p>'
    + btn('bottle', null, 'wide solid', LOOK.icon('share', 'sm') + 'Send this town to be checked')
    + label('Same town as the computer?') + '<p class="ctext">' + esc(twinLine()) + '</p>' + btn('go', 'health', 'wide', 'Town health check');

  // ---------- the tester's clipboard (Y85) ----------
  // Results kept per build, the last 20: { build, device, at, steps: { id: [state, note, flagId] } }, state 'ok', 'wrong'
  // or 'skip'. The steps: this build's try lines (news.js items given as { t, try }) and the standing steps below, the same
  // every build (later stages add their own). A step can be redone: the newest answer counts.
  const MAXB = 20, STATES = { ok: 'Works', wrong: 'Wrong', skip: 'Skip' };
  const GROUPS = [['feel', 'Feel'], ['look', 'Look'], ['phone', 'Phone'], ['alerts', 'Alerts and widget'], ['saving', 'Saving']];
  const BUZZ = ['tick', 'seg', 'click', 'confirm', 'reject', 'heavy', 'lift', 'whoosh'];
  const BUZZW = { tick: 'Tick', seg: 'Switch', click: 'Click', confirm: 'Yes', reject: 'No', heavy: 'Heavy', lift: 'Lift', whoosh: 'Whoosh' };
  const devNow = () => { try { const d = JSON.parse(A.nat('device') || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } };
  const devWords = (d) => {
    if (!d) return 'A computer’s browser';
    const model = String(d.model || 'A phone'), maker = String(d.maker || ''), name = maker && model.toLowerCase().indexOf(maker.toLowerCase()) < 0 ? maker + ' ' + model : model;
    return name + (d.android ? ', Android ' + d.android : '');
  };
  // Small lines read from the phone, shown under a step.
  const diaryLine = () => { const b = String(A.BUILD), l = diary().filter((x) => String(x.build) === b && x.crash); return l.length ? 'The diary has ' + (l.length === 1 ? 'a problem' : l.length + ' problems') + ' from this build where the app stopped. The last: ' + whereWord(l[0]) + ', ' + whenWord(l[0].last || l[0].at) + '.' : 'The diary has nothing from this build where the app stopped.'; };
  const fontLine = () => { const f = +A.nat('fontScale'); return f ? 'This phone’s text size: ' + (Math.round(f * 100) / 100) + ' times normal.' : ''; };
  const widgetLine = () => { const n = +A.nat('widgetCount'); return window.Native ? (n ? n + (n === 1 ? ' widget' : ' widgets') + ' on the home screen.' : 'No widget on the home screen yet.') : ''; };
  const STEPS = TOOLS.STEPS = [
    { id: 'buzz', g: 'feel', t: 'Feel each buzz', how: 'Tap each one below. Each should feel different, and none when buzzes are off in Settings.', more: () => '<div class="chips tbuzz">' + BUZZ.map((k) => btn('tbuzz', k, 'chip', esc(BUZZW[k]))).join('') + '</div>' },
    { id: 'bigtext', g: 'look', t: 'Large text', how: 'Set the phone’s own text size to large, and Settings, Text size to Phone. Nothing should be cut off or overlap.', more: fontLine },
    { id: 'lefty', g: 'look', t: 'Left-handed', how: 'Turn on Left-handed in Settings. Roger and the toasts move to the left.' },
    { id: 'roger', g: 'look', t: 'Roger off', how: 'Turn Roger off in Settings. His lines show as plain text and he is drawn nowhere.' },
    { id: 'calm', g: 'look', t: 'Less motion', how: 'Turn on Less motion in Settings. Pages fade instead of sliding, and nothing keeps moving.' },
    { id: 'rotate', g: 'look', t: 'Turn the phone or split the screen', how: 'Turn the phone sideways, or use it in split screen. The page still fits and nothing is lost.' },
    { id: 'saver', g: 'phone', t: 'Battery saver', how: 'Turn on the phone’s battery saver and play for a while. The clock keeps going and alerts still come.' },
    { id: 'airplane', g: 'phone', t: 'Airplane mode for a day', how: 'Leave the phone in airplane mode for a day, then open the app. Since you left should catch up as usual.' },
    { id: 'lockskip', g: 'phone', t: 'Lock the phone mid-skip', how: 'Start skipping a week, lock the phone, then come back. The skip finishes or carries on, and nothing is lost.' },
    { id: 'forcestop', g: 'phone', t: 'Force stop mid-skip', how: 'Start skipping a week, then force stop the app in the phone’s settings and open it again. No “Something went wrong” card, and the town is where it was saved.', more: diaryLine },
    { id: 'widget', g: 'alerts', t: 'The widget', how: 'Add the Small Town widget to the home screen, leave the app and wait an hour. It should show the town’s date and news.', more: widgetLine },
    { id: 'closed', g: 'alerts', t: 'Quiet while closed', how: 'Follow a few people, lock the phone for an hour, then open Settings, Testing, While closed. It lists the alerts set and shown, and the widget updating on its own at most once an hour.', more: () => 'Last: ' + TOOLS.closedLine() + '.' },
    { id: 'paper', g: 'alerts', t: 'The morning paper', how: 'Turn on the morning paper in Settings, leave the app overnight. It arrives at the hour you picked.' },
    { id: 'testalert', g: 'alerts', t: 'A test alert', how: 'Tap Send one. An alert should arrive within a few seconds.', more: () => window.Native ? '<div class="acts">' + btn('talert', null, 'btn small', 'Send one') + '</div>' : '' }
  ];
  // Each kind of alert, for someone you follow (TIME.GROUPS, the switches in Settings, Alerts).
  ((ST.TIME && ST.TIME.GROUPS) || []).forEach((g) => STEPS.push({ id: 'alert-' + g[0], g: 'alerts', t: 'An alert: ' + g[1].toLowerCase(), how: g[0] === 'town' ? 'Leave the app until something big happens in town. The alert says what.' : 'Follow someone, leave the app, and wait for an alert about ' + g[1].toLowerCase() + '.' }));
  STEPS.push({ id: 'twin', g: 'saving', t: 'The twin check, once', how: 'Run it from the Town health check. It should say Yes.', more: () => '<div class="acts">' + btn('go', 'health', 'btn small', 'Town health check') + '</div>' });
  STEPS.push({ id: 'bottle', g: 'saving', t: 'Send this town, once', how: 'Send it to yourself by email. The file should arrive.', more: () => '<div class="acts">' + btn('bottle', null, 'btn small', 'Send this town') + '</div>' });
  // This build's steps: every What's new item with a try line.
  // A try line that names a standing step (step: 'twin') is asked once, as that step.
  const newSteps = () => (ST.NEWS && ST.NEWS.items || []).map((x, i) => (x && typeof x === 'object' && x.try && !(x.step && STEPS.some((y) => y.id === x.step)) ? { id: 'n-' + ST.NEWS.id + '-' + i, g: 'new', t: String(x.try), how: '' } : null)).filter((x) => x);
  const allSteps = () => newSteps().concat(STEPS);
  TOOLS.allSteps = allSteps;
  const results = () => listOf('tester').filter((r) => r && typeof r === 'object' && r.steps && typeof r.steps === 'object');
  TOOLS.results = results;
  const mine = () => results().find((r) => r.build === String(A.BUILD)) || null;
  // Write one step's answer for this build (state null takes it away).
  function setStep(id, state, note, flagId) {
    const l = results(); let r = l.find((x) => x.build === String(A.BUILD));
    if (!r) { r = { build: String(A.BUILD), device: devNow(), at: Date.now(), steps: {} }; l.unshift(r); }
    const old = r.steps[id] || [];
    if (state) r.steps[id] = [state, note != null ? String(note).slice(0, 300) : state === old[0] ? old[1] || '' : '', flagId != null ? flagId : state === old[0] ? old[2] || null : null];
    else delete r.steps[id];
    r.at = Date.now(); if (!r.device) r.device = devNow();
    l.sort((a, b) => (b.at || 0) - (a.at || 0)); if (l.length > MAXB) l.length = MAXB;
    return put('tester', l);
  }
  TOOLS.setStep = setStep;
  // The counts: tried is Works and Wrong; Skip is not tried.
  function counts() {
    const r = mine(), st = r ? r.steps : {}, all = allSteps(), c = { n: all.length, tried: 0, wrong: [], skip: [] };
    all.forEach((s) => { const x = st[s.id]; if (!x) return; if (x[0] === 'ok' || x[0] === 'wrong') c.tried++; if (x[0] === 'wrong') c.wrong.push([s, x[1] || '']); if (x[0] === 'skip') c.skip.push(s); });
    return c;
  }
  TOOLS.counts = counts;
  const countLine = (c) => c.tried + ' of ' + c.n + ' tried' + (c.wrong.length ? ', ' + c.wrong.length + ' wrong' : '');
  TOOLS.testerLine = () => { const c = counts(); return c.tried || c.skip.length ? countLine(c) : 'Nothing tried on this build yet'; };
  // The results as plain text, to share: "Pixel 6a, Android 14, build 32: 14 of 19 tried, 1 wrong. Wrong: ... Skipped: ..."
  TOOLS.resultsText = () => {
    const c = counts(), r = mine(), d = (r && r.device) || devNow();
    const short = (s) => s.t.replace(/[.:]$/, '');
    let t = devWords(d) + ', build ' + A.BUILD + ': ' + countLine(c) + '.';
    if (c.wrong.length) t += ' Wrong: ' + c.wrong.map((w) => short(w[0]) + (w[1] ? ' (' + w[1] + ')' : '')).join('; ') + '.';
    if (c.skip.length) t += ' Skipped: ' + c.skip.map((s) => short(s).replace(/^(.)/, (m) => m.toLowerCase())).join(', ') + '.';
    const left = allSteps().filter((s) => !(r && r.steps[s.id]));
    if (left.length) t += ' Not tried yet: ' + left.length + '.';
    return t;
  };
  // The page.
  const TAGW = { ok: '<span class="tag ok">Works</span>', wrong: '<span class="tag bad">Wrong</span>', skip: '<span class="tag">Skipped</span>' };
  function stepRow(s, st) {
    const x = st[s.id], on = x ? x[0] : null, more = s.more ? s.more() : '';
    return '<div class="tstep' + (on ? ' ' + on : '') + '" data-step="' + esc(s.id) + '"><div class="tsw"><div class="tst">' + esc(s.t) + (on ? ' ' + TAGW[on] : '') + '</div>'
      + (s.how ? '<div class="tsh">' + esc(s.how) + '</div>' : '') + (more ? (/^</.test(more) ? more : '<div class="tsh tsx">' + esc(more) + '</div>') : '')
      + (on === 'wrong' && x[1] ? '<div class="tsh tsn">‘' + esc(x[1]) + '’</div>' : '') + '</div>'
      + '<div class="tsb">' + Object.keys(STATES).map((k) => btn('tstep', s.id + '|' + k, 'tsbtn' + (k === on ? ' on ' + k : ''), STATES[k], ' aria-pressed="' + (k === on) + '"')).join('') + '</div></div>';
  }
  UI.tester = (A) => {
    const r = mine(), st = r ? r.steps : {}, c = counts(), ns = newSteps();
    let h = head('Settings · testing', 'Tester · build ' + A.BUILD, true);
    h += '<div class="card tsum"><div class="ctitle">' + esc(countLine(c)) + '</div><div class="ctext">Try each thing on this phone and tap what happened. Wrong lets you say what, and keeps it as a flag. You can change an answer any time.</div></div>';
    h += label('This build', ns.length || null) + (ns.length ? '<div class="tsteps">' + ns.map((s) => stepRow(s, st)).join('') + '</div>' : '<p class="hint">Nothing new to try in this build.</p>');
    h += label('Every build', STEPS.length);
    GROUPS.forEach((g) => { const l = STEPS.filter((s) => s.g === g[0]); if (l.length) h += '<div class="tgroup">' + esc(g[1]) + '</div><div class="tsteps">' + l.map((s) => stepRow(s, st)).join('') + '</div>'; });
    h += btn('tshare', null, 'wide solid', LOOK.icon('share', 'sm') + 'Share results');
    h += '<p class="hint">Your answers are kept on this phone for the last 20 builds, and go with Send this town to be checked.</p>';
    return h;
  };
  // 7 taps on the build number within 3 seconds.
  let bt = [];
  function buildTap() {
    const t = Date.now(); bt = bt.filter((x) => t - x < 3000); bt.push(t);
    if (bt.length < 7) return;
    bt = []; const was = !!S.tester; S.tester = true; A.saveSettings();
    A.toast('Tester is on'); A.buzz('confirm');
    if (V.screen === 'settings') A.draw(false);
    if (was) A.go('tester');
  }

  // ---------- the buttons ----------
  const add2 = (n, fn) => A.addAct(n, fn);
  add2('flag', () => {
    // The corner flag: the card on top in the deck or Catch up, else the whole page.
    // The whole page keeps no words of its own (they would be the top bar, the clock and everything run together).
    const card = document.querySelector('#screen .pcard[data-d="0"]');
    if (card) TOOLS.flagFor(card); else TOOLS.flagFor(document.querySelector('#screen'), { text: '', whole: true });
  });
  add2('flagpick', (a) => { if (!pending) return; pending.why = a; document.querySelectorAll('#sheet .flagchips .chip').forEach((c) => { const on = c.dataset.arg === a; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); });
  add2('flagsave', () => {
    const f = saveFlag(); A.closeSheet();
    // A tester's Wrong: the step keeps the flag's id and its note.
    if (f && f.step) setStep(f.step, 'wrong', f.note, f.id);
    if (f) { A.toast('Kept. Send it from Settings, Testing.'); A.buzz('confirm'); if (/^(testing|tester)$/.test(V.screen)) A.draw(false); } else A.toast('That couldn’t be kept. The phone may be out of storage space.');
  });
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
  add2('bottle', () => bottleOut());
  add2('buildtap', () => buildTap());
  add2('tstep', (a) => {
    const i = String(a).lastIndexOf('|'), id = String(a).slice(0, i), k = String(a).slice(i + 1), s = allSteps().find((x) => x.id === id);
    if (!s || !STATES[k]) return;
    if (!setStep(id, k)) { A.toast('That couldn’t be kept. The phone may be out of storage space.'); return; }
    A.draw(false);
    if (k === 'wrong') TOOLS.flagFor(null, { text: s.t, why: 'broken', step: id });
  });
  add2('tshare', () => A.share(TOOLS.resultsText()));
  add2('tbuzz', (a) => { if (BUZZ.indexOf(a) < 0) return; if (S.buzz === false) A.toast('Buzzes are off in Settings.'); else A.buzz(a); });
  add2('talert', () => { if (window.Native && typeof Native.testAlert === 'function') { A.nat('testAlert'); A.toast('Sent. It should arrive in a few seconds.'); } else A.toast('Alerts only work on the phone.'); });
  add2('twingo', () => { if (!TOOLS.twin(false)) { if (!tw) A.toast('This phone can’t run the check here.'); } });

  TOOLS.open();
  sync();
})();
