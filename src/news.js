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
    id: 'real3',
    title: 'Money and houses',
    items: [
      { t: 'Your family name follows you: it helps or hurts at work, at the polls, with the in-laws and in front of a jury.', try: 'Open anyone: under the family line it says “The Hale name: well thought of”, “mixed” or “a hard name”. Tap it: People shows everyone born with that name. Then open the Town tab: Family names lists the best and the hardest, each with what the town brings up.' },
      { t: 'A head start: some get help from their folks, some send money home, and now and then luck changes everything.', try: 'Open a young grown-up who moved out of the parents’ house, Story tab: look for “folks helped with the first place”. Open a home whose household sends money home: the row says “Sends home” and how much a month.' },
      { t: 'Luck: a scratch ticket, money from a relative nobody met, gravel under a farm, and the one who was supposed to be on that shift.', try: 'Skip a few months, then open Catch up: a windfall goes on the money card, and Roger says “Somebody’s buying the next round.” Tap it to see who came asking, and whether the money was kept.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
