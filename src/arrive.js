// Small Town: the first screens (founding a town, and the progress while history is written, caught up or skipped),
// with Roger and a night-sky backdrop. Stage 2 makes the arrival bigger; this is the plain version.
// Display only and safe in node: no document, no dice, no clock.
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, esc = LOOK.esc, icon = LOOK.icon;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const sky = '<div class="arrive-sky" aria-hidden="true"></div>';

  UI.welcome = (A) => {
    const V = A.V, k = A.kept ? A.kept() : { pts: [], towns: [] };
    let h = sky + '<div class="welcome arrive">' + '<div class="arrive-frog">' + LOOK.rogerSlot('welcome', 150, 'wave', null, A) + '</div>'
      + '<div class="eye">Small Town</div><h1>A whole town,<br>living on your phone.</h1>'
      + '<p>A few hundred people with jobs, grudges, secrets and families. They keep living whether you’re watching or not. Nothing is scripted.</p>'
      + '<p>I’m Roger. First the town needs its past: sixty years get written before you arrive.</p>'
      + (V.brokenSave ? '<div class="note">Your saved town couldn’t be opened by this version of the app. It is kept safe on the phone, and founding a new town won’t delete it.</div>' : '') + '</div>';
    h += '<label class="search-field arrive-name">' + icon('home', 'sm') + '<input id="tname" class="inp" value="Harlow Creek" maxlength="22" aria-label="Town name"></label>';
    h += btn('found', null, 'wide solid', 'Found the town');
    if (V.oldName) h += btn('keepold', null, 'wide', 'Go back to ' + esc(V.oldName) + ' (the town you just left)');
    const towns = k.towns.filter((e) => e.id !== V.keptId);
    if (towns.length) h += '<div class="list boxed">' + towns.map((e) => LOOK.row({ act: 'towngo', arg: e.id, icon: 'home', title: 'Go back to ' + esc(e.name), sub: 'Kept town · ' + ST.dateAt(e.day, e.off) + ' · ' + (e.pop || 0) + ' people' })).join('') + '</div>';
    h += btn('fileopen', null, 'wide', icon('paper', 'sm') + 'Open a town from a file') + btn('go', 'code', 'wide', icon('flag', 'sm') + 'Found a town from a code');
    if (k.pts.length) h += btn('go', 'towns', 'wide', icon('clock', 'sm') + 'Restore points');
    return h;
  };

  // While the past is written, caught up or skipped: the year, a bar, a line, and Roger thinking. app.js fills
  // #fyear, #fbar and #fline as it goes.
  UI.founding = (A) => sky + '<div class="welcome arrive founding">' + '<div class="arrive-frog">' + LOOK.rogerSlot('founding', 120, 'think', null, A) + '</div>'
    + '<div class="eye">' + esc(A.V.feye || '') + '</div><div class="bigyear num" id="fyear">' + (A.V.fyear || '') + '</div><div class="prog"><i id="fbar" style="width:' + (A.V.fpct || 0) + '%"></i></div>'
    + '<p id="fline" style="min-height:64px">' + esc(A.V.fline || 'The first families are arriving.') + '</p></div>';
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
