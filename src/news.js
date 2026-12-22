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
      { t: 'Snow days, ice, power outages and heat waves that people really live through: kids on the sledding hill, families sleeping at the church, neighbors carrying heaters over, and the old checked on in the heat.', try: 'In winter, skip days until the Today screen says “No school today”: open a child, Day with them shows the sledding hill or home, not school. If the power goes out, the line under the weather tile names the street.' },
      { t: 'Tomorrow’s weather is never wrong: the weather tile and the forecast say what tomorrow will really be.', try: 'Read “Tomorrow” under the weather tile, skip a day, and check the weather is what it said.' },
      { t: 'Nobody dying goes to work any more, and a new widow or a new mother stays home.', try: 'Open someone seriously ill at ten in the morning: Day with them says home sick, never at work.' },
      { t: 'Friday games, the Fourth of July parade and the fair move a day when a storm or deep snow comes.', try: 'Slow on purpose: after a stormy Friday in the fall, the game in Catch up says it was moved to Saturday.' },
      { t: 'The plow has an order (the driver’s mother’s street first, Creek Rd last), and potholes break axles.', try: 'On a snow day, open the Map early in the morning: streets not plowed yet are white, and the line under the weather tile says which are done. The Town tab’s Streets card counts potholes open in spring.' },
      { t: 'The mill runs shifts when orders are good. Night hands sleep at noon, earn a little more, and some marriages feel it.', try: 'Open a mill hand: the job line says “second shift” or “nights”, and Day with them on a weekday shows the night shift and sleep in the day.' },
      { t: 'Commuters feel the price of gas, and some carpool.', try: 'Open someone who drives to work out of town: the People tab may say “Rides to work with” and a name.' },
      { t: 'Night is a real time: the map shows who is up at 3 am, and why.', try: 'Set the Map to three in the morning: a few windows are lit, and tapping a lit house says who is up and why.' },
      { t: 'Old hands train the young ones, and a long career ends with a last shift.', try: 'Open a mill hand hired in the last few years: under Usually the Now tab says “Trained by” and a name. The mill’s staff list says “has trained 2” beside the old hands.' },
      { t: 'The weeks after a big change: newlyweds, new babies, the first months of retirement, a sign in the yard for small engines.', try: 'Open someone just married or just retired: the mood says Newlywed or Adrift, and their quote and diary are about it. On the Map a small gold sign marks a side shop.' },
      { t: 'Every child has gifts; whether they grow depends on who shows them (Only you know what was wasted).', try: 'Open a child of ten or so: the Story tab’s Gifts card says what they have a gift for and who is showing them how.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
