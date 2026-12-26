const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {rows, render} = require('../js/task-timeline.js');
const receipts = require('../js/53-mosh-task-receipts-model.js');
const event = (kind, time, body) => ({id:'MR49/' + kind + '/cycle/a', by:'منى', time, text:body});

test('merges both sources newest first without including conversations or attachments', () => {
  const task = {
    history:[
      {by:'مدير', text:'تم تحويل المهمة', time:'2026-12-19 10:00:00'},
      {actor:{name:'مدير'}, message:'تم حفظ تعديلات المهمة.', createdAt:'2026-12-20T10:30:00Z'}
    ],
    workChat:[
      {text:'لا تعرض رسائل المحادثة هنا', id:'message-154'},
      {text:'مرفق', kind:'file', id:'MR49/attachment/1'},
      event('receive', '2026-12-20T12:00:00+02:00', 'استلام'),
      event('start','2026-12-20T10:31:00Z', 'بدء التنفيذ')
    ],
    workTiming:{totalMs:42000,activeStartedAt:8000}, employeeState:'working'
  };
  const before = structuredClone(task);
  assert.deepEqual(rows(task).map(r => [r.by,r.group,r.text]), [
    ['منى','execution','بدء التنفيذ'], ['مدير','admin','تم حفظ تعديلات المهمة.'],
    ['منى','execution','استلام'], ['مدير','admin','تم تحويل المهمة']
  ]);
  assert.equal(rows(task)[3].ms, new Date(2026, 11, 19, 10).getTime());
  const html = render(task);
  assert.match(html,/mt3-count">4</);
  assert.doesNotMatch(html,/مرفق|لا تعرض/);
  assert.match(html,/data-mt3-filter="all" aria-pressed="true"/);
  assert.doesNotMatch(render(task, 'admin'), /بدء التنفيذ|استلام/);
  assert.doesNotMatch(render(task, 'execution'), /تم تحويل المهمة|تم حفظ/);
  assert.deepEqual(task,before);
});

test('shows reasons and every return cycle, and only model-recognized legacy system returns', () => {
  const task = {workChat:[{system:true, text:'أُعيدت المهمة للتعديل',time:'2026-11-10T00:00:00Z'},
    {text:'أعيدت المهمة للتعديل'}]};
  for (const kind of ['return','receive','start','pause','submit']) {
    task.workChat.push(receipts.message(kind,task,'منى',kind==='return'?'تعديل الشعار':kind==='pause'?'انتظار الرد':'',()=>kind));
  }
  assert.equal(rows(task).length,6);
  const out = render(task,'execution');
  assert.match(out,/تعديل الشعار/);
  assert.match(out,/انتظار الرد/);
  assert.match(out,/الدورة 3/);
  assert.match(render(task, 'admin'), /لا توجد أحداث ضمن هذا التصنيف/);
});

test('matches identical cross-source events once, retaining repeats, different actors and missing dates', () => {
  const one = event('start', '2026-12-20T10:00:00Z', 'بدأ تنفيذ المهمة');
  const mirror = {text:one.text, by:one.by, at:'2026-12-20T12:00:00+02:00'};
  const task = {workChat:[one],history:[mirror,mirror,{...mirror,by:'مها'}]};
  assert.equal(rows(task).length,3);
  assert.deepEqual(rows(task).map(r=>r.group), ['execution','execution','execution']);
  const missing = {...one,time:''};
  assert.equal(rows({workChat:[missing],history:[missing]}).length,2);
  assert.equal(rows({workChat:[one,{...one,id:'MR49/start/cycle/b'}],history:[mirror]}).length,2);
});

test('legacy execution and administrative labels respect the action, with safe fallbacks', () => {
  const work = ['أوقف العمل على المهمة بسبب الاستراحة.', 'تم إيقاف الوقت تلقائياً بعد 10 دقائق.',
    'استأنف العمل على المهمة بعد الاستراحة.', 'تم إرسال المهمة لمراجعة المدير',
    'سجّل موظف كعمل بعيد عن الكمبيوتر', {action:'returned_for_revision'}];
  const admin = ['تمت إضافة مهمة فرعية: بدء التنفيذ', 'تم توزيع المهمة على مدير قسم التصميم',
    'تم إنهاء المهمة نهائيًا وتحويلها إلى المحاسبة بانتظار الفوترة.', 'تم تعديل موعد المهمة.'];
  for (const [group,history] of [['execution',work], ['admin',admin]]) {
    assert(rows({history}).every(row=>row.group===group));
  }
  assert.match(render(null),/لا توجد أحداث في سجل المهمة/);
  assert.equal(rows({history:[{at:'2026-11-30T12:00:00Z',note:'أول'}, 'ثانٍ', {timestamp:1800000000,text:'ثالث'}]})[0].text,'ثالث');
});

test('browser global, existing title formatter, safe escaping and English labels', () => {
  const ctx={document:{documentElement:{lang:'en-US'}},MoshTaskUI:{historyText:s=>s.replace('1234','<img onerror=x>')}};
  vm.createContext(ctx);
  for (const name of ['task-timeline.js','53-mosh-task-receipts-model.js']) {
    vm.runInContext(fs.readFileSync(require.resolve('../js/'+name),'utf8'),ctx);
  }
  const html=ctx.MoshTaskTimeline.render({
    history:[{by:'<script>',text:'1234',time:'<iframe>'}],
    workChat:[event('pause',null,'<svg onload="alert(1)">')]
  },'"><button');
  assert.match(html,/Task history/);
  assert.match(html,/&lt;img onerror=x&gt;/);
  assert.match(html,/&lt;svg/);
  assert.match(html,/&lt;iframe/);
  assert.doesNotMatch(html,/<(?:svg|img|script|iframe)/);
  assert.match(html,/data-mt3-filter="all" aria-pressed="true"/);
  assert.equal((html.match(/<button type="button"/g)||[]).length,3);
});

test('current publishing, manager opinions and localized workflow events preserve user text safely', () => {
  const ctx = {document:{documentElement:{lang:'en'}},MoshLanguage:{
    translation: s=>s, markup: (source,target) => target.replaceAll('<','&lt;').replaceAll('>','&gt;')
  }};
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const name of ['53-mosh-task-receipts-model.js','60-mosh-task-presentation-r6.js','task-timeline.js']) {
    vm.runInContext(fs.readFileSync(require.resolve('../js/'+name),'utf8'),ctx);
  }
  const task = {workChat:[
    {id:'MR49/return/opinion-first',text:'عدلي المقاس <svg>'},
    event('pause','2026-12-20T10:30:00Z','تم إيقاف المهمة مؤقتاً — الدورة 1.\n<svg>'),
    event('submit','2026-12-20T10:45:00Z','تم إنهاء مهمة النشر — الدورة 1.')
  ],history:[{time:'2026-12-20 15:00:00',text:'تمت إضافة مهمة فرعية: <svg>'}]};
  const out = ctx.MoshTaskTimeline.render(task,'execution');
  assert.match(out,/Returned by manager/);
  assert.match(out,/عدلي المقاس &lt;svg&gt;/);
  assert.match(out,/Task Paused — Cycle 1/);
  assert.match(out,/تم إنهاء مهمة النشر/);
  assert.doesNotMatch(out,/<svg>/);
  assert.match(ctx.MoshTaskTimeline.render(task,'admin'),/Subtask added: &lt;svg&gt;/);
});
