const CACHE='coki-cook-shell-v75';
const CORE=['./','./index.html','./ai.html','./account.html','./my-recipes.html','./fast.html','./add-recipe.html','./store.html','./favorites.html','./shopping-list.html','./meal-planner.html','./pantry.html','./today.html','./assets/coki.css','./assets/coki.js','./manifest.json','./icon.svg','./assets/coki-logo.webp'];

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
  const cachedPromise=caches.match(req,{ignoreSearch:true});
  const networkPromise=fetch(req).then(async response=>{
   if(response.ok){
    const cache=await caches.open(CACHE);
    await cache.put(req,response.clone());
   }
   return response;
  });
  event.waitUntil(networkPromise.then(()=>undefined).catch(()=>undefined));
  event.respondWith(cachedPromise.then(cached=>{
   if(cached)return cached;
   return networkPromise.catch(async()=>{
    return await caches.match('./index.html')||Response.error();
   });
  }));
  return;
 }

 const cachedPromise=caches.match(req);
 const networkPromise=fetch(req).then(async response=>{
  if(response.ok){
   const cache=await caches.open(CACHE);
   await cache.put(req,response.clone());
  }
  return response;
 });
 event.waitUntil(networkPromise.then(()=>undefined).catch(()=>undefined));
 event.respondWith(cachedPromise.then(cached=>cached||networkPromise).catch(()=>networkPromise.catch(()=>Response.error())));
});
