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
    id: 'y2',
    title: 'The laws of the town',
    items: [
      { t: 'The Town health check now checks 67 laws of the town: bodies, time, family, knowing, places, money, stories and how many live here. More laws start in later builds.', try: 'Run the Town health check and tap a group of laws.' },
      { t: 'A broken law shows who it’s about, a tap away.', try: 'Tap Bodies on the Town health check: each law says Holds.' },
      { t: 'If a town from an older build needed small repairs when it opened on this phone, the health check says how many.', try: 'If you have a town from an older build (a kept town or a town saved to a file), open it and run the health check: a line at the bottom says how many small repairs it needed, or nothing if none.' },
      'Behind the scenes: a test now plays towns for 200 years to find what only breaks after a century.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
