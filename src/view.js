// Small Town: turning the simulation into words. What happened, where everyone is right now, what they'd say,
// how they feel, why something happened and what it led to. No screen code here.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, P = ST.P, here = ST.here, HH = ST.HH;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  ST.MON = MON; ST.DOW = DOW;
  ST.dateStr = (day, long) => { const c = ST.ymd(day); return (long ? DOW[c.dow] + ' · ' : '') + MON[c.m] + ' ' + c.d + ', ' + c.y; };
  ST.clock = (h, m) => (h % 12 === 0 ? 12 : h % 12) + (m != null ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm');
  const ageAt = (p, day) => ST.age(p, day != null ? day : ST.T.day);
  const his = (p) => (p.sex === 'm' ? 'his' : 'her'), him = (p) => (p.sex === 'm' ? 'him' : 'her'), he = (p) => (p.sex === 'm' ? 'he' : 'she');
  const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const list = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  ST.num = num; ST.list = list;
  ST.visible = (e, now) => e.d < now.day || (e.d === now.day && e.h <= now.hour);
  ST.aliveAt = (p, now) => !p.d || p.d > now.day || (p.d === now.day && (p.dh || 0) > now.hour);

  // ---- places by name
  ST.plName = (l) => {
    if (!l) return 'out of town';
    if (l.n) return l.n;
    const T = ST.T;
    if (l.k === 'home') { if (l.hh.length) return 'the ' + ST.hhName(T.H[l.hh[0]]) + ' home'; return l.ab ? 'an abandoned house' : l.was.length ? 'the old ' + l.was[l.was.length - 1] + ' place' : 'an empty house'; }
    if (l.k === 'farm') return 'the ' + (l.was[l.was.length - 1] || 'old') + ' farm';
    return 'an empty lot';
  };
  ST.plKind = (l) => (l.k === 'home' ? 'Home' : l.k === 'lot' ? 'Empty lot' : D.BIZ[l.k] ? D.BIZ[l.k].label.replace(/^./, (c) => c.toUpperCase()) : { hall: 'Town hall', church: 'Church', clinic: 'Clinic', police: 'Police', bank: 'Bank', library: 'Library and post office', school: 'School', park: 'Park', cemetery: 'Cemetery', trailer: 'Trailer park', apts: 'Apartments' }[l.k] || l.k);

  // ---- what happened, in a sentence. F.p(id) writes a person's name (plain, or as a link on screen).
  const PLAIN = { p: (id, label) => { const p = P(id); return label || (p ? p.fn + ' ' + p.ln : 'someone'); }, f: (id) => { const p = P(id); return p ? p.fn : 'someone'; } };
  const whyLeft = { 'to find work': 'to find work', 'the city': 'for the city', 'nowhere to live': 'because there was nowhere to live', 'after the divorce': 'after the divorce', 'after losing the house': 'after losing the house', orphaned: 'to live with relatives', 'gone after jail': 'after jail' };
  const pair = (e, F) => { const a = P(e.w[0]), b = P(e.w[1]); const nm = (x, o) => (x.ln === o.ln && x.ln !== x.bn ? F.p(x.id, x.fn + ' ' + x.bn) : F.p(x.id)); return nm(a, b) + ' and ' + nm(b, a); };
  const fam = (e, F) => (e.w.length > 2 ? 'The ' + P(e.w[0]).ln + ' family' : list(e.w.map((id) => F.p(id))));
  const pn = (e, T) => (e.x && e.x.pn) || ST.plName(T.L[e.p]);
  const TXT = {
    founded: (e, F, T) => e.x.n + ' people came to work the new mill, and ' + T.name + ' was founded.',
    birth: (e, F) => F.p(e.w[0]) + ' was born to ' + F.p(e.w[1]) + (e.w[2] != null ? ' and ' + F.p(e.w[2]) : '') + (e.x && e.x.after != null ? ', named for ' + F.p(e.x.after) : '') + '.',
    death: (e, F) => { const c = e.x.c; return F.p(e.w[0]) + (c === 'in their sleep' ? ' died in ' + his(P(e.w[0])) + ' sleep at ' + e.x.a : ' died at ' + e.x.a + (c.indexOf('the ') === 0 || c.indexOf('a ') === 0 || c.indexOf('an ') === 0 ? (/wreck|fall|accident|fight|flood|fire|tornado|cold/.test(c) ? ' in ' : ' of ') + c : ' of ' + c)) + '.'; },
    funeral: (e, F) => 'About ' + e.x.n + ' people came to bury ' + F.p(e.w[0]) + '.',
    dating: (e, F) => pair(e, F) + ' started going together.',
    breakup: (e, F) => pair(e, F) + ' broke up' + (e.x.yrs >= 1 ? ' after ' + Math.round(e.x.yrs) + (Math.round(e.x.yrs) === 1 ? ' year' : ' years') : '') + '.',
    engaged: (e, F) => pair(e, F) + ' got engaged.',
    wedding: (e, F) => pair(e, F) + ' were married.',
    affair: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' began seeing each other in secret.',
    told: (e, F) => F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' what people were saying.',
    confront: (e, F) => (e.x.true ? F.p(e.w[0]) + ' confronted ' + F.p(e.w[1]) + ' about the affair. It was true.' : F.p(e.w[0]) + ' accused ' + F.p(e.w[1]) + ' of an affair. The story was wrong.'),
    stayed: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' decided to stay together.',
    divorce: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' divorced' + (e.x.yrs > 0 ? ' after ' + e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') : '') + '.',
    slander: (e, F) => F.p(e.w[0]) + ' found out ' + (e.w[1] != null ? F.p(e.w[1]) + ' had been spreading' : 'someone had spread') + ' a false story about ' + him(P(e.w[0])) + '.',
    argue: (e, F, T) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' argued about ' + e.x.t + (e.p != null && e.p >= 0 && T.L[e.p].n ? ' at ' + T.L[e.p].n : '') + '.',
    feud: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' stopped speaking to each other.',
    peace: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' made peace.',
    favor: (e, F) => F.p(e.w[0]) + ' did ' + F.p(e.w[1]) + ' a good turn.',
    help: (e, F) => F.p(e.w[0]) + ({ ill: ' sat with ' + F.p(e.w[1]) + ' through a bad week', grief: ' brought supper to ' + F.p(e.w[1]) + ' all week', broke: ' quietly covered a bill for ' + F.p(e.w[1]), snow: ' dug ' + F.p(e.w[1]) + ' out after the storm' }[e.x.k] || ' helped ' + F.p(e.w[1])) + '.',
    hired: (e, F, T) => F.p(e.w[0]) + ' was hired as ' + e.x.role + ' at ' + pn(e, T) + (e.x.mo >= 4 ? ' after ' + e.x.mo + ' months out of work' : '') + '.',
    commute: (e, F) => F.p(e.w[0]) + ' took a job at ' + e.x.what + ' in ' + e.x.town + (e.x.mo >= 4 ? ' after ' + e.x.mo + ' months out of work' : '') + '.',
    laidoff: (e, F, T) => (e.x.k === 'commute' ? F.p(e.w[0]) + ' lost the job at ' + e.x.what + ' in ' + e.x.town + '.' : e.x.k === 'closed' ? F.p(e.w[0]) + ' lost ' + his(P(e.w[0])) + ' job when ' + pn(e, T) + ' closed.' : F.p(e.w[0]) + ' was laid off from ' + pn(e, T) + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + '.'),
    layoffs: (e, F) => 'The mill laid off ' + e.x.n + ' workers.',
    fired: (e, F, T) => F.p(e.w[0]) + ' was fired from ' + pn(e, T) + '.',
    promoted: (e, F, T) => F.p(e.w[0]) + ' was made ' + e.x.role + ' at ' + pn(e, T) + '.',
    retired: (e, F, T) => F.p(e.w[0]) + ' retired' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + (e.x.role === 'owner' ? ' from running ' : ' as ' + e.x.role + ' at ') + pn(e, T) + '.',
    opened: (e, F, T) => (e.x.type === 'farm' ? F.p(e.w[0]) + ' took over the old ' + (e.x.was || '') + ' farm.' : F.p(e.w[0]) + ' opened a ' + D.BIZ[e.x.type].label + ', ' + pn(e, T) + (e.x.was ? ', in the old ' + e.x.was + ' building' : '') + '.'),
    closed: (e) => e.x.name + ' closed' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + ({ noheir: ' with no one to take it over', fire: ' after the fire', tornado: ' after the tornado', left: '' }[e.x.k] || '') + '.',
    tookover: (e, F, T) => (e.x.how === 'bought' ? F.p(e.w[0]) + ' bought ' + (e.x.was || pn(e, T)) + ' from the ' + P(e.w[1]).ln + ' family' + (e.x.was ? ' and renamed it ' + pn(e, T) : '') + '.' : F.p(e.w[0]) + ' took over ' + pn(e, T) + ' from ' + F.p(e.w[1]) + '.'),
    millsold: () => 'The mill was sold to an outside company.',
    expand: () => 'The mill added a second line and started hiring.',
    millclosed: (e) => 'The mill shut its doors after ' + e.x.yrs + ' years. ' + e.x.n + ' people lost their jobs in one day.',
    millreopen: (e, F) => 'The mill reopened' + (e.w.length ? ' under ' + F.p(e.w[0]) : ' under new owners') + '.',
    broke: (e, F) => 'The ' + P(e.w[0]).ln + ' household fell behind on its bills.',
    foreclosed: (e, F) => (e.x.own ? 'The bank took the ' + P(e.w[0]).ln + ' house.' : 'The ' + P(e.w[0]).ln + ' family was evicted.'),
    boughthome: (e, F, T) => fam(e, F) + ' bought ' + (e.x.was ? 'the old ' + e.x.was + ' place' : 'a house') + ' on ' + T.L[e.p].st + '.',
    builthome: (e, F, T) => fam(e, F) + ' built a house on ' + T.L[e.p].st + '.',
    movedout: (e, F) => F.p(e.w[0]) + ' moved into a place of ' + his(P(e.w[0])) + ' own.',
    movedin: (e, F) => F.p(e.w[0]) + ' moved in with ' + F.p(e.w[1]) + '.' + (e.x && e.x.home ? ' The family moved into the old house.' : e.x && e.x.sold ? ' The old house was sold.' : ''),
    inherit: (e, F, T) => F.p(e.w[0]) + ' moved into the family home on ' + T.L[e.p].st + '.',
    orphans: (e, F) => F.p(e.w[e.w.length - 1]) + ' took in ' + list(e.w.slice(0, -1).map(F.f)) + '.',
    left: (e, F) => (e.x.fam && e.x.n > 1 ? 'The ' + (P(e.w[0]) ? P(e.w[0]).ln : '') + ' family left town ' + (whyLeft[e.x.why] || '') + (e.x.yrs >= 3 ? ' after ' + e.x.yrs + ' years' : '') + '.' : F.p(e.w[0]) + ' left town ' + (whyLeft[e.x.why] || e.x.why) + '.'),
    college: (e, F) => F.p(e.w[0]) + ' left for college.',
    enlisted: (e, F) => F.p(e.w[0]) + ' enlisted and shipped out.',
    returned: (e, F) => list(e.w.map((id) => F.p(id))) + ' came home ' + ({ 'after college': 'from college', 'after the service': 'from the service', 'after the funeral': 'to stay after the funeral', 'to look after family': 'to look after family', home: '' }[e.x.why] || '') + (e.x.yrs >= 3 ? ' after ' + e.x.yrs + ' years away' : '') + '.',
    arrived: (e, F, T) => (e.x.role ? F.p(e.w[0]) + ' came to town as the new ' + e.x.role + '.' : (e.x.n > 1 ? 'The ' + P(e.w[0]).ln + ' family' : F.p(e.w[0])) + ' moved into ' + (e.x.was ? 'the old ' + e.x.was + ' place' : T.L[e.p].k === 'home' ? 'a house' : pn(e, T)) + ' on ' + T.L[e.p].st + '.'),
    graduated: (e, F) => e.x.n + (e.x.n === 1 ? ' senior' : ' seniors') + ' graduated. ' + F.p(e.x.val) + ' was valedictorian.' + (e.x.away ? ' ' + (e.x.away === e.x.n ? 'All' : e.x.away) + ' of them ' + (e.x.away === 1 && e.x.n !== 1 ? 'is' : 'are') + ' leaving town.' : ''),
    drinking: (e, F) => F.p(e.w[0]) + ' started drinking hard.',
    sober: (e, F) => F.p(e.w[0]) + ' quit drinking.',
    relapse: (e, F) => F.p(e.w[0]) + ' started drinking again.',
    dui: (e, F) => F.p(e.w[0]) + ' was picked up for drunk driving.',
    crash: (e, F) => F.p(e.w[0]) + ' wrecked at Main and Church' + (e.x.drunk ? ', drunk' : '') + (e.w[1] != null ? ', hitting ' + F.p(e.w[1]) : '') + '.' + (e.x.dead != null ? ' ' + F.f(e.x.dead) + ' was killed.' : ''),
    fight: (e, F, T) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' came to blows at ' + pn(e, T) + '.',
    killing: (e, F) => F.p(e.w[0]) + ' killed ' + F.p(e.w[1]) + ' in a fight outside the bar.',
    theft: (e, F, T) => F.p(e.w[0]) + ' stole $' + num(e.x.amt) + ' from ' + pn(e, T) + '.',
    arrest: (e, F) => F.p(e.w[0]) + ' was arrested for theft.',
    embezzle: (e, F, T) => F.p(e.w[0]) + ' was caught taking $' + num(e.x.amt) + ' from ' + pn(e, T) + '.',
    jailed: (e, F) => F.p(e.w[0]) + (e.x.mo >= 200 ? ' was sent to prison.' : ' was sent to the county jail for ' + e.x.mo + ' months.'),
    released: (e, F) => F.p(e.w[0]) + ' came home from jail.',
    vandal: (e, F) => F.p(e.w[0]) + ' vandalized ' + e.x.what + '.',
    diagnosed: (e, F) => F.p(e.w[0]) + ' was diagnosed with ' + e.x.k + '.',
    recovered: (e, F) => F.p(e.w[0]) + ' was given a clean bill of health.',
    millaccident: (e, F) => F.p(e.w[0]) + ' was killed in an accident at the mill.',
    fire: (e, F, T) => 'Fire destroyed ' + (e.x.name || (e.w.length ? 'the ' + P(e.w[0]).ln + ' home on ' + T.L[e.p].st : 'a house on ' + T.L[e.p].st)) + '. ' + (e.x.cause === 'suspicious' ? 'Nobody could say how it started.' : 'The cause was ' + e.x.cause + '.'),
    flood: (e) => (e.x.levee ? 'The creek rose, and the levee held.' : 'The creek flooded Creek Rd and the trailer park.'),
    rescue: (e, F) => F.p(e.w[0]) + ' pulled ' + F.p(e.w[1]) + ' out of the flood water.',
    blizzard: (e) => 'A blizzard dropped ' + e.x.inches + ' inches and shut the town for two days.',
    tornado: (e) => 'A tornado tore through town and destroyed ' + e.x.n + (e.x.n === 1 ? ' building' : ' buildings') + (e.x.siren ? '.' : '. There was no warning.'),
    drought: () => 'A dry summer ruined the crops.',
    fundraiser: (e) => 'First Church raised $' + num(e.x.amt) + ' for the families.',
    recession: () => 'Hard times arrived. Orders dried up across the county.',
    recovery: () => 'Business picked up again.',
    bypassprop: () => 'The state announced plans for a highway bypass around town.',
    bypassbuilt: () => 'The bypass opened, and traffic stopped coming down Main St.',
    bypasscancel: () => 'The state dropped the bypass.',
    dollaropen: () => 'A Dollar Barn opened on Main St.',
    vote: (e) => 'The council ' + (e.x.pass ? 'approved ' : 'voted down ') + D.ISSUES[e.x.k] + ', ' + (e.x.pass ? e.x.ay.length + ' to ' + e.x.nay.length : e.x.nay.length + ' to ' + e.x.ay.length) + (e.x.n > 1 ? (e.x.pass ? ' on the ' + ord(e.x.n) + ' try' : ' again') : '') + '.',
    seat: (e, F) => F.p(e.w[0]) + ' was appointed to the council.',
    mayor: (e, F) => F.p(e.w[0]) + ' became mayor.',
    announce: (e, F) => list(e.w.map((id) => F.p(id))) + ' announced ' + (e.w.length > 1 ? 'runs' : 'a run') + ' for council.' + (e.x.mayor >= 0 ? ' ' + F.p(e.x.mayor) + ' is running for mayor.' : ''),
    election: (e, F) => (e.x.changed ? F.p(e.w[0]) + ' was elected mayor' + (e.x.lose >= 0 ? ', ' + e.x.mv + ' to ' + e.x.lv + ', over ' + F.p(e.x.lose) : '') + '.' : F.p(e.w[0]) + ' was re-elected mayor' + (e.x.lose >= 0 ? ', beating ' + F.p(e.x.lose) + ' ' + e.x.mv + ' to ' + e.x.lv : ' unopposed') + '.') + (e.x.inn.length ? ' New on the council: ' + list(e.x.inn.filter((id) => id !== e.w[0]).map((id) => F.p(id))) + '.' : '').replace(' New on the council: .', ''),
    game: (e, F, T) => T.name.split(' ')[0] + (e.x.us > e.x.them ? ' beat ' : ' lost to ') + e.x.opp + ', ' + e.x.us + ' to ' + e.x.them + '.',
    homecoming: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' were crowned at homecoming.',
    season: (e) => 'The team finished ' + e.x.w + ' and ' + e.x.l + '.',
    title: (e) => 'The team won the conference title, finishing ' + e.x.w + ' and ' + e.x.l + '.',
    mergeplan: (e) => 'The state proposed merging the school with Milford. Only ' + e.x.n + ' students are enrolled.',
    mergeoff: () => 'Enrollment recovered and the school merger was dropped.',
    schoolclosed: () => 'The school closed. Students now ride the bus to Milford.',
    parade: (e, F) => (e.w.length ? F.p(e.w[0]) + ', ' + e.x.a + ', led the Fourth of July parade as the oldest resident.' : 'The Fourth of July parade went down Main St.'),
    fair: (e, F) => F.p(e.w[0]) + ' won the pie contest at the county fair' + (e.x.n > 1 ? ' for the ' + ord(e.x.n) + ' time' : '') + '.',
    pageant: (e) => e.x.n + ' people filled the church for the Christmas pageant.',
    moment: (e, F) => e.x.t.replace(/\{(\d)(f?)\}/g, (m, i, f) => (f ? F.f(e.w[+i]) : F.p(e.w[+i]))),
    pet: (e, F) => (e.x.k === 'died' ? 'The ' + P(e.w[0]).ln + ' family’s ' + e.x.a + ', ' + e.x.n + ', died at ' + e.x.yrs + '.' : F.p(e.w[1]) + ' found the ' + P(e.w[0]).ln + ' family’s lost ' + e.x.a + ', ' + e.x.n + '.')
  };
  ST.TXT = TXT;
  ST.text = (e, F) => { const f = TXT[e.k]; try { return f ? f(e, F || PLAIN, ST.T) : e.k; } catch (x) { return e.k; } };
  ST.PLAIN = PLAIN;
  // Which color and label an event gets.
  const CAT = { birth: 'family', death: 'loss', funeral: 'loss', dating: 'love', breakup: 'love', engaged: 'love', wedding: 'love', affair: 'gossip', told: 'gossip', confront: 'gossip', stayed: 'love', divorce: 'love', slander: 'gossip', argue: 'trouble', feud: 'trouble', peace: 'family', favor: 'family', help: 'family',
    hired: 'work', commute: 'work', laidoff: 'work', layoffs: 'work', fired: 'work', promoted: 'work', retired: 'work', opened: 'work', closed: 'work', tookover: 'work', millsold: 'work', expand: 'work', millclosed: 'work', millreopen: 'work', broke: 'money', foreclosed: 'money', boughthome: 'money', builthome: 'money',
    movedout: 'family', movedin: 'family', inherit: 'family', orphans: 'family', left: 'town', college: 'school', enlisted: 'town', returned: 'town', arrived: 'town', graduated: 'school', drinking: 'trouble', sober: 'family', relapse: 'trouble', dui: 'trouble', crash: 'loss', fight: 'trouble', killing: 'loss', theft: 'trouble', arrest: 'trouble', embezzle: 'trouble', jailed: 'trouble', released: 'town', vandal: 'trouble',
    diagnosed: 'loss', recovered: 'family', millaccident: 'loss', fire: 'loss', flood: 'weather', rescue: 'family', blizzard: 'weather', tornado: 'weather', drought: 'weather', fundraiser: 'town', recession: 'money', recovery: 'money', bypassprop: 'town', bypassbuilt: 'town', bypasscancel: 'town', dollaropen: 'work', vote: 'town', seat: 'town', mayor: 'town', announce: 'town', election: 'town', game: 'school', homecoming: 'school', season: 'school', title: 'school', mergeplan: 'school', mergeoff: 'school', schoolclosed: 'school', parade: 'town', fair: 'town', pageant: 'town', pet: 'family', founded: 'town' };
  ST.CATMAP = CAT;
  ST.CATS = { family: ['Family', '#5FD4B0'], love: ['Love', '#FF8FB1'], loss: ['Loss', '#C9B6FF'], work: ['Work', '#FFC400'], money: ['Money', '#F2A65A'], trouble: ['Trouble', '#FF6E72'], gossip: ['Gossip', '#FF8FB1'], town: ['Town', '#7FB2FF'], school: ['School', '#8FD3FF'], weather: ['Weather', '#9FE0E6'] };
  ST.cat = (e) => (e.k === 'moment' ? e.x.c : CAT[e.k] || 'town');
  ST.isSecret = (e) => !!(e.x && e.x.s);

  // ---- why something happened, and what came of it
  ST.causes = (e) => (e.c || []).map((i) => ST.T.ei[i]).filter((x) => x);
  ST.effects = (e) => ST.T.E.filter((x) => x.c && x.c.indexOf(e.i) >= 0);
  // The chain of causes, deepest first-cause last, each with the event it led to.
  ST.chain = (e, max) => { const out = [], seen = {}; seen[e.i] = 1; const walk = (x, d) => { if (d > (max || 7)) return; ST.causes(x).forEach((c) => { if (seen[c.i]) return; seen[c.i] = 1; out.push({ e: c, depth: d, par: x.i }); walk(c, d + 1); }); }; walk(e, 1); return out; };

  // ---- how a person is doing
  ST.moodOf = (p) => {
    const n = p.n, s = (n[0] + n[1] + n[2] + n[3] + n[4]) / 5 - (p.grief > 0 ? 22 : 0) - (p.ill ? 15 : 0);
    const word = p.grief > 60 ? 'Grieving' : p.ill ? 'Sick and scared' : n[1] < 25 ? 'Worried about money' : n[3] < 28 ? 'Adrift' : n[2] < 22 ? 'Lonely' : n[0] < 30 ? 'Worn out' : s > 74 ? 'Content' : s > 62 ? 'Doing fine' : s > 50 ? 'Getting by' : 'Low';
    return { score: Math.round(ST.clamp(s, 0, 100)), word: word };
  };
  ST.repWord = (p) => (p.rep > 45 ? 'Respected' : p.rep > 22 ? 'Well liked' : p.rep > -8 ? 'Known around town' : p.rep > -35 ? 'Talked about' : 'Shunned');
  ST.jobLine = (p) => {
    const T = ST.T, a = ageAt(p);
    if (p.d) return 'Died ' + ST.year(p.d) + ' at ' + ST.age(p);
    if (p.aw) return p.jail ? 'In the county jail' : ({ college: 'Away at college', enlisted: 'In the service' }[p.awWhy] || 'Moved away in ' + ST.year(p.aw));
    if (p.job) return p.job.role === 'owner' ? 'Owns ' + ST.plName(T.L[p.job.pl]) : p.job.role.replace(/^./, (c) => c.toUpperCase()) + ' at ' + ST.plName(T.L[p.job.pl]);
    if (p.st === 'commute') return 'Works at ' + p.com.what + ' in ' + p.com.town;
    if (p.st === 'student') return a < 11 ? 'Grade school' : a < 14 ? 'Middle school' : 'High school';
    if (p.st === 'child') return 'At home';
    if (p.st === 'retired') return 'Retired' + (p.last ? (p.last.role === 'owner' ? ', ran ' + (T.L[p.last.pl].k === 'farm' ? 'the farm' : D.BIZ[T.L[p.last.pl].k] ? 'the ' + D.BIZ[T.L[p.last.pl].k].label : 'a business') : ' ' + p.last.role) : '');
    if (p.st === 'home') return 'Keeps house';
    return 'Out of work' + (p.jl ? ' ' + Math.max(1, Math.round((T.day - p.jl) / 30)) + ' months' : '');
  };
  ST.originLine = (p) => (p.nat ? 'Born here' : p.arr <= ST.dnum(ST.T.founded, 3, 1) ? 'A founding family' : 'Came in ' + ST.year(p.arr));
  ST.relLabel = (a, b) => {
    const k = ST.kin(a, b), r = a.r[b.id], m = b.sex === 'm';
    if (k === 'spouse') return m ? 'Husband' : 'Wife';
    if (k === 'parent') return m ? 'Father' : 'Mother';
    if (k === 'child') return m ? 'Son' : 'Daughter';
    if (k === 'sibling') return m ? 'Brother' : 'Sister';
    if (k === 'grandparent') return m ? 'Grandfather' : 'Grandmother';
    if (k === 'grandchild') return m ? 'Grandson' : 'Granddaughter';
    if (k === 'uncle') return m ? 'Uncle' : 'Aunt';
    if (k === 'niece') return m ? 'Nephew' : 'Niece';
    if (k === 'cousin') return 'Cousin';
    if (a.ex.indexOf(b.id) >= 0) return m ? 'Ex-husband' : 'Ex-wife';
    if (a.wid === b.id) return m ? 'Late husband' : 'Late wife';
    if (a.wid0 === b.id) return m ? 'Husband' : 'Wife';
    if (a.dt === b.id) return a.eng ? (m ? 'Fiancé' : 'Fiancée') : m ? 'Boyfriend' : 'Girlfriend';
    if (a.afr === b.id) return 'Affair';
    if (r && r[4]) return 'Feud';
    if (a.cr === b.id) return 'Crush';
    const boss = a.job && ST.T.L[a.job.pl].own === b.id, work = a.job && b.job && a.job.pl === b.job.pl;
    const v = r ? r[0] : 0;
    if (v < -45) return 'Can’t stand';
    if (v < -18) return 'Dislikes';
    if (boss) return 'Boss';
    if (v > 62) return 'Close friend';
    if (v > 30) return 'Friend';
    if (work) return 'Coworker';
    return v > 10 ? 'Friendly' : 'Knows';
  };
  ST.relKind = (label) => (/Husband|Wife|Fianc|friend$|Girlfriend|Boyfriend|Affair|Crush/.test(label) && !/Ex-|Late/.test(label) ? (/friend/i.test(label) && !/Girl|Boy/.test(label) ? 'friend' : 'love') : /Father|Mother|Son|Daughter|Brother|Sister|Grand|Uncle|Aunt|Nephew|Niece|Cousin|Late|Ex-/.test(label) ? 'family' : /Feud|stand|Dislikes/.test(label) ? 'bad' : /Friend/.test(label) ? 'friend' : 'other');
  ST.beliefs = (p) => {
    const T = ST.T, t = p.t, out = [];
    out.push(t[TR.faith] > 62 ? 'In church every Sunday' : t[TR.faith] < 30 ? 'Doesn’t go to church' : 'Goes to church at Christmas');
    out.push(t[TR.trad] > 62 ? 'Likes the town how it is' : t[TR.trad] < 38 ? 'Wants the town to grow' : 'Could go either way on change');
    const mv = p.mv || 0; if (mv < -20) out.push('Blames the mill'); else if (p.job && p.job.pl === T.millId) out.push('Trusts the mill');
    if (ST.remembers(p, 'flood') >= 0) out.push('Doesn’t trust the creek');
    if (p.sh && p.sh.indexOf('Grew up around drinking') >= 0 && p.drink === 0) out.push('Won’t touch a drink');
    return out;
  };
  // What a person has heard, in the version they heard it.
  ST.rumorText = (r, ver, F) => {
    F = F || PLAIN; const w = r.v[ver].w, T = ST.T;
    switch (r.k) {
      case 'affair': return F.p(w[0]) + ' has been seeing ' + F.p(w[1]);
      case 'theft': return F.p(w[0]) + ' has been stealing';
      case 'drinking': return F.p(w[0]) + ' is drinking hard';
      case 'debt': return 'The ' + P(w[0]).ln + ' household is behind on everything';
      case 'health': return F.p(w[0]) + ' is seriously ill';
      case 'jail': return F.p(w[0]) + ' got picked up drunk';
      case 'arson': return F.p(w[0]) + ' set the fire';
    }
    return F.p(w[0]) + ' has a secret';
  };
  ST.knows = (p) => (p.kn || []).map((i) => ST.T.R[i]).filter((r) => r && !r.dead && r.kn[p.id] != null).map((r) => ({ r: r, ver: r.kn[p.id], wrong: r.v[r.kn[p.id]].tw === 2 || (r.x && r.x.unproven), own: r.ab.indexOf(p.id) >= 0 }));

  // ---- where everyone is right now
  const OPEN = { bar: [15, 25], diner: [5, 15], grocery: [7, 20], cafe: [6, 15], alley: [16, 23], pizza: [11, 22], salon: [9, 17], school: [7, 16], mill: [6, 15], farm: [6, 18] };
  ST.whereIs = (p, day, hour) => {
    const T = ST.T, h = HH(p), home = h ? h.pl : -1, c = ST.ymd(day), a = ageAt(p, day), wk = c.dow === 0 || c.dow === 6;
    const r = ST.hash(p.id, day, hour >> 1), r2 = ST.hash(p.id, day, 77);
    const find = (k) => { const l = T.L.find((x) => x.k === k && !(x.biz && x.biz.closed)); return l ? l.i : -1; };
    const at = (pl, act) => ({ pl: pl >= 0 ? pl : home, act: pl >= 0 ? act : 'at home' });
    if (hour < 5 || hour >= 23) { if (p.drink >= 2 && hour >= 23 && r2 < 0.4 && find('bar') >= 0) return at(find('bar'), 'closing down the bar'); return { pl: home, act: 'asleep' }; }
    if (a < 5) return { pl: home, act: 'at home' };
    if (p.g && ST.meetAt) { const mt = ST.meetAt(p, c, hour); if (mt) return mt; }
    if (c.dow === 0 && hour >= 10 && hour < 12 && p.t[TR.faith] > 52) return at(find('church'), 'at church');
    const fall = c.m === 8 || c.m === 9;
    if (c.dow === 5 && fall && hour >= 19 && hour < 22 && !T.flags.schoolClosed && (p.st === 'student' ? a >= 12 : r2 < 0.35)) return at(find('school'), 'at the game');
    if (p.st === 'student') {
      const summer = c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4);
      if (!wk && !summer && hour >= 8 && hour < 15) return T.flags.schoolClosed ? { pl: -2, act: 'at school in Milford' } : at(find('school'), 'in class');
      if (hour >= 15 && hour < 18 || (summer || wk) && hour >= 10 && hour < 18) { if (fall && p.sex === 'm' && a >= 14.4 && !wk && hour < 17) return at(find('school'), 'at practice'); return r < 0.4 ? at(find('park'), 'at the park') : r < 0.5 && a > 12 ? at(find('pizza') >= 0 ? find('pizza') : find('diner'), 'hanging around') : { pl: home, act: 'at home' }; }
      return { pl: home, act: hour >= 21 ? 'asleep' : 'at home' };
    }
    if (p.job) {
      const l = T.L[p.job.pl], o = OPEN[l.k] || [8, 17]; let s = o[0], e = o[1];
      if (l.k === 'bar') { if (hour >= s || hour < 1) return { pl: l.i, act: p.job.role === 'owner' ? 'behind the bar' : 'working' }; }
      else {
        const works = !wk || ['diner', 'grocery', 'farm', 'cafe', 'pizza', 'alley', 'salon', 'hardware', 'motel', 'dollar', 'bakery'].indexOf(l.k) >= 0 && (c.dow === 6 || l.k === 'diner' || l.k === 'farm') || (l.k === 'church' && c.dow === 0) || (l.k === 'police' && r2 < 0.5);
        if (works && hour >= s && hour < e) { if (hour === 12 && r < 0.25 && find('diner') >= 0 && l.k !== 'diner') return at(find('diner'), 'at lunch'); return { pl: l.i, act: p.job.role === 'owner' ? 'running the place' : 'working' }; }
      }
    } else if (p.st === 'commute' && !wk && hour >= 6 && hour < 18) return { pl: -2, act: 'at work in ' + p.com.town };
    else if (!p.job) {
      if (hour >= 6 && hour < 9 && (p.t[TR.soc] > 48 || p.st === 'retired') && r2 < 0.6) return at(find('cafe') >= 0 && r2 < 0.2 ? find('cafe') : find('diner'), 'having coffee');
      if (p.st === 'jobless' && p.drink >= 1 && hour >= 15 && hour < 18 && r2 < 0.7) return at(find('bar'), 'drinking early');
      if (hour >= 9 && hour < 17) { if (r < 0.18) return at(find('grocery'), 'shopping'); if (r < 0.26) return at(find('library'), 'at the library'); if (r < 0.34 && a > 60) return at(find('park'), 'on a bench at the park'); if (r < 0.4 && p.wid != null) return at(find('cemetery'), 'visiting the grave'); }
    }
    if (hour >= 17 && hour < 19 && r < 0.2 && a >= 10 && h && h.pets.some((x) => x.k === 'dog') && find('park') >= 0) return at(find('park'), 'walking the dog');
    // evenings and days off
    if (hour >= 17 && hour < 23) {
      if (p.drink >= 1 && r2 < (p.drink === 1 ? (c.dow >= 4 ? 0.16 : 0.05) : 0.2 + p.drink * 0.15) * (a > 74 ? 0.3 : 1)) return at(find('bar'), p.drink >= 2 ? 'drinking' : 'having a beer');
      if (c.dow === 3 && hour >= 18 && hour < 20 && p.t[TR.faith] > 70) return at(find('church'), 'at Wednesday service');
      if (c.dow === 1 && c.d <= 7 && hour >= 18 && hour < 21 && (T.council.seats.indexOf(p.id) >= 0 || (p.t[TR.nosy] > 72 && r2 < 0.5))) return at(find('hall'), 'at the council meeting');
      if (hour < 21 && r < 0.1 && p.t[TR.soc] > 50) return at(find('alley') >= 0 ? find('alley') : find('diner'), find('alley') >= 0 ? 'bowling' : 'having supper out');
      if (hour < 20 && r < 0.18) return at(find('grocery'), 'shopping');
    } else if (wk && hour >= 9 && hour < 17) {
      if (r < 0.12) return at(find('grocery'), 'shopping'); if (r < 0.2) return at(find('hardware'), 'at the hardware store'); if (r < 0.3 && p.kids.some((k) => ageAt(P(k), day) < 12 && here(P(k)))) return at(find('park'), 'at the park with the kids'); if (r < 0.36) return at(find('diner'), 'having breakfast out');
    }
    return { pl: home, act: hour >= 22 || hour < 6 ? 'asleep' : 'at home' };
  };
  // Everyone's place at one moment: { where: {id: {pl, act}}, at: {place: [ids]} }. Events happening this hour pull people to them.
  let snapKey = '', snap = null;
  ST.snapshot = (now) => {
    const T = ST.T, key = T.seed + ':' + now.day + ':' + now.hour + ':' + T.live.length + ':' + T.eid;
    if (key === snapKey) return snap;
    const where = {}, at = {};
    T.live.forEach((id) => { const p = T.P[id]; if (!ST.aliveAt(p, now)) return; where[id] = ST.whereIs(p, now.day, now.hour); });
    T.P.forEach((p) => { if (p.d === now.day && ST.aliveAt(p, now) && !where[p.id] && !p.aw) where[p.id] = { pl: p.hh0 != null && T.H[p.hh0] ? T.H[p.hh0].pl : -1, act: 'at home' }; });
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day) break; if (e.d === now.day && e.p != null && e.p >= 0 && now.hour >= e.h && now.hour < e.h + 2 && ['wedding', 'funeral', 'vote', 'argue', 'fight', 'graduated', 'pageant', 'confront', 'election'].indexOf(e.k) >= 0) e.w.forEach((id) => { if (where[id]) where[id] = { pl: e.p, act: e.k === 'wedding' ? 'at the wedding' : e.k === 'funeral' ? 'at the funeral' : e.k === 'vote' ? 'at the council meeting' : e.k === 'argue' ? 'in an argument' : where[id].act, ev: e.i }; }); }
    Object.keys(where).forEach((id) => { const pl = where[id].pl; (at[pl] = at[pl] || []).push(+id); });
    snapKey = key; snap = { where: where, at: at };
    return snap;
  };
  // A short line about what someone is up to that says something about how their life is going.
  ST.nowLine = (p, w) => {
    const T = ST.T, pl = w.pl >= 0 ? T.L[w.pl] : null;
    if (w.act === 'asleep') return p.n[0] < 35 ? 'Lying awake' : 'Asleep';
    if (w.act === 'drinking early') return 'Drinking alone, early';
    if (w.act === 'walking the dog') { const hh = HH(p), dog = hh ? hh.pets.find((x) => x.k === 'dog') : null; return 'Walking ' + (dog ? dog.n : 'the dog'); }
    if (w.act === 'visiting the grave') return 'At ' + (P(p.wid) ? P(p.wid).fn : 'the') + '’s grave';
    if (w.act === 'at home' && p.st === 'jobless' && p.jl && T.day - p.jl > 120) return 'Home again, nowhere to be';
    if (w.act === 'at home' && p.grief > 60) return 'Home, keeping the curtains shut';
    if (w.act === 'working' && pl && pl.biz && pl.biz.red >= 3) return 'Working, and watching the till';
    if (w.act === 'running the place' && pl && pl.biz && pl.biz.red >= 3) return 'Going over the books again';
    if (w.act === 'at home' && p.ill) return 'Resting at home';
    return w.act.replace(/^./, (c) => c.toUpperCase());
  };

  // ---- the town as a whole
  ST.townMood = (now) => {
    const T = ST.T; let s = 0, top = null, tv = 0;
    for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i]; if (e.d < now.day - 45) break; if (!ST.visible(e, now) || e.m < 3) continue;
      const fresh = 1 - (now.day - e.d) / 50, c = ST.cat(e);
      const v = (({ loss: -3, trouble: -2, weather: -3 }[c]) || 0) + (({ layoffs: -4, millclosed: -9, closed: -2, title: 6, wedding: 2, millreopen: 7, expand: 3, opened: 2, peace: 2, rescue: 3, recession: -4, recovery: 3, schoolclosed: -6, election: 1, divorce: -1, left: -1, returned: 1, fundraiser: 2 }[e.k]) || 0);
      s += v * fresh * (e.m - 1);
      if (Math.abs(v) * fresh * e.m > tv) { tv = Math.abs(v) * fresh * e.m; top = e; }
    }
    if (T.econ.rec) s -= 4;
    const word = s < -22 ? 'Grieving' : s < -12 ? 'Shaken' : s < -5 ? 'Uneasy' : s > 14 ? 'Proud' : s > 6 ? 'Hopeful' : s > 2 ? 'Content' : 'Quiet';
    return { word: word, score: s, why: top };
  };
  ST.wxNow = (now) => {
    const T = ST.T, w = T.wx, f = Math.sin(Math.PI * Math.max(0, Math.min(1, (now.hour - 5) / 15)));
    return { t: Math.round(w.lo + (w.hi - w.lo) * f), k: w.k, text: { clear: now.hour < 6 || now.hour > 20 ? 'clear night' : 'clear', cloud: 'cloudy', rain: 'rain', snow: 'snow', storm: 'thunderstorms', fog: 'fog' }[w.k] };
  };

  // ---- what they'd say. Each voice has its own habits.
  const TIC = [
    [[''], ['']],
    [['Well, ', 'I tell you, ', 'Now, '], [' Lord.', ', I tell you.', '']],
    [[''], ['']],
    [['If you want my opinion, ', 'The way I see it, ', 'Now I’ve thought about this, and '], [', and I’ll say so to anybody.', '']],
    [[''], [' Imagine that.', ' Go figure.', '']],
    [['Oh, ', 'Honey, ', 'You know what, '], ['', ' Isn’t that something?']],
    [['I don’t know, ', 'I keep thinking, ', ''], [' I just worry.', ' I don’t know.', '']],
    [['Hm. ', 'Look. ', ''], ['', ' That’s all.']]
  ];
  let nameSet = null;
  const NAMES = () => { if (!nameSet) { nameSet = {}; D.M.concat(D.F).forEach((l) => l.forEach((n) => { nameSet[n] = 1; })); D.L.concat(D.RIVALS).forEach((n) => { nameSet[n.split(' ')[0]] = 1; }); } return nameSet; };
  function say(p, text, seed, flat) {
    if (flat) return text;
    const v = TIC[p.v] || TIC[0], h = ST.hash(p.id, seed, text.length);
    let t = text;
    if (p.v === 2) t = t.replace(/^(Well|You know|I think|I guess|Honestly),? /, '').replace(/ I guess\./, '.');
    if (t.length < 26) return t;
    if (h < 0.3) { const pre = v[0][Math.floor(h * 100) % v[0].length], w1 = t.split(/[ ’,.]/)[0]; if (pre) t = pre + (/, $/.test(pre) && w1 !== 'I' && !NAMES()[w1] ? t.charAt(0).toLowerCase() + t.slice(1) : t); }
    else if (h > 0.8 && /[.]$/.test(t)) { const suf = v[1][Math.floor(h * 100) % v[1].length]; if (suf) t = suf.charAt(0) === ',' ? t.replace(/\.$/, '') + suf : t + suf; }
    return t.replace(/^(.)/, (c) => c.toUpperCase());
  }
  const opt = (arr, a, b, s) => arr[Math.floor(ST.hash(a, b, s) * arr.length)];
  // One line a person would say right now, about whatever weighs on them most.
  ST.quote = (p) => {
    const T = ST.T, h = HH(p), a = ageAt(p), s = T.day >> 3, mill = T.L[T.millId];
    let t;
    if (a < 5) return '';
    if (a < 13) t = opt(['I’m not tired.', 'Can we go to the park?', 'I saw a snake at the creek. A big one.', 'When I grow up I’m going to drive the mill truck.'], p.id, s, 1);
    else if (p.grief > 60) { const e = T.ei[p.why.grief], d = e ? P(e.w[0]) : null; t = d ? opt(['I still set a place for ' + d.fn + '.', 'The house is too quiet without ' + d.fn + '.', 'People keep bringing food. I can’t eat it.'], p.id, s, 2) : 'It’s been a hard year.'; }
    else if (p.ill) t = opt(['The doctor says months. I say we’ll see.', 'I’m not dead yet. Tell people that.'], p.id, s, 3);
    else if (p.st === 'jobless' && p.jl && T.day - p.jl > 90) t = opt(['Nobody’s hiring. I’ve asked everybody twice.', Math.round((T.day - p.jl) / 30) + ' months. You start to feel it in how people look at you.', 'I’d take anything. Anything.'], p.id, s, 4);
    else if (h && h.sav < -1500) t = opt(['We’re behind on everything. I don’t open the mail anymore.', 'I don’t know how we make it to the first.'], p.id, s, 5);
    else if (p.afr != null && p.afr >= 0) t = opt(['Everything’s fine. Why wouldn’t it be?', 'I’ve got nothing to say about anything.'], p.id, s, 6);
    else if (p.drink === 0 && p.why.sober != null) t = 'One day at a time. Some days that’s a long day.';
    else if (p.drink >= 2) t = opt(['I can stop whenever I want to.', 'A man’s allowed a drink.', 'Don’t start with me.'].map((x) => (p.sex === 'f' ? x.replace('A man’s', 'A woman’s') : x)), p.id, s, 7);
    else if (T.flags.millClosed && a > 25) t = opt(['This town was built for that mill. Now what are we?', 'You can hear how quiet it is at seven in the morning now.'], p.id, s, 8);
    else if (p.job && p.job.pl === T.millId && p.job.role !== 'owner' && (T.econ.rec || T.flags.millShaky)) t = opt(['If the mill cuts again, I’m on the list. I know it.', 'They don’t tell us anything. That’s how you know it’s bad.'], p.id, s, 9);
    else if (p.job && p.job.role === 'owner' && T.L[p.job.pl].biz.red >= 3) t = opt(['If this keeps up I’m letting somebody go, and I know every one of their kids.', 'I haven’t paid myself since spring.'], p.id, s, 10);
    else if (Object.keys(p.r).some((k) => p.r[k][4])) { const k = Object.keys(p.r).find((x) => p.r[x][4]), o = P(+k); t = opt(['I’ve got nothing to say to ' + o.fn + ' ' + o.ln + '.', 'Ask ' + o.fn + ' ' + o.ln + ' what happened. See what ' + he(o) + ' tells you.'], p.id, s, 11); }
    else if (p.goal && p.goal.k === 'leave') t = opt(['Soon as I’ve got the money, I’m gone.', 'There’s nothing here for somebody my age.'], p.id, s, 12);
    else if (p.goal && p.goal.k === 'biz') t = 'I’ve been looking at that empty building on Main. Just looking.';
    else if (p.goal && p.goal.k === 'office') t = 'Somebody ought to run. Might be me.';
    else if (p.fear === 'kids') t = 'They all leave. You raise them right and they leave.';
    else if (p.fear === 'change') t = 'This used to be a town where you knew everybody’s truck.';
    else if (p.fear === 'alone') t = 'You get used to the quiet. Mostly.';
    else if (p.st === 'retired') t = opt(['Forty years of getting up at five and I still wake up at five.', 'I keep busy. Don’t worry about me.'], p.id, s, 13);
    else if (a < 19) t = opt(['There is nothing to do in this town.', 'Two more years and I’m out of here.', 'We’re going to beat ' + D.RIVALS[0] + ' this year. Write that down.'], p.id, s, 14);
    else if (p.job && p.job.pl === mill.i) t = opt(['It’s loud, it’s hot, and it pays. I’m not complaining.', 'My dad worked that line. Now I do.'], p.id, s, 15);
    else if (p.kids.some((k) => ageAt(P(k)) < 6 && here(P(k)))) t = 'I haven’t slept a whole night since the baby.';
    else t = opt(['Can’t complain. Wouldn’t help if I did.', 'Same as yesterday. That’s how I like it.', 'It’s a good town. People forget that.', 'Busy. Good busy.'], p.id, s, 16);
    return say(p, t, s);
  };
  // Two people talking. Returns { lines: [{w, t}], ev, topic }. Watching it has a small effect: gossip really does pass.
  // What you have already listened to is kept with the town (for 30 days), so a conversation only counts once.
  const heardList = (T) => { if (!T.heard || typeof T.heard !== 'object') T.heard = {}; const ks = Object.keys(T.heard); if (ks.length > 400) ks.forEach((k) => { if (T.heard[k] < T.day - 30) delete T.heard[k]; }); return T.heard; };
  ST.talk = (a, b, now, n) => {
    const T = ST.T, seed = now.day * 7 + (n || 0), L = [], out = { lines: L, ev: -1, topic: '' };
    let flat = false;
    const A = (t) => L.push({ w: a.id, t: say(a, t, seed + L.length, flat) }), B = (t) => L.push({ w: b.id, t: say(b, t, seed + L.length, flat) }), N = (t) => L.push({ w: -1, t: t });
    const aa = ageAt(a), ab = ageAt(b), ra = ST.rel(a, b), key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id) + ':' + now.day, heard = heardList(T), first = !heard[key]; heard[key] = T.day;
    const fnm = (p, to) => { const k = ST.kin(to, p); return k === 'parent' ? (p.sex === 'm' ? 'Dad' : 'Mom') : k === 'grandparent' ? (p.sex === 'm' ? 'Grandpa' : 'Grandma') : p.fn; };
    if (aa < 13 || ab < 13) {
      if (aa < 13 && ab < 13) { out.topic = 'Kids'; A(opt(['Race you to the bridge.', 'My brother says there’s a ghost in the mill.', 'I can hold my breath longer than you.', 'Do you want to see something gross?'], a.id, b.id, seed)); B(opt(['No you can’t.', 'You’re lying.', 'Okay but I have to be home by supper.', 'Yes.'], b.id, a.id, seed)); }
      else { const kid = aa < 13 ? a : b, ad = kid === a ? b : a; out.topic = 'A kid and a grown-up'; L.push({ w: kid.id, t: opt(['Why is the creek brown?', 'Can I have a dollar?', 'How old are you?', 'Did you used to be a kid?'], kid.id, ad.id, seed) }); L.push({ w: ad.id, t: say(ad, opt(['Ask your mother.', 'Older than that tree.', 'Go on, now.', 'A long time ago. We had the same creek.'], ad.id, kid.id, seed), seed) }); }
      return out;
    }
    if (ra[4]) { out.topic = 'A feud'; out.ev = ra[4]; N(a.fn + ' and ' + b.fn + ' see each other at the same moment.'); A(b.ln + '.'); B(a.ln + '.'); N('Neither one says anything else.'); return out; }
    // 1. gossip
    const kn = ST.knows(a).filter((k) => !k.own && k.r.kn[b.id] == null && k.r.v[k.ver].w.indexOf(b.id) < 0 && k.r.k !== 'health');
    if (kn.length && a.t[TR.nosy] > 45 && ST.hash(a.id, b.id, seed) < 0.6) {
      const k = kn[0], subj = P(k.r.v[k.ver].w[0]), likes = ST.aff(b, subj);
      out.topic = 'Gossip'; out.ev = k.r.ev;
      A(opt(['You didn’t hear this from me. ', 'I shouldn’t say anything. But ', 'Keep this to yourself. '], a.id, b.id, seed) + ST.rumorText(k.r, k.ver) + '.');
      B(likes > 35 ? 'No. ' + subj.fn + '? I don’t believe it.' : likes < -15 ? 'I always wondered about ' + him(subj) + '.' : b.t[TR.nosy] < 35 ? 'That’s none of our business, ' + a.fn + '.' : 'Who told you that?');
      A(opt(['I’m only saying what I heard.', 'I have it from somebody who’d know.', 'Believe what you want.'], a.id, b.id, seed + 1));
      if (first && b.t[TR.nosy] >= 35) ST.learn(b, k.r, k.ver, a);
      return out;
    }
    // 2. something that just happened
    let recent = null; const rc = [];
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day - 14) break; if (ST.visible(e, now) && e.m >= 3 && !ST.isSecret(e)) rc.push(e); }
    if (rc.length) recent = rc[Math.floor(ST.hash(a.id, b.id, seed + 9) * rc.length)];
    const same = a.hh === b.hh;
    if (recent && ST.hash(a.id, b.id, seed + 2) < (same ? 0.25 : 0.45)) {
      const e = recent, c = ST.cat(e), inv = (p) => e.w.indexOf(p.id) >= 0 || e.w.some((id) => ST.kin(p, P(id)));
      out.topic = 'The news'; out.ev = e.i; flat = c === 'loss' || c === 'trouble' || c === 'weather';
      A(opt(['You heard? ', 'Did you hear? ', ''], a.id, b.id, seed) + ST.text(e));
      const good = ['wedding', 'title', 'opened', 'millreopen', 'promoted', 'election', 'peace', 'rescue', 'expand', 'tookover', 'returned'].indexOf(e.k) >= 0;
      if (inv(b)) B(c === 'loss' ? 'Don’t. Not today.' : good ? 'I know it. Best news this family’s had in a while.' : 'I was there. I don’t need it told back to me.');
      else if (e.k === 'death' || e.k === 'millaccident') B(opt(['I can’t get my head around it. I saw ' + him(P(e.w[0])) + ' last week.', 'That family has had enough.', 'Somebody should take a plate over.'], b.id, a.id, seed));
      else if (e.k === 'layoffs' || e.k === 'millclosed' || e.k === 'recession') B(b.job && b.job.pl === T.millId ? 'I know. I’m waiting to see if my name’s next.' : 'When the mill sneezes, this whole town catches cold.');
      else if (e.k === 'vote') B(e.x.pass ? opt(['About time.', 'We’ll see who pays for it.'], b.id, a.id, seed) : opt(['What do we even have a council for?', 'Good. We don’t need it.'], b.id, a.id, seed));
      else if (e.k === 'election') B(ST.aff(b, P(e.w[0])) > 10 ? 'I voted for ' + him(P(e.w[0])) + '. I’ll say it.' : 'Didn’t get my vote.');
      else if (c === 'weather') B('I’ve never seen it like that. Not in all my years here.');
      else if (e.k === 'wedding' || e.k === 'title' || e.k === 'opened' || e.k === 'millreopen') B(opt(['This town needed some good news.', 'Good for them. I mean that.'], b.id, a.id, seed));
      else if (e.k === 'divorce' || e.k === 'feud') B('Everybody saw that coming but the two of them.');
      else if (e.k === 'closed') B('I’ve been going there since I was a kid. Now where do we go?');
      else B(opt(['Is that right.', 'Well. That’s something.', 'I heard.'], b.id, a.id, seed));
      if (c === 'loss' && !inv(b)) A('I keep thinking it could have been any of us.');
      if (first) ST.bump(a, b, 1, 1);
      return out;
    }
    // people under one roof
    if (same && ST.hash(a.id, b.id, seed + 6) < 0.7) {
      const k = ST.kin(a, b), hh = HH(a);
      out.topic = 'At home';
      if (k === 'spouse') {
        if (hh && hh.sav < -1500) { out.ev = hh.why.broke != null ? hh.why.broke : -1; A('The electric bill came.'); B('Put it with the others.'); A('There isn’t room with the others.'); }
        else if (ra[0] < 5) { A('Are you coming to bed?'); B('In a while.'); N('It has been like this for months.'); }
        else if (a.drink >= 2 || b.drink >= 2) { const d = a.drink >= 2 ? a : b, o = d === a ? b : a; out.ev = d.why.drinking != null ? d.why.drinking : -1; L.push({ w: o.id, t: say(o, 'Where were you tonight?', seed) }); L.push({ w: d.id, t: say(d, 'Out.', seed + 1) }); L.push({ w: o.id, t: say(o, 'The kids ask, you know. I’m running out of answers.', seed + 2) }); }
        else { A(opt(['Did you lock the back door?', 'Your mother called.', 'We should have the ' + opt(D.L, a.id, b.id, seed) + 's over.', 'I was thinking about that summer at the lake.'], a.id, b.id, seed)); B(opt(['Mm-hm.', 'I’ll call her back tomorrow.', 'It’s been too long.', 'We were kids.'], a.id, b.id, seed)); }
      } else if (k === 'child' || k === 'parent') {
        const par = k === 'child' ? a : b, kid = par === a ? b : a, ka = ageAt(kid);
        if (ka < 19) { L.push({ w: par.id, t: say(par, opt(['Home by ten. Not ten-thirty.', 'Is your homework done?', 'Who was that on the phone?', 'You’re not wearing that.'], par.id, kid.id, seed), seed) }); L.push({ w: kid.id, t: opt(['Everybody else gets to stay out.', 'Yes. Mostly.', 'Nobody.', 'You don’t understand anything.'], par.id, kid.id, seed) }); }
        else { L.push({ w: par.id, t: say(par, opt(['You could stay for supper.', 'When are you going to find a place of your own?', 'Your father worries. He won’t say it.'], par.id, kid.id, seed), seed) }); L.push({ w: kid.id, t: say(kid, opt(['I can’t tonight.', 'I’m working on it.', 'I know.'], par.id, kid.id, seed), seed + 1) }); }
      } else { A(opt(['Did you eat?', 'Leave the porch light on.', 'It’s your turn to do the dishes.'], a.id, b.id, seed)); B(opt(['I’m fine.', 'I will.', 'It is not.'], a.id, b.id, seed)); }
      return out;
    }
    // 3. what's weighing on one of them
    const ha = HH(a), trust = ra[1] > 15 || ra[0] > 35; flat = true;
    if (trust && ha && ha.sav < -1500) { out.topic = 'Money'; out.ev = ha.why.broke != null ? ha.why.broke : -1; A('We’re behind again. I don’t know how we make rent.'); B(b.t[TR.kind] > 55 ? 'You tell me if it gets bad. I mean it.' : 'Everybody’s tight right now.'); if (b.t[TR.kind] > 55 && first) ST.bump(a, b, 3, 3); return out; }
    if (trust && a.st === 'jobless' && a.jl && T.day - a.jl > 90) { out.topic = 'Work'; out.ev = a.why.jobless != null ? a.why.jobless : -1; A(Math.round((T.day - a.jl) / 30) + ' months now. Nobody’s hiring ' + (aa > 45 ? 'somebody my age.' : 'anybody.')); B(b.job && T.L[b.job.pl].own === b.id ? 'If I had the work, you know I’d call you.' : opt(['Something will turn up.', 'Have you tried ' + D.RIVALS[1] + '? I heard the plant’s taking people.'], b.id, a.id, seed)); return out; }
    if (trust && a.grief > 60) { const e = T.ei[a.why.grief], d = e ? P(e.w[0]) : null; if (d) { out.topic = 'Grief'; out.ev = e.i; A('I picked up the phone to call ' + d.fn + ' yesterday.'); B(b.t[TR.kind] > 50 ? 'I know. I do that too.' : 'It gets easier.'); A('People keep saying that.'); return out; } }
    flat = false;
    if (a.goal && ST.hash(a.id, b.id, seed + 3) < 0.5) {
      const g = a.goal.k; let l1 = null, l2 = null;
      if (g === 'biz') { l1 = 'I’ve been looking at that empty building on Main.'; l2 = b.t[TR.trad] > 55 ? 'In this town? You’d lose your shirt.' : 'You should. I’d come in.'; }
      else if (g === 'leave') { l1 = 'I’m not staying here. I’m telling you now so you’re not surprised.'; l2 = ST.kin(b, a) ? 'And who looks after your mother?' : 'Everybody says that at your age.'; }
      else if (g === 'office') { const m = T.council.mayor >= 0 ? P(T.council.mayor) : null; l1 = m && m !== a ? 'Somebody needs to run against ' + m.fn + ' ' + m.ln + '.' : 'I’m thinking about the council.'; l2 = ST.aff(b, a) > 20 ? 'You’d get my vote.' : 'You’d have to get people to like you first.'; }
      else if (g === 'sober') { l1 = Math.max(1, T.day - (T.ei[a.why.sober] ? T.ei[a.why.sober].d : T.day)) + ' days.'; l2 = 'I’m proud of you. I don’t say it enough.'; }
      else if (g === 'peace') { const k = Object.keys(a.r).find((x) => a.r[x][4]), o = k ? P(+k) : null; if (o) { l1 = 'I’m thinking of going over to ' + o.fn + '’s. It’s been long enough.'; l2 = 'Take a pie. Nobody slams a door on a pie.'; } }
      else if (g === 'marry') { l1 = 'Everybody my age is married or gone.'; l2 = 'You’re not looking in the right pew.'; }
      else if (g === 'promo') { l1 = 'When the foreman job comes up, it should be mine.'; l2 = 'Should be doesn’t run that mill.'; }
      else if (g === 'home') { l1 = 'We’re saving for a place of our own.'; l2 = 'The old houses on Maple go cheap if you don’t mind the work.'; }
      if (l1) { out.topic = 'Plans'; A(l1); B(l2); return out; }
    }
    // 4. old times
    const shared = (a.mem || []).map((m) => T.ei[m[0]]).filter((e) => e && e.m >= 4 && now.day - e.d > 1500 && (b.mem || []).some((m) => m[0] === e.i))[0];
    if (shared && ST.hash(a.id, b.id, seed + 4) < 0.5) {
      const yr = String(ST.year(shared.d)).slice(2), what = { flood: 'the flood', tornado: 'the tornado', title: 'the year we won it all', millclosed: 'the day the mill closed', layoffs: 'the big layoff', blizzard: 'the blizzard', fire: 'the fire', millaccident: 'the accident at the mill', crash: 'the wreck at Main and Church', schoolclosed: 'the school closing', killing: 'that night at the bar' }[shared.k];
      if (what) {
        out.topic = 'Old times'; out.ev = shared.i;
        const lr = ST.loreFor ? ST.loreFor(shared.i) : null;
        // The story has grown in the telling. Someone who was there may set it straight.
        if (lr && lr.lv >= 2) { flat = true; A('You remember ' + what + ', ’' + yr + '? ' + ST.loreLine(lr)); const was = (shared.d - b.b) / 365.25 > 12; B(was ? 'That’s not how it was. ' + D.LORE[shared.k][0] + ' I was there.' : 'That’s what they say.'); A(was ? 'It’s a better story my way.' : 'That’s what happened.'); return out; }
        A('You remember ' + what + ', ’' + yr + '?'); B(opt(['Like it was last week.', 'I try not to.', 'I remember where I was standing.'], b.id, a.id, seed)); A(ST.cat(shared) === 'school' ? 'Best fall of my life.' : 'Town was never quite the same after.'); return out;
      }
    }
    // 5. family
    const kid = a.kids.map(P).filter((k) => k && !k.d)[0];
    if (kid && ST.hash(a.id, b.id, seed + 5) < 0.45) { out.topic = 'Family'; if (kid.aw) { A(kid.fn + ' called Sunday. Says ' + he(kid) + '’s fine.'); B('They always say they’re fine.'); } else { A(kid.fn + '’s ' + ageAt(kid) + ' now. I don’t know where it went.'); B(opt(['Mine too. Blink and they’re driving.', 'Enjoy it. Mine won’t talk to me.'], b.id, a.id, seed)); } return out; }
    // 6. weather, the team, the season
    const c = ST.ymd(now.day), wx = T.wx, team = T.team[c.y];
    out.topic = 'Small talk';
    if (wx.wet >= 3 && ST.remembers(b, 'flood') >= 0) { A('Creek’s getting high.'); B('Don’t say that to anybody on Creek Rd.'); }
    else if ((c.m === 8 || c.m === 9 || c.m === 10) && team && team.g) { A('Team’s ' + team.w + ' and ' + team.l + '.'); B(team.w > team.l ? 'Might be the year.' : 'There’s always next year. There’s always been next year.'); }
    else if (wx.k === 'snow') { A('Supposed to keep snowing through Thursday.'); B('I’ve got the shovel by the door.'); }
    else if (wx.hi > 88) { A('Hot enough for you?'); B('You ask me that every July.'); }
    else if (c.m === 7 && c.d < 15) { A('You entering anything at the fair?'); B(b.t[TR.soc] > 55 ? 'Same pie as always. It’s the crust.' : 'I just go for the tractor pull.'); }
    else {
      const here2 = ST.snapshot(now).where[a.id], pk = here2 && here2.pl >= 0 ? T.L[here2.pl].k : '', i = Math.floor(ST.hash(a.id, b.id, seed) * 4);
      const sets = { bar: [['Another?', 'One more. Then I mean it.'], ['You’re quiet tonight.', 'Long week.'], ['Whose truck is that out front?', 'New fella. Works over in ' + D.RIVALS[2] + '.'], ['They ever fix the jukebox?', 'It only plays the one song. I’ve made my peace with it.']],
        diner: [['Pie’s good today.', 'Pie’s good every day. That’s the trouble.'], ['You’re in my seat.', 'It’s been my seat for an hour.'], ['Coffee’s fresh.', 'That’d be a first.'], ['What’s the special?', 'Same as Tuesday. It’s always the same as Tuesday.']],
        church: [['Good sermon.', 'Long sermon.'], ['Didn’t see you last week.', 'The Lord knows where I was.'], ['Who’s bringing what to the potluck?', 'Not another green bean casserole. I’m begging you.'], ['Nice to see the pews full.', 'It’s the cold. Nowhere else is heated.']],
        grocery: [['Prices are up again.', 'Everything’s up but my paycheck.'], ['They’re out of the good bread.', 'They’re always out of the good bread.'], ['Is that all you’re getting?', 'It’s all I came in for. I’ll leave with nine things.'], ['How’s your mother?', 'Stubborn. So, fine.']],
        mill: [['Line two’s down again.', 'Line two is always down again.'], ['You pulling a double?', 'If they’re paying, I’m staying.'], ['What’d you bring for lunch?', 'Same as yesterday. Same as tomorrow.'], ['You hear anything from the office?', 'They don’t tell us anything. You know that.']],
        school: [['Did you do the reading?', 'There was reading?'], ['Is it Friday yet?', 'It’s Tuesday.'], ['Cafeteria’s got the square pizza today.', 'Best day of the week.'], ['Coach is in a mood.', 'Coach was born in a mood.']] };
      const set = sets[pk] || [['Quiet today.', 'Quiet’s fine by me.'], ['You see they finally fixed that pothole on Elm?', 'About time.'], ['Corn’s looking good this year.', 'We’ll see. It always looks good in June.'], ['Did you get your leaves up?', 'I’m letting the wind handle it.']];
      flat = true; A(set[i][0]); B(set[i][1]);
    }
    if (first) ST.bump(a, b, 1, 0);
    return out;
  };

  // ---- today in a paragraph. F writes names (plain, or as links on screen).
  ST.digest = (now, F) => {
    const T = ST.T, c = ST.ymd(now.day), w = T.wx, fol = T.follow || [];
    const temp = w.hi < 32 ? 'A bitter' : w.hi < 45 ? 'A cold' : w.hi < 60 ? 'A cool' : w.hi < 75 ? 'A mild' : w.hi < 86 ? 'A warm' : 'A hot';
    const sky = { rain: 'rainy', snow: 'snowy', storm: 'stormy', fog: 'foggy', cloud: 'gray', clear: 'clear' }[w.k];
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let out = temp + ', ' + sky + ' ' + DAYS[c.dow] + ' in ' + T.name + '.';
    const evs = T.E.filter((e) => e.d === now.day && ST.visible(e, now));
    const score = (e) => e.m * 2 + (e.w.some((id) => fol.indexOf(id) >= 0) ? 5 : 0) + (e.k === 'moment' ? 0 : 1) + e.h / 100;
    const big = evs.filter((e) => e.m >= 2 || e.w.some((id) => fol.indexOf(id) >= 0)).sort((a, b) => score(b) - score(a)).slice(0, 3);
    const small = evs.filter((e) => big.indexOf(e) < 0 && (e.k === 'moment' || e.k === 'game' || e.k === 'pet')).sort((a, b) => b.h - a.h).slice(0, big.length ? 1 : 2);
    const told = big.concat(small);
    if (!told.length) return { text: out + ' ' + (now.hour < 9 ? 'The town is just waking up.' : now.hour >= 21 ? 'Nothing worth telling happened. Some days are like that.' : 'Nothing worth telling yet.'), n: 0, more: 0 };
    told.forEach((e) => { out += ' ' + ST.text(e, F); });
    return { text: out, n: told.length, more: evs.length - told.length };
  };
  // ---- how two people came to be what they are to each other. Lines may point at the event behind them.
  ST.tieStory = (a, b, now, F) => {
    F = F || PLAIN; const T = ST.T, lines = [], lab = ST.relLabel(a, b), kind = ST.relKind(lab), r = a.r[b.id], rb = b.r[a.id], A = a.fn, B = b.fn, himB = him(b);
    const add = (t, ev) => lines.push({ t: t, ev: ev != null && ev > 0 && T.ei[ev] ? ev : -1 });
    const yrs = (d) => Math.max(1, Math.round((now.day - d) / 365));
    if (lab === 'Feud') {
      const f = T.ei[r[4]];
      add(A + ' and ' + B + ' haven’t spoken since ' + (f ? ST.year(f.d) : 'years back') + '.', r[4]);
      const cs = f ? ST.chain(f, 3) : [];
      if (cs.length) add('It started with this: ' + ST.text(cs[0].e, F), cs[0].e.i);
      if (cs.length > 1) add('And behind that: ' + ST.text(cs[cs.length - 1].e, F), cs[cs.length - 1].e.i);
    } else if (lab === 'Husband' || lab === 'Wife') add(B + ' is ' + A + '’s ' + lab.toLowerCase() + '.' + (a.ms && a.sp === b.id ? ' Married ' + yrs(a.ms) + (yrs(a.ms) === 1 ? ' year.' : ' years.') : ''));
    else if (kind === 'family' || kind === 'love') add(B + ' is ' + A + '’s ' + lab.toLowerCase() + '.' + (a.dt === b.id && a.dts ? ' Together ' + yrs(a.dts) + (yrs(a.dts) === 1 ? ' year.' : ' years.') : ''));
    else if (lab === 'Close friend') add(B + ' is one of ' + A + '’s closest friends.');
    else if (lab === 'Friend') add(A + ' counts ' + B + ' as a friend.');
    else if (lab === 'Boss') add(B + ' is ' + A + '’s boss at ' + ST.plName(T.L[a.job.pl]) + '.');
    else if (lab === 'Coworker') add('They work together at ' + ST.plName(T.L[a.job.pl]) + '.');
    else if (lab === 'Can’t stand') add(A + ' can’t stand ' + B + '.');
    else if (lab === 'Dislikes') add(A + ' doesn’t care for ' + B + '.');
    else add('They know each other to say hello.');
    if (r && !ST.kin(a, b) && now.day - r[2] > 400) add('They’ve known each other since ' + ST.year(r[2]) + '.');
    const ha = HH(a), hb = HH(b);
    if (ha && hb && ha !== hb && T.L[ha.pl] && T.L[hb.pl] && T.L[ha.pl].st === T.L[hb.pl].st && T.L[ha.pl].k === 'home') add('They live on the same street, ' + T.L[ha.pl].st + '.');
    const ga = a.why['grudge' + b.id], gb = b.why['grudge' + a.id];
    const said = (ev) => lines.some((l) => l.ev === ev);
    if (ga != null && T.ei[ga] && !said(ga)) add(A + ' has never let this go: ' + ST.text(T.ei[ga], F), ga);
    if (gb != null && gb !== ga && T.ei[gb] && !said(gb)) add(B + ' holds this against ' + A + ': ' + ST.text(T.ei[gb], F), gb);
    const av = r ? r[0] : 0, bv = rb ? rb[0] : 0;
    if (!a.d && !b.d && lab !== 'Feud') { if (av - bv > 32) add(A + ' thinks more of ' + B + ' than ' + B + ' does of ' + A + '.'); else if (bv - av > 32) add(B + ' thinks more of ' + A + ' than ' + A + ' does of ' + B + '.'); }
    if (r && r[1] < -30 && lab !== 'Feud') add(A + ' doesn’t trust ' + himB + '.');
    ST.knows(a).forEach((k) => { if (!k.own && k.r.v[k.ver].w.indexOf(b.id) >= 0) add(A + ' has heard that ' + ST.rumorText(k.r, k.ver, F).replace(/^The /, 'the ') + '.' + (k.wrong ? (k.r.x && k.r.x.unproven ? ' Nobody has proved it.' : ' It isn’t true.') : ' It’s true.'), k.r.ev); });
    if (b.d) add(B + ' died in ' + ST.year(b.d) + '.' + ((a.mem || []).some((m) => m[0] === b.dEv) ? ' ' + A + ' still carries it.' : ''), b.dEv);
    else if (b.aw) add(B + ' no longer lives in town.', b.awEv);
    if (ST.tieMore) ST.tieMore(a, b, now, F, add);
    const shared = T.E.filter((e) => e.m >= 2 && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0 && ST.visible(e, now) && !lines.some((l) => l.ev === e.i)).sort((x, y) => y.m - x.m || y.d - x.d).slice(0, 5).sort((x, y) => x.d - y.d);
    return { label: lab, lines: lines, shared: shared };
  };

  // ---- the newspaper
  ST.headline = (e) => ST.text(e).replace(/\.$/, '').replace(/\. .*$/, '');
  ST.news = (from, to, now, min) => ST.T.E.filter((e) => e.d >= from && e.d <= to && e.m >= (min || 2) && ST.visible(e, now) && !ST.isSecret(e) && ['funeral', 'moment', 'argue', 'favor', 'help', 'told'].indexOf(e.k) < 0).sort((a, b) => b.m - a.m || b.d - a.d || b.h - a.h);
  // Something from this date in an earlier year; failing that, from this week, and then it says so.
  ST.onThisDay = (now) => { const c = ST.ymd(now.day), dist = (e) => Math.abs(ST.ymd(e.d).d - c.d); return ST.T.E.filter((e) => { if (e.m < 3 || e.d > now.day - 300 || ST.isSecret(e)) return false; const x = ST.ymd(e.d); return x.m === c.m && Math.abs(x.d - c.d) <= 3; }).sort((a, b) => dist(a) - dist(b) || b.m - a.m || b.d - a.d)[0] || null; };

  // ---- finding things
  ST.search = (q, now) => {
    const T = ST.T, s = String(q || '').toLowerCase().trim(), out = { people: [], places: [], events: [] }; if (s.length < 2) return out;
    T.P.forEach((p) => { if ((p.fn + ' ' + p.ln + ' ' + p.bn + ' ' + (p.nk || '') + ' ' + (p.job && here(p) ? p.job.role : '')).toLowerCase().indexOf(s) >= 0) out.people.push(p); });
    out.people.sort((a, b) => (here(a) ? 0 : 1) - (here(b) ? 0 : 1) || a.ln.localeCompare(b.ln));
    T.L.forEach((l) => { if (l.k !== 'lot' && (ST.plName(l) + ' ' + ST.plKind(l) + ' ' + l.was.join(' ') + ' ' + l.st).toLowerCase().indexOf(s) >= 0) out.places.push(l); });
    const words = s.split(/\s+/);
    for (let i = T.E.length - 1; i >= 0 && out.events.length < 60; i--) { const e = T.E[i]; if (e.m < 2 || !ST.visible(e, now)) continue; const t = (ST.text(e) + ' ' + ST.year(e.d) + ' ' + ST.CATS[ST.cat(e)][0]).toLowerCase(); if (words.every((w) => t.indexOf(w) >= 0)) out.events.push(e); }
    return out;
  };
  ST.lifeOf = (p, now) => ST.T.E.filter((e) => e.m >= 1 && (e.w.indexOf(p.id) >= 0 || (e.x && (e.x.val === p.id || e.x.dead === p.id))) && ST.visible(e, now)).sort((a, b) => b.d - a.d || b.h - a.h);
  ST.records = () => {
    const T = ST.T, out = [], dead = T.P.filter((p) => p.d && p.bur), all = T.P;
    const oldest = dead.concat(T.live.map(P)).sort((a, b) => ST.age(b) - ST.age(a))[0]; if (oldest) out.push(['Oldest ever', oldest.fn + ' ' + oldest.ln + ', ' + ST.age(oldest), oldest.id]);
    const mk = all.slice().sort((a, b) => b.kids.length - a.kids.length)[0]; if (mk && mk.kids.length) out.push(['Most children', mk.fn + ' ' + mk.ln + ', ' + mk.kids.length, mk.id]);
    const lm = T.live.map(P).filter((p) => p.sp >= 0 && p.ms).sort((a, b) => a.ms - b.ms)[0]; if (lm) out.push(['Longest marriage', lm.fn + ' and ' + P(lm.sp).fn + ' ' + lm.ln + ', ' + Math.round((T.day - lm.ms) / 365) + ' years', lm.id]);
    const pie = Object.keys(T.fair).sort((a, b) => T.fair[b] - T.fair[a])[0]; if (pie) out.push(['Most pie ribbons', P(+pie).fn + ' ' + P(+pie).ln + ', ' + T.fair[pie], +pie]);
    const lj = T.live.map(P).filter((p) => p.job).sort((a, b) => a.job.since - b.job.since)[0]; if (lj) out.push(['Longest in one job', lj.fn + ' ' + lj.ln + ', ' + Math.round((T.day - lj.job.since) / 365) + ' years', lj.id]);
    const best = Object.keys(T.team).sort((a, b) => T.team[b].w - T.team[a].w)[0]; if (best) out.push(['Best season', best + ', ' + T.team[best].w + ' and ' + T.team[best].l, -1]);
    const fam = {}; T.live.map(P).forEach((p) => { fam[p.ln] = (fam[p.ln] || 0) + 1; }); const bf = Object.keys(fam).sort((a, b) => fam[b] - fam[a])[0]; if (bf) out.push(['Biggest family', 'The ' + bf + ' family, ' + fam[bf] + ' in town', -1]);
    out.push(['Buried at Hillside', dead.length + ' people', -1]);
    out.push(['Everyone who ever lived here', T.P.length + ' people', -1]);
    return out;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
