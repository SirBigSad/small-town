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
  const FAMD = { jailed: -15, verdict: -15, dui: -5, embezzle: -12, killing: -25, title: 5, graduated: 6, election: 8, mayor: 8, rescue: 10, lastshift: 3, livedown: 8 };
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
      default: return w0 ? [[w0.bn, d]] : null;
    }
  };
  ST.famDelta = famDelta;
  // How much one held event moved a family (for the worst and best of its events).
  ST.famDOf = (T, e, bn) => { const ds = e ? famDelta(T, e) : null; if (!ds) return 0; for (let i = 0; i < ds.length; i++) if (ds[i][0] === bn) return ds[i][1]; return 0; };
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
      f.s = r1(s * (any[bn] ? 0.95 : 0.85));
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
    sendHomeYear(T);
  });
  // Picked on at school: a hard name makes it likelier, a good one less (sim4.js childhood()).
  X.bullyX = (p) => { const s = ST.famS(p); return s < 0 ? 1 + Math.min(1, -s / 30) : Math.max(0.6, 1 - s / 60); };

  // ---------- A head start (R36) ----------
  // Moving out of the parents' house: folks with money put something toward the first place (10 to 20% of what they
  // have, one roll); a child of a family with little starts with little; and the child of broke parents with one over 60
  // sends money home each month (h.rem, to the household h.remTo). Returns what happened, for the event once the move is
  // written down ({ k: 'gift' | 'rem', amt }), or null. h: the parents' household, nh: the new one.
  ST.headStart = (p, h, nh) => {
    if (h.sav > 8000) { const amt = Math.round(h.sav * (0.1 + rnd() * 0.1)); ST.mv('h', h, 'h', nh, amt, 'gift'); return { k: 'gift', amt: amt }; }
    if (h.sav < 1500) {
      ST.mvSet('h', nh, 300 + ri(800), 'start');
      const old = p.pa.some((id) => { const q = id >= 0 ? P(id) : null; return q && here(q) && q.hh === h.i && age(q) > 60; });
      if (h.sav < 1000 && old) { nh.rem = 100 + ri(16) * 10; nh.remTo = h.i; return { k: 'rem', amt: nh.rem }; }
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
  function sendHomeYear(T) {
    for (let i = 0; i < T.H.length; i++) {
      const h = T.H[i]; if (h.gone || !h.m.length || h.rem || h.sav < 3000) continue;
      const ad = ST.adults(h); let to = null, cause = -1, who = null;
      for (let j = 0; j < ad.length && !to; j++) {
        const c = ad[j];
        for (let k = 0; k < c.pa.length; k++) {
          const q = c.pa[k] >= 0 ? P(c.pa[k]) : null; if (!q || !here(q) || q.hh === h.i || q.hh < 0 || age(q) <= 60) continue;
          const qh = T.H[q.hh]; if (!qh || qh.sav >= 1000) continue;
          const why = qh.why.broke != null && T.ei[qh.why.broke] ? qh.why.broke : qh.why.tight != null && T.ei[qh.why.tight] ? qh.why.tight : -1;
          if (why > 0) { to = qh; cause = why; who = c; break; }
        }
      }
      if (!to || !ch(0.3)) continue;
      h.rem = 100 + ri(16) * 10; h.remTo = to.i;
      ev('sendhome', [who.id], { m: 1, c: [cause], x: { amt: h.rem } });
    }
  }
  // This month's money home, if it still goes: the parents' household is gone or doing well, or no parent over 60 is
  // left in it, and it stops for good; a month in the red, and it waits. households() (sim3.js) takes it out of the
  // month's spending first, then moves it.
  ST.remitDue = (h) => {
    if (!h.rem) return 0;
    const T = ST.T, to = h.remTo != null ? T.H[h.remTo] : null;
    const kin = to && !to.gone && to.m.some((id) => { const q = P(id); return here(q) && age(q) > 60 && h.m.some((k) => q.kids.indexOf(k) >= 0); });
    if (!kin || to.sav > 8000) { delete h.rem; delete h.remTo; return 0; }
    return h.sav > 0 ? h.rem : 0;
  };
  // A wedding: each set of parents with money gives the couple 5% of what they have (the wedding event's x.gift).
  ST.wedGift = (p, q, e) => {
    const T = ST.T, dest = here(p) && p.hh >= 0 ? T.H[p.hh] : null; if (!dest) return;
    let tot = 0; const seen = {};
    p.pa.concat(q.pa).forEach((id) => {
      const par = id >= 0 ? P(id) : null; if (!par || !here(par) || par.hh < 0 || par.hh === dest.i || seen[par.hh]) return;
      seen[par.hh] = 1; const ph = T.H[par.hh]; if (ph.sav <= 6000) return;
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
    const s = ST.famS(p); if (Math.abs(s) > 20) sh.push('Raised a ' + p.bn);
    const h = ST.HH(p); if (!h) return;
    if (h.sav > 8000) sh.push('Had a leg up');
    else if (h.sav < 1500 && sh.indexOf('Raised without much') < 0) sh.push('Started with nothing');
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
  // The latest event the town keeps about someone in the household: what the money came to.
  const lastOf = (T, h) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if ((e.m >= 2 || e.keep) && e.w.some((id) => h.m.indexOf(id) >= 0)) return e.i; } return -1; };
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
    const cause = lastOf(T, h); if (!(cause > 0)) return;
    const head = ad[0], ids = ad.map((p) => p.id).slice(0, 2), old = h.sav;
    const x = { k: k, amt: amt }; if (k === 'inherit') x.from = fromWho(T, h, C.day);
    const e = ev('windfall', ids, { m: 3, c: [cause], p: h.pl, x: x, f: 3 });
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
    if (sc < 62) { h.blow = Math.max(0, old); return; }
    keptIt(h, head, ad, e);
  }
  function keptIt(h, head, ad, e) {
    const T = ST.T, C = ST.C;
    if (!h.own && !h.tmp) {
      const home = T.L.find((l) => l.k === 'home' && !l.hh.length && !l.ab && !l.hold);
      const price = home ? X.value(home) : 0;
      if (home && h.sav > price + 3000) {
        const was = home.was.length ? home.was[home.was.length - 1] : '';
        ST.settle(h, home); h.own = 1; home.own = h.i; h.mort = 0; ST.mv('h', h, 'out', null, price, 'keptit');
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
      delete h.blow; return;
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
      const e = X.denied = ev('loandenied', m ? [p.id, m.id] : [p.id], { m: 2, c: [c], x: { for: why, amt: Math.round(amt) }, f: -2 });
      if (m) { ST.bump1(p, m, -15, -6); p.why['grudge' + m.id] = e; }
      const h = HH(p); if (h) h.why.denied = e;
    }
    return false;
  };
  // A new bank loan to a household, paid back over n months.
  X.bankLend = (h, p, amt, n, why, e) => {
    const T = ST.T, B = T.bank, b = { i: B.n++, h: h.i, p: p.id, amt: Math.round(amt), left: Math.round(amt), pay: X.amort(amt, n), d: ST.C.day, ev: e > 0 ? e : -1, why: why, late: 0 };
    T.BL.push(b); bankIn(-b.amt); if (e > 0) X.hold(e);
    if (why === 'house') { h.pr = b.left; h.pay = b.pay; }
    return b;
  };
  ST.mortOf = (h) => { const L = ST.T.BL; for (let i = 0; i < L.length; i++) if (L[i].h === h.i && L[i].why === 'house') return L[i]; return null; };
  // A household's loans end: a house sold or lost pays off what was owed (the sale's money, outside the town's books);
  // a family leaving town takes any other debt with it.
  // took: the bank takes the house for what was owed (it sells it later), so nothing is paid off.
  const bankEnd = ST.bankEnd = (h, only, took) => {
    const T = ST.T; if (!T.BL) return;
    for (let i = T.BL.length - 1; i >= 0; i--) { const b = T.BL[i]; if (b.h !== h.i || (only && b.why !== only)) continue; if (b.why === 'house' && !took) bankIn(b.left); T.BL.splice(i, 1); }
    if (!only || only === 'house') { h.pr = 0; h.pay = 0; delete h.under; }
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
      if (mo.miss) { b.late++; if (b.why === 'house') { if (mo.m0 > 0) h.mort = mo.m0; } else if (b.late >= 12) L.splice(i, 1); continue; }
      if (b.why === 'house' && !mo.mort) continue; // paused while the family is out of the house
      b.late = 0;
      const pay = b.why === 'house' ? b.pay : Math.min(b.pay, Math.round(b.left * (1 + MR)));
      bankIn(pay); b.left = Math.max(0, Math.round(b.left - (pay - b.left * MR)));
      if (b.why === 'house') { if (h.mort <= 0) b.left = 0; h.pr = b.left; }
      if (b.left <= 0) { L.splice(i, 1); if (b.why === 'house') { h.pr = 0; h.pay = 0; h.mort = 0; delete h.under; } }
    }
    if (h.pr > 0) underwater(h);
  };
  // Months behind on the house (households() takes the house after three).
  ST.behind = (h) => { const b = h.pr > 0 ? ST.mortOf(h) : null; return b ? b.late : 0; };
  // Owing more on the house than it is worth (once a family): after layoffs at the mill, or because of when they bought.
  function underwater(h) {
    const T = ST.T, pl = h.pl >= 0 ? T.L[h.pl] : null; if (!pl || pl.k !== 'home') return;
    if (X.value(pl) >= h.pr) { if (h.under) delete h.under; return; }
    if (h.under) return; h.under = 1;
    if (h.why.under != null) return;
    const ad = ST.adults(h); if (!ad.length) return;
    let c = -1; for (let i = T.E.length - 1; i >= 0 && T.E[i].d > ST.C.day - 730; i--) if (T.E[i].k === 'layoffs' || T.E[i].k === 'millclosed') { c = T.E[i].i; break; }
    if (c < 0) { const b = ST.mortOf(h); c = b && b.ev > 0 && T.ei[b.ev] ? b.ev : -1; }
    if (c > 0) h.why.under = ev('underwater', ad.map((p) => p.id).slice(0, 2), { m: 2, c: [c], p: pl.i, x: { owe: Math.round(h.pr), worth: X.value(pl) }, f: -2 });
  }
  // The latest event the town keeps about someone in the household (looking back at most 3,000 events).
  const lastHH = (T, h) => { for (let i = T.E.length - 1, n = 0; i >= 0 && n < 3000; i--, n++) { const e = T.E[i]; if ((e.m >= 2 || e.keep) && e.w.some((id) => h.m.indexOf(id) >= 0)) return e.i; } return -1; };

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
      const l = T.L[i]; if (l.lord !== h.i || l.k !== 'home') continue;
      const lp = l.lp != null ? P(l.lp) : null, kid = lp ? lp.kids.map(P).find((k) => k && here(k) && HH(k) && !HH(k).gone && HH(k) !== h && age(k) >= 21) : null;
      if (kid) { l.lord = kid.hh; l.lp = kid.id; } else { l.lord = -2; delete l.lp; }
    }
  };
  // How a family weighs an empty house (I35): near their nearest family here (a point for every 50) and their work (for
  // every 80), about what they can manage, and a roll of up to 3 (one per house; the best is taken). With no family here
  // and no job yet, the cheapest. ST.vacantNear: the family member within 100 of it, or -1.
  const mid = (l) => [l.x + l.w / 2, l.y + l.h / 2];
  const dist = (a, b) => { const x = mid(a), y = mid(b); return Math.hypot(x[0] - y[0], x[1] - y[1]); };
  ST.homeScore = (c, who, sav, work) => {
    const T = ST.T, kin = [];
    if (who) who.pa.concat(who.kids, ST.sibs(who)).forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q.hh >= 0 && q.hh !== who.hh && T.H[q.hh].pl >= 0) kin.push(q); });
    if (who && who.hh >= 0 && who.pa.some((id) => id >= 0 && P(id).hh === who.hh) && HH(who).pl >= 0) who.pa.forEach((id) => { const q = id >= 0 ? P(id) : null; if (q && here(q) && q.hh === who.hh) kin.push(q); });
    const wl = work || (who && who.job ? T.L[who.job.pl] : null), money = sav != null ? Math.max(0, sav) : who && HH(who) ? Math.max(0, HH(who).sav) : 0;
    const want = 22000 + money * 1.5;
    let best = null, bv = -1e9, bk = null;
    for (let i = 0; i < c.length; i++) {
      const l = c[i], v = X.value(l), r = rnd() * 3;
      let s, nk = null;
      if (!kin.length && !wl) s = -v / 5000 + r;
      else {
        let dk = 1e9; for (let j = 0; j < kin.length; j++) { const d = dist(l, T.L[T.H[kin[j].hh].pl]); if (d < dk) { dk = d; nk = kin[j]; } }
        s = (kin.length ? -dk / 50 : 0) - (wl ? dist(l, wl) / 80 : 0) - Math.abs(v - want) / 8000 + r;
        if (dk > 100) nk = null;
      }
      if (s > bv) { bv = s; best = l; bk = nk; }
    }
    ST.vacantNear = bk ? bk.id : -1;
    return best;
  };
  // A place of their own (households(), sim3.js; 12% of months for a renting family with money put by): an empty house
  // at what it is worth today (X.value), a fifth down and the rest from the bank over 20 years; else a lot to build on.
  // (The plan said 15 years; at 15 only a third of the owners still owed anything, and the bank held 34 loans on seed 7,
  // under the 40-140 the plan asks for. Twenty years, and the insurance and upkeep tuned to keep the cost near 520.)
  // The money goes to whoever owns the empty house (a family still here, or the bank). Returns true if they moved.
  ST.buyHome = (h, ad) => {
    const T = ST.T, C = ST.C, head = ad[0];
    if (h.why.denied != null && T.ei[h.why.denied] && C.day - T.ei[h.why.denied].d < 365) return false;
    const c = []; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && !l.hh.length && !l.ab && !l.hold && !(l.lp != null && X.lordOf(l) >= 0 && !(l.v && T.day - l.v > 365)) && h.sav > X.value(l) * 0.2 + 3000) c.push(l); } // (a landlord keeps a rental for renting, and sells one that has stood empty a year)
    // A family renting a house from the bank may buy that one (half the time), and stay put.
    const cur = h.pl >= 0 ? T.L[h.pl] : null, stay = cur && cur.k === 'home' && X.lordOf(cur) === -2 && h.sav > X.value(cur) * 0.2 + 3000 && ch(0.5);
    let home = stay ? cur : c.length ? ST.homeScore(c, head, h.sav) : null, lot = null, price;
    if (home) price = X.value(home);
    else {
      // Creek-side lots are cheap because of the water. Before there is a levee only some will risk it.
      lot = ST.emptyLot('res') || (T.flags.levee || ch(0.3) ? ST.emptyLot('creek') : null); if (!lot) return false;
      price = X.value({ cd: 95, st: lot.st, z: lot.z });
      if (h.sav <= price * 0.2 + 3000) return false;
    }
    const down = Math.round(price * 0.2), loan = price - down, why = lastHH(T, h);
    if (!X.bankAsk(head, loan, 'house', why)) return false;
    if (home) {
      const was = home.was.length ? home.was[home.was.length - 1] : '', sell = ST.lordHH(home, h), rb = !sell;
      ST.settle(h, home); h.own = 1; home.own = h.i; delete home.lord; delete home.lp;
      if (sell) { ST.mv('h', h, 'h', sell, down, 'downpay'); ST.mv('in', null, 'h', sell, loan, 'housesale'); } else { ST.mv('h', h, 'out', null, down, 'downpay'); if (rb) bankIn(price); }
      h.mort = 240; const x = sell ? { was: was, price: price, from: sell.i } : { was: was, price: price }; if (home === cur) x.rent = 1;
      const e = ev('boughthome', ad.map((p) => p.id), { m: 2, p: home.i, x: x, f: 2 });
      X.bankLend(h, head, loan, 240, 'house', e); if (home !== cur) ST.welcome(h, e);
    } else {
      ST.buildHome(h, lot); ST.mv('h', h, 'out', null, down, 'build');
      h.mort = 240; const e = ev('builthome', ad.map((p) => p.id), { m: 2, p: lot.i, x: { price: price }, f: 3 });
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
    for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k !== 'home' || l.hh.length || l.ab || l.hold || X.lordOf(l) === h.i) continue; const v = X.value(l); if (v < bv) { bv = v; best = l; } }
    if (!best || h.sav <= 10000 + bv) return;
    const cz = [h.why.windfall, head.why.biz, lastHH(T, h)].find((x) => x != null && x > 0 && T.ei[x]); if (!cz) return;
    const sell = ST.lordHH(best, h);
    if (sell) ST.mv('h', h, 'h', sell, bv, 'boughtrent'); else { ST.mv('h', h, 'out', null, bv, 'boughtrent'); bankIn(bv); }
    best.lord = h.i; best.lp = head.id; best.ow = h.i; delete best.sale; best.sold = T.day;
    ev('boughtrent', [head.id], { m: 2, c: [cz], p: best.i, x: { st: best.st, amt: bv }, f: 1 });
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
    ad.forEach((p) => { ST.bump1(p, lord, -30, -20); p.why['grudge' + lord.id] = e; p.evb = lh.i; });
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
  // A landlord's month for a rented house (house(), sim4.js): a kind or sharp landlord fixes what wears out; the bank
  // does about half the time; a repair put off sours the house (tension +5).
  ST.lordFix = (h, pl, hwPay) => {
    const T = ST.T, o = X.lordOf(pl), lh = o >= 0 && o !== h.i ? T.H[o] : null, lord = lh ? ST.adults(lh)[0] : null;
    if (pl.cd >= 55 || !ch(0.08)) return;
    const cost = 2500 + ri(4) * 500;
    const fix = lord ? lh.sav > cost + 2000 && ch((lord.t[TR.kind] + lord.t[TR.wit]) / 200) : o === -2 && ch(0.5);
    if (!fix) { h.ten = clamp(h.ten + 5, 0, 100); return; }
    if (lh) ST.mv('h', lh, 'out', null, cost, 'repairs'); else bankIn(-cost);
    hwPay(cost); pl.cd = Math.min(100, pl.cd + 30);
  };
  // Houses a family owns and rents out (or holds empty), for the person page: [street, ...].
  ST.rentals = (h) => { const T = ST.T, out = []; for (let i = 0; i < T.L.length; i++) { const l = T.L[i]; if (l.k === 'home' && l.lord === h.i && l.own !== h.i && X.lordOf(l) === h.i) out.push(l); } return out; };
  // A shop's loan from the bank: at the start, or to carry it through a bad stretch. The money goes into the till; the
  // owner's household pays it back over five years (a T.BL entry, why 'shop'). Returns true if the bank said yes.
  ST.shopOwed = (h) => { let n = 0; const L = ST.T.BL; for (let i = 0; i < L.length; i++) if (L[i].h === h.i && L[i].why === 'shop') n += L[i].left; return n; };
  ST.shopLoan = (p, pl, amt, cause) => {
    const h = HH(p); if (!h || !(amt >= 500) || !X.bankAsk(p, amt, 'shop', cause)) return false;
    const mi = X.bankMgr(), e = mi >= 0 && mi !== p.id && cause > 0 && ST.T.ei[cause] ? ev('loan', [mi, p.id], { m: 2, c: [cause], p: pl.i, x: { amt: amt, bank: 1 } }) : -1;
    ST.mv('in', null, 'b', pl, amt, 'bankloan'); X.bankLend(h, p, amt, 60, 'shop', e);
    return true;
  };

  // Going to college (R36, graduation in sim3.js): 4,000 a year for four years. The parents pay up to 30% of what they
  // have; the rest is a loan from the bank, kept on the graduate (p.cl) until they have a home of their own here.
  // Turned down, half stay (they look for work here or leave for the city); the rest go anyway and work their way
  // through. Returns true if they left for college.
  ST.collegeGo = (p, h, e) => {
    const cost = 16000, pay = h && h.sav > 0 ? Math.round(Math.min(h.sav * 0.3, cost)) : 0, loan = cost - pay;
    const ok = loan > 0 ? X.bankAsk(p, loan, 'college', e) : true, no = X.denied;
    if (!ok && ch(0.5)) return false;
    if (pay) ST.mv('h', h, 'out', null, pay, 'college');
    const le = ST.leave1(p, 'college', no > 0 ? [e, no] : [e], 1, 1380 + ri(60));
    if (ok && loan > 0) { p.cl = loan; bankIn(-loan); const x = ST.T.ei[le]; if (x) x.x.loan = loan; }
    return true;
  };

  // ---------- New towns and old saves ----------
  const init0 = X.init;
  X.init = (T) => { init0(T); T.fam = {}; T.bank = { cash: 400000, rule: 0, n: 0 }; T.BL = []; };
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
        T.BL.push(b); h.pr = pr; h.pay = b.pay;
      });
      T.L.forEach((l) => { if (l.k === 'home' && l.own < 0 && l.lord == null) l.lord = -2; });
    }
  };
  X.VMAX = 9;
  const tidy9 = X.tidy; X.tidy = (T) => { tidy9(T); if ((T.v || 1) >= 9) bankStep(T); };

  (ST.simLoaded = ST.simLoaded || {}).sim7 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
