// Small Town: motion and feel (ST.FX). Buzzes, Roger's life on the page, page slides, the toast's Roger, the slide under
// a segmented control, typed speech bubbles, rolling digits, hats and a face that flies to the Today tab.
// Browser only: it is loaded after the screens and before app.js, and touches the page only inside functions app.js calls.
// It never rolls the town's dice and never reads the real clock to choose anything; timing uses performance.now.
(function (ST) {
  'use strict';
  const FX = ST.FX = {};
  let A = null;
  FX.init = (app) => { A = app; };
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.prototype.slice.call((el || document).querySelectorAll(s));
  const reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // Less motion: the switch in Settings, or the phone's own "remove animations".
  FX.calm = () => !!((A && A.S && A.S.calm) || (reduceMQ && reduceMQ.matches));
  const rogerOn = () => !(A && A.S && A.S.roger === false);
  const keyNum = (k) => { let h = 7; String(k).split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) % 100003; }); return h; };

  // ---------- buzzes (E38) ----------
  // The phone's own named feedback through Native.haptic; in a browser, short vibrations, and only after a first tap.
  const PAT = { tick: 6, seg: 8, click: 12, confirm: [14, 60, 22], reject: [22, 50, 22], heavy: 26, lift: 10, whoosh: 14 };
  FX.buzz = (k) => {
    if (A && A.S && A.S.buzz === false) return;
    k = PAT[k] ? k : 'tick';
    try { if (window.Native && Native.haptic) { Native.haptic(k); return; } } catch (e) { return; }
    try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(PAT[k]); } catch (e) { /* none */ }
  };
  // Which buzz a tap gets. Rows and plain links get none: only the tab bar, segments and chips, the main buttons, and
  // anything that names its own with data-buzz. Actions with a meaning of their own (follow) buzz themselves.
  const SELF = { follow: 1, tipok: 1, found: 1, namego: 1, deck: 1, unlock: 1, unseal: 1, jumpsheet: 1, tbuzz: 1 };
  FX.tapKind = (el) => {
    if (el.dataset.buzz) return el.dataset.buzz;
    if (SELF[el.dataset.act]) return null;
    const c = el.classList;
    if (c.contains('tb')) return 'tick';
    if (c.contains('chip') || (el.tagName === 'BUTTON' && el.parentNode && el.parentNode.classList && el.parentNode.classList.contains('seg'))) return 'seg';
    if ((c.contains('btn') && c.contains('primary')) || (c.contains('wide') && c.contains('solid'))) return 'click';
    return null;
  };

  // ---------- Roger: live rigs only where he moves (Today, the first screens, the toast); stills everywhere else ----------
  const rigs = {};
  function mountOn(host) {
    if (!window.Frog || !rogerOn()) return null;
    const key = host.dataset.frog, size = +host.dataset.size || 112, pose = host.dataset.pose || 'idle';
    host.innerHTML = '';
    let f = null;
    try { f = Frog.mount(host, { size: size, pose: pose, tap: false, bust: host.dataset.bust === '1', seed: ST.T ? ST.hash(ST.T.seed, keyNum(key)) * 1e9 : keyNum(key) }); } catch (e) { return null; }
    host._rig = f; host._pose = pose; rigs[key] = f;
    return f;
  }
  // Mount Roger where a screen asks for him, let go of rigs whose page has gone, and keep the pose up to date.
  FX.frogs = (root) => {
    if (!window.Frog) return;
    Frog.calm = FX.calm();
    Frog.count();
    $$('[data-frog]', root).forEach((host) => {
      const f = host._rig;
      if (f && f.alive) { const p = host.dataset.pose || 'idle'; if (host._pose !== p && !host._typing) { host._pose = p; f.pose(p); } return; }
      mountOn(host);
    });
    Object.keys(rigs).forEach((k) => { if (!rigs[k].alive) delete rigs[k]; });
  };
  FX.rig = (key) => (rigs[key] && rigs[key].alive ? rigs[key] : null);
  FX.react = (key, name) => { const f = FX.rig(key); if (f && name) try { f.react(name); } catch (e) { /* an unknown reaction */ } };

  // ---------- Roger's line types itself out (E18); a tap finishes it ----------
  const typed = {}, typing = {};
  function typeOut(el, key) {
    const full = el.dataset.line || el.textContent, bub = el.closest('.bub'), host = bub && bub.parentNode ? $('[data-frog]', bub.parentNode) : null;
    const done = () => { delete typing[key]; el.textContent = full; if (bub) bub.classList.add('ready'); typed[key] = full; if (host) { host._typing = false; const f = host._rig; if (f && f.alive) { host._pose = host.dataset.pose || 'idle'; f.pose(host._pose); } } };
    if (typed[key] === full || FX.calm() || !document.body.contains(el)) { done(); return; }
    if (bub) bub.classList.remove('ready');
    el.innerHTML = '<span class="on"></span><span class="rest"></span>';
    const on = el.firstChild, rest = el.lastChild; let i = 0; rest.textContent = full;
    const t = typing[key] = { stop: done, el: el };
    setTimeout(() => {
      if (typing[key] !== t) return;
      if (host) { host._typing = true; const f = host._rig; if (f && f.alive) f.pose('talk'); }
      (function step() {
        if (typing[key] !== t || !el.isConnected) { if (typing[key] === t) delete typing[key]; return; }
        i = Math.min(full.length, i + 2); on.textContent = full.slice(0, i); rest.textContent = full.slice(i);
        if (i < full.length) setTimeout(step, 22); else setTimeout(() => { if (typing[key] === t) done(); }, 150);
      })();
    }, 350);
  }
  FX.type = (root) => {
    $$('.bub .typed[data-line]', root).forEach((el) => {
      const bub = el.closest('.bub'), key = (bub && bub.dataset.keep) || 'bub';
      if (typing[key] && typing[key].el === el) return;
      if (el.dataset.typed === '1') return;
      el.dataset.typed = '1'; typeOut(el, key);
    });
  };
  // Finish a line being typed. Answers true if there was one.
  FX.finish = (key) => { const k = 'bub:' + key; if (typing[k]) { typing[k].stop(); return true; } return false; };

  // ---------- the slide under a segmented control ----------
  const segAt = {};
  FX.segs = (root) => {
    $$('.seg[data-seg]', root).forEach((s) => {
      const ind = $('.ind', s), b = $('button.on', s); if (!ind || !b || !b.offsetWidth) return;
      const name = s.dataset.seg, to = { x: b.offsetLeft, w: b.offsetWidth }, was = segAt[name];
      const put = (p) => { ind.style.width = p.w + 'px'; ind.style.transform = 'translateX(' + p.x + 'px)'; };
      ind.style.transition = 'none';
      if (was && (was.x !== to.x || was.w !== to.w) && !FX.calm() && s.isConnected) { put(was); void ind.offsetWidth; ind.style.transition = ''; requestAnimationFrame(() => put(to)); }
      else { put(to); void ind.offsetWidth; ind.style.transition = ''; }
      segAt[name] = to;
    });
  };

  // ---------- after every draw ----------
  FX.after = (root) => { FX.frogs(root); FX.type(root); FX.segs(root); FX.deck(root); FX.lazy(root); };
  // ---------- long lists drawn as you scroll (S1.3-C, Y84) ----------
  // A list's marker at its end (.lazysent, from ui-people.js): when it comes near the screen, the next 40 rows go in
  // before it, until none are left. One watcher at a time; a new draw replaces it.
  let lazyIO = null;
  FX.lazy = (root) => {
    if (lazyIO) { lazyIO.disconnect(); lazyIO = null; }
    const m = $('.lazysent', root || document); if (!m || typeof IntersectionObserver === 'undefined' || !ST.UI.lazyMore) return;
    lazyIO = new IntersectionObserver((en) => {
      if (!en.some((x) => x.isIntersecting) || !m.isConnected) return;
      const r = ST.UI.lazyMore(ST.APP, 40);
      m.insertAdjacentHTML('beforebegin', r.html);
      if (!r.more) { lazyIO.disconnect(); lazyIO = null; m.remove(); return; }
      // Still in view after the new rows (a tall screen): looked at again, which calls this once more.
      lazyIO.unobserve(m); lazyIO.observe(m);
    }, { root: m.closest('.scroll') || null, rootMargin: '400px 0px' });
    lazyIO.observe(m);
  };
  FX.rebind = (root) => FX.after(root || $('#screen'));

  // ---------- pages (E54): the old page stays under the new one while it slides in ----------
  // The copy is only a picture: ids outside drawings and every action are taken off it, and nothing in it can be tapped.
  function picture(el) {
    const c = el.cloneNode(true);
    c.removeAttribute('id');
    $$('[id]', c).forEach((x) => { if (!x.closest('svg')) x.removeAttribute('id'); });
    $$('[data-act]', c).forEach((x) => x.removeAttribute('data-act'));
    $$('[data-frog]', c).forEach((x) => { x.removeAttribute('data-frog'); x.removeAttribute('data-keep'); });
    $$('[data-keep]', c).forEach((x) => x.removeAttribute('data-keep'));
    $$('input, textarea, button', c).forEach((x) => { x.tabIndex = -1; });
    c.className = 'under-page'; c.setAttribute('aria-hidden', 'true'); c.inert = true;
    c.scrollTop = 0; c.style.top = -el.scrollTop + 'px';
    return c;
  }
  let pageTimer = 0;
  // kind: 'push' (a page slides in over the last one), 'back' (the page on top slides away), 'tab'. Call before drawing.
  FX.page = (kind, screenEl) => {
    const under = $('#under'); if (!under || !screenEl) return;
    clearTimeout(pageTimer); under.innerHTML = ''; under.className = '';
    screenEl.classList.remove('pg-in', 'pg-back', 'tab-in');
    FX.pending = kind;
    if (kind === 'push' || kind === 'back') {
      under.appendChild(picture(screenEl)); under.className = kind === 'back' ? 'over' : 'below';
      if (kind === 'back') under.firstChild.style.top = -screenEl.scrollTop + 'px';
      pageTimer = setTimeout(() => { under.innerHTML = ''; under.className = ''; }, FX.calm() ? 160 : 300);
    }
  };
  // Called once the new page is drawn: starts its slide.
  FX.landed = (screenEl) => {
    const k = FX.pending; FX.pending = null; if (!k) return;
    void screenEl.offsetWidth;
    screenEl.classList.add(k === 'push' ? 'pg-in' : k === 'back' ? 'pg-back' : 'tab-in');
    setTimeout(() => screenEl.classList.remove('pg-in', 'pg-back', 'tab-in'), 400);
  };

  // ---------- the toast's Roger ----------
  let toastRig = null;
  FX.toastFrog = (pose) => {
    const host = $('#toastfrog'); if (!host) return;
    FX.toastFrogOff();
    if (!rogerOn() || !window.Frog) return;
    host.hidden = false;
    try { toastRig = Frog.mount(host, { size: 46, pose: 'idle', tap: false, seed: 4242 }); if (pose) setTimeout(() => FX.reactToast(pose), 60); } catch (e) { toastRig = null; }
  };
  FX.reactToast = (pose) => { if (toastRig && toastRig.alive) try { toastRig.react(pose); } catch (e) { /* none */ } };
  FX.toastFrogOff = () => { const host = $('#toastfrog'); if (toastRig) { try { toastRig.destroy(); } catch (e) { /* gone */ } toastRig = null; } if (host) { host.innerHTML = ''; host.hidden = true; } };

  // ---------- rolling digits (E44): textContent stays the plain value ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  FX.roll = (el, text) => {
    if (!el) return; text = String(text); const old = el.textContent;
    if (old === text) return;
    if (FX.calm() || old.length !== text.length) { el.textContent = text; return; }
    let h = '';
    for (let i = 0; i < text.length; i++) { const a = old[i], b = text[i]; h += a !== b && /\d/.test(b) && /\d/.test(a) ? '<span class="rd"><span class="rdi" data-was="' + esc(a) + '">' + esc(b) + '</span></span>' : esc(b); }
    el.innerHTML = h;
  };

  // ---------- skipping ahead a day or a week (E40): the date flips, a sun and a moon cross ----------
  // FX.flip: new content flips down into place like a desk calendar (calm: it just changes).
  FX.flip = (el, html) => {
    if (!el || el.innerHTML === html) return;
    el.innerHTML = html;
    const t = $('.ftile', el) || el;
    if (!FX.calm() && t.animate) t.animate([{ transform: 'perspective(300px) rotateX(-80deg)', opacity: 0.2 }, { transform: 'perspective(300px) rotateX(8deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,0,0,1)' });
    FX.buzz('tick');
  };
  // FX.skipAt(hour, part): the dial turns with the town's hour (it may run past 24), the bar fills to part (0 to 1).
  // Calm: the sun and moon stay where they are until the end.
  FX.skipAt = (hour, part) => {
    const d = $('#sdial'), b = $('#sbar');
    if (d && (!FX.calm() || part >= 1) && ST.UI && ST.UI.skipAngle) d.style.transform = 'rotate(' + ST.UI.skipAngle(hour) + 'deg)';
    if (b) b.style.width = Math.round(Math.max(0, Math.min(1, part)) * 100) + '%';
  };

  // ---------- a face flies to the Today tab after a follow; hats for the first one ----------
  FX.flyFace = (id, from, done) => {
    const tab = $('#tabbar:not([hidden]) [data-arg="town"]');
    const fin = () => { if (done) done(); };
    if (FX.calm() || !from || !from.getBoundingClientRect || !ST.LOOK) { fin(); return; }
    // On a pushed page the tab bar is hidden: the face flies to where the Today tab sits, bottom left, and fades there.
    const a = from.getBoundingClientRect(), b = tab ? tab.getBoundingClientRect() : { left: window.innerWidth / 10 - 20, top: window.innerHeight - 56, width: 40 }; if (!a.width) { fin(); return; }
    const chip = document.createElement('div'); chip.className = 'flyface'; chip.style.left = (a.left + a.width / 2 - 20) + 'px'; chip.style.top = (a.top + a.height / 2 - 20) + 'px';
    chip.innerHTML = ST.LOOK.face(ST.P(id), 40, { ring: false }); document.body.appendChild(chip);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + 14 - (a.top + a.height / 2), ex = -(a.left + a.width / 2) + 36;
    const an = chip.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(' + (ex * 0.55) + 'px,-36px) scale(1.15)', offset: 0.25 },
      { transform: 'translate(' + ex + 'px,' + (dy * 0.45) + 'px) scale(.9)', offset: 0.6 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: tab ? 0.3 : 0 }], { duration: 760, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
    an.onfinish = () => { chip.remove(); const ps = tab ? $('.pillspace', tab) : null; if (ps) ps.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 340 }); FX.buzz('tick'); fin(); };
  };
  const HAT = '<svg viewBox="0 0 26 26"><ellipse cx="13" cy="20" rx="11.5" ry="3.4" fill="#f2b540"/><path d="M6.5 19.5V8c0-1.5 3-2.5 6.5-2.5s6.5 1 6.5 2.5v11.5c0 1-3 1.8-6.5 1.8s-6.5-.8-6.5-1.8Z" fill="#f2b540"/><path d="M6.5 15c0 1 3 1.8 6.5 1.8s6.5-.8 6.5-1.8v3c0 1-3 1.8-6.5 1.8s-6.5-.8-6.5-1.8Z" fill="#ff6f5e"/><ellipse cx="13" cy="8" rx="6.5" ry="2.2" fill="#ffd27a"/></svg>';
  FX.hats = () => {
    if (FX.calm()) return;
    const box = document.createElement('div'); box.className = 'hats'; document.body.appendChild(box);
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('div'); s.className = 'hat'; s.innerHTML = HAT; box.appendChild(s);
      const x = ST.hash(i, 3) * W, dx = (ST.hash(i, 5) - 0.5) * 120, r = (ST.hash(i, 9) - 0.5) * 540, d = 700 + ST.hash(i, 11) * 300, sc = 0.7 + ST.hash(i, 13) * 0.6;
      s.style.left = x + 'px';
      // Bright all the way down; they fade only at the very end, below most of the card.
      s.animate([{ transform: 'translate(0,0) rotate(0) scale(' + sc + ')', opacity: 1 }, { transform: 'translate(' + (dx * 0.85) + 'px,' + (H * 0.8) + 'px) rotate(' + (r * 0.85) + 'deg) scale(' + sc + ')', opacity: 1, offset: 0.85 }, { transform: 'translate(' + dx + 'px,' + (H * 0.95) + 'px) rotate(' + r + 'deg) scale(' + sc + ')', opacity: 0 }], { duration: d, delay: ST.hash(i, 17) * 200, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
    }
    setTimeout(() => box.remove(), 1500);
  };
  // ---------- the town builds itself while its past is written (E39) ----------
  // The skyline on the writing screen is drawn again from the real town as the years go by: new roofs rise and more
  // windows light. o.all: every window on at once, at the end.
  FX.skyline = (T, o) => {
    const host = $('#fsky'); if (!host || !ST.UI || !ST.UI.skyline) return;
    const svg0 = $('svg', host), was = svg0 ? +svg0.getAttribute('data-houses') || 0 : 0;
    host.innerHTML = ST.UI.skyline(T, Object.assign({ id: 'f' }, o || {}));
    if (!FX.calm()) $$('.house', host).forEach((g) => { if (+g.getAttribute('data-h') >= was) g.classList.add('rise'); });
    host.classList.toggle('alllit', !!(o && o.all));
  };

  // ---------- Meet the town: cards you pick up and throw (E42), Roger leaning after them (E9) ----------
  // app.js decides where the deck is and draws it (A.deckStep), so a tap never waits for an animation. The card that
  // left is kept as a picture and flies off over the new deck; the cards behind move up into place.
  // The same cards carry Catch up (mode 'catch', E43): there a swipe either way or up is simply the next card, and the
  // last card (the finish line) stays put.
  const stackEl = () => $('#screen .deck .stack') || $('#screen .cdeck .stack');
  const isCatch = (st) => !!(st && st.parentNode && st.parentNode.classList.contains('cdeck'));
  const stepper = (st) => (!A ? null : isCatch(st) ? A.catchStep : A.deckStep);
  const topCard = (st) => (st ? $('.pcard[data-d="0"]:not(.flying)', st) : null);
  const depth = (el, d, anim) => {
    el.style.transition = anim ? 'transform 320ms var(--ease-spring-snappy), opacity 200ms' : 'none';
    el.style.transform = d ? 'translateY(' + d * 12 + 'px) scale(' + (1 - d * 0.05) + ')' : 'none';
    el.style.opacity = d > 2 ? '0' : d === 2 ? '.55' : '1';
  };
  const put = (el, s) => { el.style.transform = 'translate(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px) rotate(' + s.r.toFixed(2) + 'deg)' + (s.lift ? ' scale(1.02)' : ''); };
  const lean = (dx) => { const f = FX.rig(isCatch(stackEl()) ? 'catch' : 'deck'); if (f && f.lean) try { f.lean(FX.calm() ? 0 : dx); } catch (e) { /* an older Roger */ } };
  // A card is shortened only when it really does not fit, a step at a time: the quote to one line, then no quote,
  // shorter Right now and fewer traits, then the family faces go and lines shorten, then no traits; only then does
  // the secret fold to one line, and as a last resort the end fades out. The face keeps its size on every card.
  const FITS = ['fit1', 'fit2', 'fit3', 'fit4', 'fit5', 'fit6', 'fit7'];
  function fit(el) {
    const body = $('.pc-body', el); if (!body) return;
    if (el.classList.contains('ccard')) { fitCatch(el, body); return; }
    el.classList.remove.apply(el.classList, FITS);
    const over = () => body.scrollHeight > body.clientHeight + 1, on = [];
    FITS.some((c) => { if (!over()) return true; el.classList.add(c); on.push(c); return false; });
    // Then give back whatever still fits (traits first), so a card is never trimmed more than it has to be.
    for (let i = on.length - 2; i >= 0; i--) { el.classList.remove(on[i]); if (over()) el.classList.add(on[i]); }
  }
  // A Catch up card: a group shows as many whole rows as fit and says how many more ("And 3 more.", always in view);
  // a single story shortens What led here, then drops it, then shortens its text, then drops the faces (the full story
  // has them), then keeps one line of text; the finish line drops its big tick.
  // Only then does the end fade out.
  const CFITS = ['cf1', 'cf2', 'cf3', 'cf4', 'cf5'];
  function fitCatch(el, body) {
    el.classList.remove.apply(el.classList, CFITS.concat(['over']));
    const over = () => body.scrollHeight > body.clientHeight + 1;
    const rows = $$('.cmain .list > .erow', el), more = $('.cmore', el), tot = more ? +more.dataset.n || rows.length : rows.length;
    // With no room for even one row (large text, a small phone) a group shows its head and "And 2 more." A group that
    // names everyone in it (deaths, babies, weddings) then needs no "more" line at all.
    const named = !!$('.names', el);
    const show = (n) => { rows.forEach((r, i) => r.classList.toggle('cut', i >= n)); if (more) { more.hidden = tot - n <= 0 || (n === 0 && named); more.textContent = 'And ' + (tot - n) + ' more.'; } };
    let n = rows.length; show(n);
    while (n > 0 && over()) show(--n);
    CFITS.some((c) => { if (!over()) return true; el.classList.add(c); return false; });
    if (over()) el.classList.add('over');
  }
  FX.deckFit = (root) => $$('.pcard:not(.flying)', root || document).forEach(fit);
  // One spring per axis, worked out frame by frame.
  function animateTo(el, s, target, k, c, done, W, H) {
    let last = performance.now();
    (function f(t) {
      // Closed (S1.3-C): no more frames; the card goes straight to where it was going.
      if (document.hidden) { Object.assign(s, { x: target.x, y: target.y, r: target.r, vx: 0, vy: 0, vr: 0 }); put(el, s); if (done) done(); return; }
      const dt = Math.min(0.032, Math.max(0, (t - last) / 1000)); last = t;
      ['x', 'y', 'r'].forEach((a) => { const F = -k * (s[a] - target[a]) - c * (s['v' + a] || 0); s['v' + a] = (s['v' + a] || 0) + F * dt; s[a] += s['v' + a] * dt; });
      put(el, s);
      const rest = Math.abs(s.x - target.x) < 0.5 && Math.abs(s.y - target.y) < 0.5 && Math.abs(s.vx) < 5 && Math.abs(s.vy) < 5;
      const gone = target.out && (Math.abs(s.x) > W * 1.25 || s.y < -H * 1.1);
      if (rest || gone || !el.isConnected) { if (done) done(); return; }
      requestAnimationFrame(f);
    })(last);
  }
  // The card behind rises as the top one is pushed away.
  const peek = (st, p) => { const b = $('.pcard[data-d="1"]', st); if (!b) return; b.style.transition = 'none'; b.style.transform = 'translateY(' + 12 * (1 - p) + 'px) scale(' + (0.95 + 0.05 * p) + ')'; };
  const peekBack = (st) => { const b = $('.pcard[data-d="1"]', st); if (b) depth(b, 1, true); };
  // Pushed up, the Following stamp and the Follow button fill in.
  function arm(el, k) {
    const stp = $('.stamp', el), fb = $('#screen .dfollow'); if (!fb) return;
    if (!stp || stp.classList.contains('on') || k <= 0) { if (stp) { stp.style.opacity = ''; stp.style.transform = ''; } fb.style.removeProperty('--arm'); fb.classList.remove('arming'); return; }
    stp.style.opacity = k; stp.style.transform = 'scale(' + (0.8 + 0.2 * k) + ')'; fb.style.setProperty('--arm', k.toFixed(2)); fb.classList.add('arming');
  }
  function bindCard(el, st) {
    el._bound = true;
    // A card that is dragged is never held to flag it (tools.js leaves anything under data-drag alone).
    el.setAttribute('data-drag', '');
    const s = { x: 0, y: 0, r: 0, vx: 0, vy: 0 }; let drag = null;
    const liftOn = () => { if (s.lift) return; s.lift = true; el.classList.add('lift'); el.style.transition = 'none'; put(el, s); FX.buzz('lift'); };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || !el.isConnected || el.classList.contains('flying')) return;
      drag = { x0: e.clientX, y0: e.clientY, hist: [], past: false, moved: false, id: e.pointerId, W: st.offsetWidth || 360, H: st.offsetHeight || 500 };
      // Picked up at once, unless the finger is on a button in the card (the secret, Full page): that may be a tap.
      if (!e.target.closest('button')) liftOn();
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      if (!drag.moved) { drag.moved = true; liftOn(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* none */ } }
      const W = drag.W, H = drag.H, T = H * 0.16, uy = dy >= 0 ? dy * 0.35 : dy > -T ? dy : -T + (dy + T) * 0.35;
      s.x = dx; s.y = uy; s.r = FX.calm() ? 0 : Math.max(-8, Math.min(8, dx / W * 10)); put(el, s);
      drag.hist.push({ t: performance.now(), x: dx, y: dy }); if (drag.hist.length > 6) drag.hist.shift();
      const side = Math.abs(dx) > W * 0.28, up = dy < -T && Math.abs(dy) > Math.abs(dx);
      if ((side || up) !== drag.past) { drag.past = side || up; if (drag.past) FX.buzz('seg'); }
      peek(st, Math.min(1, Math.max(Math.abs(dx) / (W * 0.28), -dy / T)));
      arm(el, Math.abs(dy) > Math.abs(dx) && dy < 0 ? Math.min(1, -dy / T) : 0);
      lean(dx);
    });
    const end = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null; arm(el, 0); lean(0);
      s.lift = false; el.classList.remove('lift');
      if (!d.moved) { el.style.transform = ''; return; } // a tap: the button under the finger does the rest
      const h = d.hist; let vx = 0, vy = 0;
      if (h.length > 1) { const a = h[0], b = h[h.length - 1], dt = Math.max(1, b.t - a.t); vx = (b.x - a.x) / dt; vy = (b.y - a.y) / dt; }
      if (Math.abs(s.x) > d.W * 0.28 || (Math.abs(vx) > 0.6 && Math.abs(vx) > Math.abs(vy))) FX.deckNext({ dir: s.x + vx > 0 ? 1 : -1, s: s, vx: vx * 1000, vy: vy * 1000 });
      else if (s.y < -d.H * 0.16 || vy < -0.6) { if (A && A.deckFollow && !isCatch(st)) A.deckFollow(true); FX.deckNext({ up: true, s: s, vx: vx * 1000, vy: Math.min(-800, vy * 1000) }); }
      else { s.vx = vx * 1000; s.vy = vy * 1000; animateTo(el, s, { x: 0, y: 0, r: 0 }, 420, 30, () => { el.style.transform = ''; }, d.W, d.H); peekBack(st); }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  // On to the next card: the deck moves on at once, and the old card flies off over it.
  FX.deckNext = (o) => {
    o = o || {}; const st = stackEl(), el = topCard(st), W = st ? st.offsetWidth || 360 : 360, H = st ? st.offsetHeight || 500 : 500, step = stepper(st);
    if (!step || !step(1)) { if (el && el.style.transform) animateTo(el, o.s || { x: 0, y: 0, r: 0 }, { x: 0, y: 0, r: 0 }, 420, 30, () => { el.style.transform = ''; }, W, H); return; }
    lean(0); FX.buzz('whoosh');
    const st2 = stackEl(); if (!st2) return; // the end of the deck
    if (el) {
      el.classList.add('flying'); el.classList.remove('lift'); el.removeAttribute('data-d'); el.setAttribute('aria-hidden', 'true'); el.inert = true;
      $$('[data-act]', el).forEach((x) => x.removeAttribute('data-act'));
      el.style.zIndex = '30'; el.style.pointerEvents = 'none'; st2.appendChild(el);
      const bye = () => { if (el.isConnected) el.remove(); };
      setTimeout(bye, 1600);
      if (FX.calm()) { el.style.transition = 'opacity 120ms linear'; void el.offsetWidth; el.style.opacity = '0'; setTimeout(bye, 140); }
      else {
        const s = o.s || { x: 0, y: 0, r: 0 }, dir = o.dir || 1; s.lift = false;
        s.vx = o.vx || dir * 1600; s.vy = o.vy || 0; if (!o.up) s.vx = dir * Math.max(1400, Math.abs(s.vx)); if (!o.up && Math.abs(s.vy) < 60) s.vy = -120;
        el.style.transition = 'none'; put(el, s);
        animateTo(el, s, { x: o.up ? s.x : dir * W * 1.6, y: o.up ? -H * 1.4 : s.y + s.vy * 0.25, r: o.up ? 0 : dir * 16, out: true }, 90, 8, bye, W, H);
      }
    }
    if (FX.calm()) { FX.buzz('tick'); return; }
    $$('.pcard:not(.flying)', st2).forEach((c) => { const d = +c.dataset.d || 0; depth(c, d + 1, false); void c.offsetWidth; depth(c, d, true); });
    setTimeout(() => { const t = topCard(stackEl()); if (t) t.style.transition = ''; FX.buzz('tick'); }, 320);
  };
  // Back one card: it comes back in from the left. At the first card, the button shakes.
  FX.deckPrev = () => {
    const step = stepper(stackEl());
    if (!step || !step(-1)) {
      const b = $('#screen .dctrl [data-arg="prev"]'); if (b && !FX.calm()) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      FX.buzz('reject'); return;
    }
    FX.buzz('tick');
    const st = stackEl(); if (!st || FX.calm()) return;
    $$('.pcard', st).forEach((c) => { const d = +c.dataset.d || 0; if (d) { depth(c, d - 1, false); void c.offsetWidth; depth(c, d, true); } });
    const el = topCard(st); if (!el) return;
    const s = { x: -(st.offsetWidth || 360) * 1.3, y: -40, r: -10, vx: 0, vy: 0 }; el.style.transition = 'none'; put(el, s);
    animateTo(el, s, { x: 0, y: 0, r: 0 }, 260, 24, () => { el.style.transform = ''; }, st.offsetWidth || 360, st.offsetHeight || 500);
  };
  // After a jump: the new top card settles in.
  FX.deckJumped = () => { const el = topCard(stackEl()); if (el && !FX.calm() && el.animate) el.animate([{ opacity: 0, transform: 'translateY(20px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' }); };
  // Follow from the deck: the button pops and Roger cheers.
  FX.deckFollowed = (on) => {
    const b = $('#screen .dfollow'); if (b && on && !FX.calm()) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    FX.react('deck', on ? 'cheer' : 'nod');
  };
  // A goal on the bar reached (E41): the bar glows, the count flashes gold, Roger tips his hat and cheers, hats fall.
  FX.deckCheer = () => {
    const tr = $('#screen .dtrack'), ct = $('#screen .dcount');
    if (tr) { tr.classList.add('glow'); setTimeout(() => tr.classList.remove('glow'), 1800); }
    if (ct) { ct.classList.remove('flash'); void ct.offsetWidth; ct.classList.add('flash'); }
    FX.react('deck', 'hattip'); setTimeout(() => FX.react('deck', 'cheer'), 800);
    FX.hats(); FX.buzz('confirm');
  };
  // After every draw: fit the cards, make the top one movable, and let Roger's line pop in when it changes.
  let lastSaid = null;
  FX.deck = () => {
    const st = stackEl(); if (!st) { lastSaid = null; return; }
    FX.deckFit(st);
    const top = topCard(st); if (top && !top._bound && !top.classList.contains('cfin')) bindCard(top, st);
    const ln = $('#screen .deck .dline') || $('#screen .cdeck .dline'); if (!ln) return;
    const t = ln.textContent; if (t === lastSaid) return;
    const first = lastSaid === null; lastSaid = t;
    if (!first && !FX.calm()) { ln.classList.remove('on'); void ln.offsetWidth; ln.classList.add('on'); }
  };
})(window.ST = window.ST || {});
