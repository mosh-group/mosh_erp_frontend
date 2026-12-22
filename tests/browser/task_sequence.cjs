// Real task tables, offline fixture. Exercise serial widths without creating thousands of tasks.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup,origin} = require('./manager_distribution.cjs');

async function checkTable(page, selector, {cards = false, plain = false} = {}) {
  const table = page.locator(selector).first();
  await table.locator('tbody tr:nth-child(2)').waitFor();
  await page.evaluate(() => document.fonts.ready);
  // Verify the actual Arabic UI before substituting longer row numbers.
  const initial = await table.evaluate(el => [...el.tBodies[0].rows].slice(0,2).map(row=>row.cells[0].textContent.trim()));
  assert.deepEqual(initial,['1','2'],selector);
  for (const width of [1440,1920,390]) {
    await page.setViewportSize({width,height:900});
    for (const serials of [['1','5653'],['1','12345678']]) {
      const rows = await table.evaluate((el,values) => {
        const samples = [...el.tBodies[0].rows].slice(0,2);
        samples.forEach((row,i) => { row.cells[0].textContent = values[i]; });
        return samples.map(row => {
          const serial = row.cells[0];
          const number = row.querySelector('.mt54-task-number') || row.cells[1];
          const range = document.createRange();
          range.selectNodeContents(serial);
          const bounds = range.getBoundingClientRect();
          range.selectNodeContents(number);
          const ref = range.getBoundingClientRect();
          return {width:serial.offsetWidth, text:bounds.width, gap:bounds.left-ref.right,
            right:ref.right, number:number.textContent, wraps:bounds.height>24};
        });
      }, serials);
      if (cards && width === 390) {
        assert.ok(rows.every(r=>r.width===0),selector);
      } else {
        for (const row of rows) {
          assert.ok(!row.wraps && row.text>0 && row.text<=row.width && row.width<100,
            selector+' '+width+' '+JSON.stringify(row));
          assert.ok(row.gap>=6 && row.gap<60,selector+' '+width+' '+JSON.stringify(row));
        }
        assert.ok(Math.abs(rows[0].right-rows[1].right)<1,selector+' '+width+' '+JSON.stringify(rows));
      }
      if (!plain) assert.ok(rows.every(r=>/^TASK\/\d+$/.test(r.number)),selector);
    }
  }
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS',selector);
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER||'chrome',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try {
    const options = {offline:true,serviceWorkers:'block',viewport:{width:1440,height:900}};
    const page = await browser.newPage(options);
    page.setDefaultTimeout(5000);
    const {tasks} = await setup(page,({state,user})=>{
      Object.assign(user,{isRoot:true,roleId:'app_programmer',taskScope:'all',canOpenTasksSection:true});
      state.departmentManagers['التسويق']=user.employeeId;
      state.salesTasks.forEach((t,index)=>{
        delete t.pendingManagerDistribution;
        Object.assign(t,{department:index<2?'التسويق':'التصميم',assigneeId:user.employeeId,assignee:user.name,
          taskNo:'TASK/00'+(392+index),title:'تصميم بوست '+index,assignmentMode:'manager_assigned'});
      });
    });
    await page.route('**/api/tasks?*',route=>route.fulfill({json:{
      success:true,data:tasks,meta:{total:tasks.length,lastPage:1,customers:[]}
    }}));
    await page.route('**/api/marketing/task-tracking?*',route=>route.fulfill({json:{success:true,data:{tasks}}}));
    await page.goto(origin);
    await page.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await page.evaluate(()=>goApp('tasks'));
    await checkTable(page,'#allTasksContainer table[data-task-sequence]');
    await page.locator('#marketingFollowUpToggle').click();
    await checkTable(page,'[data-follow-up-rows] table[data-task-sequence]',{plain:true});
    await page.evaluate(()=>goApp('design'));
    await page.evaluate(()=>openProductiveRunningTasksPage('design'));
    await checkTable(page,'#designApp table[data-task-sequence]',{cards:true});
    await page.evaluate(()=>goApp('marketing'));
    await page.evaluate(()=>MoshDepartmentDashboard.openDashboard('marketing'));
    await checkTable(page,'#marketingApp .db9-table[data-task-sequence]');
    await page.evaluate(()=>MoshMarketingV33.openView('tasks'));
    await checkTable(page,'#marketingApp [data-r371-marketing-tasks]');

    // The visibility rules restore the department board for a manager.
    const employee = await browser.newPage(options);
    employee.setDefaultTimeout(5000);
    await setup(employee,({state,user})=>{
      Object.assign(user,{employeeId:'D',name:'موظف التصميم',roleId:'role_employee',taskScope:'mine'});
      state.salesTasks = tasks.filter(t=>t.department==='التصميم').map(t=>({
        ...t,assigneeId:user.employeeId,assignee:user.name
      }));
    });
    await employee.goto(origin);
    await employee.waitForFunction(()=>window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
    await employee.evaluate(()=>goApp('design'));
    await checkTable(employee,'#designApp .auth38-my-table',{cards:true});
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
