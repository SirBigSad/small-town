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
      { t: 'Two new Money laws: every dollar in town only moves, it never appears or vanishes. The checks on the computer judge them, so the Town health check shows them as Checked on the computer.', try: 'Run the Town health check: it says all 67 laws hold and 2 more are checked on the computer. Tap Money: 6 hold, and two say Checked on the computer.' },
      { t: 'Every new build opens towns saved by earlier builds before it is released, so updates keep your town.', try: 'Install this build over the last one and check your town is still yours: the same people, families and day.' },
      'Every night the computer plays three towns for 200 years and 500 towns for 5 years, taps buttons at random thousands of times, and writes what it finds in plain words in a note called Night shift under Issues on the app’s GitHub page.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
