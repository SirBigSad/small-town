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
    id: 'y5',
    title: 'Words that read right',
    items: [
      'Every sentence on every screen is now checked by the computer: he and she, ages, dates, money, and "a" and "an".',
      { t: 'Fixed what it found: one year written as "years", "lent him" for a woman, and ages shown after a death.', try: 'Open someone who died a while ago, then their Story tab: the year lines after the death have no age on them.' },
      'With Grown-up content off, the alert switches in Settings use the softer words too.',
      { t: 'Roger mixes up his lines so the same one doesn’t come back every morning.', try: 'Open the app on three mornings in a row (or skip a day three times): Roger’s line on Today should not be word for word the same each time.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
