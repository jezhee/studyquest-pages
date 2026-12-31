import {loadFamily,saveFamily,watch,standalone,installation,legacyKey} from './storage.js'
import {icons,items} from './catalog.js'
import {subjects,subjectOf,suggestSubject,subjectMinutes,studyStats,statsRange,initialMinutes,ranks,families,kinds,limits,odds,costs,localDay,pad,add,diff,weekday,firstOf,uid,norm,template,blank,copyTo,left,backlog,roll,priority,sum,agenda,board,reorder,assert,toggle,sessions,actual,weekOverview,minutes,schedule,attend,pausedAt,sessionAt,repeating,courseSpan,changeSession,marks,byId,prepare,exchange,validate,activity,edited} from './planner.js'
const $=s=>document.querySelector(s), app=$('#app'),modal=$('#modal'),file=$('#import')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const I=(name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn=(action,label,cls='',title='',disabled=false)=>`<button type="button" data-do="${action}" class="${cls}" ${title?'aria-label="'+escape(title)+'"':''} ${disabled?'disabled':''}>${label}</button>`
const select=(a,b)=>a===b?' selected':''
const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const signs={
 english:'<path d="M3 23 9 8h2l5.5 15M5.5 18H15M27 13v10M27 15c-4-5-9-1-9 3 0 6 6 7 9 3"/>',
 math:'<path d="M5 9h8M9 5v8M20 9h7M6 20l6 6m0-6-6 6M20 21h7m-7 5h7"/>',
 chinese:'<path d="m15 4 2 3M4 10h24M10 11q3 11 17 16M22 11Q19 22 5 27"/>',
 science:'<path fill="currentColor" opacity=".22" stroke="none" d="M9 19h14l4 7H5z"/><path d="M11 5h10m-8 0v8L5.8 24A2 2 0 0 0 8 27h16a2 2 0 0 0 2.2-3L19 13V5M10 18q3-1 6 0t6 0"/><circle cx="15" cy="22" r="1"/><circle cx="24" cy="10" r="1.2"/>',
 sport:'<circle cx="16" cy="16" r="11.7" fill="currentColor" fill-opacity=".13"/><path d="M8 8l16 16M8 24 24 8M16 4q-1 10 12 12M4 16q11 0 12 12" stroke-width="2.1"/>',
 music:'<path d="M12 23V9l14-4v14M12 13l14-4"/><g fill="currentColor"><ellipse cx="8.5" cy="23.5" rx="3.7" ry="3"/><ellipse cx="22.5" cy="19.5" rx="3.7" ry="3"/></g>',
 fun:'<path d="M11 8h10q5 0 6 6l2 9q-1 5-5 2l-4-4h-8l-4 4q-4 3-5-2l2-9q1-6 6-6Z" fill="currentColor" fill-opacity=".12"/><path d="M8 15h6m-3-3v6m9-2h.1m3-3h.1"/>',
 puzzle:'<path d="M6 8h7c-3-7 9-7 6 0h6v6c7-3 7 9 0 6v7h-6c3-7-9-7-6 0H6v-7c7 3 7-9 0-6Z" fill="currentColor" fill-opacity=".16"/>',
 unassigned:'<rect x="7" y="5" width="18" height="22" rx="3"/><path d="M5 11h4m-4 5h4m-4 5h4m5-10h6m-6 5h4"/>'
}
function badge(item){
 const code=(typeof item==='string'?item:subjectOf(item))||'unassigned'
 return `<span class="badge subject-${code}" aria-label="${subjects[code]||'未分类'}" role="img"><svg width="29" height="29" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${signs[code]}</svg></span>`
}
function subjectChoices(item){
 return '<h3>科目</h3>'+choices('subject',Object.entries(subjects).map(([id,label])=>[id,badge(id)+label]),item?subjectOf(item):'',false,'subjects')
}
function suggestOnInput(item){
 let manual=!!item?.subject
 const options=[...modal.querySelectorAll('input[name=subject]')]
 for(const option of options)option.addEventListener('click',()=>{manual=true})
 modal.querySelector('[name=name],[name=title]').addEventListener('input',e=>{
  if(manual)return
  const code=suggestSubject(e.target.value)
  for(const option of options)option.checked=option.value===code
 })
}
function timeBySubject(){
 const entries=Object.entries(subjectMinutes(p,k)).sort((a,b)=>b[1]-a[1])
 if(!entries.length)return ''
 return `<details class="subject-times"><summary>${I('clock',18)}本周各科用时 · ${sum(entries,row=>row[1])} 分钟${I('chevron-down',18)}</summary>
 <div>${entries.map(([id,n])=>`<div>${badge(id)}${subjects[id]||'未分类'}<b>${n} 分钟</b></div>`).join('')}</div>
 <p class="muted">包含已上的兴趣班。任务优先使用实际时长，未填写时按预计时长计算。</p></details>`
}
const daytext=k=>'日一二三四五六'[weekday(k)], short=k=>Number(k.slice(5,7))+'月'+Number(k.slice(8))+'日'
const range=k=>short(k)+' – '+short(add(k,6)), time=n=>pad(Math.floor(n/60))+':'+pad(n%60)
const hours=c=>time(c.start)+' – '+time(c.end)
const duration=n=>n?n+' 分钟':'不限时'
const hasLog=l=>['study','reading'].includes(l)
const summary=e=>!e?'':[e.book?'《'+e.book+'》':'',e.pages?e.pages+' 页':'',e.minutes?e.minutes+' 分钟':'',e.note].filter(Boolean).join(' · ')
const chime=new Audio()
async function loadChime(){
 try{
  const response=await fetch('./Shard.wav')
  if(!response.ok)return
  const blob=await response.blob()
  if(chime.src.startsWith('blob:'))URL.revokeObjectURL(chime.src)
  chime.src=URL.createObjectURL(new Blob([blob],{type:'audio/wav'}));chime.load()
 }catch{}
}
loadChime()
let p,book,snapshot,today=localDay(),current,k,day,tab='today',sub='plan',first=7,rank=-1,previous=false,activeDialog='',onSave,decision,delAction,secondary,confirmBack,dispose,sound=true,cacheText='正在准备离线资源',broken=false
const lesson=id=>p.weeks[k]?.find(t=>t.id===id), club=id=>p.clubs.find(c=>c.id===id)
const list=()=>p.weeks[k]||[], index=()=>diff(today,k)
function notice(s){
 const el=modal.open?$('#modal .message'):$('#notice')
 if(!el)return
 clearTimeout(el.toastTimer)
 el.textContent=s;el.hidden=false
 el.toastTimer=setTimeout(()=>{el.hidden=true},3200)
}
function syncKey(){
 current=firstOf(today,p.first)
 k=current;day=index()
}
async function commit(data,reset=false){
 assert(!installation,'请从主屏幕打开。')
 validate(data)
 const b=prepare(data),raw=JSON.stringify(data)
 if(raw!==snapshot)await saveFamily(snapshot,raw,sound)
 p=data;book=b;snapshot=raw;broken=false
 if(reset){statDate=null;statPeriod='week';statDimension='subject';tab='today';sub='plan';previous=false;syncKey()}
}
async function mutate(fn){
 const data=structuredClone(p)
 fn(data)
 await commit(data)
 close();render()
}
async function start(data){
 roll(data,firstOf(today,data.first))
 await commit(data,true);close();render();scrollTo(0,0)
 navigator.storage?.persist?.().catch(()=>{})
}
let saving=false
async function refresh(){
 if(installation){render();return}
 try{
  const row=await loadFamily()
  snapshot=row?.raw??null
  const old=!row&&localStorage.getItem(legacyKey)
  sound=row?row.sound:localStorage.getItem('sq-sound')!=='off'
  if(snapshot||old){
   const data=validate(JSON.parse(snapshot||old))
   roll(data,firstOf(today,data.first))
   await commit(data,true)
   if(old){localStorage.removeItem(legacyKey);localStorage.removeItem('sq-sound')}
  }
  render()
 }catch{broken=true;p=null;render()}
}
function tick(){
 if(localDay()===today||saving)return
 today=localDay()
 if(p){
  const old=current;current=firstOf(today,p.first)
  if(tab==='today'||k===old){k=current;day=index()}
  guard(()=>mutate(data=>roll(data,current)))
 }else render()
}
watch(async()=>{if(!saving&&!installation){close();await refresh();notice('已更新其他窗口的修改')}})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
window.addEventListener('pageshow',tick);setInterval(tick,30000)
function close(){
 if(dispose){const fn=dispose;dispose=null;fn()}
 modal.close();modal.innerHTML='';modal.className=''
 activeDialog='';onSave=decision=delAction=secondary=confirmBack=null
 document.body.classList.remove('locked')
}
function show(name,title,body,cls='',submit=''){
 close();activeDialog=name
 modal.className=cls
 modal.innerHTML=`${title?`<header><h2>${title}</h2>${btn('close',I('x'),'plain','关闭')}</header>`:''}<form id="editor"><div class="inside">${body}</div><p class="message" hidden role="alert"></p>${submit?`<footer>${btn('close','取消','subtle')}<button class="primary" type="submit">${submit}</button></footer>`:''}</form>`
 document.body.classList.add('locked');modal.showModal();modal.scrollTop=0
}
function confirmBox(title,body,ok,fn,extra,other,safe=false){
 show('confirm',title,`<p class="explain">${body}</p>${extra?btn('secondary',extra,'soft wide'):''}<div class="actions">${btn('close','取消','subtle')+btn('yes',ok,safe?'primary':'danger')}</div>`,'small')
 decision=fn;secondary=other
}
modal.addEventListener('cancel',e=>{e.preventDefault();activeDialog==='prize'?collect():close()})
modal.addEventListener('submit',e=>{e.preventDefault();guard(()=>onSave?.(new FormData(e.target)))})
async function guard(fn){
 if(saving)return
 if(localDay()!==today){tick();notice('新的一天开始了，请重新选择。');return}
 saving=true
 try{await fn()}catch(e){notice(e.message)}finally{saving=false}
}
function status(){return `<span class="offline">${escape(cacheText)}</span>`}
const gem=r=>`<i class="gem r${r}"></i>`
const statsIcon='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 19v-6m7 6V5m7 14V9"/></svg>'
const statUnits={day:'日',week:'周',month:'月'},statDimensions={subject:'科目',type:'类型'}
const statNow={day:'今天',week:'本周',month:'本月'}
let statPeriod='week',statDimension='subject',statDate=null
const subjectName=id=>subjects[id]||'未分类'
function statPicker(cmd,options,chosen,label){
 return `<div class="segments" role="group" aria-label="${label}">${Object.entries(options).map(([id,text])=>`<button type="button" data-do="${cmd}:${id}" class="${id===chosen?'active':''}" aria-pressed="${id===chosen}">${text}</button>`).join('')}</div>`
}
function statDateLabel({start,end}){
 const year=start.slice(0,4)+'年'
 if(statPeriod==='month')return year+Number(start.slice(5,7))+'月'
 if(statPeriod==='day')return year+short(start)+' · 周'+daytext(start)
 return year+short(start)+' – '+(start.slice(0,4)===end.slice(0,4)?'':end.slice(0,4)+'年')+short(end)
}
const typeIcons={homework:'notebook-pen',reading:'book-open',study:'graduation-cap',other:'sparkles'}
const statName=(dimension,id)=>dimension==='subject'?subjectName(id):kinds[id]
const statBadge=(dimension,id)=>dimension==='subject'?badge(id):`<span class="badge type-${id}">${I(typeIcons[id],22)}</span>`
const statPercent=share=>(share<.0005?'&lt;0.1':Math.round(share*1000)/10)+'%'
const workReport=()=>studyStats(p,statDate||today,statPeriod,'work',statDimension)
function statArc(start,share,id){
 // Draw actual arc paths. Overlaid dashed circles can capture taps on
 // another sector in touch browsers, especially for thin slices.
 const sweep=share*Math.PI*2,gap=share===1?0:Math.min(.027,sweep*.14)
 const point=a=>[56+46*Math.cos(a),56+46*Math.sin(a)].join(' ')
 const a=start+gap/2,b=start+sweep-gap/2
 const attrs=`class="${statDimension}-${id}" data-do="statSlice:${id}"`
 return share===1?`<circle ${attrs} cx="56" cy="56" r="46"/>`:
  `<path ${attrs} d="M${point(a)} A46 46 0 ${b-a>Math.PI?1:0} 1 ${point(b)}"/>`
}
function statBreakdown({rows,total}){
 let angle=-Math.PI/2
 const arcs=rows.map(({id,share})=>{
  const arc=statArc(angle,share,id)
  angle+=share*2*Math.PI
  return arc
 }).join('')
 const legend=rows.map(({id,minutes,share})=>`<button type="button" class="stat-row ${statDimension}-${id}" data-do="statSlice:${id}" aria-controls="stat-split" aria-expanded="false">
  <i></i>${statBadge(statDimension,id)}<b>${statName(statDimension,id)}</b><span>${minutes} 分钟</span><strong>${statPercent(share)}</strong>${I('chevron-down',16)}</button>`).join('')
 return `<div class="stat-breakdown"><div class="stat-ring">
  <svg viewBox="0 0 112 112" aria-hidden="true" fill="none" stroke-width="15" stroke="#e7eeea">${arcs||'<circle cx="56" cy="56" r="46"/>'}</svg>
  <div><small>总时长</small><strong>${total}</strong>分钟</div></div>
  <div class="stat-legend">${legend||'<p class="muted">这段时间还没有记录作业用时。</p>'}</div></div>
  <div id="stat-split" class="stat-expand" aria-live="polite"></div>`
}
function statTrend({days,rows}){
 const monthly=statPeriod==='month',max=Math.max(...days.map(d=>d.total))
 const scale=Math.ceil(max/30)*30
 const bars=days.map(({date,total,totals},i)=>{
  const label=monthly?i+1:'周'+daytext(date)
  const stack=rows.filter(r=>totals[r.id]).map(r=>`<i class="${statDimension}-${r.id}" style="height:${100*totals[r.id]/scale}%"></i>`).join('')
  const caption=!monthly&&total?`<b>${total}</b>`:''
  return `<button type="button" data-do="statDay:${date}" class="${date===today?'is-today':''}" aria-controls="stat-day" aria-expanded="false" aria-label="${short(date)}，${total} 分钟" ${date>today?'disabled':''}><span>${caption}${stack}</span><small>${label}</small></button>`
 }).join('')
 return `<section class="stat-panel"><h2>每日用时（分钟）<small>点柱形看当天明细</small></h2>
 <div class="stat-chart"><div class="stat-axis"><small>${scale}</small><small>${scale/2}</small><small>0</small></div>
 <div class="stat-scroll"><div class="stat-bars ${monthly?'monthly':''}">${bars}</div></div></div>
 <div id="stat-day" class="stat-expand" aria-live="polite"></div></section>`
}
function statDetails({entries}){
 return entries.map(({subject,kind,name,minutes})=>`<div class="stat-entry">${badge(subject)}<b>${escape(name)}</b><small>${subjectName(subject)} · ${kinds[kind]}</small><strong>${minutes} 分钟</strong></div>`).join('')||'<p class="muted">这一天还没有记录作业用时。</p>'
}
function statDetailTitle(title,total,cmd){
 return `<div class="stat-detail-title"><h3>${title}</h3><b>${total} 分钟</b>${btn(cmd,I('x',18),'plain','收起'+title)}</div>`
}
function statSplit(info,id){
 const other=statDimension==='subject'?'type':'subject'
 const title=statName(statDimension,id)+' · 按'+statDimensions[other]+'查看'
 return statDetailTitle(title,info.totals[id],'statSlice')+info.breakdowns[id].map(row=>`<div class="stat-part ${other}-${row.id}">
  ${statBadge(other,row.id)}<b>${statName(other,row.id)}</b>
  <div aria-hidden="true"><i style="width:${row.share*100}%"></i></div>
  <span>${row.minutes} 分钟</span><strong>${statPercent(row.share)}</strong></div>`).join('')
}
// Expand only the chosen panel. Preserve the other chart, the selected
// period, keyboard focus, and horizontal position in a long month.
function expandStats(cmd,value){
 const slice=cmd==='statSlice',box=$(slice?'#stat-split':'#stat-day')
 const selected=value&&box.dataset.selected!==value?value:''
 const panel=box.closest('.stat-panel')
 const previous=panel.querySelector('button[aria-expanded="true"]')
 panel.querySelectorAll('[data-do^="'+cmd+':"]').forEach(el=>{
  const active=el.dataset.do===cmd+':'+selected
  el.classList.toggle('selected',active)
  if(el.tagName==='BUTTON')el.setAttribute('aria-expanded',String(active))
 })
 box.dataset.selected=selected
 if(!selected){
  box.replaceChildren()
  if(!value)previous?.focus({preventScroll:true})
  return
 }
 const info=workReport()
 if(slice)box.innerHTML=statSplit(info,selected)
 else{
  const day=info.days.find(d=>d.date===selected)
  box.innerHTML=statDetailTitle(short(selected)+' 周'+daytext(selected),day.total,cmd)+statDetails(day)
 }
 const rect=box.getBoundingClientRect()
 const delta=Math.min(rect.height,innerHeight*.4)+rect.top+16-innerHeight
 if(delta>0)window.scrollBy({top:delta,behavior:reduce.matches?'auto':'smooth'})
}
function statistics(){
 const info=workReport(),now=info.end>=today
 const when=statPeriod==='day'?'天':statUnits[statPeriod]
 return `<div class="stats">
 <div class="stat-head"><h1>学习统计</h1>${statPicker('statPeriod',statUnits,statPeriod,'统计周期')}
 <div class="stat-date">${btn('statStep:prev',I('chevron-left'),'white','上一'+when)}<b aria-live="polite">${statDateLabel(info)}</b>${btn('statStep:next',I('chevron-right'),'white','下一'+when,now)}${btn('statNow',statNow[statPeriod],'soft','回到'+statNow[statPeriod],now)}</div></div>
 <section class="stat-panel"><div class="stat-heading"><h2>${statDimensions[statDimension]}占比</h2>${statPicker('statDimension',statDimensions,statDimension,'分类方式')}</div>${statBreakdown(info)}</section>
 ${info.total?(statPeriod==='day'?`<section class="stat-panel"><h2>用时明细</h2>${statDetails(info)}</section>`:statTrend(info)):''}
 <p class="muted">只统计已完成的任务，不含兴趣班。未填写实际用时的任务按预计时长计算。</p></div>`
}
function nav(){
 return `<nav>${btn('settings','<img src="art/180.png" alt=""><b>林克伴读</b>','brand','林克伴读与设置')}
 <div class="segments">${btn('today',I('sun')+'今日任务',tab==='today'?'active':'')+btn('week',I('calendar-days')+'周计划',tab==='week'?'active':'')+btn('stats',statsIcon+'统计',tab==='stats'?'active':'')}</div>
 <div class="right">${btn('album',gem(3)+'收藏册','gold','收藏册')+btn('new',I('plus',25),'primary add',tab==='week'&&sub==='club'?'添加兴趣班':'添加任务')}</div></nav>`
}
const reader=`<span class="cloud"></span><span class="cloud second"></span><img src="art/Reader.webp" alt="正在读书的林克" class="reader">`
function welcome(){
 const key=firstOf(today,first)
 return `<div class="welcome"><div class="start"><div class="hero"><div><div class="eyebrow">${I('sparkles')} 海拉鲁学习手册</div><h1>林克伴读</h1><p>一起读书，收集冒险的碎片。</p></div>${reader}</div>
 <div class="intro">${broken?`<h2>暂时无法读取本地记录</h2><p>请先导出原始数据，检查 Safari 网站存储是否可用。</p>${btn('export','导出原始数据','soft')}`:`<h2>选择一周的起点</h2><div class="segments">${btn('first:7','周六至周五',first===7?'active':'')+btn('first:2','周一至周日',first===2?'active':'')}</div><p class="muted">本周　${range(key)}　·　创建后固定使用这个周期</p>
 ${btn('begin:paper',I('book-open')+'使用示例周计划 · 13 项任务','primary wide')+btn('begin:blank',I('plus')+'从空白计划开始','soft wide')}`}
 ${btn('import',I('upload',18)+'导入已有备份','plain wide')}</div></div>${status()}</div>`
}
function render(){
 resetGesture()
 if(installation){
  const old=localStorage.getItem(legacyKey)
  app.innerHTML=`<div class="welcome"><div class="start"><div class="hero"><div><div class="eyebrow">${I('gem')} 海拉鲁学习手册</div><h1>林克伴读</h1><p>一起读书，收集冒险的碎片。</p></div>${reader}</div>
  <div class="intro install"><h2>把林克带到主屏幕</h2>
  <ol><li>在 Safari 中点 <b>分享</b>，再点 <b>查看更多</b>。</li><li>选择 <b>添加到主屏幕</b>，开启 <b>作为网页 App 打开</b>，点 <b>添加</b>。</li><li>从主屏幕图标打开，即可创建计划或导入备份。图片和动画会在后台下载。</li></ol>
  <p class="muted">这里是安装页。计划、打卡与收藏只保存在主屏幕 App 内，与 Safari 的网页记录分开。</p>
  ${old?btn('export','导出原网页记录','primary wide'):''}</div></div></div>`
  snapshot=old;return
 }
 app.innerHTML=p?nav()+(tab==='today'?home():tab==='stats'?statistics():week())+`<div class="bottom">${btn('settings',I('settings',18)+' 设置与备份','plain')+status()}</div>`:welcome()
 // Touch WebKit may skip synthetic clicks on SVG paths that only have
 // a delegated handler on document. Bind the sector itself once per render.
 if(tab==='stats')for(const arc of app.querySelectorAll('.stat-ring [data-do]')){
  arc.addEventListener('click',e=>{
   e.stopPropagation()
   guard(()=>action(arc.dataset.do))
  })
 }
}
function home(){
 const d=index(),ls=list(),a=agenda(ls,d),cs=sessions(p,k,d),pending=cs.filter(c=>!c.attended.includes(k))
 const heading=!ls.length?cs.length?'今天有 '+cs.length+' 节兴趣班':'这周，学点什么？':a.total===a.completed?'本周任务全部完成！':a.due.length?'今天还有 '+a.due.length+' 项任务':a.checked.length?'今天的任务完成啦！':'今天可以自由安排'
 const upcoming=a.due[0],late=a.behind.length
 const tip=a.daily.length?`「${escape(upcoming.name)}」${a.daily.length>1?'等 '+a.daily.length+' 项任务':''}从今天起每天都要做，才能完成本周目标！`:late?`「${escape(upcoming.name)}」还差 ${left(upcoming)} 次，本周只剩 ${7-d} 天，记得和家长调整计划。`:upcoming?`「${escape(upcoming.name)}」${backlog(upcoming,d)?'顺延到了今天':'是今天的建议任务'}，咱们一起做完吧！`:pending.length?`记得 ${time(pending[0].start)} 的「${escape(pending[0].title)}」哦。`:ls.length?'今天的目标都安排好啦，可以挑一项喜欢的，也可以休息一下。':'去周计划添加任务，或沿用上一周的安排吧。'
 const group=(title,rows)=>rows.length?`<section><h2>${title}<em>${rows.length}</em><small>${I('clock',16)} ${sum(rows,l=>actual(l,d))} 分钟</small></h2><div class="grid">${rows.map(l=>card(l,d)).join('')}</div></section>`:''
 return `<div class="hero"><div><strong>${short(today)}　星期${daytext(today)}</strong><h1>${heading}</h1>
 <div class="stars">今日 ${a.stars}/${a.targets} <div style="--num:${Math.min(8,a.targets)||1}">${loop(Math.min(a.targets,24),i=>`<span class="${i<a.stars?'lit':''}">${I('star',19)}</span>`)}</div>${a.extra?'额外 +'+a.extra:''}</div>
 <p>本周已完成 ${a.completed} / ${a.total} 次 ${cs.length?'　·　已上 '+(cs.length-pending.length)+' 节课':''}</p></div>${reader}</div>
 ${btn('week','<b>'+I('sparkles')+'林克说</b><span>'+tip+'</span>'+I('chevron-right',18),'tip')}
 ${cs.length?`<section><h2>今日兴趣班<small>${cs.length} 节　·　共 ${sum(cs,c=>c.end-c.start)} 分钟</small></h2>${cs.map(course).join('')}</section>`:''}
 ${!ls.length?empty():''}${group('今日目标',a.due)}${group('今日已完成',a.checked)}${group('自由安排',a.flex)}`
}
const passStamp=`<svg class="pass-stamp" viewBox="0 0 96 96" aria-hidden="true">
 <circle cx="48" cy="48" r="44" fill="#f6fffa" stroke="currentColor" stroke-width="3.8"/>
 <circle cx="48" cy="48" r="38" fill="none" stroke="currentColor" stroke-width="1.6"/>
 <path fill="currentColor" d="m48 15 2.1 4.6 5 .6-3.7 3.5 1 5-4.4-2.5-4.4 2.5 1-5-3.7-3.5 5-.6Z"/>
 <path stroke="currentColor" stroke-width="2.5" stroke-linecap="round" fill="none" d="M24 31q5-6 12-8m24 0q7 2 12 8M29 70h38"/>
 <text x="47" y="55" text-anchor="middle" fill="currentColor">pass</text>
 <g fill="currentColor"><circle cx="48" cy="77" r="2.6"/><circle cx="39" cy="77" r="1.5"/><circle cx="57" cy="77" r="1.5"/></g>
 <path stroke="#fff" opacity=".8" stroke-width="1.8" d="M4 36h4m8-10 2 1m46-19 3 1m-33 80h3m28-9 2 2m18-39h2M29 49h2m21-10h2m13 13h1m-30 18h2"/>
</svg>`
function card(l,d){
 const state=priority(l,d),done=state===4,log=summary(l.logs?.[d])
 const hint=done?'':state===0?'从今天起每天都要做':state===1?'剩余天数不足，请调整目标':backlog(l,d)?'顺延到今天':state===2?'建议今天做':'本周还差 '+left(l)+' 次'
 return `<div class="swipe-task${done?' is-done':''}"><div class="swipe-under" aria-hidden="true">${I(done?'rotate-ccw':'check',28)}</div>
 <article class="task s${state}"><div class="grow">${btn('edit:'+l.id,badge(l)+`<span class="details"><b>${escape(l.name)}</b><small>${kinds[l.typeCode]} · ${duration(actual(l,d))} · 本周 ${l.done.length}/${l.goal} 次</small>${hint?`<strong>${state===0?I('flame',16):''}${hint}</strong>`:''}</span>`,'taskinfo','编辑'+l.name)}
 ${done&&hasLog(l.logs?.[d]?.type||l.typeCode)?btn('log:'+l.id+':'+d,I('square-pen',16)+'<span>'+escape(log||'补充记录')+'</span>','log'):''}</div>${done?passStamp:''}${btn('mark:'+l.id+':'+d,'','swipe-action',(done?'撤回':'完成')+l.name)}</article></div>`
}
const holdRing='<svg class="hold-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" pathLength="100" stroke-dasharray="100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>'
function round(id,d,done,name,isClub=false){
 const word=done?'撤回':isClub?'上过':'完成'
 return btn((isClub?'attend:':'mark:')+id+':'+d,word+(tab==='week'?holdRing:''),'round'+(tab==='week'?' hold':'')+(done?' undo':''),word+name,add(k,d)>today)
}
function course(c){
 const done=c.attended.includes(k)
 if(tab==='today')return `<article class="task course today-course">${badge(c)}<b>${escape(c.title)}</b><span>${hours(c)}</span><small>${c.end-c.start} 分钟</small></article>`
 const base=club(c.id),paused=pausedAt(c,k)
 const moved=base.day!==c.day||base.start!==c.start||base.end!==c.end
 const label=paused?'本周停课':moved?'本周调课':repeating(c)?'每周':'单次'
 const info=badge(c)+`<span class="details"><b>${escape(c.title)} <span class="course-state ${moved&&!paused?'moved':''}">${label}</span></b><small>${hours(c)} · ${c.end-c.start} 分钟</small></span>`
 const edit=paused?`<div class="taskinfo">${info}</div>`:btn('course:'+c.id,info+I('chevron-right',18),'taskinfo','编辑'+c.title)
 const attendance=paused?btn('resumeClub:'+c.id,'恢复上课','soft','恢复'+c.title):round(c.id,c.day,done,c.title,true)
 const row=`<article class="task course ${done?'attended':''} ${paused?'paused':''}">${edit}${attendance}</article>`
 if(sub!=='club')return row
 if(paused)return `<div class="club-card suspended">${row}<div class="club-tools">${btn('moveClub:'+c.id,'调课并恢复','plain','调课并恢复 '+c.title)}</div></div>`
 const original=moved?'原周'+daytext(add(k,base.day))+' '+time(base.start):''
 return `<div class="club-card">${row}<div class="club-tools">
 ${original?`<small>${original}</small>`:''}
 ${moved?btn('resetClub:'+c.id,'恢复原时间','plain','恢复'+c.title+'原时间'):''}
 ${btn('moveClub:'+c.id,'本周调课','plain','本周调课 '+c.title)}
 ${btn('pauseClub:'+c.id,'本周停课','plain','本周停课 '+c.title)}</div></div>`
}
function clubBoard(head,days){
 const rows=sessions(p,k,null,true),active=rows.filter(c=>!pausedAt(c,k)),paused=rows.length-active.length
 return head+`<div class="club-count">已上 ${active.filter(c=>c.attended.includes(k)).length} / ${active.length} 节${paused?'　·　停课 '+paused+' 节':''}</div>
 <div class="clubgrid">${days((d,date)=>`<section><h2>周${daytext(date)} <small>${short(date)}</small></h2>${rows.filter(c=>c.day===d).map(course).join('')||btn('newclub:'+d,I('plus')+'添加课程','soft wide')}</section>`)}</div>`
}
function empty(){
 const last=p.weeks[add(k,-7)]||[]
 return `<section class="empty"><h2>这周还没有任务</h2><div class="empty-options">${last.length?btn('last','沿用上周的 '+last.length+' 项任务','primary'):''}${btn('copy',I('copy',18)+'复制任务','soft')}</div>${btn('new',I('plus')+'自己添加任务','soft')+btn('paper','导入示例周计划','soft')}</section>`
}
function weeklyTask(l){
 const count=l.done.length
 const bar=loop(l.goal,i=>i<count?'<i class="filled"></i>':'<i></i>')
 return btn('edit:'+l.id,badge(l)+`<span class="details"><b class="week-title">${escape(l.name)}</b>
  <small>${duration(l.minutes)} · ${count}/${l.goal} 次</small>
  <span class="week-progress" aria-hidden="true">${bar}</span></span>`,
  'taskinfo','编辑'+l.name+'，每周目标 '+l.goal+' 次，已完成 '+count+' 次')
}
function weekHeader(){
 const tabs=[['plan','作业计划'],['club','兴趣班'],['day','每日回顾']]
 const compact=date=>Number(date.slice(5,7))+'.'+Number(date.slice(8))
 const label=k===current?range(k):k.slice(0,4)+'.'+compact(k)+' – '+compact(add(k,6))
 const action=sub==='club'?btn('new',I('plus',18)+'安排兴趣班','primary'):''
 return `<div class="weekhead">
 <div class="week-tabs" role="group" aria-label="周计划视图">${tabs.map(([id,title])=>`<button type="button" data-do="sub:${id}" aria-pressed="${id===sub}">${title}</button>`).join('')}</div>
 <div class="week-picker">${btn('prev',I('chevron-left'),'white','上一周')}<b aria-live="polite">${label}</b>${btn('next',I('chevron-right'),'white','下一周')}${k===current?'<span>本周</span>':btn('now','回本周','soft')}</div>
 <div class="week-action">${action}</div></div>`
}
const weekMarks={
 due:{label:'计划日',style:'suggested'},
 planned:{label:'计划内完成',style:'checked',icon:'check'},
 extra:{label:'计划外完成',style:'checked extra',icon:'star'},
 missed:{label:'计划内未完成',style:'missed',icon:'x'},
 free:{label:'自由安排',style:''}
}
function weekCell(task,d,date,state){
 const {label,style,icon}=weekMarks[state],done=task.done.includes(d)
 const disabled=date>today||!done&&!left(task)
 const hint=state==='due'&&!left(task)?'，本周已达标':disabled?'':done?'，长按撤回':'，长按完成'
 const control=btn('mark:'+task.id+':'+d,(icon?I(icon,18):'')+holdRing,'cell hold '+style,
  task.name+' 周'+daytext(date)+' '+label+hint,disabled)
 return `<td class="${date===today?'today':''}">${control}</td>`
}
function week(){
 const ls=list(),head=weekHeader()
 const days=fn=>loop(7,d=>fn(d,add(k,d)))
 const dayLabel=date=>'周'+daytext(date)+' '+Number(date.slice(8))
 if(sub==='club')return clubBoard(head,days)
 if(sub==='day'){
  const date=add(k,day),logs=ls.filter(l=>l.done.includes(day)),courses=sessions(p,k,day)
  return head+`${timeBySubject()}<div class="datepick">${days((d,date)=>btn('day:'+d,dayLabel(date),day===d?'primary':'white'))}</div><section><h2>${short(date)} · 已记录 ${minutes(p,k,day)} 分钟</h2>${courses.map(course).join('')}${logs.map(l=>`<article class="task review">${badge(l)}<div class="details"><b>${escape(l.name)}</b><small>${kinds[l.typeCode]} · ${duration(actual(l,day))}</small><p>${escape(summary(l.logs?.[day]))}</p></div>${hasLog(l.logs?.[day]?.type||l.typeCode)?btn('log:'+l.id+':'+day,I('square-pen')+'记录','soft'):''}${round(l.id,day,true,l.name)}</article>`).join('')||'<p class="muted">这一天还没有作业打卡。</p>'}</section>`
 }
 if(!ls.length)return head+empty()
 const {times,states}=weekOverview(ls,index()),a=agenda(ls,index())
 return head+`<div class="tablewrap"><table aria-label="每周作业计划"><thead><tr class="week-dates"><th scope="col">任务 <span>已完成 ${a.completed}/${a.total} 次</span></th>${days((d,date)=>`<th scope="col" class="${date===today?'today':''}">${dayLabel(date)}</th>`)}</tr>
 <tr class="work-time"><th scope="row">实际 / 计划<small>（分钟）</small></th>${days((d,date)=>`<td class="${date===today?'today':''}"><b class="${times[d].estimated?'estimated':''}">${times[d].actual}</b><span> / ${times[d].planned}</span></td>`)}</tr></thead><tbody>
 ${board(ls).map(l=>`<tr data-lesson="${l.id}" class="${left(l)?'':'achieved'}"><td>${weeklyTask(l)}</td>
 ${days((d,date)=>weekCell(l,d,date,states.get(l.id)[d]))}</tr>`).join('')}</tbody>
 </table></div>
 <div class="legend">${['due','planned','extra','missed'].map(state=>{
  const {label,style,icon}=weekMarks[state]
  return `<div><i class="cell ${style}">${icon?I(icon,14):''}</i>${label}</div>`
 }).join('')}${times.some(t=>t.estimated)?'<span>≈ 表示部分任务按预计用时计算</span>':''}</div>`
}

function choices(name,options,value,multi=false,cls='',disabled=[]){
 return `<div class="choices ${cls}" style="--n:${options.length}">${options.map(([id,label])=>`<label><input type="${multi?'checkbox':'radio'}" name="${name}" value="${id}" ${(multi?value.includes(id):value===id)?'checked':''} ${disabled.includes(id)?'disabled':''}><span>${label}</span></label>`).join('')}</div>`
}
const dates=days=>choices('day',Array.from({length:7},(_,i)=>[i,'周'+daytext(add(k,i))]),days,true)
const field=(name,label,value='',type='text',opts='')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${escape(value)}" ${opts}></label>`
const note=(s)=>`<p class="muted">${s}</p>`
function edit(l){
 const v=l||{icon:0,goal:1,minutes:0,typeCode:'homework',suggested:[],done:[]}
 show('edit',l?'编辑任务':'添加任务',`${note(range(k))}${!l&&list().length&&Object.keys(p.weeks).some(x=>x!==k&&p.weeks[x].length)?btn('copy',I('copy',18)+'从其他周复制','soft'):''}
 ${field('name','任务名称',l?.name,'text','maxlength="32" required placeholder="例如，故事阅读"')}
 <h3>任务类型</h3>${choices('type',Object.entries(kinds),v.typeCode)}${subjectChoices(l)}
 <h3>每周几次</h3>${choices('goal',Array.from({length:7},(_,i)=>[i+1,i+1]),v.goal,false,'',Array.from({length:v.done.length},(_,i)=>i))}
 <h3>建议哪几天做</h3>${dates(v.suggested)}
 ${note('可多选或留空。周表按建议日标记，每周 7 次默认每天。漏做会在首页顺延提醒。')}
 ${field('minutes','每次用时（分钟，0 表示不限时）',v.minutes,'number','min="0" max="300" inputmode="numeric"')}
 ${l?btn('delete',I('trash-2',17)+'删除任务','plain red'):''}`,'','保存')
 suggestOnInput(l)
 onSave=async f=>{
  const name=f.get('name').trim()
  assert(name,'请输入任务名称。')
  assert(!list().some(x=>x.id!==l?.id&&norm(x.name)===norm(name)),'本周已经有这项任务了。')
  const next={...v,id:v.id||uid(),name,goal:+f.get('goal'),minutes:+f.get('minutes'),suggested:f.getAll('day').map(Number),typeCode:f.get('type'),subject:f.get('subject')||''}
  if(v.carryIn)next.carryIn=Math.min(next.goal,v.carryIn)
  await mutate(data=>{
   const ls=data.weeks[k]??=[]
   if(l){
    edited(data,l.name,k,taskFields(l),taskFields(next))
    ls[ls.findIndex(t=>t.id===l.id)]=next
   }else ls.push(next)
  })
 }
 if(l)delAction=()=>confirmBox('删除「'+escape(l.name)+'」？','将一并删除本周的打卡和学习记录，收藏会按剩余打卡次数重新计算。','确认删除',()=>mutate(data=>data.weeks[k]=data.weeks[k].filter(t=>t.id!==l.id)))
}
function copier(source){
 const keys=Object.keys(p.weeks).filter(x=>x!==k&&p.weeks[x].length).sort().reverse()
 source=source||keys.find(x=>x<k)||keys[0]
 if(!source){show('copy','复制任务','<p>其他周还没有任务。可以先在这一周添加任务，再到下一周复制。</p>'+btn('close','知道了','primary wide'),'small');return}
 const ls=p.weeks[source],names=new Set(list().map(t=>norm(t.name))),available=ls.filter(t=>!names.has(norm(t.name)))
 show('copy','复制任务',`<label class="field">从哪一周复制<select id="source">${keys.map(x=>`<option value="${x}" ${select(source,x)}>${x.slice(0,4)} 年　${range(x)}</option>`).join('')}</select></label>
 ${note('复制到 '+range(k)+'，不带打卡和记录。复制后可点任务名修改。')}
 ${btn('allcopy','全选可复制的 '+available.length+' 项','soft')+btn('nonecopy','清空选择','plain')}
 ${ls.map(t=>`<label class="copyrow"><input type="checkbox" name="copy" value="${t.id}" ${available.includes(t)?'checked':'disabled'}>${badge(t)} <b>${escape(t.name)}</b><small>${available.includes(t)?'每周 '+t.goal+' 次':'已有同名任务'}</small></label>`).join('')}`,'','复制到这周')
 $('#source').onchange=e=>copier(e.target.value)
 onSave=f=>copyList(available.filter(t=>f.getAll('copy').includes(t.id)))
}
async function copyList(ls){
 let n
 assert(ls.length,'请选择要复制的任务。')
 await mutate(data=>{n=copyTo(data,k,ls)})
 notice('已添加 '+n+' 项任务，点任务名就能修改。')
}
function logForm(l,d){
 const done=l.done.includes(d),e=l.logs?.[d],type=e?.type||l.typeCode,reading=type==='reading'
 show('log',reading?'阅读记录':'自学记录',`<h2>${escape(l.name)}</h2>${note(short(add(k,d))+' · 可以选填，之后也能补充。')}
 ${reading?field('book','书名 / 篇目',e?.book,'text','maxlength="100"')+field('pages','读了多少页',e?.pages,'number','min="1" max="9999" inputmode="numeric"'):''}
 ${field('minutes',reading?'阅读时长（分钟）':'自学时长（分钟）',initialMinutes(l,d),'number','min="1" max="1440" inputmode="numeric"')}
 <label class="field">${reading?'读后感':'今天学了什么？'}<textarea name="note" rows="3" maxlength="500">${escape(e?.note)}</textarea></label>`,'',done?'保存记录':'完成任务')
 const timeField=modal.querySelector('[name=minutes]')
 timeField.addEventListener('focus',()=>timeField.select(),{once:true})
 onSave=async f=>{
  const entry={type,book:(f.get('book')||'').trim(),note:f.get('note').trim()}
  for(const n of ['pages','minutes'])if(f.get(n))entry[n]=+f.get(n)
  if(done)await mutate(data=>{
   const t=data.weeks[k].find(t=>t.id===l.id)
   edited(data,l.name,add(k,d),recordFields(e),recordFields(entry),false)
   t.logs??={}
   t.logs[d]=entry
  })
  else await check(l,d,entry)
 }
}
function mark(l,d){
 const notes=hasLog(l.logs?.[d]?.type||l.typeCode)
 if(l.done.includes(d))confirmBox('撤回这次打卡？',escape(l.name)+' · '+short(add(k,d))+'<br>会移除这次学习记录，收回最近一次掉落，并重新计算合成。再次打卡仍会得到同一碎片。','确认撤回',()=>check(l,d),notes?'查看或修改记录':'',()=>logForm(l,d))
 else if(notes)logForm(l,d)
 else return check(l,d)
}
async function check(l,d,e){
 let completed
 await mutate(data=>{
  const task=data.weeks[k].find(t=>t.id===l.id)
  completed=toggle(task,k,d,today,e)
  const record=completed?e:l.logs?.[d]
  activity(data,completed?'done':'undo',l.name,add(k,d),[summary(record)||duration(l.minutes)])
 })
 if(completed)prize(book.latest,book.duplicate)
 else notice('已撤回打卡')
}
const courseTimes=c=>`<div class="times">${field('start','开始时间',time(c?.start??1140),'time','required')+field('end','结束时间',time(c?.end??1200),'time','required')}</div>`
const timeValue=s=>{const [h,m]=s.split(':').map(Number);return h*60+m}
const sessionText=c=>'周'+daytext(add(k,c.day))+' '+hours(c)
function singleChange(base,action,slot){
 const c=sessionAt(base,k),paused=action==='pause',resume=action==='resume'
 const revoke=c.attended.includes(k)&&(paused||slot&&add(k,slot.day)>today)
 const title=paused?'本周停课':resume?'恢复上课':action==='reschedule'?'调课并恢复':'本周调课'
 const save=async()=>{
  await mutate(data=>{
   const next=changeSession(data,k,c.id,action,slot,{today,revoke})
   if(revoke)activity(data,'undo',c.title,add(k,c.day),['兴趣班 · '+hours(c)])
   activity(data,'edit',c.title,k,[title+' · '+sessionText(c)+(slot?' → '+sessionText(next):'')],true)
  })
  notice(title+'已保存')
 }
 if(paused||revoke){
  confirmBox(title+'？',escape(c.title)+' · '+sessionText(c)+(revoke?'<br>这节课已经记为上过，确认后会同时撤回本次出勤。':'')+'<br>只影响这一周。','确认'+title,save)
 }else return save()
}
function moveCourse(base){
 const c=sessionAt(base,k),resuming=pausedAt(base,k)
 show('move',resuming?'调课并恢复':'本周调课',`<h2>${escape(c.title)}</h2>${note('原安排 · '+short(add(k,c.day))+' '+sessionText(c))}
 <h3>调至</h3>${choices('day',Array.from({length:7},(_,d)=>[d,'周'+daytext(add(k,d))]),c.day)}
 <div class="move-date"></div>${courseTimes(c)}
 ${note('只调整这一节课，其他周仍按原计划上课。')}`,'',resuming?'确认调课并恢复':'保存调课')
 const preview=()=>$('.move-date').textContent='调至 '+short(add(k,+modal.querySelector('[name=day]:checked').value))
 modal.querySelector('.choices').onchange=preview
 preview()
 onSave=f=>{
  const slot={...c,day:+f.get('day'),start:timeValue(f.get('start')),end:timeValue(f.get('end'))}
  assert(slot.start<slot.end,'结束时间要晚于开始时间。')
  assert(sessionText(slot)!==sessionText(c),'请选择不同的上课日或时间。')
  return singleChange(base,resuming?'reschedule':'change',slot)
 }
}
function courseForm(base,d){
 const c=base?sessionAt(base,k):null,dayIndex=c?.day??d
 const originalFrom=base?.from||base?.first
 const originalUntil=base?.until||(base?.last&&repeating(base)?add(base.last,6):'')
 const ranges=c?[[0,'仅本周'],[1,'本周及以后'],[2,'整个周期']]:[[1,'每周重复'],[0,'仅本周']]
 const multi=c&&repeating(c)
 const startDate=c?(originalFrom>k?originalFrom:k):add(k,dayIndex)
 show('course',c?'编辑兴趣班':'安排兴趣班',`${field('title','课程名称',c?.title,'text','required maxlength="40" placeholder="例如，钢琴课"')}
 ${subjectChoices(c)}
 <h3>适用范围</h3>${choices('repeat',c&&!multi?ranges.slice(0,2):ranges,c?0:1)}
 <div class="times course-dates">${field('from','起始日期',startDate,'date','required')+field('until','结束日期（可选）',originalUntil,'date')}</div>
 <h3>上课日</h3>${dates([dayIndex])}
 <p class="course-preview" aria-live="polite"></p>
 ${courseTimes(c)}
 ${c?`<p class="course-note"></p>${btn('delete',I('trash-2')+'删除课程','plain red')}`:note('结束日期留空会一直按周重复。每个上课日可单独停课或调课。')}`,'course-editor','保存')
 suggestOnInput(c)
 const form=modal.querySelector('form'),from=form.elements.from,until=form.elements.until
 const dayInputs=[...form.querySelectorAll('[name=day]')]
 const selectedDays=()=>dayInputs.filter(input=>input.checked).map(input=>+input.value)
 const preview=()=>{
  const mode=form.elements.repeat.value,one=mode==='0',days=selectedDays()
  from.disabled=until.disabled=one
  $('.course-dates').hidden=one
  if(base&&mode==='1')from.min=k
  else from.removeAttribute('min')
  const out=$('.course-preview')
  try{
   const spans=days.map(d=>one?{first:k}:courseSpan(p.first,from.value,until.value,d))
   const dates=spans.map((s,i)=>add(s.first,days[i])).sort()
   out.textContent=!dates.length?'请选择上课日':one?'本周 · '+dates.map(short).join('、'):'首次上课 · '+dates.map(short).join('、')+(until.value?' · 末次上课 '+short(spans.map((s,i)=>add(s.last,days[i])).sort().pop()):' · 长期重复')
  }catch(e){out.textContent=e.message}
  if(c)$('.course-note').textContent=one?(c.attended.includes(k)?'已上过这节课。更正后保留出勤，并按新时间计算用时。':'只修改这一周的安排。'):'按新周期排课，已上过的课保留原日期和用时。'
 }
 let manualDays=false
 const changed=new Set()
 form.addEventListener('input',e=>changed.add(e.target.name))
 form.addEventListener('change',e=>{
  if(e.target.name==='day')manualDays=true
  if(e.target.name==='from'&&!c&&!manualDays&&from.value){
   const d=diff(from.value,firstOf(from.value,p.first))
   for(const input of dayInputs)input.checked=+input.value===d
  }
  if(e.target.name==='repeat'&&c){
   from.value=e.target.value==='2'?originalFrom:startDate
   until.value=originalUntil
   const source=e.target.value==='0'?c:base
   if(c!==base){
    if(!manualDays)for(const input of dayInputs)input.checked=+input.value===source.day
    if(!changed.has('start'))form.elements.start.value=time(source.start)
    if(!changed.has('end'))form.elements.end.value=time(source.end)
    if(!changed.has('title'))form.elements.title.value=source.title
    if(!changed.has('subject'))for(const input of form.querySelectorAll('[name=subject]'))input.checked=input.value===subjectOf(source)
   }
  }
  preview()
 })
 preview()
 onSave=async f=>{
  const days=selectedDays()
  assert(days.length,'请选择上课日。')
  const slots=days.map(day=>({day,title:f.get('title').trim(),start:timeValue(f.get('start')),end:timeValue(f.get('end')),icon:c?.icon??9,subject:f.get('subject')||''}))
  const repeat=f.get('repeat')!=='0',whole=f.get('repeat')==='2'
  const before=repeat?base:c
  const revoke=c&&!repeat&&c.attended.includes(k)&&!days.includes(c.day)&&add(k,days[0])>today
  const save=async()=>{
   let first
   await mutate(data=>{
    first=schedule(data,k,c?.id,slots,repeat,{from:f.get('from'),until:f.get('until'),whole,today,revoke})
    if(c){
     if(revoke)activity(data,'undo',c.title,add(k,c.day),['兴趣班 · '+hours(c)])
     const a=courseFields(before,[before.day],repeat&&repeating(before)),b=courseFields(slots[0],days,repeat)
     if(repeat){
      a.起始日期=originalFrom;a.结束日期=originalUntil||'长期'
      b.起始日期=f.get('from');b.结束日期=f.get('until')||'长期'
     }
     edited(data,c.title,k,a,b)
    }
   })
   if((!c||repeat)&&first!==k&&(!c||first>k||f.get('until')&&f.get('until')<k)){
    k=first;day=k===current?index():0;render()
   }
   notice('兴趣班已保存')
  }
  if(revoke)confirmBox('调到未来日期？','确认后会撤回本次出勤，其他周不变。','确认调课',save)
  else await save()
 }
 if(c)delAction=()=>{
  const mode=form.elements.repeat.value
  confirmBox('删除课程？',escape(c.title)+' · '+['只删除本周这一节。','删除本周和之后的安排。','删除整个周期。'][+mode],'确认删除',()=>mutate(data=>schedule(data,k,c.id,[],mode!=='0',{whole:mode==='2'})))
 }
}
async function recordCourse(c){
 const go=()=>mutate(data=>{
  const next=data.clubs.find(t=>t.id===c.id)
  attend(next,k,today)
  activity(data,next.attended.includes(k)?'done':'undo',c.title,add(k,c.day),['兴趣班 · '+hours(c)])
 })
 if(c.attended.includes(k))confirmBox('撤回上课记录？',escape(c.title)+' · '+short(add(k,c.day))+' '+hours(c),'确认撤回',go)
 else return go()
}
function download(raw,name){
 assert(raw,'这里还没有备份。')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.download=name+'.json'
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
file.onchange=async()=>{
 const input=file.files[0];file.value=''
 if(!input)return
 try{
  assert(input.size<8e6,'文件太大，请选择计划备份。')
  const data=validate(JSON.parse(await input.text())),b=prepare(data)
  confirmBox('导入这份备份？',`${Object.keys(data.weeks).length} 周计划 · ${marks(data)} 次打卡 · 第 ${b.number} 册已点亮 ${b.progress} 个碎片。${p||broken?'<br>导入后会替换本机计划。可先导出原记录。':''}`,'确认导入',async()=>{
   await start(data);notice('已恢复计划和收藏')
  },snapshot?'先导出原记录':'',()=>download(snapshot,'原始记录-'+today),true)
 }catch{notice('文件无法识别，请选择完整的林克伴读 JSON 备份。')}
}
const activityNames={all:'全部',done:'完成',undo:'撤回',edit:'修改'}
const recordFields=log=>({书名:log?.book,页数:log?.pages,时长:log?.minutes?duration(log.minutes):'',内容:log?.note})
const weekdayList=days=>[...days].sort().map(d=>'周'+daytext(add(k,d))).join('、')||'未指定'
function taskFields(l){
 return {名称:l.name,科目:subjectName(subjectOf(l)),类型:kinds[l.typeCode],每周:l.goal+' 次',建议日:weekdayList(l.suggested),预计用时:duration(l.minutes)}
}
function courseFields(c,days,repeat){
 return {课程:c.title.trim(),科目:subjectName(subjectOf(c)),上课日:weekdayList(days),时间:hours(c),重复:repeat?'每周':'单次'}
}
function historyView(filter,page){
 const size=30,entries=(p.activity||[]).filter(r=>filter==='all'||r.kind===filter).reverse()
 const rows=entries.slice(page*size,(page+1)*size).map(r=>{
  const t=new Date(r.at)
  const stamp=localDay(t)+' '+pad(t.getHours())+':'+pad(t.getMinutes())+':'+pad(t.getSeconds())
  const context=r.week?'周计划 '+r.date+' 至 '+add(r.date,6):'任务日期 '+r.date
  return `<article class="history-entry"><div><span class="op-${r.kind}">${activityNames[r.kind]}</span><b>${escape(r.name)}</b></div>
  <small>${stamp}　·　${context}</small>
  ${r.details.map(s=>`<p>${escape(s)}</p>`).join('')}</article>`
 }).join('')
 show('history','操作记录',`<div class="history-top">${btn('settings',I('chevron-left',17)+'设置','plain')}
 <div class="segments">${Object.entries(activityNames).map(([id,text])=>btn('history:'+id,text,filter===id?'active':'')).join('')}</div></div>
 ${rows||note('还没有这类操作。这里会记录从本次更新开始的打卡、撤回和修改。')}
 ${entries.length>size?`<div class="actions">${btn('history:'+filter+':'+(page-1),'上一页','soft','上一页',!page)}<small>${page+1} / ${Math.ceil(entries.length/size)}</small>${btn('history:'+filter+':'+(page+1),'下一页','soft','下一页',(page+1)*size>=entries.length)}</div>`:''}`)
}
function settings(){

 show('settings','林克伴读 · 1.3.2',`<div class="settinghead"><img src="art/180.png" alt=""><div><b>周${daytext(current)}至周${daytext(add(current,6))}</b><br>${status()}</div>${btn('sound',I(sound?'volume-2':'volume-x')+(sound?'音效开':'音效关'),'soft')}</div>
 <h3>计划和收藏</h3>${note(''+(standalone?'本机独立存储 · 记录保存在主屏幕 App 内，与 Safari 网页分开。换机或移除 App 前请手动导出。':'当前是浏览器测试环境。清除浏览器数据会删除这里的记录，请在 iPad 主屏幕 App 里正式使用。')+'')}
 <div class="actions">${btn('export',I('download')+'导出备份','primary')+btn('import',I('upload')+'导入备份','soft')}</div>

 ${btn('history',I('clock',18)+'查看操作记录'+I('chevron-right',17),'plain wide')}
 <h3>离线资源</h3>${note('从 iCloud 云盘选择「林克伴读-离线资源」ZIP 文件，无需解压。只导入图片、动画和音效等资源，不会替换计划和收藏。')}
 <div class="actions pack-actions">${btn('pack',I('upload',18)+'导入离线资源','primary')+btn('retry',I('refresh-cw',17)+'<span>检查离线资源</span>','soft')}</div>
 <p class="pack-message" role="status"></p><p class="cache-detail" role="status"></p>
 <h3>林克会怎样提醒我？</h3>${note('建议日算进今日目标，漏做会顺延。剩余次数和可用天数相等时，红色火焰提醒你每天都要做。')}
 <h3>怎么补记？</h3>${note('在周计划中长按今天或过去日期下的圆圈补记。每天每项只算一次。兴趣班的用时也会计入每日回顾。')}
 `)
 updateOfflineControls()
}

const colors=['#36e2ae','#62bcff','#c08bff','#ffbd32']
const allCells=new Set([0,1,2,3,4,5,6,7,8])
const revisedArt=new Set([0, 3, 4, 5, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 37, 38, 39])
function artwork(t){
 if(revisedArt.has(t.art))return `background-image:url('./art/card${t.art}.webp');background-size:100% 100%;background-position:center`
 const pos=t.art%4,z=[28,29].includes(t.art)?627/585:1.012
 return `background-image:url('./art/Atlas${Math.floor(t.art/4)}.webp');background-size:${200*z}% auto;background-position:${pos%2?100-(z-1)*50/(2*z-1):(z-1)*50/(2*z-1)}% ${(pos>=2?100-(z-1)*50/(2*z-1):(z-1)*50/(2*z-1))}%`
}
function painting(t,cells,highlight=-1,choose=false){
 return `<div class="painting ${cells.size===9?'full':''}" style="${artwork(t)}">${loop(9,i=>{
  let locked=!cells.has(i),cls='piece '+(locked?'dim ':'')+(highlight===i?'highlight':'')
  return choose?btn('cell:'+i,locked?i+1:I('check'),cls,(i+1)+' 号碎片',!locked):`<i class="${cls}">${locked?'✦':''}</i>`
 })}</div>`
}
let albumScroll=0,bagState,backToBag=false
function album(resume=false){
 const prev=previous&&book.number>1,filters=['全部',...ranks]
 const cards=ts=>`<div class="cards">${ts.map(t=>{
  const cells=prev?allCells:book.cells(t)
  return btn('item:'+t.id,painting(t,cells)+`<b>${t.name}</b><strong>${ranks[t.rank]} · ${cells.size===9?'已唤醒':'碎片 '+cells.size+'/9'}</strong>`,'tile r'+t.rank)
 }).join('')}</div>`
 const partial=items.filter(t=>(rank===-1||t.rank===rank)&&book.cells(t).size&&book.cells(t).size<9)
 show('album','我的收藏册',`<div class="albumhero"><div>海拉鲁图鉴　·　第 ${book.number-Number(prev)} 册<h1>唤醒宝物 ${prev?40:book.completed} / 40</h1>本册碎片　${prev?360:book.progress} / 360</div>
 <div>${book.number>1?btn('previous',prev?'本册':'上册','white'):''}<div class="gems">${loop(4,gem)}</div></div></div>
 ${prev?'':btn('bag',I('refresh-cw')+'碎片袋 · 自选合成 <span>多余碎片 '+book.spares+' 片</span>'+I('chevron-right'),'bagline gold')}
 <details><summary>${I('info',18)} 碎片怎么收集？ ${I('chevron-down',17)}</summary>
 <p>完成一次任务随机掉落一个碎片，宝物和位置分别随机。每件宝物点亮 9 个碎片就会唤醒。连续未抽中达到下列次数，下一轮保底；多项同时触发时优先高稀有度。</p>
 ${ranks.map((r,i)=>`<p class="r${i}">${gem(i)} ${r}　基础 ${odds[i]}%　·　连续未出 ${book.miss[i]} / ${limits[i]} 次</p>`).join('')}
 <p>重复的进入碎片袋。同系列用 3 片合成同级，9 片升一级，27 片升两级，81 片升三级。全册集齐后，下次打卡开启新册，多余碎片清零，保底计数保留。</p></details>
 <div class="filters">${filters.map((s,i)=>btn('filter:'+(i-1),s,i-1===rank?'primary':'white')).join('')}</div>
 ${partial.length&&!prev?'<h2>正在收集</h2>'+cards(partial):''}
 ${loop(4,r=>rank>=0&&r!==rank?'':`<h2 class="r${r}">${gem(r)}${ranks[r]} · 基础 ${odds[r]}% <small>集齐 9 片唤醒宝物</small></h2>${cards(items.filter(t=>t.rank===r))}`)}`,'album')
 if(resume)modal.scrollTop=albumScroll
}
async function theater(t){
 albumScroll=modal.scrollTop
 show('theater','',`<div class="scene" style="--hue:${t.color}">
 <div class="scenecontrols">${btn('back',I('chevron-left')+'收起')+btn('pause',I('pause'),'','暂停')+btn('replay',I('rotate-ccw')+'重播')}</div>
 <div class="scenetitle"><strong>${families[t.family]}系列 · ${ranks[t.rank]}</strong><h1>${t.name}</h1></div>
 <div class="film">${painting(t,allCells)}<video muted playsinline loop preload="auto" aria-label="${t.name}专属动作"></video></div>
 <div class="story"><h2>${t.title}</h2><p>${t.story}</p><div><b>${t.a}</b><b>${t.b}</b><b>碎片 ${previous?9:book.cells(t).size}/9</b></div></div></div>`,'theater')
 const v=$('video'),toggle=$('[data-do=pause]'),ac=new AbortController()
 let url
 const refresh=()=>{toggle.innerHTML=I(v.paused?'play':'pause');toggle.setAttribute('aria-label',v.paused?'继续':'暂停')}
 v.onplay=v.onpause=refresh;refresh()
 v.onloadeddata=()=>v.classList.add('ready')
 v.onerror=()=>{if(v.isConnected)notice('动作加载失败，请联网后重试。')}
 dispose=()=>{ac.abort();v.onerror=null;v.pause();if(url)URL.revokeObjectURL(url)}
 try{
  const response=await fetch('./motion/'+t.art+'.mp4',{signal:ac.signal})
  if(!response.ok)throw Error()
  const blob=await response.blob()
  if(!v.isConnected)return
  v.src=url=URL.createObjectURL(new Blob([blob],{type:'video/mp4'}))
  v.muted=true;v.load()
  if(!reduce.matches)v.play().catch(refresh)
 }catch(e){if(v.isConnected)notice('暂时无法读取动作，请检查离线资源。')}
}
function bag(family=0,source=0,id,cell){
 const pool=items.filter(t=>t.family===family&&t.rank>=source)
 const t=pool.find(t=>t.id===id)||pool.find(t=>book.cells(t).size<9)||pool[0]
 const have=book.stock[family][source],cost=costs[t.rank-source],valid=book.offer(t,cell,source)
 bagState={family,source,t,cell}
 show('bag','碎片袋 · 自选合成',`${btn('back',I('chevron-left')+'返回收藏册','plain')}
 <div class="filters">${families.map((s,i)=>btn('family:'+i,s+' '+sum(book.stock[i],x=>x),family===i?'primary':'white')).join('')}</div>
 <h3>选择材料</h3><div class="filters">${ranks.map((s,i)=>btn('material:'+i,gem(i)+s+' '+book.stock[family][i],source===i?'active':'white')).join('')}</div>
 ${note('只能合成同系列的碎片。同级用 3 片，每升一级所需数量乘 3。')}
 <label class="field">选择宝物<select id="destination">${pool.map(x=>`<option value="${x.id}" ${select(t.id,x.id)}>${x.name} · ${ranks[x.rank]} · ${book.cells(x).size===9?'已集齐':'需要 '+costs[x.rank-source]+' 片'}</option>`).join('')}</select></label>
 ${painting(t,book.cells(t),cell,true)}
 <p>选择要点亮的碎片 · 持有 ${have} / 需要 ${cost} 片</p>
 ${btn('trade',book.cells(t).size===9?'已集齐':have<cost?'还差 '+(cost-have)+' 片':cell==null?'请选择碎片':'合成 '+(cell+1)+' 号碎片','primary wide','',!valid)}`,'bag')
 $('#destination').onchange=e=>bag(family,source,+e.target.value)
}
function trade(){
 const {t,source,cell,family}=bagState
 confirmBox('确认合成？',`消耗 ${costs[t.rank-source]} 片${families[family]}系列的${ranks[source]}碎片，点亮「${t.name}」的 ${cell+1} 号碎片。`,'确认合成',async()=>{
  await mutate(data=>exchange(data,t,cell,source));prize({item:t,cell},false,true)
 },'返回碎片袋',()=>bag(family,source,t.id,cell),true)
}
function playSound(){
 if(!sound||!chime.src)return
 chime.currentTime=0;chime.play().catch(()=>{})
}
let collecting=false
function prize({item:t,cell,pity},duplicate,trade=false){
 const cells=book.cells(t),hue=colors[t.rank],balance=book.stock[t.family][t.rank]
 const label=duplicate?'重复碎片已装入碎片袋 · 共 '+balance+' 片':book.progress===360?'整本收藏册都点亮了！':cells.size===9?'唤醒宝物！':'点亮 '+(cell+1)+' 号碎片 · '+cells.size+'/9'
 const x=cell%3-1,y=Math.floor(cell/3)-1
 collecting=false;backToBag=trade
 playSound()
 show('prize','',`<div class="prize" style="--hue:${hue};--x:${x*100}%;--y:${y*100}%">
 <div class="spark"></div><div class="prizetitle">${trade?'合成成功':pity?'保底奖励':'任务完成'} · ${ranks[t.rank]}碎片<h1>${t.name}</h1></div>
 <div class="stage">${painting(t,cells,duplicate?-1:cell)}<span class="flying ${duplicate?'toBag':''}"><i style="${artwork(t)};left:${-(x+1)*100}%;top:${-(y+1)*100}%"></i></span></div>
 <h2>${duplicate?I('shopping-bag'):I('sparkles')}${label}</h2>
 ${btn('collect','收下','receive','收下',true)}</div>`,'reward')
 const delay=reduce.matches?80:1850
 const enable=setTimeout(()=>{$('[data-do=collect]').disabled=false;$('.prize').classList.add('ready')},delay)
 const auto=setTimeout(collect,delay+10000)
 dispose=()=>{clearTimeout(enable);clearTimeout(auto)}
}
async function collect(){
 if(activeDialog!=='prize'||collecting||$('.receive').disabled)return
 collecting=true
 const pic=$('.stage'),dest=$('nav .gem'),box=pic.getBoundingClientRect(),end=dest.getBoundingClientRect()
 const x=end.left+end.width/2-box.left-box.width/2,y=end.top+end.height/2-box.top-box.height/2
 if(!reduce.matches){
  modal.classList.add('leaving')
  await pic.animate([{transform:'scale(1)'},{transform:`translate(${x*.38}px,${y*.66}px) scale(.59) rotate(-9deg)`,offset:.48},{transform:`translate(${x}px,${y}px) scale(.045) rotate(9deg)`}],{duration:710,easing:'cubic-bezier(.42,0,.28,1)',fill:'forwards'}).finished.catch(()=>{})
 }
 if(activeDialog!=='prize')return
 close()
 if(backToBag){album(true);return}
 if(!reduce.matches)dest.animate([{transform:'scale(1)'},{transform:'scale(1.8)',filter:'drop-shadow(0 0 9px gold)'},{transform:'scale(1)'}],{duration:520})
}
async function action(cmd){
 const [a,v,z]=cmd.split(':'),d=+z,b=bagState
 if(localDay()!==today){tick();notice('新的一天开始了，请重新选择。');return}
 switch(a){
 case 'first':first=+v;return render()
 case 'begin':{const data=blank(first);if(v==='paper')data.weeks[firstOf(today,first)]=template(first);return start(data)}
 case 'settings':return settings()
 case 'export':return download(snapshot,'林克伴读-'+today)
 case 'import':return file.click()

 case 'retry':offline(true);return
 case 'pack':{
  const picker=$('#media-file')
  if(!picker)return notice('应用正在更新，请关闭后重新打开再导入。')
  return picker.click()
 }
 case 'history':return historyView(v||'all',d||0)
 case 'sound':await saveFamily(snapshot,snapshot,!sound);sound=!sound;playSound();return settings()
 case 'close':return close()
 case 'yes':return decision?.()
 case 'secondary':return secondary?.()
 case 'statPeriod':statPeriod=v;break
 case 'statDimension':statDimension=v;return render()
 case 'statSlice':case 'statDay':return expandStats(a,v)
 case 'statNow':statDate=null;break
 case 'statStep':{
  const {start,end}=statsRange(statDate||today,statPeriod,p.first)
  const next=v==='prev'?add(start,-1):add(end,1)
  statDate=statsRange(next,statPeriod,p.first).end>=today?null:next
  break
 }
 case 'today':case 'week':case 'stats':tab=a;sub='plan';syncKey();break
 case 'sub':sub=v;break
 case 'day':day=+v;return render()
 case 'prev':case 'next':k=add(k,a==='prev'?-7:7);day=k===current?index():0;break
 case 'now':syncKey();break
 case 'copy':return copier()
 case 'last':return copyList(p.weeks[add(k,-7)])
 case 'paper':return copyList(template(p.first))
 case 'allcopy':case 'nonecopy':return modal.querySelectorAll('[name=copy]:enabled').forEach(el=>el.checked=a==='allcopy')
 case 'new':return tab==='week'&&sub==='club'?courseForm(null,day):edit()
 case 'edit':return edit(lesson(v))
 case 'delete':return delAction?.()
 case 'newclub':return courseForm(null,+v)
 case 'course':return courseForm(club(v))
 case 'attend':return recordCourse(sessionAt(club(v),k))
 case 'moveClub':return moveCourse(club(v))
 case 'pauseClub':return singleChange(club(v),'pause')
 case 'resumeClub':return singleChange(club(v),'resume')
 case 'resetClub':{
  const base=club(v)
  return singleChange(base,'change',{...sessionAt(base,k),day:base.day,start:base.start,end:base.end})
 }
 case 'mark':return mark(lesson(v),d)
 case 'log':return logForm(lesson(v),d)
 case 'album':rank=-1;previous=false;return album()
 case 'filter':rank=+v;return album()
 case 'previous':previous=!previous;return album()
 case 'item':void theater(byId.get(+v)).catch(e=>notice(e.message));return
 case 'back':return album(true)
 case 'pause':case 'replay':{const video=$('video');if(a==='replay')video.currentTime=0
  if(a==='pause'&&!video.paused)video.pause();else video.play().catch(()=>notice('请稍后重试。'));return}
 case 'bag':{albumScroll=modal.scrollTop
  const f=book.stock.findIndex(row=>row.some(x=>x>=3)),fam=Math.max(0,f)
  return bag(fam,Math.max(0,book.stock[fam].findIndex(x=>x>=3)))}
 case 'family':return bag(+v)
 case 'material':return bag(b.family,+v)
 case 'cell':return bag(b.family,b.source,b.t.id,+v)
 case 'trade':return trade()
 case 'collect':return collect()
 }
 render();scrollTo(0,0)
}
// A tap still edits the task. Only a horizontal swipe or a sustained press
// can change progress. Leave scrolling and pinch zoom to the browser.
const planHoldMs=850,otherHoldMs=550
let gesture=null,blockTap=false
// Keep the table's DOM order stable until release, so the original pointer
// stays captured even when a row crosses several neighbours.
function liftRow(g){
 if(gesture!==g||!g.el.isConnected)return
 const row=g.el.closest('tr')
 blockTap=true
 const rows=[...row.parentElement.rows].filter(r=>r.classList.contains('achieved')===row.classList.contains('achieved'))
 if(rows.length<2)return resetGesture()
 g.rows=rows
 g.from=g.to=rows.indexOf(row)
 g.boxes=rows.map(r=>r.getBoundingClientRect())
 g.startScroll=scrollY
 g.yNow=g.y
 g.dragging=true
 g.el.setPointerCapture(g.id)
 row.classList.add('lifted')
 row.parentElement.classList.add('reordering')
}
function positionRow(g){
 const {rows,boxes,from}=g,box=boxes[from]
 const dy=g.yNow-g.y+scrollY-g.startScroll
 const distance=Math.max(boxes[0].top-box.top,Math.min(dy,boxes.at(-1).bottom-box.bottom))
 // Change slots when the leading edge crosses the next row's midpoint.
 const edge=box.top+distance+(distance>0?box.height:0)
 const next=boxes.reduce((n,b,i)=>i===from?n:n+Number(edge>b.top+b.height/2),0)
 rows[from].style.transform='translateY('+distance+'px)'
 if(g.to!==next){
  g.to=next
  rows.forEach((r,i)=>{
   if(i===from)return
   const delta=i<from&&i>=next?box.height:i>from&&i<=next?-box.height:0
   r.style.transform=delta?'translateY('+delta+'px)':''
  })
 }
}
function edgeScroll(g){
 if(gesture!==g)return
 const edge=68,dy=g.yNow<edge?g.yNow-edge:Math.max(0,g.yNow-innerHeight+edge)
 if(!dy){g.frame=0;return}
 const prev=scrollY
 window.scrollBy(0,Math.sign(dy)*Math.min(13,Math.ceil(Math.abs(dy)/5)))
 if(scrollY===prev){g.frame=0;return}
 positionRow(g)
 g.frame=requestAnimationFrame(()=>edgeScroll(g))
}
async function dropRow(g){
 const wrap=g.el.closest('.tablewrap'),x=wrap.scrollLeft
 const id=r=>r.dataset.lesson
 const src=id(g.rows[g.from]),dst=id(g.rows[g.to])
 const weekKey=k
 await mutate(data=>reorder(data.weeks[weekKey],src,dst))
 const table=app.querySelector('.tablewrap')
 if(table)table.scrollLeft=x
}
function resetGesture(){
 const g=gesture
 if(!g)return
 gesture=null
 clearTimeout(g.timer)
 if(g.rows){
  cancelAnimationFrame(g.frame)
  g.rows[0].parentElement?.classList.remove('reordering')
  for(const row of g.rows){row.classList.remove('lifted');row.style.removeProperty('transform')}
 }
 g.el.classList.remove('holding','dragging','armed')
 g.el.style.removeProperty('--slide')
 if(g.el.hasPointerCapture(g.id))g.el.releasePointerCapture(g.id)
}
function triggerGesture(g){
 const target=g.hold?g.el:g.el.querySelector('.swipe-action')
 const allowed=g.el.isConnected&&!target.disabled&&!modal.open&&!document.hidden
 blockTap=true
 resetGesture()
 if(allowed)guard(()=>action(target.dataset.do))
}
document.addEventListener('pointerdown',e=>{
 if(gesture){blockTap=true;resetGesture();return}
 blockTap=false
 if(!e.isPrimary||e.button!==0||saving||modal.open)return
 const el=e.target.closest('.swipe-task,button.hold,.week-title')
 if(!el||el.disabled)return
 const hold=el.classList.contains('hold')
 const g=gesture={el,hold,id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false}
 if(el.classList.contains('week-title')){
  g.sort=true
  g.timer=setTimeout(()=>liftRow(g),420)
 }else if(hold){
  const holdMs=el.classList.contains('cell')?planHoldMs:otherHoldMs
  el.style.setProperty('--hold-ms',holdMs+'ms')
  el.setPointerCapture(g.id)
  el.classList.add('holding')
  g.timer=setTimeout(()=>{if(gesture===g)triggerGesture(g)},holdMs)
 }else{
  g.direction=el.classList.contains('is-done')?-1:1
  g.threshold=Math.min(88,Math.max(60,el.clientWidth*.2))
 }
})
function moveGesture(e){
 const g=gesture
 if(!g||g.id!==e.pointerId)return
 const dx=e.clientX-g.x,dy=Math.abs(e.clientY-g.y)
 if(g.sort){
  if(!g.dragging){
   if(Math.hypot(dx,dy)>10){blockTap=true;resetGesture()}
  }else{
   g.yNow=e.clientY
   positionRow(g)
   if(!g.frame&&e.type==='pointermove')g.frame=requestAnimationFrame(()=>edgeScroll(g))
  }
  return
 }
 if(g.hold){
  if(Math.hypot(dx,dy)>10)resetGesture()
  return
 }
 if(!g.dragging){
  if(Math.max(Math.abs(dx),dy)<9)return
  blockTap=true
  if(Math.abs(dx)<dy*1.3||dx*g.direction<=0)return resetGesture()
  g.dragging=true
  if(e.type==='pointermove')g.el.setPointerCapture(g.id)
  g.el.classList.add('dragging')
 }
 const distance=Math.max(0,dx*g.direction)
 const slide=Math.min(distance,g.threshold)+Math.min(28,Math.max(0,distance-g.threshold)*.22)
 g.el.style.setProperty('--slide',g.direction*slide+'px')
 g.armed=distance>=g.threshold&&distance>=dy*1.3
 g.el.classList.toggle('armed',g.armed)
}
document.addEventListener('pointermove',moveGesture)
document.addEventListener('pointerup',e=>{
 if(gesture?.id!==e.pointerId)return
 moveGesture(e)
 const g=gesture
 if(g?.rows&&g.to!==g.from){
  resetGesture()
  guard(()=>dropRow(g))
 }else if(g?.armed)triggerGesture(g)
 else resetGesture()
})
for(const type of ['pointercancel','lostpointercapture']){
 document.addEventListener(type,e=>{
  if(gesture?.id!==e.pointerId)return
  if(type==='lostpointercapture'&&e.target!==gesture.el)return
  blockTap=true;resetGesture()
 })
}
window.addEventListener('blur',resetGesture)
window.addEventListener('pagehide',resetGesture)
window.addEventListener('scroll',()=>{if(!gesture?.rows)resetGesture()},true)
document.addEventListener('visibilitychange',resetGesture)
document.addEventListener('contextmenu',e=>{
 if(e.target.closest('button.hold,.swipe-task,.week-title'))e.preventDefault()
})
document.addEventListener('click',e=>{
 // Ignore the click synthesized on release. Keep keyboard and VoiceOver activation.
 const accessible=e.isTrusted&&e.detail===0&&!e.pointerType
 if(!accessible&&(blockTap||e.target.closest('button.hold,.swipe-action'))){
  e.preventDefault();e.stopImmediatePropagation()
 }
},true)
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-do]')
 if(el&&!el.disabled)guard(()=>action(el.dataset.do))
})
// Network work is independent of guard(), which serializes edits to the family record.
let packJob=false,packMessage=''
const sw=navigator.serviceWorker
const mediaPack={"bytes":57016861,"index":8619,"digest":"2c680f156700d87121ed17b592604b9597760e0e54cb15d4bdcaed911b78e5d5"}
let offlineJob=null,cacheDetail='',cacheAction='检查离线资源',cacheBusy=false
function cacheStatus(text,detail='',action='检查离线资源',busy=false){
 cacheText=text;cacheDetail=detail;cacheAction=action;cacheBusy=busy
 document.querySelectorAll('.offline').forEach(el=>el.textContent=text)
 updateOfflineControls()
}
function updateOfflineControls(){
 const retry=modal.querySelector('[data-do="retry"]')
 if(!retry)return
 const pack=modal.querySelector('[data-do="pack"]')
 pack.disabled=!!packJob
 modal.querySelector('.pack-message').textContent=packMessage
 retry.disabled=cacheBusy||!!packJob
 retry.querySelector('span').textContent=cacheAction
 modal.querySelector('.cache-detail').textContent=cacheDetail
}
function bounded(promise,ms){
 let timer
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms)})]).finally(()=>clearTimeout(timer))
}
async function ask(worker,data,timeout=6000){
 const channel=new MessageChannel()
 try{
  const reply=await bounded(new Promise((resolve,reject)=>{
   channel.port1.onmessage=e=>resolve(e.data)
   channel.port1.onmessageerror=()=>reject(Error('response'))
   worker.postMessage(data,[channel.port2])
  }),timeout)
  if(reply?.error)throw Error(reply.error)
  return reply
 }finally{channel.port1.close()}
}
async function connect(force){
 if(!sw)throw Error('unsupported')
 // An already-installed worker can serve the planner even with no connection.
 if(sw.controller){
  if(force)sw.getRegistration('./').then(reg=>reg?.update()).catch(()=>{})
  return sw.controller
 }
 const reg=await bounded(sw.register('./sw.js',{scope:'./',updateViaCache:'none'}),15000)
 if(reg.active?.state==='activated')return reg.active
 const installing=reg.installing||reg.waiting
 const ready=sw.ready.then(r=>r.active)
 if(!installing)return bounded(ready,30000)
 let fail
 const failed=new Promise((_,reject)=>{fail=()=>{if(installing.state==='redundant')reject(Error('install'))}})
 installing.addEventListener('statechange',fail)
 try{fail();return await bounded(Promise.race([ready,failed]),65000)}
 finally{installing.removeEventListener('statechange',fail)}
}
async function syncResources(job,force){
 const worker=await connect(force)
 job.worker=worker
 if(offlineJob!==job)return
 const plan=await ask(worker,'inspect')
 if(offlineJob!==job)return
 const {core,total,missing}=plan
 let count=total-missing.length,space=false,streak=0
 const current=()=>offlineJob===job
 const progress=()=>cacheStatus('作业可离线 · '+count+'/'+total,'正在保存图片、音效和动画。可以关闭设置，继续使用。','正在下载…',true)
 const save=async i=>{
  try{
   await ask(worker,{store:i},22000)
   count++;streak=0
   return true
  }catch(e){if(e.message==='space')space=true;streak++;return false}
 }
 // Repair any missing core file first. Never label an incomplete planner as ready.
 for(const i of missing.filter(i=>i<core)){
  if(!current())return
  if(!await save(i))throw Error(space?'space':'core')
 }
 const queue=missing.filter(i=>i>=core),retry=[]
 if(queue.length)progress()
 async function drain(files,again){
  while(current()&&files.length&&!space&&streak<5){
   const i=files.shift()
   if(await save(i)){if(current())progress()}
   else if(again)retry.push(i)
  }
 }
 const run=(files,again)=>Promise.all([drain(files,again),drain(files,again)])
 await run(queue,true)
 if(current()&&retry.length&&!space&&streak<5){
  await new Promise(resolve=>setTimeout(resolve,750))
  await run(retry,false)
 }
 if(!current())return
 const check=missing.length?await ask(worker,'inspect'):plan
 if(!current())return
 if(!check.missing.length){
  cacheStatus('离线可用','作业、图鉴和全部动画已保存在这台设备上。')
 }else{
  if(check.missing.some(i=>i<core))throw Error('core')
  const n=check.missing.length
  cacheStatus('作业可离线 · 还差 '+n+' 个资源',space?'设备存储空间不足。请腾出空间后继续。':'部分图片或动画暂时无法下载。已保存的内容会保留。','继续下载（'+n+'）')
 }
}
function offline(force=false){
 if(installation||offlineJob||packJob)return
 const job=offlineJob={}
 cacheStatus('正在检查离线资源','可以关闭设置，继续使用。','检查中…',true)
 syncResources(job,force).catch(e=>{
  if(offlineJob!==job)return
  const detail=e.message==='space'?'设备存储空间不足。请腾出空间后重试。':'请检查网络后重试。下载不会修改计划、打卡或收藏。'
  cacheStatus('离线资源待检查',detail,'重新检查')
 }).finally(()=>{if(offlineJob===job)offlineJob=null})
}
if(!installation){
 sw?.addEventListener('controllerchange',()=>{
  if(packJob||!sw.controller||offlineJob&&(!offlineJob.worker||offlineJob.worker===sw.controller))return
  offlineJob=null;offline()
 })
 window.addEventListener('online',()=>offline())
}

// The ZIP comment is an authenticated byte-range index from tools/media_pack.py.
// Never extract archive paths or executable files. Read one verified asset at
// a time so Files can hand us a large iCloud download without a large heap.
async function mediaHash(buffer){
 const digest=await crypto.subtle.digest('SHA-256',buffer)
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
}
async function importPack(file){
 if(!file||packJob)return
 packJob=true
 packMessage='正在核对离线资源包…'
 updateOfflineControls()
 let started=false
 const wrong='请选择完整的「林克伴读-离线资源」ZIP 原文件。'
 const damaged='文件不完整，请在 iCloud 云盘重新下载后导入。'
 const read=(start,end)=>bounded(file.slice(start,end).arrayBuffer(),45000)
 try{
  assert(file.size!==59423739,'这是旧版离线资源包，请选择含新版弓箭动画的「林克伴读-离线资源-02.zip」。')
  assert(file.size===mediaPack.bytes,wrong)
  const index=await read(file.size-mediaPack.index,file.size)
  assert(await mediaHash(index)===mediaPack.digest,wrong)
  const entries=JSON.parse(new TextDecoder().decode(index))
  const worker=await connect(false)
  const {version,root,media}=await ask(worker,'pack')
  assert(entries.length===media.length&&entries.every(([name])=>media.includes(name)),wrong)
  const cache=await caches.open(version)
  offlineJob=null;started=true
  const types={mp4:'video/mp4',webp:'image/webp',png:'image/png',wav:'audio/wav',webmanifest:'application/manifest+json'}
  for(const [i,[name,offset,size,hash]] of entries.entries()){
   if(sw.controller&&sw.controller!==worker)throw Error('worker')
   packMessage='正在导入 '+(i+1)+' / '+entries.length
   cacheStatus('正在导入离线资源','请保持应用打开，可以关闭设置。','导入中…',true)
   const data=await read(offset,offset+size)
   assert(await mediaHash(data)===hash,damaged)
   const url=new URL(name,root).href
   const old=await bounded(cache.match(url),8000)
   if(old&&await mediaHash(await old.arrayBuffer())===hash)continue
   await bounded(cache.put(url,new Response(data,{headers:{'Content-Type':types[name.split('.').pop()]}})),15000)
  }
  const check=await ask(worker,'inspect')
  assert(!check.missing.length,'还有资源未保存，请检查设备剩余空间后重试。')
  packMessage='已导入并校验 '+entries.length+' 个资源。'
  cacheStatus('离线可用','作业、图鉴和全部动画已保存在这台设备上。')
  loadChime()
  document.querySelectorAll('img').forEach(img=>{if(!img.naturalWidth)img.src=img.src})
  if(activeDialog!=='settings')notice('离线资源已导入')
 }catch(e){
  const space=e.name==='QuotaExceededError'||e.message==='space'
  packMessage=space?'存储空间不足，请腾出空间后重试。':e.message==='worker'?'应用刚刚更新，请关闭后重新打开再导入。':
   [wrong,damaged].includes(e.message)?e.message:'导入未完成。请确认 ZIP 已下载到本机，重新打开应用再试。'
  if(started)cacheStatus('离线资源待检查','已验证的资源会保留，可以重新导入。')
  if(activeDialog!=='settings')notice(packMessage)
 }finally{
  packJob=false
  updateOfflineControls()
 }
}
document.addEventListener('change',e=>{
 if(e.target.id!=='media-file')return
 const input=e.target.files[0]
 e.target.value=''
 void importPack(input)
})
refresh();offline()
