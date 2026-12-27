'use strict';
const assert=require('node:assert/strict');
const M=require('../js/55-mosh-workday-model.js');
const R=require('../js/53-mosh-task-receipts-model.js');
let total=0;const test=(name,fn)=>{fn();total++;console.log('PASS',name);};
const ms=h=>Date.parse('2026-09-27T'+h+':00Z');
const base={date:'2026-09-27',timeZone:'UTC',now:ms('18:00'),attendance:[{date:'2026-09-27',inTime:'09:00',outTime:'17:00'}],complete:true};
const a=(kind,start,end,taskId)=>({kind,startAt:ms(start),endAt:ms(end),taskId,taskTitle:taskId});
const report=extra=>M.account({...base,...extra});
test('8h balances into task + breaks + no work + waste',()=>{const d=report({activities:[a('task','09:15','12:00','A'),a('break','12:00','12:45'),a('no_work','12:45','13:15'),a('task','13:15','16:15','B')]});assert.equal(d.presenceMs,8*3600000);assert.equal(d.totals.task,5.75*3600000);assert.equal(d.totals.break,.75*3600000);assert.equal(d.totals.no_work,.5*3600000);assert.equal(d.totals.waste,3600000);assert.equal(Object.values(d.totals).reduce((x,y)=>x+y),d.presenceMs);});
test('attendance gap outside building is not waste',()=>{const d=report({attendance:[{date:'2026-09-27',inTime:'09:00',outTime:'12:00'},{date:'2026-09-27',inTime:'13:00',outTime:'17:00'}]});assert.equal(d.totals.waste,7*3600000);});
test('overnight shift clips at date boundaries',()=>{const d=report({attendance:[{date:'2026-09-26',inTime:'22:00',outTime:'06:00'}]});assert.equal(d.presenceMs,6*3600000);});
test('overlapping punches unioned and flagged',()=>{const d=report({attendance:[{date:'2026-09-27',inTime:'09:00',outTime:'12:00'},{date:'2026-09-27',inTime:'11:00',outTime:'13:00'}]});assert.equal(d.presenceMs,4*3600000);assert.ok(d.issues.length);});
test('incomplete historical presence not fake waste',()=>{const d=report({complete:false});assert.equal(d.totals.waste,0);assert.equal(d.totals.review,8*3600000);assert.equal(d.complete,false);});
test('partially covered timeline only authorizes covered gaps',()=>{const d=report({complete:false,coverage:[{startAt:ms('12:00'),endAt:ms('17:00')}]});assert.equal(d.totals.waste,5*3600000);assert.equal(d.totals.review,3*3600000);});
test('overlap different tasks flagged not double counted',()=>{const d=report({activities:[a('task','09:00','11:00','A'),a('task','10:00','12:00','B')]});assert.equal(d.totals.task,2*3600000);assert.equal(d.totals.review,3600000);assert.equal(Object.values(d.totals).reduce((x,y)=>x+y),8*3600000);});
test('overlap task and break is review',()=>{const d=report({activities:[a('task','09:00','12:00','A'),a('break','10:00','10:30')]});assert.equal(d.totals.review,.5*3600000);});
test('duplicate identical events do not double count',()=>{const item=a('task','09:00','12:00','A'),d=report({activities:[item,item]});assert.equal(d.totals.task,3*3600000);assert.equal(d.totals.review,0);});
test('task time outside attendance never charged to presence',()=>{const d=report({activities:[a('task','08:00','10:00','A')]});assert.equal(d.totals.task,3600000);assert.equal(d.outsideTaskMs,3600000);});
test('old missing checkout needs review, not a 24h fabricated shift',()=>{const d=M.account({...base,date:'2026-09-26',attendance:[{date:'2026-09-26',inTime:'09:00'}]});assert.equal(d.presenceMs,0);assert.ok(d.issues.length);});
test('today missing checkout is provisional until now',()=>{const d=report({now:ms('12:00'),attendance:[{date:'2026-09-27',inTime:'09:00'}]});assert.equal(d.presenceMs,3*3600000);assert.equal(d.live,true);});
test('missing checkin does not infer presence',()=>{const d=report({attendance:[{date:'2026-09-27',outTime:'17:00'}]});assert.equal(d.presenceMs,0);assert.ok(d.issues.length);});
test('equal in and out is not 24 hours',()=>{const d=report({attendance:[{date:'2026-09-27',inTime:'09:00',outTime:'09:00'}]});assert.equal(d.presenceMs,0);assert.ok(d.issues.length);});
test('future date has zero attendance',()=>{const d=report({date:'2026-09-28'});assert.equal(d.presenceMs,0);});
test('invalid clock values and dates rejected',()=>{assert.ok(Number.isNaN(M.wallTime('2026-02-31','09:00','UTC')));assert.ok(Number.isNaN(M.wallTime('2026-09-27','25:00','UTC')));});
test('company timezone independent of browser',()=>{assert.equal(M.wallTime('2026-09-27','12:00','Asia/Damascus'),ms('09:00'));});
test('session identity uses employee ID over same names',()=>{assert.equal(M.ownsSession({workerId:'B',worker:'وليد'},{id:'A',name:'وليد'}),false);assert.equal(M.ownsSession({workerId:'A',worker:'قديم'},{id:'A',name:'جديد'}),true);});
test('shared task duration isolates individual sessions',()=>{const out=M.taskIntervals([{id:'A',title:'تصميم',workTiming:{sessions:[{startAt:ms('09:00'),endAt:ms('10:00'),workerId:'1'},{startAt:ms('10:00'),endAt:ms('11:00'),workerId:'2'}]}}],{id:'1',name:'وليد'},ms('12:00'));assert.equal(out.length,1);});
const e={id:'E1',name:'وليد'},task=(id='T1',st='received')=>({id,status:'in_progress',employeeState:st,assigneeId:'E1',assignee:'وليد',workChat:[]}),p={mode:'active',noWork:false,pausedTaskId:'',_version:1};
const plan=(kind,ts,extra={})=>M.plan({kind,taskId:'T1',tasks:ts,presence:p,presenceId:'id:E1',employee:e,actor:e.name,receiptModel:R,canTask:t=>t.assigneeId==='E1',...extra});
test('receipt does not start task or change presence',()=>{const ops=plan('receive',[task('T1','new')]);assert.equal(ops.length,1);assert.equal(ops[0].data.employeeState,'received');assert.equal(ops[0].data.workTiming,undefined);});
test('cannot skip receipt',()=>assert.throws(()=>plan('start',[task('T1','new')]),/استلام/));
test('requester work can start on review, pause for other work and resume without replacing the decision',()=>{
 for(const flow of [{followUp:{stage:'review'}},{socialFlow:{stage:'requester_review'}}]){
  const review={...task('T1','new'),...flow,workTiming:{totalMs:120000}};
  assert.throws(()=>plan('start',[review],{canTask:()=>false}),/صلاحية/);
  assert.throws(()=>plan('receive',[review]),/المراجعة/);
  const ops=plan('start',[task('T2','working'),review]);
  assert.deepEqual(ops.map(op=>[op.id,op.data.employeeState]),[['T2','paused'],['T1','working']]);
  const live={...review,...ops[1].data};
  assert.throws(()=>plan('finish',[live]),/المراجعة/);
  const [pause,rest]=plan('break',[live]);
  assert.equal(pause.data.employeeState,'paused');
  const [resume]=plan('start',[{...live,...pause.data}],{presence:rest.data});
  assert.equal(resume.data.employeeState,'working');
  assert.deepEqual(Object.keys(resume.data).sort(),['employeeState','workChat']);
  assert.equal(review.workTiming.totalMs,120000);
 }
});
test('start switches tasks atomically and preserves history',()=>{const A=task('T2','working'),B=task();A.workTiming={totalMs:12345};const ops=plan('start',[A,B]);assert.equal(ops.find(x=>x.id==='T2').data.employeeState,'paused');assert.equal(ops.find(x=>x.id==='T1').data.employeeState,'working');assert.equal(A.workTiming.totalMs,12345);});
test('break pauses running task and marks break together',()=>{const ops=plan('break',[task('T1','working')]);assert.equal(ops.length,2);assert.equal(ops[1].data.mode,'break');assert.equal(ops[0].data.employeeState,'paused');});
test('no-work pauses the task without finishing',()=>{const ops=plan('no_work',[task('T1','working')]);assert.equal(ops[1].data.noWork,true);assert.equal(ops[0].data.employeeState,'paused');});
test('work-end pauses but never submits task',()=>{const ops=plan('work_end',[task('T1','working')]);assert.equal(ops[0].data.employeeState,'paused');assert.equal(ops[1].data.mode,'off');});
test('a legacy work-start without a saved board does not resume tasks',()=>{const ops=plan('work_start',[task('T1','paused')],{presence:{...p,mode:'break'}});assert.equal(ops.length,1);assert.equal(ops[0].resource,'work-presence');});
test('resume closes break and starts task in one transaction',()=>{const ops=plan('start',[task('T1','paused')],{presence:{...p,mode:'break'}});assert.equal(ops.length,2);assert.equal(ops[0].data.employeeState,'working');assert.equal(ops[1].data.mode,'active');});
test('pause task alone is not break',()=>{const ops=plan('pause',[task('T1','working')]);assert.equal(ops.length,1);assert.equal(ops[0].resource,'tasks');});
test('finish goes to review but keeps day open',()=>{const ops=plan('finish',[task('T1','working')]);assert.equal(ops.length,1);assert.equal(ops[0].data.employeeState,'submitted');});
test('no execution without matching permission',()=>assert.throws(()=>plan('start',[task()],{canTask:()=>false}),/صلاحية/));
test('no writes without linked employee ID',()=>assert.throws(()=>plan('work_start',[],{employee:null}),/ربط/));
test('returned task needs new receipt while preserving time',()=>{const t={...task('T1','paused'),returnedForRevision:true,workTiming:{totalMs:888}};assert.throws(()=>plan('start',[t]),/استلام/);const op=plan('receive',[t])[0];const saved={...t,...op.data};assert.equal(R.category(saved),'active');assert.equal(saved.workTiming.totalMs,888);assert.ok(plan('start',[saved]).length);});
test('idempotent current workday state generates no write',()=>{assert.deepEqual(plan('work_start',[]),[]);});
const presence={...p,directWork:true,directWorkAt:ms('09:00')},directWorkDetails={description:'  ترتيب الملفات  ',assignedBy:'  وليد  ',billable:false};
test('direct assignment pauses running work before opening its own server timer',()=>{
 const ops=plan('direct_start',[task('T2','working')]);
 assert.deepEqual(ops.map(op=>op.resource),['tasks','work-presence']);
 assert.equal(ops[0].data.employeeState,'paused');
 assert.deepEqual(ops[1].data,{mode:'active',noWork:false,pausedTaskId:'T2',directWork:true});
 for(const r of [p,{...p,mode:'break'},{...p,noWork:true}]){
  const [op]=plan('direct_start',[],{presence:r});
  assert.deepEqual(op.data,{mode:'active',noWork:false,pausedTaskId:'',directWork:true});
 }
});
test('direct work is scoped to an open day and cannot silently replace a session',()=>{
 for(const r of [null,{...p,mode:'off'},presence])assert.throws(()=>plan('direct_start',[],{presence:r}));
 assert.throws(()=>plan('direct_end',[],{directWorkDetails}));
 assert.throws(()=>plan('break',[],{directWorkDetails}));
 assert.deepEqual(plan('break',[])[0].data,{mode:'break',noWork:false,pausedTaskId:''});
});
test('side work records the assignment and explicit billing choice at start, then only the description at finish',()=>{
 for(const directWorkBillable of [true,false]){
  const assignment={directWorkTitle:'  الرد على التعليقات ',directWorkAssignedBy:' وليد ',directWorkBillable};
  const [start]=plan('direct_start',[],{...assignment,workSlots:[]});
  assert.deepEqual(start.data,{mode:'active',noWork:false,pausedTaskId:'',workOrder:['@direct'],directWork:true,
   directWorkTitle:'الرد على التعليقات',directWorkAssignedBy:'وليد',directWorkBillable});
  const active={...presence,...start.data};
  assert.equal(M.hasDirectAssignment(active),true);
  for(const kind of ['direct_end','work_end','no_work']){
   const [end]=plan(kind,[],{presence:active,workSlots:['@direct'],
    directWorkDetails:{description:'  تم الرد  ',assignedBy:'بديل',billable:!directWorkBillable}});
   assert.equal(end.data.directWork,false);
   assert.deepEqual(end.data.directWorkDetails,{description:'تم الرد'});
  }
  const held={...active,mode:'break',directWork:false,breakSlots:['@direct']};
  const [end]=plan('work_end',[],{presence:held,workSlots:[],directWorkDetails:{description:' تم الرد '}});
  assert.deepEqual(end.data,{mode:'off',noWork:false,pausedTaskId:'',directWork:false,directWorkDetails:{description:'تم الرد'}});
 }
});
test('side work requires both start fields together and checks valid names, billing and completion text',()=>{
 const start=patch=>plan('direct_start',[],{workSlots:[],directWorkTitle:'متابعة',...patch});
 const assignment={directWorkAssignedBy:'م'.repeat(160),directWorkBillable:false};
 assert.equal(start(assignment)[0].data.directWorkAssignedBy,assignment.directWorkAssignedBy);
 assert.equal(M.hasDirectAssignment(presence),false);
 for(const directWorkAssignedBy of [undefined,null,42,' ','\u200b','م'.repeat(161)]){
  const patch={...assignment,directWorkAssignedBy};
  assert.equal(M.hasDirectAssignment(patch),false);
  assert.throws(()=>start(patch),/كلّفك/);
 }
 for(const directWorkBillable of [undefined,null,0,1,'false','true']){
  const patch={...assignment,directWorkBillable};
  assert.equal(M.hasDirectAssignment(patch),false);
  assert.throws(()=>start(patch),/فوترة/);
 }
 assert.throws(()=>start({...assignment,directWorkTitle:''}),/عنوان/);
 const end=description=>plan('direct_end',[],{presence:{...presence,...assignment},workSlots:['@direct'],directWorkDetails:{description}});
 for(const invalid of [undefined,null,{},'\n','\u200b','أ'.repeat(1001)])assert.throws(()=>end(invalid),/1000/);
 assert.equal(end('أ'.repeat(1000))[0].data.directWorkDetails.description.length,1000);
});
test('legacy exits require details and a billing opinion before starting another timer',()=>{
 for(const [kind,mode] of [['direct_end','active'],['work_start','active'],['break','break'],['no_work','active'],['work_end','off'],['start','active'],['repair_timer','active']]){
  const tasks=[kind==='repair_timer'?task('T1','working'):task()];
  assert.throws(()=>plan(kind,tasks,{presence}),/كلّفك/);
  assert.throws(()=>plan(kind,tasks,{presence,directWorkDetails:{...directWorkDetails,billable:undefined}}),/فوترة/);
  const ops=plan(kind,tasks,{presence,directWorkDetails});
  assert.equal(ops[0].resource,'work-presence');
  assert.deepEqual(ops[0].data,{mode,noWork:kind==='no_work',pausedTaskId:'',directWork:false,directWorkDetails:{description:'ترتيب الملفات',assignedBy:'وليد',billable:false}});
  if(kind==='start'||kind==='repair_timer')assert.equal(ops[1].data.employeeState,'working');
  else assert.equal(ops.length,1);
 }
 assert.equal(plan('receive',[task('T1','new')],{presence})[0].resource,'tasks');
});
test('direct work rejects empty, invalid or overlong details and never sends client timestamps',()=>{
 for(const patch of [{description:'  '},{assignedBy:'\n'},{description:['fake']},{assignedBy:42},{description:'أ'.repeat(1001)},{assignedBy:'أ'.repeat(161)}]){
  assert.throws(()=>plan('direct_end',[],{presence,directWorkDetails:{...directWorkDetails,...patch}}));
 }
 const [op]=plan('direct_end',[],{presence,directWorkDetails:{...directWorkDetails,directWorkAt:1,endAt:2}});
 assert.deepEqual(op.data.directWorkDetails,{description:'ترتيب الملفات',assignedBy:'وليد',billable:false});
});
test('ending the day during a break requires side-task details and never reopens the board',()=>{
 const held={...p,mode:'break',breakSlots:['T1','@direct'],directWork:false,directWorkAt:0,directWorkElapsedMs:5000};
 const end=details=>plan('work_end',[task('T1','paused')],{presence:held,workSlots:[],directWorkDetails:details});
 assert.throws(()=>end(null));
 const ops=end(directWorkDetails);
 assert.equal(ops.length,1);
 assert.equal(ops[0].resource,'work-presence');
 assert.deepEqual(ops[0].data,{mode:'off',noWork:false,pausedTaskId:'',directWork:false,
  directWorkDetails:{description:'ترتيب الملفات',assignedBy:'وليد',billable:false}});
});
test('an employee gives a billing opinion without setting the client, price or status',()=>{
 const details=patch=>plan('direct_end',[],{presence,directWorkDetails:{...directWorkDetails,...patch}})[0].data.directWorkDetails;
 for(const billable of ['false','true',0,1,null,undefined])assert.throws(()=>details({billable}),/فوترة/);
 assert.deepEqual(details({billable:true,customerId:'fake',amount:'7',directReviewStatus:'approved'}),
  {description:'ترتيب الملفات',assignedBy:'وليد',billable:true});
});
test('many disjoint intervals always partition attendance',()=>{for(let j=0;j<100;j++){const acts=[];for(let i=0;i<20;i++){const start=ms('09:00')+i*1200000,end=start+((j+i)%10)*60000;acts.push({kind:['task','break','no_work'][i%3],taskId:'T'+i,startAt:start,endAt:end});}const d=report({activities:acts});assert.equal(Object.values(d.totals).reduce((x,y)=>x+y),d.presenceMs);assert.ok(Object.values(d.totals).every(x=>x>=0));}});

test('Malformed history invalidates uncovered gaps instead of blaming employee',()=>{const d=report({activities:[{kind:'break',startAt:'invalid',endAt:ms('12:00')}]});assert.equal(d.totals.waste,0);assert.equal(d.totals.review,8*3600000);});
test('Explicit open overnight shift splits after midnight',()=>{const d=M.account({date:'2026-09-27',now:ms('02:00'),timeZone:'UTC',attendance:[{date:'2026-09-26',inTime:'22:00',status:'open'}],activities:[],complete:true});assert.equal(d.presenceMs,2*3600000);assert.equal(d.live,true);});
test('Explicit overnight shift also shows previous-day part as provisional',()=>{const d=M.account({date:'2026-09-26',now:ms('02:00'),timeZone:'UTC',attendance:[{date:'2026-09-26',inTime:'22:00',status:'open'}],complete:true});assert.equal(d.presenceMs,2*3600000);assert.equal(d.live,true);});
test('Conflicting activity within attendance is not reported as outside attendance',()=>{const d=report({activities:[a('task','09:00','12:00','A'),a('break','10:00','10:30')]});assert.equal(d.outsideTaskMs,0);assert.equal(d.totals.review,.5*3600000);});
test('Invalid company timezone is explicitly flagged',()=>{const d=report({timeZone:'not-a-zone'});assert.equal(d.presenceMs,0);assert.ok(d.issues.length);});
test('Spring clock change uses actual elapsed duration',()=>{const d=M.account({date:'2026-03-29',timeZone:'Europe/Paris',now:Date.parse('2026-03-30T12:00Z'),attendance:[{date:'2026-03-29',inTime:'00:00',outTime:'04:00'}],complete:true});assert.equal(d.presenceMs,3*3600000);});
test('Autumn clock change uses actual elapsed duration',()=>{const d=M.account({date:'2026-10-25',timeZone:'Europe/Paris',now:Date.parse('2026-10-26T12:00Z'),attendance:[{date:'2026-10-25',inTime:'00:00',outTime:'04:00'}],complete:true});assert.equal(d.presenceMs,5*3600000);});
test('Documented server response balances an eight-hour day',()=>{const w=require('../backend-contract/workday-response.example.json').data.workday,d=M.account({...w,now:Date.parse(w.asOf)});assert.equal(d.presenceMs,8*3600000);assert.equal(d.totals.task,5.75*3600000);assert.equal(d.totals.waste,3600000);assert.equal(d.totals.review,0);});
test('slot start keeps the other task and side task running, choosing focus or background',()=>{
 const workSlots=['T2','@direct'],tasks=[task(),task('T2','working')];
 for(const [slot,slots] of [['back',['T2','T1','@direct']],['focus',['T1','T2','@direct']]]){
  const [start,order,...rest]=plan('start',tasks,{presence,workSlots,slots});
  assert.deepEqual(rest,[]);
  assert.equal(start.id,'T1');
  assert.deepEqual(start.data.workTiming,{_slot:slot});
  assert.equal(order.resource,'work-presence');
  assert.deepEqual(order.data,{mode:'active',noWork:false,pausedTaskId:'',workOrder:slots});
 }
 assert.deepEqual(workSlots,['T2','@direct']);
 assert.equal(tasks[1].employeeState,'working');
});
test('slot commands reject a fourth task, stale orders, duplicates and unknown identifiers',()=>{
 const workSlots=['T2','T3','@direct'];
 assert.throws(()=>plan('start',[task()],{presence,workSlots}),/٤/);
 assert.throws(()=>plan('direct_start',[],{workSlots:['T1','T2','T3'],directWorkTitle:'مهمة جانبية'}),/٤/);
 for(const slots of [[],['T3','T2'],['T3','T3','T2'],['T2','T3','T1']]){
  assert.throws(()=>plan('reorder',[],{presence,workSlots,slots}),/تغيّرت/);
 }
 assert.throws(()=>plan('promote',[],{presence,workSlots}),/التنفيذ/);
});
test('changing focus orders existing sessions without resetting their clocks',()=>{
 const workSlots=['T1','T2','@direct'];
 const ops=plan('promote',[],{taskId:'@direct',presence,workSlots});
 assert.equal(ops.length,1);
 assert.deepEqual(ops[0].data,{mode:'active',noWork:false,pausedTaskId:'',workOrder:['@direct','T1','T2']});
 assert.deepEqual(plan('reorder',[],{presence,workSlots,slots:workSlots}),[]);
 const [repair]=plan('repair_timer',[task('T2','working')],{taskId:'T2',presence,workSlots});
 assert.deepEqual(repair.data.workTiming,{_command:'repair_missing',_slot:'back'});
});
test('side tasks count within three, require a title and keep a separate end record',()=>{
 const workSlots=['T1'],tasks=[task('T1','working')];
 for(const directWorkTitle of [undefined,'  ','a'.repeat(161),42])
  assert.throws(()=>plan('direct_start',tasks,{workSlots,directWorkTitle}),/عنوان/);
 const [op,...others]=plan('direct_start',tasks,{workSlots,directWorkTitle:'  رد على التعليقات '});
 assert.equal(others.length,0);
 assert.deepEqual(op.data,{mode:'active',noWork:false,pausedTaskId:'',directWork:true,
  workOrder:['T1','@direct'],directWorkTitle:'رد على التعليقات'});
 const parallel={presence,workSlots:['T1','@direct']};
 assert.deepEqual(plan('pause',tasks,parallel).map(op=>op.resource),['tasks']);
 assert.deepEqual(plan('direct_end',tasks,{...parallel,directWorkDetails}).map(op=>op.resource),['work-presence']);
 assert.throws(()=>plan('break',tasks,parallel),/كلّفك/);
 for(const kind of ['break','work_end','no_work']){
  const ops=plan(kind,[...tasks,task('T2','working')],{presence,workSlots:['T1','T2','@direct'],directWorkDetails});
  assert.deepEqual(ops.map(op=>op.data.employeeState||op.data.mode),['paused','paused',kind==='break'?'break':kind==='work_end'?'off':'active']);
  assert.equal(ops[2].data.directWork,false);
 }
});
test('daily work counts only primary minutes while parallel timers remain visible',()=>{
 const side={...a('direct','11:00','12:00'),directWorkTitle:'الرد على التعليقات'};
 const background=a('task','09:30','10:00','B');
 const day=M.dailyAccount({...base,activities:[a('task','09:00','10:00','A'),a('task','10:00','11:00','B'),side],
  backgroundActivities:[background,background,a('task','10:00','12:00','A'),{...side,startAt:ms('10:00'),endAt:ms('11:00')}]});
 assert.equal(day.totals.task,2*3600000);
 assert.equal(day.totals.direct,3600000);
 assert.equal(day.activityMs,3*3600000);
 assert.equal(day.totals.waste,5*3600000);
 assert.equal(day.totals.review,0);
 assert.equal(day.backgroundMs,3.5*3600000);
 assert.equal(day.segments.find(row=>row.kind==='direct').directWorkTitle,side.directWorkTitle);
 assert.equal(day.background.length,3);
 assert.deepEqual(day.byTask.map(t=>t.durationMs),[3600000,3600000]);
});
test('parallel activity is clipped at midnight, ticks from server opens, and never covers an idle gap',()=>{
 const day=M.dailyAccount({...base,backgroundActivities:[
  {kind:'task',startAt:ms('00:00')-900000,endAt:ms('00:30')},
  {...a('task','15:00','16:00','A'),open:true},
  {kind:'task',startAt:'invalid',open:true},
  {...a('task','11:00','12:00','B'),voided:true}
 ]});
 assert.equal(day.background.length,2);
 assert.equal(day.backgroundMs,3.5*3600000);
 assert.equal(day.totals.waste,8*3600000);
 assert.equal(day.activityMs,0);
});
console.log('TOTAL',total);
