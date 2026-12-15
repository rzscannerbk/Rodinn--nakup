// Čtení stažených letáků: PDF (text s polohou) i data Kauflandu → nabídky { s, n, c, m, od, do, jiste, app, k }
const fs = require('fs'), path = require('path');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const cislo = t => parseFloat(String(t).replace(/\s/g, '').replace(',', '.'));
const dek = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const ZAKL = { kg: ['kg', 1], g: ['kg', .001], l: ['l', 1], ml: ['l', .001], cl: ['l', .01], ks: ['ks', 1], kus: ['ks', 1], kusu: ['ks', 1], kusy: ['ks', 1], roli: ['role', 1], role: ['role', 1], davek: ['davka', 1], davka: ['davka', 1], davky: ['davka', 1] };
const J = '(kg|g|ml|cl|l|ks|kus(?:ů|y)?|rolí|role|dávek|dávka|dávky)(?![a-zá-ž])';
const jedn = j => ZAKL[norm(j)];

// KATEGORIE (první shoda vyhrává); null = není potravina ani drogerie
const KAT = [
  [null, /hrack|lego|puzzle|dekorac|svicka ve skle|vonna svick|hrnec|panev|robot|vysavac|telefon|televiz|notebook|naradi|aku |ponozk|mikin|kalhot|tricko|pyzam|boty|obuv|bunda|polstar|deka |povlecen|rucnik|hvezda v|vanocni hvezda|orchidej|kytice|ruze|cyprisek|pokojov|granule|kapsick\w* pro (koc|ps)|pro (kocky|psy)|krmivo|whiskas|pedigree|felix|purina|sheba|svitidl|zarovk|bateri|kvetin|tulipan|hrnek|talir|sklenic|boxer|legin|stromecek|retez|darkov\w+ (tasek|papir)|kniha|hra |ohnostroj|petard/],
  ['Drogerie a domácnost', /praci|avivaz|mycky|na nadobi|toaletni|papirov|kapesnik|uterk|sampon|sprchov|mydlo|deodorant|antiperspirant|zubni|ustni|wc|cistic|cistici|savo|domestos|pleny|plenky|vlozk|tampon|krem na|telov|holic|nahradni hlavice|ziletk|kondicioner|lak na vlasy|odpadky|alobal|pecici papir|houbick|odstranovac|osvezovac|plet|dezinfek|parfem|toaletni voda|ubrousk|vlhcen/],
  ['Pivo a alkohol', /pivo|lezak|radler|vino\b|vina\b|sekt|prosecco|champagne|sampansk|vodka|\brum|whisk|likér|liker|becherovk|fernet|jagermeister|tuzemsk|bozkov|slivovic|\bgin\b|aperol|brandy|cider|griotk|medovin|lihovin|destilat|bourbon|birell|kozel 1|radegast|gambrinus|plzen|pilsner|staropramen|budvar|svijan|bernard|krusovic|frankovka|modry portugal|chardonnay|tramin|muller thurgau|palava|rulandsk|cabernet|merlot|bordeaux|metaxa|captain morgan|jameson|tullamore|jack daniel|ballantine|bohemia demi|mionetto|cinzano|martini|hruskovic|merunkovic|jubilejna|myslivec|republica|bailey|amundsen|finlandia|absolut/],
  ['Nápoje', /limonad|cola|kofola|pepsi|sprite|fanta|dzus|nektar|sirup|mineral|\bvoda\b|mattoni|magnesia|rajec|kava|nescafe|jihlavank|capp?ucc|\bcaj\b|caje|kakao|granko|energetick|red bull|monster|semtex|big shock|tonic|ice tea|ledovy caj|smoothie|napoj(?!.*(mlec|jogurt|kefir|ovesn|sojov))|kapsle|tchibo|jacobs|dolce gusto|lavazza|segafredo|toma\b/],
  ['Mražené a instantní', /mrazen|zmrzlin|nanuk|hranolk|rybi prsty|pizza|instantni pol|polevka instant|cinska pol|carte d|magnum|misa\b|eskymo|pelmen|vitana pol|nudle instant|nowaco|spenat mra/],
  ['Konzervy', /konzerv|fazole v|hrasek|kukurice|cocka v|cizrna|okurky|kyselé|sterilovan|pastik|lancmit|luncheon|tunak v|tunak kous|sardink|leco|rajcata krajen|drcen|loupana rajc|rajcatovy prot|protlak|kompot|zeli steril|moravanka|olivy|cervena repa steril|hotove jidlo|gulas/],
  ['Vaření a pečení', /mouka|cukr|\bsul\b|\bolej|ocet|ryze|testovin|spaget|penne|knedlik v pr|tatarsk|majonez|kecup|horcic|omack|dresink|koreni|bujon|jisk|strouhank|prasek do pec|vanilk|drozdi|\bmed\b|dzem|marmelad|povidl|musli|cornflakes|vlocky|cerealie|kase|rozink|orech|mandle|arasid|kokos strou|poleva|cokolada na var|listove testo|testo|puding|smes do|smes na|sadlo|ztuzen|hera\b|marcipan|kypric|krupic|lusteni|cocka|fazole|pesto|tahini/],
  ['Sladkosti a snacky', /cokolad|bonbon|pralink|susenk|oplatk|tycink|chipsy|brambur|krekr|preclik|popcorn|zvykac|lentilk|nutella|merci|lindt|lindor|milka|orion|raffaello|rocher|toffifee|kinder|figark|studentsk|piskot|pernik|medovnik|makronk|horalky|fidork|snickers|haribo|jojo|zele|lizatk|geisha|snack|slane|stola|panettone|kolekce|adventni kal|nugat|turron|marlenka|bebe|jesenka tub|krupky|krup/],
  ['Mléčné a vejce', /mleko|maslo|margarin|rama\b|flora|perla\b|jogurt|skyr|tvaroh|smetan|\bsyr|eidam|gouda|mozzarell|parmaz|grana pad|cottage|lucina|niva|hermelin|camembert|brie|kefir|acidof|pomazankov|zerve|vejce|puding|termix|dezert|pribinac|lipanek|monte|activi|actimel|cheddar|ementa|blatack|balkan|feta|halloumi|kyska|raclette|parenic|korbac|madeland|jadel|salko|kondenz|rict|mascarp|slehac|mlecn|syrec|tvaruz|olomouck|philadelph|gervais|apetito|smetanit|laktoz|ovesny nap|sojovy nap/],
  ['Maso a ryby', /kurec|kure\b|kruti|kruta|kachn|husa|husi|veprov|hovez|teleci|jehnec|kralik|mlete|maso|rizk|panenk|krkovic|plec|kyta|bucek|bok\b|zebr|losos|kapr|treska|pstruh|tunak|krevet|filet|makrel|sled|candat|stika|tilap|sunka|salam|parky|parek|klobas|slanina|spekack|buřt|burt|uzen|jitrnic|jaternic|prejt|kladensk|debrecin|anglick|vysocin|polican|herkules|gothaj|lovecky|chorizo|prosciut|schwarzwald|fuet|tlacenk|ryb|mor|jatra|svickova|rostbif|steak|cevap/],
  ['Lahůdky', /salat (?!led|hlav|rim|list)|pomazank|hummus|chlebick|lahud|obloz|sandwich|wrap|aspik|bageta plnen|tortilla s|zavinac|matjes|utopen|vlassky/],
  ['Pečivo', /chleb|rohlik|houska|bageta|kaiserk|tortill|croissant|kolac|vanock|kobli|donut|zavin|mazanec|toust|pecivo|veka|loupak|bochan|babovk|satek|raziel|buchta|pita|pletyn|zemle|knack|briosk|mrizka|vafle|pagac|dalamanek|cukrovi/],
  ['Ovoce a zelenina', /banan|jablk|hrusk|pomeranc|mandarink|klementink|citron|limet|grep|pomelo|hrozn|jahod|boruvk|malin|ostruzin|kiwi|avokad|mango|ananas|meloun|kaki|granatov|papaj|papaya|lici|kokos|datl|fik|svest|nektar|broskv|merunk|tresn|rajc|okurk|paprik|cibul|cesnek|brambor|batat|mrkev|salat|rukol|polnic|redkv|cuket|lilek|brokol|kvetak|zampion|houb|kedlub|zeli|kapust|porek|petrzel|celer|dyne|spenat|zazvor|repa|porek|chrest|bylink|pazitk|karambol|kumquat|pastinak|fenykl|hliva|kurkum|maracuj|mucenk|pitahay|draci ovoce/]
];
const kategorie = n => { const t = norm(n); for (const [k, r] of KAT) if (r.test(t)) return k; return undefined; };

const datum = (d, m, ref) => { let r = +ref.slice(0, 4); const M = +m; if (M < +ref.slice(5, 7) - 6) r++; if (M > +ref.slice(5, 7) + 6) r--; return `${r}-${String(M).padStart(2, '0')}-${String(+d).padStart(2, '0')}`; };
const RE_ROZ = /(\d{1,2})\. ?(\d{1,2})\.(?: ?20\d\d)?\s*(?:do|[-–])\s*(?:[a-zá-ž]+\s)?(\d{1,2})\. ?(\d{1,2})\./i;
const rozsah = (t, ref) => { const m = t.match(RE_ROZ); return m && +m[2] <= 12 && +m[4] <= 12 ? [datum(m[1], m[2], ref), datum(m[3], m[4], ref)] : null; };

// velikosti balení a ceny za jednotku z popisu
function udaje(t) {
  const jc = []; let z = t;
  const RU = new RegExp(`(\\d+)\\s*${J}\\s*(?:=|od)\\s*(\\d[\\d ]*(?:,\\d+)?)(?:\\s*Kč)?(?:\\s*(bez Aplikace|s Klubem|s Aplikací|s Lidl Plus)\\s*/?\\s*(\\d[\\d ]*(?:,\\d+)?)\\s*Kč\\s*(Aplikace|bez Klubu))?`, 'gi');
  z = z.replace(RU, (c, q, j, u1, typ, u2) => { const [b, k] = jedn(j); const f = v => cislo(v) / (q * k);
    if (u2) { const klub = /Klubem/i.test(typ); jc.push({ b, v: f(u1), app: klub }, { b, v: f(u2), app: !klub }); } else jc.push({ b, v: f(u1) }); return ' '; });
  const vel = []; let m;
  const RV = new RegExp(`(?:(\\d+)\\s*[x×]\\s*)?(\\d+(?:[.,]\\d+)?)(?:\\s*[-–/]\\s*(\\d+(?:[.,]\\d+)?))?\\s*${J}`, 'gi');
  while ((m = RV.exec(z))) { const [b, k] = jedn(m[4]), n = +(m[1] || 1); for (const x of [m[3], m[2]]) if (x) vel.push({ b, q: n * cislo(x) * k, n, t: x, j: m[4] }); }
  return { jc, vel, zbytek: z };
}
const fmt = x => String(+x.toFixed(3)).replace('.', ',');
function baleni(v) { if (!v) return undefined; const { b, q } = v; if (b === 'role' || b === 'ks') return Number.isInteger(q) && q > 0 ? `${q} ks` : undefined; if (b === 'davka') return undefined; return q < 1 - 1e-9 ? `${fmt(q * 1000)} ${b === 'kg' ? 'g' : 'ml'}` : `${fmt(q)} ${b}`; }
const kc = p => `${p.toFixed(2).replace('.', ',')} Kč`;

const SUM = /^(naše|cena|naše cena|super|super cena|akce|novinka|neporazitelné|platí (do|od)|běžná cena|s lidl plus|ušetřete|jen|pouze|od|do|\*|▼|strana|více (na|informací)|nabídka|region|lidl si|chyby|nelze garant|nepora|xxl|max|tip|megabox|s klubem|s aplikací|s kartou)\b.{0,0}/i;
const jeSum = t => SUM.test(t) && !/^(super\s+\w{4,}|max\s|od\s\w{5,})/i.test(t) || !/[a-zá-ž]{3,}/i.test(t) || /^[-–]?\s*\d+\s*%/.test(t) || /leták|prodejn|otevírací|www\./i.test(t);

function radky(p) {
  const out = []; for (const m of p.matchAll(/<line xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([\s\S]*?)<\/line>/g)) {
    const t = dek([...m[5].matchAll(/<word[^>]*>([^<]*)/g)].map(w => w[1]).join(' ')).trim(), [x0, y0, x1, y1] = m.slice(1, 5).map(Number);
    if (t && y1 - y0 >= 5.4) out.push({ x0, y0, x1, y1, h: y1 - y0, t }); }
  return out;
}
const mezera = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));

function ceny(s, R) {
  const P = [], uz = new Set(), add = (r, v) => { if (v > 0 && v < 20000) P.push({ ...r, v }); uz.add(r); };
  for (const r of R) { let m;
    if (s === 'Lidl') { if (r.h >= 33 && (m = r.t.match(/^(\d{1,4})\.(\d\d|-)\*?$/))) add(r, +m[1] + (m[2] === '-' ? 0 : +m[2] / 100)); }
    else if (s === 'Billa') { if (r.h >= 15 && (m = r.t.match(/^(\d{1,4}),(\d\d|-)$/))) add(r, +m[1] + (m[2] === '-' ? 0 : +m[2] / 100)); }
    else { if (r.h >= 22 && (m = r.t.match(/^(\d{1,4}) (\d0)$/))) add(r, +m[1] + +m[2] / 100); else if (r.h >= 22 && (m = r.t.match(/^(\d{1,4}) ?, ?[-–]$/))) add(r, +m[1]);
      else if (r.h >= 28 && /^\d{1,4}$/.test(r.t)) { const d = R.find(q => q !== r && /^\d0$/.test(q.t) && q.h < r.h * .85 && Math.abs(q.x0 - r.x1) < r.h * .25 && q.y0 < r.y0 + r.h * .5 && q.y1 > r.y0); if (d) { add({ ...r, x1: d.x1 }, +r.t + d.t / 100); uz.add(r); uz.add(d); } } } }
  // vedlejší (menší) cena těsně u hlavní = cena bez aplikace, vynechat
  return { P: P.filter(a => !P.some(b => b !== a && b.h > a.h * 1.5 && mezera(a, b) < b.h * .45 && a.v > b.v)), uz };
}

function shluky(s, R, uz) {
  const T = R.filter(r => !uz.has(r) && !(jeSum(r.t) && !/[=•]/.test(r.t) && !/cena za|bez aplik|bez klubu|s klubem/i.test(r.t) && !new RegExp(`^\\d.*\\s${J}`, 'i').test(r.t)) && !/^\d+[.,]\d\d\/?$/.test(r.t)).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0), C = [];
  for (const r of T) {
    const c = C.filter(c => { const l = c.r[c.r.length - 1], g = r.y0 - l.y1; if (g > l.h * .45 || r.y0 <= l.y0 + l.h * .25) return false;
      if (!(Math.abs(r.x0 - l.x0) <= 3.5 || Math.abs(r.x1 - l.x1) <= 3.5)) return false;
      if (c.det && r.h > c.r[0].h * .88 || r.h > c.r[0].h * 1.25) return false; return true; }).sort((a, b) => b.r[b.r.length - 1].y1 - a.r[a.r.length - 1].y1)[0];
    if (c) { c.r.push(r); if (r.h < c.r[0].h * .88 || /^•/.test(r.t)) c.det = true; } else C.push({ r: [r], det: false });
  }
  return C.map(c => { const h = c.r[0].h, i = c.r.findIndex(r => r.h < h * .88 || /^[•\d]/.test(r.t) && r !== c.r[0] || /cena za/i.test(r.t)); const J2 = i < 0 ? c.r : c.r.slice(0, i), D = i < 0 ? [] : c.r.slice(i);
    return { x0: Math.min(...c.r.map(r => r.x0)), x1: Math.max(...c.r.map(r => r.x1)), y0: c.r[0].y0, y1: c.r[c.r.length - 1].y1, n: J2.map(r => r.t).join(' '), d: D.map(r => r.t).join(' ') }; })
    .filter(c => /[a-zá-ž]{3,}/i.test(c.n) && !/^[•\d=]/.test(c.n) && c.n.length <= 90);
}

function strana(s, html, plat, ref) {
  const w = +(html.match(/width="([\d.]+)"/) || [])[1], H = +(html.match(/height="([\d.]+)"/) || [])[1], R = radky(html), { P, uz } = ceny(s, R), C = shluky(s, R, uz), out = [];
  let def = plat; const nadp = [];
  for (const r of R) { const z = rozsah(r.t, ref); if (!z) { const m = r.t.match(/^(?:super \S+ )?(\d{1,2})\. ?(\d{1,2})\.$/i); if (m && r.h >= 12 && +m[2] <= 12) nadp.push({ ...r, z: [datum(m[1], m[2], ref), datum(m[1], m[2], ref)] }); continue; }
    if (/nabídka.*platí/i.test(r.t)) def = z; else if (r.h >= 8 && !/katalog/i.test(r.t)) nadp.push({ ...r, z }); }
  for (const c of C) { c.u = udaje(c.d); if (!c.u.vel.length) c.u.vel = udaje(c.n).vel; }
  const LIM = { Lidl: 190, Billa: 62, Albert: 78 }[s], dvoj = [];
  for (const c of C) for (const p of P) {
    let d = mezera(c, p); if (s === 'Lidl') { if (Math.abs(p.x0 - c.x0) > 14 || p.y0 < c.y0) continue; d = Math.max(0, p.y0 - c.y1); } if (d > LIM) continue;
    let ok = null, app = false, vel = null;
    if (c.u.jc.length) { ok = false; for (const j of c.u.jc) for (const v of c.u.vel.concat({ b: j.b, q: 1 })) if (v.b === j.b) { const x = j.v * v.q; if (Math.abs(x - p.v) <= .03 + v.q * Math.max(.06, j.v * .0006) && (!ok || v.q !== 1)) { ok = true; app = !!j.app; vel = v; } } }
    if (ok === false) continue;
    dvoj.push({ c, p, d, ok: !!ok, app, vel: vel || c.u.vel[0], sk: ok ? d * .3 : d + 12 }); }
  dvoj.sort((a, b) => a.sk - b.sk); const uC = new Set(), uP = new Set();
  for (const z of dvoj) { if (uC.has(z.c) || uP.has(z.p)) continue; uC.add(z.c); uP.add(z.p);
    const { c, p } = z, okoli = R.filter(r => mezera(r, p) < p.h * .8 || mezera(r, c) < 3).map(r => r.t).join(' ') + ' ' + c.d;
    let pl = def; for (const n of nadp) { const cela = n.x1 - n.x0 > w * .3 || n.y0 < H * .13 && n.x1 - n.x0 > w * .2; if (n.y0 < c.y1 && (cela || c.x1 > n.x0 - 15 && c.x0 < n.x1 + 25)) pl = n.z; }
    const doK = (c.d + ' ' + R.filter(r => /platí do/i.test(r.t) && r.x0 > c.x0 - 12 && r.x0 < c.x0 + 60 && r.y1 <= c.y1 + 2 && c.y0 - r.y1 < 45).map(r => r.t).join(' ')).match(/platí do (\d{1,2})\. ?(\d{1,2})\./i);
    if (doK) pl = [pl && pl[0], datum(doK[1], doK[2], ref)];
    const jineJiste = !z.ok && dvoj.some(q => q.p === p && q.c !== c && q.d < z.d + 10);
    const n = c.n.replace(/\s+/g, ' ').replace(/[,\s]+$/, '').replace(/[¹²³*]+$/, '');
    out.push({ s, n, v: p.v, m: baleni(z.vel) || (/cena za (\d*) ?(kg|100 g)|volný|volná/i.test(c.d) && /1 kg/.test(c.d) ? '1 kg' : undefined), od: pl && pl[0], do: pl && pl[1], jiste: z.ok, sporne: jineJiste,
      app: z.app || s === 'Lidl' && R.some(r => /s lidl plus/i.test(r.t) && Math.abs(r.x0 - c.x0) < 25 && r.y0 > c.y0 && r.y0 < p.y1) || s === 'Billa' && /s klubem/i.test(okoli) && !z.ok,
      mnozstvi: /při koupi|při nákupu|od \d+ ?ks|\d+ ?\+ ?\d+ zdarma|\d bal\.|1 ks za/i.test(okoli) }); }
  return { out, nezarazeno: P.length - uP.size, cen: P.length, nadp };
}

function pdfLetak(l, html, ref) {
  const P = html.split('<page ').slice(1).map(p => '<page ' + p); let pl = rozsah(decodeURIComponent(decodeURIComponent(l.url)).split('/').pop().replace(/(\d\d)-(\d\d)-(?=\d\d-\d\d-20)/, '$1. $2. - ').replace(/(\d\d)-(\d\d)-20\d\d/, '$1. $2.'), ref);
  if (!pl) { const c = {}; for (const p of P.slice(0, 60)) for (const r of radky(p)) { const z = /katalog/i.test(r.t) ? null : rozsah(r.t, ref); if (z && z[1] > z[0] && (new Date(z[1]) - new Date(z[0])) / 864e5 <= 8) c[z] = (c[z] || 0) + 1; } const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; pl = t && t[0].split(','); l.rozsahy = c; }
  if (!pl && l.od) pl = [l.od, l.do]; l.plat = pl;
  const v = P.map(p => strana(l.obchod, p, pl, ref)); l.stran = P.length; l.cen = v.reduce((a, x) => a + x.cen, 0); l.nezarazeno = v.reduce((a, x) => a + x.nezarazeno, 0); l.nadpisy = [...new Set(v.flatMap((x, i) => x.nadp.map(n => `s${i + 1}:${n.t}`)))];
  return v.flatMap((x, i) => x.out.map(o => ({ ...o, str: i + 1 })));
}

const KAUF = { '01_': 'Maso a ryby', '01a': 'Maso a ryby', '02_': 'Ovoce a zelenina', '03_': 'Mléčné a vejce', '04_': 'Mražené a instantní', '05_': 'Lahůdky', '06_': 'Vaření a pečení', '07_': 'Sladkosti a snacky', '08_': 'Nápoje', '09_': 'Drogerie a domácnost' };
function kaufland(L) {
  return L.map(o => { const cs = x => String(x || '').replace(/\s+/g, ' ').trim(), lp = o.loyaltyFormattedPrice && cislo(o.loyaltyFormattedPrice), v = lp && (!o.price || lp < o.price) ? lp : o.price; if (!v) return null;
    const sub = cs(o.subtitle).replace(/,? ?(různé druhy|vybrané druhy).*$/i, ''), n = cs(`${o.title} ${sub}`).replace(/´/g, "'"), u = udaje(cs(o.unit)), u2 = udaje(cs(o.detailDescription) + ' ' + cs(o.subtitle)); let vel = u.vel[0], b = (o.basePrice || '').replace(/[()]/g, '').replace(/^=/, ''), jc = udaje(b.replace(/(\d+ (?:kg|g|l|ml|kus|dávka)) ([\d,]+).*/, '$1 = $2 Kč')).jc, jiste = true;
    if (jc[0] && !lp) { const s = u.vel.concat(u2.vel).find(x => x.b === jc[0].b && Math.abs(x.q * jc[0].v - v) <= .05 + x.q * .06); if (s) vel = s; else if (vel && vel.b === jc[0].b) jiste = false; }
    return { s: 'Kaufland', n, v, m: baleni(vel), od: o.dateFrom, do: o.dateTo, jiste, app: !!(lp && v === lp), mnozstvi: /při (koupi|nákupu)|od \d+ ?ks/i.test(JSON.stringify(o)), kk: o.kat }; }).filter(Boolean);
}
function nacti(D, ref) {
  const K = kaufland(JSON.parse(fs.readFileSync(path.join(D, 'Kaufland.json')))), L = JSON.parse(fs.readFileSync(path.join(D, 'letaky.json'))), out = K;
  for (const l of L) out.push(...pdfLetak(l, fs.readFileSync(path.join(D, l.id + '.html'), 'utf8'), ref));
  for (const o of out) { const k = kategorie(o.n), kf = o.kk && KAUF[o.kk.slice(0, 3)]; o.k = o.s === 'Kaufland' ? (o.kk && !kf ? (/^(0000|CZ|default)/.test(o.kk) ? k : null) : k || kf) : k; if (o.k === undefined) o.bezKat = true; }
  return { O: out, L };
}
module.exports = { _radky: radky, nacti, norm, kategorie, kc, cislo, udaje, baleni };
