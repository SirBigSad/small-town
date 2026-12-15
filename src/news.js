// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'emerald3',
    title: 'People and stories with depth',
    items: [
      'Under every name: who they belong to (“Married to Kathy · Dad to Travis”), with faces you can tap, and gold tags for Mayor, Council, owners and the town’s top jobs.',
      'Moods that fit the life: Bitter, Newlywed, Staying dry, “Tired, happy”. Never from a secret.',
      'Grudges in plain words, with names you can tap: “Hasn’t forgiven her sister Kim since Mom gave Kim the garage (2025).”',
      'The Story tab tells a whole life: grandchildren, family deaths, and why each thing happened.',
      'A story page shows who it touches and what came of it. The paper has real headlines, and Past years has a card for each decade.',
      'Families show what is going on in each home, the busiest first.',
      'Only you know: secrets in groups (Affairs, Money, Health, Crimes, Family) with your people first. Each stays sealed until you tap it.',
      'A Bad blood page: every grudge and feud in town, grouped by what started it.',
      'Town at a glance, on the Town tab: everyone who lives here and where they spend the day. Tap a group to see who.',
      'Not yet tried on a real phone: how these pages fit a phone screen and the buzzes. If something feels wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
