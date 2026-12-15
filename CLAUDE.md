# Small Town

A living-town simulation for Android in the "Emerald night" style (it began in the "Orbit" style). About 300 people with families, jobs, grudges and secrets. The player watches; nobody is scripted. Owner: SirBigSad. This file is the handover from the chat sessions that built builds 1 to 3, and the Emerald night redesign after them.

## How the owner works

- They use a phone, not a computer. Explain things in plain words. No jargon without a one-line explanation.
- Pushing to `main` is the release. GitHub Actions builds the APK and posts it under Releases as `SmallTown.apk` ("Small Town build N"). They install from there. If you work on a branch, the app does not update until it is merged to `main`.
- After a push, confirm the Actions run finished and say so. Say plainly what was and was not tested. Nothing has been tested on a real phone yet; notifications in particular are untested beyond compiling. Before saying what was tested, read the Tester results the owner sent (Settings, Testing).
- They like depth. When asked for ideas, give a list they can pick from, then build everything they pick.
- For a new app, they create the empty GitHub repo themselves and you fill it.

## Layout

Plain JavaScript in an Android WebView. No npm, no build step for the web part. Every file attaches to one global, `ST`, with this wrapper so it runs in both node and the browser:

```js
(function (ST) { ... })(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
```

Script order (see `src/index.html`): palettes, data, sim1, sim2, sim3, sim4, sim5, view, view2, words, audit, laws, faces, frog, screens, screens2, screens3, look, ui-today, ui-people, ui-map, ui-news, ui-town, arrive, time, news, fx, twin, app, tools. `index.html` starts with a five-line inline script that keeps errors from before the app has started (`window.__errs`). `tests/screens.js` loads everything except fx, app and tools (through `tests/drawall.js`, which holds its draw list so `tests/long.js` can draw a town's screens too). `src/first.js` (a worker) loads data, sim1 to sim5, view, view2, time and twin (twin only for its job `'twin'`, the twin check). Every simulation file after sim4 is listed in `ST.SIMFILES` (sim1.js) and marks itself loaded on its last line; `ST.newTown` and `ST.unpack` refuse to run without it ("Town rules file missing"). A new sim file goes into `src/index.html`, `src/first.js` and the require lists of `tests/check.js`, `many.js`, `run.js` and `drawall.js` (screens.js and long.js load through it).

| File | What it holds |
| --- | --- |
| `src/data.js` | Names, jobs, shops, council issues, traits (`ST.D`) |
| `src/sim1.js` | Core: dice, dates, people, households, places, events, memory, `ST.newTown` |
| `src/sim2.js` | Lives: talk, gossip, love, marriage, work, drink, trouble, illness, death, moving, `ST.weekly` |
| `src/sim3.js` | Town: weather, economy, businesses, mill, council, elections, school, `ST.stepDay`, `ST.pack` / `ST.unpack` |
| `src/sim4.js` | Deeper layers under `ST.X`: skills, health, childhood, wills, circles, debts, promises, spending, prices, town budget, cases and trials, school grades, factions, new streets, legends, Milford |
| `src/sim5.js` | Where and when, and the plumbing for the realism stages: `ST.K(T)` caches beside the town (never saved; `ST.placesChanged()` after a lot or business changes; `ST.KCHK` checks them), the hook lists `ST.HK` / `ST.hook` (day, weekAll, week, month, hh, year, die, born, ev), `X.hold` (keep a cited event from pruning), `ST.ROOTKINDS`, `ST.TEST` (empty in the app), short absences `p.out` (`ST.setOut`), `ST.whereIs` / `OPEN` / `ST.meetAt` (moved from view.js and view2.js), the real years `ST.WY(year)` (from `D.ERA` and `D.WORLDDAYS` in data.js: prices `px`, petrol, hard times, the draft, technology and more; pure, no dice), and money shown in its year's dollars `ST.cash(n, day)` / `ST.cents` (the sim counts in 1990 dollars; every `$` on screen goes through it), `ST.pricesUp` / `ST.gasUp`, and where wrecks happen (`ST.spot`, `ST.spotName`, `ST.spotAt`) |
| `src/view.js`, `src/view2.js` | Turning the simulation into words: `ST.text`, digest, relationship stories, talk, diaries |
| `src/words.js` | `ST.W`: display words shared by the new screens (Roger's line `W.rogerLine`, speed words, hero picks, plain names, secrets list; stage 3: family lines, roles, moods, grudges in plain words, a whole life, headlines, what came of it, decades, secrets in groups `W.secretGroups`, bad blood `W.feuds`, the day groups `W.glance`; stage 4: Catch up's cards `W.groupNews` and Roger's line over each `W.catchSay`, the biggest thing of a skip `W.skipBig` and Roger's line about it `W.skipSay`). Cached per town day in `W.cache`, never on `T`. Display only |
| `src/faces.js` | `ST.Faces`: a stable drawn face for every person, seeded by the town |
| `src/frog.js` | `ST.Frog` (also `window.Frog`): Roger, the mascot. See "Roger" below |
| `src/look.js` | `ST.LOOK`: the UI kit (icons, faces in rows, top bar, clock pill, segmented controls, chips, tip cards, number rows) and the "?" help head |
| `src/ui-today.js`, `ui-people.js`, `ui-map.js`, `ui-news.js`, `ui-town.js` | The five tabs (Today, People, Map, News, Town), Catch up (cards and list), Coming up, the Time sheet, the skipping screen (`UI.skipping`), search, the person page, Settings; ui-town also has Only you know (`secrets`), Bad blood (`badblood`) and Town at a glance |
| `src/arrive.js` | Arriving and Meet the town: the start and name steps under a night sky, the screen where the past is written (with a skyline built from the real town), the hello card, the deck of cards (`UI.deck`, `UI.deckCard`, `UI.deckEnd`, `UI.jumpSheet`) |
| `src/fx.js` | `ST.FX`, browser only: buzzes, Roger's live drawings, page slides, typed speech bubbles, rolling digits, the toast's Roger, hats, a face flying to the Today tab, the skyline growing while the past is written, the deck's card physics (pick up, throw, spring back, Roger leaning; Catch up's cards use the same), and the skipping screen's date flip and turning sun and moon (`FX.flip`, `FX.skipAt`) |
| `src/screens.js`, `src/screens2.js` | The deeper pages and cards (`ST.UI.*`): place, event, talk, records, families, threads, time, alerts and so on. screens2 adds the cards and screens for the sim4 layers |
| `src/screens3.js` | The in-app guide (`ST.GUIDE`, 29 chapters; "Testing on your phone" is last, found by title, not number; `S.gv` 3 moves old reading marks over by title in app.js) |
| `src/time.js` | `ST.TIME`: running a copy of the town ahead without touching the real one (`peek`), planning alerts, the morning paper and the widget (`plan`), What if?, the almanac, the biggest moment of a stretch |
| `src/audit.js` | `ST.audit`: the self-check shared by `tests/check.js` and the in-app Town health check; where laws.js is loaded it ends with the broken laws (`ST.audit(T, { laws: false })` leaves them out) |
| `src/laws.js` | `ST.LAWS` (S0.6, Y75): the 80 laws of the town in 8 groups (Bodies, Time, Family, Knowing, Place, Money, Story, Population), each `{ id, group, words, from, on, check(T) }`, pure, never rolls the dice. `ST.lawCheck(T, { sim })` judges a town by the laws with `from <= (opts.sim \|\| T.sim \|\| 1)`; the rest are "not for this town". A law the code breaks today gets a later `from` and its fix in that stage (PLAN-REAL S0.6-A). Display and tests only: index.html, screens.js (through drawall.js), check.js, many.js, real.js, run.js, long.js, bottle.js; never a worker or a sim file. `D.AFTERDEATH` (data.js) lists the kinds that may name the dead |
| `tests/found.js` | The one way a test founds a town: `found(seed, start, { history, sim })` marks it `T.sim = ST.SIM` so every law of this version judges it (`sim: false` for the fingerprints) |
| `tests/lawtest.js` | Each law catches its own fault on a copy of seed 7, and no law of another group moves (run by check.js) |
| `src/news.js` | `ST.NEWS`: the "What's new in this build" card. Give it a new `id` and items in every release. An item is a line, or `{ t, try }`: every item that needs a phone to check gets a `try` line for the tester's checklist (only `t` reaches the card and the Releases page, `ST.NEWS.line`). The next stage's News ends with what was tried on a phone, from the Tester results the owner sent, or "Not yet tried on a phone." |
| `src/tools.js` | `A.TOOLS` (browser and phone only, loaded last, never in node, never touches the town): the bottle's logs (Y81: per town the day log `dl-<town>` `[day, build, ST.fpTown, k]` at a save once per 30 town days, the last 400; the player's journal `jr-<town>` of follows, followed stories and renames, written at saves, the last 2,000; on the phone a gzipped start copy `seg-<town>-b<build>` when a build first opens a town and after every load, the newest 4; going back trims the logs; app.js calls `A.onSave` and `A.preStep` and keeps `A.open0`), Send this town to be checked (`bottle`), the twin check (`twingo`, `UI.twinCard` in the health check; once per build by itself while charging), the crash diary (Y83: every problem with the last 15 taps, grouped, at most 30; the Java side merged in on start; the crash card on Today `UI.crashCard`), "That felt wrong" flags (Y80: hold a row or card 500 ms, or the flag beside the "?"; at most 100, the newest 5 with a gzipped town copy `flagm-<id>`), the tester's clipboard (Y85: 7 taps on the build number at the foot of Settings, `buildtap`, set `S.tester` and add a Tester row; `tester` lists this build's try lines and the standing steps `A.TOOLS.STEPS`, each Works, Wrong or Skip (`tstep`; Wrong opens the flag sheet with the step's id); results per build in tools storage `tester`, the last 20, in the bottle's header; Share results `tshare`), and Settings, Testing (`testing`, `tproblem`, `tflag`). Its storage is `files/tools/` through `Native.toolPut`/`toolGet`/`toolDel`/`toolList`, or `localStorage['smalltown.tools.<name>']` (1 MB) in a desktop browser. It reaches the app only through what app.js exposes after `A.acts`: `A.addAct` (refuses a taken name), `A.draw`, `A.go`, `A.tab`, `A.openSheet`, `A.closeSheet`, `A.screens`, `A.nat(name, ...)` (every new bridge call; a safe answer without `Native`), the tap hook `A.onAct`, `A.leaving`/`A.back` (safe to run twice), `A.busy(label, ms)` around long jobs |
| `src/app.js` | Settings `S` (and moving old settings over), view state `V`, the clock, the tab bar, saving, the `ACT` map of every button action, alerts |
| `src/style.css`, `src/palettes.js` | Emerald night look. palettes.js is the old Orbit month palettes, now only behind Settings, Colors |
| `src/twin.js` | `ST.TWIN` (Y82), GENERATED by `node tests/many.js --update`, never edited by hand: seed 7's fingerprints `ST.fp(ST.pack())` at history years 10, 20, 40 and 60. `many.js` fails with "twin.js is out of date" when a change alters towns without `--update`. first.js's job `'twin'` founds the same town on the phone; the Town health check's last row compares (tools.js) |
| `tests/bottle.js` | A town in a bottle (Y81): opens the zip the phone sends from Settings, Testing (header, town, first day, start copies, flag copies): self-check, flags, the diary, and phone against computer, each build's stretch played again from its start copy with its own code (tag `build-N` in a worktree under `tests/.bt/`, gitignored) and the player's journal; `--make 7` writes the test bottle `tests/bottles/seed7.zip`, `--remake` makes a private-free copy, `--selftest` runs from check.js. Bottles kept in `tests/bottles/` (at most 20, each under 1 MB; the repo is public, so never the owner's own words) |
| `android/` | Thin shell: `MainActivity.java` (the `Native` bridge), `AlertReceiver.java` (alerts and the morning paper), `TownWidget.java` (home-screen widget, `res/layout/widget.xml`), `BottleProvider.java` (hands a bottle in `cache/bottle/` to the share sheet, read-only; no androidx), manifest, gradle |
| `.github/workflows/build.yml` | Checks, builds and releases on every push to `main` |

### Screen ids vs tab words

The screen ids never changed; only the words on the tab bar did. Code, tests and saved settings use the ids.

| Screen id | Tab word |
| --- | --- |
| `town` | Today |
| `people` | People |
| `map` | Map |
| `paper` | News |
| `more` | Town |

Catch up (`catch`) is a page pushed over Today. Skipping a day or a week (`skipd`) shows the `skipping` screen, then its end card (`V.skipEnd`); `skipsee` opens the biggest thing from Today. The tab buttons still use the action `wheel` (`data-act="wheel"`), kept so older code and tests work.

## Rules that must hold

1. **Same seed, same town.** The town carries its own dice (`T.s`, read through `ST.rnd`, `ST.ri`, `ST.pick`, `ST.ch`). Never use `Math.random` or the real clock inside the simulation. Display code (view*, words, look, faces, ui-*, arrive, screens*, fx) and Roger must never roll the dice; use `ST.hash(a, b, c)` for stable variety. `tests/screens.js` draws every screen with the dice made to throw.
2. **Never sort with a random comparator** (`sort(() => rnd() - 0.5)`). It gave different towns in the browser engine once the code warmed up. Roll once per item first, then sort by the rolled key. `ranked(arr, score, luck)` in sim4 does this.
3. **Rewind and alerts depend on rule 1.** Rewind uses the copy of the arrival day kept on the phone (`town.first.json`, made at founding, or rebuilt once in a worker by `src/first.js`). Without one it re-founds from `T.seed` and `T.start - T.off`, but only if the town's `T.sim` equals `ST.SIM`. **Raise `ST.SIM` (sim1.js) in any change that makes the same seed give a different town**, and run `node tests/many.js --update` on purpose. Alerts run a copy of the town forward and schedule notifications for what it finds.
4. **Old saves must keep opening.** New town state goes through `ST.X.init` and `ST.X.upgrade`; `ST.X.tidy` repairs known old faults. A change to saved town data adds a data-version step `X.VSTEP[n]` (sim4.js, run from `repair()` while `T.v < X.VMAX`; never rolls the dice, safe to run twice) and raises `X.VMAX`. Days are offset by `T.off` (100000) in new towns; older saves have no offset.
5. **Every event has a cause.** Create events with `ST.ev(kind, who, { m, p, x, c })` where `c` lists the ids of earlier events that led to it. Each new kind needs wording in `TXT` (view.js or view2.js) and a category.
6. **History has to stay fast.** Sixty years are generated at founding with `ST.coarse = true` (about 6 seconds in node). Keep per-person objects the same shape, and keep new weekly work cheap.
7. **Keep the guide true.** If a screen, label or feature changes, update the matching chapter in `src/screens3.js`.

## Checks before every push

```
for f in src/*.js; do node --check "$f"; done
node tests/check.js        # founds 3 towns, runs 75 years each, audits everything and the laws, save and reload, each law catches its fault
node tests/many.js         # founds 40 towns (catches rare crashes), fixed seeds give the same towns, reopened = left running
node tests/app.js          # Playwright: the app's clock, Since you left, saving, the safety net, Rewind and its kept copy
node tests/run.js 7        # prints one town's numbers, for balance: population, budget, shops, cases
node tests/screens.js      # draws every screen in node, the guide, old names, the dice and the town left untouched
node tests/real.js         # the realism stages' check: founding cost, save size, play speed, kinds and causes, caches (--soft in CI)
python3 tests/shots.py     # Playwright: every screen, the guide's buttons, both resets, page errors (390x844)
SHOTS_SIZE=360x640 SHOTS_PORT=8769 SHOTS_DIR=tests/shots-small python3 tests/shots.py   # the same on a small phone
node tests/long.js --quick # after a simulation change: seed 7 played 50 years day by day, with the list count, the laws and the screens
```

`tests/long.js` is the 200-year run (seeds 3, 7, 11; about 10 minutes a seed; `--all` notes every stop and goes on). Every 5 years it writes a line to `tests/long-out/seed-N.tsv` (gitignored) and walks every list in the light save against `tests/lists.json`: **every new list in the town goes into `tests/lists.json` with its rule** (cap, fixed, grows, thin or hist), or long.js stops on it. It also stops on a broken law, a timer-like number, a shop kind gone with no event saying why, a save that grows faster in its second century or passes 9 MB, and a year table in data.js without `after` (what each column does after its last year: hold, trend or cycle). `node tests/long.js --self-test` runs in check.js. Never in build.yml.

`tests/check.js` also runs in CI. It opens the old saves `tests/old-save-build4.json.gz`, `old-save-build14.json.gz` and, from stage S1 of the realism work, `old-save-prev.json.gz` (written before a stage's first edit with `node tests/mkfixture.js tests/old-save-prev.json.gz`). `tests/real-baseline.json` holds build 14's numbers that `tests/real.js` measures against; `node tests/real.js --prev` writes `tests/real-prev.json` at the end of each stage. `tests/shots.py` runs in CI at 390x844 and 360x640 as a warning only (a failure does not stop the build); still run it yourself, then look at the pictures in `tests/shots/` and `tests/shots-small/`. It checks that rewinding twice gives the identical town. After a simulation change, run `tests/run.js` on a few seeds and look for drift: shop cash, the town bank balance, population, how often the wrong person is convicted.

## Emerald night style

- Dark green night. Tokens live at the top of `style.css`: `--bg`, `--bg-2`, `--bg-3`, ink `--ink`, `--ink-2`, `--ink-3`, spacing `--s-*`, corners `--r-*`.
- Fonts: Manrope for everything you read and tap, Source Serif 4 for big titles and numbers. Bundled at build time.
- Three surfaces: the page, glass cards (`card`, `card hot`), and sheets that slide up from the bottom.
- One label style for section heads (`lbl`, `shead`). Gold (`--gold`) is for numbers and ages; frog green (`--frog`) is only for things you can tap; the moon colour (`--moon`) is for "Only you know".
- A tab bar along the bottom: Today, People, Map, News, Town. It hides on pushed pages. Left-handed mirrors Roger's corner and the toast.
- Reuse before adding: `card`, `hero`, `row`, `lbl`, `chip`, `seg`, `tag`, `btn primary`, `numRow`, `face` (and the older `kv`, `pchip`, `prow`, `erow`, `wide`).
- Less motion (`S.calm`, or the phone's reduce-motion setting) puts `calm` on `<html>`: no endless animations, fades only, Roger calm.
- Wording: plain, short, concrete. Things only the player can see are tagged "Only you know". Never write "wheel", "More," as a place, "Town screen", "the frog" or "Catch up button"; `tests/screens.js` checks.

## Roger

Roger is the frog mascot, a small green frog in a hat. Call him Roger in every word the player sees.

- API (`ST.Frog`, also `window.Frog`): `mount(host, opts)` makes a live drawing, `still(pose, size, opts)` returns a still SVG string (works in node), `count()` is how many live ones exist, `calm` switches off hops, `poses` lists the poses.
- Live drawings only on Today, the arrival screens (start, name, writing, hello), the deck's strip, the deck's end card, Catch up's strip, the skipping screen and the toast. Everywhere else use `Frog.still`.
- Mount only through `ST.FX` (fx.js): it mounts on `[data-frog]` hosts after each draw and sweeps dead ones. No more than 3 alive at once (`tests/app.js` checks).
- His lines come from `W.rogerLine`, `W.deckSay`, `W.catchSay` and `W.skipSay` (words.js) and are about what really happened. Never build a line from secrets.
- With `S.roger === false` his line shows as plain text in a card and no frog is drawn anywhere.

## Android notes

- Buzzes go through `ST.FX.buzz(kind)` (or `A.buzz`): kinds tick, seg, click, confirm, reject, heavy, lift, whoosh. They call `Native.haptic(kind)`, or the browser's vibrate. Off when `S.buzz === false`. Untested on a real phone.
- Package `com.sirbigsad.smalltown`. Bridge methods: `Native.save`, `load`, `haptic`, `share`, `bars`, `schedule`, `notifAllowed`, `askNotif`, `takeOpen` (what a tapped alert opens), `widget`, `widgetCount`, `keepPut`/`keepGet`/`keepDel`/`keepList` (restore points and kept towns, files/keep/*.json), `saveFile`/`openFile`/`takeFile` (a town to or from a file); from build 16 (S0.5) `toolPut`/`toolGet`/`toolDel`/`toolList` (files/tools/, gzip for "1"), `diaryJava`/`diaryClear` (the Java side of the crash diary: uncaught exceptions, the page closed for memory, freezes over 5 s), `toolBusy` (a long job's own time limit for the freeze watchdog), `device`, `charging`, `shareBottle(header)` (Java zips the header with town.json, town.first.json and the gzipped `flagm-*` and `seg-*` tool files into `cache/bottle/` and shares it through `BottleProvider`; answers "ok", "nofirst" or "fail"). MainActivity builds its WebView in one method `makeWeb()`, rebuilds it after `onRenderProcessGone` (only in front, at most 3 times a minute), pings the page every 2 s while open, and calls `ST.APP.leaving` / `ST.APP.back` from `onPause` / `onResume`. Java and manifest changes go through a `workflow_dispatch` build on a branch first. Alerts, the morning paper and the widget's moments are all planned on leaving by `ST.TIME.plan` (time.js) on a copy of the town. In a desktop browser the app falls back to localStorage (`smalltown.settings`, `smalltown.town`).
- The signing keystore `android/release.p12` is committed on purpose, matching the owner's other Orbit apps, so every build installs over the last one. Do not replace it or updates will stop installing.

## What exists

- Build 1: the town, people, families, businesses, council, gossip, the paper, the map, causes and effects.
- Build 2: daily digest, relationship stories, map preview, weekly recap, alerts for followed people, pets.
- Build 3: the sim4 layers listed above, diaries, the guide, and Reset the town (rewind, a different past, a different town).
- Builds 4 to 10: deeper lives and a deeper town (see the git history and earlier ids in `news.js`).
- Emerald night, stage 1: the new look, the five tabs, Roger on Today, tips that don't block, buzzes, the Time sheet with skip a day or a week, the rewritten guide (27 chapters). Its What's new id is `emerald1`.
- Emerald night, stage 2: the start screen and name step under a night sky, the town building itself while its past is written (rolling year, a buzz per decade), the hello card, and Meet the town: a deck of cards for every person, home by home, or the 12 who matter most first, with swipes, follow by swiping up, sealed secrets, goals at 25, 50 and 100, a Jump sheet, and a quiet "Meet the town" row on Today and People (E4). Deck progress is kept per town in `S.decks[A.firstKey()]` (four towns at most). New towns land on the hello card (`found` from the name step and `codego`); Rewind, a different past, kept towns and files land on Today. What's new id `emerald2`.
- Emerald night, stage 3: family line and role tags under every name, moods that fit the life, grudges in plain words with names you can tap, a whole life on the Story tab, story pages with who it touches and what came of it, real headlines, decade chapters in Past years, homes ordered by what is going on, Only you know in chips with the favorite children folded and every secret sealed until tapped (its words are not in the page until `unseal` sets `V.open[key]`), the Bad blood page, and Town at a glance (tap a group: People with `pf = 'g:<group>'`). New actions `unseal`, `schip`, `glance`. What's new id `emerald3`.
- Emerald night, stage 4: Catch up as a stack of cards ("Since you left (n)" after time away, your people first, births, deaths, weddings, comings and goings, police news and the little things each grouped into one card, Roger reacting to each, an "All caught up" finish line that also does what Done does on Today; "See as a list" kept in `S.clist`; action `ccard`). Skipping a day or a week (`skipd`): the date flips, a sun and moon turn and Roger sleeps, paced at about two seconds a day (a week in about three); then Roger wakes and names the biggest thing (`W.skipBig`), with See what happened (`skipsee`), Catch up on the rest and Back to Today. Skipping years and Until something big keep their old screen and endings. What's new id `emerald4`. Buzzes and the look on a real phone are still untested.
- Realism stage S0 (build 15, What's new id `real0`, `ST.SIM` 4, data version `T.v` 4): S0-A the plumbing in sim5.js (caches, hook lists, short absences, the load guard) and `tests/real.js`; S0-B the real years (`ST.WY`), money in its year's dollars (`ST.cash`; "in today's dollars" for old figures), headlines for every big kind (`W.headline`) and the Ledger's lead by weight (`W.pickLead`), honest talk (no third-person own news, true quote lines, price talk only when prices rose, coffee prices remembered) and diaries that won't believe rumors about their own child; the guide chapter "The years going by"; S0-C small simulation fixes: deaths at hours that fit the cause, sudden deaths citing the heart, lung or blood-pressure condition (its event in `p.hc[i][3]`) and long illnesses following long conditions, recessions following `WY.econ`, wrecks at real spots (`D.SPOTS`, `x.at`, `ST.spotAt`; victims who could be there; only Main and Church brings up the stoplight, which then makes that corner safer), graduation on the first Saturday in June, the parade led by the oldest who is well, burned-out houses that stand empty (`l.ruin`; the family stays with kin, in an empty house or at the motel as `h.tmp`, then `displaced` and `rebuilt`), things in their years (`D.ROLEFROM` barista, `D.COMMUTE`, the lunch counter `ST.eraName`, the scratch ticket, Milford news `X.NNEWS`), brides' names, wives at work, recovery and enlisting from `ST.WY`, and town hall weddings.
- Guard rails I, part S0.6-A (build 17, What's new id `y2`, no SIM raise, no data version step): the laws of the town (`src/laws.js`, 80 laws; the Town health check's first row "The laws of the town: 80 hold", groups with a tick or how many are broken, tap a group (`lawg`, `V.lawg`) for its laws and a broken law's people, "Not for this town" folded, "Repairs made on this phone"); `ST.noteRepair` (sim5.js, a no-op; tools.js counts each X.tidy repair in the tools storage `repairs`); the bug report lists the broken laws; check.js, many.js (its old lives, sense and floors are now laws), real.js, run.js and the bottle judge every test town by the laws. 13 laws the code breaks today wait for the stage that fixes them (`from` 5, 6 or 14; b-old and t-after-death only break after decades, found by the 200-year run). The guide's "Settings and resetting" explains them. Not tried on a phone.
- Guard rails I, part S0.6-B (same build, `y2`, no SIM raise, no data version step): nothing grows forever (Y73) and the 200-year run (Y72), tests only. `tests/long.js` plays seeds 3, 7 and 11 for 200 years day by day (`--quick`: seed 7, 50 years) and stops on a list with no rule in `tests/lists.json` or over its rule, a list growing in a straight line while the town stays the same size, a broken law, the self-check, a timer-like number, a shop kind, church or school gone 30 years with no event saying why, a save over 9 MB or growing faster per person in its second century, a day 2.5 times slower than in year 5, saved-and-reopened going differently, or a screen showing undefined, NaN or the wrong year (`tests/drawall.js`, the draw list moved out of screens.js; also `node tests/drawall.js <town.json> '<path>'` and `tests/bottle.js --draw`). `D.ERA.after` says what each column does after its last year (prices `trend`, the rest `hold`; ST.WY unchanged). Leaks it found wait as `known` in lists.json for the next SIM stage. The self-check's population band is now the laws' (`ST.LAWS.bounds`). What's new gained the 200-year line.

## Ideas the owner kept for later

Ask before starting any of these. Each would be its own repo in the same style.

- **Sim coding school:** an app that teaches the owner to code their own sim; the lessons build a small version of this town.
- **One life**, **Recipe box**, **Taste log.**