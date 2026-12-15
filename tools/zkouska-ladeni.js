const fs = require('fs'), D = process.argv[2] + '/', log = x => console.log('D| ' + x);
const { _radky: radky } = require('./letaky-cti.js');
const K = JSON.parse(fs.readFileSync(D + 'Kaufland.json'));
for (const r of [/^Liči/, /Rib Eye/, /^Mango/, /Pribin/, /^Flora/, /Klementin|Mandarin/, /cibul/i]) K.filter(o => r.test(o.title + ' ' + o.subtitle)).slice(0, 3).forEach(o => log(JSON.stringify({ ...o, vendorLogos: 0, infoLogos: 0 }).slice(0, 520)));
for (const l of JSON.parse(fs.readFileSync(D + 'letaky.json')).filter(l => /Albert-3|Billa-5/.test(l.id))) {
  const P = fs.readFileSync(D + l.id + '.html', 'utf8').split('<page ').slice(1).map(p => radky(p));
  P.forEach((R, i) => { const x = R.filter(r => /pátek|neděl|víkend|\bpá\b|od čtvrtka|1[78]\. ?12|20\. ?12|jen v|24\. ?12/i.test(r.t)).map(r => `[${[r.x0, r.y0, r.x1, r.y1].map(Math.round)}] ${r.t.slice(0, 90)}`); if (x.length) log(`${l.id} s${i + 1}: ` + x.slice(0, 8).join(' ¦ ')); });
  const W = /Albert/.test(l.id) ? /krkovice|anglick|lay|studentsk|mango|hermelín|horalk|lipánek|granátov|piškot/i : /pepsi|gambrinus|jameson|jäger|granko|birell|tullamore|lay’?'?s/i;
  let n = 0; P.forEach((R, i) => R.filter(r => W.test(r.t) && r.h > 6).slice(0, 2).forEach(r => { if (n++ > 22) return; log(`${l.id} s${i + 1} OKOLÍ ${r.t}: ` + R.filter(q => q.x1 > r.x0 - 75 && q.x0 < r.x1 + 75 && q.y1 > r.y0 - 60 && q.y0 < r.y1 + 85).map(q => [q.x0, q.y0, q.x1, q.y1].map(Math.round) + ' ' + q.t).join(' ¦ ').slice(0, 1250)); }));
}
