// Small Town: the deeper layers. What people can do, how their bodies hold up, what childhood left in them,
// what they own and owe, what they promised, who they sit with, who gets the house, who did it and who gets blamed,
// the town's money, its school, its politics, its growth, its legends, and the town next door.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, rnd = ST.rnd, ri = ST.ri, pick = ST.pick, ch = ST.ch, clamp = ST.clamp, P = ST.P, here = ST.here, HH = ST.HH, ev = ST.ev;
  const X = ST.X = {};
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const why = (p, k) => (p.why[k] != null ? p.why[k] : -1);
  const find = (k) => ST.T.L.find((l) => l.k === k && !(l.biz && l.biz.closed));
  const him = (p) => (p.sex === 'm' ? 'him' : 'her'), his = (p) => (p.sex === 'm' ? 'his' : 'her');
  const mom = (w, t, c, o) => (ST.coarse ? -1 : ev('moment', w, { m: 1, p: o && o.p, h: o && o.h, x: Object.assign({ t: t, c: c }, o && o.s ? { s: 1 } : null, o && o.v ? ST.vehX(o.v) : null) })); // (o.v: a vehicle, named {v} in the words, S20-C)
  const r1 = (v) => Math.round(v * 10) / 10;

  // ---------- words ----------
  D.HOBBY = { fish: 'Fishing', quilt: 'Quilting', guitar: 'Guitar', engine: 'Engines', wood: 'Woodworking', bake: 'Baking', garden: 'Gardening', hunt: 'Hunting', bowl: 'Bowling', cards: 'Cards', piano: 'Piano', paint: 'Painting', sing: 'Singing', read: 'Reading' };
  const HK = Object.keys(D.HOBBY);
  D.TEACH = { fish: '{1} taught {0} to fish off the creek bridge.', quilt: '{1} sat {0} down at the quilting frame.', guitar: '{1} showed {0} three chords on the old guitar.', engine: '{1} let {0} hold the light under the hood, and then the wrench.', wood: '{1} gave {0} a hammer and a scrap of pine.', bake: '{1} taught {0} the pie crust. The real one.', garden: '{1} gave {0} a row of the garden to mind.', hunt: '{1} took {0} out to the deer stand for the first time.', bowl: '{1} taught {0} to bowl without the bumpers.', cards: '{1} taught {0} to play euchre, and to lose quietly.', piano: '{1} started {0} on the piano in the front room.', paint: '{1} gave {0} the good brushes.', sing: '{1} got {0} to sing out in the choir loft.', read: '{1} read to {0} until {0f} could read it back.' };
  D.COND = { back: 'A bad back', sugar: 'Diabetes', bp: 'High blood pressure', arth: 'Arthritis', knees: 'Bad knees', ears: 'Going deaf', mem: 'Memory fading', heart: 'A weak heart', lungs: 'Bad lungs', hand: 'A hand that never healed right', arm: 'A broken arm', low: 'A low stretch' };
  const CONDSAY = { sugar: '{0} was told to watch the sugar.', bp: '{0} was told to cut out salt and worry. One of those is possible.', ears: '{0} has started saying “what?” to everything.',
    back: '{0}’s back went out again.', heart: '{0} came home from the doctor with pills for the heart and was told to take it easy.', lungs: '{0} has a cough that won’t quit. The doctor listened a long time.' };
  const CONDS = [{ k: 'back', from: 35, rate: 0.0005, ok: (p) => p.job && (p.job.pl === ST.T.millId || ST.T.L[p.job.pl].k === 'farm') }, { k: 'sugar', from: 45, rate: 0.00022, mul: (p) => ST.bodyRisk(p) }, { k: 'bp', from: 45, rate: 0.0003 }, { k: 'arth', from: 55, rate: 0.00045 }, { k: 'knees', from: 50, rate: 0.00028 }, { k: 'ears', from: 68, rate: 0.0007 }, { k: 'mem', from: 74, rate: 0.00075 }, { k: 'heart', from: 55, rate: 0.00022, mul: (p) => (1 + p.drink * 0.5) * ST.bodyRisk(p) * ST.smokeRisk(p) }, { k: 'lungs', from: 45, rate: 0.0003, mul: (p) => ST.smokeRisk(p), ok: (p) => p.job && p.job.pl === ST.T.millId && ST.C.day - p.job.since > 5400 }, { k: 'hand', from: 19, rate: 0.00028, mul: (p) => (ST.tired(p) ? 3 : 1) * ST.lineX(ST.T, p), ok: (p) => p.job && !p.stk && !p.ill && p.job.pl === ST.T.millId && (p.job.role === 'line worker' || p.job.role === 'machinist') }];
  // A make's name from its code (D.TRUCKS, data.js), for one built in year y. Pure; the screens read it too. (A name written
  // out by an older town reads as it is.)
  ST.truckCode = (mk, y) => { const e = D.TRUCKEND[mk]; return e && y > e[0] ? e[1] : mk; };
  ST.truckMk = (mk, y) => (typeof mk === 'number' ? D.TRUCKS[ST.truckCode(mk, y)] || 'truck' : mk);
  D.SAID = ['called {1f} a drunk like {1his} father', 'said {1f} had never really been one of us', 'told {1f} the wrong one came home', 'said {1f} only got where {1he} is because of the family name', 'told {1f} that {1he}’d die alone in that house', 'said {1f}’s kids were running wild and everyone knew it', 'brought up something from twenty years ago', 'said {1f} never did an honest day’s work', 'told {1f} to stay away from the family', 'laughed at {1f} in front of everybody'];
  // Nicknames anyone can have, then ones only men get, then ones only women get.
  D.NICK = ['Red', 'Skeeter', 'Bug', 'Cricket', 'Shorty', 'Slim', 'Tater', 'Ace', 'Boots', 'Pip', 'Stretch', 'Sunny'];
  D.NICKM = ['Buddy', 'Duke', 'Bear', 'Moose', 'Hoss', 'Butch', 'Chief'];
  D.NICKF = ['Sis', 'Peaches', 'Dolly', 'Birdie', 'Kitty', 'Sugar', 'Babe'];
  // Who can still fight a fire: no bad back, bad knees, weak heart or bad lungs.
  const fitFor = (p) => !(p.hc && p.hc.some((c) => c[0] === 'back' || c[0] === 'knees' || c[0] === 'heart' || c[0] === 'lungs'));
  D.GROUPS = {
    coffee: { n: 'the coffee crowd', pl: ['diner', 'cafe'], dow: [1, 2, 3, 4, 5], hr: 7, max: 9, act: 'with the coffee crowd', ok: (p, a) => (p.st === 'retired' || a > 60) && p.t[TR.soc] > 40 },
    poker: { n: 'Friday poker', home: 1, dow: [5], hr: 20, max: 7, act: 'at poker night', ok: (p, a) => a > 21 && p.hb && p.hb.cards > 25 },
    circle: { n: 'the church circle', pl: ['church'], dow: [3], hr: 10, max: 10, act: 'at church circle', ok: (p, a) => a > 30 && p.sex === 'f' && p.t[TR.faith] > 60 && ST.cgOf(p) !== 1 },
    quilt: { n: 'the quilting bee', pl: ['library', 'church'], dow: [2], hr: 13, max: 8, act: 'at the quilting bee', ok: (p, a) => a > 18 && p.hb && p.hb.quilt > 20 && !X.hasCond(p, 'arth'), fit: (p) => !X.hasCond(p, 'arth') },
    bowl: { n: 'the Thursday league', pl: ['alley'], dow: [4], hr: 19, max: 12, act: 'bowling in the league', ok: (p, a) => a > 18 && p.hb && p.hb.bowl > 20 && !X.hasCond(p, 'knees') && !X.hasCond(p, 'back'), fit: (p) => !X.hasCond(p, 'knees') && !X.hasCond(p, 'back') },
    garden: { n: 'the garden club', pl: ['park'], dow: [6], hr: 9, mo: [3, 4, 5, 6, 7, 8], max: 9, act: 'with the garden club', ok: (p, a) => a > 25 && p.hb && p.hb.garden > 25 },
    hunt: { n: 'deer camp', home: 1, dow: [6], hr: 5, mo: [10], max: 7, act: 'at deer camp', ok: (p, a) => a > 17 && p.hb && p.hb.hunt > 25 },
    vfd: { n: 'the volunteer fire department', pl: ['hall'], dow: [2], hr: 19, max: 14, min: 6, act: 'at the fire drill', ok: (p, a) => a > 20 && a < 57 && p.t[TR.nerve] < 52 && p.t[TR.kind] > 40 && fitFor(p), fit: (p, a) => a < 62 && fitFor(p) },
    lodge: { n: 'the Lodge', pl: ['hall'], dow: [4], hr: 19, first: 1, max: 14, act: 'at the Lodge', ok: (p, a) => a > 30 && p.sex === 'm' && p.t[TR.trad] > 52 && p.rep > 0 },
    choir: { n: 'the church choir', pl: ['church'], dow: [0], hr: 9, max: 12, act: 'at choir practice', ok: (p, a) => a > 13 && p.hb && p.hb.sing > 20 && p.t[TR.faith] > 38 && ST.cgOf(p) !== 1 },
    league: { n: 'Little League', pl: ['park'], dow: [6], hr: 10, mo: [5, 6], max: 14, min: 6, act: 'at the Little League game', ok: (p, a) => a >= 8 && a < 12.6 }
  };
  D.LORE = {
    soldout: ['There wasn’t a bag of salt or a loaf of bread left on Main St.', 'People were salting their steps with table salt and eating crackers.', 'They tore up the church steps and burned the hymnals before that truck came.'],
    flood: ['The water came up to the porch rails on Creek Rd.', 'The water was up to the church windows.', 'You could have rowed a boat down Main St and tied it to the steeple.'],
    tornado: ['It took the roof off and set it down across the road.', 'It picked up a cow and put it down alive in the next county.', 'It carried a whole house to Milford with the supper still on the table.'],
    title: ['They won it by two touchdowns.', 'They won it by forty, and the other side went home at halftime.', 'They never gave up a single point that whole year.'],
    blizzard: ['The drifts were up to the windowsills.', 'The drifts were over the rooftops, and people tunneled to the barn.', 'It snowed for a month and nobody saw the ground till June.'],
    millaccident: ['Second shift says the lights flicker on line two.', 'Second shift says you can hear footsteps on line two when it’s shut down.', 'Nobody will work line two alone at night. Ask anyone.'],
    millclosed: ['The whistle blew at noon and that was that.', 'The owner locked the gates himself and cried doing it.', 'The men stood at the gates for a week, waiting for it to be a mistake.'],
    killing: ['It was over a card game.', 'It was over a woman, and everybody knew which one.', 'Nobody who was there will say what it was over.'],
    fire: ['You could see the glow from the county road.', 'You could see the glow from Milford.', 'They say it burned for three days.'],
    crash: ['The stoplight is there because of it.', 'There’s a cross at Main and Church that somebody repaints every spring.', 'People still slow down at Main and Church, light or no light.'],
    schoolclosed: ['The last class left their names inside the lockers.', 'The bell still rings on its own, some mornings.', 'They say the janitor never turned in his keys.'],
    gtitle: ['The girls won it on a free throw with no time left.', 'The girls won it by thirty, and the other coach shook every hand.', 'The girls won it in Milford’s own gym, and Milford still won’t talk about it.'],
    bypasscancel: ['The town signed a petition, the council stood firm, and the state gave up on the bypass.', 'They say the mayor sat on the hood of the surveyor’s truck until it turned around.', 'They say the governor ate one slice of pie at the diner and tore up the bypass plans himself.'],
    huntaccident: ['Brown coat, first light. That was all it took.', 'They say the shot went clean through two trees first.', 'Nobody from that camp has hunted the north ridge since.'],
    bigbuck: ['He had fourteen points and one bad ear.', 'He had twenty points, and he had been shot at by every man in the county.', 'They say he walked through deer camp one night and ate the pancakes.'], // (S21-B, D58)
    strike: ['Nobody at the gate said a word when somebody walked through it.', 'The burn barrel at the mill gate never went out, day or night, till it was over.', 'Brothers who stood on two sides of that gate were buried at two ends of Hillside.'],
    search: ['There were a hundred flashlights in that field.', 'The whole town turned out, and the diner sent coffee.', 'They walked arm to arm across the bottom field, calling one name.'],
    lockdown: ['The whole town stood on their porches at seven every night and banged pots.', 'You could lie down in the middle of Main St at noon. Somebody did.', 'They say Route 9 went eleven days without a single truck.'],
    honored: ['The council voted it on a Monday night, and nobody clapped till the family did.', 'Half the town stood up at that meeting, and the other half was already standing.', 'They say the sign went up by itself, overnight, before the council ever voted.'],
    worldday: D.WLORE.moon, // (only the moon landing and the towers, each with lines of its own, D.WLORE; S10-A)
    founded: ['A handful of families came for the mill.', 'The first families arrived in one long line of trucks.', 'They say the founder won the land in a card game.']
  };

  // ---------- starting points ----------
  X.init = (T) => {
    T.v = X.VMAX; T.vd = {}; T.G = []; T.D = []; T.W = []; T.cases = []; T.lore = []; T.trad = []; T.roads = []; T.mapW = 760; T.mapN = 0; T.spent = {}; T.leak = 0; T.hv = 1; T.cen = [];
    T.bud = { cash: 60000, rate: 1, net: 0, cut: 0, cl: [] };
    T.N = { name: 'Milford', pop: 2300 + ri(600), plant: 1, team: 50 + ri(20), rec: { w: 0, l: 0, st: 0 }, news: [] };
  };
  // A town saved before these layers existed gets them filled in.
  // Older towns could end up with two people in a one-person job. The one promoted most recently keeps it.
  // Each repair that changes something is reported to ST.noteRepair (sim5.js; counted on the phone by tools.js).
  const noted = (name, fields) => { if (ST.noteRepair) ST.noteRepair(name, fields); };
  X.tidy = (T) => { T.P.forEach((p) => { if (p.nk && (p.sex === 'm' ? D.NICKF : D.NICKM).indexOf(p.nk) >= 0) { p.nk = D.NICK[Math.floor(ST.hash(p.id, 3, 9) * D.NICK.length)]; noted('nickname', ['nk']); } }); T.L.forEach((l) => { const b = l.biz; if (!b || !b.pub || b.closed) return; const def = D.PUB[l.k].roles, top = def[0]; if (def.length < 2 || def.indexOf(top, 1) >= 0) return; const tops = b.staff.map((id) => T.P[id]).filter((p) => p.job && p.job.role === top); if (tops.length < 2) return; let keep = tops[0]; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'promoted' && e.p === l.i && e.x && e.x.role === top && tops.some((p) => p.id === e.w[0])) { keep = T.P[e.w[0]]; break; } } tops.forEach((p) => { if (p !== keep) { p.job.role = def[1]; noted('toptwice', ['job']); } }); }); repair(T); };
  function repair(T) {
    const F = T.flags, kind = (i) => (i && T.ei[i] ? T.ei[i].k : ''), passed = (i) => !!(i && T.ei[i] && T.ei[i].x && T.ei[i].x.pass);
    // Before build 5 the resolution against the bypass and the road itself shared one flag, and so did the dollar store's permit and the store.
    if (kind(F.bypass) === 'bypassbuilt') { F.bypassOpen = F.bypass; if (passed(T.council.last.bypass)) F.bypass = T.council.last.bypass; else delete F.bypass; noted('bypassflag', ['flags']); }
    if (kind(F.dollar) === 'dollaropen') { F.dollarOpen = F.dollar; if (passed(T.council.last.dollar)) F.dollar = T.council.last.dollar; else delete F.dollar; noted('dollarflag', ['flags']); }
    // A permit that never found a lot: the chain looks again.
    if (F.dollar && !F.dollarOpen && T.todo && !T.todo.some((t) => t.k === 'dollaropen')) { T.todo.push({ d: T.day + 30, k: 'dollaropen', ev: F.dollar, n: 0 }); noted('dollarlot', ['todo']); }
    // The data-version steps (PLAN 1.5): each takes a town from version n - 1 to n, rolls no dice and only fills in
    // what is missing, so running it twice changes nothing. Towns older than version 2 come here after X.init.
    // From build 19 each step also records the town day it ran on (T.vd[n], PLAN S1-0), so the laws of a later
    // version judge an upgraded town from that day on (laws.js).
    while ((T.v || 1) < X.VMAX) { const n = (T.v || 1) + 1, f = X.VSTEP[n]; if (f) f(T); T.vd = T.vd || {}; if (T.vd[n] == null) T.vd[n] = T.day; T.v = n; }
  }
  X.VSTEP = {
    3: (T) => {
      if (!T.trad) return;
      // Towns from builds 1 and 2 never got the traditions their past had earned, or their school years.
      const has = (n) => T.trad.some((t) => t.n === n), y = ST.ymd(T.day).y;
      if (y > T.founded + 11 && !has('Founders Day')) T.trad.push({ n: 'Founders Day', m: 3, d: 1, since: T.founded + 11, ev: T.foundEv != null && T.ei[T.foundEv] ? T.foundEv : -1 });
      T.E.forEach((e) => { const c = ST.ymd(e.d), n = e.k === 'title' ? 'Champions Night' : e.k === 'flood' && e.m >= 5 ? 'Flood Sunday' : e.k === 'millreopen' ? 'Whistle Day' : e.k === 'tornado' ? 'Storm Supper' : ''; if (n && !has(n) && c.y < y) T.trad.push({ n: n, m: n === 'Champions Night' ? 10 : c.m, d: n === 'Champions Night' ? 15 : c.d, since: c.y + 1, ev: e.i }); });
      T.P.forEach((p) => { if (!p.d && !p.aw && p.nat && p.gp == null && (T.day - p.b) / 365.25 >= 18) p.gp = r1(clamp(p.t[TR.wit] / 25 + ST.hash(p.id, 11, 2) * 1.6 - 0.8, 0.3, 4)); });
      pastFor(T);
    },
    // Stage S0 (build 15): nothing to convert. Every new field is read with a default: hc[3] (the event a condition
    // started with), x.at on wrecks (old ones read Main and Church), l.ruin and h.tmp (none in old towns).
    4: () => {},
    // Stage S1 (build 19): T.vd, the day each later step ran (the loop above records it from this step on). b.rin (a
    // shop's money in from outside the counter this month) is read with a default of 0. p.rt (S1-B) starts null.
    // S1-A (the owner's wish 11): a dating pair's start day p.dts comes from its latest kept 'dating' event (0 when none is
    // kept). A pair with one partner 18 or over and the other under 18 goes on only as the carry-over couple (together
    // since before the older one's 18th birthday, born at most 730 days apart); every other such pair ends, with no event
    // and no dice. A pair whose start is not on record ends, so no pair a grown-up started survives the step.
    5: (T) => {
      T.vd = T.vd || {};
      const Y18 = 18 * 365.25, dating = {};
      T.E.forEach((e) => { if (e.k === 'dating' && e.w.length >= 2) dating[Math.min(e.w[0], e.w[1]) + ':' + Math.max(e.w[0], e.w[1])] = e.d; });
      T.P.forEach((p) => {
        if (p.d || p.aw || p.dt == null || p.dt < 0 || p.dt < p.id) return;
        const q = T.P[p.dt]; if (!q || q.d || q.aw || q.dt !== p.id) return;
        if (!p.dts) { const d = dating[p.id + ':' + q.id]; p.dts = q.dts = d || 0; }
        const old = p.b <= q.b ? p : q, yo = old === p ? q : p;
        if (T.day - old.b < Y18 || T.day - yo.b >= Y18) return;
        if (p.dts && p.dts < old.b + Y18 && yo.b - old.b <= 730) return;
        p.dt = q.dt = -1; p.dts = q.dts = 0; p.eng = q.eng = 0;
      });
      // S1-B (one regulars system): each regular p.reg becomes a usual in p.rt, the stool at the bar most evenings from
      // six or the counter every morning at seven, since the day of the step, citing the person's latest event on
      // record (kept from pruning). p.reg is -1 for everyone after. No dice.
      T.P.forEach((p) => {
        if (p.reg == null || p.reg < 0) return;
        const l = T.L[p.reg], live = !p.d && !p.aw;
        if (live && l && l.biz && !l.biz.closed && !(p.rt && p.rt.some((x) => x[0] === l.i))) {
          let c = -1; if (p.mem) for (let i = p.mem.length - 1; i >= 0 && c < 0; i--) if (T.ei[p.mem[i][0]]) c = p.mem[i][0];
          if (c > 0) T.ei[c].keep = 1;
          (p.rt = p.rt || []).push([l.i, 127, l.k === 'bar' ? 18 : 7, T.day, c, p.wid != null ? 'grief' : 'reg']);
          if (p.rt.length > 3) p.rt.shift();
        }
        p.reg = -1;
      });
    },
    // Stage S1.2 (build 20): the census (Y2). A town saved before it gets one row per year ending in 0 between its first
    // year and today, rebuilt from the dates every person keeps (born, arrived, died, moved away) when nobody was ever
    // dropped from T.P (ids run 0 to length - 1 with no gap, true of every save from build 4 on): { y, part: 1, n, age },
    // only people and ages, since homes, marriages and work were not kept; else { y, none: 1 }. A count still to come
    // this decade is left for the day hook (sim5.js). No dice; it only fills a missing T.cen, so it is safe to run twice.
    6: (T) => {
      // S1.2-C: an engagement now holds its wedding day (p.eng, s-engaged), so a missed one can be set again. One from
      // before keeps the day of its wedding still to come, else it is a courtship again (no dice; 1 means not yet looked at).
      T.P.forEach((p) => { if (p.eng !== 1) return; const t = (T.todo || []).find((x) => x.k === 'wedding' && (x.a === p.id || x.b === p.id)); p.eng = t ? t.d : 0; });
      if (T.cen && T.cen.length) return;
      T.cen = [];
      const whole = T.P.every((p, i) => p && p.id === i), first = T.founded || ST.year(T.day);
      for (let y = Math.ceil(first / 10) * 10; ; y += 10) {
        const day = ST.dnum(y, 3, 1); if (day > T.day) break;
        if (!whole) { T.cen.push({ y: y, none: 1 }); continue; }
        const age = new Array(36).fill(0); let n = 0;
        T.P.forEach((p) => { if (!ST.livedOn(T, day, p)) return; n++; age[(p.sex === 'f' ? 18 : 0) + Math.min(17, Math.max(0, Math.floor((day - p.b) / 365.25 / 5)))]++; });
        T.cen.push({ y: y, part: 1, n: n, age: age });
      }
    },
    // S1.5 (build 22): nothing to fill. A place's book (l.db, sim13.js) starts itself the first Monday it is open.
    7: () => {},
    // Stage S2 (build 23): a low stretch kept its end day in p.low; now it keeps the day it began and how bad it is
    // (p.lw), and ends when life gets better (sim6.js). Each one under way began with its 'low' or 'brokedown' event (the
    // day of the town when that is gone), at severity 2; one whose old end day has passed (someone away then) is over. p.gl (grief, one loss at a time) is built the first week it is
    // needed. No dice; a stretch already converted (p.lw set) is left alone, so it is safe to run twice.
    8: (T) => {
      T.P.forEach((p) => {
        if (!p.low || p.lw) return;
        // Someone away when it should have ended (the old end day already past) is over it.
        if (p.d || p.low <= T.day) { p.low = 0; return; }
        const e = p.why && p.why.low != null ? T.ei[p.why.low] : null;
        p.low = e ? e.d : T.day; p.lw = 2;
      });
    }
  };
  // The newest data version.
  X.VMAX = 8;
  // A town from build 1 or 2 also gets the legends its big days have earned and a court record of the thefts it
  // remembers, so the Legends screen and the police station are not empty on the first day after the update.
  // Nothing is rolled: how far a legend has grown comes from its age, so opening the same save twice gives the same town.
  function pastFor(T) {
    const have = {}; (T.lore = T.lore || []).forEach((l) => { have[l.ev] = 1; });
    T.E.forEach((e) => { const yrs = (T.day - e.d) / 365.25; if (e.m >= 4 && D.LORE[e.k] && !(e.k === 'worldday' && !D.WLORE[e.x.k]) && !have[e.i] && yrs > 15) { T.lore.push({ ev: e.i, lv: yrs > 35 ? 3 : yrs > 24 ? 2 : 1 }); have[e.i] = 1; } });
    if (T.foundEv != null && T.ei[T.foundEv] && !have[T.foundEv] && ST.ymd(T.day).y > T.founded + 20) T.lore.push({ ev: T.foundEv, lv: 2 });
    T.cases = T.cases || [];
    if (T.cases.length) return;
    // Who owned the place on the day of the theft: today's owner if they already owned it then, else the last
    // opening or handover before that day, else the one who handed it on or closed it next. Nobody is named when it cannot be told.
    const OWN = { opened: 1, tookover: 1, handover: 1, millreopen: 1, millsold: 0, closed: 0 }, ownAt = {};
    const ownerOn = (e, pl) => {
      const l = T.L[pl], o = l.own >= 0 ? T.P[l.own] : null;
      if (o && o.job && o.job.pl === pl && o.job.role === 'owner' && o.job.since <= e.d) return o.id;
      return ownAt[e.i] != null ? ownAt[e.i] : -1;
    };
    { const cur = {}, open = {}; T.E.forEach((e) => {
      if (e.p == null || e.p < 0) return;
      if (OWN[e.k] != null) {
        const was = e.k === 'tookover' || e.k === 'handover' ? e.w[1] : e.k === 'closed' || e.k === 'millsold' ? e.w[0] : null;
        if (was != null) (open[e.p] || []).forEach((t) => { ownAt[t] = was; });
        open[e.p] = []; cur[e.p] = OWN[e.k] && e.w.length ? e.w[0] : -1;
      } else if (e.k === 'theft') { if (cur[e.p] != null) ownAt[e.i] = cur[e.p]; else (open[e.p] = open[e.p] || []).push(e.i); }
    }); }
    const after = {}; T.E.forEach((e) => { if ((e.k === 'arrest' || e.k === 'jailed') && e.c) e.c.forEach((c) => { (after[c] = after[c] || {})[e.k] = e.i; }); });
    T.E.forEach((e) => {
      if (e.k !== 'theft' || !e.w.length || !T.P[e.w[0]]) return;
      const a = after[e.i] || {}, cu = e.w[0], pl = e.p != null && e.p >= 0 && T.L[e.p] ? e.p : null;
      const c = { i: T.cases.length, k: 'theft', ev: e.i, d: e.d, cu: cu, v: pl != null ? ownerOn(e, pl) : -1, pl: pl, sus: a.arrest ? [cu] : [], pts: 0, st: a.arrest ? 'closed' : 'cold', old: 1 };
      if (c.v === cu) c.v = -1;
      // The jail sentence cites the arrest, not the theft.
      const jl = a.arrest && after[a.arrest] ? after[a.arrest].jailed : a.jailed;
      if (a.arrest) { c.def = cu; c.verdict = 1; c.cev = a.arrest; if (jl) c.vev = jl; }
      T.cases.push(c);
    });
  }
  // A secret that has come out (half the town heard it, the spouse confronted them, the thief was convicted)
  // stops being something only the player knows. Older saves are repaired the same way when they open.
  // (A half-heard talk, S12-C: the wrong story it started may go round the whole town; what was really said does not.)
  X.out = (evId) => { const e = ST.T.ei[evId]; if (e && e.x && e.x.s && e.k !== 'misheard') e.x.s = 0; };
  const tidyOut = (T) => {
    const out = (i) => { const e = T.ei[i]; if (e && e.x && e.x.s && e.k !== 'misheard') { e.x.s = 0; noted('secretout', ['E[].x.s']); } };
    T.R.forEach((r) => { if (r.pub) out(r.ev); });
    (T.cases || []).forEach((c) => { if (c.fixed || (c.verdict && c.def === c.cu)) out(c.ev); });
  };
  // S1.2-C: what the laws S0.6 found the code breaking left in saves made before it was fixed. No dice; each only
  // fixes what is still wrong, so running it twice changes nothing.
  const tidy12 = (T) => {
    const day = T.day;
    T.P.forEach((p) => {
      if (p.d && p.preg) { p.preg = null; noted('pregdead', ['preg']); } // b-preg: a woman who died expecting
      // k-memory-event: memories of what the town has since let go.
      if (p.mem && p.mem.some((m) => !T.ei[m[0]])) { p.mem = p.mem.filter((m) => T.ei[m[0]]); noted('memgone', ['mem']); }
      // k-unborn: nobody remembers seeing what happened before they were 3 (their own birth aside).
      const young = (m) => { const e = T.ei[m[0]]; return e.d < p.b + 1095.75 && !(e.k === 'birth' && e.w[0] === p.id); };
      if (p.mem && p.mem.some(young)) { p.mem = p.mem.filter((m) => !young(m)); noted('memyoung', ['mem']); }
      // b-old: someone who moved away long ago and was never heard of again has died away from here by now.
      if (!p.d && p.aw && (day - p.b) / 365.25 > 106) { p.d = Math.min(day, Math.round(p.b + 106 * 365.25)); p.cz = 'away from here'; if (p.sp >= 0 && T.P[p.sp] && T.P[p.sp].sp === p.id) { const s = T.P[p.sp]; s.sp = -1; s.sep = 0; s.wid = p.id; p.wid0 = s.id; } p.sp = -1; p.sep = 0; if (p.dt >= 0 && T.P[p.dt]) T.P[p.dt].dt = -1; p.dt = -1; noted('oldaway', ['d', 'sp']); }
    });
    T.H.forEach((h) => {
      if (h.gone) { if (h.sav) { ST.mvSet('h', h, 0, 'tidy'); noted('gonecash', ['H[].sav']); } return; } // m-gone-cash
      const s = h.since; ST.hhSince(h, day); if (h.since !== s) noted('homesince', ['H[].since']); // t-home-since
    });
    T.L.forEach((l) => { if (l.biz && !l.biz.pub && l.biz.closed && l.biz.cash) { ST.mvSet('b', l, 0, 'tidy'); noted('closedcash', ['L[].biz.cash']); } }); // m-closed-cash
    T.L.forEach((l) => { if (l.ruin && l.k === 'home') { ST.kdel(l, 'ruin'); noted('ruinhome', ['L[].ruin']); } }); // p-ruin: a house built on a ruin
  };
  const tidy0 = X.tidy; X.tidy = (T) => { tidy0(T); tidyOut(T); tidy12(T); };
  X.upgrade = (T) => { if (T.v >= 2 && T.G) return; const s = T.s; X.init(T); T.v = 2; T.P.forEach((p) => { if (here(p)) X.seedPerson(p); }); T.s = s; };
  let HKI = null; // each hobby's place in HK, looked up once (speed-up, same towns)
  const hcap = (p, k) => { if (!HKI) { HKI = {}; HK.forEach((x, i) => { HKI[x] = i; }); } const i = HKI[k]; return 55 + Math.round(ST.hash(p.id, i == null ? -1 : i, 5) * 45); };
  X.seedPerson = (p) => {
    const a = age(p); p.hb = ST.bag(); p.hc = p.hc || []; p.ch = p.ch || ST.bag();
    if (a >= 9) { const n = 1 + (a >= 16 && ch(0.6) ? 1 : 0) + (a >= 30 && ch(0.3) ? 1 : 0); for (let i = 0; i < n; i++) { const k = pick(HK); if (!p.hb[k]) p.hb[k] = Math.round(Math.min(hcap(p, k), 12 + (a - 9) * (1.5 + rnd() * 3))); } }
    p.js = Math.round(p.job ? Math.min(88, 25 + (ST.C.day - p.job.since) / 365 * 4 + p.t[TR.wit] / 5) : 20 + p.t[TR.wit] / 4);
    if (a > 50) CONDS.forEach((c) => { if (c.k !== 'hand' && c.k !== 'lungs' && c.k !== 'back' && a > c.from && ch(Math.min(0.45, (a - c.from) * c.rate * 40))) p.hc.push([c.k, ST.C.day - ri(1500)]); });
    if (a > 22 && p.ch.bf == null) { let b = -1, bv = 30; Object.keys(p.r).forEach((k) => { const o = P(+k); if (o && Math.abs(o.b - p.b) < 1500 && !ST.kin(p, o) && p.r[k][0] > bv) { bv = p.r[k][0]; b = o.id; } }); p.ch.bf = b; p.ch.bully = -1; p.ch.teach = -1; }
  };
  function seedHH(h) {
    const y = ST.C.y;
    // (What they drove when they came is in T.V like every other, S20-C, D88, sim17.js.)
    if (h.sav > -3000 || ch(0.6)) ST.buyTruck(h, y - ri(12), 45 + ri(50), 0); else ST.kset(h, 'truck').truck = null;
    X.seedThing(h);
  }
  X.seedThing = (h) => {
    if (ch(0.4) && h.m.length) ST.makeThing(pick(D.THINGK), (ST.adults(h)[0] || P(h.m[0])).id, -1, -1, 0);
  };
  // A household's month: what comes in and what goes out. The town uses this each month and the household screen shows it,
  // so the two can never disagree (only a bill nobody planned for is left out). Jobless pay runs for six months; heavy drinking costs $160 a month a head.
  X.hhMoney = (h, day) => {
    const T = ST.T, pl = h.pl >= 0 ? T.L[h.pl] : null; let inc = 0, drinkers = 0, pills = 0, hid = 0, cut = '', keeper = 0, got = 0, pkw = 0;
    // Real paydays and pocket money (S20-A, D11, sim17.js) only while the town is played: what the paydays already brought home
    // (pf: the part of a month since they began) is not paid again here. The past keeps one sum a month.
    const live = !ST.coarse && T.pds !== undefined, pf = live ? Math.min(1, (day - T.pds) / 30.4) : 0;
    // Short weeks at the mill take a fifth off a mill hand's pay; hard times cut everyone else's hours a little. Someone
    // keeping house still brings a little in: sewing taken in, other people's children minded, eggs and pies sold; and
    // the house costs less to run (no sitter, cooking from scratch). (S0: more wives keep house in the early decades, I37.)
    const ml = T.L[T.millId], sw = ml && ml.biz && ml.biz.sw && !ml.biz.closed, rec = T.econ && T.econ.rec;
    h.m.forEach((id) => {
      const p = T.P[id];
      if (p.stk) cut = 'strike'; /* out on strike: no pay (S9-C, R54) */ else if (p.job) { let w = ST.wage(p); if (p.job.role !== 'owner') { if (sw && p.job.pl === T.millId) { w *= 0.8; cut = 'mill'; } else if (rec && !T.L[p.job.pl].biz.pub) { w *= 0.93; cut = cut || 'rec'; } } else { const b = T.L[p.job.pl].biz; if (b.dw != null) { w = b.dw; got += w; } /* what the shop paid its owner this month, already in the savings (S14-A, D60) */ } inc += w; if (live) { if (p.job.role !== 'owner') got += w * pf; pkw += w * ST.pkRate(p); } }
      else if (p.st === 'commute') { inc += rec ? 2190 : 2350; if (rec) cut = cut || 'rec'; } else if (p.st === 'retired') inc += 1150; else if (p.st === 'home' && h.m.length > 1) { inc += 900; keeper = 1; } else if (p.st === 'jobless' && p.jl && day - p.jl < 180) inc += 800;
      if (live && !p.job && !p.stk) pkw += ST.pkBase(T, p, day) * ST.pkRate(p);
      if (p.drink >= 2) drinkers++;
      if (p.un !== null && p.st === 'jobless' && ST.hides(p, 'laid')) hid += 120; // nobody at home has been told, so nobody has cut back (S17-C, D30)
      if (p.pill) pills += p.pill; // the pills cost money too (S2-C, R43)
    });
    const j2 = h.j2 && h.m.indexOf(h.j2.p) >= 0 ? 650 : 0; inc += j2; inc = Math.round(inc);
    // A mortgage from the bank (S3-B, R47) costs its payment and the insurance and upkeep (ST.ESC); a month the family
    // cannot pay, only the upkeep. Rent for a house goes to whoever owns it (rent, lord: their household, or none for the
    // bank, rb), and the bank's other loans (a college loan) come out of the month's spending first (bank).
    const bk = ST.bankOwed ? ST.bankOwed(h) : null, mb = h.own && h.mort > 0 && h.pay > 0;
    const housing = !pl ? 300 : pl.k === 'trailer' ? 240 : h.own ? (h.mort > 0 ? (mb ? bk.mort + ST.ESC : 520) : 70) : 430;
    const rent = !h.own && pl && pl.k === 'home' ? housing : 0, lord = rent && ST.lordHH ? ST.lordHH(pl, h) : null;
    // What the garden or the jars on the shelf save on groceries this month, jn quarts eaten (S21-B, D94: ST.jarSave, sim17.js).
    const js = ST.jarSave(h, ST.ymd(day).m, ST.ymd(day).y), jr = js[0], jn = js[1];
    const out = 430 + 245 * h.m.length + housing + drinkers * 160 + pills * 70 + (T.flags.levy ? 30 : 0) - keeper * 150 - jr;
    // Most of what is left after the bills gets spent too, at the shops, on the kids, on a night out; careful families,
    // and homes where someone keeps house and the books, put more by, and money in the bank gets spent a little at a time.
    const head = h.m.map((id) => T.P[id]).find((p) => age(p) >= 18) || T.P[h.m[0]], keep = head ? clamp(ST.TUNE.keep.v + (head.t[TR.trad] - 50) / 400 + (head.t[TR.amb] - 50) / 500 + keeper * 0.1, 0.02, 0.4) : ST.TUNE.keep.v;
    // Heat in the cold months (S3-C, R50: ST.heatBill, sim7.js) comes out of the spending first, like the bank's loans.
    const heat = ST.heatBill ? ST.heatBill(pl, day) : 0;
    // Gas for the drive to a job out of town (S4-B, R7: ST.fuelBill, sim8.js), half for someone in a carpool; out of the
    // spending first, like the heat.
    const fuel = ST.fuelBill ? ST.fuelBill(h, day) : 0;
    // Doctor and hospital bills while someone is seriously ill (S7-B, R41: ST.medBill, sim10.js), unless someone in the
    // house works where there is insurance; out of the spending first, like the heat.
    const med = ST.medBill ? ST.medBill(h) : 0;
    const spend0 = Math.max(0, inc - out) * (1 - keep) + Math.max(0, h.sav - 3000) * 0.01, bank = bk ? bk.other : 0, left = Math.max(0, spend0 - bank - heat - fuel - med);
    // A repair to the house is paid when it is done, and the family lives on less until it is made up (S15-A, D81, sim17.js).
    const fix = h.fix > 0 ? Math.min(h.fix, Math.round(left * 0.6)) : 0, spend = left - fix + hid;
    // (S20-A) Pocket money is part of what is spent, never more than most of it: pk what it comes to this month, pkw what it would be.
    const pk = live ? Math.min(pkw, spend * 0.7) * pf : 0;
    return { jr: jr, jn: jn, pk: pk, pkw: pkw * pf, inc: inc, got: got, out: out, spend: spend, heat: heat, fuel: fuel, med: med, fix: fix, drinkers: drinkers, cut: cut, j2: j2, bank: bank, mort: mb ? bk.mort : 0, miss: bk ? bk.miss : 0, m0: h.mort, hs: housing, pl: pills * 70, lv: T.flags.levy ? 30 : 0, rent: rent, lord: lord, rb: rent && !lord ? 1 : 0 };
  };
  X.hasCond = (p, k) => { const a = p.hc; if (!a) return false; for (let i = 0; i < a.length; i++) if (a[i][0] === k) return true; return false; };
  X.risk = (p) => { if (!p.hc || !p.hc.length) return 1; let m = 1; const bf = ST.bodyRisk(p); /* (a big or a worn-out body, S16-A) */ p.hc.forEach((c) => { m += c[0] === 'heart' ? 0.6 * bf : c[0] === 'lungs' ? 0.4 : c[0] === 'sugar' ? 0.2 * bf : c[0] === 'bp' ? 0.15 : c[0] === 'mem' && c[2] >= 3 ? 0.6 : 0; }); return m; };
  X.skillWord = (p, k) => { const v = p.hb[k], T = ST.T; if (v >= 78) { let best = true; for (let i = 0; i < T.live.length; i++) { const o = T.P[T.live[i]]; if (o !== p && o.hb && o.hb[k] > v) { best = false; break; } } if (best) return 'best in town'; } return v < 28 ? 'learning' : v < 52 ? 'decent' : v < 76 ? 'good' : 'very good'; };
  X.value = (l) => Math.round(38000 * (0.45 + (l.cd == null ? 60 : l.cd) / 110) * (l.st === 'Maple St' ? 1.15 : l.z === 'creek' ? (ST.T.flags.levee ? 0.9 : 0.75) : l.st === 'Ridge Rd' || l.st === 'Sunset Dr' || l.st === 'Orchard Ln' ? 1.2 : 1) * (ST.T.hv || 1) * (ST.valueF ? ST.valueF(l) : 1) / 500) * 500; // (S3-C: its marks and its street, sim7.js)
  // A favor owed. The good turn itself (an event, if one was written down) is kept, so it can be named when called in.
  // The day of the good turn is kept, and the event itself while the town still remembers it (help in a hard week is kept for good).
  // At most 20 people owe someone at a time: the oldest favor is let go (S7 review, night issues #37-#39: the soups and
  // casseroles had someone owed by 42).
  const FVMAX = 20;
  X.owe = (helper, helped, evId) => {
    helper.fv = helper.fv || {}; helper.fv[helped.id] = (helper.fv[helped.id] || 0) + 1; const e = evId > 0 ? ST.T.ei[evId] : null; const fe = helper.fe = helper.fe || {}; fe[helped.id] = [e ? evId : -1, ST.C.day]; if (e && e.k === 'help' && !ST.coarse) e.keep = 1;
    if (e && ST.lendOn) ST.lendOn(helper, helped, e); // (and now and then they go home with a ladder: S23-A, D23, sim18.js)
    const ks = Object.keys(helper.fv); if (ks.length <= FVMAX) return;
    let old = null, od = Infinity; for (let i = 0; i < ks.length; i++) { const d = fe[ks[i]] ? fe[ks[i]][1] : -Infinity; if (d < od || (d === od && +ks[i] < +old)) { od = d; old = ks[i]; } }
    delete helper.fv[old]; delete fe[old];
  };
  X.owes = (a, b) => (b.fv && b.fv[a.id]) || 0; // how many favors a owes b

  // ---------- promises ----------
  X.promise = (k, a, b, evId, due, x) => { const T = ST.T, w = { i: T.W.length, k: k, a: a.id, b: b ? b.id : -1, d: ST.C.day, due: due, ev: evId, st: 0 }; if (x) w.x = x; T.W.push(w); return w; };
  X.resolve = (w, kept, cause, quiet) => {
    if (w.st) return; w.st = kept ? 1 : 2; w.rd = ST.C.day;
    const a = P(w.a), b = w.b >= 0 ? P(w.b) : null;
    if (kept || quiet) return;
    const e = ev('brokeword', b ? [a.id, b.id] : [a.id], { m: 2, c: [w.ev, cause], x: Object.assign({ pk: w.k }, w.x || {}), f: -2 });
    w.bev = e; a.rep = clamp(a.rep - 3, -100, 100);
    if (b && !b.d) { ST.bump1(b, a, -22, -40); b.why['grudge' + a.id] = e; }
  };
  X.swore = (p, e) => { const o = (p.sp >= 0 && here(P(p.sp)) ? P(p.sp) : null) || p.kids.map(P).filter((k) => here(k) && age(k) > 12)[0] || p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x))[0]; if (o) X.promise('sober', p, o, e, ST.C.day + 1100); };
  X.relapsed = (p, e) => { ST.T.W.forEach((w) => { if (w.k === 'sober' && w.a === p.id && !w.st) X.resolve(w, false, e); }); };
  X.took = (pl, heir, old, how, cause) => {
    const T = ST.T;
    T.W.forEach((w) => { if (w.k === 'job' && !w.st && w.x.pl === pl.i) { if (w.b === heir.id) X.resolve(w, true); else X.resolve(w, false, cause); } });
    if (how === 'family' && old.d && ch(0.55)) X.promise('keep', heir, old, cause, ST.C.day + 99999, { pl: pl.i, name: pl.n });
  };
  X.closed = (pl, owner, e) => {
    ST.T.W.forEach((w) => { if (w.st) return; if (w.k === 'keep' && w.x.pl === pl.i) { X.resolve(w, false, e); const a = P(w.a); a.why.guilt = e; ST.sibs(a).map(P).forEach((s) => { if (here(s)) ST.bump1(s, a, -14, -8); }); } else if (w.k === 'job' && w.x.pl === pl.i) X.resolve(w, false, e, true); });
  };

  // ---------- one person, each week ----------
  // Best first, with some luck mixed in. Every item rolls once, in order, before sorting, so the result never depends on how the sort itself works.
  const ranked = (arr, score, luck) => { const key = new Map(); arr.forEach((x) => key.set(x, score(x) + (rnd() - 0.5) * luck)); return arr.slice().sort((x, y) => key.get(y) - key.get(x)); };
  X.ranked = ranked;
  let WK = 1; // 2 while history is being written, when this runs every other week; 4 in the far past (C.far, sim3.js)
  const chw = (x) => rnd() < x * WK;
  const HANDS = { quilt: 1, guitar: 1, piano: 1, wood: 1, engine: 1, paint: 1 }; // what arthritis takes away, a little at a time
  // The names of somebody's hobbies in their order, kept on the bag itself under a symbol (never saved, never listed): asking the
  // engine for them again every week was the dearest part of this. A new hobby goes in through newHb, which lets the list go.
  const HBK = Symbol('hobbies'), hbKeys = (hb) => hb[HBK] || (hb[HBK] = Object.keys(hb));
  ST.anyHb = (p) => hbKeys(p.hb).length > 0;
  const newHb = (p, k) => { p.hb[k] = 8; p.hb[HBK] = null; };
  function hobbies(p, a) {
    const hb = p.hb, ks = hbKeys(hb), n = ks.length;
    const stiff = p.hc.length && X.hasCond(p, 'arth');
    // Reserve 9 (PLAN 1.7.1): the cap is worked out only where it is read (it is pure: no dice), and a skill at its cap
    // of 100 or more is passed by without it. Same rolls in the same order.
    for (let i = 0; i < n; i++) { const k = ks[i], v = hb[k]; if (stiff && HANDS[k]) { if (v > 10) hb[k] = r1(v - WK * 0.15); } else if (v < 100) { const c = hcap(p, k); if (v < c && rnd() < 0.5) hb[k] = r1(v + WK * (0.5 + p.t[TR.wit] / 200) * (1 - v / c)); } }
    if (p.job && p.js < 92) p.js = r1(p.js + WK * (0.07 + p.t[TR.wit] / 1200) * (p.md < -50 ? 0.5 : 1) * (p.tl > 40 ? ST.talFit(p, p.job.role) : 1)); // a low mood learns half as fast (S2-A); a gift for it a fifth faster (S4-C)
    if (a >= 9 && n < (a < 16 ? 1 : a < 35 ? 2 : 3) && chw(a < 18 ? 0.02 : 0.003)) {
      const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && x.hb);
      let k = null, by = null;
      if (par.length && ch(0.5)) { by = pick(par); const ks = Object.keys(by.hb).filter((x) => by.hb[x] > 40 && !hb[x]); if (ks.length) k = pick(ks); else by = null; }
      if (!k) { k = pick(HK); if (hb[k] || (stiff && HANDS[k]) || (k === 'bowl' && (X.hasCond(p, 'knees') || X.hasCond(p, 'back')))) return; }
      newHb(p, k);
      if (by) { (p.hbBy = p.hbBy || {})[k] = by.id; ST.bump(p, by, 6, 4); const te = mom([p.id, by.id], D.TEACH[k], 'family'); if (k === 'hunt' && te > 0) p.why.huntby = X.hold(te); } // (a first deer cites who taught them, S5-C)
    }
  }
  function childhood(p, a) {
    const T = ST.T, C = ST.C, c = p.ch;
    if (c.bf == null && a >= 7 && chw(0.04)) {
      // Children on the same street count twice (S1-A): the best friend is usually the kid down the road.
      const st = HH(p) && HH(p).pl >= 0 ? T.L[HH(p).pl].st : '', w = (o) => (st && HH(o) && HH(o).pl >= 0 && T.L[HH(o).pl].st === st ? 2 : 1);
      let b = null, bv = 8; for (const k in p.r) { const o = P(+k); if (o.st === 'student' && here(o) && Math.abs(o.b - p.b) < 600 && p.r[k][0] * w(o) > bv && !ST.kin(p, o) && !ST.ffAcross(p, o)) { bv = p.r[k][0] * w(o); b = o; } }
      if (b) { c.bf = b.id; ST.bump(p, b, 15, 10); if (ch(0.3)) mom([p.id, b.id], '{0} and {1} have been inseparable all year.', 'family'); }
    }
    if (c.bully == null) {
      if (a >= 14) c.bully = -1;
      else if (a >= 8 && C.students.length > 4 && chw(0.006 * X.bullyX(p))) { const q = P(C.students[ri(C.students.length)]), d = age(q) - a; if (q !== p && d > 0.8 && d < 4.5 && q.t[TR.temper] > 58 && q.t[TR.kind] < 46) { c.bully = q.id; ST.bump1(p, q, -35, -30); ST.bump1(q, p, -5, 0); p.t[TR.nerve] = clamp(p.t[TR.nerve] + 6, 2, 98); mom([q.id, p.id], '{0} has been waiting for {1f} behind the gym after school.', 'trouble', { s: 1 }); } }
    }
    if (c.teach == null && a >= 11 && chw(0.01) && !T.flags.schoolClosed) {
      const sch = find('school'), ts = sch ? sch.biz.staff.map(P).filter((t) => t.job.role !== 'janitor' && t.job.role !== 'cook') : [];
      if (ts.length) { const t = ranked(ts, (x) => (x.js || 40) + x.t[TR.kind], 42)[0]; c.teach = t.id; const i = ch(0.5) ? TR.amb : TR.wit; p.t[i] = clamp(p.t[i] + 6, 2, 98); ST.bump1(p, t, 30, 25); ST.bump1(t, p, 14, 10); }
    }
  }
  X.grown = (p, sh) => {
    const c = p.ch || {};
    if (c.bf >= 0 && P(c.bf)) sh.push('Best friends with ' + P(c.bf).fn + ' ' + P(c.bf).ln + ' since grade school');
    if (c.bully >= 0 && P(c.bully)) sh.push('Bullied by ' + P(c.bully).fn + ' ' + P(c.bully).ln);
    if (c.teach >= 0 && P(c.teach)) sh.push((P(c.teach).sex === 'm' ? 'Mr. ' : 'Mrs. ') + P(c.teach).ln + ' believed in ' + him(p));
    if (c.crowd && D.CROWDS[c.crowd]) sh.push('Ran with ' + D.CROWDS[c.crowd]); // (S8-B, R39)
    if (p.why.ranoff != null) sh.push('Ran off at ' + (c.ran || 16));
    if (c.sj) sh.push('A first job, the summer of ' + c.sj[1] + (c.sj[0] ? ', at ' + c.sj[0] : '')); // (S9-B, R62)
    if (p.gp != null) sh.push(p.gp >= 3.4 ? 'Top of the class' : p.gp < 1.6 ? 'Never took to school' : 'An ordinary student');
  };
  function body(p, a) {
    const T = ST.T, C = ST.C, hc = p.hc;
    for (let i = hc.length - 1; i >= 0; i--) if (hc[i][0] === 'arm' && C.day - hc[i][1] > 56) { hc.splice(i, 1); if (here(p) && a < 18) mom([p.id], pick(['{0} got the cast off. The arm came out pale and skinny, and the cast went on a shelf with everybody’s names on it.', '{0} got the cast off and went straight back up the oak. Halfway, anyway.', '{0} got the cast off. Kept it, names and all.']), 'family'); }
    if (p.preg) {
      const pr = p.preg;
      // (S8-A, R40: a baby lost in the first months, before anyone is told; news of one before a wedding is ST.expectUm.)
      if (pr.c && !pr.told && !pr.ex && pr.due - C.day >= 175 && a >= 18 && chw(ST.TUNE.lostbaby.v)) { ST.lostBaby(p); }
      else if (!pr.told && !pr.ex && pr.um && p.sp !== pr.fa && pr.due - C.day < 175) ST.expectUm(p);
      else if (!pr.told && !pr.ex && pr.due - C.day < 175) { pr.told = 1; if (p.un !== null) ST.unShow(p); const fa = pr.fa >= 0 ? P(pr.fa) : null; ev('expecting', fa && !fa.d ? [p.id, pr.fa] : [p.id], /* (a father who died since is not named: law t-after-death, many.js town 1036) */ { nm: 1, m: T.follow.indexOf(p.id) >= 0 || T.follow.indexOf(pr.fa) >= 0 ? 2 : 1, x: { mo: ST.ymd(pr.due).m }, f: 2 }); }
      if (p.preg && C.day >= pr.due) { p.preg = null; if (here(p) && HH(p)) ST.deliver(p, pr); }
    }
    if (a < 19) return;
    const r = rnd() / WK; let acc = 0;
    if (r < 0.006) for (let i = 0; i < CONDS.length; i++) {
      const d = CONDS[i]; if (a < d.from || (d.ok && !d.ok(p)) || X.hasCond(p, d.k)) continue;
      acc += d.rate * (d.mul ? d.mul(p) : 1);
      if (r < acc) {
        // Each new condition is written down when it starts, and the event is kept in hc[3] (I28), so a death or an
        // illness it leads to can name it. Old saves' conditions have none.
        if (d.k === 'hand' && ST.millHurt(p)) return; // (more than half get well: a back, an arm, a knee; S22-A, sim16.js)
        const c0 = [d.k, C.day]; hc.push(c0);
        if (d.k === 'hand') {
          const hz = [], hx = {}; ST.tiredMark(p, hz, hx); hx.ln = ST.lineAt(T, p); const e = ev('hurt', [p.id], { m: 2, p: T.millId, c: hz, x: hx, f: -2 }); c0[2] = 0; c0[3] = e; ST.injure(p, 'hand', e); ST.boardZero(p, e, hx.ln, 'hand'); if (!p.nk && ch(0.35)) p.nk = 'Lefty';
          if (ch(0.35)) { const u = ev('unfit', [p.id], { m: 2, c: [e], p: T.millId, f: -2 }); ST.unhire(p); p.st = 'jobless'; p.jl = C.day; p.why.jobless = u; p.mv = clamp((p.mv || 0) - 30, -100, 100); }
          X.pillStart(p, e); // pain pills for the hand (S2-C, R43)
        } else if (d.k === 'mem') { const e = ev('fading', [p.id], { m: 2, f: -2 }); c0[2] = 1; c0[3] = e; p.kids.map(P).forEach((k) => { if (!k.d) ST.mem(k, e, -2); }); }
        else {
          const e = ev('moment', [p.id], { m: 1, h: 13, x: { t: CONDSAY[d.k] || '{0} has started taking the stairs one at a time.', c: 'loss', cd: d.k } });
          c0[2] = 0; c0[3] = e; if (d.k === 'heart' || d.k === 'lungs' || d.k === 'bp') X.hold(e); // the ones a sudden death can name
          if (d.k === 'back') X.pillStart(p, e); // pain pills for the back (S2-C, R43)
        }
        return;
      }
    }
    // (S2-B: grief now fades over years, so it takes one loss deeper than 150 to bring on a low stretch.)
    if (!p.low && ((p.grief > 150 && ST.griefMax(p) > 150) || (p.st === 'jobless' && p.jl && C.day - p.jl > 180) || (p.why.divorce != null && T.ei[p.why.divorce] && C.day - T.ei[p.why.divorce].d < 400)) && chw(0.004 * (0.5 + p.t[TR.nerve] / 100))) {
      // A low stretch (S2-B, R12): p.low is the day it began and p.lw how bad it is; it ends when life gets better (sim6.js).
      p.low = C.day; p.lw = 1; p.why.low = ev('low', [p.id], { m: 2, x: { s: 1 }, c: [why(p, 'grief'), why(p, 'jobless'), why(p, 'divorce')], f: -2 });
    }
    const m = hc.length ? hc.find((c) => c[0] === 'mem') : null;
    if (m) { m[2] = m[2] || 1; if (m[2] < 3 && C.day - m[1] > m[2] * 520) { m[2]++; if (m[2] === 2) ST.wandered(p); else { const h = HH(p), k = p.kids.map(P).filter((c) => here(c) && HH(c) && c.hh !== p.hh && !(p.sep && p.sp >= 0 && P(p.sp).hh === c.hh))[0]; if (h && k && h.m.every((id) => age(P(id)) > 70)) { const kh = HH(k); ST.moveInWith(h, kh, p, k, [ST.remembers(p, 'fading')]); kh.ten += 10; } } } }
  }
  function family(p, a) {
    const C = ST.C, kids = p.kids;
    if (p.fav == null && kids.length >= 2 && chw(0.02)) {
      const ks = kids.map(P).filter((k) => !k.d); if (ks.length < 2 || age(ks[0]) < 8) return;
      if (ch(0.3)) { p.fav = -1; return; }
      let b = null, bv = -1e9; ks.forEach((k) => { let s = rnd() * 70; [TR.kind, TR.soc, TR.temper, TR.amb, TR.faith].forEach((i) => { s -= Math.abs(k.t[i] - p.t[i]); }); if (s > bv) { bv = s; b = k; } });
      p.fav = b.id; mom([p.id, b.id], '{0} would never say it out loud, but {1f} is the favorite.', 'family', { s: 1 });
    } else if (p.fav != null && p.fav >= 0 && chw(0.05)) { const f = P(p.fav); if (f && !f.d) { ST.bump1(p, f, 2, 1); const o = kids.map(P).filter((k) => k !== f && here(k) && age(k) > 10 && k.t[TR.amb] > 52)[0]; if (o && here(f)) ST.bump1(o, f, -2, 0); } }
    if ((a >= 60 || p.ill) && kids.length && (p.will == null || chw(0.004))) X.writeWill(p);
  }
  X.writeWill = (p) => {
    const ks = p.kids.map(P).filter((k) => !k.d); if (!ks.length) return;
    let main = p.fav >= 0 && P(p.fav) && !P(p.fav).d && ST.aff(p, P(p.fav)) > 0 ? P(p.fav) : null;
    // (S7-B, R32: the one who looked after them counts for 30 more.)
    const cg = (k) => (p.care === k.id ? 30 : 0);
    if (!main) main = ks.slice().sort((x, y) => ST.aff(p, y) + (here(y) ? 25 : 0) + cg(y) - ST.aff(p, x) - (here(x) ? 25 : 0) - cg(x))[0];
    p.will = { m: main.id, c: ks.filter((k) => k !== main && (ST.aff(p, k) < -15 || (p.r[k.id] && p.r[k.id][4]))).map((k) => k.id), d: ST.C.day };
  };
  // The last parent is gone: who gets the house, the money, and the things that mattered. Returns true if a will decided it.
  // guest: they died living in a son's or daughter's house, so only the things they brought with them are theirs to leave.
  X.settle = (p, h, e, guest) => {
    const T = ST.T, w = p.will; if (!w) return false;
    const ks = p.kids.map(P).filter((k) => !k.d), main = P(w.m); if (!main || main.d) return false;
    const pl = !guest && h.pl >= 0 ? T.L[h.pl] : null, owned = !guest && h.own && pl && pl.k === 'home', cut = w.c.map(P).filter((k) => k && !k.d);
    if (!guest) ST.bequest(p, h, e); // a child of his nobody knew of (S8-A, R23)
    const rest = ks.filter((k) => k !== main && cut.indexOf(k) < 0 && here(k) && HH(k));
    // Paid from the household's own savings (S1.2-C); what is left (a share for the main heir away, the rounding) leaves with it.
    // A child who forgot the round birthday (S5-B, R31: p.why.forgot, the birthday with x.forgot) gets a fifth less of the rest.
    // The child who looked after them (S7-B, R32: p.care) gets 30% more of the rest.
    const fe = p.why.forgot != null ? T.ei[p.why.forgot] : null, fg = fe && fe.x && fe.x.forgot ? fe.x.forgot : null, fw = (k) => (fg && fg.indexOf(k.id) >= 0 ? 0.8 : 1) * (p.care === k.id ? 1.3 : 1);
    let forgotCut = false;
    if (!guest && h.sav > 0) { const mh = here(main) ? HH(main) : null, sav = h.sav, a = Math.round(sav * (rest.length ? 0.6 : 1)); let wt = 0; rest.forEach((k) => { wt += fw(k); }); if (mh) ST.mv('h', h, 'h', mh, a, 'estate'); rest.forEach((k) => { if (fg && fg.indexOf(k.id) >= 0) forgotCut = true; ST.mv('h', h, 'h', HH(k), Math.round(sav * 0.4 * fw(k) / wt), 'estate'); }); }
    const things = ST.thingsBy(p.id); let moved = false, sold = false, pics = [];
    if (guest && !things.length) return false; // nothing here was theirs to leave
    if (!guest) { pics = ST.photosAt ? ST.photosAt(T, 'h' + h.i) : pics; if (pics.length) ST.photosMove('h' + h.i, here(main) && HH(main) ? 'h' + HH(main).i : ''); ST.dissolve(h, 'estate'); } // (S11-C: the photographs pass like the other things)
    if (owned && here(main) && HH(main)) { const mh = HH(main); if (!mh.own && age(main) >= 20) { ST.settle(mh, pl); mh.own = 1; pl.own = mh.i; moved = true; } else ST.mv('in', null, 'h', mh, Math.round(X.value(pl) * 0.5), 'housesale'); }
    else if (owned) sold = true; // the heir lives away and sells it; it stands empty until someone buys it
    // The first of the things goes to the one the will names, here or away; the others are dealt out among the rest (S20-B, D89).
    if (things.length) ST.thingsDeal(p, [main].concat(rest), 2);
    if (ks.length > 1 || cut.length) {
      // The one who looked after them and was passed over (S7-B, R32): the will says so (x.carer), and it is not forgiven.
      const carer = p.care >= 0 && p.care !== main.id && ks.indexOf(P(p.care)) >= 0 ? P(p.care) : null, cge = carer && carer.why.caring != null && T.ei[carer.why.caring] ? carer.why.caring : -1;
      const we = ev('will', [p.id, main.id].concat(cut.map((k) => k.id)), { m: cut.length || carer ? 3 : 2, c: (forgotCut ? [e, fe.i] : [e]).concat(cge > 0 ? [cge] : []), p: pl ? pl.i : undefined, x: { cut: cut.length, house: owned ? 1 : 0, moved: moved ? 1 : 0, sold: sold ? 1 : 0, thing: things.length ? ST.thingN(things[0]) : '', fg: forgotCut ? rest.filter((k) => fg.indexOf(k.id) >= 0).map((k) => k.id) : undefined, carer: carer ? carer.id : undefined }, f: -1 });
      if (carer && here(carer)) { ST.bump1(carer, main, -50, -30); carer.why['grudge' + main.id] = we; ST.mem(carer, we, -3); }
      cut.forEach((k) => { ST.bump1(k, main, -35, -30); k.why['grudge' + main.id] = we; ST.mem(k, we, -3); if (k.bn !== main.bn) ST.ffAdd(k, main, we); }); // (a will across two names starts a family feud, S7-C)
      rest.forEach((k) => { if (k.t[TR.amb] > 58) { ST.bump1(k, main, -12, -8); if (k.why['grudge' + main.id] == null) k.why['grudge' + main.id] = we; } }); // (the will is the reason on record: two Thanksgivings may cite it, S5-A)
      const sore = rest.filter((k) => (things.length || pics.length) && k.t[TR.trad] > 50)[0];
      // (S11-C: with nothing else to fight over, or a picture they are in themselves, it is the picture off the wall: x.ph.)
      if (sore && ch(0.55)) { const pc = pics.filter((o) => o.who.indexOf(sore.id) >= 0)[0] || (things.length ? null : pics[0]), he = ev('heirloom', [sore.id, main.id], { m: 2, c: pc ? [we, pc.ev] : [we], x: pc ? { thing: '', ph: pc.ev } : { thing: ST.thingN(things[0]), th: things[0].i }, f: -2 }); ST.bump(sore, main, -15, -10); sore.why['grudge' + main.id] = he; }
    }
    return true;
  };
  // The week a marriage goes cold is written down, with what wore it down as far as anyone can tell, so a divorce
  // that follows has a cause. If it warms up again, a later cooling is written down afresh. Returns the event, or -1.
  // Rolls no dice, so towns go on exactly as before.
  X.cold = (p, s, h, both) => {
    const e = p.why.cold != null ? ST.T.ei[p.why.cold] : null, ours = e && e.w.indexOf(s.id) >= 0 && e.w.indexOf(p.id) >= 0;
    // A marriage goes cool well before it goes bitter (S1.2-C: the town's marriages hardly ever cooled, so divorce came only
    // from affairs and the founding couples). The line is the tuning desk's coldat; it warms again 30 above it.
    const at = ST.TUNE.coldat.v;
    if (both < at && !ours) { p.why.cold = s.why.cold = cooled(p, s, h); return p.why.cold; }
    if (both > at + 30 && ours) { delete p.why.cold; if (s.why.cold === e.i) delete s.why.cold; return -1; }
    return ours ? e.i : -1;
  };
  function cooled(p, s, h) {
    const T = ST.T, dr = p.drink + s.drink >= 2, money = h && (h.sav < 0 || h.why.broke != null), tense = h && h.ten > 45;
    const t = dr ? '{0} and {1f} fight about the drinking now, when they talk at all.' : money ? '{0} and {1f} can’t talk about money anymore without shouting.' : tense ? 'Nobody in the house where {0} and {1f} live raises their voice. Nobody has to.' : p.t[TR.kind] + s.t[TR.kind] < 90 ? '{0} and {1f} have stopped being kind to each other. Nobody could say when it started.' : '{0} and {1f} barely talk at supper anymore.';
    const e = ev('moment', [p.id, s.id], { m: 1, h: 21, x: { t: t, c: 'love', s: 1 }, c: [why(p, 'drinking'), why(s, 'drinking'), h ? why(h, 'broke') : -1] });
    T.ei[e].keep = 1; return e;
  }
  // (X.conceive, a baby on the way, is in sim10.js: S8-A.)
  X.babyBetween = (p, q) => { const mo = p.sex === 'f' ? p : q, fa = mo === p ? q : p; return !!(mo.preg && mo.preg.fa === fa.id) || mo.kids.some((id) => fa.kids.indexOf(id) >= 0); };
  X.onWedding = (p, q, e) => {
    [[p, q], [q, p]].forEach((x) => { const kid = x[0], inl = x[1]; kid.pa.map((id) => (id >= 0 ? P(id) : null)).forEach((par) => {
      if (!par || !here(par)) return;
      const fam = inl.pa.some((id) => id >= 0 && par.r[id] && par.r[id][4]);
      const v = inl.rep / 3 + ST.famPts(inl, 10) + inl.t[TR.kind] / 5 - Math.round(inl.ox * (0.5 + par.t[TR.trad] / 100) / 9) - (fam ? 40 : 0) - (inl.drink >= 2 ? 15 : 0) + ST.tagPts(par, inl, 10) + rnd() * 34 - 20;
      ST.bump1(par, inl, v, v / 2);
      if (v < -14) { mom([par.id, inl.id], '{0} did not smile in a single wedding photo.', 'love'); par.why['grudge' + inl.id] = e; }
    }); });
    ST.dredgeWed(p, q, e); // old talk about the other side's mother or father (S6-A, R19)
  };
  // ---------- stage 6: lives, second half ----------
  const pn = (l) => (l && l.n ? l.n : 'work'), he = (p) => (p.sex === 'm' ? 'he' : 'she'), cap1 = (s) => s.replace(/^./, (c) => c.toUpperCase());
  // A moment with its causes written down.
  const momc = (w, t, c, causes, o) => (ST.coarse ? -1 : ev('moment', w, { m: 1, p: o && o.p, h: o && o.h, c: causes, x: Object.assign({ t: t, c: c }, o && o.s ? { s: 1 } : null) }));
  const SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];
  // "the winter of 1998": a season and its year (December counts with the winter that follows it).
  X.seasonOf = (day) => { const c = ST.ymd(day); return 'the ' + SEASON[c.m] + ' of ' + (c.m === 11 ? c.y + 1 : c.y); };

  // Calling in a favor, out loud: p calls in what o owes, and the good turn it goes back to is named.
  // Returns the new event (or -1 while history is written in coarse steps).
  X.callIn = (p, o, what, causes, amt) => {
    const T = ST.T, fe = p.fe && p.fe[o.id], orig = fe && fe[0] > 0 && T.ei[fe[0]] ? T.ei[fe[0]] : null;
    if (p.fv && p.fv[o.id]) p.fv[o.id]--;
    if (fe && !(p.fv && p.fv[o.id] > 0)) delete p.fe[o.id];
    ST.bump1(o, p, 2, 3);
    if (ST.coarse) return -1;
    // The good turn itself may be long forgotten by the record: then what drove them to ask stands as the cause.
    let cz = [orig ? orig.i : -1].concat(causes || []).filter((x) => x > 0 && T.ei[x]);
    if (!cz.length) { const h = HH(p); cz = [why(p, 'jobless'), h && h.why ? (h.why.broke != null ? h.why.broke : -1) : -1, p.bEv != null ? p.bEv : -1].filter((x) => x > 0 && T.ei[x]).slice(0, 1); }
    if (!cz.length) for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((e.m >= 2 || e.keep) && e.w.indexOf(p.id) >= 0) { cz = [e.i]; break; } }
    return ev('calledin', [p.id, o.id], { m: 2, c: cz, x: Object.assign({ d: fe ? fe[1] : 0, what: what }, amt ? { amt: amt } : null) });
  };
  // Who owes p a favor and is still around to pay it.
  const owedBy = (p, ok) => { if (!p.fv) return null; for (const k in p.fv) { const o = P(+k); if (p.fv[k] > 0 && here(o) && (!ok || ok(o))) return o; } return null; };
  X.owedBy = owedBy;

  // Somewhere to be: a lonely person becomes a regular at the counter or on a bar stool.
  function regular(p, a) {
    const T = ST.T, wd = p.wid != null && P(p.wid) ? P(p.wid) : null;
    const bar = p.drink >= 1 && find('bar'), l = bar && ch(0.5) ? bar : find('diner') || find('cafe') || bar; if (!l) return false;
    // Never the stool of someone p is in a feud with (who moved seats once does not come back to the same seat).
    if (X.feudSlot(p, l.i, 127, l.k === 'bar' ? 18 : 7)) return false;
    p.n[2] = Math.min(100, p.n[2] + 10);
    const t = l.k === 'bar' ? '{0} has started turning up at ' + pn(l) + ' most evenings. Same stool, same beer, and somebody to talk to.'
      : wd ? '{0} has been turning up at ' + pn(l) + ' every morning since ' + wd.fn + ' died. Same stool at the counter.' : '{0} has started turning up at ' + pn(l) + ' every morning. Same stool at the counter.';
    const m = momc([p.id], t, 'town', [why(p, 'grief'), wd ? wd.dEv : -1], { p: l.i, h: l.k === 'bar' ? 19 : 8 });
    // One regulars system (S1-B): the stool is a usual in p.rt, written through X.setRt (p.reg stays -1).
    const cause = m > 0 ? m : why(p, 'grief') >= 0 ? why(p, 'grief') : wd && wd.dEv ? wd.dEv : -1;
    X.setRt(p, [l.i, 127, l.k === 'bar' ? 18 : 7, ST.C.day, cause, wd ? 'grief' : 'reg']);
    return true;
  }
  // The regular who shares a seat is found in the slot index (S1-B): the others at the same place and hour.
  function regularWeek(p, e) {
    const T = ST.T, l = T.L[e[0]];
    if (!X.rtPlaceOk(l)) return;
    p.n[2] = Math.min(100, p.n[2] + 2 * WK);
    if (chw(0.03)) { let o = null; const ids = ST.slots(T)[X.rtKey(e)] || []; for (let i = 0; i < ids.length && !o; i++) { const q = P(ids[i]); if (q !== p && here(q) && q.rt && q.rt.some((x) => x[0] === e[0]) && (q.r[p.id] == null || q.r[p.id][0] < 50)) o = q; } if (o) { ST.bump(p, o, 6, 4); if (ch(0.3)) mom([p.id, o.id], l.k === 'bar' ? '{0} and {1} have the two stools at the end of the bar. Nobody else sits there.' : '{0} and {1} save each other a seat at the counter now.', 'town', { p: l.i }); } }
  }
  // Short of money: ask a brother, sister, parent or grown child for a loan, out loud. They say yes or they don't.
  function askKin(p, h) {
    const T = ST.T, C = ST.C;
    if (T.D.some((d) => !d.paid && !d.bad && d.bh === h.i)) return;
    const kin = ST.sibs(p).concat(p.pa, p.kids).map((id) => (id >= 0 ? P(id) : null)).filter((q) => q && here(q) && q.hh !== h.i && age(q) >= 21 && HH(q) && HH(q).sav > 3000);
    if (!kin.length) return;
    const q = ranked(kin, (x) => ST.aff(x, p) + HH(x).sav / 1000, 20)[0], qh = HH(q);
    const wk = h.m.map(P).find((x) => x.st === 'jobless' && x.why.jobless != null) || null;
    const ask = momc([p.id, q.id], '{0} sat at {1f}’s kitchen table and asked for a loan. It took {0m} an hour to get to it.', 'money', [h.why.broke, wk ? wk.why.jobless : -1], { h: 19 });
    if (q.t[TR.kind] + ST.aff(q, p) / 2 + rnd() * 40 > 70 && qh.sav > 4000) {
      const amt = 1000 + ri(4) * 500; ST.mv('h', qh, 'h', h, amt, 'loan');
      const e = ev('loan', [q.id, p.id], { m: 2, x: { amt: amt, s: 1 }, c: [ask, h.why.broke] });
      T.D.push({ i: T.D.length, a: q.id, b: p.id, bh: h.i, amt: amt, d: C.day, ev: e, paid: 0, bad: 0 });
      X.promise('pay', p, q, e, C.day + 1100, { amt: amt }); ST.bump(p, q, 8, 6);
    } else { ST.bump1(p, q, -10, -6); momc([q.id, p.id], '{0} told {1f} things were tight for them too. {1f} drove home and didn’t say a word.', 'money', [ask], { h: 20 }); }
  }
  // Restless at work: something to look forward to on a Thursday night.
  function restless(p, a) {
    const T = ST.T, sore = X.hasCond(p, 'knees') || X.hasCond(p, 'back'), pl = T.L[p.job.pl];
    const g = X.group('bowl');
    if (!sore && a < 66 && (!g || (g.m.length < D.GROUPS.bowl.max && g.m.indexOf(p.id) < 0)) && find('alley')) {
      if (!p.hb.bowl) newHb(p, 'bowl'); p.hb.bowl = Math.max(p.hb.bowl, 22); if (g) joinG(g, p); p.n[3] = Math.min(100, p.n[3] + 10);
      mom([p.id], '{0} has been restless at ' + pn(pl) + '. ' + cap1(he(p)) + ' joined the Thursday league to have something to look forward to.', 'town', { p: find('alley').i, h: 20 });
      return;
    }
    const k = ['fish', 'garden', 'wood', 'read', 'cards'].filter((x) => !p.hb[x])[0];
    if (k) { newHb(p, k); p.n[3] = Math.min(100, p.n[3] + 8); mom([p.id], '{0} has been restless at ' + pn(pl) + '. Took up ' + D.HOBBY[k].toLowerCase() + ' on the weekends.', 'town'); }
  }
  // A jobless man or woman calls in a favor from someone who owns a business.
  function jobFavor(p) {
    const T = ST.T, o = owedBy(p, (x) => x.job && x.job.role === 'owner' && T.L[x.job.pl].biz && !T.L[x.job.pl].biz.closed);
    if (!o) return false;
    const pl = T.L[o.job.pl], role = ST.rolesOpen(pl).filter((r) => !D.COLLEGE[r] && r !== 'owner')[0]; if (!role) return false;
    const c = X.callIn(p, o, 'gave ' + him(p) + ' a job at ' + pn(pl), [why(p, 'jobless')]);
    const mo = p.jl ? Math.round((ST.C.day - p.jl) / 30) : 0, cause = why(p, 'jobless');
    ST.hire(p, pl, role, c > 0 ? c : undefined);
    if (!ST.coarse) ev('hired', [p.id], { m: 1, p: pl.i, c: [c, cause], x: { role: role, mo: mo }, f: 2 });
    return true;
  }

  // ---------- a broken arm, from the oak at the park ----------
  X.cast = (p) => { if (!p) return; p.hc = p.hc || []; if (!X.hasCond(p, 'arm')) p.hc.push(['arm', ST.C.day]); };

  // ---------- the home place ----------
  // Old parents move in with a son or daughter: the family decides about the house they leave.
  // One of the children takes it, it is sold, or it stands empty while they argue. Returns what happened.
  X.homePlace = (h, kh, who, host, pl, x, causes) => {
    const T = ST.T, C = ST.C, ks = who.kids.map(P).filter((k) => here(k) && HH(k) && age(k) >= 20);
    const free = (k) => { const q = HH(k), at = q.pl >= 0 ? T.L[q.pl] : null; return !q.own && at && at.k !== 'farm'; };
    const will = who.will && P(who.will.m) && ks.indexOf(P(who.will.m)) >= 0 ? P(who.will.m) : null;
    const cand = ks.filter(free);
    const taker = will && free(will) ? will : free(host) && ks.indexOf(host) >= 0 ? host : cand.length ? ranked(cand, (k) => ST.aff(who, k), 20)[0] : null;
    const cut = who.will ? who.will.c.map(P).filter((k) => k && ks.indexOf(k) >= 0) : [];
    const sore = ks.filter((k) => k !== taker && (k.t[TR.amb] > 58 || cut.indexOf(k) >= 0 || (taker && k.r[taker.id] && k.r[taker.id][4])));
    const val = Math.round(X.value(pl) * 0.5);
    if (ks.length >= 2 && sore.length && ch(taker ? 0.3 : 0.45)) {
      ST.kset(pl, 'hold').hold = { o: who.id, k: ks.slice(0, 5).map((k) => k.id), d: C.day, ev: -1 }; ST.kdel(pl, 'sale');
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (sore.indexOf(ks[i]) >= 0 || sore.indexOf(ks[j]) >= 0) ST.bump(ks[i], ks[j], -8, -5);
      pl.hold.ev = ev('homeplace', [who.id].concat(pl.hold.k), { m: 2, p: pl.i, c: causes, x: { k: 'argue' }, f: -2 });
      x.hold = 1; x.ev = pl.hold.ev; return;
    }
    if (taker) {
      const th = HH(taker); ST.settle(th, pl); th.own = 1; pl.own = th.i; if (th === kh) x.home = 1;
      if (ks.length >= 2) {
        const e = ev('homeplace', [who.id, taker.id].concat(sore.slice(0, 3).map((k) => k.id)), { m: 2, p: pl.i, c: causes, x: { k: 'took', will: will === taker ? 1 : 0, cut: cut.length }, f: sore.length ? -1 : 1 });
        sore.forEach((k) => { ST.bump1(k, taker, cut.indexOf(k) >= 0 ? -30 : -12, -8); k.why['grudge' + taker.id] = e; ST.mem(k, e, -2); });
        x.ev = e;
      } else x.home = 1;
      return;
    }
    ST.mv('in', null, 'h', kh, val, 'housesale'); x.sold = 1; ST.kdel(pl, 'sale'); ST.kset(pl, 'sold').sold = C.day;
    if (ks.length >= 2) x.ev = ev('homeplace', [who.id].concat(ks.slice(0, 4).map((k) => k.id)), { m: 1, p: pl.i, c: causes, x: { k: 'sold', amt: val * 2 } });
  };
  // A house the family is still arguing over: in time one of them buys the others out, or it is sold and the money split.
  function holds() {
    const T = ST.T, C = ST.C;
    T.L.forEach((l) => {
      const hd = l.hold; if (!hd) return;
      if (l.hh.length || l.k !== 'home') { ST.kdel(l, 'hold'); return; }
      const mo = (C.day - hd.d) / 30; if (mo < 5 || (mo < 36 && !ch(0.07))) return;
      const ks = hd.k.map(P).filter((k) => k && here(k) && HH(k)), val = Math.round(X.value(l) * 0.5);
      const buyer = ranked(ks.filter((k) => !HH(k).own && HH(k).sav > val * 0.5 && T.L[HH(k).pl] && T.L[HH(k).pl].k !== 'farm'), (k) => HH(k).sav / 1000 + k.t[TR.amb] / 5, 10)[0];
      ST.kdel(l, 'hold');
      if (buyer) {
        const bh = HH(buyer), others = ks.filter((k) => k !== buyer), share = others.length ? Math.round(val * 0.5 / others.length) : 0;
        others.forEach((k) => { ST.mv('in', null, 'h', HH(k), share, 'buyout'); ST.mv('h', bh, 'out', null, share, 'buyout'); ST.bump(k, buyer, 4, 2); }); // two moves, in this order: the buyer may share a home with one of them
        ST.settle(bh, l); bh.own = 1; l.own = bh.i;
        ev('homeplace', [hd.o, buyer.id].concat(others.slice(0, 3).map((k) => k.id)), { m: 2, p: l.i, c: [hd.ev], x: { k: 'bought', yrs: Math.max(1, Math.round(mo / 12)) }, f: 1 });
      } else {
        if (ks.length) ks.forEach((k) => { ST.mv('in', null, 'h', HH(k), Math.round(val / ks.length), 'housesale'); });
        ST.kdel(l, 'sale'); ST.kset(l, 'sold').sold = C.day;
        ev('homeplace', [hd.o].concat(ks.slice(0, 4).map((k) => k.id)), { m: 2, p: l.i, c: [hd.ev], x: { k: 'sold', amt: val * 2, yrs: Math.max(1, Math.round(mo / 12)) } });
      }
    });
  }

  X.weekly = (p, a, wk) => {
    WK = wk || 1;
    if (!p.hb) X.seedPerson(p);
    // (In play every other week, two weeks at once: S22 PREP.)
    if (WK > 1) hobbies(p, a); else if ((((ST.C.day / 7) | 0) + p.id) & 1) { WK = 2; hobbies(p, a); WK = 1; }
    if (p.st === 'student') childhood(p, a);
    body(p, a);
    if (a >= 30 && p.kids.length) family(p, a);
    if (!p.nk && a >= 10 && a < 30 && chw(0.0007)) { const used = {}; ST.T.live.forEach((id) => { const o = ST.T.P[id]; if (o.nk) used[o.nk] = 1; }); const n = pick(D.NICK.concat(p.sex === 'm' ? D.NICKM : D.NICKF)); if (!used[n]) p.nk = n; }
    if (!p.nk && p.job && ch(0.01)) { if (p.job.role === 'doctor') p.nk = 'Doc'; else if (p.job.role === 'coach' && ST.C.day - p.job.since > 1500) p.nk = 'Coach'; }
    if (a >= 19 && !p.jail) { burglary(p, a); if (p.t[TR.honest] < 30 && a < 60 && chw(0.003 * (p.drink >= 1 || p.pill >= 1 ? 4 : 1) * (ST.TEST.rob || 1))) ST.robShop(p); } // (S22-B, D79, sim16.js)
    if (a >= 18 && p.st !== 'student' && here(p)) { if (p.hc.length) ailing(p, a); needs(p, a); }
  };
  // Leaving work early, with the reason written down first.
  function retireEarly(p, t) {
    const T = ST.T, pl = T.L[p.job.pl], owner = p.job.role === 'owner', yrs = (ST.C.day - p.job.since) / 365;
    const c = ev('moment', [p.id], { m: 1, h: 18, x: { t: t, c: 'loss' }, c: [p.ill ? p.ill.ev : -1] });
    const e = ev('retired', [p.id], { m: owner || yrs > 25 ? 3 : 2, p: pl.i, c: [c], x: { yrs: Math.round(yrs), role: p.job.role }, f: 0 });
    ST.lastShift(p, e); // (S4-C, sim8.js)
    ST.unhire(p); ST.retire(p); if (owner) ST.succeed(pl, p, e);
  }
  // What a body that has started to fail changes in a life.
  function ailing(p, a) {
    const job = p.job, role = job ? job.role : '';
    if (job && a >= 50 && X.hasCond(p, 'back') && (job.pl === ST.T.millId || ST.T.L[job.pl].k === 'farm') && chw(0.005)) retireEarly(p, '{0}’s back finally gave out. No more lifting, the doctor said.');
    else if (job && role === 'coach' && a >= 50 && X.hasCond(p, 'knees') && chw(0.006)) retireEarly(p, '{0}’s knees won’t take another season on the sideline.');
    // Going deaf: conversations slip away, and the house gets quieter.
    if (X.hasCond(p, 'ears')) p.n[2] = Math.max(0, p.n[2] - 2 * WK);
  }
  const close = (p) => { let n = 0; for (const k in p.r) if (p.r[k][0] > 40 && here(ST.T.P[+k])) n++; return n; };
  const tight = (h) => { if (h.sav > 12000) return false; const m = X.hhMoney(h, ST.C.day); return m.inc < m.out && h.sav < m.out * 6; };
  // Low needs bars push people to do something about them.
  const GK = Object.keys(D.GROUPS);
  function needs(p, a) {
    const T = ST.T, n = p.n, h = HH(p);
    // Lonely: the company bar is low, or they live alone with hardly anyone close. Turn up somewhere people gather, or call someone.
    if (!p.low && (n[2] < 60 ? chw(0.04) : h && h.m.length === 1 && a >= 25 && chw(0.02) && close(p) < 2)) {
      let joined = false;
      for (let i = 0; i < GK.length && !joined; i++) { const k = GK[i], d = D.GROUPS[k], g = X.group(k); if (g && k !== 'league' && g.m.length < d.max && g.m.indexOf(p.id) < 0 && d.ok(p, a) && (d.home || gplace(g) >= 0)) { joinG(g, p); joined = true; mom([p.id], '{0} has been lonely. Lately {0e} turns up at ' + d.n + '.', 'town'); } }
      if (!joined && !X.rtReg(p) && !(p.rt && p.rt.length >= 3) && a >= 40 && (!h || h.m.length <= 2) && ch(0.45)) joined = regular(p, a);
      if (!joined) { let f = null, fv = 10; for (const k in p.r) { const o = T.P[+k]; if (p.r[k][0] > fv && here(o) && o.hh !== p.hh) { fv = p.r[k][0]; f = o; } } if (f) { ST.bump(p, f, 3, 2); n[2] = Math.min(100, n[2] + 15); f.n[2] = Math.min(100, f.n[2] + 5); mom([p.id, f.id], '{0} called {1f} just to talk. They were on the phone an hour.', 'family'); } }
    }
    if (p.rt) { const re = X.rtReg(p); if (re) regularWeek(p, re); }
    // Restless at work: the purpose bar is low, or years in the same job with ambition to spare, and nothing after hours.
    if (p.job && p.job.role !== 'owner' && a < 64 && !(p.g && p.g.length) && (n[3] < 50 || (p.t[TR.amb] > 62 && ST.C.day - p.job.since > 2500)) && chw(0.004)) restless(p, a);
    // Out of work a while: call in a favor from someone who owns a business.
    if (p.st === 'jobless' && p.jl && ST.C.day - p.jl > 60 && p.fv && chw(0.02)) jobFavor(p);
    // Short of money, before it is a crisis: ask family, out loud.
    const j0 = p.job; let tg = null; // (whether the home is tight, worked out at most once a turn unless something changed)
    if (h && h.m[0] === p.id && h.sav < 1500 && (n[1] < 40 || (tg = tight(h))) && chw(0.008)) { askKin(p, h); tg = null; }
    // Adrift: the purpose bar is low, or retired with nothing at all to fill the days. Something to do: a new hobby.
    const have = p.st === 'jobless' || p.st === 'retired' || p.st === 'home' ? hbKeys(p.hb).length : -1;
    if (have >= 0 && (n[3] < 40 || (p.st === 'retired' && !have)) && chw(0.03)) {
      // Nothing a body can no longer do: no hand work with arthritis, no bowling on bad knees or a bad back.
      const stiff = X.hasCond(p, 'arth') || X.hasCond(p, 'hand'), sore = X.hasCond(p, 'knees') || X.hasCond(p, 'back');
      const can = have < 4 ? HK.filter((k) => !p.hb[k] && !(stiff && HANDS[k]) && !(sore && k === 'bowl')) : [];
      if (can.length) { const k = can[Math.floor(rnd() * can.length)]; newHb(p, k); n[3] = Math.min(100, n[3] + 12); mom([p.id], '{0} took up ' + D.HOBBY[k].toLowerCase() + (HANDS[k] ? ' to have something to do with {0h} hands.' : ' to fill the days.'), 'town'); }
    }
    if (n[0] < 40 && p.job && chw(0.02)) {
      // Worn out: it shows at work.
      p.js = Math.max(5, r1((p.js || 30) - 3)); const pl = T.L[p.job.pl], boss = pl.own >= 0 && pl.own !== p.id ? T.P[pl.own] : null;
      if (boss && here(boss)) ST.bump1(boss, p, -3, -2);
      mom([p.id], '{0} nodded off at work again.', 'work', { p: pl.i });
    }
    if (n[4] < 45 && p.job && a >= 57 && chw(0.008)) retireEarly(p, '{0}’s health isn’t what it was. The doctor said to slow down.');
    // Broke, or money going out faster than it comes in with little put by: something that mattered goes to a dealer from Milford.
    // (S20-B, D89: to the pawn shop in Milford with a day to get it back; what a pawn shop won't take goes to the dealer for good.)
    if (h && h.m[0] === p.id && chw(0.006) && (n[1] < 30 || h.why.broke != null || (tg != null && p.job === j0 ? tg : tight(h)))) ST.tightThing(p, h, [h.why.broke].concat(h.m.map((id) => why(P(id), 'jobless')), h.m.map((id) => why(P(id), 'drinking')), [h.why.tight]));
  }

  // ---------- households, each month ----------
  // What it is, what it has been through and who had it before is T.V's (S20-C, D88, sim17.js): this is what a month does to it.
  function truck(h, ad) {
    const T = ST.T, C = ST.C, t = ST.veh(h);
    if (!t) { if (h.sav > 5000 && ch(0.2)) ST.findTruck(h); return; }
    if (ST.inBay(t)) return; // (up on the lift at the garage: S22-C, D80)
    let com = 0; for (let i = 0; i < h.m.length; i++) if (P(h.m[i]).st === 'commute') com++;
    t.mi += ST.milesAMonth(t, com, C.y); // the drive to Milford is what wears one out
    t.c -= (0.5 + rnd()) * (com ? 1.2 : 0.95) * (ST.stCd && h.pl >= 0 && ST.stCd(T.L[h.pl].st) < 30 ? 1.4 : 1); // a bad street wears a truck out (S3-C)
    if (rnd() < (100 - t.c) / 1100) { const cost = 250 + ri(8) * 100; const e = ad && ch(0.4) ? mom([ad.id], '{0}’s {v} broke down on the county road.', 'money', { v: t }) : -1; ST.toBay(t, h, e, 4, cost, 8); }
    t.c = Math.round(t.c * 100) / 100;
    if ((t.c < 12 || (C.y - t.y > 19 && ST.heldFor(t) > 1095)) && h.sav > 7000) { ST.mv('h', h, 'out', null, 5000 + ri(5) * 1000, 'truck'); ST.tradeUp(h, t, ad); }
    else if (ST.medAhead && h.sav < 1.5 * ST.medAhead(h) && ad && ST.medOf(h) > 0 && ch(0.3)) {
      // The doctor bills (S7-B, R41): when what is put by is under one and a half times the bills still to come, the truck goes to pay
      // them ('medbills', citing the diagnosis).
      const ie = ST.medOf(h), x = ST.sellTruck(h, t); x.of = T.ei[ie].w[0];
      const e = ev('medbills', [ad.id], { m: 2, c: [ie], x: x, f: -2 });
      h.m.map(P).forEach((p) => { if (p.st === 'commute') { p.st = 'jobless'; p.jl = C.day; p.why.jobless = e; } });
    } else if (h.sav < -6000 && ad && ch(0.06)) {
      // What sold it: the household going broke, else a job lost or the drink (S1-C: a town without either keeps the truck).
      const cz = [h.why && h.why.broke, h.why && h.why.tight].concat(h.m.map((id) => why(P(id), 'jobless')), h.m.map((id) => why(P(id), 'drinking'))).filter((x) => x != null && x >= 0 && T.ei[x]);
      if (!cz.length) return;
      const e = ev('soldtruck', [ad.id], { m: 2, c: cz.slice(0, 1), x: ST.sellTruck(h, t), f: -2 });
      h.m.map(P).forEach((p) => { if (p.st === 'commute') { p.st = 'jobless'; p.jl = C.day; p.why.jobless = e; } });
    }
  }
  function house(h, ad, book) {
    const T = ST.T, pl = T.L[h.pl]; if (!pl || (pl.k !== 'home' && pl.k !== 'farm')) return;
    const house1 = pl.k === 'home';
    if (pl.cd == null) ST.kset(pl, 'cd').cd = 60 + ri(40);
    // (S3 review, R50: a house over 50 years old wears a third faster; a rented one wears faster than before, so a
    // landlord who puts repairs off shows.)
    // (S15-A, D81: a house in town wears by its parts, ST.houseMonth, sim17.js; what is left here is a farmhouse.)
    if (!house1) ST.kset(pl, 'cd').cd = r1(Math.max(0, pl.cd - (h.own ? 0.22 + rnd() * 0.2 : 0.18) * (pl.b && ST.C.day - pl.b > 18262 ? 1.3 : 1)));
    // An owner over 72 with nobody handy at home, or one drinking hard, puts the repairs off (S3 review, R50): only once
    // the house is under 30, and then seldom; an old owner without much put by (under 20,000) waits on family or a
    // neighbour.
    const slow = !!(ad && h.own && ((age(ad) > 72 && !h.m.some((id) => P(id).hb && P(id).hb.wood > 40)) || ad.drink >= 2));
    if (h.own && pl.k === 'home') { const tx = X.value(pl) * 0.0165 * T.bud.rate / 12; ST.mv('h', h, 't', null, tx, 'proptax'); if (book) book.tax += tx; }
    // A rented house pays its tax too, from whoever owns it (S3-B, R48): the landlord, or the bank (from its tally).
    else if (!h.own && pl.k === 'home' && ST.lordHH) { const tx = X.value(pl) * 0.0165 * T.bud.rate / 12, lh = ST.lordHH(pl, h); if (lh) ST.mv('h', lh, 't', null, tx, 'proptax'); else { ST.mv('in', null, 't', null, tx, 'proptax'); ST.bankIn(-tx); } if (book) book.tax += tx; }
    if (house1) { ST.houseMonth(h, pl, ad); if (h.own && ad && pl.cd < 15 && age(ad) > 75) ST.rundown(h, pl, ad); return; } // (S3-C, R50: the last)
    // (A family with under 15,000 put by lets it go to 35 before spending on it.)
    if (h.own && pl.cd < (slow ? 30 : h.sav < 15000 ? 35 : 55) && h.sav > (slow && age(ad) > 72 ? 20000 : 7000) && ch(slow ? 0.03 : 0.08)) {
      const handy = h.m.some((id) => P(id).hb && P(id).hb.wood > 55), cost = Math.round((2500 + ri(4) * 500) * (handy ? 0.55 : 1)), hw = find('hardware');
      ST.mv('h', h, 'out', null, cost, 'repairs'); if (hw) { ST.mv('in', null, 'b', hw, cost * 0.45, 'repairs'); ST.kset(hw.biz, 'rin').rin = (hw.biz.rin || 0) + Math.round(cost * 0.45); X.shopIn(hw, cost * 0.45); } else T.leak += cost * 0.45; ST.kset(pl, 'cd').cd = Math.min(100, pl.cd + 30);
      if (ad && ch(0.5)) mom([ad.id], pick(['{0} put a new roof on the house.', '{0} rebuilt the front porch' + (handy ? ' with {0h} own two hands.' : '.'), '{0} had the house painted. It was time.']), 'money', { p: pl.i });
    } else if (pl.cd < 30 && ad && ad.fv && ch(0.05)) {
      const o = owedBy(ad, (x) => x.hh !== h.i && x.hb && (x.hb.wood > 40 || x.hb.engine > 40) && age(x) < 70);
      if (o) { ST.kset(pl, 'cd').cd = Math.min(100, pl.cd + 25); X.callIn(ad, o, 'came over with a ladder and fixed the roof', []); }
    } else if (pl.cd < 22 && ad && ch(0.05)) { h.ten = clamp(h.ten + 6, 0, 100); mom([ad.id], '{0} put a bucket under the leak in the kitchen again.', 'money', { s: 1 }); }
  }
  function loans(h, ad) {
    const T = ST.T, C = ST.C;
    if (!ad || h.sav >= -2500 || T.D.some((d) => !d.paid && !d.bad && d.bh === h.i)) return;
    let best = null, bv = 40;
    for (const k in ad.r) { const q = P(+k); if (!here(q) || q.hh === h.i || age(q) < 21) continue; const qh = HH(q); if (!qh || qh.sav < 6000 || q.t[TR.kind] < 48) continue; const tr = q.r[ad.id] ? q.r[ad.id][1] : 0; if (tr < -20) continue; const v = ST.aff(q, ad) + tr / 2 + X.owes(q, ad) * 25 + (ST.kin(q, ad) ? 15 : 0); if (v > bv) { bv = v; best = q; } }
    if (!best) return;
    const amt = 1500 + ri(4) * 500; ST.mv('h', HH(best), 'h', h, amt, 'loan');
    // The lender owed the borrower a favor: called in, out loud, and now used up.
    const ci = ad.fv && ad.fv[best.id] ? X.callIn(ad, best, 'lent ' + him(ad), [h.why.broke], amt) : -1;
    const e = ev('loan', [best.id, ad.id], { m: 2, x: { amt: amt, s: 1 }, c: [ci, h.why.broke] });
    T.D.push({ i: T.D.length, a: best.id, b: ad.id, bh: h.i, amt: amt, d: C.day, ev: e, paid: 0, bad: 0 });
    X.promise('pay', ad, best, e, C.day + 1100, { amt: amt });
    ST.bump(ad, best, 8, 8);
  }
  function ledger() {
    const T = ST.T, C = ST.C;
    T.D.forEach((d) => {
      if (d.paid || d.bad || d.hs != null) return; // (a shop bought on a handshake is paid off month by month: S19-C, sim16.js)
      const a = P(d.a), b = P(d.b), w = T.W.find((x) => x.k === 'pay' && x.ev === d.ev);
      if (!here(a) || !here(b)) { d.bad = 1; if (w) X.resolve(w, false, -1, true); return; }
      const bh = HH(b), ah = HH(a);
      if (bh && bh.sav > 3000) { if (ah) ST.mv('h', bh, 'h', ah, d.amt, 'repaid'); else ST.mv('h', bh, 'out', null, d.amt, 'repaid'); d.paid = C.day; ev('repaid', [b.id, a.id], { m: 1, c: [d.ev], x: { amt: d.amt }, f: 2 }); ST.bump(a, b, 12, 15); if (w) X.resolve(w, true); }
      else if (C.day - d.d > 1100) { d.bad = 1; const e = ev('unpaid', [a.id, b.id], { m: 2, c: [d.ev], x: { amt: d.amt }, f: -2 }); ST.bump(a, b, -28, -35); a.why['grudge' + b.id] = e; if (w) { w.st = 2; w.rd = C.day; w.bev = e; } }
    });
  }

  // ---------- circles, clubs and teams ----------
  X.group = (k) => ST.T.G.find((g) => g.k === k && !g.gone);
  function gplace(g) { const T = ST.T, d = D.GROUPS[g.k]; if (d.home) { const l = P(g.lead); return l && HH(l) ? HH(l).pl : -1; } for (let i = 0; i < d.pl.length; i++) { const l = find(d.pl[i]); if (l) return l.i; } return -1; }
  X.gplace = gplace;
  // Every join, drop and end of a circle clears the slot index (who is usually where, sim5.js).
  const slotGone = () => { const K = ST.K(ST.T); K.slot = null; K.dbv = null; };
  const joinG = (g, p) => { if (g.m.indexOf(p.id) >= 0) return; slotGone(); g.m.push(p.id); (p.g = p.g || []).push(g.i); if (g.k === 'vfd') (g.jd = g.jd || {})[p.id] = ST.C.day; };
  X.joinG = (g, p) => { const was = g.m.indexOf(p.id) >= 0; joinG(g, p); if (!was && D.GROUPS[g.k].priv && X.aaJoin) X.aaJoin(g, p); };
  const leaveG = (g, p) => { slotGone(); g.m = g.m.filter((x) => x !== p.id); if (p.g) p.g = p.g.filter((x) => x !== g.i); if (g.jd) delete g.jd[p.id]; if (g.sk) { delete g.sk[p.id]; if (!Object.keys(g.sk).length) delete g.sk; } };
  function groups() {
    const T = ST.T, C = ST.C, live = T.live.map(P);
    Object.keys(D.GROUPS).forEach((k) => {
      const d = D.GROUPS[k]; let g = X.group(k);
      if (g) {
        g.m.slice().map(P).forEach((p) => {
          if (!here(p) || (k === 'league' && age(p) >= 12.6)) { leaveG(g, p); return; }
          // Bodies give out: firefighters hang up the helmet, bad knees and bad backs end the bowling, stiff hands end the quilting.
          const out = d.fit && !d.fit(p, age(p));
          if (out && (k !== 'vfd' || age(p) >= 64 || ch(0.25))) { if (k === 'vfd') { retire(g, p); return; } leaveG(g, p); mom([p.id], '{0} stopped going to ' + d.n + '. ' + (X.hasCond(p, 'arth') && k === 'quilt' ? 'The hands won’t do it anymore.' : X.hasCond(p, 'knees') ? 'The knees won’t take it anymore.' : 'The back won’t take it anymore.'), 'loss'); }
        });
        if (!here(P(g.lead)) || (k !== 'league' && g.m.indexOf(g.lead) < 0)) {
          const pool = k === 'league' ? live.filter((p) => age(p) > 25 && p.kids.some((id) => g.m.indexOf(id) >= 0)) : g.m.map(P);
          if (pool.length) { g.lead = pool.sort((x, y) => y.rep + y.t[TR.soc] / 2 - x.rep - x.t[TR.soc] / 2)[0].id; if (k === 'vfd' || k === 'choir' || k === 'league') ev('grouplead', [g.lead], { m: 1, x: { g: g.i } }); }
        }
        if (g.m.length < (d.min || 3)) { g.thin = (g.thin || 0) + 1; if (g.thin > 8) { g.gone = C.day; slotGone(); g.m.slice().map(P).forEach((p) => leaveG(g, p)); ev('groupend', [], { m: 2, x: { g: g.i, n: d.n, yrs: Math.round((C.day - g.since) / 365) } }); return; } } else g.thin = 0;
        if (gplace(g) < 0 && !d.home) return;
        if (g.m.length < d.max && ch(0.3)) {
          const cands = live.filter((p) => g.m.indexOf(p.id) < 0 && d.ok(p, age(p)) && !(p.low) && p.rep > -25);
          if (cands.length) { const lead = P(g.lead), c = ranked(cands, (x) => (lead ? ST.aff(lead, x) : 0), 28)[0]; if (!lead || ST.aff(lead, c) > -20) { joinG(g, c); if (d.priv) X.aaJoin(g, c); else if (k === 'vfd') { if (!torch(g, c)) ST.vfdJoin(g, c); } else if (k !== 'league' && ch(0.4)) mom([c.id], '{0} started turning up at ' + d.n + '.', 'town'); } } // (a private circle, the Tuesday meeting, S7-A: no public moment; sim10.js)
        }
        // Someone is quietly no longer invited.
        if (k !== 'league' && k !== 'vfd' && !d.priv && ch(0.1)) {
          const lead = P(g.lead), out = g.m.map(P).filter((p) => p !== lead && (p.rep < -25 || (lead && lead.r[p.id] && (lead.r[p.id][4] || lead.r[p.id][0] < -45))))[0];
          if (out) { leaveG(g, out); const e = ev('dropped', lead ? [out.id, lead.id] : [out.id], { m: 2, x: { g: g.i, n: d.n }, c: [lead && lead.r[out.id] ? lead.r[out.id][4] : -1, why(out, 'theft'), why(out, 'dui')], f: -2 }); out.n[2] = Math.max(0, out.n[2] - 25); if (lead) { ST.bump1(out, lead, -20, -15); out.why['grudge' + lead.id] = e; } }
        }
      } else if (ch(0.25)) {
        if (!d.home && !d.pl.some((x) => find(x))) return;
        const cands = live.filter((p) => d.ok(p, age(p)) && p.rep > -15); if (cands.length < (d.min || 4)) return;
        const core = ranked(cands, () => 0, 1).slice(0, Math.max(d.min || 4, 5));
        const leadPool = k === 'league' ? live.filter((p) => age(p) > 25 && p.kids.some((id) => core.some((c) => c.id === id))) : core;
        if (!leadPool.length) return;
        const lead = leadPool.sort((x, y) => y.rep + y.t[TR.soc] / 2 - x.rep - x.t[TR.soc] / 2)[0];
        g = { i: T.G.length, k: k, m: [], lead: lead.id, since: C.day, gone: 0 }; T.G.push(g); slotGone();
        core.forEach((p) => joinG(g, p));
        // The Tuesday meeting starts with nobody named (its members are private), and each of its first members joins as
        // anyone does later (sim10.js: who sponsors whom).
        g.ev = ev('groupnew', d.priv ? [] : [lead.id], { m: 2, x: { g: g.i, n: d.n, k: k }, f: 1 });
        if (d.priv) core.forEach((p) => X.aaJoin(g, p));
      }
    });
  }
  // The fire department passes the torch: an old hand gets a send-off at the hall, and within a couple of years a young
  // volunteer is handed the helmet. Each spring the department cooks a pancake breakfast for the town, which pays for gear.
  function retire(g, p) {
    const C = ST.C, yrs = Math.max(1, Math.round((C.day - ((g.jd && g.jd[p.id]) || g.since)) / 365));
    leaveG(g, p);
    const e = ev('vfdretire', p.id === g.lead || !here(P(g.lead)) ? [p.id] : [p.id, g.lead], { m: 2, p: gplace(g), h: 19, x: { g: g.i, yrs: yrs }, c: [g.ev, ST.remembers(p, 'saved')], f: 1 });
    if (yrs >= 4) g.ret = { id: p.id, ev: e, d: C.day, yrs: yrs };
  }
  function torch(g, c) {
    const C = ST.C, r = g.ret; if (!r) return false;
    if (C.day - r.d > 730 || !here(P(r.id)) || !ST.T.ei[r.ev]) { g.ret = null; return false; }
    if (age(c) >= 36) return false;
    const o = P(r.id); g.ret = null;
    ev('torch', [o.id, c.id], { m: 2, p: gplace(g), h: 19, x: { g: g.i, yrs: r.yrs }, c: [r.ev], f: 2 });
    ST.bump(o, c, 12, 10); ST.bump(c, o, 12, 10);
    return true;
  }
  function pancakes() {
    const T = ST.T, C = ST.C, g = X.group('vfd'); if (!g || C.day - g.since < 1460 || g.m.length < 6) return;
    const pl = gplace(g); if (pl < 0) return;
    const t = T.trad.find((x) => x.n === 'Pancake Breakfast'), cook = here(P(g.lead)) ? P(g.lead) : P(g.m[0]);
    g.pan = (g.pan || 0) + 1;
    const amt = Math.round(T.live.length * (3 + rnd() * 3) / 10) * 10;
    const e = ev('pancake', cook ? [cook.id] : [], { m: t ? 1 : 2, p: pl, h: 8, x: { g: g.i, n: g.pan, amt: amt }, c: [t ? t.ev : g.ev], f: 1 });
    if (!t) T.trad.push({ n: 'Pancake Breakfast', m: C.m, d: C.d, since: C.y, ev: e, own: 1 });
    T.live.forEach((id) => { const p = T.P[id]; p.n[2] = Math.min(100, p.n[2] + 4); });
  }
  X.meets = (g, c, hour) => { const d = D.GROUPS[g.k]; return d.dow.indexOf(c.dow) >= 0 && (!d.mo || d.mo.indexOf(c.m) >= 0) && (!d.first || c.d <= 7) && (hour == null || (hour >= d.hr && hour < d.hr + 2)); };
  function meetings() {
    // (Which kinds of circle meet today is worked out once a day.)
    const T = ST.T, C = ST.C, on = {}, shut = ST.lockOn(); for (const k in D.GROUPS) if (X.meets({ k: k }, C) && !(ST.coarse && C.dow !== D.GROUPS[k].dow[0])) on[k] = 1;
    T.G.forEach((g) => {
      if (g.gone || !on[g.k] || (shut && g.k !== 'vfd' && g.k !== 'aa')) return; // (2020: nobody meets, S10-C, R73)
      // Rained out, snowed out or too hot (S4-A): a circle that meets in the park does not meet; on a day the town is
      // snowed shut nobody meets anywhere but at home.
      if (ST.wxOn) { const wc = ST.wxOn(C.day); if ((ST.WXBAD[wc] && (D.GROUPS[g.k].pl || []).indexOf('park') >= 0) || (ST.shutOn(C.day) && !D.GROUPS[g.k].home)) return; }
      // Someone away misses it, and so, half the time, does someone in a low mood (S2-A, R10): after three missed
      // meetings in a row they are not counted on any more (g.sk, the misses in a row).
      const ms = [], skip = [];
      for (let i = 0; i < g.m.length; i++) { const p = P(g.m[i]); if (!here(p) || p.out || (p.cg !== null && ST.abed(p, C.day)) || (ST.homeBound && ST.homeBound(p, C.day))) continue; if (p.md < -40 && rnd() < 0.5) { skip.push(p); continue; } ms.push(p); if (g.sk && g.sk[p.id]) delete g.sk[p.id]; }
      for (let i = 0; i < skip.length; i++) {
        const p = skip[i], n = (g.sk || (g.sk = {}))[p.id] = (g.sk[p.id] || 0) + 1;
        if (n >= 3 && p.id !== g.lead) { leaveG(g, p); mom([p.id], '{0} stopped turning up at ' + D.GROUPS[g.k].n + '.', 'loss'); }
      }
      if (ms.length < 2) return;
      ST.pass.r = -1;
      for (let i = 0; i < 3; i++) { const a = pick(ms), b = pick(ms); if (a !== b) { ST.bump(a, b, 1.5 + rnd() * 2, 1); if (g.k !== 'vfd' && g.k !== 'league' && ST.gossip && rnd() < a.t[TR.nosy] / 130 && !(b.hc && b.hc.length && X.hasCond(b, 'ears') && ch(0.5))) ST.gossipAt(a, b, gplace(g), D.GROUPS[g.k].hr, g.m); } } // the deaf miss half of it
      if (!ST.coarse) X.talkMeet(g, ms); // one record for the table (S12-A, D25)
      ms.forEach((p) => { p.n[2] = Math.min(100, p.n[2] + 7); });
      if (g.k === 'league') {
        const s = ST.kset(T, 'll').ll = T.ll && T.ll.y === C.y ? T.ll : { y: C.y, w: 0, l: 0 };
        const win = ms.reduce((a, p) => a + p.t[TR.amb], 0) / ms.length + ms.length * 2 + rnd() * 50 > 90; if (win) s.w++; else s.l++;
        const coach = P(g.lead), par = T.live.map(P).filter((p) => p !== coach && p.t[TR.temper] > 62 && p.kids.some((id) => g.m.indexOf(id) >= 0));
        if (coach && par.length && ch(0.12)) { const q = pick(par); ev('argue', [q.id, coach.id], { m: 1, p: gplace(g), h: 11, x: { t: 'playing time' } }); ST.bump(q, coach, -9, -4); }
        if (C.m === 6 && C.d > 24) ev('llseason', coach ? [coach.id] : [], { m: 1, x: { w: s.w, l: s.l } });
      }
      if (g.k === 'choir' && C.m === 11 && C.d > 17 && C.d < 25) ev('cantata', g.lead >= 0 && P(g.lead) && !P(g.lead).d ? [g.lead] : [], { m: 1, p: gplace(g), h: 18, x: { n: ms.length } });
    });
  }
  // Does the fire department get there in time?
  X.fireCall = (l, e) => {
    const g = X.group('vfd'); if (!g || g.m.length < 6) return false;
    // (S15-A, D95: only the ones who came count, and how long the first truck took, x.t from ST.fireBell; before, everyone on the roll.)
    const all = g.m.map(P).filter(here), fe = ST.T.ei[e], ids = ST.fireCame(l, fe), ms = ids.length ? ids.map(P) : all;
    if (!ch(ST.fireOdds(fe, Math.min(0.06, (g.pan || 0) * 0.006)))) return false;
    const hero = pick(ms); hero.rep = clamp(hero.rep + 8, -100, 100);
    ev('saved', g.lead !== hero.id && g.lead >= 0 && P(g.lead) && !P(g.lead).d ? [hero.id, g.lead] : [hero.id], { m: 2, c: [e], p: l.i, x: { n: ms.length }, f: 2 });
    (l.k === 'home' ? l.hh.map((i) => ST.T.H[i]) : []).forEach((h) => { ST.mv('h', h, 'out', null, ST.burned(e, 1500), 'disaster'); h.m.map(P).forEach((p) => { ms.forEach((m) => { if (m !== p) ST.bump1(p, m, 6, 6); }); }); });
    if (l.biz && l.biz.cash != null) { const n = ST.burned(e, 3000); ST.mv('b', l, 'out', null, n, 'disaster'); X.dbAdd(l, 'o', n); }
    return true;
  };

  // ---------- the real economy ----------
  const SPEND = { grocery: 300, diner: 45, pizza: 25, cafe: 18, bakery: 18, hardware: 45, garage: 40, salon: 22, pharmacy: 30, alley: 14, florist: 8, thrift: 12, feed: 10, groomer: 8, vet: 14 };
  const OUT = { grocery: 0.22, diner: 0.35, bar: 0.25, hardware: 0.35, garage: 0.45, bakery: 0.3, salon: 0.22, alley: 0.4, pizza: 0.3, florist: 0.5, thrift: 0.4, cafe: 0.3, feed: 0.75, pharmacy: 0.35, motel: 0.92, dollar: 0.3, trades: 0.5, groomer: 0.3, vet: 0.45 };
  const DOLLAR = { grocery: 1, hardware: 1, pharmacy: 1, thrift: 1 };
  // Each household's money goes to the shops that exist. What has no shop here goes to Milford.
  X.spend = () => {
    const T = ST.T, shops = {}; let hhs = 0, drink = 0, nh = 0, table = 0;
    T.H.forEach((h) => { if (h.gone || !h.m.length) return; const f = (h.sav < -2500 ? 0.6 : h.sav < 0 ? 0.8 : h.sav > 3000 ? 1.1 : 1) * (0.55 + h.m.length * 0.17); hhs += f; table += f * ST.tableX(h); nh++; h.m.forEach((id) => { const p = T.P[id]; if (p.drink >= 2) drink += 1.6; else if (p.drink === 1) drink += 0.5; }); });
    T.L.forEach((l) => { if (l.biz && !l.biz.pub && !l.biz.closed) (shops[l.k] = shops[l.k] || []).push(l); });
    const spent = {}, at = ST.storeShares(T), bo = X.boycott ? X.boycott(T, nh) : null; let leak = 0;
    // Families who signed the Shop Local pledge mostly keep away from the Dollar Barn.
    const L = T.local, pledged = L && shops.dollar ? Math.min(1, L.hh.filter((i) => T.H[i] && !T.H[i].gone).length / Math.max(1, nh)) : 0;
    const share = (k, level) => {
      const list = (shops[k] || []).slice(), dl = DOLLAR[k] && shops.dollar ? shops.dollar[0] : null;
      if (!list.length) { leak += level * (SPEND[k] || 60) * 85; return; }
      const wt = (l) => Math.max(0.2, (l.biz.q || 50) / 50) * Math.pow(100 / (l.biz.pr || 100), 2) * (l.own >= 0 ? 0.9 + P(l.own).rep / 400 : 1);
      let tot = dl ? 1.15 * (1 - 0.6 * pledged) : 0; list.forEach((l) => { tot += wt(l); });
      const n = list.length + (dl ? 1 : 0), cap = (1 - Math.pow(0.45, n)) / 0.55;
      if (at && ST.SHOPK[k]) { leak += ST.shareOf(T, k, at[k], list, level * cap, spent) * (SPEND[k] || 60) * 85; return; } // (each home at the store it picked, S19-A, D73)
      list.forEach((l) => { spent[l.i] = level * cap * wt(l) / tot; });
      // No Hollis shops at a Dorsey shop (S7-C, R35): the other name's homes spend 0.6 there; the rest goes to Milford.
      if (bo) list.forEach((l) => { const f = bo[l.i]; if (f) { const v = spent[l.i] * 0.4 * f; spent[l.i] -= v; leak += v * (SPEND[k] || 60) * 85; } });
    };
    // How well-off the average household is, nudged by how big the town is.
    const level = (hhs / Math.max(1, nh)) * clamp(Math.sqrt(nh / 95), 0.8, 1.12);
    Object.keys(SPEND).forEach((k) => share(k, k === 'grocery' && hhs ? level * table / hhs : level)); // (what is on the table: S21-A, D86)
    share('bar', clamp(drink / Math.max(1, nh) * 5.2, 0.88, 1.4) * level); /* (0.5 until S23-A: with a few drinkers short a bar never had a year's living in it. One closed every year for decades and the next man opened it the same week; a bar takes a plan to open now, and the town would have none.) */ share('motel', 1);
    leak += ST.awayTrade(T, spent, SPEND, level); // the supercenter in Milford and the parcels in the mail (S10-B, R55)
    T.spent = spent; T.leak = Math.round(leak); ST.kset(T, 'hhs').hhs = hhs; ST.usualTight(); // (regulars in the red, S14-C, sim16.js)
  };
  // The Dollar Barn opens and a Shop Local side forms around the shops it hurts: their owners and the families who
  // don't want a chain on Main St. Each family that signs the pledge keeps most of its shopping away from the chain.
  X.shopLocal = (evId, DS) => {
    const T = ST.T, ad = T.live.map(P).filter((p) => age(p) >= 18), hurt = (p) => p.job && p.job.role === 'owner' && DS.indexOf(T.L[p.job.pl].k) >= 0;
    const sign = ad.filter((p) => hurt(p) || ST.stance(p, 'dollar') < -20);
    const lead = ranked(sign.filter((p) => p.rep > -10), (p) => (hurt(p) ? 40 : 0) + p.t[TR.trad] / 2 + p.rep / 3, 20)[0];
    if (!lead || sign.length < 4) return;
    const hh = []; sign.forEach((p) => { if (hh.indexOf(p.hh) < 0) hh.push(p.hh); });
    ST.kset(T, 'local').local = { ev: ev('shoplocal', [lead.id], { m: 3, c: [evId], x: { n: hh.length }, f: 1 }), lead: lead.id, hh: hh, d: ST.C.day };
  };
  // The pledge wears off a little each year.
  function pledge() {
    const T = ST.T, L = T.local; if (!L) return;
    L.hh = L.hh.filter((i) => T.H[i] && !T.H[i].gone && T.H[i].m.length && !ch(0.12));
    if (!L.hh.length) ST.kset(T, 'local').local = null;
  }
  // How much of its normal trade a shop is doing this month (1 = normal), from local custom and from outside.
  X.trade = (pl) => {
    const T = ST.T, o = OUT[pl.k] != null ? OUT[pl.k] : 0.3, loc = T.spent && T.spent[pl.i] != null ? T.spent[pl.i] : 1;
    // (A place opened since the bypass was built counts on the town and not on the highway: before, whoever took on the bar or the
    // diner after it was gone within the year, and the next one too, up to eleven closings in ten years. S22 PREP.)
    const by = T.flags.bypassOpen, late = by && pl.biz.open && T.ei[by] && pl.biz.open > T.ei[by].d;
    const traffic = (by && ['diner', 'garage', 'motel', 'cafe', 'bar'].indexOf(pl.k) >= 0 ? (pl.k === 'motel' ? (late ? 1.05 : 0.92) : late ? 0.8 : 0.55) : pl.k === 'motel' ? 1.08 : 1) * (T.N && T.N.plant ? 1 : 0.93) * (pl.k === 'diner' || pl.k === 'bar' ? 1 - 0.055 * ST.WY(ST.C.y).smart : 1); // (the smartphone years: more evenings at home, S10-B, R69)
    return (o * T.econ.x * traffic + (1 - o) * loc) * (pl.biz.pr || 100) / 100 * (T.flags.lock ? ST.lockTrade(T, pl) : 1);
  };
  // (S14-B, D64: an ordinary month's prices settle a little above or below 100 by how ambitious the owner is.)
  function prices() {
    const T = ST.T, n = {}, W = T.war;
    T.L.forEach((l) => { if (l.biz && !l.biz.pub && !l.biz.closed) n[l.k] = (n[l.k] || 0) + 1; });
    T.L.forEach((l) => { const b = l.biz; if (!b || b.pub || b.closed || l.k === 'mill' || l.k === 'farm') return; if (b.pr == null) ST.kset(b, 'pr').pr = 100; const alone = n[l.k] === 1 && !(DOLLAR[l.k] && n.dollar), fresh = b.open && ST.C.day - b.open < 270, war = W && (W.a === l.i || W.b === l.i); ST.kset(b, 'pr').pr = clamp(b.pr + ((war ? 87 : b.red >= 3 ? (alone ? 110 : 93) : fresh ? 90 : 100 + (l.own >= 0 ? (P(l.own).t[TR.amb] - 50) / 10 : 0)) - b.pr) * (fresh || war ? 0.3 : 0.1) + (rnd() - 0.5), 84, 118); });
  }
  // ---------- price wars ----------
  // When a shop has the town to itself and is doing well, someone may open a second one across the street. Both cut
  // prices, customers drift to whoever is cheaper or better, and usually one of them closes. Not more than once in a dozen years.
  const WAR = ['hardware', 'grocery', 'diner', 'garage', 'pizza', 'bakery', 'cafe', 'pharmacy'];
  const shopOwner = (l) => (l && l.own >= 0 && here(P(l.own)) ? P(l.own) : null);
  const lastAt = (k, pl) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) if (E[i].k === k && E[i].p === pl) return E[i].i; return -1; };
  function priceWar() {
    const T = ST.T, C = ST.C, W = T.war;
    if (W) {
      const a = T.L[W.a], b = T.L[W.b]; let aOut = !a.biz || a.biz.closed || a.k !== W.k, bOut = !b.biz || b.biz.closed || b.k !== W.k;
      if (aOut || bOut || C.day - W.d > 365 * 6) {
        // Six years and neither gave in: the one with less in the till sells out (S1.2-C, the law p-one-kind: Main St
        // never keeps two of a kind once the war is over).
        if (!aOut && !bOut) { const weak = a.biz.cash < b.biz.cash ? a : b; ST.closeBiz(weak, [W.ev], 'sold'); if (weak === a) aOut = true; else bOut = true; }
        const loser = aOut ? a : bOut ? b : null, win = loser === a ? b : loser === b ? a : null, wo = win && !(win.biz.closed) ? shopOwner(win) : null;
        ST.kset(T, 'war').war = null; ST.kset(T, 'warY').warY = C.y;
        if (aOut && bOut) return;
        ev('warover', wo ? [wo.id] : [], { m: 3, p: win && !win.biz.closed ? win.i : a.i, c: [W.ev, loser ? lastAt('closed', loser.i) : -1], x: { k: W.k, mo: Math.round((C.day - W.d) / 30), lost: loser ? loser.was[loser.was.length - 1] || 'the other one' : '', truce: loser ? 0 : 1 }, f: 1 });
        return;
      }
      // Customers drift: somebody changes stores over the price of something small, and the other owner notices.
      if (!ST.coarse && ch(0.2)) {
        const cheap = a.biz.pr <= b.biz.pr ? a : b, dear = cheap === a ? b : a, so = shopOwner(dear), who = T.live.map(P).filter((p) => age(p) > 25 && p.job && p.job.role !== 'owner' && HH(p) && HH(p).sav < 20000);
        if (so && who.length) { const q = pick(who); mom([q.id, so.id], '{0} started going to ' + cheap.n + ' to save a little on ' + pick(WARWHAT[W.k] || ['the small things']) + '. {1f} noticed.', 'money', { p: dear.i }); }
      }
      if (!W.told && C.day - W.d > 90) {
        W.told = 1; const oa = shopOwner(a), ob = shopOwner(b);
        ev('pricewar', [oa, ob].filter((x) => x).map((x) => x.id), { m: 2, p: a.i, c: [W.ev], x: { k: W.k, a: a.n, b: b.n, pct: Math.round(100 - (a.biz.pr + b.biz.pr) / 2) } });
      }
      return;
    }
    if ((T.warY && C.y - T.warY < 12) || C.y < T.founded + 15 || T.econ.x < 0.93 || T.live.length < 210 || !ch(0.05)) return;
    const n = {}; T.L.forEach((l) => { if (l.biz && !l.biz.pub && !l.biz.closed) n[l.k] = (n[l.k] || 0) + 1; });
    const good = T.L.filter((l) => WAR.indexOf(l.k) >= 0 && n[l.k] === 1 && l.biz && !l.biz.closed && !l.biz.pub && l.biz.cash > 9000 && l.biz.red <= 1 && C.day - l.biz.open > 1800 && shopOwner(l));
    if (!good.length) return;
    const old = good[ri(good.length)], oo = shopOwner(old);
    const lot = T.L.find((l) => l.z === 'main' && l.biz && l.biz.closed && !l.biz.pub && !l.hh.length && l.k !== 'mill') || ST.emptyLot('main'); if (!lot) return;
    const cands = T.live.map(P).filter((p) => { const a = age(p), h = HH(p); return a >= 25 && a < 56 && p !== oo && !(p.job && p.job.role === 'owner') && p.t[TR.amb] > 55 && h && h.sav > 15000 && !ST.kin(p, oo); });
    if (!cands.length) return;
    const p = ranked(cands, (x) => (x.job && x.job.pl === old.i ? 30 : 0) + (x.last && x.last.pl === old.i ? 25 : 0) + (ST.aff(x, oo) < -25 ? 20 : 0) + x.t[TR.amb] / 3, 25)[0], h = HH(p);
    const cause = [p.why['grudge' + oo.id], p.job && p.job.pl === old.i ? p.why.job : -1, why(p, 'jobless'), old.biz.ev];
    // At the least, the old shop's own good run is why: the last thing that happened there.
    if (!cause.some((x) => x != null && x > 0 && ST.T.ei[x])) { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) if (E[i].p === old.i && E[i].m >= 2) { cause.push(E[i].i); break; } }
    // Nothing on record at the old shop: the good times are why (the last recovery), or the town itself.
    if (!cause.some((x) => x != null && x > 0 && ST.T.ei[x])) { const E = ST.T.E; let r = -1; for (let i = E.length - 1; i >= 0 && r < 0; i--) if (E[i].k === 'recovery') r = E[i].i; cause.push(r > 0 ? r : T.foundEv); }
    const put = Math.round(Math.min(22000, h.sav * 0.6)); ST.mv('h', h, 'out', null, put, 'newshop');
    const was = lot.biz && lot.biz.closed ? lot.n || '' : '';
    ST.openBiz(lot, old.k, p, put); ST.kset(lot.biz, 'pr').pr = 92;
    const e = ev('rivalopen', [p.id, oo.id], { m: 3, p: lot.i, c: cause, x: { k: old.k, old: old.n, was: was }, f: 2 });
    ST.kset(lot.biz, 'ev').ev = e; p.why.biz = e; p.n[3] = 90;
    ST.bump1(oo, p, -15, -12);
    ST.kset(T, 'war').war = { k: old.k, a: old.i, b: lot.i, d: C.day, ev: e };
  }
  const WARWHAT = { hardware: ['nails', 'paint', 'a box of screws', 'furnace filters'], grocery: ['milk', 'coffee', 'ground beef', 'eggs'], diner: ['the breakfast special', 'coffee refills', 'the pie'], garage: ['oil changes', 'tires', 'a brake job'], pizza: ['a large pepperoni', 'Friday night pizza'], bakery: ['bread', 'a dozen donuts'], cafe: ['a cup of coffee', 'the morning coffee'], pharmacy: ['aspirin', 'the prescriptions'] };

  // ---------- farms that come back ----------
  // A family still living on its closed farm can put it back into crops in a good year, or, when money is tight or
  // they are too old to work it, sell the fields to a farm that is still running and keep the house.
  // (S5-D, Y11: farms back and sold, and a wrong conviction confessed, on the town's own day of the year, sim8.js.)
  X.farms = function farms() {
    const T = ST.T, C = ST.C;
    // With no farm left running the ground goes begging: whoever wants it needs less put by, and it isn't left idle long
    // (S12-S13 prep: a town in twenty had lost every farm).
    T.L.forEach((l) => { if (l.k === 'farm' && l.biz && l.biz.closed) ST.farmLetGo(l); }); // (an older town may hold fields sold to a farm long gone)
    let none = !T.L.some((l) => l.k === 'farm' && l.biz && !l.biz.closed);
    T.L.forEach((l) => {
      if (l.k !== 'farm' || !l.biz || !l.biz.closed || l.sold || !l.hh.length || C.day - l.biz.closed < 365) return;
      const h = T.H[l.hh[0]]; if (!h || h.gone || !h.m.length) return;
      const ad = ST.adults(h), shut = lastAt('closed', l.i), yrs = Math.max(1, Math.round((C.day - l.biz.closed) / 365));
      const fit = ad.filter((p) => age(p) >= 22 && age(p) < 58 && !(p.job && p.job.role === 'owner') && !p.jail && (p.t[TR.amb] > 45 || l.was.some((n) => n.indexOf(p.ln) === 0)) && (!p.job || D.WAGE[p.job.role] < 2600 || p.st === 'jobless'));
      if (fit.length && h.sav > (none ? 3000 : 6000) && T.econ.x > (none ? 0.9 : 0.97) && ST.dryY(T) !== C.y && !T.econ.rec && ch(none ? 0.5 : 0.22)) {
        const p = ranked(fit, (x) => x.t[TR.amb] + (x.st === 'jobless' ? 20 : 0), 15)[0], put = Math.round(Math.min(12000, h.sav * 0.5)); ST.mv('h', h, 'out', null, put, 'newshop');
        const was = l.n; ST.openBiz(l, 'farm', p, put); h.own = 1;
        ev('farmback', [p.id], { m: 3, p: l.i, c: [shut, why(p, 'jobless')], x: { yrs: yrs, was: was }, f: 2 });
        none = false; return;
      }
      // Nobody in the farmhouse will: someone in town who was raised on a farm, worked one or cares for the old ways rents the ground.
      if (none && T.econ.x > 0.9 && ST.dryY(T) !== C.y && !T.econ.rec) {
        const c = T.live.map(P).filter((q) => q.hh !== h.i && age(q) >= 22 && age(q) < 58 && !(q.job && q.job.role === 'owner') && !q.jail && !q.ill && HH(q) && HH(q).sav > 6000 && (!q.job || D.WAGE[q.job.role] < 2600) && (l.was.some((n) => n.indexOf(q.ln) === 0) || (q.last && T.L[q.last.pl] && T.L[q.last.pl].k === 'farm') || (q.t[TR.trad] + q.t[TR.amb] / 2 > 80)));
        if (c.length && ch(0.4)) {
          const p = ranked(c, (x) => x.t[TR.trad] / 2 + x.t[TR.amb] / 2 + (x.st === 'jobless' ? 20 : 0) + (l.was.some((n) => n.indexOf(x.ln) === 0) ? 30 : 0), 15)[0], ph = HH(p), put = Math.round(Math.min(12000, ph.sav * 0.5)); ST.mv('h', ph, 'out', null, put, 'newshop');
          const was = l.n; ST.openBiz(l, 'farm', p, put);
          ev('farmback', [p.id], { m: 3, p: l.i, c: [shut, why(p, 'jobless')], x: { yrs: yrs, was: was, rent: 1 }, f: 2 });
          none = false; return;
        }
      }
      const old = ad.length && ad.every((p) => age(p) >= 68);
      if ((h.sav < 1500 || old) && ch(old ? 0.15 : 0.3)) {
        const buy = T.L.filter((x) => x.k === 'farm' && x !== l && x.biz && !x.biz.closed && shopOwner(x) && HH(shopOwner(x)) && HH(shopOwner(x)).sav > 16000);
        if (!buy.length) return;
        const b = buy[ri(buy.length)], bo = shopOwner(b), amt = 14000 + ri(9) * 1000, seller = ad[0] || P(h.m[0]);
        ST.mv('h', HH(bo), 'h', h, amt, 'farmsold'); ST.kset(l, 'sold').sold = b.i; ST.kset(b, 'ac').ac = Math.min(2000, (b.ac || 0) + (l.ac || 0)); const ac = l.ac || 0; ST.kset(l, 'ac').ac = 0; ST.farmPass(l, b); b.biz.cap = Math.min(b.biz.cap + 1, 4);
        ev('farmsold', [seller.id, bo.id], { m: 2, p: l.i, c: [shut, h.why && h.why.broke, h.why && h.why.tight], x: { amt: amt, to: b.n, old: old ? 1 : 0, was: l.n, ac: ac }, f: 0 });
        ST.bump(seller, bo, 6, 8);
      }
    });
  };
  function budget(ptax) {
    const T = ST.T, B = T.bud; let pub = 0, biz = 0;
    let tax = 0; const hall = find('hall');
    T.L.forEach((l) => { if (!l.biz) return; if (l.biz.pub) { const ns = l.ppr ? l.biz.staff.filter((i) => ST.townPaid(P(i))).length : l.biz.staff.length - (l.k === 'hall' && ST.dogOfficer() ? 1 : 0); /* (S18-C: the county pays for the animal officer) */ if (l.gr !== 1 && l.k !== 'paper') pub += ns; /* (Grace Baptist pays its own pastor, S9-A; the Ledger its own two, S11-B) */ X.dbAdd(l, 's', l.biz.staff.length, 'o', ns * 3000 * 0.12); } else if (!l.biz.closed) { biz++; if (l.k === 'mill') { const t = l.biz.staff.length * 50 * B.rate; ST.mv('in', null, 't', null, t, 'milltax'); tax += t; } else { const t = 150 * B.rate; ST.mv('b', l, 't', null, t, 'shoptax'); X.dbAdd(l, 'o', t); tax += t; } } });
    const out = pub * 3000 * 0.12 + 2100;
    // The town hall's book (S1.5-B, D111): the taxes in (the property tax goes in as each household pays it, X.hhMonth), the running costs out;
    // every town office's own pay out is in its own book above.
    if (hall) X.dbAdd(hall, 'i', tax + (ptax || 0), 'o', 2100);
    ST.mvSet('t', null, clamp(B.cash - out, -200000, 400000), 'clamp', -out, 'townpay');
  }
  function budgetYear() {
    const T = ST.T, B = T.bud, C = ST.C, net = Math.round(B.cash - (B.last != null ? B.last : B.cash));
    B.net = net; B.last = B.cash; (B.hist = B.hist || []).push(Math.round(B.cash / 1000)); if (B.hist.length > 40) B.hist.shift();
    const be = C.y > T.founded + 3 ? ev('budget', [], { m: Math.abs(net) > 25000 ? 2 : 1, x: { net: net, cash: Math.round(B.cash) } }) : -1;
    // The worst street gets repaved when the money is there (S3-C, R53: ST.repave, sim7.js; it used to be a line in 'spent').
    const bc = T.eid - 1; // (what the raises below cite: the budget event when there was one, as before)
    if (ST.repave && be > 0) ST.repave(be);
    const has = (k) => T.council.issues.some((i) => i.k === k);
    // (S6-A: a town a little in the red three years running also asks for a tax rise; seed 3 once sat 4,000 to 15,000
    // under for eleven years with nobody raising it, law n-floors.)
    const red3 = B.cash < 0 && B.hist && B.hist.length >= 3 && B.hist.slice(-3).every((v) => v < 0);
    // (S8: the council looks at where the money is heading, not only at what is left. Every five years it used to cut the
    // rate because the bank looked full, even while it was losing money, and nobody spoke of a raise until under 20,000
    // was left: seed 11 ended its past at 16,555 and seed 6 in the red. Now a raise comes up while three more years like
    // the last three would leave under 65,000, and a cut only when what is taken in more than covers it.)
    const fall = ST.budFall(T), short = fall >= 12 && B.cash < 110000 && B.cash - fall * 1000 < 65000;
    if ((B.cash < -25000 || (B.cash < 20000 && net < -6000) || red3 || short) && !has('taxup') && !T.flags.taxup) ST.raise('taxup', bc);
    if (B.cash > 45000 && B.cut > 0 && ch(0.5)) {
      // Money is back: the job that was cut comes back, the police first. B.cl lists what was cut, oldest first.
      // A town saved before that list was kept looks for whatever is below its usual size instead.
      const cl = B.cl = B.cl || [], full = { police: T.flags.deputy ? 3 : 2, hall: 4, library: 1 };
      const k = cl.indexOf('police') >= 0 ? 'police' : cl.length ? cl[cl.length - 1] : ['police', 'hall', 'library'].filter((x) => find(x) && find(x).biz.cap < full[x])[0];
      const pl = k ? find(k) : null;
      if (k && cl.indexOf(k) >= 0) cl.splice(cl.lastIndexOf(k), 1);
      // (A second deputy voted in since then already filled the gap.)
      if (pl && (k === 'school' || pl.biz.cap < full[k])) { pl.biz.cap++; ST.mv('t', null, 'out', null, 15000, 'rehire'); }
      B.cut--;
    }
    // (S19-C: or seven years in the red running, however little: seed 1015, a small town with its taxes as high as they go,
    // once sat 2,000 to 69,000 under for ten years with nobody let go.)
    const red7 = B.cash < -20000 && B.hist.length >= 7 && B.hist.slice(-7).every((v) => v < 0);
    if ((B.cash < -70000 || red7) && C.y > T.founded + 8 && (!B.cy || C.y - B.cy >= 3)) {
      // No money left: somebody on the town's payroll goes.
      const pl = ['police', 'hall', 'school', 'library'].map(find).filter((l) => l && !l.ppr && l.biz.staff.length > 1 && l.biz.cap > 1)[0];
      if (pl) { const s = pl.biz.staff.map(P).sort((x, y) => y.job.since - x.job.since)[0]; pl.biz.cap--; B.cut++; (B.cl = B.cl || []).push(pl.k); B.cy = ST.C.y; const e = ev('cuts', [s.id], { m: 3, p: pl.i, c: [bc, T.council.last.taxup], x: { role: s.job.role }, f: -2 }); ST.lose(s, 'laidoff', [e]); ST.mv('in', null, 't', null, 30000, 'cuts'); }
    } else if (B.cash > 130000 && fall <= (B.cash > 180000 ? 20 : 0) && B.rate > 0.8 && !has('taxdown') && !T.flags.taxdown) ST.raise('taxdown', bc);
    else if (B.cash > 130000) { const sp = Math.round((B.cash - 100000) * 0.5 / 1000) * 1000; ST.mv('t', null, 'out', null, sp, 'townspend'); if (sp >= 15000) ev('spent', [], { m: 1, x: { amt: sp, on: pick(['a new roof for the town hall', 'a new roof for the school', 'a new truck for the road crew', 'fixing the bridge on Church St', 'new books for the library', 'lights for the ball field']) } }); }
    else if (B.cash > 90000 && fall <= 5 && ch(0.35)) { const want = ['park', 'pool', 'sidewalks'].filter((k) => !T.flags[k] && !has(k)); if (want.length) ST.raise(pick(want), bc); }
  }
  // How many thousand the town's bank has fallen over the last three years (under 0 when it has grown). Pure.
  ST.budFall = (T) => { const h = T.bud && T.bud.hist, n = h ? h.length : 0; return n < 4 ? 0 : h[n - 4] - h[n - 1]; };
  X.enact = (is, e) => { const B = ST.T.bud; if (is.k === 'taxup') { B.rate = r1(Math.min(1.9, B.rate + 0.2)); ST.todo(ST.C.day + 900, 'unflag', { flag: 'taxup' }); } else if (is.k === 'taxdown') { B.rate = r1(Math.max(0.6, B.rate - (B.rate > 1.2 && B.cash > 160000 ? 0.3 : 0.15))); /* (a full bank and high taxes: a bigger cut, S10+S11 review) */ ST.todo(ST.C.day + 1100, 'unflag', { flag: 'taxdown' }); } else if (is.k === 'park' || is.k === 'pool' || is.k === 'sidewalks' || is.k === 'levee' || is.k === 'merge') ST.mv('t', null, 'out', null, is.k === 'pool' ? 60000 : is.k === 'levee' ? 45000 : is.k === 'merge' ? 30000 : 20000, 'project'); };

  // ---------- crime and justice ----------
  X.caseOpen = (k, evId, culprit, victim, pl) => { const T = ST.T; const c = { i: T.cases.length, k: k, ev: evId, d: ST.C.day, cu: culprit, v: victim, pl: pl, sus: [], pts: 0, st: 'open' }, dr = k === 'burglary' || k === 'robbery' ? ST.drifterNow() : null; if (dr) c.dr = [dr.n, dr.from]; T.cases.push(c); ST.kset(T, 'crime').crime = (T.crime || 0) + 1; return T.cases[T.cases.length - 1]; };
  function burglary(p, a) {
    const T = ST.T, h = HH(p); if (!h || p.t[TR.honest] > 38) return;
    if (!(h.sav < 500 ? chw(ST.TUNE.burg.v) : a < 28 && p.t[TR.temper] > 58 && chw(0.0012))) return;
    const rich = T.H.filter((x) => !x.gone && x.sav > 14000 && x.i !== h.i && !x.m.some((id) => ST.kin(p, P(id))));
    if (!rich.length) return;
    const vh = pick(rich), v = ST.adults(vh)[0]; if (!v) return;
    const amt = 800 + ri(23) * 100; ST.mv('h', vh, 'h', h, amt, 'burglary');
    const e = ev('burglary', [v.id], { m: 2, p: vh.pl, h: 2, x: { amt: amt, cu: p.id }, c: [why(h, 'broke')], f: -2 });
    p.why.theft = e; X.caseOpen('burglary', e, p.id, v.id, vh.pl); ST.stolenThing(vh, e); // (S20-B)
    ST.plant(p, e, null); // blame put on a rival (S6-A, R21)
    vh.m.map(P).forEach((x) => { x.t[TR.nerve] = clamp(x.t[TR.nerve] + 3, 2, 98); });
  }
  function casework() {
    const T = ST.T, C = ST.C, pol = find('police'); if (!T.cases.length) return;
    const staff = pol ? pol.biz.staff.map(P) : [], chief = staff.find((p) => p.job.role === 'police chief'), skill = chief ? (chief.js || 40) / 100 : staff.length ? 0.25 : 0.08;
    const adults = T.live.map(P).filter((p) => age(p) >= 17);
    T.cases.forEach((c) => {
      if (c.st !== 'open') return;
      if (C.day - c.d > 430) { c.st = 'cold'; c.cev = ev('cold', c.v >= 0 ? [c.v] : [], { m: 2, c: [c.ev], x: { k: c.k, cs: c.i } }); return; }
      c.pts += rnd() * skill * (0.5 + 0.25 * staff.length);
      if (c.sus.length < 3 && ch(c.dr ? 0.12 : 0.2)) { // (S10-C, R77: a drifter seen that week has them looking down the road)
        const cu = c.cu >= 0 ? P(c.cu) : null, v = c.v >= 0 ? P(c.v) : null; let s = null;
        if (cu && here(cu) && c.sus.indexOf(cu.id) < 0 && ch(0.5 + skill * 0.45 + 0.1 * ST.witPts(c, cu))) s = cu; // (a witness who saw them: the police go to them sooner, S6-B)
        else {
          // (S6-A: old talk of stealing or jail about someone counts against them when nothing on record does, and so does a
          // story a culprit planted naming them once three or more believe it, ST.caseLeads, two points of 6 at most.)
          const leads = ST.caseLeads(c), lp = (x) => { if (!leads) return 0; for (let n = 0; n < leads.length; n++) if (leads[n][0] === x.id) return leads[n][1] * 6; return 0; };
          // (S6-B, R25: what the witnesses said, 8 points for each true clue and 4 for a false one; someone with an alibi is
          // not looked at again.)
          const score = (x) => (v ? -ST.aff(v, x) : 0) + (x.rep < 0 ? -x.rep : 0) + (x.ox > 40 ? (x.ox - 40) * 0.4 : 0) + (x.why.theft != null || x.why.dui != null ? 14 : ST.oldTalkPts(x)) - ST.famPts(x, 5) + lp(x) + ST.witPts(c, x) * 4 + rnd() * 30;
          const no = (x) => !x || x === v || c.sus.indexOf(x.id) >= 0 || (chief && x === chief) || (c.al && c.al.indexOf(x.id) >= 0);
          let bv = -1e9; for (let i = 0; i < 14; i++) { const x = pick(adults); if (no(x)) continue; const sc = score(x); if (sc > bv) { bv = sc; s = x; } }
          if (leads) for (let n = 0; n < leads.length; n++) { const x = P(leads[n][0]); if (!x || !here(x) || no(x) || age(x) < 17) continue; const sc = score(x); if (sc > bv) { bv = sc; s = x; } }
          if (c.wit) for (let n = 0; n < c.wit.length; n++) { const x = P(c.wit[n][1]); if (!x || !here(x) || no(x) || age(x) < 17) continue; const sc = score(x); if (sc > bv) { bv = sc; s = x; } }
        }
        if (s && ST.alibi(c, s)) s = null; // somewhere with people when it happened (S6-B, R25)
        if (s) { c.sus.push(s.id); s.rep = clamp(s.rep - 3, -100, 100); ev('questioned', [s.id], { m: 1, c: [c.ev], x: { k: c.k, cs: c.i } }); }
      }
      if (c.pts > 1.1 && c.sus.length) {
        const cu = c.cu >= 0 && c.sus.indexOf(c.cu) >= 0 ? P(c.cu) : null, other = c.sus.find((id) => id !== c.cu);
        if (!cu && c.pts < (c.dr ? 2.5 : 1.9)) return; // not enough to charge anyone yet
        const def = cu && (other == null || ch(0.75 + skill * 0.2 + 0.05 * (ST.witPts(c, cu) - ST.witPts(c, P(other))))) ? cu : P(other != null ? other : c.sus[0]);
        if (!here(def)) return;
        c.st = 'trial'; c.def = def.id; c.evd = clamp(c.pts / 3.2 + (def.id === c.cu ? 0.32 : 0) + 0.06 * ST.witPts(c, def), 0.05, 1); // (S6-B: the witnesses)
        c.cev = ev('charged', [def.id], { m: 3, c: [c.ev], p: pol ? pol.i : undefined, x: { k: c.k, cs: c.i }, f: -3 });
        def.rep = clamp(def.rep - 15, -100, 100);
        ST.todo(C.day + 30 + ri(50), 'trial', { cs: c.i });
      }
    });
  }
  function trial(t) {
    const T = ST.T, C = ST.C, c = T.cases[t.cs], def = P(c.def), hall = find('hall'); if (!here(def)) { c.st = 'closed'; return; }
    // Nobody from either family sits on the jury, nor anyone living in the victim's house.
    const v = c.v >= 0 ? P(c.v) : null;
    const pool = ranked(T.live.map(P).filter((p) => age(p) >= 25 && p !== def && p !== v && !ST.kin(p, def) && !ST.step(p, def) && !(p.ex && p.ex.indexOf(def.id) >= 0) && !(v && (ST.kin(p, v) || ST.step(p, v) || (p.ex && p.ex.indexOf(v.id) >= 0) || p.hh === v.hh)) && !p.jail && !(p.job && T.L[p.job.pl].k === 'police')), () => 0, 1).slice(0, 6);
    let g = 0; const votes = [];
    pool.forEach((j) => { const yes = c.evd * 100 - ST.aff(j, def) / 2.5 + (def.rep < 0 ? 12 : 0) + Math.round(def.ox * (0.5 + j.t[TR.trad] / 100) / 9) - ST.famPts(def, 5) - ST.tagPts(j, def, 5) + Math.min(16, 4 * ST.witPts(c, def)) + rnd() * 45 > 62; votes.push(yes ? 1 : 0); if (yes) g++; });
    const guilty = g >= 5; c.jury = pool.map((j) => j.id); c.votes = votes; c.g = g; c.st = 'closed'; c.verdict = guilty ? 1 : 0; c.wrong = guilty && def.id !== c.cu ? 1 : 0;
    c.vev = ev('verdict', [def.id].concat(c.jury), { m: 3, c: [c.cev], h: 15, x: { k: c.k, cs: c.i, guilty: guilty ? 1 : 0, g: g, n: pool.length, ct: 1 }, f: -2 });
    ST.courtDay(def, pool, c.cev); // at the courthouse in Cedar Ridge (S10-B, R74)
    if (guilty) { ST.todo(C.day + 1, 'jail', { p: def.id, ev: c.vev, mo: c.k === 'arson' ? 24 + ri(36) : c.k === 'cook' ? 18 + ri(30) : c.k === 'assault' ? 3 + ri(9) : c.k === 'robbery' ? 20 + ri(28) : c.k === 'burglary' ? 10 + ri(14) : 6 + ri(8) }); if (c.wrong) ST.X.shift(def, TR.faith, -10, c.vev); if (c.wrong && c.cu >= 0 && P(c.cu)) P(c.cu).why.guilt = c.vev; else if (!c.wrong) outCase(c); }
    else { def.rep = clamp(def.rep + 8, -100, 100); if (def.id === c.cu && c.v >= 0 && here(P(c.v))) { ST.bump1(P(c.v), def, -40, -50); P(c.v).why['grudge' + def.id] = c.vev; } }
  }
  // The crime is out in the open now: the event loses its "Only you know" and the story is public.
  // A cook found guilty: the cooking itself (the event the trailer fire cites) is no longer a secret either.
  function outCase(c) { X.out(c.ev); if (c.k === 'burglary' && !c.wrong) ST.stolenBack(c); /* (S20-B) */ if (c.k === 'cook') { const fe = ST.T.ei[c.ev]; if (fe && fe.c) for (let i = 0; i < fe.c.length; i++) { const ce = ST.T.ei[fe.c[i]]; if (ce && ce.k === 'cook') X.out(ce.i); } } const r = ST.T.R.find((x) => x.ev === c.ev); if (r) { if (ST.goPub) ST.goPub(r); else r.pub = 1; } }
  X.conscience = function conscience() {
    const T = ST.T;
    T.cases.forEach((c) => {
      if (!c.wrong || c.fixed || c.cu < 0) return; const cu = P(c.cu), def = P(c.def);
      if (!here(cu) || !ch(0.04 + cu.t[TR.honest] / 900)) return;
      X.confessCase(c);
    });
  };
  // The one who really did it owns up, and the one convicted in their place is cleared. strain: the event that weighed
  // on them, when the strain broke it out of them (S2-A, R15, sim6.js).
  X.confessCase = (c, strain) => {
    const T = ST.T, cu = P(c.cu), def = P(c.def);
    {
      c.fixed = 1; const e = ev('confess', [cu.id, def.id], { m: 4, c: [c.vev, strain != null ? strain : -1], x: { k: c.k, cs: c.i }, f: -2 });
      cu.rep = -70; ST.todo(ST.C.day + 5, 'jail', { p: cu.id, ev: e, mo: 12 + ri(20) });
      outCase(c); if (!def.d) ST.never(def, cu, 'wrong', e); // (S17-A, D19)
      // Cleared: out of jail if still inside, and the name is given back either way.
      if (!def.d) {
        const gone = def.aw && !def.jail && def.awWhy === 'gone after jail';
        if (def.jail) ST.release({ p: def.id, ev: e });
        // ev() filed the confession as a bad memory for everyone named in it. For the one it clears, it is a good one.
        def.rep = clamp(def.rep + 35, -100, 100); const dm = (def.mem || []).find((x) => x[0] === e); if (dm) dm[1] = 2; else ST.mem(def, e, 2);
        (c.jury || []).map(P).forEach((j) => { if (j && here(j)) ST.bump1(def, j, -6, -8); });
        if (c.v >= 0 && here(P(c.v))) { const v = P(c.v); ST.bump1(v, def, 10, 10); ST.bump1(v, cu, -30, -40); v.why['grudge' + cu.id] = e; }
        // Someone who left town after jail may come home now that the paper has cleared them.
        // The paper clears the name in print, and the jurors carry it.
        const jur = (c.jury || []).map(P).filter((j) => j && !j.d), yrs = Math.max(0, Math.round((ST.C.day - T.ei[c.vev].d) / 365));
        const ce = ev('cleared', [def.id].concat(jur.filter((j) => here(j)).map((j) => j.id)), { m: 3, h: 6, c: [e], x: { k: c.k, cs: c.i, yrs: yrs }, f: 2 });
        c.clr = ce; const cm = (def.mem || []).find((x) => x[0] === ce); if (cm) cm[1] = 3; else ST.mem(def, ce, 3);
        jur.forEach((j) => { ST.mem(j, ce, -2); if (here(j) && here(def) && j.t[TR.kind] > 60 && ch(0.5)) { ST.bump1(def, j, 10, 8); ST.bump1(j, def, 8, 4); ev('moment', [j.id, def.id], { m: 1, c: [ce], x: { t: '{0} went to see {1f} to say sorry. {0} had sat on the jury.', c: 'family' } }); } });
        if (gone && def.aw && ch(0.35)) ST.comeBack(def, 'home', [ce]);
      }
      (c.jury || []).map(P).forEach((j) => { if (j && !j.d) ST.mem(j, e, -2); });
    }
  };

  // ---------- school ----------
  X.grade = (p, day) => { const c = ST.ymd(day || ST.T.day), a = Math.floor(((day || ST.T.day) - p.b) / 365.25 - (c.m >= 7 ? 0 : 0.6)); const g = a - 5; return g <= 0 ? 'Kindergarten' : g > 12 ? '12th grade' : g + (g === 1 ? 'st' : g === 2 ? 'nd' : g === 3 ? 'rd' : 'th') + ' grade'; };
  X.teachers = () => { const s = ST.T.L.find((l) => l.k === 'school'); return s && !ST.T.flags.schoolClosed ? s.biz.staff.map(P).filter((t) => t.job.role === 'teacher' || t.job.role === 'principal' || t.job.role === 'coach').sort((x, y) => x.job.since - y.job.since) : []; };
  X.teacherOf = (p) => { const ts = X.teachers().filter((t) => t.job.role === 'teacher'); if (!ts.length) return null; const a = ST.age(p, ST.T.day); return ts[Math.min(ts.length - 1, Math.floor(clamp((a - 5) / 13, 0, 0.99) * ts.length))]; };
  X.subject = (p) => { const hb = p.hb || {}; if (hb.guitar || hb.piano || hb.sing) return 'Band and choir'; if (hb.wood || hb.engine) return 'Shop'; if (hb.paint) return 'Art'; if (hb.read) return 'Reading'; const t = p.t; return t[TR.wit] > 64 ? (ST.hash(p.id, 3, 3) < 0.5 ? 'Math' : 'Science') : t[TR.soc] > 66 ? 'Drama' : t[TR.amb] > 62 ? 'Sports' : t[TR.kind] > 66 ? 'Looking after the little ones' : 'Recess'; };
  function reports() {
    const T = ST.T, C = ST.C, sch = T.L.find((l) => l.k === 'school'), honor = [];
    const ts = X.teachers(); if (sch && ts.length) sch.biz.q = clamp(Math.round(ts.reduce((a, t) => a + (t.js || 40), 0) / ts.length + (T.flags.levy ? 10 : 0) - (T.bud.cut || 0) * 3), 10, 98);
    C.students.map(P).forEach((p) => {
      const a = age(p), h = HH(p); if (a < 6) return;
      let g = p.t[TR.wit] / 25 + ((sch && sch.biz.q) || 50) / 80 - 0.6 + p.t[TR.amb] / 200 + (rnd() - 0.5) * 0.7;
      if (h) { if (h.sav < 0) g -= 0.3; if (h.m.some((id) => P(id).drink >= 2)) g -= 0.3; g -= h.ten / 200; }
      if (p.grief > 60) g -= 0.4; if (p.ch && p.ch.bully >= 0) g -= 0.2; if (p.ch && p.ch.teach >= 0) g += 0.3; if (T.flags.schoolClosed) g -= 0.2;
      g = clamp(g, 0.3, 4); p.gp = r1(p.gp == null ? g : p.gp * 0.6 + g * 0.4);
      if (p.gp >= 3.5 && a >= 10) honor.push(p);
      if (a >= 16 && p.gp < 1.3 && ch(0.22)) { const e = ev('dropout', [p.id], { m: 2, c: [h ? why(h, 'broke') : -1, why(p, 'grief')], f: -2 }); p.st = 'jobless'; p.jl = C.day; p.edu = 0; p.why.jobless = e; }
    });
    if (honor.length && !ST.coarse) ev('honor', honor.sort((x, y) => y.gp - x.gp).slice(0, 6).map((p) => p.id), { m: 1, p: sch ? sch.i : undefined, x: { n: honor.length } });
  }

  // ---------- politics ----------
  X.lean = (p) => (p.t[TR.trad] > 56 ? 'old' : p.t[TR.trad] < 44 ? 'grow' : 'swing');
  X.campaign = (race) => {
    // Candidates run on what is being argued about, or on the usual things; a dollar store, a pool or Sunday sales only once the town is old enough for them to come up at all.
    const T = ST.T, y = ST.C.y - T.founded, early = { dollar: 34, pool: 20, sundays: 10 };
    const pool = T.council.issues.map((i) => i.k).concat(['levy', 'park', 'sidewalks', 'taxdown', 'taxup', 'deputy', 'dollar', 'sundays', 'pool', 'curfew']).filter((k, i, a) => a.indexOf(k) === i && !T.flags[k] && !(early[k] && y <= early[k]));
    race.prom = {};
    race.c.concat(race.m).filter((id, i, a) => a.indexOf(id) === i).map(P).forEach((p) => {
      T.W.forEach((w) => { if (w.k === 'vote' && w.a === p.id && !w.st) w.st = 3; });
      let bk = null, bv = 12; pool.forEach((k) => { const s = ST.stance(p, k) + (rnd() - 0.5) * 16; if (Math.abs(s) > bv) { bv = Math.abs(s); bk = [k, s > 0 ? 1 : -1]; } });
      if (bk) { race.prom[p.id] = bk; X.promise('vote', p, null, -1, ST.C.day + 800, { k: bk[0], dir: bk[1] }); }
    });
  };
  X.voteScore = (v, c, race) => { const pr = race && race.prom ? race.prom[c.id] : null; return (race && race.dr && race.dr[c.id] ? -5 : 0) + (race && race.ed && race.ed[c.id] ? race.ed[c.id] * 3 : 0) /* (S11-B: the Ledger) */ + ST.tagPts(v, c, 5) + (ST.lordPts ? ST.lordPts(v, c) : 0) + (ST.streetPts ? ST.streetPts(v, c) : 0) + (pr ? clamp(ST.stance(v, pr[0]) * pr[1] / 6, -12, 12) : 0) + (X.owes(v, c) ? 10 : 0) + (X.lean(v) !== 'swing' && X.lean(v) === X.lean(c) ? 5 : 0) - (c.ox ? ST.oxPts(v, c) : 0) + (v.r[c.id] ? clamp(v.r[c.id][1] / 4, -15, 15) : 0); }; // trust counts
  X.afterElection = (e) => {
    const T = ST.T, c = T.council;
    T.W.forEach((w) => { if (w.k === 'vote' && !w.st) { if (c.seats.indexOf(w.a) < 0) w.st = 3; else { w.ev = e; if (w.a === c.mayor && w.x.dir > 0 && !T.flags[w.x.k] && !(ST.INCK && ST.INCK[w.x.k])) ST.raise(w.x.k, e); /* (an incident's issue comes up only after one, S5-C) */ } } });
  };
  X.promiseLean = (p, k) => { const w = ST.T.W.find((x) => x.k === 'vote' && x.a === p.id && !x.st && x.x.k === k); return w ? w.x.dir * 38 : 0; };
  X.afterVote = (is, e, ay, pass) => {
    ST.T.W.forEach((w) => { if (w.k !== 'vote' || w.st || w.x.k !== is.k) return; const p = P(w.a), votedFor = ay.indexOf(w.a) >= 0; if (votedFor !== (w.x.dir > 0)) { X.resolve(w, false, e); p.rep = clamp(p.rep - 8, -100, 100); } else if (pass === (w.x.dir > 0)) { w.st = 1; w.rd = ST.C.day; p.rep = clamp(p.rep + 4, -100, 100); } });
  };

  // ---------- the town changes shape ----------
  // A new street when the town is full: not in its first twenty years, and at least eighteen years apart, so a town keeps growing for a long time.
  // A town that keeps filling up keeps growing: surveyors stake out the street first, the road crew grades it, and a
  // few months later the mayor cuts the ribbon. The map shows it the whole way (a dashed road until it opens).
  const NEWST = ['Ridge Rd', 'Sunset Dr', 'Orchard Ln', 'Hillcrest Dr', 'Meadow Ln', 'Quarry Rd', 'Pine Ct'];
  // The latest sign the town is full: the last family to take a house that was standing empty, or to build one.
  const lastFill = () => { const E = ST.T.E; for (let i = E.length - 1; i >= 0 && i > E.length - 900; i--) { const k = E[i].k; if (k === 'arrived' || k === 'boughthome' || k === 'builthome') return E[i].i; } return -1; };
  function expand() {
    const T = ST.T, C = ST.C; if ((T.mapN || 0) >= NEWST.length || C.y < T.founded + 20 || (T.mapY && C.y - T.mapY < 10)) return;
    const free = T.L.filter((l) => (l.k === 'home' && !l.hh.length && !l.ab) || (l.k === 'lot' && !(l.ruin && l.ruin.h) && (l.z === 'res' || l.z === 'new' || (l.z === 'creek' && T.flags.levee)))).length;
    if (free > 2 || T.live.length < 190 /* (232 before S10-D: a full town of small families never built) */ || T.live.length > 315 || T.econ.x < 0.9 || T.bud.cash < 0 || !ch(0.5)) return;
    const n = T.mapN || 0, x0 = T.mapW + 90, name = NEWST[n]; ST.kset(T, 'mapY').mapY = C.y;
    [212, 258, 304, 462, 508, 554].forEach((y) => { [x0 - 58, x0 + 8].forEach((x) => { T.L.push(ST.shape('L', { i: T.L.length, k: 'lot', n: '', x: x, y: y, w: 50, h: 40, st: name, z: 'new', own: -1, hh: [], was: [], b: 0, ab: 0, v: 0 })); }); });
    const e = ev('staked', [], { m: 2, c: [lastFill()], x: { n: name } });
    T.roads.push({ x: x0, n: name, d: C.day, o: C.day + 150, ev: e }); T.mapW += 180; T.mapN = n + 1;
    ST.todo(C.day + 150, 'streetopen', { n: name, ev: e });
  }
  // Opening day: the lots go on sale and the mayor cuts the ribbon.
  X.streetOpen = (t) => {
    const T = ST.T, r = (T.roads || []).find((x) => x.n === t.n); if (!r) return;
    T.L.forEach((l) => { if (l.st === t.n && l.z === 'new') l.z = 'res'; });
    const may = T.council.mayor >= 0 && here(P(T.council.mayor)) ? P(T.council.mayor) : null;
    ST.mv('t', null, 'out', null, 20000, 'newstreet'); r.o = ST.C.day;
    r.ev = ev('newstreet', may ? [may.id] : [], { m: 3, c: [t.ev], x: { n: t.n, lots: 12, rib: 1 }, f: 2 });
  };
  // When every house is taken and times are good, a builder from Milford puts up a house to sell: on a new street
  // first, then on an empty lot in town, and by the creek once the levee is in.
  function builder() {
    const T = ST.T, C = ST.C;
    if (T.econ.x < 0.95 || T.live.length > 315 || !ch(0.06)) return;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && !l.hh.length && !l.ab) return; }
    const road = (T.roads || []).filter((r) => !(r.o > C.day)).map((r) => r.n);
    const lots = T.L.filter((l) => l.k === 'lot' && l.z === 'res' && !(l.ruin && l.ruin.h)), fresh = lots.filter((l) => road.indexOf(l.st) >= 0);
    const creek = T.flags.levee ? T.L.filter((l) => l.k === 'lot' && l.z === 'creek' && !(l.ruin && l.ruin.h)) : [];
    const pool = fresh.length ? fresh : lots.length ? lots : creek; if (!pool.length) return;
    const l = pool[ri(pool.length)], r = (T.roads || []).find((x) => x.n === l.st);
    // A burned-out shell on the lot is cleared first (S1.2-C, the law p-ruin: a new house went up on a ruin, which stayed one).
    ST.kdel(l, 'ruin'); ST.kdel(l, 'nick'); ST.lotIs(l, 'home'); ST.placesChanged(); l.b = C.day; l.hh = []; l.was = []; ST.kdel(l, 'wy'); ST.kdel(l, 'mk'); l.ab = 0; l.own = -1; l.v = C.day; ST.newHouse(l); ST.kset(l, 'cd').cd = 92 + ri(8);
    ev('newhouse', [], { m: 2, p: l.i, c: [r && r.ev != null ? r.ev : l.z === 'creek' ? T.flags.levee : lastFill()], x: { st: l.st } });
  }
  function streets() {
    const T = ST.T, C = ST.C, by = {};
    T.L.forEach((l) => { if (l.k !== 'home') { return; } const s = by[l.st] = by[l.st] || [0, 0]; s[0]++; if (!l.hh.length) { s[1]++; ST.houseCatchUp(l, C.day); /* (a year of weather with nobody in it, S15-A, D110) */ } });
    ST.kset(T, 'emp').emp = T.emp || {};
    Object.keys(by).forEach((st) => { const s = by[st]; if (s[0] >= 6 && s[1] / s[0] >= 0.5 && (!T.emp[st] || C.y - T.emp[st] > 12)) { T.emp[st] = C.y; ev('emptied', [], { m: 2, x: { st: st, n: s[1], of: s[0] }, f: -2 }); } });
    // What houses are worth follows how the town is doing.
    // (S3-B, R47: and the mill: prices rise when it has the orders and fall in a year it laid people off.)
    const ml = T.L[T.millId] && T.L[T.millId].biz, ord = ml && !ml.closed && ml.ord != null ? 1 + 0.1 * (ml.ord - 100) / 100 : 1;
    let lay = 1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 365; i--) if (T.E[i].k === 'layoffs') { lay = 0.9; break; }
    const pop = T.live.length; T.hv = r1(clamp((T.hv || 1) * 0.7 + 0.3 * (pop / 235) * (T.flags.millClosed ? 0.7 : 1) * T.econ.x * ord * lay, 0.5, 1.5));
  }

  // ---------- legends and traditions ----------
  const SOON = { bigbuck: 2200, bypasscancel: 1800, lockdown: 1100 }; // the year we stopped the bypass is told as a legend within five years
  function lore() {
    const T = ST.T, C = ST.C, have = {}; T.lore.forEach((l) => { have[l.ev] = 1; }); ST.loreYear(); // (S11-A, R78: a legend grows only while somebody tells it, sim12.js)
    T.E.forEach((e) => { if ((e.m >= 4 || (e.k === 'soldout' && e.x.lg && !T.lore.some((l) => T.ei[l.ev] && T.ei[l.ev].k === 'soldout')) || (e.k === 'bigbuck' && e.x.e && T.lore.filter((l) => T.ei[l.ev] && T.ei[l.ev].k === 'bigbuck').length < 2)) && D.LORE[e.k] && !(e.k === 'worldday' && !D.WLORE[e.x.k]) && !have[e.i] && C.day - e.d > (SOON[e.k] || 5500) && ch(0.25) && ST.lorable(e)) { T.lore.push(ST.lore0(e.i, C.y)); have[e.i] = 1; } });
    if (!have[T.foundEv] && C.y > T.founded + 20 && T.ei[T.foundEv]) T.lore.push(ST.lore0(T.foundEv, C.y));
    const has = (n) => T.trad.some((t) => t.n === n);
    if (C.y >= T.founded + 11 && !has('Founders Day')) T.trad.push({ n: 'Founders Day', m: 3, d: 1, since: T.founded + 11, ev: T.foundEv != null && T.ei[T.foundEv] ? T.foundEv : -1 });
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < C.day - 370) break; const c = ST.ymd(e.d); if (e.k === 'title' && !has('Champions Night')) T.trad.push({ n: 'Champions Night', m: 10, d: 15, since: C.y, ev: e.i }); else if (e.k === 'flood' && e.m >= 5 && !has('Flood Sunday')) T.trad.push({ n: 'Flood Sunday', m: c.m, d: c.d, since: C.y, ev: e.i }); else if (e.k === 'millreopen' && !has('Whistle Day')) T.trad.push({ n: 'Whistle Day', m: c.m, d: c.d, since: C.y, ev: e.i }); else if (e.k === 'tornado' && !has('Storm Supper')) T.trad.push({ n: 'Storm Supper', m: c.m, d: c.d, since: C.y, ev: e.i }); }
  }

  // ---------- the town next door ----------
  // Milford's news, some only from a certain year on (I36): [text, from, to].
  const NNEWS = X.NNEWS = [['{n} got a second stoplight and won’t stop talking about it.', 1966, 9999], ['{n} elected a mayor who is twenty-six years old.'], ['{n}’s water tower was painted in our school colors overnight. Nobody here knows anything about it.'], ['{n} lost its movie theater.', 1975, 9999], ['{n} got a chain restaurant out by the highway.', 1970, 9999], ['{n}’s bridge washed out and the detour runs through here.'], ['{n} is building a new high school gym.'], ['{n} had its fair rained out for the third year running.'], ['{n} is talking about annexing land out our way.'], ['{n} hired away our best mechanic’s cousin.'], ['{n} lost its movie theater. People there drive forty minutes now.', 1975, 9999], ['{n} put in a roundabout and nobody knows how to use it.', 1995, 9999], ['The {n} plant put on a second shift.'], ['{n}’s grocery was bought by a chain.', 1975, 9999], ['{n} had a water main break that shut Main Street for a week.'], ['A {n} man won the state lottery and moved away the same month.', 1985, 9999], ['{n} voted down a new school for the second time.'], ['{n} got a traffic camera and everybody is mad about it.', 2000, 9999], ['The {n} paper went from daily to twice a week.', 1990, 9999], ['{n} held its centennial. The parade ran two hours.'], ['{n} is fighting over where to put the new fire station.'], ['A hailstorm took out half the windshields in {n}.']];
  function neighbor() {
    const T = ST.T, C = ST.C, N = T.N;
    N.pop = Math.round(N.pop * (0.985 + rnd() * 0.035) * (N.plant ? 1 : 0.985));
    N.team = clamp(N.team + (rnd() - 0.5) * 16, 30, 85);
    if (N.plant) {
      // The plant closes some day this year, not on New Year's Day (S5-D, Y11: the day from a hash; the 'nplant' to-do).
      if (C.y > T.founded + 8 && !N.pq && ch(0.025 + (T.econ.rec ? 0.06 : 0))) { N.pq = 1; ST.todo(C.day + Math.floor(ST.hashK(T.seed, 'npl', C.y) * 365), 'nplant', {}); }
    } else if (C.day - N.pd > 900 && ch(0.15)) { N.plant = 1; ev('nplantopen', [], { m: 3, c: [N.pev], f: 2 }); }
    if (ch(0.55)) { const fit = NNEWS.filter((x) => C.y >= (x[1] || 0) && C.y <= (x[2] || 9999)).map((x) => x[0]), fresh = fit.map((x) => x.replace('{n}', N.name)).filter((x) => !N.news.some((y) => y[1] === x)), t = pick(fresh.length ? fresh : fit).replace('{n}', N.name); N.news.push([C.y, t]); if (N.news.length > 8) N.news.shift(); ev('nnews', [], { m: 1, x: { t: t } }); }
  }
  ST.TODO.nplant = () => {
    const T = ST.T, C = ST.C, N = T.N; N.pq = 0; if (!N.plant) return;
    {
      {
        N.plant = 0; N.pd = C.day;
        const mine = T.live.map(P).filter((p) => p.st === 'commute' && p.com.town === N.name);
        const e = ev('nplant', [], { m: mine.length >= 4 ? 4 : 3, c: [T.econ.rec || -1], x: { n: mine.length }, f: -2 }); N.pev = e;
        mine.forEach((p) => { p.st = 'jobless'; p.jl = C.day; p.why.jobless = ev('laidoff', [p.id], { m: 2, c: [e], x: { yrs: Math.round((C.day - p.com.since) / 365), k: 'commute', town: p.com.town, what: p.com.what }, f: -2 }); });
      }
    }
  };
  X.rival = (s, us) => {
    // The last game of the year is always Milford.
    const T = ST.T, N = T.N, R = N.rec, win = rnd() < clamp(0.5 + (us - N.team + 6) / 130, 0.22, 0.78), st0 = R.st;
    if (win) { R.w++; R.st = R.st > 0 ? R.st + 1 : 1; } else { R.l++; R.st = R.st < 0 ? R.st - 1 : -1; }
    return { win: win, broke: win ? (st0 <= -4 ? -st0 : 0) : (st0 >= 4 ? st0 : 0) };
  };

  // ---------- hooks into the rest of the town ----------
  X.todo = (t) => { if (t.k === 'trial') trial(t); };
  X.daily = () => {
    const T = ST.T, C = ST.C;
    meetings();
    if (C.dow === 1) casework();
    if ((C.m === 0 && C.d === 20) || (C.m === 5 && C.d === 1)) reports();
    if (C.m === 4 && C.dow === 6 && C.d <= 7) pancakes();
    if (C.m === 2 && C.d === 15 && C.students.length > 8 && !T.flags.schoolClosed) { const lead = C.students.map(P).filter((p) => age(p) > 13).sort((x, y) => y.t[TR.soc] - x.t[TR.soc])[0]; if (lead) ev('play', [lead.id], { m: 1, p: find('school') ? find('school').i : undefined, h: 19 }); }
    T.trad.forEach((t) => { if (!t.own && t.m === C.m && t.d === C.d && C.y > t.since) { ev('tradition', [], { m: 1, c: [t.ev], x: { n: t.n, yrs: C.y - t.since } }); T.live.forEach((id) => { const p = T.P[id]; p.n[2] = Math.min(100, p.n[2] + 6); }); } });
    // Christmas: who said they'd come home, and who did.
    if (C.m === 10 && C.d === 20) T.P.forEach((p) => { if (p.d || !p.aw || p.jail || !ST.canCome(p) || age(p) > 46 || (age(p) < 19 && p.awWhy !== 'college' && p.awWhy !== 'enlisted')) return; const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x))[0]; if (par && ch(p.ltr ? (C.day - p.ltr < 400 ? 0.55 : 0.3) : 0.45)) /* (S8-B, R37: those who write come home more) */ X.promise('home', p, par, -1, C.day + 35); });
    if (C.m === 11 && C.d === 24) T.W.forEach((w) => { if (w.k !== 'home' || w.st || w.x) return; /* (a promise to come to the bedside, S7-B, is settled in sim10.js) */ const p = P(w.a), par = P(w.b); if (!here(par) || p.d || !ST.canCome(p)) { w.st = 3; return; } if (ch(0.5 + p.t[TR.kind] / 300)) { w.st = 1; w.rd = C.day; ev('visit', [p.id, par.id], { m: 1, c: [T.ei[p.awEv] ? p.awEv : T.ei[p.bEv] ? p.bEv : T.foundEv], f: 2 }); /* (what they came home from; a picture keeps it, S11-C) */ par.n[2] = Math.min(100, par.n[2] + 30); } else { w.st = 2; w.rd = C.day; par.n[2] = Math.max(0, par.n[2] - 10); w.bev = mom([par.id, p.id], '{0} set a place for {1f} anyway.', 'loss', { s: 1 }); } });
  };
  // Each household's month: its truck, its house, its loans and the hh hooks, on the household's own day, the 1st to the
  // 28th by its number, as its bills in sim3.js households() (S5-D, Y11: all of them on the 1st put every month's house
  // buying, usuals, welcomes and loans on the 1st, and twelve times a day's share of the year on January 1). The month's
  // property tax goes into the town hall's book as it is paid.
  X.hhMonth = (C) => {
    const T = ST.T, hk = ST.HK.hh, book = { tax: 0 };
    for (let i = C.d - 1; C.d <= 28 && i < T.H.length; i += 28) {
      const h = T.H[i]; if (h.gone || !h.m.length) continue;
      if (h.truck === undefined) seedHH(h); const ad = ST.adults(h)[0] || null; truck(h, ad); house(h, ad, book); loans(h, ad); for (let k = 0; k < hk.length; k++) hk[k](h);
    }
    if (book.tax) { const hall = find('hall'); if (hall) X.dbAdd(hall, 'i', book.tax); }
  };
  X.monthly = () => {
    const T = ST.T, C = ST.C;
    ledger(); groups(); priceWar(); prices(); budget(0); builder(); ST.jailMonth(); ST.letters(); holds();
    // "This place will be yours someday."
    if (ch(0.15)) { const own = T.live.map(P).filter((p) => p.job && p.job.role === 'owner' && age(p) > 45); if (own.length) { const o = pick(own), pl = T.L[o.job.pl], s = pl.biz.staff.map(P).filter((x) => C.day - x.job.since > 2200 && x.t[TR.amb] > 58 && ST.aff(o, x) > 25 && !T.W.some((w) => w.k === 'job' && !w.st && w.b === x.id))[0]; if (s) X.promise('job', o, s, -1, C.day + 99999, { pl: pl.i, name: pl.n }); } }
    // A promise dies with the one who made it, or leaves town with them. Debts, Christmas and "someday this place
    // will be yours" settle themselves elsewhere.
    T.W.forEach((w) => { if (!w.st && (w.k === 'sober' || w.k === 'keep' || w.k === 'vote') && !here(P(w.a))) { w.st = 3; w.rd = C.day; } });
    T.W.forEach((w) => { if (!w.st && w.k === 'sober' && C.day > w.due) { w.st = 1; w.rd = C.day; const b = P(w.b); if (b && here(b)) mom([b.id, w.a], '{0} stopped checking the cupboards. {1f} has kept {1h} word.', 'family', { s: 1 }); } });
    { const mk = ST.HK.month; for (let i = 0; i < mk.length; i++) mk[i](C); }
  };
  // Prison: after twenty years a lifer comes up for parole. Inside, people die at about the rate they would outside,
  // a little sooner (the weekly health roll skips anyone away from town, so this is the only way it happens).
  function prison() {
    const T = ST.T, C = ST.C;
    T.P.forEach((p) => {
      if (p.d || !p.jail) return;
      const a = age(p), yrs = (C.day - p.aw) / 365;
      if (a >= 40 && ch(Math.min(0.5, 0.0007 * Math.exp(0.088 * (a - 30)) * X.risk(p)))) ST.die(p, pick(['a heart attack in the state prison', 'a stroke in the state prison', 'a long illness in the prison infirmary']), [p.awEv]);
      else if (yrs >= 20 && ch(0.2)) {
        const e = ev('moment', [p.id], { m: 2, h: 10, x: { t: '{0} was paroled after ' + Math.round(yrs) + ' years in the state prison.', c: 'town' }, c: [p.awEv] });
        ST.release({ p: p.id, ev: e });
      }
    });
  }
  X.yearly = () => { const T = ST.T, day = ST.C.day; budgetYear(); prison(); streets(); expand(); pledge(); lore(); neighbor(); T.W = T.W.filter((w) => !((w.k === 'home' && w.st && day - w.d > 500) || (w.st === 3 && day - w.d > 900))); const hk = ST.HK.year; for (let i = 0; i < hk.length; i++) hk[i](ST.C.y); };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
