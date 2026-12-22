// Full UI, with synthetic fixtures and no connection to any server or employee account.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { setup, origin } = require('./manager_distribution.cjs');

function prepare({state, user}) {
  const row = state.salesTasks.find(t => t.id === 'queue');
  const routed = {senderId:'C',senderName:'مرسل الاختبار',senderDepartment:'التسويق',
    productionDepartment:'التصميم',workerName:'مصمم الاختبار',workerId:'D',stage:'routed'};
  row.followUp = routed;
  row.followUpActions = ['return_sender'];
  for (const [id,stage,actions] of [
    ['work','routed',['request_review']], ['delivery','final',['deliver']],
    ['revisit','review',['request_changes','approve_review']],['return','returned',['reroute']]
  ]) {
    state.salesTasks.push({...row,id,title:id,taskNo:id,employeeState:id==='work'?'working':'new',
      assigneeId:user.employeeId,assignee:user.name,assignmentMode:'follow_up',
      followUp:{...routed,stage,actorName:'اسم <اختبار>',note:'القياس <b>كبير</b>'},
      followUpActions:actions,followUpDestinations:['المونتاج','التصوير']});
  }
  state.followUpWaiting = [{id:'out',title:'خارج القسم للمراجعة',assigneeId:'D',assignee:'مصمم الاختبار',
    department:'التصميم',followUpWaiting:true,departmentOnly:true,followUp:{...routed,stage:'review'}}];
}

(async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  const errors=[];
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1480,height:900}});
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    const {tasks}=await setup(page,prepare);
    const sent=[];
    await page.route('**/api/r34/tasks/*/follow-up', async route=>{
      const req=route.request(), body=req.postDataJSON();
      const id=decodeURIComponent(new URL(req.url()).pathname.split('/').at(-2));
      sent.push({id,body,method:req.method()});
      if (sent.length===1) return route.fulfill({status:409,json:{success:false,message:'يرجى التأكد من المستلم'}});
      const index=tasks.findIndex(t=>t.id===id);
      if (index>=0) tasks.splice(index,1);
      return route.fulfill({json:{success:true,data:{id,task:null}}});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    const dialog=page.locator('#taskFollowUpDialog[open]');
    const send=dialog.locator('button[type="submit"]');
    const submit=async (id,command)=>{
      const before=sent.length;
      await send.click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(sent.length,before+1);
      const last=sent.at(-1);
      assert.equal(last.method,'POST');
      assert.equal(last.id,id);
      assert.equal(last.body.version,1);
      assert.equal(last.body.command,command);
      assert.ok(last.body.requestId);
      assert.equal('assigneeId' in last.body,false);
    };
    await page.locator('#appSidebar [href="?section=design"]').click();
    await page.locator('#designApp [data-action="assignment"]:visible').first().click();
    const board=await page.evaluate(()=>{
      const manager=MoshApi.user;
      const team=productiveManagerList('التصميم',manager,false).tasks.find(t=>t.id==='out');
      const mine=productiveManagerList('التصميم',manager,true).tasks;
      return [team?.followUpWaiting,team&&productiveTaskStateLabel(team),mine.some(t=>t.id==='out')];
    });
    assert.deepEqual(board,[true,'بانتظار موافقة مرسل الاختبار',false]);
    const queue=page.locator('#designApp [data-follow-task="queue"][data-follow-command="return_sender"]:visible');
    await queue.click();
    assert.match(await dialog.innerText(),/مرسل الاختبار/);
    await dialog.locator('textarea').fill('هذا ريل للمونتاج');
    await send.click();
    await dialog.locator('[role="alert"]').waitFor();
    assert.equal(await dialog.locator('textarea').inputValue(),'هذا ريل للمونتاج');
    await submit('queue','return_sender');
    await queue.waitFor({state:'hidden'});
    assert.equal(sent.at(-1).body.note,'هذا ريل للمونتاج');
    for (const [id,cmd] of [['revisit','approve_review'],['delivery','deliver'],['return','reroute'],['work','request_review']]) {
      await page.goto(origin);
      await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
      await page.evaluate(id=>window.MoshEmployeeTaskOverlay47.open(id),id);
      const panel=page.locator('#emp47TaskStage .task-follow-panel');
      await panel.waitFor();
      if(id==='revisit'||id==='delivery') {
        assert.equal(await panel.locator('.task-follow-note b').count(),0);
        assert.match(await panel.innerText(),/<b>كبير<\/b>/);
        assert.equal(await page.locator('#emp47TaskStage [data-workflow-action]:visible').count(),0);
        if(id==='revisit') {
          await panel.locator('[data-follow-command="request_changes"]').click();
          assert.match(await dialog.innerText(),/مصمم الاختبار/);
          await dialog.locator('[data-follow-cancel]').click();
        }
      }
      await panel.locator('[data-follow-command="'+cmd+'"]').click();
      if(cmd==='reroute') await dialog.locator('select').selectOption('المونتاج');
      await submit(id,cmd);
      if(cmd==='reroute') assert.equal(sent.at(-1).body.department,'المونتاج');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: manager return, conflict recovery, review, revision, final delivery, rerouting');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
