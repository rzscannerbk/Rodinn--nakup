#!/usr/bin/env node
// Stáhne oficiální letáky (Kaufland, Lidl, Albert, Billa) do složky: node tools/letaky-stahni.js <složka>
// Respektuje robots.txt; na ochranu proti robotům nesahá. PDF převádí na text s polohou slov (pdftotext -bbox-layout).
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { povoleno } = require('./zkouska-kupi.js');
const CIL = process.argv[2] || 'letaky-data';
const UA = 'RodinnyNakup/1.0 (+https://github.com/rzscannerbk/rodinn--nakup)';
const raw = u => fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'cs' }, signal: AbortSignal.timeout(90000) });
const robots = {};
async function get(u) {
  const { origin, pathname, search } = new URL(u);
  if (!(origin in robots)) {
    const r = await raw(origin + '/robots.txt'), b = await r.text();
    const ochrana = r.headers.get('cf-mitigated') || /Just a moment|captcha/i.test(b);
    // úložiště S3 hlásí chybějící soubor jako 403 AccessDenied → bere se jako „robots.txt není“
    robots[origin] = r.ok ? b : !ochrana && ([404, 410].includes(r.status) || /<Code>AccessDenied<\/Code>/.test(b)) ? '' : null;
  }
  if (robots[origin] === null) throw new Error(origin + ': robots.txt nepřístupný');
  const v = povoleno(robots[origin], pathname + search);
  if (!v.ok) throw new Error(u + ' zakázáno v robots.txt');
  await new Promise(r => setTimeout(r, 1000));
  const r = await raw(u); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r;
}
const cisti = h => h.replace(/\\u002[fF]/g, '/').replace(/\\\//g, '/').replace(/&amp;|\\u0026/g, '&').replace(/&quot;/g, '"');
const uloz = (f, d) => fs.writeFileSync(path.join(CIL, f), d);
const letaky = [];
async function pdf(obchod, u, od, do_) {
  const id = `${obchod}-${letaky.length}`, f = path.join(CIL, id + '.pdf');
  const b = Buffer.from(await (await get(u)).arrayBuffer()); if (b.subarray(0, 4).toString() !== '%PDF') throw new Error('není PDF: ' + u);
  fs.writeFileSync(f, b);
  execFileSync('pdftotext', ['-bbox-layout', f, path.join(CIL, id + '.html')], { stdio: 'ignore' }); fs.unlinkSync(f);
  letaky.push({ id, obchod, od, do: do_, url: u }); console.log(`${id}: ${(b.length / 1e6).toFixed(1)} MB ${od || ''} ${do_ || ''} ${decodeURIComponent(u).split('/').pop().slice(0, 140)}`);
}
// všechny nabídky z dat vložených do stránky: objekty začínající daným klíčem (vyvážené závorky)
function objekty(t, klic) {
  const out = new Map(); let i = 0;
  while ((i = t.indexOf(`{"${klic}":`, i)) >= 0) { let d = 0, s = false, j = i; for (; j < t.length; j++) { const c = t[j]; if (s) { if (c === '\\') j++; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === '{') d++; else if (c === '}' && !--d) break; }
    try { const o = JSON.parse(t.slice(i, j + 1)); out.set(o[klic], o); } catch (e) {} i++; }
  return [...out.values()];
}
const publitas = h => [...new Set([...h.matchAll(/https:\/\/view\.publitas\.com\/[^"'\s<>\\]+\.pdf[^"'\s<>\\]*/g)].map(m => m[0]))];
const KROKY = {
  async Kaufland() {
    const m = new Map();
    for (const w of ['current', 'next']) {
      const h = await (await get(`https://prodejny.kaufland.cz/nabidka/prehled.html?kloffer-week=${w}`)).text();
      let L = objekty(h, 'offerId'); if (!L.length) L = objekty(h.replace(/&quot;/g, '"').replace(/&amp;/g, '&'), 'offerId');
      // kategorie = poslední "name" před nabídkou (každá nabídka je i v tematických kategoriích, přednost mají 01–12)
      const hh = h.includes('{"offerId"') ? h : h.replace(/&quot;/g, '"'); let kat = '';
      const k = {}; for (const x of hh.matchAll(/"name":"([^"]+)","displayName"|"offerId":"([^"]+)"/g)) if (x[1]) kat = x[1]; else if (!k[x[2]] || /^\d\d[a_]/.test(kat)) k[x[2]] = kat;
      L.forEach(o => m.set(o.offerId, { ...o, kat: k[o.offerId] }));
    }
    uloz('Kaufland.json', JSON.stringify([...m.values()].map(({ listImage, listImageRenditions, detailImages, video, ...o }) => o))); console.log('Kaufland: ' + m.size + ' nabídek');
  },
  async Lidl() {
    const h = cisti(await (await get('https://www.lidl.cz/c/akcni-letak/s10008644')).text());
    const ids = [...new Set([...h.matchAll(/\/l\/cs\/letak\/(akcni-letak[\w-]+)/g)].map(m => m[1]))];
    for (const id of ids.slice(0, 4)) { const f = (await (await get(`https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier=${id}&region_id=0&region_code=0`)).json()).flyer;
      await pdf('Lidl', f.pdfUrl, f.offerStartDate, f.offerEndDate); }
  },
  async Albert() {
    const L = publitas(cisti(await (await get('https://www.albert.cz/aktualni-letaky')).text())).filter(u => /HM_akcni_letak/i.test(u));
    for (const u of L.slice(0, 2)) await pdf('Albert', u);
  },
  async Billa() {
    const h = cisti(await (await get('https://www.billa.cz/letaky-billa')).text());
    const s = [...new Set((h.match(/\/letaky-billa\/[\w-]*letak[\w-]*/g) || []).concat('/letaky-billa/velky-letak-aktualni'))]; console.log('Billa stránky: ' + s.join(' '));
    const videno = new Set(publitas(h)); for (const u of videno) await pdf('Billa', u);
    for (const p of s.slice(0, 8)) try { for (const u of publitas(cisti(await (await get('https://www.billa.cz' + p)).text()))) if (!videno.has(u)) { videno.add(u); await pdf('Billa', u); } } catch (e) { console.log('Billa ' + e.message); }
  }
};
(async () => {
  fs.mkdirSync(CIL, { recursive: true });
  for (const [s, f] of Object.entries(KROKY)) try { await f(); } catch (e) { console.log(`${s}: CHYBA ${e.message}`); }
  uloz('letaky.json', JSON.stringify(letaky, null, 1));
})();
