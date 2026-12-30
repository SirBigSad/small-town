// Small Town: turning the simulation into words. What happened, where everyone is right now, what they'd say,
// how they feel, why something happened and what it led to. No screen code here.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, P = ST.P, here = ST.here, HH = ST.HH;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  ST.MON = MON; ST.DOW = DOW;
  ST.dateStr = (day, long) => { const c = ST.ymd(day); return (long ? DOW[c.dow] + ' · ' : '') + MON[c.m] + ' ' + c.d + ', ' + c.y; };
  // A date from another town (a kept town, a restore point, a file), counted with that town's own day offset, not the open town's.
  // Entries kept without one: towns since build 4 count days from 100000, older ones from 0.
  ST.dateAt = (day, o) => { if (o == null) o = day > 60000 ? 100000 : 0; const t = new Date((day - o) * 86400000); return MON[t.getUTCMonth()] + ' ' + t.getUTCDate() + ', ' + t.getUTCFullYear(); };
  // A game put off by the weather (S4-A): ", moved to Saturday", ", played in the snow".
  ST.gameWx = (e) => { const x = e.x || {}; return (x.mv ? ', moved to Saturday' : '') + (x.sn ? (x.sn === 't' ? ', played through the storm' : x.sn === 'i' ? ', played on the ice' : ', played in the snow') : ''); };
  // Who made the difference in a football win (S9-B, R59): "Danny Hale ran for two."
  ST.starW = (e, F) => {
    const x = e.x || {}, id = e.w && e.w[0]; if (!x.po || id == null || !(x.us > x.them)) return '';
    const n = Math.floor(ST.hash(e.i, id, 9) * 2), t = x.po === 'K' ? (x.us - x.them <= 3 ? ['kicked the winner', 'won it with a late kick'] : ['did not miss a kick', 'kicked everything through']) : x.po === 'QB' ? ['threw for two touchdowns', 'ran the last one in from the four'] : x.po === 'RB' ? ['ran for two', 'broke a long one down the sideline'] : ['caught two in the end zone', 'made the catch of the night'];
    return ' ' + F.p(id) + ' ' + t[n] + '.';
  };
  ST.hourW = (h) => (h === 12 ? 'noon' : ST.clock(h));
  ST.clock = (h, m) => (h % 12 === 0 ? 12 : h % 12) + (m != null ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm');
  // "a" or "an" before a word or a name, by how it sounds: an Avery, a Eubanks (it starts with a "you" sound: night issue #69).
  ST.anW = (w) => (/^[aeiou]/i.test(w) && !/^(uni|use|usu|uti|ure|eu|ewe|ewi|one|once)/i.test(w) || /^(hour|honest|honor|heir)/i.test(w) ? 'an ' : 'a ') + w;
  const ageAt = (p, day) => ST.age(p, day != null ? day : ST.T.day);
  // ---- the text police (S1.3-A, Y88). ST.pro(p, form): the right word for a person, form one of he, him, his, hers,
  // himself, He, His, Him (capitals for the start of a sentence); "they" words when p is missing. Every template that
  // writes a pronoun about a person writes it through here, never as a literal beside a name.
  // ST.MARK (tests only, never in the app; tests/text.js sets it through ST.markOn) makes the words carry marks that
  // text.js reads and strips: ⟦his:id⟧ before a pronoun, ⟦p:id⟧ before a name (ST.full), ⟦age:id:n:day⟧ before an age
  // (ST.ageW), ⟦late:id⟧ before "the late" (ST.lateW), ⟦d:day⟧ before a date (ST.dateStr), ⟦$⟧ before money
  // (ST.cash, ST.cents) and ⟦t:kind⟧ before an event's sentence (ST.text); ⟦o⟧ before a pronoun the simulation wrote
  // into a moment about someone the sentence does not name (the pastor). Off, each is one flag test.
  ST.MARK = false;
  const PRO = { m: { he: 'he', him: 'him', his: 'his', hers: 'his', himself: 'himself', He: 'He', His: 'His', Him: 'Him' }, f: { he: 'she', him: 'her', his: 'her', hers: 'hers', himself: 'herself', He: 'She', His: 'Her', Him: 'Her' },
    x: { he: 'they', him: 'them', his: 'their', hers: 'theirs', himself: 'themselves', He: 'They', His: 'Their', Him: 'Them' } };
  ST.PRO = PRO;
  ST.pro = (p, form) => { const w = PRO[p && (p.sex === 'm' || p.sex === 'f') ? p.sex : 'x'][form] || form; return ST.MARK && p ? '⟦' + form + ':' + p.id + '⟧' + w : w; };
  ST.ageW = (p, n, day) => (ST.MARK && p ? '⟦age:' + p.id + ':' + n + ':' + (day != null ? day : ST.T.day) + '⟧' + n : String(n));
  // How long a baby had lived (S7-D, Y4): "a day", "9 days", "3 weeks", "11 months" (never "aged 0"). Pure.
  // Who someone gone to a sister's is staying with: their sister, or for a child who went along, their aunt (night issue #55:
  // a boy was "staying with her sister").
  const SISW = { 'to her sister’s': 1, 'to his sister’s': 1 };
  ST.sisOf = (p) => ST.pro(p, 'his') + (p.aw && (p.aw - p.b) / 365.25 < 18 ? ' aunt' : ' sister');
  ST.babyLived = (p, day) => { const d = Math.max(0, Math.round((day == null ? (p.d || ST.T.day) : day) - p.b)); if (d < 2) return 'a day'; if (d < 14) return d + ' days'; if (d < 60) return Math.floor(d / 7) + ' weeks'; const m = Math.min(11, Math.round(d / 30.44)); return m + ' months'; };
  ST.lateW = (p, cap) => (ST.MARK && p ? '⟦late:' + p.id + '⟧' : '') + (cap ? 'The late ' : 'the late ');
  // Tests only: switches the marks on (and back off). Wraps the name, date and money writers so they mark what they write.
  let MK0 = null;
  ST.markOn = (on) => {
    if (on && !MK0) {
      MK0 = { full: ST.full, dateStr: ST.dateStr, cash: ST.cash, cents: ST.cents }; ST.MARK = true;
      ST.full = (p) => (p ? '⟦p:' + p.id + '⟧' : '') + MK0.full(p);
      ST.dateStr = (day, long) => '⟦d:' + day + '⟧' + MK0.dateStr(day, long);
      ST.cash = (n, day, c) => '⟦$⟧' + MK0.cash(n, day, c);
      ST.cents = (n, day) => '⟦$⟧' + MK0.cents(n, day);
    } else if (!on && MK0) { Object.assign(ST, MK0); MK0 = null; ST.MARK = false; }
  };
  const HIS = { h: 'his', m: 'him', e: 'he', E: 'He' }; ST.HISW = HIS;
  const his = (p) => ST.pro(p, 'his'), him = (p) => ST.pro(p, 'him'), he = (p) => ST.pro(p, 'he');
  const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // A moment's words: {v} is a vehicle with its colour, {m} without (S20-C), so no make is ever written into the town.
  const momT = ST.momT = (e) => (e.x.mk == null ? e.x.t : e.x.t.replace('{v}', ST.truckW(e.x)).replace('{m}', ST.yrMk(e.x)));
  const list = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  ST.num = num; ST.list = list;
  ST.visible = (e, now) => e.d < now.day || (e.d === now.day && e.h <= now.hour);
  ST.aliveAt = (p, now) => !p.d || p.d > now.day || (p.d === now.day && (p.dh || 0) > now.hour);

  // ---- places by name
  // Before 1990 nobody here had heard of a coffee shop: the place was the lunch counter (I36). day: when (default today).
  const COFFEE = (D.BIZ.cafe && D.BIZ.cafe.fixed) || [];
  ST.eraName = (n, day) => (COFFEE.indexOf(n) >= 0 && ST.year(day != null ? day : ST.T.day) < 1990 ? 'the lunch counter' : n);
  ST.plName = (l, day) => {
    if (!l) return 'out of town';
    if (l.n) return l.k === 'cafe' ? ST.eraName(l.n, day) : l.n;
    const T = ST.T;
    if (l.k === 'home') { if (l.hh.length) { const lg = ST.longStay(l, day); return lg && lg !== ST.hhName(T.H[l.hh[0]]) ? 'the ' + lg + ' place' : 'the ' + ST.hhName(T.H[l.hh[0]]) + ' home'; } return l.ab ? 'an abandoned house' : l.was.length ? 'the old ' + l.was[l.was.length - 1] + ' place' : 'an empty house'; }
    if (l.k === 'farm') return 'the ' + (l.was[l.was.length - 1] || 'old').replace(/ farm$/, '') + ' farm';
    // A burned or flattened house: whose it was, and whether it is being fixed.
    if (l.ruin) { const ln = l.was && l.was.length ? l.was[l.was.length - 1] : ''; return l.ruin.h ? (ln ? 'the ' + ln + ' house, being fixed' : 'a house being fixed') : (ln ? 'the old ' + ln + ' place' : 'a house') + (ST.ruinWord(l) === 'storm' ? ', wrecked by the storm' : ', burned out'); }
    // (S11-A, R79) A lot where a house burned, was wrecked or went under, and nobody built again.
    if (l.nick) return 'the ' + l.nick + ' lot';
    return 'an empty lot';
  };
  // The family a house is still called after (S3-C, R51): the one that lived there longest, 15 years or more, until the
  // family there now has stayed longer ("the Weems place"). Stays with unknown days (an old save's) don't count.
  ST.longStay = (l, day) => {
    const w = l.wy; if (!w || w.length < 2) return '';
    const now = day != null ? day : ST.T.day, tot = {};
    for (let i = 0; i < w.length; i++) { if (!(w[i][1] > 0)) continue; const to = w[i][2] > 0 ? w[i][2] : w[i][2] === 0 ? now : -1; if (to < 0) continue; tot[w[i][0]] = (tot[w[i][0]] || 0) + Math.max(0, to - w[i][1]); }
    let best = '', bv = 15 * 365.25; for (const k in tot) if (tot[k] > bv) { bv = tot[k]; best = k; }
    const cur = w[w.length - 1]; return best && !(cur[0] === best) ? best : '';
  };
  ST.ruinWord = (l) => { const e = l.ruin && ST.T.ei[l.ruin.ev]; return e && e.k === 'tornado' ? 'storm' : 'fire'; };
  // One line for a burned or flattened house: when, and what comes next.
  ST.ruinLine = (l) => {
    return (ST.ruinWord(l) === 'storm' ? 'Wrecked by the storm in ' : 'Burned in ') + ST.year(l.ruin.d) + '. ' + (l.ruin.h ? 'The family is coming back once it’s fixed.' : 'Nobody is building it back.');
  };
  ST.plKind = (l) => (l.k === 'home' ? 'Home' : l.k === 'lot' ? (l.ruin ? (l.ruin.h ? 'Being fixed' : ST.ruinWord(l) === 'storm' ? 'Storm-wrecked house' : 'Burned-out house') : 'Empty lot') : l.k === 'cafe' && ST.year(ST.T.day) < 1990 ? 'Lunch counter' : D.BIZ[l.k] ? D.BIZ[l.k].label.replace(/^./, (c) => c.toUpperCase()) : { paper: 'Newspaper office', hall: 'Town hall', church: 'Church', clinic: 'Clinic', police: 'Police', bank: 'Bank', library: 'Library and post office', school: 'School', park: 'Park', cemetery: 'Cemetery', trailer: 'Trailer park', apts: 'Apartments' }[l.k] || l.k);

  // ---- what happened, in a sentence. F.p(id) writes a person's name (plain, or as a link on screen).
  const PLAIN = { p: (id, label) => { const p = P(id); return label || (p ? ST.full(p) : 'someone'); }, f: (id) => { const p = P(id); return p ? p.fn : 'someone'; } };
  const whyLeft = { 'to find work': 'to find work', 'the city': 'for the city', 'nowhere to live': 'because there was nowhere to live', 'after the divorce': 'after the divorce', 'after losing the house': 'after losing the house', orphaned: 'to live with relatives', 'gone after jail': 'after jail', 'to be near family': 'to be near family', 'a fresh start': 'for a fresh start', 'a job elsewhere': 'to be nearer work', 'ran off to Milford': 'for Milford', 'to her sister’s': 'for her sister’s', 'to his sister’s': 'for his sister’s', 'after losing the farm': 'after losing the farm' };
  ST.whyLeft = whyLeft;
  const BACKW = { 'after college': ' from college', 'after the service': ' from the service', 'after the funeral': ' to stay after the funeral', 'to look after family': ' to look after family', 'to try again': ' to try again', 'to ride it out': ' to ride it out' }; // (the other reasons are told in view2.js, RET8)
  // ---- names as they were on the day. A wife may take her husband's name at a wedding and go back to her own after a
  // divorce; those events keep the name she had before (x.ln0), so old news names people as the town knew them then.
  // Towns saved before build 5 kept no record, so for them it is a best guess.
  let lnIdx = null, lnKey = '', lnT = null;
  const lnIndex = () => {
    const T = ST.T, key = T.seed + ':' + T.eid + ':' + T.E.length;
    if (key === lnKey && lnT === T) return lnIdx;
    lnIdx = {}; lnKey = key; lnT = T;
    T.E.forEach((e) => { if (e.k === 'wedding' || e.k === 'divorce' || e.k === 'awaywed' || e.k === 'awaydiv') e.w.forEach((id) => { const p = P(id); if (p && p.sex === 'f') (lnIdx[id] = lnIdx[id] || []).push(e); });
      else if (e.k === 'adoptedout' && e.x && e.x.kl) e.x.kl[0].forEach((id) => { (lnIdx[id] = lnIdx[id] || []).push(e); }); }); // (a baby takes the new family's name, S8-A)
    return lnIdx;
  };
  // The surname p had just before event number ei.
  // A name at the end of a sentence: "Jr." already has its full stop.
  ST.fullS = (p) => { const s = ST.full(p); return /\.$/.test(s) ? s : s + '.'; };
  ST.lnAt = (p, ei) => {
    if (!p) return '';
    const evs = lnIndex()[p.id]; if (!evs) return p.ln;
    let ln = p.ln;
    for (let i = evs.length - 1; i >= 0 && evs[i].i >= ei; i--) {
      const e = evs[i], o = P(e.w[0] === p.id ? e.w[1] : e.w[0]);
      if (e.k === 'adoptedout') { ln = e.x.kl[1]; continue; }
      if (e.x && e.x.ln0 !== undefined) { if (e.x.ln0 && e.x.ln0[0] === p.id) ln = e.x.ln0[1]; continue; }
      if (e.k === 'wedding') { if (o && ln === o.ln) { const prev = evs.slice(0, i).reverse().find((x) => x.k === 'wedding'); ln = prev && P(prev.w[0] === p.id ? prev.w[1] : prev.w[0]) ? P(prev.w[0] === p.id ? prev.w[1] : prev.w[0]).ln : p.bn; } }
      else if (o && ln === p.bn && o.ln !== p.bn) ln = o.ln;
    }
    return ln;
  };
  // Every surname p has gone by, oldest first: [{ ln, d, ev }]. The first is the name p was born with. d is 0 when the
  // change happened before p came to town.
  ST.nameTrail = (p) => {
    if (!p) return [];
    const out = [{ ln: p.bn || p.ln, d: p.b, ev: 0 }], evs = lnIndex()[p.id] || [], first = ST.lnAt(p, -1);
    if (first !== out[0].ln) out.push({ ln: first, d: 0, ev: 0 });
    evs.forEach((e) => { const ln = ST.lnAt(p, e.i + 1); if (ln !== out[out.length - 1].ln) out.push({ ln: ln, d: e.d, ev: e.i }); });
    if (out[out.length - 1].ln !== p.ln) out.push({ ln: p.ln, d: 0, ev: 0 });
    return out;
  };
  let curEv = null;
  // How a fire started, in one sentence (S15-A, D95): how old the wiring was, or since when the furnace had been out.
  ST.fireCauseW = (e) => {
    const x = e.x, f = x.cause === 'a space heater' && e.c && ST.T.ei[e.c[0]]; if (x.cause === 'suspicious') return 'Nobody could say how it started.';
    return 'The cause was ' + (x.wy > 40 ? 'wiring ' + x.wy + ' years old' : x.cause) + '.' + (f && (f.k === 'partfail' || f.k === 'fixedagain') ? ' The furnace had been out since ' + ST.MONTHS[ST.ymd(f.d).m] + '.' : '');
  };
  const LN = (id) => (curEv ? ST.lnAt(P(id), curEv.i) : P(id).ln);
  ST.LN = LN;
  const pair = (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]);
  const fam = (e, F) => (e.w.length > 2 ? 'The ' + LN(e.w[0]) + ' family' : list(e.w.map((id) => F.p(id))));
  // Town buildings read as ordinary words in a sentence: "at the police station", not "at Police Station".
  const PUBN = { 'Police Station': 'the police station', 'Town Hall': 'town hall', 'The Clinic': 'the clinic', 'Library & Post Office': 'the library', 'Library': 'the library', 'Post Office': 'the post office', 'The Ledger': 'the Ledger' };
  // " at the diner" for talk that happened somewhere public (S1-C: talk now carries where it happened); nothing for a home.
  const atPub = (e, T) => (e.p != null && e.p >= 0 && T.L[e.p] && T.L[e.p].n && ST.isPublic && ST.isPublic(e.p) ? ' at ' + pn(e, T) : '');
  // A rule of the bar in words. x: { a, b } for the two who sit apart; F: how to say a name (plain when there is none).
  ST.ruleW = (r, x, F, up) => { const w = (D.BARRULES[r] || ['', ''])[up ? 1 : 0], n = (id) => (F ? F.p(id) : ST.P(id) ? ST.full(ST.P(id)) : 'somebody'); return w.replace('{a}', () => n(x.a)).replace('{b}', () => n(x.b)); };
  const pn = (e, T) => { const n = ST.eraName((e.x && e.x.pn) || ST.plName(T.L[e.p], e.d), e.d); return PUBN[n] || n; };
  ST.pnEv = pn;
  // Goods, dishes and prices (S14-B, D62, D64). ST.goodOf: a good by its key (D.GOODS). ST.dishW: a dish in the middle of a
  // sentence. ST.menuCash: a price as a board shows it, in the dollars of its day, to the nearest nickel (pr: the board, 100 = ordinary).
  ST.goodOf = (key) => { for (const k in D.GOODS) { const g = D.GOODS[k].find((x) => x[0] === key); if (g) return g; } return [key, 'goods', 'thing', 1, 1, '']; };
  ST.dishW = (kind, i) => { const M = D.MENU[kind], d = M && M[i]; return d ? d[0].replace(/^./, (c) => c.toLowerCase()) : 'cooking'; };
  ST.menuCash = (n, day, pr) => { const px = ST.WY(ST.year(day)).px; return ST.cash(Math.max(1, Math.round(n * px * (pr || 100) / 5)) / 20 / px, day, true); };
  ST.supplyW = (kind, key) => { const r = (D.SUPPLY[kind] || []).find((x) => x[0] === key); return r ? r[1] : 'goods'; };
  // The note on a shop's door for a funeral (S14-A, D67): “CLOSED 10-1 FOR GENE”.
  ST.closedNote = (e) => 'CLOSED ' + (e.x.a % 12 || 12) + '–' + (e.x.z % 12 || 12) + ' FOR ' + (P(e.w[0]) ? P(e.w[0]).fn.toUpperCase() : 'A FUNERAL');
  // A place as an ordinary word in a sentence ("the police station", "town hall", "Mae’s Diner").
  ST.plWord = (l, day) => { const n = ST.eraName(ST.plName(l, day), day); return PUBN[n] || n; };
  const oldName = (was) => String(was || '').replace(/^The /, '');
  // Two shop names are the same one, give or take "The" and capitals (S0.5-0: no diner opens "in the old" diner of its own name).
  ST.sameName = (a, b) => !!a && !!b && oldName(a).toLowerCase() === oldName(b).toLowerCase();
  const opened = (e, F, T) => {
    const name = pn(e, T), raw = (e.x && e.x.pn) || ST.plName(T.L[e.p], e.d), was = e.x.was;
    if (was && (ST.sameName(was, raw) || ST.sameName(was, name))) return F.p(e.w[0]) + (name.indexOf(LN(e.w[0])) >= 0 ? ' reopened ' + name + '.' : ' opened a ' + D.BIZ[e.x.type].label + ', ' + name + '.');
    return F.p(e.w[0]) + ' opened a ' + D.BIZ[e.x.type].label + ', ' + name + (was ? ', in the old ' + oldName(was) + ' building' : '') + '.';
  };
  const TXT = {
    founded: (e, F, T) => e.x.n + ' people came to work the new mill, and ' + T.name + ' was founded.',
    birth: (e, F) => F.p(e.w[0]) + ' was born to ' + F.p(e.w[1]) + (e.w[2] != null ? ' and ' + F.p(e.w[2]) : '') + (e.x && e.x.after != null ? ', named for ' + (e.x.after === e.w[2] ? his(P(e.w[0])) + ' father' : e.x.after === e.w[1] ? his(P(e.w[0])) + ' mother' : (P(e.w[0]).pa.some((q) => q >= 0 && P(q) && P(q).pa.indexOf(e.x.after) >= 0) ? his(P(e.w[0])) + (P(e.x.after) && P(e.x.after).sex === 'f' ? ' grandmother, ' : ' grandfather, ') : '') + F.p(e.x.after)) : '') + '.',
    death: (e, F) => { const c = e.x.c, q = P(e.w[0]); if (q && e.x.a < 1) return F.p(e.w[0]) + (c === 'crib death' ? ' died in ' + his(q) + ' crib, ' + ST.babyLived(q, e.d) + ' old.' : ' died ' + ST.babyLived(q, e.d) + ' old' + (c === 'born too early' ? ', born too early.' : ' of ' + c + '.')); if (c === 'the pond behind the house') return F.p(e.w[0]) + ' drowned in the pond behind the house at ' + ST.ageW(q, e.x.a, e.d) + '.'; return F.p(e.w[0]) + (c === 'in their sleep' ? ' died in ' + his(P(e.w[0])) + ' sleep at ' + ST.ageW(P(e.w[0]), e.x.a, e.d) : ' died at ' + ST.ageW(P(e.w[0]), e.x.a, e.d) + (c.indexOf('the ') === 0 || c.indexOf('a ') === 0 || c.indexOf('an ') === 0 ? (/wreck|fall|accident|fight|flood|fire|tornado|cold|war$/.test(c) ? ' in ' : ' of ') + c : ' of ' + c)) + '.'; },
    funeral: (e, F) => { const q = P(e.w[0]); if (q && q.d && q.d - q.b < 5 * 365.25) return 'The family buried ' + F.p(e.w[0]) + '.' + (e.x.n >= 12 ? ' About ' + ST.num(e.x.n) + ' people stood with them.' : ''); return (e.x.n <= 2 ? 'Hardly anyone came to bury ' : e.x.n < 12 ? 'Only ' + e.x.n + ' people came to bury ' : 'About ' + ST.num(e.x.n) + ' people came to bury ') + F.p(e.w[0]) + '.' + (e.x.flag ? ' There was a flag on the coffin.' : '') + (e.x.big && e.x.prev != null && P(e.x.prev) ? ' More came than for ' + F.f(e.x.prev) + '.' : '') + (e.x.vfd ? ' The fire truck led the way to the cemetery.' : ''); }, // (S7-C, R34: the town's biggest; a fire department man; a small child: never how few came, S7 review)
    dating: (e, F) => pair(e, F) + ' started going together.',
    breakup: (e, F) => pair(e, F) + ' broke up' + (e.x.yrs >= 1 ? ' after ' + Math.round(e.x.yrs) + (Math.round(e.x.yrs) === 1 ? ' year' : ' years') : '') + '.',
    engaged: (e, F) => pair(e, F) + ' got engaged.',
    wedding: (e, F, T) => pair(e, F) + ' were married' + (e.p != null && e.p >= 0 && T.L[e.p] && T.L[e.p].k === 'hall' ? ' at the town hall' : '') + '.' + (e.x && e.x.nf && e.x.nf.length ? (e.x.nf.length > 1 ? ' Neither father came.' : ' ' + F.f(e.x.nf[0]) + ' didn’t come.') : '') + (e.x && e.x.gift ? ' The families gave them ' + ST.cash(e.x.gift, e.d) + ' to start out.' : ''),
    affair: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' began seeing each other in secret.',
    told: (e, F, T) => F.p(e.w[0]) + ' told ' + F.p(e.w[1]) + ' what people were saying' + atPub(e, T) + '.',
    cook: (e, F) => F.p(e.w[0]) + ' has been making drugs in ' + ST.pro(P(e.w[0]), 'his') + ' trailer.',
    confront: (e, F) => (e.x.true ? F.p(e.w[0]) + ' confronted ' + F.p(e.w[1]) + ' about the affair. It was true.' : F.p(e.w[0]) + ' accused ' + F.p(e.w[1]) + ' of an affair. The story was wrong.'),
    stayed: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' decided to stay together.',
    divorce: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' divorced' + (e.x.yrs > 0 ? ' after ' + e.x.yrs + (e.x.yrs === 1 ? ' year' : ' years') : '') + '.',
    slander: (e, F) => F.p(e.w[0]) + ' found out ' + (e.w[1] != null ? F.p(e.w[1]) + ' had been spreading' : 'someone had spread') + ' a false story about ' + him(P(e.w[0])) + '.',
    argue: (e, F, T) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' argued about ' + e.x.t + (e.p != null && e.p >= 0 && T.L[e.p].n ? ' at ' + (PUBN[T.L[e.p].n] || T.L[e.p].n) : '') + '.',
    feud: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' stopped speaking to each other.',
    peace: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' made peace.',
    favor: (e, F, T) => F.p(e.w[0]) + ' did ' + F.p(e.w[1]) + ' a good turn' + atPub(e, T) + '.',
    help: (e, F, T) => (e.x.k === 'jar' ? F.p(e.w[0]) + ' put a jar on the bar at ' + pn(e, T) + ' for ' + F.p(e.w[1]) + '. ' + (e.x.g < 10 ? ['', '', '', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][e.x.g] : e.x.g) + ' families put in ' + ST.cash(e.x.n, e.d) + '.' : F.p(e.w[0]) + ({ ill: ' sat with ' + F.p(e.w[1]) + ' through a bad week', grief: ' brought supper to ' + F.p(e.w[1]) + ' all week', broke: ' quietly covered a bill for ' + F.p(e.w[1]), snow: ' dug ' + F.p(e.w[1]) + ' out after the storm', heat: ' looked in on ' + F.p(e.w[1]) + ' every day of the heat wave', house: ' came over and fixed up the house for ' + F.p(e.w[1]) }[e.x.k] || ' helped ' + F.p(e.w[1])) + '.'),
    hired: (e, F, T) => (e.x.mv ? F.p(e.w[0]) + ' went on ' + (e.x.sh === 2 ? 'nights' : 'second shift') + ' at ' + pn(e, T) + '.' : F.p(e.w[0]) + (e.x.back ? ' was hired back ' : ' was hired ') + (e.x.role === 'road crew' ? 'on the road crew' : 'as ' + e.x.role) + ' at ' + pn(e, T) + (e.x.sh ? (e.x.sh === 2 ? ', on nights' : ', on second shift') : '') + (e.x.mo >= 4 ? ' after ' + e.x.mo + ' months out of work' : '') + '.' + (e.x.gen >= 2 && P(e.w[0]) ? ' The ' + (['', '', 'second', 'third', 'fourth'][e.x.gen] || 'fourth') + ' ' + P(e.w[0]).ln + ' in that job.' : '')),
    commute: (e, F) => F.p(e.w[0]) + ' took a job at ' + e.x.what + ' in ' + e.x.town + (e.x.mo >= 4 ? ' after ' + e.x.mo + ' months out of work' : '') + '.',
    laidoff: (e, F, T) => (e.x.k === 'commute' ? F.p(e.w[0]) + ' lost the job at ' + e.x.what + ' in ' + e.x.town + '.' : e.x.k === 'closed' ? F.p(e.w[0]) + ' lost ' + his(P(e.w[0])) + ' job when ' + pn(e, T) + ' closed.' : F.p(e.w[0]) + ' was laid off from ' + pn(e, T) + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + '.'),
    layoffs: (e, F) => 'The mill laid off ' + e.x.n + (e.x.n === 1 ? ' worker' : ' workers') + ST.custWhy(e) + '.',
    fired: (e, F, T) => F.p(e.w[0]) + ' was fired from ' + pn(e, T) + '.',
    promoted: (e, F, T) => F.p(e.w[0]) + ' was made ' + e.x.role + ' at ' + pn(e, T) + '.',
    retired: (e, F, T) => F.p(e.w[0]) + ' retired' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + (e.x.role === 'owner' ? ' from running ' : ' as ' + e.x.role + ' at ') + pn(e, T) + '.',
    opened: (e, F, T) => (e.x.type === 'farm' ? F.p(e.w[0]) + (!e.x.was ? ' took over an old farm.' : / farm$/.test(e.x.was) ? ' took over the old ' + e.x.was + '.' : ' started a farm on the old ' + oldName(e.x.was) + ' place.') : opened(e, F, T)) + (e.x.stake && P(e.x.sb) && P(e.w[0]) ? ' ' + ST.pro(P(e.w[0]), 'His') + ' ' + (P(e.x.sb).sex === 'm' ? 'father' : 'mother') + ' put up ' + ST.cash(e.x.stake, e.d) + ' of it.' : ''),
    closed: (e) => e.x.name + ' closed' + (e.x.yrs >= 2 ? ' after ' + e.x.yrs + ' years' : '') + (e.x.k === 'red' ? (e.x.ry >= e.x.yrs - 1 ? ', most of them without a living in it' : ', the last ' + e.x.ry + ' without a living in it') : '') + ({ noheir: ' with no one to take it over', fire: ' after the fire', tornado: ' after the tornado', left: '', farmlost: ' when the bank took the land', landsold: ' when the land was sold', sold: ' when the owner sold out to the Dollar Barn' }[e.x.k] || '') + (e.x.tb ? ', with ' + ST.cash(e.x.tb, e.d) + ' still owed on its book' : '') + '.',
    tookover: (e, F, T) => (e.x.how === 'bought' ? F.p(e.w[0]) + ' bought ' + (e.x.was || pn(e, T)) + ' from the ' + LN(e.w[1]) + ' family' + (e.x.was ? ' and renamed it ' + pn(e, T) : '') + '.' : F.p(e.w[0]) + ' took over ' + pn(e, T) + ' from ' + F.p(e.w[1]) + '.'),
    // S19-C, D66 and D74 (sim16.js): x.on is the name on the papers, when the sign kept the old one.
    handover: (e, F, T) => F.p(e.w[0]) + ' bought ' + pn(e, T) + ' from ' + F.p(e.w[1]) + ' on a handshake: ten years of payments.',
    lastpayment: (e, F, T) => F.p(e.w[0]) + ' made the last payment on ' + (e.x.on || pn(e, T)) + '.' + (e.x.on ? ' The sign still says ' + ((e.x && e.x.pn) || ST.plName(T.L[e.p], e.d)) + '.' : ' It’s all paid for.') + (P(e.w[1]) && P(e.w[1]).d && P(e.w[1]).d <= e.d ? ' ' + F.p(e.w[1]) + ' didn’t live to see it.' : ''),
    barrule: (e, F, T) => 'New rule at ' + pn(e, T) + ': ' + ST.ruleW(e.x.r, e.x, F) + '.',
    millsold: () => 'The mill was sold to an outside company.',
    expand: (e) => (e.x && e.x.ln >= 0 ? 'The mill put a new machine on line ' + ST.D.MILLLINE[e.x.ln][0] + ' and started hiring.' : 'The mill had more work than hands and started hiring.'),
    millclosed: (e) => 'The mill shut its doors after ' + e.x.yrs + ' years. ' + e.x.n + ' people lost their jobs in one day.',
    millreopen: (e, F) => 'The mill reopened' + (e.w.length ? ' under ' + F.p(e.w[0]) : ' under new owners') + '.' + (e.x && e.x.back ? ' ' + e.x.back + (e.x.back === 1 ? ' person it laid off is' : ' people it laid off are') + ' back on the line.' : ''),
    broke: (e, F) => 'The ' + LN(e.w[0]) + ' household fell behind on its bills.',
    foreclosed: (e, F) => (e.x.own ? 'The bank took the ' + LN(e.w[0]) + ' house.' : 'The ' + LN(e.w[0]) + ' family was evicted.'),
    boughthome: (e, F, T) => fam(e, F) + ' bought ' + (e.x.was ? 'the old ' + e.x.was + ' place' : 'a house') + ' on ' + T.L[e.p].st + '.',
    builthome: (e, F, T) => fam(e, F) + ' built a house on ' + T.L[e.p].st + '.',
    movedout: (e, F) => F.p(e.w[0]) + ' moved into a place of ' + his(P(e.w[0])) + ' own.',
    movedin: (e, F) => F.p(e.w[0]) + ' moved in with ' + F.p(e.w[1]) + '.' + (e.x && e.x.home ? ' The family moved into the old house.' : e.x && e.x.sold ? ' The old house was sold.' : ''),
    inherit: (e, F, T) => F.p(e.w[0]) + ' moved into the family home on ' + T.L[e.p].st + '.',
    orphans: (e, F) => F.p(e.w[e.w.length - 1]) + ' took in ' + list(e.w.slice(0, -1).map(F.f)) + '.',
    left: (e, F, T) => {
      // A fresh start names what it was a fresh start from: the divorce, a death, the money (its cause on record).
      if (e.x.why === 'a fresh start') {
        const c = e.c && T.ei[e.c[0]], from = !c ? '' : c.k === 'divorce' ? ' after the divorce' : c.k === 'death' ? ' after ' + F.p(c.w[0]) + '\'s death' : c.k === 'broke' ? ' after the money ran out' : c.k === 'tight' ? ' when money got tight' : '';
        const who = e.x.fam && e.x.n > 1 ? 'The ' + (P(e.w[0]) ? LN(e.w[0]) : '') + ' family' : F.p(e.w[0]);
        return who + ' left town for a fresh start' + from + '.' + (e.x.yrs >= 3 ? ' ' + (e.x.fam && e.x.n > 1 ? 'They' : ST.pro(P(e.w[0]), 'He')) + ' had lived here ' + e.x.yrs + ' years.' : '');
      }
      return e.x.fam && e.x.n > 1 ? 'The ' + (P(e.w[0]) ? LN(e.w[0]) : '') + ' family left town ' + (whyLeft[e.x.why] || '') + (e.x.yrs >= 3 ? ' after ' + e.x.yrs + ' years' : '') + '.' : F.p(e.w[0]) + ' left town ' + (whyLeft[e.x.why] || e.x.why) + '.';
    },
    college: (e, F) => F.p(e.w[0]) + ' left for college.',
    enlisted: (e, F) => F.p(e.w[0]) + ' enlisted and shipped out.',
    // "came home from college", "came home to look after family after 16 years away", "came home after 16 years away, to stay
    // after the funeral" (never "after ... after ...").
    returned: (e, F) => { const w = e.x.why, b = BACKW[w] || '', y = e.x.yrs >= 3 ? ' after ' + e.x.yrs + ' years away' : ''; return list(e.w.map((id) => F.p(id))) + ' came home' + (b && y && / after /.test(b) ? y + ',' + b : b + y) + '.'; },
    arrived: (e, F, T) => (e.x.sb ? F.p(e.w[0]) + ' was brought in from away to work behind the picket line.' : e.x.role ? F.p(e.w[0]) + ' came to town as the new ' + e.x.role + '.' : (e.x.n > 1 ? 'The ' + LN(e.w[0]) + ' family' : F.p(e.w[0])) + ' moved into ' + (e.x.was ? 'the old ' + e.x.was + ' place' : T.L[e.p].k === 'home' ? 'a house' : pn(e, T)) + ' on ' + T.L[e.p].st + ST.cameFor(e, F, T) + '.'),
    graduated: (e, F) => e.x.n + (e.x.n === 1 ? ' senior' : ' seniors') + ' graduated. ' + F.p(e.x.val) + ' was valedictorian.' + (e.x.away ? (e.x.n === 1 ? ' ' + ST.pro(P(e.x.val), 'He') + ' is leaving town.' : ' ' + (e.x.away === e.x.n ? 'All' : e.x.away) + ' of them ' + (e.x.away === 1 ? 'is' : 'are') + ' leaving town.') : ''),
    drinking: (e, F) => F.p(e.w[0]) + ' started drinking hard.',
    sober: (e, F) => F.p(e.w[0]) + ' quit drinking.',
    relapse: (e, F) => F.p(e.w[0]) + ' started drinking again.',
    dui: (e, F) => F.p(e.w[0]) + ' was picked up for drunk driving.',
    crash: (e, F) => F.p(e.w[0]) + ' wrecked ' + ST.spotAt(e.x.at) + (e.x.drunk ? ', drunk' : '') + (e.w[1] != null ? (e.x.pass ? ', with ' + F.p(e.w[1]) + ' riding along' : ', hitting ' + F.p(e.w[1])) : '') + '.' + (e.x.dead != null ? ' ' + F.f(e.x.dead) + ' was killed.' : e.x.died ? ' ' + F.f(e.w[0]) + ' was killed.' : ''),
    fight: (e, F, T) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' came to blows at ' + pn(e, T) + '.',
    killing: (e, F) => F.p(e.w[0]) + ' killed ' + F.p(e.w[1]) + ' in a fight outside the bar.',
    theft: (e, F, T) => F.p(e.w[0]) + ' stole ' + ST.cash(e.x.amt, e.d) + ' from ' + pn(e, T) + '.',
    arrest: (e, F) => F.p(e.w[0]) + ' was arrested for theft.',
    embezzle: (e, F, T) => F.p(e.w[0]) + ' was caught taking ' + ST.cash(e.x.amt, e.d) + ' from ' + pn(e, T) + '.',
    jailed: (e, F) => F.p(e.w[0]) + (e.x.mo >= 200 ? ' was sent to prison.' : ' was sent to the county jail for ' + e.x.mo + ' months.'),
    released: (e, F) => F.p(e.w[0]) + ' came home from jail.',
    vandal: (e, F) => F.p(e.w[0]) + ' vandalized ' + e.x.what + '.' + (e.x.cg ? ' The police worked out who it was and brought ' + ST.pro(P(e.w[0]), 'him') + ' home.' : ''),
    diagnosed: (e, F) => F.p(e.w[0]) + ' was diagnosed with ' + e.x.k + '.' + (e.x.early ? ' The doctor caught it early.' : e.x.late ? ' By the time it was found, it had spread.' : '') + (e.x.po ? ' ' + ST.pro(P(e.w[0]), 'He') + ' had put off the doctor for ' + e.x.po + ' weeks.' : ''), // (S7-B, R41; x.late S7 review)
    recovered: (e, F) => F.p(e.w[0]) + ' was given a clean bill of health.',
    millaccident: (e, F) => F.p(e.w[0]) + ' was killed in an accident at the mill.',
    fire: (e, F, T) => 'Fire destroyed ' + (e.x.name || (e.w.length ? 'the ' + LN(e.w[0]) + ' home on ' + T.L[e.p].st : 'a house on ' + T.L[e.p].st)) + '. ' + ST.fireCauseW(e),
    flood: (e) => (e.x.levee ? 'The creek rose, and the levee held.' : e.x.over ? 'The creek went over the top of the levee, into Creek Rd and the trailer park.' : 'The creek flooded Creek Rd and the trailer park.'),
    rescue: (e, F) => F.p(e.w[0]) + ' pulled ' + F.p(e.w[1]) + ' out of the flood water.',
    blizzard: (e) => 'A blizzard dropped ' + e.x.inches + ' inches and shut the town for two days.',
    tornado: (e) => 'A tornado tore through town and destroyed ' + e.x.n + (e.x.n === 1 ? ' building' : ' buildings') + (e.x.siren ? '.' : '. There was no warning.'),
    drought: () => 'A dry summer ruined the crops.',
    fundraiser: (e) => 'First Church raised ' + ST.cash(e.x.amt, e.d) + ' for the families.',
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
    game: (e, F, T) => T.name.split(' ')[0] + (e.x.us > e.x.them ? ' beat ' : ' lost to ') + e.x.opp + ', ' + e.x.us + ' to ' + e.x.them + ST.gameWx(e) + '.' + ST.starW(e, F),
    homecoming: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' were crowned at homecoming.',
    season: (e) => 'The team finished ' + e.x.w + ' and ' + e.x.l + '.',
    title: (e) => 'The team won the conference title, finishing ' + e.x.w + ' and ' + e.x.l + '.',
    mergeplan: (e) => 'The state proposed merging the school with Milford. Only ' + e.x.n + ' students are enrolled.',
    mergeoff: () => 'Enrollment recovered and the school merger was dropped.',
    schoolclosed: () => 'The school closed. Students now ride the bus to Milford.',
    parade: (e, F) => (e.w.length ? F.p(e.w[0]) + ', ' + ST.ageW(P(e.w[0]), e.x.a, e.d) + ', led the Fourth of July parade' + (e.x.mv ? ', a day late for the storm,' : '') + (e.x.mayor ? ' as mayor.' : ' as the oldest resident.') : 'The Fourth of July parade went down Main St' + (e.x.mv ? ', a day late for the storm.' : '.')),
    fair: (e, F) => F.p(e.w[0]) + ' won the pie contest at the county fair' + (e.x.n > 1 ? ' for the ' + ord(e.x.n) + ' time' : '') + (e.x.mv ? ', held over to Sunday for the storm' : '') + '.',
    pageant: (e) => ST.num(e.x.n) + (e.x.n === 1 ? ' person' : ' people') + ' came to the Christmas pageant at First Church.',
    // A moment's words were written by the simulation on the day, its money already in that day's dollars and a pronoun
    // or two in them: the first person's own goes through ST.pro again; the pastor's (not named in it) and the money are
    // marked as written for the text police (S1.3-A).
    // ({0h}: that person's his or her through ST.pro, S7-A, night issue #41.)
    // ({0m}: him or her, {0e}: he or she, {0E}: He or She: PREP before S16, night issue #70. An older town's record may say
    // “{0h} said fine” at the start of a sentence, written by mistake.)
    moment: (e, F) => momT(e).replace(/\{0h\} (said fine|had no idea)/g, '{0E} $1').replace(/\{(\d)([fhmeE]?)\}/g, (m, i, f) => (f === 'f' ? F.f(e.w[+i]) : f ? ST.pro(P(e.w[+i]), HIS[f]) : F.p(e.w[+i])))
      .replace(/ with (his|her) hands\./, () => ' with ' + his(P(e.w[0])) + ' hands.').replace(/ more like (himself|herself) lately\./, () => ' more like ' + ST.pro(P(e.w[0]), 'himself') + ' lately.').replace(/ question (he|she) couldn/, (m, w) => ' question ' + (ST.MARK ? '⟦o⟧' : '') + w + ' couldn')
      .replace(/\$\d[\d,.]*/g, (m) => (ST.MARK ? '⟦$⟧' : '') + m),
    pet: (e, F) => (e.x.k === 'died' ? 'The ' + LN(e.w[0]) + ' family’s ' + e.x.a + ', ' + e.x.n + ', died at ' + e.x.yrs + '.' : F.p(e.w[1]) + ' found the ' + LN(e.w[0]) + ' family’s lost ' + e.x.a + ', ' + e.x.n + '.')
  };
  ST.TXT = TXT;
  // The soft lines for the kinds in D.SOFT, used with Grown-up content off (S1-A). Later stages add theirs here.
  const TXTSOFT = ST.TXTSOFT = {
    affair: (e, F) => F.p(e.w[0]) + ' and ' + F.p(e.w[1]) + ' started seeing each other, though they should not have.',
    cook: (e, F) => F.p(e.w[0]) + ' has been making drugs in ' + ST.pro(P(e.w[0]), 'his') + ' trailer.',
    // (S8-C, R42)
    hardhouse: (e, F) => 'Things aren’t good at the ' + LN(e.w[0]) + ' place.',
    confront: (e, F) => (e.x.true ? F.p(e.w[0]) + ' asked ' + F.p(e.w[1]) + ' straight out about seeing someone else. It was true.' : F.p(e.w[0]) + ' asked ' + F.p(e.w[1]) + ' straight out about seeing someone else. It wasn’t true.')
  };
  ST.text = (e, F) => {
    let f = TXT[e.k]; if (!f) return e.k;
    const soft = ST.W && ST.W.soft && ST.W.soft();
    if (soft && D.SOFT && D.SOFT[e.k] && TXTSOFT[e.k]) f = TXTSOFT[e.k];
    F = F || PLAIN; const G = { p: (id, label) => { const p = P(id); if (label || !p) return mkP(id, F.p(id, label)); const ln = ST.lnAt(p, e.i); return ln === p.ln ? F.p(id) : mkP(id, F.p(id, p.fn + ' ' + ln + ST.sfx(p))); }, f: (id) => mkP(id, F.f(id)) };
    const was = curEv; curEv = e;
    // ("Jr." at the end of a sentence never gets a second full stop: linked text keeps its own rule in screens.js.)
    try { const t = f(e, G, ST.T).replace(/\b(Jr|Sr)\.([\u0002\u27e7]?)\.(?!\.)/g, '$1.$2'); return (ST.MARK ? '⟦t:' + e.k + '⟧' : '') + (soft ? adult(t, e.k) : t); } catch (x) { return e.k; } finally { curEv = was; }
  };
  ST.PLAIN = PLAIN;
  // In mark mode (tests only) a name written without ST.full still carries its person's mark.
  const mkP = (id, s) => (ST.MARK && P(id) && String(s).indexOf('⟦p:') < 0 ? '⟦p:' + id + '⟧' + s : s);
  ST.mkP = mkP;
  // Which color and label an event gets.
  // Whether an event is about someone under 18 expecting a baby (S8-A): D.TEENPREG, and the birth and wedding that follow.
  ST.teenPreg = (e) => {
    if (!e) return false; const x = e.x || {}, u = (id) => { const p = P(id); return !!p && (e.d - p.b) / 365.25 < 18; };
    if (e.k === 'expecting') return !!x.tn;
    if (e.k === 'birth') return u(e.w[1]);
    if (e.k === 'wedding' || (e.k === 'engaged' && x.shotgun)) return u(e.w[0]) || u(e.w[1]);
    if (e.k === 'boyleft') { const c = e.c && ST.T.ei[e.c[0]]; return u(e.w[0]) || !!(c && c.x && c.x.tn); }
    return e.k !== 'engaged' && !!D.TEENPREG[e.k];
  };
  const CAT = { birth: 'family', death: 'loss', funeral: 'loss', dating: 'love', breakup: 'love', engaged: 'love', wedding: 'love', affair: 'gossip', told: 'gossip', confront: 'gossip', stayed: 'love', divorce: 'love', slander: 'gossip', argue: 'trouble', feud: 'trouble', peace: 'family', favor: 'family', help: 'family',
    handover: 'work', lastpayment: 'work', barrule: 'town', hired: 'work', commute: 'work', laidoff: 'work', layoffs: 'work', fired: 'work', promoted: 'work', retired: 'work', opened: 'work', closed: 'work', tookover: 'work', millsold: 'work', expand: 'work', millclosed: 'work', millreopen: 'work', broke: 'money', foreclosed: 'money', boughthome: 'money', builthome: 'money',
    movedout: 'family', movedin: 'family', inherit: 'family', orphans: 'family', left: 'town', college: 'school', enlisted: 'town', returned: 'town', arrived: 'town', graduated: 'school', drinking: 'trouble', sober: 'family', relapse: 'trouble', dui: 'trouble', crash: 'loss', fight: 'trouble', killing: 'loss', theft: 'trouble', arrest: 'trouble', embezzle: 'trouble', jailed: 'trouble', released: 'town', vandal: 'trouble',
    diagnosed: 'loss', recovered: 'family', millaccident: 'loss', fire: 'loss', flood: 'weather', rescue: 'family', blizzard: 'weather', tornado: 'weather', drought: 'weather', fundraiser: 'town', recession: 'money', recovery: 'money', bypassprop: 'town', bypassbuilt: 'town', bypasscancel: 'town', dollaropen: 'work', vote: 'town', seat: 'town', mayor: 'town', announce: 'town', election: 'town', game: 'school', homecoming: 'school', season: 'school', title: 'school', mergeplan: 'school', mergeoff: 'school', schoolclosed: 'school', parade: 'town', fair: 'town', pageant: 'town', pet: 'family', founded: 'town' };
  ST.CATMAP = CAT;
  ST.CATS = { family: ['Family', '#5FD4B0'], love: ['Love', '#FF8FB1'], loss: ['Loss', '#C9B6FF'], work: ['Work', '#FFC400'], money: ['Money', '#F2A65A'], trouble: ['Trouble', '#FF6E72'], gossip: ['Gossip', '#FF8FB1'], town: ['Town', '#7FB2FF'], school: ['School', '#8FD3FF'], weather: ['Weather', '#9FE0E6'] };
  ST.cat = (e) => (e.k === 'moment' ? e.x.c : CAT[e.k] || 'town');
  ST.isSecret = (e) => !!(e.x && e.x.s);

  // ---- why something happened, and what came of it
  // (x.cw, S15-B: a small thing it came of, shown for as long as the town remembers it.)
  // Two things a page does not say (S14 and S15 review). Whose hand was in the drawer, till somebody was caught at it: the short
  // drawer's cause is the thief's own trouble (ST.drawerWho tells it, under Only you know). And that a furnace quit because the
  // family bought the house once: what brought them is a cause only of what they found the week they moved in.
  const HOUSEK = ST.HOUSEK = { partfail: 1, leftbroken: 1, gotfixed: 1, fixedagain: 1 };
  // (And that the town was founded once is no reason for a fight about the dishes, a herd sold or a truck that quit: S20-S21 review.)
  const NOTF = { lostcustomer: 1, newcustomer: 1, board: 1, chorefight: 1, herdsale: 1, herdsick: 1, calving: 1, calledpete: 1, handmedown: 1 };
  ST.drawerKnown = (e) => ST.T.E.some((x) => x.k === 'caughtdrawer' && x.c && x.c.indexOf(e.i) >= 0);
  // (Who held up the shop, S22-B: known once a jury said so, and it was so.)
  ST.robKnown = (e) => (ST.T.cases || []).some((c) => c.ev === e.i && ((c.verdict && c.def === c.cu) || c.fixed));
  const quietC = (e, c) => (c.k === 'founded' && (NOTF[e.k] || (e.k === 'moment' && e.x && e.x.vh)) ? true : e.k === 'drawershort' ? !ST.drawerKnown(e) : e.k === 'robbery' ? !ST.robKnown(e) : ((HOUSEK[e.k] && !(e.x && e.x.mt)) || (e.k === 'loan' && e.x && e.x.pt != null)) && (c.k === 'founded' || !!(ST.BROUGHT && ST.BROUGHT[c.k])));
  ST.causes = (e) => { const c = (e.c || []).map((i) => ST.T.ei[i]).filter((x) => x), w = e.x && e.x.cw ? ST.T.ei[e.x.cw] : null; if (w && c.indexOf(w) < 0) c.unshift(w); return c.filter((x) => !quietC(e, x)); };
  ST.effects = (e) => ST.T.E.filter((x) => (x.c && x.c.indexOf(e.i) >= 0) || (x.x && x.x.cw === e.i)).filter((x) => !quietC(x, e));
  // The chain of causes, deepest first-cause last, each with the event it led to.
  ST.chain = (e, max) => { const out = [], seen = {}; seen[e.i] = 1; const walk = (x, d) => { if (d > (max || 7)) return; ST.causes(x).forEach((c) => { if (seen[c.i]) return; seen[c.i] = 1; out.push({ e: c, depth: d, par: x.i }); walk(c, d + 1); }); }; walk(e, 1); return out; };

  // ---- how a person is doing
  // S2-A (R10): the mood that lasts (p.md, -100 to 100) weighs in, and someone in a low spell (p.low), with a mood under
  // -40 or drinking hard is never "Content" or "Doing fine". S2-B (R12): p.low is the day a low stretch began, and
  // someone in one reads "Low" (after grief and serious illness).
  ST.moodOf = (p) => {
    const n = p.n, down = !!p.low || (p.md || 0) < -40 || p.drink >= 2;
    const s = (n[0] + n[1] + n[2] + n[3] + n[4]) / 5 - (p.grief > 0 ? 22 : 0) - (p.ill ? 15 : 0) + (p.md || 0) / 4 - (p.low ? 10 : 0);
    const word = p.grief > 60 ? 'Grieving' : p.ill ? 'Sick and scared' : p.low ? 'Low' : n[1] < 25 ? 'Worried about money' : n[3] < 28 ? 'Adrift' : n[2] < 22 ? 'Lonely' : n[0] < 30 ? 'Worn out' : down ? 'Low' : s > 74 ? 'Content' : s > 62 ? 'Doing fine' : s > 50 ? 'Getting by' : 'Low';
    return { score: Math.round(ST.clamp(s, 0, 100)), word: word };
  };
  ST.repWord = (p) => (p.rep > 45 ? 'Respected' : p.rep > 22 ? 'Well liked' : p.rep > -8 ? 'Known around town' : p.rep > -35 ? 'Talked about' : 'Shunned');
  ST.jobLine = (p) => {
    const T = ST.T, a = ageAt(p);
    if (p.d) return 'Died ' + ST.year(p.d) + (p.d - p.b < 365.25 && ST.babyLived ? ', ' + ST.babyLived(p, p.d) + ' old' : ' at ' + ST.age(p));
    if (p.off) return 'Never lived here';
    if (p.aw) return p.jail ? 'In the county jail' : ('ran off to Milford' === p.awWhy ? 'Ran off to Milford' : 0) || ({ college: 'Away at college', enlisted: 'In the service', 'missing in the war': 'Missing in the war', 'ran to Canada': 'In Canada', 'Pleasant View in Milford': 'Lives at Pleasant View' }[p.awWhy] || (SISW[p.awWhy] ? 'Staying with ' + ST.sisOf(p) + ', out of town' : 0) || 'Moved away in ' + ST.year(p.aw));
    // A later shift at the mill (S4-B, R6): "Line worker at Ashby Mill, nights".
    if (p.stk && p.job) return 'On strike from ' + ST.plName(T.L[p.job.pl]); // (S9-C, R54)
    if (p.job && p.job.role === 'editor') return 'Edits the Ledger'; // (S11-B, R80)
    if (p.job && p.job.role === 'reporter') return 'Reporter at the Ledger';
    if (p.job) return p.job.role === 'owner' ? 'Owns ' + ST.plName(T.L[p.job.pl]) : p.job.role.replace(/^./, (c) => c.toUpperCase()) + ' at ' + ST.plWord(T.L[p.job.pl]) + (p.job.sh && T.L[p.job.pl].k === 'mill' ? (p.job.sh === 2 ? ', nights' : ', second shift') : '');
    if (p.st === 'commute') return 'Works at ' + p.com.what + ' in ' + p.com.town;
    if (p.sj && p.sj.k === 'summer' && T.day <= p.sj.until && T.L[p.sj.pl]) return 'Summer: ' + (T.L[p.sj.pl].k === 'park' ? 'lifeguard at the pool' : ST.plName(T.L[p.sj.pl])); // (S9-B, R62)
    if (p.st === 'student') return a < 11 ? 'Grade school' : a < 14 ? 'Middle school' : 'High school';
    if (p.st === 'child') return 'At home';
    // "Retired in 1994, once a line worker" where the day is on record (S8-D, p.ret); nothing is guessed for the others.
    if (p.st === 'retired' && p.ret > 0) return 'Retired in ' + ST.year(p.ret) + (p.last ? (p.last.role === 'owner' ? ', ran ' + (T.L[p.last.pl].k === 'farm' ? 'the farm' : D.BIZ[T.L[p.last.pl].k] ? 'the ' + D.BIZ[T.L[p.last.pl].k].label : 'a business') : ', once ' + (p.last.role === 'counter help' ? '' : p.last.role === 'road crew' ? 'on the ' : /^[aeiou]/i.test(p.last.role) ? 'an ' : 'a ') + p.last.role) : '');
    if (p.st === 'retired') return 'Retired' + (p.last ? (p.last.role === 'owner' ? ', ran ' + (T.L[p.last.pl].k === 'farm' ? 'the farm' : D.BIZ[T.L[p.last.pl].k] ? 'the ' + D.BIZ[T.L[p.last.pl].k].label : 'a business') : ' ' + p.last.role) : '');
    if (p.st === 'home') return 'Keeps house';
    const mo = p.jl ? Math.max(1, Math.round((T.day - p.jl) / 30)) : 0;
    return 'Out of work' + (mo ? ' ' + mo + (mo === 1 ? ' month' : ' months') : '');
  };
  // Why a family came (S10-C, R76): the end of the sentence about the day they moved in.
  ST.cameFor = (e, F, T) => {
    const x = e.x, k = x.why; if (!k) return '';
    if (x.kin != null && P(x.kin)) return ', to be near ' + F.p(x.kin);
    if (k === 'hire') return x.at != null && T.L[x.at] ? ', for work at ' + ST.plName(T.L[x.at]) : ', for work';
    return { plant: ', for the plant in ' + (x.town || 'Milford'), cheap: ', because a house cost so little here', retire: ', to retire somewhere quiet', remote: '. The work comes over the internet' }[k] || '';
  };
  ST.originLine = (p) => (p.off ? 'Never lived here' : p.nat ? 'Born here' : p.arr <= ST.dnum(ST.T.founded, 3, 1) ? 'A founding family' : 'Came in ' + ST.year(p.arr));
  // Everyone a person has been married to: { now: [id], late: [ids who died married to them], ex: [ids divorced] }.
  // A husband or wife who died keeps their place even after the one left behind marries again.
  ST.spouses = (p) => {
    const T = ST.T, now = p.sp >= 0 ? [p.sp] : p.d && p.wid0 != null && P(p.wid0) ? [p.wid0] : [], late = [];
    if (p.wid != null && P(p.wid) && now.indexOf(p.wid) < 0) late.push(p.wid);
    T.P.forEach((q) => { if (q.wid0 === p.id && q.d && late.indexOf(q.id) < 0 && now.indexOf(q.id) < 0) late.push(q.id); });
    const ex = p.ex.filter((id, i, a) => a.indexOf(id) === i && now.indexOf(id) < 0 && late.indexOf(id) < 0 && P(id));
    return { now: now, late: late.sort((x, y) => P(x).d - P(y).d), ex: ex };
  };
  // Family by marriage: stepparents, stepchildren and stepbrothers and sisters, living or dead.
  // For the labels, a parent's husband or wife counts only if the marriage was still going when the child was born
  // (or, for stepbrothers and sisters, when the younger one was): someone divorced years before is no stepparent.
  const parts = (x) => x.ex.concat(x.sp >= 0 ? [x.sp] : [], x.wid != null ? [x.wid] : [], x.wid0 != null ? [x.wid0] : []);
  let DV = null, DVn = -1, DVT = null;
  const divDay = (x, y) => {
    const T = ST.T;
    if (DVT !== T || DVn !== T.E.length) { DV = {}; DVT = T; DVn = T.E.length; T.E.forEach((e) => { if (e.k === 'divorce' && e.w.length > 1) DV[Math.min(e.w[0], e.w[1]) + ':' + Math.max(e.w[0], e.w[1])] = e.d; }); }
    return DV[Math.min(x.id, y.id) + ':' + Math.max(x.id, y.id)];
  };
  const pend = (x, y) => {
    if (x.sp === y.id) return Infinity;
    if (x.ex.indexOf(y.id) >= 0 || y.ex.indexOf(x.id) >= 0) { const d = divDay(x, y); if (d != null) return d; }
    return x.d || y.d ? Math.min(x.d || Infinity, y.d || Infinity) : Infinity;
  };
  const raised = (c, s) => c.pa.some((id) => { const pa = id >= 0 ? P(id) : null; return pa && parts(pa).indexOf(s.id) >= 0 && pend(pa, s) > c.b; });
  ST.stepLived = (a, b) => {
    const k = ST.step(a, b); if (!k) return '';
    if (k === 'stepparent') return raised(a, b) ? k : '';
    if (k === 'stepchild') return raised(b, a) ? k : '';
    const lim = Math.max(a.b, b.b);
    return a.pa.some((i) => { const pa = i >= 0 ? P(i) : null; return pa && b.pa.some((j) => { const pb = j >= 0 ? P(j) : null; return pb && parts(pa).indexOf(pb.id) >= 0 && pend(pa, pb) > lim; }); }) ? k : '';
  };
  ST.stepFam = (p) => {
    const T = ST.T, out = [], add = (id) => { if (id >= 0 && id !== p.id && out.indexOf(id) < 0 && P(id) && !ST.kin(p, P(id)) && ST.stepLived(p, P(id))) out.push(id); };
    p.pa.forEach((id) => { const pa = id >= 0 ? P(id) : null; if (pa) parts(pa).forEach((s) => { add(s); P(s).kids.forEach(add); }); });
    parts(p).forEach((s) => { if (P(s)) P(s).kids.forEach(add); });
    return out;
  };
  ST.relLabel = (a, b) => {
    const k = ST.kin(a, b), r = a.r[b.id], m = b.sex === 'm';
    // By blood, when the family tree says otherwise (S8-A, R23, R40): always told to the player.
    if (a.tf === b.id) return 'Father (by blood)';
    if (a.tm === b.id) return 'Mother (by blood)';
    if (b.tf === a.id || b.tm === a.id) return (m ? 'Son' : 'Daughter') + ' (by blood)';
    if (!k && ST.halfBlood && ST.halfBlood(a, b)) return m ? 'Half-brother (by blood)' : 'Half-sister (by blood)';
    if (k === 'spouse') return (m ? 'Husband' : 'Wife') + (a.sep ? ', separated' : '');
    if (k === 'parent') return m ? 'Father' : 'Mother';
    if (k === 'child') return m ? 'Son' : 'Daughter';
    if (k === 'sibling') { const both = a.pa[0] >= 0 && a.pa[1] >= 0 && b.pa[0] >= 0 && b.pa[1] >= 0 && (a.pa[0] !== b.pa[0] || a.pa[1] !== b.pa[1]); return (both ? 'Half-' : '') + (m ? (both ? 'brother' : 'Brother') : (both ? 'sister' : 'Sister')); }
    if (k === 'grandparent') return m ? 'Grandfather' : 'Grandmother';
    if (k === 'grandchild') return m ? 'Grandson' : 'Granddaughter';
    if (k === 'uncle') return m ? 'Uncle' : 'Aunt';
    if (k === 'niece') return m ? 'Nephew' : 'Niece';
    if (k === 'cousin') return 'Cousin';
    const st = ST.stepLived(a, b);
    if (st === 'stepparent') return m ? 'Stepfather' : 'Stepmother';
    if (st === 'stepchild') return m ? 'Stepson' : 'Stepdaughter';
    if (st === 'stepsibling') return m ? 'Stepbrother' : 'Stepsister';
    // (Two who divorced and married each other again: widowed is the last word.)
    if (a.wid === b.id || (b.d && b.wid0 === a.id)) return m ? 'Late husband' : 'Late wife';
    if (a.wid0 === b.id) return m ? 'Husband' : 'Wife'; // (before the ex: two who divorced and married each other again, S16-C)
    if (a.ex.indexOf(b.id) >= 0) return m ? 'Ex-husband' : 'Ex-wife';
    if (a.dt === b.id) return a.eng ? (m ? 'Fiancé' : 'Fiancée') : m ? 'Boyfriend' : 'Girlfriend';
    if (a.afr === b.id) return ST.W && ST.W.soft && ST.W.soft() ? 'Secret romance' : 'Affair';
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
  ST.relKind = (label) => (/Husband|Wife|Fianc|friend$|Girlfriend|Boyfriend|Affair|Secret romance|Crush/.test(label) && !/Ex-|Late/.test(label) ? (/friend/i.test(label) && !/Girl|Boy/.test(label) ? 'friend' : 'love') : /Father|Mother|Son|Daughter|Brother|Sister|Grand|Uncle|Aunt|Nephew|Niece|Cousin|Late|Ex-|Step|Half-/.test(label) ? 'family' : /Feud|stand|Dislikes/.test(label) ? 'bad' : /Friend/.test(label) ? 'friend' : 'other');
  ST.beliefs = (p) => {
    const T = ST.T, t = p.t, out = [];
    out.push(ST.churchWord(p)); // (which church, and whether they really go: S9-A, sim11.js)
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
      case 'mill': return 'The mill is going to close';
      case 'scab': return F.p(w[0]) + ' crossed the picket line' + (T.ei[r.ev] ? ' in ' + ST.year(T.ei[r.ev].d) : '');
      case 'windfall': return 'The ' + P(w[0]).ln + ' family came into money';
      case 'guilt': return F.p(w[0]) + ' blames ' + ST.pro(P(w[0]), 'himself') + ' for ' + (T.ei[r.ev] && T.ei[r.ev].k === 'verdict' ? 'someone else doing time' : T.ei[r.ev] && T.ei[r.ev].k === 'calledoff' ? 'a wedding called off' : 'a death');
      case 'low': return F.p(w[0]) + ' has been in a bad way for a while';
      case 'pills': return F.p(w[0]) + ' is hooked on pain pills';
      case 'pregnant': return F.p(w[0]) + ' is expecting';
      // S8-A (R23): who the father is, and what someone left behind before they came here.
      case 'blood': { const k = r.x ? P(r.x.kid) : null; return w[1] == null || !P(w[1]) || !k ? F.p(w[0]) + ' has a secret' : F.p(w[1]) + ' is ' + F.p(k.id) + '’s real father'; }
      case 'past': return F.p(w[0]) + (r.x && r.x.w === 'time' ? ' did ' + (['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][r.x.y] || r.x.y) + ' years in prison before coming here' : ' left a child behind when ' + ST.pro(P(w[0]), 'he') + ' came here');
      // S8-C (R42): what goes on at home, and what he tells the bar when she goes. The mild line with Grown-up content off.
      case 'hard': return ST.W && ST.W.soft && ST.W.soft() ? 'Things aren’t good at the ' + P(w[0]).ln + ' place' : F.p(w[0]) + ' hits ' + ST.pro(P(w[0]), 'his') + (P(w[0]).sex === 'f' ? ' husband' : ' wife');
      case 'ranoff': return F.p(w[0]) + ' ran off with somebody';
      case 'letoff': return (w[1] != null && P(w[1]) ? F.p(w[1]) : 'The police') + ' let ' + F.p(w[0]) + ' off for driving drunk';
      case 'gay': return F.p(w[0]) + ' and ' + F.p(w[1]) + ' are a couple'; // (S10-B, R75)
      case 'strings': return F.p(w[0]) + ' pulled strings to keep ' + F.p(w[1]) + ' out of the draft'; // (S10-A, R68)
      case 'house': return 'The ' + P(w[0]).ln + ' family moved into the house where ' + (r.x && r.x.mk === 'killing' ? 'somebody was killed' : 'somebody died');
    }
    return F.p(w[0]) + ' has a secret';
  };
  // Old talk told as the past (S6-A): "Carl Kessler was drinking hard". Kinds already in the past tense keep their words.
  const PASTW = [[/ has been seeing /, ' was seeing '], [/ has been stealing$/, ' had been stealing'], [/ is drinking hard$/, ' was drinking hard'], [/ household is behind on /, ' household was behind on '], [/ is seriously ill$/, ' was seriously ill'], [/ blames /, ' blamed '], [/ has been in a bad way/, ' was in a bad way'], [/ is hooked on /, ' was hooked on '], [/ is expecting$/, ' was expecting'], [/ is going to close$/, ' was going to close'], [/ has a secret$/, ' had a secret'], [/ hits (his|her) (wife|husband)$/, ' used to hit $1 $2'], [/^Things aren’t good at /, 'Things weren’t good at ']];
  ST.oldText = (r, ver, F) => { let t = ST.rumorText(r, ver, F); for (let i = 0; i < PASTW.length; i++) t = t.replace(PASTW[i][0], PASTW[i][1]); return t; };
  ST.knows = (p) => (p.kn || []).map((i) => ST.T.R[i]).filter((r) => r && !r.dead && r.kn[p.id] != null).map((r) => ({ r: r, ver: r.kn[p.id], wrong: r.v[r.kn[p.id]].tw === 2 || (r.x && r.x.unproven), own: r.ab.indexOf(p.id) >= 0, stance: ST.stanceOf ? ST.stanceOf(p, r) : 'believes' }));

  // ---- where everyone is right now
  // ST.whereIs, OPEN and ST.meetAt live in sim5.js: from stage 1 on, the simulation reads them too.
  // Everyone's place at one moment: { where: {id: {pl, act}}, at: {place: [ids]} }. Events happening this hour pull people to them.
  let snapKey = '', snap = null;
  const AWAKEW = { baby: 'Up with the baby', grief: 'Up again, can’t sleep', strain: 'Awake, too wound up to sleep', worry: 'Lying awake, worrying' };
  ST.snapshot = (now) => {
    const T = ST.T, key = T.seed + ':' + now.day + ':' + now.hour + ':' + T.live.length + ':' + T.eid;
    if (key === snapKey) return snap;
    const where = {}, at = {};
    // From S1.5-C the Map follows the day strip (close.js, Z.where): the town's clock at 8, 12 and 19, an event of theirs at
    // its hour, an errand in a gap, else whereIs. Without close.js (a worker) it is whereIs and the events below.
    const Z = ST.Z && ST.Z.where ? ST.Z : null;
    T.live.forEach((id) => { const p = T.P[id]; if (!ST.aliveAt(p, now)) return; where[id] = Z ? Z.where(T, p, now.day, now.hour) : ST.whereIs(p, now.day, now.hour); });
    T.P.forEach((p) => { if (p.d === now.day && ST.aliveAt(p, now) && !where[p.id] && !p.aw) where[p.id] = { pl: p.hh0 != null && T.H[p.hh0] ? T.H[p.hh0].pl : -1, act: 'at home' }; });
    if (!Z) for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day) break; if (e.d === now.day && e.p != null && e.p >= 0 && now.hour >= e.h && now.hour < e.h + 2 && ['wedding', 'funeral', 'vote', 'argue', 'fight', 'graduated', 'pageant', 'confront', 'election'].indexOf(e.k) >= 0) e.w.forEach((id) => { if (where[id]) where[id] = { pl: e.p, act: e.k === 'wedding' ? 'at the wedding' : e.k === 'funeral' ? 'at the funeral' : e.k === 'vote' ? 'at the council meeting' : e.k === 'argue' ? 'in an argument' : where[id].act, ev: e.i }; }); }
    // In the small hours someone up at home is not asleep (S4-B, D2: the lit window on the Map says the same).
    if ((now.hour >= 23 || now.hour < 6) && ST.awake) ST.awake(T, now.day, now.hour).forEach((x) => { const w = where[x[0]]; if (w && w.act === 'asleep' && x[1] === 'out') where[x[0]] = { pl: -2, act: 'out late, and nobody at home knows' }; else if (w && w.act === 'asleep' && AWAKEW[x[1]]) where[x[0]] = Object.assign({}, w, { act: 'awake', aw: x[1] }); });
    Object.keys(where).forEach((id) => { const pl = where[id].pl; (at[pl] = at[pl] || []).push(+id); });
    snapKey = key; snap = { where: where, at: at };
    return snap;
  };
  // A short line about what someone is up to that says something about how their life is going.
  ST.nowLine = (p, w) => {
    const T = ST.T, pl = w.pl >= 0 ? T.L[w.pl] : null;
    if (w.act === 'asleep') return p.n[0] < 35 ? 'Lying awake' : 'Asleep';
    if (w.act === 'awake') return AWAKEW[w.aw] || 'Awake';
    if (w.act === 'drinking early') return 'Drinking alone, early';
    if (w.act === 'walking the dog') { const hh = HH(p), dog = hh ? ST.walkDog(hh) || ST.petOf(hh, 'dog') : null; return 'Walking ' + (dog ? dog.n : 'the dog'); }
    if (w.act === 'visiting the grave') { const g = P(p.wid) && P(p.wid).d ? P(p.wid) : p.kids.concat(p.pa).map(P).filter((q) => q && q.d).sort((a, b) => b.d - a.d)[0]; return g ? 'At ' + g.fn + '’s grave' : 'At a family grave'; }
    if (w.act === 'at home' && p.st === 'jobless' && p.jl && T.day - p.jl > 120) return 'Home again, nowhere to be';
    if (w.act === 'at home' && p.grief > 60) return 'Home, keeping the curtains shut';
    if (w.act === 'working' && pl && pl.biz && pl.biz.red >= 3) return 'Working, and watching the till';
    if (w.act === 'running the place' && pl && pl.biz && pl.biz.red >= 3) return 'Going over the books again';
    if ((w.act === 'home sick' || w.act === 'at home') && !p.ill && p.cg !== null && p.cg[3] === 1) return 'Home with ' + ST.CGW(p.cg[0]); // (S16-B)
    if (w.act === 'at home' && p.ill) return 'Resting at home';
    // Who stays home and the weather (S4-A, I23, R5).
    if (w.act === 'at home, just widowed') { const s = P(p.wid), now = ST.T.day; return s && s.d ? 'At home: lost ' + ST.pro(p, 'his') + ' ' + (s.sex === 'f' ? 'wife' : 'husband') + (now - s.d < 1 ? ' today' : now - s.d < 2 ? ' yesterday' : ' on ' + ST.DOW[ST.ymd(s.d).dow]) : 'At home, just widowed'; }
    if (w.act === 'missing') return 'Missing. Nobody knows where ' + ST.pro(p, 'he') + ' is'; // (S8-C, R44)
    if (w.act === 'out searching') return 'Out searching for ' + (T.search && P(T.search.p) ? P(T.search.p).fn : 'someone');
    if (w.act === 'sledding') return 'Sledding on the hill';
    if (w.act === 'sleeping at the church') return 'Sleeping at the church: the power is out';
    return w.act.replace(/^./, (c) => c.toUpperCase());
  };

  // ---- the town as a whole
  // From S9-A (R64) the word follows what the town really feels (T.tone: grief, fear, pride, anger), with what raised it;
  // when all four are low it is the older reading of the last weeks' news.
  const TONEW = { g: 'Grieving', f: 'Afraid', p: 'Proud', a: 'Angry' };
  ST.townMood = (now) => {
    const t0 = ST.T.tone;
    if (t0 && ST.toneRaise) {
      const T = ST.T, t = { g: t0.g, f: t0.f, p: t0.p, a: t0.a }, by = {};
      for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day - 400) break; const r = ST.toneRaise(e); if (!r) continue; const seen = ST.visible(e, now); for (const k in r) { if (!seen) t[k] -= r[k]; else if (!by[k] || r[k] > (ST.toneRaise(by[k])[k] || 0) && now.day - by[k].d < 60) by[k] = e; } }
      let k = null; ['g', 'f', 'a', 'p'].forEach((x) => { if (t[x] >= 10 && (!k || t[x] > t[k])) k = x; });
      if (k) return { word: TONEW[k], score: k === 'p' ? 20 : -20, why: by[k] || null, tone: k };
    }
    return oldMood(now);
  };
  const oldMood = (now) => {
    const T = ST.T; let s = 0, top = null, tv = 0;
    for (let i = T.E.length - 1; i >= 0; i--) {
      const e = T.E[i]; if (e.d < now.day - 45) break; if (!ST.visible(e, now) || e.m < 3) continue;
      const fresh = 1 - (now.day - e.d) / 50, c = ST.cat(e);
      const v = (({ loss: -3, trouble: -2, weather: -3 }[c]) || 0) + (({ lostcustomer: -2, newcustomer: 1, layoffs: -4, millclosed: -9, closed: -2, title: 6, wedding: 2, millreopen: 7, expand: 3, opened: 2, peace: 2, rescue: 3, recession: -4, recovery: 3, schoolclosed: -6, election: 1, divorce: -1, left: -1, returned: 1, fundraiser: 2, shortweeks: -2, millnotice: -6, millreprieve: 6, leanyear: -2, bypasscancel: 4, shophit: -1, newstreet: 2, gtitle: 5, farmback: 2, warover: -1 }[e.k]) || 0);
      s += v * fresh * (e.m - 1);
      if (Math.abs(v) * fresh * e.m > tv && !ST.hushed(e)) { tv = Math.abs(v) * fresh * e.m; top = e; }
    }
    if (T.econ.rec) s -= 4;
    const word = s < -12 ? 'Shaken' : s < -5 ? 'Uneasy' : s > 6 ? 'Hopeful' : s > 2 ? 'Content' : 'Quiet';
    return { word: word, score: s, why: top };
  };
  ST.wxNow = (now) => {
    const T = ST.T, w = T.wx, f = Math.sin(Math.PI * Math.max(0, Math.min(1, (now.hour - 5) / 15)));
    return { t: Math.round(w.lo + (w.hi - w.lo) * f), k: w.k, text: { clear: now.hour < 6 || now.hour > 20 ? 'clear night' : 'clear', cloud: 'cloudy', rain: 'rain', snow: 'snow', storm: 'thunderstorms', fog: 'fog', ice: 'freezing rain' }[w.k] };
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
  // Every quote and talk line goes through W.adult (S1-A): with Grown-up content off, strong words become mild ones.
  const adult = (t, k) => (ST.W && ST.W.adult ? ST.W.adult(t, k) : t);
  ST.adultW = adult;
  ST.sayW = say; // (the recorded talks, close.js Z.talk, S12-A)
  // On the screens everyone talks like themselves (S12-B, D26): close.js Z.say, told who hears the line (to, and co: others
  // at the table). In a worker, which has no close-ups, the older habits by voice (TIC) below.
  function say(p, text, seed, flat, to, more) { return ST.Z && ST.Z.say && p && p.t && p.pa ? ST.Z.say(p, text, Object.assign({ to: to, seed: seed, flat: flat }, more)) : adult(say0(p, text, seed, flat)); }
  function say0(p, text, seed, flat) {
    if (flat) return text;
    const v = TIC[p.v] || TIC[0], h = ST.hash(p.id, seed, text.length);
    let t = text;
    if (p.v === 2) t = t.replace(/^(Well|You know|I think|I guess|Honestly),? /, '').replace(/ I guess\./, '.');
    if (t.length < 26) return t;
    // A name (or "I") keeps its capital after "Well, "; any other first word, contractions like "Don’t" included, does not.
    // No opener in front of a line that starts "And" or "But", and no "Now, " in front of a line that says "now" itself.
    if (h < 0.3 && !/^(And|But|So) /.test(t)) { let pre = v[0][Math.floor(h * 100) % v[0].length]; if (/^Now/.test(pre) && /\bnow\b/i.test(t)) pre = ''; const w1 = t.split(' ')[0].replace(/[,.!?]$/, ''); if (pre) t = pre + (/(, |, and )$/.test(pre) && w1 !== 'I' && !/^I’/.test(w1) && !(NAMES()[w1.replace(/’s$/, '')] && !/’(t|ll|re|ve|d|m)$/.test(w1)) ? t.charAt(0).toLowerCase() + t.slice(1) : t); }
    else if (h > 0.8 && /[.]$/.test(t)) { const suf = v[1][Math.floor(h * 100) % v[1].length]; if (suf) t = suf.charAt(0) === ',' ? t.replace(/\.$/, '') + suf : t + suf; }
    return t.replace(/^(.)/, (c) => c.toUpperCase());
  }
  ST.say = say; // for tests/screens.js
  const opt = (arr, a, b, s) => arr[Math.floor(ST.hash(a, b, s) * arr.length)];
  // How many years someone worked before they retired, from their 'retired' event (0 when there is none on record).
  ST.workYears = (p) => { const E = ST.T.E; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; if (e.k === 'retired' && e.w[0] === p.id) return (e.x && e.x.yrs) || 0; } return 0; };
  // One line a person would say right now, about whatever weighs on them most.
  ST.quote = (p) => {
    const T = ST.T, h = HH(p), a = ageAt(p), s = T.day >> 3, mill = T.L[T.millId];
    let t;
    if (a < 5) return '';
    // I25: every line here is true of the speaker. The mill truck only while there is a mill; a place set only for
    // someone who lived under the same roof; the years at work counted from the day they retired.
    if (a < 13) t = opt(['I’m not tired.', 'Can we go to the park?', 'I saw a snake at the creek. A big one.', T.flags.millClosed ? 'When I grow up I’m going to drive a big truck.' : 'When I grow up I’m going to drive the mill truck.'], p.id, s, 1);
    else if (p.grief > 60) { const e = T.ei[p.why.grief], d = e ? P(e.w[0]) : null, home = d && (d.hh0 === p.hh || d.hh === p.hh || d.id === p.wid || (d.id === p.sp && p.sp >= 0)); t = d ? opt([home ? 'I still set a place for ' + d.fn + '.' : 'I keep thinking I’ll run into ' + d.fn + ' at the store.', 'The house is too quiet without ' + d.fn + '.', 'People keep bringing food. I can’t eat it.'], p.id, s, 2) : 'It’s been a hard year.'; }
    else if (p.ill) t = opt(['The doctor says months. I say we’ll see.', 'I’m not dead yet. Tell people that.'], p.id, s, 3);
    else if (p.st === 'jobless' && p.jl && T.day - p.jl > 90) t = opt(['Nobody’s hiring. I’ve asked everybody twice.', Math.round((T.day - p.jl) / 30) + ' months. You start to feel it in how people look at you.', 'I’d take anything. Anything.'], p.id, s, 4);
    else if (h && h.sav < -1500) t = opt(['We’re behind on everything. I don’t open the mail anymore.', 'I don’t know how we make it to the first.'], p.id, s, 5);
    else if (p.afr != null && p.afr >= 0) t = opt(['Everything’s fine. Why wouldn’t it be?', 'I’ve got nothing to say about anything.'], p.id, s, 6);
    else if (p.drink === 0 && p.why.sober != null && ST.T.ei[p.why.sober] && ST.T.day - ST.T.ei[p.why.sober].d < 3 * 365) t = 'One day at a time. Some days that’s a long day.'; // (not twenty years on: S7 review)
    else if (p.drink >= 2) t = opt(['I can stop whenever I want to.', 'A man’s allowed a drink.', 'Don’t start with me.'].map((x) => (p.sex === 'f' ? x.replace('A man’s', 'A woman’s') : x)), p.id, s, 7);
    else if (T.flags.millClosed && a > 25) t = opt(['This town was built for that mill. Now what are we?', 'You can hear how quiet it is at seven in the morning now.'], p.id, s, 8);
    else if (p.job && p.job.pl === T.millId && p.job.role !== 'owner' && (T.econ.rec || T.flags.millShaky)) t = opt(['If the mill cuts again, I’m on the list. I know it.', 'They don’t tell us anything. That’s how you know it’s bad.'], p.id, s, 9);
    else if (p.job && p.job.role === 'owner' && T.L[p.job.pl].biz.red >= 3) t = opt(['If this keeps up I’m letting somebody go, and I know every one of their kids.', 'I haven’t paid myself since spring.'], p.id, s, 10);
    else if (Object.keys(p.r).some((k) => p.r[k][4] && here(P(+k)))) { const k = Object.keys(p.r).find((x) => p.r[x][4] && here(P(+x))), o = P(+k); t = opt(['I’ve got nothing to say to ' + o.fn + ' ' + o.ln + '.', 'Ask ' + o.fn + ' ' + o.ln + ' what happened. See what ' + he(o) + ' tells you.'], p.id, s, 11); }
    else if (p.goal && p.goal.k === 'leave') t = opt(['Soon as I’ve got the money, I’m gone.', 'There’s nothing here for somebody my age.'], p.id, s, 12);
    else if (p.goal && p.goal.k === 'biz') t = 'I’ve been looking at that empty building on Main. Just looking.';
    else if (p.goal && p.goal.k === 'office') t = 'Somebody ought to run. Might be me.';
    else if (p.fear === 'kids') t = 'They all leave. You raise them right and they leave.';
    else if (p.fear === 'change') t = 'This used to be a town where you knew everybody’s truck.';
    else if (p.fear === 'alone') t = 'You get used to the quiet. Mostly.';
    else if (p.st === 'retired') { const yrs = ST.workYears(p); t = opt([yrs >= 35 ? 'Forty years of getting up at five and I still wake up at five.' : yrs >= 5 ? yrs + ' years of getting up at five and I still wake up at five.' : 'I still wake up at five. Nowhere to be.', 'I keep busy. Don’t worry about me.'], p.id, s, 13); }
    else if (a < 19) t = opt(['There is nothing to do in this town.', 'Two more years and I’m out of here.', 'We’re going to beat ' + D.RIVALS[0] + ' this year. Write that down.'], p.id, s, 14);
    else if (p.job && p.job.pl === mill.i) { const dad = p.pa[1] >= 0 ? P(p.pa[1]) : null, millDad = dad && ((dad.job && dad.job.pl === mill.i) || (dad.last && dad.last.pl === mill.i)); t = opt(['It’s loud, it’s hot, and it pays. I’m not complaining.', p.gen >= 3 ? 'My grandfather worked that line, then my dad. Now me.' : millDad ? 'My dad worked that line. Now I do.' : 'Same line, same shift, same lunch pail.'], p.id, s, 15); }
    else if (p.kids.some((k) => ageAt(P(k)) < 2 && here(P(k)))) t = 'I haven’t slept a whole night since the baby.';
    else t = opt(['Can’t complain. Wouldn’t help if I did.', 'Same as yesterday. That’s how I like it.', 'It’s a good town. People forget that.', 'Busy. Good busy.'], p.id, s, 16);
    return say(p, t, s);
  };
  // Two people talking. Returns { lines: [{w, t}], ev, topic }. Listening never changes the town (S12-A, D109): news
  // passes only in the talks the town itself runs, which sim14.js keeps on record (T.tk) and Z.talk (close.js) writes
  // out. This is everything else they say, where no news passes. o: { small: 1 } or { ev: the event they talk about }.
  // Without o, in a town with no records yet (an old save not played since), they may still tell each other the news.
  // Every exchange is a question and its own answer, and each one says when it can be said: family lines only
  // when the family is really there, school lines only in term, evening lines only in the evening.
  // A day of their own, in their own words: [what one says, what the other says, (and back)]. No dice.
  const OURS = {
    wedding: (e, a, b, inE, nm, yr, k, v) => (k === 'spouse' && inE(e, a) && inE(e, b) ? v([['You remember our wedding? It rained.', 'It didn’t rain. You cried.', 'One of those.'], ['Your uncle danced with every woman at our wedding.', 'Every one. Even the preacher’s wife.'], ['Do you still have your ring from the five-and-dime?', 'You said you’d buy me a real one.', 'I’m still saving.']]) : null),
    birth: (e, a, b, inE, nm, yr, k, v) => (inE(e, a) && inE(e, b) && e.w[0] !== a.id && e.w[0] !== b.id ? v([['The night ' + nm(e.w[0]) + ' was born, you drove right through the light at Main and Church.', 'There wasn’t a soul on the road.', 'There was the sheriff.'], [nm(e.w[0]) + ' was so small. You could hold ' + him(P(e.w[0])) + ' in one hand.', 'And so loud.', 'Still is.'], ['I still have ' + nm(e.w[0]) + '’s hospital bracelet in the top drawer.', 'I know. I’ve seen you look at it.']]) : null),
    funeral: (e, a, b, inE, nm, yr, k, v) => v([['I keep thinking about ' + nm(e.w[0]) + '’s funeral.', e.x && e.x.fh ? 'All of us standing there on the hill.' : e.x && e.x.n < 60 ? 'It was a nice service.' : 'You couldn’t fit another person in that church.', e.x && !e.x.fh && e.x.n >= 60 ? 'That’s how you know.' : 'It was what ' + he(P(e.w[0])) + ' would have wanted.'], ['It’s been ' + Math.max(1, Math.round((ST.T.day - e.d) / 365)) + ' years since we buried ' + nm(e.w[0]) + '.', 'Doesn’t feel like it.'], ['Do you ever drive past ' + nm(e.w[0]) + '’s old place?', 'I go the long way so I don’t have to.']]),
    peace: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? ['All those years we didn’t speak. What a waste.', 'We were both too stubborn to go first.', 'You went first. I remember.'] : null),
    feud: (e, a, b, inE, nm, yr) => (inE(e, a) && inE(e, b) && !(a.r[b.id] && a.r[b.id][4]) ? ['Remember when we wouldn’t speak? ' + yr + ', it started.', 'I don’t even remember what it was about.', 'Neither do I. That’s the worst part.'] : null),
    fight: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? [e.p >= 0 && ST.T.L[e.p].k === 'bar' ? 'That night at the bar. I’m not proud of it.' : 'That fight we had. I’m not proud of it.', 'You had a good right hand, though.', 'Still do.'] : null),
    rescue: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? [e.w[1] === a.id ? 'If you hadn’t pulled me out of that water...' : 'You still have nightmares about the flood?', e.w[1] === a.id ? 'Don’t. Anybody would have.' : 'Every spring. Every time it rains.', e.w[1] === a.id ? 'Anybody didn’t. You did.' : null] : null),
    fender: (e, a, b, inE, nm) => (inE(e, a) ? ['Don’t bring up the car.', 'I didn’t say a word.', 'You were thinking it.'] : ['Remember when ' + nm(e.w[0]) + ' put the car in ' + e.x.w + '?', 'I still haven’t gotten all the mud out of the seats.', 'We tell it at every Thanksgiving.']),
    graduated: (e, a, b, inE, nm, yr) => (inE(e, a) && inE(e, b) ? ['Class of ' + yr + '. Can you believe it?', 'I can’t believe how old that makes us.', 'Speak for yourself.'] : null),
    homecoming: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? ['Homecoming king and queen. Look at us now.', 'I still have the crown in a box somewhere.', 'Of course you do.'] : null),
    dating: (e, a, b, inE, nm, yr, k) => (inE(e, a) && inE(e, b) ? (k === 'spouse' ? ['Remember when we first started going together?', 'You were so nervous you called me by my sister’s name.', 'I was not. Okay, once.'] : ['We went together for a while, back in ' + yr + '.', 'We were kids.', 'We were.']) : null),
    breakup: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? ['I was awful to you back then.', 'We were both awful. It was a long time ago.'] : null),
    reunited: (e, a, b, inE) => (inE(e, a) && inE(e, b) ? ['I’m glad we tried again.', 'So am I. Most days.', 'Most days is plenty.'] : null),
    orphans: (e, a, b) => { const t = P(e.w[e.w.length - 1]); return t === a ? ['You were so small when you came to live with us.', 'You never once made me feel like I didn’t belong.'] : t === b ? ['You took us in when nobody else would.', 'You were family. There was never a question.'] : null; },
    returned: (e, a, b, inE) => (inE(e, a) && !inE(e, b) ? ['The day I came home, you were the first one at the door.', 'I’d been waiting for years. I wasn’t going to miss it.'] : inE(e, b) && !inE(e, a) ? ['I still remember the day you came home.', 'I almost didn’t.', 'But you did.'] : null),
    loan: (e, a, b) => (e.x && e.x.bank ? null : e.w[1] === a.id ? ['I never forgot that loan. You didn’t have to.', 'You’d have done the same.'] : e.w[1] === b.id ? ['That money I lent you, back when.', 'I know. I think about it every time I see you.', 'That’s not why I brought it up.'] : null),
    released: (e, a, b) => (e.w[1] === a.id ? ['You doing all right? Since you got out?', 'Some days. You opened the door when nobody else would.'] : e.w[1] === b.id ? ['You opened the door when nobody else would.', 'You’d have done the same for me.'] : null),
    custody: (e, a, b) => { const n = e.w.length - 2, by = e.w[n]; return (by === a.id || by === b.id) && e.w.slice(0, n).some((id) => id === a.id || id === b.id) ? ['Those years it was just us.', 'We did all right, didn’t we?', 'We did.'] : null; }
  };
  const living = (id) => (id >= 0 && P(id) && !P(id).d ? P(id) : null);
  const momOf = (p) => living(p.pa[0]), dadOf = (p) => living(p.pa[1]);
  // "the Vosses", "the Lowrys"
  const plural = (ln) => (/(s|x|z|ch|sh)$/.test(ln) ? ln + 'es' : ln + 's');
  ST.plural = plural;
  // ---- the town calendar, as people talk about it: what is coming this week, and what just happened.
  // Returns [{k, d, n}] for the next week: n is how many days off it is.
  ST.townSoon = (day) => {
    const T = ST.T, out = [], sch = !T.flags.schoolClosed && T.L.some((l) => l.k === 'school');
    for (let d = day; d <= day + 7; d++) {
      const c = ST.ymd(d), n = d - day;
      if (c.m === 7 && c.dow === 6 && c.d >= 8 && c.d <= 14 && n <= 6) out.push({ k: 'fair', d: d, n: n });
      if (c.y % 2 === 0 && c.m === 10 && c.dow === 2 && c.d >= 2 && c.d <= 8 && T.council.race) out.push({ k: 'election', d: d, n: n });
      if (sch && T.N && c.m === 9 && c.dow === 5 && c.d > 24 && T.noTeam !== c.y && n <= 6) out.push({ k: 'milford', d: d, n: n });
      if (sch && c.m === 5 && c.dow === 6 && c.d <= 7 && n >= 1) out.push({ k: 'grad', d: d, n: n });
      if (c.m === 6 && c.d === 4 && n >= 1 && n <= 5) out.push({ k: 'parade', d: d, n: n });
      if (c.m === 11 && c.d === 24 && n >= 1) out.push({ k: 'pageant', d: d, n: n });
    }
    return out;
  };
  // The fair, the election or the Milford game that happened in the last two days, if it has by now.
  ST.townJust = (now) => {
    const T = ST.T;
    for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < now.day - 2) break; if ((e.k === 'fair' || e.k === 'election' || e.k === 'rivalry') && e.d <= now.day && ST.visible(e, now)) return e; }
    return null;
  };
  ST.whenWord = (n, d) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : ST.DOW[ST.ymd(d).dow]);
  // The sky on a day gone by, from the town's weather log: only what it was, not how hot it got.
  const pastWx = (day) => { const w = ST.wxOn ? ST.wxOn(day) : null; return { k: { s: 'snow', S: 'snow', i: 'ice', t: 'storm', r: 'rain', 0: 'clear' }[w] || 'cloud', hi: w === 'h' ? 96 : w === 'c' ? 20 : 60, lo: w === 'c' ? 5 : 40, wet: 0, snow: 0 }; };
  ST.talk = (a, b, now, n, o) => {
    const quiet = !!o || !!(ST.T.tk && ST.T.tk.length), told = o && o.ev > 0 ? ST.T.ei[o.ev] : null;
    const T = ST.T, day = now.day, hr = now.hour, seed = day * 7 + (n || 0), L = [], out = { lines: L, ev: -1, topic: '' };
    let flat = false;
    // Someone going deaf misses the first thing said to them, and it has to be said again.
    const deafB = !!(b.hc && b.hc.some((x) => x[0] === 'ears')) && ST.hash(a.id, b.id, day + 11) < 0.5; let deafDone = false;
    const used = { used: {}, pl: -1 }, A = (t) => L.push({ w: a.id, t: say(a, t, seed + L.length, flat, b, used) }), N = (t) => L.push({ w: -1, t: adult(t) });
    const B = (t) => {
      const last = L.length ? L[L.length - 1] : null;
      if (deafB && !deafDone && last && last.w === a.id && last.t.length < 70) { deafDone = true; L.push({ w: b.id, t: 'What’s that?' }); L.push({ w: a.id, t: 'I said, ' + (ST.Z && ST.Z.lowFirst ? ST.Z.lowFirst(last.t) : last.t) }); }
      L.push({ w: b.id, t: say(b, t, seed + L.length, flat, a, used) });
    };
    const S = (p, t) => L.push({ w: p.id, t: say(p, t, seed + L.length, flat, p === a ? b : a, used) });
    const aa = ageAt(a), ab = ageAt(b), ra = a.r[b.id] || [0, 0, 0, 0, 0];
    const c = ST.ymd(day), wx = day === T.day ? T.wx : pastWx(day), summer = c.m >= 5 && c.m <= 7 && !(c.m === 5 && c.d < 4), wkday = c.dow >= 1 && c.dow <= 5;
    const term = !summer && !(c.m === 11 && c.d > 21) && !(c.m === 0 && c.d < 3) && !(ST.schoolOff && ST.schoolOff(day, c)), schoolDay = wkday && term && !T.flags.schoolClosed, nextSchool = term && c.dow <= 4 && !T.flags.schoolClosed;
    const tod = hr >= 17 ? 'tonight' : hr < 12 ? 'this morning' : 'today', winter = c.m === 11 || c.m <= 1, fall = c.m >= 8 && c.m <= 10;
    const snap = ST.snapshot(now), wa = snap.where[a.id], pl = wa && wa.pl >= 0 ? T.L[wa.pl] : null, pk = pl ? pl.k : '';
    used.pl = pl ? pl.i : -1;
    const hh = HH(a), atHome = !!(hh && pl && pl.i === hh.pl);
    const dog = (p) => { const h = HH(p); return h ? ST.petOf(h, 'dog') : null; };
    const inCast = (p) => !!(p.hc && p.hc.some((x) => x[0] === 'arm'));
    // One exchange out of those that fit right now. The same two people go through the list a day at a time,
    // so they don't say the same thing twice in a row.
    const choose = (pairs, salt) => { const ok = pairs.filter((x) => x.length < 3 || x[2]); return ok.length ? ok[(Math.floor(ST.hash(a.id, b.id, salt) * ok.length) + day) % ok.length] : null; };
    const pickOne = (arr, salt) => arr[(Math.floor(ST.hash(a.id, b.id, salt) * arr.length) + day) % arr.length];
    if (aa < 13 || ab < 13) {
      if (aa < 13 && ab < 13) {
        const sg = aa >= 7 && ST.hash(a.id, b.id, seed + 60) < 0.1 ? ST.honTalk(a, b, seed) : null; // (S11-A, R79: meeting at a place named for somebody nobody remembers)
        if (sg) { out.topic = 'Kids'; out.ev = sg.ev; A(sg.x[0]); B(sg.x[1]); if (sg.x[2]) A(sg.x[2]); return out; }
        out.topic = 'Kids';
        const bro = ST.sibs(a).some((id) => living(id) && P(id).sex === 'm'), sis = ST.sibs(a).some((id) => living(id) && P(id).sex === 'f');
        const x = choose([['Race you to the bridge.', 'You’re on.'], ['Race you to the bridge.', 'Okay but I have to be home by supper.', hr < 17], ['My brother says there’s a ghost in the mill.', 'Your brother is a liar.', bro], ['My sister says the creek has snapping turtles.', 'Only on the deep side.', sis],
          ['I can hold my breath longer than you.', 'No you can’t.'], ['Do you want to see something gross?', 'Yes.'], ['Want to build a snow fort?', 'Only if I get to be king.', winter], ['How many days till school’s out?', 'I counted. Nineteen.', c.m === 4], ['I’m going to catch a frog.', 'I bet you can’t.', c.m >= 3 && c.m <= 8],
          ['What are you going to be for Halloween?', 'A ghost. A scary one.', c.m === 9], ['Can you come out after school?', 'If my homework’s done.', schoolDay && hr < 15], ['Do you want to come over?', 'I have to ask first.'], ['I found a dollar.', 'Let’s go to the store.'], ['Bet I can climb higher than you.', 'Bet you can’t.'],
          ['What did you ask Santa for?', 'It’s a secret. A bike.', c.m === 11 && c.d < 25], ['Want to go to the park?', 'Last one there is a rotten egg.', hr < 18 && !winter], ['Did you get in trouble?', 'Not yet.'], ['Can I sign your cast?', 'Only if you don’t draw anything gross.', inCast(b)], ['Does your arm hurt?', 'Only when I climb stuff. So all the time.', inCast(b)]], 1);
        A(x[0]); B(x[1]);
      } else {
        const kid = aa < 13 ? a : b, ad = kid === a ? b : a, ada = ageAt(ad), ka = ageAt(kid), sib = ST.kin(kid, ad) === 'sibling', dad = dadOf(kid), mom = momOf(kid);
        out.topic = ada < 20 ? (sib ? (kid.sex !== ad.sex ? 'Brother and sister' : kid.sex === 'm' ? 'Brothers' : 'Sisters') : 'A kid and a big kid') : 'A kid and a grown-up';
        const pairs = ada < 20 ? [['Can I come with you?', 'Not this time.'], ['Can I have a dollar?', 'Do I look like the bank?'], ['Where are you going?', 'Out. Don’t follow me.'], ['Will you take me to the park?', 'Fine. Ten minutes.', hr < 18 && !winter],
          ['I’m telling Mom.', 'Go ahead. See what happens.', sib && mom && here(mom)], ['Why is the creek brown?', 'Mud, I guess. Why is your face brown?'], ['Can I play?', 'You’re too little. Next year.'], ['Do you have homework?', 'Tons. Don’t remind me.', term && ada < 19 && ageAt(ad) >= 13 && ad.st === 'student'], ['How old are you?', ada + '. Why?']]
          : [['Why is the creek brown?', 'Mud from up the county. It’s been brown since before I was born.', ada > 30], ['Why is the creek brown?', 'Same reason your shoes are. Go wipe them.'], ['Can I have a dollar?', 'What happened to the last one?'],
            ['Can I have a dollar?', 'Ask your mother.', ad === dad && mom && here(mom) && mom.hh === kid.hh], ['Can I have a dollar?', 'Ask your father.', ad === mom && dad && here(dad) && dad.hh === kid.hh], ['How old are you?', 'Older than that tree.', ada > 45], ['How old are you?', 'Old enough to know better.'],
            ['Did you used to be a kid?', 'A long time ago. We had the same creek.', ada > 35], ['Did you used to be a kid?', 'Not that long ago. Don’t remind me.', ada <= 35], ['Is it supper yet?', 'Not for an hour. Go wash up.', hr >= 15 && hr < 18 && (ST.kin(kid, ad) || kid.hh === ad.hh)],
            ['Do I have to go to school tomorrow?', 'Every day until June.', nextSchool && hr >= 15 && ka >= 5], ['Can we go to the fair?', 'If your room stays clean till August.', c.m >= 5 && c.m <= 6], ['Did Santa get my letter?', 'He gets every one.', c.m === 11 && c.d < 25],
            ['Why do I have to go to bed?', 'Because it’s past eight and I said so.', hr >= 20 && kid.hh === ad.hh], ['What are you doing?', 'Trying to get this done before dark.'], ['Can I have a cookie?', 'One. I counted them.', kid.hh === ad.hh], ['Is it going to snow?', 'Not if I can help it.', winter],
            ['Can I go to the park?', 'Stay where I can see you.', hr < 18 && !winter && ST.kin(kid, ad)], ['What’s that?', 'A wrench. You’ll need one someday.'], ['It itches.', 'Don’t you dare put a coat hanger down that cast.', inCast(kid) && ST.kin(kid, ad)], ['Look, everybody signed it.', 'Who drew the snake?', inCast(kid)]];
        const x = choose(pairs, 2);
        L.push({ w: kid.id, t: x[0] }); L.push({ w: ad.id, t: ada < 20 ? x[1] : say(ad, x[1], seed, true, kid) });
      }
      return out;
    }
    if (ra[4] && !told) { out.topic = 'A feud'; out.ev = ra[4]; N(a.fn + ' and ' + b.fn + ' see each other at the same moment.'); A(b.ln + '.'); B(a.ln + '.'); N(pickOne(['Neither one says anything else.', 'One of them finds a reason to leave.', 'The room goes quiet until one of them is gone.'], 3)); return out; }
    // 1. gossip
    const kn = quiet ? [] : ST.knows(a).filter((k) => !k.own && k.stance === 'believes' && k.r.kn[b.id] == null && k.r.v[k.ver].w.indexOf(b.id) < 0 && k.r.k !== 'health' && !(k.r.jb && k.r.jb[a.id] != null && !k.r.pub));
    if (!quiet && kn.length && a.t[TR.nosy] > 45 && ST.hash(a.id, b.id, seed) < 0.6) {
      const k = kn[0], subj = P(k.r.v[k.ver].w[0]), likes = subj ? ST.aff(b, subj) : 0;
      if (!subj) {
        // Talk about the mill: nobody's secret, everybody's worry.
        out.topic = 'Gossip'; out.ev = k.r.ev;
        A(opt(['Have you heard? The mill is going to close.', 'Word at the diner is the mill is closing.', 'I heard it from somebody on the line. The mill is closing.'], a.id, b.id, seed));
        B(b.job && b.job.pl === T.millId ? opt(['Don’t say that. I’ve got two kids and a mortgage.', 'They’d have told us. Wouldn’t they?'], b.id, a.id, seed) : opt(['People have been saying that for years.', 'Lord help this town if it does.', 'Who told you that?'], b.id, a.id, seed));
        return out;
      }
      out.topic = 'Gossip'; out.ev = k.r.ev;
      A(opt(['You didn’t hear this from me. ', 'I shouldn’t say anything. But ', 'Keep this to yourself. ', 'Don’t look at me like that. ', 'I’m only telling you because you’ll find out. '], a.id, b.id, seed) + ST.rumorText(k.r, k.ver) + '.');
      B(likes > 35 ? 'No. ' + subj.fn + '? I don’t believe it.' : likes < -15 ? opt(['I always wondered about ' + him(subj) + '.', 'That doesn’t surprise me one bit.'], b.id, a.id, seed) : b.t[TR.nosy] < 35 ? 'That’s none of our business, ' + a.fn + '.' : opt(['Who told you that?', 'Since when?', 'Does anybody else know?'], b.id, a.id, seed));
      A(opt(['I’m only saying what I heard.', 'I have it from somebody who’d know.', 'Believe what you want.', 'Not from me, they don’t.'], a.id, b.id, seed + 1));
      return out;
    }
    // 1b. The weeks after a big change (S4-C, R17): "How's married life?"
    const af = ST.aftOf ? ST.aftOf(b, day) : '';
    if (!told && af && a.hh !== b.hh && ra[0] > -10 && ST.hash(a.id, b.id, seed + 31) < 0.35) {
      const AFTQ = { wed: [['How’s married life?', 'Ask me in a year.'], ['How’s married life?', 'Good. Real good.'], ['How’s married life?', 'We still haven’t had a fight. Give it time.']],
        baby: [['Getting any sleep?', ST.tired(b) ? 'What’s sleep?' : 'More than last month.'], ['How’s the baby?', 'Loud. Perfect. Loud.'], ['You look tired.', 'Three in the morning, every morning.']],
        job: [['How’s the new job?', 'It’s work. I’ll take it.'], ['I heard you’re working again.', 'Feels good to have somewhere to be.']],
        laid: [['Anything turn up?', 'Not yet. I keep looking.'], ['Hanging in there?', 'Trying to. The bills don’t stop.']],
        ret: [['How’s retirement treating you?', 'The days are long. Ask me in the spring.'], ['Don’t miss the place?', 'I miss the people. Not the place.'], ['What do you do all day now?', 'Same as before. Slower.']],
        div: [['How are you holding up?', 'Some days better than others.'], ['You doing all right?', 'I’m getting there.']],
        rob: [['You all right, after that night?', 'I am when it’s light out.'], ['They catch who did it?', 'Ask me something else.']],
        rel: [['Good to see you out.', 'Good to be out.'], ['You keeping out of trouble?', 'Trying. It’s harder than it sounds.']],
        back: [['Look who’s back.', 'Couldn’t stay away.'], ['Back for good?', 'For good. This place grows on you.']],
        kid: [['How’s living with the kids?', 'They mean well.'], ['Settled in at the new place?', 'It isn’t home. But it’s close.']] };
      const q = AFTQ[af] && !(af === 'rel' && ra[0] < 10) ? pickOne(AFTQ[af], 41) : null;
      if (q) { out.topic = 'How it’s going'; out.ev = b.aft[1] > 0 && T.ei[b.aft[1]] ? b.aft[1] : -1; A(q[0]); B(q[1]); return out; }
    }
    // 1c. The slang they had at sixteen slips out (S8-B, D42), and now and then they hear themselves.
    if (!told && ST.slang && aa >= 13 && ab >= 13 && ra[0] > -10 && ST.hash(a.id, b.id, seed + 57) < (aa < 20 ? 0.12 : 0.05)) {
      const wd = ST.slang(a), s0 = ST.Z && ST.Z.voice ? ST.Z.voice(a).slang : wd[Math.floor(ST.hash(a.id, seed, 58) * wd.length)], S0 = s0.replace(/^./, (x) => x.toUpperCase()), cz = aa < 20 && a.st === 'student' && ST.crazeNow ? ST.crazeNow(T, day) : null;
      out.topic = 'Old words';
      if (aa < 20) { out.topic = 'School'; const same8 = Math.abs(aa - ab) < 5; if (cz && D.CRAZES[cz[0]]) { A('Everybody’s into ' + D.CRAZES[cz[0]][3] + '. It’s ' + s0 + '.'); B(same8 ? 'It was better before everybody did it.' : 'It’s what?'); } else { A('That is ' + s0 + '.'); B(same8 ? 'So ' + s0 + '.' : 'I’ll take your word for it.'); } return out; }
      if (aa >= 28) { A(pickOne(['That is ' + s0 + '. Wait. Why did I say that?', S0 + '. Nobody says that anymore, do they.', 'We used to say ' + s0 + '. We said it about everything.'], 59)); B(ab < 20 ? 'Please don’t.' : ST.slang(b)[0] === wd[0] ? 'I still say it.' : ab > aa ? 'I never knew what that meant.' : a.sex === 'f' && aa - ab > 15 ? 'You sound like my mother.' : pickOne(['Who says that?', 'You’re showing your age.', 'Please never say that again.'], 60)); return out; }
    }
    // 2. something that just happened. Never the speaker's own news told in the third person (I24): theirs is left out.
    let recent = told; const rc = [];
    if (!quiet) for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.d < day - 14) break; if (ST.visible(e, now) && e.m >= 3 && !ST.isSecret(e) && e.w.indexOf(a.id) < 0) rc.push(e); }
    if (rc.length) recent = rc[Math.floor(ST.hash(a.id, b.id, seed + 9) * rc.length)];
    const same = a.hh === b.hh;
    if (recent && (told || ST.hash(a.id, b.id, seed + 2) < (same ? 0.25 : 0.45))) {
      const e = recent, ct = ST.cat(e), inv = (p) => e.w.indexOf(p.id) >= 0 || e.w.some((id) => ST.kin(p, P(id)));
      out.topic = 'The news'; out.ev = e.i; flat = ct === 'loss' || ct === 'trouble' || ct === 'weather';
      A(opt(ct === 'loss' ? ['', '', 'I suppose you heard. '] : ['You heard? ', 'Did you hear? ', '', 'Guess what. ', pk === 'diner' ? '' : 'It was all over the diner. '], a.id, b.id, seed) + ST.text(e));
      const good = ['wedding', 'title', 'gtitle', 'farmback', 'opened', 'millreopen', 'millreprieve', 'fullweeks', 'bypasscancel', 'newstreet', 'promoted', 'election', 'peace', 'rescue', 'expand', 'newcustomer', 'tookover', 'handover', 'lastpayment', 'returned'].indexOf(e.k) >= 0;
      if (inv(b)) B(ct === 'loss' ? 'Don’t. Not today.' : good ? 'I know it. Best news this family’s had in a while.' : 'I was there. I don’t need it told back to me.');
      else if (e.k === 'death' || e.k === 'millaccident') B(opt(['I can’t get my head around it.' + (P(e.w[0]) && ST.aff(b, P(e.w[0])) > 10 ? ' I saw ' + him(P(e.w[0])) + ' last week.' : ''), 'That family has had enough.', 'Somebody should take a plate over.', 'I’ll be at the funeral. We all will.'], b.id, a.id, seed));
      else if (e.k === 'layoffs' || e.k === 'lostcustomer' || e.k === 'millclosed' || e.k === 'recession' || e.k === 'shortweeks' || e.k === 'millnotice' || e.k === 'leanyear') B(b.job && b.job.pl === T.millId ? 'I know. I’m waiting to see if my name’s next.' : opt(['When the mill sneezes, this whole town catches cold.', 'Those are families. Every one of them.'], b.id, a.id, seed));
      else if (e.k === 'vote') B(e.x.pass ? opt(['About time.', 'We’ll see who pays for it.', 'I’ll believe it when I see it.'], b.id, a.id, seed) : opt(['What do we even have a council for?', 'Good. We don’t need it.', 'They’ll bring it up again. They always do.'], b.id, a.id, seed));
      else if (e.k === 'election') B(ST.aff(b, P(e.w[0])) > 10 ? 'I voted for ' + him(P(e.w[0])) + '. I’ll say it.' : 'Didn’t get my vote.');
      else if (ct === 'weather' && e.m < 3) B(opt(['I know. I’ve seen worse.', 'It’ll pass.'], b.id, a.id, seed));
      else if (ct === 'weather') B(opt(['I’ve never seen it like that. Not in all my years here.', 'We were lucky. Some people weren’t.'], b.id, a.id, seed));
      else if (e.k === 'wedding' || e.k === 'title' || e.k === 'opened' || e.k === 'millreopen' || e.k === 'millreprieve' || e.k === 'bypasscancel') B(opt(['This town needed some good news.', 'Good for them. I mean that.', 'Now that’s something.'], b.id, a.id, seed));
      else if (e.k === 'divorce' || e.k === 'feud') B(opt(['Everybody saw that coming but the two of them.', 'I won’t take sides. Not out loud.'], b.id, a.id, seed));
      else if (e.k === 'closed') B('I’ve been going there since I was a kid. Now where do we go?');
      else B(opt(['Is that right.', 'Well. That’s something.', 'I heard.', 'News to me.'], b.id, a.id, seed));
      if (ct === 'loss' && !inv(b)) A(opt(['I keep thinking it could have been any of us.', 'You just never know.'], a.id, b.id, seed));
      return out;
    }
    // people under one roof, at home
    if (same && atHome && ST.hash(a.id, b.id, seed + 6) < 0.7) {
      const k = ST.kin(a, b), kidsHome = (p) => p.kids.some((id) => P(id).hh === p.hh && ageAt(P(id)) < 18);
      out.topic = 'At home';
      if (k === 'spouse') {
        if (hh && hh.sav < -1500) { out.ev = hh.why.broke != null ? hh.why.broke : -1; A('The electric bill came.'); B('Put it with the others.'); A('There isn’t room with the others.'); }
        else if (ra[0] < 5) {
          if (hr >= 20) { A('Are you coming to bed?'); B('In a while.'); } else if (hr < 11) { A('You were up late.'); B('Couldn’t sleep.'); } else { A('Are you going to say something?'); B('There’s nothing to say.'); }
          N(pickOne(['It has been like this for months.', 'Neither of them looks up.', 'The clock in the kitchen is very loud.'], 4));
        } else if (a.drink >= 2 || b.drink >= 2) {
          const d = a.drink >= 2 ? a : b, o = d === a ? b : a; out.ev = d.why.drinking != null ? d.why.drinking : -1;
          S(o, hr >= 20 ? 'Where were you tonight?' : hr < 12 ? 'Where were you last night?' : 'Where were you all afternoon?'); S(d, 'Out.');
          S(o, kidsHome(o) ? 'The kids ask, you know. I’m running out of answers.' : 'I’m running out of things to tell people.');
        } else {
          const smom = momOf(b), fr = Object.keys(a.r).concat(Object.keys(b.r)).map(Number).map(P).filter((q) => q && here(q) && q.hh !== a.hh && ageAt(q) >= 25 && (ST.aff(a, q) > 30 || ST.aff(b, q) > 30));
          const friend = fr.length ? fr[Math.floor(ST.hash(a.id, b.id, day >> 4) * fr.length)] : null;
          const x = choose([['Did you lock the back door?', 'Twice. You asked me twice.', hr >= 19], ['Your mother called.', 'I’ll call her back tomorrow.', smom && smom.hh !== b.hh], ['Your mother called.', 'What did she want this time?', smom && smom.hh !== b.hh],
            ['We should have the ' + (friend ? plural(friend.ln) : '') + ' over.', 'It’s been too long.', !!friend], ['I was thinking about that summer at the lake.', 'We were kids.', a.ms && day - a.ms > 3650], ['What do you want for supper?', 'Whatever’s easy.', hr >= 14 && hr < 18],
            ['Coffee’s on.', 'You’re a saint.', hr < 10], ['Did you sleep?', 'Some. You snored.', hr < 10], ['The gutters need doing.', 'I know. It’s on the list.', fall], ['The furnace is making that noise again.', 'Kick it. That usually works.', winter || c.m === 10 || c.m === 2],
            ['Tomatoes are coming in.', 'I’m not canning till the weekend.', c.m >= 6 && c.m <= 8], ['Did you call about the roof?', 'I’m calling Monday.'], ['The kids are quiet. Too quiet.', 'I’ll go look.', a.kids.some((id) => P(id).hh === a.hh && ageAt(P(id)) < 10)],
            ['Turn that down, would you?', 'I can’t hear it otherwise.', hr >= 18], ['Long day?', 'Long enough.', hr >= 17], ['Have you seen my reading glasses?', 'On your head.'], ['Walk the dog, would you?', (dog(a) && dog(a).sx === 'f' ? 'She' : 'He') + ' just looked at me like that on purpose.', !!dog(a)],
            ['I’m thinking about painting the kitchen.', 'What’s wrong with the kitchen?']], 5);
          A(x[0]); B(x[1]);
        }
      } else if (k === 'child' || k === 'parent') {
        const par = k === 'child' ? a : b, kid = par === a ? b : a, ka = ageAt(kid), gm = ST.grands(kid).map(living).find((g) => g && g.sex === 'f' && g.hh !== kid.hh), om = par === dadOf(kid) ? momOf(kid) : par === momOf(kid) ? dadOf(kid) : null;
        let x;
        if (ka < 19) x = choose([['Home by ten. Not ten-thirty.', 'Everybody else gets to stay out.', hr >= 15], ['Is your homework done?', 'Yes. Mostly.', nextSchool && hr >= 15], ['Who was that on the phone?', 'Nobody.'], ['You’re not wearing that.', 'You don’t understand anything.'],
          ['Up. You’ll miss the bus.', 'Five more minutes.', schoolDay && hr < 9], ['Clean your room before you go anywhere.', 'It is clean. It’s organized.'], ['How was school?', 'Fine.', schoolDay && hr >= 15], ['Did you find a summer job yet?', 'I’m looking. Sort of.', summer && ka >= 15],
          ['Who’s driving you?', 'A friend. You don’t know them.', ka >= 15 && hr >= 17], ['Did you feed the dog?', 'I’m going to.', !!dog(par)], ['Your grandmother wants a call.', 'I’ll call her Sunday.', !!gm], ['Off the phone. Supper.', 'One minute.', hr >= 17 && hr < 20]], 6);
        else x = choose([['You could stay for supper.', 'I can’t tonight.', hr >= 15 && hr < 19 && kid.hh !== par.hh], ['When are you going to find a place of your own?', 'I’m working on it.', kid.hh === par.hh && ka >= 21 && kid.sp < 0],
          [(par.sex === 'f' ? 'Your father' : 'Your mother') + ' worries. ' + ST.pro(om, 'He') + ' won’t say it.', 'I know.', !!om && om.sex !== par.sex], ['You look tired.', 'I am tired.'], ['Are you eating enough?', 'Yes. I promise.'], ['How’s work?', 'It’s work.', !!kid.job || kid.st === 'commute'],
          ['I found your old report cards in the attic.', 'Burn them.'], ['You should come to church Sunday.', 'Maybe.', par.t[TR.faith] > 60 && kid.t[TR.faith] < 50], ['Did you remember your coat?', 'It’s not that cold.', winter], ['Let me look at you.', 'I’m fine. Really.']], 7);
        S(par, x[0]); S(kid, x[1]);
      } else {
        const x = choose([['Did you eat?', 'I’m fine.'], ['Leave the porch light on.', 'I will.', hr >= 17], ['It’s your turn to do the dishes.', 'It is not.', hr >= 17], ['Who used all the hot water?', 'Not me.', hr < 10], ['Is there coffee?', 'There was.', hr < 11],
          ['Somebody left the gate open.', 'Wasn’t me.'], ['You’re in my chair.', 'Finders keepers.'], ['Is that the last of the milk?', 'It was.'], ['Turn that down.', 'Turn it down yourself.', hr >= 18]], 8);
        A(x[0]); B(x[1]);
      }
      return out;
    }
    // 3. what's weighing on one of them
    const ha = HH(a), trust = ra[1] > 15 || ra[0] > 35; flat = true;
    if (trust && ha && ha.sav < -1500) { out.topic = 'Money'; out.ev = ha.why.broke != null ? ha.why.broke : -1; A('We’re behind again. I don’t know how we make rent.'); B(b.t[TR.kind] > 55 ? 'You tell me if it gets bad. I mean it.' : 'Everybody’s tight right now.'); return out; }
    if (trust && a.st === 'jobless' && a.jl && T.day - a.jl > 90) { const mo = Math.round((T.day - a.jl) / 30); out.topic = 'Work'; out.ev = a.why.jobless != null ? a.why.jobless : -1; A(mo + (mo === 1 ? ' month' : ' months') + ' now. Nobody’s hiring ' + (aa > 45 ? 'somebody my age.' : 'anybody.')); B(b.job && T.L[b.job.pl].own === b.id ? 'If I had the work, you know I’d call you.' : opt(['Something will turn up.', 'Have you tried ' + D.RIVALS[1] + '? I heard the plant’s taking people.'], b.id, a.id, seed)); return out; }
    if (trust && a.grief > 60) { const e = T.ei[a.why.grief], d = e ? P(e.w[0]) : null; if (d) { out.topic = 'Grief'; out.ev = e.i; A(pickOne(['I picked up the phone to call ' + d.fn + ' yesterday.', 'I still buy the things ' + d.fn + ' liked at the store.', 'I keep hearing ' + d.fn + '’s truck in the drive.'], 10)); B(b.t[TR.kind] > 50 ? 'I know. I do that too.' : 'It gets easier.'); A('People keep saying that.'); return out; } }
    flat = false;
    if (a.goal && ST.hash(a.id, b.id, seed + 3) < 0.5) {
      const g = a.goal.k, am = momOf(a); let l1 = null, l2 = null;
      const v2 = (x, y) => (ST.hash(a.id, day, 20) < 0.5 ? x : y);
      if (g === 'biz') { l1 = v2('I’ve been looking at that empty building on Main.', 'I keep thinking this town needs a place of its own. Mine.'); l2 = b.t[TR.trad] > 55 ? v2('In this town? You’d lose your shirt.', 'Plenty of people have thought that. Ask them how it went.') : v2('You should. I’d come in.', 'Do it before you’re too old to.'); }
      else if (g === 'leave') { l1 = v2('I’m not staying here. I’m telling you now so you’re not surprised.', 'One of these days I’m getting in the truck and not stopping.'); l2 = ST.kin(b, a) && am && here(am) && am !== b ? 'And who looks after your mother?' : aa < 30 ? 'Everybody says that at your age.' : 'You’ve been saying that for years.'; }
      else if (g === 'office') { const m = T.council.mayor >= 0 ? P(T.council.mayor) : null; l1 = m && m !== a ? v2('Somebody needs to run against ' + m.fn + ' ' + m.ln + '.', 'I could do better than this council in my sleep.') : 'I’m thinking about the council.'; l2 = ST.aff(b, a) > 20 ? v2('You’d get my vote.', 'Then run. I’ll put a sign in the yard.') : v2('You’d have to get people to like you first.', 'Everybody thinks that until they go to a meeting.'); }
      else if (g === 'sober') { const n0 = Math.max(1, T.day - (T.ei[a.why.sober] ? T.ei[a.why.sober].d : T.day)), ys = Math.floor(n0 / 365.25), yw = ys ? ST.W && ST.W.numw ? ST.W.numw(ys) : String(ys) : ''; l1 = !ys ? n0 + (n0 === 1 ? ' day' : ' days') + ' without a drink.' : v2(yw + (ys === 1 ? ' year' : ' years') + ' without a drink.', yw + (ys === 1 ? ' year' : ' years') + ' sober now. I still know the date.'); l2 = ys > 4 ? v2('You make it look easy.', 'I remember before. I’m proud of you.') : v2('I’m proud of you. I don’t say it enough.', 'Keep counting. I am.'); out.topic = 'Staying sober'; }
      else if (g === 'peace') { const k = Object.keys(a.r).find((x) => a.r[x][4] && here(P(+x))), o = k ? P(+k) : null; if (o) { l1 = 'I’m thinking of going over to ' + o.fn + '’s. It’s been long enough.'; l2 = 'Take a pie. Nobody slams a door on a pie.'; } }
      else if (g === 'marry') { l1 = v2('Everybody my age is married or gone.', 'I’m tired of eating supper alone.'); l2 = v2('You’re not looking in the right pew.', 'Somebody’s out there. Maybe in Milford.'); }
      else if (g === 'promo') { l1 = v2('When the foreman job comes up, it should be mine.', 'I know that line better than the foreman does.'); l2 = v2('Should be doesn’t run that mill.', 'Then make sure the office knows it.'); }
      else if (g === 'home') { l1 = v2('We’re saving for a place of our own.', 'I drove past that empty house on Elm again. Just looking.'); l2 = v2('The old houses on Maple go cheap if you don’t mind the work.', 'Get it before somebody from Milford does.'); }
      if (l1) { if (!out.topic) out.topic = 'Plans'; A(l1); B(l2); return out; }
    }
    // 4. a day of their own: something that happened to the two of them, or that both of them still carry
    const nm = (id) => (P(id) ? P(id).fn : 'them'), yrOf = (e) => '’' + String(ST.year(e.d)).slice(2), inE = (e, p) => e.w.indexOf(p.id) >= 0;
    const ours = (a.mem || []).map((m) => T.ei[m[0]]).filter((e) => e && day - e.d > 365 && e.d <= day && OURS[e.k] && (b.mem || []).some((m) => m[0] === e.i));
    if (ours.length && ST.hash(a.id, b.id, seed + 7) < 0.35) {
      const e = pickOne(ours, 24), v = (arr) => arr[Math.floor(ST.hash(a.id + b.id, e.i, 31) * arr.length)], x = OURS[e.k](e, a, b, inE, nm, yrOf(e), ST.kin(a, b), v);
      if (x) { out.topic = 'Old times'; out.ev = e.i; A(x[0]); B(x[1]); if (x[2]) A(x[2]); return out; }
    }
    // (S11-A, R78, R79) A child asking who a sign is named for; a story somebody was told as a child.
    if (aa >= 8 && aa < 18 && ST.hash(a.id, b.id, seed + 60) < 0.12) { const n = ST.honTalk(a, b, seed); if (n) { out.topic = 'A name on a sign'; out.ev = n.ev; A(n.x[0]); B(n.x[1]); if (n.x[2]) A(n.x[2]); return out; } }
    if (aa >= 18 && ab >= 13 && ST.hash(a.id, b.id, seed + 63) < 0.2) { const n = ST.heirTalk(a, b, seed); if (n) { out.topic = 'Old times'; out.ev = n.ev; flat = true; A(n.x[0]); B(n.x[1]); A(n.x[2]); return out; } }
    // 5. old times: one of the big days they both lived through, a different one from one day to the next
    const sharedAll = (a.mem || []).map((m) => T.ei[m[0]]).filter((e) => e && e.m >= 4 && day - e.d > 1500 && (b.mem || []).some((m) => m[0] === e.i));
    const WHAT = { flood: 'the flood', tornado: 'the tornado', title: 'the year we won it all', millclosed: 'the day the mill closed', layoffs: 'the big layoff', blizzard: 'the blizzard', fire: 'the fire', millaccident: 'the accident at the mill', crash: 'the wreck', schoolclosed: 'the school closing', killing: 'that night at the bar', millreopen: 'the day the mill opened back up', drought: 'that dry summer', bypasscancel: 'the year we stopped the bypass', gtitle: 'the year the girls won state', lockdown: 'the spring everything shut down', millnotice: 'the summer of the notice on the mill gate', rivalry: 'the year we finally beat ' + (T.N ? T.N.name : 'Milford') };
    // Where each of them was on a day the whole country stopped (S10-A, R70): "I was under Lester’s Buick."
    const wds = (a.mem || []).map((m) => T.ei[m[0]]).filter((e) => e && e.k === 'worldday' && day - e.d > 1000 && (b.mem || []).some((m) => m[0] === e.i) && (e.d - a.b) / 365.25 >= 8 && (e.d - b.b) / 365.25 >= 8);
    if (wds.length && ST.hash(a.id, b.id, seed + 17) < 0.22) {
      const e = pickOne(wds, 35), wa = ST.whereOn(T, a, e), wb = ST.whereOn(T, b, e);
      if (wa != null && wb != null) {
        out.topic = 'Old times'; out.ev = e.i; const same = wa === wb && wa !== 'home', hard = e.x.k !== 'moon' && e.x.k !== 'nixon';
        A('Where were you ' + ST.WDNAME[e.x.k] + '?');
        B(ST.wasAt(b, e, wb)); A(same ? 'I know. I was standing right next to you.' : (wa === 'home' && wb === 'home' && a.hh === b.hh && a.hh >= 0 ? 'I know. I was sitting there too.' : ST.wasAt(a, e, wa)));
        if (hard) flat = true; return out;
      }
    }
    const sharedOk = sharedAll.filter((e) => WHAT[e.k]), shared = sharedOk.length ? pickOne(sharedOk, 11) : null;
    if (shared && ST.hash(a.id, b.id, seed + 4) < 0.5) {
      const yr = String(ST.year(shared.d)).slice(2), what = shared.k === 'crash' ? 'the wreck ' + ST.spotAt(shared.x && shared.x.at) : WHAT[shared.k], ct = ST.cat(shared);
      out.topic = 'Old times'; out.ev = shared.i;
      const lr0 = ST.loreFor ? ST.loreFor(shared.i) : null, lr = lr0 && (!ST.tells || ST.tells(a, lr0)) ? lr0 : null, was = (shared.d - b.b) / 365.25 > 12 && (b.arr || 0) <= shared.d;
      // The story has grown in the telling. Someone who was there may set it straight.
      if (lr && lr.lv >= 2 && ST.hash(a.id, b.id, day) < 0.6) { flat = true; A('You remember ' + what + ', ’' + yr + '? ' + ST.loreLine(lr)); B(was ? pickOne(['That’s not how it was. ' + ST.loreTruth(lr) + ' I was there.', 'It gets bigger every time you tell it.'], 12) : pickOne(['That’s what they say.', 'I’ve heard it a hundred times. It’s better every time.'], 12)); A(was ? 'It’s a better story my way.' : 'That’s what happened.'); return out; }
      const good = ct === 'school' || shared.k === 'millreopen' || shared.k === 'rivalry' || shared.k === 'bypasscancel';
      A(pickOne(['You remember ' + what + ', ’' + yr + '?', 'I was thinking about ' + what + ' the other day.', 'Somebody brought up ' + what + ' at the diner.'], 13));
      B(was ? pickOne(good ? ['Like it was last week.', 'I still have the clipping.', 'Whole town was out in the street.'] : ['Like it was last week.', 'I try not to.', 'I remember where I was standing.', 'I don’t think about it if I can help it.'], 14) : pickOne(['Before my time. I’ve heard about it.', 'My folks talked about it.'], 14));
      A(good ? pickOne(['Best fall of my life.', 'We had something then.', 'Nobody could tell us anything.'], 15) : pickOne(['Town was never quite the same after.', 'Some families never got over it.', 'Seems like yesterday. Seems like forever.'], 15)); return out;
    }
    // 5a. how they look now, and the pictures on the wall (S11-C, D16, R81). Only between people who like each other.
    if (aa >= 14 && ab >= 14 && ST.Faces && ST.Faces.change && ST.aff(a, b) > 20 && ST.hash(a.id, b.id, day + 61) < 0.35) {
      const cg = ST.Faces.change(b, day), rep = { hair: [['You cut your hair.', 'I needed something to be different.'], ['You cut your hair. I like it.', 'It’ll grow.'], ['Did you do something to your hair?', 'All of it. Off.']], crew: [['They cut it all off.', 'First thing they do.']], dye: [['Your hair’s a different color.', 'You noticed.'], ['What did your mother say about the hair?', 'She hasn’t stopped yet.']],
        beard: [['That a beard?', 'It’s getting there.'], ['You quit shaving.', 'Seemed like a lot of work.']], shave: [['You shaved.', 'I kept finding soup in it.'], ['I didn’t know you without the beard.', 'Neither did the dog.']] }[cg];
      if (rep) { const x = pickOne(rep, 61); out.topic = 'How they look'; A(x[0]); B(x[1]); return out; }
    }
    if (pl && ST.photosAt && ST.hash(a.id, b.id, day + 62) < 0.25) {
      const o = ST.photosAt(T, 'l' + pl.i).filter((x) => T.ei[x.ev] && (x.who.indexOf(a.id) >= 0 || x.who.indexOf(b.id) >= 0))[0];
      if (o) { const me = o.who.indexOf(b.id) >= 0 ? b : a, y = Math.max(0, Math.floor((day - o.d) / 365.25)), late = o.who.map(P).filter((q) => q && q.d && q !== a && q !== b)[0]; out.topic = 'The picture on the wall'; out.ev = o.ev;
        if (me === b) { A(pickOne(['That’s you up there on the wall, isn’t it?', 'I was looking at that picture. Is that you?'], 62)); B(y < 3 ? 'That’s me. I blinked.' : y < 15 ? 'That’s me. More hair and less sense.' : 'That was ' + ST.year(o.d) + '. I could still see my feet.'); } else { A('That’s me up there. ' + ST.year(o.d) + '.'); B(y < 3 ? 'I know. I was there.' : 'I’d never have known you.'); }
        if (late) A('That’s ' + late.fn + ' next to ' + (me === a ? 'me' : 'you') + '. I miss ' + ST.pro(late, 'him') + '.'); return out; }
    }
    // 5a2. a saying (S17-A, D40): those who came too late to know better don't know it was a person.
    if (aa >= 14 && ab >= 14 && ST.hash(a.id, b.id, day + 63) < 0.06) { const y = ST.sayTalk(T, a, b, day); if (y) { out.topic = 'A saying'; out.ev = y.ev; A(y.x[0]); B(y.x[1]); if (y.x[2]) A(y.x[2]); return out; } }
    // 5b. small talk with real numbers (S10-A, D34; R46): what a thing cost the year they turned twenty against today, the
    // worst they have seen against today's weather (R71), Friday's score, the levy. Never a number the town doesn't have.
    { const n = ST.realTalk(a, b, now, seed, pickOne); if (n) { out.topic = n.topic; if (n.ev) out.ev = n.ev; A(n.x[0]); B(n.x[1]); if (n.x[2]) A(n.x[2]); return out; } }
    // 6. family
    const kids = a.kids.map(P).filter((k) => k && !k.d), kid = kids.length ? pickOne(kids, 16) : null;
    if (kid && ST.hash(a.id, b.id, seed + 5) < 0.45) {
      out.topic = 'Family'; const ka = ageAt(kid), bk = b.kids.map(P).filter((k) => k && !k.d), gk = kid.kids.filter((id) => living(id) && here(P(id)));
      if (kid.aw) { A(kid.fn + ' called Sunday. Says ' + he(kid) + '’s fine.'); B(bk.some((k) => k.aw) ? 'Mine say the same. They always say they’re fine.' : 'They always say they’re fine.'); }
      else if (gk.length && ka >= 20) { A(pickOne(['Had the grandkids all weekend. I’m worn out.', P(gk[0]).fn + ' lost a tooth. Called me first.', 'The grandkids ate everything in the house.'], 21)); B(bk.length ? pickOne(['Best kind of tired.', 'That’s what grandkids are for.'], 22) : 'I bet you loved every minute.'); }
      else if (ka < 18) { A(kid.fn + '’s ' + ka + ' now. I don’t know where it went.'); B(bk.some((k) => ageAt(k) >= 13 && ageAt(k) < 18) ? opt(['Mine too. Blink and they’re driving.', 'Enjoy it. Mine won’t talk to me.'], b.id, a.id, seed) : bk.length ? 'Mine too. It goes so fast.' : 'Enjoy it. Everybody says it goes fast.'); }
      else if (here(kid)) { A(pickOne([kid.fn + ' stopped by Sunday. Fixed my screen door.', kid.fn + ' brought supper over. Wouldn’t let me pay for a thing.', 'I don’t see ' + kid.fn + ' as much as I’d like. Busy.'], 21)); B(bk.length ? pickOne(['You raised a good one. Mine don’t fix anything.', 'Mine are the same. Always busy.'], 22) : 'You raised a good one.'); }
      else { A(kid.fn + ' is doing well, I hear.'); B('That’s all you can ask.'); }
      return out;
    }
    // 6b. the town calendar: the week before the fair, an election or the Milford game, and the day after
    if (aa >= 14 && ab >= 14 && ST.hash(a.id, b.id, seed + 9) < 0.55) {
      const soon = ST.townSoon(day), just = ST.townJust(now), cal = just && ST.hash(a.id, b.id, day + 3) < 0.6 ? null : soon.length ? pickOne(soon, 26) : null;
      const W = cal ? ST.whenWord(cal.n, cal.d) : '';
      let x = null;
      if (cal && cal.k === 'fair') {
        const top = Object.keys(T.fair).sort((u, v) => T.fair[v] - T.fair[u])[0], champ = top != null ? living(+top) : null;
        x = champ === b ? ['Fair’s ' + W + '. Going for another ribbon?', 'The crust’s been in the icebox since Tuesday. Don’t tell anybody.']
          : champ && here(champ) && champ !== a ? ['Fair’s ' + W + '. Anybody going to beat ' + champ.fn + '’s pie?', pickOne(['Not unless ' + he(champ) + ' drops it on the way in.', 'I’ve got a cherry that might.', 'Some say lard, some say butter. ' + champ.fn + ' won’t say.'], 27)]
          : ['Fair’s ' + W + '.', b.hb && b.hb.bake > 40 ? 'I’m entering a pie. Pray for me.' : 'I just go for the tractor pull and the lemonade.'];
      } else if (cal && cal.k === 'election') {
        const r = T.council.race, ms = r ? r.m.map(living).filter((q) => q && here(q)) : [];
        if (ms.indexOf(b) >= 0) x = ['Big day ' + W + '.', 'I haven’t slept right in a week. Vote early, vote once.'];
        else if (ms.length) { const fav = ms.slice().sort((u, v) => ST.aff(b, v) - ST.aff(b, u))[0], fa = ms.slice().sort((u, v) => ST.aff(a, v) - ST.aff(a, u))[0]; x = ['Who are you voting for ' + W + '?', ST.aff(b, fav) > 20 ? fav.fn + ' ' + fav.ln + '. I don’t care who knows it.' : 'I’ll decide in the booth. Same as always.']; if (ms.length > 1 && fa !== fav && ST.aff(a, fa) > 20) x.push('Well, I’m for ' + fa.fn + '. We’ll cancel each other out.'); }
      } else if (cal && cal.k === 'milford') {
        const st = T.N.rec.st;
        x = ['You going ' + W + '? It’s ' + T.N.name + '.', st <= -3 ? 'We’re due. We’ve been due for ' + (-st) + ' years.' : st >= 3 ? st + ' in a row. Don’t say it out loud.' : pickOne(['Wouldn’t miss it. Bring a blanket.', 'Whole town’ll be there. Somebody has to turn the lights off.', 'I’ve got my lucky hat.'], 28)];
      } else if (cal && cal.k === 'grad') {
        const kid = a.kids.map(living).find((k) => k && here(k) && k.st === 'student' && ageAt(k) >= 17.3 && ageAt(k) < 19);
        if (kid) x = [kid.fn + ' graduates ' + W + '. I don’t know where the years went.', 'Bring tissues. The big box.'];
      } else if (cal && cal.k === 'parade') x = ['You putting a chair out for the parade?', pickOne(['Same spot as always. In front of the bank.', 'Since Tuesday. Nobody touches my spot.'], 29)];
      else if (cal && cal.k === 'pageant') x = ['Who’s playing Mary this year?', 'Somebody’s granddaughter. It’s always somebody’s granddaughter.'];
      else if (just && just.k === 'fair') { const w = living(just.w[0]); if (w) x = w === b ? ['Congratulations on the ribbon.', 'It’s the lard. Don’t tell a soul.'] : [w.fn + ' won the pie' + (just.x.n > 1 ? ' again' : ' contest') + '.', pickOne(['It’s the lard. Everybody knows it’s the lard.', 'Good for ' + him(w) + '. I’d have picked the cherry.'], 30)]; }
      else if (just && just.k === 'election') { const w = living(just.w[0]); if (w) x = w === b ? ['Congratulations, Mayor.', 'Don’t call me that. Not yet.'] : [w.fn + ' ' + w.ln + ' won.', ST.aff(b, w) > 10 ? 'Good. Somebody sensible.' : 'We’ll see how long that lasts.']; }
      else if (just && just.k === 'rivalry') x = just.x.win ? ['Did you see the ' + just.x.n + ' game?', 'Best night in years. They’ll be talking about it at the diner till Christmas.'] : ['Did you see the ' + just.x.n + ' game?', 'We’ll get them next year. We always say that.'];
      if (x) { out.topic = 'The town this week'; if (just && !cal) out.ev = just.i; A(x[0]); B(x[1]); if (x[2]) A(x[2]); return out; }
    }
    // 6c. a pet the family still misses
    const pg = hh && hh.pg && hh.pg.length && (a.hh === b.hh || ST.kin(a, b)) ? hh.pg[hh.pg.length - 1] : null;
    if (pg && c.y - pg.y1 >= 1 && ST.hash(a.id, b.id, seed + 13) < 0.15) {
      const it = ST.apro(pg, 'him'); out.topic = 'Family';
      A(pickOne(['Found ' + pg.n + '’s old collar in the garage.', 'Saw a ' + pg.k + ' at the park today that looked just like ' + pg.n + '.', 'Remember how ' + pg.n + ' used to wait at the end of the drive?'], 31));
      B(pg.by === b.id ? 'I still look for ' + it + ' at the door. Every time.' : pickOne(['Best ' + pg.k + ' we ever had.', 'Don’t. You’ll get me started.', pg.n + ' was one of a kind.'], 32));
      return out;
    }
    // 7. weather, the team, the season, the hour, and the place they're in
    const team = T.team[c.y];
    out.topic = 'Small talk';
    if (wx.wet >= 3 && ST.remembers(b, 'flood') >= 0 && ST.hash(a.id, b.id, day) < 0.5) { A('Creek’s getting high.'); B('Don’t say that to anybody on Creek Rd.'); }
    else if (fall && team && team.g && ST.hash(a.id, b.id, day) < 0.5) { A('Team’s ' + team.w + ' and ' + team.l + '.'); B(team.w > team.l ? 'Might be the year.' : 'There’s always next year. There’s always been next year.'); }
    else if (wx.k === 'snow' && ST.hash(a.id, b.id, day) < 0.5) { A(pickOne(['Supposed to keep snowing through ' + ST.DOW[(c.dow + 2) % 7] + '.', 'More snow.', 'Roads are bad out by the county line.'], 17)); B(pickOne(['I’ve got the shovel by the door.', 'Then I’m not going anywhere.', 'Plow hasn’t been down our street yet.'], 18)); }
    else if (wx.hi > 88 && ST.hash(a.id, b.id, day) < 0.5) { A('Hot enough for you?'); B('You ask me that every summer.'); }
    else if (c.m === 7 && c.d < 15 && ST.hash(a.id, b.id, day) < 0.5) { A('You entering anything at the fair?'); B(b.t[TR.soc] > 55 ? 'Same pie as always. It’s the crust.' : 'I just go for the tractor pull.'); }
    else {
      const dl = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][c.dow];
      // I38: talk of prices going up only in a year they really did (more than 4% over the year before).
      const pricesUp = ST.pricesUp(c.y), gasUp = ST.gasUp(c.y);
      const sets = {
        bar: [['Another?', 'One more. Then I mean it.'], ['This damn town. I swear to God.', 'Easy. Drink your beer.', a.drink >= 2], ['Hell of a week.', 'They’re all a hell of a week.', a.drink >= 2], ['You’re quiet ' + tod + '.', 'Long week.'], ['Whose truck is that out front?', 'New fella. Works over in ' + D.RIVALS[2] + '.'], ['They ever fix the jukebox?', 'It only plays the one song. I’ve made my peace with it.'], ['Who’s winning?', 'Not us.'],
          ['Little early for you, isn’t it?', 'It’s five o’clock somewhere.', hr < 17], ['Busy ' + tod + '.', 'Payday.', c.d <= 2 || c.d === 15 || c.d === 16], ['You driving?', 'I’m walking. I learned.']],
        diner: [ST.roadTalk(c, hr), ['Pie’s good today.', 'Pie’s good every day. That’s the trouble.', hr >= 11], ['You’re in my seat.', 'It’s been my seat for an hour.'], ['Coffee’s fresh.', 'That’d be a first.'], ['What’s the special?', 'Same as last ' + dl + '. It’s always the same as last ' + dl + '.'],
          ['Morning.', 'Is it? I haven’t had my coffee.', hr < 11], ['You want the rest of my toast?', 'I thought you’d never ask.', hr < 11], ['They still do the meatloaf on Thursdays?', 'Thursdays and whenever there’s leftovers.'], ['Who’s paying today?', 'You. I paid last time.'], ['Pass the ketchup?', 'Say please.']],
        cafe: [['The usual?', 'You know me too well.'], ['You’re up early.', 'Never really went to sleep.', hr < 9], ['Did you try the pumpkin thing?', 'Once. That was enough.', fall], ['Iced? In this weather?', 'I like what I like.', winter], ['Is that seat taken?', 'It is now.'], ['They raised the price again.', 'Still cheaper than Milford.', pricesUp]],
        church: [['Good sermon.', 'Long sermon.', c.dow === 0], ['Didn’t see you last week.', 'The Lord knows where I was.', c.dow === 0], ['Who’s bringing what to the potluck?', 'Not another green bean casserole. I’m begging you.'], ['Nice to see the pews full.', 'It’s the cold. Nowhere else is heated.', winter && c.dow === 0],
          ['Good of you to come out on a Wednesday.', 'Somebody has to fill the pews.', c.dow === 3], ['Choir sounded nice.', 'They’ve been practicing. You can tell.', c.dow === 0], ['Are you helping with the bake sale?', 'I’m helping eat it.']],
        grocery: [['Prices are up again.', 'Everything’s up but my paycheck.', pricesUp], ['They’re out of the good bread.', 'They’re always out of the good bread.'], ['Is that all you’re getting?', 'It’s all I came in for. I’ll leave with nine things.'], ['How’s your mother?', 'Stubborn. So, fine.', !!momOf(b)],
          ['Strawberries are in.', 'About time. I’ve been waiting since April.', c.m === 4 || c.m === 5], ['They moved the coffee again.', 'Every time I learn where it is.'], ['Making the casserole for Sunday?', 'Same one as always. Nobody’s complained yet.'], ['Turkeys are on sale.', 'I already bought two. Don’t tell anybody.', c.m === 10]],
        mill: [['Line two’s down again.', 'Line two is always down again.'], ['You pulling a double?', 'If they’re paying, I’m staying.'], ['What’d you bring for lunch?', 'Same as yesterday. Same as tomorrow.', hr >= 10 && hr < 14], ['You hear anything from the office?', 'They don’t tell us anything. You know that.'],
          ['Hot one on the floor today.', 'Drink water. I mean it.', summer], ['Cold in here.', 'Keep moving. That’s the only heat they give us.', winter], ['Is it Friday yet?', 'It’s ' + dl + '.', c.dow >= 1 && c.dow <= 4], ['Friday. Finally.', 'Don’t say it too loud. They’ll find us overtime.', c.dow === 5]],
        school: [['Did you do the reading?', 'There was reading?', schoolDay], ['Is it Friday yet?', 'It’s ' + dl + '.', schoolDay && c.dow <= 4], ['Friday. Finally.', 'Don’t say it too loud.', schoolDay && c.dow === 5], ['Cafeteria’s got the square pizza today.', 'Best day of the week.', schoolDay && hr < 13], ['Coach is in a mood.', 'Coach was born in a mood.'],
          ['Copier’s jammed again.', 'It was born jammed.'], ['Did you study?', 'Define study.', schoolDay], ['Are you going to the game?', 'Everybody’s going to the game.', fall && c.dow <= 5]],
        park: [['Nice day for it.', 'Can’t waste a day like this.', wx.k === 'clear' && !winter], ['Those swings still squeak.', 'They’ve squeaked since I was a kid.'], ['Is that your dog?', 'He thinks I’m his person.'], ['Look at the ducks.', 'Somebody’s been feeding them bread again.']],
        alley: [['You still bowling Thursdays?', 'Every Thursday. My average says I shouldn’t.'], ['Lane three’s cursed.', 'Lane three’s fine. You’re cursed.'], ['Who keeps score?', 'Not you. Not after last time.'], ['Shoes are still wet.', 'Don’t ask why.']],
        hardware: [['You find what you need?', 'I found three things I didn’t.'], ['They still sell the good washers?', 'Back by the paint.'], ['Project?', 'There’s always a project.'], ['That the right size?', 'It will be.']],
        salon: [['Just a trim?', 'That’s what I said last time.'], ['You hear anything good?', 'I hear everything. I just don’t repeat it.'], ['New color?', 'Don’t say anything. I know.']],
        library: [['Shh.', 'You shh.'], ['Did you bring that book back?', 'I’m still on the second chapter.'], ['They got the new one in?', 'There’s a waiting list. Four people.'], ['Anything in the mail?', 'Bills and a seed catalog.'], ['Stamps went up again.', 'Write shorter letters.']],
        clinic: [['What are you in for?', 'Same as last time. You?'], ['How long have you been waiting?', 'Long enough to read that magazine twice.'], ['You feeling all right?', 'I will be once they stop poking me.'], ['Flu’s going around.', 'Don’t breathe on me.', winter], ['They running late?', 'They’re always running late.']],
        police: [['Everything all right?', 'Just paying a ticket. Don’t ask.'], ['Quiet night?', 'Too quiet. I don’t trust it.', hr >= 18], ['Coffee any good here?', 'It’s police coffee. It’s evidence.']],
        hall: [['You here for the meeting?', 'Somebody has to tell them they’re wrong.'], ['Who’s on the agenda tonight?', 'Same people. Same arguments.', hr >= 17], ['Did you pay the water bill?', 'Paying it now. In person, so they see my face.']],
        bank: [['Payday?', 'For about an hour.', c.d <= 2 || c.d === 15 || c.d === 16], ['They still give out suckers?', 'Only to the kids. I asked.'], ['Long line.', 'Everybody gets paid on the same day.'], ['Rates went up.', 'Everything did.']],
        garage: [['What’s it doing?', 'A noise. I can’t describe the noise.'], ['How bad is it?', 'Don’t ask until I’m sitting down.'], ['Can you have it by Friday?', 'If the part comes. The part never comes.'], ['Tires are bald.', 'I know. I’m driving on faith.', winter]],
        bakery: [['What’s fresh?', 'Everything before nine.', hr < 11], ['Save me a cinnamon roll?', 'You know I can’t promise that.'], ['Smells like heaven in here.', 'Heaven doesn’t have to get up at four.', hr < 10]],
        pharmacy: [['Picking up for your mother?', 'Every Tuesday.'], ['They still have the soda fountain?', 'Only the stools. They took the fountain out.'], ['Cough drops are by the register.', 'Everything I need is by the register.', winter]],
        pizza: [['Pepperoni?', 'Is there anything else?'], ['Big order.', 'Birthday party. Eleven kids. Pray for me.'], ['They still do the Tuesday special?', 'Two for one. I come for the math.']],
        feed: [['How’s the herd?', 'Eating me out of house and home.'], ['Hay’s up again.', 'Dry summer. Everybody’s short.', c.m >= 6 && c.m <= 9], ['You get your seed in?', 'Waiting on the rain.', c.m === 3 || c.m === 4]],
        florist: [['Who are these for?', 'Don’t ask. I’m in trouble.'], ['Anniversary?', 'Twenty years. I’m getting the big ones.'], ['Sympathy flowers?', 'For the Lees. Saturday’s the service.']],
        thrift: [['Find anything?', 'A lamp nobody should own. I bought it.'], ['Is that my old coat?', 'It’s my coat now.'], ['Everything’s half off on Saturdays.', 'That’s why I’m here on Saturday.', c.dow === 6]],
        trades: [['How long till you can come out?', 'How bad is it?'], ['Is that a normal noise for a pipe?', 'No noise is normal for a pipe.'], ['You did my mother’s roof.', 'Is it still up?', 1], ['What do I owe you?', 'Sit down first.']],
        vet: [['What’s she in for?', 'She ate a sock. Again.'], ['He knows where he is.', 'He knew at the corner.'], ['Is he going to be all right?', 'He’s old, that’s all he’s got.', 1], ['What do I owe you?', 'Pet him first. Then we’ll talk.']],
        groomer: [['Does he bite?', 'Only the dryer.'], ['Which one’s yours?', 'The wet one.'], ['She’s never smelled this good.', 'Give it a day.'], ['My father would have used the hose.', 'Mine too. Look at us.', 1]],
        dollar: [['Everything really a dollar?', 'Everything but the things you want.'], ['Didn’t think I’d see you in here.', 'Don’t tell anybody at the hardware store.'], ['Lines are long today.', 'They only run the one register.']],
        motel: [['Who’s staying out here?', 'Truckers, mostly. And a man selling encyclopedias.'], ['Vacancy sign’s been on all month.', 'It’s been on since 1987.']],
        cemetery: [['Didn’t expect to see you here.', 'I come on Sundays. Bring the flowers.'], ['Grass needs mowing.', 'I’ll tell the church.'], ['I talk to them, you know.', 'So do I. They’re good listeners.']],
        farm: [['How’s the corn?', 'Knee high and thirsty.', c.m >= 5 && c.m <= 7], ['Need a hand?', 'Always. Grab the other end.'], ['Up before the sun again?', 'The cows don’t know what Sunday is.', hr < 9], ['Harvest done?', 'Two more fields. Then I sleep till Christmas.', c.m === 9 || c.m === 10]],
        home: [['Thanks for having me over.', 'Anytime. I mean that.'], ['Can I get you anything?', 'Just the coffee. And maybe a slice of that pie.'], ['You redid the kitchen.', 'Took me all summer. Don’t look at the ceiling.'], ['I should get going.', 'You just got here.', hr >= 19]],
        apts: [['Is the laundry room free?', 'Machine two eats quarters. Use one.'], ['Who’s playing music up there?', 'The new kid on three. He only knows one song.', hr >= 20]],
        trailer: [['Wind’s picking up.', 'Tie down the lawn chairs.', wx.k === 'storm' || wx.k === 'rain'], ['Your dog was in my garden again.', 'He likes your tomatoes better than mine.', c.m >= 5 && c.m <= 8]]
      };
      if (pk === 'home' && atHome) delete sets.home;
      const gen = [['Quiet ' + (hr >= 17 ? 'tonight' : 'today') + '.', 'Quiet’s fine by me.'], ['You see they finally fixed that pothole on Elm?', 'About time.'], ['Corn’s looking good this year.', 'We’ll see. It always looks good in June.', c.m === 5 || c.m === 6], ['Corn’s about ready.', 'Rain held off just long enough.', c.m === 7 || c.m === 8],
        ['Did you get your leaves up?', 'I’m letting the wind handle it.', c.m === 9 || c.m === 10], ['Cold enough for you?', 'My knees told me last night.', wx.hi < 35], ['Smells like rain.', 'We could use it.', c.m >= 4 && c.m <= 8 && wx.k !== 'rain' && wx.k !== 'storm'], ['Some rain, huh?', 'Ditches are full out on the county road.', wx.k === 'rain' || wx.k === 'storm'],
        ['Did you see the sky this morning?', 'Pink all the way to Milford.', hr < 12 && wx.k === 'clear'], ['Garden coming along?', 'The rabbits think so.', c.m >= 4 && c.m <= 7], ['You ready for Christmas?', 'I haven’t even started.', c.m === 11 && c.d < 25], ['Happy New Year.', 'Same to you. I already broke my resolution.', c.m === 0 && c.d < 10],
        ['Fireworks this year?', 'If the council paid for them.', c.m === 5 || (c.m === 6 && c.d < 5)], ['Days are getting short.', 'Dark by five. I hate it.', c.m === 10 || c.m === 11], ['Days are getting longer.', 'You can feel it.', c.m >= 1 && c.m <= 3], ['How’s the family?', 'Everybody’s healthy. That’s all I ask.'],
        ['Gas went up again.', 'Everything did.', gasUp], ['Busy day?', 'Busy enough.', hr < 18], ['You look like you need a nap.', 'I need a week.'], ['Is it ' + dl + ' already?', 'All day.'], ['Long time no see.', 'I’ve been around. You just weren’t looking.'],
        ['You still driving that old truck?', 'Till the wheels come off.'], ['How’s the back?', 'Still attached.'], ['You hear the Milford plant’s hiring?', 'I heard it’s laying off. Depends who you ask.'], ['Your yard looks good.', 'It’s the only thing I’m good at.', c.m >= 4 && c.m <= 8],
        ['Did you get that roof fixed?', 'Half of it.'], ['They’re paving Elm again.', 'They paved it last year.'], ['Cold coffee and good company.', 'One out of two.', hr < 12], ['You’re looking well.', 'I’m looking old. Thanks anyway.'],
        ['Furnace holding up?', 'Knock on wood.', winter], ['Did you see the ice on the creek?', 'Thick enough to walk on. Don’t.', winter && wx.hi < 32], ['Did the power go out at your place?', 'For an hour. Felt like a day.', wx.k === 'storm' || wx.k === 'snow'], ['Your kids home for Christmas?', 'Most of them. That’s enough.', c.m === 11 && c.d > 10],
        ['Groundhog saw his shadow, I hear.', 'He always does.', c.m === 1 && c.d < 8], ['Mud season.', 'Wipe your feet.', c.m === 2 || c.m === 3], ['Fair’s coming up.', 'Already?', c.m === 6 || c.m === 7],
        ['Fog’s thick this morning.', 'Couldn’t see the water tower from the bridge.', wx.k === 'fog' && hr < 12], ['Can’t see a thing out there.', 'Drive slow going home.', wx.k === 'fog' && hr >= 16], ['Hear that thunder?', 'Unplug the TV. My dad always did.', wx.k === 'storm'],
        ['Gray again.', 'I’ve forgotten what the sun looks like.', wx.k === 'cloud' && winter], ['What are you doing up?', 'Couldn’t sleep. You?', hr >= 22 || hr < 5], ['You’re up early.', 'Somebody has to be.', hr >= 5 && hr < 7],
        ['Too hot to move.', 'Then don’t. I’m not.', wx.hi > 92 && hr >= 12 && hr < 18], ['First snow.', 'The kids will be on the hill by noon.', wx.k === 'snow' && (c.m === 10 || c.m === 11)], ['Lunch already?', 'Half the day gone and nothing to show for it.', hr >= 11 && hr < 13],
        ['Planting yet?', 'Ground’s still too cold.', c.m === 3], ['Rain or no rain, I’m mowing.', 'Then mow fast.', (wx.k === 'cloud' || wx.k === 'rain') && c.m >= 4 && c.m <= 8], ['Nice evening.', 'Too nice to go in.', hr >= 18 && hr < 21 && wx.k === 'clear' && c.m >= 4 && c.m <= 8],
        ['Leaves are turning.', 'Two more weeks and they’re all down.', c.m === 9], ['Ice on the steps this morning.', 'Salt them. I’m not breaking a hip on your porch.', winter && wx.hi < 33 && hr < 12], ['Church supper Sunday?', 'Wouldn’t miss it. It’s the ham.', c.dow >= 4]];
      const x = choose(sets[pk] ? sets[pk].concat(ST.hash(a.id, b.id, day) < 0.3 ? gen : []) : gen, 19) || choose(gen, 19) || ['Long day.', 'Long enough.'];
      flat = true; A(x[0]); B(x[1]);
    }
    return out;
  };

  // The world day that fell on a day (its event), or null.
  ST.worldOn = (day) => { const W = D.WORLDDAYS; for (let i = 0; i < W.length; i++) if (ST.dnum(W[i][0], W[i][1], W[i][2]) === day) return ST.T.E.find((e) => e.k === 'worldday' && e.d === day) || null; return null; };
  // Where someone was on a world day, in their own words, from the kind of place it was.
  ST.wasAt = (p, e, w) => {
    const T = ST.T, k = e.x.k, kid = (e.d - p.b) / 365.25 < 18, v = (arr) => arr[Math.floor(ST.hash(p.id, e.i, 37) * arr.length)];
    if (w === 'home') return k === 'moon' ? v(['Home. We carried the set out to the porch.', 'Home, on the floor, too close to the television.', 'Home. My mother cried and I didn’t know why.']) : k === 'nixon' ? v(['Home. Nobody touched supper.', 'Home. We watched it standing up.']) : k === 'lockdown' ? v(['Home. I wasn’t going anywhere else for a while.', 'Home, on the phone with everybody.']) : v(['Home. The phone rang and somebody said turn it on.', 'Home, in my robe. I never did get dressed that day.', 'Home. I sat down on the arm of the couch and didn’t get up.']);
    const l = T.L[w], n = l ? ST.plName(l) : 'work', q = l ? l.k : '';
    const TK = [['Buick', 'Ford', 'Chevy', 'Dodge'][Math.floor(ST.hash(p.id, e.i, 38) * 4)], T.live.map(P).filter((x) => x && x.id !== p.id && (e.d - x.b) / 365.25 > 30 && (x.arr || x.b) < e.d)];
    if (q === 'garage') { const o = TK[1].length ? TK[1][Math.floor(ST.hash(p.id, e.i, 39) * TK[1].length)] : null; return 'I was under ' + (o ? o.fn + '’s ' : 'somebody’s ') + TK[0] + '. I heard it on the radio.'; }
    if (q === 'school') return kid ? v(['At school. The teacher stopped in the middle of a word.', 'At school. They wheeled the television in, and then they wheeled it out.']) : 'At the school. I had to think what to say to them.';
    if (q === 'mill') return v(['On the line at the mill. Somebody shut it down, and nobody asked who.', 'At the mill. The foreman came out and just stood there.']);
    if (q === 'diner' || q === 'cafe') return 'At ' + n + '. Nobody finished their eggs.'.replace('eggs', e.h > 15 ? 'pie' : 'eggs');
    if (q === 'bar') return 'At ' + n + '. Nobody ordered for an hour.';
    if (q === 'church') return 'At church. The pastor sat down in the pew with us.';
    if (q === 'farm') return 'Out at the farm. I heard it in the truck.';
    if (q === 'salon') return 'At ' + n + ', in the chair, half my hair done.';
    if (q === 'clinic') return 'At the clinic. The whole waiting room stood up.';
    return 'At ' + n + '. Somebody turned the news up, and everybody stopped.';
  };
  // Today's weather against a worse year this person lived through at 15 or older (S10-A, R71): { k, y }, or null when
  // today is nothing to talk about or they never saw worse.
  ST.oldWx = (p, day) => {
    const T = ST.T, w = T.wx; if (day !== T.day || !w || !T.wyH) return null; const m = ST.ymd(day).m;
    const k = w.hi >= 94 ? 'hi' : w.k === 'snow' && w.sf >= 5 ? 'snow' : w.lo <= 8 ? 'lo' : w.wet >= 5 ? 'wetrun' : m >= 5 && m <= 8 && ST.dryY(T) === ST.year(day) && !w.wet ? 'dry' : '';
    if (!k) return null; const y = ST.wyWorse(T, p, k, day); return y ? { k: k, y: y } : null;
  };
  // What a price sounds like out loud: "$1.87", "15 cents", "a dime".
  ST.priceSay = (n, day) => ST.cents(n, day);
  ST.realTalk = (a, b, now, seed, pickOne) => {
    const T = ST.T, day = now.day, aa = Math.floor((day - a.b) / 365.25), ab = Math.floor((day - b.b) / 365.25), yy = (y) => '’' + String(y).slice(2), h = (n) => ST.hash(a.id, b.id, seed + n);
    if (aa < 14 || ab < 14) return null;
    // Someone who remembers a worse year has a word about a record (T.flags.wxlet, sim12.js).
    const wl = T.flags.wxlet, we = wl && wl[0] === a.id ? T.ei[wl[1]] : null;
    if (we && day - we.d < 60 && h(15) < 0.6) return { topic: 'The weather', ev: we.i, x: ['They’re calling it a record. I was here in ' + wl[2] + '.', 'Was it worse?', 'It was worse. We just didn’t write everything down.'] };
    const ow = aa > 60 ? ST.oldWx(a, day) : null;
    if (ow && h(16) < 0.55) {
      const L = { hi: ['Nothing like the summer of ' + yy(ow.y) + '.', 'You say that every time it’s hot.'], lo: ['Nothing like the winter of ' + yy(ow.y) + '.', 'It’s cold enough for me.'], snow: ['Nothing like the winter of ' + yy(ow.y) + '.', 'You were younger. You didn’t have to shovel it at your age.'], wetrun: ['You call this rain? You should have seen ' + yy(ow.y) + '.', 'I’ve seen enough of this one.'], dry: ['It was like this in ' + yy(ow.y) + '. We came through it.', 'I hope you’re right.'] }[ow.k];
      return { topic: 'The weather', x: L };
    }
    // Where people are born now, and the errand that got longer (S10-B, R74).
    if (h(31) < 0.1) { const k = T.live.map(P).find((q) => q.bp && day - q.b < 200); if (k && aa > 40) { const y0 = T.P.find((q) => q.bp && q.nat); return { topic: 'The baby', x: [ST.full(k) + ' was born in Milford, like everyone since ' + yy(y0 ? ST.year(y0.b) : 1975) + '.', ab >= 58 && b.nat && !b.bp ? 'I was born on a kitchen table. Nobody drove anywhere.' : 'You have to have them on a workday or the clinic’s closed.'] }; } }
    { const L = (T.lost || [])[(T.lost || []).length - 1]; if (L && aa > 30 && h(32) < 0.07) return { topic: L[0] === 'post' ? 'The post office' : L[0] === 'doctor' ? 'The doctor' : 'The bank', ev: L[1], x: L[0] === 'post' ? ['I bought stamps next to the canned corn today.', 'At least the line’s shorter.'] : L[0] === 'doctor' ? ['My knee went out on a Wednesday.', 'Should have waited for Tuesday.'] : ['Forty minutes each way to cash a check.', 'My mother opened my first account in that building.'] }; }
    // The levy, while it is on the table.
    const lv = T.council.issues.find((i) => i.k === 'levy'); if (lv && aa > 20 && ab > 20 && h(18) < 0.2) { const s = ST.standOn(b, 'levy').dir; return { topic: 'The school levy', x: ['They’re voting on the school levy.', s > 0 ? 'I’m for it. Those books are older than I am.' : s < 0 ? 'With what money? Not mine.' : 'I haven’t made up my mind.'] }; }
    // Friday's game, with the score it really had.
    if (h(19) < 0.35) for (let i = T.E.length - 1; i >= 0 && T.E[i].d > day - 4; i--) { const e = T.E[i]; if ((e.k !== 'game' && e.k !== 'rivalry') || !ST.visible(e, now) || e.x.us == null) continue; const won = e.x.us > e.x.them, close = Math.abs(e.x.us - e.x.them) <= 7; return { topic: 'The game', ev: e.i, x: [e.x.us + ' to ' + e.x.them + '. ' + (won ? pickOne(['How about that.', 'I was hoarse on Saturday.'], 41) : 'I left early.'), won ? (close ? 'My heart can’t take many like that.' : 'They could have put me in at the end.') : close ? 'One more minute and we had them.' : 'I don’t want to talk about it.'] }; }
    // The deepest snow on record, if they saw it.
    const rs = T.rec && T.rec.snow, m = ST.ymd(day).m; if (rs && aa > 40 && (m === 11 || m < 2) && day - rs[1] > 1500 && (rs[1] - a.b) / 365.25 >= 15 && (a.arr || a.b) <= rs[1] && !a.back && h(20) < 0.25) return { topic: 'The weather', x: [rs[0] + ' inches in one storm, back in ' + ST.year(rs[1]) + '. We went out the upstairs window.', (rs[1] - b.b) / 365.25 >= 6 && (b.arr || b.b) <= rs[1] && !b.back ? 'I remember. The dog wouldn’t go out at all.' : 'You’ve told me about the window.'] };
    // What a thing costs, against the year they turned twenty.
    if (aa >= 40 && h(14) < (aa > 60 ? 0.3 : 0.12)) {
      const y = ST.year(a.b) + 20, then = ST.dnum(y, 5, 1), it = pickOne(D.PRICES, 42);
      return { topic: 'Old times', x: [ST.priceSay(it[1], day).replace(/^./, (c) => c.toUpperCase()) + ' for ' + it[0] + '. I paid ' + ST.priceSay(it[1], then) + (/^for /.test(it[2]) ? ' ' + it[2] + ' in ' + y : ' in ' + y + ', ' + it[2]) + '.', Math.abs(aa - ab) <= 12 ? pickOne(['And you complained about it then, too.', 'And what were you making?', 'I remember. I still thought it was robbery.'], 43) : pickOne(['You tell me that every time.', 'What did a house cost, a nickel?', 'And you walked there, I suppose.'], 43)] };
    }
    return null;
  };

  // ---- today in a paragraph. F writes names (plain, or as links on screen).
  ST.digest = (now, F) => {
    const T = ST.T, c = ST.ymd(now.day), w = T.wx, fol = T.follow || [];
    const temp = w.hi < 32 ? 'A bitter' : w.hi < 45 ? 'A cold' : w.hi < 60 ? 'A cool' : w.hi < 75 ? 'A mild' : w.hi < 86 ? 'A warm' : 'A hot';
    const sky = { rain: 'rainy', snow: 'snowy', storm: 'stormy', fog: 'foggy', cloud: 'gray', clear: 'clear', ice: 'icy' }[w.k];
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let out = temp + ', ' + sky + ' ' + DAYS[c.dow] + ' in ' + T.name + '.';
    // Secrets stay out of the town's paragraph: it is what anyone could tell you about today.
    const evs = T.E.filter((e) => e.d === now.day && ST.visible(e, now) && !ST.hushed(e));
    const score = (e) => e.m * 2 + (e.w.some((id) => fol.indexOf(id) >= 0) ? 5 : 0) + (e.k === 'moment' ? 0 : 1) + e.h / 100;
    const big = evs.filter((e) => e.m >= 2 || e.w.some((id) => fol.indexOf(id) >= 0)).sort((a, b) => score(b) - score(a)).slice(0, 3);
    const small = evs.filter((e) => big.indexOf(e) < 0 && (e.k === 'moment' || (e.k === 'game' && !ST.dupe(e)) || e.k === 'rivalry' || e.k === 'pet' || e.k === 'failing')).sort((a, b) => b.h - a.h).slice(0, big.length ? 1 : 2);
    const told = big.concat(small);
    if (!told.length) return { text: out + ' ' + (now.hour < 9 ? 'The town is just waking up.' : now.hour >= 21 ? 'Nothing worth telling happened. Some days are like that.' : 'Nothing worth telling yet.'), n: 0, more: 0 };
    told.forEach((e) => { out += ' ' + ST.text(e, F); });
    return { text: out, n: told.length, more: evs.length - told.length };
  };
  // Since when two people have known each other: { d: the day, e: the first thing on record between them somewhere public, when
  // that is how they met }. One answer for every line that says it (it once said both 1975 and 1974 on one card): an event a
  // year or more after they first spoke is not where they met; one before that is, and its day is the day. Pure.
  ST.metOf = (a, b, now) => {
    const T = ST.T, r = a.r[b.id]; if (!r) return null;
    const e = ST.isPublic && T.E.find((x) => x.p != null && x.p >= 0 && x.w.indexOf(a.id) >= 0 && x.w.indexOf(b.id) >= 0 && !(x.x && x.x.s) && ST.isPublic(x.p) && T.L[x.p].n && (!now || ST.visible(x, now)));
    return e && (e.d <= r[2] || ST.year(e.d) === ST.year(r[2])) ? { d: Math.min(e.d, r[2]), e: e } : { d: r[2], e: null };
  };
  // ---- how two people came to be what they are to each other. Lines may point at the event behind them.
  ST.tieStory = (a, b, now, F) => {
    F = F || PLAIN; const T = ST.T, lines = [], lab = ST.relLabel(a, b), kind = ST.relKind(lab), r = a.r[b.id], rb = b.r[a.id], A = a.fn, B = b.fn, himB = him(b);
    const add = (t, ev, sec) => lines.push({ t: t, ev: ev != null && ev > 0 && T.ei[ev] ? ev : -1, sec: sec ? 1 : 0 });
    const yrs = (d) => Math.max(1, Math.round((now.day - d) / 365));
    const gone = !!(a.d || b.d);
    // Where they met (S1-C), when it happened somewhere public. Not for blood family.
    const k0 = ST.kin(a, b), met = !k0 || k0 === 'spouse' ? ST.metOf(a, b, now) : null;
    if (met && met.e) add('Met at ' + pn(met.e, T) + ' in ' + ST.year(met.e.d) + '.', met.e.i);
    if (lab === 'Feud') {
      const f = T.ei[r[4]];
      add(A + ' and ' + B + (gone ? ' never spoke again after ' : ' haven’t spoken since ') + (f ? ST.year(f.d) : 'years back') + '.', r[4]);
      const cs = f ? ST.chain(f, 3) : [];
      if (cs.length) add('It started with this: ' + ST.text(cs[0].e, F), cs[0].e.i);
      if (cs.length > 1) add('And behind that: ' + ST.text(cs[cs.length - 1].e, F), cs[cs.length - 1].e.i);
    } else if (lab === 'Husband' || lab === 'Wife') add(B + ' is ' + A + '’s ' + lab.toLowerCase() + '.' + (a.ms && a.sp === b.id ? ' Married ' + yrs(a.ms) + (yrs(a.ms) === 1 ? ' year.' : ' years.') : ''));
    else if (kind === 'family' || kind === 'love') add(B + ' is ' + A + '’s ' + lab.toLowerCase() + '.' + (a.dt === b.id && a.dts ? ' Together ' + yrs(a.dts) + (yrs(a.dts) === 1 ? ' year.' : ' years.') : ''));
    else if (lab === 'Close friend') add(B + (gone ? ' was' : ' is') + ' one of ' + A + '’s closest friends.');
    else if (lab === 'Friend') add(A + (gone ? ' counted ' : ' counts ') + B + ' as a friend.');
    else if (lab === 'Boss') add(B + ' is ' + A + '’s boss at ' + ST.plName(T.L[a.job.pl]) + '.');
    else if (lab === 'Coworker') add('They work together at ' + ST.plName(T.L[a.job.pl]) + '.');
    else if (lab === 'Can’t stand') add(A + (gone ? ' couldn’t stand ' : ' can’t stand ') + B + '.');
    else if (lab === 'Dislikes') add(A + (gone ? ' didn’t care for ' : ' doesn’t care for ') + B + '.');
    else add(gone ? 'They knew each other to say hello.' : 'They know each other to say hello.');
    if (met && !met.e && !k0 && now.day - met.d > 400) add('They’ve known each other since ' + ST.year(met.d) + '.');
    const ha = HH(a), hb = HH(b);
    if (ha && hb && ha !== hb && T.L[ha.pl] && T.L[hb.pl] && T.L[ha.pl].st === T.L[hb.pl].st && T.L[ha.pl].k === 'home') add('They live on the same street, ' + T.L[ha.pl].st + '.');
    // Only the living hold grudges (and the lighter save forgets the reasons of the long dead).
    const ga = a.d ? null : a.why['grudge' + b.id], gb = b.d ? null : b.why['grudge' + a.id];
    const said = (ev) => lines.some((l) => l.ev === ev);
    if (ga != null && T.ei[ga] && !said(ga)) add(A + ' has never let this go: ' + ST.text(T.ei[ga], F), ga);
    if (gb != null && gb !== ga && T.ei[gb] && !said(gb)) add(B + ' holds this against ' + A + ': ' + ST.text(T.ei[gb], F), gb);
    const av = r ? r[0] : 0, bv = rb ? rb[0] : 0;
    if (!a.d && !b.d && lab !== 'Feud') { if (av - bv > 32) add(A + ' thinks more of ' + B + ' than ' + B + ' does of ' + A + '.'); else if (bv - av > 32) add(B + ' thinks more of ' + A + ' than ' + A + ' does of ' + B + '.'); }
    if (r && r[1] < -30 && lab !== 'Feud') add(A + (gone ? ' didn’t trust ' : ' doesn’t trust ') + himB + '.');
    ST.knows(a).forEach((k) => { if (!k.own && k.r.v[k.ver].w.indexOf(b.id) >= 0) add(A + ' has heard that ' + ST.rumorText(k.r, k.ver, F).replace(/^The /, 'the ') + '.' + (k.wrong ? (k.r.x && k.r.x.unproven ? ' Nobody has proved it.' : ' It isn’t true.') : ' It’s true.'), k.r.ev); });
    if (b.d) add(B + ' died in ' + ST.year(b.d) + '.' + ((a.mem || []).some((m) => m[0] === b.dEv) ? ' ' + A + ' still carries it.' : ''), b.dEv);
    else if (b.aw) add(B + ' no longer lives in town.', b.awEv);
    if (ST.tieMore) ST.tieMore(a, b, now, F, add);
    const shared = T.E.filter((e) => e.m >= 2 && e.w.indexOf(a.id) >= 0 && e.w.indexOf(b.id) >= 0 && ST.visible(e, now) && !lines.some((l) => l.ev === e.i)).sort((x, y) => y.m - x.m || y.d - x.d).slice(0, 5).sort((x, y) => x.d - y.d);
    return { label: lab, lines: lines, shared: shared };
  };

  // ---- the newspaper
  ST.headline = (e) => ST.text(e).replace(/\.$/, '').replace(/\. .*$/, '');
  // What a small-town paper would print: no secrets, and nothing that is a family's private business
  // (a loan paid back, a promise broken at home, someone dropped from a card game).
  const PRIVATE = { planstep: 1, stillgot: 1, /* somebody's own plans, and whose ladder it is (S23-A) */ stayedat: 1, inthebay: 1, /* room 6, and a truck in a bay (S22-C) */ leak: 1, badcheque: 1, /* what somebody behind a counter knows (S22-B) */ calving: 1, calledpete: 1, /* a farm's own nights and telephone calls (S21-C) */ frostkill: 1, /* somebody's tomatoes (S21-B) */ learneddish: 1, chorefight: 1, /* what goes on in a kitchen (S21-A) */ handmedown: 1, onblocks: 1, /* what a family drives (S20-C) */ pawned: 1, gotback: 1, lostthing: 1, soldthing: 1, movehelp: 1, foundpiano: 1, toolatesale: 1, /* their own things (S20-B) */ shortmonth: 1, foundstash: 1, /* what a family does about its own money (S20-A) */ onbook: 1, tabcalled: 1, leftstore: 1, barking: 1, fenced: 1, pethome: 1, vetbill: 1, litter: 1, pupto: 1, pupsgone: 1, rehomed: 1, walkedback: 1, toldat: 1, nevertold: 1, toast: 1, slip: 1, saying: 1, quitsmoking: 1, smokedagain: 1, shutoff: 1, toolate: 1, caught: 1, putoff: 1, replaced: 1, mowed: 1, gotfixed: 1, fixedagain: 1, partfail: 1, leftbroken: 1, saidorder: 1, notthesame: 1, tooknothing: 1, drawershort: 1, accused: 1, twohomes: 1, noticed2: 1, tippedback: 1, walkfriends: 1, misheard: 1, changedmind: 1, photo: 1, photodown: 1, landloan: 1, project: 1, firstcheck: 1, summerend: 1, funeral: 1, moment: 1, argue: 1, favor: 1, help: 1, told: 1, dropped: 1, loan: 1, repaid: 1, unpaid: 1, heirloom: 1, soldtruck: 1, fading: 1, low: 1, confront: 1, stayed: 1, slander: 1, feud: 1, broke: 1, will: 1, drinking: 1, relapse: 1, tight: 1, secondjob: 1, millrumor: 1, bill: 1, ultimatum: 1, soberyears: 1, gaveup: 1, saidflu: 1, sponsor: 1, joinedaa: 1, medbills: 1, sentfor: 1, cameback: 1, stayedaway: 1, regret: 1, caring: 1, soup: 1, nobodycame: 1, skipped: 1, casserole: 1, forbidden: 1, boycott: 1, miscarried: 1, stillborn: 1, toldparents: 1, leftschool: 1, grandmaraised: 1, adoptedout: 1, boyleft: 1, fostered: 1, calledoff: 1, awaywed: 1, awaybaby: 1, awaydiv: 1, awayjob: 1, awayill: 1, awaywid: 1, letter: 1, grounded: 1, ranoff: 1, pit: 1, firstkiss: 1, firstcar: 1, hardhouse: 1, leftwith: 1, steppedin: 1, gothelp: 1, wentback: 1, keys: 1, meals: 1, pastorvisit: 1, switched: 1, adopted: 1, worldpeace: 1, warhome: 1, pulledstrings: 1 };
  // Towns saved before build 5 wrote the Milford game twice: as a game, and again as the rivalry. The game is the copy.
  // News from away and the letter or call that brought it are one story (S8-B): the smaller of the two is left out (the
  // news itself, when they weigh the same: the letter says what it was and who heard).
  const AWAYK = { awaywed: 1, awaybaby: 1, awaydiv: 1, awayjob: 1, awayill: 1, awaywid: 1 };
  let ltT = null, ltN = -1, ltOf = null;
  const letterOf = (e) => { const T = ST.T; if (ltT !== T || ltN !== T.eid) { ltT = T; ltN = T.eid; ltOf = {}; T.E.forEach((x) => { if (x.k === 'letter' && x.c && x.c.length && ltOf[x.c[0]] == null) ltOf[x.c[0]] = x; }); } return ltOf[e.i]; };
  const awayTwice = (e) => { if (AWAYK[e.k]) { const l = letterOf(e); return !!l && l.d <= e.d + 45 && l.m >= e.m; } if (e.k !== 'letter' || !e.c || !e.c.length) return false; const a = ST.T.ei[e.c[0]]; return !!a && !!AWAYK[a.k] && letterOf(a) === e && e.d <= a.d + 45 && a.m > e.m; };
  // (Killed in the war, S10-A: the news and the death are one story; the death is the copy.)
  const warTwice = (e) => { if (e.k !== 'death' || !e.x || !e.x.war) return false; const k = ST.T.ei[(e.c || [])[0]]; return !!k && k.k === 'killedaway'; };
  ST.dupe = (e) => awayTwice(e) || warTwice(e) || e.k === 'game' && !!ST.T.ei[e.i + 1] && ST.T.ei[e.i + 1].k === 'rivalry' && ST.T.ei[e.i + 1].d === e.d;
  // Hushed: what nobody in town is supposed to know yet. A secret event; an event behind talk that has not gone public
  // (an affair, a theft, money trouble, a diagnosis, someone's drinking); and drinking or a relapse while the drinking
  // itself is not public talk. Words only: the town is not changed. A fire stays news even while who set it is a secret.
  const HUSHK = { affair: 1, drinking: 1, theft: 1, health: 1, debt: 1 };
  let hushT = null, hushN = -1, hushEv = null;
  const rumorIdx = () => {
    const T = ST.T, R = T.R || [];
    if (hushT !== T || hushN !== R.length) { hushT = T; hushN = R.length; hushEv = {}; R.forEach((r) => { if (r && r.k !== 'blood' && r.k !== 'past' && r.ev != null && !hushEv[r.ev]) hushEv[r.ev] = r; }); }
    return hushEv;
  };
  ST.drinkPublic = (id) => (ST.T.R || []).some((r) => r.k === 'drinking' && r.pub && !r.dead && r.ab.indexOf(id) >= 0);
  ST.hushed = (e) => {
    if (!e) return true;
    if (ST.isSecret(e)) return true;
    const r = e.i != null ? rumorIdx()[e.i] : null;
    if (r && !r.dead && !r.pub && HUSHK[r.k]) return true;
    // (S7-A: the bottle-or-me and years sober say the same about the drinking.)
    if ((e.k === 'drinking' || e.k === 'relapse' || e.k === 'ultimatum') && !(r && r.pub) && !ST.drinkPublic(e.w[0])) return true;
    // Years sober is told only where the drinking was once common talk (long dead talk counts: the town remembers).
    if (e.k === 'soberyears' && !(ST.T.R || []).some((q) => q.k === 'drinking' && q.pub && q.ab.indexOf(e.w[0]) >= 0)) return true;
    return false;
  };
  ST.printable = (e) => !ST.hushed(e) && !ST.dupe(e) && !PRIVATE[e.k] && !ST.teenPreg(e) && !(e.k === 'brokeword' && e.x.pk !== 'vote') && !(e.k === 'predcheck' && !e.x.pr);
  ST.news = (from, to, now, min) => ST.T.E.filter((e) => e.d >= from && e.d <= to && e.m >= (min || 2) && ST.visible(e, now) && ST.printable(e)).sort((a, b) => b.m - a.m || b.d - a.d || b.h - a.h);
  // Something from this date in an earlier year; failing that, from this week, and then it says so.
  ST.onThisDay = (now) => { const c = ST.ymd(now.day), dist = (e) => Math.abs(ST.ymd(e.d).d - c.d); return ST.T.E.filter((e) => { if (e.m < 3 || e.d > now.day - 300 || !ST.printable(e)) return false; const x = ST.ymd(e.d); return x.m === c.m && Math.abs(x.d - c.d) <= 3; }).sort((a, b) => dist(a) - dist(b) || b.m - a.m || b.d - a.d)[0] || null; };

  // ---- finding things
  // Events stop at `cap` (60 unless more are asked for), newest first.
  // Plainer words people type for the trait words on a person's page.
  const SEARCHW = { kind: ['Generous'], generous: ['Generous'], mean: ['Cold'], shy: ['Keeps to themself'], quiet: ['Keeps to themself'], friendly: ['Outgoing'], angry: ['Hot-headed'], temper: ['Hot-headed'], calm: ['Even-tempered'],
    'old-fashioned': ['Traditional'], driven: ['Ambitious'], liar: ['Slippery'], dishonest: ['Slippery'], gossip: ['Nosy'], nervous: ['Anxious'], worried: ['Anxious', 'A worrier'],
    religious: ['Devout'], smart: ['Sharp'], clever: ['Sharp'], funny: ['Dry sense of humor', 'Cheerful'], happy: ['Cheerful'] };
  ST.SEARCHW = SEARCHW;
  // A trait, voice or circle word matches only at the start of one of its words: a whole word from 3 letters, the start
  // of a word from 4. So 'Ed' does not find everyone 'Hot-headed', and 'religious' does not find 'Not religious'.
  const wordHit = (w, s) => {
    if (s.length < 3) return false; const l = w.toLowerCase(), ws = l.split(/[^a-z']+/).filter(Boolean);
    if (/^not /.test(l) && !/(^|\s)not\b/.test(s)) return false;
    if (l === s || ws.indexOf(s) >= 0) return true;
    if (s.length < 4) return false;
    if (l.indexOf(s) === 0) return true;
    for (let i = 1; i < l.length; i++) if (!/[a-z']/.test(l[i - 1]) && l.indexOf(s, i) === i) return true;
    return false;
  };
  ST.wordHit = wordHit;
  ST.search = (q, now, cap) => {
    const T = ST.T, s = String(q || '').toLowerCase().trim(), out = { people: [], places: [], events: [], cap: Math.max(60, cap || 0) }; if (s.length < 2) return out;
    // People by name, nickname, job, the way they are (a trait word, or a plainer word for one), their circles, and your own notes.
    out.why = {}; const syn = SEARCHW[s] || null, notes = T.notes || {};
    T.P.forEach((p) => {
      if ((p.fn + ' ' + p.ln + ' ' + p.bn).toLowerCase().indexOf(s) >= 0) { out.people.push(p); return; }
      if (p.nk && p.nk.toLowerCase().indexOf(s) >= 0) { out.people.push(p); out.why[p.id] = 'Known as ' + p.nk; return; }
      if (p.job && here(p) && p.job.role.toLowerCase().indexOf(s) >= 0) { out.people.push(p); return; }
      const tw = ST.traitWords(p).concat(p.v != null && D.VOICEWORDS[p.v] ? [D.VOICEWORDS[p.v]] : []), t = tw.find((w) => wordHit(w, s) || (syn && syn.indexOf(w) >= 0));
      if (t) { out.people.push(p); out.why[p.id] = t; return; }
      const g = here(p) && p.g && T.G ? p.g.map((i) => T.G[i]).find((x) => x && !x.gone && D.GROUPS[x.k] && wordHit(D.GROUPS[x.k].n, s)) : null;
      if (g) { out.people.push(p); out.why[p.id] = 'In ' + D.GROUPS[g.k].n; return; }
      const n = notes[p.id]; if (n && n.t && n.t.toLowerCase().indexOf(s) >= 0) { out.people.push(p); out.why[p.id] = 'Your note: ' + n.t; }
    });
    out.people.sort((a, b) => (out.why[a.id] ? 1 : 0) - (out.why[b.id] ? 1 : 0) || (here(a) ? 0 : 1) - (here(b) ? 0 : 1) || a.ln.localeCompare(b.ln) || a.id - b.id);
    T.L.forEach((l) => { if (l.k !== 'lot' && (ST.plName(l) + ' ' + ST.plKind(l) + ' ' + l.was.join(' ') + ' ' + l.st).toLowerCase().indexOf(s) >= 0) out.places.push(l); });
    const words = s.split(/\s+/);
    for (let i = T.E.length - 1; i >= 0 && out.events.length < out.cap; i--) { const e = T.E[i]; if (e.m < 2 || !ST.visible(e, now) || (ST.hushed(e) && !ST.isSecret(e))) continue; const t = (ST.text(e) + ' ' + ST.year(e.d) + ' ' + ST.CATS[ST.cat(e)][0]).toLowerCase(); if (words.every((w) => t.indexOf(w) >= 0)) out.events.push(e); }
    return out;
  };
  ST.lifeOf = (p, now) => ST.T.E.filter((e) => e.m >= 1 && !ST.dupe(e) && (e.w.indexOf(p.id) >= 0 || (e.x && (e.x.val === p.id || e.x.dead === p.id))) && ST.visible(e, now)).sort((a, b) => b.d - a.d || b.h - a.h);
  ST.records = () => {
    const T = ST.T, out = [], dead = T.P.filter((p) => p.d && p.bur), all = T.P;
    const oldest = dead.concat(T.live.map(P)).sort((a, b) => ST.age(b) - ST.age(a))[0]; if (oldest) out.push(['Oldest ever', oldest.fn + ' ' + oldest.ln + ', ' + ST.age(oldest), oldest.id]);
    const mk = all.slice().sort((a, b) => b.kids.length - a.kids.length)[0]; if (mk && mk.kids.length) out.push(['Most children', mk.fn + ' ' + mk.ln + ', ' + mk.kids.length, mk.id]);
    const lm = T.live.map(P).filter((p) => p.sp >= 0 && p.ms).sort((a, b) => a.ms - b.ms)[0]; if (lm) out.push(['Longest marriage', lm.fn + ' and ' + P(lm.sp).fn + ' ' + lm.ln + ', ' + Math.round((T.day - lm.ms) / 365) + ' years', lm.id]);
    const pie = Object.keys(T.fair).sort((a, b) => T.fair[b] - T.fair[a])[0]; if (pie) out.push(['Most pie ribbons', P(+pie).fn + ' ' + P(+pie).ln + ', ' + T.fair[pie], +pie]);
    const lj = T.live.map(P).filter((p) => p.job).sort((a, b) => a.job.since - b.job.since)[0]; if (lj) out.push(['Longest in one job', lj.fn + ' ' + lj.ln + ', ' + Math.round((T.day - lj.job.since) / 365) + ' years', lj.id]);
    const best = Object.keys(T.team).sort((a, b) => T.team[b].w - T.team[a].w)[0]; if (best) out.push(['Best season', best + ', ' + T.team[best].w + ' and ' + T.team[best].l, -1]);
    const fam = {}; T.live.map(P).forEach((p) => { fam[p.ln] = (fam[p.ln] || 0) + 1; }); const bf = Object.keys(fam).sort((a, b) => fam[b] - fam[a])[0]; if (bf) out.push(['Biggest family', 'The ' + bf + ' family, ' + fam[bf] + ' in town', -1]);
    out.push(['Buried at Hillside', num(dead.length) + ' people', -1]);
    out.push(['Everyone who ever lived here', num(T.P.filter((p) => !p.off).length) + ' people', -1]);
    return out;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
