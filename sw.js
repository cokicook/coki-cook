const CACHE='coki-cook-shell-v10';
const CORE=['./','./index.html','./account.html','./my-recipes.html','./manifest.json','./icon.svg'];

self.addEventListener('install',event=>{
 event.waitUntil(
  caches.open(CACHE)
   .then(cache=>cache.addAll(CORE))
   .then(()=>self.skipWaiting())
 );
});

self.addEventListener('activate',event=>{
 event.waitUntil(
  caches.keys()
   .then(keys=>Promise.all(keys.filter(key=>key.startsWith('coki-cook-shell-')&&key!==CACHE).map(key=>caches.delete(key))))
   .then(()=>self.clients.claim())
 );
});

self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;

 if(req.mode==='navigate'){
  event.respondWith((async()=>{
   try{
    const response=await fetch(req);
    if(response.ok){
     const cache=await caches.open(CACHE);
     await cache.put(req,response.clone());
    }
    return response;
   }catch(error){
    return await caches.match(req)||await caches.match('./index.html')||Response.error();
   }
  })());
  return;
 }

 event.respondWith((async()=>{
  const cached=await caches.match(req);
  if(cached){
   event.waitUntil(fetch(req).then(async response=>{
    if(response.ok){
     const cache=await caches.open(CACHE);
     await cache.put(req,response.clone());
    }
   }).catch(()=>{}));
   return cached;
  }
  try{
   const response=await fetch(req);
   if(response.ok){
    const cache=await caches.open(CACHE);
    await cache.put(req,response.clone());
   }
   return response;
  }catch(error){
   return Response.error();
  }
 })());
});
