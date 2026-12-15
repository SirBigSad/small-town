// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'emerald2',
    title: 'Arriving, and Meet the town',
    items: [
      'A new start screen under a night sky. Roger says hello and helps you name your town.',
      'Watch the town build itself while its sixty years are written: the year rolls on, roofs go up and windows light.',
      'Meet the town: swipe through everyone, one card at a time, home by home. Or start with the 12 who matter most.',
      'Swipe up, or tap Follow, to follow someone. A secret hides under gray bars until you tap it.',
      'Roger points out who is family to who, and cheers when you have met 25, 50 and 100 people.',
      'Jump to any home, or stop and carry on later. A “Meet the town” row on Today and People keeps your place.',
      'Already have a town? That row is there for you too.',
      'Not yet tried on a real phone: the buzzes, the swiping and how the cards fit a phone screen. If something feels wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
