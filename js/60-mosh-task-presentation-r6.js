/* Keep the human task number separate from the title and internal record ID. */
(function(){'use strict';
 const text=v=>String(v==null?'':v).trim(),esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const title=t=>text(t?.title||t?.name)||'مهمة بدون عنوان';
 const client=t=>text(t?.customer||t?.customerName)||'بدون عميل محدد';
 const fallbackLabel=(record,fallback)=>text(record)?esc(record):(window.MoshLanguage?.markup(fallback)??esc(fallback));
 const titleDisplay=t=>fallbackLabel(t?.title||t?.name,'مهمة بدون عنوان');
 const clientDisplay=t=>fallbackLabel(t?.customer||t?.customerName,'بدون عميل محدد');
 const numberText=t=>text(t?.taskNo)||text(t?.number)||(/^TASK\/\d+$/i.test(text(t?.id))?text(t.id):'');
 function titleHtml(t, fallback) {
  const ref=numberText(t);
  const name=fallback===undefined?titleDisplay(t):esc(t?.title||fallback);
  if(!ref)return name;
  return '<span class="mt54-numbered-title"><bdi class="mt54-task-number" dir="ltr" data-mosh-record>'+
   esc(ref)+'</bdi><span class="mt54-title-text" data-mosh-record>'+name+'</span></span>';
 }
 function packageRevisionHtml(t){
  if(!t?.customerPackageId||t.status!=='in_progress'||t.employeeState==='finished'||t.deletedAt||t.archivedAt||
   !Array.isArray(t.history)||!t.history.some(event=>event?.type==='package_task_reopened'))return '';
  const label='تعديل بعد النشر';
  return '<span class="mt54-package-revision">'+(window.MoshLanguage?.markup(label,'Post-publication revision')??label)+'</span>';
 }
 function customerGroupingKey(customers){
  const normalize=name=>text(name).replace(/\s+/gu,' ').toLocaleLowerCase('ar');
  const idsByName=new Map();
  for(const entry of customers){
   const name=normalize(entry.customer),id=text(entry.customerId);
   if(!name||!id)continue;
   if(!idsByName.has(name))idsByName.set(name,new Set());
   idsByName.get(name).add(id);
  }
  return entry=>{
   const name=normalize(entry.customer),known=idsByName.get(name);
   const id=text(entry.customerId)||(known?.size===1?known.values().next().value:'');
   return id?'id:'+id:'name:'+name;
  };
 }
 const all=()=>{try{return Array.isArray(state.salesTasks)?state.salesTasks:[]}catch(_){return []}};
 const relatedTitle=r=>title(all().find(t=>String(t.id)===String(r?.taskId))||{title:r?.taskTitle||'بدون مهمة مرتبطة'});
 function historyText(value){let s=text(value);const refs=[];for(const t of all())for(const v of [t.taskNo,t.number,typeof t.id==='string'&&t.id.length>=12?t.id:null]){const k=text(v);if(k.length>=6)refs.push([k,title(t)]);}refs.sort((a,b)=>b[0].length-a[0].length);for(const [k,label]of refs){s=s.split('#'+k).join(label);s=s.split(k).join(label);}return s;}

 const receiptLabels=Object.freeze({
  return:['↩ معادة من المدير — دورة استلام جديدة','↩ Returned by Manager — New Receipt Cycle'],
  receive:['تم استلام المهمة','Task Acknowledged'],
  start:['بدأ تنفيذ المهمة','Task Started'],
  pause:['تم إيقاف المهمة مؤقتاً','Task Paused'],
  submit:['تم إرسال المهمة لمراجعة المدير','Submitted for Manager Review']
 });
 function conversationMarkup(message){
  const source=String(message?.text||message?.message||message?.body||message?.note||'');
  const language=window.MoshLanguage;
  const id=String(message?.id||'');
  const key=/^MR49\/(return|receive|start|pause|submit)\//.exec(id)?.[1];
  const fixed=key?receiptLabels[key]:null;
  if(language&&fixed&&source.startsWith(fixed[0]+' — الدورة ')){
   const cycle=/^([0-9]+)\.(?=\n|$)/.exec(source.slice((fixed[0]+' — الدورة ').length));
   if(cycle){
    const tail=source.slice((fixed[0]+' — الدورة '+cycle[0]).length);
    const revisionPrefix='\nالمطلوب تعديله: ';
    const detail=key==='return'&&tail.startsWith(revisionPrefix)?'\nChanges requested: '+tail.slice(revisionPrefix.length):tail;
    return language.markup(source,fixed[1]+' — Cycle '+cycle[0]+detail)??esc(source);
   }
  }
  if(language&&message?.system){
   const english=language.translation(source);
   if(english!==source)return language.markup(source,english)??esc(source);
  }
  return source.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 }
 const historyPrefixes=[
  ['تمت إضافة مهمة فرعية: ','Subtask added: '],
  ['تم حذف المهمة الفرعية: ','Subtask removed: '],
 ];
 const knownHistoryLabels=new Set(["تم تعديل موعد المهمة.","تم حفظ تعديلات المهمة الفرعية.","تم حفظ تعديلات المهمة.","نُقلت المهمة المفوترة إلى أرشيف المهام المنتهية المفوترة.","تم تصحيح حالة الخدمة الفرعية ضمن الباقة إلى «منتهية» بدل إرسالها منفردة إلى الفوترة.","تم إنهاء الباقة من قائمة الباقات في قسم المحاسبة وإرسال المهمة الرئيسية إلى مهام بانتظار الفوترة."]);
 const historyCaption=/^تم (حفظ المهمة الفرعية وتحويلها|حفظ المهمة وتحويلها|تحويل المهمة) من (.+?) إلى (.+)$/;
 function historyMarkup(value){
  const source=historyText(value),language=window.MoshLanguage;
  if(!language)return esc(source);
  for(const [prefix,english] of historyPrefixes){
   if(source.startsWith(prefix))return language.markup(source,english+source.slice(prefix.length))??esc(source);
  }
  const move=historyCaption.exec(source);
  if(move){
   const english=move[1]==='حفظ المهمة الفرعية وتحويلها'?'Subtask saved and transferred':move[1]==='حفظ المهمة وتحويلها'?'Task saved and transferred':'Task transferred';
   return language.markup(source,english+' from '+language.translation(move[2])+' to '+language.translation(move[3]))??esc(source);
  }
  const exact=knownHistoryLabels.has(source)?language.translation(source):source;
  return exact===source?esc(source):language.markup(source,exact)??esc(source);
 }

 window.MoshTaskUI={title,client,customerGroupingKey,label:t=>[title(t),text(t?.customer)].filter(Boolean).join(' — '),relatedTitle,
  titleHtml,numberText,packageRevisionHtml,
  nameHtml:t=>'<span class="mt54-task-name">'+titleHtml(t)+'</span>',
  clientHtml:t=>'<span class="mt54-client-name">'+clientDisplay(t)+'</span>',
  identityHtml:t=>'<div class="mt54-identity"><b class="mt54-task-name">'+titleHtml(t)+'</b><span class="mt54-client-name">'+clientDisplay(t)+'</span></div>',
  historyText,historyMarkup,conversationMarkup,arg:v=>esc(JSON.stringify(v)),version:'R6'};
})();
