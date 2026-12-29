// Real chat UIs with an isolated, in-memory HTTP fixture.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {setup, origin} = require('./manager_distribution.cjs');

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2Xr8AAAAASUVORK5CYII=';
const ok = (route, data) => route.fulfill({json:{success:true, data}});

async function dropImage(target, name) {
  const result = await target.evaluate((node, {png, name}) => {
    const bytes = Uint8Array.from(atob(png), char => char.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], name, {type:'image/png'}));
    const dispatch = type => {
      const event = new DragEvent(type, {dataTransfer:transfer, bubbles:true, cancelable:true});
      node.dispatchEvent(event);
      return event.defaultPrevented;
    };
    dispatch('dragenter');
    return [dispatch('dragover'), dispatch('drop')];
  }, {png, name});
  assert.deepEqual(result, [true, true], 'both dragover and drop must suppress browser navigation');
}

async function fixture(page) {
  const {tasks} = await setup(page, ({user, state}) => {
    Object.assign(user, {employeeId:'D', name:'Tester', roleId:'role_employee', taskScope:'mine'});
    const task = {...state.salesTasks[2], id:'drop', assigneeId:'D', assignee:user.name,
      assignmentMode:'direct', employeeState:'received'};
    delete task.pendingManagerDistribution;
    state.salesTasks.splice(0, state.salesTasks.length, task);
  });
  const uploads = [], sends = [], task = tasks[0];
  const message = {id:'hello', sender_id:'peer', sender_name:'Photo team', body:'Hello', peer:'peer',
    kind:'chat', attachments:[], created_at:'2026-03-01T10:00:00Z'};
  await page.route('**/api/files-upload/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.endsWith('/start')) {
      const entry = req.postDataJSON();
      uploads.push(entry);
      return ok(route, {id:uploads.length.toString(16).padStart(64,'0'),chunkSize:262144,parts:1,received:[]});
    }
    const entry = uploads[parseInt(path.split('/')[3], 16) - 1];
    if (path.endsWith('/parts/0')) {
      entry.bytes = req.postDataJSON().base64;
      return ok(route, {index:0,received:1});
    }
    assert.ok(path.endsWith('/complete'));
    return ok(route, {key:entry.key, name:entry.name});
  });
  const permissions = {canPost:true,canAttach:true};
  await page.route('**/api/r34/chat?*', route => ok(route, {task,...permissions,messagePermissions:[]}));
  await page.route('**/api/r34/chat/receipts*', route => ok(route, {receipts:[]}));
  await page.route('**/api/r34/chat/deliveries*', route => ok(route, {saved:true}));
  await page.route('**/api/r34/chat/send', route => {
    sends.push(route.request().postDataJSON());
    return ok(route, task);
  });
  await page.route('**/api/communication/directory', route => ok(route, {people:[{id:'peer',name:'Photo team'}]}));
  await page.route('**/api/communication/messages*', route => {
    if (route.request().method() === 'GET') return ok(route, {items:[message],lastPage:1,thread:{}});
    sends.push(route.request().postDataJSON());
    return ok(route, {...message,id:'sent',sender_id:'fixture-manager'});
  });
  await page.goto(origin);
  await page.waitForFunction(() => window.MoshTaskWorkspace08 && !document.getElementById('moshEntry36'));
  return {uploads,sends,permissions};
}

async function exercise(browser, kind) {
  const page = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  try {
    const {uploads,sends,permissions} = await fixture(page);
    let feed, staged, send;
    if (kind === 'task') {
      await page.evaluate(() => MoshEmployeeTaskOverlay47.open('drop'));
      const chat = page.locator('#emp47TaskStage .r34-chat');
      await chat.locator('[data-chat34=choose]').waitFor();
      await dropImage(page.locator('#emp47TaskStage .mt3-side'), 'outside.png');
      permissions.canPost = permissions.canAttach = false;
      await chat.locator('[data-chat34=refresh]').click();
      await chat.locator('[data-chat34=choose]').waitFor({state:'detached'});
      await dropImage(chat.locator('.task-running-thread'), 'read-only.png');
      permissions.canPost = permissions.canAttach = true;
      await chat.locator('[data-chat34=refresh]').click();
      await chat.locator('[data-chat34=choose]').waitFor();
      await chat.locator('.mt3-expand').click();
      feed = chat.locator('.task-running-thread');
      staged = chat.locator('[data-staged34] [data-chat34=remove]');
      send = chat.locator('[data-chat34=send]');
    } else {
      await page.evaluate(() => MoshCommunication09.open('chat'));
      await page.locator('[data-sc=thread]').first().click();
      await dropImage(page.locator('.sc-side'), 'outside.png');
      feed = page.locator('.sc-feed');
      staged = page.locator('.scc-stage [data-ca=remove]');
      send = page.locator('[data-scc=send]');
    }
    const pageUrl = page.url();
    assert.equal(await staged.count(), 0, 'drops outside an active writable conversation do not stage files');
    assert.equal(await feed.evaluate(node => {
      const transfer = new DataTransfer();
      transfer.setData('text/plain','draft text');
      return node.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));
    }), true, 'plain-text dragging remains available to the browser');
    const urlDrops = await feed.evaluate(node => {
      return [
        ['text/uri-list','https://fixture.invalid/photo.png'],
        ['text/html','<img src="https://fixture.invalid/photo.png">']
      ].map(([type, value]) => {
        const transfer = new DataTransfer();
        transfer.setData(type, value);
        return ['dragover','drop'].map(name => !node.dispatchEvent(
          new DragEvent(name,{dataTransfer:transfer,bubbles:true,cancelable:true})
        ));
      });
    });
    assert.deepEqual(urlDrops, [[true,true],[true,true]], 'image links cannot navigate the page');
    assert.equal(await staged.count(), 0, 'a web address must not be sent as a file');
    await dropImage(feed, 'design.png');
    await staged.first().waitFor();
    assert.equal(await staged.count(), 1);
    assert.equal(page.url(), pageUrl);
    assert.equal(page.context().pages().length, 1);
    assert.deepEqual([uploads.length, sends.length], [0, 0], 'dropping only stages the image');
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith(kind === 'task' ? '/r34/chat/send' : '/communication/messages')
        && response.request().method() === 'POST'),
      send.click()
    ]);
    assert.equal(uploads.length, 1);
    assert.equal(uploads[0].name, 'design.png');
    assert.equal(uploads[0].bytes, png);
    assert.equal(sends.length, 1);
    assert.deepEqual(kind === 'task' ? sends[0].files : sends[0].attachmentKeys, [uploads[0].key]);
    if (kind === 'task') assert.equal(sends[0].taskId, 'drop');
    else assert.deepEqual(sends[0].recipientIds, ['peer']);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

module.exports = {fixture};

if (require.main === module) (async () => {
  const browser = await chromium.launch({channel:process.env.MOSH_TEST_BROWSER || 'chrome', headless:true,
    args:['--disable-background-networking','--disable-sync']});
  try {
    await exercise(browser, 'task');
    await exercise(browser, 'staff');
    console.log('Task and staff chat file drops staged and sent exactly once.');
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
