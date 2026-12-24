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
      { t: 'Some children have another father than the one they know. It may come out on a deathbed, in a will, at the clinic or never.', try: 'Open the Town tab, Only you know, and the Whose child chip. Open one, then the child’s People tab, Family: “Father (by blood)”.' },
      { t: 'Some newcomers have something behind them that they don’t mention.', try: 'The same Whose child chip: look for “did six years in prison before coming here”.' },
      { t: 'People who moved away keep living, and write home.', try: 'People tab, the chip Moved away. Open a few until one shows “A life away”, and read the letters in order.' },
      { t: 'Class reunions at ten, 20, 25, 40 and 50 years, and every class has its list on the school’s page.', try: 'Open the school and scroll to “Class of”. Tap another year. Then tap a name, their Story tab, and the “Class of” chip.' },
      { t: 'Teenagers have their crowd, a first car and Friday nights on Main.', try: 'Look at the Map on a Friday between 9 and 11 pm: little cars on Main St, unless the weather is bad.' },
      { t: 'Kid crazes sweep the school and go out of style; grown-ups still slip into the slang they had at sixteen.', try: 'Open the school’s page: “This year” shows the craze when there is one.' },
      { t: 'When someone goes missing, the whole town looks.', try: 'This comes along every five years or so. When Catch up says the siren went, open the story and look at who went looking.' },
      { t: 'Growing old: the car keys, a neighbor bringing supper, and Pleasant View, the nursing home in Milford.', try: 'Open someone over 80. The Now tab may say “Doesn’t drive any more” or that someone brings supper.' },
      { t: 'Some homes are hard ones. Only you know, until a neighbor, a sister or the police step in.', try: 'Town tab, Only you know: look for the chip Behind closed doors (most towns have none or one). Check that the words are plain and that Roger says nothing.' },
      'The council looks at where the town’s money is heading before it cuts or raises a tax.',
      { t: 'Lives keep real timing: people marry younger in the early years and later as time goes on. They retire at the age of their day, and odd lives stay rare.', try: 'Open someone retired: under the name it may say “Retired in 1994”. Then News, Past years: open a wedding of the 1970s and one of the 2010s, and compare the ages.' },
      { t: 'Two churches: families sit together on Sunday, marry at the bride’s church, and sometimes walk out.', try: 'On a Sunday at 10 or 11, open the Map and tap each church. The families there should be together, children with a parent. Then read Sits together and Stopped coming on the church’s page.' },
      { t: 'Decoration Day: who tends the graves, and who nobody comes to see.', try: 'Skip to the last Monday of May. Today has a card for it; tap it and look for “Flowers this year” and “Nobody comes” on the graves.' },
      { t: 'The town’s mood changes what people do: a frightened town has fewer babies and new shops, a proud one more weddings.', try: 'Look at Town mood on Today. Under the word it says what it is about. Tap it to read what happened.' },
      { t: 'A real football season with a schedule and names, and fair week with the 4-H auction and summer jobs.', try: 'In September, open the Town tab and find This season: tap a game and a name. On a Friday, look for Friday night lights on Today. In the second week of August, look for Fair week.' },
      { t: 'A time capsule buried 25 years ago is opened in a few years: watch for it.', try: 'Open the town hall’s page and look for Under the flagpole: it says when. Skip to that day (the first Saturday of the summer or later), open the story and read what was in it.' },
      { t: 'Farms are family land through good years and the 1980s, and the mill hands can strike.', try: 'On the Map, tap a farm on the county road and open its page: The land says how many acres and since when. Then open the mill and look for The union. A strike is rare: when there is one, Today counts its days and the Map shows the picket line at the mill.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
