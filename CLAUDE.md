# Small Town

A living-town simulation for Android in the "Orbit" style. About 250 people with families, jobs, grudges and secrets. The player watches; nobody is scripted. Owner: SirBigSad. This file is the handover from the chat sessions that built builds 1 to 3.

## How the owner works

- They use a phone, not a computer. Explain things in plain words. No jargon without a one-line explanation.
- Pushing to `main` is the release. GitHub Actions builds the APK and posts it under Releases as `SmallTown.apk` ("Small Town build N"). They install from there. If you work on a branch, the app does not update until it is merged to `main`.
- After a push, confirm the Actions run finished and say so. Say plainly what was and was not tested. Nothing has been tested on a real phone yet; notifications in particular are untested beyond compiling.
- They like depth. When asked for ideas, give a list they can pick from, then build everything they pick.
- For a new app, they create the empty GitHub repo themselves and you fill it.

## Layout

Plain JavaScript in an Android WebView. No npm, no build step for the web part. Every file attaches to one global, `ST`, with this wrapper so it runs in both node and the browser:

```js
(function (ST) { ... })(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
```

Script order (see `src/index.html`): palettes, data, sim1, sim2, sim3, sim4, view, view2, audit, screens, screens2, screens3, time, news, app. `src/first.js` (a worker) loads data, sim1 to sim4, view, view2 and time.

| File | What it holds |
| --- | --- |
| `src/data.js` | Names, jobs, shops, council issues, traits (`ST.D`) |
| `src/sim1.js` | Core: dice, dates, people, households, places, events, memory, `ST.newTown` |
| `src/sim2.js` | Lives: talk, gossip, love, marriage, work, drink, trouble, illness, death, moving, `ST.weekly` |
| `src/sim3.js` | Town: weather, economy, businesses, mill, council, elections, school, `ST.stepDay`, `ST.pack` / `ST.unpack` |
| `src/sim4.js` | Deeper layers under `ST.X`: skills, health, childhood, wills, circles, debts, promises, spending, prices, town budget, cases and trials, school grades, factions, new streets, legends, Milford |
| `src/view.js`, `src/view2.js` | Turning the simulation into words: `ST.text`, digest, relationship stories, talk, diaries |
| `src/screens.js`, `src/screens2.js` | Screens (`ST.UI.*`). screens2 adds the cards and screens for the sim4 layers |
| `src/screens3.js` | The in-app guide (`ST.GUIDE`, 25 chapters) and the one-time "New here?" card |
| `src/time.js` | `ST.TIME`: running a copy of the town ahead without touching the real one (`peek`), planning alerts, the morning paper and the widget (`plan`), What if?, the almanac, the biggest moment of a stretch |
| `src/audit.js` | `ST.audit`: the self-check shared by `tests/check.js` and the in-app Town health check |
| `src/news.js` | `ST.NEWS`: the "What's new in this build" card. Give it a new `id` and items in every release |
| `src/app.js` | Settings `S`, view state `V`, the clock, the wheel, saving, the `ACT` map of every button action, alerts |
| `src/style.css`, `src/palettes.js` | Orbit look; palettes copied from `SirBigSad/orbit-weather` |
| `android/` | Thin shell: `MainActivity.java` (the `Native` bridge), `AlertReceiver.java` (alerts and the morning paper), `TownWidget.java` (home-screen widget, `res/layout/widget.xml`), manifest, gradle |
| `.github/workflows/build.yml` | Checks, builds and releases on every push to `main` |

## Rules that must hold

1. **Same seed, same town.** The town carries its own dice (`T.s`, read through `ST.rnd`, `ST.ri`, `ST.pick`, `ST.ch`). Never use `Math.random` or the real clock inside the simulation. Display code (view*, screens*) must never roll the dice; use `ST.hash(a, b, c)` for stable variety.
2. **Never sort with a random comparator** (`sort(() => rnd() - 0.5)`). It gave different towns in the browser engine once the code warmed up. Roll once per item first, then sort by the rolled key. `ranked(arr, score, luck)` in sim4 does this.
3. **Rewind and alerts depend on rule 1.** Rewind uses the copy of the arrival day kept on the phone (`town.first.json`, made at founding, or rebuilt once in a worker by `src/first.js`). Without one it re-founds from `T.seed` and `T.start - T.off`, but only if the town's `T.sim` equals `ST.SIM`. **Raise `ST.SIM` (sim1.js) in any change that makes the same seed give a different town**, and run `node tests/many.js --update` on purpose. Alerts run a copy of the town forward and schedule notifications for what it finds.
4. **Old saves must keep opening.** New town state goes through `ST.X.init` and `ST.X.upgrade`; `ST.X.tidy` repairs known old faults. Days are offset by `T.off` (100000) in new towns; older saves have no offset.
5. **Every event has a cause.** Create events with `ST.ev(kind, who, { m, p, x, c })` where `c` lists the ids of earlier events that led to it. Each new kind needs wording in `TXT` (view.js or view2.js) and a category.
6. **History has to stay fast.** Sixty years are generated at founding with `ST.coarse = true` (about 6 seconds in node). Keep per-person objects the same shape, and keep new weekly work cheap.
7. **Keep the guide true.** If a screen, label or feature changes, update the matching chapter in `src/screens3.js`.

## Checks before every push

```
for f in src/*.js; do node --check "$f"; done
node tests/check.js        # founds 3 towns, runs 75 years each, audits everything, save and reload
node tests/many.js         # founds 40 towns (catches rare crashes), fixed seeds give the same towns, reopened = left running
node tests/app.js          # Playwright: the app's clock, Since you left, saving, the safety net, Rewind and its kept copy
node tests/run.js 7        # prints one town's numbers, for balance: population, budget, shops, cases
python3 tests/shots.py     # Playwright: every screen, the guide's buttons, both resets, page errors
```

`tests/check.js` also runs in CI. `tests/shots.py` does not; run it yourself when it is available, then look at the pictures in `tests/shots/`. It checks that rewinding twice gives the identical town. After a simulation change, run `tests/run.js` on a few seeds and look for drift: shop cash, the town bank balance, population, how often the wrong person is convicted.

## Orbit style

- Dark, with one palette per month; the app follows the town's month. Inter and Space Grotesk, bundled at build time.
- A thumb wheel in the bottom corner: Town, People, Map, Paper, More, and a glowing Catch up button in the middle. It can be moved to the left.
- Cards, chips, bottom sheets, toasts, haptics. Reuse the classes in `style.css` (`card`, `card hot`, `kv`, `chip`, `pchip`, `prow`, `erow`, `wide`, `tag`, `shead`) before adding new ones.
- Wording: plain, short, concrete. Things only the player can see are tagged "Only you know".

## Android notes

- Package `com.sirbigsad.smalltown`. Bridge methods: `Native.save`, `load`, `haptic`, `share`, `bars`, `schedule`, `notifAllowed`, `askNotif`, `takeOpen` (what a tapped alert opens), `widget`, `widgetCount`, `keepPut`/`keepGet`/`keepDel`/`keepList` (restore points and kept towns, files/keep/*.json), `saveFile`/`openFile`/`takeFile` (a town to or from a file). Alerts, the morning paper and the widget's moments are all planned on leaving by `ST.TIME.plan` (time.js) on a copy of the town. In a desktop browser the app falls back to localStorage (`smalltown.settings`, `smalltown.town`).
- The signing keystore `android/release.p12` is committed on purpose, matching the owner's other Orbit apps, so every build installs over the last one. Do not replace it or updates will stop installing.

## What exists

- Build 1: the town, people, families, businesses, council, gossip, the paper, the map, causes and effects.
- Build 2: daily digest, relationship stories, map preview, weekly recap, alerts for followed people, pets.
- Build 3: the sim4 layers listed above, diaries, the guide, and Reset the town (rewind, a different past, a different town).

## Ideas the owner kept for later

Ask before starting any of these. Each would be its own repo in the same style.

- **Sim coding school:** an app that teaches the owner to code their own sim; the lessons build a small version of this town.
- **One life**, **Recipe box**, **Taste log.**