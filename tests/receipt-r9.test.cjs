const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(){
 const events=[],sent=[];
 const c={console,Headers,FormData,URLSearchParams,Date,JSON,setTimeout,clearTimeout,crypto:require('node:crypto').webcrypto,CustomEvent:class{constructor(type,data){this.type=type;this.detail=data?.detail}},state:{salesTasks:[],workEvidence:{},customers:[],services:[],invoices:[{id:'I1',note:'saved',_version:1}]},customersCatalog:[],servicesCatalog:[],lastSavedStateRaw:'',document:{documentElement:{dataset:{}},dispatchEvent:e=>events.push(e)},addEventListener:()=>{}};
 c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/api-client.js'),'utf8'),c);
 const a=c.MoshApi;a.user={id:'U1'};a.resources={tasks:{statePath:'salesTasks',mode:'array'},'work-presence':{statePath:'workEvidence',mode:'map'},invoices:{statePath:'invoices',mode:'array'}};a.initialize();
 a.request=async(url,options)=>{sent.push({url,...JSON.parse(JSON.stringify(options))});return {changes:options.body.operations.map(op=>({resource:op.resource,id:op.id,data:{id:op.id,_version:(op.version||0)+1,employeeState:'received',...op.data}}))}};
 return {c,a,events,sent};
}
test('side assignment fields survive workdesk transport including false, and clear on the server-confirmed end',async()=>{
 const {a,c,sent}=fixture();
 const id='id:E1',assignment={directWorkAssignedBy:'وليد',directWorkBillable:false};
 c.state.workEvidence[id]={id,mode:'active',directWork:false,_version:2};
 a.initialize();
 const commit=data=>a.commitWorkdesk(()=>[{resource:'work-presence',id,action:'update',data}]);
 const start={mode:'active',directWork:true,directWorkTitle:'متابعة',...assignment};
 await commit(start);
 assert.deepEqual(sent[0].body.operations[0].data,start);
 assert.equal(c.state.workEvidence[id].directWorkAssignedBy,'وليد');
 assert.equal(c.state.workEvidence[id].directWorkBillable,false);
 const end={mode:'active',directWork:false,directWorkDetails:{description:'تمت المتابعة'}};
 for(const [field,value] of [['directWorkAssignedBy','بديل'],['directWorkBillable',true]]){
  c.state.workEvidence[id][field]=value;
  await assert.rejects(commit(end),/تعديلات غير محفوظة/);
  await a.save();
  assert.equal(sent.length,1,'ordinary saves must not change a recorded assignment');
  c.state.workEvidence[id][field]=assignment[field];
 }
 const request=a.request;
 a.request=(...args)=>{
  Object.assign(c.state.workEvidence[id],{directWorkAssignedBy:'بديل',directWorkBillable:true});
  return request(...args);
 };
 await commit(end);
 assert.deepEqual(sent[1].body.operations[0].data,end);
 assert.equal(sent[1].body.operations[0].version,3);
 for(const field of Object.keys(assignment))assert.equal(Object.hasOwn(c.state.workEvidence[id],field),false);
 await a.save();
 assert.equal(sent.length,2);
});
const saved=()=>({id:'CREATED-SERVER-ID',_version:1,title:'New task',employeeState:'new',status:'in_progress',assigneeId:'E1',workChat:[],workTiming:{totalMs:0,activeStartedAt:0,sessions:[]}});
test('R9 confirmed creation is immediately receivable using its saved version',async()=>{const {a,c,sent}=fixture();a.acceptCreatedTask(saved(),'U1');await a.commitWorkdesk(()=>[{resource:'tasks',action:'update',id:'CREATED-SERVER-ID',data:{employeeState:'received'}}]);assert.equal(sent[0].body.operations[0].version,1);assert.equal(c.state.salesTasks[0].employeeState,'received');});
test('R9 direct creation is not repeated by the next global save',async()=>{const {a,sent}=fixture();a.acceptCreatedTask(saved(),'U1');await a.save();assert.equal(sent.length,0);});
test('R9 does not flush or lose unrelated invoice drafts',async()=>{const {a,c,sent}=fixture();c.state.invoices[0].note='UNSAVED DRAFT';a.acceptCreatedTask(saved(),'U1');await a.commitWorkdesk(()=>[{resource:'tasks',action:'update',id:'CREATED-SERVER-ID',data:{employeeState:'received'}}]);assert.equal(c.state.invoices[0].note,'UNSAVED DRAFT');assert.deepEqual(sent[0].body.operations.map(o=>o.resource),['tasks']);});
test('R9 duplicate server response cannot create two tasks or overwrite edits',()=>{const {a,c}=fixture();a.acceptCreatedTask(saved(),'U1');c.state.salesTasks[0].title='draft title';a.acceptCreatedTask(saved(),'U1');assert.equal(c.state.salesTasks.length,1);assert.equal(c.state.salesTasks[0].title,'draft title');});
test('R9 malformed response cannot manufacture a saved task',()=>{const {a,c}=fixture();for(const row of [null,{},[],{id:'X'},{id:'X',_version:0},{id:'X',_version:1.5}])assert.throws(()=>a.acceptCreatedTask(row,'U1'));assert.equal(c.state.salesTasks.length,0);});
test('R9 changed login cannot receive a response belonging to the previous account',()=>{const {a,c}=fixture();assert.throws(()=>a.acceptCreatedTask(saved(),'OTHER'));assert.equal(c.state.salesTasks.length,0);});
test('R9 later server version is not replaced by a delayed creation response',()=>{const {a,c}=fixture();a.acceptCreatedTask({...saved(),_version:2,employeeState:'received'},'U1');a.acceptCreatedTask(saved(),'U1');assert.equal(c.state.salesTasks[0]._version,2);assert.equal(c.state.salesTasks[0].employeeState,'received');});
test('R9 newer confirmed projection preserves existing task editor draft',()=>{const {a,c}=fixture();a.acceptCreatedTask(saved(),'U1');c.state.salesTasks[0].title='draft title';a.acceptCreatedTask({...saved(),_version:2,employeeState:'received'},'U1');assert.equal(c.state.salesTasks[0].title,'draft title');assert.equal(c.state.salesTasks[0].employeeState,'received');});
test('R9 nonregistered task still cannot bypass the server baseline guard',async()=>{const {a,c,sent}=fixture();c.state.salesTasks.push(saved());await assert.rejects(a.commitWorkdesk(()=>[{resource:'tasks',action:'update',id:'CREATED-SERVER-ID',data:{employeeState:'received'}}]),/السجل غير متاح/);assert.equal(sent.length,0);});
test('approval from an older session uses the latest history and version', async () => {
 const {a,c}=fixture(),old=saved();
 a.acceptCreatedTask(old,'U1');
 const fresh={...old,_version:5,employeeState:'submitted',history:[{text:'employee submitted'}]};
 const calls=[];
 a.request=async(url,options)=>{
  calls.push(options.method||'GET');
  if(!options.method)return fresh;
  assert.equal(options.body._version,5);
  assert.equal(options.body.history[0].text,'employee submitted');
  return {id:old.id,outcome:'follow_up',pricingStatus:'pending'};
 };
 const result=await a.commitTask(old.id,t=>{
  assert.equal(t.employeeState,'submitted');
  return {history:t.history,employeeState:'finished'};
 },{latest:true});
 assert.deepEqual(calls,['GET','PATCH']);
 assert.equal(result.department,'المهمات');
 assert.equal(result.pricingStatus,'pending');
 assert.equal(c.state.salesTasks.length,0);
});
