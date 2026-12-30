// Small Town: money and houses (PLAN-REAL S3). S3-A: the family name (R26), a head start from the family (R36), and
// luck (R57): a scratch ticket, an inheritance, gravel under a farm, and the near miss at the mill.
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, clamp = ST.clamp, P = ST.P, here = ST.here;
  const rnd = ST.rnd, ri = ST.ri, ch = ST.ch, ev = (k, w, o) => ST.ev(k, w, o);
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const r1 = (x) => Math.round(x * 10) / 10;
  const HH = ST.HH;

  // ---------- The family name (R26; I32) ----------
  // T.fam = { [birth surname]: { s, ev: [up to 6 event ids] } }: how the town thinks of a family, -60 to 60. Big things
  // done by someone born with the name move it (a jail term, a drunk driving charge, a killing; a title, the top of the
  // class, the mayor's chair, a rescue); once a year it moves a fifth of the way toward what its grown-ups' own standing
  // says, and fades a little, so a name is made and lost over a generation. A baby starts at 10 + s/4 standing and drifts
  // toward it, not toward 10. It counts (never more than 10 points of any score) when someone is hired, voted for,
  // married into a family, suspected, judged by a jury (5 at most), and in who gets picked on at school.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const FAMD = { jailed: -15, verdict: -15, dui: -5, embezzle: -12, killing: -25, title: 5, graduated: 6, election: 8, mayor: 8, rescue: 10, lastshift: 3, livedown: 8, tornout: 3, badcheque: -2 };
  ST.FAMD = FAMD;
  ST.famS = (p) => { const f = p && ST.T.fam ? ST.T.fam[p.bn] : null; return f ? f.s : 0; };
  // Points a name adds to a score, never more than cap either way.
  ST.famPts = (p, cap) => clamp(ST.famS(p) / 2, -cap, cap);
  // Where a new baby's standing starts, and where it drifts back to.
  ST.famRep0 = (bn) => { const T = ST.T, f = T && T.fam ? T.fam[bn] : null; return f ? 10 + Math.round(f.s / 4) : 10; };
  // [birth surname, how much] for each family an event moves (none for most events). T: the town (also used by the
  // T.v 9 step, which reads old events with no council to ask).
  const famDelta = (T, e) => {
    const d = FAMD[e.k]; if (d === undefined) return null;
    const w0 = T.P[e.w[0]], x = e.x || {};
    switch (e.k) {
      case 'jailed': { const c = e.c && e.c.length ? T.ei[e.c[0]] : null; return w0 && !(c && c.k === 'verdict') ? [[w0.bn, d]] : null; } // a guilty verdict already counted
      case 'verdict': return w0 && x.guilty ? [[w0.bn, d]] : null;
      case 'title': { const out = []; e.w.forEach((id) => { const p = T.P[id]; if (p && !out.some((o) => o[0] === p.bn)) out.push([p.bn, d]); }); return out; }
      case 'graduated': { const v = x.val != null ? T.P[x.val] : null; return v ? [[v.bn, d]] : null; }
      case 'election': return w0 && x.changed && (!T.council || T.council.mayor === w0.id || T.council.mayor == null) ? [[w0.bn, d]] : null;
      case 'tornout': { const o = T.P[e.w[1]]; return o ? [[o.bn, d]] : null; } // (the owner who tore out the pages, S19-A)
      default: return w0 ? [[w0.bn, d]] : null;
    }
  };
  ST.famDelta = famDelta;
  // How much one held event moved a family (for the worst and best of its events).
  ST.famDOf = (T, e, bn) => { const ds = e ? famDelta(T, e) : null; if (!ds) return 0; for (let i = 0; i < ds.length; i++) if (ds[i][0] === bn) return ds[i][1]; return 0; };
  // A name comes down from the list by the register (S22-B, D79): it cost the family that much only while it was up.
  ST.famBack = (bn, d) => { const f = ST.T.fam ? ST.T.fam[bn] : null; if (f) f.s = r1(clamp(f.s + d, -60, 60)); };
  const famEntry = (T, bn) => T.fam[bn] || (T.fam[bn] = { s: 0, ev: [] });
  const famAdd = (T, bn, d, id) => {
    const f = famEntry(T, bn); f.s = r1(clamp(f.s + d, -60, 60));
    if (f.ev.indexOf(id) < 0) f.ev.push(id);
    if (T.ei[id]) T.ei[id].keep = 1; // kept while the name remembers it (PLAN 1.6: T.fam.ev)
    if (f.ev.length > 6) { let lo = 0, lv = 1e9; for (let i = 0; i < f.ev.length; i++) { const v = Math.abs(ST.famDOf(T, T.ei[f.ev[i]], bn)); if (v < lv) { lv = v; lo = i; } } f.ev.splice(lo, 1); }
  };
  ST.hook('ev', (e) => {
    if (FAMD[e.k] === undefined) return;
    const T = ST.T; if (!T.fam) return;
    const ds = famDelta(T, e); if (!ds) return;
    for (let i = 0; i < ds.length; i++) if (ds[i][0]) famAdd(T, ds[i][0], ds[i][1], e.i);
  });
  // The family's worst (or best) event still held: what the town brings up when the name is said.
  ST.famWorst = (T, bn, best) => {
    const f = T.fam ? T.fam[bn] : null; if (!f) return -1;
    let b = -1, bv = 0;
    f.ev.forEach((id) => { const e = T.ei[id]; if (!e) return; const v = ST.famDOf(T, e, bn) * (best ? 1 : -1); if (v > bv || (v === bv && b >= 0 && e.d > T.ei[b].d)) { bv = v; b = id; } });
    return b;
  };
  // Once a year: the name follows its grown-ups' standing a fifth of the way, then fades 5% toward nothing. A name with
  // nobody left in town and nothing much to it is forgotten. Someone with a hard name who has stood well (rep over 50)
  // for ten years running has turned it around ('livedown').
  ST.hook('year', (y) => {
    const T = ST.T; if (!T.fam) T.fam = {};
    const sum = {}, n = {}, any = {};
    for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]]; any[p.bn] = 1; if (age(p) < 18) continue; sum[p.bn] = (sum[p.bn] || 0) + p.rep; n[p.bn] = (n[p.bn] || 0) + 1; }
    for (const bn in n) famEntry(T, bn);
    for (const bn in T.fam) {
      const f = T.fam[bn]; let s = f.s;
      if (n[bn]) s = 0.8 * s + 0.2 * (sum[bn] / n[bn] - 10);
      // A name with nobody left here fades three times as fast and is forgotten under 2 (about 20 years from the worst).
      f.s = r1(clamp(s * (any[bn] ? 0.95 : 0.85), -60, 60));
      if (!any[bn] && Math.abs(f.s) < 2) { delete T.fam[bn]; continue; }
      if (f.u) { for (const id in f.u) if (!T.P[id] || T.P[id].d || T.P[id].aw) delete f.u[id]; if (!Object.keys(f.u).length) delete f.u; }
    }
    for (let i = 0; i < T.live.length; i++) {
      const p = T.P[T.live[i]], f = T.fam[p.bn]; if (!f || age(p) < 18) continue;
      const u = f.u;
      // (The plan says a standing over 50; in these towns 1 to 3 grown-ups in 200 hold that, about the top 8% hold 35.)
      // Counted from a year the name was not well thought of; a well-liked member lifts the name as the years go, so
      // only their own standing has to hold after that. The worst the name is known for is the cause.
      if (p.rep > 35 && (f.s < 5 || (u && u[p.id] != null))) {
        if (!u || u[p.id] == null) { if (ST.famWorst(T, p.bn) > 0) (f.u = u || {})[p.id] = y; }
        else if (u[p.id] > 0 && y - u[p.id] >= 10) {
          const worst = ST.famWorst(T, p.bn);
          if (worst > 0) { u[p.id] = -1; ev('livedown', [p.id], { m: 3, c: [worst], x: { ln: p.bn }, f: 3 }); }
        }
      } else if (u && u[p.id] > 0) { delete u[p.id]; if (!Object.keys(u).length) delete f.u; }
    }
  });
  // Picked on at school: a hard name makes it likelier, a good one less (sim4.js childhood()).
  X.bullyX = (p) => { const s = ST.famS(p); return s < 0 ? 1 + Math.min(1, -s / 30) : Math.max(0.6, 1 - s / 60); };

  // ---------- A head start (R36) ----------
  // Moving out of the parents' house: folks with money put something toward the first place (10 to 20% of what they
  // have, one roll); a child of a family with little starts with little; and the child of broke parents with one over 60
  // sends money home each month (h.rem, to the household h.remTo). Returns what happened, for the event once the move is
  // written down ({ k: 'gift' | 'rem', amt }), or null. h: the parents' household, nh: the new one.
  // (S3 review: the plan's 8,000 and 1,500 sat below the middle home's 30,000 and the poorest tenth's 8,000, so half the
  // town had a leg up and almost nobody started with nothing. Measured against the town: over 50,000 is about its top
  // quarter, under 10,000 its bottom tenth or so.)
  const LEGUP = 50000, LITTLE = 10000;
  ST.headStart = (p, h, nh) => {
    if (h.sav > LEGUP) { const amt = Math.round(h.sav * (0.08 + rnd() * 0.07)); ST.mv('h', h, 'h', nh, amt, 'gift'); return { k: 'gift', amt: amt }; }
    if (h.sav < LITTLE) {
      ST.mvSet('h', nh, 300 + ri(800), 'start');
      const old = p.pa.some((id) => { const q = id >= 0 ? P(id) : null; return q && here(q) && q.hh === h.i && age(q) > 60; });
      if (h.sav < 5000 && old) { ST.kset(nh, 'rem').rem = 100 + ri(16) * 10; ST.kset(nh, 'remTo').remTo = h.i; return { k: 'rem', amt: nh.rem }; }
      return null;
    }
    ST.mvSet('h', nh, 800 + ri(2500), 'start');
    return null;
  };
  // In the town's past only its last ten years keep the help with a first place on record (a kept event and the move it
  // cites, about 150 a town otherwise); the money moves all the same. A sendhome is rare and always told.
  ST.headStartTold = (hs) => hs.k !== 'gift' || !ST.coarse || ST.T.day >= ST.T.start - 3653;
  ST.headStartEv = (p, h, nh, me, hs) => {
    if (!hs || !(me > 0) || !ST.headStartTold(hs)) return;
    if (hs.k === 'gift') { const pa = p.pa.filter((id) => id >= 0 && P(id) && here(P(id)) && P(id).hh === h.i); const ge = ev('gift', [p.id].concat(pa), { m: 1, c: [me], p: nh.pl, x: { amt: hs.amt } }); p.why.gift = ge; X.hold(ge); }
    else ev('sendhome', [p.id], { m: 1, c: [me], x: { amt: hs.amt } });
  };
  // Once a year, a grown child with money to spare starts sending some home to a parent over 60 whose household is
  // broke or counting the coffee can (the hard stretch is the cause).
  // (S5-D, Y11: each household on its own day of the year, sim8.js's day bucket, not every one on January 1.)
  ST.sendHomeYear = (T, h) => {
    {
      if (h.gone || !h.m.length || h.rem || h.sav < 3000) return;
      const ad = ST.adults(h); let to = null, cause = -1, who = null;
      for (let j = 0; j < ad.length && !to; j++) {
        const c = ad[j];
        for (let k = 0; k < c.pa.length; k++) {
          const q = c.pa[k] >= 0 ? P(c.pa[k]) : null; if (!q || !here(q) || q.hh === h.i || q.hh < 0 || age(q) <= 60) continue;
          const qh = T.H[q.hh]; if (!qh || qh.sav >= 4000) continue;
          // (S3 review: also a widowed parent getting by on little, citing the death; under 4,000 rather than 1,000.)
          const wd = q.sp < 0 && q.wid != null && P(q.wid) && T.ei[P(q.wid).dEv] ? P(q.wid).dEv : -1;
          const why = qh.why.broke != null && T.ei[qh.why.broke] ? qh.why.broke : qh.why.tight != null && T.ei[qh.why.tight] ? qh.why.tight : wd;
          if (why > 0) { to = qh; cause = why; who = c; break; }
        }
      }
      if (!to || !ch(0.3)) return;
      ST.kset(h, 'rem').rem = 100 + ri(16) * 10; ST.kset(h, 'remTo').remTo = to.i;
      ev('sendhome', [who.id], { m: 1, c: [cause], x: { amt: h.rem } });
    }
  };
  // This month's money home, if it still goes: the parents' household is gone or doing well, or no parent over 60 is
  // left in it, and it stops for good; a month in the red, and it waits. households() (sim3.js) takes it out of the
  // month's spending first, then moves it.
  ST.remitDue = (h) => {
    if (!h.rem) return 0;
    const T = ST.T, to = h.remTo != null ? T.H[h.remTo] : null;
    const kin = to && !to.gone && to.m.some((id) => { const q = P(id); return here(q) && age(q) > 60 && h.m.some((k) => q.kids.indexOf(k) >= 0); });
    if (!kin || to.sav > 8000) { ST.kdel(h, 'rem'); ST.kdel(h, 'remTo'); return 0; }
    return h.sav > 0 ? h.rem : 0;
  };
  // A wedding: each set of parents with money gives the couple 5% of what they have (the wedding event's x.gift).
  ST.wedGift = (p, q, e) => {
    const T = ST.T, dest = here(p) && p.hh >= 0 ? T.H[p.hh] : null; if (!dest) return;
    let tot = 0; const seen = {};
    p.pa.concat(q.pa).forEach((id) => {
      const par = id >= 0 ? P(id) : null; if (!par || !here(par) || par.hh < 0 || par.hh === dest.i || seen[par.hh]) return;
      seen[par.hh] = 1; const ph = T.H[par.hh]; if (ph.sav <= 30000) return; // (S3 review: 6,000 gave a gift at two weddings in three)
      const amt = Math.round(ph.sav * 0.05); ST.mv('h', ph, 'h', dest, amt, 'wedgift'); tot += amt;
    });
    if (tot && T.ei[e]) (T.ei[e].x = T.ei[e].x || {}).gift = tot;
  };
  // A new shop: a parent with money (over 15,000) who thinks well of them may put up to 30% of the cost.
  ST.stake = (p, h, put) => {
    const T = ST.T;
    for (let i = 0; i < p.pa.length; i++) {
      const par = p.pa[i] >= 0 ? P(p.pa[i]) : null; if (!par || !here(par) || par.hh < 0 || par.hh === h.i) continue;
      const ph = T.H[par.hh]; if (ph.sav <= 15000 || ST.aff(par, p) < 10) continue;
      const amt = Math.round(Math.min(put * 0.3, ph.sav * 0.3)); if (amt < 500) continue;
      ST.mv('h', ph, 'out', null, amt, 'stake'); return { amt: amt, by: par.id };
    }
    return null;
  };
  // Shaped by (comeOfAge at 18, sim2.js): the family name, and whether the family had anything to give.
  const grown0 = X.grown;
  X.grown = (p, sh) => {
    grown0(p, sh);
    const s = ST.famS(p); if (Math.abs(s) > 20) sh.push('Raised ' + (/^[aeiou]/i.test(p.bn) && !/^(uni|use|usu|uti|ure|eu|ewe|ewi|one|once)/i.test(p.bn) ? 'an ' : 'a ') + p.bn);
    const h = ST.HH(p); if (!h) return;
    if (h.sav > LEGUP) sh.push('Had a leg up');
    else if (h.sav < LITTLE && sh.indexOf('Raised without much') < 0) sh.push('Started with nothing');
  };

  // ---------- Luck (R57) ----------
  // About one household in 3,000 a month (history and play): a scratch ticket (once there is a lottery), money left by a
  // relative nobody here knew well, or gravel under a farm. Kin who are not close come asking; then the money is either
  // kept (a house paid for in cash, a shop, the bank) or run through, 4% a month, until the family is back where it was
  // ('brokeagain'). The near miss: someone who should have been on the shift the day of a mill accident.
  const REL = ['Aunt', 'Uncle', 'Great-aunt', 'Great-uncle', 'Cousin'], WHERE = ['in Ohio', 'in Indiana', 'out in Arizona', 'in Florida', 'in Kansas City', 'back East', 'in Tulsa', 'in Michigan', 'out in California', 'in Texas'];
  // An invented relative, the same every time it is told: "Aunt Opal in Ohio".
  const fromWho = (T, h, day) => {
    const r = ST.hashK(T.seed, h.i, day, 'inherit'), rel = REL[Math.floor(r * REL.length)], f = rel === 'Uncle' || rel === 'Great-uncle' ? D.M[0] : rel === 'Cousin' ? (ST.hashK(T.seed, h.i, day, 'sex') < 0.5 ? D.M[0] : D.F[0]) : D.F[0];
    return rel + ' ' + f[Math.floor(ST.hashK(T.seed, h.i, day, 'name') * f.length)] + ' ' + WHERE[Math.floor(ST.hashK(T.seed, h.i, day, 'where') * WHERE.length)];
  };
  ST.hook('hh', (h) => {
    if (!(rnd() < (1 / 3000) * (ST.TEST.luck || 1))) return;
    if (h.blow != null) return;
    windfall(h);
  });
  function windfall(h) {
    const T = ST.T, C = ST.C, ad = ST.adults(h); if (!ad.length) return;
    const pl = h.pl >= 0 ? T.L[h.pl] : null, ks = ['inherit'];
    if (ST.WY(C.y).lottery >= 1) ks.push('ticket');
    if (pl && pl.k === 'farm') ks.push('gravel');
    const k = ks[ri(ks.length)], r = rnd();
    const amt = Math.round((k === 'ticket' ? 15000 + r * r * r * 235000 : k === 'gravel' ? 40000 + r * 210000 : 15000 + r * r * 105000) / 1000) * 1000;
    // (Luck has no cause: a windfall starts its own chain, ST.ROOTKINDS. It once cited the family's last kept event, so
    // a scratch ticket read as if it came of a loan.)
    const head = ad[0], ids = ad.map((p) => p.id).slice(0, 2), old = h.sav;
    const x = { k: k, amt: amt }; if (k === 'inherit') x.from = fromWho(T, h, C.day);
    const e = ev('windfall', ids, { m: 3, p: h.pl, x: x, f: 3 });
    ST.mv('in', null, 'h', h, amt, 'windfall'); h.why.windfall = e;
    const r0 = ST.rumor('windfall', ids, e, h.m.slice()); r0.pub = 1;
    // Kin who are not close come asking. A kind head gives a little; a refusal is held against them.
    const kin = T.live.map(P).filter((q) => q.hh !== h.i && age(q) >= 18 && ST.kin(head, q) && ST.aff(q, head) < 10).slice(0, 2);
    kin.forEach((q) => {
      const give = head.t[TR.kind] > 60 && ch(0.6), g = give ? Math.round(amt * 0.04 / 100) * 100 : 0;
      const ae = ev('askedmoney', [head.id, q.id], { m: 2, c: [e], x: { amt: g }, f: give ? 1 : -1 });
      if (give && q.hh >= 0) { ST.mv('h', h, 'h', T.H[q.hh], g, 'askedmoney'); ST.bump(q, head, 10, 6); }
      else { ST.bump1(q, head, -15, -8); q.why['grudge' + head.id] = ae; }
    });
    // Kept, or run through.
    const sc = (head.t[TR.amb] + head.t[TR.honest]) / 2 + rnd() * 40 - head.drink * 15;
    if (sc < 62) { ST.kset(h, 'blow').blow = Math.max(0, old); return; }
    keptIt(h, head, ad, e);
  }
  function keptIt(h, head, ad, e) {
    const T = ST.T, C = ST.C;
    if (!h.own && !h.tmp) {
      // (Not a landlord's rental, which is kept for renting, as in ST.buyHome. The price goes to the family selling it,
      // else to the bank's tally, as a sale by the bank does.)
      const home = T.L.find((l) => l.k === 'home' && !l.hh.length && !l.ab && !l.hold && !(l.lp != null && X.lordOf(l) >= 0));
      const price = home ? X.value(home) : 0;
      if (home && h.sav > price + 3000) {
        const was = home.was.length ? home.was[home.was.length - 1] : '', sell = ST.lordHH(home, h);
        ST.settle(h, home); h.own = 1; home.own = h.i; ST.kdel(home, 'lord'); ST.kdel(home, 'lp'); ST.kset(h, 'mort').mort = 0;
        if (sell) ST.mv('h', h, 'h', sell, price, 'keptit'); else { ST.mv('h', h, 'out', null, price, 'keptit'); bankIn(price); }
        const k = ev('keptit', ad.map((p) => p.id).slice(0, 2), { m: 2, c: [e], p: home.i, x: { k: 'house', amt: price, was: was }, f: 2 });
        ST.welcome(h, k); return;
      }
    }
    const boss = ad.find((p) => p.t[TR.amb] > 55 && age(p) >= 24 && age(p) < 56 && !(p.job && p.job.role === 'owner'));
    if (boss && h.sav > 14000) {
      ST.startBiz(boss, h);
      if (boss.job && boss.job.role === 'owner' && boss.job.since === C.day) { ev('keptit', [boss.id], { m: 2, c: [e, boss.why.biz], p: boss.job.pl, x: { k: 'shop' }, f: 2 }); return; }
    }
    ev('keptit', ad.map((p) => p.id).slice(0, 2), { m: 2, c: [e], x: { k: 'bank' }, f: 1 });
  }
  // A month of running through it (households(), sim3.js): 4% of what is left goes, until the family is back where it was.
  ST.blowMonth = (h) => {
    if (h.blow == null) return;
    const T = ST.T, ad = ST.adults(h);
    if (h.sav <= h.blow || !ad.length) {
      const c = h.why.windfall != null && T.ei[h.why.windfall] ? h.why.windfall : -1;
      if (ad.length && c > 0) ev('brokeagain', ad.map((p) => p.id).slice(0, 2), { m: 2, c: [c], f: -2 });
      ST.kdel(h, 'blow'); return;
    }
    ST.mv('h', h, 'out', null, Math.round(h.sav * 0.04), 'blow');
  };
  // The near miss: a coworker at the mill who was supposed to be on that shift. Faith, or guilt and grief, one roll.
  ST.spared = (p, e) => {
    const T = ST.T, ml = T.L[T.millId], st = ml && ml.biz ? ml.biz.staff.map(P).filter((o) => o && here(o) && o !== p && age(o) >= 18) : [];
    if (!st.length) return;
    const o = st[ri(st.length)], se = ev('spared', [o.id], { m: 2, c: [e], p: T.millId, x: { dead: p.id }, f: -2 });
    o.why.spared = se;
    if (ch(0.5)) X.shift(o, TR.faith, 8, se);
    else { if (o.why.guilt == null) o.why.guilt = se; ST.grieve(o, p, 60, se); }
  };
  ST.SEV.windfall = 1;

  // ---------- The bank (R49), a house costs what it is worth (R47), landlords (R48), where you move (I35) ----------
  // T.bank = { cash, rule, n }: Farmers Bank's vault, kept as a tally of what came in from town and went out to it (for
  // the town's money books the bank is outside: a loan is money in, a payment money out), whether a bank from away runs
  // it (rule 1, from S10), and the number of the next loan. Its loans to households are T.BL: { i, h, p, amt, left, pay,
  // d, ev, why ('house' or 'college'), late }. A shop's loan stays on the shop (b.loan) and is paid from its till.
  // The manager is worked out each time (X.bankMgr), never kept, so it cannot go stale.
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const MR = 0.005; // the sim's rate: 6% a year, a month at a time
  // What a mortgaged owner pays each month besides the loan: insurance the bank asks for and the upkeep any owner has.
  // Tuned so the average mortgaged owner's housing costs about what it did (the old flat 520; real.js: 470-570).
  const ESC = 190;
  ST.ESC = ESC;
  X.amort = (pr, n) => (pr > 0 && n > 0 ? Math.round(pr * MR / (1 - Math.pow(1 + MR, -n))) : 0);
  // The vault's tally (mv-ok: money from or to outside the town's books; listed in tests/real.js).
  const bankIn = (n) => { const B = ST.T.bank; if (B && n) B.cash = Math.round(B.cash + n); }; // mv-ok: the bank's tally
  ST.bankIn = bankIn;
  // Who runs the bank today: the manager, else whoever has worked there longest, else nobody (-1).
  X.bankMgr = () => {
    const T = ST.T, l = ST.firstLot('bank'); if (!l || !l.biz || l.biz.closed || (T.bank && T.bank.away)) return -1;
    let best = null;
    for (let i = 0; i < l.biz.staff.length; i++) { const p = P(l.biz.staff[i]); if (!p || !here(p) || !p.job) continue; if (p.job.role === 'bank manager') return p.id; if (!best || p.job.since < best.job.since) best = p; }
    return best ? best.id : -1;
  };
  // What the bank can lend: its vault, plus most of what the town keeps on deposit, less what is already out.
  X.bankRoom = () => {
    const T = ST.T; let dep = 0, out = 0;
    for (let i = 0; i < T.H.length; i++) { const h = T.H[i]; if (!h.gone && h.sav > 0) dep += h.sav; }
    for (let i = 0; i < T.BL.length; i++) out += T.BL[i].left;
    return T.bank.cash + 0.8 * dep - out;
  };
  // Asking the bank (R49): the manager weighs who is asking (how he feels about them, whether he trusts them, their family
  // name, whether they are kin or did him a good turn, the drink, their standing) and a roll; a bar of 12, 22 in hard
  // times. A bank run from away (rule 1, or no manager here) weighs only the drink, the standing and the roll. No: a
  // 'loandenied' naming the manager, and a grudge. Returns true or false; X.denied holds the last 'loandenied' (or -1).
  // (X.owes(mgr, p): the manager owes p a favor, read the way hiring reads it.)
  // (The plan's bar was 35, 45 in hard times. Most grown-ups here stand at 10-13 and barely know the manager, so 35 turned
  // down five asks in six and halved the houses bought; tuned to 12 (22 in hard times): about one ask in four is turned
  // down, mostly the drinkers, people with a hard name or a low standing, and people the manager has no use for.)
  const BAR = 12;
  X.denied = -1;
  X.bankAsk = (p, amt, why, cause) => {
    const T = ST.T, C = ST.C, B = T.bank; X.denied = -1;
    const mi = X.bankMgr(), m = mi >= 0 && mi !== p.id ? P(mi) : null, near = m && !B.rule, roll = rnd() * 40;
    const c = cause > 0 && T.ei[cause] ? cause : -1;
    if (X.bankRoom() < amt) { if (c > 0) X.denied = ev('loandenied', m ? [p.id, m.id] : [p.id], { m: 2, c: [c], x: { why: 'nocash', for: why, amt: Math.round(amt) }, f: -2 }); return false; }
    let s = (p.rep - 10) / 2 + roll - (p.drink >= 2 ? 20 : 0);
    if (near) s += ST.aff(m, p) / 2 + (m.r[p.id] ? m.r[p.id][1] : 0) / 3 + ST.famS(p) / 2 + (ST.kin(m, p) ? 25 : 0) + X.owes(m, p) * 10;
    if (s >= (T.econ.rec || ST.WY(C.y).econ < 0 ? BAR + 10 : BAR)) return true;
    // In the town's past only its last ten years keep the turn-downs on record (about a hundred a town otherwise); the
    // grudge is held all the same.
    if (c > 0 && ST.coarse && T.day < T.start - 3653) { if (m) ST.bump1(p, m, -15, -6); return false; }
    if (c > 0) {
      // What told against them, where the town has it: the drink, else the worst their family name is known for.
      const no = p.drink >= 2 && p.why.drinking != null && T.ei[p.why.drinking] ? p.why.drinking : ST.famS(p) < -10 ? ST.famWorst(T, p.bn) : -1;
      const e = X.denied = ev('loandenied', m ? [p.id, m.id] : [p.id], { m: 2, c: [c, no], x: { for: why, amt: Math.round(amt) }, f: -2 });
      if (m) { ST.bump1(p, m, -15, -6); p.why['grudge' + m.id] = e; }
      const h = HH(p); if (h) h.why.denied = e;
    }
    return false;
  };
  // A new bank loan to a household, paid back over n months.
  X.bankLend = (h, p, amt, n, why, e) => {
    const T = ST.T, B = T.bank, b = { i: B.n++, h: h.i, p: p.id, amt: Math.round(amt), left: Math.round(amt), pay: X.amort(amt, n), d: ST.C.day, ev: e > 0 ? e : -1, why: why, late: 0 };
    T.BL.push(b); bankIn(-b.amt); if (e > 0) X.hold(e);
    if (p && why !== 'college') X.askAfter(p, 'bank', e, 1); // (S12-A, D31; a college loan was asked for years ago)
    if (why === 'house') { ST.kset(h, 'pr').pr = b.left; ST.kset(h, 'pay').pay = b.pay; }
    return b;
  };
  ST.mortOf = (h) => { const L = ST.T.BL; for (let i = 0; i < L.length; i++) if (L[i].h === h.i && L[i].why === 'house') return L[i]; return null; };
  // A household's loans end: a house sold or lost pays off what was owed (the sale's money, outside the town's books);
  // a family leaving town takes any other debt with it.
  // took: the bank takes the house for what was owed (it sells it later), so nothing is paid off.
  const bankEnd = ST.bankEnd = (h, only, took) => {
    const T = ST.T; if (!T.BL) return;
    for (let i = T.BL.length - 1; i >= 0; i--) { const b = T.BL[i]; if (b.h !== h.i || (only && b.why !== only)) continue; if (b.why === 'house' && !took) bankIn(b.left); T.BL.splice(i, 1); }
    if (!only || only === 'house') { ST.kset(h, 'pr').pr = 0; ST.kset(h, 'pay').pay = 0; ST.kdel(h, 'under'); }
  };
  // What a household owes the bank this month (X.hhMoney reads it, so the house card and the month agree): the
  // mortgage, and the other loans (taken from the month's spending first). Nothing is paid by a household deep in the
  // red (miss): the bank counts the month as missed.
  const OWE0 = { mort: 0, other: 0, miss: 0 };
  ST.bankOwed = (h) => {
    const L = ST.T.BL; if (!L || !L.length) return OWE0;
    let mort = 0, other = 0, any = 0;
    for (let i = 0; i < L.length; i++) { const b = L[i]; if (b.h !== h.i) continue; any = 1; if (b.why === 'house') { if (h.own && h.mort > 0) mort += b.pay; } else other += Math.min(b.pay, Math.round(b.left * (1 + MR))); }
    if (!any) return OWE0;
    return h.sav < -6000 ? { mort: 0, other: 0, miss: 1 } : { mort: mort, other: other, miss: 0 };
  };
  // After the month's money (households(), sim3.js): what was paid comes off what is owed; a missed month is counted,
  // and three missed house payments put the family on the road to losing the house. A loan the family stops paying for a
  // year is written off. Rent to the bank for a house it holds goes to its tally.
  ST.bankPaid = (h, mo) => {
    const T = ST.T, L = T.BL;
    if (mo.rent && !mo.lord && mo.rb) bankIn(mo.rent);
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i]; if (b.h !== h.i) continue;
      if (b.why === 'house' && !(h.own && h.mort >= 0)) continue;
      if (mo.miss) { b.late++; if (b.why === 'house') { if (mo.m0 > 0) ST.kset(h, 'mort').mort = mo.m0; } else if (b.late >= 12) L.splice(i, 1); continue; }
      if (b.why === 'house' && !mo.mort) continue; // paused while the family is out of the house
      b.late = 0;
      const pay = b.why === 'house' ? b.pay : Math.min(b.pay, Math.round(b.left * (1 + MR)));
      bankIn(pay); b.left = Math.max(0, Math.round(b.left - (pay - b.left * MR)));
      if (b.why === 'house') { if (h.mort <= 0) b.left = 0; ST.kset(h, 'pr').pr = b.left; }
      if (b.left <= 0) { L.splice(i, 1); if (b.why === 'house') { ST.kset(h, 'pr').pr = 0; ST.kset(h, 'pay').pay = 0; ST.kset(h, 'mort').mort = 0; ST.kdel(h, 'under'); } }
    }
    if (h.pr > 0) underwater(h);
  };
  // Months behind on the house (households() takes the house after three).
  ST.behind = (h) => { const b = h.pr > 0 ? ST.mortOf(h) : null; return b ? b.late : 0; };
  // Owing more on the house than it is worth (once a family): after layoffs at the mill, or because of when they bought.
  function underwater(h) {
    const T = ST.T, pl = h.pl >= 0 ? T.L[h.pl] : null; if (!pl || pl.k !== 'home') return;
    if (X.value(pl) >= h.pr) { if (h.under) ST.kdel(h, 'under'); return; }
    if (h.under) return; ST.kset(h, 'under').under = 1;
    if (h.why.under != null || (ST.coarse && T.day < T.start - 3653)) return; // (the past keeps only its last ten years' on record)
    const ad = ST.adults(h); if (!ad.length) return;
    let c = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - 730; i--) if (T.E[i].k === 'layoffs' || T.E[i].k === 'millclosed') { c = T.E[i].i; break; }
    if (c < 0) { const b = ST.mortOf(h); c = b && b.ev > 0 && T.ei[b.ev] ? b.ev : -1; }
    if (c > 0) h.why.under = ev('underwater', ad.map((p) => p.id).slice(0, 2), { m: 2, c: [c], p: pl.i, x: { owe: Math.round(h.pr), worth: X.value(pl) }, f: -2 });
  }
  // The latest event the town keeps about someone in the household (looking back at most 3,000 events).
  const lastHH = (T, h) => { for (let i = T.E.length - 1, n = 0; i >= 0 && n < 3000; i--, n++) { const e = T.E[i]; if ((e.m >= 2 || e.keep) && e.w.some((id) => h.m.indexOf(id) >= 0)) return e.i; } return -1; };
  // Why a family wants a place of its own (S3 review: a turn-down cited whatever the family did last, a birth or getting
  // sober): the latest wedding, baby, new job, arrival or move of their own, else their last kept event.
  const WANTK = { wedding: 1, birth: 1, hired: 1, promoted: 1, arrived: 1, movedout: 1, returned: 1, engaged: 1 };
  const wantHH = (T, h) => { for (let i = T.E.length - 1, n = 0; i >= 0 && n < 3000; i--, n++) { const e = T.E[i]; if (WANTK[e.k] && e.w.some((id) => h.m.indexOf(id) >= 0)) return e.i; } return lastHH(T, h); };

  // Who the rent goes to (R48): the household that owns the house, if it is still here; else the bank (-2). The
  // apartments and the trailer park belong to owners from away (-1).
  X.lordOf = (l) => {
    if (l.k !== 'home') return -1;
    const T = ST.T, o = l.lord; return o != null && o >= 0 && T.H[o] && !T.H[o].gone ? o : -2;
  };
  ST.lordHH = (l, h) => { const o = X.lordOf(l); return o >= 0 && o !== h.i ? ST.T.H[o] : null; };
  // A household ends (ST.dissolve): the houses it rented out go to a son or daughter here with a home of their own,
  // else to the bank.
  ST.lordGone = (h) => {
    const T = ST.T; bankEnd(h);
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (l.lord !== h.i) continue;
      // (a burned-out house is a lot until it is rebuilt, and keeps its landlord: the bank's, S7-B; it had kept a gone one)
      if (l.k !== 'home') { ST.kset(l, 'lord').lord = -2; ST.kdel(l, 'lp'); continue; }
      const lp = l.lp != null ? P(l.lp) : null, kid = lp ? lp.kids.map(P).find((k) => k && here(k) && HH(k) && !HH(k).gone && HH(k) !== h && age(k) >= 21) : null;
      if (kid) { ST.kset(l, 'lord').lord = kid.hh; ST.kset(l, 'lp').lp = kid.id; } else { ST.kset(l, 'lord').lord = -2; ST.kdel(l, 'lp'); }
    }
  };
  // How a family weighs an empty house (I35): near their nearest family here (a point for every 50) and their work (for
  // every 80), about what they can manage, and a roll of up to 3 (one per house; the best is taken). With no family here
  // and no job yet, the cheapest. ST.vacantNear: the family member within 250 of it (the same end of town), or -1.
  const mid = (l) => [l.x + l.w / 2, l.y + l.h / 2];
  const dist = (a, b) => { const x = mid(a), y = mid(b); return Math.hypot(x[0] - y[0], x[1] - y[1]); };
  ST.homeScore = (c, who, sav, work) => {
    const T = ST.T, kin = [];
    if (who) who.pa.concat(who.kids, ST.sibs(who)).forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q.hh >= 0 && q.hh !== who.hh && T.H[q.hh].pl >= 0) kin.push(q); });
    if (who && who.hh >= 0 && who.pa.some((id) => id >= 0 && P(id).hh === who.hh) && HH(who).pl >= 0) who.pa.forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q.hh === who.hh) kin.push(q); });
    const wl = work || (who && who.job ? T.L[who.job.pl] : null), money = sav != null ? Math.max(0, sav) : who && HH(who) ? Math.max(0, HH(who).sav) : 0;
    const want = 22000 + money * 1.5;
    let best = null, bv = -1e9, bk = null;
    // (S3-C, R51: someone born here won't take a house with a dark mark while another will do; the roll is still made.)
    const skip = who && who.nat && ST.localSkip && c.some((l) => !ST.localSkip(who, l));
    for (let i = 0; i < c.length; i++) {
      const l = c[i], v = X.value(l), r = rnd() * 3;
      if (skip && ST.localSkip(who, l)) continue;
      let s, nk = null;
      if (!kin.length && !wl) s = -v / 5000 + r;
      else {
        let dk = 1e9; for (let j = 0; j < kin.length; j++) { const d = dist(l, T.L[T.H[kin[j].hh].pl]); if (d < dk) { dk = d; nk = kin[j]; } }
        s = (kin.length ? -dk / 50 : 0) - (wl ? dist(l, wl) / 80 : 0) - Math.abs(v - want) / 8000 + r;
        if (dk > 250) nk = null; // (S3 review: 100 on a map 1,400 wide was the house next door; 250 is the same end of town)
      }
      if (s > bv) { bv = s; best = l; bk = nk; }
    }
    ST.vacantNear = bk ? bk.id : -1;
    return best;
  };
  // A house this family could buy: empty, a fifth down in the bank, and not one a landlord keeps for renting (one that has stood empty
  // a year is sold).
  const canBuy = (T, h, l) => l.k === 'home' && !l.hh.length && !l.ab && !l.hold && !(l.lp != null && X.lordOf(l) >= 0 && !(l.v && T.day - l.v > 365)) && h.sav > X.value(l) * 0.2 + 3000;
  // The one a family with a plan sets its heart on (S23-A), or a lot to build on, or null; and why it wants a place.
  ST.homeWant = (h, head) => { const T = ST.T, c = []; for (let i = 0; i < T.L.length; i++) if (canBuy(T, h, T.L[i])) c.push(T.L[i]); return c.length ? ST.homeScore(c, head, h.sav) : ST.emptyLot('res'); };
  ST.wantHH = (T, h) => wantHH(T, h);
  // A place of their own (households(), sim3.js; 12% of months for a renting family with money put by): an empty house
  // at what it is worth today (X.value), a fifth down and the rest from the bank over 20 years; else a lot to build on.
  // (The plan said 15 years; at 15 only a third of the owners still owed anything, and the bank held 34 loans on seed 7,
  // under the 40-140 the plan asks for. Twenty years, and the insurance and upkeep tuned to keep the cost near 520.)
  // The money goes to whoever owns the empty house (a family still here, or the bank). Returns true if they moved.
  // (pl: bought through a plan, S23-A: the bank has said yes already, pl.lot is the house they had their eye on, and pl.fin(lot) writes
  // the plan's last step down.)
  ST.buyHome = (h, ad, pl) => {
    const T = ST.T, C = ST.C, head = ad[0], c = [];
    const g = pl ? 0 : 1; if (g && h.why.denied != null && T.ei[h.why.denied] && C.day - T.ei[h.why.denied].d < 365) return false;
    for (let i = 0; i < T.L.length; i++) if (canBuy(T, h, T.L[i])) c.push(T.L[i]);
    // A family renting a house from the bank may buy that one (half the time), and stay put.
    const cur = h.pl >= 0 ? T.L[h.pl] : null, stay = cur && cur.k === 'home' && X.lordOf(cur) === -2 && h.sav > X.value(cur) * 0.2 + 3000 && ch(0.5);
    let home = pl && pl.lot >= 0 && c.indexOf(T.L[pl.lot]) >= 0 ? T.L[pl.lot] : stay ? cur : c.length ? ST.homeScore(c, head, h.sav) : null, lot = null, price;
    if (home) price = X.value(home);
    else {
      // Creek-side lots are cheap because of the water. Before there is a levee only some will risk it.
      lot = ST.emptyLot('res') || (T.flags.levee || ch(0.3) ? ST.emptyLot('creek') : null); if (!lot) return false;
      price = X.value({ cd: 95, st: lot.st, z: lot.z });
      if (h.sav <= price * 0.2 + 3000) return false;
    }
    const down = Math.round(price * 0.2), loan = price - down, why = g ? wantHH(T, h) : -1;
    if (g && !X.bankAsk(head, loan, 'house', why)) return false;
    const pe = g ? -1 : pl.fin(home || lot);
    if (home) {
      const was = home.was.length ? home.was[home.was.length - 1] : '', sell = ST.lordHH(home, h), rb = !sell;
      ST.settle(h, home); h.own = 1; home.own = h.i; ST.kdel(home, 'lord'); ST.kdel(home, 'lp');
      if (sell) { ST.mv('h', h, 'h', sell, down, 'downpay'); ST.mv('in', null, 'h', sell, loan, 'housesale'); } else { ST.mv('h', h, 'out', null, down, 'downpay'); if (rb) bankIn(price); }
      ST.kset(h, 'mort').mort = 240; const x = sell ? { was: was, price: price, from: sell.i } : { was: was, price: price }; if (home === cur) x.rent = 1;
      const e = ev('boughthome', ad.map((p) => p.id), { m: 2, p: home.i, c: [pe], x: x, f: 2 });
      X.bankLend(h, head, loan, 240, 'house', e); if (home !== cur) ST.welcome(h, e);
    } else {
      ST.buildHome(h, lot); ST.mv('h', h, 'out', null, down, 'build');
      ST.kset(h, 'mort').mort = 240; const e = ev('builthome', ad.map((p) => p.id), { m: 2, p: lot.i, c: [pe], x: { price: price }, f: 3 });
      X.bankLend(h, head, loan, 240, 'house', e); ST.welcome(h, e);
    }
    return true;
  };
  // Buying a house to rent out (R48, monthly): a family with plenty put by (10,000 more than the house costs), whose
  // head runs a business or is out to get ahead, buys the cheapest empty house. About one family in 33 a month of those.
  // (The plan said 30,000 and 1.2 times the house: savings past 60,000 are halved each month, so almost nobody ever had it.)
  ST.hook('hh', (h) => {
    const T = ST.T;
    if (h.sav < 35000 || !h.own || h.tmp || h.blow != null) return;
    const ad = ST.adults(h), head = ad[0]; if (!head || !((head.job && head.job.role === 'owner') || head.t[TR.amb] > 60) || age(head) > 75) return;
    if (!ch(0.03)) return;
    let best = null, bv = 1e9;
    // (Never another landlord's rental, or one bought to rent in the last two years: a house is not passed from landlord
    // to landlord month after month. A family selling the house it moved out of is paid; else the bank is.)
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k !== 'home' || l.hh.length || l.ab || l.hold || X.lordOf(l) === h.i || (l.lp != null && X.lordOf(l) >= 0) || (l.sold && T.day - l.sold < 730)) continue; const v = X.value(l); if (v < bv) { bv = v; best = l; } }
    if (!best || h.sav <= 10000 + bv) return;
    const cz = [h.why.windfall, head.why.biz, lastHH(T, h)].find((x) => x != null && x > 0 && T.ei[x]); if (!cz) return;
    const sell = ST.lordHH(best, h), sp = sell ? ST.adults(sell)[0] : null;
    if (sell) ST.mv('h', h, 'h', sell, bv, 'boughtrent'); else { ST.mv('h', h, 'out', null, bv, 'boughtrent'); bankIn(bv); }
    ST.kset(best, 'lord').lord = h.i; ST.kset(best, 'lp').lp = head.id; ST.kset(best, 'ow').ow = h.i; ST.kdel(best, 'sale'); ST.kset(best, 'sold').sold = T.day;
    const x = { st: best.st, amt: bv }; if (sp) x.from = sp.id; else x.bank = 1;
    ev('boughtrent', [head.id], { m: 2, c: [cz], p: best.i, x: x, f: 1 });
  });
  // A college graduate's loan (R36, graduation in sim3.js) waits on them (p.cl) until they have a home of their own here.
  ST.hook('hh', (h) => {
    for (let i = 0; i < h.m.length; i++) {
      const p = P(h.m[i]); if (!p.cl || age(p) < 18 || !here(p)) continue;
      if (p.pa.some((id) => id >= 0 && P(id).hh === h.i)) continue; // still at home
      X.bankLend(h, p, p.cl, 120, 'college', -1); bankIn(p.cl); p.cl = 0; // (the bank lent it when they left: no new money)
    }
  });
  // Turned out of the house by a landlord in town (R48): the landlord is named, and the family holds it against them.
  ST.evict = (h, lh, ad) => {
    const T = ST.T, pl = T.L[h.pl], lord = ST.adults(lh)[0];
    const e = ev('evicted', [ad[0].id, lord.id], { m: 3, c: [h.why.broke], p: pl.i, x: { st: pl.st }, f: -3 });
    ad.forEach((p) => { ST.bump1(p, lord, -30, -20); p.why['grudge' + lord.id] = e; p.evb = lh.i; ST.never(p, lord, 'evicted', e); });
    h.m.forEach((id) => { const p = P(id); if (p.evb < 0) p.evb = lh.i; });
    return e;
  };
  // At the polls (X.voteScore, sim4.js): renting from a candidate's family costs them 8 points; having been put out of
  // a house by them, 15.
  ST.lordPts = (v, c) => {
    if (c.hh < 0) return 0;
    if (v.evb >= 0 && v.evb === c.hh) return -15;
    const vh = HH(v); return vh && !vh.own && vh.pl >= 0 && X.lordOf(ST.T.L[vh.pl]) === c.hh ? -8 : 0;
  };
  // Houses a family owns and rents out (or holds empty), for the person page: [street, ...].
  ST.rentals = (h) => { const T = ST.T, out = []; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && l.lord === h.i && l.own !== h.i && X.lordOf(l) === h.i) out.push(l); } return out; };
  // A shop's loan from the bank: at the start, or to carry it through a bad stretch. The money goes into the till; the
  // owner's household pays it back over five years (a T.BL entry, why 'shop'). Returns true if the bank said yes.
  ST.saidNo = (b) => b.nol > 0 && ST.C.day - b.nol < 1096;
  ST.shopOwed = (h) => { let n = 0; const L = ST.T.BL; for (let i = 0; i < L.length; i++) if (L[i].h === h.i && L[i].why === 'shop') n += L[i].left; return n; };
  // (Told no, an owner doesn't go back over the same shop for three years: b.nol. last: with the doors about to close they ask all the same.)
  ST.shopLoan = (p, pl, amt, cause, last, yes) => { // (yes: the bank said so before the doors opened, S23-A)
    const h = HH(p), b = pl.biz; if (!h || !(amt >= 500) || (!last && !yes && ST.saidNo(b))) return false; if (!yes && !X.bankAsk(p, amt, 'shop', cause)) { ST.kset(b, 'nol').nol = ST.C.day; return false; }
    const mi = X.bankMgr(), e = mi >= 0 && mi !== p.id && cause > 0 && ST.T.ei[cause] ? ev('loan', [mi, p.id], { m: 2, c: [cause], p: pl.i, x: { amt: amt, bank: 1 } }) : -1;
    ST.mv('in', null, 'b', pl, amt, 'bankloan'); X.bankLend(h, p, amt, 60, 'shop', e);
    return true;
  };

  // Going to college (R36, graduation in sim3.js): 4,000 a year for four years. The parents pay up to 30% of what they
  // have; the rest is a loan from the bank, kept on the graduate (p.cl) until they have a home of their own here.
  // Turned down, half stay (they look for work here or leave for the city); the rest go anyway and work their way
  // through. Returns true if they left for college.
  ST.collegeGo = (p, h, e, pr) => {
    const cost = 16000, pay = h && h.sav > 0 ? Math.round(Math.min(h.sav * 0.3, cost)) : 0, loan = cost - pay;
    const ok = loan > 0 ? X.bankAsk(p, loan, 'college', e) : true, no = loan > 0 ? X.denied : -1; // (with no loan asked for, it was still whoever the bank turned down last: a reopened town cited nothing, S22-C)
    if (!ok && ch(0.5)) return false;
    if (pay) ST.mv('h', h, 'out', null, pay, 'college');
    const le = ST.leave1(p, 'college', [e].concat(no > 0 ? [no] : [], pr > 0 ? [pr] : []), 1, 1380 + ri(60)); // (pr: a parent's regret, S7-A)
    if (ok && loan > 0) { p.cl = loan; bankIn(-loan); const x = ST.T.ei[le]; if (x) x.x.loan = loan; }
    return true;
  };

  // ---------- S3-C: houses wear out (R50), houses with a past (R51), streets (R53), the creek (R56) ----------
  // The simulation reads this. Any change here changes towns: raise ST.SIM.
  const cdOf = (l) => (l.cd == null ? 60 : l.cd);
  // A fire at a house (sim3.js fire()): the house is picked with one roll, the more run-down the likelier (101 - cd,
  // so a house just fixed up can still burn). The town's fires come as often as before.
  // (S3 review: weighted by the square, so a house at 30 is four times as likely as one at 65; the plain 100 - cd hardly
  // told them apart. S15-A: a house getting by on space heaters, or on wiring over 40 years old, a little more: ST.fireLean.)
  const fw = (l) => { const v = 101 - cdOf(l); return v * v * ST.fireLean(l); };
  ST.firePick = (homes) => {
    if (!homes.length) return null;
    let tot = 0; for (let i = 0; i < homes.length; i++) tot += fw(homes[i]);
    let r = rnd() * tot;
    for (let i = 0; i < homes.length; i++) { r -= fw(homes[i]); if (r < 0) return homes[i]; }
    return homes[homes.length - 1];
  };
  // Heat in the three cold months (X.hhMoney, sim4.js): 60 a month and 2 more for every point the house is run down.
  // It comes out of the month's spending first (S3-B's rule), then out of savings.
  ST.heatBill = (pl, day) => {
    if (!pl || (pl.k !== 'home' && pl.k !== 'farm' && pl.k !== 'trailer')) return 0;
    const m = ST.ymd(day).m; return m === 11 || m <= 1 ? 60 + (100 - cdOf(pl)) * 2 : 0;
  };
  // An owner over 75 with little money and no hands for it (house(), sim4.js): a son or daughter, else a neighbour, who
  // is good with wood does the work ('help', a favor owed), or nobody does.
  ST.oldFix = (h, pl, ad) => {
    const T = ST.T, ok = (q) => q && here(q) && q.hh !== h.i && q.hb && q.hb.wood > 40 && age(q) >= 18 && age(q) < 70;
    let o = null;
    for (let i = 0; i < ad.kids.length; i++) { const k = P(ad.kids[i]); if (ok(k) && (!o || k.hb.wood > o.hb.wood)) o = k; }
    if (!o) { const nb = ST.nbAdults(ad); for (let i = 0; i < nb.length; i++) if (ok(nb[i]) && (!o || nb[i].hb.wood > o.hb.wood)) o = nb[i]; }
    if (!o) return false;
    // (It cites the widowing, else the household's last kept event: a house let go has a reason on record.)
    const cz = ad.wid != null && P(ad.wid) && T.ei[P(ad.wid).dEv] ? P(ad.wid).dEv : lastHH(T, h); if (!(cz > 0)) return false;
    const e = ev('help', [o.id, ad.id], { m: 1, p: pl.i, c: [cz], x: { k: 'house' } });
    X.owe(o, ad, e);
    return o; // (who, kept with the part: S15-B, sim17.js)
  };
  // The house gets away from them (cd under 15, the owner over 75): written down once, citing the widowing or the
  // family's last kept event, and a son or daughter takes them in (the move-in of sim2.js, citing it).
  ST.rundown = (h, pl, ad) => {
    const T = ST.T; if (h.why.rundown != null) return;
    const w = ad.wid != null && P(ad.wid) && T.ei[P(ad.wid).dEv] ? P(ad.wid).dEv : lastHH(T, h); if (!(w > 0)) return;
    const e = h.why.rundown = ev('rundown', [ad.id], { m: 1, p: pl.i, c: [w], x: { st: pl.st } });
    const k = ad.kids.map(P).filter((c) => c && here(c) && HH(c) && c.hh !== h.i && !HH(c).tmp)[0];
    if (k && h.m.every((id) => age(P(id)) >= 18)) { const kh = HH(k); ST.moveInWith(h, kh, ad, k, [e]); kh.ten += 10; }
  };
  // Two or more houses under 30 on one street: someone who likes things kept up (trad over 60) living there takes it
  // to the council ('eyesore'; the issue knows its street and who raised it). Once a year. (The plan said three under
  // 25; with most owners keeping their houses up, that never happened in 900 town-years.)
  function eyesore(T) {
    const c = T.council; if (c.issues.some((i) => i.k === 'eyesore') || T.flags.eyesore || (c.rest && c.rest.eyesore > T.day)) return;
    const by = {};
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && l.cd != null && l.cd < 30) (by[l.st] = by[l.st] || []).push(l); }
    for (const st in by) {
      if (by[st].length < 2) continue;
      let who = null;
      for (let i = 0; i < T.live.length; i++) { const p = T.P[T.live[i]], h = HH(p); if (!h || h.pl < 0 || age(p) < 18 || p.t[TR.trad] <= 60) continue; const l = T.L[h.pl]; if (l.k !== 'home' || l.st !== st || by[st].indexOf(l) >= 0) continue; if (!who || p.t[TR.trad] > who.t[TR.trad]) who = p; }
      if (!who) continue;
      let cz = -1; by[st].forEach((l) => { l.hh.forEach((hi) => { const w = T.H[hi].why.rundown; if (w != null && T.ei[w] && w > cz) cz = w; }); });
      ST.raise('eyesore', cz);
      const is = c.issues.find((i) => i.k === 'eyesore'); if (is) { is.st = st; is.by = who.id; }
      return;
    }
  }
  // The council orders the run-down houses on the street fixed: owners with the money do it; the rest can't.
  function eyesoreDone(is) {
    const T = ST.T, hw = ST.firstLot('hardware');
    for (let i = 0; i < T.L.length; i++) {
      const l = T.L[i]; if (l.k !== 'home' || l.st !== is.st || !(l.cd < 30) || !l.hh.length) continue;
      const h = T.H[l.hh[0]];
      if (h.sav > 4000) { ST.mv('h', h, 'out', null, 2500, 'repairs'); if (hw && hw.biz && !hw.biz.closed) { ST.mv('in', null, 'b', hw, 1125, 'repairs'); X.shopIn(hw, 1125); } ST.houseRedo(l, 2); }
      else h.ten = clamp(h.ten + 10, 0, 100);
    }
    ST.todo(ST.C.day + 1800, 'unflag', { flag: 'eyesore' });
  }

  // ---- Houses with a past (R51): l.mk, up to 6 [kind, event, day, who], and l.wy, up to 8 [surname, from, to].
  // A killing, a fire, a foreclosure, a flood on the creek side, and the death of someone under 50 at home leave a mark
  // on the house (the event is kept). A killing or a death there is a dark mark: the house is worth up to 30% less for
  // 25 years, people born here won't buy it, and a family from away who moves in hears about it from next door.
  const DARK = { killing: 0.3, death: 0.15 };
  const AWAYC = /wreck|crash|mill|fight|war|fire|tornado|flood|storm|road|Route|bar/i;
  const addMark = (l, k, id, who) => {
    const mk = l.mk || (ST.kset(l, 'mk').mk = []);
    mk.push([k, id, ST.C.day, who]);
    if (mk.length > 6) { let lo = 0; for (let i = 0; i < mk.length; i++) if (!DARK[mk[i][0]] && mk[i][0] !== 'heights') { lo = i; break; } mk.splice(lo, 1); }
  };
  ST.hook('ev', (e) => {
    const k = e.k; if (k !== 'killing' && k !== 'death' && k !== 'fire' && k !== 'foreclosed' && k !== 'flood') return;
    const T = ST.T;
    if (k === 'flood') {
      for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k !== 'home' || l.z !== 'creek' || !l.hh.length) continue; const last = (l.mk || []).filter((m) => m[0] === 'flood').pop(); if (last && T.day - last[2] < 3653) continue; addMark(l, 'flood', e.i, -1); e.keep = 1; }
      return;
    }
    let l = e.p != null && e.p >= 0 ? T.L[e.p] : null, who = e.w.length ? e.w[0] : -1;
    if (k === 'death') { const p = T.P[e.w[0]], x = e.x || {}; if (!p || p.aw || !(x.a < 50) || AWAYC.test(x.c || '')) return; const h = p.hh >= 0 ? T.H[p.hh] : null; l = h && h.pl >= 0 && !h.tmp ? T.L[h.pl] : null; }
    if (k === 'killing') who = e.w.length > 1 ? e.w[1] : -1;
    if (!l || l.k !== 'home') return;
    addMark(l, k, e.i, who); e.keep = 1;
  });
  // The darkest mark of the last 25 years (as a share off the house's worth), and that mark.
  ST.darkMark = (l) => {
    const mk = l && l.mk; if (!mk) return null;
    let best = null, bv = 0;
    for (let i = 0; i < mk.length; i++) { const d = DARK[mk[i][0]]; if (!d) continue; const y = (ST.T.day - mk[i][2]) / 365.25; if (y >= 25) continue; const v = d * (1 - y / 25); if (v > bv) { bv = v; best = mk[i]; } }
    return best ? { off: bv, mk: best } : null;
  };
  // What a house is worth (X.value, sim4.js) after its marks and its street: a dark mark takes up to 30% off, a street
  // under 30 another 10%, and each part broken and left (S15-A) 3%.
  ST.valueF = (l) => {
    const T = ST.T, s = T.sts && l.st ? T.sts[l.st] : null, d = l.mk ? ST.darkMark(l) : null;
    return (s && s.cd < 30 ? 0.9 : 1) * (l.br ? 1 - 0.03 * Math.min(4, l.br.length) : 1) /* (parts broken and left, S15-A) */ * (l.fl ? ST.floodF(l) : 1) * (d ? 1 - Math.min(0.3, d.off) : 1);
  };
  // Children growing up in a house leave pencil marks on a doorframe: one mark a family, with every child counted on it.
  const bornLn = (p) => p.bn || p.ln;
  function heights(T) {
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i]; if (h.gone || h.pl < 0 || h.tmp || !h.m.length) continue;
      const l = T.L[h.pl]; if (l.k !== 'home') continue;
      for (let j = 0; j < h.m.length; j++) {
        const c = P(h.m[j]), a = age(c); if (a < 3 || a >= 16) continue;
        const mk = l.mk || (ST.kset(l, 'mk').mk = []);
        let m = null; for (let n = 0; n < mk.length; n++) if (mk[n][0] === 'heights' && P(mk[n][3][0]) && bornLn(P(mk[n][3][0])) === bornLn(c)) { m = mk[n]; break; } // (by the name they were born with: a daughter who married is still one of these children)
        if (!m) addMark(l, 'heights', -1, [c.id]);
        else if (m[3].indexOf(c.id) < 0 && m[3].length < 8) m[3].push(c.id);
      }
      if (l.mk && !l.mk.length) ST.kdel(l, 'mk');
    }
  }
  // The years a family's marks cover: from the first child at 3 to the last at 15 or the day the family left.
  // The family is named by the first child's birth surname, not a married daughter's new one.
  ST.heightYears = (l, m) => {
    const kids = m[3].map(P).filter((x) => x); if (!kids.length) return null;
    const ln = bornLn(kids[0]), ws = (l.wy || []).filter((w) => w[0] === ln), stay = ws.filter((w) => w[2] > 0).pop(), end = stay ? stay[2] : ST.T.day;
    // (S3 review: never before the family moved in, or before the house was built.)
    const st = ws.length ? ws[ws.length - 1][1] : -1, from = Math.max(st > 0 ? ST.year(st) : 0, l.b ? ST.year(l.b) : 0);
    let y0 = 1e9, y1 = 0; kids.forEach((c) => { y0 = Math.min(y0, ST.year(c.b) + 3); y1 = Math.max(y1, Math.min(ST.year(c.b) + 15, ST.year(end))); });
    y0 = Math.max(y0, from);
    return { ln: ln, y0: y0, y1: Math.max(y0, y1) };
  };
  // Moving in (wrapping ST.welcome, sim5.js, on its first call for a family new to the house): a family from away in a
  // house with a dark mark hears about it from next door ('house', a story with a neighbour as the first to know); and
  // the new family may find the last family's pencil marks on the kitchen doorframe ('heightmarks'), and keep them
  // (trad over 50) or paint over them.
  const welcome0 = ST.welcome;
  ST.welcome = (h, cause, rate) => {
    const r = welcome0(h, cause, rate);
    if (rate == null && cause > 0) moveIn(h, cause);
    return r;
  };
  function moveIn(h, cause) {
    const T = ST.T, l = h.pl >= 0 ? T.L[h.pl] : null; if (!l || l.k !== 'home' || !l.mk) return;
    const ad = ST.adults(h), head = ad[0]; if (!head) return;
    const ce = T.ei[cause], dk = ST.darkMark(l);
    if (ce && ce.k === 'arrived' && dk && T.ei[dk.mk[1]]) {
      const nb = ST.nbAdults(head).filter((q) => q.hh !== h.i); let o = null; for (let i = 0; i < nb.length; i++) if (!o || nb[i].t[TR.nosy] > o.t[TR.nosy]) o = nb[i];
      if (o) ST.rumor('house', [head.id], dk.mk[1], [o.id], { pl: l.i, mk: dk.mk[0] });
    }
    const hm = l.mk.find((m) => m[0] === 'heights' && P(m[3][0]) && P(m[3][0]).ln !== head.ln && h.m.indexOf(m[3][0]) < 0);
    if (!hm || !ch(0.6)) return;
    const y = ST.heightYears(l, hm); if (!y) return;
    const kept = head.t[TR.trad] > 50;
    ev('heightmarks', [head.id], { m: 1, p: l.i, c: [cause], x: { ln: y.ln, y0: y.y0, y1: y.y1, kept: kept ? 1 : 0 } });
    if (!kept) { l.mk.splice(l.mk.indexOf(hm), 1); if (!l.mk.length) ST.kdel(l, 'mk'); }
  }
  // A house a family has left: its stay ends on the day the house stood empty (each month), and people born here who
  // are buying won't take a house with a dark mark (ST.buyHome).
  ST.wyClose = (l) => { const w = l.wy; if (w && w.length && w[w.length - 1][2] === 0) w[w.length - 1][2] = ST.C.day; };
  ST.localSkip = (who, l) => !!(who && who.nat && l.mk && ST.darkMark(l));

  // ---- Streets (R53): T.sts = { street: { cd 0-100, fix: the day it was last repaved } }.
  // Every street on the map, the county road too; a new street comes in new.
  const COUNTY = 'the county road';
  const stsFill = (T) => {
    if (!T.sts) T.sts = {};
    for (let i = 0; i < T.L.length; i++) { const st = T.L[i].st; if (st && !T.sts[st]) T.sts[st] = { cd: (T.roads || []).some((r) => r.n === st) ? 95 : 70, fix: 0 }; } // (a street new since last year comes in new)
  };
  ST.stCd = (st) => { const s = ST.T.sts && ST.T.sts[st]; return s ? s.cd : 70; };
  // Once a year the streets wear: 6 points; Creek Rd 10 more after a flood that year; Mill Rd 4 more while the mill
  // runs over its usual orders. The county keeps its own road up (it sends a crew when it falls under 25).
  function streetsYear(T) {
    stsFill(T);
    const ml = T.L[T.millId], busy = ml && ml.biz && !ml.biz.closed && ml.biz.ord > 100, flood = T.lastFlood && T.day - T.lastFlood < 366;
    for (const st in T.sts) {
      const s = T.sts[st];
      s.cd = Math.max(0, s.cd - 6 - (st === 'Creek Rd' && flood ? 10 : 0) - (st === 'Mill Rd' && busy ? 4 : 0));
      if (st === COUNTY && s.cd < 25) { s.cd = 90; s.fix = T.day; } // the county's crew, not the town's money or news
    }
  }
  // The town repaves one street a year when the budget allows (budgetYear, sim4.js, after its 'budget' event): the
  // worst, where a council member living on it counts 25 points, ranked once. Returns the 'repaved' event or -1.
  ST.repave = (cause) => {
    const T = ST.T, B = T.bud; stsFill(T);
    if (!(cause > 0) || !T.ei[cause] || B.cash < 25000) return -1;
    const live = {}; T.council.seats.forEach((id) => { const p = P(id), h = p && HH(p); if (h && h.pl >= 0) (live[T.L[h.pl].st] = live[T.L[h.pl].st] || []).push(id); });
    const c = Object.keys(T.sts).filter((st) => st !== COUNTY && T.sts[st].cd < 60 && !(T.roads || []).some((r) => r.n === st && r.o > T.day));
    if (!c.length) return -1;
    // (S4-A, D97: each pothole open on a street adds 10 points; repaving fills them in.)
    const nph = (x) => (T.sts[x].ph ? T.sts[x].ph.length : 0), anyph = c.some((x) => nph(x) > 0);
    const st = X.ranked(c, (x) => 100 - T.sts[x].cd + 25 * (live[x] || []).length + 10 * nph(x), 10)[0], amt = 7000, ph = nph(st);
    ST.mv('t', null, 'out', null, amt, 'repave');
    T.sts[st].cd = 95; T.sts[st].fix = T.day; if (T.sts[st].ph) T.sts[st].ph = null;
    // (In the town's past only its last ten years keep the repaving on record: a kept event a year, and the budget it
    // cites, for sixty years. The street's last repaving is kept on the street all the same.)
    if (ST.coarse && T.day < T.start - 3653) return -1;
    // (x.nw: a street a council member lives on was done ahead of a worse one.)
    const x = { st: st, amt: amt }; if ((live[st] || []).length && c.some((o) => T.sts[o].cd < T.sts[st].cd && o !== st)) x.nw = 1;
    if (anyph) { x.pa = 1; if (ph) x.ph = ph; }
    return (T.sts[st].ev = ev('repaved', live[st] || [], { m: 2, c: [cause], x: x }));
  };
  // At the polls (X.voteScore): a voter on a street under 30 holds it against a council member whose own street was
  // repaved in the last four years (6 points).
  ST.streetPts = (v, c) => {
    const T = ST.T; if (!T.sts || T.council.seats.indexOf(c.id) < 0) return 0;
    const vh = HH(v), ch2 = HH(c); if (!vh || !ch2 || vh.pl < 0 || ch2.pl < 0) return 0;
    const vs = T.sts[T.L[vh.pl].st], cs = T.sts[T.L[ch2.pl].st];
    return vs && cs && vs !== cs && vs.cd < 30 && cs.fix && T.day - cs.fix < 1461 ? -6 : 0;
  };

  // ---- The creek below the mill (R56): b.dirt on the mill, T.creekIll (up to 12 cancer diagnoses on the creek side).
  // A company-owned mill running over its usual orders dumps into the creek: 1 to 3 points a month by the age of its machines (106 and not 110 since S22-A, whose orders swing less). Over 60, now and then the fish
  // die ('fishkill', citing the company's purchase or the mill's expansion).
  // (S3 review: the plan's fallback, orders over 110, now holds for a mill run from here too: a company bought the mill
  // in almost no town, so the creek never fouled. The cause is the company's purchase, else the mill's last expansion,
  // else the last time it went back to full weeks. With the orders back under 100 the creek clears a point a month.)
  ST.millDirt = (pl, b) => {
    const T = ST.T;
    if (b.ord > (T.flags.millCorp ? 100 : 106)) {
      ST.kset(b, 'dirt').dirt = Math.min(100, (b.dirt || 0) + ST.lineDirt(b)); // (old machines foul it faster, S22-A)
      if (!(b.dev > 0) || !T.ei[b.dev]) { ST.kset(b, 'dev').dev = T.flags.millCorp && T.ei[T.flags.millCorp] ? T.flags.millCorp : [lastAt(pl, 'expand'), lastAt(pl, 'fullweeks')].find((x) => x > 0) || -1; if (b.dev > 0) X.hold(b.dev); }
    } else if (b.dirt && b.ord < 100) ST.kset(b, 'dirt').dirt = Math.max(0, b.dirt - 1);
    if ((b.dirt || 0) > 60 && b.dev > 0 && T.ei[b.dev] && ch(ST.TEST.fish || 1 / 24)) ev('fishkill', [], { m: 3, p: pl.i, c: [b.dev], x: { d: b.dirt } });
  };
  const lastAt = (pl, k) => { const T = ST.T; for (let i = T.E.length - 1; i >= 0; i--) if (T.E[i].k === k && T.E[i].p === pl.i) return T.E[i].i; return -1; };
  const creekSide = (p) => { const h = HH(p), l = h && h.pl >= 0 ? ST.T.L[h.pl] : null; return !!(l && l.z === 'creek'); };
  // The illness (health(), sim2.js): on the creek side, cancer is likelier the dirtier the creek (one roll as before).
  // (S3 review: the plan's 1 + dirt/100 gave about one creek-side cancer a town in 60 years, so the council never heard
  // of it. The weight is 1 + dirt/30, and ST.creekRisk makes falling ill at all up to three times as likely there.)
  const millDirtNow = () => { const T = ST.T, ml = T.L[T.millId]; return ml && ml.biz && !ml.biz.closed ? ml.biz.dirt || 0 : 0; };
  ST.creekRisk = (p) => { const d = millDirtNow(); return d && creekSide(p) ? 1 + d / 50 : 1; };
  ST.illPick = (p) => {
    const d = millDirtNow();
    if (!d || !creekSide(p)) return ST.pick(D.ILLS);
    const w0 = 1 + d / 30, tot = w0 + D.ILLS.length - 1; let r = rnd() * tot;
    if (r < w0) return D.ILLS[0]; r -= w0; return D.ILLS[Math.min(D.ILLS.length - 1, 1 + Math.floor(r))];
  };
  ST.creekCase = (p, e) => { const T = ST.T; if (!creekSide(p) || !T.creekIll) return; T.creekIll.push(e); X.hold(e); if (T.creekIll.length > 12) T.creekIll.shift(); };
  // Each month: three creek-side cancers in eight years and someone in those families with the nerve for it (ranked by
  // nerve) takes it to the council ('cleanup', citing the newest), and falls out with the mill's owner or foreman. If it
  // passes, or after two years on the table, the state fines the mill; three to eight years later the families settle.
  ST.hook('month', () => {
    const T = ST.T;
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.wy && !l.hh.length) ST.wyClose(l); }
    const c = T.council, CI = T.creekIll; if (!CI) return;
    const is = c.issues.find((i) => i.k === 'cleanup');
    if (is) { if (T.day - is.born > 730) { c.issues.splice(c.issues.indexOf(is), 1); creekFine(is.last > 0 && T.ei[is.last] ? is.last : is.ev); } return; }
    if (T.flags.cleanup || T.flags.millClosed || (c.rest && c.rest.cleanup > T.day)) return;
    const recent = CI.filter((id) => T.ei[id] && T.day - T.ei[id].d < 2922); if (recent.length < 3) return;
    const kin = [];
    recent.forEach((id) => { const s = P(T.ei[id].w[0]); if (!s) return; [s.id, s.sp].concat(s.pa, s.kids, ST.sibs(s)).forEach((k) => { const q = k >= 0 ? P(k) : null; if (q && here(q) && age(q) >= 21 && !(q.job && q.job.pl === T.millId) && kin.indexOf(q) < 0) kin.push(q); }); });
    if (!kin.length) return;
    const act = X.ranked(kin, (q) => q.t[TR.nerve], 20)[0], newest = recent[recent.length - 1];
    ST.raise('cleanup', newest);
    const is2 = c.issues.find((i) => i.k === 'cleanup'); if (!is2) return; is2.by = act.id;
    const ml = T.L[T.millId], own = ml.own >= 0 && here(P(ml.own)) ? P(ml.own) : ml.biz.staff.map(P).find((q) => q.job.role === 'foreman');
    if (own && own !== act) { ST.bump(act, own, -25, -15); act.why['grudge' + own.id] = newest; own.why['grudge' + act.id] = newest; }
  });
  function creekFine(cause) {
    const T = ST.T, pl = T.L[T.millId], b = pl.biz;
    T.flags.cleanup = cause; ST.todo(ST.C.day + 3650, 'unflag', { flag: 'cleanup' });
    if (T.flags.millClosed || b.closed || !(cause > 0)) { T.creekIll = []; return; }
    const amt = 80000, own = pl.own >= 0 && here(P(pl.own)) ? P(pl.own) : null;
    ST.mv('b', pl, 'out', null, amt, 'fine'); X.dbAdd(pl, 'o', amt); b.ord = Math.round(b.ord * 0.9); ST.kset(b, 'dirt').dirt = Math.max(0, (b.dirt || 0) - 30);
    const e = ev('fined', own ? [own.id] : [], { m: 3, p: pl.i, c: [cause], x: { amt: amt } });
    T.flags.cleanup = e;
    // The families who sue: each one with a creek cancer on record, or the family left behind.
    const hs = [];
    T.creekIll.forEach((id) => { const s = T.ei[id] ? P(T.ei[id].w[0]) : null; if (!s) return; const who = here(s) ? s : [s.sp].concat(s.kids).map((k) => (k >= 0 ? P(k) : null)).find((q) => q && here(q) && age(q) >= 18); const h = who && HH(who); if (h && hs.indexOf(h.i) < 0) hs.push(h.i); });
    T.creekIll = [];
    if (hs.length) ST.todo(ST.C.day + 1095 + ri(1826), 'settled', { ev: e, hh: hs.slice(0, 12) });
  }
  ST.creekFine = creekFine;
  ST.TODO.settled = (t) => {
    const T = ST.T; if (!T.ei[t.ev]) return;
    (t.hh || []).forEach((i) => {
      const h = T.H[i]; if (!h || h.gone) return; const head = ST.adults(h)[0]; if (!head) return;
      const amt = 20000 + ri(41) * 1000; ST.mv('in', null, 'h', h, amt, 'settled');
      const e = ev('settled', [head.id], { m: 2, c: [t.ev], x: { s: 1, amt: amt } }); h.why.settled = e;
    });
  };
  // Where people stand on the two new issues (stance(), sim3.js).
  ST.stance3 = (p, k) => {
    const T = ST.T, h = HH(p), l = h && h.pl >= 0 ? T.L[h.pl] : null;
    if (k === 'eyesore') {
      const is = T.council.issues.find((i) => i.k === 'eyesore'), st = is ? is.st : null;
      if (l && l.st === st && l.k === 'home' && h.own) return l.cd < 30 ? -40 : (p.t[TR.trad] - 50) / 2 + 10;
      return (p.t[TR.trad] - 55) / 4;
    }
    if (k === 'cleanup') {
      let mill = 0; if (h) h.m.forEach((id) => { const q = P(id); if (q.job && q.job.pl === T.millId) mill++; });
      return 4 + (p.t[TR.kind] - 50) / 5 - 20 * mill + (l && l.z === 'creek' ? 25 : 0) + (ST.remembers(p, 'fishkill') >= 0 ? 10 : 0);
    }
    return 0;
  };
  const enact0 = X.enact;
  X.enact = (is, e) => { enact0(is, e); if (is.k === 'cleanup') creekFine(e); else if (is.k === 'eyesore') eyesoreDone(is); };
  // Once a year: the streets wear, pencil marks go on the doorframes, and the run-down houses come up at the council.
  ST.hook('year', () => { const T = ST.T; streetsYear(T); heights(T); eyesore(T); });

  // ---------- New towns and old saves ----------
  const init0 = X.init;
  X.init = (T) => { init0(T); T.fam = {}; T.bank = { cash: 400000, rule: 0, n: 0 }; T.BL = []; T.creekIll = []; T.sts = {}; stsFill(T); };
  // Data version 9 (S3): the family names, built once from the events the town still keeps and its grown-ups' standing
  // (no dice; a name already built is left alone, so it is safe to run twice).
  X.VSTEP[9] = (T) => {
    if (!T.fam) {
      T.fam = {};
      for (let i = 0; i < T.E.length; i++) {
        const e = T.E[i], ds = FAMD[e.k] !== undefined ? famDelta(Object.assign({}, T, { council: null }), e) : null; if (!ds) continue;
        const fade = Math.pow(0.76, Math.max(0, (T.day - e.d) / 365));
        ds.forEach((d) => { if (!d[0]) return; const f = famEntry(T, d[0]); f.s = r1(clamp(f.s + d[1] * fade, -60, 60)); if (f.ev.indexOf(e.i) < 0) f.ev.push(e.i); e.keep = 1; if (f.ev.length > 6) { let lo = 0, lv = 1e9; for (let j = 0; j < f.ev.length; j++) { const v = Math.abs(ST.famDOf(T, T.ei[f.ev[j]], d[0])); if (v < lv) { lv = v; lo = j; } } f.ev.splice(lo, 1); } });
      }
      const sum = {}, n = {};
      T.P.forEach((p) => { if (!p || p.d || p.aw || (T.day - p.b) / 365.25 < 18) return; sum[p.bn] = (sum[p.bn] || 0) + p.rep; n[p.bn] = (n[p.bn] || 0) + 1; });
      for (const bn in n) { const f = famEntry(T, bn); f.s = r1(clamp(f.s + 0.79 * (sum[bn] / n[bn] - 10), -60, 60)); }
    }
    // The bank (S3-B): its vault, and a mortgage for every owner still paying one, at what the house is worth now and
    // the months left (so nobody starts owing more than the house is worth), citing the purchase if the town still has
    // it ("an old mortgage" if not). Every empty or rented house belongs to the bank until someone buys it.
    bankStep(T);
    s3cStep(T);
  };
  // The streets, the creek and who lived where (S3-C): every street at 70, nobody sick from the creek yet, and each
  // house's families from the names it has gone by, with the days not known (-1; shown without years). The family
  // living there now is still there. Marks start from now. No dice; a town that has them is left alone.
  const s3cStep = (T) => {
    if (T.sts) return;
    if (T.v >= 9 && ST.noteRepair) ST.noteRepair('streets', []);
    T.sts = {}; T.L.forEach((l) => { if (l.st && !T.sts[l.st]) T.sts[l.st] = { cd: 70, fix: 0 }; });
    T.creekIll = [];
    T.L.forEach((l) => {
      if (l.k !== 'home' || !l.was || !l.was.length || l.wy) return;
      const cur = l.hh.length && T.H[l.hh[0]] ? T.P[T.H[l.hh[0]].m[0]] : null;
      ST.kset(l, 'wy').wy = l.was.slice(-8).map((n, i, a) => [n, -1, i === a.length - 1 && cur && cur.ln === n ? 0 : -1]);
    });
  };
  // (Also run by X.tidy: a save made by S3-A's code is already at version 9 but has no bank yet.)
  const bankStep = (T) => {
    if (!T.bank) {
      if (T.v >= 9 && ST.noteRepair) ST.noteRepair('bank', []);
      T.bank = { cash: 400000, rule: 0, n: 0 }; T.BL = [];
      const bought = {}; T.E.forEach((e) => { if ((e.k === 'boughthome' || e.k === 'builthome') && e.p >= 0) bought[e.p] = e.i; });
      T.H.forEach((h) => {
        if (h.gone || !h.own || !(h.mort > 0) || h.pl < 0 || !h.m.length) return;
        const pl = T.L[h.pl]; if (!pl || pl.k !== 'home') return;
        const pr = Math.round(X.value(pl) * 0.8 * Math.min(1, h.mort / 180)), p = T.P[h.m[0]];
        const b = { i: T.bank.n++, h: h.i, p: p.id, amt: pr, left: pr, pay: X.amort(pr, h.mort), d: T.day, ev: bought[pl.i] != null ? bought[pl.i] : -1, why: 'house', late: 0 };
        if (b.ev >= 0) T.ei[b.ev].keep = 1;
        T.BL.push(b); ST.kset(h, 'pr').pr = pr; ST.kset(h, 'pay').pay = b.pay;
      });
      T.L.forEach((l) => { if (l.k === 'home' && l.own < 0 && l.lord == null) ST.kset(l, 'lord').lord = -2; });
    }
  };
  X.VMAX = 9;
  const tidy9 = X.tidy; X.tidy = (T) => { tidy9(T); if ((T.v || 1) >= 9) { bankStep(T); s3cStep(T); } };

  (ST.simLoaded = ST.simLoaded || {}).sim7 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
