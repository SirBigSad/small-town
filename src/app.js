// Small Town: the app itself. Keeps the town's clock running, saves it, draws the current screen and the tab bar, and handles taps.
(function () {
  'use strict';
  const ST = window.ST, UI = ST.UI, PAL = window.PALETTES, esc = UI.esc, svg = UI.svg;
  const $ = (s, el) => (el || document).querySelector(s);
  const KEY = 'smalltown.settings', TKEY = 'smalltown.town';
  // In a desktop browser the town being played is kept two letters to a character (S11-D: the browser's store holds about
  // 5.2M characters, and a town of S11 played ten years with a restore point left no room). It must be written at once, on
  // the way out, so it can't be gzipped like the other copies. 'two:' first; a plain save still opens.
  const TWO = 'two:';
  function squeeze(str) {
    const t = str.replace(/[^\x01-\x7f]/g, (c) => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)), n = Math.ceil(t.length / 2), a = new Uint16Array(n); let out = TWO;
    for (let i = 0; i < n; i++) a[i] = (t.charCodeAt(2 * i) << 7) | (2 * i + 1 < t.length ? t.charCodeAt(2 * i + 1) : 32);
    for (let i = 0; i < n; i += 0x4000) out += String.fromCharCode.apply(null, a.subarray(i, i + 0x4000));
    return out;
  }
  function unsqueeze(v) {
    if (!v || v.indexOf(TWO) !== 0) return v;
    const n = v.length - TWO.length, a = new Uint8Array(2 * n); for (let i = 0; i < n; i++) { const c = v.charCodeAt(TWO.length + i); a[2 * i] = c >> 7; a[2 * i + 1] = c & 127; }
    let out = ''; for (let i = 0; i < a.length; i += 0x8000) out += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return out;
  }
  // The settings as they were saved (RAW), before the defaults fill in what is missing: the move-over below needs to tell
  // a player from an older build (who has settings but no tips yet) from someone opening the app for the first time.
  const RAW = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  const S = Object.assign({ theme: { auto: true, month: 0 }, left: false, speed: 1, away: 1, paused: false, seen: null, lastReal: 0,
    roger: true, buzz: true, calm: false, tips: {}, decks: {}, clist: false, firstFollow: false, tipsV: 0, gv: 3, adult: true }, RAW);
  const V = { screen: 'welcome', arg: null, stack: [], tab: 'now', away: null, open: {} };
  // ---------- settings from older builds ----------
  // Tips: someone who played an older build has seen the app, so only the four new tips show for them, once.
  if (!S.tipsV) { if (Object.keys(RAW).length && !RAW.tips) S.tips = { all: 1, today: 0, clock: 0, news: 0, town: 0 }; S.tipsV = 1; }
  if (!S.tips || typeof S.tips !== 'object') S.tips = {};
  // Grown-up content (build 19, S1-A): on for everyone, old settings included; the switch is in Settings.
  if (typeof S.adult !== 'boolean') S.adult = true;
  // Roger's lines shown lately (build 21, S1.3-B; words.js W.vary): a list in the settings, never in the town.
  if (!Array.isArray(S.said)) { S.said = []; S.saidK = ''; }
  // The tip for a phone that can't keep up at a speed (build 21, S1.3-C, Y84): 0 not yet, 1 showing on Today, 2 put away.
  if (S.slowTip !== 1 && S.slowTip !== 2) S.slowTip = 0;
  // The guide gained chapters: the chapters read and the place you stopped follow their titles to the new numbers.
  const OLD_GUIDE = ['The idea', 'Getting around', 'The Town screen', 'Time', 'Catching up', 'People', 'One person, in full', 'Why things happen', 'Between two people', 'Listening in', 'Diaries', 'The map and places', 'Money', 'Politics', 'Crime and justice', 'Circles and clubs', 'School and growing up', 'Health and old age', 'Legends and traditions', 'The town next door', 'The paper and the archive', 'Pets', 'Alerts', 'Settings and resetting', 'Ways to enjoy it'];
  // Build 15 added "The years going by" after "The town next door": guide version 3. Version 2 had these 27 chapters.
  const GUIDE2 = ['The idea', 'Getting around', 'Today', 'Time', 'Catching up', 'Meet the town', 'People', 'One person, in full', 'Why things happen', 'Between two people', 'Listening in', 'Diaries', 'The map and places', 'Money', 'Politics', 'Crime and justice', 'Circles and clubs', 'School and growing up', 'Health and old age', 'Secrets and bad blood', 'Legends and traditions', 'The town next door', 'The paper and the archive', 'Pets', 'Alerts', 'Settings and resetting', 'Ways to enjoy it'];
  if (RAW.gv !== 3) {
    const was = RAW.gv === 2 ? GUIDE2 : OLD_GUIDE;
    const to = (i) => { const t = was[+i] === 'The Town screen' ? 'Today' : was[+i]; const n = t && ST.GUIDE ? ST.GUIDE.findIndex((c) => c[0] === t) : -1; return n >= 0 ? n : null; };
    if (RAW.read && typeof RAW.read === 'object') { const r = {}; Object.keys(RAW.read).forEach((k) => { const n = to(k); if (n != null) r[n] = 1; }); S.read = r; }
    if (Array.isArray(RAW.gat)) { const n = to(RAW.gat[0]); S.gat = n != null ? [n, RAW.gv === 2 ? RAW.gat[1] || 0 : 0] : null; }
    S.gv = 3;
  }
  const SPEEDS = [[1, 'Real time', '1×', 'One minute is one minute.'], [60, 'An hour a minute', '1 hr / min', 'A day goes by in 24 minutes.'], [1440, 'A day a minute', '1 day / min', 'A week in seven minutes.'], [10080, 'A week a minute', '1 wk / min', 'A year in under an hour.'], [43200, 'A month a minute', '1 mo / min', 'A year in twelve minutes.']];
  const now = () => { const T = ST.T; return { day: T.day, hour: Math.floor((T.min || 0) / 60), min: Math.floor((T.min || 0) % 60) }; };
  const A = ST.APP = { S: S, V: V, SPEEDS: SPEEDS, BUILD: '__BUILD__', now: now, t0: Date.now() };
  const FX = ST.FX, W = ST.W; FX.init(A);
  W.softOn = S.adult === false; // words.js W.adult: softer words with Grown-up content off
  // Room above the full-size map (style.css, .mapwrap svg), so a place in the top streets can sit below the map's header.
  const MAPTOP = 200;
  // The room above the map for its header: at least MAPTOP, more if the header is taller (bigger text, say).
  // Kept as --mapgap on the screen, so calm redraws keep it.
  let mGap = MAPTOP;
  function mapGap() {
    const top = $('.maptop'); if (!top) return mGap;
    const g = Math.max(MAPTOP, Math.ceil(top.getBoundingClientRect().bottom - screenEl.getBoundingClientRect().top) + 4);
    if (g !== mGap || screenEl.style.getPropertyValue('--mapgap') !== g + 'px') { mGap = g; screenEl.style.setProperty('--mapgap', g + 'px'); }
    return g;
  }
  // The five tabs. The screen ids stay as they always were; only the words on the tab bar changed:
  // town = Today, people = People, map = Map, paper = News, more = Town. Catch up is a page pushed over Today.
  const MAIN = { town: 1, people: 1, map: 1, paper: 1, more: 1 };
  const BUSY = { stopskip: 1 }; // the only button that works while the town is running ahead
  const LIVE = { town: 1, map: 1, place: 1, people: 1 };

  const app = $('#app');
  app.innerHTML = '<div class="sky" aria-hidden="true"></div><div id="under" aria-hidden="true"></div><main id="screen" class="scroll"></main><nav id="tabbar" aria-label="Sections" hidden></nav><div id="sheet" hidden></div>';
  const screenEl = $('#screen'), tabEl = $('#tabbar'), sheetEl = $('#sheet'), toastEl = $('#toast');

  // ---------- saving ----------
  // Kept close-ups (S1.5-A, D112): a few numbers per close-up of a day gone by, kept by town, never in the town itself.
  if (ST.ZK) { ST.ZK.io = { get: () => localStorage.getItem('smalltown.zk'), set: (v) => localStorage.setItem('smalltown.zk', v) }; ST.ZK.load(); }
  const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
  let unsaved = false;
  // The town carries the real time it was saved at, so after a crash the town and its clock always match.
  function saveTown() {
    if (!ST.T || V.busy) return; unsaved = false;
    ST.T.app = { rt: Date.now(), seen: S.seen || null };
    const str = (ST.packLight || ST.pack)(); let ok = true;
    try { if (window.Native && Native.save) ok = Native.save(str) !== 'fail'; else localStorage.setItem(TKEY, squeeze(str)); } catch (e) { ok = false; }
    if (!ok && !S.saveFail) toast('The town couldn’t be saved. The phone may be out of storage space.');
    if (S.saveFail !== !ok) { S.saveFail = !ok; saveSettings(); }
    // The kept close-ups (close.js, D112) go with the save: outside the town, in this browser's storage on Android too.
    if (ST.ZK) ST.ZK.save();
    // The tester's tools keep their day log at a save (tools.js). Never in the way of the save itself.
    if (ok && A.onSave) { try { A.onSave(); } catch (e) { /* never in the way */ } }
  }
  function readSave(backup) {
    let str = null;
    try { if (window.Native) { if (backup) { if (Native.loadBackup) str = Native.loadBackup(); } else if (Native.load) str = Native.load(); } } catch (e) { /* older shell */ }
    if (!str && !backup && !(window.Native && Native.load)) { try { str = unsqueeze(localStorage.getItem(TKEY)); } catch (e) { /* none */ } }
    return str || null;
  }
  let openedStr = null, openedBak = false, started = false; // the save the app opened with, kept only while it starts (A.open0)
  function openSave(str) {
    if (!str) return false;
    try { ST.unpack(str); if (ST.T && ST.T.P) { if (!started) openedStr = str; if (ST.ZK) ST.ZK.open(ST.T); return true; } } catch (e) { if (window.console) console.error(e); }
    ST.T = null; return false;
  }
  // 'ok', 'none' (never had a town) or 'broken' (a save that this version can't open; it is kept, never deleted).
  function loadTown() {
    const str = readSave(false); if (!str) return 'none';
    if (openSave(str)) return 'ok';
    if (openSave(readSave(true))) { openedBak = true; try { if (window.Native && Native.stashNewest) Native.stashNewest(); } catch (e) { /* older shell */ } toast('The last save couldn’t be opened, so the one before it was used.'); return 'ok'; }
    return 'broken';
  }
  // Where the town's clock stood when it was saved, taken from the town itself.
  function syncClock() { const a = ST.T && ST.T.app; if (a && a.rt) { S.lastReal = a.rt; S.seen = a.seen || null; } }
  // ---------- the browser's store (S1.5-A) ----------
  // In a desktop browser (no Native) the copy of the day you arrived, restore points and kept towns are kept gzipped, one
  // character a byte ('gz2:' first; S7-D: base64, 'gz1:', took a third more room, and a town of S7-D played ten years
  // with a restore point left no room to keep it and found another; 'gz1:' copies are still read), so the town, its first copy, the points and the kept close-ups stay under the browser's
  // storage limit (about 5M characters) as the town grows. Compressing takes a moment, so a copy being written is held in
  // memory (ZMEM) until it is stored; reading one back is gunzipped first (bigGet, which calls back once it has it).
  const GZ = 'gz2:', GZ1 = 'gz1:', ZMEM = {}, ZTOK = {};
  let ztok = 0;
  const gzOk = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined' && typeof Blob !== 'undefined';
  async function gzip(str) {
    const buf = new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return GZ + bin;
  }
  async function gunzip(v) {
    const bin = v.indexOf(GZ1) === 0 ? atob(v.slice(GZ1.length)) : v.slice(GZ.length), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  // Store a big copy under a localStorage key. Answers false only when it can tell at once that there is no room.
  function bigPut(k, str) {
    if (!gzOk()) { localStorage.setItem(k, str); return true; }
    const t = ZTOK[k] = ++ztok; ZMEM[k] = str;
    gzip(str).then((v) => { if (ZTOK[k] !== t) return; try { localStorage.setItem(k, v); } catch (e) { toast('There wasn’t room to keep a copy of the town in this browser.'); } delete ZMEM[k]; delete ZTOK[k]; })
      .catch(() => { if (ZTOK[k] !== t) return; try { localStorage.setItem(k, str); } catch (e) { /* no room */ } delete ZMEM[k]; delete ZTOK[k]; });
    return true;
  }
  function bigDel(k) { delete ZMEM[k]; ZTOK[k] = ++ztok; localStorage.removeItem(k); }
  const bigHas = (k) => ZMEM[k] != null || localStorage.getItem(k) != null;
  // The copy under k, to cb (null if there is none or it can't be read).
  function bigGet(k, cb) {
    if (ZMEM[k] != null) { cb(ZMEM[k]); return; }
    let v = null; try { v = localStorage.getItem(k); } catch (e) { v = null; }
    if (!v || (v.indexOf(GZ) !== 0 && v.indexOf(GZ1) !== 0)) { cb(v || null); return; }
    gunzip(v).then((s) => cb(s || null), () => cb(null));
  }
  // The same copy under another key, without opening it.
  function bigCopy(from, to) { if (ZMEM[from] != null) return bigPut(to, ZMEM[from]); const v = localStorage.getItem(from); if (v == null) return false; localStorage.setItem(to, v); return true; }
  // Whether a stored copy is the lighter save (every copy the browser compresses is): Rewind's health row compares like with like.
  const bigLight = (k) => ZMEM[k] != null ? !!gzOk() : /^gz[12]:/.test(localStorage.getItem(k) || '');
  A.squeeze = squeeze; A.unsqueeze = unsqueeze;
  A.bigStore = { put: bigPut, get: bigGet, del: bigDel, has: bigHas, light: bigLight, GZ: GZ, pending: () => Object.keys(ZMEM).length };
  // ---------- the day you arrived, kept for Rewind ----------
  const FKEY = 'smalltown.first';
  const firstKey = (T) => T.seed + ':' + T.start;
  const nativeFirst = () => !!(window.Native && Native.saveFirst);
  // In the browser the copy kept is the lighter save: str is then made from the town as it is (light), or is one already.
  function saveFirst(str, T) {
    let ok = true;
    if (!nativeFirst()) firstAside(firstKey(T));
    try { if (nativeFirst()) ok = Native.saveFirst(str) !== 'fail'; else ok = bigPut(FKEY, str); } catch (e) { ok = false; }
    if (ok) { S.first = firstKey(T); S.noFirst = null; saveSettings(); }
  }
  // The copy kept for Rewind, to cb. On the phone it is there at once; in the browser it may be unzipped first.
  function loadFirst(cb) {
    if (window.Native && Native.loadFirst) { let str = null; try { str = Native.loadFirst(); } catch (e) { /* none */ } cb(str || null); return; }
    try { bigGet(FKEY, cb); } catch (e) { cb(null); }
  }
  // Whether the copy kept is the lighter save (the browser's), so a copy founded again is made the same way to compare.
  const firstLight = () => !nativeFirst() && bigLight(FKEY);
  // A town founded before the copy was kept gets one now, built again from its seed in the background.
  // It only counts if everyone who was there on that day comes out the same; towns from builds 1 and 2 won't.
  // Towns from builds 1 and 2 have no day offset; later towns carry the simulation version they were founded with.
  const sameSim = (T) => T.off != null && (T.sim || 1) === ST.SIM;
  function prepareFirst() {
    const T = ST.T; if (!T || S.first === firstKey(T) || S.noFirst === firstKey(T) || prepareFirst.busy) return;
    if (!sameSim(T)) { S.noFirst = firstKey(T); saveSettings(); return; }
    if (typeof Worker === 'undefined') return;
    let w; try { w = new Worker('first.js'); } catch (e) { return; }
    const key = firstKey(T), seed = T.seed, start = T.start - (T.off || 0), name = T.name;
    prepareFirst.busy = true;
    w.onmessage = (m) => {
      prepareFirst.busy = false; w.terminate();
      const d = m.data || {}; if (!d.ok || !ST.T || firstKey(ST.T) !== key) return;
      let C; try { C = JSON.parse(d.str); } catch (e) { return; }
      const now = ST.T.P, same = C.seed === seed && C.start === ST.T.start && C.P.length <= now.length && C.P.every((p0, i) => { const p = ST.fat(p0), q = now[i]; return q && q.fn === p.fn && q.sex === p.sex && q.bn === p.bn && q.b === p.b; });
      if (same) saveFirst(d.str, ST.T); else { S.noFirst = key; saveSettings(); }
    };
    w.onerror = () => { prepareFirst.busy = false; try { w.terminate(); } catch (e) { /* none */ } };
    w.postMessage({ seed: seed, start: start, name: name, light: !nativeFirst() && gzOk() });
  }
  const haptic = (k) => FX.buzz(k || 'tick');
  A.buzz = haptic;
  A.firstKey = () => (ST.T ? firstKey(ST.T) : '');

  // ---------- the look: one Emerald night, a faint tint that follows the town's month, Less motion ----------
  let themeKey = '', barsSet = false;
  function applyTheme() {
    const t = S.theme.auto ? PAL.THEMES[ST.T ? ST.ymd(ST.T.day).m : new Date().getMonth()] : PAL.themeFor(S.theme, new Date());
    document.body.classList.toggle('lefty', !!S.left);
    document.documentElement.classList.toggle('calm', FX.calm());
    if (window.Frog) Frog.calm = FX.calm();
    document.documentElement.style.setProperty('--tz', String(A.textZoom()));
    if (t.key === themeKey) return; themeKey = t.key;
    document.documentElement.style.setProperty('--sky-tint', t.acc);
    if (!barsSet) { barsSet = true; try { if (window.Native && Native.bars) Native.bars('#050b08'); } catch (e) { /* older shell */ } }
  }
  // A short message at the bottom, with Roger beside it (pose: how he reacts, if at all).
  function toast(msg, pose, noFrog) {
    toastEl.textContent = msg; toastEl.hidden = false;
    // One Roger at a time: on Today he is already on screen, so the toast comes without him. After a child's death
    // (S7-D) the toast comes without him too.
    if (noFrog || (V.screen === 'town' && screenEl.querySelector('[data-frog="today"]'))) FX.toastFrogOff(); else FX.toastFrog(pose || null);
    const tf = $('#toastfrog'); toastEl.classList.toggle('nofrog', !tf || tf.hidden);
    clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.hidden = true; FX.toastFrogOff(); }, 2800);
  }
  A.toast = toast;

  // ---------- the tab bar ----------
  const TABS = [['town', 'Today', 'today'], ['people', 'People', 'people'], ['map', 'Map', 'map'], ['paper', 'News', 'news'], ['more', 'Town', 'town']];
  function drawTabbar() {
    const hide = !MAIN[V.screen] || !ST.T; tabEl.hidden = hide; if (hide) return;
    const n = V.away ? UI.awayEvents(A).filter((e) => e.m >= 3).length : 0;
    if (V.screen === 'town') V.hasNew = false;
    const key = V.screen + ':' + n + ':' + (V.hasNew ? 1 : 0); if (tabEl.dataset.key === key) return;
    const first = !tabEl.firstChild; tabEl.dataset.key = key;
    if (first) tabEl.innerHTML = '<div class="in" role="tablist"><span class="pill" aria-hidden="true"></span>' + TABS.map((t) => '<button type="button" class="tb" role="tab" data-act="wheel" data-arg="' + t[0] + '"><span class="pillspace">' + ST.LOOK.icon(t[2]) + '</span>' + t[1] + '</button>').join('') + '</div>';
    tabEl.querySelectorAll('.tb').forEach((b) => {
      const on = b.dataset.arg === V.screen; b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
      if (b.dataset.arg === 'town') {
        b.classList.toggle('has-new', !!V.hasNew && !n);
        let bd = b.querySelector('.badge'); if (n && !bd) { bd = document.createElement('span'); bd.className = 'badge num'; b.appendChild(bd); }
        if (bd) { if (n) bd.textContent = n > 99 ? '99+' : n; else bd.remove(); }
        b.setAttribute('aria-label', 'Today' + (n ? ', ' + n + ' new' : ''));
      }
    });
    placePill(first);
  }
  function placePill(still) {
    const b = tabEl.querySelector('.tb.on'), pill = tabEl.querySelector('.pill'); if (!pill) return;
    if (!b || !b.offsetWidth) { pill.style.opacity = '0'; return; }
    if (still || FX.calm()) pill.style.transition = 'none';
    pill.style.opacity = ''; pill.style.transform = 'translateX(' + (b.offsetLeft + b.offsetWidth / 2 - 28) + 'px)';
    if (still || FX.calm()) { void pill.offsetWidth; pill.style.transition = ''; }
  }

  // ---------- drawing ----------
  let lastDraw = 0, lastDay = -1;
  // Calm redraws: only the parts of the screen that changed are replaced, so the screen doesn't flash, a list keeps
  // its place, a box keeps the finger, and on the map only the blocks whose dots moved are drawn again.
  const sameAttrs = (a, b) => { if (a.attributes.length !== b.attributes.length) return false; for (let i = 0; i < a.attributes.length; i++) { const x = a.attributes[i]; if (b.getAttribute(x.name) !== x.value) return false; } return true; };
  // Parts marked data-keep (Roger, and his bubble while it says the same thing) are never redrawn: before a part of the
  // old screen is replaced, they are moved over into the new one, so Roger keeps moving and a line is not typed again.
  // A kept Roger takes the new pose and line from the new markup.
  const keepable = (x, y) => (x.hasAttribute('data-frog') ? !!x._rig : x.textContent === y.textContent);
  const syncKeep = (x, y) => { if (x.hasAttribute('data-frog')) ['data-pose', 'data-line', 'data-size'].forEach((k) => { if (y.hasAttribute(k)) x.setAttribute(k, y.getAttribute(k)); }); };
  // Moves the kept parts of the old subtree a into the new subtree b (which is about to replace it). Answers what
  // should go in a's place: b, or a itself when a is a kept part.
  function graft(a, b) {
    if (a.nodeType !== 1 || b.nodeType !== 1) return b;
    const olds = {}; (a.hasAttribute('data-keep') ? [a] : []).concat(Array.prototype.slice.call(a.querySelectorAll('[data-keep]'))).forEach((x) => { olds[x.getAttribute('data-keep')] = x; });
    if (!Object.keys(olds).length) return b;
    if (b.hasAttribute('data-keep')) { const x = olds[b.getAttribute('data-keep')]; if (x === a && keepable(a, b)) { syncKeep(a, b); return a; } }
    Array.prototype.slice.call(b.querySelectorAll('[data-keep]')).forEach((y) => { const x = olds[y.getAttribute('data-keep')]; if (x && x !== a && keepable(x, y)) { syncKeep(x, y); y.replaceWith(x); } });
    return b;
  }
  function patch(el, html) {
    const tmp = el.cloneNode(false); tmp.innerHTML = html; let n = 0;
    const walk = (a, b, depth) => {
      const ka = a.childNodes, kb = b.childNodes;
      if (ka.length !== kb.length) { graft(a, b); while (a.firstChild) a.removeChild(a.firstChild); while (b.firstChild) a.appendChild(b.firstChild); n++; return; }
      for (let i = kb.length - 1; i >= 0; i--) {
        const x = ka[i], y = kb[i];
        if (x.isEqualNode(y)) continue;
        if (x.nodeType === 1 && y.nodeType === 1 && x.hasAttribute('data-keep') && x.getAttribute('data-keep') === y.getAttribute('data-keep') && keepable(x, y)) { syncKeep(x, y); continue; }
        if (x.nodeType === 1 && y.nodeType === 1 && x.tagName === y.tagName && depth < 4 && sameAttrs(x, y) && x.tagName !== 'INPUT' && x.tagName !== 'TEXTAREA') walk(x, y, depth + 1);
        else if (x.nodeType === 3 && y.nodeType === 3) { x.nodeValue = y.nodeValue; n++; }
        else { const z = graft(x, y); if (z !== x) { x.replaceWith(z); n++; } }
      }
    };
    walk(el, tmp, 0); return n;
  }
  A.calm = { draws: 0, parts: 0 };
  function draw(fresh, calm) {
    const keep = fresh ? 0 : screenEl.scrollTop, mw = $('#mapwrap'), mscroll = mw && !fresh ? [mw.scrollLeft, mw.scrollTop] : V.mapScroll;
    const fn = UI[V.screen] || UI.town;
    let html; try { html = UI.withHelp ? UI.withHelp(A, fn(A)) : fn(A); } catch (e) { html = '<div class="note">Something went wrong drawing this screen. ' + esc(String(e && e.message || e)) + '</div><button type="button" class="wide" data-act="back">Back</button>'; if (window.console) console.error(e); }
    screenEl.className = 'scroll s-' + V.screen + (MAIN[V.screen] && ST.T ? ' hastabs' : '') + (fresh ? '' : ' still');
    // Sideways rows of chips keep their place too, even when a calm redraw had to replace them.
    const rows = fresh ? [] : Array.prototype.map.call(screenEl.querySelectorAll('.scrollx'), (e) => e.scrollLeft);
    const rowsBack = (still) => { rows.forEach((x, i) => { const e = screenEl.querySelectorAll('.scrollx')[i]; if (e && e.scrollLeft !== x) e.scrollLeft = x; }); if (!still) chipIn(); };
    // The chosen chip of a row that slides is never off the edge (Only you know, the classes).
    const chipIn = () => Array.prototype.forEach.call(screenEl.querySelectorAll('.chips.scrollx'), (e) => { const c = e.querySelector('.chip.on'); if (!c) return; const r = e.getBoundingClientRect(), k = c.getBoundingClientRect(); if (k.left < r.left + 8 || k.right > r.right - 8) e.scrollLeft += k.left - r.left - (r.width - k.width) / 2; });
    if (calm && !fresh) { A.calm.draws++; screenEl.classList.add('still'); A.calm.parts += patch(screenEl, html); rowsBack(true); if (V.screen === 'map') mapGap(); drawTabbar(); applyTheme(); FX.after(screenEl); lastDraw = Date.now(); lastDay = ST.T ? ST.T.day : -1; return; }
    // A redraw of the same screen keeps Roger where he is; a new screen starts afresh.
    if (fresh) screenEl.innerHTML = html;
    else { const tmp = screenEl.cloneNode(false); tmp.innerHTML = html; graft(screenEl, tmp); while (screenEl.firstChild) screenEl.removeChild(screenEl.firstChild); while (tmp.firstChild) screenEl.appendChild(tmp.firstChild); }
    screenEl.scrollTop = keep;
    rowsBack();
    // "Show on the map" or a tap on the whole town: that place, in the middle of the part of the map below the header.
    const at = V.screen === 'map' && V.mapAt != null && ST.T && ST.T.L[V.mapAt]; V.mapAt = null;
    const gap = V.screen === 'map' ? mapGap() : MAPTOP;
    if (at) { const w = $('#mapwrap'), top = $('.maptop'), ht = top ? top.getBoundingClientRect().bottom : 0; w.scrollLeft = at.x + at.w / 2 - window.innerWidth / 2; w.scrollTop = gap + at.y + 150 + at.h / 2 - (window.innerHeight + ht) / 2; }
    else if (V.screen === 'map') { const w = $('#mapwrap'), z = V.mz || 1; if (mscroll && !V.mapReset) { w.scrollLeft = mscroll[0]; w.scrollTop = mscroll[1]; } else { w.scrollLeft = 380 * z - window.innerWidth / 2; w.scrollTop = (400 + 150) * z + gap - window.innerHeight / 2; V.mapReset = 0; } }
    drawTabbar(); applyTheme(); FX.after(screenEl); FX.landed(screenEl); lastDraw = Date.now(); lastDay = ST.T ? ST.T.day : -1;
  }
  // The guide remembers the chapter and the spot you were reading, so you can carry on later.
  // A chapter read to the end hands on to the next one.
  function keepGuide() {
    // A chapter opened from a screen's "?" is a quick look, not reading: it keeps the place you were at.
    if (V.screen !== 'guide' || V.arg == null || isNaN(+V.arg) || V.gq) return;
    const n = +V.arg, end = screenEl.scrollTop + screenEl.clientHeight >= screenEl.scrollHeight - 60 && screenEl.scrollTop > 0;
    S.gat = end && ST.GUIDE[n + 1] ? [n + 1, 0] : [n, screenEl.scrollTop]; saveSettings();
  }
  function go(screen, arg) {
    keepGuide();
    const mw = $('#mapwrap'); if (mw) V.mapScroll = [mw.scrollLeft, mw.scrollTop];
    V.stack.push({ screen: V.screen, arg: V.arg, tab: V.tab, talk: V.talk, more: V.more, gq: V.gq, scroll: screenEl.scrollTop });
    if (V.stack.length > 40) V.stack.shift();
    if (screen === 'catch') { V.ccard = 0; V.caught = false; }
    V.screen = screen; V.arg = arg; V.more = null; V.gq = null; V.w2w = null; V.tipShown = null; if (screen === 'person' || screen === 'animal') V.tab = 'now'; if (screen === 'place') V.tab = 'day';
    closeSheet(); FX.page('push', screenEl); draw(true);
  }
  function tab(name) {
    const fromDeck = V.screen === 'deck';
    leaveCatch(true);
    keepGuide(); const mw = $('#mapwrap'); if (mw) V.mapScroll = [mw.scrollLeft, mw.scrollTop]; V.stack = []; V.scrub = null; V.mhi = null; V.w2w = null; V.tipShown = null; V.open = {}; V.schip = null; V.screen = name; V.arg = null; V.more = null; V.gq = null; V.plaz = 0; closeSheet(); FX.page(MAIN[name] && ST.T ? 'tab' : null, screenEl); draw(true);
    // However the deck is left (Done for now, Back, Go to Today), the alerts offer held back during it comes now.
    if (fromDeck) askAlerts();
  }
  function back() {
    if (V.busy) return true;
    if (!sheetEl.hidden) { closeSheet(); return true; }
    // The name step: back to the start step (while the name is being said back, Back waits).
    if (V.screen === 'welcome' && V.wstep === 'name' && !ST.T) { if (!V.naming) ACT.startnew('start'); return true; }
    keepGuide();
    leaveCatch();
    const s = V.stack.pop();
    if (!s) { if (V.screen !== 'town' && ST.T && V.screen !== 'welcome' && V.screen !== 'founding') { tab('town'); return true; } return false; }
    if (s.pf) V.pf = s.pf;
    V.screen = s.screen; V.arg = s.arg; V.tab = s.tab; V.talk = s.talk; V.more = s.more || null; V.gq = s.gq || null; V.w2w = null; V.tipShown = null; FX.page('back', screenEl); draw(true); screenEl.scrollTop = s.scroll; return true;
  }
  ST.back = () => (back() ? 'true' : 'false');
  // A sheet has a close button at the top, and can be swiped down. Tapping outside it or Back closes it too.
  function openSheet(html, cls) {
    sheetEl.innerHTML = '<div class="scrim" data-act="closesheet"></div><div class="sbody' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true"><div class="stop"><div class="grab"></div><button type="button" class="sx" data-act="closesheet" aria-label="Close">' + svg('x', 18) + '</button></div>' + html + '</div>';
    sheetEl.hidden = false; sw = null;
    const t = $('#sheet h2'), b = $('#sheet .sbody'); if (t) b.setAttribute('aria-label', t.textContent);
  }
  function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; sw = null; }
  // Swiping down: from the top bar at any time, or from anywhere in the sheet while it is scrolled to the top.
  let sw = null;
  function swStart(y, bar, typing, inner) { const b = $('#sheet .sbody'); if (!b || sheetEl.hidden || (!bar && (b.scrollTop > 0 || typing || (inner && inner.scrollTop > 0)))) return; sw = { y0: y, dy: 0, b: b, t: Date.now(), inner: bar ? null : inner }; b.style.transition = 'none'; }
  function swMove(y) {
    if (!sw) return false;
    if (sw.b.scrollTop > 0 || (sw.inner && sw.inner.scrollTop > 0)) { sw.y0 = y; return false; }
    sw.dy = Math.max(0, y - sw.y0); sw.b.style.transform = sw.dy ? 'translateY(' + sw.dy + 'px)' : '';
    const past = sw.dy > Math.min(120, sw.b.offsetHeight / 3); if (past !== !!sw.past) { sw.past = past; haptic('tick'); }
    return sw.dy > 4;
  }
  function swEnd() {
    if (!sw) return; const s = sw; sw = null;
    const flick = s.dy > 30 && s.dy / Math.max(1, Date.now() - s.t) > 0.6;
    // Let go past the line (or flicked): it drops away. Otherwise it springs back up.
    if (s.dy > Math.min(120, s.b.offsetHeight / 3) || flick) { s.b.style.transition = 'transform .2s cubic-bezier(.4,0,1,1)'; s.b.style.transform = 'translateY(110%)'; if (!s.past) haptic('tick'); setTimeout(() => { if (s.b.isConnected) closeSheet(); }, 190); }
    else { s.b.style.transition = FX.calm() ? 'transform .12s linear' : 'transform .42s cubic-bezier(.2,1.2,.3,1)'; s.b.style.transform = ''; }
  }
  sheetEl.addEventListener('touchstart', (e) => { if (e.touches.length === 1) swStart(e.touches[0].clientY, !!e.target.closest('.stop'), !!e.target.closest('textarea,input'), e.target.closest('.sscroll')); else sw = null; }, { passive: true });
  sheetEl.addEventListener('touchmove', (e) => { if (sw && e.touches.length === 1 && swMove(e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  sheetEl.addEventListener('touchend', swEnd); sheetEl.addEventListener('touchcancel', swEnd);
  // With a mouse, the top bar can be dragged.
  sheetEl.addEventListener('mousedown', (e) => { if (e.target.closest('.stop') && !e.target.closest('.sx')) swStart(e.clientY, true); });
  document.addEventListener('mousemove', (e) => { if (sw) swMove(e.clientY); });
  document.addEventListener('mouseup', swEnd);

  // ---------- time ----------
  let lastTick = Date.now(), fails = 0, pending = false, fingers = 0, lastTouch = 0;
  const touched = (e) => { fingers = e.touches ? e.touches.length : 0; lastTouch = Date.now(); acted(); };
  ['touchstart', 'touchend', 'touchcancel'].forEach((k) => document.addEventListener(k, touched, { passive: true, capture: true }));
  ['pointerdown', 'keydown'].forEach((k) => document.addEventListener(k, () => acted(), { passive: true, capture: true }));
  document.addEventListener('scroll', () => { lastTouch = Date.now(); }, { passive: true, capture: true });
  // One day of the town. If a day ever goes wrong, the app must not freeze: the half-finished day is thrown away,
  // the town goes back to its last save, and time is paused so the same day isn't tried again and again.
  function stepOk() {
    // The tester's tools note what the player changed (who is followed, the town's name) before the day goes by.
    if (A.preStep) { try { A.preStep(); } catch (e) { /* never in the way */ } }
    try { ST.stepDay(); return true; } catch (e) { halt(e); return false; }
  }
  function halt(e) {
    if (window.console) console.error(e);
    fails++; const when = ST.T ? ST.dateStr(ST.T.day) : 'one day';
    ST.coarse = false; V.busy = false; V.away = null; V.stack = []; V.hc = null; closeSheet(); awake(false);
    V.awayRead = false;
    const r = loadTown(); if (r === 'ok') syncClock(); else ST.T = null;
    // What was worked out from the lost days goes with them: time-lapse headlines, What if?, the alert plan, the almanac.
    lapseClear(); V.wi = null; V.plan = null; alm = null;
    S.paused = true; S.lastReal = Date.now(); lastTick = Date.now(); saveSettings();
    V.screen = r === 'ok' ? 'town' : 'welcome'; V.brokenSave = r === 'broken'; draw(true);
    toast('Something went wrong in the town on ' + when + '. ' + (r === 'ok' ? 'It went back to its last save, and time is paused.' : 'There was no save to go back to.'));
    note(e, 'a day of the town', when, true);
    openSheet('<h2>Something went wrong</h2><p class="ctext">On ' + esc(when) + ' the town hit a problem it couldn’t get past. ' + (r === 'ok' ? 'It went back to its last save and time is paused, so nothing else is lost.' : 'There was no save to go back to.') + ' Sharing the details helps get it fixed.</p>'
      + '<button type="button" class="wide solid" data-act="bugshare">' + svg('share', 20) + 'Share the details</button>'
      + (r === 'ok' ? '<button type="button" class="wide" data-act="errgo">Start time again</button><button type="button" class="wide" data-act="go" data-arg="towns">Go back to a restore point</button>' : '')
      + '<button type="button" class="wide" data-act="closesheet">Not now</button>');
  }
  // The last problem, kept outside the town so it can still be shared after the app is reopened. It goes into the crash
  // diary (tools.js, A.TOOLS.log), and S.err keeps only the id of the newest entry. Before tools.js has loaded (while
  // the app starts) it is kept as before, as a whole object in S.err, and tools.js moves it into the diary when it opens.
  // crash: the town stopped (a day that went wrong), so the crash card offers to send it next time.
  function note(e, where, when, crash) {
    const T = ST.T, w = when || (T ? ST.dateStr(T.day) : '');
    if (A.TOOLS && A.TOOLS.log) { try { const id = A.TOOLS.log(e, where, w, crash); if (id) { S.err = id; saveSettings(); return; } } catch (x) { /* fall back below */ } }
    S.err = { at: Date.now(), where: where, when: w, msg: String(e && e.message || e).slice(0, 300), stack: String(e && e.stack || '').split('\n').slice(0, 10).join('\n').slice(0, 1500), build: A.BUILD, crash: crash ? 1 : 0 };
    saveSettings();
  }
  A.note = note;
  // The last problem as an object ({ at, where, when, msg, stack, build }), wherever it is kept, or null.
  A.lastErr = () => { const e = S.err; if (!e) return null; if (typeof e === 'object') return e; return A.TOOLS && A.TOOLS.entry ? A.TOOLS.entry(e) : null; };
  function advance(mins) {
    const T = ST.T, h0 = Math.floor(T.min / 60), f0 = fails; let m = T.min + mins, days = 0;
    while (m >= 1440 && days < 45) { m -= 1440; if (!stepOk() || fails !== f0) return true; days++; }
    T.min = m < 1440 ? m : 1439.9;
    if (days || Math.floor(T.min / 60) !== h0) { unsaved = true; return true; }
    return false;
  }
  // At the fast speeds the minutes fly past too quickly to read, so only the day is shown.
  A.fast = () => S.speed >= 10080 && !S.paused;
  // Text size: the phone's own setting unless one is picked here.
  A.textZoom = () => { if (S.tz) return S.tz; let f = 1; try { if (window.Native && Native.fontScale) f = +Native.fontScale() || 1; } catch (e) { /* older shell */ } return Math.max(0.9, Math.min(1.5, f)); };
  A.clockLine = (n) => { const d = ST.ymd(n.day), room = window.innerWidth / A.textZoom(); return (room < 340 && !A.fast() ? '' : ST.DOW[d.dow] + ' · ') + ST.MON[d.m] + ' ' + d.d + (room < 380 && !A.fast() ? '' : ', ' + d.y) + (A.fast() ? '' : ' · ' + ST.clock(n.hour, n.min)); };
  A.mapLine = (n) => 'Map · ' + (A.fast() ? ST.MON[ST.ymd(n.day).m] + ' ' + ST.ymd(n.day).d : ST.clock(n.hour, n.min)) + ' · ' + ST.wxNow(n).text;
  // ---------- the town on your clock ----------
  // At real time the town's clock keeps step with the phone's instead of counting seconds, so it can never drift.
  // S.clk is how far the town's time of day is set from the phone's (0 after arriving). When the clocks go forward
  // an hour the town moves on an hour; when they go back, the town waits an hour.
  const phoneMin = () => { const d = new Date(Date.now()); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  A.phoneMin = phoneMin;
  A.synced = () => S.speed === 1 && !S.paused && S.sync !== false;
  function anchor() { if (ST.T) { S.clk = ((ST.T.min - phoneMin()) % 1440 + 1440) % 1440; if (S.clk < 0.5 || S.clk > 1439.5) S.clk = 0; } }
  // Minutes the town is behind the phone's clock (negative: ahead), as the town is set to follow it.
  A.clockGap = () => { if (!ST.T) return 0; const d = ((phoneMin() - ST.T.min) % 1440 + 1440) % 1440; return Math.round(d > 720 ? d - 1440 : d); };
  function syncMins() {
    const target = (phoneMin() + (S.clk || 0)) % 1440, diff = ((target - ST.T.min) % 1440 + 1440) % 1440;
    if (diff <= 180) return diff;
    if (diff >= 1350) return 0;
    anchor(); return 0;
  }
  function tick() {
    const t = Date.now(), gap = t - lastTick, dt = Math.max(0, Math.min(30, gap / 1000)); lastTick = t;
    if (!ST.T || V.busy || document.hidden) { spReset(t); return; }
    awakeCheck(t);
    // The phone put the app to sleep without telling it: make up the time the same way as coming back.
    if (gap > 30000) { spReset(t); if (!V.away) S.seen = now(); catchUp(() => { tabEl.dataset.key = ''; draw(false); }); return; }
    S.lastReal = t;
    if (S.paused || LP.on) { spReset(t); return; }
    const a0 = performance.now(), d0 = ST.T.day, sync = A.synced();
    const changed = advance(sync ? syncMins() : dt * S.speed / 60);
    if (!ST.T) return;
    if (sync || S.speed <= 1) spReset(t); else spNote(t, performance.now() - a0, ST.T.day - d0);
    const c = $('#clock'), n = now(), scrubbing = V.screen === 'map' && UI.scrubAt && UI.scrubAt(A);
    if (c && V.screen === 'town') FX.roll(c, A.clockLine(n));
    else if (c && V.screen === 'map' && !scrubbing) c.textContent = A.mapLine(n);
    const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
    const live = (LIVE[V.screen] && !scrubbing) || ((V.screen === 'person' || V.screen === 'animal') && V.tab === 'now');
    // A new day always redraws, so the cards never describe yesterday. Never while a finger is down or a list is still moving.
    // The redraw is calm: only what changed is replaced. At the fast speeds, where a day flies by in seconds, it waits a little longer.
    if (changed) pending = true;
    const still = V.screen === 'people' && (V.pf === 'dead' || V.pf === 'away' || t - lastDraw < 15000);
    const due = A.fast() ? t - lastDraw > 4000 : t - lastDraw > 2500 || n.day !== lastDay;
    if (pending && sheetEl.hidden && !typing && live && !still && !fingers && t - lastTouch > 1200 && due) { pending = false; draw(false, true); }
  }
  // ---------- keeping up on a cheap phone (S1.3-C, Y84) ----------
  // While the clock runs faster than real time, each minute goes into the speed log (tools storage, never the town or S):
  // { at, speed, msDay: ms of work per town day, lag: how far the clock fell behind real time, 0 to 1 }. The clock ticks
  // once a second; a phone too slow for the speed makes the ticks come late. Behind by more than a fifth for two minutes
  // in a row: a tip on Today, once ever (S.slowTip), suggesting the next slower speed. Display layer only: the town's day
  // goes the same however long it took.
  const SP = A.SP = { t0: Date.now(), ticks: 0, ms: 0, days: 0, behind: 0 };
  function spReset(t) { SP.t0 = t; SP.ticks = 0; SP.ms = 0; SP.days = 0; SP.behind = 0; }
  function spNote(t, ms, days) {
    SP.ticks++; SP.ms += ms; SP.days += days;
    const el = t - SP.t0; if (el < 60000) return;
    const lag = Math.max(0, Math.min(1, 1 - SP.ticks * 1000 / el)), row = { at: t, speed: S.speed, msDay: SP.days ? Math.round(SP.ms / SP.days) : null, lag: Math.round(lag * 100) / 100 };
    if (A.TOOLS && A.TOOLS.speedRow) { try { A.TOOLS.speedRow(row); } catch (e) { /* the tools never stop the town */ } }
    SP.behind = lag > 0.2 ? SP.behind + 1 : 0; SP.t0 = t; SP.ticks = 0; SP.ms = 0; SP.days = 0;
    const i = SPEEDS.findIndex((x) => x[0] === S.speed);
    if (SP.behind >= 2 && S.slowTip === 0 && i > 0) { S.slowTip = 1; S.slowAt = S.speed; saveSettings(); if (V.screen === 'town' && sheetEl.hidden) draw(false); }
  }
  // The tip's words: the speed it couldn't keep up with, and the next slower one.
  A.slowTip = () => {
    // Once the clock is already at or below the speed it would suggest (or paused), the tip has nothing to offer.
    if (S.slowTip !== 1 || !ST.T || S.paused) return null;
    const i = SPEEDS.findIndex((x) => x[0] === S.slowAt); if (i <= 0 || S.speed <= SPEEDS[i - 1][0]) return null;
    return { from: SPEEDS[i][1].toLowerCase(), to: SPEEDS[i - 1][1], speed: SPEEDS[i - 1][0] };
  };
  // Keep the screen on is let go after 10 minutes with no touch, and comes back at the next touch. Founding, a long
  // catch-up and Time-lapse keep the screen on as before.
  let lastAct = Date.now(), awakeIdle = false;
  function acted() { lastAct = Date.now(); if (awakeIdle) { awakeIdle = false; awake(false); } if (started && !timersOn && !document.hidden) { lastTick = Date.now(); timersGo(); } }
  function awakeCheck(t) { if (S.awake && !awakeIdle && !V.busy && !LP.on && t - lastAct > 600000) { awakeIdle = true; try { if (window.Native && Native.keepAwake) Native.keepAwake('false'); } catch (e) { /* older shell */ } } }
  A.awakeCheck = (t) => awakeCheck(t);
  // The town kept going while the app was closed. Every minute away counts, however short.
  // "Since you left" stays until you tap Done or have looked at it in Catch up and left again.
  // "Since you left" set again: it has news not seen to the end yet, and a new stretch starts from its first card.
  function setAway(from, to, hrs) {
    const a = hrs >= 2 ? { from: from, to: to, hrs: hrs } : null;
    if (!a || !V.away || V.away.from !== from) V.ccard = 0;
    V.caught = false; V.away = a;
  }
  function catchUp(done) {
    const T = ST.T, gap = S.lastReal ? Math.max(0, (Date.now() - S.lastReal) / 1000) : 0;
    const from = (V.away && V.away.from) || S.seen || now(), f0 = fails, t0 = Date.now();
    if (!V.away) V.awayRead = false;
    const mins = S.paused ? 0 : Math.min(gap / 60 * S.away, 1440 * 365 * 3);
    const finish = () => { if (S.away !== 1 || S.paused || mins >= 1440 * 365 * 3 || S.clk == null) anchor(); const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour); setAway(from, to, hrs); S.lastReal = Date.now(); lastTick = Date.now(); unsaved = true; done(); };
    if (mins < 1440 * 40) { const idle = mins > 1440 ? A.busy('Since you left', 60000) : null; let left = mins; while (left > 0) { advance(Math.min(left, 1440 * 40)); if (fails !== f0) { if (idle) idle(); return; } left -= 1440 * 40; } if (idle) idle(); finish(); return; }
    point('Before a long catch-up');
    awake(true); V.busy = true; V.screen = 'founding'; V.feye = 'Catching up with ' + T.name; V.fline = 'The town kept going while you were away.'; V.fyear = ST.ymd(T.day).y; V.fpct = 0; draw(true);
    const total = mins, fol = T.follow || [], idle = A.busy('Since you left', 600000); let left = mins; momentsReset(T);
    (function step() {
      const t0 = Date.now();
      while (left > 0 && Date.now() - t0 < 30) { const m = Math.min(left, 1440); let x = T.min + m; if (x >= 1440) { x -= 1440; if (!stepOk()) { idle(); return; } } T.min = x; left -= m; }
      const y = $('#fyear'), b = $('#fbar'); if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((1 - left / total) * 100) + '%';
      momentsShow(T, fol);
      // A long catch-up takes a while, and the app may even be left during it: that time is caught up too.
      if (left > 0) setTimeout(step, 0); else { idle(); awake(false); V.busy = false; V.screen = 'town'; S.lastReal = t0; catchUp(done); if (document.hidden && !V.busy) leaving(); }
    })();
  }
  // The town is ready: on the day you arrive, at the phone's time of day.
  // land 'hello': a town founded from the name step or a code ends on the hello card, with Meet the town after it.
  function arrived(T, d, msg, land) {
    awake(false);
    // Another town (or this one founded again): Roger's recent lines belong to the old one (W.vary).
    if (S.saidK !== firstKey(T)) { S.said = []; S.saidK = firstKey(T); }
    T.min = d.getHours() * 60 + d.getMinutes();
    V.busy = false; V.hc = null; S.lastReal = Date.now(); S.seen = null; S.paused = false; S.keptId = null; V.away = null; V.awayRead = false; V.brokenSave = false; lastTick = Date.now();
    ['pq', 'q', 'pf', 'ps', 'mf', 'mst', 'mz', 'mzBack', 'mapScroll', 'pr', 'range', 'more', 'talk', 'wi', 'scrub', 'plan', 'chart', 'deck', 'deckSay', 'alertAsk', 'schip', 'justOpen', 'dday', 'adday', 'pick', 'cls', 'gf'].forEach((k) => { V[k] = null; }); V.open = {}; V.mapReset = 1; S.clk = 0; alm = null; lapseClear();
    if (land === 'hello') { const pr = deckPr(true); if (!pr.done) pr.ask = 1; saveSettings(); saveTown(); V.stack = []; V.screen = 'hello'; V.arg = null; closeSheet(); draw(true); haptic('confirm'); return; }
    saveSettings(); saveTown(); haptic('heavy'); tab('town'); toast(msg);
  }
  // The town that was kept before founding another is open again from the main save: it needs no place in Kept towns.
  function keptBack() {
    const e = S.keptId && ST.T ? kIndex().towns.find((x) => x.id === S.keptId) : null;
    if (e && e.k === firstKey(ST.T) && e.day === ST.T.day) unkeep(e.id);
    if (ST.T) { S.keptId = V.keptId = null; saveSettings(); }
  }
  // Found a town. With a seed and a start day, the same town comes out again exactly as it first was.
  function found(name, seed, realStart, tries, land) {
    const d = new Date(), start0 = realStart != null ? realStart : ST.realDay(d.getFullYear(), d.getMonth(), d.getDate());
    clearAlerts();
    V.busy = true; V.screen = 'founding'; V.feye = 'Founding ' + name; V.fline = 'The first families are arriving.'; V.fyear = ''; V.fpct = 0; V.stack = []; V.talk = null; V.away = null; closeSheet(); draw(true);
    let T; const idle = A.busy('Founding ' + name, 600000);
    // A founding that goes wrong starts again with new families, instead of stopping for good.
    const again = (e) => { idle(); if (window.console) console.error(e); note(e, 'founding ' + name); ST.coarse = false; if ((tries || 0) < 3) found(name, null, realStart, (tries || 0) + 1, land); else { awake(false); ST.T = null; V.busy = false; if (loadTown() === 'ok') { syncClock(); S.paused = false; V.screen = 'town'; keptBack(); } else { ST.T = null; V.screen = 'welcome'; } draw(true); toast('The town couldn’t be founded. Please try again.'); } };
    try { T = ST.newTown(seed != null ? seed : (Date.now() % 2147483647) | 0, start0, name); T.sim = ST.SIM; } catch (e) { again(e); return; }
    const start = T.start;
    ST.coarse = true; const first = T.day, total = start - 1 - first; momentsReset(T); MOM.from = 0;
    awake(true);
    // While the years go by the year rolls (E44), the town builds itself (E39), and each new decade buzzes once.
    let lastY = null, lastDec = null;
    (function step() {
      try {
        const t0 = Date.now();
        while (T.day < start - 1 && Date.now() - t0 < 40) ST.stepDay();
        const y = $('#fyear'), b = $('#fbar'), l = $('#fline'), yr = ST.ymd(T.day).y;
        if (y) FX.roll(y, String(yr)); if (b) b.style.width = Math.round((T.day - first) / total * 100) + '%';
        if (yr !== lastY) { lastY = yr; FX.skyline(T); const dec = Math.floor(yr / 10); if (lastDec != null && dec !== lastDec) haptic('seg'); lastDec = dec; }
        if (l) momentsShow(T, null);
        if (T.day < start - 1) { setTimeout(step, 0); return; }
        ST.coarse = false; ST.stepDay();
      } catch (e) { again(e); return; }
      stash(); saveFirst(nativeFirst() || !gzOk() ? ST.pack() : ST.packLight(), T); if (ST.ZK) ST.ZK.open(T); idle();
      // Who to watch is for a town you have just founded, not for a town opened from an older save.
      if (!V.keepFrom) S.w2wNew = firstKey(T);
      // Rewound from the seed: the kept copy above is the town as founded, and your people are followed again after it.
      const kf = V.keepFrom; V.keepFrom = null; const kept = kf && seed != null ? keepMine(kf, T) : 0;
      const msg = (kf && seed != null ? 'Back to the day you arrived in ' : 'Welcome to ') + T.name + '. ' + T.live.length + ' people live here.' + (kept ? ' You still follow ' + kept + (kept === 1 ? ' person.' : ' people.') : '');
      // A new town: every window comes on at once, then the hello.
      if (land === 'hello') { FX.skyline(T, { all: true }); haptic('heavy'); setTimeout(() => { if (ST.T === T) arrived(T, d, msg, land); }, FX.calm() ? 200 : 900); }
      else arrived(T, d, msg);
    })();
  }
  // Rewind from the kept copy of the day you arrived: exactly the same town, whatever has changed in the app since.
  function rewind() {
    const T = ST.T, key = firstKey(T);
    if (S.first !== key) { rewindWith(T, null); return; }
    if (rewind.busy) return; rewind.busy = true;
    loadFirst((str) => { rewind.busy = false; if (ST.T === T && !V.busy) rewindWith(T, str); });
  }
  function rewindWith(T, str) {
    const name = T.name, key = firstKey(T);
    // The days start again from the first one, so the lines Roger said lately are forgotten (W.vary).
    S.said = []; S.saidK = key;
    if (!str) {
      if (!sameSim(T)) { toast('This town can’t be rewound. It was founded in an older version of the app.'); return; }
      V.keepFrom = T; found(name, T.seed, T.start - (T.off || 0)); return;
    }
    clearAlerts();
    if (!openSave(str) || firstKey(ST.T) !== key) { if (sameSim(T)) { V.keepFrom = T; found(name, T.seed, T.start - (T.off || 0)); } else { ST.T = T; toast('This town can’t be rewound.'); } return; }
    ST.T.name = name; V.stack = []; V.talk = null; closeSheet();
    const kept = keepMine(T, ST.T);
    arrived(ST.T, new Date(), 'Back to the day you arrived in ' + name + '. ' + ST.T.live.length + ' people live here.' + (kept ? ' You still follow ' + kept + (kept === 1 ? ' person.' : ' people.') : ''));
  }
  // Rewind keeps who you follow, your notes and your pins, for everyone who was already there on the day you arrived.
  // (Following someone only decides what gets written down about them, as it would if you followed them again.)
  function keepMine(a, b) {
    const same = (x, y) => x && y && x.fn === y.fn && x.bn === y.bn && x.b === y.b && x.sex === y.sex, ok = (id) => same(a.P[id], b.P[id]);
    b.follow = (a.follow || []).filter(ok);
    const n = {}; Object.keys(a.notes || {}).forEach((id) => { if (ok(+id)) n[id] = a.notes[id]; }); if (Object.keys(n).length) b.notes = n;
    const pins = (a.pins || []).filter((i) => { const x = a.ei[i], y = b.ei[i]; return x && y && x.k === y.k && x.d === y.d && String(x.w) === String(y.w); }); if (pins.length) b.pins = pins;
    // The animals too (S13-B), the ones already here that day.
    b.fa = (a.fa || []).filter((i) => { const x = (a.A || []).find((y) => y.i === i), y = (b.A || []).find((z) => z.i === i); return !!x && !!y && x.uid === y.uid && x.n === y.n && x.b === y.b; });
    // And the shops (S14-C): the ones that were the same place with the same name that day.
    b.fp = (a.fp || []).filter((i) => { const x = (a.L || [])[i], y = (b.L || [])[i]; return !!x && !!y && !!y.biz && !y.biz.pub && x.k === y.k && x.n === y.n; });
    return b.follow.length;
  }
  A.keepMine = keepMine;
  A.prepareFirst = () => prepareFirst();
  A.redraw = () => { if (!V.busy) draw(false); };
  A.blocked = () => { try { return !!(window.Native && Native.notifAllowed && Native.notifAllowed() === 'false'); } catch (e) { return false; } };
  // The screen stays on while the town is founded, caught up or run ahead, and always if Keep the screen on is set.
  function awake(on) { if (on) awakeIdle = false; try { if (window.Native && Native.keepAwake) Native.keepAwake(on || (S.awake && !awakeIdle) ? 'true' : 'false'); } catch (e) { /* older shell */ } }
  function clearAlerts() { try { if (window.Native && Native.schedule) Native.schedule('[]'); } catch (e) { /* none */ } }
  // Before a new town is saved over one this version couldn't open, the old one is moved aside instead of deleted.
  function stash() { if (!V.brokenSave) return; try { if (window.Native && Native.stash) Native.stash(); else { const o = localStorage.getItem(TKEY); if (o) localStorage.setItem(TKEY + '.old', o); } } catch (e) { /* none */ } }

  // ---------- keeping towns safe: restore points and kept towns ----------
  // Whole towns kept beside the one being played, each in its own file (smalltown.keep.* in a desktop browser),
  // with a small list of them in 'index'. A restore point is a dated copy taken before a reset, a skip ahead or a
  // long catch-up; a kept town is one put aside to play another. Neither ever runs: they are saved towns, nothing more.
  const KK = 'smalltown.keep.', MAXP = A.MAXP = 6;
  A.canKeep = () => !window.Native || !!Native.keepPut;
  // In a desktop browser every kept copy but the list itself is gzipped (bigPut, S1.5-A); reading one back calls back (kGetA).
  function kPut(n, str) { try { if (window.Native) return !!Native.keepPut && Native.keepPut(n, str) !== 'fail'; if (n === 'index') localStorage.setItem(KK + n, str); else return bigPut(KK + n, str); return true; } catch (e) { return false; } }
  function kGet(n) { try { if (window.Native) return (Native.keepGet && Native.keepGet(n)) || null; return localStorage.getItem(KK + n); } catch (e) { return null; } }
  function kGetA(n, cb) { if (window.Native) { cb(kGet(n)); return; } try { bigGet(KK + n, cb); } catch (e) { cb(null); } }
  function kDel(n) { try { if (window.Native) { if (Native.keepDel) Native.keepDel(n); } else bigDel(KK + n); } catch (e) { /* gone */ } }
  function kList() { try { if (window.Native) return Native.keepList ? JSON.parse(Native.keepList() || '[]') : []; return Object.keys(localStorage).filter((k) => k.indexOf(KK) === 0).map((k) => k.slice(KK.length)).concat(Object.keys(ZMEM).filter((k) => k.indexOf(KK) === 0 && localStorage.getItem(k) == null).map((k) => k.slice(KK.length))); } catch (e) { return []; } }
  let KI = null, uidN = 0;
  const uid = (c) => c + Date.now().toString(36) + (++uidN).toString(36);
  const fname = (k) => 'first-' + String(k).replace(/[^0-9A-Za-z-]/g, '_');
  function kIndex() {
    if (KI) return KI;
    let o = null; try { o = JSON.parse(kGet('index') || 'null'); } catch (e) { o = null; }
    // No list, or one that can't be read, while kept towns or restore points are on the phone: the list was lost.
    // Then only what is taken off the list is deleted, never a file just because the list doesn't name it.
    const lost = !(o && typeof o === 'object') && kList().some((n) => /^[tp]/.test(n));
    o = o && typeof o === 'object' ? o : {}; if (lost) o.orph = 1;
    ['pts', 'towns'].forEach((k) => { o[k] = Array.isArray(o[k]) ? o[k].filter((e) => e && e.id) : []; });
    o.f = o.f && typeof o.f === 'object' ? o.f : {};
    KI = o; return o;
  }
  A.kept = () => kIndex();
  // Write the list, then remove what was taken off it (gone: their ids) and anything kept that nothing on it points to
  // any more. Answers false if the list couldn't be written: then nothing is removed, and the list is read again from
  // the phone, as it still is there.
  function kSave(o, gone) {
    const k = {}, drop = (gone || []).slice(); o.pts.concat(o.towns).forEach((e) => { k[e.k] = 1; });
    Object.keys(o.f).forEach((key) => { if (!k[key]) { delete o.f[key]; drop.push(fname(key)); } });
    if (!kPut('index', JSON.stringify(o))) { KI = null; return false; }
    KI = o;
    const want = { index: 1 }; o.pts.concat(o.towns).forEach((e) => { want[e.id] = 1; }); Object.keys(o.f).forEach((key) => { want[fname(key)] = 1; });
    drop.forEach((n) => { if (!want[n]) kDel(n); });
    if (!o.orph) kList().forEach((n) => { if (!want[n]) kDel(n); });
    return true;
  }
  // The copy of the day you arrived goes with a town that is put aside, so it can still be rewound when it comes back.
  // Answers the name of the file it wrote, if it wrote one.
  function keepFirst(T, o) {
    const key = firstKey(T); if (o.f[key] || S.first !== key) return null;
    if (window.Native && Native.loadFirst) { let str = null; try { str = Native.loadFirst(); } catch (e) { str = null; } if (str && kPut(fname(key), str)) { o.f[key] = 1; return fname(key); } return null; }
    // The browser keeps one copy only: it is copied aside (as it is, still gzipped) just before another town's first day
    // takes its place (firstAside, from saveFirst).
    return null;
  }
  // In the browser, the copy of the day you arrived of the town before is put aside for its restore points and kept towns,
  // when another town's copy is about to take its place.
  function firstAside(next) {
    try {
      const was = S.first; if (!was || was === next || window.Native) return;
      const o = kIndex(); if (o.f[was] || !o.pts.concat(o.towns).some((e) => e.k === was)) return;
      if (bigCopy(FKEY, KK + fname(was))) { o.f[was] = 1; kSave(o); }
    } catch (e) { /* no room: Rewind for that kept town founds it again from its seed */ }
  }
  function firstBack(T) {
    const key = firstKey(T), o = kIndex();
    if (S.first !== key && o.f[key]) {
      if (!window.Native && !nativeFirst()) { try { firstAside(key); if (bigCopy(KK + fname(key), FKEY)) { S.first = key; S.noFirst = null; saveSettings(); } } catch (e) { /* no room */ } }
      else { const str = kGet(fname(key)); if (str) saveFirst(str, T); }
    }
    setTimeout(prepareFirst, 2000);
  }
  function packNow() { ST.T.app = { rt: Date.now(), seen: S.seen || null }; return (ST.packLight || ST.pack)(); }
  const entry = (id, T, why) => ({ id: id, k: firstKey(T), name: T.name, day: T.day, off: T.off || 0, min: T.min || 0, pop: T.live.length, at: Date.now(), why: why });
  // A restore point of the town as it is now. Not twice for the same moment.
  // Answers true when it is kept, false when there was no room, and null when this version of the app can't keep one.
  // keep: a restore point that must not be the one dropped to make room (the one being gone back to).
  function point(why, keep, quiet) {
    const T = ST.T; if (!T || !A.canKeep()) return null;
    const o = kIndex(), top = o.pts[0];
    if (top && top.k === firstKey(T) && top.day === T.day && Math.abs((top.min || 0) - (T.min || 0)) < 1) return true;
    const id = uid('p');
    const full = () => { if (!quiet) toast('There wasn’t room on the phone for a restore point.'); return false; };
    if (!kPut(id, packNow())) return full();
    const fw = keepFirst(T, o); o.pts.unshift(entry(id, T, why));
    const gone = []; while (o.pts.length > MAXP) { let i = o.pts.length - 1; if (o.pts[i].id === keep) i--; gone.push(o.pts.splice(i, 1)[0].id); }
    if (!kSave(o, gone)) { kDel(id); if (fw) kDel(fw); return full(); }
    return true;
  }
  // Put the town you have now in Your towns. Answers its id, or null if it couldn't be kept.
  // Before a reset, a skip or a different town: keep a restore point, and if there was no room, ask before going on.
  // keep: a restore point that must not be dropped to make room (the one being gone back to).
  function guarded(why, go, keep) {
    if (point(why, keep || null, true) !== false) { go(); return; }
    V.then = go;
    openSheet('<h2>No room for a restore point</h2><p class="ctext">There wasn’t room on the phone to keep a copy of ' + esc(ST.T.name) + ' first, so you couldn’t go back to it from Your towns. Deleting a kept town or freeing some space on the phone makes room.</p><button type="button" class="wide danger" data-act="noroom">Go ahead anyway</button><button type="button" class="wide" data-act="closesheet">Not now</button>');
  }
  function keepTown() {
    const T = ST.T; if (!T) return null;
    if (!A.canKeep()) { toast('This version of the app can’t keep towns.'); return null; }
    const id = uid('t'), o = kIndex();
    const full = () => { toast('There wasn’t room on the phone to keep ' + T.name + '.'); return null; };
    if (!kPut(id, packNow())) return full();
    const fw = keepFirst(T, o); o.towns.unshift(entry(id, T, null));
    if (!kSave(o)) { kDel(id); if (fw) kDel(fw); return full(); }
    return id;
  }
  A.point = (why) => point(why);
  function unkeep(id) { const o = kIndex(); o.towns = o.towns.filter((e) => e.id !== id); return kSave(o, [id]); }
  // Open a kept or saved town in place of the one you have now. If it won't open, the town you have stays exactly as it was.
  // The town comes back just as it was kept: the time since doesn't count.
  function swapIn(str, msg) {
    if (V.busy) return false;
    const T0 = ST.T, C0 = ST.C, coarse = ST.coarse;
    if (!openSave(str)) { ST.T = T0; ST.C = C0; ST.coarse = coarse; return false; }
    const T = ST.T;
    clearAlerts(); lapseClear(); stash(); awake(false);
    if (T.min == null) T.min = 720;
    ['pq', 'q', 'pf', 'ps', 'mf', 'mst', 'mz', 'mzBack', 'mapScroll', 'pr', 'range', 'more', 'talk', 'wi', 'scrub', 'plan', 'chart', 'oldName', 'keptId', 'inFile', 'deck', 'deckSay', 'alertAsk', 'schip', 'justOpen', 'dday', 'adday', 'pick', 'cls', 'gf'].forEach((k) => { V[k] = null; }); V.open = {};
    V.mapReset = 1; V.brokenSave = false; V.away = null; V.awayRead = false; V.stack = []; V.hc = null; alm = null; themeKey = ''; S.keptId = null;
    S.lastReal = Date.now(); S.seen = null; lastTick = Date.now(); anchor();
    saveSettings(); saveTown(); firstBack(T); haptic('heavy'); tab('town'); toast(msg);
    return true;
  }
  function goBack(id) {
    const e = kIndex().pts.find((x) => x.id === id); if (!e) return;
    kGetA(id, (str) => { if (!V.busy) goBackWith(e, id, str); });
  }
  function goBackWith(e, id, str) {
    if (!str) { toast('That restore point couldn’t be read.'); return; }
    const go = () => { if (!swapIn(str, 'Back to ' + e.name + ' as it was on ' + ST.dateAt(e.day, e.off) + '.')) toast('That restore point couldn’t be opened by this version of the app.'); };
    // The town you have now is kept as a restore point first. If there is no room for it, ask before replacing it.
    if (ST.T) guarded('Before going back', go, id); else go();
  }
  function switchTo(id) {
    const e = kIndex().towns.find((x) => x.id === id); if (!e) return;
    kGetA(id, (str) => { if (!V.busy) switchWith(e, id, str); });
  }
  function switchWith(e, id, str) {
    if (!str) { toast(e.name + ' couldn’t be read.'); return; }
    const mine = ST.T ? keepTown() : 'none'; if (!mine) return;
    if (!swapIn(str, 'Back in ' + e.name + '. Time stood still here while you were away.')) { if (mine !== 'none') unkeep(mine); toast(e.name + ' couldn’t be opened by this version of the app.'); return; }
    unkeep(id);
  }
  // ---------- a town to and from a file ----------
  const fileName = (T) => (T.name + ' ' + ST.dateStr(T.day)).replace(/[^\w ,.-]/g, '') + '.json';
  function fileSave() {
    const T = ST.T; if (!T) return; const str = packNow();
    try {
      if (window.Native) { if (Native.saveFile) Native.saveFile(fileName(T), str); else toast('This version of the app can’t save to a file.'); return; }
      const a = document.createElement('a'), u = URL.createObjectURL(new Blob([str], { type: 'application/json' }));
      a.href = u; a.download = fileName(T); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      A.fileDone('saved');
    } catch (e) { A.fileDone('fail'); }
  }
  A.fileDone = (r) => { if (r === 'saved') toast('Saved. Keep the file somewhere safe, or send it on.'); else if (r === 'fail') toast('That file couldn’t be used.'); else if (r === 'none') toast('This phone has no file picker.'); };
  function fileOpen() {
    try {
      if (window.Native) { if (Native.openFile) Native.openFile(); else toast('This version of the app can’t open files.'); return; }
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain'; inp.id = 'filein'; inp.hidden = true;
      inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return; const r = new FileReader(); r.onload = () => fileIn(String(r.result || '')); r.onerror = () => A.fileDone('fail'); r.readAsText(f); };
      document.body.appendChild(inp); inp.click();
    } catch (e) { A.fileDone('fail'); }
  }
  // A file has been read: say what town is in it before anything is replaced.
  function fileIn(str) {
    let o = null; try { o = JSON.parse(str); } catch (e) { o = null; }
    if (!o || !Array.isArray(o.P) || !Array.isArray(o.E) || o.seed == null || o.day == null) { toast('That isn’t a Small Town file.'); return; }
    if (V.busy) { toast('Try again once the town has finished.'); return; }
    V.inFile = str;
    openSheet('<h2>Open ' + esc(o.name || 'this town') + '?</h2><p class="ctext">' + ST.dateAt(o.day, o.off || 0) + ' · ' + (Array.isArray(o.live) ? o.live.length : '?') + ' people live there.' + (ST.T ? ' ' + esc(ST.T.name) + ' is kept in Your towns, just as it is.' : '') + '</p><button type="button" class="wide solid" data-act="fileopen2">Open it</button><button type="button" class="wide" data-act="closesheet">Not now</button>');
  }
  // The phone has read a picked file. It waits there until the town isn't busy, and the app also looks for one when it
  // starts, as Android may have closed and re-opened the app while the file picker was open.
  function fileWaiting() { if (V.busy) return; let s = ''; try { if (window.Native && Native.takeFile) s = Native.takeFile() || ''; } catch (e) { s = ''; } if (s) fileIn(s); }
  A.fileIn = () => fileWaiting();
  A.fileInText = (s) => fileIn(s);
  // A town code: the seed, the day it was founded for and the version of the town's rules.
  A.townCode = (T) => (T && sameSim(T) ? ST.CODE.make(T.seed, T.start - T.off, ST.SIM) : null);

  // ---------- a bug report from the phone ----------
  // Everything someone fixing a problem would ask first, as plain text for the phone's share sheet.
  // It holds no town, only where it stands; a file of the town can be sent as well, from Your towns.
  A.report = () => {
    const T = ST.T, e = A.lastErr(), L = ['Small Town bug report', 'Build ' + A.BUILD + ' · town rules version ' + ST.SIM, 'Sent ' + new Date(Date.now()).toISOString()];
    if (T) L.push('Town: ' + T.name + ' · ' + ST.dateStr(T.day) + ' · ' + T.live.length + ' people · seed ' + T.seed + ' · start ' + (T.start - (T.off || 0)) + ' · founded in version ' + (T.sim || 1) + (A.townCode(T) ? ' · code ' + A.townCode(T) : ''));
    else L.push('No town open.');
    L.push('Speed ' + S.speed + (S.paused ? ' (paused)' : '') + ' · while away ' + S.away + ' · last save ' + (S.saveFail ? 'FAILED' : 'ok') + ' · restore points ' + kIndex().pts.length + ' · kept towns ' + kIndex().towns.length);
    if (V.hc && V.hc.rows && V.hc.T === T) L.push('Health check: ' + V.hc.rows.map((r) => (r[0] === false ? 'PROBLEM ' : r[0] === 'na' ? 'not for this town ' : r[0] ? 'ok ' : '? ') + r[1]).join('; '));
    // The laws (S0.6): the broken ones' ids and counts, judged by the town's own version.
    // A check from an earlier town day is not reused: the laws are judged again on the town as it is now.
    if (T && ST.lawCheck) {
      const lc = V.hc && V.hc.T === T && V.hc.laws && V.hc.key === firstKey(T) + ':' + T.day ? V.hc.laws : ST.lawCheck(T), later = lc.skipped.filter((id) => ST.LAWS.byId(id) && ST.LAWS.byId(id).from > ST.SIM).length;
      L.push('Laws: ' + lc.ok.length + ' hold, ' + lc.broken.length + ' broken' + (lc.broken.length ? ' (' + lc.broken.map((b) => b.id + ' ' + b.n).join(', ') + ')' : '') + ', ' + (lc.pc ? lc.pc.length : 0) + ' checked on the computer, ' + (lc.skipped.length - later) + ' not for this town, ' + later + ' for a later build');
    }
    L.push('Phone: ' + (navigator.userAgent || '?') + ' · screen ' + window.innerWidth + '×' + window.innerHeight);
    if (e) L.push('', 'Last problem, ' + new Date(e.at).toISOString() + ', in ' + e.where + (e.when ? ' (town date ' + e.when + ')' : '') + ', build ' + e.build + ':', e.msg, e.stack || '');
    else L.push('', 'No problem on record.');
    return L.join('\n');
  };
  function shareText(text, alt) { try { if (window.Native && Native.share) Native.share(text); else if (navigator.share) navigator.share({ text: text }); else toast(alt); } catch (e) { toast(alt); } }

  // ---------- the town health check ----------
  // The same self-check as the computer tests (src/audit.js), then the save: saved and opened again it must be the very
  // same town and go on the same way for a week. Then Rewind: the kept first day must open, and this build, founding
  // the town again from its seed, must give exactly that day. All of it runs on copies; the town itself is not touched.
  function health() {
    // A check still running for a town that has since been replaced is dropped (live() below does the same).
    const T = ST.T; if (!T || V.busy || (V.hc && V.hc.busy && V.hc.T === T)) return;
    const key = firstKey(T) + ':' + T.day, hc = V.hc = { key: key, T: T, busy: true, rows: [] };
    const live = () => { if (V.hc === hc && ST.T === T) return true; if (V.hc === hc) { V.hc = null; if (V.screen === 'health') draw(false); } hc.busy = false; return false; };
    const row = (ok, t, x) => { hc.rows.push([ok, t, x]); if (V.screen === 'health') draw(false); };
    const sandbox = (f) => { const real = ST.T, realC = ST.C, coarse = ST.coarse; try { ST.coarse = false; return f(); } catch (e) { if (window.console) console.error(e); return null; } finally { ST.T = real; ST.C = realC; ST.coarse = coarse; } };
    const steps = [
      () => {
        // The laws of the town (src/laws.js), judged by the version the town was founded in, then the self-check's own lines.
        const p = ST.audit ? ST.audit(T, { laws: false }) : [], L = ST.lawCheck ? ST.lawCheck(T) : null;
        if (!L) { row(!p.length, p.length ? p.length + ' things don’t add up' : 'Everyone and everything adds up', p.length ? p.slice(0, 4).join('. ') + '.' : 'People, families, homes, jobs, the council, circles, cases, loans and the causes of every event: the same check as the computer tests.'); return; }
        hc.laws = L; const all = L.ok.length + L.broken.length, nb = L.broken.length;
        // The laws themselves are listed under this row (UI.lawsCard), so the row only sums them up.
        row(!nb && !p.length, !nb && !p.length ? 'Everyone and everything adds up' : 'Something doesn’t add up',
          (nb ? nb + ' of the ' + all + (nb === 1 ? ' laws is' : ' laws are') + ' broken: they are listed below. ' : 'All ' + all + ' laws of the town hold' + (L.pc && L.pc.length ? ' (' + (L.pc.length === 1 ? 'one more is' : L.pc.length + ' more are') + ' checked on the computer)' : '') + ', and people, families, homes, jobs, money and the causes of every event add up. ') + (p.length ? p.length + ' other things don’t add up: ' + p.slice(0, 3).join('. ') + '.' : ''));
      },
      () => {
        const full = ST.pack(), light = (ST.packLight || ST.pack)(), kb = Math.round(light.length / 1024);
        const r = sandbox(() => {
          ST.unpack(light); const back = (ST.packLight || ST.pack)() === light;
          const run = (s) => { ST.unpack(s); for (let i = 0; i < 7; i++) ST.stepDay(); return (ST.packLight || ST.pack)(); };
          return { back: back, same: run(full) === run(light) };
        });
        if (!r) row(false, 'The save couldn’t be opened again', 'Share the details so it can be fixed.');
        else row(r.back && r.same, r.back && r.same ? 'The save opens as the very same town' : 'The save doesn’t open as the same town', 'Saved and opened again, it ' + (r.back ? 'is the same town' : 'is NOT the same town') + ', and the next week ' + (r.same ? 'goes exactly the same' : 'goes DIFFERENTLY') + '. The save is ' + (kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB') + (S.saveFail ? '. The last save FAILED: the phone may be out of space.' : '.'));
      },
      () => { if (S.first !== firstKey(T)) return firstStep(null); loadFirst((str) => { if (live()) firstStep(str); }); return false; }
    ];
    // Rewind's row: the kept copy opens, and founding the town again from its seed gives exactly that day.
    function firstStep(str) {
      {
        const k = firstKey(T);
        const C = str ? sandbox(() => { const t = ST.unpack(str); return firstKey(t) === k ? { name: t.name, day: t.day } : null; }) : null;
        if (str && C) row(true, 'The day you arrived is kept', 'Rewind goes back to ' + ST.dateStr(C.day) + ' from the copy kept on this phone.');
        else if (str) row(false, 'The kept copy of the day you arrived won’t open', sameSim(T) ? 'Rewind would found the town again from its seed instead.' : 'Rewind isn’t possible for this town.');
        else row(sameSim(T) ? null : 'na', sameSim(T) ? 'No copy of the day you arrived yet' : 'Rewind isn’t possible for this town', sameSim(T) ? 'One is being made now, from the town’s seed.' : 'It was founded in an older version of the app, so founding it again would bring different people.');
        if (!sameSim(T) || typeof Worker === 'undefined') { finish(); return false; }
        let w; try { w = new Worker('first.js'); } catch (e) { finish(); return false; }
        hc.step = 'Founding the town again from its seed, to compare. This takes a little while.'; if (V.screen === 'health') draw(false);
        w.onmessage = (m) => {
          w.terminate(); if (!live()) return; const d = m.data || {}, strip = (s) => { try { const o = JSON.parse(s); ST.PLAYERKEYS.forEach((k) => { delete o[k]; }); return JSON.stringify(o); } catch (e) { return ''; } };
          if (!d.ok) row(false, 'This build couldn’t found the town again', String(d.err || ''));
          else if (str && C) { const same = strip(d.str) === strip(str); row(same, same ? 'Rewind gives the very same town on this build' : 'This build would found a different town', same ? 'Founded again from its seed, it comes out exactly as the kept copy: the same people and the same sixty years. The town code gives the same town too.' : 'Rewind still uses the copy kept on this phone, so it is safe, but the town code would give a different town. Share the details so it can be fixed.'); }
          else {
            let o = null; try { o = JSON.parse(d.str); } catch (e) { o = null; }
            const same = !!o && o.P.length <= T.P.length && o.P.every((p0, i) => { const p = ST.fat(p0), q = T.P[i]; return q && q.fn === p.fn && q.sex === p.sex && q.bn === p.bn && q.b === p.b; });
            if (same) saveFirst(d.str, T); else { S.noFirst = firstKey(T); saveSettings(); }
            row(same, same ? 'Rewind gives the very same town on this build' : 'Founding it again brings different people', same ? 'Founded again from its seed, everyone who was there on the day you arrived comes out the same. That copy is kept now, for Rewind.' : 'So Rewind isn’t possible for this town.');
          }
          finish();
        };
        w.onerror = () => { try { w.terminate(); } catch (e) { /* gone */ } if (live()) { row(false, 'This build couldn’t found the town again', 'The background worker stopped.'); finish(); } };
        w.postMessage({ seed: T.seed, start: T.start - (T.off || 0), name: C ? C.name : T.name, light: str ? firstLight() : !nativeFirst() && gzOk() });
        return false;
      }
    }
    function finish() { hc.busy = false; hc.step = null; hc.at = Date.now(); if (V.screen === 'health') draw(false); }
    let i = 0;
    (function next() {
      if (!live()) return;
      if (i >= steps.length) { finish(); return; }
      hc.step = ['Checking everyone and everything…', 'Saving and opening a copy…', 'Checking Rewind…'][i]; if (V.screen === 'health') draw(false);
      setTimeout(() => { if (!live()) return; let go = true; try { go = steps[i++]() !== false; } catch (e) { if (window.console) console.error(e); row(false, 'The check itself went wrong', String(e && e.message || e)); } if (go) next(); }, 60);
    })();
  }
  A.health = () => health();

  // ---------- big moments while years go by ----------
  // During founding, a long catch-up or a skip, the biggest thing of each stretch is named under its decade,
  // and each one stays on screen long enough to read.
  const MOM = { at: 0, from: 0, dec: 0, lines: [] };
  function momentsReset(T) { MOM.at = 0; MOM.from = T.eid - 1; MOM.dec = 0; MOM.lines = []; }
  function momentsShow(T, follow) {
    // The label is the decade of the year on screen, and only lines from that decade stay under it.
    const cy = ST.year(T.day), cdec = Math.floor(cy / 10) * 10, l = $('#fline');
    let changed = false;
    if (cdec !== MOM.dec) { changed = MOM.dec !== 0 || MOM.lines.length > 0; MOM.dec = cdec; MOM.lines = []; }
    if (Date.now() - MOM.at >= 2600) {
      let e = ST.TIME.biggest(T, MOM.from, follow);
      // Few things are that big while the past is written in broad strokes: then the biggest public thing of the stretch.
      if (!e) for (let i = T.E.length - 1; i >= 0 && T.E[i].i > MOM.from; i--) { const x = T.E[i]; if (x.m >= 3 && (!e || x.m > e.m) && ST.printable(x) && !W.hushed(x)) e = x; }
      MOM.from = T.eid - 1;
      if (e) {
        const y = ST.year(e.d), t = W.historyLine(e);
        if (y >= cdec && t) { MOM.at = Date.now(); MOM.lines.push(y + ' · ' + t); if (MOM.lines.length > 3) MOM.lines.shift(); changed = true; }
      }
    }
    if (changed && l) l.innerHTML = '<span class="lbl">The ' + cdec + 's</span>' + MOM.lines.map((t, i) => '<span class="fm' + (i === MOM.lines.length - 1 ? ' new' : '') + '">' + esc(t) + '</span>').join('');
  }

  // ---------- skipping ahead ----------
  // The real town runs forward, a day at a time as always, as fast as the phone allows. Years: then the archive opens.
  // The next big thing: it stops at the hour something big happens to someone you follow (three years at most).
  // A day or a week (years 0, from the Time sheet): no question first and no restore point; skipDays shows it.
  function skipAhead(days, big, years, sure) {
    const short = !big && years === 0; if (short) sure = true;
    if (!ST.T || V.busy) return;
    const T = ST.T, from = now(), f0 = fails, d0 = T.day, end = T.day + days;
    const fol = (T.follow || []).filter((id) => ST.here(ST.P(id)));
    const hit = (e) => (fol.length ? e.m >= 3 && e.w.some((id) => fol.indexOf(id) >= 0) : e.m >= 4) && (fol.length || ST.printable(e));
    closeSheet();
    if (big) { const e = T.E.filter((x) => x.d === T.day && x.h * 60 > T.min && hit(x)).reduce((a, x) => (!a || x.h < a.h ? x : a), null); if (e) { T.min = e.h * 60 + 1; unsaved = true; anchor(); saveSettings(); go('event', e.i); return; } }
    if (!sure) { guarded(big ? 'Before skipping to the next big thing' : 'Before skipping ahead ' + (years === 1 ? 'a year' : years + ' years'), () => skipAhead(days, big, years, true)); return; }
    clearAlerts(); awake(true); momentsReset(T); V.wi = null;
    if (short) { skipDays(days); return; }
    V.busy = true; V.stop = false; V.screen = 'founding'; V.fyear = ST.ymd(T.day).y; V.fpct = 0;
    V.feye = big ? 'Looking ahead' : 'Skipping ahead ' + (years === 1 ? 'a year' : years + ' years');
    V.fline = big ? 'Until something big happens to ' + (fol.length ? 'someone you follow.' : 'the town.') : 'Everything that happens in these years is real.';
    draw(true); screenEl.insertAdjacentHTML('beforeend', '<button type="button" class="wide" data-act="stopskip">Stop here</button>');
    let found = null; const idle = A.busy(big ? 'Until something big' : 'Skipping years', 900000);
    (function step() {
      const t0 = Date.now();
      while (!found && !V.stop && T.day < end && Date.now() - t0 < 40) {
        if (!stepOk()) { idle(); return; }
        if (big) for (let j = T.E.length - 1; j >= 0 && T.E[j].d === T.day; j--) if (hit(T.E[j]) && (!found || T.E[j].h <= found.h)) found = T.E[j];
      }
      if (fails !== f0 || ST.T !== T) { idle(); return; }
      const y = $('#fyear'), b = $('#fbar'); if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((T.day - d0) / days * 100) + '%';
      momentsShow(T, fol);
      S.lastReal = Date.now(); lastTick = Date.now();
      if (!found && !V.stop && T.day < end) { setTimeout(step, 0); return; }
      idle(); V.busy = false; awake(false); unsaved = true;
      if (found) T.min = found.h * 60 + 1;
      anchor(); S.lastReal = Date.now(); lastTick = Date.now();
      const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour);
      setAway(from, to, hrs); V.awayRead = false; tabEl.dataset.key = '';
      // Left during the skip: leaving() saved nothing then (busy), so save and plan the alerts for the absence now.
      if (document.hidden) leaving(); else { saveSettings(); saveTown(); }
      const span = !big && !V.stop ? (years === 1 ? 'A year' : years + ' years') : UI.span(Math.max(1, hrs));
      if (big) { tab('town'); if (found) { go('event', found.i); toast(span + ' later.', null, ST.W.hushRoger(found)); } else toast(V.stop ? 'Stopped after ' + span + '.' : 'Nothing big happened to ' + (fol.length ? 'your people' : 'the town') + ' in three years.'); }
      else { V.pr = 'all'; tab('paper'); toast((V.stop ? 'Stopped after ' : '') + span + (V.stop ? '.' : ' went by.') + ' Here is the archive.'); }
    })();
  }

  // A day or a week (E40): the skipping screen. The town runs a day at a time as always, but never ahead of what is shown,
  // so the date flips and the sun and moon cross at a steady pace (about two seconds a day, a week in about three).
  // Roger sleeps; at the end he wakes and reacts to the biggest thing (V.skipEnd), with See what happened (skipsee).
  // The pace is only for the eye: in the background, or after Stop here, it runs as fast as the phone allows.
  function skipDays(days) {
    const T = ST.T, from = now(), f0 = fails, d0 = T.day, end = T.day + days, eid0 = T.eid - 1, h0 = T.min / 60;
    const fol = (T.follow || []).filter((id) => ST.here(ST.P(id)));
    const ms = (FX.calm() ? 250 : days === 1 ? 2200 : 450) * (days > 7 ? 7 / days : 1), t0 = Date.now();
    V.busy = true; V.stop = false; V.skipEnd = null; V.skip = { days: days, d0: d0, h0: h0 }; V.skipDay = d0; V.stack = [];
    V.screen = 'skipping'; draw(true);
    (function step() {
      const t1 = Date.now(), fast = V.stop || document.hidden;
      // How far the eye has got, in days (with the hour), and the day the sim must at least have reached for it.
      const shown = fast ? days : Math.min(days, (t1 - t0) / ms), need = Math.min(days, Math.floor(h0 / 24 + shown) + 1);
      while (!V.stop && T.day < end && T.day - d0 < (fast ? days : need) && Date.now() - t1 < 40) if (!stepOk()) return;
      if (fails !== f0 || ST.T !== T) return;
      const sday = Math.min(T.day, d0 + Math.floor(h0 / 24 + shown));
      if (sday !== V.skipDay) { V.skipDay = sday; FX.flip($('#sdate'), UI.skipDate(sday)); }
      FX.skipAt(h0 + shown * 24, V.stop ? (T.day - d0) / days : shown / days);
      S.lastReal = Date.now(); lastTick = Date.now();
      if (!V.stop && (T.day < end || shown < days)) { setTimeout(step, T.day - d0 < need ? 0 : 16); return; }
      V.busy = false; awake(false); unsaved = true;
      anchor(); S.lastReal = Date.now(); lastTick = Date.now();
      const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour);
      setAway(from, to, hrs); V.awayRead = false; tabEl.dataset.key = '';
      const e = W.skipBig(T, eid0, fol, to);
      V.skipEnd = { i: e ? e.i : null, days: days, stopped: !!V.stop && T.day < end, hrs: hrs, n: e ? 0 : V.away ? UI.awayEvents(A).length : W.skipCount(T, eid0, to) };
      W.cache.clear();
      if (document.hidden) leaving(); else { saveSettings(); saveTown(); }
      if (V.screen === 'skipping') { draw(false); FX.skipAt(to.hour + to.min / 60, 1); haptic('confirm'); }
    })();
  }

  // ---------- time-lapse ----------
  // The town runs at a few days to a season a second while big headlines come and go, each for a couple of seconds.
  const LP = A.lapse = { on: false, cur: null, past: [], q: [] };
  function lapseStart() { if (!ST.T || V.busy) return; V.wi = null; Object.assign(LP, { on: true, last: Date.now(), acc: 0, q: [], at: 0, from: ST.T.eid - 1 }); awake(true); draw(false); lapseLoop(); }
  // A town replaced (rewound, refounded or new): the old town's headlines go with it.
  function lapseClear() { LP.on = false; LP.cur = null; LP.past = []; LP.q = []; }
  function lapseStop() { if (!LP.on) return; LP.on = false; awake(false); anchor(); saveSettings(); saveTown(); if (V.screen === 'lapse') draw(false); }
  function lapseLoop() {
    if (!LP.on) return;
    if (V.screen !== 'lapse' || document.hidden || !ST.T || V.busy) { lapseStop(); return; }
    const T = ST.T, t = Date.now(), f0 = fails, fol = T.follow || [];
    LP.acc = Math.min(LP.acc + Math.min(0.5, (t - LP.last) / 1000) * (S.lpace || 30), 4); LP.last = t;
    while (LP.acc >= 1 && Date.now() - t < 45) { if (!stepOk() || fails !== f0) { LP.on = false; return; } LP.acc--; unsaved = true; }
    S.lastReal = Date.now(); lastTick = S.lastReal;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].i > LP.from; i--) {
      const e = T.E[i], mine = e.w.some((id) => fol.indexOf(id) >= 0);
      if ((e.m >= 4 || (mine && e.m >= 3)) && (mine || ST.printable(e))) LP.q.push({ i: e.i, d: e.d, m: e.m + (mine ? 1 : 0), text: ST.text(e) });
    }
    LP.from = T.eid - 1;
    if (LP.q.length > 8) { LP.q.sort((a, b) => b.m - a.m || b.i - a.i); LP.q.length = 8; }
    if (LP.q.length && t - LP.at > 2400) {
      LP.q.sort((a, b) => b.m - a.m || a.i - b.i); const e = LP.q.shift(); LP.at = t;
      if (LP.cur) { LP.past.unshift(LP.cur); if (LP.past.length > 5) LP.past.pop(); }
      LP.cur = e;
      const hd = $('#lhead'); if (hd) { hd.dataset.arg = e.i; hd.hidden = false; $('#lhdate').textContent = ST.MON[ST.ymd(e.d).m] + ' ' + ST.year(e.d); $('#lhtext').textContent = e.text; hd.style.animation = 'none'; void hd.offsetWidth; hd.style.animation = ''; }
      const ps = $('#lpast'); if (ps) ps.innerHTML = UI.lapsePast(A);
    }
    const c = ST.ymd(T.day), y = $('#lyear'), m = $('#lmon'), p = $('#lpop');
    if (y) y.textContent = c.y; if (m) m.textContent = ST.MON[c.m] + ' ' + c.d; if (p) p.textContent = T.live.length;
    setTimeout(lapseLoop, 50);
  }

  // ---------- What if? ----------
  // The next year is played twice in the background, from the town as it is now. The town itself is never touched.
  function whatIf(ch) {
    const T = ST.T, key = firstKey(T) + ':' + T.day + ':' + JSON.stringify(ch);
    V.wi = { ch: ch, busy: true, key: key }; if (V.screen !== 'whatif') go('whatif'); else { draw(false); screenEl.scrollTop = 0; }
    const str = ST.pack(), done = (res, err) => { if (!V.wi || V.wi.key !== key) return; V.wi.busy = false; V.wi.res = res; V.wi.err = err || null; if (V.screen === 'whatif') draw(false); };
    let w = null; try { if (typeof Worker !== 'undefined') w = new Worker('first.js'); } catch (e) { w = null; }
    if (!w) { setTimeout(() => { try { done(ST.TIME.whatIf(str, ch, 365)); } catch (e) { done(null, String(e && e.message || e)); } }, 30); return; }
    w.onmessage = (m) => { w.terminate(); const d = m.data || {}; done(d.ok ? d.res : null, d.ok ? null : d.err || 'It didn’t work.'); };
    w.onerror = () => { try { w.terminate(); } catch (e) { /* gone */ } done(null, 'It didn’t work.'); };
    w.postMessage({ job: 'whatif', key: key, str: str, ch: ch, days: 365 });
  }

  // A What if? worked out on another town day, or for another town, is out of date.
  A.wiStale = () => !!(V.wi && ST.T && V.wi.key.indexOf(firstKey(ST.T) + ':' + ST.T.day + ':') !== 0);

  // ---------- the almanac ----------
  // Worked out once a town day, on a copy of the town run a week ahead. Not at the fastest speeds, where days fly by.
  let alm = null;
  A.almanac = () => {
    const T = ST.T; if (!T || V.busy || LP.on || !(T.follow || []).length) return null;
    const n = now(), key = firstKey(T) + ':' + n.day + ':' + T.follow.join(',');
    if (alm && alm.key === key) return alm.v;
    if (A.fast()) return null;
    alm = { key: key, v: ST.TIME.almanac(n) };
    return alm.v;
  };

  // ---------- listening in ----------
  // Two people at a place to listen to: first those who really talked there today (S12-A), then whoever feels the most
  // about each other. not: the pair heard just now ("a:b").
  function pairAt(pl, skip, not) {
    const n = now(), snap = ST.snapshot(n), ids = (snap.at[pl] || []).filter((id) => ST.age(ST.P(id), n.day) >= 5 && snap.where[id].act !== 'asleep');
    if (ids.length < 2) return null;
    let best = null, bv = -1; const said = {};
    if (ST.Z && ST.T.tk) ST.Z.talksAt(ST.T, pl, n).forEach((r) => { if (r[4] >= 0) { const k = Math.min(r[3], r[4]) + ':' + Math.max(r[3], r[4]); said[k] = Math.max(said[k] || 0, r[5] === 'small' ? 100 : 200); } });
    for (let i = 0; i < ids.length && i < 40; i++) for (let j = i + 1; j < ids.length && j < 40; j++) {
      const a = ST.P(ids[i]), b = ST.P(ids[j]), r = a.r[b.id], k = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id); if (k === not) continue;
      const v = (said[k] || 0) + (r ? Math.abs(r[0]) + (r[4] ? 60 : 0) : 0) + ST.hash(a.id, b.id, (skip || 0) + n.hour) * 90;
      if (v > bv) { bv = v; best = [a, b]; }
    }
    if (best && ST.P(best[1].id).t[ST.D.TR.nosy] > best[0].t[ST.D.TR.nosy]) best.reverse();
    return best;
  }
  function listenTo(p) {
    const n = now(), snap = ST.snapshot(n), w = snap.where[p.id]; if (!w) return;
    const others = (snap.at[w.pl] || []).map(ST.P).filter((o) => o !== p && ST.age(o, n.day) >= 5 && snap.where[o.id].act !== 'asleep');
    if (!others.length) { toast(p.fn + ' is alone right now.'); return; }
    const said = (o) => (ST.Z && ST.T.tk && ST.Z.talksBy(ST.T, p.id, o.id, n).length ? 1 : 0); // someone p really talked to today first (S12-A)
    others.sort((x, y) => said(y) - said(x) || Math.abs((p.r[y.id] || [0])[0]) - Math.abs((p.r[x.id] || [0])[0]));
    V.talk = { a: p.id, b: others[0].id, pl: w.pl, n: 0, skip: 0 }; go('talk');
  }

  // Back from a break while listening in: if the two have parted (or one has died), say so instead of a conversation that is over.
  function talkGone() {
    const t = V.talk; if (V.screen !== 'talk' || !t || t.rec || !ST.T) return false;
    const n = now(), snap = ST.snapshot(n), a = ST.P(t.a), b = ST.P(t.b), wa = snap.where[t.a], wb = snap.where[t.b];
    if (ST.here(a) && ST.here(b) && wa && wb && wa.pl === wb.pl && wa.act !== 'asleep' && wb.act !== 'asleep') return false;
    back(); toast(a.fn + ' and ' + b.fn + ' aren’t together any more.'); return true;
  }
  // Draw the place again while two people are being picked: its sheet over the Map, or its page.
  function pickDraw() { const k = V.pick; if (!sheetEl.hidden && k) openSheet(UI.placeSheet(UI.mapA ? UI.mapA(A) : A, ST.T.L[k.pl])); else draw(false); }
  // The whole-town map: a tap on a block zooms in there, with the block ringed.
  function mapTo(i, who) { if (!ST.T.L[i]) return; V.mz = 1; V.mzBack = null; V.mapAt = i; V.mhi = { i: i, who: who }; draw(false); }
  // ---------- Meet the town: where you are in the deck ----------
  // Kept per town in the settings (S.decks, by the town's key), four towns at most: { seen (the cards really seen, as
  // ranges [from, to]: a jump skips the ones in between), met (how many that is), at and atId (the card you were on),
  // ask (a town founded here: Roger asks on Today), done (put aside: no more asking), fin (seen to the end), cheered
  // (the last goal cheered), and topAt, topId, topFin for the short tour of the twelve }.
  function deckPr(make) {
    const k = A.firstKey(); if (!k) return {};
    if (!S.decks || typeof S.decks !== 'object') S.decks = {};
    if (!S.decks[k] && make) { S.decks[k] = { met: 0, at: 0 }; const ks = Object.keys(S.decks); while (ks.length > 4) delete S.decks[ks.shift()]; }
    return S.decks[k] || {};
  }
  // Open the deck where it was left (found again by who was on the card, as the town changes in between).
  function meet(mode) {
    if (!ST.T || V.busy) return;
    mode = mode === 'top' ? 'top' : 'all';
    const pr = deckPr(true);
    V.deck = { mode: mode, idx: 0 }; V.deckSay = null; V.open = {};
    const st = UI.deckState(A), at = mode === 'top' ? pr.topAt : pr.at, atId = mode === 'top' ? pr.topId : pr.atId, fin = mode === 'top' ? pr.topFin : pr.fin;
    let idx = 0;
    if (at != null && !fin) { const j = atId != null ? st.cards.findIndex((c) => c.id === atId) : -1; idx = j >= 0 ? j : Math.max(0, Math.min(st.N - 1, at)); }
    if (fin) { if (mode === 'top') pr.topFin = 0; else pr.fin = 0; }
    V.deck = { mode: mode, idx: idx, order: st.order };
    deckMark();
    keepGuide(); V.stack = []; V.arg = null; V.tipShown = null; closeSheet(); FX.page('push', screenEl); V.screen = 'deck'; draw(true);
  }
  // Note the card now on top. Answers the goal on the bar (25, 50, 100) reached just now, if any.
  function deckMark() {
    const st = UI.deckState(A), c = st.cards[st.idx]; if (!c) return 0;
    const pr = deckPr(true); let goal = 0;
    if (st.mode === 'top') { pr.topAt = st.idx; pr.topId = c.id; }
    else {
      pr.at = st.idx; pr.atId = c.id; pr.seen = W.deckSee(W.deckSeen(pr), st.idx); pr.met = W.deckMet(pr); delete pr.metH;
      W.MILESTONES.forEach((m) => { if (pr.met >= m && m > (pr.cheered || 0) && m < st.N) goal = m; });
      if (goal) pr.cheered = goal;
    }
    saveSettings(); return goal;
  }
  // One card on (1) or back (-1). The deck is drawn again at once; fx.js moves the cards. Answers whether it moved.
  A.deckStep = (delta) => {
    if (V.screen !== 'deck' || !V.deck || V.deck.end || !ST.T) return false;
    const st = UI.deckState(A), to = st.idx + delta;
    if (to < 0) return false;
    if (to >= st.N) { deckEnd(st, true); return true; }
    if (!V.deckSay || V.deckSay.k !== to) V.deckSay = null;
    V.deck = { mode: st.mode, idx: to, order: st.order };
    const goal = deckMark();
    if (goal) V.deckSay = { k: to, mode: st.mode, text: W.MILE[goal], pose: 'cheer', milestone: goal };
    draw(false);
    if (goal) FX.deckCheer();
    return true;
  };
  // The end card. Seen to the end, it is marked so; the alerts offer, held back during the deck, comes now.
  function deckEnd(st, real) {
    const pr = deckPr(true);
    if (real) { if (st.mode === 'top') pr.topFin = 1; else { pr.fin = 1; pr.done = 1; } }
    // Reached by jumping, with people passed over: it is not "everyone".
    V.deck = { mode: st.mode, end: true, skip: !real || (st.mode === 'all' && W.deckMet(pr) < st.N), order: st.order }; V.deckSay = null; saveSettings();
    draw(true); haptic('confirm'); FX.hats();
    setTimeout(() => { if (V.screen === 'deck') askAlerts(); }, FX.calm() ? 0 : 1400);
  }
  // Follow from the deck: Roger says it instead of a toast, and the alerts offer waits for the end of the deck.
  // quiet: a swipe up, which moves on to the next card straight after, so Roger says it there.
  function deckFollow(quiet, id) {
    const st = UI.deckState(A), c = st.cards[st.idx]; if (!c && id == null) return;
    const T = ST.T, p = ST.P(id != null ? id : c.id); if (!p) return;
    const i = T.follow.indexOf(p.id); if (i >= 0 && quiet) return;
    if (i >= 0) { T.follow.splice(i, 1); haptic('tick'); if (V.deckSay && V.deckSay.k === st.idx && !V.deckSay.milestone) V.deckSay = null; }
    else {
      T.follow.unshift(p.id); haptic('confirm');
      const f = W.first(p), firstOne = !S.firstFollow;
      if (firstOne) { S.firstFollow = true; FX.hats(); }
      V.deckSay = { k: st.idx + (quiet ? 1 : 0), mode: st.mode, pose: 'cheer', text: firstOne ? 'Following ' + f + '. ' + ST.pro(p, 'His') + ' news will come first on Today.' : f + ' is on your Today now.' };
      V.hasNew = true; tabEl.dataset.key = '';
      if (S.alerts == null && window.Native && Native.schedule) V.alertAsk = 1;
    }
    if (W.cache) W.cache.clear();
    unsaved = true; saveSettings();
    if (quiet) return;
    draw(false, true); FX.deckFollowed(i < 0);
  }
  A.deckFollow = (quiet) => deckFollow(!!quiet);
  // "Want alerts?" after a first follow.
  function alertsOffer(name) {
    openSheet('<h2>Want alerts?</h2><p class="ctext">Get a notification when something big happens to ' + esc(name) + ' or anyone else you follow, even with the app closed.</p><button type="button" class="wide solid" data-act="alertson">Turn on alerts</button><button type="button" class="wide" data-act="alertsoff">Not now</button>');
  }
  function askAlerts() {
    const ask = V.alertAsk; V.alertAsk = 0;
    const f = ST.T && (ST.T.follow || [])[0] != null ? ST.P(ST.T.follow[0]) : null;
    if (!ask || !f || S.alerts != null || !(window.Native && Native.schedule)) return false;
    alertsOffer(f.fn); return true;
  }

  // ---------- Catch up as cards (E43) ----------
  // One card on (1) or back (-1); the last card is "All caught up". Drawn again at once; fx.js moves the cards.
  A.catchStep = (delta) => {
    if (V.screen !== 'catch' || S.clist || !ST.T) return false;
    const c = UI.catchItems(A), N = c.items.length, to = Math.min(N, V.ccard || 0) + delta;
    if (to < 0 || to > N) return false;
    V.ccard = to;
    if (to === N) { if (c.r === 'visit') V.caught = true; haptic('confirm'); }
    draw(false);
    return true;
  };
  // Seen to the finish line of "Since you left": leaving Catch up does what Done on Today does.
  // force: a tab was tapped, maybe from a story opened from Catch up.
  function leaveCatch(force) {
    if (!V.caught || (!force && V.screen !== 'catch')) return;
    V.caught = false;
    if (V.away) { V.away = null; V.awayRead = false; S.seen = now(); saveSettings(); tabEl.dataset.key = ''; }
  }

  // ---------- taps ----------
  const ACT = {
    // The tab bar (and every older way of saying "open a main screen"). Catch up opens as a page over Today.
    wheel: (a) => {
      if (a === 'catch') { V.range = V.away ? 'visit' : 'week'; if (V.away) V.awayRead = true; tab('town'); go('catch'); return; }
      if (V.screen === a) { screenEl.scrollTo({ top: 0, behavior: FX.calm() ? 'auto' : 'smooth' }); return; }
      tab(a);
    },
    go: (a) => { if (a === 'catch' && V.away) { V.range = 'visit'; V.awayRead = true; } return MAIN[a] ? tab(a) : go(a, null); },
    back: () => back(),
    person: (a) => go('person', +a),
    // A class list (S8-B): the school's page, scrolled to that year's class.
    class: (a) => { const l = ST.T.L.find((x) => x.k === 'school'); if (!l) return; V.cls = +a; go('place', l.i); const c = $('#classof'); if (c) screenEl.scrollTop = Math.max(0, c.offsetTop - 60); },
    classy: (a) => { V.cls = +a; draw(false); },
    place: (a) => { if (V.screen === 'map' && (V.mz || 1) < 1) { mapTo(+a, null); return; } if (V.screen === 'map' && sheetEl.hidden) openSheet(UI.placeSheet(UI.mapA ? UI.mapA(A) : A, ST.T.L[+a])); else go('place', +a); },
    place2: (a) => go('place', +a),
    // A person (p:<id>, wherever they are now) or a place, ringed on the map. Back returns here.
    // The day strip (S1.5-C): pick one of the last seven days ("id:days back"), open the whole day ("id:day"), or see
    // the Map at one hour of today ("id:hour"; the Map's clock goes back to that hour, or stays at now).
    adpick: (a) => { const x = String(a).split(':').map(Number); V.adday = [x[0], x[1] || 0]; draw(false); },
    spick: (a) => { const x = String(a).split(':').map(Number); V.sday = [x[0], x[1] || 0]; V.more = null; draw(false); },
    dpick: (a) => { const x = String(a).split(':').map(Number); V.dday = [x[0], x[1] || 0]; draw(false); },
    dayof: (a) => go('dayof', String(a)),
    daymap: (a) => {
      const x = String(a).split(':').map(Number), p = ST.P(x[0]), n = now(), hr = Math.min(x[1], n.hour); if (!p) return;
      const at = hr < n.hour ? { day: n.day, hour: hr, min: 0 } : n, w = ST.snapshot(at).where[p.id], i = w && w.pl >= 0 ? w.pl : -1;
      if (!(i >= 0) || !ST.T.L[i]) { toast('Not on the map then.'); return; }
      V.scrub = hr < n.hour ? { day: n.day, hour: hr } : null; V.mz = 1; V.mzBack = null; V.mapAt = i; V.mhi = { i: i, who: p.fn, id: p.id }; if (V.mf === 'follow' || V.mf === 'trouble') V.mf = 'all'; go('map');
    },
    showmap: (a) => {
      const x = String(a); let i = +x, who = null, id = null;
      if (x.indexOf('p:') === 0) { const p = ST.P(+x.slice(2)), w = p && ST.snapshot(now()).where[p.id]; i = w && w.pl >= 0 ? w.pl : -1; who = p ? p.fn : null; id = p ? p.id : null; }
      if (!(i >= 0) || !ST.T.L[i]) { toast('Not on the map right now.'); return; }
      V.scrub = null; V.mz = 1; V.mzBack = null; V.mapAt = i; V.mhi = { i: i, who: who, id: id }; if (V.mf === 'follow' || V.mf === 'trouble') V.mf = 'all'; go('map');
    },
    // ---- Roger, tips and the new switches
    // Tap Roger on Today: finish his line; if time is paused, wake the town; otherwise his next thing about the town.
    // The bubble's own button ('wake') always does its job; only a tap on Roger himself just finishes a line being typed.
    roger: (a) => {
      if (a === 'wake') FX.finish('today'); else if (FX.finish('today')) return;
      if (S.paused) { S.paused = false; anchor(); saveSettings(); draw(false); FX.react('today', 'wave'); return; }
      V.rn = (V.rn || 0) + 1; draw(false);
      const r = ST.W && ST.W.rogerLine ? ST.W.rogerLine(A, V.rn) : null; FX.react('today', r && r.pose === 'cheer' ? 'cheer' : 'nod');
    },
    tipok: (a) => { S.tips = Object.assign({}, S.tips); S.tips[a] = 1; V.tipShown = null; saveSettings(); haptic('click'); draw(false); },
    // Roger's head on a screen with a tip shows that tip again.
    tip: (a) => { V.tipShown = a; draw(false); screenEl.scrollTo({ top: 0 }); },
    tipsreset: () => { S.tips = {}; S.tipsV = 1; V.tipShown = null; saveSettings(); toast('The tips will show again, one on each screen.', 'wave'); draw(false); },
    rogerset: () => { S.roger = S.roger === false; saveSettings(); if (S.roger === false) FX.toastFrogOff(); draw(false); },
    buzzset: () => { S.buzz = S.buzz === false; saveSettings(); haptic('click'); draw(false); },
    calmset: () => { S.calm = !S.calm; saveSettings(); applyTheme(); draw(false); },
    adultset: () => { S.adult = S.adult === false; W.softOn = S.adult === false; if (W.cache) W.cache.clear(); saveSettings(); haptic('click'); draw(false); },
    // News: The Ledger, Your people, Past years (which is the old Archive).
    nseg: (a) => { if (a === 'past') V.pr = 'all'; else { V.nseg = a; if (V.pr === 'all') V.pr = null; } V.more = null; draw(false); screenEl.scrollTop = 0; },
    pseg: (a) => { V.pseg = a === 'families' ? 'families' : 'people'; V.more = null; draw(false); },
    hsort: (a) => { V.hsort = a === 'az' ? 'az' : 'hot'; V.more = null; draw(false); },
    sortsheet: () => openSheet(UI.sortSheet(A)),
    timesheet: () => ACT.speed(),
    skipd: (a) => skipAhead(Math.max(1, Math.round(+a) || 1), false, 0),
    // After a day or a week skipped: the biggest thing that happened, opened from Today (so Back lands there).
    skipsee: () => { const x = V.skipEnd, e = x && x.i != null && ST.T ? ST.T.ei[x.i] : null; tab('town'); if (e) go('event', e.i); },
    gresume: () => { const g = S.gat; if (!g || !ST.GUIDE[g[0]]) return; go('guide', g[0]); screenEl.scrollTop = g[1] || 0; },
    guide: (a) => { S.read = S.read || {}; S.read[a] = 1; S.tour = 1; go('guide', +a); S.gat = [+a, 0]; saveSettings(); },
    // The "?" (Roger's head) on a top bar. On a screen with a tip that isn't showing, it shows the tip again first;
    // the tip's "More in the guide" opens the chapter.
    ghelp: (a, el) => {
      const k = el && el.classList.contains('q') && UI.tipKey ? UI.tipKey(A) : null;
      if (k && !screenEl.querySelector('[data-tip]')) { ACT.tip(k); return; }
      S.read = S.read || {}; S.read[a] = 1; S.tour = 1; go('guide', +a); V.gq = 1; saveSettings();
    },
    // Chapters open on top of the list, so Back from any chapter goes to the list, and the list's Back goes where you came from.
    guide2: (a) => {
      const n = +a;
      keepGuide();
      if (n >= 0) { S.read = S.read || {}; S.read[a] = 1; if (V.screen === 'guide' && V.arg == null) go('guide', n); else { V.arg = n; V.gq = null; draw(true); screenEl.scrollTop = 0; } S.gat = [n, 0]; saveSettings(); return; }
      const top = V.stack[V.stack.length - 1];
      if (top && top.screen === 'guide' && top.arg == null) back(); else { V.arg = null; draw(true); }
    },
    // A guide button that opens a main screen keeps your place in the guide.
    gotab: (a) => { if (a === 'catch') { V.range = V.away ? 'visit' : 'week'; if (V.away) V.awayRead = true; } go(a, null); },

    tour: (a) => { S.tour = 1; saveSettings(); if (a === 'yes') go('guide'); else draw(false); },
    group: (a) => go('group', +a), case: (a) => go('case', +a), diary: (a) => go('diary', String(a).indexOf(':') >= 0 ? String(a) : +a),
    history: (a) => go('history', +a),
    // Following a story is kept on the town, like following a person.
    watch: (a) => { const T = ST.T; T.watch = T.watch || []; const i = T.watch.indexOf(a); if (i >= 0) T.watch.splice(i, 1); else { T.watch.unshift(a); toast('Following this story. It stays on Today.'); } unsaved = true; haptic('click'); draw(false); },
    // Notes on people and pinned events: yours alone, kept on the town like the people you follow.
    note: (a) => { const p = ST.P(+a); if (!p) return; openSheet(UI.noteSheet(A, p)); },
    notesave: (a) => { const T = ST.T, t = (($('#notet') || {}).value || '').trim().slice(0, 400); T.notes = T.notes || {}; if (t) T.notes[+a] = { t: t, d: T.day }; else delete T.notes[+a]; unsaved = true; closeSheet(); toast(t ? 'Note saved. Only you can see it.' : 'Note deleted.'); draw(false); },
    notedel: (a) => { const T = ST.T; if (T.notes) delete T.notes[+a]; unsaved = true; closeSheet(); toast('Note deleted.'); draw(false); },
    pin: (a) => { const T = ST.T, i = +a; T.pins = (T.pins || []).filter((x) => T.ei[x]); const k = T.pins.indexOf(i); if (k >= 0) T.pins.splice(k, 1); else { T.pins.unshift(i); toast('Pinned. It stays on Today.'); } unsaved = true; haptic('click'); draw(false); },
    w2wdone: () => { S.w2w = ST.T.seed + ':' + ST.T.start; saveSettings(); draw(false); },
    pastdone: () => { S.past = ST.T.seed + ':' + ST.T.start; saveSettings(); draw(false); },
    rumor: (a) => go('rumor', +a), chart: (a) => { V.chart = a; draw(false); },
    reset: () => { const T = ST.T, n = esc(T.name); openSheet('<h2>Reset the town</h2><p class="ctext">All three of these replace the town you have now. A restore point is kept first, so you can go back from Your towns.</p>'
      + (S.first !== firstKey(T) && (S.noFirst === firstKey(T) || !sameSim(T)) ? '<div class="arow"><span class="pb"><span class="pn">Rewind ' + n + '</span><span class="sub1">Not possible for this town. It was founded in an older version of the app, and going back now would bring different people.</span></span></div>'
        : '<button type="button" class="arow" data-act="reset2" data-arg="rewind"><span class="pb"><span class="pn">Rewind ' + n + '</span><span class="sub1">Back to the day you first arrived. Same people, same sixty years of history. Everything since is undone, but you still follow the same people, and your notes are kept.</span></span></button>')
      + '<button type="button" class="arow" data-act="reset2" data-arg="fresh"><span class="pb"><span class="pn">' + n + ', with a different past</span><span class="sub1">Keeps the name. New families, new history, starting today.</span></span></button>'
      + '<button type="button" class="arow" data-act="newtown2"><span class="pb"><span class="pn">A different town</span><span class="sub1">Pick a new name and found it from nothing.</span></span></button>'
      + '<button type="button" class="wide" data-act="closesheet">Keep things as they are</button>'); },
    reset2: (a) => { const name = ST.T.name; closeSheet(); guarded(a === 'rewind' ? 'Before Rewind' : 'Before a different past', () => { if (a === 'rewind') rewind(); else found(name); }); },
    noroom: () => { const f = V.then; V.then = null; closeSheet(); if (f && ST.T && !V.busy) f(); },
    supper: (a) => { const x = String(a).split(':'); openSheet(UI.supperSheet(A, ST.T.H[+x[0]], +x[1])); },
    counter: (a) => { const x = String(a).split(':').map(Number); openSheet(UI.counterSheet(A, ST.T.L[x[0]], x[1], x[2], x[3])); },
    speech: (a) => { openSheet(UI.speechSheet(A, ST.T.ei[+a])); },
    tie: (a) => { const x = String(a).split(':'); openSheet(UI.tieSheet(A, ST.P(+x[0]), ST.P(+x[1]))); },
    today: () => { V.range = 'day'; tab('town'); go('catch'); },
    alerts: () => { S.alerts = !S.alerts; V.plan = null; saveSettings(); if (S.alerts) { try { if (window.Native && Native.askNotif) Native.askNotif(); else toast('Alerts only work in the installed app.'); } catch (e) { /* none */ } } draw(false); },
    alertset: () => { try { if (window.Native && Native.openNotifSettings) Native.openNotifSettings(); } catch (e) { /* none */ } },
    alerttest: () => { try { if (window.Native && Native.testAlert) { Native.testAlert(); toast('A test alert is on its way. Leave the app and it should arrive in about ten seconds.'); } else toast('Alerts only work in the installed app.'); } catch (e) { toast('Alerts only work in the installed app.'); } },
    // ---- alerts: what they are about, quiet hours, the morning paper, and what would come
    aoff: (a) => { S.aoff = Object.assign({}, S.aoff); if (S.aoff[a]) delete S.aoff[a]; else S.aoff[a] = 1; V.plan = null; saveSettings(); draw(false); },
    quiet: (a) => { S.quiet = ST.TIME.QUIET[+a] || ST.TIME.QUIET[0]; V.plan = null; saveSettings(); draw(false); },
    paperat: (a) => { S.paper = a === 'off' ? null : +a; V.plan = null; saveSettings(); if (S.paper != null) { try { if (window.Native && Native.askNotif) Native.askNotif(); else toast('The morning paper only comes in the installed app.'); } catch (e) { /* none */ } } draw(false); },
    planpeek: () => { const n = now(); V.plan = Object.assign(A.plan(Date.now(), false), { k: n.day * 24 + n.hour }); draw(false); },
    alertson: () => { S.alerts = true; saveSettings(); closeSheet(); try { if (window.Native && Native.askNotif) Native.askNotif(); } catch (e) { /* none */ } toast('Alerts are on.'); },
    alertsoff: () => { S.alerts = false; saveSettings(); closeSheet(); }, event: (a) => go('event', +a), hh: (a) => go('hh', +a), animal: (a) => go('animal', +a), inside: (a) => go('inside', +a), thing: (a) => go('thing', +a), vehicle: (a) => go('vehicle', +a), papers: (a) => { openSheet(UI.paperSheet(A, a)); }, family: (a) => go('family', a), year: (a) => go('year', +a), census: (a) => go('census', +a), likeus: (a) => go('likeus', +a), likeyr: (a) => { V.arg = +a; haptic('tick'); draw(false, true); }, moves: (a) => go('moves', +a), photo: (a) => go('photo', +a),
    tab: (a) => { V.tab = a; V.more = null; draw(false); screenEl.scrollTop = Math.min(screenEl.scrollTop, 150); },
    // Follow: a buzz to say it worked, the face flies to the Today tab, and the very first time, hats and a word from Roger.
    follow: (a, el) => {
      if (V.screen === 'deck') { deckFollow(false, +a); return; }
      const T = ST.T, i = T.follow.indexOf(+a), p = ST.P(+a); if (!p) return;
      if (i >= 0) { T.follow.splice(i, 1); haptic('tick'); }
      else {
        T.follow.unshift(+a); haptic('confirm');
        const from = el && el.isConnected ? (screenEl.querySelector('[data-face="' + p.id + '"]') || el) : null;
        if (!S.firstFollow) { S.firstFollow = true; saveSettings(); FX.hats(); toast('Following ' + p.fn + '. ' + ST.pro(p, 'His') + ' news will show on Today, with Your people.', 'cheer'); }
        else toast('Following ' + p.fn + '. Their news will show on Today.');
        if (V.screen !== 'town') { V.hasNew = true; tabEl.dataset.key = ''; FX.flyFace(p.id, from, () => drawTabbar()); }
      }
      if (ST.W && ST.W.cache) ST.W.cache.clear();
      unsaved = true; draw(false);
      if (i < 0 && S.alerts == null && window.Native && Native.schedule) alertsOffer(ST.P(+a).fn); },
    // Follow an animal (S13-B, D44): its day shows on Today. Twenty at most. The town never reads who you follow.
    fanimal: (a) => {
      const T = ST.T, x = ST.animal(+a); if (!x) return; const l = T.fa = (T.fa || []).filter((j) => ST.animal(j)), i = l.indexOf(x.i), n = x.n || 'the stray';
      if (i < 0 && l.length >= 20) { toast('You follow twenty animals already. Stop following one first.'); return; }
      if (i >= 0) { l.splice(i, 1); haptic('tick'); toast('You don’t follow ' + n + ' anymore.'); }
      else { l.unshift(x.i); haptic('confirm'); toast('Following ' + n + '. ' + ST.apro(x, 'His') + ' day will show on Today.'); if (V.screen !== 'town') { V.hasNew = true; tabEl.dataset.key = ''; drawTabbar(); } }
      if (ST.W && ST.W.cache) ST.W.cache.clear();
      unsaved = true; draw(false);
      if (i < 0 && S.alerts == null && window.Native && Native.schedule) alertsOffer(n); },
    // Follow a shop (S14-C, D61): its week is a card in Catch up. Ten at most. The town never reads who you follow.
    fplace: (a) => {
      const T = ST.T, x = T.L[+a]; if (!x || !x.biz || x.biz.pub) return; const l = T.fp = (T.fp || []).filter((j) => T.L[j] && T.L[j].biz && !T.L[j].biz.pub), i = l.indexOf(x.i), n = ST.plName(x);
      if (i < 0 && l.length >= 10) { toast('You follow ten shops already. Stop following one first.'); return; }
      if (i >= 0) { l.splice(i, 1); haptic('tick'); toast('You don’t follow ' + n + ' anymore.'); }
      else { l.unshift(x.i); haptic('confirm'); toast('Following ' + n + '. How it did will be in Catch up.'); if (V.screen !== 'town') { V.hasNew = true; tabEl.dataset.key = ''; drawTabbar(); } }
      if (ST.W && ST.W.cache) ST.W.cache.clear();
      unsaved = true; draw(false);
      if (i < 0 && S.alerts == null && window.Native && Native.schedule) alertsOffer(n); },
    // The clock pill: the Time sheet (pause, speeds, skip ahead, time-lapse, what if, the weather).
    speed: () => openSheet(UI.timeSheet(A)),
    // The slow tip on Today (Y84): switch to the speed it suggests, or keep this one. Either way it never comes back.
    slowgo: (a) => { S.slowTip = 2; ACT.setspeed(a); toast('The clock runs at ' + ((SPEEDS.find((x) => x[0] === +a) || SPEEDS[0])[1]).toLowerCase() + ' now.'); },
    slowok: () => { S.slowTip = 2; saveSettings(); draw(false); },
    setspeed: (a) => { if (S.slowTip === 1 && +a < (S.slowAt || 0)) S.slowTip = 2; S.speed = +a; S.paused = false; anchor(); saveSettings(); closeSheet(); draw(false); },
    pause: () => { S.paused = !S.paused; anchor(); saveSettings(); closeSheet(); draw(false); },
    // ---- moving through time
    skip: (a) => { const n = +a; openSheet('<h2>Skip ahead ' + (n === 1 ? 'a year' : n + ' years') + '?</h2><p class="ctext">The town runs on as fast as the phone can go. Everything that happens in ' + (n === 1 ? 'that year' : 'those years') + ' is real and stays. A restore point is kept first, in Your towns.</p><button type="button" class="wide solid" data-act="skip2" data-arg="' + n + '">Skip ' + (n === 1 ? 'a year' : n + ' years') + '</button><button type="button" class="wide" data-act="closesheet">Not now</button>'); },
    skip2: (a) => skipAhead(Math.round(+a * 365.25), false, +a),
    nextbig: () => skipAhead(365 * 3, true),
    stopskip: () => { V.stop = true; },
    lapsego: () => { if (LP.on) lapseStop(); else lapseStart(); },
    lapsepace: (a) => { S.lpace = +a; saveSettings(); if (!LP.on) draw(false); else document.querySelectorAll('[data-act="lapsepace"]').forEach((b) => b.classList.toggle('on', b.dataset.arg === a)); },
    whatif2: (a) => { const x = String(a).split(':'); whatIf(x[0] === 'leave' ? { k: 'leave', p: +x[1] } : { k: 'luck' }); },
    whatifnew: () => { V.wi = null; draw(false); screenEl.scrollTop = 0; },
    scrubnow: () => { V.scrub = null; draw(false); },
    awakeset: () => { S.awake = !S.awake; saveSettings(); awake(false); draw(false); },
    syncset: () => { S.sync = S.sync === false; anchor(); saveSettings(); draw(false); },
    clockmatch: () => { const d = ((phoneMin() - ST.T.min) % 1440 + 1440) % 1440; if (d >= 1) advance(d); S.clk = 0; saveSettings(); unsaved = true; toast('The town’s clock now matches your phone’s.'); draw(false); },
    textsize: (a) => { S.tz = +a || 0; saveSettings(); themeKey = ''; applyTheme(); draw(false); },
    setaway: (a) => { S.away = +a; saveSettings(); draw(false); },
    themeauto: () => { S.theme.auto = !S.theme.auto; if (!S.theme.auto && !S.theme.month) S.theme.month = ST.ymd(ST.T.day).m + 1; saveSettings(); themeKey = ''; draw(false); },
    month: (a) => { S.theme.month = +a; saveSettings(); themeKey = ''; draw(false); },
    lefty: () => { S.left = !S.left; saveSettings(); draw(false); },
    rename: () => { const v = ($('#tname').value || '').trim(); if (v.length < 2) { toast('Give the town a name first.'); return; } const old = ST.T.name, w0 = old.split(' ')[0], w1 = v.split(' ')[0]; ST.T.L.forEach((l) => { if (l.n === old + ' School') l.n = v + ' School'; else if (l.n === w0 + ' Mill') l.n = w1 + ' Mill'; }); ST.T.name = v; unsaved = true; saveTown(); toast('The town is now called ' + v + '.'); draw(false); },
    sharepaper: () => { const n = now(), evs = ST.news(n.day - 6, n.day, n, 2).slice(0, 10); const text = 'The ' + ST.T.name.split(' ')[0] + ' Ledger, ' + ST.dateStr(n.day) + '\n\n' + (evs.length ? evs.map((e) => '• ' + ST.text(e)).join('\n') : 'A quiet week.'); try { if (window.Native && Native.share) Native.share(text); else if (navigator.share) navigator.share({ text: text }); else toast('Sharing isn’t available here.'); } catch (e) { toast('Sharing isn’t available here.'); } },
    newtown: () => openSheet('<h2>Start a new town?</h2><p class="ctext">' + esc(ST.T.name) + ' and everyone in it will be gone for good. This can’t be undone.</p><button type="button" class="wide danger" data-act="newtown2">Yes, start over</button><button type="button" class="wide" data-act="closesheet">Keep ' + esc(ST.T.name) + '</button>'),
    newtown2: (sure) => { closeSheet(); if (ST.T && sure !== true) { guarded('Before a different town', () => ACT.newtown2(true)); return; } if (ST.T) { saveTown(); V.oldName = ST.T.name; V.keptId = null; S.keptId = null; } S.clk = null; clearAlerts(); widgetClear(); lapseClear(); ST.T = null; V.stack = []; V.screen = 'welcome'; V.away = null; V.awayRead = false; themeKey = ''; draw(true); },
    keepold: () => { if (loadTown() !== 'ok') { V.oldName = null; draw(true); return; } syncClock(); V.oldName = null; if (V.keptId) unkeep(V.keptId); V.keptId = null; S.keptId = null; saveSettings(); V.screen = 'town'; themeKey = ''; catchUp(() => draw(true)); },
    // The start screen's two steps. Found: Roger says the name back (E7), then sixty years are written.
    startnew: (a) => { V.wstep = a === 'start' ? null : 'name'; V.naming = false; draw(true); },
    found: () => {
      if (V.naming) return;
      const inp = $('#tname'), v = ((inp && inp.value) || '').trim(), said = $('#screen .arrive-said');
      if (!v) { haptic('reject'); if (said) said.textContent = 'Every town needs a name. Type one in.'; else toast('Give the town a name first.'); if (inp) inp.focus(); return; }
      V.oldName = null; V.naming = true; haptic('click'); if (inp) inp.blur();
      if (said) said.textContent = v + '. Good name.'; FX.react('welcome', 'cheer');
      setTimeout(() => { V.naming = false; if (V.screen !== 'welcome' || V.wstep !== 'name' || ST.T) return; V.wstep = null; found(v, null, null, 0, 'hello'); }, FX.calm() ? 0 : 900);
    },
    namego: (a, el) => ACT.found(a, el),
    // A tap on Roger on the arrival screens: he tips his hat.
    hi: (a) => { FX.react(a || 'welcome', 'hattip'); haptic('tick'); },
    // ---- Meet the town (the deck)
    meet: (a) => meet(a),
    meetskip: () => { if (!ST.T) return; deckPr(true); saveSettings(); tab('town'); },
    deck: (a) => {
      if (V.screen !== 'deck' || !ST.T) return;
      if (a === 'next') FX.deckNext({ dir: 1 });
      else if (a === 'prev') FX.deckPrev();
      else if (a === 'follow') deckFollow(false);
      else if (a === 'done') { const st = UI.deckState(A); if (st.mode === 'all') deckPr(true).done = 1; saveSettings(); tab('town'); if (sheetEl.hidden) toast('Carry on meeting them any time, from Today or People.', 'wave'); }
      else if (a === 'end') { closeSheet(); const st = UI.deckState(A); if (st.mode === 'all') deckPr(true).done = 1; deckEnd(st, false); }
    },
    deckjump: (a) => {
      closeSheet(); if (V.screen !== 'deck' || !V.deck) return;
      let st = UI.deckState(A); if (st.mode === 'top') { V.deck = { mode: 'all' }; st = UI.deckState(A); }
      const s = st.order.starts[+a]; if (!s) return;
      V.deck = { mode: 'all', idx: s.at, order: st.order }; V.deckSay = null; V.open = {};
      // Only the card you land on is met; the ones jumped over are not. Landing on a goal still cheers.
      const goal = deckMark(); if (goal) V.deckSay = { k: s.at, mode: 'all', text: W.MILE[goal], pose: 'cheer', milestone: goal };
      draw(false); FX.deckJumped(); haptic('tick'); if (goal) FX.deckCheer();
    },
    // The title, the close button and Jump to the end stay put; only the list scrolls, to the home you are in.
    jumpsheet: () => { if (V.screen !== 'deck') return; openSheet(UI.jumpSheet(A), 'jsheet'); haptic('click'); const r = $('#sheet .jrow.on'), l = $('#sheet .jumplist'); if (r && l) l.scrollTop = Math.max(0, r.offsetTop - (l.clientHeight - r.offsetHeight) / 2); },
    unlock: (a) => { if (!a) return; V.open = Object.assign({}, V.open); V.open[a] = 1; haptic('click'); draw(false, true); FX.react('deck', 'giggle'); },
    closesheet: () => closeSheet(),
    // ---- Town lists (stage 3C)
    // Only you know: open one sealed secret (its words are drawn only now), with a short shimmer.
    unseal: (a) => { if (!a) return; V.open = Object.assign({}, V.open); V.open[a] = 1; V.justOpen = a; haptic('click'); draw(false, true); V.justOpen = null; },
    // Only you know: a chip (All, Affairs, Money...), or 'favs' for the folded favourite children.
    gravef: (a) => { V.gf = a === 'lost' ? 'lost' : null; V.more = null; draw(false); }, // the cemetery: everyone, or the graves nobody comes to
    schip: (a) => { V.schip = a || 'all'; V.more = null; draw(false); },
    // Town at a glance: a group of the ring opens People with only that group.
    // Back from there returns to the Town tab, and the People tab gets its old filter back.
    glance: (a) => { const from = { screen: 'more', arg: null, scroll: screenEl.scrollTop, pf: V.pf || 'all' }; V.pseg = 'people'; V.pf = 'g:' + a; V.pcap = 60; V.pq = null; tab('people'); V.stack = [from]; },
    // ---- Your towns: restore points, kept towns, files and codes
    ptgo: (a) => { const e = kIndex().pts.find((x) => x.id === a); if (!e) return; openSheet('<h2>Go back to ' + UI.keptAs(e) + '?</h2><p class="ctext">' + esc(e.why || 'Kept') + '. ' + (ST.T ? 'The town you have now is kept as a restore point too, so you can change your mind.' : '') + '</p><button type="button" class="wide solid" data-act="ptgo2" data-arg="' + esc(a) + '">Go back</button><button type="button" class="wide" data-act="closesheet">Not now</button>'); },
    ptgo2: (a) => { closeSheet(); goBack(a); },
    towngo: (a) => { const e = kIndex().towns.find((x) => x.id === a); if (!e) return; openSheet('<h2>' + esc(e.name) + '</h2><p class="ctext">' + ST.dateAt(e.day, e.off) + ' · ' + e.pop + ' people. ' + (ST.T ? esc(ST.T.name) + ' is kept in Your towns while you are away, just as it is.' : '') + '</p><button type="button" class="wide solid" data-act="towngo2" data-arg="' + esc(a) + '">Switch to ' + esc(e.name) + '</button><button type="button" class="wide danger" data-act="towndel" data-arg="' + esc(a) + '">Delete ' + esc(e.name) + '</button><button type="button" class="wide" data-act="closesheet">Not now</button>'); },
    towngo2: (a) => { closeSheet(); switchTo(a); },
    towndel: (a) => { const e = kIndex().towns.find((x) => x.id === a); if (!e) return; openSheet('<h2>Delete ' + esc(e.name) + '?</h2><p class="ctext">It will be gone for good. This can’t be undone.</p><button type="button" class="wide danger" data-act="towndel2" data-arg="' + esc(a) + '">Yes, delete it</button><button type="button" class="wide" data-act="closesheet">Keep it</button>'); },
    towndel2: (a) => { closeSheet(); toast(unkeep(a) ? 'Deleted.' : 'It couldn’t be deleted. The phone may be out of storage space.'); draw(false); },
    keepnew: () => openSheet('<h2>Keep ' + esc(ST.T.name) + ' and start another?</h2><p class="ctext">' + esc(ST.T.name) + ' waits in Your towns just as it is. Time doesn’t pass there until you switch back.</p><button type="button" class="wide solid" data-act="keepnew2">Keep it and start another</button><button type="button" class="wide" data-act="closesheet">Not now</button>'),
    keepnew2: () => { closeSheet(); const id = keepTown(); if (!id) return; saveTown(); V.oldName = ST.T.name; S.clk = null; clearAlerts(); widgetClear(); lapseClear(); ST.T = null; V.stack = []; V.screen = 'welcome'; V.away = null; V.awayRead = false; V.keptId = S.keptId = id; saveSettings(); themeKey = ''; draw(true); toast('Kept in Your towns. Now found a new one.'); },
    filesave: () => fileSave(),
    fileopen: () => fileOpen(),
    fileopen2: () => { const str = V.inFile; closeSheet(); V.inFile = null; if (!str || V.busy) return; const mine = ST.T ? keepTown() : 'none'; if (!mine) return; let name = 'the town'; try { name = JSON.parse(str).name || name; } catch (e) { /* checked already */ }
      if (!swapIn(str, 'Welcome to ' + name + '.')) { if (mine !== 'none') unkeep(mine); toast('That file couldn’t be opened. It may be from a newer version of the app.'); } },
    sharecode: () => { const T = ST.T, c = A.townCode(T); if (!c) return; const text = 'My town in Small Town: ' + T.name + '. Town code ' + c + '. In the app, open Town, then Your towns, then Found a town from a code, and you get the very same town.'; try { if (window.Native && Native.share) Native.share(text); else if (navigator.share) navigator.share({ text: text }); else toast('Town code ' + c); } catch (e) { toast('Town code ' + c); } },
    codego: () => { const r = ST.CODE.read(($('#tcode') || {}).value), name = (($('#tname') || {}).value || '').trim() || 'Harlow Creek';
      if (!r) { toast('That code isn’t right. Check it and try again.'); return; }
      if (r.sim !== ST.SIM) { toast(r.sim > ST.SIM ? 'That code comes from a newer version of the app. Update the app, then try again.' : 'That code comes from an older version of the app, so the town would come out different.'); return; }
      // The town you have is kept first. Until the new one has arrived it is in the main save too, so if founding is cut
      // short it opens from there, and the kept copy is let go again (at start, or below in found()).
      const id = ST.T ? keepTown() : null; if (ST.T && !id) return;
      if (id) { S.keptId = id; saveSettings(); }
      V.keptId = null; V.oldName = null; found(name, r.seed, r.start, 0, 'hello'); },
    // ---- a bug report, the health check, and what's new
    bugshare: () => { closeSheet(); shareText(A.report(), 'Sharing isn’t available here.'); },
    errgo: () => { closeSheet(); S.paused = false; anchor(); saveSettings(); draw(false); toast('Time is running again.'); },
    errclear: () => { S.err = null; saveSettings(); draw(false); },
    hcgo: () => health(),
    // A group of the laws on the health check, opened or folded again.
    lawg: (g) => { V.lawg = V.lawg === g ? null : g; haptic('click'); draw(false, true); },
    newsok: () => { S.news = ST.NEWS ? ST.NEWS.id : null; saveSettings(); draw(false); },
    more: () => { V.more = (V.more || 0) + 80; draw(false); if (V.screen === 'search') { const l = $('#sres'); if (l) l.innerHTML = UI.searchResults(A); } },
    awaydone: () => { V.away = null; V.awayRead = false; S.seen = now(); saveSettings(); tabEl.dataset.key = ''; draw(false); },
    range: (a) => { V.range = a; V.more = null; V.ccard = 0; V.caught = false; draw(false); },
    // Catch up cards: next, prev, done (back to Today), list and cards (which view, kept in S.clist).
    ccard: (a) => {
      if (V.screen !== 'catch' || !ST.T) return;
      if (a === 'list' || a === 'cards') { S.clist = a === 'list'; saveSettings(); V.more = null; draw(true); return; }
      if (S.clist) return;
      if (a === 'next') FX.deckNext({ dir: 1 });
      else if (a === 'prev') FX.deckPrev();
      else if (a === 'done') tab('town');
    },
    pf: (a) => { V.pf = a; V.pcap = 60; V.plaz = 0; V.more = null; draw(false); }, ps: (a) => { V.ps = a; V.plaz = 0; closeSheet(); draw(false); }, pmore: () => { V.pcap = (V.pcap || 60) + 80; draw(false); },
    // The Map in the stores' colours (S19-A, D73): a kind of shop, or '' to turn it off.
    mstore: (a) => { V.mst = a || null; if (a) { V.scrub = null; go('map'); } else draw(false); },
    mf: (a) => { V.mf = a; V.more = null; draw(false); },
    mz: () => { V.mhi = null; if (!$('#mapwrap')) return; const w = $('#mapwrap'), z0 = V.mz || 1, z1 = z0 < 1 ? 1 : Math.min(1, window.innerWidth / (ST.T.mapW || 760)); const sx = w.scrollLeft, sy = w.scrollTop, m0 = mGap, cx = (w.scrollLeft + window.innerWidth / 2) / z0, cy = (w.scrollTop + window.innerHeight / 2 - m0) / z0; const b = V.mzBack; V.mz = z1; draw(false); const w2 = $('#mapwrap');
      // Zooming back in returns to the same spot, unless the map was moved while zoomed out.
      if (z1 >= 1 && b && Math.abs(sx - b[2]) < 3 && Math.abs(sy - b[3]) < 3) { w2.scrollLeft = b[0]; w2.scrollTop = b[1]; V.mzBack = null; return; }
      w2.scrollLeft = cx * z1 - window.innerWidth / 2; w2.scrollTop = cy * z1 + mGap - window.innerHeight / 2;
      V.mzBack = z1 < 1 ? [sx, sy, w2.scrollLeft, w2.scrollTop] : null; },
    pr: (a) => { V.pr = a; draw(false); screenEl.scrollTop = 0; }, pr2: (a) => { V.pr = a; if (a !== 'all') V.nseg = 'ledger'; tab('paper'); },
    listen: (a) => listenTo(ST.P(+a)),
    listenpl: (a) => { const pr = pairAt(+a, 0); if (!pr) { toast('Nobody is talking here right now.'); return; } V.talk = { a: pr[0].id, b: pr[1].id, pl: +a, n: 0, skip: 0 }; go('talk'); },
    // A talk on record (S12-A), opened by its own key from a person's or a place's page.
    talkrec: (a) => { const r = ST.Z.tkFind(ST.T, a); if (!r) { toast('That talk has been forgotten.'); return; } V.talk = { a: r[3], b: r[4], pl: r[2], n: 0, skip: 0, rec: a }; go('talk'); },
    // Tap two faces at a place to hear them (D25).
    pickon: (a) => { V.pick = { pl: +a, a: -1 }; pickDraw(); },
    pick2: (a) => { const k = V.pick; if (!k) return; const w = ST.snapshot(A.now()).where, at = (i) => !!w[i] && w[i].pl === k.pl && w[i].act !== 'asleep';
      if (!at(+a)) { toast(ST.P(+a).fn + ' has gone.'); pickDraw(); return; } if (k.a >= 0 && !at(k.a)) { toast(ST.P(k.a).fn + ' has gone. Pick somebody else.'); k.a = -1; }
      if (k.a < 0 || k.a === +a) { k.a = k.a === +a ? -1 : +a; pickDraw(); return; } V.pick = null; V.talk = { a: k.a, b: +a, pl: k.pl, n: 0, skip: 0 }; go('talk'); },
    talknext: (a) => { const t = V.talk; if (!t) return; if (a === 'same' && t.n >= 6) { toast('They’ve said all they’re going to say for now.'); return; } if (a === 'same') t.n++; else { t.skip = (t.skip || 0) + 1; const pr = pairAt(t.pl, t.skip * 7, Math.min(t.a, t.b) + ':' + Math.max(t.a, t.b)); if (pr) { t.a = pr[0].id; t.b = pr[1].id; t.n = 0; } else { toast('Nobody else is here.'); return; } } draw(true); }
  };
  A.acts = () => Object.keys(ACT);
  // ---------- what tools.js (the tester's tools, loaded last) needs; no change to how the app behaves ----------
  A.ACT = ACT;
  // A new action. A name that is taken already is refused, so a tool can never replace one of the app's own buttons.
  A.addAct = (name, fn) => { if (ACT[name]) throw new Error('The action ' + name + ' already exists'); ACT[name] = fn; };
  A.draw = (fresh, calm) => draw(fresh, calm); A.go = (s, a) => go(s, a); A.tab = (n) => tab(n);
  A.openSheet = (html, cls) => openSheet(html, cls); A.closeSheet = () => closeSheet();
  A.screens = UI; // the screen table: UI[id] draws the screen with that id
  A.saveSettings = () => saveSettings(); A.saveTown = () => saveTown(); A.share = (text, alt) => shareText(text, alt || 'Sharing isn’t available here.');
  // A call to the phone's side (window.Native). In a desktop browser, an older app or if the call fails, the safe answer
  // comes back instead: '0' for a count or a yes/no, nothing for an action, '' for anything read.
  const NATDEF = { charging: '0', widgetCount: '0', toolPut: null, toolDel: null, toolBusy: null, diaryClear: null };
  A.nat = function (name) {
    const def = Object.prototype.hasOwnProperty.call(NATDEF, name) ? NATDEF[name] : '';
    try { if (window.Native && typeof Native[name] === 'function') { const r = Native[name].apply(Native, Array.prototype.slice.call(arguments, 1)); return r == null ? def : r; } } catch (e) { /* older shell */ }
    return def;
  };
  // A known long job starts (founding, Since you left, skipping years, until something big): the phone's freeze watchdog
  // waits up to ms for it and calls a longer stall "slow", not a freeze. Answers the function that ends the window.
  A.busy = (label, ms) => { A.nat('toolBusy', label, ms); let on = true; return () => { if (on) { on = false; A.nat('toolBusy', '', 0); } }; };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || (V.busy && !BUSY[el.dataset.act])) return;
    const f = ACT[el.dataset.act]; if (!f) return;
    // The tap hook (tools.js keeps the last taps for the crash diary). It never changes what the tap does.
    if (A.onAct) { try { A.onAct(el.dataset.act, el.dataset.arg, V.screen); } catch (x) { /* never in the way */ } }
    // Only some taps buzz (see FX.tapKind): the tab bar, segments and chips, the main buttons. Rows and links don't.
    const k = FX.tapKind(el); if (k) haptic(k);
    try { f(el.dataset.arg, el); } catch (x) { if (window.console) console.error(x); note(x, 'the button ' + el.dataset.act); toast('That didn’t work. ' + (x && x.message ? x.message : '')); }
  });
  let searchWait = 0;
  // The map's slider shows earlier today. While dragging only the map itself is redrawn, so the slider keeps the finger.
  function scrubTo(h) {
    const n = now(); V.scrub = h >= n.hour ? null : { day: n.day, hour: h };
    const tmp = document.createElement('div'); tmp.innerHTML = UI.map(A);
    const w = $('#mapwrap'), nw = tmp.querySelector('#mapwrap'), c = $('#clock'), nc = tmp.querySelector('#clock'), l = $('#scrubl'), nl = tmp.querySelector('#scrubl');
    if (w && nw) w.innerHTML = nw.innerHTML; if (c && nc) c.textContent = nc.textContent; if (l && nl) l.textContent = nl.textContent;
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'scrub') { scrubTo(+e.target.value); draw(false); } });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'scrub') { lastTouch = Date.now(); scrubTo(+e.target.value); }
    else if (e.target.id === 'pq') { V.pq = e.target.value; V.pcap = 60; V.plaz = 0; const l = $('#plist'); if (l) { l.innerHTML = UI.peopleList(A); FX.lazy(l); } }
    else if (e.target.id === 'sq') { V.q = e.target.value; V.more = null; clearTimeout(searchWait); searchWait = setTimeout(() => { const l = $('#sres'); if (l) l.innerHTML = UI.searchResults(A); }, 250); }
  });
  document.addEventListener('keydown', (e) => {
    // In the deck, with a keyboard: arrows for back and next, up to follow.
    if (V.screen === 'catch' && !S.clist && sheetEl.hidden && !V.busy && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); ACT.ccard(e.key === 'ArrowLeft' ? 'prev' : 'next'); return; }
    if (V.screen === 'deck' && V.deck && !V.deck.end && sheetEl.hidden && !V.busy && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && /^Arrow(Left|Right|Up)$/.test(e.key)) {
      e.preventDefault(); ACT.deck(e.key === 'ArrowLeft' ? 'prev' : e.key === 'ArrowRight' ? 'next' : 'follow'); return;
    }
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { if (e.target.id === 'tname' && V.screen === 'welcome') ACT.found(); e.target.blur(); }
    // Rows that act as buttons (so the names in them can be buttons too) answer Enter and Space like a button.
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('div[role="button"][data-act]')) { e.preventDefault(); e.target.click(); }
  });

  // ---------- leaving and coming back ----------
  // What will happen to the people you follow while the app is closed. The town's dice are saved with it,
  // so running a copy forward shows exactly what catching up will find. Those moments become phone alerts.
  function planAlerts() {
    if (!window.Native || !Native.schedule) return;
    // The widget's data is always kept, so a widget added after leaving shows the town at once.
    // With no widget on the home screen yet, that is only the moment of leaving, unless alerts run the town ahead anyway.
    // Planning stops after 2 s on a slow phone (TIME.plan's deadline): what it found by then is planned.
    const w = !!Native.widget, still = w && widgets() === 0, t0 = Date.now(), r = A.plan(t0, w, still, t0 + 2000);
    try { Native.schedule(JSON.stringify(r.alerts.concat(r.papers))); } catch (e) { /* older shell */ }
    if (A.TOOLS && A.TOOLS.planRow) { try { A.TOOLS.planRow({ at: t0, n: r.alerts.length, p: r.papers.length, f: r.frames.length, ms: Date.now() - t0, days: r.days, of: r.want, cut: r.cut ? 1 : 0 }); } catch (e) { /* never in the way */ } }
    if (w) try { Native.widget(JSON.stringify({ name: ST.T.name, until: Date.now() + (S.paused ? 365 * 86400000 : still && r.frames.length < 2 ? 12 * 3600000 : 3 * 86400000), frames: r.frames })); } catch (e) { /* older shell */ }
  }
  // How many Small Town widgets are on the home screen (none in older versions of the app).
  const widgets = () => { try { return window.Native && Native.widgetCount ? +Native.widgetCount() || 0 : 0; } catch (e) { return 0; } };
  // What the phone will be told if the app is closed at real time `t0`: alerts, the morning papers and the widget's moments.
  A.plan = (t0, frames, still, until) => ST.TIME.plan({ t0: t0, until: until || 0, still: !!still, away: S.away, paused: S.paused, alerts: !!S.alerts, off: S.aoff || {}, quiet: S.quiet || ST.TIME.QUIET[0], paper: S.paper != null ? S.paper : null, frames: !!frames });
  // A tapped alert opens what it was about, once the town has caught up to it: 'e:<event>:<day>', 'p:<person>', 'paper:<first town day it covers>' or 'town'.
  function opened() {
    let o = ''; try { if (window.Native && Native.takeOpen) o = Native.takeOpen() || ''; } catch (e) { /* older shell */ }
    if (!o || !ST.T || V.busy) return;
    const x = o.split(':'), T = ST.T;
    if (x[0] === 'e') { const e = T.ei[+x[1]]; tab('town'); if (e && e.d === +x[2] && (e.d < T.day || e.h * 60 <= T.min + 60)) go('event', e.i); else toast('That hasn’t happened yet in ' + T.name + '.'); }
    else if (x[0] === 'p') { tab('town'); if (T.P[+x[1]]) go('person', +x[1]); }
    // The morning paper covers a real day, which can be many town days: open a range that holds all of it.
    else if (x[0] === 'catch') ACT.wheel('catch');
    else if (x[0] === 'paper') { const sp = x[1] && !isNaN(+x[1]) ? T.day - +x[1] : 6; V.pr = sp <= 0 ? 'day' : sp <= 6 ? 'week' : 'year'; V.nseg = 'ledger'; tab('paper'); }
    else tab('town');
  }
  A.opened = () => opened();
  // The widget, when there is no town to show.
  function widgetClear() { try { if (window.Native && Native.widget) Native.widget('{"none":true}'); } catch (e) { /* older shell */ } }
  // Leaving and coming back are told twice on a phone: by the page (visibilitychange, pagehide) and by the app itself
  // (MainActivity's onPause and onResume call A.leaving and A.back), as some WebViews never tell the page. So both are
  // safe to run twice: a second leaving within 2 s of one that saved does nothing, and so does a second coming back.
  let leftAt = 0, backAt = 0;
  function leaving() {
    backAt = 0;
    // Closed: the clock and the autosave stop instead of firing every second to do nothing (Y84).
    timersStop();
    // The guide keeps the spot you were reading, even if the phone closes the app while it is in the background.
    keepGuide();
    if (!ST.T || V.busy) return;
    if (leftAt && Date.now() - leftAt < 2000) return;
    if (LP.on) { LP.on = false; awake(false); }
    if (V.away && V.awayRead) { V.away = null; V.awayRead = false; }
    if (!V.away) S.seen = now();
    S.lastReal = Date.now(); saveSettings(); saveTown(); planAlerts();
    leftAt = Date.now();
  }
  function comeBack() {
    leftAt = 0;
    if (!timersOn) { lastTick = Date.now(); timersGo(); }
    if (backAt && Date.now() - backAt < 2000) return;
    if (ST.T && !V.busy) { backAt = Date.now(); lastTick = Date.now(); clearAlerts(); catchUp(() => { tabEl.dataset.key = ''; if (!talkGone()) draw(false); opened(); fileWaiting(); }); }
  }
  A.leaving = () => leaving();
  A.back = () => comeBack();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leaving();
    else comeBack();
  });
  window.addEventListener('pagehide', leaving);
  window.addEventListener('pageshow', () => { if (!document.hidden && !timersOn) { lastTick = Date.now(); timersGo(); } });
  window.addEventListener('resize', () => { themeKey = ''; applyTheme(); });
  // The app's own timers: they run only while the app is on screen (leaving stops them, coming back starts them again).
  // tools.js adds its own through A.every.
  const TIMERS = []; let timersOn = false;
  function timersGo() { if (timersOn) return; timersOn = true; TIMERS.forEach((x) => { x.id = setInterval(x.fn, x.ms); }); }
  function timersStop() { if (!timersOn) return; timersOn = false; TIMERS.forEach((x) => { clearInterval(x.id); x.id = 0; }); }
  A.every = (fn, ms) => { const x = { fn: fn, ms: ms, id: 0 }; TIMERS.push(x); if (timersOn) x.id = setInterval(fn, ms); return x; };
  A.timersOn = () => timersOn;
  // The phone's watchdog pings every 2 s while the app is in front (tools.js): a clock left stopped starts again.
  A.timersGo = () => { if (started && !timersOn && !document.hidden) { lastTick = Date.now(); timersGo(); } };
  A.every(tick, 1000);
  // Saving the whole town takes a moment, so at the fast speeds it happens every two minutes instead of every 30 seconds.
  let lastSave = Date.now();
  A.every(() => { if (unsaved && !document.hidden && Date.now() - lastSave >= (S.speed >= 1440 ? 120000 : 30000)) { lastSave = Date.now(); saveSettings(); saveTown(); } }, 10000);

  // ---------- start ----------
  timersGo();
  applyTheme();
  clearAlerts();
  awake(false);
  const got = loadTown();
  // Closed on the welcome screen after "Keep this town and start another", or while founding from a code: the town still in the main save is the kept one,
  // so it is open again and no longer needs a place in Kept towns. Otherwise the same town would be there twice.
  if (S.keptId) { if (got === 'ok') keptBack(); else V.keptId = S.keptId; }
  if (got === 'ok') {
    // The town as it was opened, before it catches up: the tester's tools keep it once per build (tools.js), then let it go.
    A.open0 = { T: ST.T, day: ST.T.day, str: openedStr, bak: openedBak }; openedStr = null;
    syncClock(); if (ST.T.min == null) ST.T.min = 720; V.screen = 'town';
    if (S.saveFail) toast('The last time, the town couldn’t be saved. It is back where it was last saved.');
    catchUp(() => { draw(true); opened(); fileWaiting(); setTimeout(prepareFirst, 4000); });
  } else { if (got === 'none' && ST.NEWS && !S.news) { S.news = ST.NEWS.id; saveSettings(); } V.brokenSave = got === 'broken'; clearAlerts(); widgetClear(); try { if (window.Native && Native.takeOpen) Native.takeOpen(); } catch (e) { /* older shell */ } draw(true); fileWaiting(); }
  started = true; openedStr = null;
})();
