// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'real0',
    title: 'Real years, real money',
    items: [
      'Money now looks like its year: coffee was a dime in 1966, and a story from 1971 shows 1971 prices.',
      'The town’s money over the years is shown in each year’s dollars, with what that is today.',
      'Headlines read like a paper, and the Ledger leads with the biggest story of the week.',
      'Talk rings truer: nobody tells you their own news as gossip, old-timers remember what coffee cost, people grumble about prices only when they went up, and a parent won’t believe a rumor about their own child.',
      'A new chapter in the guide: The years going by.',
      'Building work you can’t see yet: the town is ready for the bigger changes coming next.',
      'Not yet tried on a real phone. If something looks wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
