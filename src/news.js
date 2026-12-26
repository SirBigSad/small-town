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
    id: 'deep2',
    title: 'Real talk, and every animal is somebody',
    items: [
      { t: 'Every talk you read really happened. Listen in, or pick two people at a place, and read what was said and what it changed.', try: 'Open the diner’s page in the morning. Look for “Said here today” and tap a row. Then tap “Pick two to hear” and tap two faces. Do the lines fit the two of them, and is every line easy to read?' },
      { t: 'Friends pick up where they left off. They ask what the doctor said, how it went at the bank, whether the job came through.', try: 'Open a few people and look on the Now tab for “Last talked”, and now and then “Friends waiting to hear”. Tap a talk.' },
      { t: 'Everyone talks like themselves. They have a saying of their own and a word for people, and families sound alike.', try: 'On a grown-up’s Story tab, look under Little things for “Says” and “Calls people”. Then listen in on two or three people. Does it sound like different people talking?' },
      { t: 'Each place has its own talk: the diner in the morning, the salon on Thursday, the bar at night. See what is talked about there this week.', try: 'Open the diner’s page and find “Talked about here this week”. Tap one and read its story.' },
      { t: 'Half a sentence overheard can start the wrong story. Its page says it isn’t true, and lets you read what was really said.', try: 'After a few weeks of play, open the Town tab, tap “Only you know” and look for “Wrong stories”. Tap one, then “How it spread”. Is it clear what was really said, and who made up the rest?' },
      { t: 'Talk changes minds. Before a vote, see who changed whose mind, and where.', try: 'Open the town hall’s page when something is “On the table”. Look for “Changed minds”, then tap a person and read “Where he stands” on their Details.' },
      { t: 'Every dog, cat and horse is somebody: a breed, a coat, a temper, a face, and a body that goes gray. Tap one to open its page.', try: 'Open a household that has a pet (Homes, on the People tab, or a person’s Now tab). Tap the animal. Is its face right for what it is, and is the page easy to read?' },
      { t: 'Animals have a favorite person. When that person leaves or dies, they wait at the window.', try: 'On an animal’s page tap Life and look under “Who he loves” or “Who she loves”. Tap the favorite and see whether their Now tab says so too.' },
      { t: 'Follow a dog. See its day hour by hour, its whole life written out, the tricks it knows and who taught them, and the habit it never lost.', try: 'Open a dog’s page and tap Follow. Go to Today and find “Your animals”. Does what it is doing fit the hour? Open it again and tap Life and Family. Is it easy to read?' },
      { t: 'An old animal slows down before the end, somebody makes the last drive, and a little wood cross stays behind the house for the next family to find.', try: 'After a few weeks of play, look for an animal that is slowing down, or a house’s page with a little wood cross under “This house”.' },
      { t: 'The walk: people who walk their dogs at the same hour become friends, and now and then more. The Map shows the dogs out at the park.', try: 'Open a dog’s page and find “The walk”. Open the Map, drag the time to that hour and look at the park for a small dog. Tap it. Does it open the right page, and is it easy to hit?' },
      { t: 'Animals help people through hard times, and a dog that keeps away from someone gets noticed. Some cats have two homes and two names.', try: 'Open the diner’s page and look for “Cats out back”. Then open a few cats: one with two homes has an “Only you know” card.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
