# Ceny přímo z letáků obchodů (zkouška ve větvi `zkouska-kupi`)

Běží na GitHubu: Actions → „Letáky obchodů (zkouška)“. Ostré `ceny.json` a `letaky.json` nemění.

1. `letaky-stahni.js` stáhne nabídky Kauflandu (data z webu) a PDF letáky Lidlu, Alberta a Billy. Dodržuje robots.txt.
2. `letaky-cti.js` spojí název, cenu, balení a platnost podle polohy na stránce. Cenu ověřuje výpočtem z ceny za jednotku (`jiste`), nejednoznačné nabídky označí `sporne`.
3. `letaky-sestav.js` vyřadí sporné nabídky, nabídky s podmínkou množství a nepotravinářské zboží a zapíše oba soubory ve stejném formátu jako dosud. Když má některý obchod podezřele málo nabídek, skončí chybou.
4. `letaky-porovnej.js` výsledek porovná s `letaky.json` z kupi.cz.

Pravidla pro zboží jsou v `PR` (letaky-sestav.js), kategorie v `KAT` (letaky-cti.js).
