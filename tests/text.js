// The text police (PLAN-REAL S1.3-A, Y88): every sentence on every screen reads right. Draws the screens of
// tests/drawall.js's list (the one tests/screens.js draws, shared there) plus the guide, the deck, the town lists and the
// Time pages, for towns after founding and again after 2 played years, with Grown-up content on and again off, in the
// mark mode of view.js (ST.markOn: names, pronouns, ages, "the late", dates and money carry marks), then checks:
//   1 no doubled word ("the the"; "had had" and "that that" are allowed)
//   2 "a" and "an" by the next word's sound (an hour, a union, a one-, a U-turn)
//   3 no "1 years", "1 days", "1 people"
//   4 ages match the person's birth and the day the sentence describes
//   5 he and she match the person; no literal he, she, his or her in a sentence that names someone (an unmarked template)
//   6 no dates after today outside Coming up, What if and the hint pages (their containers carry data-future)
//   7 nobody living is called "the late"
//   8 money written one way: every amount through ST.cash or ST.cents, no bare "dollars", no "$1234" without its comma
//   9 CLAUDE.md's banned words ("wheel", "More," as a place, "Town screen", "the frog", "Catch up button")
//  10 sentences on cards at most 22 words (a warning; not the guide or a whole life)
//  11 nothing sealed shows: with no secret opened, no secret's words appear on any page
//  12 with Grown-up content off, none of the strong words appears
// It prints each check's count with one example and the template it came from, and the 20 hardest sentences (a warning).
// Exit 1 on any failure of checks 1-9, 11 and 12.
//   node tests/text.js            seeds 1-30 (the night shift, about 6 minutes... and more on a slow machine)
//   node tests/text.js --quick    seeds 3, 7 and 11 (CI, warning only)
//   node tests/text.js --seeds 7  one seed;   --self  the self-test (each planted fault caught by its check number)
// Display only: drawing never changes a town (the pack is compared) and never rolls the dice.
const fs = require('fs'), path = require('path');
const DA = require('./drawall.js'), ST = DA.load(), F = require('./found.js');
const UI = ST.UI, W = ST.W, P = ST.P;
const argv = process.argv.slice(2), has = (f) => argv.indexOf(f) >= 0, val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };

// ---------- reading a page ----------
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'', '&nbsp;': ' ' };
const INLINE = /^<\/?(a|b|i|em|strong|u|small|sup|sub)\b|^<button[^>]*class="nm\b|^<span[^>]*class="(nw|nm|g|gold)\b|^<\/span|^<\/button/;
// Elements carrying an attribute (data-future) or a class word (card), as [start, end] ranges of the html.
function ranges(html, test) {
  const out = [], re = /<(\w+)([^>]*)>/g; let m;
  while ((m = re.exec(html))) {
    if (!test(m[2])) continue;
    const tag = m[1]; let depth = 1, i = re.lastIndex; const tr = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); tr.lastIndex = i; let t;
    while (depth && (t = tr.exec(html))) { if (t[1]) depth--; else if (!/\/>$/.test(t[0])) depth++; }
    const end = t ? tr.lastIndex : html.length; out.push([m.index, end]); re.lastIndex = end;
  }
  return out;
}
const cut = (html, rs) => { let s = '', at = 0; rs.forEach(([a, b]) => { s += html.slice(at, a) + '\n'; at = b; }); return s + html.slice(at); };
// Blocks of text: inline tags (names, links, bold) vanish, every other tag breaks a block.
function blocks(html) {
  const t = String(html).replace(/<svg[\s\S]*?<\/svg>/g, '\n').replace(/<[^>]*>/g, (tag) => (INLINE.test(tag) ? '' : '\n'))
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => ENT[e]).replace(/\u0001\d+\|/g, '').replace(/\u0002/g, '');
  return t.split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length);
}
const MARKS = /⟦[^⟧]*⟧/g;
const strip = (s) => s.replace(MARKS, '');
// Sentences of a block, marks kept.
const sentences = (b) => b.split(/(?<=[.!?…][”’"]?)\s+(?=[⟦“"‘A-Z0-9])/).filter((x) => strip(x).trim().length);

// ---------- the checks ----------
const PROF = '(he|him|his|hers|himself|He|His|Him)';
const PROMARK = new RegExp('⟦' + PROF + ':(\\d+)⟧([A-Za-z]+)', 'g');
const LITERAL = /\b(he|she|his|her|him|hers|himself|herself|He|She|His|Her|Him|Himself|Herself)\b/;
const DOUBLE_OK = { 'had had': 1, 'that that': 1, 'choo choo': 1, 'bye bye': 1 }; // ("Chattanooga Choo Choo" and "Bye Bye Blackbird", songs in data.js)
const AN_OK = /^(hour|honest|honor|honour|heir|herb(?!ert))/i, A_OK = /^(uni|use|usu|uti|ure|eu|ewe|ewi|one|once|u-|ufo|uk\b|us\b|ura)/i;
const ONE = /\b1 ([a-z]+)\b/g, ONE_OK = /(ss|us|is|ous|ics)$|^(news|series|species|sometimes|always)$/;
const BANNED = /[Tt]own screen|\bMore,|(?<!Wagon )\b[Ww]heel\b|[Tt]he frog|Catch up button/;
// The guide, What's new and Settings explain the app in fixed words: an example amount there is not a town's money, and
// they may name what Grown-up content does ("affairs") to explain it. Strong words are still checked on them.
const WORDPAGE = /^(guide|news$|settings$)/;
const age = (p, day) => Math.floor((Math.min(day, p.d || Infinity) - p.b) / 365.25);
const CHECKS = { 1: 'Doubled word', 2: '"a" or "an"', 3: 'One of a plural', 4: 'Age does not match', 5: 'Wrong pronoun', 6: 'Date in the future', 7: 'Living person called late', 8: 'Money written another way', 9: 'Banned word', 10: 'Long sentence on a card', 11: 'Sealed words shown', 12: 'Strong word with Grown-up content off' };
const WARN = { 10: 1 };
// Where each event kind's sentence is written, for the report: view.js or view2.js.
const SRC = {};
['view', 'view2'].forEach((f) => { const s = fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8'), re = /^ {4}(\w+): \((e|e, F|e, F, T)\)/gm; let m; while ((m = re.exec(s))) SRC[m[1]] = f + '.js'; });
const tplOf = (s, block) => { const m = /⟦t:(\w+)⟧/.exec(s) || /⟦t:(\w+)⟧/.exec(block || ''); return m ? (SRC[m[1]] || 'view.js') + ' \'' + m[1] + '\'' : ''; };

// One sentence (with its marks) against checks 1-9 and 12. today: the town's day; soft: Grown-up content off; future:
// whether this sentence sits inside a data-future container. Returns [[check, why]].
function checkSentence(s, o) {
  const out = [], plain = strip(s).replace(/\s+/g, ' ').trim();
  // 1
  { const re = /(?<![\w’'-])([A-Za-z]+) \1\b/gi; let m; while ((m = re.exec(plain))) { if (!DOUBLE_OK[m[0].toLowerCase()]) { out.push([1, '"' + m[0] + '"']); break; } } }
  // 2
  { const re = /(?:^|[^A-Za-z’'-])(a|an|A|An) ([A-Za-z][\w’'-]*)/g; let m; while ((m = re.exec(plain))) {
      const w = m[2], an = /^an$/i.test(m[1]); if (/^[A-Z]{2,}/.test(w) || /^[A-Z]$/.test(w)) continue;
      const vowel = /^[aeiou]/i.test(w) ? !A_OK.test(w) : AN_OK.test(w);
      if (an !== vowel) { out.push([2, '"' + m[1] + ' ' + w + '"']); break; } } }
  // (and before a number: an 8-point, an 11-point, an 18, an 80-year-old; a 1-, a 100; S5 review)
  { const re = /(?:^|[^A-Za-z’'-])(a|an|A|An) (\d[\d,]*)(?![\d.])/g; let m; while ((m = re.exec(plain))) {
      const n = m[2].replace(/,/g, ''), an = /^an$/i.test(m[1]), vowel = /^(8|11|18)$/.test(n) || /^8/.test(n) || /^(11|18)\d{3}$/.test(n) || /^(11|18)\d{6}$/.test(n);
      if (an !== vowel) { out.push([2, '"' + m[1] + ' ' + m[2] + '"']); break; } } }
  // 3
  { let m; ONE.lastIndex = 0; while ((m = ONE.exec(plain))) { if (/s$/.test(m[1]) && !ONE_OK.test(m[1]) && !/[$.,]\s?$/.test(plain.slice(0, m.index))) { out.push([3, '"1 ' + m[1] + '"']); break; } } ONE.lastIndex = 0; }
  // 4
  { const re = /⟦age:(\d+):(\d+):(\d+)⟧/g; let m; while ((m = re.exec(s))) { const p = P(+m[1]); if (!p) continue; const want = age(p, +m[3]); if (want !== +m[2]) out.push([4, ST.PLAIN.p(p.id) + ' is written as ' + m[2] + ', but was ' + want]); } }
  // 5
  { let m; PROMARK.lastIndex = 0; while ((m = PROMARK.exec(s))) { const p = P(+m[2]); if (!p) { out.push([5, 'a pronoun for nobody (' + m[2] + ')']); continue; } const want = ST.PRO[p.sex][m[1]]; if (m[3] !== want && !/^(my|myself|me|your|yourself)$/.test(m[3])) out.push([5, '"' + m[3] + '" for ' + ST.PLAIN.p(p.id) + ' (' + (p.sex === 'm' ? 'a man' : 'a woman') + ')']); }
    PROMARK.lastIndex = 0;
    if (/⟦(p:\d+|t:\w+)⟧/.test(s)) { const rest = s.replace(PROMARK, ' ').replace(/⟦o⟧[A-Za-z]+/g, ' ').replace(/[“"][^”"]*[”"]/g, ' ').replace(MARKS, ''); const m2 = LITERAL.exec(rest); if (m2) out.push([5, 'a "' + m2[1] + '" written by hand, not through ST.pro']); } }
  // 6 (a late paycheck is promised for a day to come: S20-A)
  if (!o.future && !/money is promised for ⟦d:|has until ⟦d:\d+⟧ to get it back/.test(s)) { const re = /⟦d:(\d+)⟧/g; let m; while ((m = re.exec(s))) if (+m[1] > o.today) { out.push([6, (+m[1] - o.today) + ' days ahead']); break; } }
  // 7
  { const re = /⟦late:(\d+)⟧/g; let m; while ((m = re.exec(s))) { const p = P(+m[1]); if (p && (!p.d || p.d > o.today)) out.push([7, ST.PLAIN.p(p.id) + ' is alive']); } }
  // 8
  { const rest = s.replace(/⟦\$⟧(⟦\$⟧)?−?\$[\d,.]+/g, '¤'); if (!o.words && /\$\d/.test(strip(rest))) out.push([8, 'an amount not written by ST.cash: "' + (strip(rest).match(/.{0,20}\$\d[\d,.]*/) || [''])[0] + '"']);
    if (/\b\d[\d,]* dollars\b/i.test(plain)) out.push([8, 'bare "dollars"']);
    if (/\$\d{4,}/.test(plain)) out.push([8, 'no comma: "' + plain.match(/\$\d{4,}/)[0] + '"']); }
  // 9
  if (/\b[JS]r\.\.(?!\.)/.test(plain)) out.push([9, '"Jr.."']);
  if (BANNED.test(plain)) out.push([9, '"' + plain.match(BANNED)[0] + '"']);
  // 12
  if (o.soft) { const w = W.strongIn(plain) || (!o.words && /\baffairs?\b/i.test(plain) ? 'affair' : ''); if (w) out.push([12, '"' + w + '"']); }
  return out;
}

// ---------- drawing a town ----------
const R = { fail: {}, warn: {}, hard: [], drawn: 0, sentences: 0, towns: 0 };
const note = (n, why, s, page, tpl) => {
  const box = WARN[n] ? R.warn : R.fail, k = n + '|' + strip(s);
  (box[n] = box[n] || { n: 0, seen: {}, ex: null });
  if (box[n].seen[k]) return; box[n].seen[k] = 1; box[n].n++;
  if (!box[n].ex) box[n].ex = { why: why, s: strip(s), page: page, tpl: tpl };
  (box[n].all = box[n].all || []).length < 60 && box[n].all.push({ why: why, s: strip(s), page: page, tpl: tpl });
};
function page(name, html, ctx) {
  const fut = ranges(html, (a) => /\bdata-future\b/.test(a)), cards = ranges(html, (a) => /\bclass="[^"]*\bcard\b/.test(a));
  const inFut = blocks(cut(html, [])).length, futB = {}; // blocks inside a data-future container
  fut.forEach(([a, b]) => blocks(html.slice(a, b)).forEach((x) => { futB[x] = 1; }));
  const cardB = {}; if (!/^guide|life$/.test(name)) cards.forEach(([a, b]) => blocks(html.slice(a, b)).forEach((x) => { cardB[x] = 1; }));
  void inFut;
  blocks(html).forEach((b) => sentences(b).forEach((s) => {
    R.sentences++;
    const tpl = tplOf(s, b);
    checkSentence(s, { today: ctx.today, soft: ctx.soft, future: !!futB[b], words: WORDPAGE.test(name) }).forEach(([n, why]) => note(n, why, s, name, tpl));
    const plain = strip(s), words = plain.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
    if (cardB[b] && words.length > 22) note(10, words.length + ' words', s, name, tpl);
    if (ctx.hard && words.length > 8 && !WORDPAGE.test(name)) { const sc = words.length + 2 * (plain.match(/,/g) || []).length + words.reduce((m, w) => Math.max(m, w.length), 0) / 2; ctx.hard[plain] = { sc: sc, s: plain, page: name, tpl: tpl }; }
  }));
  // 11: nothing sealed on a page drawn with no secret open.
  ctx.sealed.forEach((t) => { if (html.indexOf(t) >= 0 && !ctx.openPage) note(11, 'a sealed secret', t, name, ''); });
}
function drawTown(T, label, soft, hard) {
  const H = DA.harness(ST, T, { quiet: true }), A = H.A, V = H.V, S = H.S, now = H.now;
  W.use(A); W.softOn = soft; S.adult = !soft; if (W.cache.clear) W.cache.clear();
  const ctx = { today: T.day, soft: soft, hard: hard, sealed: [], openPage: false };
  // The sealed words of today (stage 3): Only you know's secret lines, drawn with marks off, as the page writes them.
  ST.markOn(false); V.open = {};
  try { ctx.sealed = W.secretList(now()).map((s) => UI.esc(s.text)).filter((t) => t && t.length > 25); } catch (e) { ctx.sealed = []; }
  W.cache.clear(); ST.markOn(true);
  const d0 = H.draw;
  H.draw = (name, fn, setup) => { const html = d0(name, fn, setup); if (typeof html === 'string') { R.drawn++; page(name, html, ctx); } return html; };
  const before = ST.pack();
  try {
    V.open = {};
    DA.drawList(H);
    const draw = H.draw;
    draw('guide list', () => UI.guide(A), () => { V.arg = null; });
    ST.GUIDE.forEach((c, i) => draw('guide ' + c[0], () => UI.guide(A), () => { V.arg = i; }));
    ['secrets', 'badblood', 'glance', 'time', 'news', 'notify', 'threads'].forEach((k) => { if (UI[k]) draw(k, () => UI[k](A), () => { V.open = {}; V.arg = null; }); });
    if (UI.whatif) draw('whatif pick', () => UI.whatif(A), () => { V.wi = null; });
    T.G.filter((g) => !g.gone).slice(0, 8).forEach((g) => draw('group ' + g.k, () => UI.group(A), () => { V.arg = g.i; }));
    (T.cases || []).slice(-8).forEach((c) => draw('case ' + c.i, () => UI.case(A), () => { V.arg = c.i; }));
    if (UI.deckCard) T.live.slice(0, 30).forEach((id) => draw('deck card ' + id, () => UI.deckCard(A, P(id), 0) || ' '));
  } finally { ST.markOn(false); H.draw = d0; W.softOn = false; W.cache.clear(); }
  if (ST.pack() !== before) note(9, 'drawing changed the town', 'drawing changed the town (' + label + ')', label, '');
  if (H.fails) H.bad.slice(0, 3).forEach((m) => console.log('  ' + label + ': ' + m));
  R.screenFails = (R.screenFails || 0) + H.fails;
}

function report() {
  const nums = Object.keys(CHECKS).map(Number);
  console.log('\nThe text police: ' + R.towns + ' town drawings, ' + R.drawn + ' screens, ' + R.sentences + ' sentences.');
  let bad = 0;
  nums.forEach((n) => {
    const f = R.fail[n] || R.warn[n];
    if (!f) { console.log('  ' + n + '. ' + CHECKS[n] + ': none'); return; }
    if (!WARN[n]) bad += f.n;
    console.log((WARN[n] ? '  ' : 'FAIL ') + n + '. ' + CHECKS[n] + ': ' + f.n + (WARN[n] ? ' (warning)' : '') + '. For example: "' + f.ex.s.slice(0, 160) + '" (' + f.ex.why + ')' + (f.ex.tpl ? ' Template: ' + f.ex.tpl + '.' : '') + ' Screen: ' + f.ex.page + '.');
    if (has('--all')) f.all.slice(1).forEach((x) => console.log('       also: "' + x.s.slice(0, 160) + '" (' + x.why + ')' + (x.tpl ? ' Template: ' + x.tpl + '.' : '') + ' Screen: ' + x.page + '.'));
  });
  if (R.screenFails) { console.log('FAIL Screens that failed to draw cleanly: ' + R.screenFails); bad += R.screenFails; }
  // Y78 (S1.3-B): Roger's lines with one version only, shown 5 times or more in what was drawn (a warning). story.js
  // --grade counts the same over 10 played years, a day at a time.
  if (W.tally) { const one = Object.keys(W.tally).filter((id) => W.tally[id].versions === 1 && W.tally[id].n >= 5).sort((a, b) => W.tally[b].n - W.tally[a].n), many = Object.keys(W.tally).filter((id) => W.tally[id].versions > 1).length;
    console.log('\nRoger\'s lines (Y78): ' + many + ' with more than one version' + (one.length ? '; with one version only, shown 5 times or more (write a second version, a warning): ' + one.map((id) => id + ' ' + W.tally[id].n).join(', ') : '; none with one version shown 5 times or more') + '.'); }
  if (R.hardest && R.hardest.length) { console.log('\nThe 20 hardest sentences (a warning, for rewriting):'); R.hardest.forEach((h, i) => console.log('  ' + (i + 1) + '. ' + h.s.slice(0, 200) + ' [' + (h.tpl || h.page) + ']')); }
  return bad;
}

// ---------- the self-test ----------
function selfTest() {
  const T = F.found(7, F.START, { history: false }); ST.T = T;
  const man = T.live.map(P).find((p) => p.sex === 'm'), woman = T.live.map(P).find((p) => p.sex === 'f');
  const caught = (s, n, o) => checkSentence(s, Object.assign({ today: T.day, soft: false }, o || {})).some((x) => x[0] === n);
  let fails = 0; const t = (ok, what) => { if (!ok) { fails++; console.log('FAIL self-test: ' + what); } };
  // A planted wrong template: a test-only TXT kind with a literal "her" for a man.
  ST.TXT.zzself = (e, F) => F.p(e.w[0]) + ' lost her job at the mill.';
  ST.TXT.zzgood = (e, F) => F.p(e.w[0]) + ' lost ' + ST.pro(P(e.w[0]), 'his') + ' job at the mill.';
  ST.markOn(true);
  try {
    const bad = ST.text({ k: 'zzself', w: [man.id], d: T.day, i: -1, x: {} }), good = ST.text({ k: 'zzgood', w: [man.id], d: T.day, i: -1, x: {} });
    t(caught(bad, 5), 'a literal "her" for a man is not caught by check 5 (' + bad + ')');
    t(tplOf(bad) === 'view.js \'zzself\'', 'the template is not named: ' + tplOf(bad));
    t(!checkSentence(good, { today: T.day }).length, 'a good marked sentence fails: ' + JSON.stringify(checkSentence(good, { today: T.day })));
    t(caught(ST.pro(man, 'his').replace(/his$/, 'her') + ' coat', 5), 'a marked "her" for a man is not caught');
    t(caught(ST.full(woman) + ' was ' + ST.ageW(woman, age(woman, T.day) + 3, T.day) + '.', 4), 'a wrong age is not caught by check 4');
    t(caught(ST.lateW(man) + ST.full(man) + ' was here.', 7), 'a living man called late is not caught by check 7');
    t(caught('It is ' + ST.dateStr(T.day + 40) + '.', 6), 'a future date is not caught by check 6');
    t(!caught('It is ' + ST.dateStr(T.day + 40) + '.', 6, { future: true }), 'a future date inside Coming up is caught');
    t(caught('It cost $1234 in all.', 8) && !caught('It cost ' + ST.cash(1234) + '.', 8), 'money written by hand is not caught by check 8');
  } finally { ST.markOn(false); delete ST.TXT.zzself; delete ST.TXT.zzgood; }
  t(caught('She waited 1 years.', 3), '"1 years" is not caught by check 3');
  t(caught('She ate a apple.', 2) && !caught('She waited an hour.', 2) && !caught('A union man.', 2) && !caught('She was born a Eubanks.', 2) && !caught('She was born an Upton.', 2) && caught('It was an big day.', 2) && caught('She got a 11-point buck.', 2) && !caught('She got an 8-point buck.', 2) && !caught('A 10-point buck.', 2), '"a apple" is not caught by check 2');
  t(caught('It was the the end.', 1) && !caught('She had had enough.', 1), 'a doubled word is not caught by check 1');
  t(caught('Open the Town screen.', 9), 'a banned word is not caught by check 9');
  t(caught('Well, damn.', 12, { soft: true }) && !caught('Well, damn.', 12), 'a strong word with Grown-up content off is not caught by check 12');
  // A sealed sentence outside its chip: a page that holds a secret's words.
  { const r0 = R.fail[11]; delete R.fail[11]; page('planted', '<div class="card">The secret: Frank Dole has a will that leaves it all to the dog.</div>', { today: T.day, soft: false, sealed: ['Frank Dole has a will that leaves it all to the dog.'], openPage: false });
    t(R.fail[11] && R.fail[11].n === 1, 'a sealed sentence outside its chip is not caught by check 11'); if (r0) R.fail[11] = r0; else delete R.fail[11]; }
  t(ST.MARK === false && ST.full(man).indexOf('⟦') < 0, 'the marks stay on after markOn(false)');
  console.log(fails ? 'The text police self-test FAILED (' + fails + ').' : 'The text police self-test: every planted fault caught by its check.');
  return fails;
}

if (require.main === module) {
  if (has('--self')) process.exit(selfTest() ? 1 : 0);
  const sv = val('--seeds'), seeds = sv ? (/-/.test(sv) ? (() => { const [a, b] = sv.split('-').map(Number), o = []; for (let i = a; i <= b; i++) o.push(i); return o; })() : sv.split(',').map(Number)) : has('--quick') ? [3, 7, 11] : Array.from({ length: 30 }, (x, i) => i + 1);
  const years = val('--years') != null ? +val('--years') : 2, t0 = Date.now(), hard = {};
  if (selfTest()) process.exit(1);
  W.tally = {};
  seeds.forEach((seed) => {
    const T = F.found(seed, F.START); T.min = 600;
    [false, true].forEach((soft) => { R.towns++; drawTown(T, 'seed ' + seed + ' founded' + (soft ? ', soft' : ''), soft, hard); });
    for (let d = 0; d < Math.round(years * 365.25); d++) ST.stepDay();
    T.min = 600;
    [false, true].forEach((soft) => { R.towns++; drawTown(T, 'seed ' + seed + ' after ' + years + ' years' + (soft ? ', soft' : ''), soft, hard); });
    console.log('seed ' + seed + ' drawn (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  });
  R.hardest = Object.keys(hard).map((k) => hard[k]).sort((a, b) => b.sc - a.sc).slice(0, 20);
  const bad = report();
  console.log(bad ? '\nThe text police found ' + bad + ' sentences to fix.' : '\nEvery sentence reads right.');
  process.exit(bad ? 1 : 0);
}
module.exports = { ranges, cut, checkSentence, blocks, sentences, strip, selfTest };
