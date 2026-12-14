// Small Town: what is new in this build. Shown once on the Town screen after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'build9',
    title: 'Build 9: keeping towns safe and easier to use',
    items: [
      'Restore points: before every reset, skip ahead and long catch-up, a dated copy of the town is kept. Go back to one from More, Your towns.',
      'Several towns: keep this town and start another, then switch between them. A kept town waits just as you left it.',
      'Save the town to a file and open it again, or share a short town code so a friend gets the very same town.',
      'Town health check, and a bug report to share if a day ever goes wrong. Very old towns also save and open faster.',
      'Text size: follow the phone or pick a size, in Settings.',
      'Sheets close with the × at the top or a swipe down.',
      'A “?” on each screen opens the guide at the chapter about it, and the guide remembers where you stopped.',
      'Long lists show their first rows, with Show more at the bottom.',
      'The whole-town map: tap any block to zoom in there. Show on the map from people, places and homes.',
      'Search finds people by nickname, job, the way they are, their circle and your notes.',
      'Notes and pins: write a note on anyone and pin anything to the Town screen. Who to watch suggests people in a new town. Rewind keeps your follows, notes and pins.',
      'Calmer screens at fast speeds: only what changed is redrawn.'
    ]
  };
  // The same list as plain text, for the Releases page.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + x).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
