// Small Town: work done in the background, away from the screen. Runs as a Web Worker (app.js starts it), not as a page script.
// Without a job it rebuilds a town's arrival day, so Rewind can keep an exact copy of it: it founds the town from the
// same seed and start day and sends back the saved form of the day you arrived.
// With job 'whatif' it plays a saved town's next year twice ("What if?", in time.js) and sends back both versions.
/* global importScripts, postMessage */
(function (g) {
  'use strict';
  if (typeof importScripts !== 'function') return; // only ever runs inside a worker
  g.global = g;
  importScripts('data.js', 'sim1.js', 'sim2.js', 'sim3.js', 'sim4.js', 'sim5.js', 'view.js', 'view2.js', 'time.js');
  g.onmessage = (m) => {
    const a = m.data || {}, ST = g.ST;
    if (a.job === 'whatif') {
      try { postMessage({ ok: 1, job: 'whatif', key: a.key, res: ST.TIME.whatIf(a.str, a.ch, a.days || 365) }); } catch (e) { postMessage({ ok: 0, job: 'whatif', key: a.key, err: String(e && e.message || e) }); }
      return;
    }
    try {
      const T = ST.newTown(a.seed, a.start, a.name); T.sim = ST.SIM;
      ST.coarse = true; ST.runTo(T.start - 1); ST.coarse = false; ST.stepDay();
      postMessage({ ok: 1, str: ST.pack() });
    } catch (e) {
      ST.coarse = false;
      postMessage({ ok: 0, err: String(e && e.message || e) });
    }
  };
})(typeof self !== 'undefined' ? self : this);
