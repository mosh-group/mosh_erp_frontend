// Exercise an ordinary employee's Marketing menu and task list against the offline app.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

function prepare({state,user,roles}, formerPreset) {
  const access = {view:true,running:true,details:true,status:true};
  Object.assign(user,{employeeId:'C',name:'موظف التسويق',roleId:'role_employee',department:formerPreset?'السوشال ميديا':'التسويق',
    taskScope:'mine',marketingTasksOnly:false,canReceiveSocialTasks:true,canExecuteMarketingAssignment:true,
    marketingEmployeePermissions:{...access,formerPreset},
    moduleOverrides:formerPreset?{social:access,marketing:{view:false,running:false,details:false,status:false}}:{}});
  roles.push({id:user.roleId,scope:'department_limited',taskScope:'mine',scopeActions:access});
  state.departmentManagers['التسويق']='M';
  const task = {id:'101',taskNo:'TEST/101',title:'مهمة تسويق شخصية',customer:'العميل الأول',department:'التسويق',
    status:'in_progress',employeeState:'new',assignmentMode:'direct',assigneeId:user.employeeId,
    assignee:user.name,_version:1,workChat:[],attachments:[],history:[]};
  state.salesTasks.splice(0,state.salesTasks.length,task,
    {...task,id:'102',taskNo:'TEST/102',department:'التصميم',title:'مهمة أخرى مسندة لي',customer:'العميل الثاني'},
    {...task,id:'103',taskNo:'TEST/103',assigneeId:'M',assignee:'المدير',title:'مهمة زميل'});
}

async function check(browser, width, formerPreset) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width,height:940}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const fixture = await setup(page, boot=>prepare(boot,formerPreset));
  await page.route('**/api/marketing/task-tracking',route=>route.fulfill({json:{success:true,data:{
    tasks:[{id:'104',title:'للمتابعة بعد التحويل',department:'التصميم',status:'in_progress'}]
  }}}));
  await page.goto(origin);
  await page.waitForFunction(()=>window.MoshTaskInbox49 && !document.getElementById('moshEntry36'));
  const menu = page.locator('#appSidebar [href="?section=marketing"]');
  if (width < 700) await page.locator('.mv-mobile-nav').click();
  await menu.waitFor();
  assert.ok(await page.locator('#appSidebar [href="?section=social"]').isHidden());
  assert.ok(await page.locator('#customerPackagesNav').isHidden());
  await menu.click();
  const host = page.locator('#auth38EmployeeTasksHost_marketing');
  await host.waitFor();
  assert.equal(await page.locator('#marketingApp[data-marketing-tasks-only]').count(),0);
  assert.equal(await host.locator('[data-auth38-open="103"]').count(),0);
  await host.locator('[data-auth38-open="101"]').waitFor();
  await host.locator('[data-auth38-open="102"]').waitFor();
  assert.equal(await page.locator('#marketingApp [data-r29="customers"]:visible').count(),0);
  const customers = host.locator('#auth38CustomerFilter');
  await customers.selectOption('العميل الأول');
  assert.equal(await host.locator('[data-auth38-open="102"]').count(),0);
  await host.locator('[data-auth38-open="101"]').waitFor();
  await customers.selectOption('');
  await host.locator('[data-auth38-open="102"]').waitFor();
  await host.locator('[data-mr49-list="tracking"]').click();
  const dialog = page.locator('#mr49ListDialog[open]');
  await dialog.getByText('للمتابعة بعد التحويل',{exact:false}).first().waitFor();
  await dialog.locator('[data-mr49-list-close]:visible').first().click();
  await host.locator('[data-auth38-open="101"]').click();
  await page.locator('#emp47TaskStage:visible, #marketingTaskWorkspace:visible').first().waitFor();
  assert.deepEqual(fixture.writes,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    await check(browser,1440,false);
    for (const width of [1440,390]) await check(browser,width,true);
    console.log('Marketing employee navigation and tracking passed on desktop and mobile.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
