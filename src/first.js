// Small Town: work done in the background, away from the screen. Runs as a Web Worker (app.js starts it), not as a page script.
// Without a job it rebuilds a town's arrival day, so Rewind can keep an exact copy of it: it founds the town from the
// same seed and start day and sends back the saved form of the day you arrived.
// With job 'whatif' it plays a saved town's next year twice ("What if?", in time.js) and sends back both versions.
// With job 'twin' (Y82, the Town health check) it founds the twin, seed 7 as in src/twin.js, and sends the fingerprint
// of each of its history years ({year, fp}, then {done}); the phone's tester tools compare them with the computer's.
/* global importScripts, postMessage */
(function (g) {
  'use strict';
  if (typeof importScripts !== 'function') return; // only ever runs inside a worker
  g.global = g;
  importScripts('data.js', 'sim1.js', 'sim2.js', 'sim3.js', 'sim4.js', 'sim5.js', 'sim6.js', 'sim7.js', 'sim8.js', 'sim9.js', 'sim10.js', 'sim11.js', 'sim12.js', 'sim13.js', 'sim14.js', 'sim15.js', 'sim16.js', 'sim17.js', 'sim18.js', 'view.js', 'view2.js', 'time.js', 'twin.js');
  g.onmessage = (m) => {
    const a = m.data || {}, ST = g.ST;
    if (a.job === 'whatif') {
      try { postMessage({ ok: 1, job: 'whatif', key: a.key, res: ST.TIME.whatIf(a.str, a.ch, a.days || 365) }); } catch (e) { postMessage({ ok: 0, job: 'whatif', key: a.key, err: String(e && e.message || e) }); }
      return;
    }
    if (a.job === 'twin') {
      const W = ST.TWIN;
      if (!W || W.sim !== ST.SIM) { postMessage({ ok: 1, job: 'twin', none: 1 }); return; }
      try {
        ST.newTown(W.seed, W.start); ST.coarse = true;
        [10, 20, 40, 60].forEach((y) => { ST.runTo(W.days[y]); postMessage({ ok: 1, job: 'twin', year: y, fp: ST.fp(ST.pack()) }); });
        ST.coarse = false; postMessage({ ok: 1, job: 'twin', done: 1 });
      } catch (e) { ST.coarse = false; postMessage({ ok: 0, job: 'twin', err: String(e && e.message || e) }); }
      return;
    }
    try {
      const T = ST.newTown(a.seed, a.start, a.name); T.sim = ST.SIM;
      ST.coarse = true; ST.runTo(T.start - 1); ST.coarse = false; ST.stepDay();
      postMessage({ ok: 1, str: a.light ? ST.packLight() : ST.pack() });
    } catch (e) {
      ST.coarse = false;
      postMessage({ ok: 0, err: String(e && e.message || e) });
    }
  };
})(typeof self !== 'undefined' ? self : this);
