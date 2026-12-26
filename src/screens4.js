// Small Town: the pages for what isn't a person (S13-A: an animal). Display only: never rolls the dice, never writes the town.
(function (ST) {
  'use strict';
  const P = ST.P, UI = ST.UI, W = ST.W, esc = UI.esc;
  const btn = (act, arg, cls, inner, label) => '<button type="button" class="' + cls + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' + inner + '</button>';
  const kv = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>';
  const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());
  // An animal's face, the size of a person's.
  const aface = ST.UI.animalFace = (a, size) => '<span class="face noring' + (a.d || a.hh < -1 ? ' gone' : '') + '" style="--sz:' + size + 'px;--mood:transparent">' + ST.Faces.animal(a, size) + '</span>';
  const ageW = (a) => { const n = ST.animalAge(a); return n < 1 ? 'A ' + ST.animalKind(a) : n + (n === 1 ? ' year old' : ' years old'); };
  // A row: the face, the name, "9, yellow lab mix", and one thing about it now.
  const arow = (a, sub) => ST.LOOK.row({ act: 'animal', arg: a.i, face: aface(a, 40), title: esc(a.n || 'A stray'), sub: esc((ST.animalAge(a) < 1 ? cap(ST.animalKind(a)) : ST.animalAge(a)) + ', ' + ST.breedW(a) + (sub ? ' · ' + sub : '')) });
  UI.animalRow = arow;
  // The animals of a household (its page).
  UI.animalsCard = (A, h) => { const L = ST.petsOf(h); return L.length ? ST.LOOK.label('Animals', L.length > 1 ? L.length : null) + '<div class="list boxed">' + L.map((a) => arow(a, W.animalNow(a))).join('') + '</div>' : ''; };
  // On a person's Now tab: the animals at home, whose favorite they are said first, and one they still miss.
  UI.petRows = (A, p) => {
    const h = ST.HH(p); if (!h) return ''; const fav = W.favOfPets(p), L = ST.petsOf(h).slice().sort((a, b) => (fav.indexOf(b) >= 0 ? 1 : 0) - (fav.indexOf(a) >= 0 ? 1 : 0)), m = W.missesPet(p); if (!L.length && !m) return '';
    return ST.LOOK.label('Animals at home') + '<div class="list boxed">' + L.slice(0, 4).map((a) => arow(a, fav.indexOf(a) >= 0 ? a.n + '’s favorite person is ' + p.fn : '')).join('') + (m ? ST.LOOK.row({ act: m.i >= 0 ? 'animal' : 'hh', arg: m.i >= 0 ? m.i : h.i, icon: 'heart', title: esc(m.t), sub: esc(m.sub) }) : '') + '</div>';
  };

  // ---------- one animal ----------
  UI.animal = (A) => {
    W.use(A); const T = ST.T, LOOK = ST.LOOK, a = ST.animal(+A.V.arg), label = LOOK.label;
    if (!a) return LOOK.topbar({ back: true, eye: 'Animals', title: 'Forgotten' }) + '<div class="note">It was a long time ago. Nobody keeps a page for this one anymore.</div>';
    const h = a.hh >= 0 ? T.H[a.hh] : null, gone = !!a.d || a.hh < -1, He = ST.apro(a, 'He'), now = W.animalNow(a);
    let o = LOOK.topbar({ back: true, eye: (a.d ? ST.year(a.b) + ' to ' + ST.year(a.d) : ageW(a)) + ' · ' + cap(ST.breedW(a)), title: a.n || 'A stray', small: (a.n || '').length > 12 });
    o += '<div class="ph">' + aface(a, 104) + (now ? '<div class="sub">' + esc(now) + '.</div>' : '') + (a.n ? '<div class="sub faint">' + esc(cap(ST.petFrom(a) || 'nobody remembers how ' + ST.apro(a, 'he') + ' came')) + '</div>' : '') + '</div>';
    if (h && !gone) o += '<div class="list boxed">' + LOOK.row({ act: 'hh', arg: h.i, icon: 'home', title: 'Lives with the ' + esc(ST.hhName(h)) + ' household', sub: h.pl >= 0 ? esc(ST.plName(T.L[h.pl]).replace(/^./, (c) => c.toUpperCase())) + ' on ' + esc(T.L[h.pl].st) : '' }) + '</div>';
    // What it is like, and its body as anyone could see it.
    o += label('What ' + ST.apro(a, 'he') + (gone ? ' was' : '’s') + ' like') + '<div class="card">' + kv('Temper', esc(cap(W.temper(a)))) + (gone ? '' : W.animalBody(a).map((x) => kv(esc(x[0]), esc(x[1]))).join('')) + '</div>';
    // The people it loves, the most first (D45). The dead and the gone keep only the one.
    const bo = a.bo.filter((b) => P(b[0]) && b[1] > 5).slice().sort((x, y) => y[1] - x[1]), fav = ST.favOf(a);
    if (bo.length) o += label(gone ? He + ' loved best' : 'Who ' + ST.apro(a, 'he') + ' loves') + '<div class="list boxed">' + bo.slice(0, gone ? 1 : 4).map((b) => { const p = P(b[0]); return LOOK.row({ act: 'person', arg: p.id, face: LOOK.face(p, 40, { ring: false }), title: esc(ST.full(p)), sub: esc((b[0] === fav && !gone ? 'The favorite. ' : '') + (gone ? 'Nobody else came close' : W.bondWord(b[1]))) + (b[0] === fav && a.pn && !gone ? '. ' + He + ' still waits' : '') }); }).join('') + '</div>';
    // Family, as far as anyone knows (a mother from a farm litter), and its young still on record.
    const ma = a.ma >= 0 ? ST.animal(a.ma) : null, pups = T.A.filter((x) => x.ma === a.i || x.pa === a.i);
    if (ma || pups.length) o += label('Family') + '<div class="list boxed">' + (ma ? arow(ma, 'mother') : '') + pups.slice(0, 6).map((x) => arow(x, x.sx === 'm' ? 'son' : 'daughter')).join('') + '</div>';
    // Its homes, first to last.
    const hx = a.hx.filter((x) => x[0] >= 0 || x[0] === -1); if (hx.length > 1) o += label('Homes') + '<div class="card">' + hx.map((x) => { const q = x[0] >= 0 ? T.H[x[0]] : null, m = q && !q.gone && q.m.length ? 'The ' + ST.hhName(q) + ' household' : q ? (T.P.find((p) => p.hh === q.i) ? 'The ' + ST.hhName(q) + ' household' : 'A family that isn’t here anymore') : 'On ' + ST.apro(a, 'his') + ' own'; return kv('Since ' + ST.year(x[1]), esc(m)); }).join('') + '</div>';
    // What is on record about it, the newest first.
    const evs = T.E.filter((e) => e.x && e.x.an === a.i && ST.visible(e, A.now())).slice(-12).reverse();
    if (evs.length) o += label('On record') + '<div class="list">' + evs.map((e) => UI.erow(e, A.now(), true)).join('') + '</div>';
    return o;
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
