/* MOSH R29 — integrated, server-backed employee/client workflows. No business localStorage. */
(function(){'use strict';
if(window.MoshR29)return;
const api=()=>window.MoshApi,ui=()=>window.MoshUI19,E=x=>ui().esc(x),enc=encodeURIComponent,$=(q,p=document)=>p.querySelector(q),$$=(q,p=document)=>Array.from(p.querySelectorAll(q));
const owner=()=>String(api()?.user?.id||''),guard=who=>{if(!who||who!==owner())throw new Error('تغير الحساب؛ افتح النافذة من حسابك الحالي.');};
const uid=()=> 'r29-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
const pretty=v=>['اللوجستيات','قسم اللوجستيات'].includes(v)?'الخدمات الإدارية':v;
const stateNow=()=>{try{return typeof state!=='undefined'?state:{};}catch(_){return{};}};
const whoAmI=()=>api()?.user||{},isHr=()=>!!(whoAmI().isRoot||whoAmI().roleId==='app_programmer'||(['الموارد البشرية','قسم الموارد البشرية','hr'].includes(whoAmI().department)&&(whoAmI().effectivePermissions?.modules?.hr?.details!==false)));
const localCaption=(text,english)=>window.MoshLanguage?.markup(text,english)??E(text);
const systemText=text=>window.MoshLanguage?.translation(text)??text;
const prefixedCaption=(source,english,value)=>localCaption(source+value,english+value);
const attributeCaption=(attr,source,english)=>window.MoshLanguage?.translatedAttributes(attr,source,source,english)??'';
const B=(text,action='',id='',primary=false,systemCaption=true)=>`<button type="button" class="r29-btn${primary?' primary':''}"${action?` data-r29="${E(action)}" data-id="${E(id)}"`:''}>${systemCaption?localCaption(text):E(text)}</button>`;
const opts=(rows,value,systemCaption=false)=>rows.map(([v,t,english])=>`<option value="${E(v)}"${String(v)===String(value)?' selected':''}${systemCaption||english?(window.MoshLanguage?.translatedAttributes('label',t,null,english)??''):''}>${E(t)}</option>`).join('');
const field=(label,name,value='',type='text',extra='',valueCaption=false)=>`<label>${localCaption(label)}<input name="${E(name)}" type="${type}" value="${E(value??'')}"${valueCaption?attributeCaption('value',value):''} ${extra}></label>`;
const area=(label,name,value='',extra='')=>`<label class="r29-full">${localCaption(label)}<textarea name="${E(name)}" rows="3" ${extra}>${E(value)}</textarea></label>`;
const select=(label,name,rows,value='',extra='')=>`<label>${localCaption(label)}<select name="${E(name)}" ${extra}>${opts(rows,value,true)}</select></label>`;
const note=text=>`<div class="r29-note">${localCaption(text)}</div>`,empty=text=>`<div class="r29-empty">${localCaption(text)}</div>`;
const statuses={in_progress:'قيد التنفيذ',new:'جديدة',working:'قيد العمل',review:'بانتظار المراجعة',completed:'منجزة',done:'منجزة',on_hold:'متوقفة',draft:'مسودة غير مفعّلة',active:'نشط',inactive:'غير نشط',resigned:'مستقيل',approved:'معتمد',pending_hr:'بانتظار الموارد البشرية',cancelled:'ملغى',rejected:'مرفوض',scheduled:'بانتظار تاريخ السريان',applied:'نافذ',needs_hr:'بحاجة استكمال من HR',issued:'صادرة',revoked:'ملغاة'};
const label=v=>statuses[v]||v||'—',stamp=v=>{if(!v)return'—';const d=new Date(v);return isNaN(d)?String(v):d.toLocaleString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{dateStyle:'short',timeStyle:'short',hour12:false});};
const money=(n,c)=>{try{return new Intl.NumberFormat((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'),{style:'currency',currency:c}).format(Number(n)/(c==='JOD'?1000:100));}catch(_){return String(Number(n)/100)+' '+c;}};
function departments(){
 const s=stateNow(), values=[...(HR?.index?.departments||[]),...staffProfileDepartments()];
 try { if(typeof getCompanyDepartments==='function')values.push(...(getCompanyDepartments()||[])); } catch(_) {}
 values.push(...(s.staffProfiles||[]).map(profile=>profile.department),...Object.keys(s.departmentManagers||{}));
 const keys=values.filter(value=>typeof value==='string'&&value).map(staffProfileDepartmentKey);
 return [...new Set(keys)].map(department=>[department,department]);
}
const table=(heads,rows)=>`<div class="r29-table-wrap"><table><thead><tr>${heads.map(x=>`<th>${localCaption(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${heads.length}">${empty('لا توجد سجلات ضمن هذا العرض.')}</td></tr>`}</tbody></table></div>`;
const dialogTitlePrefixes={r29Criteria:['معايير المسمى · ','Job Title Criteria · '],r29Evaluation:['تقييم الموظف · ','Employee Evaluation · '],r29SettlementReview:['مراجعة التسوية · ','Review Settlement · '],r29File:['معاينة · ','Preview · '],r29TaskRead:['اطلاع على المهمة · ','View Task · '],r29CustomerHistory:['سجل أرشفة · ','Archive History · ']};
function dialog(id,title,html,dirty=false){const prefix=dialogTitlePrefixes[id];const english=prefix&&title.startsWith(prefix[0])?prefix[1]+title.slice(prefix[0].length):undefined;const caption=window.MoshLanguage?.uiCaption(title,english)??title;const d=ui().dialog(id,caption,`<div class="r29">${html}</div>`,{wide:true,dirty});d.classList.add('r29-dialog');return d;}
function fail(d,e){let box=$('[data-r29-error]',d);if(!box){box=document.createElement('div');box.className='r29-error';box.dataset.r29Error='';$('.r29',d)?.prepend(box);}const message=e?.message||String(e);if(window.MoshLanguage)window.MoshLanguage.setText(box,message);else box.textContent=message;box.setAttribute('role','alert');}
function busy(d,v){d.setAttribute('aria-busy',String(v));$$('button,input,select,textarea',d).forEach(el=>{if(v){el._r29Disabled=el.disabled;el.disabled=true;}else if('_r29Disabled'in el){el.disabled=el._r29Disabled;delete el._r29Disabled;}});}
async function refreshAfterWrite(){try{await api().refresh();}catch(e){ui().toast('حُفظ الإجراء على الخادم، لكن تعذر تحديث بقية الشاشة. حدّث البيانات قبل تعديل آخر.');}}
/** Keep the same request identity on retry; never create a second operation after an ambiguous reply. */
async function commitWithState(holder,path,payload){
 const signature=JSON.stringify(payload);if(holder.pending&&holder.pending.signature!==signature)throw new Error('نتيجة المحاولة السابقة لم تُحسم. أعد نفس الحفظ دون تغيير الحقول، أو حدّث الملف للتحقق.');
 if(!holder.pending)holder.pending={signature,body:{...payload,requestId:uid()}};
 try{const result=await api().request(path,{method:'POST',body:holder.pending.body});holder.pending=null;return result;}catch(e){if(e.status&&e.status<500&&![408,429].includes(e.status))holder.pending=null;throw e;}
}
function formDialog(id,title,html,submit,after,buttonText='حفظ على الخادم'){
 const who=owner(),holder={pending:null};const d=dialog(id,title,`<form data-r29-form>${html}<div data-r29-error class="r29-error" role="alert"></div><footer class="r29-actions"><button class="r29-btn primary" type="submit">${localCaption(buttonText)}</button><button class="r29-btn" type="button" data-r19-close="${id}">${localCaption('إلغاء')}</button></footer></form>`,true);
 const f=$('form',d);f.addEventListener('submit',async ev=>{ev.preventDefault();if(d.getAttribute('aria-busy')==='true'||!f.reportValidity())return;const fd=new FormData(f);busy(d,true);try{guard(who);const result=await submit(fd,f,holder);guard(who);busy(d,false);ui().close(id,true);if(after)await after(result);ui().toast('تم الحفظ على الخادم.');}catch(e){busy(d,false);fail(d,e);}});return d;
}
function reason(title,initial=''){
 return new Promise(resolve=>{let settled=false;const id='r29Reason',d=dialog(id,title,`${area('السبب','reason',initial,'required minlength="3" maxlength="2000"')}<div data-r29-error class="r29-error"></div><div class="r29-actions">${B('تأكيد','reason-ok','',true)}<button type="button" class="r29-btn" data-r19-close="${id}">${localCaption('إلغاء')}</button></div>`);
 $('[data-r29="reason-ok"]',d).onclick=()=>{const value=$('[name=reason]',d).value.trim();if(value.length<3){fail(d,new Error('اكتب سبباً واضحاً لا يقل عن ثلاثة أحرف.'));return;}settled=true;ui().close(id,true);resolve(value);};d.addEventListener('close',()=>{if(!settled)resolve(null);},{once:true});});
}
let HR=null,hrTicket=0,thumbUrls=new Set();
const hrProfileNavigation=()=>Boolean(document.getElementById('hrApp')?.classList.contains('active'));
function rememberHrProfile(h){
 if(hrProfileNavigation())h.trail.push({id:h.id,tab:h.tab,year:h.year});
}
function backHrProfile(h,d){
 if(d.getAttribute('aria-busy')==='true'||h!==HR)return;
 const page=h.trail.pop();
 if(!page){ui().close('r29HR');return;}
 const reload=h.id!==page.id||h.year!==page.year;
 Object.assign(h,page);
 if(reload){h.data=null;return loadEmployee();}
 renderHR();
}
async function openHR(id='',tab='profile'){
 const clockOnly=tab==='clock';
 if(clockOnly){id=whoAmI().employeeId;if(!id)return;}
 const who=owner(),ticket=++hrTicket,d=dialog('r29HR',clockOnly?'بصمة الدوام':'ملف الموظف · الموارد البشرية',empty('جارٍ قراءة بيانات الملف من الخادم…'));
 if(clockOnly){HR={who,index:{employees:[]},id:String(id),tab,year:null,data:null};return loadEmployee();}
 try{const index=await api().request('/r29/hr');guard(who);if(ticket!==hrTicket||!d.open)return;
 if(!id)id=index.employees.find(p=>String(p.id)===String(whoAmI().employeeId))?.id||index.employees[0]?.id||'';
 HR={who,index,id:String(id),tab,year:Number(index.today.slice(0,4)),data:null,trail:[]};if(id)await loadEmployee();else renderHR();
 }catch(e){if(ticket===hrTicket)fail(d,e);}
}
async function loadEmployee(){if(!HR?.id)return;const h=HR,who=h.who,id=h.id,year=h.year,ticket=++hrTicket;busy($('#r29HR'),true);try{const data=await api().request('/r29/hr/employees/'+enc(id)+(year?'?year='+year:''));guard(who);if(HR!==h||ticket!==hrTicket||h.id!==id)return;h.data=data;h.year??=Number(data.today.slice(0,4));renderHR();}catch(e){fail($('#r29HR'),e);}finally{busy($('#r29HR'),false);}}
function paneNames(){return [['profile','بيانات وتفعيل'],['attendance','الدوام والجدول'],['leave','الإجازات'],['evaluation','التقييم'],['documents','الوثائق'],['career','التاريخ الوظيفي'],['contracts','العقود الموقعة'],['certificates','الشهادات'],['settlements','الرواتب والتسويات']];}
function allowedTab(tab){const c=HR?.data?.capabilities||{};if(tab==='contracts')return c.contracts;if(['profile','attendance','leave','documents','career','certificates','settlements'].includes(tab))return c.contracts||c.own;return true;}
function renderHR(){const h=HR,d=$('#r29HR');if(!h||!d?.open)return;guard(h.who);const x=h.data,p=x?.employee;
 if(h.tab==='clock'){
  $('.r29',d).innerHTML = `<div data-r29-error class="r29-error"></div>${x?.capabilities.clock?attendanceClock(x,true):empty('تسجيل البصمة من النظام غير متاح لهذا الحساب.')}`;
  return;
 }
 if(!allowedTab(h.tab))h.tab='evaluation';
 const alerts=h.index.alerts.filter(a=>!h.id||String(a.employeeId)===h.id);
 let html=`<div class="r29-head"><div><h3>${p?.name?E(p.name):localCaption('ملفات الموظفين')}</h3><div class="r29-summary-line"><span>${localCaption(staffProfileDepartmentKey(p?.department||''))}</span><span>${E(p?.jobTitle||'')}</span>${p?`<span class="r29-pill">${localCaption(label(p.employmentStatus||'active'))}</span>`:''}</div></div><div><select data-r29-employee aria-label="اختيار موظف" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;اختيار موظف&quot;,&quot;Selection of staff&quot;]}">${opts((p?.archivedAt?[p,...h.index.employees.filter(a=>String(a.id)!==h.id)]:h.index.employees).map(a=>[a.id,a.name+' · '+staffProfileDepartmentKey(a.department||'غير محدد'),a.name+' · '+systemText(staffProfileDepartmentKey(a.department||'غير محدد'))]),h.id)}</select></div></div><div class="r29-actions">${h.index.canCreate?B('إضافة موظف كمسودة','new-draft'):''}${B('تحديث الملف','hr-refresh')}</div>`;
 if(p?.archivedAt)html+=note('ملف مؤرشف — التاريخ محفوظ للقراءة، والتعديل متوقف حتى استعادته.');
 if(alerts.length)html+=`<section aria-label="تنبيهات التجربة" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;تنبيهات التجربة&quot;,&quot;Experimental alerts&quot;]}">${alerts.map(a=>`<div class="r29-alert"><div><strong>${localCaption(a.stage==='end'?'انتهاء فترة التجربة':'قبل انتهاء التجربة بسبعة أيام')}</strong><div class="r29-muted">${E(a.name)} · ${prefixedCaption('نهاية التجربة ','Probation ends ',a.endDate)} · ${prefixedCaption('استحق التنبيه ','Alert due ',a.dueDate)}</div></div>${B('اطّلعت على التنبيه','ack-alert',a.id)}</div>`).join('')}</section>`;
 if(!p)html+=empty('لا توجد ملفات ضمن صلاحيتك.');else{html+=`<nav class="r29-nav" aria-label="أقسام ملف الموظف" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;أقسام ملف الموظف&quot;,&quot;Personnel file sections&quot;]}">${paneNames().filter(([key])=>allowedTab(key)).map(([key,title])=>`<button type="button" data-r29-tab="${key}" class="${h.tab===key?'active':''}" aria-selected="${h.tab===key}">${localCaption(title)}</button>`).join('')}</nav><div data-r29-error class="r29-error"></div><section data-r29-pane>${({profile:profilePane,attendance:attendancePane,leave:leavePane,evaluation:evaluationPane,documents:documentsPane,career:careerPane,contracts:contractsPane,certificates:certificatesPane,settlements:settlementsPane}[h.tab])()}</section>`;}
 $('.r29',d).innerHTML=html;decorateThumbs(d);
 if(hrProfileNavigation()){
  const back=$('.r19-dialog-head [data-r29-profile-back],.r19-dialog-head [data-r19-close="r29HR"]',d);
  if(back){
   back.dataset.r29ProfileBack='';
   back.removeAttribute('data-r19-close');
   back.classList.remove('r19-dialog-close');back.classList.add('btn');
   window.MoshLanguage ? window.MoshLanguage.setText(back,'رجوع للصفحة السابقة') : (back.textContent='رجوع للصفحة السابقة');if(window.MoshLanguage){window.MoshLanguage.setAttribute(back,'title','رجوع للصفحة السابقة');window.MoshLanguage.setAttribute(back,'aria-label','رجوع للصفحة السابقة');}else {back.title=back.textContent;back.setAttribute('aria-label',back.title);}
   back.onclick=()=>backHrProfile(h,d);
   ui().addCloseAction(back,()=>ui().close('r29HR'));
  }
 }
 $('[data-r29-employee]',d)?.addEventListener('change',e=>{if(h.id===e.target.value)return;rememberHrProfile(h);h.id=e.target.value;h.data=null;loadEmployee();});
 $$('[data-r29-tab]',d).forEach(b=>b.onclick=()=>{if(h.tab===b.dataset.r29Tab)return;rememberHrProfile(h);h.tab=b.dataset.r29Tab;renderHR();});
 bindPane(d);
}
function activationCaption(fields,sourcePrefix,englishPrefix){
 return localCaption(sourcePrefix+' '+fields.join('، '),englishPrefix+' '+fields.map(systemText).join(' · '));
}
function profilePane(){const x=HR.data,p=x.employee,c=x.capabilities;
 return (x.missing.length?'<div class="r29-note">'+activationCaption(x.missing,'البيانات الناقصة للتفعيل:','Required for activation:')+'</div>'+ (p.employmentStatus==='active'?'<p class="r29-muted"><span data-mosh-language-label="The staff member is active in a previous version; the update did not automatically disable his account."><span data-mosh-arabic-source>الموظف نشط من نسخة سابقة؛ التحديث لم يعطّل حسابه تلقائياً.</span></span></p>':''):'')+
 note('العقد ليس شرطاً لتفعيل الموظف. بيانات العقود ونسخها الموقعة متاحة للموارد البشرية فقط.')+
 `<div class="r29-grid">${field('الاسم','viewName',p.name,'text','disabled')}<div>${field('رقم الموظف','viewEmployeeNo',p.employeeNo||p.id,'text','readonly')}${c.edit?staffEmployeeNumberControl(p):''}</div>${field('المدير المباشر','viewDirectManager',getStaffDirectManagerName(p)||'غير محدد','text','readonly',!getStaffDirectManagerName(p))}${field('القسم','viewDepartment',staffProfileDepartmentKey(p.department),'text','disabled',true)}${field('المسمى الوظيفي','viewJob',p.jobTitle,'text','disabled')}${field('تاريخ التعيين الحالي','viewHire',p.hireDate,'text','disabled')}${field('نظام الدوام','viewMode',({fingerprint:'بصمة مكتبية',field:'بصمة ميدانية'}[staffProfilePunchMode(p)]||'اختر نظام الدوام'),'text','disabled',true)}${field('نهاية فترة التجربة','viewProbation',p.probationEndDate||'غير محددة','text','disabled',!p.probationEndDate)}</div>${c.edit?`<div class="r29-actions">${B('تعديل البيانات وشروط التفعيل','profile-edit','',true)}${B('فتح الملف الكامل الأصلي','legacy-profile',p.id)}</div>`:''}`;
}
function clockMapLink(location,direction){
 const {latitude,longitude}=location||{};
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return '';
 const label=direction==='in'?'موقع الدخول':'موقع الخروج';
 const href='https://www.google.com/maps/search/?api=1&query='+enc(latitude+','+longitude);
 const captured=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(location.capturedAt||'');
 const time=captured?`<small><span data-mosh-language-label="Clock Time"><span data-mosh-arabic-source>وقت البصمة</span></span> <bdi>${captured[3]}/${captured[2]}/${captured[1]} · ${captured[4]}</bdi></small>`:'';
 return `<div><a class="r29-btn" href="${E(href)}" data-r29-clock-map="${direction}" aria-label="${label} على الخريطة"${attributeCaption('aria-label',label+' على الخريطة')} target="_blank" rel="noopener noreferrer">${(window.MoshLanguage?window.MoshLanguage.uiHtml(window.MoshLanguage.uiCaption(label)):(label))}</a>${time}</div>`;
}
function attendanceClock(x,punchLabels=false){
 const c=x.capabilities;
 if(!c.clock)return '';
 const closing=Boolean(x.openShift);
 const labels=c.fieldClockLocation?['بصمة دخول ميدانية','بصمة خروج ميدانية']
  :punchLabels?['بصمة دخول','بصمة خروج']:['بدء الدوام','إنهاء الدوام'];
 return `<section class="r29-card"><div class="r29-card-header"><div><strong>${localCaption(closing?'الدوام مفتوح':'الدوام غير مفتوح')}</strong><p class="r29-muted">${closing?prefixedCaption('بدأ: ','Started: ',stamp(x.openShift.startAt)):localCaption('ابدأ الدوام عند دخولك الفعلي.')}</p></div>${B(labels[Number(closing)],'clock',closing?'end':'start',true)}</div>${c.fieldClockLocation?note('اسمح للموقع في المتصفح عند الضغط على زر البصمة الميدانية. تُحفظ نقطة موقعك مع وقت البصمة.'):''}</section>`;
}
function attendancePane(){const x=HR.data,c=x.capabilities,records=[...x.attendance].reverse();let html=note('يُسجّل وقت الدخول والخروج بتوقيت الخادم.');
 const showLocations=c.fieldClockLocation||records.some(r=>r.locations?.in||r.locations?.out);
 const fieldMode=['ميداني','مختلط'].includes(String(x.employee.workMode||'').trim());
 const attendanceMode=x.employee.attendanceMode||(x.employee.zktecoExempt?'daily':'fingerprint');
 if(fieldMode&&attendanceMode==='fingerprint')html+=note('لتسجيل البصمة الميدانية من الهاتف، اختَر «بصمة ميدانية» في ملف الموظف.');
 html+=attendanceClock(x);
 if(c.edit)html+=B('إضافة جدول أسبوعي أو شهري','schedule','',true);
 html+=`<h3><span data-mosh-language-label="Tables maintained"><span data-mosh-arabic-source>الجداول المحفوظة</span></span></h3>${[...x.schedules].reverse().map(s=>`<details class="r29-card"><summary>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((s.type==='weekly')?(window.MoshLanguage.uiCaption('جدول أسبوعي',"Weekly schedule")):(window.MoshLanguage.uiCaption('جدول شهري',"Monthly schedule")))):(s.type==='weekly'?'جدول أسبوعي':'جدول شهري'))} · ${E(s.effectiveFrom)} — ${s.effectiveTo?E(s.effectiveTo):localCaption('مفتوح')}</summary><p class="r29-muted">${E(s.reason)} · ${E(s.by)} · ${E(stamp(s.at))}</p>${table(['اليوم','البداية','النهاية'],s.rows.map(r=>`<tr><td>${s.type==='weekly'?localCaption(['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][r.day]):E(r.date)}</td><td>${r.off?localCaption('عطلة'):E(r.start)}</td><td>${E(r.off?'—':r.end)}</td></tr>`))}</details>`).join('')||empty('لم يُحدد جدول بعد.')}`;
 return html+`<h3><span data-mosh-language-label="Register of attendance"><span data-mosh-arabic-source>سجل الحضور</span></span></h3>`+table(['التاريخ','الدخول','الخروج','الساعات','المصدر',...(showLocations?['موقع البصمة']:[]),''],records.map(r=>{
  const maps=showLocations?[clockMapLink(r.locations?.in,'in'),clockMapLink(r.locations?.out,'out')].filter(Boolean).join(' '):'';
  return `<tr><td>${E(r.date||r.startAt?.slice(0,10)||'—')}</td><td>${E(r.inTime||r.checkIn||'—')}</td><td>${E(r.outTime||r.checkOut||'—')}${r.outDate&&r.outDate!==r.date?`<small>${E(r.outDate)}</small>`:''}</td><td>${E(r.hours??'—')}</td><td>${r.source==='self_r29'?localCaption(r.inSource==='zkteco'||r.outSource==='zkteco'?'جهاز البصمة والموبايل':'تسجيل ذاتي'):r.source?E(r.source):localCaption('إدخال سابق')}${r.correctionReason?`<small>${E(r.correctionReason)}</small>`:''}</td>${showLocations?`<td>${maps||'—'}</td>`:''}<td>${c.edit&&r.id?B('تصحيح موثّق','attendance-correct',r.id):''}</td></tr>`;
 }));
}
const leaveKindCaptions={annual:'سنوية',annual_leave:'سنوية',sick:'مرضية',sick_leave:'مرضية',hourly:'ساعية',hourly_leave:'ساعية'};
function leaveKindCaption(type){
 const caption=Object.hasOwn(leaveKindCaptions,type)?leaveKindCaptions[type]:(['سنوية','مرضية','ساعية'].includes(type)?type:null);
 return caption?localCaption(caption):E(type);
}
function leavePane(){const x=HR.data,l=x.leave,p=x.employee;return `<div class="r29-head"><h3><span data-mosh-language-label="Annual Leave"><span data-mosh-arabic-source>الإجازة السنوية</span></span></h3><label><span data-mosh-language-label="Year of balance"><span data-mosh-arabic-source>سنة الرصيد</span></span><input type="number" data-r29-year min="1900" max="2199" value="${HR.year}"></label></div>${note('السنة من ١ كانون الثاني إلى ٣١ كانون الأول. لا يُرحّل الرصيد إلى السنة التالية، وتبقى سجلات السنوات السابقة محفوظة.')}<div class="r29-kpis">${[['الاستحقاق',l.entitlement],['المستخدم سابقاً',l.usedBefore],['المستخدم المسجل',l.recordedUsed],['المتاح بعد الطلبات المعلقة',l.available]].map(([t,v])=>`<div class="r29-kpi"><span>${localCaption(t)}</span><strong>${E(v)}</strong></div>`).join('')}</div><p class="r29-muted"><span data-mosh-language-label="Outstanding requests:"><span data-mosh-arabic-source>طلبات معلقة:</span></span> ${E(l.pending)} <span data-mosh-language-label="This offer does not include non-year leave."><span data-mosh-arabic-source>يوم. لا يتضمن هذا العرض الإجازات غير السنوية.</span></span></p>${x.capabilities.edit?B('إدخال الاستخدام السابق للنظام','previous-leave','',true):''}${l.legacyOpeningBalanceNotApplied?note('يوجد رصيد افتتاحي قديم لا يُطبّق كترحيل في السنة الميلادية. راجعه مع الاستخدام السابق تفادياً لاحتساب الأيام مرتين.'):''}${table(['السنة','أيام سابقة إضافية','حتى تاريخ','السبب'],Object.entries(p.leaveUsedBeforeSystemByYear||{}).sort(([a],[b])=>b-a).map(([year,r])=>`<tr><td>${E(year)}</td><td>${E(r.days)}</td><td>${E(r.throughDate)}</td><td>${E(r.reason)}</td></tr>`))}${table(['من','إلى','النوع','الأيام','الحالة'],(p.leaveRecords||[]).filter(r=>(r.startDate||'')<=HR.year+'-12-31'&&(r.endDate||r.startDate||'')>=HR.year+'-01-01').map(r=>`<tr><td>${E(r.startDate)}</td><td>${E(r.endDate||r.startDate)}</td><td>${leaveKindCaption(r.type)}</td><td>${E(r.days??r.hours??'—')}</td><td>${localCaption(label(r.status))}</td></tr>`))}`;}
function evaluationPane(){const x=HR.data,c=x.capabilities,t=x.criteria;return `<h3><span data-mosh-language-label="Standards"><span data-mosh-arabic-source>معايير</span></span> ${x.employee.jobTitle?E(x.employee.jobTitle):localCaption('المسمى غير محدد')}</h3>${note('خمسة معايير، كل معيار من ١٠٠. النتيجة مجموع العلامات ÷ ٥. يحفظ كل تقييم نسخة معاييره، فلا يتغير التقييم القديم عند تعديل المعايير.')}<div class="r29-card">${t.labels?.length?t.labels.map((a,i)=>`<p>${i+1}. ${E(a)}</p>`).join(''):empty('على الموارد البشرية تحديد معايير هذا المسمى أولاً.')}<div class="r29-actions">${c.edit?B('تحديد المعايير الخمسة','criteria'):''}${c.evaluate&&t.labels?.length===5?B('تقييم جديد','evaluate','',true):''}</div></div><h3><span data-mosh-language-label="Register of evaluations"><span data-mosh-arabic-source>سجل التقييمات</span></span></h3>${[...x.evaluations].reverse().map(r=>`<article class="r29-card"><div class="r29-card-header"><strong>${E(r.date||'')} · ${E(r.by||r.evaluator||'')}</strong><span class="r29-pill">${E(r.score??'—')} / 100</span></div>${r.criteria?table(['المعيار المحفوظ وقت التقييم','العلامة'],r.criteria.map((a,i)=>`<tr><td>${E(a)}</td><td>${E(r.scores[i])}</td></tr>`)):'<p class="r29-muted"><span data-mosh-language-label="Previous assessment with a total mark; preserved without recalculation."><span data-mosh-arabic-source>تقييم سابق بعلامة إجمالية؛ محفوظ دون إعادة احتساب.</span></span></p>'}<p>${E(r.note||r.notes||'')}</p></article>`).join('')||empty('لا توجد تقييمات محفوظة.')}`;}
const documentPrintTypes = {
 png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
 gif: 'image/gif', bmp: 'image/bmp', pdf: 'application/pdf'
};
function documentPrintType(file){
 const types=[file.blob?.type,file.type,file.mime];
 const mime=types.map(type=>String(type||'').split(';')[0].trim().toLowerCase())
  .find(type=>type&&type!=='application/octet-stream');
 if(mime)return Object.values(documentPrintTypes).includes(mime)?mime:'';
 const extension=String(file.name||'').split('.').pop().toLowerCase();
 return Object.hasOwn(documentPrintTypes,extension)?documentPrintTypes[extension]:'';
}
const printTabs=new Map();
async function printDocument(load){
 const who=owner();
 // Reserve the tab during the click so the authenticated file fetch can finish first.
 const tab=window.open('about:blank','_blank');
 if(!tab)throw new Error('اسمح بفتح النوافذ المنبثقة لموش ثم أعد المحاولة.');
 let url;
 const release=()=>{
  clearInterval(timer);
  printTabs.delete(tab);
  if(url)URL.revokeObjectURL(url);
 };
 const timer=setInterval(()=>{if(tab.closed)release();},1000);
 printTabs.set(tab,release);
 try{
  tab.opener=null;
  const doc=tab.document;
  const english=window.MoshLanguage?.locale('ar')==='en-GB';
  doc.documentElement.lang=english?'en':'ar';
  doc.documentElement.dir='rtl';
  doc.title=english?'Print document':'طباعة وثيقة';
  doc.body.textContent=english?'Preparing the document for printing…':'جارٍ تجهيز الوثيقة للطباعة…';

  const file=await load();
  guard(who);
  if(tab.closed)return;
  if(!(file?.blob instanceof Blob)||!file.blob.size)throw new Error('تعذر تحميل الوثيقة للطباعة.');
  const mime=documentPrintType(file);
  if(!mime)throw new Error('الطباعة متاحة لملفات PDF والصور.');
  const blob=file.blob.type===mime?file.blob:file.blob.slice(0,file.blob.size,mime);
  url=URL.createObjectURL(blob);
  if(mime==='application/pdf'){
   tab.location.replace(url+'#toolbar=1');
   return;
  }

  const viewport=doc.createElement('meta');
  viewport.name='viewport';
  viewport.content='width=device-width, initial-scale=1';
  const style=doc.createElement('style');
  style.textContent=[
   'body{margin:1rem;font:1rem system-ui,sans-serif;background:#fff;color:#111}',
   'button{display:block;margin:0 auto 1rem;padding:.5rem 1rem;font:inherit;cursor:pointer}',
   'img{display:block;margin:auto;max-width:100%;height:auto}',
   '@media print{body{margin:0}button{display:none}img{max-height:calc(100vh - 1px);break-inside:avoid}}'
  ].join('\n');
  const button=doc.createElement('button');
  button.type='button';
  button.textContent=window.MoshLanguage?.english('طباعة')??'طباعة';
  button.onclick=()=>tab.print();
  const image=doc.createElement('img');
  doc.documentElement.lang=window.MoshLanguage?.locale('ar')==='en-GB'?'en':'ar';
  doc.title=file.name||(window.MoshLanguage?.english('طباعة وثيقة')??'طباعة وثيقة');
  image.alt=doc.title;
  doc.head.append(viewport,style);
  image.src=url;
  doc.body.replaceChildren(button,image);
  await image.decode();
  if(!tab.closed)tab.print();
 }catch(error){
  if(!tab.closed)tab.close();
  release();
  throw error;
 }
}
function documentsPane(){const docs=HR.data.employee.documents||[];return `<h3><span data-mosh-language-label="Employee documents"><span data-mosh-arabic-source>وثائق الموظف</span></span></h3><p class="r29-muted"><span data-mosh-language-label="The inspection does not change the files, adding and replacing documents are available from the original file according to the terms of reference."><span data-mosh-arabic-source>المعاينة لا تغيّر الملفات. إضافة واستبدال الوثائق متاحان من الملف الأصلي حسب الصلاحيات.</span></span></p>${HR.data.capabilities.edit?B('إدارة الوثائق في الملف الأصلي','legacy-documents',HR.id):''}<div class="r29-doc-grid">${docs.map(r=>`<article class="r29-doc"><div class="r29-doc-thumb" data-r29-thumb="${E(r.key)}" data-mime="${E(r.type||r.mime||'')}">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((/pdf/i.test(r.type||r.mime||r.name||''))?('PDF'):(window.MoshLanguage.uiCaption('ملف',"File")))):(/pdf/i.test(r.type||r.mime||r.name||'')?'PDF':'ملف'))}</div><strong>${(r.name||r.category)?E(r.name||r.category):localCaption('وثيقة','Document')}</strong><p class="r29-muted">${E(r.category||'')} ${r.expiryDate?'· '+E(r.expiryDate):''}</p><div class="r29-actions">${B('معاينة','file',r.key)}${B('تحميل','download',r.key)}${documentPrintType(r)?B('طباعة','print-document',r.key):''}</div></article>`).join('')||empty('لا توجد وثائق مرفقة.')}</div>`;}
function careerErrorNotice(message){
 const prefix='استكمل: ';
 if(typeof message==='string'&&message.startsWith(prefix)){
  const fields=message.slice(prefix.length).split('، ');
  return '<div class="r29-note">'+activationCaption(fields,'استكمل:','Required details:')+'</div>';
 }
 return note(message);
}
function careerPane(){const x=HR.data;return `<h3><span data-mosh-language-label="Employment History"><span data-mosh-arabic-source>السجل الوظيفي</span></span></h3>${note('النقل والترقية وإعادة التوظيف تحفظ على نفس الملف. التغيير المستقبلي ينفذ عند أول نشاط مسجّل في النظام بعد تاريخ السريان، ولا يغير بيانات اليوم قبل موعده.')}<div class="r29-actions">${x.capabilities.edit?B('إضافة تغيير بتاريخ سريان','career','',true):''}</div><div class="r29-timeline">${[...x.career].reverse().map(r=>`<article class="r29-card"><div class="r29-card-header"><strong>${localCaption({transfer:'نقل',promotion:'ترقية',rehire:'إعادة توظيف',profile:'تعديل بيانات'}[r.type]||r.type)} · ${E(r.effectiveDate)}</strong><span class="r29-pill">${localCaption(label(r.status))}</span></div><p>${localCaption(pretty(r.department||r.after?.department||''))} · ${E(r.jobTitle||r.after?.jobTitle||'')}</p><p class="r29-muted"><span data-mosh-language-label="Former:"><span data-mosh-arabic-source>السابق:</span></span> ${localCaption(pretty(r.before?.department||''))} · ${E(r.before?.jobTitle||'')} ${r.before?.hireDate?' · '+prefixedCaption('تعيين ','Hired ',r.before.hireDate):''}${r.before?.resignationDate?' · '+prefixedCaption('انتهاء ','Employment ended ',r.before.resignationDate):''}</p><p>${E(r.reason||'')}</p><p class="r29-muted">${E(r.by)} · ${E(stamp(r.at))}</p>${r.error?careerErrorNotice(r.error):''}${x.capabilities.edit&&r.status==='scheduled'?B('إلغاء التغيير المستقبلي','career-cancel',r.id):''}</article>`).join('')||empty('لم تُسجّل تغييرات بهذه الآلية بعد؛ بيانات الملف القديمة باقية كما هي.')}</div>`;}
function contractsPane(){const x=HR.data;return `<h3><span data-mosh-language-label="Contract assets and signed copies"><span data-mosh-arabic-source>أصول العقود والنسخ الموقعة</span></span></h3>${note('هذا القسم متاح للموارد البشرية فقط. رفع النسخة الموقعة يؤرشف العقد، ولا يستبدل الأصل أو يحذف الإصدارات السابقة.')} ${x.contracts.map(c=>`<article class="r29-card"><div class="r29-card-header"><strong>${E(c.title||c.contractNo||c.number||c.id)}</strong><span class="r29-pill">${localCaption(label(c.status))}</span></div><p>${E(c.startDate||c.effectiveDate||'')} — ${c.endDate?E(c.endDate):localCaption('غير محدد','Unspecified')}</p><details><summary><span data-mosh-language-label="Statement of origin of the contract"><span data-mosh-arabic-source>بيانات أصل العقد</span></span></summary>${readObject(c,new Set(['signedScan','_version']))}</details>${c.signedScan?`<p><span data-mosh-language-label="Signature:"><span data-mosh-arabic-source>النسخة الموقعة:</span></span> ${E(c.signedScan.name)} · ${E(stamp(c.signedScan.at))}</p><div class="r29-actions">${B('معاينة النسخة الموقعة','file',c.signedScan.key)}${B('تحميلها','download',c.signedScan.key)}</div>`:x.capabilities.edit?B('رفع النسخة الموقعة وأرشفة العقد','contract-scan',c.id,true):'<p class="r29-muted"><span data-mosh-language-label="No signed copy attached."><span data-mosh-arabic-source>لم تُرفق نسخة موقعة.</span></span></p>'}</article>`).join('')||empty('لا توجد عقود لهذا الموظف. أنشئ العقد من إدارة العقود الحالية.')}`;}
function certificatesPane(){const x=HR.data;return `<h3><span data-mosh-language-label="Certificates issued"><span data-mosh-arabic-source>الشهادات الصادرة</span></span></h3>${note('شهادة مرقمة بالعربية أو الإنجليزية، مع توقيع وختم موش المعتمد ورمز تحقق. إصدار الشهادة لا يغير البيانات أو الراتب.')} ${x.capabilities.approve?B('إصدار شهادة رسمية','certificate','',true):''}${table(['الرقم','النوع','الإصدار','الحالة','الإجراء'],[...x.certificates].reverse().map(c=>`<tr><td>${E(c.number)}</td><td>${localCaption({experience:'خبرة',service:'خدمة',salary:'راتب'}[c.kind])} · ${c.language==='en'?'EN':'AR'}</td><td>${E(stamp(c.issuedAt))}</td><td>${localCaption(label(c.status))}</td><td><div class="r29-actions">${B('معاينة وطباعة','certificate-print',c.id)}${x.capabilities.approve&&c.status==='issued'?B('إلغاء صلاحية الشهادة','certificate-revoke',c.id):''}</div></td></tr>`))}`;}
function settlementsPane(){const x=HR.data;return `<h3><span data-mosh-language-label="Variations, adjustments and end-of-service"><span data-mosh-arabic-source>الفروقات والتسويات ونهاية الخدمة</span></span></h3>${note('الفروقات الموجبة تعتمد دون موافقة محاسبية؛ التخفيض والتسوية ونهاية الخدمة تحتاج اعتماد الموارد البشرية. لا توجد معادلة قانونية مفترضة: يحدد HR أساس الحساب وبنود الاستحقاق.')} ${x.capabilities.edit?B('إنشاء فرق راتب أو تسوية','settlement','',true):''}${[...x.settlements].reverse().map(s=>`<article class="r29-card"><div class="r29-card-header"><strong>${E(s.reference)} · ${localCaption({salary_difference:'فرق راتب',settlement:'تسوية',end_of_service:'نهاية خدمة'}[s.kind])}</strong><span class="r29-pill">${localCaption(label(s.status))}</span></div><p><strong>${E(money(s.amountMinor,s.currency))}</strong></p><p>${E(s.reason)}</p><details><summary><span data-mosh-language-label="Basis for calculation and documentation"><span data-mosh-arabic-source>أساس الحساب والتوثيق</span></span></summary>${readObject(s.calculation)}<p class="r29-muted">${E(s.createdBy)} · ${E(stamp(s.createdAt))}</p></details>${table(['القسط','الشهر','القيمة','التطبيق'],s.installments.map(i=>`<tr><td>${i.index}</td><td>${E(i.period)}</td><td>${E(money(i.amountMinor,s.currency))}</td><td>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((i.hoursId)?(window.MoshLanguage.uiCaption('مرتبط بساعات راتب معتمدة',"Linked to approved payroll hours")):(window.MoshLanguage.uiCaption('بانتظار ساعات الراتب',"Awaiting payroll hours")))):(i.hoursId?'مرتبط بساعات راتب معتمدة':'بانتظار ساعات الراتب'))}</td></tr>`))}<div class="r29-actions">${B('طباعة بيان التسوية','settlement-print',s.id)}${s.receipt?B('مستند المخالصة / الإثبات','file',s.receipt.key):''}${x.capabilities.approve&&s.status==='pending_hr'?B('مراجعة واتخاذ القرار','settlement-review',s.id,true):''}${x.capabilities.approve&&s.status==='approved'&&s.installments.every(i=>!i.hoursId)?B('إلغاء قبل الاستخدام','settlement-cancel',s.id):''}</div></article>`).join('')||empty('لا توجد تسويات بهذه الآلية.')}`;}
function readObject(obj,exclude=new Set(),depth=0){if(depth>5)return'<span class="r29-muted"><span data-mosh-language-label="Additional details kept"><span data-mosh-arabic-source>تفاصيل إضافية محفوظة</span></span></span>';if(obj===null||obj===undefined)return'—';if(typeof obj!=='object')return E(obj);if(Array.isArray(obj))return obj.map(v=>`<div class="r29-card">${readObject(v,exclude,depth+1)}</div>`).join('')||'—';
 const names={text:'النص',message:'الرسالة',note:'الملاحظة',body:'التفصيل',by:'بواسطة',at:'التاريخ',time:'الوقت',date:'التاريخ',title:'العنوان',type:'النوع',status:'الحالة',name:'الاسم',action:'الإجراء',description:'الوصف',amountMinor:'المبلغ بأصغر وحدة عملة',label:'البند',direction:'النوع',from:'من',to:'إلى',startDate:'من',endDate:'إلى',period:'الشهر',days:'الأيام',divisor:'قاسم الجزء الشهري',convention:'قاعدة جزء الشهر',method:'أسلوب الحساب'};
 return Object.entries(obj).filter(([k])=>!exclude.has(k)&&!/(token|secret|password|session|authorization|signatureData)/i.test(k)).map(([k,v])=>`<div class="r29-card"><strong>${names[k]?localCaption(names[k]):E(k)}</strong><div>${readObject(v,exclude,depth+1)}</div></div>`).join('');}
async function mutate(payload,holder={pending:null}){const h=HR;if(!h?.data)throw new Error('افتح ملف الموظف أولاً.');guard(h.who);const id=h.id,d=h.data;const result=await commitWithState(holder,'/r29/hr/employees/'+enc(id),{...payload,_version:d.employee._version,workflowVersion:d.workflowVersion,viewYear:h.year});guard(h.who);if(HR===h&&h.id===id){h.data=result;const row=h.index.employees.find(p=>String(p.id)===id);if(row)Object.assign(row,result.employee);renderHR();}await refreshAfterWrite();return result;}
function bindPane(d){$('[data-r29-year]',d)?.addEventListener('change',e=>{const y=Number(e.target.value);if(y>=1900&&y<=2199){HR.year=y;loadEmployee();}});}
function newDraft(){const suggested=nextStaffIdentity().employeeNo;formDialog('r29NewDraft','إضافة موظف كمسودة',note('يُحفظ الاسم والملف دون تفعيل الموظف. أكمل البيانات ثم فعّله من ملفه.')+field('اسم الموظف','name','','text','required maxlength="200"')+field('رقم الموظف','employeeNo',suggested,'text','inputmode="numeric" maxlength="100"')+select('القسم (يمكن استكماله لاحقاً)','department',[['','غير محدد'],...departments()]),(fd,f,h)=>{const input=Object.fromEntries(fd);if(input.employeeNo.trim()===suggested)delete input.employeeNo;return commitWithState(h,'/r29/hr/employees',input);},async x=>{await refreshAfterWrite();await openHR(x.employee.id);},'حفظ كمسودة');}
function updateEmployeeNumberView(who,id,result){
 const employee=result.employee;
 api().acceptServerChanges([{resource:'employees',id,data:employee}],who);
 if(typeof hrStaffEditingId!=='undefined'&&String(hrStaffEditingId)===id){
  const input=$('#staffEmployeeNo');
  if(input)input.value=employee.employeeNo;
  const button=$$('[data-r29="employee-number"]',document).find(node=>node.dataset.id===id&&node.closest('#staffWorkflowConfig'));
  if(button)button.outerHTML=staffEmployeeNumberControl(employee);
  const enrollment=$('#staffZktecoEnrollmentNumber');
  if(enrollment&&employee.zktecoSameAsEmployeeNo){
   enrollment.readOnly=true;
   enrollment.setAttribute('data-employee-enrollment','');
  }
  syncStaffEnrollmentNumber();
 }
 if(HR?.who===who&&HR.id===id){HR.data=result;renderHR();}
}
async function employeeNumberForm(id,button){
 const who=owner(),path='/r29/hr/employees/'+enc(id);
 const viewYear=HR?.who===who&&HR.id===id?HR.year:null;
 button.disabled=true;
 try{
  await api().flush();
  guard(who);
  const current=await api().request(path+(viewYear?'?year='+viewYear:''));
  guard(who);
  if(!button.isConnected)return;
  if(!current.capabilities.edit)throw new Error('تعديل رقم الموظف من صلاحيات الموارد البشرية.');
  if(current.employee.employeeNoChangedAt){
   updateEmployeeNumberView(who,id,current);
   throw new Error('تم استخدام تعديل الرقم لمرة واحدة');
  }
  const employee=current.employee;
  const usesTerminal=Boolean(staffProfilePunchMode(employee));
  const message=usesTerminal?'يُحفظ الرقم الجديد للموظف ولجهاز البصمة معاً داخل النظام. التعديل متاح مرة واحدة.':'يمكن حفظ رقم جديد مرة واحدة لهذا الموظف.';
  const fields=field('الرقم الحالي','oldNumber',current.employee.employeeNo||'—','text','disabled')
   +field('رقم الموظف الجديد','employeeNo','','text','required inputmode="numeric" maxlength="100" autocomplete="off"');
  formDialog('r29EmployeeNumber','تعديل الرقم لمرة واحدة',note(message)+'<div class="r29-grid">'+fields+'</div>',
   async(fd,form,holder)=>{
    const employeeNo=normalizeStaffNumber(fd.get('employeeNo'));
    if(!employeeNo)throw new Error('أدخل رقم موظف صحيحاً من 1 إلى 12 خانة.');
    const result=await commitWithState(holder,path,{action:'employee-number',employeeNo,_version:current.employee._version,workflowVersion:current.workflowVersion,...(viewYear?{viewYear}:{})});
    guard(who);
    const saved=result.employee;
    const linked=!usesTerminal||saved?.zktecoSameAsEmployeeNo===true&&saved.zktecoEnrollmentNumber===employeeNo;
    if(String(saved?.id)!==id||saved.employeeNo!==employeeNo||!saved.employeeNoChangedAt||!linked)throw new Error('تعذّر تأكيد حفظ رقم الموظف.');
    return result;
   },result=>updateEmployeeNumberView(who,id,result),'حفظ الرقم الجديد');
 }finally{button.disabled=false;}
}
function profileEdit(){const p=HR.data.employee;const mode=staffProfilePunchMode(p);const department=staffProfileDepartmentKey(p.department);const ds=departments();if(department&&!ds.some(([x])=>x===department))ds.push([department,department]);
 const dialog=formDialog('r29ProfileEdit','بيانات الموظف والتفعيل',note('المسودة لا تتطلب اكتمال البيانات. التفعيل يتطلب الاسم والقسم والمسمى وتاريخ التعيين، واختيار نظام الدوام. العقد ليس شرطاً.')+`<div class="r29-grid">${field('الاسم','name',p.name,'text','required maxlength="200"')}${select('الحالة','employmentStatus',[['draft','مسودة'],['active','نشط'],['inactive','غير نشط'],['resigned','مستقيل']],p.employmentStatus||'active')}${select('القسم','department',[['','غير محدد'],...ds],department)}${field('المسمى الوظيفي','jobTitle',p.jobTitle,'text','maxlength="200"')}${field('تاريخ التعيين','hireDate',p.hireDate,'date')}${select('نظام الدوام','attendanceMode',[['fingerprint','بصمة مكتبية'],['field','بصمة ميدانية']],mode)}${field('ساعات العمل في اليوم','workdayHours',p.workdayHours??8,'number','min="0.01" max="24" step="0.01"')}${field('رقم التسجيل في جهاز البصمة','zktecoEnrollmentNumber',p.zktecoEnrollmentNumber,'text',p.zktecoSameAsEmployeeNo?'readonly':'maxlength="100"')}${field('نهاية فترة التجربة','probationEndDate',p.probationEndDate,'date')}${field('استحقاق الإجازة السنوية','annualLeaveDays',p.annualLeaveDays??stateNow().hrSettings?.annualLeaveDays??14,'number','min="0" max="366" step="0.5"')}${field('تاريخ انتهاء الخدمة (عند الاستقالة)','resignationDate',p.resignationDate,'date')}${area('سبب انتهاء الخدمة','resignationReason',p.resignationReason||'')}</div>`,(fd,f,h)=>{const profile=Object.fromEntries(fd);for(const k of ['hireDate','probationEndDate','resignationDate','workdayHours'])if(profile[k]==='')profile[k]=null;return mutate({action:'profile',profile},h);});
 const attendanceMode=$('[name=attendanceMode]',dialog);
 if(!mode)attendanceMode.selectedIndex=-1;
}
function scheduleForm(){const d=formDialog('r29Schedule','جدول الموظف',`<div class="r29-grid">${select('نوع الجدول','type',[['weekly','أسبوعي'],['monthly','شهري']],'weekly')}${field('يبدأ سريانه','effectiveFrom',HR.data.today,'date','required')}${field('نهاية السريان (اختياري)','effectiveTo','','date')}${field('الشهر لتوليد الأيام','month',HR.data.today.slice(0,7),'month')}${area('سبب الجدول / الملاحظة','reason','','required minlength="3" maxlength="2000"')}</div><div data-r29-schedule-rows></div>`,(fd,f,h)=>{const type=fd.get('type'),rows=$$('[data-r29-day]',f).map(tr=>({[type==='weekly'?'day':'date']:type==='weekly'?Number(tr.dataset.r29Day):tr.dataset.r29Day,off:$('[name=off]',tr).checked,start:$('[name=start]',tr).value,end:$('[name=end]',tr).value}));return mutate({action:'schedule',schedule:{type,rows},effectiveFrom:fd.get('effectiveFrom'),effectiveTo:fd.get('effectiveTo')||null,reason:fd.get('reason')},h);});
 function rows(){const type=$('[name=type]',d).value,month=$('[name=month]',d).value;if(type==='monthly'&&!/^\d{4}-\d{2}$/.test(month))return;const days=type==='weekly'?Array.from({length:7},(_,i)=>({key:i,text:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][i],off:i===5})):Array.from({length:new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate()},(_,i)=>({key:month+'-'+String(i+1).padStart(2,'0'),text:month+'-'+String(i+1).padStart(2,'0'),off:new Date(month+'-'+String(i+1).padStart(2,'0')+'T00:00:00Z').getUTCDay()===5}));$('[data-r29-schedule-rows]',d).innerHTML=table(['اليوم','عطلة','بداية','نهاية'],days.map(v=>`<tr data-r29-day="${v.key}"><td>${localCaption(v.text)}</td><td><input name="off" type="checkbox" aria-label="عطلة ${E(v.text)}"${attributeCaption('aria-label','عطلة '+v.text,'Day Off '+systemText(v.text))} ${v.off?'checked':''}></td><td><input name="start" type="time" value="09:00" aria-label="بداية ${E(v.text)}"${attributeCaption('aria-label','بداية '+v.text,'Start '+systemText(v.text))}></td><td><input name="end" type="time" value="17:00" aria-label="نهاية ${E(v.text)}"${attributeCaption('aria-label','نهاية '+v.text,'End '+systemText(v.text))}></td></tr>`));}
 $('[name=type]',d).onchange=rows;$('[name=month]',d).onchange=rows;rows();ui().markClean(d);
}
function correction(id){const r=HR.data.attendance.find(x=>String(x.id)===String(id));if(!r)return;const local=v=>v?new Date(new Date(v).getTime()-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
 formDialog('r29AttendanceFix','تصحيح حضور مع حفظ الأصل',note('يُحفظ السجل السابق وسبب التصحيح واسم المسؤول. الأوقات هنا حسب المنطقة الزمنية للمتصفح.')+field('الدخول الصحيح','startAt',r.startAt?local(r.startAt):(r.date||HR.data.today)+'T'+(r.inTime||'09:00'),'datetime-local','required')+field('الخروج الصحيح','endAt',r.endAt?local(r.endAt):(r.outDate||r.date||HR.data.today)+'T'+(r.outTime||'17:00'),'datetime-local','required')+area('سبب التصحيح','reason','','required minlength="3" maxlength="2000"'),(fd,f,h)=>mutate({action:'attendance-correction',attendanceId:id,startAt:new Date(fd.get('startAt')).toISOString(),endAt:new Date(fd.get('endAt')).toISOString(),reason:fd.get('reason')},h));}
function previousLeave(){const v=HR.data.employee.leaveUsedBeforeSystemByYear?.[HR.year]||{};formDialog('r29PreviousLeave','الإجازات المستخدمة قبل النظام',note('أدخل فقط الأيام غير المسجلة ضمن إجازات الموظف الحالية، حتى لا تُحسب مرتين. هذا استخدام إضافي للسنة المختارة، وليس رصيداً مرحّلاً.')+field('السنة','year',HR.year,'number','required min="1900" max="2199"')+field('الأيام المستخدمة سابقاً غير المسجلة','days',v.days??0,'number','required min="0" max="366" step="0.01"')+field('آخر تاريخ يشمله هذا الاستخدام','throughDate',v.throughDate||HR.data.today,'date','required max="'+HR.data.today+'"')+area('سبب الإدخال / المرجع','reason',v.reason||'','required minlength="3" maxlength="2000"'),(fd,f,h)=>mutate({action:'previous-leave',year:Number(fd.get('year')),days:Number(fd.get('days')),throughDate:fd.get('throughDate'),reason:fd.get('reason')},h));}
function criteriaForm(){const t=HR.data.criteria;formDialog('r29Criteria','معايير المسمى · '+(HR.data.employee.jobTitle||''),note('التعديل يطبق على التقييمات الجديدة لهذا المسمى فقط. المعايير الخمسة السابقة تبقى محفوظة داخل كل تقييم قديم.')+Array.from({length:5},(_,i)=>field('المعيار ('+(i+1)+')','criterion'+i,t.labels?.[i]||'','text','required maxlength="150"')).join(''),(fd,f,h)=>mutate({action:'criteria',labels:Array.from({length:5},(_,i)=>fd.get('criterion'+i)),templateVersion:t._version},h));}
function evaluateForm(){const t=HR.data.criteria;const d=formDialog('r29Evaluation','تقييم الموظف · '+HR.data.employee.name,field('تاريخ التقييم','date',HR.data.today,'date','required max="'+HR.data.today+'"')+t.labels.map((name,i)=>`<div class="r29-criteria"><span>${E(name)}</span><label><span class="r29-muted"><span data-mosh-language-label="From 100"><span data-mosh-arabic-source>من 100</span></span></span><input type="number" name="score${i}" min="0" max="100" step="0.01" required></label></div>`).join('')+'<div class="r29-score"><span data-mosh-language-label="Result"><span data-mosh-arabic-source>النتيجة</span></span> <b data-r29-score>—</b> / 100</div>'+area('ملاحظة التقييم','note','','maxlength="5000"'),(fd,f,h)=>{const scores=t.labels.map((_,i)=>fd.get('score'+i));MoshR29Model.score(t.labels,scores);return mutate({action:'evaluate',templateVersion:t._version,scores:scores.map(Number),date:fd.get('date'),note:fd.get('note')},h);});d.addEventListener('input',()=>{try{$('[data-r29-score]',d).textContent=MoshR29Model.score(t.labels,t.labels.map((_,i)=>$('[name=score'+i+']',d).value));}catch(_){$('[data-r29-score]',d).textContent='—';}});}
function careerForm(){const p=HR.data.employee;formDialog('r29Career','تغيير وظيفي بتاريخ سريان',note('إعادة التوظيف لا تنشئ موظفاً جديداً. تحفظ فترة خدمته السابقة ثم يبدأ تاريخ الخدمة الجديد عند سريان القرار.')+`<div class="r29-grid">${select('نوع الإجراء','type',[['transfer','نقل بين الأقسام'],['promotion','ترقية / تغيير مسمى'],['rehire','إعادة توظيف']])}${field('تاريخ السريان','effectiveDate',HR.data.today,'date','required')}${select('القسم بعد التغيير','department',departments(),staffProfileDepartmentKey(p.department),'required')}${field('المسمى بعد التغيير','jobTitle',p.jobTitle,'text','required maxlength="200"')}${area('سبب القرار','reason','','required minlength="3" maxlength="2000"')}</div>`,(fd,f,h)=>mutate({action:'career',...Object.fromEntries(fd)},h));}
async function uploadFile(file,holder,kind='hr-document'){
 if(!(file instanceof File)||!file.size)throw new Error('اختر ملفاً صالحاً.');if(file.size>25*1024*1024)throw new Error('حجم الملف يتجاوز 25 ميغابايت.');
 const signature=[file.name,file.size,file.lastModified,file.type].join('|');
 if(holder.upload&&holder.upload.signature!==signature&&holder.pending)throw new Error('تحقق من نتيجة الحفظ السابق قبل تغيير المرفق.');
 if(!holder.upload||holder.upload.signature!==signature)holder.upload={signature,key:'R29-'+uid(),complete:false};
 const attempt=holder.upload;if(attempt.complete)return attempt.key;
 try{await api().upload({key:attempt.key,kind,name:file.name,type:file.type,size:file.size,blob:file});attempt.complete=true;return attempt.key;}
 catch(e){if(e.status===409){const meta=await api().request('/files/'+enc(attempt.key));if(meta.name===file.name&&Number(meta.size)===file.size){attempt.complete=true;return attempt.key;}}throw e;}
}
function contractScan(id){formDialog('r29ContractScan','أرشفة العقد مع النسخة الموقعة',note('تحقق من توقيع الطرفين. يحتفظ النظام بالأصل ويربط النسخة الموقعة به، ولا يسمح باستبدال هذه النسخة بعد أرشفتها.')+'<label><span data-mosh-language-label="Contract file signed"><span data-mosh-arabic-source>ملف العقد الموقّع</span></span><input type="file" name="scan" accept="application/pdf,image/png,image/jpeg,image/webp" required></label><label><span><input type="checkbox" name="bothPartiesSigned" required> <span data-mosh-language-label="I assure you, the copy is signed by the parties"><span data-mosh-arabic-source>أؤكد أن النسخة موقعة من الطرفين</span></span></span></label>',async(fd,f,h)=>{const key=await uploadFile(fd.get('scan'),h,'hr-contract');return mutate({action:'contract-scan',contractId:id,key,bothPartiesSigned:true},h);},null,'حفظ النسخة وأرشفة العقد');}
function certificateForm(){const p=HR.data.employee;formDialog('r29Certificate','إصدار شهادة رسمية',note('يلزم ختم موش المعتمد من الإدارة. اكتب اسم الموظف والمسمى واسم الشركة باللغة المختارة؛ لا تُترجم الأسماء تلقائياً.')+`<div class="r29-grid">${select('النوع','kind',[['experience','شهادة خبرة'],['service','شهادة خدمة'],['salary','شهادة راتب']])}${select('اللغة','language',[['ar','العربية'],['en','English']])}${field('اسم الموظف على الشهادة','employeeName',p.name,'text','required maxlength="200"')}${field('المسمى على الشهادة','jobTitle',p.jobTitle,'text','required maxlength="200"')}${field('اسم الشركة','company','موش غروب','text','required maxlength="200"')}${field('الجهة الموجهة إليها (اختياري)','recipient','','text','maxlength="200"')}${field('بداية الخدمة المشمولة','from',p.hireDate,'date','required max="'+HR.data.today+'"')}${field('نهاية الفترة — فارغ حتى الإصدار','to','','date','max="'+HR.data.today+'"')}${field('الراتب الشهري (شهادة الراتب فقط)','salary',p.salary||'','number','min="0" step="0.01"')}${select('العملة','currency',[['USD','USD'],['SYP','SYP'],['AED','AED'],['EUR','EUR']],p.currency||'USD')}${field('اسم المسؤول الموقّع وصفته','signatory','','text','required maxlength="200"')}<label><span data-mosh-language-label="Certified signature picture — up to 1 MB"><span data-mosh-arabic-source>صورة التوقيع المعتمد — حتى 1 MB</span></span><input type="file" name="signature" accept="image/png,image/jpeg,image/webp" required></label>${area('ملاحظات تظهر على الشهادة','notes','','maxlength="3000"')}</div>`,async(fd,f,h)=>{const file=fd.get('signature');if(file.size>1024*1024)throw new Error('صورة التوقيع يجب ألا تتجاوز 1 ميغابايت.');const signatureKey=await uploadFile(file,h,'hr-signature');const v=Object.fromEntries(fd);delete v.signature;if(!v.salary)delete v.salary;if(!v.to)v.to=null;return mutate({action:'certificate',...v,signatureKey},h);},async x=>{if(x.issuedCertificateId)await certificatePrint(x.issuedCertificateId);},'إصدار الشهادة وترقيمها');}
function settlementForm(){const p=HR.data.employee;const d=formDialog('r29Settlement','الفروقات والتسوية النهائية',note('الفروقات الموجبة تدخل تلقائياً في أول سجل ساعات راتب مستحق بعد اعتمادها. الدفعات لا تعني صرفاً نقدياً مؤكداً. لن تُحتسب نهاية الخدمة بمعادلة قانونية غير محددة.')+`<div class="r29-grid">${select('نوع الإجراء','kind',[['salary_difference','فرق راتب بأثر رجعي'],['settlement','تسوية / مخالصة'],['end_of_service','نهاية خدمة']])}${select('العملة','currency',[['USD','USD'],['SYP','SYP'],['AED','AED'],['EUR','EUR']],p.currency||'USD')}${field('مرجع فريد — قرار أو عقد','reference','','text','required maxlength="200"')}${field('أول شهر لتطبيق التسوية','period',HR.data.today.slice(0,7),'month','required')}${field('عدد الأقساط','installments',1,'number','required min="1" max="60"')}${area('سبب وأساس الحساب المعتمد','reason','','required minlength="3" maxlength="4000"')}</div><div data-r29-retro class="r29-grid">${field('الراتب الشهري السابق','oldSalary',p.salary||'','number','min="0" step="0.01"')}${field('الراتب الشهري الجديد','newSalary','','number','min="0" step="0.01"')}${field('من تاريخ السريان','from',p.hireDate,'date')}${field('حتى تاريخ','to',HR.data.today,'date','max="'+HR.data.today+'"')}${select('أساس الجزء من الشهر — اختيار HR','convention',[['','اختر أساس الاحتساب'],['actual','أيام الشهر الفعلية'],['thirty','أساس 30 يوماً']])}</div><div data-r29-settlement-lines hidden><h4><span data-mosh-language-label="Benefits and interruptions"><span data-mosh-arabic-source>الاستحقاقات والاستقطاعات</span></span></h4><div data-r29-lines></div>${B('إضافة بند','add-settlement-line')}</div><label><span data-mosh-language-label="A signed licence or proof (optional)"><span data-mosh-arabic-source>مخالصة موقعة أو إثبات (اختياري)</span></span><input type="file" name="receipt" accept="application/pdf,image/*"></label>`,async(fd,f,h)=>{const v=Object.fromEntries(fd);delete v.receipt;v.installments=Number(v.installments);if(v.kind==='salary_difference'){if(['oldSalary','newSalary','from','to','convention'].some(k=>v[k]===''))throw new Error('أكمل بيانات فرق الراتب وقاعدة تجزئة الشهر.');}else{for(const k of ['oldSalary','newSalary','from','to','convention'])delete v[k];v.lines=$$('[data-r29-line]',f).map(row=>({label:$('[name=lineLabel]',row).value,direction:$('[name=lineDirection]',row).value,amount:$('[name=lineAmount]',row).value}));}for(const k of ['lineLabel','lineDirection','lineAmount'])delete v[k];const file=fd.get('receipt');if(file?.size)v.receiptKey=await uploadFile(file,h,'hr-settlement');return mutate({action:'settlement',...v},h);});
 const add=()=>{const div=document.createElement('div');div.className='r29-grid r29-card';div.dataset.r29Line='';div.innerHTML=field('وصف البند','lineLabel','','text','maxlength="300"')+select('استحقاق / استقطاع','lineDirection',[['credit','استحقاق للموظف'],['debit','استقطاع على الموظف']])+field('القيمة','lineAmount','','number','min="0" step="0.01"')+'<button type="button" class="r29-btn"><span data-mosh-language-label="Remove line item"><span data-mosh-arabic-source>حذف البند</span></span></button>';div.querySelector('button').onclick=()=>div.remove();$('[data-r29-lines]',d).appendChild(div);};
 $('[data-r29="add-settlement-line"]',d).onclick=add;add();ui().markClean(d);$('[name=kind]',d).onchange=()=>{const retro=$('[name=kind]',d).value==='salary_difference';$('[data-r29-retro]',d).hidden=!retro;$('[data-r29-settlement-lines]',d).hidden=retro;};
}
function settlementReview(id,cancel=false){const s=HR.data.settlements.find(s=>s.id===id);if(!s)return;formDialog('r29SettlementReview','مراجعة التسوية · '+s.reference,'<div class="r29-note">'+prefixedCaption('صافي التسوية: ','Net Settlement: ',money(s.amountMinor,s.currency))+'</div>'+select('القرار','decision',cancel?[['cancel','إلغاء قبل الاستخدام']]:[['approve','اعتماد الموارد البشرية'],['reject','رفض التسوية']])+(cancel?'':field('عدد الأقساط عند الاعتماد','installments',s.installments.length||1,'number','min="1" max="60" required')+field('أول شهر تطبيق','period',s.installments[0]?.period||HR.data.today.slice(0,7),'month','required'))+area('ملاحظة القرار','note','','required minlength="3" maxlength="2000"'),(fd,f,h)=>mutate({action:'settlement-decision',settlementId:id,settlementVersion:s._version,decision:fd.get('decision'),note:fd.get('note'),...(cancel?{}:{installments:Number(fd.get('installments')),period:fd.get('period')})},h));}
async function viewBlob(blob,name='وثيقة',type=''){
 if(!(blob instanceof Blob))throw new Error('ملف المعاينة غير صالح.');const mime=type||blob.type,url=URL.createObjectURL(blob),safeImage=/^image\/(png|jpeg|webp|gif|bmp)$/.test(mime),pdf=mime==='application/pdf';
 const d=dialog('r29File','معاينة · '+name,`<div class="r29-actions">${safeImage||pdf?B('تكبير +','zoom-in')+B('تصغير −','zoom-out')+B('100%','zoom-reset'):''}${B('تحميل الأصل','blob-download')}</div><p class="r29-muted">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((pdf)?(window.MoshLanguage.uiCaption('معاينة PDF تعتمد على عارض المتصفح. التنقل والطباعة متاحان ضمن العارض.',"PDF preview uses the browser viewer. You can navigate and print from there.")):(((safeImage)?(window.MoshLanguage.uiCaption('استخدم التكبير والتمرير للاطلاع دون تغيير الملف الأصلي.',"Use zoom and scroll to view the document. Your changes apply to the preview.")):(window.MoshLanguage.uiCaption('لا تتوفر معاينة آمنة لهذا النوع؛ حمّل الأصل لفتحه ببرنامجه.',"Preview is unavailable for this file type. Download the original to open it.")))))):(pdf?'معاينة PDF تعتمد على عارض المتصفح. التنقل والطباعة متاحان ضمن العارض.':safeImage?'استخدم التكبير والتمرير للاطلاع دون تغيير الملف الأصلي.':'لا تتوفر معاينة آمنة لهذا النوع؛ حمّل الأصل لفتحه ببرنامجه.'))}</p><div class="r29-viewer">${safeImage?'<img alt="'+E(name)+'">':pdf?'<iframe title="'+E(name)+'"></iframe>':empty('نوع الملف لا يدعم المعاينة داخل موش.')}</div>`);
 let zoom=1;const img=$('img',d),frame=$('iframe',d);if(img){img.onload=()=>{img.style.width=Math.min(img.naturalWidth,$('.r29-viewer',d).clientWidth-40)+'px';img.dataset.base=String(parseFloat(img.style.width));};img.src=url;}if(frame)frame.src=url+'#zoom=100';
 const apply=()=>{if(img)img.style.width=Number(img.dataset.base||600)*zoom+'px';if(frame)frame.src=url+'#zoom='+Math.round(100*zoom);};
 $('[data-r29="zoom-in"]',d)?.addEventListener('click',()=>{zoom=Math.min(4,zoom+.25);apply();});$('[data-r29="zoom-out"]',d)?.addEventListener('click',()=>{zoom=Math.max(.25,zoom-.25);apply();});$('[data-r29="zoom-reset"]',d)?.addEventListener('click',()=>{zoom=1;apply();});$('[data-r29="blob-download"]',d).onclick=()=>downloadUrl(url,name);
 d.addEventListener('close',()=>{if(img)img.src='';if(frame)frame.src='about:blank';URL.revokeObjectURL(url);},{once:true});return d;
}
function downloadUrl(url,name){const a=document.createElement('a');a.href=url;a.download=name||'attachment';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();}
async function fileOpen(key,download=false){const who=owner(),f=await api().file(key);guard(who);if(download){const url=URL.createObjectURL(f.blob);downloadUrl(url,f.name);setTimeout(()=>URL.revokeObjectURL(url),10000);}else await viewBlob(f.blob,f.name,f.type||f.mime);}
async function settlementPrint(id){const who=owner(),blob=await api().request('/r29/settlements/'+enc(id)+'/print?lang='+(window.MoshLanguage?.locale() === 'en-GB' ? 'en' : 'ar'),{binary:true});guard(who);const html=await blob.text();guard(who);const d=dialog('r29SettlementPrint','بيان التسوية',note('هذا بيان حسابي من سجل الخادم. لا يثبت صرف المبلغ أو توقيع الموظف على المخالصة.')+'<iframe class="r29-cert-preview" title="بيان التسوية" sandbox="allow-same-origin allow-modals" data-mosh-language-attributes="{&quot;title&quot;:[&quot;بيان التسوية&quot;,&quot;Reconciliation Statement&quot;]}"></iframe><div class="r29-actions">'+B('طباعة البيان','certificate-browser-print')+'</div>');const f=$('iframe',d);f.srcdoc=html;$('[data-r29=certificate-browser-print]',d).onclick=()=>f.contentWindow.print();d.addEventListener('close',()=>{f.srcdoc='';},{once:true});}
async function certificatePrint(id){const who=owner(),blob=await api().request('/r29/certificates/'+enc(id)+'/print',{binary:true});guard(who);const html=await blob.text();guard(who);
 const d=dialog('r29CertificatePreview','معاينة الشهادة الصادرة',note('هذه النسخة من سجل الخادم، وليست مسودة. يظهر إلغاء الصلاحية بوضوح عند إلغاء الشهادة.')+'<iframe class="r29-cert-preview" title="الشهادة الرسمية" sandbox="allow-same-origin allow-modals" data-mosh-language-attributes="{&quot;title&quot;:[&quot;الشهادة الرسمية&quot;,&quot;Official certificate&quot;]}"></iframe><div class="r29-actions">'+B('طباعة / حفظ PDF','certificate-browser-print')+'</div>');const frame=$('iframe',d);frame.srcdoc=html;$('[data-r29="certificate-browser-print"]',d).onclick=()=>{frame.contentWindow.focus();frame.contentWindow.print();};d.addEventListener('close',()=>{frame.srcdoc='';},{once:true});
}
let thumbQueue=[],thumbRunning=0;const thumbCache=new Map();
function decorateThumbs(root=document){for(const el of $$('[data-r29-thumb]:not([data-r29-thumb-ready])',root)){el.dataset.r29ThumbReady='1';if(!el.dataset.r29Thumb)continue;const observe=()=>{thumbQueue.push({el,who:owner()});drainThumbs();};if('IntersectionObserver'in window){const io=new IntersectionObserver(items=>{if(items.some(i=>i.isIntersecting)){io.disconnect();observe();}});io.observe(el);}else observe();}}
async function drainThumbs(){while(thumbQueue.length&&thumbRunning<3){const job=thumbQueue.shift();if(!job.el.isConnected||!job.who||job.who!==owner())continue;thumbRunning++;(async()=>{try{const key=job.el.dataset.r29Thumb;let entry=thumbCache.get(key);if(!entry){const meta=await api().request('/files/'+enc(key));guard(job.who);if(!/^image\/(png|jpeg|webp|gif|bmp)$/.test(meta.type||meta.mime||''))return;if(meta.size>8*1024*1024)return;const blob=await api().request('/files/'+enc(key)+'/content',{binary:true});guard(job.who);const url=URL.createObjectURL(blob);thumbUrls.add(url);entry={url};if(thumbCache.size>=60){const first=thumbCache.keys().next().value;const old=thumbCache.get(first);URL.revokeObjectURL(old.url);thumbUrls.delete(old.url);thumbCache.delete(first);}thumbCache.set(key,entry);}if(job.el.isConnected){const img=document.createElement('img');img.src=entry.url;if(window.MoshLanguage)window.MoshLanguage.setAttribute(img,'alt','معاينة مصغّرة','Thumbnail preview');else img.alt='معاينة مصغّرة';job.el.replaceChildren(img);}}catch(_){/* Inaccessible thumbnails reveal no private file data. */}finally{thumbRunning--;drainThumbs();}})();}}
let customersState=null,customerTicket=0;
async function openCustomers(status='active'){customersState={who:owner(),status,q:'',page:1,data:null};dialog('r29Customers','متابعة أعمال العملاء',empty('جارٍ قراءة العملاء…'));await loadCustomers();}
async function loadCustomers(){const s=customersState;if(!s)return;const ticket=++customerTicket,d=$('#r29Customers');busy(d,true);try{const result=await api().request('/r29/customers?'+new URLSearchParams({status:s.status,q:s.q,page:s.page}));guard(s.who);if(customersState!==s||ticket!==customerTicket||!d.open)return;s.data=result;s.page=result.page;renderCustomers();}catch(e){fail(d,e);}finally{busy(d,false);}}
function renderCustomers(){const s=customersState,d=$('#r29Customers');if(!s?.data||!d?.open)return;const focus=$('[data-r29-customer-search]',d)===document.activeElement;const x=s.data;$('.r29',d).innerHTML=`<div class="r29-head"><div><h3><span data-mosh-language-label="Mush agents"><span data-mosh-arabic-source>عملاء موش</span></span></h3><p class="r29-muted"><span data-mosh-language-label="Follow-up of functions across sections only for consultation"><span data-mosh-arabic-source>متابعة المهام عبر الأقسام للاطلاع فقط</span></span></p></div><div class="r371-r29-customer-toolbar"><label class="r29-search"><span data-mosh-language-label="Searching name or phone"><span data-mosh-arabic-source>بحث بالاسم أو الهاتف</span></span><input type="search" data-r29-customer-search value="${E(s.q)}"></label><nav class="r29-nav"><button type="button" data-r29-customer-status="active" class="${s.status==='active'?'active':''}"><span data-mosh-language-label="Current customers"><span data-mosh-arabic-source>العملاء الحاليون</span></span></button><button type="button" data-r29-customer-status="archived" class="${s.status==='archived'?'active':''}"><span data-mosh-language-label="Former customers"><span data-mosh-arabic-source>عملاء سابقون</span></span></button></nav></div></div>${note('الترقيم المعروض تسلسلي ضمن نتائج البحث والصفحات، ولا يغير معرف العميل. الأرشفة يدوية وتحفظ الملف والمهام دون حذف.')}<div data-r29-error class="r29-error"></div>${table(['تسلسل','العميل','الهاتف','الإجراءات'],x.items.map(c=>`<tr><td>${c.ordinal}</td><td><strong>${E(MoshCustomerNames36.display(c))}</strong></td><td><bdi>${E(c.phone||'—')}</bdi></td><td><div class="r29-actions">${x.canTrackTasks!==false?B('متابعة الأعمال','customer-work',c.id):''}${x.canArchive?B(s.status==='active'?'تحويل لعميل سابق':'إعادة تفعيل العميل','customer-archive',c.id):''}${c.archiveHistory?.length?B('سجل الأرشفة','customer-history',c.id):''}</div></td></tr>`))}<div class="r29-actions"><button type="button" class="r29-btn" data-r29-page="${s.page-1}" ${s.page<=1?'disabled':''}><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button><span><span data-mosh-language-label="Page"><span data-mosh-arabic-source>صفحة</span></span> ${s.page} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${x.pages} · ${x.total} <span data-mosh-language-label="Customer"><span data-mosh-arabic-source>عميل</span></span></span><button type="button" class="r29-btn" data-r29-page="${s.page+1}" ${s.page>=x.pages?'disabled':''}><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button></div>`;
 if(focus)$('[data-r29-customer-search]',d)?.focus();let timer;$('[data-r29-customer-search]',d).addEventListener('input',e=>{clearTimeout(timer);s.q=e.target.value;s.page=1;timer=setTimeout(()=>loadCustomers(),350);});$$('[data-r29-customer-status]',d).forEach(b=>b.onclick=()=>{s.status=b.dataset.r29CustomerStatus;s.page=1;loadCustomers();});$$('[data-r29-page]',d).forEach(b=>b.onclick=()=>{s.page=Number(b.dataset.r29Page);loadCustomers();});
}
async function archiveCustomer(id){const s=customersState,c=s?.data.items.find(x=>x.id===id);if(!c)return;const archive=s.status==='active';formDialog('r29CustomerArchive',archive?'تحويل العميل إلى العملاء السابقين':'إعادة تفعيل العميل',note(c.name+' — يحتفظ النظام بنفس الملف ومعرفه وكل السجلات السابقة.')+area('سبب الإجراء','reason','','required minlength="3" maxlength="2000"'),(fd,f,h)=>commitWithState(h,'/r29/customers/'+enc(id)+'/archive',{_version:c._version,archive,reason:fd.get('reason')}),async()=>{await refreshAfterWrite();await loadCustomers();},archive?'أرشفة العميل دون حذف':'إعادة تفعيل نفس الملف');}
let taskView=null,taskListGeneration=0;
async function customerWork(id){const ticket=++taskListGeneration,who=owner(),d=dialog('r29TaskList','متابعة أعمال العميل',empty('جارٍ قراءة المهام عبر الأقسام…'));try{const x=await api().request('/r29/customers/'+enc(id)+'/work');guard(who);if(!d.open||ticket!==taskListGeneration)return;taskView={who,tasks:x.tasks,title:'أعمال '+x.customer.name,admin:false};renderTaskList();}catch(e){if(ticket===taskListGeneration&&d.open&&who===owner())fail(d,e);}}
async function adminTasks(){const ticket=++taskListGeneration,who=owner(),d=dialog('r29TaskList','مهام الإدارة',empty('جارٍ قراءة المهام المسندة لموظفي الإدارة…'));try{const x=await api().request('/r29/admin/tasks');guard(who);if(!d.open||ticket!==taskListGeneration)return;taskView={who,tasks:x.tasks,title:'مهام الإدارة',admin:true};renderTaskList();}catch(e){if(ticket===taskListGeneration&&d.open&&who===owner())fail(d,e);}}
function renderTaskList(){const s=taskView,d=$('#r29TaskList');if(!s||!d.open)return;const tasks=MoshR29Model.sortUrgent(s.tasks);$('.r29',d).innerHTML=`<div class="r29-head"><h3>${E(s.title)}</h3><span class="r29-pill">${window.MoshLanguage?.markup(tasks.length+' مهمة',tasks.length+(tasks.length===1?' task':' tasks'))??(tasks.length+' مهمة')}</span></div>${note(s.admin?'المهام المسندة إلى موظفي الإدارة، مع أولوية المستعجل. إدارة التنفيذ تفتح من نافذة المهمة الأصلية حسب صلاحياتك.':'هذا المسار للاطلاع فقط: لا يتيح إرسال رسالة أو تعديل أو اعتماد مهمة، حتى عند عرض مهام أقسام أخرى.')}<div class="r29-grid">${tasks.map(t=>`<article class="r29-card"><div class="r29-card-header"><strong>${E(t.title||t.name||'مهمة')}</strong>${MoshR29Model.urgent(t)?'<span class="r29-pill urgent"><span data-mosh-language-label="Urgent"><span data-mosh-arabic-source>مستعجلة</span></span></span>':''}</div><p class="r29-muted">${localCaption(pretty(t.department||''))} · ${E(t.assignee||t.employeeName||t.assigneeName||'')} · ${localCaption(label(t.status))}</p>${t.urgentReason?note('سبب الاستعجال: '+t.urgentReason):''}<div class="r29-actions">${B('تفاصيل ومحادثة ومرفقات','task-read',t.id)}${s.admin?B('فتح إدارة المهمة','task-original',t.id):''}</div></article>`).join('')||empty('لا توجد مهام مفتوحة ضمن هذا العرض.')}</div>`;}
function extractFiles(obj,seen=new Map(),depth=0){if(!obj||typeof obj!=='object'||depth>9)return [...seen.values()];let key=obj.key||obj.fileKey||obj.storageKey||obj.attachmentKey;if(typeof key==='string'&&(obj.name||obj.fileName||obj.attachmentName||obj.type||obj.mime||obj.attachmentKey)){const old=seen.get(key)||{};seen.set(key,{...old,key,name:obj.name||obj.fileName||obj.attachmentName||old.name||'مرفق',type:obj.mediaType||obj.type||obj.mime||old.type,...((obj.deletedAt||old.deletedAt)?{deletedAt:obj.deletedAt||old.deletedAt,deletedBy:obj.deletedBy||old.deletedBy,deletionReason:obj.deletionReason||old.deletionReason}:{})});}for(const v of Object.values(obj))if(v&&typeof v==='object')extractFiles(v,seen,depth+1);return [...seen.values()];}
function taskRead(id){const t=taskView?.tasks.find(t=>String(t.id)===String(id));if(!t)return;guard(taskView.who);const files=extractFiles(t),chats=t.workChat||t.comments||t.chat||t.messages||t.conversation||[],history=t.history||t.executionHistory||t.activityLog||t.events||[];
 dialog('r29TaskRead','اطلاع على المهمة · '+(t.title||t.name||''),note('للاطلاع فقط. جميع المعلومات أدناه من سجل المهمة المحفوظ على الخادم.')+`<div class="r29-summary-line"><span>${localCaption(pretty(t.department||''))}</span><span>${E(t.assigneeName||t.employeeName||t.assignee||'')}</span><span>${localCaption(label(t.status))}</span></div>${t.urgentReason?note('سبب الاستعجال: '+t.urgentReason):''}<h3><span data-mosh-language-label="Work details"><span data-mosh-arabic-source>تفاصيل العمل</span></span></h3><p>${E(t.description||t.details||t.notes||'لا يوجد وصف إضافي.')}</p><h3><span data-mosh-language-label="Conversation"><span data-mosh-arabic-source>المحادثة</span></span></h3>${window.MoshChat34?window.MoshChat34.readOnlyHtml(chats):Array.isArray(chats)&&chats.length?chats.map(c=>`<article class="r29-card"><div class="r29-muted">${E(c.by||c.author||c.userName||c.sender||'')} · ${E(stamp(c.at||c.time||c.createdAt))}</div><p>${E(c.text||c.message||c.body||c.note||'')}</p></article>`).join(''):empty('لا توجد رسائل محفوظة بهذا الحقل.')}<h3><span data-mosh-language-label="Attachments"><span data-mosh-arabic-source>المرفقات</span></span></h3><div class="r29-actions">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((files.map(f=>window.MoshChat34?window.MoshChat34.attachmentHtml(f):B(f.name,'file',f.key,false,false)).join(''))||(window.MoshLanguage.uiCaption('لا توجد مرفقات.',"There are no attachments.")))):(files.map(f=>window.MoshChat34?window.MoshChat34.attachmentHtml(f):B(f.name,'file',f.key,false,false)).join('')||'لا توجد مرفقات.'))}</div><h3><span data-mosh-language-label="Implementation record and procedures"><span data-mosh-arabic-source>سجل التنفيذ والإجراءات</span></span></h3>${history.length?readObject(history):empty('لا يوجد سجل إضافي بهذا الحقل.')}<details><summary><span data-mosh-language-label="The rest of the mission&#39;s statements kept"><span data-mosh-arabic-source>بقية بيانات المهمة المحفوظة</span></span></summary>${readObject(t,new Set(['comments','chat','messages','conversation','history','executionHistory','activityLog','events','_version']))}</details>`);
}
function readClockLocation(){
 if(!window.isSecureContext)throw new Error('البصمة الميدانية تحتاج فتح النظام عبر اتصال HTTPS للسماح بالموقع.');
 if(!navigator.geolocation)throw new Error('تحديد الموقع غير متاح في هذا المتصفح.');
 return new Promise((resolve,reject)=>{
  navigator.geolocation.getCurrentPosition(({coords})=>{
   const {latitude,longitude,accuracy}=coords;
   if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){
    reject(new Error('تعذّر قراءة موقع صالح للبصمة. أعد المحاولة.'));
    return;
   }
   resolve({latitude,longitude,...(Number.isFinite(accuracy)&&accuracy>=0?{accuracy}:{})});
  },error=>{
   const message=error.code===1?'اسمح للمتصفح بالوصول إلى موقعك ثم أعد الضغط على زر البصمة.':'تعذّر تحديد موقعك. تأكّد من تشغيل الموقع ثم أعد المحاولة.';
   reject(new Error(message));
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
 });
}
async function simpleMutation(payload,button){
 const holder=button._r29Holder||={pending:null};
 const d=button.closest('dialog'),profile=HR,data=profile?.data;
 if(d.getAttribute('aria-busy')==='true')return false;
 busy(d,true);
 try{
  if(payload.action==='clock'&&data?.capabilities.fieldClockLocation){
   guard(profile.who);
   const location=holder.pending?.body.location??await readClockLocation();
   if(!d.open||!d.isConnected||HR!==profile||profile.data!==data||owner()!==profile.who)return false;
   payload={...payload,location};
  }
  await mutate(payload,holder);
  if(payload.action==='clock'){
   await window.MoshWorkdesk50?.loadReport?.(undefined,true);
   window.MoshPresenceHeader20?.refresh?.();
  }
  ui().toast('تم الحفظ على الخادم.');
  return true;
 }catch(e){
  if(d.open&&d.isConnected)fail(d,e);
  return false;
 }finally{busy(d,false);}
}
function legacyProfile(id,documents=false){
 const previous=HR;
 ui().close('r29HR',true);
 if(typeof window.openStaffEmployeeForm!=='function'){ui().toast('افتح ملف الموظف من دليل الموارد البشرية.');return;}
 window.openStaffEmployeeForm(id);
 if(previous&&hrProfileNavigation())window.MoshPrevious09?.restoreHrDialog?.(()=>openHR(previous.id,previous.tab));
 if(documents)setTimeout(()=>window.switchHrEmployeeTab?.('documents'),60);
}
async function handle(action,id,b){
 if(action==='hr'||action==='team-hr')return openHR(id||'');if(action==='own-clock')return openHR('','clock');if(action==='new-draft')return newDraft();if(action==='hr-refresh')return loadEmployee();
 if(action==='employee-number')return employeeNumberForm(id,b);
 if(action==='profile-edit')return profileEdit();if(action==='schedule')return scheduleForm();if(action==='clock')return simpleMutation({action:'clock',kind:id},b);if(action==='attendance-correct')return correction(id);if(action==='previous-leave')return previousLeave();if(action==='criteria')return criteriaForm();if(action==='evaluate')return evaluateForm();if(action==='career')return careerForm();if(action==='contract-scan')return contractScan(id);if(action==='certificate')return certificateForm();if(action==='certificate-print')return certificatePrint(id);if(action==='settlement')return settlementForm();if(action==='settlement-print')return settlementPrint(id);if(action==='settlement-review')return settlementReview(id);if(action==='settlement-cancel')return settlementReview(id,true);
 if(action==='career-cancel'){const why=await reason('إلغاء التغيير المستقبلي');if(why!==null)return simpleMutation({action:'career-cancel',eventId:id,reason:why},b);}
 if(action==='certificate-revoke'){const why=await reason('سبب إلغاء صلاحية الشهادة');const c=HR.data.certificates.find(c=>c.id===id);if(why!==null&&c)return simpleMutation({action:'certificate-revoke',certificateId:id,certificateVersion:c._version,reason:why},b);}
 if(action==='ack-alert'){const alert=HR.index.alerts.find(x=>x.id===id);if(!alert)return;if(await simpleMutation({action:'ack-alert',alertId:id},b)){HR.index.alerts=HR.index.alerts.filter(x=>x.id!==id);renderHR();}}
 if(action==='legacy-profile'||action==='legacy-documents')return legacyProfile(id,action==='legacy-documents');
 if(action==='print-document')return printDocument(()=>api().file(id));
 if(action==='file'||action==='download')return fileOpen(id,action==='download');if(action==='customers')return openCustomers();if(action==='customer-work')return customerWork(id);if(action==='customer-archive')return archiveCustomer(id);if(action==='admin-tasks')return adminTasks();if(action==='task-read')return taskRead(id);
 if(action==='customer-history'){const c=customersState?.data.items.find(c=>c.id===id);if(c)dialog('r29CustomerHistory','سجل أرشفة · '+c.name,readObject(c.archiveHistory));}
 if(action==='task-original'){
  if(!taskView?.admin)return;guard(taskView.who);
  const t=taskView.tasks.find(t=>String(t.id)===String(id));if(!t)return;
  if(!window.MoshAuth37?.canModule?.('tasks','view')&&window.MoshAuth37?.canOpenTasksSection?.()!==true){ui().toast('فتح إدارة المهمة يحتاج صلاحية صفحة المهمات. يبقى الاطلاع متاحاً من تفاصيل المهمة.');return;}
  // Do not close the source dialog on a denied route or a missing task record.
  if(!(state.salesTasks||[]).some(x=>String(x.id)===String(id))){
   const who=owner(),ticket=taskListGeneration;const record=await api().request('/tasks/'+enc(id));guard(who);
   if(ticket!==taskListGeneration||!$('#r29TaskList')?.open)return;
   if(!record||String(record.id)!==String(id))throw new Error('تعذر قراءة المهمة من الخادم.');
   api().acceptServerChanges([{resource:'tasks',id:String(record.id),data:record}],who);
  }
  if(await window.MoshPages.openTaskDetail()===false||!$('#tasksApp')?.classList.contains('active'))return;
  ui().close('r29TaskList',true);
  await openTaskDetailsFromAll(id,{returnTo:'adminTasks'});
 }
}
document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-r29]');if(!b||b.disabled)return;const action=b.dataset.r29;if(['reason-ok','zoom-in','zoom-out','zoom-reset','blob-download','certificate-browser-print','add-settlement-line'].includes(action))return;ev.preventDefault();handle(action,b.dataset.id||'',b).catch(e=>{const d=b.closest('dialog');if(d)fail(d,e);else ui().toast(e?.message||String(e));});});
function appendToolbar(container,id,html){if(!container||document.getElementById(id))return;const node=document.createElement('div');node.id=id;node.className='r29-inlinebar';node.innerHTML=html;container.prepend(node);}
const navIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>';
function sectionEntry(parent,id,text,action,className='',before=null){
 if(!parent)return;
 let button=document.getElementById(id);
 if(button&&button.parentElement!==parent){button.remove();button=null;}
 if(!button){button=document.createElement('button');button.type='button';button.id=id;button.className='r30-section-entry '+className;button.dataset.r29=action;button.innerHTML=navIcon+'<span>'+E(text)+'</span>';button.title=text;parent.insertBefore(button,before);}
 return button;
}
function displayDepartmentLabels(){
 // Only display-only labels/options. Never touch record values, free text, IDs or app routes.
 const aliases={'اللوجستيات':'الخدمات الإدارية','قسم اللوجستيات':'قسم الخدمات الإدارية','لوحة اللوجستيات':'لوحة الخدمات الإدارية'};
 for(const el of $$('.nav-label,.o18-rail-title b,#crumb b,[id^="m15Tabs_"] > span,h1,h2,h3,h4,select option')){
  if(el.children.length)continue;
  if(el.tagName==='OPTION'&&el.closest('#standaloneTaskDepartment, #staffDepartment, #h13EmployeeDepartment, #r29NewDraft [name=department], #r29ProfileEdit [name=department], #r29Career [name=department]'))continue;
  const next=aliases[el.textContent.trim()];if(!next)continue;
  if(el.tagName==='OPTION'&&!el.hasAttribute('value'))el.value=el.textContent;
  if(el.tagName==='OPTION'){el.textContent=next;if(window.MoshLanguage)window.MoshLanguage.setAttribute(el,'label',next);}else if(window.MoshLanguage)window.MoshLanguage.setText(el,next);else el.textContent=next;
 }
 for(const el of $$('#appSidebar a[onclick]')){if(/goApp\(\s*['"]logistics['"]/.test(el.getAttribute('onclick')||'')){if(window.MoshLanguage)window.MoshLanguage.setAttribute(el,'title','قسم الخدمات الإدارية','Administrative Services');else el.title='قسم الخدمات الإدارية';(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(el,'aria-label',window.MoshLanguage.uiCaption('قسم الخدمات الإدارية',"Administrative Services")):(el.setAttribute('aria-label','قسم الخدمات الإدارية')));}}
 const rail=$('#o18Rail_logistics');if(rail&&rail.getAttribute('aria-label')!=='خدمات القسم الإداري')(window.MoshLanguage?window.MoshLanguage.writeUiAttribute(rail,'aria-label',window.MoshLanguage.uiCaption('خدمات القسم الإداري',"Administrative Department services")):(rail.setAttribute('aria-label','خدمات القسم الإداري')));
}
let decorateTimer=0;
function decorate(){if(decorateTimer)return;decorateTimer=setTimeout(()=>{decorateTimer=0;if(!owner()||!ui())return;
 const hr=$('#staffWorkflowConfig');if(hr&&isHr())appendToolbar(hr,'r29HRBar',B('المسودات والدوام والتقييمات والشهادات','hr','',true)+B('موظف جديد كمسودة','new-draft'));
 const shell=$('.hr-profile-shell');if(shell&&!$('#r29ProfileBar')){let id='';try{id=typeof hrStaffEditingId!=='undefined'?String(hrStaffEditingId||''):'';}catch(_){}if(id)appendToolbar(shell,'r29ProfileBar',B('الدوام والإجازات والتقييم والعقود','hr',id));}
 const canMarketing=whoAmI().isRoot||window.MoshAuth37?.canModule?.('marketing','view',whoAmI());
 const marketing=$('#marketingExecV33 .mk33-rail-nav');
 if(canMarketing&&marketing)sectionEntry(marketing,'r29ClientNav','متابعة أعمال العملاء','customers','',marketing.querySelector('.sep'));
 else $('#r29ClientNav')?.remove();
 const hrnav=$('#hrProNav');
 if(isHr()&&hrnav)sectionEntry(hrnav,'r29TeamNav','ملفات الموظفين المتقدمة','team-hr','',hrnav.querySelector('[data-h13-view="requests"]'));
 else $('#r29TeamNav')?.remove();
 // Other department managers use their existing «أدوات المدير» menu, with server-scoped records.
 window.MoshPurchasing24?.sync?.();
 const current=$('#staffEmploymentStatus');if(current&&!current.querySelector('option[value=draft]'))current.add((window.MoshLanguage?window.MoshLanguage.markUiOption(new Option('مسودة غير مفعّلة','draft'),"Inactive Draft"):(new Option('مسودة غير مفعّلة','draft'))));
 displayDepartmentLabels();decorateThumbs(document);
 },70);}
const priorFilter=window.filterAndPageAppList;if(typeof priorFilter==='function')window.filterAndPageAppList=function(key,rows,...args){const taskList=Array.isArray(rows)&&rows.length&&rows.some(r=>r&&('employeeState'in r||'assigneeId'in r)&&('department'in r));return priorFilter.call(this,key,taskList?MoshR29Model.sortUrgent(rows):rows,...args);};
const priorStatus=window.staffStatusLabel;if(typeof priorStatus==='function')window.staffStatusLabel=function(p){if(p?.employmentStatus==='draft')return'مسودة';return priorStatus.apply(this,arguments);};
function cleanup(){
 for(const [tab,release] of printTabs){tab.close();release();}
 clearTimeout(decorateTimer);decorateTimer=0;hrTicket++;customerTicket++;HR=null;customersState=null;taskView=null;thumbQueue=[];thumbCache.clear();for(const u of thumbUrls)URL.revokeObjectURL(u);thumbUrls.clear();$$('dialog[id^=r29]').forEach(d=>{ui()?.close(d.id,true);d.remove();});$('#r29ClientNav')?.remove();$('#r29TeamNav')?.remove();$$('#r29HRBar,#r29ProfileBar').forEach(e=>e.remove());}
window.MoshR29={openHR,openCustomers,adminTasks,returnToAdminTasks:()=>openAppWith('admin',adminTasks),reason,viewBlob,printDocument,documentPrintType,isHr,pretty,version:'R30',commitWithState,syncNavigation:decorate};
['mosh:ui-ready','mosh:refreshed','mosh:r19-change'].forEach(e=>document.addEventListener(e,decorate));['mosh:session-expired','mosh:logout-complete'].forEach(e=>document.addEventListener(e,cleanup));
new MutationObserver(m=>{if(m.some(x=>[...x.addedNodes].some(n=>n.nodeType===1&&!n.closest?.('dialog[id^=r29]'))))decorate();}).observe(document.body,{childList:true,subtree:true});decorate();
})();
