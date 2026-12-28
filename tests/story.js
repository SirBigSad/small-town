// Prints a readable slice of a town: recent news, a few people, a conversation, a cause chain. Run: node tests/story.js [seed]
//
// The story report card (S1.3-B, Y77):
//   node tests/story.js --grade [--seeds 1-12] [--years 10]   grades each town after founding and after 10 played years
//   node tests/story.js --grade --self                         its own self-test on a planted town table (check.js runs it)
// Five subjects, each A to F (A: 90% of its items pass or more, B 80%, C 65%, D 50%, F below):
//   lives    40 grown-ups chosen by ST.hash: the whole life of the Story tab is 80 to 400 words, says no sentence twice,
//            and has chapters of at least 3 kinds
//   causes   every event of size 3 and up has a cause on record, and one of its causes has a cause of its own or is a
//            root kind (ST.ROOTKINDS): two steps deep
//   payoffs  every opening gets its ending in fair time: an engagement a wedding or a breakup in 2 years, a pregnancy a
//            birth in 300 days, a charge a verdict in a year, an illness a recovery or a death in 3 years, a promise kept
//            or broken by its due day and a year, a debt paid or given up by its due day and a year, a feud peace or a
//            fresh event between the two in the last 5 years (a death or a move away ends an opening too)
//   repeats  the paper's headline shapes (names and numbers taken out) more than 4 times in a month, and (played years
//            only) Roger's line on Today drawn each day through W.rogerLine with Y78 on, the same line more than twice
//            in 14 days
//   ruts     12 people who matter at the start (W.whoMatters), watched in a list of the test's own (T.follow is never
//            set: following changes which events are kept): the share of weeks where something touches one of them. After
//            founding there is only the record to read, and the record lets a small thing nobody points at go after three
//            weeks: a town in the middle of play, 91% week by week as it happens, reads 29 to 50% from its own record.
//            So there it is the share of months (28 days), which reads 76 to 96% for a town in play (PREP before S18)
// Warning only: it prints and exits 0 (the night shift reads it); --self exits 1 when the planted faults are missed. A day
// on which Roger has no words, or a crash, is a fault and not a grade: a FAIL line saying which seed and day, the other
// seeds go on, and it exits 1 (night issue #68, where one empty line of Roger's stopped the whole report without a word).
// It never writes the town beyond playing it; it never rolls the town's dice outside the simulation's own days.
'use strict';
const ARGS = process.argv.slice(2), has = (a) => ARGS.indexOf(a) >= 0, arg = (a, d) => { const i = ARGS.indexOf(a); return i >= 0 && ARGS[i + 1] != null ? ARGS[i + 1] : d; };

// ---------- grading, shared with tests/moved.js ----------
const letter = (pct) => (pct == null ? '-' : pct >= 90 ? 'A' : pct >= 80 ? 'B' : pct >= 65 ? 'C' : pct >= 50 ? 'D' : 'F');
const pctOf = (r) => (r && r.n ? Math.round(r.pass / r.n * 1000) / 10 : null);
const sentencesOf = (t) => (String(t).match(/[^.!?]+[.!?]+/g) || []).map((s) => s.trim().toLowerCase()).filter((s) => s.length > 12);

// lives: the whole life of the Story tab (W.life, the rows' words and their "Because:" lines).
function lives(ST, T, now, n) {
  const W = ST.W, P = ST.P, out = { n: 0, pass: 0, why: {}, ex: {} };
  const adults = T.live.map(P).filter((p) => p && ST.age(p, now.day) >= 18).sort((a, b) => ST.hash(T.seed, a.id, 77) - ST.hash(T.seed, b.id, 77) || a.id - b.id).slice(0, n || 40);
  adults.forEach((p) => {
    const L = W.life(p, now), cats = {}, parts = [];
    L.items.forEach((it) => {
      cats[ST.cat(it.e)] = 1;
      parts.push(W.plainNames(W.selfText(p, it.e)));
      if (it.because) parts.push('Because: ' + W.firstSentences(W.plainNames(ST.text(it.because)), 1, 110));
    });
    const text = parts.join(' '), words = text.split(/\s+/).filter(Boolean).length, ss = sentencesOf(text), seen = {};
    let rep = ''; ss.forEach((s) => { if (seen[s] && !rep) rep = s; seen[s] = 1; });
    const bad = words < 80 ? 'under 80 words' : words > 400 ? 'over 400 words' : rep ? 'a sentence said twice' : Object.keys(cats).length < 3 ? 'chapters of under 3 kinds' : '';
    out.n++; if (!bad) out.pass++; else { out.why[bad] = (out.why[bad] || 0) + 1; if (!out.ex[bad]) out.ex[bad] = ST.full(p) + ' (' + words + ' words' + (rep ? ': "' + rep + '"' : '') + ')'; }
  });
  return out;
}

// causes: two steps deep for every event of size 3 and up.
// The weather and the wider world begin a story just as the kinds in ST.ROOTKINDS do (which list only the kinds added since
// S0: a hail storm is there, a blizzard is not). An illness is not one of them: it passes only when it cites what made it likelier (sim2.js riskWhy).
const NATURE = ['blizzard', 'tornado', 'flood', 'drought', 'recession'];
function causes(ST, T) {
  const ROOT = {}; (ST.ROOTKINDS || []).concat(['founded'], NATURE).forEach((k) => { ROOT[k] = 1; });
  const out = { n: 0, pass: 0, why: {}, ex: {} };
  T.E.forEach((e) => {
    if (e.m < 3) return;
    out.n++;
    if (ROOT[e.k]) { out.pass++; return; }
    const cs = (e.c || []).map((id) => T.ei[id]).filter(Boolean);
    const bad = !cs.length ? 'no cause on record' : cs.some((c) => ROOT[c.k] || (c.c || []).some((id) => T.ei[id])) ? '' : 'one step only';
    if (!bad) { out.pass++; return; }
    out.why[bad] = (out.why[bad] || 0) + 1; out.ex[bad] = out.ex[bad] || []; if (out.ex[bad].length < 6) out.ex[bad].push(e.k + ' ' + e.i);
  });
  return out;
}

// payoffs: openings and their endings. Returns { n, pass, loose: [{ i, k }], by: { kind: [openings, loose] } }.
const OPEN = {
  engaged: { days: 730, ends: { wedding: 1, breakup: 1, calledoff: 1 }, who: 'both', words: 'engagements never end in a wedding or a breakup' },
  expecting: { days: 300, ends: { birth: 1, stillborn: 1, miscarried: 1 }, who: 'mother', words: 'pregnancies never end in a birth' },
  charged: { days: 365, ends: { verdict: 1, cleared: 1, cold: 1 }, who: 'case', words: 'cases never reach a verdict' },
  diagnosed: { days: 1096, ends: { recovered: 1 }, who: 'cause', words: 'illnesses never end' }
};
const LOOSEW = { promise: 'promises are never kept or broken', debt: 'debts are never settled', feud: 'feuds go quiet with no peace' };
function payoffs(ST, T) {
  const P = (id) => T.P[id], out = { n: 0, pass: 0, loose: [], by: {} };
  const by = {}; T.E.forEach((e) => e.w.forEach((id) => { (by[id] = by[id] || []).push(e); }));
  const gone = (id, before) => { const p = P(id); return !!p && ((p.d && p.d <= before) || (p.aw && p.aw <= before) || (p.lft && p.lft <= before)); };
  const tally = (k, ok, i) => { const b = out.by[k] || (out.by[k] = [0, 0]); b[0]++; out.n++; if (ok) out.pass++; else { b[1]++; out.loose.push({ i: i, k: k }); } };
  T.E.forEach((o) => {
    const R = OPEN[o.k]; if (!R) return;
    const end = o.d + R.days; if (end > T.day) return; // too young to judge
    const ppl = R.who === 'both' ? o.w.slice(0, 2) : [o.w[0]];
    if (ppl.some((id) => gone(id, end))) { tally(o.k, true); return; }
    const ok = (by[o.w[0]] || []).concat(R.who === 'both' && o.w[1] != null ? by[o.w[1]] || [] : []).some((e) => {
      if (!R.ends[e.k] || e.d < o.d || e.d > end || e.i <= o.i) return false;
      if (R.who === 'both') return e.w.indexOf(o.w[0]) >= 0 || e.w.indexOf(o.w[1]) >= 0;
      if (R.who === 'mother') return e.w[1] === o.w[0];
      if (R.who === 'case') return e.x && o.x && e.x.cs === o.x.cs;
      return (e.c || []).indexOf(o.i) >= 0 || e.w[0] === o.w[0];
    });
    tally(o.k, ok, o.i);
  });
  (T.W || []).forEach((w) => {
    if (w.due == null || w.due + 365 > T.day) return;
    if (gone(w.a, w.due + 365)) { tally('promise', true); return; }
    tally('promise', w.st ? (w.rd || w.due) <= w.due + 365 : false, w.ev != null && w.ev >= 0 ? w.ev : 'promise ' + w.i);
  });
  (T.D || []).forEach((d) => {
    const due = d.d + 1100; if (due + 365 > T.day) return;
    tally('debt', !!(d.paid ? d.paid <= due + 365 : d.bad), d.ev != null ? d.ev : 'debt ' + d.i);
  });
  T.E.forEach((f) => {
    if (f.k !== 'feud' || f.w.length < 2) return;
    const a = f.w[0], b = f.w[1];
    if (gone(a, T.day) || gone(b, T.day)) { tally('feud', true); return; }
    const both = (by[a] || []).filter((e) => e.i >= f.i && e.w.indexOf(b) >= 0);
    const ok = both.some((e) => e.k === 'peace') || both.some((e) => e.d >= T.day - 5 * 365);
    tally('feud', ok, f.i);
  });
  return out;
}
const looseWords = (po) => Object.keys(po.by).filter((k) => po.by[k][1]).map((k) => {
  const b = po.by[k], ids = po.loose.filter((x) => x.k === k).map((x) => x.i).slice(0, 8);
  return b[1] + ' of ' + b[0] + ' ' + ((OPEN[k] || {}).words || LOOSEW[k] || k) + ' (' + ids.join(', ') + (b[1] > ids.length ? ', ...' : '') + ')';
});

// repeats: a headline's shape is its words with every name and number taken out.
function nameSet(ST, T) {
  const s = {};
  T.P.forEach((p) => { [p.fn, p.ln, p.bn, p.nk].forEach((w) => String(w || '').split(/[\s-]+/).forEach((x) => { if (x) s[x] = 1; })); });
  T.L.forEach((l) => { String(ST.plName(l) || '').split(/[\s’']+/).forEach((x) => { if (/^[A-Z]/.test(x)) s[x] = 1; }); });
  return s;
}
const shapeOf = (text, names) => String(text).replace(/\$?\d[\d,.]*/g, '#').replace(/[A-Z][\w]*(?:’s|'s)?/g, (w) => (names[w.replace(/(’s|'s)$/, '')] ? 'N' : w)).replace(/N( N)+/g, 'N');
// list: [{ d, text }] headlines in the order printed. Items are months; one fails when a shape is in it more than 4 times.
function headRepeats(ST, list, names) {
  const per = {}, out = { n: 0, pass: 0, worst: [] };
  list.forEach((x) => { const c = ST.ymd(x.d), m = c.y * 12 + c.m, sh = shapeOf(x.text, names); const pm = per[m] || (per[m] = {}); (pm[sh] = pm[sh] || [0, x.text])[0]++; });
  Object.keys(per).forEach((m) => {
    out.n++; const pm = per[m], over = Object.keys(pm).filter((sh) => pm[sh][0] > 4);
    if (!over.length) { out.pass++; return; }
    over.forEach((sh) => out.worst.push({ n: pm[sh][0], text: pm[sh][1], m: +m }));
  });
  out.worst.sort((a, b) => b.n - a.n || a.m - b.m);
  return out;
}
// days: [{ d, text }] Roger's line, one a day. A day fails when its line was said more than twice in the 14 days to it.
function rogerRepeats(days) {
  const out = { n: 0, pass: 0, worst: null };
  days.forEach((x, i) => {
    let k = 0; for (let j = Math.max(0, i - 13); j <= i; j++) if (days[j].text === x.text) k++;
    out.n++; if (k <= 2) out.pass++; else if (!out.worst || k > out.worst.n) out.worst = { n: k, text: x.text, d: x.d };
  });
  return out;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthWord = (m) => MONTHS[m % 12] + ' ' + Math.floor(m / 12);
// The paper's headlines of a stretch, from the events kept on record (moved.js, and the grade after founding).
function headlinesOf(ST, T, from, to) {
  const W = ST.W, now = { day: T.day, hour: 23 };
  return T.E.filter((e) => e.d >= from && e.d <= to && e.m >= 2 && ST.visible(e, now) && ST.printable(e) && !W.hushed(e)).map((e) => ({ d: e.d, text: W.headline(e) }));
}
// The four subjects that need no day-by-day play, for moved.js: { lives, causes, payoffs, repeats } as percentages.
function gradeTown(ST, T, from) {
  const now = { day: T.day, hour: 12 }, names = nameSet(ST, T);
  return { lives: pctOf(lives(ST, T, now)), causes: pctOf(causes(ST, T)), payoffs: pctOf(payoffs(ST, T)), repeats: pctOf(headRepeats(ST, headlinesOf(ST, T, from, T.day), names)) };
}
module.exports = { letter, pctOf, lives, causes, payoffs, headRepeats, rogerRepeats, shapeOf, nameSet, headlinesOf, gradeTown, looseWords };

// ---------- one seed: after founding, then 10 played years day by day ----------
function report(ST, T, label, seed, r) {
  const g = (k) => letter(r[k] == null ? null : r[k]);
  console.log('Seed ' + seed + ' ' + label + ': lives ' + g('lives') + ', causes ' + g('causes') + ', payoffs ' + g('payoffs') + ', repeats ' + g('repeats') + ', ruts ' + g('ruts')
    + '   (' + ['lives', 'causes', 'payoffs', 'repeats', 'ruts'].map((k) => k + ' ' + (r[k] == null ? '-' : r[k] + '%')).join(', ') + ')');
}
function gradeSeed(seed, years) {
  const DA = require('./drawall.js'), ST = global.ST && global.ST.W ? global.ST : DA.load(), W = ST.W, { found } = require('./found.js');
  const T = found(seed), H = DA.harness(ST, T, { quiet: true }); W.use(H.A); W.cache.clear();
  const names = nameSet(ST, T), now0 = { day: T.day, hour: 12 };
  // The 12 people the test watches (never T.follow).
  const watch = W.whoMatters(now0, 12).slice(), wset = {}; watch.forEach((id) => { wset[id] = 1; });
  const weeksOf = (evs, from, to, len) => { const wk = {}; evs.forEach((e) => { if (e.d >= from && e.d < to && e.w.some((id) => wset[id])) wk[Math.floor((e.d - from) / len)] = 1; }); const n = Math.floor((to - from) / len); return { n: n, pass: Object.keys(wk).filter((k) => k < n).length }; };
  const lv0 = lives(ST, T, now0), cs0 = causes(ST, T), po0 = payoffs(ST, T), hr0 = headRepeats(ST, headlinesOf(ST, T, T.day - 730, T.day), names), ru0 = weeksOf(T.E, T.day - 728, T.day, 28);
  const r0 = { lives: pctOf(lv0), causes: pctOf(cs0), payoffs: pctOf(po0), repeats: pctOf(hr0), ruts: pctOf(ru0) };
  report(ST, T, 'after founding', seed, r0);
  // Play, a day at a time: the paper's headlines as they are printed, Roger's line each morning, Catch up's and the
  // skip's lines each week (for the count of one-version lines), and whether anything touched the watched twelve.
  const heads = [], roger = [], start = T.day; let lastI = T.E.length ? T.E[T.E.length - 1].i : 0, wk = 0, touched = {};
  W.tally = {}; H.V.away = null;
  const days = Math.round(years * 365.25);
  for (let i = 0; i < days; i++) {
    ST.stepDay();
    const now = H.now();
    for (let j = T.E.length - 1; j >= 0 && T.E[j].i > lastI; j--) {
      const e = T.E[j];
      if (e.w.some((id) => wset[id])) touched[Math.floor((e.d - start) / 7)] = 1;
      if (e.m >= 2 && ST.printable(e) && !W.hushed(e)) heads.push({ d: e.d, text: W.headline(e) });
    }
    if (T.E.length) lastI = Math.max(lastI, T.E[T.E.length - 1].i);
    { const rl = W.rogerLine(H.A, 0), rt = rl && rl.text; if (typeof rt !== 'string' || !rt) { FAILS++; console.log('FAIL seed ' + seed + ': Roger has no words on Today on ' + ST.dateStr(T.day)); } roger.push({ d: T.day, text: rt || '(nothing)' }); }
    if (++wk % 7 === 0) {
      H.V.range = 'week'; const c = ST.UI.catchItems(H.A); c.items.forEach((it, k) => W.catchSay(it, k));
      const big = W.skipBig(T, lastI - 400, [], now); W.skipSay({ e: big, days: 7, n: W.skipCount(T, lastI - 400, now) }, 7);
    }
  }
  const nw = Math.floor(days / 7), ru = { n: nw, pass: Object.keys(touched).filter((k) => k < nw).length };
  const hr = headRepeats(ST, heads.sort((a, b) => a.d - b.d), names), rr = rogerRepeats(roger);
  const lv = lives(ST, T, H.now()), cs = causes(ST, T), po = payoffs(ST, T);
  const rep = hr.n ? (rr.n ? Math.round((pctOf(hr) + pctOf(rr)) / 2 * 10) / 10 : pctOf(hr)) : pctOf(rr);
  report(ST, T, 'after ' + years + ' years', seed, { lives: pctOf(lv), causes: pctOf(cs), payoffs: pctOf(po), repeats: rep, ruts: pctOf(ru) });
  const tell = (h, x) => { const ks = Object.keys(x.why || {}); if (ks.length) console.log('  ' + h + ': ' + ks.map((k) => x.why[k] + ' ' + k + (x.ex[k] ? ', e.g. ' + (Array.isArray(x.ex[k]) ? x.ex[k].join(', ') : x.ex[k]) : '')).join('; ')); };
  tell('lives', lv); tell('causes', cs);
  looseWords(po).forEach((l) => console.log('  loose end: ' + l));
  hr.worst.slice(0, 4).forEach((w) => console.log('  repeat: "' + w.text + '" ' + w.n + ' times in ' + monthWord(w.m)));
  if (rr.worst) console.log('  Roger: "' + rr.worst.text.slice(0, 90) + '" ' + rr.worst.n + ' times in 14 days (' + ST.dateStr(rr.worst.d) + '); ' + (rr.n - rr.pass) + ' of ' + rr.n + ' days');
  const one = Object.keys(W.tally).filter((id) => W.tally[id].versions === 1 && W.tally[id].n >= 5).sort((a, b) => W.tally[b].n - W.tally[a].n);
  if (one.length) console.log('  one version only, shown 5 times or more (write a second version): ' + one.map((id) => id + ' ' + W.tally[id].n).join(', '));
  console.log('  Roger said ' + roger.length + ' lines, ' + new Set(roger.map((x) => x.text)).size + ' different; S.said holds ' + (H.S.said || []).length + ' (at most ' + W.SAIDMAX + ')');
  W.tally = null;
  return { seed: seed, found: r0, played: { lives: pctOf(lv), causes: pctOf(cs), payoffs: pctOf(po), repeats: rep, ruts: pctOf(ru) } };
}

// ---------- self-test: a planted town table ----------
function self() {
  const DA = require('./drawall.js'), ST = DA.load(), fails = [];
  const want = (c, w) => { if (!c) fails.push(w); };
  const day = 120000, ev = (i, k, d, w, x, c) => ({ i: i, k: k, d: d, h: 12, m: 2, w: w, x: x || {}, c: c || [] });
  const people = [0, 1, 2, 3].map((id) => ({ id: id, fn: ['Ann', 'Bob', 'Cal', 'Dee'][id], ln: 'Pike', sex: id % 2 ? 'm' : 'f', b: 90000, d: 0 }));
  const E = [ev(1, 'engaged', day - 1000, [0, 1]), ev(2, 'engaged', day - 1000, [2, 3]), ev(3, 'wedding', day - 900, [2, 3]), ev(4, 'engaged', day - 100, [0, 3])];
  const T0 = { day: day, P: people, E: E, ei: {}, W: [], D: [] }; E.forEach((e) => { T0.ei[e.i] = e; });
  const po = payoffs(ST, T0);
  want(po.by.engaged && po.by.engaged[0] === 2 && po.by.engaged[1] === 1, 'two engagements old enough to judge, one loose: ' + JSON.stringify(po.by));
  want(po.loose.length === 1 && po.loose[0].i === 1 && po.loose[0].k === 'engaged', 'the engagement with no ending is listed as a loose end: ' + JSON.stringify(po.loose));
  want(/^1 of 2 engagements never end/.test(looseWords(po)[0] || ''), 'the loose end in words: ' + looseWords(po)[0]);
  const names = { Ann: 1, Bob: 1, Cal: 1, Dee: 1, Pike: 1, Main: 1 };
  want(shapeOf('Ann Pike, 82', names) === shapeOf('Bob Pike, 90', names), 'names and numbers are taken out of a shape: ' + shapeOf('Ann Pike, 82', names));
  const varied = ['Ann Pike, 82', 'Welcome, Cal Pike', 'Bob Pike weds Dee Pike', 'Main shop opens', 'Council says yes to a park'].map((t, i) => ({ d: day + i, text: t }));
  const same = [0, 1, 2, 3, 4, 5].map((i) => ({ d: day + i, text: ['Ann', 'Bob', 'Cal', 'Dee'][i % 4] + ' Pike, ' + (70 + i) })).concat(varied.slice(1));
  const a = headRepeats(ST, varied, names), b = headRepeats(ST, same, names);
  want(pctOf(a) === 100 && pctOf(b) < pctOf(a), 'a repeated headline shape lowers repeats: ' + pctOf(a) + ' then ' + pctOf(b));
  want(b.worst[0] && b.worst[0].n === 6, 'the repeated shape is counted 6 times: ' + JSON.stringify(b.worst));
  const rr = rogerRepeats([0, 1, 2, 3].map((i) => ({ d: day + i, text: 'Quiet day.' })));
  want(rr.n === 4 && rr.pass === 2, 'Roger saying one line on four days fails the third and fourth: ' + JSON.stringify(rr));
  want(letter(95) === 'A' && letter(85) === 'B' && letter(70) === 'C' && letter(55) === 'D' && letter(10) === 'F', 'the letters');
  if (fails.length) { console.log('story.js --grade self-test FAILED: ' + fails.join('; ')); return false; }
  console.log('story.js --grade self-test: 8 checks pass (a loose engagement, a repeated headline shape, Roger said three times)');
  return true;
}

let FAILS = 0;
if (require.main === module && has('--grade')) {
  if (has('--self')) process.exit(self() ? 0 : 1);
  const sp = String(arg('--seeds', '1-12')), seeds = [];
  sp.split(',').forEach((x) => { const m = x.match(/^(\d+)-(\d+)$/); if (m) for (let s = +m[1]; s <= +m[2]; s++) seeds.push(s); else if (+x) seeds.push(+x); });
  const years = +arg('--years', 10), t0 = Date.now();
  console.log('The story report card: seeds ' + seeds.join(', ') + ', after founding and after ' + years + ' played years. Warning only.');
  seeds.forEach((s) => {
    try { gradeSeed(s, years); } catch (e) { FAILS++; const T = global.ST && global.ST.T; console.log('FAIL seed ' + s + ' stopped' + (T ? ' on ' + global.ST.dateStr(T.day) : '') + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).map((l) => l.trim()).join(' ') : e)); }
  });
  console.log('Done in ' + Math.round((Date.now() - t0) / 1000) + ' s.');
  if (FAILS) process.exitCode = 1;
} else if (require.main === module) {
  // As it always was: a readable slice of one town.
  const { ST, T } = require('./run.js'); require('../src/view.js'); require('../src/view2.js');
  const now = { day: T.day, hour: 14 };
  const P = ST.P;
  console.log('\n== every event text renders ==');
  let bad = 0; T.E.forEach((e) => { const t = ST.text(e); if (!t || t === e.k || /undefined|NaN|null/.test(t)) { bad++; if (bad < 15) console.log('BAD', e.k, t, JSON.stringify(e)); } }); console.log('bad', bad, 'of', T.E.length);
  console.log('\n== last 2 years, m>=3 ==');
  T.E.filter((e) => e.d > T.day - 730 && e.m >= 3).forEach((e) => console.log(ST.dateStr(e.d), '[' + e.m + ']', ST.text(e), ST.isSecret(e) ? '(secret)' : ''));
  console.log('\n== biggest events ever ==');
  T.E.filter((e) => e.m >= 5).forEach((e) => console.log(ST.dateStr(e.d), ST.text(e)));
  console.log('\n== a cause chain ==');
  const withChain = T.E.filter((e) => e.m >= 3 && ST.chain(e).length >= 3).slice(-3);
  withChain.forEach((e) => { console.log(ST.dateStr(e.d), ST.text(e)); ST.chain(e).forEach((c) => console.log('   '.repeat(c.depth), '<-', ST.dateStr(c.e.d), ST.text(c.e))); });
  console.log('\n== people ==');
  T.live.map(P).filter((p) => ST.age(p, T.day) > 16).sort((a, b) => ST.hash(a.id, 1, 1) - ST.hash(b.id, 1, 1)).slice(0, 7).forEach((p) => {
    const w = ST.whereIs(p, now.day, now.hour);
    console.log('\n' + ST.full(p), ST.age(p, T.day), '|', ST.jobLine(p), '|', ST.originLine(p), '|', ST.moodOf(p).word, '|', ST.repWord(p), '| voice', ST.D.VOICES[p.v]);
    console.log('  traits:', ST.traitWords(p).join(', '), '| goal:', p.goal ? ST.D.GOALS[p.goal.k] : '-', '| fear:', ST.D.FEARS[p.fear], '| shaped:', (p.sh || []).join('; '));
    console.log('  now:', ST.nowLine(p, w), '@', ST.plName(T.L[w.pl]), '| says: "' + ST.quote(p) + '"');
    console.log('  believes:', ST.beliefs(p).join('; '), '| knows:', ST.knows(p).map((k) => ST.rumorText(k.r, k.ver) + (k.wrong ? ' (WRONG)' : '')).join('; '));
    console.log('  people:', Object.keys(p.r).map((k) => [p.r[k][0], P(+k)]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 6).map((x) => ST.relLabel(p, x[1]) + ' ' + x[1].fn + ' ' + x[0]).join(', '));
    console.log('  life:', ST.lifeOf(p, now).filter((e) => e.m >= 2).slice(0, 6).map((e) => ST.year(e.d) + ' ' + ST.text(e)).join(' | '));
  });
  console.log('\n== conversations ==');
  const snap = ST.snapshot(now);
  Object.keys(snap.at).filter((k) => snap.at[k].length >= 2 && +k >= 0).slice(0, 12).forEach((k, n) => { const ids = snap.at[k], a = P(ids[0]), b = P(ids[1]); const t = ST.talk(a, b, now, n); console.log('\n@' + ST.plName(T.L[k]), '(' + ids.length + ' here) —', t.topic); t.lines.forEach((l) => console.log('   ', l.w < 0 ? '*' : P(l.w).fn + ':', l.t)); });
  console.log('\nmood', ST.townMood(now).word, ST.townMood(now).why ? ST.text(ST.townMood(now).why) : '', '| wx', JSON.stringify(ST.wxNow(now)));
  console.log(ST.records().map((r) => r[0] + ': ' + r[1]).join(' | '));
}
