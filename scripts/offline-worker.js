// CACHE and FILES are supplied by the production build. Keep each install atomic.
const prefix='veer:'+self.registration.scope+':'
const cacheName=prefix+CACHE
const root=self.registration.scope
const assets=new Set(FILES.map(file=>new URL(file,root).href))
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(
    [...assets].map(url=>new Request(url,{cache:'reload'}))
  )))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const {request}=event
  if(request.method!=='GET')return
  const url=new URL(request.url)
  if(request.mode==='navigate')url.search=''
  const key=url.href===root?root+'index.html':url.href
  if(!assets.has(key))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(key))||fetch(request)))
})
