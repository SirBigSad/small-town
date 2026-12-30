// Small Town: people's lives. Talking, gossip, love, marriage, children, work, drink, trouble, illness, death, moving.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, rnd = ST.rnd, ri = ST.ri, pick = ST.pick, ch = ST.ch, clamp = ST.clamp, P = ST.P, here = ST.here, HH = ST.HH;
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const ev = ST.ev;
  const why = (p, k) => (p.why[k] != null ? p.why[k] : -1);
  ST.todo = (d, k, o) => { ST.T.todo.push(Object.assign({ d: d, k: k }, o || {})); };
  const followed = (p) => ST.T.follow && ST.T.follow.indexOf(p.id) >= 0;

  // ---------- rumors: who knows what, and which version ----------
  const SEV = ST.SEV = { affair: 18, theft: 14, drinking: 6, debt: 5, pregnant: 5, fired: 6, health: -3, fight: 6, arson: 20, jail: 8, past: 7, house: 3 };
  ST.rumor = (k, about, evId, knowers, x) => {
    const T = ST.T, r = { i: T.R.length, k: k, ev: evId, ab: about, born: ST.C.day, v: [{ w: about.slice(), tw: 0, by: -1 }], kn: {}, n: 0, pub: 0, dead: 0 };
    if (x) r.x = x;
    T.R.push(r);
    (knowers || []).forEach((id) => { const p = P(id); if (!p) return; r.kn[id] = 0; (p.kn = p.kn || []).push(r.i); });
    return r;
  };
  // Who believes it (S2-A, R9, sim6.js): the listener believes it (the full hurt), doubts it (half, and passes nothing
  // on) or will not believe it (none, and holds it against the teller). A doubter who hears the same story again from
  // someone else may come round. look: told while the player listens in (view.js): no event is made.
  ST.learn = (q, r, ver, from, look) => {
    if (r.kn[q.id] != null) { if (from && r.dq && r.dq[q.id] && r.kn[q.id] === ver) ST.rehear(q, r, ver, from); return; }
    r.kn[q.id] = ver; (q.kn = q.kn || []).push(r.i); r.n++;
    const v = r.v[ver], sev = ST.norm(r.k, q, ST.C.day), T = ST.T, // (S10-B, R75: by the year, their ways and the years they were young in)
      st = ST.stance0(q, r, ver, from, 0);
    if (st === 0) v.w.forEach((id) => { const s = P(id); if (!s || s === q) return; ST.bump1(q, s, -sev, -sev); s.rep = clamp(s.rep - (sev > 0 ? 1 : -1), -100, 100); });
    else if (st === 1) { (r.dq || (r.dq = {}))[q.id] = 1; v.w.forEach((id) => { const s = P(id); if (!s || s === q) return; ST.bump1(q, s, -sev / 2, -sev / 2); }); }
    else ST.refused(q, r, ver, from, look);
    // Told about your own husband or wife: that gets dealt with face to face, soon (not by one who won't believe it).
    if (st !== 2 && r.k === 'affair' && q.sp >= 0 && v.w.indexOf(q.sp) >= 0 && !q.cf) q.cf = [r.i, from ? from.id : -1, ver];
    // Told a false story about yourself: find out who started it.
    if (v.tw === 2 && v.w.indexOf(q.id) >= 0 && r.ab.indexOf(q.id) < 0 && !v.dead) {
      v.dead = 1;
      // A liar who has died since is not named (S1.2-C, the law t-after-death): someone had spread it.
      const liar = v.by >= 0 && !P(v.by).d ? P(v.by) : null;
      const e = ev('slander', [q.id].concat(liar ? [liar.id] : []), { m: 2, c: [r.ev], x: { r: r.i, k: r.k }, f: -2 });
      if (liar && here(liar) && r.k === 'health') { ST.bump(q, liar, -6, -10); liar.rep = clamp(liar.rep - 2, -100, 100); } // (said to be ill, and isn't: more a nuisance than an insult, S16-C)
      else if (liar && here(liar)) { ST.bump(q, liar, -35, -40); q.why['grudge' + liar.id] = e; liar.rep = clamp(liar.rep - 6, -100, 100); }
      q.rep = clamp(q.rep + 8, -100, 100);
      Object.keys(r.kn).forEach((id) => { if (r.kn[id] === ver) { const o = P(+id); if (o && o !== q) ST.bump1(o, q, sev * 0.7, 4); } });
      ST.fooled(r, ver);
    }
    if (!r.pub && r.n > T.live.length * 0.3) ST.goPub(r);
  };
  ST.gossip = (p, q) => gossip(p, q);
  // The same at a circle's table (S12-B, D32): the place and hour the circle meets go on the rumour trail too.
  ST.gossipAt = (p, q, pl, h, tbl) => { cx.p = p; cx.q = q; setCx(pl, h); gossip(p, q, 0, tbl); cx.p = null; }; // (tbl: the circle's members)
  // What passed in the last talk (S12-A, D25; sim14.js writes it into the talk's record): the rumour or -1, who told whom,
  // how it was taken (0 heard before, 1 believed, 2 doubted, 3 not believed), and whether it was a private thing to say.
  const pass = ST.pass = { r: -1, p: -1, q: -1, how: 0, priv: 0 };
  const passed = (p, q, r, how, priv) => { pass.r = r.i; pass.p = p.id; pass.q = q.id; pass.how = how; pass.priv = priv ? 1 : 0; };
  const took = (r, q) => (r.no && r.no[q.id] ? 3 : r.dq && r.dq[q.id] ? 2 : 1);
  // How many are on the trail is kept on r.at under a symbol (never saved; counted again once after a save is opened).
  const ATN = Symbol('atn');
  const trailRoom = (r) => { const o = r.at; if (!o) return true; let n = o[ATN]; if (n === undefined) { n = 0; for (const k in o) n++; o[ATN] = n; } return n < 30; };
  // A new version of a story: a little different, or with the wrong name in it. by: who bent it. Returns its number.
  const bend = ST.bend = (r, ver, p, q) => {
    const base = r.v[ver], nv = { w: base.w.slice(), tw: base.tw === 2 ? 2 : 1, by: p.id }; // (a story with the wrong name in it stays wrong however it is told, S12-A)
    if (base.w.length > 1 && ch(0.45)) {
      const swap = base.w.length - 1, old = P(base.w[swap]);
      const pool = ST.T.live.map(P).filter((o) => o.sex === old.sex && o.id !== p.id && o.id !== q.id && base.w.indexOf(o.id) < 0 && Math.abs(age(o) - age(old)) < 12 && age(o) >= 18);
      if (pool.length) { nv.w[swap] = pick(pool).id; nv.tw = 2; }
    }
    r.v.push(nv); return r.v.length - 1;
  };
  // talk: 1 when it is passed on in a talk (ST.interact), whose place and hour go on the rumour trail (S1-C).
  // tbl: at a circle's table, by its members' numbers. Nobody tells a story there about one of them, or a husband or wife of one.
  const tableAbout = (tbl, w) => { for (let i = 0; i < w.length; i++) { const s = P(w[i]); if (tbl.indexOf(w[i]) >= 0 || (s && s.sp >= 0 && tbl.indexOf(s.sp) >= 0)) return true; } return false; };
  function gossip(p, q, talk, tbl) {
    const T = ST.T; if (!p.kn || !p.kn.length) return;
    const r = T.R[p.kn[ri(p.kn.length)]];
    if (!r || r.dead) return;
    if ((r.dq && r.dq[p.id]) || (r.no && r.no[p.id])) return; // nobody passes on what they don't believe (S2-A)
    // A doubter told the same story again by someone else (S2-A): it may stick this time.
    // A husband or wife who would not believe an affair, told it again by someone else: they can't keep it from themselves.
    if (r.kn[q.id] != null) { if (r.dq && r.dq[q.id] && r.kn[q.id] === r.kn[p.id] && r.ab.indexOf(p.id) < 0) { ST.learn(q, r, r.kn[p.id], p); passed(p, q, r, 0, 0); } else if (r.k === 'affair' && r.no && r.no[q.id] && r.ab.indexOf(p.id) < 0 && ((ST.aff(p, q) > 35 && p.t[TR.honest] > 50) || ch(0.05))) { ST.faceIt(q, r, r.kn[q.id], p.id); passed(p, q, r, 0, 1); } return; }
    if (r.ab.indexOf(p.id) >= 0) return; // people don't spread their own secrets
    if (r.cv && !r.pub && ch(0.7)) return; // "It's the flu" (S7-A, R16): a covered drinking story spreads a third as fast
    if (r.jb && r.jb[p.id] != null && !r.pub) return; // (known through the job, and kept behind the counter: S22-B, D77, sim16.js)
    let ver = r.kn[p.id];
    if (r.v[ver].dead || (tbl && tableAbout(tbl, r.v[ver].w))) return;
    // A secret told in confidence (S6-A, R20): kept, unless the two fell out or it slips; a pastor never tells.
    // (A story the whole town already knows is no confidence to betray.)
    let bt = null; if (r.cf && r.cf[p.id] >= 0 && !r.pub) { const k = ST.keepsIt(p, q, r); if (k === true) return; bt = k; }
    const aboutQ = r.v[ver].w.indexOf(q.id) >= 0;
    if ((aboutQ || r.k === 'blood') && r.ab.indexOf(q.id) >= 0) return; // nobody tells the guilty to their face
    const spouseOf = q.sp >= 0 && r.v[ver].w.indexOf(q.sp) >= 0;
    if (spouseOf && !(ST.aff(p, q) > 35 && p.t[TR.honest] > 50) && !ch(0.05)) return;
    if (!tbl && !aboutQ && !spouseOf && r.v.length < 4 && ch((0.07 + (100 - p.t[TR.honest]) / 700) * (talk && ST.phones(p, q) ? 1.5 : 1))) {
      ver = bend(r, ver, p, q); // the story changes in the telling (more over the phone, S10-B)
    }
    // The rumour trail (S1-C, play only): where and when the first 30 to hear it heard it.
    if ((talk || (cx.p === p && cx.q === q)) && !ST.coarse && trailRoom(r)) { const at = talkPlace(p, q), o = r.at || (r.at = {}); if (o[q.id] === undefined && o[ATN] !== undefined) o[ATN]++; o[q.id] = [at[0], at[1]]; }
    ST.learn(q, r, ver, p); passed(p, q, r, took(r, q), bt || spouseOf || aboutQ);
    if (bt) ST.betrayed(p, bt, r);
    if (spouseOf) { const at = talkPlace(p, q); ev('told', [p.id, q.id], { m: 1, p: at[0], h: at[1], c: [r.ev], x: { r: r.i } }); }
  }

  // ---------- everyday contact ----------
  const TOPICS = ['money', 'the kids', 'the fence line', 'the mill', 'the council', 'a loan never paid back', 'something said at church', 'a parking spot', 'the dog', 'an old slight', 'politics', 'who was owed an apology'];
  // The fence line, the dog and a parking spot are fights between neighbours (S1-A); everyone else argues about the rest.
  const NBTOPICS = { 'the fence line': 1, 'a parking spot': 1, 'the dog': 1 }, FAR = TOPICS.filter((t) => !NBTOPICS[t]);
  const HOMET = FAR.concat(['the dishes', 'the dishes', 'the dishes']); // (under a roof where one of the two does everything: S21-A, D87)
  ST.NBTOPICS = NBTOPICS;
  // Next-door topics only where the two are at one of their homes (an argument at church is about something else).
  const topics = (p, q, pl) => (ST.isNb(p, q) && (pl == null || pl < 0 || (HH(p) && HH(p).pl === pl) || (HH(q) && HH(q).pl === pl)) ? TOPICS : p.hh === q.hh && p.hh >= 0 && HH(p).unf && ST.choreDrag(HH(p), p, q) ? HOMET : FAR);
  // ---------- where a talk happens (S1-C, R1) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  // cx is the talk going on now (ST.interact): who with, and the place and hour they were together once it is known.
  // A talk that came from the town's clock (both at the diner at noon) knows its place from the start, and in the town's
  // past (no clock) so does one with the usual crowd (the slot's place and hour) or over the fence (home, in the evening);
  // any other finds it in talkPlace below.
  const cx = { p: null, q: null, pl: -1, h: -1 }, HRS = ST.ATHOURS || [8, 12, 19];
  const sober = (p) => p.drink === 0 && p.t[TR.faith] > 60;
  const setCx = (pl, h) => { cx.pl = pl; cx.h = h; };
  // Where and when two people were together today: [place, hour]. Never rolls the dice and never writes the town's clock,
  // because a talk written down only because the player follows someone asks too (PLAN S1-0): it reads the clock where it
  // is written and whereIs elsewhere. In order: the talk's own place; in play, the first of the three hours both were at
  // the same place, then a public place both were at some time today; home for one household, the job for coworkers,
  // over the fence (p's home, at seven in the evening) for neighbors; then, at an hour from a hash, wherever either of them was in public; and only when neither was anywhere public, one
  // of the town's hangouts (never the bar for a sober churchgoer). In the town's past (coarse) there is no clock: the
  // talk's own place, home, the job, over the fence, or a hangout.
  const tp = [-1, -1], tpa = [-1, -1, -1], tqa = [-1, -1, -1];
  function talkPlace(p, q) {
    const T = ST.T, day = ST.C.day;
    if (cx.p === p && cx.q === q && cx.pl >= 0) { tp[0] = cx.pl; tp[1] = cx.h; return tp; }
    if (!ST.coarse) {
      const pa = tpa, qa = tqa; for (let i = 0; i < HRS.length; i++) { pa[i] = ST.placeAt(p, HRS[i]); qa[i] = ST.placeAt(q, HRS[i]); if (pa[i] >= 0 && pa[i] === qa[i]) { tp[0] = pa[i]; tp[1] = HRS[i]; return tp; } }
      // On the walk together (S13-C, D46): the park, at the hour they both walk the dog.
      if (p.rt && q.rt) { const w = ST.X.rtHas(p, 'dog'); if (w && ST.walkSlot(p, q, w[0], w[2]) && ST.placeAt(p, w[2]) === w[0] && ST.placeAt(q, w[2]) === w[0]) { tp[0] = w[0]; tp[1] = w[2]; return tp; } }
      // Not at the same hour, but both at the same place some time today (the diner at eight and again at noon).
      for (let i = 0; i < HRS.length; i++) if (ST.isPublic(pa[i]) && qa.indexOf(pa[i]) >= 0) { tp[0] = pa[i]; tp[1] = HRS[i]; return tp; }
    }
    const hr = HRS[Math.floor(ST.hashK(T.seed, p.id, q.id, day) * 3)];
    if (p.hh === q.hh && HH(p) && HH(p).pl >= 0) { tp[0] = HH(p).pl; tp[1] = 19; return tp; }
    if (p.job && q.job && p.job.pl === q.job.pl) { tp[0] = p.job.pl; tp[1] = 12; return tp; }
    // Neighbors who were not out together talk over the fence, at home in the evening.
    if (HH(p) && HH(p).pl >= 0 && ST.isNb(p, q)) { tp[0] = HH(p).pl; tp[1] = 19; return tp; }
    // Not together anywhere today, and both home for the evening, or a phone in each pocket: they talked on the phone (S23-B, D37: place -1).
    if (!ST.coarse && ST.byPhone(p, q)) { tp[0] = -1; tp[1] = ST.phones(p, q) ? hr : 19; return tp; }
    if (!ST.coarse) { const a = ST.placeAt(p, hr); if (ST.isPublic(a)) { tp[0] = a; tp[1] = hr; return tp; } const b = ST.placeAt(q, hr); if (ST.isPublic(b)) { tp[0] = b; tp[1] = hr; return tp; } }
    const c = T.hang, no = sober(p) || sober(q); let n = 0;
    for (let i = 0; i < c.length; i++) if (!(no && T.L[c[i]].k === 'bar')) n++;
    tp[0] = -1; tp[1] = hr;
    if (n) { let k = Math.floor(ST.hashK(T.seed, q.id, p.id, day, 'hang') * n); for (let i = 0; i < c.length; i++) if (!(no && T.L[c[i]].k === 'bar') && k-- === 0) { tp[0] = c[i]; break; } }
    return tp;
  }
  ST.byPhone = (p, q) => p.hh >= 0 && q.hh >= 0 && age(p) >= 13 && age(q) >= 13 && !p.jail && !q.jail && !p.out && !q.out && (ST.phones(p, q) || homeAt19(p, q));
  ST.talkPlace = talkPlace;
  // The town's clock (play) or, in the past, the usual crowd (else someone p knows): someone p is really with. One
  // roll for the hour, one for the person; none when p is at home or alone. Sets the talk's place and hour.
  // Went in to work today, and both at home at seven in the evening: asked of one or two people, so these never write
  // the whole town's clock (ST.placeAt reads it where it is written, else asks whereIs for just them).
  const atJob = (p) => { const h0 = ST.clockHour(ST.T); if (ST.placeAt(p, h0) === p.job.pl) return true; for (let i = 0; i < HRS.length; i++) if (HRS[i] !== h0 && ST.placeAt(p, HRS[i]) === p.job.pl) return true; return false; };
  const homeAt19 = (p, q) => { const hp = HH(p), hq = HH(q); return !!hp && !!hq && ST.placeAt(p, 19) === hp.pl && ST.placeAt(q, 19) === hq.pl; };
  // At home or alone at the day's hour, but out with the dog at some other one (S13-C, D46): one of the others on that walk,
  // with one roll, and only if they really went today; null and no roll when there is nobody. The dogs' hours are seldom the clock's three.
  const wkBuf = [];
  function walkPick(p) {
    const T = ST.T, w = p.rt ? ST.X.rtHas(p, 'dog') : null; if (!w) return null;
    const ids = ST.slots(T)[ST.slotKey(w[0], w[2], ST.C.dow)], buf = wkBuf; buf.length = 0; if (!ids || ids.length < 2 || ST.placeAt(p, w[2]) !== w[0]) return null;
    for (let i = 0; i < ids.length; i++) { const q = T.P[ids[i]]; if (q !== p && here(q) && !q.out && ST.walkSlot(p, q, w[0], w[2])) buf.push(q); }
    if (!buf.length) return null; const q = buf[ri(buf.length)]; buf.length = 0; if (ST.placeAt(q, w[2]) !== w[0]) return null; setCx(w[0], w[2]); return q;
  }
  function clockPick(p) {
    const T = ST.T, C = ST.C;
    if (ST.coarse) {
      let q = ST.slotPick(p, C.dow); if (q) { const k = ST.slotHit; setCx(Math.floor(k / 10000), Math.floor(k % 10000 / 10)); return q; }
      // A miss in the past is a talk with someone p knows, as before S1-C: next door on every miss cost founding 15%.
      const k = ST.rkeys(p); if (k.length) { q = P(+k[ri(k.length)]); if (q && p.r[q.id][0] < -15 && !ch(0.15)) return null; return q; }
      return null;
    }
    const hr = ST.clockHour(T), A = ST.atHour(hr), pl = p.id < A.pos.length ? A.pos[p.id] : -9;
    if (!ST.isPublic(pl)) return walkPick(p);
    const ids = A.by[pl], me = ids ? ids.indexOf(p.id) : -1; if (!ids || ids.length < 2 || me < 0) return walkPick(p);
    let i = ri(ids.length - 1); if (i >= me) i++;
    setCx(pl, hr); return T.P[ids[i]];
  }
  // One of the people p knows who sat at the same public place as p at the day's hour (the town's clock), with one roll;
  // null and no roll when there is none. Sets the talk's place and hour.
  const knBuf = [];
  function knownThere(p) {
    const T = ST.T, hr = ST.clockHour(T), A = ST.atHour(hr), pl = p.id < A.pos.length ? A.pos[p.id] : -9;
    if (!ST.isPublic(pl)) return null;
    const ids = A.by[pl]; if (!ids) return null;
    const buf = knBuf; buf.length = 0;
    // Walk the shorter list: the people there, or the people p knows (both in id order, so the same list either way).
    const ks = ST.rkeys(p);
    if (ks.length < ids.length) { const pos = A.pos; for (let i = 0; i < ks.length; i++) { const id = +ks[i]; if (id !== p.id && id < pos.length && pos[id] === pl) buf.push(id); } }
    else for (let i = 0; i < ids.length; i++) if (ids[i] !== p.id && p.r[ids[i]]) buf.push(ids[i]);
    if (!buf.length) return null;
    const q = T.P[buf[ri(buf.length)]]; buf.length = 0; setCx(pl, hr); return q;
  }
  function argument(p, q, forceTopic) {
    const r = ST.rel(p, q), drop = 7 + ri(9);
    ST.bump(p, q, -drop, -4);
    const grudge = why(p, 'grudge' + q.id) >= 0 ? why(p, 'grudge' + q.id) : why(q, 'grudge' + p.id);
    let e = -1;
    const willFeud = !r[4] && ST.aff(p, q) < -55 && ST.aff(q, p) < -55 && p.hh !== q.hh && (grudge >= 0 ? ch(ST.T.ei[grudge] && ST.T.ei[grudge].k === 'betrayed' ? 1 : 0.6) : ch(0.12)) && ST.feuds(p).length < 2 && ST.feuds(q).length < 2;
    // The roll comes first and the follow after (PLAN S1-0): whoever the player follows, the dice fall the same way.
    const keep = ST.THIN.argue[ST.coarse ? 0 : 1], roll = willFeud ? 0 : rnd();
    const told = roll < keep || (ST.coarse && roll < keep * 20 && p.hh !== q.hh && (age(p) > 50 || age(q) > 50) && ST.aff(p, q) > 0 && ST.aff(q, p) > 0); // (the past remembers words between old friends more often: S16-C; x.of marks those beyond its share, so tests/life.js can leave them out)
    // Where and when they were together (S1-C): the argument is at that place and that hour.
    const at = told || followed(p) || followed(q) ? talkPlace(p, q) : null, apl = at ? at[0] : -1, ah = at ? at[1] : 19;
    let ab = '';
    if (told) {
      // It climbs, or somebody stops it (S17-A, D29: sim14.js), and what it leaves behind comes after it is on record.
      const x = { t: forceTopic || pick(topics(p, q, apl)) }, L = ST.ladder(p, q, apl, ah, grudge, willFeud);
      if (L.sd >= 0) x.sd = L.sd; x.st = L.st; x.who = L.who; x.end = L.end; x.by = L.by; if (L.ob >= 0) x.ob = L.ob; if (L.oq) x.oq = L.oq; if (L.obw) x.obw = L.obw; if (roll >= keep) x.of = 1;
      e = ev('argue', [p.id, q.id], { m: willFeud ? 2 : 1, p: apl, h: ah, c: L.ob >= 0 && L.ob !== grudge ? [grudge, L.ob] : [grudge], x: x });
      if (!willFeud && L.end !== 'sorry') { ST.oweSorry(p, q, e); ST.unSorry(p, q, e, L); } // (between two who like each other one of them owes an apology: S16-C, D8)
      ST.climbed(p, q, e, L, willFeud); if (L.end !== 'sorry') ST.clash(p, q, x.t, e);
    } else { const tp = topics(p, q); ab = forceTopic || tp[Math.floor(ST.hashK(ST.T.seed, p.id, q.id, ST.C.day, 'about') * tp.length)]; ST.clash(p, q, ab, -1); } // (what it was about stays with them, told of or not: S17-A, D19)
    // (One written down only because somebody is followed never got far: nothing came of it.)
    if (!told && (followed(p) || followed(q))) { const hs = (n) => ST.hash(p.id, q.id, ST.C.day + n), st = hs(2) < 0.4 ? 2 : 1; e = ev('argue', [p.id, q.id], ST.fo({ m: 1, p: apl, h: ah, c: [grudge], x: { t: ab, st: st, who: st === 2 ? q.id : p.id, end: hs(3) < 0.5 ? 'back' : 'hold', by: st === 2 ? p.id : q.id } }, p.id, q.id)); }
    if (willFeud) {
      const f = ev('feud', [p.id, q.id], { m: 3, h: ah, c: [e, grudge], f: -2 });
      r[4] = f; ST.rel(q, p)[4] = f; ST.fdDirty(p); ST.fdDirty(q);
      // Families take sides.
      const a = HH(p), b = HH(q);
      if (a && b) ST.adults(a).forEach((x) => ST.adults(b).forEach((y) => { if (x !== p || y !== q) ST.bump(x, y, -12, -8); }));
    }
    return e;
  }
  ST.argue = (p, q, topic) => argument(p, q, topic); // (a class reunion, S8-B)
  const TALKJOB = { diner: 1, bar: 1, salon: 1, barber: 1 };
  ST.interact = (p, mul) => {
    if (p.out || p.fell) return; // away for a few days (in the hospital, on a trip), or lying where they fell (S5 review)
    // Keeping to themselves: a low stretch, or a low mood (S2-A, R10).
    // (S13-C, D47: a widow or widower with a cat talks about the cat, and so talks.)
    { const sk = (p.low ? 0.5 : 0) + (p.md < -40 ? 0.15 : 0); if (sk && !(p.wid != null && p.sp < 0 && p.hh >= 0 && ST.T.H[p.hh].an.length && ST.petBond(p, 'cat') > 60) && rnd() < sk) return; }
    const T = ST.T, C = ST.C, a = age(p); let q = null, clock = 0, walk = false; let r = rnd();
    // The weeks after (S4-C, R17): newlyweds talk at home half again as often, the newly divorced with friends.
    if (p.aft) { const k = p.aft[0]; if (k === 'wed' && C.day <= p.aft[2]) r = r < 0.45 ? r * 0.3 / 0.45 : 0.3 + (r - 0.45) * 0.7 / 0.55; else if (k === 'div' && C.day <= p.aft[2]) r = r < 0.58 ? r : r < 0.7375 ? 0.58 + (r - 0.58) / 1.5 : 0.685 + (r - 0.7375) * 0.315 / 0.2625; }
    // The town's past before its last ten years talks as it did before S1 (someone p knows, else anyone): the usual
    // crowd and next door only from then on, the way habits begin only in the last five (founding cost, PLAN 1.7).
    const old = ST.coarse && C.day < T.start - 3652;
    cx.p = p; cx.q = null; cx.pl = -1; cx.h = -1;
    if (r < 0.3) { const h = HH(p); if (h && h.m.length > 1) q = P(h.m[ri(h.m.length)]); if (q && q.id === p.sp && ST.shiftGap && ST.shiftGap(p, q) >= 2 && ST.hash(p.id, C.day, 93) < 0.5) return; } // nights and days: half the talks at home (S4-B, R6)
    else if (r < 0.58) {
      // Coworkers talk on a day they are at work (S1-C: in play, the town's clock says whether p went in today).
      if (p.job && (ST.coarse || atJob(p))) {
        const s = T.L[p.job.pl].biz.staff; if (s.length > 1) q = P(s[ri(s.length)]); else if (T.L[p.job.pl].own >= 0) q = P(T.L[p.job.pl].own);
        // In play, only with someone who came in today too (the one picked may have the day off).
        if (q && q !== p && !ST.coarse && !(q.job && q.job.pl === p.job.pl && atJob(q))) q = null;
      }
      else if (p.st === 'student' && C.students.length > 1) { q = P(C.students[ri(C.students.length)]); if (Math.abs(age(q) - a) > 3.5) q = null; }
    } else if (r < 0.685) {
      // Someone p knows: in play, one of them who was at the same place as p at the day's hour, when there is one.
      q = ST.coarse ? null : knownThere(p);
      if (!q) { const k = ST.rkeys(p); if (k.length) q = P(+k[ri(k.length)]); }
      if (q && p.r[q.id][0] < -15 && !ch(0.15)) return;
    }
    else if (old) { if (r < 0.8) { const k = ST.rkeys(p); if (k.length) { q = P(+k[ri(k.length)]); if (q && p.r[q.id][0] < -15 && !ch(0.15)) return; } } }
    // The town's clock (S1-C): whoever p is really with at one of the day's three hours (in the past, the usual crowd or
    // next door). Half of what used to be a talk with anyone p knows, and the fallback below.
    else if (r < 0.79) { clock = 1; q = clockPick(p); }
    // Over the fence (S1-A): one of the grown-ups next door (in play, when both are home in the evening).
    // A neighbour never spoken to is mostly a wave over the fence; now and then it turns into a real talk.
    else if (r < 0.9) { if (a >= 16) { q = ST.nbPick(p); if (q && !ST.coarse && !homeAt19(p, q)) q = null; if (q) { if (!p.r[q.id] && !ch(0.12)) { p.n[2] = Math.min(100, p.n[2] + 2 * mul); return; } setCx(HH(p).pl, 19); } } }
    // The usual crowd (S1-B): someone who turns up at the same place and hour on this weekday, a usual or a circle.
    // In play the talk is at that place and hour when both really turned up there today (a habit can be skipped).
    else { q = ST.slotPick(p, C.dow); if (q) { const k = ST.slotHit, spl = Math.floor(k / 10000), sh = Math.floor(k % 10000 / 10); walk = !!p.rt && !!q.rt && ST.walkSlot(p, q, spl, sh); if (ST.coarse || (ST.placeAt(p, sh) === spl && ST.placeAt(q, sh) === spl)) setCx(spl, sh); } }
    // Nobody yet: in play, whoever p is really with (once), and only when p is at home or alone, anyone in town. In the
    // past (coarse) straight to anyone in town: the usual crowd and next door on every miss cost founding about 15%.
    if (!q && !clock && !ST.coarse) { clock = 1; q = clockPick(p); }
    if (q && clock) { if ((a < 16) !== (age(q) < 16)) return; if (!p.r[q.id] && !ch(0.12)) { p.n[2] = Math.min(100, p.n[2] + 2 * mul); return; } }
    if (!q) { setCx(-1, -1); q = P(T.live[ri(T.live.length)]); if ((a < 16) !== (age(q) < 16)) return; if (!p.r[q.id] && !ch(0.12)) { p.n[2] = Math.min(100, p.n[2] + 2 * mul); return; } }
    if (q && clock && cx.pl >= 0 && p.rt && q.rt) walk = ST.walkSlot(p, q, cx.pl, cx.h);
    cx.q = q;
    if (!q || q === p || !here(q) || q.out || q.fell || age(q) < 3 || a < 3) return;
    if (p.ns !== null && p.ns[0] === q.id) return; // (not speaking: S17-A, D29)
    // Just out of jail (S4-C, R17): some steer clear, fewer the better thought of the one released is.
    if (q.aft && q.aft[0] === 'rel' && C.day <= q.aft[2] && !ST.kin(p, q) && rnd() < 0.2 * clamp(1 - q.rep / 50, 0, 1.5)) return;
    const fresh = !p.r[q.id], rel = ST.rel(p, q);
    const nz = (rnd() - 0.5) * 8; let fought = 0;
    let k = 1, d = (p.t[TR.kind] + q.t[TR.kind] - 88) / 12 + 0.64 + nz - Math.abs(p.t[TR.soc] - q.t[TR.soc]) / 60;
    if (rel[4]) d = -1 - rnd() * 2;
    else if (rel[0] < -25) d += 1.6;
    else if (d > 0) {
      // Someone not from here is slower to warm to, and so are they to the town (S10-C, R76: p.ox, sim12.js); two outsiders
      // are not strangers to each other in the same way, and family never is.
      if (p.ox !== q.ox && p.hh !== q.hh && !ST.kin(p, q)) k = 1 - Math.abs(p.ox - q.ox) / 180;
      if (rel[0] > 35) k *= Math.max(0.04, 1 - rel[0] / 88);
      d *= k;
    }
    if (p.hh === q.hh) { const h = HH(p); if (h) d -= h.ten / 45; if (p.sp !== q.id) d += 1.2; }
    // On the walk (S13-C, D46): the dogs decide how it goes (sim15.js). wk: 0 not on a walk, 1 on one, 2 the dogs don't get on.
    const wk = walk && !rel[4] ? ST.walkMeet(p, q) : 0; if (wk & 4) d += 3 * k; const wa = walk ? Math.min(rel[0], ST.aff(q, p)) : 0;
    // In the past one talk stands for mul of them (ST.coarse): the luck of a single talk is spread as mul talks' luck
    // would be, not multiplied by mul (S1.2-C: the past's ties swung three times as wide and made twice the feuds). The
    // luck is shrunk by the same factor k the talk was scaled by (a newcomer, a close tie), or a close tie would swing more.
    ST.bump(p, q, (mul > 1 && !rel[4] ? d + nz * k * (1 / Math.sqrt(mul) - 1) : d) * mul, (d > 0 ? 0.8 : -0.8) * mul);
    // Meeting someone for the first time: what the town calls them comes with them (S6-C, R27).
    if (fresh) { const tp = ST.tagPts(p, q, 5); if (tp) ST.bump1(p, q, tp, 0); }
    if (walk && wa <= ST.WALKPAL && !rel[4]) ST.walkPals(p, q);
    p.n[2] = Math.min(100, p.n[2] + 3 * mul); q.n[2] = Math.min(100, q.n[2] + 3 * mul);
    if (d < -2.2 && a >= 14 && age(q) >= 14 && p.t[TR.temper] + q.t[TR.temper] > 105 && ch(0.05 * mul * (p.md < -30 ? 1.3 : 1) * (p.hh === q.hh && p.hh >= 0 && ST.crowded(T.H[p.hh]) ? 1.3 : 1) * (ST.tired(p) || ST.tired(q) ? 1.2 : 1) * (wk & 2 ? 1.5 : 1))) { argument(p, q); fought = 1; }
    // A favor is done or not by the dice alone; following someone no longer makes them do more favors (PLAN S1-0).
    else if (d > 3.5 && a >= 16 && ch(0.03 * mul) && ch(ST.THIN.favor[ST.coarse ? 0 : 1])) { const at = talkPlace(p, q), fe = ev('favor', [p.id, q.id], { m: 1, p: at[0] < 0 && HH(q) ? HH(q).pl : at[0], h: at[1] }); /* (nobody carries a couch over the phone) */ ST.bump(p, q, 5, 4); ST.X.owe(p, q, fe); }
    // (S8-B, R39: two who ran with the same crowd at school pass on a little more.)
    // Whoever works the counter at the diner, the bar or the salon hears everything first and passes it on (S1-C).
    pass.r = -1;
    // Some places talk more freely than others (S12-B, D32: D.PTALK, ST.openAt), and whoever works there hears what is said
    // there. In the town's past the place is known for a talk with the usual crowd or over the fence; any other is even.
    let op = 1; if (!ST.coarse && cx.pl < 0) { const at = talkPlace(p, q); setCx(at[0], at[1]); }
    if (cx.pl >= 0) { op = ST.openAt(cx.pl, cx.h, C.dow); if (q.job && q.job.pl === cx.pl && ST.isPublic(cx.pl)) op *= 1.5; }
    if (a >= 13 && age(q) >= 13 && rnd() < (p.t[TR.nosy] + (p.ch && q.ch && p.ch.crowd && p.ch.crowd === q.ch.crowd ? 3 : 0)) / 230 * mul * (p.job && TALKJOB[T.L[p.job.pl].k] ? 1.5 : 1) * (T.chars && T.chars.busybody === p.id ? 1.3 : 1) * (ST.phones(p, q) ? 1.2 : 1) * op && !(q.hc && q.hc.length && ST.X.hasCond(q, 'ears') && ch(0.5))) gossip(p, q, 1);
    if (!ST.coarse) ST.X.talkRec(p, q, fought); // the talk goes on record (S12-A, D25, sim14.js)
    cx.p = null;
  };

  // ---------- leaving and arriving ----------
  ST.dropRoles = (p, skip) => {
    const T = ST.T, c = T.council;
    const own = p.job && p.job.role === 'owner' ? T.L[p.job.pl] : null;
    ST.unhire(p);
    if (own && !skip && own.biz && !own.biz.closed) ST.succeed(own, p, -1);
    const i = c.seats.indexOf(p.id);
    p.oq = null; // (nobody is left to ask, S12-A)
    if (p.ns !== null) ST.speakAgain(p, P(p.ns[0])); p.rf = null; // (S17-A)
    p.vw = null; // (and nobody to vote with, S12-C)
    p.plan = null; // (S23-A)
    if (p.pk !== 0 || p.can !== 0) ST.pocketEnd(p); // (what they had on them, and what they had hidden: S20-A, D11, sim17.js)
    if (p.sj) p.sj = null; // (a summer job ends with the leaving: one came home at 28 still a lifeguard, S12-S13 prep)
    if (i >= 0) { c.seats.splice(i, 1); if (c.mayor === p.id) c.mayor = -1; ST.kset(T, 'seatGap').seatGap = 1; }
  };
  ST.leave1 = (p, whyText, causes, m, back) => {
    const T = ST.T, h = HH(p);
    ST.dropRoles(p);
    if (p.dt >= 0) { const o = P(p.dt); o.dt = -1; p.dt = -1; }
    const e = ev(whyText === 'college' ? 'college' : whyText === 'enlisted' ? 'enlisted' : whyText === 'drafted' ? 'drafted' : whyText === ST.RANW ? 'ran' : whyText === 'ran off to Milford' ? 'ranoff' : whyText === ST.PVW ? 'pleasantview' : 'left', [p.id], { m: m || 2, c: causes, x: { why: whyText, yrs: Math.round((ST.C.day - p.arr) / 365) } });
    ST.moved(e, whyText, 1); // (why, for the year's count: S10-D)
    T.ei[e].keep = 1; // a small event would be forgotten in three weeks, and with it how they left
    if (p.aw) ST.cenAway(p); p.aw = ST.C.day; if (whyText === 'drafted') whyText = 'enlisted'; p.awWhy = whyText; p.awEv = e; // (drafted is the service like any other from here on, S10-A)
    if (!p.lh && whyText !== 'ran off to Milford') ST.leftHome(p, null); // (S8-D: gone from home for good)
    if (h) {
      h.m = h.m.filter((x) => x !== p.id); p.hh = -1; ST.hhSince(h); if (!h.m.length) ST.dissolve(h, 'movedaway'); h.m.forEach((id) => ST.mem(P(id), e, -1));
      // The last grown-up in the house going leaves the children to their own mother or father, family, or away with
      // them (S1.2-C, the law f-child-alone: an older brother or sister raising the younger ones left for college).
      if (h.m.length && !h.m.some((id) => age(P(id)) >= 18)) orphans(h.m.map(P), h, e);
    }
    if (back) ST.todo(ST.C.day + back, 'back', { p: p.id, why: whyText });
    ST.relive(); return e;
  };
  ST.leaveHH = (h, whyText, causes, m) => {
    const T = ST.T, mem = h.m.map(P), ad = ST.adults(h);
    const yrs = Math.round((ST.C.day - Math.min.apply(null, mem.map((p) => p.arr))) / 365);
    const e = ev('left', ad.map((p) => p.id), { m: m || (yrs > 15 ? 3 : 2), c: causes, x: { why: whyText, n: mem.length, yrs: yrs, fam: 1 } }); ST.moved(e, whyText, mem.length);
    if (T.thg && h.pl >= 0) ST.pianoStay(h, T.L[h.pl]); // (S20-B, D93)
    mem.forEach((p) => { if (p.aw) ST.cenAway(p); p.aw = ST.C.day; });
    mem.forEach((p) => { ST.dropRoles(p); if (p.dt >= 0) { P(p.dt).dt = -1; p.dt = -1; } p.awWhy = whyText; p.awEv = e; p.hh = -1; Object.keys(p.r).forEach((id) => { const o = P(+id); if (o && here(o) && p.r[id][0] > 45) ST.mem(o, e, -1); }); });
    h.m = []; ST.dissolve(h, 'movedaway'); ST.relive(); if (whyText === 'a fresh start' || whyText === 'a job elsewhere') ST.clanGo(ad, e); return e;
  };
  // Moving away (S1.2-C, the first tuning pass against real numbers: families in small towns move far more often than
  // the town let them). Once a year each family may move: parents whose grown children all live away go to be near
  // them; a family hit hard (a divorce, a death, money run out) leaves for a fresh start; one whose breadwinner already
  // works out of town moves nearer the job. Each needs its reason on record, which is the move's cause. Owners of a
  // business, the council, anyone in jail or anyone over 70 stay. The young who swore they would get out (the goal
  // 'leave') go too, unless married to someone here (never alone, leaving the husband or wife behind). Scaled by the years' leaving curve (D.ERA leavex). Yearly, in the past and in play alike.
  // Each household and each person gets this once a year, on their own day of the year (S5-D, Y11: sim8.js's day
  // bucket, ST.calDays; on January 1 for everyone it dated a year's leaving on New Year's Day).
  ST.moveAwayHH = (h) => {
    const T = ST.T, C = ST.C, lx = ST.WY(C.y).leavex, U = ST.TUNE;
    {
      if (h.gone || h.tmp || !h.m.length) return;
      const mem = h.m.map(P), ad = mem.filter((p) => age(p) >= 18); if (!ad.length) return;
      if (mem.some((p) => (p.job && p.job.role === 'owner') || p.jail || age(p) >= 70 || T.council.seats.indexOf(p.id) >= 0 || T.council.mayor === p.id)) return;
      const head = ad[0], kidsHere = head.kids.some((k) => here(P(k))), away = head.kids.map(P).filter((k) => k && !k.d && k.aw && !k.jail && k.awWhy !== 'college' && k.awWhy !== 'enlisted');
      let whyText = null, cz = -1, odds = 0;
      if (age(head) >= 50 && !kidsHere && away.length && away[0].awEv > 0 && T.ei[away[0].awEv]) { whyText = 'to be near family'; cz = away[0].awEv; odds = 2; }
      else { const f = [why(head, 'divorce'), ST.griefMax(head) > 100 ? why(head, 'grief') : -1, why(h, 'tight'), why(h, 'broke')].find((x) => x >= 0 && T.ei[x] && C.day - T.ei[x].d < 1100); if (f != null) { whyText = 'a fresh start'; cz = f; odds = h.own ? 0.7 : 1.5; } else if (head.st === 'commute' && why(head, 'commute') >= 0) { whyText = 'a job elsewhere'; cz = why(head, 'commute'); odds = 1; } }
      if (odds && mem.some((p) => age(p) >= 13 && age(p) < 18)) odds *= 0.35; // (a child in high school: they wait for the diploma, S10-D; 0.5 until the S12-S13 prep)
      if (!ch(U.away.v * odds * lx * ST.tuneAt('awayage', age(head))) || !whyText) return;
      ST.leaveHH(h, whyText, [cz]);
    }
  };
  ST.moveAway1 = (p) => {
    const T = ST.T, C = ST.C, lx = ST.WY(C.y).leavex, U = ST.TUNE;
    {
      // (S7-A, R14) The one who says "I'm getting out" is the one who goes: the dream of getting out (the goal 'leave'
      // reads it, mind()), single, no children, 20 to 40, with something put by. The leaving cites the dream's last
      // try and whatever pushed them, and makes the dream come true (sim10.js).
      const a = age(p), h = HH(p);
      if (!here(p) || !p.goal || p.goal.k !== 'leave' || !p.dr || p.dr.k !== 'leave' || p.dr.ok || p.kids.length || a < 20 || a > 40 || p.sp >= 0 || (p.job && p.job.role === 'owner') || !h || h.sav <= 3000) return;
      const cz = [p.dr.ev, why(p, 'jobless'), why(p, 'job'), why(p, 'divorce'), why(p, 'grief'), why(h, 'tight')].filter((x) => x >= 0 && T.ei[x]);
      if (p.plan === null && ch(U.goleave.v * lx * (a < 25 ? U.leave18.v : 1))) ST.planStart(p, 'leave', cz); // (S23-A, D13: they put money by, find something and tell the family first: sim18.js)
    }
  };
  // A family from somewhere else. role: a job the town needs filled (doctor, pastor, teacher...). Nobody comes for no
  // reason (S10-C, R76: ST.whyCome, sim12.js): W is { k: why (kin, wife, hire, plant, cheap, remote), c: what it goes
  // back to, r: the one here they are family to, l: the place that hires, role, fol: a clan following its first }.
  ST.arrive = (role, pl, W0) => {
    const T = ST.T, C = ST.C, W = W0 || ST.whyCome(role, pl), kr = W.r || null, home = ST.vacantHome(kr ? { pa: [], kids: [kr.id], hh: -1 } : null, 6000, pl || W.l); if (!home) return null;
    // Once the town's own list is used up, a newcomer family takes a surname nobody living here has (never a made-up one).
    // The names already given are let go (S3-D: 500 surnames; the list only shrinks, and an old save's index is folded in).
    if (T.sn) { T.surn = T.surn.slice(T.sn); T.sn = 0; }
    const early = C.y < 1983; // (people settled younger then, and came with children already, S8-D)
    const late = C.y >= 2010; // (and at any age since, S11-C)
    const old = W.k === 'retire', ha = old ? 60 + ri(11) : role ? (late ? 24 : 30) + ri(late ? 31 : 18) : early ? 19 + ri(15) : 19 + Math.floor(Math.pow(rnd(), 1.5) * 34); // (old: come to retire, S10-D; most people who move are in their twenties, S12-S13 prep)
    // The young come on their own as often as not, and marry here; past thirty most come as a couple (S12-S13 prep: seven
    // in ten came married at any age, and the 1960s and 70s had too few left to marry).
    const la0 = kr ? age(kr) : ha, two = ch(la0 < 25 ? (early ? 0.35 : 0.45) : la0 < 30 ? 0.65 : 0.8) || W.k === 'wife';
    const sib = kr && (W.k === 'kin' || W.k === 'follow') ? kr : null, sx = sib ? (ch(0.75) ? 'm' : 'f') : '';
    // (A brother brings the family name; so does a sister with no husband.)
    const ln = sib && (sx === 'm' || !two) ? sib.bn : T.surn.length ? T.surn.shift() : (() => { const used = {}; T.live.forEach((id) => { used[T.P[id].ln] = 1; used[T.P[id].bn] = 1; }); const free = D.L.filter((x) => !used[x]); return pick(free.length ? free : D.L); })();
    const lead = sib ? ST.sibFrom(sib, sx, ln) : ST.mkPerson({ sex: W.k === 'wife' ? 'm' : role === 'nurse' || role === 'teacher' ? (ch(0.6) ? 'f' : 'm') : ch(0.75) ? 'm' : 'f', ln: ln, b: C.day - Math.round(((W.k === 'wife' ? clamp(age(kr) + ri(5) - 1, 20, 56) : ha) + rnd()) * 365.25), arr: C.day });
    const mem = [lead]; lead.edu = role && D.COLLEGE[role] ? 2 : 1; lead.st = 'jobless'; if (old) ST.retire(lead, 60);
    if (two) {
      const la = Math.floor(age(lead)), sp = W.k === 'wife' ? ST.sibFrom(kr, 'f', ln) : ST.mkPerson({ sex: lead.sex === 'm' ? 'f' : 'm', ln: ln, b: C.day - Math.round((Math.max(old ? 58 : 19, la + (lead.sex === 'm' ? -5 : 0) + ri(6)) + rnd()) * 365.25), arr: C.day });
      // The family name is the husband's: whoever of the two is the wife was born with another.
      if (W.k === 'wife') sp.bn = kr.bn; else if (sib && lead.sex === 'f') lead.bn = sib.bn; else (sp.sex === 'f' ? sp : lead).bn = pick(D.L); sp.edu = 1; sp.st = sp.sex === 'f' && !wantsWork(sp, C.y) ? 'home' : 'jobless'; if (old) ST.retire(sp, 60); lead.sp = sp.id; sp.sp = lead.id; lead.ms = sp.ms = Math.min(C.day, Math.max(C.day - (old ? 365 * (la - 30) : 0) - ri(Math.max(1, (old ? 9 : la - 21)) * 365), Math.max(lead.b, sp.b) + 6580)); // (both 18 at least, S8-D)
      lead.r[sp.id] = [50 + ri(35), 55, C.day, C.day, 0]; sp.r[lead.id] = [50 + ri(35), 55, C.day, C.day, 0]; ST.rkDirty(lead); ST.rkDirty(sp); mem.push(sp);
      const mo = lead.sex === 'f' ? lead : sp, fa = lead.sex === 'f' ? sp : lead, wa = age(mo), nk = old ? 0 : wa < 24 ? ri(2) : early ? 1 + ri(3) : late ? ri(7) >> 1 : ri(4), kids = []; // (0 to 3, a little fewer since 2010)
      // Each child at least a year and a half from the next.
      const lo = Math.max(0, Math.ceil(wa - 42)); // (nobody has a baby at 51, S10-C)
      for (let k = 0; k < nk && lo < 16; k++) { const ka = lo + ri(Math.max(1, Math.min(16, Math.floor(Math.min(wa, age(fa)) - 19)) - lo)) + rnd(); if (kids.some((x) => Math.abs(x - ka) < 1.5)) continue; kids.push(ka); }
      kids.sort((x, y) => y - x).forEach((ka) => { const kid = ST.mkPerson({ sex: ch(0.5) ? 'm' : 'f', ln: ln, b: C.day - Math.round(ka * 365.25), pa: [mo.id, fa.id], arr: C.day }); kid.st = ka >= 5 ? 'student' : 'child'; mo.kids.push(kid.id); fa.kids.push(kid.id); mem.push(kid); if (kid.b - 300 < lead.ms) lead.ms = sp.ms = Math.max(kid.b - 300, Math.max(lead.b, sp.b) + 6580); });
    }
    const h = ST.mkHH(mem, home); ST.mvSet('h', h, (old ? 15000 : 2000) + ri(old ? 25000 : 8000), 'start'); // (what the old house somewhere else sold for)
    const was = home.k === 'home' && home.was.length > 1 ? home.was[home.was.length - 2] : '';
    const e = ev('arrived', mem.filter((p) => age(p) >= 18).map((p) => p.id), { m: 2, c: W.c, p: home.i, x: ST.newcomers(mem, lead, W, { role: role || '', was: was, n: mem.length }) });
    if (role && pl) ST.hire(lead, pl, role, e); else if (W.l && W.role && ST.rolesOpen(W.l).indexOf(W.role) >= 0) ST.hire(lead, W.l, W.role, e);
    ST.pastOf(lead, lead.sp >= 0 ? P(lead.sp) : null, e); // something behind them (S8-A, R23)
    ST.relive(); T.yr.inn += mem.length; ST.moved(e, W.k, mem.length);
    ST.settleIn(lead, W, e); // the family here, and whoever may follow (S10-C, R76)
    ST.welcome(h, e); // a pie from next door, or nobody comes by (S1-A)
    return h;
  };
  // Someone who left comes home, and the husband or wife and young children who went with them come too.
  ST.comeBack = (p, whyText, causes) => {
    const T = ST.T, C = ST.C; if (p.d || !p.aw || p.jail) return false;
    const yrs = Math.round((C.day - p.aw) / 365);
    const sp0 = p.sp >= 0 ? P(p.sp) : null, spHere = sp0 && here(sp0) && HH(sp0) ? sp0 : null;
    const home0 = spHere ? null : ST.vacantHome(p, 1500), near0 = ST.vacantNear, par0 = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && HH(x))[0];
    if (!spHere && !home0 && !par0) {
      // No house and no family to take them in: they stay where they are.
      if (p.awWhy === 'college' || p.awWhy === 'enlisted') p.awWhy = p.awWhy === 'college' ? 'stayed away after college' : 'stayed away after the service';
      return false;
    }
    // A child comes home only to a mother or father here, never to an empty house alone (S1.2-C, f-child-alone).
    if (age(p) < 18 && !spHere && !par0) return false;
    const mem = [p], with1 = (x) => { if (x && !x.d && x.aw && !x.jail && mem.indexOf(x) < 0) { ST.dueAway(x); mem.push(x); } };
    ST.dueAway(p);
    if (sp0 && !spHere) with1(sp0);
    // Their children still too young to live on their own.
    mem.slice().forEach((x) => x.kids.forEach((k) => { const c = P(k); if (c && age(c) < 18 && c.awWhy !== 'college' && c.awWhy !== 'enlisted') with1(c); }));
    // (S8-B, R37: someone whose life away was lived, sim10.js ST.awayLife, has married there or has not.)
    if (age(p) > 22 && p.sp < 0 && !p.ltr && ch(0.45)) {
      // Married while away. The family name is the husband's.
      // (She has it before he gets his first name, so a Jamie never marries a Jamie of that name.)
      const wife = p.sex === 'f', ln1 = wife ? freeLn(p.fn) : p.ln; if (wife) { ST.nameDrop(p); p.ln = ln1; ST.nameAdd(p); }
      const sp = ST.mkPerson({ sex: wife ? 'm' : 'f', ln: ln1, b: Math.min(C.day - 7000, p.b + (wife ? -1600 : 200) + ri(1400)), arr: C.day }); sp.edu = ch(0.4) ? 2 : 1; sp.st = 'jobless';
      if (!wife) sp.bn = pick(D.L);
      p.sp = sp.id; sp.sp = p.id; p.ms = sp.ms = Math.min(C.day, Math.max(C.day - ri(700), Math.max(p.b, sp.b) + 6580)); p.r[sp.id] = [60, 55, C.day, C.day, 0]; sp.r[p.id] = [60, 55, C.day, C.day, 0]; ST.rkDirty(p); ST.rkDirty(sp); mem.push(sp);
      // A baby born while away, to a mother of an age to have one (S1.2-C, b-mother-age: a woman of 64 came home with one)
      // and not within ten months of her other children (b-twins).
      if (ch(0.4)) { const mo = wife ? p : sp, fa = wife ? sp : p, kb = C.day - ri(900) - 30, ma = (kb - mo.b) / 365.25; if (ma >= 18 && ma < 44 && !mo.kids.some((k) => Math.abs(P(k).b - kb) < 300)) { const kid = ST.mkPerson({ sex: ch(0.5) ? 'm' : 'f', ln: fa.ln, b: kb, pa: [mo.id, fa.id], arr: C.day }); mo.kids.push(kid.id); fa.kids.push(kid.id); mem.push(kid); } }
    }
    const nw = []; // those from away who never lived here (S8-B, R37)
    const home = age(p) < 18 && par0 ? null : home0, par = par0, was = p.awWhy || '', awE = p.awEv; // how they left: a cause of coming back
    // Whoever had always lived here has now lived somewhere else.
    mem.forEach((m) => {
      if (m.sh) { const i = m.sh.indexOf('Has never lived anywhere else'); if (i >= 0) m.sh[i] = awayWords(m.awWhy); }
      if (m.aw) { if (m.off) { m.off = 0; m.arr = C.day; m.jl = C.day; nw.push(m.id); } else { ST.cenAway(m); m.back = C.day; } m.aw = 0; ST.lowOver(m); if (m.sj) m.sj = null; m.st = age(m) >= 18 || m.cls ? 'jobless' : age(m) >= 5 ? 'student' : 'child'; if (m.st === 'jobless') m.jl = C.day; } else if (m !== p) nw.push(m.id); // (made just now: married or born while away)
    });
    let h;
    if (spHere) { h = HH(spHere); mem.forEach((m) => ST.joinHH(m, h)); }
    else if (home) { h = ST.mkHH(mem, home); ST.mvSet('h', h, 1000 + ri(9000), 'start'); } else { h = HH(par); mem.forEach((m) => ST.joinHH(m, h)); h.ten += 10; }
    const grown = mem.filter((m) => age(m) >= 18), who = grown.length ? grown : [p].concat(mem.filter((m) => m !== p)); // (a runaway of 15 comes home under their own name)
    const e = ev('returned', who.map((m) => m.id), { m: yrs > 8 ? 3 : 2, c: causes.concat([awE]), p: h.pl, x: home && near0 >= 0 ? { why: whyText, yrs: yrs, was: was, nr: near0 } : { why: whyText, yrs: yrs, was: was } });
    // Those who never lived here are not from here either (S10-C, R76), though they came in by the family.
    if (nw.length) { T.ei[e].x.nw = nw; nw.forEach((id) => { const m = P(id); if (m.nat) return; m.ox = age(m) < 18 ? 15 : 45; if (age(m) >= 18 && !m.came) m.came = 'wed'; }); }
    if (par) ST.mem(par, e, 2);
    if (spHere) ST.mem(spHere, e, 2);
    // Back from college or the service: the family makes a day of it.
    if (was === 'college' || was === 'enlisted') {
      const fam = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && x !== p);
      fam.forEach((x) => { ST.bump(x, p, 6, 3); ST.mem(x, e, 3); });
      if (fam.length && !ST.coarse) ev('moment', [fam[0].id, p.id], { m: 1, h: 17, c: [e], x: { t: was === 'college' ? pick(['{0} hung a bedsheet off the porch that said WELCOME HOME {1f}.', '{0} made {1f}’s favorite supper the night {1e} got home from college.', '{0} cleared out {1f}’s old room and then put everything back the way it was.']) : pick(['{0} was at the bus station an hour early to meet {1f}.', 'There was a flag on the porch and a cake on the table for {1f}. {0} cried, and said it was the onions.']), c: 'family' } });
    }
    ST.relive(); T.yr.inn += mem.length; ST.moved(e, whyText, mem.length); return true;
  };
  // Away at college or in the service: letters home, and a call on Sundays. A month at a time.
  ST.letters = () => {
    const T = ST.T;
    for (let i = 0; i < T.P.length; i++) {
      const p = T.P[i]; if (!p.aw || p.d || (p.awWhy !== 'college' && p.awWhy !== 'enlisted') || !ch(0.3)) continue;
      const fam = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x)); if (!fam.length) continue;
      fam.forEach((x) => { ST.bump(x, p, 2, 1); x.n[2] = Math.min(100, x.n[2] + 6); });
      ST.sibs(p).forEach((id) => { const o = P(id); if (here(o) && ch(0.5)) ST.bump(o, p, 1, 0); });
      if (!ST.coarse && ch(0.3)) {
        const t = p.awWhy === 'college' ? pick(['A letter came from {1f} at college. {1E} asked for money and said the food was terrible.', '{1f} called from college on Sunday. {0} kept {1m} on the phone an hour.', 'A letter came from {1f} at college, with a grade in it {0} put on the refrigerator.', 'A box of cookies went out to {1f} at college. {0} packed it twice.'])
          : pick(['A letter came from {1f} in the service. {0} read it at the kitchen table, then read it again.', '{1f} called home from the base. The line was bad, but {0} heard every word.', '{0} mailed a package to {1f}: socks, the local paper and a picture of the dog.']);
        ev('moment', [fam[0].id, p.id], { m: 1, h: 16, c: [p.awEv], x: { t: t, c: 'family' } });
      }
    }
  };
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), he = (p) => (p.sex === 'm' ? 'he' : 'she'), him = (p) => (p.sex === 'm' ? 'him' : 'her');
  // How someone left, in words, for when the event itself is long forgotten (towns saved before build 5 lost many). No dice.
  ST.awayLine = (p) => {
    const y = p.aw ? ' in ' + ST.year(p.aw) : '', w = p.awWhy, SIS = ST.sisOf ? 'Went to stay with ' + ST.sisOf(p) + ', out of town' : 'Went to stay with family';
    const t = { college: 'Left for college' + y, enlisted: 'Joined the service' + y, [ST.MISSW]: 'Went to the war and is still missing', [ST.RANW]: 'Went to Canada to keep out of the draft', 'stayed away after college': 'Went away to college and stayed away', 'stayed away after the service': 'Went into the service and never moved back',
      orphaned: 'Went to live with relatives' + y, 'gone after jail': 'Never came back after jail', 'the city': 'Left for the city' + y, 'to find work': 'Left town to find work' + y,
      'nowhere to live': 'Left town' + y + ', with nowhere here to live', 'after the divorce': 'Left town after the divorce' + y, separated: 'Moved away when the marriage came apart' + y, 'after losing the house': 'Left town after losing the house' + y,
      'ran off to Milford': 'Ran off to Milford' + y, 'Pleasant View in Milford': 'Moved to Pleasant View in Milford' + y, 'to her sister’s': SIS + y, 'to his sister’s': SIS + y,
      'to be near family': 'Moved away' + y + ' to be near family', 'a fresh start': 'Left town for a fresh start' + y, 'a job elsewhere': 'Moved nearer work' + y }[w];
    return (t || 'Moved away' + y) + '.';
  };
  // Who drives: those who passed the test (drv is the day's event, or 1 when the day is not known). Grown-ups in towns
  // from before build 6 never took it on record (drv 0) and drive anyway; -1 is someone who gave up on it.
  ST.drives = (p) => !p.nodrive && (p.drv > 0 || (p.drv === 0 && (ST.C.day - p.b) / 365.25 >= 19)); // (nor anyone whose keys were taken away, S8-C)
  // Sixteen and the driving test. A wreck in the first couple of years is usually only the ditch, and a story for good.
  // The test itself (S5-B: in play a sixteenth birthday sends them to take it that week, from sim8.js; cause: the birthday).
  ST.drivingTest = (p, a, cause) => {
    const T = ST.T;
    if (ch(0.5 + p.t[TR.wit] / 250 - (p.t[TR.nerve] > 70 ? 0.15 : 0))) {
      const tries = p.why.drvfail != null ? 2 : 1;
      p.drv = ST.coarse ? 1 : ev('license', [p.id], { m: 1, h: 10 + ri(6), c: cause != null ? [cause] : [], x: { n: tries } });
      if (p.drv > 1 && T.ei[p.drv]) T.ei[p.drv].keep = 1; // kept: a first wreck goes back to it
      delete p.why.drvfail;
    } else if (a > 18 && ch(0.3)) { p.drv = -1; if (!ST.coarse) ev('moment', [p.id], { m: 1, x: { t: '{0} gave up on the driving test and bought a bicycle.', c: 'family' } }); }
    else if (p.why.drvfail == null) p.why.drvfail = ST.coarse ? 0 : ev('moment', [p.id], { m: 1, x: { t: '{0} failed the driving test. The cones never stood a chance.', c: 'family' } });
  };
  function driving(p, a) {
    const T = ST.T, C = ST.C;
    // (In play the sixteenth birthday takes the first test, S5-B; the weeks after it are the old path, for a second try
    // and for anyone who never took it.)
    if (p.drv === 0 && a >= 16 && a < 19.5 && (ST.coarse || a >= 16.05) && ch(0.03)) { ST.drivingTest(p, a); return; }
    if (p.drv > 0 && a < 20 && ch(0.0022)) {
      const h = HH(p), par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && x.hh === p.hh), whose = par[0] || null;
      const lic = T.ei[p.drv] && T.ei[p.drv].k === 'license' ? p.drv : p.bEv != null ? p.bEv : -1;
      if (!(lic > 0 && T.ei[lic]) || ST.remembers(p, 'fender') >= 0) return; // a wreck needs a story to hang on
      const e = ev('fender', [p.id].concat(whose ? [whose.id] : []), { m: 2, c: [lic], h: 16 + ri(6), x: { w: pick(['the ditch on the county road', 'the Hendersons’ mailbox', 'the light pole by the school', 'a fence post out by the farms', 'the side of the grocery']) }, f: -1 });
      if (h) { const amt = 300 + ri(6) * 100; ST.toBay(ST.vehHit(h, p, e, 1, ST.T.ei[e].x.w, 12, 5), h, e, 1, amt, 6); h.m.forEach((id) => { if (id !== p.id) ST.mem(P(id), e, 1); }); }
      if (whose) ST.bump1(whose, p, -3, -6);
    }
  }
  const awayWords = (w) => (w === 'college' ? 'Went away to college and came back' : w === 'enlisted' ? 'Served, then came home' : 'Lived away, then came home');
  // A baby due while the mother was away from town, or in jail, was born there on the day.
  ST.dueAway = (mo) => {
    const pr = mo.preg; if (!pr || here(mo) || ST.C.day < pr.due) return null;
    mo.preg = null; if (mo.d && mo.d < pr.due) return null;
    const fa = pr.fa >= 0 ? P(pr.fa) : null, sex = ch(0.51) ? 'm' : 'f';
    const kid = ST.mkPerson({ sex: sex, ln: fa && !(pr.um && mo.sp !== fa.id) ? fa.ln : mo.ln, tf: pr.tf != null ? pr.tf : -1, b: pr.due, pa: [mo.id, fa ? fa.id : -1], fn: babyName(mo, fa, sex, pr.um && mo.sp !== pr.fa) });
    mo.kids.push(kid.id); if (fa) fa.kids.push(kid.id);
    if (kid.tf >= 0) ST.rumor('blood', [mo.id, kid.tf], ST.X.hold([ST.affairEv(mo, P(kid.tf)), mo.awEv].find((i) => ST.T.ei[i])), [mo.id], { kid: kid.id }); // (she knows, there as here)
    kid.aw = pr.due; kid.awWhy = mo.awWhy; kid.awEv = mo.awEv; kid.arr = pr.due;
    return kid;
  };
  // A first name no living brother or sister already has.
  // A surname a woman can marry into without sharing her new full name with someone living.
  const freeLn = (fn) => { let ln = pick(D.L); for (let n = 0; n < 12 && ST.T.names[fn + ' ' + ln]; n++) ln = pick(D.L); return ln; };
  function babyName(mo, fa, sex, um) { // um: born before a wedding, the mother's name (S8-A)
    const T = ST.T, ln = fa && !um ? fa.ln : mo.ln, taken = mo.kids.concat(fa ? fa.kids : []).map(P).filter((k) => k && !k.d).map((k) => k.fn);
    for (let n = 0; n < 12; n++) { const fn = ST.firstName(sex, ST.C.day, ln); if (taken.indexOf(fn) < 0) return fn; }
    return ST.firstName(sex, ST.C.day, ln);
  }

  // ---------- death ----------
  const SUDDEN = { 'a heart attack': 1, 'a stroke': 1, 'heart failure': 1 };
  // ---- causes the town already knows (PREP before S16: 47 events in 100 of the bigger ones had a cause that could be told)
  // The event of these kinds (kk, a map) that names someone (and a place, if given) on a day, or -1. T.E is in day order: a
  // binary search. Never one that is there only because somebody is followed. No dice.
  ST.evOn = (T, day, kk, id, pl) => {
    const E = T.E; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].d < day) lo = m + 1; else hi = m; }
    for (let i = lo; i < E.length && E[i].d === day; i++) if (kk[E[i].k] && !E[i].fo && E[i].w.indexOf(id) >= 0 && (pl == null || E[i].p === pl)) return E[i].i;
    return -1;
  };
  // How somebody comes to a job: hired, or a shop opened or taken over.
  const TOOK = { hired: 1, opened: 1, tookover: 1, handover: 1, farmback: 1 };
  // The parents' wedding for a baby born to a married couple (what a second child came of too).
  const WED = { wedding: 1 };
  const wedOf = (a, b) => (a && b && a.sp === b.id && a.ms > 0 ? ST.evOn(ST.T, a.ms, WED, a.id) : -1);
  // What put someone at risk (health(), below): each of these really raised the odds of the roll that came up, by a third or
  // more. Drinking; for a heart or in the night a loss they never got over, past 70; for the lungs a house with no heat;
  // and the long conditions that kill that way. k: what they fell ill with, or died of.
  const LEADS = { 'a bad heart': ['heart', 'bp', 'sugar'], 'a heart attack': ['heart', 'bp', 'sugar'], 'a stroke': ['bp', 'heart', 'sugar'], 'heart failure': ['heart', 'bp', 'lungs'], 'kidney failure': ['sugar', 'bp'], 'lung trouble': ['lungs'], pneumonia: ['lungs', 'mem'], 'in their sleep': ['heart', 'lungs', 'bp'] };
  const HEARTK = { 'a bad heart': 1, 'a heart attack': 1, 'a stroke': 1, 'heart failure': 1, 'in their sleep': 1 }, CHESTK = { 'lung trouble': 1, pneumonia: 1 };
  const riskWhy = (p, a, k) => {
    const out = LEADS[k] ? condEv(p, LEADS[k]) : [];
    if (p.drink >= 1 && k !== 'lung trouble') out.push(why(p, 'drinking'));
    if (HEARTK[k] && a > 70 && p.grief > 150) out.push(why(p, 'grief'));
    if (CHESTK[k] && ST.coldEv) out.push(ST.coldEv(p, ST.C));
    return out;
  };
  ST.SUDDEN = SUDDEN;
  // away: they had moved away, and family here hears the news.
  ST.die = (p, cause, causes, hour, away) => {
    const T = ST.T, C = ST.C, a = age(p), h = HH(p);
    const notable = !away && (T.council.mayor === p.id || (p.job && p.job.role === 'owner') || a < 45);
    const lastParent = !(p.sp >= 0 && here(P(p.sp)) && P(p.sp).hh === p.hh), guest0 = !!h && h.m[0] !== p.id; // (guest0: living in somebody else's house, a son's or a daughter's)
    // The hour fits the cause (I27): in their sleep at night, a heart attack or a stroke in the waking day.
    p.d = C.day; if (p.preg) p.preg = null; p.dh = hour != null ? hour : cause === 'in their sleep' ? ri(6) : SUDDEN[cause] ? 6 + ri(16) : ri(24); p.cz = cause;
    // A sudden death names what was wrong with the heart, the lungs or the blood pressure, wherever it happens (I28).
    if (SUDDEN[cause]) causes = (causes || []).concat(condEv(p, ['heart', 'lungs', 'bp'])); p.bur = 1; ST.nameDrop(p);
    if (a < 5 && ST.kidCause) { const kc = ST.kidCause(T, p); if (kc > 0) causes = (causes || []).concat([kc]); } // a child's death cites the birth, else the parents' wedding (S7-D, the law b-baby-death)
    const e = ev('death', [p.id], { m: notable ? 4 : 3, c: causes, h: p.dh, x: { c: cause, a: Math.floor(a) } });
    p.dEv = e; if (!away) T.yr.d++;
    if (ST.foundLate) ST.foundLate(p, e, away); // found days later, living alone (S5-B, sim8.js)
    const jobPl = p.job && p.job.role === 'owner' ? T.L[p.job.pl] : null;
    if (!away) ST.jobGone(p); // a skill nobody there has: Help wanted (S4-C, sim8.js)
    ST.dropRoles(p, true);
    // Grief with a shape (S2-B, R11): how deep it goes depends on who they were to each other and how much love there was
    // (ST.grieve, sim6.js); a death on bad terms is torn grief, half as deep, with guilt.
    const G = ST.grieve, fa = (o) => (o.r[p.id] ? o.r[p.id][0] : 0);
    if (p.dt >= 0) { const o = P(p.dt); o.dt = -1; G(o, p, 120, e); ST.mem(o, e, -3); p.dt = -1; }
    if (p.afr >= 0 && P(p.afr)) { P(p.afr).afr = -1; }
    if (p.sp >= 0) { const s = P(p.sp); s.sp = -1; s.sep = 0; s.wid = p.id; p.wid0 = s.id; p.sp = -1; p.sep = 0; G(s, p, 200 + 3 * Math.max(0, Math.floor((C.day - (s.ms || C.day)) / 365)), e); ST.mem(s, e, -3); ST.X.shift(s, TR.trad, 4, e); }
    // Children raised in the same house by a stepparent grieve like their own.
    if (h) h.m.forEach((id) => { const o = P(id); if (o !== p && !o.d && ST.step(o, p) === 'stepparent') { ST.mem(o, e, -3); G(o, p, 90 + fa(o), e); } });
    // A child of theirs (a parent lost), a parent of theirs (a child lost: their faith breaks or deepens), a brother or sister.
    p.kids.forEach((id) => { const o = P(id); if (o && !o.d) { ST.mem(o, e, -3); G(o, p, 90 + fa(o), e); } });
    p.pa.forEach((id) => { const o = id >= 0 ? P(id) : null; if (o && !o.d) { ST.mem(o, e, -3); G(o, p, 220 + o.t[TR.kind] + o.t[TR.nerve], e); ST.X.shift(o, TR.faith, ch(0.5) ? -15 : 12, e); } });
    ST.sibs(p).forEach((id) => { const o = id >= 0 ? P(id) : null; if (o && !o.d) { ST.mem(o, e, -3); G(o, p, 60 + fa(o) / 2, e); } });
    Object.keys(p.r).forEach((id) => { const o = P(+id); if (o && here(o) && p.r[id][0] > 50) { ST.mem(o, e, -2); G(o, p, 30 + fa(o) / 3, e); } });
    if (h) {
      h.m = h.m.filter((x) => x !== p.id); p.hh0 = h.i; p.hh = -1; ST.hhSince(h);
      const left = h.m.map(P);
      if (!left.length) inherit(p, h, e);
      else {
        // Died living with a son or daughter: the will is still read, for the things they brought with them.
        // (Whatever no will gives away goes to the husband or wife, else the children: the 'die' hook in sim17.js, S20-B.)
        if (lastParent && guest0 && p.will && ST.thingsBy(p.id).length) ST.X.settle(p, h, e, true);
        if (!left.some((x) => age(x) >= 18)) orphans(left, h, e);
      }
    }
    if (jobPl) ST.succeed(jobPl, p, e);
    (p.kn || []).length = 0;
    ST.trimRel(p);
    T.live.forEach((id) => { const o = T.P[id]; if (!o.ch) return; if (o.ch.teach === p.id) ST.mem(o, e, -2); else if (o.ch.bf === p.id) { ST.mem(o, e, -3); G(o, p, 120, e); } });
    { const hk = ST.HK.die; for (let i = 0; i < hk.length; i++) hk[i](p, e); }
    { const fa = ST.funeralAt(C.day + 3 + ((T.ei[e] && T.ei[e].x && T.ei[e].x.late) || 0), p); ST.todo(fa.d, 'funeral', { p: p.id, ev: e, hr: fa.hr, gs: fa.gs }); } // (found days later, S5-B: the funeral waits; S7-C: three to five days, never a Sunday, sim10.js)
    ST.relive(); return e;
  };
  function inherit(p, h, e) {
    if (ST.X.settle(p, h, e)) return;
    const T = ST.T, pl = h.pl >= 0 ? T.L[h.pl] : null, kids = p.kids.map(P).filter(here);
    // The estate is paid from the household's own savings (S1.2-C); a share for a child with no house here, and the rounding, leave with it.
    if (kids.length && h.sav > 0) { const share = Math.round(h.sav / kids.length); kids.forEach((k) => { const kh = HH(k); if (kh) ST.mv('h', h, 'h', kh, share, 'estate'); }); }
    const owned = h.own && pl && pl.k === 'home';
    // (S11-C: the pictures go with the family things)
    { const kt = kids.filter((k) => HH(k))[0]; if (ST.photosMove) ST.photosMove('h' + h.i, kt ? 'h' + HH(kt).i : ''); }
    ST.dissolve(h, 'estate');
    let heir = null;
    if (owned) {
      heir = kids.filter((k) => age(k) >= 20 && HH(k) && !HH(k).own)[0];
      if (heir) { const kh = HH(heir); ST.settle(kh, pl); kh.own = 1; pl.own = kh.i; ev('inherit', [heir.id], { m: 2, c: [e], p: pl.i, x: { from: p.id } }); }
    }
    // The family things go to the one who got the house, else the eldest here.
    const to = heir || kids.filter((k) => HH(k))[0];
    if (to) ST.thingsDeal(p, [to].concat(kids.filter((k) => k !== to && HH(k))), 2);
  }
  // Children left with no grown-up at home go to their own mother or father if one lives in town, else to family, else away.
  function orphans(kids, h, e) {
    const T = ST.T, sav = Math.max(0, h.sav), groups = [], n0 = kids.length; let fo = null;
    kids.forEach((c) => {
      const par = c.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && HH(x) && x.hh !== h.i && age(x) >= 18)[0];
      let k = par;
      if (!k) k = T.live.map(P).filter((o) => here(o) && HH(o) && age(o) >= 21 && o.hh !== h.i && ['grandparent', 'uncle', 'sibling'].indexOf(ST.kin(c, o)) >= 0)[0];
      if (!k && !fo) fo = ST.fosterFor(kids, h, e) || { w: -1 }; // a couple here who want a child (S8-A, R40)
      const key = k ? k.id : -1, g = groups.find((x) => x.k === key);
      if (g) g.c.push(c); else groups.push({ k: key, c: [c] });
    });
    // Whoever takes the children is paid their share from the household (S1.2-C); the rest leaves with it.
    groups.forEach((g) => { if (g.k < 0 && fo && fo.w >= 0) { ST.mv('h', h, 'h', HH(P(fo.w)), Math.round(sav * g.c.length / n0), 'estate'); return; } if (g.k >= 0) ST.mv('h', h, 'h', HH(P(g.k)), Math.round(sav * g.c.length / n0), 'estate'); });
    h.m = []; ST.dissolve(h, 'estate');
    groups.forEach((g) => {
      const ids = g.c.map((c) => c.id);
      if (g.k >= 0) { const k = P(g.k), kh = HH(k); g.c.forEach((c) => { c.hh = -1; ST.joinHH(c, kh); }); ev('orphans', ids.concat([k.id]), { m: 3, c: [e], p: kh.pl, f: -2, x: g.c.some((c) => c.pa.indexOf(k.id) >= 0) ? { par: 1 } : null }); }
      else if (fo && fo.w >= 0) ST.fostered(fo, g.c, e);
      else { const le = ev('left', ids, { m: 3, c: [e], x: { why: 'orphaned', n: g.c.length, yrs: 0, fam: 1 } }); ST.moved(le, 'orphaned', g.c.length); g.c.forEach((c) => { c.aw = ST.C.day; c.awWhy = 'orphaned'; c.awEv = le; c.hh = -1; if (c.dt >= 0) { P(c.dt).dt = -1; c.dt = -1; } }); }
    });
    ST.relive();
  }
  // The end of a day (S1.2-C): a household someone moved out of today that is left with only children sends them to
  // family (orphans), citing the last thing on record for whoever moved out.
  ST.aloneEnd = () => {
    const T = ST.T, q = ST.HQ; if (!q.length) return;
    const seen = {};
    for (let i = 0; i < q.length; i++) {
      const h = T.H[q[i][0]]; if (!h || h.gone || seen[h.i] || !h.m.length) continue; seen[h.i] = 1;
      const mem = h.m.map(P); if (mem.some((c) => age(c) >= 18) || !mem.every(here)) continue;
      let e = -1; for (let j = q.length - 1; j >= 0 && e < 0; j--) if (q[j][0] === h.i) { const who = q[j][1]; for (let k = T.E.length - 1; k >= 0 && k > T.E.length - 400; k--) if (T.E[k].w.indexOf(who) >= 0) { e = T.E[k].i; break; } }
      if (e < 0) continue;
      orphans(mem, h, e);
    }
    q.length = 0;
  };
  // The dead and the gone keep only the ties that mattered.
  ST.trimRel = (p) => {
    const ks = Object.keys(p.r); if (ks.length <= 10) return;
    const keep = ks.map((k) => [Math.abs(p.r[k][0]) + (p.r[k][4] ? 200 : 0) + (ST.kin(p, P(+k)) ? 100 : 0), k]).sort((a, b) => b[0] - a[0]).slice(0, 10), o = {};
    ST.sparse(o); keep.forEach((x) => { o[x[1]] = p.r[x[1]]; }); p.r = o;
  };
  // (ST.funeral, who comes to the funeral, is in sim10.js: S7-C, R34.)
  ST.peace = (a, b, cause) => {
    const r = ST.rel(a, b), r2 = ST.rel(b, a), f = r[4];
    ST.forgiven(a, b); // (what never fades is let go only here: S17-A, D19)
    r[4] = 0; r2[4] = 0; ST.fdDirty(a); ST.fdDirty(b); r[0] = Math.max(r[0], 5); r2[0] = Math.max(r2[0], 5);
    ev('peace', [a.id, b.id], { m: 3, c: [cause, f], f: 2 });
    delete a.why['grudge' + b.id]; delete b.why['grudge' + a.id];
  };

  // ---------- love ----------
  // Raised in the same house by a marriage, or the husband or wife of one's own parent: family, though not by blood.
  const partners = (x) => { const o = x.ex.slice(); if (x.sp >= 0) o.push(x.sp); if (x.wid != null) o.push(x.wid); if (x.wid0 != null) o.push(x.wid0); return o; };
  // One way only: a remarried widow no longer lists the dead husband, though he still lists her. ST.step looks both ways.
  const step1 = (a, b) => {
    for (let i = 0; i < 2; i++) {
      const pa = a.pa[i] >= 0 ? P(a.pa[i]) : null, pb = b.pa[i] >= 0 ? P(b.pa[i]) : null;
      if (pa && partners(pa).indexOf(b.id) >= 0) return 'stepparent';
      if (pb && partners(pb).indexOf(a.id) >= 0) return 'stepchild';
      if (pa) { const pp = partners(pa); if (b.pa[0] >= 0 && pp.indexOf(b.pa[0]) >= 0 || b.pa[1] >= 0 && pp.indexOf(b.pa[1]) >= 0) return 'stepsibling'; }
    }
    return '';
  };
  ST.step = (a, b) => { const r = step1(a, b); if (r) return r; const o = step1(b, a); return o === 'stepparent' ? 'stepchild' : o === 'stepchild' ? 'stepparent' : o; };
  // How far two are from the usual gap: a husband two and a half years older than his wife (in years).
  const ageGap = (p, q) => { const g = (q.b - p.b) / 365.25; return p.sex === q.sex ? g : (p.sex === 'm' ? g : -g) - 2.5; };
  ST.okPair = okPair;
  function okPair(p, q) {
    if (p === q || !here(q) || q.sp >= 0 || q.dt >= 0) return false;
    const a = age(p), b = age(q);
    // The owner's rule (wish 11, S1-A): two teens of 15 to 17, at most 2.2 years apart, or two grown-ups. A grown-up never
    // starts anything with someone under 18.
    if ((a < 18) !== (b < 18)) return false;
    // (Not in the last week before the older one turns 18 unless two years apart at most: they would drift apart before
    // romance() saw them again, and the law b-adult-under18 caught the days between, S5-A.)
    if (a < 18) { if (a < 15 || b < 15 || Math.abs(a - b) > 2.2 || (Math.max(a, b) > 17.97 && Math.abs(p.b - q.b) > 730)) return false; }
    // (S8-D: a husband is most often two or three years older; a wife here had been as old as hers.)
    else if (Math.abs(ageGap(p, q)) > 5.5 + a / 6) return false;
    const want = (x, y) => (x.or === 'b' ? true : x.or === 'o' ? x.sex !== y.sex : x.sex === y.sex);
    if (!want(p, q) || !want(q, p)) return false;
    return !ST.kin(p, q) && !ST.step(p, q) && !ST.bloodBar(p, q) && !(cousin2(p, q) && ST.hashK(ST.T.seed, Math.min(p.id, q.id), Math.max(p.id, q.id), 'cousins') < 0.75);
  }
  // Second cousins, who share a great-grandparent: in a town this size somebody's mother always knows, and three pairs in
  // four think better of it (S12-S13 review: they were one new couple in twenty in the played decades). Pure.
  const G1 = [], G2 = [], greats = (p, out) => { const T = ST.T; out.length = 0; for (let i = 0; i < 2; i++) { const a = p.pa[i] >= 0 ? T.P[p.pa[i]] : null; if (a) for (let j = 0; j < 2; j++) { const b = a.pa[j] >= 0 ? T.P[a.pa[j]] : null; if (b) for (let k = 0; k < 2; k++) if (b.pa[k] >= 0) out.push(b.pa[k]); } } return out.length; };
  const cousin2 = (p, q) => { if (!greats(p, G1) || !greats(q, G2)) return false; for (let i = 0; i < G1.length; i++) if (G2.indexOf(G1[i]) >= 0) return true; return false; };
  // How ready someone is to start seeing somebody (S8-D, Y5, Y6): nobody widowed in the first months (ST.TUNE.mourn), few
  // widows and widowers after that, fewer the older; and the divorced and never married less often past fifty.
  const ready = (p, a) => {
    if (p.wid == null) return (a < 50 ? 1 : ST.tuneAt('lateWed', a)) * (p.ex.length ? ST.tuneAt('againWed', ST.C.y) : 1);
    const w = P(p.wid); if (w && w.d && ST.C.day - w.d < ST.TUNE.mourn.v) return 0;
    return ST.tuneAt('widowWed', a) * (p.sex === 'f' ? 0.5 : 1.6);
  };
  // Some people are never the marrying kind: they may go with someone for years, and seldom marry (a hash, by the year
  // they were born: more of them as the years go on). Pure.
  ST.single = (p) => ST.hashK(ST.T.seed, p.id, 'single') < ST.tuneAt('single', ST.year(p.b));
  // What made it possible: the divorce, or the loss, that left someone free in the last ten years, or their coming to town in
  // the last three.
  const CAMEK = { arrived: 1, returned: 1, movedin: 1 };
  const freed = (p) => {
    const T = ST.T, C = ST.C, d = why(p, 'divorce'); if (d > 0 && T.ei[d] && C.day - T.ei[d].d < 3653) return d;
    const w = p.wid != null ? P(p.wid) : null; if (w && w.d && C.day - w.d < 3653 && T.ei[w.dEv]) return w.dEv;
    const at = Math.max(p.arr || 0, p.back || 0); return at > p.b && C.day - at < 1096 ? ST.evOn(T, at, CAMEK, p.id) : -1;
  };
  // The two of them start going together (a crush answered, or two walkers with nobody at home: sim15.js ST.walkPals).
  ST.ready = (p) => ready(p, age(p));
  const goOut = ST.goOut = (p, best) => {
    const C = ST.C, a = age(p);
    p.dt = best.id; best.dt = p.id; p.dts = best.dts = C.day; p.cr = -1; best.cr = -1; p.eng = best.eng = 0; ST.bump(p, best, 14, 8);
    const told = a >= 18 || ch(0.3), o = { m: a >= 18 ? 2 : 1, f: 2 }, hs = ST.secretPair(p, best, C.y), wf = ST.walkEv(p, best); o.c = wf > 0 ? [wf] : [freed(p), freed(best)]; /* (it began on the walk, S13-C; else what left one of them free, or brought them to town) */ if (hs) o.x = { s: 1 };
    if (told || followed(p) || followed(best)) { const e = ev('dating', [p.id, best.id], told ? o : ST.fo(o, p.id, best.id)); if (hs && a >= 18) ST.hush(p, best, e); } // (two men or two women, in the years it could cost them everything: a secret, S10-B)
  };
  function romance(p, a) {
    const T = ST.T, C = ST.C;
    if (p.dt >= 0) {
      const q = P(p.dt); if (!here(q)) { p.dt = -1; return; }
      if (p.id > q.id) return; // one of the pair runs the check
      // The older one turns 18 (S1-A, the owner's wish 11). A couple together since before that birthday, two years apart at
      // most, carries on (a senior and a junior). Any other pair ends quietly, the week before the birthday at the latest.
      if (ST.crosses18(p, q, C.day + 8)) { ST.drift(p, q); return; }
      // A wedding day that came and went (one of them away that day) is set again or broken off (S1.2-C, s-engaged):
      // p.eng holds the planned day; the two court on and may get engaged again.
      if (p.eng > 1 && C.day > p.eng + 14) p.eng = q.eng = 0;
      const mine = ST.aff(p, q), theirs = ST.aff(q, p), yrs = (C.day - p.dts) / 365;
      ST.bump(p, q, (p.t[TR.kind] + q.t[TR.kind] - 80) / 25 + (rnd() - 0.4) * 5, 1);
      // (With a baby coming, S8-A, they part only when they can't stand it any more.)
      const exp = (p.preg && p.preg.fa === q.id) || (q.preg && q.preg.fa === p.id);
      if ((mine < 12 || theirs < 12) && ch(exp ? 0.15 : 0.5) || (!exp && a < 19 && ch(ST.TUNE.split.v)) || (!exp && a >= 19 && Math.max(a, age(q)) < ST.WY(C.y).wedage - 2 && ch(ST.TUNE.splityoung.v))) {
        if (p.eng > C.day) { ST.callOff(p, q, yrs); return; }
        p.dt = -1; q.dt = -1; p.eng = q.eng = 0; ST.bump(p, q, -15, -8);
        if (yrs > 0.4 || followed(p) || followed(q)) { const o = { m: yrs > 1.5 ? 2 : 1, x: ST.secretPair(p, q, C.y) ? { yrs: Math.round(yrs * 10) / 10, s: 1 } : { yrs: Math.round(yrs * 10) / 10 }, c: [ST.pairWhy(p, q)], f: -1 }; ev('breakup', [p.id, q.id], yrs > 0.4 ? o : ST.fo(o, p.id, q.id)); }
        return;
      }
      const lo = Math.min(a, age(q)), hi = Math.max(a, age(q));
      // Promised, and one of them can't go through with it (ST.TUNE.coldfeet): the young and the less sure more often.
      if (p.eng > C.day && !exp && lo >= 18 && ch(ST.TUNE.coldfeet.v * (lo < 21 ? 1.6 : 1) * (mine < 60 || theirs < 60 ? 1.6 : 0.8))) { ST.callOff(p, q, yrs); return; }
      if (lo >= ST.TUNE.wedMin.v && !ST.noWed(p, q, C) && yrs > (C.y < 1980 ? 0.45 : 0.7) /* (a winter was long enough then, S12-S13 prep) */ && mine > 50 && theirs > 50 && ch((ST.TUNE.wed.v + yrs * ST.TUNE.wedyr.v) * ST.WY(C.y).wedx * (lo < ST.WY(C.y).wedage ? ST.TUNE.wedyoung.v : 1) * ST.tuneAt('wedYoung', C.y, hi) * (ST.single(p) || ST.single(q) ? 0.05 : 1) * ST.toneX('engage'))) {
        if (!p.eng && !ST.unRing(p, q)) ST.engage(p, q, null); // (or a ring in a coat pocket for a while: S17-C, D30) (sim10.js, S8-A)
      }
      if (p.sex !== q.sex) ST.umWeek(p, q);
      return;
    }
    if (p.eng) p.eng = 0;
    if (ch((a < 30 ? (C.y < 1980 ? 0.1 : 0.065) : C.y < 1980 ? 0.045 : 0.028) * ready(p, a))) {
      // Fall for somebody already known and liked.
      const ks = Object.keys(p.r), wd = !!p.rt && ST.X.rtHas(p, 'dog') !== null; let best = null, bv = 18;
      for (let i = 0; i < ks.length; i++) { const q = P(+ks[i]), v = p.r[ks[i]][0] + rnd() * 25 - (a >= 18 ? Math.abs(ageGap(p, q)) * 1.5 : 0) + (wd && ST.walkPal(p, q) ? 30 : 0); if (v > bv && okPair(p, q)) { best = q; bv = v; } }
      if (!best && ch(0.35)) { const m = p.or === 's' ? T.live.filter((id) => okPair(p, P(id))) : T.live; if (!m.length) return; /* (someone who would want a woman, or a man, in a town this size knows who else there is, S10-B) */ const q = P(m[ri(m.length)]); if (okPair(p, q)) best = q; }
      if (!best || !ch(ready(best, age(best)))) return;
      p.cr = best.id; ST.bump1(p, best, 12, 4);
      if (ST.aff(best, p) + rnd() * 40 > 28) goOut(p, best);
    }
  }
  // Where and when a couple will marry, settled when they get engaged (I16). Neither a churchgoer, or one married before:
  // maybe the town hall, late in the morning; that grew common only over the years (rare before
  // the late seventies, nearly every such couple by 2015). Else First Church, at the hour the couple picked. Coming up reads it.
  const hallShare = (y) => Math.max(0.08, Math.min(1, (y - 1965) / 50));
  ST.wedPlan = (p, q, day) => {
    const f = hallShare(ST.year(day)), again = p.ex.length > 0 || q.ex.length > 0;
    // (S5-D: a wedding on a Monday to Thursday is at the town hall; one on a Sunday at the church is in the afternoon,
    // after the service. The roll is the same either way.)
    const dow = ST.ymd(day).dow, hall = (again || (p.t[TR.faith] <= 45 && q.t[TR.faith] <= 45)) && ch(f) || (dow >= 1 && dow <= 4) || ST.ffAcross(p, q) ? 1 : 0; // (across a family feud: the town hall, S7-C)
    return [hall, hall ? 11 : [11, 13, 14, 16][Math.floor(ST.hash(Math.min(p.id, q.id), Math.max(p.id, q.id), day) * 4)] + (dow === 0 ? 3 : 0)];
  };
  ST.wedding = (t) => {
    const T = ST.T, C = ST.C, p = P(t.a), q = P(t.b);
    if (!here(p) || !here(q) || p.dt !== q.id) return;
    // Never a half brother and sister (the engagement ends first, ST.TODO.heldeng), and under 18 only with a baby coming (S8-A).
    if (ST.halfBlood(p, q) || (Math.min(age(p), age(q)) < 18 && !(t.shot && ST.X.babyBetween(p, q) && Math.max(age(p), age(q)) < 20))) { p.eng = q.eng = 0; return; }
    p.dt = q.dt = -1; p.eng = q.eng = 0; p.sp = q.id; q.sp = p.id; p.ms = q.ms = C.day; p.wid = q.wid = null;
    const wife = p.sex === 'f' ? p : q.sex === 'f' ? q : null, hus = wife === p ? q : p;
    // ln0 keeps the name she had before, so old news can use the name people had at the time (0: nobody's changed; same:
    // she already had his family name, from an earlier marriage).
    // (nc: she kept her name because the town already had someone by the name she would take; tests/real.js leaves
    // those weddings out when it holds brides' names to the years.)
    let ln0 = 0, nc = 0;
    if (wife && wife !== hus && hus.sex === 'm' && (T.names[wife.fn + ' ' + hus.ln] || wife.fn === hus.ln)) { if (wife.ln !== hus.ln) nc = 1; } // (nor Nolan Nolan: night issue #35)
    else if (wife && wife !== hus && hus.sex === 'm' && ch(ST.WY(C.y).name)) { ln0 = [wife.id, wife.ln]; ST.nameDrop(wife); wife.ln = hus.ln; ST.nameAdd(wife); }
    // The town hall or the church, at the hour planned at the engagement (a wedding planned before S0 keeps the old rule).
    const hallW = t.hall != null ? !!t.hall : (p.t[TR.faith] <= 45 && q.t[TR.faith] <= 45) || p.ex.length > 0 || q.ex.length > 0;
    const church = hallW ? T.L.find((l) => l.k === 'hall') : ST.wedChurch(p, q), cgW = wife ? ST.cgOf(wife) : -1; // (the bride's church, S9-A, R58)
    const e = ev('wedding', [p.id, q.id], { m: 3, c: [t.ev], p: church ? church.i : -1, h: t.hr != null ? t.hr : hallW ? 11 : [11, 13, 14, 16][Math.floor(ST.hash(p.id, q.id, C.day) * 4)], f: 3, x: wife && wife.ln === hus.ln && !ln0 ? { ln0: 0, same: 1 } : nc ? { ln0: 0, nc: 1 } : { ln0: ln0 } });
    { const nf = ST.ffFathers(p, q); if (nf) T.ei[e].x.nf = nf; } // (across a family feud, neither father came: S7-C, R35)
    ST.X.onWedding(p, q, e);
    if (wife && wife !== hus) keepHouse(wife, 0.8);
    T.yr.mar++;
    ST.bump(p, q, 15, 15);
    // Where to live: a place of their own if there is one, else with family, else they go.
    const ha = HH(p), hb = HH(q), solo = (h, x) => h && ST.adults(h).length === 1 && ST.adults(h)[0] === x;
    if (Math.min(age(p), age(q)) < 18 && ST.wedYoungHome(p, q, e)) { /* with her family or his, S8-A */ }
    else if (solo(ha, p)) ST.moveIn(q, ha, e);
    else if (solo(hb, q)) ST.moveIn(p, hb, e);
    else {
      const home = ST.vacantHome(p, (ha ? Math.max(0, ha.sav) : 0) + (hb ? Math.max(0, hb.sav) : 0));
      if (home) { const kids = [p, q].map((x) => comesAlong(x, x === p ? q : p)); const h = ST.mkHH([p, q], home); ST.mvSet('h', h, 1500 + ri(3000), 'start'); kids.forEach((ks) => ks.forEach((c) => ST.joinHH(c, h))); }
      else if (ch(0.6)) { ST.moveIn(q, ha, e); ha.ten += 12; }
      else {
        // Their children under 18 living with either of them go too (S1-B: a child was left alone in an empty house).
        const kids = [HH(p), HH(q)].filter((h, n, a) => h && a.indexOf(h) === n).reduce((o, h) => o.concat(h.m.map(P).filter((c) => age(c) < 18 && (c.pa.indexOf(p.id) >= 0 || c.pa.indexOf(q.id) >= 0))), []);
        const le = ST.leave1(p, 'nowhere to live', [e], 2); ST.leave1(q, 'nowhere to live', [e], 1); q.aw = p.aw;
        kids.forEach((c) => { const h = HH(c); c.aw = ST.C.day; c.awWhy = 'nowhere to live'; c.awEv = le; if (c.dt >= 0) { P(c.dt).dt = -1; c.dt = -1; } if (h) { h.m = h.m.filter((x) => x !== c.id); ST.hhSince(h); if (!h.m.length) ST.dissolve(h, 'movedaway'); } c.hh = -1; });
        if (kids.length) { ST.movedMore(le, kids.length); ST.relive(); }
      }
    }
    { const h = HH(p); if (h && cgW >= 0 && HH(q) === h && ST.adults(h).length === 2) h.cg = cgW; } // (the two of them go where she went)
    ST.wedGift(p, q, e); // the parents' gift to a couple staying in town (S3-A, R36)
  };
  // Who under 18 goes with x: their own children in the house, and any others there (taken in, S8-A) when no other
  // grown-up stays behind.
  const comesAlong = (x, y) => { const h = HH(x), alone = !!h && !ST.adults(h).some((a) => a !== x && a !== y); return h ? h.m.map(P).filter((c) => c !== x && c !== y && here(c) && age(c) < 18 && (alone || x.kids.indexOf(c.id) >= 0)) : []; };
  // Moving in with a husband or wife: the children come along, and so do the savings (joinHH carries them when the
  // old household empties). A house of their own that now stands empty is sold.
  ST.moveIn = (x, h, cause) => {
    const T = ST.T, old = HH(x), kids = comesAlong(x, null), pl = old && old.pl >= 0 ? T.L[old.pl] : null, owned = old && old.own && pl && pl.k === 'home';
    ST.joinHH(x, h); kids.forEach((c) => ST.joinHH(c, h));
    if (owned && old.gone && pl.own < 0) {
      // What the house fetches, less what was still owed on it, goes into the new family's savings.
      const v = ST.X.value(pl), net = Math.round(v * 0.5); ST.mv('in', null, 'h', h, net, 'housesale');
      ev('sold', [x.id], { m: 2, c: [cause], p: pl.i, x: { amt: Math.round(v / 1000) * 1000, net: net, k: 'wed' } });
      ST.kdel(pl, 'sale'); ST.kset(pl, 'sold').sold = ST.C.day; // sold, money paid: no sign in the yard, nobody living there yet
    }
  };
  // Old parents move in with a son or daughter. What they have comes with them: the money, the family things
  // (still theirs, for the will to settle), and the house, which the younger family moves into if they only rent, or else sells.
  ST.moveInWith = (h, kh, who, host, causes) => {
    const T = ST.T, pl = h.pl >= 0 ? T.L[h.pl] : null, owned = h.own && pl && pl.k === 'home', x = { from: pl ? pl.i : -1 };
    h.m.slice().map(P).forEach((m) => ST.joinHH(m, kh));
    // The home place: one of the children takes it, it is sold, or it stands empty while they argue over it.
    if (owned && pl.own < 0 && !pl.hh.length) ST.X.homePlace(h, kh, who, host, pl, x, causes);
    const e = ev('movedin', [who.id, host.id], { m: 2, c: causes, p: kh.pl, x: x });
    if (x.ev > 0 && T.ei[x.ev]) { const he = T.ei[x.ev]; he.c = (he.c || []).concat([e]); delete x.ev; }
    return e;
  };
  // o (S8-A, sim10.js ST.deliver): tf the father by blood when it is someone else, um not married (the baby has her name),
  // plain no naming after anyone (a baby who is going to another family).
  ST.birth = (mo, fa, o) => {
    const T = ST.T, C = ST.C, ln = fa && !(o && o.um) ? fa.ln : mo.ln, sex = ch(0.51) ? 'm' : 'f';
    let fn = null, after = -1;
    const sibNames = mo.kids.concat(fa ? fa.kids : []).map(P).filter((k) => k && !k.d).map((k) => k.fn);
    let little = false;
    if (o && o.plain) { /* named by the family it goes to */ }
    else if (ch(0.18)) { const g = ST.grands({ pa: [mo.id, fa ? fa.id : -1] }).map(P).filter((x) => x && x.sex === sex && x.d && sibNames.indexOf(x.fn) < 0 && ST.freeName(x.fn, ln)); if (g.length) { fn = g[0].fn; after = g[0].id; } }
    // Named for a living father ("Glenn Jr."), or for a mother or grandmother still around, so the family calls her
    // "Little Rose". Never a name a living brother or sister already has.
    else if (sex === 'm' && fa && !(o && o.um) && !fa.d && sibNames.indexOf(fa.fn) < 0 && ch(ST.TUNE.junior.v[C.y < 1975 ? 0 : C.y < 2000 ? 1 : 2])) { fn = fa.fn; after = fa.id; }
    else if (sex === 'f' && ch(0.05)) { const g = [mo].concat(ST.grands({ pa: [mo.id, fa ? fa.id : -1] }).map(P)).filter((x) => x && x.sex === 'f' && !x.d && sibNames.indexOf(x.fn) < 0 && ST.freeName(x.fn, ln)); if (g.length) { fn = g[0].fn; after = g[0].id; little = true; } }
    const kid = ST.mkPerson({ sex: sex, ln: ln, b: C.day, pa: [mo.id, fa ? fa.id : -1], nat: 1, fn: fn || babyName(mo, fa, sex, o && o.um), tf: o ? o.tf : -1 });
    if (after >= 0) kid.after = after;
    if (little) kid.nk = 'Little ' + fn;
    mo.kids.push(kid.id); if (fa) fa.kids.push(kid.id);
    ST.joinHH(kid, HH(mo));
    const e = ev('birth', [kid.id, mo.id].concat(fa ? [fa.id] : []), { m: 2, c: [o && o.um ? -1 : wedOf(mo, fa)], x: after >= 0 ? { after: after } : null, f: 3, h: ri(24) });
    kid.bEv = e; if (ST.WY(C.y).hosp > 0 && (ST.WY(C.y).hosp >= 1 || rnd() < ST.WY(C.y).hosp)) kid.bp = 1; // born at the hospital in Milford (S10-B, R74)
    T.yr.b++; ST.relive();
    { const hk = ST.HK.born; for (let i = 0; i < hk.length; i++) hk[i](kid, e); }
    keepHouse(mo, 0.6);
    mo.n[0] = Math.max(10, mo.n[0] - 25); mo.n[3] = Math.min(100, mo.n[3] + 20); if (fa) fa.n[3] = Math.min(100, fa.n[3] + 15);
    return kid;
  };
  function marriage(p, a) {
    const T = ST.T, C = ST.C, s = P(p.sp); if (!here(s)) return;
    const h = HH(p), aff = ST.aff(p, s);
    if (p.id < s.id) {
      // The marriage itself: money trouble, drink and crowding wear on it; kindness holds it up.
      let d = (p.t[TR.kind] + s.t[TR.kind] - 84) / 30 + (rnd() - 0.5) * 3 - (h ? h.ten / 55 : 0) - (p.drink + s.drink) * 0.6 + (48 - (aff + ST.aff(s, p)) / 2) / 45 + Math.min(0, p.md + s.md) / 140 - (h && h.unf ? ST.choreDrag(h, p, s) : 0); // a bad mood wears on it (S2-A, R10), and one of them doing everything in the house (S21-A, D87)
      ST.bump(p, s, d, d > 0 ? 0.5 : -0.5);
      const mo = p.sex === 'f' ? p : s.sex === 'f' ? s : null, fa = mo === p ? s : p;
      if (mo && fa.sex === 'm' && age(mo) < 44.2 && age(mo) >= 18) {
        const nk = mo.kids.length, base = Math.max(mo.afr >= 0 && P(mo.afr).sex === 'm' ? 0.42 : 0, [0.34, 0.3, 0.15, 0.06, 0.02][Math.min(4, nk)]) * (C.y < 1985 ? 1.3 : 1) * (h && h.sav < -2000 ? 0.6 : 1) * (age(mo) >= 40 ? 0.25 : age(mo) > 37 ? 0.4 : 1) * ST.fz(mo) / 70; // (a late baby after 40, what her body allows, and a lover: S8-A, R40, R23)
        const last = nk ? P(mo.kids[nk - 1]) : null;
        if (!mo.preg && (!last || C.day - last.b > 400) && ch(base * ST.toneX('birth') * (mo.afr >= 0 ? 2.5 : 1) * ST.TUNE.conceive.v * ST.WY(C.y).birthx / 52 * ST.cal('con', C.m) * (last ? ST.tuneAt('space', (C.day - last.b) / 365.25) : C.day - (mo.ms || 0) < 548 ? ST.tuneAt('firstGap', C.y) : C.y < 1974 && C.day - (mo.ms || 0) > 1826 ? 0.4 : 1))) ST.X.conceive(mo, fa); // (the first child of a new marriage, and the next ones close behind, S8-D)
      }
      const both = ST.aff(p, s) + ST.aff(s, p);
      const cold = ST.X.cold(p, s, h, both); // the day the marriage went cold is written down (sim4.js)
      const gray = a >= 62 ? 0.4 : 1; // (few part after sixty, S10-D)
      if (both < -24 && ch(ST.TUNE.div.v * ST.WY(C.y).divx * gray) && !p.cf && !s.cf) { const cz = [cold, why(p, 'drinking'), why(s, 'drinking'), h ? why(h, 'broke') : -1, ST.shiftWhy ? ST.shiftWhy(p, s) : -1, h && h.unf ? ST.choreWhy(h, p, s) : -1]; if (ch(Math.min(0.95, 0.55 * ST.WY(C.y).shame.divorce))) separate(p, s, cz); else divorce(p, s, cz, 'apart'); return; }
      // A marriage gone cool, not yet bitter, ends more often in the years when that was done (S1.2-C, D.ERA divx).
      if (both >= -24 && cold >= 0 && !p.cf && !s.cf && ch(ST.TUNE.divcool.v * ST.WY(C.y).divx * gray)) { const cz = [cold, why(p, 'drinking'), why(s, 'drinking'), h ? why(h, 'broke') : -1, ST.shiftWhy ? ST.shiftWhy(p, s) : -1, h && h.unf ? ST.choreWhy(h, p, s) : -1]; if (ch(Math.min(0.95, 0.55 * ST.WY(C.y).shame.divorce))) separate(p, s, cz); else divorce(p, s, cz, 'apart'); return; }
    }
    // An affair needs a cold marriage, someone warm nearby, and a loose conscience.
    if (p.afr == null || p.afr < 0) {
      if (aff < 26 && a < 60 && ch(ST.TUNE.affair.v * (120 - p.t[TR.honest]) / 60)) {
        const ks = Object.keys(p.r); let best = null, bv = 40;
        for (let i = 0; i < ks.length; i++) { const q = P(+ks[i]), v = p.r[ks[i]][0]; if (v > bv && here(q) && age(q) >= 20 && Math.abs(age(q) - a) < 15 && q.hh !== p.hh && !ST.kin(p, q) && !ST.step(p, q) && !ST.bloodBar(p, q) && (p.or === 'b' || (p.or === 'o') === (q.sex !== p.sex)) && ST.aff(q, p) > 30 && (q.afr == null || q.afr < 0)) { best = q; bv = v; } }
        if (best) {
          ST.startAffair(p, best, [h ? why(h, 'broke') : -1, why(p, 'drinking')]);
          // (S6-B, I14: who finds out is someone nosy on the lover's street who sees the truck: the month hook in sim9.js.)
        }
      }
    } else if (ch(0.02)) {
      const o = P(p.afr); if (o) o.afr = -1; p.afr = -1;
    }
  }
  function confront(p) {
    const T = ST.T, cf = p.cf; p.cf = null;
    const r = T.R[cf[0]], s = p.sp >= 0 ? P(p.sp) : null; if (!r || !s || !here(s)) return;
    const v = r.v[cf[2]], truth = r.ab.indexOf(s.id) >= 0, teller = cf[1] >= 0 ? P(cf[1]) : null;
    const e = ev('confront', [p.id, s.id], { m: 2, c: [r.ev], p: HH(p) ? HH(p).pl : -1, x: { true: truth ? 1 : 0, by: teller ? teller.id : -1 }, f: -3 });
    if (!truth) {
      // The story was wrong. The marriage takes a knock and the teller pays for it.
      ST.bump(p, s, -6, -10); v.dead = 1;
      if (teller) { ST.bump(p, teller, -25, -30); ST.bump(s, teller, -40, -40); s.why['grudge' + teller.id] = e; }
      return;
    }
    // (S6-A, R21) Caught out in a lie told before: trust falls twice as far, and staying is half as likely. A first
    // confrontation may be met with a lie, and believed.
    const lo = ST.lieOut(p, s, r, e);
    if (lo < 0 && !(p.why.denied != null && T.ei[p.why.denied] && T.ei[p.why.denied].x.r === r.i) && ST.denyIt(p, s, r, e, teller) >= 0) return;
    ST.goPub(r); ST.X.shift(p, TR.nerve, 5, e);
    const other = P(r.ab[0] === s.id ? r.ab[1] : r.ab[0]);
    if (other) { ST.bump(p, other, -70, -60); p.why['grudge' + other.id] = e; if (here(other) && ch(0.5)) { const r2 = ST.rel(p, other); if (!r2[4]) { const f = ev('feud', [p.id, other.id], { m: 3, c: [e], f: -2 }); r2[4] = f; ST.rel(other, p)[4] = f; ST.fdDirty(p); ST.fdDirty(other); } } }
    ST.bump1(p, s, -45, -70); s.afr = -1; if (other) other.afr = -1;
    const stay = ((p.t[TR.faith] + p.t[TR.kind]) / 200 * ST.TUNE.affstay.v + (p.kids.some((k) => age(P(k)) < 16) ? 0.2 : 0) + (ST.aff(p, s) > 10 ? 0.15 : 0)) * (lo >= 0 ? 0.5 : 1);
    // In the years when a divorce was a disgrace (WY.shame.divorce, 2 in the 1960s, 0.6 today) more stayed after it all came out.
    if (ch(Math.min(1, (1 - stay) / ST.WY(ST.C.y).shame.divorce))) { divorce(p, s, [lo >= 0 ? lo : e], 'affair'); if (other) ST.never(p, other, 'stole', e); }
    else { ev('stayed', [p.id, s.id], { m: 2, c: [e] }); HH(p).ten += 25; }
    if (other && other.sp >= 0 && here(P(other.sp)) && !P(other.sp).cf && ch(0.7)) P(other.sp).cf = [r.i, p.id, 0];
  }
  ST.divorceX = (p, s, causes, kind) => divorce(p, s, causes, kind);
  // An affair begins (from a cold marriage above, or from a class reunion, S8-B, R38): a secret and its story.
  ST.startAffair = (p, q, causes) => {
    p.afr = q.id; q.afr = p.id; p.afs = q.afs = ST.C.day;
    const e = ev('affair', [p.id, q.id], { m: 2, x: { s: 1 }, c: causes });
    const r = ST.rumor('affair', [p.id, q.id], e, [p.id, q.id]); p.sec = q.sec = r.i; return e;
  };
  function divorce(p, s, causes, kind) {
    const T = ST.T, C = ST.C, h = HH(p);
    { const hh = h && h.hard != null ? h.hard : HH(s) && HH(s).hard != null ? HH(s).hard : null, he = hh != null ? T.ei[hh] : null; if (he && he.w.indexOf(p.id) >= 0 && he.w.indexOf(s.id) >= 0) causes = [hh].concat(causes.filter((c) => c !== hh)); } // (out of a hard house: the divorce says so, S8-C)
    // Two who grieve the same child very differently drift apart (S2-B, R11): the divorce names the death.
    const gg = ST.griefGap(p, s); if (gg > 0) causes = causes.concat([gg]);
    const e = ev('divorce', [p.id, s.id], { m: 3, c: causes, x: Object.assign({ yrs: Math.round((C.day - (p.ms || C.day)) / 365), k: kind, rc: ST.divorceCost(p, s, kind) }, gg > 0 ? { why: 'grief' } : kind !== 'affair' && kind !== 'jail' && ST.choreParted(causes) ? { why: 'chores' } : null), f: -3 });
    T.yr.div++; ST.divorceTalk(p, s, kind, T.ei[e].x.rc); // what it costs them in the town's eyes, by the year (S10-B, R75)
    p.sp = -1; s.sp = -1; p.sep = 0; s.sep = 0; p.ex.push(s.id); s.ex.push(p.id); ST.bump(p, s, -20, -20);
    p.why.divorce = e; s.why.divorce = e;
    let ln0 = 0;
    if (s.ln !== s.bn && s.sex === 'f' && !T.names[s.fn + ' ' + s.bn] && ch(0.4)) { ln0 = [s.id, s.ln]; ST.nameDrop(s); s.ln = s.bn; ST.nameAdd(s); } else if (p.ln !== p.bn && p.sex === 'f' && !T.names[p.fn + ' ' + p.bn] && ch(0.4)) { ln0 = [p.id, p.ln]; ST.nameDrop(p); p.ln = p.bn; ST.nameAdd(p); }
    T.ei[e].x.ln0 = ln0;
    // One of them moves out: the one at fault, else the husband.
    const out = kind === 'affair' ? s : (p.sex === 'm' ? p : s), keep = out === p ? s : p;
    const moved = h && out.hh === keep.hh ? split(h, out, keep, e, 'after the divorce') : 0;
    // Their children together: who they live with now (when the two already live apart, the children stay where they are).
    const ours = keep.kids.map(P).filter((c) => here(c) && age(c) < 18 && c.pa.indexOf(out.id) >= 0 && HH(c));
    if (ours.length) {
      const by = HH(out) && ours.every((c) => c.hh === out.hh) ? out : HH(keep) && ours.every((c) => c.hh === keep.hh) ? keep : null;
      if (by) ev('custody', ours.map((c) => c.id).concat([by.id, by === out ? keep.id : out.id]), { m: 2, c: [e], p: HH(by).pl, x: { n: ours.length, mv: moved ? 1 : 0, wk: here(by === out ? keep : out) ? 1 : 0 } });
    }
    [p, s].forEach((x) => x.kids.forEach((k) => { const c = P(k); if (c && here(c)) { ST.mem(c, e, -2); c.t[TR.nerve] = clamp(c.t[TR.nerve] + 4, 2, 98); } }));
  }
  // Who is fit to raise the children: their mother, as a rule, unless the drink, a jail cell or the affair says otherwise.
  const fitness = (x, keep) => (x.sex === 'f' ? 18 : 0) + x.t[TR.kind] / 5 - x.drink * 14 - (x.afr != null && x.afr >= 0 ? 8 : 0) - (x.jail ? 99 : 0) + (x === keep ? 4 : 0) + rnd() * 14;
  // One of a married pair moves out of the house: to an empty house, else to their parents, else out of town. Their own
  // children from before, who are no relation to the one staying, go with them. So do the children the two had together,
  // if the one moving out is the fitter parent and has a house here to take them to.
  function split(h, out, keep, e, whyText) {
    const mine = out.kids.map(P).filter((c) => here(c) && c.hh === h.i && age(c) < 18 && c.pa.indexOf(keep.id) < 0);
    const ours = out.kids.map(P).filter((c) => here(c) && c.hh === h.i && age(c) < 18 && c.pa.indexOf(keep.id) >= 0);
    const home = ST.vacantHome(out, h.sav * 0.35), par = out.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && x.hh !== h.i && HH(x))[0];
    const take = ours.length && (home || par) && whyText === 'after the divorce' && fitness(out, keep) > fitness(keep, keep) ? ours : [];
    // With no children along, some start out at the motel (S22-C, D78, sim16.js): a room by the week until there is a house.
    const inn = mine.length || take.length ? null : ST.roomFor(ST.T, out, !!(home || par));
    if (inn) { const nh = ST.mkHH([out], inn); ST.mv('h', h, 'h', nh, Math.round(h.sav * 0.35), 'split'); ST.mvSet('h', h, Math.round(h.sav), 'round'); ST.roomIn(nh, inn, whyText === 'separated' ? 'apart' : 'divorce', e); }
    else if (home) { const nh = ST.mkHH([out].concat(mine, take), home); ST.mv('h', h, 'h', nh, Math.round(h.sav * 0.35), 'split'); ST.mvSet('h', h, Math.round(h.sav), 'round'); }
    else if (par) { const ph = HH(par); ST.joinHH(out, ph); mine.concat(take).forEach((c) => ST.joinHH(c, ph)); ph.ten += 8; }
    else { const le = ST.leave1(out, whyText, [e], 2); mine.forEach((c) => { c.aw = ST.C.day; c.awWhy = whyText; c.awEv = le; h.m = h.m.filter((x) => x !== c.id); c.hh = -1; if (c.dt >= 0) { P(c.dt).dt = -1; c.dt = -1; } }); ST.movedMore(le, mine.length); ST.relive(); }
    h.ten = Math.max(5, h.ten - 20);
    ST.anSplit(h, out, keep, e, whyText === 'separated' ? 'apart' : 'divorce'); // (who gets the dog: S18-A, D54, sim15.js)
    return take.length;
  }
  // A cold marriage often comes apart in two steps: one of them moves out first. Months later it ends in a divorce
  // (by letter, if the one who left is out of town by then), or they try again.
  function separate(p, s, causes) {
    const T = ST.T, C = ST.C, h = HH(p);
    const out = p.sex === 'm' ? p : s, keep = out === p ? s : p;
    if (h && out.hh === keep.hh && age(out) >= 70 && !ST.vacantHome(out, h.sav * 0.35)) return; // (S11-C: at that age, with no house to go to here, they stay under one roof)
    const e = ev('separated', [p.id, s.id], { m: 2, c: causes, f: -2 });
    p.sep = s.sep = C.day; p.why.sep = s.why.sep = e;
    if (h && out.hh === keep.hh) split(h, out, keep, e, 'separated');
    [p, s].forEach((x) => x.kids.forEach((k) => { const c = P(k); if (c && here(c) && age(c) < 18) ST.mem(c, e, -2); }));
  }
  // Back under one roof: back is the one who moves (S8-C: also 'wentback', sim10.js).
  ST.tryAgain = (p, s, back, e) => {
    const C = ST.C, to = back === p ? s : p;
    p.sep = s.sep = 0; delete p.why.sep; delete s.why.sep; ST.bump(p, s, 20, 15);
    if (!here(back)) { if (!ST.comeBack(back, 'to try again', [e])) { p.sep = s.sep = C.day; } }
    else if (HH(to) && back.hh !== to.hh) { const kids = back.kids.map(P).filter((c) => here(c) && c.hh === back.hh && age(c) < 18); ST.moveIn(back, HH(to), e); kids.forEach((c) => { if (c.hh !== to.hh) ST.joinHH(c, HH(to)); }); HH(to).ten = Math.max(5, HH(to).ten - 10); }
  };
  // A week of living apart, seen from the one still in town (both, if both are).
  function apart(p, a) {
    const T = ST.T, C = ST.C, s = P(p.sp); if (!s || s.d) { p.sep = 0; return; }
    if (here(s) && p.id > s.id) return;
    const mo = (C.day - p.sep) / 30, sepE = why(p, 'sep');
    // Time apart cools tempers, more in kind people; out of sight is out of mind.
    if (here(s)) ST.bump(p, s, (p.t[TR.kind] + s.t[TR.kind] - 90) / 40 + 0.6 + (rnd() - 0.5) * 3, 0);
    else if (ch(0.3)) ST.bump(p, s, -1, 0);
    if (mo < 2) return;
    const both = ST.aff(p, s) + ST.aff(s, p), kids = p.kids.some((k) => s.kids.indexOf(k) >= 0 && here(P(k)) && age(P(k)) < 16);
    // One of them in jail or with no way home: there is no trying again yet. In the years when a divorce was a disgrace
  // (WY.shame.divorce) more couples tried again, and more separated first instead of divorcing outright.
    // Someone who took the children and went in the night (S8-C, R42) goes back within weeks or not at all, unless the
    // drinking stopped; the divorce comes sooner and names that night.
    const lw = sepE >= 0 && T.ei[sepE] && T.ei[sepE].k === 'leftwith' ? P(T.ei[sepE].x.by) : null;
    const stuck = (lw && lw.drink >= 2) || (!here(s) && (s.jail || s.d || !s.aw || !HH(p)));
    if (!stuck && both > -20 && ch((0.008 + (kids ? 0.006 : 0) + Math.max(0, both) / 3000) * (p.t[TR.faith] + s.t[TR.faith] > 120 ? 1.5 : 1) * ST.WY(C.y).shame.divorce)) {
      // Trying again.
      const m0 = p.sex === 'm' ? p : s, back = !here(s) ? s : HH(m0) ? m0 : m0 === p ? s : p;
      ST.tryAgain(p, s, back, ev('reunited', [p.id, s.id], { m: 2, c: [sepE], x: { back: back.id }, f: 2 }));
      return;
    }
    if ((mo > 6 && ch(ST.TUNE.divsep.v * ST.WY(ST.C.y).divx * (lw ? 2 : 1))) || mo > 30 * Math.max(1, ST.WY(ST.C.y).shame.divorce)) divorce(p, s, [sepE], here(s) ? 'apart' : 'letter');
  }

  // ---------- work ----------
  // Laid off or fired from this place within the year: it won't hire them back yet.
  ST.cutFrom = (p, pl) => !!(p.last && p.last.cut && p.last.pl === pl.i && ST.C.day - p.last.cut < 365);
  ST.lose = (p, kind, causes, m) => {
    // kind: laidoff, fired, closed
    const pl = p.job ? p.job.pl : -1, yrs = p.job ? Math.round((ST.C.day - p.job.since) / 365) : 0;
    ST.unhire(p); p.st = 'jobless'; p.jl = ST.C.day;
    if (p.last && kind !== 'closed') p.last.cut = ST.C.day; // the same place won't take them back for a year
    const e = ev(kind === 'fired' ? 'fired' : 'laidoff', [p.id], { m: m || 2, c: causes, p: pl, x: { yrs: yrs, k: kind }, f: -2 });
    p.why.jobless = e; p.n[3] = Math.max(5, p.n[3] - 25);
    if (kind !== 'closed') ST.unLaid(p, e); // (some don't say it at home: S17-C, D30)
    return e;
  };
  function work(p, a) {
    const T = ST.T, C = ST.C, h = HH(p);
    if (p.job) {
      // A wife the years have not made room for at work gives it up now and then, if the family can do without the pay.
      if (p.sex === 'f' && p.sp >= 0 && a < 55 && p.job.role !== 'owner' && h && h.sav > 0 && !wantsWork(p, C.y) && ch(0.012)) { ST.unhire(p); p.st = 'home'; return; }
      const pl = T.L[p.job.pl], yrs = (C.day - p.job.since) / 365;
      const ra = ST.tuneAt('retAge', C.y); // (the years' own age for stopping work, S8-D)
      if (a >= ra - 1.5 && ch((a - ra + 3) * ST.TUNE.retire.v) && (p.job.role !== 'pastor' || a > 71) && !(p.job.role === 'owner' && keepsOn(pl, p, a))) {
        const owner = p.job.role === 'owner';
        const e = ev('retired', [p.id], { m: owner || yrs > 25 ? 3 : 2, p: pl.i, x: { yrs: Math.round(yrs), role: p.job.role }, f: 1 });
        ST.lastShift(p, e); // the last shift after 20 years, Help wanted for a skill nobody else has (S4-C, sim8.js)
        ST.unhire(p); ST.retire(p); if (owner) ST.succeed(pl, p, e); return;
      }
      if (p.job.role !== 'owner' && pl.own >= 0) {
        const boss = P(pl.own);
        if (boss && (ST.aff(boss, p) < -50 || p.drink >= 3 || p.pill >= 3) && ch(ST.TUNE.fired.v)) { const e = ST.lose(p, 'fired', [why(p, 'drinking'), why(p, 'pills'), why(boss, 'grudge' + p.id)]); ST.bump(p, boss, -25, -20); p.why['grudge' + boss.id] = e; return; }
      }
      // Striking out on their own.
      if (p.job.role !== 'owner' && a >= 24 && a < 56 && p.t[TR.amb] > 62 && p.plan === null && h && h.sav > (atHome(p, h) ? 24000 : 7000) && ch(ST.SHOPPLAN * ST.toneX('open') * shopPull(ST.T))) ST.planShop(p, h); // (S23-A, D13: it takes a plan now, sim18.js, not one roll)
    } else if (p.st === 'jobless') {
      if (!p.jl) p.jl = C.day;
      const months = (C.day - p.jl) / 30;
      // A wife out of work stays home instead, if the family can manage and the years have not made room for her to work.
      if (p.sex === 'f' && p.sp >= 0 && a >= 22 && a < 55 && months > 1 && h && h.sav > 0 && !wantsWork(p, C.y) && ch(0.02)) { p.st = 'home'; p.jl = 0; delete p.why.jobless; return; }
      if (months > 2 && a < 60 && (!h || h.truck !== null) && ch(0.035 * T.econ.x * T.econ.x)) {
        p.st = 'commute'; p.com = { town: T.N && T.N.plant && ch(0.55) ? T.N.name : pick(D.RIVALS.slice(1, 4)), what: pick(D.COMMUTE.filter((x) => C.y >= x[1]))[0], since: C.day };
        // (S4-B: a short spell out of work is written down too, as a small event, so a carpool can cite it while it is there:
        // in play, and in the past's last ten years.)
        if (months > 5 || followed(p) || !ST.coarse || C.day >= T.start - 3652) { const o = { m: months > 5 ? 2 : 1, c: [why(p, 'jobless')], h: 7, x: { town: p.com.town, what: p.com.what, mo: Math.round(months) } }, ce = ev('commute', [p.id], months > 5 || !followed(p) ? o : ST.fo(o, p.id)); p.why.commute = ce; }
        delete p.why.jobless; return;
      }
      { const ra = ST.tuneAt('retAge', C.y); if (a >= ra) { ST.retire(p, ra); return; } }
      if (a < 56 && p.t[TR.amb] > 55 && p.plan === null && h && h.sav > (atHome(p, h) ? 24000 : 7000) && (a >= 21 || !atHome(p, h)) && ch(ST.SHOPPLAN * ST.toneX('open') * shopPull(ST.T))) ST.planShop(p, h);
      // Long out of work with nothing coming: the family starts looking elsewhere.
      if (months > 7 && h && ch(ST.TUNE.leave.v * ST.WY(C.y).leavex * (months / 8)) && ST.adults(h).every((x) => !x.job && x.st !== 'commute') && T.council.seats.indexOf(p.id) < 0) {
        if (a < 30 && ST.adults(h).length > 1 && h.m[0] !== p.id && p.sp < 0) ST.leave1(p, 'to find work', [why(p, 'jobless')], 2);
        else if (ST.adults(h).every((x) => age(x) < 62)) ST.leaveHH(h, 'to find work', [why(p, 'jobless'), why(h, 'broke')]);
      }
    } else if (p.st === 'commute') {
      if (a >= ST.tuneAt('retAge', C.y) && ch(0.02)) { ST.retire(p); return; }
      if (p.sex === 'f' && p.sp >= 0 && a < 55 && h && h.sav > 0 && !wantsWork(p, C.y) && ch(0.012)) { p.st = 'home'; p.com = null; return; }
      if (T.econ.rec && ch(0.006)) { p.st = 'jobless'; p.jl = C.day; p.why.jobless = ev('laidoff', [p.id], { m: 2, c: [T.econ.rec], x: { yrs: Math.round((C.day - p.com.since) / 365), k: 'commute', town: p.com.town, what: p.com.what }, f: -2 }); }
    } else if (p.st === 'home' && a < 55) {
      // More wives go out to work as the years go by (I37): about a third in the sixties, two in three by the nineties.
      // Each wife has her own leaning (fixed by the town's seed and who she is); once the years make room for women like
      // her, she goes looking for work. A family in debt sends her out whatever the year.
      if (h && ch(wantsWork(p, C.y) ? 0.01 : h.sav < 0 ? 0.005 : 0)) { p.st = 'jobless'; p.jl = C.day; }
    }
  }
  // A new wife, or a mother with a new baby, may give up work to keep house, if the years have not made room for a woman
  // like her to work. Never the owner of a business.
  const keepHouse = (p, odds) => {
    const a = age(p); if (a < 18 || a >= 55 || p.sp < 0 || wantsWork(p, ST.C.y)) return;
    if (p.st === 'jobless') { if (ch(odds)) { p.st = 'home'; p.jl = 0; delete p.why.jobless; } }
    else if (p.st === 'work' && p.job && p.job.role !== 'owner' && ch(odds)) { ST.unhire(p); p.st = 'home'; }
  };
  // Whether the years have made room for a wife like her to work (WY.women is the share of wives at work that year).
  const wantsWork = ST.wantsWork = (p, y) => ST.hash(p.id, ST.T.seed, 37) < ST.WY(y).women;
  // A grown son or daughter still living in the parents' house.
  const atHome = (p, h) => h.m[0] !== p.id && p.pa.some((id) => id >= 0 && P(id).hh === p.hh);
  // Nobody puts more than this into a new place: what is over a full till (24,000, businesses(), sim3.js) only comes
  // straight home again, and the books read as if a shop a month old had paid it (S14 review).
  const START = 22000;
  // Two of a kind closed in ten years with a chain store in town that sells the same (hardCause, sim3.js): for eight years
  // after the second, nobody tries it again (S14 review: four groceries in five years, all beaten by the dollar store).
  const CHAINS = { grocery: 1, hardware: 1, thrift: 1, pharmacy: 1 };
  const beat = ST.beatenBy = (T, k) => { if (!CHAINS[k] || !T.flags.dollarOpen) return false; let n = 0, last = 0; for (let i = 0; i < T.L.length; i++) { const x = T.L[i].dbx; if (x) for (let j = 0; j < x.length; j++) if (x[j][1] === k && ST.C.day - x[j][0] < 3653) { n++; if (x[j][0] > last) last = x[j][0]; } } return n > 1 && ST.C.day - last < 2922; };
  // The closing that made the room: the last shop of this kind to close, if that was within twenty years, else the last
  // closing in this very building. -1 when neither is on record. (An opening comes once or twice a year: a scan is cheap.)
  const shutOf = (T, type, lot) => {
    let here1 = -1; const E = T.E, from = ST.C.day - 7305;
    for (let i = E.length - 1; i >= 0 && E[i].d >= from; i--) { const e = E[i]; if ((e.k !== 'closed' && e.k !== 'landsold') || e.p == null || e.p < 0) continue; if (type !== 'farm' && e.x && e.x.type === type) return e.i; if (here1 < 0 && e.p === lot.i) here1 = e.i; }
    return here1;
  };
  const farmLot = (T, p) => T.L.find((l) => l.k === 'farm' && l.z === 'farm' && l.biz.closed && !l.hh.length && !l.sold && !ST.planHeld(T, p, l.i));
  const mainLot = (T, p) => { const l = T.L.find((x) => x.z === 'main' && x.biz && x.biz.closed && !x.biz.pub && !x.hh.length && !ST.planHeld(T, p, x.i)); if (l) return l; const e = ST.emptyLot('main'); return e && !ST.planHeld(T, p, e.i) ? e : null; };
  // Where a shop of that kind could go today (a plan's look around, S23-A): the empty farm, or an empty storefront on Main nobody lives in.
  // (Not one that somebody else's plan has spoken for.)
  ST.shopSpot = (T, ty, p) => (ty === 'farm' ? farmLot(T, p) : mainLot(T, p)) || null;
  // Still worth opening: nobody has opened one since, and no chain sells the same.
  ST.shopFits = (T, ty, p) => { if (ty === 'farm') return true; if (ST.planHeld(T, p, -1, ty)) return false; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === ty && l.biz && !l.biz.closed) return false; } return !beat(T, ty); };
  // A town needs its grocery, its diner and its bar before it needs a florist: the first of them that is missing, and nobody has a plan for. ''.
  const NEED = ['grocery', 'diner', 'bar', 'hardware', 'garage'];
  ST.shopNeed = (T, p) => { for (let j = 0; j < 5; j++) if (ST.shopFits(T, NEED[j], p)) return NEED[j]; return ''; };
  // What somebody would open: what the town can't do without, their old line of work, or one of the first few there is room for. '' for nothing.
  const shopKind = (T, p) => {
    const have = {}; T.L.forEach((l) => { if (l.biz && !l.biz.closed) have[l.k] = (have[l.k] || 0) + 1; }); D.NEWBIZ.forEach((k) => { if (!have[k] && ST.planHeld(T, p, -1, k)) have[k] = 1; }); // (or spoken for)
    const opts = D.NEWBIZ.filter((k) => !have[k] && !beat(T, k) && !(ST.C.y < D.BIZFROM[k])); if (!opts.length) return '';
    // A town needs its grocery, its diner and its bar before it needs a florist.
    const need = ['grocery', 'diner', 'bar', 'hardware', 'garage'].filter((k) => !have[k] && !beat(T, k));
    let type = need.length ? need[0] : opts[ri(Math.min(opts.length, 5))];
    // (Until S22-C no town ever had a motel: it stood tenth in a list only the first five of were ever picked from. A town on a highway has one.)
    const inn = !need.length && !have.motel && ch(ST.motelFor(T));
    const lastK = p.last && T.L[p.last.pl] ? T.L[p.last.pl].k : '';
    if (D.NEWBIZ.indexOf(lastK) >= 0 && !have[lastK] && !beat(T, lastK) && !(ST.C.y < D.BIZFROM[lastK])) type = lastK; // their old line of work, if it is a Main St one
    else if (inn) type = 'motel'; else if (!need.length && !have.trades && ch(ST.tradesFor(p))) type = 'trades'; else if (!need.length && !have.groomer && ST.C.y >= D.BIZFROM.groomer && ch(ST.groomFor(p))) type = 'groomer'; else if (!need.length && !have.vet && ST.C.y >= D.BIZFROM.vet && ch(ST.vetFor(p))) type = 'vet'; // (S18-A, D59; the vet: S18-B, D50) (trades: somebody good with their hands: S15-B, D82, sim17.js)
    return type;
  };
  // The kind a plan is made for: a farm when one stands empty, half the time.
  // (Four times as many while the town is without a bar, or any of the five it can't do without. Counted once a day.)
  const shopPull = (T) => { const K = ST.K(T); if (K.spull == null || K.spullD !== T.day) { K.spullD = T.day; K.spull = ST.shopNeed(T, null) && ST.shopSpot(T, 'shop', null) ? 4 : 1; } return K.spull; };
  ST.SHOPPLAN = 0.022; // how often, a week, somebody with drive and money put by starts planning a shop (S23-A), times the year's mood for openings
  ST.shopWant = (T, p) => (farmLot(T, p) && ch(0.5) ? 'farm' : shopKind(T, p));
  // What the household can put into it today.
  ST.shopPut = (p, h, farm) => Math.round(Math.min(START, h.sav * (farm ? 0.6 : 0.7) * (atHome(p, h) ? 0.25 : 1)));
  // cause: what brought the family here, for a clan that opens a shop (S10-C). pl: opened through a plan (S23-A, D13, sim18.js), with
  // its kind (pl.ty), the loan the bank has already said yes to (pl.ln) and pl.fin(lot), which writes the plan's last step down: the
  // opening goes back to it. Returns the opening, or -1.
  ST.startBiz = (p, h, cause, pl) => {
    const T = ST.T, kid = atHome(p, h);
    const farm = pl && pl.ty !== 'farm' ? null : farmLot(T, p); if (pl && pl.ty === 'farm' && !farm) return -1;
    if (farm && (pl || ch(0.5))) {
      const fgap = shutOf(T, 'farm', farm), jl = why(p, 'jobless'); if (pl) cause = pl.fin(farm);
      // A parent with money may put up part of it (S3-A, R36: x.stake on the opening).
      const put = ST.shopPut(p, h, 1), sk = kid ? null : ST.stake(p, h, put); ST.mv('h', h, 'out', null, put - (sk ? sk.amt : 0), 'newshop'); ST.openBiz(farm, 'farm', p, put);
      if (kid) { const mem = [p]; if (p.sp >= 0 && P(p.sp).hh === p.hh) mem.push(P(p.sp)); mem.slice().forEach((x) => x.kids.forEach((k) => { const c = P(k); if (c.hh === p.hh && mem.indexOf(c) < 0) mem.push(c); })); const nh = ST.mkHH(mem, farm); nh.own = 1; ST.mvSet('h', nh, 500, 'start'); }
      else { ST.settle(h, farm); h.own = 1; }
      const e = ev('opened', [p.id], { m: 3, p: farm.i, x: sk ? { type: 'farm', was: farm.was[farm.was.length - 1] || '', stake: sk.amt, sb: sk.by } : { type: 'farm', was: farm.was[farm.was.length - 1] || '' }, c: [cause > 0 ? cause : -1, jl, fgap], f: 3 }); p.why.biz = e;
      if (pl && pl.ln > 0) ST.shopLoan(p, farm, pl.ln, e, 0, 1); return e;
    }
    // A shop goes on Main St, in an empty storefront nobody lives in.
    const lot = ST.shopSpot(T, 'shop', p); if (!lot) return -1;
    const type = pl ? pl.ty : shopKind(T, p); if (!type) return -1;
    const lastK = p.last && T.L[p.last.pl] ? T.L[p.last.pl].k : '', jl = why(p, 'jobless'); if (pl) cause = pl.fin(lot);
    const put = ST.shopPut(p, h, 0), sk = kid ? null : ST.stake(p, h, put); ST.mv('h', h, 'out', null, put - (sk ? sk.amt : 0), 'newshop');
    // (What it came of: losing a job; the town's last one of its kind closing; the trade learned in the job before; or the
    // closing that left this storefront empty.)
    const old = lot.n, gap = shutOf(T, type, lot), trade = type === lastK && p.last.since ? ST.evOn(T, p.last.since, TOOK, p.id, p.last.pl) : -1;
    ST.openBiz(lot, type, p, put);
    const e = ev('opened', [p.id], { m: 3, p: lot.i, x: sk ? { type: type, was: old || '', stake: sk.amt, sb: sk.by } : { type: type, was: old || '' }, c: [cause > 0 ? cause : -1, jl, gap, trade], f: 3 });
    ST.kset(lot.biz, 'ev').ev = e; p.why.biz = e; p.n[3] = 90;
    // Short of what a shop needs to start (12,000): the rest from the bank, if the manager says yes (S3-B, R49). A plan has asked already.
    if (pl && pl.ln > 0) ST.shopLoan(p, lot, pl.ln, e, 0, 1); else if (put < 12000 && ST.shopLoan) ST.shopLoan(p, lot, Math.round((12000 - put) / 500) * 500, e);
    return e;
  };
  // Somebody who has had this place already and handed it on. A farm or the mill had gone back and forth between a husband and
  // wife every year: now, while nobody younger wants it, whoever has it keeps going (to eighty), and a place never goes back to
  // somebody who stopped, but to a widow or a widower.
  const hadIt = (pl, x) => !!x.last && x.last.pl === pl.i && x.last.role === 'owner';
  const wouldRun = (pl, k) => here(k) && age(k) >= 21 && age(k) < 60 && !(k.job && k.job.role === 'owner') && (pl.k !== 'farm' || ST.farmWants(k)) && !hadIt(pl, k);
  const keepsOn = (pl, p, a) => {
    if ((pl.k !== 'farm' && pl.k !== 'mill') || a >= 80 || p.sp < 0 || !hadIt(pl, P(p.sp))) return false;
    for (let i = 0; i < p.kids.length; i++) { const k = P(p.kids[i]); if (wouldRun(pl, k) && (!k.job || k.job.pl === pl.i || k.t[TR.amb] > 45)) return false; } return true;
  };
  // Who takes over when an owner dies or retires.
  ST.succeed = (pl, old, cause) => {
    const T = ST.T, staff = pl.biz.staff.map(P);
    // (S19-C, D74: nobody a year or two from stopping work themselves takes over a shop while there is anybody else: shops
    // had gone back and forth between an old couple every year. And when the owner retires with nobody in the family who
    // wants it, the clerk who has been there longest buys it on a handshake: ST.shake, sim16.js.)
    const shop = pl.k !== 'farm' && pl.k !== 'mill', late = ST.tuneAt('retAge', ST.C.y) - 4, near = (x) => shop && age(x) >= late;
    let heir = null, how = 'family';
    const sp = old.wid0 != null ? P(old.wid0) : old.sp >= 0 ? P(old.sp) : null;
    const kids = old.kids.map(P).filter((k) => wouldRun(pl, k) && !near(k)).sort((a, b) => (staff.indexOf(b) >= 0 ? 1 : 0) - (staff.indexOf(a) >= 0 ? 1 : 0) || b.t[TR.amb] - a.t[TR.amb]);
    if (kids.length && (staff.indexOf(kids[0]) >= 0 || !kids[0].job || kids[0].t[TR.amb] > 45)) heir = kids[0];
    else if (sp && here(sp) && age(sp) < 68 && !near(sp) && !(sp.job && sp.job.role === 'owner') && (old.d || !hadIt(pl, sp))) heir = sp;
    else if (shop && !old.d && here(old) && T.ei[cause] && T.ei[cause].k === 'retired' && ST.shake(pl, old, cause)) return;
    else { const buyer = staff.filter((s) => HH(s) && HH(s).sav > 6000).sort((a, b) => a.job.since - b.job.since)[0]; if (buyer) { heir = buyer; how = 'bought'; ST.mv('h', HH(buyer), 'out', null, 5000, 'boughtshop'); } else if (shop && sp && here(sp) && age(sp) < 68 && !(sp.job && sp.job.role === 'owner')) heir = sp; }
    if (heir) {
      ST.unhire(heir); heir.job = { pl: pl.i, role: 'owner', since: ST.C.day }; heir.st = 'work'; delete heir.why.jobless; pl.own = heir.id;
      const oldName = pl.n; if (D.BIZ[pl.k].own && how === 'bought') { pl.was.push(pl.n); pl.n = D.BIZ[pl.k].own(heir.ln); if (pl.on) ST.kdel(pl, 'on'); ST.newSign(pl); }
      if (shop) ST.newOwner(pl, old, how === 'family' ? heir : null); // what was still owed for the place, and the house rules of a bar (S19-C)
      const tk = ev('tookover', [heir.id, old.id], { m: 3, c: [cause], p: pl.i, x: { how: how, was: oldName !== pl.n ? oldName : '' } });
      ST.X.took(pl, heir, old, how, cause);
      if (pl.k === 'farm') { if (how === 'bought') ST.farmName(pl, heir); else ST.farmHeir(pl, heir, old, ST.T.ei[cause] ? cause : tk); } // the land, its debt and the others' share (S9-C, R52, sim11.js)
      // A son or daughter passed over remembers it.
      kids.forEach((k) => { if (k !== heir && k.t[TR.amb] > 60 && how === 'family') { ST.bump(k, heir, -18, -10); k.why['grudge' + heir.id] = cause; } });
    } else if (pl.k === 'mill') { pl.own = -1; T.flags.millCorp = ev('millsold', [old.id], { m: 4, c: [cause], p: pl.i }); }
    else if (pl.k === 'farm' && ST.landSale(pl, old, cause)) { /* sold, S9-C */ }
    else ST.closeBiz(pl, [cause], 'noheir');
  };
  // red: for kind 'red', the months the shop had been losing money (kept as x.ry, whole years, for the words).
  ST.closeBiz = (pl, causes, kind, red) => {
    const T = ST.T, owner = pl.own >= 0 ? P(pl.own) : null, yrs = Math.round((ST.C.day - pl.biz.open) / 365);
    const x = { name: pl.n, yrs: yrs, k: kind, n: pl.biz.staff.length, type: pl.k }; if (red) x.ry = Math.max(2, Math.floor(red / 12));
    const e = ev('closed', owner ? [owner.id] : [], { m: yrs > 15 || pl.k === 'grocery' ? 4 : 3, c: causes, p: pl.i, x: x, f: kind === 'sold' ? -1 : -2 });
    pl.biz.staff.slice().map(P).forEach((s) => ST.lose(s, 'closed', [e], 2));
    ST.X.closed(pl, owner, e);
    if (owner && owner.job && owner.job.pl === pl.i) { ST.unhire(owner); owner.st = 'jobless'; owner.jl = ST.C.day; owner.why.jobless = e; owner.n[3] = 15; }
    if (pl.k === 'farm') ST.farmShut(pl); // what is owed on the land (S9-C, R52)
    // What the till still holds goes home with the owner; a debt is the bank's to write off (S1.2-C, m-closed-cash).
    { const c = pl.biz.cash, oh = owner ? HH(owner) : null; if (c > 0 && oh) ST.mv('b', pl, 'h', oh, c, 'closed'); else if (c) ST.mv('b', pl, 'out', null, c, 'closed'); }
    pl.biz.closed = ST.C.day; pl.own = -1; pl.v = ST.C.day; pl.was.push(pl.n); ST.placesChanged(); ST.X.dbClose(pl); // its book folds into one life line (S1.5-B)
    ST.scatter(pl, e); // its regulars, and circles left with nowhere to meet, scatter (S1-B)
    return e;
  };

  // ---------- drink and trouble ----------
  function drink(p, a) {
    const T = ST.T, C = ST.C;
    // (S2-B: grief now fades over years, so only a loss still deeper than 150 pushes toward the bottle.)
    const push = (p.st === 'jobless' && p.jl && C.day - p.jl > 90 ? 1 : 0) + (why(p, 'divorce') >= 0 && C.day - T.ei[p.why.divorce].d < 500 ? 1 : 0) + (p.md < -40 ? 1 : 0) + (p.grief > 150 && ST.griefMax(p) > 150 ? 1 : 0) + (p.job && p.job.sh === 2 ? 0.1 : 0) + (p.drink > 0 && T.tone && T.tone.g > 40 ? 0.05 : 0) + (ST.sore(p) ? 0.04 : 0); // in pain (S16-A); nights (S4-B); a town in mourning (S9-A, R64)
    if (p.drink < 3 && ch((ST.TUNE.drink.v + push * 0.003 + (p.drink === 1 ? 0.0004 : 0)) * (0.5 + p.t[TR.nerve] / 100))) {
      p.drink++;
      if (p.drink === 2) { const e = ev('drinking', [p.id], { m: 2, c: [why(p, 'jobless'), why(p, 'grief'), why(p, 'divorce')], x: { s: 0 } }); p.why.drinking = e; const r = ST.rumor('drinking', [p.id], e, HH(p) ? HH(p).m.filter((id) => age(P(id)) > 12) : [p.id]); ST.coverDrink(p, e, r); }
    // Getting sober has a turning point (S7-A, R16, sim10.js): twelve times likelier in the 90 days after a bottom, and the
    // 'sober' cites it; a relapse cites what started it again (the sponsor's death, a job lost, a divorce, the date).
    } else if (p.drink >= 2 && ch((ST.TUNE.sober.v + (p.sp >= 0 ? 0.004 : 0) + (p.kids.length ? 0.002 : 0)) * ST.soberX(p))) {
      p.drink = 0; const e = ev('sober', [p.id], { m: 2, c: [ST.soberWhy(p), why(p, 'dui'), why(p, 'drinking')], f: 2 }); p.why.sober = e; ST.X.shift(p, TR.honest, 4, e); delete p.why.drinking; p.goal = { k: 'sober', since: C.day }; ST.X.swore(p, e); ST.soberAt(p);
    } else if (p.drink === 0 && why(p, 'sober') >= 0 && ch((ST.TUNE.relapse.v + push * 0.003) * ST.relapseX(p))) {
      p.drink = 2; const e = ev('relapse', [p.id], { m: 2, c: [ST.relapseWhy(), why(p, 'sober'), why(p, 'jobless'), why(p, 'grief')], f: -2 }); p.why.drinking = e; delete p.why.sober; ST.X.relapsed(p, e);
    }
    if (p.drink >= 2 && ST.drives(p) && ch(ST.TUNE.dui.v * p.drink)) {
      // Driving home drunk.
      const chief = T.L.find((l) => l.k === 'police');
      // The town drunk (S6-C, R28): the bartender drives him home at closing, so half the wrecks.
      // A jar for the keys on the bar (S19-C, D66, sim16.js): half of those wrecks never happen, and somebody else drives.
      { const w = ST.driveRoll(p, T.chars && T.chars.drunk === p.id ? 0.04 : 0.08); if (w === 1) { ST.crash(p, true); return; } if (w === 2) { ST.tookKeys(p); return; } }
      // Pulled over (S6-B, R29): the officer may drive them home instead ('letoff', sim9.js).
      if (ST.cutOff(p)) return; const stop = ST.stopped(p); if (stop.e >= 0) return;
      const e = ev('dui', [p.id], { m: 2, c: [why(p, 'drinking')], p: chief ? chief.i : -1, h: 23, f: -2, x: stop.o ? { of: stop.o.id } : undefined }); p.why.dui = e; p.rep = clamp(p.rep - 8, -100, 100);
      ST.pickedOn(p, stop.o, e);
      ST.rumor('jail', [p.id], e, [p.id]);
    }
  }
  // A wreck (I3). Where it happens is one roll weighted by drink, the hour, ice in winter and a teenager at the wheel; the
  // light at Main and Church, once it is up, makes that corner a third as likely. Whoever else is hurt could really have
  // been there: someone from the driver's own house riding along (children only with a parent driving), or a grown-up
  // out on foot who is well. o: { at: a spot's key, fatal: the driver dies, c: causes, h: the hour }.
  const memStage = (p) => { const hc = p.hc; if (!hc) return 0; for (let i = 0; i < hc.length; i++) if (hc[i][0] === 'mem') return hc[i][2] || 1; return 0; };
  ST.memStage = memStage;
  const walker = (o) => here(o) && !o.ill && memStage(o) < 2 && age(o) >= 16 && age(o) <= 85;
  ST.crash = (p, drunk, o) => {
    o = o || {};
    const T = ST.T, C = ST.C;
    // Someone afraid of the road since a wreck drives less after dark (D14).
    let hr = o.h != null ? o.h : drunk ? (ch(0.7) ? 23 : 21 + ri(3)) : ch(0.15 * (ST.tired(p) ? 2 : 1) * (p.mem && ST.fearOf(p, 'road') ? 0.6 : 1)) ? (21 + ri(8)) % 24 : 6 + ri(14);
    // Somebody short of sleep goes off the road after dark twice as often (S16-A, D3).
    // In the small hours the one on the road is someone who is up (S4-B, D2): a night hand, the bartender going home, the
    // deputy on nights. With nobody up, it was late in the evening instead. A wreck that is someone's death roll (o.fatal,
    // o.dr) stays theirs: it moves to late in the evening instead of to someone else.
    let awake = '';
    if (!drunk && hr < 5 && o.h == null && (o.fatal || o.dr)) hr = 23;
    else if (!drunk && hr < 5 && o.h == null && ST.awakeDriver) { const d = ST.awakeDriver(T, C.day, hr, p); if (d) { p = d[0]; awake = d[1]; } else hr = 23; }
    const a = age(p), h = HH(p);
    // Mill Rd is busy when the shifts change (about 6 am, 2 pm and 10 pm), and quiet once the mill is shut.
    const night = hr >= 21 || hr < 6, ice = C.m === 11 || C.m <= 1, teen = a < 20, shift = hr === 5 || hr === 6 || hr === 13 || hr === 14 || hr === 21 || hr === 22;
    let sp = null;
    if (o.at) sp = D.SPOTS.find((x) => x[1] === o.at);
    if (!sp) {
      const w = D.SPOTS.map((x) => { const f = x[2]; return (drunk ? f.drunk || 1 : 1) * (night ? f.night || 1 : 1) * (ice ? f.ice || 1 : 1) * (teen ? f.teen || 1 : 1) * (x[1] === 'main' && T.flags.stoplight ? 0.3 : 1) * (ST.railOn(x[1]) ? 0.5 : 1) * (f.shift ? (T.flags.millClosed ? 0.2 : shift ? f.shift : 0.4) : 1) * (x[1] === 'county' && T.sts && T.sts['the county road'] ? 1 + Math.max(0, 40 - T.sts['the county road'].cd) / 40 : 1); }); // (S3-C: the county road worn)
      let r = rnd() * w.reduce((s, v) => s + v, 0); sp = D.SPOTS[D.SPOTS.length - 1];
      for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { sp = D.SPOTS[i]; break; } }
    }
    const main = sp[1] === 'main';
    let other = null, pass = 0;
    if (!o.fatal && ch(0.5)) {
      // A passenger from the house, or someone on foot.
      const ride = h && ch(0.5) ? h.m.map(P).filter((q) => q !== p && here(q) && memStage(q) < 2 && (age(q) >= 16 || (age(q) >= 6 && q.pa.indexOf(p.id) >= 0))) : [];
      if (ride.length) { other = pick(ride); pass = 1; }
      else for (let n = 0; n < 8 && !other; n++) { const q = P(T.live[ri(T.live.length)]); if (q !== p && walker(q)) other = q; }
    }
    const cz = [why(p, 'drinking'), drunk ? why(p, 'letoff') : -1, main && T.council.last.stoplight != null && !T.flags.stoplight ? T.council.last.stoplight : -1].concat(o.c || []); // (S6-B: a driver let off before)
    const cx = awake ? { drunk: drunk ? 1 : 0, at: sp[1], pass: pass, aw: awake } : { drunk: drunk ? 1 : 0, at: sp[1], pass: pass }; ST.tiredMark(p, cz, cx); // (S16-A, D3)
    const e = ev('crash', [p.id].concat(other ? [other.id] : []), { m: other || o.fatal ? 4 : 3, c: cz, h: hr, x: cx, f: -3 });
    const at = ST.spotAt(sp[1]), veh = h ? ST.vehHit(h, p, e, 0, sp[1], 20 + ST.hashK(T.seed, p.id, C.day, 'wreck') * 45) : null; ST.wreckOn(veh); // (what it did to the truck, S20-C)
    if (o.fatal) { ST.die(p, 'a wreck ' + at, [e], hr); T.ei[e].x.died = 1; }
    else if (other && ch(0.45)) { const fam0 = other.kids.concat(other.sp >= 0 ? [other.sp] : [], other.pa), d = ST.die(other, 'the wreck ' + at, [e], hr); T.ei[e].x.dead = other.id; if (drunk) { ST.letoffOut(p, d); p.rep = clamp(p.rep - 50, -100, 100); p.why.guilt = d; ST.X.shift(p, TR.kind, 8, d); if (ch(0.4)) { p.dry = 1; p.drink = 0; } const fam = fam0.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && here(x) && x !== p); fam.forEach((f) => { ST.bump(f, p, -80, -80); f.why['grudge' + p.id] = e; }); ST.todo(ST.C.day + 20, 'jail', { p: p.id, ev: e, mo: 18 + ri(30) }); } }
    else if (ch(0.2) && !other) { ST.die(p, 'a wreck ' + at, [e], hr); T.ei[e].x.died = 1; }
    // Only a wreck at Main and Church brings up the stoplight.
    if (main && !T.flags.stoplight && !T.council.issues.some((i) => i.k === 'stoplight')) ST.raise('stoplight', e);
    ST.wreckHurt(p, e); if (other) ST.wreckHurt(other, e); // what it did to whoever lived (S16-B, D4)
    ST.spotMark(e); // the spot keeps count, and may get a name (S11-A, R79)
    if (veh) { ST.vehTotal(h, veh, e, !!(T.ei[e].x.died || T.ei[e].x.dead != null)); if (!veh.at) ST.toBay(veh, h, e, 0, 400 + ri(10) * 100, 10 + ri(16)); } // (what is left of it goes to the garage: S22-C, D80)
    return e;
  };
  function trouble(p, a) {
    const T = ST.T, C = ST.C, h = HH(p), pol = ST.firstLot('police');
    const cops = pol ? pol.biz.staff.length : 0;
    if (a >= 15 && a < 19) {
      if (p.t[TR.temper] > (p.ch && p.ch.crowd === 'smokers' ? 52 : 60) && ch(0.0025 * (p.ch && p.ch.crowd === 'smokers' ? 1.6 : 1) * (T.flags.curfew ? 0.4 : 1))) {
        const e = ev('vandal', [p.id], { m: 1 + (ch(0.4) ? 1 : 0), h: 23, x: { what: pick(['the water tower', 'the school windows', 'mailboxes on Maple St', 'the park benches', 'the mill fence']) } });
        // A best friend swears they were together (S6-A, R21); else the police may work out who it was and bring them
        // home to their parents (x.cg), which the covering friend saves them from.
        if (ST.coverUp(p, e) < 0 && cops && ch(0.35)) { T.ei[e].x.cg = 1; p.rep = clamp(p.rep - 6, -100, 100); p.pa.forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q)) ST.bump1(q, p, -6, -8); }); }
        ST.kset(T, 'vand').vand = (T.vand || 0) + 1; if (T.vand >= 3 && !T.flags.curfew && !T.council.issues.some((i) => i.k === 'curfew')) { ST.raise('curfew', e); ST.kset(T, 'vand').vand = 0; }
      }
      return;
    }
    if (a < 19) return;
    // A fight at the bar. (The past gets four tenths more odds: talk there leaves fewer men who can't stand each other, 208 weeks
    // a town in ten years against 294 in play over 40 towns, and play had about twice the fights: the seam check, S15-C.)
    if (p.drink >= 1 && p.t[TR.temper] > 62 && ch(ST.TUNE.fight.v * (ST.coarse ? 1.4 : 1))) {
      const foes = Object.keys(p.r).map((id) => P(+id)).filter((o) => here(o) && p.r[o.id][0] < -20 && age(o) >= 19 && o.sex === 'm');
      const bar = T.L.find((l) => l.k === 'bar' && !l.biz.closed);
      if (foes.length && bar && p.sex === 'm' && !ST.keptOut(bar)) { // (a house rule against it: S19-C, D66)
        const o = pick(foes), ov = ST.fightOver(p, o), e = ev('fight', [p.id, o.id], { m: 2, p: bar.i, h: 22, c: [why(p, 'grudge' + o.id), ST.rel(p, o)[4]], x: ov ? { t: ov } : undefined, f: -1 });
        ST.brawlHurt(p, o, e); // (S16-B, D4)
        ST.bump(p, o, -18, -10); ST.kset(T, 'crime').crime = (T.crime || 0) + 1; p.rep = clamp(p.rep - 5, -100, 100); p.why['grudge' + o.id] = e; o.why['grudge' + p.id] = e;
        // Once in a great while it ends as badly as it can.
        if (ST.rel(p, o)[4] && p.drink >= 2 && ch(ST.TUNE.kill.v)) { const k = ev('killing', [p.id, o.id], { m: 5, p: bar.i, h: 23, c: [e, ST.rel(p, o)[4]], f: -3 }); ST.die(o, 'a fight outside the bar', [k], 23); p.rep = -100; ST.todo(C.day + 2, 'jail', { p: p.id, ev: k, mo: 240 }); }
      }
    }
    // Stealing when the money runs out.
    // (S2-C, R43: someone deep in the pills steals sooner, before the money has quite run out.)
    if (h && h.sav < (p.pill >= 2 ? 0 : h.why.tight != null ? -1500 : -3000) && p.t[TR.honest] < 38 && ch(ST.TUNE.theft.v) && !p.jail) {
      const from = p.job ? T.L[p.job.pl] : T.L.find((l) => (l.k === 'grocery' || l.k === 'hardware') && l.biz && !l.biz.closed); // (never a closed shop: town 1034, S13-C)
      // Only with a reason on record (broke, tight or out of work; S2-A: every theft has a cause).
      const cz = [why(h, 'broke'), why(h, 'tight'), why(p, 'jobless'), why(p, 'drinking'), p.pill >= 2 ? why(p, 'pills') : -1].filter((x) => x >= 0 && T.ei[x]);
      if (from && cz.length) {
        const amt = 200 + ri(30) * 100, e = ev('theft', [p.id], { m: 2, p: from.i, c: cz, x: { s: 1, amt: amt } });
        if (from.biz && from.biz.cash != null) { ST.mv('b', from, 'h', h, amt, 'theft'); if (!from.biz.pub) ST.X.dbAdd(from, 'o', amt); } else ST.mv('in', null, 'h', h, amt, 'theft');
        const r = ST.rumor('theft', [p.id], e, [p.id]); p.sec = r.i;
        ST.plant(p, e, r); // blame put on a rival (S6-A, R21)
        ST.kset(T, 'crime').crime = (T.crime || 0) + 1;
        if (!ch(0.15)) ST.X.caseOpen('theft', e, p.id, from.own >= 0 ? from.own : -1, from.i);
        else if (ch(cops ? 0.9 : 0.4)) { T.ei[e].x.s = 0; ST.goPub(r); const ar = ev('arrest', [p.id], { m: 3, c: [e], p: pol ? pol.i : -1, f: -3 }); p.rep = clamp(p.rep - 40, -100, 100); if (p.job && p.job.role !== 'owner') { const boss = T.L[p.job.pl].own; ST.lose(p, 'fired', [ar]); if (boss >= 0) ST.bump(P(boss), p, -50, -70); } if (ch(0.5)) ST.todo(C.day + 30, 'jail', { p: p.id, ev: ar, mo: 3 + ri(10) }); }
      }
    }
    // Money that passes through one pair of hands.
    if (p.job && (p.job.role === 'town clerk' || p.job.role === 'secretary' || p.job.role === 'bank manager' || p.job.role === 'teller') && h && h.sav < -1500 && p.t[TR.honest] < 30 && ch(0.004)) {
      const amt = 4000 + ri(30) * 1000, wp = T.L[p.job.pl], e = ev('embezzle', [p.id], { m: 4, p: p.job.pl, c: [why(h, 'broke')], x: { amt: amt }, f: -3 });
      if (wp.k === 'bank' && ST.bankIn) { ST.mv('in', null, 'h', h, amt, 'embezzle'); ST.bankIn(-amt); } else if (wp.biz.pub) ST.mv('t', null, 'h', h, amt, 'embezzle'); else { ST.mv('b', wp, 'h', h, amt, 'embezzle'); ST.X.dbAdd(wp, 'o', amt); } // (S3-B: at the bank it comes out of the vault) // it went on the debts, and it is not coming back
      p.rep = -80; ST.lose(p, 'fired', [e]); ST.todo(C.day + 40, 'jail', { p: p.id, ev: e, mo: 12 + ri(24) });
    }
  }
  ST.jail = (t) => {
    const p = P(t.p); if (!here(p)) return;
    const h = HH(p), e = ev('jailed', [p.id], { m: 3, c: [t.ev], x: { mo: t.mo }, f: -3 });
    ST.dropRoles(p); p.jail = 1; p.aw = ST.C.day; p.awWhy = 'county jail'; p.awEv = e;
    if (p.dt >= 0) { P(p.dt).dt = -1; p.dt = -1; }
    if (h) {
      h.m = h.m.filter((x) => x !== p.id); p.hh1 = h.i; p.hh = -1; ST.hhSince(h);
      // The family stays, and the town talks about them too: a little, so the police do not start looking their way.
      h.m.forEach((id) => { const o = P(id); ST.mem(o, e, -3); if (age(o) >= 12 && o.rep > -10) o.rep = clamp(o.rep - 1, -100, 100); });
      if (!h.m.length) ST.dissolve(h, 'jail'); else if (!h.m.some((id) => age(P(id)) >= 18)) { orphans(h.m.map(P), h, e); if (h.gone && h.truck) ST.carsLeft(h, 'jail'); } // (nobody left to drive it, and no estate sale is coming: S21-C)
    }
    if (t.mo < 200) ST.todo(ST.C.day + t.mo * 30, 'release', { p: p.id, ev: e });
    ST.relive();
  };
  // Each month someone is inside, from the family's side: who drives out on visiting day, who gets talked about at
  // school, who goes out to work now, and who gives up on the marriage.
  ST.jailMonth = () => {
    const T = ST.T, C = ST.C, quiet = ST.coarse, mom = (w, t, c, cz) => (quiet ? -1 : ev('moment', w, { m: 1, h: 13, x: { t: t, c: c }, c: cz }));
    for (let i = 0; i < T.P.length; i++) {
      const p = T.P[i]; if (!p.jail || p.d) continue;
      const h = p.hh1 != null ? T.H[p.hh1] : null, fam = h && !h.gone ? h.m.map(P) : [], sp = p.sp >= 0 && here(P(p.sp)) ? P(p.sp) : null;
      if (sp) {
        const v = ST.aff(sp, p);
        if (v < -10 && ch(0.05)) { divorce(sp, p, [p.awEv], 'jail'); continue; }
        if (v > 5 && ch(0.3)) { ST.bump(sp, p, 3, 2); mom([sp.id, p.id], pick(['{0} drove out to the county jail on visiting day to see {1f}.', '{0} put money in {1f}’s commissary account again.', '{0} wrote {1f} a long letter and didn’t mail it.']), 'family', [p.awEv]); }
        else if (v <= 5 && ch(0.15)) { ST.bump1(sp, p, -3, -2); mom([sp.id, p.id], '{0} didn’t go out on visiting day. {1f} waited anyway.', 'loss', [p.awEv]); }
        if (sp.st === 'home' && sp.hh === p.hh1 && age(sp) < 60 && ch(0.4)) { sp.st = 'jobless'; sp.jl = C.day; mom([sp.id, p.id], '{0} went looking for work. With {1f} in jail, somebody has to.', 'money', [p.awEv]); }
      }
      if (ch(0.06)) { const k = fam.filter((c) => c.pa.indexOf(p.id) >= 0 && age(c) >= 7 && age(c) < 18)[0]; if (k) { k.n[2] = Math.max(0, k.n[2] - 10); mom([k.id, p.id], 'Kids at school said things to {0} about {1f}. ' + (k.sex === 'm' ? 'He' : 'She') + ' came home with a torn shirt.', 'trouble', [p.awEv]); } }
    }
  };
  ST.release = (t) => {
    const T = ST.T, p = P(t.p); if (p.d || !p.jail) return;
    // A husband or wife they are separated from does not take them back; neither does one who divorced them while they were inside.
    const sp = p.sp >= 0 ? P(p.sp) : null, spOk = sp && !p.sep && here(sp) && HH(sp) && ST.aff(sp, p) > -30;
    const shut = (h) => h.m.some((id) => p.ex.indexOf(id) >= 0 || (p.sep && id === p.sp));
    let home = p.hh1 != null ? T.H[p.hh1] : null, host = null; if (home && (home.gone || shut(home))) home = null;
    if (sp && here(sp) && !p.sep && !spOk) home = null; // the husband or wife won't have them back
    else if (spOk) { home = HH(sp); host = sp; } // home is wherever the husband or wife lives now
    else if (!home) {
      // No house of their own any more: a grown son or daughter, a parent, or a brother or sister may open the door.
      const kin = p.kids.concat(p.pa, ST.sibs(p)).map((id) => (id >= 0 ? P(id) : null)).filter((o) => o && here(o) && age(o) >= 18 && HH(o) && HH(o).m.length < 6 && !shut(HH(o)) && ST.aff(o, p) > -15);
      kin.sort((x, y) => ST.aff(y, p) - ST.aff(x, p));
      if (kin.length && ch(0.75)) { host = kin[0]; home = HH(host); }
    }
    p.jail = 0;
    const kid = ST.dueAway(p); // a baby born while she was inside comes home with her
    if (home) {
      ST.cenAway(p); p.aw = 0; ST.lowOver(p); ST.joinHH(p, home); if (kid) { kid.aw = 0; kid.arr = ST.C.day; ST.joinHH(kid, home); } p.st = 'jobless'; p.jl = ST.C.day;
      const e = ev('released', [p.id].concat(host ? [host.id] : []), { m: 2, c: [t.ev], x: { to: host ? (host === sp ? 'sp' : 'kin') : 'home' } });
      if (host) { ST.bump(host, p, 8, 4); ST.mem(host, e, 1); }
      ST.X.shift(p, TR.temper, ch(0.5) ? -4 : 6, e); // inside, some cool down and some come out harder (S2-B, R13)
      ST.relive();
    }
    else {
      // Nothing to come home to: out, and gone.
      ST.cenAway(p); p.aw = ST.C.day; p.awWhy = 'gone after jail'; if (kid) kid.awWhy = p.awWhy;
      p.awEv = ev('left', [p.id].concat(sp && here(sp) ? [sp.id] : []), { m: 2, h: 10, c: [t.ev], x: { why: 'gone after jail', yrs: 0, shut: sp && here(sp) ? 1 : 0 } }); ST.moved(p.awEv, 'gone after jail', kid ? 2 : 1); if (kid) kid.awEv = p.awEv;
      // Not going back to the marriage: it ends.
      if (sp && here(sp) && !p.sep) divorce(sp, p, [t.ev], 'jail');
    }
  };

  // ---------- people who left: once a year ----------
  ST.awayYear = (p) => {
    const T = ST.T, C = ST.C; if (p.d || !p.aw) return;
    if (p.off) { const a0 = age(p); if (a0 > 104 || (a0 > 78 && ch(0.14))) ST.quietEnd(p); return; } // never lived here (S8-B, R37)
    if (p.preg && C.day >= p.preg.due) {
      const kid = ST.dueAway(p);
      // Born while the mother is in prison: the baby goes home to the family.
      if (kid && p.jail) { const h = p.hh1 != null ? T.H[p.hh1] : null; if (h && !h.gone && ST.adults(h).length) { kid.aw = 0; kid.arr = C.day; ST.joinHH(kid, h); ST.relive(); } }
    }
    const a = age(p);
    // The old ones pass, some time this year; past 104 always, in prison too (S1.2-C, the law b-old: nobody past 110).
    // (S6-B: never after the 106th birthday, or a town reopened from its save, whose repair ends such a life that day,
    // would go another way than one left running: many.js seed 21.)
    if (a > 104) { ST.todo(C.day + 1 + ri(Math.max(1, Math.min(364, Math.floor(p.b + 106 * 365.25) - C.day - 1))), 'diedaway', { p: p.id }); return; }
    if (p.jail || p.awWhy === ST.PVW) return; // (Pleasant View has its own months, S8-C, sim10.js)
    // A year gone (not at college or in the service): like the dead, they keep only the ties that mattered (S1.2-C:
    // more people move away now, and the save keeps everyone who ever lived here).
    if (C.day - p.aw > 365 && p.awWhy !== 'college' && p.awWhy !== 'enlisted') { ST.trimRel(p); ST.trimMem(p, 12); }
    if (a > 78 && a <= 104 && ch(0.14)) { ST.todo(C.day + 1 + ri(364), 'diedaway', { p: p.id }); return; }
    // In the service in a war year (S10-A, R68, sim12.js), or never found; and nobody comes back from Canada before the
    // pardon of 1977.
    if (ST.warYear(p)) return;
    if (p.awWhy === ST.MISSW) { if (a > 78 && ch(0.14)) ST.quietEnd(p); return; }
    if (p.awWhy === ST.RANW && C.y < 1977) return;
    // Still married to someone here: they come back to them (unless the two are separated: that is settled in apart()).
    if (p.sp >= 0 && !p.sep && here(P(p.sp)) && a >= 18 && ch(0.5) && ST.comeBack(p, 'home', [])) return;
    if (p.sep) {
      // Both of them out of town (apart() only runs for someone here): after some months it ends by letter, and then
      // the one writing this can come home like anyone else.
      const s = p.sp >= 0 ? P(p.sp) : null;
      if (!s || s.d) { p.sep = 0; delete p.why.sep; }
      else if (here(s)) return;
      else { const mo = (C.day - p.sep) / 30; if ((mo > 6 && ch(ST.TUNE.divsep.v * ST.WY(ST.C.y).divx)) || mo > 30 * Math.max(1, ST.WY(ST.C.y).shame.divorce)) divorce(p, s, [why(p, 'sep')], 'letter'); else return; }
    }
    if (a < 20 || a > 48 || p.awWhy === 'college' || p.awWhy === 'enlisted') return;
    const par = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x);
    const pull = par.some((x) => here(x) && (x.ill || age(x) > 74)) ? 0.05 : 0, lostPar = par.find((x) => x.d && C.day - x.d < 400 && x.bur);
    // (S10-D, Y9: those of 28 to 42 with children come home the most: back30.)
    const b30 = a >= 28 && a < 43 && p.kids.some((k) => age(P(k)) < 18 && !P(k).d) ? ST.TUNE.back30.v : 1;
    if (ch(0.009 * b30 + pull + (lostPar ? 0.06 : 0))) ST.comeBack(p, lostPar ? 'after the funeral' : pull ? 'to look after family' : 'home', [lostPar ? lostPar.dEv : -1]);
  };
  // Things that happen on a set day, beyond the ones sim3 knows by name.
  ST.TODO = {
    diedaway: (t) => {
      const p = P(t.p); if (!p || p.d || !p.aw || (p.jail && age(p) < 104)) return;
      // With family still in town, the news comes home: a death in the paper and a funeral here.
      if (p.awWhy !== ST.MISSW && p.kids.concat(p.pa, ST.sibs(p), [p.sp]).some((id) => id >= 0 && here(P(id)))) { ST.die(p, pick(D.DEATHS_OLD), [], null, true); return; }
      ST.quietEnd(p);
    }
  };
  // Someone nobody here would hear about dies away from here: no death in the paper, no funeral.
  ST.quietEnd = (p) => {
      p.d = ST.C.day; p.cz = 'away from here'; p.rk = null; p.un = null; p.fv = null; p.fe = null; p.md = 0; p.mdh = ''; p.sx = 0; p.sxm = 0; p.gl = null; p.grief = 0; p.low = 0; p.lw = 0; p.lwm = 0; p.pill = 0; // the dead carry no mood, grief, low stretch or pills (S2-A, S2-B, S2-C)
      if (p.sp >= 0) { const s = P(p.sp); s.sp = -1; s.sep = 0; s.wid = p.id; p.wid0 = s.id; p.sp = -1; p.sep = 0; }
      if (p.dt >= 0) { P(p.dt).dt = -1; p.dt = -1; }
  };

  // ---------- health ----------
  // (The power is the same for everyone all year.)
  let meM = 0, meV = 0, meQ = 1; const medEra = (m, v) => { if (m !== meM || v !== meV) { meM = m; meV = v; meQ = Math.pow(1.08 / m, v); } return meQ; };
  // The doctor gives it a name. wk: the weeks they put off going (S16-B, D5): each one took a little off their chances.
  // pe: the event of them saying it was nothing, no secret any more.
  function named(p, a, k, doc, cz, wk, pe) {
    const T = ST.T, C = ST.C, until = C.day + 60 + ri(260); let fate = ST.illFate(p, a, doc, until);
    if (wk > 0 && fate > 0 && ch(Math.min(0.5, wk * 0.02))) fate = -1;
    if (pe > 0 && T.ei[pe]) { T.ei[pe].x.s = 0; cz.push(pe); }
    // (S20-A, D90: they went without the doctor to get through a short month, not two years ago)
    const sk = p.why.skip; if (sk > 0) { delete p.why.skip; if (T.ei[sk] && C.day - T.ei[sk].d < 730) { cz.push(sk); if (fate > 0 && ch(0.25)) fate = -1; } }
    const e = ev('diagnosed', [p.id], { m: 2, c: cz, x: wk > 0 ? { k: k, po: wk } : doc ? { k: k, early: 1 } : { k: k }, f: -3 });
    if (fate < 0) ST.unIll(p, e); // (what the doctor said is not always what they say at home: S17-C, D30)
    if (k === 'cancer' && ST.creekCase) ST.creekCase(p, e); // on the creek side below the mill (S3-C, R56)
    p.ill = { k: k, until: until, ev: e, fate: fate, cost: ST.illCost(k) };
    ST.rumor('health', [p.id], e, HH(p) ? HH(p).m.slice() : [p.id]);
  }
  // The most that having no doctor (2.1 in 1966), grief (2), conditions (3.3; 1 without any), a heat wave (1.6), 2020 (1.5), the creek (3), a cold
  // house (1.4) and the month (1.2) can make of a week's chance together, over 52: 166 / 52, and some to spare.
  const RISKMAX = 3.5;
  function health(p, a) {
    const T = ST.T, C = ST.C;
    if (p.ill) {
      // The last weeks (S7-B, R33, sim10.js): a month before the end the family knows which way it is going.
      if (!p.ill.inj && !p.ill.lw && p.ill.until - C.day <= 30 && ST.lastWeeks && !/^a broken /.test(p.ill.k)) ST.lastWeeks(p);
      if (C.day >= p.ill.until) {
        // A broken hip or wrist (S5-B, S5-C) mends: an injury has no death roll (S5 review; old p.ill without inj by its words).
        if (p.ill.inj || /^a broken /.test(p.ill.k)) { const ie = p.ill.ev; p.ill = null; if (ST.backTo && a >= 60) ST.backTo(p, ie); return; } // (back at the diner, S7 review)
        // Whether they live was decided at the diagnosis (S7-B, R41: p.ill.fate, sim10.js); an older save's illness without
        // one rolls it now, once.
        const fate = p.ill.fate != null ? p.ill.fate : ST.illFate(p, age(p), true, p.ill.until);
        if (age(p) < 106 && fate > 0) { const e = ev('recovered', [p.id], { m: 2, c: [p.ill.ev], f: 3 }); p.ill = null; p.n[4] = 60; ST.X.shift(p, TR.faith, 6, e); }
        else ST.die(p, p.ill.k, [p.ill.ev]);
      }
      return;
    }
    // Something is wrong and they are putting off the doctor (S16-B, D5: p.sy, sim18.js).
    if (p.sy !== null) { if (ST.syWeek(p)) { const s = p.sy; p.sy = null; named(p, a, s[0], ST.docFor(p), [s[2]], s[4], s[5]); } return; }
    let q = a < 30 ? ST.TUNE.ill.v : ST.TUNE.illo.v * Math.exp(ST.TUNE.illk.v * (a - 30));
    if (p.sex === 'm') q *= ST.tuneAt('illM', a); // men fall ill more (S7-D, Y4)
    if (a < 85) q *= medEra(ST.WY(C.y).med, ST.TUNE.illera.v); // and everyone more before medicine got better
    // (The week's roll comes first: what else weighs on it, looked up below, never makes it more than RISKMAX times as likely,
    // so nearly every week ends here without looking. The same roll as before, so the same town.)
    const roll = rnd(); if (a < 106 && roll >= q * (1 + p.drink * 0.5) * (p.hc && p.hc.length ? RISKMAX : RISKMAX / 3)) return;
    const doc = ST.docFor(p); // a doctor at the clinic (only on Tuesdays once the county cut the rest, S10-B, R74)
    q *= (1 + p.drink * 0.5) * (doc ? 1 : ST.noDoc(C.y)) * (p.grief > 150 && a > 70 ? 2 : 1) * ST.X.risk(p) * (ST.creekRisk ? ST.creekRisk(p) : 1) * ST.coldRisk(p, C); // (a house with no heat, S15-A; the creek below the mill, S3 review)
    // Winter is hardest on the old (S5-D, Y11: D.DMO, mean 1 over the year): the sudden deaths of those over 60 come
    // more in the cold months, while a long illness starts as often in any month (it ends months later, so weighting its
    // start put its deaths in the summer, and a flat start still left them a little under a quarter in the three cold months):
    // the illness's half of the roll is divided by the factor squared, so fewer long illnesses start in the cold months and
    // more of the roll there is a sudden death.
    const cw = a >= 60 && a < 106 ? ST.cal('die', C.m) : 1;
    if (a >= 106) q = 52; // past 106 the body gives out within weeks (S1.2-C, the law b-old: nobody lives past 110)
    if (roll >= q * cw / 52) return;
    if (a > 45 && ch(0.5 / (cw * cw))) {
      // A long illness follows a long condition (I28): a weak heart gives out, bad lungs get worse.
      const fit = ST.X.hasCond(p, 'heart') ? ['a bad heart', 'heart'] : ST.X.hasCond(p, 'lungs') ? ['lung trouble', 'lungs'] : null, follows = fit && ch(0.7);
      const k = follows ? fit[0] : ST.illPick ? ST.illPick(p) : pick(D.ILLS);
      // Medicine by the decade (S7-B, R41): whether they will live is set now, from the years' medicine, their age and a
      // doctor at the clinic ("caught early"); the bills come each month (p.ill.cost, X.hhMoney), not all at once.
      const cz = (follows ? condEv(p, [fit[1]]) : []).concat(riskWhy(p, a, k));
      if (!ST.putOff(p, a, k, cz)) named(p, a, k, doc, cz, 0, -1); // (the stubborn say it is nothing, for weeks: S16-B, D5)
    } else if (a < 55 && p.job && p.job.pl === T.millId && !p.stk && ch((ST.tired(p) ? 0.85 : 0.4) * ST.lineX(T, p))) { // (short of sleep: S16-A, D3; an old machine: S22-A, D71)
      const mc = [], mx = {}; ST.tiredMark(p, mc, mx); mx.ln = ST.lineAt(T, p);
      const e = ev('millaccident', [p.id], { m: 4, p: T.millId, c: mc, x: mx, f: -3 });
      const own0 = T.L[T.millId].own, owner = own0 >= 0 && own0 !== p.id ? P(own0) : null;
      ST.die(p, 'an accident at the mill', [e], 10 + ri(6));
      ST.boardZero(p, e, mx.ln, ''); // the safety board at the gate (S22-A)
      ST.spared(p, e); // the one who was supposed to be on that shift (S3-A, R57)
      for (let i = 0, L = T.live; i < L.length; i++) { const o = P(L[i]); if (o.job && o.job.pl === T.millId) o.mv = clamp((o.mv || 0) - 20, -100, 100); } // reserve 8: no copied list
      if (owner && here(owner)) { owner.rep = clamp(owner.rep - 12, -100, 100); p.kids.concat(p.wid0 != null ? [p.wid0] : []).map(P).forEach((f) => { if (f && here(f) && f !== owner) { ST.bump1(f, owner, -45, -50); f.why['grudge' + owner.id] = e; } }); }
    } else if (a < 60 && ch(ST.tired(p) ? 0.75 : 0.35)) { if (ST.drives(p)) ST.crash(p, false, { dr: 1 }); } // only those who passed the driving test
    else {
      // A sudden death cites what was wrong with the heart, the lungs or the blood pressure (I28). A wreck on the road is
      // a real wreck, at a real place (I3); someone who does not drive dies of something else.
      let c = a < 50 ? pick(D.DEATHS_YOUNG) : pick(D.DEATHS_OLD);
      const road = c === 'a car wreck on Route 9' ? 'route9' : c === 'a wreck on the county road' ? 'county' : '';
      if (road && ST.drives(p)) { ST.crash(p, false, { at: road, fatal: 1 }); return; }
      if (road) c = 'a sudden illness';
      // Cancer is never sudden (S7 review: a quarter of illness deaths had no diagnosis, so no bills, no last weeks): it is
      // found late and runs its course in weeks, through the same illness as any other (fate set: they will not live).
      if (c === 'cancer') {
        const until = C.day + 21 + ri(70), e = ev('diagnosed', [p.id], { m: 2, c: riskWhy(p, a, c), x: { k: c, late: 1 }, f: -3 });
        if (ST.creekCase) ST.creekCase(p, e);
        p.ill = { k: c, until: until, ev: e, fate: -1, cost: ST.illCost(c) };
        ST.rumor('health', [p.id], e, HH(p) ? HH(p).m.slice() : [p.id]);
        return;
      }
      // In a heat wave someone over 75 dies of the heat, and the death says so (S4-A, R5).
      const hc = ST.heatCite ? ST.heatCite(p) : [];
      if (hc.length) c = 'the heat';
      // In 2020 and 2021 (S10-C, R73) it is often the virus, and the death says so.
      const pc = hc.length ? [] : ST.plagueCite(p); if (pc.length) c = 'the virus';
      ST.die(p, c, hc.concat(pc, ST.cgCite(p, c), riskWhy(p, a, c)));
    }
  }
  // The events that started someone's conditions of these kinds, kept in hc[3] (old saves have none).
  const condEv = (p, ks) => { const out = []; (p.hc || []).forEach((c) => { if (c[3] > 0 && ks.indexOf(c[0]) >= 0 && ST.T.ei[c[3]]) out.push(c[3]); }); return out; };

  // ---------- what a person wants and fears ----------
  // What someone wants stays put (S7-A, I10): a goal is kept until it is met or can no longer be (married, the shop
  // open, out of work no more, too old), and otherwise changes at most once a year. A line such as debt or standing
  // must be crossed by a fifth more to let go of the goal it set. The county fair is someone's or not (a hash, as if
  // rolled once). Getting out of town is the dream of getting out (sim10.js), never a roll of its own.
  const goalDone = (p, k, a, h) => {
    const T = ST.T;
    switch (k) {
      case 'home': return !h || !!h.own;
      case 'biz': return !!(p.job && p.job.role === 'owner');
      case 'promo': return !(p.job && p.job.pl === T.millId && p.job.role !== 'foreman');
      case 'leave': return !(p.dr && p.dr.k === 'leave' && !p.dr.ok) || p.kids.length > 0 || a >= 45;
      case 'marry': return p.sp >= 0 || a >= 40;
      case 'sober': return p.drink > 0 || why(p, 'sober') < 0;
      case 'office': return T.council.seats.indexOf(p.id) >= 0;
      case 'peace': return !ST.feuds(p).some((id) => here(P(+id)));
      case 'debt': return !h || h.sav >= 0;
      case 'work': return p.st !== 'jobless';
      case 'retire': return !p.job;
      case 'kids': return !p.kids.some((k2) => age(P(k2)) < 18);
      case 'grad': case 'team': return p.st !== 'student';
      default: return false;
    }
  };
  ST.goalDone = goalDone;
  function mind(p, a) {
    const T = ST.T, C = ST.C, h = HH(p), cur = p.goal ? p.goal.k : '';
    let g = 'stay';
    if (p.st === 'student') g = p.sex === 'm' && a >= 14 && p.t[TR.amb] > 50 ? 'team' : 'grad';
    else if (p.drink === 0 && why(p, 'sober') >= 0) g = 'sober';
    else if (p.st === 'jobless') g = 'work';
    else if (h && h.sav < (cur === 'debt' ? -1200 : -1500)) g = 'debt';
    else if (p.t[TR.kind] > 62 && ST.feuds(p).some((id) => here(P(+id)))) g = 'peace';
    else if (p.dr && p.dr.k === 'leave' && !p.dr.ok && a < 45 && !p.kids.length && !(p.job && p.job.role === 'owner')) g = 'leave';
    else if (p.sp < 0 && a < 40 && a >= 19 && p.t[TR.soc] > 45 && !ST.single(p)) g = 'marry';
    else if (p.job && p.job.role !== 'owner' && p.t[TR.amb] > 66 && a < 50) g = p.job.pl === T.millId && p.job.role !== 'foreman' ? 'promo' : 'biz';
    else if (p.t[TR.amb] > 60 && a > 30 && p.rep > (cur === 'office' ? 16 : 20) && T.council.seats.indexOf(p.id) < 0) g = 'office';
    else if (h && !h.own && a < 50) g = 'home';
    else if (p.kids.some((k) => age(P(k)) < 18)) g = 'kids';
    else if (a > ST.tuneAt('retAge', C.y) - 5 && p.job) g = 'retire';
    else if (a > 40 && p.t[TR.soc] > 55 && ST.hashK(T.seed, p.id, 'fair') < 0.3) g = 'fair';
    if (!p.goal) p.goal = { k: g, since: C.day };
    else if (cur !== g && (goalDone(p, cur, a, h) || C.day - p.goal.since >= 365)) p.goal = { k: g, since: C.day };
    let f = 'none';
    if (why(p, 'theft') >= 0 || (p.afr != null && p.afr >= 0)) f = 'found';
    else if (p.job && p.job.pl === T.millId && (T.econ.rec || ST.remembers(p, 'laidoff') >= 0)) f = T.flags.millShaky ? 'mill' : 'job';
    else if (h && h.sav < 500) f = 'money';
    else if (h && T.L[h.pl] && T.L[h.pl].z === 'creek' && ST.remembers(p, 'flood') >= 0) f = 'creek';
    else if (a > 62 && p.sp < 0) f = 'alone';
    else if (p.kids.length && p.kids.some((k) => { const c = P(k); return age(c) > 14 && age(c) < 24 && here(c); })) f = 'kids';
    else if (p.ill || a > 70) f = 'health';
    else if (p.t[TR.trad] > 70) f = 'change';
    else if (p.rep < -15 || p.t[TR.nerve] > 75) f = 'talk';
    else if (p.pa[1] >= 0 && P(p.pa[1]).drink >= 2 && p.sex === 'm') f = 'parent';
    p.fear = f;
    if (p.plan === null && a >= 20) ST.planMind(p, a, h); // (a goal that has steps to it becomes a plan: S23-A, D13, sim18.js)
  }
  // Growing up leaves marks. Run once at 18.
  ST.comeOfAge = (p) => {
    const T = ST.T, sh = [], h = HH(p), adj = (i, d) => { p.t[i] = clamp(p.t[i] + d, 2, 98); };
    ST.dreamPick(p); // one dream for life (S7-A, R14, sim10.js)
    const lost = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && x.d && x.d - p.b < 6570);
    if (lost.length) { const at = Math.floor((lost[0].d - p.b) / 365.25), who = lost[0].sex === 'm' ? 'father' : 'mother'; sh.push(lost[0].d <= p.b ? 'Never knew ' + (p.sex === 'm' ? 'his ' : 'her ') + who : at < 1 ? 'Lost ' + who + ' as a baby' : 'Lost ' + who + ' at ' + at); adj(TR.nerve, 10); adj(TR.kind, 8); }
    if (h && (h.sav < -1000 || why(h, 'broke') >= 0)) { sh.push('Raised without much'); adj(TR.amb, ch(0.5) ? 14 : -8); adj(TR.nerve, 6); }
    const dr = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && x.drink >= 2);
    if (dr.length) { sh.push('Grew up around drinking'); adj(TR.nerve, 8); if (ch(0.5)) p.dry = 1; }
    if (ST.remembers(p, 'divorce') >= 0) { sh.push('Parents split up'); adj(TR.honest, -4); }
    const feud = p.pa.map((id) => (id >= 0 ? P(id) : null)).filter((x) => x && ST.feuds(x).length);
    if (feud.length) { sh.push('Raised inside a feud'); adj(TR.temper, 8); }
    ST.ffGrow(p, sh); // a family feud handed down (S7-C, R35, sim10.js)
    const arrAge = Math.floor((p.arr - p.b) / 365.25);
    if (arrAge >= 17) { p.sh = [p.arr <= ST.dnum(T.founded, 3, 1) ? 'One of the first to come' : 'Came here at ' + arrAge]; return; }
    if (p.nat && !p.back) { sh.push('Has never lived anywhere else'); adj(TR.trad, 6); } else if (p.nat) sh.push(awayWords(p.awWhy)); else sh.push('Came here as a child');
    if (ST.remembers(p, 'title') >= 0) sh.push('Was in school the year they won it all');
    if (ST.remembers(p, 'flood') >= 0) sh.push('Remembers the flood');
    ST.X.grown(p, sh);
    p.sh = sh;
  };

  // ---------- the weekly look at one life ----------
  const GONE = ST.TIEGONE;
  ST.weekly = (p) => {
    const T = ST.T, C = ST.C, a = age(p), h = HH(p), n = p.n;
    // needs
    n[0] = clamp(Math.round(n[0] + (68 - n[0]) * 0.3 + (rnd() - 0.5) * 8 - p.drink * 4 - (p.grief > 40 ? 8 : 0) - (h && p.t[TR.nerve] > 65 && h.sav < 0 ? 7 : 0)), 3, 100);
    n[1] = h ? clamp(Math.round(50 + h.sav / 200), 0, 100) : 50;
    n[2] = clamp(Math.round(n[2] - 3 - p.t[TR.soc] / 20 + (h && h.an.length ? 2.5 : 0)), 0, 100) | 0;
    const pt = p.job ? (p.job.role === 'owner' ? 78 : 64) : p.st === 'commute' ? 55 : p.st === 'student' || p.st === 'child' ? 62 : p.st === 'retired' ? 52 : p.st === 'home' ? (p.kids.length ? 62 : 45) : 24;
    n[3] = clamp(Math.round(n[3] + (pt - n[3]) * 0.15 - (p.t[TR.amb] > 70 && p.job && p.job.role !== 'owner' && C.day - p.job.since > 3000 ? 1 : 0)), 0, 100);
    n[4] = clamp(Math.round(n[4] + (96 - Math.max(0, a - 40) * 0.9 - p.drink * 8 - (p.ill ? 40 : 0) - n[4]) * 0.2), 2, 100);
    // (Grief fades in the weekAll hook, sim6.js: each loss on its own, slowly; S2-B, R11.)
    { const hk = ST.HK.weekAll; for (let i = 0; i < hk.length; i++) hk[i](p, a); }
    // Standing drifts back toward where the family name puts it (S3-A, R26: 10 + s/4, sim7.js), not toward 10.
    { const r0 = ST.famRep0(p.bn); p.rep += p.rep < r0 ? (ch(0.1) ? 1 : 0) : p.rep > r0 + 20 && ch(0.05) ? -1 : 0; }
    // forget people not seen in years
    // Every eight weeks, fading as four weeks did twice (S1.2 review: the walk over everyone's ties was a tenth of the
    // town's time, and the tuning's newcomers made founding and play slower than the stage's budget).
    // (In the far past every sixteen weeks, fading as much.)
    if ((C.day + p.id) % (C.far ? 112 : 56) < 7) {
      // The kept list of ties (ST.rkeys) is walked as it was at the start; a new one is kept after anyone is forgotten.
      const ks = ST.rkeys(p), fade = C.far ? 0.522 : 0.7225; let gone = 0;
      if (ks.length > 14) for (let i = 0; i < ks.length; i++) {
        const k = +ks[i], r = p.r[k];
        if (r[4] || C.day - r[3] < 300 || (p.rk && p.rk[k])) continue; // (nor does a reason that never fades, S17-A)
        // Love for a husband or wife, a child or a parent doesn't fade with distance: there are letters, calls and visits.
        const o = P(+k);
        if (r[0] > 0 && (p.sp === o.id || o.pa.indexOf(p.id) >= 0 || p.pa.indexOf(o.id) >= 0)) continue;
        r[0] = Math.round(r[0] * fade) | 0;
        if (Math.abs(r[0]) < 9 && p.sp !== +k && !(p.ch && p.ch.bf === +k)) { if (o.hh !== p.hh && o.pa.indexOf(p.id) < 0 && p.pa.indexOf(o.id) < 0) { r[2] = GONE; gone = 1; } }
      }
      if (gone) ST.relDrop(p, ks);
    }
    if (a < 5) return;
    if (p.st === 'child') p.st = 'student';
    { const w = !ST.coarse ? 1 : C.far && !p.preg ? 4 : 2; // weeks at once: two in the past, four in the far past
      if (w === 1 || (C.day + p.id) % (7 * w) < 7) ST.X.weekly(p, a, w); }
    if (p.d || p.aw) return;
    if (a >= 18 && !p.sh && p.st !== 'student') ST.comeOfAge(p);
    if (p.sp < 0 && p.afr != null && p.afr >= 0) {
      // Free now: the secret either comes out into the open or ends.
      const o = P(p.afr);
      if (o && here(o) && o.sp < 0 && p.dt < 0 && o.dt < 0 && !ST.step(p, o)) { p.afr = o.afr = -1; p.dt = o.id; o.dt = p.id; p.dts = o.dts = C.day; p.eng = o.eng = 0; ev('dating', [p.id, o.id], { m: 2, c: [why(p, 'divorce'), why(o, 'divorce')], f: 2 }); }
      else if (!o || !here(o) || ch(0.03)) { if (o) o.afr = -1; p.afr = -1; }
    }
    if (a >= 13) { if (p.sp < 0) romance(p, a); }
    if (a >= 15) trouble(p, a);
    if (a >= 16 && a < 20 && p.drv >= 0) driving(p, a);
    // "Little Rose" grows out of it.
    if (p.nk && a >= 14 && p.nk === 'Little ' + p.fn && ch(0.008)) { p.nk = ''; if (!ST.coarse) { const o = p.after != null ? P(p.after) : null; if (o && here(o)) ev('moment', [p.id, p.after], { m: 1, x: { t: 'Nobody calls {0} “Little ' + p.fn + '” anymore, except {1f}.', c: 'family' } }); else ev('moment', [p.id], { m: 1, x: { t: 'Nobody calls {0} “Little ' + p.fn + '” anymore.', c: 'family' } }); } }
    if (a < 18 || p.st === 'student') { health(p, a); if (ri(10) === 0) mind(p, a); return; }
    if (p.cf) confront(p);
    if (p.d || p.aw) return;
    if (p.sp >= 0) { if (p.sep) apart(p, a); else marriage(p, a); }
    if (p.d || p.aw) return;
    work(p, a);
    if (p.d || p.aw) return;
    if (!p.dry) drink(p, a);
    if (p.d || p.aw) return;
    health(p, a);
    if (p.d || p.aw) return;
    // moving out of the parents' house
    if (a >= 19 && a < 34 && h && h.m[0] !== p.id && p.pa.some((id) => id >= 0 && P(id).hh === p.hh) && (p.job && C.day - p.job.since > 300 || p.sp >= 0) && ch(ST.TUNE.lh.v)) {
      const home = ST.vacantHome(p, h.sav > 8000 ? h.sav * 0.15 : 2000), near = ST.vacantNear;
      if (home) { const mem = [p]; if (p.sp >= 0 && P(p.sp).hh === p.hh) mem.push(P(p.sp)); mem.slice().forEach((x) => x.kids.forEach((k) => { const c = P(k); if (c.hh === p.hh && mem.indexOf(c) < 0) mem.push(c); })); const nh = ST.mkHH(mem, home), hs = ST.headStart(p, h, nh); if (h.an.length) ST.anOut(p, h, nh); h.ten = Math.max(5, h.ten - 10); const told = (hs && ST.headStartTold(hs)) || ch(0.3); if (told || followed(p)) { const mo = near >= 0 ? { m: 1, p: home.i, x: { nr: near } } : { m: 1, p: home.i }, me = ev('movedout', [p.id], told ? mo : ST.fo(mo, p.id)); if (hs) ST.headStartEv(p, h, nh, me, hs); } }
    }
    // a widow or widower past 78 moves in with family
    if (a > 78 && h && h.m.length === 1 && ch(0.01)) { const k = p.kids.map(P).filter((c) => here(c) && HH(c) && !(p.sep && p.sp >= 0 && P(p.sp).hh === c.hh))[0]; if (k) ST.moveInWith(h, HH(k), p, k, [p.wid != null && P(p.wid) ? P(p.wid).dEv : -1]); }
    // kindness
    if (p.t[TR.kind] > 68 && ch(0.01)) {
      // Reserve 7 (PLAN 1.7.1): one pass over the living, no copied list. Same people in the same order.
      const need = []; for (let i = 0, L = T.live; i < L.length; i++) { const o = P(L[i]); if (o !== p && o.hh !== p.hh && age(o) >= 18 && (o.grief > 80 || o.ill || (HH(o) && HH(o).sav < -3000)) && ST.aff(p, o) > -10) need.push(o); }
      if (need.length) { const o = pick(need); ST.bump(o, p, 14, 12); p.rep = clamp(p.rep + 2, -100, 100); if (HH(o) && HH(o).sav < -3000 && h && h.sav > 4000) ST.mv('h', h, 'h', HH(o), 500, 'help'); const told = ch(0.35), eo = { m: 1, c: [why(o, 'grief'), o.ill ? o.ill.ev : -1, HH(o) ? why(HH(o), 'broke') : -1, HH(o) ? why(HH(o), 'tight') : -1], x: { k: o.ill ? 'ill' : o.grief > 80 ? 'grief' : 'broke' } }; const cz = eo.c.some((x) => x >= 0 && T.ei[x]); ST.X.owe(p, o, cz && (told || followed(p) || followed(o)) ? ev('help', [p.id, o.id], told ? eo : ST.fo(eo, p.id, o.id)) : -1); } // (no help event without its reason on record, S4-C)
    }
    // A father or mother who doesn't have the children has them for the weekend.
    if (p.ex.length && !ST.coarse && ch(0.04)) {
      const k = p.kids.map(P).filter((c) => here(c) && age(c) < 18 && age(c) >= 3 && c.hh !== p.hh && c.pa.some((id) => id >= 0 && id !== p.id && p.ex.indexOf(id) >= 0 && P(id).hh === c.hh));
      if (k.length) { const c = pick(k); ST.bump(p, c, 3, 2); c.n[2] = Math.min(100, c.n[2] + 8); if (ch(0.25)) ev('moment', [p.id, c.id], { m: 1, h: 10, x: { t: pick(['{0} had {1f} for the weekend. They went fishing off the creek bridge.', '{0} picked up {1f} for the weekend. Pancakes for supper, both nights.', '{0} had {1f} on Saturday. They watched the trains come through.', '{0} drove {1f} home Sunday night. Neither said much in the truck.']), c: 'family' } }); }
    }
    // reaching across a feud
    if (p.goal && p.goal.k === 'peace' && ch(0.012)) { const k = ST.feuds(p).find((id) => here(P(+id))); if (k) { const o = P(+k); if (here(o) && o.t[TR.kind] + rnd() * 60 > 70) ST.peace(p, o, -1); else if (here(o)) { ST.bump1(o, p, 4, 2); } } }
    if (ri(9) === 0) mind(p, a);
    { const hk = ST.HK.week; for (let i = 0; i < hk.length; i++) hk[i](p); }
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
