// Small Town: what is new in this build. Shown once on the Town screen after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'build10',
    title: 'Build 10: deeper lives and a deeper town',
    items: [
      'Towns now play out differently. Your town carries on from where it is under the new rules, and Rewind replays it under them too.',
      'Marriages can come apart in two steps: one moves out, then they get back together or divorce. After a divorce the children go with one parent, and the other has them some weekends.',
      'Jail from the family’s side: visiting day, money short at home, talk at school, and who opens the door when they get out.',
      'The mill can get into trouble: short weeks, talk that it’s closing, a packed town hall, a sixty-day notice, and lean years if it shuts. When it reopens, it calls back its own people first.',
      'A Dollar Barn hurts the Main St shops and starts a Shop Local pledge. A second shop can open on Main St and start a price war.',
      'The bypass has two endings: stop it with a petition and it becomes a legend, or the highway shops fade.',
      'Families feel hard times in their pay: short weeks, fewer hours, tight months with the reason why, and second jobs.',
      'The town keeps growing: new streets are staked out, show dashed on the map while they are graded, and open with a ribbon cutting. Builders put up houses to sell.',
      'Houses go up for sale when a family leaves, and an empty family home can stand while the children argue over it.',
      'Kids take the driving test, babies are named for family (“Glenn Hale Jr.”, “Little Rose”), names follow the times, and step-family shows on the Family tab.',
      'Talk follows the hour, the weather, the place and the town’s week, and people bring up days they shared. Diaries are in people’s own words.',
      'Pets with a history and graves out back, letters from college kids and soldiers, the fire department’s pancake breakfast, a girls’ basketball team, and money raised after a disaster that names who gave.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
