'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const M=require('../js/55-mosh-workday-model.js');
const stamp=s=>Date.parse(s),ms=t=>stamp('2026-09-29T'+t+':00+03:00');
const base={date:'2026-09-29',now:ms('18:00'),timeZone:'Asia/Damascus',attendance:[],complete:false};
const act=(kind,a,b,taskId='')=>({kind,taskId,startAt:ms(a),endAt:ms(b)});
const calc=p=>M.dailyAccount({...base,...p});
test('Personal task labels survive handoff, repeated sessions and background work without merging tasks by name',()=>{
 const first={taskTitle:'بوست الافتتاح',customer:'استوديو نور',taskNo:'TASK/00470'};
 const second={...first,customer:'شركة الأفق',taskNo:'TASK/00471'};
 const r=calc({activities:[
  {...act('task','09:00','09:12','T1'),...first},
  {...act('task','09:12','09:20','T2'),...second},
  {...act('task','09:20','09:23','T1'),...first}
 ],backgroundActivities:[{...act('task','09:00','09:08','T2'),...second}]});
 assert.deepEqual(r.byTask.map(t=>[t.title,t.customer,t.taskNo,t.durationMs]),[
  [first.taskTitle,first.customer,first.taskNo,15*60000],[second.taskTitle,second.customer,second.taskNo,8*60000]
 ]);
 assert.deepEqual(r.segments.map(s=>s.taskNo),[first.taskNo,second.taskNo,first.taskNo]);
 assert.equal(r.background[0].customer,second.customer);
 assert.equal(r.background[0].taskNo,second.taskNo);
 assert.equal(r.totals.task,23*60000);
});
test('R8: 30 minutes task + 10 break + 5 no-work display without punches',()=>{
 const r=calc({activities:[act('task','09:00','09:30','T1'),act('break','09:30','09:40'),act('no_work','09:40','09:45')]});
 assert.deepEqual(r.totals,{task:1800000,direct:0,break:600000,no_work:300000,waste:0,review:0});assert.equal(r.activityMs,2700000);assert.equal(r.presenceMs,0);assert.equal(r.presenceComplete,false);
});
test('R8: same report recomputed after restart has identical totals',()=>{
 const p={activities:[act('break','09:00','09:10'),act('no_work','10:00','10:05')]};assert.deepEqual(calc(p),calc(JSON.parse(JSON.stringify(p))));
});
test('R8: empty valid day is zero activity, never fabricated attendance',()=>{
 const r=calc({activities:[]});assert.equal(r.activityMs,0);assert.equal(r.presenceMs,0);assert.equal(r.totals.waste,0);
});
test('R8: activity outside attendance counts but does not inflate presence',()=>{
 const r=calc({attendance:[{date:'2026-09-29',inTime:'09:00',outTime:'10:00'}],complete:true,activities:[act('task','08:00','09:30','T1')]});
 assert.equal(r.totals.task,5400000);assert.equal(r.presenceMs,3600000);assert.equal(r.totals.waste,1800000);assert.equal(r.attendanceTotals.task,1800000);assert.equal(r.activityMs,5400000);
});
test('R8: unobserved gaps outside attendance never become waste',()=>{
 const r=calc({complete:true,coverage:[{startAt:ms('08:00'),endAt:ms('17:00')}],activities:[act('task','08:00','08:10','T1'),act('task','16:00','16:10','T2')]});assert.equal(r.totals.waste,0);assert.equal(r.totals.review,0);assert.equal(r.totals.task,1200000);
 assert.equal(r.wasteKnown,false);
});
test('Without punches, only gaps inside explicit work periods count as idle',()=>{
 const workdayWindows=[{startAt:ms('09:00'),endAt:ms('10:00')},{startAt:ms('14:00'),endAt:ms('14:30')}];
 const r=calc({complete:true,workdayWindows,activities:[
  act('task','09:05','09:30','T1'),act('direct','09:35','09:45'),act('break','09:45','10:00'),
  act('no_work','14:00','14:15'),act('task','16:00','16:05','T2')
 ],backgroundActivities:[act('task','09:10','09:25','B')]});
 assert.equal(r.wasteKnown,true);
 assert.equal(r.totals.waste,25*60000);
 assert.equal(r.totals.review,0);
 assert.deepEqual(r.segments.filter(s=>s.kind==='waste').map(s=>[s.start,s.end]),[
  [ms('09:00'),ms('09:05')],[ms('09:30'),ms('09:35')],[ms('14:15'),ms('14:30')]
 ]);
 assert.equal(r.activityMs,70*60000);
 assert.equal(r.backgroundMs,15*60000);
 assert.equal(r.presenceMs,0);
 assert.equal(r.presenceComplete,false);
 assert.equal(r.attendanceTotals.waste,0);
 assert.deepEqual(r.windows,[]);
});
test('A first-day confirmed gap keeps ticking after the server snapshot and freezes at the end of work',()=>{
 const window={startAt:ms('09:00'),endAt:ms('09:05'),open:true};
 const p={live:true,asOf:ms('09:05'),now:ms('09:10'),workdayWindows:[window],coverage:[window]};
 assert.equal(calc(p).totals.waste,10*60000);
 assert.equal(calc(p).wasteKnown,true);
 assert.equal(calc({...p,workdayWindows:[{...window,open:false}]}).totals.waste,5*60000);
 assert.equal(calc({...p,activities:[{...window,kind:'break'}]}).totals.waste,0);
 assert.equal(calc({...p,activities:[{...window,kind:'no_work'}]}).totals.waste,0);
 assert.equal(calc({...p,coverage:[]}).wasteKnown,false);
 assert.equal(calc({...p,coverage:[]}).totals.waste,0);
 assert.equal(calc({...p,issues:['تغيّرت المهام النشطة.']}).totals.waste,0);
});
test('Recorded attendance takes precedence over broader work periods, including between punches',()=>{
 const p={complete:true,attendance:[{date:base.date,inTime:'09:00',outTime:'10:00'},{date:base.date,inTime:'14:00',outTime:'15:00'}],
  workdayWindows:[{startAt:ms('08:00'),endAt:ms('16:00')}],activities:[act('task','09:30','10:00','T1')]};
 const r=calc(p);
 assert.equal(r.wasteKnown,true);
 assert.equal(r.totals.waste,90*60000);
 assert.equal(r.attendanceTotals.waste,r.totals.waste);
 assert.equal(r.presenceMs,120*60000);
});
test('R8: overlap is review, not double counted work',()=>{
 const r=calc({activities:[act('task','09:00','09:30','T1'),act('break','09:20','09:40')]});assert.equal(r.totals.task,1200000);assert.equal(r.totals.break,600000);assert.equal(r.totals.review,600000);assert.ok(r.issues.length);
});
test('R8: repeated same sessions and intervals do not duplicate totals',()=>{
 const a=act('task','09:00','09:30','T1');const r=calc({activities:[a,{...a,id:'another-copy'},a]});assert.equal(r.totals.task,1800000);assert.equal(r.totals.review,0);
});
test('R8: live open intervals advance past last snapshot without resetting',()=>{
 const r=calc({now:ms('09:05'),activities:[{...act('break','09:00','09:02'),open:true}]});assert.equal(r.totals.break,300000);
});
test('R8: closed intervals stay frozen when current time advances',()=>{
 const r=calc({now:ms('09:05'),activities:[act('break','09:00','09:02')]});assert.equal(r.totals.break,120000);
});
test('R8: midnight splits each session into its actual calendar day',()=>{
 const a={kind:'task',taskId:'T1',startAt:stamp('2026-09-28T23:50:00+03:00'),endAt:ms('00:20')};
 assert.equal(calc({activities:[a]}).totals.task,1200000);assert.equal(calc({date:'2026-09-28',activities:[a]}).totals.task,600000);
});
test('R8: total task lifetime is not counted again as daily work',()=>{
 const r=calc({activities:[act('task','09:00','09:30','T1'),{kind:'task',taskId:'T1',startAt:stamp('2026-09-28T09:00:00+03:00'),endAt:stamp('2026-09-28T11:00:00+03:00')}]});assert.equal(r.totals.task,1800000);assert.equal(r.byTask[0].durationMs,1800000);
});
test('R8: old incomplete history does not certify attended gaps as waste',()=>{
 const r=calc({attendance:[{date:'2026-09-29',inTime:'09:00',outTime:'10:00'}],activities:[act('task','09:00','09:30','T1')]});assert.equal(r.totals.task,1800000);assert.equal(r.totals.waste,0);assert.equal(r.totals.review,1800000);assert.equal(r.presenceComplete,false);
});
test('R8: malformed attendance does not hide legitimate task sessions',()=>{
 const r=calc({attendance:[{date:'2026-09-29',outTime:'10:00'}],activities:[act('task','09:00','09:30','T1')]});assert.equal(r.totals.task,1800000);assert.equal(r.presenceMs,0);assert.equal(r.presenceComplete,false);assert.ok(r.issues.length);
});
test('R8: per-day DST boundary uses company elapsed time, not 24h assumption',()=>{
 const r=calc({date:'2026-03-29',timeZone:'Europe/Paris',now:stamp('2026-03-30T12:00:00Z'),activities:[{kind:'task',taskId:'T1',startAt:stamp('2026-03-29T00:00:00+01:00'),endAt:stamp('2026-03-29T04:00:00+02:00')}]});assert.equal(r.totals.task,3*3600000);
});
test('R8: original attendance-only function remains compatible',()=>{
 const acts=[act('task','09:00','09:30','T1')];assert.equal(M.account({...base,activities:acts}).totals.task,0);assert.equal(calc({activities:acts}).totals.task,1800000);
});
test('direct assignments count as distinct activities, preserve notes and never become tasks',()=>{
 const a={...act('direct','09:00','09:20'),id:'first',description:'تجهيز المكتب',assignedBy:'وليد'};
 const b={...act('direct','09:20','09:30'),id:'second',description:'ترتيب الملفات',assignedBy:'أحمد'};
 const r=calc({activities:[a,b,{...a}]});
 assert.equal(r.totals.direct,1800000);
 assert.equal(r.activityMs,1800000);
 assert.equal(r.totals.task,0);
 assert.equal(r.presenceMs,0);
 assert.deepEqual(r.byTask,[]);
 assert.deepEqual(r.segments.map(({id,description,assignedBy})=>[id,description,assignedBy]),[
  ['first','تجهيز المكتب','وليد'],['second','ترتيب الملفات','أحمد']
 ]);
});
test('direct segments show recorded billing opinions without inventing legacy answers',()=>{
 const {segments}=calc({activities:[
  {...act('direct','09:00','09:15'),id:'a',billable:true,customerName:'العميل',directReviewStatus:'pending'},
  {...act('direct','09:15','09:30'),id:'b',billable:false,customerName:'stale',directReviewStatus:'reviewed'},
  {...act('direct','09:30','09:45'),id:'c'},
  {...act('direct','09:45','10:00'),id:'d',billable:true}
 ]});
 assert.deepEqual(segments.map(s=>s.billable),[true,false,undefined,true]);
 assert.equal(Object.hasOwn(segments[1],'customerName'),false);
 assert.equal(Object.hasOwn(segments[2],'billable'),false);
});
test('direct work overlaps are review time and never duplicate attendance or task time',()=>{
 const activities=[{...act('direct','09:00','09:20'),id:'first'},{...act('direct','09:15','09:30'),id:'second'},act('task','09:25','09:45','T1')];
 const r=calc({attendance:[{date:base.date,inTime:'09:00',outTime:'10:00'}],complete:true,activities});
 assert.equal(r.totals.direct,1200000);
 assert.equal(r.totals.review,600000);
 assert.equal(r.totals.task,900000);
 assert.equal(r.totals.waste,900000);
 assert.equal(r.activityMs,2100000);
 assert.equal(Object.values(r.totals).reduce((a,b)=>a+b),r.presenceMs);
});
test('an open direct assignment ticks from server time and splits at midnight',()=>{
 const row={kind:'direct',id:'midnight',startAt:stamp('2026-09-28T23:50:00+03:00'),open:true};
 assert.equal(calc({activities:[row],date:'2026-09-28'}).totals.direct,600000);
 assert.equal(calc({activities:[row],now:ms('00:10')}).totals.direct,600000);
 assert.equal(calc({activities:[row],now:ms('00:15')}).totals.direct,900000);
});
