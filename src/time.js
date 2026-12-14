// Small Town: looking ahead without changing anything. The almanac, "What if?" and the big moment of a stretch of years.
// Everything here that runs the town forward does it on a copy, and puts the real town (ST.T, ST.C) back exactly as it was.
// Loaded by the page (before app.js) and by the background worker (first.js).
(function (ST) {
  'use strict';
  const TIME = ST.TIME = {};
  const has = (e, ids) => e.w && e.w.some((id) => ids.indexOf(id) >= 0);
  const shown = (e) => !ST.printable || ST.printable(e);

  // The biggest thing since event number `from`: bigger moments first, then anything that touched someone you follow.
  TIME.biggest = (T, from, follow) => {
    let best = null, bv = -1;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].i > from; i--) {
      const e = T.E[i], mine = follow && follow.length && has(e, follow);
      if (e.m < (mine ? 3 : 4) || !shown(e)) continue;
      const v = e.m * 10 + (mine ? 15 : 0);
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  };

  // A copy of the town run `days` ahead. `take(e, T)` sees every event of the copy from today on.
  // The real town is put back whatever happens.
  TIME.peek = (days, take) => {
    const real = ST.T, realC = ST.C, coarse = ST.coarse;
    try {
      ST.coarse = false;
      const T = ST.unpack(ST.pack()), d0 = T.day;
      T.E.forEach((e) => { if (e.d === d0) take(e, T); });
      for (let i = 0; i < days; i++) { ST.stepDay(); const d = T.day, first = []; for (let j = T.E.length - 1; j >= 0 && T.E[j].d === d; j--) first.push(T.E[j]); first.reverse().forEach((e) => take(e, T)); }
      return true;
    } catch (e) { if (typeof console !== 'undefined') console.error(e); return false; } finally { ST.T = real; ST.C = realC; ST.coarse = coarse; }
  };

  // The almanac: one thing that will happen to someone you follow in the coming week.
  TIME.almanac = (now) => {
    const T = ST.T, fol = (T.follow || []).filter((id) => ST.here(ST.P(id)));
    if (!fol.length) return null;
    const end = now.day + 7; let best = null, bv = -1;
    const ok = TIME.peek(7, (e) => {
      if (e.d > end || (e.d === now.day && e.h <= now.hour) || e.m < 2 || !has(e, fol)) return;
      const v = e.m * 100 - (e.d - now.day) * 10 - e.h / 3;
      if (v > bv) { bv = v; best = { d: e.d, h: e.h, k: e.k, m: e.m, w: e.w.slice(), text: ST.text(e), sec: ST.isSecret(e) }; }
    });
    return ok ? { day: now.day, e: best } : null;
  };
  // Whether a foretold moment really happened: the real event of the same kind, day and people.
  TIME.cameTrue = (f) => {
    if (!f || !f.e) return null;
    const T = ST.T;
    for (let i = T.E.length - 1; i >= 0 && T.E[i].d >= f.e.d; i--) { const e = T.E[i]; if (e.d === f.e.d && e.k === f.e.k && e.w[0] === f.e.w[0]) return e; }
    return null;
  };

  // ---------- What if? ----------
  // Two versions of the next year from the same saved town: as it will really go, and with one thing changed today.
  // choice: { k: 'luck' } (every roll comes out differently from today) or { k: 'leave', p: id } (they leave town today).
  TIME.turns = (T) => {
    const out = [{ k: 'luck' }];
    (T.follow || []).forEach((id) => { const p = ST.P(id); if (p && ST.here(p) && !p.jail && ST.age(p, T.day) >= 18) out.push({ k: 'leave', p: id }); });
    return out;
  };
  const turn = (T, ch) => {
    if (ch.k === 'luck') { T.s = (Math.floor(ST.hash(T.s, T.day, 4099) * 4294967295) ^ 0x5bd1e995) | 0; return null; }
    if (ch.k === 'leave') { const p = ST.P(ch.p); if (p && ST.here(p)) return ST.leave1(p, 'the city', [], 3); }
    return null;
  };
  const lifeLine = (p, d0) => {
    if (!p) return '';
    if (p.d) return 'Died in ' + ST.MON[ST.ymd(p.d).m] + ' ' + ST.year(p.d);
    if (p.jail) return 'In jail';
    if (p.aw) return p.aw > d0 ? 'Moved away' + (p.awWhy ? ', ' + p.awWhy : '') : 'Away';
    const sp = p.sp >= 0 ? ST.P(p.sp) : null, parts = [];
    if (sp) parts.push((p.ms > d0 ? 'Newly married to ' : 'Married to ') + sp.fn);
    else if (p.ms && p.ms > d0) parts.push('Divorced');
    parts.push(ST.jobLine(p));
    return parts.join(' · ');
  };
  TIME.whatIf = (str, ch, days) => {
    const real = ST.T, realC = ST.C, coarse = ST.coarse;
    const run = (alt) => {
      const T = ST.unpack(str), d0 = T.day, e0 = T.eid, fol = (T.follow || []).slice(0, 8), who = fol.slice();
      if (ch.p != null && who.indexOf(ch.p) < 0) who.unshift(ch.p);
      if (alt) turn(T, ch);
      for (let i = 0; i < days; i++) ST.stepDay();
      const evs = T.E.filter((e) => e.i >= e0 && (shown(e) || has(e, who)) && (e.m >= 4 || (e.m >= 3 && has(e, who)) || (alt && ch.p != null && e.w[0] === ch.p && e.m >= 2)));
      evs.sort((a, b) => b.m - a.m || (has(b, who) ? 1 : 0) - (has(a, who) ? 1 : 0) || a.i - b.i);
      const top = evs.slice(0, 14).sort((a, b) => a.i - b.i).map((e) => ({ d: e.d, m: e.m, text: ST.text(e), sec: ST.isSecret(e) }));
      const count = (k) => T.E.filter((e) => e.i >= e0 && e.k === k).length;
      const shops = T.L.filter((l) => l.biz && !l.biz.pub && !l.biz.closed && l.k !== 'mill').length, mill = T.L[T.millId];
      return {
        pop: T.live.length, born: T.P.filter((p) => p.b > d0).length, died: T.P.filter((p) => p.d > d0 && !p.aw).length,
        wed: count('wedding'), div: count('divorce'), shops: shops, mill: T.flags.millClosed || !mill.biz ? 0 : mill.biz.staff.length,
        people: who.map((id) => ({ id: id, fn: ST.full(ST.P(id)), line: lifeLine(ST.P(id), d0) })), events: top, from: d0, to: T.day
      };
    };
    try { ST.coarse = false; const a = run(false), b = run(true); return { ch: ch, a: a, b: b, from: a.from, days: days }; } finally { ST.T = real; ST.C = realC; ST.coarse = coarse; }
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
