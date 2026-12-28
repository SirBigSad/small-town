// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
// An item is a line of words, or { t: the line, try: what to try on a phone }. The try lines are only for the tester's
// checklist (Settings, Testing, Tester); the Releases page and the What's new card show t alone. From this build on,
// every item that needs a phone to check carries a try line. An item may also name step: the id of a standing step in
// the Tester's Every build list (tools.js STEPS) that already asks the same thing; it is then asked once, there.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'deep6',
    title: 'Bodies, habits and talk that lasts',
    items: [
      { t: 'Bodies: sleep, weight, fitness and pain move with life, and tired people make mistakes.', try: 'Open a grown-up’s page and find “Body” on the Now tab. Does it fit their life (a new baby, a layoff, a bad back)? Tap “What started it” if it’s there. Does it open the right day?' },
      { t: 'Old injuries have a date and a cause, and come back as a limp or a new knee.', try: 'Open a few people over 50 and tap Story. Do any have “Old injuries”? Tap one. Does it open the day it happened?' },
      { t: 'Colds and flu spread through real rooms, and some people put off the doctor too long.', try: 'In winter, look on Today for “Flu is going around” and tap it. Then open someone who is down with it. Can you tap back to who gave it to them?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
