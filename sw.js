// service worker: aplikace funguje i bez signálu v obchodě
const VERZE='nakup-1.07';
const SOUBORY=['./','index.html','manifest.json','ikona-180.png','ikona-192.png','ikona-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERZE).then(c=>c.addAll(SOUBORY)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERZE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 // ceny a historie vždy čerstvé ze serveru
 if(/\/(ceny|historie|letaky)\.json$/.test(u.pathname))return;
 // stránka: nejdřív síť, bez signálu z mezipaměti
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(VERZE).then(x=>x.put('index.html',c));return r}).catch(()=>caches.match('index.html')));return}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
