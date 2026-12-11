#!/usr/bin/env node
// Nástroje pro noční přepočet cen z letáků (spouští naplánovaná úloha ve 22:00).
//   node tools/ceny.js hledane    → zboží, které rodiny hledají (z Firestore) i s dalšími názvy, jinak katalog
//   node tools/ceny.js katalog    → zboží z katalogu našeptávače
//   node tools/ceny.js kontrola   → kontrola ceny.json
//   node tools/ceny.js historie   → doplní nejnižší ceny z ceny.json do historie.json
//   node tools/ceny.js den        → zítřejší datum a jestli je dnes VELKÝ běh (celé letáky)
//   node tools/ceny.js procistit  → z letaky.json odstraní akce, které zítra už neplatí
//   node tools/ceny.js letaky     → kontrola letaky.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OBCHODY = ['Kaufland', 'Lidl', 'Albert', 'Billa', 'Penny', 'COOP'];
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const slug = s => norm(s).replace(/ /g, '-');
const num = t => parseFloat(String(t).replace(/\s/g, '').replace(/[^\d,.]/g, '').replace(',', '.'));

function katalog() {
  const m = html.match(/const KAT=(\{[\s\S]*?\n\});/);
  if (!m) throw new Error('V index.html chybí KAT');
  const KAT = require('vm').runInNewContext('(' + m[1] + ')');
  const out = [];
  for (const [k, v] of Object.entries(KAT)) v.split(',').forEach(x => out.push({ n: x.split('/')[0], k }));
  return out;
}

async function hledane() {
  const pid = (html.match(/projectId:'([^']+)'/) || [])[1];
  const key = (html.match(/apiKey:'([^']+)'/) || [])[1];
  if (!pid || pid === 'DOPLNIT') throw new Error('V index.html není vyplněný projectId');
  const out = [];
  let tok = '';
  do {
    const u = `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/hledane?pageSize=300&key=${key}${tok ? '&pageToken=' + tok : ''}`;
    const r = await fetch(u);
    if (!r.ok) throw new Error('Firestore odpověděl ' + r.status);
    const j = await r.json();
    (j.documents || []).forEach(d => {
      const f = d.fields || {};
      const t = +(f.t && (f.t.integerValue || f.t.doubleValue)) || 0;
      const a = ((f.a && f.a.arrayValue && f.a.arrayValue.values) || []).map(v => v.stringValue).filter(Boolean);
      if (Date.now() - t < 60 * 864e5) out.push({ n: f.n.stringValue, id: d.name.split('/').pop(), a });
    });
    tok = j.nextPageToken || '';
  } while (tok);
  // doplní obecné názvy ze slovníku značek v index.html (SYN), pokud je dokument ještě nemá
  const sm = html.match(/const SYN=(\{[\s\S]*?\});/);
  if (sm) {
    const SYN = require('vm').runInNewContext('(' + sm[1] + ')');
    out.forEach(x => { const t = ' ' + norm(x.n) + ' '; for (const [k, v] of Object.entries(SYN)) if (t.includes(' ' + k.replace(/-/g, ' ') + ' ')) v.split(',').forEach(y => { if (!x.a.some(z => norm(z) === norm(y))) x.a.push(y); }); });
  }
  return out;
}

const zitra = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Prague' })); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// velký běh: zítra začínají nové letáky (pondělí Lidl, středa Albert/Billa/Penny/COOP, čtvrtek Kaufland/Lidl)
const velky = d => [1, 3, 4].includes(new Date(d + 'T12:00:00').getDay());
const KATEGORIE = {
  'ovoce-a-zelenina': 'Ovoce a zelenina', 'pecivo': 'Pečivo', 'mlecne-vyrobky-a-vejce': 'Mléčné a vejce',
  'maso-drubez-a-ryby': 'Maso a ryby', 'lahudky': 'Lahůdky', 'konzervy': 'Konzervy',
  'vareni-a-peceni': 'Vaření a pečení', 'mrazene-a-instantni-potraviny': 'Mražené a instantní',
  'sladkosti-a-slane-snacky': 'Sladkosti a snacky', 'nealko-napoje': 'Nápoje', 'alkohol': 'Pivo a alkohol',
  'drogerie': 'Drogerie a domácnost'
};
const OBCHOD_SLUG = { Kaufland: 'kaufland', Lidl: 'lidl', Albert: 'albert', Billa: 'billa', Penny: 'penny-market', COOP: 'coop' };

function kontrolaLetaku() {
  const fp = path.join(ROOT, 'letaky.json');
  if (!fs.existsSync(fp)) { console.log('letaky.json zatím neexistuje'); return 0; }
  const c = JSON.parse(fs.readFileSync(fp, 'utf8')), err = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.den || '')) err.push('den: chybí');
  let n = 0;
  for (const [s, L] of Object.entries(c.a || {})) {
    if (!OBCHODY.includes(s)) err.push(`neznámý obchod ${s}`);
    if (!Array.isArray(L)) { err.push(`${s}: musí být pole`); continue; }
    if (L.length > 200) err.push(`${s}: ${L.length} nabídek, nejvýš 200`);
    L.forEach((o, i) => {
      n++; const at = `${s}[${i}]`;
      if (!o.n) err.push(`${at}: chybí název n`);
      if (!/^\d+(,\d{1,2})? Kč$/.test(o.c || '')) err.push(`${at}: cena „${o.c}“ musí vypadat jako „24,90 Kč“`);
      if (o.m && !/^[\d,.]+\s*(kg|g|ml|l|ks)$/.test(o.m)) err.push(`${at}: balení „${o.m}“`);
      if (!Object.values(KATEGORIE).includes(o.k)) err.push(`${at}: kategorie „${o.k}“ (povolené: ${Object.values(KATEGORIE).join(', ')})`);
      for (const d of ['od', 'do']) if (o[d] && !/^\d{4}-\d{2}-\d{2}$/.test(o[d])) err.push(`${at}: ${d} není RRRR-MM-DD`);
      if (o.do && c.den && o.do < c.den) err.push(`${at}: akce končí před dnem ${c.den}`);
    });
  }
  if (err.length) { console.log('CHYBY letaky.json:\n' + err.slice(0, 60).join('\n')); return 1; }
  console.log(`OK letaky.json: ${n} nabídek, den ${c.den} (` + Object.entries(c.a).map(([s, L]) => s + ' ' + L.length).join(', ') + ')');
  return 0;
}

function procistit() {
  const fp = path.join(ROOT, 'letaky.json'), d = zitra();
  if (!fs.existsSync(fp)) { console.log('letaky.json neexistuje, není co čistit'); return; }
  const c = JSON.parse(fs.readFileSync(fp, 'utf8'));
  let pred = 0, po = 0;
  for (const s of Object.keys(c.a || {})) {
    pred += c.a[s].length;
    c.a[s] = c.a[s].filter(o => (!o.do || o.do >= d) && (!o.od || o.od <= d));
    po += c.a[s].length;
  }
  c.den = d;
  fs.writeFileSync(fp, JSON.stringify(c));
  console.log(`OK: z letaky.json odstraněno ${pred - po} prošlých akcí, zbývá ${po}, den ${d}`);
}

function kontrola() {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'ceny.json'), 'utf8'));
  const err = [];
  if (!c.u || isNaN(Date.parse(c.u))) err.push('u: chybí nebo není datum');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.den || '')) err.push('den: chybí (RRRR-MM-DD)');
  if (!c.p || typeof c.p !== 'object') err.push('p: chybí');
  let n = 0;
  for (const [k, L] of Object.entries(c.p || {})) {
    if (k !== slug(k)) err.push(`${k}: klíč musí být slug (malá písmena bez diakritiky, pomlčky) → ${slug(k)}`);
    if (!Array.isArray(L) || !L.length) { err.push(`${k}: musí být neprázdné pole nabídek`); continue; }
    L.forEach((o, i) => {
      n++;
      const at = `${k}[${i}]`;
      if (!OBCHODY.includes(o.s)) err.push(`${at}: neznámý obchod ${o.s}`);
      if (!/^\d+(,\d{1,2})? Kč$/.test(o.c || '')) err.push(`${at}: cena musí vypadat jako „24,90 Kč“`);
      if (o.m && !/^[\d,.]+\s*(kg|g|ml|l|ks)$/.test(o.m)) err.push(`${at}: balení „${o.m}“ (např. 140 g, 1 kg, 1,5 l, 10 ks)`);
      for (const d of ['od', 'do']) if (o[d] && !/^\d{4}-\d{2}-\d{2}$/.test(o[d])) err.push(`${at}: ${d} není RRRR-MM-DD`);
      if (o.do && c.den && o.do < c.den) err.push(`${at}: akce končí před dnem ${c.den}`);
      if (o.od && c.den && o.od > c.den) err.push(`${at}: akce začíná až po dni ${c.den}`);
    });
  }
  if (err.length) { console.log('CHYBY:\n' + err.join('\n')); process.exit(1); }
  console.log(`OK: ${Object.keys(c.p).length} položek, ${n} nabídek, den ${c.den}`);
  if (kontrolaLetaku()) process.exit(1);
}

// nejnižší cena za jednotku pro každou položku; jeden záznam na týden, nejvýš 12 týdnů
function historie() {
  const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'ceny.json'), 'utf8'));
  const hp = path.join(ROOT, 'historie.json');
  const h = fs.existsSync(hp) ? JSON.parse(fs.readFileSync(hp, 'utf8')) : { h: {} };
  h.h = h.h || {};
  const week = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  for (const [k, L] of Object.entries(c.p)) {
    let best = null;
    for (const o of L) {
      const P = num(o.c), m = String(o.m || '').match(/([\d.,]+)\s*(kg|g|ml|l|ks)/);
      if (!(P > 0)) continue;
      let v = P, j = 'bal';
      if (m) { let q = num(m[1]); const u = m[2]; if (u === 'kg' || u === 'l') q *= 1000; j = /g$/.test(u) ? 'kg' : /l$/.test(u) ? 'l' : 'ks'; v = j === 'ks' ? P / q : P / q * 1000; }
      if (!best || v < best.v) best = { v: Math.round(v * 100) / 100, j };
    }
    if (!best) continue;
    const r = h.h[k] = h.h[k] || { j: best.j, d: [] };
    if (r.j !== best.j) { r.j = best.j; r.d = []; }
    const w = week(c.den);
    const i = r.d.findIndex(x => week(x[0]) === w);
    if (i >= 0) r.d[i] = [c.den, Math.min(r.d[i][1], best.v)]; else r.d.push([c.den, best.v]);
    r.d = r.d.sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-12);
  }
  h.u = c.u;
  fs.writeFileSync(hp, JSON.stringify(h));
  console.log(`OK: historie ${Object.keys(h.h).length} položek`);
}

(async () => {
  const cmd = process.argv[2];
  if (cmd === 'katalog') katalog().forEach(x => console.log(`${slug(x.n)}\t${x.n}\t${x.k}`));
  else if (cmd === 'hledane') {
    try { const L = await hledane(); L.forEach(x => console.log(`${x.id}\t${x.n}${x.a && x.a.length ? '\t(hledej i jako: ' + x.a.join(', ') + ')' : ''}`)); console.error(`(${L.length} hledaných položek)`); }
    catch (e) { console.error('Firestore nedostupný (' + e.message + '), použij WebFetch podle postupu nebo katalog.'); process.exit(2); }
  }
  else if (cmd === 'kontrola') kontrola();
  else if (cmd === 'historie') historie();
  else if (cmd === 'den') { const d = zitra(); console.log(`zítra ${d} → ${velky(d) ? 'VELKÝ běh (celé letáky)' : 'malý běh (jen seznam)'}`); console.log('kategorie: ' + Object.entries(KATEGORIE).map(([a, b]) => a + '=' + b).join(', ')); console.log('obchody: ' + Object.entries(OBCHOD_SLUG).map(([a, b]) => a + '=' + b).join(', ')); }
  else if (cmd === 'procistit') procistit();
  else if (cmd === 'letaky') process.exit(kontrolaLetaku());
  else console.log('Použití: node tools/ceny.js hledane|katalog|kontrola|historie|den|procistit|letaky');
})();
