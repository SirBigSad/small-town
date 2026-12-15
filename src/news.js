// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'y1',
    title: 'Test it on your own phone',
    items: [
      'Hold any line or row that feels wrong for a moment to flag it, with a note; the flag keeps the moment.',
      'If the app crashes or freezes, it keeps a diary and offers to send it next time.',
      'Settings, Testing: send your whole town to be checked on a computer, in one file.',
      'The Town health check can now test that this phone makes the very same town as the computer.',
      'Small fixes: people move into the apartments, a fundraiser names each family once, a diner no longer opens in its own old building, and the names after a skip fit on a small screen.',
      'Not yet tried on a phone.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
