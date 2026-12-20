/* Cambia VERSION cada vez que publiques una revisión de los archivos de la app. */
const VERSION = 'v2.0.0';
const PREFIX = 'cobros-pagos:' + self.registration.scope + ':';
const CACHE = PREFIX + VERSION;
const BASE = new URL(self.registration.scope);
const FILES = ['./','./index.html','./styles.css','./core.js','./app.js','./manifest.json','./icon-180.png','./icon-192.png','./icon-512.png'];
const PRECACHE = FILES.map(path => new URL(path,BASE).href);

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(PRECACHE.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith(PREFIX)&&name!==CACHE).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname))return;
  url.search='';url.hash='';
  // Los recursos del mismo paquete se sirven desde una única versión coherente.
  if(PRECACHE.includes(url.href)) {
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(url.href);
      return cached||fetch(event.request);
    })());
  }
});
