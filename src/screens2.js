// Small Town: screens and cards for the deeper layers. Skills, health, school, circles, diaries, childhood,
// promises, debts, belongings, town money, cases, legends, and the town next door.
(function (ST) {
  'use strict';
  const D = ST.D, P = ST.P, here = ST.here, HH = ST.HH, X = ST.X, UI = ST.UI, esc = UI.esc, svg = UI.svg, linked = UI.linked, LINK = UI.LINK, erow = UI.erow, prow = UI.prow;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  const head = (eye, title, right, small) => '<div class="head">' + btn('back', null, 'rb', svg('back', 20), 'Back') + '<div class="htext"><div class="eye">' + eye + '</div><h1' + (small ? ' class="sm"' : '') + '>' + esc(title) + '</h1></div>' + (right || '') + '</div>';
  const shead = (label, right) => '<div class="shead"><span class="lbl">' + label + '</span>' + (right || '') + '</div>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const bar = (pct, col) => '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, pct)) + '%;background:' + col + '"></i></div>';
  const nm = (id) => linked(LINK.p(id));
  // Money in the dollars of its day (R46): the day it moved, or today when left out.
  // Where last year's money went (PREP before S14): the taxes and the hall's own costs in the hall's book, the
  // pay in every other town office's own book, and whatever is left between those and what the bank gained or lost: street work, a new
  // roof, a job brought back; or, the other way, money from the county. So the four always add up to the line above.
  UI.townLastYear = (l, day) => {
    const T = ST.T, y = ST.year(day), r = ST.dbYear(l, y), m = (n) => ST.cash(n, day); if (!r || !(r.i > 0) || T.bud.net == null) return '';
    const pay = ST.W.townPay(y), rest = Math.round(r.i - pay - r.o - T.bud.net), big = Math.abs(rest) >= 100;
    return '<p class="hint" style="padding:0">Taxes brought in ' + m(r.i) + '. ' + m(r.o) + ' of it went on the town hall and its staff, and ' + m(pay) + ' on the staff at the school, the police and the rest.' + (!big ? '' : rest > 0 ? ' The other ' + m(rest) + ' went on streets, repairs and the rest.' : ' Another ' + m(-rest) + ' came in from elsewhere.') + '</p>';
  };
  const money = (v, day) => ST.cash(v, day);
  const secret = '<span class="tag sec">Only you know</span>';
  const pchip = (p, sub) => btn('person', p.id, 'pchip', '<span class="av s">' + esc(p.fn.charAt(0) + p.ln.charAt(0)) + '</span><span>' + esc(ST.full(p)) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>');
  const PW = { pay: 'to pay back the money', sober: 'to stop drinking', home: 'to come home for Christmas', keep: 'to keep the place going', job: 'the place would be theirs someday', vote: '' };
  const stTag = (w) => (w.st === 1 ? '<span class="tag ok">Kept</span>' : w.st === 2 ? '<span class="tag bad">Broken</span>' : w.st === 3 ? '<span class="tag">Dropped</span>' : '<span class="tag">Standing</span>');
  const promLine = (w) => (w.k === 'vote' ? 'To ' + (w.x.dir > 0 ? 'push through ' : 'stop ') + D.ISSUES[w.x.k] : (w.k === 'keep' || w.k === 'job' ? PW[w.k].replace('the place', w.x.name) : PW[w.k]).replace(/^./, (c) => c.toUpperCase()));

  // ---------- extra cards on a person's Now tab ----------
  UI.personNow = (A, p) => {
    const T = ST.T, now = A.now(), a = ST.age(p, now.day), gone = p.d || p.aw; let h = '';
    if (p.hb && Object.keys(p.hb).length || (p.job && p.js)) {
      h += shead('Good at');
      h += '<div class="card">' + Object.keys(p.hb || {}).sort((x, y) => p.hb[y] - p.hb[x]).map((k) => '<div class="kv"><span>' + D.HOBBY[k] + (p.hbBy && p.hbBy[k] != null && P(p.hbBy[k]) ? ' <span class="mut">· from ' + esc(P(p.hbBy[k]).fn) + '</span>' : '') + '</span><b>' + (gone ? '' : X.skillWord(p, k)) + '</b></div>' + bar(p.hb[k], 'var(--town)')).join('') + (p.job && !gone ? '<div class="kv"><span>The job</span><b>' + (p.js > 80 ? 'A master at it' : p.js > 60 ? 'Knows it cold' : p.js > 40 ? 'Solid' : 'Still learning') + '</b></div>' + bar(p.js, 'var(--work)') : '') + '</div>';
    }
    // Crossed a picket line (S9-C, R54): a plain fact, for good.
    { const cx = ST.W.crossedLine(p); if (cx) h += '<div class="list">' + btn('event', cx.ev, 'kv', '<span>' + esc(cx.t) + '</span><b>' + esc(cx.sub) + '</b>') + '</div>'; }
    if (gone) return h;
    // The fair project and the summer job (S9-B, R60, R62).
    { const fo = ST.W.fairOf(p); if (fo) h += '<div class="list">' + (T.ei[p.fp.ev] ? btn('event', p.fp.ev, 'kv', '<span>' + esc(fo) + '</span><b>since January</b>') : kv(esc(fo), '')) + '</div>'; }
    const hc = (p.hc || []).slice();
    if (hc.length || p.preg) {
      h += shead('Health');
      h += '<div class="card">' + (p.preg ? '<div class="kv"><span>Expecting' + (p.preg.told ? '' : ' ' + secret) + '</span><b>Due in ' + ST.MON[ST.ymd(p.preg.due).m] + '</b></div>' : '') + hc.map((c) => kv(D.COND[c[0]] + (c[0] === 'mem' ? (c[2] >= 3 ? ', badly' : c[2] === 2 ? ', and getting worse' : '') : ''), 'since ' + ST.year(c[1]))).join('') + '</div>'; // a low stretch has its own card on the Now tab (S2)
    }
    if (p.st === 'student' && a >= 5) {
      const t = X.teacherOf(p);
      h += shead('School');
      h += '<div class="card">' + kv('Grade', X.grade(p, now.day)) + (p.gp != null ? kv('Marks', (p.gp >= 3.5 ? 'A' : p.gp >= 2.7 ? 'B' : p.gp >= 1.8 ? 'C' : p.gp >= 1.2 ? 'D' : 'Failing') + ' student') : '') + kv('Best at', X.subject(p)) + (W8().crowd(p) ? kv('Runs with', cap(W8().crowd(p))) : '') + (t ? kv('Teacher', nm(t.id)) : T.flags.schoolClosed ? kv('School', 'Rides the bus to Milford') : '') + '</div>';
    }
    const gs = (p.g || []).map((i) => T.G[i]).filter((g) => g && !g.gone);
    if (gs.length) { h += shead('Circles'); h += '<div class="chips">' + gs.map((g) => btn('group', g.i, 'chip', esc(ST.groupName(g)) + (D.GROUPS[g.k].priv ? ' · only you know' : g.lead === p.id ? ' · runs it' : ''))).join('') + '</div>'; }
    if (a >= 10) h += btn('diary', p.id, 'wide', svg('paper', 20) + esc(p.fn) + '’s diary');
    return h;
  };
  // ---------- extra cards on a person's Mind tab ----------
  UI.personMind = (A, p) => {
    const T = ST.T, c = p.ch || {}; let h = '';
    const kids = [];
    if (c.bf >= 0 && P(c.bf)) kids.push(kv('Best friend growing up', nm(c.bf)));
    if (c.bully >= 0 && P(c.bully)) kids.push(kv('Bullied by', nm(c.bully)));
    if (c.teach >= 0 && P(c.teach)) kids.push(kv('The teacher who mattered', nm(c.teach)));
    const bullied = T.P.filter((o) => o.ch && o.ch.bully === p.id); if (bullied.length) kids.push(kv('Picked on', bullied.slice(0, 3).map((o) => nm(o.id)).join(', ')));
    if (kids.length) h += shead('Childhood') + '<div class="card">' + kids.join('') + '</div>';
    if ((p.fav != null && p.fav >= 0 && P(p.fav)) || p.will) {
      h += shead('Family, privately');
      h += '<div class="card hot"><div>' + secret + '</div>' + (p.fav != null && p.fav >= 0 && P(p.fav) ? kv('Favorite child', nm(p.fav)) : '') + (p.will ? kv('The will leaves most to', nm(p.will.m)) + (p.will.c.length ? kv('Cut out', p.will.c.map(nm).join(', ')) : '') : '') + '</div>';
    }
    // The same promise made again and again (to stop drinking, S7 review) is one row, the latest, with how many times.
    const fold = (L) => { const seen = {}, out = []; for (let i = L.length - 1; i >= 0; i--) { const w = L[i], k = w.k + ':' + w.a + ':' + w.b + ':' + ((w.x && w.x.name) || ''); if (seen[k]) { seen[k].n++; continue; } seen[k] = { w: w, n: 1 }; out.push(seen[k]); } return out.slice(0, 6); };
    const times = (n) => (n > 1 ? ' <small class="sub">· ' + ST.W.numw(n).toLowerCase() + ' times</small>' : '');
    const madeF = fold((T.W || []).filter((w) => w.a === p.id)), gotF = fold((T.W || []).filter((w) => w.b === p.id)), made = madeF.map((x) => x.w), got = gotF.map((x) => x.w), nOf = (w) => (madeF.find((x) => x.w === w) || gotF.find((x) => x.w === w)).n;
    if (made.length || got.length) {
      h += shead('Promises');
      h += '<div class="card">' + made.map((w) => '<div class="kv"><span>' + (w.k === 'job' && w.b >= 0 && P(w.b) ? 'Told ' + nm(w.b) + ' that ' + esc(w.x.name) + ' would be ' + ST.pro(P(w.b), 'hers') + ' someday' : esc(promLine(w)) + (w.b >= 0 ? ', to ' + nm(w.b) : ', to the voters')) + times(nOf(w)) + '</span><b>' + stTag(w) + '</b></div>').join('') + got.map((w) => '<div class="kv"><span>' + nm(w.a) + ' promised ' + (w.k === 'job' ? esc(w.x.name) + ' would be ' + ST.pro(p, 'hers') : PW[w.k].replace('the place', w.x && w.x.name ? esc(w.x.name) : 'the place')) + times(nOf(w)) + '</span><b>' + stTag(w) + '</b></div>').join('') + '</div>';
    }
    const loans = (T.D || []).filter((d) => (d.a === p.id || d.b === p.id)), owed = p.fv ? Object.keys(p.fv).filter((k) => p.fv[k] > 0 && P(+k) && !P(+k).d) : [], owes = T.live.map(P).filter((o) => o.fv && o.fv[p.id] > 0);
    if (loans.length || owed.length || owes.length) {
      h += shead('Debts and favors');
      h += '<div class="card">' + loans.slice(-5).map((d) => (d.hs != null ? kv((d.a === p.id ? 'Sold ' + btn('place', d.hs, 'nm', esc(ST.plWord(T.L[d.hs], d.d))) + ' to ' + nm(d.b) : 'Bought ' + btn('place', d.hs, 'nm', esc(ST.plWord(T.L[d.hs], d.d))) + ' from ' + nm(d.a)) + ' on a handshake, ' + ST.year(d.d), d.paid ? '<span class="tag ok">Paid for</span>' : d.bad ? '<span class="tag">Let go</span>' : money(d.left, T.day) + ' to go') : '<div class="kv"><span>' + (d.a === p.id ? 'Lent ' + nm(d.b) : 'Borrowed from ' + nm(d.a)) + ' ' + money(d.amt, d.d) + (T.ei[d.ev] && T.ei[d.ev].x && T.ei[d.ev].x.an != null ? ' for ' + esc(ST.billW(T.ei[d.ev].x)) : '') + ', ' + ST.year(d.d) + '</span><b>' + (d.paid ? '<span class="tag ok">Paid back</span>' : d.bad ? '<span class="tag bad">Never paid</span>' : '<span class="tag">Owed</span>') + '</b></div>')).join('') + (owed.length ? kv('Is owed a favor by', owed.slice(0, 5).map((k) => nm(+k)).join(', ')) : '') + (owes.length ? kv('Owes a favor to', owes.slice(0, 5).map((o) => nm(o.id)).join(', ')) : '') + '</div>';
    }
    return h;
  };
  // ---------- supper (S17-C, D27) ----------
  // Tonight's from six o'clock on, else last night's: the row on the household's page and under a day strip, and its sheet.
  UI.supperDay = (now) => (now.hour >= 18 ? now.day : now.day - 1);
  UI.supperRow = (A, h0, now, day) => {
    const d = day == null ? UI.supperDay(now) : day, s = ST.Z && ST.Z.supper ? ST.Z.supper(ST.T, h0, d) : null; if (!s || s.none || (!s.seats.length && !s.away.length)) return '';
    return '<div class="list boxed">' + ST.LOOK.row({ act: 'supper', arg: h0.i + ':' + d, face: s.seats.length ? ST.LOOK.faceStack(s.seats.map(P), 32, 3) : ST.LOOK.faceStack(h0.m.map(P), 32, 3), title: 'Supper at the ' + esc(ST.plural(ST.hhName(h0))) + '’', sub: (d === now.day ? 'Tonight' : d === now.day - 1 ? 'Last night' : ST.dateStr(d).split(',')[0]) + ' · ' + (s.seats.length === h0.m.length ? 'Everybody home' : s.seats.length ? s.seats.length + ' of ' + h0.m.length + ' at the table' : 'Nobody home for it') }) + '</div>';
  };
  UI.supperSheet = (A, h0, day) => {
    const T = ST.T, now = A.now(), s = h0 && ST.Z.supper(T, h0, day), W = ST.W; if (!s || s.none) return '<div class="note">There’s nothing to see there.</div>';
    const row = (id, sub) => btn('person', id, 'pchip', ST.LOOK.face(P(id), 28, { ring: false }) + '<span>' + esc(P(id).fn) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>');
    return '<div class="eye">' + esc(ST.dateStr(day)) + ' · 6 PM</div><h2>Supper at the ' + esc(ST.plural(ST.hhName(h0))) + '’</h2><p class="ctext">' + esc(s.meal) + '.' + (s.hol ? ' The big table was earlier in the day.' : '') + (s.who ? ' ' + esc(s.who) : '') + '</p>'
      + (s.mev > 0 && T.ei[s.mev] ? btn('event', s.mev, 'strainwhy', 'Who brought it, and why') : '')
      + (s.seats.length ? '<div class="lbl" style="padding-top:6px">At the table</div><div class="chips">' + s.seats.map((id) => row(id)).join('') + '</div>' : '')
      + (s.away.length ? '<div class="lbl" style="padding-top:6px">Not at the table</div><div class="chips">' + s.away.map((x) => row(x.id, x.t.replace(/^./, (c) => c.toUpperCase()) + (x.warm && s.seats.length ? '. A plate in the oven' : ''))).join('') + '</div>' : '')
      + (s.chair ? '<p class="ctext">' + esc(s.chair.t) + '</p>' + (s.chair.ev > 0 ? btn('event', s.chair.ev, 'strainwhy', 'Why') : '') : '')
      + '<div class="story2 speech">' + s.lines.map((l) => '<div class="sline">' + (l.w >= 0 ? '<b>' + esc(P(l.w).fn) + '</b> “' + esc(l.t) + '”' : esc(l.t)) + (l.ev > 0 && T.ei[l.ev] ? ' ' + btn('event', l.ev, 'nm', 'See it') : '') + '</div>').join('') + '</div>'
      + s.quiet.map((x) => '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(x.t) + '</p>' + (x.ev > 0 ? btn('event', x.ev, 'strainwhy', 'What it is') : '') + '</div>').join('')
      + (s.thin ? '<div class="note">' + esc(W.adult(s.thin)) + '</div>' : '');
  };
  // ---------- a household's belongings ----------
  UI.hhMore = (A, h0, pl) => {
    const now = A.now(); let h = '<div class="shead"><span class="lbl">Belongings</span></div><div class="card">';
    { const v = ST.veh(h0); h += v ? btn('vehicle', v.i, 'kv', '<span>In the driveway</span><b>' + esc(ST.W.truck(h0) + (v.c < 25 ? ', on its last legs' : v.c < 55 ? ', rough but running' : ', runs fine')) + '</b>') : kv('In the driveway', 'Nothing. They walk or catch rides.'); } // (tap it for its whole life, S20-C)
    { const tc = ST.W.hasTech(h0); if (tc) h += kv('Has', esc(tc)); } // (S10-B, R69)
    // A teen's first car (S8-B, R39).
    { const v = ST.veh2(h0); if (v && P(h0.truck2.who)) h += btn('vehicle', v.i, 'kv', '<span>' + esc(P(h0.truck2.who).fn) + '’s first car</span><b>' + esc(cap(ST.truckW(v))) + '</b>'); }
    if (pl && (pl.k === 'home' || pl.k === 'farm') && pl.cd != null) h += kv('The house', pl.cd > 75 ? 'Well kept' : pl.cd > 50 ? 'Lived in' : pl.cd >= 35 ? 'Showing its age' : '<span class="tag role" style="margin-left:0">' + (pl.cd > 25 ? 'Needs work' : 'Falling apart') + '</span>') + bar(pl.cd, pl.cd < 30 ? 'var(--trouble)' : 'var(--family)') + (pl.k === 'home' ? kv('Worth about', money(X.value(pl))) + (h0.own ? kv('Property tax', money(Math.round(X.value(pl) * 0.0165 * ST.T.bud.rate)) + ' a year') : '') : '');
    return h + '</div>' + (UI.homeWork ? UI.homeWork(A, h0) : '') + UI.thingRows(ST.thingsOf(h0), true) + (pl && pl.k === 'home' && UI.inside ? btn('inside', pl.i, 'wide', ST.LOOK.icon('home', 'sm') + 'Step inside') : '') + UI.supperRow(A, h0, now) + UI.xmasRow(A, h0, now) + UI.photoWall(A, 'h' + h0.i);
  };
  // The school's crowds, this year's craze and the class lists (S8-B, R38, R39, D42).
  const W8 = () => ST.W;
  const schoolMore = (A, l) => {
    const T = ST.T, now = A.now(); let h = '';
    if (!T.flags.schoolClosed) {
      const cz = ST.crazeNow(T, now.day), c = cz && D.CRAZES[cz[0]], st = c && P(cz[2]);
      if (c) h += '<div class="card">' + kv('This year', esc(cap(c[3].replace(/^“|”$/g, ''))) + (st ? ' <span class="mut">(started by ' + nm(st.id) + ')</span>' : '')) + kv('How many kids do it', ST.crazeN(T, cz, now.day)) + '</div>';
      const cr = Object.keys(D.CROWDS).map((k) => [k, ST.crowdIds(T, k)]).filter((x) => x[1].length);
      if (cr.length) h += shead('The crowds') + '<div class="card">' + cr.map((x) => '<div class="kv"><span>' + esc(cap(D.CROWDS[x[0]])) + ' · ' + x[1].length + '</span><b>' + x[1].slice(0, 4).map((id) => btn('person', id, 'nm', esc(P(id).fn), ST.full(P(id)))).join(', ') + (x[1].length > 4 ? ' and ' + (x[1].length - 4) + ' more' : '') + '</b></div>').join('') + '</div>';
    }
    const ys = Object.keys(T.cls || {}).map(Number).sort((a, b) => b - a); if (!ys.length) return h;
    const y = ys.indexOf(+A.V.cls) >= 0 ? +A.V.cls : ys[0], C = W8().classOf(y), rows = W8().classList(y);
    h += '<div id="classof">' + shead('Class of ' + y + ' · ' + rows.length) + '</div>' + ST.LOOK.chips(ys.map((v) => [v, String(v)]), y, 'classy', 'scrollx');
    if (C.lines.length) h += '<div class="card">' + C.lines.map((x) => '<div class="ctext">' + UI.linked(x) + '</div>').join('') + '</div>';
    h += '<div class="list">' + rows.map((x) => prow(x.p, x.sub)).join('') + '</div>';
    if (C.re.length) h += shead('Reunions') + '<div class="list">' + C.re.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };
  // ---------- extra cards on a place ----------
  UI.placeMore = (A, l) => {
    const T = ST.T, now = A.now(), b = l.biz; let h = '';
    // Whose land a farm is (S9-C, R52), and the mill hands' union (R54).
    // Bought from outside (S10-B, R55), the post office counter and the Tuesday doctor (R74).
    { const ce = l.chain ? T.ei[l.chain] : null, be = l.k === 'bank' && T.bank && T.bank.sold ? T.ei[T.bank.sold] : null, L = [];
      if (ce) L.push([ce.i, 'Bought by a chain in ' + ST.year(ce.d) + '. It was ' + ce.x.was + '.']); if (be) L.push([be.i, 'Bought by a bigger bank in ' + ST.year(be.d) + '. It was ' + be.x.was + '.']);
      (T.lost || []).forEach((x) => { if (x[0] === 'post' && ST.postAt(T) === l) L.push([x[1], l.i === T.flags.post ? 'The post office counter has been here since ' + x[2] + '.' : 'The post office counter is here now.']); if (x[0] === 'doctor' && l.k === 'clinic') L.push([x[1], 'A doctor only on Tuesdays since ' + x[2] + '.']); });
      const cm = l.k === 'hall' ? ST.W.commissioner() : null; if (cm) L.push([cm.ev, ST.full(cm.p) + ' has been the county commissioner since ' + cm.since + ', at the courthouse in ' + T.seat.name + ' on weekdays.']);
      if (L.length) h += '<div class="card outside">' + L.map((x) => T.ei[x[0]] ? btn('event', x[0], 'strainwhy', esc(x[1])) : '<div class="ctext">' + esc(x[1]) + '</div>').join('') + '</div>'; }
    if (l.k === 'farm') { const f = ST.W.farmCard(l); if (f) h += shead('The land') + '<div class="card"><div class="ctitle">' + esc(f.title) + '</div>' + f.rows.map((x) => kv(x[0], esc(x[1]))).join('') + '</div>';
      const c = ST.W.herdCard(l); if (c) h += shead('The herd') + '<div class="card">' + (c.ev ? btn('event', c.ev, 'strainwhy', esc(c.t)) : '<div class="ctext">' + esc(c.t) + '</div>') + c.rows.map((x) => kv(x[0], esc(x[1]))).join('') + '</div>'; } // (S21-C, D57)
    return h + placeMore2(A, l);
  };
  // The mill hands' union, above the staff list (S9-C, R54).
  UI.unionCard = (A, l) => {
    const T = ST.T, now = A.now(), b = l.biz; let h = '';
    if (b && !b.closed && (b.union || b.stk || b.uv > 0)) {
      const st = ST.W.strike(now), v = b.uv > 0 ? T.ei[b.uv] : null; h += shead('The union') + '<div class="list">' + (st ? btn('event', st.ev, 'kv', '<span>' + esc(st.t) + '</span><b>On strike</b>') : kv('The hands', b.union ? 'Have a union' : 'Have no union')) + (v ? btn('event', v.i, 'kv', '<span>The last vote, ' + ST.year(v.d) + '</span><b>' + (v.x.won ? v.x.n + ' to ' + v.x.no + ', yes' : v.x.no + ' to ' + v.x.n + ', no') + '</b>') : '') + (b.se > 0 && T.ei[b.se] ? btn('event', b.se, 'kv', '<span>The last strike, ' + ST.year(T.ei[b.se].d) + '</span><b>' + T.ei[b.se].x.n + ' days</b>') : '') + '</div>';
    }
    return h;
  };
  const placeMore2 = (A, l) => {
    const T = ST.T, now = A.now(), b = l.biz; let h = '';
    // Water marks, the houses the town bought out, a bench, and the stone (S10-A, R68, R72).
    const fl = l.k === 'home' ? null : ST.W.floodLine(l);
    if (l.bo && T.ei[l.bo]) h += '<div class="card"><div class="ctitle">A house stood here</div><p class="ctext">' + esc('The town bought it out after ' + (T.ei[l.bo] ? 'the council voted in ' + ST.year(T.ei[l.bo].d) : 'the floods') + ', and let the grass grow.') + '</p>' + btn('event', l.bo, 'wide', 'The vote') + '</div>';
    if (fl) h += '<div class="list">' + btn('event', fl.ev, 'kv', '<span>' + esc(fl.t) + '</span>') + '</div>';
    if (l.bench && P(l.bench[0])) h += '<div class="list">' + btn('event', l.bench[1], 'kv', '<span>' + esc('A bench with ' + ST.full(P(l.bench[0])) + '’s name on it') + '</span>') + '</div>';
    // (S11-A, R79) What carries somebody's name here, and the wrecks at the bad spot beside it.
    if (l.hon && l.hon.length) h += shead('Named for someone') + '<div class="list">' + ST.honors().filter((x) => x.l === l).map((x) => btn('event', x.ev, 'kv', '<span>' + esc(cap(ST.honName(x.hk, P(x.id)))) + '</span><b>' + esc(ST.full(P(x.id)) + ', ' + ST.year(T.ei[x.ev] ? T.ei[x.ev].d : T.day)) + '</b>')).join('') + '</div>';
    { const sk = ST.W.spotOf(l), s = sk && T.spots ? T.spots[sk] : null; if (s && s.bad) { const es = s.evs.map((i) => T.ei[i]).filter((e) => e && ST.visible(e, now)).reverse(); if (es.length) h += shead('Wrecks ' + (ST.spotNick(sk) ? 'at ' + esc(ST.spotNick(sk)) : 'close by')) + '<p class="hint" style="padding:0 0 6px">' + esc(ST.W.spotLine(sk)) + '</p><div class="list">' + es.map((e) => erow(e, now, true)).join('') + '</div>'; } }
    if (l.k === 'park' && !l.bo && l === ST.firstLot('park')) { const st = ST.W.stone(); if (st.length) h += shead('The names on the stone') + '<div class="list">' + st.map((s) => btn('person', s.id, 'kv', '<span>' + esc(ST.full(P(s.id))) + '</span><b>' + esc((s.war ? s.war.replace(/^the /, 'The ') + ', ' : '') + s.y + (s.mia ? ', missing' : '')) + '</b>')).join('') + '</div>'; }
    // The fair is held in the park (S9-B, R60): who won what, year by year.
    if (l.k === 'park' && !l.bo) { const n = UI.lim(A, 5), fs = ST.W.fairs(400); if (fs.length) h += shead('Won at the fair') + '<div class="list">' + fs.slice(0, n).map((f) => '<div class="krow"><span class="lbl">' + f.y + '</span> ' + f.parts.map((x) => btn('person', x[0], 'nm', esc(ST.full(P(x[0])))) + ' <span class="mut">' + esc(x[1]) + '</span>').join(', ') + '</div>').join('') + '</div>' + UI.moreBtn(A, fs.length, 5, 'fairs'); }
    if (b && !b.pub && !b.closed && l.k !== 'mill' && l.k !== 'farm') h += '<div class="card">' + kv('Prices', (b.pr || 100) > 106 ? 'High, and people grumble' : (b.pr || 100) < 95 ? 'Cheap' : 'Fair') + kv('Trade this month', Math.round(X.trade(l) * 100) + '% of normal') + (T.leak > 4000 && l.k === 'grocery' ? kv('Going to Milford instead', money(T.leak) + ' a month, town-wide') : '') + '</div>';
    if (l.k === 'hall') {
      const B = T.bud, lastDay = ST.dnum(ST.year(T.day) - 1, 11, 31), seats = T.council.seats.map(P), cnt = { old: 0, grow: 0, swing: 0 }; seats.forEach((p) => { cnt[X.lean(p)]++; });
      h += shead('The town’s money');
      h += '<div class="card"><div class="ctitle">' + (B.cash < -25000 ? 'In the red' : B.cash < 15000 ? 'Scraping by' : B.cash > 90000 ? 'Flush' : 'Balanced') + '</div>' + kv('In the bank', money(Math.round(B.cash))) + kv('Last year', (B.net < 0 ? 'Lost ' : 'Gained ') + money(Math.abs(B.net), lastDay)) + (Math.abs(B.net) >= 100 && ST.WY(ST.year(T.day)).px / ST.WY(ST.year(lastDay)).px > 1.1 ? '<p class="hint" style="padding:0">About ' + money(Math.abs(B.net)) + ' in today’s dollars.</p>' : '') + UI.townLastYear(l, lastDay) + kv('Property tax rate', B.rate > 1.15 ? 'High' : B.rate < 0.9 ? 'Low' : 'Ordinary') + (B.cut ? kv('Jobs cut to save money', B.cut) : '') + kv('Houses are worth', (T.hv > 1.15 ? 'More than they used to be' : T.hv < 0.85 ? 'Less every year' : 'About what they were')) + '</div>';
      h += shead('Where the council stands');
      h += '<div class="card">' + kv('Old Town', cnt.old) + kv('Growth', cnt.grow) + kv('Could go either way', cnt.swing) + seats.map((p) => { const w = (T.W || []).filter((x) => x.k === 'vote' && x.a === p.id && x.st !== 3).pop(); return w ? '<div class="kv"><span>' + nm(p.id) + ' ran on: ' + esc(promLine(w).replace(/^To /, '')) + '</span><b>' + stTag(w) + '</b></div>' : ''; }).join('') + '</div>';
      const cn = ST.W.capNext(); if (cn) h += shead('Under the flagpole') + '<div class="list" data-future>' + btn('event', cn.ev, 'kv', '<span>The ' + cn.y + ' time capsule</span><b>opens ' + ST.dateStr(cn.open) + '</b>') + '</div>'; // (S9-B, R65)
    } else if (l.k === 'police') {
      const cs = (T.cases || []).filter((c) => c.k !== 'claim').slice(-12).reverse(), cl = (T.cases || []).filter((c) => c.k === 'claim').slice(-6).reverse();
      h += shead('Cases');
      h += cs.length ? '<div class="list">' + cs.map((c) => btn('case', c.i, 'erow', '<span class="dot" style="background:var(--trouble)"></span><span class="ebody"><span class="etext">' + esc(ST.CASEWORD[c.k].replace(/^./, (x) => x.toUpperCase()) + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : '')) + '</span><span class="emeta">' + ST.year(c.d) + ' · ' + (c.st === 'open' ? 'Open, ' + c.sus.length + (c.sus.length === 1 ? ' suspect' : ' suspects') : c.st === 'trial' ? 'Going to trial' : c.st === 'cold' ? 'Cold' : c.verdict ? 'Convicted' : 'Acquitted') + (c.wrong && !c.fixed ? ' <span class="tag sec">Wrong person</span>' : '') + '</span></span>')).join('') + '</div>' : '<div class="note">Nothing on the books. A quiet town, for now.</div>';
      if (cl.length) h += shead('Small claims') + '<div class="card">' + cl.map((c) => btn('case', c.i, 'kv', '<span>' + esc((P(c.v) ? ST.full(P(c.v)) : 'Somebody') + ' against ' + (P(c.def) ? ST.full(P(c.def)) : 'somebody')) + '</span><b>' + ST.year(c.d) + ' · ' + (c.st === 'filed' ? 'Waiting for the judge' : c.verdict ? 'Won' : c.vev ? 'Lost' : 'Dropped') + '</b>')).join('') + '</div>'; // (S18-C)
    } else if (l.k === 'school' && !T.flags.schoolClosed) {
      const ts = X.teachers().filter((t) => t.job.role === 'teacher'), kids = T.live.map(P).filter((p) => p.st === 'student');
      if (ts.length) { h += shead('Classes'); h += '<div class="list">' + ts.map((t) => { const mine = kids.filter((k) => X.teacherOf(k) === t); return prow(t, mine.length + (mine.length === 1 ? ' student' : ' students') + (mine.length ? ', ' + X.grade(mine.sort((x, y) => y.b - x.b)[0], now.day).replace(' grade', '') + ' to ' + X.grade(mine[mine.length - 1], now.day).replace(' grade', '') : ''), (t.js > 70 ? 'Beloved' : t.js > 45 ? 'Good' : 'New at it')); }).join('') + '</div>'; }
      const hon = kids.filter((k) => k.gp >= 3.5).sort((x, y) => y.gp - x.gp).slice(0, 8);
      if (hon.length) h += shead('Honor roll') + '<div class="fchips scrollx">' + hon.map((k) => pchip(k, X.grade(k, now.day))).join('') + '</div>';
    }
    if (l.k === 'school') h += schoolMore(A, l);
    const gs = (T.G || []).filter((g) => !g.gone && X.gplace(g) === l.i);
    if (gs.length) h += shead('Meets here') + '<div class="chips">' + gs.map((g) => btn('group', g.i, 'chip', esc(ST.groupName(g)))).join('') + '</div>';
    return h;
  };

  // ---------- a circle ----------
  UI.group = (A) => {
    const T = ST.T, now = A.now(), g = T.G[+A.V.arg]; if (!g) return head('Circles', 'Gone');
    const lead = P(g.lead), pl = X.gplace(g), k = g.k;
    let h = head('Circle · since ' + ST.year(g.since), ST.groupName(g), null, true);
    // The Tuesday meeting (S7-A, R16): nobody runs it and its members are private; only the player sees who comes.
    const priv = D.GROUPS[k] && D.GROUPS[k].priv;
    if (priv) {
      h += '<div class="card">' + kv('Meets', ST.groupWhen(g)) + kv('Where', pl >= 0 ? btn('place', pl, 'nm', esc(ST.plName(T.L[pl]) + ', in the basement')) : 'Nowhere right now') + kv('For', 'People trying to stop drinking') + '</div>';
      h += '<div class="note">Members are private. Nobody in town says who goes.</div>';
      h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + (g.m.length === 1 ? 'One person comes' : ST.W.numw(g.m.length) + ' people come') + ' on Tuesday nights.</p></div>';
      h += '<div class="list">' + g.m.map(P).map((p) => prow(p, (p.spn >= 0 && P(p.spn) ? 'Sponsored by ' + P(p.spn).fn : (p.why && p.why.sober != null && T.ei[p.why.sober] ? 'Sober since ' + ST.year(T.ei[p.why.sober].d) : 'Still drinking')))).join('') + '</div>';
      return h;
    }
    h += '<div class="card">' + kv('Meets', ST.groupWhen(g)) + kv('Where', pl >= 0 ? btn('place', pl, 'nm', esc(ST.plName(T.L[pl]))) : 'Nowhere right now') + (lead ? kv(k === 'vfd' ? 'Chief' : k === 'choir' ? 'Director' : k === 'league' ? 'Coach' : 'Runs it', nm(lead.id)) : '') + (k === 'league' && T.ll && T.ll.y === ST.ymd(now.day).y ? kv('This summer', T.ll.w + ' and ' + T.ll.l) : '') + (g.gone ? kv('Stopped meeting', ST.year(g.gone)) : '') + '</div>';
    h += shead('Members · ' + g.m.length);
    h += '<div class="list">' + g.m.map(P).map((p) => prow(p, (p === lead ? 'Runs it · ' : '') + ST.jobLine(p))).join('') + '</div>';
    const evs = T.E.filter((e) => e.x && e.x.g === g.i && e.m >= 1 && ST.visible(e, now)).slice(-10).reverse();
    if (evs.length) h += shead('Comings and goings') + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };
  UI.groups = (A) => {
    const T = ST.T, live = (T.G || []).filter((g) => !g.gone), gone = (T.G || []).filter((g) => g.gone);
    const row = (g) => btn('group', g.i, 'prow', '<span class="av">' + svg('people', 18) + '</span><span class="pb"><span class="pn">' + esc(ST.groupName(g)) + '</span><span class="sub1">' + (g.gone ? ST.year(g.since) + ' to ' + ST.year(g.gone) : esc(ST.groupWhen(g))) + '</span></span><span class="pr">' + (g.gone || D.GROUPS[g.k].priv ? '' : g.m.length + ' in it') + '</span>');
    return head('Town · circles', 'Who sits with whom') + (live.length ? '<div class="list">' + live.map(row).join('') + '</div>' : '<div class="note">Nobody has started anything yet. Give it a few months.</div>') + (gone.length ? shead('Stopped meeting') + '<div class="list">' + gone.map(row).join('') + '</div>' : '');
  };
  // ---------- a case ----------
  UI.case = (A) => {
    const T = ST.T, now = A.now(), c = T.cases[+A.V.arg]; if (!c) return head('Police', 'No such case');
    const e = T.ei[c.ev], cu = c.cu >= 0 ? P(c.cu) : null;
    // A small claim (S18-C): two neighbors and a judge, no police, no jury, no jail.
    if (c.k === 'claim') {
      const x = e ? e.x : {}, v = c.vev ? T.ei[c.vev] : null, why = e && T.ei[(e.c || [])[0]];
      return head('Small claims · ' + ST.year(c.d), x.why === 'wreck' ? 'Over a wreck' : 'Over a dog', null, true) + (why ? '<div class="card tight">' + erow(why, now, true) + '</div>' : '')
        + '<div class="card">' + kv('Asked for', ST.cash(c.amt, c.d) + (x.why === 'hens' ? ', for the hens' : ', for the doctor')) + kv('Who asked', nm(c.v)) + kv('Of whom', nm(c.def)) + kv('Heard', c.st === 'filed' ? 'Not yet. A month or two' : v ? ST.dateStr(v.d) + ', in Cedar Ridge' : 'Never. It was dropped') + (v ? kv('The judge said', c.verdict ? 'Pay it' : 'Nothing is owed') : '') + '</div>'
        + '<div class="list">' + (e ? erow(e, now, true) : '') + (v && ST.visible(v, now) ? erow(v, now, true) : '') + '</div>' + (c.wit || []).map((w) => { const q = P(w[0]), we = T.E.find((y) => y.k === 'witness' && y.x.cs === c.i); return q && we && ST.visible(we, now) ? shead('Witness') + '<div class="list">' + prow(q, null, 'Fixed it, and knows what the cab smelled of') + '</div>' : ''; }).join('') + '<p class="hint">Small claims is only ever about money. Nobody goes to jail over it.</p>';
    }
    let h = head('Case · ' + ST.year(c.d), ST.CASEWORD[c.k].replace(/^./, (x) => x.toUpperCase()) + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : ''), null, true);
    if (e) h += '<div class="card tight">' + erow(e, now, true) + '</div>';
    h += '<div class="card hot"><div>' + (c.fixed || (c.verdict && c.def === c.cu) ? '<span class="tag">The truth</span>' : secret) + '</div><div class="ctitle">' + (cu ? linked(LINK.p(cu.id)) + ' did it.' : 'Nobody did it. It was an accident.') + '</div>' + (c.wrong && c.fixed ? '<div class="ctext">' + linked(LINK.p(c.def)) + ' was convicted of it first. The truth came out later.</div>' : c.wrong ? '<div class="ctext">The wrong person was convicted.</div>' : c.st === 'cold' && cu ? '<div class="ctext">The police never worked it out.</div>' : c.verdict === 0 && c.def === c.cu ? '<div class="ctext">The jury let ' + ST.pro(cu, 'him') + ' go.</div>' : '') + '</div>';
    if (c.dr) h += '<div class="note">' + esc(c.dr[0] + ', a drifter from ' + c.dr[1] + ', was sleeping in the park that week, and was gone before anyone thought to ask.') + '</div>'; // (S10-C, R77)
    { const v = T.E.find((x) => x.k === 'verdict' && x.x.cs === c.i && x.x.ct); if (v) h += '<div class="note">Tried at the courthouse in Cedar Ridge.</div>'; else if (c.st === 'trial') h += '<div class="note">The trial will be at the courthouse in Cedar Ridge.</div>'; } // (S10-B, R74)
    h += shead('What the police think');
    h += '<div class="card">' + kv('Status', c.st === 'open' ? 'Open' : c.st === 'trial' ? 'Charged, waiting for trial' : c.st === 'cold' ? 'Gone cold' : c.wrong && c.fixed ? 'Closed. The first conviction was wrong.' : c.verdict ? 'Closed with a conviction' : 'Closed, nobody convicted') + kv('Questioned', c.sus.length ? c.sus.map(nm).join(', ') : 'Nobody yet') + (c.def != null ? kv('Charged', nm(c.def)) : '') + (c.evd != null ? kv('The evidence', c.evd > 0.65 ? 'Strong' : c.evd > 0.4 ? 'Fair' : 'Thin') : '') + '</div>';
    // Witnesses (S6-B, R25): who told the police what they saw; a false one is marked for the player alone.
    if (c.wit && c.wit.length) { h += shead('Witnesses · ' + c.wit.length); h += '<div class="list">' + c.wit.map((w) => { const q = P(w[0]), n = P(w[1]); return q ? prow(q, null, 'Saw ' + (n ? esc(n.fn + ' ' + n.ln) : 'someone') + (w[2] ? '' : ' <span class="tag sec">Only you know: ' + esc(ST.pro(q, 'he')) + ' couldn’t have seen that</span>')) : ''; }).join('') + '</div>'; }
    if (c.al && c.al.length) h += '<div class="card">' + kv('Cleared, with an alibi', c.al.map(nm).join(', ')) + '</div>';
    if (c.jury) { h += shead('The jury · ' + c.g + ' of ' + c.jury.length + ' said guilty'); h += '<div class="list">' + c.jury.map(P).map((j, i) => prow(j, null, c.votes[i] ? '<span style="color:var(--trouble)">Guilty</span>' : 'Not guilty')).join('') + '</div>'; }
    const evs = T.E.filter((x) => x.x && x.x.cs === c.i && ST.visible(x, now));
    if (evs.length) h += shead('How it went') + '<div class="list">' + evs.map((x) => erow(x, now, true)).join('') + '</div>';
    return h;
  };
  // ---------- legends ----------
  UI.legends = (A) => {
    const T = ST.T, now = A.now(); let h = head('Town · legends', 'What people say');
    const lore = (T.lore || []).filter((l, i, a) => a.findIndex((y) => y.ev === l.ev) === i).map((l) => [l, T.ei[l.ev]]).filter((x) => x[1] && (x[1].k !== 'honored' || (x[0].lv && (x[0].t || []).length))) /* (a naming nobody tells of is under Names on the map) */.sort((a, b) => a[1].d - b[1].d);
    if (!lore.length) h += '<div class="note">Nothing has been retold often enough yet. Legends take about fifteen years.</div>';
    lore.forEach((x) => { h += btn('event', x[1].i, 'card', '<span class="lbl">' + ST.year(x[1].d) + ' · ' + ['nobody tells it now', 'told straight', 'growing in the telling', 'a tall tale now'][x[0].lv] + '</span><span class="ctitle">“' + esc(ST.loreLine(x[0])) + '”</span><span class="ctext"><b>What happened:</b> ' + esc(ST.text(x[1])) + '</span>' + ST.W.loreTold(x[0]).map((s) => '<span class="ctext">' + esc(s) + '</span>').join('')); });
    { const pn = ST.W.placeNames(); if (pn.length) h += shead('Names on the map') + '<div class="list">' + pn.map((x) => btn('event', x.ev, 'kv', '<span>' + esc(x.n) + '</span><b>' + esc(x.t) + '</b>')).join('') + '</div>'; } // (S11-A, R79)
    if ((T.trad || []).length) { h += shead('Traditions'); h += '<div class="card">' + T.trad.map((t) => { const inner = '<span>' + esc(t.n) + '</span><b>' + (t.n === 'Pancake Breakfast' ? 'First Saturday in May' : ST.MON[t.m] + ' ' + t.d) + ', since ' + t.since + '</b>'; return T.ei[t.ev] ? btn('event', t.ev, 'kv', inner, t.n + ': how it started') : '<div class="kv">' + inner + '</div>'; }).join('') + '</div>'; }
    const nicks = T.live.map(P).filter((p) => p.nk);
    if (nicks.length) { h += shead('Nicknames'); h += '<div class="fchips scrollx">' + nicks.slice(0, 20).map((p) => pchip(p, '“' + p.nk + '”')).join('') + '</div>'; }
    return h;
  };
  // ---------- sayings (S17-A, D40) ----------
  UI.sayings = (A) => {
    const L = ST.W.sayings(), C = ST.W.catchphrases(); let h = head('Town · sayings', 'What everybody says');
    if (!L.length) h += '<div class="note">No sayings yet. Somebody has to make a harmless fool of themselves first, with enough people watching.</div>';
    L.forEach((s) => { const e = ST.T.ei[s.ev]; h += '<div class="card"><span class="lbl">' + esc(s.over ? 'Not said any more' : 'Still said') + '</span><p class="ctitle">“' + esc(s.ph) + '”</p><p class="ctext ink">' + esc(s.t) + '</p><p class="ctext"><b>Where it came from:</b> ' + esc(ST.text(e)) + ' (' + ST.year(e.d) + ')' + (s.late ? ' ' + esc(s.late) : '') + '</p><p class="ctext">' + esc(s.now) + '</p>' + btn('event', s.ev, 'link', 'See the day') + '</div>'; });
    if (C.length) h += shead('Heard every day') + '<div class="list">' + C.map((c) => prow(P(c.id), null, '“' + esc(c.t) + '”')).join('') + '</div>';
    return h;
  };
  // ---------- the town next door ----------
  UI.milford = (A) => {
    const T = ST.T, now = A.now(), N = T.N, R = N.rec;
    const work = T.live.map(P).filter((p) => p.st === 'commute' && p.com.town === N.name), moved = T.P.filter((p) => !p.d && p.aw && !p.off && ST.jobLine(p).indexOf(N.name) >= 0);
    let h = head('Town · next door', N.name);
    h += '<div class="stats">' + [['People', ST.num(N.pop)], ['The plant', N.plant ? 'Open' : 'Closed'], ['Us vs. them', R.w + '–' + R.l]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big" style="font-size:17px">' + x[1] + '</span></div>').join('') + '</div>';
    h += '<div class="card">' + kv('The rivalry', R.st === 0 ? 'Not played yet' : R.st > 0 ? 'We’ve won ' + R.st + ' in a row' : 'They’ve won ' + (-R.st) + ' in a row') + kv('Money spent there instead of here', money(T.leak || 0) + ' a month') + kv('Drive there for work', work.length + (work.length === 1 ? ' person' : ' people')) + kv('Moved there from here', moved.length + (moved.length === 1 ? ' person' : ' people')) + '</div>';
    if (N.news.length) { h += shead('From Milford'); h += '<div class="list">' + N.news.slice().reverse().map((x) => '<div class="erow"><span class="dot"></span><span class="ebody"><span class="etext">' + esc(x[1]) + '</span><span class="emeta">' + x[0] + '</span></span></div>').join('') + '</div>'; }
    if (work.length) h += shead('Work there') + '<div class="list">' + work.slice(0, UI.lim(A, 12)).map((p) => prow(p)).join('') + '</div>' + UI.moreBtn(A, work.length, 12, 'people');
    const evs = T.E.filter((e) => (e.k === 'nplant' || e.k === 'nplantopen' || e.k === 'rivalry') && e.m >= 2 && ST.visible(e, now)).slice(-8).reverse();
    if (evs.length) h += shead('Between the towns') + '<div class="list">' + evs.map((e) => erow(e, now, true)).join('') + '</div>';
    return h;
  };
  // ---------- a diary ----------
  // People a diary line names: the writer's family and the people they have feelings about, by first name.
  const named = (p, t, d) => { const ids = Object.keys(p.r).map(Number).concat(p.kids, p.pa, [p.sp]), out = [];
    ids.forEach((id) => { const o = id >= 0 ? P(id) : null; if (!o || o === p || out.indexOf(o) >= 0 || ST.age(o, d) < 10 || o.b + 3650 > d || (o.d && o.d < d) || (o.aw && o.aw <= d)) return; if (new RegExp('(^|[^A-Za-z])' + o.fn + '([^A-Za-z]|$)').test(t)) out.push(o); });
    return out.length === 1 ? out[0] : null; };
  UI.diary = (A) => {
    const now = A.now(), a = String(A.V.arg).split(':'), p = P(+a[0]); if (!p) return head('Diary', 'Nobody');
    const top = a[1] != null ? Math.min(now.day, +a[1]) : now.day;
    let h = head('Diary · in ' + ST.pro(p, 'his') + ' own words', ST.full(p), null, ST.full(p).length > 15);
    h += '<p class="hint">What ' + esc(p.fn) + ' would write down each night, including what ' + ST.pro(p, 'he') + ' has wrong. A line that names someone opens their diary for the same day.</p>';
    for (let d = top; d > top - 7 && d >= p.b + 3650; d--) {
      if (p.d && p.d < d) continue;
      const c = ST.ymd(d), es = ST.diary(p, d, now);
      h += '<div class="card"><div class="lbl">' + (d === now.day ? 'Today · ' : '') + ST.DOW[c.dow] + ' · ' + ST.MON[c.m] + ' ' + c.d + (c.y !== ST.ymd(now.day).y ? ', ' + c.y : '') + '</div>' + es.map((x) => { const o = named(p, x.t, d); return '<div class="digest">' + esc(x.t) + (x.wrong ? ' <span class="tag bad">Not true</span>' : '') + (x.self && x.ev > 0 && ST.T.ei[x.ev] ? ' ' + btn('event', x.ev, 'tag bad notso', 'Not how it was', 'Not how it was: see what really happened') : '') + (o ? ' ' + btn('diary', o.id + ':' + d, 'link', esc(o.fn) + '’s day', esc(o.fn) + '’s diary for the same day') : '') + '</div>'; }).join('') + '</div>';
    }
    return h;
  };
  // ======== Seeing more of what the town already knows (stage 4) ========
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const his = (p) => ST.pro(p, 'his'), him = (p) => ST.pro(p, 'him');
  // (a long line cut at a word, never mid-word: the text police found "hung up the he" for "helmet")
  const cut48 = (t) => (t.length <= 48 ? t : t.slice(0, Math.max(20, t.lastIndexOf(' ', 47))) + '…');
  const feelWord = (f) => (f >= 2 ? 'A good memory' : f <= -3 ? 'Never got over it' : f < 0 ? 'Still stings' : 'Remembers');

  // ---------- coming up: what is already decided ----------
  UI.comingRow = (x, now) => {
    const T = ST.T, c = ST.ymd(x.d), act = x.cs != null ? ['case', x.cs] : x.ev > 0 && T.ei[x.ev] ? ['event', x.ev] : x.p != null ? ['person', x.p] : x.pl >= 0 ? ['place', x.pl] : null;
    const dl = x.d === now.day ? 'Today' : x.d === now.day + 1 ? 'Tomorrow' : x.d - now.day < 7 ? DAYN[c.dow] : ST.MON[c.m] + ' ' + c.d;
    const inner = '<span class="dot" style="background:var(--' + x.cat + ')"></span><span class="ebody"><span class="etext">' + esc(x.t) + '</span><span class="emeta"><b style="color:var(--' + x.cat + ')">' + dl + '</b>' + (x.about ? ', or near it' : ' · ' + ST.clock(x.h)) + (x.sec ? ' ' + secret : '') + '</span></span>';
    return act ? btn(act[0], act[1], 'erow', inner) : '<div class="erow">' + inner + '</div>';
  };
  UI.comingCard = (A) => {
    const now = A.now(), all = ST.comingUp(now, 14); if (!all.length) return '';
    return shead('Coming up', btn('go', 'coming', 'link', 'All')) + '<div class="card tight" data-future>' + all.slice(0, 4).map((x) => UI.comingRow(x, now)).join('') + '</div>';
  };
  UI.coming = (A) => {
    const now = A.now(), all = ST.comingUp(now, 92);
    let h = head('Town · the next three months', 'Coming up') + '<p class="hint">What is already set: weddings, trials, funerals, people due home, the town’s calendar. Plans can still fall through.</p>';
    if (!all.length) return h + '<div class="note">Nothing on the calendar yet.</div>';
    let m = -1;
    all.forEach((x) => { const c = ST.ymd(x.d); if (c.m !== m) { if (m >= 0) h += '</div>'; m = c.m; h += shead(MONTHS[c.m] + (c.y !== ST.ymd(now.day).y ? ' ' + c.y : '')) + '<div class="card tight" data-future>'; } h += UI.comingRow(x, now); });
    return h + '</div>';
  };

  // ---------- why a person is how they are ----------
  // keep (optional): which rows to show; seen (optional): the events shown, marked as each row is drawn.
  UI.whyRows = (A, p, keep, seen) => {
    const T = ST.T, ws = ST.whyOf(p).filter((w) => !keep || keep(w)); if (!ws.length) return ''; if (seen) ws.forEach((w) => { seen[w.ev] = 1; });
    // The player's own view: every reason stays. Ones the town can't see (secrets, private drinking, guilt) carry the Only you know tag.
    const pub = {}; (ST.W ? ST.W.publicWhy(p) : ws.filter((w) => !w.sec)).forEach((w) => { pub[w.ev] = 1; });
    return shead('Why') + '<div class="card tight">' + ws.map((w) => { const e = T.ei[w.ev]; return btn('event', w.ev, 'erow', '<span class="dot" style="background:var(--' + ST.cat(e) + ')"></span><span class="ebody"><span class="etext">' + esc(w.t) + '</span><span class="emeta">' + esc(ST.headline(e)) + ' · ' + ST.year(e.d) + (!pub[w.ev] ? ' ' + secret : '') + '</span></span>' + svg('chev', 16)); }).join('') + '</div>';
  };

  // ---------- the dead: the Ledger's obituary, and who still carries them ----------
  // The obituary, with the two biggest numbers of the life under it (S1.5-D, D17).
  UI.obitCard = (A, p) => { if (!(p && p.d && p.dEv)) return ''; const nums = ST.W.obitNums ? ST.W.obitNums(p) : ''; return '<div class="card"><div class="lbl">From the Ledger</div><div class="digest">' + linked(ST.obit(p, LINK)) + '</div>' + (nums ? '<p class="ctext obitnums">' + esc(nums) + '</p>' : '') + '</div>'; };
  UI.carriers = (A, p) => {
    const T = ST.T, out = [];
    T.live.map(P).forEach((o) => {
      let best = null; (o.mem || []).forEach((m) => { const e = T.ei[m[0]]; if (!e || e.w.indexOf(p.id) < 0) return; const s = Math.abs(m[1]) + (e.i === p.dEv ? 3 : 0); if (!best || s > best[0]) best = [s, m[1], e]; });
      if (best) out.push(best.concat([o]));
    });
    if (!out.length) return '<div class="note">Nobody in town carries ' + esc(p.fn) + ' with them any more.</div>';
    out.sort((a, b) => b[0] - a[0] || a[3].id - b[3].id);
    return shead('Who still carries ' + him(p) + ' · ' + out.length) + '<div class="list">' + out.slice(0, UI.lim(A, 24)).map((x) => { const lab = ST.relLabel(p, x[3]); return prow(x[3], (lab && lab !== 'Knows' ? lab + ' · ' : '') + feelWord(x[1]) + (x[2].i === p.dEv ? '' : ' · ' + cut48(ST.headline(x[2])))); }).join('') + '</div>' + UI.moreBtn(A, out.length, 24, 'people');
  };

  // ---------- the paper: stories and obituaries ----------
  UI.storyCards = (A, list) => list.map((s) => '<div class="card"><span class="lbl" style="color:var(--' + s.cat + ')">Story · ' + s.steps.length + ' parts · ' + ST.year(s.steps[0].d) + (ST.year(s.steps[0].d) !== ST.year(s.steps[s.steps.length - 1].d) ? ' to ' + ST.year(s.steps[s.steps.length - 1].d) : '') + '</span><div class="ctitle">' + esc(s.title) + '</div><div class="list" style="padding:0">' + s.steps.map((e) => erow(e, A.now(), true)).join('') + '</div></div>').join('');
  UI.obits = (A, from, to, max) => {
    const T = ST.T, now = A.now(), ds = T.E.filter((e) => e.k === 'death' && e.d >= from && e.d <= to && ST.visible(e, now) && P(e.w[0]) && P(e.w[0]).dEv === e.i).reverse();
    if (!ds.length) return '';
    return shead('Obituaries · ' + ds.length) + ds.slice(0, UI.lim(A, max)).map((e) => '<div class="card"><div class="lbl">' + ST.dateStr(e.d) + '</div><div class="digest">' + linked(ST.obit(P(e.w[0]), LINK)) + '</div></div>').join('') + UI.moreBtn(A, ds.length, max, 'obituaries');
  };

  // ---------- the council's minutes and election night ----------
  UI.voteCard = (A, e) => { ST.askIs = e.x.at || e.x.who != null ? { at: e.x.at, who: e.x.who, tries: e.x.n - 1 } : null; try { return voteCard1(A, e); } finally { ST.askIs = null; } }; // (S11-A: which spot, or whom, a vote was about)
  const voteCard1 = (A, e) => {
    const row = (id, dir) => { const p = P(id); return p ? '<div class="kv"><span>' + nm(id) + '</span><b>' + esc(ST.stanceWhy(p, e.x.k, dir)) + '</b></div>' : ''; };
    return '<div class="card"><div class="lbl">For · ' + e.x.ay.length + '</div>' + (e.x.ay.map((id) => row(id, 1)).join('') || '<div class="ctext">Nobody</div>') + '<div class="lbl" style="padding-top:8px">Against · ' + e.x.nay.length + '</div>' + (e.x.nay.map((id) => row(id, -1)).join('') || '<div class="ctext">Nobody</div>') + '<p class="hint" style="padding:6px 0 0">Why each one voted, in a word.</p></div>' + UI.mindsCard(A, [e.x.k], e.d - 120, e.d);
  };
  const backList = (A, bk, a, b) => {
    const T = ST.T, pick = [];
    const want = T.follow.concat(T.council.seats, [a.sp, b.sp], a.kids, b.kids);
    want.forEach((id) => { const r = bk.rows.find((x) => x.v.id === id); if (r && pick.indexOf(r) < 0 && r.v !== a && r.v !== b) pick.push(r); });
    bk.rows.slice().sort((x, y) => y.by - x.by || x.v.id - y.v.id).forEach((r) => { if (pick.length < 10 && pick.indexOf(r) < 0 && r.v !== a && r.v !== b) pick.push(r); });
    return '<div class="list">' + pick.slice(0, 10).map((r) => prow(r.v, 'Backs ' + P(r.to).fn + ' · ' + r.why)).join('') + '</div>';
  };
  UI.electionCard = (A, e) => {
    const T = ST.T, win = P(e.w[0]), lose = e.x.lose >= 0 ? P(e.x.lose) : null; if (!win) return '';
    const pw = ST.ranOn(win.id, e), pl = lose ? ST.ranOn(lose.id, e) : null;
    let h = '<div class="card"><div class="lbl">Election night</div>' + kv('Mayor', nm(win.id) + ' · ' + e.x.mv + (e.x.mv === 1 ? ' vote' : ' votes')) + (lose ? kv('Lost', nm(lose.id) + ' · ' + e.x.lv + (e.x.lv === 1 ? ' vote' : ' votes')) : kv('Lost', 'Nobody ran against ' + him(win))) + (pw ? kv(esc(win.fn) + ' ran', esc(ST.promW(pw))) : '') + (pl ? kv(esc(lose.fn) + ' ran', esc(ST.promW(pl))) : '');
    h += (e.x.inn && e.x.inn.length ? kv('New on the council', e.x.inn.filter((id) => P(id)).map(nm).join(', ')) : '') + (e.x.out && e.x.out.length ? kv('Lost their seats', e.x.out.filter((id) => P(id)).map(nm).join(', ')) : '') + '</div>';
    h += UI.mindsCard(A, [pw, pl].filter((x) => x).map((x) => x[0]).filter((k, i, a) => a.indexOf(k) === i), e.d - 100, e.d); // (S12-C, D36)
    if (!lose || win.d || lose.d) return h;
    const pr = {}; if (pw) pr[win.id] = pw; if (pl) pr[lose.id] = pl;
    const bk = ST.backing(win, lose, pr), tip = bk.tip, mg = Math.abs(e.x.mv - e.x.lv);
    h += shead('Who backs whom, as the town stands now');
    h += '<div class="stats">' + [[win.fn, bk.tally[win.id]], [lose.fn, bk.tally[lose.id]], ['Could go either way', bk.close]].map((x) => '<div class="stat"><span class="lbl">' + esc(x[0]) + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
    if (tip) h += '<div class="note"><b>What tipped it.</b> Of the ' + bk.close + ' who could have gone either way, ' + tip.n + ' lean to ' + esc(P(tip.to).fn) + ' for the same reason: “' + esc(tip.why) + '”.' + (mg === 0 ? ' On the night it was a dead heat.' : mg <= 6 ? ' On the night it came down to ' + mg + (mg === 1 ? ' vote.' : ' votes.') : '') + '</div>';
    return h + backList(A, bk, win, lose);
  };
  // The race while it is on: who is running, on what, and how the town leans.
  UI.raceCard = (A) => {
    const T = ST.T, r = T.council.race; if (!r) return '';
    const ms = r.m.map(P).filter((p) => p && here(p)), cs = r.c.map(P).filter((p) => p && here(p) && ms.indexOf(p) < 0);
    let h = shead('The race') + '<div class="card">' + ms.map((p) => kv(nm(p.id) + ' for mayor', r.prom && r.prom[p.id] ? esc(cap(ST.promW(r.prom[p.id]))) : 'No promises')).join('') + cs.map((p) => kv(nm(p.id) + ' for council', r.prom && r.prom[p.id] ? esc(cap(ST.promW(r.prom[p.id]))) : 'No promises')).join('') + '<p class="hint" style="padding:6px 0 0">The town votes the first Tuesday in November.</p></div>';
    if (ms.length >= 2) {
      const bk = ST.backing(ms[0], ms[1], r.prom || {});
      h += '<div class="stats">' + [[ms[0].fn, bk.tally[ms[0].id]], [ms[1].fn, bk.tally[ms[1].id]], ['Undecided', bk.close]].map((x) => '<div class="stat"><span class="lbl">' + esc(x[0]) + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
      h += backList(A, bk, ms[0], ms[1]);
    }
    return h;
  };

  // ---------- one rumor, and how it travelled ----------
  UI.rumor = (A) => {
    const T = ST.T, now = A.now(), r = T.R[+A.V.arg]; if (!r) return head('Talk', 'Forgotten');
    const tr = ST.trail(r), e = T.ei[r.ev];
    let h = head('Talk · since ' + ST.year(r.born), 'How the story spread', null, false);
    h += '<div class="bigtext">' + linked(ST.rumorText(r, 0, LINK)) + '.</div>';
    const wrong0 = r.v[0].tw === 2, half = e && e.k === 'misheard'; // (a story that was never so: S12-C, D33)
    if (wrong0) h += '<div class="note">It isn’t true. ' + (half ? esc(P(e.w[0]).fn) + ' heard half of a private talk and made up the rest. ' : '') + secret + '</div>';
    // Talk that started more than ten years ago and has died down forgets who heard it in the save (ST.packLight).
    // Say so instead of showing nobody, and the same whether or not the app has been closed and opened since.
    if (r.dead && T.day - r.born > 3650) {
      h += '<div class="note">The talk died down long ago. Who heard it, and which version, is no longer kept.</div>';
      if (e && ST.visible(e, now)) h += shead('What really happened') + '<div class="card tight">' + erow(e, now, true) + '</div>';
      return h;
    }
    h += '<div class="stats">' + [[r.old ? 'Heard it' : 'Know it', tr.n], ['Versions', tr.vers.filter((x) => x.who.length).length], ['Haven’t heard', tr.waiting.length]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + x[1] + '</span></div>').join('') + '</div>';
    // Old talk (S6-A, R19): died down, but not forgotten.
    // (Everyone who heard it still knows it; those who still think about it are the ones who keep it among their last few
    // old stories, p.ko.)
    if (r.old) { const n = ST.remembered ? ST.remembered(r) : 0, nw = ST.W.numw(n); h += '<div class="note">Old talk now. ' + (r.pub ? 'The whole town heard it back then. ' : '') + 'Nobody brings it up any more' + (n ? ', but ' + (n === 1 ? 'one person still thinks' : nw.toLowerCase() + ' people still think') + ' about it' : '') + '. It can come back.</div>'; }
    else if (r.re) h += '<div class="note">Old talk that came back: somebody brought it up again in ' + ST.year(r.re) + '.</div>';
    if (!r.old) h += r.pub ? '<div class="note">Common knowledge now. The whole town has heard some version of it.</div>' : '<div class="note">' + svg('lock', 16) + (wrong0 ? ' Most of the town hasn’t heard it yet.' : ' Still a secret from most of the town. ' + secret) + '</div>';
    { const sw = ST.W && ST.W.sawWrong && wrong0 ? ST.W.sawWrong(e) : ''; if (sw) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(sw) + '</p></div>'; }
    if (half) h += UI.misheardCard(A, e); else if (e && ST.visible(e, now)) h += shead('What really happened') + '<div class="card tight">' + erow(e, now, true) + '</div>';
    // Somebody who knew it through the job let it slip (S22-B, D77).
    { const lk = T.E.filter((x) => x.k === 'leak' && x.x.r === r.i && ST.visible(x, now)); if (lk.length) h += shead('Where it got out') + '<div class="list">' + lk.map((x) => erow(x, now, true)).join('') + '</div><div class="card secret-card"><span class="tag sec">Only you know</span>' + lk.map((x) => '<p class="ctext ink">' + esc(ST.W.leakLine(x)) + '</p>').join('') + '</div>'; }
    // Where the first to hear it heard it (S1-C, r.at: kept for the first 30, from build 19 on).
    const ha = ST.W && ST.W.heardAt ? ST.W.heardAt(r) : null;
    if (ha) h += '<div class="note">' + esc(ha) + '</div>';
    h += '<p class="hint">' + (ha ? 'Where it says where someone heard it, that is what happened. ' : '') + 'Nobody wrote down who told whom: the rest is the likeliest way it went, from who is closest to whom.</p>';
    tr.vers.forEach((x) => {
      if (!x.who.length && x.i > 0) return;
      const by = x.v.by >= 0 && P(x.v.by) ? P(x.v.by) : null;
      h += shead(x.i === 0 && !wrong0 ? 'The true story · ' + x.who.length : 'A wrong story' + (by ? ', started by ' + esc(ST.full(by)) : '') + ' · ' + x.who.length);
      h += '<div class="card"><div class="ctitle">“' + esc(ST.rumorText(r, x.i)) + '”</div>' + (x.i > 0 || wrong0 ? '<span class="tag bad">Not true</span>' : '<span class="tag ok">True</span>') + '<div class="list" style="padding:0">' + x.who.slice(0, UI.lim(A, 16)).map((w) => prow(P(w.id), (w.own ? (r.ab.indexOf(w.id) >= 0 ? 'It’s about ' + him(P(w.id)) : 'Started this version') : (ST.W && ST.W.heardWhere && ST.W.heardWhere(r, w.id) ? ST.W.heardWhere(r, w.id).replace(/^ · /, '') : w.from >= 0 ? 'Likely heard it from ' + P(w.from).fn : 'Among the first to hear')))).join('') + '</div>' + UI.moreBtn(A, x.who.length, 16, 'people') + '</div>';
    });
    // Who won't believe it, and who has their doubts (S2-A, R9: r.no and r.dq).
    const noB = Object.keys(r.no || {}).map(Number).filter((id) => P(id) && here(P(id))), dqB = Object.keys(r.dq || {}).map(Number).filter((id) => P(id) && here(P(id)));
    if (noB.length) h += shead((r.pub ? 'Still won’t believe it' : 'Won’t believe it') + ' · ' + noB.length) + '<div class="fchips scrollx">' + noB.slice(0, 12).map((id) => { const q = P(id), of = r.ab.find((a) => a !== id && P(a) && (q.sp === a || q.kids.indexOf(a) >= 0 || ST.kin(q, P(a)))); return pchip(q, of != null ? ST.relLabel(P(of), q) + ' of ' + P(of).fn : 'Won’t hear it'); }).join('') + '</div>';
    if (dqB.length) h += shead('Has doubts · ' + dqB.length) + '<div class="fchips scrollx">' + dqB.slice(0, 12).map((id) => pchip(P(id), 'Not sure it’s true')).join('') + '</div>';
    if (tr.waiting.length) h += shead('Who hasn’t heard yet') + '<div class="fchips scrollx">' + tr.waiting.slice(0, 12).map((id) => pchip(P(id), ST.relLabel(P(tr.of[id]), P(id)) + ' of ' + P(tr.of[id]).fn)).join('') + '</div>';
    return h;
  };

  // ---------- everything only you know ----------
  UI.secrets = (A) => {
    const T = ST.T, now = A.now(), s = ST.secrets(now), cap0 = UI.lim(A, 30);
    let h = head('Town · only you know', 'Only you know') + '<p class="hint">Nobody in town can see this page. What is hidden, who else knows, and who it would hurt.</p>';
    const total = s.rumors.length + s.loans.length + s.favs.length + s.wills.length + s.cases.length + s.babies.length + s.low.length;
    if (!total) return h + '<div class="note">No secrets right now. That never lasts.</div>';
    if (s.rumors.length) {
      h += shead('Secrets and rumors · ' + s.rumors.length) + '<div class="list">' + s.rumors.slice(0, cap0).map((r) => {
        const kn = Object.keys(r.kn).map(Number).filter((id) => P(id) && here(P(id)) && r.ab.indexOf(id) < 0), hurt = ST.hurts(r).filter((id) => r.kn[id] == null || r.ab.indexOf(id) >= 0);
        return btn('rumor', r.i, 'erow', '<span class="dot" style="background:var(--gossip)"></span><span class="ebody"><span class="etext">' + esc(ST.rumorText(r, 0)) + '</span><span class="emeta">' + (kn.length ? (kn.length <= 2 ? esc(kn.map((id) => P(id).fn).join(' and ')) + (kn.length === 1 ? ' knows' : ' know') : kn.length + ' others know') : 'Nobody else knows') + (hurt.length ? ' · would hurt ' + esc(ST.list(hurt.slice(0, 3).map((id) => P(id).fn))) : '') + ' · since ' + ST.year(r.born) + '</span></span>' + svg('chev', 16));
      }).join('') + '</div>' + UI.moreBtn(A, s.rumors.length, 30);
    }
    if (s.cases.length) h += shead('Who really did it · ' + s.cases.length) + '<div class="list">' + s.cases.slice(0, UI.lim(A, 12)).map((c) => btn('case', c.i, 'erow', '<span class="dot" style="background:var(--trouble)"></span><span class="ebody"><span class="etext">' + esc(ST.full(P(c.cu)) + ': the ' + ST.CASEWORD[c.k] + (c.pl != null && T.L[c.pl] ? ' at ' + ST.plName(T.L[c.pl]) : '')) + '</span><span class="emeta">' + ST.year(c.d) + ' · ' + (c.wrong && c.def != null && P(c.def) ? esc(P(c.def).fn) + ' was convicted instead' : c.st === 'cold' ? 'the case went cold' : c.st === 'trial' ? 'someone is going to trial' : c.verdict === 0 ? 'the jury let ' + him(P(c.cu)) + ' go' : 'the police are still looking') + '</span></span>' + svg('chev', 16))).join('') + '</div>' + UI.moreBtn(A, s.cases.length, 12);
    if (s.loans.length) h += shead('Private loans · ' + s.loans.length) + '<div class="card">' + s.loans.slice(0, UI.lim(A, 12)).map((d) => kv(nm(d.b) + ' owes ' + nm(d.a), money(d.amt, d.d) + ' since ' + ST.year(d.d))).join('') + '</div>' + UI.moreBtn(A, s.loans.length, 12, 'loans');
    if (s.favs.length) h += shead('The favorite child · ' + s.favs.length) + '<div class="card">' + s.favs.slice(0, UI.lim(A, 16)).map((p) => kv(nm(p.id) + '’s favorite', nm(p.fav))).join('') + '</div>' + UI.moreBtn(A, s.favs.length, 16);
    if (s.wills.length) h += shead('What the wills say · ' + s.wills.length) + '<div class="card">' + s.wills.slice(0, UI.lim(A, 12)).map((p) => kv(nm(p.id), 'Most to ' + nm(p.will.m) + (p.will.c.length ? '; cuts out ' + p.will.c.filter((id) => P(id)).map(nm).join(', ') : ''))).join('') + '</div>' + UI.moreBtn(A, s.wills.length, 12, 'wills');
    if (s.babies.length) h += shead('Expecting, and not telling') + '<div class="card">' + s.babies.map((p) => kv(nm(p.id), 'Due in ' + ST.MON[ST.ymd(p.preg.due).m])).join('') + '</div>';
    if (s.low.length) h += shead('Having a bad time of it, quietly') + '<div class="fchips scrollx">' + s.low.map((p) => pchip(p, 'Keeping away from people')).join('') + '</div>';
    return h;
  };

  // ---------- year-by-year charts ----------
  UI.CHARTS = [['pop', 'People'], ['biz', 'Businesses'], ['mill', 'Mill jobs'], ['kids', 'In school'], ['econ', 'Economy'], ['mar', 'Weddings'], ['bank', 'Town bank']];
  UI.yearChart = (A) => {
    const T = ST.T, k = A.V.chart || 'pop', st = T.stats || [];
    let years = st.map((s) => s.y), sets = [];
    if (k === 'bank') { const hst = (T.bud && T.bud.hist) || []; years = years.slice(Math.max(0, years.length - hst.length)); sets = [[hst.slice(hst.length - years.length).map((v, i) => Math.round(v * 1000 * ST.WY(years[i]).px)), 'var(--acc)', 'In the bank']]; }
    else if (k === 'mar') sets = [[st.map((s) => s.mar), 'var(--love)', 'Weddings'], [st.map((s) => s.div), 'var(--trouble)', 'Divorces']];
    else sets = [[st.map((s) => s[k]), 'var(--acc)', (UI.CHARTS.find((x) => x[0] === k) || [0, ''])[1]]];
    const ok = years.length >= 2 && sets[0][0].filter((v) => v != null).length >= 2;
    let h = '<div class="card"><div class="fchips scrollx fade-r">' + UI.CHARTS.map((x) => btn('chart', x[0], 'fchip' + (k === x[0] ? ' on' : ''), x[1])).join('') + '</div>';
    if (!ok) return h + '<p class="hint" style="padding:0">Not enough years on record yet.</p></div>';
    const all = [].concat.apply([], sets.map((s) => s[0])).filter((v) => v != null), mn = Math.min.apply(null, all.concat([0])), mx = Math.max.apply(null, all.concat([1])), W = 326, H = 80, n = years.length;
    const y = (v) => (H - (v - mn) / (mx - mn || 1) * H).toFixed(1), x = (i) => (i / (n - 1) * W).toFixed(1);
    let g = '<line x1="0" x2="326" y1="' + y(0) + '" y2="' + y(0) + '" stroke="var(--dash)" stroke-dasharray="3 4"/>';
    sets.forEach((s) => { const pts = s[0].map((v, i) => (v == null ? '' : x(i) + ',' + y(v))).filter((p) => p).join(' '); g += '<polyline points="' + pts + '" fill="none" stroke="' + s[1] + '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'; });
    // Each year is a tall strip you can tap to open it.
    years.forEach((yr, i) => { g += '<rect data-act="year" data-arg="' + yr + '" role="button" aria-label="' + yr + '" x="' + Math.max(0, (i - 0.5) / (n - 1) * W).toFixed(1) + '" y="-5" width="' + (W / (n - 1)).toFixed(1) + '" height="90" fill="transparent"/>'; });
    const last = sets.map((s) => s[0][s[0].length - 1]), fmt = (v) => (v == null ? '?' : k === 'bank' ? ST.cash(v / ST.WY(years[n - 1]).px, ST.dnum(years[n - 1], 11, 31)) : k === 'econ' ? v + '%' : ST.num(v));
    h += '<svg class="chart" viewBox="0 -5 326 90" preserveAspectRatio="none" role="img" aria-label="' + esc(sets.map((s) => s[2]).join(' and ')) + ' by year">' + g + '</svg>';
    h += '<div class="hint" style="display:flex;justify-content:space-between;padding:0"><span>' + years[0] + '</span><span>' + sets.map((s, i) => esc(s[2]) + ' in ' + years[n - 1] + ': ' + fmt(last[i])).join(' · ') + '</span></div>';
    return h + '<p class="hint" style="padding:4px 0 0">' + (k === 'econ' ? '100% is a normal year. ' : k === 'bank' ? 'In the dollars of each year' + (years[n - 1] !== ST.year(T.day) && sets[0][0][n - 1] != null ? ' (' + years[n - 1] + ': about ' + ST.cash(sets[0][0][n - 1] / ST.WY(years[n - 1]).px) + ' in today’s dollars)' : '') + '. Kept for the last forty years. ' : '') + 'Tap a year to open it.</p></div>';
  };

  // ======== Seeing more, second half (stage 4) ========
  const actBtn = (a, cls, inner, label) => (a ? btn(a[0], a[1], cls, inner, label) : '<div class="' + cls + '">' + inner + '</div>');
  const feelW = (f) => (f >= 3 ? 'one of the best days' : f > 0 ? 'a good memory' : f <= -3 ? 'never got over it' : f < 0 ? 'still stings' : 'remembers');

  // ---------- threads to watch ----------
  const KCAT = { case: 'trouble', eng: 'love', baby: 'family', biz: 'work', feud: 'trouble', rumor: 'gossip', will: 'family' };
  UI.threadRow = (A, t, follow) => {
    const on = (ST.T.watch || []).indexOf(t.key) >= 0;
    const row = actBtn(t.act, 'erow', '<span class="dot" style="background:var(--' + (KCAT[t.kind] || 'town') + ')"></span><span class="ebody"><span class="etext">' + esc(t.title) + '</span><span class="emeta" data-future>' + linked(t.line) + (t.done ? ' <span class="tag">Over</span>' : '') + (t.sec ? ' ' + secret : '') + '</span></span>');
    return follow ? '<div class="trow">' + row + btn('watch', t.key, 'pill' + (on ? ' solid' : ''), on ? 'Following' : 'Follow', (on ? 'Stop following ' : 'Follow ') + t.title) + '</div>' : row;
  };
  UI.threads = (A) => {
    const now = A.now(), all = ST.threads(now), w = (ST.T.watch || []).map((k) => ST.thread(k, now)).filter((t) => t);
    let h = head('Town · threads to watch', 'Threads to watch') + '<p class="hint">Stories that are still open. Follow one and it stays on Today until it ends, and after.</p>';
    if (w.length) h += shead('Your stories · ' + w.length) + '<div class="card tight">' + w.map((t) => UI.threadRow(A, t, true)).join('') + '</div>';
    if (!all.length) return h + '<div class="note">Nothing is hanging in the air right now. Give it a week.</div>';
    Object.keys(ST.THREADW).forEach((k) => {
      const ts = all.filter((t) => t.kind === k).sort((x, y) => y.score - x.score); if (!ts.length) return;
      h += shead(ST.THREADW[k].replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase()) + ' · ' + ts.length) + '<div class="card tight">' + ts.map((t) => UI.threadRow(A, t, true)).join('') + '</div>';
    });
    return h;
  };
  UI.watchCard = (A) => {
    const now = A.now(), w = (ST.T.watch || []).map((k) => ST.thread(k, now)).filter((t) => t); if (!w.length) return '';
    return shead('Stories you follow', btn('go', 'threads', 'link', 'All')) + '<div class="card tight">' + w.slice(0, 5).map((t) => UI.threadRow(A, t, false)).join('') + '</div>';
  };

  // ---------- the first days: four doors into the past (Today shows UI.newsCard and UI.pastDoors on their own) ----------
  UI.pastDoors = (A) => {
    const T = ST.T, now = A.now(); if (!T.start || now.day - T.start > 14 || (A.S && A.S.past === T.seed + ':' + T.start)) return '';
    const ds = ST.doors(now); if (!ds.length) return '';
    return shead('Start with the past', btn('pastdone', null, 'link', 'Done')) + '<p class="hint">Sixty years happened here before you came. Four ways in.</p><div class="tiles">' + ds.map((d) => actBtn(d.act, 'tile', '<span class="sub">' + esc(d.lbl) + (d.sec ? ' · only you know' : '') + '</span><span class="tv" style="font-size:14px">' + esc(d.t) + '</span>')).join('') + '</div>';
  };

  // ---------- help wanted ----------
  UI.wantedCard = (A, pl) => {
    const ws = ST.helpWanted(A.now()).filter((w) => pl == null || w.pl === pl); if (!ws.length) return '';
    return shead('Help wanted' + (ws.length > 1 ? ' · ' + ws.length : '')) + '<div class="card tight">' + ws.map((w) => actBtn(w.ev ? ['event', w.ev] : ['place', w.pl], 'erow', '<span class="dot" style="background:var(--work)"></span><span class="ebody"><span class="etext">' + esc(ST.wantedLine(w)) + '</span><span class="emeta">' + (w.who >= 0 && P(w.who) ? 'Empty since ' + esc(ST.full(P(w.who))) + ' ' + w.how + ', ' + ST.dateStr(w.since) : 'Never filled') + (w.away ? ' · nobody left here has the skill, so they are looking out of town' : w.col ? ' · it takes college, and nobody in town has it' : ' · nobody in town will take it') + '</span></span>')).join('') + '</div>';
  };

  // ---------- where people stand ----------
  // "Was against it, until Hal talked to Dot at the diner." (S12-C, D36)
  const mindNote = (T, p, k) => { const m = (T.mc || []).filter((x) => x[0] === k && x[1] === p.id && P(x[3])).pop(); return m ? '<p class="ctext">' + esc('Was ' + ST.viewW(m[2]) + ', until ' + p.fn + ' talked to ') + nm(m[3]) + (m[5] >= 0 && T.L[m[5]] ? esc(' at ' + ST.plWord(T.L[m[5]], m[4])) : '') + '.</p>' : ''; };
  UI.standCard = (A, p) => {
    const T = ST.T, is = T.council.issues; if (!is.length || p.d || p.aw || ST.age(p) < 18) return '';
    return shead('Where ' + ST.pro(p, 'he') + ' stands') + '<div class="card">' + is.map((i) => { const s = ST.standOn(p, i.k); return kv(esc(cap(ST.issueW(i))), (s.dir > 0 ? '<span style="color:var(--family)">For</span>' : s.dir < 0 ? '<span style="color:var(--trouble)">Against</span>' : 'Torn') + ' · ' + esc(s.why)) + (s.view != null ? mindNote(T, p, i.k) : ''); }).join('') + '<p class="hint" style="padding:6px 0 0">What the council has on the table, and why, in a word.</p></div>';
  };
  // Talk that changed a mind (S12-C, D36, T.mc): whose, about what, who did it and where, the newest first. ks: which
  // questions; between the two days.
  const mindRow = (T, m, own) => { const p = P(m[1]), q = P(m[3]), at = m[5] >= 0 && T.L[m[5]] ? ' at ' + ST.plWord(T.L[m[5]], m[4]) : ''; return ST.LOOK.row({ act: 'person', arg: own ? q.id : p.id, face: ST.LOOK.face(own ? q : p, 32), title: esc(own ? 'Talked to ' + ST.full(q) + at : ST.full(p) + ': ' + ST.viewW(m[6]) + ' now'), sub: esc('Was ' + ST.viewW(m[2]) + (own ? '' : '. Talked to ' + ST.full(q) + at) + ', ' + ST.dateStr(m[4], true)) }); };
  UI.mindsCard = (A, ks, from, to) => {
    const T = ST.T, L = (T.mc || []).filter((m) => ks.indexOf(m[0]) >= 0 && m[4] >= from && m[4] <= to && P(m[1]) && P(m[3])).reverse(); if (!L.length) return '';
    let h = shead('Changed minds · ' + L.length); const several = ks.filter((k) => L.some((m) => m[0] === k)); let left = UI.lim(A, 6);
    several.forEach((k) => { if (left <= 0) return; const l = L.filter((m) => m[0] === k).slice(0, left); left -= l.length; h += (several.length > 1 ? '<p class="hint">On ' + esc(ST.askW(k)) + ':</p>' : '') + '<div class="list boxed wrapsub">' + l.map((m) => mindRow(T, m)).join('') + '</div>'; });
    return h + UI.moreBtn(A, L.length, 6);
  };
  // What a nosy one caught half of (S12-C, D33): the talk itself, kept with the event.
  UI.misheardCard = (A, e) => {
    const a = P(e.w[1]), b = P(e.w[2]); if (!e.x.tk || !a || !b) return '';
    return shead('What was really said') + '<div class="card"><p class="ctext">' + esc((a.fn === b.fn ? ST.full(a) + ' and ' + ST.full(b) : a.fn + ' and ' + b.fn) + ' were talking about ' + ST.Z.tkAbout(ST.T, e.x.tk).replace(/([JS]r)\.$/, '$1') + '. ' + P(e.w[0]).fn + ' caught half a sentence, and filled in the rest.') + ' ' + secret + '</p></div>' + btn('talkrec', ST.Z.tkKey(e.x.tk), 'wide', svg('ear', 20) + 'Read what they said');
  };
  UI.splitCard = (A) => {
    const T = ST.T, is = T.council.issues; if (!is.length) return '';
    return shead('How the town splits') + is.map((i) => { const s = ST.townSplit(i.k), n = s.yes + s.no + s.torn || 1;
      return '<div class="card"><div class="ctitle">' + esc(cap(ST.issueW(i))) + '</div><div class="split"><i style="width:' + (s.yes / n * 100).toFixed(1) + '%;background:var(--family)"></i><i style="width:' + (s.torn / n * 100).toFixed(1) + '%;background:var(--muted)"></i><i style="width:' + (s.no / n * 100).toFixed(1) + '%;background:var(--trouble)"></i></div>' + kv('For · ' + s.yes, esc(s.whyYes || '')) + kv('Against · ' + s.no, esc(s.whyNo || '')) + kv('Could go either way', s.torn) + '</div>'; }).join('');
  };

  // ---------- a place's whole history ----------
  UI.history = (A) => {
    const T = ST.T, now = A.now(), l = T.L[+A.V.arg]; if (!l) return head('Map', 'Nowhere');
    const nm0 = ST.plName(l), all = ST.placeHistory(l, now), cap0 = UI.lim(A, 80);
    let h = head(ST.plKind(l) + ' · ' + esc(l.st) + ' · the whole story', cap(nm0), null, nm0.length > 16);
    const fams = l.was.filter((x, i) => l.was.indexOf(x) === i);
    if (fams.length) h += '<div class="card">' + kv(l.k === 'home' || l.k === 'farm' ? 'Families, in order' : 'Has been', esc(fams.join(' → '))) + (l.b ? kv('Standing since', l.yb || ST.year(l.b)) : '') + (l.hh.length ? kv('Now', esc(l.hh.map((i) => 'the ' + ST.hhName(T.H[i]) + 's').join(', '))) : l.k === 'home' ? kv('Now', l.ab ? 'Abandoned' : 'Standing empty') : '') + '</div>';
    if (!all.length) return h + '<div class="note">Nothing on record here.</div>';
    let y = 0;
    h += '<div class="list">' + all.slice(-cap0).map((x) => { const yy = ST.year(x.d), s = (yy !== y ? '<div class="yr">' + yy + '</div>' : ''); y = yy; const e = x.ev ? T.ei[x.ev] : null; return s + (e ? erow(e, now, true) : '<div class="erow"><span class="dot" style="background:var(--town)"></span><span class="ebody"><span class="etext">' + esc(x.t) + '</span><span class="emeta">' + ST.dateStr(x.d) + '</span></span></div>'); }).join('') + '</div>';
    return h + (all.length > cap0 ? btn('more', null, 'wide', 'Show ' + Math.min(80, all.length - cap0) + ' older') : '');
  };

  // ---------- the weather ----------
  UI.weather = (A) => {
    const T = ST.T, now = A.now(), wx = ST.wxNow(now), w = T.wx || {}, fc = ST.forecast(now, 7), st = ST.storms(now);
    let h = head('Town · the weather', wx.t + '° and ' + wx.text);
    const notes = ST.W.wxNotes(now).filter((x) => x.k !== 'tomorrow' && x.k !== 'flu');
    h += '<div class="card">' + kv('Today', 'High ' + w.hi + '°, low ' + w.lo + '°') + (w.wet >= 2 ? kv(w.k === 'snow' ? 'Snowing' : 'Wet', w.wet + ' days running') : '') + (w.snow > 0 ? kv('Snow on the ground', w.snow + (w.snow === 1 ? ' inch' : ' inches')) : '') + notes.map((x) => '<p class="ctext">' + esc(x.t) + '</p>').join('') + '</div>';
    // Tomorrow is already decided (S4-A): the first row is sure; the days after are the Ledger's guess.
    h += shead('The Ledger’s forecast') + '<div class="card">' + fc.map((f, i) => { const c = ST.ymd(f.d); return kv(i === 0 ? 'Tomorrow' : ST.DOW[c.dow] + ' ' + c.d, esc(f.word) + ' · ' + f.hi + '° / ' + f.lo + '°' + (f.wet >= 30 && !f.sure ? ' · ' + f.wet + '%' : '')); }).join('') + '<p class="hint" style="padding:6px 0 0">Tomorrow is sure: the weather is already on its way. The days after are worked out from how the weather here really runs, and can be wrong.</p></div>';
    // The last two weeks, a letter a day from the town's weather log.
    const past = []; for (let d = now.day - 13; d <= now.day; d++) { const c = ST.wxOn(d); if (c) past.push(c); }
    if (past.length >= 3) h += shead('The last two weeks') + '<div class="card"><p class="ctext">' + esc(ST.W.wxLately(past)) + '</p></div>';
    // The town's own records, and what the last years were like (S10-A, R71).
    const rc = ST.W.records(), ys = ST.W.years(8), wp = ST.W.wxPast(now);
    if (rc.length) h += shead('Records since ' + T.rec.from) + '<div class="card">' + (wp ? '<p class="ctext ink">Today: ' + esc(wp) + '.</p>' : '') + rc.map((x) => kv(x[0], esc(x[1]) + ' · ' + esc(x[3]))).join('') + '</div>';
    if (ys.length) h += shead('The last years') + '<div class="card">' + ys.map((x) => kv(String(x[0]), esc(x[1]))).join('') + '</div>';
    h += shead('The worst on record') + (st.length ? '<div class="list">' + st.slice(0, 8).map((e) => erow(e, now, true)).join('') + '</div>' : '<div class="note">No great storms yet. The old-timers say it’s coming.</div>');
    return h;
  };

  // ---------- school record, names, footprint (cards on a person) ----------
  UI.schoolCard = (A, p) => {
    if (ST.age(p) < 18 && !p.d) return '';
    const rs = ST.schoolRecord(p); if (!rs.length) return '';
    return shead('School record') + '<div class="card tight">' + rs.map((r) => actBtn(r.ev ? ['event', r.ev] : null, 'erow', '<span class="dot" style="background:var(--school)"></span><span class="ebody"><span class="etext">' + esc(r.t) + '.</span></span>')).join('') + '</div>';
  };
  UI.footprintCard = (A, p) => {
    const T = ST.T; if (T.follow.indexOf(p.id) < 0 || p.d) return '';
    const mine = T.E.filter((e) => e.w.indexOf(p.id) >= 0 && ST.footprint(e)).slice(-6).reverse();
    return shead('Your footprint') + '<div class="card"><div class="ctext">Because you follow ' + esc(p.fn) + ', the town writes down more of ' + ST.pro(p, 'his') + ' small moments: arguments, favors, first dates, a new job. Once written down they become memories and talk, so watching ' + ST.pro(p, 'him') + ' changes ' + ST.pro(p, 'his') + ' life a little.</div>' + (mine.length ? '<div class="lbl" style="padding-top:8px">On record only because you were watching</div><div class="list" style="padding:0">' + mine.map((e) => erow(e, A.now(), true)).join('') + '</div>' : '') + '</div>';
  };
  UI.footNote = (A, e) => { const f = ST.footprint(e); if (!f) return ''; const who = f.who.map((id) => P(id).fn); return '<div class="note">' + svg('star', 16) + ' <b>Your footprint.</b> This is only on record because you ' + (who.length ? 'follow ' + esc(ST.list(who)) : 'were following someone in it') + '. Unwatched, the town lets a moment this small pass.</div>'; };

  // ---------- shared memories ----------
  UI.sharedCard = (A, a, b) => {
    const sm = ST.sharedMem(a, b).slice(0, 5); if (!sm.length) return '';
    return '<div class="lbl" style="padding-top:6px">What they both still carry</div><div class="list" style="padding:0">' + sm.map((x) => btn('event', x.e.i, 'erow', '<span class="dot" style="background:var(--' + ST.cat(x.e) + ')"></span><span class="ebody"><span class="etext">' + esc(ST.text(x.e)) + '</span><span class="emeta">' + ST.year(x.e.d) + ' · ' + esc(a.fn) + ': ' + feelW(x.fa) + ' · ' + esc(b.fn) + ': ' + feelW(x.fb) + '</span></span>')).join('') + '</div>';
  };

  // ---------- time: skipping ahead, the time-lapse, What if?, the almanac, the map's slider ----------
  const ins = (h, marker, add, last) => { const i = last ? h.lastIndexOf(marker) : h.indexOf(marker); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); };
  const sw = (act, on, label) => btn(act, null, 'sw' + (on ? ' on' : ''), '<span><i></i></span>', label);
  const arow = (act, arg, ic, t, sub) => btn(act, arg, 'arow', '<span class="av" style="border-color:var(--acc);color:var(--acctext)">' + svg(ic, 18) + '</span><span class="pb"><span class="pn">' + t + '</span><span class="sub1">' + sub + '</span></span>' + svg('chev', 18));
  const span = (m) => { m = Math.abs(m); const h = Math.floor(m / 60), mm = m % 60; return (h ? h + (h === 1 ? ' hour' : ' hours') : '') + (h && mm ? ' ' : '') + (mm || !h ? mm + (mm === 1 ? ' minute' : ' minutes') : ''); };

  UI.time = (A) => {
    const T = ST.T, fol = (T.follow || []).filter((id) => here(P(id)));
    let h = head('Town · time', 'Moving through time', null, true);
    h += shead('Skip ahead') + '<div class="seg">' + [1, 5, 10].map((n) => btn('skip', n, '', n === 1 ? '1 year' : n + ' years')).join('') + '</div>';
    h += '<p class="hint">The town runs on as fast as the phone can go, then the archive opens. Everything that happens is real and stays. A restore point is kept first, in Your towns.</p>';
    h += arow('nextbig', null, 'star', 'Skip to the next big thing', fol.length ? 'Runs on until something big happens to someone you follow, then opens it. Three years at most.' : 'Runs on until something big happens in town. Follow someone and it waits for them instead.');
    h += shead('Watch') + arow('go', 'lapse', 'clock', 'Time-lapse', 'Watch the years roll by, one headline at a time.');
    h += arow('go', 'map', 'map', 'Earlier today', 'On the map, drag the slider to see where everyone was this morning.');
    h += shead('Look ahead') + arow('go', 'whatif', 'chart', 'What if?', 'Pick a turning point and see two versions of the next year side by side. Your town doesn’t change.');
    h += '<p class="hint">Follow someone and Today also shows the almanac: one thing that will happen to them in the week ahead.</p>';
    h += shead('Clock') + arow('go', 'settings', 'gear', 'Speed and the phone’s clock', 'In Settings.');
    return h;
  };

  // Time-lapse. app.js runs it and updates the year, the people and the headline in place.
  UI.lapsePast = (A) => { const L = A.lapse || {}; return (L.past || []).map((e) => btn('event', e.i, 'erow', '<span class="dot" style="background:var(--acc)"></span><span class="ebody"><span class="etext">' + esc(e.text) + '</span><span class="emeta">' + ST.MON[ST.ymd(e.d).m] + ' ' + ST.year(e.d) + '</span></span>')).join(''); };
  UI.lapse = (A) => {
    const T = ST.T, L = A.lapse || {}, c = ST.ymd(T.day), pace = A.S.lpace || 30, cur = L.cur;
    let h = head('Time · time-lapse', 'Years go by', null, true);
    h += '<div class="welcome" style="padding-top:6px"><div class="eye" id="lmon">' + ST.MON[c.m] + ' ' + c.d + '</div><div class="bigyear" id="lyear">' + c.y + '</div></div>';
    h += '<div class="stats"><div class="stat"><span class="lbl">People</span><span class="big" id="lpop">' + T.live.length + '</span><span class="sub">in town</span></div><div class="stat"><span class="lbl">Since</span><span class="big">' + T.founded + '</span><span class="sub">founded</span></div><div class="stat"><span class="lbl">Your people</span><span class="big">' + (T.follow || []).length + '</span><span class="sub">people</span></div></div>';
    h += btn('event', cur ? cur.i : 0, 'card hot lhead', '<div class="lbl" id="lhdate">' + (cur ? ST.MON[ST.ymd(cur.d).m] + ' ' + ST.year(cur.d) : '') + '</div><div class="ctitle" id="lhtext">' + (cur ? esc(cur.text) : '') + '</div>').replace('<button ', '<button id="lhead"' + (cur ? '' : ' hidden') + ' ');
    h += btn('lapsego', null, 'wide solid', L.on ? 'Pause' : 'Start');
    h += '<div class="seg">' + [[7, 'A week a second'], [30, 'A month a second'], [91, 'A season a second']].map((x) => btn('lapsepace', x[0], pace === x[0] ? 'on' : '', x[1])).join('') + '</div>';
    h += '<p class="hint">Everything that happens is real and stays in your town. Big news shows here for a couple of seconds; tap it to read more. It stops when you leave this screen.</p>';
    h += shead('Before that') + '<div class="list" id="lpast">' + UI.lapsePast(A) + '</div>';
    return h;
  };

  // What if? Two versions of the next year, worked out in the background.
  UI.whatif = (A) => {
    // A comparison from an earlier town day (time went on, a skip, a time-lapse) no longer starts from today: start again.
    if (A.V.wi && A.wiStale && A.wiStale()) A.V.wi = null;
    const T = ST.T, wi = A.V.wi;
    let h = head('Time · what if', 'What if?', null, true);
    if (!wi) {
      h += '<p class="hint">Pick a turning point. You will see the next year twice: as it will really go, and as it would go instead. Nothing here changes your town.</p>';
      h += ST.TIME.turns(T).map((c) => c.k === 'luck' ? arow('whatif2', 'luck', 'star', 'If luck went the other way', 'Every roll of the dice from today comes out differently.')
        : arow('whatif2', 'leave:' + c.p, 'people', 'If ' + esc(ST.full(P(c.p))) + ' left town today', 'Packed up for the city this morning.')).join('');
      if (ST.TIME.turns(T).length < 2) h += '<p class="hint">Follow a grown-up and you can also ask what if they left town.</p>';
      return h;
    }
    const what = wi.ch.k === 'luck' ? 'If luck went the other way' : 'If ' + esc(ST.full(P(wi.ch.p))) + ' left town today';
    if (wi.busy) return h + '<div class="card"><div class="lbl">' + what + '</div><div class="ctitle">Playing the next year twice…</div><div class="ctext">This takes a few seconds. You can go back and come here again later.</div></div>';
    if (!wi.res) return h + '<div class="note">That didn’t work. ' + esc(wi.err || '') + '</div>' + btn('whatifnew', null, 'wide', 'Try another');
    const r = wi.res, a = r.a, b = r.b, link = (id, fn) => (id < T.P.length ? btn('person', id, 'nm', esc(fn)) : esc(fn));
    h += '<div class="card hot" data-future><div class="lbl">The turning point ' + secret + '</div><div class="ctitle">' + what + '</div><div class="ctext">From ' + ST.dateStr(r.from) + ' to ' + ST.dateStr(a.to) + '. The left side is what will really happen.</div></div>';
    const row = (k, x, y) => '<div class="vs"><span>' + k + '</span><b>' + x + '</b><b' + (x !== y ? ' class="diff"' : '') + '>' + y + '</b></div>';
    h += '<div class="card"><div class="vs vsh"><span></span><b>As it will be</b><b>What if</b></div>' + row('People in town', a.pop, b.pop) + row('Born', a.born, b.born) + row('Died', a.died, b.died) + row('Weddings', a.wed, b.wed) + row('Divorces', a.div, b.div) + row('Shops open', a.shops, b.shops) + row('Working at the mill', a.mill, b.mill) + '</div>';
    if (a.people.length) {
      h += shead('A year from now');
      h += a.people.map((x, i) => { const y = b.people[i] || x; return '<div class="card" data-future><div class="lbl">' + link(x.id, x.fn) + '</div><div class="two"><div class="ctext">' + esc(x.line) + '</div><div class="ctext' + (x.line !== y.line ? ' diff' : '') + '">' + esc(y.line) + '</div></div></div>'; }).join('');
    }
    const col = (v) => '<div class="vcol" data-future>' + (v.events.length ? v.events.map((e) => '<div class="vev"><span class="emeta">' + ST.MON[ST.ymd(e.d).m] + ' ' + ST.year(e.d) + (e.sec ? ' · secret' : '') + '</span>' + esc(e.text) + '</div>').join('') : '<div class="ctext">A quiet year.</div>') + '</div>';
    h += shead('The big moments') + '<div class="two vcols"><div class="lbl">As it will be</div><div class="lbl">What if</div>' + col(a) + col(b) + '</div>';
    h += btn('whatifnew', null, 'wide', 'Try another turning point');
    return h;
  };

  // The almanac, on Today: one thing that will happen to someone you follow in the coming week.
  UI.almanac = (A) => {
    const f = A.almanac ? A.almanac() : null; if (!f) return '';
    const now = A.now(), e = f.e;
    let body;
    if (!e) body = '<div class="ctitle">A quiet week ahead</div><div class="ctext">Nothing much is coming for the people you follow.</div>';
    else if (e.d < now.day || (e.d === now.day && e.h <= now.hour)) {
      const real = ST.TIME.cameTrue(f);
      body = '<div class="ctitle">' + (real ? 'It came true' : 'It didn’t happen after all') + '</div><div class="ctext">' + (real ? btn('event', real.i, 'nm', esc(ST.text(real))) : esc(e.text)) + '</div>';
    } else {
      const c = ST.ymd(e.d), when = e.d === now.day ? 'Later today' : e.d === now.day + 1 ? 'Tomorrow' : 'On ' + ST.DOW[c.dow] + ', ' + ST.MON[c.m] + ' ' + c.d;
      body = '<div class="ctitle">' + when + '</div><div class="ctext">' + esc(e.text) + '</div><div class="hint" style="padding:6px 0 0">The almanac reads the week ahead as it stands today.</div>';
    }
    return '<div class="card hot"><div class="lbl">The almanac ' + secret + '</div>' + body + '</div>';
  };
  const town1 = UI.town;
  UI.town = (A) => ins(town1(A), '<div class="shead"><span class="lbl">Happening now', UI.almanac(A));

  // The map's slider: earlier today. It only reaches back to midnight, and only while time moves at a readable pace.
  UI.scrubAt = (A) => { const s = A.V.scrub, n = A.now(); return s && s.day === n.day && s.hour < n.hour && !(A.fast && A.fast()) ? { day: s.day, hour: s.hour, min: 0 } : null; };
  UI.mapA = (A) => { const at = UI.scrubAt(A); return at ? Object.assign({}, A, { scrub: at, now: () => at, mapLine: (n) => 'Map · ' + ST.clock(n.hour, 0) + ' today' }) : A; };
  const map0 = UI.map;
  UI.map = (A) => {
    const at = UI.scrubAt(A), n = A.now(), html = map0(UI.mapA(A));
    if ((A.fast && A.fast()) || n.hour < 1) return html;
    const bar = '<div class="scrub"><span id="scrubl">' + (at ? ST.clock(at.hour, 0) : 'Now') + '</span><input id="scrub" data-drag type="range" min="0" max="' + n.hour + '" step="1" value="' + (at ? at.hour : n.hour) + '" aria-label="Earlier today">' + (at ? btn('scrubnow', null, 'pill', 'Now') : '') + '</div>';
    const i = html.indexOf('<div class="maplegend">'), j = i < 0 ? -1 : html.lastIndexOf('</div>', i - 1);
    return j < 0 ? html + bar : html.slice(0, j) + bar + html.slice(j);
  };

  // Settings: the phone's clock and keeping the screen on, under Time.
  const settings0 = UI.settings;
  UI.settings = (A) => {
    const S = A.S, on = S.sync !== false, gap = A.clockGap ? A.clockGap() : 0;
    let x = '<div class="arow"><span class="pb"><span class="pn">Follow the phone’s clock</span><span class="sub1">At real time the town’s clock keeps step with your phone’s, even when the clocks change.</span></span>' + sw('syncset', on, 'Follow the phone’s clock') + '</div>';
    if (on && A.synced && A.synced() && Math.abs(gap) >= 2) x += '<p class="hint">The town is ' + span(gap) + (gap > 0 ? ' behind' : ' ahead of') + ' your phone.</p>' + btn('clockmatch', null, 'wide', gap > 0 ? 'Catch the town up to your phone’s time' : 'Run the town on to your phone’s time tomorrow');
    x += '<div class="arow"><span class="pb"><span class="pn">Keep the screen on</span><span class="sub1">While the app is open, so you can watch without the phone going to sleep, until ten minutes with no touch. It always stays on while the town is founded, catching up or skipping ahead.</span></span>' + sw('awakeset', S.awake, 'Keep the screen on') + '</div>';
    x += btn('go', 'time', 'wide', svg('clock', 20) + 'Skip ahead, time-lapse, what if');
    return ins(settings0(A), '<div class="shead"><span class="lbl">While the app is closed', x);
  };
  // ---------- alerts: what they are about, the morning paper, quiet hours, and what is planned ----------
  const GDESC = { life: 'Births, deaths, illness, a new home in the family.', love: 'Dating, engagements, weddings, affairs, divorces.', work: 'Jobs, layoffs, money trouble, school.', crime: 'Fights, arrests, trials, drinking.', council: 'Votes, elections, the town budget.', town: 'Something big in town that doesn’t involve your people.', mile: 'A first job, a place of their own, a grandchild, a round birthday.' };
  const realWhen = (at) => { const d = new Date(at), t = new Date(), dd = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000); return (dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : ST.DOW[d.getDay()]) + ' at ' + ST.clock(d.getHours(), d.getMinutes()); };
  // Short enough for five to a row on a narrow phone; the hint below gives the full times.
  const qLabel = (q) => (q[0] < 0 ? 'None' : ((q[0] % 12) || 12) + '–' + ((q[1] % 12) || 12));
  UI.notify = (A) => {
    const S = A.S, off = S.aoff || {}, nat = typeof window !== 'undefined' && window.Native && window.Native.schedule, blocked = A.blocked && A.blocked();
    const swa = (act, arg, on, label) => btn(act, arg, 'sw' + (on ? ' on' : ''), '<span><i></i></span>', label);
    let h = head('Settings · alerts', 'Alerts', null, true);
    h += '<div class="card">' + kv('This phone', !nat ? 'Only in the installed app' : blocked ? '<span style="color:var(--trouble)">Blocked in its settings</span>' : 'Allows alerts')
      + kv('Alerts for people you follow', S.alerts ? 'On' : 'Off') + kv('Morning paper', S.paper != null ? 'At ' + ST.clock(S.paper) : 'Off') + '</div>';
    if (nat && blocked) h += btn('alertset', null, 'wide solid', 'Allow alerts in the phone’s settings');
    h += '<div class="arow"><span class="pb"><span class="pn">Alerts for people you follow</span><span class="sub1">A notification when something big happens to one of them, or to the whole town.</span></span>' + swa('alerts', null, S.alerts, 'Alerts for people you follow') + '</div>';
    if (nat && !blocked && window.Native.testAlert) h += btn('alerttest', null, 'wide', 'Send a test alert');
    // What is planned: the same plan the app makes when you leave, worked out now.
    h += shead('What’s planned');
    const n = A.now(), pl = A.V.plan && A.V.plan.k === n.day * 24 + n.hour ? A.V.plan : null;
    if (!pl) h += btn('planpeek', null, 'wide', 'If I left now, what would come?');
    else {
      const a = pl.alerts, pp = pl.papers;
      h += '<div class="card"><div class="lbl">If you left now ' + secret + '</div><div class="ctext">' + (a.length ? a.length + (a.length === 1 ? ' alert' : ' alerts') + ' in the next three days. The first comes ' + realWhen(a[0].at) + ':' : S.alerts ? 'No alerts in the next three days. Nothing big is coming for your people.' : 'No alerts: they are off.') + '</div>'
        + (a.length ? '<div class="ctitle" style="margin-top:8px">' + esc(a[0].title) + '</div><div class="ctext">' + esc(a[0].text).replace(/\n/g, '<br>') + '</div>' : '')
        + (pp.length ? '<div class="hint" style="padding:8px 0 0">The next morning paper comes ' + realWhen(pp[0].at) + '.</div>' : '')
        + '<div class="hint" style="padding:6px 0 0">The phone may deliver an alert up to an hour late. Anything you change before leaving can change what comes.</div></div>';
      h += btn('planpeek', null, 'wide', 'Work it out again');
    }
    h += shead('The morning paper');
    h += '<div class="seg five">' + [['off', 'Off'], [6, '6 am'], [7, '7 am'], [8, '8 am'], [9, '9 am']].map((x) => btn('paperat', x[0], (x[0] === 'off' ? S.paper == null : S.paper === x[0]) ? 'on' : '', x[1])).join('') + '</div>';
    h += '<p class="hint">One notification a day at that time, with the town’s biggest news since the day before and the weather. Tap it to open News.</p>';
    h += shead('What alerts are about');
    h += ST.TIME.GROUPS.map((g) => '<div class="arow"><span class="pb"><span class="pn">' + g[1] + '</span><span class="sub1">' + (ST.W ? ST.W.adult(GDESC[g[0]]) : GDESC[g[0]]) + '</span></span>' + swa('aoff', g[0], !off[g[0]], g[1]) + '</div>').join('');
    h += shead('Quiet hours');
    const q = S.quiet || ST.TIME.QUIET[0];
    h += '<div class="seg five">' + ST.TIME.QUIET.map((x, i) => btn('quiet', i, x[0] === q[0] && x[1] === q[1] ? 'on' : '', qLabel(x))).join('') + '</div>';
    h += '<p class="hint">' + (q[0] < 0 ? 'Alerts come whenever things happen, day or night.' : 'Anything due between ' + ST.clock(q[0]) + ' and ' + ST.clock(q[1]) + ' waits, and comes together in one alert at ' + ST.clock(q[1], 30) + '.') + '</p>';
    h += shead('On the home screen') + '<p class="hint">Small Town has a home-screen widget with the town’s date, weather and latest headline. Touch and hold an empty spot on the home screen, choose Widgets, then find Small Town. It shows the town as it was when you last left the app, keeps up for about three days after that, then asks you to open the app.</p>';
    return h;
  };
  const settings1 = UI.settings;
  UI.settings = (A) => ins(settings1(A), '<div class="shead"><span class="lbl">Text size', btn('go', 'notify', 'wide', 'What alerts are about, morning paper, quiet hours'));
  // A tile on More.
  const more0 = UI.more;
  UI.more = (A) => ins(more0(A), '</div>', btn('go', 'time', 'tile', '<span class="ti">' + svg('clock', 22) + '</span><span><span class="tv">Time</span><br><span class="sub">Skip ahead, what if</span></span>') + btn('go', 'notes', 'tile', '<span class="ti">' + svg('paper', 22) + '</span><span><span class="tv">Notes and pins</span><br><span class="sub">' + esc(UI.notesLine()) + '</span></span>'), true);

  // ---------- keeping towns safe: restore points, kept towns, files and town codes ----------
  // A town code holds the seed, the day the town was founded for and the version of the town's rules, with a check
  // letter so a typo is caught. The same code founds the very same town on any phone with the same version.
  const AL = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const sum = (v) => v.reduce((a, x, i) => a + x * (i + 1), 0) % 31;
  ST.CODE = {
    make: (seed, start, sim) => {
      if (!(seed >= 0 && seed < 2147483648 && start >= 0 && start < 262144 && sim >= 0 && sim < 64) || seed % 1 || start % 1) return null;
      const bits = seed.toString(2).padStart(31, '0') + start.toString(2).padStart(18, '0') + sim.toString(2).padStart(6, '0'), v = [];
      for (let i = 0; i < 55; i += 5) v.push(parseInt(bits.slice(i, i + 5), 2));
      v.push(sum(v));
      const c = v.map((x) => AL[x]).join('');
      return c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8);
    },
    read: (code) => {
      const c = String(code || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
      if (c.length !== 12) return null;
      const v = c.split('').map((x) => AL.indexOf(x));
      if (v.some((x) => x < 0) || sum(v.slice(0, 11)) !== v[11]) return null;
      const bits = v.slice(0, 11).map((x) => x.toString(2).padStart(5, '0')).join('');
      return { seed: parseInt(bits.slice(0, 31), 2), start: parseInt(bits.slice(31, 49), 2), sim: parseInt(bits.slice(49, 55), 2) };
    }
  };
  // How long ago, in real time.
  const ago = (at) => { const m = Math.max(0, Math.round((Date.now() - at) / 60000)); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 120 ? 'an hour ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
  UI.keptAs = (e) => esc(e.name) + ' as it was on ' + ST.dateAt(e.day, e.off);
  UI.towns = (A) => {
    const T = ST.T, k = A.kept();
    let h = head('Town · your towns', 'Your towns');
    if (!A.canKeep()) h += '<div class="note">This version of the app can’t keep towns on the phone. Install the newest build to use restore points and kept towns.</div>';
    if (T) {
      const code = A.townCode(T);
      h += shead('This town') + '<div class="card">' + kv('Town', esc(T.name)) + kv('Date in town', ST.dateStr(T.day)) + kv('People', T.live.length) + kv('Town code', code ? esc(code) : 'None') + '</div>';
      h += code ? btn('sharecode', null, 'wide', svg('share', 20) + 'Share the town code') + '<p class="hint">A friend who types this code gets the very same town: the same people and the same sixty years of past, arriving on the same day you did. From then on each town goes its own way.</p>'
        : '<p class="hint">This town was founded in an older version of the app, so it has no code.</p>';
      h += btn('filesave', null, 'wide', svg('paper', 20) + 'Save the town to a file') + '<p class="hint">For a new phone, a friend, or a bug report. Open it again below.</p>';
      h += btn('keepnew', null, 'wide', svg('home', 20) + 'Keep this town and start another');
    }
    h += shead('Restore points' + (k.pts.length ? ' · ' + k.pts.length : ''));
    h += k.pts.length ? '<div class="list">' + k.pts.map((e) => btn('ptgo', e.id, 'prow', '<span class="av">' + svg('clock', 18) + '</span><span class="pb"><span class="pn">' + UI.keptAs(e) + '</span><span class="sub1">' + esc(e.why || 'Kept') + ' · ' + ago(e.at) + ' · ' + (e.pop || 0) + ' people</span></span>' + svg('chev', 18))).join('') + '</div>' : '<p class="hint">None yet.</p>';
    h += '<p class="hint">A copy of the town is kept before every reset, every skip ahead and every long catch-up. The newest ' + A.MAXP + ' are kept.</p>';
    h += shead('Kept towns' + (k.towns.length ? ' · ' + k.towns.length : ''));
    h += k.towns.length ? '<div class="list">' + k.towns.map((e) => btn('towngo', e.id, 'prow', '<span class="av">' + esc(String(e.name || '?').charAt(0)) + '</span><span class="pb"><span class="pn">' + esc(e.name) + '</span><span class="sub1">' + ST.dateAt(e.day, e.off) + ' · ' + (e.pop || 0) + ' people · kept ' + ago(e.at) + '</span></span>' + svg('chev', 18))).join('') + '</div><p class="hint">A kept town waits just as you left it. Time doesn’t pass there until you switch back.</p>'
      : '<p class="hint">None. Keep this town and start another, and it waits here.</p>';
    h += shead('Bring a town in') + btn('fileopen', null, 'wide', svg('paper', 20) + 'Open a town from a file') + btn('go', 'code', 'wide', svg('flag', 20) + 'Found a town from a code');
    return h;
  };
  UI.code = (A) => {
    const T = ST.T;
    let h = head('Your towns · a code', 'Found a town from a code');
    h += '<p class="ctext">A town code founds the very same town someone else did: the same people and the same sixty years of past, arriving on the same day. From then on each town goes its own way, so you can compare how they turned out.</p>';
    h += '<div class="askrow"><input id="tcode" class="inp" placeholder="XXXX-XXXX-XXXX" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Town code"></div>';
    h += '<div class="askrow" style="margin-top:8px"><input id="tname" class="inp" value="Harlow Creek" maxlength="22" aria-label="Town name"></div>';
    h += '<p class="hint">The name is up to you. It doesn’t change the town.</p>';
    if (T) h += '<p class="hint">' + esc(T.name) + ' is kept in Your towns, just as it is.</p>';
    return h + btn('codego', null, 'wide solid', 'Found the town');
  };
  // On the welcome screen: kept towns, and towns from a file or a code.
  const welcome0 = UI.welcome;
  UI.welcome = (A) => {
    const k = A.kept ? A.kept() : { pts: [], towns: [] };
    let x = k.towns.filter((e) => e.id !== A.V.keptId).map((e) => btn('towngo', e.id, 'arow', '<span class="pb"><span class="pn">Go back to ' + esc(e.name) + '</span><span class="sub1">Kept town · ' + ST.dateAt(e.day, e.off) + ' · ' + (e.pop || 0) + ' people</span></span>' + svg('chev', 18))).join('');
    if (x) x = '<div class="list" style="gap:8px;margin:10px 0">' + x + '</div>';
    x += btn('fileopen', null, 'wide', svg('paper', 20) + 'Open a town from a file') + btn('go', 'code', 'wide', svg('flag', 20) + 'Found a town from a code');
    if (k.pts.length) x += btn('go', 'towns', 'wide', svg('clock', 20) + 'Restore points');
    return welcome0(A) + x;
  };
  // In Settings, under The town, and a tile on More.
  const settings2 = UI.settings;
  UI.settings = (A) => ins(settings2(A), '<button type="button" class="wide danger" data-act="reset"', btn('go', 'towns', 'wide', svg('home', 20) + 'Your towns, restore points, files'));
  const more1 = UI.more;
  UI.more = (A) => ins(more1(A), '</div>', btn('go', 'towns', 'tile', '<span class="ti">' + svg('home', 22) + '</span><span><span class="tv">Your towns</span><br><span class="sub">Restore points, files, codes</span></span>'), true);

  // ---------- the town health check, a bug report, and what's new ----------
  UI.health = (A) => {
    const T = ST.T, hc = A.V.hc, mine = hc && T && hc.key.indexOf(T.seed + ':' + T.start + ':') === 0;
    let h = head('Your towns · health', 'Town health check');
    h += '<p class="ctext">The same check the app gets on the computer before every build, run here on your town. It checks the town’s laws, looks at everyone and everything, saves a copy and opens it again, and checks that Rewind gives the very same town on this build. Your town isn’t changed.</p>';
    if (!T) h += '<div class="note">There is no town to check.</div>';
    else if (mine && hc.rows.length) {
      h += shead(hc.busy ? 'Checking' : 'What it found') + '<div class="list">' + hc.rows.map((r) => '<div class="card"><div class="ctitle">' + esc(r[1]) + ' ' + (r[0] === true ? '<span class="tag ok">All good</span>' : r[0] === false ? '<span class="tag bad">Problem</span>' : r[0] === 'na' ? '<span class="tag">Not for this town</span>' : '<span class="tag">Not yet</span>') + '</div><div class="ctext">' + esc(r[2] || '') + '</div></div>').join('') + '</div>';
    }
    if (T && mine && hc.laws) h += UI.lawsCard(A, hc.laws);
    if (T && mine && hc.busy) h += '<p class="hint">' + esc(hc.step || 'Checking…') + '</p>';
    else if (T) h += btn('hcgo', null, 'wide solid', mine ? 'Check again' : 'Run the health check');
    if (T && mine && !hc.busy) h += '<p class="hint">' + (hc.rows.some((r) => r[0] === false) ? 'Something isn’t right. Share a bug report below so it can be fixed, and save the town to a file from Your towns to send with it.' : 'All is well with ' + esc(T.name) + '.') + '</p>';
    // The last row, run only when asked (tools.js, Y82): does this phone make the same town as the computer?
    if (UI.twinCard) h += UI.twinCard(A);
    h += UI.problemCard(A);
    // Settings, Testing (tools.js): how many problems the crash diary keeps, and the way there.
    if (UI.testingLink) h += UI.testingLink(A);
    return h;
  };
  // The laws of the town (S0.6, Y75; src/laws.js): one row per group with a tick or how many are broken. Tap a group
  // (action lawg, A.V.lawg) to see its laws; a broken law lists the people it is about, each a tap away, with what is
  // wrong (the name is not said twice: a line that starts with it drops it under the person's row). Laws that start in a
  // later build (from > ST.SIM) fold into "Not yet"; laws of this build that are newer than the version the town was
  // founded in fold into "Not for this town". A law the phone cannot judge (res.pc: the ledger's laws, S0.7-A) says
  // "Checked on the computer" instead of Holds and is counted neither as holding nor as broken. res is ST.lawCheck's answer.
  // "2 more are checked on the computer": the laws the phone leaves to the computer tests (UI.lawsCard and the health row).
  UI.pcWords = (n) => (n === 1 ? 'One more is' : n + ' more are') + ' checked on the computer';
  const pcWords = UI.pcWords;
  const LAWIC = { b: ['heart', 'family'], t: ['clock', 'town'], f: ['family', 'family'], k: ['ear', 'gossip'], p: ['home', 'town'], m: ['chart', 'money'], s: ['scroll', 'trouble'], n: ['group', 'school'] };
  UI.lawsCard = (A, res) => {
    const LOOK = ST.LOOK, open = A.V.lawg, LW = ST.LAWS || [], byId = {}, all = res.ok.length + res.broken.length, pc = res.pc || [];
    res.broken.forEach((b) => { byId[b.id] = b; });
    const lawRow = (x) => {
      const b = byId[x.id];
      let r = '<div class="erow"><span class="ebody"><span class="etext">' + esc(x.words) + ' ' + (b ? '<span class="tag bad">Broken' + (b.n > 1 ? ' · ' + b.n : '') + '</span>' : pc.indexOf(x.id) >= 0 ? '<span class="tag">Checked on the computer</span>' : '<span class="tag ok">Holds</span>') + '</span></span></div>';
      if (b) {
        const seen = {}, said = {}, cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
        b.what.forEach((w, i) => {
          if (said[w]) return; said[w] = 1;
          const who = (b.who[i] || []).filter((id) => P(id) && !seen[id]);
          if (who.length) {
            seen[who[0]] = 1; const n = ST.full(P(who[0])), rest = w.indexOf(n + ' ') === 0 ? w.slice(n.length + 1) : w.indexOf(n + ', ') === 0 ? w.slice(n.length + 2) : null;
            r += LOOK.personRow(P(who[0]), { sub: rest ? cap(rest) : cap(w), noMood: true });
          } else r += '<p class="ctext">' + esc(cap(w)) + '</p>';
        });
        if (b.n > b.what.length) r += '<p class="hint">And ' + (b.n - b.what.length) + ' more.</p>';
      }
      return r;
    };
    let h = shead('The laws of the town', '<span class="num gold">' + (res.broken.length ? (all - res.broken.length) + ' of ' + all : all) + '</span>');
    h += '<p class="hint">' + (res.broken.length ? (all - res.broken.length) + ' of the ' + all + ' laws hold. Tap a group to see its laws, and a person to see who a broken law is about.' : 'All ' + all + ' laws of the town hold.') + (pc.length ? ' ' + pcWords(pc.length) + '.' : '') + (res.broken.length ? '' : ' Tap a group to see its laws.') + '</p>';
    h += '<div class="list">';
    ST.LAWS.groups.forEach(([g, name]) => {
      const ls = LW.filter((x) => x.group === g && res.skipped.indexOf(x.id) < 0); if (!ls.length) return;
      const nb = ls.filter((x) => byId[x.id]).length, np = ls.filter((x) => pc.indexOf(x.id) >= 0).length, nj = ls.length - np, ic = LAWIC[g] || ['check', 'town'];
      h += LOOK.numRow(ic[0], ic[1], name, (nb ? nb + ' of ' + nj + ' broken' : (np ? nj + ' hold' : 'All ' + nj + ' hold')) + (np ? ' · ' + np + ' checked on the computer' : ''), nb ? nb : LOOK.icon('check', 'sm'), 'lawg', g);
      if (open === g) h += '<div class="card">' + ls.map(lawRow).join('') + '</div>';
    });
    const fold = (ids, key, title, sub, tag) => {
      if (!ids.length) return;
      h += LOOK.numRow('lock', 'town', title, sub, ids.length, 'lawg', key);
      if (open === key) h += '<div class="card">' + LW.filter((x) => ids.indexOf(x.id) >= 0).map((x) => '<div class="erow"><span class="ebody"><span class="etext">' + esc(x.words) + ' <span class="tag">' + tag + '</span></span></span></div>').join('') + '</div>';
    };
    const later = res.skipped.filter((id) => { const x = ST.LAWS.byId(id); return x && x.from > ST.SIM; }), older = res.skipped.filter((id) => later.indexOf(id) < 0);
    fold(older, 'skip', 'Not for this town', older.length + (older.length === 1 ? ' law' : ' laws') + ' newer than the version ' + esc(ST.T ? ST.T.name : 'this town') + ' was founded in', 'Not for this town');
    fold(later, 'later', 'Not yet', later.length + (later.length === 1 ? ' law that starts' : ' laws that start') + ' in a later build', 'Later build');
    h += '</div>';
    // Repairs counted on this phone as older towns opened (tools.js; none in node). Said only when there were some.
    const rp = A.TOOLS && A.TOOLS.repairs ? A.TOOLS.repairs() : null, ks = rp ? Object.keys(rp).filter((k) => rp[k][0] > 0) : [], nr = ks.reduce((a, k) => a + rp[k][0], 0);
    if (nr) h += '<p class="hint">Older towns opened on this phone needed ' + (nr === 1 ? 'one small repair' : nr + ' small repairs') + ' (' + ks.map((k) => esc(A.TOOLS.repairWord(k)) + (rp[k][0] > 1 ? ' × ' + rp[k][0] : '')).join(', ') + '). That is normal: the app fixes old records as a town opens.</p>';
    return h;
  };
  // The last problem the app ran into, and the bug report.
  UI.problemCard = (A) => {
    const e0 = A.lastErr ? A.lastErr() : A.S.err, e = e0 && typeof e0 === 'object' ? e0 : null;
    let h = shead('A bug report');
    if (e) h += '<div class="card"><div class="lbl">Last problem · ' + esc(new Date(e.at).toDateString()) + '</div><div class="ctext">' + (A.TOOLS && A.TOOLS.whereWord ? esc(A.TOOLS.whereWord(e)) : 'In ' + esc(e.where || 'the app')) + (e.when ? ', on ' + esc(e.when) + ' in town' : '') + ': ' + esc(e.msg || '') + '</div></div>';
    else h += '<p class="hint">No problem on record.</p>';
    h += btn('bugshare', null, 'wide', svg('share', 20) + 'Share a bug report');
    if (e) h += btn('errclear', null, 'wide', 'Forget the last problem');
    return h + '<p class="hint">A bug report is plain text: the build, the town’s name, date, seed and code, the phone, and the last problem. Send it with the phone’s share sheet to whoever looks after the app.</p>';
  };
  // What's new in this build: a card on Today until it has been read, and a page in Settings.
  const newsList = () => '<div class="list">' + ST.NEWS.items.map((x) => '<div class="erow"><span class="dot"></span><span class="ebody"><span class="etext">' + esc(ST.NEWS.line ? ST.NEWS.line(x) : x) + '</span></span></div>').join('') + '</div>';
  UI.newsCard = (A) => (ST.NEWS && A.S.news !== ST.NEWS.id ? '<div class="card hot"><div class="lbl">New in this build</div><div class="ctitle">' + esc(ST.NEWS.title) + '</div>' + newsList() + btn('newsok', null, 'wide solid', 'Got it') + '</div>' : '');
  UI.news = (A) => head('Town · settings', 'What’s new') + (ST.NEWS ? shead(esc(ST.NEWS.title)) + newsList() : '<p class="hint">Nothing new.</p>') + '<p class="hint">This build: ' + esc(A.BUILD) + '.</p>';
  UI.pastCard = (A) => UI.newsCard(A) + UI.pastDoors(A);
  const towns0 = UI.towns;
  UI.towns = (A) => ins(towns0(A), '<div class="shead"><span class="lbl">Restore points', ST.T ? btn('go', 'health', 'wide', svg('heart', 20) + 'Town health check') : '');
  const settings3 = UI.settings;
  UI.settings = (A) => ins(settings3(A), '<button type="button" class="wide danger" data-act="reset"', btn('go', 'health', 'wide', svg('heart', 20) + 'Town health check and bug report') + btn('go', 'news', 'wide', 'What’s new in this build'));
  // Only pins of events the town still has count: a pin of something since forgotten no longer shows anywhere.
  UI.notesLine = () => { const T = ST.T, n = Object.keys(T.notes || {}).length, p = (T.pins || []).filter((i) => T.ei[i]).length; return n || p ? n + (n === 1 ? ' note, ' : ' notes, ') + p + ' pinned' : 'Yours alone'; };

  // ======== Comfort on the phone, second half (stage 5) ========
  // ---------- who to watch: a few people for someone new (only in a town founded in this build or later) ----------
  UI.whoCard = (A, always) => {
    // The list stays the same while you are on the screen (A.V.w2w, cleared when you move to another screen), so a
    // person you just followed stays in place showing Following, and a second tap stops following them again.
    const T = ST.T, S = A.S || {}, V = A.V || {}, key = T.seed + ':' + T.start, vk = key + ':' + V.screen + ':' + !!always;
    const kept = V.w2w && V.w2w.k === vk ? V.w2w.ws : null;
    if (!always && (S.w2w === key || S.w2wNew !== key || (!kept && (T.follow || []).length >= 2))) return '';
    const ws = (kept || ST.whoToWatch(A.now(), 4)).filter((w) => ST.here(P(w.id))); if (!kept) V.w2w = { k: vk, ws: ws };
    if (!ws.length) return '';
    return shead('Who to watch', always ? '' : btn('w2wdone', null, 'link', 'Done')) + '<p class="hint">' + (always ? 'Each of them is in the middle of something.' : 'Each of these people is in the middle of something. Follow one and their news comes to you.') + '</p>'
      + '<div class="card tight">' + ws.map((w) => { const p = P(w.id), on = (T.follow || []).indexOf(p.id) >= 0; return '<div class="trow">' + prow(p, (w.sec ? 'Only you know: ' : '') + w.why) + btn('follow', p.id, 'pill' + (on ? ' solid' : ''), on ? 'Following' : 'Follow', (on ? 'Stop following ' : 'Follow ') + ST.full(p)) + '</div>'; }).join('') + '</div>';
  };
  // ---------- notes and pins: yours alone, kept with the town ----------
  const noteOf = (p) => { const n = ST.T.notes && ST.T.notes[p.id]; return n && n.t ? n : null; };
  UI.noteCard = (A, p) => {
    const n = noteOf(p);
    if (!n) return btn('note', p.id, 'wide', svg('paper', 20) + 'Write a note on ' + esc(p.fn));
    return btn('note', p.id, 'card', '<span class="lbl">Your note · ' + ST.dateStr(n.d) + '</span><span class="ctext notet">' + esc(n.t) + '</span><span class="hint" style="padding:6px 0 0">Only you can see it. Tap to change it.</span>');
  };
  UI.noteSheet = (A, p) => {
    const n = noteOf(p);
    return '<h2>A note on ' + esc(ST.full(p)) + '</h2><p class="ctext">Only you can see it. It stays with the town, and shows on ' + esc(p.fn) + '’s page, on the Town tab under Your notes and pins, and when you search.</p>'
      + '<textarea id="notet" class="inp area" maxlength="400" rows="5" aria-label="Your note" placeholder="Anything you want to remember">' + esc(n ? n.t : '') + '</textarea>'
      + '<div class="two">' + btn('notesave', p.id, 'wide solid', 'Save') + (n ? btn('notedel', p.id, 'wide danger', 'Delete the note') : btn('closesheet', null, 'wide', 'Cancel')) + '</div>';
  };
  // In a screen's header a round star button (lit when pinned); in a list, a pill that says so.
  // Small everyday moments (m 1) are forgotten by the town after three weeks (sim3.js), so they can't be pinned.
  // One pinned before this rule keeps its star, so it can be unpinned.
  UI.pinnable = (e) => !!e && (e.m > 1 || !!e.keep || (ST.T.pins || []).indexOf(e.i) >= 0);
  UI.pinBtn = (A, e, round) => { const on = (ST.T.pins || []).indexOf(e.i) >= 0, label = on ? 'Pinned. Tap to unpin' : 'Pin this to Today'; return round ? btn('pin', e.i, 'rb' + (on ? ' on' : ''), svg('star', 20), label).replace('<button ', '<button aria-pressed="' + on + '" ') : btn('pin', e.i, 'pill' + (on ? ' solid' : ''), on ? 'Pinned' : 'Pin', label); };
  const pinned = (A) => { const T = ST.T, now = A.now(); return (T.pins || []).map((i) => T.ei[i]).filter((e) => e && ST.visible(e, now)); };
  UI.pinCard = (A) => {
    const ps = pinned(A); if (!ps.length) return '';
    return shead('Pinned', btn('go', 'notes', 'link', 'All')) + '<div class="card tight">' + ps.slice(0, 4).map((e) => erow(e, A.now(), true)).join('') + '</div>';
  };
  UI.notes = (A) => {
    const T = ST.T, now = A.now(), ns = Object.keys(T.notes || {}).map((id) => P(+id)).filter((p) => p && noteOf(p)).sort((a, b) => noteOf(b).d - noteOf(a).d || a.id - b.id), ps = pinned(A);
    let h = head('Town · notes and pins', 'Your notes and pins') + '<p class="hint">Only you can see these. Write a note from anyone’s page; pin anything that happened from its page.</p>';
    h += shead('Notes · ' + ns.length) + (ns.length ? '<div class="list">' + ns.slice(0, UI.lim(A, 60)).map((p) => { const t = noteOf(p).t; return prow(p, t.length > 70 ? t.slice(0, 68) + '…' : t); }).join('') + '</div>' + UI.moreBtn(A, ns.length, 60, 'notes') : '<div class="note">No notes yet. Open someone’s page and tap Write a note.</div>');
    h += shead('Pinned · ' + ps.length) + (ps.length ? '<div class="card tight">' + ps.slice(0, UI.lim(A, 60)).map((e) => '<div class="trow">' + erow(e, now, true) + UI.pinBtn(A, e) + '</div>').join('') + '</div>' + UI.moreBtn(A, ps.length, 60) : '<div class="note">Nothing pinned. Open anything that happened and tap Pin, and it stays on Today.</div>');
    return h + UI.whoCard(A, true);
  };

  // ---------- the guide keeps your place ----------
  // The guide's list of chapters offers to carry on where you stopped reading. The guide itself is defined later
  // (screens3.js), so its screen is wrapped as it arrives.
  const carryOn = (A) => {
    const g = A.S.gat, c = g && ST.GUIDE && ST.GUIDE[g[0]]; if (!c) return '';
    return '<div class="card hot"><div class="lbl">Carry on reading</div><div class="ctitle">' + (g[0] + 1) + '. ' + esc(c[0]) + '</div><div class="ctext">' + esc(c[1]) + '.' + (g[1] > 0 ? ' Back to the spot where you stopped.' : '') + '</div>' + btn('gresume', null, 'wide solid', 'Carry on') + '</div>';
  };
  let guide0 = UI.guide;
  // ---------- the census (S1.2-A, Y2) ----------
  // UI.census(A, y): the census card in a decade chapter of Past years; UI.census(A) as a screen ('census', the year in
  // V.arg): the whole count, every number. Built from W.census (words.js, from T.cen); no dice, nothing written.
  const BANDS = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80-84', '85+'];
  // The age chart: one bar a band, men to the left and women to the right, the youngest at the bottom.
  UI.pyramid = (age, w, bh) => {
    w = w || 240; bh = bh || 5;
    // Only the bands up to the oldest person are drawn (a young town's chart has no empty band over it), at least 8.
    let top = 7; for (let i = 17; i > 7; i--) if (age[i] || age[18 + i]) { top = i; break; }
    const nb = top + 1, mid = w / 2, max = Math.max(1, Math.max.apply(null, age)), H = nb * bh, sc = (mid - 3) / max;
    let r = '';
    for (let i = 0; i < nb; i++) {
      const y = (top - i) * bh, m = age[i] * sc, f = age[18 + i] * sc;
      if (m > 0) r += '<rect x="' + (mid - 1 - m).toFixed(1) + '" y="' + y + '" width="' + m.toFixed(1) + '" height="' + (bh - 1) + '" rx="1" fill="var(--town)"/>';
      if (f > 0) r += '<rect x="' + (mid + 1).toFixed(1) + '" y="' + y + '" width="' + f.toFixed(1) + '" height="' + (bh - 1) + '" rx="1" fill="var(--love)"/>';
    }
    return '<svg class="pyr" viewBox="0 0 ' + w + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" role="img" aria-label="Ages: men on the left, women on the right, the youngest at the bottom">' + r + '</svg>'
      + '<div class="pyr-key t-small faint"><span>Men</span><span class="pyr-mid">Ages 0 to ' + (top === 17 ? '85 and up' : BANDS[top].split('-')[1]) + ', youngest at the bottom</span><span>Women</span></div>';
  };
  const who = (n, one, many) => ST.num(n) + ' ' + (n === 1 ? one : many);
  const cnum = (n) => '<b class="num gold">' + ST.num(n) + '</b>';
  const likeBtn = (y) => ST.LOOK.row({ act: 'likeus', arg: y, icon: 'eye', title: 'Compare with other towns', sub: 'Beside real small towns of those years' });
  const censusCard = (A, y) => {
    const c = W().census(y); if (!c) return '';
    const r = c.row;
    let h = '<div class="census"><div class="lbl"><span>' + esc(c.head) + (c.sub ? ' · ' + esc(c.sub) : '') + '</span></div>';
    if (r.none) return h + '<p class="hint">' + esc(c.title) + '</p></div>';
    h += '<p class="cen-title">' + cnum(r.n) + ' people' + (r.hh != null ? ' in ' + cnum(r.hh) + ' homes' : '') + '</p>';
    if (r.age) h += UI.pyramid(r.age);
    if (c.alone) h += '<p class="cen-line">' + esc(c.alone) + '</p>';
    if (r.ms) h += '<p class="dec-nums">' + cnum(r.ms.married) + ' married · ' + cnum(r.ms.widowed) + ' widowed · ' + cnum(r.ms.divorced) + ' divorced · ' + cnum(r.ms.never) + ' never married</p>';
    if (r.born != null) h += '<p class="cen-line">' + (r.born ? cnum(r.born) + ' of them born here.' : 'None of them born here yet.') + (c.work ? ' ' + esc(c.work) : '') + '</p>';
    if (c.note) h += '<p class="hint">' + esc(c.note) + '</p>';
    const lk = W().likeCard(y); if (lk) h += '<p class="cen-line cen-like">' + esc(lk) + '</p>';
    return h + '<div class="list">' + likeBtn(y) + ST.LOOK.row({ act: 'census', arg: y, icon: 'chart', title: 'The whole count', sub: 'Every number from ' + y }) + '</div></div>';
  };
  const W = () => ST.W;
  UI.census = (A, y) => {
    if (y != null) return censusCard(A, y);
    const LOOK = ST.LOOK, yr = +A.V.arg, c = W().census(yr);
    let h = LOOK.topbar({ back: true, eye: c && c.sub ? 'Past years · ' + c.sub : 'News · Past years', title: c ? c.head : 'The count' });
    if (!c) return h + '<div class="note">No count was kept that year.</div>';
    const r = c.row;
    if (r.none) return h + '<div class="note">' + esc(c.title) + '. The town was saved before it kept its counts, and the people of that year can no longer all be found.</div>';
    h += '<div class="stats">' + [['People', r.n], ['Homes', r.hh], ['Born here', r.born]].filter((x) => x[1] != null).map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + ST.num(x[1]) + '</span></div>').join('') + '</div>';
    if (c.note) h += '<div class="note">' + esc(c.note) + '</div>';
    if (r.age) {
      h += shead('Ages') + '<div class="card">' + UI.pyramid(r.age, 300, 9);
      for (let i = 17; i >= 0; i--) { const m = r.age[i], f = r.age[18 + i]; if (m || f) h += kv(BANDS[i] + (i === 17 ? '' : ' years'), i < 3 ? who(m, 'boy', 'boys') + ' · ' + who(f, 'girl', 'girls') : who(m, 'man', 'men') + ' · ' + who(f, 'woman', 'women')); }
      h += '</div>';
    }
    if (r.kinds) {
      h += shead('Kinds of home') + '<div class="card">' + kv('A couple, with or without children', ST.num(r.kinds.couple)) + kv('Someone living alone', ST.num(r.kinds.alone)) + kv('One parent with children', ST.num(r.kinds.single)) + kv('Three generations', ST.num(r.kinds.three)) + kv('Other homes', ST.num(r.kinds.other));
      if (c.alone) h += '<p class="hint">' + esc(c.alone) + '</p>';
      h += '</div>';
    }
    if (r.ms) h += shead('Grown-ups') + '<div class="card">' + kv('Married', ST.num(r.ms.married)) + kv('Widowed', ST.num(r.ms.widowed)) + kv('Divorced', ST.num(r.ms.divorced)) + kv('Never married', ST.num(r.ms.never)) + (r.church != null ? kv('At church on Sundays', ST.num(r.church)) : '') + (r.drink != null ? kv('Drinking too much', ST.num(r.drink)) : '') + (r.smoke >= 0 ? kv('Smoking', ST.num(r.smoke)) : '') + '</div>';
    if (r.work) h += shead('Work') + '<div class="card">' + kv('At the mill', ST.num(r.work.mill)) + kv('In the shops on Main', ST.num(r.work.shops)) + kv('On the farms', ST.num(r.work.farm)) + kv('For the school and the town', ST.num(r.work.town)) + kv('Out of town', ST.num(r.work.commute)) + kv('Retired, at home or out of work', ST.num(r.work.none)) + '</div>';
    if (r.sav != null) h += shead('Money') + '<div class="card">' + kv('Savings of the middle home', ST.cash(r.sav / ST.WY(r.y).px, ST.dnum(r.y, 3, 1))) + '<p class="hint">In the dollars of ' + r.y + '.</p></div>';
    if (c.prev && !r.part) h += '<p class="hint">The count before was in ' + c.prev.y + ': ' + ST.num(c.prev.n) + ' people in ' + ST.num(c.prev.hh) + ' homes.</p>';
    return h + '<div class="list boxed">' + likeBtn(yr) + '</div>';
  };

  // ---------- Towns like ours (S11-D, Y16) ----------
  // UI.likeUs(A), screen 'likeus', the year in V.arg (none: the latest count): the town's count beside real small towns of
  // the same years (W.likeUs in words.js). Display only.
  UI.likeUs = UI.likeus = (A) => {
    const LOOK = ST.LOOK, V = A.V, T = ST.T, w = W(); w.use(A);
    const cen = T.cen || [], last = cen[cen.length - 1], yr = V.arg != null && V.arg !== '' && !isNaN(+V.arg) ? +V.arg : last ? last.y : 0, c = w.census(yr);
    let h = LOOK.topbar({ back: true, eye: 'Every ten years', title: 'Towns like ours' });
    if (!c) return h + '<div class="note">The town hasn’t counted itself yet.</div>';
    const r = c.row;
    if (cen.length > 1) h += LOOK.chips(cen.map((x) => [x.y, String(x.y)]), yr, 'likeyr', 'scrollx');
    if (r.none) return h + '<div class="note">No count was kept that year, so there’s nothing to compare.</div>';
    const rows = w.likeUs(yr), named = w.likeNamed(yr), rough = rows.filter((x) => x.sig && named.indexOf(x) < 0 && !x.chk), more = rows.filter((x) => x.sig && x.chk && named.indexOf(x) < 0), same = rows.filter((x) => !x.sig), say = w.likeSay(yr);
    h += '<div class="like-head">' + (r.f ? '<p class="t-small faint">When the story starts, ' + yr + '</p>' : '') + '<h2 class="like-h">' + yr + ': <span class="num gold">' + ST.num(r.n) + '</span> of us.</h2>';
    if (r.part) h += '<p class="cen-line">Only the ages were kept from this year.</p>';
    else h += (named.length ? named.map((x) => '<p class="cen-line">' + esc(x.words) + '</p>').join('') : '<p class="cen-line">' + esc(w.likeCard(yr)) + '</p>');
    h += '</div><div class="card like-say">' + LOOK.still(say.pose, 56, {}, A) + '<p class="ctext">' + esc(say.text) + '</p></div>';
    const PER = { rate: ' a year for every 1,000 people' };
    const line = (x) => {
      const L = w.LIKE[x.m], per = PER[L.how] || '';
      return '<div class="likerow"><div class="lr-top"><span class="name">' + esc(L.name) + '</span><b class="big num gold">' + L.f(x.town) + '</b></div>'
        + '<span class="t-small faint">Most small towns: ' + L.f(x.lo) + ' to ' + L.f(x.hi) + per + '</span>' + (x.since ? '<span class="t-small faint">Moves counted from ' + x.since + '</span>' : '') + '</div>';
    };
    const causes = (x) => x.why.map((i) => T.ei[i]).filter(Boolean).map((e) => LOOK.row({ act: 'event', arg: e.i, icon: 'news', title: esc(ST.text(e, UI.PLAIN || ST.PLAIN)), sub: ST.dateStr(e.d), cls: 'whole' })).join('');
    const group = (head, L, hint) => (L.length ? shead(head) + (hint ? '<p class="hint">' + hint + '</p>' : '') + '<div class="card likes">' + L.map((x) => line(x) + (causes(x) ? '<div class="list">' + causes(x) + '</div>' : '')).join('') + '</div>' : '');
    h += group('Different from most', named.concat(more)) + group('Probably different', rough, 'What other towns were like here is a best guess.');
    if (same.length) { const key = 'like' + yr, open = V.open && V.open[key]; h += shead('About the same, or just chance') + (open ? '<div class="card likes">' + same.map(line).join('') + '</div>' : '<div class="chips"><button type="button" class="chip" data-act="unseal" data-arg="' + key + '">Show ' + (same.length === 1 ? 'one number' : same.length + ' numbers') + '</button></div>'); }
    return h + '<p class="hint">Only what is bigger than chance counts as different. A town this small has odd years.</p>';
  };

  // ---------- who came and who went in a year, and why (S10-D, Y9) ----------
  // ---------- photographs (S11-C, R81) ----------
  // One picture as a card to tap: the faces as they were that day, side by side, and what it is.
  const phFaces = (o, n, sz) => o.who.slice(0, n).map((id) => '<span class="pf">' + (ST.Faces ? ST.Faces.svg(P(id), sz, { day: o.d, wear: W().photoWear(o, id) }) : '') + '</span>').join('');
  UI.photoTile = (o) => btn('photo', o.ev, 'phcard', '<span class="phpic">' + phFaces(o, 5, 34) + (o.who.length > 5 ? '<i>+' + (o.who.length - 5) + '</i>' : '') + '</span><span class="phcap">' + esc(W().photoTitle(o)) + '</span>', 'Picture: ' + W().photoTitle(o));
  UI.photoRow = (list) => '<div class="phrow scrollx">' + list.slice().sort((a, b) => b.d - a.d).map(UI.photoTile).join('') + '</div>';
  UI.photoWall = (A, at) => { const w = (Array.isArray(at) ? at : [at]).reduce((a, x) => a.concat(ST.photosAt(ST.T, x)), []); return w.length ? shead('On the wall') + UI.photoRow(w) : ''; };
  UI.photoOf = (A, e) => { const o = ST.photoOf(ST.T, e.k === 'photo' || e.k === 'photodown' ? e.x.ph : e.i); return o ? ST.LOOK.label('The picture') + UI.photoRow([o]) : ''; };
  // The page: everyone in it as they were, with where they are now under each.
  UI.photo = (A) => {
    const T = ST.T, LOOK = ST.LOOK; W().use(A); const o = ST.photoOf(T, +A.V.arg), e = T.ei[+A.V.arg];
    let h = LOOK.topbar({ back: true, eye: 'A picture', title: esc(o ? W().photoTitle(o) : 'A picture') });
    if (!o) return h + '<div class="note">This one is gone. Nobody kept it.</div>';
    const at = W().photoAt(o), by = o.by >= 0 ? P(o.by) : null;
    h += '<div class="card phbig"><p class="ctext">' + ST.dateStr(o.d) + '. ' + (by ? 'Taken by ' + UI.linked(UI.LINK.p(by.id)) + ST.fullS(by).slice(ST.full(by).length) : 'Nobody wrote down who took it.') + '</p><div class="phgrid">'
      + o.who.map((id) => { const p = P(id), a = Math.floor((o.d + 1 - p.b) / 365.25); /* (a birthday can fall a few hours short of the year) */ return '<button type="button" class="phone1' + (p.d ? ' late' : '') + '" data-act="person" data-arg="' + id + '" aria-label="' + esc(ST.full(p)) + '">' + (ST.Faces ? ST.Faces.svg(p, 72, { day: o.d, wear: W().photoWear(o, id) }) : '') + '<b>' + esc(ST.full(p)) + '</b><small class="num">' + (a >= 1 ? ST.ageW(p, a, o.d + 1) + ' then' : 'A baby then') + '</small><small>' + esc(W().whereNow(p)) + '</small></button>'; }).join('') + '</div></div>';
    h += '<div class="list boxed">' + (at.act ? LOOK.row({ act: at.act, arg: at.arg, icon: 'home', title: esc(at.t) }) : LOOK.row({ act: 'event', arg: o.lost && T.ei[o.lost] ? o.lost : o.ev, icon: 'home', title: esc(at.t) })) + (e ? LOOK.row({ act: 'event', arg: e.i, icon: 'news', title: 'What happened that day', sub: esc(ST.dateStr(o.d)) }) : '') + '</div>';
    return h;
  };

  UI.moves = (A) => {
    const LOOK = ST.LOOK, V = A.V, y = +V.arg; W().use(A); const m = W().movesOf(y);
    let h = LOOK.topbar({ back: true, eye: 'Town at a glance', title: 'Came and went, ' + y });
    if (!m) return h + '<div class="note">Nothing is on record for ' + y + '.</div>';
    if (m.none) h += '<div class="note">Not counted by reason before this build.</div>';
    else {
      h += '<div class="stats">' + [['Came', m.inn], ['Left', m.out]].map((x) => '<div class="stat"><span class="lbl">' + x[0] + '</span><span class="big">' + ST.num(x[1]) + '</span></div>').join('') + '</div>';
      if (m.now) h += '<p class="hint">So far this year.</p>';
      if (m.part) h += '<div class="note">Not counted by reason before this build. These are the ones still on record.</div>';
      ['mi', 'mo'].forEach((f) => W().movesList(y, f).forEach((g) => {
        h += shead(esc(g.head) + ' (' + g.n + ')') + '<div class="list boxed">' + g.evs.map((e) => { const p = ST.P(e.w[0]); return LOOK.row({ act: 'event', arg: e.i, face: LOOK.face(p, 40, { ring: false }), title: esc(ST.full(p)), sub: esc(ST.text(e, UI.PLAIN || ST.PLAIN)), cls: 'whole' }); }).join('')
          + (g.more ? '<p class="hint">' + (g.evs.length ? 'And ' + g.more + ' more.' : g.more === 1 ? 'One, long forgotten by the paper.' : g.more + ', long forgotten by the paper.') + '</p>' : '') + '</div>';
      }));
      if (!m.inn && !m.out) h += '<div class="note">Nobody came and nobody left' + (m.now ? ' yet' : '') + '.</div>';
    }
    const nb = [y - 1, y + 1].filter((q) => W().movesOf(q));
    return h + (nb.length ? '<div class="btns">' + nb.map((q) => '<button type="button" class="btn" data-act="moves" data-arg="' + q + '">' + q + '</button>').join('') + '</div>' : '');
  };

  Object.defineProperty(UI, 'guide', {
    configurable: true, enumerable: true, set: (f) => { guide0 = f; },
    get: () => (guide0 ? (A) => { const h = guide0(A); if (A.V.arg != null && !isNaN(+A.V.arg)) return h; const i = h.indexOf('<div class="list">'); return i < 0 ? h : h.slice(0, i) + carryOn(A) + h.slice(i); } : undefined)
  });
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
