(function(){'use strict';const $a={render:window.renderProductiveDistributionBoard,open:window.openProductiveDistributionPage,running:window.openProductiveRunningTasksPage};const $b={},$c=new Set(['completed','awaiting_invoice','invoiced','archived_invoiced','archived_no_invoice']);const $d={attention:'بحاجة متابعة',unassigned:'بانتظار التوزيع',overdue:'متأخرة',today:'تسليم اليوم',review:'بانتظار المراجعة',revision:'للتعديل',paused:'متوقفة',nodate:'بلا موعد',assigned:'الموزعة',all:'كل المفتوحة',done:'المنجزة'};const $e={week:'آخر 7 أيام',month:'الشهر الحالي',thirty:'آخر 30 يوم',all:'كل الفترة'};const arr=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[],$f=v=>String(v||'').trim(),num=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;const E=v=>esc(v),cfg=k=>getProductiveConfig(k),$g=d=>Object.keys(PRODUCTIVE_DEPARTMENTS).find(k=>cfg(k).department===d)||'';function ui(k){return $b[k]||($b[k]={scope:'all',employee:'all',period:'month',filter:'all',search:'',page:1});}function $h(v){if(typeof v==='number')return Number.isFinite(v)&&v>0?v:0;const s=String(v||'').trim();if(!s)return 0;const iso=s.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/,'$1T$2');if(!/^\d{4}-\d{2}-\d{2}/.test(iso))return 0;const t=new Date(iso.length===10?iso+'T00:00:00':iso).getTime();return Number.isFinite(t)?t:0;}function due(t){const s=String(t.dueDate||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return 0;return $h(s+'T23:59:59.999');}function $i(t){return $c.has(t.status);}function end(t){return $h(t.closedAt)||$h(t.completedAt)||$h(t.workTiming?.finishedAt);}function $j(t){return t.closedFromDepartment||t.department||'';}function $k(p,now){const d=new Date(now),$l=p==='all'?0:p==='month'?new Date(d.getFullYear(),d.getMonth(),1).getTime():new Date(d.getFullYear(),d.getMonth(),d.getDate()-(p==='week'?6:29)).getTime();return[$l,now];}function $m(v){const d=new Date(v);return[d.getFullYear(),d.getMonth(),d.getDate()].join('-');}function $n(t,now){const d=due(t);return{unassigned:!$f(t.assignee),overdue:!!d&&d<now,today:!!d&&$m(d)===$m(now),review:t.employeeState==='submitted',revision:!!t.returnedForRevision,paused:t.employeeState==='paused',nodate:!d,assigned:!!$f(t.assignee),all:true};}function $o(t,f,now){const x=$n(t,now);return f==='attention'?x.unassigned||x.overdue||x.today||x.review||x.revision||x.paused:x[f]||false;}function $p(a,now){const $q=Object.keys($d).filter(x=>!['attention','done'].includes(x)),r={attention:0};$q.forEach(k=>r[k]=0);a.forEach(t=>{const f=$n(t,now);$q.forEach(k=>{if(f[k])r[k]++;});if(f.unassigned||f.overdue||f.today||f.review||f.revision||f.paused)r.attention++;});return r;}function $r(v){if(!(v>0))return'—';const m=Math.round(v/60000);return m<60?m+' د':Math.floor(m/60)+' س '+m%60+' د';}function isSalesDashboardManager(){
  const employeeId=window.MoshApi?.user?.employeeId;
  const manager=getDepartmentManager('المبيعات','work');
  return !!employeeId && String(manager?.id)===String(employeeId)
    && window.MoshAuth37?.canModule('sales','dashboard');
}

function dashboardTeam(people){
  const byId=new Map(people.map(person=>[person.key,person]));
  const uniqueNames=new Map();
  for(const person of people) {
    uniqueNames.set(person.name,uniqueNames.has(person.name)?null:person);
  }
  const assignee=task=>{
    const id=String(task.assigneeId??task.employeeId??'');
    return id?byId.get(id):uniqueNames.get($f(task.assignee));
  };
  return {people,assignee};
}

function managesCreativeDashboard(k, department) {
  const employeeId = window.MoshApi?.user?.employeeId;
  const auth = window.MoshAuth37;
  return ['design', 'photo', 'editing'].includes(k) && !!employeeId
    && String(getDepartmentManager(department,'work')?.id) === String(employeeId)
    && auth?.canModule(k, 'view','work') && auth.canModule(k, 'list','work');
}

function creativeDashboardTeam(k) {
  const people = getProductiveAssignablePeople(k).map(person => ({
    key: String(person.profile.id), name: person.name, profile: person.profile,
    department: person.profile.department,
  }));
  return dashboardTeam(people);
}

function canAssignDashboardTask(task) {
  const module = $g(task.department);
  return !!module && window.MoshAuth37?.canModule(module, 'view','work')
    && window.MoshAuth37?.canModule(module, 'list','work') && canDistributeDepartmentTask(task,module);
}

function $s(k){
  const v=ui(k),c=cfg(k),now=Date.now();
  const department=k==='admin'&&!dashboardHost(k)?.hasAttribute('data-embedded-dashboard')?(v.scope==='all'?'':v.scope):c.department;
  const salesTeam = k === 'sales' && isSalesDashboardManager();
  const departmentTeam = managesCreativeDashboard(k, department) ||
    (!salesTeam && !!productiveTaskManager(k) && window.MoshAuth37?.canModule(k,'list','work'));
  const team = salesTeam ? dashboardTeam(getDepartmentStaff(department).map(profile => ({
    key:String(profile.id),name:$f(profile.name),profile,department,
  }))) : departmentTeam ? creativeDashboardTeam(k) : null;
  // Keep the original assignee on the record until the manager explicitly chooses an executor.
  const source=arr(state.salesTasks).filter(task=>!task.deletedAt&&!task.archivedAt).map(task=>task.pendingManagerDistribution||(task.department===c.department&&needsSocialDistribution(task)&&needsDepartmentDistribution(task,k))
    ? {...task,assignee:'',assigneeId:'',employeeState:'new'} : task);
  const all=salesTeam?source.flatMap(task=>{
    const person=team.assignee(task);
    return person?[{...task,assignee:person.name}]:needsDepartmentDistribution(task,k)?[task]:[];
  }):departmentTeam?source.filter(task=>task.department===department||($i(task)&&$j(task)===department))
    :window.MoshEmployeeTasks41?.filterMine?.(source)??source.filter(task=>window.MoshEmployeeTasks41?.isMine?.(task));
  const [from,to]=$k(v.period,now);
  const active=all.filter(t=>t.status==='in_progress'&&(!department||t.department===department));
  const closed=all.filter(t=>$i(t)&&(!department||$j(t)===department));
  const completed=closed.filter(t=>{const stamp=end(t);return stamp&&stamp>=from&&stamp<=to;});
  const people=team?.people??[];
  if(!team) {
    for(const t of active.concat(completed)) {
      const name=$f(t.assignee);
      if(!name||people.some(person=>person.name===name))continue;
      const profile=getStaffProfileByName(t.assignee);
      const recordedDepartment=t.department==='المحاسبة'&&$i(t)?$j(t):t.department;
      people.push({key:name,name,profile,department:recordedDepartment||profile?.department||''});
    }
  }
  people.sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  if(v.employee!=='all'&&!people.some(p=>p.key===v.employee))v.employee='all';
  const assigneeKey=t=>team?team.assignee(t)?.key:$f(t.assignee);
  const own=t=>v.employee==='all'||assigneeKey(t)===v.employee;
  const live=active.filter(own),done=completed.filter(own);
  const m=$p(live,now),timed=done.filter(t=>num(t.workTiming?.totalMs)>0);
  const sum=timed.reduce((n,t)=>n+num(t.workTiming.totalMs),0),dated=done.filter(t=>due(t)&&end(t));
  return {k,v,c,now,department,all,active,completed,people,teamView:!!team,salesTeam,departmentTeam,assigneeKey,live,done,m,timed,sum,dated,
    onTime:dated.filter(t=>end(t)<=due(t)).length,undated:closed.filter(t=>!end(t)&&own(t)).length};
}const $ad=($ae,$af,$ag='',cls='')=>`<button type="button" class="db9-button ${cls}" data-action="${$af}" data-value="${E($ag)}">${/(?:^|\s)link(?:\s|$)/.test(cls)?$ae:viewText($ae)}</button>`;function $ah($ai,$aj,$ak,$al){return`<label class="db9-field"><span>${viewText($aj)}</span><select data-field="${$ai}" aria-label="${E($aj)}"${window.MoshLanguage?.translatedAttributes("aria-label",$aj)??""}>${$ak.map(([v,t])=>`<option value="${E(v)}"${$ai==="employee"&&v!=="all"?"":window.MoshLanguage?.translatedAttributes("label",t,null)??""} ${v===$al?'selected':''}>${E(t)}</option>`).join('')}</select></label>`;}function $am(k,$an){const c=cfg(k);if(!c)return;if(k==='hr'){['hrProContent','hrStaffConfigContent','hrStandaloneContent'].forEach(id=>{const e=document.getElementById(id);if(e)e.style.display='none';});document.querySelectorAll('#hrProNav button').forEach(b=>b.classList.remove('active'));}if(k==='accounting')['accountingPackagesContent','accountingBillingContent','accountingInvoicesContent'].forEach(id=>{const e=document.getElementById(id);if(e)e.style.display='none';});if(k==='purchases'||k==='logistics'){const e=document.getElementById(k+'RequestsContent');if(e)e.style.display='none';}if(k==='admin'){const e=document.getElementById($an==='running'?'adminTabRunning':'adminTabDistribution');if(e)e.checked=true;}if(k==='design')document.getElementById('designWorkReportTab')?.classList.remove('active');const $ao=document.getElementById(c.contentId);if($ao)$ao.style.display='block';}
const viewText=(value,english)=>window.MoshLanguage?.markup(value,english)??E(value);
function dashboardCountFilter(filter, count) {
  return `<button type="button" class="db9-button" data-action="filter" data-value="${E(filter)}">${viewText($d[filter])} <b>${E(count)}</b></button>`;
}
function $ap(d){const k=d.k,all=d.all,$aq=[];let $ar='متابعة القسم';const $as=($at,n,$au,$av,val)=>$aq.push(`<div class="db9-special"><span>${viewText($at)}</span><strong>${n}</strong><small>${viewText($au)}</small>${$ad('فتح ←',$av,val)}</div>`);if(k==='hr'){$ar='شؤون العاملين في الشركة';$as('الموظفون النشطون',arr(state.staffProfiles).filter(isStaffAssignable).length,'من ملفات الموارد البشرية','hr','employees');const $aw=arr(state.hrProRequests).filter(r=>r.status==='pending'&&(typeof hrProRequestStage!=='function'||hrProRequestStage(r)==='الموارد البشرية'));$as('طلبات بانتظار الموارد البشرية',$aw.length,'طلبات موظفين تحتاج إجراء القسم','hr','requests');const $ax=arr(state.hrRecruitmentRequisitions).filter(r=>r.status!=='closed');$as('طلبات توظيف مفتوحة',$ax.length,'عدد الطلبات، وليس عدد المقاعد','hr','recruitment');}else if(k==='accounting'){$ar='متابعة المحاسبة';$as('مهام بانتظار الفوترة',all.filter(t=>!t.parentTaskId&&t.status==='awaiting_invoice').length,'مهام انتهت من الأقسام ولم تُقفل محاسبياً','accounting','billing');const $ay=typeof getAccountingPackageTasks==='function'?getAccountingPackageTasks():[];$as('باقات جاهزة للإغلاق',$ay.filter(t=>accountingPackageStatusInfo(t).key==='ready').length,'اكتملت الخدمات الفرعية','accounting','packages');$as('فواتير العملاء',arr(state.invoices).length,'إجمالي الفواتير المحفوظة؛ ليس رصيد التحصيل','accounting','invoices');}else if(k==='purchases'||k==='logistics'){$ar=k==='purchases'?'متابعة طلبات الشراء':'متابعة الطلبات اللوجستية';const $az=k==='purchases'?'purchase':'logistics',r=arr(state.supportRequests).filter(x=>x.type===$az&&['new','in_progress'].includes(x.status));$as('طلبات مفتوحة',r.length,'طلبات دعم مستقلة عن عدّاد المهام','support',$az);$as('طلبات بلا مسؤول',r.filter(x=>!$f(x.assignedTo)).length,'بانتظار التكليف داخل القسم','support',$az);$as('طلبات تجاوزت الموعد',r.filter(x=>{const t=due({dueDate:x.neededDate});return t&&t<d.now;}).length,'بحسب تاريخ الاحتياج المسجل','support',$az);}else if(k==='sales'){$ar='متابعة المبيعات';const q=arr(state.quotations);$as('عروض أسعار مفتوحة',q.filter(x=>x.status!=='order'&&x.status!=='cancel').length,'العروض غير الموافق عليها وغير الملغاة','sales','quotes');$as('عروض موافق عليها',q.filter(x=>x.status==='order').length,'مستندات المبيعات المعتمدة','sales','orders');$as('عملاء مسجلون',arr(state.customers).length,'من دليل العملاء','sales','customergroup');}else if(k==='admin')return'';else{$ar='نظرة على أعمال القسم';const $ba=new Set(d.active.map(t=>$f(t.customer)).filter(Boolean)),$bb=$p(d.active,d.now);$as('عملاء لديهم مهام مفتوحة',$ba.size,'داخل هذا القسم فقط','deptfilter','all');$as('مهام أعيدت للتعديل',$bb.revision,'الحالات الحالية؛ ليست عدد مرات التعديل','deptfilter','revision');$as('مواعيد غير محددة',$bb.nodate,'تحتاج تحديد موعد للمتابعة الدقيقة','deptfilter','nodate');}return`<section class="db9-panel"><header><h3>${viewText($ar)}</h3><span><span data-mosh-language-label="Current Department Data"><span data-mosh-arabic-source>بيانات القسم الحالية</span></span></span></header><div class="db9-special-grid">${$aq.join('')}</div></section>`;}function $bc(d){const pageSize=8,numbered=d.k==='marketing',v=d.v,$bd=v.search.toLowerCase(),$be=v.filter==='done';let $bf=($be?d.done:d.live.filter(t=>$o(t,v.filter,d.now))).filter(t=>!$bd||[t.taskNo,t.number,t.title,t.customer,t.assignee,t.department].join(' ').toLowerCase().includes($bd));const $bg=t=>{const f=$n(t,d.now);return f.overdue?0:f.today?1:f.review?2:f.unassigned?3:f.revision?4:f.paused?5:6;};$bf=$bf.slice().sort((a,b)=>$be?end(b)-end(a):$bg(a)-$bg(b)||(due(a)||Infinity)-(due(b)||Infinity)||String(a.id).localeCompare(String(b.id)));const $bh=Math.max(1,Math.ceil($bf.length/pageSize));v.page=Math.min($bh,Math.max(1,v.page));const start=(v.page-1)*pageSize,$bi=$bf.slice(start,start+pageSize);const $bj=$bi.map((t,index)=>{const f=$n(t,d.now),$bk=$g(t.department),$bl=$be?'منجزة':!$f(t.assignee)?'بانتظار التوزيع':productiveTaskStateLabel(t),$bm=$be?'good':f.overdue?'danger':f.review?'gold':'',$bn=f.overdue?Math.ceil((d.now-due(t))/86400000):0;const $bo=!$be&&!(d.teamView&&needsDepartmentDistribution(t,d.k))&&canAssignDashboardTask(t)?`<div class="db9-assign"><select id="${E('db9-assign-'+d.k+'-'+t.id)}" aria-label="تحديد منفذ ${E(MoshTaskUI.title(t))}">${productiveAssigneeOptions($bk)}</select>${$ad('توزيع','assign',t.id,'gold')}</div>`:$ad($be?'التفاصيل':'فتح المهمة','task',t.id);return`<tr>${numbered?`<td>${start+index+1}</td>`: ''}<td><div class="mt54-identity">${$ad(MoshTaskUI.titleHtml?.(t)??E(MoshTaskUI.title(t)),'task',t.id,'link mt54-task-name')}<span class="mt54-client-name">${E(t.customer||'بدون عميل')}</span>${t.sharedDistributionChild&&t.sharedNodeType==='department'?'<small class="mt54-secondary"><span data-mosh-language-label="Department allocation"><span data-mosh-arabic-source>جزء القسم من مهمة مشتركة</span></span></small>':t.parentTaskId?'<small class="mt54-secondary"><span data-mosh-language-label="Subtask"><span data-mosh-arabic-source>مهمة فرعية</span></span></small>':''}</div></td>${d.k==='admin'?`<td>${E($be?$j(t):t.department)}</td>`:''}<td>${E(t.assignee||'لم تحدد بعد')}</td><td><span class="db9-tag ${$bm}">${viewText($bl)}</span></td><td><b class="${f.overdue&&!$be?'db9-danger':''}">${E(t.dueDate||'غير محدد')}</b><small>${(window.MoshLanguage?window.MoshLanguage.uiHtml((($be)?('إنجاز: '+new Date(end(t)).toLocaleDateString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'))):(((f.overdue)?('متأخرة '+$bn+' يوم'):(((f.today)?(window.MoshLanguage.uiCaption('التسليم اليوم',"Delivery Today")):(''))))))):($be?'إنجاز: '+new Date(end(t)).toLocaleDateString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY')):f.overdue?'متأخرة '+$bn+' يوم':f.today?'التسليم اليوم':''))}</small></td><td>${$bo}</td></tr>`;}).join('');return`<div class="db9-table-wrap"><table class="db9-table"${numbered?' data-task-sequence':''}><thead><tr>${numbered?'<th scope="col"><span data-mosh-language-label="Order"><span data-mosh-arabic-source>تسلسل</span></span></th>':''}<th><span data-mosh-language-label="Task / Client"><span data-mosh-arabic-source>المهمة / العميل</span></span></th>${d.k==='admin'?'<th><span data-mosh-language-label="Department"><span data-mosh-arabic-source>القسم</span></span></th>':''}<th><span data-mosh-language-label="Employee"><span data-mosh-arabic-source>الموظف</span></span></th><th><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th><span data-mosh-language-label="Due Date"><span data-mosh-arabic-source>الموعد</span></span></th><th><span data-mosh-language-label="Action"><span data-mosh-arabic-source>الإجراء</span></span></th></tr></thead><tbody>${$bj||`<tr><td colspan="${(d.k==='admin'?6:5)+(numbered?1:0)}"><div class="db9-empty">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((v.filter==='attention')?(window.MoshLanguage.uiCaption('لا توجد مهام مطابقة تحتاج متابعة الآن.',"No matching tasks need follow-up now.")):(viewText('لا توجد مهام مطابقة لهذا الاختيار.')))):(v.filter==='attention'?'لا توجد مهام مطابقة تحتاج متابعة الآن.':viewText('لا توجد مهام مطابقة لهذا الاختيار.')))}<small><span data-mosh-language-label="Figures use recorded data only."><span data-mosh-arabic-source>الأرقام تعتمد على البيانات المسجلة فقط.</span></span></small></div></td></tr>`}</tbody></table></div><footer><span>${$bf.length} <span data-mosh-language-label="task(s) · page"><span data-mosh-arabic-source>مهمة · صفحة</span></span> ${v.page} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${$bh}</span><div>${$ad('السابق','page',v.page-1,v.page===1?'muted':'')}${$ad('التالي','page',v.page+1,v.page===$bh?'muted':'')}</div></footer>`;}
function salesTeamTaskRow(task, completed) {
  const module = $g(task.department);
  const canOpen = module && window.MoshAuth37?.canModule(module, 'details','work');
  const status = completed ? viewText('منجزة', 'Completed') : viewText(productiveTaskStateLabel(task));
  return `<tr>
    <td class="mt54-task-name">${MoshTaskUI.titleHtml?.(task)??E(MoshTaskUI.title(task))}</td>
    <td><span class="db9-tag${completed ? ' good' : ''}">${status}</span></td>
    <td>${canOpen ? $ad('فتح المهمة', 'task', task.id) : ''}</td>
  </tr>`;
}
function toggleSalesTeamTasks(button) {
  const row = document.getElementById(button.getAttribute('aria-controls'));
  if (!row) return;
  const open = row.hidden;
  row.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  const caption = open ? ['إخفاء المهام', 'Hide Tasks'] : ['عرض المهام', 'Show Tasks'];
  if (window.MoshLanguage) window.MoshLanguage.setText(button, ...caption);
  else button.textContent = caption[0];
}
function $bp(d) {
  const people = d.people.map(person => ({...person, active:[], completed:[]}));
  const byEmployee = new Map(people.map(person => [person.key, person]));
  for (const task of d.active) byEmployee.get(d.assigneeKey(task))?.active.push(task);
  for (const task of d.completed) byEmployee.get(d.assigneeKey(task))?.completed.push(task);
  for (const person of people) person.metrics = $p(person.active, d.now);
  people.sort((a, b) => b.metrics.overdue - a.metrics.overdue || b.active.length - a.active.length || a.name.localeCompare(b.name, 'ar'));

  const max = Math.max(1, ...people.map(person => person.active.length));
  const rows = people.map(person => {
    const {key, name, department, active, completed, metrics} = person;
    const detailsId = 'sales-team-tasks-' + d.k + '-' + encodeURIComponent(key);
    const hasTasks = active.length > 0 || completed.length > 0;
    const action = hasTasks
      ? `<button type="button" class="db9-button" data-sales-team-toggle aria-expanded="false" aria-controls="${detailsId}">${viewText('عرض المهام', 'Show Tasks')}</button>`
      : viewText('لا توجد مهام', 'No tasks');
    const details = hasTasks ? `<tr id="${detailsId}" hidden><td colspan="6">
      <div class="db9-table-wrap"><table class="db9-table">
        <thead><tr><th scope="col">${viewText('المهمة', 'Task')}</th><th scope="col">${viewText('الحالة', 'Status')}</th><th scope="col">${viewText('الإجراء', 'Action')}</th></tr></thead>
        <tbody>${active.map(task => salesTeamTaskRow(task, false)).join('')}${completed.map(task => salesTeamTaskRow(task, true)).join('')}</tbody>
      </table></div>
    </td></tr>` : '';
    return `<tr>
      <td>${$ad(E(name), 'employee', key, 'link')}<small>${E(department)}</small><div class="db9-track"><i style="width:${Math.round(active.length / max * 100)}%"></i></div></td>
      <td>${active.length}</td>
      <td class="${metrics.overdue ? 'db9-danger' : ''}">${metrics.overdue}</td>
      <td>${metrics.review}</td>
      <td>${completed.length}</td>
      <td>${action}</td>
    </tr>${details}`;
  }).join('');
  return `<section class="db9-panel">
    <header><h3>${viewText('أحمال فريق القسم', 'Department Team Workload')}</h3><span>${people.length} ${viewText('موظف', 'Employee')}</span></header>
    <div class="db9-team"><table class="db9-table">
      <thead><tr>
        <th scope="col">${viewText('الموظف', 'Employee')}</th>
        <th scope="col">${viewText('مفتوحة', 'Open')}</th>
        <th scope="col">${viewText('متأخرة', 'Overdue')}</th>
        <th scope="col">${viewText('للمراجعة', 'For Review')}</th>
        <th scope="col">${viewText('منجزة بالفترة', 'Completed in the Period')}</th>
        <th scope="col">${viewText('المهام', 'Tasks')}</th>
      </tr></thead>
      <tbody>${rows || `<tr><td colspan="6"><div class="db9-empty">${viewText('لم يسجل موظفون ضمن هذا القسم بعد.', 'No employees are registered in this department yet.')}</div></td></tr>`}</tbody>
    </table></div>
  </section>`;
}
function $br(d){if(d.k!=='admin')return'';const $bs=[...Object.values(PRODUCTIVE_DEPARTMENTS).map(c=>c.department),'المهمات'];return`<section class="db9-panel"><header><div><h3><span data-mosh-language-label="Department Activity"><span data-mosh-arabic-source>متابعة الأقسام</span></span></h3><p><span data-mosh-language-label="Currently open in each department, regardless of the employee filter."><span data-mosh-arabic-source>المفتوح حالياً في كل قسم، بغض النظر عن فلتر الموظف.</span></span></p></div></header><div class="db9-departments">${$bs.map(dep=>{const k=$g(dep),a=d.all.filter(t=>t.department===dep&&t.status==='in_progress'),m=$p(a,d.now);return`<button type="button" data-action="scope" data-value="${E(dep)}" class="db9-dept ${d.v.scope===dep?'active':''}"><b>${E(dep)}</b><strong>${a.length}</strong><small><span>${m.unassigned} <span data-mosh-language-label="For Assignment"><span data-mosh-arabic-source>للتوزيع</span></span></span><span class="${m.overdue?'db9-danger':''}">${m.overdue} <span data-mosh-language-label="Overdue"><span data-mosh-arabic-source>متأخرة</span></span></span></small></button>`;}).join('')}</div></section>`;}// Specialized home pages keep their native tools below the common dashboard.
function dashboardHost(k){
 const c=cfg(k),root=c&&document.getElementById(c.appId);
 return root?.querySelector('[data-embedded-dashboard]')||document.getElementById(c?.workspaceId);
}
function $bt(k){const c=cfg(k),box=dashboardHost(k);if(!box)return;const previousProgramHost=k==='platform'?box.querySelector('[data-platform-programs]'):null;const embedded=box.hasAttribute('data-embedded-dashboard');if(!embedded){$am(k,'distribution');setProductiveTopTab(k,'distribution');productiveTaskViewModes[k]='distribution';}const d=$s(k),v=d.v,$bu=d.department?getDepartmentManager(d.department,'work'):null;const $bv=document.getElementById('crumb');if(!embedded&&$bv)$bv.innerHTML=`<b><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> ${viewText(c.label)}</b> / ${viewText("لوحة التحكم")}`;const $bw=[['unassigned','بانتظار التوزيع',d.m.unassigned,'لم يحدد لها منفذ','gold'],['assigned','مهام موزعة',d.m.assigned,'مفتوحة عند الموظفين',''],['overdue','مهام متأخرة',d.m.overdue,'تجاوزت موعد التسليم','danger'],['today','تسليم اليوم',d.m.today,'موعدها خلال اليوم',''],['review','بانتظار المراجعة',d.m.review,'قرار مطلوب من المدير','gold'],['done','منجزة خلال الفترة',d.done.length,$e[v.period],'good']];if(!d.teamView)$bw.shift();const $bx=d.salesTeam?viewText('متابعة مهام فريق المبيعات','Sales Team Task Tracking'):d.departmentTeam?viewText('متابعة مهام فريق القسم','Department Team Task Tracking'):viewText('المهام المسندة إليّ');const $by=d.live.length&&!d.people.length?'لا يوجد موظفون مسجلون لهذا النطاق. أضف فريق القسم من الموارد البشرية.':d.department&&!$bu?'مدير القسم غير محدد في ملفات الموارد البشرية.':'';box.innerHTML=`<div class="db9" data-department="${k}"${d.salesTeam?' data-sales-team-view':d.departmentTeam?' data-department-team-view':''} dir="rtl"><div class="db9-heading"><div><span class="db9-eyebrow">${(window.MoshLanguage?window.MoshLanguage.uiHtml(((k==='admin')?(window.MoshLanguage.uiCaption('متابعة الشركة',"Company Overview")):(window.MoshLanguage.uiCaption('إدارة القسم',"Department Management")))):(k==='admin'?'متابعة الشركة':'إدارة القسم'))}</span><h2><span data-mosh-language-label="Dashboard"><span data-mosh-arabic-source>لوحة التحكم </span></span><em>/ ${viewText(c.label)}</em></h2><p>${$bx}</p></div><div class="db9-head-actions">${window.MoshAuth37?.canModule(k,'assign','work')?$ad('توزيع المهام','assignment'):''}${$ad('تحديث البيانات','refresh')}${$ad(k==='admin'?'مهام الإدارة الجارية':'مهام جارية','running')}${k==='design'?$ad('تقرير العمل','report','design','gold'):''}<small><span data-mosh-language-label="Last update"><span data-mosh-arabic-source>آخر تحديث</span></span> ${new Date(d.now).toLocaleTimeString(window.MoshLanguage?.locale('ar-SY')??'ar-SY',{hour:'2-digit',minute:'2-digit'})}${$bu?' · '+viewText('مدير القسم:')+' '+E($bu.name):''}</small></div></div>
 ${k==='platform'?'<section class="db9-panel" data-platform-programs hidden></section>':''}
 <div class="db9-controls">${k==='admin'&&!embedded?$ah('scope','نطاق المتابعة',[['all','كل الأقسام'],...Object.values(PRODUCTIVE_DEPARTMENTS).map(c=>[c.department,c.label]),['المهمات','المهمات المركزية']],v.scope):''}${$ah('period','فترة مؤشرات الإنجاز',Object.entries($e),v.period)}<p><span data-mosh-language-label="Workload and Alerts"><span data-mosh-arabic-source>الأحمال والتنبيهات:</span></span> <b><span data-mosh-language-label="Current Status"><span data-mosh-arabic-source>الوضع الحالي</span></span></b><br><span data-mosh-language-label="Achieved and committed:"><span data-mosh-arabic-source>المنجز والالتزام:</span></span> <b><span data-mosh-language-label="Selected Period"><span data-mosh-arabic-source>الفترة المختارة</span></span></b></p></div>
 ${$by?`<div class="db9-notice">${viewText($by)}</div>`:''}<div class="db9-kpis">${$bw.map(([f,label,n,sub,tone])=>`<button type="button" class="db9-kpi ${tone} ${v.filter===f?'active':''}" data-action="filter" data-value="${f}"><span>${label}</span><strong data-metric="${f}">${n}</strong><small>${sub} ←</small></button>`).join('')}</div>
 <div class="db9-strip">${dashboardCountFilter('revision',d.m.revision)}${dashboardCountFilter('paused',d.m.paused)}${dashboardCountFilter('nodate',d.m.nodate)}<span><span data-mosh-language-label="A task can appear in several metrics. Do not add the counts together."><span data-mosh-arabic-source>قد تظهر المهمة بأكثر من مؤشر؛ لا تجمع العدادات.</span></span></span></div>
 ${$ap(d)}
 ${d.teamView?$bp(d):''}
 <section class="db9-panel db9-follow"><header><div><h3><span data-mosh-language-label="Follow-up Priority"><span data-mosh-arabic-source>أولوية المتابعة</span></span></h3><p><span data-mosh-language-label="Most overdue first, followed by tasks due today, review, and assignment."><span data-mosh-arabic-source>الأكثر تأخيراً أولاً، ثم تسليم اليوم والمراجعة والتوزيع.</span></span></p></div>${$ad('إظهار كل المفتوحة','filter','all')}</header><div class="db9-controls compact">${d.teamView?$ah('employee','الموظف',[['all','كل الموظفين'],...d.people.map(p=>[p.key,p.name])],v.employee):''}${$ah('filter','نوع المتابعة',Object.entries($d).filter(([key])=>d.departmentTeam||key!=='unassigned'),v.filter)}<form class="db9-search"><label for="db9-search-${k}"><span data-mosh-language-label="Search by Task or Client"><span data-mosh-arabic-source>بحث بالمهمة أو العميل</span></span></label><div><input id="db9-search-${k}" name="search" value="${E(v.search)}" placeholder="ابحث باسم المهمة أو العميل..."${window.MoshLanguage?.translatedAttributes("placeholder","ابحث باسم المهمة أو العميل...")??""} autocomplete="off"><button type="submit" class="db9-button"><span data-mosh-language-label="Search"><span data-mosh-arabic-source>بحث</span></span></button></div></form>${v.employee!=='all'||v.search?$ad('مسح التصفية','clear'):''}</div>${$bc(d)}</section>
 
 <section class="db9-panel"><header><div><h3><span data-mosh-language-label="Period Results"><span data-mosh-arabic-source>نتيجة الفترة</span></span> <span>· ${$e[v.period]}</span></h3><p><span data-mosh-language-label="Tasks actually completed in the department. Tasks submitted for review are still awaiting completion."><span data-mosh-arabic-source>المهام التي انتهت فعلياً في القسم؛ الإرسال للمراجعة ليس إنجازاً نهائياً.</span></span></p></div></header><div class="db9-outcomes"><div><span><span data-mosh-language-label="Completed on Time"><span data-mosh-arabic-source>الإنجاز ضمن الموعد</span></span></span><strong>${d.dated.length?Math.round(d.onTime*100/d.dated.length)+'%':'—'}</strong><small>${(window.MoshLanguage?window.MoshLanguage.uiHtml(((d.dated.length)?(d.onTime+' من '+d.dated.length+' مهمة لها موعد'):(window.MoshLanguage.uiCaption('لا توجد مهام منجزة ذات موعد مسجل',"No completed tasks with a recorded deadline")))):(d.dated.length?d.onTime+' من '+d.dated.length+' مهمة لها موعد':'لا توجد مهام منجزة ذات موعد مسجل'))}</small></div><div><span><span data-mosh-language-label="Average Logged Work Time"><span data-mosh-arabic-source>متوسط وقت العمل المسجل</span></span></span><strong>${$r(d.timed.length?d.sum/d.timed.length:0)}</strong><small>${d.timed.length} <span data-mosh-language-label="From"><span data-mosh-arabic-source>من</span></span> ${d.done.length} <span data-mosh-language-label="Mission has a recorded time"><span data-mosh-arabic-source>مهمة لديها وقت مسجل</span></span></small></div><div><span><span data-mosh-language-label="Total Logged Work Time"><span data-mosh-arabic-source>إجمالي وقت العمل المسجل</span></span></span><strong>${$r(d.sum)}</strong><small><span data-mosh-language-label="Time on completed tasks, excluding employee attendance hours"><span data-mosh-arabic-source>وقت المهام المنجزة، وليس ساعات حضور الموظف</span></span></small></div></div><div class="db9-note"><span data-mosh-language-label="The time of work is calculated for the full function and may include pre-stage stages."><span data-mosh-arabic-source>وقت العمل محسوب للمهمة كاملة وقد يشمل مراحل سابقة. الإنجاز منسوب للقسم الذي أغلق المهمة.</span></span> ${d.undated?d.undated+' مهمة مغلقة بلا تاريخ إنجاز موثوق لم تدخل مؤشرات الفترة.':''}</div></section>
 ${embedded?'':$br(d)}<div class="db9-note"><span data-mosh-language-label="The dashboard refreshes when opened, after assignments, and when you select Refresh Data. Parent tasks and subtasks count as separate records. Viewing metrics does not change task status."><span data-mosh-arabic-source>تتحدّث اللوحة عند فتحها أو بعد التوزيع أو بالضغط على «تحديث البيانات». المهام الرئيسية والفرعية تُعدّ سجلات مستقلة. عرض المؤشرات لا يغيّر حالة المهام.</span></span></div></div>`;const $bz=box.querySelector('.db9');
 if(embedded){
  const assign=$bz.querySelector('[data-action="assignment"]');
  if(assign)assign.dataset.departmentAssignmentEntry=k;
 }
 $bz.addEventListener('click',e=>{
  const button=e.target.closest('button[data-sales-team-toggle],button[data-action]');
  if(!button||!$bz.contains(button))return;
  if(button.hasAttribute('data-sales-team-toggle'))return toggleSalesTeamTasks(button);
  if(embedded&&k==='admin'&&button.dataset.action==='assignment')return window.MoshAdministration24.openTasks('assign');
  if(embedded&&k==='admin'&&button.dataset.action==='running')return window.MoshAdministration24.openTasks('running');
  act(k,button.dataset.action,button.dataset.value);
});$bz.addEventListener('change',e=>{const f=e.target.dataset.field;if(!f)return;v[f]=e.target.value;v.page=1;if(f==='scope'){v.employee='all';v.search='';}$bt(k);});$bz.querySelector('.db9-search').addEventListener('submit',e=>{e.preventDefault();v.search=e.target.elements.search.value.trim();v.page=1;$bt(k);});// The workspace can be mounted after operations initializes, or replaced on refresh.
 window.MoshOps18?.enhanceHome(k);
 if(k==='platform')mountPlatformPrograms($bz.querySelector('[data-platform-programs]'),previousProgramHost);}function $ca(k,id){const t=arr(state.salesTasks).find(x=>String(x.id)===String(id));if(!t)return;if(k==='admin'&&t.department!=='الإدارة'){const $cb=$g(t.department);if($cb)return openAppWith($cb,()=>openProductiveTaskDetails($cb,t.id,'distribution'));return openAppWith('tasks',()=>openTaskDetailsFromAll(t.id));}const c=cfg(k);activeTaskViewContext={source:'department',containerId:c.workspaceId,department:t.department,productiveKey:k,productiveMode:'distribution'};productiveTaskViewModes[k]='distribution';openTaskDetails(t.id);}async function $cc(k,id){
 const t=arr(state.salesTasks).find(task=>String(task.id)===String(id));
 if(!t||!canAssignDashboardTask(t))return;
 const module=$g(t.department);
 const selected=$f(document.getElementById('db9-assign-'+k+'-'+id)?.value);
 const dashboard=document.getElementById(cfg(k).workspaceId)?.querySelector('.db9');
 if(await saveDepartmentTaskAssignment(module,t,selected)&&dashboard?.isConnected)$bt(k);
}
async function refreshManagerDashboard(k){
  const api=window.MoshApi;
  const owner=api.user.id;
  const config=cfg(k);
  const root=document.getElementById(config.appId);
  const host=dashboardHost(k);
  const dashboard=host?.querySelector('.db9');
  const button=dashboard?.querySelector('button[data-action="refresh"]');
  if(!button||button.disabled)return;
  const current=()=>api.user?.id===owner&&root?.classList.contains('active')&&host.querySelector('.db9')===dashboard;
  button.disabled=true;
  button.setAttribute('aria-busy','true');
  try {
    await api.refresh({section:k,showLoading:true});
    if(current()){$bt(k);if(k==='platform')void loadPlatformPrograms(platformProgramsView);}
  } catch(error) {
    if(current())api.showError(error);
  } finally {
    button.disabled=false;
    button.removeAttribute('aria-busy');
  }
}
function act(k,$ch,$ci){if($ch==='assignment')return window.MoshDepartmentDashboard.openAssignment(k);const v=ui(k);if($ch==='deptfilter'){v.employee='all';v.search='';v.filter=$ci;v.page=1;$bt(k);return;}if($ch==='filter'){v.filter=$ci;v.page=1;$bt(k);return;}if($ch==='employee'){v.employee=$ci;v.filter='all';v.page=1;$bt(k);return;}if($ch==='scope'){v.scope=$ci;v.employee='all';v.page=1;$bt(k);return;}if($ch==='page'){v.page=Math.max(1,Number($ci)||1);$bt(k);return;}if($ch==='clear'){v.employee='all';v.search='';v.page=1;$bt(k);return;}if($ch==='refresh'){if(dashboardHost(k)?.hasAttribute('data-embedded-dashboard')||productiveTaskManager(k)||(k==='sales'&&isSalesDashboardManager())||managesCreativeDashboard(k,cfg(k)?.department))return refreshManagerDashboard(k);$bt(k);if(k==='platform')void loadPlatformPrograms(platformProgramsView);return;}if($ch==='task'){$ca(k,$ci);return;}if($ch==='assign'){$cc(k,$ci);return;}if($ch==='running')return openMainDepartmentTasks(k);if($ch==='report'){window.openDesignWorkReport();return;}if($ch==='hr'){openHRPro($ci);document.getElementById('hrDistributionTab')?.classList.remove('active');return;}if($ch==='accounting'){openAccountingSection($ci);document.getElementById('accountingDistributionTab')?.classList.remove('active');return;}if($ch==='support'){openSupportRequestsPage($ci);document.getElementById(k+'DistributionTab')?.classList.remove('active');return;}if($ch==='sales'){salesList($ci);document.getElementById('salesDistributionTab')?.classList.remove('active');}}function $cj(k){if(document.getElementById(cfg(k)?.appId||k+'App')?.dataset.taskView==='assign'){const result=$a.render(k);window.MoshUI19?.tabState?.(k,'assign');return result;}try{return $bt(k);}catch($ck){console.error('MOSH dashboard:',$ck);const c=cfg(k),box=c&&document.getElementById(c.workspaceId);if(box)box.innerHTML='<div class="db9-notice"><span data-mosh-language-label="Could not show your assigned tasks."><span data-mosh-arabic-source>تعذّر عرض المهام المسندة إليك.</span></span></div>';}}window.renderProductiveDistributionBoard=$cj;window.openProductiveDistributionPage=function(k){const taskRoot=document.getElementById(cfg(k)?.appId||k+'App');if(taskRoot)delete taskRoot.dataset.taskView;$am(k,'distribution');const $cl=$a.open(k);if(k==='platform')void loadPlatformPrograms(platformProgramsView);const $cm=document.getElementById('crumb');if(cfg(k)&&$cm)$cm.innerHTML='<b><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> '+viewText(cfg(k).label)+'</b> / '+viewText('لوحة التحكم');return $cl;};window.openProductiveRunningTasksPage=function(k){
 const config=cfg(k),root=document.getElementById(config?.appId||k+'App');
 if(root)delete root.dataset.taskView;
 $am(k,'running');
 const result=$a.running(k);
 if(result!==false&&needsTaskListRefresh(k,config?.department)){
  void refreshRunningDepartmentTasks(k,config,root);
 }
 return result;
};
// A publishing dashboard can stay personal while its distribution and team tabs
// need fresh departmental records. Reuse the section read on first entry.
function needsTaskListRefresh(app,department){
 if(window.MoshPages?.hasFreshEntry?.(app))return false;
 if(app!=='social')return managesCreativeDashboard(app,department);
 const api=window.MoshApi,auth=window.MoshAuth37;
 return !!api?.user?.id && !!auth?.canModule(app,'view','work')
  && (auth.canModule(app,'assign','work')||!!window.productiveTaskManager?.(app));
}
const platformTaskStatuses={
  new:'جديدة',in_progress:'جارية',completed:'منتهية',awaiting_invoice:'بانتظار الفوترة',
  invoiced:'مفوترة',cancelled:'ملغاة',archived_invoiced:'مؤرشفة مع فاتورة',
  archived_no_invoice:'مؤرشفة دون فاتورة',shared_container:'مهام فريق'
};
const platformProgramsPath='/platform/programs';
const platformProgramMaxCount=1000000;
const platformProgramMaxTasks=250;
const programNumber=value=>Number(value||0).toLocaleString((window.MoshLanguage?.locale('ar-SY') ?? 'ar-SY'));
function renderPlatformSelectionCount(form,count){
 const label=form.querySelector('[data-platform-program-selected]');
 const arabic=count.toLocaleString('ar-SY')+' مهمة مختارة';
 const english=count.toLocaleString('en-GB')+(count===1?' selected task':' selected tasks');
 if(window.MoshLanguage)window.MoshLanguage.setText(label,arabic,english);else label.textContent=arabic;
}
let platformProgramsView=null;

function platformProgramsHost(){
  return document.querySelector('#platformApp.active .db9[data-department="platform"] [data-platform-programs]');
}

function currentPlatformPrograms(view){
  return !!view&&platformProgramsView===view&&window.MoshApi?.user?.id===view.owner&&platformProgramsHost()===view.host;
}

function closePlatformPrograms(){
  if(!platformProgramsView)return;
  const view=platformProgramsView;
  view.request?.abort();
  view.editor?.request?.abort();
  view.host.replaceChildren();
  platformProgramsView=null;
}

const programCaption=(text,english)=>window.MoshLanguage?.markup(text,english)??E(text);

function programMessage(node,message,error=false,english){
  if(window.MoshLanguage)window.MoshLanguage.setText(node,message,english);
  else node.textContent=message;
  node.hidden=!message;
  node.setAttribute('role',error?'alert':'status');
  node.classList.toggle('db9-notice',error);
}

function programTaskStatus(task){
  return platformTaskStatuses[task.status]||'غير محددة';
}

function renderPlatformProgramList(view){
  const list=view.host.querySelector('[data-platform-program-list]');
  const open=new Set(Array.from(list.querySelectorAll('details[open]'),details=>details.closest('[data-platform-program-row]').dataset.platformProgramRow));
  view.host.querySelector('[data-platform-program-create]').hidden=!view.data.canCreate;
  const programs=view.data.programs.slice().sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  if(!programs.length){
    list.innerHTML='<div class="db9-empty"><span data-mosh-language-label="No programs have been recorded yet."><span data-mosh-arabic-source>لا توجد برامج مسجّلة بعد.</span></span></div>';
    return;
  }
  list.innerHTML=programs.map(program=>{
    const id=E(program.id);
    const tasks=arr(program.tasks);
    const rows=tasks.map(task=>'<tr><td>'+(window.MoshTaskUI?.titleHtml?.(task,'—')??E(task.title||'—'))+'</td><td><span class="db9-tag">'+programCaption(programTaskStatus(task))+'</span></td><td>'+(task.assignee?E(task.assignee):programCaption('غير معيّن'))+'</td></tr>').join('');
    const linked=rows
      ? '<div class="db9-table-wrap"><table class="db9-table" aria-label="مهام البرنامج" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;مهام البرنامج&quot;,&quot;Program Tasks&quot;]}"><thead><tr><th scope="col"><span data-mosh-language-label="Task"><span data-mosh-arabic-source>المهمة</span></span></th><th scope="col"><span data-mosh-language-label="Status"><span data-mosh-arabic-source>الحالة</span></span></th><th scope="col"><span data-mosh-language-label="Assignee"><span data-mosh-arabic-source>المكلّف</span></span></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : '<div class="db9-empty"><span data-mosh-language-label="No tasks are linked to this program."><span data-mosh-arabic-source>لا توجد مهام مرتبطة بهذا البرنامج.</span></span></div>';
    return '<article class="platform-program-row" data-platform-program-row="'+id+'"><details data-platform-program-details'+(open.has(String(program.id))?' open':'')+'>'+
      '<summary><span class="platform-program-name">'+E(program.name)+'</span>'+
      '<span><span data-mosh-language-label="Participants"><span data-mosh-arabic-source>المشاركون </span></span><b data-platform-program-participants>'+programNumber(program.participantCount)+'</b></span>'+
      '<span><span data-mosh-language-label="Completed Episodes"><span data-mosh-arabic-source>الحلقات المكتملة</span></span> <b data-platform-program-episodes>'+programNumber(program.completedEpisodeCount)+'</b></span>'+
      '<span class="platform-program-task-count"><span data-mosh-language-label="Program Tasks"><span data-mosh-arabic-source>مهام البرنامج</span></span> <b>'+programNumber(program.taskCount??tasks.length)+'</b></span></summary>'+linked+'</details>'+
      (view.data.canEdit?'<button type="button" class="db9-button" data-platform-program-edit="'+id+'">'+programCaption('تعديل','Edit')+'</button>':'')+'</article>';
  }).join('');
}

async function loadPlatformPrograms(view){
  if(!currentPlatformPrograms(view)||view.request)return;
  const controller=new AbortController();
  view.request=controller;
  const refresh=view.host.querySelector('[data-platform-program-refresh]');
  const list=view.host.querySelector('[data-platform-program-list]');
  const message=view.host.querySelector('[data-platform-program-message]');
  refresh.disabled=true;
  list.setAttribute('aria-busy','true');
  if(!view.data)list.innerHTML='<div class="db9-empty" role="status"><span data-mosh-language-label="Loading programs…"><span data-mosh-arabic-source>جارٍ تحميل البرامج…</span></span></div>';
  programMessage(message,'');
  try{
    const data=await MoshApi.request(platformProgramsPath,{cache:'no-store',signal:controller.signal,showLoading:true});
    if(!currentPlatformPrograms(view)||controller.signal.aborted)return;
    if(!Array.isArray(data?.programs))throw new Error('لم تكتمل بيانات البرامج.');
    view.data=data;
    view.host.hidden=false;
    renderPlatformProgramList(view);
  }catch(error){
    if(!currentPlatformPrograms(view)||controller.signal.aborted)return;
    if(error.status===403){
      view.data=null;
      closePlatformProgramEditor(view);
      list.replaceChildren();
      view.host.hidden=true;
      return;
    }
    if(!view.data)list.replaceChildren();
    programMessage(message,error.message||'تعذّر تحميل البرامج. أعد المحاولة.',true);
  }finally{
    if(view.request===controller)view.request=null;
    refresh.disabled=false;
    list.removeAttribute('aria-busy');
  }
}

function closePlatformProgramEditor(view){
  if(!view.editor)return;
  view.editor.request?.abort();
  view.editor=null;
  view.host.querySelector('[data-platform-program-editor]').replaceChildren();
}

function currentPlatformEditor(view,editor){
  return currentPlatformPrograms(view)&&view.editor===editor;
}

function showPlatformTaskOptions(editor){
  const area=editor.form.querySelector('[data-platform-program-task-results]');
  const choices=new Map(editor.options.map(task=>[String(task.id),task]));
  editor.selected.forEach((task,id)=>{if(!choices.has(id))choices.set(id,task);});
  area.innerHTML=choices.size
    ? [...choices].map(([id,task])=>'<label class="platform-program-task-option"><input type="checkbox" value="'+E(id)+'" data-platform-program-task'+(editor.selected.has(id)?' checked':'')+'>'+
      '<span><b>'+(window.MoshTaskUI?.titleHtml?.(task,'—')??E(task.title||'—'))+'</b><small>'+programCaption(programTaskStatus(task))+' · '+(task.assignee?E(task.assignee):programCaption('غير معيّن'))+'</small></span></label>').join('')
    : '<div class="db9-empty"><span data-mosh-language-label="No tasks match the search."><span data-mosh-arabic-source>لا توجد مهام متاحة ضمن البحث.</span></span></div>';
  renderPlatformSelectionCount(editor.form,editor.selected.size);
  editor.form.querySelector('[data-platform-program-task-prev]').disabled=editor.page<=1||editor.busy||!!editor.body;
  editor.form.querySelector('[data-platform-program-task-next]').disabled=!editor.hasMore||editor.busy||!!editor.body;
  if(editor.busy||editor.body)area.querySelectorAll('input').forEach(input=>input.disabled=true);
}

async function loadPlatformTaskOptions(view,editor,page=1,queryText=null){
  if(!currentPlatformEditor(view,editor)||editor.busy||editor.body)return;
  editor.request?.abort();
  const controller=new AbortController();
  editor.request=controller;
  const message=editor.form.querySelector('[data-platform-program-task-message]');
  const area=editor.form.querySelector('[data-platform-program-task-results]');
  const q=queryText??editor.form.elements.namedItem('taskSearch').value.trim();
  programMessage(message,'جارٍ تحميل المهام…');
  area.setAttribute('aria-busy','true');
  try{
    const query=new URLSearchParams({q,page:String(page)});
    const data=await MoshApi.request(platformProgramsPath+'/task-options?'+query,{cache:'no-store',signal:controller.signal});
    if(!currentPlatformEditor(view,editor)||editor.request!==controller)return;
    editor.options=arr(data.tasks);
    editor.query=q;
    editor.page=data.page||1;
    editor.hasMore=!!data.hasMore;
    showPlatformTaskOptions(editor);
    programMessage(message,'');
  }catch(error){
    if(!currentPlatformEditor(view,editor)||editor.request!==controller)return;
    programMessage(message,error.message||'تعذّر تحميل المهام. أعد البحث للمحاولة مجدداً.',true);
  }finally{
    if(editor.request===controller){
      editor.request=null;
      area.removeAttribute('aria-busy');
    }
  }
}

function openPlatformProgramEditor(view,program=null){
  if(!currentPlatformPrograms(view)||view.editor?.busy||view.editor?.body)return;
  closePlatformProgramEditor(view);
  const host=view.host.querySelector('[data-platform-program-editor]');
  host.innerHTML='<form data-platform-program-form class="platform-program-form">'+
    '<h4>'+programCaption(program?'تعديل البرنامج':'إضافة برنامج')+'</h4><div class="platform-program-fields">'+
    '<label><span data-mosh-language-label="Program Name"><span data-mosh-arabic-source>اسم البرنامج</span></span><input name="name" value="'+E(program?.name||'')+'" required maxlength="160" autocomplete="off"></label>'+
    '<label><span data-mosh-language-label="Number of Participants"><span data-mosh-arabic-source>عدد المشاركين</span></span><input name="participantCount" type="number" min="0" max="'+platformProgramMaxCount+'" step="1" value="'+E(program?.participantCount??0)+'" required></label>'+
    '<label><span data-mosh-language-label="Number of Completed Episodes"><span data-mosh-arabic-source>عدد الحلقات المكتملة</span></span><input name="completedEpisodeCount" type="number" min="0" max="'+platformProgramMaxCount+'" step="1" value="'+E(program?.completedEpisodeCount??0)+'" required></label></div>'+
    '<fieldset><legend><span data-mosh-language-label="Link Department Tasks"><span data-mosh-arabic-source>ربط مهام القسم</span></span></legend><div class="platform-program-actions">'+
      '<input type="search" name="taskSearch" aria-label="بحث في مهام القسم" placeholder="ابحث باسم المهمة…" autocomplete="off" data-mosh-language-attributes="{&quot;placeholder&quot;:[&quot;ابحث باسم المهمة…&quot;,&quot;Search by task name…&quot;],&quot;aria-label&quot;:[&quot;بحث في مهام القسم&quot;,&quot;Search Department Tasks&quot;]}">'+
      '<button type="button" class="db9-button" data-platform-program-task-search><span data-mosh-language-label="Search"><span data-mosh-arabic-source>بحث</span></span></button><small data-platform-program-selected></small></div>'+
    '<p data-platform-program-task-message hidden></p><div class="platform-program-task-results" data-platform-program-task-results></div>'+
    '<div class="platform-program-actions"><button type="button" class="db9-button" data-platform-program-task-prev><span data-mosh-language-label="Previous"><span data-mosh-arabic-source>السابق</span></span></button>'+
    '<button type="button" class="db9-button" data-platform-program-task-next><span data-mosh-language-label="Next"><span data-mosh-arabic-source>التالي</span></span></button></div></fieldset>'+
    '<p data-platform-program-save-message hidden></p><div class="platform-program-actions">'+
    '<button type="submit" class="db9-button gold" data-platform-program-save>'+programCaption(program?'حفظ البرنامج':'إضافة البرنامج',program?'Save Program':'Add Program')+'</button>'+
    '<button type="button" class="db9-button" data-platform-program-cancel><span data-mosh-language-label="Cancel"><span data-mosh-arabic-source>إلغاء</span></span></button></div></form>';
  const form=host.querySelector('form');
  const editor={form,program,selected:new Map(arr(program?.tasks).map(task=>[String(task.id),task])),options:[],query:'',page:1,hasMore:false,request:null,busy:false,body:null};
  view.editor=editor;
  const search=form.elements.namedItem('taskSearch');
  form.querySelector('[data-platform-program-cancel]').onclick=()=>closePlatformProgramEditor(view);
  form.querySelector('[data-platform-program-task-search]').onclick=()=>loadPlatformTaskOptions(view,editor);
  form.querySelector('[data-platform-program-task-prev]').onclick=()=>loadPlatformTaskOptions(view,editor,editor.page-1,editor.query);
  form.querySelector('[data-platform-program-task-next]').onclick=()=>loadPlatformTaskOptions(view,editor,editor.page+1,editor.query);
  search.addEventListener('keydown',event=>{
    if(event.key==='Enter'){event.preventDefault();void loadPlatformTaskOptions(view,editor);}
  });
  form.addEventListener('change',event=>{
    const input=event.target;
    if(!input.matches('[data-platform-program-task]'))return;
    if(input.checked){
      if(editor.selected.size>=platformProgramMaxTasks&&!editor.selected.has(input.value)){
        input.checked=false;
        programMessage(form.querySelector('[data-platform-program-task-message]'),'يمكن ربط '+programNumber(platformProgramMaxTasks)+' مهمة كحد أقصى.',true,'Link up to '+platformProgramMaxTasks+' tasks.');
        return;
      }
      const task=editor.options.find(item=>String(item.id)===input.value)||editor.selected.get(input.value);
      if(task)editor.selected.set(input.value,task);
    }else editor.selected.delete(input.value);
    renderPlatformSelectionCount(form,editor.selected.size);
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    void savePlatformProgram(view,editor);
  });
  showPlatformTaskOptions(editor);
  form.elements.namedItem('name').focus();
  void loadPlatformTaskOptions(view,editor);
}

function programEditorBusy(editor,busy){
  const {form,body}=editor;
  form.setAttribute('aria-busy',String(busy));
  const save=form.querySelector('[data-platform-program-save]');
  form.querySelectorAll('input,button').forEach(field=>field.disabled=field===save?busy:busy||!!body);
  form.querySelector('[data-platform-program-task-prev]').disabled=busy||!!body||editor.page<=1;
  form.querySelector('[data-platform-program-task-next]').disabled=busy||!!body||!editor.hasMore;
}

async function savePlatformProgram(view,editor){
  if(!currentPlatformEditor(view,editor)||editor.busy)return;
  const {form,program}=editor, message=form.querySelector('[data-platform-program-save-message]');
  if(!editor.body){
    const name=form.elements.namedItem('name').value.trim();
    const participantCount=form.elements.namedItem('participantCount').valueAsNumber;
    const completedEpisodeCount=form.elements.namedItem('completedEpisodeCount').valueAsNumber;
    if(!name||![participantCount,completedEpisodeCount].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=platformProgramMaxCount)){
      programMessage(message,'أدخل اسم البرنامج وعدداً صحيحاً لكل حقل.',true);
      return;
    }
    editor.body={name,participantCount,completedEpisodeCount,taskIds:[...editor.selected.keys()],requestId:'PLATFORM-'+crypto.randomUUID()};
    if(program)editor.body._version=program._version;
  }
  editor.busy=true;
  programEditorBusy(editor,true);
  programMessage(message,'جارٍ حفظ البرنامج…');
  try{
    const path=platformProgramsPath+(program?'/'+encodeURIComponent(program.id):'');
    const saved=await MoshApi.request(path,{method:program?'PUT':'POST',body:editor.body});
    if(!currentPlatformEditor(view,editor))return;
    if(!saved?.id)throw new Error('لم يصل تأكيد حفظ البرنامج.');
    view.request?.abort();
    const programs=view.data.programs.filter(item=>String(item.id)!==String(saved.id));
    programs.push(saved);
    view.data={...view.data,programs};
    closePlatformProgramEditor(view);
    renderPlatformProgramList(view);
    programMessage(view.host.querySelector('[data-platform-program-message]'),'تم حفظ البرنامج.');
  }catch(error){
    if(!currentPlatformEditor(view,editor))return;
    const uncertain=error.network||!Number.isFinite(error.status)||error.status>=500;
    if(!uncertain)editor.body=null;
    programMessage(message,uncertain?'تعذّر تأكيد الحفظ. أعد المحاولة للتحقق من العملية نفسها.':
      error.status===409?'عُدّل البرنامج من جلسة أخرى. ألغِ التعديل وحدّث القائمة قبل المحاولة مجدداً.':error.message||'تعذّر حفظ البرنامج.',true);
    (window.MoshLanguage?window.MoshLanguage.writeUiText(form.querySelector('[data-platform-program-save]'),((uncertain)?(window.MoshLanguage.uiCaption('التحقق وإعادة المحاولة',"Check and Try Again")):(((program)?(window.MoshLanguage.uiCaption('حفظ البرنامج',"Save Program")):(window.MoshLanguage.uiCaption('إضافة البرنامج',"Add Program"))))),"textContent"):(form.querySelector('[data-platform-program-save]').textContent=uncertain?'التحقق وإعادة المحاولة':program?'حفظ البرنامج':'إضافة البرنامج'));
  }finally{
    editor.busy=false;
    if(currentPlatformEditor(view,editor))programEditorBusy(editor,false);
  }
}

function mountPlatformPrograms(host,previous=null){
  const owner=window.MoshApi?.user?.id;
  if(!host||host!==platformProgramsHost()||!owner)return;
  if(platformProgramsView?.owner===owner&&(platformProgramsView.host===previous||platformProgramsView.host===host)){
    if(previous&&host!==previous)host.replaceWith(previous);
    return;
  }
  closePlatformPrograms();
  const view={host,owner,data:null,request:null,editor:null};
  platformProgramsView=view;
  host.hidden=false;
  host.innerHTML='<header><h3><span data-mosh-language-label="Programs"><span data-mosh-arabic-source>البرامج</span></span></h3><div class="platform-program-actions">'+
    '<button type="button" class="db9-button gold" data-platform-program-create hidden><span data-mosh-language-label="Add Program"><span data-mosh-arabic-source>إضافة برنامج</span></span></button>'+
    '<button type="button" class="db9-button" data-platform-program-refresh title="تحديث البرامج" aria-label="تحديث البرامج" data-mosh-language-attributes="{&quot;aria-label&quot;:[&quot;تحديث البرامج&quot;,&quot;Refresh programs&quot;],&quot;title&quot;:[&quot;تحديث البرامج&quot;,&quot;Refresh programs&quot;]}"><span aria-hidden="true">↻</span></button></div></header>'+
    '<div class="platform-program-content"><p data-platform-program-message hidden></p>'+
    '<div data-platform-program-editor></div><div data-platform-program-list></div></div>';
  host.onclick=event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled||!currentPlatformPrograms(view))return;
    if(button.hasAttribute('data-platform-program-refresh'))void loadPlatformPrograms(view);
    if(button.hasAttribute('data-platform-program-create')&&view.data?.canCreate)openPlatformProgramEditor(view);
    if(button.hasAttribute('data-platform-program-edit')&&view.data?.canEdit){
      const program=view.data.programs.find(item=>String(item.id)===button.dataset.platformProgramEdit);
      if(program)openPlatformProgramEditor(view,program);
    }
  };
  void loadPlatformPrograms(view);
}

document.addEventListener('mosh:section-enter',event=>{
  if(event.detail?.app==='platform')mountPlatformPrograms(platformProgramsHost());
  else closePlatformPrograms();
});
document.addEventListener('mosh:page-refreshed',()=>loadPlatformPrograms(platformProgramsView));
for(const event of ['mosh:session-expired','mosh:logout-complete']){
  document.addEventListener(event,closePlatformPrograms);
}
document.addEventListener('mosh:permissions-applied',()=>{
  if(platformProgramsView&&window.MoshApi?.user?.id!==platformProgramsView.owner)closePlatformPrograms();
});

function nameDashboardControl(app){
 const config=cfg(app),button=document.getElementById(app+'DistributionTab');
 if(!config||!button)return;
 Array.from(button.childNodes).filter(node=>node.nodeType===Node.TEXT_NODE || node.matches?.('[data-mosh-language-label]')).forEach(node=>node.remove());
 const language=window.MoshLanguage;
 button.prepend(language?.label('لوحة التحكم','Dashboard')??document.createTextNode('لوحة التحكم'));
 const title='لوحة التحكم لقسم '+config.label;
 if(language)language.setAttribute(button,'title',title,(language.translation(config.label)||config.label)+' Dashboard');else button.title=title;
}
Object.keys(PRODUCTIVE_DEPARTMENTS).forEach(nameDashboardControl);
document.addEventListener('mosh:page-mounted',event=>nameDashboardControl(event.detail.app));
function openMainDepartmentTasks(app) {
 const root=document.getElementById(cfg(app)?.appId);
 if(root?.dataset.departmentTaskKind&&root.dataset.departmentTaskKind!=='main'){
  root.dataset.departmentTaskKind='main';
  resetAppListPage('prod_'+app+'_running');
 }
 return window.openProductiveRunningTasksPage(app);
}

async function refreshRunningDepartmentTasks(app, config, root) {
 if(!root?.classList.contains('active'))return;
 const api=window.MoshApi;
 const owner=api.user?.id;
 const navigation=window.MoshNavigation33?.snapshot();
 const workspace=document.getElementById(config.workspaceId);
 const current=()=>api.user?.id===owner&&root.classList.contains('active')
  &&(!navigation||window.MoshNavigation33.isCurrent(navigation))
  &&window.MoshAuth37?.canModule(app,'running','work')
  &&workspace?.querySelector('.design-running-filter');
 if(!current())return;
 try {
  await api.refresh({section:app,showLoading:true});
  if(current())renderProductiveRunningTasks(app);
 } catch(error) {
  if(current())api.showError(error);
 }
}
const pendingAssignmentOpen = new WeakMap();
async function loadCurrentAssignmentTasks(app, config, root) {
 const owner = window.MoshApi?.user?.id;
 const mode = root.dataset.taskView;
 const workspace = document.getElementById(config.workspaceId);
 const content = workspace?.firstElementChild;
 const request = {};
 pendingAssignmentOpen.set(root, request);
 const current = () => pendingAssignmentOpen.get(root) === request && window.MoshApi?.user?.id === owner
  && root.classList.contains('active') && root.dataset.taskView === mode && workspace?.firstElementChild === content;
 try {
  await window.MoshApi.refresh({section:app, showLoading:true});
  return current() && window.MoshAuth37?.canModule(app, 'view','work') && window.MoshAuth37.canModule(app, 'assign','work');
 } catch (error) {
  if (current()) window.MoshApi.showError(error);
  return false;
 } finally {
  if (pendingAssignmentOpen.get(root) === request) pendingAssignmentOpen.delete(root);
 }
}

window.MoshDepartmentDashboard={version:'9.1',renderEmbedded:$bt,openRunning:openMainDepartmentTasks,openDashboard(k){
 if(window.MoshPages?.pending(k))return openAppWith(k,()=>window.MoshDepartmentDashboard.openDashboard(k));
 const c=cfg(k),root=c&&document.getElementById(c.appId);if(!root)return false;
 if(window.MoshAuth37&&!window.MoshAuth37.canModule(k,'dashboard'))return false;
 delete root.dataset.taskView;
 if(k==='admin'&&window.MoshAdministration24)return window.MoshAdministration24.enter();
 if(k==='hr'&&window.MoshHR13)return window.MoshHR13.go('home');
 if(k==='it'&&window.MoshIT31)return window.MoshIT31.open();
 const result=window.openProductiveDistributionPage(k);
 if(result!==false&&managesCreativeDashboard(k,c.department)&&!window.MoshPages?.hasFreshEntry?.(k)){
  void refreshManagerDashboard(k);
 }
 return result;
},async openAssignment(k){
 if(window.MoshPages?.pending(k))return openAppWith(k,()=>window.MoshDepartmentDashboard.openAssignment(k));
 const c=cfg(k),root=c&&document.getElementById(c.appId);if(!root)return false;
 if(window.MoshAuth37&&!window.MoshAuth37.canModule(k,'assign','work'))return false;
 if(needsTaskListRefresh(k,c.department)
  && !await loadCurrentAssignmentTasks(k,c,root))return false;
 if(window.openProductiveDistributionPage(k)===false)return false;
 $am(k,'distribution');root.dataset.taskView='assign';productiveTaskViewModes[k]='distribution';
 if(k==='marketing'){root.classList.remove('ig28-open');document.getElementById('marketingExecV33')?.classList.remove('mk33-show');const legacy=document.getElementById('marketingExecV29');if(legacy){legacy.classList.remove('mk29-show');legacy.style.display='none';}}
 if(k==='it')window.MoshIT31?.openTasks?.('assign');
 if(k==='accounting')window.MoshFinance21?.openTaskView?.('assign');
 $a.render(k);window.MoshUI19?.tabState?.(k,'assign');
 const crumb=document.getElementById('crumb');if(crumb)crumb.innerHTML='<b><span data-mosh-language-label="Department"><span data-mosh-arabic-source>قسم</span></span> '+(window.MoshLanguage?.markup(c.label)??E(c.label))+'</b> / '+(window.MoshLanguage?.markup('توزيع المهام')??'توزيع المهام');
 return true;
},inspect:k=>{const d=$s(k);return{department:d.department||'all',active:d.live.length,counts:d.m,completed:d.done.length,onTime:d.onTime,dated:d.dated.length,missingCompletionDate:d.undated,people:d.people.map(p=>p.name)};},refresh:$cj};})();
