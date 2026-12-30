// Small Town: the pages for what isn't a person (S13: an animal). Display only: never rolls the dice, never writes the town.
(function (ST) {
  'use strict';
  const P = ST.P, UI = ST.UI, W = ST.W, esc = UI.esc;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
  // An animal's face, the size of a person's.
  const aface = ST.UI.animalFace = (a, size) => '<span class="face noring' + (a.d || (a.hh < -1 && !a.sh) ? ' gone' : '') + '" style="--sz:' + size + 'px;--mood:transparent">' + ST.Faces.animal(a, size) + '</span>';
  const ageW = (a) => { const n = ST.animalAge(a); return n < 1 ? 'A ' + ST.animalKind(a) : n + (n === 1 ? ' year old' : ' years old'); };
  // A row: the face, the name, "9, yellow lab mix", and one thing about it now.
  // line: that instead ("Waiting at the window for Ann", on Today).
  const arow = (a, sub, line) => ST.LOOK.row({ act: 'animal', arg: a.i, face: aface(a, 40), title: esc(a.n || 'A stray'), sub: esc(line ? line : (ST.animalAge(a) < 1 ? cap(ST.animalKind(a)) : ST.animalAge(a)) + ', ' + ST.breedW(a) + (sub ? ' · ' + sub : '')) });
  UI.animalRow = arow;
  // The mill in full (S22-A, D71): the board at the gate, who it sells to, and its three lines.
  UI.millCard = (A) => {
    const m = W.mill(A.now()); if (!m) return ''; let h = '';
    if (m.days != null) h += ST.LOOK.label('The safety board') + '<div class="card board"><div class="boardn"><b>' + ST.commaN(m.days) + '</b><span>' + (m.days === 1 ? 'day' : 'days') + ' without a lost-time accident</span></div>' + kv('The longest ever', ST.commaN(m.rec) + (m.rec === 1 ? ' day' : ' days')) + (m.ev ? btn('event', m.ev.i, 'strainwhy', esc('The last one: ' + ST.text(m.ev))) : '') + '</div>';
    h += ST.LOOK.label('Who it sells to') + '<div class="card board">' + m.cu.map((c) => kv((c.ev > 0 ? btn('event', c.ev, 'nm', esc(c.n)) : esc(c.n)) + '<br><span class="muted">' + esc(c.t + '. ' + c.u + '.') + '</span>', c.r)).join('') + (m.cu.length ? '' : '<div class="ctext">Nobody big. Small jobs keep it going.</div>') + (m.lost ? btn('event', m.lost.i, 'strainwhy', esc('Lost in ' + ST.year(m.lost.d) + ': ' + ST.custName(m.lost.x.ci))) : '') + '</div>';
    return h + ST.LOOK.label('The three lines') + '<div class="card board">' + m.lines.map((l) => kv(esc(l.t) + '<br><span class="muted">' + esc(l.sub) + '</span>', l.r)).join('') + '</div>';
  };
  // A lost dog on Today, counting the days, and where it is: for you alone (S18-B, D53).
  UI.lostDogs = (A) => { const now = A.now(), L = W.lostDogs(now); return L.length ? ST.LOOK.label('Lost', L.length > 1 ? L.length : null) + '<div class="card lostdog"><div class="list">' + L.map((x) => { const r = W.lostLine(x, now); return ST.LOOK.row({ act: 'animal', arg: x.a.i, cls: 'whole', face: aface(x.a, 40), title: esc(r.t), sub: esc(r.sub) }) + '<p class="ctext lostat"><span class="tag sec">Only you know</span><br>' + esc(ST.apro(x.a, 'He') + '’s ' + r.at) + '.</p>'; }).join('') + '</div></div>' : ''; };
  // What a household still owes somebody in town, and what for (S18-B, D50): rows for its Money card.
  UI.owesRows = (h) => (ST.T.D || []).filter((d) => d.hs != null && !d.paid && !d.bad && P(d.b).hh === h.i).map((d) => kv('Owes for ' + btn('place', d.hs, 'nm', esc(ST.plName(ST.T.L[d.hs]))) + '<br><span class="muted">' + ST.cash(d.mo, d.d) + ' a month, on a handshake</span>', ST.cash(d.left, d.d))).join('') + (ST.T.D || []).filter((d) => d.bh === h.i && !d.paid && !d.bad && P(d.a)).map((d) => { const e = ST.T.ei[d.ev], x = e && e.x; return kv('Owes ' + btn('person', d.a, 'nm', esc(P(d.a).fn)), ST.cash(d.amt, d.d) + (x && x.an != null ? ' for ' + esc(ST.billW(x)) : '')); }).join('');
  // The animals of a household (its page).
  UI.animalsCard = (A, h) => { const L = ST.petsOf(h); return L.length ? ST.LOOK.label('Animals', L.length > 1 ? L.length : null) + '<div class="list boxed">' + L.map((a) => arow(a, W.animalNow(a))).join('') + '</div>' : ''; };
  // On a person's Now tab: the animals at home, whose favorite they are said first, and one they still miss.
  UI.petRows = (A, p) => {
    const h = ST.HH(p); if (!h) return ''; const fav = W.favOfPets(p), L = ST.petsOf(h).slice().sort((a, b) => (fav.indexOf(b) >= 0 ? 1 : 0) - (fav.indexOf(a) >= 0 ? 1 : 0)), m = W.missesPet(p); if (!L.length && !m) return '';
    return (L.length ? ST.LOOK.label('Animals at home') + '<div class="list boxed">' + L.slice(0, 4).map((a) => arow(a, fav.indexOf(a) >= 0 ? a.n + '’s favorite person is ' + p.fn : '')).join('') + '</div>' : '')
      + (m ? ST.LOOK.label('An animal ' + ST.pro(p, 'he') + ' lost') + '<div class="list boxed">' + ST.LOOK.row({ act: m.i >= 0 ? 'animal' : 'hh', arg: m.i >= 0 ? m.i : h.i, icon: 'heart', title: esc(m.t), sub: esc(m.sub) }) + '</div>' : '');
  };

  // On the diner's page: the cats nobody owns, out back (S13-C, D49).
  // Who is out with a dog at a place this hour, on the park's card and its page (S13-C, D46).
  UI.dogsOut = (now, snap, l, max, more) => { const L = W.walkers(now, snap).filter((x) => x.pl === l.i); return L.length ? ST.LOOK.label('Out with the dog', L.length) + '<div class="list boxed">' + L.slice(0, max).map((x) => ST.LOOK.row({ act: 'animal', arg: x.a.i, face: aface(x.a, 40), title: esc(x.a.n), sub: esc('With ' + ST.full(x.p) + ' · ' + ST.breedW(x.a)) })).join('') + '</div>' + (more && L.length > max ? btn('place2', l.i, 'chip', 'and ' + (L.length - max) + ' more') : '') : ''; };
  UI.catsOut = (A, l) => { const L = W.catsOut(l); if (!L.length) return ''; const n = UI.lim(A, 4); return ST.LOOK.label('Cats out back', L.length) + '<div class="list boxed">' + L.slice(0, n).map((a) => { const x = W.catRow(a); return ST.LOOK.row({ act: 'animal', arg: a.i, face: aface(a, 40), title: esc(a.n || x.t), sub: esc(x.sub) }); }).join('') + '</div><p class="hint">The cook leaves the scraps out. Nobody calls the cats by a name.</p>' + UI.moreBtn(A, L.length, 4, 'cats'); };

  // ---------- the town's animals (S18-C, D56) ----------
  // The town dog and who calls him what, on the Town tab.
  UI.townDog = (A) => {
    W.use(A); const x = W.townDog(A.now()); if (!x) return ''; const He = ST.apro(x.a || x.e.x, 'He');
    return ST.LOOK.label(x.past ? 'The town dog, once' : 'The town dog') + '<div class="card townd">' + (x.a ? btn('animal', x.a.i, 'nm ctitle', esc(x.title)) : '<div class="ctitle">' + esc(x.title) + '</div>') + '<p class="ctext">' + esc(x.past ? x.past + '. Nobody ever agreed on the name.' : He + ' has no home and no owner, and has never missed a meal.') + '</p>' + x.names.map((r) => kv(esc(r.n), r.p ? 'says ' + btn('person', r.p.id, 'nm', esc(ST.full(r.p))) : 'nobody remembers who')).join('') + '</div>';
  };
  // The officer, on the hall's page: what the children think, and for you alone the ones he never reported.
  UI.officerCard = (A) => {
    W.use(A); const p = ST.dogOfficer(); if (!p) return ''; const T = ST.T, kids = T.live.map(P).filter((q) => { const y = ST.age(q, T.day); return y >= 6 && y < 14; }), n = kids.filter((q) => ST.aff(q, p) < 0).length, kb = W.keptBack(p), of = ST.LOOK;
    return of.label(cap(ST.acoW(T.day))) + '<div class="list boxed">' + of.row({ act: 'person', arg: p.id, face: of.face(p, 40, { ring: false }), title: esc(ST.full(p)), sub: esc(n > 2 ? 'The kids can’t stand ' + ST.pro(p, 'him') + '. ' + cap(ST.W.numw(n).toLowerCase()) + ' of them, at least' : 'Strays, barking and bites. The kids keep an eye on the truck') }) + '</div>'
      + (kb.length ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc('When nobody comes for the old ones, ' + p.fn + ' takes them home and never tells the hall: ' + ST.list(kb.map((a) => a.n)) + '.') + '</p></div>' : '');
  };
  // The bites behind a leash law, on the council's page and the vote's.
  UI.bitesCard = (A) => { const L = W.bites(A.now(), 5); return L.length ? ST.LOOK.label('Bites on record') + '<div class="card">' + L.map((x) => btn('event', x.e.i, 'kv', '<span>' + esc(x.t) + '</span><b>' + esc(x.sub) + '</b>')).join('') + '</div>' : ''; };
  // Every animal in town: how many, the shelter, the ones on their own, the oldest.
  UI.animals = (A) => {
    W.use(A); const T = ST.T, c = W.animalCount(), LOOK = ST.LOOK, pn = ST.penned(T), st = T.A.filter((a) => !a.d && a.hh === -1 && a.col < 0 && a.i !== T.tdog), old = T.A.filter((a) => !a.d && a.hh >= 0 && a.k !== 'horse').sort((a, b) => a.b - b.b || a.i - b.i).slice(0, 5);
    return LOOK.topbar({ back: true, eye: 'Town at a glance', title: 'Animals' }) + '<div class="card">' + kv('Dogs', c.dog) + kv('Cats', c.cat) + (c.horse ? kv('Horses', c.horse) : '') + kv('Homes with at least one', c.homes + ' of ' + c.of) + kv('On their own', c.stray) + '</div>' + UI.townDog(A)
      + LOOK.label('At the shelter in Milford', pn.length || null) + (pn.length ? '<div class="list boxed">' + pn.slice().sort((a, b) => a.sh[0] - b.sh[0]).map((a) => arow(a, '', W.animalNow(a).replace(/^At the shelter in Milford, /, '').replace(/^./, (x) => x.toUpperCase()))).join('') + '</div>' : '<div class="note">Every pen is empty right now.</div>') + '<p class="hint">Strays, some of them from out in the county, animals nobody could take, and pups nobody wanted. People drive over on Saturdays.</p>'
      + (st.length ? LOOK.label('Strays', st.length) + '<div class="list boxed">' + st.map((a) => arow(a, '', W.animalNow(a))).join('') + '</div>' : '') + UI.officerCard(A) + (old.length ? LOOK.label('The oldest') + '<div class="list boxed">' + old.map((a) => arow(a)).join('') + '</div>' : '');
  };

  // ---------- a house made of parts, and a fire minute by minute (S15-A, D81, D95) ----------
  UI.houseCard = (A, l) => {
    const h = l.k === 'home' ? W.houseParts(l) : null; if (!h) return '';
    return ST.LOOK.label('The house') + '<div class="card"><div class="ctext">' + esc(h.t) + '</div>' + h.rows.map((r) => kv(esc(r[0]) + (r[4] ? '<br><span class="muted">' + (r[4].on ? 'On the list at ' + btn('place', r[4].on.i, 'nm', esc(ST.plName(r[4].on))) : (r[4].bad ? 'A rough job by ' : 'By ') + (r[4].id >= 0 ? btn('person', r[4].id, 'nm', esc(ST.full(P(r[4].id)))) : esc(r[4].t || 'somebody'))) + '</span>' : ''), r[2] ? (r[3] > 0 ? btn('event', r[3], 'nm', esc(r[1])) : '<span class="tag role" style="margin-left:0">' + esc(r[1]) + '</span>') : esc(r[1]))).join('') + '<p class="hint" style="padding:0">Counted from the last time each one was new.</p></div>';
  };
  // ---------- what the street sees, and inside (S15-C, D83, D84) ----------
  UI.streetCard = (A, l) => {
    if (l.k !== 'home' || !l.pt) return ''; const s = W.street(l, A.now().day), m = W.mower(l);
    return (s.length || m ? ST.LOOK.label('From the street') + '<div class="card">' + s.map((x) => '<div class="krow">' + (x.v ? btn('vehicle', x.v, 'nm', esc(x.t)) : x.ev > 0 ? btn('event', x.ev, 'nm', esc(x.t)) : x.id >= 0 ? btn('person', x.id, 'nm', esc(x.t)) : esc(x.t)) + '</div>').join('') + (m ? '<div class="krow">The grass is cut. ' + btn('person', m.p.id, 'nm', esc(m.t)) + '</div>' : '') + '</div>' : '')
      + (l.hh.length ? btn('inside', l.i, 'wide', ST.LOOK.icon('home', 'sm') + 'Step inside') : '');
  };
  // Room by room (a page of its own): what is in it, and since when. The room of a child who died comes plainly, last.
  UI.inside = (A) => {
    W.use(A); const T = ST.T, l = T.L[+A.V.arg], LOOK = ST.LOOK, x = l ? W.inside(l) : null;
    if (!x) return LOOK.topbar({ back: true, eye: l ? esc(ST.plName(l)) : '', title: 'Inside' }) + '<div class="note">' + (l && l.k === 'home' ? 'Nobody lives here. The rooms are empty, and it smells like dust and old paint.' : 'There’s no house here anymore.') + '</div>';
    const R = x.rooms.filter((r) => r.k !== 'kept').concat(x.rooms.filter((r) => r.k === 'kept')), ic = (r) => (r.ids.length ? '<span class="faces">' + r.ids.slice(0, 4).map((i) => btn('person', i, 'nm', LOOK.face(P(i), 28, { ring: false }), ST.full(P(i)))).join('') + '</span>' : '');
    let o = LOOK.topbar({ back: true, eye: esc(l.st) + ' · built in ' + l.yb, title: 'Inside the ' + ST.hhName(x.h) + ' house', small: true });
    o += R.map((r) => '<div class="card room' + (r.hush ? ' kept' : '') + '"><div class="roomh"><div><div class="ctitle">' + esc(r.name) + '</div>' + (r.when ? '<div class="sub faint">' + esc(r.when) + '</div>' : '') + '</div>' + ic(r) + '</div>'
      + r.rows.map((q) => '<div class="krow">' + (q.ph > 0 ? btn('photo', q.ph, 'nm', esc(q.t)) : q.ev > 0 ? btn('event', q.ev, 'nm', esc(q.t)) : q.an >= 0 ? btn('animal', q.an, 'nm', esc(q.t)) : esc(q.t)) + '</div>').join('') + '</div>').join('');
    return o + '<p class="hint">What’s in each room comes from what really happened to them. Looking changes nothing.</p>' + btn('hh', x.h.i, 'wide', LOOK.icon('home', 'sm') + 'The ' + esc(ST.hhName(x.h)) + ' household');
  };
  // The garden behind a house (S21-B, D94), and how the woods are doing, on the Town tab (D58).
  UI.gardenCard = (A, l) => {
    const g = ST.gardenOf && (l.k === 'home' || l.k === 'farm') ? W.garden(l) : null; if (!g) return '';
    return ST.LOOK.label(g.p ? 'The garden' : 'In the yard') + '<div class="card gardencard">' + (g.p ? '<div class="ctext">' + esc(g.t).replace('kept by ' + esc(g.p.fn), 'kept by ' + btn('person', g.p.id, 'nm', esc(g.p.fn))) + '</div>' : '') + g.rows.map((t, i) => '<div class="krow">' + (g.ev && !i ? btn('event', g.ev, 'nm', esc(t)) : esc(t)) + '</div>').join('')
      + (g.asp ? '<div class="krow">' + btn('person', g.asp.p.id, 'nm', esc(g.asp.t)) + '</div>' : '') + '</div>';
  };
  UI.woods = (A) => {
    W.use(A); const o = W.woods(); if (!o) return ''; const b = o.buck, k2 = (k, v, s) => kv(esc(k) + (s ? '<br><span class="muted">' + esc(s) + '</span>' : ''), esc(v));
    return ST.LOOK.label('Out in the woods') + '<div class="card woodscard">' + k2('Deer', 'about ' + ST.num(Math.round(o.deer / 10) * 10), cap(o.dw)) + k2('Coyotes', o.coy ? (o.coy === 1 ? 'one' : 'about ' + W.numw(o.coy).toLowerCase()) : 'none') + k2('Fish in the creek', o.fish, o.fsub)
      + (o.sts.length ? k2('Raccoons', 'in the trash', 'On ' + ST.list(o.sts)) : '')
      + (b ? '<div class="krow"><b>' + esc(b.n) + '</b></div><p class="ctext">' + (b.ev ? btn('event', b.ev, 'nm', esc(b.t)) : esc(b.t)) + '</p>' + b.said.map((s) => '<div class="krow">“' + esc(s.t) + '” ' + btn('person', s.p.id, 'nm', esc(ST.full(s.p))) + '</div>').join('') : '') + '</div>';
  };
  const CARC = ['#C7514C', '#5B8FD0', '#E6E3D8', '#5E9A63', '#3A3F3D', '#C2A878', '#93999A']; // (one for each of D.COLORS)
  // The same signs drawn on the Map, small, on the edges of the block so no name is covered.
  UI.yardProps = (l, now) => {
    const S = ST.street(l, now.day), x = l.x, y = l.y, w = l.w, b = l.y + l.h; let g = '';
    S.forEach((s) => {
      if (s.k === 'grass') for (let i = 0; i < Math.floor(w / 8); i++) g += '<path d="M' + (x + 4 + i * 8) + ' ' + (b + 3) + 'l-1.5 -5M' + (x + 5 + i * 8) + ' ' + (b + 3) + 'v-6M' + (x + 6 + i * 8) + ' ' + (b + 3) + 'l1.6 -5" stroke="#6FBF73" stroke-width="1.1" fill="none"/>';
      else if (s.k === 'lights') for (let i = 0; i < 6; i++) g += '<circle cx="' + (x + 7 + i * (w - 14) / 5) + '" cy="' + (y + (i % 2 ? 1.6 : 0)) + '" r="1.7" fill="' + ['#E0605E', '#7FB2FF', '#E7C47F', '#6FBF73'][i % 4] + '"/>';
      else if (s.k === 'tarp') g += '<path d="M' + (x + w * 0.42) + ' ' + (y - 3) + 'h' + (w * 0.36).toFixed(1) + 'l3 6h-' + (w * 0.36 + 4).toFixed(1) + 'z" fill="#3E7BD6"/>';
      else if (s.k === 'hoop') g += '<g transform="translate(' + (x + w - 4) + ' ' + (b - 17) + ')"><rect x="0" y="0" width="7" height="5" fill="' + (s.x ? '#7A6A58' : '#F2EBD6') + '"/><path d="M3.5 5v11" stroke="' + (s.x ? '#7A6A58' : '#B9C7BE') + '" stroke-width="1.3"/><path d="M1.2 5.4h4.6" stroke="' + (s.x ? '#8A4B2A' : '#E5813C') + '" stroke-width="1.6"/></g>';
      // (Under the name and over the head count, right of the garden; a little lower beside a shop sign: S20-S21 review.)
      else if (s.k === 'blocks') { const v = ST.vehAt(s.x); g += '<g class="blk" transform="translate(' + (x + 22) + ' ' + (y + (l.side ? 21 : 16)) + ')"><path d="' + (ST.isCar(v) ? 'M0 6V3h3l1.5-3h4L10 3h5v3z' : 'M0 6V2.6h7L8.5 0h3L13 3h2v3z') + '" stroke="rgba(255,255,255,.4)" stroke-width=".5" fill="' + CARC[v ? v.col : 6] + '"/><path d="M2 6v2.4M12.5 6v2.4" stroke="#8C8C84" stroke-width="2.2"/></g>'; }
      else if (s.k === 'ramp') g += '<path d="M' + (x + w * 0.3) + ' ' + (b + 5) + 'h15v-5z" fill="#B9A37C"/>';
      else if (s.k === 'sale') g += '<g transform="translate(' + (x + 6) + ' ' + (b - 9) + ')"><rect width="9" height="6" rx="1" fill="#F2EBD6"/><path d="M4.5 6v6" stroke="#F2EBD6" stroke-width="1.2"/></g>';
    });
    // A garden, from planting to the last of it (S21-B, D94): three rows of green, brown before it comes up. Between the name and the head count, so neither is covered.
    { const c = ST.ymd(now.day), q = c.m > 3 && c.m < 10 ? ST.gardenOf(l, c.y) : null; if (q) for (let i = 0; i < 3; i++) g += '<path class="plot" d="M' + (x + 5) + ' ' + (y + 16.5 + i * 3.2).toFixed(1) + 'h' + (3 + q[1] * 4) + '" stroke="' + (c.m < 5 ? '#7A5B3C' : '#5FA05A') + '" stroke-width="1.7" stroke-dasharray="2 1.2"/>'; }
    return g ? '<g class="yard" aria-hidden="true">' + g + '</g>' : '';
  };
  // Smoke from the chimneys in the cold months, so a house without any is easy to see.
  UI.chimney = (l, now) => { const m = ST.ymd(now.day).m; if ((m < 10 && m > 2) || !l.hh.length || !l.pt || ST.street(l, now.day).some((s) => s.k === 'smoke')) return ''; const x = Math.round(l.x + l.w * 0.5), y = l.y; return '<path class="smoke" aria-hidden="true" d="M' + x + ' ' + (y - 1) + 'q-2.5 -2 0 -4t0 -4" stroke="#B9C7BE" stroke-width="1.4" fill="none" opacity=".45" stroke-linecap="round"/>'; };
  // Who is waiting on the plumbing and heating shop, and when they would get to you (S15-B, D82).
  UI.waitCard = (A, l) => {
    if (l.k !== 'trades' || !l.biz || l.biz.closed) return ''; const now = A.now(), w = W.waiting(l, now.day), n = w.rows.length, wk = Math.ceil((w.day - now.day) / 7), rw = Math.ceil((w.rday - now.day) / 7);
    return ST.LOOK.label('Waiting on them', n || undefined) + '<div class="card"><div class="ctitle">' + (n ? cap(W.numw(n)) + (n === 1 ? ' family is waiting' : ' families are waiting') : 'Nobody is waiting') + '</div>'
      + w.rows.map((x) => kv(btn('place', x.l.i, 'nm', esc('The ' + ST.plural(ST.hhName(x.h)))) + '<br><span class="muted">' + esc(cap(ST.D.PARTS[x.i][0])) + '</span>', 'since ' + esc(ST.dateStr(x.d).replace(/, \d{4}$/, '')))).join('')
      + (w.by ? '<p class="ctext">Somebody who calls today gets ' + esc(w.by.fn) + ' ' + (wk <= 1 ? 'on Tuesday' : wk === 2 ? 'a week from Tuesday' : 'in about ' + W.numw(wk).toLowerCase() + ' weeks') + '.' + (w.on || w.rf ? ' A new roof would start in ' + (rw <= 1 ? 'a week' : 'about ' + W.numw(rw).toLowerCase() + ' weeks') + ': ' + (w.on ? 'they are up on one now' + (w.rf ? ', with ' + W.numw(w.rf).toLowerCase() + ' more waiting' : '') : W.numw(w.rf).toLowerCase() + (w.rf === 1 ? ' is' : ' are') + ' ahead of it') + '.' : '') + '</p>' : '<p class="ctext">Nobody there is up to a job right now.</p>') + kv('Jobs in town this last year', ST.num(w.jobs))
      + '<p class="hint" style="padding:0">Family goes first, then people from the same church, people with the money ready, and anybody they like. No heat or no water moves a house up. A roof takes a week or two, one at a time, and paint and porches wait for April.</p></div>';
  };
  // After hail or a hard wind: the roofs, the trucks, the adjuster (S15-B, D96).
  UI.hailCard = (A, e) => {
    const x = W.hailCard(e); if (!x) return '';
    return ST.LOOK.label('After the storm') + '<div class="card">' + kv('Roofs leaking', ST.num(x.roofs)) + (x.tr ? kv('Trucks dented', ST.num(x.tr)) : '') + kv('Insurance', x.ins ? ST.cash(x.paid, e.d) + ' on ' + ST.num(x.ins) + (x.ins === 1 ? ' house' : ' houses') : x.soon ? 'Due this week' : 'Nothing paid. No policy covered it') + kv('Still leaking now', x.left ? ST.num(x.left) + (x.left === 1 ? ' house' : ' houses') : 'None')
      + (x.ins ? '<p class="ctext">' + esc(x.who) + ', the insurance adjuster, drove over from the county seat and looked at every roof.</p>' : '') + '</div>';
  };
  UI.fireCard = (A, e) => {
    const f = W.fireCard(e); if (!f) return '';
    return ST.LOOK.label('The volunteer fire department') + '<div class="card"><div class="ctext">' + esc(f.line) + '</div>' + (f.dmg ? kv('Damage', ST.cash(f.dmg, e.d)) : '') + (f.saved.length ? '<div class="krow">Carried out: ' + esc(ST.list(f.saved)) + '.</div>' : '') + '</div>';
  };

  // ---------- one animal (S13-B, D44) ----------
  // Now: this hour, a day with it, what it is like and who it lives with. Life: its people, its body, its tricks, its homes
  // and the whole of it written out. Family: its mother, its litter and its young.
  const TABS = { now: 1, life: 1, fam: 1 };
  UI.animal = (A) => {
    W.use(A); const T = ST.T, V = A.V, LOOK = ST.LOOK, a = ST.animal(+V.arg), now = A.now();
    if (!a) return LOOK.topbar({ back: true, eye: 'Animals', title: 'Forgotten' }) + '<div class="note">It was a long time ago. Nobody keeps a page for this one anymore.</div>';
    const gone = !!a.d || (a.hh < -1 && !a.sh), tab = TABS[V.tab] ? V.tab : 'now', fol = (T.fa || []).indexOf(a.i) >= 0, nw = W.animalNow(a), him = ST.apro(a, 'him');
    let o = LOOK.topbar({ back: true, eye: (a.d ? ST.year(a.b) + ' to ' + ST.year(a.d) : ageW(a)) + ' · ' + cap(ST.breedW(a)), title: a.n || 'A stray', small: (a.n || '').length > 12 });
    o += '<div class="ph">' + aface(a, 104) + (nw ? '<div class="sub">' + esc(nw) + '.</div>' : '') + (a.n ? '<div class="sub faint">' + esc(cap(ST.petFrom(a) || 'nobody remembers how ' + ST.apro(a, 'he') + ' came')) + '</div>' : '')
      + (gone && !fol ? '' : '<div class="acts">' + btn('fanimal', a.i, 'btn ' + (fol ? 'following' : 'primary'), LOOK.icon('heart', fol ? 'sm heart-fill' : 'sm') + '<span>' + (fol ? 'Following' : 'Follow') + '</span>', (fol ? 'Stop following ' : 'Follow ') + (a.n || 'this stray')) + '</div>') + '</div>';
    o += LOOK.seg('tab', [['now', gone ? 'About' : 'Now'], ['life', 'Life'], ['fam', 'Family']], tab);
    return o + (tab === 'life' ? lifeTab(A, a, gone) : tab === 'fam' ? famTab(a) : nowTab(A, a, now, gone, him));
  };
  // One stretch of its day: the hour, the words, the place to tap when it is out.
  const dayRow = (a, b, d, now) => {
    const T = ST.T, cur = d.day === now.day && now.hour >= b.from && now.hour < b.to, out = b.pl >= 0 && b.pl !== d.home, l = out ? T.L[b.pl] : null;
    return '<div class="drow' + (cur ? ' cur' : '') + '"><span class="t">' + ST.clock(b.from) + '</span><span class="w">' + esc(cap(W.anWords(a, b))) + (l ? (b.k === 'ride' ? ' outside ' : ' at ') + btn('place', l.i, 'nm', esc(ST.plName(l, d.day))) : '') + '</span></div>';
  };
  const nowTab = (A, a, now, gone, him) => {
    const T = ST.T, LOOK = ST.LOOK, label = LOOK.label, h = a.hh >= 0 ? T.H[a.hh] : null, He = ST.apro(a, 'He'), he = ST.apro(a, 'he'), V = A.V; let o = '';
    if (!gone && ST.Z && ST.Z.aday) {
      const cur = ST.Z.aday(T, a, now.day); if (!cur.none) o += '<div class="card rightnow"><div class="eyebrow live-line"><span class="dot live"></span>Right now</div><p class="ctext ink">' + esc(W.animalAt(a, now)) + '.</p></div>';
      // A day with it: today or one of the last six, the same hours as its people's own days.
      const pick = W.dayPick({ b: a.b, arr: a.hx.length ? a.hx[0][1] : a.b }, now.day), off = V.adday && V.adday[0] === a.i ? V.adday[1] : 0, sel = pick.find((x) => x[0] === off) || pick[0];
      if (sel) { const d = ST.Z.aday(T, a, sel[2]); if (d.blocks.length) o += label('A day with ' + esc(a.n || him)) + (pick.length > 1 ? LOOK.chips(pick.map((x) => [a.i + ':' + x[0], x[1]]), a.i + ':' + sel[0], 'adpick', 'slide scrollx fade-r') : '') + '<div class="card dstrip">' + d.blocks.filter((b) => b.to > 6).map((b) => dayRow(a, b.from < 6 ? Object.assign({}, b, { from: 6 }) : b, d, now)).join('') + '</div>'; }
    }
    // The walk and who is on it, and what only you know: a second home, somebody it keeps away from (S13-C, D46, D47, D49).
    const wk = gone ? null : W.walkLine(a, now), walker = (p, t, sub) => LOOK.row({ act: 'person', arg: p.id, face: LOOK.face(p, 40, { ring: false }), title: esc(t), sub: esc(sub) });
    if (wk) o += label('The walk') + '<div class="list boxed">' + (wk.p ? walker(wk.p, wk.t, wk.no || (wk.met.length ? '' : 'Nobody else is out then')) : '') + wk.met.slice(0, 5).map((m) => arow(m.a, '', 'Out then too, with ' + ST.full(m.p) + (m.k & 2 ? '. The dogs don’t get on' : m.k & 4 ? '. The dogs are old friends' : ''))).join('') + wk.more.map((x) => walker(x.p, (wk.p && !wk.no ? 'Out again' : 'Out') + ' today at ' + ST.clock(x.h) + ' with ' + x.p.fn, '')).join('') + '</div>';
    W.animalSecrets(a).forEach((t) => { o += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(t) + '</p></div>'; });
    const hb = W.habit(a), body = gone ? [] : W.animalBody(a), bad = body.filter((x) => /failing$/.test(x[0]));
    o += label('What ' + he + (gone ? ' was' : '’s') + ' like') + '<div class="card">' + kv('Temper', esc(cap(W.temper(a)))) + (a.k === 'cat' && a.hh >= 0 && !gone ? kv('Days', a.in ? 'Kept indoors' : 'Comes and goes') : '') + (gone || a.hh < 0 ? '' : kv('Sleeps', esc(W.sleeps(a))) + (a.k !== 'horse' && T.day - a.b > 150 ? kv(a.sx === 'f' ? 'Can have ' + ST.PUPS(a.k, 2) : 'Can be a father', a.fixd ? 'No, ' + he + '’s been fixed' : 'Yes') : '')) + (hb ? kv('Never stopped', esc(cap(hb))) : '') + bad.map((x) => kv(esc(x[0]), esc(x[1]))).join('') + '</div>';
    { const j = gone ? null : W.dogJob(a); if (j) o += label('Work') + '<div class="card">' + (j.t ? '<p class="ctext">' + esc(j.t) + '</p>' : '') + j.rows.map((x) => kv(esc(x[0]), esc(x[1]))).join('') + '</div>'; } // (S21-C, D57)
    const f = ST.P(ST.favOf(a)); if (f && ST.bondOf(a, f.id) > 5) o += label(gone ? He + ' loved best' : 'The favorite') + '<div class="list boxed">' + ST.LOOK.row({ act: 'person', arg: f.id, face: LOOK.face(f, 40, { ring: false }), title: esc(ST.full(f)), sub: esc(gone ? 'Nobody else came close' : W.bondWord(ST.bondOf(a, f.id)) + (a.pn ? '. ' + He + ' still waits' : '')) }) + '</div>';
    if (h && !gone) o += label('Home') + '<div class="list boxed">' + LOOK.row({ act: 'hh', arg: h.i, icon: 'home', title: 'Lives with the ' + esc(ST.hhName(h)) + ' household', sub: h.pl >= 0 ? esc(cap(ST.plName(T.L[h.pl]))) + ' on ' + esc(T.L[h.pl].st) : '' }) + '</div>';
    return o + '<p class="hint">' + (gone || a.sh ? '' : a.hh === -1 ? 'Nobody keeps track of this one. The day is a good guess. ' : 'The day is worked out from where ' + ST.apro(a, 'his') + ' people really were. ') + 'Looking never changes the town.</p>';
  };
  const lifeTab = (A, a, gone) => {
    const T = ST.T, LOOK = ST.LOOK, label = LOOK.label, He = ST.apro(a, 'He'), he = ST.apro(a, 'he'); let o = '';
    // The whole of it, written out.
    const lf = ST.Z && ST.Z.animalLife ? ST.Z.animalLife(T, a) : null; if (lf && lf.lines.length) o += label(gone ? 'A whole life' : 'The story so far') + '<div class="card"><p class="digest">' + esc(lf.lines.map((x) => x.t).join(' ')) + '</p></div>';
    // The people it loves, the most first (D45). The dead and the gone keep only the one.
    const bo = a.bo.filter((b) => P(b[0]) && b[1] > 5).slice().sort((x, y) => y[1] - x[1]), fav = ST.favOf(a);
    if (bo.length) o += label(gone ? He + ' loved best' : 'Who ' + he + ' loves') + '<div class="list boxed">' + bo.slice(0, gone ? 1 : 4).map((b) => { const p = P(b[0]); return LOOK.row({ act: 'person', arg: p.id, face: LOOK.face(p, 40, { ring: false }), title: esc(ST.full(p)), sub: esc((b[0] === fav && !gone ? 'The favorite. ' : '') + (gone ? 'Nobody else came close' : W.bondWord(b[1]))) + (b[0] === fav && a.pn && !gone ? '. ' + He + ' still waits' : '') }); }).join('') + '</div>';
    // What it learned, and who had the patience (D48).
    const tr = W.tricks(a), hb = W.habit(a);
    if (a.k === 'dog') o += label(gone ? 'What ' + he + ' knew' : 'What ' + he + ' knows') + '<div class="card">' + kv(gone ? 'Knew' : 'Knows', tr.length ? esc(ST.list(tr)) : 'Nothing anybody taught ' + ST.apro(a, 'him')) + kv('Never stopped', esc(cap(hb))) + '</div>';
    if (!gone) o += label('In the body') + '<div class="card">' + W.animalBody(a).map((x) => kv(esc(x[0]), esc(x[1]))).join('') + '</div>';
    const hu = W.hunted(a, A.now()); if (hu != null) o += label('Out hunting') + '<div class="card">' + kv('This year', hu < 1 ? 'Nothing yet' : 'About ' + hu + (hu === 1 ? ' bird or mouse' : ' birds and mice')) + '</div>';
    // Its homes, first to last.
    const hx = a.hx; if (hx.length > 1) o += label('Homes') + '<div class="card">' + hx.map((x, i) => { const q = x[0] >= 0 ? T.H[x[0]] : null, m = q && !q.gone && q.m.length ? 'The ' + ST.hhName(q) + ' household' : q ? (T.P.find((p) => p.hh === q.i) ? 'The ' + ST.hhName(q) + ' household' : 'A family that isn’t here anymore') : x[0] === -3 ? 'The shelter in Milford' : x[0] === -2 ? 'A family in Milford' : 'On ' + ST.apro(a, 'his') + ' own'; const wy = i ? W.anWhy(a, x) : ''; return kv('Since ' + ST.year(x[1]) + (wy ? '<br><span class="muted">' + esc('When ' + wy) + '</span>' : ''), esc(x[2] >= 0 && P(x[2]) ? 'Moved with ' + P(x[2]).fn + (/^The /.test(m) ? ' to ' + m.replace('The', 'the') : '') : i === 0 && q && /anymore$/.test(m) && P(a.by) ? 'With ' + ST.full(P(a.by)) : m)); }).join('') + '</div>';
    // What is on record about it, the newest first.
    const evs = T.E.filter((e) => e.x && e.x.an === a.i && ST.visible(e, A.now())).slice(-12).reverse();
    if (evs.length) o += label('On record') + '<div class="list">' + evs.map((e) => UI.erow(e, A.now(), true)).join('') + '</div>';
    return o;
  };
  // A small tree: mother and father over it and its litter, its own young below. As far as anyone knows.
  const famTab = (a) => {
    const T = ST.T, get = (i) => (i >= 0 ? ST.animal(i) : null), ma = get(a.ma), pa = get(a.pa), He = ST.apro(a, 'He'), sib = ma ? T.A.filter((x) => x !== a && x.ma === a.ma).slice(0, 8) : [], kids = T.A.filter((x) => x.ma === a.i || x.pa === a.i).slice(0, 12);
    const near = (x) => Math.abs(x.b - a.b) < 60, node = (x, w) => btn('animal', x.i, 'annode' + (x.d || x.hh < -1 ? ' gone' : ''), aface(x, 40) + '<b>' + esc(x.n || 'A stray') + '</b><small>' + esc(w) + '</small>', (x.n || 'A stray') + ', ' + w);
    const me = '<span class="annode me">' + aface(a, 40) + '<b>' + esc(a.n || 'A stray') + '</b><small>' + (a.d ? ST.year(a.b) + ' to ' + ST.year(a.d) : 'born ' + ST.year(a.b)) + '</small></span>', bar = '<div class="genline" aria-hidden="true"></div>';
    // Her litters: how many, whose, and where each one went (S18-A, D52, D54).
    const lit = W.litters(a).map((r) => '<div class="card"><div class="ctitle">' + esc(r.t) + '</div>' + r.rows.map((t) => '<div class="krow">' + esc(t) + '</div>').join('') + '</div>' + (r.kids.length ? '<div class="list boxed">' + r.kids.map((x) => arow(x, x.d ? 'died in ' + ST.year(x.d) : x.hh >= 0 ? 'with the ' + ST.hhName(T.H[x.hh]) + ' household' : W.animalNow(x))).join('') + '</div>' : '') + (r.gone ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(cap(ST.numS(r.gone)) + ' of them ' + (r.gone === 1 ? 'was' : 'were') + ' never seen again.') + '</p></div>' : '')).join(''), lits = lit ? ST.LOOK.label(a.lt.length > 1 ? 'Litters' : 'The litter') + lit : '';
    if (!ma && !pa && !kids.length && lits) return lits;
    if (!ma && !pa && !kids.length) return '<div class="note">' + (a.w === 'litter' && a.f ? 'From the ' + esc(a.f) + ' litter. Nobody wrote down more than that.' : 'Nobody knows who ' + ST.apro(a, 'his') + ' mother was. ' + He + (a.d || a.hh < -1 ? ' had' : ' has') + ' no young in town.') + '</div>';
    return '<div class="card antree">' + (ma || pa ? '<div class="anrow">' + (ma ? node(ma, 'mother') : '') + (pa ? node(pa, 'father') : '') + '</div>' + bar : '')
      + '<div class="anrow">' + me + sib.map((x) => node(x, (near(x) ? '' : 'half ') + (x.sx === 'm' ? 'brother' : 'sister'))).join('') + '</div>' + (kids.length ? bar + '<div class="anrow">' + kids.map((x) => node(x, x.sx === 'm' ? 'son' : 'daughter')).join('') + '</div>' : '') + '</div>'
      + (ma ? '' : '<p class="hint">Nobody knows who ' + ST.apro(a, 'his') + ' mother was.</p>') + lits;
  };

  // ---------- a shop's books and hours (S14-A, D60, D67) ----------
  // The books: the last month written up, line by line, and why it went as it did; this year against last; thirty years back.
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  UI.booksCard = (A, l) => {
    const T = ST.T, now = A.now(), y = ST.ymd(now.day).y, b = l.biz, m = ST.Z.booksMonth(l, 0), $ = (n) => ST.cash(Math.round(n), now.day), farm = l.k === 'farm', own = l.own >= 0 ? P(l.own) : null; let o = '';
    if (m) {
      const pl = ST.Z.booksPlain(l), why0 = ST.Z.booksWhy(l, m.ym), why = why0.length || !pl ? why0 : pl.why, left = m.i - m.o, gone = Math.min(Math.max(0, m.up), ST.Z.missing(l, m.ym)), pct = pl ? Math.round(Math.abs(pl.r - 1) * 100) : 0;
      o += '<div class="card"><div class="ctitle">' + MONTHS[m.ym % 12] + (Math.floor(m.ym / 12) !== y ? ' ' + Math.floor(m.ym / 12) : '') + '</div>' + kv('Money in', $(m.i)) + (m.r ? kv('Of that, paid off the book', $(m.r)) : '') + (pl ? kv(pl.was.ym < 0 ? 'Against a month last year' : 'Against ' + MONTHS[pl.was.ym % 12], pct < 2 ? 'About the same' : (pl.r > 1 ? 'Up ' : 'Down ') + pct + '%') : '') + (m.full
        ? kv(farm ? 'Seed and feed' : 'Goods', $(m.g)) + kv('Wages', m.w ? $(m.w) : 'Nobody on the payroll') + kv('Power and heat', $(m.p)) + (m.l ? kv(farm ? 'Paid on the land and loans' : 'Paid on loans', $(m.l)) : '') + (m.up - gone > 0 ? kv('Upkeep, insurance and taxes', $(m.up - gone)) : '') + (gone ? kv('Gone missing', $(gone)) : '') + (m.c ? kv('Let out on the book', $(m.c)) : '')
          + (own ? kv(esc(own.fn) + ' took home', m.t ? $(m.t) : 'Nothing') : '')
        : kv('Money out', $(m.o))) + kv(left < 0 ? 'Out of the bank account' : 'Left in the bank account', $(Math.abs(left))) + (m.d ? kv('Still owed', $(m.d)) : '')
        + (why.length ? why.map((x) => (!x.e ? kv(x.bad ? 'What hurt' : /^Much /.test(x.t) ? 'Why' : 'What helped', esc(x.t)) : btn('event', x.e.i, 'kv', '<span>' + (x.bad ? 'What hurt' : 'What helped') + '</span><b>' + esc(x.t) + '</b>', x.t))).join('') : '') + '</div>';
    }
    const r = ST.dbYear(l, y), r0 = ST.dbYear(l, y - 1), vis = (r && r.v > 0) || (r0 && r0.v > 0);
    if (r || r0) o += '<div class="card"><div class="ctitle">This year</div>' + (r && (r.i > 0 || r.o > 0) ? kv('Money in', $(r.i)) + kv('Money out', $(r.o)) : '<p class="hint" style="padding:0">No money in its books yet this year.</p>') + (vis ? kv('Regular visits', ST.num(r ? r.v : 0)) : '')
      + (r0 ? '<p class="hint" style="padding:0">Last year: ' + ST.cash(r0.i, ST.dnum(y - 1, 6, 1)) + ' in, ' + ST.cash(r0.o, ST.dnum(y - 1, 6, 1)) + ' out' + (vis ? ', ' + ST.num(r0.v) + ' regular visits' : '') + '.</p>' : '') + (vis ? '<p class="hint" style="padding:0">Regular visits count the people who usually come by, week by week.</p>' : '') + '</div>';
    const tr = W.booksTrend(l, y);
    if (tr.length > 1) o += '<div class="card"><div class="ctitle">Over the years</div>' + tr.map((x) => kv(x.t, x.v)).join('') + '<p class="hint" style="padding:0">Sales a year' + (tr.some((x) => x.t2) ? ', and what the owner took home once the books kept count of it' : '') + '. Each in the dollars of its time.</p></div>';
    return o ? ST.LOOK.label('The books') + o : '';
  };
  // On the book (S19-A, D65): how many families the shop carries and how much is out, next to what it can carry (three tenths of
  // its cash); who they are is for the player alone.
  const TABST = ['', ', no more on the book', ', called in'];
  UI.tabCard = (A, l) => {
    const T = ST.T, b = l.biz, now = A.now(), $ = (n) => ST.cash(Math.round(n), now.day); if (!b || b.closed || !ST.D.TABK[l.k]) return ''; const kp = l.own < 0 ? ST.keeper(T, l) : null;
    const L = b.tab ? Object.keys(b.tab).map((i) => [T.H[+i], b.tab[i]]).filter((x) => x[0] && x[0].m.length).sort((x, y) => y[1][0] - x[1][0] || x[0].i - y[0].i) : [], n = L.length, sum = L.reduce((s, x) => s + x[1][0], 0);
    let o = ST.LOOK.label('On the book') + '<div class="card"><div class="ctitle">' + (n ? 'On the book: ' + n + (n === 1 ? ' family' : ' families') : 'Nobody owes anything') + '</div>' + (n ? kv('Owed in all', $(sum)) : '') + '<p class="hint" style="padding:0">' + (b.red >= 3 ? 'After three bad months it can’t write down anybody new.' : l.own < 0 ? (kp ? 'The company doesn’t do this. ' + esc(kp.fn) + ' does, in a notebook under the counter, for families ' + ST.pro(kp, 'he') + ' trusts.' : 'The company doesn’t do this, and nobody behind the counter is keeping a book.') : 'A family that is short can pay later, if the owner trusts them. The shop pays for the goods until then.') + '</p></div>';
    if (n) { const c = UI.lim(A, 8); o += '<div class="card secret-card"><span class="tag sec">Only you know</span>' + L.slice(0, c).map((x) => btn('hh', x[0].i, 'kv', '<span>The ' + esc(ST.plural(ST.hhName(x[0]))) + '<br><span class="muted">since ' + esc(ST.dateStr(x[1][1])) + TABST[x[1][4]] + '</span></span><b>' + $(x[1][0]) + '</b>')).join('') + '</div>' + UI.moreBtn(A, n, 8, 'families'); }
    return o;
  };
  // Who shops where, when the town has a choice (S19-A, D73): how many homes use this shop, and why; and the Map in the shops' colours.
  const YW = { g: 'won’t go to the other one', b: 'let them pay later in a hard year', w: 'somebody works there', k: 'family works there', c: 'the same church', n: 'the name over the door', p: 'the price', l: 'signed the Shop Local pledge', t: 'somebody talked at the other one' };
  UI.shopWhy = (h, r) => { const T = ST.T, l = r[0] >= 0 ? T.L[r[0]] : null; if (r[1] === 'g') return 'over a grudge'; if ((r[1] === 'w' || r[1] === 'k') && l && l.biz && !l.biz.closed) { const t = ST.tieTo(T, ST.adults(h), l); if (t && P(t[1])) return r[1] === 'w' ? P(t[1]).fn + (l.own === t[1] ? ' owns it' : ' works there') : P(t[1]).fn + ', family, ' + (l.own === t[1] ? 'owns it' : 'works there'); } return YW[r[1]] || ''; };
  UI.storesCard = (A, l) => {
    const T = ST.T, b = l.biz; if (!b || b.closed || !ST.SHOPK[l.k]) return ''; const hs = T.H.filter((h) => !h.gone && h.m.length), by = {}; let n = 0, m = 0;
    hs.forEach((h) => { const s = ST.storeOf(T, h, l.k); if (s === l.i) { n++; const r = h.shop && h.shop[l.k]; if (r && r[1] && YW[r[1]] && r[1] !== 'g') by[r[1]] = (by[r[1]] || 0) + 1; else if (r && r[1] === 'g') by.o = (by.o || 0) + 1; } else if (s === -1) m++; });
    const Y = Object.keys(by).filter((k) => YW[k]).sort((x, y) => by[y] - by[x] || (x < y ? -1 : 1)).slice(0, 4), two = UI.rivalStores(l.k).length > 1, rest = n - Y.reduce((s, k) => s + by[k], 0); // (the ones with no reason said, so the rows add up)
    return ST.LOOK.label('Who shops here') + '<div class="card"><div class="ctitle">' + n + ' of ' + hs.length + ' homes</div>' + Y.map((k) => kv(esc(cap(YW[k])), by[k])).join('') + (rest > 0 ? kv(Y.length ? 'No reason but habit' : two ? 'They always have' : 'It’s the one in town', rest) : '') + (m ? kv('Drive to Milford instead', m) : '') + (two ? btn('mstore', l.k, 'wide', ST.LOOK.icon('map', 'sm') + 'Color the Map by where each home shops') : '') + '</div>';
  };
  // The open stores a home can pick for a kind (the Dollar Barn too, for what it sells), and the colour each has on the Map.
  UI.STOREC = ['#7FB2FF', '#FF8FD0', '#C9B6FF', '#B8F0E4'];
  UI.rivalStores = (k) => ST.T.L.filter((x) => x.biz && !x.biz.closed && !x.biz.pub && (x.k === k || (x.k === 'dollar' && (k === 'grocery' || k === 'hardware' || k === 'pharmacy')))).sort((x, y) => x.biz.open - y.biz.open || x.i - y.i);
  // A household's own two rows: what it owes at the stores, and where it shops when there is a reason.
  UI.tabRows = (h) => { const T = ST.T; return T.L.filter((l) => l.biz && l.biz.tab && l.biz.tab[h.i]).map((l) => { const r = l.biz.tab[h.i]; return kv('Owes ' + btn('place', l.i, 'nm', esc(ST.plName(l))) + '<br><span class="muted">on the book since ' + esc(ST.dateStr(r[1])) + TABST[r[4]] + '</span>', ST.cash(r[0], T.day)); }).join('') + T.L.filter((l) => l.biz && l.biz.bc && ST.checkUp(T, l.biz, h)).map((l) => { const r = ST.checkUp(T, l.biz, h); return kv('On the list by the register<br><span class="muted">at ' + esc(ST.plWord(l)) + ', since ' + esc(ST.dateStr(r[2])) + '</span>', btn('event', r[4], 'link', 'A bad check')); }).join(''); };
  UI.shopsRows = (h) => {
    const T = ST.T, s = h.shop, seen = {}; if (!s) return '';
    return Object.keys(s).filter((k) => s[k][1] && ST.storeOf(T, h, k) === s[k][0] && !seen[s[k][0] + s[k][1]] && (seen[s[k][0] + s[k][1]] = 1)).map((k) => { const r = s[k], l = r[0] >= 0 ? T.L[r[0]] : null, e = r[2] > 0 ? T.ei[r[2]] : null, w = UI.shopWhy(h, r); return kv('Shops at ' + (l ? btn('place', l.i, 'nm', esc(ST.plName(l))) : 'the stores in Milford'), e && !ST.hushed(e) ? btn('event', e.i, 'link', esc(cap(w)), 'Why') : esc(cap(w))); }).join('');
  };
  // Sales by the year: last year, five years back, ten, and so on, then the decades before that by the year on average.
  W.booksTrend = (l, y) => {
    const db = l.db, out = []; if (!db) return out; const at = (yr, i, t) => ({ t: String(yr), v: ST.cash(i, ST.dnum(yr, 6, 1)) + (t ? ' · took ' + ST.cash(t, ST.dnum(yr, 6, 1)) : ''), t2: t });
    const yo = l.biz.open ? ST.year(l.biz.open) : 0; [1, 5, 10, 15, 20].forEach((n) => { const r = ST.dbYear(l, y - n); if (r && r.i > 0) { const x = at(y - n, r.i, r.t); if (y - n === yo) x.t += ', from ' + MONTHS[ST.ymd(l.biz.open).m]; out.push(x); } }); // (the year it opened is not a whole one)
    const c = ST.D.DB[db.c] || ST.D.DB.base, ii = c.indexOf('i') + 1, ti = c.indexOf('t') + 1, y0 = ST.year(l.biz.open);
    ST.X.dbParse(db.x).slice().reverse().forEach((r) => { const a = Math.max(r[0], y0), z = Math.min(r[0] + 9, y - 21), n = z - a + 1; if (n > 0 && r[0] >= y - 45 && r[ii] > 0) { const x = at(r[0] + 5, r[ii] / n, ti ? (r[ti] || 0) / n : 0); x.t = 'The ' + r[0] + 's'; out.push(x); } });
    return out;
  };
  // The hours: today's, who unlocks the door and who locks it, and the days it is shut.
  const DAYW = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  // Names in a row, each with its comma: a line never starts with one.
  const names = (L, f) => L.map((x, i) => '<span class="nmc">' + f(x) + (i < L.length - 1 ? ',' : '') + '</span>').join(' ');
  UI.hoursCard = (A, l) => {
    const T = ST.T, now = A.now(); if (!ST.hasHours(l)) return ''; const h = ST.shopHours(T, l, now.day), ros = ST.roster(T, l, now.day), days = ST.shopDays(T, l), off = DAYW.filter((d, i) => !(days & (1 << i))), H = ST.D.HOURS[l.k], hrs = (a, z) => ST.clock(a) + ' to ' + (z === 24 ? 'midnight' : ST.clock(z % 24));
    const open = !!h && ST.shopOpen(T, l, now.day, now.hour), nm = (x) => btn('person', x.id, 'nm', esc(ST.full(P(x.id))));
    let o = '';
    if (h && h.shut) { const e = T.ei[l.biz.shut[1]]; o += ST.LOOK.label('Note on the door') + '<div class="card">' + (e ? btn('event', e.i, 'link', esc(ST.closedNote(e)), 'The note on the door') : '<p class="ctext">CLOSED ' + (h.shut[0] % 12 || 12) + '–' + (h.shut[1] % 12 || 12) + ' FOR A FUNERAL</p>') + '</div>'; }
    o += ST.LOOK.label('Hours') + '<div class="card"><div class="ctitle">' + (open ? 'Open now' : h ? 'Shut now' : 'Closed today') + '</div>' + kv(h ? 'Today' : 'Most days', h ? hrs(h.o, h.c) : hrs(H[0], H[1])) + (off.length ? kv('Closed', ST.list(off[0] === 'Sundays' && off[off.length - 1] === 'Saturdays' ? off.slice(1).concat(off[0]) : off)) : kv('Closed', 'Never, but for the holidays'));
    if (h && ros.length) { const last = ros.slice().sort((a, b) => b.to - a.to || a.id - b.id)[0]; o += last === ros[0] ? kv('Opens and locks up', nm(last)) : kv('Opens up', nm(ros[0])) + kv('Locks up', nm(last)); const mid = ros.filter((x) => x !== ros[0] && x !== last); if (mid.length) o += kv('Also on today', names(mid, nm)); }
    return o + '</div>';
  };

  // ---------- the menu, the shelves and where it all comes from (S14-B, D64, D62, D68) ----------
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], open = (l) => l.biz && !l.biz.closed;
  UI.menuCard = (A, l) => {
    const T = ST.T, day = T.day, M = ST.D.MENU[l.k]; if (!M || !open(l)) return '';
    const b = l.biz, s = ST.shopHours(T, l, day) ? ST.special(T, l, day) : null, sig = b.sig && P(b.sig[1]) ? b.sig : null, box = b.box && !(sig && sig[0] === b.box[2]) ? b.box : null, px = (d, dd, pr) => ST.menuCash(d[1], dd, pr); let o = '';
    if (s) o += ST.LOOK.label('Today’s special') + '<div class="card"><div class="ctitle">' + esc(s.dish[0]) + '</div><p class="ctext">' + (sig && sig[0] === s.i ? btn('person', sig[1], 'nm', esc(ST.full(P(sig[1])))) + ' makes it. Nobody else does it right. ' : '') + (s.why === 'over' ? btn('place', s.g.i, 'nm', esc(cap(ST.plName(s.g)))) + ' got more ' + ST.goodOf(s.dish[2])[1] + ' than it can sell, and let the kitchen have it cheap.' : s.why === 'plenty' ? btn('place', s.g.i, 'nm', esc(cap(ST.plName(s.g)))) + ' has plenty of ' + ST.goodOf(s.dish[2])[1] + ' this week.' : 'It’s the time of year for it.') + '</p></div>';
    o += ST.LOOK.label('The menu') + '<div class="card">' + M.map((d, i) => kv(esc(d[0]) + (sig && sig[0] === i ? ' <span class="tag">' + esc(P(sig[1]).fn) + '’s</span>' : box && box[2] === i ? ' <span class="tag">from a box</span>' : ''), px(d, day, b.pr))).join('');
    const y = ST.year(day), old = [5, 10, 20, 15].map((n) => [y - n, ST.dbYear(l, y - n)]).filter((x) => x[1] && x[1].b > 0).sort((p, q) => q[0] - p[0]).slice(0, 3), d0 = M[0];
    if (old.length) o += '<p class="hint" style="padding:0">' + esc(d0[0]) + ' was ' + ST.list(old.map((x) => px(d0, ST.dnum(x[0], 6, 1), x[1].b) + ' in ' + x[0])) + '.</p>';
    return o + (box && box[1] > 0 && T.ei[box[1]] ? btn('event', box[1], 'wide', 'Why it isn’t the same') : '') + '</div>';
  };
  // The shelves: what is gone and what is low first, each with its price; when the truck comes.
  UI.shelvesCard = (A, l) => {
    const T = ST.T, day = T.day, G = ST.D.GOODS[l.k]; if (!G || !open(l)) return '';
    const hr = A.now().hour; const L = G.map((g, i) => { const f = ST.shelfFull(T, l, g), h = ST.Z.goneAt(T, l, i, day), n = h < 99 && h > hr ? Math.max(1, Math.round(f * 0.6)) : ST.shelf(T, l, i, day), r = n / f; /* (what sells out this afternoon is still there this morning) */ return { g: g, n: n, r: r, w: n === 0 ? 'Sold out' : r <= 0.25 ? 'Nearly gone' : r <= 0.4 ? 'Getting low' : r > 1 ? 'More than they can sell' : 'Plenty' }; }), low = L.filter((x) => x.r <= 0.4).sort((a, b) => a.r - b.r), full = L.filter((x) => x.r > 0.4), none = L.filter((x) => !x.n).length;
    const row = (x) => kv(esc(cap(x.g[1])) + ' <span class="muted">' + ST.menuCash(x.g[3], day, l.biz.pr) + '</span>', x.w), ev = T.E.slice(-600).filter((e) => e.k === 'soldout' && e.p === l.i && day - e.d <= 7 && ST.visible(e, A.now())).pop();
    const next = (key) => { const dd = ST.truckDow(T, l, key), n = (dd - ST.ymd(day).dow + 7) % 7; return n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'on ' + WD[dd]; }, S = ST.D.SUPPLY[l.k], main = S[S.length - 1];
    return ST.LOOK.label('Shelves') + '<div class="card"><div class="ctitle">' + (none ? (none === 1 ? 'One thing sold out' : cap(W.numw(none)) + ' things sold out') : low.length ? 'Running low on some things' : 'Full shelves') + '</div>' + low.map(row).join('') + full.slice(0, Math.max(2, 6 - low.length)).map(row).join('') + (full.length > Math.max(2, 6 - low.length) ? '<p class="ctext">And plenty of ' + esc(ST.list(full.slice(Math.max(2, 6 - low.length)).map((x) => x.g[1]))) + '.</p>' : '')
      + (ev ? btn('event', ev.i, 'wide', 'What sold out, and when') : '') + '<p class="hint" style="padding:0">' + (l.k === 'bakery' ? 'Baked fresh every morning it’s open.' : 'The truck comes ' + next(main[0]) + (ST.WXSNOW[ST.wxOn(day, T)] ? ', if it can get through' : '') + '.') + (l.biz.cash < 4000 && l.k !== 'bakery' ? ' Money is tight, so the shop orders less.' : '') + '</p></div>';
  };
  // Where it comes from: the farm and the bakery down the street, or Milford, and who drives; and on the other end, who buys here.
  UI.fromCard = (A, l) => {
    const T = ST.T, day = T.day, S = ST.D.SUPPLY[l.k], s = l.biz && l.biz.sup; let o = '';
    if (open(l) && S && s && s.length === S.length && S.length > 1) o += s.map((r, i) => { const d = ST.driverOf(T, l, i, day), at = 'every ' + WD[ST.truckDow(T, l, r[0])] + (d ? ' with ' + (d.p ? d.p.fn : d.n) : ''); return '<div class="kv from"><span>' + esc(cap(S[i][1])) + '<br><span class="muted">' + esc(cap(at)) + '</span></span><b>' + (r[1] >= 0 ? btn('place', r[1], 'nm', esc(cap(ST.plName(T.L[r[1]])))) : 'Milford') + '</b></div>'; }).join('');
    const to = []; T.L.forEach((x) => { if (open(x) && x.biz.sup && ST.D.SUPPLY[x.k]) x.biz.sup.forEach((r, i) => { if (r[1] === l.i && ST.D.SUPPLY[x.k][i]) to.push([x, ST.D.SUPPLY[x.k][i][1]]); }); });
    return (o ? ST.LOOK.label('Comes from') + '<div class="card">' + o + '</div>' : '') + (open(l) && to.length ? ST.LOOK.label('Sells to') + '<div class="card">' + to.map((x) => kv(btn('place', x[0].i, 'nm', esc(cap(ST.plName(x[0])))), esc(cap(x[1])))).join('') + '</div>' : '');
  };

  // ---------- a shop you can follow (S14-C, D61) ----------
  // An open shop's page has tabs: Today (who is in, the hours, the till tape), The books, Shelves (and the menu), Regulars
  // (each with their usual, and who knows it), Staff (and the week's shifts) and Story. V.tab holds the tab, V.sday the
  // day of the tape [lot, days back].
  const STABS = { day: 'Today', books: 'The books', shelves: 'Shelves', regs: 'Regulars', staff: 'Staff', story: 'Story' };
  UI.STABS = STABS;
  const folBtn = (l) => { if (!W.canFollowShop(l) && (ST.T.fp || []).indexOf(l.i) < 0) return ''; const fol = (ST.T.fp || []).indexOf(l.i) >= 0; return '<div class="acts">' + btn('fplace', l.i, 'btn ' + (fol ? 'following' : 'primary'), ST.LOOK.icon('heart', fol ? 'sm heart-fill' : 'sm') + '<span>' + (fol ? 'Following' : 'Follow') + '</span>', (fol ? 'Stop following ' : 'Follow ') + ST.plName(l)) + '</div>'; };
  UI.folShop = folBtn;
  UI.shopRow = (l, now) => ST.LOOK.row({ act: 'place', arg: l.i, icon: 'work', title: esc(cap(ST.plName(l))), sub: esc(W.shopNow(l, now)) });
  UI.shop = (A, l) => {
    W.use(A); const V = A.V, LOOK = ST.LOOK, tab = STABS[V.tab] ? V.tab : 'day', nm = ST.plName(l), goods = ST.D.GOODS[l.k] || ST.D.MENU[l.k];
    const items = Object.keys(STABS).filter((k) => k !== 'shelves' || goods || (ST.D.SUPPLY[l.k] || []).length > 1).map((k) => [k, k === 'shelves' && !ST.D.GOODS[l.k] ? (ST.D.MENU[l.k] ? 'The menu' : 'Supplies') : STABS[k]]);
    let o = LOOK.topbar({ back: true, eye: esc(ST.plKind(l)) + ' · ' + esc(l.st), title: cap(nm), small: nm.length > 16, right: btn('showmap', l.i, 'rb', LOOK.icon('map'), 'Show on the map') }) + folBtn(l) + LOOK.chips(items, tab, 'tab', 'slide scrollx fade-r');
    return o + (tab === 'books' ? booksTab(A, l) : tab === 'shelves' ? UI.menuCard(A, l) + UI.shelvesCard(A, l) + UI.fromCard(A, l) : tab === 'regs' ? regsTab(A, l) : tab === 'staff' ? staffTab(A, l) : tab === 'story' ? storyTab(A, l) : dayTab(A, l));
  };
  const booksTab = (A, l) => { const b = UI.booksCard(A, l); return (b || '<div class="note">Nothing in the books yet. The month is written up once a month.</div>') + UI.tabCard(A, l) + UI.PL.business(A, l); };
  const storyTab = (A, l) => { const s = UI.yearCard(A, l, ST.ymd(A.now().day).y - 1) + UI.lifeCard(A, l) + UI.buildingCard(A, l) + UI.PL.wall(l) + UI.placeMore(A, l) + UI.PL.happened(A, l); return (s || '<div class="note">Nothing much has happened here yet.</div>') + btn('history', l.i, 'wide', ST.LOOK.icon('clock', 'sm') + 'The whole story of this place'); };
  // The board by the door (S11-B) hangs at the grocery and the feed store.
  const dayTab = (A, l) => UI.PL.now(A, l) + UI.payCard(A, l) + UI.waitCard(A, l) + UI.hoursCard(A, l) + UI.checksCard(A, l) + UI.regCard(A, l) + UI.bayCard(A, l) + UI.rulesCard(A, l) + UI.windowCard(A, l) + UI.tillCard(A, l) + (l.k === 'grocery' || l.k === 'feed' ? UI.board(A, l) : '') + (UI.wantedCard ? UI.wantedCard(A, l.i) : '');
  // The building, the score in the window, what is on the owner's mind, and the year in the owner's words (S19-B, D69, D70, D75).
  UI.buildingCard = (A, l) => {
    const L = W.building(l), s = W.signOf(l); if (!L.length) return ''; return ST.LOOK.label('The building') + '<div class="card">' + (s ? '<div class="ctitle neon">' + esc(s.a) + '<i>' + esc(s.x) + '</i>' + esc(s.b) + '</div><p class="ctext">' + esc('The sign has read “' + s.t + '” since ' + s.since + '.') + '</p>' : '') + L.map((x) => (x.ev >= 0 ? btn('event', x.ev, 'kv', '<span>' + esc(x.n) + '</span><b>' + esc(x.t) + '</b>', x.n + ': what happened') : kv(esc(x.n), esc(x.t)))).join('') + '</div>';
  };
  UI.windowCard = (A, l) => {
    const T = ST.T, b = l.biz, h = b && b.hs, li = l.k === 'bar' && b.lic; let o = ''; if (!b || b.closed) return '';
    if (h) { const f = ST.inspector(ST.year(h[1])), low = h[0] < 75 && T.day - h[1] < 92; o += '<div class="ctitle">In the window: ' + h[0] + ' (' + esc(ST.D.EQ[h[2]] ? 'old ' + ST.D.EQ[h[2]][0] : ST.inspW(h[2], h[0]).replace(/^./, (c) => c.toLowerCase())) + ')</div>' + kv('Inspected', esc(ST.dateStr(h[1])) + '<br><span class="muted">by ' + esc(f.fn + ' ' + f.ln) + ', from the county</span>') + (low ? '<p class="hint" style="padding:0">Fewer people come in ' + (h[1] + 92 - T.day > 45 ? 'for another ' + W.numw(Math.round((h[1] + 92 - T.day) / 30)).toLowerCase() + ' months or so' : 'for a few more weeks') + '.</p>' : ''); }
    if (li) { const e = li[1] > 0 ? T.ei[li[1]] : null, t = b.dry && T.day < b.dry ? 'Lost until ' + ST.dateStr(b.dry) : T.council.issues.some((i) => i.k === 'licence' && i.pl === l.i) ? 'Up for a vote' : 'Renewed in ' + li[0]; o += e ? btn('event', e.i, 'kv', '<span>Liquor license</span><b>' + esc(t) + '</b>', 'Liquor license: the vote') : kv('Liquor license', esc(t)); }
    return o ? ST.LOOK.label('In the window') + '<div class="card">' + o + '</div>' : '';
  };
  // The list taped up by the register of the grocery (S22-B, D79), as anybody in the line can read it.
  UI.checksCard = (A, l) => {
    const L = W.checkList(l, A.now()); if (!L.length) return '';
    return ST.LOOK.label('By the register') + '<div class="card"><div class="ctitle">We do not accept checks from:</div>' + L.map((x) => btn('event', x.ev, 'kv', '<span>' + esc(x.t) + (x.paid ? '<br><span class="muted">' + esc(x.paid) + '</span>' : '') + '</span><b>' + esc(x.n) + '</b>', x.t + ': the check that came back')).join('') + '<p class="hint" style="padding:0">A name comes down a year after the check is made good.</p></div>';
  };
  // The register of the motel (S22-C, D78): who lives there by the week, who has been through, and what the night clerk never wrote down.
  UI.regCard = (A, l) => {
    const o = W.register(l, A.now()); if (!o) return ''; const n = UI.lim(A, 8);
    return (o.room.length ? ST.LOOK.label('Staying by the week') + '<div class="list boxed">' + o.room.map((r) => ST.LOOK.row({ act: 'person', arg: r.id, face: ST.LOOK.face(P(r.id), 40, { ring: false }), title: 'Room ' + r.rm + ': ' + esc(ST.full(P(r.id))), sub: esc(r.t) })).join('') + '</div>' : '')
      + o.back.map((r) => '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(r.t) + '</p>' + btn('person', r.id, 'strainwhy', 'Whose it is') + '<p class="hint" style="padding:0">' + esc(P(r.q).fn) + ' works the desk and saw it. It isn’t in the register.</p></div>').join('')
      + ST.LOOK.label('The register') + (o.book.length ? '<div class="card">' + o.book.slice(0, n).map((r) => { const t = '<span>' + esc(r.t) + '<br><span class="muted">' + esc(r.sub) + '</span></span><b>' + esc(r.rm) + '</b>'; return r.ev > 0 ? btn('event', r.ev, 'kv', t, r.t + ': what brought them') : '<div class="kv">' + t + '</div>'; }).join('') + '</div>' + UI.moreBtn(A, o.book.length, 8) : '<div class="note">Nobody has signed in yet.</div>');
  };
  // The bays of the garage (S22-C, D80): what is up on the lift, and what it is waiting on.
  UI.bayCard = (A, l) => {
    if (l.k !== 'garage' || !l.biz || l.biz.closed) return ''; const L = W.bays(l, A.now());
    return ST.LOOK.label('In the bays', L.length || null) + (L.length ? '<div class="card">' + L.map((r) => { const t = '<span>' + esc(r.t) + '<br><span class="muted">' + esc(r.sub) + '</span></span><b>' + esc(r.due) + '</b>'; return r.v ? btn('vehicle', r.v.i, 'kv', t, r.t) : '<div class="kv">' + t + '</div>'; }).join('') + '</div>' : '<div class="note">The bays are empty. Somebody is sweeping.</div>');
  };
  // The rules of a bar, each with the night it came of, and the jar for one of its own (S19-C, D66).
  UI.rulesCard = (A, l) => {
    const T = ST.T, b = l.biz, R = (b && !b.closed && b.rules) || [], j = b && b.jar && T.day - b.jar[1] < 60 && P(b.jar[0]) && !P(b.jar[0]).d ? b.jar : null; if (!b || b.closed || (l.k !== 'bar' && !R.length)) return '';
    return ST.LOOK.label(l.k === 'bar' ? 'House rules' : 'Since the robbery') + '<div class="card">' + (R.length ? R.map((r) => { const e = T.ei[r[3]], n = T.ei[r[1]], t = esc(ST.ruleW(r[0], (e && e.x) || {}, null, 1)), s = '<br><span class="muted">since ' + esc(ST.dateStr(r[2])) + '</span>'; return n ? btn('event', n.i, 'kv', '<span>' + t + s + '</span><b>The night</b>', ST.ruleW(r[0], (e && e.x) || {}, null, 1) + ': the night it began') : kv(t + s, ''); }).join('') : '<p class="ctext">No rules but the usual ones. ' + (b.orl ? 'The old rules went with the last owner.' : 'It hasn’t needed any yet.') + '</p>') + '</div>'
      + (j ? '<div class="card"><div class="ctitle">A jar on the bar</div><p class="ctext">For ' + btn('person', j[0], 'nm', esc(ST.full(P(j[0])))) + ', who is sick. There was ' + ST.cash(j[2], j[1]) + ' in it.</p></div>' : '');
  };
  // From the first dollar to the last payment (S19-C, D74): ST.Z.shopLife.
  UI.lifeCard = (A, l) => {
    const L = ST.Z.shopLife(l); return L.none || L.rows.length < 2 ? '' : ST.LOOK.label('Its whole life') + '<div class="card">' + L.rows.map((r) => (r.ev >= 0 ? btn('event', r.ev, 'kv', '<span>' + esc(r.t) + '</span><b>' + esc(r.y) + '</b>', r.t) : kv(esc(r.t), esc(r.y)))).join('') + '</div>';
  };
  // A line of the till tape opened: what was said at the counter (S19-C, D35).
  UI.counterSheet = (A, l, day, id, h) => {
    const T = ST.T, o = l ? ST.Z.counter(T, l, day, id, h) : { none: 1 }; if (o.none) return '<div class="note">Nobody said much.</div>';
    const who = (p, s) => btn('person', p.id, 'pchip', ST.LOOK.face(p, 28, { ring: false }) + '<span>' + esc(p.fn) + '<small>' + esc(s) + '</small></span>');
    return '<div class="eye">' + esc(ST.dateStr(day)) + ' · ' + esc(cap(ST.plName(l))) + '</div><h2>At the counter</h2><div class="chips ctrchips">' + who(o.p, o.got) + who(o.c, 'behind the counter') + '</div><div class="story2 speech">' + o.lines.map((x) => '<div class="sline">' + (x.w >= 0 ? '<b>' + esc(P(x.w).fn) + '</b> “' + esc(x.t) + '”' : esc(x.t)) + '</div>').join('') + '</div>'
      + (o.ev > 0 && T.ei[o.ev] ? btn('event', o.ev, 'strainwhy', 'What that was about') : '') + (o.sec ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(o.sec) + '</p></div>' : '');
  };
  // Money in the pocket and the coffee can (S20-A, D11): on a person's Now tab.
  UI.pocketCard = (A, p) => {
    const o = W.pocket(p); if (!o) return '';
    return ST.LOOK.label('Money') + '<div class="card pkcard">' + kv('In pocket', esc(o.pk)) + (o.how ? '<p class="ctext">' + esc(o.how) + '.</p>' : '') + (o.short ? '<p class="ctext">Nothing to spare for the usual this week.</p>' : '') + '</div>'
      + (o.can ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(o.can.t) + '</p>' + (o.can.sub ? '<p class="ctext">' + esc(o.can.sub) + '</p>' : '') + (o.can.ev > 0 ? btn('event', o.can.ev, 'strainwhy', 'What started it') : '') + '</div>' : '');
  };
  // Who does what in the house, and the family dishes (S21-A, D86, D87): on a household's page, and a person's Now tab.
  UI.choresCard = (A, p) => {
    const o = W.chores(p); if (!o) return '';
    return ST.LOOK.label('Around the house') + '<div class="card chcard">' + o.rows.map((r) => (ST.T.ei[r.ev] ? btn('event', r.ev, 'strainwhy', esc(r.t)) : '<p class="ctext ink">' + esc(r.t) + '.</p>')).join('') + '</div>'
      + (o.sec ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(o.sec) + '</p></div>' : '');
  };
  UI.homeWork = (A, h0) => {
    const o = W.whoDoes(h0), d = W.dishes(h0), T = ST.T; let h = '';
    if (o && o.rows.length) h += ST.LOOK.label('Who does what') + '<div class="card whocard">' + o.rows.map((r) => btn('person', r.p.id, 'kv', '<span>' + esc(r.n) + '</span><b>' + esc(r.p.fn) + (r.w ? '<small>since ' + esc(r.w) + '</small>' : r.y ? '<small>since ' + r.y + '</small>' : '') + '</b>')).join('')
      + (o.un ? '<p class="ctext ink">' + esc(o.un.t) + '</p>' + (o.un.ev > 0 ? btn('event', o.un.ev, 'strainwhy', 'They had it out about the dishes') : '') : '') + '</div>';
    { const j = W.jars(h0); if (j) h += ST.LOOK.label('On the shelf') + '<div class="card">' + kv('Canned', esc(j)) + '<p class="hint" style="padding:0">Tomatoes, beans and pickles from the garden. A full shelf keeps the groceries down from November to April.</p></div>'; } // (S21-B, D94)
    if (d.rows.length || d.lost.length) h += ST.LOOK.label('Family dishes') + '<div class="card dishcard">' + (d.cook ? '<p class="ctext">' + esc(d.cook.fn) + ' does the cooking.' + (h0.sav < 0 ? ' It’s mostly beans this month.' : '') + '</p>' : '') + d.rows.map((r) => '<p class="ctext ink">' + esc(r.n) + '. <span class="faint">' + esc(r.sub) + '</span></p>' + (r.ev > 0 ? btn('event', r.ev, 'strainwhy', 'The day it came out right') : '')).join('')
      + d.lost.map((r) => '<p class="ctext ink">' + esc(r.n) + '. <span class="faint">' + esc(r.sub) + '</span></p>' + (T.ei[r.ev] ? btn('event', r.ev, 'strainwhy', 'Why it stopped') : '')).join('') + '</div>';
    return h;
  };
  // Things with a past (S20-B, D89): rows for a person or a house, and the page of one thing with everybody who had it.
  UI.thingRows = (L, house) => (L.length ? ST.LOOK.label(house ? 'Things with a past' : 'Things') + '<div class="list boxed">' + ((N) => L.map((t, i) => ST.LOOK.row({ act: 'thing', arg: t.i, icon: 'star', title: esc(N[i]), sub: esc((house ? P(t.own).fn + '’s. ' : '') + W.thingHow(t, t.hist.length - 1)) })).join(''))(W.thingNames(L)) + '</div>' : '');
  UI.thingsCard = (A, p) => {
    const L = (ST.T.thg || []).filter((t) => t.own === p.id && t.at && t.at[0] === 'p');
    return UI.thingRows(W.things(p).map((x) => x.t)) + L.map((t) => '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(W.pawnW(t)) + '</p>' + (ST.T.ei[t.at[2]] ? btn('event', t.at[2], 'strainwhy', 'Why') : '') + '</div>').join('');
  };
  // S23-A (D13, D23): a plan and how far along it is, and what is borrowed and lent.
  UI.planCard = (A, p) => {
    const pl = W.plan(p); if (!pl) return ''; const LOOK = ST.LOOK, T = ST.T;
    return '<div class="card' + (pl.sec ? ' secret-card' : '') + ' plancard">' + (pl.sec ? '<span class="tag sec">Only you know</span>' : '') + '<div class="lbl">Plan</div><div class="ctitle">' + esc(pl.title) + '</div><div class="ctext">' + esc(cap(pl.line)) + '</div>'
      + pl.rows.map((r, i) => '<div class="kv pstep ' + r.st + '"><span>' + (i + 1) + '. ' + esc(r.t) + (r.sub ? ' <span class="faint">' + esc(r.sub) + '</span>' : '') + '</span>' + (r.ev > 0 && r.st !== 'later' ? btn('event', r.ev, 'nm', r.st === 'done' ? 'Done' : 'See it') : r.st === 'done' ? '<b>Done</b>' : '') + '</div>').join('')
      + (pl.ev > 0 ? btn('event', pl.ev, 'strainwhy', 'What started it, ' + ST.year(T.ei[pl.ev].d)) : '') + '</div>';
  };
  UI.lentCard = (A, p) => {
    const L = W.lent(p), LOOK = ST.LOOK, row = (r) => LOOK.row({ act: 'person', arg: r.id, face: LOOK.face(P(r.id), 32), title: esc(r.t), sub: esc(r.sub) }) + (r.hid ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(r.hid) + '</p></div>' : '');
    return (L.got.length ? LOOK.label('Borrowed', L.got.length) + '<div class="list">' + L.got.map(row).join('') + '</div>' : '') + (L.out.length ? LOOK.label('Lent', L.out.length) + '<div class="list">' + L.out.map(row).join('') + '</div>' : '');
  };
  UI.thing = (A) => {
    W.use(A); const T = ST.T, LOOK = ST.LOOK, t = ST.thingOf(+A.V.arg); if (!t) return LOOK.topbar({ back: true, eye: 'Things', title: 'Gone' }) + '<div class="note">Nobody has it any more, and nobody remembers where it went.</div>';
    const pw = t.at && t.at[0] === 'p', now = pw ? 'With ' + ST.full(P(t.own)) : W.thingNow(t), per = (p, sub) => LOOK.row({ act: 'person', arg: p.id, face: LOOK.face(p, 40, { ring: false }), title: esc(ST.full(p)), sub: esc(sub) });
    let h = LOOK.topbar({ back: true, eye: 'A thing with a past', title: W.thingName(t), small: W.thingName(t).length > 16 }) + '<div class="card"><p class="ctext ink">' + esc(/\.$/.test(now) ? now : now + '.') + '</p>' + (t.ev > 0 && T.ei[t.ev] ? btn('event', t.ev, 'strainwhy', 'The day it was given') : '') + '</div>';
    if (pw) h += '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc(W.pawnW(t)) + '</p></div>'; else if (t.at && T.ei[t.at[2]] && !(T.ei[t.at[2]].x && T.ei[t.at[2]].x.s)) h += btn('event', t.at[2], 'wide', 'What happened to it');
    const old = ST.heirHands(t);
    h += LOOK.label('Who has had it') + '<div class="list boxed">' + old.map((p) => per(p, 'Most likely, before ' + ST.year(t.hist[0][1]) + ' or so')).join('') + t.hist.map((r, n) => per(P(r[0]), W.thingHow(t, n))).join('') + '</div>';
    if (t.k === 'bible') { const B = W.bibleBirths(t); if (B.length) h += LOOK.label('Births written inside the cover', B.length) + '<div class="list boxed">' + B.slice(-24).map((p) => per(p, ST.dateStr(p.b))).join('') + '</div>'; }
    return h;
  };
  // The page of one car or truck (S20-C, D88): what it looks like, who has had it, and what happened to it.
  UI.vehPic = (v) => {
    const m = ST.vehMark(v, ST.year(ST.T.day)), c = CARC[v.col], up = v.at && v.at[0] === 'b', wh = (x) => (up ? '<rect x="' + (x - 7) + '" y="52" width="14" height="14" fill="#8C8C84"/><path d="M' + (x - 7) + ' 59h14" stroke="#6E6E68" stroke-width="1"/>' : '<circle cx="' + x + '" cy="56" r="10" fill="#1B211E"/><circle cx="' + x + '" cy="56" r="4.5" fill="#A9B0AB"/>');
    // A car, or a truck (D.CARMK).
    if (ST.isCar(v)) return '<svg viewBox="0 0 160 72" width="160" height="72" aria-hidden="true" style="display:block;margin:0 auto 6px"><path d="M8 53V39q0-5 6-6l22-3 17-13q3-2 7-2h34q5 0 8 3l15 13 24 4q9 2 9 8v10z" fill="' + c + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/><path d="M45 30l12-10q2-1 5-1h13v11zM79 19h14q4 0 6 2l10 9H79z" fill="#BFD6DE"/><path d="M77 32h34v19H77z" fill="' + (m && m[0] === 0 ? CARC[m[1]] : c) + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/><path d="M82 36h6" stroke="#E9E6DB" stroke-width="2"/><rect x="144" y="39" width="5" height="4" rx="1" fill="#F2E3A0"/><rect x="8" y="38" width="3" height="5" fill="#A33"/>' + (m && (m[0] === 2 || m[0] === 5) ? '<path d="M126 35l6 4 5-3M18 38l6 3" stroke="rgba(0,0,0,.45)" stroke-width="1.6" fill="none"/>' : '') + wh(36) + wh(126) + '</svg>';
    return '<svg viewBox="0 0 160 72" width="160" height="72" aria-hidden="true" style="display:block;margin:0 auto 6px"><path d="M10 52V34h62l12-18h30q5 0 8 5l9 13h14q6 0 6 6v12z" fill="' + c + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/><path d="M89 34l9-13h16l9 13z" fill="#BFD6DE"/><path d="M84 34h42v17H84z" fill="' + (m && m[0] === 0 ? CARC[m[1]] : c) + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/><path d="M89 40h6" stroke="#E9E6DB" stroke-width="2"/><rect x="146" y="39" width="5" height="5" rx="1" fill="#F2E3A0"/><rect x="10" y="38" width="3" height="6" fill="#A33"/>' + (m && (m[0] === 2 || m[0] === 5) ? '<path d="M129 37l6 5 5-4M16 40l5 4" stroke="rgba(0,0,0,.45)" stroke-width="1.6" fill="none"/>' : '') + wh(38) + wh(134) + '</svg>';
  };
  UI.vehicle = (A) => {
    W.use(A); const T = ST.T, LOOK = ST.LOOK, v = ST.vehAt(+A.V.arg); if (!v) return LOOK.topbar({ back: true, eye: 'Cars and trucks', title: 'Gone' }) + '<div class="note">Long gone. Nobody remembers where it went.</div>';
    const hits = W.vehHits(v), run = W.vehRun(v), h0 = T.H[v.own[v.own.length - 1][0]], l = v.at && v.at[0] === 'b' ? T.L[v.at[2]] : null;
    let h = LOOK.topbar({ back: true, eye: cap(ST.D.COLORS[v.col]) + ' · ' + v.y, title: 'The ' + ST.yrMk(v) }) + '<div class="card">' + UI.vehPic(v) + '<p class="ctext ink">' + esc(W.vehSum(v)) + '</p>' + kv(v.at ? 'On the clock' : 'On the clock now', 'About ' + ST.num(Math.max(1, Math.round(v.mi / 1000)) * 1000) + ' miles') + (run ? kv('How it runs', run) : '') + '</div>';
    { const r = W.inBay(v, A.now()), g = r && T.L.find((x) => x.k === 'garage' && x.biz && !x.biz.closed); if (g) h += btn('place', g.i, 'wide', LOOK.icon('home', 'sm') + 'In a bay at ' + esc(ST.plName(g)) + ' since ' + esc(ST.dateStr(r[1]).split(',')[0])); }
    h += l ? btn('place', l.i, 'wide', LOOK.icon('home', 'sm') + 'The house it sits behind') : !v.at && !h0.gone ? btn('hh', h0.i, 'wide', LOOK.icon('home', 'sm') + 'The ' + esc(ST.hhName(h0)) + ' household') : '';
    if (hits.length) h += LOOK.label('What it has been through', hits.length) + '<div class="card">' + hits.map((x) => '<div class="kv"><span>' + (x.ev > 0 ? btn('event', x.ev, 'nm', esc(x.t)) : esc(x.t)) + '</span><b>' + x.y + '</b></div>').join('') + '</div>';
    return h + LOOK.label('Who has had it') + (v.own.length > 5 && v.own[1][4] !== v.own[0][3] ? '<p class="hint">Others had it between the first name and the second.</p>' : '') + '<div class="list boxed">' + v.own.map((r, n) => (P(r[3]) ? LOOK.row({ act: 'person', arg: r[3], face: LOOK.face(P(r[3]), 40, { ring: false }), title: esc(ST.full(P(r[3]))), sub: esc(W.vehOwner(v, n)) }) : '')).join('') + '</div>';
  };
  // ---------- the paper trail (S20-C, D91) ----------
  const paper = (o) => '<div class="eye">' + esc(o.eye) + '</div><h2>' + esc(o.title) + '</h2><div class="card">' + o.lines.map((t) => '<p class="ctext ink">' + esc(t) + '</p>').join('') + '</div>'
    + (o.mark ? '<div class="card secret-card"><span class="tag sec">Only you know: not how it was</span><p class="ctext">' + esc(o.what) + '</p>' + o.omit.slice(0, 6).map((i) => btn('event', i, 'strainwhy', esc(ST.text(ST.T.ei[i])))).join('') + (o.omit.length > 6 ? '<p class="hint">And ' + (o.omit.length - 6) + ' more.</p>' : '') + '</div>' : '');
  UI.paperSheet = (A, arg) => { W.use(A); const T = ST.T, x = String(arg).split(':'), o = x[0] === 'x' ? ST.Z.xmas(T, T.H[+x[1]], +x[2]) : ST.Z.papers(T, T.ei[+x[0]]); return !o || o.none ? '<div class="note">There’s no paper on that.</div>' : paper(o); };
  UI.paperBtn = (A, e) => { const o = ST.Z.papers(ST.T, e); return o.none ? '' : btn('papers', e.i, 'wide', ST.LOOK.icon('note', 'sm') + 'Papers: ' + esc(o.name)); };
  // At Christmas: the letter this household sent to everybody it knows.
  UI.xmasRow = (A, h, now) => { const c = ST.ymd(now.day), y = c.m === 0 && c.d < 7 ? c.y - 1 : c.m === 11 && c.d > 9 ? c.y : 0, o = y && ST.Z ? ST.Z.xmas(ST.T, h, y) : null; return !o || o.none ? '' : btn('papers', 'x:' + h.i + ':' + y, 'wide', ST.LOOK.icon('note', 'sm') + 'Papers: the Christmas letter'); };
  // What sold at an estate sale, and to whom (S20-B, D93).
  const soldW = (e) => { const R = e.x.it.filter((r) => r[0] === 'th' && ST.thingOf(r[3])), N = W.thingNames(R.map((r) => ST.thingOf(r[3])), (t) => ST.estW(['th', 0, 0, 0, t.k])); return (r) => (R.indexOf(r) >= 0 ? N[R.indexOf(r)] : ST.estW(r)); };
  const whoseIs = (e) => (e.x.lb ? ST.LOOK.label('Whose is this?') + '<div class="card">' + e.x.lb.map((r) => '<p class="ctext ink">' + esc('A ' + (ST.D.LEND[r[0]] ? ST.D.LEND[r[0]][1] : ST.D.THING[r[0]][1]) + ' that was never ' + ST.pro(P(e.w[0]), 'his') + '. ') + btn('person', r[1], 'nm', esc(ST.full(P(r[1])))) + esc(' lent it in ' + ST.year(r[2]) + ' and took it home.') + '</p>').join('') + '</div>' : '');
  UI.estateCard = (A, e, nm = soldW(e)) => whoseIs(e) + ST.LOOK.label('What sold', e.x.it.length) + '<div class="card">' + e.x.it.map((r) => '<div class="kv"><span>' + (r[0] === 'truck' && r[5] && ST.vehAt(r[5]) ? btn('vehicle', r[5], 'nm', esc(ST.estW(r))) : r[0] === 'th' && ST.thingOf(r[3]) ? btn('thing', r[3], 'nm', esc(nm(r))) : esc(ST.estW(r))) + ' <span class="mut">to</span> ' + btn('person', r[1], 'nm', esc(ST.full(P(r[1])))) + '</span><b>' + esc(ST.cash(r[2], e.d)) + '</b></div>').join('') + kv('In all', esc(ST.cash(e.x.n, e.d))) + '</div>';
  // The kitchen-table month (S20-B, D90): on the page of a household somebody you follow lives in.
  UI.monthCard = (A, h) => {
    const T = ST.T, o = ST.Z && ST.Z.month && (T.follow || []).some((i) => P(i) && P(i).hh === h.i) ? ST.Z.month(T, h, T.day) : null; if (!o || o.none) return '';
    return ST.LOOK.label('The kitchen-table month') + '<div class="card monthcard">' + kv('Coming in, ' + MONTHS[o.m], esc(ST.cash(o.inc, T.day))) + o.lines.map((r) => kv(esc(r[1]), esc(ST.cash(r[2], T.day)))).join('') + '<p class="ctext ink">' + esc(o.left >= 0 ? 'That leaves ' + ST.cash(o.left, T.day) + '.' : 'That is ' + ST.cash(-o.left, T.day) + ' more than came in.') + '</p>' + (o.bill ? '<p class="ctext">' + esc(ST.text(T.ei[o.bill])) + '</p>' : '') + (o.short ? btn('event', o.short, 'strainwhy', 'The month that came up short') : '') + '</div>';
  };
  // The kitchen table, on a short month's page (D90).
  UI.shortCard = (A, e) => { const o = W.shortRows(e); return ST.LOOK.label('At the kitchen table') + '<div class="card shortcard">' + kv('In the bank', esc(o.bank)) + kv('The month’s bills', esc(o.bills)) + (o.left ? '<p class="ctext">' + esc(o.left) + '</p>' : '') + (o.other ? '<p class="ctext">' + esc(o.other) + '</p>' : '') + (o.cost ? '<p class="ctext ink">' + esc(o.cost) + '</p>' : '') + '</div>'; };
  UI.lateCard = (A, l) => { const T = ST.T, lp = l.biz && l.biz.lp, e = lp ? T.ei[lp[0]] : null; return !e || l.biz.closed || T.day - lp[1] > 60 ? '' : '<div class="card"><p class="ctext ink">' + (T.day < lp[2] ? 'Paychecks here are late. The money is promised for ' + esc(ST.dateStr(lp[2])) + '.' : 'Paychecks here came a week late on ' + esc(ST.dateStr(lp[2])) + '.') + '</p>' + btn('event', e.i, 'strainwhy', 'Why') + '</div>'; };
  UI.payCard = (A, l) => UI.lateCard(A, l) + payMind(l);
  const payMind = (l) => { const y = ST.payroll(l), o = l.own >= 0 ? P(l.own) : null; return y && o ? '<div class="card secret-card"><span class="tag sec">Only you know</span><p class="ctext ink">' + esc('On ' + o.fn + '’s mind: ' + W.payLine(y).replace(/^P/, 'p')) + '</p>' + (l.biz.cut ? '<p class="ctext">Everybody has a day less a week until the money is back.</p>' : '') + '</div>' : l.biz.cut && !l.biz.closed ? '<div class="card"><p class="ctext">Everybody here has worked a day less a week since ' + esc(ST.dateStr(l.biz.cut)) + '.</p></div>' : ''; };
  UI.yearCard = (A, l, y) => { const o = ST.Z.storeYear(l, y); return o ? ST.LOOK.label('The year at ' + ST.plName(l)) + '<div class="card yrcard"><div class="ctitle">' + o.y + '</div>' + o.t.map((x) => '<p class="ctext">' + esc(x) + '</p>').join('') + '<p class="ctext">' + btn('person', o.id, 'nm', esc(ST.full(P(o.id)))) + '</p></div>' : ''; };
  // In the first two weeks of January, the shops you follow (Today).
  UI.storeYears = (A) => { const c = ST.ymd(A.now().day); return c.m === 0 && c.d >= 2 && c.d <= 14 ? W.folShops().map((l) => UI.yearCard(A, l, c.y - 1)).join('') : ''; };
  // What a wedding or a funeral ordered in town (D72).
  UI.ordCard = (A, e) => { const L = (e.x && e.x.ord) || []; return L.length ? ST.LOOK.label('Ordered in town') + '<div class="card">' + L.map((r) => btn('place', r[0], 'kv', '<span>' + esc(W.ordLine(e, r)) + '<br><span class="muted">' + esc(cap(ST.plName(ST.T.L[r[0]], e.d))) + (P(r[3]) ? ', by ' + esc(P(r[3]).fn) : '') + '</span></span><b>' + ST.cash(r[2], e.d) + '</b>')).join('') + '</div>' : ''; };
  // The till tape: the lines of ST.Z.till, the newest first today and in order on a day gone by. Today it stops at this hour.
  const minOf = (x, day) => 5 * Math.floor((x.k === 'reg' ? ST.hashK(ST.T.seed, x.id, 'usualmin') : ST.hashK(ST.T.seed, x.id, x.h, day, 'tillmin')) * 12);
  UI.tillCard = (A, l) => {
    const T = ST.T, now = A.now(), V = A.V, LOOK = ST.LOOK, pick = W.dayPick({ b: 0, arr: l.biz.open }, now.day), off = V.sday && V.sday[0] === l.i ? V.sday[1] : 0, sel = pick.find((x) => x[0] === off) || pick[0]; if (!sel) return '';
    const day = sel[2], today = day === now.day, o = ST.Z.till(l, day), $ = (v) => ST.cash(v, day, true), at = now.hour * 60 + (now.min || 0); let h = LOOK.label('The till') + (pick.length > 1 ? LOOK.chips(pick.map((x) => [l.i + ':' + x[0], x[1]]), l.i + ':' + sel[0], 'spick', 'slide scrollx fade-r') : '');
    if (o.shut) return h + '<div class="note">' + (today ? 'Closed today' : 'Closed that day') + '. Nothing on the tape.</div>' + (o.lines.length ? '<div class="list">' + o.lines.filter((x) => !today || x.h * 60 <= at).map((x) => UI.erow(T.ei[x.ev], now)).join('') + '</div>' : '');
    // (Today: the part of the day that is going on counts as far as it has got.)
    const lines = !today ? o.lines : o.lines.map((x) => { if (x.k !== 'rest' || x.h * 60 >= at || x.to * 60 - 1 <= at) return x; const f = (at - x.h * 60) / ((x.to - x.h) * 60), n = Math.floor(x.n * f + 0.35); return n < 1 ? null : Object.assign({}, x, { v: Math.round(x.v / x.n * n * 100) / 100, n: n, now: 1 }); }).filter(Boolean);
    const out = o.out.filter((x) => !today || x[1] <= now.hour).map((x) => x[0]), L = lines.map((x) => ({ x: x, m: x.now ? at : x.k === 'rest' ? x.to * 60 - 1 : x.h * 60 + (x.k === 'ev' || x.k === 'del' || x.k === 'to' || x.k === 'ord' ? 0 : minOf(x, day)) })).filter((r) => !today || r.m <= at).sort((a, b) => a.m - b.m);
    const sum = L.reduce((a, r) => a + r.x.v, 0), n = L.reduce((a, r) => a + (r.x.k === 'rest' ? r.x.n : r.x.id >= 0 && r.x.k !== 'del' ? 1 : 0), 0); if (today) L.reverse();
    const who = o.behind.filter((x) => P(x.id));
    h += '<div class="card"><div class="ctitle">' + (sum > 0 ? $(sum) + (today ? ' so far' : '') : 'Nothing yet') + '</div>' + kv(today ? 'Come through so far' : 'Came through', n ? ST.num(n) + (n === 1 ? ' customer' : ' customers') : 'Nobody') + (who.length ? kv('Behind the counter', names(who, (x) => btn('person', x.id, 'nm', esc(P(x.id).fn)))) : '') + (out.length ? kv('Out of', esc(cap(ST.list(out)))) : '')
      + '<p class="hint" style="padding:0">' + (o.first ? 'Its first weeks: only the people we know about, till the first month is in the books.' : 'A day’s share of what the books say it takes in a month.') + '</p></div>';
    const row = (r) => {
      const x = r.x, t = ST.clock(Math.floor(r.m / 60) % 24, r.m % 60);
      if (x.k === 'ev') return UI.erow(T.ei[x.ev], now);
      if (x.k === 'rest') return kv(esc(cap(String(W.numw(x.n)).toLowerCase())) + (x.n === 1 ? ' more customer' : ' more customers') + '<br><span class="muted">' + ST.clock(x.h) + ' to ' + (x.now ? 'now' : x.to === 24 ? 'midnight' : ST.clock(x.to % 24)) + '</span>', $(x.v));
      if (x.k === 'del') return kv(esc(cap(x.t)) + ' came in<br><span class="muted">' + t + ', ' + (x.from >= 0 ? 'from ' + esc(ST.plName(T.L[x.from])) : 'on the truck from Milford') + (x.by ? ', with ' + esc(x.by) : '') + '</span>', '');
      if (x.k === 'ord') return btn('event', x.ev, 'kv', '<span>' + esc(x.t) + '<br><span class="muted">' + t + (P(x.by) ? ', ' + esc(P(x.by).fn) : '') + '</span></span><b>' + $(x.v) + '</b>');
      if (x.k === 'to') return btn('place', x.pl, 'kv', '<span>' + esc(cap(ST.plName(T.L[x.pl]))) + '<br><span class="muted">' + t + ', ' + esc(x.t) + '</span></span><b>' + $(x.v) + '</b>');
      const p = P(x.id), c = who.some((w) => w.id !== x.id && w.from <= x.h && w.to > x.h); return btn(c ? 'counter' : 'person', c ? l.i + ':' + day + ':' + x.id + ':' + x.h : x.id, 'kv', '<span>' + esc(ST.full(p)) + (x.k === 'reg' ? ' <span class="tag">the usual</span>' : '') + '<br><span class="muted">' + t + ', ' + esc(x.t) + '</span></span><b>' + (x.v > 0 ? $(x.v) : '') + '</b>');
    };
    const c = UI.lim(A, 24); return h + (L.length ? '<div class="list till">' + L.slice(0, c).map(row).join('') + '</div>' + UI.moreBtn(A, L.length, 24, 'lines') : '');
  };
  // The regulars: what each always has, when, since when, and who has it ready.
  const regsTab = (A, l) => UI.storesCard(A, l) + regs0(A, l);
  const regs0 = (A, l) => {
    const T = ST.T, R = W.regulars(l), n = UI.lim(A, 14); let o = '';
    if (!ST.SERVES[l.k]) o = UI.PL.regulars(A, l);
    else {
      o = UI.PL.regulars(A, l, true);
      // Who knows their orders, said once over the list and not on every line of it.
      const by = {}, K = []; R.forEach((x) => { const s = ST.knowsOrder(x.p, l); if (s) { if (!by[s.id]) K.push(by[s.id] = { s: s, n: 0, p: x.p }); by[s.id].n++; } });
      if (K.length) o += '<div class="card flat"><p class="ctext">' + K.map((k) => btn('person', k.s.id, 'nm', esc(k.s.fn)) + (k.n === 1 ? ' knows what ' + esc(k.p.fn) + ' has and starts it when ' + ST.pro(k.p, 'he') + ' comes through the door.' : ' knows what ' + W.numw(k.n).toLowerCase() + ' of them have and starts it when they come through the door.')).join(' ') + '</p></div>';
      if (R.length) o += ST.LOOK.label('Regulars', R.length) + '<div class="list boxed regs">' + R.slice(0, n).map((x) => { const p = x.p, r = ST.X.rtAt(p, l.i), u = ST.usual(p, l, r[2]), s = ST.knowsOrder(p, l); return ST.LOOK.row({ act: 'person', arg: p.id, face: ST.LOOK.face(p, 40), title: esc(ST.full(p)), sub: esc(cap(u.w)) + ', ' + ST.menuCash(u.px, T.day, l.biz.pr) + (u.why === 'tight' ? '. Nothing else these days' : '') + '<br>' + esc(x.when) + ', ' + W.atMin(p, r[2]) + ', since ' + x.since + (s ? '<br>' + esc(s.fn) + ' knows it' : '') }); }).join('') + '</div>' + UI.moreBtn(A, R.length, 14, 'people');
    }
    return o || '<div class="note">No regulars yet. People come and go.</div>';
  };
  // Who works here, and the week's shifts.
  const WDS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], hrW = (a, z) => ST.clock(a).replace(/ [ap]m$/, (m) => ((a < 12) === (z < 12) ? '' : m)) + ' to ' + (z >= 24 ? (z === 24 ? 'midnight' : ST.clock(z % 24)) : ST.clock(z));
  const staffTab = (A, l) => {
    const T = ST.T, day = A.now().day, own = l.own >= 0 ? P(l.own) : null; let o = own ? ST.LOOK.label('Runs it') + '<div class="list boxed">' + ST.LOOK.row({ act: 'person', arg: own.id, face: ST.LOOK.face(own, 40), title: esc(ST.full(own)), sub: own.job && own.job.pl === l.i ? 'Since ' + ST.year(own.job.since) : 'The owner' }) + '</div>' : '<div class="note">Run by an outside company.</div>';
    o += UI.PL.staff(A, l) + ST.LOOK.label('The week’s shifts') + '<div class="card">';
    for (let n = 0; n < 7; n++) { const d = day + n, h = ST.shopHours(T, l, d), r = h ? ST.roster(T, l, d) : []; o += kv(n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : WDS[ST.ymd(d).dow], !h ? 'Closed' : r.length ? r.filter((x) => P(x.id)).map((x) => btn('person', x.id, 'nm', esc(P(x.id).fn)) + ' ' + hrW(x.from, x.to)).join('<br>') : 'Nobody on'); }
    return o + '</div>';
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
