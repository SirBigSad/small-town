// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'emerald4',
    title: 'Catch up as cards, and time you can feel',
    items: [
      'Catch up opens on “Since you left”, as a stack of cards. Your people come first.',
      'Babies, deaths, weddings, people coming and going, and police news each share one card. Little things come four to a card.',
      'Swipe or tap Next to the “All caught up” card. “See as a list” is still there.',
      'Skip a day or a week from the clock: the date flips, the sun and moon go round, and Roger sleeps.',
      'When he wakes, Roger tells you the biggest thing that happened. Tap “See what happened”.',
      'Not yet tried on a real phone, buzzes included. If something looks wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
