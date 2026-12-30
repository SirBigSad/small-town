// Small Town: the town itself. Each day's step, weather, money, businesses, the mill, the school and its team,
// the council and its votes, elections, holidays, disasters, the outside world, and saving.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, rnd = ST.rnd, ri = ST.ri, pick = ST.pick, ch = ST.ch, clamp = ST.clamp, P = ST.P, here = ST.here, HH = ST.HH, ev = ST.ev;
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const why = (p, k) => (p.why[k] != null ? p.why[k] : -1);
  const find = (k) => ST.T.L.find((l) => l.k === k);
  const adultsHere = () => ST.T.live.map(P).filter((p) => age(p) >= 18);

  // ---------- weather ----------
  // Tomorrow is decided a day early (S4-A, R5): each day takes the weather rolled yesterday (T.wxn), then rolls the next
  // day's from it, so the town (and Today's "Tomorrow" line) knows tomorrow for sure. Every past day is one letter in
  // T.wxl (the last 400 days; ST.wxOn in sim8.js reads it). Freezing rain comes from the same roll as the wet day: a
  // wet day in December to February with a high of 30 to 36. The rare bad days (flood, blizzard, tornado) still roll on
  // the day itself, from today's values.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const ICE = 0.3;
  const rollDay = (w, d) => {
    const c = ST.ymd(d), mean = 52 + ST.wyBias(ST.T, c.y) + 24 * Math.sin(2 * Math.PI * (c.doy - 110) / 365);
    const a = (w.a || 0) * 0.7 + (rnd() - 0.5) * 16, hi = Math.round(mean + 9 + a), lo = Math.round(mean - 9 + a * 0.8);
    const pw = (w.wet ? 0.5 : 0.22 + (c.m >= 2 && c.m <= 5 ? 0.08 : 0)) + 0.07 * ST.wyWet(ST.T), r = rnd(), wet = r < pw;
    const ice = wet && (c.m === 11 || c.m <= 1) && hi >= 30 && hi <= 36 && r < pw * ICE;
    const k = wet ? (ice ? 'ice' : hi < 35 ? 'snow' : c.m >= 4 && c.m <= 8 && ch(0.3) ? 'storm' : 'rain') : ch(0.08) ? 'fog' : ch(0.4) ? 'cloud' : 'clear';
    const fall = k === 'snow' ? 1 + ri(5) : 0;
    return { a: a, hi: hi, lo: lo, wet: wet ? (w.wet || 0) + 1 : 0, k: k, snow: k === 'snow' ? (w.snow || 0) + fall : Math.max(0, (w.snow || 0) - (hi > 34 && k !== 'ice' ? 3 : 0)), sf: k === 'snow' ? (w.k === 'snow' ? w.sf || 0 : 0) + fall : 0, f: fall };
  };
  ST.rollDay = rollDay;
  function weather() {
    const T = ST.T, C = ST.C, w = T.wx;
    if (!T.wxn || T.wxn.d !== C.day) { const n = rollDay(w, C.day); n.d = C.day; ST.kset(T, 'wxn').wxn = n; } // (a town from before S4: today is rolled as before)
    const t = T.wxn; w.a = t.a; w.hi = t.hi; w.lo = t.lo; w.wet = t.wet; w.k = t.k; w.snow = t.snow; w.sf = t.sf;
    const n = rollDay(w, C.day + 1); n.d = C.day + 1; ST.kset(T, 'wxn').wxn = n;
    let l = (T.wxl || '') + ST.wxChar(w); if (l.length > 400) l = l.slice(l.length - 400); T.wxl = l; ST.kset(T, 'wxd').wxd = C.day;
    ST.wxMark(w, t); // the year's sums and the town's records (S10-A, R71, sim12.js)
    // the rare bad days
    let bliz = false;
    if (w.wet >= 4 && C.m >= 2 && C.m <= 5 && (!T.lastFlood || C.day - T.lastFlood > 1100) && ch(ST.wyWet(T) > 0 ? 0.015 + 0.075 * ST.wyWet(T) : 0.01)) flood(); // (S10-A, R72: a wet year floods, a dry one hardly ever)
    else if (w.k === 'snow' && C.m !== 2 && ch(0.012) && (!T.lastBliz || C.day - T.lastBliz > 600)) { blizzard(); bliz = true; }
    else if (w.k === 'storm' && C.m >= 3 && C.m <= 5 && ch(0.0022)) tornado();
    else if (w.k === 'storm' && C.m >= 3 && C.m <= 7 && ch(1 / 30)) ST.hail(); // (hail or wind, S15-B, D96, sim17.js)
    if (w.k === 'storm' && T.wxl.charCodeAt(T.wxl.length - 2) !== 116) ST.storm(); // (the first day of it: a dog may bolt, S18-B, D53, sim15.js)
    // 16 inches or more, or a blizzard: the mill, the church and the shops close for the day (S4-A, T.flags.shut).
    if (bliz || (w.k === 'snow' && w.sf >= 16)) ST.shutDay(C.day);
  }
  function flood() {
    const T = ST.T, C = ST.C; T.lastFlood = C.day;
    // (S10-A, R72: in the wettest years the creek now and then goes over the levee: x.over.)
    const over = T.flags.levee && ST.wyWet(T) > 0.3 && ch(0.36), lv = over ? 0 : T.flags.levee;
    const e = ev('flood', [], { m: lv ? 3 : 5, c: [T.flags.levee || T.council.last.levee || -1], x: over ? { levee: 0, over: 1 } : { levee: lv ? 1 : 0 }, h: 4 });
    if (lv) { T.council.seats.map(P).forEach((p) => { p.rep = clamp(p.rep + 4, -100, 100); }); return; }
    const hit = T.H.filter((h) => !h.gone && h.pl >= 0 && (T.L[h.pl].z === 'creek' || T.L[h.pl].k === 'trailer'));
    const nay = T.council.last.levee && !over ? (T.ei[T.council.last.levee].x.nay || []).map(P).filter(here) : [];
    hit.forEach((h) => {
      ST.mv('h', h, 'out', null, 5000 + ri(8000), 'flood'); h.ten += 15;
      h.m.map(P).forEach((p) => { ST.mem(p, e, -3); nay.forEach((n) => { if (age(p) >= 18 && n.hh !== p.hh) { ST.bump1(p, n, -30, -35); p.why['grudge' + n.id] = e; } }); });
    });
    nay.forEach((n) => { n.rep = clamp(n.rep - 15, -100, 100); });
    const victims = hit.reduce((a, h) => a.concat(h.m.map(P)), []).filter((p) => age(p) < 12 || age(p) > 72);
    const heroes = adultsHere().filter((p) => age(p) < 60 && p.t[TR.nerve] < 45 && p.t[TR.kind] > 50);
    if (victims.length && heroes.length) {
      const v = pick(victims), hero = pick(heroes.filter((x) => x.hh !== v.hh).concat(heroes));
      if (ch(0.2)) ST.die(v, 'the flood', [e], 5);
      else { ev('rescue', [hero.id, v.id], { m: 3, c: [e], h: 5, f: 2 }); hero.rep = clamp(hero.rep + 25, -100, 100); HH(v) && HH(v).m.map(P).forEach((f) => ST.bump(f, hero, 35, 30)); }
    }
    T.live.map(P).forEach((p) => ST.mem(p, e, -2));
    if (!over && !T.council.issues.some((i) => i.k === 'levee')) ST.raise('levee', e);
    ST.floodLots(e); // what the water did to each house, and whether the town should buy them out (S10-A, R72)
    ST.todo(C.day + 12, 'fundraiser', { ev: e, hh: hit.map((h) => h.i) });
  }
  function blizzard() {
    const T = ST.T, C = ST.C; ST.kset(T, 'lastBliz').lastBliz = C.day;
    const e = ev('blizzard', [], { m: 3, x: { inches: 10 + ri(14) }, h: 2 });
    const alone = T.live.map(P).filter((p) => age(p) > 76 && HH(p) && HH(p).m.length === 1);
    alone.forEach((p) => {
      // The one who checks is first a kind neighbour (S1-A), then any kind grown-up who likes them, as before.
      const next = ST.nbAdults(p).filter((o) => ST.aff(o, p) > 5 && o.t[TR.kind] > 45);
      const nb = next.length ? next : adultsHere().filter((o) => o.hh !== p.hh && ST.aff(o, p) > 5 && o.t[TR.kind] > 45);
      if (nb.length && ch(0.8)) { const o = pick(nb); ST.bump(p, o, 14, 12); if (ch(0.4)) ev('help', [o.id, p.id], { m: 1, c: [e], x: { k: 'snow' } }); }
      else if (ch(0.12)) ST.die(p, 'the cold, alone in the house', [e]);
    });
    // Snowed in next to someone you have not spoken to in years: a shovel can end it.
    T.live.forEach((id) => { const p = T.P[id]; if (here(p) && age(p) >= 18) ST.feudThaw(p, e); });
  }
  function tornado() {
    const T = ST.T, C = ST.C; if (T.lastTor && C.day - T.lastTor > 0 && C.day - T.lastTor < 5000) return; ST.kset(T, 'lastTor').lastTor = C.day;
    const spots = T.L.filter((l) => l.k === 'home' && l.hh.length || (l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill' && l.k !== 'farm'));
    const n = 1 + ri(3), gone = [];
    for (let i = 0; i < n && spots.length; i++) gone.push(spots.splice(ri(spots.length), 1)[0]);
    const e = ev('tornado', [], { m: 5, x: { n: gone.length, siren: T.flags.siren ? 1 : 0, names: gone.map((l) => l.i) }, h: 17 });
    // The collection goes to the families who lost their houses, or to the owners of the places that were hit.
    // Families are looked up again after the storm: one staying with kin is then counted in the kin's household, and the
    // fundraiser keeps that family's share apart for them (see fundraiser).
    const hit = [], fams = [];
    gone.forEach((l) => { if (l.k === 'home') l.hh.forEach((i) => { T.H[i].m.forEach((id) => fams.push(id)); }); else if (l.own >= 0 && HH(P(l.own))) hit.push(HH(P(l.own)).i); });
    gone.forEach((l) => ruin(l, e, 'tornado', !T.flags.siren));
    fams.forEach((id) => { const p = P(id); if (p && here(p) && HH(p)) hit.push(HH(p).i); });
    T.live.map(P).forEach((p) => ST.mem(p, e, -2));
    if (!T.flags.siren && !T.council.issues.some((i) => i.k === 'siren')) ST.raise('siren', e);
    ST.todo(C.day + 10, 'fundraiser', { ev: e, hh: hit.filter((i, n) => hit.indexOf(i) === n) });
  }
  // A building is lost, to fire or wind.
  // h1: only that household's home burns (a trailer at the park, S2-C); the lot and its other households stay.
  function ruin(l, e, what, deadly, h1) {
    const T = ST.T, C = ST.C;
    if (l.k === 'home' || h1) {
      // A burned or flattened house stands empty (I35). The family stays with their closest kin in town, else in an
      // empty house, else at the motel, while the house is fixed: owners with the money (insured, or saved enough)
      // rebuild in four to eight months. The rest find another place and the lot is sold.
      const back = [];
      (h1 ? [h1] : l.hh.slice().map((id) => T.H[id])).forEach((h) => {
        const sp = T.ei[e] && T.ei[e].x && T.ei[e].x.sp; // seen early (S4-B, D2): half the damage, and less danger
        ST.mv('h', h, 'out', null, what === 'fire' ? ST.burned(e, h1 ? 3000 : 9000) : (h1 ? 3000 : 9000) * (sp ? 0.5 : 1), 'disaster'); h.m.map(P).forEach((p) => ST.mem(p, e, -3)); if (!sp && ST.photosLost) ST.photosLost('h' + h.i, e); if (!sp) ST.thingsLost(h, e); // (S11-C, S20-B)
        if (deadly && ch(sp ? 0.075 : 0.15)) { const v = P(pick(h.m)); ST.die(v, what === 'fire' ? 'the fire' : 'the tornado', [e]); if (!h.m.length) return; }
        if (h.gone) return;
        const head = ST.adults(h)[0] || P(h.m[0]), rebuild = !h1 && h.own && h.sav > -4000, fam = h.m.slice();
        const kin = adultsHere().filter((o) => o.hh !== h.i && HH(o) && HH(o).pl >= 0 && HH(o).pl !== l.i && ['parent', 'child', 'sibling'].indexOf(ST.kin(head, o)) >= 0).sort((a, b) => (ST.kin(head, a) === 'parent' ? 0 : 1) - (ST.kin(head, b) === 'parent' ? 0 : 1) || a.id - b.id)[0];
        const home = ST.vacantHome(head, Math.max(0, h.sav)); // (S3-B, I35: near family and work; the burned house still has them in it)
        const motel = rebuild ? T.L.find((x) => x.k === 'motel' && x.biz && !x.biz.closed) : null;
        let where = '', d, stay = null;
        // Staying with kin, they live in the kin's household for now; who they are, their savings and their animals are
        // kept with the plan to move back, and they leave together when the house is fixed.
        if (rebuild && kin) { const kh = HH(kin); stay = { m: h.m.slice(), kh: kh.i, sav: Math.max(0, h.sav), pets: h.an.slice() }; { const v = ST.carKept(h); if (v) stay.tv = v; } ST.anAll(h, kh); h.m.slice().map(P).forEach((p) => ST.joinHH(p, kh)); kh.ten += 10; where = 'kin'; }
        else if (rebuild && home && home !== l) { ST.settle(h, home); where = 'house'; }
        else if (rebuild && motel) { ST.settle(h, motel); where = 'motel'; }
        else if (home && home !== l) { if (h.own) ST.bankEnd(h, 'house'); h.own = 0; ST.settle(h, home); where = 'moved'; } // (the insurance pays off the mortgage, S3-B)
        else if (kin) { const kh = HH(kin); h.m.slice().map(P).forEach((p) => ST.joinHH(p, kh)); kh.ten += 15; where = 'joined'; }
        else { ST.leaveHH(h, 'after losing the house', [e]); return; }
        // The family feels the loss; the kin who take them in are named, but it is not their loss to carry.
        const x = { k: where, w: what, re: where === 'kin' || where === 'house' || where === 'motel' ? 1 : 0 };
        if ((where === 'house' || where === 'moved') && home.k !== 'home') x.ap = home.k;
        d = ev('displaced', [head.id].concat(kin && (where === 'kin' || where === 'joined') ? [kin.id] : []), { m: 2, c: [e], p: where === 'kin' || where === 'joined' ? HH(kin).pl : where === 'motel' ? motel.i : home ? home.i : -1, x: x });
        const feel = (p, f) => { if (!p) return; const m = (p.mem || []).find((x) => x[0] === d); if (m) m[1] = f; else ST.mem(p, d, f); };
        fam.forEach((id) => feel(P(id), -2)); if (kin && (where === 'kin' || where === 'joined')) feel(kin, 1);
        if (stay) { back.push(h.i); ST.todo(C.day + 120 + ri(121), 'rebuild', Object.assign({ h: h.i, l: l.i, ev: d }, stay)); }
        else if (where === 'house' || where === 'motel') { ST.kset(h, 'tmp').tmp = 1; h.own = 0; back.push(h.i); ST.todo(C.day + 120 + ri(121), 'rebuild', { h: h.i, l: l.i, ev: d }); if (where === 'motel') ST.roomIn(h, motel, 'fire', d); }
      });
      if (!h1 && !l.hh.length) { ST.lotIs(l, 'lot'); l.own = -1; l.b = 0; l.v = 0; ST.kdel(l, 'sale'); ST.kdel(l, 'sold'); ST.kset(l, 'ruin').ruin = { d: C.day, ev: e }; if (back.length) l.ruin.h = back; ST.nickLot(l, T.ei[e].k === 'tornado' ? 'storm' : 'burned'); ST.placesChanged(); }
    } else if (l.biz) {
      const lost = what === 'fire' ? ST.burned(e, 18000) : 18000; ST.mv('b', l, 'out', null, lost, 'disaster'); ST.X.dbAdd(l, 'o', lost);
      if (l.biz.cash < -6000) ST.closeBiz(l, [e], what);
    }
  }
  // The house is fixed: the family moves back in. If they are gone or broke up meanwhile, the lot goes up for sale.
  function rebuild(t) {
    const T = ST.T, h = T.H[t.h], l = T.L[t.l];
    if (!l || l.k !== 'lot' || !l.ruin) return;
    const left = (l.ruin.h || []).filter((i) => i !== t.h); if (left.length) l.ruin.h = left; else delete l.ruin.h;
    let nh = h;
    if (t.m) {
      // Back out of the kin's house: the ones still living there, with their savings and pets.
      // Anyone who joined the family while they stayed goes with them too: a baby born there, a new husband or wife, and
      // their children.
      const kh = T.H[t.kh], who = t.m.map(P).filter((p) => here(p) && p.hh === t.kh);
      if (!who.length || !who.some((p) => age(p) >= 18)) return;
      if (kh) {
        const ids = {}; who.forEach((p) => { ids[p.id] = 1; });
        for (let more = true; more;) {
          more = false;
          kh.m.forEach((id) => { const q = P(id); if (!q || ids[id] || !here(q)) return; if ((q.sp >= 0 && ids[q.sp]) || (age(q) < 18 && q.pa.some((x) => ids[x]))) { ids[id] = 1; who.push(q); more = true; } });
        }
      }
      nh = ST.mkHH(who);
      if (kh && !kh.gone) {
        const take = Math.max(0, Math.min(t.sav, kh.sav)); ST.mv('h', kh, 'h', nh, take, 'rebuilt');
        if (t.tv) ST.carBack(nh, t.tv); // (S20-C)
        kh.an.filter((i) => t.pets.indexOf(i) >= 0).forEach((i) => ST.anMove(ST.animal(i), nh));
      }
    } else if (!h || h.gone || !h.m.some((id) => here(P(id))) || !h.tmp) { if (h) ST.kdel(h, 'tmp'); return; }
    else ST.kdel(h, 'tmp');
    const was = l.was || [], wy = l.wy || []; ST.buildHome(nh, l); l.was = was; ST.kdel(l, 'ruin');
    // The rebuilt house keeps who lived there (S3-C), and its marks are gone with the old walls; the family coming back
    // goes on with the stay they had.
    { const n = l.wy || [], p0 = wy[wy.length - 1], n0 = n[0]; if (p0 && n0 && p0[0] === n0[0]) { p0[2] = 0; ST.kset(l, 'wy').wy = wy; } else ST.kset(l, 'wy').wy = wy.concat(n).slice(-8); }
    const head = ST.adults(nh)[0] || P(nh.m[0]), h2 = nh;
    ev('rebuilt', [head.id], { m: 2, c: [t.ev], p: l.i, f: 2 });
    h2.m.map(P).forEach((p) => { p.n[2] = Math.min(100, p.n[2] + 15); });
  }
  // A fire somewhere in town: a house seven times in ten, else a shop.
  function fire() {
    const T = ST.T;
    const homes = T.L.filter((l) => l.k === 'home' && l.hh.length), biz = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill');
    // (S3-C, R50: a house is picked by how run-down it is, one roll as before.)
    const l = ch(0.7) || !biz.length ? (ST.firePick ? ST.firePick(homes) : pick(homes)) : pick(biz); if (!l) return;
    fireAt(l);
  }
  // A fire at one lot (S2-C: refactored to take the lot, a cause and, for a trailer at the park, the one household whose
  // trailer burns, with the event that led to it and who is to blame: a meth lab, R43). Every roll in the same order as
  // before for a fire with no cause given.
  function fireAt(l, cause0, h1, cev, cook) {
    const T = ST.T;
    const who = h1 ? h1.m.filter((id) => age(P(id)) >= 18) : l.k === 'home' ? T.H[l.hh[0]].m.filter((id) => age(P(id)) >= 18) : l.own >= 0 ? [l.own] : [];
    const owner = who.length ? P(who[0]) : null;
    if (h1) {
      const e = ev('trailerfire', who.length ? who : h1.m.slice(), { m: 3, p: l.i, c: [cev], x: { cause: cause0 }, h: ri(24), f: -3 });
      ST.X.caseOpen('cook', e, cook ? cook.id : -1, -1, l.i);
      ST.fireBell(l, e);
      if (ST.X.fireCall(l, e)) { T.ei[e].x.saved = 1; return; }
      ruin(l, e, 'fire', ch(0.5), h1);
      if (!h1.gone && h1.m.length) ST.todo(ST.C.day + 9, 'fundraiser', { ev: e, hh: [h1.i] });
      return;
    }
    const foe = owner ? ST.feuds(owner).map((id) => P(+id)).filter(here)[0] : null;
    const insured = l.biz && l.biz.red >= 4 && owner && ch(0.3);
    // (S15-A, D95: what started it comes from the house itself, ST.fireWhy, sim17.js.)
    const dry = T.dr && ST.dryY(T) === ST.C.y && ST.C.m >= 5 && ST.C.m <= 9 && (l.k === 'home' || l.k === 'farm') && ch(0.5); // a grass fire in a drought (S10-A, R72)
    const why = insured || (foe && ch(0.35)) || dry ? null : ST.fireWhy(l), cause = why ? why.k : dry && !insured ? 'a grass fire' : 'suspicious';
    const fx = { cause: cause, name: l.n || '' }; if (l.k === 'home' && l.cd != null) fx.cd = Math.floor(l.cd);
    if (why && why.wy) fx.wy = why.wy;
    const e = ev('fire', who, { m: l.k === 'home' ? 3 : 4, p: l.i, c: cause === 'a grass fire' ? [ST.dryEv(T)] : why ? why.c : [], x: fx, h: ST.TEST.fireHr != null ? ST.TEST.fireHr : ri(24), f: -3 }); // (ST.TEST.fireHr: tests/real.js's forced night fire)
    // A fire in the small hours next to someone awake (S4-B, D2: the night shift, a baby, grief) is seen early: half the loss.
    if (ST.spotFire) ST.spotFire(l, e);
    ST.fireBell(l, e); // who the siren brings, and how fast (S15-A, D95, sim17.js)
    if (cause === 'suspicious' && foe && !insured) { const r = ST.rumor('arson', [foe.id], e, who, { unproven: 1 }); who.forEach((id) => { ST.bump1(P(id), foe, -30, -40); }); r.pub = 0; }
    if (cause === 'suspicious') ST.X.caseOpen('arson', e, insured ? owner.id : ch(0.5) ? foe.id : -1, insured ? -1 : owner ? owner.id : -1, l.i);
    if (ST.X.fireCall(l, e)) { T.ei[e].x.saved = 1; return; }
    ruin(l, e, 'fire', l.k === 'home' && ch(0.5));
    if (l.k === 'home' || l.k === 'lot') ST.todo(ST.C.day + 9, 'fundraiser', { ev: e, hh: who.length && P(who[0]) && HH(P(who[0])) ? [HH(P(who[0])).i] : [] });
  }
  ST.fireAt = fireAt;
  function fundraiser(t) {
    const T = ST.T, church = find('church'), hs = (t.hh || []).map((i) => T.H[i]).filter((h) => h && !h.gone);
    if (!hs.length) return; // nobody left here to give it to
    const pastor = church ? church.biz.staff.map(P).find((p) => p.job.role === 'pastor') : null;
    // The collection plate, and on top of it the people who gave the most: the kind, the comfortable, and the ones
    // close to the families. Every dollar reaches the families, and they remember who gave.
    const fam = {}; hs.forEach((h) => h.m.forEach((id) => { fam[id] = 1; }));
    const heads = hs.map((h) => ST.adults(h)[0]).filter((p) => p);
    const pool = adultsHere().filter((p) => !fam[p.id] && HH(p) && HH(p).sav > 8000 && p.t[TR.kind] > 45);
    const givers = ST.X.ranked(pool, (p) => p.t[TR.kind] / 2 + Math.min(30, HH(p).sav / 2000) + heads.reduce((a, q) => Math.max(a, ST.aff(p, q) / 2), 0), 30).slice(0, 4);
    let gifts = 0; const gave = givers.map((p) => { const g = Math.min(2500, 300 + Math.round(HH(p).sav * 0.03 / 100) * 100); ST.mv('h', HH(p), 'out', null, g, 'fundraiser'); gifts += g; return [p, g]; });
    const amt = (900 + ri(40) * 100) * Math.max(1, Math.min(4, hs.length)) + gifts;
    const top = gave.slice().sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0];
    const e = ev('fundraiser', (pastor ? [pastor.id] : []).concat(givers.map((p) => p.id).filter((id) => !pastor || id !== pastor.id)), { m: 2, c: [t.ev], p: church ? church.i : -1, x: { amt: amt, hh: hs.map((h) => h.i), top: top ? top[0].id : -1, g: givers.length }, f: 2 });
    hs.forEach((h) => {
      ST.mv('in', null, 'h', h, Math.round(amt / hs.length), 'fundraiser');
      // A family staying with kin is counted in the kin's household for now; their share is kept for them, and goes with
      // them when they move back into the fixed house.
      T.todo.forEach((t2) => { if (t2.k === 'rebuild' && t2.m && t2.kh === h.i) t2.sav += Math.round(amt / hs.length); }); // mv-ok: a note on the to-do of what the family may take back, not money held
      h.m.map(P).forEach((p) => {
        p.n[2] = Math.min(100, p.n[2] + 20); ST.mem(p, e, 2);
        if (age(p) >= 16) givers.forEach((g) => { ST.bump1(p, g, 12, 10); ST.X.owe(g, p); });
      });
    });
  }

  // ---------- money ----------
  function econ() {
    const T = ST.T, C = ST.C, E = T.econ;
    if (E.rec) { if (C.day >= E.until) { ev('recovery', [], { m: 3, c: [E.rec] }); E.rec = 0; } }
    // Hard times follow the country's years (R67): in a year like 1980 about one month in 32, in a good year one in 640,
    // in an ordinary one one in 800 (halved in S1.2's review, so even a town with few recessions has them in hard years). About as many as before (five in sixty years), and four in five start in or next to
    // a bad year for the country. (The plan's 3x and 0.5x on the old one in 115 gave a third more of them, with only
    // three in five near a bad year; tuned for PLAN 1.9's two thirds and the savings range.)
    else if (ch((1 / 160) * (ST.WY(C.y).econ < 0 ? 1 - 4 * ST.WY(C.y).econ : ST.WY(C.y).econ > 0 ? 0.5 * (1 - ST.WY(C.y).econ) : 0.2)) && C.y > T.founded + 4) { E.rec = ev('recession', [], { m: 4 }); E.until = C.day + 380 + ri(560); E.depth = 0.7 + rnd() * 0.14; }
    E.x = clamp(E.x + ((E.rec ? E.depth : 1.02) - E.x) * 0.16 + (rnd() - 0.5) * 0.03, 0.6, 1.15);
  }
  // What is hurting a business right now. The resolution against the bypass is not the bypass, a permit is not a store,
  // and a drought only counts the year it happened and the year after.
  const hardCause = (pl) => { const T = ST.T, F = T.flags; return [T.econ.rec || -1, ST.lockHit(T, pl), F.bypassOpen && ['diner', 'garage', 'motel', 'cafe', 'bar'].indexOf(pl.k) >= 0 ? F.bypassOpen : -1, F.dollarOpen && ['grocery', 'hardware', 'thrift', 'pharmacy'].indexOf(pl.k) >= 0 && T.L.some((l) => l.k === 'dollar' && l.biz && !l.biz.closed) ? F.dollarOpen : -1, F.millClosed || -1, F.bigbox > 1 && ['grocery', 'hardware', 'thrift', 'pharmacy'].indexOf(pl.k) >= 0 && T.ei[F.bigbox] && ST.C.day - T.ei[F.bigbox].d < 9000 ? F.bigbox : -1, pl.k === 'farm' && ST.dryY(T) >= ST.C.y - 1 ? ST.dryEv(T) : -1, T.war && (T.war.a === pl.i || T.war.b === pl.i) ? T.war.ev : -1]; };
  ST.hardCause = hardCause;
  const KTRADE = 1.03;
  function businesses() {
    const T = ST.T, C = ST.C, pop = T.live.length;
    T.L.forEach((pl) => {
      const b = pl.biz; if (!b || b.pub || b.closed || pl.k === 'mill' || (pl.i * 11) % 28 + 1 !== C.d) return;
      const def = D.BIZ[pl.k], owner = pl.own >= 0 ? P(pl.own) : null;
      let wages = 0, avg = 0; b.staff.forEach((id) => { wages += ST.wage(P(id)); }); def.roles.forEach((r) => { avg += D.WAGE[r]; }); avg /= def.roles.length;
      // (S14-A, D60: the costs are the wages and the upkeep; the owner lives on a share of what is left, never a fixed pay.)
      const need = Math.round(wages + def.up), living = owner ? 2000 : 0, ref = avg * b.cap + def.up + 2000;
      // Trade comes from what households actually spend here, plus whatever comes in from outside.
      let f = (pl.k === 'farm' ? 1.07 * T.econ.x : KTRADE * ST.X.trade(pl)) * (0.86 + 0.28 * b.q / 100) * (0.9 + rnd() * 0.2);
      if (pl.k !== 'farm' && b.staff.length) { let js = 0; b.staff.forEach((id) => { js += P(id).js || 40; }); f *= 0.94 + (js / b.staff.length) / 800; }
      if (owner) f *= 0.97 + owner.rep / 800 - owner.drink * 0.04;
      if (pl.k === 'farm') f *= ST.herdTrade(T, pl, C, (C.m >= 8 && C.m <= 10 ? 1.7 : C.m <= 1 || C.m === 11 ? 0.6 : 0.95) * ST.dryFarm(T, C)); // (the crops by the season, the herd by its own: S21-C, D57, sim17.js)
      if (pl.k === 'trades') f *= 0.9; // (its jobs in town come on top, b.rin: S15-B, D82, sim17.js)
      f *= ST.eqX(pl); // its machines, the score in its window, a bar with no license (S19-B, D69, D70, sim16.js)
      f *= ST.menuX(pl); // the dish a cook is known for, or the one from a box (S14-B, D64, sim16.js)
      if (ST.summerAt(pl.i)) f *= 1.04; // a student on for the summer (S9-B, R62)
      const net = Math.round(ref * (0.5 + 0.5 * Math.min(1, b.cap ? b.staff.length / b.cap : 1)) * f) + ST.shelfMonth(pl) /* the runs on its shelves (S14-B, D62) */, frt = ST.freight(pl, net), profit = net - need - frt;
      ST.mv('in', null, 'b', pl, profit, 'trade');
      // The month's result counts what the shop sold outside the counter too (the hardware store's repair jobs, the
      // garage's truck work, b.rin from sim4), so a shop living on its repair jobs is not going under for years.
      const got = profit + (b.rin || 0); if (b.rin) ST.kset(b, 'rin').rin = 0;
      // What the owner takes home: a share of what the month left, and nothing when it left nothing (S14-A, D60, sim16.js).
      const draw = ST.ownerPay(pl, owner, got);
      // The shop's book (S1.5-B, D111; its own columns from S14-A): the goods it sold go in and out at cost, so the book
      // shows real sales and the till moves by the same dollars. No dice.
      ST.shopBook(pl, net, Math.round(wages), def.up, draw, owner, frt);
      ST.supMonth(pl, net); // its goods money goes to whoever in town it buys from (S14-B, D68)
      ST.menuMonth(pl, owner);
      if (D.TABK[pl.k]) ST.tabMonth(pl); // the families on the book (S19-A, D65, sim16.js)
      b.hist.push(Math.round(b.cash)); if (b.hist.length > 36) b.hist.shift();
      // A month that leaves the owner less than a living counts against the shop (with no owner, a month at a loss).
      b.red = got < living ? b.red + 1 : Math.max(0, b.red - 1);
      b.q = clamp(b.q + (owner ? (owner.t[TR.wit] - 50) / 120 : pl.chain ? (55 - b.q) / 60 : -0.3) + rnd() - 0.5, 10, 98);
      if (b.loan > 0 && b.cash > 6000) { const pay = Math.min(b.loan, 500); ST.mv('b', pl, 'out', null, pay, 'loanpay'); b.loan -= pay; ST.X.dbAdd(pl, 'o', pay, 'l', pay); ST.bankIn(pay); }
      // The owner's draw (S1.2-C): 60% goes home, the rest is what the owner spends away from town (or all of it, with nobody home).
      if (b.cash > 24000) { const take = Math.round((b.cash - 24000) * 0.5) + 600, home = owner && HH(owner) ? Math.round(take * 0.6) : 0; if (home) ST.mv('b', pl, 'h', HH(owner), home, 'draw'); ST.mv('b', pl, 'out', null, take - home, 'drawaway'); ST.X.dbAdd(pl, 'o', take, 't', take); }
      // (S14-A: the owner's share comes out of what is left, so a failing shop's till no longer runs down on its own: the
      // months without a living count as well as the till, for letting people go here and for giving up below.)
      if (b.red >= 3 && b.staff.length && ((b.cash < 0 && ch(0.5)) || (b.cash >= 0 && b.red >= 5 && pl.k !== 'farm' && ch(0.15)))) {
        const s = b.staff.map(P).sort((x, y) => y.job.since - x.job.since)[0];
        if (s.job.role !== 'owner') ST.lose(s, 'laidoff', hardCause(pl)); b.cap = Math.max(1, Math.min(b.cap - 1, b.staff.length));
      }
      const tn = b.tn && T.ei[b.tn[1]] ? b.tn[1] : -1; // the month that sent the owner home with nothing (S14-A)
      // (And an owner who drinks: it is in the trade above, f.)
      const hurt = () => hardCause(pl).concat([tn, owner && owner.drink >= 1 ? why(owner, 'drinking') : -1]);
      // Two years of months without a living in them, whatever is in the till: nobody carries it any longer. (Until the S18-S19
      // review a shop with three months of its costs put by could go on: a bar had, for 33 months.) It closes, and the closing says it was the red years (x.ry). Not a farm: its months run with the seasons, so
      // its count of bad months says little.
      if (pl.k !== 'farm' && b.red >= 24) ST.closeBiz(pl, hurt(), 'red', b.red);
      else if (b.cash < -14000 || (b.red >= 10 && b.cash < -4000) || (pl.k !== 'farm' && b.red >= 9 && ch(Math.min(0.16, 0.04 + (b.red - 9) * 0.012)))) {
        const oh = owner ? HH(owner) : null;
        if (b.cash >= 4000) ST.closeBiz(pl, hurt(), 'broke'); // (money in the till, but no living in it)
        else if (oh && oh.sav > 9000 && ch(0.6)) ST.mv('h', oh, 'b', pl, 7000, 'propup');
        // The bank will carry a shop that is worth saving, up to a point.
        // (S3-B, R49: the manager decides, X.bankAsk, sim7.js.)
        else if (owner && HH(owner) && (b.loan || 0) + ST.shopOwed(HH(owner)) < 16000 && b.q > 35 && owner.rep > -30 && ST.shopLoan(owner, pl, 8000, hardCause(pl).concat([b.ev, owner.why.biz]).find((x) => x != null && x > 0 && T.ei[x]) || -1, true)) { /* carried */ }
        else ST.closeBiz(pl, hurt(), 'broke');
      } else if (profit > 0 && b.cash > 14000 && b.red === 0 && b.cap < def.cap + 2 && ch(0.07)) b.cap++;
      if (pl.k === 'farm' && owner && !b.closed && pl.own === owner.id) { ST.farmMonth(pl, owner); if (!b.closed) ST.herdMonth(pl, pl.own === owner.id ? owner : null, net); } // what is owed on the land (S9-C, R52); the herd (S21-C, D57)
      if (owner && !b.closed && pl.k !== 'farm' && b.staff.length) ST.drawerMonth(pl, owner); // small amounts out of the drawer (S14-A, D67, sim16.js)
      if (!b.closed && pl.k !== 'farm') ST.eqMonth(pl, owner); // its machines, the inspector, and a payroll it can't meet (S19-B, D69, D70, D75, sim16.js)
      if (!owner && b.short) { ST.kdel(b, 'short'); if (b.sus) ST.kdel(b, 'sus'); } // (run by a company now: nobody counts the drawer)
    });
  }
  // The last event of a kind within so many days, or -1. (The mill's big turns come a few times in ten years.)
  const recentE = (T, k, days) => { const E = T.E, from = ST.C.day - days; for (let i = E.length - 1; i >= 0 && E[i].d >= from; i--) if (E[i].k === k) return E[i].i; return -1; };
  // Hard times just over, with trade not yet back where it was: the layoffs after them still come of them.
  const lateRec = (T) => { if (T.econ.x >= 0.95) return -1; const r = recentE(T, 'recovery', 730); return r > 0 && T.ei[r].c ? T.ei[r].c[0] : -1; };
  function mill() {
    const T = ST.T, C = ST.C, pl = T.L[T.millId], b = pl.biz, owner = pl.own >= 0 ? P(pl.own) : null;
    if (T.flags.millClosed) {
      if (C.day - T.ei[T.flags.millClosed].d > 700 && T.econ.x > 0.9 && ch(0.05)) {
        const rich = adultsHere().filter((p) => HH(p) && HH(p).sav > 30000 && p.t[TR.amb] > 55 && !(p.job && p.job.role === 'owner'))[0];
        const e = ev('millreopen', rich ? [rich.id] : [], { m: 5, c: [T.flags.millClosed], p: pl.i, f: 3 });
        ST.mv('in', null, 'b', pl, 60000, 'millopen'); // whoever reopens it starts it with what it had on its first day
        b.closed = 0; ST.placesChanged(); b.ord = 85; b.cap = 10; ST.kset(b, 'low').low = 0; ST.kset(b, 'mkt').mkt = 1; ST.kset(b, 'open2').open2 = C.day; ST.kset(b, 'sw').sw = 0; ST.kset(b, 'notice').notice = 0; millHush(b); ST.kset(b, 'rum').rum = -1; T.flags.millClosed = 0; T.flags.millShaky = 0;
        if (rich) { ST.mv('h', HH(rich), 'out', null, 25000, 'millbought'); ST.unhire(rich); rich.job = { pl: pl.i, role: 'owner', since: C.day }; rich.st = 'work'; pl.own = rich.id; T.flags.millCorp = 0; } else { pl.own = -1; T.flags.millCorp = e; }
        ST.millOpens(T, pl, e); const back = callBack(pl, e); if (back) (T.ei[e].x = T.ei[e].x || {}).back = back;
      }
      return;
    }
    if (b.laid && b.open2 && C.day - b.open2 > 730) ST.kdel(b, 'laid'); // two years on, the old hands are just people looking for work
    // On strike (S9-C, R54, sim11.js): nothing goes out of the gate, nobody is hired, moved or let go until it is over.
    if (b.stk) { ST.X.dbAdd(pl, 's', b.staff.length); b.hist.push(Math.round(b.ord)); if (b.hist.length > 36) b.hist.shift(); return; }
    // How much its customers buy (b.mkt, S22-A, D71, sim16.js), on top of good and bad times. gone: the event of a
    // customer it lost and has not made up for, or -1: the named reason for what follows.
    ST.millTrade(pl, b); const gone = ST.custGone(T, b), gx = (x) => { if (gone > 0) x.ci = T.ei[gone].x.ci; return x; };
    b.ord = clamp(b.ord + (100 * T.econ.x * b.mkt - b.ord) * 0.12 + (rnd() - 0.5) * 7 + (T.flags.taxOn && C.day - T.flags.taxOn < 900 ? 1.2 : 0), 40, 135);
    ST.kset(b, 'size').size = b.size || 1;
    const want = Math.round(26 * b.size * b.ord / 100 * (T.flags.millCorp ? 0.92 : 1));
    if (b.staff.length > want + 2 && ch(0.5)) {
      const cut = b.staff.map(P).filter((p) => p.job.role !== 'foreman').sort((x, y) => y.job.since - x.job.since).slice(0, b.staff.length - want);
      const e = ev('layoffs', owner ? [owner.id] : [], { m: cut.length >= 6 ? 4 : 3, p: pl.i, c: [gone, T.econ.rec || lateRec(T, C), T.flags.millCorp || -1], x: gx({ n: cut.length }), f: -1 });
      cut.forEach((p) => { ST.lose(p, 'laidoff', [e]); p.mv = clamp((p.mv || 0) - 25, -100, 100); if (owner) ST.bump1(p, owner, -10, -12); });
      b.cap = want; T.flags.millShaky = e;
      ST.strainLayoff(b, e); // a kind foreman made to hand out the slips carries it (S2-A, R15)
    } else b.cap = b.staff.length < want ? Math.min(want, b.staff.length + 3) : want;
    if (b.ord > 116 && b.size < 1.5 && ch(0.04)) { b.size += 0.12; const nl = ST.newMachine(T, b, 0); ev('expand', owner ? [owner.id] : [], { m: 3, p: pl.i, x: nl >= 0 ? { ln: nl } : undefined, c: [T.flags.taxOn && C.day - T.flags.taxOn < 900 && T.flags.taxbreak && T.ei[T.flags.taxbreak] ? T.flags.taxbreak : -1, recentE(T, 'recovery', 1461)], f: 2 }); T.flags.millShaky = 0; }
    // Short weeks: when orders fall off, the mill cuts everyone's hours before it cuts anyone. Mill families feel it
    // in their pay (sim4 hhMoney) until the orders come back.
    const hands = b.staff.map(P);
    if (!b.sw && b.ord < 74 && hands.length) ST.kset(b, 'sw').sw = ev('shortweeks', owner ? [owner.id] : [], { m: 3, p: pl.i, c: [gone, T.econ.rec || -1, T.flags.millShaky || -1], x: gx({ n: hands.length }), f: -2 });
    else if (b.sw && b.ord > 86) { ev('fullweeks', owner ? [owner.id] : [], { m: 2, p: pl.i, c: [b.sw], f: 2 }); ST.kset(b, 'sw').sw = 0; millHush(b); ST.kset(b, 'rum').rum = -1; }
    // And then the talk starts: somebody on the line heard the mill is closing. It goes round town like any other rumor.
    if (b.sw && !(b.rum >= 0) && hands.length && ch(0.25)) {
      const tell = ST.X.ranked(hands, (p) => p.t[TR.nosy], 40).slice(0, 3);
      const e = ev('millrumor', [tell[0].id], { m: 2, p: pl.i, c: [b.sw], x: { v: ri(4) } });
      ST.kset(b, 'rum').rum = ST.rumor('mill', [], e, tell.map((p) => p.id), { unproven: 1 }).i;
    }
    // A bad stretch has to last: months of low orders add up, good months only slowly undo them.
    ST.kset(b, 'low').low = b.ord < 67 ? (b.low || 0) + 1 : Math.max(0, (b.low || 0) - (b.ord > 85 ? 2 : 1));
    if (b.ord < 72 && !T.flags.taxOn && !T.council.issues.some((i) => i.k === 'taxbreak') && ch(0.3)) ST.raise('taxbreak', T.flags.millShaky || T.econ.rec || -1);
    // The notice goes up on the gate: sixty days. The council can still pass the tax break, or an order can still come in.
    if (b.low >= 9 && !b.notice && ch(0.12)) {
      const e = ST.kset(b, 'notice').notice = ev('millnotice', owner ? [owner.id] : [], { m: 4, p: pl.i, c: [gone, T.econ.rec || -1, T.flags.millShaky || -1, T.council.last.taxbreak || -1, b.sw || -1], x: gx({ n: hands.length }), f: -3 });
      ST.todo(C.day + 60, 'millshut', { ev: e });
      if (b.rum >= 0 && T.R[b.rum]) T.R[b.rum].x.unproven = 0;
      hands.forEach((p) => { p.mv = clamp((p.mv || 0) - 15, -100, 100); });
      // The tax break goes to the top of the council's next agenda.
      if (!T.flags.taxOn) { const is = T.council.issues.find((i) => i.k === 'taxbreak'); if (is) is.next = 0; else { delete (T.council.rest || {}).taxbreak; ST.raise('taxbreak', e); } }
    }
    // The mill's book (S1.5-B, D111): its hands' month of pay (a fifth less on short weeks, as at home) is what goes out;
    // what comes in is the orders, where orders at 100 just cover the pay. No dice.
    { let pay = 0; for (let i = 0; i < hands.length; i++) pay += ST.wage(hands[i]) * (b.sw ? 0.8 : 1); ST.X.dbAdd(pl, 's', hands.length, 'o', pay, 'i', pay * b.ord / 100); }
    if (ST.millShifts) ST.millShifts(pl, b); // how many shifts the orders keep running, and who works which (S4-B, sim8.js)
    if (ST.millDirt) ST.millDirt(pl, b); // the creek below the mill (S3-C, R56)
    ST.millUnion(pl, b); // trust coming back, a union vote, a contract, a strike (S9-C, R54, sim11.js)
    b.hist.push(Math.round(b.ord)); if (b.hist.length > 36) b.hist.shift();
  }
  // The closing talk is over: it stops spreading, and nobody goes on saying it is true.
  function millHush(b) { const r = b.rum >= 0 ? ST.T.R[b.rum] : null; if (r) r.dead = 1; }
  // Was this person put out of work by the mill closing? Each mill hand got their own 'laidoff' event, which cites it.
  const fromMill = (p, ce) => { if (!ce || p.why.jobless == null) return false; if (p.why.jobless === ce) return true; const e = ST.T.ei[p.why.jobless]; return !!(e && e.c && e.c.indexOf(ce) >= 0); };
  ST.fromMill = fromMill;
  // When the mill reopens, the first calls go to the people it laid off: anyone still out of work, and some who found
  // something else and would rather be back on the line.
  function callBack(pl, e) {
    const ids = pl.biz.laid || []; let n = 0;
    ids.forEach((id) => {
      const p = P(id); if (!p || !here(p) || p.jail || age(p) < 18 || age(p) >= 64 || pl.own === p.id) return;
      if (p.job && (p.job.role === 'owner' || SENIOR[p.job.role] || !ch(0.35))) return;
      const open = ST.rolesOpen(pl); if (!open.length) return;
      ST.hire(p, pl, open[0], e); n++;
      ev('hired', [p.id], { m: 2, p: pl.i, c: [e], x: { role: open[0], mo: 0, back: 1 }, f: 2 });
    });
    return n;
  }
  // The sixty days are up.
  function millShut(t) {
    const T = ST.T, C = ST.C, pl = T.L[T.millId], b = pl.biz, owner = pl.own >= 0 ? P(pl.own) : null;
    if (T.flags.millClosed || b.notice !== t.ev) return;
    ST.kset(b, 'notice').notice = 0; if (b.stk) ST.strikeShut();
    const tax = T.flags.taxOn && T.flags.taxbreak && T.ei[T.flags.taxbreak] && T.ei[T.flags.taxbreak].d > T.ei[t.ev].d ? T.flags.taxbreak : 0;
    if (tax || b.ord > 80) {
      ST.kset(b, 'low').low = 3;
      ev('millreprieve', owner ? [owner.id] : [], { m: 4, p: pl.i, c: [t.ev, tax || -1], x: { tax: tax ? 1 : 0 }, f: 3 });
      millHush(b); // the talk that it was closing turned out wrong, and people stop repeating it
      b.staff.map(P).forEach((p) => { p.mv = clamp((p.mv || 0) + 10, -100, 100); });
      return;
    }
    const e = ev('millclosed', owner ? [owner.id] : [], { m: 5, p: pl.i, c: [t.ev, T.econ.rec || -1, T.flags.millShaky || -1, T.council.last.taxbreak || -1], x: { n: b.staff.length, yrs: C.y - T.founded }, f: -3 });
    ST.kset(b, 'laid').laid = b.staff.slice(); // kept so the mill knows whom to call first if it ever reopens
    b.staff.slice().map(P).forEach((p) => ST.lose(p, 'closed', [e]));
    if (owner) { ST.unhire(owner); owner.st = 'jobless'; owner.jl = C.day; owner.why.jobless = e; owner.rep = clamp(owner.rep - 20, -100, 100); }
    // The mill's money goes with whoever owned it: home to a local owner, else back to the company (S1.2-C, m-closed-cash).
    { const c = b.cash, oh = owner ? HH(owner) : null; if (c > 0 && oh) ST.mv('b', pl, 'h', oh, c, 'closed'); else if (c) ST.mv('b', pl, 'out', null, c, 'closed'); }
    b.closed = C.day; ST.placesChanged(); ST.X.dbClose(pl); ST.kset(b, 'sw').sw = 0; ST.kset(b, 'cu').cu = []; ST.kset(b, 'cev').cev = e; ST.kset(b, 'union').union = 0; ST.kset(b, 'pay').pay = 1; pl.own = -1; T.flags.millClosed = e; T.live.map(P).forEach((p) => ST.mem(p, e, -3));
  }
  // Each year the mill stays shut, the paper counts what it has cost.
  function leanYear() {
    const T = ST.T, C = ST.C, ce = T.ei[T.flags.millClosed]; if (!ce) return;
    const yrs = Math.floor((C.day - ce.d) / 365); if (yrs < 1) return; // whole years since the gates shut, not calendar years
    let fams = 0; for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= ce.d; i--) { const e = T.E[i]; if (e.k === 'left' && e.x && e.x.fam && e.x.n > 1) fams++; }
    const idle = adultsHere().filter((p) => p.st === 'jobless' && fromMill(p, ce.i)).length;
    ev('leanyear', [], { m: 3, c: [ce.i], x: { yrs: yrs, fams: fams, idle: idle }, f: -1 });
  }
  const SENIOR = { foreman: 1, principal: 1, 'police chief': 1, 'bank manager': 1 };
  function hiring() {
    const T = ST.T, C = ST.C;
    T.need = {}; ST.hwSweep(T); // Help wanted from away (S4-C, sim8.js)
    if (C.m === 5) ST.summer(T, C); // summer jobs (S9-B, R62, sim11.js)
    if (C.m === 8 && ST.harvest) ST.harvest(T, C); // students on the farms for the harvest (S5-C, sim8.js)
    const pool = adultsHere().filter((p) => (p.st === 'jobless' || (p.st === 'commute' && ch(0.25))) && age(p) < 64);
    T.L.forEach((pl) => {
      const b = pl.biz; if (!b || b.closed || b.stk) return;
      const open = ST.rolesOpen(pl); if (!open.length) return;
      const owner = pl.own >= 0 ? P(pl.own) : null;
      open.slice(0, pl.k === 'mill' ? 4 : 1).forEach((role) => {
        if (role === 'editor' && ST.paperHire(pl)) return; // somebody in the family, or a newcomer (S11-B, R80, sim12.js)
        if (SENIOR[role]) {
          const inside = b.staff.map(P).filter((p) => !SENIOR[p.job.role] && p.job.role !== 'janitor' && p.job.role !== 'cook').sort((x, y) => x.job.since - y.job.since);
          if (inside.length) {
            // S4-C (R8): years and skill both, with some luck (years + skill / 3 + 0 to 10), not years alone. Whoever has
            // been there longest and is passed over takes it hard ('passedover').
            const yrs = (x) => (C.day - x.job.since) / 365, rk = inside.length > 1 ? ST.X.ranked(inside, (x) => yrs(x) + (x.js || 30) / 3, 10) : inside;
            const up = rk[0].t[TR.amb] < 25 && rk[1] ? rk[1] : rk[0], old = inside[0];
            const e = ev('promoted', [up.id], { m: 2, p: pl.i, x: { role: role, sk: up !== old ? 1 : 0 }, f: 3 }); up.job.role = role; if (up.job.sh && ST.SHIFTROLE && !ST.SHIFTROLE[role]) { up.job.sh = 0; up.job.ss = C.day; up.job.se = -1; } up.n[3] = Math.min(100, up.n[3] + 20); // the foreman is on days (S4-B)
            if (up !== old && old.t[TR.amb] >= 25 && old.job.since < up.job.since - 180) {
              const pe = ev('passedover', [old.id, up.id], { m: 2, p: pl.i, c: [e], x: { role: role }, f: -2 });
              ST.bump1(old, up, -20, -8); old.why['grudge' + up.id] = pe; old.n[3] = Math.max(0, old.n[3] - 15);
            }
            const sore = inside.find((x) => x !== up && x !== old && x.t[TR.amb] > 58 && x.job.since <= up.job.since + 400);
            if (sore) { ST.bump(sore, up, -16, -8); sore.why['grudge' + up.id] = e; ST.mem(sore, e, -2); }
            return;
          }
        }
        // Help wanted (S4-C, R8): a skilled hand nobody there could replace is looked for from away (world()).
        if (ST.hwHold(T, pl, role)) return;
        const col = D.COLLEGE[role];
        const c = pool.filter((p) => !p.job && (!col || p.edu === 2) && !ST.cutFrom(p, pl) && !(role === 'pastor' && ST.otherPastorHome(p, pl)));
        if (!c.length) { if (col || b.pub) T.need[pl.i] = role; return; }
        let best = null, bv = -1e9, next = null, nv = -1e9;
        c.forEach((p) => { const v = (owner ? ST.aff(owner, p) / 2 + (ST.kin(owner, p) ? 25 : 0) : 0) + p.rep / 4 + p.t[TR.wit] / 10 + rnd() * 22 - p.drink * 10 - (p.rep < -30 ? 30 : 0) + (owner && ST.X.owes(owner, p) ? 18 : 0) + (owner && owner.g && p.g && owner.g.some((i) => p.g.indexOf(i) >= 0) ? 8 : 0) + (p.js || 30) / 12 + ST.famPts(p, 10) + ST.genPts(p, pl, role) + (owner ? ST.tagPts(owner, p, 8) : 0) + (pl.k === 'mill' && ((b.laid && b.laid.indexOf(p.id) >= 0) || (b.cev && fromMill(p, b.cev))) ? 30 : 0); const v2 = v > 0 && p.tl > 40 ? v * ST.talFit(p, role) : v; if (v2 > bv) { nv = bv; next = best; bv = v2; best = p; } else if (v2 > nv) { nv = v2; next = p; } }); // a gift that fits the job: a fifth more (S4-C, D14)
        const mo = best.st === 'jobless' && best.jl ? Math.round((C.day - best.jl) / 30) : 0, cause = why(best, 'jobless');
        ST.hire(best, pl, role);
        const told = mo >= 4 || ch(0.25), o = { m: mo >= 4 ? 2 : 1, p: pl.i, c: [cause], x: { role: role, mo: mo }, f: 2 };
        if (best.ment >= 0) o.x.ment = best.ment; // put with an old hand (S4-C, R8)
        best.gen = ST.genOf(best, pl, role); if (best.gen >= 2) o.x.gen = best.gen; // the second or third in the family in that job (S7-C, R35)
        const he = told || (T.follow && T.follow.indexOf(best.id) >= 0) ? ev('hired', [best.id], told ? o : ST.fo(o, best.id)) : -1;
        // Friends will ask both of them how it went (S12-A, D31, sim14.js).
        if (!ST.coarse) { ST.X.askAfter(best, 'job', cause, 1, pl.i, 1); if (next) ST.X.askAfter(next, 'job', why(next, 'jobless'), 1, pl.i, 0); }
        if (pl.k === 'mill' && ST.shiftHire) ST.shiftHire(best, he, cause); // a later shift at the mill (S4-B, sim8.js)
      });
    });
  }
  // Each household's month comes round on its own day, the 1st to the 28th by its number (S1.2-C: all of them on the
  // 15th put a month's bills, hard times and house buying into the first week of play, which the seam check read as a burst).
  function households() {
    const T = ST.T, C = ST.C;
    for (let i = C.d - 1, n = T.H.length; C.d <= 28 && i < n; i += 28) ((h) => {
      if (h.gone || !h.m.length || 1 + h.i % 28 !== C.d) return;
      const mem = h.m.map(P), mo = ST.X.hhMoney(h, C.day), drinkers = mo.drinkers; // money in and out: sim4.js
      if (h.mort > 0) h.mort--;
      if (mo.jn) ST.jarEat(h, mo.jn); // (jars off the shelf: S21-B, D94, sim17.js)
      // The bills first. Most of what is left gets spent too, at the shops, on the kids, on a night out; careful families
      // put more by, and money in the bank gets spent a little at a time. Then, now and then, a bill nobody planned for.
      const bill = ch(0.03) ? 600 + ri(30) * 100 : 0;
      // Money sent home to a parent (S3-A, R36, sim7.js) comes out of the month's spending first.
      const rm = h.rem ? ST.remitDue(h) : 0; if (rm) mo.spend = Math.max(0, mo.spend - rm);
      // Rent to a landlord in town goes to their household; the bank's loans are paid (S3-B, sim7.js).
      const rent = mo.lord ? mo.rent : 0;
      ST.mvSet('h', h, Math.round(h.sav + mo.inc - mo.got - (mo.out - rent) - (mo.spend - mo.pk) - bill - mo.bank - mo.heat - mo.fuel - mo.med), 'round', mo.inc - mo.got, 'income', -(mo.out - rent), 'costs', -(mo.spend - mo.pk), 'spending', -bill, 'bill', -mo.bank, 'loanpay', -mo.heat, 'heat', -mo.fuel, 'fuel', -mo.med, 'medbills');
      if (mo.fix) { h.fix -= mo.fix; if (!(h.fix > 0)) ST.kdel(h, 'fix'); } // (what a repair took out of the savings, put back out of the spending, S15-A)
      if (rent) ST.mv('h', h, 'h', mo.lord, rent, 'rent');
      if (T.pds !== undefined) ST.pocketMonth(h, mo); // (how much of the pocket money there was room for, S20-A, sim17.js)
      ST.bankPaid(h, mo);
      // Savings past $60,000 (1990 dollars): half of what is over goes to the bank in Milford and to taxes (S1.2-C, a real flow).
      if (rm) ST.mv('h', h, 'h', T.H[h.remTo], rm, 'sendhome');
      if (h.blow != null) ST.blowMonth(h); // a windfall being run through (S3-A, R57)
      if (h.sav > 60000) ST.mv('h', h, 'out', null, h.sav - (60000 + Math.round((h.sav - 60000) * 0.5)), 'banked');
      h.ten = clamp(h.ten + (h.sav < 0 ? 3 : -1.5) + drinkers * 2 + (mem.length > 6 ? 1 : 0), 0, 100);
      const ad = mem.filter((p) => age(p) >= 18);
      if (h.sav < -2500 && h.why.broke == null && ad.length) { h.why.broke = ev('broke', ad.map((p) => p.id), { m: 2, c: ad.map((p) => why(p, 'jobless')).concat(ad.map((p) => why(p, 'drinking')), [h.why.tight != null ? h.why.tight : -1], ad.map((p) => (p.ill ? p.ill.ev : -1)), ad.map((p) => { const d = why(p, 'divorce'); return d > 0 && T.ei[d] && C.day - T.ei[d].d < 1096 ? d : -1; })), f: -2 }); ST.rumor('debt', ad.map((p) => p.id), h.why.broke, ad.map((p) => p.id)); }
      else if (h.sav > 1500 && h.why.broke != null) delete h.why.broke;
      // A tight stretch: the family counts the coffee can. What brought it on is written down (a baby, a layoff, short
      // weeks at the mill, hard times), and it is what pushes them to a second job, a loan, or worse.
      // Low savings alone are not a story: it is only written down when something brought it on.
      if (ad.length && h.sav < mo.out * 1.5 && h.why.tight == null) {
        const c = bill >= 1500 ? ['bill', ev('bill', [ad[0].id], { m: 1, x: { amt: bill, w: pick(BILLS) } })] : tightCause(h, mem, ad);
        if (c) h.why.tight = ev('tight', [ad[0].id], { m: 2, c: [c[1]], x: { k: c[0] }, f: -1 });
      }
      else if (h.sav > 9000 && h.why.tight != null) delete h.why.tight;
      if (h.j2) {
        const p = P(h.j2.p);
        if (!p || p.hh !== h.i || !here(p) || (!p.job && p.st !== 'commute') || h.sav > 12000 || C.day - h.j2.d > 1100) { if (p && here(p) && p.hh === h.i) ev('moment', [p.id], { m: 1, x: { t: '{0} gave up the second job. ' + (h.sav > 12000 ? 'The family is back on its feet.' : 'It was wearing {0m} down.'), c: 'money' }, c: [h.j2.ev] }); ST.kset(h, 'j2').j2 = null; }
        else p.n[0] = Math.max(0, p.n[0] - 6);
      } else if (h.why.tight != null && h.sav < mo.out * 2 && ad.length && ch(0.05)) secondJob(h, ad);
      if (ad.length) { ST.canMonth(h, ad); ST.shortMonth(h, ad, mo, mem); } // the coffee can, and a month that comes up short (S20-A, D11, D90, sim17.js)
      // A landlord in town who is not so kind puts a family out sooner (S3-B, R48: deep behind on the rent).
      const hard = !h.own && mo.lord && h.sav < -5000 && ST.adults(mo.lord).length && ST.adults(mo.lord)[0].t[TR.kind] < 55;
      if ((h.sav < -9500 || hard || ST.behind(h) >= 3) && ad.length && h.why.broke != null) {
        // The bank takes the house (its manager named, S3-B), or the landlord has had enough: a landlord in town puts
        // them out by name ('evicted').
        const lh = !h.own && h.pl >= 0 ? ST.lordHH(T.L[h.pl], h) : null, mgr = h.own && h.pr > 0 ? ST.X.bankMgr() : -1;
        const e = lh && ST.adults(lh).length ? ST.evict(h, lh, ad) : ev('foreclosed', mgr >= 0 && h.m.indexOf(mgr) < 0 ? [ad[0].id, mgr] : ad.map((p) => p.id), { m: 3, c: [h.why.broke, h.why.under], p: h.pl, x: mgr >= 0 && h.m.indexOf(mgr) < 0 ? { own: h.own ? 1 : 0, mgr: 1 } : { own: h.own ? 1 : 0 }, f: -3 });
        if (mgr >= 0 && h.m.indexOf(mgr) < 0) { ad.forEach((p) => { ST.bump1(p, P(mgr), -20, -10); p.why['grudge' + mgr] = e; }); }
        if (h.own) ST.bankEnd(h, 'house', 1);
        const kin = adultsHere().filter((o) => o.hh !== h.i && HH(o) && HH(o).m.length < 6 && ['parent', 'child', 'sibling'].indexOf(ST.kin(ad[0], o)) >= 0)[0];
        ST.mvSet('h', h, -1500, 'forgiven');
        if (kin && ch(age(ad[0]) >= 70 ? 1 : 0.6)) { const kh = HH(kin); mem.forEach((p) => ST.joinHH(p, kh)); kh.ten += 20; ev('movedin', [ad[0].id, kin.id], { m: 2, c: [e], p: kh.pl, x: { from: -1 } }); }
        else ST.leaveHH(h, 'after losing the house', [e, h.why.broke]);
        return;
      }
      // A place of their own: a down payment, and the bank holds the rest as a mortgage.
      // (S3-B, R47: at what the house is worth, a fifth down and a mortgage from the bank, ST.buyHome in sim7.js.)
      if (!h.own && !h.tmp && h.sav > 6000 && ad.length && ch(0.12) && !(ad[0].plan !== null && ad[0].plan.k === 'house') && !ST.planHouse(h, ad[0])) ST.buyHome(h, ad); // (S23-A, D13: whoever has their heart set on a place makes a plan of it)
    })(T.H[i]);
  }
  function tightCause(h, mem, ad) {
    const T = ST.T, C = ST.C, ml = T.L[T.millId] && T.L[T.millId].biz;
    const baby = mem.find((p) => age(p) < 1);
    if (baby) for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= baby.b - 1; i--) if (T.E[i].k === 'birth' && T.E[i].w[0] === baby.id) return ['baby', T.E[i].i];
    const lost = mem.find((p) => p.st === 'jobless' && age(p) >= 18 && p.jl && C.day - p.jl < 400 && p.why.jobless != null);
    if (lost) return ['job', lost.why.jobless];
    if (ml && ml.sw && mem.some((p) => p.job && p.job.pl === T.millId)) return ['mill', ml.sw];
    if (T.econ.rec) return ['rec', T.econ.rec];
    const dr = mem.find((p) => p.drink >= 2 && p.why.drinking != null);
    if (dr) return ['drink', dr.why.drinking];
    // Otherwise the latest big change the grown-ups remember from the last three years: a mortgage, the move here,
    // a baby, money lent or owed, a divorce.
    let best = null;
    ad.forEach((p) => (p.mem || []).forEach((m) => {
      const e = T.ei[m[0]]; if (!e || C.day - e.d > 1095 || (best && best.d >= e.d)) return;
      const k = e.k === 'boughthome' || e.k === 'builthome' ? 'house' : e.k === 'arrived' ? 'new' : e.k === 'birth' && e.w[0] !== p.id ? (mem.length >= 5 ? 'big' : 'baby') : e.k === 'loan' || e.k === 'unpaid' ? (e.w[0] === p.id ? 'lent' : 'debt') : e.k === 'divorce' ? 'split' : e.k === 'laidoff' || e.k === 'fired' ? 'job' : '';
      if (k) best = { d: e.d, k: k, i: e.i };
    }));
    if (best) return [best.k, best.i];
    return h.why.broke != null && T.ei[h.why.broke] ? ['broke', h.why.broke] : null;
  }
  const BILLS = ['the transmission went', 'a hospital bill came', 'the well pump quit', 'a tooth could not wait', 'the water heater burst'];
  // Somebody in a tight household takes on a second job: more money, less sleep.
  const J2 = ['nights cleaning offices in Milford', 'weekends at the lumberyard in Milford', 'a paper route before dawn', 'nights at the truck stop out on the highway', 'Saturdays loading feed at the co-op', 'a weekend delivery route'];
  ST.tightCause = tightCause; ST.secondJob = (h, ad, c) => secondJob(h, ad, c);
  function secondJob(h, ad, c) {
    const w = ad.filter((p) => ((p.job && p.job.role !== 'owner') || p.st === 'commute') && age(p) < 62 && !p.jail);
    if (!w.length) return;
    const p = ST.X.ranked(w, (x) => x.t[TR.amb] / 2 + x.n[0] / 3, 30)[0], what = pick(J2);
    ST.kset(h, 'j2').j2 = { p: p.id, d: ST.C.day, w: what, ev: -1 };
    h.j2.ev = ev('secondjob', [p.id], { m: 2, c: [c > 0 ? c : h.why.tight], x: { w: what }, f: -1 });
  }

  // ---------- the council ----------
  // An issue voted down three times is put to rest for years, unless something happens that brings it back (a flood, a tornado).
  // (S5-C, R66: an issue raised by an incident and voted down rests five years, c.block, even when something happens
  // again; only the ones an activist carries ('cleanup', and 'guardrail' when it comes) are never blocked. o: { fam: [the
  // household for it, the one against], by: who brought it up, inc: 1 for an incident's issue }.)
  // (S11-A: a guardrail is for one spot (o.at) and a name for one person (o.who, o.hk), so one that passed does not end them.)
  const NOBLOCK = { cleanup: 1, guardrail: 1 }, AGAIN = { guardrail: 1, honor: 1 };
  ST.raise = (k, cause, o) => {
    const c = ST.T.council; if (c.issues.some((i) => i.k === k) || (ST.T.flags[k] && !AGAIN[k]) || (!(cause > 0) && c.rest && c.rest[k] > ST.C.day)) return false;
    if (c.block && c.block[k] > ST.C.day && !NOBLOCK[k]) return false;
    const is = { k: k, born: ST.C.day, ev: cause != null ? cause : -1, tries: 0, next: 0 };
    if (o) { if (o.fam) is.fam = o.fam; if (o.by != null) is.by = o.by; if (o.inc) is.inc = 1; if (o.at) is.at = o.at; if (o.who != null) { is.who = o.who; is.hk = o.hk; } }
    c.issues.push(is); if (cause > 0 && ST.T.ei[cause]) ST.T.ei[cause].keep = 1; return true;
  };
  // The two families an incident set against each other (S5-C, is.fam): the one it happened to wants the rule, by 30;
  // the other is against it, by 30. Every other stance is the person's own (stance0).
  const famLean = (p, k) => { const c = ST.T.council, is = c.issues.length ? c.issues.find((i) => i.k === k) : null; if (!is || !is.fam || p.hh < 0) return 0; return p.hh === is.fam[0] ? 30 : p.hh === is.fam[1] ? -30 : 0; };
  const stance = (p, k) => stance0(p, k) + famLean(p, k);
  function stance0(p, k) {
    const T = ST.T, t = p.t, h = HH(p), kid = (lo, hi) => p.kids.some((id) => { const c = P(id); return here(c) && age(c) >= lo && age(c) < hi; });
    const ownsMain = p.job && p.job.role === 'owner' && T.L[p.job.pl].z === 'main';
    // (S7-C: a town in the red is slow to spend on a park, a pool or sidewalks; many.js town 1024 paid for sidewalks
    // 72,000 under and sat eleven years in the red, law n-floors.)
    const red = T.bud && T.bud.cash < 0 ? 24 : 0;
    switch (k) {
      case 'stoplight': return 25 - t[TR.trad] * 0.3 + (ST.remembers(p, 'crash') >= 0 ? 30 : 0);
      case 'levy': return t[TR.kind] / 5 - 12 + (kid(4, 18) ? 32 : 0) - (h && h.sav < 0 ? 25 : 0) - (p.st === 'retired' ? 10 : 0);
      case 'taxbreak': return (p.job && p.job.pl === T.millId ? (p.job.role === 'owner' ? 100 : 28) : -14) + (p.mv || 0) / 4 + (ST.T.council.mayor === T.L[T.millId].own ? 6 : 0);
      case 'curfew': return t[TR.trad] * 0.6 - 22 - (kid(14, 19) ? 10 : 0);
      case 'levee': return -14 + (h && T.L[h.pl] && T.L[h.pl].z === 'creek' ? 50 : 0) + (ST.remembers(p, 'flood') >= 0 ? 28 : 0);
      case 'dollar': return 6 - (t[TR.trad] - 40) * 0.8 - (p.job && p.job.role === 'owner' ? 40 : 0) + (h && h.sav < 0 ? 20 : 0);
      case 'park': return (kid(0, 12) ? 22 : 0) + t[TR.kind] / 10 - 4 - red;
      case 'pool': return (kid(0, 16) ? 16 : 0) - 14 + (60 - t[TR.trad]) / 5 - red;
      case 'deputy': return -8 + t[TR.nerve] / 4 + (ST.remembers(p, 'theft') >= 0 || ST.remembers(p, 'fight') >= 0 ? 15 : 0);
      case 'sundays': return 6 - (t[TR.faith] - 45) * 0.9 + (p.job && T.L[p.job.pl].k === 'bar' ? 50 : 0);
      case 'bypass': return 10 + (ownsMain ? 50 : 0) + (t[TR.trad] - 50) / 2;
      case 'sidewalks': return -4 + (50 - t[TR.trad]) / 4 - red;
      case 'siren': return 6 + (ST.remembers(p, 'tornado') >= 0 ? 40 : 0);
      case 'merge': return 2 + (kid(4, 18) ? 34 : 0) + (p.nat ? 10 : 0) + (t[TR.trad] - 50) / 4 - (p.st === 'retired' ? 8 : 0) - (T.bud && T.bud.cash < 30000 ? 26 : T.bud && T.bud.cash < 90000 ? 12 : 0);
      case 'fireworks': return 14 - (h && h.sav < 0 ? 12 : 0) + (t[TR.soc] - 50) / 3;
      case 'licence': return ST.stanceBar(p); // (S19-B, D70, sim16.js)
      case 'leash': return (t[TR.nerve] - 50) / 2 - (h && ST.hasPet(h, 'dog') ? 22 : -8);
      case 'trucks': return 8 + (ownsMain ? -30 : 0) + (t[TR.trad] - 50) / 3;
      case 'chickens': return (50 - t[TR.trad]) / 2 + (h && T.L[h.pl] && T.L[h.pl].st === 'Creek Rd' ? 15 : -4);
      case 'tower': return (55 - t[TR.trad]) / 1.5 + (age(p) < 40 ? 15 : -8);
      case 'noise': return (t[TR.trad] - 45) / 2 + (age(p) > 55 ? 14 : -10);
      case 'taxup': return -22 - (h && h.sav < 0 ? 20 : 0) + (ST.townPaid(p) ? 42 : 0) + (kid(4, 18) ? 12 : 0) + (T.bud && (T.bud.cash < 20000 || (T.bud.cash < 110000 && ST.budFall(T) >= 12)) ? 22 : 0) + (T.bud && T.bud.cash < -50000 ? 18 : 0);
      case 'eyesore': case 'cleanup': return ST.stance3(p, k); // (S3-C, sim7.js)
      case 'guardrail': return ST.stanceRail(p); // (S11-A, R79, sim12.js)
      case 'honor': return ST.stanceHonor(p);
      case 'police': return ST.stancePol(p); // (S6-B, R29, sim9.js)
      case 'masks': return ST.stanceMask(p); // (S10-C, R73, sim12.js)
      case 'keepit': return ST.stanceKeep(p); // (S10-B, R74, sim12.js)
      case 'buyout': return ST.stanceBuy(p); // (S10-A, R72, sim12.js)
      case 'taxdown': return 16 + (T.bud && T.bud.cash > 160000 ? Math.min(26, 40 * Math.max(0, T.bud.rate - 1)) : 0) + (h && h.own ? 10 : 0) - (ST.townPaid(p) ? 30 : 0) - (T.bud && (T.bud.cash < 70000 || ST.budFall(T) >= 12) ? 45 : 0);
    }
    return 0;
  }
  ST.stance = stance;
  function meeting() {
    const T = ST.T, C = ST.C, c = T.council, hall = find('hall');
    const is = c.issues.find((i) => i.next <= C.day); if (!is || c.seats.length < 3) return;
    const ay = [], nay = [];
    const fight = is.k === 'taxbreak' ? millFight(is, hall) : -1;
    // (S12-C, D36: a house that leans the other way pulls, by 5 at most. S6-B, R22: someone holding a secret over them. S11-B, R80: what the Ledger said moves those who could go either way,
    // by 5 at most; the vote names the editorial only when it turned somebody.)
    let edE = -1; c.seats.map(P).forEach((p) => { const s0 = stance(p, is.k), s = s0 + ST.X.promiseLean(p, is.k) + ST.pressLean(p, is.k) + ST.homeLean(p, is.k, s0) + (rnd() - 0.5) * 30, n = ST.edLean(is, s0); if (n && (s + n > 0) !== (s > 0)) edE = ST.X.hold(is.ede); (s + n > 0 ? ay : nay).push(p.id); });
    const pass = ay.length > nay.length;
    const vx = { k: is.k, ay: ay, nay: nay, pass: pass ? 1 : 0, n: is.tries + 1 };
    if (is.at) vx.at = is.at; if (is.by != null && is.at) vx.by = is.by; if (is.who != null) { vx.who = is.who; vx.hk = is.hk; } // (S11-A)
    const e = ev('vote', c.seats.slice(), { m: pass ? 3 : 2, p: hall ? hall.i : -1, h: 19, c: [is.ev, is.last, fight, edE], x: vx });
    c.last[is.k] = e;
    ST.X.afterVote(is, e, ay, pass);
    ST.pressDone(is, e, ay);
    // People who wanted it remember who stood in the way.
    adultsHere().forEach((p) => {
      const s = stance(p, is.k); if (Math.abs(s) < 38) return;
      if (Math.abs(s) >= 45 && p.t[TR.nerve] > 55) ST.spokeUp(p, s, e, is); // (S6-C, R28: the crank's record)
      const won = (s > 0) === pass;
      (pass ? ay : nay).forEach((id) => { if (id !== p.id) ST.bump1(p, P(id), won ? 3 : -5, 0); });
    });
    ST.crankAt(e, is); // the crank's words in the paper (S6-C, R28)
    ST.angryHall(e, is); // an angry town shouts (S9-A, R64)
    if (pass) { c.issues = c.issues.filter((i) => i !== is); enact(is, e); }
    else if (is.k === 'licence') { c.issues = c.issues.filter((i) => i !== is); c.lastFail = e; ST.licenceDone(is, e, 0); } // (two dry months, then it is back: S19-B, D70)
    else {
      is.tries++; is.last = e; is.next = C.day + 200 + ri(200); c.lastFail = e;
      // An incident's issue voted down rests five years, whatever happens next (S5-C, R66).
      if (is.inc && !NOBLOCK[is.k]) { c.issues = c.issues.filter((i) => i !== is); (c.block = c.block || {})[is.k] = C.day + 1826; }
      else if (ST.railKeeps(is)) is.next = C.day + 330 + ri(70); // whoever lost somebody there brings it back every year (S11-A)
      else if (is.tries >= 3 && is.k !== 'cleanup') { c.issues = c.issues.filter((i) => i !== is); (c.rest = c.rest || {})[is.k] = C.day + 365 * (6 + ri(10)); }
    }
  }
  // The night the tax break comes up, mill families fill the hall. Someone from the mill speaks for it and someone
  // who thinks the town can't afford it speaks against, and the two of them don't forget it.
  function millFight(is, hall) {
    const T = ST.T, ml = T.L[T.millId], ad = adultsHere();
    // Only when the mill is really in trouble: short weeks, or the notice on the gate.
    if (T.flags.millClosed || !(ml.biz.sw || ml.biz.notice)) return -1;
    // One such night per stretch of short weeks, and one more once the notice is on the gate.
    const key = ml.biz.notice || ml.biz.sw; if (ml.biz.fought === key) return -1;
    const own = ml.own >= 0 && here(P(ml.own)) ? P(ml.own) : null;
    const pro = own || ST.X.ranked(ml.biz.staff.map(P), (p) => p.rep + p.t[TR.nerve] / 2 + (p.job.role === 'foreman' ? 30 : 0), 20)[0];
    const con = ST.X.ranked(ad.filter((p) => p !== pro && p.rep > -20 && !(p.job && p.job.pl === T.millId)), (p) => -stance(p, 'taxbreak') + p.t[TR.nerve] / 3 + (T.council.seats.indexOf(p.id) >= 0 ? 20 : 0), 20)[0];
    if (!pro || !con) return -1;
    const ml2 = T.L[T.millId].biz.staff.length, nt = T.L[T.millId].biz.notice;
    const e = ev('millfight', [pro.id, con.id], { m: 3, p: hall ? hall.i : -1, h: 19, c: [is.ev, is.last, T.L[T.millId].biz.sw || -1, nt || -1], x: { n: ml2, notice: nt ? 1 : 0 } });
    ST.bump(pro, con, -10, -6); pro.why['grudge' + con.id] = e; ST.kset(ml.biz, 'fought').fought = key;
    return e;
  }
  function enact(is, e) {
    const T = ST.T, C = ST.C; T.flags[is.k] = e; ST.X.enact(is, e);
    if (is.k === 'levy') { const s = find('school'); if (s) s.biz.q = clamp((s.biz.q || 50) + 18, 10, 98); ST.todo(C.day + 2200, 'unflag', { flag: 'levy' }); }
    else if (is.k === 'taxbreak') { T.flags.taxOn = C.day; T.L[T.millId].biz.ord += 8; ST.todo(C.day + 1500, 'unflag', { flag: 'taxbreak' }); ST.todo(C.day + 1500, 'unflag', { flag: 'taxOn' }); }
    else if (is.k === 'dollar') ST.todo(C.day + 240, 'dollaropen', { ev: e });
    else if (is.k === 'keepit') ST.kept(e); // (S10-B, R74, sim12.js)
    else if (is.k === 'buyout') { ST.buyoutGo(e); ST.todo(C.day + 3650, 'unflag', { flag: 'buyout' }); } // (S10-A, R72, sim12.js)
    else if (is.k === 'licence') ST.licenceDone(is, e, 1); // (S19-B, D70, sim16.js)
    else if (is.k === 'guardrail') ST.railUp(is, e); // (S11-A, R79, sim12.js)
    else if (is.k === 'honor') ST.honorGo(is, e);
    else if (is.k === 'deputy') { const p = find('police'); if (p) p.biz.cap = 3; }
    else if (is.k === 'bypass') {
      // The resolution alone won't move the state. A petition might: the more of the town signs, the better the odds.
      const ad = adultsHere(), sign = ad.filter((p) => stance(p, 'bypass') > 20);
      const lead = ST.X.ranked(sign, (p) => stance(p, 'bypass') + p.rep / 2, 20)[0];
      const pe = ev('petition', lead ? [lead.id] : [], { m: 3, c: [e], x: { n: sign.length, of: ad.length } });
      if (ch(clamp(0.15 + 0.8 * sign.length / Math.max(1, ad.length), 0.15, 0.65))) T.flags.bypassStop = pe;
    }
    else if (is.k === 'merge') { T.flags.keepSchool = e; ST.todo(C.day + 3650, 'unflag', { flag: 'keepSchool' }); ST.todo(C.day + 3650, 'unflag', { flag: 'merge' }); }
    else if (['fireworks', 'leash', 'trucks', 'chickens', 'tower', 'noise'].indexOf(is.k) >= 0) ST.todo(C.day + 2600 + ri(1500), 'unflag', { flag: is.k });
  }
  function fillSeats() {
    const T = ST.T, c = T.council; ST.kset(T, 'seatGap').seatGap = 0;
    c.seats = c.seats.filter((id) => here(P(id)));
    while (c.seats.length < 5) {
      const pool = adultsHere().filter((p) => c.seats.indexOf(p.id) < 0 && (!c.dec || c.dec.indexOf(p.id) < 0) && age(p) >= 28 && age(p) < 76 && p.rep > 0 && p.t[TR.amb] > 35).sort((a, b) => b.rep + b.t[TR.amb] / 3 - a.rep - a.t[TR.amb] / 3);
      if (!pool.length) break;
      c.seats.push(pool[0].id); ev('seat', [pool[0].id], { m: 2, x: { how: 'appointed' } });
    }
    if (c.mayor < 0 || !here(P(c.mayor))) { c.mayor = c.seats.length ? c.seats[0] : -1; if (c.mayor >= 0) ev('mayor', [c.mayor], { m: 3, x: { how: 'appointed' } }); }
  }
  function announce() {
    const T = ST.T, c = T.council;
    const stay = c.seats.map(P).filter((p) => here(p) && age(p) < 78 && ch(0.82));
    c.dec = c.seats.filter((id) => stay.indexOf(P(id)) < 0); // they chose not to run again
    const ch2 = adultsHere().filter((p) => c.seats.indexOf(p.id) < 0 && age(p) >= 28 && age(p) < 72 && ST.C.day - p.arr > 1800 && p.rep > 0 && !p.jail && ((p.goal && p.goal.k === 'office') || p.t[TR.amb] > 74)).sort((a, b) => b.rep + b.t[TR.amb] / 2 + ST.planRun(b) - a.rep - a.t[TR.amb] / 2 - ST.planRun(a)).slice(0, 4); // (whoever has been knocking on doors goes first: S23-A)
    const mayor = c.mayor >= 0 && stay.indexOf(P(c.mayor)) >= 0 ? P(c.mayor) : null;
    const rival = stay.concat(ch2).filter((p) => p !== mayor && p.rep > 15).sort((a, b) => (mayor ? ST.aff(a, mayor) - ST.aff(b, mayor) : 0) + (b.t[TR.amb] - a.t[TR.amb]) / 4)[0];
    c.race = { c: stay.concat(ch2).map((p) => p.id), m: [mayor, rival].filter((x) => x).map((p) => p.id) };
    if (!mayor && c.race.m.length < 2) { const o = stay.concat(ch2).filter((p) => c.race.m.indexOf(p.id) < 0)[0]; if (o) c.race.m.push(o.id); }
    ST.X.campaign(c.race); ST.edRace(c.race); // (S11-B, R80: whom the Ledger's editorials favor)
    // (With no failed vote yet, now that the random sidewalks issue is gone (S5-C), the race follows the last election.)
    let cz = c.lastFail != null && T.ei[c.lastFail] ? c.lastFail : -1;
    if (cz < 0) for (let j = T.E.length - 1; j >= 0; j--) if (T.E[j].k === 'election') { cz = T.E[j].i; break; }
    if (cz < 0) cz = T.foundEv;
    const ae = ch2.length ? ev('announce', ch2.map((p) => p.id), { m: 2, c: [cz], x: { mayor: rival ? rival.id : -1, prom: rival && c.race.prom[rival.id] ? c.race.prom[rival.id] : null } }) : cz;
    c.race.an = ae; // (what the election itself comes of)
    ST.dredgeRace(c.race, ae); // old talk raised at candidates' night (S6-A, R19)
  }
  function election() {
    const T = ST.T, c = T.council, race = c.race; if (!race) return;
    const voters = adultsHere(), edv = race.ed, tally = {}, mt = {};
    const cands = race.c.map(P).filter(here), mc = race.m.map(P).filter(here);
    const score = (v, x) => ST.X.voteScore(v, x, race) + x.rep / 3 + ST.famPts(x, 10) + ST.aff(v, x) * 0.8 + rnd() * 34 - (v.mv < -20 && x.job && x.job.role === 'owner' && x.job.pl === T.millId ? 20 : 0);
    voters.forEach((v) => {
      if (mc.length) { let b = mc[0], bv = -1e9; mc.forEach((x) => { const s = score(v, x); if (s > bv) { bv = s; b = x; } }); mt[b.id] = (mt[b.id] || 0) + 1; }
      cands.map((x) => [score(v, x), x.id]).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach((s) => { tally[s[1]] = (tally[s[1]] || 0) + 1; });
    });
    const oldMayor = c.mayor, oldSeats = c.seats.slice();
    const mw = mc.slice().sort((a, b) => (mt[b.id] || 0) - (mt[a.id] || 0));
    const mayor = mw[0] || null;
    const seats = cands.filter((x) => x !== mayor).sort((a, b) => (tally[b.id] || 0) - (tally[a.id] || 0)).slice(0, 4).map((x) => x.id);
    c.mayor = mayor ? mayor.id : -1; c.seats = (mayor ? [mayor.id] : []).concat(seats);
    const changed = oldMayor !== c.mayor, newIn = c.seats.filter((id) => oldSeats.indexOf(id) < 0), out = oldSeats.filter((id) => c.seats.indexOf(id) < 0 && here(P(id)));
    const hall = find('hall'), ede = mw[1] && edv ? ST.edWon(edv, mw[0], mw[1], ((mt[mw[0].id] || 0) - (mt[mw[1].id] || 0)) / Math.max(1, voters.length)) : -1; // (S11-B: a close one the Ledger had a side in)
    c.dec = (c.dec || []).concat(out);
    const elE = ev('election', c.seats.slice(), { m: changed ? 4 : 3, p: hall ? hall.i : -1, h: 21, c: [changed && c.lastFail != null && T.ei[c.lastFail] && ST.C.day - T.ei[c.lastFail].d < 500 && T.ei[c.lastFail].x.n >= 2 ? c.lastFail : -1, ede, race.an > 0 && T.ei[race.an] ? race.an : -1], x: { mv: mayor ? mt[mayor.id] : 0, lose: mw[1] ? mw[1].id : -1, lv: mw[1] ? mt[mw[1].id] || 0 : 0, changed: changed ? 1 : 0, old: oldMayor, inn: newIn, out: out, prom: mayor && race.prom && race.prom[mayor.id] ? race.prom[mayor.id] : null } });
    if (ede > 0) T.ei[elE].x.ed = 1; ST.X.afterElection(elE); ST.newSeats(elE, newIn);
    if (mw[1] && mayor) { ST.bump(mw[1], mayor, -14, -6); mw[1].n[3] = Math.max(5, mw[1].n[3] - 20); }
    out.map(P).forEach((p) => { p.n[3] = Math.max(5, p.n[3] - 15); });
    c.seats.map(P).forEach((p) => { p.rep = clamp(p.rep + 6, -100, 100); p.n[3] = Math.min(100, p.n[3] + 15); });
    c.race = null; ST.kset(T, 'seatGap').seatGap = c.seats.length < 5 ? 1 : 0;
  }
  function issues() {
    const T = ST.T, C = ST.C, c = T.council; if (c.issues.length >= 2) return;
    const n = C.students.length, opts = [];
    if (!T.flags.levy && ch(0.03)) opts.push('levy');
    if (!T.flags.park && ch(0.012)) opts.push('park');
    if (!T.flags.pool && C.y > T.founded + 20 && ch(0.008)) opts.push('pool');
    if (!T.flags.sundays && C.y > T.founded + 10 && ch(0.012)) opts.push('sundays');
    if (!T.flags.deputy && (T.crime || 0) >= 3) { opts.push('deputy'); ST.kset(T, 'crime').crime = 0; }
    if (!T.flags.dollar && C.y > T.founded + 34 && ch(0.02)) opts.push('dollar');
    if (!T.flags.keepSchool && !T.flags.schoolClosed && n < 34 && C.y > T.founded + 25 && ch(0.1)) { ST.kset(T, 'mergeEv').mergeEv = ev('mergeplan', [], { m: 4, x: { n: n } }); ST.raise('merge', T.mergeEv); ST.todo(C.day + 900, 'merge'); return; }
    // (S5-C, R66: the leash law, backyard chickens, the mill trucks and the sidewalks come up only after something happens:
    // a dog bite, a rooster, a clipped bike, a fall, sim8.js; the noise rule waits for its own. The fireworks and the cell
    // tower still just come up.)
    if (!opts.length && ch(0.1)) { const g = ['fireworks'].concat(C.y > 1996 ? ['tower'] : []).filter((k) => !T.flags[k]); if (g.length) opts.push(pick(g)); }
    if (opts.length) { const k = pick(opts), lc = k === 'deputy' ? T.cases.filter((x) => x.k !== 'claim').pop() || null : null; ST.raise(k, lc && T.ei[lc.ev] ? lc.ev : -1); } // (a second deputy: for the crimes that made the town ask)
  }

  // ---------- the school year, the team, the holidays ----------
  function graduation() {
    const T = ST.T, C = ST.C, grads = C.students.map(P).filter((p) => age(p) >= 17.55);
    if (!grads.length) return;
    const val = grads.slice().sort((a, b) => (b.gp || 0) - (a.gp || 0) || b.t[TR.wit] - a.t[TR.wit])[0];
    const e = ev('graduated', grads.slice(0, 10).map((p) => p.id), { m: 2, p: find('school').i, h: 14, x: ST.lockOn() ? { n: grads.length, val: val.id, drive: 1 } : { n: grads.length, val: val.id }, f: 2 });
    ST.classOf(C.y, grads, val, e); // the class, for good (S8-B, R38, sim10.js)
    ST.scholar(grads, e); // in the name of whoever the town honored first (S11-A, R79)
    const idle = adultsHere().filter((p) => p.st === 'jobless').length;
    let away = 0;
    grads.forEach((p) => {
      const h = HH(p); p.edu = 1; p.st = 'jobless'; p.jl = C.day;
      const famBiz = p.pa.map((id) => (id >= 0 ? P(id) : null)).some((x) => x && x.job && x.job.role === 'owner');
      // College costs 4,000 a year (S3-B, R36): the parents pay up to 30% of what they have, the rest is a loan from the
      // bank; turned down, half of them do not go after all (the mill, or the city).
      // A mother or father who never got out, or never had the shop (S7-A, R14): the child is pushed out, 15 points likelier
      // to go to college or to the city, and the leaving cites the parent's giving up.
      // A college that wrote after the season (S9-B, R59) makes it likelier still; a shop promised after a summer there (R62)
      // keeps some at home.
      const of = p.why.offer > 0 && T.ei[p.why.offer] ? p.why.offer : -1, jp = ST.promisedShop(p) ? 0.35 : 1;
      const pr = ST.parentRegret(p), push = pr >= 0 ? 0.15 : 0, cz = pr > 0 ? [e, pr] : [e];
      if ((of > 0 || (p.gp != null ? p.gp > 2.85 : p.t[TR.wit] > 60)) && ch((ST.TUNE.college.v + push + (of > 0 ? 0.3 : 0) - (h && h.sav < 0 ? 0.25 : 0)) * (jp < 1 ? 0.6 : 1)) && ST.collegeGo(p, h, e, of > 0 ? of : pr)) away++;
      else if (ch(0.04 + 0.03 * ST.WY(C.y).war + 0.02 * ST.WY(C.y).draft)) { ST.leave1(p, 'enlisted', [e], 1, 1460 + ri(700)); away++; }
      else if (!famBiz && ch(((p.t[TR.amb] > 70 ? 0.4 : idle > 12 ? 0.3 : ST.TUNE.city.v) * ST.TUNE.leave18.v + push) * jp)) { ST.leave1(p, 'the city', cz, 1); away++; }
    });
    T.ei[e].x.away = away;
  }
  function backFrom(t) {
    const T = ST.T, p = P(t.p); if (p.d || !p.aw || p.awWhy === ST.MISSW) return;
    if (t.why === 'college') p.edu = 2;
    const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x));
    const needed = Object.keys(T.need || {}).length > 0 && t.why === 'college';
    const p0 = 0.3 + (par.length ? 0.12 : 0) + (needed ? 0.25 : 0) + (par.some((x) => x.job && x.job.role === 'owner') ? 0.2 : 0) - p.t[TR.amb] / 400, pr = t.why === 'college' ? 1 - (1 - p0) * Math.min(1, 0.4 + 0.6 * ST.TUNE.leave18.v) : p0; // (S10-D, Y9: more come home with the diploma)
    // Drafted (S10-A, R68): two years and home, most of them; and what a war does to someone (ST.warHome, sim12.js).
    const sv = p.awEv, aw = p.aw, dr = t.why === 'enlisted' && T.ei[sv] && T.ei[sv].k === 'drafted';
    if (ch(pr + (dr ? 0.3 : 0))) { if (ST.comeBack(p, t.why === 'college' ? 'after college' : 'after the service', []) && t.why === 'enlisted') ST.warHome(p, aw, sv); }
    else p.awWhy = t.why === 'college' ? 'stayed away after college' : 'stayed away after the service';
  }
  function game(mv) {
    const T = ST.T, C = ST.C, sch = find('school'); if (T.flags.schoolClosed || !sch) return;
    const gx = mv || {}, gh = gx.mv ? 13 : 0; // put off to Saturday at one (S4-A); gx.sn: played in the snow or the storm
    const boys = C.students.map(P).filter((p) => p.sex === 'm' && age(p) >= 14.4);
    // No boys of high school age: no team this fall. Fewer than eleven: they play as one team with a small school nearby.
    const lastGrad = () => { for (let i = T.E.length - 1; i >= 0 && T.E[i].d > C.day - 500; i--) if (T.E[i].k === 'graduated') return T.E[i].i; return -1; };
    if (!boys.length) { if (T.noTeam !== C.y) { ST.kset(T, 'noTeam').noTeam = C.y; ev('moment', [], { m: 1, p: sch.i, h: 16, x: { t: 'Not one boy at the school is old enough to play football, so there is no team this fall.', c: 'school' }, c: [lastGrad()] }); } return; }
    if (!T.team[C.y] || (!T.team[C.y].sched && !T.team[C.y].done)) ST.season(T, C);
    const s = T.team[C.y], line = s && ST.gameLine(T, gx.mv ? C.day - 1 : C.day); if (!line || line[5]) return; // (S9-B, R59: the season's schedule, sim11.js; no game that week)
    const coach = sch.biz.staff.map(P).find((p) => p.job.role === 'coach');
    const str = Math.min(14, boys.length + (s.co ? 8 : 0)) * 3.2 + Math.min(6, Math.max(0, boys.length - 14)) * 0.6 + (coach ? coach.t[TR.wit] / 5 + Math.min(10, (C.day - coach.job.since) / 500) : 0) + (s.luck = s.luck != null ? s.luck : ST.teamLuck(rnd())) + ST.qbPts(s);
    const big = T.N && line[0] === T.N.name, rv = big ? ST.X.rival(s, str) : null;
    const opp = line[0], home = line[1], at = home ? sch.i : -1, ostr = 43 + rnd() * 44, win = rv ? rv.win : str + rnd() * 24 > ostr + 12;
    const us = win ? 14 + ri(4) * 7 + ri(2) * 3 : ri(4) * 7, them = win ? Math.max(0, us - 3 - ri(3) * 7) : us + 3 + ri(3) * 7;
    s.g++; if (win) s.w++; else s.l++;
    const st0 = ST.gameStar(s, C), star = st0 ? P(st0[1]) : null; // someone off the roster (S9-B)
    // The Milford game is told once, as the rivalry.
    const gw = (x) => { x.home = home; if (st0) x.po = st0[0]; if (gx.mv) x.mv = 1; if (gx.sn) x.sn = gx.sn; if (ST.lockOn()) x.drive = 1; return x; };
    const ge = !rv ? ev('game', star ? [star.id] : [], { m: 1, p: at, h: gh || 21, x: gw({ opp: opp, us: us, them: Math.max(0, them) }) })
    : ev('rivalry', star ? [star.id] : [], { m: rv.broke ? 3 : Math.abs(T.N.rec.st) >= 3 ? 2 : 1, p: at, h: gh ? gh + 1 : 22, x: gw({ win: win ? 1 : 0, us: us, them: Math.max(0, them), st: T.N.rec.st, broke: rv.broke, n: T.N.name }), f: win ? 2 : -1 });
    // Unbeaten after five games: the whole town starts driving to the away games.
    if (win && s.w === 6 && !s.l && !s.run && boys.length >= 11) { s.run = ev('titlerun', star ? [star.id] : [], { m: 2, p: at, h: 21, c: [ST.X.hold(ge)], x: { w: s.w, n: boys.length, co: s.co ? 1 : 0 }, f: 2 }); T.live.forEach((id) => { const p = P(id); p.n[2] = Math.min(100, p.n[2] + 5); }); }
    ST.played(s, line, ge, us, Math.max(0, them)); // the record, and a knee now and then (S9-B)
    if (home && (s.g === 5 || s.g === 6) && C.students.length > 6) { // homecoming is the home game of the fifth and the sixth
      const sen = C.students.map(P).filter((p) => age(p) >= 16.5), q = sen.filter((p) => p.sex === 'f').sort((a, b) => b.t[TR.soc] - a.t[TR.soc])[0], k = sen.filter((p) => p.sex === 'm').sort((a, b) => b.t[TR.soc] - a.t[TR.soc])[0];
      if (q && k) ev('homecoming', [q.id, k.id], { m: 1, p: sch.i, h: gh ? 18 : 20, c: [ge], f: 2 }); // (it cites the game: a picture keeps both, S11-C)
    }
  }
  function seasonEnd() {
    const T = ST.T, C = ST.C, s = T.team[C.y], sch = find('school'); if (!s || !s.g || s.done) return; s.done = 1;
    const e = ev('season', [], { m: s.w >= 7 || s.w === 0 ? 2 : 1, p: sch.i, x: { w: s.w, l: s.l } });
    ST.seasonOver(s, e); // a college writes, a coach goes (S9-B, sim11.js)
    if (s.w >= 7 && ch(s.w >= 8 ? 0.42 : 0.15)) { // (S9-B: eight games now, not eight or nine, so seven wins can do it)
      const t = ev('title', C.students.map(P).filter((p) => p.sex === 'm' && age(p) >= 14.4).slice(0, 8).map((p) => p.id), { m: 4, c: [e, s.run], p: sch.i, x: { w: s.w, l: s.l }, f: 3 });
      T.live.map(P).forEach((p) => { ST.mem(p, t, 2); p.n[2] = Math.min(100, p.n[2] + 15); p.n[3] = Math.min(100, p.n[3] + 6); }); s.title = 1;
    }
  }
  // Girls' basketball, January and February. A team starts once enough girls come out for it, plays eight Fridays,
  // and in a good winter can win the state title.
  function girls() {
    const T = ST.T, C = ST.C, sch = find('school'); if (T.flags.schoolClosed || !sch || C.y < 1974) return;
    const gs = C.students.map(P).filter((p) => p.sex === 'f' && age(p) >= 14.4);
    let s = T.gt && T.gt.y === C.y ? T.gt : null;
    if (!s) {
      if (gs.length < 5) { if (T.gtSince && T.gtNo !== C.y) { ST.kset(T, 'gtNo').gtNo = C.y; ev('moment', [], { m: 1, p: sch.i, h: 16, x: { t: 'Only ' + gs.length + (gs.length === 1 ? ' girl' : ' girls') + ' came out for basketball, so there is no girls’ team this winter.', c: 'school' } }); } return; }
      s = ST.kset(T, 'gt').gt = { y: C.y, w: 0, l: 0, g: 0, luck: rnd() * 26 };
      if (!T.gtSince) { ST.kset(T, 'gtSince').gtSince = C.y; const cap = ST.X.ranked(gs, (p) => p.t[TR.amb] + p.t[TR.soc] / 2, 20)[0]; let c = -1; for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.p === sch.i && (e.k === 'title' || e.k === 'season' || e.k === 'opened' || e.m >= 3)) { c = e.i; break; } } ST.kset(T, 'gtEv').gtEv = ev('gteam', [cap.id], { m: 2, p: sch.i, h: 18, x: { n: gs.length }, c: [c, T.foundEv != null ? T.foundEv : -1], f: 2 }); }
    }
    if (s.g >= 8 || s.done) return;
    const coach = sch.biz.staff.map(P).find((p) => p.job.role === 'coach');
    const str = Math.min(10, gs.length) * 4.2 + (coach ? coach.t[TR.wit] / 6 : 0) + s.luck, win = str + rnd() * 24 > 34 + rnd() * 44 + 16;
    const us = 34 + ri(30), them = win ? Math.max(18, us - 1 - ri(16)) : us + 1 + ri(16);
    s.g++; if (win) s.w++; else s.l++;
    const star = gs.slice().sort((a, b) => ST.hash(a.id, C.y, 5) - ST.hash(b.id, C.y, 5))[0];
    ev('ggame', [star.id], { m: 1, p: sch.i, h: 20, x: { opp: s.g === 8 && T.N ? T.N.name : D.RIVALS[1 + Math.floor(ST.hash(C.day, 3, 1) * (D.RIVALS.length - 1))], us: us, them: them } });
  }
  function girlsEnd() {
    const T = ST.T, C = ST.C, s = T.gt, sch = find('school'); if (!s || s.y !== C.y || !s.g || s.done || !sch) return; s.done = 1;
    const e = ev('gseason', [], { m: s.w >= 7 || s.w === 0 ? 2 : 1, p: sch.i, x: { w: s.w, l: s.l }, c: [T.gtEv] });
    if (s.w >= 7 && ch(0.35)) {
      const t = ev('gtitle', C.students.map(P).filter((p) => p.sex === 'f' && age(p) >= 14.4).slice(0, 8).map((p) => p.id), { m: 4, c: [e], p: sch.i, x: { w: s.w, l: s.l }, f: 3 });
      T.live.map(P).forEach((p) => { ST.mem(p, t, 2); p.n[2] = Math.min(100, p.n[2] + 12); }); s.title = 1;
    }
  }
  function calendar() {
    const T = ST.T, C = ST.C;
    if (C.m === 5 && C.dow === 6 && C.d <= 7) graduation(); // the first Saturday in June (I20)
    if (C.m === 8 && C.d === 1) { const s = find('school'); if (s && !T.flags.schoolClosed) s.biz.cap = clamp(Math.ceil(C.students.length / 20) + 3 - ((T.bud && T.bud.cl) || []).filter((k) => k === 'school').length, 3, 10); }
    // A storm, deep snow or ice on a Friday puts the game off to Saturday at one; then it is played whatever the weather
    // (S4-A, I22). The fair and the Fourth of July parade move a day the same way.
    const bad = (d) => !!(ST.WXGAME && ST.WXGAME[ST.wxOn(d)]);
    if (((C.m === 8 && C.d > 3) || C.m === 9) && C.dow === 5) { if (bad(C.day)) T.flags.gmv = C.day + 1; else game(); }
    if (T.flags.gmv === C.day) { T.flags.gmv = 0; game({ mv: 1, sn: bad(C.day) ? ST.wxOn(C.day) : 0 }); }
    if (C.m === 10 && C.dow === 5 && C.d <= 7) seasonEnd();
    if (C.m <= 1 && C.dow === 5) girls();
    if (C.m === 2 && C.dow === 5 && C.d <= 7) girlsEnd();
    if (C.dow === 1 && C.d <= 7) meeting();
    if (C.y % 2 === 0) { if (C.m === 8 && C.d === 2) announce(); if (C.m === 10 && C.dow === 2 && C.d >= 2 && C.d <= 8) election(); }
    if (C.m === 6 && (C.d === 4 || C.d === 5) && (C.d === 5) === bad(C.day - (C.d === 5 ? 1 : 0))) {
      // (Rained out on the Fourth: the parade goes down Main St on the fifth, whatever the weather.)
      // Led by the oldest who is up to it (I20): not sick, not lost in their memory, not in a low stretch. Else the mayor.
      let old = T.live.map(P).filter((p) => !p.ill && !p.low && ST.memStage(p) < 2).sort((a, b) => a.b - b.b)[0], mayor = 0;
      if (!old && T.council.mayor >= 0 && here(P(T.council.mayor))) { old = P(T.council.mayor); mayor = 1; }
      ev('parade', old ? [old.id] : [], { m: 1, h: 10, x: { a: old ? Math.floor(age(old)) : 0, mayor: mayor, mv: C.d === 5 ? 1 : 0 } });
      T.live.forEach((id) => { const p = P(id); p.n[2] = Math.min(100, p.n[2] + 8); });
    }
    if (C.m === 6 && C.dow === 6 && C.d >= 15 && C.d <= 21) ST.reunions(); // class reunions (S8-B, R38)
    if (C.m === 7 && ((C.dow === 6 && C.d >= 8 && C.d <= 14 && !bad(C.day)) || (C.dow === 0 && C.d >= 9 && C.d <= 15 && bad(C.day - 1)))) {
      const bakers = adultsHere().filter((p) => p.t[TR.soc] > 40 && age(p) > 25), F = T.fair;
      if (bakers.length) {
        const w = bakers.map((p) => [(p.hb && p.hb.bake ? p.hb.bake * 0.8 : ST.hash(p.id, 7, 7) * 20) + rnd() * 50, p]).sort((a, b) => b[0] - a[0]);
        const win = w[0][1], second = w[1] ? w[1][1] : null;
        F[win.id] = (F[win.id] || 0) + 1;
        ev('fair', [win.id].concat(second ? [second.id] : []), { m: F[win.id] >= 3 ? 2 : 1, h: 14, x: { n: F[win.id], mv: C.dow === 0 ? 1 : 0 }, f: 2 });
        win.rep = clamp(win.rep + 3, -100, 100);
        if (second && (F[second.id] || 0) >= 1) { ST.bump(second, win, -7, -3); }
      }
    }
    if (C.m === 11 && C.d === 24) ST.pageant(C); // First Church's families (S9-A, sim11.js)
  }

  // ---------- the outside world ----------
  function world() {
    const T = ST.T, C = ST.C;
    const vac = T.L.filter((l) => l.k === 'home' && !l.hh.length && !l.ab && !l.hold).length + T.L.filter((l) => (l.k === 'apts' || l.k === 'trailer')).reduce((a, l) => a + l.cap - l.hh.length, 0);
    let open = 0; T.L.forEach((l) => { if (l.biz && !l.biz.closed) open += Math.max(0, l.biz.cap - l.biz.staff.length); });
    const idle = adultsHere().filter((p) => p.st === 'jobless').length;
    const needs = Object.keys(T.need || {});
    // (A need written this month may have been filled from inside since: then nobody comes for it, S7 review: two bank
    // managers in seed 3.)
    if (needs.length && vac > 0 && ch(0.3)) { const k = needs[ri(needs.length)], l = T.L[+k]; if (l && l.biz && !l.biz.closed && ST.rolesOpen(l).indexOf(T.need[k]) >= 0) ST.arrive(T.need[k], l); else delete T.need[k]; }
    else if (vac > 0 && ((open - idle >= 2 && ch(0.3 * T.econ.x)) || (T.live.length < 150 && ch(0.3)) || (vac > 1 && ch(ST.TUNE.arrivevac.v * T.econ.x * ST.WY(C.y).leavex * ST.tuneAt('comex', C.y))) || ch(ST.TUNE.arrive.v))) ST.arrive();
    ST.talkAges(T, C.day); // talk dies down after 520 days; serious talk becomes old talk (S6-A, sim9.js)
    T.hang = T.L.filter((l) => !l.bo && ['diner', 'bar', 'church', 'park', 'grocery', 'alley', 'cafe', 'pizza', 'salon', 'library'].indexOf(l.k) >= 0 && !(l.biz && l.biz.closed)).map((l) => l.i);
    // forget the small stuff
    const cut = C.day - 21, E0 = T.E; let lo = T.eid, n = 0;
    // (Somebody's flu that something later cites is kept for good, so the season it came with is too: S17-A. The same for a late frost and for an animal raised for the fair, S21.)
    for (let i = 0; i < E0.length; i++) { const e = E0[i]; if (e.i < lo) lo = e.i; if (e.keep === 1 && e.c && (e.k === 'caught' || e.k === 'quitsmoking' || e.k === 'frostkill')) { const c = T.ei[e.c[0]]; if (c && c.keep > 2) c.keep = 1; } else if (e.keep > 2 && e.k === 'moment' && e.x && e.x.fs && e.c) { const c = T.ei[e.c[0]]; if (c && c.keep > 2 && c.keep < e.keep) c.keep = e.keep; } /* (an animal sold at the fair is kept ten years, and so is the summer it was raised) */ }
    const off = new Uint8Array(T.eid - lo);
    for (let i = 0; i < T.E.length; i++) { const e = T.E[i]; if (e.m === 1 && e.d < cut && (!e.keep || (e.keep > 2 && e.keep < C.day))) { delete T.ei[e.i]; off[e.i - lo] = 1; n++; } } // (keep over 2: kept until that day, S7 review's soups)
    if (n) { T.E = T.E.filter((e) => !off[e.i - lo]); ST.memPrune(T, off, lo); }
    if (C.m === 0) longGone(T, C);
  }
  // What nobody can see any more (PREP before S18): once a year, on the monthly look in January. No dice.
  // Thirty years after a death, only the eight memories the page of the dead shows are kept; thirty years after a home broke up,
  // its machines and its pets' names go (every page that shows them asks for a home that still stands). Who had a small moment lately is only
  // asked for nine days back. And every five years the small things that were kept because something once pointed at them go
  // too, when everybody they happened to has been dead thirty years and nothing anywhere in the town names them any more.
  function longGone(T, C) {
    if (C.far && C.y % 5) return; // (in the far past every fifth year, and the big sweep every tenth)
    const cut = C.day - ST.LONG;
    for (let i = 0; i < T.P.length; i++) { const p = T.P[i]; if (p.d && p.d < cut && p.mem && p.mem.length > 8) ST.trimMem(p, 8); }
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i];
      if (h.gone && h.gone < cut) { if (h.tech) h.tech = 0; if (h.pg) ST.kdel(h, 'pg'); }
    }
    ST.thingsTidy(T, C); ST.vehTidy(T, C); // (S20-B, S20-C)
    if (T.mwho) { const w = {}; let n = 0; for (const k in T.mwho) if (C.day - T.mwho[k] < 9) w[k] = T.mwho[k]; else n++; if (n) T.mwho = w; }
    if (C.y % (C.far ? 10 : 5) === 0 && C.day - T.E[0].d > ST.LONG) sweep(T, cut);
  }
  // Any whole number anywhere in the town that could be an event's id keeps that event (so it can only ever keep too many).
  function sweep(T, cut) {
    const E = T.E, lo = E[0].i, n = T.eid - lo, held = new Uint8Array(n), off = new Uint8Array(n), old = [];
    const mark = (v) => { const k = (v < 0 ? -v : v) - lo; if (k >= 0 && k < n) held[k] = 1; };
    const walk = (o) => { if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (typeof v === 'number') mark(v); else if (v !== null && typeof v === 'object') walk(v); } } else for (const k in o) { const v = o[k]; if (typeof v === 'number') mark(v); else if (v !== null && typeof v === 'object') walk(v); const c = k.charCodeAt(0); if (c > 48 && c < 58) mark(+k); } };
    for (const k in T) if (k !== 'E' && k !== 'ei' && T[k] !== null && typeof T[k] === 'object') walk(T[k]);
    // Newest first: what only a small thing that goes pointed at goes with it.
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i];
      if (e.m === 1 && e.keep === 1 && e.d < cut && !held[e.i - lo]) { let all = true; for (let j = 0; j < e.w.length && all; j++) { const p = T.P[e.w[j]]; if (p && !(p.d && p.d < cut)) all = false; } if (all) { off[e.i - lo] = 1; old.push(e); continue; } }
      if (e.c) for (let j = 0; j < e.c.length; j++) mark(e.c[j]);
      if (e.x) walk(e.x);
    }
    if (!old.length) return;
    for (let i = 0; i < old.length; i++) delete T.ei[old[i].i];
    T.E = E.filter((e) => !off[e.i - lo]);
  }
  ST.longGone = longGone;
  function yearly() {
    const T = ST.T, C = ST.C, y = C.y - 1;
    T.stats.push({ y: y, pop: T.live.length, b: T.yr.b, d: T.yr.d, mar: T.yr.mar, div: T.yr.div, biz: T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed).length, econ: Math.round(T.econ.x * 100), mill: T.flags.millClosed ? 0 : T.L[T.millId].biz.staff.length, kids: C.students.length, mi: T.yr.mi, mo: T.yr.mo, w: T.team[y] ? T.team[y].w : 0, l: T.team[y] ? T.team[y].l : 0, md: (() => { let a = 0; for (let i = 0; i < T.live.length; i++) a += T.P[T.live[i]].md; return T.live.length ? Math.round(a / T.live.length) : 0; })() });
    T.yr = ST.newYr();
    if (!T.flags.bypassProp && y > T.founded + 16 && ch(0.07)) { T.flags.bypassProp = ev('bypassprop', [], { m: 3 }); ST.raise('bypass', T.flags.bypassProp); ST.todo(C.day + 1000 + ri(400), 'bypass'); }
    ST.wyYear(); // last year written down, this year's character, and the drought that starts, goes on or ends (S10-A, sim12.js)
    // People who left (a few come home, the old ones pass), families moving away and the young who swore they would
    // (sim2), and money sent home (sim7): each on its own day of the year from S5-D (sim8.js, ST.calDays).
    // Empty houses go to seed.
    T.L.forEach((l) => {
      if (l.ruin && !l.ruin.h && C.day - l.ruin.d > 730) ST.kdel(l, 'ruin'); // the burned shell is cleared away after two years
      if (l.k !== 'home' || l.hh.length) return;
      if (!l.ab && l.v && C.day - l.v > 2600) { l.ab = C.day; }
      else if (l.ab && C.day - l.ab > 2200) { if (l.fl) ST.nickLot(l, 'flooded'); ST.lotIs(l, 'lot'); l.ab = 0; l.own = -1; l.b = 0; l.was = []; ST.kdel(l, 'wy'); ST.kdel(l, 'mk'); l.v = 0; ST.placesChanged(); }
    });
    T.P.forEach((p) => { if (p.kn && p.kn.length > 10) p.kn = p.kn.filter((i) => !T.R[i].dead); });
    if (T.flags.millClosed) leanYear();
    ST.kset(T, 'vand').vand = 0; ST.kset(T, 'crime').crime = 0;
    ST.X.yearly();
  }
  // After the bypass, the shops that lived on the highway traffic fade. Once a year the paper notices one of them.
  const HWY = ['diner', 'garage', 'motel', 'cafe', 'bar'];
  // (On the town's own day of the year, sim8.js ST.calDays: S5-D, Y11.)
  ST.highway = function highway() {
    const T = ST.T, F = T.flags; if (!F.bypassOpen || !T.ei[F.bypassOpen]) return;
    const hurt = T.L.filter((l) => HWY.indexOf(l.k) >= 0 && l.biz && !l.biz.closed && !l.biz.pub && l.own >= 0 && l.biz.red >= 2 && here(P(l.own)));
    if (!hurt.length) return;
    const l = hurt[ri(hurt.length)], o = P(l.own), n = l.n || 'the shop';
    ev('moment', [o.id], { m: 2, p: l.i, x: { t: pick(['{0} cut the hours at ' + n + '. Since the bypass, Main St is quiet by suppertime.', '{0} counted eleven cars past ' + n + ' on a Saturday. Before the bypass it was a few hundred.', '{0} let the sign at ' + n + ' go dark at night. Nobody comes off the highway this way anymore.']), c: 'work' }, c: [F.bypassOpen] });
  };
  // A few months after the bypass opens or a chain store arrives, the shops it hurts find out how much.
  // t.s lists [place, trade before]; only the ones that really lost business make the paper.
  function shopHit(t) {
    const T = ST.T; if (!T.ei[t.ev]) return;
    (t.s || []).forEach((x) => {
      const l = T.L[x[0]]; if (!l || !l.biz || l.biz.closed || !(x[1] > 0)) return;
      const pct = Math.round((1 - ST.X.trade(l) / x[1]) * 100); if (pct < 6) return;
      ev('shophit', l.own >= 0 && here(P(l.own)) ? [l.own] : [], { m: 2, p: l.i, c: [t.ev], x: { pct: Math.min(60, pct), why: t.why }, f: -2 });
    });
  }
  // The chain has its permit and wants a spot on Main St. A shop standing empty, an empty lot, or after a while a struggling
  // shop whose owner will sell. If nothing comes up in a year, it builds in Milford instead and the permit lapses.
  function dollarOpen(t) {
    const T = ST.T, C = ST.C, n = t.n || 0; if (!T.flags.dollar || T.flags.dollarOpen) return;
    let lot = T.L.find((l) => l.z === 'main' && l.biz && l.biz.closed && !l.biz.pub) || ST.emptyLot('main'), sold = -1;
    if (!lot && n >= 5) {
      const weak = T.L.filter((l) => l.z === 'main' && l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill' && l.k !== 'dollar' && l.biz.red >= 2).sort((a, b) => a.biz.cash - b.biz.cash || a.i - b.i)[0];
      if (weak && ch(0.5)) { const o = weak.own >= 0 ? P(weak.own) : null; if (o && HH(o)) ST.mv('in', null, 'h', HH(o), 12000, 'shopsold'); sold = ST.closeBiz(weak, [t.ev], 'sold'); lot = weak; }
    }
    if (lot) {
      const DS = ['grocery', 'hardware', 'pharmacy', 'thrift'], s = T.L.filter((l) => DS.indexOf(l.k) >= 0 && l.biz && !l.biz.closed && !l.biz.pub).map((l) => [l.i, ST.X.trade(l)]);
      const was = lot.biz && lot.biz.closed ? lot.n || '' : '';
      ST.openBiz(lot, 'dollar', null, 50000); T.flags.dollarOpen = ev('dollaropen', [], { m: 3, c: [t.ev, sold], p: lot.i, x: { was: sold >= 0 ? '' : was } });
      ST.todo(C.day + 120, 'hit', { ev: T.flags.dollarOpen, why: 'dollar', s: s });
      ST.X.shopLocal(T.flags.dollarOpen, DS);
      return;
    }
    if (n < 12) { ST.todo(C.day + 30, 'dollaropen', { ev: t.ev, n: n + 1 }); return; }
    delete T.flags.dollar;
    ev('nnews', [], { m: 2, c: [t.ev], x: { t: 'The Dollar Barn the council approved never found a spot on Main St. It opened in ' + (T.N ? T.N.name : 'Milford') + ' instead.' } });
  }
  function todos() {
    const T = ST.T, C = ST.C; if (!T.todo.length) return;
    const due = T.todo.filter((t) => t.d <= C.day); if (!due.length) return;
    T.todo = T.todo.filter((t) => t.d > C.day);
    due.forEach((t) => {
      if (t.k === 'funeral') ST.funeral(t);
      else if (t.k === 'wedding') ST.wedding(t);
      else if (t.k === 'rebuild') rebuild(t);
      else if (t.k === 'back') backFrom(t);
      else if (t.k === 'jail') ST.jail(t);
      else if (t.k === 'release') ST.release(t);
      else if (t.k === 'fundraiser') fundraiser(t);
      else if (t.k === 'unflag') delete T.flags[t.flag];
      else if (t.k === 'bypass') {
        // T.flags.bypass is the council's resolution against it; the road itself is T.flags.bypassOpen.
        T.council.issues = T.council.issues.filter((i) => i.k !== 'bypass');
        if (T.flags.bypassStop) {
          // The year we stopped the bypass: the whole town remembers it, and in time it becomes a story they tell.
          const pe = T.ei[T.flags.bypassStop], lead = pe && pe.k === 'petition' && pe.w.length && here(P(pe.w[0])) ? P(pe.w[0]) : null;
          const e = ev('bypasscancel', lead ? [lead.id] : [], { m: 4, c: [T.flags.bypassProp, T.flags.bypassStop], x: { won: 1 }, f: 3 });
          T.live.map(P).forEach((p) => { ST.mem(p, e, 2); p.n[2] = Math.min(100, p.n[2] + 10); });
          if (lead) lead.rep = clamp(lead.rep + 15, -100, 100);
          T.council.seats.map(P).forEach((p) => { p.rep = clamp(p.rep + 4, -100, 100); });
        } else {
          const lv = T.council.last.bypass, lost = lv && T.ei[lv] && T.ei[lv].x && !T.ei[lv].x.pass ? lv : -1;
          const s = T.L.filter((l) => HWY.indexOf(l.k) >= 0 && l.biz && !l.biz.closed && !l.biz.pub).map((l) => [l.i, ST.X.trade(l)]);
          T.flags.bypassOpen = ev('bypassbuilt', [], { m: 4, c: [T.flags.bypassProp, lost] });
          ST.todo(C.day + 120, 'hit', { ev: T.flags.bypassOpen, why: 'bypass', s: s });
        }
      }
      else if (t.k === 'drought') { ST.dryStart(ev('drought', [], { m: 3 })); T.L.forEach((l) => { if (l.k === 'farm' && l.biz && !l.biz.closed) { ST.mv('b', l, 'out', null, 6000, 'drought'); ST.X.dbAdd(l, 'o', 6000); } }); }
      else if (t.k === 'dollaropen') dollarOpen(t);
      else if (t.k === 'millshut') millShut(t);
      else if (t.k === 'hit') shopHit(t);
      else if (t.k === 'streetopen') ST.X.streetOpen(t);
      else if (t.k === 'trial') ST.X.todo(t);
      else if (ST.TODO[t.k]) ST.TODO[t.k](t);
      else if (t.k === 'merge') {
        if (T.flags.keepSchool || T.flags.schoolClosed) return;
        T.council.issues = T.council.issues.filter((i) => i.k !== 'merge');
        if (C.students.length >= 40) { ev('mergeoff', [], { m: 3, c: [T.mergeEv], f: 2 }); return; }
        const s = find('school'), e = ev('schoolclosed', [], { m: 5, c: [T.mergeEv, T.council.last.merge], p: s.i, x: { n: C.students.length }, f: -3 });
        s.biz.staff.slice().map(P).forEach((p) => ST.lose(p, 'closed', [e])); s.biz.cap = 0; s.biz.closed = C.day; ST.placesChanged(); ST.X.dbClose(s); T.flags.schoolClosed = e; T.live.map(P).forEach((p) => ST.mem(p, e, -2));
      }
    });
  }
  // ---------- small moments: the texture of an ordinary day. Kept three weeks, then forgotten. ----------
  // [text, first month, last month (0 = January), when it can happen]. "when" may give: dow (days of the week),
  // term (a school day), min / max (ages), d0 / d1 (days of the month), h (the hour it happens), kid (the friend
  // has a child old enough). Most fit any time of year.
  const SCH = { term: 1, min: 6 };
  const KID = [['{0} lost a tooth and is charging a nickel to see it.', 0, 11, { min: 5, max: 9 }], ['{0} learned to ride a bike on Maple St.', 3, 9, { min: 4, max: 8 }], ['{0} brought home a stray kitten and a speech about it.', 0, 11], ['{0} won the school spelling bee.', 8, 4, { term: 1, min: 7 }], ['{0} got sent home for fighting at recess.', 8, 4, { term: 1, min: 6, h: 11 }], ['{0} caught a catfish in the creek.', 4, 8, { min: 5 }], ['{0} sold lemonade on Main St.', 5, 7, { min: 5 }], ['{0} fell out of the big oak at the park and came home with a cast.', 4, 9, { min: 5 }], ['{0} asked the pastor a question {he} couldn’t answer.', 0, 11, { dow: [0], h: 12, min: 5 }], ['{0} ran away from home and got as far as the park.', 3, 9], ['{0} built a snow fort and declared it a country.', 11, 1], ['{0} got a tongue stuck to the flagpole. Briefly.', 0, 1, SCH], ['{0} mailed a letter to Santa without a stamp. It got there.', 11, 11, { d1: 22 }], ['{0} wore the Halloween costume to school a week early.', 9, 9, { term: 1, min: 5, d0: 18, d1: 27 }], ['{0} brought a frog to show and tell. It got loose.', 3, 5, { term: 1, min: 5, max: 8 }], ['{0} read every book on the bottom shelf at the library.', 0, 11, { min: 6 }], ['{0} taught the dog to shake and will show anyone who asks.', 0, 11], ['{0} gave a report on the mill and got an A.', 8, 4, { term: 1, min: 8 }], ['{0} got lost at the county fair for ten whole minutes.', 7, 7], ['{0} set up a stand selling rocks. Business is slow.', 4, 8, { min: 5 }], ['{0} was up before anyone to watch the Saturday cartoons.', 0, 11, { dow: [6], h: 7, min: 4, y1: 2005 }]];
  const TEEN = [['{0} was caught skipping school down by the creek.', 8, 4, { term: 1, h: 11 }], ['{0} mowed lawns all week to buy a guitar.', 4, 8], ['{0} stayed out past curfew and came home to the porch light on.', 0, 11, { h: 23 }], ['{0} was seen learning to drive in the church parking lot.', 0, 11, { min: 15, dow: [0, 6] }], ['{0} got asked to the dance and said yes.', 8, 4, { min: 14 }], ['{0} painted a bedroom black without asking.', 0, 11], ['{0} shoveled half the walks on Elm St for five dollars each.', 11, 1], ['{0} got a first paycheck and spent it by Sunday.', 5, 7, { min: 15 }], ['{0} started a band in the garage. The neighbors have been patient.', 0, 11, { h: 19 }], ['{0} drove out to the county line just to see what it felt like.', 0, 11, { min: 16 }], ['{0} was dared to jump off the creek bridge and did.', 5, 7], ['{0} dyed the bathroom sink blue by accident.', 0, 11], ['{0} sat on the water tower road with the radio on until late.', 3, 9, { min: 16, h: 23, y1: 2005 }], ['{0} was caught with a phone in class. It’s on the teacher’s desk until Friday.', 8, 4, { term: 1, h: 11, y0: 2004 }], ['{0} texted until two in the morning and slept through first period.', 8, 4, { term: 1, h: 8, y0: 2006 }], ['{0} tied up the telephone until somebody pulled the cord.', 0, 11, { h: 20, y1: 1999 }], ['{0} spent the whole paper-route money at the video store.', 0, 11, { y0: 1986, y1: 2007 }]];
  const PALS = [['{0} and {1} sat on the porch until dark.', 4, 9, { h: 21 }], ['{0} helped {1} put up a storm door.', 8, 10], ['{0} brought {1} a pie for no reason.', 0, 11], ['{0} and {1} went fishing and caught nothing.', 3, 9], ['{0} lent {1} the good ladder.', 2, 10], ['{0} and {1} played cards until midnight.', 0, 11, { h: 23, dow: [5, 6] }], ['{0} pulled {1}’s truck out of the ditch on the county road.', 11, 11], ['{0} and {1} split a cord of firewood between them.', 9, 11], ['{0} and {1} sat out on the ice all day for two perch.', 0, 1, { h: 17, dow: [0, 6] }], ['{0} and {1} canned tomatoes all afternoon.', 7, 8, { h: 17 }], ['{0} and {1} watched the game on the good TV.', 8, 11, { dow: [0, 1, 4] }], ['{0} and {1} drove to Milford for a part and stayed for lunch.', 0, 11], ['{0} left a sack of zucchini on {1}’s porch and ran.', 6, 7], ['{0} shoveled {1}’s walk before anyone was up.', 0, 1, { h: 6 }], ['{0} gave {1} a jump in the grocery parking lot.', 0, 11], ['{0} and {1} argued about the best way to smoke a brisket and settled nothing.', 4, 8], ['{0} taught {1}’s oldest to drive stick.', 3, 9, { kid: 15 }], ['{0} and {1} talked over the fence for an hour with the mower still running.', 4, 8], ['{0} sent {1} a picture of a deer. It was mostly thumb.', 9, 11, { y0: 2011 }]];
  const SOLO = [['{0} finally fixed the porch step.', 3, 9], ['{0} burned the Sunday roast and ordered pizza.', 0, 11, { dow: [0], h: 14 }], ['{0}’s truck wouldn’t start. Again.', 10, 11], ['{0} won {$40} on a scratch ticket and told everyone.', 0, 11, { lot: 1 }], ['{0} found a twenty in an old coat.', 9, 11], ['{0} hung the Christmas lights before Thanksgiving. People have opinions.', 10, 10, { d1: 22 }], ['{0} planted tomatoes too early.', 3, 3], ['{0} picked the first tomato of the year and showed it around.', 6, 6], ['{0} repainted the mailbox.', 4, 8], ['{0} stood at the creek a long while.', 0, 11], ['{0} backed into the mailbox and blamed the mailbox.', 0, 11], ['{0} got a letter and read it three times on the porch.', 0, 11, { dow: [1, 2, 3, 4, 5, 6] }], ['{0} locked the keys in the truck with it running.', 0, 11], ['{0} fed a stray dog and now has a dog.', 0, 11], ['{0} took the long way home, past the old house.', 0, 11], ['{0} cleaned out the garage and found the good hammer.', 3, 9], ['{0} tried the new place in Milford and won’t be going back.', 0, 11], ['{0} mowed at seven on a Sunday morning. It was noticed.', 4, 8, { dow: [0], h: 7 }], ['{0} raked the whole yard and then the wind came up.', 9, 10], ['{0} sat in the truck in the driveway until the song finished.', 0, 11], ['{0} waved at a stranger’s car out of habit.', 0, 11], ['{0} bought the last snow shovel at the hardware store.', 11, 1, { dow: [1, 2, 3, 4, 5, 6] }], ['{0} left the porch light on all night for nobody in particular.', 0, 11, { h: 23 }], ['{0} went through the old photo albums.', 0, 11], ['{0} put too much salt on the front steps.', 0, 1], ['{0} drove out to look at the Christmas lights on Maple St.', 11, 11, { h: 20, min: 16 }], ['{0} wrote a letter to the paper about the potholes.', 1, 3], ['{0} gave up on the crossword and blamed the crossword.', 0, 11], ['{0} paid for the coffee of whoever was next in line.', 0, 11, { h: 8 }], ['{0} went to bed at eight and felt no shame.', 0, 11, { h: 20 }], ['{0} spent the afternoon looking for reading glasses that were on the whole time.', 0, 11, { h: 16 }], ['{0} stood on the roof turning the antenna while somebody inside yelled “there.”', 0, 11, { h: 18, y1: 1992 }], ['{0} returned the videos late. Again.', 0, 11, { y0: 1986, y1: 2007 }], ['{0} got a new phone and can’t make it stop talking.', 0, 11, { min: 55, y0: 2012 }]];
  // A line that fits the month, the day and the person, and hasn't been used in the last couple of weeks. Returns [text, hour].
  const when = (w, p, q) => {
    const C = ST.C, a = p ? age(p) : 30, term = C.dow >= 1 && C.dow <= 5 && !(C.m >= 5 && C.m <= 7) && !(C.m === 11 && C.d > 21) && !(ST.schoolOff && ST.schoolOff(C.day, C)) && !ST.T.flags.schoolClosed;
    return !w || ((!w.dow || w.dow.indexOf(C.dow) >= 0) && (!w.term || term) && (w.min == null || a >= w.min) && (w.max == null || a < w.max + 1) && (w.d0 == null || C.d >= w.d0) && (w.d1 == null || C.d <= w.d1) && (!w.kid || (q && q.kids.some((k) => here(P(k)) && age(P(k)) >= w.kid && age(P(k)) < 30))) && (!w.lot || ST.WY(C.y).lottery >= 1) && (!w.y0 || C.y >= w.y0) && (!w.y1 || C.y <= w.y1));
  };
  const fits = (list, m, p, q) => {
    const T = ST.T, day = ST.C.day;
    const ok = list.filter((x) => (x[1] <= x[2] ? m >= x[1] && m <= x[2] : m >= x[1] || m <= x[2]) && when(x[3], p, q));
    if (!ok.length) return null;
    const fresh = ok.filter((x) => !(T.mused[x[0]] && day - T.mused[x[0]] < 16)); const x = pick(fresh.length ? fresh : ok); T.mused[x[0]] = day;
    const pa = x[0].indexOf('{he}') >= 0 ? (T.L.find((l) => l.k === 'church') || { biz: null }) : null, pst = pa && pa.biz ? pa.biz.staff.map(P).find((y) => y.job.role === 'pastor') : null;
    return [x[0].replace('{he}', pst && pst.sex === 'f' ? 'she' : 'he'), x[3] && x[3].h];
  };
  // [text, when]: the work a moment shows has to be a working day for it.
  const WORKM = { 'line worker': '{0} pulled a double at the mill.', foreman: '{0} sent the whole line home early, on the clock.', machinist: '{0} got line two running with a part from a lawnmower.', teacher: ['{0} kept the whole class in at recess.', { term: 1, h: 12 }], coach: ['{0} ran the team until dark.', { term: 1, h: 19 }], server: '{0} got a twenty-dollar tip from a stranger passing through.', cook: '{0} tried a new special. It did not catch on.', bartender: ['{0} cut somebody off and drove them home.', { h: 23 }], cashier: '{0} caught a kid pocketing candy and paid for it out of {0h} own pocket.', mechanic: '{0} fixed a stranger’s radiator and wouldn’t take a dime.', nurse: ['{0} sat with a patient long after the shift ended.', { h: 19 }], doctor: '{0} made a house call out on the county road.', deputy: '{0} pulled someone over for a taillight and let it go with a warning.', 'police chief': '{0} drove the same loop through town three times.', pastor: ['{0} rewrote Sunday’s sermon on Saturday night.', { dow: [6], h: 22 }], farmhand: '{0} chased a loose cow down the county road.', librarian: '{0} waived every late fee in town for a day.', 'road crew': '{0} patched the pothole on Elm. Again.', owner: ['{0} swept the front walk before opening, same as every day.', { h: 7 }], 'town clerk': '{0} found a zoning map from 1971 and got lost in it.', teller: '{0} counted the drawer four times and came up a dollar over.', baker: ['{0} was up at three to get the bread in.', { h: 5 }], vet: '{0} got a sock out of somebody’s dog.', 'vet tech': '{0} was scratched twice before lunch and still said good kitty.', groomer: '{0} washed a dog that had met a skunk. Then washed it again.', stylist: '{0} heard everything there was to hear, and said none of it.' };
  function moments() {
    const T = ST.T; if (!T.mused) { ST.kset(T, 'mused').mused = {}; ST.kset(T, 'mwho').mwho = {}; }
    const n = 3 + ri(4), pl = (k) => { const l = T.L.find((x) => x.k === k && !(x.biz && x.biz.closed)); return l ? l.i : undefined; };
    const mk0 = (w, t, c, o) => ev('moment', w, { m: 1, p: o && o.p, h: o && o.h, x: Object.assign({ t: t, c: c }, o && o.s ? { s: 1 } : null) });
    // Strays that get taken in become the household's pet, and a trick is really learned (S13-B, D48, sim15.js): a dog that can, and a child of 8 it is close to.
    const mk = (w, t, c, o) => {
      const h = w.length ? HH(P(w[0])) : null; let a = null, tr = null;
      t = t.replace('{$40}', ST.cash(40, ST.C.day)); // that year's dollars (I36)
      if (t.indexOf('fed a stray dog') >= 0) { a = h ? ST.X.strayIn(h, 'dog', P(w[0])) : null; if (!a) return -1; t = '{0} fed a stray dog and now has a dog named ' + a.n + '.'; }
      else if (t.indexOf('stray kitten') >= 0) { a = h ? ST.X.strayIn(h, 'cat', P(w[0])) : null; if (!a) return -1; t = '{0} brought home a stray kitten and a speech about it. The kitten is called ' + a.n + ' now.'; }
      else if (t.indexOf('taught the dog') >= 0) { tr = h ? ST.X.teach(h, P(w[0]), 2) : null; if (!tr) return -1; t = ST.X.taughtW(tr, 2); }
      else if (t.indexOf('big oak') >= 0) ST.X.cast(P(w[0]));
      const e = mk0(w, t, c, o); if (a) { a.ev = ST.X.hold(e); ST.T.ei[e].x.an = a.i; } if (tr) { ST.T.ei[e].x.an = tr.i; ST.T.ei[e].x.tr = 2; } return e;
    };
    for (let i = 0; i < n; i++) {
      const p = P(T.live[ri(T.live.length)]), a = age(p), h = HH(p), r = rnd(); if (!h || p.d || p.aw || a < 4) continue;
      if (T.mwho[p.id] && ST.C.day - T.mwho[p.id] < 9) continue;
      T.mwho[p.id] = ST.C.day;
      if (a < 12) { const f = fits(KID, ST.C.m, p); if (f) mk([p.id], f[0], 'family', { h: f[1] }); continue; }
      if (a < 19) {
        const school = when({ term: 1 }, p);
        // Behind the school only when there is school; on weekends and in the holidays it is down by the creek.
        if (p.dt >= 0 && r < 0.5) mk([p.id, p.dt], school ? '{0} and {1} were seen holding hands behind the school.' : '{0} and {1} were seen holding hands down by the creek.', 'love', { h: 15 });
        else if (r < 0.75) { const f = p.t[TR.amb] > 65 && r < 0.2 && school ? ['{0} told everyone at lunch about leaving this town for good.', 12] : fits(TEEN, ST.C.m, p); if (f) mk([p.id], f[0], p.t[TR.temper] > 70 ? 'trouble' : 'family', { h: f[1] }); }
        continue;
      }
      const sp = p.sp >= 0 ? P(p.sp) : null;
      if (p.afr != null && p.afr >= 0 && here(P(p.afr)) && r < 0.6) mk([p.id, p.afr], '{0}’s truck was parked behind {1f}’s place after dark.', 'gossip', { s: 1, h: 21 });
      else if (p.st === 'jobless' && p.drink >= 1 && r < 0.6 && pl('bar') != null) mk([p.id], '{0} was at the bar by three in the afternoon.', 'trouble', { p: pl('bar'), h: 15 });
      else if (p.grief > 60 && p.why.grief != null && T.ei[p.why.grief] && r < 0.6) mk([p.id, T.ei[p.why.grief].w[0]], '{0} spent an hour at {1f}’s grave.', 'loss', { p: pl('cemetery'), h: 10 + ri(6) });
      else if (h.sav < -1500 && r < 0.45) mk([p.id], pick(['{0} counted what was left in the coffee can. Twice.', '{0} sat in the truck a while before going inside.', '{0} told the kids the fair was “maybe next year.”']), 'money', { s: 1, h: 18 + ri(4) });
      else if (sp && here(sp) && ST.aff(p, sp) < 5 && r < 0.5) mk([p.id], '{0} slept on the couch again.', 'love', { s: 1, h: 23 });
      else if (p.job && p.job.role === 'owner' && T.L[p.job.pl].biz.red >= 3 && r < 0.6) mk([p.id], '{0} stayed late going over the books.', 'money', { p: p.job.pl, h: 21 });
      else if (p.dt >= 0 && here(P(p.dt)) && r < 0.6) mk([p.id, p.dt], pick(['{0} and {1} were seen together at the diner.', '{0} and {1} walked the creek road at sundown.', '{0} and {1} went to the county fairgrounds and came back late.']), 'love', { h: 18 + ri(3) });
      else if (a > 74 && h.m.length === 1 && r < 0.4) { if (r < 0.2) mk([p.id], '{0} waited by the phone all afternoon. Nobody called.', 'loss', { s: 1, h: 17 }); else mk([p.id], '{0} told the one about the old days again at the diner. Everybody let {0m}.', 'town', { p: pl('diner'), h: 8 }); }
      else if (p.t[TR.nosy] > 62 && p.kn && p.kn.length && r < 0.5) { const ru = T.R[p.kn[ri(p.kn.length)]]; if (ru && !ru.dead && ru.k === 'mill') { const mb = T.L[T.millId].biz; if (ru.kn[p.id] != null && (mb.sw || mb.notice) && !mb.closed) mk([p.id], '{0} told everybody at ' + pick(['the salon', 'the diner', 'the church steps', 'the grocery']) + ' the mill is closing.', 'gossip', { h: 9 + ri(8) }); } else if (ru && !ru.dead && ru.ab.indexOf(p.id) < 0 && ru.k !== 'health' && ru.kn[p.id] != null && T.P[ru.v[ru.kn[p.id]].w[0]] && !T.P[ru.v[ru.kn[p.id]].w[0]].d) mk([p.id, ru.v[ru.kn[p.id]].w[0]], '{0} had plenty to say about {1} at ' + pick(['the salon', 'the diner', 'the church steps', 'the grocery']) + '.', 'gossip', { h: 9 + ri(8) }); }
      else if (r < 0.3) {
        let ks = ST.rkeys(p).filter((k) => p.r[k][0] > 45 && here(P(+k)) && P(+k).hh !== p.hh && age(P(+k)) >= 19);
        // A friend next door first, when there is one (S1-A; play only).
        if (!ST.coarse && ks.length > 1) { const nb = ks.filter((k) => ST.isNb(p, P(+k))); if (nb.length) ks = nb; }
        if (ks.length) { const q = P(+ks[ri(ks.length)]), f = fits(PALS, ST.C.m, p, q); if (f) { mk([p.id, q.id], f[0], 'family', { h: f[1] != null ? f[1] : 16 + ri(5) }); ST.bump(p, q, 2, 1); } }
      } else if (r < 0.55 && p.job && WORKM[p.job.role] && when(Object.assign({ dow: [1, 2, 3, 4, 5] }, typeof WORKM[p.job.role] === 'string' ? null : WORKM[p.job.role][1]), p)) {
        const l = T.L[p.job.pl], w = typeof WORKM[p.job.role] === 'string' ? [WORKM[p.job.role], {}] : WORKM[p.job.role];
        mk([p.id], p.job.role === 'owner' && l.biz.cap > l.biz.staff.length && ch(0.5) ? '{0} put a HELP WANTED sign in the window.' : w[0].replace(' herself', p.sex === 'm' ? ' himself' : ' herself'), 'work', { p: l.i, h: w[1].h != null ? w[1].h : 9 + ri(8) });
      } else if (r < 0.85) { const f = fits(SOLO, ST.C.m, p); if (f) mk([p.id], f[0], 'town', { h: f[1] }); }
    }
    if (T.wx.k === 'snow' && T.wx.snow > 4 && ch(0.3)) mk([], 'Kids sledded the hill behind the school until the streetlights came on.', 'weather', { h: 17 });
  }

  // ---------- one day ----------
  ST.stepDay = () => {
    const T = ST.T; T.day++; ST.HQ.length = 0;
    // A planted fault for tests/many.js --self-test (S0.7-B): never set in the app, reads no dice, changes nothing.
    if (ST.TEST.throwAt === T.day) throw new Error('a planted fault on day ' + T.day + ' (ST.TEST.throwAt, tests only)');
    // Nothing kept for one day may live into the next (PLAN 1.4).
    { const K = ST.K(T); K.day = {}; K.wd = null; K.at = null; }
    // C.far: the town's past up to ten years before arrival (S20 PREP). There the slow weekly things that only drift are looked at
    // less often, for as many weeks at once: hobbies, bodies, gifts, strain, crowds, ties that fade, a pet's favorites. The last
    // ten years are written as closely as ever.
    const C = ST.C = Object.assign({ day: T.day, far: ST.coarse && T.day < T.start - 3652 }, ST.ymd(T.day));
    if (!T.yr) T.yr = ST.newYr();
    if (!T.todo) T.todo = [];
    ST.cenCount(C); // the census, on April 1 of a year ending in 0, before anything else happens that day
    if (!T.hang) T.hang = [];
    C.students = [];
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; if (p.st === 'student') C.students.push(p.id); }
    if (C.m === 0 && C.d === 1) yearly();
    weather();
    todos();
    // The month's business is spread over the month, so the town's news isn't all dated the 1st: the money side
    // on the 1st, each shop's books on its own day, hiring on the 8th, households on the 15th, the wider world and
    // the council's agenda on the 22nd.
    if (C.d === 1) { econ(); ST.X.spend(); ST.X.monthly(); }
    // The mill's month (orders, layoffs, hiring, shifts) on its first working day, never New Year's Day or a weekend
    // (S5-D, Y11: on the 1st it put a twelfth of the year's layoffs on January 1, when the mill is shut).
    if (ST.firstWork(C) && !ST.upSkip(T, C)) mill();
    if (C.d <= 28) { if (!ST.upSkip(T, C)) ST.X.hhMonth(C); businesses(); }
    if (C.d === 8) hiring();
    households(); // (the animals: sim15.js, on the household's own day too)
    if (C.d === 22) { world(); issues(); }
    // A fire, or a wreck out of nowhere: one chance a month each, on a day of the month that is never the same twice running
    // (S15 review: every fire in the town's history was dated the 22nd).
    if (C.d <= 28) { const ym = C.y * 12 + C.m; if (C.d === 1 + Math.floor(ST.hashK(T.seed, ym, 'fireday') * 28) && ch((C.m === 11 || C.m < 2 ? 1.36 : 0.88) / 75 /* (stoves and furnaces: a third of the year's fires come in December to February, as many a year as before, S19-C) */)) fire(); if (C.d === 1 + Math.floor(ST.hashK(T.seed, ym, 'wreckday') * 28) && ch(0.004)) { const a = adultsHere().filter(ST.drives); if (a.length) ST.crash(ST.pickTired(a, 3), false); } } // (short of sleep, a little likelier: S16-A)
    calendar();
    ST.X.daily();
    ST.outDay(C);
    { const hk = ST.HK.day; for (let i = 0; i < hk.length; i++) hk[i](C); }
    if (!ST.coarse) moments();
    // (One talk stands for three in the past, for four in the far past.)
    const mul = C.far ? 4 : ST.coarse ? 3 : 1, rate = C.far ? ST.THIN.talk[0] * 0.75 : ST.THIN.talk[ST.coarse ? 0 : 1], live = T.live;
    // Some people talk to someone today; a seventh of the town gets its weekly look.
    const n = live.length, talks = Math.floor(n * rate * (!ST.coarse && ST.lockOn() ? 0.5 : 1) + rnd()), turn = (7 - C.day % 7) % 7;
    if (!ST.coarse) ST.placeKeep(true);
    for (let i = 0; i < talks; i++) { const p = T.P[live[ri(n)]]; if (!p.d && !p.aw) ST.interact(p, mul); }
    ST.placeKeep(false);
    // Reserve 15 (PLAN 1.7.2): the ids whose turn it is, split once per list of the living (T.live is only ever replaced,
    // never changed in place, so the split stays true until the next one). Same people in the same order: same town.
    const tl = ST.turns(live)[turn];
    for (let i = 0; i < tl.length; i++) { const p = T.P[tl[i]]; if (!p.d && !p.aw && !p.fell) ST.weekly(p); } // (lying where they fell: no turn that week, S5 review)
    if (T.seatGap) fillSeats();
    // Usuals whose reason or place is gone end with the day (S1-B, sim5.js; no dice).
    ST.rtEnd(); ST.aloneEnd(); ST.anEnd();
  };
  // The living split by id % 7, kept for one T.live array (never saved; a new array makes a new split).
  let turnsOf = null, turnsB = null;
  ST.turns = (live) => {
    if (live !== turnsOf) { const b = [[], [], [], [], [], [], []]; for (let i = 0; i < live.length; i++) b[live[i] % 7].push(live[i]); turnsOf = live; turnsB = b; }
    return turnsB;
  };
  // The month's first working day: Monday to Friday, and in January not New Year's Day. Pure.
  ST.firstWork = (C) => {
    const wk = C.dow >= 1 && C.dow <= 5;
    if (C.m === 0) return (C.d === 2 && C.dow >= 2 && wk) || (C.dow === 1 && C.d >= 2 && C.d <= 4);
    return (C.d === 1 && wk) || (C.dow === 1 && (C.d === 2 || C.d === 3));
  };
  // A save from before S5-D (T.vd[11], the day the data step ran: the last day its old code played) already had this
  // month's mill and households on the 1st and this year's yearly turns on January 1: the rest of that month (or year)
  // skips them instead of running them twice (S5 review). New towns have no T.vd[11].
  ST.upSkip = (T, C, yearly) => { const u = T.vd ? T.vd[11] : null; if (u == null || C.day <= u) return false; const c = ST.ymd(u); return c.y === C.y && (yearly || c.m === C.m); };
  ST.runTo = (day) => { while (ST.T.day < day) ST.stepDay(); };

  // ---------- saving ----------
  // The list of names in use is saved too: a reopened town must pick the same names as one left running.
  ST.pack = () => JSON.stringify(ST.plainTown(ST.T));
  // The lighter save the app writes. Everything is the same as ST.pack except three things nothing reads any more:
  // people who died more than 30 years ago, here or away, drop what only the living use (their reasons, needs and fears, what
  // they were after, their old commitments, and that they had no best friend at school; their ties, memories and favors stay, because obituaries and pages still show them),
  // and talk that started more than ten years ago and has died down (all talk does within 520 days) forgets who
  // heard it and where. The screens are the same whether or not the app has been reopened (tests/screens.js compares them;
  // UI.rumor says so for old talk either way). A town opened from it goes on exactly like one left running
  // (tests/many.js). The town in memory is never changed.
  // Ties are written shorter too (S1): the day two people met and the day they last spoke counted back from the day in
  // rd (the save's own day), and no feud left out ([affection, trust, days since met, days since last] and the feud
  // event only when there is one). ST.unpack turns them back; a save without rd (every older one) is read as it is.
  ST.LONG = 365 * 30;
  const tiesOut = (r, D) => { const o = {}; for (const k in r) { const x = r[k]; o[k] = x.length === 5 && !x[4] ? [x[0], x[1], D - x[2], D - x[3]] : [x[0], x[1], D - x[2], D - x[3], x[4]]; } return o; };
  const tiesIn = (r, D) => { for (const k in r) { const x = r[k]; x[2] = D - x[2]; x[3] = D - x[3]; if (x.length === 4) x.push(0); } };
  // The record is written as rows, not objects (PREP before S14): [kind, days since the row before, ids since the row
  // before, hour, how big, kept, place, who, x, causes], cut short after the last one there is, null for none. Two in
  // five bytes of a very old town's save were the names of those ten fields, written 60,000 times over. An event with
  // anything else in it is written whole, as before; every older save is read as it is. evIn gives back the same events,
  // with their fields in the order ST.ev makes them.
  const EVF = { i: 1, d: 1, h: 1, k: 1, w: 1, m: 1, p: 1, x: 1, c: 1, keep: 1 };
  const evOut = (E) => {
    const out = []; let d = 0, i = 0;
    for (let n = 0; n < E.length; n++) {
      const e = E[n]; let odd = e.keep === null || e.p === null || e.x === null || e.c === null; for (const f in e) if (!EVF[f] && e[f] !== undefined) odd = true;
      if (odd) out.push(e);
      else {
        const r = [e.k, e.d - d, e.i - i, e.h, e.m];
        const v = [e.keep, e.p, e.w, e.x, e.c]; let k = 5; while (k && v[k - 1] === undefined) k--;
        for (let j = 0; j < k; j++) r.push(v[j] === undefined ? null : v[j]);
        out.push(r);
      }
      d = e.d; i = e.i;
    }
    return out;
  };
  const evIn = ST.evIn = (E) => {
    let d = 0, i = 0;
    for (let n = 0; n < E.length; n++) {
      const r = E[n]; let e = r;
      if (Array.isArray(r)) {
        e = E[n] = { i: i + r[2], d: d + r[1], h: r[3], k: r[0], w: r[7], m: r[4] };
        if (r[6] != null) e.p = r[6]; if (r[8] != null) e.x = r[8]; if (r[9] != null) e.c = r[9]; if (r[5] != null) e.keep = r[5];
      }
      d = e.d; i = e.i;
    }
    return E;
  };
  ST.packLight = () => {
    const T = ST.T, cut = T.day - ST.LONG, rcut = T.day - 3650, D = T.day;
    const none = (c) => { for (const k in c) if (c[k] !== -1) return false; return true; };
    const short = (p) => { if (!p.d || p.d > cut) return p; const q = Object.assign({}, p); q.why = {}; q.goal = null; q.com = null; q.n = 0; q.fear = ''; if (q.ch && none(q.ch)) q.ch = {}; return q; };
    const o = ST.plainTown(T, (k, v) => {
      if (k === 'rd') return null;
      if (k === 'P') return T.P.map((p) => { const q = ST.slim(short(p)); if (q.r) q.r = tiesOut(q.r, D); return q; });
      if (k === 'R') return T.R.map((r) => (r.dead && r.born < rcut && (r.at || Object.keys(r.kn).length) ? Object.assign({}, r, { kn: {}, at: undefined, dq: undefined, no: undefined, cf: undefined, jb: undefined }) : r)); // where they heard it goes too (PREP before S14: UI.rumor stopped showing it at the same ten years); who doubted it (and who was told it in confidence, S6-A) goes with who heard it (S2-C: the law k-doubt)
      if (k === 'E') return evOut(T.E);
      if (k === 'L') return T.L.map((l) => { const q = ST.plainL(l); if (!l.db) return q; const w = q === l ? Object.assign({}, l) : q; w.db = ST.X.dbOut(l.db); return w; }); // a book's months written short (S1.5-B)
      return undefined;
    });
    o.rd = D;
    return JSON.stringify(o);
  };
  ST.unpack = (str) => {
    ST.simCheck();
    return opened(JSON.parse(str));
  };
  function opened(T0) {
    evIn(T0.E); // (the record's rows back into events, ST.packLight)
    const T = ST.shape('T', T0);
    // Ties written short (ST.packLight). rd is left undefined, not deleted (a deleted key would make the town slower to
    // read): no save writes an undefined value.
    if (T.rd != null) { const D = T.rd; for (let i = 0; i < T.P.length; i++) if (T.P[i].r) tiesIn(T.P[i].r, D); T.rd = undefined; }
    // A book's months written short (ST.packLight, S1.5-B) are read back into lines.
    for (let i = 0; i < T.L.length; i++) { const db = T.L[i].db; if (db && typeof db.m === 'string') db.m = ST.X.dbParse(db.m); }
    const saved = T.names; T.ei = {}; T.names = {}; T.P = T.P.map((p) => ST.thaw(ST.fat(p))); T.H = T.H.map((h) => ST.shape('H', h)); T.L = T.L.map((l) => { if (l.biz) l.biz = ST.shape('B', l.biz); return ST.shape('L', l); });
    T.E.forEach((e) => { T.ei[e.i] = e; });
    if (saved && typeof saved === 'object') T.names = saved; else T.P.forEach((p) => { if (!p.d) T.names[p.fn + ' ' + p.ln] = 1; });
    ST.T = T; ST.C = Object.assign({ day: T.day }, ST.ymd(T.day));
    if (ST.X) ST.X.upgrade(T); ST.X.tidy(T);
    // What the upgrade added to an old save's town, homes and lots gets its place in the order now, so a later field comes after it.
    ST.keptOrder('T', T); T.H.forEach((h) => ST.keptOrder('H', h)); T.L.forEach((l) => { ST.keptOrder('L', l); if (l.biz) ST.keptOrder('B', l.biz); });
    ST.C.students = T.live.filter((id) => T.P[id].st === 'student');
    return T;
  }
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
