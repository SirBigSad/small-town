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
      { t: 'Moods last. The page of anyone 13 or older shows up to two years of moods, a month at a time, with a plain line such as “Lower than usual since March”.', try: 'Open anyone over 13, Now tab: under Usually, The last two years (The last year, in a new town) shows a row of bars and one line under it. Open someone grieving or out of work a long time: the line says lower than usual.' },
      { t: 'Someone in a long bad mood is never called Content, and Day with them uses quieter words.', try: 'Find someone whose last two years say “Lower than usual”: their mood under their name is not Content or Doing fine, and Day with them has no “cheerful”.' },
      { t: 'Strain builds up and comes out: a temper lost at the council, a three-day drunk, walking off the job, or the truth told at last.', try: 'Skip a few weeks, then open Catch up: look for someone who walked off the job or told the truth about the talk. Roger has a line of his own for them.' },
      { t: 'Only you can see who is under a lot of strain, and what started it.', try: 'Open the Town tab, then Only you know: under Health, look for “Under a lot of strain”. Tap the name, Now tab: an Only you know card says what started it. Tap it to open that event.' },
      { t: 'Grief has a shape: losing a child goes deepest, a long marriage deeper than a short one, and it fades over years, not weeks.', try: 'Open someone widowed in the last few years, Now tab: a “Still grieving” row names who, how they were related and how long it has been. Tap it to open the death.' },
      { t: 'The day comes round again: on the date someone died, the people who loved them go up to the grave, and their diary says so.', try: 'Skip a week at a time for a while, then open Catch up: among the little things, look for someone who went up to a grave, with how many years it has been. Open their diary for that day.' },
      { t: 'A low stretch is an illness now: it lasts while its causes do, and someone close may notice and help, or it may end in the hospital in Milford.', try: 'Open the Town tab, then Only you know, and tap someone under Having a bad time of it: on their Now tab an Only you know card says how bad it is, since when and what started it. Their mood reads Low (or Grieving, when a death is behind it).' },
      { t: 'People change after what happens to them, and you can see why: “Calmer after prison”, “Stopped going to church after Jamie died”.', try: 'Open someone over 50, then Details: look for “Why she’s like this” (or he) above Shaped by, and tap a line to open what caused it.' },
      { t: 'People who lived through a flood or a wreck carry the fear, and you can see why.', try: 'Open someone who was in a wreck or whose house burned in the last year or two, then Details: “Why he’s like this” says what they are afraid of and since when.' },
      { t: 'Pills after an injury: a bad back or a hand hurt at the mill can start someone on pain pills, and from 2014 the paper starts to say so.', try: 'Open the Town tab, then Only you know, and look under Health for someone on the pain pills (or open a mill hand with a bad hand). Their Now tab has an Only you know card saying how deep in they are and since which injury. Tap “It started with this”.' },
      { t: 'See what’s on someone’s mind (Only you know).', try: 'Open any grown-up, Now tab: a card “On his mind” or “On her mind” says what weighs on them most, and whether they have told their husband or wife. Open a mill worker while the mill is on short weeks: it is the mill.' },
      { t: 'Couples, friends and parents have their own way of talking to each other.', try: 'Open a married couple, People tab, and tap the husband or wife: when they have a way of talking of their own, the story says How they talk, with a line such as “Hon, did you eat?”. Then Listen in on two people far apart in age: the younger one says Mr. or Mrs.' },
      'Not yet tried on a phone.'
    ]
  };
  // An item's words, whether it is a plain line or { t, try }.
  ST.NEWS.line = (x) => (x && typeof x === 'object' ? String(x.t || '') : String(x));
  // The same list as plain text, for the Releases page: the words only, never the try lines.
  ST.NEWS.text = () => '## ' + ST.NEWS.title + '\n\n' + ST.NEWS.items.map((x) => '- ' + ST.NEWS.line(x)).join('\n');
  if (typeof module !== 'undefined' && typeof window === 'undefined' && require.main === module) console.log(ST.NEWS.text());
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
