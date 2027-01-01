const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = name => fs.readFileSync(path.join(__dirname, '../js', name), 'utf8');
function excerpt(name, start, end) {
  const file = source(name);
  const first = file.indexOf(start), last = file.indexOf(end, first);
  assert.ok(first >= 0 && last > first, start);
  return file.slice(first, last);
}
function button(dataset = {}) {
  const attrs = new Set();
  return {dataset, attrs, nodeType: 1, setAttribute: name => attrs.add(name), removeAttribute: name => attrs.delete(name)};
}
function setup(data) {
  const handlers = {};
  const context = vm.createContext({...data, window: {addEventListener() {}}, document: {
    ...data.document, addEventListener(type, listener) { handlers[type] = listener; }
  }});
  vm.runInContext(source('action-guard.js'), context);
  return {context, handlers};
}

test('a task support request is created only once across attachment storage and final save', async () => {
  const control = button();
  const task = {id: 'task-1'};
  const draft = {taskId: task.id, type: 'logistics', files: [{name: 'camera.png'}]};
  let releaseAttachment, releaseSave, saving, closed = 0;
  const saveStarted = new Promise(resolve => { saving = resolve; });
  const {context} = setup({
    state: {salesTasks: [task], supportRequests: []},
    supportRequestDraft: draft,
    document: {
      querySelector: () => control,
      getElementById: name => name === 'supportReqDetails' ? {value: 'Move camera'} : null
    },
    storeAttachmentRecord: () => new Promise(resolve => { releaseAttachment = resolve; }),
    save: () => new Promise(resolve => { releaseSave = resolve; saving(); }),
    pushAppUndo() {}, activityTimestamp: () => 'now', currentUserDisplayName: () => 'staff',
    getNextSupportRequestNumber: () => 'LOG-1', supportRequestDestination: () => 'logistics',
    supportRequestSummary: () => 'camera', supportRequestTypeLabel: () => 'logistics',
    refreshSupportRequestBadges() {}, openTaskDetails() {}, closeSupportRequestModal() { closed++; }
  });
  vm.runInContext(excerpt('02-mosh-core-runtime-14.js', 'function createSupportRequest()', 'function supportRequestAssigneeOptions('), context);
  const first = context.createSupportRequest();
  assert.equal(context.createSupportRequest(), first);
  assert.equal(context.state.supportRequests.length, 1);
  releaseAttachment();
  await saveStarted;
  assert.equal(context.createSupportRequest(), first);
  assert.equal(closed, 0);
  releaseSave();
  await first;
  assert.equal(closed, 1);
  assert.equal(context.state.supportRequests[0].attachments.length, 1);
  assert.equal(task.history.length, 1);
  assert.equal(task.workChat.length, 1);
  assert.equal(control.attrs.size, 0);
});

test('HR candidate save stays single-flight during the transaction and unlocks for the next save', async () => {
  let saves = 0, release;
  const {context, handlers} = setup({
    saveCandidate() { saves++; return new Promise(resolve => { release = resolve; }); }
  });
  vm.runInContext(excerpt('19-mosh-v15-runtime.js', "document.addEventListener('click', dispatchM15Action)", "document.addEventListener('keydown',e=>"), context);
  const control = button({m15: 'candidate-save'});
  const click = () => handlers.click({target: {closest: () => control}, preventDefault() {}});
  const first = click();
  click();
  assert.equal(saves, 1);
  release();
  await first;
  const second = click();
  assert.equal(saves, 2);
  release();
  await second;
  assert.equal(control.attrs.size, 0);
});

test('a quotation email and WhatsApp link never send an internal draft or obsolete approval', async () => {
  const quote={id:'Q', _version:4, number:'S00004'},dialog={classList:{add(){}}};
  const fields={emailModal:dialog,emailTo:{},emailSubject:{},emailBody:{}};
  let updates=0,closed=0,popups=0,confirmed=false;
  const {context}=setup({
    getSavedQ:()=>quote, quoteForOutput:()=>quote, validateQuoteDiscounts:()=>true,
    money:String,quoteTotals:()=>({total:120}),
    document:{querySelector:()=>button(), getElementById:name=>fields[name]},
    MoshApi:{user:{id:'sales'},flush:async()=>{},request:assert.fail,showError:assert.fail}
  });
  context.window.open=()=>{popups++;return {close(){closed++},location:{replace:assert.fail}}};
  context.window.MoshQuoteReview={canRelease:()=>confirmed, authorizeOutput:async()=>{updates++;return false;}};
  vm.runInContext(excerpt('02-mosh-core-runtime-14.js','function openEmail()', 'function setDocumentStage(')+
    excerpt('02-mosh-core-runtime-14.js','async function sendPreviewWhatsApp()', 'function closeModal(id)'),context);
  context.openEmail();
  await context.markSent();
  assert.equal(await context.sendPreviewWhatsApp(),false);
  assert.deepEqual([popups,updates],[0,0]);
  confirmed=true;
  context.openEmail();
  await context.markSent();
  assert.equal(await context.sendPreviewWhatsApp(),false);
  assert.deepEqual([popups,closed,updates],[1,1,2]);
  quote._version++;
  await context.markSent();
  assert.equal(updates,2);
});

test('a quotation email waits for pending saves and sends the captured message exactly once', async () => {
  const control = button(), quote = {id: 'Q/2', _version:4};
  const dialog={quoteId:quote.id,quoteVersion:quote._version};
  const fields = {emailTo: 'a@example.test', emailSubject: 'Quote', emailBody: 'Original'};
  const requests = [];
  let releaseFlush, releaseEmail, closed = 0;
  const {context} = setup({
    getSavedQ: () => quote, crypto: {randomUUID: () => 'one-send'},
    quoteForOutput:()=>quote,
    document: {querySelector: () => control, getElementById: name => name==='emailModal'?dialog:({value: fields[name]})},
    MoshApi: {
      user: {id: 'sales'}, flush: () => new Promise(resolve => { releaseFlush = resolve; }),
      request(url, options) { requests.push({url, options}); return new Promise(resolve => { releaseEmail = resolve; }); },
      async refresh() {}, showError: assert.fail
    },
    closeModal() { closed++; }, openQuote() {}, workingQuote: quote
  });
  context.window.MoshQuoteReview={canRelease:q=>q===quote,authorizeOutput:async q=>q===quote};
  vm.runInContext(excerpt('02-mosh-core-runtime-14.js', 'function markSent()', 'function setDocumentStage('), context);
  const first = context.markSent();
  assert.equal(context.markSent(), first);
  assert.equal(requests.length, 0);
  fields.emailBody = 'Later edit';
  releaseFlush();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.markSent(), first);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, '/quotations/Q%2F2/email');
  assert.equal(requests[0].options.body.body, 'Original');
  assert.equal(requests[0].options.body._version, 4);
  releaseEmail({quotation: {status: 'sent'}});
  await first;
  assert.equal(quote.status, 'sent');
  assert.equal(closed, 1);
  assert.equal(control.attrs.size, 0);
});
