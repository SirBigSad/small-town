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
    id: 'deep12',
    title: 'The mill, line by line',
    items: [
      { t: 'The mill has named customers now, with contracts that run out. Losing the big one is why the short weeks come.', try: 'On the Map, tap the mill and open it. Does it list who it sells to, with a year for each? Is every line easy to read?' },
      { t: 'Three lines with their own machines. The old one is the one that hurts people.', try: 'On the mill’s page, look for The three lines. Do the words and the numbers on the right stay apart?' },
      { t: 'A safety board at the mill gate. The day it goes back to zero, the town feels it.', try: 'On the mill’s page, look at the big number on the safety board. Skip a day and look again. Is it one more?' },
      { t: 'Some jobs know things. The pharmacist, the teller, the bartender, the stylist and the plumber each keep what they have seen. Now and then one slips, and it costs the shop.', try: 'Open the page of whoever runs the pharmacy or pours at the bar and stay on Now. Is there a card called Known through the job? Does every line fit?' },
      { t: 'A list of bad checks by the register at the grocery, and a thank-you when one is paid.', try: 'On the Map, tap the grocery and open it. If By the register is there, do the names and the amounts stay apart? Most weeks it is empty.' },
      { t: 'Room 6 at the motel, for whoever just moved out. The register says who else has stayed, and why.', try: 'On the Map, tap the motel if your town has one and open it. Is every line of The register easy to read?' },
      { t: 'The garage: trucks waiting on parts, and a mechanic who knows who hit the deer.', try: 'On the Map, tap the garage and open it. Tap a truck under In the bays. Does its page say it is there?' },
      { t: 'Plans with real steps: save, find the shop, get the loan, give notice, open. Other people help, or stand in the way.', try: 'Open a few grown-ups on Now until you find a card called Plan. Are the steps in order, and does tapping one open what happened?' },
      { t: 'The borrowed ladder: things lent and never returned. After three years it is theirs, and nobody says so.', try: 'Look for Borrowed or Lent on a person’s Now tab. Does the line under Only you know say where the thing is?' },
      'Once in a long while a shop is robbed at closing. After it there is a buzzer on the door, and nobody closes alone.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
