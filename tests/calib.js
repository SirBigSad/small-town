// The calibration loop shared by tests/real.js and tests/long.js: CPU ms for a fixed piece of work, so speeds measured
// on different machines (or the same machine under load) compare. Divide a CPU time by it, measured with calibrate.cpu.
// The meter is the main thread's CPU time (S1): the whole process's CPU also counts V8's background threads (the
// optimizing compiler, the garbage collector's helpers), which ran to 1.8 times the main thread in play and swung by a
// fifth from run to run, so a stage with more code to compile read slower than it ran. Older Node: the process's.
const cpu = process.threadCpuUsage ? () => { const u = process.threadCpuUsage(); return (u.user + u.system) / 1000; } : () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
// A fixed piece of work, about half a second, shaped like the simulation's own: objects of a few shapes read through one
// place (like people), sparse maps keyed by id (like ties) listed and grown, short arrays made and dropped.
function calibrate() {
  const t = cpu(), objs = []; let s = 0;
  for (let i = 0; i < 1500; i++) { const o = { id: i, a: i & 7, r: {} }; if (i % 3 === 0) o.b = 1; if (i % 5 === 0) o.c = 2; if (i % 7 === 0) o.d = 3; for (let j = 0; j < 30; j++) o.r[(i * 7 + j * 13) % 700] = [j, i, 0, 0, 0]; objs.push(o); }
  for (let n = 0; n < 900; n++) for (let i = 0; i < objs.length; i++) {
    const o = objs[i]; s += o.a + (o.b || 0) + (o.c || 0) + (o.d || 0);
    const x = o.r[(n * 11 + i) % 700]; if (x) x[0] = (x[0] + 1) & 127; else if ((n + i) % 9 === 0) o.r[(n * 11 + i) % 700] = [0, n, 0, 0, 0];
    if ((n + i) % 24 === 0) { const k = Object.keys(o.r); s += k.length + +k[(n + i) % k.length]; if (k.length > 60) o.r = {}; }
    if ((n & 31) === 0) { const arr = [o.a, n, i]; s += arr.length; }
  }
  if (s < 0) console.log(s);
  return cpu() - t;
}
calibrate.cpu = cpu;
calibrate.meter = process.threadCpuUsage ? 'thread' : 'process';
module.exports = calibrate;
