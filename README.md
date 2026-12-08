# Rodinný nákup

Sdílený rodinný nákupní seznam (PWA) s našeptávačem a akčními cenami z letáků
Kaufland, Lidl, Albert, Billa, Globus, Penny a COOP.

- `index.html` – celá aplikace (Firebase Auth + Firestore 11.0.2), verze ve `VER`, novinky v `CHANGELOG`
- `sw.js` – service worker (verze `nakup-X.XX`), `manifest.json`, ikony
- `firestore.rules` – rodiny, položky, pozvánky, hledané zboží
- `ceny.json`, `historie.json` – akce na další den a týdenní historie, aktualizuje noční úloha ve 22:00
- `tools/ceny.js`, `tools/ceny-postup.md` – nástroje a postup pro noční úlohu
- `.github/workflows/firebase-deploy.yml` – push na `main` nasadí hosting a pravidla

Nastavení: v `index.html` vyplnit `FB_CFG`, v `.firebaserc` id projektu,
v GitHubu secret `FIREBASE_SERVICE_ACCOUNT` (JSON klíč servisního účtu).
