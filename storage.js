// A home-screen Web App has its own iPadOS storage container. Safari is installation only.
export const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const installation = appleTouch && !standalone
export const legacyKey = 'studyquest.v5'
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('quest-record-change'):null
let database
function connect(){
 if(database)return Promise.resolve(database)
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('StudyQuest.Family',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('family')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   database=open.result
   database.onversionchange=()=>{database?.close();database=null}
   database.onclose=()=>{database=null}
   resolve(database)
  }
 })
}
export async function loadFamily(){
 const db=await connect()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('family'),row=tx.objectStore('family').get('current')
  tx.onabort=()=>reject(tx.error)
  tx.oncomplete=()=>resolve(row.result||null)
 })
}
export async function saveFamily(previous,raw,sound){
 const db=await connect()
 return new Promise((resolve,reject)=>{
  let tx
  try{tx=db.transaction('family','readwrite',{durability:'strict'})}
  catch{tx=db.transaction('family','readwrite')}
  const store=tx.objectStore('family'),check=store.get('current')
  let stale=false
  check.onsuccess=()=>{
   if((check.result?.raw??null)!==previous){stale=true;tx.abort();return}
   store.put({raw,sound},'current')
  }
  tx.onabort=()=>reject(Error(stale?'其他窗口已更新计划，请刷新后继续。':'本次未保存，请检查设备空间后重试。'))
  tx.oncomplete=()=>{channel?.postMessage('changed');resolve()}
 })
}
export function watch(fn){if(channel)channel.onmessage=fn}
