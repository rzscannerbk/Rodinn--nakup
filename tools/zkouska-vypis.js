// dočasné: ukázky dat do záznamu běhu
const fs = require('fs'), D = process.argv[2] + '/';
const dek = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const K = JSON.parse(fs.readFileSync(D + 'Kaufland.json'));
const pl = K.filter(o => o.dateFrom <= '2026-12-16' && o.dateTo >= '2026-12-16');
const klice = {}; K.forEach(o => Object.keys(o).forEach(k => klice[k] = (klice[k] || 0) + 1)); console.log('D| ' + JSON.stringify(klice));
for (const k of ['label', 'customerType', 'bonusbuy', 'bbyType', 'priceType']) console.log('D| ' + k + ' ' + JSON.stringify(pl.reduce((a, o) => (a[o[k]] = (a[o[k]] || 0) + 1, a), {})));
for (let i = 0; i < pl.length; i += 26) console.log('D| ' + JSON.stringify(pl[i]).slice(0, 700));
for (const o of K.filter(o => o.loyaltyDiscount || o.bonusbuy).slice(0, 4)) console.log('D| V ' + JSON.stringify(o).slice(0, 1200));
console.log('D| OKOLI ' + fs.readFileSync(D + 'kaufland-okoli-next.txt', 'utf8').replace(/\s+/g, ' ').slice(1200, 3300));
console.log('D| KAT ' + fs.readFileSync(D + 'kaufland-kategorie-next.txt', 'utf8').replace(/\n/g, ' ').slice(0, 3000));
for (const l of JSON.parse(fs.readFileSync(D + 'letaky.json'))) {
  console.log('D| ## ' + l.id + ' ' + l.od + ' ' + l.do + ' ' + decodeURIComponent(decodeURIComponent(l.url)).split('/').pop().slice(-90));
  const P = fs.readFileSync(D + l.id + '.html', 'utf8').split('<page ').slice(1);
  console.log('D| stran ' + P.length + ' slov ' + P.map(p => (p.match(/<word/g) || []).length).join(','));
  const ktere = { 'Lidl-0': [4, 7], 'Lidl-1': [5], 'Albert-3': [3, 7, 12], 'Billa-5': [1, 4, 9] }[l.id] || [];
  for (const n of ktere) { const p = P[n - 1]; console.log(`D| -- strana ${n} ${p.slice(0, 50).replace(/\s+/g, ' ')}`);
    const r = []; for (const m of p.matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)) r.push([m[1], m[2], m[3], m[4]].map(x => Math.round(x)).join(',') + ' ' + dek([...m[5].matchAll(/<word[^>]*>([^<]*)/g)].map(w => w[1]).join(' ')));
    for (let i = 0; i < r.length; i += 12) console.log('D| ' + r.slice(i, i + 12).join(' ¦ ')); }
}
