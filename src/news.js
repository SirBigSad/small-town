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
    id: 'real4',
    title: 'Working days and weather',
    items: [
      { t: 'Snow days, ice, power outages and heat waves that people really live through: kids on the sledding hill, families sleeping at the church, neighbours carrying heaters over, and the old checked on in the heat.', try: 'In winter, skip days until the Today screen says “No school today”: open a child, Day with them shows the sledding hill or home, not school. If the power goes out, the line under the weather tile names the street.' },
      { t: 'Tomorrow’s weather is never wrong: the weather tile and the forecast say what tomorrow will really be.', try: 'Read “Tomorrow” under the weather tile, skip a day, and check the weather is what it said.' },
      { t: 'Nobody dying goes to work any more, and a new widow or a new mother stays home.', try: 'Open someone seriously ill at ten in the morning: Day with them says home sick, never at work.' },
      { t: 'Friday games, the Fourth of July parade and the fair move a day when a storm or deep snow comes.', try: 'Slow on purpose: after a stormy Friday in the fall, the game in Catch up says it was moved to Saturday.' },
      { t: 'The plow has an order (his mother’s street first, Creek Rd last), and potholes break axles.', try: 'On a snow day, open the Map early in the morning: streets not plowed yet are white, and the line under the weather tile says which are done. The Town tab’s Streets card counts potholes open in spring.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
