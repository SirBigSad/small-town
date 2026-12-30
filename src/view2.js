// Small Town: words for the deeper layers. New kinds of events, diaries, legends, and the extra lines
// in a relationship's story (childhood, debts, promises, things said).
(function (ST) {
  'use strict';
  const D = ST.D, P = ST.P, here = ST.here, HH = ST.HH, X = ST.X, TXT = ST.TXT, CAT = ST.CATMAP, num = ST.num, list = ST.list;
  const his = (p) => ST.pro(p, 'his'), him = (p) => ST.pro(p, 'him'), he = (p) => ST.pro(p, 'he');
  const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CRIME = { robbery: 'robbery', theft: 'theft', burglary: 'burglary', arson: 'arson', cook: 'making drugs', assault: 'assault', claim: 'small claim' }, CASE = { robbery: 'robbery', theft: 'missing money', burglary: 'break-in', arson: 'fire', cook: 'trailer fire', assault: 'assault', claim: 'small claim' };
  ST.CRIME = CRIME; ST.CASEWORD = CASE;
  const said = (e) => { const b = P(e.w[1]); return D.SAID[e.x.sd].replace(/\{1f\}/g, b.fn).replace(/\{1his\}/g, his(b)).replace(/\{1he\}/g, he(b)); };
  ST.saidLine = (e) => (e.x && e.x.sd != null && P(e.w[0]) ? P(e.w[0]).fn + ' ' + said(e) + '.' : '');
  const oldArgue = TXT.argue, oldFire = TXT.fire, oldElection = TXT.election, oldAnnounce = TXT.announce;
  const promText = (pr) => (pr ? (pr[1] > 0 ? 'push through ' : 'stop ') + D.ISSUES[pr[0]] : '');
  // What a called-in favor was. A loan's dollars were once written into the words ("lent him $1,500"): shown now in the
  // dollars of the day it happened (R46). x.amt, when there is one, is the amount itself.
  // The favor's words were written by the simulation with the caller's pronoun in them ("lent him"): it is written again
  // through ST.pro, so the words read right and the text police (S1.3-A) sees it.
  const favorWhat = (e) => (e.x.amt ? String(e.x.what || '').replace(/ ?\$[\d,]+/, '') + ' ' + ST.cash(e.x.amt, e.d) : String(e.x.what || '').replace(/\$([\d,]+)/, (m, n) => ST.cash(+n.replace(/,/g, ''), e.d))).replace(/^(\w+ )(him|her)\b/, (m, v) => v + ST.pro(P(e.w[0]), 'him'));
  // The parts of a house in words (S15-A), in the order of D.PARTS: n the part, fix what is bought, quit how it goes,
  // orig / put the year it was from, found what new people find, left how a family lives with it, w how it is said on the house's page.
  // ({n}: the family as the owner of a house, “the Kemps’”, S15 review: “the Kemp place” is what a house is called after the
  // family there longest, and that is somebody else half the time.)
  ST.PARTW = [
    { n: 'roof', did: 'put a new roof on the {n} house', again: 'The roof {f} put on at the {n} house is leaking again', own: '{0} put a new roof on the house with {0h} own two hands.', fix: 'a new roof', quit: 'The roof at the {n} house started leaking', when: ' after the storm', orig: 'It was the first roof the house had', put: 'It was from', found: 'the roof leaked', left: 'There’s a bucket in the hall.', broke: 'leaking', diary: 'Water coming through the hall ceiling. I put the big pot under it and lay there listening to it.' },
    { n: 'furnace', did: 'put a new furnace in at the {n} house', again: 'The furnace {f} put in at the {n} house quit again', own: '{0} put in a new furnace without calling anybody, and it lit on the first try.', fix: 'a new furnace', quit: 'The furnace at the {n} house quit', orig: 'It was the original', put: 'It was from', found: 'the furnace didn’t run', left: 'They’re getting by on space heaters.', broke: 'out', diary: 'The furnace quit. We all slept in the front room with our coats on.' },
    { n: 'wiring', did: 'rewired the {n} house', again: 'The wiring {f} did at the {n} house went dead again', own: '{0} rewired the house, one room at a time.', fix: 'new wiring', quit: 'Half the lights went out at the {n} house', orig: 'The wiring was the original', put: 'The wiring was from', found: 'half the outlets were dead', left: 'Half the house runs off one extension cord.', broke: 'half of it dead', diary: 'Half the outlets are dead and one of them is warm. I don’t like the warm one.' },
    { n: 'plumbing', did: 'fixed the pipes at the {n} house', again: 'The pipes {f} fixed at the {n} house let go again', own: '{0} spent the weekend under the sink, and the pipes hold.', fix: 'a plumber', quit: 'A pipe burst at the {n} house', orig: 'The pipes were the original ones', put: 'The pipes were from', found: 'a pipe leaking under the kitchen', left: 'The water goes on for an hour in the morning and an hour at night.', broke: 'a pipe leaking', diary: 'A pipe let go under the kitchen. I was in the crawl space with a flashlight in my teeth.' },
    { n: 'paint', did: 'painted the {n} house', again: 'The paint {f} put on at the {n} house is peeling already', own: '{0} painted the house. It took all week.', fix: 'a paint job', quit: 'The paint at the {n} house is coming off in strips', orig: '', put: '', found: 'the paint coming off in strips', left: 'It’s peeling worst on the side facing the street.', broke: 'peeling', diary: 'You can peel the paint off the south side with your thumb. I tried it.' },
    { n: 'porch', did: 'rebuilt the porch at the {n} house', again: 'The porch {f} rebuilt at the {n} house gave way again', own: '{0} rebuilt the front porch with {0h} own two hands.', fix: 'a new porch', quit: 'The porch steps gave way at the {n} house', orig: 'It was the porch the house was built with', put: 'It was from', found: 'the porch steps rotted through', left: 'Everybody uses the back door.', broke: 'the steps are out', gone: 'the steps have been out', diary: 'Put my foot through the porch steps carrying the groceries. The eggs didn’t make it.' },
    { n: 'windows', did: 'put new windows in at the {n} house', again: 'The windows {f} put in at the {n} house won’t stay shut', own: '{0} put in new windows, one a night.', fix: 'new windows', quit: 'The windows at the {n} house let the cold in', orig: 'They were the original ones', put: 'They were from', found: 'the windows wouldn’t shut', left: 'There’s plastic taped over the bedroom one.', broke: 'letting the cold in', diary: 'Held a candle up to the bedroom window and it went right out.' }];
  const famN = (id) => ST.plural(ST.LN(id)) + '’'; ST.famN = famN; // "Kemps’"
  // Who did the work that went again: somebody by name, a man from Milford, a crew, or somebody who is gone now.
  const fixerW = (e, F) => (e.x.by === -1 ? 'that man from Milford' : e.x.by === -2 ? 'that crew' : e.x.by === -3 ? 'somebody' : F.p(e.w[e.w.length > 1 ? 1 : 0]));
  const DAYFULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const HAILSZ = ['quarters', 'walnuts', 'golf balls', 'hen’s eggs'], stsW = (a) => ST.list((a || []).slice()) || 'the edge of town';
  ST.stsW = stsW;
  // What a cold snap did to the furnaces and the pipes in town.
  const snapN = (e) => { const x = e.x || {}, a = []; if (x.n) a.push(nWord(x.n).toLowerCase() + (x.n === 1 ? ' furnace quit' : ' furnaces quit')); if (x.p) a.push(nWord(x.p).toLowerCase() + (x.p === 1 ? ' pipe burst' : ' pipes burst')); return a.length ? ' ' + a.join(' and ').replace(/^./, (c) => c.toUpperCase()) + '.' : ''; };
  Object.assign(TXT, {
    argue: (e, F, T) => oldArgue(e, F, T) + (e.x.sd != null ? ' ' + F.f(e.w[0]) + ' ' + said(e) + '.' : '') + (e.x.st >= 6 ? ' It came to a shove.' : e.x.st === 5 ? ' There were threats.' : e.x.end === 'walk' && P(e.x.by) ? ' ' + F.f(e.x.by) + ' walked out.' : e.x.end === 'sorry' && P(e.x.by) ? ' ' + F.f(e.x.by) + ' said sorry.' : ''),
    fire: (e, F, T) => (e.x.saved ? 'Fire broke out at ' + (e.x.name || (e.w.length ? 'the ' + ST.LN(e.w[0]) + ' home on ' + T.L[e.p].st : 'a house on ' + T.L[e.p].st)) + '.' + ' ' + ST.fireCauseW(e) : oldFire(e, F, T)),
    election: (e, F, T) => oldElection(e, F, T) + (e.x.prom ? ' ' + F.f(e.w[0]) + ' ran on a promise to ' + promText(e.x.prom) + '.' : ''),
    announce: (e, F, T) => oldAnnounce(e, F, T) + (e.x.prom ? ' ' + ST.pro(P(e.x.mayor), 'He') + ' promises to ' + promText(e.x.prom) + '.' : ''),
    expecting: (e, F) => (e.w.length > 1 ? F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' are' : F.p(e.w[0]) + ' is') + ' expecting a baby in ' + MONTHS[e.x.mo] + '.',
    low: (e, F) => F.p(e.w[0]) + ' hasn’t been ' + ST.pro(P(e.w[0]), 'himself') + ' lately, and is keeping away from people.',
    hurt: (e, F) => { const x = e.x || {}, l = x.ln >= 0 ? ' on line ' + D.MILLLINE[x.ln][0] + ' at the mill' : ' on the line at the mill', p = P(e.w[0]), t = HURTT[x.pt]; return F.p(e.w[0]) + (t ? t.replace('{his}', ST.pro(p, 'his')) + l + ': ' + (x.pt === 'back' ? 'a few weeks' : 'weeks') + ' off work.' : ' lost two fingers' + l + '.'); },
    unfit: (e, F) => F.p(e.w[0]) + ' couldn’t work the line anymore and was let go.',
    fading: (e, F) => F.p(e.w[0]) + '’s memory has started to go.',
    wander: (e, F) => (e.x && e.x.k === 'child' ? F.p(e.w[0]) + ' didn’t come home for supper.' : e.x && e.x.k === 'hunt' ? F.p(e.w[0]) + ' didn’t come back from deer camp.' : e.x && e.x.k && e.w[1] == null ? F.p(e.w[0]) + ' wasn’t in bed at three in the morning, and the front door stood open.' : F.p(e.w[0]) + ' was found walking Creek Rd at three in the morning.' + (e.w[1] != null ? ' ' + F.p(e.w[1]) + ' drove ' + him(P(e.w[0])) + ' home.' : '')),
    will: (e, F) => F.p(e.w[0]) + '’s will left ' + (e.x.house ? 'the house and ' : '') + 'most of what there was to ' + F.p(e.w[1]) + '.' + (e.x.sold ? ' ' + ST.pro(P(e.w[1]), 'He') + ' lives away, and put the house up for sale.' : '') + (e.x.cut ? ' ' + list(e.w.slice(2).map((id) => F.f(id))) + ' got nothing.' : ''),
    heirloom: (e, F) => F.p(e.w[0]) + ' wanted ' + (e.x.ph ? ST.photoW(ST.T.ei[e.x.ph]) : e.x.thing) + '. ' + F.p(e.w[1]) + ' kept it.',
    soldtruck: (e, F) => F.p(e.w[0]) + ' sold the ' + ST.truckMk(e.x.mk, e.x.y) + (e.x.to != null && P(e.x.to) ? ' to ' + F.p(e.x.to) : '') + ' to cover the bills.', // (x.to: who in town bought it, S20-C)
    loan: (e, F) => F.p(e.w[0]) + ' lent ' + F.p(e.w[1]) + ' ' + ST.cash(e.x.amt, e.d) + '.',
    repaid: (e, F) => F.p(e.w[0]) + ' paid ' + F.p(e.w[1]) + ' back the ' + ST.cash(e.x.amt, e.d) + '.',
    unpaid: (e, F) => F.p(e.w[0]) + ' asked ' + F.p(e.w[1]) + ' about the ' + ST.cash(e.x.amt, e.d) + '. It did not go well.',
    brokeword: (e, F) => { const k = e.x.pk, a = F.p(e.w[0]), b = e.w[1] != null ? F.p(e.w[1]) : ''; return k === 'sober' ? a + ' had promised ' + b + ' the drinking was over.' : k === 'keep' ? a + ' had promised ' + b + ' to keep ' + e.x.name + ' going.' : k === 'job' ? a + ' had told ' + b + ' that ' + e.x.name + ' would be ' + ST.pro(P(e.w[1]), 'hers') + ' someday.' : k === 'vote' ? a + (e.x.dir > 0 ? ' voted against ' + D.ISSUES[e.x.k] + ' after running on it.' : ' voted for ' + D.ISSUES[e.x.k] + ' after promising to stop it.') : a + ' broke a promise to ' + b + '.'; },
    groupnew: (e, F) => (e.x.k === 'vfd' ? 'The town formed a volunteer fire department, with ' + F.p(e.w[0]) + ' as chief.' : e.x.k === 'league' ? 'Little League started up, with ' + F.p(e.w[0]) + ' coaching.' : e.x.k === 'lodge' ? F.p(e.w[0]) + ' and a few others chartered the Lodge.' : e.x.k === 'aa' ? 'A meeting for people trying to stop drinking started on Tuesday nights in the church basement.' : F.p(e.w[0]) + ' started ' + e.x.n + '.'),
    groupend: (e) => e.x.n.replace(/^./, (c) => c.toUpperCase()) + ' stopped meeting' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + '.',
    grouplead: (e, F, T) => { const g = T.G[e.x.g]; return F.p(e.w[0]) + ' took over as ' + (g.k === 'vfd' ? 'fire chief' : g.k === 'choir' ? 'choir director' : g.k === 'league' ? 'Little League coach' : 'head of ' + D.GROUPS[g.k].n) + '.'; },
    dropped: (e, F) => F.p(e.w[0]) + ' was quietly dropped from ' + e.x.n + '.',
    saved: (e, F) => 'The volunteers got there in time. ' + F.p(e.w[0]) + ' went in first.',
    burglary: (e, F, T) => 'Someone broke into the ' + ST.LN(e.w[0]) + ' home on ' + T.L[e.p].st + ' and took ' + ST.cash(e.x.amt, e.d) + (e.x.tk ? ' and ' + ST.thingW(e.x, e.x.own, F.p) : '') + '.',
    questioned: (e, F) => F.p(e.w[0]) + ' was questioned about the ' + CASE[e.x.k] + '.',
    charged: (e, F) => F.p(e.w[0]) + ' was charged with ' + CRIME[e.x.k] + '.',
    verdict: (e, F) => (e.x.guilty ? 'A jury found ' + F.p(e.w[0]) + ' guilty of ' + CRIME[e.x.k] + ', ' + e.x.g + ' to ' + (e.x.n - e.x.g) + '.' : 'A jury cleared ' + F.p(e.w[0]) + ' of ' + CRIME[e.x.k] + '.'),
    cold: (e) => 'The ' + CASE[e.x.k] + ' case went cold.',
    confess: (e, F) => F.p(e.w[0]) + ' confessed to the ' + CASE[e.x.k] + '. ' + F.p(e.w[1]) + ' had been convicted of it.',
    dropout: (e, F) => F.p(e.w[0]) + ' quit school.',
    honor: (e, F) => 'Honor roll: ' + list(e.w.map((id) => F.p(id)).concat(e.x.n > e.w.length ? [(e.x.n - e.w.length) + ' more'] : [])) + '.',
    play: (e, F) => F.p(e.w[0]) + ' played the lead in the school play.',
    // Money in its year's dollars; an older year also says what that is now (R46).
    budget: (e) => (e.x.net < 0 ? 'The town ended the year ' + ST.cash(-e.x.net, e.d) + ' in the red.' : 'The town ended the year ' + ST.cash(e.x.net, e.d) + ' ahead.') + (ST.year(e.d) !== ST.year(ST.T.day) && Math.abs(e.x.net) >= 100 ? ' That is about ' + ST.cash(Math.abs(e.x.net), ST.T.day) + ' in today’s dollars.' : ''),
    cuts: (e, F) => 'The town cut a ' + e.x.role + ' to balance the budget. ' + F.p(e.w[0]) + ' was let go.',
    newstreet: (e) => 'The town paved ' + e.x.n + ' and laid out ' + e.x.lots + ' new lots.',
    emptied: (e) => e.x.n + ' of the ' + e.x.of + ' houses on ' + e.x.st + ' now stand empty.',
    tradition: (e) => 'The town kept ' + e.x.n + ' for the ' + ord(e.x.yrs) + ' year.',
    spent: (e) => 'The town spent ' + ST.cash(e.x.amt, e.d) + ' on ' + e.x.on + '.',
    nplant: (e) => 'The plant in Milford closed.' + (e.x.n ? ' ' + e.x.n + (e.x.n === 1 ? ' person' : ' people') + ' from here worked there.' : ''),
    nplantopen: () => 'The plant in Milford reopened.',
    nnews: (e) => e.x.t,
    rivalry: (e, F, T) => { const st = Math.abs(e.x.st); return T.name.split(' ')[0] + (e.x.win ? ' beat ' : ' lost to ') + e.x.n + ', ' + e.x.us + ' to ' + e.x.them + ST.gameWx(e) + (e.x.broke ? (e.x.win ? ', for the first time in ' + (e.x.broke + 1) + ' years' : ', ending ' + (/^(8|11|18)$/.test(String(e.x.broke)) || /^8\d$/.test(String(e.x.broke)) ? 'an ' : 'a ') + e.x.broke + '-year run') : st >= 2 ? ', ' + st + ' years running' : '') + '.'; },
    llseason: (e) => 'Little League finished ' + e.x.w + ' and ' + e.x.l + '.',
    cantata: (e) => e.x.n + ' voices sang the Christmas cantata.',
    visit: (e, F) => F.p(e.w[0]) + ' came home for Christmas.',
    sold: (e, F, T) => F.p(e.w[0]) + ' sold ' + his(P(e.w[0])) + ' house on ' + T.L[e.p].st + ' for ' + ST.cash(e.x.amt, e.d) + (e.x.k === 'wed' ? ' after the wedding' : '') + ', and the money went into the new household.',
    custody: (e, F) => { const n = e.w.length - 2, kids = e.w.slice(0, n), by = P(e.w[n]), par = by.sex === 'm' ? 'father' : 'mother'; return list(kids.map((id) => F.f(id))) + (e.x.mv ? ' went with their ' + par + ', ' : ' stayed with their ' + par + ', ') + F.p(e.w[n]) + '.' + ((e.x.wk != null ? e.x.wk : here(P(e.w[n + 1]))) ? ' ' + F.f(e.w[n + 1]) + ' gets them on weekends.' : ''); },
    separated: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' separated. One of them moved out.',
    reunited: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' got back together.',
    license: (e, F) => F.p(e.w[0]) + ' passed the driving test' + (e.x && e.x.n > 1 ? ' on the second try' : ' on the first try') + '.',
    fender: (e, F) => F.p(e.w[0]) + ' put ' + (e.w[1] != null ? F.f(e.w[1]) + '’s car' : 'the car') + ' into ' + e.x.w + '. Nobody was hurt.',
    calledin: (e, F) => F.p(e.w[0]) + ' called in the favor' + (e.x.d ? ' from ' + X.seasonOf(e.x.d) : '') + '. ' + F.f(e.w[1]) + ' ' + favorWhat(e) + '.',
    cleared: (e, F) => 'The Ledger put it on the front page: ' + F.p(e.w[0]) + ' did not do it. ' + ST.pro(P(e.w[0]), 'He') + ' was cleared of the ' + CASE[e.x.k] + (e.x.yrs >= 1 ? ' ' + (e.x.yrs === 1 ? 'a year' : e.x.yrs + ' years') + ' after the jury got it wrong' : ', not long after the jury got it wrong') + '.',
    homeplace: (e, F, T) => {
      const o = () => F.p(e.w[0]), st = T.L[e.p] ? T.L[e.p].st : 'the old street', kids = e.w.slice(1).map((id) => F.f(id));
      if (e.x.k === 'took') return F.f(e.w[1]) + ' took the home place on ' + st + ' when ' + o() + ' moved in with family' + (e.x.will ? ', as the will said' : '') + '.' + (kids.length > 1 ? ' ' + list(kids.slice(1)) + (kids.length > 2 ? ' had wanted it too.' : ' had wanted it too.') : '');
      if (e.x.k === 'argue') return o() + '’s children could not agree about the house on ' + st + '. It stands empty while ' + list(kids) + ' argue over it.';
      if (e.x.k === 'bought') return F.f(e.w[1]) + ' bought out ' + (kids.length > 1 ? list(kids.slice(1)) : 'the others') + ' and moved into the home place on ' + st + (e.x.yrs ? ', after ' + (e.x.yrs === 1 ? 'a year' : e.x.yrs + ' years') + ' of arguing' : '') + '.';
      return o() + '’s house on ' + st + ' was sold' + (e.x.amt ? ' for ' + ST.cash(e.x.amt, e.d) : '') + (e.x.yrs ? ', after ' + (e.x.yrs === 1 ? 'a year' : e.x.yrs + ' years') + ' of arguing' : '') + ', and the money split between ' + (kids.length ? list(kids) : 'the children') + '.';
    }
  });
  // ---------- animals (S13-A) ----------
  // He, him or his for an animal, or for an event about one (x.sx): the ones from before S13 were "he" for a dog, "she" for a cat.
  ST.apro = (a, form) => { const m = a && a.sx ? a.sx === 'm' : !a || (a.k !== 'cat' && a.a !== 'cat'); return (ST.MARK ? '⟦o⟧' : '') + { he: m ? 'he' : 'she', him: m ? 'him' : 'her', his: m ? 'his' : 'her', He: m ? 'He' : 'She', His: m ? 'His' : 'Her' }[form]; }; // (the mark: tests/text.js, not a person's)
  // What it is: "yellow lab mix", "gray tabby cat", "brown quarter horse". plain: without the coat ("lab mix").
  ST.coatOf = (a) => { const c = ST.D.BREEDS[a.br][4].split(','); return c[Math.floor(ST.hashK(ST.T.seed, a.uid || 'a' + a.an, 'coat') * c.length)]; };
  ST.breedW = (a, plain) => { const b = ST.D.BREEDS[a.br], coat = ST.coatOf(a); return (plain || b[0].indexOf(coat) === 0 || coat === 'cream' ? '' : coat + ' ') + b[0] + (b[1] === 'cat' ? ' cat' : '') + (a.mx ? ' mix' : ''); };
  // Its young: a puppy, a kitten, a foal.
  const BABYW = { dog: 'puppy', cat: 'kitten', horse: 'foal' };
  ST.animalKind = (a, day) => ((day != null ? day : ST.T.day) - a.b < 300 ? BABYW[a.k] : a.k);
  const yrsOld = (n) => (n < 1 ? 'not a year old' : n === 1 ? 'a year old' : n + ' years old');
  // What it weighs this month, in pounds: its breed's, give or take, he a little more than she, by how it has been eating.
  ST.animalLb = (a) => { const T = ST.T, g = Math.min(1, 0.12 + (((a.d || T.day) - a.b) / (a.k === 'horse' ? 1300 : 420)) * 0.88); return Math.max(1, Math.round(ST.D.BREEDS[a.br][2] * (0.88 + ST.hashK(T.seed, a.uid, 'size') * 0.24) * (a.sx === 'm' ? 1.05 : 0.95) * g * a.bd[0] / 100)); };
  // An animal, with where it came from: "Duke, 9, yellow lab mix, the stray from the blizzard of 2029".
  ST.petFrom = (x) => {
    const by = x.by != null && x.by >= 0 && P(x.by) ? P(x.by).fn : '', y = x.g ? ST.year(x.g) : 0;
    return { blizzard: 'the stray from the blizzard' + (y ? ' of ' + y : ''), litter: 'from ' + (x.f ? 'the ' + x.f + ' litter' : 'a farm litter') + (y ? ', ' + y : ''), shelter: 'from the shelter in Milford' + (y ? ', ' + y : ''), porch: 'came to the porch' + (y ? ' in ' + y : '') + ' and stayed', gift: 'a Christmas present' + (y ? ', ' + y : '') + (by ? ' for ' + by : ''), stray: 'a stray ' + (by || 'one of them') + ' brought home' + (y ? ' in ' + y : ''), bought: 'bought ' + (x.k === 'horse' ? 'at the sale' : 'from a breeder') + ' in Milford' + (y ? ', ' + y : ''), born: 'born at home' + (x.b ? ', ' + ST.year(x.b) : ''), came: 'came to town with ' + (by || 'the family') + (y ? ' in ' + y : '') }[x.w] || '';
  };
  ST.petLine = (x) => { const how = ST.petFrom(x); return x.n + ', ' + (ST.animalAge(x) < 1 ? 'a ' + ST.animalKind(x) : ST.animalAge(x)) + ', ' + ST.breedW(x) + (how ? ', ' + how : ''); };
  // How they came, who took them in, and who took it hardest when they died.
  const oldPet = TXT.pet, an1 = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
  TXT.pet = (e, F, T) => {
    const x = e.x || {}, now = x.sx != null, him = ST.apro(x, 'him'), sort = now && x.br != null ? an1(ST.breedW(x) + (x.a === 'horse' || (x.w !== 'litter' && x.w !== 'gift' && x.w !== 'bought') ? '' : ' ' + BABYW[x.a])).replace(' cat kitten', ' kitten') : an1(x.w === 'litter' || x.w === 'gift' ? BABYW[x.a] || x.a : x.a), nm = now ? ' and named ' + him + ' ' : ' and named it ';
    if (x.k === 'got') {
      const how = { blizzard: ' took in ' + (now ? sort + ' out of' : 'a stray ' + x.a + ' during') + ' the blizzard' + nm, litter: ' brought home ' + sort + ' from ' + (x.f ? 'the ' + x.f + ' litter' : 'a farm litter') + nm, shelter: ' brought home ' + sort + ' from the shelter in Milford, called ', porch: ' found ' + sort + ' on the porch that wouldn’t leave. ' + (now ? ST.apro(x, 'His') + ' name is ' : 'It’s called '), gift: ' got ' + sort + ' for Christmas' + nm, bought: ' bought ' + sort + ' in Milford' + nm, came: ' moved to town with ' + sort + ' named ' }[x.w] || ' got ' + an1(x.a) + ' named ';
      return F.p(e.w[0]) + how + x.n + '.';
    }
    const own = e.w[0] != null && P(e.w[0]) ? P(e.w[0]) : null, of = (id) => F.p(id) + '’s ' + x.a + ', ' + x.n;
    if (x.k === 'took') return F.p(e.w[0]) + ' took in ' + of(e.w[1]) + '.';
    if (x.k === 'shelter') return of(e.w[0]) + ', went to the shelter in Milford. Nobody here could take ' + him + '.';
    if (x.k === 'loose') return 'Nobody took in ' + of(e.w[0]) + '. ' + ST.apro(x, 'He') + ' was seen out by the road, on ' + ST.apro(x, 'his') + ' own.';
    if (x.k === 'sold') return own && !own.d && ST.here(own) ? F.p(e.w[0]) + ' sold ' + x.n + ', the horse. There was nowhere to keep ' + him + '.' : of(e.w[0]) + ', was sold.';
    if (x.k === 'died') { const s = oldPet(e, F, T), from = x.g && x.w === 'blizzard' ? ' ' + cap(x.n) + ' was the stray from the blizzard of ' + ST.year(x.g) + '.' : x.g && x.w === 'stray' ? ' ' + x.n + ' was the stray brought home in ' + ST.year(x.g) + '.' : ''; return s + from + (x.hard != null && e.w[1] != null ? ' ' + F.f(e.w[1]) + ' took it hardest.' : ''); }
    return oldPet(e, F, T);
  };
  // The last months and the last day (D51), pining (D45), and what the next family finds out back.
  const agoW = (d) => (d < 11 ? 'a week' : d < 18 ? 'two weeks' : d < 25 ? 'three weeks' : 'a month'), slow = (e) => { const n = e.x.fl ? e.d - e.x.fl : 0; return n > 20 ? ' ' + ST.apro(e.x, 'He') + ' had been slowing down since ' + ST.MONTHS[ST.ymd(e.x.fl).m] + '.' : ''; };
  ST.MONTHS = MONTHS;
  Object.assign(TXT, {
    failing: (e, F) => { const x = e.x, own = F.p(e.w[0]) + '’s ' + x.a + ', ' + x.n + ',', he = ST.apro(x, 'He'), his = ST.apro(x, 'his'); return x.il ? own + ' is sick. ' + he + (x.a === 'horse' ? ' hasn’t touched ' + his + ' hay' : ' hasn’t eaten') + ' in two days.' : own + (x.a === 'horse' ? [' is off ' + his + ' feed. ' + he + ' stands by the gate all day.', ' hardly gets up in the mornings now.', ' has gone thin, and slow to the fence.'] : x.a === 'cat' ? [' can’t make the jump to the windowsill anymore.', ' sleeps all day by the stove now, and hardly eats.', ' has gone thin, and quiet.'] : [' can’t make the stairs anymore.', ' doesn’t get up when the door opens now.', ' stops halfway down the block now, and looks back at the house.'])[x.v || 0]; },
    diedold: (e, F) => { const x = e.x, w = e.w.length > 1 ? e.w[1] : e.w[0]; return F.p(e.w[0]) + '’s ' + x.a + ', ' + x.n + ', died at home, ' + yrsOld(x.yrs) + '.' + slow(e) + (e.w.length > 1 ? ' ' + F.f(w) + ' found ' + ST.apro(x, 'him') + ' in the morning.' : ''); },
    putdown: (e, F) => { const x = e.x, him = ST.apro(x, 'him'); return (x.a === 'horse' ? F.p(e.w[0]) + ' had the vet out' + (e.p >= 0 ? '' : ' from Milford') + ' for ' + x.n + ', the horse. It was time.' : F.p(e.w[0]) + (x.vb ? ' let ' + x.n + ', the ' + x.a + ', go at the vet’s, and held on to ' + him + ' until it was over.' : ' drove ' + x.n + ', the ' + x.a + ', to the vet' + (e.p >= 0 ? '' : ' in Milford') + ' for the last time.')) + ' ' + ST.apro(x, 'He') + ' was ' + yrsOld(x.yrs) + '.' + (e.w.length > 1 ? (x.a === 'horse' ? (x.g ? ' ' + F.f(e.w[1]) + ' held the halter.' : ' ' + F.f(e.w[1]) + ' stayed in the house.') : x.g ? ' ' + F.f(e.w[1]) + ' went along, and held ' + him + '.' : ' ' + F.f(e.w[1]) + ' stayed home.') : ''); },
    hitbycar: (e, F) => { const x = e.x; return x.lost ? F.p(e.w[0]) + '’s dog, ' + x.n + ', was on ' + ST.apro(x, 'his') + ' way home when a truck came along Route 9. ' + ST.apro(x, 'He') + ' had been gone ' + (x.lost > 1 ? numS(x.lost) + ' days' : 'one night') + ', and was ' + yrsOld(x.yrs) + '.' : F.p(e.w[0]) + '’s dog, ' + x.n + ', chased one car too many on ' + x.st + '. ' + ST.apro(x, 'He') + ' was ' + yrsOld(x.yrs) + '.'; },
    foundgrave: (e, F) => { const x = e.x; return F.p(e.w[0]) + ' found a little wood cross ' + ['under the lilac', 'by the back fence', 'under the clothesline'][x.v || 0] + ': ' + x.n + (x.y0 === x.y1 ? ', ' + x.y0 : ', ' + x.y0 + ' to ' + x.y1) + '.'; },
    pining: (e, F) => { const x = e.x, q = P(e.w[0]), at = x.a === 'horse' ? 'waits at the gate' : x.a === 'cat' ? 'sits in the window' : 'goes to the window'; return (x.dead ? F.p(e.w[0]) + ' has been dead ' + agoW(x.d) : x.d ? F.p(e.w[0]) + ' has been gone ' + agoW(x.d) : F.p(e.w[0]) + ' is gone') + '. ' + x.n + (x.a === 'horse' ? ', the horse,' : ', the ' + x.a + ',') + ' still ' + at + (x.hr >= 0 ? ' at ' + ST.clock(x.hr) : ' every evening') + ', waiting for ' + ST.pro(q, 'him') + '.'; }
  });
  // Litters, and who gets the dog (S18-A, D52, D54). A pup of a dog's, a kitten of a cat's.
  const HURTT = { back: ' hurt {his} back', arm: ' broke an arm', wrist: ' broke a wrist', leg: ' broke a leg', knee: ' hurt a knee' }; // (an injury at the mill that heals, S22-A)
  const commaN = ST.commaN = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
  const PUPS = (k, n) => (k === 'cat' ? 'kitten' : 'pup') + (n === 1 ? '' : 's'), numS = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n); ST.PUPS = PUPS; ST.numS = numS;
  // Why it had to find another home, said about whoever it lived with: F.f of them, and what happened.
  const WHYH = { death: 'died', jail: 'went to jail', home: 'moved into the nursing home', college: 'went off to college', service: 'joined the service', left: 'left town' };
  Object.assign(TXT, {
    litter: (e, F) => { const x = e.x, own = x.fw != null && x.fw >= 0 && P(x.fw) ? F.f(x.fw) + '’s ' + x.a : ''; return F.p(e.w[0]) + '’s ' + x.a + ', ' + x.n + ', had ' + numS(x.c) + ' ' + PUPS(x.a, x.c) + '. ' + (x.fa >= 0 ? 'The father is ' + (x.fh ? (x.f || 'a stray') + ', from the same house' : x.f ? x.f + (own ? ', ' + own : '') : 'a stray') + '.' : 'Nobody saw the father.'); },
    pupto: (e, F) => { const x = e.x; return F.p(e.w[0]) + (x.keep ? ' kept' : ' took') + ' one of ' + x.m + '’s ' + PUPS(x.a, 2) + ' and named ' + ST.apro(x, 'him') + ' ' + x.n + '.'; },
    pupsgone: (e, F) => { const x = e.x; return F.p(e.w[0]) + ' drowned ' + (x.c === 1 ? 'the last of ' + x.n + '’s ' + PUPS(x.a, 2) : numS(x.c) + ' of ' + x.n + '’s ' + PUPS(x.a, 2)) + '. Nobody asked where they went.'; },
    rehomed: (e, F) => {
      const x = e.x, a = x.n + ', the ' + x.a + ',', He = ST.apro(x, 'He'), o = e.w[e.w.length - 1], two = x.why === 'divorce' ? ' when ' + F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' divorced. ' : x.why === 'apart' ? ' when ' + F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' split up. ' : '';
      if (two) return a + (x.to === 'gone' ? ' left town' : ' got a new home') + two + F.f(e.w[0]) + ' took ' + ST.apro(x, 'him') + '.';
      const why = ' when ' + F.p(o) + ' ' + (WHYH[x.why] || WHYH.left) + '.';
      return x.to === 'home' ? a + ' went to ' + F.p(e.w[0]) + why : x.to === 'shelter' ? a + ' went to the shelter in Milford' + why + ' Nobody here could take ' + ST.apro(x, 'him') + '.' : 'Nobody took ' + x.n + ', the ' + x.a + ',' + why + ' ' + He + ' was seen out by the road, on ' + ST.apro(x, 'his') + ' own.';
    },
    walkedback: (e, F) => { const x = e.x; return x.n + ', ' + F.p(e.w[0]) + '’s ' + x.a + ', ' + (x.t === 1 ? 'walked back to the old house on ' + x.st + '.' : 'turned up at the old house on ' + x.st + ' again.') + (e.w.length > 1 ? ' ' + F.f(e.w[1]) + [' gave {h} some water and called.', ' found {h} asleep on the porch.', ' drove {h} home.', ' let {h} sleep by the door till morning.'][((x.t || 1) - 1 + (x.an || 0)) % 4].replace('{h}', ST.apro(x, 'him')) : x.e ? ' Nobody lives there now.' : ''); }
  });
  Object.assign(CAT, { litter: 'family', pupto: 'family', pupsgone: 'trouble', rehomed: 'family', walkedback: 'family' });
  // The vet and the choice, and the dog that got out (S18-B, D50, D53). ST.billW(x): what the money is for, "Sadie’s leg".
  const ILLW = { 'a lump': 'lump', 'bad kidneys': 'kidneys', 'bad hips': 'hips', 'bad eyes and a fall': 'eyes', 'a bad heart': 'heart', 'a bad back': 'back', 'a twisted stomach': 'stomach', colic: 'colic', 'bad feet': 'feet' };
  ST.billW = (x) => x.n + '’s ' + (x.leg ? 'leg' : ILLW[ST.D.BREEDS[x.br][6]] || 'operation');
  // One of a few ways to say the same thing, always the same one for the same event.
  const vary = (e, x, L) => L[Math.floor(ST.hash(e.d, e.w[0] || 0, x.an || x.to || 0) * L.length) % L.length];
  // Where a lost dog is or was: l the lot, k 0 near home (ln whose porch, ft how far), 1 out by Route 9, 2 somewhere in town.
  const FEET = ['Thirty', 'Forty', 'Fifty', 'Sixty'], HIDE = { park: 'in the brush down at the park', cemetery: 'asleep behind the stones at the cemetery', church: 'under the back steps of the church', school: 'under the bleachers at the school', mill: 'under the loading dock at the mill', trailer: 'under a trailer on Creek Rd' };
  ST.hideW = (l, k, ln, ft, F, own) => (k === 1 ? 'out by Route 9' : k === 0 ? 'under ' + (own ? own + ' own' : ln ? 'the ' + ST.plural(ln) + '’' : 'an empty house’s') + ' porch, ' + FEET[ft || 0].toLowerCase() + ' feet from ' + (own ? 'the dog’s home' : 'home') : (l && HIDE[l.k]) || (l ? 'out behind ' + ST.plName(l) : 'on the far side of town'));
  Object.assign(TXT, {
    vetbill: (e, F) => {
      const x = e.x, w = P(e.w[0]), him = ST.apro(x, 'him'), who = e.p >= 0 ? 'The vet' : x.leg ? 'The vet in Milford' : 'Doc ' + ST.vetDoc(e.d) + ' from Milford', fam = w ? 'The ' + ST.plural(w.ln) : 'The family', poor = !x.pa && x.sv < x.amt + 400;
      return who + ' looked at ' + F.p(e.w[0]) + '’s ' + x.a + ': ' + ST.cash(x.amt, e.d) + ' for ' + ST.billW(x) + '. ' + fam + ' had ' + (x.sv >= 20 ? ST.cash(x.sv, e.d) + (x.pa ? ' to spare' : '') : 'nothing put by') + '. '
        + (x.do === 'pay' ? (x.pa === 2 ? 'They took the rest out of their savings.' : 'They paid it.') : x.do === 'kin' ? (x.sv >= x.amt ? 'They borrowed some of it in the family.' : 'They borrowed the rest in the family.') : x.do === 'bank' ? (x.sv >= x.amt ? 'The bank lent them some of it.' : 'The bank lent them the rest.') : x.do === 'home' ? 'They took ' + him + ' home and made ' + him + ' comfortable.' : poor ? 'It couldn’t be done.' : 'They talked it over in the truck, and said no.') + (x.ok === 0 ? ' It didn’t help.' : '');
    },
    lostdog: (e, F) => { const x = e.x, own = x.n + ', ' + F.p(e.w[0]) + '’s dog, got out'; return x.why === 'july4' ? own + ' during the fireworks.' : x.why === 'storm' ? own + vary(e, x, [' in the storm. It was the thunder.', ' in the storm. The gate was open by morning.', ' when the thunder started, and kept running.', ' in the storm. There was a hole under the fence.', ' in the storm, through the screen door.']) : x.kd === e.w[0] ? F.p(e.w[0]) + ' left the gate open, and ' + x.n + ', the dog, got out.' : own + '. ' + (P(x.kd) ? F.f(x.kd) : 'Somebody') + ' had left the gate open.'; },
    founddog: (e, F) => {
      const x = e.x, o = e.w.length > 1 ? e.w[1] : e.w[0], q = P(o), days = numS(x.days) + ' days'; if (x.self) return x.n + ', ' + F.p(e.w[0]) + '’s dog, came home on ' + ST.apro(x, 'his') + ' own after ' + days + ', thin and covered in mud.';
      return F.p(o) + ' found ' + x.n + (o === e.w[0] ? '' : ', ' + F.p(e.w[0]) + '’s dog,') + ' ' + ST.hideW(ST.T.L[e.p], x.k, x.ln, x.ft, F, o !== e.w[0] && q && q.ln === x.ln ? ST.pro(q, 'his') : '') + '.' + (x.days > 1 ? ' ' + ST.apro(x, 'He') + ' had been gone ' + days + '.' : '');
    },
    tstorm: () => 'Thunder all evening, the kind that shakes the windows.',
    fourth: () => 'The Fourth of July went off with a bang, and went on until midnight.'
  });
  Object.assign(CAT, { vetbill: 'money', lostdog: 'family', founddog: 'family', tstorm: 'weather', fourth: 'town' });
  // Bad blood over a dog, the shelter in Milford, the officer and the town dog (S18-C, D55, D56).
  ST.acoW = (d) => (ST.year(d) < 1980 ? 'dog warden' : 'animal control officer');
  const overW = (x) => (x.why === 'hens' ? 'the hens' : x.why === 'wreck' ? 'the wreck' : 'the dog bite'), nnW = (x) => list(x.nn.map((r) => r[0]));
  Object.assign(TXT, {
    dogbite: (e, F) => {
      const x = e.x || {}, o = F.p(e.w[0]) + '’s dog' + (x.n ? ', ' + x.n + ',' : ''), k = P(e.w[1]), him = k ? ST.pro(k, 'him') : 'them';
      return (x.how === 'bike' ? o + ' went after ' + F.p(e.w[1]) + '’s bike on ' + x.st + ' and bit ' + him + '.' : o + ' bit ' + F.p(e.w[1]) + (x.how === 'walk' ? ' out on the walk, on ' + x.st + '.' : '.')) + (x.nf ? ' There was no fence.' : '')
        + (x.sorry ? ' ' + F.f(e.w[0]) + ' paid the doctor.' : '') + (x.of != null && P(x.of) ? ' ' + F.p(x.of) + ', the ' + ST.acoW(e.d) + ', wrote it up.' : '');
    },
    barking: (e, F) => { const x = e.x, of = e.w.length > 2 && P(e.w[2]) ? ' ' + F.p(e.w[2]) + ', the ' + ST.acoW(e.d) + ', drove out to have a word.' : ''; return F.p(e.w[0]) + ' called about the ' + ST.plural(x.ln) + '’ dog' + (x.t > 1 ? ' again.' : ', ' + x.n + ', barking half the night.') + (x.t === 3 ? ' That makes three times.' + of : ''); },
    henskilled: (e, F) => { const x = e.x; return F.p(e.w[0]) + '’s ' + ST.D.BREEDS[x.br][0] + ' killed ' + numS(x.c) + ' of ' + F.p(e.w[1]) + '’s hens. ' + F.f(e.w[0]) + (x.sorry ? ' paid for them.' : ' never said a word about it.'); },
    claim: (e, F) => F.p(e.w[0]) + ' took ' + F.p(e.w[1]) + ' to small claims court over ' + overW(e.x) + ', for ' + ST.cash(e.x.amt, e.d) + '.',
    // (The sum is the one they went to court over, in the money of that day, whatever year it is by the verdict.)
    claimdone: (e, F) => { const x = e.x, c = (e.c || []).map((i) => ST.T.ei[i]).find((y) => y && y.k === 'claim'), d0 = c ? c.d : e.d; return x.won ? 'The judge in Cedar Ridge heard both sides about ' + overW(x) + '. ' + F.p(e.w[1]) + ' owes ' + F.p(e.w[0]) + ' ' + ST.cash(x.amt, d0) + (x.pd >= x.amt ? ', and paid it.' : x.pd > 0 ? ', and could pay ' + ST.cash(x.pd, d0) + ' of it.' : ', and doesn’t have it.') : 'The judge in Cedar Ridge heard both sides about ' + overW(x) + ', and ' + F.p(e.w[1]) + ' owes ' + F.p(e.w[0]) + ' nothing.'; },
    fenced: (e, F) => F.p(e.w[0]) + ' put up a fence on ' + e.x.st + '. ' + e.x.n + ' stays behind it now.',
    pickedup: (e, F) => F.p(e.w[0]) + ', the ' + ST.acoW(e.d) + ', caught a stray dog and drove ' + ST.apro(e.x, 'him') + ' to the shelter in Milford.' + (e.w.length > 1 ? ' ' + F.p(e.w[1]) + ' saw it, and isn’t speaking to ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'him') : 'them') + '.' : ''),
    pethome: (e, F) => F.p(e.w[0]) + ' took ' + e.x.n + ' home from the shelter.' + (e.x.days > 20 ? ' ' + ST.apro(e.x, 'He') + ' had been there ' + e.x.days + ' days.' : ''),
    shelterend: (e) => 'Nobody came to the shelter in Milford for ' + e.x.n + ', the ' + e.x.a + '. After ' + e.x.days + ' days they put ' + ST.apro(e.x, 'him') + ' down.',
    tookhome: (e, F) => 'Nobody came for ' + e.x.n + ', the ' + e.x.a + ', and the time at the shelter was up. ' + F.p(e.w[0]) + ' took ' + ST.apro(e.x, 'him') + ' home and told nobody.',
    towndog: (e) => 'A stray has been hanging around Main St. Everybody calls ' + ST.apro(e.x, 'him') + ' something different' + (e.x.nn.length > 1 ? ': ' + nnW(e.x) : '') + '.',
    towndogdied: (e) => 'The town dog died. ' + (e.x.nn.length > 1 ? 'Nobody agrees what ' + ST.apro(e.x, 'his') + ' name was. The council minutes say ' + e.x.on + '.' : 'Everybody called ' + ST.apro(e.x, 'him') + ' ' + e.x.n + '.')
  });
  Object.assign(CAT, { dogbite: 'trouble', barking: 'trouble', henskilled: 'trouble', claim: 'trouble', claimdone: 'trouble', fenced: 'family', pickedup: 'town', pethome: 'family', shelterend: 'loss', tookhome: 'family', towndog: 'town', towndogdied: 'town' });
  ST.TXTSOFT.shelterend = (e) => 'Nobody came to the shelter in Milford for ' + e.x.n + ', the ' + e.x.a + '.';
  ST.TXTSOFT.pupsgone = (e, F) => F.p(e.w[0]) + ' got rid of ' + e.x.n + '’s ' + PUPS(e.x.a, 2) + '. Nobody asked where they went.';
  // The walk (D46), an animal that helped, and the dog that knows (D47), and a cat with two homes (D49): S13-C.
  Object.assign(TXT, {
    walkfriends: (e, F) => { const x = e.x; return F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' have nothing in common but a ' + ST.clock(x.hr) + ' walk. ' + (x.n === x.n2 ? 'Two dogs, both named ' + x.n + ',' : x.n + ' and ' + x.n2) + ' saw to the rest.'; },
    tippedback: (e, F) => 'Since ' + e.x.n + ' died, ' + F.p(e.w[0]) + ' hasn’t been right again.',
    noticed2: (e, F) => { const x = e.x, him = P(e.w[e.w.length - 1]); return (x.kid ? F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' that ' + x.n + ', the dog,' : F.p(e.w[0]) + ' noticed that ' + x.n + ', the ' + him.ln + ' family’s dog,') + ' goes under the porch every time ' + (x.kid ? F.f(him.id) : F.p(him.id)) + ' comes home.'; },
    twohomes: (e, F) => { const x = e.x; return x.n + ', ' + F.p(e.w[0]) + '’s cat, is ' + x.n2 + ' at the ' + ST.plural(x.ln) + '’. ' + (x.n === x.n2 ? '' : 'Both families think ' + ST.apro(x, 'he') + '’s theirs.'); }
  });
  Object.assign(CAT, { walkfriends: 'family', tippedback: 'loss', noticed2: 'trouble', twohomes: 'family' });
  Object.assign(CAT, { failing: 'family', diedold: 'loss', putdown: 'loss', hitbycar: 'loss', foundgrave: 'family', pining: 'family' });
  Object.assign(CAT, { expecting: 'family', low: 'loss', hurt: 'loss', unfit: 'work', fading: 'loss', wander: 'loss', will: 'family', heirloom: 'family', soldtruck: 'money', loan: 'money', repaid: 'money', unpaid: 'money', brokeword: 'trouble', groupnew: 'town', groupend: 'town', grouplead: 'town', dropped: 'gossip', saved: 'town', burglary: 'trouble', questioned: 'trouble', charged: 'trouble', verdict: 'trouble', cold: 'trouble', confess: 'trouble', dropout: 'school', honor: 'school', play: 'school', budget: 'money', cuts: 'money', newstreet: 'town', emptied: 'town', tradition: 'town', nplant: 'work', nplantopen: 'work', nnews: 'town', rivalry: 'school', llseason: 'school', cantata: 'town', visit: 'family', spent: 'town', sold: 'money', custody: 'family', separated: 'love', reunited: 'love', license: 'family', fender: 'family', calledin: 'family', cleared: 'trouble', homeplace: 'family' });
  // Sayings (S17-A, D40), and how far an argument climbed (D29).
  ST.phrase = (T, id) => (T.P[id] ? pullA(T.P[id].fn) : 'pulling a stunt');
  const pullA = (n) => 'pulling a' + (/^[AEIOU]/.test(n) && !/^(Eu|Un)/.test(n) ? 'n ' : ' ') + n;
  const slipT = (e) => { const p = P(e.w[0]); return D.SLIPW[e.x.k][0].replace('{his}', his(p)); };
  Object.assign(TXT, {
    slip: (e, F) => F.p(e.w[0]) + ' ' + slipT(e) + '.',
    saying: (e, F, T) => 'People have started saying “' + ST.phrase(T, e.w[0]) + '.” It means ' + D.SLIPW[e.x.k][1] + ', like ' + F.p(e.w[0]) + '.'
  });
  Object.assign(CAT, { slip: 'town', saying: 'gossip' });
  // Two people and a live saying, in a talk: { ev, x: [line, answer, line] }, or null. Never to the one it is named for, or their family.
  ST.sayTalk = (T, a, b, day) => {
    const L = (T.say || []).filter((s) => s[3] <= day && (!s[5] || s[5] > day) && T.P[s[2]] && a.id !== s[2] && b.id !== s[2] && !ST.kin(a, T.P[s[2]]) && !ST.kin(b, T.P[s[2]]) && T.ei[s[1]]); if (!L.length) return null;
    const s = L[Math.floor(ST.hash(a.id, b.id, day + 64) * L.length)], p = T.P[s[2]], o = T.ei[s[1]], line = D.SLIPW[s[0]][2].replace('a {n}', pullA(p.fn).slice(8)), age = (q) => (day - q.b) / 365.25, knew = (q) => age(q) >= 30 && (p.d || p.aw ? ((p.d || p.aw) - q.b) / 365.25 > 12 : true) && (q.arr || 0) <= (p.d || p.aw || day);
    return { ev: o.i, x: knew(b) ? [line, here(p) && ST.hash(a.id, b.id, day + 65) < 0.5 ? p.fn + ' is never going to live that down.' : (o.d - b.b) / 365.25 > 12 && (b.arr || 0) <= o.d ? 'I remember that day.' : 'I’ve heard the story.'] : knew(a) && age(b) < 30 ? [line, 'Who’s ' + p.fn + '?', 'Never mind. Before your time.'] : [line, 'People say that. Was there a ' + p.fn + '?', 'There must have been.'] };
  };
  // Old injuries, what goes around, and putting off the doctor (S16-B, D4, D5).
  ST.CGW = (k) => D.CATCH[k].w;
  const CGO = { flu: 'Flu is going around.', cold: 'A cold is going around.', pox: 'Chickenpox is going around the school.', measles: 'There’s measles at the school.' };
  const CGOV = { flu: 'The flu went around.', cold: 'A cold went around.', pox: 'Chickenpox went around the school.', measles: 'There was measles at the school.' };
  const PUTW = { cancer: ['it was only the heat', 'it was nothing', 'it would pass'], 'a bad heart': ['it was the stairs', 'it was something they ate', 'it was only the heat'], 'lung trouble': ['it was the dust', 'it was only a cold', 'it was the season'], 'kidney failure': ['it was the long days', 'it was only being tired', 'it would pass'] };
  Object.assign(TXT, {
    flu: (e, F, T) => { const on = (T.cgs || []).some((s) => s.ev === e.i), n = e.x.n; return (on || T.day - e.d < 14 ? CGO : CGOV)[e.x.k] + (n > 1 ? ' ' + n + (on ? ' people have had it so far.' : ' people had it before it was over.') : ''); },
    caught: (e, F) => { const x = e.x; return x.k === 'pneu' ? 'The flu went to ' + F.p(e.w[0]) + '’s lungs. It’s pneumonia.' : e.w.length > 1 ? F.p(e.w[0]) + ' caught ' + ST.CGW(x.k) + ' from ' + F.p(e.w[1]) + ({ class: ' at school', work: ' at work', church: ' at church' }[x.at] || '') + '.' : F.p(e.w[0]) + ' came down with ' + ST.CGW(x.k) + '.'; },
    putoff: (e, F, T) => { const p = P(e.w[0]), L = PUTW[e.x.k], w = e.x.k === 'lung trouble' && p.job && p.job.pl === T.millId ? 'it was the mill dust' : L[Math.floor(ST.hashK(T.seed, p.id, e.d, 'puts') * L.length)].replace('they ate', ST.pro(p, 'he') + ' ate'); return F.p(p.id) + ' kept saying ' + w + '.'; },
    replaced: (e, F) => { const x = e.x, p = P(e.w[0]), o = (e.c || []).map((i) => ST.T.ei[i])[0]; return F.p(p.id) + ' had the ' + (x.side ? x.side + ' ' : '') + x.part + ' replaced in Milford.' + (o ? ' ' + ST.pro(p, 'He') + ' hurt it in ' + ST.year(o.d) + '.' : ''); }
  });
  Object.assign(CAT, { flu: 'town', caught: 'family', putoff: 'family', replaced: 'family' });
  // The list on the fridge, habits, and what people notice about each other (S16-C, D8, D7, D10).
  const oldN2 = TXT.noticed2, NTC = {
    thin: (a, b, p) => (p.t ? a + ' thinks ' + b + ' looks sick.' : a + ' noticed ' + b + ' had lost weight, and sent some supper over.'),
    cough: (a, b, p) => (p.t ? a + ' thinks ' + b + ' looks sick. It’s the cough.' : a + ' told ' + b + ' to see somebody about that cough.'),
    limp: (a, b) => a + ' noticed ' + b + ' limping, and carried the heavy end.',
    drink: (a, b, p) => (p.t ? a + ' noticed how much ' + b + ' is drinking.' : a + ' noticed how much ' + b + ' is drinking, and asked how things were at home.'),
    eye: (a, b) => a + ' noticed ' + b + '’s black eye, and didn’t believe the story that went with it.',
    flinch: (a, b, p) => a + ' noticed a child from the ' + p.ln + ' house flinch when a door slammed.'
  };
  // Why now (e.x.w), a few ways each. Somebody's funeral is named.
  const SMW = {
    baby: () => [' There’s a baby in the house now.', ' Not with a baby in the house.', ' The baby coughed once, and that was that.'], ill: (n, h) => [' The doctor didn’t have to say it twice.', ' It was the doctor, or ' + h + ' own lungs. One of them got through.', ' It took a scare.'],
    dead: (n, h) => (n ? [' It took ' + n + '’s funeral.', ' ' + n + '’s funeral did it.', ' It was after they buried ' + n + '.'] : [' It took a funeral.'])
  };
  const goneOf = (e, p) => { const c = (e.c || []).map((i) => ST.T.ei[i]).find((y) => y && (y.k === 'death' || y.k === 'funeral')), q = c && P(c.w[0]); return q && q !== p ? q : null; };
  const smW = (e, F) => { const p = P(e.w[0]), g = goneOf(e, p), L = SMW[e.x.w] ? SMW[e.x.w](g ? F.p(g.id) : '', ST.pro(p, 'his')) : ['']; return L[Math.floor(ST.hashK(ST.T.seed, p.id, e.d, 'quit') * L.length)]; };
  Object.assign(TXT, {
    noticed2: (e, F) => (NTC[e.x.k] ? NTC[e.x.k](F.p(e.w[0]), F.p(e.w[1]), { t: e.x.w === 'talk', ln: e.x.ln }) : oldN2(e, F)),
    quitsmoking: (e, F) => F.p(e.w[0]) + ' quit smoking.' + (e.x.n > 1 ? ' Try number ' + ST.num(e.x.n) + '.' : '') + (e.x.w === 'sp' && e.w.length > 1 ? ' ' + F.f(e.w[1]) + ' being sick did it.' : smW(e, F)),
    smokedagain: (e, F) => { const a = F.p(e.w[0]), w = e.x.w; const g = w === 'fun' ? goneOf(e, P(e.w[0])) : null, v2 = ST.hashK(ST.T.seed, e.w[0], e.d, 'again') < 0.5; return w === 'fun' ? (v2 ? 'After ' + (g ? F.p(g.id) + '’s' : 'the') + ' funeral ' + a + ' smoked two in the truck before going in.' : a + ' bought a pack on the way home from ' + (g ? F.p(g.id) + '’s' : 'the') + ' funeral.') : w === 'strain' ? 'With all that’s going on, ' + a + ' is smoking again.' : w === 'sp' ? a + ' is smoking again. It’s hard with ' + F.f(e.w[1]) + ' lighting up across the table.' : w === 'bar' ? a + ' had a beer, and then a cigarette. ' + ST.pro(P(e.w[0]), 'He') + '’s smoking again.' : a + ' is smoking again.'; },
    shutoff: (e) => 'The power company shut off the ' + ST.plural(e.x.ln) + '’ lights.',
    toolate: (e, F) => F.p(e.w[0]) + ' never did apologize to ' + F.p(e.w[1]) + '.'
  });
  Object.assign(CAT, { quitsmoking: 'family', smokedagain: 'family', shutoff: 'money', toolate: 'loss' });
  { const c16 = ST.cat; ST.cat = (e) => (e.k === 'noticed2' && e.x && (e.x.k === 'thin' || e.x.k === 'cough' || e.x.k === 'limp' || e.x.k === 'drink') ? 'gossip' : c16(e)); }
  // Old kinds, with the new things they can say.
  // Who got the animal that mattered most, when two part (S18-A, D54; e.x.pt from ST.anSplit).
  const oldSep = TXT.separated, gotPet = (e, F) => { const g = e.x && e.x.pt, a = g ? ST.animal(g[0]) : null; return a && a.n && P(g[1]) ? ' ' + F.f(g[1]) + ' got ' + a.n + ', the ' + a.k + '.' : ''; };
  const oldOrph = TXT.orphans, oldDiv = TXT.divorce, oldLeft = TXT.left, oldRel = TXT.released;
  Object.assign(TXT, {
    orphans: (e, F, T) => (e.x && e.x.par ? list(e.w.slice(0, -1).map(F.f)) + ' went to live with their ' + (P(e.w[e.w.length - 1]).sex === 'm' ? 'father, ' : 'mother, ') + F.p(e.w[e.w.length - 1]) + '.' : oldOrph(e, F, T)),
    divorce: (e, F, T) => (e.x.k === 'letter' ? F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' divorced by letter' + (e.x.yrs > 0 ? ' after ' + e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') + ' married' : '') + '.' : oldDiv(e, F, T) + (e.x.k === 'jail' ? ' One of them was in jail.' : e.x.why === 'chores' ? ' One of them had been doing all the work of that house.' : '')) + gotPet(e, F),
    separated: (e, F, T) => oldSep(e, F, T) + gotPet(e, F),
    left: (e, F, T) => oldLeft(e, F, T) + (e.x && e.x.shut && e.w[1] != null ? ' ' + F.f(e.w[1]) + ' would not have ' + him(P(e.w[0])) + ' back.' : ''),
    released: (e, F, T) => (e.x && e.x.to === 'sp' && e.w[1] != null ? F.p(e.w[0]) + ' came home from jail. ' + F.f(e.w[1]) + ' was waiting at the door.' : e.x && e.x.to === 'kin' && e.w[1] != null ? F.p(e.w[0]) + ' got out of jail and moved in with ' + F.p(e.w[1]) + '.' : oldRel(e, F, T))
  });
  ST.whyLeft.separated = 'when the marriage came apart';
  // The town's bigger stories: the mill in trouble, the Dollar Barn, the bypass, relief after a disaster, new streets, tight money.
  const oldFund = TXT.fundraiser, oldCancel = TXT.bypasscancel, oldStreet = TXT.newstreet, pname = (e, T) => ST.eraName((e.x && e.x.pn) || (e.p != null && e.p >= 0 ? ST.plName(T.L[e.p], e.d) : 'the shop'), e.d);
  const TIGHT = { baby: ' Money has been tight since the baby came.', job: ' Money has been tight since the job went.', mill: ' Short weeks at the mill have them pinched.', rec: ' Hard times have them pinched.', drink: ' Too much of the money goes to drink.', big: ' There are a lot of mouths to feed.', bill: ' A bill nobody planned for emptied it.', house: ' The new house costs more than they figured.', new: ' Starting over in a new town costs more than they planned.', lent: ' The money they lent has not come back.', debt: ' They are still paying back what they borrowed.', split: ' One paycheck does not stretch like two.', broke: ' They were already behind on the bills.' };
  // Each surname once: "the Hale and Pruitt families", or "two Hale families and the Pruitt family" (S0.5-0).
  const famList = (ns) => {
    const u = [], n = {};
    ns.forEach((x) => { if (!n[x]) u.push(x); n[x] = (n[x] || 0) + 1; });
    if (u.length === ns.length) return 'the ' + list(ns) + (ns.length > 1 ? ' families' : ' family');
    const one = u.filter((x) => n[x] === 1);
    return list(u.filter((x) => n[x] > 1).map((x) => (NUMW[n[x]] || n[x]) + ' ' + x + ' families').concat(one.length ? ['the ' + list(one) + (one.length > 1 ? ' families' : ' family')] : []));
  };
  ST.famList = famList;
  const RUMOR = [' heard on the line that the mill will close by spring.', ' says the office has been packing boxes. Word is the mill is closing.', ' told the diner the mill has lost its biggest order.', ' saw men in suits walk the mill floor with clipboards. People think it is closing.'];
  Object.assign(TXT, {
    fundraiser: (e, F, T) => { if (!e.x.hh) return oldFund(e, F, T); const ns = e.x.hh.map((i) => T.H[i]).filter((h) => h && h.m.length).map((h) => ST.hhName(h)); return 'First Church raised ' + ST.cash(e.x.amt, e.d) + (ns.length ? ' for ' + famList(ns) : ' for the families') + '.' + (e.x.top >= 0 && P(e.x.top) ? ' The biggest gift came from ' + F.p(e.x.top) + '.' : ''); },
    bypasscancel: (e, F, T) => (e.x && e.x.won ? 'The state dropped the bypass. The town fought it and won.' + (e.w.length ? ' ' + F.p(e.w[0]) + ' led the petition.' : '') : oldCancel(e, F, T)),
    newstreet: (e, F, T) => (e.x.rib ? (e.w.length ? F.p(e.w[0]) + ' cut the ribbon on ' : 'The town opened ') + e.x.n + '. ' + e.x.lots + ' new lots are for sale.' : oldStreet(e, F, T)),
    dollaropen: (e) => 'A Dollar Barn opened on Main St' + (e.x && e.x.was && !ST.sameName(e.x.was, 'Dollar Barn') ? ', in the old ' + e.x.was + ' building' : '') + '.',
    shortweeks: (e) => 'The mill went to short weeks' + ST.custWhy(e) + '. ' + (e.x.n === 1 ? 'One worker is' : e.x.n + ' workers are') + ' down to four days.',
    fullweeks: () => 'The mill went back to full weeks.',
    millrumor: (e, F) => F.p(e.w[0]) + RUMOR[e.x.v || 0],
    millfight: (e, F) => 'Mill families packed the town hall over the tax break. ' + F.p(e.w[0]) + ' spoke for it. ' + F.p(e.w[1]) + ' said the town can’t afford it.' + (e.x.notice ? ' The notice was already on the mill gate.' : ''),
    millnotice: (e) => 'The mill posted a notice on the gate' + ST.custWhy(e) + ': it closes in sixty days. ' + e.x.n + (e.x.n === 1 ? ' person works' : ' people work') + ' there.',
    millreprieve: (e) => (e.x.tax ? 'The tax break came through, and the mill took down its notice.' : 'A late order came in, and the mill took down its notice.'),
    leanyear: (e) => e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') + ' without the mill. ' + (e.x.fams ? e.x.fams + (e.x.fams === 1 ? ' family has' : ' families have') + ' moved away' : 'No family has moved away yet') + (e.x.idle ? ', and ' + e.x.idle + (e.x.idle === 1 ? ' person who worked there is' : ' people who worked there are') + ' still looking for work.' : '.'),
    shoplocal: (e, F) => F.p(e.w[0]) + ' started a Shop Local drive against the Dollar Barn. ' + e.x.n + (e.x.n === 1 ? ' family' : ' families') + ' signed the pledge.',
    shophit: (e, F, T) => 'Business at ' + pname(e, T) + ' is down ' + e.x.pct + '% since ' + (e.x.why === 'bypass' ? 'the bypass opened' : 'the Dollar Barn opened') + '.',
    petition: (e, F) => (e.w.length ? F.p(e.w[0]) + ' gathered ' : 'The town gathered ') + e.x.n + ' signatures against the bypass and sent them to the state.',
    staked: (e) => 'Surveyors staked out a new street at the east end of town. It will be called ' + e.x.n + '.',
    newhouse: (e) => 'A builder from Milford put up a new house on ' + e.x.st + '.',
    bill: (e, F) => 'The ' + ST.LN(e.w[0]) + ' family got a bill nobody planned for: ' + e.x.w + ', ' + ST.cash(e.x.amt, e.d) + '.',
    tight: (e, F) => 'The ' + ST.LN(e.w[0]) + ' family counted the coffee can twice this month.' + (TIGHT[e.x.k] || ''),
    secondjob: (e, F) => F.p(e.w[0]) + ' took a second job, ' + e.x.w + ', to keep up with the bills.'
  });
  // The second half of the town's stories: the fire department's old hands and new ones, price wars on Main St,
  // farms that come back or sell their fields, a title run, and girls' basketball.
  const town1 = (T) => T.name.split(' ')[0], label = (k) => (D.BIZ[k] ? D.BIZ[k].label : 'shop');
  Object.assign(TXT, {
    vfdretire: (e, F) => F.p(e.w[0]) + ' hung up the helmet after ' + e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') + ' with the fire department. ' + (e.w[1] != null ? F.p(e.w[1]) + ' gave ' + him(P(e.w[0])) + ' a send-off at the hall.' : 'The department gave ' + him(P(e.w[0])) + ' a send-off at the hall.'),
    torch: (e, F) => F.p(e.w[0]) + ' handed ' + F.p(e.w[1]) + ' the helmet ' + he(P(e.w[0])) + ' wore for ' + e.x.yrs + ' years. ' + P(e.w[1]).fn + ' is the newest volunteer on the fire department.',
    pancake: (e, F) => (e.x.n === 1 ? 'The fire department held its first pancake breakfast at the hall' : 'The fire department held its ' + ord(e.x.n) + ' pancake breakfast') + (e.w.length ? ', with ' + F.p(e.w[0]) + ' at the griddle' : '') + '. It raised ' + ST.cash(e.x.amt, e.d) + ' for new gear.',
    rivalopen: (e, F, T) => F.p(e.w[0]) + ' opened a second ' + label(e.x.k) + ' on Main St' + (e.x.was && !ST.sameName(e.x.was, e.x.old) ? ', in the old ' + e.x.was.replace(/^The /, '') + ' building' : '') + ', going up against ' + (e.x.old || 'the old one') + (e.w[1] != null && P(e.w[1]) ? ' and ' + F.p(e.w[1]) : '') + '.',
    pricewar: (e) => 'Price war on Main St: ' + e.x.a + ' and ' + e.x.b + ' are both cutting prices' + (e.x.pct > 2 ? ', about ' + e.x.pct + '% under what they used to charge' : '') + '. People are shopping both.',
    warover: (e, F) => (e.x.truce ? 'The price war between the two ' + label(e.x.k) + 's ended in a truce after ' + Math.round(e.x.mo / 12) + ' years. Prices are back where they were.' : 'The price war is over. ' + e.x.lost + ' closed after ' + (e.x.mo >= 24 ? Math.round(e.x.mo / 12) + ' years' : e.x.mo + ' months') + (e.w.length ? ', and ' + F.p(e.w[0]) + ' has the town to ' + ST.pro(P(e.w[0]), 'himself') + ' again.' : '.')),
    farmback: (e, F, T) => F.p(e.w[0]) + ' put ' + (/ farm$/.test(e.x.was || '') ? 'the ' + e.x.was : pname(e, T)) + ' back into crops after ' + e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') + ' standing idle.' + (e.x.rent ? ' The family in the farmhouse rents out the ground.' : ''),
    farmsold: (e, F) => F.p(e.w[0]) + ' sold the fields of ' + (/ farm$/.test(e.x.was || '') ? 'the ' + e.x.was : 'the old farm') + ' to ' + F.p(e.w[1]) + ' for ' + ST.cash(e.x.amt, e.d) + '. The family keeps the house.' + (e.x.old ? ' Nobody there is young enough to work it anymore.' : ''),
    titlerun: (e, F, T) => 'The football team is ' + e.x.w + ' and 0' + (e.x.co ? '' : ', with ' + e.x.n + ' boys on the bench') + '. People are driving to the away games.',
    gteam: (e, F) => F.p(e.w[0]) + ' got the school to start a girls’ basketball team. ' + e.x.n + ' girls came out.',
    ggame: (e, F, T) => 'The girls’ team ' + (e.x.us > e.x.them ? 'beat ' : 'lost to ') + e.x.opp + ', ' + e.x.us + ' to ' + e.x.them + '.',
    gseason: (e) => 'The girls’ basketball team finished ' + e.x.w + ' and ' + e.x.l + '.',
    gtitle: (e) => 'The girls’ basketball team won the state title, finishing ' + e.x.w + ' and ' + e.x.l + '.'
  });
  // Stage S0 (I35): a family whose house burned or blew down, and the day they move back in.
  Object.assign(TXT, {
    displaced: (e, F) => {
      const fam = F.p(e.w[0]) + ' and family', lost = e.x.w === 'tornado' ? 'the storm' : 'the fire';
      if (e.x.k === 'kin') return fam + ' are staying with ' + F.p(e.w[1]) + ' until the house is fixed.';
      if (e.x.k === 'motel') return fam + ' are staying at the motel until the house is fixed.';
      const ap = e.x.ap === 'apts' ? 'in the apartments' : e.x.ap === 'trailer' ? 'at the trailer park' : '';
      if (e.x.k === 'house') return fam + ' are staying ' + (ap || 'in an empty house') + ' until theirs is fixed.';
      if (e.x.k === 'joined') return fam + ' moved in with ' + F.p(e.w[1]) + ' after ' + lost + '. They won’t be rebuilding.';
      // "into" for a building, "to" for the trailer park, "in with" for people (S0.5-0).
      return fam + (ap ? ' moved ' + (e.x.ap === 'apts' ? 'into the apartments' : 'to the trailer park') : ' found another house') + ' after ' + lost + '. They won’t be rebuilding.';
    },
    rebuilt: (e, F, T) => F.p(e.w[0]) + ' and family moved back into the house on ' + (T.L[e.p] ? T.L[e.p].st : 'their street') + '. It’s fixed, and it smells of new paint.'
  });
  Object.assign(CAT, { displaced: 'family', rebuilt: 'town' });
  // Stage S1-A (R2, the owner's wish 11): the new family next door, help across an old feud, a teen couple who drift apart.
  const DISH = ['a pie', 'a casserole', 'a loaf of bread still warm', 'a plate of cookies'];
  // What the neighbour brought over (the event's words and Roger's line over it agree). Display only.
  ST.welcomeDish = (e) => DISH[Math.floor(ST.hash(e.i, 5, 1) * DISH.length)];
  Object.assign(TXT, {
    welcomed: (e, F) => F.p(e.w[0]) + ' brought ' + ST.welcomeDish(e) + ' over to the new family next door' + (P(e.w[1]) ? ', the ' + ST.plural(P(e.w[1]).ln) : '') + '.',
    // x.f: the one in the feud, when the help came from someone else in that house (a wife bringing supper).
    peaceoffer: (e, F, T) => { const c = e.c && T.ei[e.c[0]], f = e.x && e.x.f != null && e.x.f !== e.w[0] ? ', for all the bad blood between the two houses' : ''; return (c && c.k === 'death' ? F.p(e.w[0]) + ' brought supper over to ' + F.f(e.w[1]) + '’s house without being asked' : F.p(e.w[0]) + ' shoveled ' + F.f(e.w[1]) + '’s walk without being asked') + f + '.'; },
    drifted: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' drifted apart.'
  });
  Object.assign(CAT, { welcomed: 'family', peaceoffer: 'family', drifted: 'love' });
  // Stage S1-B (R3): everyone has a usual. A new habit, a closed place's regulars scattering, an empty seat after a death,
  // and a feud that makes one of them sit somewhere else.
  const USUALWHEN = { grave: 'every Sunday after church', dog: 'every evening with the dog', jobless: 'at three in the afternoon', teen: 'on Friday nights', retired: 'every morning', grief: 'every morning', reg: 'every morning', putter: 'every weekday morning until noon, now that work is over' };
  ST.USUALWHEN = USUALWHEN;
  Object.assign(TXT, {
    usual: (e, F, T) => { const x = e.x || {}, of = x.of != null ? P(x.of) : null; return F.p(e.w[0]) + ' has started going to ' + ST.pnEv(e, T) + ' ' + (x.w === 'dog' && e.h != null && e.h < 17 ? (e.h < 12 ? 'every morning with the dog' : 'every afternoon with the dog') : USUALWHEN[x.w] || 'most days') + (x.w === 'grave' && of ? ', to sit by ' + F.f(of.id) + '’s grave' : '') + '.'; },
    scattered: (e, F, T) => { const nm = e.w.slice(0, 3).map((id) => F.p(id)), rest = Math.max(0, ((e.x && e.x.n) || e.w.length) - nm.length); if (nm.length === 1 && !rest) return 'When ' + ST.pnEv(e, T) + ' closed, its one regular, ' + nm[0] + ', had to find somewhere else to go.';
      return 'When ' + ST.pnEv(e, T) + ' closed, its regulars scattered' + (nm.length ? ': ' + (rest ? nm.join(', ') + ' and ' + (rest === 1 ? 'one other' : rest + ' others') : list(nm)) : '') + '.'; },
    emptyseat: (e, F, T) => 'Nobody sat in ' + F.f(e.w[0]) + '’s seat at ' + ST.pnEv(e, T) + '.',
    movedseats: (e, F, T) => F.p(e.w[0]) + ' found somewhere else to sit' + (e.w[1] != null && P(e.w[1]) ? ', away from ' + F.p(e.w[1]) : '') + '.'
  });
  Object.assign(CAT, { usual: 'town', scattered: 'town', emptyseat: 'loss', movedseats: 'trouble' });
  // Stage S2-A (R9, R15): standing up for someone against a story, and the ways strain comes out.
  const CONFESSED = { affair: (F, e) => F.p(e.w[0]) + ' owned up to it: ' + (e.w[1] != null && P(e.w[1]) ? he(P(e.w[0])) + ' has been seeing ' + F.p(e.w[1]) : 'the talk about ' + him(P(e.w[0])) + ' is true') + '.',
    theft: (F, e) => F.p(e.w[0]) + ' owned up to the stealing everyone had been talking about.', drinking: (F, e) => F.p(e.w[0]) + ' said it straight out: the talk about the drinking is true.',
    debt: (F, e) => F.p(e.w[0]) + ' admitted the family is behind on everything.', jail: (F, e) => F.p(e.w[0]) + ' owned up to the night in the county jail.', past: (F, e) => F.p(e.w[0]) + ' told people the truth about the past.' };
  Object.assign(TXT, {
    defend: (e, F) => F.p(e.w[0]) + ' won’t hear a word against ' + F.p(e.w[1]) + (e.w[2] != null && P(e.w[2]) ? ', and told ' + F.p(e.w[2]) + ' so to ' + his(P(e.w[2])) + ' face.' : '.'),
    outburst: (e, F) => (e.x && e.x.seat ? F.p(e.w[0]) + ' stood up at the council meeting, said what nobody else would, and walked out.' : F.p(e.w[0]) + ' lost ' + his(P(e.w[0])) + ' temper in front of everyone and said things ' + he(P(e.w[0])) + ' can’t take back.'),
    brokedown: (e, F) => F.p(e.w[0]) + ' came apart under it all, and hasn’t been right since.',
    binge: (e, F) => F.p(e.w[0]) + ' was gone three days on a drunk and came home looking like death.',
    walkedoff: (e, F, T) => F.p(e.w[0]) + ' walked off the job at ' + ST.pnEv(e, T) + (e.x && e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + ' and didn’t go back.',
    confessed: (e, F) => (CONFESSED[e.x && e.x.k] || ((F2, e2) => F2.p(e2.w[0]) + ' told the truth about what people had been saying.'))(F, e)
  });
  Object.assign(CAT, { defend: 'gossip', outburst: 'trouble', brokedown: 'loss', binge: 'trouble', walkedoff: 'work', confessed: 'gossip' });
  // Stage S2-B (R11, R12): the day a death comes round again, and a low stretch noticed, lifted, or ending in the hospital.
  const NOTICEDHOW = { doctor: (F, q) => ' and got ' + him(q) + ' in to see the doctor.', pastor: (F, q) => ' and asked the pastor to stop by.', outing: (F, q) => ' and took ' + him(q) + ' out for the afternoon.', drink: (F, q) => '. ' + F.f(q.id) + ' said it was nothing, and poured another.', aa: (F, q) => ' and drove ' + him(q) + ' to the Tuesday meeting at the church.' };
  Object.assign(TXT, {
    anniv: (e, F) => F.p(e.w[0]) + ' went up to ' + F.f(e.w[1]) + '’s grave. It’s been ' + (e.x && e.x.n > 1 ? e.x.n + ' years.' : 'a year.'),
    noticed: (e, F) => { const q = P(e.w[1]); return F.p(e.w[0]) + ' noticed ' + F.p(e.w[1]) + (e.x && e.x.pill ? ' was taking more of the pills than any doctor meant' : ' wasn’t right') + (q && e.x && NOTICEDHOW[e.x.help] ? NOTICEDHOW[e.x.help](F, q) : '.'); },
    lifted: (e, F) => F.p(e.w[0]) + ' is coming back to ' + ST.pro(P(e.w[0]), 'himself') + '.',
    hospital: (e, F) => F.p(e.w[0]) + ' spent some weeks in the hospital in Milford.'
  });
  Object.assign(CAT, { anniv: 'loss', noticed: 'family', lifted: 'family', hospital: 'loss' });
  // Stage S2-C (R43): pills after an injury, coming off them, and meth at the trailer park.
  Object.assign(TXT, {
    painpills: (e, F) => F.p(e.w[0]) + ' came home from the doctor with a bottle of pain pills.',
    clean: (e, F) => F.p(e.w[0]) + ' is off the pills.',
    cook: (e, F, T) => F.p(e.w[0]) + ' has been cooking meth in ' + his(P(e.w[0])) + ' trailer' + (e.p >= 0 ? ' at ' + ST.pnEv(e, T) : '') + '.',
    trailerfire: (e, F, T) => 'A trailer burned at ' + ST.pnEv(e, T) + (e.x && e.x.saved ? '. The fire department got there in time.' : '.') + (e.w.length && P(e.w[0]) ? ' It was ' + F.p(e.w[0]) + '’s.' : '')
  });
  Object.assign(CAT, { painpills: 'trouble', clean: 'family', cook: 'trouble', trailerfire: 'town' });
  // Stage S3-A (R26, R36, R57): the family name, a head start from the family, and luck.
  const folks = (e, F) => F.p(e.w[0]) + '’s folks';
  const WINDFALL = { ticket: (e, F) => F.p(e.w[0]) + ' won ' + ST.cash(e.x.amt, e.d) + ' on a scratch ticket.',
    inherit: (e, F) => F.p(e.w[0]) + ' came into ' + ST.cash(e.x.amt, e.d) + ' from ' + (e.x.from || 'a relative back East') + ', whom nobody here had ever met.',
    gravel: (e, F) => F.p(e.w[0]) + ' sold the gravel under the back field for ' + ST.cash(e.x.amt, e.d) + '.' };
  Object.assign(TXT, {
    gift: (e, F) => folks(e, F) + ' helped with the first place: ' + ST.cash(e.x.amt, e.d) + ' to start out.',
    sendhome: (e, F) => F.p(e.w[0]) + ' sends money home every month.',
    windfall: (e, F) => (WINDFALL[e.x && e.x.k] || WINDFALL.inherit)(e, F),
    askedmoney: (e, F) => F.p(e.w[1]) + ' asked ' + F.p(e.w[0]) + ' for a share of the money' + (e.x && e.x.amt ? ' and got ' + ST.cash(e.x.amt, e.d) + '.' : ' and was turned down.'),
    brokeagain: (e, F) => { const two = e.w.length > 1 && P(e.w[1]), he = two ? 'they' : ST.pro(P(e.w[0]), 'he'); return F.p(e.w[0]) + (two ? ' and ' + F.p(e.w[1]) : '') + ' went through the money. ' + (two ? 'They’re' : ST.pro(P(e.w[0]), 'He') + '’s') + ' back where ' + he + ' started.'; },
    keptit: (e, F, T) => (e.x && e.x.k === 'house' ? F.p(e.w[0]) + ' paid cash for the house on ' + T.L[e.p].st + '.' : e.x && e.x.k === 'shop' ? F.p(e.w[0]) + ' put the money into a shop of ' + his(P(e.w[0])) + ' own.' : F.p(e.w[0]) + ' put the money in the bank and kept on working.'),
    spared: (e, F) => F.p(e.w[0]) + ' was supposed to be on that shift.',
    livedown: (e, F) => F.p(e.w[0]) + ' has turned the ' + ((e.x && e.x.ln) || P(e.w[0]).bn) + ' name around.'
  });
  Object.assign(CAT, { gift: 'money', sendhome: 'family', windfall: 'money', askedmoney: 'gossip', brokeagain: 'money', keptit: 'money', spared: 'loss', livedown: 'family' });
  // Stage S3-B (R47, R48, R49, I35): what a house costs, landlords, the bank's manager, moving near family.
  const KINW = { parent: ['mother', 'father'], child: ['daughter', 'son'], sibling: ['sister', 'brother'] };
  // "near her mother": the family member a new place is near (x.nr), in the mover's words.
  const nearW = (e, F) => {
    const q = e.x && e.x.nr != null ? P(e.x.nr) : null, p = P(e.w[0]); if (!q || !p) return '';
    const k = KINW[ST.kin(p, q)]; return k ? ', near ' + ST.pro(p, 'his') + ' ' + k[q.sex === 'f' ? 0 : 1] : '';
  };
  ST.nearW = nearW;
  const FORW = { repair: 'a loan to fix the house', house: 'a loan on a house', shop: 'a loan for the shop', college: 'a loan for college', vet: 'the money for the vet' };
  const at = (e, T) => (e.p != null && e.p >= 0 && T.L[e.p] ? ' on ' + T.L[e.p].st : '');
  const base0 = { boughthome: TXT.boughthome, builthome: TXT.builthome, movedout: TXT.movedout, returned: TXT.returned, foreclosed: TXT.foreclosed, loan: TXT.loan };
  Object.assign(TXT, {
    boughthome: (e, F, T) => { const t = e.x && e.x.rent ? (e.w.length > 2 ? 'The ' + ST.LN(e.w[0]) + ' family' : e.w.map((id) => F.p(id)).join(' and ')) + ' bought the house ' + (e.w.length === 1 ? ST.pro(P(e.w[0]), 'he') : 'they') + ' had been renting on ' + T.L[e.p].st + '.' : base0.boughthome(e, F, T); return e.x && e.x.price ? t.slice(0, -1) + ' for ' + ST.cash(e.x.price, e.d) + '.' : t; },
    builthome: (e, F, T) => { const t = base0.builthome(e, F, T); return e.x && e.x.price ? t.slice(0, -1) + ' for ' + ST.cash(e.x.price, e.d) + '.' : t; },
    movedout: (e, F, T) => { const t = base0.movedout(e, F, T), n = nearW(e, F); return n ? t.slice(0, -1) + n + '.' : t; },
    returned: (e, F, T) => { const t = base0.returned(e, F, T), n = nearW(e, F); return n && t.slice(-1) === '.' ? t.slice(0, -1) + n + '.' : t; },
    foreclosed: (e, F, T) => base0.foreclosed(e, F, T) + (e.x && e.x.mgr && P(e.w[1]) ? ' ' + F.p(e.w[1]) + ' at the bank signed the papers.' : ''),
    loan: (e, F, T) => (e.x && e.x.bank ? F.p(e.w[0]) + ' at the bank lent ' + F.p(e.w[1]) + ' ' + ST.cash(e.x.amt, e.d) + ' for ' + (e.x.an != null ? ST.billW(e.x) : e.x.pt != null ? ST.PARTW[e.x.pt].fix : 'the business') + '.' : e.x && e.x.an != null ? F.p(e.w[0]) + ' lent ' + F.p(e.w[1]) + ' ' + ST.cash(e.x.amt, e.d) + ' for ' + ST.billW(e.x) + '.' + (e.x.yr ? ' ' + F.f(e.w[1]) + ' had called for the first time in ' + (e.x.yr > 1 ? numS(e.x.yr) + ' years' : 'a year') + '.' : '') : base0.loan(e, F, T)),
    loandenied: (e, F) => (e.w.length > 1 && P(e.w[1]) ? F.p(e.w[1]) + ' at the bank turned ' + F.p(e.w[0]) + ' down' : 'The bank turned ' + F.p(e.w[0]) + ' down') + ' for ' + (FORW[e.x && e.x.for] || 'a loan') + '.',
    boughtrent: (e, F, T) => F.p(e.w[0]) + ' bought the house' + at(e, T) + (e.x && e.x.from != null && P(e.x.from) ? ' from ' + F.p(e.x.from) : e.x && e.x.bank ? ' from the bank' : '') + ' to rent out.',
    evicted: (e, F, T) => F.p(e.w[1]) + ' put ' + F.p(e.w[0]) + '’s family out of the house' + at(e, T) + '.',
    underwater: (e, F) => { const two = e.w.length > 1 && P(e.w[1]); return F.p(e.w[0]) + (two ? ' and ' + F.p(e.w[1]) + ' owe' : ' owes') + ' more on the house than it’s worth.'; }
  });
  Object.assign(CAT, { loandenied: 'money', boughtrent: 'money', evicted: 'money', underwater: 'money' });
  // Stage S3-C (R50, R51, R53, R56): houses that wear out and remember, the streets, the creek below the mill.
  Object.assign(TXT, {
    rundown: (e, F, T) => 'The house on ' + ((e.x && e.x.st) || (e.p >= 0 && T.L[e.p] ? T.L[e.p].st : 'the street')) + ' is getting away from ' + F.p(e.w[0]) + '.',
    heightmarks: (e, F) => { const x = e.x || {}; return F.p(e.w[0]) + ' found pencil marks on the kitchen doorframe: the ' + x.ln + ' kids, ' + (x.y0 === x.y1 ? x.y0 : x.y0 + ' to ' + x.y1) + '. ' + (x.kept ? 'They left them there.' : 'They painted over them.'); },
    repaved: (e, F) => 'The town repaved ' + e.x.st + (e.w.length ? ', where council member' + (e.w.length === 1 ? ' ' + F.p(e.w[0]) + ' lives' : 's ' + ST.list(e.w.map((id) => F.p(id))) + ' live') : '') + '.',
    fishkill: () => 'Dead fish washed up at the creek bridge below the mill.',
    fined: (e) => 'The state fined the mill ' + ST.cash(e.x.amt, e.d) + ' for what it put in the creek.',
    settled: (e, F) => { const p = P(e.w[0]); return F.p(e.w[0]) + ' signed the papers with the mill and said ' + ST.pro(p, 'he') + '’d never talk about it.'; }
  });
  Object.assign(CAT, { rundown: 'family', heightmarks: 'family', repaved: 'town', fishkill: 'town', fined: 'work', settled: 'money' });
  // Stage S4-A (R5, I22, I23, D97): weather people live through, the plow and the potholes.
  Object.assign(TXT, {
    snowday: (e) => (e.x && e.x.i ? 'No school: ice on every road.' : 'No school: ' + ((e.x && e.x.n) || 6) + ' inches of snow.'),
    icestorm: () => 'Ice on everything this morning.',
    outage: (e) => 'The power is out on ' + ST.list(e.x.sts) + '.',
    heatwave: (e) => ((e.x && e.x.n) || 3) + ' days over 95.',
    shelter: (e) => e.x.n + (e.x.n === 1 ? ' person' : ' people') + ' slept at the church.',
    heater: (e, F) => F.p(e.w[0]) + ' carried a heater over to ' + F.p(e.w[1]) + '.',
    pothole: (e) => 'A pothole opened on ' + e.x.st + (e.x.ln ? ' by the ' + e.x.ln + ' place' : '') + '.',
    axle: (e, F) => F.p(e.w[0]) + ' broke an axle in the pothole on ' + e.x.st + '.',
    plowedlast: (e, F) => e.x.st + ' was plowed last again, not till ' + ST.clock(e.x.hr) + '. ' + F.p(e.w[0]) + ' has had enough.'
  });
  Object.assign(CAT, { snowday: 'weather', icestorm: 'weather', outage: 'weather', heatwave: 'weather', shelter: 'town', heater: 'family', pothole: 'town', axle: 'money', plowedlast: 'town' });
  // Stage S4-B (R6, R7, D2): shifts at the mill, gas and the carpool, who is up at three in the morning.
  const SHW = (sh) => (sh === 2 ? 'nights' : 'second shift');
  // The fire a 'spotted' cites was put out before it did harm (x.saved, sim3.js fireCall).
  const spotSaved = (e) => { const f = e.c && e.c[0] > 0 ? ST.T.ei[e.c[0]] : null; return !!(f && f.x && f.x.saved); };
  Object.assign(TXT, {
    shifts: (e, F, T) => { const c = e.c && e.c[0] > 0 ? (T || ST.T).ei[e.c[0]] : null, y = c ? Math.floor((e.d - c.d) / 365.25) : 1; return F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' haven’t eaten supper together in ' + (y >= 2 ? (y > 9 ? y : ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][y]) + ' years' : 'a year') + '. ' + ST.pro(P(e.w[0]), 'He') + '’s on ' + SHW(e.x && e.x.sh) + '.'; },
    backtodays: (e, F) => F.p(e.w[0]) + ' is back on days.',
    millshift: (e) => { const n = e.x ? e.x.n : 2, fr = e.x ? e.x.from : 1; return n > fr ? (n === 3 ? 'The mill started running nights: the orders are in.' : 'The mill started a second shift: the orders are up.') : n === 1 ? 'The mill is down to one shift. The second shift went home.' : 'The mill stopped running nights.'; },
    gasprices: (e) => 'Gas is up again: ' + ST.cash(e.x.n, e.d, true) + ' a gallon.',
    carpool: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' started driving to ' + e.x.town + ' together.',
    quitcommute: (e, F) => F.p(e.w[0]) + ' quit the job in ' + e.x.town + ': the gas was eating the paycheck.',
    drovealone: (e, F) => F.p(e.w[0]) + ' drives to work alone now. The seat where ' + F.p(e.w[1]) + ' sat is still pushed back.',
    spotted: (e, F) => { const w = { shift: ' was coming off the night shift', baby: ' was up with the baby', grief: ' couldn’t sleep again', strain: ' was up with a lot on ' + ST.pro(P(e.w[0]), 'his') + ' mind', worry: ' was up worrying', bar: ' was walking home from the bar', police: ' was out on the night patrol', calving: ' was out in the barn with a calving cow' }[e.x && e.x.why] || ' was up late'; return F.p(e.w[0]) + w + ' and saw the flames' + (e.x && e.x.ln ? ' at ' + e.x.ln : e.w.length > 1 ? ' at the ' + ST.lnAt(P(e.w[1]), e.i) + ' place' : '') + '. ' + (spotSaved(e) ? 'The trucks got there in time to save it.' : 'The trucks got there in time to save half of it.'); }
  });
  Object.assign(CAT, { shifts: 'love', backtodays: 'work', millshift: 'work', gasprices: 'money', carpool: 'work', quitcommute: 'work', drovealone: 'loss', spotted: 'town' });
  // Stage S4-C (R8, R17): the trade passed on, and the weeks after a big change.
  Object.assign(TXT, {
    lastshift: (e, F, T) => { const l = e.p != null && e.p >= 0 ? T.L[e.p] : null, sp = e.w.length > 1 ? F.p(e.w[1]) : '';
      return (l && l.k === 'mill' ? 'The line stopped at three for ' + F.p(e.w[0]) + '’s last shift.' : 'There was cake at ' + ST.pnEv(e, T) + ' for ' + F.p(e.w[0]) + '’s last day.') + (sp ? ' ' + sp + ' gave the speech.' : ''); },
    passedover: (e, F) => F.p(e.w[0]) + ' was passed over for ' + e.x.role + '.' + (e.w.length > 1 ? ' ' + F.p(e.w[1]) + ' got it.' : ''),
    sideshop: (e, F) => F.p(e.w[0]) + ' hung a sign in the yard: ' + e.x.k + '.'
  });
  Object.assign(CAT, { lastshift: 'work', passedover: 'work', sideshop: 'work' });
  // Stage S5-A (I21, R30): holidays and the family table.
  const nwT = (n) => (n > 0 && n < 21 ? ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'][n] : String(n));
  Object.assign(TXT, {
    thanks: (e, F) => { const x = e.x || {}, t = x.top && x.top[0]; if (!x.tables) return 'Thanksgiving: every family at its own table this year.'; return 'Thanksgiving: ' + (x.tables === 1 ? 'one family table' : nwT(x.tables || 0) + ' family tables') + ' around town.' + (t ? ' The biggest was at ' + F.p(t[0]) + '’s, with ' + nwT(t[1]) + '.' : ''); },
    tablefight: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' got into it' + (e.x && e.x.ag ? ' again' : '') + ' ' + ['over the pie', 'before the turkey was carved', 'over the dishes', 'during the football game'][Math.floor(ST.hash(e.i, 43, 5) * 4)] + ' at ' + (e.w[2] === e.w[0] || e.w[2] === e.w[1] ? (P(e.w[0]) && P(e.w[1]) && P(e.w[0]).sex !== P(e.w[1]).sex ? ST.pro(P(e.w[2]), 'his') + ' own table.' : F.f(e.w[2]) + '’s own table.') : F.p(e.w[2]) + '’s table.'), // (two women or two men: whose table, by name, S5 review)
    twodinners: (e, F) => 'Two Thanksgivings this year: one at ' + F.p(e.w[0]) + '’s, one at ' + F.p(e.w[1]) + '’s.',
    emptychair: (e, F) => 'There was an empty chair at ' + F.p(e.w[0]) + '’s table this Thanksgiving: ' + F.f(e.w[1]) + '’s.',
    firsttable: (e, F) => F.p(e.w[0]) + '’s first Thanksgiving at ' + F.p(e.w[1]) + '’s table.' + (e.x && e.x.ok ? ' ' + F.f(e.w[1]) + ' made room.' : ' It was a long afternoon.'),
    firstholiday: (e, F) => F.p(e.w[0]) + '’s first Thanksgiving without ' + F.f(e.w[1]) + '.'
  });
  Object.assign(CAT, { thanks: 'town', tablefight: 'trouble', twodinners: 'family', emptychair: 'loss', firsttable: 'family', firstholiday: 'loss' });
  // Stage S5-B (R31, R4): round birthdays and anniversaries, a fall at home, and somebody who noticed.
  // (S6-A: the count read the same on every card; six versions from S6-C, the same each time an event is drawn.)
  const CAMEF = [(k) => 'The house was full: ' + k + ' people came.', (k) => k + ' people came, and some ate on the porch.', (k) => 'They ran out of chairs: ' + k + ' people came.', (k) => 'There were ' + k + ' people in the house at once.', (k) => k + ' people came. The cake didn’t go far.', (k) => 'Cars down both sides of the street: ' + k + ' people came.'];
  const CAMEW = [(n) => n + ' people came.', (n) => n + ' came by.', (n) => n + ' people stopped in.', (n) => n + ' turned up to celebrate.', (n) => 'There were ' + n.toLowerCase() + ' around the cake.', (n) => n + ' squeezed into the kitchen.'];
  // (One life's round birthdays, or anniversaries, take the versions in turn: the place of the number among the round
  // ones picks it, so two in a row never read the same.)
  const cameI = (e) => { const n = e && e.x ? e.x.n : 0, L = e && e.k === 'wedanniv' ? ST.ROUNDW : ST.ROUNDB, ks = L ? Object.keys(L).map(Number).sort((a, b) => a - b) : [], i = ks.indexOf(n), o = Math.floor(ST.hash(e && e.w ? e.w[0] : 0, 61, 7) * CAMEW.length); return i >= 0 ? (i + o) % CAMEW.length : Math.floor(ST.hash(e ? e.i : 0, n, 61) * CAMEW.length); }; // (S6-C: each life starts at its own version, so not every 80th reads the same)
  const cameW = (k, e) => (k <= 0 ? '' : ' ' + (k === 1 ? 'One person came.' : k > 20 ? CAMEF[cameI(e)](k) : CAMEW[cameI(e)](nwT(k).replace(/^./, (c) => c.toUpperCase()))));
  const timesW = (n) => (n <= 1 ? 'once' : n === 2 ? 'twice' : nwT(n) + ' times');
  const calledW = (e, F) => { const c = (e.x && e.x.called) || []; const ns = c.filter((id) => P(id)).map((id) => F.f(id)); return ns.length ? ' ' + list(ns) + ' called.' : ''; };
  Object.assign(TXT, {
    bday: (e, F) => F.p(e.w[0]) + ' turned ' + ((e.x && e.x.n) || '') + '.' + cameW((e.x && e.x.k) || 0, e) + calledW(e, F),
    wedanniv: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ': ' + ((e.x && e.x.n) || '') + ' years married.' + cameW((e.x && e.x.k) || 0, e) + calledW(e, F),
    fell: (e, F) => F.p(e.w[0]) + ' fell at home and couldn’t get up.',
    checked: (e, F, T) => {
      // (S5 review: the name once, then he or she; "didn't come", not "missed coffee once"; where they lay varies.)
      const x = e.x || {}, q = P(e.w[1]), g = D.GROUPS && D.GROUPS[x.by], him = ST.pro(q, 'him'), he = ST.pro(q, 'he'), n = x.n || 1;
      const where = ['on the kitchen floor', 'at the foot of the stairs', 'on the bathroom floor', 'by the back door', 'on the floor by the bed', 'in the hallway'][Math.floor(ST.hash(e.i, 41, 7) * 6)];
      const run = n > 1 ? ' ' + nwT(n) + ' days running' : '', found = ', and found ' + him + ' ' + where + '.';
      // (What the house showed the street sent them over: S15-C, D84.)
      if (x.sg) return F.p(e.w[0]) + ({ grass: ' didn’t like how long the grass was getting at ' + F.f(e.w[1]) + '’s', smoke: ' saw no smoke from the chimney at ' + F.f(e.w[1]) + '’s', lights: ' had been looking at the Christmas lights still up at ' + F.f(e.w[1]) + '’s' }[x.sg]) + ', knocked, and found ' + him + ' ' + where + '.';
      if (x.by === 'nb') return F.p(e.w[0]) + ' saw the paper still on ' + F.f(e.w[1]) + '’s porch' + (n > 1 ? ' ' + nwT(n) + ' mornings running' : '') + ', knocked, and found ' + him + ' ' + where + '.';
      if (x.by === 'coffee') return F.p(e.w[0]) + ' drove out to ' + F.f(e.w[1]) + '’s when ' + he + ' didn’t come to coffee' + run + found;
      if (x.by === 'rt') { const l = x.pl != null && x.pl >= 0 && T.L[x.pl] ? ST.plName(T.L[x.pl]) : 'the usual place'; return F.p(e.w[0]) + ' went to look in on ' + F.f(e.w[1]) + ' when ' + he + ' didn’t turn up at ' + l + run + found; }
      return F.p(e.w[0]) + ' went to look in on ' + F.f(e.w[1]) + ' when ' + he + ' didn’t come to ' + (g ? g.n : 'the meeting') + (n > 1 ? ' ' + timesW(n) + ' running' : '') + found;
    }
  });
  // A death found days later (x.late, x.fb): the death page says who found them and when.
  { const d0 = TXT.death; TXT.death = (e, F, T) => { const s = d0(e, F, T), x = e.x || {}; if (!x.late) return s; const q = P(e.w[0]); return s + ' ' + ST.pro(q, 'He') + ' was found ' + (x.late <= 1 ? 'the next day' : x.late <= 3 ? 'a few days later' : 'several days later') + (x.fb != null && P(x.fb) ? ', by ' + F.f(x.fb) : '') + '.'; }; }
  // A will that gave a little less to a child who forgot the birthday.
  { const w0 = TXT.will; TXT.will = (e, F, T) => { const s = w0(e, F, T), fg = e.x && e.x.fg; if (!fg || !fg.length) return s; const ns = fg.filter((id) => P(id)).map((id) => F.f(id)); return ns.length ? s + ' ' + list(ns) + ' got a little less than the others.' : s; }; }
  Object.assign(CAT, { bday: 'family', wedanniv: 'love', fell: 'loss', checked: 'family' });
  // Stage S5-C (R61, R66): the working year, and arguments that start on a porch.
  const cap1 = (x) => String(x).replace(/^./, (c) => c.toUpperCase());
  // A photograph in a sentence (S11-C, R81): 'the picture of the 1994 team', 'the wedding picture from 1987'.
  ST.photoW = (e) => { if (!e) return 'the old picture'; const y = ST.year(e.d); return ({ title: 'the picture of the ' + y + ' team', gtitle: 'the picture of the ' + y + ' girls’ team', graduated: 'the picture of the class of ' + y, homecoming: 'the homecoming picture from ' + y, wedding: 'the wedding picture from ' + y, bday: 'the birthday picture from ' + y, wedanniv: 'the anniversary picture from ' + y, visit: 'the Christmas picture from ' + y })[e.k] || 'the picture from ' + y; };
  const plN = (T, i) => (i != null && i >= 0 && T.L[i] ? ST.plName(T.L[i]) : '');
  Object.assign(TXT, {
    opener: (e) => 'Opening day of deer season. ' + cap1(nwT((e.x && e.x.n) || 0)) + ((e.x && e.x.n) === 1 ? ' hunter' : ' hunters') + ' went up to deer camp.',
    buck: (e, F, T) => { const n = (e.x && e.x.pts) || 8; return F.p(e.w[0]) + (n === 8 || n === 11 || n === 18 ? ' got an ' : ' got a ') + n + '-point buck.' + (e.x && e.x.wall && plN(T, e.p) ? ' It’s going up on the wall at ' + plN(T, e.p) + '.' : ' It’s hanging in the garage.'); },
    firstdeer: (e, F) => { const x = e.x || {}, rf = x.rf != null && P(x.rf) ? x.rf : x.rf ? e.w[1] : -1; return F.p(e.w[0]) + ' got a first deer' + (rf != null && rf >= 0 ? ', with ' + (P(e.w[0]).pa.some((id) => id >= 0 && P(id) && P(id).pa.indexOf(rf) >= 0) ? ST.pro(P(e.w[0]), 'his') + (P(rf).sex === 'f' ? ' grandmother ' : ' grandfather ') : '') + F.f(rf) + '’s old rifle.' : e.w[1] != null ? '. ' + F.f(e.w[1]) + ' taught ' + ST.pro(P(e.w[0]), 'him') + ' to hunt.' : '.'); },
    huntaccident: (e, F) => F.p(e.w[0]) + ' was shot by ' + F.p(e.w[1]) + ' in the woods on opening day.' + (e.x && e.x.dead ? '' : ' ' + ST.pro(P(e.w[0]), 'He') + ' will live.'),
    shutdown: (e) => 'Shutdown week at the mill: the line is quiet until Monday' + ((e.x && e.x.n) ? ', and ' + nwT(e.x.n) + ' hands have the week off' : '') + '.',
    trip: (e, F) => (e.w.length > 1 ? F.p(e.w[0]) + ' and ' + F.p(e.w[1]) : F.p(e.w[0])) + ' went to ' + ((e.x && e.x.to) || 'the lake') + ' for shutdown week.',
    hens: (e, F) => F.p(e.w[0]) + ' got a few laying hens, and a rooster.',
    rooster: (e, F) => F.p(e.w[0]) + '’s rooster woke ' + F.p(e.w[1]) + ' at five in the morning again.',
    truckclip: (e, F) => 'A mill truck clipped ' + F.p(e.w[0]) + '’s bike on Mill Rd.' + (e.x && e.x.hurt ? ' ' + F.f(e.w[0]) + ' broke an arm.' : ' ' + F.f(e.w[0]) + ' walked away with scrapes.'),
    sidewalkfall: (e, F) => F.p(e.w[0]) + ' fell on the broken sidewalk on ' + ((e.x && e.x.st) || 'the street') + ' and broke a wrist.',
    recall: (e, F) => (e.x && e.x.out ? 'The town voted ' + (e.x.mayor ? 'Mayor ' : '') + F.p(e.w[0]) + ' out, ' + e.x.yes + ' to ' + e.x.no + '.' : F.p(e.w[0]) + ' kept ' + ST.pro(P(e.w[0]), 'his') + ' seat. The recall failed, ' + e.x.no + ' to ' + e.x.yes + '.')
  });
  // A petition to recall someone (S5-C) rather than the one against the bypass.
  { const p0 = TXT.petition; TXT.petition = (e, F, T) => { const x = e.x || {}; if (x.rc == null) return p0(e, F, T); const sg = (x.sg || []).filter((id) => P(id) && id !== e.w[0]).slice(0, 3).map((id) => F.f(id)); return F.p(e.w[0]) + ' went door to door: ' + num(x.n) + ' people signed to recall ' + F.p(x.rc) + '.' + (sg.length ? ' Among them: ' + list(sg) + '.' : ''); }; }
  // A deer on the county road (S5-C).
  { const c0 = TXT.crash; TXT.crash = (e, F, T) => { const s = c0(e, F, T); return e.x && e.x.deer ? s + ' A deer ran out in front of ' + ST.pro(P(e.w[0]), 'him') + '.' : s; }; }
  Object.assign(CAT, { opener: 'town', buck: 'town', firstdeer: 'family', huntaccident: 'trouble', shutdown: 'work', trip: 'family', hens: 'family', rooster: 'trouble', dogbite: 'trouble', truckclip: 'town', sidewalkfall: 'town', recall: 'town' });
  // Stage S6-A (R19-R21): old talk raised again, secrets told to a friend and told on, lies.
  // What a secret is, in a few words: "the affair", "the money he took", "the pills".
  ST.secretWord = (k, p) => ({ affair: (p ? ST.pro(p, 'his') : 'the') + ' affair', theft: 'the money ' + he(p) + ' took', pills: 'the pills', low: 'how low ' + he(p) + '’s been', guilt: 'what ' + he(p) + ' can’t forgive ' + ST.pro(p, 'himself') + ' for', pregnant: 'the baby', hard: 'what goes on at home', blood: 'who the father is', past: 'what ' + he(p) + ' left behind before coming here', drinking: 'the drinking', debt: 'the money trouble' })[k] || 'a secret';
  Object.assign(TXT, {
    dredged: (e, F) => { const r = e.x && e.x.r != null ? ST.T.R[e.x.r] : null, what = r && r.v[0] ? ', the year people said ' + ST.oldText(r, 0, F).replace(/^The /, 'the ') : ''; return (e.x && e.x.at === 'wed' ? 'At the wedding, ' : 'At candidates’ night, ') + F.p(e.w[0]) + ' asked ' + F.p(e.w[1]) + ' if ' + he(P(e.w[1])) + ' remembered ' + (e.x && e.x.y) + what + '.'; },
    confided: (e, F) => F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' about ' + ST.secretWord(e.x && e.x.k, P(e.w[0])) + '.',
    betrayed: (e, F) => F.p(e.w[1]) + ' told everyone what ' + F.p(e.w[0]) + ' had told ' + him(P(e.w[1])) + ' in confidence.',
    denied: (e, F) => F.p(e.w[0]) + ' looked ' + F.p(e.w[1]) + ' in the eye and said it wasn’t true.',
    lieout: (e, F) => F.p(e.w[1]) + ' found out ' + F.p(e.w[0]) + ' had lied.',
    planted: (e, F) => (e.x && e.x.ro ? F.p(e.w[0]) + ' told the bar that ' + F.p(e.w[1]) + ' had run off with somebody. ' + ST.pro(P(e.w[1]), 'He') + ' hadn’t.' : F.p(e.w[0]) + ' made sure people thought it was ' + F.p(e.w[1]) + '.'),
    covered: (e, F) => F.p(e.w[0]) + ' swore ' + F.p(e.w[1]) + ' was at ' + his(P(e.w[0])) + ' house all night.'
  });
  Object.assign(CAT, { dredged: 'gossip', confided: 'gossip', betrayed: 'gossip', denied: 'love', lieout: 'love', planted: 'trouble', covered: 'trouble' });
  // Stage S6-B (R24, R25, R22, R29, D85): a truck seen, witnesses and alibis, leaning on someone, an officer's favour, a hedge.
  // "a red ’09 Ford" (x.col, x.y, x.mk on a 'seen' event).
  ST.truckW = (x) => (x && x.mk != null ? (ST.D.COLORS[x.col] || '') + (x.y ? ' ’' + String(x.y).slice(2) : '') + ' ' + (ST.truckMk ? ST.truckMk(x.mk, x.y) : x.mk) : 'truck').replace(/^ /, '');
  const SEENAT = { bar: ['outside the bar again in the middle of the afternoon', 'going into the bar again in the middle of the afternoon'], clinic: ['at the clinic again', 'going into the clinic again'], motel: ['behind the motel again', 'walking around behind the motel again'] };
  const NIGHTW = (h) => (h >= 21 || h < 6 ? 'that night' : 'that day');
  const ALIBIAT = { bar: 'at the bar', mill: 'on shift at the mill', church: 'at church', diner: 'at the diner', school: 'at the school', home: 'at home with the family' };
  Object.assign(TXT, {
    seen: (e, F) => {
      const x = e.x || {}, b = P(e.w[1]), pl = x.at === 'lover' ? 'the ' + (x.ln || 'other') + ' place' : '';
      if (x.at === 'lover') return x.walk ? F.p(e.w[0]) + ' saw ' + F.p(e.w[1]) + ' walking up to ' + pl + ' after dark again.' : F.p(e.w[0]) + ' noticed ' + F.p(e.w[1]) + '’s ' + ST.truckW(x) + ' parked behind ' + pl + ' again.';
      if (x.at === 'bank') return x.walk ? F.p(e.w[0]) + ' saw ' + F.p(e.w[1]) + ' coming out of the bank with the manager, looking worried.' : F.p(e.w[0]) + ' noticed ' + F.p(e.w[1]) + '’s ' + ST.truckW(x) + ' outside the bank, and ' + he(b) + ' came out looking worried.';
      const at = SEENAT[x.at] || SEENAT.clinic;
      return x.walk ? F.p(e.w[0]) + ' saw ' + F.p(e.w[1]) + ' ' + at[1] + '.' : F.p(e.w[0]) + ' noticed ' + F.p(e.w[1]) + '’s ' + ST.truckW(x) + ' ' + at[0] + '.';
    },
    witness: (e, F, T) => { const x = e.x || {}, ce = T && e.c ? T.ei[e.c[0]] : null, nt = NIGHTW(ce ? ce.h : 23); if (x.how === 'bay') return F.p(e.w[0]) + ' is ready to tell the judge that the cab smelled of beer when ' + F.p(e.w[1]) + '’s ' + ST.vehKind(e) + ' came in to be fixed.'; if (x.how === 'shop') return F.p(e.w[0]) + ' told the police ' + he(P(e.w[0])) + ' saw ' + F.p(e.w[1]) + ' by the till at ' + (T && T.L[e.p] ? ST.plName(T.L[e.p], e.d) : 'the shop') + ' when nobody else was near it.'; return F.p(e.w[0]) + ' told the police ' + he(P(e.w[0])) + ' saw ' + F.p(e.w[1]) + (x.how === 'bar' ? ' on the way home from the bar ' + nt : x.st ? ' on ' + x.st + ' ' + nt : ' nearby ' + nt) + '.'; },
    alibi: (e, F, T) => { const x = e.x || {}, ce = T && e.c ? T.ei[e.c[0]] : null, nt = NIGHTW(ce ? ce.h : 23), n = x.n || 2; return x.at === 'home' ? F.p(e.w[0]) + ' was at home with the family ' + nt + ', and ' + (n >= 2 ? 'they all said so.' : 'the family said so.') : F.p(e.w[0]) + ' was ' + (ALIBIAT[x.at] || 'out') + ' with ' + (n >= 8 ? 'a crowd of people' : (NUMW[n] || n) + ' people') + ' ' + nt + ', so it couldn’t have been ' + him(P(e.w[0])) + '.'; },
    pressed: (e, F) => {
      const x = e.x || {}, a = P(e.w[0]), b = P(e.w[1]), what = ST.secretWord(x.k, b), why = ' ' + F.p(e.w[0]) + ' knows about ' + what + '.';
      if (x.u === 'vote') return F.p(e.w[1]) + ' voted ' + F.p(e.w[0]) + '’s way on ' + (ST.D.ISSUES[x.is] || 'the question') + '.' + why;
      if (x.u === 'hire') return F.p(e.w[1]) + ' gave ' + (x.kid != null && x.kid !== e.w[0] && P(x.kid) ? F.p(x.kid) : F.p(e.w[0])) + ' a job.' + why;
      return F.p(e.w[1]) + ' let ' + F.p(e.w[0]) + ' off the money ' + he(a) + ' owed.' + why;
    },
    letoff: (e, F) => F.p(e.w[1]) + ' pulled ' + F.p(e.w[0]) + ' over for driving drunk one night and drove ' + him(P(e.w[0])) + ' home instead of writing it up.',
    hedge: (e, F) => F.p(e.w[0]) + ' planted a hedge along the ' + ((e.x && e.x.ln) || 'neighbors’') + ' side.'
  });
  Object.assign(CAT, { seen: 'gossip', witness: 'trouble', alibi: 'trouble', pressed: 'trouble', letoff: 'trouble', hedge: 'trouble' });
  // Stage S12-C (D33, D36): half of a private talk caught, and a talk that changed a mind (a, b: what they thought, and now).
  Object.assign(TXT, {
    misheard: (e, F) => F.p(e.w[0]) + ' heard half of what ' + F.p(e.w[1]) + ' said to ' + F.p(e.w[2]) + (e.p >= 0 && ST.T.L[e.p] ? ' at ' + ST.plWord(ST.T.L[e.p], e.d) : '') + '.',
    changedmind: (e, F) => { const x = e.x, k = ST.issueW(x), by = F.p(e.w[1]), w = F.p(e.w[0]); return Math.abs(x.b) < Math.abs(x.a) ? w + ' isn’t so sure about ' + k + ' since talking to ' + by + '.' : x.a === 0 ? w + (x.b > 0 ? ' has come round to ' : ' has turned against ') + k + ' since talking to ' + by + '.' : w + (x.b > 0 ? ' is surer than ever about ' : ' is more set than ever against ') + k + ' since talking to ' + by + '.'; }
  });
  Object.assign(CAT, { misheard: 'gossip', changedmind: 'town' });
  // Who a story is about, for the screens: a wrong one that somebody made out of half a talk (r.ab empty) is about those
  // it names.
  ST.storyOf = (r) => (r.ab.length || !r.v[0] || r.v[0].tw !== 2 ? r.ab : r.v[0].w);
  // The question k in words, as it stood lately: which spot, or whom (ST.issueW).
  ST.askW = (k) => { const T = ST.T, is = T.council.issues.find((i) => i.k === k); if (is) return ST.issueW(is); if (k === 'guardrail' || k === 'honor') for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'vote' && e.x.k === k) return ST.issueW(e.x); } return ST.issueW({ k: k }); };
  // What someone thinks of a question, in words: "all for it", "not sure".
  ST.viewW = (v) => ['dead against it', 'against it', 'not sure', 'for it', 'all for it'][v + 2];
  // Stage S6-C (R27, R28): what the town calls someone, and its characters.
  // A tag in words: "The one who set the Dollar Barn fire" (long) and "The fire." (short, for talk). t: p.tag.
  const TAGW = {
    rescue: (e) => ['The one who pulled ' + (P(e.w[1]) ? ST.full(P(e.w[1])) : 'someone') + ' out of the flood water', 'The flood.'],
    checked: (e) => ['The one who found ' + (P(e.w[1]) ? ST.full(P(e.w[1])) : 'someone') + ' after the fall', 'The one who went and checked.'],
    crash: (e) => { const x = e.x || {}, d = x.dead != null && x.dead !== e.w[0] && P(x.dead) ? P(x.dead) : null; return [d ? 'The one in the wreck that killed ' + ST.full(d) : 'The one who wrecked drunk ' + ST.spotAt(x.at), 'The wreck.']; },
    jailed: (e) => [(e.x && e.x.mo >= 200 ? 'The one who went to prison' : 'The one who did time in the county jail'), 'Did time.'],
    killing: (e) => ['The one who killed ' + (P(e.w[1]) ? ST.full(P(e.w[1])) : 'a man') + ' outside the bar', 'The killing.'],
    embezzle: (e, T) => ['The one who took money from ' + (e.p >= 0 && T.L[e.p] ? ST.plName(T.L[e.p], e.d) : 'work'), 'The money.'],
    huntaccident: (e) => ['The one who shot ' + (P(e.w[0]) ? ST.full(P(e.w[0])) : 'someone') + ' on opening day', 'The hunting accident.'],
    dogbite: (e) => ['The one whose dog bit ' + (P(e.w[1]) ? ST.full(P(e.w[1])) : 'a child'), 'The dog.']
  };
  const TAGRW = {
    affair: (r, v, p) => { const o = r.v[v].w.map(P).find((q) => q && q !== p); return ['The one who ran around with ' + (o ? ST.full(o) : 'somebody else'), 'The affair.']; },
    theft: () => ['The one who took the money', 'The money.'],
    arson: (r) => { const e = ST.T.ei[r.ev], n = e && e.x && e.x.name; return ['The one who set the ' + (n ? n + ' ' : '') + 'fire', 'The fire.']; }
  };
  ST.tagWords = (t, p) => {
    const f = ST.tagRef ? ST.tagRef(t) : null; if (!f) return null;
    if (f.e) { const g = TAGW[f.e.k]; return g ? g(f.e, ST.T) : null; }
    const g = TAGRW[f.r.k]; return g ? g(f.r, f.v, p) : null;
  };
  // A town character's title, plain: "the busybody".
  ST.CHARW = { drunk: 'the town drunk', crank: 'the crank', busybody: 'the busybody', teller: 'the storyteller', saint: 'the town saint' };
  const CHARWHO = { drunk: 'the bartender drove ' + 'HIM home every night at closing', crank: 'HE spoke up at every council meeting', busybody: 'HE always knew first', teller: 'HE had a story for everything at the coffee table', saint: 'HE showed up for everybody' };
  Object.assign(TXT, {
    tagdropped: (e, F) => { const w = ST.tagWords(e.x && e.x.tg, P(e.w[0])); return 'People stopped calling ' + F.p(e.w[0]) + ' “' + (w ? w[0].replace(/^The/, 'the') : 'what they used to') + '.”'; },
    lastofkind: (e, F) => { const p = P(e.w[0]), k = e.x && e.x.k; return 'There’ll never be another ' + F.f(e.w[0]) + '. For years ' + (CHARWHO[k] || 'HE was part of the town').replace(/HIM/, him(p)).replace(/HE/, he(p)) + '.'; },
    newchar: (e, F) => F.p(e.w[0]) + ' is getting to be the new ' + (e.x && e.x.was != null && P(e.x.was) ? F.f(e.x.was) + ', ' + (ST.CHARW[e.x.k] || 'the town character') : (ST.CHARW[e.x && e.x.k] || 'character').replace(/^the /, '')) + ', people say.',
    spoke: (e, F) => F.p(e.w[0]) + ' spoke up at the council again, ' + (e.x && e.x.for ? 'for ' : 'against ') + ((e.x && ST.D.ISSUES[e.x.k]) || 'the question') + '.'
  });
  Object.assign(CAT, { tagdropped: 'gossip', lastofkind: 'loss', newchar: 'gossip', spoke: 'town' });
  // Wants, drink, care and endings, part A (S7-A, R14, R16, sim10.js): a dream made or given up, the bottle or me, the
  // flu that wasn't, the Tuesday meeting and a sponsor, years sober. Every pronoun through ST.pro.
  const DREAMDONE = { foreman: () => 'made foreman at the mill', shop: (p) => 'has a place of ' + his(p) + ' own', seat: () => 'won a seat on the council', leave: () => 'got out of town at last', farm: (p) => 'has a farm of ' + his(p) + ' own', family: (p) => 'has the big family ' + he(p) + ' always wanted' };
  const DREAMOF = { foreman: () => 'making foreman', shop: (p) => 'a place of ' + his(p) + ' own', seat: () => 'running for the council', leave: () => 'getting out of this town', farm: (p) => 'a farm of ' + his(p) + ' own', family: () => 'a big family' };
  ST.DREAMDONE = DREAMDONE; ST.DREAMOF = DREAMOF;
  const yrsOf = (n) => (n === 1 ? 'a year' : n + ' years');
  Object.assign(TXT, {
    dream: (e, F) => { const p = P(e.w[0]), k = e.x && e.x.k, y = e.x && e.x.yrs; return F.p(e.w[0]) + ' ' + (DREAMDONE[k] ? DREAMDONE[k](p) : 'did what ' + he(p) + ' always said ' + he(p) + ' would') + (y >= 2 ? ', after ' + yrsOf(y) + ' of wanting it' : '') + '.'; },
    gaveup: (e, F) => { const p = P(e.w[0]), k = e.x && e.x.k; return F.p(e.w[0]) + ' stopped talking about ' + (DREAMOF[k] ? DREAMOF[k](p) : 'what ' + he(p) + ' used to want') + '.'; },
    saidflu: (e, F) => F.p(e.w[1]) + ' told the neighbors ' + F.f(e.w[0]) + ' had the flu. It wasn’t the flu.',
    ultimatum: (e, F) => F.p(e.w[1]) + ' told ' + F.p(e.w[0]) + ': the bottle or me.',
    sponsor: (e, F) => F.p(e.w[1]) + ' is sponsoring ' + F.p(e.w[0]) + ' at the Tuesday meeting.',
    joinedaa: (e, F) => F.p(e.w[0]) + (e.x && e.x.bk ? ' went back to the Tuesday meeting at the church.' : ' went to the Tuesday meeting at the church for the first time.'),
    soberyears: (e, F) => { const n = (e.x && e.x.n) || 1; return F.p(e.w[0]) + ': ' + (n === 1 ? 'one year' : n + ' years') + ' sober.'; }
  });
  Object.assign(CAT, { dream: 'family', gaveup: 'loss', saidflu: 'family', ultimatum: 'love', sponsor: 'family', joinedaa: 'family', soberyears: 'family' });
  // Being sick, the last weeks, caring and the soup (S7-B, R41, R33, R32, D6, sim10.js). Every pronoun through ST.pro.
  const BENBY = { lodge: 'The Lodge held a spaghetti supper', vfd: 'The fire department held a pancake supper', church: 'The church held a potluck supper' };
  const quitAt = (e) => { const l = e.x && e.x.qp != null ? ST.T.L[e.x.qp] : null; return l ? ST.plName(l) : (e.x && e.x.quit) || 'work'; };
  Object.assign(TXT, {
    benefit: (e, F) => (BENBY[e.x && e.x.by] || BENBY.church) + ' for ' + F.p(e.w[0]) + ': ' + (((e.x && e.x.n) || 0) === 1 ? 'one plate' : ST.num((e.x && e.x.n) || 0) + ' plates') + ' and ' + ST.cash((e.x && e.x.raised) || 0, e.d) + '.',
    medbills: (e, F) => { const of = e.x && e.x.of != null && e.x.of !== e.w[0] && P(e.x.of) ? e.x.of : -1; return of >= 0 ? F.p(e.w[0]) + ' sold the truck to pay ' + F.f(of) + '’s doctor bills.' : F.p(e.w[0]) + ' sold the truck to pay the doctor bills.'; },
    sentfor: (e, F) => F.p(e.w[0]) + ' sent for ' + F.p(e.w[1]) + '.',
    cameback: (e, F) => (e.x && e.x.k === 'home' ? F.p(e.w[1]) + ' came home to sit with ' + F.f(e.w[0]) + '.' : F.p(e.w[1]) + ' came. They talked for an hour.'),
    stayedaway: (e, F) => (e.x && e.x.k === 'home' ? F.p(e.w[1]) + ' said ' + he(P(e.w[1])) + ' would come home to see ' + F.f(e.w[0]) + ', and never came.' : F.p(e.w[1]) + ' sat in the truck in the hospital lot, then drove home.'),
    regret: (e, F) => F.p(e.w[0]) + ' never made it right with ' + F.f(e.w[1]) + '.',
    caring: (e, F) => (e.x && e.x.quit ? F.p(e.w[1]) + ' quit ' + quitAt(e) + ' to look after ' + F.f(e.w[0]) + '.' : e.x && e.x.sp ? F.p(e.w[1]) + ' looks after ' + F.f(e.w[0]) + ' at home now.' : F.p(e.w[1]) + ' took on looking after ' + F.f(e.w[0]) + '.'),
    soup: (e, F) => F.p(e.w[0]) + ' brought ' + (D.SOUPS[e.x && e.x.d] || 'supper') + ' over to ' + F.f(e.w[1]) + '’s.',
    nobodycame: (e, F) => F.p(e.w[1]) + ' never came by while ' + F.f(e.w[0]) + ' was laid up.',
    backatdiner: (e, F, T) => F.p(e.w[0]) + ' was back at ' + (T.L[e.p] ? ST.pnEv(e, T) : 'the diner') + ' for the first time since. They clapped.'
  });
  // Babies, and whose they are (S8-A, R40, R23, sim10.js). Every pronoun through ST.pro.
  const oldExp = TXT.expecting, oldEng = TXT.engaged, oldBirth8 = TXT.birth, isF = (id) => P(id) && P(id).sex === 'f';
  const parOf = (c, p) => (c && p && c.pa.indexOf(p.id) >= 0 ? ST.pro(c, 'his') + ' ' + (p.sex === 'f' ? 'mother' : 'father') : null);
  const CALLOFF = ['They said it was the money.', 'They said it was too soon.', 'They said they wanted different things.'];
  Object.assign(TXT, {
    expecting: (e, F) => (e.x && e.x.um ? F.p(e.w[0]) + ' is expecting, and ' + he(P(e.w[0])) + '’s not married.' : oldExp(e, F)),
    engaged: (e, F, T) => (e.x && e.x.shotgun ? F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' are getting married, and soon. There’s a baby coming.' : oldEng(e, F, T)),
    birth: (e, F, T) => (e.x && e.x.tw2 ? F.p(e.w[0]) + ' came a few minutes later: twins for ' + F.p(e.w[1]) + (e.w[2] != null ? ' and ' + F.p(e.w[2]) : '') + '.' : oldBirth8(e, F, T)),
    miscarried: (e, F) => F.p(e.w[0]) + ' lost a baby in the third month and told no one' + (e.w[1] != null ? ' but ' + F.p(e.w[1]) : '') + '.',
    stillborn: (e, F) => F.p(e.w[0]) + (e.w[1] != null ? ' and ' + F.p(e.w[1]) : '') + ' lost their baby at birth.',
    toldparents: (e, F) => { const p = P(e.w[0]), q = P(e.w[1]), r = parOf(p, q); return F.p(e.w[0]) + ' told ' + (r || F.p(e.w[1])) + ' ' + he(p) + ' is expecting.'; },
    leftschool: (e, F) => F.p(e.w[0]) + (e.x && e.x.su ? ' didn’t go back to school in the fall.' : ' left school.'),
    adoptedout: (e, F) => F.p(e.w[0]) + '’s ' + (e.w.length > 4 ? 'babies' : 'baby') + ' went home with ' + F.p(e.w[1]) + ' and ' + F.p(e.w[2]) + '.',
    grandmaraised: (e, F) => F.p(e.w[0]) + '’s mother is raising the baby with ' + him(P(e.w[0])) + '.',
    boyleft: (e, F) => F.p(e.w[1]) + ' left town before the baby came.',
    fostered: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' took in ' + (e.w.length > 4 ? F.p(e.w[2]) + '’s children' : F.p(e.w[2]) + '’s ' + (isF(e.w[3]) ? 'daughter' : 'son') + ', ' + F.f(e.w[3])) + '.',
    adoption: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' brought home a baby ' + (e.x && e.x.g === 'm' ? 'boy' : 'girl') + ' from ' + ((e.x && e.x.ct) || 'away') + '. They named ' + him(P(e.w[2])) + ' ' + F.f(e.w[2]) + '.',
    revealed: (e, F) => {
      const x = e.x || {}, k = P(e.w[1]), own = e.w[2] == null, tf = own ? e.w[0] : e.w[2], hb = x.g >= 0 ? P(x.g) : null, his1 = ST.pro(k, 'his');
      if (x.how === 'will') return F.p(tf) + '’s will left something to ' + F.p(k.id) + ', and said why: ' + he(P(tf)) + ' was ' + F.f(k.id) + '’s father.';
      if (x.how === 'school') return F.p(k.id) + ' did the blood types in science class, came home and asked. ' + (mo8(k) ? F.p(k.pa[0]) + ' said it out loud: ' : '') + F.p(tf) + ' is ' + his1 + ' real father.';
      if (x.how === 'affair') return 'When the affair came out, people started counting. ' + F.p(tf) + ' is ' + F.p(k.id) + '’s real father, and now everyone says so.';
      if (x.how === 'clinic') return 'A blood test at the clinic showed ' + F.p(k.id) + (hb ? ' isn’t ' + F.p(hb.id) + '’s. ' : ' has another father. ') + F.p(tf) + ' is ' + his1 + ' real father.';
      if (!(x.by >= 0)) return 'It got around town: ' + F.p(tf) + ' is ' + F.p(k.id) + '’s real father.';
      return own ? F.p(tf) + ' told ' + F.p(k.id) + ' that ' + he(P(tf)) + ' is ' + F.f(k.id) + '’s real father.' : F.p(e.w[0]) + ' told ' + F.p(k.id) + ' who ' + his1 + ' real father is: ' + F.p(tf) + '.';
    },
    calledoff: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' called off the wedding. ' + (e.x && e.x.b ? 'They share a parent, and neither of them had known.' : CALLOFF[(e.x && e.x.r) || 0])
  });
  Object.assign(CAT, { miscarried: 'loss', stillborn: 'loss', toldparents: 'family', leftschool: 'school', adoptedout: 'family', grandmaraised: 'family', boyleft: 'family', fostered: 'family', adoption: 'family', revealed: 'family', calledoff: 'love' });
  { const c8 = ST.cat; ST.cat = (e) => (e.k === 'expecting' && e.x && e.x.um ? 'gossip' : c8(e)); }
  // The hard house (S8-C, R42), the town searches (R44) and growing old in public (R45): sim10.js.
  const sib8 = (e) => { const g = e.x && e.x.g; return (g === 'g' ? (e.x.n > 1 ? 'the girls' : 'the girl') : g === 'b' ? (e.x.n > 1 ? 'the boys' : 'the boy') : 'the children'); };
  const oldD8 = TXT.death, oldW8 = TXT.wedding;
  Object.assign(TXT, {
    hardhouse: (e, F) => { const p = P(e.w[0]); return F.p(e.w[0]) + ' hits ' + his(p) + (P(e.w[1]) && P(e.w[1]).sex === 'm' ? ' husband.' : ' wife.'); },
    leftwith: (e, F) => { const s = P(e.w[0]), to = e.x && e.x.k !== 'sis' && P(e.w[1]) ? 'to ' + F.p(e.w[1]) + '’s' : 'to ' + his(s) + ' sister’s, out of town,'; return F.p(e.w[0]) + (e.x && e.x.n ? ' took ' + sib8(e) + ' ' + to + ' in the night.' : ' went ' + to + ' in the night, and stayed.'); },
    steppedin: (e, F) => F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' ' + he(P(e.w[1])) + ' could come and stay, as long as ' + he(P(e.w[1])) + ' needed.',
    policecall: (e, F) => F.p(e.w[0]) + ' called the police to the ' + ((e.x && e.x.ln) || ST.LN(e.w[1])) + ' place.' + (e.x && e.x.r === 'in' ? ' They took ' + F.f(e.w[1]) + ' in.' : ' The officer had a word with ' + F.f(e.w[1]) + ' at the door, and left.'),
    gothelp: (e, F) => F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' what goes on at home.',
    wentback: (e, F) => F.p(e.w[0]) + ' went back to ' + F.p(e.w[1]) + '.',
    search: (e, F) => 'The siren went. ' + ST.num((e.x && e.x.n) || 0) + ' people searched for ' + F.p(e.w[0]) + '.',
    found: (e, F) => { const x = e.x || {}, l = D.FOUNDAT[x.k] || D.FOUNDAT.wander; return F.p(e.w[1]) + ' found ' + F.p(e.w[0]) + ' ' + (l[x.at || 0] || l[0]) + '.'; },
    keys: (e, F) => F.p(e.w[1]) + ' took ' + F.p(e.w[0]) + '’s car keys.',
    meals: (e, F) => F.p(e.w[1]) + ' has started bringing ' + F.p(e.w[0]) + ' supper.',
    pleasantview: (e, F) => F.p(e.w[0]) + ' moved to Pleasant View, the nursing home in Milford.',
    // One lost and found too late; one who died at Pleasant View; grown children who didn't want the wedding.
    death: (e, F, T) => { const s = oldD8(e, F, T), x = e.x || {}, q = P(e.w[0]); return s + (x.sf != null && P(x.sf) ? ' ' + F.p(x.sf) + ' found ' + him(q) + '.' : '') + (x.pv ? ' ' + ST.pro(q, 'He') + ' had been living at Pleasant View.' : ''); },
    wedding: (e, F, T) => { const s = oldW8(e, F, T), k = ((e.x && e.x.lk) || []).filter((id) => P(id)); return k.length ? s + ' ' + list(k.slice(0, 3).map((id) => F.f(id))) + (k.length > 1 ? ' weren’t' : ' wasn’t') + ' happy about it.' : s; }
  });
  Object.assign(CAT, { hardhouse: 'trouble', leftwith: 'family', steppedin: 'family', policecall: 'trouble', gothelp: 'family', wentback: 'family', search: 'town', found: 'town', keys: 'family', meals: 'family', pleasantview: 'family' });
  // The ones who left, classes and crowds (S8-B, R37, R38, R39, D42, sim10.js). A letter says what happened from the event
  // it tells of (its cause), in the writer's own words.
  const FARILL = { cancer: 'cancer', 'a bad heart': 'a bad heart', 'lung trouble': 'lung trouble', 'kidney failure': 'failing kidneys' };
  ST.letterNews = (e, F) => {
    F = F || PLAIN8; const x = e.x || {}, c = x.w == null && e.c && ST.T.ei[e.c[0]], p = P(e.w[0]), cx = (c && c.x) || {}, q = c && c.w[1] != null ? P(c.w[1]) : null;
    if (!c) return D.LETTER[x.w || 0] || 'all is well';
    const one = he(p);
    return ({ awaywed: () => one + ' got married, to ' + (q ? F.f(q.id) : 'someone') + ' from ' + (D.FARTOWN[cx.t] || 'away'), awaybaby: () => 'it’s a ' + (cx.s === 'm' ? 'boy' : 'girl') + (q ? ', ' + F.f(q.id) : ''), awaydiv: () => 'the marriage is over',
      awayjob: () => (cx.lost ? 'the job is gone' : one + ' has a new job, ' + (D.FARJOB[cx.j] || 'out there')), awayill: () => 'the doctors found ' + (FARILL[cx.k] || 'something'), awaywid: () => (q ? F.f(q.id) : 'the one ' + one + ' married') + ' has died' }[c.k] || (() => 'all is well'))();
  };
  const PLAIN8 = { p: (id) => { const p = P(id); return p ? ST.full(p) : 'someone'; }, f: (id) => { const p = P(id); return p ? p.fn : 'someone'; } };
  const RET8 = { 'after the reunion': 'for the class reunion and stayed', 'after the divorce': 'divorced', 'after a death': (e) => 'a ' + (P(e.w[0]) && P(e.w[0]).sex === 'f' ? 'widow' : 'widower'), 'after losing a job': 'without a job', 'from Milford': 'from Milford' };
  const ret8 = TXT.returned;
  const BSEAS = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'], mo8 = (k) => k.pa[0] >= 0 && P(k.pa[0]);
  // Someone nobody here had met (x.nw): the husband or wife from away, the children born there.
  const newOnes = (e, F) => {
    const l = ((e.x && e.x.nw) || []).map(P).filter((q) => q && e.w.indexOf(q.id) < 0); if (!l.length) return '';
    // (A husband or wife made while they were away never lived here: "came home with his wife, Teresa", S9 review.)
    const b = l.filter((q) => q.sex === 'm').length, n = l.length;
    return (newMate(e) ? ', and ' : ', with ') + (n === 1 ? 'a ' + (b ? 'boy' : 'girl') + ' nobody had met, ' + F.f(l[0].id) : ST.list(l.map((q) => F.f(q.id))) + ', ' + (n === 2 ? 'two' : n) + ' children nobody had met');
  };
  // [the one who came home, the husband or wife nobody here had met], or null.
  const newMate = (e) => { const nw = (e.x && e.x.nw) || [], m = e.w.map(P).find((q) => q && nw.indexOf(q.id) >= 0 && q.sp >= 0 && e.w.indexOf(q.sp) >= 0 && nw.indexOf(q.sp) < 0) || e.w.map(P).find((q) => q && nw.indexOf(q.id) >= 0 && e.w.some((id) => id !== q.id && nw.indexOf(id) < 0 && ((q.ex || []).indexOf(id) >= 0 || (P(id).ex || []).indexOf(q.id) >= 0))); return m ? [e.w.map(P).find((q) => q && q !== m && (q.sp === m.id || (q.ex || []).indexOf(m.id) >= 0 || (m.ex || []).indexOf(q.id) >= 0)), m] : null; };
  const CROWD8 = (k) => (D.CROWDS[k] || 'a crowd of kids');
  Object.assign(TXT, {
    returned: (e, F, T) => { const nm = newMate(e), e1 = nm ? { k: e.k, d: e.d, i: e.i, w: e.w.filter((id) => id !== nm[1].id), x: e.x, c: e.c, p: e.p } : e; let t = ret8(e1, F, T); if (nm) { const m = ' with ' + his(nm[0]) + ' ' + (nm[1].sex === 'm' ? 'husband' : 'wife') + ', ' + F.p(nm[1].id); t = /the funeral\.$/.test(t) ? t.replace(/ came home/, ' came home' + m + ',') : t.replace(/\.$/, m + '.'); } const w = RET8[e.x && e.x.why]; if (w) t = t.replace(/ came home/, ' came home ' + (typeof w === 'function' ? w(e) : w)); return t.slice(0, -1) + newOnes(e, F) + '.'; },
    awaywed: (e, F) => F.p(e.w[0]) + ' married ' + F.p(e.w[1]) + ', a ' + (isF(e.w[1]) ? 'woman' : 'man') + ' from ' + (D.FARTOWN[e.x && e.x.t] || 'away') + '.',
    awaybaby: (e, F) => F.p(e.w[0]) + ' had a ' + (e.x && e.x.s === 'm' ? 'boy' : 'girl') + ' out there: ' + F.f(e.w[1]) + '.',
    awaydiv: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' got divorced, far from here.',
    awayjob: (e, F) => (e.x && e.x.lost ? F.p(e.w[0]) + ' lost ' + his(P(e.w[0])) + ' job out there.' : F.p(e.w[0]) + ' has a new job out there, ' + (D.FARJOB[e.x && e.x.j] || 'and likes it') + '.'),
    awayill: (e, F) => F.p(e.w[0]) + ' is seriously ill, far from here: ' + ((e.x && FARILL[e.x.k]) || 'the doctors aren’t sure') + '.',
    awaywid: (e, F) => F.p(e.w[1]) + ', ' + F.f(e.w[0]) + '’s ' + (isF(e.w[1]) ? 'wife' : 'husband') + ', died of ' + ((e.x && e.x.c === 'in their sleep' ? 'nothing anyone could name, asleep' : e.x && e.x.c) || 'something sudden') + ', far from here.',
    letter: (e, F) => (e.x && e.x.call ? F.p(e.w[0]) + ' called ' + F.p(e.w[1]) + ': ' : F.p(e.w[1]) + ' got a letter from ' + F.p(e.w[0]) + ': ') + ST.letterNews(e, F) + '.',
    reunion: (e, F, T) => 'The class of ' + e.x.y + ' met in the gym: ' + e.x.n + ' came' + (e.x.aw ? ', ' + (e.x.aw === e.x.n ? 'all' : e.x.aw) + ' from out of town' : '') + '.',
    grounded: (e, F) => { const d = e.x && P(e.x.d); return F.p(e.w[0]) + ' grounded ' + F.p(e.w[1]) + (d ? ' over ' + F.p(d.id) : '') + '.'; },
    ranoff: (e, F) => F.p(e.w[0]) + ' went out the bedroom window and ran off to Milford.',
    pit: (e, F) => 'The deputy broke up a party at the gravel pit. It was mostly ' + CROWD8(e.x && e.x.cr) + '.',
    firstkiss: (e, F) => F.p(e.w[0]) + ' kissed ' + F.p(e.w[1]) + ' at the gravel pit.',
    firstcar: (e, F) => F.p(e.w[0]) + ' got a first car: ' + (/^[aeiou]/.test(ST.truckW(e.x)) ? 'an ' : 'a ') + ST.truckW(e.x) + ' that starts most mornings.',
    craze: (e, F) => 'Every kid at school is ' + ((D.CRAZES[e.x && e.x.i] || [])[2] || 'on to something new') + '. ' + F.p(e.w[0]) + ' started it.'
  });
  Object.assign(CAT, { awaywed: 'love', awaybaby: 'family', awaydiv: 'love', awayjob: 'work', awayill: 'loss', awaywid: 'loss', letter: 'family', reunion: 'school', grounded: 'family', ranoff: 'family', pit: 'trouble', firstkiss: 'love', firstcar: 'family', craze: 'school' });
  // Who comes to the funeral, and feuds handed down (S7-C, R34, R35, sim10.js).
  const FFNAME = (x) => (x && x.a && x.b ? 'the ' + ST.plural(x.a) + ' and the ' + ST.plural(x.b) : 'the two families');
  Object.assign(TXT, {
    skipped: (e, F) => F.p(e.w[0]) + ' didn’t come to ' + F.f(e.w[1]) + '’s funeral. Everyone noticed.',
    casserole: (e, F) => F.p(e.w[0]) + ' left ' + (D.SOUPS[e.x && e.x.d] || 'a casserole') + ' on ' + F.f(e.w[1]) + '’s porch.' + (e.x && e.x.u ? ' ' + F.f(e.w[1]) + ' hardly knew ' + ST.pro(P(e.w[0]), 'him') + '.' : ''),
    forbidden: (e, F) => { const f = e.c && e.c[1] && ST.T.ei[e.c[1]]; return F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' want to get married. ' + cap1(FFNAME(e.x)) + ' haven’t spoken' + (f ? ' since ' + ST.year(f.d) : ' in years') + '.'; },
    feudended: (e, F) => { const o = P(e.w[1]); return 'When ' + F.p(e.w[0]) + ' was born, ' + (o && o.sex === 'm' ? 'old ' : '') + F.p(e.w[1]) + ' showed up at the hospital with a stuffed bear. The feud between ' + FFNAME(e.x) + ' was over.'; },
    boycott: (e, F, T) => 'No ' + ((e.x && e.x.a) || 'one in that family') + ' will shop at ' + (T.L[e.p] ? ST.plName(T.L[e.p]) : 'that shop') + ' anymore.'
  });
  // Two churches, the graves, and the town's mood (S9-A, R58, R63, R64, sim11.js).
  const CHN = (k) => (k === 1 ? ST.GRACE : 'First Church'), nWord = (n) => (n < 13 ? ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][n] : ST.num(n));
  Object.assign(TXT, {
    pastorvisit: (e, F) => 'Pastor ' + F.p(e.w[1]) + ' has been coming by to see ' + F.p(e.w[0]) + ' on Thursdays.',
    churchsplit: (e, F) => nWord(e.x.n) + (e.x.n === 1 ? ' family' : ' families') + ' walked over to ' + CHN(e.x.to) + ' after the talk about Pastor ' + F.p(e.w[0]) + '.',
    switched: (e, F) => F.p(e.w[0]) + ' sits at ' + CHN(e.x.to) + ' now. ' + F.p(e.w[1]) + ' stayed at ' + CHN(e.x.fr) + '.',
    decoration: (e) => 'Decoration Day: flowers on ' + ST.num(e.x.n) + ' of ' + ST.num(e.x.of) + ' graves at Hillside' + (e.x.fl ? ', and flags for ' + (e.x.fl === 1 ? 'the one' : nWord(e.x.fl).toLowerCase()) + ' who served' : '') + '.',
    adopted: (e, F) => F.p(e.w[0]) + ' started bringing flowers to ' + F.p(e.w[1]) + '’s grave. Nobody had come in years.',
    titlebabies: (e) => nWord(e.x.n) + (e.x.wk ? ' babies since the ' + BSEAS[ST.ymd(e.d - 140).m] + '. Count back: it was a very long party after the championship.' : ' babies in nine weeks. Count back: the night of the championship.')
  });
  Object.assign(CAT, { pastorvisit: 'family', churchsplit: 'town', switched: 'town', decoration: 'town', adopted: 'family', titlebabies: 'town' });
  ST.CHN = CHN;
  // Football, fair week, summer jobs, the town's birthdays and the time capsule (S9-B, R59, R60, R62, R65, sim11.js).
  const FAIRW = { steer: 'steer', hog: 'hog', sheep: 'sheep', quilt: 'quilt', garden: 'vegetables', wood: 'woodwork', bake: 'baking' }, POSW = { QB: 'quarterback', RB: 'running back', WR: 'receiver', K: 'kicker', L: 'lineman' };
  const SUMW = { grocery: 'bagging groceries at', diner: 'washing dishes at', hardware: 'stocking shelves at', feed: 'loading feed at', farm: 'baling hay at', bakery: 'sweeping up at', pizza: 'making boxes at', cafe: 'wiping tables at', alley: 'handing out shoes at', thrift: 'sorting boxes at', florist: 'watering at', pharmacy: 'minding the counter at', dollar: 'stocking shelves at', garage: 'handing over wrenches at', motel: 'folding sheets at', salon: 'sweeping up at', groomer: 'drying dogs at', vet: 'cleaning cages at' };
  // A line for a yearly thing: the next one each year, so no two years running read the same (S9 review).
  const byYear = (e, L, k) => L[(ST.ymd(e.d).y + (k || 0)) % L.length];
  const CHECKW = ['Two dollars went to the church and the rest went to the movies.', 'It paid back a brother, with interest.', 'It went straight into a coffee can under the bed.', 'It went toward a guitar in a shop window.', 'It bought supper for the whole family.', 'It went on a pair of boots.', 'Half of it went in the bank. The other half went on burgers.', 'It bought a tank of gas and a present for a mother.', 'It sat in a drawer for a week, just to be looked at.', 'It was gone by Sunday.'], ENDW = ['The boss shook hands and said to come back next year.', 'There was a cake.', 'It went fast.', 'Nobody dropped anything all week.', 'The apron got folded and handed back.', 'There was a handshake, and a free lunch.', 'Nobody made a speech. There was a little extra in the envelope.', 'The last hour took all day.', 'School starts in a week.', 'Somebody else will have to find the good broom now.'];
  ST.FAIRW = FAIRW; ST.POSW = POSW;
  // On the book, and where a family shops (S19-A, D65, D73, sim16.js).
  const famsW = (e) => ST.plural(e.x.ln), toW = (e, T) => (e.x.to >= 0 && T.L[e.x.to] ? ' They go to ' + ST.plWord(T.L[e.x.to], e.d) + ' now.' : e.x.to === -1 ? ' They drive to Milford now.' : '');
  Object.assign(TXT, {
    onbook: (e, F, T) => 'The ' + famsW(e) + ' are on the book at ' + ST.pnEv(e, T) + '.' + (e.x.un ? ' ' + F.p(e.w[1]) + ' keeps it under the counter. The company doesn’t know.' : ''),
    tabcalled: (e, F, T) => F.p(e.w[1]) + ' called in the ' + famsW(e) + '’ tab at ' + ST.pnEv(e, T) + ': ' + ST.cash(e.x.n, e.d) + '.',
    tornout: (e, F, T) => 'When ' + F.p(e.w[0]) + ' died there was ' + ST.cash(e.x.n, e.d) + ' on the book at ' + ST.pnEv(e, T) + '. ' + F.p(e.w[1]) + ' tore out the pages and burned them in the stove.',
    // (Two homes with one name: the person says which. y: 'g' a grudge, 'p' the price; the rest what draws them to the other one.)
    leftstore: (e, F, T) => {
      const x = e.x, q = P(e.w[0]), at = ST.pnEv(e, T), two = q && T.H.some((h) => !h.gone && h.m.length && h.i !== q.hh && ST.hhName(h) === x.ln), who = two ? F.p(e.w[0]) + '’s family' : 'The ' + famsW(e);
      if (x.y === 'g') return who + vary(e, x, [' stopped going to ' + at + '.', ' won’t set foot in ' + at + ' anymore.', two ? ' has bought its last thing at ' + at + '.' : ' have bought their last thing at ' + at + '.']) + toW(e, T);
      if (x.y === 't') return who + vary(e, x, [' stopped going to ' + at + '. Their business got around, and it started there.', ' won’t go back to ' + at + '. Somebody there talked.']) + toW(e, T);
      if (x.y === 'p') return who + vary(e, x, [' stopped going to ' + at + '. It was the prices.', two ? ' counts every dollar now, and ' + at + ' lost out.' : ' count every dollar now, and ' + at + ' lost out.', ' left ' + at + ' for lower prices.']) + toW(e, T);
      return who + ' stopped going to ' + at + '.' + toW(e, T);
    }
  });
  // Late paychecks, the coffee can and the month that comes up short (S20-A, D11, D90, sim17.js). x.k the way they chose.
  const canAt = ST.canAt = (g) => (g ? 'in the garage' : 'behind the flour');
  const LESSW = { beans: ' put beans on the table four nights a week', walk: ' left the truck parked and walked', heat: ' turned the heat down and wore a coat indoors', phone: ' let the phone be shut off', cable: ' had the cable turned off', milk: ' watered down the milk' };
  const shortDid = {
    doctor: (e, F) => F.p(e.w[0]) + ' skipped the doctor', kin: (e, F) => F.p(e.w[0]) + ' borrowed from ' + F.p(e.w[1]), tab: (e, F, T) => F.p(e.w[0]) + ' put the groceries on the book' + (T.L[e.x.pl] ? ' at ' + ST.plWord(T.L[e.x.pl], e.d) : ''),
    overtime: (e, F) => F.p(e.w[0]) + ' took extra shifts at the mill', job2: (e, F) => F.p(e.w[0]) + ' took a second job', can: (e, F) => F.p(e.w[0]) + ' emptied a coffee can nobody at home knew about', less: (e, F) => F.p(e.w[0]) + (LESSW[e.x.v] || LESSW.beans)
  };
  ST.SHORTDID = shortDid; // (a later way through adds its own words)
  Object.assign(TXT, {
    latepay: (e, F, T) => 'Paychecks at ' + ST.pnEv(e, T) + ' are a week late.',
    foundstash: (e, F) => F.p(e.w[1]) + ' found ' + F.p(e.w[0]) + '’s coffee can ' + canAt(e.x.g) + ': ' + ST.cash(e.x.n, e.d) + '.' + (e.x.lk ? ' Somebody at the bank had said one word too many.' : '') + (e.x.dr ? ' It was gone by the weekend.' : ''),
    shortmonth: (e, F, T) => (shortDid[e.x.k] || shortDid.less)(e, F, T) + ' to get through ' + MONTHS[ST.ymd(e.d).m] + '.'
  });
  // Jobs that know things, the list by the register, and a shop held up at closing (S22-B, D77, D79, sim16.js).
  Object.assign(TXT, {
    leak: (e, F, T) => (e.x.k === 'stash' ? 'Somebody at ' + ST.pnEv(e, T) + ' said a word too many to ' + F.p(e.x.to) + ' about ' + F.p(e.w[1]) + '’s small bills.' : 'Word got out about ' + F.p(e.w[1]) + '. It started at ' + ST.pnEv(e, T) + '.'),
    badcheque: (e, F, T) => F.p(e.w[0]) + '’s name went up on the bad check list at ' + ST.pnEv(e, T) + ', over ' + ST.cash(e.x.n, e.d) + '.',
    robbery: (e, F, T) => ST.pnEv(e, T).replace(/^the /, 'The ') + ' was robbed at closing. ' + F.p(e.w[0]) + ' was alone at the register. ' + ST.cash(e.x.amt, e.d) + (e.x.pills ? ' and a shelf of pain pills' : '') + ' gone.'
  });
  Object.assign(CAT, { leak: 'gossip', badcheque: 'money', robbery: 'trouble' });
  // Room 6 at the motel, and what waits in the bays (S22-C, D78, D80, sim16.js). x.rm the room, x.d since when, x.pt the part.
  ST.partW = (n) => D.BAYPART[n] || 'a part';
  // What was wrecked, for whoever mended it: "car" or "truck".
  ST.vehKind = (e) => { const T = ST.T, c = (e.c || []).map((i) => T.ei[i]).find((x) => x && x.k === 'crash'), v = c && T.V ? T.V.find((y) => y.wr && y.wr.some((r) => r[0] === c.i)) : null; return v && ST.isCar(v) ? 'car' : 'truck'; };
  Object.assign(TXT, {
    stayedat: (e, F, T) => (e.x.y === 'fire' ? F.p(e.w[0]) + '’s family has' : F.p(e.w[0]) + ' has') + ' been in room ' + e.x.rm + ' at ' + ST.pnEv(e, T) + ' since ' + ST.dateStr(e.x.d).split(',')[0] + '.',
    inthebay: (e, F, T) => F.p(e.w[0]) + '’s ' + ST.truckW(e.x) + ' has been at ' + ST.pnEv(e, T) + ' two weeks, waiting on ' + ST.partW(e.x.pt) + ' from Milford.'
  });
  Object.assign(CAT, { stayedat: 'family', inthebay: 'work' });
  Object.assign(CAT, { latepay: 'money', foundstash: 'love', shortmonth: 'money' });
  // Things with a past, moving day and the estate sale (S20-B, D89, D93). x.tk the kind of thing, x.fr whose it was before: "his
  // father’s pocket watch", "her late husband’s rifle", "Ada Voss’s cedar chest", else its own name. nm: how to print somebody's name.
  ST.thingW = (x, own, nm) => {
    const d = D.THING[x.tk]; if (!d) return 'an old thing'; const o = P(own), f = x.fr != null ? P(x.fr) : null; if (!f || !o || f === o) return d[0];
    const k = ST.kin(o, f), g = f.sex === 'f', w = k === 'parent' ? (g ? 'mother' : 'father') : k === 'grandparent' ? (g ? 'grandmother' : 'grandfather') : o.wid === f.id || f.wid0 === o.id ? (g ? 'late wife' : 'late husband') : k === 'spouse' ? (g ? 'wife' : 'husband') : '';
    return (w ? ST.pro(o, 'his') + ' ' + w : nm ? nm(f.id) : ST.full(f)) + '’s ' + d[1];
  };
  Object.assign(shortDid, { pawn: (e, F) => F.p(e.w[0]) + ' pawned ' + ST.thingW(e.x, e.w[0], F.p), sell: (e, F) => F.p(e.w[0]) + ' sold ' + ST.thingW(e.x, e.w[0], F.p) + ' to ' + F.p(e.x.by) });
  const TWW = ['by hand', 'with one truck', 'with two trucks', 'with three trucks'];
  Object.assign(TXT, {
    pawned: (e, F) => F.p(e.w[0]) + ' pawned ' + ST.thingW(e.x, e.w[0], F.p) + ' in Milford for ' + ST.cash(e.x.n, e.d) + '.',
    gotback: (e, F) => (e.x.st ? 'The police found ' + ST.thingW(e.x, e.w[0], F.p) + ' and gave it back to ' + F.p(e.w[0]) + '.' : F.p(e.w[0]) + ' got ' + ST.thingW(e.x, e.w[0], F.p) + ' back from the pawn shop for ' + ST.cash(e.x.n, e.d) + '.'),
    lostthing: (e, F) => F.p(e.w[0]) + ' never got ' + ST.thingW(e.x, e.w[0], F.p) + ' back.',
    soldthing: (e, F) => F.p(e.w[0]) + ' sold ' + ST.thingW(e.x, e.w[0], F.p) + ' to a dealer from Milford for ' + ST.cash(e.x.n, e.d) + '.',
    movehelp: (e, F) => F.p(e.w[0]) + ', ' + F.p(e.w[1]) + ' and ' + F.p(e.w[2]) + ' moved the ' + ST.plural(e.x.ln) + ' ' + TWW[e.x.tr] + '.',
    foundpiano: (e, F) => F.p(e.w[0]) + ' found a piano in the basement. ' + (e.x.fr != null && P(e.x.fr) ? 'It was ' + F.p(e.x.fr) + '’s, and it wouldn’t go back up the stairs.' : 'It wouldn’t go back up the stairs.'),
    estatesale: (e, F) => 'Estate sale: the late ' + F.p(e.w[0]) + '. Everything goes.',
    toolatesale: (e, F) => (e.x.hr ? 'Nobody told ' + F.p(e.w[0]) + ' about the sale in time. By the afternoon ' + ST.thingW(e.x, e.w[0], F.p) + ' had sold.' : F.p(e.w[0]) + ' drove in for ' + ST.thingW(e.x, e.w[0], F.p) + '. It had sold that morning.')
  });
  Object.assign(CAT, { pawned: 'money', gotback: 'family', lostthing: 'loss', soldthing: 'money', movehelp: 'family', foundpiano: 'family', estatesale: 'town', toolatesale: 'loss' });
  // Plans with steps, and things lent (S23-A, D13, D23). ST.planGoal(x, p): "open a bakery"; ST.planGer: "opening a bakery"; ST.planStepW: one
  // step's name. x: the event's own, or the plan with its ty.
  const aBiz = (ty) => { const l = (D.BIZ[ty] || { label: 'shop' }).label; return (/^[aeiou]/.test(l) ? 'an ' : 'a ') + l; };
  ST.planGoal = (x, p) => (x.k === 'shop' ? (x.ty === 'farm' ? 'work a farm of ' + ST.pro(p, 'his') + ' own' : 'open ' + aBiz(x.ty)) : { house: 'buy a house', school: 'finish evening classes', seat: 'win a seat on the council', leave: 'get out of town' }[x.k]);
  ST.planGer = (x, p) => (x.k === 'shop' ? (x.ty === 'farm' ? 'a farm of ' + ST.pro(p, 'his') + ' own' : 'opening ' + aBiz(x.ty)) : { house: 'buying a house', school: 'evening classes', seat: 'the council race', leave: 'leaving town' }[x.k]);
  const PSTEP = { save: 'the savings', home: 'talking it over', find: 'finding the place', loan: 'the loan', quit: 'giving notice', open: 'the keys', move: 'moving in', apply: 'signing up', pay: 'the tuition', class: 'the classes', grad: 'finishing', talk: 'telling the family', knock: 'knocking on doors', file: 'filing for it', vote: 'the vote', lead: 'somewhere to go', tell: 'telling the family', go: 'the day' };
  ST.planStepW = (c) => PSTEP[c];
  // What happened at a step, after the name: "saved $9,000 to open a bakery".
  const planDid = (e, F) => {
    const x = e.x, p = P(e.w[0]), o = e.w.length > 1 ? F.p(e.w[1]) : '', $ = (n) => ST.cash(n, e.d), his = ST.pro(p, 'his'), T = ST.T, up = x.up ? ' again' : '';
    switch (x.sc) {
      case 'save': return x.b ? 'could not get the money together to ' + ST.planGoal(x, p) : x.k === 'leave' ? 'has some money put by to leave town' : x.a ? 'saved ' + $(x.a) + ' to ' + ST.planGoal(x, p) : 'has the money together to ' + ST.planGoal(x, p);
      case 'home': return x.b ? o + ' said no' + up : 'talked it over at home, and ' + o + ' said yes';
      case 'find': if (x.k === 'house') return x.b ? 'nothing ' + ST.pro(p, 'he') + ' can afford is for sale' : 'has ' + his + ' heart set on ' + (x.bare ? 'a lot' : 'a house') + ' on ' + x.st;
        return x.b === 'hold' ? o + ' won’t sign for the empty ' + (x.ty === 'farm' ? 'farm' : 'shop') : x.b ? (x.ty === 'farm' ? 'no farm is for sale' : 'nothing on Main is empty') : (x.ty === 'farm' ? 'walked the empty farm' : x.was ? 'looked over the old ' + x.was.replace(/^The /, '') + ' building' : 'found a place on Main') + (o ? ', and ' + o + ' will let it go' : '');
      case 'loan': return x.b ? (o ? o + ' at the bank' : 'the bank') + ' said no' + up : x.own ? 'has enough put by to do it without the bank' : (o ? o + ' at the bank' : 'the bank') + ' said yes to ' + $(x.a);
      case 'quit': return 'gave notice at ' + (x.at != null && T.L[x.at] ? x.pn || ST.plName(T.L[x.at]) : 'the job in ' + x.away);
      case 'open': return x.b ? 'somebody else got there first' : x.ty === 'farm' ? 'signed for the farm' : 'got the keys to the place on Main';
      case 'move': return x.b === 'taken' ? 'the house sold to somebody else' : x.b ? 'the money ran short on the house' : 'signed the papers on the house';
      case 'apply': return 'signed up for evening classes in Milford' + (o ? ', with a letter from ' + o : '');
      case 'pay': return x.b ? 'could not pay for evening classes' : 'paid ' + $(x.a) + ' for evening classes';
      case 'class': return x.b === 'baby' ? 'put off evening classes for the baby' : x.b ? 'dropped a term of evening classes, worn out' : 'is halfway through evening classes' + (x.kd && o ? ', while ' + o + ' watches the kids' : '');
      case 'grad': return 'finished evening classes in Milford';
      case 'talk': return x.b ? o + ' doesn’t want ' + ST.pro(p, 'him') + ' to run' : o ? 'told ' + o + ' about running for council' : 'made up ' + his + ' mind to run for council';
      case 'knock': return x.b ? o + ' shut the door on ' + ST.pro(p, 'him') : 'went door to door about the council' + (o ? ' with ' + o : '');
      case 'file': return x.b ? 'did not make it onto the ballot' : 'filed to run for council';
      case 'vote': return x.b ? 'lost the race for council' : 'won a seat on the council';
      case 'lead': return x.b ? 'found nothing in the city yet' : 'has a room waiting in the city' + (o ? ', through ' + o : '');
      case 'tell': return x.b ? 'is staying while ' + o + ' is sick' : 'told ' + (o || 'everybody') + ' about leaving';
      default: return x.b ? 'is staying because of ' + o : 'packed for the city';
    }
  };
  // Given up: why, where the plan has been named already.
  const planEnd = (e, F) => {
    const x = e.x, p = P(e.w[0]), o = e.w.length > 1 ? F.p(e.w[1]) : '', he = ST.pro(p, 'he');
    return x.b === 'love' ? he + ' won’t leave ' + o : x.b === 'kin' ? o + ' is sick' : x.sc === 'save' || x.sc === 'pay' ? 'the money never came together' : x.b === 'money' ? 'the money ran short' : x.b === 'baby' ? 'there is a baby now' : x.b === 'tired' ? 'it wore ' + ST.pro(p, 'him') + ' out' : x.b === 'full' ? he + ' never made it onto the ballot' : x.b === 'lost' ? he + ' lost' : x.sc === 'lead' ? he + ' found nothing in the city' : planDid(e, F);
  };
  const planOf = (e, F) => (e.x.up ? planEnd(e, F) : e.x.b === 'love' ? 'is staying because of ' + F.p(e.w[1]) : planDid(e, F));
  // Something lent: "ladder", or the thing with a past by its own name.
  ST.lentW = (w, id) => { if (w !== 'thing') return D.LEND[w][1]; const t = ST.thingOf(id); return t ? D.THING[t.k][1] : 'things'; };
  const lentE = (x) => (x.w === 'thing' ? D.THING[x.tk][1] : D.LEND[x.w][1]);
  Object.assign(TXT, {
    planstep: (e, F) => (e.x.up ? F.p(e.w[0]) + ' gave up on ' + ST.planGer(e.x, P(e.w[0])) + ': ' + planOf(e, F) + '.' : F.p(e.w[0]) + ': ' + planOf(e, F) + ' (' + e.x.n + ' of ' + e.x.tot + ').'),
    stillgot: (e, F) => F.p(e.w[0]) + ' to ' + F.p(e.w[1]) + ': “' + (e.x.w === 'cash' ? 'You remember that ' + ST.cash(20, e.d) + '?' : 'You still got my ' + lentE(e.x) + '?') + '” (' + e.x.mo + ' month' + (e.x.mo === 1 ? '' : 's') + ').'
  });
  Object.assign(CAT, { planstep: 'work', stillgot: 'family' });
  // Cars and trucks (S20-C, D88). ST.yrMk: "’79 Ford".
  const yrMk = ST.yrMk = (x) => '’' + String(x.y).slice(2) + ' ' + ST.truckMk(x.mk, x.y);
  Object.assign(TXT, {
    handmedown: (e, F) => F.p(e.w[0]) + ' got ' + F.p(e.w[1]) + '’s old ' + yrMk(e.x) + '.',
    onblocks: (e) => 'The ' + yrMk(e.x) + ' has gone up on blocks behind the ' + e.x.ln + ' place.'
  });
  Object.assign(CAT, { handmedown: 'family', onblocks: 'town' });
  // What's for supper and who does what (S21-A, D86, D87). ST.dishName: "Grandma Voss’s chili" in a home where she is somebody's
  // grandmother, "Ruth’s chili" where she lives herself, "Ruth Voss’s chili" anywhere else. h: whose table, or null.
  // The mill in full (S22-A, D71, sim16.js). x.ci is a customer (D.MILLCUST), x.pc its share of the mill's work.
  const CU = ST.custName = (i) => (D.MILLCUST[i] || ['a customer', 'boxes'])[0], CW = ST.custMakes = (i) => (D.MILLCUST[i] || ['', 'boxes'])[1];
  // Why the mill is short of work, on the end of a sentence: " after losing Tillbrook Shoes".
  ST.custWhy = (e) => (e.x && D.MILLCUST[e.x.ci] ? ' after losing ' + CU(e.x.ci) : '');
  const LOSTC = {
    gone: (n, w) => n + ' went out of business, and the mill lost its ' + w + '.',
    strike: (n, w, to) => n + ' was tired of waiting on strikes, and took its ' + w + ' to a mill in ' + to + '.',
    hard: (n, w, to) => 'Times are hard, and ' + n + ' found a cheaper mill in ' + to + ' for its ' + w + '.',
    old: (n, w, to) => n + ' got one late order too many off the old machines, and took its ' + w + ' to ' + to + '.',
    price: (n, w, to) => n + ' found somebody in ' + to + ' to make its ' + w + ' for less.'
  };
  Object.assign(TXT, {
    lostcustomer: (e) => (LOSTC[e.x.why] || LOSTC.price)(CU(e.x.ci), CW(e.x.ci), e.x.to || 'Ohio') + ' It was ' + e.x.pc + '% of the mill’s work.',
    newcustomer: (e) => 'The mill signed ' + CU(e.x.ci) + ' for ' + nWord(e.x.yrs).toLowerCase() + ' years of ' + CW(e.x.ci) + '.',
    board: (e) => (e.x.up ? nBig(e.x.n) + ' without anybody hurt at the mill. The board at the gate says so.' : 'The safety board at the mill gate went from ' + commaN(e.x.n) + ' days to zero.' + (e.x.rec ? ' It had never gone that long before.' : ''))
  });
  const nBig = (n) => (n === 365 ? 'A year' : n === 1000 ? 'A thousand days' : n === 2000 ? 'Two thousand days' : n + ' days');
  Object.assign(CAT, { lostcustomer: 'work', newcustomer: 'work', board: 'work' });
  // Gardens and the woods (S21-B, D94, D58, sim17.js and sim15.js). x.n on 'bigbuck' is a place in D.BUCKN.
  const bkN = ST.buckName = (n, up) => { const t = D.BUCKN[n] || 'the big one'; return up ? t.replace(/^./, (c) => c.toUpperCase()) : t; }, manyT = (n) => (n > 20 ? 'More times than anybody can count' : nWord(n) + ' times');
  Object.assign(TXT, {
    frost: () => 'A late frost.',
    frostkill: (e, F) => 'A late frost got ' + F.p(e.w[0]) + '’s ' + (e.x.lo < 27 ? 'whole garden' : 'tomatoes') + '.',
    coyote: (e, F) => (e.x.hens ? 'Coyotes got ' + (e.x.hens > 4 ? 'most' : nWord(e.x.hens).toLowerCase()) + ' of ' + F.p(e.w[0]) + '’s hens.' : 'Coyotes got ' + F.p(e.w[0]) + '’s ' + e.x.a + ', ' + e.x.n + '.'),
    bigbuck: (e, F) => (e.x.e === 'shot' ? F.p(e.w[0]) + ' got ' + bkN(e.x.n) + ', the big buck everybody’s been after' + (e.x.y > 0 ? ' for ' + (e.x.y === 1 ? 'a year' : nWord(e.x.y).toLowerCase() + ' years') : '') + '.' : e.x.e === 'died' ? (e.w.length ? F.p(e.w[0]) + ' found ' : 'Somebody found ') + bkN(e.x.n) + ', the big buck, dead of old age up on the ridge. Nobody ever got him.' : 'Everybody’s seen the big buck on the ridge. Nobody’s got him. They call him ' + bkN(e.x.n) + '.')
  });
  Object.assign(CAT, { frost: 'weather', frostkill: 'weather', coyote: 'loss', bigbuck: 'town' });
  // Herds (S21-C, D57, sim17.js). x.hk: 'dairy' or 'beef'; x.end: sold with the farm itself.
  Object.assign(TXT, {
    calving: (e) => 'Calving season at the ' + e.x.fam + ' farm: a light on at three.',
    herdsick: (e) => 'Half the ' + e.x.fam + ' herd is gone.' + (e.x.dry ? ' The drought got into the well, and then into them.' : ' A sickness went through the barn in two weeks.') + ' ' + nWord(e.x.left) + ' ' + (e.x.left === 1 ? 'cow is' : 'cows are') + ' left.',
    herdsale: (e) => 'The ' + ST.plural(e.x.fam) + ' sold the last of the herd' + (e.x.end ? ', and the farm goes next.' : e.x.lo ? '. The milk check no longer paid for the feed.' : '. The barn is empty.'),
    calledpete: (e, F) => F.p(e.w[0]) + ' called ' + F.p(e.w[1]) + ' at the grocery ' + ST.pro(P(e.w[0]), 'himself') + ' so ' + ST.pro(P(e.w[1]), 'he') + ' didn’t hear it from somebody else.'
  });
  Object.assign(CAT, { calving: 'work', herdsick: 'work', herdsale: 'work', calledpete: 'work' });
  shortDid.jars = (e, F) => F.p(e.w[0]) + ' fed the family out of the jars on the shelf';
  ST.dishName = (c, o, h) => {
    const p = P(o), d = D.DISHES[c][0]; if (!p) return d; const kin = h && h.m.indexOf(o) < 0 && h.m.some((i) => P(i).pa.some((a) => a >= 0 && P(a) && P(a).pa.indexOf(o) >= 0));
    return (h && h.m.indexOf(o) >= 0 ? p.fn : kin ? (p.sex === 'f' ? 'Grandma ' : 'Grandpa ') + p.ln : ST.full(p)) + '’s ' + d;
  };
  Object.assign(TXT, {
    learneddish: (e, F) => F.p(e.w[0]) + ' finally got ' + F.p(e.w[1]) + '’s ' + D.DISHES[e.x.d][0] + ' right.',
    chorefight: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' had it out about the dishes.'
  });
  Object.assign(CAT, { learneddish: 'family', chorefight: 'love' });
  // What sold at the estate sale: one row of x.it.
  const ESTW = { tools: 'The tools', table: 'The kitchen table and chairs', bed: 'A bed and a dresser', dishes: 'A box of dishes', rods: 'The fishing rods', mower: 'The mower', sewing: 'The sewing machine', books: 'Three boxes of books', chair: 'The good chair', jars: 'Forty canning jars' };
  ST.isCar = (v) => !!(v && D.CARMK[ST.truckCode(v.mk, v.y)]); // (a car, not a truck: display only)
  ST.estW = (r) => (r[0] === 'th' ? D.THING[r[4]][0].replace(/^./, (c) => c.toUpperCase()) : r[0] === 'truck' ? 'The ’' + String(r[3]).slice(2) + ' ' + ST.truckMk(r[4], r[3]) : ESTW[r[0]]);
  Object.assign(CAT, { onbook: 'money', tabcalled: 'money', tornout: 'money', leftstore: 'town' });
  // The machines and the inspector (S19-B, D69, D70, sim16.js).
  const EQN = { walkin: 'walk-in' }, eqn = ST.eqName = (k) => EQN[k] || (D.EQ[k] || ['machine'])[0], ofHeat = (e, T) => { const c = T.ei[(e.c || [])[0]]; return c && c.k === 'heatwave' ? ' in the heat' : c && (c.k === 'tstorm' || c.k === 'hailstorm' || c.k === 'tornado') ? ' during the storm' : ''; };
  const EQDO = { 'new': (k) => ' There’s a new one now.', fix: (k) => ' It was patched up for now.', no: (k) => ' There was no money to fix it.' }, plur = { taps: 1, dryers: 1, tubs: 1 };
  // What brought a score down, in the county's few words. y: a machine's code, 'dates', 'cats', 'kitchen' or '' for nothing much.
  ST.inspW = (y, n) => (y === 'dates' ? 'The dates on the milk had been changed' : y === 'cats' ? 'Cats at the back door' : y === 'kitchen' ? 'The kitchen could be cleaner' : D.EQ[y] ? 'The ' + D.EQ[y][0] + (plur[y] ? ' are' : ' is') + ' past ' + (plur[y] ? 'their' : 'its') + ' time' : n >= 94 ? 'Clean from front to back' : 'A few small things');
  Object.assign(TXT, {
    eqfail: (e, F, T) => {
      const x = e.x, k = x.it, at = ST.pnEv(e, T);
      if (k === 'sign') return 'The “' + x.lt + '” in the neon sign at ' + at + ' went dark.' + (x.do === 'new' ? ' ' + (P(e.w[0]) ? F.f(e.w[0]) : 'The owner') + ' had the whole sign done over.' : ' Nobody has climbed up to fix it.');
      if (k === 'roof') return 'The roof at ' + at + (ofHeat(e, T) ? ' leaked' + ofHeat(e, T) + '.' : ' let the rain in.') + (x.do === 'new' ? ' The whole roof was done again.' : x.do === 'fix' ? ' They tarred the worst of it.' : ' There are buckets under it. There was no money to fix it.');
      return 'The ' + eqn(k) + ' at ' + at + ' quit at ' + ST.hourW(e.h) + ofHeat(e, T) + '.' + (x.ch ? ' They had the ' + (T.L[e.p] && T.L[e.p].k === 'bakery' ? 'butter and eggs' : 'meat') + ' in the church freezer by ' + ST.hourW(e.h + 2) + '.' : EQDO[x.do](k).replace('There’s a new one now', plur[k] ? 'There are new ones now' : 'There’s a new one now').replace('It was', plur[k] ? 'They were' : 'It was').replace('fix it', plur[k] ? 'fix them' : 'fix it'));
    },
    inspected: (e, F, T) => 'The county gave ' + ST.pnEv(e, T) + ' ' + (/^8/.test(e.x.n) ? 'an ' : 'a ') + e.x.n + '. ' + ST.inspW(e.x.y, e.x.n) + '.'
  });
  Object.assign(CAT, { eqfail: 'work', inspected: 'town' });
  Object.assign(TXT, {
    injured: (e, F) => F.p(e.w[0]) + ' blew out a knee against ' + e.x.opp + '.',
    offer: (e, F) => 'A state college wrote to ' + F.p(e.w[0]) + '. They want ' + ST.pro(P(e.w[0]), 'him') + ' to play football.',
    coachfired: (e, F) => 'The school let Coach ' + F.p(e.w[0]) + ' go after three losing seasons.',
    project: (e, F) => F.p(e.w[0]) + (e.x.k === 'quilt' ? ' started a quilt for the county fair.' : e.x.k === 'garden' ? ' ordered seeds for the county fair.' : e.x.k === 'sheep' ? ' got a lamb to raise for the county fair.' : e.x.k === 'hog' ? ' got a pig to raise for the county fair.' : ' got a steer to raise for the county fair.'),
    champion: (e, F) => F.p(e.w[0]) + '’s ' + (e.x.k === 'quilt' ? 'quilt took best in show.' : e.x.k === 'garden' ? 'vegetables took best in show.' : FAIRW[e.x.k] + ' took grand champion at the fair.'),
    auction: (e, F) => F.p(e.w[1]) + ' bid ' + ST.cash(e.x.amt, e.d) + ' on ' + F.p(e.w[0]) + '’s ' + FAIRW[e.x.k] + ', and everyone knew why.',
    fairqueen: (e, F) => F.p(e.w[0]) + byYear(e, [' was crowned fair queen.', ' is this year’s fair queen.', ' won fair queen, and rode in on the hay wagon.', ' was named fair queen, and cried, and laughed about crying.', ' took the fair queen’s crown. The sash was too long and nobody minded.', ' is fair queen. The band played it twice.']),
    derby: (e, F) => (e.x.win ? F.p(e.w[0]) + ' won the demolition derby in the family’s old ' + ST.truckMk(e.x.mk, e.x.y) + '.' : F.p(e.w[0]) + ' drove the family’s old ' + ST.truckMk(e.x.mk, e.x.y) + ' in the demolition derby.') + ' ' + byYear(e, ['It will not run again.', 'They towed what was left.', 'The front end came home in the back of a pickup.', 'You could hear it on Main Street.', 'It went out on three wheels.', 'The radio still works. Nothing else does.', 'It caught fire a little, at the end.'], e.w[0]),
    // Shops (S14-A, D60, D67, sim16.js).
    tooknothing: (e, F, T) => F.p(e.w[0]) + ' took home nothing from ' + ST.pnEv(e, T) + ' this month.',
    drawershort: (e, F, T) => 'The drawer at ' + ST.pnEv(e, T) + ' came up ' + ST.cash(e.x.n, e.d) + ' short' + (e.x.ag ? ' again' : '') + ' on a ' + DAYFULL[ST.ymd(e.d).dow] + '.',
    accused: (e, F, T) => F.p(e.w[1]) + ' asked ' + F.p(e.w[0]) + ' about money missing from the drawer at ' + ST.pnEv(e, T) + '. ' + F.p(e.w[0]) + ' never touched it.',
    caughtdrawer: (e, F, T) => F.p(e.w[1]) + ' caught ' + F.p(e.w[0]) + ' taking from the drawer at ' + ST.pnEv(e, T) + '.' + (e.x.ct ? ' The police were called.' : ''),
    saidorder: (e, F, T) => { const L = e.w, n = Math.max(L.length, (e.x && e.x.n) || 1), end = ' out loud at ' + ST.pnEv(e, T) + ' for the first time in years.'; return n === 1 ? F.p(L[0]) + ' had to say ' + ST.pro(P(L[0]), 'his') + ' order' + end : (n === 2 && L[1] != null ? F.p(L[0]) + ' and ' + F.p(L[1]) : F.p(L[0]) + ' and ' + nWord(n - 1).toLowerCase() + ' other regulars') + ' had to say their orders' + end; },
    // A house made of parts, the cold and the fire company (S15-A, D81, D95).
    coldsnap: (e) => 'A cold snap. It was ' + (e.x.t < 0 ? Math.abs(e.x.t) + ' below zero' : e.x.t === 0 ? 'zero degrees' : e.x.t + (e.x.t === 1 ? ' degree' : ' degrees')) + ' before sunup.' + snapN(e),
    partfail: (e) => {
      const x = e.x, n = famN(e.w[0]), W0 = ST.PARTW[x.pt], y = x.y;
      if (x.hl) return (x.hl === 2 ? 'The wind took half the shingles off the ' + n + ' house, and the roof is leaking.' : 'The hail went through the roof at the ' + n + ' house.');
      if (x.mt) return 'The ' + n.slice(0, -1) + ' moved in and found ' + W0.found + '.';
      return W0.quit.replace('{n}', n) + (x.sn ? ' on the ' + (ORDW[x.sn] || 'worst') + ' night of the cold snap' : W0.when || '') + '.' + (x.pt === 4 ? ' Nobody had painted it since ' + y + '.' : x.o ? ' ' + W0.orig + ', from ' + y + '.' : ' ' + W0.put + ' ' + y + '.');
    },
    leftbroken: (e, F) => {
      const x = e.x, W0 = ST.PARTW[x.pt], a = x.ld ? '' : F.p(e.w[0]); // (whoever the sentence names, and nobody else)
      return (x.ld ? (e.w.length > 1 ? F.p(e.w[1]) : 'The bank') + ' hasn’t sent anybody about the ' + W0.n + ' at the ' + famN(e.w[0]) + ' house.' : x.sl ? a + ' keeps putting off the ' + W0.n + '.' : a + ' can’t afford ' + W0.fix + '.') + ' ' + W0.left;
    },
    // Who fixed it, and the storm and the men who came after (S15-B, D82, D96).
    gotfixed: (e, F) => {
      const x = e.x, W0 = ST.PARTW[x.pt], p = P(e.w[0]), n = famN(e.w[0]); if (x.by === 'own') return W0.own.replace('{0}', F.p(p.id)).replace('{0h}', ST.pro(p, 'his'));
      const d = W0.did.replace('{n}', n);
      return x.by === 'mil' ? 'A man from Milford ' + d + '.' : x.by === 'crew' ? 'A crew from ' + x.st + ' ' + d + ' in one afternoon.' : F.p(e.w[1]) + ' ' + d + (x.by === 'kin' || x.by === 'nb' ? ' and wouldn’t take money for it.' : '.');
    },
    fixedagain: (e, F) => ST.PARTW[e.x.pt].again.replace('{f}', fixerW(e, F)).replace('{n}', famN(e.w[0])) + '.',
    hailstorm: (e) => { const x = e.x, on = stsW(x.sts), n = nWord(x.n); return (x.w ? 'A hard wind came down ' + on + ' and took the shingles off ' + n.toLowerCase() + (x.n === 1 ? ' roof.' : ' roofs.') : 'Hail the size of ' + HAILSZ[x.sz || 0] + ' on ' + on + '. ' + n + (x.n === 1 ? ' roof is' : ' roofs are') + ' leaking.'); },
    scammed: (e, F) => 'That roofing outfit from ' + e.x.st + ' took ' + F.p(e.w[0]) + '’s ' + ST.cash(e.x.n, e.d) + ' and never came back.',
    // The neighbor and the mower (S15-C, D84).
    mowed: (e, F) => { const p = P(e.w[1]), n = ST.LN(e.w[1]); return F.p(e.w[0]) + [' mowed the ' + n + ' yard without being asked.', ' saw the grass getting long at the ' + famN(e.w[1]) + ' house and just mowed it.', ' cut the grass for ' + F.f(e.w[1]) + ' and didn’t knock.', ' went over with the mower and did ' + F.f(e.w[1]) + '’s yard too.'][Math.floor(ST.hash(e.w[0], e.w[1], ST.year(e.d)) * 4)]; },
    vfdjoin: (e, F) => F.p(e.w[0]) + ' joined the volunteer fire department.',
    soldout: (e, F, T) => ST.pnEv(e, T).replace(/^./, (c) => c.toUpperCase()) + ' sold its last ' + ST.goodOf(e.x.g)[2] + ' by ' + ST.hourW(e.h) + '.' + (e.x.n > 1 ? ' ' + nWord(e.x.n) + ' other shelves were bare by closing.' : e.x.n === 1 ? ' One other shelf was bare by closing.' : ''),
    lostsupplier: (e, F, T) => ST.pnEv(e, T).replace(/^./, (c) => c.toUpperCase()) + ' has to get its ' + ST.supplyW(e.x.k, e.x.g) + ' from Milford now that ' + e.x.sn + ' is gone.',
    notthesame: (e, F, T) => { const c = ST.causes(e)[0], d = ST.dishW(e.x.k, e.x.d); return 'Since ' + F.p(e.w[0]) + (c && c.k === 'death' ? ' died' : c && c.k === 'retired' ? ' retired' : ' left') + ', the ' + d + ' at ' + ST.pnEv(e, T) + (/dumplings|meatballs/.test(d) ? ' come' : ' comes') + ' out of a box. ' + (e.x.n === 1 ? 'Somebody who has eaten there for years noticed.' : 'The people who have eaten there for years noticed.'); },
    closedfor: (e, F, T) => ST.pnEv(e, T).replace(/^./, (c) => c.toUpperCase()) + ': ' + ST.closedNote(e) + '.',
    summerjob: (e, F, T) => F.p(e.w[0]) + ' is ' + (e.x.k === 'pool' ? 'a lifeguard at the town pool' : (SUMW[e.x.k] || 'helping out at') + ' ' + ST.plName(T.L[e.p])) + ' this summer.',
    firstcheck: (e, F) => F.p(e.w[0]) + ' got a first paycheck: ' + ST.cash(e.x.amt, e.d) + '. ' + CHECKW[e.x.w % CHECKW.length],
    firedsummer: (e, F, T) => F.p(e.w[0]) + ' was let go from ' + (T.L[e.p].k === 'park' ? 'the town pool' : ST.plName(T.L[e.p])) + ' in the middle of the summer, for not showing up.',
    summerend: (e, F, T) => 'Last day of the summer job for ' + F.p(e.w[0]) + ' at ' + (e.x.k === 'pool' ? 'the town pool' : ST.plName(T.L[e.p])) + '. ' + ENDW[e.x.w % ENDW.length],
    jubilee: (e, F, T) => 'The town turned ' + e.x.n + '. ' + ['There was a cake the size of a door.', 'The band played, the mayor read a long list of names, and everybody stayed for pie.', 'Old photographs were hung all down Main Street, and people stood looking for themselves.', 'The church bells rang once for every ten years.', 'They lit candles on the hall steps, and the wind blew them out twice.'][Math.floor(ST.hashK(T.seed, e.x.n, 'jub') * 5)],
    capsule: (e) => 'The town buried a time capsule under the flagpole, to be opened in ' + e.x.open + '.',
    capsuleopen: (e) => 'The ' + e.x.y + ' time capsule was opened. ' + (e.x.n === 0 ? 'Everyone who put something in it is still alive.' : e.x.n === e.x.of ? 'Everyone who put something in it is gone.' : nWord(e.x.n) + ' of the ' + (e.x.of === 2 ? 'two' : nWord(e.x.of).toLowerCase()) + ' people who put things in it ' + (e.x.n === 1 ? 'is' : 'are') + ' gone.')
  });
  // Farms are family land, and the mill hands' union (S9-C, R52, R54, sim11.js).
  const farmOf = (e) => 'the ' + (e.x.fam || 'old') + ' farm', sinceW = (e) => (e.x.y ? ' It had been ' + e.x.fam + ' land since ' + e.x.y + '.' : '');
  Object.assign(TXT, {
    landloan: (e, F) => F.p(e.w[0]) + ' borrowed ' + ST.cash(e.x.amt, e.d) + ' against the farm for ' + (e.x.ac ? e.x.ac + ' more acres.' : 'a new tractor.'),
    farmhurt: (e, F) => F.p(e.w[0]) + ' broke a leg under the tractor, with the crop still in the field.',
    harvestbee: (e, F) => nWord(e.x.n) + ' pickups came up the county road before sunup and brought in ' + F.p(e.w[0]) + '’s beans.',
    farmsplit: (e, F) => (e.x.buy ? F.p(e.w[0]) + ' bought out the others and kept ' + farmOf(e) + ' whole.' : 'The ' + e.x.fam + ' land was divided. ' + F.p(e.w[0]) + ' kept ' + e.x.ac + ' of its ' + e.x.ac0 + ' acres.'),
    landsold: (e, F) => 'The ' + e.x.fam + ' land, ' + e.x.ac + ' acres, was sold to ' + (e.x.co ? 'a company from the city' : P(e.x.by) ? F.p(e.x.by) : 'a neighbor') + '.' + sinceW(e),
    farmauction: (e) => 'The bank put ' + farmOf(e) + ', ' + e.x.ac + ' acres, up for auction in its own yard.' + sinceW(e),
    pennyauction: (e, F) => 'Nobody bid more than a penny. ' + F.p(e.w[0]) + ' got ' + farmOf(e) + ' back.',
    unionvote: (e) => 'The mill hands voted ' + (e.x.won ? 'yes' : 'no') + ' on a union, ' + (e.x.won ? e.x.n + ' to ' + e.x.no : e.x.no + ' to ' + e.x.n) + '.',
    strike: (e) => 'The mill hands walked out.' + (e.x.n ? ' All ' + nWord(e.x.n).toLowerCase() + ' of them.' : ''),
    crossed: (e, F) => F.p(e.w[0]) + ' crossed the picket line on day ' + e.x.n + '.',
    strikefund: (e) => 'First Church passed the plate for the strikers: ' + ST.cash(e.x.amt, e.d) + ' for ' + (e.x.n === 1 ? 'one family.' : nWord(e.x.n).toLowerCase() + ' families.'),
    strikeend: (e) => 'The strike is over after ' + e.x.n + ' days: ' + (e.x.sh ? 'the mill is closing.' : e.x.won ? 'the hands got their raise.' : 'the hands went back with nothing, and the ones who led it were let go.')
  });
  // Weather with a memory, droughts and floods, the days the country stopped, and the draft (S10-A, R68, R70, R71, R72).
  const wasIn = (e) => (e.x.wasY === ST.year(e.d) ? 'earlier this year' : 'in ' + e.x.wasY), inches = (n) => n + (n === 1 ? ' inch' : ' inches');
  const RECT = {
    hi: (e) => 'It hit ' + e.x.v + '°, the hottest day the town has on record. The old mark was ' + e.x.was + '°, ' + wasIn(e) + '.',
    lo: (e) => 'It got down to ' + e.x.v + '°, the coldest the town has on record. The old mark was ' + e.x.was + '°, ' + wasIn(e) + '.',
    snow: (e) => inches(e.x.v) + ' of snow in one storm, the most on record. The old mark was ' + inches(e.x.was) + ', ' + wasIn(e) + '.',
    wetrun: (e) => 'It has rained or snowed ' + e.x.v + ' days running, the longest on record. The old mark was ' + e.x.was + ', ' + wasIn(e) + '.'
  };
  // The days themselves, told plainly: what happened out there, and nothing about anyone's side of it.
  const WDT = {
    moon: 'A man walked on the moon, and the whole town stayed up to watch.',
    nixon: 'The president resigned, and every television in town was on for it.',
    shuttle: 'The space shuttle broke apart a minute after it went up. The school had it on for the children.',
    towers: 'The towers came down in New York. Nobody in town got any more work done that day.',
    lockdown: 'The pandemic was named a national emergency. Nobody knew yet how long it would be.'
  };
  // The same days in half a sentence: "the morning the towers fell".
  ST.WDNAME = { moon: 'the night of the moon landing', nixon: 'the night the president resigned', shuttle: 'the morning the shuttle was lost', towers: 'the morning the towers fell', lockdown: 'the night everything shut down' };
  const both = (e, F) => F.p(e.w[0]) + (e.w[1] != null ? ' and ' + F.p(e.w[1]) : '');
  const fromW = (w) => (w ? (w === 'the Gulf' ? 'the war in the Gulf' : w) : 'the war');
  Object.assign(TXT, {
    recordwx: (e) => (RECT[e.x.k] || RECT.hi)(e),
    wellsdry: (e, F, T) => 'Wells are going dry out on the county road' + (e.w.length && T.L[e.p] ? '. ' + F.p(e.w[0]) + ' is hauling water to ' + ST.plName(T.L[e.p]) : '') + '. It is the ' + (['', 'first', 'second', 'third', 'fourth', 'fifth'][e.x.n] || e.x.n + 'th') + ' dry summer in a row.',
    creeklow: (e) => (e.x.cs != null ? 'The creek is so low that something turned up in the mud, and the police came down to look at it.' : 'The creek is so low you can see ' + D.CREEKLOW[e.x.f % D.CREEKLOW.length] + '.'),
    dryend: (e) => 'It rained for a week, and the drought was over. It had lasted ' + nWord(e.x.n).toLowerCase() + ' years.',
    boughtout: (e, F) => (e.x.no ? both(e, F) + ' would not sell the house by the creek' + (e.x.yrs > 1 ? ' after ' + e.x.yrs + ' years in it' : '') + '.' : both(e, F) + (e.x.amt ? ' sold the house by the creek to the town for ' + ST.cash(e.x.amt, e.d) : ' had to leave the house by the creek when the town bought it') + '. It comes down, and nothing gets built there again.'),
    bench: (e, F, T) => (T.L[e.p] && T.L[e.p].bo ? 'The town put a bench with ' + F.p(e.w[0]) + '’s name on it in the green by the creek.' : 'The park got a bench with ' + F.p(e.w[0]) + '’s name on it.'),
    worldday: (e) => WDT[e.x.k] || WDT.moon,
    worldpeace: (e, F, T) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ((e.x || {}).v === 'st' ? ' both came out of their houses' + (T.L[e.p] && T.L[e.p].st ? ' on ' + T.L[e.p].st : '') + ' that evening, and one of them crossed the street. They are speaking again.' : (e.x || {}).v === 'ch' ? ' sat in the same pew that evening, and walked out talking. They are speaking again.' : ' were side by side at ' + (T.L[e.p] ? ST.pnEv(e, T) : 'the same place') + ((e.x || {}).v ? ' that evening' : ' when the news came') + ', and after that they were speaking again.'),
    draftnight: (e, F) => (e.x.n === 1 ? 'The draft lottery was on. ' + F.p(e.w[0]) + ' drew number ' + e.x.no + '.' : 'The draft lottery was on, and ' + nWord(e.x.n).toLowerCase() + ' young men in town sat in front of the television, waiting for their birthdays. ' + F.p(e.w[0]) + ' drew number ' + e.x.no + (e.x.low ? '. ' + (e.x.low === 1 ? 'One drew' : nWord(e.x.low) + ' drew') + ' a low one' : '') + '.'),
    pulledstrings: (e, F) => F.p(e.w[0]) + ' called in a favor, and the letter for ' + F.p(e.w[1]) + ' never came.',
    drafted: (e, F) => F.p(e.w[0]) + ' was drafted' + (e.x.dn ? '. The number was ' + e.x.dn : '') + '.',
    ran: (e, F) => F.p(e.w[0]) + ' got the letter from the draft board and went to Canada instead.' + (e.x.pa != null && P(e.x.pa) ? ' ' + F.p(e.x.pa) + ' won’t have ' + ST.pro(P(e.w[0]), 'his') + ' name said in the house.' : ''),
    killedaway: (e, F) => F.p(e.w[0]) + ' was killed in ' + fromW(e.x.war) + '.',
    missing: (e, F) => F.p(e.w[0]) + ' is missing in ' + fromW(e.x.war) + '. That is all the telegram says.',
    memorial: (e, F) => F.p(e.w[0]) + '’s name was read out in Founders Park' + (e.x.first ? '. It is the first one on the stone' : ' and cut into the stone. ' + (e.x.n === 2 ? 'There are two now' : 'There are ' + nWord(e.x.n).toLowerCase() + ' now')) + '.',
    warhome: (e, F) => F.p(e.w[0]) + ' came home from ' + fromW(e.x.war) + ' quieter.'
  });
  // S10-B (R69, R55, R74): what the years bring into a house, Main St against the world, and the county.
  const CUTW = { post: 'the post office will close next year', doctor: 'the clinic will have a doctor only on Tuesdays from next year', bank: 'the branch here will close next year' };
  Object.assign(TXT, {
    firsttv: (e, F, T) => (e.x.moon ? F.p(e.w[0]) + ' had bought the first color television on ' + e.x.st + ' in time for the moon landing. The whole street crowded into the front room to watch.' : F.p(e.w[0]) + ' got the first color television on ' + e.x.st + '. The whole street crowded into the front room to watch.'),
    bigbox: (e, F, T) => 'A supercenter opened in ' + (T.N ? T.N.name : 'Milford') + '.',
    chainbuy: (e, F, T) => F.p(e.w[0]) + ' sold ' + e.x.was + ' to a chain' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + '. The sign says ' + e.x.nn + ' now.' + (e.w[1] != null ? ' ' + F.p(e.w[1]) + ' had worked there longest, and was let go first.' : ''),
    bankbought: (e, F) => 'A bigger bank bought ' + e.x.was + '. The sign says ' + e.x.nn + ' now' + (e.w[0] != null ? ', and ' + F.p(e.w[0]) + ' is out of a job there' : '') + '.',
    cutback: (e) => (e.x.v === 'bank' ? 'The bank says ' : 'The county says ') + CUTW[e.x.v] + (e.x.ag ? ', and this time it means it' : '') + '.',
    serviceloss: (e, F, T) => (e.x.v === 'post' ? 'The post office moved into ' + (e.x.nm || (T.L[e.p] ? ST.pnEv(e, T) : 'town hall')) + '.' + (e.w[0] != null ? ' ' + F.p(e.w[0]) + (e.x.yrs >= 2 ? ' had run the old one for ' + e.x.yrs + ' years.' : ' had run the old one.') : '') : e.x.v === 'doctor' ? 'The clinic has a doctor only on Tuesdays now. The other days it’s the drive to ' + (T.N ? T.N.name : 'Milford') + '.' : 'The bank closed its branch here' + (e.w.length ? '. ' + (e.w.length === 1 ? F.p(e.w[0]) : ST.list(e.w.map((id) => F.p(id)))) + ' lost the job' : '') + '.'),
    countyrace: (e, F) => (e.x.won ? F.p(e.w[0]) + (e.x.again ? ' was elected county commissioner again, ' : ' was elected county commissioner over ') + (e.x.again ? 'over ' : '') + e.x.opp + ', ' + e.x.pct + ' percent to ' + (100 - e.x.pct) + '.' + (e.x.road ? ' The county road is getting fixed.' : '') : F.p(e.w[0]) + ' ran for county commissioner and lost to ' + e.x.opp + ', ' + (100 - e.x.pct) + ' percent to ' + e.x.pct + '.')
  });
  // S10-C (R76, R77, R73): newcomers, strangers on Route 9 and 2020.
  const PASSN = (x) => (x.k === 'regular' ? x.n + ', a ' + (x.j || 'trucker') + ' from ' + x.from : x.k === 'family' ? x.n.replace(/^the /, 'The ') + ' from ' + x.from : x.n + ', from ' + x.from);
  // A name as it was just before a story ("married Pam Stevens", not by her new name).
  const nameWas = (id, i) => { const p = P(id); return p ? p.fn + ' ' + ST.lnAt(p, i) : ''; };
  const MASKW = [' fell out over wearing masks. They had been friends.', ' had words in the parking lot about masks, and neither has called since.', ', friends for years, stopped speaking over a piece of cloth.', ' argued about masks until somebody asked them both to leave.', ' used to sit together. After what was said about masks, they don’t.'];
  Object.assign(TXT, {
    kinfollowed: (e, F) => { const p = P(e.w[0]), q = P(e.w[1]); return F.p(e.w[0]) + '’s ' + (q && q.sex === 'f' ? 'sister' : 'brother') + ' ' + F.f(e.w[1]) + ' moved to town too' + (q && q.sp >= 0 ? ', with the family' : '') + '.'; },
    firstoutsider: (e, F) => F.p(e.w[0]) + ' won a seat: the first one on the council who is not from here' + (e.x.from ? '. ' + ST.pro(P(e.w[0]), 'He') + ' came from ' + e.x.from : '') + '.',
    stranger: (e, F, T) => (e.x.k === 'family' ? PASSN(e.x) + ' broke down on Route 9 and took a room at ' + (T.L[e.p] ? ST.plName(T.L[e.p]) : 'the motel') + '.' : e.x.k === 'drifter' ? 'Somebody has been sleeping in the park. The name is ' + PASSN(e.x) + '.' : PASSN(e.x) + ', stopped at ' + (T.L[e.p] ? ST.plName(T.L[e.p]) : 'the diner') + ' for the first time.'),
    roadstay: (e, F) => F.p(e.w[0]) + ', the ' + (e.x.j || 'trucker') + ' from ' + e.x.from + ', married ' + F.p(e.w[1], nameWas(e.w[1], ((e.c || []).map((i) => ST.T.ei[i]).find((x) => x && x.k === 'wedding') || e).i)) + ' and stayed.',
    lockdown: () => 'The town shut down. The school sent everyone home, the diner and the bar went dark, and nobody knew for how long.',
    masksfight: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + MASKW[Math.floor(ST.hash(e.w[0], e.w[1], e.d) * MASKW.length)],
    rodeitout: (e, F) => F.p(e.w[0]) + ' came home from ' + (e.x.city || 'the city') + ' to ride it out.',
    lotchurch: (e, F, T) => 'Church was in the parking lot' + (T.L[e.p] ? ' at ' + ST.plName(T.L[e.p]) : '') + ', everyone in their own car with the windows down.',
    openagain: (e) => 'The town opened up again.' + (e.x.n ? ' It had lost ' + (e.x.n === 1 ? 'one of its own' : nWord(e.x.n).toLowerCase() + ' of its own') + ' to the virus.' : ' It had not lost anyone to the virus.'),
    notback: (e, F, T) => (e.x.n === 1 ? F.p(e.w[0]) + ' never went back to ' : list(e.w.map((id) => F.p(id))) + (e.x.n > e.w.length ? ' and ' + (e.x.n - e.w.length) + ' more' : '') + ' never went back to ') + (T.L[e.p] ? ST.pnEv(e, T) : 'the old place') + (e.x.n === 1 ? ' as a regular' : ' as regulars') + ' after the lockdown.'
  });
  { const o = TXT.funeral; TXT.funeral = (e, F, T) => (e.x.lot ? 'Ten people were allowed at the grave for ' + F.p(e.w[0]) + '. The rest sat in their cars along the road.' : o(e, F, T)); }
  { const o = TXT.graduated; TXT.graduated = (e, F, T) => o(e, F, T) + (e.x.drive ? ' They drove past the school one car at a time, and the diplomas went in through the window.' : ''); }
  { const o = TXT.game; TXT.game = (e, F, T) => o(e, F, T) + (e.x.drive ? ' The stands were empty. People watched from their trucks along the fence.' : ''); }
  Object.assign(CAT, { kinfollowed: 'family', firstoutsider: 'town', stranger: 'town', roadstay: 'love', lockdown: 'town', masksfight: 'trouble', rodeitout: 'family', lotchurch: 'town', openagain: 'town', notback: 'town' });
  // S11-A (R79, R78): bad bends that earn names, places named for the people the town lost, and legends that need tellers.
  // What a council question is about when it is one spot or one person ("a guardrail at Raines Bend").
  const honName = (hk, p) => D.HONK[hk][2].replace('{n}', p ? p.ln : 'the old');
  ST.honName = honName;
  ST.spotNick = (k, day) => { const s = ST.T.spots && ST.T.spots[k], e = s && s.name ? ST.T.ei[s.ev] : null; return s && s.name && (day == null || !e || e.d <= day) ? s.name : ''; };
  ST.issueW = (o) => {
    if (!o) return '';
    if (o.k === 'guardrail' && o.at) return 'a guardrail at ' + (ST.spotNick(o.at) || ST.spotName(o.at));
    if (o.k === 'honor' && o.who != null && P(o.who) && D.HONK[o.hk]) return 'naming ' + D.HONK[o.hk][1] + ' for ' + ST.full(P(o.who));
    return D.ISSUES[o.k] || 'the question';
  };
  // What an old day is called when somebody brings it up ("the flood", "the year we won it all").
  const OLDW = { flood: 'the flood', tornado: 'the tornado', title: 'the year we won it all', gtitle: 'the year the girls won state', millclosed: 'the day the mill closed', blizzard: 'the blizzard', fire: 'the fire', millaccident: 'the accident at the mill', schoolclosed: 'the school closing', killing: 'that night at the bar',
    bypasscancel: 'the year we stopped the bypass', lockdown: 'the spring everything shut down', bigbuck: 'the big buck', soldout: 'the winter the shelves were bare', strike: 'the strike', search: 'the night everybody went out searching', huntaccident: 'what happened up at deer camp', founded: 'the first year' };
  ST.oldWhat = (e) => (e.k === 'crash' ? 'the wreck ' + ST.spotAt(e.x && e.x.at) : e.k === 'worldday' ? ST.WDNAME[e.x.k] || 'that day' : e.k === 'honored' ? 'how ' + D.HONK[e.x.hk][1] + ' got its name' : OLDW[e.k] || 'the old days');
  // How the story has grown, by how many hands it has been through (x.g).
  const GREW = {
    flood: [['The water was a foot higher this time.', 'The water came up faster this time.'], ['By now the water was up to the second floor.', 'This time there was a cow on the roof.'], ['By now you could row to the steeple.', 'This time the whole of Main St floated.']],
    tornado: [['The wind was a little louder this time.', 'This time it took the porch too.'], ['By now it had carried off a truck.', 'This time it came through twice.'], ['By now it had carried off the whole street and brought half of it back.', 'This time it played the church bell on the way out.']],
    blizzard: [['The drifts were a foot deeper this time.', 'It snowed a day longer this time.'], ['By now the snow was over the porch roofs.', 'This time they dug a tunnel to the barn.'], ['By now it had snowed until June.', 'This time nobody saw the sun for a month.']],
    title: [['They won it by a little more this time.', 'The other side was bigger this time.'], ['By now they had won it by forty.', 'This time it was snowing, too.'], ['By now the other side had gone home at halftime.', 'This time nobody on the team had shoes.']],
    founded: [['There were fewer houses this time.', 'The winter was longer this time.'], ['By now there was nothing here but mud and one stove.', 'This time they came on foot.'], ['By now they had carved the town out of solid rock.', 'This time there were wolves.']],
    other: [['It had grown a little since last time.', 'There was a part nobody had heard before.'], ['By now twice as many people had been there.', 'It took a good deal longer to tell.'], ['By now hardly any of it was how it happened.', 'By now it was mostly a good story.']],
    hard: [['The worst part was left out.', 'The telling stopped short, as it always does.'], ['The worst part was still left out.', 'It was told quieter this time.'], ['Nobody is sure any more how much of it is so.', 'It has turned into a warning by now.']]
  };
  GREW.gtitle = GREW.title;
  GREW.bigbuck = [['He had two more points this time.', 'He was a little bigger this time.'], ['By now he had twenty points.', 'This time he looked right at them and winked.'], ['By now he was the size of a horse.', 'This time he took the rifle with him.']];
  const HARDL = { crash: 1, killing: 1, millaccident: 1, search: 1, huntaccident: 1, fire: 1, honored: 1, worldday: 1 };
  const LASTW = { bigbuck: 'who hunted the big buck', flood: 'who saw the water', tornado: 'who saw it come down the street', founded: 'who came here the first year', blizzard: 'who dug out of that snow', strike: 'who stood at the mill gate that year', millclosed: 'who heard the last whistle', schoolclosed: 'who was here when the school closed', title: 'who was here the year they won it', gtitle: 'who was here the year the girls won it', bypasscancel: 'who stopped the bypass',
    crash: 'who was there at the wreck', killing: 'who was at the bar that night', millaccident: 'who was on the floor the day of the accident', search: 'who walked that field with a flashlight', huntaccident: 'who was up at deer camp', fire: 'who watched it burn' };
  const legendOf = (e) => ST.causes(e).find((x) => D.LORE[x.k]) || null;
  Object.assign(TXT, {
    named: (e, F) => 'People have started calling ' + ST.spotName(e.x.at) + ' ' + e.x.n + (e.w.length ? ', after ' + F.p(e.w[0]) : '') + '. ' + (e.x.dead > 1 ? nWord(e.x.dead) + ' people have died there.' : e.x.dead === 1 ? 'One person has died there, and others were hurt.' : 'Too many people have been hurt there.'),
    honored: (e, F) => D.HONK[e.x.hk][1].replace(/^./, (c) => c.toUpperCase()) + ' is ' + honName(e.x.hk, P(e.w[0])) + ' now, for ' + F.p(e.w[0]) + '.',
    scholarship: (e, F) => F.p(e.w[0]) + ' got the ' + (P(e.x.who) ? P(e.x.who).ln + ' ' : '') + 'Scholarship at graduation: ' + ST.cash(e.x.amt, e.d) + ' from the town.',
    toldagain: (e, F) => { const l = legendOf(e), k = l ? l.k : 'other', set = GREW[k] || (HARDL[k] ? GREW.hard : GREW.other), row = set[Math.min(3, e.x.g || 1) - 1]; return F.p(e.w[1]) + ' told ' + F.p(e.w[0]) + ' about ' + (l ? ST.oldWhat(l) : 'the old days') + ' again. ' + row[Math.floor(ST.hash(e.w[0], e.w[1], e.d) * row.length)]; },
    lastwitness: (e, F) => { const l = legendOf(e); return 'With ' + F.p(e.w[0]) + ' goes the last of us ' + (LASTW[e.x.k] || 'who was there') + (l ? ' in ' + ST.year(l.d) : '') + '.'; }
  });
  // The Ledger has an editor (S11-B, R80): what was printed, who wrote in and what about, and what the paper took back.
  const isT = (x) => ST.issueW(x), WXS = { hi: 'summer', lo: 'winter', snow: 'winter', wetrun: 'spring' };
  // Two headlines take turns, by the years (x.v) and by the first or second time on one question (S11 review; D.EDALT).
  ST.edTitle = (e) => { const a = e.x.n < 3 && (e.x.v || 0) !== (e.x.n === 2 ? 1 : 0) ? D.EDALT[e.x.k] : null, r = D.EDTITLE[e.x.k]; return a ? a[e.x.sd > 0 ? 0 : 1] : r ? r[(e.x.sd > 0 ? 0 : 1) + (e.x.n >= 3 ? 2 : 0)] : 'A word on ' + isT(e.x); };
  const GTOPIC = {
    promoted: (q) => q + ' and that promotion', vote: (q, g) => 'how ' + q + ' voted' + (g && g.k === 'vote' ? ' on ' + isT(g.x) : ''), millfight: (q) => q + ' and the fight at the mill', evicted: (q) => 'being put out of a house by ' + q,
    tabcalled: (q) => q + ' and what was owed at the store', dogbite: (q) => q + ' and the dog bite', barking: (q) => q + ' and that dog', henskilled: (q) => q + ' and the hens', rooster: (q) => q + ' and that rooster', truckclip: (q) => q + ' and the trucks on Main', crossed: (q) => q + ' and the picket line', plowedlast: (q) => q + ' and the snowplow', farmsold: (q) => q + ' and the farm that was sold'
  };
  const PRINTW = { theft: (q) => q + ' had been stealing', arson: (q) => q + ' had set a fire', windfall: (q) => q + ' had come into a lot of money' };
  Object.assign(TXT, {
    // (S11-C, R81) The pictures come back, and a picture comes down.
    photo: (e, F, T) => {
      const o = T.ei[e.x.ph], w = o ? o.w : [], nm = (id) => F.p(id, nameWas(id, o.i)), q = e.x.by >= 0 ? F.p(e.x.by) : 'Somebody', K = o ? o.k : '', n = o && o.x ? o.x.n : 0;
      const t = K === 'wedding' ? ' took a picture at the wedding of ' + nm(w[0]) + ' and ' + nm(w[1]) : K === 'graduated' ? ' took a picture of the class of ' + ST.year(o.d) + ', caps and all' : K === 'title' ? ' took a picture of the team, the whole line of them' : K === 'gtitle' ? ' took a picture of the girls’ team' : K === 'homecoming' ? ' took a picture of ' + F.p(w[0]) + ' and ' + F.p(w[1]) + ' at homecoming'
        : K === 'bday' ? ' took a picture when ' + F.p(w[0]) + ' turned ' + n : K === 'wedanniv' ? ' took a picture of ' + F.p(w[0]) + ' and ' + F.p(w[1]) + ', ' + n + ' years married' : K === 'visit' ? ' took a picture at Christmas, with ' + F.p(w[0]) + ' home' : ' took a picture';
      return q + t + '. It’s ' + (!e.x.at ? 'in a drawer for now.' : e.x.at === 'h' ? 'up on the wall at home.' : 'up on the wall at ' + (T.L[e.p] ? ST.pnEv(e, T) : 'the hall') + '.');
    },
    photodown: (e, F, T) => {
      const x = e.x, o = T.ei[(e.c || [])[0]], was = x.cl && o && o.x && o.x.name ? o.x.name : x.co && o && o.x && o.x.was ? o.x.was : plN(T, e.p) || 'the place', pic = ST.photoW(T.ei[x.ph]), to = x.to != null ? F.p(x.to) : '', nw = !x.cl && !x.co ? e.w[to ? 1 : 0] : null;
      const a = x.cl ? 'The walls at ' + was + ' came down to bare nails.' : x.co ? 'The chain took the old ' + (x.n > 1 ? 'pictures' : 'picture') + ' down at ' + was + '.' : (nw != null ? F.p(nw) : 'The new owner') + ' took the old ' + (x.n > 1 ? 'pictures' : 'picture') + ' down at ' + was + '.';
      return a + (to ? ' ' + to + ' asked for ' + pic + ' and hung it at home.' : ' Nobody asked for ' + (x.n > 1 ? 'them' : 'it') + '.') + (x.mad >= 3 ? ' The regulars noticed.' : '');
    },
    editorial: (e, F) => F.p(e.w[0]) + '’s editorial: “' + ST.edTitle(e) + (/[?!]$/.test(ST.edTitle(e)) ? '”' : '.”') + (e.x.n > 1 ? ' ' + ST.pro(P(e.w[0]), 'He') + ' has written about it ' + (e.x.n === 2 ? 'twice' : nWord(e.x.n).toLowerCase() + ' times') + ' now.' : '') + (e.x.foe != null && P(e.x.foe) && e.x.foe !== e.w[0] ? ' The mayor, ' + F.p(e.x.foe) + ', comes off badly in it.' : ''),
    lettered: (e, F) => {
      const x = e.x, a = F.p(e.w[0]), g = ST.causes(e)[0], q = x.t === 'grudge' && e.w[1] != null ? F.p(e.w[1]) : '', no = x.pr ? '' : ' It never ran.';
      if (x.t === 'wx') return a + ' wrote in to say the ' + (WXS[g && g.x && g.x.k] || 'winter') + ' of ' + x.y + ' was worse.';
      if (x.t === 'plow') return a + ' wrote to the Ledger about the plow getting to ' + x.st + ' last.' + no;
      if (x.t === 'grudge') return a + ' wrote to the Ledger about ' + (GTOPIC[x.k] ? GTOPIC[x.k](q, g) : q) + '.' + no;
      if (x.t === 'reply') return a + ' wrote to the Ledger to argue with its editorial on ' + isT(x) + '.' + no;
      if (x.t === 'vote') return a + ' wrote to the Ledger about the vote on ' + isT(x) + '. ' + ST.pro(P(e.w[0]), 'He') + ' had wanted it to ' + (x.sd > 0 ? 'pass' : 'fail') + '.' + no;
      return a + ' wrote to the Ledger ' + (x.sd > 0 ? 'in favor of ' : 'against ') + isT(x) + '.' + no;
    },
    printed: (e, F) => 'The Ledger ran a story that ' + (PRINTW[e.x.k] || PRINTW.theft)(F.p(e.w[0])) + '.',
    correction: (e, F) => 'The Ledger took it back: it was not true that ' + (PRINTW[e.x.k] || PRINTW.theft)(F.p(e.w[1])) + '. ' + F.p(e.w[0]) + ' ran the correction at the bottom of page four.'
  });
  { const o = TXT.election; TXT.election = (e, F, T) => o(e, F, T) + (e.x.ed ? ' The Ledger had picked the same side.' : ''); }
  { const o = TXT.hired; TXT.hired = (e, F, T) => {
    if (e.x.role !== 'editor' && e.x.role !== 'reporter') return o(e, F, T);
    const p = P(e.w[0]), k = e.x.kin != null ? P(e.x.kin) : null, lab = k && p ? ST.kin(p, k) : '';
    if (k) return F.p(p.id) + ' took over as editor of the Ledger from ' + (lab ? his(p) + ' ' + ST.relLabel(p, k).toLowerCase().replace(/^late |, .*$| \(.*$/g, '') + ', ' : '') + F.p(k.id) + '.';
    return F.p(e.w[0]) + (e.x.role === 'editor' ? ' is the Ledger’s new editor' : ' was hired as a reporter at the Ledger') + (e.x.mo >= 4 ? ' after ' + e.x.mo + ' months out of work' : '') + '.';
  }; }
  Object.assign(CAT, { photo: 'family', photodown: 'town', editorial: 'town', lettered: 'town', printed: 'town', correction: 'town' });
  { const o = TXT.vote; TXT.vote = (e, F, T) => { const x = e.x, w = x.at || x.who != null ? o(e, F, T).replace(D.ISSUES[x.k], ST.issueW(x)) : o(e, F, T); return w + (x.by != null && P(x.by) ? ' ' + F.p(x.by) + ' brought it' + (x.n > 1 ? ' for the ' + ord(x.n) + ' time' : '') + '.' : ''); }; }
  { const o = TXT.crash; TXT.crash = (e, F, T) => { const k = ST.spot(e.x && e.x.at)[1], n = ST.spotNick(k, e.d), s = ST.T.spots && ST.T.spots[k]; return o(e, F, T) + (n && s && e.i > s.ev ? ' People call it ' + n + '.' : ''); }; }
  Object.assign(CAT, { named: 'town', honored: 'town', scholarship: 'school', toldagain: 'town', lastwitness: 'town' });
  // Why somebody has a place named for them, in a few plain words.
  ST.honWhy = (p) => {
    const e = ST.T.E.find((x) => x.k === 'death' && x.w[0] === p.id), c = e && e.x ? e.x.c : '', j = p.job || p.last;
    return c === 'the flood' ? 'The flood took ' + ST.pro(p, 'him') + '.' : c === 'an accident at the mill' ? ST.pro(p, 'He') + ' died on the line at the mill.' : j && (j.role === 'coach' || j.role === 'pastor') ? ST.pro(p, 'He') + ' was the ' + j.role + ' here for years and years.' : ST.pro(p, 'He') + ' was mayor here longer than anybody.';
  };
  // Does anybody living here still carry them: family, somebody who was close, or a strong memory of the day they died?
  ST.honKnown = (T, id) => {
    const q = P(id), e = T.E.find((x) => x.k === 'death' && x.w[0] === id);
    return !!q && T.live.some((i) => { const p = P(i); if (p.aw) return false; if (Math.abs(ST.aff(p, q)) >= 20 || (ST.kin(p, q) && p.b < q.d - 1826)) return true; const m = e && p.mem ? p.mem.find((x) => x[0] === e.i) : null; return !!m && ST.memStr(m, T.day) > 40; });
  };
  ST.honors = () => { const out = []; ST.T.L.forEach((l) => (l.hon || []).forEach((h) => { if (P(h[1]) && D.HONK[h[0]]) out.push({ l: l, hk: h[0], id: h[1], ev: h[2] }); })); return out; };
  // Two lines from a child about a name on a sign: whoever they ask remembers, or by now nobody does.
  ST.honTalk = (a, b, seed) => {
    const hs = ST.honors(); if (!hs.length) return null;
    const h = hs[Math.floor(ST.hash(a.id, b.id, seed + 61) * hs.length)], q = P(h.id), nm = honName(h.hk, q), ab = ST.age(b);
    if (ab >= 18 && (Math.abs(ST.aff(b, q)) >= 10 || ST.kin(b, q))) return { ev: h.ev, x: ['Who was ' + q.fn + ' ' + q.ln + '? It’s on the sign.', ST.honWhy(q) + ' I knew ' + ST.pro(q, 'him') + '.'] };
    if (ST.honKnown(ST.T, h.id)) return ab < 18 ? { ev: h.ev, x: ['Meet you at ' + nm + '?', 'After supper. If I’m allowed.'] } : null;
    return { ev: h.ev, x: ab < 18 ? ['Meet you at ' + nm + '?', 'Okay. Who was ' + q.fn + ' ' + q.ln + ', anyway?', 'I don’t know. That’s just what it’s called.'] : ['Who was ' + q.fn + ' ' + q.ln + '? It’s on the sign.', 'You know, I couldn’t tell you. It’s always been called that.'] };
  };
  // An old story told by somebody who had it from somebody else: they were a child when they first heard it.
  ST.heirTalk = (a, b, seed) => {
    const T = ST.T, ls = (T.lore || []).filter((l) => l.lv > 0 && l.t && l.t.indexOf(a.id) >= 0 && T.ei[l.ev] && !(a.mem || []).some((m) => m[0] === l.ev) && T.ei[l.ev].k !== 'honored'); if (!ls.length) return null;
    const l = ls[Math.floor(ST.hash(a.id, b.id, seed + 62) * ls.length)], e = T.ei[l.ev], fr = l.t.slice(0, l.t.indexOf(a.id)).map(P).filter(Boolean).pop();
    if ((e.d - a.b) / 365.25 > 6 && !fr) return null;
    return { ev: l.ev, x: ['Did I ever tell you about ' + ST.oldWhat(e) + ', ’' + String(ST.year(e.d)).slice(2) + '? ' + ST.loreLine(l).replace(/^The one in ’\d\d: (.)/, (m, c) => c.toUpperCase()), e.d < a.b + 1461 ? 'You weren’t even there.' : 'About once a month.', fr ? fr.fn + ' was. I had it from ' + ST.pro(fr, 'him') + '.' : 'It’s still true.'] };
  };

  // The people passing through (T.pass), for a place's page: each { t: the line, sub, ev }.
  ST.roadFolk = (l) => (ST.T.pass || []).filter((o) => o.at === l.i && o.since <= ST.T.day && (o.k === 'regular' || o.until >= ST.T.day)).map((o) => (
    o.k === 'regular' ? { t: o.n + ', every second Thursday', sub: 'A ' + o.j + ' from ' + o.from + ', since ' + ST.year(o.since), ev: o.ev }
      : o.k === 'family' ? { t: o.n.replace(/^the /, 'The ') + ' from ' + o.from, sub: 'Waiting on a part for the car', ev: o.ev } : { t: o.n + ', from ' + o.from, sub: 'Sleeping in the park. Nobody knows for how long', ev: o.ev }));
  // Two lines at the counter about whoever keeps stopping there.
  ST.roadTalk = (c, hr) => { const o = (ST.T.pass || []).find((x) => x.k === 'regular'), d = (ST.T.pass || []).find((x) => x.k === 'drifter'); return o && o.seen > 2 ? ['Has ' + o.n + ' been in?', 'Every second Thursday. You could set a clock by that ' + o.j + '.', true] : d ? ['You see that fellow in the park?', 'I took him a sandwich. He’s from ' + d.from + '.', hr >= 0] : ['Anybody new in?', 'Just the road going by.', !!ST.T.flags.bypassOpen]; };
  { const o = TXT.argue; TXT.argue = (e, F, T) => (e.x.gap ? F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' got into it at the Thanksgiving table about ' + e.x.t + '.' : o(e, F, T)); }
  { const o = TXT.verdict; TXT.verdict = (e, F, T) => (e.x.ct ? o(e, F, T).replace(/^A jury /, 'At the courthouse in Cedar Ridge, a jury ') : o(e, F, T)); }
  Object.assign(CAT, { firsttv: 'town', bigbox: 'money', chainbuy: 'money', bankbought: 'money', cutback: 'town', serviceloss: 'town', countyrace: 'town' });
  Object.assign(CAT, { recordwx: 'weather', wellsdry: 'weather', creeklow: 'weather', dryend: 'weather', boughtout: 'town', bench: 'town', worldday: 'town', worldpeace: 'family', draftnight: 'town', pulledstrings: 'gossip', drafted: 'town', ran: 'family', killedaway: 'loss', missing: 'loss', memorial: 'town', warhome: 'loss' });
  Object.assign(CAT, { landloan: 'money', farmhurt: 'loss', harvestbee: 'town', farmsplit: 'family', landsold: 'money', farmauction: 'money', pennyauction: 'town', unionvote: 'work', strike: 'work', crossed: 'work', strikefund: 'town', strikeend: 'work' });
  Object.assign(CAT, { mowed: 'family', hailstorm: 'weather', gotfixed: 'family', fixedagain: 'trouble', scammed: 'trouble', coldsnap: 'weather', partfail: 'family', leftbroken: 'money', vfdjoin: 'town', injured: 'school', offer: 'school', coachfired: 'school', project: 'family', champion: 'town', auction: 'town', fairqueen: 'town', derby: 'town', tooknothing: 'money', drawershort: 'work', accused: 'work', caughtdrawer: 'trouble', closedfor: 'town', soldout: 'town', saidorder: 'town', lostsupplier: 'work', notthesame: 'town', summerjob: 'work', firstcheck: 'money', firedsummer: 'work', summerend: 'work', jubilee: 'town', capsule: 'town', capsuleopen: 'town' });
  Object.assign(CAT, { skipped: 'gossip', casserole: 'family', forbidden: 'love', feudended: 'family', boycott: 'trouble' });
  Object.assign(CAT, { benefit: 'town', medbills: 'money', sentfor: 'family', cameback: 'family', stayedaway: 'family', regret: 'loss', caring: 'family', soup: 'family', nobodycame: 'family', backatdiner: 'town' });
  Object.assign(CAT, { vfdretire: 'town', torch: 'town', pancake: 'town', rivalopen: 'work', pricewar: 'money', warover: 'work', farmback: 'work', farmsold: 'money', titlerun: 'school', gteam: 'school', ggame: 'school', gseason: 'school', gtitle: 'school' });
  Object.assign(CAT, { shortweeks: 'work', fullweeks: 'work', millrumor: 'gossip', millfight: 'town', millnotice: 'work', millreprieve: 'work', leanyear: 'money', shoplocal: 'town', shophit: 'work', petition: 'town', staked: 'town', newhouse: 'town', tight: 'money', secondjob: 'money', bill: 'money' });

  // ---- names, with the nickname people actually use
  // "Glenn Hale Jr." when named for a father of the same name; "Little Rose Hale" while she still goes by it.
  ST.nameOf = (p) => (p.nk && p.nk === 'Little ' + p.fn ? p.nk + ' ' + p.ln : (p.nk ? p.fn + ' “' + p.nk + '” ' + p.ln : p.fn + ' ' + p.ln) + ST.sfx(p));
  const oldJob = ST.jobLine;
  ST.jobLine = (p) => { if (!p.d && p.aw && !p.jail && ['to find work', 'the city', 'nowhere to live', 'after the divorce', 'after losing the house', 'separated', 'a fresh start', 'a job elsewhere'].indexOf(p.awWhy) >= 0) return 'Moved to ' + (ST.hash(p.aw, 7, 7) < 0.45 ? ST.T.N.name : 'the city') + ' in ' + ST.year(p.aw); return oldJob(p); };
  ST.groupName = (g) => D.GROUPS[g.k].n.replace(/^./, (c) => c.toUpperCase());
  ST.groupWhen = (g) => { const d = D.GROUPS[g.k], DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']; return (d.dow.length >= 5 ? 'Weekday mornings' : (d.first ? 'First ' + DAYS[d.dow[0]].slice(0, -1) + ' of the month' : DAYS[d.dow[0]])) + ' at ' + ST.clock(d.hr) + (d.mo ? (d.mo.length === 1 ? ', in ' + MONTHS[d.mo[0]] : ', ' + MONTHS[d.mo[0]] + ' to ' + MONTHS[d.mo[d.mo.length - 1]]) : ''); };

  // ---- what people say happened, against what did
  // A second legend of the same kind (another fire, another flood) gets its own telling, and a third names its year,
  // so no two legends share a quote.
  const LORE2 = {
    soldout: ['The truck couldn’t get through, and the shelves were bare.', 'One loaf of bread went around four houses that week.', 'They say a man traded his good truck for a bag of salt, and thought he got the better of it.'],
    honored: ['The sign went up on a Saturday, and the family brought sandwiches.', 'People still say the old name and then correct themselves.', 'They say the paint on that sign has never faded, and nobody has touched it up.'],
    gtitle: ['The girls won it with five players and no bench.', 'The girls won it in triple overtime on a Tuesday night.', 'The girls won it, and the bus driver cried all the way home.'],
    flood: ['The water stood in the school gym for a week.', 'Fish were caught in the bank lobby.', 'A catfish was found in the church font, and the pastor kept it.'],
    tornado: ['It skipped the Main St shops and flattened the barn behind them.', 'It pulled the nails out of a whole wall and left the pictures hanging.', 'It took the steeple bell and rang it all the way to the county line.'],
    title: ['They won it in the last minute.', 'They won it on a play the coach drew in the dirt.', 'They won it with eleven men and a broken scoreboard.'],
    blizzard: ['The school buses stayed stuck till March.', 'Folks walked to the diner on top of the fences.', 'A man went out to the mailbox and wasn’t found till the thaw, laughing.'],
    millaccident: ['Nobody parks in the spot by the loading dock.', 'The old hands won’t say the man’s name on the floor.', 'The machine that did it has never run right since, no matter who fixes it.'],
    millclosed: ['The last paychecks came in a shoebox.', 'The owner sold the furniture out of the office to pay the men.', 'They say the whistle still blows by itself at noon some days.'],
    killing: ['It started over a parking spot.', 'It started over a song on the jukebox.', 'Nobody remembers what started it, only how it ended.'],
    fire: ['{w} went up in twenty minutes flat.', 'The heat from {w} cracked windows across the street.', 'You could read a newspaper by {w} at midnight.'],
    crash: ['The skid marks were there for years.', 'They say the light turned red by itself after that.', 'People still won’t pass at Main and Church.']
  };
  // A third and fourth of the same kind get tellings of their own too; past that, lines are mixed across the sets.
  LORE2.strike = ['Every coat hook on the line had somebody’s name scratched off it after.', 'The church fed the whole line on beans for a month.', 'They say the owner drove in by the back road every morning with his lights off.'];
  const LORE3 = {
    soldout: ['Everybody went for salt and bread the same morning, and it was gone before noon.', 'People put cat litter and coffee grounds on the front steps.', 'They say the pastor preached on the loaves and the fishes that Sunday, and somebody asked if he had any.'],
    honored: ['Somebody leaves flowers under the sign every spring.', 'Three people spoke at that meeting, and two of them had never spoken in public before.', 'They say the mayor couldn’t finish reading it out, so the whole room did.'],
    strike: ['The pickets sang the same three songs till even the police knew the words.', 'There are families in this town that still sit on two sides of the church over it.', 'A woman brought the men coffee every morning, and her own husband was inside.'],
    gtitle: ['The girls won it on the road, with half the town in the stands.', 'The girls won it after the lights went out and came back on.', 'The girls won it with the coach’s daughter at point guard and a broken nose.'],
    flood: ['The creek moved itself fifty feet and never moved back.', 'Coffins came up out of the low end of the cemetery.', 'The water took the bridge and left the toll sign standing.'],
    tornado: ['It ran straight down the tracks like it had a ticket.', 'It took every shingle off the Baptist side and not one off the Methodist.', 'It drove a straw clean through a fence post, and the post is in the library.'],
    title: ['They won it in the mud, and nobody could read the numbers.', 'They won it with the quarterback playing on a broken hand.', 'They won it after the other team’s bus broke down and they walked in.'],
    blizzard: ['The milk froze on the porches before anybody could bring it in.', 'The mill ran three days on the men who were already inside.', 'The church bell froze solid and rang once when it thawed in April.'],
    millaccident: ['The siren went at shift change and everybody knew.', 'The company paid for the stone, and nothing else.', 'A glove still hangs on the rail by line two, and no one will take it down.'],
    millclosed: ['The notice was taped to the gate on a Friday.', 'The men took the time clock home in pieces.', 'They say the lights in the office still come on when the town votes.'],
    killing: ['It happened behind the bar, in the rain.', 'It happened in broad daylight with half the town watching and nobody saw it.', 'They say the gun is still at the bottom of the creek.'],
    fire: ['{w} was gone before the trucks got there.', 'The firemen saved the chimney off {w} and nothing else.', 'They say {w} lit back up by itself a week later.'],
    crash: ['It was the first real snow of the year.', 'They say the car was found a hundred feet from the road.', 'The tree it hit still has the bark off, and nothing grows on that side.']
  };
  const LORE4 = {
    honored: ['It rained on the day, and everybody stayed.', 'Children give directions by that name who couldn’t tell you whose it was.', 'They say the vote took one minute and the quiet after it took ten.'],
    strike: ['It snowed on the picket line and nobody went home.', 'The whistle blew every morning for nobody.', 'They say the men who crossed ate lunch alone till they retired.'],
    gtitle: ['The girls won it the year the gym roof leaked on the free-throw line.', 'The girls won it with a shot from half court.', 'The girls won it, and the trophy still sits in the diner window.'],
    flood: ['Sandbags lined Main St from the bank to the diner.', 'The high school roof was the only dry ground in town.', 'A man fished his own front porch out of Milford a week later.'],
    tornado: ['It came at suppertime and was gone before the dishes cooled.', 'It sucked the water out of the creek and dropped it on the fair.', 'It turned the water tower all the way around, and nobody could turn it back.'],
    title: ['They won it on a kick that hit both posts.', 'They won it in overtime, in the dark, by the light of the trucks.', 'They won it without the coach, who was home with the flu and listened on the radio.'],
    blizzard: ['The power was out for nine days.', 'The plow got stuck and the plow driver walked home.', 'People skied to church, and the pastor did too.'],
    millaccident: ['It was the last hour of a double shift.', 'They shut the whole mill down for a day, the only time it ever happened.', 'Every man on line two since has crossed himself at the start of the shift.'],
    millclosed: ['The last load went out on a rented truck.', 'The bank came for the machines before the men had cleared their lockers.', 'They say the mill’s cat stayed on, and its kittens run the place now.'],
    killing: ['The sheriff had to come up from the county.', 'Both families moved away within the year.', 'They say the stain on the floor came back no matter how they sanded it.'],
    fire: ['{w} took the old oak in the yard with it.', 'The fire at {w} melted the siding on the house next door.', 'People drove in from three towns over to watch {w} burn.'],
    crash: ['The other driver walked away without a scratch.', 'They found the radio still playing.', 'Nobody has driven that stretch after dark since, if they can help it.']
  };
  const CRASHAWAY = [['There’s a cross at {s} that somebody repaints every spring.', 'People still slow down at {s}, day or night.', 'They say your headlights flicker at {s}, every time.'],
    ['The skid marks were there for years.', 'They say a car radio still plays out at {s} some nights.', 'People still won’t pass anybody near {s}.']];
  const loreSet = (l) => {
    const T = ST.T, e = T.ei[l.ev]; if (!e || !D.LORE[e.k]) return null;
    const same = (T.lore || []).filter((x, i, a) => T.ei[x.ev] && T.ei[x.ev].k === e.k && a.findIndex((y) => y.ev === x.ev) === i).map((x) => T.ei[x.ev]).sort((a, b) => a.d - b.d), n = Math.max(0, same.indexOf(e));
    // A burned house is named by the family who lived there then, not by a name taken later.
    const w0 = e.w.length ? P(e.w[0]) : null, w = e.k === 'fire' ? (e.x && e.x.name) || (w0 ? 'the ' + ST.lnAt(w0, e.i) + ' place' : 'that house') : '';
    const sets = [D.LORE, LORE2, LORE3, LORE4].map((x) => x[e.k]).filter((x) => x);
    // The stoplight and the corner belong only to wrecks at Main and Church; one anywhere else is told by its own spot (I3).
    if (e.k === 'worldday') { sets.length = 0; sets.push(D.WLORE[e.x.k] || D.WLORE.moon); }
    if (e.k === 'crash' && ST.spot(e.x && e.x.at)[1] !== 'main') { const at = ST.spotName(e.x.at); sets[0] = CRASHAWAY[0].map((x) => x.replace('{s}', at)); sets[1] = CRASHAWAY[1].map((x) => x.replace('{s}', at)); }
    if (e.k === 'soldout') sets.unshift(sets[Math.floor(ST.hash(T.seed, e.d, 'bare') * sets.length)]);
    const raw = n < sets.length ? sets[n] : [0, 1, 2].map((i) => sets[(n + i) % sets.length][i]);
    // "Second shift says..." only where the mill has really run a second shift (S4-B, I29); else the night watchman tells it.
    const ml = T.L[T.millId], two = ml && ml.biz && ml.biz.sh2;
    const set = raw.map((x) => x.replace(/\{w\}/g, w).replace(/^Second shift says/, two ? 'Second shift says' : 'The night watchman says').replace(/^./, (c) => c.toUpperCase()));
    return n >= 2 ? set.map((x) => 'The one in ’' + String(ST.year(e.d)).slice(2) + ': ' + x.charAt(0).toLowerCase() + x.slice(1)) : set;
  };
  ST.loreLine = (l) => { const set = loreSet(l); return set ? set[Math.max(0, Math.min(2, l.lv - 1))] : ''; }; // (a legend gone quiet, lv 0, reads as it was at first)
  // What really happened, as someone who was there tells it.
  ST.loreTruth = (l) => { const set = loreSet(l); return set ? set[0] : ''; };
  ST.loreFor = (evId) => (ST.T.lore || []).find((l) => l.ev === evId) || null;

  // ---- more of the story between two people
  ST.tieMore = (a, b, now, F, add) => {
    const T = ST.T, A = a.fn, B = b.fn, ca = a.ch || {}, cb = b.ch || {};
    if (ca.bf === b.id || cb.bf === a.id) add((ca.bf === b.id && cb.bf === a.id ? 'Best friends' : ca.bf === b.id ? B + ' was ' + A + '’s best friend' : A + ' was ' + B + '’s best friend') + ' since grade school.');
    if (ca.bully === b.id) add(B + ' bullied ' + A + ' in grade school. ' + A + ' has not forgotten.');
    if (cb.bully === a.id) add(A + ' bullied ' + B + ' in grade school.');
    if (ca.teach === b.id) add(B + ' was the teacher who believed in ' + A + '.');
    if (cb.teach === a.id) add(A + ' was the teacher who believed in ' + B + '.');
    if (a.hbBy) Object.keys(a.hbBy).forEach((k) => { if (a.hbBy[k] === b.id) add(B + ' taught ' + A + ' ' + D.HOBBY[k].toLowerCase() + '.'); });
    if (b.hbBy) Object.keys(b.hbBy).forEach((k) => { if (b.hbBy[k] === a.id) add(A + ' taught ' + B + ' ' + D.HOBBY[k].toLowerCase() + '.'); });
    // Favorites and wills are private: marked "Only you know" (sec), and told in the past once the parent has died.
    if (a.fav === b.id) add(a.d ? B + ' was ' + A + '’s favorite, though ' + he(a) + ' never said so.' : B + ' is ' + A + '’s favorite, though ' + he(a) + '’d never say so.', null, 1);
    if (b.fav === a.id) add(b.d ? A + ' was ' + B + '’s favorite child.' : A + ' is ' + B + '’s favorite child.', null, 1);
    if (a.will && !a.d) { if (a.will.m === b.id) add(A + '’s will leaves most of it to ' + B + '.', null, 1); else if (a.will.c.indexOf(b.id) >= 0) add(A + ' has cut ' + B + ' out of the will.', null, 1); }
    if (b.will && !b.d) { if (b.will.m === a.id) add(B + '’s will leaves most of it to ' + A + '.', null, 1); else if (b.will.c.indexOf(a.id) >= 0) add(B + ' has cut ' + A + ' out of the will.', null, 1); }
    (T.D || []).forEach((d) => { if (!((d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id))) return; const L = P(d.a).fn, Bo = P(d.b).fn; if (d.hs != null) { add(L + ' sold ' + Bo + ' ' + ST.plWord(T.L[d.hs], d.d) + ' on a handshake in ' + ST.year(d.d) + '. ' + (d.paid ? 'It’s all paid for.' : d.bad ? 'The payments stopped along the way.' : 'The payments still come every month.'), d.ev); return; } add(L + ' lent ' + Bo + ' ' + ST.cash(d.amt, d.d) + ' in ' + ST.year(d.d) + '. ' + (d.paid ? 'It was paid back.' : d.bad ? 'It was never paid back.' : 'It hasn’t been paid back yet.'), d.ev); });
    const oa = a.d || b.d ? 0 : X.owes(a, b), ob = a.d || b.d ? 0 : X.owes(b, a);
    if (oa) add(A + ' owes ' + B + ' ' + (oa > 1 ? 'more than one favor.' : 'a favor.')); if (ob) add(B + ' owes ' + A + ' ' + (ob > 1 ? 'more than one favor.' : 'a favor.'));
    (T.W || []).forEach((w) => { if (w.k === 'vote' || w.k === 'pay' || !((w.a === a.id && w.b === b.id) || (w.a === b.id && w.b === a.id))) return; const pa = P(w.a).fn, pb = P(w.b).fn; const what = w.k === 'sober' ? 'to stop drinking' : w.k === 'home' ? 'to come home for Christmas' : w.k === 'keep' ? 'to keep ' + w.x.name + ' going' : w.k === 'job' ? 'that ' + w.x.name + ' would be ' + ST.pro(P(w.b), 'hers') + ' someday' : ''; if (what) add(pa + ' promised ' + pb + ' ' + what + '. ' + (w.st === 1 ? 'Kept.' : w.st === 2 ? 'Broken.' : 'Still standing.'), w.bev || w.ev); });
    let argued = 0;
    for (let i = T.E.length - 1, n = 0; i >= 0 && n < 2; i--) { const e = T.E[i]; if (e.k === 'argue' && e.x.sd != null && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0) { n++; argued++; add('What was said in ' + ST.year(e.d) + ': ' + P(e.w[0]).fn + ' ' + D.SAID[e.x.sd].replace(/\{1f\}/g, P(e.w[1]).fn).replace(/\{1his\}/g, his(P(e.w[1]))).replace(/\{1he\}/g, he(P(e.w[1]))) + '.', e.i); } }
    // Last saw each other (S7-B, R33): for two on the outs who haven't spoken in half a year, or the dying and someone
    // who stayed away, from the tie's last contact day.
    { const r = a.r[b.id], ls = r ? r[3] : -1, cold = r && (r[4] || r[0] < -20); if (cold && ls > 0 && now.day - ls > 180 && !(a.d && b.d)) { const end = a.d || b.d || now.day; if (end - ls > 180) add(A + ' and ' + B + ' last saw each other in ' + MONTHS[ST.ymd(ls).m] + ' ' + ST.year(ls) + '.'); } }
    const inlaw = (x, y) => x.kids.some((k) => P(k).sp === y.id);
    if (inlaw(a, b)) add(B + ' married ' + A + '’s ' + (P(a.kids.find((k) => P(k).sp === b.id)).sex === 'm' ? 'son' : 'daughter') + '.' + (ST.aff(a, b) < -12 ? ' ' + A + ' has never warmed to ' + him(b) + '.' : ''));
    else if (inlaw(b, a)) add(B + ' is ' + A + '’s ' + (b.sex === 'm' ? 'father' : 'mother') + '-in-law.');
    if (a.g && b.g) a.g.forEach((gi) => { if (b.g.indexOf(gi) >= 0 && T.G[gi] && !T.G[gi].gone) add('Both are in ' + D.GROUPS[T.G[gi].k].n + '.'); });
    // Shifts that keep a couple apart, and the ride to work (S4-B, R6, R7).
    if (a.sp === b.id && !a.d && !b.d && ST.shiftGap && ST.shiftGap(a, b)) { const w = ST.shiftOf(a) > ST.shiftOf(b) ? a : b, o = w === a ? b : a; add(w.fn + ' works ' + ST.SHIFTWORD[ST.shiftOf(w)] + ' at the mill. ' + (ST.shiftOf(w) === 2 ? 'They pass each other in the doorway, one going to bed as the other gets up.' : o.fn + ' eats supper alone most nights.')); }
    // The walk (S13-C, D46): the same hour at the park, and whether the dogs get on.
    if (!a.d && !b.d && a.rt && b.rt) { const wa = X.rtHas(a, 'dog'), wb = X.rtHas(b, 'dog'); if (wa && wb && ST.walkSlot(a, b, wa[0], wa[2])) { const k = ST.walkMeet(a, b); if (k) add('Both walk a dog at the park at ' + ST.clock(wa[2]) + '. ' + (k & 2 ? 'The dogs don’t get on.' : k & 4 ? 'The dogs are old friends.' : 'The dogs put up with each other.'), ST.walkEv(a, b) > 0 ? ST.walkEv(a, b) : null); } }
    if (a.cp === b.id && !a.d && !b.d) add(A + ' and ' + B + ' drive to ' + (a.com ? a.com.town : 'work') + ' together every weekday.');
    // Bad blood with no single event behind it: everyday friction did it. Say where it comes from, as the town works it out:
    // two people short on kindness, very different temperaments, or a tense house they share.
    const r = a.r[b.id];
    if (r && r[0] < -18 && !r[4] && a.why['grudge' + b.id] == null && b.why['grudge' + a.id] == null && ca.bully !== b.id && cb.bully !== a.id && !argued && !(ST.Z && ST.Z.reasons && (ST.Z.reasons(T, a, b).some((x) => x.bad) || ST.Z.reasons(T, b, a).some((x) => x.bad))) && !(T.D || []).some((d) => d.bad && ((d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id))) && !ST.knows(a).some((k) => !k.own && k.r.v[k.ver].w.indexOf(b.id) >= 0)) {
      const both = (e) => e && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0;
      // A marriage that went cold, or ended, is its own reason: say that rather than "nothing big".
      const cold = [a.why.cold, b.why.cold].map((i) => (i != null ? T.ei[i] : null)).find(both);
      let dv = null; if (a.ex.indexOf(b.id) >= 0 || b.ex.indexOf(a.id) >= 0) for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === 'divorce' && both(e)) { dv = e; break; } }
      const cut = (a.will && a.will.c.indexOf(b.id) >= 0) || (b.will && b.will.c.indexOf(a.id) >= 0);
      if (dv) add('It never mended after the divorce in ' + ST.year(dv.d) + '.', dv.i);
      else if (a.ex.indexOf(b.id) >= 0 || b.ex.indexOf(a.id) >= 0) add('It never mended after the divorce.');
      else if (cold && a.sp === b.id) add('What wore it down: ' + ST.text(cold, F), cold.i);
      else if (cold) add('Their marriage had gone cold by ' + ST.year(cold.d) + '.', cold.i);
      else if (!cut) {
        // Said in the past tense once one of them is dead or gone.
        const past = a.d || b.d || a.aw || b.aw;
        const TR = D.TR, ka = a.t[TR.kind], kb = b.t[TR.kind], hh = !past && a.hh === b.hh && a.hh >= 0 ? HH(a) : null, sharp = ka <= kb ? a : b, other = sharp === a ? b : a;
        const loud = a.t[TR.soc] > b.t[TR.soc] ? [A, B] : [B, A];
        add(hh && hh.ten > 35 ? 'Nothing big ever happened. Living under one roof in a house that tense, they wear on each other every day.'
          : ka + kb < 80 ? 'Nothing big ever happened between them. Neither ' + (past ? 'had' : 'has') + ' much give, and it was a hundred small things.'
          : ka + kb < 92 ? 'Nothing big ever happened. ' + sharp.fn + (past ? ' had' : ' has') + ' a sharp way with people, and ' + other.fn + (past ? ' had had enough of it.' : now.day - r[2] > 730 ? ' has had years of it.' : ' has had enough of it.')
          : Math.abs(a.t[TR.soc] - b.t[TR.soc]) > 40 ? 'Nothing big ever happened. ' + loud[0] + (past ? ' was loud and ' : ' is loud and ') + loud[1] + (past ? ' was quiet, and they grated on each other.' : ' is quiet, and they grate on each other.')
          : 'Nothing big ever happened between them. A hundred small things did.');
      }
    }
  };

  // ---- what they tell themselves (S6-C, R18): one line or null, from state and ST.hash only. { t, self: 1, ev } when the
  // record that day shows it is not how it was (a stop for drunk driving, a wreck, the affair, a story about their child
  // that is true). Display only: never rolls.
  const recordOn = (p, day, ks) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (e.d < day) break; if (e.d === day && ks[e.k] && e.w[0] === p.id && (e.k !== 'crash' || (e.x && e.x.drunk))) return e; } return null; };
  const DRUNKREC = { dui: 1, letoff: 1, crash: 1 };
  ST.selfView = (p, day) => {
    const T = ST.T, h = (n) => ST.hash(p.id, day, n), w = p.why || {};
    if (p.d && p.d <= day) return null;
    const lo = w.letoff != null ? T.ei[w.letoff] : null;
    if (lo && lo.d === day) return { t: 'Roads were bad tonight. Took it slow.', self: 1, ev: lo.i };
    if (p.drink >= 2 && p.t[ST.D.TR.honest] < 55) { const rec = recordOn(p, day, DRUNKREC); if (rec) return { t: 'Had a couple with supper. That’s all.', self: 1, ev: rec.i }; if (h(71) < 0.2) return Object.assign({ t: 'Had a couple with supper.' }, w.drinking != null && T.ei[w.drinking] ? { self: 1, ev: w.drinking } : {}); }
    // A thief the town never caught, someone deep in the pills: what they tell themselves, marked against the record.
    if (w.theft != null && T.ei[w.theft] && T.ei[w.theft].d <= day && T.ei[w.theft].x && T.ei[w.theft].x.s && h(76) < 0.12) return { t: 'Money’s tight, but we get by honest. We always have.', self: 1, ev: w.theft };
    if (p.pill >= 1 && w.pills != null && T.ei[w.pills] && T.ei[w.pills].d <= day && h(77) < 0.15) return { t: 'Back’s a little better. I only take them on the bad days.', self: 1, ev: w.pills };
    if (p.afr != null && p.afr >= 0 && P(p.afr) && h(72) < 0.15) { const ae = ST.affairEv ? ST.affairEv(p, P(p.afr)) : -1; return Object.assign({ t: p.sex === 'f' ? 'I’m a good wife. I am.' : 'I’m a good husband. I am.' }, ae > 0 && T.ei[ae] ? { self: 1, ev: ae } : {}); }
    if (p.kn && h(73) < 0.15) for (let i = 0; i < p.kn.length; i++) { const r = T.R[p.kn[i]]; if (!r || r.dead || !r.no || !r.no[p.id]) continue; const v = r.v[r.kn[p.id]], s = v ? P(v.w[0]) : null; if (!s || p.kids.indexOf(s.id) < 0) continue; const tru = v.tw !== 2 && !(r.x && r.x.unproven); return Object.assign({ t: 'My ' + (s.sex === 'm' ? 'boy' : 'girl') + ' is misunderstood. That’s all it is.' }, tru && r.ev > 0 && T.ei[r.ev] ? { self: 1, ev: r.ev } : {}); }
    if (p.rep < -20 && p.t[ST.D.TR.kind] < 40 && h(74) < 0.1) return { t: 'People are jealous. They always have been.' };
    if (w.guilt != null && T.ei[w.guilt] && h(75) < 0.1) return { t: 'Didn’t sleep.' };
    return null;
  };
  // ---- a diary: the day as this person would write it down. Returns [{t, wrong}].
  const FP = {
    birth: (e, p) => (e.w[0] === p.id ? '' : 'The baby came. ' + P(e.w[0]).fn + '. I have never been so tired or so sure of anything.'),
    death: (e, p) => P(e.w[0]).fn + ' is gone. I don’t know what to write.',
    funeral: (e, p) => 'We buried ' + P(e.w[0]).fn + ' today. ' + (e.x && e.x.n > 120 ? (e.x.fh ? 'People stood all the way down the hill.' : 'The church was full.') : e.x && e.x.n >= 25 ? 'A good number came.' : 'Not many came.'),
    wedding: () => 'Married. It still doesn’t sound like a word that’s about me.',
    engaged: (e, p, o) => 'It’s settled. ' + (o ? o.fn : 'We') + ' and me.',
    dating: (e, p, o) => (o ? o.fn : 'Someone') + '. I don’t know what this is yet.',
    breakup: (e, p, o) => 'It’s over with ' + (o ? o.fn : 'us') + '. Fine. It’s fine.',
    divorce: () => 'It’s final. I signed where they said to sign.',
    laidoff: (e) => 'They let me go today.' + (e.x.yrs >= 2 ? ' ' + e.x.yrs + ' years.' : ''),
    fired: () => 'Fired. I won’t give them the satisfaction of writing more than that.',
    commute: (e) => 'Took the job in ' + e.x.town + '. It’s a drive, but it’s a job.',
    promoted: (e) => 'They made me ' + e.x.role + '.',
    retired: () => 'Last day. They gave me a cake and a card everybody signed.',
    opened: () => 'Opened the doors today. Nobody came until ten. Then it seemed like everybody did.',
    closed: () => 'Locked up for the last time.',
    argue: (e, p, o) => 'Had it out with ' + (o ? o.fn : 'someone') + ' about ' + e.x.t + '.' + (e.x.sd != null ? (e.w[0] === p.id ? ' I said something I can’t take back.' : ' I won’t forget what was said.') : ''),
    feud: (e, p, o) => 'I’m done with ' + (o ? o.fn + ' ' + o.ln : 'them') + '. Done.',
    peace: (e, p, o) => 'Made it right with ' + (o ? o.fn : 'them') + '. Should have done it years ago.',
    diagnosed: () => 'The doctor used the word. I drove around a while before I came home.',
    sober: () => 'Poured it all down the sink.',
    relapse: () => 'I had one. Then I had the rest.',
    loan: (e, p, o) => (e.x && e.x.bank ? (e.w[1] === p.id ? (e.x.an != null ? 'The bank said yes. Two years of payments, for ' + e.x.n + '. I’d do it again.' : e.x.pt != null ? 'The bank said yes, so we get ' + ST.PARTW[e.x.pt].fix + '. Three years of payments.' : 'The bank said yes. Now the business has to make it.') : '') : e.x && e.x.an != null ? (e.w[0] === p.id ? (o ? o.fn : 'They') + ' called about ' + ST.billW(e.x) + '. ' + (e.x.yr ? 'First I’d heard that voice in ' + (e.x.yr > 1 ? numS(e.x.yr) + ' years. ' : 'a year. ') : '') + 'I said yes before the end of it.' : 'I called ' + (o ? o.fn : 'family') + ' about the money for ' + e.x.n + '. ' + (e.x.yr ? 'I had to look up the number.' : 'It rang twice.') + ' ' + (o ? ST.pro(o, 'He') : 'They') + ' said yes.') : e.w[0] === p.id ? 'Lent ' + (o ? o.fn : 'them') + ' some money. Told nobody.' : (o ? o.fn : 'Someone') + ' lent me money. I’ll pay it back. I will.'),
    verdict: (e, p) => (e.w[0] === p.id ? (e.x.guilty ? 'Guilty, they said.' : 'They let me go. Half the town still thinks I did it.') : 'Jury duty. We voted. I hope we got it right.'),
    charged: () => 'They think it was me.',
    questioned: () => 'The police came by with questions. People saw the car out front.',
    dropped: (e, p) => (e.w[0] === p.id ? 'Nobody told me not to come. They just stopped telling me when.' : ''),
    confront: (e, p) => (e.w[0] === p.id ? (e.x.true ? 'I asked. It’s true.' : 'I asked. I was wrong, and I can’t unsay it.') : 'It all came out tonight.'),
    will: (e, p) => (e.w[1] === p.id ? 'The house is mine now. I didn’t ask for it.' : e.w.indexOf(p.id) >= 2 ? 'Nothing. Not a dish. I see how it was.' : ''),
    // (S8-A: a baby before a wedding, one lost, and whose child it is)
    expecting: (e, p) => (e.x && e.x.um ? (e.w[0] === p.id ? (e.x.tn ? 'I’m going to have a baby. I wrote it down so it would be real.' : 'I’m having a baby. Let them talk.') : 'She told me. There’s going to be a baby.') : 'We’re telling people now.'),
    miscarried: () => 'There isn’t going to be a baby. We’re not telling anyone.',
    stillborn: () => 'We lost the baby. I can’t write any more today.',
    toldparents: (e, p) => (e.w[0] === p.id ? 'I told them. It was very quiet at the table.' : P(e.w[0]).fn + ' told us tonight. I said we would manage. I hope that’s true.'),
    leftschool: () => 'Cleaned out my locker.',
    adoptedout: (e, p) => (e.w[0] === p.id ? 'They’re good people. I keep telling myself that.' : e.w.indexOf(p.id) < 3 ? 'There’s a baby asleep in the next room. Ours.' : ''),
    grandmaraised: (e, p) => (e.w[0] === p.id ? 'Mom takes the baby at night so I can sleep.' : e.w[1] === p.id ? 'I thought I was done with bottles. I don’t mind.' : ''),
    boyleft: (e, p) => (e.w[0] === p.id ? P(e.w[1]).fn + ' is gone. No note.' : ''),
    fostered: (e, p) => (e.w.indexOf(p.id) < 2 ? 'The house is loud now. I had forgotten to want that.' : ''),
    adoption: (e, p) => (e.w.indexOf(p.id) < 2 ? 'We drove home at twenty miles an hour the whole way. There’s a baby in the house.' : ''),
    revealed: (e, p) => (e.w[1] === p.id ? 'My father isn’t my father. I don’t know what to call anybody.' : e.w[0] === p.id ? 'It’s said. I carried it all these years.' : 'Now everybody knows.'),
    calledoff: (e) => (e.x && e.x.b ? 'There won’t be a wedding. There can’t be.' : 'There won’t be a wedding. Nobody will tell me why, not really.'),
    // (S8-C: the hard house, said as little as they would say it; the search; growing old)
    hardhouse: (e, p) => (e.w[1] === p.id ? 'I’m not going to write about tonight.' : ''),
    leftwith: (e, p) => (e.w[0] === p.id ? 'We’re out. It’s quiet here. I had forgotten quiet.' : P(e.w[0]).fn + ' is at the door with a bag. They can stay as long as they need.'),
    steppedin: (e, p) => (e.w[0] === p.id ? 'Told ' + P(e.w[1]).fn + ' the spare room is made up. I meant it.' : P(e.w[0]).fn + ' said I could come any time, day or night. I didn’t know what to say.'),
    policecall: (e, p) => (e.w[0] === p.id ? 'I called the police tonight. I couldn’t sit there and hear it.' : ''),
    gothelp: (e, p) => (e.w[0] === p.id ? 'I told ' + P(e.w[1]).fn + '. I said all of it out loud.' : P(e.w[0]).fn + ' told me what goes on over there. I can’t stop thinking about it.'),
    wentback: (e, p) => (e.w[0] === p.id ? 'I went home. I don’t want to talk about it.' : ''),
    found: (e, p) => (e.w[1] === p.id ? 'I found ' + P(e.w[0]).fn + '. I just sat down in the grass and shook.' : 'All those people, out looking for me.'),
    keys: (e, p) => (e.w[0] === p.id ? P(e.w[1]).fn + ' took my car keys. I handed them over. I’m still mad.' : 'Took the keys from ' + P(e.w[0]).fn + ' today. Hardest thing I’ve done in years.'),
    meals: (e, p) => (e.w[0] === p.id ? P(e.w[1]).fn + ' brought supper over. Set the plate down and stayed to talk.' : 'Took a plate over to ' + P(e.w[0]).fn + '. I’ll make it a habit.'),
    // (S8-B: letters, classes, crowds)
    awaywed: (e, p) => (e.w[0] === p.id ? 'Married today. I wrote home about it tonight.' : ''),
    awaybaby: (e, p) => (e.w[0] === p.id ? 'A baby. I wish they could see this one from there.' : ''),
    letter: (e, p) => { const o = P(e.w[0]), n = ST.letterNews(e), c = e.x && e.x.call; return e.w[1] === p.id ? (c ? o.fn + ' called: ' + n + '. The house was quiet after.' : 'A letter from ' + o.fn + ': ' + n + '. Read it twice.') : ''; },
    reunion: (e, p) => 'The reunion. ' + (ST.hash(p.id, e.i, 3) < 0.34 ? 'Everybody got older but me.' : ST.hash(p.id, e.i, 3) < 0.67 ? 'We were all so sure of things, back then.' : 'Same gym, same smell.') + (e.x && e.x.gone && e.x.gone.length ? ' They read the names of the ones who are gone.' : ''),
    grounded: (e, p) => { const d = e.x && P(e.x.d); return e.w[1] === p.id ? 'Grounded. Over ' + (d ? d.fn : 'nothing') + '. It’s not fair and I said so.' : 'Told ' + P(e.w[1]).fn + ' no more ' + (d ? d.fn : 'of it') + '. You’d think I’d ended the world.'; },
    ranoff: (e, p) => (e.w[0] === p.id ? 'I’m in Milford. I’m not coming back.' : 'The window was open and the bed was empty.'),
    firstkiss: (e, p) => { const o = P(e.w[0] === p.id ? e.w[1] : e.w[0]); return 'Went out to the gravel pit. ' + (o ? o.fn : 'Somebody') + ' kissed me. That’s all I’m writing.'; },
    pit: () => 'The deputy came out to the pit with his lights on. Everybody ran.',
    firstcar: () => 'I have a car. It has a door that sticks. It’s the best car in the world.',
    craze: (e, p) => { const c = D.CRAZES[e.x && e.x.i]; return 'Everybody at school wants to know about ' + (c ? c[3] : 'it') + '. I started it.'; },
    graduated: () => 'Graduated. Everybody keeps asking what’s next.',
    visit: (e, p) => (e.w[0] === p.id ? 'Home for Christmas. My room is exactly the same.' : P(e.w[0]).fn + ' came home. The whole house felt different.'),
    election: (e, p) => (e.w[0] === p.id ? 'I won.' : e.x.lose === p.id ? 'I lost. Shook hands and went home.' : ''),
    brokeword: (e, p) => (e.w[0] === p.id ? 'I said I wouldn’t. I did.' : 'I was promised. I should have known better.')
  };
  // More of the diary in the first person: the days a life turns, written by the one living them.
  const nm1 = (id) => (id != null && P(id) ? P(id).fn : 'them'), mine = (e, p) => e.w[0] === p.id;
  // (The place of someone's own item in the capsule an event opened, -1 when they put nothing in.)
  const capIt = (e, p) => { const c = (ST.T.cap || [])[e.x.ci]; return c ? c.items.findIndex((x) => x[0] === p.id) : -1; };
  Object.assign(FP, {
    pastorvisit: (e, p) => (mine(e, p) ? 'The pastor came by. Sat at the kitchen table an hour. Didn’t ask me one thing about Sunday.' : 'Drove out to see ' + nm1(e.w[0]) + '. Brought pie. We mostly talked about the weather.'),
    churchsplit: (e, p) => (mine(e, p) ? 'Looked out at the empty pews this morning. I know why.' : 'We won’t be going back there. ' + CHN(e.x.to) + ' from now on.'),
    switched: (e, p) => (mine(e, p) ? 'First Sunday at ' + CHN(e.x.to) + '. Different hymnals. ' + nm1(e.w[1]) + ' won’t talk about it.' : nm1(e.w[0]) + ' sits somewhere else on Sundays now. I kept the seat anyway.'),
    adopted: (e, p) => (mine(e, p) ? 'Took flowers up to ' + nm1(e.w[1]) + '’s grave. Nobody else does. Somebody should.' : ''),
    scholarship: (e) => (P(e.x.who) ? 'They read out ' + P(e.x.who).fn + ' ' + P(e.x.who).ln + '’s name and then they read out mine.' : 'They read out my name.') + ' The check goes for books.',
    photo: (e, p) => { const pw = ST.photoW(ST.T.ei[e.x.ph]).replace(/ from \d+$/, ''); return e.x.by === p.id ? 'Got my pictures back. One of them came out.' : 'Saw ' + pw + '. I look like my ' + (p.sex === 'f' ? 'mother' : 'father') + '.'; },
    photodown: (e, p) => (e.x.to === p.id ? 'Asked for ' + ST.photoW(ST.T.ei[e.x.ph]) + '. Carried it home under my coat. It’s up in the hall now.' : mine(e, p) || e.w[1] === p.id ? 'Took the old pictures down. You’d think I’d burned the place.' : 'The old pictures are gone from the wall. There are clean squares where they were.'),
    editorial: (e, p) => (mine(e, p) ? 'Wrote the piece on ' + ST.issueW(e.x) + '. ' + (e.x.n >= 3 ? 'Third time. I’ll write it a fourth.' : 'Somebody will cancel over it.') : ''),
    lettered: (e, p) => (mine(e, p) ? 'Wrote to the paper. ' + (e.x.pr ? 'They printed it. Every word.' : 'They haven’t printed it. I know why.') : e.w[1] === p.id && e.x.pr && e.x.t === 'grudge' ? nm1(e.w[0]) + ' wrote a letter about me. In the paper. For everybody.' : ''),
    printed: (e, p) => (mine(e, p) ? 'It’s in the paper. My name, and not a word of it true.' : ''),
    correction: (e, p) => (mine(e, p) ? 'Had to run a correction. ' + nm1(e.w[1]) + ' stood at my desk until I typed it.' : 'They took it back. Page four, at the bottom. The story was on page one.'),
    toldagain: (e, p) => { const l = legendOf(e), w = l ? ST.oldWhat(l) : 'the old days'; return mine(e, p) ? nm1(e.w[1]) + ' told me about ' + w + ' again. I know it by heart now.' : 'Told ' + nm1(e.w[0]) + ' about ' + w + '. Somebody has to know it when I’m gone.'; },
    kinfollowed: (e, p) => (mine(e, p) ? nm1(e.w[1]) + ' is here. The whole truck is in our driveway. I didn’t think it would ever happen.' : 'First night in the new house. ' + nm1(e.w[0]) + ' brought supper and two lamps.'),
    firstoutsider: () => 'I won. All these years, and they still ask where I’m from. Now I get to vote on the potholes.',
    roadstay: (e, p) => (mine(e, p) ? 'Turned in the keys to the truck. I came through here for the eggs.' : 'Every second Thursday, and now every day.'),
    masksfight: (e, p) => nm1(e.w[0] === p.id ? e.w[1] : e.w[0]) + ' and I had words outside the store about the masks. All that time as friends, and we had words.',
    rodeitout: (e) => 'Back in my old room. I brought the laptop and one bag. Two weeks, they said.',
    lotchurch: () => 'Preached from the bed of a pickup. For an amen they honked.',
    notback: () => 'Drove past the old place this morning. I make my own now. It isn’t as good.',
    arrived: (e, p) => ({ retire: 'No alarm clock tomorrow. Nobody knows us here yet, and that’s all right.', kin: 'Boxes everywhere. At least there’s family here.', wife: 'Boxes everywhere. At least there’s family here.', follow: 'Boxes everywhere. At least there’s family here.', hire: 'New town, new job on Monday. Nobody waved yet.', plant: 'New town, new job at the plant. Nobody waved yet.', cheap: 'You can hear a train at night. The house cost less than our old car and the car before it.', remote: 'I plugged the computer in before I found the plates. Nobody at work knows where this is.' }[e.x.why] || ''),
    firsttv: (e, p) => (e.x.moon ? 'Half the street was on our carpet to see the men on the moon. In color, except the moon is gray anyway.' : 'The color set came. I counted fourteen people in the front room. Somebody’s kid licked the screen.'),
    chainbuy: (e, p) => (mine(e, p) ? 'Signed the papers today. They sent a man with a good pen. I left the bell over the door.' : 'They have a chart for how many of us the store needs. I wasn’t on the chart.'),
    bankbought: () => 'The new people came with a box for my desk things. They got my name wrong twice.',
    serviceloss: (e) => (e.x.v === 'post' ? 'Took the last of the pigeonholes down. I knew every box by its key.' : e.x.v === 'doctor' ? 'Tuesdays only, from now on. People will wait until Tuesday. That’s what scares me.' : 'They counted the drawer and turned the lights off. That was the bank.'),
    countyrace: (e) => (e.x.won ? 'I won it. ' + e.x.pct + ' percent. Now I have to drive to Cedar Ridge every morning.' : 'Lost. I shook hands with people in four towns who had never heard of me.'),
    wellsdry: () => 'The pump sucked air this morning. We’re hauling water from town in milk cans.',
    boughtout: (e, p) => (e.x.no ? 'They came about the house. I made them coffee and told them no. I’ll go out of here feet first.' : 'Handed over the keys. They’ll knock it down and let the grass grow. I took the doorknob off the back door.'),
    worldpeace: (e, p) => (e.x || {}).v === 'st' ? nm1(e.w[0] === p.id ? e.w[1] : e.w[0]) + ' was out in the yard too. One of us walked over. I don’t remember which.' : ((e.x || {}).v === 'ch' ? 'Sat next to ' : 'Stood next to ') + nm1(e.w[0] === p.id ? e.w[1] : e.w[0]) + ' the whole time. Neither of us said a word about the other thing. It seemed small.',
    draftnight: (e, p) => (p.dn && p.dn < ST.LOWDN ? 'They read my birthday out. Number ' + p.dn + '. Mom got up and did the dishes that were already clean.' : 'They read my birthday out. Number ' + (p.dn || e.x.no) + '. I went outside and just breathed.'),
    pulledstrings: (e, p) => (mine(e, p) ? 'Made a telephone call today that I’m not proud of. I’d make it again.' : 'The letter never came. Nobody at home will say why.'),
    drafted: (e, p) => 'The letter came. I report in the morning. I don’t know when I’ll write this again.',
    ran: (e, p) => 'Drove all night. They looked at my license and waved me across. I haven’t called home.',
    warhome: (e, p) => 'Home. Everybody asks how it was. I say it was fine.',
    landloan: (e, p) => 'Signed for more land today. The man at the bank said it only goes up.',
    farmhurt: (e, p) => (mine(e, p) ? 'Flat on my back with a broken leg and the beans still standing. I can see them from the window.' : ''),
    harvestbee: (e, p) => (mine(e, p) ? 'Headlights all the way up the county road before it was light. They brought in every row. I thanked each one by name and still didn’t say it right.' : 'Took the truck out to the ' + P(e.w[0]).ln + ' place at five this morning. We were done by dark. Nobody made a speech.'),
    farmsplit: (e, p) => (mine(e, p) ? (e.x.buy ? 'Paid the others for their share. The land stays in one piece. I’m not sure we do.' : 'They drew a line across the bottom field on a piece of paper. That was that.') : e.x.buy ? 'Got a check for my part of the farm. It isn’t the money.' : 'My part of the land is sold. ' + nm1(e.w[0]) + ' got the house.'),
    landsold: (e, p) => (e.x.by === p.id ? 'Bought the ' + e.x.fam + ' land. I kept my hat off the whole time.' : 'The land is sold. I drove past it and kept driving.'),
    calving: () => 'Up at three with a heifer. Both of them are standing. I’m not.',
    herdsick: (e, p) => (mine(e, p) ? 'Counted them again this morning. It’s still ' + e.x.left + '.' : ''),
    herdsale: (e, p) => (mine(e, p) ? 'The trucks came at ten. I went out to the barn at five anyway, and stood there.' : ''),
    calledpete: (e, p) => (mine(e, p) ? 'Called ' + nm1(e.w[1]) + ' at the store and told ' + ST.pro(P(e.w[1]), 'him') + ' about the milk. Better from me.' : nm1(e.w[0]) + ' called about the milk. ' + ST.pro(P(e.w[0]), 'He') + ' didn’t have to do that. I didn’t know what to say, so I asked about the weather.'),
    farmauction: (e, p) => (mine(e, p) ? 'They sold the farm in my own yard. Strangers looked in the barn.' : 'Had to foreclose on the ' + e.x.fam + ' place. The papers were all in order. That’s all I can say for it.'),
    pennyauction: (e, p) => (mine(e, p) ? 'One penny. Nobody bid over it. They just stood there with their hands in their pockets, looking at the ground, and gave me my farm back.' : 'Stood in the ' + e.x.fam + ' yard today and kept my mouth shut. Everybody did. One penny.'),
    lostcustomer: (e) => ST.custName(e.x.ci) + ' is gone. I read the letter twice and then I did the sums. I don’t like the sums.',
    newcustomer: (e) => 'Signed ' + ST.custName(e.x.ci) + ' today. I shook hands and walked out to the floor to hear it running.',
    board: (e, p) => (mine(e, p) && ST.here(p) ? 'They took the numbers down off the board because of me. ' + ST.commaN(e.x.n) + ' days. Nobody said a word about it.' : ''),
    unionvote: (e, p) => (e.x.won ? 'We won it, ' + e.x.n + ' to ' + e.x.no + '. I know who the ' + e.x.no + ' are.' : 'We lost the vote. I still think I was right.'),
    strike: (e, p) => (mine(e, p) ? 'We walked out at seven. I looked back once and they were all behind me.' : 'They walked out this morning. I could hear the quiet from my office.'),
    crossed: (e, p) => 'Went in through the gate today. Nobody yelled. They just looked at me.',
    strikefund: (e, p) => 'The plate went around for the strikers. It came back heavier than I expected.',
    strikeend: (e, p) => (e.x.won ? 'It’s over. We’re all back at seven.' : 'It’s over. Nobody shook hands.'),
    injured: (e, p) => 'Heard my knee go before I felt it. They carried me off. Everybody clapped, which was worse.',
    offer: (e, p) => 'A letter came from a college. A real one, with a seal. Mom read it out loud twice.',
    coachfired: (e, p) => 'They let me go today. Three bad years. I still think the boys played hard.',
    project: (e, p) => (e.x.k === 'quilt' ? 'Cut the first squares for the fair quilt.' : e.x.k === 'garden' ? 'Picked out seeds for the fair.' : 'He’s mine to raise till August. I’m not supposed to name him. I named him.'),
    champion: (e, p) => (e.x.k === 'quilt' || e.x.k === 'garden' ? 'Best in show. They put the ribbon right on it.' : 'Grand champion! I cried into his neck a little. Nobody saw.'),
    auction: (e, p) => (mine(e, p) ? 'Sold him today. ' + ST.cash(e.x.amt, e.d) + '. ' + nm1(e.w[1]) + ' kept bidding. The barn is too quiet.' : 'Paid too much for a ' + FAIRW[e.x.k] + ' today. I’d do it again.'),
    fairqueen: (e, p) => 'They called my name for fair queen. The crown is plastic and I’m sleeping with it on the lamp.',
    derby: (e, p) => (mine(e, p) && e.x.win ? 'Won the derby. The old ' + ST.truckMk(e.x.mk, e.x.y) + ' went out like a champion.' : 'Drove in the derby tonight. The truck is done and so is my neck.'),
    summerjob: (e, p) => 'Started my summer job. My feet hurt.',
    onbook: (e, p) => (e.w[0] === p.id ? 'Put the ' + (e.x.k === 'bar' ? 'drinks' : e.x.k === 'pharmacy' ? 'pills' : e.x.k === 'feed' ? 'feed' : e.x.k === 'hardware' ? 'nails and paint' : e.x.k === 'diner' ? 'lunch' : e.x.k === 'garage' ? 'the work on the truck' : 'groceries') + ' on the book. ' + (P(e.w[1]) ? P(e.w[1]).fn : 'They') + ' just wrote it down and asked about ' + (p.kids.length ? 'the kids' : 'my back') + '.' : e.w[1] === p.id ? 'Wrote the ' + ST.plural(e.x.ln) + ' in the book. They’ll be good for it.' : ''),
    tabcalled: (e, p) => (e.w[0] === p.id ? 'They want the whole ' + ST.cash(e.x.n, e.d) + ' at ' + ST.pnEv(e, ST.T) + '. Asked me for it at the counter.' : e.w[1] === p.id ? 'Asked the ' + ST.plural(e.x.ln) + ' for the money today. I have bills too.' : ''),
    latepay: (e, p) => (p.job && p.job.role === 'owner' && e.w[0] === p.id ? 'I told them Friday’s money will be a week late. Nobody shouted. That was worse.' : 'No paycheck today. Next week, they say. I have been told next week before.'),
    pawned: (e, p) => 'Left ' + ST.thingW(e.x, e.w[0]).replace(/^(his|her) /, 'my ') + ' on a counter in Milford. ' + ST.cash(e.x.n, e.d) + '. I will go back for it.',
    gotback: (e, p) => (e.x.st ? 'They found it. ' : 'I went back for it, like I said I would. ') + 'It’s home.',
    lostthing: () => 'The ticket ran out. I drove past the pawn shop and didn’t stop.',
    soldthing: (e, p) => 'The dealer counted it out on the kitchen table. I didn’t watch him carry it out.',
    planstep: (e, p) => {
      const x = e.x, o = e.w.length > 1 ? nm1(e.w[1]) : '', he = o ? ST.pro(P(e.w[1]), 'He') : ''; if (e.w[0] !== p.id) return '';
      if (x.b === 'love') return 'I had it all worked out, and then ' + o + '. I put the suitcase back.'; if (x.up) return 'I’m done with it. ' + (x.k === 'shop' ? 'Let somebody else have the shop.' : x.k === 'seat' ? 'Let somebody else sit through the meetings.' : 'Maybe it was never going to happen.');
      switch (x.sc) {
        case 'save': return x.b ? 'Counted it again. It is not enough.' : 'Counted the money twice. It’s enough to start. I didn’t tell anybody how long I’ve been counting.';
        case 'home': return x.b ? 'Told ' + o + ' the whole plan. ' + he + ' said no before I got to the good part.' : o + ' said yes. I had my arguments ready and didn’t need one.';
        case 'find': return x.b === 'hold' ? o + ' won’t sign. ' + he + ' has the keys and ' + he.toLowerCase() + ' knows it.' : x.b ? 'Looked again. There’s nothing. I drive by slower than I need to.' : 'I found the place. I stood there longer than I needed to.';
        case 'loan': return x.b ? 'The bank said no. I wore the good shirt for that.' : x.own ? 'I won’t need the bank after all. I like that better.' : 'The bank said yes. I read the paper three times and signed it.';
        case 'quit': return 'Gave my notice. I said it fast.'; case 'open': return x.b ? 'Somebody beat me to it. Back to looking.' : 'I have the keys. They’re heavier than they look.'; case 'move': return x.b ? 'We lost the house.' : 'Signed my name eleven times. It’s ours.';
        case 'apply': return 'Signed up for the evening classes. I’ll be the oldest one there.'; case 'pay': return x.b ? 'The tuition will have to wait.' : 'Paid the school. No backing out now.'; case 'class': return x.b ? 'Missed class again. I’ll make it up next term.' : 'Halfway. I fall asleep on the books, but I’m halfway.'; case 'grad': return 'I finished. They read my name out and I nearly didn’t stand up.';
        case 'talk': return x.b ? o + ' doesn’t want me to run. I’m thinking about it.' : 'Said it out loud tonight: I’m running.'; case 'knock': return x.b ? o + ' shut the door before I finished the sentence.' : 'Knocked on doors till dark. Most of them opened.'; case 'file': return x.b ? 'I’m not on the ballot. Two more years.' : 'Filed the papers. My name is on it.'; case 'vote': return x.b ? 'I lost. I shook hands.' : 'I won. I keep thinking they’ll call back.';
        case 'lead': return x.b ? 'Called about a room in the city. It was gone already.' : 'There’s a room waiting for me. I haven’t told them at home.'; case 'tell': return x.b ? 'I can’t go now, not with ' + o + ' sick.' : 'I told them. Nobody shouted.'; default: return 'Everything I own fits in the car.';
      }
    },
    stillgot: (e, p) => (e.w[0] === p.id ? 'Asked ' + nm1(e.w[1]) + (e.x.w === 'cash' ? ' about the money. I felt small doing it.' : ' about my ' + lentE(e.x) + ' again. I shouldn’t have to ask.') : nm1(e.w[0]) + (e.x.w === 'cash' ? ' asked about the money. I’d hoped it was forgotten.' : ' asked about the ' + lentE(e.x) + '. I’ve been meaning to.')),
    movehelp: (e, p) => (e.w[3] === p.id ? 'They got all of it up the steps before dark. I owe them more than sandwiches.' : 'Helped ' + nm1(e.w[3]) + ' move. My back will have something to say tomorrow.'),
    foundpiano: () => 'There’s a piano in the basement. Out of tune. Ours now, I suppose.',
    handmedown: (e, p) => { const g = P(e.w[1]); return e.w[0] === p.id ? (g && g.d ? 'I drive ' + nm1(g.id) + '’s old ' + ST.truckMk(e.x.mk, e.x.y) + ' now. I haven’t moved the seat.' : 'The old ' + ST.truckMk(e.x.mk, e.x.y) + ' is mine now. ' + (g ? nm1(g.id) : 'They') + ' told me three things not to do with it.') : g === p ? 'Gave ' + nm1(e.w[0]) + ' the keys to the old ' + ST.truckMk(e.x.mk, e.x.y) + '. Checked the oil twice first.' : ''; },
    onblocks: () => 'The truck is up on blocks out back. I’ll get to it.',
    learneddish: (e, p) => (e.w[0] === p.id ? 'I made ' + nm1(e.w[1]) + '’s ' + ST.D.DISHES[e.x.d][0] + ' again, and it came out right. I had to sit down.' : ''),
    chorefight: (e, p) => (e.w[0] === p.id ? 'I said it out loud about the dishes. It wasn’t about the dishes.' : nm1(e.w[0]) + ' had it out with me over the dishes. ' + ST.pro(P(e.w[0]), 'He') + ' has a point, and I didn’t say so.'),
    estatesale: (e, p) => (e.w[1] === p.id ? 'Stood in the yard all morning selling ' + nm1(e.w[0]) + '’s things a dollar at a time.' : ''),
    toolatesale: (e, p) => (e.w[0] === p.id ? 'It was gone. Sold before I got there. It was the one thing I wanted.' : nm1(e.w[0]) + ' came for one thing, and I’d sold it.'),
    foundstash: (e, p) => (e.w[1] === p.id ? 'There was a coffee can ' + ST.canAt(e.x.g) + '. ' + ST.cash(e.x.n, e.d) + ' in it. I keep thinking about how long that takes.' : nm1(e.w[1]) + ' found the can. I had a reason. It didn’t sound like one out loud.'),
    shortmonth: (e, p) => (e.w[0] !== p.id ? nm1(e.w[0]) + ' came by about money. I said yes before the question was finished.' : { doctor: 'I canceled the doctor. It can wait. It has waited before.', kin: 'Asked ' + nm1(e.w[1]) + ' for money. The asking was worse than the owing.', tab: 'Had the groceries written down in the book. Kept my eyes on the bread.', overtime: 'Signed up for every extra shift they had. My feet know it already.', pawn: 'Took it to Milford and came home without it. I told them it was at the jeweler’s.', sell: 'Sold it to somebody who’ll look after it. That’s what I keep saying.', job2: 'Two jobs now. I say hello to the kids on the stairs.', can: 'Emptied the coffee can tonight. Said it was overtime.', less: 'Did the sums at the kitchen table until they came out. They came out thin.' }[e.x.k] || 'Did the sums at the kitchen table until they came out.'),
    leak: (e, p) => (mine(e, p) ? 'I said something I shouldn’t have. It was out before I heard it.' : e.x.k === 'stash' ? '' : 'People looked at me today like they know. I think they know.'),
    badcheque: (e, p) => (mine(e, p) ? 'The check came back. My name is taped up by the register where everybody buys their bread.' : ''),
    robbery: (e, p) => (mine(e, p) ? 'I gave them the drawer. I said “take it” like I was making change. My hands didn’t stop till I was home.' : ''),
    tornout: (e, p) => (e.w[1] === p.id ? 'Tore out the pages with ' + (P(e.w[0]) ? P(e.w[0]).fn : 'the') + '’s name on them. They burned fast.' : ''),
    eqfail: (e, p) => (e.w[0] !== p.id ? (e.w[1] === p.id ? 'Half the meat from ' + ST.pnEv(e, ST.T) + ' is in the church freezer tonight. I made room.' : '') : e.x.it === 'sign' ? 'The “' + e.x.lt + '” went out on the sign. ' + (e.x.do === 'new' ? 'I had it all done over.' : 'I looked at it from across the street. You can still read it.') : e.x.it === 'roof' ? 'Rain came through the roof at the shop. Buckets all night.' : 'The ' + ST.eqName(e.x.it) + ' quit on me today.' + (e.x.do === 'no' ? ' I can’t pay for it this month.' : ' There goes the money I had put by.')),
    inspected: (e, p) => (e.w[0] === p.id ? 'The county man came. ' + e.x.n + (e.x.n < 75 ? '. It goes in the window where everybody can read it.' : e.x.n > 93 ? '. I put it up straight.' : '. I’ve had worse.') : ''),
    leftstore: (e, p) => (e.w[0] === p.id ? 'We don’t go to ' + ST.pnEv(e, ST.T) + ' anymore. ' + (e.x.y === 't' ? 'What I buy there is my business. They made it everybody’s.' : e.x.y === 'p' ? 'The other place is cheaper. I keep my eyes on the road when I drive by.' : 'I won’t give them another dollar.') : ''),
    tooknothing: (e, p) => 'Paid everybody at ' + ST.pnEv(e, ST.T) + ' and there was nothing left for me. Not one dollar.',
    drawershort: (e, p) => 'Counted the drawer three times. Short' + (e.x.ag ? ' again' : '') + '. I know who was on. I don’t want to know.',
    accused: (e, p) => (mine(e, p) ? nm1(e.w[1]) + ' asked me if I took money out of the drawer. Me. I didn’t know where to look.' : 'I asked ' + nm1(e.w[0]) + ' about the drawer. I was wrong, and now it’s been said.'),
    caughtdrawer: (e, p) => (mine(e, p) ? 'Got caught with my hand in the drawer. I was going to put it back. I say that every time.' : 'It was ' + nm1(e.w[0]) + '. I stood there and watched it happen. I had to say it out loud.'),
    saidorder: (e, p) => 'Had to say my order out loud at ' + ST.pnEv(e, ST.T) + '. ' + (e.x && P(e.x.sv) ? P(e.x.sv).fn + ' always just knew.' : 'It used to be there before I sat down.'),
    gotfixed: (e, p) => { const n = ST.PARTW[e.x.pt].n; return e.x.by === 'own' ? (mine(e, p) ? 'Fixed the ' + n + ' myself. I keep going back to look at it.' : '') : e.w[1] === p.id ? (e.x.by === 'kin' || e.x.by === 'nb' ? 'Did the ' + n + ' for ' + nm1(e.w[0]) + '. They tried to pay me.' : 'Did the ' + n + ' at ' + nm1(e.w[0]) + '’s today. It’ll hold.') : e.x.by === 'mil' ? 'A man came out from Milford about the ' + n + '. Forty minutes, and a bill.' : e.x.by === 'crew' ? 'That crew was on the roof and gone by supper. I don’t know.' : nm1(e.w[1]) + ' came and did the ' + n + '.' + (e.x.by === 'shop' || e.x.by === 'side' ? ' Worth it.' : ' I owe ' + ST.pro(P(e.w[1]), 'him') + ' one.'); },
    fixedagain: (e, p) => (e.w[1] === p.id ? 'The ' + ST.PARTW[e.x.pt].n + ' I did at ' + nm1(e.w[0]) + '’s went again. I went over it in my head all night.' : 'The ' + ST.PARTW[e.x.pt].n + ' went again. We just paid for that.'),
    hailstorm: (e) => (e.x.w ? 'That wind had a sound to it. There are shingles all over the street.' : 'I kept a hailstone in the freezer to show people.'),
    scammed: (e, p) => (mine(e, p) ? 'I gave a man money on my own front steps because he had a clipboard.' : ''),
    partfail: (e, p) => (!mine(e, p) ? '' : e.x.hl ? 'There’s a hole in the roof I can see the sky through.' : e.x.mt ? 'We’ve had the keys a week and I’ve already found ' + ST.PARTW[e.x.pt].found + '.' : ST.PARTW[e.x.pt].diary),
    leftbroken: (e, p) => (!mine(e, p) ? '' : e.x.ld ? 'Called about the ' + ST.PARTW[e.x.pt].n + ' again. “This week,” they said. They said that last month.' : e.x.sl ? 'I’ll get to the ' + ST.PARTW[e.x.pt].n + '. I said that already, I know.' : 'Added it up three times. We can’t do the ' + ST.PARTW[e.x.pt].n + ' this year.'),
    mowed: (e, p) => (e.w[1] === p.id ? 'Somebody mowed the yard. I watched from the window. It was ' + nm1(e.w[0]) + '. I couldn’t go out and say it.' : 'Did ' + nm1(e.w[1]) + '’s grass while I had the mower going. ' + (e.x && e.x.il ? ST.pro(P(e.w[1]), 'He') + ' can’t, not till ' + ST.pro(P(e.w[1]), 'he') + '’s better.' : 'Nobody has touched it since the funeral.')),
    vfdjoin: (e, p) => (mine(e, p) ? 'They gave me a coat with somebody else’s name in the collar. I’m with the fire department now.' : ''),
    frost: () => '', frostkill: (e, p) => (e.w[0] === p.id ? 'Frost last night. Everything I planted is black this morning. I knew better, too.' : ''),
    coyote: (e, p) => (e.w[0] !== p.id ? '' : e.x.hens ? 'Something got in with the hens last night. Feathers all the way to the fence.' : 'I called ' + e.x.n + ' from the back step till dark. A neighbor heard coyotes. I know what that means.'),
    bigbuck: (e, p) => (e.x.e === 'shot' ? (e.w[0] === p.id ? 'I got him. Ten men have been after that deer, and I got him. I sat down in the leaves for a while.' : '') : e.x.e === 'died' && e.w[0] === p.id ? 'Found the big buck up on the ridge. Old age. I took my hat off.' : ''),
    coldsnap: () => 'So cold the porch boards cracked like gunshots. Left the taps dripping.',
    soldout: (e, p) => 'Not one ' + ST.goodOf(e.x.g)[2] + ' left by ' + ST.hourW(e.h) + '. People were looking at me like I ate it.',
    lostsupplier: (e, p) => 'With ' + e.x.sn + ' gone I’m sending to Milford for ' + ST.supplyW(e.x.k, e.x.g) + '. It costs more and it isn’t as good.',
    notthesame: (e, p) => (mine(e, p) ? 'I hear the ' + ST.dishW(e.x.k, e.x.d) + ' isn’t what it was. I never wrote it down for them.' : 'Had the ' + ST.dishW(e.x.k, e.x.d) + ' at ' + ST.pnEv(e, ST.T) + '. It isn’t ' + nm1(e.w[0]) + '’s. I didn’t say anything.'),
    closedfor: (e, p) => 'Put a note on the door and locked up for the funeral.',
    firstcheck: (e, p) => 'Got paid. Me. My own money.',
    firedsummer: (e, p) => (mine(e, p) ? 'Got let go. I guess I slept in one time too many.' : 'Had to let ' + nm1(e.w[0]) + ' go. Can’t run a place on maybe.'),
    summerend: (e, p) => 'Last day at the summer job. I’ll miss the money. And the people, sort of.',
    capsule: (e, p) => 'Put something in the time capsule today. It won’t be opened till ' + e.x.open + '. I did the sum on how old I’ll be.',
    capsuleopen: (e, p) => (e.x.rd && e.x.rd.indexOf(p.id) >= 0 && (capIt(e, p) >= 0) ? 'They opened the capsule. I had forgotten what I put in it. It was like hearing my own voice from another room.' : 'They opened the capsule today and I read one out loud. It was in handwriting I know.'),
    movedin: (e, p) => (mine(e, p) ? 'Moved in with ' + nm1(e.w[1]) + ' today. Everything I own fit in the back of a truck.' + (e.x && e.x.hold ? ' The children can’t agree about the house.' : '') : nm1(e.w[0]) + ' moved in with us today. We’ll make room.'),
    boughthome: () => 'Signed for the house today. The bank owns most of it, but the porch is mine.',
    builthome: () => 'We built a house. I stood in the yard tonight and just looked at it.',
    handover: (e, p) => (mine(e, p) ? 'We shook hands on it. The place is mine, a hundred and twenty payments from now.' : 'Sold the place on a handshake. No lawyer. I know who I’m dealing with.'),
    lastpayment: (e, p) => (mine(e, p) ? 'Made the last payment today. Ten years of envelopes. I sat out in the truck a minute before I went in.' : 'The last envelope came today. I almost miss them already.'),
    barrule: (e) => (e.x.r === 'keys' ? 'Put a jar on the bar for the keys. I should have done it sooner.' : 'Chalked up a new rule behind the bar. They grumbled. They always do.'),
    tookover: (e, p) => (mine(e, p) ? (e.x.how === 'bought' ? 'Bought the place today. Every dollar we had.' : 'The keys are mine now. I hope I can do right by it.') : 'Handed over the keys today. Strange to walk out the front door like a customer.'),
    wander: (e, p) => (mine(e, p) || (e.x && e.x.k && e.w[1] == null) ? '' : 'Found ' + nm1(e.w[0]) + ' on Creek Rd at three in the morning, in a nightgown. Drove ' + ST.pro(P(e.w[0]), 'him') + ' home. I can’t stop shaking.'),
    low: () => 'I don’t want to see anybody.',
    returned: () => 'Home. Everything is smaller than I remember, and everybody knows me.',
    saved: (e, p) => (mine(e, p) ? 'Went in first. I didn’t think about it until after. Then I couldn’t stop thinking about it.' : 'We got there in time. Thank God.'),
    fender: (e, p) => (e.x && e.x.old ? 'Put the car into ' + e.x.w + '. I have been driving since before that thing was built. Don’t tell the children.' : mine(e, p) ? 'I wrecked ' + (e.w[1] != null ? nm1(e.w[1]) + '’s' : 'the') + ' car. Into ' + e.x.w + '. I’m never driving again. Probably.' : nm1(e.w[0]) + ' put my car into ' + e.x.w + '. Nobody hurt, thank God. The car is another matter.'),
    drinking: () => 'I can stop when I want. I just don’t want to yet.',
    license: (e) => (e.x && e.x.n > 1 ? 'Passed the driving test. Second try. Nobody needs to know that.' : 'Passed the driving test! I drove to the Dairy Bar and back just because I could.'),
    custody: (e, p) => { const n = e.w.length - 2, i = e.w.indexOf(p.id); const wk = e.x && e.x.wk != null ? e.x.wk : here(P(e.w[n + 1])), by = P(e.w[n]).sex === 'm' ? 'Dad' : 'Mom', oth = P(e.w[n]).sex === 'm' ? 'Mom' : 'Dad'; return i < n ? (wk ? 'We’re staying with ' + by + '. I get ' + oth + ' on weekends.' : oth + '’s gone. It’s just us and ' + by + ' now.') : i === n ? 'The kids are with me. I have to be enough for two now.' : 'Weekends. That’s what I get. Weekends.'; },
    separated: () => 'One of us moved out. The house is too big or too small, I can’t tell which.',
    reunited: (e, p, o) => (e.x && e.x.back === p.id ? 'Came home today.' : (o ? o.fn : 'They') + ' came home.') + ' We’re going to try. Really try.',
    sold: (e) => 'Sold the house for ' + ST.cash(e.x.amt, e.d) + '. Walked through every room before I handed over the keys.',
    favor: (e, p, o) => (mine(e, p) ? 'Did ' + (o ? o.fn : 'someone') + ' a good turn. Didn’t make anything of it.' : (o ? o.fn : 'Someone') + ' helped me out today. I owe ' + ST.pro(o, 'him') + ' one.'),
    help: (e, p, o) => (mine(e, p) ? 'Went over to ' + (o ? o.fn : 'them') + '’s. Somebody had to.' : (o ? o.fn : 'Someone') + ' came by. I didn’t ask. ' + ST.pro(o, 'He') + ' just came.'),
    repaid: (e, p, o) => (mine(e, p) ? 'Paid ' + (o ? o.fn : 'them') + ' back. Every dollar. I can look ' + ST.pro(o, 'him') + ' in the eye again.' : (o ? o.fn : 'Someone') + ' paid me back today. I didn’t think ' + ST.pro(o, 'he') + ' would.'),
    unpaid: (e, p, o) => (mine(e, p) ? 'Asked ' + (o ? o.fn : 'them') + ' about the money. Never again.' : (o ? o.fn : 'Someone') + ' came asking about the money. I said things I shouldn’t have.'),
    college: () => 'Left for college. Mom cried in the parking lot. So did I, after.',
    enlisted: () => 'Shipped out. I don’t know when I’ll write this again.',
    arrived: () => 'First night in the new house. Everybody waves here. I can’t tell if it’s friendly or nosy.',
    broke: () => 'We’re behind on everything. I sat with the bills until midnight.',
    hurt: (e) => (e.x && e.x.pt ? 'Got hurt on the line. They changed the board at the gate before the truck had even left with me.' : 'The line took two of my fingers. I keep reaching for things with them.'),
    unfit: () => 'They said I can’t work the line anymore. What do I do with my hands now?',
    recovered: () => 'Clean bill of health. I sat in the truck and laughed.',
    dui: () => 'Spent the night at the station. I keep thinking about who might have been on that road.',
    jailed: () => 'County jail. The door makes a sound when it closes that I’ll never forget.',
    released: (e, p) => (mine(e, p) ? 'Out. The air smells different. ' + (e.w[1] != null ? nm1(e.w[1]) + ' was there.' : 'Nobody was waiting.') : nm1(e.w[0]) + ' came home today. I didn’t know what to say, so I made supper.'),
    fight: (e, p, o) => 'Came to blows with ' + (o ? o.fn : 'somebody') + '. My knuckles are telling me about it.',
    rescue: (e, p, o) => (mine(e, p) ? 'Pulled ' + (o ? o.fn : 'somebody') + ' out of the water. I don’t remember deciding to.' : (o ? o.fn : 'Someone') + ' pulled me out of the water. I’m alive because of ' + ST.pro(o, 'him') + '.'),
    crash: (e, p) => (mine(e, p) ? 'The wreck ' + ST.spotAt(e.x && e.x.at) + '. I keep hearing it.' : e.x && e.x.pass ? 'I was in the car when it went off the road ' + ST.spotAt(e.x.at) + '. I’m sore all over.' : 'Somebody ran into me ' + ST.spotAt(e.x && e.x.at) + '. I’m sore all over.'),
    displaced: (e, p) => (mine(e, p) ? (e.x.re ? 'Lost the house. We’re staying ' + (e.x.k === 'motel' ? 'at the motel' : e.x.k === 'kin' ? 'with family' : e.x.ap === 'apts' ? 'in the apartments' : e.x.ap === 'trailer' ? 'at the trailer park' : 'in somebody else’s empty house') + ' until it’s fixed.' : 'Lost the house. We won’t be building it back.') : 'Family whose house is gone are staying with us. Full house tonight.'),
    rebuilt: () => 'Back in our own house. It smells of new paint, and I can’t stop walking through the rooms.',
    orphans: (e, p) => (e.w[e.w.length - 1] === p.id ? 'The children are with me now. I’ll do my best by them.' : 'We have a new house to live in now. It doesn’t feel like ours yet.'),
    fading: () => '',
    pet: (e, p) => { const x = e.x, him = ST.apro(x, 'him'); return x.k === 'got' ? (x.w === 'came' ? x.n + ' has sniffed every corner of the new house. ' + ST.apro(x, 'He') + ' seems to approve.' : 'We have a ' + x.a + '! ' + x.n + '. Best day.') : x.k === 'took' ? (e.w[0] === p.id ? 'Brought ' + x.n + ' home with me. Somebody had to. ' + ST.apro(x, 'He') + ' slept by the door.' : '') : x.k === 'sold' ? 'Sold ' + x.n + '. Watched the trailer till it turned.' : x.k === 'died' ? (x.hard === p.id ? x.n + ' died. I sat with ' + him + ' till the end. The yard is so quiet.' : 'We lost ' + x.n + ' today. Buried ' + him + ' out back.') : x.k === 'found' && e.w[1] === p.id ? 'Found the ' + x.a + ' that went missing and walked ' + (x.sx ? him : 'it') + ' home. Got a slice of pie for it.' : ''; },
    failing: (e) => e.x.n + (e.x.il ? ' won’t eat. I sat on the floor with ' + ST.apro(e.x, 'him') + ' half the night.' : ' is getting old. I carried ' + ST.apro(e.x, 'him') + (e.x.a === 'horse' ? '’s water out myself tonight.' : ' in tonight.')).replace('him’s', 'his').replace('her’s', 'her'),
    diedold: (e) => e.x.n + ' died in the night. ' + yrsOld(e.x.yrs).replace(/^./, (c) => c.toUpperCase()) + '. We buried ' + ST.apro(e.x, 'him') + ' out back.',
    putdown: (e, p) => (e.w[0] === p.id ? 'Took ' + e.x.n + ' in today. Drove home with the radio off.' : e.x.g ? 'I held ' + e.x.n + ' the whole time. ' + ST.apro(e.x, 'He') + ' wasn’t scared.' : 'They took ' + e.x.n + ' today. They made me stay home. I’m not talking to anybody.'),
    vetbill: (e) => { const x = e.x, him = ST.apro(x, 'him'); return (x.do === 'no' ? 'The vet wanted ' + ST.cash(x.amt, e.d) + ' for ' + ST.billW(x) + '. I’ll hear myself say no for a long time.' : x.do === 'home' ? 'The vet wanted ' + ST.cash(x.amt, e.d) + '. We brought ' + x.n + ' home. ' + ST.apro(x, 'He') + '’ll have the good blanket.' : ST.cash(x.amt, e.d) + ' for ' + ST.billW(x) + '. ' + (x.ok === 0 ? 'It didn’t help. I’d still have done it.' : 'Worth every cent. Don’t tell ' + him + '.')); },
    lostdog: (e) => 'Out till midnight with a flashlight, calling ' + e.x.n + '. Nothing.',
    founddog: (e, p) => (e.w.length > 1 && e.w[1] === p.id ? 'Found ' + e.x.n + ' today. Tail going the whole way home.' : e.x.n + ' is home. ' + ST.apro(e.x, 'He') + ' ate two suppers and slept on my feet.'),
    hitbycar: (e) => e.x.lost ? 'Somebody brought ' + e.x.n + ' home from Route 9, wrapped in a coat. We buried ' + ST.apro(e.x, 'him') + ' out back.' : e.x.n + ' went after a car today, same as always. This time ' + ST.apro(e.x, 'he') + ' caught it. We buried ' + ST.apro(e.x, 'him') + ' out back.',
    foundgrave: (e) => 'Found a little cross out back that says ' + e.x.n + '. I pulled the weeds around it.',
    pining: (e, p) => (e.w[1] === p.id ? e.x.n + ' still waits for ' + (P(e.w[0]) ? P(e.w[0]).fn : 'somebody') + ' at the ' + (e.x.a === 'horse' ? 'gate' : 'window') + '. I don’t know how you tell ' + ST.apro(e.x, 'him') + '.' : ''),
    litter: (e) => cap(numS(e.x.c)) + ' ' + PUPS(e.x.a, e.x.c) + ', born by the stove at five in the morning. ' + e.x.n + ' looked at me like it was my fault.',
    pupto: (e, p) => (e.w[0] !== p.id ? 'One of ' + e.x.m + '’s ' + PUPS(e.x.a, 2) + ' went home with ' + nm1(e.w[0]) + ' today. ' + e.x.m + ' looked for ' + ST.apro(e.x, 'him') + ' all evening.' : e.x.keep ? 'We’re keeping one. I said we wouldn’t. ' + ST.apro(e.x, 'His') + ' name is ' + e.x.n + '.' : 'Went to look at ' + e.x.m + '’s ' + PUPS(e.x.a, 2) + '. Only to look. ' + e.x.n + ' is asleep in my hat.'),
    pupsgone: () => 'Did what my father did with them. I didn’t sleep.',
    rehomed: (e, p) => (e.w[0] === p.id ? (e.x.to === 'home' && e.x.why !== 'divorce' && e.x.why !== 'apart' ? 'Brought ' + e.x.n + ' home with me. Somebody had to. ' + ST.apro(e.x, 'He') + ' slept by the door.' : e.x.to === 'home' || e.x.to === 'gone' ? 'I got ' + e.x.n + '. I would have given up the rest of it for that.' : '') : e.x.why === 'divorce' || e.x.why === 'apart' ? 'It’s quiet without ' + e.x.n + '. I still step over where ' + ST.apro(e.x, 'he') + ' slept.' : ''),
    walkedback: (e, p) => (e.w[0] === p.id ? e.x.n + ' went back to the old house again. I know how ' + ST.apro(e.x, 'he') + ' feels.' : e.x.n + ' was on the porch again this morning. ' + ST.apro(e.x, 'He') + ' looked past me, into the house.'),
    walkfriends: (e, p, o) => 'Walked with ' + (o ? o.fn : 'somebody') + ' again. The dogs have it worked out between them. So do we, about.',
    tippedback: (e) => 'Came home and there was nobody at the door. I don’t have it in me again.',
    noticed2: (e, p) => (e.w[0] !== p.id ? '' : e.x.k === 'eye' || e.x.k === 'flinch' ? 'I saw something today I can’t put down. I don’t know yet what I’ll do about it.' : e.x.k !== 'dog' ? (e.x.k === 'thin' ? nm1(e.w[1]) + ' has lost weight. I hope it’s nothing.' : e.x.k === 'cough' ? 'I don’t like the sound of ' + nm1(e.w[1]) + '’s cough.' : e.x.k === 'limp' ? nm1(e.w[1]) + ' is limping. Says it’s nothing.' : nm1(e.w[1]) + ' is drinking too much. Somebody should say something.') : e.x.kid ? 'I told somebody about ' + e.x.n + ' and the porch. I didn’t say the rest. I think they knew.' : 'That dog next door knows something. I can’t stop thinking about it.'),
    twohomes: (e, p) => (e.w[1] === p.id ? 'That cat came by for supper again. I call ' + ST.apro(e.x, 'him') + ' ' + e.x.n2 + '. ' + ST.apro(e.x, 'He') + ' answers to it, too.' : ''),
    calledin: (e, p, o) => (mine(e, p) ? 'Called in the favor from ' + (o ? o.fn : 'them') + ' today. ' + ST.pro(o, 'He') + ' didn’t even hesitate.' : (o ? o.fn : 'Someone') + ' called in the favor' + (e.x.d ? ' from ' + X.seasonOf(e.x.d) : '') + '. I owed it. Glad to be square.'),
    cleared: (e, p) => (mine(e, p) ? 'It’s in the paper. I didn’t do it, and now everybody knows. I read it four times.' : 'It’s in the paper. We sent the wrong one to jail. I was on that jury.'),
    homeplace: (e, p) => { const k = e.x.k, me = e.w[0] === p.id; if (k === 'argue') return me ? 'The children are fighting over the house. Over my house, while I’m still here to hear it.' : 'We can’t agree about Mom and Dad’s house. Nobody’s speaking at Sunday dinner.'; if (k === 'took') return me ? 'One of the children has the house now. I’m glad somebody’s in it.' : e.w[1] === p.id ? 'Moved into the home place. My old room is the kids’ room now.' : 'The house went to ' + nm1(e.w[1]) + '. Nobody asked me.'; if (k === 'bought') return e.w[1] === p.id ? 'Bought the others out. The home place is ours now. It cost more than money.' : nm1(e.w[1]) + ' bought us out of the house. It’s done, anyway.'; return me ? 'They sold the house. Somebody else will hang curtains in my kitchen.' : 'The home place is sold. Drove by it one more time.'; },
    confess: (e, p) => (mine(e, p) ? 'I told them. It was me. I should have said so years ago.' : ''),
    defend: (e, p, o) => (mine(e, p) ? 'Heard what they’re saying about ' + nm1(e.w[1]) + '. I told ' + nm1(e.w[2]) + ' to keep it to ' + ST.pro(P(e.w[2]), 'himself') + '.' : ''),
    outburst: (e, p) => (mine(e, p) ? 'I said it. All of it, in front of everybody. I’m not sorry. I’m a little sorry.' : ''),
    brokedown: (e, p) => (mine(e, p) ? 'I couldn’t get out of bed today. Or yesterday.' : ''),
    binge: (e, p) => (mine(e, p) ? 'I don’t remember most of the last three days.' : ''),
    walkedoff: (e, p) => (mine(e, p) ? 'Walked out in the middle of the shift. Didn’t even take my coat.' : ''),
    confessed: (e, p) => (mine(e, p) ? 'I told the truth. Everyone knows now. I slept all night for the first time in months.' : ''),
    anniv: () => '', // written on the date itself, below
    noticed: (e, p, o) => (mine(e, p) ? 'Something isn’t right with ' + nm1(e.w[1]) + '. I could see it the minute I walked in.' : nm1(e.w[0]) + ' asked me if I was all right. I said I was fine. I don’t think ' + (o && o.sex === 'f' ? 'she' : 'he') + ' believed me.'),
    lifted: (e, p) => (mine(e, p) ? 'Felt like myself today. First time in a long while.' : ''),
    hospital: (e, p) => (mine(e, p) ? 'They’re keeping me in Milford for a while. The nurses are kind. I sleep a lot.' : ''),
    painpills: (e, p) => (mine(e, p) ? 'Took two more of the pills before lunch. My back’s fine. I just need them now.' : ''),
    clean: (e, p) => (mine(e, p) ? 'Thirty days without the pills. The first week was the worst week of my life.' : ''),
    cook: () => '',
    trailerfire: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'The trailer’s gone. Everything in it. I don’t want to talk about how.' : ''),
    gift: (e, p) => { if (!mine(e, p)) return 'Gave the kid something toward the new place. Don’t tell anyone.'; const pa = e.w.slice(1).map(P).filter((q) => q), one = pa.length === 1 ? pa[0] : null; return (one ? (one.sex === 'f' ? 'Mom' : 'Dad') + ' pressed a check into my hand at the door. I told ' + ST.pro(one, 'him') : 'Mom and Dad pressed a check into my hand at the door. I told them') + ' no twice.'; },
    windfall: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'I keep looking at the number. It doesn’t look real.' : ''),
    brokeagain: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'I don’t know where it all went. That’s the truth.' : ''),
    spared: (e, p) => (mine(e, p) ? 'It should have been me on that line. I keep thinking it.' : ''),
    livedown: (e, p) => (mine(e, p) ? 'Somebody at the diner said my name like it meant something good. I sat in the truck a while after.' : ''),
    loandenied: (e, p) => { if (mine(e, p)) { const m = e.w.length > 1 ? P(e.w[1]) : null; return 'Wore my good shirt to the bank. Didn’t matter. ' + (m ? ST.pro(m, 'He') + '’d made up ' + ST.pro(m, 'his') + ' mind' : 'They’d made up their minds') + ' before I sat down.'; } return e.w[1] === p.id ? 'Had to turn one down at the bank today. It’s the job.' : ''; },
    boughtrent: (e, p) => (mine(e, p) ? 'Signed for another house today. Rent pays the note, and then some.' : ''),
    evicted: (e, p) => (mine(e, p) ? 'We have till Friday to be out. The kids keep asking where we’re going.' : e.w[1] === p.id ? 'Had to put the renters out. I gave them more chances than most would.' : ''),
    rundown: (e, p) => (mine(e, p) ? 'The porch step gave way under me today. I used to fix a thing like that in an afternoon.' : ''),
    heightmarks: (e, p) => (mine(e, p) ? (e.x.kept ? 'Found somebody’s children on the kitchen doorframe, in pencil. We’re leaving them.' : 'Pencil marks on the kitchen doorframe. Somebody’s kids. We painted it Saturday.') : ''),
    fishkill: () => 'You could smell the creek from the bridge. Dead fish all along the bank.',
    settled: (e, p) => (mine(e, p) ? 'Signed it. The lawyer says it’s a good number. It doesn’t feel like anything.' : ''),
    underwater: (e, p) => { if (e.w.indexOf(p.id) < 0) return ''; const we = e.w.length > 1 ? 'We' : 'I'; return 'Looked at what the house would sell for. ' + we + ' owe more than that. ' + we + ' can’t even sell it and walk away.'; },
    stayed: () => 'We talked until the sun came up. We’re staying together.',
    fair: (e, p) => (mine(e, p) ? (e.x.n > 1 ? 'Won the pie contest again. That makes ' + e.x.n + '. I don’t mean to gloat. I do a little.' : 'Won the pie contest! The ribbon is on the refrigerator.') : 'Second at the fair, behind ' + nm1(e.w[0]) + '. Again.'),
    graduated: () => 'Graduated. Everybody keeps asking what’s next.',
    hired: (e) => (e.x.mv ? (e.x.sh === 2 ? 'They put me on nights. ' : 'They put me on second shift. ') + 'More money, they say. Less sleep, I say.' : (e.x.back ? 'The mill called me back. ' : '') + 'I start as ' + e.x.role + ' on Monday.' + (e.x.sh === 2 ? ' Nights, to start.' : '') + (e.x.mo >= 4 ? ' ' + e.x.mo + ' months out of work. It’s over.' : '')),
    shifts: (e, p) => (mine(e, p) ? 'Came home at seven, and ' + nm1(e.w[1]) + ' was already gone. A note on the table again.' : nm1(e.w[0]) + '’s plate is in the oven again. I ate at the counter.'),
    backtodays: (e, p) => (mine(e, p) ? 'Back on days. I saw the sun come up from the right side for once.' : ''),
    quitcommute: (e, p) => (mine(e, p) ? 'Did the math at the kitchen table. The drive cost more than the job paid. So that’s that.' : ''),
    carpool: (e, p) => (mine(e, p) ? 'Rode in with ' + nm1(e.w[1]) + ' today. ' + ST.pro(P(e.w[1]), 'He') + ' talks the whole way, but it halves the gas.' : 'Rode in with ' + nm1(e.w[0]) + ' today. Cheaper, and the drive goes quicker with company.'),
    drovealone: (e, p) => (mine(e, p) ? 'Drove in by myself. Didn’t turn the radio on.' : ''),
    lastshift: (e, p) => { const T = ST.T, mill = T.L[e.p] && T.L[e.p].k === 'mill', q = P(e.w[0]); return mine(e, p) ? (mill ? 'They stopped the line for me. I didn’t know what to do with my hands.' : 'Last day. There was cake. I didn’t know what to do with my hands.') : e.w[1] === p.id ? 'Gave the speech for ' + nm1(e.w[0]) + ' today. Got through it, mostly.' : (mill ? 'They stopped the line for ' + nm1(e.w[0]) + '’s last shift. ' : nm1(e.w[0]) + '’s last day at work. ') + 'Hard to picture the place without ' + (q ? ST.pro(q, 'him') : 'them') + '.'; },
    passedover: (e, p) => (mine(e, p) ? (e.w.length > 1 ? 'They gave it to ' + nm1(e.w[1]) + '.' : 'They gave it to somebody else.') + ' I was there first.' : e.w[1] === p.id ? 'Got the job. ' + nm1(e.w[0]) + ' won’t look at me.' : ''),
    sideshop: (e, p) => (mine(e, p) ? 'Put the sign up by the mailbox. Had two people stop by before supper.' : ''),
    tablefight: (e, p) => (e.w[2] === p.id ? 'Two of them at my table, and they couldn’t hold it till the pie.' : e.w[0] === p.id || e.w[1] === p.id ? 'I said I wouldn’t start anything. I didn’t start it.' : ''),
    twodinners: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'Set the table for half the family. The other half ate across town.' : ''),
    emptychair: (e, p) => (e.w[0] === p.id ? 'Set one place too many out of habit. Left it.' : ''),
    firsttable: (e, p) => (e.w[0] === p.id ? (e.x && e.x.ok ? 'First Thanksgiving with the whole family. They made room for me.' : 'First Thanksgiving with the whole family. I kept quiet and passed the rolls.') : e.w[1] === p.id ? 'A new face at the table this year.' : ''),
    firstholiday: (e, p) => (e.w[0] === p.id ? 'First Thanksgiving without ' + nm1(e.w[1]) + '. I made the stuffing the way ' + ST.pro(P(e.w[1]), 'he') + ' liked it.' : ''),
    bday: (e, p) => { const x = e.x || {}; if (!mine(e, p)) return e.w.indexOf(p.id) > 0 ? (x.n >= 80 ? nm1(e.w[0]) + ' turned ' + x.n + '. Still sharp as a tack.' : 'Cake for ' + nm1(e.w[0]) + '. ' + x.n + '.') : ''; return x.forgot && x.forgot.length ? 'Turned ' + x.n + '. ' + nm1(x.forgot[0]) + ' didn’t call. I kept the phone by my chair all day.' : x.n === 16 ? 'Sixteen. The driving test is next week.' : x.n >= 80 ? 'Turned ' + x.n + '. I don’t know where it all went.' : 'Turned ' + x.n + '. ' + (x.k > 4 ? 'The house was full.' : 'A quiet one.'); },
    wedanniv: (e, p) => (e.w[0] === p.id || e.w[1] === p.id ? (e.x && e.x.n >= 50 ? (e.x.n) + ' years. People keep asking the secret. There isn’t one.' : (e.x && e.x.n) + ' years married today. ' + nm1(e.w[e.w[0] === p.id ? 1 : 0]) + ' remembered.') : ''),
    caught: (e, p) => (mine(e, p) ? (e.x.k === 'pneu' ? 'Can’t get my breath. They say it’s pneumonia.' : 'Came down with ' + ST.CGW(e.x.k) + '.' + (e.w.length > 1 ? ' Thank you, ' + nm1(e.w[1]) + '.' : '')) : e.w[1] === p.id ? 'Gave ' + ST.CGW(e.x.k) + ' to ' + nm1(e.w[0]) + '. Sorry about that.' : ''),
    toast: (e, p) => (mine(e, p) ? 'I gave the toast. I don’t want to talk about the toast.' : e.w.indexOf(p.id) > 0 ? 'The toast. I could have crawled under the table.' : ''),
    // (S17-C, D30: said at last, or never. The day itself, in their own words.)
    toldat: (e, p) => { const k = e.x.k, o = P(e.w[mine(e, p) ? 1 : 0]); if (!mine(e, p) && e.w[1] !== p.id) return ''; return mine(e, p) ? (e.x.how === 'late' ? o.fn + ' heard it at the store. I should have said it. I had every chance.' : e.x.how === 'show' ? o.fn + ' can count, it turns out.' : k === 'sorry' ? 'Said I was sorry. It took four words. It took me ' + (e.x.d < 14 ? 'days' : e.x.d < 60 ? 'weeks' : 'months') + '.' : k === 'ring' ? 'I asked. I forgot the speech. ' + ST.pro(o, 'He') + ' said yes anyway.' : 'I told ' + o.fn + ' tonight. I don’t know why I waited.') : k === 'sorry' ? o.fn + ' said sorry. I was sorry too. We did the dishes.' : k === 'ring' ? o.fn + ' asked me. I said yes before ' + ST.pro(o, 'he') + ' got to the end.' : k === 'baby' ? 'There’s going to be a baby. I keep saying it out loud.' : k === 'leave' ? o.fn + ' wants to live somewhere else. I looked at the kitchen for a long time after.' : k === 'smoke' ? o.fn + ' is smoking again. I knew. I wanted to be wrong.' : o.fn + ' told me something tonight. I keep counting the suppers we sat through.'; },
    nevertold: (e, p) => (mine(e, p) && !p.d ? 'I never told ' + nm1(e.w[1]) + '. I had it on the tip of my tongue for so long.' : ''),
    predcheck: (e, p) => (!mine(e, p) || p.d ? '' : e.x.ok ? 'They looked up what I said ' + (ST.year(e.d) === e.x.y ? 'before the vote' : 'in ' + e.x.y) + '. I was right. I may have mentioned it.' : 'Somebody remembered what I said ' + (ST.year(e.d) === e.x.y ? 'before the vote' : 'in ' + e.x.y) + '. I’d forgotten. They hadn’t.'),
    slip: (e, p) => (mine(e, p) ? 'I ' + D.SLIPW[e.x.k][0].replace('{his}', 'my') + '. I am never going to hear the end of it.' : ''),
    saying: (e, p) => (mine(e, p) ? 'They’ve made a saying out of me. I laughed. Mostly.' : ''),
    quitsmoking: (e, p) => (mine(e, p) ? ['Threw the pack in the river. ', 'Ran the whole pack under the tap. ', 'Gave the last pack to a man at the gas station. ', 'No more cigarettes. '][Math.floor(ST.hashK(ST.T.seed, p.id, e.d, 'qd') * 4)] + (e.x.n > 1 ? 'Again.' : 'That’s that.') : ''),
    smokedagain: (e, p) => (mine(e, p) ? 'Had a cigarette. Then I had another one. ' + (e.x.days > 20 ? ST.num(e.x.days) + ' days, gone.' : 'I’ll try again.') : ''),
    shutoff: (e, p) => (mine(e, p) ? 'They shut off the lights. Ate by a candle and called it camping.' : ''),
    toolate: (e, p) => (mine(e, p) ? 'I was going to go over there and say I was sorry. I kept saying next week.' : ''),
    putoff: (e, p) => (mine(e, p) ? 'It’s nothing. I’m not going to sit in a waiting room for nothing.' : ''),
    replaced: (e, p) => (mine(e, p) ? 'New ' + e.x.part + '. They had me up and walking the next day.' : ''),
    fell: (e, p) => (mine(e, p) ? 'Slipped in the kitchen. Couldn’t get up. The clock was so loud.' : ''),
    buck: (e, p) => (mine(e, p) ? 'Got my buck. ' + ((e.x && e.x.pts) || 8) + ' points. My hands didn’t stop shaking till noon.' : ''),
    firstdeer: (e, p) => (mine(e, p) ? 'Got my first deer. ' + nm1(e.x && e.x.rf != null && P(e.x.rf) ? e.x.rf : e.w[1]) + ' would have been proud.' : e.w[1] === p.id ? nm1(e.w[0]) + ' got a first deer today. I didn’t say much. Didn’t have to.' : ''),
    huntaccident: (e, p) => (mine(e, p) ? 'I keep hearing the shot.' : e.w[1] === p.id ? 'I thought it was a deer. I will never stop seeing it.' : ''),
    trip: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'A week at ' + ((e.x && e.x.to) || 'the lake') + '. Nobody said the word mill once.' : ''),
    dogbite: (e, p) => (mine(e, p) ? (e.x && e.x.n ? e.x.n : 'The dog') + ' bit ' + (P(e.w[1]) ? P(e.w[1]).fn : 'a kid') + '. I don’t know what got into ' + (e.x && e.x.sx ? ST.apro(e.x, 'him') : 'that dog') + '.' : e.w[1] === p.id ? (e.x && e.x.how === 'bike' ? 'A dog got me off my bike. I’m going the long way around from now on.' : e.x && e.x.how === 'walk' ? 'A dog bit me today, over by the park.' : 'The dog next door bit me. I’m scared to go in the yard now.') : ''),
    barking: (e, p) => (e.w[0] === p.id ? 'That dog again. I lay there and counted. Then I called.' : e.w[1] === p.id ? 'Somebody called the town about ' + e.x.n + '. They could have come to the door.' : ''),
    henskilled: (e, p) => (e.w[0] === p.id ? (e.x.sorry ? 'Paid for the hens. It doesn’t bring back a hen.' : e.x.n + ' got into the hens next door. I haven’t said anything yet.') : e.w[1] === p.id ? 'Went out for eggs this morning. Feathers everywhere.' : ''),
    claim: (e, p) => (e.w[0] === p.id ? 'Filed the papers. If they won’t say sorry, they can say it to a judge.' : e.w[1] === p.id ? 'Got a letter from the court. Over ' + (e.x && e.x.why === 'wreck' ? 'the wreck' : 'a dog') + '.' : ''),
    stayedat: (e, p) => (mine(e, p) ? (e.x.y === 'fire' ? 'Two weeks at the motel. The kids like the ice machine.' : 'Two weeks in room ' + e.x.rm + '. The ice machine runs all night.') : ''),
    inthebay: (e, p) => (mine(e, p) ? 'Still no ' + ST.truckW(e.x) + '. Walked again.' : ''),
    fenced: (e) => 'Post holes all day. ' + e.x.n + ' watched me the whole time.',
    pickedup: (e, p) => (e.w[0] === p.id ? 'Caught that stray today. A kid watched me do it. Nobody ever waves at this truck.' : 'The dog catcher got him. He looked right at me out the back window.'),
    pethome: (e) => 'Drove to Milford and came back with ' + e.x.n + '. ' + ST.apro(e.x, 'He') + ' slept the whole way.',
    tookhome: (e) => 'I can’t do it to the old ones. ' + e.x.n + ' is asleep by the stove. The form says otherwise.',
    towndog: (e, p) => { const r = e.x.nn.find((q) => q[1] === p.id); return r ? 'Saw ' + r[0] + ' outside the diner again. ' + ST.apro(e.x, 'He') + ' knows ' + ST.apro(e.x, 'his') + ' name when I say it. The others have it wrong.' : ''; },
    towndogdied: (e, p) => { const r = e.x.nn.find((q) => q[1] === p.id); return (r ? r[0] : 'The dog downtown') + ' died. I still had half a sandwich for ' + ST.apro(e.x, 'him') + ' in my pocket.'; },
    rooster: (e, p) => (e.w[1] === p.id ? 'That rooster again. Five in the morning. Every morning.' : ''),
    truckclip: (e, p) => (mine(e, p) ? 'A truck from the mill hit my bike. It didn’t even stop.' : ''),
    sidewalkfall: (e, p) => (mine(e, p) ? 'Tripped on the sidewalk out front. The town has been saying it would fix it for years.' : ''),
    recall: (e, p) => (mine(e, p) ? (e.x && e.x.out ? 'They voted me out. I’ll keep my head up in the grocery store if it kills me.' : 'The recall failed. I know who signed.') : ''),
    checked: (e, p) => (mine(e, p) ? 'Something told me to go over. I’m glad I listened.' : e.w[1] === p.id ? 'I don’t know how long I’d have been there. ' + nm1(e.w[0]) + ' came.' : ''),
    dredged: (e, p) => (e.x && e.x.q ? (mine(e, p) ? 'I read it off the clipping. Every word of it.' : e.w[1] === p.id ? 'Somebody kept the clipping. They read me my own words in front of everybody.' : '') : mine(e, p) ? 'Somebody had to say it. ' + (e.x && e.x.y) + ' happened.' : e.w[1] === p.id ? 'Brought up ' + (e.x && e.x.y) + ' in front of everybody. After all these years.' : ''),
    confided: (e, p) => (mine(e, p) ? 'Told ' + nm1(e.w[1]) + '. I had to tell somebody.' : e.w[1] === p.id ? nm1(e.w[0]) + ' told me something tonight. I won’t say a word.' : ''),
    betrayed: (e, p) => (mine(e, p) ? 'I told ' + nm1(e.w[1]) + ' one thing. One thing. Now the whole town knows.' : ''),
    denied: (e, p) => (mine(e, p) ? 'I said it wasn’t true. ' + nm1(e.w[1]) + ' believed me.' : e.w[1] === p.id ? 'I asked. ' + nm1(e.w[0]) + ' said it isn’t true, and I believe ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'him') : 'them') + '.' : ''),
    lieout: (e, p) => (e.w[1] === p.id ? 'I asked once and was told no. I believed it. I won’t make that mistake twice.' : mine(e, p) ? 'It came out. All of it. The lie is worse than the rest, ' + nm1(e.w[1]) + ' says.' : ''),
    planted: (e, p) => (e.x && e.x.ro ? '' : mine(e, p) ? 'Let them look at ' + nm1(e.w[1]) + ' for a change.' : ''),
    covered: (e, p) => (mine(e, p) ? 'Told them ' + nm1(e.w[1]) + ' was at my house. That’s what friends do.' : ''),
    dream: (e, p) => (mine(e, p) ? 'I did it. All those years, and I did it.' : ''),
    gaveup: (e, p) => (mine(e, p) ? 'Some things just aren’t going to happen. I can live with that. I think.' : ''),
    saidflu: (e, p) => (e.w[1] === p.id ? 'Told the neighbors ' + nm1(e.w[0]) + ' has the flu. God forgive me.' : mine(e, p) ? 'Heard what got told next door. The flu.' : ''),
    ultimatum: (e, p) => (e.w[1] === p.id ? 'I said it. The bottle or me. I meant every word.' : mine(e, p) ? nm1(e.w[1]) + ' said it tonight: the bottle or ' + (P(e.w[1]) ? ST.pro(P(e.w[1]), 'him') : 'them') + '.' : ''),
    sponsor: (e, p) => (mine(e, p) ? nm1(e.w[1]) + ' gave me a phone number. Said call any hour.' : e.w[1] === p.id ? 'Somebody did it for me once. My turn.' : ''),
    joinedaa: (e, p) => (mine(e, p) ? 'Sat in the back at the church tonight. Didn’t say a word. Went anyway.' : ''),
    soberyears: (e, p) => (mine(e, p) ? 'Another year. One day at a time, they say. They’re right.' : ''),
    skipped: (e, p) => (mine(e, p) ? 'Didn’t go to the funeral. I couldn’t make myself.' : ''),
    casserole: (e, p) => (mine(e, p) ? 'Left a dish on ' + nm1(e.w[1]) + '’s porch. Didn’t knock.' : e.w[1] === p.id ? (e.x && e.x.u ? nm1(e.w[0]) + ' left a casserole on the porch. I didn’t expect that.' : 'Another casserole on the porch. People are kind.') : ''),
    forbidden: (e, p) => (e.w.indexOf(p.id) >= 0 ? 'The family says no. I’m marrying ' + nm1(e.w[e.w[0] === p.id ? 1 : 0]) + ' anyway.' : ''),
    feudended: (e, p) => (e.w[1] === p.id ? 'Went to the hospital. Took a bear. Whatever it was between us, it’s done.' : ''),
    boycott: (e, p) => (mine(e, p) ? 'I won’t set foot in ' + (ST.T.L[e.p] ? ST.plName(ST.T.L[e.p]) : 'that place') + '. Not after what they did.' : ''),
    benefit: (e, p) => (mine(e, p) ? 'Half the town came to the supper. I didn’t know what to say, so I ate.' : 'Went to the supper. Put what we could in the jar.'),
    medbills: (e, p) => (mine(e, p) ? 'Sold the truck today. The bills don’t stop coming.' : ''),
    sentfor: (e, p) => (mine(e, p) ? 'Told them to send for ' + nm1(e.w[1]) + '. Before it’s too late.' : e.w[1] === p.id ? 'Word came that ' + nm1(e.w[0]) + ' is asking for me.' : ''),
    cameback: (e, p) => (e.w[1] === p.id ? (e.x && e.x.k === 'home' ? 'Came home. Sat by the bed all afternoon.' : 'Went. We talked. I’m glad I went.') : mine(e, p) ? nm1(e.w[1]) + ' came. I didn’t think ' + (P(e.w[1]) ? ST.pro(P(e.w[1]), 'he') : 'they') + ' would.' : ''),
    stayedaway: (e, p) => (e.w[1] === p.id ? (e.x && e.x.k === 'home' ? 'I should have gone home. I know that.' : 'Drove to the hospital. Couldn’t make myself go in.') : ''),
    regret: (e, p) => (mine(e, p) ? 'I never said it. Now I can’t.' : ''),
    caring: (e, p) => (e.w[1] === p.id ? 'Somebody has to look after ' + nm1(e.w[0]) + '. So it’s me.' : ''),
    soup: (e, p) => (mine(e, p) ? 'Took a dish over to ' + nm1(e.w[1]) + '’s.' : e.w[1] === p.id ? 'Didn’t have to cook tonight. ' + nm1(e.w[0]) + ' came by with supper.' : ''),
    nobodycame: (e, p) => (mine(e, p) ? 'Not one visit from ' + nm1(e.w[1]) + '. Not one.' : ''),
    backatdiner: (e, p) => (mine(e, p) ? 'Back at ' + (ST.T.L[e.p] && ST.T.L[e.p].k === 'bar' ? 'the bar' : ST.T.L[e.p] && ST.T.L[e.p].k === 'cafe' ? 'the cafe' : 'the diner') + '. They clapped. I nearly turned around and went home.' : ''),
    seen: (e, p) => (mine(e, p) ? (e.x && e.x.at === 'lover' ? 'That truck was behind ' + (e.x.ln ? 'the ' + e.x.ln + ' place' : 'that house') + ' again. I know what I saw.' : e.x && e.x.at === 'motel' ? 'That truck was behind the motel again. I know what I saw.' : 'Saw ' + nm1(e.w[1]) + ' again today. I won’t say anything. Not yet.') : ''),
    witness: (e, p) => (mine(e, p) ? 'Told the police what I saw. ' + (e.x && e.x.t ? 'I’m sure of it.' : 'Pretty sure, anyway.') : e.w[1] === p.id ? 'The police came by. Somebody says they saw me. I don’t know what to say.' : ''),
    alibi: (e, p) => (mine(e, p) ? 'They asked where I was that night. Good thing I wasn’t alone.' : ''),
    pressed: (e, p) => (e.w[1] === p.id ? nm1(e.w[0]) + ' came to see me again. I did what ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'he') : 'they') + ' wanted. I can’t look at myself.' : mine(e, p) ? nm1(e.w[1]) + ' knows what’s good for ' + (P(e.w[1]) ? ST.pro(P(e.w[1]), 'him') : 'them') + '.' : ''),
    letoff: (e, p) => (mine(e, p) ? 'Got pulled over. Got a ride home instead. Won’t happen again.' : e.w[1] === p.id ? 'Drove ' + nm1(e.w[0]) + ' home tonight. Didn’t write it up.' : ''),
    misheard: (e, p) => (mine(e, p) ? 'Caught a word or two between ' + nm1(e.w[1]) + ' and ' + nm1(e.w[2]) + '. It doesn’t take much to fill in the rest.' : ''),
    changedmind: (e, p) => (mine(e, p) ? 'Talked to ' + nm1(e.w[1]) + ' about ' + ST.issueW(e.x) + '. ' + (Math.abs(e.x.b) < Math.abs(e.x.a) ? 'I’m not so sure now.' : e.x.b > 0 ? 'I’m for it.' : 'I’m against it.') : ''),
    hedge: (e, p) => (mine(e, p) ? 'The hedge went in today. Let them look at that.' : ''),
    tagdropped: (e, p) => (mine(e, p) ? 'Somebody called me by my name today. Just my name.' : ''),
    newchar: (e, p) => (mine(e, p) ? 'Somebody said I was getting to be the new ' + (e.x && e.x.was != null && P(e.x.was) ? nm1(e.x.was) : (ST.CHARW[e.x && e.x.k] || 'character').replace(/^the /, '')) + '. I laughed. Then I thought about it.' : ''),
    spoke: (e, p) => (mine(e, p) ? 'Said my piece at the town hall. Somebody has to.' : ''),
    lastofkind: (e, p) => (mine(e, p) ? '' : 'Went to see them off. Everybody did.'),
    spotted: (e, p) => (mine(e, p) ? 'Saw a glow out the window at three in the morning. Called it in and ran over with a hose.' : 'They say ' + nm1(e.w[0]) + ' saw the fire first. We owe ' + (P(e.w[0]) ? ST.pro(P(e.w[0]), 'him') : 'them') + ' everything.')
  });
  // A small moment told by someone in it: "{0} brought {1} a pie" becomes "Shelby brought me a pie" in the diary of {1}.
  const VERB1 = { is: 'am', has: 'have', was: 'was', seems: 'seem', does: 'do', turns: 'turn', 'doesn’t': 'don’t', 'isn’t': 'am not', 'hasn’t': 'haven’t' };
  ST.firstPerson = (e, p) => {
    const i = e.w.indexOf(p.id), other = (j) => (P(e.w[+j]) ? P(e.w[+j]).fn : 'someone');
    let t = ST.momT(e).replace(/\{0h\} (said fine|had no idea)/g, '{0E} $1');
    if (i < 0) return ST.text(e);
    if (i > 0 && /never say it out loud/.test(t)) return null;
    const me = '\\{' + i + 'f?\\}';
    // "{0} and {1} went fishing" -> "Rob and I went fishing"
    t = t.replace(new RegExp('^\\{(\\d)f?\\} and \\{(\\d)f?\\}'), (m, x, y) => (+x === i ? other(y) + ' and I' : +y === i ? other(x) + ' and I' : m));
    t = t.replace(new RegExp(me + '’s', 'g'), 'my');
    t = t.replace(new RegExp('\\{' + i + 'h\\}', 'g'), 'my').replace(new RegExp('\\{' + i + 'm\\}', 'g'), 'me').replace(new RegExp('\\{' + i + '[eE]\\} (\\S+)', 'g'), (m, v) => 'I ' + (VERB1[v] || v)).replace(/\{(\d)([hmeE])\}/g, (m, j, f) => ST.pro(P(e.w[+j]), ST.HISW[f]));
    // as the one doing it (at the start, or after "but", "until", "and" or a full stop): "I", and the verb to match
    t = t.replace(new RegExp('(^|\\. |\\bbut |\\buntil |\\band )' + me + ' (\\S+)', 'g'), (m, pre, v) => pre + 'I ' + (VERB1[v] || v));
    t = t.replace(new RegExp(me, 'g'), 'me');
    t = t.replace(/\{(\d)f?\}/g, (m, j) => other(j));
    if (e.w.length === 1 || /^I /.test(t)) t = t.replace(/\b(him|her)self\b/g, 'myself').replace(/\b(his|her) own\b/g, 'my own').replace(/\blet (him|her)\./, 'let me.');
    t = t.replace(/\bI have kept (his|her) word/, 'I have kept my word');
    t = t.replace(/ and I (.*) between them\./, ' and I $1 between us.');
    if (/^I /.test(t)) t = t.replace(/ and (now )?has /, ' and $1have ').replace(/ and is /, ' and am ');
    // A moment's money was written in its year's dollars when it happened (sim3.js); marked as ST.text marks it.
    return 'Today: ' + t.replace(/^My\b/, 'my').replace(/\$\d[\d,.]*/g, (m) => (ST.MARK ? '⟦$⟧' : '') + m);
  };
  const DAFT = { rob: ['Checked the lock twice, then sat in the truck and wondered about it.', 'A man came in at closing with his hood up. It was raining. That’s all it was.'], ret: ['Woke at five. Nowhere to be.', 'Up before the sun out of habit. The body doesn’t know I quit.', 'Fixed the screen door. Then I didn’t know what to do with the afternoon.'],
    wed: ['Still not used to the ring.', 'Two toothbrushes in the cup now.', 'We ate supper on the good plates for no reason at all.'],
    baby: ['Up three times last night. Wouldn’t trade it.', 'The baby smiled at me. I swear it was a smile.', 'Fell asleep sitting up. Again.'],
    job: ['Somewhere to be in the morning again. I’d forgotten how that feels.', 'First paycheck in a long time. Bought the good coffee.'],
    laid: ['Looked at the want ads again. Nothing.', 'Up at six for no reason.'],
    div: ['The house is quiet now. Too quiet.', 'Cooked for two again out of habit.'],
    rel: ['People look at me different now. I can feel it.', 'Slept in my own bed. Couldn’t get used to the quiet.'],
    back: ['Drove down Main St like I never left.', 'Everybody keeps asking how long I’m staying.'],
    kid: ['Living under my own kid’s roof. Strange way round.', 'They gave me the room with the good window.'] };
  const vary0 = (list, p, s) => list[Math.floor(ST.hash(p.id, s, 73) * list.length)];
  const WDD = {
    moon: ['Stayed up to watch a man walk on the moon. Went out after and looked at it. It looked the same.', 'They walked on the moon tonight. I kept thinking about how quiet it must be.', 'Watched the moon landing. Nobody in the room said anything for a long time.'],
    nixon: ['The president resigned tonight. We turned the set off after and sat there.', 'Watched the president resign. I’ll remember the chair I was in.'],
    shuttle: ['The shuttle came apart this morning, with all of them on it. They showed it over and over.', 'Everybody saw it. Then everybody went back to work, and nobody worked.'],
    towers: ['I don’t know what to write. The towers are gone. All those people.', 'Watched it all day. Called everybody I love, just to hear them.', 'There isn’t a plane in the sky. You don’t notice the sound until it stops.'],
    lockdown: ['They called it an emergency tonight. Counted the cans in the pantry. I don’t know what I’m counting for.', 'It’s here, or it will be. Washed my hands until they cracked.']
  };
  const OLDWD = {
    hi: ['Everybody’s fanning themselves. Nothing like the summer of {y}.', 'Hot. Not {y} hot.'], lo: ['They say it’s cold. They weren’t here in {y}.', 'Cold enough. Nothing like the winter of {y}.'],
    snow: ['Good snow. Nothing like the winter of {y}.', 'They closed the school for this. In {y} we dug tunnels.'], wetrun: ['Rain again. It was worse in {y}.', 'Still raining. I keep thinking of {y}.'], dry: ['Dust on everything. It was like this in {y}.', 'No rain. We got through {y}, and we’ll get through this.']
  };
  ST.diary = (p, day, now) => {
    const T = ST.T, out = [], c = ST.ymd(day), wx = day === T.day ? T.wx : null, n = p.n, h = HH(p);
    const hour = day === now.day ? now.hour : 23, t = { day: day, hour: hour };
    const evs = T.E.filter((e) => e.d === day && e.w.indexOf(p.id) >= 0 && ST.visible(e, t)).sort((a, b) => a.h - b.h);
    evs.forEach((e) => {
      const o = e.w.length > 1 ? P(e.w[0] === p.id ? e.w[1] : e.w[0]) : null;
      if (e.k === 'moment') { const t1 = p.d && p.d < e.d ? null : ST.firstPerson(e, p); if (t1) out.push({ t: t1 }); return; }
      const f = FP[e.k], s = f ? f(e, p, o) : null;
      if (s) out.push({ t: s }); else if (s == null && e.m >= 2) out.push({ t: ST.text(e) });
    });
    // A day the whole country stopped (S10-A, R70), by those old enough to write it down; and someone old who remembers
    // worse weather than today's (R71).
    { const wd = ST.worldOn(day), a0 = (day - p.b) / 365.25;
      if (wd && a0 >= 9 && here(p) && hour >= wd.h && WDD[wd.x.k]) out.push({ t: vary0(WDD[wd.x.k], p, wd.i) });
      const ow = !wd && a0 > 60 ? ST.oldWx(p, day) : null; if (ow && ST.hash(p.id, day, 71) < 0.7) out.push({ t: vary0(OLDWD[ow.k], p, day).replace('{y}', '’' + String(ow.y).slice(2)) }); }
    // who they ran into
    const seen = {}; let met = null;
    for (let hr = 7; hr <= Math.min(hour, 21) && !met; hr += 2) { const w = ST.whereIs(p, day, hr); if (w.pl < 0 || w.act === 'at home' || w.act === 'asleep' || seen[w.pl]) continue; seen[w.pl] = 1; const k = Object.keys(p.r).find((id) => { const q = P(+id); return here(q) && Math.abs(p.r[id][0]) > 30 && ST.whereIs(q, day, hr).pl === w.pl && ST.hash(p.id, +id, day) < 0.6; }); if (k) met = [P(+k), p.r[k], T.L[w.pl]]; }
    // The lines turn over a day at a time, so the same thing is not written twice in one week.
    const vary = (list, salt) => list[(Math.floor(ST.hash(p.id, salt, 5) * list.length) + day) % list.length];
    if (met) out.push({ t: met[1][4] ? met[0].fn + ' ' + met[0].ln + ' was at ' + ST.plName(met[2]) + '. ' + vary(['I left.', 'We didn’t look at each other.', 'I stayed anyway. I was there first.', 'I turned around and went home.', 'Ruined the whole afternoon.', 'I made sure I was the one who stayed.', 'Neither of us said a word.'], 21)
      : met[1][0] > 0 ? vary(['Saw ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.', 'Ran into ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.', met[0].fn + ' was at ' + ST.plName(met[2]) + '.', 'Sat with ' + met[0].fn + ' a while at ' + ST.plName(met[2]) + '.', 'Bumped into ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.', met[0].fn + ' waved me over at ' + ST.plName(met[2]) + '.', 'Stopped to talk with ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.'], 22) + ' ' + (met[1][0] > 60 ? vary(['Best part of the day.', 'We talked longer than I meant to.', 'I don’t know what I’d do without ' + him(met[0]) + '.', 'Laughed until my side hurt.', 'Made my whole week.', 'Some people just make things easier.', 'Came home in a better mood than I left.'], 23) : vary(['Good to see ' + him(met[0]) + '.', 'We caught up.', 'Nothing new, but it was nice.', 'Talked about nothing much.', 'Said we should get together. We always say that.', 'Talked about the weather, mostly.', 'Heard all the news I’d missed.'], 23))
      : met[0].fn + ' was at ' + ST.plName(met[2]) + '. ' + vary([met[2].k === 'church' ? 'I kept my eyes on the hymnal.' : /diner|cafe|bar/.test(met[2].k) ? 'I kept my eyes on my plate.' : 'I kept my eyes down.', 'I nodded. That was all.', 'I have nothing to say to ' + him(met[0]) + '.', 'I made it quick.', 'We were polite. Barely.', 'I pretended not to see ' + him(met[0]) + '.', 'Some people you just don’t warm to.'], 24) });
    // The weeks after a big change (S4-C, R17) come first: "Woke at five. Nowhere to be."
    const af = ST.aftOf ? ST.aftOf(p, day) : '';
    if (af && DAFT[af] && ST.hash(p.id, day, 47) < 0.5) out.push({ t: vary(af === 'laid' && p.last && p.last.pl === T.millId ? ['Drove past the mill gate this morning. Didn’t stop.', 'Up at six for no reason. The truck didn’t need warming up.'] : DAFT[af], 48) });
    // the ordinary middle of the day
    const a = ST.age(p, day), dow = c.dow, hbs = Object.keys(p.hb || {});
    const term = c.m !== 5 && c.m !== 6 && c.m !== 7 && !(ST.schoolOff && ST.schoolOff(day, c));
    // A day off for the holiday (S5-A): nobody writes "Long day at work" on a day the place was shut.
    const jk = p.job && T.L[p.job.pl] ? T.L[p.job.pl].k : '', hd = ST.hol ? ST.hol(day, c) : null, worked = !!jk && !(hd && !ST.holWork(jk, hd, 11)) && !(jk === 'school' && ST.schoolOff && ST.schoolOff(day, c)) && !(jk === 'mill' && ST.shutWk && ST.shutWk(day, c));
    if (p.job && worked && dow >= 1 && dow <= 5 && hour >= 16 && ST.hash(p.id, day, 31) < 0.3) out.push({ t: vary(['Long day at work.', 'Work was work.', 'Slow day at ' + ST.plName(T.L[p.job.pl]) + '. Watched the clock.', 'Busy at ' + ST.plName(T.L[p.job.pl]) + '. Didn’t sit down once.', n[3] < 35 ? 'I don’t know how much longer I can do this job.' : 'Good day at work. I’m good at this.', 'Somebody said thank you at work today. It stayed with me.', 'Ate lunch standing up again.'], 32) });
    else if (p.st === 'student' && a >= 10 && dow >= 1 && dow <= 5 && term && hour >= 15 && ST.hash(p.id, day, 31) < 0.3) out.push({ t: vary(['School was boring.', 'Test today. I think I did okay.', 'Got called on and didn’t know the answer.', X.subject(p) + ' was the only good part of today.', p.ch && p.ch.bully >= 0 && P(p.ch.bully) ? P(p.ch.bully).fn + ' wouldn’t leave me alone again.' : 'Ate lunch with the usual table.', 'So much homework.', 'The bus was late again.'], 32) });
    if (hbs.length && hour >= 21 && ST.hash(p.id, day, 33) < 0.22) { const k = vary(hbs, 34); out.push({ t: vary(['Lost the whole evening to ' + D.HOBBY[k].toLowerCase() + '. No regrets.', D.HOBBY[k] + ' tonight. ' + (p.hb[k] > 60 ? 'I’m getting good.' : 'Still not much good at it.'), 'Got an hour of ' + D.HOBBY[k].toLowerCase() + ' in before bed.', 'Wanted to get to the ' + D.HOBBY[k].toLowerCase() + ' all day. Finally did.', D.HOBBY[k] + ' after supper. Kept my mind off things.', 'Stayed up too late with the ' + D.HOBBY[k].toLowerCase() + '.', 'A little ' + D.HOBBY[k].toLowerCase() + ' before bed. Best hour of the day.'], 35) }); }
    const gs = (p.g || []).map((i) => T.G[i]).filter((g) => g && !g.gone && X.meets(g, c));
    if (gs.length && hour >= (D.GROUPS[gs[0].k].hr || 19) + 2) { const gh = D.GROUPS[gs[0].k].hr || 19, when = gh >= 17 ? ' tonight' : gh >= 12 ? ' this afternoon' : ' this morning'; const gn = D.GROUPS[gs[0].k].n, GN = gn.replace(/^./, (x) => x.toUpperCase()); if (ST.hash(p.id, day, 35) < 0.6) out.push({ t: vary([GN + when + '. Everybody was there.', GN + when + '. I needed that.', 'Went to ' + gn + '. Same faces. I like that.', GN + when + '. Mostly talk, which is the point.', 'Almost skipped ' + gn + '. Glad I didn’t.', GN + when + '. Somebody brought something good to eat.', GN + when + '. Same as ever.'], 36) }); }
    const bad = (T.D || []).find((d) => d.a === p.id && !d.paid && d.hs == null && P(d.b) && !P(d.b).d);
    if (bad && ST.hash(p.id, day, 37) < 0.12) out.push({ t: P(bad.b).fn + ' still hasn’t paid me back. ' + vary(['I haven’t said anything.', 'I’m not going to ask again.', 'I should never have lent it.', 'Saw ' + him(P(bad.b)) + ' buying something new, though.', 'I’ll bring it up next time. Maybe.', 'It’s not the money. It’s the principle.', 'I’m starting to think I won’t see it again.'], 38) });
    const owe = (T.D || []).find((d) => d.b === p.id && !d.paid && !d.bad && d.hs == null && P(d.a) && !P(d.a).d);
    if (owe && ST.hash(p.id, day, 39) < 0.12) out.push({ t: 'I still owe ' + P(owe.a).fn + '. ' + vary(['I think about it every day.', 'Next month. I keep saying next month.', 'Crossed the street so I wouldn’t have to see ' + him(P(owe.a)) + '.', 'Put a little aside for it. Not enough.', 'I hate owing anybody.', 'I’ll make it right. I will.', 'Nobody else knows. I’d like to keep it that way.'], 40) });
    const feud = Object.keys(p.r).find((id) => p.r[id][4] && P(+id) && !P(+id).d);
    if (feud && ST.hash(p.id, day, 41) < 0.1) out.push({ t: vary(['Thought about ' + P(+feud).fn + ' today. Still angry.', 'I’m not the one who should apologize to ' + P(+feud).fn + '.', 'Somebody mentioned ' + P(+feud).fn + '. I changed the subject.', 'Drove the long way so I wouldn’t pass ' + P(+feud).fn + '’s place.', 'Still can’t believe what ' + P(+feud).fn + ' did.', 'People keep telling me to let it go with ' + P(+feud).fn + '. Not yet.', 'Heard ' + P(+feud).fn + ' was talking about me again.'], 42) });
    const kidAway = p.kids.map(P).find((k) => k && k.aw && !k.d);
    if (kidAway && ST.hash(p.id, day, 43) < 0.1) out.push({ t: vary([kidAway.fn + ' hasn’t called in a while.', 'Wonder what ' + kidAway.fn + ' is doing tonight.', 'Wrote to ' + kidAway.fn + '. Didn’t mail it yet.', 'Found an old drawing of ' + kidAway.fn + '’s in a drawer.', 'Called ' + kidAway.fn + '. Got no answer.', 'Set a place for ' + kidAway.fn + ' at supper without thinking.', 'Hope ' + kidAway.fn + ' is eating right.'], 44) });
    const pg = h && h.pg && h.pg.length ? h.pg[h.pg.length - 1] : null;
    if (pg && pg.by === p.id && c.y - pg.y1 <= 2 && ST.hash(p.id, day, 61) < 0.06) out.push({ t: vary(['Thought about ' + pg.n + ' today.', 'Still look for ' + pg.n + ' at the door.', 'Found one of ' + pg.n + '’s old toys under the couch. Kept it.'], 62) });
    // the town's week: the fair, an election, the Milford game
    const tw = ST.townSoon(day).filter((x) => x.n >= 1)[0];
    if (tw && a >= 12 && ST.hash(p.id, day, 63) < 0.3) {
      const W = ST.whenWord(tw.n, tw.d), r = T.council.race, runs = r && r.m.indexOf(p.id) >= 0;
      const t2 = tw.k === 'fair' ? ((p.hb && p.hb.bake > 40) || T.fair[p.id] ? 'Fair’s ' + W + '. Made the crust three times. The third one was the one.' : 'Everybody’s talking about the fair.')
        : tw.k === 'election' ? (runs ? 'Election ' + W + '. I can’t sleep.' : 'Election ' + W + '. I know who I’m voting for. I’m not saying.')
        : tw.k === 'milford' ? T.N.name + ' ' + W + '. The whole town will be there.' + (p.st === 'student' && p.sex === 'm' && a >= 14.4 ? ' Coach made us run till we threw up.' : '')
        : tw.k === 'grad' && p.st === 'student' && a >= 17.3 ? 'Graduation ' + W + '. I keep trying on the gown.' : tw.k === 'parade' ? 'Put the chairs out for the parade early. Same spot as always.' : '';
      if (t2) out.push({ t: t2 });
    }
    { const pt = h && ST.hash(p.id, day, 45) < 0.1 ? ST.petsOf(h).filter((x) => x.k !== 'horse')[0] : null; if (pt) out.push({ t: vary([hour >= 20 ? pt.n + ' slept on my feet all evening.' : pt.n + ' followed me from room to room.', pt.k === 'dog' ? 'Walked ' + pt.n + ' twice today.' : pt.n + ' sat in the window all day.', pt.n + ' got into the trash again.', pt.bd[1] > 25 ? pt.n + ' is getting gray around the face.' : pt.n + ' knocked over the lamp. Nobody saw a thing.', 'Gave ' + pt.n + ' the end of my sandwich.', pt.k === 'dog' ? pt.n + ' barked at nothing half the night.' : pt.n + ' ran around at nothing half the night.', pt.n + ' was waiting at the door when I got home.'], 46) }); }
    // what they believe, right or wrong: written down the day it is on their mind
    const kns = ST.knows(p).filter((k) => !k.own), kn = kns.length && ST.hash(p.id, day, 47) < 0.2 ? kns[Math.floor(ST.hash(p.id, day, 48) * kns.length)] : null;
    // I26: how they take it depends on who it is about. Their own child or husband or wife: they will not believe it.
    // Someone they can't stand: they always thought so. Anyone else: one of the usual ways.
    if (kn) {
      const react = ST.rumorReact(p, kn.r, kn.ver, day);
      out.push({ t: vary(['They say ', 'I heard ', 'People are saying ', 'Word is ', 'Somebody told me ', 'It’s all over town that ', 'Heard at the store that '], 49) + ST.rumorText(kn.r, kn.ver).replace(/^The /, 'the ') + '. ' + react, wrong: kn.wrong ? 1 : 0 });
    }
    // What they tell themselves (S6-C, R18): a line from the story they tell about their own life. On a day the record
    // says otherwise it is marked (self, ev: the record), and the diary page shows Not how it was.
    { const sv = ST.selfView(p, day); if (sv) out.push(sv); }
    // The day someone they still grieve died, a year or more ago (S2-B, R11).
    if (p.gl && !p.d) { const k = ST.doyKey(day), g = p.gl.find((x) => day - x[2] >= 300 && ST.doyKey(x[2]) === k && P(x[0])); if (g && !(c.m === 1 && c.d === 29)) { const o = P(g[0]), n = Math.round((day - g[2]) / 365.25), rel = ST.relLabel(p, o).replace(/^Late /, '').toLowerCase(); out.push({ t: (n > 1 ? n + ' years' : 'A year') + ' today since ' + (/^(mother|father|husband|wife|son|daughter|brother|sister)$/.test(rel) ? (rel === 'mother' ? 'Mom' : rel === 'father' ? 'Dad' : 'my ' + rel + ' ' + o.fn) : o.fn) + ' died. ' + vary(['I went up to the grave after work.', 'I still pick up the phone to call.', 'Nobody else remembered. That’s all right.', 'I kept busy. It didn’t help.', 'Took flowers up to the cemetery.'], 71) }); } }
    // how the day sat
    const s = ST.hash(p.id, day, 9);
    let end = '';
    if (p.grief > 60) end = vary(['The house is too quiet.', 'Set out two cups again without thinking.', 'People mean well. I wish they’d stop asking how I am.', 'Couldn’t face the store. Ate crackers.', 'I talked out loud to nobody today.', 'Some days are easier. This wasn’t one.', 'Went through a drawer of old things. Shouldn’t have.'], 51);
    else if (p.low) end = hour >= 12 ? vary(['Didn’t get out of bed until noon. Told everyone I was fine.', 'Didn’t answer the phone.', 'Let the dishes sit another day.', 'I keep saying I’ll feel better tomorrow.', 'Everything takes so long.', 'Sat in the kitchen with the lights off.', 'Told them I had a cold.'], 52) : 'Can’t get myself out of bed.';
    else if (X.hasCond(p, 'mem') && s < 0.6) end = vary(['I wrote this down so I’d remember it. I can’t think what it was.', 'Lost the keys. They were in my hand.', 'Somebody said I already told them that.', 'Couldn’t think of the word for spoon.', 'I keep a list now. Lost the list.', 'Went to the store and came home with nothing on the list.', 'Called somebody by the wrong name. They were kind about it.'], 53);
    else if (n[1] < 25) end = vary(['Counted the money again. It doesn’t change.', 'Didn’t open the mail.', 'Put back the good coffee at the store.', 'Made it to the end of the week. Barely.', 'Worked it out on paper three ways. Same answer.', 'Skipped lunch to save a little.', 'Another bill came. Put it with the others.'], 54);
    else if (n[0] < 30 || (ST.tired(p) && s < 0.5)) end = vary(['Didn’t sleep. Again.', 'Up at three, staring at the ceiling.', 'Tired all day. Tired now.', 'Dozed off in the chair at supper.', 'So tired I could cry.', 'Lay awake listening to the house.', 'Three cups of coffee and still yawning.'], 55);
    else if (n[2] < 22) end = vary(['Nobody called today.', 'Talked to the cashier longer than she wanted.', 'Ate supper with the TV on so it wasn’t so quiet.', 'Waved at the mailman. That was it.', 'Thought about calling somebody. Didn’t.', 'Went to the store just to be around people.', 'Talked to the radio more than to anyone today.'], 56);
    else if (p.preg && p.preg.due - day < 140) end = vary([hour >= 19 ? 'The baby kicked all through supper.' : 'The baby is kicking already this morning.', 'Can’t see my feet anymore.', 'Painted the little room yellow. Safe color.', 'Everybody wants to touch my belly. I let them.', 'Ate pickles standing up at the counter.', 'Couldn’t get comfortable all day.', 'Folded the little clothes again.'], 58);
    else if (p.preg && !p.preg.told) end = vary(['Sick again this morning. Nobody knows yet.', 'Almost said something at supper. Didn’t.', 'Tired all the time. I think I know why.', 'Keeping it to ourselves a while longer.', 'Couldn’t stand the smell of coffee this morning.', 'Caught myself smiling for no reason.', 'Counted the months on the calendar again.'], 59);
    else if (!out.length && hour < 18) end = hour < 10 ? 'Early yet.' : 'Nothing much so far today.';
    else if (!out.length) end = wx && wx.k === 'snow' ? 'Quiet. Snowed all day.' : vary(['Nothing happened today. I’m not complaining.', 'Same as yesterday.', 'A good day. I should write those down too.', 'Quiet. I like quiet.', 'Nothing to write. That’s fine.', 'Ordinary day. Ordinary is good.', 'Can’t think of a thing to put down.'], 57);
    if (end) out.push({ t: end });
    return out;
  };
  // A line for what weighs on them, including the new things that can.
  const oldQuote = ST.quote;
  // (S16-B, D4) Rain or a storm tomorrow, already decided; for a day gone by, only while the weather log still has the next.
  ST.rainSoon = (day) => { const c = ST.wxOn(day + 1); return c === 'r' || c === 't'; };
  // The old injury that aches before rain: 'My knee', 'My back', or ''.
  ST.weatherAche = (p) => { if (ST.age(p, ST.T.day) < 35) return ''; const L = p.inj || [], x = L.find((q) => (q[0] === 'knee' || q[0] === 'hip' || q[0] === 'back') && q[3] < 4 && ST.T.day - q[1] > 1826); return x ? 'My ' + x[0] : X.hasCond(p, 'knees') ? 'My knee' : ''; };
  const QAFT = { rob: ['I don’t like the last ten minutes before closing.', 'I look up every time that door opens.'], ret: ['I don’t know how I ever had time to work.', 'Still wake up at five. The body doesn’t know I quit.'], wed: ['Still getting used to the ring.', 'Married. Can you believe it?'],
    baby: ['Ask me anything except how I slept.', 'Have you seen the baby? Here, I have a picture.'], laid: ['Something will turn up. It has to.', 'I’ll find something. I always have.'],
    job: ['Somewhere to be in the morning again.', 'It’s good to be working.'], div: ['I’m doing fine. Really.', 'One day at a time.'],
    rel: ['I paid for it. I’d like to be done paying.', 'I’m keeping my head down.'], back: ['Same old town. I missed it.', 'It’s good to be home.'], kid: ['It’s their house now. I try to remember that.', 'A full house again. I like a full house.'] };
  const QREG = { leave: ['I almost went to Nashville once. Had the bus fare and everything.', 'I was going to see the ocean. Then there was always next year.'], shop: ['I had the name picked out for the shop. Still do.', 'There was an empty storefront on Main St once. I walked past it every day.'],
    seat: ['I’d have done a better job than that council. Nobody asked me.'], foreman: ['They gave foreman to somebody else. Twice.'], farm: ['I always wanted a few acres. Never had the money at the right time.'], family: ['I wanted a houseful. It didn’t work out that way.'] };
  ST.quote = (p) => {
    const m = p.hc ? p.hc.find((c) => c[0] === 'mem') : null;
    if (m && m[2] >= 2 && p.wid != null && P(p.wid)) return 'Is ' + P(p.wid).fn + ' home yet? ' + ST.pro(P(p.wid), 'He') + ' said ' + ST.pro(P(p.wid), 'he') + '’d be home by now.';
    if (p.low && ST.hash(p.id, ST.T.day >> 3, 4) < 0.7) return 'I’m fine. I’m just tired.';
    // Only once she has told people, and "any day now" only in the last weeks.
    if (p.preg && p.preg.told && ST.hash(p.id, ST.T.day >> 3, 5) < 0.6) return p.preg.due - ST.T.day < 21 ? 'Any day now. Everybody keeps telling me how to do it.' : 'Due in ' + MONTHS[ST.ymd(p.preg.due).m] + '. Everybody has advice. Everybody.';
    // Down with something (S16-B); and an old knee, back or hip that knows it will rain tomorrow, and is always right.
    if (p.cg !== null && p.cg[3] === 1 && ST.hash(p.id, ST.T.day >> 1, 15) < 0.7) return p.cg[0] === 'cold' ? 'Don’t come too close. I’ve got a cold.' : p.cg[0] === 'flu' || p.cg[0] === 'pneu' ? 'I ache all over. Even my hair hurts.' : 'It itches and Mom says don’t scratch.';
    { const ac = ST.weatherAche(p); if (ac && ST.rainSoon(ST.T.day) && ST.hash(p.id, ST.T.day, 16) < 0.5) return ac + ' says rain.'; }
    if (p.why && p.why.guilt != null && ST.T.ei[p.why.guilt] && ST.hash(p.id, ST.T.day >> 3, 6) < 0.5) return 'I don’t sleep much. Don’t ask me why.';
    // A dream given up, said out loud only past 60 (S7-A, R14).
    const rg = p.rg && p.rg.length && ST.age(p, ST.T.day) >= 60 ? p.rg[p.rg.length - 1][0] : '', qr = rg && QREG[rg];
    if (qr && ST.hash(p.id, ST.T.day >> 3, 9) < 0.3) return qr[Math.floor(ST.hash(p.id, ST.T.day >> 3, 10) * qr.length)];
    // The weeks after a big change (S4-C, R17).
    const af = ST.aftOf ? ST.aftOf(p, ST.T.day) : '', qa = af && QAFT[af];
    if (qa && ST.hash(p.id, ST.T.day >> 3, 7) < 0.5) return qa[Math.floor(ST.hash(p.id, ST.T.day >> 3, 8) * qa.length)];
    return oldQuote(p);
  };
  // ======== Seeing more of what the town already knows (stage 4). Words only: nothing here rolls the dice or changes the town. ========
  const PLAIN = ST.PLAIN;
  const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const nw = (n) => (n < NUMW.length ? NUMW[n] : String(n));
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const fullAt = (p, ei) => p.fn + ' ' + (ei != null ? ST.lnAt(p, ei) : p.ln);

  // ---- what is already decided: weddings set, trials called, funerals, people due home, babies due, the town's calendar.
  ST.comingUp = (now, days) => {
    const T = ST.T, F = PLAIN, out = [], end = now.day + days;
    const add = (d, h, t, o) => { if (d < now.day || d > end || (d === now.day && h < now.hour)) return; out.push(Object.assign({ d: d, h: h, t: t, cat: 'town' }, o || {})); };
    const ok = (id) => id != null && id >= 0 && P(id);
    // The last time a yearly thing happened, so its row opens that.
    const last = (k, f) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === k && ST.visible(e, now) && (!f || f(e))) return e.i; } return undefined; };
    (T.todo || []).forEach((t) => {
      // A to-do for a day has already been done by the time that day starts.
      if (t.d <= now.day) return;
      // Nor give away what the clock hasn't reached: a funeral for a death later today, a wedding not yet announced.
      if (t.ev > 0 && T.ei[t.ev] && !ST.visible(T.ei[t.ev], now)) return;
      const p = ok(t.p) ? P(t.p) : null, sec = t.ev > 0 && T.ei[t.ev] && ST.isSecret(T.ei[t.ev]);
      if (t.k === 'wedding' && ok(t.a) && ok(t.b) && here(P(t.a)) && here(P(t.b)) && P(t.a).dt === t.b) { const hallW = t.hall != null ? !!t.hall : (P(t.a).t[D.TR.faith] <= 45 && P(t.b).t[D.TR.faith] <= 45) || P(t.a).ex.length > 0 || P(t.b).ex.length > 0; add(t.d, t.hr != null ? t.hr : hallW ? 11 : [11, 13, 14, 16][Math.floor(ST.hash(t.a, t.b, t.d) * 4)], F.p(t.a) + ' and ' + F.p(t.b) + ' get married' + (hallW ? ' at the town hall.' : ' at ' + ST.wedChurch(P(t.a), P(t.b)).n + '.'), { ev: t.ev, cat: 'love' }); }
      else if (t.k === 'funeral' && p) add(t.d, t.hr != null ? t.hr : 11, 'The funeral for ' + F.p(p.id) + (ST.funeralLot(p) ? ' at ' + ST.funeralLot(p).n + '.' : ' at Hillside Cemetery.'), { ev: t.ev, cat: 'loss' });
      else if (t.k === 'release' && p && p.jail && !p.d) add(t.d, 10, F.p(p.id) + ' is due home from the county jail.', { ev: t.ev, p: p.id });
      else if (t.k === 'jail' && p && here(p)) add(t.d, 9, F.p(p.id) + ' goes to the county jail' + (t.mo && t.mo < 200 ? ' for ' + (t.mo >= 24 && t.mo % 12 === 0 ? nw(t.mo / 12) + ' years' : nw(t.mo) + ' months') : '') + '.', { ev: t.ev, cat: 'trouble', sec: sec });
      else if (t.k === 'trial' && T.cases && T.cases[t.cs] && ok(T.cases[t.cs].def)) { const c = T.cases[t.cs]; add(t.d, 9, 'The ' + CASE[c.k] + ' trial: ' + F.p(c.def) + ' goes before a jury.', { cs: c.i, cat: 'trouble' }); }
      else if (t.k === 'back' && p && p.aw && !p.d && (t.why === 'college' || t.why === 'enlisted')) add(t.d, 12, F.p(p.id) + (t.why === 'college' ? ' finishes college' : ' is done with the service') + ', and may come home.', { p: p.id });
      else if (t.k === 'fundraiser') { const hs = (t.hh || []).map((i) => T.H[i]).filter((h) => h && !h.gone && h.m.length); add(t.d, 18, 'A fundraiser' + (hs.length ? ' for the ' + list(hs.slice(0, 3).map((h) => ST.hhName(h))) + (hs.length > 1 ? ' families' : ' family') : '') + ' at the church hall.', { ev: t.ev, cat: 'family' }); }
      else if (t.k === 'dollaropen' && !t.n && T.flags.dollar && !T.flags.dollarOpen) add(t.d, 9, 'The dollar store is due to open, if it can find a spot on Main St.', { ev: t.ev, cat: 'work' });
      else if (t.k === 'bypass') add(t.d, 9, 'The state makes up its mind about the highway bypass.', { ev: T.flags.bypassProp });
      else if (t.k === 'merge' && !T.flags.keepSchool && !T.flags.schoolClosed) add(t.d, 9, 'The county decides whether the school is merged away.', { ev: T.mergeEv, cat: 'school' });
    });
    T.live.forEach((id) => { const p = T.P[id]; if (p.preg && p.preg.due >= now.day) add(p.preg.due, 12, F.p(p.id) + (ok(p.preg.fa) && !P(p.preg.fa).aw && ST.aliveAt(P(p.preg.fa), now) ? ' and ' + F.p(p.preg.fa) + ' have' : ' has') + ' a baby due.', { p: p.id, cat: 'family', sec: !p.preg.told, about: 1, tn: ST.age(p, now.day) < 18 }); });
    // Round birthdays and anniversaries of your people this week (S5-B, R31).
    if (ST.roundNext) (T.follow || []).forEach((id) => { const p = P(id); if (!p || !here(p)) return; let d = now.day; for (let n = 0; n < 2; n++) { const r = ST.roundNext(p, d, now.day + 8 - d); if (!r) break; if (r.k === 'bday') add(r.day, 15, F.p(p.id) + ' turns ' + r.n + '.', { p: p.id, cat: 'family' }); else if (p.id < p.sp || (T.follow || []).indexOf(p.sp) < 0) add(r.day, 18, F.p(p.id) + ' and ' + F.p(p.sp) + ': ' + r.n + ' years married.', { p: p.id, cat: 'love' }); d = r.day + 1; } });
    const footW = (T, d) => { const g = ST.gameLine ? ST.gameLine(T, d) : null, big = T.N && (g ? g[0] === T.N.name : ST.ymd(d).m === 9 && ST.ymd(d).d > 24); return big ? 'Friday football: the ' + T.N.name + ' game' + (g ? (g[1] ? ', at home.' : ', over there.') : '.') : g ? 'Friday football: ' + (g[1] ? g[0] + ' comes here.' : 'at ' + g[0] + '.') : 'Friday night football.'; };
    const c0 = T.council, hall = T.L.find((l) => l.k === 'hall'), sch = T.L.find((l) => l.k === 'school'), church = T.L.find((l) => l.k === 'church');
    for (let d = now.day; d <= end; d++) {
      const c = ST.ymd(d);
      if (c.dow === 1 && c.d <= 7) { const is = c0.issues.find((i) => i.next <= d && !(i.ev > 0 && T.ei[i.ev] && !ST.visible(T.ei[i.ev], now))); /* (what raised it may be later today) */ add(d, 19, 'The council meets at 7' + (is && c0.seats.length >= 3 ? ' and votes on ' + ST.issueW(is) : '') + '.', { pl: hall ? hall.i : -1, ev: is && is.ev > 0 ? is.ev : undefined }); }
      if (c.y % 2 === 0 && c.m === 8 && c.d === 2) add(d, 9, 'The candidates for council and mayor announce.', { pl: hall ? hall.i : -1 });
      if (c.y % 2 === 0 && c.m === 10 && c.dow === 2 && c.d >= 2 && c.d <= 8) { const r = c0.race, ms = r ? r.m.filter(ok).filter((i) => here(P(i))) : []; add(d, 21, 'Election day.' + (ms.length >= 2 ? ' ' + F.p(ms[0]) + ' and ' + F.p(ms[1]) + ' are running for mayor.' : ms.length ? ' ' + F.p(ms[0]) + ' is running for mayor.' : ''), { pl: hall ? hall.i : -1, race: 1 }); }
      if (!T.flags.schoolClosed && sch && (c.m === 8 || c.m === 9) && c.dow === 5 && c.d > 3 && T.noTeam !== c.y && (!T.team[c.y] || !T.team[c.y].sched || ST.gameLine(T, d))) add(d, 19, footW(T, d), { pl: sch.i, cat: 'school' });
      if (c.m === 5 && c.dow === 6 && c.d <= 7 && sch && !T.flags.schoolClosed) add(d, 14, 'Graduation at the school.', { pl: sch.i, cat: 'school' });
      if (ST.hol(d, c) === 'memorial') { const cm = T.L.find((l) => l.k === 'cemetery'); if (cm) add(d, 10, 'Decoration Day at Hillside Cemetery.', { pl: cm.i }); }
      if (c.m === 6 && c.d === 4) add(d, 10, 'The Fourth of July parade down Main St.', { ev: last('parade') });
      if (c.m === 7 && c.dow === 6 && c.d >= 8 && c.d <= 14) { add(d, 14, 'The county fair, and the pie contest.', { ev: last('fair') }); add(d - 2, 11, 'Fair week: the 4-H judging.', { ev: last('champion') }); add(d - 1, 14, 'Fair week: the auction.', { ev: last('auction') }); }
      (T.cap || []).forEach((x) => { if (x.open === d && !x.done) add(d, 14, 'The ' + x.y + ' time capsule is opened.', { ev: x.ev }); });
      if (c.m === 3 && c.d === 1 && [25, 40, 50, 65, 75, 100].indexOf(c.y - T.founded) >= 0) add(d, 12, 'The town turns ' + (c.y - T.founded) + '.', { pl: hall ? hall.i : -1 });
      if (c.m === 11 && c.d === 24 && church) add(d, 19, 'The Christmas pageant at First Church.', { pl: church.i });
      (T.trad || []).forEach((t) => { if (t.m === c.m && t.d === c.d) add(d, 12, t.n + '.', { ev: last('tradition', (e) => e.x && e.x.n === t.n) || (t.ev > 0 ? t.ev : undefined) }); });
    }
    return out.sort((a, b) => a.d - b.d || a.h - b.h);
  };

  // ---- why a person is the way they are: each line is the event that caused it.
  ST.whyOf = (p) => {
    const T = ST.T, w = p.why || {}, out = [], has = (k) => w[k] != null && w[k] > 0 && T.ei[w[k]];
    const add = (label, ev) => { if (ev > 0 && T.ei[ev] && !out.some((x) => x.ev === ev)) out.push({ t: label, ev: ev, sec: ST.isSecret(T.ei[ev]) }); };
    if (p.d || p.aw) return out;
    if (p.grief > 0 && has('grief')) add('Grieving', w.grief);
    if (p.st === 'jobless' && has('jobless')) add(ST.jobLine(p), w.jobless);
    if (p.drink >= 2 && has('drinking')) add('Drinking hard', w.drinking);
    if (p.drink === 0 && has('sober')) add('Sober', w.sober);
    if (p.low && has('low')) add('A low stretch', w.low);
    if (p.sp >= 0 && p.sep && has('sep')) add('Separated', w.sep);
    if (p.sp >= 0 && P(p.sp).jail && P(p.sp).awEv && T.ei[P(p.sp).awEv]) add((P(p.sp).sex === 'm' ? 'Husband' : 'Wife') + ' in jail', P(p.sp).awEv);
    p.pa.forEach((id) => { const o = id >= 0 ? P(id) : null; if (o && o.jail && !o.d && o.awEv && T.ei[o.awEv] && (T.day - p.b) / 365.25 < 25) add((o.sex === 'm' ? 'Father' : 'Mother') + ' in jail', o.awEv); });
    if (p.sp >= 0 && has('cold')) add('A marriage gone cold', w.cold);
    if (p.sp < 0 && has('divorce')) add('Divorced', w.divorce);
    if (has('guilt')) add('Carries guilt', w.guilt);
    if (has('theft')) add('Has stolen', w.theft);
    if (has('dui')) add('The drunk driving', w.dui);
    const h = HH(p); if (h && h.why && h.why.broke != null && h.why.broke > 0 && T.ei[h.why.broke]) add('Behind on the bills', h.why.broke);
    if (p.job && has('job')) add('How ' + he(p) + ' got the job', w.job);
    if (p.job && p.job.role === 'owner' && has('biz')) add('Why ' + he(p) + ' opened the business', w.biz);
    Object.keys(w).filter((k) => /^grudge\d+$/.test(k) && w[k] > 0 && T.ei[w[k]]).map((k) => [+k.slice(6), w[k]]).filter((x) => P(x[0]) && !P(x[0]).d)
      .sort((a, b) => b[1] - a[1]).slice(0, 3).forEach((x) => add('A grudge against ' + P(x[0]).fn, x[1]));
    return out;
  };

  // ---- a short life, the way the Ledger prints it when someone dies
  const diedOf = (p) => { const c = p.cz || ''; if (!c) return ''; if (c === 'the war') return 'in the war'; if (c === 'in their sleep') return 'in ' + his(p) + ' sleep'; if (c === 'away from here') return 'away from here'; if (c === 'born too early') return c; if (c === 'the pond behind the house') return 'in ' + c; return (/^(the |a |an )/.test(c) && /wreck|fall|accident|fight|flood|fire|tornado|cold/.test(c) ? 'in ' : 'of ') + c; };
  ST.obit = (p, F) => {
    F = F || PLAIN; const T = ST.T; if (!p || !p.d) return '';
    const at = p.d, alive = (o) => o && o.b <= at && (!o.d || o.d > at), ev = p.dEv || null;
    const s = [], nm = (id) => F.p(id, ev != null && P(id) ? fullAt(P(id), ev) : undefined);
    s.push(fullAt(p, ev) + (p.nk ? ', known to everyone as “' + p.nk + '”,' : '') + ' died ' + ST.dateStr(at) + (at - p.b < 365.25 ? ', ' + ST.babyLived(p, at) + ' old' : ' at ' + ST.age(p)) + (diedOf(p) ? ', ' + diedOf(p) : '') + '.');
    s.push(p.arr <= ST.dnum(T.founded, 3, 1) ? ST.pro(p, 'He') + ' came with the first families in ' + T.founded + '.' : p.nat ? ST.pro(p, 'He') + ' was born here in ' + ST.year(p.b) + (p.pa[0] >= 0 && P(p.pa[0]) ? ', to ' + list(p.pa.filter((id) => id >= 0 && P(id)).map((id) => nm(id))) : '') + '.' : ST.pro(p, 'He') + ' came to town in ' + ST.year(p.arr) + '.');
    const sp = p.wid0 != null && P(p.wid0) ? P(p.wid0) : null, late = ST.spouses(p).late.map(P);
    if (sp && p.ms) { const yrs = Math.round((at - p.ms) / 365.25); s.push('Married to ' + nm(sp.id) + (yrs <= 1 ? ' for a year.' : ' for ' + yrs + ' years.')); }
    else if (late.length) s.push(ST.pro(p, 'He') + ' outlived ' + his(p) + (late[late.length - 1].sex === 'm' ? ' husband, ' : ' wife, ') + nm(late[late.length - 1].id) + '.');
    const L = p.last && T.L[p.last.pl] ? p.last : null;
    if (L) { const pl = T.L[L.pl], nm = (pl.k === 'hall' || pl.k === 'police' || pl.k === 'library' ? 'the ' : '') + ST.plName(pl); s.push(L.role === 'owner' ? (L.yrs >= 2 ? 'Ran ' + nm + ' for ' + L.yrs + ' years.' : 'Ran ' + nm + '.') : (L.yrs >= 2 ? 'Worked ' + L.yrs + ' years at ' + nm + (/crew$/.test(L.role) ? ' on the ' : ' as ' + (/^[aeiou]/.test(L.role) ? 'an ' : 'a ')) + L.role + '.' : 'Worked at ' + nm + '.')); }
    else if (p.st === 'home') s.push('Kept house for the family.');
    const gs = (p.g || []).map((i) => T.G && T.G[i]).filter((g) => g); if (gs.length) s.push('Belonged to ' + list(gs.slice(0, 2).map((g) => D.GROUPS[g.k].n)) + '.');
    if (T.fair[p.id] >= 2) s.push('Won ' + nw(T.fair[p.id]) + ' blue ribbons for pie at the fair.');
    const feud = Object.keys(p.r).map((k) => [P(+k), p.r[k]]).filter((x) => x[0] && x[1][4] && T.ei[x[1][4]]).sort((a, b) => a[1][0] - b[1][0])[0];
    if (feud) s.push('The feud with ' + nm(feud[0].id) + ', from ' + ST.year(T.ei[feud[1][4]].d) + ', was never settled.');
    const kids = p.kids.map(P).filter(alive), gk = p.kids.map(P).reduce((a, k) => a.concat(k.kids.map(P)), []).filter(alive), sibs = ST.sibs(p).map(P).filter(alive);
    const surv = [];
    if (alive(sp)) surv.push(his(p) + (sp.sex === 'm' ? ' husband, ' : ' wife, ') + nm(sp.id));
    if (kids.length) surv.push(kids.length <= 3 ? (kids.length === 1 ? (kids[0].sex === 'm' ? 'a son, ' : 'a daughter, ') : 'children ') + list(kids.map((k) => nm(k.id))) : nw(kids.length) + ' children');
    const pas = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter(alive);
    if (pas.length) surv.push(pas.length === 2 ? his(p) + ' parents, ' + nm(pas[0].id) + ' and ' + nm(pas[1].id) : his(p) + (pas[0].sex === 'm' ? ' father, ' : ' mother, ') + nm(pas[0].id));
    if (gk.length) surv.push(nw(gk.length) + (gk.length === 1 ? ' grandchild' : ' grandchildren'));
    if (!kids.length && sibs.length) surv.push(sibs.length === 1 ? (sibs[0].sex === 'm' ? 'a brother, ' : 'a sister, ') + nm(sibs[0].id) : (() => { const b = sibs.filter((x) => x.sex === 'm').length, s = sibs.length - b; return [b ? (b === 1 ? 'a brother' : nw(b) + ' brothers') : '', s ? (s === 1 ? 'a sister' : nw(s) + ' sisters') : ''].filter(Boolean).join(' and '); })());
    s.push(surv.length ? ST.pro(p, 'He') + ' is survived by ' + list(surv) + '.' : 'No family survives ' + him(p) + ' here.');
    return s.join(' ');
  };

  // ---- stories: one chain of causes, start to now, under a title
  const STORYWORD = { money: 'bills', love: 'marriage', loss: 'loss', work: 'work troubles', trouble: 'trouble', family: 'family', gossip: 'talk', town: 'hard years', school: 'school year', weather: 'storm' };
  // The council's own events: the people on them are the seats and the candidates, not a family the story is about.
  const HALLK = { vote: 1, seat: 1, mayor: 1, announce: 1, election: 1, budget: 1, cuts: 1 };
  ST.stories = (from, to, now, max) => {
    const T = ST.T, ok = (e) => e && ST.visible(e, now) && ST.printable(e) && e.m >= 2;
    const inRange = [], led = {};
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= from - 1; i--) { const e = T.E[i]; if (e.d > to) continue; inRange.push(e); if (e.c && ok(e)) e.c.forEach((c) => { led[c] = 1; }); }
    // The newest event of each line is the end of a story; walking back through what caused it gives the line.
    const back = (e) => { const line = [e], seen = {}; seen[e.i] = 1; let x = e; for (let n = 0; n < 12 && line.length < 7; n++) { const cs = ST.causes(x).filter((c) => !seen[c.i]).sort((a, b) => b.m - a.m || b.d - a.d); if (!cs.length) break; x = cs[0]; seen[x.i] = 1; if (ok(x)) line.unshift(x); } return line; };
    const used = {}, out = [];
    inRange.filter((e) => ok(e) && e.d >= from && !led[e.i]).map((e) => { const l = back(e); return [l.reduce((a, x) => a + x.m, 0) + l.length * 2 + ST.hash(e.i, 3, 5), l]; })
      .filter((x) => x[1].length >= 3).sort((a, b) => b[0] - a[0]).forEach((x) => {
        const l = x[1]; if (out.length >= max || l.some((e) => used[e.i])) return; l.forEach((e) => { used[e.i] = 1; });
        const cnt = {}; l.forEach((e) => { const k = ST.cat(e); cnt[k] = (cnt[k] || 0) + e.m; }); const cat = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1))[0];
        // A town story is only a fight at the hall when the hall is most of it; otherwise it is the hard years (a bypass, a layoff, leaving).
        const hallW = l.reduce((a, e) => a + (HALLK[e.k] ? e.m : 0), 0), word = cat === 'town' && hallW * 2 >= cnt.town ? 'fight at the hall' : STORYWORD[cat];
        // Named for the family that turns up in the most steps, by the names they had then. A tie goes to the family in the
        // biggest step, then the one that turns up first.
        const fam = {}; l.forEach((e, n) => { if (HALLK[e.k]) return; const seen = {}; e.w.slice(0, 2).forEach((id) => { if (!P(id)) return; const ln = ST.lnAt(P(id), e.i); if (seen[ln]) return; seen[ln] = 1; const f = fam[ln] = fam[ln] || { n: 0, m: 0, at: n }; f.n++; f.m = Math.max(f.m, e.m); }); });
        const who = Object.keys(fam).sort((a, b) => fam[b].n - fam[a].n || fam[b].m - fam[a].m || fam[a].at - fam[b].at)[0] || '';
        const issues = {}; l.forEach((e) => { if (e.k === 'vote' && e.x && D.ISSUES[e.x.k]) issues[e.x.k] = (issues[e.x.k] || 0) + 1; });
        const issue = Object.keys(issues).sort((a, b) => issues[b] - issues[a] || (a < b ? -1 : 1))[0];
        out.push({ title: word === 'fight at the hall' && issue ? 'The fight over ' + D.ISSUES[issue] : who ? 'The ' + who + ' ' + word : 'After ' + ST.headline(l[0]).replace(/^The /, 'the '), cat: cat, steps: l });
      });
    return out;
  };

  // ---- the council and elections: why people stand where they stand, in a word or two
  const kidsAged = (p, lo, hi) => p.kids.some((id) => { const c = P(id); return c && here(c) && ST.age(c) >= lo && ST.age(c) < hi; });
  // Each reason: [how much it pushes for, word when it pushes for, word when it pushes against]. Mirrors how the town decides (sim3 stance).
  let REASONS = (p, k) => {
    const T = ST.T, t = p.t, TR = D.TR, h = HH(p), home = h && h.pl >= 0 ? T.L[h.pl] : null, job = p.job ? T.L[p.job.pl] : null, owner = p.job && p.job.role === 'owner';
    const rem = (x) => ST.remembers(p, x) >= 0, broke = h && h.sav < 0, trad = t[TR.trad], a = ST.age(p), kidsSchool = kidsAged(p, 4, 18), B = T.bud || { cash: 50000 };
    const OLD = 'set in old ways', NEW = 'wants change';
    switch (k) {
      case 'stoplight': return [[25 - trad * 0.3, NEW, OLD], [rem('crash') ? 30 : 0, 'remembers the wreck', '']];
      case 'masks': return [[(50 - trad) * 0.6, NEW, OLD], [(p.t[D.TR.nosy] - 45) * 0.35, 'thinks people should look out for each other', 'thinks it’s nobody’s business'], [a > 65 ? 12 : 0, 'at the age where it’s dangerous', ''], [p.job && p.job.role === 'owner' ? -8 : 0, '', 'has a shop to keep open']]; // (S10-C, R73)
      case 'keepit': { const is = T.council.issues.find((i) => i.k === 'keepit'), v = is ? is.svc : ''; return [[(trad - 50) / 3, 'wants things left as they are', NEW], [a > 62 ? 12 : 0, 'can’t be driving to the next town for it', ''], [v === 'doctor' && (p.ill || (p.hc && p.hc.length)) ? 14 : 0, 'needs the doctor', ''], [job && job.k === (v === 'bank' ? 'bank' : v === 'doctor' ? 'clinic' : 'library') ? 40 : 0, 'works there', ''], [is && is.ag ? -30 : -6, '', is && is.ag ? 'fought it once already' : 'doubts the county will listen'], [B.cash < 30000 ? -30 : 0, '', 'the cost'], [-(100 - t[TR.nerve]) / 8, '', 'doubts it']]; }
      case 'levy': return [[t[TR.kind] / 5 - 12, 'big-hearted', 'tight with money'], [kidsSchool ? 32 : 0, 'has kids in school', ''], [broke ? -25 : 0, '', 'money is tight'], [p.st === 'retired' ? -10 : 0, '', 'retired']];
      case 'taxbreak': return [[p.job && p.job.pl === T.millId ? (owner ? 100 : 28) : -14, owner ? 'owns the mill' : 'works at the mill', 'not a mill family'], [(p.mv || 0) / 4, 'trusts the mill', 'blames the mill']];
      case 'curfew': return [[trad * 0.6 - 22, 'old-fashioned', 'easygoing'], [kidsAged(p, 14, 19) ? -10 : 0, '', 'has teenagers']];
      case 'guardrail': { const is = ST.askIs || T.council.issues.find((i) => i.k === 'guardrail'), fam = is && ST.railFamily(p, is.at); return [[fam ? 40 : 0, 'lost somebody there, or nearly did', ''], [rem('crash') ? 14 : 0, 'remembers a wreck', ''], [(t[TR.kind] - 50) / 4, 'big-hearted', 'thinks people should slow down'], [t[TR.trad] > 60 ? -10 : 0, '', 'tight with town money'], [B.cash < 30000 ? -10 : 0, '', 'the cost'], [is ? 3 * (is.tries || 0) : 0, 'tired of hearing no', '']]; } // (S11-A, R79)
      case 'honor': { const is = ST.askIs || T.council.issues.find((i) => i.k === 'honor'), q = is ? P(is.who) : null; if (!q) return [[0, '', '']]; const kn = ST.kin(p, q); return [[kn ? 40 : 0, 'family', ''], [ST.honorFoe(p, q) ? -45 : 0, '', 'has not forgiven ' + ST.pro(q, 'him')], [ST.aff(p, q) * 0.4, 'thought the world of ' + ST.pro(q, 'him'), 'never cared for ' + ST.pro(q, 'him')], [(q.rep || 0) / 10 + 2, 'thinks it was earned', 'thinks there were better people']]; }
      case 'buyout': { const wet = home && home.z === 'creek' && home.fl; return [[wet ? 1.5 * Math.max(-30, Math.min(30, ST.stanceBuy(p))) : 0, 'lives by the creek and is done with it', 'won’t leave the house by the creek'], [(t[TR.kind] - 50) / 3, 'big-hearted', 'tight with money'], [rem('flood') ? 14 : 0, 'remembers the flood', ''], [B.cash < 30000 ? -14 : 0, '', 'the cost']]; }
      case 'levee': return [[-14, '', 'the cost'], [home && home.z === 'creek' ? 50 : 0, 'lives by the creek', ''], [rem('flood') ? 28 : 0, 'remembers the flood', '']];
      case 'dollar': return [[6 - (trad - 40) * 0.8, 'wants lower prices', OLD], [owner ? -40 : 0, '', 'owns a shop'], [broke ? 20 : 0, 'money is tight', '']];
      case 'park': return [[kidsAged(p, 0, 12) ? 22 : 0, 'has little ones', ''], [t[TR.kind] / 10 - 4, 'big-hearted', 'tight with money']];
      case 'pool': return [[kidsAged(p, 0, 16) ? 16 : 0, 'has kids', ''], [-14 + (60 - trad) / 5, NEW, 'the cost']];
      case 'deputy': return [[-8 + t[TR.nerve] / 4, 'a worrier', 'the cost'], [rem('theft') || rem('fight') ? 15 : 0, 'worried about crime', '']];
      case 'sundays': return [[6 - (t[TR.faith] - 45) * 0.9, 'not a churchgoer', 'devout'], [job && job.k === 'bar' ? 50 : 0, 'works at the bar', '']];
      case 'bypass': return [[10, 'wants the traffic', ''], [owner && job && job.z === 'main' ? 50 : 0, 'owns a shop on Main', ''], [(trad - 50) / 2, OLD, NEW]];
      case 'sidewalks': return [[-4 + (50 - trad) / 4, NEW, 'the cost']];
      case 'siren': return [[6, 'safety first', ''], [rem('tornado') ? 40 : 0, 'remembers the tornado', '']];
      case 'merge': return [[2, 'keep our school', ''], [kidsSchool ? 34 : 0, 'has kids in school', ''], [p.nat ? 10 : 0, 'born here', ''], [(trad - 50) / 4, OLD, NEW], [p.st === 'retired' ? -8 : 0, '', 'retired'], [B.cash < 30000 ? -26 : B.cash < 90000 ? -12 : 0, '', 'the town can’t afford it']];
      case 'fireworks': return [[14, 'loves the Fourth', ''], [broke ? -12 : 0, '', 'money is tight'], [(t[TR.soc] - 50) / 3, 'outgoing', 'keeps to ' + ST.pro(p, 'himself')]];
      case 'licence': return [[(50 - t[TR.faith]) * 0.5, 'not a churchgoer', 'devout'], [(50 - trad) * 0.25, NEW, OLD], [rem('fight') ? -14 : 0, '', 'remembers a fight there'], [job && job.k === 'bar' ? 60 : 0, 'works at the bar', ''], [p.drink ? 8 : 0, 'likes a drink', '']];
      case 'leash': return [[(t[TR.nerve] - 50) / 2, 'a worrier', 'easygoing'], [h && ST.hasPet(h, 'dog') ? -22 : 8, 'no dog of ' + his(p) + ' own', 'has a dog']];
      case 'trucks': return [[8, 'tired of the trucks', ''], [owner && job && job.z === 'main' ? -30 : 0, '', 'owns a shop on Main'], [(trad - 50) / 3, OLD, NEW]];
      case 'chickens': return [[(50 - trad) / 2, NEW, OLD], [home && home.st === 'Creek Rd' ? 15 : -4, 'lives on Creek Rd', 'lives in town']];
      case 'tower': return [[(55 - trad) / 1.5, NEW, OLD], [a < 40 ? 15 : -8, 'young', 'getting on']];
      case 'noise': return [[(trad - 45) / 2, OLD, NEW], [a > 55 ? 14 : -10, 'getting on', 'young']];
      case 'taxup': return [[-22, '', 'taxes are high enough'], [broke ? -20 : 0, '', 'money is tight'], [ST.townPaid(p) ? 42 : 0, 'works for the town', ''], [kidsSchool ? 12 : 0, 'has kids in school', ''], [B.cash < 20000 ? 22 : B.cash < 110000 && ST.budFall(T) >= 12 ? 22 : 0, B.cash < 20000 ? 'the town is broke' : 'the town is losing money', ''], [B.cash < -50000 ? 18 : 0, 'the town is broke', '']];
      case 'taxdown': return [[16, 'pays the taxes', ''], [h && h.own ? 10 : 0, 'owns a house', ''], [ST.townPaid(p) ? -30 : 0, '', 'works for the town'], [B.cash < 70000 || ST.budFall(T) >= 12 ? -45 : 0, '', 'the town can’t afford it']];
    }
    return [];
  };
  // The two families an incident set against each other (S5-C, is.fam; sim3.js gives them 30 either way).
  const FAMWHY = { leash: ['the dog bit one of the family', 'it was the family’s dog'], chickens: ['keeps the hens', 'the rooster wakes the house'], trucks: ['a mill truck hit one of the family', 'runs the mill'], sidewalks: ['fell on that sidewalk', ''] };
  { const R0 = REASONS; REASONS = (p, k) => { const r = R0(p, k), is = ST.T.council.issues.find((i) => i.k === k); if (is && is.fam && p.hh >= 0 && FAMWHY[k]) { if (p.hh === is.fam[0]) r.push([30, FAMWHY[k][0], '']); else if (p.hh === is.fam[1]) r.push([-30, '', FAMWHY[k][1]]); } return r; }; }
  // Why p stands for (dir 1) or against (dir -1) issue k. A promise made to the voters comes first.
  // open: only a promise still open counts (how they stand now); an old vote's card also accepts one since kept.
  ST.stanceWhy = (p, k, dir, open) => {
    const w = (ST.T.W || []).find((x) => x.k === 'vote' && x.a === p.id && (open ? !x.st : x.st !== 3) && x.x && x.x.k === k);
    if (w && w.x.dir === dir) return 'promised the voters';
    let best = '', bv = 0;
    REASONS(p, k).forEach((r) => { const v = r[0] * dir, word = dir > 0 ? r[1] : r[2]; if (word && v > bv) { bv = v; best = word; } });
    return best || (dir > 0 ? 'thinks it’s right' : 'thinks it’s wrong');
  };
  // How a voter weighs two candidates, a and b, without the luck of the day. Mirrors the town's election (sim3, sim4).
  const PROMW = (pr) => (pr ? (pr[1] > 0 ? 'for ' : 'against ') + D.ISSUES[pr[0]] : '');
  const weigh = (v, c, pr) => {
    const T = ST.T, r = v.r[c.id], out = [];
    out.push(pr ? [ST.clamp(ST.stance(v, pr[0]) * pr[1] / 6, -12, 12), 'likes that ' + he(c) + '’s ' + PROMW(pr), 'against what ' + c.fn + '’s running on'] : [0, '', '']);
    out.push([ST.viewPts ? ST.viewPts(v, pr) : 0, 'came round to ' + (pr ? D.ISSUES[pr[0]] : ''), 'set against what ' + c.fn + '’s running on']);
    out.push([X.owes(v, c) ? 10 : 0, 'owes ' + c.fn + ' a favor', '']);
    out.push([X.lean(v) !== 'swing' && X.lean(v) === X.lean(c) ? 5 : 0, 'thinks like ' + c.fn, '']);
    out.push([r ? ST.clamp(r[1] / 4, -15, 15) : 0, 'trusts ' + c.fn, 'doesn’t trust ' + c.fn]);
    out.push([c.rep / 3, c.fn + ' is well thought of', c.fn + '’s name is mud']);
    out.push([ST.aff(v, c) * 0.8, 'likes ' + c.fn, 'can’t stand ' + c.fn]);
    out.push([c.ox ? -ST.oxPts(v, c) : 0, '', he(c) + '’s not from here']);
    out.push([v.mv < -20 && c.job && c.job.role === 'owner' && c.job.pl === T.millId ? -20 : 0, '', 'blames the mill']);
    return out;
  };
  // Who leans which way between a and b, and why. proms: { id: [issue, dir] }.
  ST.backing = (a, b, proms) => {
    const T = ST.T, rows = [], tally = {}; tally[a.id] = 0; tally[b.id] = 0;
    T.live.map(P).filter((v) => ST.age(v) >= 18).forEach((v) => {
      const wa = weigh(v, a, proms && proms[a.id]), wb = weigh(v, b, proms && proms[b.id]);
      const sa = wa.reduce((s, x) => s + x[0], 0), sb = wb.reduce((s, x) => s + x[0], 0), to = sa >= sb ? a : b, other = to === a ? b : a;
      // The biggest single difference between the two is the reason.
      let why = '', bv = -1e9;
      const mine = to === a ? wa : wb, theirs = to === a ? wb : wa;
      mine.forEach((x, i) => { const d = x[0] - theirs[i][0], word = (x[0] >= -theirs[i][0] ? x[1] : theirs[i][2]) || x[1] || theirs[i][2]; if (word && d > bv) { bv = d; why = word; } });
      tally[to.id]++;
      rows.push({ v: v, to: to.id, why: why || 'a feeling', by: Math.abs(sa - sb), other: other.id });
    });
    // What tipped it: the reason given most often by those who could have gone either way.
    const close = rows.filter((r) => r.by < 10), cnt = {};
    close.forEach((r) => { const k = r.to + '|' + r.why; cnt[k] = (cnt[k] || 0) + 1; });
    const top = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x] || (x < y ? -1 : 1))[0];
    return { rows: rows, tally: tally, close: close.length, tip: top ? { to: +top.split('|')[0], why: top.split('|')[1], n: cnt[top] } : null };
  };
  // The promise a candidate ran on in the race that ended with election event e.
  ST.ranOn = (id, e) => { if (e && e.w[0] === id && e.x.prom) return e.x.prom; const w = (ST.T.W || []).filter((x) => x.k === 'vote' && x.a === id && x.d <= (e ? e.d : ST.T.day) && x.d > (e ? e.d : ST.T.day) - 120).pop(); return w && w.x ? [w.x.k, w.x.dir] : null; };
  ST.promW = PROMW;

  // How someone takes a rumour they know (I26): about their own child, husband or wife, 'no' (they won't believe it);
  // about someone they can't stand, 'yes'; anyone else, 'maybe'. (A rumour about one's own mother or father is taken like
  // any other.)
  ST.rumorStance = (p, r, ver) => {
    const s = r && r.v[ver] ? P(r.v[ver].w[0]) : null; if (!s || s === p) return 'maybe';
    if (p.kids.indexOf(s.id) >= 0 || (p.sp >= 0 && p.sp === s.id)) return 'no';
    // (S6-C, I26) their own stance on the story (S2-A, R9): one who won't believe it, one who doubts it.
    if (r.no && r.no[p.id]) return 'no';
    if (r.dq && r.dq[p.id]) return 'doubt';
    return ST.aff(p, s) < -30 ? 'yes' : 'maybe';
  };
  // The words a diary writes after a rumour on a given day, from the stance above. The law k-parent-rumour (laws.js) reads
  // these words, not the stance, so a diary that took talk about one's own child as true would break it.
  ST.rumorReact = (p, r, ver, day) => {
    const vary = (list, salt) => list[(Math.floor(ST.hash(p.id, salt, 5) * list.length) + day) % list.length];
    const subj = P(r.v[ver].w[0]), st = ST.rumorStance(p, r, ver);
    return st === 'no' ? vary([p.kids.indexOf(subj.id) >= 0 ? 'It isn’t true. I know my ' + (subj.sex === 'm' ? 'boy' : 'girl') + '.' : 'It isn’t true. I know ' + ST.pro(subj, 'him') + '.', 'I don’t believe a word of it.'], 64)
      : st === 'yes' ? 'I always thought so.'
      : st === 'doubt' ? vary(['I don’t know if I believe it.', 'Doesn’t sound like ' + ST.pro(subj, 'him') + ' to me.', 'People will say anything.'], 66)
      : vary(['I always thought so.', 'I didn’t want to believe it.', 'I don’t know what to think.', 'I’m not repeating it.', 'I told ' + (p.sp >= 0 && P(p.sp) && !P(p.sp).d ? P(p.sp).fn : 'nobody') + '.', 'Wouldn’t surprise me.', 'Hard to believe.'], 50);
  };
  // ---- how a rumor travelled: each version, who believes it, who most likely told them, and who hasn't heard
  ST.trail = (r) => {
    const T = ST.T, vers = [{ i: 0, v: r.v[0], who: [] }], gi = r.v.map((v, i) => (v.tw === 2 && i > 0 && v.w.join() !== r.v[0].w.join() ? vers.push({ i: i, v: v, who: [] }) - 1 : 0));
    // Retellings that only changed the wording are the true story; a wrong story (the wrong person named) is its own group.
    Object.keys(r.kn).forEach((k) => { const id = +k, q = P(id), ver = r.kn[k]; if (!q || q.d || !here(q) || gi[ver] == null) return; vers[gi[ver]].who.push(id); });
    // Nobody wrote down who told whom. The trail is rebuilt the likeliest way: starting from those it is about (or whoever bent
    // the story), each next person is the one closest to someone who already knew. The list comes out in that order.
    vers.forEach((x) => {
      const root = x.i === 0 && x.v.tw !== 2 ? x.who.filter((id) => r.ab.indexOf(id) >= 0) : x.v.by >= 0 && P(x.v.by) ? [x.v.by] : [];
      const left = x.who.filter((id) => root.indexOf(id) < 0).sort((a, b) => a - b), best = {}, out = root.filter((id) => x.who.indexOf(id) >= 0).map((id) => ({ id: id, from: -1, own: 1 }));
      const score = (q, o) => ST.aff(P(q), P(o)) + ST.hash(q, o, r.i) * 12;
      const see = (o) => { left.forEach((q) => { const s = score(q, o); if (!best[q] || s > best[q][0]) best[q] = [s, o]; }); };
      root.forEach(see);
      while (left.length) {
        let k = 0; for (let n = 1; n < left.length; n++) { const a = best[left[n]], b = best[left[k]]; if ((a ? a[0] : -1e9) > (b ? b[0] : -1e9)) k = n; }
        const q = left.splice(k, 1)[0], b = best[q];
        out.push({ id: q, from: b ? b[1] : -1, own: 0 }); see(q);
      }
      x.who = out;
    });
    // Who it matters to most and hasn't heard: husbands and wives, then family, of the people it is about.
    // Each one keeps whose family they are (of), so the label reads "Son of Glenn", not a tie to someone else in the story.
    const near = [], of = {}; ST.storyOf(r).map(P).filter((p) => p).forEach((p) => { [p.sp].concat(p.pa, p.kids).forEach((id) => { if (id >= 0 && P(id) && here(P(id)) && ST.age(P(id)) >= 14 && near.indexOf(id) < 0 && r.ab.indexOf(id) < 0) { near.push(id); of[id] = p.id; } }); });
    return { vers: vers, waiting: near.filter((id) => r.kn[id] == null), of: of, n: Object.keys(r.kn).filter((k) => P(+k) && here(P(+k))).length };
  };
  ST.rumorFor = (evId) => (ST.T.R || []).find((r) => r.ev === evId && !r.dead) || null;

  // ---- everything only you know, all in one place
  ST.secrets = (now) => {
    const T = ST.T, out = { rumors: [], loans: [], favs: [], wills: [], cases: [], babies: [], low: [] };
    (T.R || []).forEach((r) => { if (r.pub || r.dead || (r.k === 'health' && r.ab.length) || !ST.storyOf(r).some((id) => P(id) && here(P(id)))) return; const e = T.ei[r.ev]; if (e && !ST.visible(e, now)) return; out.rumors.push(r); });
    out.rumors.sort((a, b) => (a.k === 'affair' ? 0 : 1) - (b.k === 'affair' ? 0 : 1) || b.born - a.born);
    (T.D || []).forEach((d) => { if (!d.paid && !d.bad && d.hs == null && P(d.a) && P(d.b) && here(P(d.b))) out.loans.push(d); });
    T.live.map(P).forEach((p) => {
      // A favorite only counts as a secret when there is more than one child to choose from.
      if (p.fav != null && p.fav >= 0 && P(p.fav) && p.kids.filter((id) => P(id) && !P(id).d).length >= 2) out.favs.push(p);
      if (p.will && P(p.will.m) && !P(p.will.m).d) out.wills.push(p);
      if (p.preg && !p.preg.told) out.babies.push(p);
      if (p.low) out.low.push(p);
    });
    (T.cases || []).forEach((c) => { if (c.cu == null || c.cu < 0 || !P(c.cu) || c.fixed || c.k === 'assault' || c.k === 'claim') return; /* (S8-C: everyone knows whose door it was) */ if (c.st === 'open' || c.st === 'cold' || c.st === 'trial' || c.wrong || (c.verdict === 0 && c.def === c.cu)) out.cases.push(c); });
    out.cases.reverse();
    // Wills that cut someone out, or pass over the husband or wife and the children, come first.
    const odd = (p) => (p.will.c.length ? 2 : 0) + (p.will.m !== p.sp && p.kids.indexOf(p.will.m) < 0 ? 1 : 0);
    out.wills.sort((a, b) => odd(b) - odd(a) || a.b - b.b); out.favs.sort((a, b) => a.b - b.b);
    return out;
  };
  // Who a secret would hurt: the people it is about, and their husbands and wives who don't know yet.
  ST.hurts = (r) => { const out = []; ST.storyOf(r).map(P).filter((p) => p && here(p)).forEach((p) => { out.push(p.id); if (p.sp >= 0 && P(p.sp) && here(P(p.sp)) && r.ab.indexOf(p.sp) < 0 && out.indexOf(p.sp) < 0) out.push(p.sp); }); return out; };

  // ---- "while you were away", as a short paragraph in the voice of the daily digest
  const spanWords = (hrs) => { const d = Math.round(hrs / 24); if (hrs < 36) return hrs < 20 ? cap(nw(Math.max(2, hrs))) + ' hours' : 'A day'; if (d < 12) return cap(nw(d)) + ' days'; if (d < 45) return cap(nw(Math.round(d / 7))) + ' weeks'; if (d < 330) return cap(nw(Math.round(d / 30))) + ' months'; const y = Math.round(d / 365); return y <= 1 ? 'A year' : cap(nw(y)) + ' years'; };
  // o (Roger's line, Y78): other words for the same parts, picked by words.js so they change from one time away to the next:
  // { went(span, name): the opening, quiet: the ending when nothing happened, big / most: the lead before the news }.
  ST.awayStory = (evs, w, F, o) => {
    F = F || PLAIN; o = o || {}; const T = ST.T, fol = T.follow || [];
    let out = o.went ? o.went(spanWords(w.hrs), T.name) : spanWords(w.hrs) + ' went by in ' + T.name + '.';
    const pub = evs.filter((e) => !ST.hushed(e) && e.m >= 2 && !ST.dupe(e)), top = pub.slice(0, pub.length > 6 ? 3 : 2);
    if (!top.length) return out + ' ' + (o.quiet || 'Nothing much happened. Small towns have long quiet stretches.');
    out += ' ' + (top[0].m >= 4 ? o.big || 'The big news: ' : o.most || 'Mostly this: ') + top.map((e) => ST.text(e, F)).join(' ');
    const n = (k) => evs.filter((e) => e.k === k).length, bits = [];
    if (n('birth')) bits.push(n('birth') === 1 ? 'one baby was born' : nw(n('birth')) + ' babies were born');
    if (n('death')) bits.push(n('death') === 1 ? 'one person died' : nw(n('death')) + ' people died');
    if (n('wedding')) bits.push(n('wedding') === 1 ? 'there was a wedding' : 'there were ' + nw(n('wedding')) + ' weddings');
    if (n('arrived')) bits.push(n('arrived') === 1 ? 'a new family came to town' : nw(n('arrived')) + ' new families came');
    if (bits.length) out += ' All told, ' + list(bits) + '.';
    const mine = pub.filter((e) => top.indexOf(e) < 0 && e.w.some((id) => fol.indexOf(id) >= 0))[0];
    if (mine) out += ' Among the people you follow: ' + ST.text(mine, F);
    return out;
  };

  // ======== Seeing more, second half (stage 4). Words only: nothing here rolls the dice or changes the town. ========
  const TITLE = (p) => (p.sex === 'f' ? 'Mrs. ' : 'Mr. ');
  const ORDW = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
  // The newest event (seen by now, no older than day floor) that pred picks.
  const lastEv = (pred, now, floor) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (floor != null && e.d < floor) break; if (now && !ST.visible(e, now)) continue; if (pred(e)) return e; } return null; };

  // ---- names through life: "Born Weems, later Mrs. Shrum (1971)"
  ST.nameLine = (p) => {
    const tr = ST.nameTrail(p); if (tr.length < 2) return '';
    const last = tr.length - 1;
    return 'Born ' + tr[0].ln + tr.slice(1).map((x, i) => (i + 1 === last ? (here(p) ? ', now ' : ', later ') : ', then ') + (x.ln === tr[0].ln ? 'back to ' + x.ln : TITLE(p) + x.ln) + (x.d ? ' (' + ST.year(x.d) + ')' : '')).join('');
  };

  // ---- threads to watch: open stories, each under a key the player can follow.
  // Keys: case:i, eng:a:b, baby:mother:due, biz:place, feud:a:b, rumor:i, will:id.
  const THREADW = { case: 'An open case', eng: 'An engagement', baby: 'A baby on the way', biz: 'A business in trouble', feud: 'A feud', rumor: 'A secret spreading', will: 'A will that will matter' };
  ST.THREADW = THREADW;
  const feudEv = (a, b) => { const T = ST.T, f = (a.r[b.id] && a.r[b.id][4]) || (b.r[a.id] && b.r[a.id][4]); return f && T.ei[f] ? T.ei[f] : null; };
  ST.thread = (key, now, F) => {
    F = F || PLAIN; const T = ST.T, k = String(key).split(':'), kind = k[0], a = +k[1], b = +k[2];
    const out = { key: key, kind: kind, label: THREADW[kind] || 'A story', title: '', line: '', act: null, done: false, sec: false, ppl: [] };
    if (kind === 'case') {
      const c = (T.cases || [])[a]; if (!c) return null;
      out.title = cap(CASE[c.k]) + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : ''); out.act = ['case', c.i]; out.ppl = c.sus.slice();
      if (c.st === 'open') out.line = 'Open since ' + ST.dateStr(c.d) + '. ' + (c.sus.length ? 'Questioned: ' + list(c.sus.filter((id) => P(id)).slice(0, 3).map((id) => F.p(id))) + '.' : 'No suspects yet.');
      else if (c.st === 'trial') out.line = c.def != null && P(c.def) ? F.p(c.def) + ' is charged and waiting for trial.' : 'Going to trial.';
      else { out.done = true; out.line = c.st === 'cold' ? 'The case went cold.' : c.verdict && c.def != null && P(c.def) ? F.p(c.def) + ' was convicted.' : 'Closed. Nobody was convicted.'; }
    } else if (kind === 'eng') {
      const pa = P(a), pb = P(b); if (!pa || !pb) return null;
      out.title = fullAt(pa) + ' and ' + fullAt(pb); out.ppl = [a, b]; out.act = ['person', a];
      const td = (T.todo || []).find((t) => t.k === 'wedding' && ((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.d > now.day);
      // On the day itself the to-do is used up at midnight and the wedding event waits for 2 o'clock.
      const today = !td ? lastEv((e) => e.k === 'wedding' && e.d === now.day && e.w.indexOf(a) >= 0 && e.w.indexOf(b) >= 0, null, now.day) : null;
      if (today && !ST.visible(today, now)) out.line = 'Engaged. The wedding is today at 2.';
      else if (td && pa.dt === b && here(pa) && here(pb)) { out.line = 'Engaged. The wedding is set for ' + ST.dateStr(td.d) + '.'; if (td.ev > 0 && T.ei[td.ev]) out.act = ['event', td.ev]; }
      else { out.done = true; const w = lastEv((e) => (e.k === 'wedding' || e.k === 'breakup') && e.w.indexOf(a) >= 0 && e.w.indexOf(b) >= 0, now, now.day - 900); out.line = w ? (w.k === 'wedding' ? 'Married ' + ST.dateStr(w.d) + '.' : 'Called off, ' + ST.dateStr(w.d) + '.') : 'The wedding never happened.'; if (w) out.act = ['event', w.i]; }
    } else if (kind === 'baby') {
      const p = P(a); if (!p) return null; out.ppl = [a]; out.title = fullAt(p) + '’s baby'; out.act = ['person', a];
      const e = p.preg && Math.abs(p.preg.due - b) < 60 ? null : lastEv((x) => x.k === 'birth' && (x.w[1] === a || x.w[2] === a) && Math.abs(x.d - b) < 90, now, b - 300);
      if (p.preg && Math.abs(p.preg.due - b) < 60 && ST.aliveAt(p, now)) { out.line = 'Due in ' + MONTHS[ST.ymd(p.preg.due).m] + '.' + (p.preg.told ? '' : ' Nobody has been told yet.'); out.sec = !p.preg.told; }
      // The due day has come but the birth is still hours off on the clock.
      else if (!e && lastEv((x) => x.k === 'birth' && x.w[1] === a && x.d === now.day && !ST.visible(x, now), null, now.day)) out.line = 'Due any time now.';
      else { out.done = true; out.line = e ? ST.text(e, F) : 'The baby never came.'; if (e) out.act = ['event', e.i]; }
    } else if (kind === 'biz') {
      const l = T.L[a]; if (!l || !l.biz) return null; const bz = l.biz;
      out.title = cap(ST.plName(l)); out.act = ['place', a]; out.ppl = l.own >= 0 ? [l.own] : [];
      // The real run of losing months, from the month-end cash book (red only counts down one for a good month).
      const hs = bz.hist || []; let run = 0; for (let i = hs.length - 1; i > 0 && hs[i] < hs[i - 1]; i--) run++;
      if (bz.closed) { out.done = true; out.line = 'Closed ' + ST.dateStr(bz.closed) + '.'; }
      else if (bz.cash < 0) out.line = 'In the red' + (run >= 2 ? ', losing money ' + run + ' months running' : '') + '.';
      else if (run >= 2) out.line = 'Losing money ' + run + ' months running.';
      else if (bz.red >= 2) out.line = 'More bad months than good lately.';
      else { out.done = true; out.line = 'Back on its feet.'; }
    } else if (kind === 'feud') {
      const pa = P(a), pb = P(b); if (!pa || !pb) return null; out.ppl = [a, b];
      out.title = pa.ln === pb.ln ? pa.fn + ' and ' + pb.fn + ' ' + pa.ln : 'The ' + pa.ln + '–' + pb.ln + ' feud';
      const fe = feudEv(pa, pb);
      const gone = !ST.aliveAt(pa, now) || !ST.aliveAt(pb, now);
      if (fe && !gone) { out.line = F.p(a) + ' and ' + F.p(b) + ', at odds since ' + ST.year(fe.d) + '.'; out.act = ['event', fe.i]; }
      else { out.done = true; const e = lastEv((x) => x.k === 'peace' && x.w.indexOf(a) >= 0 && x.w.indexOf(b) >= 0, now); out.line = e ? ST.text(e, F) : gone ? 'It ended at a funeral.' : 'It has cooled off.'; out.act = e ? ['event', e.i] : ['person', a]; }
    } else if (kind === 'rumor') {
      const r = (T.R || [])[a]; if (!r) return null; out.ppl = r.ab.slice(); out.title = cap(ST.rumorText(r, 0)); out.act = ['rumor', r.i];
      const n = Object.keys(r.kn).filter((id) => P(+id) && here(P(+id))).length;
      if (r.pub) { out.done = true; out.line = 'Everybody knows now.'; } else if (r.dead) { out.done = true; out.line = 'The talk died down.'; } else if (r.old) { out.done = true; out.line = 'Old talk now: nobody brings it up, but people remember.'; } else { out.sec = true; out.line = nw(n).replace(/^./, (c) => c.toUpperCase()) + (n === 1 ? ' person knows.' : ' people know.') + (n < T.live.length / 2 ? ' Most of the town hasn’t heard.' : ''); }
    } else if (kind === 'will') {
      const p = P(a); if (!p) return null; out.ppl = [a]; out.title = fullAt(p) + '’s will'; out.act = ['person', a];
      const heir = p.will && P(p.will.m) && ST.aliveAt(P(p.will.m), now) ? P(p.will.m) : null;
      if (!ST.aliveAt(p, now)) { out.done = true; out.line = ST.pro(p, 'He') + ' died ' + ST.dateStr(p.d) + ', and the will was read.'; if (p.dEv && T.ei[p.dEv]) out.act = ['event', p.dEv]; }
      else if (heir) { const cut = p.will.c.filter((id) => P(id) && ST.aliveAt(P(id), now)); out.sec = true; out.line = 'Most of it goes to ' + F.p(p.will.m) + (cut.length ? '; it cuts out ' + list(cut.map((id) => F.p(id))) : '') + '. ' + ST.pro(p, 'He') + ' is ' + ST.age(p, now.day) + (p.ill ? ', and sick' : '') + '.'; }
      else if (p.will && P(p.will.m)) { out.done = true; out.line = 'The heir, ' + F.p(p.will.m) + ', has died, so the will settles nothing.'; }
      else { out.done = true; out.line = 'There is no will any more.'; }
    } else return null;
    return out;
  };
  // Every open story worth watching right now, most pressing first within each kind.
  ST.threads = (now) => {
    const T = ST.T, out = [], add = (key, score) => { if (out.some((x) => x.key === key)) return; const t = ST.thread(key, now); if (t && !t.done) { t.score = score; out.push(t); } };
    (T.cases || []).forEach((c) => { if ((c.st === 'open' || c.st === 'trial') && T.ei[c.ev] && ST.visible(T.ei[c.ev], now)) add('case:' + c.i, c.st === 'trial' ? 60 : 50); });
    for (let i = ST.T.E.length - 1; i >= 0 && ST.T.E[i].d >= now.day; i--) { const e = ST.T.E[i]; if (e.d !== now.day || ST.visible(e, now)) continue; if (e.k === 'wedding') add('eng:' + e.w[0] + ':' + e.w[1], 40); else if (e.k === 'birth') add('baby:' + e.w[1] + ':' + now.day, 30); }
    (T.todo || []).forEach((t) => { if (t.k === 'wedding' && t.d > now.day && P(t.a) && P(t.b) && P(t.a).dt === t.b && !(t.ev > 0 && T.ei[t.ev] && !ST.visible(T.ei[t.ev], now))) add('eng:' + t.a + ':' + t.b, 40); });
    T.live.forEach((id) => { const p = T.P[id]; if (p.preg && p.preg.due >= now.day) add('baby:' + id + ':' + p.preg.due, 30); });
    T.L.forEach((l) => { const b = l.biz; if (b && !b.pub && !b.closed && (b.cash < 0 || b.red >= 3)) add('biz:' + l.i, 30 + b.red); });
    const fs = {}; T.live.forEach((id) => { const p = T.P[id]; Object.keys(p.r).forEach((k) => { const o = P(+k); if (!p.r[k][4] || !o || !here(o)) return; const e = feudEv(p, o), key = Math.min(id, o.id) + ':' + Math.max(id, o.id); if (e && !fs[key]) fs[key] = e.d; }); });
    Object.keys(fs).sort((x, y) => fs[x] - fs[y] || (x < y ? -1 : 1)).slice(0, 12).forEach((k) => add('feud:' + k, 25));
    (T.R || []).filter((r) => !r.pub && !r.dead && !r.old && r.k !== 'health' && r.ab.some((id) => P(id) && here(P(id))) && (!T.ei[r.ev] || ST.visible(T.ei[r.ev], now)) && Object.keys(r.kn).length - r.ab.length >= 2)
      .sort((x, y) => y.born - x.born || x.i - y.i).slice(0, 12).forEach((r) => add('rumor:' + r.i, 28));
    T.live.forEach((id) => { const p = T.P[id]; if (p.will && P(p.will.m) && !P(p.will.m).d && (ST.age(p, now.day) >= 78 || p.ill) && (p.will.c.length || (p.will.m !== p.sp && p.kids.indexOf(p.will.m) < 0))) add('will:' + id, 26); });
    return out;
  };

  // ---- who to watch: a few people for someone new, each in the middle of something (stage 5).
  // One from each kind of open story, most pressing first, nobody already followed. Words only, from what is on record.
  ST.whoToWatch = (now, max) => {
    const T = ST.T, out = [], fol = T.follow || [], ok = (id) => id != null && id >= 0 && P(id) && here(P(id)) && ST.aliveAt(P(id), now) && ST.age(P(id), now.day) >= 16 && fol.indexOf(id) < 0 && !out.some((x) => x.id === id);
    const ts = ST.threads(now).slice().sort((x, y) => y.score - x.score), kinds = {};
    ts.forEach((t) => { (kinds[t.kind] = kinds[t.kind] || []).push(t); });
    const k = (t) => String(t.key).split(':').map(Number);
    const pickers = [
      ['eng', (t) => { const x = k(t), a = P(x[1]), b = P(x[2]); return ok(x[1]) ? { id: x[1], why: 'About to marry ' + fullAt(b) + '.', act: t.act } : ok(x[2]) ? { id: x[2], why: 'About to marry ' + fullAt(a) + '.', act: t.act } : null; }],
      ['biz', (t) => { const l = T.L[k(t)[1]], b = l.biz; if (ok(l.own)) return { id: l.own, why: 'Runs ' + ST.plName(l) + ', and it is losing money.', act: ['place', l.i] };
        const w = b.staff.filter(ok).map(P).sort((x, y) => y.job.since - x.job.since || x.id - y.id)[0]; return w ? { id: w.id, why: 'Works at ' + ST.plName(l) + ', which is losing money. Last hired, first to go.', act: ['place', l.i] } : null; }],
      ['baby', (t) => { const id = k(t)[1]; return ok(id) ? { id: id, why: 'Expecting a baby' + (t.sec ? '. Nobody has been told yet.' : '.'), sec: t.sec, act: t.act } : null; }],
      ['case', (t) => { const c = T.cases[k(t)[1]]; return c && c.st === 'trial' && ok(c.def) ? { id: c.def, why: 'Charged over the ' + CASE[c.k] + ', and waiting for trial.', act: ['case', c.i] } : null; }],
      ['feud', (t) => { const x = k(t), a = P(x[1]), b = P(x[2]), fe = feudEv(a, b), since = fe ? ' since ' + ST.year(fe.d) : ''; return ok(x[1]) ? { id: x[1], why: 'At odds with ' + fullAt(b) + since + '.', act: t.act } : ok(x[2]) ? { id: x[2], why: 'At odds with ' + fullAt(a) + since + '.', act: t.act } : null; }],
      ['will', (t) => { const id = k(t)[1]; return ok(id) ? { id: id, why: cap(ST.age(P(id), now.day) + ', and ' + he(P(id)) + ' has a will that will surprise people.'), sec: true, act: t.act } : null; }]
    ];
    pickers.forEach((pk) => { if (out.length >= (max || 4)) return; const list = kinds[pk[0]] || []; for (let i = 0; i < list.length; i++) { const r = pk[1](list[i]); if (r) { r.kind = pk[0]; out.push(r); return; } } });
    // Someone seriously ill, if there is still room.
    if (out.length < (max || 4)) { const sick = T.live.filter((id) => ok(id) && P(id).ill).sort((x, y) => x - y)[0]; if (sick != null) out.push({ id: sick, why: 'Seriously ill.', act: ['person', sick], kind: 'ill' }); }
    return out;
  };

  // ---- the first days: four doors into the sixty years before you came
  ST.doors = (now) => {
    const T = ST.T, out = [];
    let feud = null; T.live.forEach((id) => { const p = T.P[id]; Object.keys(p.r).forEach((k) => { const o = P(+k), e = o && p.r[k][4] ? T.ei[p.r[k][4]] : null; if (e && here(o) && (!feud || e.d < feud[0].d)) feud = [e, p, o]; }); });
    if (feud) out.push({ lbl: 'The oldest feud', t: fullAt(feud[1]) + ' and ' + fullAt(feud[2]) + ', at odds since ' + ST.year(feud[0].d) + '.', act: ['event', feud[0].i] });
    const wrong = (T.cases || []).filter((c) => c.wrong && !c.fixed && c.def != null && P(c.def)).pop(), cold = (T.cases || []).filter((c) => c.st === 'cold' && c.cu != null && c.cu >= 0 && P(c.cu)).pop();
    if (wrong) out.push({ lbl: 'A wrong conviction', t: fullAt(P(wrong.def)) + ' was convicted of the ' + CASE[wrong.k] + ' in ' + ST.year(wrong.d) + '. Nobody in town knows it was someone else.', act: ['case', wrong.i], sec: 1 });
    else if (cold) out.push({ lbl: 'A case that went cold', t: 'The ' + CASE[cold.k] + ' of ' + ST.year(cold.d) + ' was never solved. You can find out who did it.', act: ['case', cold.i], sec: 1 });
    let lore = null; (T.lore || []).forEach((l) => { const e = T.ei[l.ev]; if (e && (!lore || l.lv > lore[0].lv || (l.lv === lore[0].lv && e.d < lore[1].d))) lore = [l, e]; });
    if (lore) out.push({ lbl: 'The most retold story', t: '“' + ST.loreLine(lore[0]) + '”', act: ['event', lore[1].i] });
    const old = T.live.map(P).sort((x, y) => x.b - y.b || x.id - y.id)[0];
    if (old) out.push({ lbl: 'The oldest person in town', t: fullAt(old) + ', ' + ST.age(old, now.day) + '. ' + ST.originLine(old) + '.', act: ['person', old.id] });
    return out;
  };

  // ---- help wanted: jobs nobody in town can fill, and how long they have stood empty
  const LEFTJOB = { retired: 'retired', left: 'left town', college: 'left town', enlisted: 'left town', fired: 'was fired', laidoff: 'was laid off', jailed: 'went to jail', hired: 'took other work', commute: 'took other work', opened: 'took other work', promoted: 'was promoted', death: 'died' };
  ST.helpWanted = (now) => {
    const T = ST.T, out = [];
    Object.keys(T.need || {}).forEach((k) => {
      const l = T.L[+k], role = T.need[k]; if (!l || !l.biz || l.biz.closed || ST.rolesOpen(l).indexOf(role) < 0) return;
      // Who held the job last, and when they stopped. Dying years after retiring is not when the job came open.
      const ids = {}; T.P.forEach((p) => { if (p.last && p.last.pl === l.i && p.last.role === role && !(p.job && p.job.pl === l.i && p.job.role === role)) ids[p.id] = 1; });
      const got = {}; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (!ids[e.w[0]] || !LEFTJOB[e.k] || !ST.visible(e, now)) continue; const g = got[e.w[0]] = got[e.w[0]] || {}; if (e.k === 'death') { if (!g.d) g.d = e; } else if (!g.o) g.o = e; }
      let left = null; Object.keys(got).forEach((id) => { const e = got[id].o || got[id].d; if (!left || e.d > left.d) left = e; });
      out.push({ pl: l.i, role: role, ev: left ? left.i : 0, who: left ? left.w[0] : -1, how: left ? LEFTJOB[left.k] : '', since: left ? left.d : null, mo: left ? Math.max(0, Math.floor((now.day - left.d) / 30.4)) : 0, col: !!D.COLLEGE[role], away: !!(T.flags.hw && T.flags.hw[k]) });
    });
    return out.sort((x, y) => y.mo - x.mo || x.pl - y.pl);
  };
  ST.wantedLine = (w) => { const l = ST.T.L[w.pl], a = /^[aeiou]/.test(w.role) ? 'an ' : 'a '; return 'No ' + w.role + ' at ' + ST.plName(l) + (w.mo >= 24 ? ', ' + nw(Math.floor(w.mo / 12)) + ' years now.' : w.mo >= 12 ? ', more than a year now.' : w.mo >= 2 ? ', ' + ORDW[w.mo + 1] + ' month running.' : '. ' + cap(a) + w.role + ' is wanted.'); };

  // ---- where people stand on what the council has open
  // (S12-C, D36: a grown-up off the council stands where their view does, which talk moves; a council member votes their own.)
  ST.standOn = (p, k) => { const T = ST.T; if (ST.viewOf && T.council.seats.indexOf(p.id) < 0) { const v = ST.viewOf(p, k), d = Math.sign(v); return { s: v * 15, dir: d, view: v, why: d ? ST.stanceWhy(p, k, d, true) : 'could go either way' }; } const s = ST.stance(p, k) + (T.W && X.promiseLean ? X.promiseLean(p, k) : 0), dir = s > 10 ? 1 : s < -10 ? -1 : 0; return { s: s, dir: dir, why: dir ? ST.stanceWhy(p, k, dir, true) : 'could go either way' }; };
  ST.townSplit = (k) => {
    const out = { yes: 0, no: 0, torn: 0 }, wy = {}, wn = {}, top = (o) => Object.keys(o).sort((x, y) => o[y] - o[x] || (x < y ? -1 : 1))[0] || '';
    ST.T.live.map(P).filter((p) => ST.age(p) >= 18).forEach((p) => { const st = ST.standOn(p, k); if (st.dir > 0) { out.yes++; wy[st.why] = (wy[st.why] || 0) + 1; } else if (st.dir < 0) { out.no++; wn[st.why] = (wn[st.why] || 0) + 1; } else out.torn++; });
    out.whyYes = top(wy); out.whyNo = top(wn); return out;
  };

  // ---- what shaped a person, each mark traced to what caused it: ['event', id] or ['person', id]
  ST.shapedBy = (p, s) => {
    const T = ST.T, par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x), c = p.ch || {}, rem = (k) => { const i = ST.remembers(p, k); return i >= 0 && T.ei[i] ? ['event', i] : null; };
    const ok = (id) => id != null && id >= 0 && P(id), grown = p.b + 18 * 365.25;
    // Something that happened to a parent while p was growing up.
    const parEv = (ks) => { const e = lastEv((x) => ks.indexOf(x.k) >= 0 && x.d <= grown && x.w.some((id) => p.pa.indexOf(id) >= 0), null, p.b - 5 * 365); return e ? ['event', e.i] : null; };
    let m = /^(?:Lost|Never knew (?:his|her)) (father|mother)/.exec(s);
    if (m) { const q = par.find((x) => (x.sex === 'm') === (m[1] === 'father')); return q ? (q.dEv && T.ei[q.dEv] ? ['event', q.dEv] : ['person', q.id]) : null; }
    if (s === 'Raised without much') return rem('foreclosed') || rem('broke') || parEv(['foreclosed', 'broke', 'laidoff', 'layoffs', 'fired']);
    if (s === 'Grew up around drinking') { const q = par.find((x) => x.why && x.why.drinking > 0 && T.ei[x.why.drinking]); return q ? ['event', q.why.drinking] : parEv(['drinking', 'relapse', 'dui']) || (par.find((x) => x.drink >= 2) ? ['person', par.find((x) => x.drink >= 2).id] : null); }
    if (s === 'Parents split up') return rem('divorce') || parEv(['divorce']);
    if (s === 'Raised inside a feud') { for (let i = 0; i < par.length; i++) { const q = par[i], k = Object.keys(q.r).find((id) => q.r[id][4] && T.ei[q.r[id][4]]); if (k) return ['event', q.r[k][4]]; } return parEv(['feud']); }
    // Feuds and habits handed down (S7-C, R35): the feud that began it; the parent's event, else the parent.
    if (/^Raised to hate the /.test(s)) return p.why.ffr > 0 && !(p.d && !p.aw && T.day - p.d > ST.LONG) && T.ei[p.why.ffr] ? ['event', p.why.ffr] : parEv(['feud', 'killing']); // (the lighter save keeps no reasons of the long dead)
    m = /^(?:Like|Nothing like) (?:his|her) (mother|father)$/.exec(s);
    if (m) { if (!(p.d && T.day - p.d > ST.LONG) && p.why.like > 0 && T.ei[p.why.like]) return ['event', p.why.like]; const q = par.find((x) => (x.sex === 'm') === (m[1] === 'father')); return q ? ['person', q.id] : null; }
    if (/won it all/.test(s)) return rem('title');
    if (s === 'Remembers the flood') return rem('flood');
    if (s === 'One of the first to come') return T.foundEv != null && T.ei[T.foundEv] ? ['event', T.foundEv] : null;
    if (/^Came here/.test(s) && p.arr <= ST.dnum(T.founded, 3, 1) + 1) return T.foundEv != null && T.ei[T.foundEv] ? ['event', T.foundEv] : null;
    if (/^Came here/.test(s)) { const e = lastEv((x) => x.k === 'arrived' && Math.abs(x.d - p.arr) < 2 && x.w.some((id) => id === p.id || p.pa.indexOf(id) >= 0), null, p.arr - 2); return e && e.d <= p.arr + 1 ? ['event', e.i] : null; }
    if (s === 'Has never lived anywhere else') return p.bEv && T.ei[p.bEv] ? ['event', p.bEv] : null;
    if (/came back|came home/.test(s)) { const e = lastEv((x) => x.k === 'returned' && x.w.indexOf(p.id) >= 0, null, p.b); return e ? ['event', e.i] : null; }
    if (/^Taught by /.test(s)) { const e = lastEv((x) => x.k === 'lastshift' && x.w.indexOf(p.id) > 0, null, p.b); if (e) return ['event', e.i]; return ok(p.ment) ? ['person', p.ment] : null; }
    if (/^Had a gift for /.test(s)) { const k = Object.keys(ST.TALWORD || {}).find((x) => s.indexOf('for ' + ST.TALWORD[x]) >= 0), q = k && ST.talShow ? ST.talShow(p, k) : null; return q ? ['person', q.id] : null; }
    if (/^Best friends with/.test(s)) return ok(c.bf) ? ['person', c.bf] : null;
    if (/^Bullied by/.test(s)) return ok(c.bully) ? ['person', c.bully] : null;
    if (/believed in/.test(s)) return ok(c.teach) ? ['person', c.teach] : null;
    if (/class|school/.test(s)) { const r = ST.schoolRecord(p).find((x) => x.ev); return r ? ['event', r.ev] : null; }
    return null;
  };

  // ---- a school record: graduated, valedictorian, dropped out, college, the service
  ST.schoolRecord = (p) => {
    const T = ST.T, out = [], lo = p.b + 17 * 365.25, hi = p.b + 19.3 * 365.25, kid = p.arr - p.b < 17 * 365.25;
    let grad = null, guess = null, drop = null, coll = null, enl = null, dra = null, ran = null, war = null;
    for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i]; if (e.d < p.b + 12 * 365) break;
      // A class that names this person wins; otherwise the earliest class they were old enough for (the sim graduates at 17.55 or older).
      if (e.k === 'graduated' && e.d >= lo && e.d <= hi && (e.w.indexOf(p.id) >= 0 || (e.x && e.x.val === p.id))) grad = grad || e;
      else if (e.k === 'graduated' && e.d >= lo && e.d <= hi && kid && p.edu >= 1 && p.arr <= e.d && (e.d - p.b) / 365.25 >= 17.55) guess = e;
      else if (e.k === 'dropout' && e.w[0] === p.id) drop = e;
      else if (e.k === 'college' && e.w[0] === p.id) coll = e;
      else if (e.k === 'enlisted' && e.w[0] === p.id) enl = e;
      else if (e.k === 'drafted' && e.w[0] === p.id) dra = e; else if (e.k === 'ran' && e.w[0] === p.id) ran = e;
      else if ((e.k === 'warhome' || e.k === 'killedaway' || e.k === 'missing') && e.w[0] === p.id) war = war || e;
    }
    grad = grad || guess;
    if (grad) out.push({ t: 'Graduated in ' + ST.year(grad.d) + (grad.x && grad.x.val === p.id ? ', valedictorian of the class' : '') + (grad.x && grad.x.n > 1 ? ', one of ' + grad.x.n : ''), ev: grad.i });
    if (drop) out.push({ t: 'Left school at ' + ST.age(p, drop.d) + ', in ' + ST.year(drop.d), ev: drop.i });
    if (coll) out.push({ t: 'Went away to college in ' + ST.year(coll.d) + (p.edu === 2 ? ', and finished' : ''), ev: coll.i });
    else if (p.edu === 2 && ST.age(p) >= 22) out.push({ t: 'Went to college before coming here', ev: 0 });
    if (enl) out.push({ t: 'Joined the service in ' + ST.year(enl.d), ev: enl.i });
    // The draft and the war (S10-A, R68).
    const dn = dra ? ', number ' + p.dn : '';
    if (dra) out.push({ t: 'Drafted in ' + ST.year(dra.d) + (p.dn ? dn : ''), ev: dra.i });
    else if (ran) out.push({ t: 'Went to Canada in ' + ST.year(ran.d) + ' when the draft letter came', ev: ran.i });
    else if (p.dn) out.push({ t: 'Drew number ' + p.dn + ' in the draft lottery', ev: 0 });
    if (war) out.push({ t: war.k === 'killedaway' ? 'Killed in ' + fromW(war.x.war) : war.k === 'missing' ? 'Missing in ' + fromW(war.x.war) + ' since ' + ST.year(war.d) : 'Home from ' + fromW(war.x.war) + ' in ' + ST.year(war.d), ev: war.i });
    if (p.gp != null && p.st !== 'student') out.push({ t: (p.gp >= 3.5 ? 'An A student' : p.gp >= 2.7 ? 'A B student' : p.gp >= 1.8 ? 'A C student' : 'Struggled in school'), ev: 0 });
    return out;
  };

  // ---- the weather: the coming days the way the Ledger would print them, from how the weather really runs (sim3).
  // A forecast, not a promise: it can be wrong, as forecasts are.
  ST.forecast = (now, days) => {
    const T = ST.T, w = T.wx || {}, out = [], n = T.wxn; let a = w.a || 0, pw = 0;
    // Tomorrow was rolled a day early (S4-A): it is printed as it will be, and the guess for the days after starts there.
    const sure = n && n.d === now.day + 1 ? n : null;
    if (sure) { const c = ST.ymd(sure.d); a = sure.a || 0; pw = sure.wet ? 1 : 0; out.push({ d: sure.d, hi: sure.hi, lo: sure.lo, wet: sure.wet ? 100 : 0, sure: 1, word: { clear: 'Clear', cloud: 'Cloudy', fog: 'Fog', rain: 'Rain', storm: 'Thunderstorms', snow: 'Snow', ice: 'Freezing rain' }[sure.k] || 'Mostly dry' }); }
    for (let i = sure ? 2 : 1; i <= days; i++) {
      const d = now.day + i, c = ST.ymd(d), mean = 52 + 24 * Math.sin(2 * Math.PI * (c.doy - 110) / 365), base = 0.22 + (c.m >= 2 && c.m <= 5 ? 0.08 : 0);
      a *= 0.7; pw = i === 1 ? (w.wet ? 0.5 : base) : pw * 0.5 + (1 - pw) * base;
      const hi = Math.round(mean + 9 + a), lo = Math.round(mean - 9 + a * 0.8), snow = hi < 35, wet = Math.round(pw * 100);
      out.push({ d: d, hi: hi, lo: lo, wet: wet, word: wet >= 45 ? (snow ? 'Snow likely' : c.m >= 4 && c.m <= 8 ? 'Rain, maybe thunder' : 'Rain likely') : wet >= 30 ? 'A chance of ' + (snow ? 'snow' : 'rain') : hi > 88 ? 'Hot and dry' : 'Mostly dry' });
    }
    return out;
  };
  ST.storms = (now) => ST.T.E.filter((e) => (e.k === 'flood' || e.k === 'blizzard' || e.k === 'tornado' || e.k === 'drought' || e.k === 'wellsdry' || e.k === 'hailstorm') && ST.visible(e, now)).sort((x, y) => y.m - x.m || x.d - y.d);

  // ---- your footprint: a few moments are only written down for people you follow. When one of them is on record,
  // it is there because you were watching (sim2 and sim4 only record them for someone followed).
  ST.footprint = (e) => {
    if (!e || !e.x) return null;
    const sure = (e.k === 'breakup' && e.x.yrs != null && e.x.yrs < 0.4) || (e.k === 'commute' && e.x.mo != null && e.x.mo < 5) || (e.k === 'expecting' && e.m === 2);
    if (!sure) return null;
    const fol = ST.T.follow || [];
    return { who: e.w.filter((id) => id >= 0 && fol.indexOf(id) >= 0 && P(id)) };
  };

  // ---- what two people both still carry
  ST.sharedMem = (a, b) => {
    const T = ST.T, mb = {}; (b.mem || []).forEach((m) => { mb[m[0]] = m[1]; });
    // What happened to them, or to a few people, comes first. Things the whole town carries (a flood, a title) only fill in, two at most.
    const own = (e) => e.w.length > 0 && e.w.length <= 4 ? 1 : 0;
    const all = (a.mem || []).filter((m) => mb[m[0]] != null && T.ei[m[0]]).map((m) => ({ e: T.ei[m[0]], fa: m[1], fb: mb[m[0]] }))
      .sort((x, y) => own(y.e) - own(x.e) || Math.abs(y.fa) + Math.abs(y.fb) - Math.abs(x.fa) - Math.abs(x.fb) || y.e.d - x.e.d);
    let town = 0; return all.filter((x) => own(x.e) || ++town <= 2);
  };
  // ---- whose a thing was before its first hand on record, oldest first (only for what was in the family already): the likeliest
  // earlier keepers, a husband or wife who died first while it was in the house, or a dead parent grown when it came.
  ST.heirHands = (t) => {
    const out = [], h = t.hist[0], d = h[1]; if (h[2] !== 0) return out; let x = P(h[0]);
    for (let n = 0; n < 5; n++) {
      const end = x.d || ST.T.day;
      const sp = ST.spouses(x).late.map(P).filter((o) => o && o.d && o.d >= d && o.d <= end && o.id !== h[0] && out.indexOf(o) < 0).pop();
      const q = sp || x.pa.map((id) => (id >= 0 ? P(id) : null)).filter((o) => o && o.d && o.b < d - 18 * 365 && o.d <= end && out.indexOf(o) < 0).sort((u, v) => u.d - v.d).pop();
      if (!q) break; out.unshift(q); x = q;
    }
    return out;
  };

  // ---- a place's whole history, oldest first: [{ d, t, ev }]
  ST.placeHistory = (l, now) => {
    const T = ST.T, out = [];
    if (l.b) out.push({ d: l.b, t: l.b <= ST.dnum(T.founded, 3, 1) ? (l.yb ? 'Built in ' + l.yb + ', before the town had a name.' : 'Already standing when the town was founded.') : 'Built.', ev: 0 });
    T.E.forEach((e) => { if (e.p === l.i && e.m >= 2 && ST.visible(e, now)) out.push({ d: e.d, t: '', ev: e.i }); });
    return out;
  };
  // ---------- everyone remembers it differently, and words that stick (S17-B, D20, D28, D41) ----------
  // How a version of a fight, a wreck, a breakup or a divorce goes, in one sentence: whom it blames (an id, or -1) and how big it
  // is made (0 to 2). nm(id): what to call them.
  ST.verText = (e, b, s, nm) => {
    const x = e.x || {}, n = nm || ((id) => P(id).fn), B = b >= 0 ? n(b) : '', o = b < 0 ? -1 : b === e.w[0] ? e.w[1] : e.w[0], O = o != null && o >= 0 && P(o) ? n(o) : '', bp = b >= 0 ? P(b) : null, ad = bp && (e.d - bp.b) >= 6574;
    if (e.k === 'fight') return b < 0 ? 'They both wanted it. Nobody could say who swung first.' : s < 1 ? B + ' swung first.' : s < 2 ? B + ' came in looking for a fight, and swung first.' : B + ' swung first, and wouldn’t stop when ' + O + ' was down.';
    if (e.k === 'crash') return b < 0 && x.deer ? 'A deer ran out. Nobody could have stopped in time.' : b < 0 ? 'It was the road. Nobody could have held it.' : b !== e.w[0] ? B + ' stepped out without looking.' : s < 1 ? B + ' wasn’t watching the road.' : s < 2 ? B + ' was going much too fast.' : ad ? B + ' had been drinking.' : B + ' was showing off.';
    // Why it really ended, when it was a hard house, the drink or a child they lost (x.vr, sim14.js).
    if (e.k === 'divorce' && x.vr && s >= 2 && b >= 0) { const tr = e.x.v[e.x.tv]; if (tr[0] === b && x.vr === 'hard') return O + ' wasn’t safe in that house. ' + B + ' was the reason.'; if (tr[0] === b && x.vr === 'drink') return 'It was the drinking. ' + B + ' wouldn’t stop.'; }
    if (e.k === 'divorce' && x.vr === 'grief' && b < 0) return 'They lost a child, and they couldn’t find their way back to each other.';
    if (e.k === 'divorce' && x.why === 'chores' && b < 0) return 'One of them did everything in that house and the other one sat down. It wore out.';
    if (e.k === 'divorce') return b < 0 ? (x.k === 'jail' ? 'Nobody could wait that long.' : 'They wore each other out. It was nobody’s doing.') : s < 1 ? B + ' had stopped trying.' : s < 2 ? B + ' gave up on ' + O + '.' : B + ' was seeing somebody else.';
    return b < 0 ? 'It ran its course. Nobody did anything.' : s < 1 ? B + ' broke it off.' : s < 2 ? B + ' broke it off, and wouldn’t say why.' : ad ? B + ' had somebody else.' : B + ' was mean about it.';
  };
  // What really happened, for the player only. Somebody short of sleep did not just look away (S16-A).
  ST.verTruth = (e) => { const v = ST.vers(e); if (!v) return ''; const t = v[e.x.tv], p = P(e.w[0]); if (e.k === 'divorce' && e.x.vr === 'hard') { const h = P(t[0]), o = P(t[0] === e.w[0] ? e.w[1] : e.w[0]); return h.fn + ' hurt ' + o.fn + ' at home. ' + o.fn + ' got out.'; } return e.k === 'crash' && e.x.deer ? ST.verText(e, -1, 0) : e.k === 'crash' && e.x.drunk ? p.fn + ' was drunk.' : e.k === 'crash' && t[0] === p.id && (e.x.tired || e.x.aw) ? p.fn + ' had hardly slept, and wasn’t watching the road.' : ST.verText(e, t[0], t[1]); };
  // A line somebody is quoted on (T.qt), by its code and what it is about: a person's first name or a council question. day: when
  // it was said.
  ST.quoteText = (code, arg) => ST.adultW((Array.isArray(D.QUOTE[code]) ? D.QUOTE[code][(arg || 0) % D.QUOTE[code].length] : D.QUOTE[code] || '').replace('{0}', code[0] === 'r' ? (P(arg) ? P(arg).fn : 'them') : D.ISSUES[arg] || 'it'));
  // How a prediction or a promise turned out, in a sentence. how: closed, open, died, title, notitle, kept, broke.
  const TURNED = (q, how, ok, p) => {
    const c = q[0], He = ST.pro(p, 'He');
    return how === 'closed' ? (c === 'gone' ? 'It closed this week.' : c === 'ten' ? 'It just closed.' : 'It closed this week.') : how === 'open' ? (c === 'grand' ? 'Thirty years on, they can.' : c === 'ten' ? 'Ten years on, it is.' : 'That was five years ago, and it’s still open.') : how === 'died' ? 'It did.' : how === 'title' ? 'They did.' : how === 'notitle' ? 'They didn’t.' : how === 'kept' ? He + ' kept it.' : c === 'yes' ? 'On the night, ' + he(p) + ' voted against it.' : 'On the night, ' + he(p) + ' voted for it.';
  };
  ST.turned = TURNED;
  // The wrong thing a best man said (x.k).
  const DREAMT = { foreman: 'be foreman', shop: 'have a place of his own', seat: 'be on the council', leave: 'be a long way from here', farm: 'have a farm' };
  const TOASTT = {
    girl: (g, o) => 'It was mostly about ' + o + ', who ' + g + ' used to go with.', dui: (g) => 'He told everyone about the night ' + g + ' was arrested.', debt: (g) => 'He told everyone what ' + g + ' owes, and to whom.',
    ex: (g, o) => 'He called the bride ' + o + '. That was the first wife.', dad: (g, o) => 'He told everyone what ' + o + ' really thinks of ' + g + '.', slip: (g) => 'He told the story ' + g + ' had asked him not to tell.', work: (g) => 'He got onto ' + g + ' and jobs, and how many of them there have been.',
    fight: (g) => 'He acted out the fight ' + g + ' was in, both parts.', truck: (g) => 'He told everyone how ' + g + ' wrecked, with his hands for the headlights.', home: (g) => 'He said ' + g + '’s mother would be sorry to lose the rent.', first: (g, o) => 'He told ' + g + ' to hope it goes better than it did with ' + o + '.',
    dream: (g, o, dk) => 'He reminded everyone that ' + g + ' was going to ' + (DREAMT[dk] || 'do big things') + ' by now.', smoke: (g) => 'He asked who had bet on ' + g + ' staying off cigarettes.', wait: (g) => 'He said ' + g + ' should have waited a year.', school: (g) => 'He read out ' + g + '’s old report card. He had brought it.', drink: (g) => 'He toasted ' + g + ' and the bar tab, in that order.', long: () => 'He wouldn’t sit down.'
  };
  const TOASTW = (e, F) => { const x = e.x || {}, dr = P(e.w[1]).dr, k = TOASTT[x.k] && (x.to == null || P(x.to)) ? x.k : 'long'; return TOASTT[k](F.f(e.w[1]), x.to != null && P(x.to) ? F.p(x.to) : 'somebody else', dr ? dr.k : '').replace(/(^|\. )He /g, (m, a) => a + ST.pro(P(e.w[0]), 'He') + ' '); };
  const shopW = ST.shopW = (l, d) => (l.k === 'farm' ? 'the ' : '') + ST.plWord(l, d);
  // The same, for the wedding's own page (e.x.tt, e.x.to), in plain names.
  ST.toastW = (w) => { const T = ST.T, g = P(w.w[0]).sex === 'm' || P(w.w[1]).sex !== 'm' ? 0 : 1, f = (i) => P(i).fn; return TOASTW({ w: [w.x.bm, w.w[g], w.w[1 - g]], x: { k: w.x.tt, to: w.x.to } }, { f: f, p: (i) => ST.full(P(i)) }); };
  Object.assign(TXT, {
    predcheck: (e, F) => { const x = e.x, p = P(e.w[0]), l = x.q[0] === 'ten' && ST.T.L[x.q[1]] ? ' about ' + shopW(ST.T.L[x.q[1]], e.d) : ''; return (x.pr ? 'The Ledger looked it up. ' : '') + (ST.year(e.d) === x.y ? 'Earlier this year ' : 'In ' + x.y + ', ') + F.p(p.id) + ' said' + l + ', “' + ST.quoteText(x.q[0], x.q[1]) + '” ' + TURNED(x.q, x.how, x.ok, p); },
    toast: (e, F) => F.p(e.w[0]) + '’s toast at the wedding of ' + F.p(e.w[1]) + ' and ' + F.p(e.w[2]) + ' went wrong. ' + TOASTW(e, F)
  });
  Object.assign(CAT, { predcheck: 'town', toast: 'love' });
  // ---------- what a person keeps not saying (S17-C, D30) ----------
  // How long, in words: "nine days", "three weeks", "seven months", "four years".
  const NW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], longW = (d) => { const n = (v, w) => (NW[v] || v) + ' ' + w + (v === 1 ? '' : 's'); return d < 14 ? n(Math.max(1, Math.round(d)), 'day') : d < 60 ? n(Math.round(d / 7), 'week') : d >= 350 && d < 400 ? 'a year' : d < 700 ? n(Math.round(d / 30.44), 'month') : n(Math.round(d / 365.25), 'year'); };
  ST.longW = longW;
  const monthOf = (d) => MONTHS[ST.ymd(d).m];
  // What they said at last, and what the other one said back: [line, reply]. Two or three ways each, by a hash.
  const TOLDW = {
    laid: (x, a, b, m, now, far) => x.how === 'job' ? [['I was out of work for a while. I didn’t know how to say it.', 'I found the lunch box, ' + a + '. It was never empty.'], ['I start somewhere new Monday. I’ve been out of work since ' + m + '.', 'I wondered when you’d say so.']]
      : x.how === 'late' ? [['I was going to tell you.', 'I had to hear it at the store, ' + a + '. From somebody I don’t even like.'], ['I didn’t want you to worry.', 'Everybody at the store knew but me.']]
      : far ? [['They let me go. In ' + m + '.', m + '. ' + a + ', it’s ' + now + '.'], ['There isn’t any job. There hasn’t been since ' + m + '.', 'Then where have you been going every morning?']]
      : [['They let me go.', 'When?', 0], ['I lost my job, ' + b + '.', 'I know something’s wrong when you wash the car twice. We’ll manage.']],
    ill: (x, a, b, m, now, far) => x.how === 'last' ? [['The doctor told me in ' + m + '. I didn’t want it to be all we talked about.', 'I know. I found the letter. I was waiting for you.'], ['I’ve known since ' + m + ', ' + b + '.', 'You should have let me carry some of it.']]
      : [['It isn’t going to get better. The doctor told me' + (far ? ' in ' + m : ' straight out') + '.', 'Why didn’t you say?', 1], ['I didn’t tell you all of what the doctor said.', 'Sit down. Tell me now.']],
    baby: (x, a, b, m) => x.how === 'show' ? [['I was going to tell you.', a + ', I can count.'], ['There’s something I should have said.', 'I know. You’ve been putting that sweater on in August.', 2]]
      : [['We’re going to have a baby.', 'How long have you known?', 1], ['I went to the clinic, ' + b + '. We’re having a baby.', 'I have to sit down. Do I have to sit down?'], ['I’m having a baby.', 'Say that again.']],
    lost: () => [['There was going to be a baby. I lost it. I never told you.', 'You went through that by yourself?'], ['We almost had a baby. I didn’t know how to say it.', 'You could have told me. You can tell me now.']],
    debt: (x, a, b, m, now, far, no) => no ? [['The bank said no.' + (far ? ' In ' + m + '.' : ''), 'And you’ve been carrying that around by yourself?'], ['I asked the bank for money. They turned me down.', 'What did we need the money for, ' + a + '?']]
      : [['I borrowed some money. I didn’t want to say.', 'How much?', 0], ['We owe somebody money, ' + b + '.', 'We, or you?']],
    shop: (x, a, b, m, now, far) => [['The shop is losing money' + (far ? '. It has been since ' + m : '') + '.', 'I do the wash, ' + a + '. I’ve seen what’s in your pockets.'], ['I haven’t brought anything home from the shop. I told you I had.', 'How long can we go on like that?'], ['I don’t know if I can keep the doors open, ' + b + '.', 'Then we’ll sit down and look at it. Tonight.']],
    smoke: (x, a, b) => x.how === 'show' ? [['I was going to tell you.', 'I can smell it, ' + a + '. I could smell it last week.'], ['It’s only the one.', 'It’s in the curtains, ' + a + '.']] : [['I’m smoking again.', 'I know. I was waiting for you to say it.'], ['I started again, ' + b + '. I’m sorry.', 'Then you’ll quit again. You know how.']],
    leave: (x, a, b) => [['I don’t want to live here all my life. I never have.', 'Where would we go?'], ['I used to think I’d be gone from here by now.', 'And then you met me.'], ['Do you ever think about living somewhere else?', 'No. Do you, ' + a + '?']],
    sorry: (x, a, b) => [['I was wrong. I’ve been trying to say it for ' + (x.d < 14 ? 'days' : x.d < 60 ? 'weeks' : 'months') + '.', 'I know. I could hear you trying.'], ['I’m sorry. For what I said.', 'Me too. Pass me that towel.'], ['I’m no good at this, ' + b + '. I’m sorry.', 'That’ll do.']],
    ring: (x, a, b, m, now, far) => [['I’ve had this in my pocket' + (far ? ' since ' + m : ' for weeks') + '.', 'I know. You kept patting it. Yes.'], ['I had a speech. I forgot all of it.', 'Yes, ' + a + '.'], ['Will you?', 'I thought you’d never get around to it. Yes.']]
  };
  ST.toldLines = (e) => {
    const T = ST.T, x = e.x || {}, a = P(e.w[0]), b = P(e.w[1]), d0 = e.d - (x.d || 0), th = T.ei[(e.c || [])[0]], L0 = TOLDW[x.k] ? TOLDW[x.k](x, a.fn, b.fn, monthOf(d0), monthOf(e.d), x.d > 45 && x.d < 330, th && th.k === 'loandenied') : [];
    const mo = ST.ymd(e.d).m, L = L0.filter((l) => !(l[2] === 2 && (mo < 5 || mo > 8)) && !(/washed? the car/.test(l[1]) && (mo < 3 || mo > 9))), l = L[Math.floor(ST.hashK(T.seed, e.w[0], e.d, 'told') * L.length)] || L0[0]; return l && [l[0], l[2] === 2 ? l[1].replace('August', monthOf(e.d)) : l[1]];
  };
  // What it is about, after "never told Pam": the plan's {k}.
  const NEVERW = {
    ill: (a, b, m) => 'how bad it was. ' + ST.pro(a, 'He') + ' had known since ' + m, baby: () => 'there was a baby coming', lost: () => 'about the baby they lost', laid: () => 'about being out of work', debt: () => 'about the money', sorry: () => '', ring: () => '',
    shop: () => 'that the shop was losing money', smoke: () => 'about the cigarettes', leave: (a) => 'that ' + he(a) + ' had always wanted to get out of this town'
  };
  // What the other one heard from somebody else, when it came out that way (how 'late').
  const LATEW = { laid: (a) => 'that ' + a.fn + ' was out of work', ill: (a) => 'how sick ' + a.fn + ' is', baby: () => 'about the baby', lost: () => 'about the baby they lost', debt: () => 'about the money', shop: () => 'that the shop was losing money', smoke: (a) => 'that ' + a.fn + ' was smoking again', leave: (a) => 'that ' + a.fn + ' wants to get out of this town' };
  Object.assign(TXT, {
    toldat: (e, F) => {
      const x = e.x, l = ST.toldLines(e), a = F.p(e.w[0]), b = F.p(e.w[1]); if (!l) return a + ' told ' + b + ' something at last.';
      const lead = x.how === 'late' ? b + ' heard ' + (LATEW[x.k] ? LATEW[x.k](P(e.w[0])) : 'it') + ' from somebody else, before ' + a + ' said a word.' : x.how === 'show' ? a + ' didn’t have to tell ' + b + ' in the end.' : x.k === 'sorry' ? a + ' said it to ' + b + ' at last.' : x.k === 'ring' ? a + ' asked ' + b + ' at last.' : a + ' told ' + b + (x.d > 20 ? ', after ' + longW(x.d) + '.' : '.');
      return lead + ' “' + l[0] + '” “' + l[1] + '”';
    },
    nevertold: (e, F) => {
      const x = e.x, a = P(e.w[0]), A = F.p(e.w[0]), b = F.p(e.w[1]);
      return x.k === 'sorry' ? A + ' never told ' + b + ' ' + he(a) + ' was sorry.' : x.k === 'ring' ? A + ' never asked ' + b + '. The ring is still where ' + he(a) + ' hid it.' : A + ' never told ' + b + ' ' + (NEVERW[x.k] ? NEVERW[x.k](a, P(e.w[1]), ST.ymd(e.d - x.d).y === ST.ymd(e.d).y ? monthOf(e.d - x.d) : monthOf(e.d - x.d) + ' of ' + ST.year(e.d - x.d)) : 'something') + '.';
    }
  });
  Object.assign(CAT, { toldat: 'family', nevertold: 'loss' });
  { const dr0 = TXT.dredged; TXT.dredged = (e, F, T) => (e.x && e.x.q ? 'At candidates’ night, ' + F.p(e.w[0]) + ' read ' + F.p(e.w[1]) + ' ' + ST.pro(P(e.w[1]), 'his') + ' own words from ' + (ST.year(e.d) === e.x.y ? 'earlier that year' : e.x.y) + ': “' + ST.quoteText(e.x.q[0], e.x.q[1]) + '”' : dr0(e, F, T)); }
  // What somebody is quoted on, the newest first: [{ t, y, ev, heard, how 1 it came true, -1 it didn't, 0 nothing to check yet or ever }].
  // The coach's big words come every year, so they are one row: n how often, ok and no how often it did and didn't, y0 the first.
  ST.saidBy = (p) => {
    const L = (ST.T.qt || []).filter((q) => q[0] === p.id && ST.T.ei[q[4]]).map((q) => ({ t: ST.quoteText(q[1], q[2][0]), c: q[1], k: q[6], y: ST.year(q[3]), y0: ST.year(q[3]), d: q[3], ev: q[4], heard: q[5], how: q[7] === -1 ? 1 : q[7] === -2 ? -1 : 0, open: q[7] >= 0 && (q[6] === 'pred' || q[6] === 'promise') ? 1 : 0, n: 1, ok: q[7] === -1 ? 1 : 0, no: q[7] === -2 ? 1 : 0 })).sort((a, b) => b.d - a.d), out = [];
    L.forEach((x) => { const o = out.find((y) => y.c === x.c && (x.c === 'team' || (x.t === y.t && x.how === y.how && x.open === y.open))); if (!o) { out.push(x); return; } o.n++; o.ok += x.ok; o.no += x.no; o.y0 = Math.min(o.y0, x.y); o.heard = Math.max(o.heard, x.heard); });
    return out;
  };

  // Grown-up content (S1-A): every quote and diary line goes through W.adult, so with it off strong words become mild ones.
  {
    const q0 = ST.quote, d0 = ST.diary;
    ST.quote = (p) => ST.adultW(q0(p));
    ST.diary = (p, day, now) => { const o = d0(p, day, now); if (ST.W && ST.W.soft && ST.W.soft()) o.forEach((x) => { if (x && typeof x.t === 'string') x.t = ST.adultW(x.t); }); return o; };
  }
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
