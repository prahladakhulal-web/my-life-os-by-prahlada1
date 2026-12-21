const CACHE='life-os-simple-v2.0.1-receipts-1';
const files=['./','./index.html','./app.js?v=2.0.1'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(files.map(file=>new Request(file,{cache:'reload'})));
 await Promise.allSettled(['./manifest.webmanifest','./icon-192.png','./icon-512.png'].map(f=>cache.add(f)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('life-os-simple-v')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 e.respondWith(fetch(e.request).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||(e.request.mode==='navigate'&&await c.match('./index.html'))||Response.error()}));
});
