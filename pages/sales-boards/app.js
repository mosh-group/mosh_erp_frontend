(()=>{

'use strict';
if (!window.MoshBoardAPI) return;
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const main=$('#main'),foot=$('#foot'),dlg=$('#dialog'),sub=$('#sub'),offline=!!window.MOSH_LOCAL
const esc=x=>String(x??'').replace(/[<>&'"]/g,z=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[z]))
const ic=n=>n?`<svg class="ic" aria-hidden="true"><use href="#i${n}"/></svg>`:''
const btn=(a,t,i='',c='',v='',ex='')=>`<button type="button" class="${c}" data-a="${a}" data-v="${esc(v)}" ${ex}>${ic(i)}${t}</button>`
const clearChoices=action=>btn(action,'إلغاء تحديد الكل','','sm flat','',`id="${action}"`)
const iconBtn=(a,t,i,v,ex='')=>btn(a,'',i,'iconbtn',v,`title="${t}" aria-label="${t}" ${ex}`)
const is=b=>b?'checked':'',dis=b=>b?'disabled':''
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const uniq=a=>Array.from(new Set(a)),lbl=(title,inner)=>`<label class="field"><span>${title}</span>${inner}</label>`
const field=(label,k,v='',plus='',type='text')=>lbl(label,`<input id="${k}" type="${type}" value="${esc(v)}" ${plus}>`)
const opt=(k,v,t)=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(t??k)}</option>`
const sel=(key,v,list,extra='')=>`<select id="${key}" ${extra}>${list.map(x=>Array.isArray(x)?opt(x[0],v,x[1]):opt(x,v)).join('')}</select>`
const val=k=>$('#'+k).value.trim(), kdate=a=>new Date(a+'T00:00:00Z').getTime(), shift=(a,n)=>new Date(kdate(a)+n*86400000).toISOString().slice(0,10)
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Damascus',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const undated=t=>t.start===''&&t.end===''
const pendingLabel='مؤقت · المدة عند التأكيد'
const fmt=t=>t.split('-').reverse().join('/'), dates=t=>undated(t)?pendingLabel:`${fmt(t.start)} – ${fmt(t.end)}`
const period=t=>undated(t)?pendingLabel:`<bdi class="date">${dates(t)}</bdi>`
const states={all:['الكل',''],free:['متاح',''],hold:['مبدئي',''],confirmed:['مؤكد',''],out:['صيانة',''],pending:['بانتظار المالك','']}
const flags=(k,label)=>`<span class="status ${k}"><span class="dot"></span>${esc(label||states[k][0])}</span>`
const labels={code:'رقم اللوحة',gov:'المحافظة',area:'المنطقة',address:'اسم اللوحة',label:'الوجه والاتجاه',size:'قياس اللوحة',light:'الإنارة',period:'فترة الحجز',image:'صورة الموقع',video:'رابط الفيديو',note:'ملاحظة للزبون',date:'تاريخ التركيب',photo:'صورة التركيب',ref:'رقم المالك'}
const options=Object.keys(labels).slice(0,11),def=['code','gov','area','address','label','size','period']
const empty=(t,detail,i='Search',action='')=>`<div class="empty">${ic(i)}<h3>${t}</h3><p>${detail}</p>${action}</div>`
let S,db,memory=false,saving=false,page='stock',owner='',byFace,byCo,index,inventory,holds,perCompany={},chosen=new Map(),q='',gov=[],area=[],size='',light='',state='all',painted=[],messages=0,previewing='',tempPhoto='',editing=null,needRefresh=false
const act={},changes={}
function notify(t,bad=false){
  let node=$('#toast');(sub.open?sub:dlg.open?dlg:document.body).append(node)
  node.textContent=t;node.className=bad?'err':'';clearTimeout(messages);messages=setTimeout(()=>{node.textContent=''},bad?6500:3800)
}
function fail(msg){throw Error(msg)}
function guard(c,msg){if(!c)fail(msg)}
function showErr(e){notify(e?.message||'تعذّر إكمال العملية',true);console.error(e)}
function modal(title,content,actions='',wide=false,small=false){
  let d=small?sub:dlg;if(!small&&sub.open)sub.close()
  if(d.contains($('#toast')))document.body.append($('#toast'))
  d.className=wide===true?'wide':wide||''
  d.innerHTML=`<div class="top line"><h2 id="${small?'stitle':'dtitle'}">${esc(title)}</h2>${iconBtn(small?'subclose':'close','إغلاق','X')}</div>`+(wide==='full'?content:`<div class="content">${content}</div>`)+(actions?`<div class="actions">${actions}</div>`:'')
  if(!d.open)d.showModal();d.scrollTop=0
}
for(let d of [dlg,sub]){d.addEventListener('close',()=>{if(d.contains($('#toast')))document.body.append($('#toast'));if(!d.open)d.innerHTML='';if(d===dlg&&!dlg.open&&needRefresh)reload().catch(showErr)})}
act.subclose=()=>sub.close();act.close=()=>{sub.close();dlg.close()}
function ask(title,detail,label,fn){
 modal(title,`<div>${detail}</div>`,btn('subclose','تراجع')+btn('yes',label,'Check','gold'),false,true)
 act.yes=async()=>{sub.close();await fn()}
}
async function request(url,init={}){
 try {return await window.MoshBoardAPI.request(url.slice(4),init)}
 catch(e){if(e.status===409)needRefresh=true;throw e}
}
async function localDB(){
 return new Promise((ok,no)=>{let r=indexedDB.open('mosh.billboards.2027.v1',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('store');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
}
function dbget(){return new Promise((ok,no)=>{let r=db.transaction('store').objectStore('store').get('data');r.onsuccess=()=>ok(r.result||window.MOSH_LOCAL);r.onerror=()=>no(r.error)})}
async function dbput(next){
 return new Promise((ok,no)=>{const t=db.transaction('store','readwrite'),o=t.objectStore('store'),r=o.get('data')
 t.onabort=()=>no(Error('لم تُحفظ التغييرات. حدّث الصفحة وتحقق من مساحة التخزين.'));t.oncomplete=ok
 r.onsuccess=()=>{if((r.result?.revision||0)!==next.revision-1){t.abort();needRefresh=true;return}o.put(next,'data')}})
}
async function commit(change){
 guard(!saving,'انتظر حتى يتم الحفظ');saving=true;document.body.classList.add('busy')
 try{let n=structuredClone(S);change(n)
 if(!offline)n.revision=(await request('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(n)})).revision
 else {n.revision++;if(!memory)await dbput(n)}
 S=n;reindex();render()
 }finally{saving=false;document.body.classList.remove('busy')}
}
function reindex(){
 for(const doc of [...S.offers,...S.bookings])markSale(doc.items,doc.pairMode)
 indexOpenOffers()
 byCo=new Map(S.companies.map(c=>[c.id,c]));byFace=new Map();inventory=[];holds=new Map()
 for(let b of S.boards)for(let f of b.faces){let rec={b,f,c:byCo.get(b.company)};inventory.push(rec);byFace.set(f.id,rec)}
 for(let bk of S.bookings)for(let it of bk.items){
  if(bk.durationMode==='days')dayItems.add(it)
  if(!holds.has(it.face))holds.set(it.face,[])
  holds.get(it.face).push({bk,it})
 }
 index=new Map(Object.entries(S.manual).map(([k,arr])=>[k,new Set(arr)]))
 if(!byCo.has(owner))owner=S.companies[0]?.id||''
 for(let c of S.companies)if(perCompany[c.id]===undefined)perCompany[c.id]=Math.max(0,Math.floor((kdate(today())-kdate(c.start))/86400000/c.days))
 indexQuotes()
 for(let [fid,it] of chosen)if(!byFace.has(it.face)||!offerState(it).available)chosen.delete(fid)
}
function cycle(c,num=perCompany[c.id]){let start=shift(c.start,num*c.days);return {start,end:shift(start,c.days-1)}}
// Two faces can be sold as a unit in one offer and separately in another.
// The policy is stored on the offer or booking, never on an inventory face.
const saleModes=[['default','حسب إعداد كل لوحة'],['together','الوجهان معاً'],['separate','كل وجه لحاله']]
let draftMode='default'
function readMode(value){
 if(value===undefined)return 'default'
 guard(saleModes.some(([m])=>m===value),'راجع طريقة بيع الوجهين.')
 return value
}
const modeData=mode=>mode&&mode!=='default'?{pairMode:readMode(mode)}:{}
const modeName=mode=>saleModes.find(([k])=>k===readMode(mode))[1]
const itemModes=new WeakMap(),dayItems=new WeakSet()
function tagFace(item,mode){
 itemModes.set(item,mode||'default')
 return item
}
function markSale(items,mode){
 for(const t of items)tagFace(t,mode)
 return items
}
const itemMode=t=>itemModes.get(t)||'default'
function linkedFaces(board,mode){
 return board.faces.length===2&&(mode==='together'||(mode!=='separate'&&!!board.paired))
}
const inPair=t=>linkedFaces(byFace.get(t.face).b,itemMode(t))
function unit(r,mode=draftMode){return linkedFaces(r.b,mode)?r.b.faces:[r.f]}
const faceCountOf=items=>new Set(items.map(t=>t.face)).size
const faceTotal=items=>summary(items)
const modeControl=(key,value,locked=false)=>`<label class="pairPolicy"><span>بيع الوجهين</span>${sel(key,value||'default',saleModes,dis(locked))}</label>`
const canPair=items=>items.some(t=>byFace.get(t.face).b.faces.length===2)
function modeNotice(mode){
 return mode==='together'?'اختيار أي وجه بيحدّد الوجهين سوا.':mode==='separate'?'كل وجه متاح فيك تختاره وتحجزه لحاله.':'كل لوحة بتتبع طريقة البيع المحفوظة بتفاصيلها.'
}
function modeLine(o){
 return canPair(o.items)?`<small class="saleHint">بيع الوجهين · ${modeName(o.pairMode)}</small>`:''
}
function modeForm(items,mode,edit=false,locked=false){
 if(!edit&&!canPair(items))return ''
 return `<div class="pairSetup">${modeControl('formMode',mode,locked)}
  <span class="msg" id="saleNotice" aria-live="polite">${locked?'طريقة البيع ثابتة بعد وصول اختيارات الزبون.':modeNotice(mode)}</span></div>`
}
// Build a new draft without modifying existing drafts or issued offers.
function reseat(items,mode){
 const seen=new Set(),ordered=[]
 for(const t of items){
  if(seen.has(slotKey(t)))continue
  const r=byFace.get(t.face)
  for(const f of unit(r,mode)){
   const next=tagFace({...t,face:f.id},mode)
   guard(offerState(next).available,'ما فيك تجمع الوجهين بهالفترة. راجع توفّر '+r.b.code+' أو اختَر كل وجه لحاله.')
   seen.add(slotKey(next))
   ordered.push(next)
  }
 }
 return ordered
}
changes.draftMode=el=>{
 const mode=readMode(el.value),previous=draftMode
 let next
 try{next=reseat([...chosen.values()],mode)}catch(e){el.value=previous;throw e}
 const count=next.length-chosen.size
 chosen=new Map(next.map(t=>[slotKey(t),t]))
 draftMode=mode
 acceptedGaps.clear()
 state='all'
 refreshGrid()
 if(count)notify('تم تحديد الوجهين معاً. '+faceTotal(next)+'.')
}
function newSaleForm(items){
 let mode=draftMode,rows=items
 const menu=canPair(items)&&$('#formMode')
 if(menu){
  menu.onchange=()=>{
   try{
    const value=readMode(menu.value),next=reseat(items,value)
    allowed(next,'offer')
    mode=value;rows=arrangePlan(next).ordered
    $('#saleNotice').textContent=(rows.length>items.length?'انضاف الوجه المقابل للتحديد. ':'')+modeNotice(mode)
    $('#saleTotal').textContent=draftSummary(rows)
    $('#saleExposure').innerHTML=staffExposure(rows,emptyDatesForSelection())
   }catch(e){menu.value=mode;showErr(e)}
  }
 }
 return ()=>({mode,rows})
}
function savedSaleForm(o){
 let mode=readMode(o.pairMode)
 const menu=$('#formMode')
 if(menu&&!o.submitted)menu.onchange=()=>{
  try{
   const value=readMode(menu.value)
   if(value!==readMode(o.pairMode)){
    const test=markSale(o.items.map(t=>({...t})),value)
    guard(test.every(t=>!inPair(t)||offerState(t).available),'لا يمكن جمع الوجهين إذا كان أحدهما غير متاح.')
    checkPairSelection(test,true)
   }
   mode=value
   $('#saleNotice').textContent=modeNotice(value)
  }catch(e){menu.value=mode;showErr(e)}
 }
 return ()=>mode
}
function checkPairSelection(items,issued=false){
 const groups=new Map()
 for(let i=0;i<items.length;i++){
  const t=items[i]
  if(!inPair(t))continue
  const k=tokenFor(t)
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(i)
 }
 for(const indices of groups.values()){
  const [a,b]=indices
  guard(indices.length===2&&items[a].face!==items[b].face&&items[a].end===items[b].end,
   issued?'لازم يكون الوجهان موجودين بنفس الفترة. فيك تضيف الوجه الناقص من العرض.':'حدّد الوجهين معاً.')
  if(issued)guard(b===a+1,'الوجهان مو متتاليين بالعرض. جهّز عرض جديد لجمعهما مع الحفاظ على ترقيم العرض الحالي.')
 }
}
function saleStatus(it){
 const here=status(it)
 if(!inPair(it))return here
 const other=byFace.get(it.face).b.faces.find(f=>f.id!==it.face)
 const there=status({...it,face:other.id})
 const order={free:0,pending:1,out:2,hold:3,confirmed:4}
 return order[there.key]>order[here.key]?{...there,other:true}:here
}
const canReserve=t=>saleStatus(t).key==='free'&&offerState(t).available


function samePeriod(a,b){return undated(a)||undated(b)||a.start<=b.end&&a.end>=b.start}
const maintenanceLabel='صيانة · غير جاهزة للتركيب'
const maintenanceWarning='<small class="maintenance">'+maintenanceLabel+'</small>'
function outOfService(t){
 const {b,f}=byFace.get(t.face)
 return !!(b.out||f.out)
}
// Manual approval is per owner cycle, including partial first and last cycles.
function ownerAvailable(c,faces,it){
 if(c.auto)return true
 if(!it.start||it.start<c.start||!(c.days>0))return false
 const step=c.days*86400000,base=kdate(c.start)
 const first=Math.floor((kdate(it.start)-base)/step),last=Math.floor((kdate(it.end)-base)/step)
 for(let n=first;n<=last;n++){
  const active=index.get(c.id+'@'+shift(c.start,n*c.days))
  if(!faces.every(f=>active?.has(f.id)))return false
 }
 return true
}
function status(it){
 const {b,c,f}=byFace.get(it.face)
 const reservations=holds.get(it.face)
 const booked=reservations?.find(h=>h.it.status==='confirmed'&&samePeriod(h.it,it))||reservations?.find(h=>samePeriod(h.it,it))
 if(booked)return {key:booked.it.status,...booked}
 if(b.out||f.out)return {key:'out'}
 if(!ownerAvailable(c,[f],it))return {key:'pending'}
 return {key:'free'}
}
const clientKey=s=>String(s??'').trim().replace(/\s+/g,' ').toLowerCase().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15))
function offerState(it,client=''){
 const r=byFace.get(it.face),faces=unit(r,itemMode(it))
 // Check the other face only if this customer must take both.
 let ownConfirmed=false
 for(const f of faces){
  const hit=holds.get(f.id)?.find(h=>h.it.status==='confirmed'&&samePeriod(h.it,it))
  if(hit){if(!client||clientKey(client)!==clientKey(hit.bk.client))return {available:false,availabilityNote:'تم تأكيد الحجز لعميل آخر'};ownConfirmed=true}
 }
 if(ownConfirmed)return {available:false,availabilityNote:'تم تأكيد الحجز'}
 const blocked={available:false,availabilityNote:'لم يعد متاحاً'}
 if(r.b.out||faces.some(f=>f.out))return blocked
 if(!ownerAvailable(r.c,faces,it))return blocked
 return {available:true}
}
const tokenFor=it=>(inPair(it)?byFace.get(it.face).b.id:it.face)+'@'+it.start
// Headcounts are by cycle. Confirmed bookings may have merged consecutive
// runs for proof photos, so split them only for counting, never for editing.
function totalsByCycle(items,calendar=[],onlyAvailable=false){
 const periods=new Map()
 function bucket(t){
  const k=t.start+'@'+t.end
  if(!periods.has(k))periods.set(k,new Set())
  return periods.get(k)
 }
 for(const p of calendar)bucket(p)
 for(const t of items){
  if(!t.start||!t.end)continue
  const c=t.status==='confirmed'&&!dayItems.has(t)?byFace.get(t.face)?.c:null
  if(c&&c.days>0&&shift(t.start,c.days)<=t.end){
   for(let s=t.start;s<=t.end;s=shift(s,c.days))bucket({start:s,end:shift(s,c.days-1)}).add(t.face)
  }else{
   const faces=bucket(t)
   if(!onlyAvailable||offerState(t).available)faces.add(t.face)
  }
 }
 return periods.size?[...periods.keys()].sort().map(k=>periods.get(k).size):[faceCountOf(items)]
}
// Confirmed installation records may cover several cycles. Expand them for
// the calendar summary without creating duplicate photo or booking records.
function staffExposure(items,calendar=[],context=''){
 if(!items.length)return ''
 const byDate=new Map()
 function add(p,face){
  const key=p.start+'@'+p.end
  if(!byDate.has(key))byDate.set(key,{start:p.start,end:p.end,faces:new Set()})
  if(face)byDate.get(key).faces.add(face)
 }
 function process(t,include){
  const c=t.status==='confirmed'&&!dayItems.has(t)?byFace.get(t.face)?.c:null
  if(c&&c.days>0&&shift(t.start,c.days)<=t.end){
   for(let s=t.start;s<=t.end;s=shift(s,c.days))add({start:s,end:shift(s,c.days-1)},include&&t.face)
  }else add(t,include&&t.face)
 }
 for(const t of calendar)process(t,false)
 for(const t of items)process(t,true)
 if(byDate.size<2)return ''
 const dates=[...byDate.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
 const faces=new Map()
 dates.forEach((d,i)=>{
  for(const id of d.faces){
   if(!faces.has(id))faces.set(id,{cells:[]})
   faces.get(id).cells[i]=true
  }
 })
 const data=window.moshExposure(dates,dates.map(d=>d.faces.size),[...faces.values()])
 const chips=values=>values.map(s=>'<span>'+esc(s)+'</span>').join('')
 return '<section class="exposureBox"><div class="exposureTitle"><strong>'+data.title+'</strong>'+
   (context?'<small>'+esc(context)+'</small>':'')+'</div><div class="periodStrip">'+chips(data.periods)+'</div><div class="exposureStrip">'+chips(data.lines)+'</div></section>'
}

function countText(counts,title='عدد الأوجه'){
 const total=counts.reduce((a,b)=>a+b,0)
 const heading=title==='عدد الأوجه'?'مجموع الأوجه':title
 return heading+' '+total
}
function salesCount(items,onlyAvailable=false){
 return totalsByCycle(items,[],onlyAvailable).reduce((a,b)=>a+b,0)
}
function summary(items,periods=[],onlyAvailable=false,title='عدد الأوجه'){
 return countText(totalsByCycle(items,periods,onlyAvailable),title)
}
function bookingSummary(items){
 const counts=totalsByCycle(items),physical=faceCountOf(items)
 const total=counts.reduce((n,c)=>n+c,0)
 return countText(counts)+(total>physical?' · الأوجه المختلفة '+physical:'')
}
function selectedSummary(o){
 return summary(o.selected.map(i=>o.items[i]),[...o.items,...(o.emptyPeriods||[])],!o.closed,'الأوجه المختارة')
}
function offerSummary(o){return summary(o.items,o.emptyPeriods||[],!o.closed)}
function draftSummary(items){return summary(items,emptyDatesForSelection())}
function cycleDetails(col){
 return [[col.continued,'مستمر'],[col.fresh,'جديد'],[col.returned,'عائد']].filter(([n])=>n>0)
  .map(([n,label])=>numeric(n)+' '+label).join(' · ')
}
function movementGrid(periods){
 const ids=new Map()
 for(const {faces} of periods)for(const fid of faces)if(!ids.has(fid))ids.set(fid,ids.size)
 const rows=Array.from(ids.keys(),fid=>({cells:periods.map(d=>d.faces.has(fid)?true:null)}))
 const result=window.moshContinuity(periods.map(d=>d.p),rows)
 periods.forEach((d,i)=>{
  d.changes=result.columns[i]
  d.marks=new Map([...d.faces].map(fid=>[fid,result.marks[ids.get(fid)][i]]))
 })
}
function markBadge(mark){
 return mark?`<span class="cycleMark cm-${mark.kind}">${mark.label}</span>`:''
}
let onlyPlanned=false
act.onlyPlanned=()=>{onlyPlanned=!onlyPlanned;table()}
act.carryPrevious=v=>{
 const c=byCo.get(owner),periods=coverage(c).periods,idx=periods.findIndex(d=>d.num===Number(v))
 if(idx<1||periods[idx].count)return
 const current=periods[idx]
 let added=0
 for(const face of periods[idx-1].faces){
  const record=byFace.get(face),x=slot(record,current.num)
  if(!x.pick||x.s.key!=='free'||chosen.has(slotKey(x.t)))continue
  const old=chosen.size
  changePick(record,true,[x]);added+=chosen.size-old
 }
 refreshGrid()
 notify(added?'تم نسخ المتاح من الدورة السابقة. عدد الأوجه '+numeric(added):'ما في أوجه متاحة للنسخ. اختَر بدائل لهالدورة.')
}


function display(i,kind='staff'){
 const {b,c,f}=byFace.get(i.face)
 return {code:b.code,ref:b.ref||'—',gov:b.gov,area:b.area,address:f.address||b.address,size:b.size,light:b.light,label:f.label,period:dates(i),image:f.image,video:f.video,note:b.publicNote||'',photo:i.photo,date:i.date?fmt(i.date):'',paired:inPair(i)}
}
function project(items,fields,offerClient,includeEmpty=false){
 let groups=new Map(),faceRows=new Map()
 const plan=offerClient!==undefined&&fields.includes('period')&&(differentPeriods(items)||includeEmpty)
 return items.map((t,idx)=>{let row=display(t),k=tokenFor(t);if(!groups.has(k))groups.set(k,idx)
 if(!faceRows.has(t.face))faceRows.set(t.face,faceRows.size)
 return {idx,...(plan?{planRow:faceRows.get(t.face)}:{}),group:groups.get(k),paired:row.paired,...(offerClient===undefined?{available:status(t).key==='free'}:offerState(t,offerClient)),...Object.fromEntries(fields.map(f=>[f,row[f]||'']))}})
}
// Dates are tracked per owner. Every choice keeps the exact cycle, even if the
// staff timeline combines consecutive matching dates into a single label.
const multiByOwner=new Map()
const selectedCycles=c=>multiByOwner.get(c.id)||[perCompany[c.id]]
const slotKey=t=>t.face+'@'+t.start
const recurring=items=>new Set(items.map(t=>t.face)).size<items.length
function setCycles(nums){
 onlyPlanned=false
 const c=byCo.get(owner),list=uniq(nums).filter(n=>Number.isInteger(n)&&n>=0).sort((a,b)=>a-b)
 guard(list.length,'اختر دورة واحدة على الأقل.')
 if(list.join(',')!==selectedCycles(c).join(',')){
  for(const d of selectedCycles(c))acceptedGaps.delete(c.id+'@'+cycle(c,d).start)
 }
 const datesInRange=new Set(list.map(n=>cycle(c,n).start))
 for(const [key,t] of chosen)if(byFace.get(t.face).c.id===owner&&!datesInRange.has(t.start))chosen.delete(key)
 if(list.length>1){planMode=true;state='all'}
 perCompany[owner]=list[0]
 if(list.length===1)multiByOwner.delete(owner);else multiByOwner.set(owner,list)
 stock()
}
function periodChoices(c){
 const n=selectedCycles(c).at(-1)
 return Array.from({length:Math.max(n+25,Math.ceil(730/c.days))},(_,i)=>[i,dates(cycle(c,i))])
}
function periodControls(c){
 const list=selectedCycles(c),n=list[0],single=list.length===1,consecutive=list.at(-1)-n+1===list.length
 const title=single?'الفترة '+(n+1):'المحددة '+list.length
 const summary=consecutive?period({start:cycle(c,n).start,end:cycle(c,list.at(-1)).end}):
  list.length<=5?'الفترات '+list.map(i=>i+1).join('، '):'فترات غير متتالية'
 const picker=btn('range',summary+ic('ChevronDown'),'','periodSelect','','aria-haspopup="dialog" title="تحديد فترات الحجز"')
 return `<div class="field"><div class="line cycleHead"><span>فترات الحجز</span><small>${title} · ${c.days} يوم</small></div>
  <div class="period">${single?iconBtn('prev','الدورة السابقة','ChevronRight','',dis(!n))+picker+iconBtn('next','الدورة التالية','ChevronLeft'):picker}</div></div>`
}
act.range=()=>{
 const c=byCo.get(owner),current=selectedCycles(c),picked=new Set(current)
 const indexed=new Map(current.map(n=>[cycle(c,n).start,n]))
 const units=new Map(planSelections(c).map(t=>[slotKey(t),indexed.get(t.start)]))
 const rows=periodChoices(c).map(([i,date])=>`<label class="entry choice"><input type="checkbox" value="${i}" ${is(picked.has(i))}><span>الفترة ${i+1}</span><bdi class="date">${date}</bdi></label>`).join('')
 modal('تحديد الفترات',`<div class="line wrapit"><strong>${esc(c.name)}</strong><span class="accent" id="rangeCount" aria-live="polite"></span>${clearChoices('rangeClear')}</div>
  <div class="sheet" id="cycleList">${rows}</div>
  <div class="warn" id="rangeImpact" role="status" hidden></div>`,
  btn('close','تراجع')+btn('rangeApply','عرض التوفّر','Check','gold','','id="rangeApply"'))
 const refresh=()=>{
  $('#rangeCount').textContent=picked.size?'عدد الفترات المحددة '+picked.size:'اختر فترة واحدة على الأقل'
  $('#rangeClear').disabled=$('#rangeApply').disabled=!picked.size
  let removed=0
  for(const n of units.values())if(!picked.has(n))removed++
  const impact=$('#rangeImpact')
  impact.hidden=!removed
  impact.textContent=removed?'عدد اختيارات الأوجه التي ستُحذف من الفترات الملغاة '+removed:''
 }
 const checklist=$('#cycleList')
 checklist.onchange=({target})=>{
  if(target.checked)picked.add(+target.value)
  else picked.delete(+target.value)
  refresh()
 }
 act.rangeClear=()=>{
  picked.clear()
  for(const box of $$('#cycleList input'))box.checked=false
  refresh()
 }
 act.rangeApply=()=>{guard(picked.size,'اختر فترة واحدة على الأقل.');act.close();setCycles([...picked])}
 refresh()
 checklist.querySelector?.('input:checked')?.scrollIntoView?.({block:'nearest'})
}

function slot(r,num){
 const t=tagFace({face:r.f.id,...cycle(r.c,num)},draftMode)
 return {num,t,s:saleStatus(t),pick:offerState(t).available}
}
function slotsFor(r){
 return selectedCycles(r.c).map(n=>slot(r,n))
}
function changePick(r,checked,which){
 for(const x of which||r.slots||slotsFor(r)){
  if(!x.pick)continue
  acceptedGaps.delete(r.c.id+'@'+x.t.start)
  for(const f of unit(r)){
   const t=tagFace({...x.t,face:f.id},draftMode),key=slotKey(t)
   if(checked)chosen.set(key,t);else chosen.delete(key)
  }
 }
}
function allPicked(slots){return slots.every(x=>!x.pick||chosen.has(slotKey(x.t)))}
function countPicked(slots){return slots.reduce((n,x)=>n+Number(x.pick&&chosen.has(slotKey(x.t))),0)}
function toggleRow(fid,checked){
 const r=painted.find(x=>x.f.id===fid)
 if(!r)return
 changePick(r,checked??!allPicked(r.slots))
 refreshGrid()
}
function runsFor(r){
 const runs=[]
 for(const x of r.slots){
  const last=runs.at(-1),s=x.s
  const clients=offerFaceIndex.has(r.f.id)?JSON.stringify(Array.from(offeredClients(r.f.id,x.t),([key,info])=>[key,info.rank])):''
  if(last&&last.to+1===x.num&&last.s.key===s.key&&last.s.bk?.id===s.bk?.id&&last.s.other===s.other&&last.pick===x.pick&&last.clients===clients){
   last.to=x.num;last.end=x.t.end;last.slots.push(x)
  }else runs.push({from:x.num,to:x.num,start:x.t.start,end:x.t.end,s,clients,pick:x.pick,slots:[x]})
 }
 return runs
}
const ownerName=s=>s.bk?`<button type="button" class="plain bookedBy" data-a="booking" data-v="${esc(s.bk.id)}" title="فتح تفاصيل الحجز"><bdi>${esc(s.bk.client)}</bdi></button>`:''
function stockBooking(r,s,from,to=from){
 if(!s.bk)return ''
 const warning=outOfService(s.it)||outOfService({face:r.f.id})?maintenanceWarning:''
 if(s.bk.durationMode==='pending')return warning+ownerName(s)+'<small class="heldDates">'+pendingLabel+'</small>'
 if(s.bk.durationMode!=='days')return warning+ownerName(s)
 const slot={start:cycle(r.c,from).start,end:cycle(r.c,to).end},seen=new Set()
 const entries=[s,...unit(r).flatMap(f=>holds.get(f.id)||[])]
 const details=entries.map(({bk,it})=>{
  if(seen.has(bk.id)||!samePeriod(it,slot))return ''
  seen.add(bk.id)
  return ownerName({bk})+'<small class="heldDates">'+states[it.status][0]+' · '+period(it)+'</small>'
 }).join('')
 return warning+details+(warning?'':btn('otherDays','أيام أخرى','','plain sm',r.f.id))
}
function stateActions(r,x){
 const {b,c,f}=r,{s,from}=x
 const restoreFace=f.out?f:s.other?b.faces.find(t=>t.id!==f.id):null
 const restore=b.out?btn('restore','إعادة للخدمة','','plain',b.id):restoreFace?.out?btn('restoreFace','إعادة الوجه للخدمة','','plain',restoreFace.id):''
 return flags(s.key,s.other?(s.key==='confirmed'?'الوجه الآخر محجوز':s.key==='hold'?'الوجه الآخر مبدئي':'الوجه الآخر غير متاح'):s.key==='out'?'صيانة · خارج الخدمة':s.key==='confirmed'?'محجوز مؤكد':'')+
  stockBooking(r,s,from,x.to)+
  (s.key==='hold'?btn('release','إلغاء المبدئي','','plain',s.it?.face||f.id,`data-cycle="${from}"`):'')+restore+
  faceOfferBadge(f.id,c,from)
}
function timeline(r){
 const multi=selectedCycles(r.c).length>1
 if(!multi)return stateActions(r,{s:r.s,from:perCompany[r.c.id]})
 r.runs=runsFor(r)
 return `<div class="timeline">${r.runs.map((x,i)=>{
  const n=countPicked(x.slots)
  return `<div class="timeSlot st-${x.s.key}"><div class="timeMain">
   ${x.pick?`<input type="checkbox" data-timepick="${esc(r.f.id)}" data-run="${i}" aria-label="تحديد فترة ${dates(x)}" ${is(n===x.slots.length)} ${n&&n!==x.slots.length?'data-mixed="1"':''}>`:''}
   ${period(x)}</div><div class="timeActions">${stateActions(r,x)}</div></div>`
 }).join('')}</div>`
}
function pickRun(el){
 const r=painted.find(x=>x.f.id===el.dataset.timepick),run=r?.runs?.[+el.dataset.run]
 if(run?.pick)changePick(r,el.checked,run.slots)
 table()
}
let planMode=true
act.plan=()=>{planMode=!planMode;table()}
const differentPeriods=items=>items.length>1&&items.some(t=>t.start!==items[0].start||t.end!==items[0].end)
function refreshGrid(){table()}
function planSelections(c){
 const periods=new Set(selectedCycles(c).map(n=>cycle(c,n).start))
 return [...chosen.values()].filter(t=>byFace.get(t.face).c.id===c.id&&periods.has(t.start))
}
// Compare distinct faces within each owner's calendar. These decisions are
// temporary and never create a reservation or expose the reason for a gap.
const acceptedGaps=new Map()
const numeric=v=>String(v).replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15))
function periodName(i){
 const names=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة','الثامنة','التاسعة','العاشرة']
 return 'الفترة '+(names[i]||numeric(i+1))
}
function missingText(n){
 return n===1?'وجه واحد':n===2?'وجهان':numeric(n)+(n>=3&&n<=10?' أوجه':' وجه')
}
function coverage(c){
 const periods=selectedCycles(c).map((num,i)=>{
  const p=cycle(c,num)
  return {c,num,index:i,p,key:c.id+'@'+p.start,faces:new Set(),count:0,missing:0}
 })
 const byDate=new Map(periods.map(d=>[d.p.start,d])),used=new Map()
 for(const t of chosen.values()){
  const r=byFace.get(t.face),d=byDate.get(t.start)
  if(!r||r.c.id!==c.id||!d)continue
  d.faces.add(r.f.id)
  if(!used.has(r.f.id))used.set(r.f.id,r)
 }
 const max=Math.max(0,...periods.map(d=>d.faces.size))
 const gaps=[]
 for(const d of periods){
  d.count=d.faces.size
  d.max=max
  d.missing=max-d.count
  if(!d.missing){acceptedGaps.delete(d.key);continue}
  d.stamp=JSON.stringify([max,[...d.faces].sort()])
  d.accepted=acceptedGaps.get(d.key)===d.stamp
  // A blocked board is more useful as a reference for a replacement than
  // a freely selectable one. Never infer that all missing slots were booked.
  if(!d.accepted){
   for(const r of used.values()){
    if(d.faces.has(r.f.id))continue
    const x=slot(r,d.num)
    if(x.pick)continue
    d.anchor=r;d.blocked=x.s.key
    if(x.s.key==='confirmed')break
   }
  }
  gaps.push(d)
 }
 movementGrid(periods)
 const open=gaps.filter(d=>!d.accepted)
 const first=open.find(d=>d.blocked==='confirmed')||open.find(d=>d.anchor)||open[0]
 return {c,max,periods,gaps,open,first}
}
function pendingPeriods(){
 return S.companies.filter(c=>selectedCycles(c).length>1).flatMap(c=>coverage(c).open)
}
function emptyDatesForSelection(){
 const list=[]
 for(const c of S.companies){
  if(selectedCycles(c).length<2)continue
  for(const d of coverage(c).gaps)if(!d.count)list.push({company:c.id,...d.p})
 }
 return list
}
function publicEmpty(o,fields=o?.fields){
 if(!o?.emptyPeriods?.length||!fields?.includes('period'))return []
 const used=new Set(o.items.map(dates))
 return uniq(o.emptyPeriods.map(dates)).filter(t=>!used.has(t))
}
function hasPlan(o){return differentPeriods(o.items)||!!o.emptyPeriods?.length}
function checkedEmptyDates(input,items){
 if(input===undefined)return []
 const err='فترات العرض الفارغة لا تطابق دورات المالك.'
 guard(Array.isArray(input),err)
 const assigned=new Set(items.map(t=>byFace.get(t.face).c.id))
 const taken=new Set(items.map(t=>byFace.get(t.face).c.id+'@'+t.start))
 return input.map(p=>{
  guard(p&&assigned.has(p.company)&&[p.start,p.end].every(x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)),err)
  const {company,start,end}=p,c=byCo.get(company),n=(kdate(start)-kdate(c.start))/(86400000*c.days)
  const key=company+'@'+start
  guard(Number.isInteger(n)&&n>=0&&cycle(c,n).start===start&&cycle(c,n).end===end&&!taken.has(key),err)
  taken.add(key)
  return {company,start,end}
 })
}
function gapDetail(d){
 const absent=periodName(d.index)
 const amount=d.count?`المحدّد ${numeric(d.count)} من ${numeric(d.max)}. النقص ${missingText(d.missing)}.`:
  d.max===1?'ما حدّدت أي وجه لهالفترة.':`ما حدّدت أي وجه لهالفترة. النقص ${missingText(d.missing)}.`
 if(!d.anchor)return amount
 const {b,f}=d.anchor
 const name=esc(locationText(b.area,f.address||b.address))
 const why=d.blocked==='confirmed'?'محجوزة':d.blocked==='out'?'خارج الخدمة':'غير متاحة'
 return `<bdi>${esc(b.code)}</bdi> · ${name} ${why} في ${absent}. ${amount}`
}
function gapActions(d,skip){
 const add=btn('gapChoose','اختيار بديل','Plus','sm soft',d.key)
 return `<div class="gapActions">${add}${skip?btn('gapKeep','المتابعة بدون بديل','','plain sm',d.key):''}</div>`
}
function gapBanner(plan){
 const d=plan.first
 if(!d)return ''
 return `<div class="gapBanner">
  <div class="grow" role="status" aria-live="polite"><strong>${periodName(d.index)} · ${period(d.p)}</strong>
  <span>${gapDetail(d)}</span></div>
  ${gapActions(d,true)}
  ${plan.open.length>1?btn('gapReview','كل الفترات الناقصة ('+numeric(plan.open.length)+')','','plain sm'):''}
 </div>`
}
function showGapReview(next=''){
 const gaps=pendingPeriods()
 if(!gaps.length){if(next)act[next]();return}
 const companies=new Set(gaps.map(d=>d.c.id))
 modal('مراجعة الفترات',`<div class="msg">النقص محسوب مقارنة بأكبر عدد أوجه محدّد في فترة واحدة لنفس الشركة. فيك تكمّل بالأعداد الحالية.</div>
  <div class="sheet gapSheet">${gaps.map(d=>`<div class="entry line wrapit"><div class="grow"><strong>${companies.size>1||d.c.id!==owner?esc(d.c.name)+' · ':''}${periodName(d.index)} · ${period(d.p)}</strong><small>${gapDetail(d)}</small></div>${gapActions(d,false)}</div>`).join('')}</div>`,
  btn('close','رجوع')+btn('gapContinue','المتابعة بدون بديل','Check','gold'),true)
 act.gapContinue=()=>{
  for(const d of gaps)acceptedGaps.set(d.key,d.stamp)
  act.close();refreshGrid()
  if(next)act[next]()
 }
}
act.gapReview=()=>showGapReview()
act.gapKeep=key=>{
 const d=pendingPeriods().find(x=>x.key===key)
 if(!d)return
 acceptedGaps.set(key,d.stamp)
 refreshGrid();notify('بقيت اختيارات '+periodName(d.index)+' كما هي. فيك تعدّلها بأي وقت.')
}
act.gapChoose=key=>{
 const d=pendingPeriods().find(x=>x.key===key)
 guard(d,'تغيّرت الاختيارات، راجع المخطط.')
 if(d.c.id!==owner){owner=d.c.id;reset()}
 act.periodSuggest(String(d.num),{dataset:{anchor:d.anchor?.f.id,gap:key}})
}
function planSummary(c,plan){
 if(!plan.max)return 'اختَر الوجه في الفترة المطلوبة، أو اضغط «كل الفترات».'
 if(plan.open.length)return 'كل وجه بينحسب لحاله، حتى لو الزبون بياخد الوجهين معاً.'
 if(plan.gaps.length)return 'رح تكمّل بالأعداد الحالية. فيك تختار وجه إضافي بأي وقت.'
 return 'اضغط على عدد الأوجه لتشوف مين استمرّ ومين تغيّر.'
}

function reviewPeriod(num){
 const c=byCo.get(owner),p=cycle(c,num),items=planSelections(c).filter(t=>t.start===p.start)
 const units=new Map(items.map(t=>[tokenFor(t),t]))
 const d=coverage(c).periods.find(x=>x.num===num)
 const order=t=>d.marks.get(t.face)?.run||0
 const changes=cycleDetails(d.changes)
 modal('اختيارات '+periodName(selectedCycles(c).indexOf(num)),`<div>${period(p)}</div><div class="cycleRecap"><b>عدد الأوجه ${numeric(d.count)}</b><span class="cycleChanges">${changes}</span></div>
 <div class="sheet">${[...units.values()].sort((a,b)=>order(b)-order(a)).map(t=>{
  const {b,f}=byFace.get(t.face)
  return `<div class="entry line"><div class="grow"><bdi class="accent">${esc(b.code)}</bdi> · ${esc(locationText(b.area,f.address||b.address))}<small>${esc(linkedFaces(b,draftMode)?'الوجهان معاً':f.label)} · ${flags(saleStatus(t).key)}${markBadge(d.marks.get(t.face))}</small></div>${btn('omitPeriod','إزالة','','sm flat neg',t.face)}</div>`
 }).join('')}</div>`,btn('periodSuggest','إضافة وجه','Plus','',num)+btn('close','تم','','gold'))
 act.omitPeriod=fid=>{
  const r=byFace.get(fid)
  changePick(r,false,[slot(r,num)])
  refreshGrid()
  if(planSelections(c).some(t=>t.start===p.start))reviewPeriod(num);else act.close()
 }
}
act.periodReview=v=>reviewPeriod(+v)
act.periodSuggest=(v,button)=>{
 const n=+v,c=byCo.get(owner),p=cycle(c,n),anchor=byFace.get(button?.dataset.anchor)
 guard(selectedCycles(c).includes(n),'حدّد الدورة أولاً.')
 const gapKey=button?.dataset.gap,deficit=gapKey&&coverage(c).open.find(d=>d.key===gapKey)
 const label=periodName(selectedCycles(c).indexOf(n))
 const picked=planSelections(c),used=new Set(picked.map(t=>t.face))
 const targets=anchor?[anchor]:picked.map(t=>byFace.get(t.face))
 // Stay with this owner. An explicit replacement also stays in the original governorate.
 const areas=new Set(targets.map(r=>r.b.gov+'|'+r.b.area)),sizes=new Set(targets.map(r=>r.b.size)),regions=new Set(targets.map(r=>r.b.gov))
 const rank=r=>{
  const b=r.b
  const samePlace=!!b.area&&areas.has(b.gov+'|'+b.area),sameSize=!!b.size&&sizes.has(b.size)
  return (used.has(r.f.id)?32:0)+(regions.has(b.gov)?16:0)+(samePlace?8:0)+(sameSize?4:0)+(anchor&&linkedFaces(b,draftMode)===linkedFaces(anchor.b,draftMode)?2:0)
 }
 const available=inventory.filter(r=>{
  const {f,b}=r
  if(r.c.id!==c.id||linkedFaces(b,draftMode)&&b.faces[0]!==f||f.id===anchor?.f.id||deficit?.faces.has(f.id))return false
  if(anchor?b.gov!==anchor.b.gov:gov.length&&!gov.includes(b.gov))return false
  if(!anchor&&((area.length&&!area.includes(b.area))||(size&&size!==b.size)||(light&&light!==b.light)))return false
  const item=tagFace({face:f.id,...p},draftMode)
  return !chosen.has(slotKey(item))&&canReserve(item)
 }).map(r=>({r,rank:rank(r)})).sort((a,b)=>b.rank-a.rank)
 const context=anchor?`بديل عن <bdi>${esc(anchor.b.code)}</bdi> في ${esc(anchor.b.gov)} · الأولوية لنفس المنطقة والقياس`:'اللوحات المتاحة فقط، والأولوية للوحات اللي اخترتها بدورات ثانية.'
 modal('اختيار وجه · '+label,`<div>${period(p)} ${deficit?' · ناقص '+missingText(deficit.missing):''}</div><div class="msg">${context}</div>
 <label class="search">${ic('Search')}<input id="altFilter" placeholder="بحث بالرقم أو الموقع"></label>
 <div class="sheet" id="alternatives"></div>`,btn('close','رجوع')+(deficit?btn('gapSkipPicker','المتابعة بدون بديل','','soft'):''))
 act.gapSkipPicker=()=>{act.close();if(deficit)act.gapKeep(gapKey)}
 const view=()=>{
  const found=available.filter(({r})=>matchesBoard(r.b,val('altFilter')))
  $('#alternatives').innerHTML=found.map(({r:{b,f}})=>{
   const reason=used.has(f.id)?'محددة بدورة ثانية':anchor&&b.area&&b.area===anchor.b.area&&b.size===anchor.b.size?'نفس المنطقة والقياس':''
   return `<div class="entry line"><div class="grow"><bdi class="accent">${esc(b.code)}</bdi> · ${esc(locationText(b.area,f.address||b.address))}<small>${esc(b.gov)} · <bdi dir="ltr">${esc(b.size)}</bdi> م · ${esc(linkedFaces(b,draftMode)?'الوجهان معاً':f.label)}</small>${reason?`<small class="free">${reason}</small>`:''}</div>${btn('takeAlternative','اختيار','Plus','sm soft',f.id)}</div>`
  }).join('')||empty('ما في بديل متاح','غيّر البحث أو اختَر لوحة من المخطط.')
 }
 $('#altFilter').oninput=view
 act.takeAlternative=fid=>{
  const r=byFace.get(fid),x=slot(r,n)
  guard(x.s.key==='free'&&x.pick&&available.some(a=>a.r.f.id===fid),'تغيّر التوفّر. راجع الفترة.')
  changePick(r,true,[x])
  refreshGrid()
  if(deficit&&coverage(c).open.some(d=>d.key===gapKey))act.gapChoose(gapKey)
  else act.close()
  notify('تم تحديد '+r.b.code+' في '+label+' فقط.')
 }
 view()
}
function planHeading(c,plan){
 if(selectedCycles(c).length<2)return ''
 return `<div class="planTop line wrapit">
  <div class="seg">${btn('plan','فترات التوفّر','',planMode?'':'on','',''+dis(!planMode))}${btn('plan','مخطط النشر','',planMode?'on':'','',''+dis(planMode))}</div>
  ${planMode&&plan.max?btn('onlyPlanned',onlyPlanned?'إظهار الكل':'المحدّد فقط','','sm onlyPlanned','',`aria-pressed="${onlyPlanned}"`):''}
  <span>${planMode?planSummary(c,plan):'الفترات المتتالية بنفس الحالة مجمّعة. لتختار كل دورة لحالها افتح مخطط النشر.'}</span>
 </div>`+gapBanner(plan)
}
function planner(c,plan){
 const layout=arrangePlan([...chosen.values()])

 const nums=selectedCycles(c)
 const columns=plan.periods.map(d=>{
  const {num:n,p,count}=d
  const prev=plan.periods[d.index-1]
  const carry=prev?.count&&!count?btn('carryPrevious','نسخ المتاح من السابقة','Copy','plain sm carryPrevious',n):''
  const movement=cycleDetails(d.changes)
  const total=count?btn('periodReview','عدد الأوجه <b>'+numeric(count)+'</b>','','planCount counted',n):
    d.missing?'<span class="planCount">المحدّد <b>0</b></span>':btn('periodSuggest','اختيار وجه','','planCount',n)
  const gap=!d.missing?'':d.accepted?btn('periodSuggest','بدون بديل · تعديل','','gapLink kept plain',n):
    btn('gapChoose','ناقص '+missingText(d.missing),'','gapLink plain',d.key,'title="اختيار بديل"')
  return `<th scope="col" class="${d.missing&&!d.accepted?'planLacking':''}">
   <span class="planTitle">${periodName(d.index)}</span>
   <div class="planDate"><bdi>${fmt(p.start)}</bdi><span>حتى</span><bdi>${fmt(p.end)}</bdi></div>
   <div class="planCounter">${total}${gap}</div><span class="cycleChanges">${movement}</span>${carry}</th>`
 }).join('')

 const head=`<th scope="col"><input type="checkbox" id="all" aria-label="تحديد كل ما يمكن عرضه"> الموقع والوجه</th>${columns}`
 const renderRow=r=>{
  const {b,c,f,slots}=r
  const all=slots.filter(x=>x.pick),checked=countPicked(all)
  const cells=nums.map((num,i)=>{
   const x=r.allSlots[i]
   const active=x.pick&&(state==='all'||x.s.key===state),on=chosen.has(slotKey(x.t))
   const mark=on?plan.periods[i].marks.get(f.id):null
   return `<td class="cell-${x.s.key}${on?' planOn':''}${active?' cellLive':''}"><label class="planItem"><input type="checkbox" data-slot="${esc(f.id)}" data-num="${num}" ${dis(!active)} ${is(on)} aria-label="${esc(b.code+' · '+f.label+' · '+dates(x.t))}">${markBadge(mark)}${mark&&x.s.key==='free'?'':flags(x.s.key,x.s.other?(x.s.key==='confirmed'?'الوجه الآخر محجوز':x.s.key==='hold'?'الوجه الآخر مبدئي':'الوجه الآخر غير متاح'):x.s.key==='confirmed'?'محجوز':null)}</label>${stockBooking(r,x.s,num)}${x.s.key==='confirmed'?btn('periodSuggest','بديل','','plain alternative',num,`data-anchor="${esc(f.id)}"`):''}${faceOfferBadge(f.id,c,num)}</td>`
  }).join('')
  return `<tr><th scope="row"><bdi class="accent">${esc(b.code)}</bdi> · ${esc(locationText(b.area,f.address||b.address))}${completionNote(f.id,layout)}<small>${esc(f.label)}${linkedFaces(b,draftMode)?' · الوجهان معاً':''}</small><label class="allCycles"><input type="checkbox" data-pick="${esc(f.id)}" ${dis(!all.length)} ${is(all.length&&checked===all.length)} ${checked&&checked!==all.length?'data-mixed="1"':''}>كل الفترات</label></th>${cells}</tr>`
 }
 const after=plan.max?staffExposure([...chosen.values()].filter(t=>byFace.get(t.face).c.id===c.id),plan.periods.map(d=>d.p)):''
 return {head,renderRow,after}

}
function pickSlot(el){
 const r=painted.find(row=>row.f.id===el.dataset.slot),x=r?.slots.find(i=>i.num===+el.dataset.num)
 if(!x?.pick)return
 changePick(r,el.checked,[x]);refreshGrid()
}
// Assign stable serials only on a new offer. Never reorder the stored items of
// an issued link: indices are the customer's saved selections.
function arrangePlan(items){
 const datesByKey=new Map(),byId=new Map()
 for(const t of items){
  const key=t.start+'@'+t.end
  if(!datesByKey.has(key))datesByKey.set(key,{start:t.start,end:t.end})
  if(!byId.has(t.face))byId.set(t.face,{id:t.face,items:[],pair:null,cells:[]})
  const row=byId.get(t.face)
  row.items.push(t)
  if(inPair(t))row.pair=byFace.get(t.face).b.id
 }
 const periods=[...datesByKey.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
 const pos=new Map(periods.map((p,i)=>[p.start+'@'+p.end,i]))
 const rows=[...byId.values()]
 for(const row of rows)for(const t of row.items)row.cells[pos.get(t.start+'@'+t.end)]=true
 const {order,previous}=window.moshLayout(periods,rows)
 const ordered=[],rank=new Map(),continuation=new Map()
 for(const i of order){
  rank.set(rows[i].id,rank.size)
  if(previous[i]!==null)continuation.set(rows[i].id,rows[previous[i]].id)
 }
 for(let n=0;n<order.length;n++){
  const r=rows[order[n]],block=[...r.items]
  if(r.pair!=null)while(n+1<order.length&&rows[order[n+1]].pair===r.pair)block.push(...rows[order[++n]].items)
  block.sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
  for(const t of block)ordered.push(t)
 }
 return {ordered,rank,continuation}
}
function completionNote(face,layout){
 const prior=layout.continuation.get(face)
 return prior?'<small class="completionTag">تكملة لـ <bdi dir="ltr">'+esc(byFace.get(prior).b.code)+'</bdi></small>':''
}

function planFor(items,rows,blank=[]){
 if((!differentPeriods(items)&&!blank.length)||!rows.length||!rows[0].period)return
 const periods=uniq([...rows.map(r=>r.period),...blank]).sort((a,b)=>{
  const sortKey=p=>p.slice(0,10).split('/').reverse().join('')
  return sortKey(a).localeCompare(sortKey(b))||a.localeCompare(b)
 })
 if(periods.length<2)return
 const grouped=new Map(),which=new Map(periods.map((p,i)=>[p,i]))
 for(const r of rows){
  const fid=items[r.idx].face
  if(!grouped.has(fid)){
   const label=[locationText(r.area,r.address),r.label].filter(Boolean).join(' · ')||('خيار '+(grouped.size+1))
   grouped.set(fid,{label,...(r.code?{code:r.code}:{}),paired:r.paired,cells:periods.map(()=>null)})
  }
  const cell={serial:r.idx+1}
  if(r.availabilityNote)cell.availabilityNote=r.availabilityNote
  grouped.get(fid).cells[which.get(r.period)]=cell
 }
 return {periods,rows:[...grouped.values()],...(blank.length?{emptyPeriods:blank}:{})}
}
// One installation covers a continuous run. A later return after a gap needs its own proof.
function installationRuns(items){
 const faces=new Map()
 for(const it of items){
  if(!faces.has(it.face))faces.set(it.face,[])
  faces.get(it.face).push(it)
 }
 const out=[]
 for(const entries of faces.values()){
  let last
  for(const it of entries.sort((a,b)=>a.start.localeCompare(b.start))){
   if(last&&shift(last.end,1)===it.start&&!it.photo&&!last.photo)last.end=it.end
   else{last={...it};out.push(last)}
  }
 }
 const boards=new Map()
 for(const t of out){
  const id=byFace.get(t.face).b.id
  if(!boards.has(id))boards.set(id,boards.size)
 }
 return out.sort((a,b)=>boards.get(byFace.get(a.face).b.id)-boards.get(byFace.get(b.face).b.id)||a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
}
let stockZoom=null
function zoomLabel(){
 const arrows=stockZoom
  ?'M9 3v6H3M9 9 3 3M15 3v6h6M15 9l6-6M3 15h6v6M9 15l-6 6M21 15h-6v6M15 15l6 6'
  :'M3 9V3h6M3 3l6 6M15 3h6v6M21 3l-6 6M3 15v6h6M3 21l6-6M21 15v6h-6M21 21l-6-6'
 return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${arrows}"/></svg>`+(stockZoom?'تصغير الجدول':'تكبير الجدول')
}
function setStockZoom(expand){
 if(!!stockZoom===expand||!window.MoshBoardAPI.expandTable(expand))return
 const box=stockView?.box,previous=stockZoom
 stockZoom=expand?{y:window.scrollY,box,top:box?.scrollTop,left:box?.scrollLeft}:null
 document.body.classList.toggle('stockZoomed',expand)
 const button=$('#stockZoom')
 button.setAttribute('aria-pressed',String(expand))
 button.innerHTML=zoomLabel()
 window.scrollTo(0,expand?0:previous.y)
 // A taller viewport can clamp the last rows. Only undo that clamp if
 // the user hasn't scrolled to another part of the list while expanded.
 const restore=!expand&&box&&box===previous.box&&box.scrollTop===previous.expandedTop&&box.scrollLeft===previous.expandedLeft
 fitStockList()
 if(expand&&box){
  stockZoom.expandedTop=box.scrollTop
  stockZoom.expandedLeft=box.scrollLeft
 }else if(restore){
  box.scrollTop=previous.top
  box.scrollLeft=previous.left
 }
}
act.stockZoom=()=>setStockZoom(!stockZoom)
window.moshCollapseStock=()=>{
 if(!stockZoom||dlg.open||sub.open)return false
 setStockZoom(false)
 return true
}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!event.defaultPrevented&&!event.isComposing&&!event.repeat&&window.moshCollapseStock())event.preventDefault()
})
function setPage(p){setStockZoom(false);leaveStockList();page=p;q='';render();window.scrollTo(0,0)}
act.tab=setPage
function render(){
 const incoming=S.offers.filter(o=>o.submitted&&!o.closed).length
 const mode=memory?'تجربة بلا حفظ':offline?'نسخة محلية':S.publicBase?'':'خادم محلي'
 const badge=mode?`<div class="grow"></div><span class="mode">${ic(offline?'Monitor':'LockKeyhole')}<span>${mode}</span></span>`:''
 $('#tabs').innerHTML=[['stock','التوفّر','CalendarDays'],['offers','العروض','FileText'],['pricing','التسعير','NotepadText'],['book','الحجوزات','ClipboardCheck']].map(([p,t,i])=>btn('tab',t+(p==='offers'&&incoming?` <span class="count bright">${incoming}</span>`:''),i,'navitem '+(page===p?'active':''),p)).join('')+badge
 foot.hidden=page!=='stock'||!S.companies.length
 if(page==='stock')stock();else if(page==='pricing')pricePage();else cards()
}
function selector(name,label,arr,all){
 return `<div class="field"><span>${label}</span>${btn('multi',`<span>${esc(arr.length>1?arr.length+' محدد':arr[0]||all)}</span>${ic('ChevronDown')}`,'',arr.length?'applied':'',name)}</div>`
}
function title(t,right=''){return `<div class="title line"><h1>${t}</h1>${right}</div>`}
const quoteShortcut=()=>btn('quoteStart','عرض سعر','NotepadText','gold quoteStart')
function stock(){
 let c=byCo.get(owner)
 if(!c){
  setStockZoom(false)
  main.innerHTML=title('اختيار اللوحات',quoteShortcut())+empty('ما في شركات بعد','أضف شركة مالكة لتحديد الفترات وإدخال اللوحات.','Building2',btn('newcompany','إضافة شركة','Plus','gold'))
  leaveStockList();foot.hidden=true;foot.innerHTML='';painted=[]
  return
 }
 main.innerHTML=title('اختيار اللوحات',`<div class="tools">${modeControl('draftMode',draftMode)}${!c.auto?btn('manual','تحديد المتوفّر','SquareCheck','soft'):''}${btn('addboard','إضافة لوحة','Plus')}${quoteShortcut()}</div>`)+
 `<section class="finder panel">${lbl('الشركة المالكة',sel('owner',owner,S.companies.map(c=>[c.id,c.name])))}${periodControls(c)}${selector('gov','المحافظة',gov,'كل المحافظات')}${selector('area','المنطقة',area,'كل المناطق')}</section>
 <section class="panel"><div class="tabletop line"><div id="segments" class="seg"></div><div class="row ttools stockTools">${searchBox('ابحث برقم اللوحة أو الموقع…')}${btn('filters','تصفية','SlidersHorizontal',light||size?'soft':'')}${btn('stockZoom',zoomLabel(),'','gold','',`id="stockZoom" aria-pressed="${!!stockZoom}" aria-controls="results"`)}</div></div><div id="results"></div></section>`
 table()
}
function searchBox(ph){return `<label class="search">${ic('Search')}<input id="q" type="search" placeholder="${ph}" aria-label="${ph}" value="${esc(q)}"></label>`}
function norm(v){return String(v||'').toLowerCase().replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/[ى]/g,'ي').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g,' ').trim()}
function matches(a,term){let text=norm(a.join(' '));return norm(term).replace(/ – /g,' ').split(' ').every(w=>text.includes(w))}
function locationText(area,address){
 area=numeric(area??'');address=numeric(address??'')
 const a=String(area??'').trim(),s=String(address??'').trim()
 if(!a||!s)return s||a
 if(s.startsWith(a)&&(!s.slice(a.length)||/^[\s\p{P}\p{S}]/u.test(s.slice(a.length))))return s
 return a+' – '+s
}
// Internal availability only. Offers never enter the booking/hold index.
const offerFaceIndex=new Map()
function indexOpenOffers(){
 offerFaceIndex.clear()
 for(const o of S.offers){
  if(o.closed)continue
  const client=o.client.trim().replace(/\s+/g,' ')
  const key=clientKey(client)
  const picked=new Set(o.selected)
  o.items.forEach((item,i)=>{
   if(!offerFaceIndex.has(item.face))offerFaceIndex.set(item.face,[])
   offerFaceIndex.get(item.face).push({item,client,key,rank:!o.submitted||(o.extendFrom!=null&&i>=o.extendFrom)?1:picked.has(i)?2:0})
  })
 }
}
function offeredClients(fid,p){
 const clients=new Map()
 for(const r of offerFaceIndex.get(fid)||[]){
  if(!samePeriod(r.item,p)||!offerState(r.item).available)continue
  // Across repeat offers show selection first, then any outstanding reply.
  if(!clients.has(r.key)||clients.get(r.key).rank<r.rank)clients.set(r.key,r)
 }
 return clients
}
function offerCountLabel(n){
 if(n===1)return 'معروضة لزبون واحد'
 if(n===2)return 'معروضة لزبونين'
 const digits=String(n)
 return 'معروضة لـ'+digits+(n%100>=3&&n%100<=10?' زباين':' زبون')
}
function faceOfferBadge(fid,c,num=perCompany[c.id]){
 if(!offerFaceIndex.has(fid))return ''
 const n=offeredClients(fid,cycle(c,num)).size
 return n?btn('faceOffers',offerCountLabel(n),'','plain offerBadge',fid,`data-cycle="${num}" aria-haspopup="dialog" title="عرض أسماء الزباين"`):''
}
act.faceOffers=(fid,el)=>{
 const {b,c,f}=byFace.get(fid),p=cycle(c,el?.dataset.cycle===undefined?undefined:+el.dataset.cycle),clients=offeredClients(fid,p)
 const labels=['اختار أوجهاً أخرى','بانتظار الاختيار','اختار هذا الوجه']
 const rows=Array.from(clients.values(),({client,rank})=>
  `<div class="entry line wrapit"><strong><bdi>${esc(client)}</bdi></strong><span class="small ${rank===2?'free':''}">${labels[rank]}</span></div>`).join('')
 modal(offerCountLabel(clients.size),
  `<div><strong><bdi class="accent">${esc(b.code)}</bdi> · ${esc(locationText(b.area,f.address||b.address))}</strong><small>${esc(f.label)} · ${period(p)}</small></div>
  <div class="sheet">${rows}</div><small>العرض وحده ما بيحجز اللوحة.</small>`,btn('close','تم','','gold'))
}
function matchesBoard(b,term){return matches([b.code,b.ref,b.gov,b.area,b.address,...b.faces.flatMap(f=>[f.label,f.address])],term)}
// Keep the whole result set for bulk selection. Only materialize the rows
// reached by the user, always advancing by complete boards (including pairs).
const stockBatch=40
let stockView=null
function leaveStockList(){
 if(stockView)stockView.box.onscroll=null
 stockView=null
}
function fitStockList(){
 if(!stockView)return
 const {box}=stockView
 if(!box.getBoundingClientRect||!box.isConnected)return
 const height=window.innerHeight
 const pageTop=box.getBoundingClientRect().top+window.scrollY
 const footer=foot.getBoundingClientRect().height
 const status=$('#stockCount').getBoundingClientRect().height
 // On short screens the filters can scroll out of the way above the list.
 const heading=box.querySelector('thead')?.offsetHeight||0
 const space=Math.floor(height-pageTop-footer-status-12)
 const compact=Math.min(Math.floor(height*.7),Math.max(heading+160,Math.floor(height*.55)))
 box.style.maxHeight=(space>=Math.max(200,heading+140)?space:compact)+'px'
 box.style.scrollPaddingTop=(heading+6)+'px'
}
window.addEventListener('resize',()=>{
 fitStockList()
 const box=stockView?.box
 if(box?.clientHeight&&box.scrollHeight<=box.clientHeight)box.onscroll?.()
})
function stockList(c,groups,plan,multi,selectable){
 const heading=planHeading(c,plan)
 const grid=multi&&planMode
 const key=JSON.stringify([owner,selectedCycles(c),q,gov,area,size,light,state,grid,onlyPlanned])
 const old=stockView?.key===key?stockView:null
 const top=old?.box.scrollTop||0,left=old?.box.scrollLeft||0
 leaveStockList()
 if(!groups.length){
  $('#results').innerHTML=heading+empty('لا توجد لوحات مطابقة','غيّر الدورة أو وسّع نطاق البحث.','Search',btn('reset','مسح التصفية'))
  return
 }
 const {head,renderRow,after}=grid?planner(c,plan):{
  head:`<th class="slim"><input type="checkbox" id="all" title="تحديد كل ما يمكن عرضه، بما فيه المبدئي" aria-label="تحديد كل ما يمكن عرضه، بما فيه المبدئي"></th><th>رقم موش</th><th>المحافظة</th><th>الموقع</th><th>الوجه</th><th>القياس (م)</th><th>الحالة</th><th></th>`,
  renderRow:row,after:''
 }
 const range=(start,end)=>groups.slice(start,end).flat().map(renderRow).join('')
 const count=Math.min(groups.length,old?.loaded||stockBatch)
 const kind=grid?'planScroll':'inventory'+(multi?' multiDates':'')
 $('#results').innerHTML=heading+`<div class="scroll ${kind}" id="stockScroll" role="region" aria-label="جدول التوفّر" tabindex="0">
  <table${grid?' class="planGrid"':''}><thead><tr>${head}</tr></thead><tbody id="stockBody">${range(0,count)}</tbody></table></div>
  <div id="stockCount" class="stockCount"></div>${after}`
 const box=$('#stockScroll'),body=$('#stockBody'),counter=$('#stockCount')
 const view=stockView={box,key,loaded:count}
 const total=painted.length
 let shown=groups.slice(0,count).reduce((n,g)=>n+g.length,0)
 function updateCount(){
  counter.textContent=shown<total?'الأوجه المعروضة '+numeric(shown)+' من '+numeric(total):'مجموع الأوجه '+numeric(total)
 }
 function more(){
  if(view!==stockView||view.loaded>=groups.length)return
  if(box.scrollHeight-box.scrollTop-box.clientHeight>Math.max(320,box.clientHeight*.8))return
  const start=view.loaded,end=Math.min(groups.length,start+stockBatch)
  body.insertAdjacentHTML('beforeend',range(start,end))
  for(let j=start;j<end;j++)shown+=groups[j].length
  view.loaded=end
  for(const el of $$('input[data-mixed]'))el.indeterminate=true
  updateCount()
  if(end===groups.length)box.onscroll=null
 }
 updateCount()
 for(const el of $$('input[data-mixed]'))el.indeterminate=true
 const all=$('#all'),picked=countPicked(selectable)
 all.disabled=!selectable.length
 all.checked=!!picked&&picked===selectable.length
 all.indeterminate=!!picked&&picked<selectable.length
 fitStockList()
 box.scrollLeft=left
 box.scrollTop=top
 if(count<groups.length){
  box.onscroll=more
  while(view.loaded<groups.length&&box.clientHeight&&box.scrollHeight<=box.clientHeight)more()
 }
}
function table(){
 let c=byCo.get(owner),multi=selectedCycles(c).length>1,stats={all:0,free:0,hold:0,confirmed:0,out:0,pending:0},groups=[]
 for(let b of S.boards){if(b.company!==owner||gov.length&&!gov.includes(b.gov)||area.length&&!area.includes(b.area)||size&&b.size!==size||light&&b.light!==light||!matchesBoard(b,q))continue
 let list=[]
 for(const f of b.faces){
  const record=byFace.get(f.id),allSlots=slotsFor(record)
  const statesHere=new Set(allSlots.map(x=>x.s.key))
  if(b.out||f.out)statesHere.add('out')
  stats.all++;for(const key of statesHere)stats[key]++
  const slots=state==='all'||state==='out'&&(b.out||f.out)?allSlots:allSlots.filter(x=>x.s.key===state)
  if(slots.length)list.push({...record,slots,allSlots,s:slots[0].s,pick:slots.some(x=>x.pick)})
 }
 if(list.length)groups.push(list)
 }
 const coveragePlan=multi?coverage(c):null
 if(!coveragePlan?.max||!planMode)onlyPlanned=false
 if(onlyPlanned){
  const {rank}=arrangePlan([...chosen.values()])
  groups=groups.map(list=>list.filter(r=>r.allSlots.some(x=>chosen.has(slotKey(x.t))))).filter(list=>list.length)
  groups.sort((a,b)=>rank.get(a[0].f.id)-rank.get(b[0].f.id))
 }
 painted=groups.flat()
 $('#segments').innerHTML=Object.keys(stats).filter(k=>k!=='pending'||!c.auto).map(k=>btn('status',`${k==='all'?'':`<i class="dot ${k}"></i>`}${states[k][0]} <span class="count">${stats[k]}</span>`,'',state===k?'on':'',k)).join('')
 basket()
 stockList(c,groups,coveragePlan,multi,painted.flatMap(r=>r.slots.filter(x=>x.pick)))
}
function row(r){
 const {b,c,f,s,pick,slots}=r
 const checked=pick&&allPicked(slots),mixed=!checked&&countPicked(slots)>0,first=b.faces[0]===f
 return `<tr class="${pick?'pickable ':''}${checked?'marked ':''}${linkedFaces(b,draftMode)?(first?'pairA':'pairB'):''}" data-face="${f.id}"><td class="slim"><input type="checkbox" aria-label="${esc(b.code+' '+f.label)}" data-pick="${f.id}" ${is(checked)} ${mixed?'data-mixed="1"':''} ${dis(!pick)}></td>
 <td class="code"><bdi>${esc(b.code)}</bdi>${b.ref?`<span class="dim" dir="rtl">المالك ${esc(b.ref)}</span>`:''}</td>
 <td class="place">${esc(b.gov)}</td>
 <td class="loc">${esc(locationText(b.area,f.address||b.address))}${b.note?`<span class="dim">${esc(b.note)}</span>`:''}${f.image?btn('viewimage','','Image','plain',f.id,'aria-label="صورة الموقع"'):''}</td>
 <td class="face">${esc(f.label)}${linkedFaces(b,draftMode)?'<span class="dim both">الوجهان معاً</span>':''}<span class="m-size"> · <bdi>${esc(b.size)}</bdi> م</span></td>
 <td class="size nowrap"><bdi dir="ltr">${esc(b.size)}</bdi>${b.light?`<span class="dim">${esc(b.light)}</span>`:''}</td>
 <td class="state">${timeline(r)}</td><td class="end">${iconBtn('edit','تفاصيل اللوحة','Pencil',b.id)}</td></tr>`
}
function basket(){
 let it=[...chosen.values()],hasHold=it.some(t=>status(t).key==='hold')
 foot.innerHTML=`<div class="wrap line"><div class="basket">${ic('SquareCheck')}${it.length?btn('picked',draftSummary(it),'','plain')+clearChoices('clearpick'):`<span class="subtle">حدّد الأوجه المطلوبة</span>`}</div><div class="actions">${hasHold?'<span class="holdInfo">التحديد يشمل حجزاً مبدئياً</span>':btn('makehold','حجز مبدئي','Clock3','', '',dis(!it.length))}${btn('makeoffer','تجهيز عرض','FileText','gold','',dis(!it.length))}</div></div>`
}
act.picked=()=>{const layout=arrangePlan([...chosen.values()]);return modal('اختياراتك',`${staffExposure(layout.ordered,emptyDatesForSelection())}<div class="sheet">${layout.ordered.map(t=>{let r=byFace.get(t.face);return `<div class="line entry"><div><bdi>${esc(r.b.code)}</bdi>${completionNote(t.face,layout)} · ${esc(r.f.label)} · ${esc(locationText(r.b.area,r.f.address||r.b.address))}<small>${esc(r.c.name)} · ${period(t)}</small></div>${iconBtn('unpick','إزالة','X',slotKey(t))}</div>`}).join('')}</div>`,btn('close','تم','','gold'),true)
}
act.unpick=key=>{const t=chosen.get(key);if(t){const r=byFace.get(t.face);acceptedGaps.delete(r.c.id+'@'+t.start);for(const f of unit(r))chosen.delete(f.id+'@'+t.start)}table();chosen.size?act.picked():act.close()}
act.clearpick=()=>{acceptedGaps.clear();chosen.clear();draftMode='default';stock()}
function reset(){onlyPlanned=false;q='';gov=[];area=[];light='';size='';state='all';stock()}
act.reset=reset;changes.owner=e=>{owner=e.value;reset()}
function setCycle(n){if(n>=0)setCycles([n])}
changes.cycle=e=>setCycle(+e.value);act.next=()=>setCycle(perCompany[owner]+1);act.prev=()=>setCycle(perCompany[owner]-1)
act.status=k=>{onlyPlanned=false;state=k;table()}
changes.all=e=>{for(let r of painted)if(r.pick)changePick(r,e.checked);table()}
act.multi=k=>{
 let isGov=k==='gov',list=uniq(S.boards.filter(b=>b.company===owner&&(isGov||!gov.length||gov.includes(b.gov))).map(b=>b[k])).filter(Boolean).sort((a,b)=>a.localeCompare(b,'ar')),current=isGov?gov:area
 modal(isGov?'اختر المحافظات':'اختر المناطق',`<label class="search">${ic('Search')}<input id="multiQ" placeholder="بحث…"></label><div class="options two">${list.map((t,i)=>`<label class="choice"><input type="checkbox" value="${i}" ${is(current.includes(t))}>${esc(t)}</label>`).join('')}</div>`,btn('clearOptions','مسح التحديد')+btn('applyOptions','تطبيق','Check','gold'))
 $('#multiQ').oninput=e=>$$('.options .choice').forEach(z=>z.hidden=!norm(z.textContent).includes(norm(e.target.value)))
 act.clearOptions=()=>$$('.options input').forEach(x=>x.checked=false)
 act.applyOptions=()=>{let r=$$('.options input:checked').map(x=>list[x.value]);if(isGov){gov=r;area=[]}else area=r;dlg.close();stock()}
}
act.filters=()=>{
 modal('تصفية اللوحات',lbl('القياس بالمتر',sel('fs',size,[['','الكل'],...uniq(S.boards.filter(b=>b.company===owner).map(b=>b.size))]))+lbl('الإنارة',sel('fl',light,[['','الكل'],'منار','غير منار'])),btn('clearFilters','مسح كل الفلاتر')+btn('applyFilters','تطبيق','Check','gold'))
 act.clearFilters=()=>{dlg.close();reset()};act.applyFilters=()=>{size=val('fs');light=val('fl');dlg.close();stock()}
}


function ofr(k){return S.offers.find(o=>o.id===k)}
function booking(k){return S.bookings.find(b=>b.id===k)}
function cardStatus(o){return o.closed?flags('out','مغلق'):o.extendFrom!=null?flags('pending','بانتظار اختيار الإضافات'):o.submitted?flags('free','وصلت الاختيارات'):flags('pending','بانتظار الاختيار')}
function cards(){
 let isO=page==='offers',lst=isO?S.offers:S.bookings
 main.innerHTML=title(isO?'العروض بلا أسعار':'الحجوزات',isO?'<div class="tools">'+btn('tab','عرض جديد','Plus','','stock')+quoteShortcut()+'</div>':btn('tab','حجز جديد','Plus','gold','stock'))+
 `<div class="panel"><div class="line tabletop">${searchBox('بحث باسم الزبون…')}</div><div id="cardlist"></div></div>`
 cardlist()
}
// All destructive actions in the staff interface share the same confirmation.
// No role is inferred from browser settings. The server verifies the saved revision.
function deleteControl(action,label,key){
 return btn(action,label,'Trash2','flat neg sm removeRecord',key)
}
function deleteIcon(isOffer,o){
 const label=(isOffer?'حذف العرض':'حذف الحجز')+' · '+o.client
 return btn(isOffer?'deleteOffer':'deleteBooking','','Trash2','iconbtn flat neg removeShortcut',o.id,`title="${esc(label)}" aria-label="${esc(label)}"`)
}
function confirmRemoval(title,subject,info,action,apply,done,message){
 const before=S
 modal(title,`<div class="removeDetail">
  <strong>${subject}</strong>${info}
  <p class="removeWarning">${ic('TriangleAlert')} لا يمكن التراجع عن الحذف.</p></div>`,
  btn('subclose','تراجع','','','','autofocus')+btn('yes',action,'Trash2','removeConfirm','','id="removeConfirm"'),false,true)
 const button=$('#removeConfirm')
 act.yes=async()=>{
  guard(sub.open&&button===$('#removeConfirm')&&!button.disabled&&before===S,'تغيّرت البيانات. أعد فتح السجل قبل الحذف.')
  button.disabled=true
  try{
   await commit(apply)
   act.subclose()
   done()
   notify(message)
  }finally{button.disabled=false}
 }
}
function removalSubject(o){
 return `${esc(o.client)}`
}
function removalRows(items){
 const units=new Map()
 for(const t of items)if(!units.has(tokenFor(t)))units.set(tokenFor(t),t)
 const summaryLine=`<span class="subtle">${summary(items)}</span>`
 const html=[...units.values()].map(t=>{
  const r=display(t)
  return `<div class="entry"><bdi class="accent">${esc(r.code)}</bdi> · ${esc(locationText(r.area,r.address))}
   <small>${r.paired?'الوجهان معاً':esc(r.label)} · ${period(t)}</small></div>`
 }).join('')
 return summaryLine+`<div class="sheet removeRows">${html}</div>`
}
act.deleteOffer=k=>{
 const o=ofr(k)
 guard(o,'العرض غير موجود.')
 const linkedBookings=S.bookings.some(b=>b.offer===k)
 const effect=o.closed?'رح ينحذف العرض المغلق من السجل.':'رح ينحذف العرض ويتوقف رابط الزبون.'
 const priced=S.quotes.some(x=>x.offerId===k)
 const keep=linkedBookings?'الحجز المرتبط فيه وصور التركيب رح يضلّوا محفوظين.':'حذف العرض ما بيغيّر أي حجز.'
 const info=`<span class="subtle">${offerSummary(o)}</span>
  <p>${effect}${o.submitted?' رح تنحذف اختيارات الزبون معه.':''}</p><p>${keep}</p>${priced?'<p>النسخ المسعّرة بتضل محفوظة بقائمة التسعير.</p>':''}`
 confirmRemoval('حذف العرض',removalSubject(o),info,'حذف العرض',n=>{
  n.offers=n.offers.filter(x=>x.id!==k)
  for(const b of n.bookings)if(b.offer===k)b.offer=''
 },()=>{selectedItems.clear();act.close()},'تم حذف العرض')
}
function removeBooking(k,idx){
 const b=booking(k)
 guard(b,'الحجز غير موجود.')
 const single=idx!==undefined
 guard(!single||Number.isInteger(idx)&&b.items[idx],'تعذّر تحديد البند.')
 const match=single?tokenFor(b.items[idx]):null
 const affected=single?b.items.filter(t=>tokenFor(t)===match):b.items
 const whole=affected.length===b.items.length
 const confirmed=affected.some(t=>t.status==='confirmed')
 const photos=affected.filter(t=>t.photo).length
 const label=whole?'حذف الحجز':affected.length>1?'حذف الوجهين من الحجز':'حذف الوجه من الحجز'
 const title=whole?label+(confirmed?' المؤكد':' المبدئي'):label
 const impact=whole?'رح ينحذف الحجز كامل من البرنامج.':'رح ينحذف هالبند للفترة المبيّنة فقط. باقي الحجز بيضل محفوظ.'
 const proof=photos?`<p class="removeLoss">${photos===1?'رح تنحذف صورة التركيب المرتبطة بهالبند.':'رح تنحذف صور التركيب المرتبطة بالبنود المحددة وعددها '+numeric(photos)+'.'}</p>`:''
 const origin=whole&&ofr(b.offer)?.closed?' العرض الأصلي بيضل مغلق.':''
 const info=removalRows(affected)+`<p>${impact}${origin}</p>
  <p>رح يتحرّر الحجز عن الأوجه والفترات المذكورة، وبيظهر المتاح منها بالعروض المفتوحة.</p>${proof}
  ${confirmed?'<small>الحذف داخل البرنامج فقط. تواصل مع الشركة المالكة لإلغاء الحجز عندها.</small>':''}`
 confirmRemoval(title,removalSubject(b),info,whole?'حذف الحجز':'حذف من الحجز',n=>{
  if(whole)n.bookings=n.bookings.filter(x=>x.id!==k)
  else{
   const target=n.bookings.find(x=>x.id===k)
   target.items=markSale(target.items,target.pairMode).filter(t=>tokenFor(t)!==match)
  }
 },()=>{
  if(!whole&&dlg.open)act.booking(k)
  else act.close()
 },whole?'تم حذف الحجز':'تم حذف البند من الحجز')
}
act.deleteBooking=k=>removeBooking(k)
act.deleteBookedUnit=v=>{const [k,i]=v.split(':');return removeBooking(k,Number(i))}
function blockedRemoval(title,subject,why){
 modal(title,`<div class="removeDetail"><strong>${esc(subject)}</strong><p>${why}</p></div>`,btn('subclose','رجوع'),false,true)
}
function boardSerial(code){
 const match=/^M(\d{1,12})$/i.exec(code)
 return match?Number(match[1]):0
}
act.deleteBoard=k=>{
 const b=getBoard(k)
 guard(b,'اللوحة غير موجودة.')
 const caption=b.code+' · '+locationText(b.area,b.address)
 if(linked(b)){
  const refs=S.offers.concat(S.bookings,S.quotes).filter(o=>o.items.some(t=>byFace.get(t.face).b.id===k))
  const names=uniq(refs.map(x=>esc(x.client)))
  return blockedRemoval('اللوحة مرتبطة بسجلات محفوظة',caption,`راجع العروض والتسعيرات والحجوزات المرتبطة قبل الحذف. فيك تحطّ اللوحة خارج الخدمة لتبقى تفاصيلها محفوظة.<br>${names.slice(0,4).join('<br>')}${names.length>4?'<br>…':''}`)
 }
 const faces=new Set(b.faces.map(f=>f.id))
 const info=`<p>رح تنحذف اللوحة بكل أوجهها وصور الموقع وأي تحديد متاح إلها. أرقام باقي اللوحات بتضل متل ما هي.</p>`
 confirmRemoval('حذف اللوحة',esc(caption),info,'حذف اللوحة',n=>{
  n.prefs.lastBoardNumber=Math.max(n.prefs.lastBoardNumber||0,boardSerial(b.code))
  n.boards=n.boards.filter(x=>x.id!==k)
  for(const [date,ids] of Object.entries(n.manual)){
   const keep=ids.filter(fid=>!faces.has(fid))
   if(keep.length!==ids.length){
    if(keep.length)n.manual[date]=keep
    else delete n.manual[date]
   }
  }
 },()=>{editing=null;act.close()},'تم حذف اللوحة')
}
act.deleteCompany=k=>{
 const c=byCo.get(k)
 guard(c,'الشركة غير موجودة.')
 if(S.boards.some(b=>b.company===k))return blockedRemoval('الشركة مرتبطة بلوحات',c.name,'ما فيك تحذف الشركة وفي لوحات مسجّلة باسمها. راجع لوحاتها أولاً.')
 const wasActive=owner===k
 confirmRemoval('حذف الشركة',esc(c.name),'<p>ما في لوحات مرتبطة بهالشركة. رح تنحذف من قائمة الشركات مع فترات التوفّر الخاصة فيها.</p>','حذف الشركة',n=>{
  n.companies=n.companies.filter(x=>x.id!==k)
  for(const key of Object.keys(n.manual))if(key.startsWith(k+'@'))delete n.manual[key]
 },()=>{
  delete perCompany[k];multiByOwner.delete(k)
  if(wasActive&&page==='stock')reset()
  act.settings()
 },'تم حذف الشركة')
}


function cardlist(){
 if(page==='pricing')return priceRows()
 let isO=page==='offers',lst=(isO?S.offers:S.bookings).filter(o=>matches([o.client],q))
 if(isO)lst.sort((a,b)=>Number(!!b.submitted&&!b.closed)-Number(!!a.submitted&&!a.closed))
 $('#cardlist').innerHTML=lst.map(o=>{
   let held=!isO&&o.items.some(x=>x.status==='hold'),st=isO?cardStatus(o):held?flags('hold'):flags('free','حجز مؤكد')
   let pieces=uniq([...o.items,...(o.emptyPeriods||[])].map(dates)),range=pieces.length>1?'عدة دورات':period(o.items[0])
   if(!isO&&o.durationMode==='days')range=pieces.length>1?'عدة فترات':range+' · '+spanDays(o.items[0])+' يوم'
   return `<div class="line tabrow"><div class="grow"><h3>${esc(o.client)}</h3>
   <div class="tools small">${st}${!isO&&o.items.some(outOfService)?maintenanceWarning:''}<span>${isO?offerSummary(o):bookingSummary(o.items)}</span>${range}${isO&&o.submitted?`<b class="free">${selectedSummary(o)}</b>`:''}${!isO&&!held?`<span>صور التركيب ${o.items.filter(t=>t.photo).length} / ${o.items.length}</span>`:''}</div></div>
   <div class="actions">${isO?btn('offer',o.submitted&&!o.closed?'مراجعة الاختيارات':'فتح العرض','FileText',o.submitted&&!o.closed?'gold':'',o.id)+(o.closed?'':btn('quickPrice','تسعير جديد','NotepadText','gold',o.id)):btn('booking','تفاصيل الحجز','CalendarCheck','',o.id)+(held?btn('confirmBk','تأكيد الحجز','Check','gold',o.id):btn('photos','تقرير التركيب','Camera','soft',o.id))}${deleteIcon(isO,o)}</div></div>`
 }).join('')||empty(q?'ما في نتائج مطابقة':isO?'ما في عروض بعد':'ما في حجوزات بعد',q?'جرّب البحث باسم آخر.':'اختَر اللوحات المتاحة من شاشة التوفّر.',isO?'FileText':'CalendarDays',btn('tab','اختيار اللوحات','PanelTop','soft','stock'))
}
// An absent mode belongs to an older offer. Resolve it at display time,
// without rewriting its items, changing selections or saving a new revision.
// Only an explicit false on an offer selects the old, per-range layout.
const periodTable=o=>o?.flatList??!!(o?.items?.length&&o.fields?.includes('period')&&hasPlan(o))
const flatData=o=>periodTable(o)?{flatList:true}:o?.flatList===false?{flatList:false}:{}
function config(fields,items=[],blank=[],flatList){
 const showPlan=differentPeriods(items)||blank.length>0
 return `<div class="box"><h3>شو بيظهر للزبون؟</h3>
 <label class="choice"><input type="checkbox" id="flatList" ${is(flatList??showPlan)}><span><strong>كل اللوحات بجدول واحد</strong><small>كل فترة بعمود. إذا الوجهين إجباريين بيظهروا بخانة واحدة مثل <bdi dir="ltr">3+4</bdi>.</small></span></label>
 <div class="three">${options.map(f=>`<label class="choice"><input type="checkbox" name="fields" value="${f}" ${is(fields.includes(f)||f==='period'&&showPlan)} ${dis(f==='period'&&recurring(items))}>${labels[f]}</label>`).join('')}</div>
 ${showPlan?'<div class="msg">مع فترة الحجز بيظهر عدد الأوجه بكل فترة. إذا تكرّر الوجه لازم تبقى تواريخه ظاهرة.</div>':''}<div class="msg">عند اختيار المنطقة والموقع، بيظهروا سوا مثل «باب توما – ساحة باب توما». التسلسل تلقائي. اسم المالك ورقمه وملاحظاتنا الداخلية مخفية دائماً.</div></div><label class="choice"><input type="checkbox" id="asdefault" checked>حفظ هالخيارات للعروض القادمة</label>`
}
function getfields(){let a=$$('input[name=fields]:checked').map(x=>x.value);guard(a.length,'اختر على الأقل تفصيلاً واحداً للعرض.');return a}
function saveTemplate(offer,prefs){
 const fields=getfields(),flat=$('#flatList').checked
 for(const target of $('#asdefault').checked?[offer,prefs]:[offer]){
  target.fields=fields
  // Saving a one-period offer must not turn off columns for the next offer.
  if(flat||hasPlan(offer))target.flatList=flat
  else delete target.flatList
 }
}
const identityFields=()=>field('اسم الزبون','client','','required maxlength="120" placeholder="الزبون أو الشركة"')
function identity(){const client=val('client');guard(client,'اكتب اسم الزبون.');return {client}}
function allowed(items,mode='booking',self){
 checkPairSelection(items)
 if(mode==='booking')for(const t of items){
  const {b,f,c}=byFace.get(t.face),face=[b.code,f.label].filter(Boolean).join(' · ')
  const hit=holds.get(t.face)?.find(h=>h.bk!==self&&samePeriod(h.it,t))
  if(hit)fail(`${face} · في حجز ${states[hit.it.status][0]} للزبون ${hit.bk.client} · ${dates(hit.it)}.`)
  guard(!b.out&&!f.out,face+' · '+maintenanceLabel)
  guard(ownerAvailable(c,[f],t),face+' · راجع توفّر الوجه من المالك لكل الفترات المشمولة.')
 }
 if(mode==='booking')return guard(items.length,'حدّد وجهاً واحداً على الأقل.')
 guard(items.length&&items.every(t=>offerState(t).available),'في أوجه ما عادت متاحة. راجع الاختيارات.')
}
act.makeoffer=()=>prepareOffer(false)
function prepareOffer(withPrice){
 let it=arrangePlan([...chosen.values()]).ordered;allowed(it,'offer')
 if(pendingPeriods().length)return showGapReview(withPrice?'quoteStart':'makeoffer')
 const blank=emptyDatesForSelection()
 modal(withPrice?'تجهيز عرض سعر':'تجهيز عرض للزبون',`<strong class="accent" id="saleTotal">${draftSummary(it)}</strong><div id="saleExposure">${staffExposure(it,blank)}</div>${identityFields()}${modeForm(it,draftMode)}${config(S.prefs.fields||def,it,blank,S.prefs.flatList)}`,btn('close','تراجع')+(withPrice?'':btn('saveOffer','حفظ بدون تسعير','Check'))+btn('saveAndPrice','حفظ وتسعير العرض','NotepadText','gold'),true)
 const sale=newSaleForm(it)
 act.saveOffer=()=>saveWithChoice(false)
 act.saveAndPrice=()=>saveWithChoice(true)
 async function saveWithChoice(goPrice){
  const {mode,rows}=sale()
  const o={...identity(),...modeData(mode),...(blank.length?{emptyPeriods:blank}:{}),id:id(),token:id()+id(),items:rows,selected:[],submitted:'',closed:false};allowed(rows,'offer')
  await commit(n=>{saveTemplate(o,n.prefs);n.offers.unshift(o)})
  acceptedGaps.clear();chosen.clear();draftMode='default';setPage('offers');act.offer(o.id)
  if(goPrice)await act.price(o.id)
 }
}
act.custom=k=>{
 const o=ofr(k),reviewed=$('#review')?.dataset.openOffer===k?new Set(selectedItems):null
 modal('تفاصيل العرض',modeForm(o.items,o.pairMode,true,!!o.submitted)+config(o.fields,o.items,o.emptyPeriods,o.flatList),btn('offer','تراجع','','',k)+btn('saveConfig','حفظ','Check','gold'),true)
 const selectedMode=savedSaleForm(o)
 act.saveConfig=async()=>{
  const mode=selectedMode()
  await commit(n=>{
   const target=n.offers.find(x=>x.id===k)
   saveTemplate(target,n.prefs)
   if(!target.submitted&&mode!==readMode(o.pairMode))target.pairMode=mode
  })
  act.offer(k)
  if(reviewed&&mode===readMode(o.pairMode)&&(periodTable(o)||periodTable(ofr(k)))){
   selectedItems=reviewed
   syncReviewed(ofr(k))
  }
 }
}
function openAddBoards(o,onSave){
 guard(o&&!o.closed,'هذا العرض مغلق.')
 const ranges=new Map(),existing=new Map(),staged=new Map()
 function include(company,{start,end},blank){
  ranges.set(company+'@'+start+'@'+end,{company,start,end,blank})
 }
 for(const p of o.emptyPeriods||[])include(p.company,p,true)
 for(const t of o.items){
  include(byFace.get(t.face).c.id,t,false)
  if(!existing.has(t.face))existing.set(t.face,[])
  existing.get(t.face).push(t)
 }
 const periods=[...ranges.values()].sort((a,b)=>a.start.localeCompare(b.start))
 guard(periods.length,'ما في فترات بهالعرض.')
 const choices=periods.map((p,i)=>[i,byCo.get(p.company).name+' · \u2066'+dates(p)+'\u2069'+(p.blank?' · بلا لوحات':'')])
 modal('إضافة لوحات متوفرة',`<div class="moreFilters">
  ${lbl('الشركة وفترة العرض',sel('morePeriod',0,choices))}
  <label class="field"><span>البحث</span><span class="search">${ic('Search')}<input type="search" id="moreSearch" placeholder="رقم اللوحة أو الموقع أو المنطقة"></span></label>
 </div><div class="line wrapit"><span id="moreShown"></span><strong id="moreCount" class="accent" aria-live="polite"></strong>${clearChoices('moreClear')}</div>
 <div class="sheet" id="moreRows"></div>`,
 btn('subclose','تراجع')+btn('moreSave','إضافة إلى العرض','Plus','gold','','id="moreSave" disabled'),true,true)
 const rows=$('#moreRows'),select=$('#morePeriod'),search=$('#moreSearch'),save=$('#moreSave')
 const available=new Map()
 function count(){
  $('#moreCount').textContent=summary([...staged.values()].flat(),[],false,'الأوجه المضافة')
  $('#moreClear').disabled=save.disabled=!staged.size
 }
 function draw(){
  const term=search.value.trim(),html=[];let totalFaces=0
  for(const [fid,x] of available){
   if(term&&!matches(x.keywords,term))continue
   totalFaces+=x.items.length
   html.push(`<label class="entry choice"><input type="checkbox" value="${esc(fid)}" ${is(staged.has(x.key))}>${x.details}</label>`)
  }
  $('#moreShown').textContent=(term?'الأوجه المطابقة ':'الأوجه المتاحة بهالفترة ')+numeric(totalFaces)
  rows.innerHTML=html.join('')||empty(term?'ما في نتائج':'ما في لوحات إضافية متوفرة',term?'جرّب اسم منطقة أو رقم لوحة آخر.':'اللوحات الموجودة بالعرض ما بتظهر هون.')
  rows.scrollTop=0
 }
 function load(){
  const i=+select.value,{company,start,end}=periods[i]
  available.clear()
  for(const r of inventory){
   const {b,f}=r
   if(b.company!==company||linkedFaces(b,o.pairMode)&&f!==b.faces[0])continue
   const faces=unit(r,readMode(o.pairMode)),items=markSale(faces.map(x=>({face:x.id,start,end})),o.pairMode)
   if(items.some(t=>existing.get(t.face)?.some(old=>samePeriod(old,t)))||!offerState(items[0]).available)continue
   const held=uniq(items.map(status).filter(s=>s.key==='hold').map(s=>s.bk.client))
   const address=uniq(faces.map(x=>locationText(b.area,x.address||b.address))).join(' / ')
   const keywords=[b.code,b.ref,b.gov,b.area,b.address,...faces.flatMap(x=>[x.address,x.label])]
   const details=`<span class="grow"><bdi class="accent">${esc(b.code)}</bdi> · ${esc(address)}
    <small>${esc(b.gov)} · <bdi dir="ltr">${esc(b.size)}</bdi> م · ${esc(linkedFaces(b,o.pairMode)?'الوجهان معاً':f.label)}</small>
    ${held.length?`<small class="holdInfo">حجز مبدئي · ${esc(held.join('، '))} · متاح للعرض</small>`:''}</span>`
   available.set(f.id,{key:i+'@'+f.id,items,keywords,details})
  }
  draw()
 }
 select.onchange=load
 search.oninput=draw
 rows.onchange=({target})=>{
  const x=available.get(target.value)
  if(!x)return
  if(target.checked)staged.set(x.key,x.items)
  else staged.delete(x.key)
  count()
 }
 act.moreClear=()=>{staged.clear();draw();count()}
 act.moreSave=async()=>{
  guard(staged.size,'حدّد لوحة للإضافة.')
  return onSave([...staged.values()].flat())
 }
 load();count()
}

// Only append items. Link tokens, serial numbers, previous selections and
// the staff member's unsaved review list stay attached to the original rows.
function offerPeriods(o){
 const all=o.items.map(t=>({company:byFace.get(t.face).c.id,start:t.start,end:t.end}))
 return new Set([...all,...(o.emptyPeriods||[])].map(t=>t.company+'@'+t.start+'@'+t.end))
}
async function extendOffer(o,extra){
 guard(o&&o===ofr(o.id)&&!o.closed,'تغيّر العرض. أعد فتحه لمراجعة التعديلات.')
 guard(Array.isArray(extra)&&extra.length,'حدّد وجهاً واحداً على الأقل.')
 const slots=new Set(o.items.map(slotKey)),periods=offerPeriods(o),covered=new Set()
 const rows=extra.map(({face,start,end})=>{
  const t={face,start,end},r=byFace.get(face)
  guard(r&&periods.has(r.c.id+'@'+start+'@'+end),'اختَر فترة من فترات هالعرض.')
  guard(!slots.has(slotKey(t)),'هالوجه موجود بالعرض بنفس الفترة.')
  slots.add(slotKey(t));covered.add(r.c.id+'@'+start)
  return t
 })
 markSale(rows,o.pairMode)
 allowed(rows,'offer')
 const reviewed=new Set(selectedItems)
 await commit(n=>{
  const current=n.offers.find(x=>x.id===o.id)
  if(current.submitted&&current.extendFrom==null)current.extendFrom=current.items.length
  current.items=current.items.concat(rows)
  if(current.emptyPeriods){
   current.emptyPeriods=current.emptyPeriods.filter(p=>!covered.has(p.company+'@'+p.start))
   if(!current.emptyPeriods.length)delete current.emptyPeriods
  }
  if(recurring(current.items)&&!current.fields.includes('period'))current.fields.push('period')
 })
 act.offer(o.id)
 selectedItems=reviewed
 syncReviewed(ofr(o.id))
 notify('تمت الإضافة لنفس العرض. رابط الزبون بقي متل ما هو.')
}
act.moreBoards=async k=>{
 const o=await currentOffer(k)
 if(!dlg.open||sub.open||$('#review')?.dataset.openOffer!==k)return
 openAddBoards(o,items=>extendOffer(o,items))
}


let selectedItems=new Set()
function toggleReviewed(num,v,o){
 let key=tokenFor(o.items[num])
 o.items.forEach((t,i)=>{if(tokenFor(t)===key){if(v&&canReserve(t))selectedItems.add(i);else selectedItems.delete(i)}})
}
function syncReviewed(o){
 $$('#review input').forEach(e=>e.checked=selectedItems.has(+e.dataset.sel))
 let list=o.items.filter((t,i)=>selectedItems.has(i))
 $('#totalRev').textContent=list.length?summary(list,[...o.items,...(o.emptyPeriods||[])]):'لم تُحدَّد أوجه'
 const target=$('#reviewExposure')
 if(target)target.innerHTML=staffExposure(list.length?list:o.items.filter(t=>offerState(t,o.client).available),[...o.items,...(o.emptyPeriods||[])],list.length?'الأوجه المحدّدة':'الأوجه المتاحة')
 $('#clearReview').disabled=$('#submitReview').disabled=!list.length
}
act.offer=k=>{
 const o=ofr(k),a=o.items,chosenSet=new Set(o.selected)
 const statesNow=a.map(t=>({s:saleStatus(t),...offerState(t,o.client)}))
 const flat=periodTable(o),visibleCode=flat&&o.fields.includes('code')
 const active=a.filter((_,i)=>o.closed||statesNow[i].available)
 const reviewLayout=flat?null:arrangePlan(active)
 const at=new Map(a.map((t,i)=>[t,i]))
 let printed=new Map(),displayOrder,joinedLabels
 const matrix=hasPlan(o)&&o.fields.includes('period')&&planFor(a,a.map((t,i)=>({
  idx:i,period:dates(t),paired:inPair(t),availabilityNote:statesNow[i].availabilityNote,
  code:visibleCode?byFace.get(t.face).b.code:''
 })),publicEmpty(o,o.fields))
 if(matrix){
  const {periods,rows}=matrix
  for(const r of rows)r.pair=r.paired?tokenFor(a[r.cells.find(Boolean).serial-1]):null
  const order=flat?window.moshFlatOrder(rows):window.moshLayout(periods,rows).order
  const lines=order.map(i=>rows[i])
  if(flat){
   // Follow the printed rows from the first period to the last. A blocked
   // slot stays in place and each checkbox still targets its original item.
   joinedLabels=window.moshNumberedPeriods(periods,lines).labels
   displayOrder=lines.flatMap(r=>r.cells.filter(Boolean).map(c=>a[c.serial-1]))
  }else{
   const {marks}=window.moshContinuity(periods,lines)
   lines.forEach((r,i)=>r.cells.forEach((c,j)=>{if(c)c.mark=marks[i][j]}))
   printed=window.moshRuns(lines)?.references||printed
  }
 }else if(flat||o.fields.includes('period')&&a.some(inPair)){
  const rows=a.map((t,i)=>({code:visibleCode?byFace.get(t.face).b.code:'',pair:inPair(t)?tokenFor(t):null,cells:[{serial:i+1,availabilityNote:statesNow[i].availabilityNote}]}))
  const lines=flat?window.moshFlatOrder(rows).map(i=>rows[i]):rows
  if(o.fields.includes('period')&&a.some(inPair)){
   joinedLabels=window.moshNumberedPeriods([dates(a[0])],lines).labels
  }
  displayOrder=lines.map((row,n)=>{
   const serial=row.cells[0].serial
   printed.set(serial,n+1)
   return a[serial-1]
  })
 }
 if(!displayOrder)displayOrder=reviewLayout.ordered.concat(a.filter((_,i)=>!o.closed&&!statesNow[i].available))
 // Merge only a mandatory pair in the same cycle. The checkbox points to an
 // original index so toggleReviewed can apply both underlying selections.
 const entries=new Map()
 for(const t of displayOrder){
  const token=tokenFor(t)
  if(!entries.has(token))entries.set(token,[])
  entries.get(token).push(at.get(t))
 }
 function holdsFor(indices){
  // If each side already has an independent hold, keep both release actions.
  const seen=new Set()
  return indices.map(i=>{
   const s=statesNow[i].s
   if(s.key!=='hold')return ''
   const key=s.bk.id+'@'+tokenFor(s.it)
   if(seen.has(key))return ''
   seen.add(key)
   return `<div class="holdInfo">مبدئي · <bdi>${esc(s.bk.client)}</bdi></div>`+btn('reviewRelease','إلغاء المبدئي','','plain sm',i)
  }).join('')
 }
 const hasHeld=!o.closed&&statesNow.some(r=>r.s.key==='hold'&&r.available)
 const unavailable=o.closed?0:a.filter((_,i)=>!statesNow[i].available).length
 selectedItems=new Set(o.selected.filter(i=>canReserve(a[i])))
 const share=offline?'رابط تجريبي على هذا الجهاز فقط. المعاينة لا تسجّل أي اختيار.':!S.publicBase?'رابط الزبون بحاجة لتفعيل العنوان الخارجي لخدمة اللوحات.':''
 modal('عرض '+o.client,`<div class="line wrapit"><div><strong>${offerSummary(o)}</strong>${modeLine(o)}</div>${cardStatus(o)}</div>
 ${!o.closed?`<div class="tools">${btn('price','تسعير جديد','NotepadText','gold',k)}${btn('link','نسخ رابط الزبون','Link2','soft',k)}${btn('preview','معاينة عرض الزبون','Eye','soft',k)}${btn('opdf','معاينة PDF بلا أسعار','FileText','',k)}${btn('oxlsx','Excel','FileSpreadsheet','',k)}${btn('custom','تفاصيل القالب','SlidersHorizontal','',k)}</div>${share?`<p class="msg">${share}</p>`:''}`:''}
 ${o.emptyPeriods?.length?`<div class="msg">فترات بدون لوحات · ${uniq(o.emptyPeriods.map(period)).join('، ')}</div>`:''}
 ${o.extendFrom!=null&&!o.closed?'<div class="msg">اختيارات الزبون السابقة محفوظة. فيو يختار من اللوحات المضافة بنفس الرابط.</div>':''}
 ${hasHeld?'<div class="warn">المبدئي بيضل ظاهر للزبون كمتاح للاختيار. لإعادة حجزه، لازم تلغي الحجز السابق.</div>':''}
 ${unavailable?`<div class="warn">عدد الأوجه غير المتاحة ${numeric(unavailable)}. بتظهر الحالة للزبون بالرابط وملف العرض.</div>`:''}
 <div class="line wrapit"><h3>${o.submitted?'اختيارات الزبون · '+selectedSummary(o):'أوجه العرض'}</h3>${!o.closed?`<div class="tools">${btn('moreBoards','إضافة لوحات متوفرة','Plus','sm soft',k)}${btn('allReview','تحديد كل المتاح','','sm')}${clearChoices('clearReview')}</div>`:''}</div>
 <div class="sheet" id="review" data-open-offer="${esc(k)}">${[...entries.values()].map(indices=>{
 const i=indices[0],t=a[i],{s,available,availabilityNote}=statesNow[i]
 const faces=indices.map(n=>display(a[n])),r=faces[0]
 const sites=faces.map(f=>locationText(f.area,f.address))
 const sameSite=sites.every(site=>site===sites[0])
 const name=sameSite?sites[0]:faces.map((f,n)=>[sites[n],f.label].filter(Boolean).join(' · ')).join(' / ')
 const labels=r.paired?[sameSite?uniq(faces.map(f=>f.label).filter(Boolean)).join(' / '):'','الوجهان معاً'].filter(Boolean).join(' · '):r.label
 const reference=joinedLabels?(joinedLabels.get(i+1)??'—'):indices.map(n=>printed.get(n+1)??n+1).join('+')
 const details=!o.closed&&s.key==='hold'&&available?holdsFor(indices)
  :!available?flags('out',availabilityNote):s.key==='free'?'':flags(s.key)
 return `<label class="entry choice"  data-idx="${i}">${!o.closed?`<input type="checkbox" data-sel="${i}" ${dis(s.key!=='free'||!available)}>`:''}<bdi dir="ltr" class="count">${esc(reference)}</bdi><div class="grow"><bdi class="accent">${esc(r.code)}</bdi> · ${esc(name)}${flat?'':completionNote(t.face,reviewLayout)}<small>${esc(labels)} · ${period(t)}</small></div><div class="stack">${indices.some(n=>chosenSet.has(n))?flags('free','اختيار الزبون'):o.extendFrom!=null&&i>=o.extendFrom?flags('pending','مضاف'):''}${details}</div></label>`}).join('')}</div>
 <div id="reviewExposure">${staffExposure(active,[...a,...(o.emptyPeriods||[])],o.closed?"العرض المغلق":"الأوجه المتاحة")}</div>${o.closed?'':`<div class="line wrapit"><strong id="totalRev"></strong>${btn('endOffer','إغلاق العرض','Ban','flat sm',k)}</div>`}`,
 deleteControl('deleteOffer','حذف العرض',k)+(o.closed?btn('close','تم'):btn('close','رجوع')+btn('reviewHold','حجز المحدد مبدئياً','Clock3','gold',k,'id="submitReview"')),true)
 if(o.closed)return
 $('#review').onchange=e=>{let el=e.target;if(el.dataset.sel===undefined)return;toggleReviewed(+el.dataset.sel,el.checked,o);syncReviewed(o)}
 if(o.submitted&&!flat){
  for(const i of o.selected.slice().reverse()){
   const row=$(`#review [data-idx="${i}"]`)
   if(row)$('#review').prepend(row)
  }
 }
 syncReviewed(o)
 act.allReview=()=>{selectedItems=new Set(a.map((t,i)=>i).filter(i=>canReserve(a[i])));syncReviewed(o)}
 act.clearReview=()=>{selectedItems.clear();syncReviewed(o)}
}
act.endOffer=k=>ask('إغلاق العرض','سيتوقف استقبال الاختيارات من الرابط، ويبقى العرض في السجل.','إغلاق العرض',async()=>{await commit(n=>n.offers.find(o=>o.id===k).closed=true);act.close();notify('تم إغلاق العرض')})
// The ERP client and the standalone local trial have separate fragment formats.
const localPrefix='#mosh-demo/'
const localRoute=()=>offline&&location.hash?.startsWith('#mosh-demo')
function clientUrl(o){
 guard(o&&!o.closed,'هذا العرض مغلق.')
 if(!offline&&!S.publicBase)return ''
 if(!offline&&S.publicBase==='erp'){
  guard(/^[a-f0-9]{64}$/.test(o.token),'تعذّر إنشاء الرابط. راجع العرض.')
  const url=new URL('preview.html',location.href)
  url.hash=o.token
  return url.href
 }
 if(!offline)return S.publicBase.replace(/\/+$/,'')+'/o/'+o.token
 if(memory)return ''
 const url=new URL(location.href)
 if(!['file:','http:','https:'].includes(url.protocol))return ''
 url.hash=localPrefix+o.token
 return url.href
}
function clientProjection(o){
 markSale(o.items,o.pairMode)
 const fields=o.fields.filter(f=>options.includes(f))
 const blank=publicEmpty(o,fields)
 return {client:o.client,name:'',fields,...flatData(o),selected:o.selected,submitted:o.submitted,...(o.extendFrom!=null?{extendFrom:o.extendFrom}:{}),...(blank.length?{emptyPeriods:blank}:{}),items:project(o.items,fields,o.client,!!blank.length)}
}
async function copyText(url){
 try{await navigator.clipboard.writeText(url);return true}catch{return false}
}
function selectLink(){
 const el=$('#copyUrl')
 if(el){el.focus();el.select()}
}
act.copyAgain=async()=>{
 selectLink()
 const done=await copyText(val('copyUrl'))
 if(!done)selectLink()
 notify(done?'تم نسخ الرابط':'الرابط محدّد. استخدم أمر النسخ من المتصفح.',!done)
}
act.link=async k=>{
 const o=ofr(k),url=clientUrl(o),local=offline||!S.publicBase
 const copied=url&&await copyText(url)
 if(!local&&copied){notify('تم نسخ رابط الزبون');return}
 const hint=!local?'تعذّر النسخ التلقائي. انسخ الرابط المحدّد وأرسله للزبون.':
   !url?'رابط الزبون بحاجة لتفعيل العنوان الخارجي لخدمة اللوحات. فيك تستخدم المعاينة حالياً.':
   offline?'للتجربة على جهازك فقط. افتح الرابط بتبويب جديد بنفس المتصفح، أو جرّب الاختيار هون. لا تبعته للزبون لأنّه يتضمّن مسار الملف عندك.':
   'هذا رابط محلي للتجربة فقط. إرسال الرابط للزبون يحتاج ربط السيرفر بعنوان خارجي.'
 const title=copied?'تم نسخ الرابط التجريبي':local?'تجربة رابط الزبون':'رابط الزبون'
 modal(title,`<h3>${esc(o.client)}</h3><p class="${local?'warn':'msg'}">${hint}</p>
  ${url?field(local?'رابط تجريبي':'رابط الزبون','copyUrl',url,'readonly dir="ltr" autocomplete="off"'):''}
  ${offline&&!o.submitted?'<p class="msg">التجربة بتسجّل اختيارات هالعرض على جهازك، وبتضل اللوحات متاحة للحجز.</p>':''}`,
  btn('subclose','إغلاق')+(url?btn('copyAgain',copied?'نسخ مجدداً':'نسخ الرابط','Link2',offline?'':'gold'):'')+
  (offline?btn('tryLocal',o.extendFrom!=null?'تجربة اختيار الإضافات':o.submitted?'مشاهدة الاختيار':'تجربة الاختيار','Eye','gold',k):''),false,true)
 if(url){$('#copyUrl').dataset.forOffer=k;$('#copyUrl').onclick=selectLink;if(!copied)selectLink()}
}
act.preview=async k=>{
 const o=await currentOffer(k);previewing=k
 let html=offline?window.MOSH_PREVIEW:await fetch('preview.html?v=24erp1',{cache:'no-store'}).then(r=>{guard(r.ok,'تعذّر تحميل المعاينة.');return r.text()})
 if(!dlg.open||$('#review')?.dataset.openOffer!==k)return
 modal('معاينة عرض الزبون',`<iframe title="معاينة العرض" name="mosh-preview" id="pv"></iframe>`,'','full',true)
 const iframe=$('#pv');iframe.name='mosh-preview';iframe.srcdoc=html
}
window.addEventListener('message',e=>{
 if(e.data?.type!=='ready'||!sub.open)return
 const frame=$('#pv'),o=ofr(previewing)
 if(frame&&e.source===frame.contentWindow&&o&&!o.closed)e.source.postMessage({type:'preview',data:clientProjection(o)},'*')
})
// The normal preview never writes a reply. A local trial runs in its own frame.
let localSession=null
function openLocalClient(token,standalone=false){
 const html='<iframe id="localPick" title="اختيار لوحات العرض" name="mosh-offer-local" referrerpolicy="no-referrer"></iframe>'
 if(standalone){
  document.title='تجربة رابط الزبون | MOSH'
  document.body.className='localPage'
  document.body.innerHTML=html
 }else modal('تجربة اختيار الزبون',html,'','full',true)
 const frame=$('#localPick')
 localSession={token,standalone,frame,pending:false}
 frame.name='mosh-offer-local'
 frame.srcdoc=window.MOSH_PREVIEW
}
act.tryLocal=k=>{
 const o=ofr(k)
 guard(offline&&o&&!o.closed,'هذا العرض غير متاح.')
 openLocalClient(o.token)
}
sub.addEventListener('close',()=>{if(!sub.open&&localSession&&!localSession.standalone)localSession=null})
function saveChoice(state,token,list,itemCount){
 const o=state.offers.find(x=>x.token===token)
 guard(o&&!o.closed,'هذا العرض مغلق.')
 const extending=!!o.submitted&&Number.isInteger(o.extendFrom)
 guard(!o.submitted||extending,'سبق إرسال الاختيارات لهذا العرض.')
 guard(itemCount===undefined||o.items.length===itemCount,'تغيّرت أوجه العرض. راجع الإضافات قبل الإرسال.')
 guard(Array.isArray(list)&&list.length&&list.length<=o.items.length&&new Set(list).size===list.length&&list.every(i=>Number.isInteger(i)&&i>=0&&i<o.items.length),'حدّد وجهاً متاحاً واحداً على الأقل.')
 if(extending)guard(list.every(i=>i>=o.extendFrom),'حدّد من اللوحات المضافة فقط.')
 allowed(markSale(list.map(i=>o.items[i]),o.pairMode),'offer')
 o.selected=(extending?o.selected.concat(list):list.slice()).sort((a,b)=>a-b)
 delete o.extendFrom
 o.submitted=new Date().toISOString()
}
const missingLocal='العرض غير موجود هنا. افتح الرابط من نفس الملف والمتصفح اللي حفظت فيه العرض، أو جرّب الاختيار من داخل البرنامج.'
window.addEventListener('message',async e=>{
 const session=localSession,type=e.data?.type
 if(!offline||!session||!['local-ready','local-submit'].includes(type))return
 const {frame,token,standalone}=session
 const active=()=>session===localSession&&frame===$('#localPick')&&e.source===frame.contentWindow&&(standalone||sub.open)
 if(!active()||session.pending)return
 const send=msg=>{if(active())e.source.postMessage(msg,'*')}
 const offer=()=>S?.offers.find(x=>x.token===token)
 const read=async()=>{
  if(standalone){
   guard(!memory,'التخزين المحلي غير متاح. جرّب الاختيار من داخل البرنامج.')
   S=await dbget();reindex()
  }else if(!memory&&offer())await currentOffer(offer().id)
  const o=offer()
  guard(o,missingLocal);guard(!o.closed,'أُغلق هذا العرض، ولم يعد متاحاً للاختيار.')
  return o
 }
 session.pending=true
 try{
  guard(/^[0-9a-f]{64}$/.test(token),missingLocal)
  const o=await read()
  if(!active())return
  if(type==='local-submit'){
   const save=n=>saveChoice(n,token,e.data.selected,e.data.itemCount)
   if(standalone){
    const next=structuredClone(S);save(next);next.revision++
    await dbput(next);S=next;reindex()
    try{localStorage.setItem('mosh.local.reply',String(S.revision))}catch{}
   }else{
    await commit(save)
    if(active()){
     act.offer(o.id)
     notify('وصلت اختيارات التجربة. راجعها قبل الحجز.')
    }
    return
   }
  }
  send({type:'local-data',data:clientProjection(offer())})
 }catch(err){
  let data
  if(type==='local-submit')try{data=clientProjection(await read())}catch{}
  send({type:'local-error',message:err.message||missingLocal,data})
 }finally{session.pending=false}
})
// Build one PDF at a time. The visible pages and the eventual download share the same bytes.
const pdfLabels={booking:'تأكيد الحجز',offer:'عرض اللوحات الإعلانية',owner:'طلب حجز لوحات',report:'تقرير التركيب'}
let pdfSession=null
function pdfRelease(s){
  if(!s)return
  s.controller?.abort()
  if(s.imageURL)URL.revokeObjectURL(s.imageURL)
  s.imageURL='';s.pages=[];s.file=null
}
sub.addEventListener('close',()=>{
  if(!sub.open&&pdfSession){pdfRelease(pdfSession);pdfSession=null}
})
// Prices live on the offer, in integer cents. Count the physical face/cycle
// items before combining two mandatory faces into one displayed table row.
const priceMoney=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})
const priceDigits=v=>String(v??'').trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)).replace(/[٫،,]/g,'.')
const rateKey=r=>JSON.stringify([r.company,r.size])
function priceGroups(items){
 const rents=new Map(),prints=new Map(),calendar=new Map()
 for(const t of items){
  const {b,c}=byFace.get(t.face),size=priceDigits(b.size).replace(/\s*[xX×*]\s*/g,' × ')
  const key=rateKey({company:c.id,size})
  if(!rents.has(key))rents.set(key,{company:c.id,size,qty:0})
  rents.get(key).qty++
  const period=t.start+'@'+t.end
  if(!calendar.has(period))calendar.set(period,{start:t.start,end:t.end,qty:0})
  calendar.get(period).qty++
  if(!prints.has(size))prints.set(size,{size,qty:0,events:new Map()})
  // Different owners can have weekly and fortnightly cycles. Count physical
  // faces active at the same time, even when their period boundaries differ.
  const events=prints.get(size).events
  const start=kdate(t.start),after=kdate(t.end)+86400000
  events.set(start,(events.get(start)||0)+1)
  events.set(after,(events.get(after)||0)-1)
 }
 for(const g of prints.values()){
  let n=0
  for(const d of [...g.events.keys()].sort((a,b)=>a-b)){n+=g.events.get(d);g.qty=Math.max(g.qty,n)}
  delete g.events
 }
 return {rent:[...rents.values()],print:[...prints.values()],periods:[...calendar.keys()].sort().map(k=>calendar.get(k))}
}
function quoteFor(groups,p,showSize=true){
 if(!p||!groups.rent.length)return
 const lines=[]
 let total=0
 for(const kind of ['rent','print']){
  const print=kind==='print',key=print?r=>r.size:rateKey
  const prices=new Map((Array.isArray(p[kind])?p[kind]:[]).map(r=>[key(r),r]))
  let sum=0
  for(const g of groups[kind]){
   const r=prices.get(key(g))
   guard(r&&Number.isInteger(r.unit)&&r.unit>=0&&r.unit<=999999999,'راجع تسعير العرض. يوجد قياس أو شركة بلا سعر.')
   const qty=print&&r.copies!=null?r.copies:g.qty
   guard(Number.isInteger(qty)&&qty>=0&&(!print||qty<=99999),'راجع عدد الطبعات.')
   if(!qty)continue
   const amount=qty*r.unit
   sum+=amount
   const label=(print?'طباعة اللوحات':'حجز الأوجه الإعلانية')+(showSize&&groups.print.length>1&&g.size?' · '+g.size+' م':'')
   const shared=lines.find(u=>u.kind===kind&&u.label===label&&u.unit===r.unit)
   if(shared){shared.qty+=qty;shared.amount+=amount}
   else lines.push({kind,label,qty,unit:r.unit,amount})
  }
  const discount=p[kind+'Cut']
  guard(Number.isSafeInteger(sum)&&Number.isInteger(discount)&&discount>=0&&discount<=sum,
    print?'حسم الطباعة أكبر من قيمة الطباعة. راجع تسعير العرض.':'حسم الأوجه أكبر من قيمة الحجز. راجع تسعير العرض.')
  total+=sum-discount
 }
 guard(Number.isSafeInteger(total),'قيمة العرض كبيرة جداً. راجع الأسعار.')
 return {lines,rentCut:p.rentCut,printCut:p.printCut,total}
}
// A read-only example uses the same renderer as an actual quotation.
// It never creates an offer or touches real inventory.
act.quoteExample=async()=>{
 const demo={"kind":"offer","title":"نموذج عرض سعر","client":"كتاكيت","documentId":"DEMO","name":"","boardCount":16,"faceCount":69,"plan":{"periods":["01/01/2027 – 14/01/2027","15/01/2027 – 28/01/2027","29/01/2027 – 11/02/2027"],"rows":[{"label":"القصاع – زاوية حديقة برج الروس · وجه واحد","code":"M0001","paired":false,"cells":[{"serial":1},{"serial":2},null]},{"label":"باب توما – ساحة باب توما · الوجه الأول","code":"M0004","paired":true,"cells":[{"serial":3},{"serial":5},null]},{"label":"باب توما – ساحة باب توما · الوجه الثاني","code":"M0004","paired":true,"cells":[{"serial":4},{"serial":6},null]},{"label":"ساحة التحرير – سور مدرسة امية · وجه واحد","code":"M0002","paired":false,"cells":[{"serial":7},{"serial":8},null]},{"label":"الزبلطاني – مدخل سوق الهال · وجه واحد","code":"M0003","paired":false,"cells":[{"serial":9},{"serial":10},{"serial":11}]},{"label":"باب شرقي – الشيخ رسلان للقادم من باب شرقي · الوجه الأول","code":"M0006","paired":true,"cells":[{"serial":12},{"serial":14},{"serial":16}]},{"label":"باب شرقي – الشيخ رسلان للقادم من باب شرقي · الوجه الثاني","code":"M0006","paired":true,"cells":[{"serial":13},{"serial":15},{"serial":17}]},{"label":"باب شرقي – مفرق الغوطة · وجه واحد","code":"M0007","paired":false,"cells":[{"serial":18},{"serial":19},{"serial":20}]},{"label":"دوار البيطرة · الوجه الأول","code":"M0008","paired":true,"cells":[{"serial":21},{"serial":23},{"serial":25}]},{"label":"دوار البيطرة · الوجه الثاني","code":"M0008","paired":true,"cells":[{"serial":22},{"serial":24},{"serial":26}]},{"label":"الدويلعة – موقف  كنيسة مار يوسف · وجه واحد","code":"M0010","paired":false,"cells":[{"serial":27},{"serial":28},{"serial":29}]},{"label":"المزة – مقابل  السيتي مول · وجه واحد","code":"M0024","paired":false,"cells":[{"serial":30},{"serial":31},{"serial":32}]},{"label":"مشروع دمر – سور كازية التعاون · الوجه الأول","code":"M0060","paired":true,"cells":[{"serial":33},{"serial":35},{"serial":37}]},{"label":"مشروع دمر – سور كازية التعاون · الوجه الثاني","code":"M0060","paired":true,"cells":[{"serial":34},{"serial":36},{"serial":38}]},{"label":"مشروع دمر – طلعة الكنيسة باتجاه ضاحية قدسيا · الوجه الأول","code":"M0063","paired":true,"cells":[{"serial":39},{"serial":41},{"serial":43}]},{"label":"مشروع دمر – طلعة الكنيسة باتجاه ضاحية قدسيا · الوجه الثاني","code":"M0063","paired":true,"cells":[{"serial":40},{"serial":42},{"serial":44}]},{"label":"المتحلق الجنوبي الداخل الى دمشق · الوجه الأول","code":"M0077","paired":true,"cells":[{"serial":45},{"serial":47},{"serial":49}]},{"label":"المتحلق الجنوبي الداخل الى دمشق · الوجه الثاني","code":"M0077","paired":true,"cells":[{"serial":46},{"serial":48},{"serial":50}]},{"label":"الربوة – طريق الربوة للذاهب الى مشروع دمر · الوجه الأول","code":"M0081","paired":true,"cells":[{"serial":51},{"serial":53},{"serial":55}]},{"label":"الربوة – طريق الربوة للذاهب الى مشروع دمر · الوجه الثاني","code":"M0081","paired":true,"cells":[{"serial":52},{"serial":54},{"serial":56}]},{"label":"العدوي – مقابل البانوراما المتجه للتروبيكانا · الوجه الأول","code":"M0123","paired":true,"cells":[{"serial":57},{"serial":59},{"serial":61}]},{"label":"العدوي – مقابل البانوراما المتجه للتروبيكانا · الوجه الثاني","code":"M0123","paired":true,"cells":[{"serial":58},{"serial":60},{"serial":62}]},{"label":"المزة – دوار ساحة الهدى · الوجه الأول","code":"M0127","paired":true,"cells":[{"serial":63},{"serial":65},{"serial":67}]},{"label":"المزة – دوار ساحة الهدى · الوجه الثاني","code":"M0127","paired":true,"cells":[{"serial":64},{"serial":66},{"serial":68}]},{"label":"البرامكة – مقابل كلية الاقتصاد · وجه واحد","code":"M0030","paired":false,"cells":[{"serial":69},null,null]}]},"quote":{"lines":[{"kind":"rent","label":"حجز الأوجه الإعلانية","qty":69,"unit":10000,"amount":690000},{"kind":"print","label":"طباعة اللوحات","qty":25,"unit":3000,"amount":75000}],"rentCut":0,"printCut":0,"total":765000},"flatList":true,"columns":[{"key":"code","label":"رقم اللوحة"},{"key":"gov","label":"المحافظة"},{"key":"area","label":"المنطقة"},{"key":"address","label":"الموقع"},{"key":"label","label":"الوجه والاتجاه"},{"key":"size","label":"القياس"},{"key":"period","label":"فترة الحجز"}],"rows":[{"idx":0,"planRow":0,"group":0,"paired":false,"available":true,"code":"M0001","gov":"دمشق","area":"القصاع","address":"زاوية حديقة برج الروس","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":1,"planRow":0,"group":1,"paired":false,"available":true,"code":"M0001","gov":"دمشق","area":"القصاع","address":"زاوية حديقة برج الروس","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":2,"planRow":1,"group":2,"paired":true,"available":true,"code":"M0004","gov":"دمشق","area":"باب توما","address":"ساحة باب توما","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":3,"planRow":2,"group":2,"paired":true,"available":true,"code":"M0004","gov":"دمشق","area":"باب توما","address":"ساحة باب توما","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":4,"planRow":1,"group":4,"paired":true,"available":true,"code":"M0004","gov":"دمشق","area":"باب توما","address":"ساحة باب توما","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":5,"planRow":2,"group":4,"paired":true,"available":true,"code":"M0004","gov":"دمشق","area":"باب توما","address":"ساحة باب توما","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":6,"planRow":3,"group":6,"paired":false,"available":true,"code":"M0002","gov":"دمشق","area":"ساحة التحرير","address":"سور مدرسة امية","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":7,"planRow":3,"group":7,"paired":false,"available":true,"code":"M0002","gov":"دمشق","area":"ساحة التحرير","address":"سور مدرسة امية","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":8,"planRow":4,"group":8,"paired":false,"available":true,"code":"M0003","gov":"دمشق","area":"الزبلطاني","address":"مدخل سوق الهال","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":9,"planRow":4,"group":9,"paired":false,"available":true,"code":"M0003","gov":"دمشق","area":"الزبلطاني","address":"مدخل سوق الهال","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":10,"planRow":4,"group":10,"paired":false,"available":true,"code":"M0003","gov":"دمشق","area":"الزبلطاني","address":"مدخل سوق الهال","label":"وجه واحد","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":11,"planRow":5,"group":11,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":12,"planRow":6,"group":11,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":13,"planRow":5,"group":13,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":14,"planRow":6,"group":13,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":15,"planRow":5,"group":15,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":16,"planRow":6,"group":15,"paired":true,"available":true,"code":"M0006","gov":"دمشق","area":"باب شرقي","address":"الشيخ رسلان للقادم من باب شرقي","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":17,"planRow":7,"group":17,"paired":false,"available":true,"code":"M0007","gov":"دمشق","area":"باب شرقي","address":"مفرق الغوطة","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":18,"planRow":7,"group":18,"paired":false,"available":true,"code":"M0007","gov":"دمشق","area":"باب شرقي","address":"مفرق الغوطة","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":19,"planRow":7,"group":19,"paired":false,"available":true,"code":"M0007","gov":"دمشق","area":"باب شرقي","address":"مفرق الغوطة","label":"وجه واحد","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":20,"planRow":8,"group":20,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":21,"planRow":9,"group":20,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":22,"planRow":8,"group":22,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":23,"planRow":9,"group":22,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":24,"planRow":8,"group":24,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":25,"planRow":9,"group":24,"paired":true,"available":true,"code":"M0008","gov":"دمشق","area":"دوار البيطرة","address":"دوار البيطرة","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":26,"planRow":10,"group":26,"paired":false,"available":true,"code":"M0010","gov":"دمشق","area":"الدويلعة","address":"موقف  كنيسة مار يوسف","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":27,"planRow":10,"group":27,"paired":false,"available":true,"code":"M0010","gov":"دمشق","area":"الدويلعة","address":"موقف  كنيسة مار يوسف","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":28,"planRow":10,"group":28,"paired":false,"available":true,"code":"M0010","gov":"دمشق","area":"الدويلعة","address":"موقف  كنيسة مار يوسف","label":"وجه واحد","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":29,"planRow":11,"group":29,"paired":false,"available":true,"code":"M0024","gov":"دمشق","area":"المزة","address":"مقابل  السيتي مول","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":30,"planRow":11,"group":30,"paired":false,"available":true,"code":"M0024","gov":"دمشق","area":"المزة","address":"مقابل  السيتي مول","label":"وجه واحد","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":31,"planRow":11,"group":31,"paired":false,"available":true,"code":"M0024","gov":"دمشق","area":"المزة","address":"مقابل  السيتي مول","label":"وجه واحد","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":32,"planRow":12,"group":32,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":33,"planRow":13,"group":32,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":34,"planRow":12,"group":34,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":35,"planRow":13,"group":34,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":36,"planRow":12,"group":36,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":37,"planRow":13,"group":36,"paired":true,"available":true,"code":"M0060","gov":"دمشق","area":"مشروع دمر","address":"سور كازية التعاون","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":38,"planRow":14,"group":38,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":39,"planRow":15,"group":38,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":40,"planRow":14,"group":40,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":41,"planRow":15,"group":40,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":42,"planRow":14,"group":42,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":43,"planRow":15,"group":42,"paired":true,"available":true,"code":"M0063","gov":"دمشق","area":"مشروع دمر","address":"طلعة الكنيسة باتجاه ضاحية قدسيا","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":44,"planRow":16,"group":44,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":45,"planRow":17,"group":44,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":46,"planRow":16,"group":46,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":47,"planRow":17,"group":46,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":48,"planRow":16,"group":48,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":49,"planRow":17,"group":48,"paired":true,"available":true,"code":"M0077","gov":"دمشق","area":"المتحلق الجنوبي","address":"المتحلق الجنوبي الداخل الى دمشق","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":50,"planRow":18,"group":50,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":51,"planRow":19,"group":50,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":52,"planRow":18,"group":52,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":53,"planRow":19,"group":52,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":54,"planRow":18,"group":54,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":55,"planRow":19,"group":54,"paired":true,"available":true,"code":"M0081","gov":"دمشق","area":"الربوة","address":"طريق الربوة للذاهب الى مشروع دمر","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":56,"planRow":20,"group":56,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":57,"planRow":21,"group":56,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":58,"planRow":20,"group":58,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":59,"planRow":21,"group":58,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":60,"planRow":20,"group":60,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":61,"planRow":21,"group":60,"paired":true,"available":true,"code":"M0123","gov":"دمشق","area":"العدوي","address":"مقابل البانوراما المتجه للتروبيكانا","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":62,"planRow":22,"group":62,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الأول","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":63,"planRow":23,"group":62,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الثاني","size":"6 × 3","period":"01/01/2027 – 14/01/2027"},{"idx":64,"planRow":22,"group":64,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الأول","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":65,"planRow":23,"group":64,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الثاني","size":"6 × 3","period":"15/01/2027 – 28/01/2027"},{"idx":66,"planRow":22,"group":66,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الأول","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":67,"planRow":23,"group":66,"paired":true,"available":true,"code":"M0127","gov":"دمشق","area":"المزة","address":"دوار ساحة الهدى","label":"الوجه الثاني","size":"6 × 3","period":"29/01/2027 – 11/02/2027"},{"idx":68,"planRow":24,"group":68,"paired":false,"available":true,"code":"M0030","gov":"دمشق","area":"البرامكة","address":"مقابل كلية الاقتصاد","label":"وجه واحد","size":"6 × 3","period":"01/01/2027 – 14/01/2027"}],"sample":true}
 const s={kind:'offer',sample:demo,fields:demo.columns.map(c=>c.key),items:[],pages:[],index:0,imageURL:'',file:null}
 pdfRelease(pdfSession);pdfSession=s
 return renderPreview(s)
}
// A quotation never owns a public token, reserves inventory or changes an offer.
function quoteRecord(o,key,pricing){
 return {id:key,offerId:o.id,client:o.client,...modeData(o.pairMode),...flatData(o),
  items:o.items.map(({face,start,end})=>({face,start,end})),fields:[...o.fields],
  ...(o.emptyPeriods?.length?{emptyPeriods:structuredClone(o.emptyPeriods)}:{}),
  pricing:structuredClone(pricing),createdAt:'',updatedAt:'',total:null}
}
function indexQuotes(){
 if(!Array.isArray(S.quotes))S.quotes=[]
 // Carry forward V18 prices once. The old offer ID makes the conversion
 // deterministic even if the page is reopened before the next local save.
 for(const o of S.offers){
  if(!o.pricing)continue
  if(!S.quotes.some(x=>x.id===o.id)){
   const legacy=quoteRecord(o,o.id,o.pricing)
   try{legacy.total=quoteFor(priceGroups(quoteEligible(o)),legacy.pricing)?.total??null}catch{}
   S.quotes.push(legacy)
  }
  delete o.pricing
 }
 for(const p of S.quotes)markSale(p.items,p.pairMode)
}
const quotation=k=>S.quotes.find(x=>x.id===k)
const quoteRef=o=>'Q-'+o.id.slice(0,8).toUpperCase()
function quoteEligible(o){
 return o.items.filter(t=>{
  const st=offerState(t,o.client)
  return st.available||st.availabilityNote==='تم تأكيد الحجز'
 })
}
function pricePage(){
 main.innerHTML=title('عروض مسعّرة',btn('quoteStart','تسعير جديد','Plus','gold'))+
  `<section class="panel priceArchive"><div class="line tabletop wrapit">${searchBox('اسم الزبون أو رقم عرض السعر…')}<small>بتلاقي النسخة بلا أسعار ضمن «العروض».</small></div><div id="cardlist"></div></section>`
 priceRows()
}
function priceRows(){
 const rows=S.quotes.filter(x=>matches([x.client,quoteRef(x)],q))
 $('#cardlist').innerHTML=rows.map(x=>{
  const timestamp=x.updatedAt||x.createdAt,day=timestamp?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus'}).format(new Date(timestamp)):''
  const times=x.items.map(t=>t.start).sort()
  const until=x.items.map(t=>t.end).sort().at(-1)
  const span=fmt(times[0])+' – '+fmt(until)
  const eligible=quoteEligible(x)
  let now=null
  try{now=quoteFor(priceGroups(eligible),x.pricing)?.total??null}catch{}
  const saved=Number.isSafeInteger(x.total)?x.total:null
  const warn=!eligible.length?'لم تعد الأوجه متاحة':now==null?'راجع التسعير قبل التصدير':now!==saved&&saved!=null?'تغيّر المتاح. المبلغ الحالي '+priceMoney(now):eligible.length<x.items.length?'بعض الأوجه غير متاحة':''
  const amount=saved??now
  return `<article class="tabrow quoteRecord">
   <div class="qrName"><h3><bdi>${esc(x.client)}</bdi></h3><small><bdi dir="ltr">${esc(quoteRef(x))}</bdi>${day?' · '+day:''}</small></div>
   <div class="qrDates"><bdi dir="ltr">${span}</bdi><small>${summary(x.items)}</small></div>
   <div class="qrAmount"><bdi dir="ltr">${amount==null?'—':priceMoney(amount)}</bdi><small>${warn?'المبلغ عند الحفظ':'الصافي'}</small></div>
   <div class="actions">
    ${btn('editQuote','تعديل عرض السعر','Pencil','soft sm',x.id)}
    ${btn('quotePdf','PDF مسعّر','FileText','gold sm',x.id)}
    ${btn('quotePlain','PDF بلا أسعار','','sm',x.id)}
    ${btn('quoteExcel','Excel','FileSpreadsheet','sm',x.id)}
    ${btn('deleteQuote','','Trash2','iconbtn flat neg removeShortcut',x.id,'title="حذف عرض السعر" aria-label="حذف عرض السعر"')}
   </div>${warn?'<small class="qrWarn">'+esc(warn)+'</small>':''}
  </article>`
 }).join('')||empty(q?'ما في نتائج مطابقة':'ما في عروض مسعّرة بعد',q?'جرّب اسم الزبون أو رقم العرض.':'اختَر عرض زبون وأدخل أسعار الأوجه والطباعة لحفظ نسخة هون.','NotepadText',btn('quoteStart','تسعير عرض','Plus','soft'))
}
act.deleteQuote=k=>{
 const x=quotation(k)
 guard(x,'عرض السعر غير موجود.')
 confirmRemoval('حذف عرض السعر',esc(x.client)+' · '+esc(quoteRef(x)),
 '<p>رح تنحذف هالنسخة المسعّرة فقط. العرض الأصلي وباقي التسعيرات والحجوزات بتضل محفوظة.</p>',
 'حذف عرض السعر',n=>{n.quotes=n.quotes.filter(z=>z.id!==k)},()=>{},'تم حذف عرض السعر')
}
async function latestQuote(k){
 const before=S
 if(!memory){
  const next=offline?await dbget():(await request('/api/revision')).revision!==before.revision?await request('/api/state'):null
  if(S===before&&next?.revision>before.revision){
   S=next;reindex();render();needRefresh=false
  }
 }
 const x=quotation(k)
 guard(x,'عرض السعر غير موجود. راجع قائمة التسعير.')
 return x
}
async function quoteDocument(k,fmt,plain=false){
 const x=await latestQuote(k)
 const date=x.updatedAt||x.createdAt
 const s={format:fmt,kind:'offer',quoteId:x.id,plain,client:x.client,items:x.items,fields:x.fields,
   documentId:x.id.slice(0,8).toUpperCase(),...flatData(x),revision:S.revision,
   issueDate:date?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Damascus'}).format(new Date(date)):'',
   omit:new Set(),pages:[],imageURL:'',file:null,index:0}
 if(fmt==='xlsx'){
  await window.exportDoc(fmt,pdfPayload(s));notify('تم تجهيز عرض السعر');return
 }
 pdfRelease(pdfSession);pdfSession=s
 return renderPreview(s)
}
act.quotePdf=k=>quoteDocument(k,'pdf')
act.quotePlain=k=>quoteDocument(k,'pdf',true)
act.quoteExcel=k=>quoteDocument(k,'xlsx')
act.editQuote=async k=>{
 const x=await latestQuote(k)
 pdfRelease(pdfSession);pdfSession=null
 return priceEditor(x,true)
}

act.quickPrice=async key=>{
 const o=ofr(key)
 guard(o&&!o.closed,'اختَر عرضاً مفتوحاً من قائمة العروض.')
 act.offer(o.id)
 return act.price(o.id)
}
act.pickForQuote=()=>{act.close();if(page!=='stock')setPage('stock');else $('#results')?.scrollIntoView?.({block:'nearest'})}
act.quoteStart=()=>{
 if(page==='stock'&&chosen.size)return prepareOffer(true)
 const offers=S.offers.filter(o=>!o.closed)
 const choices=offers.map(o=>{
  const times=uniq(o.items.map(dates))
  const caption=times.length===1?times[0]:times[0]+' · '+times.length+' فترات'
  return [o.id,o.client+'   ·   ‎'+caption+'‎']
 })
 modal('تسعير جديد',`<div class="quoteLaunch">
  ${choices.length?`<div class="quoteSaved">${lbl('اختَر عرض الزبون',sel('quotePick',choices[0][0],choices))}${btn('pricePicked','إدخال الأسعار','NotepadText','soft')}</div>`:''}
  <div class="quoteHint"><div><strong>عرض سعر جديد</strong><small>حدّد الأوجه والفترات، ثم اضغط «عرض سعر».</small></div>${btn('pickForQuote','اختيار اللوحات','PanelTop')}</div>
  <section class="quoteTry">
   <div><strong>نموذج عرض سعر جاهز</strong><small>كتاكيت · 3 فترات · 69 وجهًا و25 طبعة</small></div>
   ${btn('quoteExample','معاينة النموذج PDF','Eye','gold')}
  </section>
 </div>`)
}
act.pricePicked=()=>act.quickPrice(val('quotePick'))

act.price=async k=>{
 const o=await currentOffer(k)
 if(!dlg.open||sub.open||$('#review')?.dataset.openOffer!==k)return
 return priceEditor(o,false)
}
function priceEditor(o,isEdit){
 const k=o.id,prev=isEdit?o.pricing:null
 // Quotes own a copy of their slots. When editing, the original offer also
 // supplies extra choices, including slots removed from this copy earlier.
 const original=isEdit?ofr(o.offerId):o
 const eligible=isEdit?quoteEligible(o):o.items.filter(t=>offerState(t,o.client).available)
 const allowedSlots=new Set(eligible.map(slotKey)),existing=new Set(o.items.map(slotKey))
 const pool=[...eligible]
 if(isEdit&&original&&readMode(original.pairMode)===readMode(o.pairMode)){
  for(const t of original.items)if(!existing.has(slotKey(t))&&offerState(t,o.client).available)pool.push(t)
 }
 const chosenUnits=new Set(eligible.map(tokenFor)),distinct=new Map()
 for(const it of pool)if(!distinct.has(tokenFor(it)))distinct.set(tokenFor(it),it)
 const units=[...distinct.values()],allGroups=priceGroups(pool)
 let active=eligible,groups=priceGroups(active)
 const unitRows=()=>units.map((it,i)=>{
  const v=display(it)
  return `<label class="choice entry"><input type="checkbox" data-quote-unit="${i}" ${is(chosenUnits.has(tokenFor(it)))}><span><bdi class="accent">${esc(v.code)}</bdi> · ${esc(locationText(v.area,v.address))}<small>${esc(v.paired?'الوجهان معاً':v.label)} · ${period(it)}</small></span></label>`
 }).join('')
 const inputs=[],editor=[]
 const keyFor=kind=>kind==='rent'?rateKey:r=>r.size
 const input=(id,v,label,integer=false)=>{
  inputs.push(id)
  return '<input type="text" id="'+id+'" value="'+esc(v)+'" aria-label="'+esc(label)+'" autocomplete="off" placeholder="'+(integer?'':'السعر')+'" inputmode="'+(integer?'numeric':'decimal')+'" dir="ltr" maxlength="14">'
 }
 const fromCents=v=>Number.isInteger(v)?v/100:''
 const body=['rent','print'].map(kind=>{
  const isPrint=kind==='print',key=keyFor(kind)
  const known=new Map((prev?.[kind]||[]).map(r=>[key(r),r]))
  return allGroups[kind].map((g,i)=>{
   const r=known.get(key(g)),stem='price'+kind+i
   const owner=isPrint?'':byCo.get(g.company).name+' · '
   const description=owner+(g.size?g.size+' م':'بدون قياس')
   const label=isPrint?'الطباعة':'حجز الأوجه'
   const item={kind,g,stem,manual:isPrint&&r?.copies!=null}
   editor.push(item)
   return `<tr id="${stem}Row"><th scope="row">${label}<small>${esc(description)}</small></th>
    <td>${isPrint?input(stem+'Copies',r?.copies??g.qty,'كم وجه بدك تطبع؟ '+description,true):'<span id="'+stem+'Qty">'+g.qty+'</span>'}</td>
    <td>${input(stem,fromCents(r?.unit),(isPrint?'سعر الطبعة ':'سعر الوجه للدورة ')+description)}</td>
    <td><bdi dir="ltr" id="${stem}Total"></bdi></td></tr>`+
    (isPrint?`<tr class="suggestPrint" id="${stem}Hint"><td colspan="4">${ic('Printer')} كم وجه بدك تطبع؟ أكبر عدد بنفس الوقت <b id="${stem}Peak">${g.qty}</b> وجه.
      ${btn('priceAuto','استخدم المقترح','','sm soft',i,'id="'+stem+'Auto" hidden')}</td></tr>`:'')
  }).join('')
 }).join('')
 const showPeriods=()=>groups.periods.map(t=>`<span>${period(t)} <b>${t.qty} وجه</b></span>`).join('')
 const cuts=['rent','print'].map(kind=>lbl(kind==='rent'?'حسم الأوجه':'حسم الطباعة',input('cut'+kind,fromCents(prev?.[kind+'Cut']??0),kind==='rent'?'حسم الأوجه':'حسم الطباعة'))).join('')
 const titleText=isEdit?'تعديل عرض السعر · '+quoteRef(o):'تسعير العرض · '+o.client
 modal(titleText,body?`<div class="quotePricingMeta">
   ${field('اسم الزبون في عرض السعر','priceClient',o.client,'required maxlength="120" autocomplete="off"')}
   <small>${isEdit?'التغييرات بتنحفظ على هالنسخة فقط.':'أدخل أسعار هالزبون بالدولار. بينحفظ العرض الأصلي بلا أسعار.'}</small>
  </div>
  <div class="periodStrip pricePeriods" id="pricePeriods">${showPeriods()}</div>
  <details class="quoteChoices"><summary>الأوجه والفترات (<b id="quoteUnitCount">${active.length}</b>)</summary>
   <small>حدّد الأوجه اللي بدك تسعّرها من العرض. التغيير بينطبق على نسخة السعر فقط.</small>
   <div class="tools">${btn('quoteUnitsAll','تحديد الكل','','sm','','id="quoteUnitsAll"')}${clearChoices('quoteUnitsClear')}</div>
   <div class="sheet" id="quoteUnits">${unitRows()}</div>
  </details>
  <div class="priceBox"><table><thead><tr><th>البند</th><th>العدد</th><th>سعر الوحدة ($)</th><th>الإجمالي</th></tr></thead><tbody>${body}</tbody></table></div>
  <details class="priceDiscount" ${prev?.rentCut||prev?.printCut?'open':''}><summary>إضافة حسم</summary>
   <div class="two">${cuts}</div><small>كل مبلغ بالدولار، يُخصم مرة واحدة.</small></details>
  <div class="line"><strong>الصافي للزبون</strong><strong class="accent" id="priceTotal" dir="ltr"></strong></div>
  <small>${eligible.length<o.items.length?'الأوجه غير المتاحة مستبعدة من السعر. ':''}سعر الوجه لكل دورة، والطباعة لكل طبعة فعلية.</small><div id="priceProblem" role="alert" hidden></div>`:
  'ما في أوجه متاحة للتسعير.',
  btn('subclose','رجوع')+(body?btn('priceSave',isEdit?'حفظ التعديلات ومعاينة PDF':'حفظ عرض السعر ومعاينته','Eye','gold',k,'id="priceSave"'):''),true,true)
 const persist=async pricing=>{
  guard(isEdit?quotation(k)===o:ofr(k)===o&&!o.closed,'تغيّر العرض. أعد فتح التسعير.')
  const client=val('priceClient')
  guard(client&&client.length<=120,'اكتب اسم الزبون.')
  const balance=quoteFor(groups,pricing)
  const at=new Date().toISOString()
  const copy=isEdit?{...o,pricing}:quoteRecord({...o,items:active},id(),pricing)
  copy.client=client
  // A later conflicting booking remains visible on an existing quote. It
  // is excluded from both the unit price and the printing recommendation.
  const keepBlocked=isEdit?o.items.filter(t=>!allowedSlots.has(slotKey(t))):[]
  copy.items=[...active,...keepBlocked].map(({face,start,end})=>({face,start,end}))
  const owners=new Set(copy.items.map(t=>byFace.get(t.face).c.id))
  const datesUsed=new Set(copy.items.map(t=>byFace.get(t.face).c.id+'@'+t.start))
  if(copy.emptyPeriods)copy.emptyPeriods=copy.emptyPeriods.filter(p=>owners.has(p.company)&&!datesUsed.has(p.company+'@'+p.start))
  markSale(copy.items,copy.pairMode)
  checkPairSelection(copy.items)
  guard(quoteEligible(copy).length===active.length,'تغيّر توفّر الأوجه مع اسم الزبون. راجع الأوجه المتاحة.')
  if(!isEdit)copy.createdAt=at
  copy.updatedAt=at;copy.total=balance.total
  const button=$('#priceSave')
  await commit(n=>{
   const p=isEdit?n.quotes.findIndex(x=>x.id===k):-1
   if(isEdit){guard(p!==-1,'عرض السعر غير موجود.');n.quotes.splice(p,1)}
   n.quotes.unshift(copy)
  })
  if(!sub.open||button!==$('#priceSave'))return
  act.close();setPage('pricing')
  await act.quotePdf(copy.id)
  notify(isEdit?'تم حفظ تعديلات عرض السعر.':'انحفظت نسخة ضمن «عروض مسعّرة».')
 }
 if(!body)return
 function update(){
  const p={rent:[],print:[]}
  let issue=active.length?'':'حدّد وجهاً واحداً على الأقل.'
  function number(id,whole=false,optional=false){
   const field=$('#'+id),s=priceDigits(field.value)
   const valid=whole?/^\d{1,5}$/.test(s):(!s&&optional)||/^(?:\d{1,7}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s)
   field.setAttribute('aria-invalid',String(!valid&&!!s))
   if(!valid){issue=issue||(whole?'عدد الطبعات من 0 إلى 99999.':!s?'أدخل سعر كل بند أو اكتب صفر للمجاني.':'أدخل مبلغاً موجباً أو صفراً بمنزلتين عشريتين كحد أقصى.');return null}
   if(whole)return Number(s)
   const [units,cents='']=s.split('.')
   return Number(units)*100+Number(cents.padEnd(2,'0'))
  }
  for(const {kind,g,stem,manual} of editor){
   if(!g.qty)continue
   const print=kind==='print'
   const qty=manual?number(stem+'Copies',true):g.qty
   const unit=number(stem,false,qty===0)
   if(print)$('#'+stem+'Auto').hidden=!manual
   $('#'+stem+'Total').textContent=unit==null||qty==null?'—':priceMoney(qty*unit)
   p[kind].push({size:g.size,unit,...(print?{copies:manual?qty:null}:{company:g.company})})
  }
  p.rentCut=number('cutrent',false,true);p.printCut=number('cutprint',false,true)
  let q
  if(!issue)try{q=quoteFor(groups,p)}catch(e){issue=e.message}
  $('#priceSave').disabled=!!issue
  $('#priceTotal').textContent=q?priceMoney(q.total):'—'
  const problem=$('#priceProblem')
  problem.hidden=!issue;problem.textContent=issue
  return q?p:null
 }
 for(const id of inputs){
  const el=$('#'+id),item=editor.find(r=>r.stem+'Copies'===id)
  el.onfocus=()=>el.select()
  el.oninput=()=>{if(item)item.manual=true;update()}
  el.onblur=()=>{
   el.value=priceDigits(el.value)
   if(item&&!el.value){el.value=item.g.qty;item.manual=false}
   update()
  }
 }
 function refreshUnits(){
  active=pool.filter(t=>chosenUnits.has(tokenFor(t)))
  groups=priceGroups(active)
  const groupMaps={}
  for(const kind of ['rent','print'])groupMaps[kind]=new Map(groups[kind].map(g=>[keyFor(kind)(g),g.qty]))
  for(const {kind,g,stem,manual} of editor){
   g.qty=groupMaps[kind].get(keyFor(kind)(g))||0
   $('#'+stem+'Row').hidden=!g.qty
   if(kind==='rent')$('#'+stem+'Qty').textContent=g.qty
   else{
    $('#'+stem+'Hint').hidden=!g.qty
    $('#'+stem+'Peak').textContent=g.qty
    if(!manual)$('#'+stem+'Copies').value=g.qty
   }
  }
  $('#pricePeriods').innerHTML=showPeriods()
  $('#quoteUnitCount').textContent=String(active.length)
  $('#quoteUnitsClear').disabled=!chosenUnits.size
  $('#quoteUnitsAll').disabled=chosenUnits.size===units.length
  update()
 }
 const bulkUnits=checked=>{
  chosenUnits.clear()
  if(checked)for(const key of distinct.keys())chosenUnits.add(key)
  for(const box of $$('#quoteUnits input[data-quote-unit]'))box.checked=checked
  refreshUnits()
 }
 act.quoteUnitsAll=()=>bulkUnits(true)
 act.quoteUnitsClear=()=>bulkUnits(false)
 $('#quoteUnits').onchange=e=>{
  const box=e.target
  if(box.dataset.quoteUnit===undefined)return
  const it=units[Number(box.dataset.quoteUnit)]
  if(!it)return
  const key=tokenFor(it)
  if(box.checked)chosenUnits.add(key);else chosenUnits.delete(key)
  refreshUnits()
 }
 act.priceAuto=i=>{
  const item=editor.find(r=>r.stem==='priceprint'+i)
  item.manual=false;$('#'+item.stem+'Copies').value=item.g.qty;update()
 }
 act.priceSave=async()=>{
  const p=update()
  if(p)await persist(p)
 }
 refreshUnits()
}

function expandForPrint(items){
 const out=[]
 for(const t of items){
  guard(!undated(t),'حدّد مدة الحجز أولاً.')
  if(dayItems.has(t)){out.push(t);continue}
  const days=byFace.get(t.face).c.days
  guard(days>=1,'راجع مدة دورة الشركة.')
  for(let start=t.start;start<=t.end;start=shift(start,days)){
   const through=shift(start,days-1)
   out.push(tagFace({face:t.face,start,end:through<t.end?through:t.end,status:t.status},itemMode(t)))
  }
 }
 return out
}
function ownerPrint(selected,fields){
 const show=k=>fields.includes(k)
 const runs=installationRuns(selected.map(({face,start,end})=>({face,start,end})))
 markSale(runs,itemMode(selected[0]))
 const map=new Map()
 for(const t of runs){
  const k=tokenFor(t)
  if(!map.has(k))map.set(k,[])
  map.get(k).push(t)
 }
 const lines=[...map.values()].map(group=>{
  const rows=group.map(t=>display(t)),r=rows[0],t=group[0]
  const sites=rows.map(x=>locationText(show('area')?x.area:'',show('address')?x.address:''))
  const generic=rows.every(x=>/^الوجه (الأول|الاول|الثاني|1|2)$/.test(x.label))
  const showDirections=show('label')&&r.paired&&!generic
  const different=new Set(sites).size>1
  const site=different?sites.map((s,i)=>[s,showDirections?rows[i].label:''].filter(Boolean).join(' · ')).join('\n'):sites[0]
  const face=r.paired?['الوجهان معاً',showDirections&&!different?rows.map(x=>x.label).join(' / '):''].filter(Boolean).join('\n'):(show('label')?r.label:'')
  return {ref:r.ref,code:show('code')?r.code:'',gov:show('gov')?r.gov:'',size:show('size')?r.size:'',site,face,paired:r.paired,start:fmt(t.start),end:fmt(t.end)}
 })
 const periods=priceGroups(expandForPrint(selected)).periods.map(t=>({period:dates(t),count:t.qty}))
 return {lines,periods}
}

function pdfPayload(s){
  const {kind,items,fields,client,omit}=s,title=pdfLabels[kind]
  const selected=items.filter(t=>!omit.has(tokenFor(t)))
  guard(selected.length,'حدّد وجهاً واحداً على الأقل.')
  // Keep the same offer numbers as the customer link after hiding rows in a PDF copy.
  const rows=project(items,fields,kind==='offer'?client:undefined).filter((r,i)=>!omit.has(tokenFor(items[i])))
  if(s.quoteId)for(const row of rows)if(row.availabilityNote==='تم تأكيد الحجز'){row.available=true;delete row.availabilityNote}
  const boardCount=uniq(selected.map(i=>byFace.get(i.face).b.id)).length
  const faceCount=s.quoteId?rows.filter(r=>r.available).length:salesCount(selected,kind==='offer')
  if(kind==='report')for(const row of rows){
    const b=byFace.get(items[row.idx].face).b
    row.boardName=locationText(b.area,b.address)
    if(!row.photo)row.date=''
    if(!row.photo&&outOfService(items[row.idx]))row.awaitingInstall=true
  }
  if(kind==='booking')for(const row of rows){row.available=true;delete row.availabilityNote}
  const plan=kind==='offer'?planFor(items,rows,publicEmpty(s.quoteId?quotation(s.quoteId):ofr(s.offerId),fields)):kind==='booking'?planFor(items,rows):undefined
  const pricing=kind==='offer'&&s.quoteId&&!s.plain?quotation(s.quoteId)?.pricing:null
  const quote=pricing?quoteFor(priceGroups(selected.filter((t,i)=>rows[i].available)),pricing,fields.includes('size')):null
  if(s.quoteId&&!s.plain)guard(quote,'ما عاد في أوجه متاحة للتسعير. راجع النسخة بلا أسعار.')
  return {kind,title,client,documentId:s.documentId,...(s.issueDate?{issueDate:s.issueDate}:{}),...(kind==='owner'&&s.format==='pdf'?{request:ownerPrint(selected,fields)}:{}),name:'',boardCount,faceCount,plan,...(quote?{quote}:{}),...(kind==='offer'?flatData(s):kind==='booking'?{flatList:true}:{}),filename:`MOSH - ${title} - ${client}`,columns:fields.map(key=>({key,label:labels[key]})),rows}
}
async function exportList(format,kind,client,items,fields,offer,documentId=''){
  const s={format,kind,client,items,fields,documentId:String(documentId||offer?.id||'').slice(0,8).toUpperCase(),offerId:offer?.id,...flatData(offer),revision:S.revision,template:fields.join(','),omit:new Set(),pages:[],index:0,imageURL:'',file:null}
  guard(items.length,'لا توجد عناصر للتصدير.')
  if(format!=='pdf'){
    notify('جارٍ تجهيز الملف…')
    await window.exportDoc(format,pdfPayload(s))
    notify('تم تجهيز الملف')
    return
  }
  pdfRelease(pdfSession);pdfSession=s
  return renderPreview(s)
}
function pdfControls(s){
  const at=s.index, n=s.pages.length
  $('#pdfPrev').disabled=at<=0
  $('#pdfNext').disabled=at+1>=n
  $('#pdfPage').value=String(at)
  $('#pdfZoom').disabled=!n
  $('#pdfDownload').disabled=!(s.file&&s.loaded)
}
function pdfShowPage(i){
  const s=pdfSession
  if(!s||!s.pages[i]||s.editing||!sub.open)return
  const img=$('#pdfPaper'),stage=$('#pdfStage')
  if(s.imageURL)URL.revokeObjectURL(s.imageURL)
  s.index=i;s.imageURL=URL.createObjectURL(s.pages[i]);s.loaded=false
  const current=s.imageURL
  img.onload=()=>{
    if(pdfSession!==s||s.imageURL!==current||!sub.open||s.editing)return
    s.loaded=true;pdfControls(s)
    stage.scrollTop=0;stage.scrollLeft=0
  }
  img.onerror=()=>{
    if(pdfSession===s&&s.imageURL===current&&sub.open&&!s.editing){
      s.loaded=false;pdfControls(s);$('#pdfInfo').textContent='تعذّر عرض الصفحة. أعد المحاولة.'
    }
  }
  img.alt='الصفحة '+(i+1)+' من '+s.total+' من '+pdfLabels[s.kind]
  img.src=current;img.hidden=false;$('#pdfWait').hidden=true
  pdfControls(s)
}
act.pdfPrev=()=>pdfShowPage(pdfSession.index-1)
act.pdfNext=()=>pdfShowPage(pdfSession.index+1)
act.pdfZoom=()=>{
  let el=$('#pdfStage'),large=el.classList.toggle('enlarged')
  $('#pdfZoom').textContent=large?'تصغير':'تكبير'
  $('#pdfZoom').setAttribute('aria-pressed',String(large))
  el.scrollTop=el.scrollLeft=0
}
function pdfFrame(s){
  const edit={booking:'تعديل نسخة التأكيد',offer:'تعديل العرض',owner:'تعديل الطلب',report:'تعديل التقرير'}[s.kind]
  const grid=!s.sample&&s.kind==='offer'&&periodTable(s)&&s.fields.includes('period')&&
    (differentPeriods(s.items.filter(t=>!s.omit.has(tokenFor(t))))||publicEmpty(s.quoteId?quotation(s.quoteId):ofr(s.offerId),s.fields).length>0)
  const label=s.sample?'نموذج عرض سعر · كتاكيت':s.quoteId?(s.plain?'معاينة بلا أسعار':'معاينة عرض السعر')+' · Q-'+s.documentId:'معاينة '+pdfLabels[s.kind]
  modal(label+(grid?' · جدول الفترات':''),
    `<div class="pdfTools">
      <div class="row" id="pdfNav" hidden>
        ${iconBtn('pdfPrev','الصفحة السابقة','ChevronRight','','id="pdfPrev" disabled')}
        <select id="pdfPage" aria-label="انتقل إلى الصفحة"></select>
        ${iconBtn('pdfNext','الصفحة التالية','ChevronLeft','','id="pdfNext" disabled')}
      </div>
      <span id="pdfInfo" role="status">جارٍ تجهيز المعاينة…</span>
      ${btn('pdfZoom','تكبير','','sm','','id="pdfZoom" aria-pressed="false" disabled')}
    </div>
    <div id="pdfStage" dir="rtl" tabindex="0" aria-label="معاينة صفحات الملف">
      <div id="pdfWait">جارٍ تجهيز المعاينة…</div><img id="pdfPaper" alt="" hidden>
    </div>`,
    (s.sample?btn('subclose','رجوع'):btn('pdfEdit',s.quoteId&&!s.plain?'تعديل عرض السعر':edit,'Pencil','','','id="pdfEdit"'))+btn('pdfDownload',s.sample?'تنزيل نموذج PDF':'تنزيل PDF','Download','gold','','id="pdfDownload" disabled'),
    'pdfDialog',true)
  $('#pdfPage').onchange=e=>pdfShowPage(+e.target.value)
  $('#pdfPaper').onclick=act.pdfZoom
  $('#pdfStage').onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)&&!e.currentTarget.classList.contains('enlarged')){
      e.preventDefault();pdfShowPage(s.index+(e.key==='ArrowLeft'?1:-1))
    }
  }
}
function offerStamp(s){
 return JSON.stringify([s.items.map(t=>{
  const r=byFace.get(t.face)
  return [offerState(t,s.client).availabilityNote||'',r.c.id,r.b.size]
 })])
}
async function renderPreview(s){
  if(s.offerId)s.stateKey=offerStamp(s)
  pdfRelease(s)
  s.index=0;s.loaded=false;s.editing=false;s.total=0
  const controller=s.controller=new AbortController(),signal=controller.signal
  const live=()=>pdfSession===s&&sub.open&&!signal.aborted
  pdfFrame(s)
  try{
    const file=await window.preparePDF(s.sample||pdfPayload(s),{signal,onPage:(image,i,total)=>{
      if(!live())return
      s.pages[i]=image;s.total=total
      const selector=$('#pdfPage')
      selector.add(new Option('صفحة '+(i+1)+' من '+total,String(i)))
      $('#pdfNav').hidden=total<2
      $('#pdfInfo').textContent='تجهيز '+(i+1)+' من '+total
      if(i===0)pdfShowPage(0)
      else pdfControls(s)
    }})
    if(!live())return
    s.file=file
    $('#pdfInfo').textContent=s.total===1?'صفحة واحدة':''
    pdfControls(s)
  }catch(e){
    if(!live())return
    pdfRelease(s)
    $('#pdfPaper').hidden=true;$('#pdfWait').hidden=false;$('#pdfNav').hidden=true
    $('#pdfWait').textContent=e.message||'تعذّر تجهيز الملف.'
    $('#pdfInfo').textContent='تعذّرت المعاينة'
    $('#pdfZoom').disabled=true;$('#pdfDownload').disabled=true
  }
}
act.pdfDownload=async()=>{
  const s=pdfSession
  if(!s?.file||s.editing||!s.loaded||!sub.open)return
  if(s.quoteId&&!memory){
   const latest=await latestQuote(s.quoteId)
   if(s!==pdfSession||!s.file||!sub.open||s.editing)return
   if(s.revision!==S.revision){
    await quoteDocument(latest.id,'pdf',s.plain)
    notify('تغيّرت البيانات. راجع المعاينة المحدّثة ثم اضغط تنزيل مجدداً.')
    return
   }
  }
  if(s.offerId&&!memory){
   const o=await currentOffer(s.offerId)
   if(s!==pdfSession||!s.file||!sub.open||s.editing)return
   if(s.revision!==S.revision){
    if(periodTable(o)!==periodTable(s)||o.fields.join(',')!==s.template||itemMode(o.items[0])!==itemMode(s.items[0])||o.items.length!==s.items.length||o.items.some((t,i)=>slotKey(t)!==slotKey(s.items[i])||t.end!==s.items[i].end)){
     act.offer(o.id);notify('تغيّرت تفاصيل العرض. افتح معاينة جديدة قبل التنزيل.',true);return
    }
    s.items=o.items;s.revision=S.revision
    if(s.stateKey!==offerStamp(s)){
     await renderPreview(s)
     if(s.file&&s===pdfSession)notify('تغيّرت تفاصيل العرض. راجع المعاينة المحدّثة ثم اضغط تنزيل مجدداً.')
     return
    }
   }
  }
  const a=document.createElement('a'),source=URL.createObjectURL(s.file.blob)
  a.href=source;a.download=s.file.filename
  a.hidden=true;sub.append(a)
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(source),60000)}
}
act.pdfEdit=()=>{
  const s=pdfSession
  if(!s||!sub.open||s.sample)return
  if(s.quoteId&&!s.plain)return act.editQuote(s.quoteId)
  if(s.kind==='report'){
    // Leave the original photo editor and scroll position intact.
    const panel=it=>byFace.get(it.face).b.id+'@'+it.start+'@'+it.end
    const ids=uniq(s.items.map(panel)).slice(s.index*2,s.index*2+2)
    const row=s.items.findIndex(it=>ids.includes(panel(it)))
    sub.close()
    const proofs=$('#proofs')
    if(proofs&&proofs.children[row])proofs.children[row].scrollIntoView({block:'nearest'})
    return
  }
  const offer=s.kind==='offer'||s.kind==='booking', keys=s.kind==='booking'?def:offer?options:['ref','code','gov','area','address','label','size','period']
  // This form only changes a PDF copy. The reservation, link and Excel file keep their data.
  s.editing=true;pdfRelease(s)
  const groups=new Map()
  for(const it of s.items){
    const token=tokenFor(it)
    if(!groups.has(token))groups.set(token,it)
  }
  s.tokens=[...groups.keys()]
  modal(s.kind==='booking'?'تعديل نسخة تأكيد الحجز':offer?'تعديل نسخة العرض':'تعديل نسخة طلب الحجز',
    `<div class="msg">التعديل على نسخة PDF فقط. ${s.kind==='offer'?'رابط الزبون بيضل متل ما هو.':'الحجز الأساسي بيضل متل ما هو.'}</div>
    ${field(offer?'اسم الزبون':'الشركة المالكة','pdfClient',s.client,offer?'required maxlength="120"':'readonly')}
    <div class="box"><h3>التفاصيل الظاهرة</h3><div class="three">
    ${keys.map(k=>`<label class="choice"><input name="pdfField" type="checkbox" value="${k}" ${is(s.fields.includes(k))} ${dis(!offer&&['ref','period'].includes(k)||offer&&k==='period'&&recurring(s.items))}>${labels[k]}</label>`).join('')}
    </div></div>
    <details class="pdfRows"><summary>الأوجه الظاهرة في الملف</summary>
    <div class="tools">${btn('pdfRowsAll','تحديد الكل','','sm')}${clearChoices('pdfRowsClear')}</div><div class="sheet">${[...groups].map(([token,it],j)=>{
      const r=display(it)
      return `<label class="entry choice"><input name="pdfRow" value="${j}" type="checkbox" ${is(!s.omit.has(token))}><span><bdi class="accent">${esc(offer?r.code:r.ref)}</bdi> · ${esc(locationText(r.area,r.address))}<small>${esc(r.paired?'الوجهان معاً':r.label)} · ${period(it)}</small></span></label>`
    }).join('')}</div></details>`,
    btn('pdfCancel','تراجع')+btn('pdfApply','معاينة التعديلات','Eye','gold'),true,true)
}
act.pdfRowsAll=()=>{for(const box of $$('input[name=pdfRow]'))box.checked=true}
act.pdfRowsClear=()=>{for(const box of $$('input[name=pdfRow]'))box.checked=false}
act.pdfCancel=()=>renderPreview(pdfSession)
act.pdfApply=()=>{
  const s=pdfSession
  const client=s.kind==='owner'?s.client:val('pdfClient')
  guard(client,'اكتب اسم الزبون.')
  const fields=$$('input[name=pdfField]:checked').map(el=>el.value)
  guard(fields.length,'اختر تفصيلاً واحداً على الأقل.')
  const omit=new Set($$('input[name=pdfRow]:not(:checked)').map(el=>s.tokens[+el.value]))
  guard(omit.size<s.tokens.length,'حدّد وجهاً واحداً على الأقل.')
  Object.assign(s,{client,fields,omit})
  return renderPreview(s)
}
// Recheck staff previews against the latest saved state, including a confirmation
// made in another tab. Choices in the review list stay attached to the same slots.
async function currentOffer(k){
 const before=S,old=ofr(k)
 guard(old&&!old.closed,'هذا العرض مغلق.')
 if(memory)return old
 let fresh=offline?await dbget():null
 if(!offline&&(await request('/api/revision')).revision!==before.revision)fresh=await request('/api/state')
 guard(!saving,'انتظر حتى يكتمل الحفظ.')
 if(S===before&&fresh&&fresh.revision>before.revision){
  const picked=new Set([...selectedItems].map(i=>old.items[i]).filter(Boolean).map(slotKey))
  S=fresh;reindex();render()
  const o=ofr(k)
  if(!o||o.closed){
   if(dlg.open&&$('#review')?.dataset.openOffer===k)act.close()
   fail('أُغلق هذا العرض.')
  }
  if(dlg.open&&$('#review')?.dataset.openOffer===k){
   const redraw=()=>{
    if(!dlg.open||sub.open||$('#review')?.dataset.openOffer!==k)return
    act.offer(k)
    if((picked.size||old.submitted)&&old.submitted===o.submitted){
     selectedItems=new Set(o.items.map((t,i)=>picked.has(slotKey(t))&&canReserve(t)?i:-1).filter(i=>i>=0))
     syncReviewed(o)
    }
   }
   if(sub.open)sub.addEventListener('close',redraw,{once:true});else redraw()
  }
 }
 const o=ofr(k)
 guard(o&&!o.closed,'هذا العرض مغلق.')
 return o
}
async function docOffer(k,fmt){
 let o=memory?ofr(k):await currentOffer(k);guard(o&&!o.closed,'هذا العرض مغلق.')
 if(!memory&&(!dlg.open||$('#review')?.dataset.openOffer!==k||sub.open))return
 await exportList(fmt,'offer',o.client,o.items,o.fields,o)
}
act.opdf=k=>docOffer(k,'pdf');act.oxlsx=k=>docOffer(k,'xlsx')
const spanDays=t=>(kdate(t.end)-kdate(t.start))/86400000+1
function manualRange(min){
 const start=val('bookingStart'),days=numeric(val('bookingDays'))
 guard(/^\d{4}-\d{2}-\d{2}$/.test(start)&&Number.isFinite(kdate(start))&&shift(start,0)===start,'حدّد تاريخ بداية صحيحاً.')
 guard(start>=min,'أقرب بداية لهالأوجه هي '+fmt(min)+'.')
 guard(/^\d+$/.test(days)&&Number.isSafeInteger(+days)&&+days>=1,'أدخل عدد الأيام كرقم صحيح من يوم واحد فما فوق.')
 guard(+days<=spanDays({start,end:'9999-12-31'}),'المدة بتتجاوز آخر تاريخ ممكن. راجع عدد الأيام.')
 return {start,end:shift(start,+days-1)}
}
// A manual range applies once per physical face, even if several cycles were selected.
function bookingFaces(items,mode){
 const faces=new Set()
 for(const t of items)for(const f of unit(byFace.get(t.face),mode))faces.add(f.id)
 return [...faces]
}
function bookingForm(items,existing=null,otherDays=false){
 const pending=existing?.durationMode==='pending',daily=existing?.durationMode==='days'
 const onlyDays=pending||daily||otherDays
 const choices=[['cycles','الفترات المحددة'],['days','بالأيام']]
 if(!existing&&items.every(t=>byFace.get(t.face).c.auto))choices.push(['pending',pendingLabel])
 const min=items.map(t=>byFace.get(t.face).c.start).sort().at(-1)
 const start=pending||otherDays?'':items.map(t=>t.start).sort()[0]
 const fields=`<div class="box bookingDuration">
   ${onlyDays?'<h3>مدة الحجز بالأيام</h3>':lbl('مدة الحجز',sel('durationMode','cycles',choices))}
   <div id="bookingDates" class="two" hidden>
    ${field('تاريخ البداية','bookingStart',start>=min?start:'',`required min="${esc(min)}" max="9999-12-31" dir="ltr"`,'date')}
    ${field('عدد الأيام','bookingDays',daily?spanDays(items[0]):'','required inputmode="numeric" dir="ltr" placeholder="مثلاً 15"')}
   </div>
   <div id="bookingRange" aria-live="polite"></div>
   <small id="durationHelp"></small>
   <div id="bookingIssue" class="warn" role="alert" hidden></div>
  </div>`
 const intro=existing?`<strong>${esc(existing.client)}</strong>`:otherDays?`<strong>${esc(display(items[0]).code)} · ${esc(display(items[0]).label)}</strong>`:''
 const notice=existing?'تأكّد من موافقة المالك قبل التثبيت. بعد التأكيد ما عاد فيك تعرض هالأوجه لنفس المدة.':'بتقدر تعرض الأوجه لزبائن تانيين. الحجز المبدئي بيمنع تداخل حجزين على نفس الوجه.'
 modal(existing?'تأكيد الحجز':'حجز مبدئي',`<div class="line wrapit">${intro}<strong id="saleTotal"></strong></div>
  ${existing?'':identityFields()+modeForm(items,draftMode)}${fields}<div id="saleExposure" hidden></div><p class="msg">${notice}</p>`,
  btn(existing?'subclose':'close','تراجع')+btn(existing?'yes':'addHold',existing?'تأكيد الحجز':'حفظ الحجز المبدئي','Check','gold','','id="saveBooking"'),false,!!existing)
 const issue=$('#bookingIssue'),save=$('#saveBooking'),range=$('#bookingRange'),exposure=$('#saleExposure')
 const modeMenu=!existing&&$('#formMode')
 function read(){
  const mode=existing?readMode(existing.pairMode):modeMenu?readMode(modeMenu.value):draftMode
  const durationMode=onlyDays?'days':val('durationMode')
  const days=durationMode==='days',cycles=durationMode==='cycles'
  guard(onlyDays||choices.some(([key])=>key===durationMode),'راجع مدة الحجز.')
  $('#bookingDates').hidden=!days
  $('#durationHelp').textContent=cycles?'':days?'يوم البداية محسوب. نفس المدة لكل الأوجه المحددة.':'تُحجز الأوجه بكل الفترات لحد تحديد المدة عند التأكيد أو إلغاء الحجز.'
  $('#durationHelp').hidden=cycles
  exposure.hidden=true
  range.textContent=''
  const faces=bookingFaces(items,mode)
  if(modeMenu)$('#saleNotice').textContent=(faces.length>faceCountOf(items)?'انضاف الوجه المقابل للتحديد. ':'')+modeNotice(mode)
  $('#saleTotal').textContent='مجموع الأوجه '+faces.length
  let rows
  if(cycles){
   rows=existing||mode===draftMode?items:arrangePlan(reseat(items,mode)).ordered
   $('#saleTotal').textContent=bookingSummary(rows)
   exposure.innerHTML=staffExposure(rows,existing?[]:emptyDatesForSelection())
   exposure.hidden=!exposure.innerHTML
   if(!differentPeriods(rows))range.innerHTML=period(rows[0])
  }else{
   const p=days?manualRange(min):{start:'',end:''}
   rows=faces.map(face=>tagFace({face,...p},mode))
   range.innerHTML=days?'آخر يوم بالحجز <bdi class="date">'+fmt(p.end)+'</bdi>':pendingLabel
  }
  range.hidden=!range.textContent
  allowed(rows,'booking',existing)
  return {rows,mode,durationMode}
 }
 function update(){
  try{read();issue.textContent='';save.disabled=false}
  catch(e){issue.textContent=e.message;save.disabled=true}
  issue.hidden=!issue.textContent
 }
 if(modeMenu)modeMenu.onchange=update
 if(!onlyDays)$('#durationMode').onchange=update
 $('#bookingStart').oninput=$('#bookingDays').oninput=update
 update()
 return read
}
function newHold(items,otherDays=false){
 const read=bookingForm(items,null,otherDays)
 act.addHold=()=>{
  const {rows,mode,durationMode}=read()
  return saveHold(rows,{...identity(),...modeData(mode),durationMode},otherDays)
 }
}
act.makehold=()=>{
 const items=arrangePlan([...chosen.values()]).ordered;allowed(items)
 if(pendingPeriods().length)return showGapReview('makehold')
 newHold(items)
}
act.otherDays=fid=>newHold([tagFace({face:fid,start:'',end:''},draftMode)],true)
act.reviewHold=k=>{
 let o=ofr(k),it=o.items.filter((t,i)=>selectedItems.has(i));allowed(it)
 ask('تثبيت حجز مبدئي',`${summary(it)} للزبون ${esc(o.client)}. رح يتسكّر هالعرض، وبتضل الأوجه قابلة للاختيار بالعروض التانية لحد تأكيد الحجز.`,'حجز مبدئي',()=>saveHold(it,o))
}
async function saveHold(it,data,keepSelection=false){
 allowed(it)
 const bk={...modeData(data.pairMode),id:id(),client:data.client,offer:data.id||'',items:it.map(t=>({...t,status:'hold',date:'',photo:''}))}
 if(!bk.offer&&['days','pending'].includes(data.durationMode))bk.durationMode=data.durationMode
 await commit(n=>{n.bookings.unshift(bk);if(bk.offer)n.offers.find(x=>x.id===bk.offer).closed=true})
 if(!bk.offer&&!keepSelection){acceptedGaps.clear();chosen.clear();draftMode='default'}act.close();setPage('book');act.booking(bk.id)
}
function release(b,t,all=false,after){
 let bunch=all?b.items:b.items.filter(e=>tokenFor(e)===tokenFor(t))
 let key=bunch.length>1?'الوجهين':'الوجه'
 ask(all?'إلغاء الحجز':`تحرير ${key}`,`${esc(b.client)}<br>${summary(bunch)}${all?'':' · '+esc(display(t).code)+' · '+period(t)}<br>سيُلغى الحجز ${all?'بالكامل':'للمحدد فقط'}.`,'إلغاء الحجز',async()=>{
   await commit(n=>{let r=n.bookings.find(z=>z.id===b.id);r.items=markSale(r.items,r.pairMode).filter(x=>!all&&tokenFor(x)!==tokenFor(t));n.bookings=n.bookings.filter(z=>z.items.length)})
   if(after)after();else if(booking(b.id)&&dlg.open)act.booking(b.id);else act.close()
   notify('تم إلغاء الحجز المحدد')
 })
}
act.reviewRelease=v=>{
 const k=$('#review')?.dataset.openOffer,o=ofr(k),t=o?.items[+v]
 guard(t&&!o.closed,'أعد فتح العرض.')
 const s=saleStatus(t)
 guard(s.key==='hold','الحجز المبدئي لم يعد موجوداً.')
 const keep=new Set(selectedItems)
 release(s.bk,s.it,false,()=>{
  const fresh=ofr(k)
  act.offer(k)
  selectedItems=new Set([...keep].filter(i=>canReserve(fresh.items[i])))
  if(fresh.selected.includes(+v))toggleReviewed(+v,true,fresh)
  syncReviewed(fresh)
 })
}
act.release=(fid,el)=>{let s=status({face:fid,...cycle(byFace.get(fid).c,el?.dataset.cycle===undefined?undefined:+el.dataset.cycle)});if(s.key==='hold')release(s.bk,s.it)}
act.releaseOne=v=>{let [k,i]=v.split(':');let b=booking(k);release(b,b.items[+i])}
act.releaseAll=act.deleteBooking
act.confirmBk=k=>{
 const b=booking(k)
 guard(b?.items.length&&b.items.every(t=>t.status==='hold'),'الحجز المبدئي لم يعد موجوداً.')
 const read=bookingForm(b.items,b)
 act.yes=async()=>{
  guard(b===booking(k),'تغيّر الحجز. أعد فتحه قبل التأكيد.')
  const {rows,durationMode}=read()
  await commit(n=>{
   const target=n.bookings.find(x=>x.id===k)
   if(durationMode==='days'){
    target.durationMode='days'
    target.items=rows.map(t=>({...t,status:'confirmed',date:'',photo:''}))
   }else{
    target.items=installationRuns(target.items)
    target.items.forEach(t=>t.status='confirmed')
   }
  })
  sub.close()
  if(dlg.open)act.booking(k)
  notify('تم تأكيد الحجز')
 }
}
act.booking=k=>{
 const b=booking(k)
 guard(b,'الحجز غير موجود.')
 const held=b.items.some(x=>x.status==='hold'),companies=uniq(b.items.map(t=>byFace.get(t.face).c.id))
 const reviewLayout=arrangePlan(b.items)
 const groups=new Set(b.items.map(tokenFor)),seen=new Set()
 function rowAction(t,i,paired){
  const key=tokenFor(t)
  if(seen.has(key))return ''
  seen.add(key)
  if(held)return btn('releaseOne',paired?'تحرير الوجهين':'تحرير الوجه','','flat neg sm',k+':'+i)
  if(groups.size===1)return ''
  return btn('deleteBookedUnit',paired?'حذف الوجهين':'حذف من الحجز','Trash2','flat neg sm removeUnit',k+':'+i)
 }
 modal('حجز '+b.client,`<div class="line wrapit"><strong>${bookingSummary(b.items)}</strong>${flags(held?'hold':'free',held?'مبدئي':'مؤكد')}</div>
 ${held?'':'<div class="tools">'+btn('confirmationPdf','معاينة تأكيد الحجز','FileText','soft',k)+'</div>'}
 ${b.durationMode==='pending'?'<p class="msg">'+pendingLabel+'، بعدها فيك تطبع طلب الحجز للشركة المالكة.</p>':`
 <div class="box"><h3>طلب الحجز للشركة المالكة</h3>${companies.map(cid=>`<div class="line wrapit"><b>${esc(byCo.get(cid).name)}</b><div class="row">${btn('ownerpdf','معاينة PDF','FileText','sm',k+':'+cid)}${btn('ownerxlsx','Excel','FileSpreadsheet','sm',k+':'+cid)}</div></div>`).join('')}</div>`}
 ${modeLine(b)}${staffExposure(b.items,[],held?"الحجز المبدئي":"الحجز المؤكد")}<div class="sheet">${b.items.map((t,i)=>{let r=display(t);return `<div class="line entry"><div class="grow"><bdi class="accent">${esc(r.code)}</bdi> · ${esc(locationText(r.area,r.address))}${completionNote(t.face,reviewLayout)}<small>${esc(r.label)} ${r.paired?'· الوجهان معاً':''} · ${period(t)}</small>${outOfService(t)?maintenanceWarning:''}</div>${rowAction(t,i,r.paired)}</div>`}).join('')}</div>`,
 deleteControl('deleteBooking','حذف الحجز',k)+btn('close','رجوع')+(held?btn('confirmBk','تأكيد الحجز','Check','gold',k):btn('photos','تقرير التركيب','Camera','gold',k)),true)
}
act.confirmationPdf=k=>{
 const b=booking(k);guard(b?.items.length&&b.items.every(t=>t.status==='confirmed'),'معاينة التأكيد متاحة للحجوزات المؤكدة فقط.')
 const items=expandForPrint(b.items)
 return exportList('pdf','booking',b.client,items,[...def],undefined,k)
}
function ownerDoc(v,fmt){
 let [k,cid]=v.split(':'),b=booking(k),c=byCo.get(cid),it=b.items.filter(t=>byFace.get(t.face).c.id===cid)
 guard(b.durationMode!=='pending','حدّد مدة الحجز أولاً.')
 return exportList(fmt,'owner',c.name,it,['ref',...(fmt==='pdf'?['code']:[]),'gov','area','address','label','size','period'],undefined,k)
}
act.ownerpdf=v=>ownerDoc(v,'pdf');act.ownerxlsx=v=>ownerDoc(v,'xlsx')


const getBoard=k=>S.boards.find(b=>b.id===k)
function yesNo(b){return b?'تلقائي':'يدوي'}
// A portable offer is an internal list of references, never an access token or a reply.
function offerTransferPanel(){
 if(offline&&!S.offers.some(o=>!o.closed))return ''
 return `<details class="offerMove"><summary>نقل عرض من الملف المحلي إلى السيرفر</summary>
 <p class="msg">ملف داخلي لنقل قائمة اللوحات والدورة وتفاصيل القالب فقط. استعمله مع نفس سجل اللوحات. صور المواقع تُقرأ من السيرفر، والاختيارات التجريبية لا تنتقل.</p>
 ${offline?lbl('العرض المفتوح',sel('moveWhich','',S.offers.filter(o=>!o.closed).map(o=>[o.id,o.client+' · '+dates(o.items[0])])))+btn('moveExport','حفظ ملف النقل','Download','sm'):lbl('اختر ملف نقل العرض','<input type="file" id="moveFile" accept=".json,application/json">')}</details>`
}
function transferEntry({face,start,end}){
 const {b,f}=byFace.get(face)
 return {face,start,end,code:b.code,company:b.company,label:f.label,paired:!!b.paired}
}
function exportOffer(o){
 guard(o&&!o.closed,'اختر عرضاً مفتوحاً.')
 return {format:'MOSH-OFFER-1',...modeData(o.pairMode),...flatData(o),...(o.emptyPeriods?.length?{emptyPeriods:o.emptyPeriods}:{}),client:o.client,fields:o.fields,items:o.items.map(transferEntry)}
}
act.moveExport=()=>{
 guard(offline,'استخدم نسخة الملف المحلي.')
 const doc=exportOffer(ofr(val('moveWhich'))),a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'}))
 a.href=url;a.download='MOSH-Offer-'+doc.items[0].start+'.json'
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function parseTransfer(doc){
 const invalid='ملف العرض غير صالح. اختر ملف النقل الصادر عن نسخة موش المحلية.'
 const mismatch='تختلف اللوحات أو الدورات عن سجل السيرفر. راجعها قبل نقل العرض.'
 guard(doc?.format==='MOSH-OFFER-1'&&[doc.client].every(x=>typeof x==='string'&&x.trim()&&x.length<=120),invalid)
 const {fields,client}=doc
 guard(doc.flatList===undefined||typeof doc.flatList==='boolean',invalid)
 guard(Array.isArray(fields)&&fields.length&&fields.every(f=>options.includes(f)),invalid)
 guard(Array.isArray(doc.items)&&doc.items.length&&doc.items.length<=100000,invalid)
 const seen=new Set()
 const items=doc.items.map(t=>{
  guard(t&&byFace.has(t.face)&&!seen.has(slotKey(t)),mismatch)
  seen.add(slotKey(t))
  guard(Object.entries(transferEntry(t)).every(([key,v])=>v===t[key]),mismatch)
  const {face,start,end}=t,{c}=byFace.get(face)
  guard([start,end].every(x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)),invalid)
  const n=(kdate(start)-kdate(c.start))/(86400000*c.days)
  guard(Number.isInteger(n)&&n>=0&&cycle(c,n).start===start&&cycle(c,n).end===end,mismatch)
  return {face,start,end}
 })
 const mode=readMode(doc.pairMode)
 markSale(items,mode);allowed(items,'offer');checkPairSelection(items,true)
 const blank=checkedEmptyDates(doc.emptyPeriods,items)
 return {client,...modeData(mode),...flatData(doc),fields:uniq(fields),...(blank.length?{emptyPeriods:blank}:{}),items,id:id(),token:id()+id(),selected:[],submitted:'',closed:false}
}
changes.moveFile=async el=>{
 const file=el.files[0];el.value=''
 if(!file||offline)return
 guard(file.size<=8*1024*1024,'ملف النقل كبير جداً.')
 let doc
 try{doc=JSON.parse(await file.text())}catch{fail('اختر ملف نقل العرض بصيغة JSON.')}
 if(!dlg.open||el!==$('#moveFile'))return
 const o=parseTransfer(doc)
 ask('نقل العرض إلى السيرفر',`<strong>${esc(o.client)}</strong><p>${offerSummary(o)} · ${uniq(o.items.map(period)).join('، ')}</p>سيُنشأ عرض جديد برابط مستقل، من دون إرسال أو حجز.`,'إنشاء العرض',async()=>{
  allowed(o.items,'offer');await commit(n=>n.offers.unshift(o));setPage('offers');act.offer(o.id)
 })
}
function canImportStarter(s){
 return !offline&&s.publicBase==='erp'&&s.companies.some(c=>c.id==='mu'&&norm(c.name)===norm('ميديا أب'))
  &&![s.boards,s.offers,s.bookings,s.quotes].some(rows=>rows?.length)&&!Object.keys(s.manual).length
}
// Read the embedded catalogue as text. Never run the HTML or copy offers, replies or settings.
function starterBoards(source){
 const invalid='اختر ملف موش V24 الأصلي بصيغة HTML.'
 const marker='window.MOSH_LOCAL=',from=source.indexOf(marker),to=source.indexOf(';window.MOSH_PREVIEW=',from)
 guard(from>=0&&to>from,invalid)
 let doc
 try{doc=JSON.parse(source.slice(from+marker.length,to))}catch{fail(invalid)}
 const co=doc?.companies?.[0]
 guard(Array.isArray(doc?.companies)&&doc.companies.length===1&&co?.id==='mu'&&typeof co.name==='string'&&norm(co.name)===norm('ميديا أب'),invalid)
 guard(Array.isArray(doc.boards)&&doc.boards.length>0&&doc.boards.length<=10000,invalid)
 const ids=new Set(),codes=new Set()
 function fields(row,keys){
  guard(row&&typeof row.id==='string'&&!ids.has(row.id),invalid)
  ids.add(row.id)
  const out={id:row.id}
  for(const key of keys){
   const v=row[key]
   guard(typeof v==='string'&&v.length<=1800&&!/[<>\x00-\x1f]/.test(v),invalid)
   out[key]=v
  }
  return out
 }
 return doc.boards.map(row=>{
  const b=fields(row,['code','ref','gov','area','address','size','light','note','publicNote'])
  guard(/^b[1-9]\d{0,7}$/.test(b.id)&&row.company===co.id&&/^M\d{4,8}$/.test(b.code)&&!codes.has(b.code),invalid)
  codes.add(b.code)
  guard(typeof row.out==='boolean'&&typeof row.paired==='boolean'&&Array.isArray(row.faces)&&row.faces.length>0&&row.faces.length<=3&&(!row.paired||row.faces.length===2),invalid)
  const faces=row.faces.map((face,i)=>{
   const f=fields(face,['label','address','video','image'])
   guard(f.id===b.id+'f'+i&&!f.image,invalid)
   if(f.video){
    let u
    try{u=new URL(f.video)}catch{fail(invalid)}
    guard(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)&&!/[.](local|localhost|internal|lan|home|test|invalid)$/.test(u.hostname),invalid)
   }
   return f
  })
  return {...b,company:co.id,out:row.out,paired:row.paired,faces}
 })
}
act.importStarter=()=>{if(canImportStarter(S))$('#starterFile').click()}
changes.starterFile=async el=>{
 const file=el.files[0];el.value=''
 if(!file||!canImportStarter(S))return
 guard(file.size<=8*1024*1024,'الملف كبير جداً. اختر ملف موش V24 الأصلي.')
 const source=await file.text()
 if(!dlg.open||el!==$('#starterFile')||!canImportStarter(S))return
 const boards=starterBoards(source),count=boards.reduce((n,b)=>n+b.faces.length,0)
 ask('استيراد لوحات ميديا أب',`سيُضاف ${count} وجه من ملف V24 إلى سجل اللوحات. تبقى إعدادات الشركة كما هي، ولا تنتقل العروض أو الحجوزات.`,'استيراد',async()=>{
  await commit(n=>{guard(canImportStarter(n)&&!needRefresh,'حدّث سجل اللوحات قبل الاستيراد.');n.boards=boards})
  act.pickcompany('mu');notify('تم استيراد '+count+' وجه.')
 })
}
// Only unlinked inventory can be initialized. A dated copy comes first,
// then a file preview, then one revision-checked save via the existing API.
function catalogueAvailable(){
 return !offline && !chosen.size && !needRefresh && window.MoshBoardCatalogue?.eligible(S,owner)
}
act.catalogue=()=>{
 guard(catalogueAvailable(),'راجع سجل اللوحات أولاً.')
 const c=byCo.get(owner),rows=S.boards.filter(b=>b.company===owner)
 const original={format:'MOSH-CATALOGUE-1',owner,name:c.name,start:c.start,days:c.days,
  revision:S.revision,boards:rows,bookings:[]}
 modal('تجهيز مخزون الشركة',`<h3>${esc(c.name)}</h3>
  <p>نسخة السجل ${S.revision} · ${rows.length} لوحة · ${rows.reduce((n,b)=>n+b.faces.length,0)} وجه</p>
  <p>نزّل نسخة من المخزون الحالي قبل اختيار ملف الاستبدال. راجع عدد الأوجه والحجوزات قبل الحفظ.</p>
  ${btn('backupCatalogue','تنزيل نسخة المخزون','FileText','soft')}
  <label class="field"><span>ملف موش للمخزون والحجوزات الافتتاحية (JSON)</span>
  <input type="file" id="catalogueFile" accept=".json,application/json" ${dis(rows.length)}></label>`,btn('settings','رجوع'))
 act.backupCatalogue=()=>{
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(original)],{type:'application/json'}))
  a.href=url;a.download='MOSH-Boards-'+today()+'-r'+original.revision+'.json'
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
  $('#catalogueFile').disabled=false
 }
}
changes.catalogueFile=async el=>{
 const file=el.files[0],prev=S,company=owner
 el.value=''
 if(!file)return
 guard(file.size<=8*1024*1024,'حجم الملف أكبر من 8 ميغابايت.')
 const raw=await file.text()
 if(!dlg.open||el!==$('#catalogueFile')||el.disabled)return
 let doc
 try{doc=JSON.parse(raw)}catch{fail('اختر ملف المخزون بصيغة JSON.')}
 const current=()=>guard(prev===S&&company===owner&&catalogueAvailable(),'تغيّر السجل. افتح إدارة اللوحات من جديد.')
 current()
 const batch=window.MoshBoardCatalogue.prepare(S,company,doc,id)
 const old=S.boards.length-batch.keep.length
 const maintenance=new Set(batch.boards.filter(b=>b.out).flatMap(b=>b.faces.map(f=>f.id)))
 const lines=batch.bookings.map(b=>{
  const t=b.items[0],label=t.status==='confirmed'?'مؤكد':'مبدئي'
  const count=b.items.filter(t=>maintenance.has(t.face)).length
  return `<p><strong>${esc(b.client)}</strong> · ${b.items.length} وجه · ${label} · ${period(t)}${count?'<br>منها '+count+' وجه قيد الصيانة وغير جاهز للتركيب':''}</p>`
 }).join('')
 ask('مراجعة استبدال مخزون '+byCo.get(owner).name,
  `<p>سيتم استبدال ${old} لوحة بـ ${batch.boards.length} لوحة (${batch.count} وجه). بقية الشركات لن تتغيّر.</p>
   <p>عدد الحجوزات الجديدة ${batch.bookings.length}</p>${lines}`,
  'استبدال المخزون وحفظ الحجوزات',async()=>{
   current()
   await commit(n=>{
    for(const b of n.boards)n.prefs.lastBoardNumber=Math.max(n.prefs.lastBoardNumber||0,boardSerial(b.code))
    n.boards=[...batch.keep,...batch.boards]
    n.bookings.unshift(...batch.bookings)
   })
   acceptedGaps.clear();draftMode='default';act.pickcompany(company)
   notify('تم حفظ المخزون والحجوزات.')
  })
}
act.settings=()=>{
 modal('إدارة اللوحات',`<div class="two">${S.companies.length?btn('addboard','إضافة لوحة','Plus','gold'):''}${btn('newcompany','إضافة شركة','Building2')}</div><div class="box"><h3>الشركات المالكة</h3>${S.companies.map(c=>`<div class="line entry"><div><strong>${esc(c.name)}</strong><small>${numeric(inventory.filter(r=>r.c.id===c.id).length)} وجه · دورة ${c.days} يوم · توفر ${yesNo(c.auto)}</small></div><div class="row">${btn('pickcompany','فتح','','sm',c.id)}${iconBtn('editcompany','تعديل الشركة','Pencil',c.id)}</div></div>`).join('')}</div>
 ${canImportStarter(S)?btn('importStarter','استيراد لوحات ميديا أب من ملف V24','FileText','soft')+'<input type="file" id="starterFile" accept=".html,text/html" hidden>':''}
 ${catalogueAvailable()?btn('catalogue','تجهيز مخزون '+esc(byCo.get(owner).name),'FileText','soft'):''}
 <div class="msg">${memory?'وضع التجربة بلا حفظ دائم. افتح النسخة خارج نافذة المعاينة أو شغّل السيرفر.':offline?'تُحفظ التغييرات في هذا المتصفح على هذا الجهاز فقط. استخدم نسخة السيرفر للعمل المشترك.':'تُحفظ البيانات في قاعدة بيانات السيرفر.'}</div>${offerTransferPanel()}`,btn('close','تم'))
}
act.pickcompany=k=>{owner=k;page='stock';act.close();reset();render()}
act.newcompany=()=>act.editcompany('')
act.editcompany=k=>{
 let c=byCo.get(k)||{name:'',start:'2027-01-01',days:14,auto:false}
 const locked=!!k&&([...S.offers,...S.bookings,...S.quotes].some(o=>o.items.some(t=>byFace.get(t.face).c.id===k))||Object.keys(S.manual).some(a=>a.startsWith(k+'@')))
 modal(k?'تعديل الشركة':'إضافة شركة',field('اسم الشركة','coName',c.name,'maxlength="80"')+
 `<div class="two">${field('بداية أول دورة','coStart',c.start,`min="2000-01-01" max="2100-12-31" ${dis(locked)}`,'date')}${field('مدة الدورة بالأيام','coDays',c.days,`min="1" max="366" ${dis(locked)}`,'number')}</div>`+
 lbl('طريقة تحديد المتاح',sel('coMode',c.auto?'auto':'manual',[['auto','تلقائي · كل الأوجه السليمة غير المحجوزة'],['manual','يدوي · الأوجه التي أكدها المالك فقط']]))+(locked?'<small>تثبّتت تواريخ الدورة لارتباطها بسجلات محفوظة.</small>':''),
 (k?deleteControl('deleteCompany','حذف الشركة',k):'')+btn('settings','رجوع')+btn('saveCompany','حفظ','Check','gold'))
 act.saveCompany=async()=>{let name=val('coName'),start=val('coStart'),days=Number(val('coDays')),auto=val('coMode')==='auto'
 guard(name&&start&&$('#coStart').validity.valid&&Number.isInteger(days)&&days>0&&days<=366,'راجع الاسم وتاريخ البداية وعدد الأيام.')
 guard(!S.companies.some(z=>z.id!==k&&norm(z.name)===norm(name)),'الشركة موجودة مسبقاً')
 let co={id:k||id(),name,start,days,auto}
 if(k){for(let [fid,t] of chosen)if(byFace.get(t.face).b.company===k)chosen.delete(fid);delete perCompany[k];multiByOwner.delete(k)}
 await commit(n=>{if(k)n.companies[n.companies.findIndex(z=>z.id===k)]=co;else n.companies.push(co)})
 act.pickcompany(co.id);notify('تم حفظ الشركة')
 }
}
act.restore=async k=>{await commit(n=>{n.boards.find(b=>b.id===k).out=false});notify('عادت اللوحة للخدمة')}
act.restoreFace=async fid=>{
 const {b}=byFace.get(fid)
 await commit(n=>{n.boards.find(x=>x.id===b.id).faces.find(f=>f.id===fid).out=false})
 notify('عاد الوجه للخدمة')
}
act.viewimage=k=>{let r=byFace.get(k);modal(locationText(r.b.area,r.f.address||r.b.address),`<img class="imagefull" data-board-photo="${esc(r.f.image)}" alt="صورة الموقع">`)}
const photoImg=(src,alt='')=>src?`<img loading="lazy" class="thumb" data-board-photo="${esc(src)}" alt="${esc(alt)}">`:''
function imagePicker(k,multi=false,blocked=false){return `<input type="file" id="file${k}" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" ${multi?'multiple':''} ${dis(blocked)}>`}
async function imageFile(file){
 guard(file&&file.size<=32*1024*1024,'الصورة كبيرة جداً، اختر صورة أقل من 32 ميغابايت.')
 let im=new Image(),url=URL.createObjectURL(file)
 try{im.src=url;await im.decode()}catch{fail('تعذّرت قراءة الصورة. جرّب صورة JPG أو PNG.')}finally{URL.revokeObjectURL(url)}
 let s=Math.min(1,1500/Math.max(im.naturalWidth,im.naturalHeight)),can=document.createElement('canvas')
 can.width=Math.max(1,Math.round(s*im.naturalWidth));can.height=Math.max(1,Math.round(s*im.naturalHeight))
 let g=can.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,can.width,can.height);g.drawImage(im,0,0,can.width,can.height)
 if(offline)return can.toDataURL('image/jpeg',.8)
 const blob=await new Promise(ok=>can.toBlob(ok,'image/jpeg',.84))
 guard(blob,'تعذّر تجهيز الصورة');return (await request('/api/media',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob})).url
}
function linked(b){return [...S.offers,...S.bookings,...S.quotes].some(o=>o.items.some(t=>b.faces.some(f=>f.id===t.face)))}
const newBoardFace=()=>({id:id(),label:'',address:'',image:'',video:''})
const autoFaceName=(i,count)=>count===1?'وجه واحد':['الوجه الأول','الوجه الثاني','الوجه الثالث'][i]||'الوجه '+(i+1)
act.addboard=()=>S.companies.length?act.edit(''):act.newcompany()
act.edit=k=>{
 let codeNum=1+S.boards.reduce((n,b)=>Math.max(n,boardSerial(b.code)),Number(S.prefs.lastBoardNumber)||0)
 editing=structuredClone(getBoard(k)||{id:id(),company:owner,code:'M'+String(codeNum).padStart(4,'0'),area:'',gov:gov.length===1?gov[0]:'دمشق',ref:'',size:'6 × 3',light:'',note:'',publicNote:'',address:'',out:false,paired:false,faces:[newBoardFace()]})
 const b=editing,locked=!!k&&linked(b),n=b.faces.length
 // Only the board has a name. The editor holds optional directions, with
 // automatic face names generated on save for existing exports and links.
 const drafts=b.faces.slice(),legacySites=new Set()
 const name=(b.address||'').trim()
 for(const [i,f] of drafts.entries()){
  const oldSite=(f.address||'').trim()
  f.address=oldSite&&oldSite!==name?oldSite:''
  if(f.address)legacySites.add(f.id)
  const label=(f.label||'').trim()
  f.label=label===autoFaceName(i,n)||label===name||label===oldSite?'':label
 }
 let pendingImages=0
 modal(k?'تفاصيل اللوحة':'إضافة لوحة',
 `<div class="two">${lbl('الشركة المالكة',sel('bcompany',b.company,S.companies.map(c=>[c.id,c.name]),dis(k)))}${field('رقم موش الثابت','bcode',b.code,'dir="ltr" maxlength="40" '+dis(locked))}${field('رقم اللوحة عند المالك','bref',b.ref,'maxlength="60"')}${field('المحافظة','bgov',b.gov,'list="governorates" maxlength="80"')}${field('المنطقة','barea',b.area,'list="areas" maxlength="100"')}${field('القياس بالمتر','bsize',b.size,'dir="ltr" maxlength="40"')}</div>
 <datalist id="governorates">${uniq([...S.boards.map(x=>x.gov),'درعا','الرقة','دير الزور','القنيطرة','إدلب','الحسكة']).map(x=>opt(x)).join('')}</datalist><datalist id="areas">${uniq(S.boards.map(x=>x.area)).map(x=>opt(x)).join('')}</datalist>
 ${field('اسم اللوحة','baddress',b.address,'required maxlength="300" placeholder="مثلاً، جانب مدرسة أمية"')}
 <div class="two">${lbl('عدد الأوجه وطريقة البيع',sel('bmode',b.paired?'pair':String(n),[['1','وجه واحد'],['pair','وجهان يباعان معاً'],['2','وجهان يباعان منفصلين'],['3','ثلاثة أوجه مستقلة']],dis(locked)))}${lbl('الإنارة',sel('blight',b.light,[['','غير محدد'],'منار','غير منار']))}</div>
 <div class="stack" id="faceEdits"></div>
 <div class="two">${field('ملاحظة داخلية','bnote',b.note,'maxlength="300"')}${field('ملاحظة للزبون عند إظهارها','bpublic',b.publicNote,'maxlength="300"')}</div>
 <label class="choice"><input type="checkbox" id="bout" ${is(b.out)}>صيانة · خارج الخدمة</label>`,
 (k?deleteControl('deleteBoard','حذف اللوحة',k):'')+btn('close','تراجع')+btn('saveBoard','حفظ اللوحة','Check','gold'),true)
 function faceSync(){
  b.faces.forEach((face,i)=>{
   face.label=val('flabel'+i)
   face.video=val('fvideo'+i)
   if(legacySites.has(face.id))face.address=val('legacySite'+i)
  })
 }
 function faceFields(f,i){
  const single=b.faces.length===1
  const header=single?'':`<strong class="accent">${autoFaceName(i,b.faces.length)}</strong>`
  const example=['القادم من ساحة الأمويين','المتجه إلى ساحة الأمويين','القادم من طريق المطار'][i]||'القادم من ساحة الأمويين'
  const direction=field('اتجاه السير (اختياري)','flabel'+i,f.label,'maxlength="150" placeholder="'+example+'"')
  const video=field('رابط فيديو الموقع (اختياري)','fvideo'+i,f.video||'','placeholder="https://…" dir="ltr" maxlength="1800"','url')
  const previous=legacySites.has(f.id)?`<details class="oldFaceSite">
   <summary>موقع مختلف محفوظ لهذا الوجه</summary>
   ${field('الموقع المحفوظ سابقاً','legacySite'+i,f.address,'maxlength="300"')}
   <small>اترك هذا الحقل فارغاً لاستخدام اسم اللوحة.</small>
  </details>`:''
  const imageButton=btn('browse',f.image?'تغيير الصورة':'صورة الموقع','Image','sm','face'+i)
  return `<div class="box facebox">${header}
    <div class="two">${direction}${video}</div>${previous}
    <div class="upload">${photoImg(f.image)}${imagePicker('face'+i)}${imageButton}${f.image?btn('clearImg','إزالة الصورة','','flat sm neg',i):''}</div></div>`
 }
 function faceEdits(){
  $('#faceEdits').innerHTML=b.faces.map(faceFields).join('')
  const save=$('[data-a=saveBoard]')
  b.faces.forEach((f,i)=>{
   $('#fileface'+i).onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    pendingImages++;save.disabled=true
    try{
     const image=await imageFile(file)
     if(editing!==b||!$('#faceEdits'))return
     faceSync()
     f.image=image
     faceEdits()
    }catch(err){showErr(err)}
    finally{pendingImages--;save.disabled=pendingImages>0}
   }
  })
 }
 faceEdits()
 act.clearImg=v=>{faceSync();b.faces[+v].image='';faceEdits()}
 $('#bmode').onchange=()=>{
  if(locked)return
  faceSync()
  const mode=val('bmode')
  b.paired=mode==='pair'
  const count=b.paired?2:+mode
  // Keep inactive faces in the dialog until save so changing modes back
  // restores their directions, media and stable IDs.
  while(drafts.length<count)drafts.push(newBoardFace())
  b.faces=drafts.slice(0,count)
  faceEdits()
 }
 act.saveBoard=async()=>{
  guard(!pendingImages,'انتظر حتى يكتمل رفع الصور.')
  faceSync()
  Object.assign(b,{code:val('bcode'),company:val('bcompany'),ref:val('bref'),address:val('baddress'),area:val('barea'),gov:val('bgov'),size:val('bsize'),note:val('bnote'),publicNote:val('bpublic'),light:val('blight'),out:$('#bout').checked})
  guard(b.address,'أدخل اسم اللوحة.')
  guard(b.code&&b.area&&b.gov&&b.size,'أكمل رقم موش والمحافظة والمنطقة والقياس.')
  guard(!S.boards.some(x=>x.id!==b.id&&x.code.toLowerCase()===b.code.toLowerCase()),'رقم موش موجود مسبقاً.')
  for(let f of b.faces)if(f.video){let u;try{u=new URL(f.video)}catch{}guard(u&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'استخدم رابط فيديو يبدأ بـ https://')}
  const prev=getBoard(k)
  const board={...b,faces:b.faces.map((face,i)=>({
   ...face,label:face.label&&face.label!==b.address?face.label:autoFaceName(i,b.faces.length),
   address:face.address===b.address?'':face.address
  }))}
  await commit(s=>{
   if(!prev)s.boards.unshift(board);else{
    s.prefs.lastBoardNumber=Math.max(s.prefs.lastBoardNumber||0,boardSerial(prev.code))
    s.boards[s.boards.findIndex(x=>x.id===b.id)]=board
    if(prev.paired!==b.paired||prev.faces.length!==b.faces.length)for(let ky in s.manual)s.manual[ky]=s.manual[ky].filter(fid=>!prev.faces.some(f=>f.id===fid))
   }
  })
  for(const [key,t] of chosen)if(b.faces.some(f=>f.id===t.face))chosen.delete(key)
  editing=null;act.close()
  if(!prev){owner=b.company;page='stock';reset();render()}else render()
  notify('تم حفظ اللوحة')
 }
}
act.browse=v=>$('#file'+v).click()
act.manual=(_,el)=>{
 const c=byCo.get(owner),num=el?.dataset.cycle===undefined?perCompany[c.id]:+el.dataset.cycle
 if(selectedCycles(c).length>1&&!el?.dataset.cycle){
  modal('تحديد المتوفّر من '+c.name,`<p>اختر الدورة التي أكّدها المالك</p><div class="sheet">${selectedCycles(c).map(n=>btn('manual','الدورة '+(n+1)+' · '+period(cycle(c,n)),'','cycleChoice','',`data-cycle="${n}"`)).join('')}</div>`,btn('close','رجوع'))
  return
 }
 const p=cycle(c,num),key=c.id+'@'+p.start,allowedSet=new Set(S.manual[key]||[])
 let rows=inventory.filter(r=>r.c===c)
 modal('تحديد المتوفّر من '+c.name,`<div>${period(p)}</div><label class="search">${ic('Search')}<input id="msearch" placeholder="بحث بالرقم أو العنوان"></label><div class="line"><span id="manualCount"></span>${btn('pickVisible','تحديد نتائج البحث','','sm')}</div><div class="sheet" id="manualList"></div>`,
 btn('close','إلغاء')+btn('saveManual','حفظ المتوفّر','Check','gold'),true)
 function view(){
 let found=rows.filter(r=>matchesBoard(r.b,val('msearch')))
 $('#manualCount').textContent=allowedSet.size+' وجه متوفر من المالك'
 $('#manualList').innerHTML=found.map(({b,f})=>`<label class="entry choice"><input type="checkbox" value="${f.id}" ${is(allowedSet.has(f.id))} ${dis(b.out||!!status({face:f.id,...p}).bk)}><div><strong>${esc(b.code)} · ${esc(locationText(b.area,f.address||b.address))}</strong><small>${esc(f.label)} · ${esc(b.ref)} ${b.out?'· صيانة':''}</small></div></label>`).join('')||empty('ما في نتائج','أضف اللوحات أو عدّل البحث.')
 }
 function toggle(fid,v){v?allowedSet.add(fid):allowedSet.delete(fid)}
 $('#msearch').oninput=view;$('#manualList').onchange=e=>{toggle(e.target.value,e.target.checked);view()};view()
 act.pickVisible=()=>{for(let x of $$('#manualList input:not(:disabled)'))toggle(x.value,true);view()}
 act.saveManual=async()=>{await commit(s=>{s.manual[key]=Array.from(allowedSet)});act.close();notify('تم حفظ توفّر الدورة')}
}
let uploading=false
// Let the ERP guard deliberate navigation, never block logout or revoked access.
const changedDialogs=new WeakSet()
for(const d of [dlg,sub]){
 d.addEventListener('input',event=>{if(event.target.type!=='search')changedDialogs.add(d)})
 d.addEventListener('close',()=>changedDialogs.delete(d))
}
window.moshBoardExitState=()=>saving||uploading?'busy':
 chosen.size||[dlg,sub].some(d=>d.open&&changedDialogs.has(d))?'draft':'clean'
act.photos=k=>{
 const b=booking(k),n=b.items.filter(x=>x.photo).length
 const missing=b.items.map((t,i)=>t.photo||outOfService(t)?-1:i).filter(i=>i>=0)
 const maintenance=b.items.some(outOfService),multi=differentPeriods(b.items)
 function proofRow(t,i){
  const d=display(t),blocked=outOfService(t),key=k+':'+i
  const date=t.photo?btn('photoDate','<bdi dir="ltr">'+esc(d.date||'تاريخ التركيب')+'</bdi>','Pencil','plain sm',key,
   `title="تعديل تاريخ التركيب" aria-label="تعديل تاريخ تركيب ${esc(d.code+' '+d.label)}" ${dis(blocked)}`):''
  const state=blocked?maintenanceWarning:t.photo?'<small class="free">تم التركيب</small>':'<small class="holdInfo">سيتم التصوير بعد التركيب قريباً</small>'
  return `<div class="entry line"><bdi class="count">${i+1}</bdi><div class="grow"><bdi>${esc(d.code)}</bdi> · ${esc(locationText(d.area,d.address))}
   <small>${esc(d.label)} ${multi?period(t):''} ${date}</small>${state}</div>
   <div class="row little">${t.photo?btn('enlarge',photoImg(t.photo,'تكبير الصورة'),'','plain',key):''}
    ${imagePicker('proof'+i,false,blocked)}${btn('browse',t.photo?'استبدال':'رفع صورة','Camera','sm','proof'+i,dis(blocked))}
    ${t.photo?iconBtn('delPhoto','حذف الصورة','X',key):''}</div></div>`
 }
 modal('تقرير التركيب',`<div class="line wrapit"><div><h3>${esc(b.client)}</h3><small>${bookingSummary(b.items)}</small></div><strong class="accent">صور التركيب <bdi dir="ltr">${n} / ${b.items.length}</bdi></strong></div>
 <div class="line wrapit">${btn('browse','رفع صور بالترتيب','Images','soft','batch',dis(!missing.length))}${imagePicker('batch',true,!missing.length)}<label class="row">تاريخ التركيب <input type="date" id="when" value="${today()}" max="${today()}" ${dis(b.items.every(outOfService))}></label></div>
 <small>فيك تنزّل التقرير بأي وقت، حتى لو الصور ناقصة. عند الرفع الجماعي راجع ترتيب الصور قبل الحفظ.</small>
 ${maintenance?'<div class="warn">الرفع الجماعي بيتجاوز الأوجه اللي بالصيانة. فيك ترفع صورها بعد إعادتها للخدمة.</div>':''}
 <div class="sheet" id="proofs">${b.items.map(proofRow).join('')}</div>`,
 btn('close','تم')+btn('reportPdf','معاينة PDF','FileText','gold',k),true)
 $('#filebatch').onchange=e=>{
 let files=Array.from(e.target.files)
 if(!files.length)return
 if(files.length>missing.length){notify('الصور أكثر من عدد الأوجه الناقصة. اختر '+missing.length+' صورة كحد أقصى.',true);e.target.value='';return}
 let pack=files.map((file,j)=>({file,i:missing[j]}))
 let list=pack.map(({file,i})=>{let t=display(b.items[i]);return `<div class="entry">${i+1}. ${esc(t.code)} · ${esc(t.label)} · ${esc(locationText(t.area,t.address))}<small>${period(b.items[i])} · ${esc(file.name)}</small></div>`}).join('')
 ask('مراجعة توزيع الصور',`<div class="sheet">${list}</div>`,'رفع وحفظ',()=>upload(pack))
 e.target.value=''
 }
 b.items.forEach((t,i)=>$('#fileproof'+i).onchange=e=>{let file=e.target.files[0];if(file)upload([{file,i}]).catch(showErr)})
 async function upload(pack){
  guard(!uploading,'انتظر ريثما ينتهي الرفع.')
  guard(b===booking(k)&&pack.every(({i})=>!outOfService(b.items[i])),'راجع حالة الأوجه قبل رفع صور التركيب.')
  let date=val('when');guard(date&&date<=today(),'أدخل تاريخ تركيب صالحاً ليس في المستقبل.')
  let offset=$('#proofs').scrollTop;uploading=true
  try{let result=[]
   for(let p of pack){notify(`تجهيز الصورة ${result.length+1} من ${pack.length}`);result.push({i:p.i,photo:await imageFile(p.file)})}
   guard(b===booking(k),'تغيّر الحجز. أعد فتح تقرير التركيب.')
   await commit(n=>{let bk=n.bookings.find(x=>x.id===k);for(let v of result)Object.assign(bk.items[v.i],{photo:v.photo,date})})
   if(dlg.open&&$('#proofs')){act.photos(k);$('#proofs').scrollTop=offset;$('#when').value=date}
   notify('تم حفظ صور التركيب')
  }finally{uploading=false}
 }
}
act.photoDate=v=>{
 guard(!uploading,'انتظر ريثما ينتهي الرفع.')
 const [k,i]=v.split(':'),t=booking(k).items[+i],d=display(t)
 guard(!outOfService(t),maintenanceLabel)
 guard(t.photo,'ارفع صورة التركيب أولاً.')
 modal('تعديل تاريخ التركيب',`<div><strong><bdi>${esc(d.code)}</bdi> · ${esc(d.label)}</strong><small>${esc(locationText(d.area,d.address))}</small></div>${field('تاريخ تركيب هذا الوجه','proofDate',t.date||today(),'required max="'+today()+'"','date')}`,
 btn('subclose','تراجع')+btn('savePhotoDate','حفظ التاريخ','Check','gold',v),false,true)
}
act.savePhotoDate=async v=>{
 const [k,i]=v.split(':'),input=$('#proofDate'),date=val('proofDate')
 guard(date&&date<=today()&&input.validity.valid,'أدخل تاريخ تركيب صالحاً ليس في المستقبل.')
 const scroll=$('#proofs').scrollTop,outer=dlg.scrollTop,uploadDate=val('when')
 await commit(n=>{
  const item=n.bookings.find(b=>b.id===k).items[+i]
  guard(!outOfService(item),maintenanceLabel)
  guard(item.photo,'ارفع صورة التركيب أولاً.')
  item.date=date
 })
 if(!dlg.open||!sub.open||$('#proofDate')!==input)return
 act.photos(k)
 $('#proofs').scrollTop=scroll;dlg.scrollTop=outer;$('#when').value=uploadDate
 notify('تم تعديل تاريخ التركيب')
}
act.enlarge=v=>{let [k,i]=v.split(':');modal('صورة التركيب',`<img class="imagefull" data-board-photo="${esc(booking(k).items[+i].photo)}" alt="صورة التركيب">`,'',true,true)}
act.delPhoto=v=>{let [k,i]=v.split(':');ask('إزالة صورة التركيب','سيصبح هذا الوجه بانتظار صورة جديدة.','إزالة',async()=>{await commit(n=>Object.assign(n.bookings.find(b=>b.id===k).items[+i],{date:'',photo:''}));act.photos(k)})}
act.reportPdf=k=>{guard(!uploading,'انتظر حفظ الصور ثم أعد المعاينة.');let b=booking(k);guard(b?.items.length&&b.items.every(x=>x.status==='confirmed'),'تقرير التركيب متاح للحجوزات المؤكدة فقط.')
 return exportList('pdf','report',b.client,b.items,['code','gov','area','address','label','size','period','date','photo'],undefined,k)}
document.addEventListener('click',async e=>{
 try{
 let target=e.target.closest('[data-a]')
 if(target){if(target.disabled||saving)return;let key=target.dataset.a;await act[key](target.dataset.v,target);return}
 if(e.target.closest('input,button,select,a,label'))return
 const cell=e.target.closest('.planGrid .cellLive')
 if(cell){cell.querySelector('input[data-slot]')?.click();return}
 let tr=e.target.closest('tr[data-face].pickable');if(tr)toggleRow(tr.dataset.face)
 }catch(err){showErr(err)}
})
document.addEventListener('change',async e=>{
 try{let el=e.target;if(el.dataset.timepick){pickRun(el);return}
 if(el.dataset.slot){pickSlot(el);return}
 if(el.dataset.pick){toggleRow(el.dataset.pick,el.checked);return}
 if(changes[el.id])await changes[el.id](el)
 }catch(err){showErr(err)}
})
document.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;page==='stock'?table():cardlist()}})
async function reload(){
 let prev=S,arr=offline?(memory?S||window.MOSH_LOCAL:await dbget()):await request('/api/state')
 if(saving||prev!==S||dlg.open){needRefresh=true;return}
 S=arr;needRefresh=false;reindex();render()
 if(prev&&S.offers.some(o=>o.submitted&&!o.closed&&prev.offers.find(p=>p.id===o.id)?.submitted!==o.submitted))notify('وصلت اختيارات زبون جديدة. راجع العروض.')
}
let checkingUpdates=false
async function checkUpdates(){
 if(!S||saving||checkingUpdates||document.hidden||uploading||memory)return
 checkingUpdates=true
 try{
  const prev=S,local=offline?await dbget():null
  const rev=offline?local.revision:(await request('/api/revision')).revision
  if(rev===S.revision||prev!==S||saving)return
  if(!dlg.open&&!sub.open){await reload();return}
  const k=$('#review')?.dataset.openOffer
  const old=k&&ofr(k)
  const canRefresh=()=>!selectedItems.size||old?.extendFrom!=null&&old.selected.filter(i=>canReserve(old.items[i])).length===selectedItems.size&&[...selectedItems].every(i=>old.selected.includes(i))
  if(old&&(!old.submitted||old.extendFrom!=null)&&canRefresh()&&(!sub.open||$('#copyUrl')?.dataset.forOffer===k)){
   const updated=local||await request('/api/state')
   if(prev!==S||saving)return
   const o=updated.offers.find(x=>x.id===k)
   if(o?.submitted&&o.submitted!==old.submitted&&!o.closed&&dlg.open&&$('#review')?.dataset.openOffer===k&&canRefresh()&&(!sub.open||$('#copyUrl')?.dataset.forOffer===k)){
    S=updated;needRefresh=false;reindex();render();act.offer(k);notify('وصلت اختيارات الزبون. راجعها قبل الحجز.');return
   }
  }
  if(!needRefresh)notify('توجد تحديثات جديدة، أغلق النافذة لمراجعتها.')
  needRefresh=true
 }catch{}finally{checkingUpdates=false}
}
async function startApp(){
 if(offline){
  const trial=localRoute()
  window.addEventListener('hashchange',()=>{if(trial||localRoute())location.reload()})
  if(trial)document.body.innerHTML=''
  try{db=await localDB()}catch{memory=true}
  if(trial)return openLocalClient(location.hash.slice(localPrefix.length),true)
 }
 await reload()
 if(memory){notify('التخزين المحلي غير متاح هنا. التغييرات مؤقتة.',true);return}
 window.addEventListener('focus',checkUpdates)
 document.addEventListener('visibilitychange',checkUpdates)
 if(offline)window.addEventListener('storage',e=>{if(e.key==='mosh.local.reply')checkUpdates()})
 setInterval(checkUpdates,offline?25000:7000)
}
startApp().catch(e=>{main.innerHTML=empty('تعذّر فتح البيانات',esc(e.message||'تعذّر الاتصال بخدمة اللوحات. راجع مسؤول النظام.'),'TriangleAlert',btn('retry','إعادة المحاولة'));act.retry=()=>location.reload();console.error(e)})

})();
