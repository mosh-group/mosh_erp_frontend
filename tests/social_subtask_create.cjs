const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {setImmediate:nextTurn} = require('node:timers/promises');

const source = fs.readFileSync(path.join(__dirname, '../js/02-mosh-core-runtime-14.js'), 'utf8');
const start = source.indexOf('let currentParentTaskId=');
const end = source.indexOf('function getSubTasks(', start);
assert.ok(start >= 0 && end > start);
const social = 'التسويق';
const team = [{id:'K1', name:'ريم'}, {id:'K2', name:'عمر'}];

function fixture({canCreate = true, request = async () => ({marketingEmployees:team}), commit} = {}) {
  const tasks = [{id:'P', taskNo:'T01', title:'باقة', department:'التسويق', customer:'عميل', _version:4}];
  const fields = {}, errors = [], requests = [], writes = [];
  function receipt(options) {
    const [update, create] = options.body.operations;
    const {socialKeyAccountIds, ...child} = create.data;
    const stage = socialKeyAccountIds.length ? 'key_account' : 'distribution';
    return {transactionId:'T1',changes:[
      {resource:'tasks', id:'P', data:{...tasks[0],...update.data,_version:5}},
      {resource:'tasks', id:create.id, data:{...child, socialFlow:{stage},_version:1}}
    ]};
  }
  function element() {
    return {
      style:{}, dataset:{}, children:[], value:'', classList:new Set(),
      closest() { return this; },
      querySelector() { return {remove:() => {this.socialRemoved = true;}}; },
      addEventListener(event, fn) { this[event] = fn; },
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = nodes; },
      focus() {}
    };
  }
  const field = id => fields[id] ??= {...element(), id};
  field('subTaskDepartment').options = ['التصميم','التصوير','المونتاج','التسويق'].map(value => ({
    value, cloneNode() { return {value}; }
  }));
  const modal = field('subTaskModal');
  modal.classList.contains = name => modal.classList.has(name);
  const ctx = {
    document:{getElementById:field, createElement:element, querySelectorAll:() => [], addEventListener() {}},
    state:{salesTasks:tasks},
    MoshApi:{user:{id:'U1',canCreateSocialSubtask:canCreate}, reserveTaskIds:async () => 2, showError:e => errors.push(e),
      transactions:[], acceptServerChanges(changes,owner) {
        assert.equal(owner,ctx.MoshApi.user.id);
        for (const change of changes) {
          if (change.id === 'P') Object.assign(tasks[0],change.data);
          else if (change.data) tasks.push(change.data);
        }
      }},
    Mosh34:{snapshot:() => ({owner:'U1'}), request:(url,opts,session) => {
      if (url === '/transactions') {
        writes.push(opts);
        return commit ? commit(opts,receipt) : receipt(opts);
      }
      requests.push([url,session.owner]);
      return request();
    }},
    MoshValidation09:{clear() {}, report:rows => errors.push(rows[0][1])},
    taskCreationDepartmentAllowed:() => true, validateTaskCreationDepartment:() => true,
    staffProfileDepartments:() => ['التصميم','التصوير','المونتاج','التسويق'],
    setTaskCreationDepartmentChoices:(id,value) => {field(id).value = value;},
    taskIdentity:id => ({id,taskNo:'T02'}), canChooseTaskAssignees:() => false,
    normalizeStaffName:name => name, getDirectManagerName:() => '', activityTimestamp:() => 100,
    currentUserDisplayName:() => 'تسويق', closeModal:() => modal.classList.delete('show'),
    save:async () => {}, refreshSubTaskAssignmentUI() {}, openTaskDetails() {},
    setDirtyState() {}, refreshSaveButtons() {}, pushAppUndo() {}
  };
  ctx.window = ctx;
  vm.runInNewContext(source.slice(start,end), ctx);
  ctx.openSubTaskModal('P');
  field('subTaskTitle').value = 'ريل ١';
  ctx.selectSubTaskType('social');
  function choose(i) {
    const input = field('subTaskKeyAccount').children[i].children[0];
    input.checked = !input.checked;
    input.change();
  }
  return {ctx, field, tasks, errors, requests, writes, choose};
}

test('subtask type is a single dropdown and changing back to a department hides social options', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const assignment = html.slice(html.indexOf('id="subTaskSocialAssignment"'), html.indexOf('id="subTaskDepartment"'));
  assert.match(assignment, /موظفي التسويق مباشرةً/);
  assert.match(assignment, /Marketing staff/);
  assert.doesNotMatch(assignment, /كي أكاونت|Key Account/i);
  const select = html.match(/<select id="subTaskType"[\s\S]*?<\/select>/)?.[0];
  assert.match(select, /onchange="selectSubTaskType\(this.value\)"/);
  assert.match(select, /<option value="social"/);
  assert.match(select, /<optgroup id="subTaskOtherDepartments"/);
  assert.doesNotMatch(select, /<option value="department"/);
  const {ctx,field,tasks}=fixture();
  assert.equal(field('subTaskType').value,'social');
  assert.equal(field('subTaskDepartment').hidden,true);
  assert.equal(field('subTaskSocialAssignment').hidden,false);
  assert.deepEqual(field('subTaskOtherDepartments').children.map(option=>option.value),['التصميم','التصوير','المونتاج','التسويق']);
  ctx.selectSubTaskType('التصميم');
  field('subTaskAssignee').value='مصمّم';
  ctx.selectSubTaskType('المونتاج');
  assert.equal(field('subTaskType').value,'المونتاج');
  assert.equal(field('subTaskDepartment').value,'المونتاج');
  assert.equal(field('subTaskDepartment').hidden,true);
  assert.equal(field('subTaskAssignee').value,'');
  assert.equal(field('subTaskSocialAssignment').hidden,true);
  await ctx.saveSubTask();
  assert.equal(tasks[1].department,'المونتاج');
  assert.equal('socialKeyAccountIds' in tasks[1],false);
});

test('default social intake only updates parent history and creates a single child for the manager', async () => {
  const {ctx, tasks, requests, writes} = fixture();
  ctx.save = () => assert.fail('Social creation must not flush unrelated drafts');
  ctx.state.customers = [{name:'Unsaved'}];
  await ctx.saveSubTask();
  assert.equal(requests.length,0);
  assert.equal(tasks.length,2);
  assert.equal(writes.length,1);
  const [update,create] = writes[0].body.operations;
  assert.equal(writes[0].body.operations.length,2);
  assert.equal(update.resource,'tasks');
  assert.equal(update.action,'update');
  assert.equal(update.id,'P');
  assert.equal(update.version,4);
  assert.deepEqual(Object.keys(update.data),['history']);
  assert.equal(create.action,'create');
  assert.equal(create.resource,'tasks');
  assert.equal(tasks[0]._version,5);
  assert.equal(tasks[1].socialFlow.stage,'distribution');
  assert.equal('socialKeyAccountIds' in tasks[1],false);
  const task = create.data;
  assert.equal(task.parentTaskId,'P');
  assert.equal(task.customer,'عميل');
  assert.equal(task.department,social);
  assert.equal(task.assigneeId,'');
  assert.equal(task.assignmentMode,'manager');
  assert.deepEqual([...task.socialKeyAccountIds],[]);
  assert.equal('socialFlow' in task,false);
});

for (const count of [1,2]) test('direct assignment to ' + count + ' Marketing staff keeps one shared subtask', async () => {
  const {ctx, field, choose, tasks, errors, requests, writes} = fixture();
  assert.ok(field('subTaskOtherDepartments').children.some(option => option.value === 'التسويق'));
  ctx.selectSocialAssignment('direct');
  await nextTurn();
  await ctx.saveSubTask();
  assert.equal(tasks.length,1);
  assert.deepEqual(errors,['اختر موظفاً واحداً على الأقل من قسم التسويق.']);
  assert.deepEqual(requests,[['/r34/social-subtasks/options','U1']]);
  choose(1);
  if (count === 2) choose(0);
  await Promise.all([ctx.saveSubTask(),ctx.saveSubTask()]);
  assert.equal(tasks.length,2);
  assert.equal(writes.length,1);
  assert.deepEqual([...writes[0].body.operations[1].data.socialKeyAccountIds],count === 1 ? ['K2'] : ['K2','K1']);
  assert.equal(tasks[1].assigneeId,'K2');
  assert.equal(tasks[1].assignee,team[1].name);
  assert.equal(tasks[1].assignmentMode,'direct');
});

test('empty Marketing list uses the server reason and retries without showing legacy recipients', async () => {
  let data = {marketingEmployees:[],keyAccounts:team,marketingAvailability:'no_linked_account'};
  const {ctx,field,choose,tasks,writes} = fixture({request:async () => data});
  ctx.MoshSocialSubtask = {rosterHint:response => response.marketingAvailability === 'no_linked_account'
    ? ['لا توجد حسابات مرتبطة بموظفي التسويق.', 'No linked Marketing accounts.'] : null};
  ctx.selectSocialAssignment('direct');
  await nextTurn();
  assert.equal(field('subTaskKeyAccount').children.length,0);
  assert.equal(field('subTaskKeyAccountHint').textContent,'لا توجد حسابات مرتبطة بموظفي التسويق.');
  assert.equal(field('subTaskKeyAccountRetry').hidden,false);
  await ctx.saveSubTask();
  assert.equal(writes.length,0);
  data = {marketingEmployees:[{},team[1]],keyAccounts:[team[0]],marketingAvailability:'ready'};
  await ctx.loadSubTaskKeyAccounts();
  assert.equal(field('subTaskKeyAccountRetry').hidden,true);
  choose(0);
  await ctx.saveSubTask();
  assert.equal(tasks[1].assigneeId,'K2');
});

test('a malformed directory allows retry and a previous server can still provide Marketing staff', async () => {
  let data = {marketingEmployees:[{}],keyAccounts:team};
  const {ctx,field,choose,tasks} = fixture({request:async () => data});
  ctx.selectSocialAssignment('direct');
  await nextTurn();
  assert.equal(field('subTaskKeyAccount').children.length,0);
  assert.match(field('subTaskKeyAccountHint').textContent,/موظفي التسويق/);
  assert.equal(field('subTaskKeyAccountRetry').hidden,false);
  data = {keyAccounts:team};
  await ctx.loadSubTaskKeyAccounts();
  choose(0);
  await ctx.saveSubTask();
  assert.equal(tasks[1].assigneeId,'K1');
});

test('switching back to the manager discards direct selections in the request', async () => {
  const {ctx, choose, tasks, writes} = fixture();
  ctx.selectSocialAssignment('direct');
  await nextTurn();
  choose(0);
  ctx.selectSocialAssignment('manager');
  await ctx.saveSubTask();
  assert.equal(tasks[1].assigneeId,'');
  assert.deepEqual([...writes[0].body.operations[1].data.socialKeyAccountIds],[]);
});

test('retry uses the same transaction and a restricted receipt never recreates hidden task data', async () => {
  let lost = true;
  const {ctx, tasks, writes, errors} = fixture({commit:(options, receipt) => {
    if (lost) {
      lost = false;
      throw Object.assign(new Error('Lost response'),{network:true});
    }
    const result = receipt(options);
    result.changes[1] = {resource:'tasks',id:'2',data:null,outcome:'task_created'};
    return result;
  }});
  await ctx.saveSubTask();
  assert.equal(errors.length,0);
  assert.equal(writes.length,2);
  assert.ok(writes[0].headers['Idempotency-Key']);
  assert.strictEqual(writes[0],writes[1]);
  assert.equal(tasks.length,1);
  assert.equal(tasks[0].history.length,1);
  assert.deepEqual(ctx.MoshApi.transactions,['T1']);
});

test('rejected transaction leaves the editor and parent untouched', async () => {
  const {ctx, field, tasks, errors} = fixture({commit:() => {throw Object.assign(new Error('Conflict'),{status:409});}});
  await ctx.saveSubTask();
  assert.equal(tasks.length,1);
  assert.equal(tasks[0].history,undefined);
  assert.equal(errors[0].message,'Conflict');
  assert.equal(field('subTaskModal').classList.contains('show'),true);
});

test('a late response cannot repopulate another editor', async () => {
  let resolve;
  const pending = new Promise(done => {resolve = done;});
  const {ctx,field} = fixture({request:() => pending});
  ctx.selectSocialAssignment('direct');
  ctx.cancelSubTask();
  ctx.openSubTaskModal('P');
  resolve({keyAccounts:team});
  await nextTurn();
  assert.equal(field('subTaskKeyAccount').children.length,0);
});

test('other users keep ordinary department assignment and send no social command', async () => {
  const {ctx,field,tasks,requests} = fixture({canCreate:false});
  assert.equal(field('subTaskTypeField').hidden,true);
  assert.equal(field('subTaskSocialAssignment').hidden,true);
  assert.equal(field('subTaskDepartment').socialRemoved,undefined);
  await ctx.saveSubTask();
  assert.equal(requests.length,0);
  assert.equal(tasks[1].department,'التسويق');
  assert.equal('socialKeyAccountIds' in tasks[1],false);
});
