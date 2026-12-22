// Small Town: money and houses (PLAN-REAL S3). S3-A: the family name (R26), a head start from the family (R36), and
// luck (R57): a scratch ticket, an inheritance, gravel under a farm, and the near miss at the mill.
// The simulation reads this. Any change here changes towns: raise ST.SIM.
(function (ST) {
  'use strict';
  const D = ST.D, TR = D.TR, X = ST.X, clamp = ST.clamp, P = ST.P, here = ST.here;
  const rnd = ST.rnd, ri = ST.ri, ch = ST.ch, ev = (k, w, o) => ST.ev(k, w, o);
  const age = (p) => (ST.C.day - p.b) / 365.25;
  const r1 = (x) => Math.round(x * 10) / 10;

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

  // ---------- New towns and old saves ----------
  const init0 = X.init;
  X.init = (T) => { init0(T); T.fam = {}; };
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
  };
  X.VMAX = 9;

  (ST.simLoaded = ST.simLoaded || {}).sim7 = 1;
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
