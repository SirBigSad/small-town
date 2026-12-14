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
  const LIVE = { town: 1, map: 1, place: 1, people: 1 };

  const app = $('#app');
  app.innerHTML = '<div id="pattern" class="pattern" aria-hidden="true"></div><main id="screen" class="scroll"></main><nav id="wheel" aria-label="Sections"></nav><div id="sheet" hidden></div>';
  const screenEl = $('#screen'), wheelEl = $('#wheel'), sheetEl = $('#sheet'), toastEl = $('#toast');

  // ---------- saving ----------
  const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
  let unsaved = false;
  function saveTown() {
    if (!ST.T || V.busy) return; unsaved = false;
    const str = ST.pack();
    try { if (window.Native && Native.save) { Native.save(str); return; } } catch (e) { /* older shell */ }
    try { localStorage.setItem(TKEY, str); } catch (e) { /* too big for this browser's storage */ }
  }
  function loadTown() {
    let str = null;
    try { if (window.Native && Native.load) str = Native.load(); } catch (e) { /* older shell */ }
    if (!str) { try { str = localStorage.getItem(TKEY); } catch (e) { /* none */ } }
    if (!str) return false;
    try { ST.unpack(str); return !!ST.T.P; } catch (e) { return false; }
  }
  const haptic = (k) => { try { if (window.Native && Native.haptic) Native.haptic(k || 'tick'); } catch (e) { /* none */ } };

  // ---------- colors: the month in town sets them ----------
  let themeKey = '';
  function applyTheme() {
    const d = ST.T ? new Date(Date.UTC(2000, ST.ymd(ST.T.day).m, 15)) : new Date();
    const t = S.theme.auto ? PAL.THEMES[ST.T ? d.getUTCMonth() : new Date().getMonth()] : PAL.themeFor(S.theme, new Date());
    document.body.classList.toggle('lefty', !!S.left);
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
  let lastDraw = 0;
  function draw(fresh) {
    const keep = fresh ? 0 : screenEl.scrollTop, mw = $('#mapwrap'), mscroll = mw && !fresh ? [mw.scrollLeft, mw.scrollTop] : V.mapScroll;
    const fn = UI[V.screen] || UI.town;
    let html; try { html = fn(A); } catch (e) { html = '<div class="note">Something went wrong drawing this screen. ' + esc(String(e && e.message || e)) + '</div><button type="button" class="wide" data-act="back">Back</button>'; if (window.console) console.error(e); }
    screenEl.className = 'scroll s-' + V.screen + (MAIN[V.screen] ? ' haswheel' : '') + (fresh ? '' : ' still');
    screenEl.innerHTML = html; screenEl.scrollTop = keep;
    if (V.screen === 'map') { const w = $('#mapwrap'), z = V.mz || 1; if (mscroll && !V.mapReset) { w.scrollLeft = mscroll[0]; w.scrollTop = mscroll[1]; } else { w.scrollLeft = 380 * z - window.innerWidth / 2; w.scrollTop = (400 + 150) * z - window.innerHeight / 2; V.mapReset = 0; } }
    drawWheel(); applyTheme(); lastDraw = Date.now();
  }
  function go(screen, arg) {
    const mw = $('#mapwrap'); if (mw) V.mapScroll = [mw.scrollLeft, mw.scrollTop];
    V.stack.push({ screen: V.screen, arg: V.arg, tab: V.tab, talk: V.talk, scroll: screenEl.scrollTop });
    if (V.stack.length > 40) V.stack.shift();
    V.screen = screen; V.arg = arg; if (screen === 'person') V.tab = 'now';
    closeSheet(); draw(true);
  }
  function tab(name) { const mw = $('#mapwrap'); if (mw) V.mapScroll = [mw.scrollLeft, mw.scrollTop]; V.stack = []; V.screen = name; V.arg = null; closeSheet(); draw(true); }
  function back() {
    if (!sheetEl.hidden) { closeSheet(); return true; }
    const s = V.stack.pop();
    if (!s) { if (V.screen !== 'town' && ST.T && V.screen !== 'welcome' && V.screen !== 'founding') { tab('town'); return true; } return false; }
    V.screen = s.screen; V.arg = s.arg; V.tab = s.tab; V.talk = s.talk; draw(true); screenEl.scrollTop = s.scroll; return true;
  }
  ST.back = () => (back() ? 'true' : 'false');
  function openSheet(html) { sheetEl.innerHTML = '<div class="scrim" data-act="closesheet"></div><div class="sbody"><div class="grab"></div>' + html + '</div>'; sheetEl.hidden = false; }
  function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; }

  // ---------- time ----------
  let lastTick = Date.now();
  function advance(mins) {
    const T = ST.T, h0 = Math.floor(T.min / 60); let m = T.min + mins, days = 0;
    while (m >= 1440 && days < 45) { m -= 1440; ST.stepDay(); days++; }
    T.min = Math.min(m, 1439.9);
    if (days || Math.floor(T.min / 60) !== h0) { unsaved = true; return true; }
    return false;
  }
  function tick() {
    const t = Date.now(), gap = t - lastTick, dt = Math.min(5, gap / 1000); lastTick = t;
    if (!ST.T || V.busy || document.hidden) return;
    // The phone put the app to sleep without telling it: make up the time the same way as coming back.
    if (gap > 30000) { S.seen = now(); catchUp(() => { wheelEl.dataset.key = ''; draw(false); }); return; }
    S.lastReal = t;
    if (S.paused) return;
    const changed = advance(dt * S.speed / 60);
    const c = $('#clock');
    if (c && V.screen === 'town') { const n = now(), d = ST.ymd(n.day); c.textContent = ST.DOW[d.dow] + ' · ' + ST.MON[d.m] + ' ' + d.d + ', ' + d.y + ' · ' + ST.clock(n.hour, n.min); }
    else if (c && V.screen === 'map') { const n = now(); c.textContent = 'Map · ' + ST.clock(n.hour, n.min) + ' · ' + ST.wxNow(n).text; }
    const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (changed && sheetEl.hidden && !typing && (LIVE[V.screen] || (V.screen === 'person' && V.tab === 'now')) && t - lastDraw > 2500) draw(false);
  }
  // The town kept going while the app was closed.
  function catchUp(done) {
    const T = ST.T, gap = S.lastReal ? (Date.now() - S.lastReal) / 1000 : 0;
    const from = S.seen || now();
    let mins = S.paused ? 0 : Math.min(gap / 60 * S.away, 1440 * 365 * 3);
    if (mins < 2) { V.away = null; done(); return; }
    const finish = () => { const to = now(), hrs = Math.round((to.day - from.day) * 24 + to.hour - from.hour); V.away = hrs >= 2 ? { from: from, to: to, hrs: hrs } : null; S.lastReal = Date.now(); lastTick = Date.now(); unsaved = true; done(); };
    if (mins < 1440 * 40) { let left = mins; while (left > 0) { advance(Math.min(left, 1440 * 40)); left -= 1440 * 40; } finish(); return; }
    V.busy = true; V.screen = 'founding'; V.fname = 'Catching up with ' + T.name; V.fline = 'The town kept going while you were away.'; draw(true);
    const total = mins; let left = mins;
    (function step() {
      const t0 = Date.now();
      while (left > 0 && Date.now() - t0 < 30) { const m = Math.min(left, 1440); let x = T.min + m; if (x >= 1440) { x -= 1440; ST.stepDay(); } T.min = x; left -= m; }
      const y = $('#fyear'), b = $('#fbar'); if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((1 - left / total) * 100) + '%';
      if (left > 0) setTimeout(step, 0); else { V.busy = false; V.screen = 'town'; finish(); }
    })();
  }
  // Found a town. With a seed and a start day, the same town comes out again exactly as it first was.
  function found(name, seed, realStart) {
    const d = new Date(), start0 = realStart != null ? realStart : ST.realDay(d.getFullYear(), d.getMonth(), d.getDate());
    V.busy = true; V.screen = 'founding'; V.fname = name; V.fline = 'The first families are arriving.'; V.stack = []; V.talk = null; closeSheet(); draw(true);
    const T = ST.newTown(seed != null ? seed : (Date.now() % 2147483647) | 0, start0, name), start = T.start;
    ST.coarse = true; const first = T.day, total = start - 1 - first; let shown = 0;
    (function step() {
      const t0 = Date.now();
      while (T.day < start - 1 && Date.now() - t0 < 40) ST.stepDay();
      const y = $('#fyear'), b = $('#fbar'), l = $('#fline');
      if (y) y.textContent = ST.ymd(T.day).y; if (b) b.style.width = Math.round((T.day - first) / total * 100) + '%';
      for (let i = T.E.length - 1; i >= 0 && T.E[i].i > shown; i--) { if (T.E[i].m >= 4) { shown = T.E[i].i; if (l) l.textContent = ST.year(T.E[i].d) + ' · ' + ST.text(T.E[i]); break; } }
      if (T.day < start - 1) { setTimeout(step, 0); return; }
      ST.coarse = false; ST.stepDay(); T.min = d.getHours() * 60 + d.getMinutes();
      V.busy = false; S.lastReal = Date.now(); S.seen = null; V.away = null; lastTick = Date.now();
      saveSettings(); saveTown(); haptic('heavy'); tab('town');
      toast('Welcome to ' + T.name + '. ' + T.live.length + ' people live here.');
    })();
  }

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

  // ---------- taps ----------
  const ACT = {
    wheel: (a) => { if (V.screen === a && a !== 'catch') { screenEl.scrollTo({ top: 0, behavior: 'smooth' }); return; } if (a === 'catch') V.range = V.away ? 'visit' : 'week'; tab(a); },
    go: (a) => (MAIN[a] ? tab(a) : go(a, null)),
    back: () => back(),
    person: (a) => go('person', +a),
    place: (a) => { if (V.screen === 'map' && sheetEl.hidden) openSheet(UI.placeSheet(A, ST.T.L[+a])); else go('place', +a); },
    place2: (a) => go('place', +a),
    guide: (a) => { S.read = S.read || {}; S.read[a] = 1; S.tour = 1; saveSettings(); go('guide', +a); },
    guide2: (a) => { if (+a >= 0) { S.read = S.read || {}; S.read[a] = 1; saveSettings(); } V.arg = +a >= 0 ? +a : null; draw(true); },
    tour: (a) => { S.tour = 1; saveSettings(); if (a === 'yes') go('guide'); else draw(false); },
    group: (a) => go('group', +a), case: (a) => go('case', +a), diary: (a) => go('diary', +a),
    reset: () => { const T = ST.T, n = esc(T.name); openSheet('<h2>Reset the town</h2><p class="ctext">All three of these replace the town you have now. There is no undo.</p>'
      + '<button type="button" class="arow" data-act="reset2" data-arg="rewind"><span class="pb"><span class="pn">Rewind ' + n + '</span><span class="sub1">Back to the day you first arrived. Same people, same sixty years of history. Everything since is undone.</span></span></button>'
      + '<button type="button" class="arow" data-act="reset2" data-arg="fresh"><span class="pb"><span class="pn">' + n + ', with a different past</span><span class="sub1">Keeps the name. New families, new history, starting today.</span></span></button>'
      + '<button type="button" class="arow" data-act="newtown2"><span class="pb"><span class="pn">A different town</span><span class="sub1">Pick a new name and found it from nothing.</span></span></button>'
      + '<button type="button" class="wide" data-act="closesheet">Keep things as they are</button>'); },
    reset2: (a) => { const T = ST.T, name = T.name; closeSheet(); if (a === 'rewind') found(name, T.seed, T.start - (T.off || 0)); else found(name); },
    tie: (a) => { const x = String(a).split(':'); openSheet(UI.tieSheet(A, ST.P(+x[0]), ST.P(+x[1]))); },
    today: () => { V.range = 'day'; tab('catch'); },
    alerts: () => { S.alerts = !S.alerts; saveSettings(); if (S.alerts) { try { if (window.Native && Native.askNotif) Native.askNotif(); else toast('Alerts only work in the installed app.'); } catch (e) { /* none */ } } draw(false); },
    alertson: () => { S.alerts = true; saveSettings(); closeSheet(); try { if (window.Native && Native.askNotif) Native.askNotif(); } catch (e) { /* none */ } toast('Alerts are on.'); },
    alertsoff: () => { S.alerts = false; saveSettings(); closeSheet(); }, event: (a) => go('event', +a), hh: (a) => go('hh', +a), family: (a) => go('family', a), year: (a) => go('year', +a),
    tab: (a) => { V.tab = a; draw(false); screenEl.scrollTop = Math.min(screenEl.scrollTop, 150); },
    follow: (a) => { const T = ST.T, i = T.follow.indexOf(+a); if (i >= 0) T.follow.splice(i, 1); else { T.follow.unshift(+a); toast('Following ' + ST.P(+a).fn + '. More of the small moments get kept.'); } unsaved = true; haptic('click'); draw(false); if (i < 0 && S.alerts == null && window.Native && Native.schedule) openSheet('<h2>Want alerts?</h2><p class="ctext">Get a notification when something big happens to ' + esc(ST.P(+a).fn) + ' or anyone else you follow, even with the app closed.</p><button type="button" class="wide solid" data-act="alertson">Turn on alerts</button><button type="button" class="wide" data-act="alertsoff">Not now</button>'); },
    speed: () => openSheet('<h2>How fast time moves</h2>' + SPEEDS.map((s) => '<button type="button" class="arow' + (S.speed === s[0] && !S.paused ? ' on' : '') + '" data-act="setspeed" data-arg="' + s[0] + '"><span class="pb"><span class="pn">' + s[1] + '</span><span class="sub1">' + s[3] + '</span></span></button>').join('') + '<button type="button" class="wide' + (S.paused ? ' solid' : '') + '" data-act="pause">' + (S.paused ? 'Paused. Tap to start time again' : 'Pause time') + '</button>'),
    setspeed: (a) => { S.speed = +a; S.paused = false; saveSettings(); closeSheet(); draw(false); },
    pause: () => { S.paused = !S.paused; saveSettings(); closeSheet(); draw(false); },
    setaway: (a) => { S.away = +a; saveSettings(); draw(false); },
    themeauto: () => { S.theme.auto = !S.theme.auto; if (!S.theme.auto && !S.theme.month) S.theme.month = ST.ymd(ST.T.day).m + 1; saveSettings(); themeKey = ''; draw(false); },
    month: (a) => { S.theme.month = +a; saveSettings(); themeKey = ''; draw(false); },
    lefty: () => { S.left = !S.left; saveSettings(); draw(false); },
    rename: () => { const v = ($('#tname').value || '').trim(); if (v.length < 2) { toast('Give the town a name first.'); return; } ST.T.name = v; unsaved = true; saveTown(); toast('The town is now called ' + v + '.'); draw(false); },
    sharepaper: () => { const n = now(), evs = ST.news(n.day - 7, n.day, n, 2).slice(0, 10); const text = 'The ' + ST.T.name.split(' ')[0] + ' Ledger, ' + ST.dateStr(n.day) + '\n\n' + (evs.length ? evs.map((e) => '• ' + ST.text(e)).join('\n') : 'A quiet week.'); try { if (window.Native && Native.share) Native.share(text); else if (navigator.share) navigator.share({ text: text }); else toast('Sharing isn’t available here.'); } catch (e) { toast('Sharing isn’t available here.'); } },
    newtown: () => openSheet('<h2>Start a new town?</h2><p class="ctext">' + esc(ST.T.name) + ' and everyone in it will be gone for good. This can’t be undone.</p><button type="button" class="wide danger" data-act="newtown2">Yes, start over</button><button type="button" class="wide" data-act="closesheet">Keep ' + esc(ST.T.name) + '</button>'),
    newtown2: () => { closeSheet(); ST.T = null; try { if (window.Native && Native.save) Native.save(''); } catch (e) { /* none */ } try { localStorage.removeItem(TKEY); } catch (e) { /* none */ } V.stack = []; V.screen = 'welcome'; V.away = null; themeKey = ''; draw(true); },
    found: () => { const v = ($('#tname').value || '').trim() || 'Harlow Creek'; haptic('click'); found(v); },
    closesheet: () => closeSheet(),
    awaydone: () => { V.away = null; S.seen = now(); saveSettings(); wheelEl.dataset.key = ''; draw(false); },
    range: (a) => { V.range = a; draw(false); },
    pf: (a) => { V.pf = a; V.pcap = 60; draw(false); }, ps: (a) => { V.ps = a; draw(false); }, pmore: () => { V.pcap = (V.pcap || 60) + 80; draw(false); },
    mf: (a) => { V.mf = a; draw(false); },
    mz: () => { const w = $('#mapwrap'), z0 = V.mz || 1, z1 = z0 < 1 ? 1 : Math.min(1, window.innerWidth / (ST.T.mapW || 760)); const cx = (w.scrollLeft + window.innerWidth / 2) / z0, cy = (w.scrollTop + window.innerHeight / 2) / z0; V.mz = z1; draw(false); const w2 = $('#mapwrap'); w2.scrollLeft = cx * z1 - window.innerWidth / 2; w2.scrollTop = cy * z1 - window.innerHeight / 2; },
    pr: (a) => { V.pr = a; draw(false); screenEl.scrollTop = 0; }, pr2: (a) => { V.pr = a; tab('paper'); },
    listen: (a) => listenTo(ST.P(+a)),
    listenpl: (a) => { const pr = pairAt(+a, 0); if (!pr) { toast('Nobody is talking here right now.'); return; } V.talk = { a: pr[0].id, b: pr[1].id, pl: +a, n: 0, skip: 0 }; go('talk'); },
    talknext: (a) => { const t = V.talk; if (!t) return; if (a === 'same') t.n++; else { t.skip = (t.skip || 0) + 1; const pr = pairAt(t.pl, t.skip * 7); if (pr) { t.a = pr[0].id; t.b = pr[1].id; t.n = t.skip * 3; } else { toast('Nobody else is here.'); return; } } draw(true); }
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el || V.busy) return;
    const f = ACT[el.dataset.act]; if (!f) return;
    haptic(el.classList.contains('wb') || el.classList.contains('wc') ? 'click' : 'tick');
    try { f(el.dataset.arg); } catch (x) { if (window.console) console.error(x); toast('That didn’t work. ' + (x && x.message ? x.message : '')); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'pq') { V.pq = e.target.value; V.pcap = 60; const l = $('#plist'); if (l) l.innerHTML = UI.peopleList(A); }
    else if (e.target.id === 'sq') { V.q = e.target.value; const l = $('#sres'); if (l) l.innerHTML = UI.searchResults(A); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });

  // ---------- leaving and coming back ----------
  // What will happen to the people you follow while the app is closed. The town's dice are saved with it,
  // so running a copy forward shows exactly what catching up will find. Those moments become phone alerts.
  function planAlerts() {
    if (!window.Native || !Native.schedule) return;
    const out = [];
    if (S.alerts && !S.paused && ST.T.follow) {
      const real = ST.T, realC = ST.C, t0 = Date.now();
      try {
        const T = ST.unpack(ST.pack()), day0 = T.day, min0 = T.min || 0, fol = T.follow, days = Math.min(21, Math.ceil(3 * S.away));
        const take = (e) => {
          const mine = e.w.filter((id) => fol.indexOf(id) >= 0);
          if (!(mine.length && e.m >= 2) && e.m < 4) return;
          const mins = (e.d - day0) * 1440 + e.h * 60 - min0; if (mins <= 1) return;
          let at = t0 + mins / S.away * 60000; if (at - t0 > 3 * 86400000) return;
          const d = new Date(at); if (d.getHours() >= 22 || d.getHours() < 7) { if (d.getHours() >= 22) d.setDate(d.getDate() + 1); d.setHours(7, 30, 0, 0); at = d.getTime(); }
          out.push({ at: at, title: mine.length ? ST.full(ST.P(mine[0])) : T.name, text: ST.text(e) });
        };
        T.E.forEach((e) => { if (e.d === day0) take(e); });
        for (let i = 0; i < days; i++) { ST.stepDay(); const d = T.day; for (let j = T.E.length - 1; j >= 0 && T.E[j].d === d; j--) take(T.E[j]); }
      } catch (e) { /* no alerts this time */ }
      ST.T = real; ST.C = realC;
    }
    out.sort((a, b) => a.at - b.at);
    try { Native.schedule(JSON.stringify(out.slice(0, 10))); } catch (e) { /* older shell */ }
  }
  function leaving() { if (!ST.T || V.busy) return; S.seen = now(); S.lastReal = Date.now(); saveSettings(); saveTown(); planAlerts(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leaving();
    else if (ST.T && !V.busy) { lastTick = Date.now(); try { if (window.Native && Native.schedule) Native.schedule('[]'); } catch (e) { /* none */ } catchUp(() => { wheelEl.dataset.key = ''; draw(false); }); }
  });
  window.addEventListener('pagehide', leaving);
  window.addEventListener('resize', () => { themeKey = ''; applyTheme(); });
  setInterval(tick, 1000);
  setInterval(() => { if (unsaved && !document.hidden) { saveSettings(); saveTown(); } }, 30000);

  // ---------- start ----------
  applyTheme();
  if (loadTown()) { if (ST.T.min == null) ST.T.min = 720; V.screen = 'town'; catchUp(() => draw(true)); } else draw(true);
})();
