import {items, examples} from './catalog.js'
export const kinds={homework:'作业',reading:'阅读',study:'自学',other:'其他'}
export const ranks=['普通','稀有','史诗','传说'], families=['近战','远射','防具','生灵']
export const limits=[5,9,20,40], odds=[60,26,10,4], costs=[3,9,27,81]
export const pad=n=>String(n).padStart(2,'0')
export const localDay=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const stamp=k=>Date.parse(k+'T12:00:00Z')
export const add=(key,n)=>new Date(stamp(key)+86400000*n).toISOString().slice(0,10)
export const diff=(a,b)=>(stamp(a)-stamp(b))/86400000
export const weekday=k=>new Date(stamp(k)).getUTCDay()
export const firstOf=(key,first)=>add(key,-((weekday(key)+8-first)%7))
export const uid=()=>crypto.randomUUID()
export const norm=name=>name.normalize('NFKC').replace(/\s/g,'').toLowerCase()
// Subject groups time across task types. Old records keep their original icon
// value for backup compatibility, and get a neutral fallback if ambiguous.
export const subjects={english:'英语',math:'数学',chinese:'语文',science:'科学',sport:'运动',music:'音乐',fun:'娱乐',puzzle:'益智'}
export function suggestSubject(name){
 const s=norm(name||'')
 if(/英语|英文|词汇|单词|背词|自然拼读|听力|english|^raz|^ng$|phonics|vocabulary/.test(s))return 'english'
 if(/数学|口算|速算|计算|算术|奥数|几何|代数|分数|方程|乘法|除法|math/.test(s))return 'math'
 if(/科学|物理|化学|生物|天文|观察|实验|编程|science/.test(s))return 'science'
 if(/运动|体育|游泳|篮球|足球|羽毛球|乒乓|网球|跑步|跳绳|体操|舞蹈|训练|sport/.test(s))return 'sport'
 if(/音乐|乐队|钢琴|吉他|小提琴|大提琴|声乐|唱歌|乐器|练琴|架子鼓|乐理|music|piano/.test(s))return 'music'
 if(/益智|象棋|围棋|国际跳棋|拼图|数独|魔方|逻辑|积木|七巧板|chess|puzzle/.test(s))return 'puzzle'
 if(/娱乐|游戏|动画|电影|电视|玩耍|休闲|game/.test(s))return 'fun'
 if(/语文|中文|汉语|汉字|拼音|阅读|晨读|朗读|古诗|背诵|练字|写字|写作|作文|日记|识字|诗词/.test(s))return 'chinese'
 return ''
}
export function subjectOf(task){
 if(Object.hasOwn(subjects,task.subject))return task.subject
 if(task.typeCode==='other'&&task.name?.endsWith('词'))return 'english'
 return suggestSubject(task.name||task.title)
}
export function statsRange(date,period,first){
 if(period==='week'){
  const start=firstOf(date,first)
  return {start,end:add(start,6)}
 }
 if(period==='month'){
  const start=date.slice(0,7)+'-01'
  return {start,end:add(add(start,32).slice(0,7)+'-01',-1)}
 }
 return {start:date,end:date}
}
function statRows(totals,total){
 return Object.entries(totals).map(([id,minutes])=>({id,minutes,share:minutes/total}))
  .sort((a,b)=>b.minutes-a.minutes)
}
// Weekly copies have new IDs, but a task name is unique within a week.
// Group by the same normalized name used when copying, within each slice.
export function studyStats(data,date,period='week',source='all',dimension='subject'){
 const {start,end}=statsRange(date,period,data.first)
 const days=[],totals={},tasks={}
 let total=0
 for(let day=start;day<=end;day=add(day,1)){
  const key=firstOf(day,data.first),d=diff(day,key)
  const row={date:day,total:0,totals:{},entries:[]}
  function record(item,n,kind){
   const subject=subjectOf(item)||'unassigned'
   const id=dimension==='type'?kind:subject
   const name=item.name||item.title,group=tasks[id]??=new Map()
   const key=(kind==='club'?'club:':'work:')+norm(name)
   if(!group.has(key))group.set(key,{name,count:0,minutes:0})
   const task=group.get(key)
   task.count++
   task.minutes+=n
   if(!n)return
   totals[id]=(totals[id]||0)+n
   row.totals[id]=(row.totals[id]||0)+n
   row.total+=n
   total+=n
   row.entries.push({subject,name,kind,minutes:n})
  }
  if(source!=='club')for(const l of data.weeks[key]||[]){
   if(l.done.includes(d))record(l,actual(l,d),Object.hasOwn(kinds,l.typeCode)?l.typeCode:legacy(l.name))
  }
  if(source!=='work')for(const c of sessions(data,key,d)){
   if(c.attended.includes(key))record(c,c.end-c.start,'club')
  }
  days.push(row)
 }
 const rows=statRows(totals,total)
 const breakdowns=Object.fromEntries(rows.map(({id,minutes})=>{
  const parts=[...tasks[id].values()].filter(task=>task.minutes)
   .sort((a,b)=>b.minutes-a.minutes)
   .map(task=>({...task,share:task.minutes/minutes}))
  return [id,parts]
 }))
 return {start,end,days,totals,rows,total,breakdowns,entries:period==='day'?days[0].entries:[]}
}
export function subjectMinutes(data,key){
 return studyStats(data,key).totals
}
export const legacy=name=>/阅读|晨读|绘本|读书|^raz$|^ng$/i.test(name)?'reading':/自学|预习|复习|自习/.test(name)?'study':/跳绳|整理|听力|录音|单词|词汇/.test(name)?'other':'homework'
export const template=first=>examples.map(([name,minutes,goal,icon,days])=>({id:uid(),name,minutes,goal,icon,suggested:days.map(x=>(x+7-first)%7),done:[],typeCode:legacy(name)}))
export const blank=first=>({edition:5,first,weeks:{},rollovers:[],rewardDeck:[],trades:[],clubs:[]})
export const cloneLesson=({name,minutes,goal,icon,suggested,typeCode,subject})=>({id:uid(),name,minutes,goal,icon,suggested:[...suggested],typeCode,subject,done:[]})
export function copyTo(p,key,list){
 const dest=p.weeks[key]??=[], names=new Set(dest.map(l=>norm(l.name)))
 let count=0
 for(const l of list)if(!names.has(norm(l.name))){names.add(norm(l.name));dest.push(cloneLesson(l));count++}
 return count
}
export const left=l=>l.goal-l.done.length
const needed=(l,i)=>l.goal-l.done.filter(d=>d<i).length
export function backlog(l,i){
 let n=l.carryIn||0
 for(let d=0;d<i;d++){if(l.suggested.includes(d))n++;if(l.done.includes(d))n=Math.max(n-1,0)}
 return Math.min(n,needed(l,i))
}
export function roll(p,k){
 if(p.rollovers.includes(k))return
 const list=p.weeks[k]??=[]
 for(const l of p.weeks[add(k,-7)]||[]){
  const due=backlog(l,7)
  if(!due)continue
  const match=list.find(t=>norm(t.name)===norm(l.name))
  if(match) match.carryIn=Math.min(match.goal,due)
  else list.push({...cloneLesson(l),goal:due,carryIn:due,suggested:[]})
 }
 p.rollovers.push(k)
}
export const target=(l,i)=>needed(l,i)>0&&(needed(l,i)>=7-i||l.suggested.includes(i)||backlog(l,i)>0)
export const priority=(l,i)=>l.done.includes(i)?4:left(l)<=0?5:left(l)===7-i?0:left(l)>7-i?1:target(l,i)?2:3
export const sum=(list,fn)=>list.reduce((n,x)=>n+fn(x),0)
export function agenda(list,i){
 const groups=Array.from({length:6},()=>[])
 for(const t of list)groups[priority(t,i)].push(t)
 const [daily,behind,planned,flex,checked]=groups, due=[...daily,...behind,...planned]
 const stars=checked.filter(t=>target(t,i)).length
 return {daily,behind,planned,flex,checked,due,stars,extra:checked.length-stars,targets:stars+due.length,total:sum(list,t=>t.goal),completed:sum(list,t=>t.done.length)}
}
export const board=list=>[...list.filter(left),...list.filter(l=>!left(l))]
// Reorder only the matching section. A completed task keeps its place in
// the underlying weekly plan, including when an unrelated task is moved.
export function reorder(list,source,target){
 const task=list.find(l=>l.id===source)
 assert(task)
 const slots=list.map((l,i)=>!!left(l)===!!left(task)?i:-1).filter(i=>i>=0)
 const rows=slots.map(i=>list[i])
 const from=rows.indexOf(task),to=rows.findIndex(l=>l.id===target)
 assert(to>=0,'只能在同一组内排序。')
 rows.splice(from,1)
 rows.splice(to,0,task)
 slots.forEach((i,j)=>{list[i]=rows[j]})
}
export function assert(ok,message='备份中的数据不完整，请检查文件。'){if(!ok)throw Error(message)}
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
export function toggle(l,k,d,today,entry){
 assert(int(d,0,6)&&add(k,d)<=today,'还没到这一天。')
 if(l.done.includes(d)){l.done=l.done.filter(n=>n!==d);if(l.logs)delete l.logs[d];return false}
 assert(left(l)>0,'已完成本周目标。')
 l.done.push(d)
 if(entry)(l.logs??={})[d]=entry
 return true
}
const scheduled=(c,k)=>c.first<=k&&(!c.last||c.last>=k)&&!c.exceptions.includes(k)
export const pausedAt=(c,k)=>!!c.paused?.includes(k)
export const occurs=(c,k)=>scheduled(c,k)&&!pausedAt(c,k)
export const sessionAt=(c,k)=>c.overrides?.[k]?{...c,...c.overrides[k]}:c
export const repeating=c=>c.repeat??(c.first!==c.last)
export const sessions=(p,k,d,includePaused=false)=>p.clubs
 .filter(c=>includePaused?scheduled(c,k):occurs(c,k))
 .map(c=>sessionAt(c,k)).filter(c=>d==null||c.day===d)
 .sort((a,b)=>a.day-b.day||a.start-b.start)
export const actual=(l,d)=>l.logs?.[d]?.minutes??l.minutes
// Weekly adherence compares check-ins with the saved schedule. The home
// agenda also suggests make-ups and deadline reminders, which do not
// create new planned days. Seven check-ins require all seven dates.
const scheduledDay=(task,d)=>task.goal===7||task.suggested.includes(d)
export function weekOverview(list,todayIndex){
 const states=new Map()
 const days=Array.from({length:7},()=>({actual:0,planned:0,estimated:false}))
 for(const task of list){
  const cells=[]
  states.set(task.id,cells)
  for(let d=0;d<7;d++){
   const row=days[d],done=task.done.includes(d),planned=scheduledDay(task,d)
   if(done)cells.push(planned?'planned':'extra')
   else if(planned)cells.push(d<todayIndex?'missed':'due')
   else cells.push('free')
   if(done){
    row.actual+=actual(task,d)
    if(task.minutes&&!task.logs?.[d]?.minutes)row.estimated=true
   }
   if(planned)row.planned+=task.minutes
  }
 }
 return {times:days,states}
}
export const weekTimes=(list,todayIndex)=>weekOverview(list,todayIndex).times
export const minutes=(p,k,d)=>sum((p.weeks[k]||[]).filter(l=>l.done.includes(d)),l=>actual(l,d))+sum(sessions(p,k,d).filter(c=>c.attended.includes(k)),c=>c.end-c.start)
const overlaps=(a,b)=>a.day===b.day&&a.start<b.end&&b.start<a.end
// Locate the actual collision, including single-week moves and renames.
// The common case needs one comparison, even for an open-ended series.
function conflictWeek(a,b,onlyWeek){
 const hits=w=>occurs(a,w)&&occurs(b,w)&&overlaps(sessionAt(a,w),sessionAt(b,w))
 if(onlyWeek)return hits(onlyWeek)?onlyWeek:null
 const first=a.first>b.first?a.first:b.first
 const last=!a.last?b.last:!b.last?a.last:a.last<b.last?a.last:b.last
 if(last&&first>last)return null
 if(overlaps(a,b)){
  for(let w=first;!last||w<=last;w=add(w,7)){
   if(hits(w))return w
  }
  return null
 }
 const changes=new Set([...Object.keys(a.overrides||{}),...Object.keys(b.overrides||{})])
 return [...changes].sort().find(hits)||null
}
export const conflicts=(a,b)=>!!conflictWeek(a,b)
const validDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(stamp(s))&&add(s,0)===s
export function courseSpan(first,from,until,day){
 assert(validDay(from),'请选择起始日期。')
 assert(!until||validDay(until)&&until>=from,'结束日期不能早于起始日期。')
 let start=firstOf(from,first),last=until?firstOf(until,first):undefined
 if(add(start,day)<from)start=add(start,7)
 if(last&&add(last,day)>until)last=add(last,-7)
 assert(!last||start<=last,'这段日期内没有所选的上课日，请调整日期或星期。')
 return {first:start,last,from,until:until||undefined,repeat:true}
}
function slotFields(s){
 const {title,day,start,end,subject,icon}=s
 assert(title.trim()&&title.trim().length<=160,'请填写课程名称。')
 assert(int(day,0,6)&&int(start,0,1438)&&int(end,start+1,1439),'结束时间要晚于开始时间，且在同一天。')
 return {title:title.trim(),day,start,end,subject,icon}
}
function ensureFree(list,c,onlyWeek){
 let first=null,clash
 for(const other of list){
  if(other.id===c.id)continue
  const w=conflictWeek(other,c,onlyWeek)
  if(w&&(!first||w<first)){first=w;clash=sessionAt(other,w)}
 }
 if(!clash)return
 const time=n=>pad(Math.floor(n/60))+':'+pad(n%60)
 const when=add(first,clash.day)+' '+time(clash.start)+'–'+time(clash.end)
 throw Error('上课时间与「'+clash.title+'」重叠（'+when+'），请调整日期或时间。')
}
// A one-week adjustment stays on the same series ID, including attendance.
// Only an explicit confirmation can remove attendance when cancelling or
// moving an already recorded session to a date in the future.
export function changeSession(p,k,id,action,slot,{today=localDay(),revoke=false}={}){
 const i=p.clubs.findIndex(c=>c.id===id)
 assert(i>=0&&scheduled(p.clubs[i],k),'请重新打开课表。')
 const c=structuredClone(p.clubs[i])
 if(action==='pause')c.paused=[...new Set([...(c.paused||[]),k])]
 else if(action==='resume')c.paused=(c.paused||[]).filter(w=>w!==k)
 else if(action==='reset'){if(c.overrides)delete c.overrides[k]}
 else{
  if(action==='reschedule'&&pausedAt(c,k))c.paused=c.paused.filter(w=>w!==k)
  else assert(action==='change'&&occurs(c,k),'请先恢复本周课程。')
  c.overrides??={}
  const value=slotFields(slot)
  if(Object.keys(value).every(key=>value[key]===c[key]))delete c.overrides[k]
  else c.overrides[k]=value
 }
 if(c.attended.includes(k)&&(!occurs(c,k)||add(k,sessionAt(c,k).day)>today)){
  assert(revoke,'请先确认撤回这节课的出勤。')
  c.attended=c.attended.filter(w=>w!==k)
 }
 ensureFree(p.clubs,c,k)
 p.clubs[i]=c
 return sessionAt(c,k)
}
function trimWeeks(c){
 const within=w=>w>=c.first&&(!c.last||w<=c.last)
 for(const key of ['exceptions','attended','paused'])if(c[key])c[key]=c[key].filter(within)
 if(c.overrides)for(const w of Object.keys(c.overrides))if(!within(w))delete c.overrides[w]
 return c
}
// Before 1.3.4 "this week and later" produced two unrelated IDs. Only
// reconnect an unambiguous split corroborated by the saved edit log.
// Never deduce identity from overlapping times or a shared title alone.
function legacySplit(old,next,history){
 if(!old.last||!next.from||old.last>=next.first||old.until!==add(old.last,6))return false
 const boundary=add(old.last,7)
 if(next.from<boundary||old.day!==next.day||!next.repeat)return false
 return history.some(e=>e.kind==='edit'&&e.week&&e.date===boundary&&
  e.details.includes('起始日期：'+(old.from||old.first)+' → '+next.from)&&
  (old.title===next.title?e.name===old.title&&!e.details.some(d=>d.startsWith('课程：')):e.details.includes('课程：'+old.title+' → '+next.title)))
}
function linkSeries(list,prev,history){
 if(prev.seriesId)return
 const linked=new Set([prev])
 if(history?.length){
  // Follow a chain of renames in either direction, stopping at any
  // ambiguous boundary. Set iteration includes newly discovered segments.
  const legacy=list.filter(c=>!c.seriesId)
  const before=c=>legacy.filter(old=>legacySplit(old,c,history))
  const after=c=>legacy.filter(next=>legacySplit(c,next,history))
  for(const part of linked){
   const left=before(part),right=after(part)
   if(left.length===1&&after(left[0]).length===1)linked.add(left[0])
   if(right.length===1&&before(right[0]).length===1)linked.add(right[0])
  }
 }
 for(const part of linked)part.seriesId=prev.id
}
// Keep only explicit week-specific edits. Older backups store the full
// slot even for a title-only override. Such a rename must not pin the time.
function inheritWeeks(next,part){
 const within=w=>w>=next.first&&(!next.last||w<=next.last)
 for(const field of ['exceptions','paused']){
  for(const w of part[field]||[])if(within(w)&&!next[field].includes(w))next[field].push(w)
 }
 for(const [w,s] of Object.entries(part.overrides||{})){
  if(!within(w)||part.attended.includes(w))continue
  const slot=slotFields(next)
  for(const key of ['title','subject','icon','day'])if(s[key]!==part[key])slot[key]=s[key]
  if(s.start!==part.start||s.end!==part.end){slot.start=s.start;slot.end=s.end}
  if(Object.keys(slot).some(key=>slot[key]!==next[key]))next.overrides[w]=slot
 }
 for(const w of part.attended)if(within(w)){
  next.attended.push(w)
  next.overrides[w]=slotFields(sessionAt(part,w))
 }
}
// A later edit can extend into an earlier segment. Replace only the
// intersecting weeks, keeping the untouched ends and attendance intact.
function absorbSegments(list,next){
 for(const part of [...list]){
  if(part.seriesId!==next.seriesId||part.last&&part.last<next.first||next.last&&part.first>next.last)continue
  inheritWeeks(next,part)
  list.splice(list.indexOf(part),1)
  if(part.first<next.first){
   list.push(trimWeeks({...structuredClone(part),last:add(next.first,-7),until:add(next.first,-1)}))
  }
  if(next.last&&(!part.last||part.last>next.last)){
   const first=add(next.last,7)
   list.push(trimWeeks({...part,id:uid(),first,from:first}))
  }
 }
}
export function schedule(p,k,id,slots,future,options={}){
 const list=structuredClone(p.clubs),prev=list.find(c=>c.id===id)
 assert(!id||prev&&scheduled(prev,k),'请重新打开课表。')
 const whole=!!prev&&future&&options.whole
 const from=options.from||k,until=options.until||undefined
 if(prev&&!future&&slots.length){
  const draft={clubs:list},index=Math.max(0,slots.findIndex(s=>s.day===sessionAt(prev,k).day))
  changeSession(draft,k,id,'change',slots[index],options)
  const extra=slots.filter((_,i)=>i!==index)
  if(extra.length)schedule(draft,k,null,extra,false)
  p.clubs=draft.clubs
  return k
 }
 if(prev){
  if(!slots.length)assert(!prev.attended.some(w=>future?whole||w>=k:w===k),'删除会移除出勤，请先撤回对应记录。')
  if(!future&&prev.first!==prev.last){
   prev.exceptions.push(k)
   p.clubs=list
   return k
  }
  if(future&&slots.length)linkSeries(list,prev,p.activity)
  list.splice(list.indexOf(prev),1)
  if(!whole&&prev.first<k){
   list.push(trimWeeks({...structuredClone(prev),id:uid(),last:add(k,-7),until:add(k,-1)}))
  }
 }
 assert(!future||!prev||whole||from>=k,'起始日期早于本周，请选择整个周期。')
 const added=slots.map(s=>({
  ...slotFields(s),id:uid(),attended:[],exceptions:[],
  ...(future?courseSpan(p.first,from,until,s.day):{first:k,last:k})
 }))
 if(prev&&added.length){
  const next=added.find(c=>c.day===prev.day)||added[0]
  next.id=prev.id
  next.seriesId=prev.seriesId
  next.paused=[]
  next.overrides={}
  inheritWeeks(next,prev)
  absorbSegments(list,next)
  for(const w of prev.attended){
   if((!whole&&w<k)||next.attended.includes(w))continue
   // An attended session outside a shortened term remains visible.
   const actual=slotFields(sessionAt(prev,w))
   list.push({...actual,id:uid(),seriesId:next.seriesId,first:w,last:w,attended:[w],exceptions:[]})
  }
 }
 for(const c of added){ensureFree(list,c);list.push(c)}
 p.clubs=list
 return added.map(c=>c.first).sort()[0]||k
}
export function attend(c,k,today){
 assert(occurs(c,k)&&add(k,sessionAt(c,k).day)<=today,'这节课还没到。')
 if(c.attended.includes(k))c.attended=c.attended.filter(w=>w!==k)
 else c.attended.push(k)
}
export const marks=p=>sum(Object.values(p.weeks),ls=>sum(ls,l=>l.done.length))
export const byId=new Map(items.map(t=>[t.id,t]))
export const perRank=ranks.map((_,r)=>items.filter(t=>t.rank===r))
export function draw(miss,random=Math.random){
 let r=3
 while(r>=0&&miss[r]<limits[r])r--
 const pity=r>=0
 if(!pity){const x=random()*100;r=x<60?0:x<86?1:x<96?2:3}
 const pool=perRank[r]
 return (pity?20000:10000)+10*pool[Math.floor(random()*pool.length)].id+Math.floor(random()*9)
}
export function decode(n){
 const item=byId.get(Math.floor((n%10000)/10))
 if(int(n,10000,29999)&&item&&n%10<9)return {item,cell:n%10,pity:n>=20000}
}
const oldOrder=[4,1,7,3,5,0,8,2,6]
export class Book {
 constructor(){this.number=1;this.miss=[0,0,0,0];this.reset()}
 reset(){
  this.progress=this.completed=0
  this.stock=families.map(()=>[0,0,0,0]);this.pieces=items.map(()=>new Set());this.draws=[0,0,0,0]
 }
 get spares(){return sum(this.stock,row=>sum(row,n=>n))}
 cells(t){return this.pieces[t.art]}
 light(t,cell){
  if(this.cells(t).has(cell))return
  this.cells(t).add(cell);this.progress++
  if(this.cells(t).size===9)this.completed++
 }
 legacy(n){
  if(n>=0)return byId.get(n)
  let r=-1-n,index=this.draws[r]++,step=r===0?12:9,pool=perRank[r],t=pool[Math.floor(index/step)]
  if(t&&(index%step>=9||this.cells(t).size<9))return t
  let missing=pool.find(x=>this.cells(x).size<9)
  if(missing)return missing
  let f=families.map((_,i)=>i).filter(i=>items.some(x=>x.family===i&&x.rank>r&&this.cells(x).size<9))
  return pool.find(x=>x.family===(f.length?f[index%f.length]:index%4))
 }
 receive(n){
  if(this.progress===360){this.number++;this.reset()}
  let shard=decode(n)
  if(shard)this.miss=this.miss.map((x,r)=>shard.item.rank===r?0:x+1)
  else {const item=this.legacy(n);assert(item);shard={item,cell:oldOrder[Math.min(8,this.cells(item).size)]}}
  const {item:t,cell}=shard
  this.latest=shard;this.duplicate=this.cells(t).has(cell)
  if(this.duplicate)this.stock[t.family][t.rank]++
  else this.light(t,cell)
 }
 offer(t,cell,source){
  const cost=costs[t.rank-source]
  return cost&&int(cell,0,8)&&!this.cells(t).has(cell)&&this.stock[t.family][source]>=cost?cost:0
 }
 redeem({target,spend,cell}){
  const t=byId.get(target),source=spend.findIndex(n=>n>0)
  if(!t||source<0||spend.some((n,i)=>!int(n,0,this.stock[t.family][i])))return false
  if(cell==null)cell=oldOrder[this.cells(t).size]
  else if(this.offer(t,cell,source)!==spend[source]||spend.some((n,i)=>n&&i!==source))return false
  if(cell==null||this.cells(t).has(cell))return false
  spend.forEach((n,i)=>this.stock[t.family][i]-=n);this.light(t,cell)
  return true
 }
}
export function prepare(p,random=Math.random){
 const count=marks(p),book=new Book()
 let i=0
 for(let at=1;at<=count;at++){
  if(at>p.rewardDeck.length)p.rewardDeck.push(draw(book.miss,random))
  book.receive(p.rewardDeck[at-1])
  while(i<p.trades.length&&p.trades[i].at===at)book.redeem(p.trades[i++])
 }
 return book
}
export function exchange(p,t,cell,source){
 const cost=prepare(p).offer(t,cell,source),at=marks(p)
 assert(cost,'碎片不足或已点亮。')
 p.trades=p.trades.filter(tr=>tr.at<=at)
 p.trades.push({at,target:t.id,spend:ranks.map((_,i)=>i===source?cost:0),cell})
}
// Append to the same draft as the change. A rejected or cancelled edit
// therefore never creates a history entry, and backups retain the history.
export function activity(data,kind,name,date,details=[],week=false){
 data.activity??=[]
 data.activity.push({kind,name,date,details,week,at:Date.now()})
}
export function edited(data,name,date,before,after,week=true){
 const details=[]
 for(const key of Object.keys(after)){
  const a=String(before[key]||'未填'),b=String(after[key]||'未填')
  if(a!==b)details.push(key+'：'+a+' → '+b)
 }
 if(details.length)activity(data,'edit',name,date,details,week)
}
export function validate(p){
 assert(p&&[2,7].includes(p.first)&&p.weeks&&typeof p.weeks==='object'&&!Array.isArray(p.weeks))
 const date=k=>typeof k==='string'&&/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isFinite(stamp(k))&&firstOf(k,p.first)===k
 const unique=(arr,fn)=>Array.isArray(arr)&&arr.every(fn)&&arr.length===new Set(arr).size
 const days=a=>unique(a,d=>int(d,0,6))
 const validSubject=t=>t.subject===undefined||t.subject===''||Object.hasOwn(subjects,t.subject)
 const ids=new Set(),id=x=>typeof x==='string'&&/^[\w-]{1,80}$/.test(x)&&!ids.has(x)&&ids.add(x)
 const str=(s,n)=>typeof s==='string'&&s.length<=n
 if(p.activity!==undefined)assert(Array.isArray(p.activity)&&p.activity.every(e=>
  e&&['done','undo','edit'].includes(e.kind)&&str(e.name,160)&&int(e.at,0,8640000000000000)
  &&typeof e.week==='boolean'&&typeof e.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(e.date)&&Number.isFinite(stamp(e.date))
  &&Array.isArray(e.details)&&e.details.every(t=>str(t,5000))))
 for(const [key,list] of Object.entries(p.weeks)){
  assert(date(key)&&Array.isArray(list))
  for(const l of list){
   assert(id(l.id)&&validSubject(l)&&str(l.name,128)&&l.name.trim()&&int(l.goal,1,7)&&int(l.icon,0,11)&&int(l.minutes,0,300)&&days(l.done)&&days(l.suggested)&&left(l)>=0&&int(l.carryIn??0,0,7))
   if(!Object.hasOwn(kinds,l.typeCode))l.typeCode=legacy(l.name)
   if(l.logs)for(const [d,e] of Object.entries(l.logs)){
    assert(l.done.includes(Number(d))&&['reading','study'].includes(e.type)&&str(e.book??'',400)&&str(e.note??'',2000)&&int(e.minutes??1,1,1440)&&int(e.pages??1,1,9999))
   }
  }
 }
 p.clubs??=[];p.rollovers??=[];p.rewardDeck??=[];p.trades??=[]
 assert(Array.isArray(p.clubs)&&unique(p.rollovers,date)&&Array.isArray(p.rewardDeck)&&Array.isArray(p.trades))
 const validSlot=c=>c&&validSubject(c)&&str(c.title,160)&&c.title.trim()&&int(c.day,0,6)&&int(c.start,0,1438)&&int(c.end,c.start+1,1439)&&int(c.icon,0,11)
 for(const c of p.clubs){
  assert(id(c.id)&&validSlot(c)&&date(c.first)&&(!c.last||date(c.last))&&unique(c.exceptions,date)&&unique(c.attended,date))
  assert((!c.from||validDay(c.from))&&(!c.until||validDay(c.until))&&(c.repeat===undefined||typeof c.repeat==='boolean'))
  if(c.seriesId!==undefined)assert(str(c.seriesId,80)&&/^[\w-]+$/.test(c.seriesId))
  if(c.paused!==undefined)assert(unique(c.paused,w=>date(w)&&!c.attended.includes(w)))
  if(c.overrides!==undefined)assert(c.overrides&&typeof c.overrides==='object'&&!Array.isArray(c.overrides)
   &&Object.entries(c.overrides).every(([w,s])=>date(w)&&validSlot(s)&&Object.keys(s).every(key=>['title','day','start','end','subject','icon'].includes(key))))
 }
 if(p.edition!==5){
  assert([undefined,1,2,3,4].includes(p.edition))
  const n=p.edition>=3?marks(p):0;p.rewardDeck=p.rewardDeck.slice(0,n);p.trades=p.trades.filter(t=>t.at<=n);p.edition=5
 }
 assert(p.rewardDeck.every(n=>decode(n)||int(n,-4,-1)||byId.has(n)))
 p.trades.forEach((t,i)=>assert(int(t.at,p.trades[i-1]?.at??1,p.rewardDeck.length)&&byId.has(t.target)&&(t.cell==null||int(t.cell,0,8))&&Array.isArray(t.spend)&&t.spend.length===4&&t.spend.every(n=>int(n,0,999999))))
 return p
}

// A zero estimate means no time limit. A saved measurement wins over later edits to the plan.
export function initialMinutes(lesson,day){
 return lesson.logs?.[day]?.minutes??(lesson.minutes||'')
}
