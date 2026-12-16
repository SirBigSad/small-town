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
    id: 'y3',
    title: 'Every dollar counted',
    items: [
      'Behind the scenes: every dollar in town is now counted in the checks, so money can’t appear from nowhere.',
      { t: 'The Town health check now has 69 laws: two new Money laws about that, which the phone leaves to the checks on the computer.', try: 'Run the Town health check and tap Money: two laws say Checked on the computer.' },
      { t: 'Every new build opens towns saved by earlier builds before it is released, so updates keep your town.', try: 'Install this build over the last one and check your town is still yours: the same people, families and day.' },
      'A nightly check plays towns for 200 years, 500 towns at a time, and taps random buttons two thousand times, and writes what it finds in plain words on GitHub.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
