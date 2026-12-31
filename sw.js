// Cache only this app's known resources. Never cache login pages, user files or API calls.
const prefix='studyquest@'+self.registration.scope+':'
const version=prefix+'1.1.2'
const paths=['index.html','app.js','storage.js','planner.js','catalog.js','style.css','app.webmanifest','Shard.wav','art/Reader.webp',...[180,192,512].map(n=>'art/'+n+'.png'),...Array.from({length:10},(_,n)=>'art/Atlas'+n+'.webp'),...[0, 3, 4, 5, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 37, 38, 39].map(n=>'art/card'+n+'.webp'),...Array.from({length:40},(_,n)=>'motion/'+n+'.mp4')]
const root=self.registration.scope,urls=paths.map(path=>new URL(path,root).href)
async function populate(){
 const cache=await caches.open(version)
 let i=0
 async function worker(){
  while(i<urls.length){
   const url=urls[i++]
   const res=await fetch(url,{cache:'reload',credentials:'same-origin'})
   if(!res.ok||res.status!==200||(!url.endsWith('.html')&&res.headers.get('Content-Type')?.includes('text/html')))throw Error(url)
   await cache.put(url,res)
  }
 }
 await Promise.all(Array.from({length:4},worker))
 await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(populate()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('message',e=>e.waitUntil((async()=>{
 if(e.data!=='verify')return
 const keys=new Set((await (await caches.open(version)).keys()).map(x=>x.url))
 e.ports[0]?.postMessage(urls.every(url=>keys.has(url)))
})()))
self.addEventListener('fetch',e=>{
 const request=e.request
 if(request.method!=='GET'||request.headers.has('Range'))return
 const url=new URL(request.url)
 if(request.mode==='navigate'&&url.origin+url.pathname===root)url.pathname+='index.html'
 const key=url.origin+url.pathname
 if(!urls.includes(key)||url.search&&request.mode!=='navigate')return
 e.respondWith(caches.open(version).then(c=>c.match(key)).then(hit=>hit||fetch(request)))
})
