// Only public offline artwork and the disconnected page belong in Cache Storage.
const CACHE='vs-offline-2.8.0';
const fallback='/offline.html';
const files=[fallback,'/assets/app/icon-192.png','/assets/logo.jpg','/css/pwa.css?v=43','/js/reconnect.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload',credentials:'omit',redirect:'error'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('vs-offline-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||req.headers.has('authorization')||req.headers.has('range'))return;
  const path=url.pathname;
  if(req.mode==='navigate'&&(path==='/'||path==='/index.html')){
    event.respondWith(fetch(req,{cache:'no-cache'}).catch(async()=>{
      const cache=await caches.open(CACHE);
      return await cache.match(fallback)||Response.error();
    }));
  }else if(files.includes(path+url.search)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(req);
      if(cached)return cached;
      return fetch(req,{cache:'no-cache'});
    })());
  }else if(/^\/(js|css)\/[^/]+\.(js|css)$/.test(path)){
    event.respondWith(fetch(req,{cache:'no-cache'}));
  }
});
