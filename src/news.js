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
    id: 'real3',
    title: 'Money and houses',
    items: [
      { t: 'Your family name follows you: it helps or hurts at work, at the polls, with the in-laws and in front of a jury.', try: 'Open anyone: under the family line it says “The Hale name: well thought of”, “mixed” or “a hard name”. Tap it: People shows everyone born with that name. Then open the Town tab: Family names lists the best and the hardest, each with what the town brings up.' },
      { t: 'A head start: families with money help their children with a first place and a wedding, families with little start them with little, and grown children send money home to a parent getting by on little.', try: 'Open a young grown-up who moved out of the parents’ house, Story tab: look for “folks helped with the first place”. Open a home whose household sends money home: the row says “Sends home” and how much a month.' },
      { t: 'Luck: a scratch ticket, money from a relative nobody met, gravel under a farm, and the one who was supposed to be on that shift.', try: 'Skip a few months, then open Catch up: a windfall goes on the money card with the relatives who came asking. Tap it: “Out of the blue”, and whether the money was kept.' },
      { t: 'Houses cost what they are worth, prices follow the mill, and the bank lends the rest: its manager decides who gets a loan for a house, a shop or college, and the town remembers who was turned down.', try: 'Open a house on the Map: it says when it was bought, for how much, and about what it is worth now. Open Farmers Bank on the Map: it says who decides the loans and how many the bank holds. Skip a few months and look in Catch up for someone turned down at the bank.' },
      { t: 'Rent goes to a landlord with a name, who fixes the roof or doesn’t, and can put a family out. People move near their family and their work.', try: 'Open a rented house: it says who it is rented from, with a name to tap. A landlord’s own page says “Owns three houses on Creek Rd”. Open a household that rents: “Rent goes to” names them.' },
      { t: 'Old houses wear out, fires start where the wiring is oldest, a run-down house costs more to heat, and the council really repaves streets.', try: 'Open a house that says “Needs work” in gold, then Streets on the Town tab: the worst streets are dashed on the Map.' },
      { t: 'Houses remember who lived there: a fire, the creek coming in, a death, children’s pencil marks on a doorframe, and “the Weems place” long after the Weems are gone.', try: 'Open an old house on the Map: This house lists what it has been through and every family who lived there, with the years.' },
      { t: 'The creek below the mill: dead fish, sick neighbours, and a fight with the mill.', try: 'Slow on purpose: when the mill runs hard for years, look for dead fish in Catch up, and later a creek-side family taking the mill to the council.' },
      { t: 'Names repeat the way real names do: popular names, Juniors, and no Jayden born in 1962.', try: 'Open People, sort A to Z, and look at the names by age: the old folks have names like Ruth and Earl, the children names like Liam and Harper, and a few boys carry their father’s name with Jr.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
