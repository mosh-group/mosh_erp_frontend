// Full application UI, with every request intercepted. No real accounts or tasks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),origin='http://localhost:5500';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'api-map.json')));
async function fixture(page){
 const state={salesOrders:[]},writes=[];
 function set(key,value){const parts=key.split('.');let at=state;for(const p of parts.slice(0,-1))at=at[p]||={};at[parts.at(-1)]=value;}
 for(const r of Object.values(manifest.resources))set(r.statePath,r.mode==='map'?{}:[]);
 for(const p of Object.values(manifest.settings))set(p,{});
 const permissions=Object.fromEntries(['view','dashboard','running','list','details','edit','assign','create','status','attachments','approve','approvals'].map(p=>[p,true]));
 const user={id:'fixture-manager',employeeId:'M',name:'مدير اختبار',username:'fixture',active:true,isRoot:false,roleId:'role_manager',
  taskScope:'department',department:'التصميم',landing:'dashboard',_version:1,welcomeAcknowledgedAt:'2026-01-01',
  moduleOverrides:{editing:permissions,design:permissions,marketing:permissions,dashboard:{view:true,dashboard:true}},globalOverrides:{createTasks:true}};
 state.staffProfiles=[['M','مدير اختبار','التصميم'],['A','منفذ أول','المونتاج'],['B','منفذ ثان','المونتاج'],['C','موظف التسويق','التسويق']]
  .map(([id,name,department])=>({id,name,department,active:true,employmentStatus:'active',_version:1}));
 state.departmentManagers={'المونتاج':'M','التصميم':'M','التسويق':'C'};
 state.customers=[{id:'client',name:'عميل اختبار',_version:1}];
 state.salesTasks=['single','team','return'].map(id=>({id,title:'مهمة اختبار '+id,taskNo:id,department:'المونتاج',assigneeId:'M',assignee:'مدير اختبار',
  customer:'عميل اختبار',customerId:'client',status:'in_progress',employeeState:'new',assignmentMode:'direct',_version:1,
  history:[{text:'أرسلها قسم التسويق',by:'مرسل',time:'2026-01-01'}],workChat:[{id:'msg-'+id,kind:'text',text:'محادثة محفوظة',by:'مرسل',time:'2026-01-01'}],attachments:[]}));
 const boot={state,user,users:[user],roles:[],resources:manifest.resources,settingPaths:manifest.settings,settings:{},
  security:{sessionMinutes:480},csrfToken:'fixture-token',revision:1,loadedResources:Object.keys(manifest.resources)};
 let next=100;
 await page.context().route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),p=url.pathname;
  if(p.startsWith('/api/')){
   let data={items:[],employees:[],totals:{},capabilities:{}};
   if(p==='/api/auth/status'||p==='/api/auth/session')data={authenticated:true,accountId:user.id,setupRequired:false,csrfToken:'fixture-token'};
   else if(p==='/api/bootstrap')data=boot;
   else if(p==='/api/auth/me')data={user};
   else if(p.startsWith('/api/tasks/')){
    const task=state.salesTasks.find(t=>t.id===decodeURIComponent(p.slice('/api/tasks/'.length)));
    if(request.method()==='PATCH'){
     const body=request.postDataJSON();writes.push({operations:[{resource:'tasks',action:'update',id:task.id,data:body}]});
     Object.assign(task,body,{_version:task._version+1});
    }
    data=task;
   }
   else if(p.startsWith('/api/task-views/family/'))data=state.salesTasks;
   else if(p==='/api/tasks'||p.startsWith('/api/task-views/')&&request.method()==='GET')data={items:state.salesTasks,total:state.salesTasks.length,hasMore:false};
   else if(p==='/api/task-views/reserve'){
    const count=request.postDataJSON().count;data={first:next,last:next+count-1};next+=count;
   }else if(p==='/api/transactions'){
    const body=request.postDataJSON();writes.push(body);
    data={transactionId:'fixture-'+writes.length,revision:writes.length+1,changes:body.operations.map(op=>{
     const key=manifest.resources[op.resource]?.statePath;
     const list=key?.split('.').reduce((value,k)=>value?.[k],state);
     if(!Array.isArray(list))return {resource:op.resource,id:op.id,data:{...op.data,_version:1}};
     let task=list.find(t=>String(t.id)===String(op.id));
     if(!task){task={id:op.id,_version:0};list.push(task);}
     Object.assign(task,op.data,{_version:task._version+1});
     return {resource:op.resource,id:task.id,data:task};
    })};
   }else if(!['GET','OPTIONS','HEAD'].includes(request.method()))return route.fulfill({status:405,body:'{}'});
   return route.fulfill({json:{success:true,data},headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-CSRF-TOKEN, X-Mosh-Account, Idempotency-Key','Access-Control-Allow-Methods':'GET,POST,PATCH,OPTIONS'}});
  }
  if(url.hostname!=='localhost')return route.abort();
  const file=path.resolve(root,'.'+decodeURIComponent(p==='/'?'/index.html':p));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
  return route.fulfill({body:p==='/config.js'?`window.API_BASE_URL='${origin}/api';`:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream'});
 });
 return {state,writes};
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
   const {state,writes}=await fixture(page);
   await page.goto(origin);await page.waitForFunction(()=>window.MoshTaskWorkspace08&&!document.getElementById('moshEntry36'));
   await page.locator('[data-mosh-install]').waitFor({state:'visible'});
   await page.evaluate(()=>MoshApi.flush());writes.length=0;
   page.setDefaultTimeout(7000);
   for(const id of ['single','team','return']){
    await page.evaluate(id=>{goApp('dashboard');MoshEmployeeTaskOverlay47.open(id);},id);
    const overlay=page.locator('#emp47TaskOverlay.show');
    await overlay.getByRole('button',{name:'توزيع داخل القسم',exact:true}).click();
    const field=overlay.locator('[id^=managerAssignee_]');await field.waitFor({state:'visible'});
    assert.deepEqual((await field.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value).filter(Boolean))).sort(),['A','B','M']);
    if(id==='single'){
     await field.selectOption('A');await overlay.getByRole('button',{name:'توزيع',exact:true}).click();
     await page.waitForFunction(()=>!document.querySelector('#emp47TaskOverlay.show')).catch(async error=>{console.error(JSON.stringify({id,errors,writes,view:await page.locator('#emp47TaskOverlay').innerText()}));throw error;});
     assert.equal(state.salesTasks.find(t=>t.id===id).assigneeId,'A');
    }else if(id==='team'){
     await overlay.getByRole('button',{name:'توزيع على أكثر من موظف',exact:true}).click();
     await page.locator('#sd32Modal [data-sd32-person=A]').check();await page.locator('#sd32Modal [data-sd32-person=B]').check();
     await page.locator('#sd32SaveBtn').click();await page.locator('#sd32Modal.show').waitFor({state:'hidden'});
     const members=state.salesTasks.filter(t=>t.sharedRootTaskId===id&&t.sharedNodeType==='member');
     assert.deepEqual(members.map(t=>t.assigneeId).sort(),['A','B']);
     assert.ok(members.every(t=>t.department==='المونتاج'));
    }else{
     await overlay.getByRole('button',{name:'تحويل / إرجاع إلى قسم',exact:true}).click();
     await overlay.locator('[id^=managerTransferDept_]').selectOption('التسويق');
     await overlay.getByRole('button',{name:'ترحيل لقسم آخر',exact:true}).click();
     await page.waitForFunction(()=>!document.querySelector('#emp47TaskOverlay.show')).catch(async error=>{console.error(JSON.stringify({id,errors,writes,view:await page.locator('#emp47TaskOverlay').innerText()}));throw error;});
     const t=state.salesTasks.find(t=>t.id===id);assert.equal(t.department,'التسويق');assert.equal(t.assigneeId,'');
    }
    const task=state.salesTasks.find(t=>t.id===id);assert.equal(task.workChat[0].text,'محادثة محفوظة');assert.equal(task.history[0].text,'أرسلها قسم التسويق');
   }
   assert.deepEqual(errors,[]);assert.equal(writes.length,3);
   assert.ok(writes.every(write=>write.operations.every(op=>op.resource==='tasks')),'Routing writes only task records');
   console.log(JSON.stringify({width,passed:['single','team','return','preserved conversation/history'],writes:writes.length}));
   await context.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
