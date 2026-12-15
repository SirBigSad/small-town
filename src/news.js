// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'emerald1',
    title: 'A new look: Emerald night',
    items: [
      'A new dark green look. The round button in the corner is gone: five tabs along the bottom, Today, People, Map, News and Town.',
      'Meet Roger, a small frog in a hat. He sits on Today and tells you real news from your town. Tap him for another line.',
      'The clock on Today says Live, Fast or Paused. Tap it for the Time sheet: speed, pause, or skip a day or a week.',
      'Catch up now opens from Today, and settles back on Today when you are done.',
      'Settings, records, notes and your other towns are on the Town tab.',
      'Tips sit on the page and never block it. Tap Got it to hide one. To see it again, tap the help button by the title.',
      'Taps now buzz the phone gently. Turn it off in Settings, along with Roger and moving parts.',
      'Search finds whole names properly, and finds married women by their old family name too.',
      'Not yet tried on a real phone: the buzzes and how the new look sits on a phone screen. If something looks wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
