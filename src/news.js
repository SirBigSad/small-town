// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'emerald3',
    title: 'People and stories with depth',
    items: [
      'Under every name: who they belong to, with faces you can tap, and gold tags for Mayor, Council and owners.',
      'Moods that fit the life, and grudges in plain words you can tap.',
      'The Story tab tells a whole life, and why each thing happened.',
      'A story page shows who it touches and what came of it. Past years has a card for each decade.',
      'Town tab: Only you know (secrets sealed until you tap), Bad blood, and Town at a glance.',
      'Not yet tried on a real phone. If something looks wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
