#!/usr/bin/env node
// Nástroje pro noční přepočet cen z letáků (spouští naplánovaná úloha ve 22:00).
//   node tools/ceny.js hledane    → zboží, které rodiny hledají (z Firestore), jinak katalog
//   node tools/ceny.js katalog    → zboží z katalogu našeptávače
//   node tools/ceny.js kontrola   → kontrola ceny.json
//   node tools/ceny.js historie   → doplní nejnižší ceny z ceny.json do historie.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OBCHODY = ['Kaufland', 'Lidl', 'Albert', 'Billa', 'Globus', 'Penny', 'COOP'];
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
      if (Date.now() - t < 60 * 864e5) out.push({ n: f.n.stringValue, id: d.name.split('/').pop() });
    });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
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
    try { const L = await hledane(); L.forEach(x => console.log(`${x.id}\t${x.n}`)); console.error(`(${L.length} hledaných položek)`); }
    catch (e) { console.error('Firestore nedostupný (' + e.message + '), použij WebFetch podle postupu nebo katalog.'); process.exit(2); }
  }
  else if (cmd === 'kontrola') kontrola();
  else if (cmd === 'historie') historie();
  else console.log('Použití: node tools/ceny.js hledane|katalog|kontrola|historie');
})();
