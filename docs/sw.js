const V='edc5a9ccff',SHELL='rehber-kabuk-'+V;
const FILES=['./','index.html','app.css','app.js','ui.js','metro.js','yol.js','plan.js','bugun.js','harita.js','vendor/leaflet.js','vendor/leaflet.css','vendor/pmtiles.js','vendor/protomaps-leaflet.js','worker.js','guide.json','manifest.webmanifest','icon-180.png','icon-512.png','vendor/ort.wasm.min.mjs','vendor/ort-wasm-simd-threaded.mjs'];
addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(SHELL);await c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));await skipWaiting()})()));
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('rehber-kabuk-')&&k!==SHELL)await caches.delete(k);await clients.claim()})()));
addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const hit=e.request.mode==='navigate'?await caches.match('index.html'):await caches.match(e.request,{ignoreSearch:true,ignoreVary:true});
    return hit||fetch(e.request);
  })());
});
