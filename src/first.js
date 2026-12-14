// Small Town: rebuilds a town's arrival day in the background, so Rewind can keep an exact copy of it.
// Runs as a Web Worker (app.js starts it), not as a page script: it loads the simulation on its own,
// founds the town from the same seed and start day, and sends back the saved form of the day you arrived.
/* global importScripts, postMessage */
(function (g) {
  'use strict';
  if (typeof importScripts !== 'function') return; // only ever runs inside a worker
  g.global = g;
  importScripts('data.js', 'sim1.js', 'sim2.js', 'sim3.js', 'sim4.js', 'view.js', 'view2.js');
  g.onmessage = (m) => {
    const a = m.data || {}, ST = g.ST;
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
