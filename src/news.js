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
    id: 'y4',
    title: 'The real-life ruler',
    items: [
      'Every ten years the town takes a census: who lives here, in what kind of home, married or not.',
      { t: 'Past years shows each census in its decade, with an age chart.', try: 'Open News, Past years, and tap a census card. Each decade should have one (the first decade says "When the story starts"), with a small chart of ages. Tap "The whole count": every number of that year, nothing blank or broken.' },
      'Before each build, 40 test towns are now checked against real small-town numbers from the 1960s on, and against the town changing character on the day you arrive. A town far from the real numbers stops the build.',
      'A first round of tuning against those numbers: divorces now rise into the 1980s and fall after, people marry later as the years go on, families put a little more by, and more people move away for family, a fresh start or a job elsewhere, while more come to fill empty houses. Some numbers are still off, like too few deaths in the early years and too many married people, and will be fixed in later builds.',
      'Fixes found by the nightly checks: children never left alone in a house, mothers of a sensible age, one hardware store in town after a price war, no two brothers or sisters given the same first name, money that went nowhere when a home or a shop ended, and stories about people after they died.',
      'Each release on GitHub now says which of the test towns\' numbers moved since the last build.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
