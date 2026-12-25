const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname,'../js/staff-chat.js'),'utf8');
function setup() {
  const context=vm.createContext({
    window:{MoshUI19:{esc:value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}},
    document:{documentElement:{lang:'ar'}},URLSearchParams
  });
  vm.runInContext(source.replace('Object.freeze({mount})',
    'Object.freeze({receipt, visibleIn, excerpt, richText, target, scope, audioFile, mergeList, label})'),context);
  return context.window.MoshStaffChat;
}

test('Refreshing a paged list preserves earlier pages but uses fresh previews and read counts',()=>{
  const chat=setup();
  const a={id:'1',thread_key:'A',unreadCount:3},b={id:'2',thread_key:'B'};
  const fresh={id:'3',thread_key:'A',unreadCount:0};
  const paged=chat.mergeList([a],[a,b],'all',true);
  assert.deepEqual([...chat.mergeList(paged,[fresh],'all',false)],[fresh,b]);
  assert.deepEqual([...chat.mergeList(paged,[fresh],'starred',false)],[fresh,a,b]);
});

test('Attachment names stay plain text in chat information',()=>{
  assert.match(setup().label('file','<draft>.pdf'),/&lt;draft&gt;\.pdf/);
});

test('Staff chat distinguishes accepted from read by all and never infers delivery',()=>{
  const chat=setup();
  const m={recipients:[{id:'B'},{id:'C'}],readBy:{}};
  assert.match(chat.receipt(m),/تم الإرسال/);
  assert.doesNotMatch(chat.receipt(m),/sc-seen/);
  m.readBy.B='2026-12-20';
  assert.match(chat.receipt(m),/1 \/ 2/);
  assert.doesNotMatch(chat.receipt(m),/sc-seen/);
  m.readBy.C='2026-12-20';
  assert.match(chat.receipt(m),/sc-seen/);
  assert.doesNotMatch(chat.receipt({...m,receipt:'partial'}),/sc-seen/);
});

test('Staff receipts exclude rows outside the visible thread or barely passing its edge',()=>{
  const chat=setup(),box=(top,height)=>({getBoundingClientRect:()=>({top,height,bottom:top+height})});
  const thread=box(120,420);
  for(const el of [box(0,40),box(81,40),box(539,80),box(600,90),box(130,0)])assert.equal(chat.visibleIn(el,thread),false);
  assert.equal(chat.visibleIn(box(200,40),thread),true);
  assert.equal(chat.visibleIn(box(10,980),thread),true);
  assert.equal(chat.visibleIn(box(30,40),box(30,0)),false);
});

test('Direct conversation and group requests keep different recipients and scopes',()=>{
  const chat=setup();
  const group={groupId:'team1',peer:'stale'};
  assert.equal(JSON.stringify(chat.target(group)),'{"groupId":"team1"}');
  assert.equal(JSON.stringify(chat.scope(group)),'{"groupId":"team1"}');
  assert.equal(JSON.stringify(chat.target({peer:'B'})),'{"recipientIds":["B"]}');
  assert.equal(JSON.stringify(chat.scope({peer:'B'})),'{"peer":"B"}');
});

test('Staff messages preserve plain text and restrict link markup to web URLs',()=>{
  const chat=setup();
  const s=chat.richText('مرحبا <br> & "موش" https://example.test/work');
  assert.match(s,/&lt;br&gt; &amp; &quot;موش&quot;/);
  assert.match(s,/rel="noopener noreferrer"/);
  assert.equal(chat.richText('مراجعة *التصميم*'),'مراجعة <strong>التصميم</strong>');
  assert.equal(chat.richText('meeting:project'),'meeting:project');
});

test('Voice capture encoded with a video container is still presented as a voice clip',()=>{
  const chat=setup();
  assert.equal(chat.excerpt({attachments:[{mime:'video/webm',name:'voice-145.webm'}]}),'رسالة صوتية');
  assert.equal(chat.audioFile({mime:'video/webm',name:'review.webm'}),false);
  assert.equal(chat.excerpt({attachments:[{mime:'application/pdf',name:'brief.pdf'}]}),'brief.pdf');
});
