const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
require('../js/marketing-survey-data.js');
require('../js/marketing-survey-model.js');
const M=window.MoshSurveyModel;
test('Each sector and branch has complete suggestions with stable distinct keys',()=>{
  const all=new Map(), branches=new Set();
  assert.equal(M.sectors.length,36);
  for(const s of M.sectors)for(const b of s.branches){
    assert(!branches.has(b.id));branches.add(b.id);
    const qs=M.generate([b.id,b.id]);
    assert.equal(qs.length,28);
    assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);
    for(const q of qs){
      assert(q.question.trim().length>0&&q.question.length<=1000);
      assert(q.group.trim().length>0&&q.group.length<=100);
      if(all.has(q.id))assert.equal(all.get(q.id),q.question);
      all.set(q.id,q.question);
    }
  }
  assert.equal(branches.size,430);assert.equal(all.size,1455);
  assert.equal(M.generate(['1-1','1-2']).length,31);
  assert.equal(M.generate(['1-1','2-1']).length,35);
});
test('Sales industry selection initializes questions without changing the public customer record',()=>{
  const c={name:'شركة إشبيلية',industryBranches:['1-1']};
  const m=M.profile(c);assert.equal(m.discoveryQuestions.length,28);
  assert.deepEqual(m.surveyBranches,['1-1']);
  assert.equal(c.marketingProfile,undefined);
  m.discoveryQuestions[1].answer='نص';
  assert.equal(M.profile(c).discoveryQuestions[1].answer,'');
  c.marketingProfile={surveyBranches:[],discoveryQuestions:[{id:'old',question:'سؤال قديم',answer:'جواب'}]};
  assert.equal(M.profile(c).discoveryQuestions[0].answer,'جواب');
  assert.equal(M.profile(c).surveyBranches.length,0);
});
test('Applying a new activity never discards answers, edited text, notes or required questions',()=>{
  const old=M.generate(['1-1']);
  const chosen=old.filter(q=>!q.id.startsWith('mq-'));
  chosen[0].answer='إجابة محفوظة';chosen[1].internalNote='خاص';chosen[2].required=true;
  Object.assign(chosen[3],{custom:true,question:'سؤال خاص'});
  const next=M.combine(old,M.generate(['2-1']));
  for(const q of chosen.slice(0,4))assert.deepEqual(next.find(r=>r.id===q.id),q);
  assert(!next.some(r=>r.id===chosen[4].id));
  const legacy=[{id:'Q1',question:'سؤال قديم',answer:'رد'}];
  const updated=M.combine(M.normalized(legacy,['سؤال قديم']),M.generate(['3-1']));
  assert.equal(updated.filter(q=>q.id==='Q1'||q.id==='mq-01').length,1);
  assert.equal(updated.find(q=>q.id==='Q1').answer,'رد');
  assert.throws(()=>M.combine([],M.generate([...M.index.keys()])),/١٠٠/);
});
test('Preview has unanswered fields only, templates have no replies and prompts exclude staff data',()=>{
  const c={name:'شركة إشبيلية',phone:'contact-only',salesOpinion:'sales-only',marketingProfile:{
    surveyName:'إشبيلية',guide:{tone:'بسيط',logoRef:'secret'},discoveryQuestions:[
      {id:'A',question:'ما رأي {اسم العميل}؟',group:'تعريف',answer:'سهل',internalNote:'staff-only'},
      {id:'B',question:'من هم عملاء {اسم العميل}؟',group:'تعريف',required:true,answer:'',internalNote:'staff-only'}]}};
  const view=M.preview(c);assert.deepEqual(view.questions,[{id:'B',question:'من هم عملاء إشبيلية؟',group:'تعريف',required:true}]);
  const prompt=M.prompt(c);
  assert.match(prompt,/سهل/);assert.match(prompt,/بسيط/);assert.doesNotMatch(prompt,/secret|contact-only|staff-only|sales-only/);
  const fields=M.templateFields([...c.marketingProfile.discoveryQuestions,{id:'C',question:'كيف تقدّم شركة إشبيلية خدماتها؟',group:'إشبيلية'}],c);
  assert.doesNotMatch(JSON.stringify(fields),/إشبيلية|سهل|staff-only|internalNote|answer/);
  assert.match(fields[2].question,/\{اسم العميل\}/);
});
