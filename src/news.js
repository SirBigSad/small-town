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
    id: 'deep4',
    title: 'Shops and houses, inside out',
    items: [
      { t: 'Shops keep real books: what came in, what went out, and why, over thirty years. The town hall’s page shows where last year’s money went.', try: 'Open a shop from the Map or the Town tab, Businesses, and tap “The books” along the top. Do the lines make sense, and is it plain why the month was good or bad?' },
      { t: 'Shops have hours and a roster, and a short drawer gets noticed. When someone dies, there’s a note on the door.', try: 'Open the diner’s page and find “Hours” on its Today tab. Then open the Map and drag the time to the evening. Do the shut shops go dark, and has everybody gone home?' },
      { t: 'Shelves run low, and a storm can empty them: salt, bread and milk go first. Shops buy from the farms and the bakery down the road when they can.', try: 'Open the grocery’s page and tap “Shelves” along the top. Find “Comes from”. Tap a name under “Comes from”. Does it open that place?' },
      { t: 'Everywhere people eat has a menu, a special today, and maybe a dish only one cook gets right.', try: 'Open the diner’s page and tap “The menu” along the top. Does the special make sense for the time of year, and do the prices fit the year?' },
      { t: 'Follow a shop: the till tape, who came in, who’s behind the counter, and an alert when it closes, burns or is robbed.', try: 'Open the diner’s page, tap Follow, then scroll to “The till” and pick Yesterday. Tap a name on the tape. Does it open that person? Is the diner on Today under “Your shops”?' },
      { t: 'Regulars have a usual, and the server knows it.', try: 'On the diner’s page tap “Regulars” along the top. Does everybody have something, and does it sound like a real order?' },
      { t: 'Houses are made of parts that wear out: the furnace quits on the coldest night, the roof leaks after a storm, and some families have to live with it.', try: 'Tap a house on the Map and open its page. Find “The house”. Do the year it was built and the age of each part make sense?' },
      { t: 'Fires start for a reason, and the siren brings whoever can come.', try: 'Search News for “fire” and open one. Is there a card saying when the siren went, how many made it and when it was out?' },
      { t: 'A new kind of business, plumbing and heating, with a waiting list. Every repair has a name on it, and a cheap job fails again.', try: 'Open a house’s page and find “The house”. Under the parts that were fixed, tap the name of whoever did it. Does it open that person? If your town has a plumbing and heating shop, open it and find “Waiting on them”.' },
      { t: 'Hail storms and the crews who come after.', try: 'Search News for “hail” and open one. Is there a card with the roofs, the trucks and the insurance?' },
      { t: 'Step inside a house, room by room; see what the street sees.', try: 'Tap a house on the Map, open its page and tap “Step inside”. Do the rooms fit the family? Then zoom in on the Map: can you spot a basketball hoop, a ramp or smoke from the chimneys?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
