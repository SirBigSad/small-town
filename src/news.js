// Small Town: what is new in this build. Shown once on the Town screen after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'stage5',
    title: 'Keeping towns safe',
    items: [
      'Restore points: before every reset, skip ahead and long catch-up, a dated copy of the town is kept. Go back to one from More, Your towns.',
      'Several towns: keep this town and start another, then switch between them. A kept town waits just as you left it.',
      'Save the town to a file, and open a town from a file: for a new phone, a friend, or a bug report.',
      'Town codes: share a short code and a friend gets the very same town, the same people and the same past.',
      'Town health check: in Your towns. It checks the town, its save and whether Rewind will give the same town.',
      'If a day ever goes wrong, the app says so and can share the details with whoever looks after it.',
      'Lighter saves: people who died more than 30 years ago keep a short record, so very old towns save and open faster.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
