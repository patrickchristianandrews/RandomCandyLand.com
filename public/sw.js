/* A single network-first offline shell for the site's separately installed PWAs.
 * Do not cache API responses, media, uploads, or cross-origin resources.
 * Never delete caches belonging to WebLLM, models, or other browser runtimes.
 */
const CACHE='random-candy-land-public-v19-directory';
const SHELL=['/','/index.html','/manifest.json','/icon-192.png','/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('random-candy-land-public-') && k !== CACHE).map(k => caches.delete(k)));
    // This root registration previously subscribed visitors to game reminders.
    try { const sub = await self.registration.pushManager?.getSubscription(); if (sub) await sub.unsubscribe(); } catch {}
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin || url.pathname.startsWith('/api/'))return;
  // Hardware updater pages must never be served from the offline cache.
  if(/^\/liquid-wave\/(?:[a-z-]*-install|install)(?:\/|$)/.test(url.pathname)){
    event.respondWith(fetch(new Request(req,{cache:'no-store'})));
    return;
  }
  const allowed=req.mode==='navigate'||['script','style','image','font','manifest'].includes(req.destination)
    || url.pathname.endsWith('.webmanifest');
  if(!allowed)return;
  // Bypass HTTP caches for HTML/CSS/JS so installed PWAs don't keep old goo and navigation.
  const fresh=(req.mode==='navigate'||['script','style'].includes(req.destination))
    ?new Request(req,{cache:'no-store'}):req;
  event.respondWith(fetch(fresh).then(resp=>{
    if(resp.ok&&resp.type==='basic') {
      const response=resp.clone();
      event.waitUntil(caches.open(CACHE).then(c=>c.put(req,response)).catch(()=>{}));
    }
    return resp;
  }).catch(async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(req);
    if(cached)return cached;
    if(req.mode==='navigate' && (url.pathname==='/'||url.pathname==='/index.html'))return (await cache.match('/index.html'))||Response.error();
    if(req.mode==='navigate')return new Response('This page is unavailable offline.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    return Response.error();
  }));
});
