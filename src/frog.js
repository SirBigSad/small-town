/*
  Roger: the Small Town frog (ST.Frog, also window.Frog). Copied from the redesign's shared/frog.js and extended.
  One inline SVG, driven by springs in a single requestAnimationFrame loop. No dependencies, no network, no filters.
  Display only: Roger never rolls the town's dice. His own small variety comes from a seeded mulberry32
  (pass seed: ST.hash(T.seed, key) * 1e9).

  Live rig (browser only, mounted only through ST.FX; keep at most 3 alive):
    var f = Frog.mount(el, { size: 112, pose: 'idle', seed: n });
    f.pose('wave');   // idle wave talk megaphone point think surprised cheer sleep sad peek squint blush shh tiphat
    f.pose('point', { dir: 'left' });
    f.say('Five things made the paper.', 3000);
    f.look(x, y); f.react('hattip'); f.lean(dx); f.destroy();
    Options: size, pose, dir ('left'|'right'), seed, follow (eyes follow the pointer), tap (default true), onTap(fn),
    haptic(fn), bust (head and shoulders only), label.
  Still picture (works in node too, no rig, no animation): Frog.still('peek', 28, { dir, bust, key }) returns HTML.
  Frog.calm = true: poses snap, bubbles show at once, idle is a blink only, no hops.
  Frog.count(): live rigs on the page (detached ones are cleaned up first).
*/
(function (root) {
  'use strict';

  var VB_X = -20, VB_Y = -10, VB_W = 280, VB_H = 310;
  var GROUND = 290, CX = 120;
  var UP = 7; // the body, head and arms sit this much lower than the original rig: shorter, sturdier legs
  var SH_L = { x: 95, y: 194 }, SH_R = { x: 145, y: 194 };
  var EYE_L = { x: 64, y: 74 }, EYE_R = { x: 176, y: 74 }, ER = 25.5;
  var SVGNS = 'http://www.w3.org/2000/svg';

  var reduceMQ = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var API = null;
  function reduced() { return !!((API && API.calm) || (reduceMQ && reduceMQ.matches)); }

  // ---------- small helpers ----------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function f1(n) { return Math.round(n * 10) / 10; }
  function rng(seed) { // mulberry32: deterministic variety, never the town dice
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- styles (injected once) ----------
  var CSS = [
    '.frog{position:relative;display:inline-block;vertical-align:bottom;-webkit-tap-highlight-color:transparent;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
    '.frog>svg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible}',
    '.frog.is-tap>svg{cursor:pointer}',
    '.frog.is-peek{overflow:hidden}',
    '.frog .fz text{font-family:inherit;font-weight:800;fill:#e7c47f;opacity:0;stroke:#2a1f08;stroke-width:3px;paint-order:stroke}',
    '.frog.is-sleep .fz text{animation:frogZ 3s cubic-bezier(.3,.1,.4,1) infinite}',
    '.frog.is-sleep .fz text:nth-child(2){animation-delay:1s}',
    '.frog.is-sleep .fz text:nth-child(3){animation-delay:2s}',
    '@keyframes frogZ{0%{opacity:0;transform:translate(0,0) scale(.6)}20%{opacity:.9}100%{opacity:0;transform:translate(26px,-38px) scale(1.25)}}',
    '.frog-bubble{position:absolute;z-index:20;box-sizing:border-box;max-width:240px;width:max-content;padding:9px 13px 10px;border-radius:16px;background:#fffdf7;color:#1f2a1c;',
    'font:600 14px/1.38 var(--f-ui,system-ui,sans-serif);letter-spacing:-.005em;text-align:left;white-space:normal;',
    'box-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 6px 18px -6px rgba(25,40,20,.35),0 1px 3px rgba(25,40,20,.18);',
    'opacity:0;transform:translateY(6px) scale(.86);transform-origin:var(--tx,50%) 100%;pointer-events:none;',
    'transition:opacity .18s ease,transform .42s cubic-bezier(.3,1.6,.5,1)}',
    '.frog-bubble.on{opacity:1;transform:none}',
    '.frog-bubble.side-r{transform-origin:0 50%}.frog-bubble.side-l{transform-origin:100% 50%}',
    '.frog-bubble i{position:absolute;width:12px;height:12px;background:inherit;border-radius:2px;transform:rotate(45deg);left:var(--tx,50%);margin-left:-6px;bottom:-5px}',
    '.frog-bubble.side-r i{left:-5px;bottom:auto;top:50%;margin:-6px 0 0}',
    '.frog-bubble.side-l i{left:auto;right:-5px;bottom:auto;top:50%;margin:-6px 0 0}',
    '.frog-bubble b{font-weight:inherit}.frog-bubble .rest{color:transparent}',
    '.frog.still.is-sleep .fz text{opacity:.85;animation:none}',
    '.calm .frog-bubble{transition:opacity .12s linear;transform:none}.calm .frog.is-sleep .fz text{animation:none;opacity:.8}',
    '@media (prefers-reduced-motion:reduce){.frog-bubble{transition:opacity .15s linear;transform:none}.frog.is-sleep .fz text{animation:none;opacity:.8}}'
  ].join('');
  var cssDone = false;
  function injectCSS() {
    if (cssDone || typeof document === 'undefined') return;
    cssDone = true;
    var st = document.createElement('style');
    st.setAttribute('data-frog', '');
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------- shared pointer ----------
  var pointer = { x: 0, y: 0, t: -1e9 };
  var listening = false;
  function listen() {
    if (listening || typeof document === 'undefined') return;
    listening = true;
    var h = function (e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.t = now(); };
    document.addEventListener('pointermove', h, { passive: true });
    document.addEventListener('pointerdown', h, { passive: true });
  }
  function now() { return (root.performance && performance.now) ? performance.now() : 0; }

  // ---------- the drawing ----------
  function svgMarkup(P) {
    var u = function (n) { return 'url(#' + P + n + ')'; };
    return '' +
'<defs>' +
  '<radialGradient id="' + P + 'sk" cx=".36" cy=".28" r=".9" fx=".3" fy=".2">' +
    '<stop offset="0" stop-color="#a3cd84"/><stop offset=".45" stop-color="#83b866"/><stop offset=".85" stop-color="#6b9f52"/><stop offset="1" stop-color="#5d8f47"/></radialGradient>' +
  '<radialGradient id="' + P + 'rim" cx=".42" cy=".36" r=".66" fx=".36" fy=".28">' +
    '<stop offset=".62" stop-color="#2f5a1c" stop-opacity="0"/><stop offset="1" stop-color="#2f5a1c" stop-opacity=".32"/></radialGradient>' +
  '<radialGradient id="' + P + 'sp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="' + P + 'be" cx=".45" cy=".32" r=".75"><stop offset="0" stop-color="#e0eab0"/><stop offset=".55" stop-color="#c6d98f"/><stop offset="1" stop-color="#a6c271"/></radialGradient>' +
  '<radialGradient id="' + P + 'ch" cx=".5" cy=".1" r=".95"><stop offset="0" stop-color="#d6e6a4"/><stop offset=".6" stop-color="#bad183"/><stop offset="1" stop-color="#98b866"/></radialGradient>' +
  '<radialGradient id="' + P + 'ew" cx=".42" cy=".36" r=".7"><stop offset="0" stop-color="#fffef8"/><stop offset=".65" stop-color="#f4eedb"/><stop offset="1" stop-color="#d6ccb0"/></radialGradient>' +
  '<radialGradient id="' + P + 'pu" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#6b4a33"/><stop offset=".6" stop-color="#3b281b"/><stop offset="1" stop-color="#22160e"/></radialGradient>' +
  '<linearGradient id="' + P + 'ht" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#d4952b"/><stop offset=".32" stop-color="#f3c757"/><stop offset=".62" stop-color="#e9b23a"/><stop offset="1" stop-color="#c98a26"/></linearGradient>' +
  '<linearGradient id="' + P + 'hb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#efbd4c"/><stop offset="1" stop-color="#cf9029"/></linearGradient>' +
  '<linearGradient id="' + P + 'bd" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#c9473a"/><stop offset=".4" stop-color="#ef6f5b"/><stop offset="1" stop-color="#c24237"/></linearGradient>' +
  '<radialGradient id="' + P + 'bw" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f58a72"/><stop offset=".6" stop-color="#dd5844"/><stop offset="1" stop-color="#b9402f"/></radialGradient>' +
  '<radialGradient id="' + P + 'tg" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#f08a7b"/><stop offset="1" stop-color="#cf5b50"/></radialGradient>' +
  '<radialGradient id="' + P + 'sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#26301a" stop-opacity=".3"/><stop offset=".6" stop-color="#26301a" stop-opacity=".12"/><stop offset="1" stop-color="#26301a" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="' + P + 'mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eee8dc"/><stop offset="1" stop-color="#cfc6b5"/></linearGradient>' +
  '<linearGradient id="' + P + 'cb" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#c98d58"/><stop offset="1" stop-color="#9a6337"/></linearGradient>' +
  '<radialGradient id="' + P + 'lid" gradientUnits="userSpaceOnUse" cx="-7" cy="-20" r="44">' +
    '<stop offset="0" stop-color="#aed392"/><stop offset=".45" stop-color="#82b766"/><stop offset="1" stop-color="#5d9049"/></radialGradient>' +
  '<clipPath id="' + P + 'mc"><path class="mclip"/></clipPath>' +
  '<clipPath id="' + P + 'ec"><circle r="' + (ER + 0.4) + '"/></clipPath>' +
  '<clipPath id="' + P + 'cap"><rect x="-40" y="-40" width="80" height="34"/></clipPath>' +
'</defs>' +
'<ellipse class="shadow" cx="' + CX + '" cy="' + (GROUND + 1) + '" rx="64" ry="8" fill="' + u('sh') + '"/>' +
'<g class="whole">' +
  // legs and feet
  '<g class="legs">' +
    '<path class="leg legL" fill="none" stroke="#679a4f" stroke-width="19" stroke-linecap="round"/>' +
    '<path class="leg legR" fill="none" stroke="#679a4f" stroke-width="19" stroke-linecap="round"/>' +
    '<path class="legHi legHiL" fill="none" stroke="#93c477" stroke-width="5" stroke-linecap="round" opacity=".28"/>' +
    '<path class="legHi legHiR" fill="none" stroke="#93c477" stroke-width="5" stroke-linecap="round" opacity=".28"/>' +
    '<g class="footL">' + footMarkup() + '</g>' +
    '<g class="footR">' + footMarkup() + '</g>' +
  '</g>' +
  '<g class="upper" transform="translate(0 ' + UP + ')">' +
  // body
  '<g class="body">' +
    '<path d="M120 164C145 164 156 182 156 207C156 232 142 244 120 244C98 244 84 232 84 207C84 182 95 164 120 164Z" fill="' + u('sk') + '"/>' +
    '<path d="M120 164C145 164 156 182 156 207C156 232 142 244 120 244C98 244 84 232 84 207C84 182 95 164 120 164Z" fill="' + u('rim') + '"/>' +
    '<path d="M87 216C89 234 102 242 120 242C138 242 151 234 153 216" fill="none" stroke="#e4ffb8" stroke-width="2" stroke-linecap="round" opacity=".22"/>' +
    '<ellipse class="belly" cx="120" cy="215" rx="23" ry="25" fill="' + u('be') + '"/>' +
  '</g>' +
  // head
  '<g class="head">' +
    '<g class="bulbs">' +
      '<circle class="bulbL" cx="' + EYE_L.x + '" cy="' + EYE_L.y + '" r="32" fill="' + u('sk') + '"/>' +
      '<circle class="bulbR" cx="' + EYE_R.x + '" cy="' + EYE_R.y + '" r="32" fill="' + u('sk') + '"/>' +
    '</g>' +
    '<path class="skull" d="M120 73C177 73 216 82 222 112C228 151 187 182 120 182C53 182 12 151 18 112C24 82 63 73 120 73Z" fill="' + u('sk') + '"/>' +
    '<path d="M120 73C177 73 216 82 222 112C228 151 187 182 120 182C53 182 12 151 18 112C24 82 63 73 120 73Z" fill="' + u('rim') + '"/>' +
    '<ellipse cx="74" cy="100" rx="40" ry="15" fill="' + u('sp') + '" opacity=".55" transform="rotate(-10 74 100)"/>' +
    '<path d="M21 126C30 160 70 180 120 180C170 180 210 160 219 126" fill="none" stroke="#e4ffb8" stroke-width="2.4" stroke-linecap="round" opacity=".28"/>' +
    '<g class="face">' +
      '<g class="chin"><path d="M48 127C78 137 162 137 192 127C195 160 164 179 120 179C76 179 45 160 48 127Z" fill="' + u('ch') + '"/></g>' +
      '<ellipse cx="44" cy="114" rx="12" ry="7.5" fill="#ffa88f" opacity=".42"/>' +
      '<ellipse cx="196" cy="114" rx="12" ry="7.5" fill="#ffa88f" opacity=".42"/>' +
      '<g class="blush" opacity="0" fill="#ff8a7a"><ellipse cx="46" cy="116" rx="17" ry="10"/><ellipse cx="194" cy="116" rx="17" ry="10"/></g>' +
      '<g fill="#5b8c45" opacity=".45"><circle cx="32" cy="101" r="1.6"/><circle cx="38" cy="97" r="1.3"/><circle cx="208" cy="101" r="1.6"/><circle cx="202" cy="97" r="1.3"/></g>' +
      '<g class="nose" fill="#4f7a3b" opacity=".75"><ellipse cx="112" cy="103" rx="2.4" ry="1.7"/><ellipse cx="128" cy="103" rx="2.4" ry="1.7"/></g>' +
      '<g class="mouth">' +
        '<path class="mfill" fill="#561b18"/>' +
        '<g clip-path="url(#' + P + 'mc)">' +
          '<path class="teeth" fill="#f7efe1"/>' +
          '<ellipse class="tongue" fill="' + u('tg') + '"/>' +
        '</g>' +
        '<path class="mline" fill="none" stroke="#4a7436" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</g>' +
      '<g class="glasses" opacity="0"><g transform="translate(0 -5)">' +
        '<g fill="rgba(255,255,255,.2)" stroke="#5e4128" stroke-width="2.2"><circle cx="134" cy="109" r="11.5"/><circle cx="162" cy="111" r="11.5"/></g>' +
        '<path d="M145.5 109Q148 105.5 150.5 110M122.5 106L114 101M173.5 112L182 108" fill="none" stroke="#5e4128" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M127 103Q131 100 135 101M155 105Q159 102 163 103" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>' +
      '</g></g>' +
    '</g>' +
    '<g class="hat">' +
      '<ellipse cx="0" cy="-1" rx="36" ry="8" fill="#e0a533"/>' +
      '<path d="M-23 -2L-25.5 -47Q0 -52 25.5 -47L23 -2Q0 3 -23 -2Z" fill="' + u('ht') + '"/>' +
      '<ellipse cx="0" cy="-47.5" rx="25.5" ry="5.6" fill="#f6d77f"/>' +
      '<path d="M-23.7 -13Q0 -8.5 23.7 -13L23.1 -3Q0 2.5 -23.1 -3Z" fill="' + u('bd') + '"/>' +
      '<path d="M-36.5 -2.5C-38 7 -18 11.5 0 11.5C18 11.5 38 7 36.5 -2.5C32 4 -32 4 -36.5 -2.5Z" fill="' + u('hb') + '"/>' +
    '</g>' +
    '<g class="eyes">' + eyeMarkup(P, 'L') + eyeMarkup(P, 'R') + '</g>' +
  '</g>' +
  // bow tie (in front of head's lower edge)
  '<g class="bow"><g transform="translate(0 7) translate(120 179) scale(1.15) translate(-120 -179)">' +
    '<path d="M120 178C113 171 103 168 100 172C98 176 98 182 100 186C103 190 113 186 120 180Z" fill="' + u('bw') + '"/>' +
    '<path d="M120 178C127 171 137 168 140 172C142 176 142 182 140 186C137 190 127 186 120 180Z" fill="' + u('bw') + '"/>' +
    '<path d="M104 175.5Q110 176 114 178.5M136 175.5Q130 176 126 178.5" stroke="#b03a2c" stroke-width="1.1" fill="none" opacity=".6" stroke-linecap="round"/>' +
    '<rect x="115.5" y="173.5" width="9" height="11" rx="3.6" fill="#e2604b"/>' +
    '<rect x="116.8" y="175" width="3" height="4" rx="1.5" fill="#fff" opacity=".35"/>' +
  '</g></g>' +
  armMarkup(P, 'L') + armMarkup(P, 'R') +
  '</g>' +
'</g>' +
'<g class="fx">' +
  '<g class="fz"><text x="172" y="50" font-size="56">z</text><text x="198" y="14" font-size="72">z</text><text x="232" y="-30" font-size="90">Z</text></g>' +
  '<g class="fs" opacity="0" stroke="#3a3328" stroke-width="3" stroke-linecap="round"><path d="M148 -6L144 10"/><path d="M162 -2L154 12"/></g>' +
'</g>';
  }

  function footMarkup() {
    // right foot, origin at ankle: a chunky webbed paddle with three short toes ending in round pads
    // (the reference's clay feet read as feet even at 60px; thin toes read as rake tines)
    var tips = [[10, 22], [25, 25], [38, 18]];
    var s = '<path d="M-5 5C-6 15 1 22 10 22Q17 27 25 25Q33 23 38 18C42 8 26 -1 -5 5Z" fill="#8fbf72"/>';
    s += '<path d="M-3 7C5 6 19 7 33 13" fill="none" stroke="#b7d79a" stroke-width="3" stroke-linecap="round" opacity=".55"/>';
    var toes = '';
    for (var j = 0; j < tips.length; j++) toes += 'M3 9Q' + f1(tips[j][0] * .5 + 2) + ' ' + f1(tips[j][1] * .5 + 6) + ' ' + tips[j][0] + ' ' + tips[j][1];
    s += '<path d="' + toes + '" fill="none" stroke="#679a4f" stroke-width="10" stroke-linecap="round"/>';
    for (var k = 0; k < tips.length; k++) s += '<circle cx="' + tips[k][0] + '" cy="' + tips[k][1] + '" r="6.9" fill="#6fa456"/><circle cx="' + (tips[k][0] - 1.4) + '" cy="' + (tips[k][1] - 2) + '" r="2.3" fill="#bcdca2" opacity=".8"/>';
    s += '<ellipse cx="2" cy="7" rx="10.5" ry="8" fill="#679a4f"/><ellipse cx="0" cy="4.5" rx="5" ry="2.6" fill="#a2cb86" opacity=".5"/>';
    return s;
  }

  function eyeMarkup(P, side) {
    return '<g class="eye eye' + side + '">' +
      (side === 'R' ? '<g clip-path="url(#' + P + 'cap)"><circle r="32" fill="url(#' + P + 'sk)"/></g>' : '') +
      '<circle r="' + (ER + 1.6) + '" fill="#5d8f47" opacity=".22"/><circle r="' + ER + '" fill="url(#' + P + 'ew)"/>' +
      '<g class="pupil">' +
        '<circle class="pball" r="14.5" fill="url(#' + P + 'pu)"/>' +
        '<circle cx="4.6" cy="-4.8" r="3.9" fill="#fff"/>' +
        '<circle cx="-3.6" cy="4.4" r="1.6" fill="#fff" opacity=".75"/>' +
      '</g>' +
      '<g clip-path="url(#' + P + 'ec)">' +
        '<path class="lidU" fill="url(#' + P + 'lid)"/>' +
        '<path class="lidD" fill="url(#' + P + 'lid)"/>' +
      '</g>' +
      '<path class="lash" fill="none" stroke="#4c7438" stroke-width="2.2" stroke-linecap="round"/>' +
    '</g>';
  }

  function armMarkup(P, side) {
    var prop = '';
    if (side === 'R') {
      prop = '<g class="meg" opacity="0">' +
        '<path d="M2 -16L2 4" stroke="#d24a3a" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M-20 -30L40 -54Q50 -30 42 -6L-20 -20Z" fill="url(#' + P + 'mg)"/>' +
        '<path d="M2 -38.5L16 -44L18 -12L2 -15.5Z" fill="#e2604b"/>' +
        '<path d="M-14 -29L30 -47" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>' +
        '<ellipse cx="44" cy="-30" rx="7" ry="24.5" fill="#e2604b"/>' +
        '<ellipse cx="45.2" cy="-30" rx="4.6" ry="20" fill="#f6efe2"/>' +
        '<ellipse cx="46" cy="-30" rx="2.6" ry="8" fill="#e2604b"/>' +
        '<rect x="-26" y="-31.5" width="9" height="13" rx="3.5" fill="#cfc6b5"/>' +
      '</g>' +
      '<g class="board" opacity="0">' +
        '<g transform="rotate(12) translate(-8 4)">' +
          '<rect x="-30" y="-50" width="44" height="60" rx="4.5" fill="url(#' + P + 'cb)"/>' +
          '<rect x="-25.5" y="-41" width="35" height="46" rx="2" fill="#fbf6ea"/>' +
          '<path class="scrib" d="M-21 -31H4M-21 -24H1M-21 -17H5M-21 -10H-2M-21 -3H3" stroke="#a6a092" stroke-width="1.8" stroke-linecap="round"/>' +
          '<rect x="-16" y="-54" width="18" height="8" rx="2.5" fill="#b9bdc2"/>' +
          '<rect x="-10" y="-58" width="6" height="7" rx="3" fill="none" stroke="#9aa0a6" stroke-width="2"/>' +
        '</g>' +
      '</g>';
    } else {
      prop = '<g class="pencil" opacity="0">' +
        '<g transform="rotate(-40)">' +
          '<rect x="-3" y="-26" width="6" height="26" rx="1.2" fill="#f2b443"/>' +
          '<rect x="-3" y="-30" width="6" height="5" rx="2" fill="#e78a83"/>' +
          '<path d="M-3 0L0 7L3 0Z" fill="#e9d2b0"/><path d="M-1.1 4.4L0 7L1.1 4.4Z" fill="#3a3328"/>' +
        '</g>' +
      '</g>';
    }
    return '<g class="arm arm' + side + '">' +
      '<path class="aBase" fill="none" stroke="#679a4f" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path class="aHi" fill="none" stroke="#a6cf8a" stroke-width="3.2" stroke-linecap="round" opacity=".55"/>' +
      prop +
      '<g class="hand">' +
        '<g class="h-open"><path d="M0 2L-8.5 10.5M0 2L-3 14M0 2L3 14M0 2L8.5 10.5" stroke="#6a9d52" stroke-width="4.4" stroke-linecap="round"/>' +
          '<circle cx="-8.9" cy="11" r="2.9" fill="#74a95b"/><circle cx="-3.1" cy="14.6" r="2.9" fill="#74a95b"/><circle cx="3.1" cy="14.6" r="2.9" fill="#74a95b"/><circle cx="8.9" cy="11" r="2.9" fill="#74a95b"/></g>' +
        '<g class="h-point" style="display:none"><path d="M0 2L0 19" stroke="#6a9d52" stroke-width="4.6" stroke-linecap="round"/><circle cx="0" cy="19.4" r="3" fill="#74a95b"/>' +
          '<circle cx="-4.4" cy="7" r="3.6" fill="#679a4f"/><circle cx="4.6" cy="6.4" r="3.4" fill="#679a4f"/></g>' +
        '<g class="h-rest" style="display:none"><path d="M0 2L-5 12.5M0 2L-1.2 14.5M0 2L3.6 13.5" stroke="#6a9d52" stroke-width="4.4" stroke-linecap="round"/>' +
          '<circle cx="-5.3" cy="13" r="2.8" fill="#74a95b"/><circle cx="-1.3" cy="15" r="2.8" fill="#74a95b"/><circle cx="3.8" cy="14" r="2.8" fill="#74a95b"/></g>' +
        '<g class="h-grip" style="display:none"><circle cx="-4.8" cy="6" r="3.7" fill="#689c50"/><circle cx="0" cy="7.4" r="3.7" fill="#689c50"/><circle cx="4.8" cy="6" r="3.7" fill="#689c50"/></g>' +
        '<circle r="7" fill="#72a759"/><circle cx="-2" cy="-2.2" r="2.8" fill="#acd391" opacity=".6"/>' +
      '</g>' +
    '</g>';
  }

  // ---------- springs ----------
  // [stiffness, damping ratio]
  var SPR = {
    bx: [220, .55], by: [240, .5], sq: [420, .28], lean: [120, .7], flip: [150, .82],
    hx: [160, .6], hy: [180, .55], hr: [130, .55], fx: [150, .72],
    px: [320, .85], py: [320, .85],
    eoL: [520, .95], eoR: [520, .95], hap: [300, .85], tilt: [220, .8], es: [260, .45], ps: [260, .7],
    mo: [520, .82], sm: [220, .8], mw: [220, .72], arch: [220, .8],
    hatX: [140, .38], hatY: [150, .34], hatR: [120, .36],
    lx: [170, .62], ly: [170, .62], rx: [170, .62], ry: [170, .62], lb: [170, .7], rb: [170, .7],
    meg: [260, .55], board: [260, .55], pencil: [260, .55], glass: [260, .7],
    ft: [150, .6], th: [130, .7], fs: [260, .6], bl: [180, .8]
  };

  var BASE = {
    bx: 0, by: 0, sq: 1, lean: 0, flip: 1,
    hx: 0, hy: 0, hr: 0, fx: 0,
    px: 0, py: 0, eoL: 1, eoR: 1, hap: 0, tilt: 0, es: 1, ps: 1,
    mo: 0, sm: .4, mw: .84, arch: 0,
    hatX: 0, hatY: 0, hatR: 0,
    lx: 76, ly: 234, rx: 164, ry: 234, lb: .16, rb: .16,
    meg: 0, board: 0, pencil: 0, glass: 0,
    ft: 0, th: 0, fs: 0, bl: 0
  };

  // Each pose: t = target overrides, hands = hand shapes, follow = eyes follow pointer,
  // mod(T, t, f) = procedural motion added to targets every frame.
  var POSES = {
    idle: { t: {}, follow: true },
    wave: {
      t: { rx: 214, ry: 94, rb: .45, sm: 1, mo: 0, mw: .9, hr: -3, fx: 2, lean: -2 },
      hands: { R: 'open' }, follow: true,
      mod: function (T, t) { var w = Math.sin(t * 9.5); T.rx += w * 12; T.ry += Math.abs(w) * -4; T.hr += w * 1.2; }
    },
    talk: {
      t: { sm: .55, lx: 74, ly: 214, lb: .3 }, follow: true,
      mod: function (T, t) {
        T.mo = .1 + .5 * Math.abs(Math.sin(t * 12.5)) * (.6 + .4 * Math.sin(t * 3.3));
        T.lx += Math.sin(t * 2.6) * 6; T.ly += Math.sin(t * 2.6 + 1) * 6; T.hr += Math.sin(t * 1.9) * 2;
      }
    },
    megaphone: {
      t: { fx: 7, hr: 5, hx: 2, lean: -3, sm: -.8, mo: 1, mw: .7, arch: .5, es: 1.06, ps: .85, rx: 200, ry: 158, rb: .32, meg: 1, px: -.3, py: -.5, lx: 66, ly: 230, lb: .35 },
      hands: { R: 'grip', L: 'fist' },
      mod: function (T, t) {
        var p = (Math.sin(t * 7) + 1) / 2;
        T.mo = .75 + .25 * p; T.hy += -p * 1.5; T.lx += Math.sin(t * 7) * 4; T.ly += Math.sin(t * 7) * -4;
      }
    },
    point: {
      t: { fx: 6, hr: -5, lean: 4, sm: 1, mo: .62, mw: 1.12, arch: -.1, rx: 220, ry: 160, rb: .08, lx: 89, ly: 214, lb: .55, eoL: .15, hap: 1, px: .8, py: .1 },
      hands: { R: 'point', L: 'fist' },
      mod: function (T, t) { var g = Math.abs(Math.sin(t * 8)); T.hy += -g * 1.6; T.mo += g * .08; T.rx += Math.sin(t * 4) * 1.5; }
    },
    // think: writing on the clipboard. A friendly, concentrating face (eyes down at the page, a small
    // content smile, now and then a pleased look up); the cross squint is its own short reaction below.
    think: {
      t: { fx: 3, hr: 5, hy: 2, sm: .3, mo: 0, mw: .66, eoL: .8, eoR: .8, tilt: 0, px: .45, py: .8,
           rx: 160, ry: 220, rb: .45, lx: 134, ly: 206, lb: .5, board: 1, pencil: 1, glass: 1, lean: -2 },
      hands: { R: 'grip', L: 'grip' },
      mod: function (T, t) {
        var s = Math.sin(t * 15), w = Math.sin(t * 2.1);
        T.lx += s * 2.6 + w * 3; T.ly += Math.cos(t * 7.5) * 1.6 + (w > 0 ? 0 : 2);
        T.px += Math.sin(t * 2.1) * .12;
        if ((t % 7) > 5.9) { T.py = -.2; T.px = .1; T.sm = .75; T.eoL = T.eoR = .95; T.hy -= 2; }
      }
    },
    squint: {
      t: { fx: 3, hr: 6, hy: 2, sm: -.4, mo: 0, mw: .6, eoL: .3, eoR: .5, tilt: 12, px: .3, py: .2, lx: 82, ly: 240, rx: 158, ry: 240 },
      follow: false
    },
    surprised: {
      t: { by: -38, hy: -3, es: 1.12, ps: .72, mo: 1, mw: .6, arch: .8, sm: -1.1, lx: 14, ly: 98, rx: 226, ry: 98, lb: .42, rb: .42,
           hatY: -34, hatR: -20, hatX: -6, ft: 38, fs: 1, px: 0, py: -.25 },
      hands: { R: 'open', L: 'open' }
    },
    cheer: {
      t: { sm: 1, mo: .78, mw: 1.08, lx: 18, ly: 92, rx: 222, ry: 92, lb: .42, rb: .42, es: 1.04 }, hands: { R: 'open', L: 'open' }, follow: true,
      mod: function (T, t) {
        var c = t * 2.2 % 1; var hop = c < .5 ? Math.sin(c * 2 * Math.PI) : 0;
        T.by = -18 * Math.max(0, hop); T.ft = 12 * Math.max(0, hop);
        T.lx += Math.sin(t * 9) * 6; T.rx -= Math.sin(t * 9) * 6; T.hr += Math.sin(t * 4.4) * 2.5;
      }
    },
    sleep: {
      t: { eoL: 0, eoR: 0, hr: -7, hy: 4, hx: -2, sm: .45, mo: 0, mw: .9, lx: 106, ly: 222, rx: 134, ry: 224, lb: .5, rb: .5, hatR: -8, hatY: 3 },
      sleep: true,
      mod: function (T, t) { var b = Math.sin(t * 1.4); T.th = .5 + .5 * b; T.hy += b * 1.4; T.hr += b * .8; }
    },
    // sad: still, head tilted, eyes closing slowly (pt is seconds since the pose began), hat lowered
    sad: {
      t: { hr: -8, hy: 5, hx: -1, fx: -2, sm: -.25, mo: 0, mw: .78, eoL: .38, eoR: .38, px: -.15, py: .7,
           lx: 104, ly: 226, rx: 136, ry: 226, lb: .42, rb: .42, hatR: -5, hatY: 5, lean: -1 },
      hands: { R: 'rest', L: 'rest' },
      mod: function (T, t, pt) {
        var k = Math.min(1, (pt || 0) / 1.8), e = k * k * (3 - 2 * k);
        T.eoL = T.eoR = 1 - (1 - .38) * e;
        T.hr *= .4 + .6 * e; T.hy *= e;
        T.hy += Math.sin(t * 1.1) * .6;
      }
    },
    peek: {
      t: { by: 118 - UP, lx: 56, ly: 171, rx: 184, ry: 171, lb: .35, rb: .35, sm: .6 }, follow: true, peek: true,
      hands: { R: 'grip', L: 'grip' },
      mod: function (T, t) { T.hx = Math.sin(t * .9) * 4; T.by += Math.sin(t * 1.7) * 1.5; }
    }
  };
  // blush: pleased and shy, pink cheeks, hands together under the chin
  POSES.blush = {
    t: { bl: 1, sm: .85, mo: 0, mw: .8, hap: .8, eoL: .55, eoR: .55, hr: -7, hy: 2, px: -.3, py: .4,
         lx: 104, ly: 196, rx: 136, ry: 196, lb: .5, rb: .5, hatR: -4 },
    hands: { R: 'rest', L: 'rest' }, follow: false,
    mod: function (T, t) { T.hr += Math.sin(t * 1.6) * 1.5; T.bl = .85 + .15 * Math.sin(t * 2.2); }
  };
  // shh: a finger to the lips, eyes a little narrowed (used beside "Only you know")
  POSES.shh = {
    t: { sm: .15, mo: 0, mw: .5, eoL: .6, eoR: .6, px: .55, py: .1, hr: 4, fx: 2, rx: 120, ry: 120, rb: .55, lx: 92, ly: 230, lb: .3 },
    hands: { R: 'point', L: 'rest' }, follow: false
  };
  // tiphat: the hat raised high in his right hand, a big smile
  POSES.tiphat = {
    t: { sm: 1, mo: .35, mw: 1, hap: .6, hr: -3, fx: 2, hatX: 54, hatY: -30, hatR: 24, rx: 186, ry: 60, rb: .3, lx: 80, ly: 230, lb: .2 },
    hands: { R: 'grip', L: 'rest' }, follow: true,
    mod: function (T, t) { T.hatY += Math.sin(t * 5) * 3; T.ry += Math.sin(t * 5) * 3; }
  };
  POSES.surprise = POSES.surprised;

  var count = 0, alive = [];

  // ---------- a tiny stand-in for the DOM, so a still picture can be drawn with the same code in node ----------
  function VNode(tag, attrs) { this.tag = tag; this.attrs = attrs || {}; this.children = []; this.text = ''; this.style = {}; this.cls = {}; }
  VNode.prototype.setAttribute = function (k, v) { this.attrs[k] = String(v); };
  VNode.prototype.getAttribute = function (k) { return this.attrs[k]; };
  VNode.prototype.has = function (c) { return (' ' + (this.attrs['class'] || '') + ' ').indexOf(' ' + c + ' ') >= 0; };
  VNode.prototype.querySelector = function (sel) {
    var c = sel.replace(/^\./, ''), st = this.children.slice();
    while (st.length) { var n = st.shift(); if (n.has && n.has(c)) return n; if (n.children) st = n.children.concat(st); }
    return null;
  };
  VNode.prototype.html = function () {
    var a = this.attrs, s = '<' + this.tag, st = [];
    for (var k in a) if (k !== 'style') s += ' ' + k + '="' + a[k] + '"';
    for (var x in this.style) if (this.style[x] !== '' && this.style[x] != null) st.push(x + ':' + this.style[x]);
    if (st.length) s += ' style="' + st.join(';') + '"';
    if (!this.children.length && !this.text) return s + '/>';
    return s + '>' + this.text + this.children.map(function (n) { return n.html(); }).join('') + '</' + this.tag + '>';
  };
  // Parses the markup this file writes (well formed, double-quoted attributes, no comments).
  function vparse(markup) {
    var rootN = new VNode('svg'), stack = [rootN], re = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g, m;
    while ((m = re.exec(markup))) {
      if (m[5]) { stack[stack.length - 1].text += m[5]; continue; }
      if (m[1]) { stack.pop(); continue; }
      var at = {}, ar = /([\w:-]+)="([^"]*)"/g, x;
      while ((x = ar.exec(m[3]))) at[x[1]] = x[2];
      var n = new VNode(m[2], at);
      if (at.style) { at.style.split(';').forEach(function (d) { var kv = d.split(':'); if (kv[0]) n.style[kv[0].trim()] = (kv[1] || '').trim(); }); delete at.style; }
      stack[stack.length - 1].children.push(n);
      if (!m[4]) stack.push(n);
    }
    return rootN;
  }

  function mount(el, opts) {
    opts = opts || {};
    var virtual = !!opts.virtual; // a still picture: drawn once into a stand-in DOM, nothing listens or animates
    if (!virtual) {
      if (typeof el === 'string') el = document.querySelector(el);
      if (!el) throw new Error('Frog.mount: no element');
      injectCSS(); listen();
    }
    var id = virtual ? 0 : ++count, P = virtual ? opts.prefix : 'fg' + id + '_';
    var size = clamp(+opts.size || 160, 16, 480);
    var rand = rng(opts.seed != null ? opts.seed : 7919 * (id || 1));

    var wrap = virtual ? { style: {}, classList: { toggle: function () {}, add: function () {} } } : document.createElement('div');
    if (!virtual) wrap.className = 'frog';
    wrap.style.width = size + 'px';
    var vbY = VB_Y, vbH = VB_H; // peek crops the view to the strip above the card edge; bust to head and shoulders
    function crop(name) {
      if (POSES[name] && POSES[name].peek) { vbY = 116; vbH = 186; }
      else if (opts.bust) { vbY = 4; vbH = 214; }
      else { vbY = VB_Y; vbH = VB_H; }
    }
    function frame_() {
      wrap.style.width = size + 'px';
      wrap.style.height = Math.round(size * vbH / VB_W) + 'px';
      svg.setAttribute('viewBox', VB_X + ' ' + vbY + ' ' + VB_W + ' ' + vbH);
    }
    var svg = virtual ? vparse(svgMarkup(P)) : document.createElementNS(SVGNS, 'svg');
    frame_();
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', opts.label || 'Roger');
    if (!virtual) {
      svg.innerHTML = svgMarkup(P);
      wrap.appendChild(svg);
      el.appendChild(wrap);
    }

    var q = function (s) { return svg.querySelector(s); };
    var N = {
      shadow: q('.shadow'), whole: q('.whole'), head: q('.head'), face: q('.face'), chin: q('.chin'),
      mfill: q('.mfill'), mclip: q('.mclip'), mline: q('.mline'), teeth: q('.teeth'), tongue: q('.tongue'),
      hat: q('.hat'), belly: q('.belly'), body: q('.body'), bow: q('.bow'),
      legL: q('.legL'), legR: q('.legR'), legHiL: q('.legHiL'), legHiR: q('.legHiR'), footL: q('.footL'), footR: q('.footR'),
      glass: q('.glasses'), fs: q('.fs'), meg: q('.meg'), board: q('.board'), pencil: q('.pencil'), scrib: q('.scrib'),
      bulbL: q('.bulbL'), bulbR: q('.bulbR'), blush: q('.blush')
    };
    var eyes = ['L', 'R'].map(function (s) {
      var g = q('.eye' + s);
      return { g: g, pupil: g.querySelector('.pupil'), lidU: g.querySelector('.lidU'), lidD: g.querySelector('.lidD'), lash: g.querySelector('.lash'), c: s === 'L' ? EYE_L : EYE_R, s: s === 'L' ? -1 : 1 };
    });
    var arms = ['L', 'R'].map(function (s) {
      var g = q('.arm' + s);
      return {
        s: s, side: s === 'L' ? -1 : 1, sh: s === 'L' ? SH_L : SH_R, base: g.querySelector('.aBase'), hi: g.querySelector('.aHi'), hand: g.querySelector('.hand'),
        shapes: { open: g.querySelector('.h-open'), point: g.querySelector('.h-point'), grip: g.querySelector('.h-grip'), rest: g.querySelector('.h-rest') }, shape: 'open'
      };
    });

    // spring state
    var S = {};
    for (var k in BASE) S[k] = { x: BASE[k], v: 0, t: BASE[k] };

    var state = {
      pose: 'idle', opts: {}, react: null, reactEnd: 0, look: null,
      blinkAt: 1.2 + rand() * 2, blinkT: -1, dbl: false, puffAt: 5 + rand() * 4,
      talkUntil: 0, t0: now() / 1000, last: now(), raf: 0, visible: true, alive: true,
      poseT: now(), wander: { x: 0, y: 0, next: 0 }, giggle: -1e9, nod: -1e9, shake: -1e9, puff: -1e9
    };

    // ---------- bubble ----------
    var bubble = null, bubbleTimer = 0, typing = null;
    function say(text, ms) {
      text = String(text == null ? '' : text);
      if (!bubble) {
        bubble = document.createElement('div');
        bubble.className = 'frog-bubble';
        bubble.setAttribute('role', 'status');
        bubble.innerHTML = '<b></b><span class="rest"></span><i></i>';
        wrap.appendChild(bubble);
      }
      clearTimeout(bubbleTimer);
      bubble.classList.remove('on');
      var shown = bubble.querySelector('b'), rest = bubble.querySelector('.rest');
      shown.textContent = ''; rest.textContent = text;
      placeBubble();
      var red = reduced();
      var cps = 34, typeMs = red ? 0 : Math.min(text.length * 1000 / cps, 2600);
      typing = { text: text, start: now(), dur: typeMs, shown: shown, rest: rest, n: -1 };
      if (red) { shown.textContent = text; rest.textContent = ''; typing = null; }
      state.talkUntil = now() + Math.max(typeMs, 450);
      // force reflow so the pop transition plays
      void bubble.offsetWidth;
      bubble.classList.add('on');
      var life = ms != null ? ms : Math.max(2200, typeMs + 1500 + text.length * 25);
      bubbleTimer = setTimeout(hideBubble, life);
      wake();
      return api;
    }
    function hideBubble() { if (bubble) bubble.classList.remove('on'); typing = null; }
    function placeBubble() {
      var b = bubble; b.classList.remove('side-l', 'side-r');
      b.style.left = '0px'; b.style.top = 'auto'; b.style.bottom = 'auto';
      var vw = document.documentElement.clientWidth || root.innerWidth;
      b.style.maxWidth = Math.min(240, vw - 16) + 'px';
      var r = wrap.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight;
      var sc = r.width / VB_W;
      var hb = getHeadBox(sc);
      var anchorX = r.left + hb.cx, anchorTop = r.top + hb.top;
      if (anchorTop - bh - 10 >= 8) {
        var left = clamp(anchorX - bw / 2, 8, vw - 8 - bw);
        b.style.left = (left - r.left) + 'px';
        b.style.top = (hb.top - bh - 10) + 'px';
        b.style.setProperty('--tx', clamp(anchorX + r.width * .06 - left, 16, bw - 16) + 'px');
      } else {
        var room = vw - r.right, side = room >= bw + 14 || room > r.left ? 'r' : 'l';
        b.classList.add('side-' + side);
        var x = side === 'r' ? r.width - r.width * .12 + 10 : -bw + r.width * .12 - 10;
        var ax = r.left + x; if (ax < 8) x += 8 - ax; if (ax + bw > vw - 8) x -= ax + bw - (vw - 8);
        b.style.left = x + 'px';
        b.style.top = Math.max(-r.top + 8, hb.mid - bh / 2) + 'px';
      }
    }
    function getHeadBox(sc) {
      var by = S.by.x;
      return { cx: (CX + S.bx.x - VB_X) * sc, top: (4 + UP + by - vbY) * sc, mid: (115 + UP + by - vbY) * sc };
    }

    // ---------- API ----------
    function setPose(name, o) {
      if (!POSES[name]) name = 'idle';
      var prev = state.pose;
      state.pose = name; state.opts = o || {};
      if (prev !== name) state.poseT = now();
      var dir = state.opts.dir || opts.dir;
      S.flip.t = dir === 'left' ? -1 : 1;
      wrap.classList.toggle('is-sleep', !!POSES[name].sleep);
      wrap.classList.toggle('is-peek', !!POSES[name].peek);
      crop(name);
      frame_();
      if (POSES[name].peek && prev !== name) { S.by.x = 300; S.by.v = 0; }
      if (prev === 'peek' && name !== 'peek') { S.by.v = -300; }
      if (reduced()) snap();
      wake();
      return api;
    }
    function react(name) {
      var t = now();
      if (name === 'hattip') name = 'tiphat';
      if (reduced() && !POSES[name] && name !== 'blink') name = 'blink'; // calm: no hops, nods or squashes
      if (name === 'hop') { S.by.v -= 460; S.sq.v += 4; S.hatY.v -= 120; state.hopUntil = t + 500; }
      else if (name === 'squash') { S.sq.v -= 5; }
      else if (name === 'nod') state.nod = t;
      else if (name === 'shake') state.shake = t;
      else if (name === 'puff') state.puff = t;
      else if (name === 'blink') state.blinkT = 0;
      else if (name === 'giggle') { state.giggle = t; S.sq.v -= 2.5; }
      else if (POSES[name]) {
        state.react = name; state.reactT = t; state.reactEnd = t + (name === 'sad' ? 3200 : name === 'squint' ? 900 : name === 'surprised' || name === 'surprise' ? 1150 : name === 'megaphone' || name === 'think' ? 2400 : name === 'tiphat' ? 1400 : 1700);
        state.reactOpts = arguments[1] || {};
        if (name === 'surprised' || name === 'surprise') { S.sq.v -= 3; S.by.v -= 80; S.hatY.v -= 200; S.hatR.v -= 150; }
        if (name === 'cheer') S.sq.v -= 2;
      }
      if (reduced()) snap();
      wake();
      return api;
    }
    function look(x, y) { state.look = x == null ? null : { x: x, y: y }; wake(); return api; }
    function lean(dx) { state.leanX = clamp((+dx || 0) / 20, -6, 6); wake(); return api; }
    function destroy() {
      if (!state.alive) return;
      state.alive = false; cancelAnimationFrame(state.raf); clearTimeout(bubbleTimer);
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      var k = alive.indexOf(api); if (k >= 0) alive.splice(k, 1);
    }

    // tap
    if (!virtual && opts.tap !== false) {
      wrap.classList.add('is-tap');
      svg.addEventListener('pointerdown', function () {
        S.sq.v -= 6; S.sq.x = Math.min(S.sq.x, .9);
        if (opts.haptic) opts.haptic(12); else if (navigator.vibrate && opts.vibrate) try { navigator.vibrate(12); } catch (e) {}
      });
      svg.addEventListener('click', function () {
        // No lines of his own: whoever mounted him decides what a tap means (onTap). Otherwise a small reaction.
        if (opts.onTap && opts.onTap(api) === false) return;
        if (reduced()) { react('blink'); return; }
        if (state.pose !== 'idle' && state.pose !== 'peek') { react('giggle'); return; }
        var opt = ['wave', 'giggle', 'cheer', 'hop'];
        react(opt[Math.floor(rand() * opt.length)]);
      });
    }

    // visibility
    var io = null;
    if (!virtual && root.IntersectionObserver) {
      io = new IntersectionObserver(function (en) { state.visible = en[0].isIntersecting; if (state.visible) wake(); }, { rootMargin: '80px' });
      io.observe(wrap);
    }
    function onVis() { if (!document.hidden) wake(); }
    if (!virtual) document.addEventListener('visibilitychange', onVis);

    function wake() {
      if (virtual || !state.alive || state.raf) return;
      state.last = now();
      state.raf = requestAnimationFrame(frame);
    }

    function snap() { var T = targets(now() / 1000 - state.t0, false); for (var k in S) { S[k].x = T[k]; S[k].v = 0; } }

    // ---------- per frame ----------
    function targets(t, motion) {
      var name = state.pose, o = state.opts;
      if (state.react) {
        if (now() > state.reactEnd) { state.react = null; S.flip.t = (state.opts.dir || opts.dir) === 'left' ? -1 : 1; }
        else { name = state.react; o = state.reactOpts || {}; }
      }
      var p = POSES[name], T = {};
      for (var k in BASE) T[k] = BASE[k];
      for (var k2 in p.t) T[k2] = p.t[k2];
      if (motion && p.mod) p.mod(T, t, (now() - (state.react ? state.reactT : state.poseT)) / 1000);
      if (state.react && o.dir) T.flip = o.dir === 'left' ? -1 : 1; else T.flip = S.flip.t;
      T.lean += state.leanX || 0;

      // look / follow
      var tgt = null;
      if (state.look) tgt = state.look;
      else if (p.follow && opts.follow !== false && motion) {
        if (now() - pointer.t < 4000) tgt = pointer;
        else {
          var w = state.wander;
          if (t > w.next) { w.x = (rand() - .5) * 1.4; w.y = (rand() - .5) * .8; w.next = t + 1.8 + rand() * 2.8; if (rand() < .35) { w.x = 0; w.y = 0; } }
          T.px = w.x; T.py = w.y;
        }
      }
      if (tgt) {
        var r = wrap.getBoundingClientRect();
        var sc = r.width / VB_W, flip = S.flip.x < 0 ? -1 : 1;
        var ex = r.left + (CX - VB_X) * sc, ey = r.top + (78 + UP + S.by.x - vbY) * sc;
        var dx = (tgt.x - ex) / (r.width * .9 + 120), dy = (tgt.y - ey) / (r.height * .9 + 120);
        T.px = clamp(dx * 2.2, -1, 1) * flip; T.py = clamp(dy * 2.2, -1, 1);
      }
      if (p.follow || state.look) { T.fx += T.px * 6; T.hr += T.px * 3; T.hy += T.py * 2; }

      // tap giggle, nod, shake
      var n = now();
      var gg = (n - state.giggle) / 700;
      if (gg >= 0 && gg < 1) { var e = Math.sin(gg * Math.PI); T.mo = Math.max(T.mo, .55 * e * (.6 + .4 * Math.abs(Math.sin(gg * 30)))); T.sm = 1; T.eoL = Math.min(T.eoL, 1 - .8 * e); T.eoR = Math.min(T.eoR, 1 - .8 * e); T.hap = Math.max(T.hap, e); T.hr += Math.sin(gg * 25) * 3 * e; }
      var nd = (n - state.nod) / 700; if (nd >= 0 && nd < 1) T.hy += Math.sin(nd * Math.PI * 2) * 5 * (1 - nd);
      var shk = (n - state.shake) / 800; if (shk >= 0 && shk < 1) { T.hr += Math.sin(shk * Math.PI * 4) * 8 * (1 - shk); T.fx += Math.sin(shk * Math.PI * 4) * 4 * (1 - shk); }
      return T;
    }

    function frame() {
      state.raf = 0;
      if (!state.alive) return;
      var nms = now(), dt = Math.min(.05, (nms - state.last) / 1000); state.last = nms;
      var t = nms / 1000 - state.t0;
      var red = reduced();
      var T = targets(t, !red);

      // throat puff every so often in idle
      if (!red && (state.pose === 'idle') && t > state.puffAt) { state.puff = nms; state.puffAt = t + 6 + rand() * 6; }
      var pf = (nms - (state.puff || -1e9)) / 1100;
      if (pf >= 0 && pf < 1) T.th = Math.max(T.th, Math.sin(pf * Math.PI) * (pf < .5 ? 1 : 1));

      // talking mouth from say()
      if (!red && nms < state.talkUntil) {
        var ta = .12 + .5 * Math.abs(Math.sin(t * 13)) * (.55 + .45 * Math.sin(t * 3.7));
        T.mo = Math.max(T.mo, ta);
      }

      // springs
      if (red) { for (var k in S) { S[k].x = T[k]; S[k].v = 0; S[k].t = T[k]; } }
      else {
        var steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
        for (var key in S) {
          var s = S[key], c = SPR[key]; s.t = T[key];
          var kk = c[0], z = 2 * Math.sqrt(kk) * c[1];
          for (var i = 0; i < steps; i++) { s.v += (-kk * (s.x - s.t) - z * s.v) * h; s.x += s.v * h; }
        }
      }

      // blink (deterministic schedule)
      var blink = 0;
      if (state.blinkT < 0 && t > state.blinkAt) { state.blinkT = 0; state.dbl = rand() < .18; }
      if (state.blinkT >= 0) {
        state.blinkT += dt;
        var bt = state.blinkT, d = .16; // quick: a long half-closed frame reads as grumpy at small sizes
        blink = bt < .05 ? bt / .05 : bt < d ? 1 - (bt - .05) / (d - .05) : 0;
        if (bt >= d) {
          if (state.dbl) { state.dbl = false; state.blinkT = -0.0001; state.blinkAt = t + .12; state.blinkT = -1; }
          else { state.blinkT = -1; state.blinkAt = t + 2.2 + rand() * 3.8; }
        }
      }
      if (red && state.blinkT < 0 && state.blinkAt < t) state.blinkAt = t + 3 + rand() * 3;

      render(t, blink, red);

      var keep = state.visible && !document.hidden;
      if (keep) state.raf = requestAnimationFrame(frame);
      else if (red) { /* stop */ }
    }

    // ---------- render ----------
    function render(t, blink, red) {
      var v = function (k) { return S[k].x; };
      var br = red ? 0 : Math.sin(t * (state.pose === 'sleep' ? 1.4 : 2.1));
      var flip = v('flip'), sq = v('sq');
      var sy = sq, sx = 1 + (1 - sq) * .7;
      var by = v('by'), bx = v('bx');
      N.whole.setAttribute('transform', 'translate(' + f1(bx) + ' ' + f1(by) + ') translate(' + CX + ' ' + GROUND + ') scale(' + (f1(flip * sx * 1000) / 1000) + ' ' + (Math.round(sy * 1000) / 1000) + ') rotate(' + f1(v('lean')) + ') translate(' + (-CX) + ' ' + (-GROUND) + ')');
      var air = clamp(-by / 90, 0, 1);
      var peeking = state.pose === 'peek' || by > 40;
      N.shadow.setAttribute('transform', 'translate(' + f1(bx + CX) + ' ' + (GROUND + 1) + ') scale(' + f1((1 - air * .5) * 100) / 100 + ' ' + f1((1 - air * .4) * 100) / 100 + ') translate(' + (-CX) + ' ' + (-GROUND - 1) + ')');
      N.shadow.setAttribute('opacity', peeking ? 0 : f1((1 - air * .6) * 100) / 100);

      // body breathing
      N.belly.setAttribute('transform', 'translate(120 236) scale(' + (1 + br * .012) + ' ' + (1 + br * .03) + ') translate(-120 -236)');
      N.body.setAttribute('transform', 'translate(120 243) scale(' + (1 + br * .008) + ' ' + (1 + br * .012) + ') translate(-120 -243)');
      N.bow.setAttribute('transform', 'translate(0 ' + f1(v('hy') * .35 - br * .4) + ') rotate(' + f1(v('hr') * .3) + ' 120 179)');

      // head
      var hy = v('hy') - br * .8, hr = v('hr');
      N.head.setAttribute('transform', 'translate(' + f1(v('hx')) + ' ' + f1(hy) + ') rotate(' + f1(hr) + ' 120 168)');
      var fx = v('fx');
      N.face.setAttribute('transform', 'translate(' + f1(fx * .8) + ' 0)');
      var th = v('th');
      N.chin.setAttribute('transform', 'translate(120 130) scale(' + (1 + th * .05) + ' ' + (1 + th * .16) + ') translate(-120 -130)');
      N.bulbL.setAttribute('cx', f1(EYE_L.x + fx * .9)); N.bulbR.setAttribute('cx', f1(EYE_R.x + fx * .9));

      // eyes
      var es = v('es'), px = clamp(v('px'), -1.2, 1.2), py = clamp(v('py'), -1.2, 1.2), ps = v('ps');
      var open = [v('eoL'), v('eoR')], tilt = v('tilt'), hap = clamp(v('hap'), 0, 1);
      for (var i = 0; i < 2; i++) {
        var E = eyes[i], o = clamp(open[i] * (1 - blink), 0, 1);
        E.g.setAttribute('transform', 'translate(' + f1(E.c.x + fx) + ' ' + E.c.y + ') scale(' + f1(es * 100) / 100 + ')');
        E.pupil.setAttribute('transform', 'translate(' + f1(px * 7.5) + ' ' + f1(py * 6.5) + ') scale(' + f1(ps * 100) / 100 + ')');
        var R = ER + 1, mid = R * (.22 - .5 * hap);
        var eu = lerp(mid, -R - 1, o), ed = lerp(mid, R + 1, o);
        var tl = tilt * (o < .98 ? 1 : 0) * .45 * (i === 0 ? 1 : -1);
        var lu = eu - tl, ru = eu + tl, curve = lerp(5, 2, o);
        E.lidU.setAttribute('d', 'M' + (-R - 2) + ' ' + (-R - 6) + 'L' + (R + 2) + ' ' + (-R - 6) + 'L' + (R + 2) + ' ' + f1(ru) + 'Q0 ' + f1(eu + curve) + ' ' + (-R - 2) + ' ' + f1(lu) + 'Z');
        var dc = ed - 2 - 16 * hap * (1 - o);
        E.lidD.setAttribute('d', 'M' + (-R - 2) + ' ' + (R + 6) + 'L' + (R + 2) + ' ' + (R + 6) + 'L' + (R + 2) + ' ' + f1(ed) + 'Q0 ' + f1(dc) + ' ' + (-R - 2) + ' ' + f1(ed) + 'Z');
        if (o < .97 && hap > .45) {
          var hx2 = Math.sqrt(Math.max(0, R * R - ed * ed)) * .95;
          E.lash.setAttribute('d', 'M' + f1(-hx2 - 1) + ' ' + f1(ed + 1) + 'Q0 ' + f1(dc - 1) + ' ' + f1(hx2 + 1) + ' ' + f1(ed + 1));
          E.lash.setAttribute('opacity', f1(clamp((1 - o) * 4, 0, 1) * 100) / 100);
        } else if (o < .97) {
          var hx = Math.sqrt(Math.max(0, R * R - eu * eu)) * .98;
          E.lash.setAttribute('d', 'M' + f1(-hx) + ' ' + f1(lu + (tl ? 0 : 0)) + 'Q0 ' + f1(eu + curve * 2 - 2) + ' ' + f1(hx) + ' ' + f1(ru));
          E.lash.setAttribute('opacity', f1(clamp((1 - o) * 4, 0, 1) * 100) / 100);
        } else E.lash.setAttribute('opacity', 0);
      }

      // mouth
      drawMouth(v('mo'), v('sm'), v('mw'), v('arch'), fx * .75);

      // hat: follows head with lag and a bob
      var hb = red ? 0 : Math.sin(t * 2.1 - .7) * .9;
      N.hat.setAttribute('transform', 'translate(' + f1(128 + fx * .6 + v('hatX')) + ' ' + f1(72 + v('hatY') + hb) + ') rotate(' + f1(8 + v('hatR')) + ') scale(.96 .76)');

      // surprise strokes
      N.fs.setAttribute('opacity', f1(clamp(v('fs'), 0, 1) * 100) / 100);
      N.fs.setAttribute('transform', 'translate(' + f1(bx) + ' ' + f1(by) + ')');
      N.glass.setAttribute('opacity', f1(clamp(v('glass'), 0, 1) * 100) / 100);
      N.blush.setAttribute('opacity', f1(clamp(v('bl'), 0, 1) * 85) / 100);
      N.glass.setAttribute('transform', 'translate(0 ' + f1((1 - clamp(v('glass'), 0, 1)) * -14) + ')');

      // legs and feet
      var ft = v('ft');
      var aL = { x: 104 - ft * .3, y: 263 + ft * .1 }, aR = { x: 136 + ft * .3, y: 263 + ft * .1 }, hip = 230 + UP;
      var legD = function (hx, ax, ay, s) { return 'M' + hx + ' ' + hip + 'Q' + f1(hx + s * 1) + ' ' + f1((hip + ay) / 2) + ' ' + f1(ax) + ' ' + f1(ay); };
      N.legL.setAttribute('d', legD(110, aL.x, aL.y, -1)); N.legR.setAttribute('d', legD(130, aR.x, aR.y, 1));
      N.legHiL.setAttribute('d', 'M' + 107.5 + ' ' + (hip + 6) + 'Q' + 106 + ' ' + (hip + 16) + ' ' + f1(aL.x - 2.5) + ' ' + f1(aL.y - 4));
      N.legHiR.setAttribute('d', 'M' + 127.5 + ' ' + (hip + 6) + 'Q' + 130 + ' ' + (hip + 16) + ' ' + f1(aR.x - 2.5) + ' ' + f1(aR.y - 4));
      N.footL.setAttribute('transform', 'translate(' + f1(aL.x) + ' ' + f1(aL.y) + ') scale(-1 1) rotate(' + f1(ft * 1.7) + ')');
      N.footR.setAttribute('transform', 'translate(' + f1(aR.x) + ' ' + f1(aR.y) + ') rotate(' + f1(ft * 1.7) + ')');

      // arms
      var hands = (POSES[state.react || state.pose] || POSES.idle).hands || {};
      drawArm(arms[0], v('lx'), v('ly') - br * .6, hands.L || 'rest', v('lb'));
      drawArm(arms[1], v('rx'), v('ry') - br * .6, hands.R || 'rest', v('rb'));

      // props live in hand space but keep their own orientation
      var hR = arms[1].h, hL = arms[0].h;
      var mg = clamp(v('meg'), 0, 1.2), bd = clamp(v('board'), 0, 1.2), pn = clamp(v('pencil'), 0, 1.2);
      N.meg.setAttribute('opacity', mg > .02 ? 1 : 0);
      N.meg.setAttribute('transform', 'translate(' + f1(hR.x) + ' ' + f1(hR.y) + ') scale(' + f1(mg * 125) / 100 + ') rotate(' + f1(-12 - v('lean')) + ')');
      N.board.setAttribute('opacity', bd > .02 ? 1 : 0);
      N.board.setAttribute('transform', 'translate(' + f1(hR.x) + ' ' + f1(hR.y) + ') scale(' + f1(bd * 100) / 100 + ')');
      N.pencil.setAttribute('opacity', pn > .02 ? 1 : 0);
      N.pencil.setAttribute('transform', 'translate(' + f1(hL.x) + ' ' + f1(hL.y) + ') scale(' + f1(pn * 100) / 100 + ')');
      if (bd > .5 && !red) {
        var dash = (t * 18) % 60;
        N.scrib.setAttribute('stroke-dasharray', '60 200'); N.scrib.setAttribute('stroke-dashoffset', f1(60 - Math.min(60, dash * 1.0)));
      }

      // speech typing
      if (typing) {
        var p = typing.dur ? clamp((now() - typing.start) / typing.dur, 0, 1) : 1;
        var n = Math.round(p * typing.text.length);
        if (n !== typing.n) { typing.n = n; typing.shown.textContent = typing.text.slice(0, n); typing.rest.textContent = typing.text.slice(n); }
        if (p >= 1) typing = null;
      }
    }

    function drawArm(A, tx, ty, shape, bend) {
      // rubber-hose arm: a soft curve from the shoulder to the hand, bowed away from the body
      var sx = A.sh.x, sy = A.sh.y;
      var dx = tx - sx, dy = ty - sy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var p1x = -dy / d, p1y = dx / d;
      if (p1x * A.side + p1y * .35 < 0) { p1x = -p1x; p1y = -p1y; }
      var mx = (sx + tx) / 2, my = (sy + ty) / 2;
      var cx = mx + p1x * bend * d, cy = my + p1y * bend * d;
      var hx = tx, hy = ty;
      A.base.setAttribute('d', 'M' + sx + ' ' + sy + 'Q' + f1(cx) + ' ' + f1(cy) + ' ' + f1(hx) + ' ' + f1(hy));
      A.hi.setAttribute('d', 'M' + f1(sx - 1) + ' ' + f1(sy - 1.6) + 'Q' + f1(cx - 1) + ' ' + f1(cy - 1.6) + ' ' + f1(hx - 1) + ' ' + f1(hy - 1.6));
      var ang = Math.atan2(hy - cy, hx - cx) * 180 / Math.PI - 90;
      if (shape === 'fist') shape = 'grip';
      if (shape !== A.shape) {
        for (var k in A.shapes) A.shapes[k].style.display = k === shape ? '' : 'none';
        A.shape = shape;
      }
      A.hand.setAttribute('transform', 'translate(' + f1(hx) + ' ' + f1(hy) + ') rotate(' + f1(ang) + ') scale(1.12)');
      A.h = { x: hx, y: hy };
    }

    function drawMouth(o, s, w, arch, sh) {
      var cx = 120 + sh, half = 68 * w, y0 = 129;
      var cy = y0 - 5 * s;               // corners rise with the smile
      var lx = cx - half, rx = cx + half;
      var mid = y0 + 4 + 3 * s;          // the middle of the lip line
      var up = mid - 18 * arch * o;      // an O mouth arches the top lip
      if (o < .03) {
        var curl = 4 * Math.max(.2, s);
        var d = 'M' + f1(lx - curl) + ' ' + f1(cy - curl) + 'Q' + f1(lx - 1) + ' ' + f1(cy + 1) + ' ' + f1(lx + 3) + ' ' + f1(cy + 1) +
          'C' + f1(cx - half * .5) + ' ' + f1(mid + 2) + ' ' + f1(cx + half * .5) + ' ' + f1(mid + 2) + ' ' + f1(rx - 3) + ' ' + f1(cy + 1) +
          'Q' + f1(rx + 1) + ' ' + f1(cy + 1) + ' ' + f1(rx + curl) + ' ' + f1(cy - curl);
        if (s < 0) { // a frown: corners turn down
          d = 'M' + f1(lx) + ' ' + f1(y0 + 2 - s * 4) + 'C' + f1(cx - half * .5) + ' ' + f1(y0 - 2 + s * 2) + ' ' + f1(cx + half * .5) + ' ' + f1(y0 - 2 + s * 2) + ' ' + f1(rx) + ' ' + f1(y0 + 2 - s * 4);
        }
        N.mline.setAttribute('d', d);
        N.mfill.setAttribute('d', ''); N.mclip.setAttribute('d', '');
        N.teeth.setAttribute('d', ''); N.tongue.setAttribute('rx', 0);
        return;
      }
      var depth = 34 * o;
      var top = 'M' + f1(lx) + ' ' + f1(cy) + 'C' + f1(cx - half * .55) + ' ' + f1(up + 2) + ' ' + f1(cx + half * .55) + ' ' + f1(up + 2) + ' ' + f1(rx) + ' ' + f1(cy);
      var shape = top + 'C' + f1(cx + half * .7) + ' ' + f1(mid + depth) + ' ' + f1(cx - half * .7) + ' ' + f1(mid + depth) + ' ' + f1(lx) + ' ' + f1(cy) + 'Z';
      N.mfill.setAttribute('d', shape); N.mclip.setAttribute('d', shape);
      N.mline.setAttribute('d', shape);
      var topC = .25 * cy + .75 * (up + 2);
      N.teeth.setAttribute('d', 'M' + f1(lx) + ' ' + f1(Math.min(cy, topC) - 8) + 'H' + f1(rx) + 'V' + f1(topC + 4 + 4 * o) + 'H' + f1(lx) + 'Z');
      N.tongue.setAttribute('cx', f1(cx + half * .05)); N.tongue.setAttribute('cy', f1(mid + depth * .85));
      N.tongue.setAttribute('rx', f1(half * .55)); N.tongue.setAttribute('ry', f1(6 + 9 * o));
    }

    var api = {
      el: wrap, svg: svg,
      pose: setPose, say: say, look: look, react: react, lean: lean, destroy: destroy,
      get current() { return state.pose; },
      get alive() { return state.alive; },
      setSize: function (px) { size = clamp(px, 16, 480); frame_(); return api; }
    };

    setPose(opts.pose || 'idle', { dir: opts.dir });
    snap();
    render(0, 0, true);
    if (virtual) return { svg: svg, w: size, h: Math.round(size * vbH / VB_W), sleep: !!POSES[state.pose].sleep, peek: !!POSES[state.pose].peek };
    alive.push(api);
    wake();
    return api;
  }

  // A still Roger: the same drawing, posed once, as an HTML string. No rig, no animation frame, safe in node.
  // The ids inside are fixed for (pose, size, options), so a redraw gives the same HTML.
  var stills = {};
  function still(pose, size, o) {
    o = o || {}; pose = POSES[pose] ? pose : 'idle'; size = Math.round(+size || 64);
    var key = pose + '_' + size + '_' + (o.dir === 'left' ? 'l' : 'r') + (o.bust ? 'b' : '');
    if (stills[key]) return stills[key];
    var r = mount(null, { virtual: true, prefix: 'fs' + key + '_', size: size, pose: pose, dir: o.dir, bust: o.bust, label: o.label });
    var cls = 'frog still' + (r.sleep ? ' is-sleep' : '') + (r.peek ? ' is-peek' : '') + (o.bust ? ' is-bust' : '');
    if (typeof document !== 'undefined') injectCSS();
    return (stills[key] = '<span class="' + cls + '" aria-hidden="true" style="width:' + r.w + 'px;height:' + r.h + 'px">' + r.svg.html().replace('<svg', '<svg xmlns="' + SVGNS + '"') + '</span>');
  }
  // Live rigs that are still on the page. Rigs whose element was thrown away by a redraw are cleaned up here.
  function countLive() {
    alive.slice().forEach(function (a) { if (a.el && a.el.isConnected === false) a.destroy(); });
    return alive.length;
  }

  API = {
    mount: mount, still: still, count: countLive, calm: false,
    poses: Object.keys(POSES).filter(function (k) { return k !== 'surprise'; }), version: 2
  };
  root.Frog = API;
  var ST = root.ST || (root.ST = {}); ST.Frog = API;
})(typeof window !== 'undefined' ? window : globalThis);
