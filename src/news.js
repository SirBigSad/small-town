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
    id: 'deep12',
    title: 'The mill, line by line',
    items: [
      { t: 'The mill has named customers now, with contracts that run out. Losing the big one is why the short weeks come.', try: 'On the Map, tap the mill and open it. Does it list who it sells to, with a year for each? Is every line easy to read?' },
      { t: 'Three lines with their own machines. The old one is the one that hurts people.', try: 'On the mill’s page, look for The three lines. Do the words and the numbers on the right stay apart?' },
      { t: 'A safety board at the mill gate. The day it goes back to zero, the town feels it.', try: 'On the mill’s page, look at the big number on the safety board. Skip a day and look again. Is it one more?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
