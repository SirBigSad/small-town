// Writes an old-save fixture from the code as it is now: seed 7, founded, two years of play, the lighter save, gzipped.
// Run before a stage's first edit, so the next build can prove it still opens this build's saves:
//   node tests/mkfixture.js tests/old-save-prev.json.gz
// It only reads the simulation; it never changes a source file.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SIMS = ['sim5', 'sim6', 'sim7', 'sim8', 'sim9', 'sim10', 'sim11', 'sim12', 'sim13', 'sim14', 'sim15', 'sim16', 'sim17', 'sim18'].filter((f) => fs.existsSync(path.join(__dirname, '../src/' + f + '.js')));
['data', 'sim1', 'sim2', 'sim3', 'sim4'].concat(SIMS, ['view', 'view2']).forEach((f) => require('../src/' + f + '.js'));
const ST = global.ST, out = process.argv[2];
if (!out) { console.log('usage: node tests/mkfixture.js out.json.gz'); process.exit(1); }
const T = ST.newTown(7, ST.realDay(2026, 11, 13));
ST.coarse = true; try { ST.runTo(T.start - 1); } finally { ST.coarse = false; }
for (let i = 0; i < 730; i++) ST.stepDay();
const str = ST.packLight();
fs.writeFileSync(out, zlib.gzipSync(str, { level: 9 }));
console.log('wrote', out, Math.round(str.length / 1024), 'KB (', Math.round(fs.statSync(out).size / 1024), 'KB gzipped ), day', ST.dateStr ? ST.dateStr(T.day) : T.day, 'sim', ST.SIM);
