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

Script order (see `src/index.html`): palettes, data, yard, sim1, sim2, sim3, sim4, sim5, sim6, sim7, sim8, sim9, sim10, sim11, sim12, sim13, sim14, sim15, sim16, sim17, sim18, view, view2, close, words, audit, laws, faces, frog, screens, screens2, screens3, screens4, look, ui-today, ui-people, ui-map, ui-news, ui-town, arrive, time, news, fx, twin, app, tools. `index.html` starts with a five-line inline script that keeps errors from before the app has started (`window.__errs`). `tests/screens.js` loads everything except fx, app and tools (through `tests/drawall.js`, which holds its draw list so `tests/long.js` can draw a town's screens too). `src/first.js` (a worker) loads data, sim1 to sim18, view, view2, time and twin (never close.js) (twin only for its job `'twin'`, the twin check). Every simulation file after sim4 is listed in `ST.SIMFILES` (sim1.js) and marks itself loaded on its last line; `ST.newTown` and `ST.unpack` refuse to run without it ("Town rules file missing"). A new sim file goes into `src/index.html`, `src/first.js` and the require lists of `tests/check.js`, `many.js`, `run.js`, `drawall.js` (screens.js, long.js and text.js load through it), `museum.js`, `ledger.js`, `lawtest.js`, `monkey.js` and `slow.js` (real.js, life.js, mkfixture.js and bottle.js find the sim files themselves). sim13.js was made before sim9 to sim12 exist, so it loads right after the last of them there is (sim9 from S6-A, sim10 from S7-A, sim11 from S9-A) until they all do.

**Before you edit a file, read its row in `docs/FILES.md`** (`grep -n 'src/sim8.js' docs/FILES.md`), and search `docs/HISTORY.md` for the event kind, test or number you are about to change. New detail goes there: a file's fields and functions into its row, a stage's story at the end of the history. This file is loaded whole into every session, so keep it short: one or two sentences a file, one line a stage.

| File | In short |
| --- | --- |
| `docs/FILES.md` | The full row of every file below: fields, functions, rules, why. Read a file's row before editing it |
| `docs/HISTORY.md` | Every stage in full: events, screens, tests, tuning, measured numbers |
| `src/data.js` | Names, jobs, shops, council issues, the year table `D.ERA` and every word list (`ST.D`) |
| `src/yard.js` | `ST.D.REAL`, real small-town numbers by decade. Display and tests only, never read by a sim file or a worker |
| `src/sim1.js` | Core: dice, dates, people (`PDEF`), households, places, events, memory, `ST.newTown`, `ST.SIM`, `ST.SIMFILES`, the tuning desk `ST.TUNE` |
| `src/sim2.js` | Lives: talk, gossip, love, marriage, work, drink, trouble, illness, death, moving, `ST.weekly` |
| `src/sim3.js` | Town: weather, economy, shops, mill, council, elections, school, `ST.stepDay`, `ST.pack` / `ST.unpack` |
| `src/sim4.js` | `ST.X`: skills, wills, circles, debts, promises, budget, cases and trials, `X.init`, `X.upgrade`, `X.tidy`, `X.VSTEP`, `X.VMAX` |
| `src/sim5.js` | Where and when (`ST.whereIs`, usuals, the town's clock), the caches `ST.K(T)`, the hook lists `ST.hook`, `ST.mv` for money, the real years `ST.WY`, `ST.hashK`, the census. Its where-functions are read by the simulation |
| `src/sim6.js` | Inner life: belief, moods, strain, grief, low stretches, fears, pills, what is on their mind |
| `src/sim7.js` | Money and houses: family names, head starts, luck, the bank and loans, landlords, house prices and wear, streets, the creek |
| `src/sim8.js` | Working days and weather: snow, ice and heat, shifts, gas, the night, trades, holidays, birthdays, falls, the working year, the calendar (`ST.cal`, `ST.calDays`) |
| `src/sim9.js` | Secrets and talk: old talk, confidings, lies, seen, witnesses, leverage, the officer, names that stick, town characters |
| `src/sim10.js` | Lives: dreams, drinking and sobriety, sickness and care, funerals, family feuds, babies, hidden fathers, the ones who left, sixteen, the hard house, searches, timing of a life |
| `src/sim11.js` | Churches, graves, the town's mood, Friday nights, the fair, summer jobs, the time capsule, farms, the union and the strike |
| `src/sim12.js` | The weather's memory and records, droughts, floods and the buyout, world days, the draft; what houses have, the supercenter and chains, the county, manners by the decade; newcomers, strangers on Route 9, 2020 (S10); bad bends and legends, the Ledger's editor, photographs (S11) |
| `src/sim13.js` | Daybooks `l.db`, catching up only when touched (`X.catchUp`), little things `ST.lt`. Loads after sim12 |
| `src/sim14.js` | Talk: a record of every talk in play `T.tk`, what two people talk about `ST.topic`, open questions friends ask about `p.oq`, what each place talks about `ST.placeTopics`, private talk half heard (the wrong story), and talk that changes minds `p.vw`, `T.mc`; reasons that last `p.rk`, `p.rf` (`ST.never`), arguments that climb `ST.ladder`, not speaking `p.ns`, sayings `T.say` (S17); everyone's own version of a fight or a wreck (`ST.versionOf`), lines people are quoted on `T.qt`, the best man; what a person keeps not saying `p.un` (`ST.hides`), who is home for supper `h.sup` |
| `src/sim15.js` | Animals `T.A` (a household holds their numbers, `h.an`; read them with `ST.petsOf`, `ST.petOf`, `ST.animal`): breed, body, homes, the people they love, how they come and how they die, tricks and habits, work, the walk `ST.walkOf`, what an animal does for people, cats with two homes and the diner's own; litters and who gets the dog, the vet's bill and lost dogs, bites, barking and small claims, the shelter, the officer and the town dog `T.tdog` (S18) |
| `src/sim16.js` | Shops (S14): the owner's share and the month's real books (`D.BOOKS`), opening hours, the staff roster `ST.roster` (whereIs reads it), the note on the door, the drawer that comes up short, shelves and runs on them, who a shop buys from, menus and the special; which store each home uses and why (`h.shop`, S19), families on the book (`b.tab`), the rules of a bar, and shops sold on a handshake with a sign that keeps the old name (S19-C); the mill's customers, its three lines and the safety board; what somebody knows through the job (`p.kw`), bad checks by the register (`b.bc`) and robberies; the motel's register and who lives there (`b.reg`, `b.hid`), the garage's bays (`b.bay`, `ST.toBay`) (S22) |
| `src/sim17.js` | Homes (S15): the seven parts of a house (`D.PARTS`, `ST.house`, `ST.houseMonth`), what breaks and who pays, who fixes it and how well (`l.pf`), the plumbing and heating shop and its waiting list, hail and the crews after it, the cold snap, empty houses, why a fire starts and who the siren brings, what a house shows the street `ST.street`. From S20: paydays, pockets, late pay, the coffee can, the short month `ST.SHORTWAYS`, things with a past `T.thg` (`ST.thingsOf`, `ST.giveThing`), moving day and estate sales, every car and truck `T.V` (read with `ST.veh(h)`); who does what `h.ch` and the family dishes `h.dish` (S21); herds and barn cats `b.hd` (S21) |
| `src/sim18.js` | The body (S16): sleep, weight, fitness and pain `p.bd`, and what being tired, worn out or in pain does (`ST.tired`, `ST.tiredMark`, `ST.bodyRisk`); old injuries `p.inj`, what goes around `p.cg` / `T.cgs`, putting off the doctor `p.sy`; what people notice about each other `ST.eye`, `ST.showing`, `p.nt`; habits and quitting `p.hab`, `p.quit`; the list on the fridge `p.td`, `ST.steady`, lights shut off `h.lo`; plans with steps `p.plan` (S23, `ST.planStart`), things lent `T.lent` |
| `src/view.js`, `src/view2.js` | Turning the simulation into words: `ST.text`, digest, stories, talk, diaries. Pronouns only through `ST.pro` |
| `src/close.js` | `ST.Z`, the close-ups (day strip, errands, counts, register, talks, suppers, how each person talks: `Z.say`). Display only: never the dice, never writes `T`, never in a worker |
| `src/words.js` | `ST.W`: display words shared by the screens, Roger's lines, `W.adult`, `W.vary`. Cached in `W.cache`, never on `T` |
| `src/faces.js` | `ST.Faces`: a stable drawn face for every person, as they are (or were) on a given day |
| `src/frog.js` | `ST.Frog`: Roger, the mascot. See "Roger" below |
| `src/look.js` | `ST.LOOK`: the UI kit (icons, rows, top bar, chips, tip cards) and the "?" head |
| `src/ui-today.js`, `ui-people.js`, `ui-map.js`, `ui-news.js`, `ui-town.js` | The five tabs and their pages, the person page, Catch up, Settings |
| `src/arrive.js` | The start, the name step, writing the past, hello, the Meet the town deck |
| `src/fx.js` | `ST.FX`, browser only: buzzes, Roger's live drawings, card physics, the skipping screen |
| `src/screens.js`, `src/screens2.js` | The deeper pages and cards (`ST.UI.*`) |
| `src/screens3.js` | The in-app guide (`ST.GUIDE`); chapters are found by title, not number |
| `src/screens4.js` | The pages for what isn't a person: an animal (`UI.animal`), a shop with its tabs (`UI.shop`), the inside of a house (`UI.inside`) |
| `src/time.js` | `ST.TIME`: runs a copy of the town ahead for alerts, the morning paper, the widget, What if? |
| `src/audit.js` | `ST.audit`: the self-check shared by the tests and the Town health check |
| `src/laws.js` | `ST.LAWS`: the laws of the town, pure, each judged from its `from` version. Display and tests only, never a worker or a sim file |
| `src/news.js` | `ST.NEWS`: the "What's new" card. A new `id` and items in every release; an item that needs a phone to check is `{ t, try }`. Ends with what was tried on a phone, or "Not yet tried on a phone." |
| `src/tools.js` | `A.TOOLS`, browser only: the bottle's logs, the twin check, the crash diary, flags, the tester's clipboard. Never touches the town |
| `src/app.js` | Settings `S`, view state `V`, the clock, saving, the `ACT` map of every button, alerts. Timers go through `A.every` |
| `src/style.css`, `src/palettes.js` | The Emerald night look; the old month palettes behind Settings, Colors |
| `src/first.js` | The worker that founds a town again (Rewind's copy, the twin check). Loads the sim files, never close.js |
| `src/twin.js` | GENERATED by `node tests/many.js --update`, never edited by hand |
| `android/` | The thin shell: the `Native` bridge, alerts, the widget, the bottle's share sheet |
| `.github/workflows/build.yml` | Checks, builds and releases on every push to `main` |
| `.github/workflows/night.yml` | The night shift: the slow checks, every night. Never builds or releases |
| `tests/found.js` | The one way a test founds a town |
| `tests/check.js`, `many.js`, `real.js`, `screens.js`, `run.js` | The everyday checks (see "Checks before every push") |
| `tests/drawall.js` | The draw list shared by screens.js, long.js and text.js |
| `tests/dated.js` | `atDate(T, y, m, d)` plays a copy to a date |
| `tests/mkfixture.js`, `tests/museum.js` | Old saves: writes a stage's fixture; opens the last 12 releases' towns |
| `tests/bottle.js` | Opens a town in a bottle and compares phone and computer. `--make 7` writes the test bottle. The repo is public: never the owner's own words in it |
| `tests/ledger.js` | Every dollar accounted for (rule 8) |
| `tests/lawtest.js` | Each law catches its own fault |
| `tests/lists.json`, `tests/long.js` | The rule for every list in the town, and the 200-year run that keeps to them |
| `tests/kinweb.js` | How related the town becomes over 200 years (long.js, `run.js --web`) |
| `tests/life.js`, `tests/tune.js`, `tests/moved.js` | The real-life and seam checks, the tuning desk, "Towns in this build" in the release notes |
| `tests/story.js`, `tests/text.js` | The story report card, the text police |
| `tests/slow.js`, `tests/monkey.js`, `tests/night.js`, `tests/calib.js` | Speed on a cheap phone, 2,000 random taps, the night shift's report, the CPU meter |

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
8. **Money moves only through `ST.mv`** (sim5.js, S0.7-A): `ST.mv(fromKind, from, toKind, to, amount, why)` with kinds `'h'` (a household, its `h.sav`), `'b'` (pass the lot, its `l.biz.cash`), `'t'` (`T.bud.cash`), `'p'` and `'c'` (a person's pocket `p.pk` and coffee can `p.can`), `'in'` and `'out'` (money from and to outside the town); `ST.mvSet(kind, holder, value, why, part, partWhy, ...)` for a rounded sum, a cap or a clamp; `ST.mvEnd` / `ST.mvNew` (record only) when a holder ends or starts with money. Work the amount out once, before the call, so the sums stay the same floats. No sim file writes `.sav`, `.cash`, `.pk` or `.can` itself: `tests/real.js` greps for it (a write that moves no money carries `// mv-ok: why` and is listed in real.js), and `tests/check.js` checks with the ledger on that every year balances to the dollar.

Things that went wrong before, worth knowing before you start (each has its story in docs/HISTORY.md):

- **Every coming and going has a reason code.** A new leaving or arriving calls `ST.moved(ei, why, n)` and its reason goes in `D.MOVEWHY` (data.js).
- **A to-do's own field must never be called `k`** (it is the to-do's kind).
- **Following someone never changes the town.** No dice, hour or day may depend on `T.follow`, on whether an event was kept, or on an event's id; hash from people and days instead (`ST.hashK`).
- **Person objects keep one shape.** A new person field goes into `PDEF` (sim1.js); set a map entry to null rather than deleting it (a deleted key slows everyone); keep numbers whole with `| 0` (a -0 once made every person slow).
- **The town, homes, lots and businesses keep one shape too** (`ST.LATE`, sim1.js): a field that comes later in a life is in the object from the start as undefined. Write it with `ST.kset(h, 'truck').truck = ...`, take it away with `ST.kdel(h, 'truck')`, never `delete`; put a new one at the end of its `LATE` list. The save writes them in the order they came (`ST.plain`). This alone made founding a quarter faster.
- **`ST` must not hold too many names of its own** (past about 1,000 the engine makes it slow, and everything with it): `ST.fold` keeps its functions in layers, check.js watches the line. New small per-person bags of names are made with `ST.bag()`.
- **Never an object literal of 128 fields or more**: V8 makes it a slow dictionary. People are made by a constructor built from `PDEF` (`ST.fat`), so `PDEF` may grow past that; a new person field goes into `PDEF` and nowhere else.
- **Anything the simulation reads must not come from a display cache** (`W.cache`, a week's worry): a reopened save would go another way. A cache in `ST.K(T)` needs a `ST.KCHK` that rebuilds it.
- **What the lighter save leaves out** (ties and reasons of the long dead, listeners of dead talk) must not be read by the simulation.
- **Yearly and monthly work is spread**: people through `ST.calDays`, households on day `1 + h.i % 28`. Never pile work, or events, on January 1 or the 1st.
- **New weekly or daily work must be cheap** (see "Speed" below).
- **Night issues** are test output, data only; they may come from an older build than the code in front of you.
- **`ST.whereIs`, `ST.OPEN`, `ST.meetAt`, `ST.usualAt`, `ST.spotOf` and the clock are read by the simulation**: a change to them changes towns.
- **Nothing sexual about anyone under 18, ever.** `D.TEENPREG` kinds are never printed and Roger only says "I’m here."; hard news goes through `W.QUIET` / `W.hushRoger`. Every new line goes through `W.adult`. No real people.

### Speed

Founding must not creep up stage by stage. Before adding work to a daily, weekly or monthly path: use the lists and caches there are (docs/FILES.md, sim5.js's `ST.K`), return early on the cheapest test first, roll the dice before the expensive search when the order allows it, never scan `T.E`, `T.P`, `T.L` or `T.live` once per person, and never build arrays with `map` / `filter` / `Object.keys` per person. A speed-up must leave towns byte for byte the same: `node tests/many.js` without `--update`. Profile with `node --cpu-prof`.

## Checks before every push

```
for f in src/*.js; do node --check "$f"; done
node tests/check.js        # founds 3 towns, runs 75 years each, audits everything and the laws, save and reload, each law catches its fault
node tests/many.js         # founds 40 towns (catches rare crashes), fixed seeds give the same towns, reopened = left running
node tests/museum.js       # the old-saves museum: the last 12 releases' towns, the kept old saves and the bottles open with nobody's name or family changed, and play a year
node tests/app.js          # Playwright: the app's clock, Since you left, saving, the safety net, Rewind and its kept copy
node tests/run.js 7        # prints one town's numbers, for balance: population, budget, shops, cases
node tests/screens.js      # draws every screen in node, the guide, old names, the dice and the town left untouched
node tests/text.js --quick # the text police: every sentence of three towns' screens (he and she, ages, dates, money, a/an, sealed and banned words)
node tests/story.js --grade --seeds 7   # the story report card for one town (a warning; about a minute)
node tests/real.js         # the realism stages' check: founding cost, save size, play speed, kinds and causes, caches (--soft in CI)
python3 tests/shots.py     # Playwright: every screen, the guide's buttons, both resets, page errors (390x844)
SHOTS_SIZE=360x640 SHOTS_PORT=8769 SHOTS_DIR=tests/shots-small python3 tests/shots.py   # the same on a small phone
node tests/long.js --quick # after a simulation change: seed 7 played 50 years day by day, with the list count, the laws and the screens
node tests/life.js         # after a simulation change: 40 towns against real small-town numbers and the seam at arrival (about 1.5 minutes on 4 cores)
node tests/monkey.js       # after a change to screens or buttons: 2,000 random taps in a browser (about 5 minutes; Playwright)
```

`tests/long.js` is the 200-year run (seeds 3, 7, 11; about 10 minutes a seed; `--all` notes every stop and goes on). Every 5 years it writes a line to `tests/long-out/seed-N.tsv` (gitignored) and walks every list in the light save against `tests/lists.json`: **every new list in the town goes into `tests/lists.json` with its rule** (cap, fixed, grows, thin or hist), or long.js stops on it. It also stops on a broken law, a timer-like number, a shop kind gone with no event saying why, a save that grows faster in its second century or passes 18 MB, and a year table in data.js without `after` (what each column does after its last year: hold, trend or cycle). `node tests/long.js --self-test` runs in check.js. Never in build.yml.

`tests/many.js --towns 500 --years 5 [--shard i/8] [--catch]` is the big run (S0.7-B, Y74; about 8 s a town): the laws after every played year, then how often each kind ran, the rare kinds, the kinds that swing, and the worst town for each of run.js's numbers. With `--catch` a town that throws or breaks a law leaves its last good monthly copy in `tests/caught/<seed>-<day>.json.gz` (gitignored); `node tests/many.js --replay <file>` plays it day by day to the failure with the stack. A shard writes `night/many-<i>.json` (gitignored), read back as one run by `--merge`. `ST.TEST.throwAt` (sim3.js, tests only) plants a throw for `--self-test`.

`tests/museum.js` (S0.7-B, Y86) runs in build.yml before the APK, and a failure stops the release: `--make town-2y.json.gz` saves this build's own town (seed = run number, 2 years) and the release posts it beside `SmallTown.apk`; then the towns of the last 12 releases (through `gh api`, kept in `tests/.museum/`, gitignored), the old-save fixtures and `tests/bottles/` open with this code. Anyone's name, birth, death, parents, husband or wife or children changing on opening fails, unless a repair that declares the field through `ST.noteRepair(name, fields)` was made while that save opened: a new X.tidy repair that changes people must declare its fields. Then the laws, a year, the self-check and 30 days reopened. `--self-test` runs in check.js, with `many.js --self-test`.

**The night shift** (`.github/workflows/night.yml`, S0.7-C) runs the slow checks every night: the 200-year run, 500 towns, the museum and the monkey (and later stages' checks once their files exist). It writes what it found in plain words in the GitHub issue titled **"Night shift"** (label `night`), with one more issue per new kind of problem and its replay command; an issue closes itself when its problem is no longer seen. It never blocks a release. The issues are public: they quote test output only, never a bottle's contents, a flag's note or anything from the owner's phone. GitHub pauses scheduled workflows after 60 days with nothing pushed; from day 45 the issue says so. To switch it back on: in the GitHub app open the repo, then Actions, Night shift, and Enable workflow. Read the Night shift issue before starting a stage.

`tests/check.js` also runs in CI. It opens the old saves `tests/old-save-build4.json.gz`, `old-save-build14.json.gz` and, from stage S1 of the realism work, `old-save-prev.json.gz` (written before a stage's first edit with `node tests/mkfixture.js tests/old-save-prev.json.gz`). `tests/real-baseline.json` holds build 14's numbers that `tests/real.js` measures against; `node tests/real.js --prev` writes `tests/real-prev.json` at the end of each stage. From S1 real.js times the main thread's CPU (`tests/calib.js`; the process's CPU also counted V8's background compiler and swung by a fifth), each piece of work between two calibrations and play a year at a time; both reference files were measured again that way (`meter`, `remeasured`; `node tests/real.js --speed` on a worktree of that build's code). S1's own play cap is S0 + 0.3 ms a day (PLAN S1-C step 2); later stages +10%. `tests/shots.py` runs in CI at 390x844 and 360x640 as a warning only (a failure does not stop the build); still run it yourself, then look at the pictures in `tests/shots/` and `tests/shots-small/`. It checks that rewinding twice gives the identical town. After a simulation change, run `tests/run.js` on a few seeds and look for drift: shop cash, the town bank balance, population, how often the wrong person is convicted.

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
- Package `com.sirbigsad.smalltown`. Bridge methods: `Native.save`, `load`, `haptic`, `share`, `bars`, `schedule`, `notifAllowed`, `askNotif`, `takeOpen` (what a tapped alert opens), `widget`, `widgetCount`, `keepPut`/`keepGet`/`keepDel`/`keepList` (restore points and kept towns, files/keep/*.json), `saveFile`/`openFile`/`takeFile` (a town to or from a file); from build 16 (S0.5) `toolPut`/`toolGet`/`toolDel`/`toolList` (files/tools/, gzip for "1"), `diaryJava`/`diaryClear` (the Java side of the crash diary: uncaught exceptions, the page closed for memory, freezes over 5 s), `toolBusy` (a long job's own time limit for the freeze watchdog), `device`, `charging`, from build 21 (S1.3-C) `closedLog`, `shareBottle(header)` (Java zips the header with town.json, town.first.json and the gzipped `flagm-*` and `seg-*` tool files into `cache/bottle/` and shares it through `BottleProvider`; answers "ok", "nofirst" or "fail"). MainActivity builds its WebView in one method `makeWeb()`, rebuilds it after `onRenderProcessGone` (only in front, at most 3 times a minute), pings the page every 2 s while open, and calls `ST.APP.leaving` / `ST.APP.back` from `onPause` / `onResume`. Java and manifest changes go through a `workflow_dispatch` build on a branch first. Alerts, the morning paper and the widget's moments are all planned on leaving by `ST.TIME.plan` (time.js) on a copy of the town. In a desktop browser the app falls back to localStorage (`smalltown.settings`, `smalltown.town`).
- The signing keystore `android/release.p12` is committed on purpose, matching the owner's other Orbit apps, so every build installs over the last one. Do not replace it or updates will stop installing.

## What exists

One line a stage. The full entries are in `docs/HISTORY.md`.

- Builds 1 to 3: the town, digest and stories, the sim4 layers, diaries, the guide, Reset the town. Builds 4 to 10: deeper lives.
- Emerald night, stages 1 to 4 (`emerald1` to `emerald4`): the look, the five tabs, Roger, the arrival, the Meet the town deck, headlines, sealed secrets, Catch up as cards, skipping days.
- S0 (build 15, `real0`, SIM 4): caches, hooks, the real years, dollars that age.
- S0.5 to S0.7 (builds 16 to 18, `y1` to `y3`): phone tools, the laws, the list count, the ledger, 500 towns, the museum, the monkey, the night shift.
- S1 (build 19, `real1`, SIM 5): next-door neighbors, usuals, the town's clock.
- S1.2 (build 20, `y4`, SIM 6): the yardstick, the census, the real-life check, the tuning desk.
- S1.3 (build 21, `y5`): the text police, the story report card, Roger's variety, speed on a cheap phone.
- S1.5 (`deep0`, SIM 7): close-ups, daybooks, the day hour by hour, a life in numbers, little things.
- S2 (build 24, `real2`, SIM 8): belief, moods, strain, grief, low stretches, pills.
- S3 (build 25, `real3`, SIM 9): family names, luck, the bank, landlords, houses and streets, the creek, names by decade.
- S4 (build 26, `real4`, SIM 10): weather people live through, shifts, gas, the night, trades passed on.
- S5 (build 27, `real5`, SIM 11): holidays, birthdays, falls, the working year, porch arguments, the calendar.
- S6 (build 28, `real6`, SIM 12): old talk, confidings, lies, witnesses, leverage, the officer, names that stick, characters.
- S7 (build 29, `real7`, SIM 13): dreams, drinking, sickness and care, funerals, family feuds, who dies and when.
- S8 and S9 (build 30, `real9`, SIM 15): babies and hidden fathers, the ones who left, sixteen, the hard house, searches, the timing of a life, two churches, graves, the town's mood, Friday nights, the fair, summer jobs, the capsule, farms, the union and the strike.
- S10 and S11 (build 31, `real11`, SIM 17): weather with a memory, world days and the draft, what the years bring, Main St against the world, newcomers, 2020, who comes and goes, named places, legends and their tellers, the Ledger's editor, photographs, faces that show a life, each census beside real small towns.
- S12 and S13 (`deep2`, SIM 19): talks that really happened, voices, each place's own talk, half-heard stories, changed minds; animals with bodies and favorites, a dog's page and day, tricks, the walk, the dog that knows, cats with two homes.
- S14 and S15 (build 33, `deep4`, SIM 21): shops with real books, hours and a roster, a short drawer; shelves, suppliers and menus; following a shop, its till, and the regulars' usual; houses made of parts, cold snaps, fires from the spark to what was saved; who fixed what, the plumbing and heating shop, hail; inside a house room by room, and what the street sees.
- S16 and S17 (`deep6`, SIM 23): bodies that sleep, gain, tire and hurt; old injuries, flu in real rooms, doctors put off; what people notice, habits, the list on the fridge; reasons that last, arguments that climb, sayings; everyone's own version, words that stick, speeches; the supper table and what a person keeps not saying.
- S18 and S19 (`deep8`, SIM 25): litters and bloodlines, who gets the dog, the vet bill, lost dogs, bites and barking, the town dog and the shelter; shops that carry families on the book, where homes shop and why, machines that quit, the inspector, payroll, the till at a wedding, talk at the counter, the rules of the bar, shops handed over on a handshake.
- S20 (`deep10`, SIM 27): real paydays, pocket money, late paychecks, the coffee can, the month that comes up short; things with a past, moving day, estate sales, the kitchen-table month; cars and trucks with a whole life, and the papers a story leaves.
- S21 (`deep10` too, SIM 27): who does what in a house and what an unfair split costs, family dishes that stop with their cook; gardens, late frosts and the canning shelf; deer, coyotes, raccoons and the big buck; farms with real herds, working dogs and coonhounds.
- S22 (`deep12`, in progress): the mill's named customers and their contracts, its three lines and old machines, the safety board at the gate; jobs that know things and the leaks, bad checks by the register, a shop robbed at closing; room 6 at the motel and its register, trucks in the garage's bays and what the mechanic knows.
- S23 (`deep12` too, in progress): plans with real steps (a shop, a house, school, the council, getting out) and what stops them; things lent and never given back.

## Ideas the owner kept for later

Ask before starting any of these. Each would be its own repo in the same style.

- **Sim coding school:** an app that teaches the owner to code their own sim; the lessons build a small version of this town.
- **One life**, **Recipe box**, **Taste log.**
