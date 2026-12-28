// Cards tied to a date (PLAN-REAL 1.8, from S5-A): Thanksgiving, and later Memorial Day, fair week, the opener, a
// strike, a snow day. atDate(T, y, m, d) plays a copy of the town forward a day at a time (the past's coarse steps off,
// as TIME.peek plays) to that date (m counted from 0, as ST.realDay) and returns the copy, left as ST.T. The town passed
// in is not touched: give ST.T = T back when done. nextHoliday(T, k) is the next day (from tomorrow) that ST.hol names k,
// as [y, m, d]. Needs the sim files already loaded into global.ST. Run alone for its self-test: node tests/dated.js
function atDate(T, y, m, d) {
  const ST = global.ST; ST.T = T;
  const copy = ST.unpack(ST.pack()), day = ST.dnum(y, m, d);
  if (day < copy.day) throw new Error('atDate: ' + y + '-' + (m + 1) + '-' + d + ' is before the town\'s day');
  const c0 = ST.coarse; ST.coarse = false;
  try { while (copy.day < day) ST.stepDay(); } finally { ST.coarse = c0; }
  return copy;
}
function nextHoliday(T, k) {
  const ST = global.ST, T0 = ST.T; ST.T = T;
  try { for (let d = T.day + 1; d < T.day + 800; d++) if (ST.hol(d) === k) { const c = ST.ymd(d); return [c.y, c.m, c.d]; } } finally { ST.T = T0; }
  return null;
}
module.exports = { atDate, nextHoliday };
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  ['data', 'sim1', 'sim2', 'sim3', 'sim4'].concat(['sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'].filter((f) => fs.existsSync(path.join(__dirname, '../src/' + f + '.js')))).forEach((f) => require('../src/' + f + '.js'));
  const ST = global.ST, F = require('./found.js'), T = F.found(7, null, { history: false });
  const want = nextHoliday(T, 'thanks'), before = ST.pack(), C = atDate(T, want[0], want[1], want[2]);
  const ok = ST.hol(C.day) === 'thanks' && ST.ymd(C.day).d === want[2] && (ST.T = T, ST.pack()) === before;
  console.log(ok ? 'dated.js: OK (Thanksgiving ' + want.join('-') + ')' : 'dated.js: FAIL');
  process.exit(ok ? 0 : 1);
}
