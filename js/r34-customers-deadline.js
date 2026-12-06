(function(){'use strict';
const U=window.Mosh34,{E,$,$$,B}=U;
const stateNow=()=>{try{return state;}catch(_){return{};}},customer=id=>(stateNow().customers||[]).find(c=>String(c.id)===String(id));
function canArchive(){return !!(window.MoshApi?.user?.isRoot||window.MoshAuth37?.can?.('editCustomers'));}
function actions(c){return canArchive()?`<button type="button" class="mk33-btn" data-archive34="${E(c.id)}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((c.active===false)?(window.MoshLanguage.uiCaption('إعادة تفعيل العميل',"Reactivate Customer")):(window.MoshLanguage.uiCaption('أرشفة العميل',"Archive customer")))):(c.active===false?'إعادة تفعيل العميل':'أرشفة العميل'))}</button>`:'';}
async function archive(id){const c=customer(id);if(!c||!canArchive())return;const arch=c.active!==false;
 U.form('r34ArchiveCustomer',(window.MoshLanguage?((arch)?(window.MoshLanguage.uiCaption('أرشفة العميل',"Archive customer")):(window.MoshLanguage.uiCaption('إعادة تفعيل العميل',"Reactivate Customer"))):(arch?'أرشفة العميل':'إعادة تفعيل العميل')),U.note((window.MoshLanguage?window.MoshLanguage.uiTemplate([""," — يبقى نفس الملف والمعرّف وكل المحادثات والمرفقات والمهام والفواتير. لا تُغلق المهام تلقائياً."],"[MOSH0] — The customer keeps the same record, ID, conversations, attachments, tasks, and invoices. Open tasks stay open.",[(c.name)]):(c.name+' — يبقى نفس الملف والمعرّف وكل المحادثات والمرفقات والمهام والفواتير. لا تُغلق المهام تلقائياً.')))+U.area((window.MoshLanguage?window.MoshLanguage.uiCaption('سبب الإجراء',"Reason for Action"):('سبب الإجراء')),'reason','','required minlength="3" maxlength="2000"'),async(fd,f,h,s)=>{
  if(!h.pending){await window.MoshApi.flush?.();U.guard(s);const current=await U.request('/customers/'+encodeURIComponent(id),{},s);
  if((current.active!==false)!==arch)throw new Error('تغيرت حالة العميل؛ حدّث القائمة قبل التنفيذ.');h.archiveBody={_version:current._version,archive:arch,reason:fd.get('reason')};}
  const doc=await U.commit(h,'/r29/customers/'+encodeURIComponent(id)+'/archive',h.archiveBody,'POST',s);U.accept('customers',doc,s);return doc;
 },()=>{window.MoshMarketingV33?.openDashboard();},(window.MoshLanguage?((arch)?(window.MoshLanguage.uiCaption('أرشفة دون حذف',"Archive")):(window.MoshLanguage.uiCaption('إعادة تفعيل نفس الملف',"Restore Customer Profile"))):(arch?'أرشفة دون حذف':'إعادة تفعيل نفس الملف')));
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-archive34]');if(!b)return;e.preventDefault();e.stopPropagation();void archive(b.dataset.archive34);},true);
window.MoshCustomer34={actions,archive};
const rules=new Map(),controls=new WeakMap();
const DAY_MS=24*60*60*1000;
function supported(input){return input&&input.type==='date'&&(['standaloneTaskDueDate','subTaskDueDate','taskDueDate'].includes(input.id)||input.id.startsWith('managerDueDate_')||input.id.startsWith('taskEditDueDate_'));}
function deadlineText(element,arabic,english){
 if(window.MoshLanguage)window.MoshLanguage.setText(element,arabic,english);
 else element.textContent=arabic;
}
function deadlineHelp(element){
 deadlineText(element,'اختر تاريخاً من التقويم أو حدّد مدة ليُحسب موعد التسليم.',
  'Pick a date from the calendar or choose a duration to calculate the due date.');
}
function calendarDay(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
 const at=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===value?at:NaN;
}
function workdaysBetween(baseDate,dueDate){
 const start=calendarDay(baseDate),end=calendarDay(dueDate);
 if(!Number.isFinite(start)||!Number.isFinite(end))return null;
 const days=Math.max(0,(end-start)/DAY_MS);
 // Count the days after the base date through the due date, skipping Friday.
 const firstFriday=(5-new Date(start).getUTCDay()+7)%7||7;
 const fridays=days<firstFriday?0:1+Math.floor((days-firstFriday)/7);
 return days-fridays;
}
function workdaysLabels(days){
 return ['عدد أيام العمل '+days,'Working days '+days];
}
function manualDeadline(input,c){
 rules.delete(input.id);
 const now=window.MoshApi?.serverNow?.()??Date.now();
 const today=window.MoshWorkdayModel50?.dateKey(now,window.MOSH_COMPANY_TIME_ZONE||'Asia/Damascus');
 const days=workdaysBetween(today,input.value);
 if(days===null){deadlineHelp(c.label);return;}
 const [arabic,english]=workdaysLabels(days);
 deadlineText(c.label,arabic+' · الجمعة لا تُحتسب.',english+' · Fridays are excluded.');
}
function setDeadlineReadOnly(input,value){
 input.readOnly=value;
 const wrapper=input.closest('.m14-date');
 const text=wrapper?.querySelector('.m14-date-text');
 if(text)text.readOnly=value;
 wrapper?.querySelector('.m14-date-picker')?.setAttribute('aria-disabled',String(value));
}
function reset(id){
 rules.delete(id);
 const input=document.getElementById(id),c=input&&controls.get(input);
 if(!c)return;
 c.ticket++;
 c.select.value='manual';
 c.custom.hidden=true;
 deadlineHelp(c.label);
 setDeadlineReadOnly(input,false);
}
function ready(id){const r=rules.get(id);if(!r)return true;if(r.pending||r.error){alert((window.MoshLanguage?window.MoshLanguage.uiPlain(((r.error)||(((window.MoshLanguage?.english('جارٍ حساب الموعد من الخادم؛ أعد الحفظ بعد ظهور تاريخ التسليم.'))??(window.MoshLanguage.uiCaption('جارٍ حساب الموعد من الخادم؛ أعد الحفظ بعد ظهور تاريخ التسليم.',"The date is being calculated from the server; the preservation has been restored after the date of delivery.")))))):(r.error||(window.MoshLanguage?.english('جارٍ حساب الموعد من الخادم؛ أعد الحفظ بعد ظهور تاريخ التسليم.') ?? 'جارٍ حساب الموعد من الخادم؛ أعد الحفظ بعد ظهور تاريخ التسليم.'))));return false;}return true;}
function ruleFor(id,prior=null){const r=rules.get(id);if(r)return !r.pending&&!r.error?r.rule:null;const input=document.getElementById(id);return prior&&input&&input.value===(prior.dueDate||'')?(prior.dueRule||null):null;}
async function choose(input,c){
 const mode=c.select.value,ticket=++c.ticket;
 if(mode==='manual'){reset(input.id);manualDeadline(input,c);return;}
 c.custom.hidden=mode!=='custom';
 setDeadlineReadOnly(input,true);
 const days=mode==='custom'?Number(c.custom.value):Number(mode);
 const monthly=mode==='month';
 if(!monthly&&(!Number.isInteger(days)||days<1||days>3660)){
  const error='عدد أيام العمل يجب أن يكون من 1 إلى 3660.';
  rules.set(input.id,{error});
  deadlineText(c.label,error);
  return;
 }
 const s=U.snapshot();
 rules.set(input.id,{pending:true});
 deadlineText(c.label,'جارٍ حساب الموعد وفق تاريخ الخادم…');
 try{
  const x=await U.request('/r34/deadline?mode='+(monthly?'calendar_month':'workdays')+(monthly?'':'&days='+days),{},s);
  if(c.ticket!==ticket||!input.isConnected)return;
  const rule={mode:x.mode,days:x.days,baseDate:x.baseDate};
  rules.set(input.id,{rule,pending:false});
  input.value=x.dueDate;
  const arabic=monthly?'إذا وافق الموعد الجمعة ينتقل إلى السبت.':'الحساب يستثني يوم الجمعة.';
  const english=monthly?'A Friday due date moves to Saturday.':'The calculation skips Fridays.';
  const count=monthly?workdaysBetween(x.baseDate,x.dueDate):x.days;
  const [workdaysAr,workdaysEn]=Number.isInteger(count)?workdaysLabels(count).map(label=>label+' · '):['',''];
  deadlineText(c.label,'تاريخ التسليم: '+x.dueDate+' · '+workdaysAr+arabic,'Due date: '+x.dueDate+' · '+workdaysEn+english);
  input.dispatchEvent(new Event('input',{bubbles:true}));
 }catch(e){if(c.ticket===ticket){rules.set(input.id,{error:e.message});deadlineText(c.label,e.message);}}
}
function mountDates(){for(const input of $$('input[type=date]')){if(!supported(input)||controls.has(input))continue;rules.delete(input.id);
 const wrap=document.createElement('div');
 wrap.className='r34-deadline';
 wrap.innerHTML=`<select aria-label="طريقة موعد التسليم" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;طريقة موعد التسليم&quot;,&quot;Delivery date method&quot;]}">
  <option value="manual" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Specific date&quot;]}">تاريخ محدد</option>
  <option value="1" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After one business day&quot;]}">بعد يوم عمل</option>
  <option value="2" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After two business days&quot;]}">بعد يومي عمل</option>
  <option value="5" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After 5 business days&quot;]}">بعد ٥ أيام عمل</option>
  <option value="10" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After 10 business days&quot;]}">بعد ١٠ أيام عمل</option>
  <option value="15" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After 15 business days&quot;]}">بعد ١٥ يوم عمل</option>
  <option value="month" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;After one calendar month&quot;]}">بعد شهر تقويمي</option>
  <option value="custom" data-mosh-language-attributes="{&quot;label&quot;:[null,&quot;Custom number of business days&quot;]}">عدد أيام عمل مخصص</option>
 </select><input type="number" min="1" max="3660" value="3" aria-label="عدد أيام العمل" hidden style="max-width:130px" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;عدد أيام العمل&quot;,&quot;Number of working days&quot;]}"><small role="status"></small>`;
 const anchor=input.id==='standaloneTaskDueDate'?(input.closest('.m14-date')||input):input;
 anchor.insertAdjacentElement('afterend',wrap);const c={select:$('select',wrap),custom:$('input',wrap),label:$('small',wrap),ticket:0};controls.set(input,c);
 manualDeadline(input,c);
 if(input.id==='standaloneTaskDueDate'){
  c.select.id='standaloneTaskDeadlineMode';
  c.select.dataset.moshSelectSearch='off';
  const heading=document.createElement('label');heading.className='r40-deadline-mode-label';heading.htmlFor=c.select.id;window.MoshLanguage ? window.MoshLanguage.setText(heading,'طريقة التحديد') : (heading.textContent='طريقة التحديد');wrap.prepend(heading);
  c.custom.id='standaloneTaskDeadlineDays';const daysLabel=document.createElement('label');daysLabel.className='r40-deadline-days-label';daysLabel.htmlFor=c.custom.id;window.MoshLanguage ? window.MoshLanguage.setText(daysLabel,'عدد أيام العمل') : (daysLabel.textContent='عدد أيام العمل');c.custom.before(daysLabel);
 }
 c.select.addEventListener('change',()=>choose(input,c));c.custom.addEventListener('change',()=>choose(input,c));
 const updateManual=()=>{if(c.select.value==='manual')manualDeadline(input,c);};
 input.addEventListener('input',updateManual);
 input.addEventListener('change',updateManual);
}}
for(const [fn,id]of[['openStandaloneTaskModal','standaloneTaskDueDate'],['openSubTaskModal','subTaskDueDate']]){const prev=window[fn];if(typeof prev==='function')window[fn]=function(...args){reset(id);const r=prev.apply(this,args);mountDates();return r;};}
let queued=false;new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;mountDates();});}}).observe(document.body,{childList:true,subtree:true});
for(const event of ['mosh:logout-complete','mosh:session-expired'])document.addEventListener(event,()=>{for(const id of rules.keys())reset(id);rules.clear();});
window.MoshDeadline34={ruleFor,ready,reset,mount:mountDates};mountDates();
})();
