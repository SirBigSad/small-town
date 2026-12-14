// Small Town: the app itself. Keeps the town's clock running, saves it, draws the current screen and the thumb wheel, and handles taps.
(function () {
  'use strict';
  const ST = window.ST, UI = ST.UI, PAL = window.PALETTES, esc = UI.esc, svg = UI.svg;
  const $ = (s, el) => (el || document).querySelector(s);
  const KEY = 'smalltown.settings', TKEY = 'smalltown.town';
  const S = Object.assign({ theme: { auto: true, month: 0 }, left: false, speed: 1, away: 1, paused: false, seen: null, lastReal: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
  const V = { screen: 'welcome', arg: null, stack: [], tab: 'now', away: null };
  const SPEEDS = [[1, 'Real time', '1×', 'One minute is one minute.'], [60, 'An hour a minute', '1 hr / min', 'A day goes by in 24 minutes.'], [1440, 'A day a minute', '1 day / min', 'A week in seven minutes.'], [10080, 'A week a minute', '1 wk / min', 'A year in under an hour.'], [43200, 'A month a minute', '1 mo / min', 'A year in twelve minutes.']];
  const now = () => { const T = ST.T; return { day: T.day, hour: Math.floor((T.min || 0) / 60), min: Math.floor((T.min || 0) % 60) }; };
  const A = ST.APP = { S: S, V: V, SPEEDS: SPEEDS, BUILD: '__BUILD__', now: now };
  const MAIN = { town: 1, people: 1, map: 1, paper: 1, more: 1, catch: 1 };
  const BUSY = { stopskip: 1 }; // the only button that works while the town is running ahead
  const LIVE = { town: 1, map: 1, place: 1, people: 1 };

  const app = $('#app');
  app.innerHTML = '<div id="pattern" class="pattern" aria-hidden="true"></div><main id="screen" class="scroll"></main><nav id="wheel" aria-label="Sections"></nav><div id="sheet" hidden></div>';
  const screenEl = $('#screen'), wheelEl = $('#wheel'), sheetEl = $('#sheet'), toastEl = $('#toast');

  // ---------- saving ----------
  const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
  let unsaved = false;
  // The town carries the real time it was saved at, so after a crash the town and its clock always match.
  function saveTown() {
    if (!ST.T || V.busy) return; unsaved = false;
    ST.T.app = { rt: Date.now(), seen: S.seen || null };
    const str = ST.pack(); let ok = true;
    try { if (window.Native && Native.save) ok = Native.save(str) !== 'fail'; else localStorage.setItem(TKEY, str); } catch (e) { ok = false; }
    if (!ok && !S.saveFail) toast('The town couldn’t be saved. The phone may be out of storage space.');
    if (S.saveFail !== !ok) { S.saveFail = !ok; saveSettings(); }
  }
  function readSave(backup) {
    let str = null;
    try { if (window.Native) { if (backup) { if (Native.loadBackup) str = Native.loadBackup(); } else if (Native.load) str = Native.load(); } } catch (e) { /* older shell */ }
    if (!str && !backup && !(window.Native && Native.load)) { try { str = localStorage.getItem(TKEY); } catch (e) { /* none */ } }
    return str || null;
  }
  function openSave(str) {
    if (!str) return false;
    try { ST.unpack(str); if (ST.T && ST.T.P) return true; } catch (e) { if (window.console) console.error(e); }
    ST.T = null; return false;
  }
  // 'ok', 'none' (never had a town) or 'broken' (a save that this version can't open; it is kept, never deleted).
  function loadTown() {
    const str = readSave(false); if (!str) return 'none';
    if (openSave(str)) return 'ok';
    if (openSave(readSave(true))) { try { if (window.Native && Native.stashNewest) Native.stashNewest(); } catch (e) { /* older shell */ } toast('The last save couldn’t be opened, so the one before it was used.'); return 'ok'; }
    return 'broken';
  }
  // Where the town's clock stood when it was saved, taken from the town itself.
  function syncClock() { const a = ST.T && ST.T.app; if (a && a.rt) { S.lastReal = a.rt; S.seen = a.seen || null; } }
  // ---------- the day you arrived, kept for Rewind ----------
  const FKEY = 'smalltown.first';
  const firstKey = (T) => T.seed + ':' + T.start;
  function saveFirst(str, T) {
    let ok = true;
    try { if (window.Native && Native.saveFirst) ok = Native.saveFirst(str) !== 'fail'; else localStorage.setItem(FKEY, str); } catch (e) { ok = false; }
    if (ok) { S.first = firstKey(T); S.noFirst = null; saveSettings(); }
  }
  function loadFirst() {
    let str = null;
    try { if (window.Native && Native.loadFirst) str = Native.loadFirst(); else str = localStorage.getItem(FKEY); } catch (e) { /* none */ }
    return str || null;
  }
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
    w.postMessage({ seed: seed, start: start, name: name });
  }
  const haptic = (k) => { try { if (window.Native && Native.haptic) Native.haptic(k || 'tick'); } catch (e) { /* none */ } };

  // ---------- colors: the month in town sets them ----------
  let themeKey = '';
  function applyTheme() {
    const d = ST.T ? new Date(Date.UTC(2000, ST.ymd(ST.T.day).m, 15)) : new Date();
    const t = S.theme.auto ? PAL.THEMES[ST.T ? d.getUTCMonth() : new Date().getMonth()] : PAL.themeFor(S.theme, new Date());
    document.body.classList.toggle('lefty', !!S.left);
    document.documentElement.style.setProperty('--tz', String(A.textZoom()));
    if (t.key + window.innerWidth === themeKey) return; themeKey = t.key + window.innerWidth;
    const st = document.documentElement.style;
    ['bg', 'disc', 'ring', 'dash', 'chip', 'chipb', 'dock', 'muted', 'soft', 'acc', 'acctext', 'on', 'glow'].forEach((k) => st.setProperty('--' + k, t[k]));
    st.setProperty('--glow2', PAL.rgba(t.acc, 0.16));
    $('#pattern').innerHTML = PAL.pattern(t, window.innerWidth).map((m) => '<svg style="left:' + m.x + 'px;top:' + (m.y - 150) + 'px;opacity:' + m.op + ';transform:rotate(' + m.rot + 'deg)" width="' + m.size + '" height="' + m.size + '" viewBox="0 0 24 24">' + m.inner + '</svg>').join('');
    try { if (window.Native && Native.bars) Native.bars(t.bg); } catch (e) { /* older shell */ }
  }
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.hidden = true; }, 2800); }

  // ---------- the wheel ----------
  const WHEEL = [['town', 'Town', 49, 184], ['people', 'People', 61, 133], ['map', 'Map', 91, 91], ['paper', 'Paper', 133, 61], ['more', 'More', 184, 49]];
  function drawWheel() {
    const hide = !MAIN[V.screen]; wheelEl.hidden = hide; if (hide) return;
    const n = V.away ? UI.awayEvents(A).filter((e) => e.m >= 3).length : 0;
    const key = V.screen + n; if (wheelEl.dataset.key === key) return; wheelEl.dataset.key = key;
    wheelEl.innerHTML = '<div class="wdisc"></div><div class="wdash"></div>'
      + WHEEL.map((s, i) => '<button type="button" class="wb' + (V.screen === s[0] ? ' on' : '') + '" style="left:' + s[2] + 'px;top:' + s[3] + 'px;animation-delay:' + i * 0.03 + 's" data-act="wheel" data-arg="' + s[0] + '" aria-label="' + s[1] + '">' + svg(s[0], 22) + '</button>').join('')
      + '<button type="button" class="wc' + (V.screen === 'catch' ? ' on' : '') + '" data-act="wheel" data-arg="catch" aria-label="Catch up">' + svg('catch', 28) + (n ? '<span class="badge">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</button>';
  }

  // ---------- drawing ----------
  let lastDraw = 0, lastDay = -1;
  // Calm redraws: only the parts of the screen that changed are replaced, so the screen doesn't flash, a list keeps
  // its place, a box keeps the finger, and on the map only the blocks whose dots moved are drawn again.
  const sameAttrs = (a, b) => { if (a.attributes.length !== b.attributes.length) return false; for (let i = 0; i < a.attributes.length; i++) { const x = a.attributes[i]; if (b.getAttribute(x.name) !== x.value) return false; } return true; };
  function patch(el, html) {
    const tmp = el.cloneNode(false); tmp.innerHTML = html; let n = 0;
    const walk = (a, b, depth) => {
      const ka = a.childNodes, kb = b.childNodes;
      if (ka.length !== kb.length) { while (a.firstChild) a.removeChild(a.firstChild); while (b.firstChild) a.appendChild(b.firstChild); n++; return; }
      for (let i = kb.length - 1; i >= 0; i--) {
        const x = ka[i], y = kb[i];
        if (x.isEqualNode(y)) continue;
        if (x.nodeType === 1 && y.nodeType === 1 && x.tagName === y.tagName && depth < 4 && sameAttrs(x, y) && x.tagName !== 'INPUT' && x.tagName !== 'TEXTAREA') walk(x, y, depth + 1);
        else if (x.nodeType === 3 && y.nodeType === 3) { x.nodeValue = y.nodeValue; n++; }
        else { x.replaceWith(y); n++; }
      }
    };
    walk(el, tmp, 0); return n;
  }
  A.calm = { draws: 0, parts: 0 };
  function draw(fresh, calm) {
    const keep = fresh ? 0 : screenEl.scrollTop, mw = $('#mapwrap'), mscroll = mw && !fresh ? [mw.scrollLeft, mw.scrollTop] : V.mapScroll;
    const fn = UI[V.screen] || UI.town;
    let html; try { html = UI.withHelp ? UI.withHelp(A, fn(A)) : fn(A); } catch (e) { html = '<div class="note">Something went wrong drawing this screen. ' + esc(String(e && e.message || e)) + '</div><button type="button" class="wide" data-act="back">Back</button>'; if (window.console) console.error(e); }
    screenEl.className = 'scroll s-' + V.screen + (MAIN[V.screen] ? ' haswheel' : '') + (fresh ? '' : ' still');
    if (calm && !fresh) { A.calm.draws++; screenEl.classList.add('still'); A.calm.parts += patch(screenEl, html); drawWheel(); applyTheme(); lastDraw = Date.now(); lastDay = ST.T ? ST.T.day : -1; return; }
    const rows = fresh ? [] : Array.prototype.map.call(screenEl.querySelectorAll('.scrollx'), (e) => e.scrollLeft);
    screenEl.innerHTML = html; screenEl.scrollTop = keep;
    rows.forEach((x, i) => { const e = screenEl.querySelectorAll('.scrollx')[i]; if (e) e.scrollLeft = x; });
    // "Show on the map" or a tap on the whole town: that place, in the middle of the part of the map below the header.
    const at = V.screen === 'map' && V.mapAt != null && ST.T && ST.T.L[V.mapAt]; V.mapAt = null;
    if (at) { const w = $('#mapwrap'), top = $('.maptop'), ht = top ? top.getBoundingClientRect().bottom : 0; w.scrollLeft = at.x + at.w / 2 - window.innerWidth / 2; w.scrollTop = at.y + 150 + at.h / 2 - (window.innerHeight + ht) / 2; }
    else if (V.screen === 'map') { const w = $('#mapwrap'), z = V.mz || 1; if (mscroll && !V.mapReset) { w.scrollLeft = mscroll[0]; w.scrollTop = mscroll[1]; } else { w.scrollLeft = 380 * z - window.innerWidth / 2; w.scrollTop = (400 + 150) * z - window.innerHeight / 2; V.mapReset = 0; } }
    drawWheel(); applyTheme(); lastDraw = Date.now(); lastDay = ST.T ? ST.T.day : -1;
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
    V.screen = screen; V.arg = arg; V.more = null; V.gq = null; if (screen === 'person') V.tab = 'now';
    closeSheet(); draw(true);
  }
  function tab(name) { keepGuide(); const mw = $('#mapwrap'); if (mw) V.mapScroll = [mw.scrollLeft, mw.scrollTop]; V.stack = []; V.scrub = null; V.mhi = null; V.screen = name; V.arg = null; V.more = null; V.gq = null; closeSheet(); draw(true); }
  function back() {
    if (V.busy) return true;
    if (!sheetEl.hidden) { closeSheet(); return true; }
    keepGuide();
    const s = V.stack.pop();
    if (!s) { if (V.screen !== 'town' && ST.T && V.screen !== 'welcome' && V.screen !== 'founding') { tab('town'); return true; } return false; }
    V.screen = s.screen; V.arg = s.arg; V.tab = s.tab; V.talk = s.talk; V.more = s.more || null; V.gq = s.gq || null; draw(true); screenEl.scrollTop = s.scroll; return true;
  }
  ST.back = () => (back() ? 'true' : 'false');
  // A sheet has a close button at the top, and can be swiped down. Tapping outside it or Back closes it too.
  function openSheet(html) {
    sheetEl.innerHTML = '<div class="scrim" data-act="closesheet"></div><div class="sbody" role="dialog" aria-modal="true"><div class="stop"><div class="grab"></div><button type="button" class="sx" data-act="closesheet" aria-label="Close">' + svg('x', 18) + '</button></div>' + html + '</div>';
    sheetEl.hidden = false; sw = null;
    const t = $('#sheet h2'), b = $('#sheet .sbody'); if (t) b.setAttribute('aria-label', t.textContent);
  }
  function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; sw = null; }
  // Swiping down: from the top bar at any time, or from anywhere in the sheet while it is scrolled to the top.
  let sw = null;
  function swStart(y, bar, typing) { const b = $('#sheet .sbody'); if (!b || sheetEl.hidden || (!bar && (b.scrollTop > 0 || typing))) return; sw = { y0: y, dy: 0, b: b, t: Date.now() }; b.style.transition = 'none'; }
  function swMove(y) {
    if (!sw) return false;
    if (sw.b.scrollTop > 0) { sw.y0 = y; return false; }
    sw.dy = Math.max(0, y - sw.y0); sw.b.style.transform = sw.dy ? 'translateY(' + sw.dy + 'px)' : ''; return sw.dy > 4;
  }
  function swEnd() {
    if (!sw) return; const s = sw; sw = null;
    const flick = s.dy > 30 && s.dy / Math.max(1, Date.now() - s.t) > 0.6;
    s.b.style.transition = 'transform .18s ease';
    if (s.dy > Math.min(120, s.b.offsetHeight / 3) || flick) { s.b.style.transform = 'translateY(110%)'; haptic('tick'); setTimeout(() => { if (s.b.isConnected) closeSheet(); }, 170); } else s.b.style.transform = '';
  }
  sheetEl.addEventListener('touchstart', (e) => { if (e.touches.length === 1) swStart(e.touches[0].clientY, !!e.target.closest('.stop'), !!e.target.closest('textarea,input')); else sw = null; }, { passive: true });
  sheetEl.addEventListener('touchmove', (e) => { if (sw && e.touches.length === 1 && swMove(e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  sheetEl.addEventListener('touchend', swEnd); sheetEl.addEventListener('touchcancel', swEnd);
  // With a mouse, the top bar can be dragged.
  sheetEl.addEventListener('mousedown', (e) => { if (e.target.closest('.stop') && !e.target.closest('.sx')) swStart(e.clientY, true); });
  document.addEventListener('mousemove', (e) => { if (sw) swMove(e.clientY); });
  document.addEventListener('mouseup', swEnd);

  // ---------- time ----------
  let lastTick = Date.now(), fails = 0, pending = false, fingers = 0, lastTouch = 0;
  const touched = (e) => { fingers = e.touches ? e.touches.length : 0; lastTouch = Date.now(); };
  ['touchstart', 'touchend', 'touchcancel'].forEach((k) => document.addEventListener(k, touched, { passive: true, capture: true }));
  document.addEventListener('scroll', () => { lastTouch = Date.now(); }, { passive: true, capture: true });
  // One day of the town. If a day ever goes wrong, the app must not freeze: the half-finished day is thrown away,
  // the town goes back to its last save, and time is paused so the same day isn't tried again and again.
  function stepOk() {
    try { ST.stepDay(); return true; } catch (e) { halt(e); return false; }
  }
  function halt(e) {
    if (window.console) console.error(e);
    fails++; const when = ST.T ? ST.dateStr(ST.T.day) : 'one day';
    ST.coarse = false; V.busy = false; V.away = null; V.stack = []; closeSheet(); awake(false);
    V.awayRead = false;
    const r = loadTown(); if (r === 'ok') syncClock(); else ST.T = null;
    // What was worked out from the lost days goes with them: time-lapse headlines, What if?, the alert plan, the almanac.
    lapseClear(); V.wi = null; V.plan = null; alm = null;
    S.paused = true; S.lastReal = Date.now(); lastTick = Date.now(); saveSettings();
    V.screen = r === 'ok' ? 'town' : 'welcome'; V.brokenSave = r === 'broken'; draw(true);
    toast('Something went wrong in the town on ' + when + '. ' + (r === 'ok' ? 'It went back to its last save, and time is paused.' : 'There was no save to go back to.'));
  }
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
    if (!ST.T || V.busy || document.hidden) return;
    // The phone put the app to sleep without telling it: make up the time the same way as coming back.
    if (gap > 30000) { if (!V.away) S.seen = now(); catchUp(() => { wheelEl.dataset.key = ''; draw(false); }); return; }
    S.lastReal = t;
    if (S.paused || LP.on) return;
    const changed = advance(A.synced() ? syncMins() : dt * S.speed / 60);
    if (!ST.T) return;
    const c = $('#clock'), n = now(), scrubbing = V.screen === 'map' && UI.scrubAt && UI.scrubAt(A);
    if (c && V.screen === 'town') c.textContent = A.clockLine(n);
    else if (c && V.screen === 'map' && !scrubbing) c.textContent = A.mapLine(n);
    const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
    const live = (LIVE[V.screen] && !scrubbing) || (V.screen === 'person' && V.tab === 'now');
    // A new day always redraws, so the cards never describe yesterday. Never while a finger is down or a list is still moving.
    // The redraw is calm: only what changed is replaced. At the fast speeds, where a day flies by in seconds, it waits a little longer.
    if (changed) pending = true;
    const still = V.screen === 'people' && (V.pf === 'dead' || V.pf === 'away' || t - lastDraw < 15000);
    const due = A.fast() ? t - lastDraw > 4000 : t - lastDraw > 2500 || n.day !== lastDay;
    if (pending && sheetEl.hidden && !typing && live && !still && !fingers && t - lastTouch > 1200 && due) { pending = false; draw(false, true); }
  }
  // The town kept going while the app was closed. Every minute away counts, however short.
  // "Since you left" stays until you tap Done or have looked at it in Catch up and left again.
  function catchUp(done) {
    const T = ST.T, gap = S.lastReal ? Math.max(0, (Date.now() - S.lastReal) / 1000) : 0;
    const from = (V.away && V.away.from) || S.seen || now(), f0 = fails, t0 = Date.now();
    if (!V.away) V.awayRead = false;
    const mins = S.paused ? 0 : Math.min(gap / 60 * S.away, 1440 * 365 * 3);
    const finish = () => { if (S.away !== 1 || S.paused || mins >= 1440 * 365 * 3 || S.clk == null) anchor(); const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour); V.away = hrs >= 2 ? { from: from, to: to, hrs: hrs } : null; S.lastReal = Date.now(); lastTick = Date.now(); unsaved = true; done(); };
    if (mins < 1440 * 40) { let left = mins; while (left > 0) { advance(Math.min(left, 1440 * 40)); if (fails !== f0) return; left -= 1440 * 40; } finish(); return; }
    awake(true); V.busy = true; V.screen = 'founding'; V.feye = 'Catching up with ' + T.name; V.fline = 'The town kept going while you were away.'; V.fyear = ST.ymd(T.day).y; V.fpct = 0; draw(true);
    const total = mins, fol = T.follow || []; let left = mins; momentsReset(T);
    (function step() {
      const t0 = Date.now();
      while (left > 0 && Date.now() - t0 < 30) { const m = Math.min(left, 1440); let x = T.min + m; if (x >= 1440) { x -= 1440; if (!stepOk()) return; } T.min = x; left -= m; }
      const y = $('#fyear'), b = $('#fbar'); if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((1 - left / total) * 100) + '%';
      momentsShow(T, fol);
      // A long catch-up takes a while, and the app may even be left during it: that time is caught up too.
      if (left > 0) setTimeout(step, 0); else { awake(false); V.busy = false; V.screen = 'town'; S.lastReal = t0; catchUp(done); if (document.hidden && !V.busy) leaving(); }
    })();
  }
  // The town is ready: on the day you arrive, at the phone's time of day.
  function arrived(T, d, msg) {
    awake(false);
    T.min = d.getHours() * 60 + d.getMinutes();
    V.busy = false; S.lastReal = Date.now(); S.seen = null; S.paused = false; V.away = null; V.awayRead = false; V.brokenSave = false; lastTick = Date.now();
    ['pq', 'q', 'pf', 'ps', 'mf', 'mz', 'mzBack', 'mapScroll', 'pr', 'range', 'more', 'talk', 'wi', 'scrub', 'plan', 'chart'].forEach((k) => { V[k] = null; }); V.mapReset = 1; S.clk = 0; alm = null; lapseClear();
    saveSettings(); saveTown(); haptic('heavy'); tab('town'); toast(msg);
  }
  // Found a town. With a seed and a start day, the same town comes out again exactly as it first was.
  function found(name, seed, realStart, tries) {
    const d = new Date(), start0 = realStart != null ? realStart : ST.realDay(d.getFullYear(), d.getMonth(), d.getDate());
    clearAlerts();
    V.busy = true; V.screen = 'founding'; V.feye = 'Founding ' + name; V.fline = 'The first families are arriving.'; V.fyear = ''; V.fpct = 0; V.stack = []; V.talk = null; V.away = null; closeSheet(); draw(true);
    let T;
    // A founding that goes wrong starts again with new families, instead of stopping for good.
    const again = (e) => { if (window.console) console.error(e); ST.coarse = false; if ((tries || 0) < 3) found(name, null, realStart, (tries || 0) + 1); else { awake(false); ST.T = null; V.busy = false; if (loadTown() === 'ok') { syncClock(); S.paused = false; V.screen = 'town'; } else { ST.T = null; V.screen = 'welcome'; } draw(true); toast('The town couldn’t be founded. Please try again.'); } };
    try { T = ST.newTown(seed != null ? seed : (Date.now() % 2147483647) | 0, start0, name); T.sim = ST.SIM; } catch (e) { again(e); return; }
    const start = T.start;
    ST.coarse = true; const first = T.day, total = start - 1 - first; momentsReset(T); MOM.from = 0;
    awake(true);
    (function step() {
      try {
        const t0 = Date.now();
        while (T.day < start - 1 && Date.now() - t0 < 40) ST.stepDay();
        const y = $('#fyear'), b = $('#fbar'), l = $('#fline');
        if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((T.day - first) / total * 100) + '%';
        if (l) momentsShow(T, null);
        if (T.day < start - 1) { setTimeout(step, 0); return; }
        ST.coarse = false; ST.stepDay();
      } catch (e) { again(e); return; }
      stash(); saveFirst(ST.pack(), T);
      // Who to watch is for a town you have just founded, not for a town opened from an older save.
      if (!V.keepFrom) S.w2wNew = firstKey(T);
      // Rewound from the seed: the kept copy above is the town as founded, and your people are followed again after it.
      const kf = V.keepFrom; V.keepFrom = null; const kept = kf && seed != null ? keepMine(kf, T) : 0;
      arrived(T, d, (kf && seed != null ? 'Back to the day you arrived in ' : 'Welcome to ') + T.name + '. ' + T.live.length + ' people live here.' + (kept ? ' You still follow ' + kept + (kept === 1 ? ' person.' : ' people.') : ''));
    })();
  }
  // Rewind from the kept copy of the day you arrived: exactly the same town, whatever has changed in the app since.
  function rewind() {
    const T = ST.T, name = T.name, key = firstKey(T), str = S.first === key ? loadFirst() : null;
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
    return b.follow.length;
  }
  A.keepMine = keepMine;
  A.prepareFirst = () => prepareFirst();
  A.redraw = () => { if (!V.busy) draw(false); };
  A.blocked = () => { try { return !!(window.Native && Native.notifAllowed && Native.notifAllowed() === 'false'); } catch (e) { return false; } };
  // The screen stays on while the town is founded, caught up or run ahead, and always if Keep the screen on is set.
  function awake(on) { try { if (window.Native && Native.keepAwake) Native.keepAwake(on || S.awake ? 'true' : 'false'); } catch (e) { /* older shell */ } }
  function clearAlerts() { try { if (window.Native && Native.schedule) Native.schedule('[]'); } catch (e) { /* none */ } }
  // Before a new town is saved over one this version couldn't open, the old one is moved aside instead of deleted.
  function stash() { if (!V.brokenSave) return; try { if (window.Native && Native.stash) Native.stash(); else { const o = localStorage.getItem(TKEY); if (o) localStorage.setItem(TKEY + '.old', o); } } catch (e) { /* none */ } }

  // ---------- big moments while years go by ----------
  // During founding, a long catch-up or a skip, the biggest thing of each stretch is named under its decade,
  // and each one stays on screen long enough to read.
  const MOM = { at: 0, from: 0, dec: 0, lines: [] };
  function momentsReset(T) { MOM.at = 0; MOM.from = T.eid - 1; MOM.dec = 0; MOM.lines = []; }
  function momentsShow(T, follow) {
    if (Date.now() - MOM.at < 2600) return;
    const e = ST.TIME.biggest(T, MOM.from, follow); if (!e) return;
    MOM.from = T.eid - 1; MOM.at = Date.now();
    const y = ST.year(e.d), dec = Math.floor(y / 10) * 10;
    if (dec !== MOM.dec) { MOM.dec = dec; MOM.lines = []; }
    MOM.lines.push(y + ' · ' + ST.text(e)); if (MOM.lines.length > 3) MOM.lines.shift();
    const l = $('#fline'); if (l) l.innerHTML = '<span class="lbl">The ' + dec + 's</span>' + MOM.lines.map((t, i) => '<span class="fm' + (i === MOM.lines.length - 1 ? ' new' : '') + '">' + esc(t) + '</span>').join('');
  }

  // ---------- skipping ahead ----------
  // The real town runs forward, a day at a time as always, as fast as the phone allows. Years: then the archive opens.
  // The next big thing: it stops at the hour something big happens to someone you follow (three years at most).
  function skipAhead(days, big, years) {
    if (!ST.T || V.busy) return;
    const T = ST.T, from = now(), f0 = fails, d0 = T.day, end = T.day + days;
    const fol = (T.follow || []).filter((id) => ST.here(ST.P(id)));
    const hit = (e) => (fol.length ? e.m >= 3 && e.w.some((id) => fol.indexOf(id) >= 0) : e.m >= 4) && (fol.length || ST.printable(e));
    closeSheet();
    if (big) { const e = T.E.filter((x) => x.d === T.day && x.h * 60 > T.min && hit(x)).reduce((a, x) => (!a || x.h < a.h ? x : a), null); if (e) { T.min = e.h * 60 + 1; unsaved = true; anchor(); saveSettings(); go('event', e.i); return; } }
    clearAlerts(); awake(true); momentsReset(T); V.wi = null;
    V.busy = true; V.stop = false; V.screen = 'founding'; V.fyear = ST.ymd(T.day).y; V.fpct = 0;
    V.feye = big ? 'Looking ahead' : 'Skipping ahead ' + (years === 1 ? 'a year' : years + ' years');
    V.fline = big ? 'Until something big happens to ' + (fol.length ? 'someone you follow.' : 'the town.') : 'Everything that happens in these years is real.';
    draw(true); screenEl.insertAdjacentHTML('beforeend', '<button type="button" class="wide" data-act="stopskip">Stop here</button>');
    let found = null;
    (function step() {
      const t0 = Date.now();
      while (!found && !V.stop && T.day < end && Date.now() - t0 < 40) {
        if (!stepOk()) return;
        if (big) for (let j = T.E.length - 1; j >= 0 && T.E[j].d === T.day; j--) if (hit(T.E[j]) && (!found || T.E[j].h <= found.h)) found = T.E[j];
      }
      if (fails !== f0 || ST.T !== T) return;
      const y = $('#fyear'), b = $('#fbar'); if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((T.day - d0) / days * 100) + '%';
      momentsShow(T, fol);
      S.lastReal = Date.now(); lastTick = Date.now();
      if (!found && !V.stop && T.day < end) { setTimeout(step, 0); return; }
      V.busy = false; awake(false); unsaved = true;
      if (found) T.min = found.h * 60 + 1;
      anchor(); S.lastReal = Date.now(); lastTick = Date.now();
      const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour);
      V.away = hrs >= 2 ? { from: from, to: to, hrs: hrs } : null; V.awayRead = false; wheelEl.dataset.key = '';
      // Left during the skip: leaving() saved nothing then (busy), so save and plan the alerts for the absence now.
      if (document.hidden) leaving(); else { saveSettings(); saveTown(); }
      const span = !big && !V.stop ? (years === 1 ? 'A year' : years + ' years') : UI.span(Math.max(1, hrs));
      if (big) { tab('town'); if (found) { go('event', found.i); toast(span + ' later.'); } else toast(V.stop ? 'Stopped after ' + span + '.' : 'Nothing big happened to ' + (fol.length ? 'your people' : 'the town') + ' in three years.'); }
      else { V.pr = 'all'; tab('paper'); toast((V.stop ? 'Stopped after ' : '') + span + (V.stop ? '.' : ' went by.') + ' Here is the archive.'); }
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
  function pairAt(pl, skip) {
    const n = now(), snap = ST.snapshot(n), ids = (snap.at[pl] || []).filter((id) => ST.age(ST.P(id), n.day) >= 5 && snap.where[id].act !== 'asleep');
    if (ids.length < 2) return null;
    let best = null, bv = -1;
    for (let i = 0; i < ids.length && i < 40; i++) for (let j = i + 1; j < ids.length && j < 40; j++) {
      const a = ST.P(ids[i]), b = ST.P(ids[j]), r = a.r[b.id], v = (r ? Math.abs(r[0]) + (r[4] ? 60 : 0) : 0) + ST.hash(a.id, b.id, (skip || 0) + n.hour) * 90;
      if (v > bv) { bv = v; best = [a, b]; }
    }
    if (best && ST.P(best[1].id).t[ST.D.TR.nosy] > best[0].t[ST.D.TR.nosy]) best.reverse();
    return best;
  }
  function listenTo(p) {
    const n = now(), snap = ST.snapshot(n), w = snap.where[p.id]; if (!w) return;
    const others = (snap.at[w.pl] || []).map(ST.P).filter((o) => o !== p && ST.age(o, n.day) >= 5 && snap.where[o.id].act !== 'asleep');
    if (!others.length) { toast(p.fn + ' is alone right now.'); return; }
    others.sort((x, y) => Math.abs((p.r[y.id] || [0])[0]) - Math.abs((p.r[x.id] || [0])[0]));
    V.talk = { a: p.id, b: others[0].id, pl: w.pl, n: 0, skip: 0 }; go('talk');
  }

  // Back from a break while listening in: if the two have parted (or one has died), say so instead of a conversation that is over.
  function talkGone() {
    const t = V.talk; if (V.screen !== 'talk' || !t || !ST.T) return false;
    const n = now(), snap = ST.snapshot(n), a = ST.P(t.a), b = ST.P(t.b), wa = snap.where[t.a], wb = snap.where[t.b];
    if (ST.here(a) && ST.here(b) && wa && wb && wa.pl === wb.pl && wa.act !== 'asleep' && wb.act !== 'asleep') return false;
    back(); toast(a.fn + ' and ' + b.fn + ' aren’t together any more.'); return true;
  }
  // The whole-town map: a tap on a block zooms in there, with the block ringed.
  function mapTo(i, who) { if (!ST.T.L[i]) return; V.mz = 1; V.mzBack = null; V.mapAt = i; V.mhi = { i: i, who: who }; draw(false); }
  // ---------- taps ----------
  const ACT = {
    wheel: (a) => { if (V.screen === a && a !== 'catch') { screenEl.scrollTo({ top: 0, behavior: 'smooth' }); return; } if (a === 'catch') { V.range = V.away ? 'visit' : 'week'; if (V.away) V.awayRead = true; } tab(a); },
    go: (a) => { if (a === 'catch' && V.away) { V.range = 'visit'; V.awayRead = true; } return MAIN[a] ? tab(a) : go(a, null); },
    back: () => back(),
    person: (a) => go('person', +a),
    place: (a) => { if (V.screen === 'map' && (V.mz || 1) < 1) { mapTo(+a, null); return; } if (V.screen === 'map' && sheetEl.hidden) openSheet(UI.placeSheet(UI.mapA ? UI.mapA(A) : A, ST.T.L[+a])); else go('place', +a); },
    place2: (a) => go('place', +a),
    // A person (p:<id>, wherever they are now) or a place, ringed on the map. Back returns here.
    showmap: (a) => {
      const x = String(a); let i = +x, who = null;
      if (x.indexOf('p:') === 0) { const p = ST.P(+x.slice(2)), w = p && ST.snapshot(now()).where[p.id]; i = w && w.pl >= 0 ? w.pl : -1; who = p ? p.fn : null; }
      if (!(i >= 0) || !ST.T.L[i]) { toast('Not on the map right now.'); return; }
      V.scrub = null; V.mz = 1; V.mzBack = null; V.mapAt = i; V.mhi = { i: i, who: who }; if (V.mf === 'follow' || V.mf === 'trouble') V.mf = 'all'; go('map');
    },
    gresume: () => { const g = S.gat; if (!g || !ST.GUIDE[g[0]]) return; go('guide', g[0]); screenEl.scrollTop = g[1] || 0; },
    guide: (a) => { S.read = S.read || {}; S.read[a] = 1; S.tour = 1; go('guide', +a); S.gat = [+a, 0]; saveSettings(); },
    ghelp: (a) => { S.read = S.read || {}; S.read[a] = 1; S.tour = 1; go('guide', +a); V.gq = 1; saveSettings(); },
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
    watch: (a) => { const T = ST.T; T.watch = T.watch || []; const i = T.watch.indexOf(a); if (i >= 0) T.watch.splice(i, 1); else { T.watch.unshift(a); toast('Following this story. It stays on the Town screen.'); } unsaved = true; haptic('click'); draw(false); },
    // Notes on people and pinned events: yours alone, kept on the town like the people you follow.
    note: (a) => { const p = ST.P(+a); if (!p) return; openSheet(UI.noteSheet(A, p)); },
    notesave: (a) => { const T = ST.T, t = (($('#notet') || {}).value || '').trim().slice(0, 400); T.notes = T.notes || {}; if (t) T.notes[+a] = { t: t, d: T.day }; else delete T.notes[+a]; unsaved = true; closeSheet(); haptic('click'); toast(t ? 'Note saved. Only you can see it.' : 'Note deleted.'); draw(false); },
    notedel: (a) => { const T = ST.T; if (T.notes) delete T.notes[+a]; unsaved = true; closeSheet(); toast('Note deleted.'); draw(false); },
    pin: (a) => { const T = ST.T, i = +a; T.pins = T.pins || []; const k = T.pins.indexOf(i); if (k >= 0) T.pins.splice(k, 1); else { T.pins.unshift(i); toast('Pinned. It stays on the Town screen.'); } unsaved = true; haptic('click'); draw(false); },
    w2wdone: () => { S.w2w = ST.T.seed + ':' + ST.T.start; saveSettings(); draw(false); },
    pastdone: () => { S.past = ST.T.seed + ':' + ST.T.start; saveSettings(); draw(false); },
    rumor: (a) => go('rumor', +a), chart: (a) => { V.chart = a; draw(false); },
    reset: () => { const T = ST.T, n = esc(T.name); openSheet('<h2>Reset the town</h2><p class="ctext">All three of these replace the town you have now. There is no undo.</p>'
      + (S.first !== firstKey(T) && (S.noFirst === firstKey(T) || !sameSim(T)) ? '<div class="arow"><span class="pb"><span class="pn">Rewind ' + n + '</span><span class="sub1">Not possible for this town. It was founded in an older version of the app, and going back now would bring different people.</span></span></div>'
        : '<button type="button" class="arow" data-act="reset2" data-arg="rewind"><span class="pb"><span class="pn">Rewind ' + n + '</span><span class="sub1">Back to the day you first arrived. Same people, same sixty years of history. Everything since is undone, but you still follow the same people, and your notes are kept.</span></span></button>')
      + '<button type="button" class="arow" data-act="reset2" data-arg="fresh"><span class="pb"><span class="pn">' + n + ', with a different past</span><span class="sub1">Keeps the name. New families, new history, starting today.</span></span></button>'
      + '<button type="button" class="arow" data-act="newtown2"><span class="pb"><span class="pn">A different town</span><span class="sub1">Pick a new name and found it from nothing.</span></span></button>'
      + '<button type="button" class="wide" data-act="closesheet">Keep things as they are</button>'); },
    reset2: (a) => { const T = ST.T, name = T.name; closeSheet(); if (a === 'rewind') rewind(); else found(name); },
    tie: (a) => { const x = String(a).split(':'); openSheet(UI.tieSheet(A, ST.P(+x[0]), ST.P(+x[1]))); },
    today: () => { V.range = 'day'; tab('catch'); },
    alerts: () => { S.alerts = !S.alerts; V.plan = null; saveSettings(); if (S.alerts) { try { if (window.Native && Native.askNotif) Native.askNotif(); else toast('Alerts only work in the installed app.'); } catch (e) { /* none */ } } draw(false); },
    alertset: () => { try { if (window.Native && Native.openNotifSettings) Native.openNotifSettings(); } catch (e) { /* none */ } },
    alerttest: () => { try { if (window.Native && Native.testAlert) { Native.testAlert(); toast('A test alert is on its way. Leave the app and it should arrive in about ten seconds.'); } else toast('Alerts only work in the installed app.'); } catch (e) { toast('Alerts only work in the installed app.'); } },
    // ---- alerts: what they are about, quiet hours, the morning paper, and what would come
    aoff: (a) => { S.aoff = Object.assign({}, S.aoff); if (S.aoff[a]) delete S.aoff[a]; else S.aoff[a] = 1; V.plan = null; saveSettings(); draw(false); },
    quiet: (a) => { S.quiet = ST.TIME.QUIET[+a] || ST.TIME.QUIET[0]; V.plan = null; saveSettings(); draw(false); },
    paperat: (a) => { S.paper = a === 'off' ? null : +a; V.plan = null; saveSettings(); if (S.paper != null) { try { if (window.Native && Native.askNotif) Native.askNotif(); else toast('The morning paper only comes in the installed app.'); } catch (e) { /* none */ } } draw(false); },
    planpeek: () => { const n = now(); V.plan = Object.assign(A.plan(Date.now(), false), { k: n.day * 24 + n.hour }); draw(false); },
    alertson: () => { S.alerts = true; saveSettings(); closeSheet(); try { if (window.Native && Native.askNotif) Native.askNotif(); } catch (e) { /* none */ } toast('Alerts are on.'); },
    alertsoff: () => { S.alerts = false; saveSettings(); closeSheet(); }, event: (a) => go('event', +a), hh: (a) => go('hh', +a), family: (a) => go('family', a), year: (a) => go('year', +a),
    tab: (a) => { V.tab = a; draw(false); screenEl.scrollTop = Math.min(screenEl.scrollTop, 150); },
    follow: (a) => { const T = ST.T, i = T.follow.indexOf(+a); if (i >= 0) T.follow.splice(i, 1); else { T.follow.unshift(+a); toast('Following ' + ST.P(+a).fn + '. Their news will show on the Town screen.'); } unsaved = true; haptic('click'); draw(false); if (i < 0 && S.alerts == null && window.Native && Native.schedule) openSheet('<h2>Want alerts?</h2><p class="ctext">Get a notification when something big happens to ' + esc(ST.P(+a).fn) + ' or anyone else you follow, even with the app closed.</p><button type="button" class="wide solid" data-act="alertson">Turn on alerts</button><button type="button" class="wide" data-act="alertsoff">Not now</button>'); },
    speed: () => openSheet('<h2>How fast time moves</h2>' + SPEEDS.map((s) => '<button type="button" class="arow' + (S.speed === s[0] && !S.paused ? ' on' : '') + '" aria-pressed="' + (S.speed === s[0] && !S.paused) + '" data-act="setspeed" data-arg="' + s[0] + '"><span class="pb"><span class="pn">' + s[1] + '</span><span class="sub1">' + s[3] + '</span></span></button>').join('') + '<button type="button" class="wide' + (S.paused ? ' solid' : '') + '" data-act="pause">' + (S.paused ? 'Paused. Tap to start time again' : 'Pause time') + '</button>'
      + '<button type="button" class="wide" data-act="go" data-arg="time">' + svg('clock', 20) + 'Skip ahead, time-lapse, what if</button>'),
    setspeed: (a) => { S.speed = +a; S.paused = false; anchor(); saveSettings(); closeSheet(); draw(false); },
    pause: () => { S.paused = !S.paused; anchor(); saveSettings(); closeSheet(); draw(false); },
    // ---- moving through time
    skip: (a) => { const n = +a; openSheet('<h2>Skip ahead ' + (n === 1 ? 'a year' : n + ' years') + '?</h2><p class="ctext">The town runs on as fast as the phone can go. Everything that happens in ' + (n === 1 ? 'that year' : 'those years') + ' is real and stays. There is no undo.</p><button type="button" class="wide solid" data-act="skip2" data-arg="' + n + '">Skip ' + (n === 1 ? 'a year' : n + ' years') + '</button><button type="button" class="wide" data-act="closesheet">Not now</button>'); },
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
    newtown2: () => { closeSheet(); if (ST.T) { saveTown(); V.oldName = ST.T.name; } S.clk = null; clearAlerts(); widgetClear(); lapseClear(); ST.T = null; V.stack = []; V.screen = 'welcome'; V.away = null; V.awayRead = false; themeKey = ''; draw(true); },
    keepold: () => { if (loadTown() !== 'ok') { V.oldName = null; draw(true); return; } syncClock(); V.oldName = null; V.screen = 'town'; themeKey = ''; catchUp(() => draw(true)); },
    found: () => { const v = ($('#tname').value || '').trim() || 'Harlow Creek'; haptic('click'); V.oldName = null; found(v); },
    closesheet: () => closeSheet(),
    more: () => { V.more = (V.more || 0) + 80; draw(false); if (V.screen === 'search') { const l = $('#sres'); if (l) l.innerHTML = UI.searchResults(A); } },
    awaydone: () => { V.away = null; V.awayRead = false; S.seen = now(); saveSettings(); wheelEl.dataset.key = ''; draw(false); },
    range: (a) => { V.range = a; V.more = null; draw(false); },
    pf: (a) => { V.pf = a; V.pcap = 60; V.more = null; draw(false); }, ps: (a) => { V.ps = a; draw(false); }, pmore: () => { V.pcap = (V.pcap || 60) + 80; draw(false); },
    mf: (a) => { V.mf = a; V.more = null; draw(false); },
    mz: () => { V.mhi = null; const w = $('#mapwrap'), z0 = V.mz || 1, z1 = z0 < 1 ? 1 : Math.min(1, window.innerWidth / (ST.T.mapW || 760)); const sx = w.scrollLeft, sy = w.scrollTop, m0 = z0 < 1 ? 150 : 0, m1 = z1 < 1 ? 150 : 0, cx = (w.scrollLeft + window.innerWidth / 2) / z0, cy = (w.scrollTop + window.innerHeight / 2 - m0) / z0; const b = V.mzBack; V.mz = z1; draw(false); const w2 = $('#mapwrap');
      // Zooming back in returns to the same spot, unless the map was moved while zoomed out.
      if (z1 >= 1 && b && Math.abs(sx - b[2]) < 3 && Math.abs(sy - b[3]) < 3) { w2.scrollLeft = b[0]; w2.scrollTop = b[1]; V.mzBack = null; return; }
      w2.scrollLeft = cx * z1 - window.innerWidth / 2; w2.scrollTop = cy * z1 + m1 - window.innerHeight / 2;
      V.mzBack = z1 < 1 ? [sx, sy, w2.scrollLeft, w2.scrollTop] : null; },
    pr: (a) => { V.pr = a; draw(false); screenEl.scrollTop = 0; }, pr2: (a) => { V.pr = a; tab('paper'); },
    listen: (a) => listenTo(ST.P(+a)),
    listenpl: (a) => { const pr = pairAt(+a, 0); if (!pr) { toast('Nobody is talking here right now.'); return; } V.talk = { a: pr[0].id, b: pr[1].id, pl: +a, n: 0, skip: 0 }; go('talk'); },
    talknext: (a) => { const t = V.talk; if (!t) return; if (a === 'same' && t.n >= (t.skip || 0) * 3 + 6) { toast('They’ve said all they’re going to say for now.'); return; } if (a === 'same') t.n++; else { t.skip = (t.skip || 0) + 1; const pr = pairAt(t.pl, t.skip * 7); if (pr) { t.a = pr[0].id; t.b = pr[1].id; t.n = t.skip * 3; } else { toast('Nobody else is here.'); return; } } draw(true); }
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || (V.busy && !BUSY[el.dataset.act])) return;
    const f = ACT[el.dataset.act]; if (!f) return;
    haptic(el.classList.contains('wb') || el.classList.contains('wc') ? 'click' : 'tick');
    try { f(el.dataset.arg); } catch (x) { if (window.console) console.error(x); toast('That didn’t work. ' + (x && x.message ? x.message : '')); }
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
    else if (e.target.id === 'pq') { V.pq = e.target.value; V.pcap = 60; const l = $('#plist'); if (l) l.innerHTML = UI.peopleList(A); }
    else if (e.target.id === 'sq') { V.q = e.target.value; V.more = null; clearTimeout(searchWait); searchWait = setTimeout(() => { const l = $('#sres'); if (l) l.innerHTML = UI.searchResults(A); }, 250); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });

  // ---------- leaving and coming back ----------
  // What will happen to the people you follow while the app is closed. The town's dice are saved with it,
  // so running a copy forward shows exactly what catching up will find. Those moments become phone alerts.
  function planAlerts() {
    if (!window.Native || !Native.schedule) return;
    // The widget's data is always kept, so a widget added after leaving shows the town at once.
    // With no widget on the home screen yet, that is only the moment of leaving, unless alerts run the town ahead anyway.
    const w = !!Native.widget, still = w && widgets() === 0, r = A.plan(Date.now(), w, still);
    try { Native.schedule(JSON.stringify(r.alerts.concat(r.papers))); } catch (e) { /* older shell */ }
    if (w) try { Native.widget(JSON.stringify({ name: ST.T.name, until: Date.now() + (S.paused ? 365 * 86400000 : still && r.frames.length < 2 ? 12 * 3600000 : 3 * 86400000), frames: r.frames })); } catch (e) { /* older shell */ }
  }
  // How many Small Town widgets are on the home screen (none in older versions of the app).
  const widgets = () => { try { return window.Native && Native.widgetCount ? +Native.widgetCount() || 0 : 0; } catch (e) { return 0; } };
  // What the phone will be told if the app is closed at real time `t0`: alerts, the morning papers and the widget's moments.
  A.plan = (t0, frames, still) => ST.TIME.plan({ t0: t0, still: !!still, away: S.away, paused: S.paused, alerts: !!S.alerts, off: S.aoff || {}, quiet: S.quiet || ST.TIME.QUIET[0], paper: S.paper != null ? S.paper : null, frames: !!frames });
  // A tapped alert opens what it was about, once the town has caught up to it: 'e:<event>:<day>', 'p:<person>', 'paper:<first town day it covers>' or 'town'.
  function opened() {
    let o = ''; try { if (window.Native && Native.takeOpen) o = Native.takeOpen() || ''; } catch (e) { /* older shell */ }
    if (!o || !ST.T || V.busy) return;
    const x = o.split(':'), T = ST.T;
    if (x[0] === 'e') { const e = T.ei[+x[1]]; tab('town'); if (e && e.d === +x[2] && (e.d < T.day || e.h * 60 <= T.min + 60)) go('event', e.i); else toast('That hasn’t happened yet in ' + T.name + '.'); }
    else if (x[0] === 'p') { tab('town'); if (T.P[+x[1]]) go('person', +x[1]); }
    // The morning paper covers a real day, which can be many town days: open a range that holds all of it.
    else if (x[0] === 'paper') { const sp = x[1] && !isNaN(+x[1]) ? T.day - +x[1] : 6; V.pr = sp <= 0 ? 'day' : sp <= 6 ? 'week' : 'year'; tab('paper'); }
    else tab('town');
  }
  A.opened = () => opened();
  // The widget, when there is no town to show.
  function widgetClear() { try { if (window.Native && Native.widget) Native.widget('{"none":true}'); } catch (e) { /* older shell */ } }
  function leaving() {
    if (!ST.T || V.busy) return;
    if (LP.on) { LP.on = false; awake(false); }
    if (V.away && V.awayRead) { V.away = null; V.awayRead = false; }
    if (!V.away) S.seen = now();
    S.lastReal = Date.now(); saveSettings(); saveTown(); planAlerts();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leaving();
    else if (ST.T && !V.busy) { lastTick = Date.now(); clearAlerts(); catchUp(() => { wheelEl.dataset.key = ''; if (!talkGone()) draw(false); opened(); }); }
  });
  window.addEventListener('pagehide', leaving);
  window.addEventListener('resize', () => { themeKey = ''; applyTheme(); });
  setInterval(tick, 1000);
  // Saving the whole town takes a moment, so at the fast speeds it happens every two minutes instead of every 30 seconds.
  let lastSave = Date.now();
  setInterval(() => { if (unsaved && !document.hidden && Date.now() - lastSave >= (S.speed >= 1440 ? 120000 : 30000)) { lastSave = Date.now(); saveSettings(); saveTown(); } }, 10000);

  // ---------- start ----------
  applyTheme();
  clearAlerts();
  awake(false);
  const got = loadTown();
  if (got === 'ok') {
    syncClock(); if (ST.T.min == null) ST.T.min = 720; V.screen = 'town';
    if (S.saveFail) toast('The last time, the town couldn’t be saved. It is back where it was last saved.');
    catchUp(() => { draw(true); opened(); setTimeout(prepareFirst, 4000); });
  } else { V.brokenSave = got === 'broken'; clearAlerts(); widgetClear(); try { if (window.Native && Native.takeOpen) Native.takeOpen(); } catch (e) { /* older shell */ } draw(true); }
})();
