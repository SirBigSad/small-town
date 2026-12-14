// Small Town: the guide. A full walk through the app, chapter by chapter, with buttons that jump to the real screens.
(function (ST) {
  'use strict';
  const UI = ST.UI, esc = UI.esc, svg = UI.svg, P = ST.P;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  const head = (eye, title) => '<div class="head">' + btn('back', null, 'rb', svg('back', 20), 'Back') + '<div class="htext"><div class="eye">' + eye + '</div><h1 class="sm">' + esc(title) + '</h1></div></div>';
  // Somebody worth pointing at: a followed person if there is one, otherwise a grown adult with a family.
  const someone = () => { const T = ST.T; if (T.follow && T.follow.length && P(T.follow[0]) && !P(T.follow[0]).d) return T.follow[0]; const p = T.live.map(P).find((x) => ST.age(x, T.day) > 30 && x.sp >= 0 && x.kids.length); return p ? p.id : T.live[0]; };
  // Somebody whose diary has something in it: living in town and at least ten.
  const writer = () => { const T = ST.T, ok = (id) => P(id) && ST.here(P(id)) && ST.age(P(id), T.day) >= 10; const f = (T.follow || []).find(ok); if (f != null) return f; const p = T.live.find((id) => ok(id) && ST.age(P(id), T.day) > 30); return p != null ? p : someone(); };
  const place = (k) => { const l = ST.T.L.find((x) => x.k === k); return l ? l.i : null; };
  // A story going round: the one most people know that is not yet common knowledge.
  const story = () => { let best = null, n = 0; (ST.T.R || []).forEach((r) => { const k = r.dead || r.pub ? 0 : Object.keys(r.kn).length; if (k > n) { best = r; n = k; } }); return best ? best.i : null; };

  // Each chapter: [title, one-line summary, blocks]. Blocks: h = heading, p = paragraph, l = list, t = tip, g = "try it" button.
  const G = ST.GUIDE = [
    ['The idea', 'What this app is, and what it is not', [
      ['p', 'Small Town is a town that lives on your phone. About 250 people live in it. Each one has a family, a job, a temper, money worries, friends, grudges and secrets. Nobody is scripted. Things happen because of who these people are and what has already happened to them.'],
      ['p', 'You do not play anybody and you cannot lose. There is no score and no ending. You are the one person who can see everything: where everyone is, what they think, what they have wrong, and why each thing happened.'],
      ['h', 'What you actually do'],
      ['l', ['Check in and see what happened since last time.', 'Follow the people you find interesting.', 'Trace any event back to what caused it, sometimes across decades.', 'Listen in on conversations.', 'Read the paper, the diaries and the police files.', 'Watch the town change over months and years.']],
      ['h', 'Sixty years before you'],
      ['p', 'When a town is founded, the app first writes sixty years of its history, day by day. While it does, the biggest moment of each stretch stays on screen, under its decade, long enough to read. So on your first day there are already old feuds, widows, a mill with a past, buried founders and stories people still tell. Everything you see in the archive really happened to these people.'],
      ['t', 'Five minutes a day is plenty. The app is built for short visits. The digest on the Town screen tells you the one or two things worth knowing.'],
    ]],
    ['Getting around', 'The wheel, the back button and sheets', [
      ['h', 'The wheel'],
      ['p', 'The round control in the bottom corner is how you move between the main screens. It has five buttons around the edge and one glowing button in the middle.'],
      ['l', ['Town: today at a glance.', 'People: everyone, searchable.', 'Map: the streets and who is where.', 'Paper: the news, by day, week, year, or the whole archive.', 'More: the town year by year, families, businesses, records, circles, cases, what’s coming up, everything only you know, threads to watch, time (skip ahead, time-lapse, what if), notes and pins, your towns (restore points, files, codes), legends, the town next door, settings and this guide.', 'Middle button, Catch up: everything that happened in a stretch of time.']],
      ['p', 'A number on the middle button is how many things worth knowing happened while you were away.'],
      ['h', 'Going deeper and coming back'],
      ['p', 'Almost every name, place and event on every screen can be tapped. Tapping takes you to that person, place or event. The arrow at the top left goes back one step, as does your phone’s back button. The wheel hides on these deeper screens and comes back when you return to a main one.'],
      ['p', 'Long lists show their first rows. “Show more” at the bottom adds more, all the way to the last grave in the cemetery. Each screen starts short again when you come to it from the wheel.'],
      ['h', 'Help on every screen'],
      ['p', 'A small “?” next to the line above a screen’s title opens the chapter of this guide about that screen. Back takes you back to the screen. The guide remembers where you stopped reading: open it again and “Carry on reading” takes you back to the same chapter and the same spot. A quick look through a “?” does not lose that place. Finish a chapter and it offers the next one.'],
      ['h', 'Sheets'],
      ['p', 'Some things slide up from the bottom instead of opening a new screen: the speed picker, the story between two people, a place preview from the map. To close a sheet, tap the × at its top, swipe it down, tap outside it, or press your phone’s Back button.'],
      ['t', 'Left-handed? In Settings, switch on “Wheel on the left”.'],
      ['g', 'Open Settings', 'go', 'settings'],
    ]],
    ['The Town screen', 'Your starting point every visit', [
      ['p', 'This is the screen the app opens on. From top to bottom:'],
      ['h', 'The top line'],
      ['p', 'The town’s name, the date and time in the town, the weather, and the town’s overall mood. The colors of the whole app follow the town’s month. Tap the weather for the week’s forecast and the worst storms on record.'],
      ['h', 'Start with the past'],
      ['p', 'For your first two weeks, four tiles open the oldest feud, a wrong conviction or a case that went cold, the most retold legend, and the oldest person in town. Tap Done to put them away.'],
      ['h', 'What’s new'],
      ['p', 'After an update, a card at the top of the Town screen lists what is new in that build. Got it puts the card away for good. The list stays in Settings under What’s new in this build.'],
      ['h', 'Who to watch'],
      ['p', 'In a town you have just founded, until you follow two people, a few people who are in the middle of something are suggested here, each with a Follow button and a line saying why. Tap Done to put them away; they are still under More, Notes and pins.'],
      ['h', 'Since you left'],
      ['p', 'If time passed while the app was closed, this starts with a short written summary of what you missed, then lists the most important things. Tap any of them for the full story, or tap the middle wheel button for the complete list. It stays until you tap Done, so a quick look at another app doesn’t wipe it. Once you have opened the full list, it clears the next time you leave.'],
      ['h', 'The digest'],
      ['p', 'A short plain summary of today: the weather, and the few things that happened that matter most. If you only read one thing, read this.'],
      ['h', 'Coming up'],
      ['p', 'What is already set for the next two weeks, such as a wedding, a trial, a funeral, someone due home from jail, a baby due, the council meeting, election day, Friday football or the fair. Tap All for the next three months. Plans can still fall through: a wedding can be called off.'],
      ['h', 'Stories you follow'],
      ['p', 'The stories you follow from Threads to watch, each with where it stands now. A story that has ended stays, marked Over, with how it ended.'],
      ['h', 'Pinned'],
      ['p', 'Anything you pinned with the star on its screen, newest first. Tap All for every pin and every note.'],
      ['h', 'Weekly recap'],
      ['p', 'On Sundays a row appears that opens the week in review for the people you follow.'],
      ['h', 'The almanac'],
      ['p', 'When you follow someone, a card marked Only you know tells you one thing that will happen to one of them in the coming week. Once that day has passed, it says whether it came true.'],
      ['h', 'Happening now'],
      ['p', 'What people are doing at this moment: who is at the diner, who is at work, who is home. It changes as the town’s clock moves.'],
      ['h', 'Following'],
      ['p', 'The people you follow, with where each one is right now and how they are doing.'],
      ['g', 'Go to the Town screen', 'wheel', 'town'],
      ['g', 'See what’s coming up', 'go', 'coming'],
      ['g', 'See the weather', 'go', 'weather'],
    ]],
    ['Time', 'How the clock works, speeding it up, and being away', [
      ['p', 'The town has its own clock. By default it runs in real time: one minute for you is one minute there, and the town’s date matches yours on the day you found it. At real time the town’s clock keeps step with your phone’s, even when the clocks change in spring and fall. You can turn that off in Settings with “Follow the phone’s clock”.'],
      ['h', 'Speeding it up'],
      ['p', 'Tap the speed button at the top right of the Town screen to open the speed picker.'],
      ['l', ['Real time: one minute is one minute.', 'An hour a minute: a day goes by in 24 minutes.', 'A day a minute: a week in seven minutes.', 'A week a minute: a year in under an hour.', 'A month a minute: a year in twelve minutes.']],
      ['p', 'You can also pause. Faster speeds are good for watching a marriage, a business or an election play out. Real time is good for living alongside the town. At a week or a month a minute the hours go by too fast to read, so the top of the screen shows only the date. To keep the phone from going to sleep while you watch, turn on “Keep the screen on” in Settings.'],
      ['p', 'While you watch, the screen changes in place: only what moved is redrawn, so nothing flashes or jumps, and it holds still while your finger is on the screen. At a week or a month a minute it updates every few seconds.'],
      ['h', 'Skipping ahead'],
      ['p', 'Tap the speed button, then “Skip ahead, time-lapse, what if”, or open More, Time. Skip ahead runs the town on 1, 5 or 10 years as fast as the phone can go, then opens the archive. “Stop here” ends it early. “Skip to the next big thing” runs on until something big happens to someone you follow, then opens it (three years at most). Everything that happens is real and stays, but a restore point is kept first, so you can go back from More, Your towns. If there is no room on the phone for one, the app asks before going on.'],
      ['h', 'Time-lapse'],
      ['p', 'Time-lapse is a screen for watching years go by: the year rolls on, and each big headline stays up for a couple of seconds. Pick a week, a month or a season a second. Tap a headline to read it. It stops when you leave the screen, and it starts afresh after you rewind or start a different town.'],
      ['h', 'What if?'],
      ['p', 'What if? plays the next year twice in the background: as it will really go, and with one thing changed today. Either luck goes the other way, or someone you follow leaves town. The two versions sit side by side: the town’s numbers, where your people end up, and the year’s big moments. Your town doesn’t change. Once the town moves on to another day, the old comparison is put away and you pick a turning point again.'],
      ['h', 'While the app is closed'],
      ['p', 'The town keeps going when you are not looking. In Settings, “While the app is closed” sets how fast: real time, a week a day, or a month a day. When you come back the app catches the town up and shows you what you missed.'],
      ['h', 'Events have hours'],
      ['p', 'Each morning the day’s events are already decided, each with an hour. You only see one once the town’s clock reaches it. That is why something can appear in “Happening now” at 2 in the afternoon that was not there at noon.'],
      ['t', 'If the town’s date has drifted far from the real one because you ran it fast, that is fine. The town’s calendar is its own.'],
      ['g', 'Pick a speed', 'speed', null],
      ['g', 'Skip ahead, time-lapse, what if', 'go', 'time'],
    ]],
    ['Catching up', 'Everything that happened, by importance', [
      ['p', 'The middle wheel button opens Catch up. It lists what happened in a stretch of time, most important first.'],
      ['h', 'Ranges'],
      ['p', 'Along the top: Today, Week, Month, Year, and after time away also Last visit. “Last visit” covers exactly the time since you last had the app open, or the years you just skipped ahead.'],
      ['h', 'Reading a row'],
      ['l', ['The colored dot is the kind of event: Family, Love, Loss, Work, Money, Trouble, Gossip, Town, School or Weather.', 'The text says what happened in one sentence.', 'Underneath is the kind of event and when it happened.', 'Tap the row for the full story and its causes.']],
      ['h', 'Big and small'],
      ['p', 'Every event has a weight from 1 to 5. A death, a wedding, a fire or a business closing is big. Someone bringing soup to a neighbor is small. Small moments are kept for three weeks, then forgotten unless something bigger grew out of them, even for people you follow. Big things are kept forever.'],
      ['g', 'Open Catch up', 'wheel', 'catch'],
    ]],
    ['People', 'Finding anyone, and following the ones you like', [
      ['h', 'The list'],
      ['p', 'The People screen lists everyone. Type in the box at the top to search by first or last name, or by nickname. The search screen also finds people by job (“teacher”), by the way they are (“nosy”, “hot-headed”, or plainer words like “shy” or “kind”), by their circle (“choir”, “poker”), and by what you wrote in your own notes. Each one says why it matched. Words about the way people are match the start of a word, so type at least three letters.'],
      ['p', 'Names follow the times: the oldest are Mildred and Homer, their grandchildren Wren and Silas, and some old names come back. No two living people in town share a full name.'],
      ['h', 'Filters'],
      ['l', ['Everyone', 'Following: only the people you follow.', 'Kids', 'Working', 'Out of work', 'Elders', 'Moved away: people who left town. Some come back, and a husband or wife comes back with them. Those away at college or in the service write home and call on Sundays, come home for Christmas, and get a welcome when they come back for good.', 'Buried here: everyone laid to rest in the town, including people who moved away and were brought home by their family.']],
      ['h', 'Sorting'],
      ['l', ['By name', 'Oldest', 'Worst off: whoever is struggling most comes first.', 'Talked about: the people the town gossips about most.']],
      ['h', 'Following'],
      ['p', 'Open a person and tap Follow at the top right. Followed people show on the Town screen, get their own filter, get a weekly recap, and can send you alerts. Follow as many as you like. Five to ten is a good number to start with.'],
      ['t', 'Not sure who to follow? In a town you have just founded, until you follow two people, the Town screen suggests a few under “Who to watch”, each in the middle of something: about to marry, a shop losing money, a baby on the way, a feud, a will that will surprise people. Tap Follow and the row says Following; tap it again to stop. They are always under More, Notes and pins. Or sort by “Worst off” or “Talked about”.'],
      ['g', 'Open People', 'wheel', 'people'],
    ]],
    ['One person, in full', 'The five tabs on a person', [
      ['p', 'A person’s screen has five tabs. This is the deepest part of the app.'],
      ['h', 'Now'],
      ['l', ['Where they are and what they are doing this minute, with Listen in and a button that shows the spot on the map.', 'Why: the reason behind how they are, such as grieving, out of work, drinking hard, a marriage gone cold, separated, a husband, wife, father or mother in jail, or a grudge. Tap one to open the event that caused it and walk back through its causes.', 'Their five needs as bars: rest, money, company, purpose and health. They show how life is going for them, and a low one makes them do something: the worn out nod off at work, the adrift take up a hobby, the restless at work join the Thursday bowling league, poor health means retiring early, the short of money ask a brother, sister, parent or grown child for a loan (who may say no), the broke sell an heirloom, someone out of work a while calls in a favor from a business owner who owes them one, and the lonely (or those living alone with hardly anyone close) turn up at a circle, call a friend, or become a regular on the same stool at the diner counter or the bar, where you will find them on the map.', 'Good at: their hobbies, how skilled they are and who taught them, plus how good they are at their job.', 'Health: lasting conditions and since when, a broken arm in a cast, a pregnancy and when it is due (marked “Only you know” until she tells people), or a low stretch that only you can see.', 'School, for students: grade, marks, best subject and teacher.', 'Circles: the groups they belong to. Tap one to open it.', 'Diary: opens their own account of the last week. The button is partway down the tab.', 'Your footprint: on someone you follow, the Now tab explains that the town writes down more of their small moments because you are watching, and lists what is on record only because of you.', 'Your note: tap “Write a note” to keep a note on them. Only you can see it, it stays with the town, and search finds it. Tap the note to change or delete it.', 'Today: their schedule hour by hour.']],
      ['h', 'Life'],
      ['p', 'Their whole life, newest first, back to their birth. Every line can be tapped. For people who moved here it ends where they came from. At the bottom: every name they have gone by (“Born Weems, later Mrs. Shrum”), and for grown-ups a school record: graduated, valedictorian, college or the service.'],
      ['h', 'People'],
      ['p', 'Everyone they have a tie to, in one list. Partners and family come near the top, then bad blood, then friends, with the strongest ties first. People who have died or moved away sit lower. The colored chips at the top are the key: Love, Family, Friends, Bad blood. There is also a small web drawing of their closest ties. Tap any person in the list to read the story between the two of them.'],
      ['h', 'Mind'],
      ['l', ['Shaped by: the events that made them who they are. A chip with an arrow opens what did it.', 'Carries with them: grief, grudges, worries.', 'Believes: where they stand on church, change in town, the mill and the creek.', 'Where they stand: for each issue the council has open, whether they are for it, against it or torn, and why, in a word.', 'Their secrets: each on a card marked Secret, with how many others know. Tap one, or anything they’ve heard, to see how the story spread.', 'What they’ve heard: the rumors that reached them, each marked True, Wrong story or Unproven. Other people’s secrets they picked up are here.', 'Childhood: best friend growing up, who bullied them, the teacher who mattered.', 'Family, privately: their favorite child and what their will says. Only you can see this.', 'Promises: the ones they made and the ones made to them, and whether each was kept or broken.', 'Debts and favors: loans between people and who owes whom a favor.']],
      ['h', 'Family'],
      ['p', 'A family tree: grandparents, parents, brothers and sisters, step-family (stepparents, stepchildren, stepbrothers and stepsisters; a parent’s husband or wife counts only if they were still married when the child was born), husband or wife (“Separated from” while they live apart), late husbands and wives, anyone they divorced, children and grandchildren. Tap anyone, living or dead. On the People tab, step-family and half-brothers and half-sisters are labeled that way. Step-relatives never start going together.'],
      ['t', 'Anything tagged “Only you know” is something nobody in town has found out. Watching whether it comes out is half the fun. Once it does (about a third of the town hears it, a husband or wife confronts them, or a jury convicts), the tag goes away.'],
      ['t', 'For someone who has died, the About tab has their obituary from the Ledger, and on a grave’s page the people who still carry them and how: never got over it, still stings, a good memory.'],
      ['g', 'Open someone', 'person', someone],
    ]],
    ['Why things happen', 'Events, causes and what they led to', [
      ['p', 'Tap any event anywhere in the app and you get its own screen. This is how you find out why.'],
      ['h', 'What is on it'],
      ['l', ['What happened, when and where.', 'Who was involved. Tap any of them.', 'Why it happened: the earlier events that led to this one. Each can be tapped, so you can keep walking backward.', 'What it led to: the later events that happened because of this one.', 'Still carried by: the people who have not forgotten it.', 'The star at the top right pins it to the Town screen. Tap it again to unpin. Small everyday moments have no star: the town forgets them after three weeks.']],
      ['h', 'An example'],
      ['p', 'A man loses his job at the mill. Money gets tight at home. He starts drinking. There is an argument at the tavern, and words are said. His brother-in-law stops speaking to him. Six years later he runs for council, and the brother-in-law speaks against him at the diner. Every step of that is recorded, and from the last one you can walk back to the first.'],
      ['h', 'Votes'],
      ['p', 'A council vote’s screen shows who voted for and against, each with their reason in a word: has kids in school, owns a shop on Main, promised the voters. An election’s screen shows the count, what each candidate ran on, who backs whom as the town stands now, and what tipped it.'],
      ['t', 'When something surprises you, open it and tap the first line under “Why it happened”. Keep tapping. The answer is usually three or four steps back.'],
    ]],
    ['Between two people', 'Relationship stories, feuds, debts and things said', [
      ['p', 'On a person’s People tab, tap anyone in the list. A sheet opens with the story between those two.'],
      ['l', ['How they know each other and for how long.', 'How warm and how trusting each is toward the other. It is not always mutual. Trust decides who will lend them money and whether they get a vote.', 'The moments that made the tie what it is, in order.', 'If they do not speak: the event that started it, and what was actually said. When two people dislike each other and no single thing did it, the story says what wears on them: a divorce that never mended, a marriage gone cold, or a hundred small things.', 'Money lent between them and whether it came back.', 'Favors owed, promises made, and whether they were kept. A favor is called in out loud, and named: “called in the favor from the winter of 2020”.', 'Circles they are both in.', 'What they both still carry: the memories the two of them share, and how each one feels about it. Their own moments come first; a flood or a title the whole town carries only fills in.']],
      ['h', 'Feuds'],
      ['p', 'A feud starts with one event and has a memory. It can end at a funeral, at a hospital bed, or because one of them finally says something. Some never end. The children sometimes inherit them.'],
      ['h', 'Things said'],
      ['p', 'In an argument people say things they cannot take back. The app records what was said. Years later it is still the reason.'],
      ['h', 'Separating, divorce and the children'],
      ['p', 'When a marriage comes apart, one of them often moves out first. Months later they either get back together or divorce (by letter, if one has left town). After a divorce the children live with the fitter parent, usually their mother, and the other parent has them some weekends if they are still in town. Children whose parent dies or goes to jail go to their other parent if one lives in town, and only then to grandparents, aunts or uncles.'],
    ]],
    ['Listening in', 'Conversations, gossip and rumors', [
      ['p', 'You can listen to what people are saying right now.'],
      ['h', 'How'],
      ['l', ['On a person’s Now tab, tap Listen in to hear them talking to whoever they are with.', 'On a place’s screen, tap Listen in to hear whoever is there. It appears when at least two people are there.', 'After each exchange you can hear more from the same people or move to others in the room.']],
      ['h', 'What they talk about'],
      ['p', 'What is on their minds: news, weather, money, their kids, each other. At home it is different from at the diner, the clinic, the bank or the cemetery. The morning is different from the evening and the middle of the night, and the talk follows the weather, the season and the school year. The week before the county fair, an election, the Milford game, graduation, the parade or the Christmas pageant, people talk about it, and the day after they talk about who won. Two people who share a day of their own (their wedding, the night a child was born, a funeral, the year they graduated, the day they made peace) bring it up. Families still bring up a pet they lost. Someone going deaf asks “What’s that?” and has it said again. Old people tell old stories. Each person has their own way of talking.'],
      ['h', 'Rumors'],
      ['p', 'News spreads from person to person. Nosy people pass it on faster. Each telling can bend it a little, so by the fourth person it may be wrong. A person’s Mind tab shows what they believe, and the app marks what is false. You know the truth. They do not. Tap a rumor to see how it spread: the true story and each wrong one, who started it, who believes which, who they most likely heard it from, and which of the family hasn’t heard yet. Nobody in town wrote down who told whom, so the “heard it from” is the likeliest way it went, worked out from who is closest to whom. For talk that started more than ten years ago and has died down, who heard it is no longer kept; its page says so and shows what really happened.'],
      ['p', 'Not every rumor is about a person: when the mill goes to short weeks, someone on the line hears it is closing, and that spreads like any other rumor. It stays Unproven unless the notice goes up. If the mill is saved or goes back to full weeks, the talk dies down.'],
      ['p', 'Listening in is not quite invisible. The first time you hear two people talk on a given day, the talk really happens (listening longer that day changes nothing more): their friendship can grow a little, and a nosy listener can pick up a rumor. Small things like that can change what happens later.'],
      ['t', 'Listen at the diner in the morning and the tavern at night. That is where most of the town’s talk happens.'],
      ['g', 'See how a story spread', 'rumor', story],
      ['g', 'Open the map to pick a place', 'wheel', 'map'],
    ]],
    ['Diaries', 'The week in their own words', [
      ['p', 'Everyone over ten has a diary. Open it from the Diary button on their Now tab.'],
      ['p', 'It shows the last seven days as that person would have written them, in their own words (“Signed for the house today. The bank owns most of it, but the porch is mine.”): what happened to them, what they heard, how they felt about it, and what the town has coming that week. It is written from what they know, so it includes what they have wrong. Wrong entries are tagged “Not true” so you can see the gap between what happened and what they think happened. When a line names one of their people, a link opens that person’s diary for the same day.'],
      ['t', 'Read the diaries of two people on either side of an argument. They rarely describe the same evening.'],
      ['g', 'Read a diary', 'diary', writer],
    ]],
    ['The map and places', 'Streets, buildings and what is inside them', [
      ['h', 'The map'],
      ['p', 'The Map shows the town from above: Main Street, the side streets, the river, every house and business. Drag to move around. The zoom button switches between the whole town and close up. On the whole town, tap any block to zoom in right there.'],
      ['l', ['Filters at the top: Everyone, Following, or Having a hard time.', 'Dots are people, where they are right now. They move in place as the clock runs, without the map jumping. Drag the slider under the filters to see where they were earlier today, and tap a building to see who was there at that hour (Listen in is only for now). Now brings the map back to the present.', 'Close up, tap a building for a quick preview: who is inside and what the place is. Tap “Open” in the preview to go to the place.', 'Show on the map: the map button at the top of a place’s or a household’s screen, and “On the map” on a person’s Now tab, open the map close up with the place ringed (and the person’s name over it; the ring follows them as they move about). Back takes you back.']],
      ['h', 'A town that changes shape'],
      ['p', 'Houses age and fall apart if nobody keeps them up. When every lot is taken and times are good, surveyors stake out a new street at the east edge and the map gets wider. While the road crew grades it, it shows as a dashed road marked “coming”. A few months later the mayor cuts the ribbon, it is in the paper, and its lots go on sale. It never happens in the town’s first twenty years, at most once every ten years, and the town can grow up to seven new streets. Families build on empty lots too, including the cheap ones on the creek side of Creek Rd. When no house stands empty, a builder from Milford puts up houses to sell, on a new street first, then on empty lots, and by the creek once there is a levee. When the town shrinks, blocks empty out.'],
      ['h', 'A place’s screen'],
      ['l', ['Who is here now, and a Listen in button.', 'For a business: the owner, staff, how it is doing, its prices, and how its trade compares to normal.', 'For a house: who lives there, when it was built, which families lived there, and what it has seen. Its worth and condition are on the household’s screen. A house its owners moved out of says “For sale since” until another family moves in. One already sold, with the money paid out, says “Sold in” until someone moves in. Someone who marries into another home sells theirs, and the money goes into the new household. An empty house a family is arguing over says so (“Standing empty while the Hale children argue over it”), and nobody else can buy it until the family settles it.', 'Meets here: any circles that use the place.', 'What happened here: its latest history. “The whole story of this place” at the bottom opens every year of it, with the families who lived there in order.']],
      ['h', 'Households'],
      ['p', 'A household’s screen shows everyone under the roof, the money situation, how tense things are, pets and where each came from, the pets buried out back, and belongings: the truck in the driveway and its state, the house’s condition and value, the property tax, and heirlooms: how long each has been in the family and the hands it likely passed through (only the last hand is on record; the ones before are the likeliest keepers, a husband or wife who died first or a parent). The money card also shows a pay cut (short weeks at the mill, or fewer hours in hard times), a second job if someone has taken one, and whether the family signed the Shop Local pledge.'],
      ['g', 'Open the map', 'wheel', 'map'],
      ['g', 'The whole story of a place', 'history', () => place('diner')],
    ]],
    ['Money', 'Wages, shops, prices and the town budget', [
      ['p', 'Money moves in a circle here, and you can watch it.'],
      ['l', ['People earn wages at the mill, the shops, the school and the town offices.', 'They spend those wages at the town’s shops. That spending is the shops’ income.', 'A new shop opens with low prices to win customers. A shop with no competition raises prices, and people grumble. A shop with competition has to keep its prices down. When a shop has the town to itself and does well, someone may open a second one on Main St. That starts a price war: both cut prices, customers drift to the cheaper or better one, and usually one closes within a few years. The paper covers the opening, the price war and how it ends.', 'When the town does not have what people need, the money goes to Milford instead.', 'Shops that lose money for too long close, unless the owner’s family or the bank carries them for a while. Their staff are out of work, spend less, and other shops feel it.', 'When a Dollar Barn opens on Main St, the grocery, hardware store, pharmacy and thrift store lose business, and a few months later the paper says how much. A Shop Local drive starts against it, and families who sign the pledge shop elsewhere (their household’s screen says so). The pledge wears off over the years. If the state builds the highway bypass, the diner, garage, motel, cafe and bar lose the passing traffic, and the paper keeps noticing it.', 'A family still living on its closed farm can put it back into crops in a good year. If money runs out or they are too old to work it, they can sell the fields to a farm that is still running and keep the house.', 'If the mill lays people off, the whole town tightens. When orders fall it goes to short weeks first: mill hands lose a fifth of their pay, and word goes round that the mill is closing. On the first night the tax break comes up during short weeks, mill families pack the town hall, and once more if the notice goes up. After a long run of low orders a notice goes up on the gate: sixty days. The tax break or a late order can still save it. If not, it closes, and every year it stays shut the paper counts the families who left and the mill hands still out of work. When it reopens, it calls back the people it laid off first, and the paper says how many are back on the line.']],
      ['h', 'Households'],
      ['p', 'Each household has savings or debt. After the bills, most of what a family earns gets spent; careful families put more by. Now and then a bill nobody planned for arrives: a furnace, a transmission, a hospital bill. Hard times cut people’s hours, and short weeks cut mill pay; the household’s screen shows it. When something tips a family into a tight month, they count the coffee can, and the story says why: that bill, a new baby, a lost job, short weeks, hard times, a new mortgage, moving here, money lent or owed, a divorce. Low savings alone are not a story. Someone may take a second job, which the household’s screen shows too. Trucks break down and need replacing. Houses need repairs and a down payment. People lend each other money, and some of it never comes back. A family that falls far behind can lose the house.'],
      ['p', 'After a fire, tornado or flood, First Church takes up a collection for the families who were hit, and a few people give more than the rest. The paper names the biggest giver. Every dollar reaches the families, and they remember who gave.'],
      ['h', 'The town’s own money'],
      ['p', 'The town hall’s screen shows the town budget: what is in the bank, whether last year gained or lost, the property tax rate, and what houses are worth. When the bank runs low the council argues about raising taxes. If it runs out, someone on the town payroll loses their job. When money comes back, that job comes back too, the police first. When it is flush, roads get repaved or taxes come down.'],
      ['h', 'Help wanted'],
      ['p', 'When a job needs someone nobody in town can be (a teacher, a doctor, a pastor), the town hall, the place and the paper say so, and how long it has been empty.'],
      ['g', 'Open the town hall', 'place', () => place('hall')],
      ['g', 'See every business', 'go', 'biz'],
    ]],
    ['Politics', 'The council, issues, promises and elections', [
      ['p', 'A town council decides things. Open it from More, Council.'],
      ['h', 'Issues'],
      ['p', '“On the table” lists what is being argued about now: taxes, a park, a curfew, chickens in yards, Sunday sales. Tap one to see the vote that sank it last time, or what brought it up if it has not been voted on. “In force” lists what has passed. An issue voted down three times is dropped for some years, unless something happens that brings it back. Every adult has an opinion on each one that comes from their own life: a shop owner feels differently about taxes than a teacher does. “How the town splits” shows how many are for, against and torn, and the most common reason on each side.'],
      ['p', 'When the council passes a resolution against the highway bypass, someone gathers signatures on a petition. The more of the town signs, the likelier the state drops the road. A town that stops it never forgets the year it did.'],
      ['h', 'Factions'],
      ['p', 'Council members lean Old Town, lean Growth, or could go either way. The balance decides what passes.'],
      ['h', 'Campaigns and promises'],
      ['p', 'People who run for a seat make a promise to the voters. Once elected, the app tracks whether they keep it. Break it and the voters remember at the next election.'],
      ['h', 'Elections'],
      ['p', 'People vote for whoever they like and trust, owe a favor to, think like, or agree with. While a race is on, the town hall shows who is running, on what promise, and how the town leans. On the night, the election’s screen shows the count, who backs whom and why, and the one reason that tipped the people who could have gone either way. A council vote shows who voted for and against, and why, in a word.'],
      ['g', 'Open the council', 'place', () => place('hall')],
    ]],
    ['Crime and justice', 'Cases, suspects, trials and getting it wrong', [
      ['p', 'Most of the time nothing happens. When something does, the police open a case. Open them from More, Cases.'],
      ['h', 'A case file'],
      ['l', ['At the top, marked “Only you know”: who really did it. Sometimes nobody did, and it was an accident.', 'What the police think: status, who has been questioned, who was charged, and how strong the evidence is.', 'The jury, if it went to trial: who sat on it and how each one voted.', 'How it went: the main steps in order. Being questioned is only kept for a few weeks.']],
      ['h', 'How it plays out'],
      ['p', 'The police question people. Being questioned hurts a reputation even if you did nothing. If the evidence is good enough, someone is charged and tried by a jury of neighbors (never family of the accused or the victim), who bring their own opinions of the accused into the room. A case with little to go on can stay open for a long time.'],
      ['h', 'Jail and the family'],
      ['p', 'While someone is inside, the family stays. The town talks about them and money is short without the wage. A husband or wife drives out on visiting day or stops going, and may file for divorce. The children hear about it at school. The family’s Why rows say who is in jail.'],
      ['h', 'Getting it wrong'],
      ['p', 'Sometimes the wrong person is convicted. You will know. The town will not, unless the real culprit’s conscience gets the better of them and they confess, sometimes years later. A confession clears the wrongly convicted: the Ledger puts it on the front page, they are out of jail if still inside, their good name is back, the jurors carry it (some go to say sorry), and someone who left town over it may come home. Someone sent away for life comes up for parole after twenty years. Anyone let out goes home if the husband or wife will have them. A husband or wife they are separated from, or one who divorced them while they were inside, will not. Then a grown child, a parent, or a brother or sister may open the door. With nowhere to go, they leave town.'],
      ['g', 'Open the police station', 'place', () => place('police')],
    ]],
    ['Circles and clubs', 'The groups that hold the town together', [
      ['p', 'People gather in groups, and who sits with whom matters. Open the list from More, Circles.'],
      ['l', ['The morning coffee table, the poker night, the sewing circle, the quilters.', 'The bowling league, the garden club, the hunting party.', 'The volunteer fire department, which actually turns out for fires. Firefighters retire around 62, or sooner if their body gives out, with a send-off at the hall. Within a couple of years an old hand often gives a young volunteer the helmet. Once the department is a few years old it holds a pancake breakfast on the first Saturday in May. That becomes a tradition and pays for gear that helps it get to fires in time.', 'The lodge and the church choir.', 'Little league in the summer, with a coach and a season record.']],
      ['p', 'A circle’s screen shows when and where it meets, who runs it, its members, and its comings and goings. Members become friends, do each other favors, hire each other and vote for each other. People who fall out of favor are quietly no longer invited, and that is recorded too.'],
      ['g', 'See the circles', 'go', 'groups'],
    ]],
    ['School and growing up', 'Childhood that follows people for life', [
      ['p', 'Children are not small adults waiting to turn eighteen. What happens to them counts.'],
      ['l', ['Each student has a grade, marks, a best subject and a teacher.', 'A good teacher can change a child: the teacher who mattered is remembered for life.', 'Best friends made at eight are often still best friends at sixty.', 'Bullies are remembered too, by both sides.', 'Parents and grandparents teach hobbies: fishing, baking, fixing engines, guitar. People with time on their hands, like the out of work and the retired, take one up themselves, but never one their body can no longer do.', 'Some make the honor roll. Some drop out. It shows in what jobs they get.', 'At sixteen they take the driving test. Some need a second try, and a few give up. Only those who passed drive, and a teenager’s first wreck, usually just the ditch, becomes a family story.']],
      ['p', 'Some babies are named for family: a boy for his father (“Glenn Hale Jr.”, and his own son named for him is “Glenn Hale III”), a child for a grandparent who has died, or a girl for her mother or a grandmother, called “Little Rose” until she grows out of it. The Jr. is part of his name wherever it is written. No two living brothers or sisters share a first name, and no two living people share a full name.'],
      ['p', 'The school’s screen shows the classes, each teacher’s students and the honor roll. When too few children are enrolled, the state plans to merge the school with Milford’s. The council can fight it, which costs the town money and only buys ten years. If it doesn’t, and enrollment does not recover first, the school closes and the children ride the bus to Milford. A school with too few boys plays football as one team with a small school nearby. A full team that starts the season 6 and 0 goes on a title run, and the whole town follows it. From 1974 there is also a girls’ basketball team in January and February, whenever at least five girls are old enough. A great winter can bring a state title.'],
      ['g', 'Open the school', 'place', () => place('school')],
    ]],
    ['Health and old age', 'Bodies, bad stretches and what gets left behind', [
      ['l', ['People pick up lasting conditions as they age: a bad heart, a bad back, sugar, failing memory. Some make an early death more likely. Others change what people can do: a bad back ends lifting work at the mill or on a farm, bad knees end a coach’s run and the bowling, arthritis slowly takes skills like quilting and guitar, and going deaf means missing half the gossip. Failing memory changes the most.', 'Pregnancies last nine months and show a due date.', 'People go through low stretches. They keep to themselves and stop turning up. Only you can see why.', 'Drinking is tracked, including promises to stop and whether they hold.', 'Memory loss comes in stages. Late on, people wander, and the town goes looking.', 'Children who fall out of the big oak at the park wear a cast for eight weeks, and everybody signs it.']],
      ['h', 'Wills and heirlooms'],
      ['p', 'Parents have a favorite child whether they admit it or not. Older people write wills. A will can leave more to one child or cut one out entirely. Nobody knows what it says until the funeral. What happens between the brothers and sisters afterward can last the rest of their lives. Heirlooms pass down too, and you can see whose hands each one came through. When old parents move in with a child, the family decides about the home place then: one of the children takes it (the one the will favors, if they have no house of their own), it is sold and the money split, or it stands empty while the brothers and sisters argue, until one buys the others out or it is sold. Their family things come with them and stay theirs: if one of the pair dies, the other keeps them, and the last one’s will decides who gets them.'],
      ['t', 'Only you know, under More, lists every favorite child and what every will says, before anyone in town finds out.'],
      ['g', 'Open Only you know', 'go', 'secrets'],
    ]],
    ['Legends and traditions', 'What the town says about itself', [
      ['p', 'After about fifteen years, a big event stops being news and starts being a story (the year the town stopped the bypass takes only about five). Open them from More, Legends.'],
      ['l', ['Each legend shows what people say now, and underneath, what actually happened.', 'Stories grow in the telling. The flood gets deeper. The fire gets bigger.', 'Old people tell these stories at the diner. You can hear them by listening in.', 'Traditions start from real events and are kept every year on their date. Tap one to see the event it started from. The fire department’s pancake breakfast becomes one too; it is held on the first Saturday in May. A town started in build 1 or 2 gets the legends and court record its past has earned the first time it opens.', 'People earn nicknames, and the nickname sticks.']],
      ['g', 'Open Legends', 'go', 'legends'],
    ]],
    ['The town next door', 'Milford, the rival', [
      ['p', 'Your town is not alone. A bigger town sits down the road. Open it from More.'],
      ['l', ['People drive there for work, especially when its plant is hiring.', 'When the plant closes, those jobs are gone and people here feel it.', 'Money leaks there when your town’s shops do not have what people need.', 'People who leave often move there, and sometimes come back.', 'Every October the two high schools play each other. The app keeps the all-time record and the current streak. A win is remembered. So is a loss.']],
      ['g', 'Open the town next door', 'go', 'milford'],
    ]],
    ['The paper and the archive', 'News, years, search and records', [
      ['h', 'The paper'],
      ['p', 'The Paper screen is the town’s newspaper. Along the top: Today, Week (the last seven days), Year, Archive. It leads with the biggest story and has a “this day in history” item from the town’s past. Week and Year also follow a few stories from start to finish, one chain of causes under a title named for the family most in it (or the issue, for a fight at the hall), and every death gets an obituary: where they came from, who they married, where they worked, the feud never settled, and who survives them, by the names they had then. Like a real small-town paper it prints no secrets and no family business: loans, money trouble, drinking, wills, broken promises at home and quarrels stay out of it.'],
      ['h', 'Years'],
      ['p', 'In the Archive, tap any year to see that year alone: its stories, everything the paper printed, its obituaries, births, deaths, weddings, and how many people lived here.'],
      ['h', 'Search'],
      ['p', 'Search looks through everything that ever happened. Type a name, a place, a kind of event or a year. “flood”, “mill 19”, or a surname all work. It finds people by nickname, job, the way they are (“nosy”), their circle (“choir”) and your own notes too.'],
      ['h', 'Under More'],
      ['l', ['Year by year: the chart at the top of More. Flip it between people, businesses, mill jobs, children in school, the economy, weddings and divorces, and the town’s bank balance. Tap a year to open it.', 'Families: every family, how many were born with the name, and who is left. A family’s tree names each generation, where they lived, who left, who married in, and who was named for whom.', 'Businesses: open and closed, and who owns them.', 'The mill: the town’s biggest employer and its ups and downs.', 'Records: oldest person ever, longest marriage, biggest family, most children, longest in one job, the team’s best season and more.', 'Weekly recap: the week for the people you follow.', 'Coming up: everything already set for the next three months. Most rows open what is behind them: the wedding, the trial, the last parade or fair.', 'Only you know: every live secret in one place, with who else knows and who it would hurt, private loans, favorite children, what the wills say, and who really did it.', 'Threads to watch: open stories (cases, engagements, babies due, shops in trouble, feuds, secrets spreading, wills that will matter) that you can follow.', 'Time: skip ahead 1, 5 or 10 years, skip to the next big thing, the time-lapse and What if?.', 'Notes and pins: every note you wrote and everything you pinned, and a few people worth watching.', 'Your towns: restore points, towns you have kept, saving the town to a file, the town code, and the town health check.']],
      ['g', 'Open the paper', 'wheel', 'paper'],
      ['g', 'Search the archive', 'go', 'search'],
      ['g', 'See threads to watch', 'go', 'threads'],
      ['g', 'See your notes and pins', 'go', 'notes'],
    ]],
    ['Pets', 'They count', [
      ['p', 'Households have dogs and cats with names, and each has a story: the stray taken in during the blizzard, a puppy from a farm litter, one that showed up on the porch and stayed, a puppy for Christmas. People walk their dogs, and you will see them out on the map doing it. A pet in the house makes a lonely person less lonely. When an old dog dies the household grieves, the paper says who took it hardest, and it is buried out back: the household’s screen keeps the graves, and the family still brings it up years later.'],
    ]],
    ['Alerts', 'Hearing about your people when the app is closed', [
      ['p', 'The app can send a notification when something big happens to someone you follow: a birth, a death, a wedding, a job lost, an arrest. Milestones count too: a first job, a place of their own, a grandchild, a round birthday. Tap an alert and the app opens that story.'],
      ['h', 'Turning them on'],
      ['p', 'The first time you follow someone, the app offers. You can also switch “Alerts for people you follow” on or off in Settings. Your phone asks for permission. If you said no, or turned them off later in the phone’s settings, Settings says alerts are blocked and has a button to the phone’s settings. Once alerts are allowed, a Send a test alert button checks that they arrive. The button “What alerts are about, morning paper, quiet hours” in Settings opens the Alerts screen, which has everything else.'],
      ['h', 'How they work'],
      ['p', 'When you leave, the app works out what is going to happen in the town over the coming days and schedules alerts for the right moments. Nothing runs in the background and nothing uses the internet.'],
      ['l', ['It plans about three real days ahead: at most ten alerts, plus the morning paper if you picked a time.', 'Anything due in the quiet hours (10 pm to 7 am unless you pick others) waits, and arrives together in one alert half an hour after they end.', 'The phone may deliver an alert up to an hour late.', 'Big news for the whole town counts too, and so does any event with someone you follow in it, council votes included. Each kind can be switched off on the Alerts screen.', 'A long absence moves the town on three years at most.']],
      ['h', 'Choosing what comes'],
      ['p', 'On the Alerts screen, switch off any kind of alert: births, deaths and illness; love and gossip; work, money and school; crime and trouble; the council; big news for the whole town; milestones. Quiet hours set when alerts wait: 10 pm to 7 am, 11 pm to 8 am, 9 pm to 7 am, midnight to 6 am, or none. The buttons read 10–7, 11–8, 9–7, 12–6 and None; the line under them gives the full times.'],
      ['h', 'The morning paper'],
      ['p', 'Pick a time (6, 7, 8 or 9 am) and every morning one notification brings the town’s biggest news since the day before, and the weather. Tap it to open the Paper, on Today, Week or Year, whichever holds everything the notification listed.'],
      ['h', 'What’s planned'],
      ['p', '“If I left now, what would come?” works out what the app would plan if you left right now: how many alerts, when the first one comes and what it says, and when the next morning paper comes. Only you know it. Anything you do before leaving can change it.'],
      ['h', 'The widget'],
      ['p', 'Small Town has a home-screen widget with the town’s date, weather and latest headline. Touch and hold an empty spot on the home screen, choose Widgets, and find Small Town. It shows the town as it was when you last left the app. From the next time you leave, it keeps up with the town for about three days, then asks you to open the app. Tap it to open the app.'],
      ['t', 'Most alerts are about people you follow. If you get too many, switch some kinds off on the Alerts screen, or follow fewer people.'],
      ['g', 'Open the Alerts screen', 'go', 'notify'],
      ['g', 'Open Settings', 'go', 'settings'],
    ]],
    ['Settings and resetting', 'Colors, speed, sharing and starting over', [
      ['h', 'Settings'],
      ['l', ['Time: the speed while the app is open, following the phone’s clock at real time, and keeping the screen on.', 'While the app is closed: how fast the town moves when you are away.', 'Alerts: on or off, a test alert, and the Alerts screen: what alerts are about, the morning paper, quiet hours, and what would come if you left now.', 'Colors: follow the town’s month, or pick one month’s colors and keep them.', 'Wheel on the left.', 'Rename the town.', 'Text size: follow the phone, or pick a size. It changes every screen, sheet and message, and the top of the map; the map itself keeps its size (use its zoom).', 'Share this week’s paper as text.', 'Your towns, restore points, files: the same screen as More, Your towns.', 'Town health check and bug report: checks the town, its save and Rewind on this phone, and shares the details of any problem.', 'What’s new in this build: the list of changes, also shown once on the Town screen after an update.']],
      ['h', 'Reset the town'],
      ['p', 'At the bottom of Settings. There are three choices, and each replaces the town you have now. A restore point is kept first, so you can go back from More, Your towns. If there is no room on the phone for one, the app asks before going on.'],
      ['l', ['Rewind: back to the day you first arrived. The same people and the same sixty years of history. Everything since then is undone, except who you follow, your notes and your pins: those are kept for everyone who was already there on that day. The app keeps a copy of your first day, so Rewind gives the same town even after the app is updated. Towns founded in the first two versions of the app have no such copy and can’t be rewound.', 'A different past: keeps the town’s name but founds it again with new families and a new history.', 'A different town: pick a new name and start from nothing.']],
      ['h', 'Restore points'],
      ['p', 'Before every reset, every skip ahead and every long catch-up, the app keeps a dated copy of the town. Open More, Your towns and tap one, for example “Harlow Creek as it was on Dec 12, 1987”, to go back to it. The town you have then is kept as a restore point too, so you can change your mind. The newest six are kept; the one you go back to always stays.'],
      ['h', 'More than one town'],
      ['p', 'In More, Your towns, “Keep this town and start another” puts the town aside and lets you found a new one. Kept towns wait just as you left them, and time doesn’t pass there. Tap one to switch to it (the town you have is kept in its place) or to delete it. The welcome screen lists kept towns too, each as “Go back to …” with its date and how many people live there.'],
      ['h', 'Taking a town with you'],
      ['p', '“Save the town to a file” in Your towns saves it wherever you choose with the phone’s file picker: for a new phone, a friend, or a bug report. “Open a town from a file” opens it again. It shows which town is in the file first, and the town you have is kept in Your towns.'],
      ['h', 'Town codes'],
      ['p', 'Every town has a short code, shown in Your towns. A friend who opens Your towns, taps “Found a town from a code” and types it gets the very same town: the same people and the same sixty years of past, arriving on the same day. From then on each town goes its own way, so you can compare. Both phones need the same version of the app. Towns founded in older versions have no code.'],
      ['h', 'Saving'],
      ['p', 'The town saves itself whenever you leave the app, and while you watch every half minute (every two minutes at a day a minute and faster). It is kept on your phone, and the app sends nothing anywhere itself. If your phone backs up apps to your Google account, the town can come back on a new phone. You can also save it to a file from More, Your towns. Otherwise uninstalling the app deletes it, along with its restore points and kept towns. If a save ever fails, for example because the phone is full, the app tells you.'],
      ['p', 'People who died more than thirty years ago drop from the save what only the living need, such as what they were hoping for next; their pages, ties and obituaries read the same. Talk that started more than ten years ago and has died down forgets who heard it. That keeps a town a century old quick to save and open, and it changes nothing about what happens in the town.'],
      ['h', 'If something goes wrong'],
      ['p', 'If one day of the town ever goes wrong, the app doesn’t freeze. It goes back to the last save, pauses time and says so. Share the details sends a short bug report as plain text through the phone’s share sheet: the build, the town’s name, date, seed and code, the phone, and the problem. Start time again lets the town run on. If the same day goes wrong again, go back to a restore point from Your towns.'],
      ['p', 'The Town health check, in Your towns and in Settings, runs the same self-check the app gets on the computer before every build. It saves a copy of the town and opens it again, and founds the town again from its seed to check that Rewind gives the very same town on this build. It never changes your town. For a town founded in an older version, Rewind shows as “Not for this town”, which is not a fault. If it finds a problem, share a bug report, and save the town to a file to send with it.'],
      ['g', 'Open Settings', 'go', 'settings'],
      ['g', 'Open Your towns', 'go', 'towns'],
      ['g', 'Found a town from a code', 'go', 'code'],
      ['g', 'Run the town health check', 'go', 'health'],
      ['g', 'See what’s new in this build', 'go', 'news'],
    ]],
    ['Ways to enjoy it', 'Ideas for what to do', [
      ['h', 'The five-minute visit'],
      ['l', ['Read the digest.', 'Open the top thing under “Since you left”.', 'Tap one line under “Why it happened”.', 'Check on one person you follow.']],
      ['h', 'Follow a family'],
      ['p', 'Pick one household and follow everyone in it. Read their diaries the same evening. Watch the kids grow up.'],
      ['h', 'Hold a secret'],
      ['p', 'Find someone with a card marked Secret on their Mind tab. Follow them and the people it would hurt. See whether it comes out, and how.'],
      ['h', 'Watch a case'],
      ['p', 'When a case opens, read the file, then follow the real culprit and whoever the police suspect.'],
      ['h', 'Run a decade'],
      ['p', 'Open More, Time and skip ahead ten years, or open Time-lapse and watch them go by. You can also set the speed to a month a minute and keep the app open, with “Keep the screen on” turned on in Settings: two hours is about ten years. Then read the Archive year by year and see what became of everyone.'],
      ['h', 'Follow a story'],
      ['p', 'Open Threads to watch under More, tap Follow on one, and check the Town screen until it ends.'],
      ['h', 'Trace a feud'],
      ['p', 'Open someone with bad blood (the Having a hard time filter on the map finds them), go to their People tab and tap a tie shown in red, marked Feud, Can’t stand or Dislikes. Walk the causes all the way back to where it started.'],
      ['h', 'Sit at the diner'],
      ['p', 'Open the diner in the morning, tap Listen in, and just keep going.'],
    ]],
  ];

  // The "?" on the stage 5 screens: Your towns and its pages are explained under Settings and resetting, notes and pins under More in the paper chapter.
  const HELP5 = { towns: 'Settings and resetting', code: 'Settings and resetting', health: 'Settings and resetting', news: 'Settings and resetting', notes: 'The paper and the archive' };
  const helpFor0 = UI.helpFor;
  UI.helpFor = (A) => { const t = HELP5[A.V.screen], i = t ? G.findIndex((c) => c[0] === t) : -1; return i >= 0 ? i : helpFor0 ? helpFor0(A) : null; };

  const block = (b) => {
    if (b[0] === 'h') return '<div class="shead"><span class="lbl">' + esc(b[1]) + '</span></div>';
    if (b[0] === 'p') return '<p class="gp">' + esc(b[1]) + '</p>';
    if (b[0] === 'l') return '<ul class="gl">' + b[1].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    if (b[0] === 't') return '<div class="card hot"><div class="lbl">Tip</div><div class="ctext">' + esc(b[1]) + '</div></div>';
    if (b[0] === 'g') { const arg = typeof b[3] === 'function' ? b[3]() : b[3]; if (typeof b[3] === 'function' && arg == null) return ''; return btn(b[2] === 'wheel' ? 'gotab' : b[2], arg, 'wide', esc(b[1])); }
    return '';
  };
  UI.guide = (A) => {
    const n = A.V.arg == null || isNaN(+A.V.arg) ? -1 : +A.V.arg, read = A.S.read || {};
    if (n < 0 || !G[n]) {
      const done = G.filter((c, i) => read[i]).length;
      let h = head('More · guide', 'How to use Small Town');
      h += '<p class="hint">' + G.length + ' short chapters. Read them in order or jump to what you need. ' + (done ? done + ' of ' + G.length + ' read.' : 'The first three are enough to get going.') + '</p>';
      h += '<div class="list">' + G.map((c, i) => btn('guide', i, 'prow', '<span class="av' + (read[i] ? '' : ' s') + '"' + (read[i] ? ' style="background:var(--acc);color:var(--on)"' : '') + '>' + (i + 1) + '</span><span class="pb"><span class="pn">' + esc(c[0]) + '</span><span class="sub1">' + esc(c[1]) + '</span></span>')).join('') + '</div>';
      return h;
    }
    const c = G[n];
    let h = head('Guide · ' + (n + 1) + ' of ' + G.length, c[0]);
    h += '<p class="hint">' + esc(c[1]) + '.</p>';
    h += c[2].map(block).join('');
    h += '<div class="gnav">' + (n > 0 ? btn('guide2', n - 1, 'wide', 'Back: ' + esc(G[n - 1][0])) : '') + (n < G.length - 1 ? btn('guide2', n + 1, 'wide solid', 'Next: ' + esc(G[n + 1][0])) : btn('guide2', -1, 'wide solid', 'Back to all chapters')) + '</div>';
    return h;
  };
  // A one-time invitation on the Town screen.
  const town0 = UI.town;
  UI.town = (A) => {
    const h = town0(A); if (A.S.tour) return h;
    const card = '<div class="card hot"><div class="lbl">New here?</div><div class="ctitle">There is a lot in this town.</div><div class="ctext">The guide walks through all of it, a few minutes at a time.</div><div class="gnav">' + btn('tour', 'no', 'wide', 'Not now') + btn('tour', 'yes', 'wide solid', 'Open the guide') + '</div></div>';
    const i = h.indexOf('<div class="shead'); return i < 0 ? h + card : h.slice(0, i) + card + h.slice(i);
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
