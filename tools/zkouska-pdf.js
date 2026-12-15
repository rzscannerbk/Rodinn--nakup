#!/usr/bin/env node
// ZKOUŠKA: dovolí obchody stáhnout leták v PDF a je v něm čitelný text? Nic nezapisuje do ostrých cen.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { povoleno } = require('./zkouska-kupi.js');
const START = {
  Kaufland: ['https://prodejny.kaufland.cz/letak.html'],
  Lidl: ['https://www.lidl.cz/c/akcni-letak/s10008644'],
  Albert: ['https://www.albert.cz/aktualni-letaky'],
  Billa: ['https://www.billa.cz/letaky-billa/velky-letak-aktualni', 'https://www.billa.cz/letaky-billa'],
  Penny: ['https://www.penny.cz/nabidky', 'https://www.penny.cz/'],
  COOP: ['https://www.coop.cz/letaky', 'https://www.coop.cz/']
};
const UA = 'RodinnyNakup/1.0 (+https://github.com/rzscannerbk/rodinn--nakup)';
const cekej = ms => new Promise(r => setTimeout(r, ms));
const raw = u => fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'cs' }, signal: AbortSignal.timeout(60000) });
const robots = {};
async function get(u) {
  const { origin, pathname, search } = new URL(u);
  if (!(origin in robots)) {
    const r = await raw(origin + '/robots.txt');
    robots[origin] = r.ok ? await r.text() : r.status === 404 || r.status === 410 ? '' : null;
    console.log(`  robots ${origin}: HTTP ${r.status}`);
  }
  if (robots[origin] === null) throw new Error('robots.txt nepřístupný, nestahuji');
  const v = povoleno(robots[origin], pathname + search);
  if (!v.ok) throw new Error('zakázáno v robots.txt: ' + v.pravidlo);
  await cekej(1000);
  const r = await raw(u);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
const cisti = h => h.replace(/\\u002[fF]/g, '/').replace(/\\\//g, '/').replace(/&amp;|\\u0026/g, '&');
function odkazy(h, base) {
  const s = new Set();
  for (const m of cisti(h).matchAll(/(?:href|src|data-[\w-]+)=["']([^"']+)["']|(https?:\/\/[^\s"'<>\\]+)/g)) { try { const u = new URL(m[1] || m[2], base); if (/^https?:$/.test(u.protocol)) { u.hash = ''; s.add(u.href); } } catch (e) {} }
  return [...s].filter(u => !/\.(png|jpe?g|webp|svg|css|js|woff2?|ico|gif)(\?|$)/i.test(u));
}
const jePdf = u => /\.pdf(\?|$)/i.test(u);
const jeLetak = u => /publitas|let[aá]k|leaflet|flyer|prospekt|katalog|issuu|flipbook/i.test(u);

async function obchod(s) {
  console.log(`\n=== ${s} ===`);
  const pdf = [], dalsi = new Set(); 
  for (const u of START[s]) try {
    const r = await get(u), h = await r.text(), L = odkazy(h, r.url);
    console.log(`  ${u} → ${r.url} (${h.length} znaků)`);
    pdf.push(...L.filter(jePdf)); L.filter(x => !jePdf(x) && jeLetak(x) && x !== r.url).forEach(x => dalsi.add(x));
    if (L.length) break;
  } catch (e) { console.log(`  ${u}: ${e.message}`); }
  console.log('  PDF: ' + pdf.slice(0, 5).join('\n       ') + '\n  odkazy na letáky:\n    ' + [...dalsi].slice(0, 15).join('\n    '));
  const poradi = [...dalsi].sort((a, b) => /publitas|leaflets|letaky\./.test(b) - /publitas|leaflets|letaky\./.test(a));
  for (const u of poradi.slice(0, 4)) { if (pdf.some(jeLetak)) break; try {
    const r = await get(u), h = await r.text(), p = odkazy(h, r.url).filter(jePdf);
    console.log(`  ↳ ${u} (${h.length} znaků): ${p.length} PDF ${p[0] || ''}`); pdf.push(...p);
  } catch (e) { console.log(`  ↳ ${u}: ${e.message}`); } }
  for (const u of [...pdf.filter(jeLetak), ...pdf].slice(0, 2)) try {
    const b = Buffer.from(await (await get(u)).arrayBuffer());
    if (b.subarray(0, 4).toString() !== '%PDF') { console.log('  není to PDF: ' + u); continue; }
    const f = path.join(os.tmpdir(), s + '.pdf'); fs.writeFileSync(f, b);
    const info = execFileSync('pdfinfo', [f]).toString(), t = execFileSync('pdftotext', ['-layout', f, '-'], { maxBuffer: 1e8 }).toString();
    const str = +(info.match(/Pages:\s+(\d+)/) || [])[1];
    console.log(`  STAŽENO ${u}\n  ${(b.length / 1e6).toFixed(1)} MB, ${str} stran, ${t.length} znaků textu, „Kč“ ${(t.match(/Kč/g) || []).length}×, cen ${(t.match(/\d+[,.]\d{2}|\d+\s90\b/g) || []).length}`);
    const p2 = t.split('\f')[1] || t; console.log('  --- ukázka 2. strany ---\n' + p2.replace(/\n\s*\n+/g, '\n').slice(0, 1800));
    return `${s}: PDF ANO, ${str} stran, ${t.length} znaků textu`;
  } catch (e) { console.log(`  ${u}: ${e.message}`); }
  return `${s}: PDF se nepodařilo získat`;
}
(async () => {
  const v = [];
  for (const s of Object.keys(START)) try { v.push(await obchod(s)); } catch (e) { v.push(`${s}: chyba ${e.message}`); }
  console.log('\n=== SOUHRN ===\n' + v.join('\n'));
})();
