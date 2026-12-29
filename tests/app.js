// Checks how the app behaves around time, saving and Rewind, in a real browser with a stand-in for the phone.
// Run from the repo: node tests/app.js   (needs Playwright; takes about three minutes)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const srv = http.createServer((q, r) => {
  const f = path.join(SRC, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(SRC) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(f));
});
// The phone's side of the app: files kept in memory, and a switch that makes saving fail.
const PHONE = `window.Native = { files: {}, fail: false, planned: null,
  save(j) { if (this.fail) return 'fail'; if (!j) { delete this.files.town; delete this.files.backup; return 'ok'; } if (this.files.town) this.files.backup = this.files.town; this.files.town = j; return 'ok'; },
  load() { return this.files.town || this.files.backup || ''; }, loadBackup() { return this.files.backup || ''; },
  stash() { this.files.old = this.files.town; delete this.files.town; delete this.files.backup; },
  saveFirst(j) { this.files.first = j; return 'ok'; }, loadFirst() { return this.files.first || ''; },
  schedule(j) { this.planned = j; }, askNotif() {}, share(t) { this.shared = t; }, haptic() {}, bars() {}, keepAwake(v) { this.awake = v; },
  keep: {}, keepPut(n, j) { if (this.fail) return 'fail'; this.keep[n] = j; return 'ok'; }, keepGet(n) { return this.keep[n] || ''; }, keepDel(n) { delete this.keep[n]; }, keepList() { return JSON.stringify(Object.keys(this.keep)); },
  saveFile(t, j) { this.files.out = j; this.outName = t; setTimeout(() => ST.APP.fileDone('saved'), 0); }, openFile() { this.inc = this.files.out; setTimeout(() => ST.APP.fileIn(), 0); }, takeFile() { const s = this.inc || ''; this.inc = ''; return s; },
  wc: '0', widgetCount() { return this.wc; }, widget(j) { this.wid = j; }, open: '', takeOpen() { const o = this.open; this.open = ''; return o; } };
  window.__hidden = false; Object.defineProperty(document, 'hidden', { get: () => window.__hidden, configurable: true });`;
let fails = 0;
const PORT = +process.env.PORT || 8768; // another free port when two copies run at once: PORT=8790 node tests/app.js
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.addInitScript(PHONE);
  await pg.goto('http://127.0.0.1:' + PORT + '/index.html');
  const ev = (f, a) => pg.evaluate(f, a), wait = (ms) => pg.waitForTimeout(ms);
  const away = (ms) => ev((ms) => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); ST.APP.S.lastReal -= ms; window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }, ms);
  const act = (a, b) => ev(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
  const toast = () => ev(() => document.querySelector('#toast').textContent);

  await pg.click('[data-act="startnew"]'); await pg.waitForSelector('#tname');
  // The phone's Back on the name step goes back to the start step, not out of the app.
  ok(await ev(() => ST.back() === 'true' && ST.APP.V.screen === 'welcome' && !ST.APP.V.wstep && !document.querySelector('#tname')), 'Back on the name step goes back to the start step');
  await pg.click('[data-act="startnew"]'); await pg.waitForSelector('#tname');
  // Stage 2: an empty name is turned back; a real one is said back, then the past is written while the town builds itself.
  await pg.fill('#tname', ''); await pg.click('[data-act="found"]'); await wait(150);
  ok(await ev(() => ST.APP.V.screen === 'welcome' && !ST.T && /needs a name/.test(document.querySelector('#screen').innerText)), 'an empty town name is turned back');
  await pg.fill('#tname', 'Harlow Creek'); await pg.click('[data-act="found"]');
  ok(/Harlow Creek\. Good name/.test(await ev(() => document.querySelector('#screen').innerText)), 'Roger says the name back');
  await pg.waitForFunction(() => ST.APP.V.screen === 'founding' && /^\d{4}$/.test((document.querySelector('#fyear') || {}).textContent || ''), null, { timeout: 20000 });
  const w0 = await ev(() => ({ y: document.querySelector('#fyear').textContent, h: +document.querySelector('#fsky svg').getAttribute('data-houses'), lit: document.querySelectorAll('#fsky .win:not(.off)').length }));
  await wait(2500);
  const w1 = await ev(() => ST.APP.V.screen !== 'founding' ? null : ({ y: document.querySelector('#fyear').textContent, h: +document.querySelector('#fsky svg').getAttribute('data-houses'), lit: document.querySelectorAll('#fsky .win:not(.off)').length }));
  ok(w1 && w1.y !== w0.y && (w1.h > w0.h || w1.lit > w0.lit), 'while the past is written the year rolls on and the town grows (' + JSON.stringify([w0, w1]) + ')');
  await pg.waitForFunction(() => window.ST && ST.APP.V.screen === 'hello' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(/people live here/.test(await ev(() => document.querySelector('#screen').innerText)), 'a new town ends on the hello card');
  ok(await ev(() => !!Native.files.first && ST.APP.S.first === ST.T.seed + ':' + ST.T.start), 'founding keeps a copy of the day you arrived');
  ok(await ev(() => !document.querySelector('#screen [data-act="newsok"]') && ST.APP.S.news === ST.NEWS.id), 'a new player isn’t shown What’s new');

  // Stage 2: Meet the town. The deck keeps its place per town, buzzes, and holds the alerts offer back until it ends.
  { const pr = () => ev(() => JSON.parse(JSON.stringify(ST.APP.S.decks[ST.APP.firstKey()] || null)));
    ok(!!(await pr()), 'a new town has a place kept for Meet the town');
    await act('meet', 'top'); await wait(300);
    ok(await ev(() => ST.APP.V.screen === 'deck' && document.querySelector('#tabbar').hidden && /Person 1 of 12/.test(document.querySelector('#screen .dcount').innerText) && document.querySelectorAll('#screen .pcard').length === 3), 'the 12 who matter most: three cards on the page, no tab bar');
    await act('deck', 'next'); await wait(60);
    ok(await ev(() => !!document.querySelector('#screen .pcard.flying')), 'the card that left flies off over the deck');
    await act('meet', 'all'); await wait(300);
    for (let i = 0; i < 3; i++) { await act('deck', 'next'); await wait(150); }
    ok((await pr()).at === 3 && (await pr()).met === 4, 'Next three times: the deck is on its fourth card, and that is kept');
    await ev(() => { window.__buzz = []; Native.haptic = (k) => window.__buzz.push(k); });
    const fid = await ev(() => ST.UI.deckState(ST.APP).cards[3].id);
    await act('deck', 'follow'); await wait(100);
    ok(await ev((id) => ST.T.follow.indexOf(id) >= 0 && window.__buzz.indexOf('confirm') >= 0, fid), 'Follow in the deck follows them, with a confirm buzz');
    ok(await ev(() => document.querySelector('#sheet').hidden && /Today/.test(document.querySelector('#screen .dline').innerText) && ST.APP.V.alertAsk === 1), 'and Roger says so, with no alerts offer yet');
    await act('deckjump', 0); await ev(() => { window.__buzz = []; }); await act('deck', 'prev');
    ok(await ev(() => ST.APP.V.deck.idx === 0 && window.__buzz.indexOf('reject') >= 0), 'Back at the first card buzzes no');
    const met0 = (await pr()).met; await act('deckjump', 2);
    ok(await ev(() => ST.APP.V.deck.idx === ST.UI.deckState(ST.APP).order.starts[2].at), 'Jump goes to the first card of that home');
    ok((await pr()).met <= met0 + 1, 'and only the card it lands on counts as met, not the people jumped past');
    // a real swipe with the mouse, and the keyboard's arrow
    { const i0 = await ev(() => ST.APP.V.deck.idx), b = await pg.locator('#screen .pcard[data-d="0"]').boundingBox();
      await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pg.mouse.down();
      for (let i = 1; i <= 10; i++) { await pg.mouse.move(b.x + b.width / 2 - i * 20, b.y + b.height / 2 + i); await wait(16); }
      await pg.mouse.up(); await wait(400);
      ok(await ev((i) => ST.APP.V.deck.idx === i + 1, i0), 'a real swipe moves on to the next person');
      await pg.keyboard.press('ArrowRight'); await wait(200);
      ok(await ev((i) => ST.APP.V.deck.idx === i + 2, i0), 'and so does the right arrow key'); }
    // a goal on the bar
    await ev(() => { ST.APP.V.deck.idx = 23; ST.APP.S.decks[ST.APP.firstKey()].seen = [[0, 23]]; }); await act('deck', 'next'); await wait(100);
    ok(await ev(() => ST.APP.V.deckSay && ST.APP.V.deckSay.milestone === 25 && !!document.querySelector('#screen .dtrack.glow') && ST.APP.S.decks[ST.APP.firstKey()].cheered === 25), '25 met: the bar glows and Roger cheers');
    // a secret: sealed until tapped, then there
    { const k = await ev(() => { const W = ST.W, sl = W.secretList(ST.APP.now()), cs = ST.UI.deckState(ST.APP).cards; return cs.findIndex((c, i) => i > 25 && sl.some((s) => s.id === c.id)); });
      if (k > 0) {
        await ev((k) => { ST.APP.V.deck.idx = k; ST.APP.redraw(); }, k); await wait(100);
        const sec = await ev(() => { const s = ST.W.secretList(ST.APP.now()).filter((x) => x.id === +document.querySelector('#screen .pcard[data-d="0"]').dataset.id).sort((a, b) => b.w - a.w)[0]; return s.text; });
        ok(!(await ev(() => document.querySelector('#screen .pcard[data-d="0"]').innerText)).includes(sec), 'a secret is not on the card before it is tapped');
        await pg.click('#screen .pcard[data-d="0"] .secret.sealed'); await wait(150);
        ok(await ev((t) => !!document.querySelector('#screen .pcard[data-d="0"] .secret.open') && document.querySelector('#screen .pcard[data-d="0"]').innerText.indexOf(t) >= 0, sec), 'a tap on it shows the secret');
      } else ok(true, 'no card with a secret in this town to try'); }
    await act('deckjump', 1); const at = (await pr()).at;
    await act('deck', 'done'); await wait(200);
    ok(await ev(() => ST.APP.V.screen === 'town' && !!document.querySelector('#screen .meetrow') && ST.W.rogerLine(ST.APP, 0).act !== 'meet'), 'Done for now: Today, with the quiet Meet the town row and no asking');
    ok(/Want alerts/.test(await ev(() => document.querySelector('#sheet').innerText)), 'and now the alerts offer comes');
    await act('closesheet');
    await act('meet', 'all'); await wait(200);
    ok(await ev((a) => ST.APP.V.screen === 'deck' && ST.APP.V.deck.idx === a, at), 'the deck opens again where it was left');
    await ev(() => { ST.APP.V.alertAsk = 1; });
    ok(await ev(() => ST.back() === 'true' && ST.APP.V.screen === 'town'), 'Back leaves the deck for Today');
    ok(/Want alerts/.test(await ev(() => document.querySelector('#sheet').innerText)), 'and the alerts offer held back in the deck comes then too');
    await act('closesheet');
    await ev(() => { ST.T.follow = []; ST.APP.S.firstFollow = false; Native.haptic = () => {}; ST.APP.V.alertAsk = 0; }); await act('wheel', 'town'); }

  // The clock passes midnight at real time.
  // The town follows the phone's clock at real time, so set it ahead of the phone by just the right amount; otherwise,
  // run late in the evening, the town is "ahead" of the phone and waits for it (as when the clocks go back).
  await ev(() => { ST.APP.S.speed = 1; ST.APP.S.paused = false; ST.T.min = 1439.92; ST.APP.S.clk = ((1439.92 - ST.APP.phoneMin()) % 1440 + 1440) % 1440; window.__d0 = ST.T.day; });
  await wait(8000);
  ok(await ev(() => ST.T.day === window.__d0 + 1 && ST.T.min < 2), 'at real time the clock passes 11:59 pm');

  // A phone clock moved back doesn't give a negative time.
  await ev(() => { const real = Date.now; window.__realNow = real; Date.now = () => real() - 3600000; });
  await wait(2500);
  ok(await ev(() => ST.T.min >= 0 && !/-/.test(document.querySelector('#clock').textContent)), 'phone clock moved back: no negative time');
  await ev(() => { Date.now = window.__realNow; });
  await wait(1200);

  // A short absence still counts.
  const m0 = await ev(() => ST.T.day * 1440 + ST.T.min);
  await away(60000);
  const m1 = await ev(() => ST.T.day * 1440 + ST.T.min);
  ok(m1 - m0 >= 1, 'a one-minute absence moves the town on (' + (m1 - m0).toFixed(2) + ' town minutes)');

  // "Since you left" survives a quick look at another app, and ends after Catch up has been opened.
  await away(3 * 86400000);
  const a1 = await ev(() => ST.APP.V.away && ST.APP.V.away.hrs);
  ok(a1 >= 70, 'after three days away there is a "Since you left" (' + a1 + ' hours)');
  await away(4000);
  const a2 = await ev(() => ST.APP.V.away && ST.APP.V.away.hrs);
  ok(a2 >= a1, 'a quick glance away keeps it (' + a2 + ' hours)');
  ok((await ev(() => document.querySelector('#screen').innerText)).toLowerCase().includes('since you left'), 'and it still shows on the Town screen');
  ok(/went by in|Nothing worth telling/.test(await ev(() => document.querySelector('#screen').innerText)), 'and it starts with a short written summary');
  await act('wheel', 'catch'); await act('wheel', 'town');
  await away(4000);
  ok(await ev(() => !ST.APP.V.away), 'after opening Catch up and leaving again, it is gone');

  // Stage 4A: Catch up opens on "Since you left (n)" as cards, one piece of news each, with a finish line (E12, E43).
  await away(3 * 86400000);
  ok(await ev(() => !!ST.APP.V.away), 'away again for three days');
  await act('go', 'catch');
  const cu = await ev(() => ({ s: ST.APP.V.screen, cards: !!document.querySelector('#screen .cdeck .pcard[data-d="0"]'), seg: (document.querySelector('#screen .seg button.on') || {}).textContent || '', n: ST.UI.catchItems(ST.APP).items.length }));
  ok(cu.s === 'catch' && cu.cards && /^Since you left \(\d+\)$/.test(cu.seg), 'Catch up opens on "Since you left (n)" cards (' + cu.seg + ', ' + cu.n + ' cards)');
  if (cu.n > 0) {
    const box = await pg.locator('#screen .cdeck .pcard[data-d="0"]').boundingBox();
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height * 0.3); await pg.mouse.down(); await pg.mouse.move(box.x + box.width / 2 - 200, box.y + box.height * 0.3, { steps: 8 }); await pg.mouse.up(); await wait(150);
    ok(await ev(() => ST.APP.V.ccard === 1), 'a real swipe on the top card moves on to the next');
  }
  for (let i = 0; i < 25 && !(await ev(() => !!document.querySelector('#screen .cdeck.atend'))); i++) await act('ccard', 'next');
  ok(/All caught up/.test(await ev(() => document.querySelector('#screen .cdeck .pcard[data-d="0"]').innerText)), 'Next all the way ends on All caught up');
  ok(await ev(() => !!ST.APP.V.away), 'which keeps Since you left until you leave Catch up');
  await act('ccard', 'list'); ok(await ev(() => ST.APP.S.clist === true && !document.querySelector('#screen .cdeck') && /Everything else|Biggest stories/.test(document.querySelector('#screen').innerText)), 'See as a list shows the list, and stays');
  await act('ccard', 'cards'); ok(await ev(() => ST.APP.S.clist === false && !!document.querySelector('#screen .cdeck')), 'and See as cards goes back');
  await act('ccard', 'done'); ok(await ev(() => ST.APP.V.screen === 'town' && !ST.APP.V.away), 'leaving after All caught up does what Done does: Since you left is gone');
  await act('ccard', 'next'); ok(await ev(() => ST.APP.V.screen === 'town'), 'card buttons do nothing off Catch up');
  // Seen to the end, then the app is left and opened again while still on Catch up: the new stretch is unread. It starts
  // at its first card, and Back keeps its Since you left.
  await away(2 * 86400000); await act('go', 'catch');
  for (let i = 0; i < 25 && !(await ev(() => !!document.querySelector('#screen .cdeck.atend'))); i++) await act('ccard', 'next');
  await away(2 * 86400000);
  ok(await ev(() => ST.APP.V.screen === 'catch' && !!ST.APP.V.away && !ST.APP.V.caught && !ST.APP.V.ccard && !document.querySelector('#screen .cdeck.atend')), 'a new stretch on an open Catch up starts unread, at its first card');
  await act('back'); ok(await ev(() => ST.APP.V.screen === 'town' && !!ST.APP.V.away), 'and Back keeps its Since you left');
  // A Since you left with nothing in it opens on All caught up, and leaving counts as Done.
  await ev(() => { ST.APP.V.away = { from: ST.APP.now(), to: ST.APP.now(), hrs: 3 }; ST.APP.V.awayRead = false; });
  await act('go', 'catch'); await act('back'); ok(await ev(() => ST.APP.V.screen === 'town' && !ST.APP.V.away), 'an empty Since you left is done once seen');
  await act('wheel', 'catch'); await act('ccard', 'next'); await act('ccard', 'prev'); ok(await ev(() => ST.APP.V.ccard === 0 && ST.APP.V.range === 'week'), 'Next and Back move through the week too');
  await act('back'); ok(await ev(() => ST.APP.V.screen === 'town'), 'and Back goes to Today');

  // Stage 4: seeing more of what the town already knows. Opening these must not change the town.
  const screenText = () => ev(() => document.querySelector('#screen').innerText);
  await ev(() => { ST.APP.S.paused = true; window.__strip = () => { const o = JSON.parse(ST.pack()); delete o.app; return JSON.stringify(o); }; window.__pack = window.__strip(); });
  await act('go', 'coming'); ok(await ev(() => ST.APP.V.screen === 'coming') && /Coming up/.test(await screenText()), 'Coming up opens from a button');
  await act('back'); await act('wheel', 'more');
  ok(/Coming up/.test(await screenText()) && /Only you know/.test(await screenText()), 'More has tiles for Coming up and Only you know');
  await act('chart', 'mill'); ok(await ev(() => ST.APP.V.chart === 'mill' && !!document.querySelector('.chart rect[data-act="year"]')), 'the year-by-year chart flips to mill jobs');
  await ev(() => document.querySelector('.chart rect[data-act="year"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok(await ev(() => ST.APP.V.screen === 'year'), 'tapping a year on the chart opens that year');
  await act('back'); await act('go', 'secrets'); ok(/Only you know/.test(await screenText()) && await ev(() => ST.APP.V.screen === 'secrets'), 'Only you know opens');
  await pg.setViewportSize({ width: 360, height: 780 });
  ok(await ev(() => { const h = document.querySelector('#screen h1'); return h && h.scrollWidth <= h.clientWidth; }), 'its title fits on a narrow phone');
  await pg.setViewportSize({ width: 390, height: 844 });
  const rid = await ev(() => { const r = ST.T.R.filter((x) => !x.dead && Object.keys(x.kn).length > 2).pop(); return r ? r.i : -1; });
  if (rid >= 0) { await act('rumor', rid); ok(await ev(() => ST.APP.V.screen === 'rumor') && /How the story spread/.test(await screenText()) && /likeliest way/.test(await screenText()), 'a rumor opens with how it spread, said to be the likeliest way'); await act('back'); }
  // A reason already linked higher on the Now tab is not shown again under Why (S2 review), so take someone whose page shows the Why head.
  const whyHead = () => ev(() => !![...document.querySelectorAll('.shead')].find((x) => /^why$/i.test(x.innerText.trim()) && x.nextElementSibling && x.nextElementSibling.querySelector('[data-act="event"]')));
  const wids = await ev(() => ST.T.live.map(ST.P).filter((x) => ST.whyOf(x).length).slice(0, 40).map((x) => x.id));
  let wid = -1; for (const id of wids) { await act('person', id); if (await whyHead()) { wid = id; break; } await act('back'); }
  if (wid >= 0) { await ev(() => [...document.querySelectorAll('.shead')].find((x) => /^why$/i.test(x.innerText.trim()) && x.nextElementSibling && x.nextElementSibling.querySelector('[data-act="event"]')).nextElementSibling.querySelector('[data-act="event"]').click()); ok(await ev(() => ST.APP.V.screen === 'event'), 'a reason on a person’s page opens the event behind it'); await act('back'); }
  const vote = await ev(() => { const e = ST.T.E.filter((x) => x.k === 'vote').pop(); return e ? e.i : -1; });
  if (vote >= 0) { await act('event', vote); ok(/Why each one voted/.test(await screenText()), 'a council vote shows why each one voted'); await act('back'); }
  const fam = await ev(() => ST.T.P[0].bn); await act('family', fam); ok(/generation/.test(await screenText()), 'the family tree names generations');
  // Stage 3A: a grudge in plain words, with names you can tap; the Families order; People by where the day is spent.
  const gr = await ev(() => { const p = ST.T.live.map(ST.P).find((x) => ST.W.grudges(x).length); return p ? [p.id, ST.W.grudges(p)[0].id] : null; });
  if (gr) {
    await act('person', gr[0]); await act('tab', 'ties');
    ok(/Hasn’t forgiven/.test(await screenText()), 'a person’s People tab says the grudge in plain words');
    await ev((id) => document.querySelector('#screen .row.grudge .nm[data-act="person"][data-arg="' + id + '"]').click(), gr[1]);
    ok(await ev((id) => ST.APP.V.screen === 'person' && +ST.APP.V.arg === id, gr[1]), 'a name inside a grudge opens that person');
    await act('back'); await act('back');
  } else console.log('note: nobody holds a grudge yet');
  await act('wheel', 'people'); await act('pseg', 'families'); await act('hsort', 'az');
  ok(await ev(() => ST.APP.V.hsort === 'az' && !!document.querySelector('#screen .chip.on[data-act="hsort"][data-arg="az"]')), 'Families can be put A to Z');
  await act('hsort', 'hot'); await act('pseg', 'people'); await act('pf', 'g:school');
  ok(await ev(() => { const n = ST.T.live.filter((id) => ST.W.dayGroup(ST.P(id)) === 'school').length; const k = document.querySelectorAll('#plist [data-act="person"]').length; return k >= Math.min(20, n) && k <= Math.min(60, n) && /At school/.test(document.querySelector('#screen .chips').innerText); }), 'People can show just the ones at school');
  await act('pf', 'all');
  // Stage 3C: a sealed secret opens on a tap; Town at a glance opens People filtered; Bad blood leads to its story.
  await act('wheel', 'more'); await act('go', 'secrets');
  const sk = await ev(() => { const b = document.querySelector('#screen [data-act="unseal"]'); return b ? b.dataset.arg : null; });
  if (sk) {
    const st = await ev((k) => ST.W.secretList(ST.APP.now()).find((x) => x.key === k).text, sk);
    ok(!(await screenText()).includes(st), 'a sealed secret’s words are not on the page');
    await ev((k) => document.querySelector('#screen [data-act="unseal"][data-arg="' + k + '"]').click(), sk);
    ok((await screenText()).includes(st) && await ev((k) => !!document.querySelector('#screen .scard[data-key="' + k + '"] .secret.open'), sk), 'tapping it unseals it');
    await act('schip', 'money'); ok(await ev(() => [...document.querySelectorAll('#screen .scard')].every((c) => /^A money secret/.test(c.querySelector('.meta').textContent))), 'the Money chip shows only money');
    await act('schip', 'all');
  } else console.log('note: no secrets to unseal');
  await act('wheel', 'more');
  const gk = await ev(() => { const c = document.querySelector('#screen .gring circle[data-act="glance"]'); return c ? c.dataset.arg : null; });
  ok(!!gk, 'the Town tab has Town at a glance');
  if (gk) {
    await ev((k) => document.querySelector('#screen .gring circle[data-arg="' + k + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })), gk);
    ok(await ev((k) => { const n = ST.T.live.filter((id) => ST.W.dayGroup(ST.P(id)) === k).length; const m = document.querySelectorAll('#plist [data-act="person"]').length; return ST.APP.V.screen === 'people' && ST.APP.V.pf === 'g:' + k && m >= Math.min(20, n) && m <= Math.min(60, n); }, gk), 'a part of the ring opens People with just that group');
    await act('pf', 'all');
  }
  await act('wheel', 'more'); await act('go', 'badblood');
  const bb = await ev(() => { const b = document.querySelector('#screen .bbcard [data-act="event"]'); return b ? +b.dataset.arg : null; });
  if (bb != null) {
    await ev(() => document.querySelector('#screen .bbcard [data-act="event"]').click());
    ok(await ev((e) => ST.APP.V.screen === 'event' && +ST.APP.V.arg === e, bb), 'Bad blood: Read the story opens what started it');
    await act('back');
    const nm = await ev(() => { const b = document.querySelector('#screen .bbcard .nm[data-act="person"]'); return b ? +b.dataset.arg : null; });
    if (nm != null) { await ev(() => document.querySelector('#screen .bbcard .nm[data-act="person"]').click()); ok(await ev((id) => ST.APP.V.screen === 'person' && +ST.APP.V.arg === id, nm), 'a name on a Bad blood card opens that person'); await act('back'); }
  } else console.log('note: no bad blood yet');
  await act('wheel', 'town');
  // Stage 4, second half.
  await act('go', 'threads'); ok(/Threads to watch/.test(await screenText()), 'Threads to watch opens');
  const tkey = await ev(() => { const t = ST.threads(ST.APP.now())[0]; return t ? t.key : null; });
  if (tkey) {
    await act('watch', tkey); ok(await ev((k) => ST.T.watch.indexOf(k) === 0, tkey), 'Follow keeps the story on the town');
    await act('wheel', 'town'); ok(/Your stories/i.test(await screenText()), 'and it shows on the Town screen');
    await act('watch', tkey); ok(await ev((k) => ST.T.watch.indexOf(k) < 0, tkey), 'and Following again lets it go');
    await ev(() => { delete ST.T.watch; });
  }
  await act('go', 'weather'); ok(await ev(() => ST.APP.V.screen === 'weather') && /forecast/i.test(await screenText()), 'the weather opens with a forecast');
  await act('back');
  const plc = await ev(() => ST.T.L.find((l) => l.k === 'home' && l.hh.length).i);
  await act('history', plc); ok(await ev(() => ST.APP.V.screen === 'history') && /Families, in order|Nothing on record/.test(await screenText()), 'a place’s whole story opens');
  await act('back');
  const dk = await ev(() => { const p = ST.T.live.map(ST.P).find((x) => ST.age(x) > 20); return p.id + ':' + (ST.T.day - 3); });
  await act('diary', dk); ok(await ev((k) => ST.APP.V.screen === 'diary' && ST.APP.V.arg === k, dk) && /diary/i.test(await screenText()), 'a diary opens on a given day');
  await act('back');
  if (await ev(() => ST.T.day - ST.T.start <= 14)) {
    await act('wheel', 'town'); ok(/Start with the past/i.test(await screenText()), 'the first days show four doors into the past');
    await act('pastdone'); ok(!/Start with the past/i.test(await screenText()) && await ev(() => !!ST.APP.S.past), 'and Done puts them away');
  }
  ok(await ev(() => window.__strip() === window.__pack), 'none of that changed the town');
  await act('wheel', 'town'); await ev(() => { ST.APP.S.paused = false; });

  // Stage 5: comfort on the phone. None of it changes the town.
  await ev(() => { ST.APP.S.paused = true; window.__pack = window.__strip(); });
  await act('wheel', 'town'); await act('speed');
  ok(await ev(() => !!document.querySelector('#sheet:not([hidden]) .sx')), 'a sheet has a close button');
  await pg.click('#sheet .sx'); ok(await ev(() => document.querySelector('#sheet').hidden), 'and it closes the sheet');
  await act('speed'); await wait(650); // the sheet slides up over 450ms
  { const b = await (await pg.$('#sheet .stop')).boundingBox(); await pg.mouse.move(b.x + 60, b.y + 8); await pg.mouse.down(); await pg.mouse.move(b.x + 60, b.y + 25, { steps: 3 }); await pg.mouse.up(); await wait(650);
    ok(await ev(() => !document.querySelector('#sheet').hidden), 'a short pull on a sheet springs back');
    await pg.mouse.move(b.x + 60, b.y + 8); await pg.mouse.down(); await pg.mouse.move(b.x + 60, b.y + 260, { steps: 6 }); await pg.mouse.up(); await wait(400);
    ok(await ev(() => document.querySelector('#sheet').hidden), 'swiping a sheet down closes it'); }
  const who = await ev(() => { const s = ST.snapshot(ST.APP.now()); return ST.T.live.find((id) => s.where[id] && s.where[id].pl >= 0); });
  // Read a chapter part of the way, then glance at a screen's "?": the guide still carries on from the chapter you were reading.
  const gch = await ev(() => ST.GUIDE.findIndex((c) => c[0] === 'The map and places'));
  await act('wheel', 'more'); await act('go', 'guide'); await act('guide2', gch);
  await ev(() => { document.querySelector('#screen').scrollTop = 200; }); const gy = await ev(() => document.querySelector('#screen').scrollTop);
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; });
  ok(await ev(([n, y]) => { const g = JSON.parse(localStorage.getItem('smalltown.settings')).gat; return g && g[0] === n && Math.abs(g[1] - y) < 3; }, [gch, gy]), 'leaving the app mid-chapter keeps the spot in the guide');
  await ev(() => document.dispatchEvent(new Event('visibilitychange')));
  await act('wheel', 'town'); await act('person', who);
  await pg.click('#screen .head .q'); if (await ev(() => ST.APP.V.screen === 'person')) await pg.click('#screen [data-tip] [data-act="ghelp"]');
  ok(await ev(() => ST.APP.V.screen === 'guide' && ST.GUIDE[ST.APP.V.arg][0] === 'One person, in full'), 'the "?" on a person opens the guide’s chapter about people');
  await ev(() => { document.querySelector('#screen').scrollTop = 400; });
  await act('back'); ok(await ev((id) => ST.APP.V.screen === 'person' && ST.APP.V.arg === id, who), 'and Back goes back to the person');
  await act('wheel', 'more'); await act('go', 'guide'); ok(/Carry on reading/i.test(await screenText()) && /The map and places/.test(await screenText()), 'the guide offers to carry on where you stopped, not where a "?" took you');
  await act('gresume'); ok(await ev(([n, y]) => ST.APP.V.arg === n && Math.abs(document.querySelector('#screen').scrollTop - y) < 3, [gch, gy]), 'and Carry on opens the same chapter at the same spot');
  await act('person', who); await act('showmap', 'p:' + who); await wait(450); // let the page finish sliding in
  const ring = await ev((id) => { const V = ST.APP.V, s = ST.snapshot(ST.APP.now()), r = document.querySelector('#mapwrap .mhi'); if (!r) return null; const b = r.getBoundingClientRect(), t = document.querySelector('.maptop').getBoundingClientRect().bottom; return { pl: V.mhi.i === s.where[id].pl, seen: b.top >= t - 10 && b.bottom <= innerHeight + 10 && b.left >= -10 && b.right <= innerWidth + 10, name: /\S/.test(document.querySelector('#mapwrap .mhit').textContent) }; }, who);
  ok(ring && ring.pl && ring.seen && ring.name, 'Show on the map rings where they are, in view, with their name (' + JSON.stringify(ring) + ')');
  await act('back'); ok(await ev(() => ST.APP.V.screen === 'person'), 'and Back goes back to them');
  await act('wheel', 'map'); await act('mz'); ok(await ev(() => ST.APP.V.mz < 1) && /Tap a block to zoom in/.test(await screenText()), 'the whole-town map says a tap zooms in');
  const school = await ev(() => ST.T.L.find((l) => l.k === 'school').i);
  await ev((i) => document.querySelector('#mapwrap g[data-arg="' + i + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })), school);
  ok(await ev((i) => { const r = document.querySelector('#mapwrap .mhi'); if (!r || ST.APP.V.mz !== 1 || ST.APP.V.mhi.i !== i || !document.querySelector('#sheet').hidden) return false; const b = r.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }, school), 'a tap on the whole town zooms in there, ringed, with no sheet');
  await act('mz'); await act('mz');
  const cem = await ev(() => ST.T.L.find((l) => l.k === 'cemetery').i), graves = () => ev(() => document.querySelectorAll('#screen .list .prow').length);
  await act('place2', cem); const g0 = await graves(); const more = await ev(() => !!document.querySelector('#screen [data-act="more"]'));
  if (more) { await act('more'); ok(await graves() > g0, 'Show more adds graves (' + g0 + ' to ' + (await graves()) + ')'); } else ok(true, 'the cemetery shows every grave already');
  await act('wheel', 'catch'); await act('range', 'year'); await act('more'); await act('wheel', 'paper'); ok(await ev(() => !ST.APP.V.more), 'Show more on one screen does not carry over to another tab');
  await act('wheel', 'catch'); await act('more'); await act('range', 'week'); ok(await ev(() => !ST.APP.V.more), 'or to another range');
  await act('textsize', 1.3); ok(await ev(() => Math.abs(parseFloat(getComputedStyle(document.querySelector('#screen')).zoom) - 1.3) < 0.01), 'Larger text makes the screen bigger');
  await act('wheel', 'map'); ok(await ev(() => Math.abs(parseFloat(getComputedStyle(document.querySelector('.maptop')).zoom) - 1.3) < 0.01), 'and the top of the map too');
  await act('textsize', 0);
  ok(await ev(() => window.__strip() === window.__pack), 'none of that changed the town');
  await act('wheel', 'town'); await ev(() => { ST.APP.S.paused = false; });

  // Stage 5, second half: search by the way people are, who to watch, notes and pins, calm live screens.
  await ev(() => { ST.APP.S.paused = true; window.__fol = ST.T.follow.slice(); ST.T.follow = []; delete ST.APP.S.w2w; });
  await act('wheel', 'town'); ok(/Who to watch/i.test(await screenText()), 'a new player is shown who to watch');
  const w2 = await ev(() => { const b = [...document.querySelectorAll('#screen .trow [data-act="follow"]')][0]; return b ? +b.dataset.arg : -1; });
  if (w2 >= 0) { await pg.click('#screen .trow [data-act="follow"]'); await act('closesheet'); ok(await ev((id) => ST.T.follow[0] === id, w2), 'and Follow there follows them'); }
  await act('w2wdone'); ok(!/Who to watch/i.test(await screenText()), 'and Done puts it away');
  await act('go', 'search'); await pg.fill('#sq', 'nosy'); await wait(500);
  ok(/Nosy/.test(await ev(() => document.querySelector('#sres').innerText)), 'search finds people by the way they are (“nosy”)');
  await act('back'); await act('person', who); await act('note', who);
  await pg.fill('#notet', 'Watch the brother-in-law.'); await pg.click('#sheet [data-act="notesave"]');
  ok(await ev((id) => ST.T.notes[id].t === 'Watch the brother-in-law.' && document.querySelector('#sheet').hidden, who) && /Watch the brother-in-law/.test(await screenText()), 'a note on a person is kept and shows on their page');
  const pe = await ev(() => ST.T.E.filter((e) => e.m >= 3 && ST.visible(e, ST.APP.now())).pop().i);
  await act('event', pe); await pg.click('#screen .head [data-act="pin"]');
  ok(await ev((i) => ST.T.pins[0] === i, pe), 'Pin keeps an event');
  await act('wheel', 'town'); ok(/Pinned/i.test(await screenText()), 'and it shows on the Town screen');
  await act('wheel', 'more'); await act('go', 'notes'); ok(/Watch the brother-in-law/.test(await screenText()) && await ev(() => document.querySelectorAll('#screen [data-act="pin"]').length === 1), 'Notes and pins lists both');
  await act('pin', pe); await act('notedel', who); ok(await ev((id) => !ST.T.pins.length && !ST.T.notes[id], who), 'and both can be taken back');
  await ev(() => { ST.T.follow = window.__fol; delete ST.T.notes; delete ST.T.pins; });
  // At a month a minute the map is redrawn calmly: the same map stays, only the blocks that changed are replaced.
  await act('wheel', 'map'); await ev(() => { ST.APP.S.speed = 43200; ST.APP.S.paused = false; window.__mw = document.querySelector('#mapwrap'); window.__mw.scrollLeft = 123; window.__cd = ST.APP.calm.draws; window.__d = ST.T.day; });
  await wait(9000);
  ok(await ev(() => ST.T.day > window.__d + 2 && ST.APP.calm.draws > window.__cd && document.querySelector('#mapwrap') === window.__mw && window.__mw.scrollLeft === 123), 'at a month a minute the map updates in place (' + await ev(() => (ST.T.day - window.__d) + ' days, ' + (ST.APP.calm.draws - window.__cd) + ' calm redraws') + ')');
  // A calm redraw that has to replace parts of the Town screen keeps a sideways row of chips where it was.
  // (The new Pinned card says parts were replaced; counting the cards failed when another card left the same days.)
  await ev(() => { ST.T.follow = ST.T.live.slice(0, 12); ST.APP.S.speed = 43200; }); await act('wheel', 'town'); await wait(300);
  const sx = await ev(() => { const r = [...document.querySelectorAll('#screen .scrollx')].sort((a, b) => (b.scrollWidth - b.clientWidth) - (a.scrollWidth - a.clientWidth))[0]; if (!r || r.scrollWidth - r.clientWidth < 150) return null; r.scrollLeft = 150; window.__sx = r.scrollLeft; window.__cd = ST.APP.calm.draws; ST.T.pins = [ST.T.E.filter((e) => e.m >= 3 && ST.visible(e, ST.APP.now())).pop().i]; return window.__sx; });
  if (sx != null) { await wait(6000); ok(await ev(() => { const r = [...document.querySelectorAll('#screen .scrollx')].find((e) => e.scrollLeft > 0); return ST.APP.calm.draws > window.__cd && [...document.querySelectorAll('#screen > *')].some((c) => /^Pinned/i.test(c.innerText)) && r && Math.abs(r.scrollLeft - window.__sx) < 2; }), 'a calm redraw keeps a row of chips scrolled where it was'); }
  else ok(false, 'no sideways row of chips on the Town screen to scroll');
  await ev(() => { ST.APP.S.speed = 1; ST.T.follow = window.__fol; delete ST.T.pins; }); await act('wheel', 'town');

  // A failed save is reported.
  await ev(() => { Native.fail = true; }); await away(1000);
  ok(/couldn’t be saved/.test(await toast()) && await ev(() => ST.APP.S.saveFail === true), 'a failed save says so');
  await ev(() => { Native.fail = false; }); await away(1000);
  ok(await ev(() => !ST.APP.S.saveFail), 'and the warning clears once saving works again');

  // At the fast speeds only the date shows.
  await ev(() => { ST.APP.S.speed = 43200; }); await act('wheel', 'town'); await wait(1500);
  ok(!/am|pm/.test(await ev(() => document.querySelector('#clock').textContent)), 'a month a minute shows only the date');
  await ev(() => { ST.APP.S.speed = 1; }); await act('wheel', 'town');

  // The town on your clock: at real time it keeps step with the phone, moving on when it is behind
  // and waiting when the clocks go back an hour.
  await ev(() => { const A = ST.APP; A.S.speed = 1; A.S.paused = false; A.S.sync = true; A.S.clk = 0; ST.T.min = (A.phoneMin() - 30 + 1440) % 1440; });
  await wait(2500);
  ok(await ev(() => Math.abs(ST.APP.clockGap()) <= 1), 'at real time the town catches up with the phone’s clock');
  await ev(() => { ST.T.min = (ST.APP.phoneMin() + 60) % 1440; window.__m = ST.T.min; window.__dd = ST.T.day; });
  await wait(2500);
  ok(await ev(() => ST.T.day === window.__dd && Math.abs(ST.T.min - window.__m) < 0.5), 'clocks gone back an hour: the town waits');
  await ev(() => { ST.APP.S.clk = 0; ST.T.min = (ST.APP.phoneMin() + 1440 - 1) % 1440; });

  // Keep the screen on.
  await act('awakeset');
  ok(await ev(() => Native.awake === 'true' && ST.APP.S.awake === true), 'Keep the screen on asks the phone to stay awake');
  await act('awakeset');
  ok(await ev(() => Native.awake === 'false'), 'and turning it off lets the phone sleep');

  // Alerts: leaving plans them (each says what a tap opens), the morning paper and the widget's moments.
  // Quiet hours off and half the town followed, so whatever the town, at least one alert is about a single event (overnight ones are grouped).
  await ev(() => { ST.APP.S.alerts = true; ST.APP.S.paper = 7; ST.APP.S.away = 30; ST.APP.S.aoff = null; Native.wc = '1'; window.__quiet = ST.APP.S.quiet; ST.APP.S.quiet = [-1, -1]; ST.T.follow = ST.T.live.slice(0, Math.max(30, ST.T.live.length >> 1)); });
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
  const pl = await ev(() => { const l = JSON.parse(Native.planned), w = JSON.parse(Native.wid), t = Date.now(); return { papers: l.filter((a) => a.ch === 'paper').length, opens: l.every((a) => a.open && a.at > t - 5000), ev: l.find((a) => /^e:/.test(a.open)), wname: w.name === ST.T.name, frames: w.frames.length }; });
  await ev(() => { ST.APP.S.quiet = window.__quiet; });
  ok(pl.papers === 3 && pl.opens && pl.wname && pl.frames > 1, 'leaving plans alerts with what they open, three morning papers and the widget (' + pl.frames + ' moments)');
  // Tapping an alert, once its time has come, opens that story: the town caught up to it really has it.
  if (pl.ev) {
    await ev((a) => { Native.open = a.open; ST.APP.S.lastReal -= a.at - Date.now() + 120000; window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }, pl.ev);
    await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
    ok(await ev((a) => ST.APP.V.screen === 'event' && ST.APP.V.arg === +a.open.split(':')[1] && ST.T.ei[ST.APP.V.arg].d === +a.open.split(':')[2], pl.ev), 'tapping an alert opens the story it was about');
  } else { ok(false, 'leaving planned an alert about an event'); await ev(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }); }
  ok(await ev(() => JSON.parse(Native.planned).filter((a) => a.ch === 'paper').every((a) => /^paper:\d+$/.test(a.open))), 'each morning paper says which town days it covers');
  const pr = await ev(() => [0, 1, 20, null].map((back) => { Native.open = back == null ? 'paper' : 'paper:' + (ST.T.day - back); ST.APP.opened(); return ST.APP.V.screen === 'paper' && ST.APP.V.pr; }).join(','));
  ok(pr === 'day,week,year,week', 'the morning paper opens the Paper on a range that holds what it listed (' + pr + ')');
  // A What if? from another town day is put away when the screen is opened again.
  await ev(() => { ST.APP.V.wi = { ch: { k: 'luck' }, busy: false, key: 'old:1:x', res: null }; });
  await act('go', 'whatif');
  ok(await ev(() => ST.APP.V.wi === null && ST.APP.V.screen === 'whatif'), 'What if? forgets a comparison from an earlier day');
  await ev(() => { ST.APP.S.away = 1; ST.APP.V.away = null; });
  await act('go', 'notify'); await act('aoff', 'crime'); await act('planpeek');
  ok(await ev(() => ST.APP.S.aoff.crime === 1 && /If you left now/i.test(document.querySelector('#screen').innerText)), 'the Alerts screen switches kinds of alert off and says what would come');
  await act('aoff', 'crime'); await act('paperat', 'off');
  await ev(() => { Native.wc = '0'; ST.APP.S.alerts = false; });
  // With no widget on the home screen yet, leaving still keeps the widget's data, so one added later shows the town.
  await ev(() => { ST.APP.S.paper = null; Native.wid = null; window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
  ok(await ev(() => { const w = JSON.parse(Native.wid || '{}'); return w.name === ST.T.name && w.frames && w.frames.length >= 1 && !!w.frames[0].date; }), 'leaving keeps the widget’s data even before a widget is added');
  await ev(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  await act('wheel', 'town');

  // The almanac and What if? look ahead on a copy: the town itself is untouched.
  await ev(() => { ST.T.follow = ST.T.live.slice(0, 30); });
  await ev(() => { ST.APP.S.paused = true; });
  const packed0 = await ev(() => { const a = JSON.parse(ST.pack()); delete a.app; return JSON.stringify(a); });
  await act('wheel', 'people'); await act('wheel', 'town'); await wait(300);
  ok(/almanac/i.test(await ev(() => document.querySelector('#screen').innerText)), 'the Town screen shows the almanac for people you follow');
  await act('go', 'whatif'); await act('whatif2', 'luck');
  await pg.waitForFunction(() => ST.APP.V.wi && !ST.APP.V.wi.busy, null, { timeout: 60000 });
  ok(await ev(() => !!ST.APP.V.wi.res && /As it will be/.test(document.querySelector('#screen').innerText)), 'What if? shows two versions of the next year');
  ok(await ev((n) => { const a = JSON.parse(ST.pack()); delete a.app; return JSON.stringify(a) === n; }, packed0), 'and the town itself is unchanged');
  await ev(() => { ST.APP.S.paused = false; });
  await act('wheel', 'town');

  // The map's slider shows earlier today.
  await ev(() => { ST.APP.S.paused = true; ST.T.min = 15 * 60; });
  await act('wheel', 'map');
  await ev(() => { const s = document.querySelector('#scrub'); s.value = 8; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(await ev(() => /8:00 am/.test(document.querySelector('#clock').textContent) && !!document.querySelector('[data-act="scrubnow"]')), 'the map slider shows the map at 8 am');
  // A building's sheet on the scrubbed map: who was there at that hour, and no Listen in (that is only for now).
  const homeAt8 = await ev(() => { const n = { day: ST.T.day, hour: 8, min: 0 }, snap = ST.snapshot(n); const l = ST.T.L.find((x) => (snap.at[x.i] || []).length >= 2); return l ? l.i : -1; });
  if (homeAt8 >= 0) {
    await act('place', String(homeAt8));
    ok(await ev(() => { const t = document.querySelector('#sheet').innerText; return /Here at 8:00 am/i.test(t) && !/Here now/i.test(t) && !document.querySelector('#sheet [data-act="listenpl"]'); }), 'the scrubbed map’s place sheet says who was there at 8 am, with no Listen in');
    await act('closesheet');
  }
  await act('scrubnow');
  ok(await ev(() => /3:00 pm/.test(document.querySelector('#clock').textContent)), 'and Now goes back to the present');
  await ev(() => { ST.APP.S.paused = false; });

  // Time-lapse runs the town on while the screen is open, and stops when you leave it.
  await act('go', 'lapse'); const ld = await ev(() => ST.T.day);
  await act('lapsepace', '91'); await act('lapsego'); await wait(3000);
  ok(await ev((d) => ST.APP.lapse.on && ST.T.day > d + 30 && document.querySelector('#lyear').textContent == ST.ymd(ST.T.day).y, ld), 'the time-lapse moves the years along');
  await act('back'); await wait(300);
  const ld2 = await ev(() => ST.T.day); await wait(1500);
  ok(await ev((d) => !ST.APP.lapse.on && ST.T.day <= d + 1, ld2), 'and stops when you leave it');

  // Skip ahead a year: the town runs on, then the archive opens.
  const sd = await ev(() => ST.T.day);
  await act('skip2', '1');
  await pg.waitForFunction(() => !ST.APP.V.busy && ST.APP.V.screen === 'paper', null, { timeout: 120000 });
  ok(await ev((d) => ST.T.day >= d + 365 && ST.APP.V.pr === 'all' && ST.APP.V.away && JSON.parse(Native.files.town).day === ST.T.day && /Here is the archive/.test(document.querySelector('#toast').textContent), sd), 'Skip a year runs the town on a year, saves it and opens the archive, with its toast');
  // Skip to the next big thing for someone you follow, and Stop here.
  await act('nextbig');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 120000 });
  ok(await ev(() => ST.APP.V.screen === 'event' || /Nothing big/.test(document.querySelector('#toast').textContent)), 'Skip to the next big thing stops at it');
  const sd2 = await ev(() => ST.T.day);
  await ev(() => { ST.T.follow = []; }); await act('skip2', '10'); await wait(400); await act('stopskip');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  ok(await ev((d) => ST.T.day < d + 3000 && ST.APP.V.screen === 'paper', sd2), 'Stop here ends a skip early');
  await act('wheel', 'town'); await ev(() => { ST.APP.V.away = null; });

  // A day that goes wrong while watching: back to the last save, time paused, no freeze.
  await ev(() => { ST.APP.V.away = null; window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); window.__saved = JSON.parse(Native.files.town).day; window.__step = ST.stepDay; ST.stepDay = () => { ST.T.E.push({ bad: 1 }); throw new Error('test fault'); }; ST.T.min = 1439.95; });
  await wait(6000);
  ok(await ev(() => /went wrong/.test(document.querySelector('#toast').textContent) && ST.APP.S.paused && !ST.APP.V.busy && ST.APP.V.screen === 'town' && ST.T.day === window.__saved && !ST.T.E.some((e) => e.bad)), 'a bad day while watching: last save back, time paused');
  ok(await ev(() => !!document.querySelector('#sheet [data-act="bugshare"]') && ST.APP.S.err && ST.APP.lastErr().msg === 'test fault' && ST.APP.lastErr().crash === 1), 'and it offers to share the details of the problem');
  await act('bugshare');
  ok(await ev(() => /Small Town bug report/.test(Native.shared) && /test fault/.test(Native.shared) && /seed \d+/.test(Native.shared) && /Build /.test(Native.shared)), 'the bug report holds the build, the town and the problem');
  await ev(() => { ST.APP.S.paused = true; }); await act('errgo');
  ok(await ev(() => !ST.APP.S.paused), 'Start time again lets time run');
  // ...and during a long catch-up, where it used to freeze at every launch.
  await ev(() => { let n = 0; ST.stepDay = () => { if (++n === 300) throw new Error('test fault'); window.__step(); }; ST.APP.S.paused = false; });
  await away(400 * 86400000);
  ok(await ev(() => ST.APP.V.busy && ST.APP.V.screen === 'founding'), 'a long absence shows the catching-up screen');
  ok(await ev(() => ST.back() === 'true' && ST.APP.V.screen === 'founding'), 'Back does nothing while catching up');
  ok(await ev(() => document.querySelector('.eye').textContent.indexOf('Founding') < 0), 'catching up is not called "Founding"');
  await pg.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 });
  ok(await ev(() => ST.APP.S.paused && ST.APP.V.screen === 'town'), 'a bad day while catching up: no freeze, time paused');
  await ev(() => { ST.stepDay = window.__step; ST.APP.S.paused = false; });

  // Rewind uses the kept copy, so it is exactly the first day.
  const firstDay = await ev(() => JSON.parse(Native.files.first).day);
  await ev(() => { for (let i = 0; i < 30; i++) ST.stepDay(); ST.APP.lapse.cur = { i: 5, d: ST.T.day, m: 4, text: 'Old news' }; ST.APP.lapse.past = [ST.APP.lapse.cur]; });
  const keptF = await ev(() => { const n = JSON.parse(Native.files.first).P.length, f = ST.T.live.filter((id) => id < n).slice(0, 3); ST.T.follow = f.concat(ST.T.live.filter((id) => id >= n).slice(0, 1)); ST.T.notes = {}; ST.T.notes[f[0]] = { t: 'kept', d: ST.T.day }; return f; });
  // Roger's recent lines (S1.3-B, Y78) are kept by town day: Rewind forgets them.
  await ev(() => { ST.APP.S.said.push('zzzz:' + ST.T.day.toString(36)); });
  // S1.5-A (D112): kept close-ups, one for the first day and one for today; Rewind keeps the first and drops the later one.
  const zk0 = await ev((d) => { const a = ST.Z.keep('test:first', d, () => [ST.T.live.length]), b = ST.Z.keep('test:late', ST.T.day, () => [ST.T.day]); ST.APP.saveTown(); return { a: a, n: ST.ZK.count(), stored: (localStorage.getItem('smalltown.zk') || '').indexOf('test:late') >= 0, inTown: /"zk"|test:late/.test(Native.files.town) }; }, firstDay);
  ok(zk0.n >= 2 && zk0.stored && !zk0.inTown, 'kept close-ups are stored in the browser storage, on the phone too, never in the town (' + JSON.stringify(zk0) + ')');
  await act('reset2', 'rewind');
  await pg.waitForFunction(() => ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(await ev((d) => ST.T.day === d, firstDay), 'Rewind goes back to the first day');
  ok(await ev(([d, a]) => { const x = ST.ZK.d[ST.ZK.key].items; return !x.some((i) => i[0] === 'test:late') && JSON.stringify(ST.Z.keep('test:first', d, () => [-1])) === JSON.stringify(a); }, [firstDay, zk0.a]), 'Rewind drops the kept close-ups after the day it goes back to, and keeps the first day\'s');
  ok(await ev(() => Array.isArray(ST.APP.S.said) && !ST.APP.S.said.some((x) => /^zzzz:/.test(x)) && ST.APP.S.saidK === ST.APP.firstKey() && ST.APP.S.said.length <= ST.W.SAIDMAX), 'and Roger’s recent lines start again');
  ok(await ev((f) => JSON.stringify(ST.T.follow) === JSON.stringify(f) && ST.T.notes[f[0]].t === 'kept', keptF), 'and keeps the people you follow and your notes, for people who were there');
  ok(await ev(() => !ST.APP.lapse.cur && !ST.APP.lapse.past.length && !ST.APP.lapse.q.length), 'and the time-lapse forgets the old town’s headlines');
  const same = await ev(() => { const a = JSON.parse(ST.pack()), b = JSON.parse(Native.files.first); delete a.app; delete a.min; delete b.min; delete a.heard; delete a.follow; delete b.follow; delete a.notes; return JSON.stringify(a) === JSON.stringify(b); });
  ok(same, 'and the town is exactly the kept copy');

  // The lighter save: people long dead drop what only the living use, and the town opened from it is the same town.
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; });
  { const r = await ev(() => { const a = JSON.parse(Native.files.town), b = JSON.parse(ST.packLight()); delete a.app; delete b.app; return { same: JSON.stringify(a) === JSON.stringify(b) && Native.files.town.length < ST.pack().length, diff: Object.keys(b).concat(Object.keys(a)).filter((k, i, l) => l.indexOf(k) === i && JSON.stringify(a[k]) !== JSON.stringify(b[k])).slice(0, 6).join(', ') }; });
    ok(r.same, 'the app saves the lighter save' + (r.same ? '' : ' (differs in: ' + r.diff + ')')); }
  // The town health check: the self-check, the save, and Rewind on this build. The town is untouched.
  await ev(() => { ST.APP.S.paused = true; window.__pack = window.__strip(); });
  await act('go', 'health'); ok(/Town health check/.test(await screenText()), 'the health check opens');
  await act('hcgo');
  await pg.waitForFunction(() => ST.APP.V.hc && !ST.APP.V.hc.busy, null, { timeout: 240000 });
  const hc = await ev(() => ST.APP.V.hc.rows);
  ok(hc.length === 4 && hc.every((r) => r[0] === true), 'it finds a healthy town, a save that opens the same, the kept first day, and Rewind giving the very same town (' + hc.map((r) => r[1]).join('; ') + (hc[0][0] === true ? '' : ': ' + hc[0].slice(2).join(' ') + await ev(() => ' (seed ' + ST.T.seed + ', start ' + (ST.T.start - ST.T.off) + ', day ' + (ST.T.day - ST.T.off) + '; ' + JSON.stringify(ST.audit(ST.T)).slice(0, 600) + ')')) + ')');
  ok(/All is well/.test(await screenText()) && await ev(() => window.__strip() === window.__pack), 'it says so, and the town is unchanged');
  // S0.6: the first row sums up the laws of the town, listed under it; a group opens its laws; the bug report counts them.
  ok(/^Everyone and everything adds up$/.test(hc[0][1]) && /^All \d+ laws of the town hold/.test(hc[0][2]) && await ev(() => !!document.querySelector('#screen [data-act="lawg"][data-arg="b"]')), 'the first row sums up the laws of the town, with a row for each group (' + hc[0][1] + ')');
  await act('lawg', 'b'); ok(/Nobody 19 or older is still a schoolchild/.test(await screenText()), 'tapping Bodies shows its laws');
  await act('lawg', 'b'); ok(!/Nobody lives past 110/.test(await screenText()), 'and tapping it again folds them');
  ok(await ev(() => /\nLaws: \d+ hold, 0 broken, \d+ checked on the computer, \d+ not for this town, \d+ for a later build/.test(ST.APP.report())), 'the bug report counts the laws');
  // Repairs count once per town: the same unsaved copy opened again (a new town object, same seed and start) adds none.
  ok(await ev(() => {
    const TL = ST.APP.TOOLS, st = TL.store, r0 = st.get('repairs'), s0 = st.get('repairSeen'), real = ST.T; st.del('repairs'); st.del('repairSeen');
    try { ST.T = { seed: 1, start: 2 }; ST.noteRepair('nickname'); ST.noteRepair('nickname'); ST.T = { seed: 1, start: 2 }; ST.noteRepair('nickname'); return TL.repairs().nickname[0] === 2; } finally { ST.T = real; if (r0) st.put('repairs', r0); else st.del('repairs'); if (s0) st.put('repairSeen', s0); else st.del('repairSeen'); }
  }), 'repairs count once per town, not each time an unsaved copy opens');
  await act('back'); await ev(() => { ST.APP.S.paused = false; });
  // What's new: a card on the Town screen until it is read.
  const newsCard = () => ev(() => !!document.querySelector('#screen [data-act="newsok"]'));
  await ev(() => { ST.APP.S.news = null; }); await act('wheel', 'people'); await act('wheel', 'town');
  ok(await newsCard(), 'What’s new shows on the Town screen after an update');
  await act('newsok'); ok(!(await newsCard()) && await ev(() => ST.APP.S.news === ST.NEWS.id), 'and Got it puts it away for good');

  // A town without a copy gets one built in the background, identical to the one made at founding.
  const kept = await ev(() => Native.files.first);
  await ev(() => { delete Native.files.first; ST.APP.S.first = null; ST.APP.S.noFirst = null; ST.APP.prepareFirst(); });
  await pg.waitForFunction(() => !!ST.APP.S.first, null, { timeout: 240000 });
  ok(await ev((k) => Native.files.first === k, kept), 'a copy built again from the seed matches the original exactly');
  // A town whose people don't match (founded by an older version) is marked as not rewindable.
  await ev(() => { delete Native.files.first; ST.APP.S.first = null; ST.T.P[3].fn = 'Zebulon'; ST.APP.prepareFirst(); });
  await pg.waitForFunction(() => !!ST.APP.S.noFirst, null, { timeout: 240000 });
  await act('reset');
  ok(/Not possible for this town/.test(await ev(() => document.querySelector('#sheet').innerText)), 'an older town: Rewind explains it can’t');
  await act('closesheet');
  // A town from builds 1 and 2 (no day offset) can't be rewound, and Rewind doesn't quietly found a different town.
  const t0 = await ev(() => { ST.APP.S.noFirst = null; ST.T.off = undefined; return ST.T.seed; });
  await act('reset');
  ok(/Not possible for this town/.test(await ev(() => document.querySelector('#sheet').innerText)), 'a town from builds 1 and 2: Rewind explains it can’t');
  await act('closesheet'); await act('reset2', 'rewind'); await wait(500);
  ok(await ev((s) => ST.T.seed === s && !ST.APP.V.busy, t0), 'and Rewind leaves it alone');
  await ev(() => { ST.T.off = 100000; });

  // "A different town" keeps the old one until the new one is founded.
  const name = await ev(() => ST.T.name);
  await act('newtown2');
  ok(await ev(() => ST.APP.V.screen === 'welcome' && !!Native.files.town), 'A different town: the old save is still there');
  await act('keepold');
  await wait(800);
  ok(await ev((n) => ST.APP.V.screen === 'town' && ST.T && ST.T.name === n, name), 'and "Go back to" brings it back');

  // Stage 5: keeping towns safe.
  // A light save writes ties short (ST.packLight, rd): read them back to compare with ST.pack.
  const strip = (j) => { const o = JSON.parse(j); delete o.app; delete o.min; delete o.heard; { let d = 0, i = 0; o.E = (o.E || []).map((r) => { const a = Array.isArray(r), v = a ? [i + r[2], d + r[1], r[3], r[0], r[4], r[5], r[6], r[7], r[8], r[9]] : [r.i, r.d, r.h, r.k, r.m, r.keep, r.p, r.w, r.x, r.c, r.fo]; i = v[0]; d = v[1]; while (v.length && v[v.length - 1] == null) v.pop(); return v; }); } if (o.rd != null) { o.P.forEach((p) => { for (const k in p.r || {}) { const x = p.r[k]; x[2] = o.rd - x[2]; x[3] = o.rd - x[3]; if (x.length === 4) x.push(0); } }); delete o.rd; (o.L || []).forEach((l) => { if (l.db && typeof l.db.m === 'string') l.db.m = l.db.m ? l.db.m.split(';').map((r) => { const kv = r.split(':'); return [+kv[0]].concat(kv[1].split(',').map((n) => parseInt(n, 36))); }) : []; }); } return JSON.stringify(o); }; // (the light save writes the record as rows, and ties and a book's months short)
  const keptNow = () => ev(() => JSON.parse(JSON.stringify(ST.APP.kept())));
  let k = await keptNow();
  ok(await ev(() => { const k = ST.APP.kept(); return k.pts.length >= 3 && k.pts.length <= 6 && k.pts.every((e) => !!Native.keep[e.id]) && k.pts.some((e) => e.why === 'Before Rewind') && k.pts.some((e) => /^Before skipping/.test(e.why)); }), 'restore points are kept before Rewind and skipping ahead, six at most');
  ok(await ev(() => Object.keys(Native.keep).every((n) => n === 'index' || /^first-/.test(n) || ST.APP.kept().pts.some((e) => e.id === n))), 'nothing else is left lying around');
  await act('go', 'towns'); ok(/Restore points/i.test(await screenText()) && /as it was on/.test(await screenText()) && /Town code/i.test(await screenText()), 'Your towns lists the restore points and the town code');
  // Going back to a restore point gives exactly that town, and keeps the one you had as a restore point too.
  const rp = k.pts.filter((e) => e.why === 'Before Rewind').pop(), dayNow = await ev(() => ST.T.day);
  await act('ptgo', rp.id); ok(/Go back to/.test(await ev(() => document.querySelector('#sheet').innerText)), 'tapping a restore point asks first');
  await act('ptgo2', rp.id); await wait(300);
  ok(await ev((e) => ST.T.day === e.day && ST.APP.V.screen === 'town', rp), 'Go back opens the town as it was then');
  ok(strip(await ev(() => ST.pack())) === strip(await ev((id) => Native.keep[id], rp.id)), 'and it is exactly the kept copy');
  k = await keptNow(); ok(k.pts[0].day === dayNow && k.pts.length >= 2, 'the town you had is a restore point now');
  ok(strip(await ev(() => Native.files.town)) === strip(await ev(() => ST.pack())), 'and the town you went back to is saved');
  // A town code founds the very same town; the town you had waits in Your towns.
  const code = await ev(() => ST.APP.townCode(ST.T)), orig = await ev(() => ({ name: ST.T.name, day: ST.T.day, seed: ST.T.seed })), firstCopy = await ev(() => Native.files.first);
  ok(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(code || ''), 'the town has a code (' + code + ')');
  await act('go', 'code'); await pg.fill('#tcode', 'ABCD-EFGH-JKMN'); await act('codego');
  ok(/isn’t right/.test(await toast()) && await ev(() => ST.APP.V.screen === 'code'), 'a mistyped code is caught');
  await pg.fill('#tcode', code.toLowerCase().replace(/-/g, ' ')); await pg.fill('#tname', orig.name); await act('codego');
  ok(await ev(() => ST.APP.V.busy && !!ST.APP.S.keptId && ST.APP.kept().towns.some((e) => e.id === ST.APP.S.keptId)), 'founding from a code remembers which kept town is the one still in the main save');
  await pg.waitForFunction(() => ST.APP.V.screen === 'hello' && !ST.APP.V.busy, null, { timeout: 180000 });
  ok(strip(await ev(() => ST.pack())) === strip(firstCopy), 'a town founded from the code is exactly the same town on its first day, and ends on the hello card');
  await ev(() => { const d = ST.APP.S.decks[ST.APP.firstKey()]; d.at = 7; d.atId = null; d.met = 8; }); await act('meetskip');
  k = await keptNow(); ok(k.towns.length === 1 && k.towns[0].day === orig.day, 'and the town you had is kept in Your towns');
  // Switching back: the kept town comes back as it was, and the other one is kept in its place.
  const codeDay = await ev(() => ST.T.day);
  await act('towngo2', k.towns[0].id); await wait(300);
  ok(await ev((o) => ST.T.day === o.day && ST.T.seed === o.seed && ST.APP.V.screen === 'town', orig), 'Switch brings the kept town back as it was');
  ok(await ev(() => (ST.APP.S.decks[ST.APP.firstKey()] || {}).at === 7), 'and its place in Meet the town is kept');
  k = await keptNow(); ok(k.towns.length === 1 && k.towns[0].day === codeDay, 'and the other town waits in its place');
  ok(await ev(() => ST.APP.S.first === ST.T.seed + ':' + ST.T.start), 'it can still be rewound from its kept first day');
  // Keep this town and start another: the welcome screen, and Go back.
  await act('keepnew2'); ok(await ev(() => ST.APP.V.screen === 'welcome' && !ST.T && ST.APP.kept().towns.length === 2), 'Keep this town and start another opens the welcome screen');
  await act('keepold'); await wait(500); ok(await ev((o) => ST.T && ST.T.day === o.day && ST.APP.kept().towns.length === 1, orig), 'and Go back takes it out of Your towns again');
  // A town to a file and back.
  await act('filesave'); await wait(100);
  ok(await ev(() => !!Native.files.out && /\.json$/.test(Native.outName) && /Saved/.test(document.querySelector('#toast').textContent)), 'Save the town to a file');
  await ev(() => { for (let i = 0; i < 20; i++) ST.stepDay(); });
  await act('fileopen'); await wait(200);
  ok(/Open /.test(await ev(() => document.querySelector('#sheet').innerText)), 'opening a file says which town is in it first');
  await act('fileopen2'); await wait(300);
  ok(await ev((o) => ST.T.day === o.day && ST.APP.kept().towns.length === 2, orig) && strip(await ev(() => ST.pack())) === strip(await ev(() => Native.files.out)), 'and Open it gives exactly the saved town, keeping the other');
  const t1 = await ev(() => { window.__T = ST.T; return ST.T.day; });
  await ev(() => ST.APP.fileInText('{"x": 1}')); ok(/isn’t a Small Town file/.test(await toast()) && await ev(() => ST.T === window.__T), 'a file that isn’t a town is turned away');
  await ev(() => ST.APP.fileInText('{"P": [1], "E": [], "seed": 4, "day": 5, "name": "Bad"}')); await act('fileopen2'); await wait(200);
  ok(await ev(() => ST.T === window.__T && ST.APP.kept().towns.length === 2) && /couldn’t be opened/.test(await toast()), 'a town file that won’t open leaves everything as it was');
  // Delete a kept town.
  k = await keptNow(); await act('towndel2', k.towns[0].id);
  ok(await ev((id) => ST.APP.kept().towns.length === 1 && !Native.keep[id], k.towns[0].id), 'Delete removes a kept town for good');
  ok(await ev((d) => ST.T.day === d, t1), 'and the town being played is untouched');
  // Switching to a kept town and back keeps both towns' place in Meet the town.
  { const keyA = await ev(() => ST.APP.firstKey());
    await act('meet', 'all'); await act('deckjump', 3); await act('deck', 'next'); await act('deck', 'done'); await act('closesheet'); const prA = await ev(() => JSON.stringify(ST.APP.S.decks[ST.APP.firstKey()]));
    const other = await ev(() => { const o = JSON.parse(ST.pack()); o.seed = o.seed + 1; o.name = 'Other Creek'; return JSON.stringify(o); });
    await ev(() => { ST.APP.S.said.push('yyyy:' + ST.T.day.toString(36)); });
    await ev((j) => ST.APP.fileInText(j), other); await act('fileopen2'); await wait(300);
    const keyB = await ev(() => ST.APP.firstKey());
    ok(keyB !== keyA && await ev(() => ST.T.name === 'Other Creek'), 'a second town is open, with its own key');
    ok(await ev(() => !ST.APP.S.said.some((x) => /^yyyy:/.test(x)) && ST.APP.S.saidK === ST.APP.firstKey()), 'another town: Roger’s recent lines from the last one are forgotten');
    await act('meet', 'all'); await act('deck', 'next'); await act('deck', 'next'); await act('deck', 'done'); await act('closesheet'); const prB = await ev(() => JSON.stringify(ST.APP.S.decks[ST.APP.firstKey()]));
    const idA = await ev((k) => (ST.APP.kept().towns.find((e) => e.k === k) || {}).id, keyA);
    await act('towngo2', idA); await wait(300);
    ok(await ev((k) => ST.APP.firstKey() === k, keyA) && await ev(([a, b]) => JSON.stringify(ST.APP.S.decks[a[0]]) === a[1] && JSON.stringify(ST.APP.S.decks[b[0]]) === b[1], [[keyA, prA], [keyB, prB]]), 'switching to a kept town and back keeps both towns’ place in Meet the town');
    await act('meet', 'all'); await wait(100);
    ok(await ev((p) => ST.APP.V.deck.idx === JSON.parse(p).at, prA), 'and the deck opens where it was left in that town');
    await act('deck', 'done'); await act('closesheet');
    const idB = await ev((k) => (ST.APP.kept().towns.find((e) => e.k === k) || {}).id, keyB); await act('towndel2', idB); }

  // Review fixes. Going back to the oldest restore point when the list is full keeps it listed.
  await ev(() => { for (let i = 0; i < 6; i++) { ST.stepDay(); ST.APP.point('Test ' + i); } });
  const oldest = await ev(() => { const k = ST.APP.kept(); return k.pts.length === 6 ? k.pts[5] : null; });
  ok(!!oldest, 'six restore points');
  await act('ptgo2', oldest.id); await wait(300);
  ok(await ev((e) => ST.T.day === e.day && ST.APP.kept().pts.length === 6 && ST.APP.kept().pts.some((x) => x.id === e.id) && !!Native.keep[e.id], oldest), 'going back to the oldest restore point keeps it listed');
  // With no room for a restore point, a reset or a different town asks first.
  const t2 = await ev(() => { window.__T = ST.T; return ST.T.day; });
  await ev(() => { ST.stepDay(); Native.fail = true; }); await act('reset2', 'fresh');
  ok(/No room for a restore point/.test(await ev(() => document.querySelector('#sheet').innerText)) && await ev(() => ST.T === window.__T && !ST.APP.V.busy), 'no room for a restore point: Reset asks before going on');
  await act('closesheet'); await act('newtown2');
  ok(/Go ahead anyway/.test(await ev(() => document.querySelector('#sheet').innerText)) && await ev(() => ST.T === window.__T), 'and so does A different town');
  await act('noroom'); ok(await ev(() => ST.APP.V.screen === 'welcome' && !ST.T), 'Go ahead anyway goes on');
  await ev(() => { Native.fail = false; }); await act('keepold'); await wait(500);
  ok(await ev(() => !!ST.T && ST.APP.V.screen === 'town'), 'and Go back still brings a town back');
  // With no room, going back to a restore point asks first too, and a health check of the old town is let go.
  { const pt = await ev(() => ST.APP.kept().pts[1]); await ev(() => { window.__T = ST.T; ST.stepDay(); Native.fail = true; ST.APP.V.hc = { key: 'x', T: ST.T, busy: true, rows: [[true, 'old']] }; });
    await act('ptgo2', pt.id);
    ok(/No room for a restore point/.test(await ev(() => document.querySelector('#sheet').innerText)) && await ev(() => ST.T === window.__T), 'no room: going back to a restore point asks before replacing the town');
    await ev(() => { Native.fail = false; }); await act('noroom'); await wait(300);
    ok(await ev((e) => ST.T.day === e.day && ST.APP.V.hc === null && !/Health check/.test(ST.APP.report()), pt), 'Go ahead anyway goes back, and the old town’s health check is dropped'); }
  // A list of kept things that couldn't be written: nothing kept is lost, and the new copy isn't left behind.
  { const before = await ev(() => { window.__kp = Native.keepPut; Native.keepPut = function (n, j) { return n === 'index' ? 'fail' : window.__kp.call(this, n, j); }; return JSON.stringify({ k: Object.keys(Native.keep).sort(), i: Native.keep.index }); });
    const r = await ev(() => { for (let i = 0; i < 10; i++) ST.stepDay(); return ST.APP.point('Index test'); });
    const after = await ev(() => { Native.keepPut = window.__kp; return JSON.stringify({ k: Object.keys(Native.keep).sort(), i: Native.keep.index }); });
    ok(r === false && after === before && await ev(() => !ST.APP.kept().pts.some((e) => e.why === 'Index test')), 'a list that can’t be written: the restore point is undone and nothing else changes');
    // The list itself lost (a failed write makes the app read it again from the phone): nothing kept is swept away.
    const n0 = await ev(() => { window.__ix = Native.keep.index; Native.keepPut = function (n, j) { return n === 'index' ? 'fail' : window.__kp.call(this, n, j); }; ST.stepDay(); ST.APP.point('y'); Native.keepPut = window.__kp; delete Native.keep.index; ST.stepDay(); ST.APP.point('After a lost list'); return Object.keys(window.__kp ? Native.keep : {}).length; });
    ok(await ev(() => JSON.parse(Native.keep.index).orph === 1 && JSON.parse(window.__ix).pts.concat(JSON.parse(window.__ix).towns).every((e) => !!Native.keep[e.id])), 'a lost list: everything kept stays on the phone (' + n0 + ' files)');
    // Put the real list back for the checks below (a failed write makes the app read it again).
    await ev(() => { Native.keepPut = function (n, j) { return n === 'index' ? 'fail' : window.__kp.call(this, n, j); }; ST.stepDay(); ST.APP.point('x'); Native.keepPut = window.__kp; Native.keep.index = window.__ix; }); }
  // Dates of restore points and kept towns on the welcome screen, with no town open, are the town's own dates.
  const want = await ev(() => ST.APP.kept().pts.map((e) => e.name + ' as it was on ' + ST.dateStr(e.day)));
  await act('keepnew2'); await act('go', 'towns'); const seen = await screenText();
  ok(want.length > 0 && want.every((w) => seen.indexOf(w) >= 0), 'with no town open, restore points show the right dates (' + want[0] + ')');
  // Closing the app on the welcome screen after Keep this town and start another: the town opens again, once.
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; });
  { const st = await ev(() => JSON.stringify({ files: Native.files, keep: Native.keep, s: localStorage.getItem('smalltown.settings') })), o = JSON.parse(st);
    const p5 = await br.newPage(); p5.on('pageerror', (e) => errors.push(String(e)));
    await p5.addInitScript({ content: PHONE + ';Native.files = ' + JSON.stringify(o.files) + '; Native.keep = ' + JSON.stringify(o.keep) + '; localStorage.setItem("smalltown.settings", ' + JSON.stringify(o.s) + ');' });
    await p5.goto('http://127.0.0.1:' + PORT + '/index.html'); await p5.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 60000 });
    ok(await p5.evaluate(() => !ST.APP.kept().towns.some((e) => e.k === ST.T.seed + ':' + ST.T.start && e.day === ST.T.day) && !ST.APP.S.keptId), 'closed on the welcome screen after keeping it: the town opens again and isn’t also in Kept towns');
    // Roger's recent lines (Y78) are saved with the settings, never in the town file.
    { const said = (JSON.parse(o.s).said || []).slice(-5), back = await p5.evaluate(() => ST.APP.S.said.slice());
      ok(said.length > 0 && said.every((x) => back.indexOf(x) >= 0) && String(o.files.town).indexOf('"said"') < 0 && back.length <= 300, 'Roger’s recent lines are saved and opened again with the settings, and are not in the town file (' + said.length + ' kept)'); }
    await p5.close(); }
  await act('keepold'); await wait(500);

  // A save that won't open: the backup is tried.
  await ev(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__hidden = false; });
  const files = await ev(() => JSON.stringify(Native.files));
  const p3 = await br.newPage(); p3.on('pageerror', (e) => errors.push(String(e)));
  await p3.addInitScript({ content: PHONE + ';Native.files = ' + files + '; Native.files.town = "{\\"P\\": 5, \\"bad\\": 1, \\"x\\": \\"' + 'y'.repeat(120) + '\\"}";' });
  await p3.goto('http://127.0.0.1:' + PORT + '/index.html'); await p3.waitForTimeout(1500);
  ok(await p3.evaluate(() => ST.APP.V.screen !== 'welcome' && !!ST.T && /before it was used/.test(document.querySelector('#toast').textContent)), 'a save that won’t open: the one before it is used');
  await p3.close();
  const p4 = await br.newPage(); p4.on('pageerror', (e) => errors.push(String(e)));
  await p4.addInitScript({ content: PHONE + ';Native.files = { town: "{\\"P\\": 5, \\"x\\": \\"' + 'y'.repeat(120) + '\\"}" };' });
  await p4.goto('http://127.0.0.1:' + PORT + '/index.html'); await p4.waitForTimeout(1500);
  ok(await p4.evaluate(() => ST.APP.V.screen === 'welcome' && !ST.T && /couldn’t be opened/.test(document.querySelector('#screen').innerText)), 'neither opens: the welcome screen says so, and nothing runs behind it');
  await p4.close();

  // ---------- Emerald night: an old player's save and settings, tips, Roger, less motion, buzzes, pages ----------
  { const zlib = require('zlib'), old = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build4.json.gz'))).toString();
    const OLDS = JSON.stringify({ theme: { auto: true, month: 0 }, speed: 1, away: 1, alerts: true, tour: 1, read: { 0: 1, 2: 1, 5: 1 }, gat: [2, 340], news: 'build10' });
    const p6 = await br.newPage({ viewport: { width: 390, height: 844 } }); p6.on('pageerror', (e) => errors.push(String(e)));
    await p6.addInitScript({ content: PHONE + ';window.__buzz = []; Native.haptic = (k) => window.__buzz.push(k); Native.files.town = ' + JSON.stringify(old) + '; localStorage.setItem("smalltown.settings", ' + JSON.stringify(OLDS) + ');' });
    await p6.goto('http://127.0.0.1:' + PORT + '/index.html');
    const e6 = (f, a) => p6.evaluate(f, a), w6 = (ms) => p6.waitForTimeout(ms);
    const a6 = (a, b) => e6(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    // (k) an old save opens on Today, with the tab bar.
    ok(await p6.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 60000 }).then(() => true, () => false) && await e6(() => !document.querySelector('#tabbar').hidden), 'an old save (build 4) opens on Today with the tab bar');
    // (j) old settings move over: the guide follows chapter titles, only the four new tips show.
    ok(await e6(() => !!document.querySelector('#screen .meetrow') && ST.W.rogerLine(ST.APP, 0).act !== 'meet'), 'an old town gets the quiet Meet the town row, not Roger asking');
    ok(await e6(() => { const S = ST.APP.S, t = (i) => ST.GUIDE[i][0]; return S.gv === 3 && S.read && t(Object.keys(S.read).map(Number).sort((a, b) => a - b)[1]) === 'Today' && t(S.gat[0]) === 'Today' && S.gat[1] === 0 && S.tips.all === 1 && S.tips.today === 0; }), 'old settings move over: guide chapters by title, and only the new tips');
    // (a) a tip sits on the page, Got it puts it away, and the next tip (the clock) takes its place.
    ok(await e6(() => !!document.querySelector('#screen [data-tip="today"]')), 'Today shows its tip to an old player');
    await a6('tipok', 'today'); ok(await e6(() => !document.querySelector('#screen [data-tip="today"]') && ST.APP.S.tips.today === 1 && !!document.querySelector('#screen [data-tip="clock"]')), 'Got it puts it away, and the clock tip comes next');
    // (a, E45) a real tap on the tab bar works while a tip is on the page.
    await p6.click('#tabbar [data-act="wheel"][data-arg="map"]', { timeout: 5000 }); await w6(100);
    ok(await e6(() => ST.APP.V.screen === 'map'), 'with a tip on the page, tapping the Map tab opens the Map');
    await a6('wheel', 'people'); ok(await e6(() => !document.querySelector('#screen [data-tip]')), 'People has no tip for an old player');
    await a6('wheel', 'town');
    // (i) every action from build 3 still exists.
    const B3 = ["wheel","go","back","person","place","place2","showmap","gresume","guide","ghelp","guide2","gotab","tour","group","history","watch","note","notesave","notedel","pin","w2wdone","pastdone","rumor","reset","reset2","noroom","tie","today","alerts","alertset","alerttest","aoff","quiet","paperat","planpeek","alertson","alertsoff","tab","follow","speed","setspeed","pause","skip","skip2","nextbig","stopskip","lapsego","lapsepace","whatif2","whatifnew","scrubnow","awakeset","syncset","clockmatch","textsize","setaway","themeauto","month","lefty","rename","sharepaper","newtown","newtown2","keepold","found","closesheet","ptgo","ptgo2","towngo","towngo2","towndel","towndel2","keepnew","keepnew2","filesave","fileopen","fileopen2","sharecode","codego","bugshare","errgo","errclear","hcgo","newsok","more","awaydone","range","pf","mf","mz","pr","listen","listenpl","talknext"];
    const acts = await e6(() => ST.APP.acts()), miss = B3.filter((k) => acts.indexOf(k) < 0);
    ok(!miss.length, 'every action from before is still there' + (miss.length ? ' (missing ' + miss.join(', ') + ')' : ''));
    // (g, f) paused: the clock pill says so, and tapping Roger wakes the town.
    await e6(() => { ST.APP.S.paused = true; }); await a6('wheel', 'people'); await a6('wheel', 'town');
    ok(/paused/i.test(await e6(() => (document.querySelector('#screen .pill.clock') || {}).textContent || '')), 'paused: the clock pill says Paused');
    // The Wake it up button works at once, even while Roger's line is still being typed.
    await a6('roger', 'wake'); await w6(100);
    ok(await e6(() => !ST.APP.S.paused), 'Wake it up wakes a paused town on the first tap');
    await e6(() => { ST.APP.S.paused = true; }); await a6('wheel', 'people'); await a6('wheel', 'town');
    await e6(() => { if (ST.FX.finish) ST.FX.finish('today'); }); await a6('roger'); await w6(100); if (await e6(() => ST.APP.S.paused)) await a6('roger');
    ok(await e6(() => !ST.APP.S.paused), 'tapping Roger wakes a paused town');
    // (h) skip a week: seven days on, no new restore point, back on Today.
    const k0 = await e6(() => ({ d: ST.T.day, n: ST.APP.kept().pts.length }));
    // Stage 4B (E40): the skipping screen. The date flips and the sun and moon turn while Roger sleeps; then he wakes on
    // the end card, which names the biggest thing (see the stage 4B checks in tests/screens.js), and See what happened opens it.
    const eid0 = await e6(() => ST.T.eid - 1);
    await a6('skipd', 7); await w6(300);
    ok(await e6(() => ST.APP.V.busy && ST.APP.V.screen === 'skipping' && !!document.querySelector('#screen #sdial') && !!document.querySelector('#screen [data-frog="skip"][data-pose="sleep"]')), 'skipping a week shows the skipping screen, with Roger asleep');
    const ang0 = await e6(() => document.querySelector('#sdial').style.transform), day0 = await e6(() => document.querySelector('#sdate').textContent);
    await w6(1200);
    ok(await e6(([a, d]) => document.querySelector('#sdial').style.transform !== a && document.querySelector('#sdate').textContent !== d, [ang0, day0]), 'the sun and moon move and the date flips while it runs');
    await p6.waitForFunction(() => !ST.APP.V.busy && ST.APP.V.screen === 'skipping', null, { timeout: 60000 }).catch(() => {});
    ok(await e6((k) => ST.T.day === k.d + 7 && ST.APP.kept().pts.length === k.n && ST.APP.V.screen === 'skipping' && ST.APP.V.skipEnd && ST.APP.V.skipEnd.days === 7, k0), 'skipping a week moves seven days, keeps no restore point and ends on its end card');
    const se = await e6((from) => { const x = ST.APP.V.skipEnd, e = x.i != null ? ST.T.ei[x.i] : null, b = ST.W.skipBig(ST.T, from, (ST.T.follow || []).filter((id) => ST.here(ST.P(id))), ST.APP.now());
      return { i: x.i, same: (b ? b.i : null) === x.i, said: (document.querySelector('#screen .arrive-said') || document.querySelector('#screen .arrive-said.plain') || {}).textContent || '', line: ST.W.skipSay({ e: e, days: 7, hrs: x.hrs, n: x.n }).text, see: !!document.querySelector('#screen [data-act="skipsee"]'), awake: !document.querySelector('#screen [data-frog="skip"][data-pose="sleep"]') }; }, eid0);
    ok(se.same && /^A week gone\./.test(se.said) && se.said === se.line && se.awake, 'the end card: Roger wakes and names the biggest thing (' + se.said + ')');
    if (se.i != null) { ok(se.see, 'the end card offers See what happened'); await a6('skipsee'); ok(await e6((i) => ST.APP.V.screen === 'event' && +ST.APP.V.arg === i, se.i), 'See what happened opens it'); await a6('back'); ok(await e6(() => ST.APP.V.screen === 'town'), 'and Back goes to Today'); }
    else { await a6('wheel', 'town'); console.log('  (note: a quiet week, nothing to open)'); }
    // A day, and Stop here part way through a week.
    const k1 = await e6(() => ST.T.day); await a6('skipd', 1); await p6.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 }).catch(() => {});
    ok(await e6((d) => ST.T.day === d + 1 && /^A day gone\./.test(document.querySelector('#screen .arrive-said').textContent), k1), 'skipping a day: one day on, and Roger says so');
    await a6('wheel', 'town'); const k2 = await e6(() => ST.T.day); await a6('skipd', 7); await w6(700); await a6('stopskip'); await p6.waitForFunction(() => !ST.APP.V.busy, null, { timeout: 60000 }).catch(() => {});
    ok(await e6((d) => ST.T.day < d + 7 && ST.APP.V.skipEnd.stopped && /^Stopped after /.test(document.querySelector('#screen .arrive-said').textContent), k2), 'Stop here ends a week early, and Roger says when');
    await a6('back'); ok(await e6(() => ST.APP.V.screen === 'town'), 'Back from the end card goes to Today');
    // Read all the news opens The Ledger, even after a look at Your people.
    await a6('wheel', 'paper'); await a6('nseg', 'yours'); await a6('wheel', 'town'); await a6('pr2', 'week');
    ok(await e6(() => ST.APP.V.screen === 'paper' && ST.UI.newsSeg(ST.APP) === 'ledger'), 'Read all the news opens The Ledger, even after Your people');
    await a6('wheel', 'town');
    // (c) buzzes: a tab is a tick, Follow is a confirm; switched off, nothing.
    const fid = await e6(() => ST.T.live.find((id) => ST.T.follow.indexOf(id) < 0));
    await e6(() => { window.__buzz = []; }); await p6.click('#tabbar [data-arg="people"]', { timeout: 5000 }); await a6('person', fid); await a6('follow', fid); await w6(50);
    const bz = await e6(() => window.__buzz.slice());
    ok(bz[0] === 'tick' && bz.indexOf('confirm') >= 0, 'a tab tap buzzes a tick, and Follow a confirm (' + bz.join(', ') + ')');
    await a6('closesheet'); await a6('back'); await e6(() => { ST.APP.S.buzz = false; window.__buzz = []; }); await p6.click('#tabbar [data-arg="map"]', { timeout: 5000 }); await w6(50);
    ok(await e6(() => !window.__buzz.length), 'with Buzz off, taps are quiet'); await e6(() => { ST.APP.S.buzz = true; });
    // (d) a page pushed over another: the one underneath is a copy with no ids (outside drawings) and no buttons, gone soon after.
    await a6('wheel', 'people'); await a6('person', fid);
    ok(await e6(() => { const u = document.querySelector('#under .under-page'); return !!u && !u.querySelector('[data-act]') && [...u.querySelectorAll('[id]')].every((x) => x.closest('svg')); }), 'the page underneath is a copy with no ids and no buttons');
    await w6(400); ok(await e6(() => !document.querySelector('#under .under-page')), 'and it is gone 400ms later');
    // (e) Roger: no more than three live drawings after twenty screens.
    for (const x of [['wheel', 'town'], ['wheel', 'people'], ['wheel', 'map'], ['wheel', 'paper'], ['wheel', 'more'], ['wheel', 'town'], ['person', fid], ['back'], ['go', 'coming'], ['back'], ['wheel', 'catch'], ['wheel', 'town'], ['go', 'settings'], ['back'], ['wheel', 'paper'], ['wheel', 'town'], ['speed'], ['closesheet'], ['wheel', 'more'], ['wheel', 'town']]) { await a6(x[0], x[1]); await w6(30); }
    ok(await e6(() => (window.Frog || ST.Frog).count() <= 3), 'after twenty screens, at most three Rogers are alive (' + await e6(() => (window.Frog || ST.Frog).count()) + ')');
    // (b) Less motion: html.calm, no endless animations, Roger calm too.
    await a6('calmset'); await w6(100);
    ok(await e6(() => document.documentElement.classList.contains('calm') && (window.Frog || ST.Frog).calm === true && document.getAnimations().filter((x) => x.effect && x.effect.getTiming().iterations === Infinity).length === 0), 'Less motion: calm page, calm Roger, nothing moving forever');
    await a6('calmset');
    await p6.close(); }

  // ---------- S0.5-A: the crash diary (Y83) and "That felt wrong" (Y80), tools.js ----------
  { const zlib = require('zlib'), old = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build4.json.gz'))).toString();
    // The phone, with a Java side that can play back a diary of its own.
    const JAVA = ';Native.java = JSON.stringify([{ at: Date.now() - 60000, src: "java", where: "java", msg: "java.lang.IllegalStateException: test", stack: "at Test", crash: 1 }]); Native.diaryJava = function () { return this.java || ""; }; Native.diaryClear = function () { this.java = ""; this.cleared = (this.cleared || 0) + 1; };';
    const p7 = await br.newPage({ viewport: { width: 390, height: 844 } }); p7.on('pageerror', (e) => { if (!/early boom/.test(String(e))) errors.push(String(e)); });
    // An error thrown while the app starts, before tools.js has loaded: index.html's first script keeps it.
    await p7.route('**/index.html', async (r) => { const res = await r.fetch(); const b = (await res.text()).replace('<script src="palettes.js"></script>', '<script>throw new Error("early boom")</script>\n<script src="palettes.js"></script>'); r.fulfill({ response: res, body: b }); });
    await p7.addInitScript({ content: PHONE + ';Native.files.town = ' + JSON.stringify(old) + ';if (!sessionStorage.getItem("again")) {' + JAVA + 'sessionStorage.setItem("again", "1");} else { Native.diaryJava = function () { return ""; }; Native.diaryClear = function () {}; }' });
    await p7.goto('http://127.0.0.1:' + PORT + '/index.html');
    const e7 = (f, a) => p7.evaluate(f, a), w7 = (ms) => p7.waitForTimeout(ms);
    const a7 = (a, b) => e7(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    await p7.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy && ST.APP.TOOLS, null, { timeout: 60000 });
    ok(await e7(() => { try { ST.APP.addAct('note', () => 1); return false; } catch (e) { return /already exists/.test(e.message); } }), 'tools can add actions but never replace one (addAct(\'note\') throws)');
    ok(await e7(() => ST.APP.TOOLS.diary().some((x) => x.where === 'start' && /early boom/.test(x.msg))), 'an error thrown while the app starts is in the crash diary');
    ok(await e7(() => ST.APP.TOOLS.diary().some((x) => x.src === 'java' && x.crash === 1) && Native.cleared === 1), 'the Java diary is merged in once, and cleared on the phone');
    ok(await e7(() => /Something went wrong last time/.test(document.querySelector('#screen').innerText) && /The app stopped/.test(document.querySelector('#screen .crashcard').innerText) && !document.querySelector('#screen .crashcard [data-frog]')), 'a Java crash shows the crash card on Today, in plain words and without Roger');
    const pk0 = await e7(() => { ST.APP.S.paused = true; return ST.pack(); });
    // A thrown error in a button: in the diary, with its screen and the taps before it.
    await e7(() => { ST.APP.addAct('tboom', () => { throw new Error('boom from a button'); }); });
    await a7('wheel', 'people'); await a7('wheel', 'town'); await a7('tboom'); await w7(50);
    const b1 = await e7(() => ST.APP.TOOLS.diary()[0]);
    ok(b1 && /boom from a button/.test(b1.msg) && b1.where === 'the button tboom' && b1.screen === 'town' && b1.taps.length >= 3 && b1.taps[b1.taps.length - 1][1] === 'tboom' && b1.taps.some((t) => t[1] === 'wheel' && t[2] === 'people') && b1.n === 1, 'a thrown error in a button lands in the diary with its screen and last taps');
    ok(await e7((id) => ST.APP.S.err === id && /boom from a button/.test(ST.APP.report()), b1.id), 'S.err points at the newest entry, and the bug report still holds it');
    await a7('tboom'); await a7('tboom');
    ok(await e7(() => { const d = ST.APP.TOOLS.diary().filter((x) => /boom from a button/.test(x.msg)); return d.length === 1 && d[0].n === 3; }), 'the same error three times is one entry with n 3');
    await e7(() => { for (let i = 0; i < 31; i++) ST.APP.note(new Error('different ' + i), 'the button x' + i); });
    ok(await e7(() => ST.APP.TOOLS.diary().length === 30 && /different 30/.test(ST.APP.TOOLS.diary()[0].msg)), '31 different errors keep the newest 30');
    ok(await e7(() => ST.APP.TOOLS.ping(7) === 7), 'the freeze watchdog’s ping is answered');
    await e7(() => ST.APP.TOOLS.froze(9, '')); ok(await e7(() => /^froze for 9 s on Today/.test(ST.APP.TOOLS.diary()[0].msg) && ST.APP.TOOLS.diary()[0].where === 'freeze'), 'a late answer from the watchdog is kept as how long it froze');
    // Dismiss hides the card, and it stays hidden after the app opens again.
    await a7('crashok'); ok(await e7(() => !document.querySelector('#screen .crashcard')), 'Dismiss puts the crash card away');
    ok(await e7((p) => ST.pack() === p, pk0), 'the diary never touches the town (ST.pack() the same)');
    await e7(() => { ST.APP.leaving(); }); await p7.reload();
    await p7.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy && ST.APP.TOOLS, null, { timeout: 60000 });
    ok(await e7(() => !document.querySelector('#screen .crashcard') && ST.APP.TOOLS.diary().length === 30), 'after opening again the card stays hidden, and the diary is kept');
    // Testing in Settings, and the health check's line.
    await a7('go', 'settings'); ok(await e7(() => /Testing/.test(document.querySelector('#screen').innerText) && !!document.querySelector('#screen [data-act="go"][data-arg="testing"]')), 'Settings has a Testing group');
    await a7('go', 'testing'); ok(await e7(() => /Problems/.test(document.querySelector('#screen').innerText) && document.querySelectorAll('#screen [data-act="tprob"]').length === 30), 'Testing lists the problems');
    const fz = await e7(() => ST.APP.TOOLS.diary().find((x) => /^froze/.test(x.msg)).id);
    await a7('tprob', fz); ok(await e7(() => ST.APP.V.screen === 'tproblem' && /froze for 9 s/.test(document.querySelector('#screen').innerText) && /People/.test(document.querySelector('#screen .taps').innerText) && /The app froze/.test(document.querySelector('#screen h1').innerText)), 'a problem opens with what the app said and the taps as words');
    await a7('go', 'health'); ok(await e7(() => /Problems kept: 30/.test(document.querySelector('#screen').innerText)), 'the health check says how many problems are kept');
    // Leaving and coming back are safe to run twice (MainActivity calls them too).
    await e7(() => { window.__saves = 0; const s0 = Native.save.bind(Native); Native.save = (j) => { window.__saves++; return s0(j); }; ST.APP.back(); ST.APP.leaving(); ST.APP.leaving(); });
    ok(await e7(() => window.__saves === 1), 'leaving twice in a row saves once');
    await p7.close();

    // Flags: hold to flag, the corner flag, Keep, Open where it was, the caps. This phone keeps town copies.
    const p8 = await br.newPage({ viewport: { width: 390, height: 844 } }); p8.on('pageerror', (e) => errors.push(String(e)));
    await p8.addInitScript({ content: PHONE + ';Native.files.town = ' + JSON.stringify(old) + ';Native.tools = {}; Native.toolPut = function (n, t, gz) { this.tools[n] = { t: t, gz: gz }; return "ok"; }; Native.toolGet = function (n) { return this.tools[n] ? this.tools[n].t : ""; }; Native.toolDel = function (n) { delete this.tools[n]; }; Native.toolList = function () { return JSON.stringify(Object.keys(this.tools)); };' });
    await p8.goto('http://127.0.0.1:' + PORT + '/index.html');
    const e8 = (f, a) => p8.evaluate(f, a), w8 = (ms) => p8.waitForTimeout(ms);
    const a8 = (a, b) => e8(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    await p8.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy && ST.APP.TOOLS, null, { timeout: 60000 });
    const pk1 = await e8(() => { ST.APP.S.paused = true; return ST.pack(); });
    const holdOn = async (sel, ms, mid) => { const b = await p8.locator(sel).first().boundingBox(); await p8.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 20)); await p8.mouse.down(); if (mid) await mid(); await w8(ms); await p8.mouse.up(); await w8(150); };
    const sheetOpen = () => e8(() => !document.querySelector('#sheet').hidden && !!document.querySelector('#sheet .flagsheet'));
    await a8('wheel', 'people'); await w8(200);
    const rowSel = '#screen .row[data-act="person"]', pid = await e8((s) => +document.querySelector(s).dataset.arg, rowSel), rtext = await e8((s) => ST.full(ST.T.P[+document.querySelector(s).dataset.arg]), rowSel);
    await holdOn(rowSel, 600);
    ok(await sheetOpen() && await e8(([id, t]) => { const p = ST.APP.TOOLS.pending(); return p && p.who.indexOf(id) >= 0 && p.text.indexOf(t + ' · ') === 0 && p.screen === 'people'; }, [pid, rtext]), 'a 500 ms hold on a People row opens the flag sheet with its words, parts kept apart, and its person');
    ok(await e8(() => ST.APP.V.screen === 'people'), 'and the click after the hold does not open the person');
    await a8('flagpick', 'person'); await p8.fill('#flagnote', 'she is a kid??'); await a8('flagsave'); await w8(100);
    ok(await e8((pid) => { const f1 = ST.APP.TOOLS.flags()[0]; return !!f1 && f1.why === 'person' && f1.note === 'she is a kid??' && f1.who.indexOf(pid) >= 0 && !!f1.path && f1.path.screen[0] === 'people' && f1.day === ST.T.day && !!f1.moment && !!Native.tools[f1.moment] && Native.tools[f1.moment].gz === '1' && JSON.parse(Native.tools[f1.moment].t).day === ST.T.day; }, pid), 'Keep stores the flag with where it was, who, the day and a copy of the town');
    ok(/Kept\. Send it from Settings, Testing\./.test(await e8(() => document.querySelector('#toast').textContent)), 'and says where it went');
    // A short tap is still a tap.
    await p8.click(rowSel); await w8(150); ok(await e8((id) => ST.APP.V.screen === 'person' && +ST.APP.V.arg === id, pid), 'a short tap on the row still opens the person'); await a8('back');
    // pointercancel (the browser taking over a scroll) stops the hold.
    await holdOn(rowSel, 600, async () => { await w8(150); await e8((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })), rowSel); });
    ok(!(await sheetOpen()), 'a pointercancel during the hold cancels it'); await a8('closesheet');
    // Never on the deck or Catch up's cards, on text that can be selected, or the map's slider.
    await a8('wheel', 'catch'); await w8(300);
    if (await e8(() => !!document.querySelector('#screen .cdeck .pcard[data-d="0"]'))) { await holdOn('#screen .cdeck .pcard[data-d="0"] .cmain', 600); ok(!(await sheetOpen()) && await e8(() => document.querySelector('#screen .cdeck .pcard[data-d="0"]').hasAttribute('data-drag')), 'a hold on a Catch up card does not flag it (the card is still for dragging)'); await a8('closesheet'); }
    await a8('meet', 'all'); await w8(300); await holdOn('#screen .pcard[data-d="0"]', 600); ok(!(await sheetOpen()) && await e8(() => ST.APP.V.screen === 'deck'), 'a hold on a card in Meet the town does not flag it'); await a8('closesheet');
    await a8('wheel', 'town'); const evi = await e8(() => ST.T.E.filter((e) => ST.printable(e)).pop().i); await a8('event', evi); await w8(200);
    if (await e8(() => !!document.querySelector('#screen .bigtext'))) { await holdOn('#screen .bigtext', 600); ok(!(await sheetOpen()), 'a hold on the big text of a story opens no sheet'); await a8('closesheet'); }
    await a8('wheel', 'map'); await w8(300);
    if (await e8(() => !!document.querySelector('#scrub'))) { await holdOn('#scrub', 600); ok(!(await sheetOpen()), 'a hold on the map’s slider opens no sheet'); await a8('closesheet'); }
    // The corner flag by the "?", on a story page: it knows the story.
    await a8('wheel', 'town'); await a8('event', evi); await w8(200);
    ok(await e8(() => !!document.querySelector('#screen .eyer [data-act="flag"]')), 'the flag sits beside the "?"');
    await p8.click('#screen .eyer [data-act="flag"]'); await w8(150);
    ok(await sheetOpen() && await e8((i) => ST.APP.TOOLS.pending().evs.indexOf(i) >= 0, evi), 'the corner flag opens the sheet, with the story it was on');
    await a8('flagsave'); await w8(100);
    // Open where it was: from Testing, back on the same story.
    const f2 = await e8(() => ST.APP.TOOLS.flags()[0].id);
    await a8('wheel', 'more'); await a8('go', 'settings'); await a8('go', 'testing'); await a8('tflag', f2); await w8(100);
    ok(await e8(() => ST.APP.V.screen === 'tflag' && !!document.querySelector('#screen [data-act="flagopen"]')), 'a flag opens from Testing');
    await a8('flagopen', f2); await w8(100);
    ok(await e8((i) => ST.APP.V.screen === 'event' && +ST.APP.V.arg === i, evi), 'Open where it was lands on the same page');
    await a8('flagsend', f2); ok(await e8(() => /Flag: /.test(Native.shared) && /Small Town bug report/.test(Native.shared)), 'Send shares the flag in words with the bug report’s header');
    // The caps: 101 flags keep 100, and only the newest 5 keep a copy of the town.
    await e8(() => { for (let i = 0; i < 101; i++) { ST.APP.TOOLS.flagFor(document.querySelector('#screen')); ST.APP.TOOLS.saveFlag(); } ST.APP.closeSheet(); });
    ok(await e8(() => ST.APP.TOOLS.flags().length === 100 && ST.APP.TOOLS.flags().filter((f) => f.moment).length === 5 && Object.keys(Native.tools).filter((n) => /^flagm-/.test(n)).length === 5), '101 flags keep 100, and 6 or more copies keep 5');
    ok(await e8((p) => ST.pack() === p, pk1), 'no flag changes the town (ST.pack() the same)');
    await a8('go', 'testing'); await a8('flagclear'); await a8('flagclear', 'yes');
    ok(await e8(() => ST.APP.TOOLS.flags().length === 0 && !Object.keys(Native.tools).some((n) => /^flagm-/.test(n))), 'Clear all takes the flags and their copies');
    await p8.close(); }

  // ---------- S0.5-B: a town in a bottle (Y81) and the twin check (Y82), tools.js ----------
  { const zlib = require('zlib'), old = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build4.json.gz'))).toString();
    // The same fingerprint in node and in the browser.
    ['data', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5'].forEach((f) => require(path.join(SRC, f + '.js'))); const fpNode = global.ST.fp('Harlow Creek · ‘quoted’ · 1927\n' + 'x'.repeat(5000));
    // A phone that keeps tools files, can share a bottle and says what it is.
    const TOOLSPHONE = PHONE + ';Native.files.town = ' + JSON.stringify(old) + ';Native.tools = {}; Native.toolPut = function (n, t, gz) { this.tools[n] = { t: t, gz: gz }; return "ok"; }; Native.toolGet = function (n) { return this.tools[n] ? this.tools[n].t : ""; }; Native.toolDel = function (n) { delete this.tools[n]; }; Native.toolList = function () { return JSON.stringify(Object.keys(this.tools)); };'
      + 'Native.device = function () { return JSON.stringify({ model: "Test", maker: "Acme", android: "14", sdk: 34, webview: "x" }); }; Native.bottles = []; Native.shareBottle = function (h) { this.bottles.push(h); return "ok"; };';
    const p9 = await br.newPage({ viewport: { width: 390, height: 844 } }); p9.on('pageerror', (e) => errors.push(String(e)));
    let build = null;
    await p9.route('**/app.js', async (r) => { const res = await r.fetch(); let b = await res.text(); if (build) b = b.replace("BUILD: '__BUILD__'", "BUILD: '" + build + "'"); r.fulfill({ response: res, body: b }); });
    await p9.addInitScript({ content: TOOLSPHONE });
    await p9.goto('http://127.0.0.1:' + PORT + '/index.html');
    const e9 = (f, a) => p9.evaluate(f, a), w9 = (ms) => p9.waitForTimeout(ms);
    const a9 = (a, b) => e9(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    const ready = () => p9.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy && ST.APP.TOOLS, null, { timeout: 60000 });
    await ready();
    ok(await e9((s) => ST.fp(s), 'Harlow Creek · ‘quoted’ · 1927\n' + 'x'.repeat(5000)) === fpNode, 'ST.fp gives the same answer in node and in the browser (' + fpNode + ')');
    await e9(() => { ST.APP.S.paused = true; });
    ok(await e9(() => { const s = ST.APP.TOOLS.segs(); return s.length === 1 && s[0].key === ST.APP.firstKey() && Native.tools[s[0].n] && Native.tools[s[0].n].gz === '1' && JSON.parse(Native.tools[s[0].n].t).seed === ST.T.seed; }), 'the first time a build opens a town, a gzipped start copy is kept');
    // Following and unfollowing someone: two journal entries, written at the next save.
    const fid = await e9(() => ST.T.live.find((id) => ST.T.follow.indexOf(id) < 0));
    await a9('follow', fid); await a9('follow', fid); await e9(() => ST.APP.saveTown());
    ok(await e9((id) => { const j = ST.APP.TOOLS.journal(), n = j.length; return n >= 2 && j[n - 2][1] === 'f' && j[n - 2][2] === id && j[n - 2][3] === 1 && j[n - 1][2] === id && j[n - 1][3] === 0 && j[n - 1][0] === ST.T.day; }, fid), 'following and unfollowing someone adds two journal entries');
    await e9(() => { ST.T.name = 'Bottle Falls'; ST.APP.saveTown(); });
    ok(await e9(() => { const j = ST.APP.TOOLS.journal(); return j[j.length - 1][1] === 'n' && j[j.length - 1][2] === 'Bottle Falls'; }), 'a new name for the town is in the journal');
    // The day log: one entry per 30 town days at saves, the last 400.
    const dl0 = await e9(() => ST.APP.TOOLS.dayLog().length);
    await e9(() => { for (let k = 0; k < 12; k++) { for (let i = 0; i < 10; i++) ST.stepDay(); ST.APP.saveTown(); } });
    ok(await e9((n) => { const d = ST.APP.TOOLS.dayLog(); return d.length === n + 4 && d.every((e, i) => i === 0 || e[0] - d[i - 1][0] >= 30) && /^[0-9a-f]{16}$/.test(d[d.length - 1][2]) && d[d.length - 1][2] === ST.fpTown(ST.T); }, dl0), 'the day log gains one entry per 30 town days, with the town’s fingerprint');
    await e9(() => { const d = ST.APP.TOOLS.dayLog(), l = []; for (let i = 0; i < 399; i++) l.push([d[0][0] - 40 * (399 - i), 'x', '0', 0]); ST.APP.TOOLS.store.put('dl-' + ST.APP.firstKey().replace(/-/g, 'm').replace(/[^0-9a-z]+/g, '-'), l.concat(d)); for (let k = 0; k < 2; k++) { for (let i = 0; i < 31; i++) ST.stepDay(); ST.APP.saveTown(); } });
    ok(await e9(() => ST.APP.TOOLS.dayLog().length === 400), 'and stops at 400');
    // Going back to an older restore point drops the later day log and journal.
    const back = await e9(() => { ST.APP.point('Test point'); const d = ST.T.day; for (let i = 0; i < 70; i++) ST.stepDay(); const id = ST.T.live.find((x) => ST.T.follow.indexOf(x) < 0); ST.T.follow.unshift(id); ST.APP.saveTown(); return { d: d, n: ST.APP.TOOLS.journal().filter((e) => e[0] > d).length + ST.APP.TOOLS.dayLog().filter((e) => e[0] > d).length }; });
    ok(back.n >= 2, 'a later follow and a later day log entry are kept (' + back.n + ')');
    const pt = await e9((d) => ST.APP.kept().pts.find((e) => e.day === d && e.why === 'Test point').id, back.d);
    await a9('ptgo2', pt); await w9(300);
    ok(await e9((d) => ST.T.day === d && !ST.APP.TOOLS.journal().some((e) => e[0] > d) && !ST.APP.TOOLS.dayLog().some((e) => e[0] > d) && ST.APP.TOOLS.segs().some((s) => s.day === d && s.key === ST.APP.firstKey()), back.d), 'loading an older restore point drops later day-log and journal entries, and keeps a new start copy');
    // The bottle: one call to the phone with a header that holds the logs, flags and problems, and nothing typed.
    await e9(() => { ST.APP.S.tname = 'typed'; ST.APP.TOOLS.flagFor(document.querySelector('#screen')); ST.APP.TOOLS.saveFlag(); ST.APP.closeSheet(); ST.APP.note(new Error('bottle boom'), 'page'); });
    await a9('go', 'settings'); await a9('go', 'testing');
    ok(await e9(() => /Send this town to be checked/.test(document.querySelector('#screen').innerText) && /Nothing else from your phone/.test(document.querySelector('#screen').innerText) && !!document.querySelector('#screen [data-act="bottle"]')), 'Testing offers to send the town to be checked, saying what is in it');
    await a9('bottle'); await w9(100);
    ok(await e9(() => { if (Native.bottles.length !== 1) return false; const h = JSON.parse(Native.bottles[0]); return h.v === 2 && h.flags.length >= 1 && h.diary.some((x) => /bottle boom/.test(x.msg)) && h.dl.length >= 1 && h.jr.length >= 1 && h.device && h.device.model === 'Test' && h.settings && !('tname' in h.settings) && h.firstKey === ST.APP.firstKey() && h.segs.length >= 1 && JSON.stringify(h).indexOf('"typed"') < 0; }), 'Send this town calls the phone once with a header: flags, problems, the day log, the journal and the phone, no typed settings');
    ok(/Ready to send/.test(await e9(() => document.querySelector('#toast').textContent)), 'and says it is ready to send');
    ok(await e9(() => { const p = ST.pack(); ST.APP.TOOLS.sync(); ST.APP.onSave(); ST.APP.TOOLS.bottleHeader(); ST.fpTown(ST.T); return ST.pack() === p; }), 'the logs, the fingerprint and the bottle never change the town (ST.pack() the same)');
    // A second build opens the same town: it keeps a start copy of its own.
    build = '41'; const kept = await e9(() => { ST.APP.leaving(); return JSON.stringify({ tools: Native.tools, files: { town: Native.files.town, first: Native.files.first } }); });
    await p9.addInitScript({ content: 'Object.assign(Native, ' + kept + ');' }); await p9.reload(); await ready();
    ok(await e9(() => ST.APP.BUILD === '41' && ST.APP.TOOLS.segs().filter((s) => s.key === ST.APP.firstKey()).length === 2 && ST.APP.TOOLS.segs().some((s) => s.build === '41' && /-b41$/.test(s.n) && !!Native.tools[s.n])), 'a second build number on open keeps a start copy of its own');
    // The twin check: the health check's last row, run in the worker. The current build makes the same town.
    await a9('go', 'health'); ok(await e9(() => /Does this phone make the same town as the computer\?/.test(document.querySelector('#screen').innerText) && !!document.querySelector('#screen [data-act="twingo"]')), 'the health check has the twin row, with its button');
    await a9('twingo'); await w9(300);
    ok(await e9(() => /Founding the twin town|Checked through year/.test(document.querySelector('#screen .twincard').innerText)), 'while it runs it says how far it has got');
    await p9.waitForFunction(() => !ST.APP.TOOLS.twinBusy(), null, { timeout: 240000 });
    const t1 = await e9(() => ({ r: ST.APP.TOOLS.twinResults()[0], txt: document.querySelector('#screen .twincard').innerText }));
    ok(t1.r && t1.r.ok === true && t1.r.years === 4 && /Yes: this phone builds the same town as the computer \(checked 4 times through 60 years\)/.test(t1.txt), 'the twin job answers “same” for the current build (' + JSON.stringify(t1.r) + ')');
    // A twin.js with one wrong fingerprint: the answer names the year it went wrong.
    await e9(() => { ST.TWIN.at[40] = '0000000000000000'; });
    await a9('twingo'); await p9.waitForFunction(() => !ST.APP.TOOLS.twinBusy(), null, { timeout: 240000 });
    const t2 = await e9(() => ({ r: ST.APP.TOOLS.twinResults()[0], txt: document.querySelector('#screen .twincard').innerText }));
    ok(t2.r && t2.r.ok === false && t2.r.agree === 20 && t2.r.differ === 40 && /No: they agree to year 20 and differ by year 40\./.test(t2.txt) && !/40\. Share the details\./.test(t2.txt) && /Twin check: No/.test(await e9(() => ST.APP.report())), 'one wrong fingerprint gives “differ by year 40”, and the bug report says so');
    await e9(() => { ST.APP.S.paused = true; }); ok(await e9(() => ST.APP.TOOLS.twinResults().length <= 5), 'twin answers kept: at most 5');
    await p9.close(); }
  // ---------- S0.5-C: the tester's clipboard (Y85), tools.js ----------
  { const zlib = require('zlib'), old = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'old-save-build4.json.gz'))).toString();
    const PH = PHONE + ';Native.files.town = ' + JSON.stringify(old) + ';Native.tools = {}; Native.toolPut = function (n, t, gz) { this.tools[n] = { t: t, gz: gz }; return "ok"; }; Native.toolGet = function (n) { return this.tools[n] ? this.tools[n].t : ""; }; Native.toolDel = function (n) { delete this.tools[n]; }; Native.toolList = function () { return JSON.stringify(Object.keys(this.tools)); };'
      + 'Native.device = function () { return JSON.stringify({ model: "Pixel 6a", maker: "Google", android: "14", sdk: 34, webview: "x" }); }; Native.bottles = []; Native.shareBottle = function (h) { this.bottles.push(h); return "ok"; }; Native.alerts = 0; Native.testAlert = function () { this.alerts++; }; Native.fontScale = function () { return "1.3"; }; Native.buzzes = []; Native.haptic = function (k) { this.buzzes.push(k); };';
    const pa = await br.newPage({ viewport: { width: 390, height: 844 } }); pa.on('pageerror', (e) => errors.push(String(e)));
    await pa.route('**/app.js', async (r) => { const res = await r.fetch(); const b = (await res.text()).replace("BUILD: '__BUILD__'", "BUILD: '16'"); r.fulfill({ response: res, body: b }); });
    await pa.addInitScript({ content: PH });
    await pa.goto('http://127.0.0.1:' + PORT + '/index.html');
    const eA = (f, a) => pa.evaluate(f, a), wA = (ms) => pa.waitForTimeout(ms);
    const aA = (a, b) => eA(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    const ready = () => pa.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy && ST.APP.TOOLS, null, { timeout: 60000 });
    await ready(); await eA(() => { ST.APP.S.paused = true; });
    // The town without its save stamp (T.app, written by every save; sending the town saves it first).
    const packNoStamp = () => eA(() => { const a = ST.T.app; ST.T.app = null; const p = ST.pack(); ST.T.app = a; return p; });
    const pk = await packNoStamp();
    ok(await eA(() => ST.NEWS.text().indexOf(ST.NEWS.items.find((x) => typeof x === 'object').try) < 0 && ST.NEWS.text().indexOf(ST.NEWS.items.find((x) => typeof x === 'object').t) >= 0 && !/\[object/.test(ST.NEWS.text())), 'ST.NEWS.text() prints an item given as {t, try} as its t only');
    await aA('wheel', 'more'); await aA('go', 'settings'); await wA(150);
    ok(await eA(() => !ST.APP.S.tester && !document.querySelector('#screen [data-act="go"][data-arg="tester"]')), 'Settings has no Tester row before it is opened');
    const taps = async (n) => { for (let i = 0; i < n; i++) await pa.click('#screen [data-act="buildtap"]'); };
    await taps(6); await wA(100);
    ok(await eA(() => !ST.APP.S.tester), '6 taps on the build number do not open Tester');
    await wA(3100); await taps(6); await wA(100);
    ok(await eA(() => !ST.APP.S.tester), 'nor do 6 more after 3 seconds (the old taps no longer count)');
    await taps(1); await wA(150);
    ok(await eA(() => ST.APP.S.tester === true && /Tester is on/.test(document.querySelector('#toast').textContent) && !!document.querySelector('#screen [data-act="go"][data-arg="tester"]')), '7 taps within 3 s: “Tester is on”, and Settings shows a Tester row');
    await aA('go', 'tester'); await wA(150);
    const pg1 = await eA(() => ({ h: document.querySelector('#screen h1').innerText, t: document.querySelector('#screen').innerText, n: ST.APP.TOOLS.allSteps().length, news: ST.NEWS.items.filter((x) => typeof x === 'object' && x.try).length, rows: document.querySelectorAll('#screen .tstep').length, frogs: document.querySelectorAll('#screen [data-frog]').length }));
    ok(/Tester · build 16/.test(pg1.h) && /This build/.test(pg1.t) && /Every build/.test(pg1.t) && /Feel/.test(pg1.t) && /Alerts and widget/.test(pg1.t) && /Saving/.test(pg1.t) && pg1.rows === pg1.n && pg1.n > pg1.news && pg1.news >= 1 && /0 of \d+ tried/.test(pg1.t) && !pg1.frogs, 'Tester: its head, This build (' + pg1.news + ' try lines) and Every build in groups, ' + pg1.n + ' steps, no Roger');
    ok(/text size: 1\.3 times/.test(pg1.t), 'the large text step reads the phone’s own text size');
    await aA('tbuzz', 'heavy'); await aA('talert'); ok(await eA(() => Native.buzzes.indexOf('heavy') >= 0 && Native.alerts === 1), 'a buzz button plays its kind, and Send one sends a test alert');
    await aA('tstep', 'buzz|ok'); await aA('tstep', 'calm|skip');
    await aA('tstep', 'lefty|wrong'); await wA(150);
    const pend = await eA(() => { const p = ST.APP.TOOLS.pending(); return p && { step: p.step, why: p.why, text: p.text, on: (document.querySelector('#sheet .flagchips .chip.on') || {}).dataset }; });
    ok(pend && pend.step === 'lefty' && pend.why === 'broken' && pend.text === 'Left-handed' && pend.on && pend.on.arg === 'broken', 'Wrong opens the flag sheet with Looks broken, the step’s words and its id');
    await eA(() => { document.querySelector('#flagnote').value = 'the toast stayed right'; }); await aA('flagsave'); await wA(150);
    const st1 = await eA(() => { const f = ST.APP.TOOLS.flags()[0], r = ST.APP.TOOLS.results()[0]; return { f: f && { step: f.step, id: f.id, why: f.why }, r: r && r.steps.lefty, b: r && r.build, n: Object.keys(r ? r.steps : {}).length, dev: r && r.device && r.device.model }; });
    ok(st1.f && st1.f.step === 'lefty' && st1.f.why === 'broken' && st1.r && st1.r[0] === 'wrong' && st1.r[1] === 'the toast stayed right' && st1.r[2] === st1.f.id && st1.b === '16' && st1.n === 3 && st1.dev === 'Pixel 6a', 'the flag carries the step id, and the step keeps the flag id and the note');
    ok(await eA(() => /2 of \d+ tried, 1 wrong/.test(document.querySelector('#screen .tsum').innerText) && !!document.querySelector('#screen .tstep[data-step="lefty"] .tag.bad')), 'the page says 2 tried, 1 wrong, and the step shows its tag');
    await aA('tshare');
    ok(await eA(() => /^Google Pixel 6a, Android 14, build 16: 2 of \d+ tried, 1 wrong\. Wrong: Left-handed \(the toast stayed right\)\. Skipped: less motion\./.test(Native.shared)), 'Share results is plain text with the counts: ' + (await eA(() => Native.shared)).slice(0, 120));
    // Redo a step: the newest answer counts.
    await aA('tstep', 'calm|ok'); ok(await eA(() => ST.APP.TOOLS.results()[0].steps.calm[0] === 'ok' && ST.APP.TOOLS.counts().tried === 3), 'a step can be redone');
    await aA('bottle'); await wA(100);
    ok(await eA(() => { const h = JSON.parse(Native.bottles[Native.bottles.length - 1]); return Array.isArray(h.tester) && h.tester[0].build === '16' && h.tester[0].steps.lefty[0] === 'wrong'; }), 'the bottle carries the tester’s results');
    ok(await packNoStamp() === pk, 'the clipboard never changes the town (ST.pack() the same, but for the save stamp)');
    // 25 older builds: 20 are kept, this one among them; and they survive a reload.
    await eA(() => { const l = ST.APP.TOOLS.results(); for (let i = 0; i < 25; i++) l.push({ build: 'old' + i, device: null, at: 1000 + i, steps: { buzz: ['ok', '', null] } }); ST.APP.TOOLS.store.put('tester', l); });
    await aA('tstep', 'roger|ok');
    ok(await eA(() => { const l = ST.APP.TOOLS.results(); return l.length === 20 && l[0].build === '16' && l.some((r) => r.build === 'old24') && !l.some((r) => r.build === 'old0'); }), 'results keep the last 20 builds');
    const kept = await eA(() => { ST.APP.leaving(); return JSON.stringify({ tools: Native.tools, files: { town: Native.files.town, first: Native.files.first }, set: localStorage.getItem('smalltown.settings') }); });
    await pa.addInitScript({ content: 'Object.assign(Native, ' + kept + ');' }); await pa.reload(); await ready();
    ok(await eA(() => ST.APP.S.tester === true && ST.APP.TOOLS.results().length === 20 && ST.APP.TOOLS.results()[0].steps.lefty[1] === 'the toast stayed right'), 'results and the Tester switch survive a reload');
    await aA('wheel', 'more'); await aA('go', 'settings'); await taps(7); await wA(200);
    ok(await eA(() => ST.APP.V.screen === 'tester'), 'once Tester is on, 7 more taps open it');
    await pa.close(); }
  // S1.3-C (Y84): quiet when closed, the plan's deadline, the slow tip, the screen let go, People drawn as you scroll.
  { const t7 = await ev(() => { ST.APP.leaving(); return Native.files.town; });
    const COUNT = 'window.__fired = { iv: 0, raf: 0 }; { const si = window.setInterval, ra = window.requestAnimationFrame;'
      + ' window.setInterval = function (fn, ms) { return si.call(window, function () { window.__fired.iv++; return fn.apply(this, arguments); }, ms); };'
      + ' window.requestAnimationFrame = function (fn) { return ra.call(window, function (t) { window.__fired.raf++; fn(t); }); }; }';
    const p7 = await br.newPage({ viewport: { width: 390, height: 844 } }); p7.on('pageerror', (e) => errors.push(String(e)));
    await p7.addInitScript({ content: PHONE + ';' + COUNT + ';Native.files.town = ' + JSON.stringify(t7) + ';' });
    await p7.goto('http://127.0.0.1:' + PORT + '/index.html');
    const e7 = (f, a) => p7.evaluate(f, a), w7 = (ms) => p7.waitForTimeout(ms);
    const a7 = (a, b) => e7(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    await p7.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'town' && !ST.APP.V.busy, null, { timeout: 60000 });
    await a7('wheel', 'town'); await w7(1500);
    ok(await e7(() => window.__fired.iv > 0 && window.__fired.raf > 0 && (window.Frog || ST.Frog).count() <= 3), 'open on Today: the clock ticks and Roger moves');
    // Hidden: for 5 s no interval and no animation frame fires.
    await e7(() => { window.__hidden = true; document.dispatchEvent(new Event('visibilitychange')); }); await w7(300);
    await e7(() => { window.__fired.iv = 0; window.__fired.raf = 0; }); await w7(5000);
    const quiet = await e7(() => ({ iv: window.__fired.iv, raf: window.__fired.raf, on: ST.APP.timersOn() }));
    ok(!quiet.iv && !quiet.raf && !quiet.on, 'closed: no timer and no animation frame for 5 s (' + JSON.stringify(quiet) + ')');
    await e7(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); }); await w7(2500);
    ok(await e7(() => window.__fired.iv > 0 && window.__fired.raf > 0 && ST.APP.timersOn()), 'back: the clock and Roger start again');
    // Told only by the app (A.leaving, as MainActivity's onPause does): the timers stop too, and A.back starts them.
    await e7(() => { ST.APP.leaving(); }); ok(await e7(() => !ST.APP.timersOn()), 'A.leaving alone stops the timers');
    await e7(() => { ST.APP.back(); }); ok(await e7(() => ST.APP.timersOn()), 'and A.back starts them again');
    // The plan's deadline: a copy that takes 250 ms a day stops after about a second, with what it found by then.
    const pl = await e7(() => {
      const S = ST.APP.S, was = { a: S.alerts, w: S.away }, sd = ST.stepDay, d0 = ST.T.day, n0 = ST.T.eid; S.alerts = true; S.away = 30;
      ST.stepDay = function () { const t = Date.now(); while (Date.now() - t < 250); return sd.apply(this, arguments); };
      const t0 = Date.now(); let r; try { r = ST.APP.plan(t0, true, false, t0 + 1000); } finally { ST.stepDay = sd; S.alerts = was.a; S.away = was.w; }
      return { ms: Date.now() - t0, days: r.days, want: r.want, cut: r.cut, ok: Array.isArray(r.alerts) && r.frames.length > 0, same: ST.T.day === d0 && ST.T.eid === n0 };
    });
    ok(pl.cut && pl.days >= 1 && pl.days < pl.want && pl.ms < 2000 && pl.ok && pl.same, 'a slow plan stops at its deadline with a partial plan, the town untouched (' + JSON.stringify(pl) + ')');
    // The slow tip: behind by more than a fifth for two minutes at a month a minute. Once, and never again.
    const lag = async () => { for (let k = 0; k < 2; k++) { await e7(() => { const SP = ST.APP.SP; SP.t0 = Date.now() - 61000; SP.ticks = 20; SP.ms = 500; SP.days = 1; }); await w7(1300); } };
    await e7(() => { ST.APP.S.slowTip = 0; ST.APP.S.speed = 43200; ST.APP.S.paused = false; }); await a7('wheel', 'town'); await lag(); await w7(200);
    const tip = await e7(() => ({ st: ST.APP.S.slowTip, t: (document.querySelector('#screen .slowcard') || {}).innerText || '', log: ST.APP.TOOLS.speedLog().length }));
    ok(tip.st === 1 && /can’t keep up at a month a minute\. A week a minute will run smoothly\./.test(tip.t) && tip.log >= 2, 'the slow tip shows on Today after two minutes behind (' + tip.t.split('\n')[0] + ')');
    await a7('slowgo', 10080); await w7(100);
    ok(await e7(() => ST.APP.S.slowTip === 2 && ST.APP.S.speed === 10080 && !document.querySelector('#screen .slowcard')), 'its button sets a week a minute and puts it away');
    await e7(() => { ST.APP.S.speed = 43200; }); await lag(); await w7(200);
    ok(await e7(() => ST.APP.S.slowTip === 2 && !document.querySelector('#screen .slowcard')), 'and it never shows again');
    ok(await e7(() => { const S = ST.APP.S, o = [S.slowTip, S.slowAt, S.speed, S.paused]; S.slowTip = 1; S.slowAt = 43200; S.paused = false; S.speed = 1; const a = ST.APP.slowTip(); S.speed = 43200; const b = ST.APP.slowTip(); S.paused = true; const c = ST.APP.slowTip(); [S.slowTip, S.slowAt, S.speed, S.paused] = o; return a === null && b && b.speed === 10080 && c === null; }), 'the tip hides once the clock is already slower or paused');
    await e7(() => { ST.APP.S.speed = 1; });
    // Keep the screen on: let go after 10 idle minutes, back at the next touch.
    await a7('awakeset'); ok(await e7(() => ST.APP.S.awake === true && Native.awake === 'true'), 'Keep the screen on turns the screen on');
    await e7(() => ST.APP.awakeCheck(Date.now() + 601000)); ok(await e7(() => Native.awake === 'false'), 'after 10 minutes with no touch it lets the screen sleep');
    await e7(() => document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); ok(await e7(() => Native.awake === 'true'), 'and the next touch keeps it on again');
    await a7('awakeset');
    // People: the first 40 rows at once, the rest as you scroll.
    await a7('wheel', 'people'); await e7(() => { ST.APP.V.pcap = 400; ST.APP.redraw(); }); await w7(100);
    const pr0 = await e7(() => ({ n: document.querySelectorAll('#screen .list.boxed .row').length, fol: (ST.T.follow || []).length, all: Math.min(400, ST.T.live.length), sent: !!document.querySelector('#screen .lazysent') }));
    for (let k = 0; k < 20; k++) { await e7(() => { const s = document.querySelector('#screen'); s.scrollTop = s.scrollHeight; }); await w7(120); }
    const pr1 = await e7(() => ({ n: document.querySelectorAll('#screen .list.boxed .row').length, sent: !!document.querySelector('#screen .lazysent') }));
    ok(pr0.n <= 30 + pr0.fol && pr0.sent && pr1.n >= pr0.all && !pr1.sent, 'People draws 20 rows first, then the rest as you scroll (' + pr0.n + ', then ' + pr1.n + ' of ' + pr0.all + ')');
    ok(await e7(() => (window.Frog || ST.Frog).count() <= 3), 'still at most three Rogers');
    await p7.close(); }
  // S1.5-A: the desktop browser (no Native) keeps the copy of the day you arrived and the restore points gzipped (D112's
  // smaller browser store); after 10 played years everything stored is under 4.8M characters; Rewind from the gzipped
  // lighter copy is the same town as Rewind from a full copy (founded again in node), and goes on the same for 30 days.
  // Kept close-ups (D112): a past day reads the same after 30 more days, the store keeps at most 200 a town and four
  // towns, an item dropped at the cap is made again from the same anchors, and the town never holds them.
  {
    const pz = await br.newPage({ viewport: { width: 390, height: 844 } }); pz.on('pageerror', (e) => errors.push(String(e)));
    await pz.goto('http://127.0.0.1:' + PORT + '/index.html');
    const ez = (f, a) => pz.evaluate(f, a), wz = (ms) => pz.waitForTimeout(ms);
    const az = (a, b) => ez(([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; document.body.appendChild(el); el.click(); el.remove(); }, [a, b]);
    const settle = () => pz.waitForFunction(() => ST.APP.bigStore.pending() === 0, null, { timeout: 30000 });
    await pz.click('[data-act="startnew"]'); await pz.waitForSelector('#tname'); await pz.fill('#tname', 'Glass Jar'); await pz.click('[data-act="found"]');
    await pz.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'hello' && !ST.APP.V.busy, null, { timeout: 240000 });
    await settle();
    const f0 = await ez(() => ({ gz: /^gz2:/.test(localStorage.getItem('smalltown.first') || ''), n: (localStorage.getItem('smalltown.first') || '').length, seed: ST.T.seed, start: ST.T.start - ST.T.off, day: ST.T.day, native: !!window.Native }));
    ok(!f0.native && f0.gz && f0.n < 1500000, 'in a desktop browser the copy of the day you arrived is kept gzipped (' + f0.n + ' characters)');
    await ez(() => { ST.APP.S.paused = true; });
    // A past day's close-up reads the same after 30 more days, though the town it reads has changed.
    const k1 = await ez(() => { const d = ST.T.day, id = ST.T.live[3]; const a = ST.Z.keep('test:day:' + id, d, () => [ST.T.live.length, JSON.stringify(ST.Z.anchors(ST.T, 'p', id, d).hours)]); for (let i = 0; i < 30; i++) ST.stepDay(); const b = ST.Z.keep('test:day:' + id, d, () => [ST.T.live.length, 'x']); return { same: JSON.stringify(a) === JSON.stringify(b), a: a }; });
    ok(k1.same, 'a kept close-up of a past day reads the same after 30 more days');
    // The real one (S1.5-C): yesterday's whole day for someone grown up, opened, then 30 days played, then opened again.
    const dayText = () => ez(() => Array.prototype.map.call(document.querySelectorAll('.dstrip .drow'), (e) => e.textContent).join('|'));
    const dId = await ez(() => { const T = ST.T, p = T.live.map((i) => T.P[i]).find((q) => T.day - q.b > 30 * 365.25 && q.job) || T.P[T.live[0]]; ST.APP.go('dayof', p.id + ':' + (T.day - 1)); return p.id + ':' + (T.day - 1); });
    const dt1 = await dayText();
    await ez(() => { ST.APP.tab('town'); for (let i = 0; i < 30; i++) ST.stepDay(); ST.Z.clear(); });
    await ez((a) => { ST.APP.go('dayof', a); }, dId); const dt2 = await dayText(); await ez(() => { ST.APP.tab('town'); });
    ok(dt1.length > 20 && dt1 === dt2, 'a day strip of a day gone by reads the same after 30 more days (' + dt1.split('|').length + ' rows)' + (dt1 === dt2 ? '' : ': ' + dId + ' “' + dt1.split('|').filter((r, i) => r !== dt2.split('|')[i]).join(' | ') + '” became “' + dt2.split('|').filter((r, i) => r !== dt1.split('|')[i]).join(' | ') + '”'));
    const cap = await ez(() => {
      const T = ST.T, Z = ST.Z, ZK = ST.ZK, id = T.live[5], d0 = T.day - 25, mk = (d) => () => [JSON.stringify(Z.anchors(T, 'p', id, d).hours), Z.pick(['a', 'b', 'c'], 'fill', id, d)];
      const first = Z.keep('test:cap0', d0, mk(d0)); for (let i = 1; i <= 230; i++) Z.keep('test:cap' + i, d0 + (i % 20), mk(d0 + (i % 20)));
      const n = ZK.count(), gone = !ZK.d[ZK.key].items.some((x) => x[0] === 'test:cap0'), again = Z.keep('test:cap0', d0, mk(d0));
      ['a:1', 'b:2', 'c:3', 'd:4', 'e:5'].forEach((k, i) => { ZK.d[k] = { u: -10 + i, items: [] }; }); ZK.open(T);
      return { n: n, gone: gone, anchors: again[0] === first[0], towns: Object.keys(ZK.d).length, mine: !!ZK.d[ZK.key], inTown: Object.keys(T).some((k) => /^z/i.test(k)) };
    });
    await ez((d) => { ST.Z.keep('test:first', d, () => [ST.T.live.length]); }, f0.day);
    ok(cap.n === 200 && cap.gone && cap.anchors, 'the store keeps at most 200 close-ups a town, drops the least recently read, and one opened again is made from the same anchors');
    ok(cap.towns === 4 && cap.mine && !cap.inTown, 'kept close-ups for at most four towns, none of them inside the town');
    // Ten played years, a restore point, and the whole store stays under 4.8M characters. (4.8M from
    // S8 and S9: 4.13M and 4.55M read on two random towns, a browser holds about 5.2M and the phone saves files; the owner's
    // "I'm not too worried about speed and size". 4M until S5: the store swung
    // 3.6M to 4.1M by the town founded, and S5's towns, where a broken hip mends, keep more of their old; a desktop
    // browser's store holds about 5.2M characters, and the phone saves files, not this store.)
    for (let y = 0; y < 10; y++) await ez(() => { for (let i = 0; i < 365; i++) ST.stepDay(); });
    await ez(() => { ST.Z.keep('test:after', ST.T.day, () => [1]); ST.APP.saveTown(); ST.APP.point('test'); }); await settle();
    const tot = await ez(() => { let n = 0; const by = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), m = k.length + (localStorage.getItem(k) || '').length; n += m; const g = k.indexOf('smalltown.keep.') === 0 || k.indexOf('smalltown.tools.') === 0 ? k.replace(/\.[^.]*$/, '') : k; by[g] = (by[g] || 0) + m; } const pts = ST.APP.kept().pts; return { by: JSON.stringify(by), n: n, town: (localStorage.getItem('smalltown.town') || '').length, pt: pts.length && /^gz2:/.test(localStorage.getItem('smalltown.keep.' + pts[0].id) || '') }; });
    ok(tot.n < 4800000 && tot.pt, 'after 10 played years the browser holds ' + tot.n + ' characters (under 4.8M; the town itself ' + tot.town + '), and the restore point is gzipped ' + tot.by);
    ok(await ez(() => { const s = ST.packLight() + '’é"x', v = ST.APP.squeeze(s), w = localStorage.getItem('smalltown.town'), j = JSON.stringify({ a: '’é', b: 'x' }); return JSON.stringify(JSON.parse(ST.APP.unsqueeze(ST.APP.squeeze(j)))) === j && v.length < s.length * 0.52 && /^two:/.test(w) && JSON.parse(ST.APP.unsqueeze(w)).P.length === ST.T.P.length && ST.APP.unsqueeze('{"a":1}') === '{"a":1}'; }), 'the town is kept two letters to a character, opens the same, and a plain save still opens');
    await az('reset2', 'rewind');
    await pz.waitForFunction((d) => ST.T && ST.T.day === d && ST.APP.V.screen === 'town' && !ST.APP.V.busy, f0.day, { timeout: 60000 });
    ok(await ez(() => { const x = ST.ZK.d[ST.ZK.key].items; return !x.some((i) => i[0] === 'test:after' || i[0] === 'test:cap230') && x.some((i) => i[0] === 'test:first'); }), 'Rewind drops the kept close-ups after the first day, and keeps the first day\'s');
    const pz1 = await ez(() => { ST.APP.S.paused = true; for (let i = 0; i < 30; i++) ST.stepDay(); const o = JSON.parse(ST.packLight()); ST.PLAYERKEYS.concat(['rd']).forEach((k) => { delete o[k]; }); return JSON.stringify(o); });
    const node = require('child_process').execFileSync(process.execPath, ['-e', `
      global.window = global; const fs = require('fs');
      ['data', 'yard', 'sim1', 'sim2', 'sim3', 'sim4', 'sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18', 'view', 'view2'].filter((f) => fs.existsSync(${JSON.stringify(SRC)} + '/' + f + '.js')).forEach((f) => require(${JSON.stringify(SRC)} + '/' + f + '.js'));
      const T = ST.newTown(${f0.seed}, ${f0.start}, 'Glass Jar'); T.sim = ST.SIM; ST.coarse = true; ST.runTo(T.start - 1); ST.coarse = false; ST.stepDay();
      ST.unpack(ST.pack()); for (let i = 0; i < 30; i++) ST.stepDay(); const o = JSON.parse(ST.packLight()); ST.PLAYERKEYS.concat(['rd']).forEach((k) => { delete o[k]; }); process.stdout.write(JSON.stringify(o));`], { maxBuffer: 64 << 20 }).toString();
    ok(pz1 === node, 'Rewind from the gzipped lighter copy is the same town as from a full copy, 30 days on (' + pz1.length + ' / ' + node.length + ' characters)');
    // A kept town takes its copy of the day you arrived with it (copied aside, still gzipped, when the next town's copy
    // takes its place) and gets it back when you switch to it again.
    const fa = await ez(() => ({ k: ST.APP.firstKey(), v: localStorage.getItem('smalltown.first') }));
    await az('keepnew2'); await pz.waitForFunction(() => ST.APP.V.screen === 'welcome', null, { timeout: 10000 });
    await pz.click('[data-act="startnew"]'); await pz.waitForSelector('#tname'); await pz.fill('#tname', 'Second Jar'); await pz.click('[data-act="found"]');
    await pz.waitForFunction(() => window.ST && ST.T && ST.APP.V.screen === 'hello' && !ST.APP.V.busy, null, { timeout: 240000 }); await settle();
    const fb = await ez((k) => { const o = ST.APP.kept(), n = 'smalltown.keep.first-' + k.replace(/[^0-9A-Za-z-]/g, '_'); return { aside: localStorage.getItem(n), f: !!o.f[k], id: (o.towns.find((e) => e.k === k) || {}).id, now: localStorage.getItem('smalltown.first') }; }, fa.k);
    ok(fb.f && fb.aside === fa.v && fb.now !== fa.v && /^gz2:/.test(fb.now), 'keeping a town and founding another puts its gzipped first day aside');
    await az('towngo2', fb.id); await pz.waitForFunction((k) => ST.APP.firstKey() === k && !ST.APP.V.busy, fa.k, { timeout: 30000 }); await settle();
    // (The copy comes back a moment after the town does: wait for it, up to 30 seconds.)
    ok(await pz.waitForFunction((f) => ST.APP.S.first === f.k && localStorage.getItem('smalltown.first') === f.v, fa, { timeout: 30000 }).then(() => true, () => false), 'and switching back to it brings that copy back for Rewind');
    await pz.close();
  }
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await br.close(); srv.close();
  console.log(fails ? fails + ' problems' : 'All app checks passed.');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
