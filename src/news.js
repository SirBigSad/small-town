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
    id: 'deep6',
    title: 'Bodies, habits and talk that lasts',
    items: [
      { t: 'Bodies: sleep, weight, fitness and pain move with life, and tired people make mistakes.', try: 'Open a grown-up’s page and find “Body” on the Now tab. Does it fit their life (a new baby, a layoff, a bad back)? Tap “What started it” if it’s there. Does it open the right day?' },
      { t: 'Old injuries have a date and a cause, and come back as a limp or a new knee.', try: 'Open a few people over 50 and tap Story. Do any have “Old injuries”? Tap one. Does it open the day it happened?' },
      { t: 'Colds and flu spread through real rooms, and some people put off the doctor too long.', try: 'In winter, look on Today for “Flu is going around” and tap it. Then open someone who is down with it. Can you tap back to who gave it to them?' },
      { t: 'Habits form and break; quitting takes a few tries.', try: 'Open a few grown-ups and look for “Habits” on the Now tab. Follow someone who is off cigarettes, then tap Roger on Today a few times. Does he say what day it is?' },
      { t: 'The list on the fridge, and what it costs to put things off.', try: 'Look for “On the list” on the Now tab of a few people. Does it fit their life? Tap “Why it’s there” if you see it.' },
      { t: 'People notice each other: a cough, a limp, lost weight. Sometimes they get it wrong.', try: 'On News, look for a story that starts “… thinks … looks sick”. Tap through to the rumor. Does it say what was really going on?' },
      { t: 'Every feeling has reasons you can tap, and some never fade.', try: 'Open Town, Bad blood. Does each card say how long it will last? On a person’s People tab, tap somebody they can’t stand. Do the reasons make sense, and does “See it” open the right day?' },
      { t: 'Arguments climb step by step, from a grumble to a shove. Afterwards nobody tells it the same way.', try: 'Open an argument on somebody’s Story tab and read “How it went”. Does it sound like two real people? Then open a wreck or a divorce and read “How people tell it”.' },
      { t: 'Running jokes: one bad day at the fair and the town is saying “pulling a Gary” for twenty years.', try: 'Open Town, Sayings. Tap “See the day” on one.' },
      { t: 'Words stick: promises, predictions and sharp lines come back, and the Ledger checks.', try: 'Open the mayor, tap People and look for “Said”. Tap a line. Does it open the day it was said?' },
      { t: 'Read the speech at funerals and weddings.', try: 'Open a funeral in the News, tap “Read the speech”. Did those two really share what it talks about?' },
      { t: 'The supper table, and the thing someone keeps not saying.', try: 'On somebody’s Now tab, tap “Supper at the …” under their day. Do they talk about the day they really had? Now and then somebody has “Hasn’t told … yet” there too. Does it fit their life?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
