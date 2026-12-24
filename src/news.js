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
    id: 'real7',
    title: 'Wants, the drink, care and endings',
    items: [
      { t: 'Everyone grown keeps one big dream for life. Some make it; some quietly give up.', try: 'Open anyone between 20 and 55, then Details: the Wants card says the dream of a lifetime, since when and how many times they tried, and what they want for now. Open someone over 60 who gave up: a Regrets card under Only you know.' },
      { t: 'Getting sober has a turning point, a Tuesday meeting at the church and a sponsor.', try: 'Open the Town tab, Circles, and the Tuesday meeting: it says Members are private, then under Only you know who comes and who sponsors them. Open someone sober: “Sober since …” under their name opens the day it happened.' },
      { t: 'Being sick costs money now: insurance through the mill, the school or the town hall, doctor bills every month for those without (Medicare takes most of it from 65), a truck sold to pay them, and a benefit supper when the money runs out.', try: 'Open News and look for a benefit supper: its page lists who came and who gave the most. Open the household page of someone sick to see the money go.' },
      { t: 'The last weeks: the dying send for the ones they fell out with, children come home or don’t, and some tell the truth at last. Last words on the death’s page.', try: 'Open someone seriously ill, Now tab: under Only you know, The last weeks. After a death, its page shows the last words and to whom.' },
      { t: 'Somebody looks after Mom: the carer is picked the way families pick, some leave work to do it, and the will remembers who did.', try: 'Open someone old or sick: “Looked after by …” on the Now tab, and on the carer’s page “Caring for her mother since …”.' },
      { t: 'When someone is laid up, the town decides who brings the soup, and remembers.', try: 'Open someone just home from the hospital or just widowed: Who came by on the Now tab, with what each brought. A life in numbers counts the dishes taken to a family after a death.' },
      { t: 'Who comes to the funeral sums up a life: about how many came, the six pallbearers, and the one who stayed away. Casseroles on the porch for a week after.', try: 'Open News after a death and wait for the funeral (three to five days, never a Sunday): its page says about how many came, shows the pallbearers with their faces and anyone who wasn’t there.' },
      { t: 'Feuds are handed down: two families who can’t stand each other, children raised to hate the other name, a shop one side won’t go into, a wedding at the town hall with the fathers home, and a grandchild who ends it.', try: 'Open the Town tab, Bad blood: Family feuds at the top, each with the year it began and how. Open a young person from one of the families, then Details: Shaped by says “Raised to hate the …”.' },
      { t: 'Who dies, and when, now matches real towns: women outlive men, and in the early years some babies are lost.', try: 'Open News, Past years, and a decade in the 1960s or 1970s: a baby’s death says how old in weeks or months, never “aged 0”, and Roger only stays close.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
