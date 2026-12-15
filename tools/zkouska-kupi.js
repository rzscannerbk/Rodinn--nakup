#!/usr/bin/env node
// ZKOUŠKA: jde z GitHubu stáhnout jedna kategorie z kupi.cz? Nic nezapisuje do ceny.json ani letaky.json.
//   node tools/zkouska-kupi.js [kategorie] [obchod]
const fs = require('fs'), path = require('path');
const [kat = 'mlecne-vyrobky-a-vejce', obchod = 'kaufland'] = process.argv.slice(2);
if (![kat, obchod].every(x => /^[a-z0-9-]+$/.test(x))) { console.error('Neplatná kategorie nebo obchod'); process.exit(1); }
const WEB = 'https://www.kupi.cz', cesta = `/slevy/${kat}/${obchod}`;
const UA = 'RodinnyNakup/1.0 (+https://github.com/rzscannerbk/rodinn--nakup)';
const get = u => fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'cs' }, signal: AbortSignal.timeout(30000) });

// robots.txt: skupina pro náš název, jinak pro *; vyhrává nejdelší pravidlo, při shodě Allow
function povoleno(txt, cil) {
  const skupiny = []; let g = null, pravidla = true;
  for (const r of txt.split(/\r?\n/)) {
    const m = r.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (pravidla) { g = { ua: [], p: [] }; skupiny.push(g); pravidla = false; } g.ua.push(v.toLowerCase()); }
    else if (g && (k === 'allow' || k === 'disallow')) { pravidla = true; if (v) g.p.push([k === 'allow', v]); }
    else if (g) pravidla = true;
  }
  const moje = skupiny.filter(s => s.ua.includes('rodinnynakup'));
  const p = (moje.length ? moje : skupiny.filter(s => s.ua.includes('*'))).flatMap(s => s.p);
  const shoda = p.filter(([, v]) => new RegExp('^' + v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).test(cil))
    .sort((a, b) => b[1].length - a[1].length || b[0] - a[0])[0];
  return { ok: !shoda || shoda[0], pravidlo: shoda ? (shoda[0] ? 'Allow: ' : 'Disallow: ') + shoda[1] : 'žádné' };
}

async function main() {
  const r = await get(WEB + '/robots.txt'), txt = await r.text();
  console.log(`robots.txt: HTTP ${r.status}\n${txt.slice(0, 4000)}\n---`);
  if (r.status !== 404 && !r.ok) throw new Error('robots.txt nejde přečíst, stránku nestahuji');
  const v = r.ok ? povoleno(txt, cesta) : { ok: true, pravidlo: 'robots.txt není' };
  console.log(`${cesta}: ${v.ok ? 'povoleno' : 'ZAKÁZÁNO'} (${v.pravidlo})`);
  if (!v.ok) throw new Error('kupi.cz stahování této stránky zakazuje, končím');
  const s = await get(WEB + cesta), html = await s.text();
  console.log(`stránka: HTTP ${s.status}, ${html.length} znaků, titulek: ${(html.match(/<title>([^<]*)/) || [])[1]}`);
  if (!s.ok) throw new Error('stránku se nepodařilo stáhnout');
  console.log(`zmínky „Kč“: ${(html.match(/Kč/g) || []).length}, JSON-LD bloků: ${(html.match(/application\/ld\+json/g) || []).length}`);
  console.log('odkaz na podmínky: ' + [...new Set(html.match(/href="[^"]*(podmink|pravidla)[^"]*"/gi) || [])].join(' '));
  // ukázka HTML kolem první ceny, podle které se napíše čtení nabídek
  const telo = html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '').replace(/\s+/g, ' '), i = telo.search(/\d Kč|\d&nbsp;Kč/);
  console.log('--- ukázka HTML ---\n' + telo.slice(Math.max(0, i - 3500), i + 5000));
}

// Firestore: vypisuje jen POČET položek, protože záznamy běhů jsou ve veřejném repozitáři vidět
async function seznam() {
  const h = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const pid = h.match(/projectId:'([^']+)'/)[1], key = h.match(/apiKey:'([^']+)'/)[1];
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/hledane?pageSize=300&key=${key}`, { signal: AbortSignal.timeout(30000) });
  console.log(`Firestore: HTTP ${r.status}` + (r.ok ? `, položek na první stránce: ${((await r.json()).documents || []).length}` : ''));
}

if (require.main === module) (async () => {
  try { await seznam(); } catch (e) { console.log('Firestore: ' + e.message); }
  try { await main(); } catch (e) { console.error('CHYBA: ' + e.message); process.exitCode = 1; }
})();
module.exports = { povoleno };
