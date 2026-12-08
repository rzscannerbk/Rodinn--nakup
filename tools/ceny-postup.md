# Noční přepočet cen z letáků (každý den ve 22:00)

Cíl: do `ceny.json` zapsat **akční** nabídky platné **zítra** pro zboží, které rodiny mají v seznamech, z obchodů **Kaufland, Lidl, Albert, Billa, Globus, Penny, COOP**. Aplikace z nich ukáže nejlevnější obchod, odhad ceny nákupu a v detailu položky všechny akce a historii cen.

## Postup

1. Zítřejší datum = `den` (RRRR-MM-DD, časové pásmo Europe/Prague).
2. Seznam zboží: `node tools/ceny.js hledane` (vypíše `klíč<TAB>název`).
   - Když Firestore z příkazové řádky nejde, načti přes WebFetch
     `https://firestore.googleapis.com/v1/projects/<projectId>/databases/(default)/documents/hledane?pageSize=300&key=<apiKey>`
     (projectId a apiKey jsou v `index.html` v `FB_CFG`) a vezmi pole `n`. Klíč = id dokumentu.
   - Když nejde ani to, vezmi nejběžnější zboží z `node tools/ceny.js katalog` (mléko, máslo, vejce, rohlíky, chléb, kuřecí prsa, jogurty, sýry, ovoce, zelenina, toaletní papír…).
3. Pro každé zboží najdi akce. Nejlepší zdroj je kupi.cz:
   - `https://www.kupi.cz/sleva/<název-bez-diakritiky-s-pomlckami>` (např. `kureci-prsa`, `skyr`, `maslo`), případně obecnější slug (`jogurt`, `syr`, `toaletni-papir`),
   - jinak WebSearch `kupi.cz sleva <zboží>`, případně letáky obchodů.
   - Šetři volání: jedna stránka často pokryje víc položek.
4. Ber jen nabídky, které:
   - jsou z uvedených 7 obchodů (Penny Market zapisuj jako `Penny`, COOP / Jednota jako `COOP`),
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

## Kontrola a nasazení

1. `node tools/ceny.js kontrola` musí vypsat OK.
2. `node tools/ceny.js historie` doplní nejnižší ceny do `historie.json` (graf v detailu položky).
3. Commit **jen** `ceny.json` a `historie.json` se zprávou `Ceny z letáků <den>`, push na `main`. GitHub Action nasadí na Firebase sama. Jiné soubory neměň.
4. Ověř, že běh akce „Nasazení na Firebase“ doběhl úspěšně.
5. Shrnutí: kolik položek je v akci a kolik nabídek je v jednotlivých obchodech.
