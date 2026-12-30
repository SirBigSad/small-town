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
      const v = e.m * 10 + (e.k === 'worldday' ? 6 : 0) + (mine ? 15 : 0); // (S10-A: a day the whole country stopped)
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  };

  // A copy of the town run `days` ahead. `take(e, T)` sees every event of the copy from today on,
  // and `day(T)`, if given, is told when each new day has been run. The real town is put back whatever happens.
  // until (real time in ms, S1.3-C): on a slow phone the copy stops at the next day boundary once that time has passed;
  // TIME.peeked then says how many days it ran. The copy is thrown away, so the real town never depends on it.
  TIME.peeked = 0;
  TIME.peek = (days, take, day, until) => {
    const real = ST.T, realC = ST.C, coarse = ST.coarse;
    try {
      ST.coarse = false;
      const T = ST.unpack(ST.pack()), d0 = T.day;
      T.E.forEach((e) => { if (e.d === d0) take(e, T); });
      TIME.peeked = 0;
      for (let i = 0; i < days; i++) { if (until && i > 0 && Date.now() > until) break; ST.stepDay(); TIME.peeked = i + 1; const d = T.day, first = []; for (let j = T.E.length - 1; j >= 0 && T.E[j].d === d; j--) first.push(T.E[j]); first.reverse().forEach((e) => take(e, T)); if (day) day(T); }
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

  // ---------- what the phone is told before the app is closed ----------
  // Alerts for the people you follow, the morning paper and the home-screen widget all come from one copy of the town
  // run ahead (the town's dice are saved with it, so the copy finds exactly what catching up will find).
  // What alerts can be about. Each can be switched off in the app (S.aoff); a missing switch means on.
  TIME.GROUPS = [['life', 'Births, deaths and illness'], ['love', 'Love and gossip'], ['work', 'Work, money and school'], ['crime', 'Crime and trouble'], ['council', 'The council'], ['town', 'Big news for the whole town'], ['mile', 'Milestones']];
  TIME.QUIET = [[22, 7], [23, 8], [21, 7], [0, 6], [-1, -1]];
  const COUNCIL = { vote: 1, seat: 1, mayor: 1, announce: 1, election: 1, budget: 1, cuts: 1, bypassprop: 1, bypassbuilt: 1, bypasscancel: 1, mergeplan: 1, mergeoff: 1, brokeword: 1 };
  TIME.group = (e) => {
    if (COUNCIL[e.k]) return 'council';
    const c = ST.cat(e);
    return c === 'family' || c === 'loss' ? 'life' : c === 'love' || c === 'gossip' ? 'love' : c === 'work' || c === 'money' || c === 'school' ? 'work' : c === 'trouble' ? 'crime' : 'town'; // (S11-A: a fall on the sidewalk or a place named for somebody goes with the town's news, so it has a switch)
  };
  // Small moments that still matter to the people you follow.
  const ROUND = { 18: 1, 21: 1, 30: 1, 40: 1, 50: 1, 60: 1, 65: 1, 70: 1, 75: 1, 80: 1, 85: 1, 90: 1, 95: 1, 100: 1, 101: 1, 102: 1, 103: 1, 104: 1, 105: 1 };
  const MILE = { hired: 'A first job', movedout: 'A place of their own' };
  const firstJob = (T, e) => { for (let i = T.E.length - 1; i >= 0; i--) { const x = T.E[i]; if (x.i < e.i && (x.k === 'hired' || x.k === 'retired' || x.k === 'promoted') && x.w[0] === e.w[0]) return false; } return ST.age(ST.P(e.w[0]), e.d) <= 30; };
  // Why an alert would be sent for this event, or null. { who: the followed person it is about, pre: words before the event }
  // The end of an animal you follow, and what comes before it (S13-B, D44): it slows down or falls sick, it dies, or it has to find another home.
  const ANK = { towndogdied: 1, pethome: 1, vetbill: 1, lostdog: 1, founddog: 1, rehomed: 1, failing: 1, diedold: 1, putdown: 1, hitbycar: 1, coyote: 1 }, ANPET = { took: 1, shelter: 1, loose: 1, sold: 1 };
  const SHOPA = { robbery: 1, tornout: 1, closed: 1, burglary: 1, theft: 1, fire: 1, death: 1 };
  TIME.alertFor = (e, T, fol, off) => {
    off = off || {};
    const g = TIME.group(e); if (off[g]) return null;
    if (e.x && e.x.an != null && (ANK[e.k] || (e.k === 'pet' && ANPET[e.x.k])) && (T.fa || []).indexOf(e.x.an) >= 0) { const a = ST.animal(e.x.an); return { who: null, an: a || null, pre: '' }; }
    // A shop you follow (S14-C, D61): it closes, it burns, somebody breaks in, or its owner dies.
    const sh = ST.W && ST.W.shopOf ? ST.W.shopOf(e) : -1;
    if (sh >= 0 && SHOPA[e.k] && !(ST.hushed && ST.hushed(e)) && !e.w.some((id) => fol.indexOf(id) >= 0)) return { who: null, sh: T.L[sh], pre: '' };
    const mine = e.w.filter((id) => fol.indexOf(id) >= 0);
    if (mine.length && e.m >= 2) { const text = ST.text(e), who = mine.map(ST.P).find((p) => text.indexOf(p.fn) >= 0); return { who: who || null, pre: '' }; }
    if (!off.mile) {
      if (mine.length && MILE[e.k] && (e.k !== 'hired' || firstJob(T, e))) return { who: ST.P(mine[0]), pre: MILE[e.k] + ' for ' + ST.P(mine[0]).fn + '. ', mile: 1 };
      if (e.k === 'birth') { const kid = ST.P(e.w[0]), g2 = kid ? ST.grands(kid).filter((id) => fol.indexOf(id) >= 0 && e.w.indexOf(id) < 0) : []; if (g2.length) { const gp = ST.P(g2[0]); return { who: gp, pre: 'A grandchild for ' + gp.fn + '. ', mile: 1 }; } }
    }
    if (!mine.length && e.m >= 4 && !off.town && ST.printable(e)) return { who: null, pre: '' };
    return null;
  };
  const quiet = (q, d) => q && q[0] !== q[1] && (q[0] > q[1] ? d.getHours() >= q[0] || d.getHours() < q[1] : d.getHours() >= q[0] && d.getHours() < q[1]);
  // o: { t0: real time now (ms), away: town minutes per real minute, paused, alerts: true to plan them, off: switched-off groups,
  //      quiet: [from hour, to hour] or null, paper: the hour of the morning paper or null, frames: true for the widget }
  //      until: real time (ms) by which planning stops (0: no limit); what was found by then is planned
  // Answers { alerts: [{ at, title, text, open }], papers: [...same, ch: 'paper'], frames: [{ at, date, wx, head }],
  //   want: days it meant to run ahead, days: days it did, cut: true when the deadline stopped it }.
  TIME.plan = (o) => {
    const R = ST.T, t0 = o.t0, away = o.away || 1, day0 = R.day, min0 = R.min || 0, fol = (R.follow || []).slice(), word = R.name.split(' ')[0];
    const atOf = (d, h) => t0 + ((d - day0) * 1440 + h * 60 - min0) / away * 60000, end = t0 + 3 * 86400000;
    const dayAt = (at) => day0 + Math.floor((min0 + (at - t0) / 60000 * away) / 1440);
    const out = { alerts: [], papers: [], frames: [], want: 0, days: 0, cut: false }, raw = [], news = [];
    const want = { alerts: o.alerts && !o.paused && (fol.length || (R.fa || []).length || (R.fp || []).length || !(o.off || {}).town), paper: o.paper != null && !o.paused, frames: !!o.frames };
    // still: only the widget's moment of leaving is wanted (no widget is on the home screen yet), so nothing is run ahead.
    const days = o.paused || (o.still && !want.alerts && !want.paper) ? 0 : Math.min(90, Math.ceil(3 * away));
    if (!want.alerts && !want.paper && !want.frames) return out;
    out.want = days;
    // What the paper and the widget can print, with when it happens in real time.
    const note = (e, at) => { if (e.m >= 2 && ST.printable(e)) news.push({ at: at, i: e.i, d: e.d, m: e.m, mine: has(e, fol), text: ST.text(e) }); };
    const back = Math.max(7, Math.ceil(away) + 1);
    for (let i = R.E.length - 1; i >= 0 && R.E[i].d >= day0 - back; i--) if (R.E[i].d < day0) note(R.E[i], atOf(R.E[i].d, R.E[i].h));
    const wxOf = (T) => 'High ' + T.wx.hi + '° · ' + ({ clear: 'clear', cloud: 'cloudy', rain: 'rain', snow: 'snow', storm: 'storms', fog: 'fog', ice: 'freezing rain' }[T.wx.k] || T.wx.k);
    let wx0 = wxOf(R);
    const dayFrames = [{ at: t0, d: day0, wx: wx0 }];
    TIME.peek(days, (e, T) => {
      const at = atOf(e.d, e.h);
      note(e, at);
      if (!want.alerts || at - t0 <= 60000 || at > end) return;
      const why = TIME.alertFor(e, T, fol, o.off); if (!why) return;
      raw.push({ at: at, title: why.who ? ST.full(why.who) : why.an && why.an.n ? why.an.n : why.sh ? ST.plName(why.sh).replace(/^./, (c) => c.toUpperCase()) : R.name, text: why.pre + ST.text(e), open: 'e:' + e.i + ':' + e.d, w: e.m + (why.who || why.an || why.sh ? 2 : 0) });
    }, (T) => {
      const at = atOf(T.day, 0); if (at <= end) dayFrames.push({ at: Math.max(t0, at), d: T.day, wx: wxOf(T) });
      // Round birthdays of the people you follow are milestones too.
      if (want.alerts && !(o.off || {}).mile && atOf(T.day, 9) <= end) fol.forEach((id) => { const p = ST.P(id), a = ST.age(p, T.day); if (ST.here(p) && a > ST.age(p, T.day - 1) && ROUND[a]) raw.push({ at: atOf(T.day, 9), title: ST.full(p), text: ST.full(p) + ' turns ' + a + ' today.', open: 'p:' + id, w: 3 }); });
    }, o.until || 0);
    out.days = TIME.peeked; out.cut = out.days < days;
    // Alerts: anything due in the quiet hours waits until half an hour after they end, and comes as one alert.
    raw.sort((a, b) => a.at - b.at);
    const q = o.quiet && o.quiet[0] >= 0 ? o.quiet : null, morning = {};
    raw.forEach((a) => {
      const d = new Date(a.at);
      if (!quiet(q, d)) { out.alerts.push(a); return; }
      const w = new Date(a.at); w.setHours(q[1], 30, 0, 0); if (w.getTime() <= a.at) w.setDate(w.getDate() + 1);
      const k = w.getTime(), m = morning[k] || (morning[k] = { at: k, title: a.title, text: '', open: a.open, n: 0, lines: [], w: 0 });
      if (!m.n) out.alerts.push(m); m.n++; m.lines.push(a.text); m.w = Math.max(m.w, a.w || 0);
    });
    out.alerts.forEach((m) => { if (m.lines) { if (m.n > 1) { m.title = 'Overnight in ' + R.name; m.open = 'town'; } m.text = m.lines.slice(0, 5).join('\n') + (m.n > 5 ? '\nAnd ' + (m.n - 5) + ' more.' : ''); delete m.lines; delete m.n; } });
    out.alerts.sort((a, b) => a.at - b.at); out.alerts = out.alerts.filter((a) => a.at <= end + 86400000).slice(0, 10);
    // The morning paper: once a day at the hour picked, with the biggest news of the last day.
    if (want.paper) {
      const p = new Date(t0); p.setHours(o.paper, 0, 0, 0); if (p.getTime() <= t0 + 60000) p.setDate(p.getDate() + 1);
      for (let k = 0; k < 3 && p.getTime() <= end; k++, p.setDate(p.getDate() + 1)) {
        const at = p.getTime(), got = news.filter((n) => n.at <= at && n.at > at - 86400000).sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || b.m - a.m || a.i - b.i);
        const d = Math.max(day0, dayAt(at)), f = dayFrames.filter((x) => x.d <= d).pop();
        // Cut short by the deadline: a paper about a day the copy never reached would guess, so none is sent for it.
        if (out.cut && d > day0 + out.days) break;
        out.papers.push({ at: at, title: 'The ' + word + ' Ledger · ' + ST.dateStr(d), text: (got.length ? got.slice(0, 4).map((n) => '• ' + n.text).join('\n') : 'A quiet day. Nothing made the front page.') + (f ? '\nWeather: ' + f.wx + '.' : ''), open: 'paper:' + dayAt(at - 86400000), ch: 'paper', w: 9 });
      }
    }
    // The widget: the town's date, weather and latest headline, as they will be at each moment.
    if (want.frames) {
      const heads = news.filter((n) => n.m >= 3 || n.mine), early = news.filter((n) => n.at <= t0).sort((a, b) => b.at - a.at || b.i - a.i)[0];
      if (!heads.some((n) => n.at <= t0)) {
        let e0 = early;
        for (let i = R.E.length - 1; !e0 && i >= 0 && i > R.E.length - 5000; i--) { const e = R.E[i]; if (e.m >= 2 && ST.printable(e) && atOf(e.d, e.h) <= t0) e0 = { at: atOf(e.d, e.h), i: e.i, m: e.m, text: ST.text(e) }; }
        if (e0) heads.push(e0);
      }
      heads.sort((a, b) => a.at - b.at || a.i - b.i);
      const marks = dayFrames.map((f) => f.at).concat(heads.filter((n) => n.at > t0 && n.at <= end).map((n) => n.at)).sort((a, b) => a - b);
      let last = null;
      marks.forEach((at) => {
        let f = dayFrames[0]; for (let j = 0; j < dayFrames.length && dayFrames[j].at <= at; j++) f = dayFrames[j];
        let h = null; for (let j = 0; j < heads.length && heads[j].at <= at; j++) h = heads[j];
        const fr = { at: at, date: ST.dateStr(f.d, true), wx: f.wx, head: h ? h.text : '' };
        if (last && last.date === fr.date && last.head === fr.head) return;
        out.frames.push(fr); last = fr;
      });
      out.frames = out.frames.slice(0, 150);
    }
    return out;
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
  // Reasons the town's own "left town" wording doesn't cover.
  const AWAYW = { 'missing in the war': 'to the war, and is missing', 'ran to Canada': 'to Canada', college: 'to college', enlisted: 'to join the service', 'stayed away after college': 'after college', 'stayed away after the service': 'after the service', 'county jail': 'to the county jail' };
  const lifeLine = (p, d0) => {
    if (!p) return '';
    if (p.d) return 'Died in ' + ST.MON[ST.ymd(p.d).m] + ' ' + ST.year(p.d);
    if (p.jail) return 'In jail';
    if (p.aw) return p.aw >= d0 ? 'Moved away' + (p.awWhy ? ' ' + (ST.whyLeft[p.awWhy] || AWAYW[p.awWhy] || '(' + p.awWhy + ')') : '') : 'Away';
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
        pop: T.live.length, born: T.P.filter((p) => p.b > d0 && !p.off).length, died: T.P.filter((p) => p.d > d0 && !p.aw).length,
        wed: count('wedding'), div: count('divorce'), shops: shops, mill: T.flags.millClosed || !mill.biz ? 0 : mill.biz.staff.length,
        people: who.map((id) => ({ id: id, fn: ST.full(ST.P(id)), line: lifeLine(ST.P(id), d0) })), events: top, from: d0, to: T.day
      };
    };
    try { ST.coarse = false; const a = run(false), b = run(true); return { ch: ch, a: a, b: b, from: a.from, days: days }; } finally { ST.T = real; ST.C = realC; ST.coarse = coarse; }
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
