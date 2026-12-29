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
    id: 'deep10',
    title: 'Money at the kitchen table',
    items: [
      { t: 'Paydays: some come late, and the tab goes unpaid that week; some keep a coffee can.', try: 'Open somebody who works and look for Money on the Now tab. Does it say what is in their pocket and when they are paid? Skip a few days past a Friday. Does the number change?' },
      { t: 'The kitchen-table month: when money runs short, a family chooses how to get through.', try: 'Open a few households and look under What this house has seen for a line that ends “to get through” and a month. Tap it. Does it show what was in the bank, the bills, and what else they could have done?' },
      { t: 'Things with a past: Dad’s watch, the quilt, the rifle, pawned, fought over, found at an estate sale.', try: 'Open a few people and look for Things on the Now tab. Tap one. Does it list everybody who has had it, and does tapping a name open that person? Tap Back. Are you where you were?' },
      { t: 'Moving day and estate sales: who carried the couch, and who bought the kitchen table.', try: 'On Today, tap the magnifier and search for “estate sale”. Open one. Does it list what sold, to whom and for how much?' },
      { t: 'The kitchen-table month, bill by bill, for the households of people you follow.', try: 'Follow somebody and open their household. Is there a card called The kitchen-table month? Can you read every line without the numbers running into the words?' },
      { t: 'Cars and trucks with a whole life, from new to on blocks.', try: 'Open a household and tap the truck in the driveway. Is there a drawing of it, and a list of everybody who has had it? Tap Back. Are you where you were?' },
      { t: 'Papers: invitations, notices, wills and the Christmas letter that leaves things out.', try: 'Search for “wedding” and open one. Tap Papers. Does a card slide up with the invitation on it, and does it close again?' },
      { t: 'What’s for supper: family dishes, beans in a bad month, and the chili nobody can make since Grandma died.', try: 'Open a household and look for Family dishes. Tap Supper there a few nights running (skip a day in between). Does the same family dish turn up now and then?' },
      { t: 'Who does what in the house, and what an unfair split costs.', try: 'Open the household of a married couple. Is there a card called Who does what? Tap a name on it. Does that person’s Now tab have a card called Around the house?' },
      { t: 'Gardens and jars that carry a family through winter.', try: 'On the Map in summer, look for a house with rows of green in the yard and tap it. Is there a card called The garden, and does it say who keeps it?' },
      { t: 'Deer, coyotes and raccoons, and the big buck nobody gets.', try: 'Open the Town tab and scroll to Out in the woods. Can you read every line, and does tapping a hunter’s name open that person?' },
      { t: 'Farms with real herds: calving nights, the milk check, the sale that ends it.', try: 'On the Map, tap a farm and open it. Is there a card called The herd, with how many cows and the last milk check? In March, set the clock to 3 in the morning. Is there a light at a farm?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
