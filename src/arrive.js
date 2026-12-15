// Small Town: arriving and meeting the town. The start screen and the name step under a night sky (E32), the screen
// where sixty years are written while the town builds itself (E39), the hello at the end, and Meet the town: a deck of
// cards, home by home or the twelve who matter most first (E13), with Roger linking people (E6), goals on the bar (E41),
// a Jump sheet (E22) and an end card.
// Display only and safe in node: no document, no dice, no clock. fx.js moves the cards and grows the skyline; app.js
// keeps the place in the deck (S.decks) and wires the buttons (startnew, found, meet, deck, deckjump, jumpsheet,
// unlock, meetskip).
(function (ST) {
  'use strict';
  const UI = ST.UI, LOOK = ST.LOOK, W = ST.W, esc = LOOK.esc, icon = LOOK.icon, face = LOOK.face;
  const P = (id) => ST.P(id);
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const rogerOn = (A) => !(A && A.S && A.S.roger === false);
  const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const numw = (n) => (n < NUMW.length ? NUMW[n] : String(n));
  const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());
  const pct = (x) => Math.round(x * 1000) / 10;

  // ---------- the night sky (E32): moon, stars from ST.hash, two slow mists ----------
  UI.sky = (o) => {
    o = o || {}; let st = '';
    for (let i = 0; i < 40; i++) {
      const x = pct(ST.hash(i, 7)), y = pct(ST.hash(i, 8) * 0.56), s = 1 + Math.round(ST.hash(i, 9) * 2), d = Math.round(ST.hash(i, 10) * 60) / 10;
      st += '<i style="left:' + x + '%;top:' + y + '%;--s:' + s + 'px;--d:-' + d + 's"></i>';
    }
    return '<div class="nightsky' + (o.cls ? ' ' + o.cls : '') + '" aria-hidden="true"><div class="moon"></div><div class="stars">' + st + '</div><div class="mist m1"></div><div class="mist m2"></div></div>';
  };

  // ---------- the town at night, built from the real town (E39) ----------
  // Houses rise with the town's homes (about one roof for every four), windows light with its people, the mill smokes
  // while it runs. Which slots fill first and which windows are lit come from ST.hash, so the same town always looks the
  // same. o: { id (unique per screen), fade (false: no fade at the foot), all (every window lit), empty (no houses yet),
  // houses, lit (0 to 1, to set them directly) }. fx.js draws it again as the years go by.
  const SLOTS = 32;
  const SLOT = []; for (let s = 0; s < SLOTS; s++) SLOT.push({ s: s, r: ST.hash(s, 11, 5) });
  SLOT.slice().sort((a, b) => a.r - b.r).forEach((x, i) => { SLOT[x.s].rank = i; });
  UI.skylineCounts = (T, o) => {
    o = o || {};
    const homes = T ? T.H.filter((h) => !h.gone && h.m.some((id) => T.live.indexOf(id) >= 0)).length : 0;
    const houses = o.houses != null ? o.houses : o.empty ? 2 : T ? Math.max(3, Math.min(SLOTS, Math.ceil(homes / 4.2))) : 26;
    const lit = o.all ? 1 : o.lit != null ? o.lit : T ? Math.max(0.3, Math.min(0.92, 0.3 + 0.62 * T.live.length / 360)) : 0.7;
    return { homes: homes, houses: houses, lit: lit };
  };
  UI.skyline = (T, o) => {
    o = o || {}; const id = esc(o.id || 's'), n = UI.skylineCounts(T, o);
    const word = T && T.name ? esc(T.name.split(' ')[0].toUpperCase().slice(0, 10)) : '';
    const smoke = !T || (T.millId != null && !(T.flags && T.flags.millClosed));
    const win = (x, y, w, h, on) => '<rect class="win' + (on ? '' : ' off') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1"/>';
    // the mill's own windows
    let mill = ''; [[262, 134], [276, 134], [290, 134], [304, 134], [262, 150], [276, 150], [290, 150], [304, 150]].forEach((w, i) => { mill += win(w[0], w[1], 6, 7, smoke && ST.hash(i, 21, 3) < n.lit + 0.1); });
    // houses, back row first so the front row stands before it
    const back = [], front = [];
    SLOT.forEach((x) => {
      if (x.rank >= n.houses) return;
      const s = x.s, row = s % 2, k = row ? 0.82 : 1, base = row ? 188 : 200;
      const cx = Math.round(((s + 0.5) * 400 / SLOTS + (ST.hash(s, 3, 1) - 0.5) * 7) * 10) / 10;
      const w = Math.round((18 + ST.hash(s, 4, 1) * 8) * k), wall = Math.round((13 + ST.hash(s, 5, 1) * 9) * k), roof = Math.round((7 + ST.hash(s, 6, 1) * 4) * k);
      const x0 = Math.round(cx - w / 2), x1 = x0 + w, top = base - wall, wins = w > 19 ? 2 : 1;
      let g = '<g class="house" data-h="' + x.rank + '"><path d="M' + x0 + ' ' + base + 'V' + top + 'L' + Math.round(cx) + ' ' + (top - roof) + 'L' + x1 + ' ' + top + 'V' + base + 'Z"/>';
      for (let j = 0; j < wins; j++) { const wx = wins === 1 ? Math.round(cx - 2) : Math.round(x0 + 4 + j * (w - 12)); g += win(wx, top + 4, 4, 5, ST.hash(s, j, 13) < n.lit); }
      (row ? back : front).push(g + '</g>');
    });
    // street lamps, glowing warm
    let lamps = ''; [34, 118, 204, 286, 368].forEach((x, i) => { lamps += '<g class="lamp"><circle cx="' + x + '" cy="186" r="9" fill="url(#lampg' + id + ')"/><rect x="' + (x - 0.6) + '" y="186" width="1.2" height="14" fill="#0d2219"/><circle cx="' + x + '" cy="186" r="1.6" fill="#f6d79a"/></g>'; });
    return '<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true" data-houses="' + n.houses + '">'
      + '<defs><radialGradient id="glow' + id + '" cx=".66" cy=".86" r=".6"><stop offset="0" stop-color="#3aa56d" stop-opacity=".5"/><stop offset=".5" stop-color="#1d6a44" stop-opacity=".18"/><stop offset="1" stop-color="#0b2a1c" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="lampg' + id + '"><stop offset="0" stop-color="#f6d79a" stop-opacity=".55"/><stop offset="1" stop-color="#f6d79a" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="fade' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#050b08" stop-opacity="0"/><stop offset="1" stop-color="#050b08" stop-opacity="' + (o.fade === false ? 0 : 1) + '"/></linearGradient></defs>'
      + '<rect width="400" height="200" fill="url(#glow' + id + ')"/>'
      + '<path d="M0 150 Q60 128 120 140 T240 132 T340 128 T400 136 V200 H0Z" fill="#0a1c14"/>'
      + '<g fill="#0e261b"><path d="M52 150 L58 108 H62 L56 150Z M84 150 L78 108 H74 L80 150Z"/><rect x="54" y="92" width="28" height="18" rx="3"/><path d="M52 93 Q68 80 84 93Z"/></g>'
      + (word ? '<text x="68" y="104" text-anchor="middle" font-family="Manrope, sans-serif" font-weight="800" font-size="5.5" fill="#173826" letter-spacing=".6">' + word + '</text>' : '')
      + '<g fill="#0f281d"><path d="M186 182 V138 L198 124 L210 138 V182Z"/><path d="M196 124 L198 96 L200 124Z"/></g>'
      + '<g fill="#10291e"><path d="M248 182 V126 L262 118 V126 L276 118 V126 L290 118 V126 L304 118 V126 L318 118 V182Z"/><rect x="322" y="70" width="9" height="112"/></g>'
      + (smoke ? '<g class="smoke" fill="#24493a" opacity=".5"><circle cx="327" cy="62" r="5"/><circle cx="334" cy="54" r="6.5"/><circle cx="343" cy="45" r="8"/></g>' : '')
      + mill
      + '<g class="houses back" fill="#123222">' + back.join('') + '</g>'
      + '<g fill="#0b2118"><path d="M66 200 L76 170 L86 200Z"/><path d="M72 186 L80 160 L88 186Z"/><path d="M166 200 L176 172 L186 200Z"/><path d="M330 200 L338 176 L346 200Z"/></g>'
      + lamps
      + '<g class="houses front" fill="#0f2a1d">' + front.join('') + '</g>'
      + '<rect x="0" y="196" width="400" height="4" fill="#07120d"/><rect width="400" height="200" fill="url(#fade' + id + ')"/></svg>';
  };

  // ---------- Roger in a slot of his own, with his words in a bubble beside or above him ----------
  // With Roger switched off the words stay, as plain text.
  const rogerSay = (A, key, size, pose, line, cls, bust) => {
    if (!rogerOn(A)) return line ? '<p class="arrive-said plain">' + esc(line) + '</p>' : '';
    const slot = '<div class="roger" data-frog="' + esc(key) + '" data-size="' + size + '" data-pose="' + esc(pose) + '"' + (bust ? ' data-bust="1"' : '') + ' data-keep="frog:' + esc(key) + '"' + (line ? ' data-line="' + esc(line) + '"' : '') + '>'
      + (ST.Frog ? ST.Frog.still(pose, size, bust ? { bust: true } : null) : '') + '</div>';
    // A tap on Roger here: he tips his hat (app.js, act hi).
    return '<div class="arrive-roger' + (cls ? ' ' + cls : '') + '">' + (line ? '<div class="arrive-said" data-keep="said:' + esc(key) + '">' + esc(line) + '</div>' : '')
      + '<button type="button" class="rhi" data-act="hi" data-arg="' + esc(key) + '" aria-label="Roger">' + slot + '</button></div>';
  };
  UI.rogerSay = rogerSay;

  // ---------- the start screen and the name step (E7, E32) ----------
  // V.wstep: 'name' for the name step; anything else is the start. Start: "Found a new town" (startnew) and the other
  // ways in (the town you just left, kept towns, a file, a code, restore points). Name: input#tname and Found (found).
  UI.welcome = (A) => {
    const V = A.V, k = A.kept ? A.kept() : { pts: [], towns: [] };
    if (V.wstep === 'name') {
      return UI.sky() + '<section class="arrive aname">'
        + '<div class="atop">' + btn('startnew', 'start', 'rb', icon('back'), 'Back') + '<div class="eyebrow">Step 1 of 2</div></div>'
        + '<h1 class="t-h1">Name your town</h1>'
        + '<div class="adesk"><div class="skyline">' + UI.skyline(null, { id: 'n', houses: 14, lit: 0.5 }) + '</div>' + rogerSay(A, 'welcome', 170, 'tiphat', 'What shall we call the place?') + '</div>'
        + '<div class="namefield"><label for="tname">Town name</label><input id="tname" class="inp" value="Harlow Creek" maxlength="22" autocomplete="off" spellcheck="false"></div>'
        + btn('found', null, 'btn primary block', 'Write its history')
        + '<p class="hint">Sixty years get written before you arrive. It takes about half a minute.</p></section>';
    }
    let h = UI.sky() + '<section class="arrive astart">'
      + '<div class="brand"><div class="eyebrow">A town that lives on your phone</div><h1 class="t-display">Small Town</h1>'
      + '<p>About three hundred people, sixty years of history, and nobody is scripted. You just watch.</p></div>'
      + (V.brokenSave ? '<div class="note">Your saved town couldn’t be opened by this version of the app. It is kept safe on the phone, and founding a new town won’t delete it.</div>' : '')
      + '<div class="astage"><div class="skyline">' + UI.skyline(null, { id: 'w', fade: false }) + '</div>' + rogerSay(A, 'welcome', 170, 'wave', 'Hi, I’m Roger. I’ll show you around.') + '</div>'
      + '<div class="actions">' + btn('startnew', null, 'btn primary block', 'Found a new town') + '</div>';
    const rows = [];
    if (V.oldName) rows.push(LOOK.row({ act: 'keepold', icon: 'back', title: 'Go back to ' + esc(V.oldName), sub: 'The town you just left' }));
    k.towns.filter((e) => e.id !== V.keptId).forEach((e) => rows.push(LOOK.row({ act: 'towngo', arg: e.id, icon: 'home', title: 'Go back to ' + esc(e.name), sub: 'Kept town · ' + ST.dateAt(e.day, e.off) + ' · ' + (e.pop || 0) + ' people' })));
    rows.push(LOOK.row({ act: 'fileopen', icon: 'paper', title: 'Open a town from a file' }));
    rows.push(LOOK.row({ act: 'go', arg: 'code', icon: 'flag', title: 'Found a town from a code', sub: 'The same town someone else has' }));
    if (k.pts.length) rows.push(LOOK.row({ act: 'go', arg: 'towns', icon: 'clock', title: 'Restore points', sub: k.pts.length + ' kept on this phone' }));
    return h + LOOK.label('Other ways in') + '<div class="list boxed">' + rows.join('') + '</div></section>';
  };

  // ---------- while the past is written, caught up or skipped ----------
  // app.js fills #fyear, #fbar and #fline as it goes; fx.js rolls the year and grows the skyline in #fsky.
  UI.founding = (A) => {
    const V = A.V, fresh = /^Founding/.test(V.feye || ''), T = fresh ? null : ST.T;
    return UI.sky() + '<section class="arrive awrite">'
      + '<div class="atop centre"><div class="eye">' + esc(V.feye || '') + '</div></div>'
      + '<div class="bigyear num" id="fyear">' + (V.fyear || '') + '</div><div class="prog"><i id="fbar" style="width:' + (V.fpct || 0) + '%"></i></div>'
      + '<div class="adesk"><div class="skyline" id="fsky">' + UI.skyline(T, { id: 'f', empty: fresh }) + '</div>' + rogerSay(A, 'founding', 150, 'think', null) + '</div>'
      + '<p id="fline">' + esc(V.fline || 'The first families are arriving.') + '</p></section>';
  };

  // ---------- the hello at the end of founding ----------
  UI.hello = (A) => {
    const T = ST.T, y = ST.ymd(T.day).y, homes = W.deckOrder(A.now()).starts.length, n = T.live.length;
    return UI.sky() + '<section class="arrive ahello">'
      + '<div class="head"><div class="htext"><div class="eye">Day one in ' + esc(T.name) + '</div></div></div>'
      + '<div class="astage"><div class="skyline">' + UI.skyline(T, { id: 'h', all: true, fade: false }) + '</div>' + rogerSay(A, 'hello', 170, 'cheer', 'All sixty years, written. Want to meet them?') + '</div>'
      + '<h1 class="t-h1">' + esc(T.name) + ', ' + y + '.</h1>'
      + '<p class="lead"><b class="num gold">' + n + '</b> people live here, in <b class="num gold">' + homes + '</b> homes, with sixty years of history behind them.</p>'
      + '<div class="actions">' + btn('meet', 'top', 'btn primary block', 'Meet the 12 who matter most')
      + btn('meet', 'all', 'btn ghost block', 'Meet everyone, home by home')
      + btn('meetskip', null, 'btn text', 'Skip for now') + '</div></section>';
  };

  // ---------- the deck: where you are ----------
  // V.deck: { mode: 'top' | 'all', idx, order (frozen when the deck opens), end }. Progress is kept per town in
  // S.decks[A.firstKey()]: { seen (the cards really seen, as ranges), met (how many), at (current card), done, ask,
  // cheered (last goal cheered) }.
  const topOrder = (now) => {
    const all = W.deckOrder(now), home = {}; all.cards.forEach((c) => { home[c.id] = c.home; });
    return { cards: W.whoMatters(now, 12).map((id) => ({ id: id, h: P(id).hh, i: 0, n: 1, home: home[id] != null ? home[id] : -1 })), starts: all.starts, top: true };
  };
  UI.deckProgress = (A) => { const key = A.firstKey ? A.firstKey() : ''; return ((A.S && A.S.decks) || {})[key] || {}; };
  UI.deckState = (A) => {
    const V = A.V, now = A.now(), d = V.deck || {}, mode = d.mode === 'top' ? 'top' : 'all', pr = UI.deckProgress(A);
    const order = d.order || (mode === 'top' ? topOrder(now) : W.deckOrder(now)), N = order.cards.length;
    let idx = d.idx != null ? d.idx : mode === 'top' ? 0 : pr.at || 0; idx = Math.max(0, Math.min(N - 1, idx | 0));
    const met = mode === 'top' ? idx + 1 : W.deckMet({ seen: W.deckSee(W.deckSeen(pr), idx) });
    return { mode: mode, order: order, cards: order.cards, N: N, idx: idx, met: met, pr: pr, end: !!d.end || !N };
  };
  const homeOf = (c) => (c.h >= 0 ? ST.T.H[c.h] : null);

  // One card. o: { k (its place in the deck), d (0 on top, 1 and 2 behind), quote, mode }.
  // The secret shows as sealed bars until unlock (E36); its words are not in the page until then.
  UI.deckCard = (A, id, o) => {
    o = o || {}; const T = ST.T, now = A.now(), p = P(id); if (!p) return '';
    const age = ST.age(p, now.day), ap = W.ageParts(p, now.day), little = age < 5, m = W.mood(p);
    const mood = age < 1 ? 'New baby' : little ? 'Little one' : m.word, ring = little ? '#a8df7e' : LOOK.moodColor(m);
    const fam = W.famLine(p), fol = (T.follow || []).indexOf(p.id) >= 0, h = p.hh >= 0 ? T.H[p.hh] : null, street = W.hhStreet(h);
    const traits = little ? [] : ST.traitWords(p).filter((t) => t !== mood).map((t) => (t === 'Keeps to themself' ? (p.sex === 'f' ? 'Keeps to herself' : 'Keeps to himself') : t)).slice(0, 3);
    const snap = W.cache('snap:' + now.hour, () => ST.snapshot(now)), rn = W.rightNow(p, now, snap);
    // Their news, when it names them (or says how they are); otherwise what they are doing now. Someone else's wedding
    // is not what this person is doing right now.
    const own = rn.why && (rn.why.indexOf(p.fn) >= 0 || /^(Still grieving|Grieving|Sober now|Separated|Divorced)\. |^Hasn’t forgiven /.test(rn.why));
    const right = (own ? rn.why : rn.line) || ST.jobLine(p) + '.';
    const sec = W.secretList(now).filter((s) => s.id === p.id).sort((a, b) => b.w - a.w)[0];
    const open = sec && A.V.open && A.V.open[sec.key];
    const q = o.quote != null ? o.quote : W.quoteFor(p);
    const d = o.d || 0, style = d ? ' style="transform:translateY(' + d * 12 + 'px) scale(' + (1 - d * 0.05) + ');opacity:' + (d > 1 ? 0.55 : 1) + ';z-index:' + (10 - d) + '"' : ' style="z-index:10"';
    let s = '<article class="pcard' + (d ? ' back' : '') + '" data-k="' + (o.k != null ? o.k : '') + '" data-id="' + p.id + '" data-d="' + d + '"' + (d ? ' aria-hidden="true"' : '') + ' aria-label="' + esc(ST.full(p)) + '"' + style + '>'
      + '<span class="stamp' + (fol ? ' on' : '') + '">' + icon('heart', 'xs heart-fill') + 'Following</span>'
      + '<div class="pc-body">'
      + '<div class="pc-top">' + face(p, 112, { cls: 'big' }).replace(/--mood:[^;"]*/, '--mood:' + ring)
      + '<div class="pc-age"><div class="n num">' + esc(ap.n) + '</div><div class="u">' + esc(ap.u) + '</div><div class="pc-mood"><i style="--mood:' + ring + '"></i>' + esc(mood) + '</div></div></div>'
      + '<h2>' + esc(ST.nameOf(p)) + '</h2><div class="job">' + esc(ST.jobLine(p)) + (LOOK.roleTags(p, ST.jobLine(p)) ? ' ' + LOOK.roleTags(p, ST.jobLine(p)) : '') + '</div>'
      + '<div class="fam">' + (fam.ids.length ? '<span class="famfaces">' + fam.ids.map((x) => face(P(x), 28)).join('') + '</span>' : '') + '<span class="t">' + esc(fam.plain) + '</span></div>'
      + (traits.length ? '<div class="traits">' + traits.map((t) => '<span class="trait">' + esc(t) + '</span>').join('') + '</div>' : '<p class="little">' + esc(little ? W.littleLine(p) : 'Hard to read, this one.') + '</p>')
      + '<div class="now"><span class="t-label">Right now</span><p>' + esc(right) + '</p></div>';
    if (sec) {
      if (open) s += '<div class="secret open">' + icon('lock', 'sm') + '<p><span class="t-label">Only you know</span>' + esc(sec.text) + '</p></div>';
      else {
        const bars = [0, 1, 2].slice(0, 2 + (ST.hash(p.id, 3, 7) < 0.5 ? 1 : 0)).map((i) => '<i style="width:' + Math.round(48 + ST.hash(p.id, i, 9) * 46) + '%"></i>').join('');
        s += btn('unlock', sec.key, 'secret sealed', icon('lock', 'sm') + '<span class="sbody"><span class="t-label">Only you know</span><span class="bars">' + bars + '</span><span class="sh">' + esc(W.first(p)) + ' has a secret. Tap to see.</span></span>', 'See ' + W.first(p) + '’s secret');
      }
    }
    s += (q ? '<p class="quote">“' + esc(q) + '”</p>' : '') + '<div class="more-fade" aria-hidden="true"><span>More on the full page</span></div></div>'
      + '<div class="foot"><span class="street">' + icon('home', 'xs') + '<span>' + esc(cap(street) || 'No fixed home') + '<i class="orig"> · ' + esc(ST.originLine(p)) + '</i></span></span>'
      + btn('person', p.id, 'link', 'Full page') + '</div></article>';
    return s;
  };

  // The whole deck screen: a top bar, the bar with its goals, the counters, three cards (the rest are made as you go),
  // Roger's strip under the cards (never over them) and Back, Follow and Next.
  const HINT = 'Swipe either way for the next person. Swipe up to follow.';
  UI.deck = (A) => {
    const st = UI.deckState(A); if (st.end) return UI.deckEnd(A, st);
    const T = ST.T, V = A.V, now = A.now(), cards = st.cards, N = st.N, idx = st.idx, c = cards[idx], p = P(c.id), h = homeOf(c);
    const quotes = W.deckQuotes(cards), fol = (T.follow || []).indexOf(p.id) >= 0;
    const homes = st.order.starts.length, homeN = c.home >= 0 ? c.home + 1 : 0;
    // the progress bar, with the goals marked from the start (E41)
    const marks = st.mode === 'top' ? '' : W.MILESTONES.filter((m) => m < N).map((m) => '<span class="mark' + (st.met >= m ? ' hit' : '') + '" style="left:' + pct(m / N) + '%" data-m="' + m + '"><b class="num">' + m + '</b></span>').join('');
    const count = st.mode === 'top' ? '<span>The twelve who matter most</span><span>Person <b class="num">' + (idx + 1) + '</b> of ' + N + '</span>'
      : '<span>Home <b class="num">' + homeN + '</b> of ' + homes + '</span><span>Person <b class="num">' + (idx + 1) + '</b> of ' + N + '</span>';
    const recent = cards.slice(Math.max(0, idx - 12), idx).map((x) => x.id).reverse();
    // What app.js has Roger say on this card (a follow, a goal reached) comes before his own line.
    const over = V.deckSay && V.deckSay.k === idx && V.deckSay.mode === st.mode ? V.deckSay : null;
    const line = over || W.deckSay(p, idx, st.met, { cards: cards, mode: st.mode, cheered: st.pr.cheered || 0, recent: recent });
    let stack = '';
    for (let d = 2; d >= 0; d--) if (idx + d < N) stack += UI.deckCard(A, cards[idx + d].id, { k: idx + d, d: d, quote: quotes[cards[idx + d].id] || '' });
    const said = line ? line.text : '';
    const strip = rogerOn(A)
      ? '<div class="dsay">' + '<div class="dfrog">' + '<div class="roger" data-frog="deck" data-size="96" data-pose="' + esc(line ? line.pose : 'idle') + '" data-bust="1" data-keep="frog:deck">' + (ST.Frog ? ST.Frog.still(line ? line.pose : 'idle', 96, { bust: true }) : '') + '</div></div>'
        + '<p class="dline" aria-live="polite">' + (said ? '<span class="said' + (line.milestone ? ' goal' : '') + '">' + esc(said) + '</span>' : '<span class="hint">' + HINT + '</span>') + '</p></div>'
      : '<div class="dsay plain"><p class="dline" aria-live="polite">' + (said ? '<span class="said plain">' + esc(said) + '</span>' : '<span class="hint">' + HINT + '</span>') + '</p></div>';
    return '<section class="deck' + (st.mode === 'top' ? ' top' : '') + '" data-mode="' + st.mode + '" data-idx="' + idx + '" data-n="' + N + '">'
      + '<div class="head">' + btn('jumpsheet', null, 'btn small ghost', icon('list', 'sm') + 'Jump') + '<div class="htext"><div class="eye">Meet the town</div></div>' + btn('deck', 'done', 'btn text', 'Done for now') + '</div>'
      + '<div class="dprog"><div class="dbar"><div class="dtrack"><i style="transform:scaleX(' + Math.round((idx + 1) / N * 1000) / 1000 + ')"></i></div>' + marks + '</div>'
      + '<div class="dcount">' + count + '</div></div>'
      + '<div class="dhh"><span class="h">' + esc(h ? W.hhName(h) : 'No fixed home') + (h && W.hhStreet(h) ? ', ' + esc(/^the /.test(W.hhStreet(h)) ? 'on ' + W.hhStreet(h) : W.hhStreet(h)) : '') + (c.n > 1 ? ' <span>· ' + (c.i + 1) + ' of ' + c.n + ' here</span>' : '') + '</span></div>'
      + '<div class="stack">' + stack + '</div>'
      + strip
      + '<div class="dctrl">' + btn('deck', 'prev', 'round', icon('arrowL'), 'Back one person').replace('<button', idx === 0 ? '<button aria-disabled="true"' : '<button')
      + btn('deck', 'follow', 'btn ' + (fol ? 'following' : 'primary') + ' dfollow', icon('heart', fol ? 'heart-fill' : '') + '<span>' + (fol ? 'Following' : 'Follow') + '</span>')
      + btn('deck', 'next', 'round', icon('arrowR'), 'Next person') + '</div></section>';
  };

  // ---------- the end of the deck ----------
  UI.deckEnd = (A, st) => {
    st = st || UI.deckState(A); const T = ST.T, fl = (T.follow || []).map(P).filter((p) => p && ST.here(p)), top = st.mode === 'top';
    const faces = fl.length ? '<div class="faces">' + fl.slice(0, 12).map((p) => btn('person', p.id, 'fbtn', face(p, 48), ST.full(p))).join('') + (fl.length > 12 ? '<span class="more num">+' + (fl.length - 12) + '</span>' : '') + '</div>' : '';
    // Skipped to the end (Jump to the end): nobody is called met who wasn't.
    const skip = !!(A.V.deck && A.V.deck.skip);
    const line = skip ? (top ? 'Skipped to the end. The rest of the twelve are still here.' : 'Skipped to the end. Everyone you haven’t met is still here.')
      : top ? 'Those are the twelve. The rest of the town is waiting.' : 'Now you know the whole town.';
    const title = skip ? 'The rest can wait' : top ? 'The twelve who matter most' : 'That’s everyone.';
    const past = UI.pastDoors ? UI.pastDoors(A) : '';
    return '<section class="dend' + (top ? ' top' : '') + '">'
      + '<div class="head"><div class="htext"><div class="eye">Meet the town</div></div></div>'
      + rogerSay(A, 'deckend', 150, 'cheer', line, 'centre')
      + '<h1 class="t-h1">' + title + '</h1>'
      + '<p class="lead"><b class="num gold">' + st.N + '</b> people. ' + (fl.length ? 'You follow ' + numw(fl.length) + '. Their news comes first on Today.' : 'You don’t follow anyone yet, and that is fine.') + '</p>'
      + faces
      + '<div class="actions">' + (top ? btn('meet', 'all', 'btn primary block', 'Meet everyone, home by home') + btn('wheel', 'town', 'btn ghost block', 'Go to Today') : btn('wheel', 'town', 'btn primary block', 'Go to Today')) + '</div>'
      + (past ? '<div class="dpast">' + past + '</div>' : '')
      + '</section>';
  };

  // ---------- the Jump sheet (E22): every home in deck order, "Card 13" or a tick once everyone there is met ----------
  UI.jumpSheet = (A) => {
    const st = UI.deckState(A), all = st.mode === 'top' ? W.deckOrder(A.now()) : st.order, seen = W.deckSeen(st.pr);
    const cur = st.mode === 'top' ? -1 : (st.cards[st.idx] || {}).home;
    const rows = all.starts.map((s, i) => {
      const h = s.h >= 0 ? ST.T.H[s.h] : null, done = W.deckSeenAll(seen, s.at, s.at + s.ids.length - 1), street = W.hhStreet(h);
      return '<button type="button" class="row jrow' + (i === cur ? ' on' : '') + '" data-act="deckjump" data-arg="' + i + '">' + LOOK.faceStack(s.ids, 36, 3)
        + '<span class="body"><span class="name">' + esc(h ? W.hhName(h) : 'No fixed home') + '</span><span class="meta">' + esc(cap(street) || 'No street') + ' · ' + (s.ids.length === 1 ? 'one person' : s.ids.length + ' people') + '</span></span>'
        + '<span class="end">' + (done ? '<span class="tick" aria-label="Everyone met">' + icon('check', 'sm') + '</span>' : '<span class="card-n">Card <b class="num">' + (s.at + 1) + '</b></span>') + '</span></button>';
    }).join('');
    return '<h2>Jump to a home</h2><p class="ctext">' + all.starts.length + ' homes, in the order you meet them. A tick means you have met everyone there.</p>'
      + '<div class="list boxed jumplist sscroll">' + rows + '</div>'
      + btn('deck', 'end', 'wide jend', icon('skip', 'sm') + 'Jump to the end');
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
