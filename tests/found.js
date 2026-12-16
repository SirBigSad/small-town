// The one way a test founds a town (PLAN-REAL 1.1, revision 8). found(seed, start, { history, sim }) founds the town,
// writes its past (coarse, as the app does) unless history is false, and marks the town with the version it was founded
// in (T.sim = ST.SIM, as the app does since build 5), so the laws (src/laws.js) judge it by every law of this version.
// From S1 (build 19) ST.newTown marks it itself; the line below stays for older code under test (tests/bottle.js).
// Pass { sim: false } to leave T.sim as ST.newTown left it: the fingerprints (tests/many.js) hash the town exactly as
// founded, so they never move because of this mark. Needs the sim files already loaded into global.ST.
const START = Math.floor(Date.UTC(2026, 11, 13) / 86400000); // ST.realDay(2026, 11, 13): the start day every test town is founded for
function found(seed, start, opts) {
  const ST = global.ST; opts = opts || {};
  const T = ST.newTown(seed, start == null ? START : start, opts.name);
  if (opts.history !== false) { ST.coarse = true; try { ST.runTo(T.start - 1); } finally { ST.coarse = false; } }
  if (opts.sim !== false) T.sim = ST.SIM;
  return T;
}
module.exports = { found, START };
