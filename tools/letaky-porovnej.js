// Porovná nabídky přečtené z letáků s letaky.json (kupi.cz) a vypíše spolehlivost. node tools/letaky-porovnej.js <složka> <den>
const fs = require('fs'), { nacti, norm, cislo } = require('./letaky-cti.js');
const [D, den] = process.argv.slice(2), { O, L } = nacti(D, den), log = x => console.log('D| ' + x);
L.forEach(l => log(`${l.id} platnost ${l.plat} stran ${l.stran} cen ${l.cen} bez textu ${l.nezarazeno} ${JSON.stringify(l.rozsahy || '')} NADPISY ${l.nadpisy.join(' · ').slice(0, 250)}`));
const V = O.filter(o => o.od <= den && o.do >= den), ku = JSON.parse(fs.readFileSync(__dirname + '/../letaky.json')).a;
const tok = s => norm(s).split(' ').filter(w => w.length > 2 && !/^(aplikaci|pivo|vybrane|druhy|bez|kosti)$/.test(w));
for (const s of ['Kaufland', 'Lidl', 'Albert', 'Billa']) {
  const a = V.filter(o => o.s === s), p = a.filter(o => o.k && !o.mnozstvi);
  log(`=== ${s}: přečteno ${a.length}, potraviny a drogerie ${p.length}, ověřeno cenou za jednotku ${p.filter(o => o.jiste).length}, sporné ${p.filter(o => o.sporne).length}, bez kategorie ${a.filter(o => o.bezKat).length}, podmínka množství ${a.filter(o => o.mnozstvi).length}`);
  let ok = 0, jina = [], chybi = [];
  for (const k of ku[s] || []) { const t = tok(k.n), c = a.map(o => { const u = tok(o.n); return { o, sk: t.filter(w => u.some(x => x.slice(0, 5) === w.slice(0, 5))).length / Math.max(1, Math.min(t.length, 3)) }; }).filter(x => x.sk >= .6 || x.sk >= .3 && x.o.v === cislo(k.c)).sort((x, y) => (y.o.v === cislo(k.c)) - (x.o.v === cislo(k.c)) || y.sk - x.sk);
    if (!c.length) chybi.push(`${k.n} ${k.c}`); else if (Math.abs(c[0].o.v - cislo(k.c)) < .011) ok++; else jina.push(`${k.n} ${k.c} × ${c[0].o.n} ${c[0].o.v}`); }
  log(`kupi ${(ku[s] || []).length}: stejná cena ${ok}, jiná ${jina.length}, nenalezeno ${chybi.length}`); log('JINÁ: ' + jina.join(' | ')); log('CHYBÍ: ' + chybi.join(' | '));
  const po = Math.max(1, Math.floor(p.length / 45)); log('UKÁZKA: ' + p.filter((x, i) => i % po === 0).map(o => `${o.n} ${o.v}/${o.m || '?'}${o.app ? ' A' : ''}${o.jiste ? '' : o.sporne ? ' ??' : ' ?'} [${o.k.slice(0, 5)}]${o.str ? ' s' + o.str : ''} ${o.od.slice(5)}–${o.do.slice(5)}`).join(' | '));
  log('BEZ KATEGORIE: ' + a.filter(o => o.bezKat).slice(0, 60).map(o => o.n + ' ' + o.v).join(' | '));
}
