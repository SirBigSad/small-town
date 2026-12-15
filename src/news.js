// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'real0',
    title: 'Real years, real money',
    items: [
      'Money now looks like its year: coffee was a dime in 1966, a story from 1971 shows 1971 prices, and the town’s money over the years shows each year’s dollars and what that is today.',
      'Headlines read like a paper and the Ledger leads with the week’s biggest story. Talk rings truer: nobody tells you their own news as gossip, old-timers remember what coffee cost, and a parent won’t believe a rumor about their own child.',
      'Wrecks happen at real places: the bend on the county road, the creek bridge, Route 9 by the feed store. Only a wreck at Main and Church brings up the stoplight.',
      'A burned or blown-down house stands empty on the Map while the family stays with kin or at the motel. Tap it to see whose it was. They move back in when it is fixed, with any baby born meanwhile and what the church raised for them.',
      'Lives fit their years: people who die in their sleep die at night, a weak heart is named when it gives out, hard times and the war years follow the real ones, more wives go out to work with each decade, and town hall weddings grow common only in later years.',
      'A new chapter in the guide: The years going by. And building work you can’t see yet: the town is ready for the bigger changes coming next.',
      'Not yet tried on a real phone. If something looks wrong, say so.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
