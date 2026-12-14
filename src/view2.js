// Small Town: words for the deeper layers. New kinds of events, diaries, legends, and the extra lines
// in a relationship's story (childhood, debts, promises, things said).
(function (ST) {
  'use strict';
  const D = ST.D, P = ST.P, here = ST.here, HH = ST.HH, X = ST.X, TXT = ST.TXT, CAT = ST.CATMAP, num = ST.num, list = ST.list;
  const his = (p) => (p.sex === 'm' ? 'his' : 'her'), him = (p) => (p.sex === 'm' ? 'him' : 'her'), he = (p) => (p.sex === 'm' ? 'he' : 'she');
  const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CRIME = { theft: 'theft', burglary: 'burglary', arson: 'arson' }, CASE = { theft: 'missing money', burglary: 'break-in', arson: 'fire' };
  ST.CRIME = CRIME; ST.CASEWORD = CASE;
  const said = (e) => { const b = P(e.w[1]); return D.SAID[e.x.sd].replace(/\{1f\}/g, b.fn).replace(/\{1his\}/g, his(b)).replace(/\{1he\}/g, he(b)); };
  ST.saidLine = (e) => (e.x && e.x.sd != null && P(e.w[0]) ? P(e.w[0]).fn + ' ' + said(e) + '.' : '');
  const oldArgue = TXT.argue, oldFire = TXT.fire, oldElection = TXT.election, oldAnnounce = TXT.announce;
  const promText = (pr) => (pr ? (pr[1] > 0 ? 'push through ' : 'stop ') + D.ISSUES[pr[0]] : '');
  Object.assign(TXT, {
    argue: (e, F, T) => oldArgue(e, F, T) + (e.x.sd != null ? ' ' + F.f(e.w[0]) + ' ' + said(e) + '.' : ''),
    fire: (e, F, T) => (e.x.saved ? 'Fire broke out at ' + (e.x.name || (e.w.length ? 'the ' + ST.LN(e.w[0]) + ' home on ' + T.L[e.p].st : 'a house on ' + T.L[e.p].st)) + '.' + (e.x.cause === 'suspicious' ? ' Nobody could say how it started.' : ' The cause was ' + e.x.cause + '.') : oldFire(e, F, T)),
    election: (e, F, T) => oldElection(e, F, T) + (e.x.prom ? ' ' + F.f(e.w[0]) + ' ran on a promise to ' + promText(e.x.prom) + '.' : ''),
    announce: (e, F, T) => oldAnnounce(e, F, T) + (e.x.prom ? ' ' + (P(e.x.mayor).sex === 'm' ? 'He' : 'She') + ' promises to ' + promText(e.x.prom) + '.' : ''),
    expecting: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' are expecting a baby in ' + MONTHS[e.x.mo] + '.',
    low: (e, F) => F.p(e.w[0]) + ' hasn’t been ' + (P(e.w[0]).sex === 'm' ? 'himself' : 'herself') + ' lately, and is keeping away from people.',
    hurt: (e, F) => F.p(e.w[0]) + ' lost two fingers to the line at the mill.',
    unfit: (e, F) => F.p(e.w[0]) + ' couldn’t work the line anymore and was let go.',
    fading: (e, F) => F.p(e.w[0]) + '’s memory has started to go.',
    wander: (e, F) => F.p(e.w[0]) + ' was found walking Creek Rd at three in the morning.' + (e.w[1] != null ? ' ' + F.p(e.w[1]) + ' drove ' + him(P(e.w[0])) + ' home.' : ''),
    will: (e, F) => F.p(e.w[0]) + '’s will left ' + (e.x.house ? 'the house and ' : '') + 'most of what there was to ' + F.p(e.w[1]) + '.' + (e.x.cut ? ' ' + list(e.w.slice(2).map((id) => F.f(id))) + ' got nothing.' : ''),
    heirloom: (e, F) => F.p(e.w[0]) + ' wanted ' + e.x.thing + '. ' + F.p(e.w[1]) + ' kept it.',
    soldtruck: (e, F) => F.p(e.w[0]) + ' sold the ' + e.x.mk + ' to cover the bills.',
    loan: (e, F) => F.p(e.w[0]) + ' lent ' + F.p(e.w[1]) + ' $' + num(e.x.amt) + '.',
    repaid: (e, F) => F.p(e.w[0]) + ' paid ' + F.p(e.w[1]) + ' back the $' + num(e.x.amt) + '.',
    unpaid: (e, F) => F.p(e.w[0]) + ' asked ' + F.p(e.w[1]) + ' about the $' + num(e.x.amt) + '. It did not go well.',
    brokeword: (e, F) => { const k = e.x.pk, a = F.p(e.w[0]), b = e.w[1] != null ? F.p(e.w[1]) : ''; return k === 'sober' ? a + ' had promised ' + b + ' the drinking was over.' : k === 'keep' ? a + ' had promised ' + b + ' to keep ' + e.x.name + ' going.' : k === 'job' ? a + ' had told ' + b + ' that ' + e.x.name + ' would be ' + (P(e.w[1]).sex === 'm' ? 'his' : 'hers') + ' someday.' : k === 'vote' ? a + (e.x.dir > 0 ? ' voted against ' + D.ISSUES[e.x.k] + ' after running on it.' : ' voted for ' + D.ISSUES[e.x.k] + ' after promising to stop it.') : a + ' broke a promise to ' + b + '.'; },
    groupnew: (e, F) => (e.x.k === 'vfd' ? 'The town formed a volunteer fire department, with ' + F.p(e.w[0]) + ' as chief.' : e.x.k === 'league' ? 'Little League started up, with ' + F.p(e.w[0]) + ' coaching.' : e.x.k === 'lodge' ? F.p(e.w[0]) + ' and a few others chartered the Lodge.' : F.p(e.w[0]) + ' started ' + e.x.n + '.'),
    groupend: (e) => e.x.n.replace(/^./, (c) => c.toUpperCase()) + ' stopped meeting' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + '.',
    grouplead: (e, F, T) => { const g = T.G[e.x.g]; return F.p(e.w[0]) + ' took over as ' + (g.k === 'vfd' ? 'fire chief' : g.k === 'choir' ? 'choir director' : g.k === 'league' ? 'Little League coach' : 'head of ' + D.GROUPS[g.k].n) + '.'; },
    dropped: (e, F) => F.p(e.w[0]) + ' was quietly dropped from ' + e.x.n + '.',
    saved: (e, F) => 'The volunteers got there in time. ' + F.p(e.w[0]) + ' went in first.',
    burglary: (e, F, T) => 'Someone broke into the ' + ST.LN(e.w[0]) + ' home on ' + T.L[e.p].st + ' and took $' + num(e.x.amt) + '.',
    questioned: (e, F) => F.p(e.w[0]) + ' was questioned about the ' + CASE[e.x.k] + '.',
    charged: (e, F) => F.p(e.w[0]) + ' was charged with ' + CRIME[e.x.k] + '.',
    verdict: (e, F) => (e.x.guilty ? 'A jury found ' + F.p(e.w[0]) + ' guilty of ' + CRIME[e.x.k] + ', ' + e.x.g + ' to ' + (e.x.n - e.x.g) + '.' : 'A jury cleared ' + F.p(e.w[0]) + ' of ' + CRIME[e.x.k] + '.'),
    cold: (e) => 'The ' + CASE[e.x.k] + ' case went cold.',
    confess: (e, F) => F.p(e.w[0]) + ' confessed to the ' + CASE[e.x.k] + '. ' + F.p(e.w[1]) + ' had been convicted of it.',
    dropout: (e, F) => F.p(e.w[0]) + ' quit school.',
    honor: (e, F) => 'Honor roll: ' + list(e.w.map((id) => F.p(id)).concat(e.x.n > e.w.length ? [(e.x.n - e.w.length) + ' more'] : [])) + '.',
    play: (e, F) => F.p(e.w[0]) + ' played the lead in the school play.',
    budget: (e) => (e.x.net < 0 ? 'The town ended the year $' + num(-e.x.net) + ' in the red.' : 'The town ended the year $' + num(e.x.net) + ' ahead.'),
    cuts: (e, F) => 'The town cut a ' + e.x.role + ' to balance the budget. ' + F.p(e.w[0]) + ' was let go.',
    newstreet: (e) => 'The town paved ' + e.x.n + ' and laid out ' + e.x.lots + ' new lots.',
    emptied: (e) => e.x.n + ' of the ' + e.x.of + ' houses on ' + e.x.st + ' now stand empty.',
    tradition: (e) => 'The town kept ' + e.x.n + ' for the ' + ord(e.x.yrs) + ' year.',
    spent: (e) => 'The town spent $' + num(e.x.amt) + ' on ' + e.x.on + '.',
    nplant: (e) => 'The plant in Milford closed.' + (e.x.n ? ' ' + e.x.n + (e.x.n === 1 ? ' person' : ' people') + ' from here worked there.' : ''),
    nplantopen: () => 'The plant in Milford reopened.',
    nnews: (e) => e.x.t,
    rivalry: (e, F, T) => { const st = Math.abs(e.x.st); return T.name.split(' ')[0] + (e.x.win ? ' beat ' : ' lost to ') + e.x.n + ', ' + e.x.us + ' to ' + e.x.them + (e.x.broke ? (e.x.win ? ', for the first time in ' + (e.x.broke + 1) + ' years' : ', ending a ' + e.x.broke + '-year run') : st >= 2 ? ', ' + st + ' years running' : '') + '.'; },
    llseason: (e) => 'Little League finished ' + e.x.w + ' and ' + e.x.l + '.',
    cantata: (e) => e.x.n + ' voices sang the Christmas cantata.',
    visit: (e, F) => F.p(e.w[0]) + ' came home for Christmas.'
  });
  Object.assign(CAT, { expecting: 'family', low: 'loss', hurt: 'loss', unfit: 'work', fading: 'loss', wander: 'loss', will: 'family', heirloom: 'family', soldtruck: 'money', loan: 'money', repaid: 'money', unpaid: 'money', brokeword: 'trouble', groupnew: 'town', groupend: 'town', grouplead: 'town', dropped: 'gossip', saved: 'town', burglary: 'trouble', questioned: 'trouble', charged: 'trouble', verdict: 'trouble', cold: 'trouble', confess: 'trouble', dropout: 'school', honor: 'school', play: 'school', budget: 'money', cuts: 'money', newstreet: 'town', emptied: 'town', tradition: 'town', nplant: 'work', nplantopen: 'work', nnews: 'town', rivalry: 'school', llseason: 'school', cantata: 'town', visit: 'family', spent: 'town' });

  // ---- names, with the nickname people actually use
  ST.nameOf = (p) => (p.nk ? p.fn + ' “' + p.nk + '” ' + p.ln : p.fn + ' ' + p.ln);
  const oldJob = ST.jobLine;
  ST.jobLine = (p) => { if (!p.d && p.aw && !p.jail && ['to find work', 'the city', 'nowhere to live', 'after the divorce', 'after losing the house'].indexOf(p.awWhy) >= 0) return 'Moved to ' + (ST.hash(p.id, 7, 7) < 0.45 ? ST.T.N.name : 'the city') + ' in ' + ST.year(p.aw); return oldJob(p); };
  // Where a circle meets, if this person's circle is meeting right now.
  ST.meetAt = (p, c, hour) => { const T = ST.T; if (!p.g || !T.G) return null; for (let i = 0; i < p.g.length; i++) { const g = T.G[p.g[i]]; if (g && !g.gone && X.meets(g, c, hour)) { const pl = X.gplace(g); if (pl >= 0) return { pl: pl, act: D.GROUPS[g.k].act, g: g.i }; } } return null; };
  ST.groupName = (g) => D.GROUPS[g.k].n.replace(/^./, (c) => c.toUpperCase());
  ST.groupWhen = (g) => { const d = D.GROUPS[g.k], DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']; return (d.dow.length >= 5 ? 'Weekday mornings' : (d.first ? 'First ' + DAYS[d.dow[0]].slice(0, -1) + ' of the month' : DAYS[d.dow[0]])) + ' at ' + ST.clock(d.hr) + (d.mo ? (d.mo.length === 1 ? ', in ' + MONTHS[d.mo[0]] : ', ' + MONTHS[d.mo[0]] + ' to ' + MONTHS[d.mo[d.mo.length - 1]]) : ''); };

  // ---- what people say happened, against what did
  // A second legend of the same kind (another fire, another flood) gets its own telling, and a third names its year,
  // so no two legends share a quote.
  const LORE2 = {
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
  const loreSet = (l) => {
    const T = ST.T, e = T.ei[l.ev]; if (!e || !D.LORE[e.k]) return null;
    const same = (T.lore || []).filter((x, i, a) => T.ei[x.ev] && T.ei[x.ev].k === e.k && a.findIndex((y) => y.ev === x.ev) === i).map((x) => T.ei[x.ev]).sort((a, b) => a.d - b.d), n = Math.max(0, same.indexOf(e));
    const w = e.k === 'fire' ? (e.x && e.x.name) || (e.w.length && P(e.w[0]) ? 'the ' + P(e.w[0]).ln + ' place' : 'that house') : '';
    const set = (n === 0 || !LORE2[e.k] ? D.LORE[e.k] : LORE2[e.k]).map((x) => x.replace(/\{w\}/g, w).replace(/^./, (c) => c.toUpperCase()));
    return n >= 2 ? set.map((x) => 'The one in ’' + String(ST.year(e.d)).slice(2) + ': ' + x.charAt(0).toLowerCase() + x.slice(1)) : set;
  };
  ST.loreLine = (l) => { const set = loreSet(l); return set ? set[Math.min(2, l.lv - 1)] : ''; };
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
    (T.D || []).forEach((d) => { if (!((d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id))) return; const L = P(d.a).fn, Bo = P(d.b).fn; add(L + ' lent ' + Bo + ' $' + num(d.amt) + ' in ' + ST.year(d.d) + '. ' + (d.paid ? 'It was paid back.' : d.bad ? 'It was never paid back.' : 'It hasn’t been paid back yet.'), d.ev); });
    const oa = a.d || b.d ? 0 : X.owes(a, b), ob = a.d || b.d ? 0 : X.owes(b, a);
    if (oa) add(A + ' owes ' + B + ' ' + (oa > 1 ? 'more than one favor.' : 'a favor.')); if (ob) add(B + ' owes ' + A + ' ' + (ob > 1 ? 'more than one favor.' : 'a favor.'));
    (T.W || []).forEach((w) => { if (w.k === 'vote' || w.k === 'pay' || !((w.a === a.id && w.b === b.id) || (w.a === b.id && w.b === a.id))) return; const pa = P(w.a).fn, pb = P(w.b).fn; const what = w.k === 'sober' ? 'to stop drinking' : w.k === 'home' ? 'to come home for Christmas' : w.k === 'keep' ? 'to keep ' + w.x.name + ' going' : w.k === 'job' ? 'that ' + w.x.name + ' would be ' + (P(w.b).sex === 'm' ? 'his' : 'hers') + ' someday' : ''; if (what) add(pa + ' promised ' + pb + ' ' + what + '. ' + (w.st === 1 ? 'Kept.' : w.st === 2 ? 'Broken.' : 'Still standing.'), w.bev || w.ev); });
    for (let i = T.E.length - 1, n = 0; i >= 0 && n < 2; i--) { const e = T.E[i]; if (e.k === 'argue' && e.x.sd != null && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0) { n++; add('What was said in ' + ST.year(e.d) + ': ' + P(e.w[0]).fn + ' ' + D.SAID[e.x.sd].replace(/\{1f\}/g, P(e.w[1]).fn).replace(/\{1his\}/g, his(P(e.w[1]))).replace(/\{1he\}/g, he(P(e.w[1]))) + '.', e.i); } }
    const inlaw = (x, y) => x.kids.some((k) => P(k).sp === y.id);
    if (inlaw(a, b)) add(B + ' married ' + A + '’s ' + (P(a.kids.find((k) => P(k).sp === b.id)).sex === 'm' ? 'son' : 'daughter') + '.' + (ST.aff(a, b) < -12 ? ' ' + A + ' has never warmed to ' + him(b) + '.' : ''));
    else if (inlaw(b, a)) add(B + ' is ' + A + '’s ' + (b.sex === 'm' ? 'father' : 'mother') + '-in-law.');
    if (a.g && b.g) a.g.forEach((gi) => { if (b.g.indexOf(gi) >= 0 && T.G[gi] && !T.G[gi].gone) add('Both are in ' + D.GROUPS[T.G[gi].k].n + '.'); });
  };

  // ---- a diary: the day as this person would write it down. Returns [{t, wrong}].
  const FP = {
    birth: (e, p) => (e.w[0] === p.id ? '' : 'The baby came. ' + P(e.w[0]).fn + '. I have never been so tired or so sure of anything.'),
    death: (e, p) => P(e.w[0]).fn + ' is gone. I don’t know what to write.',
    funeral: (e, p) => 'We buried ' + P(e.w[0]).fn + ' today. ' + (e.x && e.x.n >= 60 ? 'The church was full.' : e.x && e.x.n >= 25 ? 'A good number came.' : 'Not many came.'),
    wedding: () => 'Married. It still doesn’t sound like a word that’s about me.',
    engaged: (e, p, o) => 'It’s settled. ' + (o ? o.fn : 'We') + ' and me.',
    dating: (e, p, o) => (o ? o.fn : 'Someone') + '. I don’t know what this is yet.',
    breakup: (e, p, o) => 'It’s over with ' + (o ? o.fn : 'us') + '. Fine. It’s fine.',
    divorce: () => 'It’s final. I signed where they said to sign.',
    laidoff: (e) => 'They let me go today.' + (e.x.yrs >= 2 ? ' ' + e.x.yrs + ' years.' : ''),
    fired: () => 'Fired. I won’t give them the satisfaction of writing more than that.',
    hired: (e) => 'I start as ' + e.x.role + ' on Monday.',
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
    loan: (e, p, o) => (e.w[0] === p.id ? 'Lent ' + (o ? o.fn : 'them') + ' some money. Told nobody.' : (o ? o.fn : 'Someone') + ' lent me money. I’ll pay it back. I will.'),
    verdict: (e, p) => (e.w[0] === p.id ? (e.x.guilty ? 'Guilty, they said.' : 'They let me go. Half the town still thinks I did it.') : 'Jury duty. We voted. I hope we got it right.'),
    charged: () => 'They think it was me.',
    questioned: () => 'The police came by with questions. People saw the car out front.',
    dropped: (e, p) => (e.w[0] === p.id ? 'Nobody told me not to come. They just stopped telling me when.' : ''),
    confront: (e, p) => (e.w[0] === p.id ? (e.x.true ? 'I asked. It’s true.' : 'I asked. I was wrong, and I can’t unsay it.') : 'It all came out tonight.'),
    will: (e, p) => (e.w[1] === p.id ? 'The house is mine now. I didn’t ask for it.' : e.w.indexOf(p.id) >= 2 ? 'Nothing. Not a dish. I see how it was.' : ''),
    expecting: () => 'We’re telling people now.',
    graduated: () => 'Graduated. Everybody keeps asking what’s next.',
    visit: (e, p) => (e.w[0] === p.id ? 'Home for Christmas. My room is exactly the same.' : P(e.w[0]).fn + ' came home. The whole house felt different.'),
    election: (e, p) => (e.w[0] === p.id ? 'I won.' : e.x.lose === p.id ? 'I lost. Shook hands and went home.' : ''),
    brokeword: (e, p) => (e.w[0] === p.id ? 'I said I wouldn’t. I did.' : 'I was promised. I should have known better.')
  };
  // A small moment told by someone in it: "{0} brought {1} a pie" becomes "Shelby brought me a pie" in the diary of {1}.
  const VERB1 = { is: 'am', has: 'have', was: 'was', seems: 'seem', does: 'do', 'doesn’t': 'don’t', 'isn’t': 'am not', 'hasn’t': 'haven’t' };
  ST.firstPerson = (e, p) => {
    const i = e.w.indexOf(p.id), other = (j) => (P(e.w[+j]) ? P(e.w[+j]).fn : 'someone');
    let t = e.x.t;
    if (i < 0) return ST.text(e);
    if (i > 0 && /never say it out loud/.test(t)) return null;
    const me = '\\{' + i + 'f?\\}';
    // "{0} and {1} went fishing" -> "Rob and I went fishing"
    t = t.replace(new RegExp('^\\{(\\d)f?\\} and \\{(\\d)f?\\}'), (m, x, y) => (+x === i ? other(y) + ' and I' : +y === i ? other(x) + ' and I' : m));
    t = t.replace(new RegExp(me + '’s', 'g'), 'my');
    // as the one doing it (at the start, or after "but", "until", "and" or a full stop): "I", and the verb to match
    t = t.replace(new RegExp('(^|\\. |\\bbut |\\buntil |\\band )' + me + ' (\\S+)', 'g'), (m, pre, v) => pre + 'I ' + (VERB1[v] || v));
    t = t.replace(new RegExp(me, 'g'), 'me');
    t = t.replace(/\{(\d)f?\}/g, (m, j) => other(j));
    if (e.w.length === 1 || /^I /.test(t)) t = t.replace(/\b(him|her)self\b/g, 'myself').replace(/\b(his|her) own\b/g, 'my own').replace(/\blet (him|her)\./, 'let me.');
    t = t.replace(/\bI have kept (his|her) word/, 'I have kept my word');
    t = t.replace(/ and I (.*) between them\./, ' and I $1 between us.');
    if (/^I /.test(t)) t = t.replace(/ and (now )?has /, ' and $1have ').replace(/ and is /, ' and am ');
    return 'Today: ' + t.replace(/^My\b/, 'my');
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
    // who they ran into
    const seen = {}; let met = null;
    for (let hr = 7; hr <= Math.min(hour, 21) && !met; hr += 2) { const w = ST.whereIs(p, day, hr); if (w.pl < 0 || w.act === 'at home' || w.act === 'asleep' || seen[w.pl]) continue; seen[w.pl] = 1; const k = Object.keys(p.r).find((id) => { const q = P(+id); return here(q) && Math.abs(p.r[id][0]) > 30 && ST.whereIs(q, day, hr).pl === w.pl && ST.hash(p.id, +id, day) < 0.6; }); if (k) met = [P(+k), p.r[k], T.L[w.pl]]; }
    // The lines turn over a day at a time, so the same thing is not written twice in one week.
    const vary = (list, salt) => list[(Math.floor(ST.hash(p.id, salt, 5) * list.length) + day) % list.length];
    if (met) out.push({ t: met[1][4] ? met[0].fn + ' ' + met[0].ln + ' was at ' + ST.plName(met[2]) + '. ' + vary(['I left.', 'We didn’t look at each other.', 'I stayed anyway. I was there first.'], 21)
      : met[1][0] > 0 ? vary(['Saw ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.', 'Ran into ' + met[0].fn + ' at ' + ST.plName(met[2]) + '.', met[0].fn + ' was at ' + ST.plName(met[2]) + '.', 'Sat with ' + met[0].fn + ' a while at ' + ST.plName(met[2]) + '.'], 22) + ' ' + (met[1][0] > 60 ? vary(['Best part of the day.', 'We talked longer than I meant to.', 'I don’t know what I’d do without ' + him(met[0]) + '.', 'Laughed until my side hurt.', 'Made my whole week.'], 23) : vary(['Good to see ' + him(met[0]) + '.', 'We caught up.', 'Nothing new, but it was nice.', 'Talked about nothing much.', 'Said we should get together. We always say that.'], 23))
      : met[0].fn + ' was at ' + ST.plName(met[2]) + '. ' + vary([met[2].k === 'church' ? 'I kept my eyes on the hymnal.' : /diner|cafe|bar/.test(met[2].k) ? 'I kept my eyes on my plate.' : 'I kept my eyes down.', 'I nodded. That was all.', 'I have nothing to say to ' + him(met[0]) + '.'], 24) });
    // the ordinary middle of the day
    const a = ST.age(p, day), dow = c.dow, hbs = Object.keys(p.hb || {});
    const term = c.m !== 5 && c.m !== 6 && c.m !== 7;
    if (p.job && dow >= 1 && dow <= 5 && hour >= 16 && ST.hash(p.id, day, 31) < 0.3) out.push({ t: vary(['Long day at work.', 'Work was work.', 'Slow day at ' + ST.plName(T.L[p.job.pl]) + '. Watched the clock.', 'Busy at ' + ST.plName(T.L[p.job.pl]) + '. Didn’t sit down once.', n[3] < 35 ? 'I don’t know how much longer I can do this job.' : 'Good day at work. I’m good at this.', 'Somebody said thank you at work today. It stayed with me.', 'Ate lunch standing up again.'], 32) });
    else if (p.st === 'student' && a >= 10 && dow >= 1 && dow <= 5 && term && hour >= 15 && ST.hash(p.id, day, 31) < 0.3) out.push({ t: vary(['School was boring.', 'Test today. I think I did okay.', 'Got called on and didn’t know the answer.', X.subject(p) + ' was the only good part of today.', p.ch && p.ch.bully >= 0 && P(p.ch.bully) ? P(p.ch.bully).fn + ' wouldn’t leave me alone again.' : 'Ate lunch with the usual table.'], 32) });
    if (hbs.length && hour >= 21 && ST.hash(p.id, day, 33) < 0.22) { const k = vary(hbs, 34); out.push({ t: vary(['Lost the whole evening to ' + D.HOBBY[k].toLowerCase() + '. No regrets.', D.HOBBY[k] + ' tonight. ' + (p.hb[k] > 60 ? 'I’m getting good.' : 'Still not much good at it.'), 'Got an hour of ' + D.HOBBY[k].toLowerCase() + ' in before bed.', 'Wanted to get to the ' + D.HOBBY[k].toLowerCase() + ' all day. Finally did.'], 35) }); }
    const gs = (p.g || []).map((i) => T.G[i]).filter((g) => g && !g.gone && X.meets(g, c));
    if (gs.length && hour >= (D.GROUPS[gs[0].k].hr || 19) + 2) { const gh = D.GROUPS[gs[0].k].hr || 19, when = gh >= 17 ? ' tonight' : gh >= 12 ? ' this afternoon' : ' this morning'; const gn = D.GROUPS[gs[0].k].n, GN = gn.replace(/^./, (x) => x.toUpperCase()); if (ST.hash(p.id, day, 35) < 0.6) out.push({ t: vary([GN + when + '. Everybody was there.', GN + when + '. I needed that.', 'Went to ' + gn + '. Same faces. I like that.', GN + when + '. Mostly talk, which is the point.', 'Almost skipped ' + gn + '. Glad I didn’t.', GN + when + '. Somebody brought something good to eat.', GN + when + '. Same as ever.'], 36) }); }
    const bad = (T.D || []).find((d) => d.a === p.id && !d.paid && P(d.b) && !P(d.b).d);
    if (bad && ST.hash(p.id, day, 37) < 0.12) out.push({ t: P(bad.b).fn + ' still hasn’t paid me back. ' + vary(['I haven’t said anything.', 'I’m not going to ask again.', 'I should never have lent it.'], 38) });
    const owe = (T.D || []).find((d) => d.b === p.id && !d.paid && !d.bad && P(d.a) && !P(d.a).d);
    if (owe && ST.hash(p.id, day, 39) < 0.12) out.push({ t: 'I still owe ' + P(owe.a).fn + '. ' + vary(['I think about it every day.', 'Next month. I keep saying next month.'], 40) });
    const feud = Object.keys(p.r).find((id) => p.r[id][4] && P(+id) && !P(+id).d);
    if (feud && ST.hash(p.id, day, 41) < 0.1) out.push({ t: vary(['Thought about ' + P(+feud).fn + ' today. Still angry.', 'I’m not the one who should apologize to ' + P(+feud).fn + '.', 'Somebody mentioned ' + P(+feud).fn + '. I changed the subject.'], 42) });
    const kidAway = p.kids.map(P).find((k) => k && k.aw && !k.d);
    if (kidAway && ST.hash(p.id, day, 43) < 0.1) out.push({ t: vary([kidAway.fn + ' hasn’t called in a while.', 'Wonder what ' + kidAway.fn + ' is doing tonight.', 'Wrote to ' + kidAway.fn + '. Didn’t mail it yet.'], 44) });
    if (h && h.pets.length && ST.hash(p.id, day, 45) < 0.1) out.push({ t: vary([hour >= 20 ? h.pets[0].n + ' slept on my feet all evening.' : h.pets[0].n + ' followed me from room to room.', h.pets[0].k === 'dog' ? 'Walked ' + h.pets[0].n + ' twice today.' : h.pets[0].n + ' sat in the window all day.', h.pets[0].n + ' got into the trash again.', h.pets[0].n + ' is getting gray around the face.', 'Gave ' + h.pets[0].n + ' the end of my sandwich.'], 46) });
    // what they believe, right or wrong: written down the day it is on their mind
    const kns = ST.knows(p).filter((k) => !k.own), kn = kns.length && ST.hash(p.id, day, 47) < 0.2 ? kns[Math.floor(ST.hash(p.id, day, 48) * kns.length)] : null;
    if (kn) out.push({ t: vary(['They say ', 'I heard ', 'People are saying ', 'Word is '], 49) + ST.rumorText(kn.r, kn.ver).replace(/^The /, 'the ') + '. ' + vary(['I always thought so.', 'I didn’t want to believe it.', 'I don’t know what to think.', 'I’m not repeating it.', 'I told ' + (p.sp >= 0 && P(p.sp) && !P(p.sp).d ? P(p.sp).fn : 'nobody') + '.'], 50), wrong: kn.wrong ? 1 : 0 });
    // how the day sat
    const s = ST.hash(p.id, day, 9);
    let end = '';
    if (p.grief > 60) end = vary(['The house is too quiet.', 'Set out two cups again without thinking.', 'People mean well. I wish they’d stop asking how I am.', 'Couldn’t face the store. Ate crackers.', 'I talked out loud to nobody today.', 'Some days are easier. This wasn’t one.', 'Went through a drawer of old things. Shouldn’t have.'], 51);
    else if (p.low) end = hour >= 12 ? vary(['Didn’t get out of bed until noon. Told everyone I was fine.', 'Didn’t answer the phone.', 'Let the dishes sit another day.', 'I keep saying I’ll feel better tomorrow.', 'Everything takes so long.', 'Sat in the kitchen with the lights off.', 'Told them I had a cold.'], 52) : 'Can’t get myself out of bed.';
    else if (X.hasCond(p, 'mem') && s < 0.6) end = vary(['I wrote this down so I’d remember it. I can’t think what it was.', 'Lost the keys. They were in my hand.', 'Somebody said I already told them that.', 'Couldn’t think of the word for spoon.', 'I keep a list now. Lost the list.'], 53);
    else if (n[1] < 25) end = vary(['Counted the money again. It doesn’t change.', 'Didn’t open the mail.', 'Put back the good coffee at the store.', 'Made it to the end of the week. Barely.', 'Worked it out on paper three ways. Same answer.'], 54);
    else if (n[0] < 30) end = vary(['Didn’t sleep. Again.', 'Up at three, staring at the ceiling.', 'Tired all day. Tired now.', 'Dozed off in the chair at supper.', 'So tired I could cry.'], 55);
    else if (n[2] < 22) end = vary(['Nobody called today.', 'Talked to the cashier longer than she wanted.', 'Ate supper with the TV on so it wasn’t so quiet.', 'Waved at the mailman. That was it.', 'Thought about calling somebody. Didn’t.'], 56);
    else if (p.preg && p.preg.due - day < 140) end = vary([hour >= 19 ? 'The baby kicked all through supper.' : 'The baby is kicking already this morning.', 'Can’t see my feet anymore.', 'Painted the little room yellow. Safe color.', 'Everybody wants to touch my belly. I let them.', 'Ate pickles standing up at the counter.', 'Couldn’t get comfortable all day.'], 58);
    else if (p.preg && !p.preg.told) end = vary(['Sick again this morning. Nobody knows yet.', 'Almost said something at supper. Didn’t.', 'Tired all the time. I think I know why.', 'Keeping it to ourselves a while longer.'], 59);
    else if (!out.length && hour < 18) end = hour < 10 ? 'Early yet.' : 'Nothing much so far today.';
    else if (!out.length) end = wx && wx.k === 'snow' ? 'Quiet. Snowed all day.' : vary(['Nothing happened today. I’m not complaining.', 'Same as yesterday.', 'A good day. I should write those down too.', 'Quiet. I like quiet.', 'Nothing to write. That’s fine.', 'Ordinary day. Ordinary is good.', 'Can’t think of a thing to put down.'], 57);
    if (end) out.push({ t: end });
    return out;
  };
  // A line for what weighs on them, including the new things that can.
  const oldQuote = ST.quote;
  ST.quote = (p) => {
    const m = p.hc ? p.hc.find((c) => c[0] === 'mem') : null;
    if (m && m[2] >= 2 && p.wid != null && P(p.wid)) return 'Is ' + P(p.wid).fn + ' home yet? ' + (p.sex === 'm' ? 'She' : 'He') + ' said ' + (p.sex === 'm' ? 'she' : 'he') + '’d be home by now.';
    if (p.low && ST.hash(p.id, ST.T.day >> 3, 4) < 0.7) return 'I’m fine. I’m just tired.';
    // Only once she has told people, and "any day now" only in the last weeks.
    if (p.preg && p.preg.told && ST.hash(p.id, ST.T.day >> 3, 5) < 0.6) return p.preg.due - ST.T.day < 21 ? 'Any day now. Everybody keeps telling me how to do it.' : 'Due in ' + MONTHS[ST.ymd(p.preg.due).m] + '. Everybody has advice. Everybody.';
    if (p.why && p.why.guilt != null && ST.T.ei[p.why.guilt] && ST.hash(p.id, ST.T.day >> 3, 6) < 0.5) return 'I don’t sleep much. Don’t ask me why.';
    return oldQuote(p);
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
