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
    id: 'real6',
    title: 'Secrets and talk',
    items: [
      { t: 'The town never forgets: old talk comes back at the worst time.', try: 'Open the Town tab: under Town at a glance, tap Old talk and open someone on the list. Their Details page lists the old talk people still remember, faded. Around an election, Catch up may show someone asking a candidate if they remember a certain year.' },
      { t: 'Secrets told to a friend can come out when the friendship breaks, and people lie: a denial, a rumor planted on a rival.', try: 'Open someone with a secret of their own: on their Now tab, under Only you know, the secret says who they told (“Told Kim in 2026”). Open Bad blood: a friend who told everyone says they told a secret.' },
      { t: 'Somebody always notices a truck, and somebody can use what they know to change a vote.', try: 'Open the Town tab, then Only you know: look for a story that began with someone noticing a truck. Open a council member with a secret: under Only you know on the Now tab it may say who has something on them, and how they voted.' },
      { t: 'Break-ins and fires have witnesses and alibis, and the officer knows your dad.', try: 'Open the Town tab, Crime and courts, and a break-in: the case file lists Witnesses, with an Only you know mark on one who couldn’t have seen it. Open a police officer: Only you know may say how many drunk drivers they let off.' },
      { t: 'Who can see whose porch matters: a hedge after a fight blocks the view.', try: 'Open a house on the Map: This house says what you can see from the kitchen window. The household page says what is in the driveway, with its color.' },
      { t: 'Some people get a name that sticks, and the town has its characters.', try: 'Open the Town tab: under Characters, open the town drunk, the crank, the busybody, the storyteller or the saint. Their page says Town character under the name. Open someone the town calls “The one who…”: the line under the name opens the story; when it was never true, Only you know says so.' },
      { t: 'Diaries tell the story people tell themselves: tap Not how it was.', try: 'Open the diary of someone who drinks hard or is having an affair (Only you know lists them) and look for a line with a Not how it was tag. Tap it: it opens what really happened.' },
      { t: 'What people say about someone, and why they disagree.', try: 'Open anyone with a few friends and an enemy, then their People tab: What people say has a line each from a friend, someone who can’t stand them, someone at work, family and someone who only heard the talk. Tap a face to open that person.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
