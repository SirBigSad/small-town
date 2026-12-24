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
    id: 'real9',
    title: 'Families, secrets and hard times',
    items: [
      { t: 'Babies don’t always come easy: some couples wait years, some lose one and tell almost no one, some have twins, and some adopt or take in children who lost their parents.', try: 'Open a married couple with no children, then People, Family: under Only you know it may say “Trying for a baby since …”, or “Lost one in …”. Look for twins: “Twin of …” is a chip you can tap.' },
      { t: 'A baby on the way before a wedding is news: the town talks, and some marry in a hurry.', try: 'Watch Catch up for someone who is expecting and not married, then follow the two of them for two months.' },
      { t: 'Teenagers can find themselves expecting at sixteen or seventeen, and the family, the school and the town find out what comes next.', try: 'This is rare, a few in sixty years. When you see one, check that the words are plain and kind, and that Roger says nothing.' },
      { t: 'Some children have another father than the one they know. It may come out on a deathbed, in a will, at the clinic or never.', try: 'Open the Town tab, Only you know, and the Family secrets chip. Open one, then the child’s People tab, Family: “Father (by blood)”.' },
      { t: 'Some newcomers have something behind them that they don’t mention.', try: 'The same Family secrets chip: look for “did six years in prison before coming here”.' },
      'The council looks at where the town’s money is heading before it cuts or raises a tax.',
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
