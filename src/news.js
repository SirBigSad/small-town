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
    id: 'deep8',
    title: 'Animals with a family',
    items: [
      { t: 'Litters and bloodlines: dogs and cats have a mother and a father, and pups go down the street.', try: 'Open a few dogs and tap Family. Is there a mother, a father or a litter? Tap one of the pups. Does its page say whose litter it came from?' },
      { t: 'Who gets the dog in a divorce, and the dog that walks back to the old house.', try: 'Open a divorce in the News or on somebody’s Story tab. Does it say who got the dog? Tap the dog and look at Homes on its Life tab.' },
      { t: 'From a chain by the shed to the foot of the bed: how the town keeps its animals changes with the years.', try: 'Open a dog and find “Sleeps” on its Now tab. Does it fit the day written out above it?' },
      { t: 'The vet bill and the choice: what it costs, who they borrow it from, or letting the animal go.', try: 'Open a few older dogs and look under On record on the Life tab. Is there a vet bill? Does it say what it cost, what they had, and what they did?' },
      { t: 'Lost dogs: posters, kids searching, a card on Today counting the days.', try: 'Follow a few dogs and skip past the Fourth of July or a storm. Does a card on Today count the days, with where the dog is for you alone?' },
      { t: 'Bites, barking and hens: bad blood over a dog, and the leash law.', try: 'Open the Town tab, then Bad blood. Is somebody holding a grudge over a dog? Tap it. Does it say what the dog did, and whether there was a fence?' },
      { t: 'The town dog with five names, the shelter, and the officer the kids don’t like.', try: 'On the Town tab, tap the line called Animals. Does it say how many dogs and cats there are, who is at the shelter, and what people call the town dog?' },
      { t: 'On the book: shops carry families through hard months, and a tab forgiven at a death is remembered for generations.', try: 'Open the grocery and tap The books. Does it say how many families are on the book, with their names for you alone? Tap one. Does the household’s page say what it owes?' },
      { t: 'Where you shop says who you are: cousins, grudges and price wars.', try: 'Open a shop and tap Regulars. Does it say how many homes shop there? If the town has two of the same shop, tap the button that colors the Map. Can you tell the colors apart?' },
      { t: 'Payroll on Friday, a cooler that quits in July, and the score in the window.', try: 'Open the diner. Is there a card called In the window with a score? Tap The story. Does The building list the machines and how old they are?' },
      { t: 'Weddings and funerals ring the till at the bakery, the florist and the salon.', try: 'Open a wedding or a funeral from this year. Does it list what was ordered in town, and what it cost?' },
      { t: 'What is said at the counter, the rules of the bar, and the night each one began.', try: 'Open the grocery and tap a name on the till tape. Does it say what was said, and by whom? Then open the bar and look for House rules. Tap one. Does it show the night?' },
      { t: 'Shops handed over on a handshake, ten years of payments, and a sign that keeps the old name.', try: 'Open a few shops and tap The story. Does Its whole life say who opened it, who bought it, and how it did?' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
