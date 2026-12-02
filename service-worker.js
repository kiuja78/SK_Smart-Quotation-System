/* Versioned shell cache; original SK Magic monthly price data is always network loaded. */
const CACHE_NAME='sk-quote-shell-v2.3.1';
const APP_SHELL=[
 './','./index.html','./manifest.webmanifest',
 './assets/style.v1.8.0.css','./assets/detail-polish.v1.9.6.css',
 './assets/feature-curation.v1.9.9.css','./assets/mobile.v2.1.0.css',
 './assets/app.v2.1.0.js','./assets/mobile-pwa.v2.1.0.js',
 './assets/admin-access.v2.2.0.css','./assets/admin-access.v2.2.1.js','./assets/app.v2.3.1.js',
 './assets/skmagic_logo_fitted.png','./assets/skmagic_logo_original.png',
 './assets/pwa-icon-192.png','./assets/pwa-icon-512.png','./assets/pwa-icon-maskable-512.png','./assets/apple-touch-icon.png',
 './assets/product-images.json',
 './assets/vendor/html2canvas-1.4.1.min.js','./assets/vendor/jspdf-2.5.1.umd.min.js'
];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sk-quote-shell-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return; // Do not cache external calculator or CDN.
 const matching=APP_SHELL.find(path=>new URL(path,self.registration.scope).href===url.href);
 if(!matching&&req.mode!=='navigate')return;
 event.respondWith((async()=>{
   try{
     const response=await fetch(req);
     if(response.ok){const cache=await caches.open(CACHE_NAME);await cache.put(req,response.clone());}
     return response;
   }catch(e){
     const cache=await caches.open(CACHE_NAME);
     return (await cache.match(req))||(req.mode==='navigate'?await cache.match('./index.html'):Response.error());
   }
 })());
});
