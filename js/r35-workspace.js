/* R35 employee workspace; authenticated records and original actions, no mock storage. */
(()=>{'use strict';
 const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
 const icon=(kind)=>({eye:'<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',sort:'<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14m-4-4 4 4 4-4M16 19V5m-4 4 4-4 4 4" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'})[kind];
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
 const uiNode=(tag,cls,text,translation)=>{const el=node(tag,cls,text);window.MoshLanguage?.setText(el,text,translation);return el};
 const attr=(el,name,text,translation)=>{if(window.MoshLanguage?.setAttribute)window.MoshLanguage.setAttribute(el,name,text,translation);else el.setAttribute(name,text)};
 const btn=(cls,text,fn)=>{const b=node('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b};
 const setText=(el,text)=>{if(el&&el.textContent!==String(text))el.textContent=String(text)};
 let pending=0,sortMode=0,selected='',returnFocus=null,menu=null,opener=null,density='compact',phase='enhanced',lastChipKey='';
 const initial=n=>String(n||'').trim().split(/[\s—]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join(' ');
 const profiles=()=>{try{return state.staffProfiles||[]}catch{return[]}};
 const statusOf=p=>typeof window.staffEmploymentStatus==='function'?window.staffEmploymentStatus(p):(['draft','active','inactive','resigned'].includes(p?.employmentStatus)?p.employmentStatus:(p?.active===false?'inactive':'active')); 
 function enqueue(){if(!pending)pending=requestAnimationFrame(decorate)}
 function setFilter(id,value){const e=document.getElementById(id);if(!e)return;e.value=value;e.dispatchEvent(new Event(e.tagName==='INPUT'?'input':'change',{bubbles:true}));enqueue()}
 function closeActions(focus=false){if(menu)menu.hidden=true;if(opener){opener.setAttribute('aria-expanded','false');if(focus&&opener.isConnected)opener.focus()}opener=null}
 function showActions(row,button){if(opener===button&&!menu?.hidden){closeActions(true);return}closeActions();if(!menu){menu=node('div','mp-only mp-action-menu');menu.setAttribute('role','menu');document.body.append(menu)}menu.replaceChildren();
  for(const action of $$('.mp-original-actions button',row)){if(!window.MoshGrouped35?.allowed(action))continue;const b=btn(action.classList.contains('m14-danger')?'mp-danger':'',action.textContent.trim(),()=>{closeActions();if(window.MoshGrouped35?.allowed(action))action.click()});b.setAttribute('role','menuitem');window.MoshLanguage?.setText(b,action.textContent.trim());menu.append(b)}
  const r=button.getBoundingClientRect();menu.hidden=false;menu.style.left=Math.max(8,Math.min(r.right-menu.offsetWidth,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(r.bottom+5,innerHeight-menu.offsetHeight-8))+'px';opener=button;button.setAttribute('aria-expanded','true');$('button',menu)?.focus();}
 function closePreview(focus=false){selected='';const p=$('#mpEmployeePreview');if(p)p.hidden=true;$('.mp-workspace')?.classList.remove('mp-has-preview');$$('.mp-selected').forEach(r=>r.classList.remove('mp-selected'));const s=$('#mpShade');if(s)s.hidden=true;if(focus&&returnFocus?.isConnected)returnFocus.focus();returnFocus=null;}
 function responsiveDrawer(){const p=$('#mpEmployeePreview');if(!p||p.hidden)return;const modal=innerWidth<=1150;p.setAttribute('role',modal?'dialog':'region');if(modal)p.setAttribute('aria-modal','true');else p.removeAttribute('aria-modal');let shade=$('#mpShade');if(!shade){shade=node('div','mp-only mp-shade');shade.id='mpShade';shade.hidden=true;document.body.append(shade)}shade.hidden=!modal;}
 function preview(row,button){const original=$('[data-h13="profile"]',row);if(!original||!window.MoshGrouped35?.allowed(original))return;const id=original.dataset.value,p=profiles().find(x=>String(x.id)===id);if(!p)return;let panel=$('#mpEmployeePreview');if(!panel)return;selected=id;returnFocus=button;panel.replaceChildren();panel.hidden=false;attr(panel,'aria-label','معاينة الموظف '+p.name,'Employee Preview: '+p.name);
  $('.mp-workspace')?.classList.add('mp-has-preview');$$('#h13EmployeeRows tbody tr').forEach(r=>r.classList.toggle('mp-selected',r===row));
  const h=node('div','mp-preview-head');h.append(uiNode('span','','معاينة سريعة'),btn('mp-x','×',()=>closePreview(true)));attr($('button',h),'aria-label','إغلاق معاينة الموظف');panel.append(h);
  const identity=node('div','mp-identity'),avatar=node('div','mp-avatar',initial(p.name));avatar.dataset.r14StaffId=String(p.id);const meta=node('p');const rawDepartment=p.department||'';const translated=rawDepartment?(window.MoshHR13?.departmentTranslation(rawDepartment)??rawDepartment):undefined;meta.append(p.jobTitle?document.createTextNode(p.jobTitle):uiNode('span','','غير محدد'),document.createTextNode(' · '),uiNode('span','',rawDepartment||'غير محدد',rawDepartment&&translated===rawDepartment?'':translated));identity.append(avatar,node('h3','',p.name),meta);const badge=node('span','mp-badge');badge.append(node('i'),uiNode('span','',statusOf(p)==='active'?'نشط':statusOf(p)==='draft'?'مسودة':statusOf(p)==='resigned'?'منتهي الخدمة':'غير نشط'));identity.append(badge);panel.append(identity);
  const fields=node('dl','mp-fields'),direct=getStaffDirectManagerName(p);for(const [label,value] of [['الرقم الوظيفي',p.employeeNo],['المدير المباشر',direct],['تاريخ الانضمام',p.hireDate],['نوع الدوام',p.employmentType],['موقع العمل',p.branch]]){const f=node('div','mp-field');f.append(uiNode('dt','',label),value?(label==='نوع الدوام'&&['دوام كامل','دوام جزئي','متعاون'].includes(value)?uiNode('dd','',value):node('dd','',value)):uiNode('dd','','غير مسجل'));fields.append(f)}panel.append(fields);
  const f=node('div','mp-preview-foot');f.append(uiNode('span','','معاينة للبيانات المتاحة لحسابك. الإجراءات الكاملة ضمن ملف الموظف.'));f.append(btn('h13-btn','فتح ملف الموظف ←',()=>{const current=$$('[data-h13="profile"]',$('#h13EmployeeRows')).find(x=>x.dataset.value===id);closePreview();(window.MoshGrouped35?.allowed(current||original)&&(current||original).click())}));window.MoshLanguage?.setText($('button',f),'فتح ملف الموظف ←');panel.append(f);responsiveDrawer();if(innerWidth<=1150)$('button',panel)?.focus();}
 function refreshChips(){const holder=$('.mp-active-filters');if(!holder)return;const s=$('#h13EmployeeSearch'),d=$('#h13EmployeeDepartment'),t=$('#h13EmployeeStatus');if(!s||!d||!t)return;const department=d.selectedOptions[0]?.textContent||'';const key=JSON.stringify([s.value,d.value,t.value,department]);if(holder.dataset.key===key)return;holder.dataset.key=key;holder.replaceChildren();
  if(s.value.trim()){const value=s.value.trim(),chip=btn('mp-filter-chip','بحث: '+value+' ×',()=>setFilter(s.id,''));window.MoshLanguage?.setText(chip,'بحث: '+value+' ×','Search: '+value+' ×');holder.append(chip);}
  if(d.value!=='all'){const chip=btn('mp-filter-chip',department+' ×',()=>setFilter(d.id,'all'));const translated=window.MoshHR13?.departmentTranslation(d.value);if(translated&&translated!==d.value){const count=department.match(/ \([0-9]+\)$/)?.[0]||'';window.MoshLanguage?.setText(chip,department+' ×',translated+count+' ×');}holder.append(chip);}

  if(holder.childElementCount){const clear=btn('mp-filter-chip','مسح الفلاتر',()=>{setFilter(s.id,'');setFilter(d.id,'all');setFilter(t.id,'all')});window.MoshLanguage?.setText(clear,'مسح الفلاتر');holder.append(clear)}holder.hidden=holder.childElementCount===0;
 }
 function enhanceHR(){window.MoshDensity35?.decorate();const root=$('#hrProContent');if(!root||!root.closest('.view.active')||!$('#h13EmployeeRows',root))return;
  const statusSelect=$('#h13EmployeeStatus',root);if(statusSelect&&!statusSelect.querySelector('option[value="draft"]')){const option=node('option','','مسودة');option.value='draft';attr(option,'label','مسودة');statusSelect.append(option);}
  let wrap=$('.mp-workspace',root);if(!wrap){const rows=$('#h13EmployeeRows',root);wrap=node('div','mp-workspace');rows.before(wrap);wrap.append(rows);const panel=node('aside','mp-only mp-preview');panel.id='mpEmployeePreview';panel.hidden=true;panel.setAttribute('role','region');wrap.append(panel);const foot=node('div','mp-only mp-table-foot');foot.append(node('span','mp-result-note'),uiNode('span','','اختر «معاينة» لقراءة الملف دون مغادرة القائمة'));wrap.after(foot);}
  let stats=$('.mp-statusbar',root);if(!stats){stats=node('div','mp-only mp-statusbar');const list=node('div','mp-statuslist');attr(list,'aria-label','تصفية حالة الموظف');for(const [value,label] of [['all','كل الموظفين'],['draft','مسودة'],['active','نشط'],['inactive','غير نشط'],['resigned','منتهي الخدمة']]){const b=btn('mp-status','',()=>setFilter('h13EmployeeStatus',value));b.dataset.mpStatus=value;if(value==='active')b.append(node('i','mp-dot'));b.append(uiNode('span','',label),node('b','','0'));list.append(b)}
   const controls=node('div','mp-density');controls.append(uiNode('span','','كثافة العرض'));for(const [k,label] of [['compact','مضغوط'],['comfortable','مريح']]){const b=btn('',label,()=>setDensity(k));window.MoshLanguage?.setText(b,label);b.dataset.mpDensity=k;b.setAttribute('aria-pressed',String(k===density));controls.append(b)}stats.append(list,controls);$('.h13-tabs',root).after(stats);
  }
  const data=profiles(),current=$('#h13EmployeeStatus')?.value;$$('[data-mp-status]',stats).forEach(b=>{const v=b.dataset.mpStatus,count=data.filter(p=>v==='all'||statusOf(p)===v).length;setText($('b',b),count);b.setAttribute('aria-pressed',String(v===current))});
  if(!$('.mp-active-filters',root)){const chips=node('div','mp-only mp-active-filters');attr(chips,'aria-label','الفلاتر الحالية');wrap.before(chips)}refreshChips();
  const table=$('#h13EmployeeRows table');if(!table)return;const nameHead=$('thead tr',table)?.cells[1];if(nameHead&&!$('.mp-sort',nameHead)){nameHead.textContent='';nameHead.setAttribute('aria-sort','none');const b=btn('mp-sort','',()=>{sortMode=(sortMode+1)%3;enqueue()});b.append(uiNode('span','','الموظف'));b.insertAdjacentHTML('beforeend',icon('sort'));attr(b,'aria-label','ترتيب الموظفين حسب الاسم');nameHead.append(b)}
  const rows=$$('tbody tr',table).filter(r=>$('[data-h13="profile"]',r));for(const row of rows){const person=$('.mv-person',row);if(person&&!$('.mp-avatar',person)){const b=$('b',person),s=$('small',person);const text=node('span','mp-person-text');if(b)text.append(b);if(s)text.append(s);const avatar=node('span','mp-only mp-avatar',initial(b?.textContent));avatar.dataset.r14StaffId=$('[data-h13="profile"]',row)?.dataset.value||'';person.append(avatar,text)}
   const cell=row.cells[row.cells.length-1];if(!$('.mp-original-actions',cell)){const holder=node('span','mp-original-actions');[...cell.children].forEach(b=>holder.append(b));cell.append(holder);const peek=btn('mp-only mp-peek','',()=>preview(row,peek));peek.innerHTML=icon('eye');peek.append(uiNode('span','','معاينة'));const employeeName=$('.mv-person b',row)?.textContent;attr(peek,'aria-label','معاينة '+(employeeName||'الموظف'),employeeName?'Preview '+employeeName:'Preview Employee');const more=btn('mp-only h13-btn mp-more','⋯',()=>showActions(row,more));attr(more,'aria-label','إجراءات الموظف');more.setAttribute('aria-haspopup','menu');more.setAttribute('aria-expanded','false');cell.append(peek,more)}
   const canPeek=window.MoshGrouped35?.allowed($('[data-h13="profile"]',row));$('.mp-peek',cell).hidden=!canPeek;$('.mp-more',cell).hidden=!$$('.mp-original-actions button',cell).some(b=>window.MoshGrouped35?.allowed(b));row.dataset.mpEmployee=$('[data-h13="profile"]',row)?.dataset.value||'';row.classList.toggle('mp-selected',row.dataset.mpEmployee===selected);if(!row.dataset.mpOriginalOrder)row.dataset.mpOriginalOrder=String(rows.indexOf(row)+1);
  }
  const sorted=rows.slice().sort((a,b)=>sortMode?sortMode*0+(sortMode===1?1:-1)*String($('.mv-person b',a)?.textContent).localeCompare(String($('.mv-person b',b)?.textContent),'ar'):Number(a.dataset.mpOriginalOrder)-Number(b.dataset.mpOriginalOrder));
  if(sorted.some((r,i)=>r!==rows[i])){const fragment=document.createDocumentFragment();sorted.forEach(r=>fragment.append(r));$('tbody',table).append(fragment)}
  sorted.forEach((r,i)=>setText($('.mv-serial',r),i+1));nameHead?.setAttribute('aria-sort',sortMode===0?'none':sortMode===1?'ascending':'descending');const resultNote=$('.mp-result-note',root),sourceNote=rows.length+' نتيجة ظاهرة من '+data.length+' موظف';if(window.MoshLanguage)window.MoshLanguage.setText(resultNote,sourceNote,'Showing '+rows.length+' of '+data.length+' employees');else setText(resultNote,sourceNote);
  if(selected&&!rows.some(r=>r.dataset.mpEmployee===selected))closePreview();
 }
function enhanceTask(){
 for(const info of $$('.pv-task-info')){
  const grid=$('.field-grid',info),inner=$('.pv-task-inner',info);if(!grid||!inner)continue;
  const date=$('input[id^="taskEditDueDate_"]',info),dateField=date?.closest('.field');
  const widget=$('.r34-deadline',info);
  if(widget&&dateField){widget.dataset.r35For=date.id;let method=$('.pv-deadline-method,.mp-deadline-field',grid);if(!method){method=node('div','field mp-deadline-field');method.append(uiNode('label','','تحديد موعد التسليم'));dateField.before(method)}method.classList.add('mp-deadline-field');if(widget.parentElement!==method)method.append(widget);}
  const card=info.closest('.sales-task-card'),priority=$('.r19-task-status-panel',info)||(card&&$(':scope>.r19-task-status-panel',card));
  if(priority){let f=$('.mv-task-priority',grid);if(!f){f=node('div','field mv-task-priority');f.append(node('label','','الأولوية'));grid.append(f)}if(priority.parentElement!==f)f.append(priority)}
  grid.classList.toggle('mp-no-priority',!$('.mv-task-priority .r19-task-status-panel',grid));
  const guide=$('.mk29-task-guide',info);if(guide&&!$('.mk29-task-guide-body',guide)?.textContent.trim())guide.hidden=true;
 }
}
 function setDensity(value){density=value;document.documentElement.dataset.mpDensity=value;$$('[data-mp-density]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mpDensity===value)))}
 function sidebar(){
  const side=$('#appSidebar');
  if(!side||$('.mp-sidebar-search',side))return;
  const box=node('div','mp-only mp-sidebar-search'),input=node('input');
  const language=window.MoshLanguage;
  input.type='search';
  if(language){
   language.setAttribute(input,'placeholder','ابحث عن قسم…','Search departments…');
   language.setAttribute(input,'aria-label','بحث في أقسام موش','Search MOSH Departments');
  }else{
   input.placeholder='ابحث عن قسم…';
   input.setAttribute('aria-label','بحث في أقسام موش');
  }
  box.append(input);$('.sidebar-head',side).after(box);
  const empty=uiNode('div','mp-only mp-sidebar-empty','لا يوجد قسم مطابق','No matching department');
  empty.hidden=true;$('.nav',side).append(empty);
  const normalize=value=>value.trim().toLocaleLowerCase();
  function filter(){
   const query=normalize(input.value);
   let visible=0;
   for(const link of $$('.nav a',side)){
    const label=$('.nav-label',link)||link;
    const localized=label.matches('[data-mosh-language-label]')?[label]:$$('[data-mosh-language-label]',label);
    const candidates=[label.textContent];
    if(document.documentElement.lang==='en')candidates.push(...localized.map(item=>item.dataset.moshLanguageLabel));
    const match=!query||candidates.some(value=>normalize(value||'').includes(query));
    link.dataset.mpHidden=String(!match);
    const tree=document.getElementById(link.getAttribute('aria-controls')||'');
    if(tree?.classList.contains('ui09-tree-children'))tree.dataset.mpHidden=String(!match);
    if(match&&!link.hidden&&!link.classList.contains('mosh-auth-hidden'))visible++;
   }
   empty.hidden=visible>0;
  }
  input.addEventListener('input',filter);
  document.addEventListener('mosh:interface-language',filter);
 }
 function decorate(){pending=0;if(!$('#appShell'))return;sidebar();if(phase==='enhanced'){enhanceHR();enhanceTask();}if(selected&&(!$('#hrApp')?.classList.contains('active')||!$('#mpEmployeePreview')))closePreview();}
 function handleKey(e){if(e.key==='Escape'&&opener){e.preventDefault();e.stopImmediatePropagation();closeActions(true);return}const panel=$('#mpEmployeePreview');if(document.querySelector('dialog[open],.modal.show'))return;if(e.key==='Escape'&&panel&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();closePreview(true);return}if(e.key==='Tab'&&selected&&innerWidth<=1150&&panel&&!panel.hidden){const focusable=$$('button,input,select,a[href]',panel).filter(el=>!el.disabled),first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}}
 function start(){if(window.MoshVisualV2)return;document.documentElement.classList.add('mosh-plus');setDensity('compact');const observer=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1)))enqueue()});observer.observe($('#appShell'),{subtree:true,childList:true});document.addEventListener('input',enqueue,true);document.addEventListener('change',()=>{closeActions();enqueue()},true);document.addEventListener('mosh:section-enter',()=>{closeActions();closePreview();enqueue()});for(const event of ['mosh:logout-complete','mosh:session-expired','mosh:refreshed','mosh:saved'])document.addEventListener(event,()=>{closeActions();closePreview();sortMode=0;selected='';});document.addEventListener('click',e=>{if(opener&&!menu?.contains(e.target)&&!opener.contains(e.target))closeActions();enqueue()},true);
 window.addEventListener('resize',()=>{closeActions();responsiveDrawer()});window.addEventListener('scroll',()=>closeActions(),true);window.MoshVisualV2={closePreview,setDensity,decorate,handleKey};window.addEventListener('keydown',handleKey,true);decorate();}
 document.addEventListener('mosh:r19-ready',start,{once:true});if(window.MoshApi?.user&&window.MoshAuth37)start();
})();
