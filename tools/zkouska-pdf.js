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
    const b = await r.text();
    // 403 z úložiště souborů (S3: AccessDenied) znamená, že robots.txt neexistuje; podle RFC 9309 se bere jako 404.
    // Ochrana proti robotům (Cloudflare apod.) se respektuje a nic se nestahuje.
    const ochrana = r.headers.get('cf-mitigated') || /Just a moment|challenge|captcha/i.test(b);
    const uloziste = r.status === 403 && !ochrana && /<Code>AccessDenied<\/Code>/.test(b);
    robots[origin] = r.ok ? b : [404, 410].includes(r.status) || uloziste ? '' : null;
    console.log(`  robots ${origin}: HTTP ${r.status}` + (r.ok || r.status === 404 ? '' : ` server=${r.headers.get('server')} ochrana=${!!ochrana} tělo: ${b.replace(/\s+/g, ' ').slice(0, 250)}`));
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
const dnes = new Date().toISOString().slice(0, 10);
async function pdfInfo(u, jmeno) {
  const b = Buffer.from(await (await get(u)).arrayBuffer());
  if (b.subarray(0, 4).toString() !== '%PDF') return console.log('  není PDF');
  const f = path.join(os.tmpdir(), jmeno + '.pdf'); fs.writeFileSync(f, b);
  const o = { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] };
  const str = execFileSync('pdfinfo', [f], o).toString().match(/Pages:\s+(\d+)/)[1], t = execFileSync('pdftotext', ['-layout', f, '-'], o).toString();
  console.log(`  STAŽENO ${u.slice(0, 160)}\n  ${(b.length / 1e6).toFixed(1)} MB, ${str} stran, ${t.replace(/\s+/g, ' ').length} znaků textu bez mezer navíc, „Kč“ ${(t.match(/Kč/g) || []).length}×`);
  const p = t.split('\f')[3] || ''; console.log('  --- strana 4 ---\n' + p.replace(/ {3,}/g, '   ').replace(/\n\s*\n+/g, '\n').slice(0, 1500));
}
const kolem = (h, n = 2) => { const t = cisti(h).replace(/<(style|svg)\b[\s\S]*?<\/\1>/g, '').replace(/\s+/g, ' '); let i = 0; for (let j = 0; j < n; j++) { i = t.slice(i).search(/Madeta|[Mm]áslo|[Mm]andarink/) + i + (j ? 0 : 0); if (j < n - 1) i += 3000; } return t.slice(Math.max(0, i - 700), i + 1300); };
const krok = async (n, f) => { console.log(`\n=== ${n} ===`); try { await f(); } catch (e) { console.log(`  CHYBA ${e.message} ${e.cause ? e.cause.code || e.cause.message : ''}`); } };
const ukaz = (h, re, n, d = 1500) => { const t = cisti(h).replace(/\s+/g, ' '); const m = [...t.matchAll(re)]; console.log(`  výskytů ${re}: ${m.length}`); if (m[n]) console.log(t.slice(Math.max(0, m[n].index - d / 2), m[n].index + d)); };
(async () => {
  for (const w of ['current', 'next']) await krok('Kaufland nabídka ' + w, async () => {
    const h = await (await get(`https://prodejny.kaufland.cz/nabidka/prehled.html?kloffer-week=${w}`)).text(), t = cisti(h).replace(/&quot;/g, '"');
    console.log(`  ${h.length} znaků; platnost: ${[...new Set(t.match(/\d{1,2}\. ?\d{1,2}\.(?: ?2026)? ?[–-] ?\d{1,2}\. ?\d{1,2}\.(?: ?2026)?|"date(?:From|To)":"[^"]+"/g) || [])].slice(0, 12).join(' | ')}`);
    ukaz(t, /"price"|formattedPrice|k-price-tag__price/g, 3);
  });
  await krok('Penny web', async () => { const h = await (await get(START.Penny[0])).text(); ukaz(h.replace(/<link[^>]*>/g, ''), /Kč/g, 6, 1800); console.log('  odkazy: ' + odkazy(h, START.Penny[0]).filter(x => /nabidk/.test(x)).slice(0, 30).join(' ')); });
  await krok('Lidl', async () => {
    const r = await get(START.Lidl[0]), h = await r.text(), L = odkazy(h, r.url);
    console.log(`  HTTP ${r.status}, ${h.length} znaků, ${(h.match(/Just a moment|captcha/i) || ['bez ochrany'])[0]}\n  ` + L.filter(x => /letak|leaflet|\.pdf/.test(x)).slice(0, 25).join('\n  '));
    const l = L.find(x => /\/l\/cs\/letak/.test(x)); if (!l) return;
    const g = await (await get(l)).text(), P = odkazy(g, l).filter(jePdf); console.log(`  ↳ ${l}: ${g.length} znaků, PDF: ${P.slice(0, 5).join(' ')}`);
    if (P[0]) await pdfInfo(P[0], 'lidl');
  });
})();
