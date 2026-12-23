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
    id: 'real5',
    title: 'The year at home',
    items: [
      { t: 'Holidays: school’s out at Christmas, the mill shuts, and families gather at Grandma’s table.', try: 'Skip to Thanksgiving: Today lists the biggest family tables. Tap one after four in the afternoon: the Map shows the house with the family inside. Open someone at a table: the People tab says “Thanksgiving at” and the host.' },
      { t: 'At the table: a new husband or wife the first time, an empty chair, a fight over the pie, and a family that splits into two dinners after the will.', try: 'After Thanksgiving, open Catch up: the family stories from the day are there with Roger’s lines.' },
      { t: 'Round birthdays and big anniversaries: who came, who called from away, and who forgot (the will remembers). At sixteen, the driving test that week.', try: 'Follow someone with a round birthday coming up: Coming up on Today and their Now tab say “Turns 80 on Saturday”. After the day, Catch up shows who came.' },
      { t: 'Somebody notices: an old person living alone who falls at home is found by the coffee crowd, a regular at the same place or a neighbor. Someone nobody looks in on may not be found for days.', try: 'Open a death of someone old who lived alone: when it took days to find them, the story says so and who found them.' },
      { t: 'Opening day of deer season, harvest and the July shutdown: the mill short-handed on the Monday, a buck on the diner wall, a first deer, students on the farms in the fall, and mill families away for a week in July.', try: 'Skip to the first Saturday of November: Today shows Opening day and who is at deer camp. Open the diner on the Map: On the wall lists the bucks. In the first week of July, Today says the mill is closed for shutdown week.' },
      { t: 'Council fights start with a real incident: a dog bite, a rooster, a clipped bike, a fall on a broken sidewalk. A failed issue rests for five years, and a council member in a scandal can be recalled.', try: 'Open the town hall from the Map: an issue on the table says “Raised after” with the story that brought it up, and the two families on each side.' },
      { t: 'Weddings fall on Saturdays, mostly June to October, more babies come in late summer, and winter is hardest on the old.', try: 'Open Coming up a few times over a year: most weddings read Sat, and most fall between June and October.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
