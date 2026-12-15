// Smí se adresa stahovat podle robots.txt?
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
module.exports = { povoleno };
