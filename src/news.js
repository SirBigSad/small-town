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
    id: 'deep0',
    title: 'Deep where you look',
    items: [
      { t: 'Open anyone’s page and see their day, hour by hour: it matches the map.', try: 'Open someone grown up, Now tab: under “Day with” their day runs from getting up to bed. Tap the pin beside an hour from this morning: the Map opens at that hour with them ringed where the day says. Then tap Yesterday: the strip shows that day instead.' },
      'Looking closely never changes the town: whatever you open, and however often, the town goes on just the same.',
      { t: 'Big counts in Town records now have commas (1,234 people).', try: 'Open the Town tab, then Records: the last two rows count people, and a count over a thousand has a comma (1,234 people).' },
      { t: 'Shops, farms, the mill, the school and the town offices keep books now. Open one to see this year: money in, money out and its regular visits.', try: 'Open the Map, tap the diner, then Open: under This year it shows money in, money out and regular visits, and a line for last year.' },
      { t: 'Little things: coffee order, how they take their eggs, the song from when they were sixteen.', try: 'Open anyone grown up, Story tab: under Little things are their coffee, eggs, middle name and the song from when they were 16. Open a child of school age: a favorite color, a cereal and what they want to be.' },
      { t: 'A life in numbers: hours at work, cups of coffee at the diner, Sundays in church, worked out from their life.', try: 'Open someone retired, Story tab: A life in numbers says something like how many hours at their old work. Open someone who has died, About tab: the obituary ends with its biggest numbers.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
