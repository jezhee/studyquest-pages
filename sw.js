// Only the planner is required at install time. Optional media are fetched in
// short, resumable jobs so iPadOS can suspend the worker between files.
const root=self.registration.scope
const prefix='studyquest@'+root+':'
const release='1.3.5',version=prefix+release
const core=['index.html','app.js','storage.js','planner.js','catalog.js','style.css']
const media=['app.webmanifest','Shard.wav','art/Reader.webp',...[180,192,512].map(n=>'art/'+n+'.png'),
 ...Array.from({length:10},(_,n)=>'art/Atlas'+n+'.webp'),
 ...[0,3,4,5,6,7,8,10,11,13,14,15,16,17,21,22,23,24,25,26,27,28,29,30,32,33,37,38,39].map(n=>'art/card'+n+'.webp'),
 ...Array.from({length:40},(_,n)=>'motion/'+n+'.mp4')]
const paths=[...core,...media],urls=paths.map(path=>new URL(path,root).href)
// 1.3.1 changed only eight movies. Never reuse their target-board versions.
const skyMovies=new Set([7,16,23,25,26,27,28,29].map(id=>new URL('motion/'+id+'.mp4',root).href))
const legacyMedia=[prefix+'1.3.0',prefix+'1.2.6',prefix+'1.2.5',prefix+'1.2.4',prefix+'1.2.3',prefix+'1.2.2',prefix+'1.2.1',prefix+'1.2.0',prefix+'1.1.4',prefix+'1.1.3',prefix+'1.1.2',prefix+'1.1.1']
if(new URL(root).hostname==='127.0.0.1')legacyMedia.push('studyquest-1.3.0','studyquest-1.2.6','studyquest-1.2.5','studyquest-1.2.4','studyquest-1.2.3','studyquest-1.2.2','studyquest-1.2.1','studyquest-1.2.0','studyquest-1.1.4','studyquest-1.1.3','studyquest-1.1.2','studyquest-1.1.1')
const beforeSky=new Set(legacyMedia)
const prior=[prefix+'1.3.4',prefix+'1.3.3',prefix+'1.3.2',prefix+'1.3.1',...legacyMedia]
const pending=new Map()
async function previous(){
 const names=await caches.keys()
 return prior.filter(name=>names.includes(name))
}
async function oldMedia(url){
 for(const name of await previous()){
  if(skyMovies.has(url)&&beforeSky.has(name))continue
  const response=await caches.match(url,{cacheName:name})
  if(response)return response
 }
}
async function download(i){
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),i<core.length?10000:18000)
 try{
  const source=skyMovies.has(urls[i])?urls[i]+'?sky=1':urls[i]
  const response=await fetch(source,{signal:ac.signal,cache:'no-cache',credentials:'same-origin'})
  const type=response.headers.get('Content-Type')||''
  if(response.status!==200||response.redirected||(!paths[i].endsWith('.html')&&/text\/html/i.test(type)))throw Error('response')
  // Consume the body within the timeout. Never commit a partial download.
  const data=await response.arrayBuffer()
  const length=Number(response.headers.get('Content-Length'))
  if(!data.byteLength||(!response.headers.has('Content-Encoding')&&length&&length!==data.byteLength))throw Error('incomplete')
  return new Response(data,{headers:{'Content-Type':type}})
 }finally{clearTimeout(timer)}
}
async function ensure(i){
 const cache=await caches.open(version),url=urls[i]
 if(await cache.match(url))return
 const saved=i>=core.length&&await oldMedia(url)
 const response=saved||await download(i)
 // A manual Files import can finish while this network request is pending.
 if(!await cache.match(url))await cache.put(url,response)
}
function store(i){
 if(!pending.has(i))pending.set(i,ensure(i).finally(()=>pending.delete(i)))
 return pending.get(i)
}
async function install(){
 // Keep the current worker active if the new planner cannot be installed.
 for(let i=0;i<core.length;i+=2){
  await Promise.all(core.slice(i,i+2).map(async(_,j)=>{
   try{await store(i+j)}catch(e){
    if(e.name==='QuotaExceededError')throw e
    await store(i+j)
   }
  }))
 }
 await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(install()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))

async function inspect(){
 const cache=await caches.open(version)
 const keys=new Set((await cache.keys()).map(request=>request.url))
 const missing=urls.flatMap((url,i)=>keys.has(url)?[]:[i])
 if(!missing.length){
  // Don't discard a working older copy until the replacement is complete.
  for(const name of await previous())await caches.delete(name)
 }
 return {release,missing,total:urls.length,core:core.length}
}
self.addEventListener('message',e=>{
 const port=e.ports[0]
 if(!port)return
 e.waitUntil((async()=>{
  try{
   if(e.data==='verify')return port.postMessage(!(await inspect()).missing.length)
   if(e.data==='inspect')return port.postMessage(await inspect())
   if(e.data==='pack')return port.postMessage({version,root,media})
   const i=e.data?.store
   if(!Number.isInteger(i)||i<0||i>=urls.length)throw Error('unknown resource')
   await store(i)
   port.postMessage({ok:true})
  }catch(err){port.postMessage(e.data==='verify'?false:{error:err.name==='QuotaExceededError'?'space':'network'})}
 })())
})
self.addEventListener('fetch',e=>{
 const request=e.request
 if(request.method!=='GET'||request.headers.has('Range'))return
 const url=new URL(request.url)
 if(request.mode==='navigate'&&url.origin+url.pathname===root)url.pathname+='index.html'
 const key=url.origin+url.pathname,i=urls.indexOf(key)
 if(i<0||url.search&&request.mode!=='navigate')return
 e.respondWith((async()=>{
  try{
   const hit=await caches.match(key,{cacheName:version})
   if(hit)return hit
   if(i>=core.length){
    const old=await oldMedia(key)
    if(old)return old
   }
  }catch{} // A storage error must not block the live site.
  return fetch(request)
 })())
})
