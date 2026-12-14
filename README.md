# Small Town

A whole town that lives on your phone, in the Orbit style (monthly colors, thumb wheel).

A few hundred people with jobs, grudges, secrets and families. Nothing is scripted. The town keeps going whether the app is open or not, and no two towns turn out the same.

## Get the app

Every push to `main` builds the APK. Open **Releases**, tap `SmallTown.apk`, then open it to install. New builds install over the old one and keep your town.

## What's in it

- **People:** each one has a personality, a way of talking, needs, a goal, a fear, memories that shape them, and sometimes a secret.
- **Their own version of events:** gossip spreads person to person and changes in the telling. People act on what they heard, even when it's wrong.
- **Families and households:** marriages, children who take after their parents and their upbringing, money, tension, pets, inheritance, family trees back to the founding.
- **The town:** every home and business is real. Businesses have owners, staff and books. The mill, the school and its team, the church, the council and its votes, elections, the police, the clinic, the cemetery.
- **The outside world:** hard times, a highway bypass, newcomers, kids who leave for the city and sometimes come back, floods, blizzards, fires.
- **Why did this happen:** every event keeps what caused it, so you can trace a closing or a divorce back through the years, and forward to what it led to.
- **Listen in:** conversations between whoever is in the same place, in their own voices, about what's actually going on.
- **The paper, the map, search, records:** read the week's news, see where everyone is right now, find anyone or anything that ever happened.
- **Deeper lives:** hobbies and skills taught by family, lasting health conditions, low stretches, childhood friends, bullies and the teacher who mattered, diaries in each person's own words, trucks, house repairs and heirlooms.
- **Between people:** circles and clubs, loans and favors, promises kept and broken, things said in arguments, favorite children and wills.
- **A deeper town:** wages spent at local shops, prices, a town budget and property taxes, house values, police cases with suspects, juries and wrongful convictions, school grades and teachers, council factions and campaign promises, new streets, legends, traditions, nicknames, and Milford next door.
- **A guide:** 25 short chapters under More that walk through every part of the app, with buttons that jump to the real screens.
- **Reset the town:** rewind to the day you arrived, give the town a different past, or found a different one.

## Screens

Town, People, Map, Paper and More are on the wheel. The glowing center button is Catch up: what happened while you were away.

## Files

- `src/data.js` names, jobs, shops
- `src/sim1.js` people, households, places, events, memory
- `src/sim2.js` people's lives: talk, gossip, love, work, trouble, illness, death, moving
- `src/sim3.js` the town: each day's step, money, businesses, council, school, weather, saving
- `src/sim4.js` the deeper layers: skills, health, childhood, circles, debts, promises, economy, crime, school, politics, growth, legends, the town next door
- `src/view.js` turning the simulation into words
- `src/view2.js` words for the deeper layers, and diaries
- `src/screens2.js` screens for the deeper layers
- `src/screens3.js` the guide
- `src/screens.js`, `src/app.js`, `src/style.css` the screens, the clock and the wheel
- `android/` the small Android shell around it
- `tests/check.js` founds three towns, runs 75 years each and checks nothing is out of joint
- `tests/shots.py` screenshots every screen in a real browser

Run the checks with `node tests/check.js`.
