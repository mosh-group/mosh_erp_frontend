// Shared by the staff grid, customer view, PDF and workbook. One row is one
// physical face. Never use the displayed site name, code or serial as an ID.
;(function(root){
'use strict'
const digits=String
function oneDay(token){
 const p=token.split(/[/-]/).map(Number)
 const [y,m,d]=p[0]>999?p:p.reverse()
 return Date.UTC(y,m-1,d)/86400000
}
function span(p){
 const raw=typeof p==='string'?p:p.start+' – '+p.end
 const dates=raw.match(/\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}\/\d{4}/g)||[]
 return dates.length===2?{start:oneDay(dates[0]),end:oneDay(dates[1])}:null
}
function runLabel(n){
 if(n===2)return 'مستمر لدورتين'
 return 'مستمر '+digits(n)+(n<=10?' دورات':' دورة')
}
function moshContinuity(periods,rows){
 const spans=periods.map(span)
 const columns=periods.map(()=>({count:0,continued:0,fresh:0,returned:0}))
 const marks=rows.map(row=>{
  let previous=-1,run=0
  return columns.map((col,i)=>{
   const slot=row.cells[i]
   if(!slot)return null
   if(slot.unavailable||slot.blocked||slot.available===false||slot.availabilityNote)return {kind:'blocked',run:0,label:'غير متاح'}
   const joined=previous>=0&&(spans[i]&&spans[previous]?spans[i].start===spans[previous].end+1:i===previous+1)
   col.count++
   let kind,label
   if(joined){
    kind='continue';run++;label=runLabel(run);col.continued++
   }else{
    run=1
    if(i===0){kind='start';label='بداية'}
    else if(previous>=0){kind='return';label='عودة';col.returned++}
    else{kind='new';label='جديد';col.fresh++}
   }
   previous=i
   return {kind,run,label}
  })
 })
 const uniform=columns.length>0&&columns.every(col=>col.count===columns[0].count)
 return {columns,marks,uniform,count:uniform?columns[0].count:null}
}
// One face in one cycle is one sale. This groups adjacent placements for
// display only. It never changes identities, availability or chosen dates.
function moshLayout(periods,rows){
 const spans=periods.map(span)
 const previous=rows.map(()=>null),next=rows.map(()=>null),order=[]
 const units=[],twins=new Map()
 for(const [i,r] of rows.entries()){
  const key=r.pair
  let unit=key!=null&&key!==false?twins.get(key):null
  if(!unit){
   unit={indices:[],rank:i,slots:[],limit:Infinity,prev:null,next:null}
   units.push(unit)
   if(key!=null&&key!==false)twins.set(key,unit)
  }
  unit.indices.push(i)
  for(const [j,c] of r.cells.entries()){
   if(!c||c.unavailable||c.blocked||c.available===false||c.availabilityNote)continue
   const range=spans[j]
   if(!range||!Number.isFinite(range.start)||range.end<range.start)continue
   unit.slots[j]=range
  }
 }
 const ending=new Map()
 for(const u of units){
  const runs=[]
  for(const d of u.slots.filter(Boolean).sort((a,b)=>a.start-b.start)){
   const last=runs.at(-1)
   if(last&&last.end+1>=d.start)last.end=Math.max(last.end,d.end)
   else runs.push({...d})
  }
  u.runs=runs
  for(let j=0;j<runs.length;j++){
   const end=runs[j].end
   if(!ending.has(end))ending.set(end,[])
   ending.get(end).push({u,limit:runs[j+1]?.start??Infinity})
  }
 }
 // Match equal-size bundles once, in selection order. Only exact calendar
 // adjacency qualifies. A later return of the first face bounds the gap.
 for(const to of units.filter(u=>u.runs.length).sort((a,b)=>a.runs[0].start-b.runs[0].start||a.rank-b.rank)){
  const start=to.runs[0].start,finish=to.runs.at(-1).end
  const candidates=ending.get(start-1)
  if(!candidates)continue
  const found=candidates.find(({u,limit})=>!u.next&&u.indices.length===to.indices.length&&finish<limit&&finish<u.limit)
  if(!found)continue
  const from=found.u
  from.next=to;to.prev=from;to.limit=Math.min(found.limit,from.limit)
  from.indices.forEach((id,j)=>{const dest=to.indices[j];previous[dest]=id;next[id]=dest})
 }
 for(const first of units)if(!first.prev){
  for(let u=first;u;u=u.next)order.push(...u.indices)
 }
 return {order,previous,next}
}
root.moshLayout=moshLayout

// Project the same document row number in the plan, checklist, PDF and Excel.
// These are display references. The actual selection keys remain the slot IDs.
function moshRuns(lines){
 const blocks=[],references=new Map()
 let compact=false
 for(let i=0;i<lines.length;){
  const pair=lines[i].pair!=null
  const group=lines.slice(i,i+(pair?2:1))
  if(pair&&(group.length!==2||group[0].pair!==group[1].pair))return null
  i+=group.length
  let run=null,first=true
  for(let j=0;j<group[0].cells.length;j++){
   const cells=group.map(row=>row.cells[j])
   if(cells.every(c=>!c)){run=null;continue}
   if(cells.some(c=>!c))return null
   if(pair&&cells[0].pair!==cells[1].pair)return null
   const active=cells.every(c=>c.mark.kind!=='blocked')
   if(run&&active&&cells.every(c=>c.mark.kind==='continue')){
    run.slots.push(cells)
    compact=true
   }else{
    run={group,slots:[cells],first:first&&active}
    blocks.push(run)
    if(active)first=false
   }
   if(!active)run=null
  }
 }
 let number=0
 for(const {slots} of blocks){
  for(const [i,c] of slots[0].entries()){
   const ref=compact?++number:c.serial
   for(const row of slots)references.set(row[i].serial,ref)
  }
 }
 return {blocks,references}
}
root.moshRuns=moshRuns
// Each row represents a specific physical face, even for linked sides.
// A replacement, blocked date or break in calendar coverage ends a run.
function moshExposure(periods,counts,rows){
 const {marks}=moshContinuity(periods,rows)
 const runs=new Map()
 for(const row of marks){
  let length=0
  function flush(){
   if(length)runs.set(length,(runs.get(length)||0)+1)
   length=0
  }
  for(const mark of row){
   if(!mark||mark.kind==='blocked')continue
   if(mark.kind!=='continue')flush()
   length=mark.run
  }
  flush()
 }
 const bands=Array.from(runs,([duration,count])=>({duration,count})).sort((a,b)=>b.duration-a.duration)
 const total=counts.reduce((a,n)=>a+n,0)
 const faces=n=>n+(n>=3&&n<=10?' أوجه':' وجه')
 const duration=n=>n===1?'فترة واحدة':n===2?'فترتين':n+(n<=10?' فترات':' فترة')
 const lines=bands.map(b=>faces(b.count)+' لمدة '+duration(b.duration))
 return {title:'العرض الفعلي',periods:counts.map((n,i)=>'الفترة '+(i+1)+' · '+faces(n)),total,bands,
  lines:lines.length?lines:['لا توجد أوجه متاحة']}
}
// This ordering concerns display only. Physical identity and the original
// per-period submission indices remain with each face. Keep pairs together.
function moshFlatOrder(rows){
 const groups=[],paired=new Map()
 for(const [index,row] of rows.entries()){
  const key=row.pair,joined=key!=null&&key!==false
  let block=joined?paired.get(key):null
  if(!block){
   block={indices:[],code:String(row.code??'').trim(),index}
   if(joined)paired.set(key,block)
   groups.push(block)
  }
  block.indices.push(index)
 }
 const compare=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
 groups.sort((a,b)=>compare.compare(a.code,b.code)||a.index-b.index)
 return groups.flatMap(g=>g.indices)
}
root.moshFlatOrder=moshFlatOrder

// Physical face IDs stay separate. A compulsory pair consumes two successive
// references within each period, before moving on to the next period.
function moshNumberedPeriods(periods,orderedRows){
 const counts=periods.map(()=>0),references=new Map(),labels=new Map()
 const units=[],byPair=new Map()
 const rows=orderedRows.map((line,i)=>{
  const key=line.pair,joined=key!=null&&key!==false
  let unit=joined?byPair.get(key):null
  if(!unit){
   unit=[]
   units.push(unit)
   if(joined)byPair.set(key,unit)
  }
  unit.push(i)
  return {number:i+1,count:0,cells:periods.map(()=>null)}
 })
 let total=0
 for(const unit of units){
  const paired=orderedRows[unit[0]].pair!=null&&orderedRows[unit[0]].pair!==false
  if(paired&&unit.length!==2)throw Error('يلزم وجود وجهي اللوحة معاً.')
  for(let j=0;j<periods.length;j++){
   const slots=unit.map(i=>orderedRows[i].cells[j])
   if(!slots.some(Boolean))continue
   const blocked=slots.some(c=>!c||c.unavailable||c.blocked||c.available===false||c.availabilityNote||c.mark?.kind==='blocked')
   const label=blocked?null:paired?(total+1)+'+'+(total+2):String(total+1)
   for(const [k,i] of unit.entries()){
    const c=slots[k]
    if(!c)continue
    const number=blocked?null:++total
    if(!blocked){rows[i].count++;counts[j]++}
    references.set(c.serial,number)
    labels.set(c.serial,label)
    rows[i].cells[j]={serial:c.serial,number,blocked,label}
   }
  }
 }
 for(const row of rows){
  const n=row.count
  row.duration=!n?'غير متاح':n===1?'فترة واحدة':n===2?'فترتان':n+(n<=10?' فترات':' فترة')
 }
 return {rows,counts,total,references,labels,units}
}
root.moshNumberedPeriods=moshNumberedPeriods
// Shared, customer-facing summary. Never infer a continuous campaign across
// gaps or overlapping calendars; count only choices available in the offer.
function moshOfferSummary(periods,rows,flatList=false){
 const {columns,marks,uniform,count}=moshContinuity(periods,rows)
 const counts=columns.map(col=>col.count)
 const exposure=flatList?null:moshExposure(periods,counts,rows)
 const ranges=periods.map(span)
 const connected=ranges.every((r,i)=>r&&r.end>=r.start&&(!i||r.start===ranges[i-1].end+1))
 const display=d=>{
  const t=new Date(d*86400000)
  return [String(t.getUTCDate()).padStart(2,'0'),String(t.getUTCMonth()+1).padStart(2,'0'),t.getUTCFullYear()].join('/')
 }
 const qty=n=>String(n)+(n>=3&&n<=10?' أوجه':' وجه')
 const unit=n=>n===1?'وجه واحد':n===2?'وجهان':qty(n)
 const result=periods.map((p,i)=>({
  title:'الفترة '+(i+1),range:ranges[i]?display(ranges[i].start)+' – '+display(ranges[i].end):String(p),
  count:counts[i],label:qty(counts[i])
 }))
 const n=periods.length, total=counts.reduce((sum,c)=>sum+c,0)
 let headline=total?(uniform?qty(count)+(n>1?' في كل فترة':' متاح للإعلان'):'عدد الأوجه المتاحة حسب الفترة'):'لا توجد أوجه متاحة حالياً'
 if(flatList)return {headline,description:'',accounting:'',lines:[],periods:result,total,
   range:connected&&n?display(ranges[0].start)+' – '+display(ranges.at(-1).end):''}
 const available=m=>!!m&&m.kind!=='blocked'
 const live=marks.map(row=>row.map(available))
 const fixed=live.filter(row=>n&&row.every(Boolean)).length
 const changes=[]
 if(connected&&uniform&&total){
  for(let i=1;i<n;i++){
   const incoming=live.filter(row=>row[i]&&!row[i-1]).length
   if(incoming)changes.push({start:display(ranges[i].start),incoming})
  }
 }
 let description=''
 if(n>1&&total){
  if(!connected)description='لكل فترة تواريخها الخاصة. راجع تاريخ البداية والنهاية بجانب كل موقع.'
  else if(!uniform){
   description=counts.includes(0)?'تظهر الفترات التي لا تتوفر فيها أوجه بالعدد 0.':'يختلف عدد الأوجه بين الفترات. تجد تواريخ كل موقع في القائمة.'
  }else if(!changes.length){
   description=count===1?'يبقى الإعلان في الموقع نفسه طوال المدة.':'تبقى الإعلانات على الأوجه نفسها طوال المدة.'
  }else{
   const stay=fixed?(fixed===2?'يبقى الوجهان':('يبقى '+unit(fixed)))+(fixed===1?' في موقعه طوال المدة. ':' في المواقع نفسها طوال المدة. '):''
   if(changes.length===1){
    const {start,incoming}=changes[0]
    const what=incoming===count?(count===1?'يتغيّر موقع الإعلان':'تتغيّر جميع مواقع الإعلان'):
     incoming===1?'يتغيّر موقع وجه واحد':incoming===2?'يتغيّر موقع وجهين':'تتغيّر مواقع '+qty(incoming)
    description=stay+what+' ابتداءً من '+start+'.'
   }else if(n===3&&live.every(row=>row[0]===row[2])){
    description=stay+(fixed?'تتغيّر بقية المواقع في الفترة الثانية فقط.':'يتغيّر موقع الإعلان في الفترة الثانية ويعود في الثالثة.' )
    if(!fixed&&count>1)description='تتغيّر المواقع في الفترة الثانية وتعود الإعلانات إلى مواقعها الأولى في الفترة الثالثة.'
   }else description=stay+(fixed?'تتغيّر بقية الأوجه بين الفترات.':'تتغيّر مواقع الإعلان بين الفترات.')
  }
 }
 const accounting=n>1&&total?'مجموع الأوجه المحتسبة  '+(uniform?'\u200e'+count+' × '+n+' = '+total+'\u200e':total+'  (يُحسب كل وجه مرة عن كل فترة)'):''
 return {headline,description,periods:result,total,accounting,
   lines:n>1&&total?exposure.lines:[],
   range:connected&&n?display(ranges[0].start)+' – '+display(ranges.at(-1).end):''}
}
root.moshOfferSummary=moshOfferSummary
root.moshExposure=moshExposure
root.moshContinuity=moshContinuity
})(typeof window!=='undefined'?window:globalThis)
