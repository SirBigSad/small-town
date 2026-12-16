// Small Town: what is new in this build. Shown once on Today after an update, kept in Settings under
// What's new, and written on the Releases page by the cloud build (.github/workflows/build.yml reads this file).
// When a build brings something new: give it a new id and list the changes in plain words, one line each.
// An item is a line of words, or { t: the line, try: what to try on a phone }. The try lines are only for the tester's
// checklist (Settings, Testing, Tester); the Releases page and the What's new card show t alone. From this build on,
// every item that needs a phone to check carries a try line. An item may also name step: the id of a standing step in
// the Tester's Every build list (tools.js STEPS) that already asks the same thing; it is then asked once, there.
(function (ST) {
  'use strict';
  ST.NEWS = {
    id: 'real1',
    title: 'Real places',
    items: [
      { t: 'A shop that loses money for years now closes instead of hanging on. The hardware store counts its repair jobs, and the garage its truck work, so a shop living on them is not called losing money.', try: 'Open a few shops from the Map or the Town tab. None should say "Losing money" for more than about 24 months; one that did should close within a while, and its closing says how long it lost money.' },
      'Following someone never changes what happens in town any more. It only keeps more of their small moments for you.',
      { t: 'Neighbors are really next door now: friendships and feuds start on your street. A person’s People tab and a house’s page say who lives next door.', try: 'Open a house from the Map. Its page and the Map’s preview should say "Next door:" with family names you can tap. Open a grown-up living there: the People tab starts with Next door.' },
      { t: 'A family new to the street, from out of town or from across town, may get a pie or a casserole from next door. Until somebody comes by, their page says so under Only you know.', try: 'Find a family that just moved in (Catch up, comings and goings). If nobody has welcomed them, a grown-up\'s Now tab says "Nobody on the street has come by yet."' },
      'An old feud next door can end: when trouble comes to one house, someone kind next door may bring supper or shovel the walk.',
      { t: 'Settings has a Grown-up content switch: on, adult life is told as it is; off, softer words: no swearing, and an affair is a romance.', try: 'Turn Grown-up content off in Settings (under Words). Listen in at the bar for a while: no swearing, "heck" instead. Open Only you know on the Town tab: the chip says Romances, not Affairs. Turn it back on.' },
      { t: 'People have a usual: the same stool, the same booth, the evening walk with the dog, the Sunday grave visit. A person’s Now tab shows it under Usually, and a place’s page lists its regulars.', try: 'Open a few older people from People. Some should have a Usually list under Right now (for example "Weekday mornings: Coffee at the diner"). Tap one: the place opens and lists its Regulars.' },
      { t: 'When a place closes, its regulars scatter. When a regular dies, the others notice the empty seat.', try: 'Skip ahead a few weeks a couple of times and open Catch up. If a shop closed, its regulars scattering is in the comings and goings card, and Roger says the crowd has nowhere to go.' },
      { t: 'The map is the town: people sitting together are the ones who really talk. Arguments and good turns happen where the two of them were, and news travels through the diner and the bar. A person’s Now tab names who they are with, and a tie’s story starts with where they met.', try: 'Open a grown-up at the diner or the bar from the Map. Right now should name someone they know who is there with them. Open their People tab and tap a friend: the story may start with "Met at".' },
      { t: 'Tap a story to see where people heard it: the first 30 to hear it each say where and when.', try: 'Open Only you know (Town tab) and tap a secret that has spread. Rows say "Heard it at" a place, and a line over them says where most of the first ones heard it.' },
      'Teens go together only with other teens. A couple together before the older one turned 18, two years apart at most, may stay together.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
