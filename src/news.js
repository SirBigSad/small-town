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
    id: 'real2',
    title: 'Inner life',
    items: [
      { t: 'People weigh what they hear: a mother won’t believe it of her son, and some won’t believe a word of it even once everyone else does.', try: 'Open the Town tab, then Only you know, and open a rumor that several people know: under the versions, look for “Won’t believe it” or “Has doubts” with names. Open one of them, Details: under What she’s heard it says Won’t believe it.' },
      { t: 'Someone who won’t believe a story may stand up for the person it’s about, and say so to whoever told them.', try: 'After a few weeks of play, look through Catch up and the News for a line saying someone “won’t hear a word against” someone. Tap it: it names who stood up for whom and who told them.' },
      { t: 'Moods last. A grown-up’s page shows the last two years a month at a time, with a plain line such as “Lower than usual since March”.', try: 'Open anyone over 13, Now tab: under Usually, The last two years shows a row of bars and one line under it. Open someone grieving or out of work a long time: the line says lower than usual.' },
      { t: 'Someone in a long bad mood is never called Content, and their day with them has quieter words.', try: 'Find someone whose last two years say “Lower than usual”: their mood under their name is not Content or Doing fine, and Day with them has no “cheerful”.' },
      { t: 'Strain builds up and comes out: a temper lost at the council, a three-day drunk, walking off the job, or the truth told at last.', try: 'Skip a few weeks, then open Catch up: look for someone who walked off the job or told the truth about the talk. Roger has a line of his own for them.' },
      { t: 'Only you can see who is under a lot of strain, and what started it.', try: 'Open the shop owner of a shop in the red, Now tab: if they are under strain, an Only you know card says “Under a lot of strain” with what started it. Tap it to open that event.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
