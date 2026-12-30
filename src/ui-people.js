// Small Town: the People tab (people and homes), one person's page (Now, Story, People, and Details), the family names
// list and search, in the Emerald night look. Display only and safe in node: no document, no dice, no clock.
(function (ST) {
  'use strict';
  // Trait words said more plainly on a person's page (the town's own words in data.js stay as they are).
  const TRAITSAY = { 'Plain-thinking': 'Keeps it simple' };
  const UI = ST.UI, LOOK = ST.LOOK, W = ST.W, D = ST.D, P = (id) => ST.P(id), here = (p) => ST.here(p);
  const esc = LOOK.esc, icon = LOOK.icon, face = LOOK.face, label = LOOK.label;
  const attr = (act, arg) => (act ? ' data-act="' + esc(act) + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') : '');
  const btn = (act, arg, cls, inner, aria) => '<button type="button" class="' + cls + '"' + attr(act, arg) + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + inner + '</button>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const bar = (pct, col) => '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%;background:' + col + '"></i></div>';
  const empty = (t) => '<p class="hint">' + t + '</p>';
  const secret = '<span class="tag sec">Only you know</span>';
  const his = (p) => ST.pro(p, 'his'), him = (p) => ST.pro(p, 'him');
  const peek = (A, text, act) => '<div class="empty">' + (A.S && A.S.roger === false ? '' : '<div class="fr">' + LOOK.still('peek', 96, null, A) + '</div>') + '<p>' + text + '</p>' + (act || '') + '</div>';

  // ---------- the People tab ----------
  const FILTERS = [['all', 'Everyone'], ['follow', 'Your people'], ['kids', 'Children'], ['work', 'Working'], ['idle', 'Out of work'], ['old', 'Over 65'], ['away', 'Moved away'], ['dead', 'Buried here']];
  UI.PFILTERS = FILTERS;
  const whoIn = (f, now) => {
    const T = ST.T, a = (p) => ST.age(p, now.day);
    const live = T.live.map(P);
    // From Town at a glance (E35): everyone who spends the day in one place, 'g:mill', 'g:school' and so on.
    // A family name (S3-A, 'g:fam:Hale'): everyone living here who was born with it.
    if (/^g:fam:/.test(f)) { const ln = f.slice(6); return live.filter((p) => p.bn === ln); }
    // Old talk (S6-A): everyone the town still remembers a story about.
    if (f === 'g:oldtalk') { const m = W.oldTalk().by; return live.filter((p) => m[p.id]); }
    // Town characters (S6-C, R28).
    if (f === 'g:chars') return live.filter((p) => ST.charOf && ST.charOf(p));
    if (/^g:/.test(f)) { const g = f.slice(2); return live.filter((p) => W.dayGroup(p) === g); }
    if (f === 'away') return T.P.filter((p) => p.aw && !p.d && !p.off);
    if (f === 'dead') return T.P.filter((p) => p.d && p.bur);
    if (f === 'follow') return (T.follow || []).map(P).filter((p) => p);
    if (f === 'kids') return live.filter((p) => a(p) < 18);
    if (f === 'work') return live.filter((p) => p.job || p.st === 'commute');
    if (f === 'idle') return live.filter((p) => p.st === 'jobless');
    if (f === 'old') return live.filter((p) => a(p) >= 65);
    return live;
  };
  UI.peopleList = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), V = A.V, f = V.pf || 'all', q = (V.pq || '').trim(), s = V.ps || 'name', fol = T.follow || [];
    let list = whoIn(f, now); const via = {};
    if (q) list = list.filter((p) => { const m = W.match(p, q); if (m && m.via) via[p.id] = m.via; return !!m; });
    const cmp = s === 'age' ? (x, y) => x.b - y.b || x.id - y.id : s === 'mood' ? (x, y) => ST.moodOf(x).score - ST.moodOf(y).score || x.id - y.id : s === 'rep' ? (x, y) => Math.abs(y.rep) - Math.abs(x.rep) || x.id - y.id
      : f === 'dead' ? (x, y) => y.d - x.d || x.id - y.id : (x, y) => x.ln.localeCompare(y.ln) || x.fn.localeCompare(y.fn) || x.id - y.id;
    list = list.slice().sort(cmp);
    const sort = (UI.SORTS.find((x) => x[0] === s) || UI.SORTS[0])[1];
    const head = '<div class="list-label"><span><span class="num">' + list.length + '</span> ' + (q ? 'found' : list.length === 1 ? 'person' : 'people') + ' · <span class="faint">rings show mood</span></span>'
      + btn('sortsheet', null, 'link', esc(sort) + icon('down', 'xs'), 'Sort: ' + sort) + '</div>';
    // Animals by name (S13-B, D44), and the ones you follow under their chip.
    const ans = q && f === 'all' ? W.matchAnimals(q) : f === 'follow' && !q ? W.folAnimals() : [], anH = ans.length ? label(f === 'follow' ? 'Your animals' : 'Animals', ans.length) + '<div class="list boxed">' + ans.slice(0, 20).map((a) => UI.animalRow(a, W.animalNow(a))).join('') + '</div>' : '';
    const shs = f === 'follow' && !q ? W.folShops() : [], shH = shs.length ? label('Your shops', shs.length) + '<div class="list boxed">' + shs.map((l) => UI.shopRow(l, now)).join('') + '</div>' : ''; // (S14-C)
    if (!list.length && (anH || shH)) return anH + shH;
    if (!list.length) return head + (f === 'follow' ? peek(A, 'You are not following anyone yet. Tap Follow on anyone’s page and they show up here and on Today.') : peek(A, q ? 'Nobody called that. Try a first name?' : 'Nobody here right now.'));
    // Old talk (S6-A): each row says what the town remembers ("Back in 1998: was drinking hard").
    const ot = f === 'g:oldtalk' ? W.oldTalk().by : null;
    const otSub = (p) => { const r = ot && ot[p.id] ? T.R[ot[p.id][ot[p.id].length - 1]] : null; return r ? 'Back in ' + ST.year(r.born) + ': ' + ST.oldText(r, 0) : null; };
    const sub = (p) => (via[p.id] ? ST.jobLine(p) + ' · ' + via[p.id] : s === 'rep' ? ST.repWord(p) + ' · ' + ST.jobLine(p) : ot ? otSub(p) : null);
    const row = (p) => LOOK.personRow(p, { q: q, sub: sub(p) });
    const cap = V.pcap || 60;
    let h = head;
    // Your people first, when you are looking at everyone by name.
    if (f === 'all' && !q && s === 'name' && fol.length) {
      const mine = list.filter((p) => fol.indexOf(p.id) >= 0), rest = list.filter((p) => fol.indexOf(p.id) < 0);
      if (mine.length) { h += label('Your people', mine.length) + '<div class="list boxed">' + mine.map(row).join('') + '</div>' + label('Everyone else'); list = rest; }
    }
    // On a phone the first 20 rows (two screens) are drawn with their faces at once and the rest, 40 at a time, as you scroll to them (S1.3-C, Y84:
    // FX.lazy watches the marker at the end). In node, with no scrolling, the whole list is drawn.
    const shown = list.slice(0, cap), first = UI.LAZY && typeof IntersectionObserver !== 'undefined' ? Math.max(UI.LAZY, V.plaz || 0) : shown.length;
    lazyQ = { rest: shown.slice(first), row: row };
    return h + '<div class="list boxed">' + shown.slice(0, first).map(row).join('') + (shown.length > first ? '<div class="lazysent" data-lazy="people" aria-hidden="true"></div>' : '') + '</div>' + (list.length > cap ? btn('pmore', null, 'wide', 'Show more') : '') + anH + shH;
  };
  // The next rows for the People list as they come into view: { html, more }. V.plaz counts the rows drawn, so a redraw
  // (the clock's calm one included) draws as many again and the list never jumps back.
  let lazyQ = { rest: [], row: null };
  UI.LAZY = 20;
  UI.lazyMore = (A, n) => {
    const take = lazyQ.rest.splice(0, n || 40);
    A.V.plaz = Math.max(UI.LAZY, A.V.plaz || 0) + take.length;
    return { html: take.map(lazyQ.row).join(''), more: lazyQ.rest.length > 0 };
  };
  // Homes (E20): your people's homes first, then the ones with the most going on, each with its hook; or A to Z.
  const homes = (az) => {
    const T = ST.T, fol = T.follow || [];
    const hs = T.H.filter((h) => !h.gone && h.m.some((id) => P(id) && here(P(id))));
    const mine = (h) => (h.m.some((id) => fol.indexOf(id) >= 0) ? 0 : 1);
    if (az) return hs.sort((a, b) => mine(a) - mine(b) || ST.hhName(a).localeCompare(ST.hhName(b)) || a.i - b.i);
    const sc = {}; hs.forEach((h) => { sc[h.i] = W.hhScore(h) + ST.hash(h.i, T.seed); });
    return hs.sort((a, b) => mine(a) - mine(b) || sc[b.i] - sc[a.i] || a.i - b.i);
  };
  UI.people = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), V = A.V, seg = V.pseg === 'families' ? 'families' : 'people', f = V.pf || 'all';
    const az = V.hsort === 'az', hs = homes(az);
    let h = LOOK.topbar({ eye: T.live.length + ' people in ' + hs.length + ' homes', title: 'People', search: true });
    h += UI.tip(A, 'people', 'Everyone in town lives here. Search, or narrow it down with the chips. Tap anyone to see their life.', 'left', UI.chapter('People'));
    h += UI.meetRow ? UI.meetRow(A, true) : '';
    h += LOOK.seg('pseg', [['people', 'People'], ['families', 'Families']], seg);
    if (seg === 'families') {
      const fol = T.follow || [], cap = UI.lim(A, 60);
      h += '<div class="list boxed">' + LOOK.row({ act: 'go', arg: 'families', icon: 'tree', iconCls: 'gold', title: 'Every family', sub: 'Family names across the generations' }) + '</div>';
      h += label('Homes', hs.length, '<span class="faint">' + (fol.length ? 'Your people first' : az ? 'A to Z' : 'Most going on first') + '</span>');
      h += LOOK.chips([['hot', 'Most going on'], ['az', 'A to Z']], az ? 'az' : 'hot', 'hsort');
      h += '<div class="list boxed">' + hs.slice(0, cap).map((x) => LOOK.hhRow(x, { sub: W.hhHook(x).hook })).join('') + '</div>' + UI.moreBtn(A, hs.length, 60, 'homes');
      return h;
    }
    const counts = {}; FILTERS.forEach((x) => { counts[x[0]] = whoIn(x[0], now).length; });
    h += '<label class="search-field">' + icon('search', 'sm') + '<input id="pq" type="search" placeholder="Find someone by name" value="' + esc(V.pq || '') + '" autocomplete="off" aria-label="Find someone by name"></label>';
    const gl = /^g:fam:/.test(f) ? 'Born ' + ST.anW(f.slice(6)) : f === 'g:oldtalk' ? 'Old talk' : f === 'g:chars' ? 'Characters' : /^g:/.test(f) ? (W.DAYGROUPS.find((x) => 'g:' + x[0] === f) || [0, 'One group'])[1] : '';
    h += LOOK.chips((gl ? [[f, gl, whoIn(f, now).length]] : []).concat(FILTERS.map((x) => [x[0], x[1], counts[x[0]]])), f, 'pf', 'slide scrollx fade-r');
    return h + '<div id="plist">' + UI.peopleList(A) + '</div>';
  };

  // ---------- every family name ----------
  UI.families = (A) => {
    const T = ST.T, fam = {};
    T.P.forEach((p) => { const f = fam[p.bn] = fam[p.bn] || { n: 0, all: 0, first: 99999 }; f.all++; if (here(p)) f.n++; f.first = Math.min(f.first, ST.year(p.arr)); });
    const names = Object.keys(fam).filter((k) => fam[k].all > 1).sort((a, b) => fam[b].n - fam[a].n || fam[b].all - fam[a].all || a.localeCompare(b));
    return LOOK.topbar({ back: true, eye: 'People · families', title: 'Every family' }) + '<p class="hint">Every family name in town, biggest first. Tap one for its tree.</p>'
      + '<div class="list boxed">' + names.map((k) => LOOK.row({ act: 'family', arg: k, icon: 'tree', title: 'The ' + esc(k) + ' family', sub: 'Here since ' + fam[k].first + ' · ' + fam[k].all + ' on record', end: '<span class="num gold">' + (fam[k].n || '') + '</span>' + (fam[k].n ? '' : '<small class="faint">none left</small>') })).join('') + '</div>';
  };

  // ---------- one person: the helpers ----------
  const NEEDS = [['Rest', 'var(--loss)'], ['Money', 'var(--work)'], ['Company', 'var(--family)'], ['Purpose', 'var(--town)'], ['Health', 'var(--love)']];
  const ties = (p) => {
    const out = [], seen = {};
    const add = (o, v) => { if (!o || o === p || seen[o.id]) return; seen[o.id] = 1; const lb = ST.relLabel(p, o); out.push({ o: o, v: v, label: lb, kind: ST.relKind(lb) }); };
    Object.keys(p.r).forEach((k) => add(P(+k), p.r[k][0]));
    p.kids.concat(p.pa, p.ex, ST.sibs(p), ST.stepFam(p), p.wid != null ? [p.wid] : [], p.wid0 != null ? [p.wid0] : []).forEach((id) => { if (id >= 0 && P(id)) add(P(id), p.r[id] ? p.r[id][0] : 40); });
    const rank = (t) => (t.kind === 'love' ? 300 : t.kind === 'family' ? 150 : t.kind === 'bad' ? 120 : 0) + Math.abs(t.v) - (t.o.d ? 60 : 0) - (t.o.aw ? 30 : 0);
    return out.sort((a, b) => rank(b) - rank(a) || a.o.id - b.o.id);
  };
  const KCOL = { love: 'var(--love)', family: 'var(--family)', friend: 'var(--town)', bad: 'var(--trouble)', other: 'var(--ink-3)' };
  // The web: the person in the middle, up to twelve people around them, each a small face.
  const web = (p, ts) => {
    const top = ts.filter((t) => !t.o.d).slice(0, 12), n = top.length, cx = 179, cy = 150; if (!n) return '';
    let lines = '', nodes = '';
    top.forEach((t, i) => {
      const a = -Math.PI / 2 + i / n * 2 * Math.PI, r = 112, x = Math.round(cx + r * Math.cos(a) * 1.28), y = Math.round(cy + r * Math.sin(a) * 0.98), col = KCOL[t.kind];
      lines += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="' + col + '" stroke-width="' + (1 + Math.abs(t.v) / 28).toFixed(1) + '" stroke-opacity="' + (t.o.aw ? 0.25 : 0.55) + '"' + (t.kind === 'bad' ? ' stroke-dasharray="4 4"' : '') + '/>';
      const fc = ST.Faces ? ST.Faces.svg(t.o, 30).replace('<svg ', '<svg x="' + (x - 15) + '" y="' + (y - 15) + '" ') : '';
      nodes += '<g data-act="tie" data-arg="' + p.id + ':' + t.o.id + '" role="button" aria-label="' + esc(ST.full(t.o)) + '"><circle cx="' + x + '" cy="' + y + '" r="22" fill="transparent"/><circle cx="' + x + '" cy="' + y + '" r="17" fill="#0c1a13" stroke="' + col + '" stroke-width="2"/>' + fc + '<text x="' + x + '" y="' + (y + 30) + '" text-anchor="middle">' + esc(t.o.fn) + '</text></g>';
    });
    const me = ST.Faces ? ST.Faces.svg(p, 44).replace('<svg ', '<svg x="' + (cx - 22) + '" y="' + (cy - 22) + '" ') : '';
    return '<svg class="web" viewBox="0 0 358 310" role="img" aria-label="Who ' + esc(p.fn) + ' is close to">' + lines + '<circle cx="' + cx + '" cy="' + cy + '" r="25" fill="#0c1a13" stroke="var(--gold)" stroke-width="2"/>' + me + nodes + '</svg>';
  };
  const chipP = (o, sub) => btn('person', o.id, 'pchip', face(o, 32, { ring: false }) + '<span>' + esc(ST.full(o)) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>');

  // ---------- a day with them (S1.5-C, D1) ----------
  // The day strip on the Now tab: one row a block from waking to bed, each place a button, the mood of the hour, and a
  // pin for "See on the map" (today, an hour gone by or now: the Map's clock goes there). A day picker for the last
  // seven days. Built by ST.Z.day (close.js), which agrees with the Map at every hour; words from W.dayBlock.
  const dayRow = (A, p, d, b, now, full) => {
    const T = ST.T, wd = W.dayBlock(p, b, d.day), today = d.day === now.day, cur = today && now.hour >= b.from && now.hour < b.to;
    let words = esc(wd.t);
    if (wd.pl >= 0) { const i = wd.t.indexOf(wd.name), pb = btn('place', wd.pl, 'nm', esc(wd.name)); words = i >= 0 ? esc(wd.t.slice(0, i)) + pb + esc(wd.t.slice(i + wd.name.length)) : words + (/\b(at|in)\b/i.test(wd.t) ? ', ' : ' at ') + pb; }
    const hr = cur ? now.hour : b.from, pin = today && b.pl >= 0 && b.from <= now.hour && T.L[b.pl] ? btn('daymap', p.id + ':' + hr, 'dpin', icon('pin', 'sm'), 'See on the map at ' + ST.clock(hr)) : '';
    const evs = full ? b.ev.map((i) => T.ei[i]).filter((e) => e) : [];
    return '<div class="drow' + (cur ? ' cur' : '') + '"><span class="t">' + (full ? esc(W.daySpan(b)) : ST.clock(b.from)) + '</span><span class="w">' + words + ' <small class="faint dmood">· ' + esc(b.mood) + '</small>'
      + (!full && b.ev.length ? ' <small class="gold" aria-label="Something happened">•</small>' : '') + '</span>' + pin + '</div>' + (evs.length ? '<div class="list devs">' + evs.map((e) => UI.erow(e, now)).join('') + '</div>' : '');
  };
  const bedRow = (d) => (d.night ? '<div class="drow"><span class="t">' + ST.clock(6) + '</span><span class="w">Home from the night shift in the morning</span></div>' : '<div class="drow"><span class="t">' + (d.bed >= 24 ? ST.clock(d.bed % 24) : ST.clock(d.bed)) + '</span><span class="w">' + (d.bed >= 24 ? 'Bed, after midnight' : 'Bed') + '</span></div>');
  UI.dayStrip = (A, p, now) => {
    const V = A.V, pick = W.dayPick(p, now.day); if (!pick.length || !ST.Z || !ST.Z.day) return '';
    const off = V.dday && V.dday[0] === p.id ? V.dday[1] : 0, sel = pick.find((x) => x[0] === off) || pick[0], d = ST.Z.day(ST.T, p, sel[2]);
    let h = LOOK.label('Day with ' + esc(p.fn));
    if (pick.length > 1) h += LOOK.chips(pick.map((x) => [p.id + ':' + x[0], x[1]]), p.id + ':' + sel[0], 'dpick', 'slide scrollx fade-r');
    h += '<div class="card dstrip">' + d.blocks.map((b) => dayRow(A, p, d, b, now, false)).join('') + bedRow(d) + '</div>';
    return h + '<div class="acts">' + btn('dayof', p.id + ':' + sel[2], 'btn ghost small', icon('clock', 'sm') + 'The whole day') + '</div>' + supRow(A, p, sel[2], now);
  };
  // Home at six: the table that evening (S17-C, D27).
  const supRow = (A, p, day, now) => { const h0 = ST.HH(p); if (!h0 || day > now.day || !UI.supperRow) return ''; if (day === now.day && now.hour < 18) day = now.day - 1; /* (today's isn't on the table yet: last night's) */ const s = ST.Z.supper(ST.T, h0, day); return !s.none && s.seats.indexOf(p.id) >= 0 ? UI.supperRow(A, h0, now, day) : ''; };
  // The whole day ('dayof', V.arg "id:day"): every block with its hours, mood and what happened in it.
  UI.dayof = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), a = String(A.V.arg || '').split(':'), p = P(+a[0]), day = +a[1];
    if (!p || !ST.Z || !(day <= now.day) || day < p.b) return LOOK.topbar({ back: true, eye: 'A day', title: 'Nobody' });
    const d = ST.Z.day(T, p, day), c = ST.ymd(day), dn = now.day - day, word = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][c.dow];
    let h = LOOK.topbar({ back: true, eye: 'A day · ' + esc(ST.dateStr(day)), title: p.fn + '’s ' + (dn === 0 ? 'day' : word), small: p.fn.length > 9 });
    h += '<div class="card dstrip full">' + d.blocks.map((b) => dayRow(A, p, d, b, now, true)).join('') + bedRow(d) + '</div>';
    if (Object.keys(d.fix).length) h += '<p class="hint">Some of this day is shown as it was then. Things have changed for ' + esc(p.fn) + ' since.</p>';
    return h + '<p class="hint">Worked out from what really happened that day. It matches the map hour by hour. Looking never changes the town.</p>';
  };

  // ---------- one person ----------
  UI.person = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), V = A.V, p = P(+V.arg);
    if (!p) return LOOK.topbar({ back: true, eye: 'People', title: 'Nobody' });
    const tab0 = V.tab || 'now', tab = tab0 === 'fam' ? 'ties' : tab0, a = ST.age(p, now.day), gone = !!(p.d || p.aw), h0 = ST.HH(p), snap = ST.snapshot(now), w = snap.where[p.id];
    const fol = (T.follow || []).indexOf(p.id) >= 0, mood = gone ? null : W.mood(p), name = ST.nameOf(p);
    let h = LOOK.topbar({ back: true, eye: (p.d ? ST.year(p.b) + ' to ' + ST.year(p.d) : a < 1 ? 'A new baby' : 'Age ' + ST.ageW(p, a, now.day)) + ' · ' + ST.originLine(p).replace(/^A founding/, 'Founding'), title: name, small: name.length > 15 });
    // the header: face, what they do, roles, family names, follow
    const nl = ST.nameLine(p), q = gone ? '' : ST.quote(p), jl = ST.jobLine(p), fl = W.famLine(p);
    // Who they belong to, with faces you can tap (E14), and the names they have had (E49).
    // One face sits inline with the words; several sit on their own line above them.
    const famHtml = '<div class="famline' + (fl.ids.length === 1 ? ' one' : '') + '">' + (fl.ids.length ? '<span class="famfaces">' + fl.ids.map((id) => btn('person', id, 'ff', face(P(id), 28, { ring: false }), ST.full(P(id)))).join('') + '</span>' : '') + '<span class="t">' + UI.linked(fl.text) + '</span></div>';
    // The family name they were born with (S3-A, R26): tap it for everyone born with it.
    const fn = W.famName ? W.famName(p) : null, fnHtml = fn ? '<div class="famname">' + btn('glance', 'fam:' + fn.ln, 'fnlink', esc(fn.line)) + '</div>' : '';
    // Where they came from and why (S10-C, R76), and whether the town counts them as its own yet; home again for 2020 (R73).
    const cw = gone ? null : W.cameHow(p), ro = gone ? null : W.rodeOut(p);
    const cameHtml = (cw ? '<div class="came">' + (cw.ev > 0 ? btn('event', cw.ev, 'fnlink', esc(cw.t)) : '<span class="faint">' + esc(cw.t) + '</span>') + (cw.tag ? ' <span class="tag">' + cw.tag + '</span>' : '') + '</div>' : '') + (ro ? '<div class="came">' + btn('event', ro.i, 'fnlink', 'Came home in ' + ST.year(ro.d) + ' to ride it out') + '</div>' : '');
    const ll = W.landlord ? W.landlord(p) : null; // a landlord's houses (S3-B, R48)
    // What the town calls them (S6-C, R27): a tag chip under the name; tap it for the story. Only you know when it was never true.
    const tl = gone || !W.tagLine ? null : W.tagLine(p);
    const tagHtml = tl ? '<div class="nametag"><span class="faint">People call ' + him(p) + '</span> ' + (tl.r >= 0 ? btn('rumor', tl.r, 'tagchip', esc(tl.text)) : tl.ev > 0 && T.ei[tl.ev] ? btn('event', tl.ev, 'tagchip', esc(tl.text)) : '<span class="tagchip">' + esc(tl.text) + '</span>') + (tl.wrong ? '<div class="sub"><span class="tag sec">Only you know</span> ' + esc(tl.wt) + '</div>' : '') + '</div>' : '';
    h += '<div class="ph">' + face(p, 104) + '<div class="sub">' + esc(jl) + LOOK.roleTags(p, jl) + '</div>' + (ll ? '<div class="sub faint">' + esc(ll) + '</div>' : '') + famHtml + fnHtml + cameHtml + tagHtml + (nl ? '<div class="sub faint">' + esc(nl) + '</div>' : '')
      + (gone ? '' : '<div class="acts">' + btn('follow', p.id, 'btn ' + (fol ? 'following' : 'primary'), icon('heart', fol ? 'sm heart-fill' : 'sm') + '<span>' + (fol ? 'Following' : 'Follow') + '</span>', (fol ? 'Stop following ' : 'Follow ') + ST.full(p)) + '</div>') + '</div>';
    if (q) h += '<p class="quote-big center">' + esc(q) + '</p>';
    else if (p.d) h += '<div class="note">' + (p.dEv && T.ei[p.dEv] ? UI.linked(ST.text(T.ei[p.dEv], UI.LINK)) : 'Died away from here.') + '</div>';
    else if (p.aw) h += '<div class="note">' + (p.awEv && T.ei[p.awEv] ? UI.linked(ST.text(T.ei[p.awEv], UI.LINK)) : esc(ST.awayLine(p))) + '</div>';
    if (!gone) {
      h += '<div class="two pstats">' + [['Mood', mood.word], ['Standing', ST.repWord(p)]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big sm">' + x[1] + '</span></div>').join('') + '</div>';
      // A trait that is the same word as the mood ("Content") is said once, in the mood.
      // (S7-A, R16: "Sober since 2027" for someone who got sober and stayed so, a chip to its event.)
      const tw = ST.traitWords(p).filter((t) => t !== mood.word), sob = W.soberSince ? W.soberSince(p) : '';
      if (tw.length || sob) h += '<div class="traits">' + tw.map((t) => '<span class="trait">' + esc(TRAITSAY[t] || t) + '</span>').join('') + (D.VOICEWORDS[p.v] ? '<span class="trait">' + esc(D.VOICEWORDS[p.v]) + '</span>' : '') + (sob ? btn('event', p.why.sober, 'trait', esc(sob) + '\u00a0›', sob + ': how it happened') : '') + '</div>';
    }
    h += UI.tip(A, 'person', 'This is one life. Now is how things stand, Story is everything that happened, People is family and friends.', 'right', UI.chapter('One person, in full'));
    h += LOOK.seg('tab', [['now', gone ? 'About' : 'Now'], ['life', 'Story'], ['ties', 'People']], tab === 'mind' ? '' : tab);
    if (tab === 'mind') return h + details(A, p, now);
    if (tab === 'life') return h + story(A, p, now);
    if (tab === 'ties') return h + people(A, p, now);
    return h + nowTab(A, p, now, snap, w, h0);
  };

  // Now: right now, why, only you know, your note, home, the diary, the deeper layers; for the dead, the obituary.
  const nowTab = (A, p, now, snap, w, h0) => {
    const T = ST.T, gone = !!(p.d || p.aw); let h = '';
    if (!gone && w) {
      const rn = W.rightNow(p, now, snap), pl = w.pl >= 0 ? T.L[w.pl] : null, others = (snap.at[w.pl] || []).filter((id) => id !== p.id && ST.age(P(id), now.day) >= 5);
      h += '<div class="card rightnow"><div class="eyebrow live-line"><span class="dot live"></span>Right now</div><p class="ctext ink">' + esc(rn.line) + '</p>' + (rn.why ? '<p class="ctext">' + esc(rn.why) + '</p>' : '')
        + '<div class="acts">' + (others.some((id) => snap.where[id] && snap.where[id].act !== 'asleep') && w.pl >= 0 && w.act !== 'asleep' ? btn('listen', p.id, 'btn ghost small', icon('talk', 'sm') + 'Listen in') : '') + (pl ? btn('showmap', 'p:' + p.id, 'btn ghost small', icon('pin', 'sm') + 'On the map') : '') + '</div></div>';
    }
    if (gone) h += UI.awayLife(A, p);
    // A round birthday or anniversary this week (S5-B, R31).
    const rl = !gone && W.roundLine ? W.roundLine(p, now.day) : '';
    if (rl) h += '<div class="card"><p class="ctext ink">' + esc(rl) + '.</p></div>';
    // Usually (S1-B): the habits that put them in the same place at the same hour, with the year each began.
    if (!gone && p.rt) { const us = W.usual(p); if (us.length) h += LOOK.label('Usually') + '<div class="list boxed">' + us.map((u) => LOOK.row({ act: 'place', arg: u.pl, icon: 'pin', cls: 'usual', title: esc(u.when + (u.at ? ', ' + u.at : '')), sub: esc(u.what) + '<br>Since ' + u.since })).join('') + '</div>'; }
    if (!gone && UI.pocketCard) h += UI.pocketCard(A, p) + UI.thingsCard(A, p) + UI.choresCard(A, p); // (S20-A, D11; S20-B, D89)
    // The animals that love them best, and one they are missing (S13-A, D43, D45, D51).
    if (!gone) h += UI.petRows(A, p);
    // Trained by (S4-C, R8), under Usually: the old hand they were put with at the job they have now; the line under the
    // name is the trainer's own (a husband or wife, their work).
    const tb = !gone && W.trainedBy ? W.trainedBy(p) : null;
    if (tb) { const out = P(tb.id).stk, sub = [tb.sub, ST.mentNow(p) ? (out ? (p.stk ? 'they walked out together' : '') : 'they still work together') : ''].filter((x) => x).join(' · '); h += '<div class="list boxed">' + LOOK.row({ act: 'person', arg: tb.id, face: face(P(tb.id), 32), title: esc(tb.plain), sub: esc(sub.replace(/^./, (c) => c.toUpperCase())) }) + '</div>'; }
    // Caring (S7-B, R32): who looks after them, or whom they look after; who came by while they were laid up (D6).
    const cf = !gone && W.caringFor ? W.caringFor(p) : null, co = !gone && W.careOf ? W.careOf(p) : null;
    if (cf || co) h += '<div class="list boxed">' + (cf ? LOOK.row({ act: 'person', arg: cf.id, face: face(P(cf.id), 32), title: esc(cf.text), sub: cf.quit ? 'Gave up work to do it' : esc(ST.full(P(cf.id))) }) : '') + (co ? LOOK.row({ act: 'person', arg: co.id, face: face(P(co.id), 32), title: esc(co.text), sub: 'Since ' + co.since }) : '') + '</div>';
    // The car keys, and supper brought every week (S8-C, R45).
    const oa = gone || !W.oldAge ? [] : W.oldAge(p);
    if (oa.length) h += '<div class="list boxed">' + oa.map((x) => LOOK.row({ act: x.act, arg: x.arg, face: face(P(x.id), 32), title: esc(x.text), sub: esc(x.sub) })).join('') + '</div>';
    const cb = !gone && W.cameBy ? W.cameBy(p, now.day) : [];
    if (cb.length) h += LOOK.label('Who came by', cb.length) + '<div class="fchips scrollx">' + cb.slice(0, 12).map((x) => btn('event', x.ev, 'pchip', face(P(x.id), 28, { ring: false }) + '<span>' + esc(P(x.id).fn) + '<small>' + esc(x.what.replace(/^./, (c) => c.toUpperCase())) + '</small></span>')).join('') + '</div>';
    // The last two years (S2-A, R10): a month a bar from the mood line, with one plain line under it.
    // Each event is linked once on this tab, the first place it fits (S2 fix): the losses still carried, then the mood
    // line, the Why rows, and the Only you know cards.
    const gr = !gone && W.grieving ? W.grieving(p) : [], seen = {}; gr.forEach((g) => { if (g.ev > 0) seen[g.ev] = 1; });
    const once = (ev) => { if (!(ev > 0) || seen[ev]) return false; seen[ev] = 1; return true; };
    if (!gone && ST.age(p, now.day) >= 13 && W.moodLine) { const ml = W.moodLine(p); if (ml) h += LOOK.label(ml.vals.length > 13 ? 'The last two years' : ml.vals.length > 6 ? 'The last year' : 'The last few months') + '<div class="card mdcard"><div class="mdline" aria-hidden="true">' + ml.vals.map((v) => '<i class="' + (v < -40 ? 'lo' : v > 30 ? 'hi' : '') + '" style="height:' + (4 + Math.round(Math.max(0, Math.min(1, (v + 60) / 120)) * 32)) + 'px"></i>').join('') + '</div><p class="ctext">' + esc(ml.line) + '</p>' + (once(ml.ev) ? btn('event', ml.ev, 'strainwhy', 'What weighs on ' + esc(ST.pro(p, 'him')) + ': ' + esc(ml.why)) : '') + '</div>'; }
    // The body (S16-A, D3): sleep, weight, how they get around, what hurts, each with what started it.
    const bo = gone || !W.body ? null : W.body(p);
    if (bo) h += LOOK.label('Body') + '<div class="card bodycard">' + [bo.sleep, bo.weight, bo.fit, bo.pain].filter((x) => x).map((x) => '<p class="ctext ink">' + esc(x.t) + '.' + (x.sub ? ' <span class="faint">' + esc(x.sub) + '</span>' : '') + '</p>' + (x.ev > 0 && once(x.ev) ? btn('event', x.ev, 'strainwhy', x === bo.pain ? 'When it began' : 'What started it') : '')).join('') + '</div>';
    // Not speaking to somebody (S17-A, D29).
    const nsp = gone || !W.notSpeaking ? null : W.notSpeaking(p, now.day);
    if (nsp) h += '<div class="card nscard"><p class="ctext ink">' + esc(nsp.t) + '.</p>' + (once(nsp.ev) ? btn('event', nsp.ev, 'strainwhy', 'The argument') : '') + '</div>';
    // What they keep not saying (S17-C, D30).
    (gone || !W.unsaid ? [] : W.unsaid(p)).forEach((u) => { h += '<div class="card secret-card untold"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(u.t) + '</p><p class="ctext">' + esc(u.sub) + '</p>' + (once(u.ev) ? btn('event', u.ev, 'strainwhy', u.ref) : '') + '</div>'; });
    // A plan with its steps, and what is borrowed and lent (S23-A, D13, D23).
    if (!gone && UI.planCard) h += UI.planCard(A, p) + UI.lentCard(A, p);
    // Habits, and the list on the fridge (S16-C, D7 and D8).
    const hb = gone || !W.habits ? [] : W.habits(p);
    if (hb.length) h += LOOK.label('Habits') + '<div class="card bodycard">' + hb.map((x) => '<p class="ctext ink">' + esc(x.t) + '.' + (x.sub ? ' <span class="faint">' + esc(x.sub) + '</span>' : '') + '</p>' + (x.ev > 0 && once(x.ev) ? btn('event', x.ev, 'strainwhy', 'The day ' + ST.pro(p, 'he') + ' quit') : '')).join('') + '</div>';
    const tl = gone || !W.list ? [] : W.list(p), dk = !gone && p.hh >= 0 && W.lightsOut ? W.lightsOut(T.H[p.hh]) : '';
    if (tl.length || dk) { const ll = tl.length ? W.listLine(p) : ''; h += LOOK.label('On the list') + '<div class="card listcard">' + (dk ? '<p class="ctext ink">' + esc(dk) + '</p>' : '') + tl.map((x) => '<p class="ctext ink">' + (x.sec ? '<span class="tag sec">Only you know</span> ' : '') + esc(x.t) + '. <span class="faint">' + esc(x.sub) + '</span></p>' + (x.ev > 0 && once(x.ev) ? btn('event', x.ev, 'strainwhy', x.k === 'sorry' ? 'The argument' : 'Why it’s there') : '')).join('') + (ll ? '<p class="ctext">' + esc(ll) + '</p>' : '') + '</div>'; }
    // What they are down with, who gave it to them and who got it from them (S16-B, D5), and a thing they won't see the doctor about.
    const sk = gone || !W.sick ? null : W.sick(p);
    if (sk) h += LOOK.label('Not well') + '<div class="card sickcard"><p class="ctext ink">' + esc(sk.t) + '.</p>' + (sk.sub ? '<p class="ctext">' + esc(sk.sub) + '</p>' : '') + (once(sk.ev) ? btn('event', sk.ev, 'strainwhy', 'The day it began') : '') + '</div>'
      + (sk.from || sk.gave.length ? '<div class="list boxed">' + (sk.from ? LOOK.row({ act: 'person', arg: sk.from.id, face: face(P(sk.from.id), 32), title: esc(sk.from.t), sub: esc(sk.from.at.replace(/^./, (c) => c.toUpperCase())) }) : '') + sk.gave.slice(0, 6).map((id) => LOOK.row({ act: 'person', arg: id, face: face(P(id), 32), title: esc('Gave it to ' + ST.full(P(id))), sub: '' })).join('') + '</div>' : '');
    const po = gone || !W.putsOff ? null : W.putsOff(p);
    if (po) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(po.text) + '</p><p class="ctext">' + esc(po.sub) + '</p>' + (once(po.ev) ? btn('event', po.ev, 'strainwhy', 'The first sign') : '') + '</div>';
    // Still grieving (S2-B, R11): each loss still carried deep, with the years since.
    if (gr.length) { h += '<div class="list boxed">' + gr.map((g) => LOOK.row({ act: g.ev > 0 ? 'event' : 'person', arg: g.ev > 0 ? g.ev : g.id, icon: 'heart', title: 'Still grieving ' + esc(g.name), sub: (g.rel && !/^(neighbor|friend of the family|knows|)$/.test(g.rel) ? esc(g.rel.replace(/^./, (x) => x.toUpperCase())) + ' · ' : '') + (g.years < 1 ? 'Not a year yet' : g.years === 1 ? 'A year now' : g.years + ' years now') + (g.torn ? ' · They were on bad terms' : '') })).join('') + '</div>'; }
    // (A low stretch has its own card below.)
    if (!gone) h += UI.whyRows(A, p, (w) => !seen[w.ev] && !(p.low && w.ev === (p.why || {}).low), seen);
    // Who they last talked to, and which friends are waiting to hear (S12-A, D25, D31).
    h += UI.talkedCard(A, p);
    // A low stretch (S2-B, R12): only the player can see it, with what brought it on.
    const lo = gone || !W.lowStretch ? null : W.lowStretch(p);
    if (lo) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(lo.text) + '</p><p class="ctext">' + esc(lo.sub) + '</p>' + (lo.why && once(lo.ev) ? btn('event', lo.ev, 'strainwhy', 'It started with this: ' + esc(lo.why)) : '') + '</div>';
    // An animal that gets them up in the morning (S13-C, D47).
    const ph = gone || !W.petHelps ? null : W.petHelps(p);
    if (ph) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(ph.text) + '</p><p class="ctext">' + esc(ph.sub) + '</p>' + btn('animal', ph.a.i, 'strainwhy', 'See ' + esc(ph.a.n)) + '</div>';
    // The last weeks (S7-B, R33): only the player knows how it stands, who was sent for and how that went.
    const lwk = gone || !W.lastWeeks ? null : W.lastWeeks(p);
    if (lwk) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><div class="lbl">The last weeks</div><p class="ctext ink">' + esc(lwk.text) + '</p><p class="ctext">' + esc(lwk.sub) + '</p>' + lwk.evs.filter(once).map((i) => btn('event', i, 'strainwhy', esc(W.sentences(ST.text(ST.T.ei[i]))[0] || ''))).join('') + '</div>';
    // Strain nobody else can see (S2-A, R15), with what started it.
    const st = gone || !W.strain ? null : W.strain(p);
    if (st) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(st.text) + '</p>' + (st.why ? (st.ev > 0 ? (once(st.ev) ? btn('event', st.ev, 'strainwhy', 'It started with this: ' + esc(st.why)) : '') : '<p class="ctext">' + esc(st.why) + '</p>') : '') + '</div>';
    // The pills (S2-C, R43): only the player can see them, with the injury they started with.
    const pi = gone || !W.pills ? null : W.pills(p);
    if (pi) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(pi.text) + '</p><p class="ctext">' + esc(pi.sub) + '</p>' + (pi.why && once(pi.ev) ? btn('event', pi.ev, 'strainwhy', 'It started with this: ' + esc(pi.why)) : '') + '</div>';
    // Settled with the mill (S3-C, R56): only the player knows what they got.
    const se = gone || !W.settled ? null : W.settled(p);
    if (se) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(se.text) + '</p><p class="ctext">' + esc(se.sub) + '</p>' + (once(se.ev) ? btn('event', se.ev, 'strainwhy', 'See it') : '') + '</div>';
    // What is owed on the farm (S9-C, R52): only the player knows.
    const fd = gone || !W.landDebt ? null : W.landDebt(p);
    if (fd) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(fd.text) + '</p><p class="ctext">' + esc(fd.sub) + '</p>' + (fd.ev > 0 && once(fd.ev) ? btn('event', fd.ev, 'strainwhy', 'The first loan') : '') + '</div>';
    // Behind closed doors (S8-C, R42): said once and plainly, on the page of either of the two.
    const hd = gone || !W.hardHouse || !h0 ? null : W.hardHouse(h0);
    if (hd && (hd.id === p.id || hd.by === p.id)) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(hd.text) + '</p><p class="ctext">' + esc(hd.sub) + '</p>' + (once(hd.ev) ? btn('event', hd.ev, 'strainwhy', 'How it came to this') : '') + '</div>';
    // The officer's record (S6-B, R29) and what is held over whom (R22): only the player can see them.
    const of = gone || !W.officer ? null : W.officer(p);
    if (of) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(of.text) + '</p><p class="ctext">' + esc(of.sub) + '</p>' + (once(of.ev) ? btn('event', of.ev, 'strainwhy', 'The last one') : '') + '</div>';
    { const kw = gone || !W.jobKnows ? [] : W.jobKnows(p); if (kw.length) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><div class="lbl">Known through the job</div>' + kw.map((x) => '<p class="ctext ink">' + esc(x.t) + '</p>' + (x.sub ? '<p class="ctext">' + esc(x.sub) + '</p>' : '') + btn('person', x.id, 'strainwhy', 'See ' + esc(P(x.id).fn))).join('') + '</div>'; } // (S22-B, D77)
    (gone || !W.leverage ? [] : W.leverage(p)).forEach((lv) => { h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(lv.text) + '</p>' + (once(lv.ev) ? btn('event', lv.ev, 'strainwhy', 'The last time') : btn('person', lv.id, 'strainwhy', 'See ' + esc(ST.full(P(lv.id))))) + '</div>'; });
    // On their mind (S2-C, D9): the one thing weighing on them most this week.
    // (The pills already have their card: their worry would only say it again.)
    const wo0 = gone || !W.worry ? null : W.worry(p), wo = wo0 && !(pi && wo0.ev > 0 && (p.why || {}).pills === wo0.ev) ? wo0 : null;
    if (wo) h += '<div class="card secret-card worry"><div class="eyebrow">On ' + esc(ST.pro(p, 'his')) + ' mind <span class="tag sec">Only you know</span></div><p class="ctext ink">' + esc(wo.text) + '</p>' + (once(wo.ev) ? btn('event', wo.ev, 'strainwhy', 'Why: ' + esc(W.firstSentences(ST.text(ST.T.ei[wo.ev]), 1, 120))) : '') + '</div>';
    // A new family nobody on the street has welcomed yet (S1-A, h.unw).
    if (!gone && h0 && h0.unw && ST.age(p, now.day) >= 18) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext">Nobody on the street has come by yet.</p></div>';
    // Only you know: their own secrets, under a quiet Roger with a finger to his lips (E10).
    const own = gone ? [] : ST.knows(p).filter((k) => k.own && !(hd && k.r.k === 'hard'));
    if (own.length) {
      h += '<div class="shead shh"><span class="lbl">' + (A.S.roger === false ? '' : '<span class="shhfrog">' + LOOK.still('shh', 40, null, A) + '</span>') + 'Only you know</span></div>';
      h += '<div class="list">' + own.map((k) => { const n = Object.keys(k.r.kn).length - k.r.ab.length; return btn('rumor', k.r.i, 'card secret-card', '<span class="ctext ink">' + esc(ST.rumorText(k.r, 0)) + '</span><span class="t-small faint">' + (k.r.pub ? 'Everybody knows now.' : n <= 0 ? 'Nobody else knows.' : n + (n === 1 ? ' other person knows.' : ' other people know.')) + '</span>' + (W.toldChips ? W.toldChips(p, k.r).map((c) => '<span class="chip told">' + esc(c) + '</span>').join('') : '')); }).join('') + '</div>';
    }
    h += UI.noteCard(A, p);
    if (h0 && !gone) {
      const pl = T.L[h0.pl], mem = h0.m.map(P).filter((o) => o && o !== p);
      h += '<div class="list boxed">' + LOOK.row({ act: 'hh', arg: h0.i, face: LOOK.faceStack(mem.length ? mem : [p], 32, 3), title: 'The ' + esc(ST.hhName(h0)) + ' home', sub: (mem.length ? 'Lives with ' + esc(ST.list(mem.slice(0, 3).map((o) => o.fn)) + (mem.length > 3 ? ' and others' : '')) : 'Lives alone') + (pl ? ' · ' + esc(pl.st) : '') }) + '</div>';
    }
    if (!gone) h += UI.dayStrip(A, p, now);
    h += UI.personNow(A, p);
    if (p.d) h += UI.obitCard(A, p);
    if (p.d && p.bur) { const cem = T.L.find((l) => l.k === 'cemetery'); h += '<div class="note">Buried at Hillside Cemetery.</div>' + (cem ? btn('showmap', cem.i, 'wide', icon('pin', 'sm') + 'Show on the map') : '') + UI.carriers(A, p); }
    h += '<div class="list boxed">' + LOOK.row({ act: 'tab', arg: 'mind', icon: 'list', title: 'Details', sub: 'Needs, beliefs, wants and fears, what ' + ST.pro(p, 'he') + ' carries' }) + '</div>';
    return h;
  };

  // Story (E25, E49): a whole life, newest first, by year with the age; "Because:" under each; quiet years marked;
  // then school, the footprint, and where it began. On their own page the person is called by first name.
  const lifeRow = (p, it) => {
    const e = it.e, c = ST.cat(e), col = 'var(--' + c + ')', bc = it.because && !W.sameStory(e, it.because) ? firstLine(W.plainNames(W.selfText(p, it.because))) : '';
    return '<div class="erow liferow" role="button" tabindex="0" data-act="event" data-arg="' + e.i + '"><span class="dot" style="background:' + col + '"></span><span class="ebody"><span class="etext">' + UI.linked(W.selfText(p, e)) + '</span>'
      + '<span class="emeta"><b style="color:' + col + '">' + (it.k === 'grandchild' ? 'Grandchild' : it.k === 'loss' && P(e.w[0]) ? esc(ST.relLabel(p, P(e.w[0])).replace(/^Late /, '').replace(/^./, (x) => x.toUpperCase())) : ST.CATS[c][0]) + '</b> · ' + ST.dateStr(e.d) + (W.hushed(e) ? ' <span class="tag sec">Only you know</span>' : '') + '</span>'
      + (bc ? '<span class="because">Because: ' + esc(bc) + '</span>' : '') + '</span></div>';
  };
  const firstLine = (t) => W.firstSentences(t, 1, 110);
  const story = (A, p, now) => {
    const T = ST.T, L = W.life(p, now, (A.V.more || 0) > 0), age = (d) => Math.max(0, Math.floor((d - p.b) / 365.25)); let h = '';
    if (p.d && !(p.dEv && T.ei[p.dEv]) && ST.aliveAt && !ST.aliveAt(p, now)) h += '<div class="note">' + esc(p.fn) + ' died' + (p.cz === 'away from here' ? ' away from here' : '') + ' in ' + ST.year(p.d) + ', at ' + ST.age(p) + '.</div>';
    // The rows, with a line for the year they came to town when nothing else marks it.
    const rows = L.items.map((it) => ({ d: it.e.d, html: lifeRow(p, it) }));
    if (L.came && !L.items.some((it) => it.e.k === 'arrived' && ST.year(it.e.d) === L.came)) rows.push({ d: p.arr, html: '<div class="erow liferow plain"><span class="dot" style="background:var(--town)"></span><span class="ebody"><span class="etext">' + esc(W.first(p)) + ' came to live in ' + esc(T.name) + '.</span><span class="emeta">' + ST.dateStr(p.arr) + '</span></span></div>' });
    rows.sort((a, b) => b.d - a.d);
    // The class they graduated with (S8-B, R38), a tap to the class list on the school's page.
    const cl = W.classOf(p.cls); if (cl) h += '<div class="chips">' + btn('class', p.cls, 'chip', esc('Class of ' + p.cls + (cl.val ? ' (valedictorian: ' + (cl.val === p ? ST.pro(p, 'himself') : ST.full(cl.val)) + ')' : '')) + '\u00a0›', 'The class of ' + p.cls) + '</div>';
    h += UI.throughYears(p);
    if (rows.length) {
      // Quiet stretches come from the whole life, not just the rows shown, and stop at the year they came to town.
      const full = L.hidden > 0 ? W.life(p, now, true) : L, busy = {};
      full.items.forEach((it) => { busy[ST.year(it.e.d)] = 1; });
      const quietLine = (hi, lo) => { for (let k = lo + 1; k < hi; k++) if (busy[k]) return ''; const t = W.quiet(hi - lo - 1); return t ? '<div class="quiet">' + t + '</div>' : ''; };
      const start = p.nat || !p.arr ? ST.year(p.b) : ST.year(p.arr);
      let y = 0;
      h += '<div class="list life">' + rows.map((r) => {
        const yy = ST.year(r.d); let s = y ? quietLine(y, yy) : '';
        if (yy !== y) s += '<div class="yr">' + yy + (p.b && r.d >= p.b && (!p.d || r.d <= p.d || ST.year(p.d) === yy) && age(p.d ? Math.min(r.d, p.d) : r.d) >= 1 ? ' <span>· age ' + ST.ageW(p, age(p.d ? Math.min(r.d, p.d) : r.d), p.d ? Math.min(r.d, p.d) : r.d) + '</span>' : '') + '</div>';
        y = yy; return s + r.html;
      }).join('') + (y > start ? quietLine(y, start) : '') + '</div>';
      if (L.hidden > 0) h += btn('more', null, 'wide', 'Show all ' + L.all);
    } else h += empty('Nothing on record yet.');
    // Old injuries (S16-B, D4): what, when and how, and how it is now.
    { const ij = W.injuries(p); if (ij.length) h += LOOK.label('Old injuries', ij.length) + '<div class="list boxed">' + ij.map((x) => LOOK.row({ act: x.ev > 0 ? 'event' : 'person', arg: x.ev > 0 ? x.ev : p.id, icon: 'heart', title: esc(x.t), sub: esc(x.sub) })).join('') + '</div>'; }
    h += UI.lifeNums(A, p) + UI.littleThings(A, p) + UI.gifts(A, p) + UI.whereWere(A, p);
    h += UI.schoolCard(A, p);
    h += UI.footprintCard(A, p);
    h += ('<div class="note">' + esc(p.fn) + ' was born ' + ST.dateStr(p.b) + (p.pa[0] >= 0 && P(p.pa[0]) ? ' to ' + UI.linked(UI.LINK.p(p.pa[0])) + (p.pa[1] >= 0 && P(p.pa[1]) ? ' and ' + UI.linked(UI.LINK.p(p.pa[1])) : '') : ', somewhere else') + (p.after != null && P(p.after) ? ', and named for ' + UI.linked(UI.LINK.p(p.after)) : '') + '.').replace(/\b(Jr|Sr)\.((?:<\/[^>]+>)*)\.$/, '$1.$2') + (ST.nameLine(p) ? ' ' + esc(ST.nameLine(p)) + '.' : '') + '</div>';
    return h;
  };

  // The same face about every ten years (S11-C, R82), and the pictures they are in (R81).
  UI.throughYears = (p) => {
    const F = W.faceYears(p), ph = (ST.T.ph || []).filter((o) => o.who.indexOf(p.id) >= 0); let h = '';
    if (F.length > 1 && ST.Faces) h += LOOK.label('Through the years') + '<div class="yfaces scrollx">' + F.map((x, i) => '<span class="yf">' + ST.Faces.svg(p, 56, { day: x[0] }) + '<b class="num">' + x[1] + '</b><small>' + (i === F.length - 1 && !p.d ? 'Now' : ST.ageW(p, x[2], x[0])) + '</small></span>').join('') + '</div>';
    if (ph.length) h += LOOK.label('In the picture', ph.length) + UI.photoRow(ph.slice(-12));
    return h;
  };

  // A life away (S8-B, R37): what happened to someone who left, and the letters home, in order.
  UI.awayLife = (A, p) => {
    const L = W.awayLife(p); if (!L.evs.length) return '';
    return LOOK.label('A life away') + (L.line ? '<div class="note">' + esc(L.line) + '</div>' : '')
      + '<div class="list">' + L.evs.slice(-UI.lim(A, 12)).map((e) => UI.erow(e, A.now(), true)).join('') + '</div>' + UI.moreBtn(A, L.evs.length, 12, 'letters');
  };

  // A life in numbers (S1.5-D, D17): three to five big numbers worked out from what the town keeps; a place to tap.
  UI.lifeNums = (A, p) => {
    if (p.aw && !p.d) return '';
    const ls = W.lifeNums(p); if (!ls.length) return '';
    const gold = (t) => esc(t).replace(/\d[\d,]*/, (n) => '<b class="gold num">' + n + '</b>');
    return LOOK.label('A life in numbers') + '<div class="card lifenums">' + ls.map((x) => (x.pl >= 0 ? btn('place', x.pl, 'kv lnum', '<span>' + gold(x.t) + '</span>') : '<div class="kv lnum"><span>' + gold(x.t) + '</span></div>')).join('') + '</div>';
  };
  // Where they were (S10-A, R70): each day the whole country stopped, and the place they were at that hour.
  UI.whereWere = (A, p) => {
    const L = W.whereWere(p); if (!L.length) return '';
    return LOOK.label('Where they were') + '<div class="list boxed">' + L.map((x) => LOOK.row({ act: 'event', arg: x.ev, icon: 'clock', title: esc(x.t), sub: esc(x.sub) })).join('') + '</div>';
  };
  // Gifts (S4-C, D14): what they were born with and how far it grew; a gift never shown is for Only you know.
  UI.gifts = (A, p) => {
    const gs = W.gifts ? W.gifts(p) : []; if (!gs.length) return '';
    const rows = gs.filter((g) => !g.sec), sec = gs.filter((g) => g.sec);
    return LOOK.label('Gifts') + (rows.length ? '<div class="list boxed">' + rows.map((g) => LOOK.row(Object.assign(g.id >= 0 ? { act: 'person', arg: g.id } : { chev: false }, { icon: 'star', title: esc(g.t), sub: esc(g.sub) }))).join('') + '</div>' : '')
      + sec.map((g) => '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(g.t) + '</p></div>').join('');
  };
  // Little things (S1.5-D, D12): coffee, eggs, a middle name, the song from when they were sixteen. Never empty.
  UI.littleThings = (A, p) => {
    const ls = W.little(p); if (!ls.length) return '';
    return LOOK.label('Little things') + '<div class="card little">' + ls.map((x) => '<div class="kv"><span>' + esc(x.l) + '</span><b>' + esc(x.t) + '</b></div>').join('') + '</div>';
  };

  // Bad blood (E23, E24): grudges in plain words with names you can tap, who holds one against them, and feuds.
  const grudgeRow = (who, text, sober, sec, ev) => '<div class="row has-face grudge" role="button" tabindex="0" data-act="event" data-arg="' + ev + '">' + face(who, 40)
    + '<span class="body"><span class="gtext">' + UI.linked(text) + '</span>' + (sober || sec ? '<span class="meta">' + esc(sober) + (sec ? ' <span class="tag sec">Only you know</span>' : '') + '</span>' : '') + '</span></div>';
  const badBlood = (A, p) => {
    if (p.d) return '';
    const T = ST.T, mine = W.grudges(p), theirs = W.grudgesAgainst(p), seen = {};
    let rows = mine.map((g) => { seen[g.id] = 1; return grudgeRow(P(g.id), g.text, g.sober, g.sec, g.ev); });
    rows = rows.concat(theirs.map((g) => { seen[g.by] = 1; return grudgeRow(P(g.by), g.named, g.sober, g.sec, g.ev); }));
    Object.keys(p.r).forEach((k) => { const o = P(+k), f = p.r[k][4], e = f && T.ei[f]; if (!o || !e || o.d || seen[o.id] || !here(o)) return; seen[o.id] = 1;
      rows.push(grudgeRow(o, 'A feud with ' + W.mk(o.id, ST.full(o)) + ' since ' + ST.year(e.d) + '.', '', W.hushed(e), e.i)); });
    return rows.length ? LOOK.label('Bad blood', rows.length) + '<div class="list boxed">' + rows.join('') + '</div>' + btn('go', 'badblood', 'wide', icon('bolt', 'sm') + 'All the bad blood in town') : '';
  };

  // People: the web, everyone they are tied to, and the family by generation.
  const SAYWHO = { friend: 'a close friend', enemy: 'no friend', work: 'at work', kin: 'family', heard: 'only heard the talk', nb: 'lives next door' };
  const people = (A, p, now) => {
    const ts = ties(p); let h = '';
    // What people say (S6-C, D21): five who know them in different ways, one line each, each from what that one
    // believes. A story that isn't true is said anyway; Only you know says so.
    const say = p.d || p.aw || !ST.Z || !ST.Z.sayAbout ? null : ST.Z.sayAbout(ST.T, p, now.day);
    if (say && say.lines.length) h += LOOK.label('What people say') + '<div class="list boxed">' + say.lines.map((x) => { const q = P(x.id), rel = x.role === 'enemy' ? 'no friend of ' + ST.pro(p, 'his') : SAYWHO[x.role] || ''; return LOOK.row({ act: 'person', arg: q.id, face: face(q, 32), title: '“' + esc(x.t) + '”', sub: esc(q.fn + ' ' + q.ln + (rel ? ', ' + rel : '')) + (x.stance === 'doubts' ? ' · has doubts' : x.stance === 'refuses' ? ' · won’t believe it' : '') + (x.wrong && x.stance === 'believes' ? ' <span class="tag sec">Only you know</span> It isn’t true.' : '') }); }).join('') + '</div>';
    // Words of theirs that stuck (S17-B, D28): what they said, when, and how it turned out.
    { const sd = ST.saidBy ? ST.saidBy(p) : []; if (sd.length) h += LOOK.label('Said', sd.length > 1 ? sd.length : null) + '<div class="list boxed">' + sd.slice(0, UI.lim(A, 5)).map((x) => LOOK.row({ act: 'event', arg: x.ev, title: '“' + esc(x.t) + '”', sub: esc(x.n > 1 ? (x.y0 !== x.y ? x.y0 + ' to ' + x.y : x.y) + ' · said it ' + (x.n === 2 ? 'twice' : ST.W.lcNum(x.n) + ' times') + (x.ok + x.no ? ' · ' + (x.ok ? 'right ' + (x.ok === 1 ? 'once' : x.ok === 2 ? 'twice' : ST.W.lcNum(x.ok) + ' times') : 'never right yet') : '') : x.y + ' · heard by ' + x.heard + (x.how > 0 ? (x.k === 'promise' ? ' · kept' : ' · came true') : x.how < 0 ? (x.k === 'promise' ? ' · broken' : ' · wrong') : x.open ? ' · we’ll see' : '')) })).join('') + '</div>' + UI.moreBtn(A, sd.length, 5); }
    // Next door (S1-A): the grown-ups living on either side and across the block, above everyone else.
    const nbs = p.d || p.aw ? [] : ST.nbAdults(p).slice(0, 8);
    if (nbs.length) h += '<div class="gen"><span class="lbl">Next door</span><div class="chips">' + nbs.map((o) => chipP(o, 'Age ' + ST.ageW(o, ST.age(o, now.day), now.day))).join('') + '</div></div>';
    // The carpool (S4-B, R7): who rides to work with them.
    const cp = !p.d && !p.aw && p.cp >= 0 ? P(p.cp) : null;
    if (cp && !cp.d && !cp.aw && cp.cp === p.id) h += '<div class="gen"><span class="lbl">Rides to work with</span><div class="chips">' + chipP(cp, p.com ? 'To ' + p.com.town : 'Carpool') + '</div></div>';
    // The family table (S5-A, R30): where they sat last Thanksgiving.
    const tb = !p.d && !p.aw && W.tableOf ? W.tableOf(p) : null;
    if (tb) h += '<div class="gen"><span class="lbl">' + esc(tb.own ? 'Hosts Thanksgiving' : 'Thanksgiving at ' + tb.host.fn + '’s') + '</span><div class="chips">' + (tb.own ? '<span class="chip">' + esc(W.numw(tb.n) + ' at the table') + '</span>' : chipP(tb.host, W.numw(tb.n) + ' at the table')) + '</div></div>';
    if (ts.length) {
      h += '<div class="card">' + web(p, ts) + '<div class="chips">' + [['love', 'Love'], ['family', 'Family'], ['friend', 'Friends'], ['bad', 'Bad blood']].map((k) => '<span class="chip"><i class="dot" style="background:' + KCOL[k[0]] + '"></i>' + k[1] + '</span>').join('') + '</div></div>';
      h += '<p class="hint">Tap anyone to see how it got this way.</p><div class="list boxed">' + ts.slice(0, UI.lim(A, 40)).map((t) => btn('tie', p.id + ':' + t.o.id, 'row has-face', face(t.o, 40) + '<span class="body"><span class="name">' + esc(ST.full(t.o)) + '</span><span class="meta" style="color:' + KCOL[t.kind] + '">' + esc(t.label) + (t.o.d ? ' · died ' + ST.year(t.o.d) : t.o.aw ? ' · away' : '') + '</span></span><span class="end"><span class="meter"><i style="width:' + Math.max(6, Math.abs(t.v)) + '%;background:' + (t.v < 0 ? 'var(--trouble)' : KCOL[t.kind]) + '"></i></span></span>')).join('') + '</div>';
      h += UI.moreBtn(A, ts.length, 40, 'people');
    } else h += empty('Keeps to ' + ST.pro(p, 'himself') + '.');
    const g = (lb, ids) => { const l = ids.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x); return l.length ? '<div class="gen"><span class="lbl">' + lb + '</span><div class="chips">' + l.map((o) => chipP(o, o.d ? ST.year(o.b) + ' to ' + ST.year(o.d) : o.aw ? 'Away' : 'Age ' + ST.age(o, now.day))).join('') + '</div></div>' : ''; };
    // Husbands and wives, the living, the late and the divorced (E48): "Herbert Cline · Late husband · died 2026".
    const sps = W.spouses(p), spRow = (id) => { const o = P(id), lab = ST.relLabel(p, o); return LOOK.row({ act: 'person', arg: o.id, face: face(o, 40, o.d ? { cls: 'late' } : null), title: esc(ST.full(o)), sub: esc((/^(Late|Ex-)/.test(lab) ? lab : sps.late.indexOf(id) >= 0 ? 'Late ' + lab.toLowerCase() : sps.ex.indexOf(id) >= 0 ? (o.sex === 'm' ? 'Ex-husband' : 'Ex-wife') : lab) + (o.d ? ' · died ' + ST.year(o.d) : o.aw ? ' · lives away' : '')) }); };
    const spIds = sps.now.concat(sps.late, sps.ex).filter((id) => P(id));
    // S8-A (R40, R23): a father or mother by blood the tree does not show, their child by blood, a twin, a baby lost, and
    // a couple waiting for one. Whose child it is stays Only you know until it comes out.
    const T8 = ST.T, blood = [], sec = '<span class="tag sec">Only you know</span>', bl = (o, open) => { if (o) blood.push(LOOK.row({ act: 'person', arg: o.id, face: face(o, 40, o.d ? { cls: 'late' } : null), title: esc(ST.full(o)), sub: esc(ST.relLabel(p, o)) + (open ? '' : ' ' + sec) })); };
    if (p.tf >= 0) bl(P(p.tf), p.tfe > 0); if (p.tm >= 0) bl(P(p.tm), p.tfe > 0);
    T8.P.forEach((o) => { if (o.tf === p.id || o.tm === p.id) bl(o, o.tfe > 0); });
    const tw = W.twinOf(p), notes = []; if (tw) notes.push(btn('person', tw.id, 'chip', 'Twin of ' + esc(tw.fn)));
    const priv = W.lostOne(p).map((x) => btn('event', x.ev, 'chip told', esc(x.text))).concat(W.trying(p) ? ['<span class="chip told">' + esc(W.trying(p)) + '</span>'] : []);
    const rows = [g('Grandparents', ST.grands(p)), g('Parents', p.pa), g('Brothers and sisters', ST.sibs(p)), g('Step-family', ST.stepFam(p)), g('Children', p.kids), g('Grandchildren', p.kids.reduce((x, k) => x.concat(P(k) ? P(k).kids : []), []))].filter((x) => x);
    h += '<div id="fam" class="famsec">' + LOOK.label('Family') + (spIds.length ? '<div class="list boxed">' + spIds.map(spRow).join('') + '</div>' : '') + (rows.length ? rows.join('<div class="genline"></div>') : spIds.length ? '' : empty('No family on record here.')) + (p.adp ? '<p class="hint">Adopted' + (ST.T.ei[p.tfe] ? ' in ' + ST.year(ST.T.ei[p.tfe].d) : p.arr > p.b ? ' in ' + ST.year(p.arr) : '') + '.</p>' : '') + (blood.length ? '<div class="list boxed">' + blood.join('') + '</div>' : '') + (notes.length ? '<div class="chips">' + notes.join('') + '</div>' : '') + (priv.length ? '<div class="card secret-card">' + sec + '<div class="chips">' + priv.join('') + '</div></div>' : '') + '</div>';
    h += btn('family', p.bn, 'wide', icon('tree', 'sm') + 'The whole ' + esc(p.bn) + ' family');
    h += badBlood(A, p);
    return h;
  };

  // Wants (S7-A, R14, I10): the dream they keep for life, since when and how often they tried, then what they want now.
  // A dream given up shows only under Only you know.
  UI.wantsCard = (A, p) => {
    const dr = W.dream ? W.dream(p) : null, g = p.goal && D.GOALS[p.goal.k] ? p.goal : null;
    if (!g && !(dr && dr.ok >= 0)) return '';
    let h = '<div class="card"><div class="lbl">Wants</div>';
    if (dr && dr.ok >= 0) h += '<div class="ctitle">' + esc(dr.title) + '</div><div class="ctext">' + 'The dream of a lifetime · ' + esc(dr.sub) + '</div>' + (dr.ok === 1 && dr.ev > 0 ? btn('event', dr.ev, 'strainwhy', 'The day ' + esc(ST.pro(p, 'he')) + ' made it') : '');
    if (g && !(dr && dr.ok === 0 && g.k === 'leave' && dr.k === 'leave')) h += '<div class="ctitle' + (dr && dr.ok >= 0 ? ' sm' : '') + '">' + (dr && dr.ok >= 0 ? 'For now: ' : '') + D.GOALS[g.k] + '</div><div class="ctext">Since ' + ST.dateStr(g.since) + '</div>';
    h += '</div>';
    // (one card for one dream: past 60 the Regrets card says it in their own words, S7 review)
    if (dr && dr.ok === -1 && !(ST.age(p, A.now().day) >= 60 && (p.rg || []).some((r) => r[0] === dr.k))) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(dr.sub) + '.</p>' + (dr.ev > 0 ? btn('event', dr.ev, 'strainwhy', 'See it') : '') + '</div>';
    return h;
  };
  // S2-A (R9): whether they believe what they heard. Someone who refuses a story that has come out "still won't believe it".
  // S10-B (R75): and how it sits with them, by the year and the years they were young in.
  const CAREW = (v) => (v > 0 ? '<span class="tag sec">Thinks it’s a scandal</span> ' : v < 0 ? '<span class="tag sec">Doesn’t care</span> ' : '');
  const STANCE = (k) => (k.stance === 'refuses' ? '<span class="tag bad">' + (k.r.pub ? 'Still won’t believe it' : 'Won’t believe it') + '</span> ' : k.stance === 'doubts' ? '<span class="tag sec">Doubts it</span> ' : '<span class="tag">Believes it</span> ');
  // Details (the old Mind tab): needs, wants and fears, beliefs, what shaped them, standing, what they have heard, memories.
  const details = (A, p, now) => {
    const T = ST.T, gone = !!(p.d || p.aw); let h = LOOK.label('Details');
    if (!gone) h += '<div class="needs">' + NEEDS.map((n, i) => '<div class="need"><div><span>' + n[0] + '</span><b>' + p.n[i] + '</b></div>' + bar(p.n[i], p.n[i] < 30 ? 'var(--trouble)' : n[1]) + '</div>').join('') + '</div>';
    if (!gone) h += UI.wantsCard(A, p);
    // Regrets (S7-A, R14): what someone over 60 gave up on, in their own words.
    { const rg = !gone && W.regrets ? W.regrets(p).filter((r) => r.late || ST.age(p, now.day) >= 60) : []; if (rg.length) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><div class="lbl">Regrets</div>' + rg.map((r) => '<p class="ctext ink">“' + esc(r.text) + '”</p>' + (r.ev > 0 ? btn('event', r.ev, 'strainwhy', 'When ' + esc(ST.pro(p, 'he')) + ' stopped talking about it') : '')).join('') + '</div>'; }
    if (!gone) h += '<div class="card"><div class="lbl">Fears</div><div class="ctitle">' + D.FEARS[p.fear] + '</div></div>';
    h += LOOK.label('Believes') + '<div class="chips">' + ST.beliefs(p).map((b) => '<span class="chip">' + b + '</span>').join('') + '</div>';
    // Why he's like this (S2-B, R13 and D14): what changed them, and the fears a bad memory left, each with its cause.
    { const wl = W.whyLike ? W.whyLike(p) : []; if (wl.length) h += LOOK.label('Why ' + ST.pro(p, 'he') + '’s like this') + '<div class="chips">' + wl.map((x) => btn('event', x.ev, 'chip', esc(x.text) + '\u00a0›', x.text + ': what did it')).join('') + '</div>'; }
    if (p.sh && p.sh.length) h += LOOK.label('Shaped by') + '<div class="chips">' + p.sh.map((b) => { const t = ST.shapedBy(p, b); return t ? btn(t[0], t[1], 'chip', esc(b) + ' ›', b + ': what did it') : '<span class="chip">' + esc(b) + '</span>'; }).join('') + '</div>';
    h += UI.standCard(A, p);
    const heard = ST.knows(p).filter((k) => !k.own);
    h += LOOK.label('What ' + ST.pro(p, 'he') + '’s heard', heard.length || null);
    // (Old talk is listed below: nothing new is what the empty line says when they still remember old stories.)
    h += heard.length ? '<div class="list">' + heard.map((k) => btn('rumor', k.r.i, 'erow', '<span class="dot" style="background:var(--gossip)"></span><span class="ebody"><span class="etext">' + esc(ST.rumorText(k.r, k.ver)) + '</span><span class="emeta">' + (k.wrong ? (k.r.x && k.r.x.unproven ? '<span class="tag sec">Unproven</span>' : '<span class="tag bad">Wrong story</span>') : '<span class="tag ok">True</span>') + ' ' + STANCE(k) + (k.stance === 'refuses' ? '' : CAREW(W.careOfIt(p, k.r))) + (k.r.pub ? 'common knowledge' : Object.keys(k.r.kn).length + ' people know') + '</span></span>')).join('') + '</div>' : empty(((p.ko || []).length ? 'Nothing new has reached ' : 'No gossip has reached ') + him(p) + '.');
    // Old talk (S6-A, R19): stories that died down long ago, still remembered, told in the past, one row a story (the
    // same words twice, two stories about the same thing, show once).
    const oldRow = (r, ver, meta) => btn('rumor', r.i, 'erow faded', '<span class="dot" style="background:var(--ink-3)"></span><span class="ebody"><span class="etext">' + esc('Back in ' + ST.year(r.born) + ': ' + ST.oldText(r, ver)) + '</span><span class="emeta">' + (r.v[ver].tw === 2 ? '<span class="tag bad">Wrong story</span> ' : '') + meta + '</span></span>');
    const seenT = {}, old = (p.ko || []).map((i) => T.R[i]).filter((r) => { if (!r || r.dead || r.kn[p.id] == null || (p.kn && p.kn.indexOf(r.i) >= 0)) return false; const t = ST.oldText(r, r.kn[p.id]); if (seenT[t]) return false; seenT[t] = 1; return true; });
    if (old.length) h += LOOK.label('Old talk ' + ST.pro(p, 'he') + ' remembers', old.length) + '<div class="list oldtalk">' + old.map((r) => oldRow(r, r.kn[p.id], 'Still on ' + ST.pro(p, 'his') + ' mind')).join('') + '</div>';
    // The old talk about them (what the Town tab's Old talk list leads to): the version most of the town heard.
    const seenA = {}, about = ((W.oldTalk().by || {})[p.id] || []).map((i) => T.R[i]).filter((r) => { if (!r || !r.old) return false; const t = ST.oldText(r, 0); if (seenA[t]) return false; seenA[t] = 1; return true; });
    if (about.length) h += LOOK.label('What the town still remembers about ' + him(p), about.length) + '<div class="list oldtalk">' + about.map((r) => { const n = ST.remembered ? ST.remembered(r) : 0; return oldRow(r, 0, n ? (n === 1 ? 'One person still thinks about it' : W.numw(n) + ' still think about it') : 'Hardly anyone thinks about it now'); } /* (the same count as the story's page, S6 review) */).join('') + '</div>';
    const mem = (p.mem || []).map((m) => [m[1], T.ei[m[0]]]).filter((m) => m[1] && Math.abs(m[0]) >= 2 && !W.hushed(m[1])).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]) || y[1].d - x[1].d).slice(0, 8);
    h += LOOK.label('Carries with ' + him(p));
    h += mem.length ? '<div class="list">' + mem.map((m) => btn('event', m[1].i, 'erow', '<span class="dot" style="background:' + (m[0] > 0 ? 'var(--family)' : 'var(--loss)') + '"></span><span class="ebody"><span class="etext">' + esc(ST.text(m[1])) + '</span><span class="emeta">' + ST.year(m[1].d) + ' · ' + (m[0] >= 3 ? 'one of the best days' : m[0] > 0 ? 'a good memory' : m[0] <= -3 ? 'never got over it' : 'still stings') + '</span></span>')).join('') + '</div>' : empty('Nothing heavy.');
    h += UI.personMind(A, p);
    h += btn('tab', 'now', 'wide', icon('back', 'sm') + 'Back to ' + esc(p.fn) + ' now');
    return h;
  };
  UI.personTies = ties;

  // ---------- search (E47): people by the start of a name, also a maiden name; places; what happened ----------
  UI.searchResults = (A) => {
    W.use(A);
    const T = ST.T, now = A.now(), q = (A.V.q || '').trim();
    if (q.length < 2) return '<p class="hint">Type a name, a place, a year, or something that happened: “flood”, “Dunn”, “divorce 1994”. People are found by nickname, job, the way they are or their circle too: “teacher”, “nosy”, “choir”.</p>';
    const r = ST.search(q, now, UI.lim(A, 40) + 41), s = q.toLowerCase(), via = {};
    // A name has to match at the start of a word ("ward" is Wendy Ward, not Howard). Jobs, traits, circles and notes stay.
    let ppl = r.people.filter((p) => { if (r.why[p.id]) return true; const m = W.match(p, q); if (m) { if (m.via) via[p.id] = m.via; return true; } return !!(p.job && here(p) && p.job.role.toLowerCase().indexOf(s) >= 0); });
    const seen = {}; ppl.forEach((p) => { seen[p.id] = 1; });
    T.P.forEach((p) => { if (seen[p.id]) return; const m = W.match(p, q); if (m) { if (m.via) via[p.id] = m.via; ppl.push(p); } });
    ppl = ppl.filter((p, i) => i < 400);
    let h = '';
    if (ppl.length) h += LOOK.label('People', ppl.length) + '<div class="list boxed">' + ppl.slice(0, UI.lim(A, 12)).map((p) => { const why = r.why[p.id] || via[p.id]; return LOOK.personRow(p, { q: q, sub: why ? (why.length > 60 ? why.slice(0, 58) + '…' : why) : null }); }).join('') + '</div>' + UI.moreBtn(A, ppl.length, 12, 'people');
    // An animal by its name or its breed (S13-B, D44).
    { const ans = W.matchAnimals(q, true); if (ans.length) h += LOOK.label('Animals', ans.length) + '<div class="list boxed">' + ans.slice(0, 10).map((a) => UI.animalRow(a, W.animalNow(a))).join('') + '</div>'; }
    if (r.places.length) h += LOOK.label('Places', r.places.length) + '<div class="list boxed">' + r.places.slice(0, UI.lim(A, 8)).map((l) => LOOK.row({ act: 'place', arg: l.i, icon: 'pin', title: esc(ST.plName(l).replace(/^./, (c) => c.toUpperCase())), sub: ST.plKind(l) + ' · ' + esc(l.st) })).join('') + '</div>' + UI.moreBtn(A, r.places.length, 8, 'places');
    if (r.events.length) h += LOOK.label('Things that happened', r.events.length + (r.events.length >= r.cap ? '+' : '')) + '<div class="list">' + r.events.slice(0, UI.lim(A, 40)).map((e) => UI.erow(e, now, true)).join('') + '</div>' + UI.moreBtn(A, r.events.length, 40);
    return h || peek(A, 'Nobody called that. Try a first name?');
  };
  UI.search = (A) => LOOK.topbar({ eye: 'Search', title: 'Search the town' })
    + '<div class="askrow searchrow"><label class="search-field">' + icon('search', 'sm') + '<input id="sq" type="search" placeholder="A person, a place, a year" value="' + esc(A.V.q || '') + '" autocomplete="off" aria-label="Search the town"></label>' + btn('back', null, 'link cancel', 'Cancel') + '</div>'
    + '<div id="sres">' + UI.searchResults(A) + '</div>';
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
