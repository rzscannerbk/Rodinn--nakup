# Noční přepočet cen z letáků (každý den ve 22:00)

**Nejdřív spusť `node tools/ceny.js den`.** Vypíše zítřejší datum a typ běhu:
- **malý běh** (většina nocí): jen část A (ceny pro zboží ze seznamů) + `node tools/ceny.js procistit` (odstraní prošlé akce z celých letáků).
- **VELKÝ běh** (noc před pondělím, středou a čtvrtkem, kdy začínají nové letáky): část A **i** část B (celé letáky).

# Část A: ceny pro zboží ze seznamů (každou noc)

Cíl: do `ceny.json` zapsat **akční** nabídky platné **zítra** pro zboží, které rodiny mají v seznamech, z obchodů **Kaufland, Lidl, Albert, Billa, Penny, COOP**. Aplikace z nich ukáže nejlevnější obchod, odhad ceny nákupu a v detailu položky všechny akce a historii cen.

## Postup

1. Zítřejší datum = `den` (RRRR-MM-DD, časové pásmo Europe/Prague).
2. Seznam zboží: `node tools/ceny.js hledane` (vypíše `klíč<TAB>název`, u některých i `(hledej i jako: …)`).
   - Když má položka další názvy (značka → obecný název, např. Salko → zahuštěné slazené mléko), hledej akce **i pod nimi**. Nalezené nabídky ulož pod **klíčem původní položky**, do `n` dej přesný název z letáku a přidej `"al": "<název, pod kterým jsi to našel>"`. Aplikace pak ukáže, že jde o náhradu.
   - Když Firestore z příkazové řádky nejde, načti přes WebFetch
     `https://firestore.googleapis.com/v1/projects/<projectId>/databases/(default)/documents/hledane?pageSize=300&key=<apiKey>`
     (projectId a apiKey jsou v `index.html` v `FB_CFG`) a vezmi pole `n`. Klíč = id dokumentu.
   - Když nejde ani to, vezmi nejběžnější zboží z `node tools/ceny.js katalog` (mléko, máslo, vejce, rohlíky, chléb, kuřecí prsa, jogurty, sýry, ovoce, zelenina, toaletní papír…).
3. Pro každé zboží najdi akce. Nejlepší zdroj je kupi.cz:
   - `https://www.kupi.cz/sleva/<název-bez-diakritiky-s-pomlckami>` (např. `kureci-prsa`, `skyr`, `maslo`), případně obecnější slug (`jogurt`, `syr`, `toaletni-papir`),
   - jinak WebSearch `kupi.cz sleva <zboží>`, případně letáky obchodů.
   - Šetři volání: jedna stránka často pokryje víc položek.
4. Ber jen nabídky, které:
   - jsou z uvedených 6 obchodů (Penny Market zapisuj jako `Penny`, COOP / Jednota jako `COOP`),
   - **platí zítra** (začínají nejpozději zítra, končí nejdřív zítra),
   - odpovídají zboží (kuřecí prsa = prsní řízky/filety, ne obalované ani marinované; jiná tučnost, mleté místo celých apod. **vynech**),
   - **nemají podmínku množství** („při koupi 2 ks“, „od 12 ks“) – ty vynech,
   - cena jen s věrnostní aplikací (Lidl Plus, Kaufland Card, Penny, Billa Bonus…) je v pořádku, ale do `n` připiš „s aplikací“.
5. U každé položky ulož **všechny** vyhovující nabídky (každý obchod nejvýš jednou, tu nejlevnější za jednotku). Aplikace si je seřadí sama.
6. Zboží, které nikde v akci není, do `ceny.json` **nedávej**.

## Formát `ceny.json`

```json
{
  "u": "2026-12-08T22:10:00+01:00",
  "den": "2026-12-09",
  "zdroj": "kupi.cz",
  "p": {
    "skyr-bily": [
      { "s": "Billa", "c": "24,90 Kč", "m": "140 g", "n": "Skyr bílý Milko", "od": "2026-12-07", "do": "2026-12-13" },
      { "s": "Penny", "c": "26,90 Kč", "m": "150 g", "n": "Skyr natur", "do": "2026-12-10" }
    ]
  }
}
```

- klíč = klíč ze seznamu v kroku 2 (slug: malá písmena bez diakritiky, mezery → pomlčky),
- `s` obchod, `c` akční cena balení („24,90 Kč“), `m` velikost balení (`140 g`, `1 kg`, `1,5 l`, `10 ks`; u volného zboží `1 kg`), `n` název z letáku, `od`/`do` platnost.
- Soubor celý přepiš (staré ceny se nepřenášejí).

# Část B: celé letáky (jen při VELKÉM běhu)

Cíl: do `letaky.json` zapsat **všechny** akce v potravinách a drogerii z obchodů, které platí zítra. Aplikace je ukáže v přehledu „Akce <obchod>“, kde je jde přidat do seznamu.

1. Pro každý obchod a každou kategorii z výpisu `node tools/ceny.js den` načti přes WebFetch
   `https://www.kupi.cz/slevy/<kategorie>/<obchod>` (např. `https://www.kupi.cz/slevy/mlecne-vyrobky-a-vejce/kaufland`, Penny je `penny-market`).
   Stránka ukazuje asi 18 produktů; když je tam „Načíst další zboží“, přidej `?page=2` (nejvýš 2 stránky na kategorii).
   V promptu pro WebFetch žádej u každého produktu: název, cenu, balení/gramáž, platnost (do kdy, případně od kdy), podmínky (množství, aplikace).
2. Ber jen nabídky daného obchodu, platné zítra. **Vynech** nabídky s podmínkou množství („při koupi 2 ks“, „od 12 ks“). Cenu jen s aplikací ber, ale do `n` připiš „(s aplikací)“.
3. Když má produkt víc variant (0,5 l / 1,5 l), ulož nejvýš 2 nejběžnější.
4. Nejvýš **150 nabídek na obchod** (při přebytku vynech nejméně běžné zboží). Šetři volání: když obchod v kategorii nic nemá, nepokoušej se o další stránku.
5. Zapiš `letaky.json` (celý soubor přepiš):

```json
{
  "u": "2026-12-09T22:40:00+01:00",
  "den": "2026-12-10",
  "zdroj": "kupi.cz",
  "a": {
    "Kaufland": [
      { "n": "Banány", "c": "24,90 Kč", "m": "1 kg", "k": "Ovoce a zelenina", "do": "2026-12-13" },
      { "n": "Pivo Pilsner Urquell", "c": "25,90 Kč", "m": "0,5 l", "k": "Pivo a alkohol", "od": "2026-12-10", "do": "2026-12-15" }
    ]
  }
}
```
   `k` = český název kategorie přesně podle výpisu `den` (např. „Mléčné a vejce“). `m` ve tvaru `1 kg`, `500 g`, `0,5 l`, `10 ks`; když gramáž chybí, `m` vynech.
6. `node tools/ceny.js letaky` musí vypsat OK.

Při **malém** běhu letáky nestahuj, jen spusť `node tools/ceny.js procistit`.

## Kontrola a nasazení

1. `node tools/ceny.js kontrola` musí vypsat OK.
2. `node tools/ceny.js historie` doplní nejnižší ceny do `historie.json` (graf v detailu položky).
3. Commit **jen** `ceny.json`, `historie.json` a `letaky.json` se zprávou `Ceny z letáků <den>` (při velkém běhu `Ceny a celé letáky <den>`), push na `main`. GitHub Action nasadí na Firebase sama. Jiné soubory neměň.
4. Ověř, že běh akce „Nasazení na Firebase“ doběhl úspěšně.
5. Shrnutí: typ běhu, kolik položek ze seznamů je v akci a kolik nabídek z celých letáků je v jednotlivých obchodech.
