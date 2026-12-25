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
    id: 'real11',
    title: 'The world comes to town',
    items: [
      { t: 'Weather with a memory: record years, droughts that last, floods that leave marks.', try: 'Tap the weather tile on Today: at the bottom are the town’s records and what the last years were like. Then open a house on Creek Rd and look for “Flooded” with the years under This house.' },
      { t: 'Where you were when: the moon landing, the towers, lockdown. The town remembers where everybody was standing.', try: 'Open someone over 65, then their Story tab: “Where they were” lists the big days. Tap one to see where the whole town was.' },
      { t: 'The draft and the boys who went: numbers drawn on television, letters, the ones who came home quieter, and a stone in the park.', try: 'In News, Past years, open 1969 and find the draft lottery. A town that lost someone has the names on the stone, on Founders Park’s page.' },
      { t: 'Small talk uses real numbers: prices from when they were young, the worst winter they lived through.', try: 'Open the diner’s page and tap Listen in, on a few different days, when someone over 60 is there.' },
      { t: 'Televisions, party lines and phones arrive one house at a time, and manners change by decade.', try: 'Open any house: Belongings says what it has. On Today, “Who has what” counts the homes. Then open someone over 70, Details, and look for “Thinks it’s a scandal” under what they have heard.' },
      { t: 'Main St against the world: the supercenter, chain stores, a bank bought from outside, and services the county takes away.', try: 'On the Town tab look for “What the town has lost”. Then open Work and money and scroll to “What came from outside”.' },
      { t: 'Newcomers come for a reason and stay “not from here” for years; strangers pass through on Route 9.', try: 'Find a family that moved in lately: under the name it says when they came and why. Then open the diner’s page and look for “Regulars from the road” (not every town has one right now).' },
      { t: '2020 has its own chapter in Past years.', try: 'In News, Past years, scroll to the 2020s and read the 2020 chapter: who came home, church in the parking lot, the masks. Tap a row.' },
      { t: 'Town at a glance shows who came and went each year, and why.', try: 'On the Town tab, look under the ring at the top: ten small bars up and down. Tap a year to see who came and who left, with the reason over each group.' },
      { t: 'Young people leave for work and school, and some come home in their thirties with children.', try: 'Open a few of those years and look for “Left for work”, “Left for school” and “Came for family”. Tap a row to read what happened.' },
      { t: 'Bad curves earn names, and the council may put up a guardrail; some places are named for the people we lost.', try: 'Open the Map and look for small slanted names, like “Raines Bend” or “Tibbs Field”. Tap one to see where the name came from.' },
      { t: 'Old stories need someone to tell them.', try: 'On the Town tab open Legends: each one says who tells it now, and how many who were there are still here.' },
      { t: 'The Ledger has an editor with opinions, letters and classifieds.', try: 'Open News: the editor’s name is under the name of the paper. Tap it. Then scroll down for an editorial (it shows for a month), letters and Classifieds, and tap one of each.' },
      { t: 'The grocery’s board by the door: trucks for sale, suppers, lessons and houses for rent, each with its story.', try: 'Open the grocery’s page on the Map and look for “The board by the door”. Tap a card: it opens the story, the place or the person behind it.' },
      { t: 'Photographs hang on walls; tap one to see where everyone is now.', try: 'Open the school’s page on the Map, or the house of a couple who married here, and look for “On the wall”. Tap a picture, then a face in it.' },
      { t: 'Faces change as people live: glasses, a cast, grey hair.', try: 'Open someone over 60, then their Story tab, and slide along “Through the years”.' },
      { t: 'Faces show a life: weight, grey hair, a beard, the haircut the week the papers came.', try: 'On the People tab look for a gold ring, a police star, an apron or a cane. Does each one fit the person?' },
      { t: 'Each census now compares the town with other small towns then, and says why it’s different.', try: 'On the Town tab, under History, tap Towns like ours. Tap the years at the top. Does each page fit the screen, and does a cause open when you tap it?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
