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
  const SELF = { follow: 1, tipok: 1 };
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
    try { f = Frog.mount(host, { size: size, pose: pose, tap: false, seed: ST.T ? ST.hash(ST.T.seed, keyNum(key)) * 1e9 : keyNum(key) }); } catch (e) { return null; }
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
  FX.after = (root) => { FX.frogs(root); FX.type(root); FX.segs(root); };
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
    for (let i = 0; i < text.length; i++) { const a = old[i], b = text[i]; h += a !== b && /\d/.test(b) && /\d/.test(a) ? '<span class="rd" data-was="' + esc(a) + '">' + esc(b) + '</span>' : esc(b); }
    el.innerHTML = h;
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
      s.animate([{ transform: 'translate(0,0) rotate(0) scale(' + sc + ')', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + (H * 0.75) + 'px) rotate(' + r + 'deg) scale(' + sc + ')', opacity: 0 }], { duration: d, delay: ST.hash(i, 17) * 200, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
    }
    setTimeout(() => box.remove(), 1400);
  };
})(window.ST = window.ST || {});
