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
    id: 'y1',
    title: 'Test it on your own phone',
    items: [
      { t: 'Hold any line or row that feels wrong for a moment to flag it, with a note; the flag keeps the moment.', try: 'Hold a row for a moment, pick what felt off and tap Keep it.' },
      { t: 'Settings, Testing: send your town to be checked, in one file.', try: 'Send this town by email from Settings, Testing.', step: 'bottle' },
      { t: 'Tap the build number in Settings 7 times for the tester’s checklist: Works, Wrong or Skip for each thing to try.', try: 'With Tester on, tap the build number at the foot of Settings 7 times quickly again: Tester opens.' },
      { t: 'If the app crashes or freezes, it keeps a diary and offers to send it next time.', try: 'Force stop the app while it skips a week, then open it again: no “Something went wrong” card, and the town is where it was saved.', step: 'forcestop' },
      { t: 'The Town health check can test that this phone makes the very same towns as the computer.', try: 'Run the twin check in the Town health check.', step: 'twin' },
      { t: 'Small fixes: people move into the apartments, a fundraiser names each family once, a diner no longer opens in its own old building, and the names after a skip fit on a small screen.', try: 'Skip a day on a small phone and check the names on the last card fit.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
